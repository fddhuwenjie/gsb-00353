import { useEffect, useRef, useCallback } from 'react';
import { useBoardStore } from '../store/useBoardStore';
import { MessageType } from '@/types';
import type { WSMessage, CanvasElement, Comment, JoinPayload } from '@/types';

const MAX_RECONNECT_ATTEMPTS = 10;
const BASE_RECONNECT_DELAY = 1000;
const MAX_RECONNECT_DELAY = 30000;

interface ConnectionStateInternal {
  ws: WebSocket | null;
  reconnectAttempts: number;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  intentionalClose: boolean;
  connectionGen: number;
  consumerCount: number;
}

const connections = new Map<string, ConnectionStateInternal>();

function getConnection(boardId: string): ConnectionStateInternal {
  let conn = connections.get(boardId);
  if (!conn) {
    conn = {
      ws: null,
      reconnectAttempts: 0,
      reconnectTimer: null,
      intentionalClose: false,
      connectionGen: 0,
      consumerCount: 0,
    };
    connections.set(boardId, conn);
  }
  return conn;
}

function sendErrorToStore(message: string) {
  console.warn('WebSocket error:', message);
}

export function useWebSocket(boardId: string) {
  const consumerIdRef = useRef(0);
  const registeredRef = useRef(false);

  const {
    addElement,
    updateElement,
    deleteElement,
    setUsers,
    setCurrentUser,
    addComment,
    addReplyToComment,
    applySnapshot,
    setConnectionState,
  } = useBoardStore();

  const handlersRef = useRef({
    addElement,
    updateElement,
    deleteElement,
    setUsers,
    setCurrentUser,
    addComment,
    addReplyToComment,
    applySnapshot,
    setConnectionState,
  });
  handlersRef.current = {
    addElement,
    updateElement,
    deleteElement,
    setUsers,
    setCurrentUser,
    addComment,
    addReplyToComment,
    applySnapshot,
    setConnectionState,
  };

  const cleanup = useCallback((conn: ConnectionStateInternal) => {
    if (conn.reconnectTimer) {
      clearTimeout(conn.reconnectTimer);
      conn.reconnectTimer = null;
    }
    if (conn.ws) {
      conn.ws.onopen = null;
      conn.ws.onmessage = null;
      conn.ws.onclose = null;
      conn.ws.onerror = null;
      conn.ws.close();
      conn.ws = null;
    }
  }, []);

  const connect = useCallback((bId: string) => {
    const conn = getConnection(bId);
    if (conn.ws) {
      cleanup(conn);
    }

    const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    const myGen = ++conn.connectionGen;

    conn.ws = ws;
    if (conn.reconnectAttempts === 0) {
      handlersRef.current.setConnectionState('connecting');
    } else {
      handlersRef.current.setConnectionState('reconnecting');
    }

    ws.onopen = () => {
      if (myGen !== conn.connectionGen) {
        ws.close();
        return;
      }
      conn.reconnectAttempts = 0;
      handlersRef.current.setConnectionState('open');

      const currentUser = useBoardStore.getState().currentUser;
      ws.send(JSON.stringify({
        type: MessageType.JOIN,
        boardId: bId,
        userId: currentUser?.id || '',
        data: {},
        timestamp: Date.now(),
      }));
    };

    ws.onmessage = (event) => {
      if (myGen !== conn.connectionGen) return;

      try {
        const message: WSMessage = JSON.parse(event.data);
        const h = handlersRef.current;

        switch (message.type) {
          case MessageType.JOIN:
          case MessageType.SYNC_STATE: {
            const data = message.data as JoinPayload;
            h.setCurrentUser(data.user);
            h.applySnapshot(data.elements, data.comments, data.users);
            break;
          }

          case MessageType.USER_LIST: {
            h.setUsers(message.data as any);
            break;
          }

          case MessageType.ELEMENT_ADD: {
            h.addElement(message.data as CanvasElement);
            break;
          }

          case MessageType.ELEMENT_UPDATE: {
            const data = message.data as { id: string; updates: Partial<CanvasElement> };
            h.updateElement(data.id, data.updates);
            break;
          }

          case MessageType.ELEMENT_DELETE: {
            const data = message.data as { id: string };
            h.deleteElement(data.id);
            break;
          }

          case MessageType.ELEMENTS_BATCH_UPDATE: {
            const elements = message.data as CanvasElement[];
            elements.forEach((el) => {
              h.updateElement(el.id, el);
            });
            break;
          }

          case MessageType.CURSOR_UPDATE: {
            const data = message.data as { userId: string; cursor: { x: number; y: number } };
            h.setUsers((prev) =>
              prev.map((u) =>
                u.id === data.userId ? { ...u, cursor: data.cursor } : u
              )
            );
            break;
          }

          case MessageType.ELEMENT_LOCK: {
            const data = message.data as { elementId: string; lockedBy: string };
            h.updateElement(data.elementId, { lockedBy: data.lockedBy });
            break;
          }

          case MessageType.ELEMENT_UNLOCK: {
            const data = message.data as { elementId: string };
            h.updateElement(data.elementId, { lockedBy: null });
            break;
          }

          case MessageType.COMMENT_ADD: {
            h.addComment(message.data as Comment);
            break;
          }

          case MessageType.COMMENT_REPLY: {
            const data = message.data as { commentId: string; reply: Comment };
            h.addReplyToComment(data.commentId, data.reply);
            break;
          }

          case MessageType.ERROR: {
            const errData = message.data as { message: string };
            sendErrorToStore(errData.message);
            break;
          }
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    };

    ws.onclose = () => {
      if (myGen !== conn.connectionGen) return;

      conn.ws = null;

      if (conn.intentionalClose || conn.consumerCount === 0) {
        handlersRef.current.setConnectionState('closed');
        return;
      }

      handlersRef.current.setConnectionState('reconnecting');

      if (conn.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        const attempt = conn.reconnectAttempts++;
        const delay = Math.min(
          BASE_RECONNECT_DELAY * Math.pow(2, attempt),
          MAX_RECONNECT_DELAY
        );
        const jitter = delay * 0.1 * Math.random();
        conn.reconnectTimer = setTimeout(() => {
          if (myGen === conn.connectionGen && conn.consumerCount > 0) {
            connect(bId);
          }
        }, delay + jitter);
      } else {
        handlersRef.current.setConnectionState('closed');
      }
    };

    ws.onerror = () => {
      // onclose will handle reconnection
    };
  }, [cleanup]);

  useEffect(() => {
    if (!boardId) return;

    const conn = getConnection(boardId);
    consumerIdRef.current = ++conn.consumerCount;
    registeredRef.current = true;

    conn.intentionalClose = false;
    conn.reconnectAttempts = 0;

    if (!conn.ws || conn.ws.readyState === WebSocket.CLOSED) {
      connect(boardId);
    } else if (conn.ws.readyState === WebSocket.OPEN) {
      handlersRef.current.setConnectionState('open');
    }

    return () => {
      const c = getConnection(boardId);
      c.consumerCount--;
      registeredRef.current = false;

      if (c.consumerCount <= 0) {
        c.intentionalClose = true;
        cleanup(c);
        c.consumerCount = 0;
        c.reconnectAttempts = 0;
        handlersRef.current.setConnectionState('closed');
        connections.delete(boardId);
      }
    };
  }, [boardId, connect, cleanup, setConnectionState]);

  const send = useCallback((type: MessageType, data: unknown) => {
    const conn = connections.get(boardId);
    if (conn?.ws?.readyState === WebSocket.OPEN) {
      const currentUser = useBoardStore.getState().currentUser;
      conn.ws.send(JSON.stringify({
        type,
        boardId,
        userId: currentUser?.id || '',
        data,
        timestamp: Date.now(),
      } as WSMessage));
    }
  }, [boardId]);

  const sendCursorUpdate = useCallback((x: number, y: number) => {
    send(MessageType.CURSOR_UPDATE, { x, y });
  }, [send]);

  const sendElementAdd = useCallback((element: CanvasElement) => {
    send(MessageType.ELEMENT_ADD, element);
  }, [send]);

  const sendElementUpdate = useCallback((id: string, updates: Partial<CanvasElement>) => {
    send(MessageType.ELEMENT_UPDATE, { id, updates });
  }, [send]);

  const sendElementDelete = useCallback((id: string) => {
    send(MessageType.ELEMENT_DELETE, { id });
  }, [send]);

  const sendElementsBatchUpdate = useCallback((elements: CanvasElement[]) => {
    send(MessageType.ELEMENTS_BATCH_UPDATE, elements);
  }, [send]);

  const sendElementLock = useCallback((elementId: string) => {
    send(MessageType.ELEMENT_LOCK, { elementId });
  }, [send]);

  const sendElementUnlock = useCallback((elementId: string) => {
    send(MessageType.ELEMENT_UNLOCK, { elementId });
  }, [send]);

  const sendCommentAdd = useCallback((data: { id?: string; x: number; y: number; text: string; mentions: string[]; parentId?: string }) => {
    send(MessageType.COMMENT_ADD, data);
  }, [send]);

  const sendCommentReply = useCallback((data: { commentId: string; text: string; mentions: string[]; id?: string }) => {
    send(MessageType.COMMENT_REPLY, data);
  }, [send]);

  const { connectionState } = useBoardStore();

  return {
    connectionState,
    sendCursorUpdate,
    sendElementAdd,
    sendElementUpdate,
    sendElementDelete,
    sendElementsBatchUpdate,
    sendElementLock,
    sendElementUnlock,
    sendCommentAdd,
    sendCommentReply,
  };
}
