import { WebSocketServer, WebSocket } from 'ws';
import type { Server as HttpServer } from 'http';
import { MessageType, type WSMessage } from '../types/index.js';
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
  type ExtendedWebSocket,
} from './handlers.js';

export function createWebSocketServer(server: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });
  setWssInstance(wss);

  wss.on('connection', (ws: ExtendedWebSocket) => {
    ws.isAlive = true;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (rawData) => {
      let message: WSMessage;
      try {
        message = JSON.parse(rawData.toString()) as WSMessage;
      } catch {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: MessageType.ERROR,
            userId: '',
            boardId: '',
            data: { message: '无效的消息格式', code: 'INVALID_JSON' },
            timestamp: Date.now(),
          }));
        }
        return;
      }

      if (!message || typeof message.type !== 'string') {
        return;
      }

      if (message.type === MessageType.JOIN) {
        handleJoin(ws, message);
        return;
      }

      if (!ws.userId || !ws.boardId) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: MessageType.ERROR,
            userId: '',
            boardId: message.boardId || '',
            data: { message: '请先加入白板', code: 'NOT_JOINED' },
            timestamp: Date.now(),
          }));
        }
        return;
      }

      if (message.boardId !== ws.boardId) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: MessageType.ERROR,
            userId: ws.userId,
            boardId: ws.boardId,
            data: { message: '白板不匹配', code: 'BOARD_MISMATCH' },
            timestamp: Date.now(),
          }));
        }
        return;
      }

      try {
        switch (message.type) {
          case MessageType.CURSOR_UPDATE:
            handleCursorUpdate(ws, message);
            break;
          case MessageType.ELEMENT_ADD:
            handleElementAdd(ws, message);
            break;
          case MessageType.ELEMENT_UPDATE:
            handleElementUpdate(ws, message);
            break;
          case MessageType.ELEMENT_DELETE:
            handleElementDelete(ws, message);
            break;
          case MessageType.ELEMENTS_BATCH_UPDATE:
            handleElementsBatchUpdate(ws, message);
            break;
          case MessageType.ELEMENT_LOCK:
            handleElementLock(ws, message);
            break;
          case MessageType.ELEMENT_UNLOCK:
            handleElementUnlock(ws, message);
            break;
          case MessageType.COMMENT_ADD:
            handleCommentAdd(ws, message);
            break;
          case MessageType.COMMENT_REPLY:
            handleCommentReply(ws, message);
            break;
          case MessageType.LEAVE:
            handleLeave(ws);
            break;
        }
      } catch (error) {
        console.error('WebSocket handler error:', error);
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
    wss.clients.forEach((ws) => {
      const extWs = ws as ExtendedWebSocket;
      if (extWs.isAlive === false) {
        handleLeave(extWs);
        return extWs.terminate();
      }
      extWs.isAlive = false;
      extWs.ping();
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(interval);
  });

  return wss;
}
