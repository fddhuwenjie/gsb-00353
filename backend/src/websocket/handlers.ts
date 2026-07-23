import { WebSocket } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { store } from '../store/memory.js';
import {
  MessageType,
  type WSMessage,
  type CanvasElement,
  type User,
  type JoinPayload,
  type ElementUpdatePayload,
  type ElementLockPayload,
  type CommentReplyPayload,
} from '../types/index.js';

export interface ExtendedWebSocket extends WebSocket {
  userId?: string;
  boardId?: string;
  isAlive?: boolean;
  connectionId?: string;
}

const userColors = [
  '#EF4444', '#F97316', '#EAB308', '#22C55E',
  '#14B8A6', '#06B6D4', '#3B82F6', '#8B5CF6',
  '#EC4899', '#F43F5E',
];

const userNames = [
  '小红', '小橙', '小黄', '小绿', '小青',
  '小蓝', '小靛', '小紫', '小粉', '小花',
];

let wssInstance: any;

export function setWssInstance(instance: any): void {
  wssInstance = instance;
}

function sendError(ws: ExtendedWebSocket, message: string, code?: string): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({
      type: MessageType.ERROR,
      userId: ws.userId || '',
      boardId: ws.boardId || '',
      data: { message, code },
      timestamp: Date.now(),
    }));
  }
}

function buildSnapshot(boardId: string, user: User): JoinPayload {
  return {
    user,
    elements: store.getElements(boardId),
    comments: store.getComments(boardId),
    users: store.getUsers(boardId),
  };
}

function broadcastToBoard(boardId: string, message: WSMessage, excludeUserId?: string): void {
  if (!wssInstance) return;
  const clients = wssInstance.clients as Set<ExtendedWebSocket>;
  clients.forEach(client => {
    if (
      client.readyState === WebSocket.OPEN &&
      client.boardId === boardId &&
      client.userId !== excludeUserId
    ) {
      client.send(JSON.stringify(message));
    }
  });
}

function releaseUserLocks(boardId: string, userId: string): void {
  const elements = store.getElements(boardId);
  const lockedElements = elements.filter(el => el.lockedBy === userId);
  for (const el of lockedElements) {
    store.unlockElement(boardId, el.id);
    broadcastToBoard(boardId, {
      type: MessageType.ELEMENT_UNLOCK,
      userId: 'system',
      boardId,
      data: { elementId: el.id },
      timestamp: Date.now(),
    });
  }
}

export function handleJoin(ws: ExtendedWebSocket, message: WSMessage): void {
  const boardId = message.boardId;
  if (!boardId || typeof boardId !== 'string') {
    sendError(ws, '缺少 boardId', 'INVALID_BOARD');
    return;
  }

  const board = store.getBoard(boardId);
  if (!board) {
    sendError(ws, '白板不存在', 'BOARD_NOT_FOUND');
    return;
  }

  if (ws.userId && ws.boardId && ws.boardId !== boardId) {
    handleLeave(ws);
  }

  if (ws.userId && ws.boardId === boardId) {
    const user = store.getUsers(boardId).find(u => u.id === ws.userId);
    if (user) {
      ws.connectionId = uuidv4();
      const snapshot = buildSnapshot(boardId, user);
      ws.send(JSON.stringify({
        type: MessageType.SYNC_STATE,
        userId: ws.userId,
        boardId,
        data: snapshot,
        timestamp: Date.now(),
      }));
      return;
    }
  }

  const userId = uuidv4();
  const colorIndex = store.getUserCount(boardId) % 10;
  const user: User = {
    id: userId,
    name: userNames[colorIndex],
    color: userColors[colorIndex],
    cursor: { x: 0, y: 0 },
    boardId,
  };

  const success = store.addUser(boardId, user);
  if (!success) {
    sendError(ws, '白板人数已达上限(10人)', 'BOARD_FULL');
    return;
  }

  ws.userId = userId;
  ws.boardId = boardId;
  ws.connectionId = uuidv4();

  const snapshot = buildSnapshot(boardId, user);
  ws.send(JSON.stringify({
    type: MessageType.JOIN,
    userId,
    boardId,
    data: snapshot,
    timestamp: Date.now(),
  }));

  broadcastToBoard(boardId, {
    type: MessageType.USER_LIST,
    userId: 'system',
    boardId,
    data: store.getUsers(boardId),
    timestamp: Date.now(),
  });
}

export function handleLeave(ws: ExtendedWebSocket): void {
  if (ws.userId && ws.boardId) {
    releaseUserLocks(ws.boardId, ws.userId);
    store.removeUser(ws.boardId, ws.userId);

    broadcastToBoard(ws.boardId, {
      type: MessageType.LEAVE,
      userId: ws.userId,
      boardId: ws.boardId,
      data: { userId: ws.userId },
      timestamp: Date.now(),
    });

    broadcastToBoard(ws.boardId, {
      type: MessageType.USER_LIST,
      userId: 'system',
      boardId: ws.boardId,
      data: store.getUsers(ws.boardId),
      timestamp: Date.now(),
    });
  }
  ws.userId = undefined;
  ws.boardId = undefined;
}

function requireJoined(ws: ExtendedWebSocket, message: WSMessage): boolean {
  if (!ws.userId || !ws.boardId) {
    sendError(ws, '请先加入白板', 'NOT_JOINED');
    return false;
  }
  if (message.boardId !== ws.boardId) {
    sendError(ws, '白板不匹配', 'BOARD_MISMATCH');
    return false;
  }
  return true;
}

function isLockedByOther(boardId: string, elementId: string, userId: string): boolean {
  const el = store.getElements(boardId).find(e => e.id === elementId);
  return !!(el && el.lockedBy && el.lockedBy !== userId);
}

export function handleCursorUpdate(ws: ExtendedWebSocket, message: WSMessage): void {
  if (!requireJoined(ws, message)) return;
  const data = message.data as { x: number; y: number };
  if (typeof data?.x !== 'number' || typeof data?.y !== 'number') return;

  store.updateUserCursor(ws.boardId!, ws.userId!, data);

  broadcastToBoard(ws.boardId!, {
    type: MessageType.CURSOR_UPDATE,
    userId: ws.userId!,
    boardId: ws.boardId!,
    data: { userId: ws.userId!, cursor: data },
    timestamp: Date.now(),
  }, ws.userId);
}

export function handleElementAdd(ws: ExtendedWebSocket, message: WSMessage): void {
  if (!requireJoined(ws, message)) return;
  const element = message.data as CanvasElement;
  if (!element || !element.id || !element.type) {
    sendError(ws, '无效的元素数据', 'INVALID_ELEMENT');
    return;
  }

  const existing = store.getElements(ws.boardId!).find(el => el.id === element.id);
  if (existing) {
    return;
  }

  store.addElement(ws.boardId!, element);

  broadcastToBoard(ws.boardId!, {
    type: MessageType.ELEMENT_ADD,
    userId: ws.userId!,
    boardId: ws.boardId!,
    data: element,
    timestamp: Date.now(),
  }, ws.userId);
}

export function handleElementUpdate(ws: ExtendedWebSocket, message: WSMessage): void {
  if (!requireJoined(ws, message)) return;
  const data = message.data as ElementUpdatePayload;
  if (!data || !data.id || !data.updates) {
    sendError(ws, '无效的更新数据', 'INVALID_UPDATE');
    return;
  }

  if (isLockedByOther(ws.boardId!, data.id, ws.userId!)) {
    sendError(ws, '元素已被其他用户锁定', 'ELEMENT_LOCKED');
    return;
  }

  if (data.updates.lockedBy !== undefined) {
    delete (data.updates as Record<string, unknown>).lockedBy;
  }

  store.updateElement(ws.boardId!, data.id, data.updates);

  broadcastToBoard(ws.boardId!, {
    type: MessageType.ELEMENT_UPDATE,
    userId: ws.userId!,
    boardId: ws.boardId!,
    data,
    timestamp: Date.now(),
  }, ws.userId);
}

export function handleElementDelete(ws: ExtendedWebSocket, message: WSMessage): void {
  if (!requireJoined(ws, message)) return;
  const data = message.data as { id: string };
  if (!data || !data.id) {
    sendError(ws, '无效的删除请求', 'INVALID_DELETE');
    return;
  }

  if (isLockedByOther(ws.boardId!, data.id, ws.userId!)) {
    sendError(ws, '元素已被其他用户锁定', 'ELEMENT_LOCKED');
    return;
  }

  store.deleteElement(ws.boardId!, data.id);

  broadcastToBoard(ws.boardId!, {
    type: MessageType.ELEMENT_DELETE,
    userId: ws.userId!,
    boardId: ws.boardId!,
    data: { id: data.id },
    timestamp: Date.now(),
  }, ws.userId);
}

export function handleElementsBatchUpdate(ws: ExtendedWebSocket, message: WSMessage): void {
  if (!requireJoined(ws, message)) return;
  const elements = message.data as CanvasElement[];
  if (!Array.isArray(elements)) return;

  const appliedElements: CanvasElement[] = [];

  for (const element of elements) {
    if (isLockedByOther(ws.boardId!, element.id, ws.userId!)) continue;
    const existing = store.getElements(ws.boardId!).find(el => el.id === element.id);
    if (existing) {
      const { lockedBy, ...updates } = element;
      store.updateElement(ws.boardId!, element.id, updates);
      appliedElements.push({ ...existing, ...updates });
    } else {
      store.addElement(ws.boardId!, element);
      appliedElements.push(element);
    }
  }

  if (appliedElements.length > 0) {
    broadcastToBoard(ws.boardId!, {
      type: MessageType.ELEMENTS_BATCH_UPDATE,
      userId: ws.userId!,
      boardId: ws.boardId!,
      data: appliedElements,
      timestamp: Date.now(),
    }, ws.userId);
  }
}

export function handleElementLock(ws: ExtendedWebSocket, message: WSMessage): void {
  if (!requireJoined(ws, message)) return;
  const data = message.data as { elementId: string };
  if (!data || !data.elementId) {
    sendError(ws, '无效的锁定请求', 'INVALID_LOCK');
    return;
  }

  const el = store.getElements(ws.boardId!).find(e => e.id === data.elementId);
  if (!el) {
    sendError(ws, '元素不存在', 'ELEMENT_NOT_FOUND');
    return;
  }
  if (el.lockedBy && el.lockedBy !== ws.userId) {
    sendError(ws, '元素已被其他用户锁定', 'ELEMENT_LOCKED');
    return;
  }

  store.lockElement(ws.boardId!, data.elementId, ws.userId!);

  const lockPayload: ElementLockPayload = { elementId: data.elementId, lockedBy: ws.userId! };
  broadcastToBoard(ws.boardId!, {
    type: MessageType.ELEMENT_LOCK,
    userId: ws.userId!,
    boardId: ws.boardId!,
    data: lockPayload,
    timestamp: Date.now(),
  });
}

export function handleElementUnlock(ws: ExtendedWebSocket, message: WSMessage): void {
  if (!requireJoined(ws, message)) return;
  const data = message.data as { elementId: string };
  if (!data || !data.elementId) {
    sendError(ws, '无效的解锁请求', 'INVALID_UNLOCK');
    return;
  }

  const el = store.getElements(ws.boardId!).find(e => e.id === data.elementId);
  if (!el) return;
  if (el.lockedBy && el.lockedBy !== ws.userId) {
    sendError(ws, '不能解锁其他用户的锁定', 'NOT_LOCK_OWNER');
    return;
  }

  store.unlockElement(ws.boardId!, data.elementId);

  broadcastToBoard(ws.boardId!, {
    type: MessageType.ELEMENT_UNLOCK,
    userId: ws.userId!,
    boardId: ws.boardId!,
    data: { elementId: data.elementId },
    timestamp: Date.now(),
  });
}

export function handleCommentAdd(ws: ExtendedWebSocket, message: WSMessage): void {
  if (!requireJoined(ws, message)) return;
  const data = message.data as { id?: string; x: number; y: number; text: string; mentions?: string[]; parentId?: string };
  if (!data || typeof data.text !== 'string' || !data.text.trim()) {
    sendError(ws, '评论内容不能为空', 'INVALID_COMMENT');
    return;
  }

  const user = store.getUsers(ws.boardId!).find(u => u.id === ws.userId);
  const userName = user?.name ?? '未知用户';
  const userColor = user?.color ?? '#000000';

  const comment = store.addComment(
    ws.boardId!,
    ws.userId!,
    userName,
    userColor,
    data.x ?? 0,
    data.y ?? 0,
    data.text,
    data.mentions || [],
    data.parentId,
    data.id
  );

  if (comment) {
    broadcastToBoard(ws.boardId!, {
      type: MessageType.COMMENT_ADD,
      userId: ws.userId!,
      boardId: ws.boardId!,
      data: comment,
      timestamp: Date.now(),
    }, ws.userId);
  }
}

export function handleCommentReply(ws: ExtendedWebSocket, message: WSMessage): void {
  if (!requireJoined(ws, message)) return;
  const data = message.data as unknown as { commentId: string; text: string; mentions?: string[]; id?: string };
  if (!data || !data.commentId || typeof data.text !== 'string' || !data.text.trim()) {
    sendError(ws, '回复内容不能为空', 'INVALID_REPLY');
    return;
  }

  const user = store.getUsers(ws.boardId!).find(u => u.id === ws.userId);
  const userName = user?.name ?? '未知用户';
  const userColor = user?.color ?? '#000000';

  const reply = store.addReply(
    data.commentId,
    ws.userId!,
    userName,
    userColor,
    data.text,
    data.mentions || [],
    ws.boardId!,
    data.id
  );

  if (reply) {
    const replyPayload: CommentReplyPayload = { commentId: data.commentId, reply };
    broadcastToBoard(ws.boardId!, {
      type: MessageType.COMMENT_REPLY,
      userId: ws.userId!,
      boardId: ws.boardId!,
      data: replyPayload,
      timestamp: Date.now(),
    }, ws.userId);
  } else {
    sendError(ws, '父评论不存在或不属于当前白板', 'PARENT_NOT_FOUND');
  }
}
