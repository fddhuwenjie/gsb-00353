import { useEffect, useRef, useCallback } from 'react';
import { useBoardStore } from '../store/useBoardStore';
import { MessageType } from '@/types';
import type { WSMessage, CanvasElement, User, Comment } from '@/types';

interface UseWebSocketOptions {
  boardId: string;
  onConnected?: () => void;
  onDisconnected?: () => void;
}

export function useWebSocket({ boardId, onConnected, onDisconnected }: UseWebSocketOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const {
    setElements,
    addElement,
    updateElement,
    deleteElement,
    setUsers,
    setCurrentUser,
    addComment,
    addReplyToComment,
  } = useBoardStore();

  const connect = useCallback(() => {
    const wsUrl = 'ws://localhost:8353/ws';
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      ws.send(JSON.stringify({
        type: MessageType.JOIN,
        boardId,
        userId: '',
        timestamp: Date.now(),
      }));
      onConnected?.();
    };

    ws.onmessage = (event) => {
      try {
        const message: WSMessage = JSON.parse(event.data);

        switch (message.type) {
          case MessageType.JOIN: {
            const data = message.data as { user: User; elements: CanvasElement[] };
            setCurrentUser(data.user);
            setElements(data.elements);
            break;
          }

          case MessageType.USER_LIST: {
            setUsers(message.data as User[]);
            break;
          }

          case MessageType.ELEMENT_ADD: {
            addElement(message.data as CanvasElement);
            break;
          }

          case MessageType.ELEMENT_UPDATE: {
            const data = message.data as { id: string; updates: Partial<CanvasElement> };
            updateElement(data.id, data.updates);
            break;
          }

          case MessageType.ELEMENT_DELETE: {
            const data = message.data as { id: string };
            deleteElement(data.id);
            break;
          }

          case MessageType.ELEMENTS_BATCH_UPDATE: {
            const elements = message.data as CanvasElement[];
            elements.forEach((el) => {
              updateElement(el.id, el);
            });
            break;
          }

          case MessageType.CURSOR_UPDATE: {
            const data = message.data as { userId: string; cursor: { x: number; y: number } };
            setUsers((prev) =>
              prev.map((u) =>
                u.id === data.userId ? { ...u, cursor: data.cursor } : u
              )
            );
            break;
          }

          case MessageType.ELEMENT_LOCK: {
            const data = message.data as { elementId: string; userId: string };
            updateElement(data.elementId, { lockedBy: data.userId });
            break;
          }

          case MessageType.ELEMENT_UNLOCK: {
            const data = message.data as { elementId: string };
            updateElement(data.elementId, { lockedBy: null });
            break;
          }

          case MessageType.COMMENT_ADD: {
            addComment(message.data as Comment);
            break;
          }

          case MessageType.COMMENT_REPLY: {
            const data = message.data as { commentId: string; reply: Comment };
            addReplyToComment(data.commentId, data.reply);
            break;
          }
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    };

    ws.onclose = () => {
      onDisconnected?.();
      wsRef.current = null;
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    wsRef.current = ws;
  }, [boardId, setCurrentUser, setElements, setUsers, addElement, updateElement, deleteElement, addComment, addReplyToComment, onConnected, onDisconnected]);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  const send = useCallback((type: MessageType, data: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const currentUser = useBoardStore.getState().currentUser;
      wsRef.current.send(JSON.stringify({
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
    send(MessageType.ELEMENT_DELETE, id);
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

  const sendCommentAdd = useCallback((data: { x: number; y: number; text: string; mentions: string[]; parentId?: string }) => {
    send(MessageType.COMMENT_ADD, data);
  }, [send]);

  const sendCommentReply = useCallback((data: { commentId: string; text: string; mentions: string[] }) => {
    send(MessageType.COMMENT_REPLY, data);
  }, [send]);

  useEffect(() => {
    connect();
    return () => disconnect();
  }, [connect, disconnect]);

  return {
    isConnected: wsRef.current?.readyState === WebSocket.OPEN,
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
