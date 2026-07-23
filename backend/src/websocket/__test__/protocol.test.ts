import { WebSocket } from 'ws';
import { createServer } from 'http';
import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { createWebSocketServer } from '../../websocket/server.js';
import { initDatabase } from '../../database/db.js';
import { store } from '../../store/memory.js';
import boardsRouter from '../../routes/boards.js';
import { MessageType } from '../../types/index.js';
import type { WSMessage, CanvasElement, Comment, JoinPayload } from '../../types/index.js';

const TEST_PORT = 19876;

let httpServer: ReturnType<typeof createServer>;
let boardId: string;

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function createClient(): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${TEST_PORT}/ws`);
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}

function waitForMessage<T = any>(ws: WebSocket, timeout = 3000): Promise<T> {
  return new Promise((resolve, reject) => {
    const handler = (data: Buffer) => {
      clearTimeout(timer);
      ws.removeListener('message', handler);
      try {
        resolve(JSON.parse(data.toString()));
      } catch (e) {
        reject(e);
      }
    };
    const timer = setTimeout(() => {
      ws.removeListener('message', handler);
      reject(new Error('Message timeout'));
    }, timeout);
    ws.on('message', handler);
  });
}

function waitForMessageType<T = any>(ws: WebSocket, type: string, timeout = 3000): Promise<WSMessage & { data: T }> {
  return new Promise((resolve, reject) => {
    const handler = (data: Buffer) => {
      const msg = JSON.parse(data.toString()) as WSMessage;
      if (msg.type === type) {
        clearTimeout(timer);
        ws.removeListener('message', handler);
        resolve(msg as WSMessage & { data: T });
      }
    };
    const timer = setTimeout(() => {
      ws.removeListener('message', handler);
      reject(new Error(`Timeout waiting for ${type}`));
    }, timeout);
    ws.on('message', handler);
  });
}

function collectMessages(ws: WebSocket, duration: number): Promise<WSMessage[]> {
  return new Promise((resolve) => {
    const messages: WSMessage[] = [];
    const handler = (data: Buffer) => {
      messages.push(JSON.parse(data.toString()));
    };
    ws.on('message', handler);
    setTimeout(() => {
      ws.removeListener('message', handler);
      resolve(messages);
    }, duration);
  });
}

function send(ws: WebSocket, type: string, data: any, bId: string = boardId) {
  ws.send(JSON.stringify({
    type,
    boardId: bId,
    userId: '',
    data,
    timestamp: Date.now(),
  }));
}

async function joinBoard(ws: WebSocket, bId: string = boardId): Promise<JoinPayload> {
  const joinPromise = waitForMessageType<JoinPayload>(ws, MessageType.JOIN);
  send(ws, MessageType.JOIN, {}, bId);
  const msg = await joinPromise;
  return msg.data;
}

let passed = 0;
let failed = 0;

function test(name: string, fn: () => Promise<void>) {
  return fn().then(() => {
    passed++;
    console.log(`  ✓ ${name}`);
  }).catch((err) => {
    failed++;
    console.log(`  ✗ ${name}: ${err.message}`);
  });
}

async function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

async function setup() {
  initDatabase();
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/boards', boardsRouter);
  httpServer = createServer(app);
  createWebSocketServer(httpServer);

  await new Promise<void>((resolve) => httpServer.listen(TEST_PORT, resolve));

  const board = store.createBoard('Test Board ' + Date.now());
  boardId = board.id;
}

async function teardown() {
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));
}

async function runTests() {
  console.log('\n🔌 WebSocket Protocol Tests\n');

  await test('两个客户端可以加入同一白板', async () => {
    const clientA = await createClient();
    const clientB = await createClient();

    const dataA = await joinBoard(clientA);
    const dataB = await joinBoard(clientB);

    await assert(dataA.user.id !== dataB.user.id, '应该分配不同的 userId');
    await assert(Array.isArray(dataA.elements), 'A 应该收到元素列表');
    await assert(Array.isArray(dataA.comments), 'A 应该收到评论列表');
    await assert(Array.isArray(dataA.users), 'A 应该收到用户列表');

    clientA.close();
    clientB.close();
    await delay(200);
  });

  await test('元素增删改同步', async () => {
    const clientA = await createClient();
    const clientB = await createClient();
    await joinBoard(clientA);
    await joinBoard(clientB);

    const element: CanvasElement = {
      id: uuidv4(),
      type: 'rectangle',
      x: 100, y: 100,
      width: 50, height: 50,
      rotation: 0,
      zIndex: 1,
      strokeColor: '#000',
      strokeWidth: 2,
    };

    const addPromise = waitForMessageType<CanvasElement>(clientB, MessageType.ELEMENT_ADD);
    send(clientA, MessageType.ELEMENT_ADD, element);
    const added = await addPromise;
    await assert(added.data.id === element.id, 'B 应该收到新增元素');

    const updatePromise = waitForMessageType<{ id: string; updates: any }>(clientB, MessageType.ELEMENT_UPDATE);
    send(clientA, MessageType.ELEMENT_UPDATE, { id: element.id, updates: { x: 200 } });
    const updated = await updatePromise;
    await assert(updated.data.updates.x === 200, 'B 应该收到元素更新');

    const delPromise = waitForMessageType<{ id: string }>(clientB, MessageType.ELEMENT_DELETE);
    send(clientA, MessageType.ELEMENT_DELETE, { id: element.id });
    const deleted = await delPromise;
    await assert(deleted.data.id === element.id, 'B 应该收到元素删除');

    clientA.close();
    clientB.close();
    await delay(200);
  });

  await test('锁冲突拒绝更新和删除', async () => {
    const clientA = await createClient();
    const clientB = await createClient();
    const dataA = await joinBoard(clientA);
    const dataB = await joinBoard(clientB);

    const element: CanvasElement = {
      id: uuidv4(),
      type: 'rectangle',
      x: 0, y: 0, width: 10, height: 10,
      rotation: 0, zIndex: 1,
    };
    send(clientA, MessageType.ELEMENT_ADD, element);
    await waitForMessageType(clientB, MessageType.ELEMENT_ADD);

    const lockPromise = waitForMessageType<{ elementId: string; lockedBy: string }>(clientB, MessageType.ELEMENT_LOCK);
    send(clientA, MessageType.ELEMENT_LOCK, { elementId: element.id });
    const lockMsg = await lockPromise;
    await assert(lockMsg.data.lockedBy === dataA.user.id, 'B 应该收到锁定广播，lockedBy 字段正确');

    const errorPromise = waitForMessageType<{ message: string }>(clientB, MessageType.ERROR);
    send(clientB, MessageType.ELEMENT_UPDATE, { id: element.id, updates: { x: 999 } });
    const errMsg = await errorPromise;
    await assert(errMsg.data.message.includes('锁定'), 'B 应该收到锁定错误');

    const errorPromise2 = waitForMessageType<{ message: string }>(clientB, MessageType.ERROR);
    send(clientB, MessageType.ELEMENT_DELETE, { id: element.id });
    const errMsg2 = await errorPromise2;
    await assert(errMsg2.data.message.includes('锁定'), 'B 删除被锁定元素应该被拒绝');

    const unlockPromise = waitForMessageType<{ elementId: string }>(clientB, MessageType.ELEMENT_UNLOCK);
    send(clientA, MessageType.ELEMENT_UNLOCK, { elementId: element.id });
    await unlockPromise;

    clientA.close();
    clientB.close();
    await delay(200);
  });

  await test('评论回复广播包含 commentId', async () => {
    const clientA = await createClient();
    const clientB = await createClient();
    await joinBoard(clientA);
    const dataB = await joinBoard(clientB);

    const commentAddPromise = waitForMessageType<Comment>(clientB, MessageType.COMMENT_ADD);
    send(clientA, MessageType.COMMENT_ADD, { x: 50, y: 50, text: 'Test comment', mentions: [] });
    const commentMsg = await commentAddPromise;
    const commentId = commentMsg.data.id;
    await assert(!!commentId, 'B 应该收到评论，包含评论 id');

    const replyPromise = waitForMessageType<{ commentId: string; reply: Comment }>(clientA, MessageType.COMMENT_REPLY);
    send(clientB, MessageType.COMMENT_REPLY, { commentId, text: 'Reply text', mentions: [] });
    const replyMsg = await replyPromise;
    await assert(replyMsg.data.commentId === commentId, '回复广播应该包含 commentId');
    await assert(replyMsg.data.reply.text === 'Reply text', '回复内容应该正确');
    await assert(replyMsg.data.reply.parentId === commentId, '回复的 parentId 应该指向父评论');

    clientA.close();
    clientB.close();
    await delay(200);
  });

  await test('重复元素添加不会重复', async () => {
    const clientA = await createClient();
    const clientB = await createClient();
    await joinBoard(clientA);
    await joinBoard(clientB);

    const element: CanvasElement = {
      id: 'dup-el-' + Date.now(),
      type: 'rectangle',
      x: 0, y: 0, width: 10, height: 10,
      rotation: 0, zIndex: 1,
    };

    const messagesPromise = collectMessages(clientB, 500);
    send(clientA, MessageType.ELEMENT_ADD, element);
    send(clientA, MessageType.ELEMENT_ADD, element);
    const messages = await messagesPromise;

    const addMessages = messages.filter(m => m.type === MessageType.ELEMENT_ADD);
    await assert(addMessages.length === 1, '重复添加应该只广播一次');

    clientA.close();
    clientB.close();
    await delay(200);
  });

  await test('未 JOIN 的连接发送业务消息被拒绝', async () => {
    const client = await createClient();

    const errorPromise = waitForMessageType<{ message: string }>(client, MessageType.ERROR);
    send(client, MessageType.ELEMENT_ADD, { id: 'x', type: 'rectangle', x: 0, y: 0, width: 1, height: 1, rotation: 0, zIndex: 0 });
    const err = await errorPromise;
    await assert(err.data.message.includes('加入'), '应该提示先加入白板');

    client.close();
    await delay(200);
  });

  await test('异常断开后释放锁并广播', async () => {
    const clientA = await createClient();
    const clientB = await createClient();
    const dataA = await joinBoard(clientA);
    await joinBoard(clientB);

    const element: CanvasElement = {
      id: 'lock-el-' + Date.now(),
      type: 'rectangle',
      x: 0, y: 0, width: 10, height: 10,
      rotation: 0, zIndex: 1,
    };
    send(clientA, MessageType.ELEMENT_ADD, element);
    await waitForMessageType(clientB, MessageType.ELEMENT_ADD);

    send(clientA, MessageType.ELEMENT_LOCK, { elementId: element.id });
    await waitForMessageType(clientB, MessageType.ELEMENT_LOCK);

    const discPromise = collectMessages(clientB, 500);
    clientA.terminate();
    const discMessages = await discPromise;

    const unlockMsg = discMessages.find(m => m.type === MessageType.ELEMENT_UNLOCK);
    await assert(!!unlockMsg, '断开后应该广播解锁');
    await assert(unlockMsg.data.elementId === element.id, '解锁的 elementId 应该正确');

    const userListMsg = discMessages.find(m => m.type === MessageType.USER_LIST);
    await assert(!!userListMsg, '断开后应该广播用户列表');
    await assert(!userListMsg.data.some((u: any) => u.id === dataA.user.id), '用户列表应该移除断开的用户');

    clientB.close();
    await delay(200);
  });

  await test('重连后收到服务器快照校准', async () => {
    const clientA = await createClient();
    const clientB = await createClient();
    const dataA = await joinBoard(clientA);
    await joinBoard(clientB);

    const element: CanvasElement = {
      id: 'reconnect-el-' + Date.now(),
      type: 'rectangle',
      x: 0, y: 0, width: 10, height: 10,
      rotation: 0, zIndex: 1,
    };
    send(clientB, MessageType.ELEMENT_ADD, element);
    await waitForMessageType(clientA, MessageType.ELEMENT_ADD);

    clientA.close();
    await delay(300);

    const clientC = await createClient();
    const syncPromise = waitForMessageType<JoinPayload>(clientC, MessageType.JOIN);
    send(clientC, MessageType.JOIN, {}, boardId);
    const syncMsg = await syncPromise;

    await assert(syncMsg.data.elements.some(el => el.id === element.id), '快照应该包含之前的元素');
    await assert(syncMsg.data.users.some(u => u.id !== syncMsg.data.user.id), '快照应该包含在线用户');

    clientB.close();
    clientC.close();
    await delay(200);
  });

  await test('删除消息使用对象格式而非字符串', async () => {
    const clientA = await createClient();
    const clientB = await createClient();
    await joinBoard(clientA);
    await joinBoard(clientB);

    const element: CanvasElement = {
      id: 'del-test-' + Date.now(),
      type: 'rectangle',
      x: 0, y: 0, width: 10, height: 10,
      rotation: 0, zIndex: 1,
    };
    send(clientA, MessageType.ELEMENT_ADD, element);
    await waitForMessageType(clientB, MessageType.ELEMENT_ADD);

    const delPromise = waitForMessageType<{ id: string }>(clientB, MessageType.ELEMENT_DELETE);
    send(clientA, MessageType.ELEMENT_DELETE, { id: element.id });
    const delMsg = await delPromise;
    await assert(typeof delMsg.data === 'object' && delMsg.data.id === element.id, '删除消息 data 应该是 { id } 对象');

    clientA.close();
    clientB.close();
    await delay(200);
  });

  await test('自己锁定的元素可以继续操作', async () => {
    const clientA = await createClient();
    const clientB = await createClient();
    const dataA = await joinBoard(clientA);
    await joinBoard(clientB);

    const element: CanvasElement = {
      id: 'selflock-' + Date.now(),
      type: 'rectangle',
      x: 0, y: 0, width: 10, height: 10,
      rotation: 0, zIndex: 1,
    };
    send(clientA, MessageType.ELEMENT_ADD, element);
    await waitForMessageType(clientB, MessageType.ELEMENT_ADD);

    send(clientA, MessageType.ELEMENT_LOCK, { elementId: element.id });
    await waitForMessageType(clientB, MessageType.ELEMENT_LOCK);

    const updatePromise = waitForMessageType<{ id: string; updates: any }>(clientB, MessageType.ELEMENT_UPDATE);
    send(clientA, MessageType.ELEMENT_UPDATE, { id: element.id, updates: { x: 500 } });
    const updated = await updatePromise;
    await assert(updated.data.updates.x === 500, '自己锁定的元素应该可以更新');

    const delPromise = waitForMessageType<{ id: string }>(clientB, MessageType.ELEMENT_DELETE);
    send(clientA, MessageType.ELEMENT_DELETE, { id: element.id });
    const deleted = await delPromise;
    await assert(deleted.data.id === element.id, '自己锁定的元素应该可以删除');

    clientA.close();
    clientB.close();
    await delay(200);
  });

  await test('批量更新被锁定的元素不会广播给其他用户', async () => {
    const clientA = await createClient();
    const clientB = await createClient();
    const dataA = await joinBoard(clientA);
    await joinBoard(clientB);

    const el1: CanvasElement = { id: 'batch-1-' + Date.now(), type: 'rectangle', x: 0, y: 0, width: 10, height: 10, rotation: 0, zIndex: 1 };
    const el2: CanvasElement = { id: 'batch-2-' + Date.now(), type: 'rectangle', x: 0, y: 0, width: 10, height: 10, rotation: 0, zIndex: 1 };

    const addMessagesPromise = collectMessages(clientB, 500);
    send(clientA, MessageType.ELEMENT_ADD, el1);
    send(clientA, MessageType.ELEMENT_ADD, el2);
    const addMessages = await addMessagesPromise;
    const addMsgs = addMessages.filter(m => m.type === MessageType.ELEMENT_ADD);
    await assert(addMsgs.length === 2, '应该收到两个 ELEMENT_ADD 广播');

    send(clientA, MessageType.ELEMENT_LOCK, { elementId: el1.id });
    await waitForMessageType(clientB, MessageType.ELEMENT_LOCK);

    const batchPromise = waitForMessageType<CanvasElement[]>(clientA, MessageType.ELEMENTS_BATCH_UPDATE);
    send(clientB, MessageType.ELEMENTS_BATCH_UPDATE, [
      { ...el1, x: 999 },
      { ...el2, x: 200 },
    ]);
    const batchMsg = await batchPromise;
    await assert(batchMsg.data.length === 1, '被锁定的元素不应该出现在广播中');
    await assert(batchMsg.data[0].id === el2.id, '只有未锁定的元素应该被广播');
    await assert(batchMsg.data[0].x === 200, '未锁定元素的更新应该正确');

    clientA.close();
    clientB.close();
    await delay(200);
  });

  await test('重复评论不会创建多条（客户端 ID 去重）', async () => {
    const clientA = await createClient();
    const clientB = await createClient();
    await joinBoard(clientA);
    await joinBoard(clientB);

    const commentId = 'dup-comment-' + Date.now();
    const messagesPromise = collectMessages(clientB, 500);
    send(clientA, MessageType.COMMENT_ADD, { id: commentId, x: 0, y: 0, text: 'Duplicate test', mentions: [] });
    send(clientA, MessageType.COMMENT_ADD, { id: commentId, x: 0, y: 0, text: 'Duplicate test', mentions: [] });
    const messages = await messagesPromise;

    const commentMsgs = messages.filter(m => m.type === MessageType.COMMENT_ADD);
    await assert(commentMsgs.length === 1, '相同 ID 的评论不应该重复广播');

    clientA.close();
    clientB.close();
    await delay(200);
  });

  await test('评论回复校验所属白板', async () => {
    const clientA = await createClient();
    const clientB = await createClient();
    await joinBoard(clientA);
    await joinBoard(clientB);

    const commentId = 'reply-board-check-' + Date.now();
    send(clientA, MessageType.COMMENT_ADD, { id: commentId, x: 0, y: 0, text: 'Parent', mentions: [] });
    await waitForMessageType(clientB, MessageType.COMMENT_ADD);

    const otherBoard = store.createBoard('Other Board');
    const clientC = await createClient();
    await joinBoard(clientC, otherBoard.id);

    const errorPromise = waitForMessageType<{ message: string }>(clientC, MessageType.ERROR);
    send(clientC, MessageType.COMMENT_REPLY, { commentId, text: 'Wrong board reply', mentions: [] });
    const errMsg = await errorPromise;
    await assert(errMsg.data.message.includes('白板') || errMsg.data.message.includes('不存在'), '应该拒绝其他白板的评论回复');

    clientA.close();
    clientB.close();
    clientC.close();
    await delay(200);
  });

  await test('同一客户端重复 JOIN 不会创建重复用户', async () => {
    const client = await createClient();
    const data1 = await joinBoard(client);
    await assert(!!data1.user && !!data1.user.id, '首次 JOIN 应该返回用户信息');

    const rejoinPromise = collectMessages(client, 500);
    send(client, MessageType.JOIN, {}, boardId);
    const rejoinMessages = await rejoinPromise;

    const syncMsg = rejoinMessages.find(m => m.type === MessageType.SYNC_STATE);
    await assert(!!syncMsg, '重复 JOIN 应该收到 SYNC_STATE');
    await assert(syncMsg.data.user.id === data1.user.id, '重复 JOIN 应该返回同一个 userId');

    const users = store.getUsers(boardId);
    await assert(users.filter(u => u.id === data1.user.id).length === 1, '用户列表中不应该有重复的用户');

    client.close();
    await delay(200);
  });

  console.log(`\n  结果: ${passed} 通过, ${failed} 失败\n`);
  return failed > 0 ? 1 : 0;
}

setup()
  .then(() => runTests())
  .then((code) => teardown().then(() => process.exit(code)))
  .catch((err) => {
    console.error('Test setup failed:', err);
    teardown().then(() => process.exit(1));
  });
