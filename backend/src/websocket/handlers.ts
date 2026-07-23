import { WebSocket } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { store } from '../store/memory.js';
import { MessageType, WSMessage, CanvasElement, User } from '../types/index.js';

interface ExtendedWebSocket extends WebSocket {
  userId?: string;
  boardId?: string;
  isAlive?: boolean;
}

const userColors = [
  '#EF4444', '#F97316', '#EAB308', '#22C55E', 
  '#14B8A6', '#06B6D4', '#3B82F6', '#8B5CF6',
  '#EC4899', '#F43F5E'
];

const userNames = [
  '小红', '小橙', '小黄', '小绿', '小青',
  '小蓝', '小靛', '小紫', '小粉', '小花'
];

export function handleJoin(ws: ExtendedWebSocket, boardId: string): void {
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
    ws.send(JSON.stringify({
      type: 'error',
      message: '白板人数已达上限(10人)',
    }));
    return;
  }

  ws.userId = userId;
  ws.boardId = boardId;

  ws.send(JSON.stringify({
    type: MessageType.JOIN,
    userId,
    boardId,
    data: {
      user,
      elements: store.getElements(boardId),
    },
    timestamp: Date.now(),
  } as WSMessage));

  broadcastToBoard(boardId, {
    type: MessageType.USER_LIST,
    userId: 'system',
    boardId,
    data: store.getUsers(boardId),
    timestamp: Date.now(),
  } as WSMessage);
}

export function handleLeave(ws: ExtendedWebSocket): void {
  if (ws.userId && ws.boardId) {
    store.removeUser(ws.boardId, ws.userId);
    broadcastToBoard(ws.boardId, {
      type: MessageType.LEAVE,
      userId: ws.userId,
      boardId: ws.boardId,
      data: { userId: ws.userId },
      timestamp: Date.now(),
    } as WSMessage);

    broadcastToBoard(ws.boardId, {
      type: MessageType.USER_LIST,
      userId: 'system',
      boardId: ws.boardId,
      data: store.getUsers(ws.boardId),
      timestamp: Date.now(),
    } as WSMessage);
  }
}

export function handleCursorUpdate(ws: ExtendedWebSocket, data: { x: number; y: number }): void {
  if (!ws.userId || !ws.boardId) return;
  
  store.updateUserCursor(ws.boardId, ws.userId, data);
  
  broadcastToBoard(ws.boardId, {
    type: MessageType.CURSOR_UPDATE,
    userId: ws.userId,
    boardId: ws.boardId,
    data: {
      userId: ws.userId,
      cursor: data,
    },
    timestamp: Date.now(),
  } as WSMessage, ws.userId);
}

export function handleElementAdd(ws: ExtendedWebSocket, element: CanvasElement): void {
  if (!ws.userId || !ws.boardId) return;
  
  store.addElement(ws.boardId, element);
  
  broadcastToBoard(ws.boardId, {
    type: MessageType.ELEMENT_ADD,
    userId: ws.userId,
    boardId: ws.boardId,
    data: element,
    timestamp: Date.now(),
  } as WSMessage, ws.userId);
}

export function handleElementUpdate(ws: ExtendedWebSocket, data: { id: string; updates: Partial<CanvasElement> }): void {
  if (!ws.userId || !ws.boardId) return;
  
  store.updateElement(ws.boardId, data.id, data.updates);
  
  broadcastToBoard(ws.boardId, {
    type: MessageType.ELEMENT_UPDATE,
    userId: ws.userId,
    boardId: ws.boardId,
    data,
    timestamp: Date.now(),
  } as WSMessage, ws.userId);
}

export function handleElementDelete(ws: ExtendedWebSocket, elementId: string): void {
  if (!ws.userId || !ws.boardId) return;
  
  store.deleteElement(ws.boardId, elementId);
  
  broadcastToBoard(ws.boardId, {
    type: MessageType.ELEMENT_DELETE,
    userId: ws.userId,
    boardId: ws.boardId,
    data: { id: elementId },
    timestamp: Date.now(),
  } as WSMessage, ws.userId);
}

export function handleElementsBatchUpdate(ws: ExtendedWebSocket, elements: CanvasElement[]): void {
  if (!ws.userId || !ws.boardId) return;
  
  elements.forEach(element => {
    const existing = store.getElements(ws.boardId!).find(el => el.id === element.id);
    if (existing) {
      store.updateElement(ws.boardId!, element.id, element);
    } else {
      store.addElement(ws.boardId!, element);
    }
  });
  
  broadcastToBoard(ws.boardId, {
    type: MessageType.ELEMENTS_BATCH_UPDATE,
    userId: ws.userId,
    boardId: ws.boardId,
    data: elements,
    timestamp: Date.now(),
  } as WSMessage, ws.userId);
}

export function handleElementLock(ws: ExtendedWebSocket, data: { elementId: string }): void {
  if (!ws.userId || !ws.boardId) return;

  store.lockElement(ws.boardId, data.elementId, ws.userId);

  broadcastToBoard(ws.boardId, {
    type: MessageType.ELEMENT_LOCK,
    userId: ws.userId,
    boardId: ws.boardId,
    data: { elementId: data.elementId, lockedBy: ws.userId },
    timestamp: Date.now(),
  } as WSMessage, ws.userId);
}

export function handleElementUnlock(ws: ExtendedWebSocket, data: { elementId: string }): void {
  if (!ws.userId || !ws.boardId) return;

  store.unlockElement(ws.boardId, data.elementId);

  broadcastToBoard(ws.boardId, {
    type: MessageType.ELEMENT_UNLOCK,
    userId: ws.userId,
    boardId: ws.boardId,
    data: { elementId: data.elementId },
    timestamp: Date.now(),
  } as WSMessage, ws.userId);
}

export function handleCommentAdd(ws: ExtendedWebSocket, data: { x: number; y: number; text: string; mentions: string[]; parentId?: string }): void {
  if (!ws.userId || !ws.boardId) return;

  const user = store.getUsers(ws.boardId).find(u => u.id === ws.userId);
  const userName = user?.name ?? '未知用户';
  const userColor = user?.color ?? '#000000';

  const comment = store.addComment(
    ws.boardId,
    ws.userId,
    userName,
    userColor,
    data.x,
    data.y,
    data.text,
    data.mentions || [],
    data.parentId
  );

  broadcastToBoard(ws.boardId, {
    type: MessageType.COMMENT_ADD,
    userId: ws.userId,
    boardId: ws.boardId,
    data: comment,
    timestamp: Date.now(),
  } as WSMessage);
}

export function handleCommentReply(ws: ExtendedWebSocket, data: { commentId: string; text: string; mentions: string[] }): void {
  if (!ws.userId || !ws.boardId) return;

  const user = store.getUsers(ws.boardId).find(u => u.id === ws.userId);
  const userName = user?.name ?? '未知用户';
  const userColor = user?.color ?? '#000000';

  const reply = store.addReply(data.commentId, ws.userId, userName, userColor, data.text, data.mentions || []);

  if (reply) {
    broadcastToBoard(ws.boardId, {
      type: MessageType.COMMENT_REPLY,
      userId: ws.userId,
      boardId: ws.boardId,
      data: reply,
      timestamp: Date.now(),
    } as WSMessage);
  }
}

function broadcastToBoard(boardId: string, message: WSMessage, excludeUserId?: string): void {
  const clients = wss.clients as Set<ExtendedWebSocket>;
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

let wss: any;
export function setWssInstance(instance: any): void {
  wss = instance;
}
