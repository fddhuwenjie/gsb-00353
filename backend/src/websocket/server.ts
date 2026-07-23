import { WebSocketServer, WebSocket } from 'ws';
import type { Server as HttpServer } from 'http';
import { MessageType, WSMessage } from '../types/index.js';
import {
  handleJoin,
  handleLeave,
  handleCursorUpdate,
  handleElementAdd,
  handleElementUpdate,
  handleElementDelete,
  handleElementsBatchUpdate,
  handleElementLock,
  handleElementUnlock,
  handleCommentAdd,
  handleCommentReply,
  setWssInstance,
} from './handlers.js';

interface ExtendedWebSocket extends WebSocket {
  userId?: string;
  boardId?: string;
  isAlive?: boolean;
}

export function createWebSocketServer(server: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });
  setWssInstance(wss);

  wss.on('connection', (ws: ExtendedWebSocket) => {
    ws.isAlive = true;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (rawData) => {
      try {
        const message: WSMessage = JSON.parse(rawData.toString());
        
        switch (message.type) {
          case MessageType.JOIN:
            handleJoin(ws, message.boardId);
            break;
          case MessageType.CURSOR_UPDATE:
            handleCursorUpdate(ws, message.data as { x: number; y: number });
            break;
          case MessageType.ELEMENT_ADD:
            handleElementAdd(ws, message.data as any);
            break;
          case MessageType.ELEMENT_UPDATE:
            handleElementUpdate(ws, message.data as any);
            break;
          case MessageType.ELEMENT_DELETE:
            handleElementDelete(ws, message.data as string);
            break;
          case MessageType.ELEMENTS_BATCH_UPDATE:
            handleElementsBatchUpdate(ws, message.data as any[]);
            break;
          case MessageType.ELEMENT_LOCK:
            handleElementLock(ws, message.data as { elementId: string });
            break;
          case MessageType.ELEMENT_UNLOCK:
            handleElementUnlock(ws, message.data as { elementId: string });
            break;
          case MessageType.COMMENT_ADD:
            handleCommentAdd(ws, message.data as { x: number; y: number; text: string; mentions: string[]; parentId?: string });
            break;
          case MessageType.COMMENT_REPLY:
            handleCommentReply(ws, message.data as { commentId: string; text: string; mentions: string[] });
            break;
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      handleLeave(ws);
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  const interval = setInterval(() => {
    wss.clients.forEach((ws: ExtendedWebSocket) => {
      if (ws.isAlive === false) {
        handleLeave(ws);
        return ws.terminate();
      }
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(interval);
  });

  return wss;
}
