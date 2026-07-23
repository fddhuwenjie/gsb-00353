import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import boardsRouter from './routes/boards.js';
import templatesRouter from './routes/templates.js';
import versionsRouter from './routes/versions.js';
import { boardCommentsRouter, commentOperationsRouter } from './routes/comments.js';
import shareRouter from './routes/share.js';
import { store } from './store/memory.js';
import { createWebSocketServer } from './websocket/server.js';
import { initDatabase } from './database/db.js';

initDatabase();

const app = express();
const server = createServer(app);
const PORT = 8353;

app.use(cors());
app.use(express.json());

app.use('/api/boards', boardsRouter);
app.use('/api/boards', versionsRouter);
app.use('/api/boards', boardCommentsRouter);
app.use('/api/comments', commentOperationsRouter);
app.use('/api/templates', templatesRouter);
app.use('/api/share', shareRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

app.get('/api/versions/snapshot/:snapshotId', (req, res) => {
  const { snapshotId } = req.params;
  const snapshot = store.getVersionSnapshot(snapshotId);
  if (!snapshot) {
    return res.status(404).json({ error: 'Snapshot not found' });
  }
  res.json(snapshot);
});

createWebSocketServer(server);

server.listen(PORT, () => {
  console.log(`🚀 后端服务运行在 http://localhost:${PORT}`);
  console.log(`🔌 WebSocket 运行在 ws://localhost:${PORT}/ws`);
});
