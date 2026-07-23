import { Router, Request, Response } from 'express';
import { store } from '../store/memory.js';

const router = Router();

router.get('/:boardId/versions', (req: Request, res: Response) => {
  const { boardId } = req.params;
  const snapshots = store.getVersionSnapshots(boardId);
  res.json(snapshots);
});

router.post('/:boardId/versions', (req: Request, res: Response) => {
  const { boardId } = req.params;
  const { description } = req.body;
  const snapshot = store.createVersionSnapshot(boardId, description);
  if (!snapshot) {
    return res.status(404).json({ error: 'Board not found' });
  }
  res.status(201).json(snapshot);
});

router.post('/:boardId/versions/rollback/:snapshotId', (req: Request, res: Response) => {
  const { boardId, snapshotId } = req.params;
  const board = store.rollbackToVersion(boardId, snapshotId);
  if (!board) {
    return res.status(404).json({ error: 'Snapshot or board not found' });
  }
  res.json(board);
});

export default router;
