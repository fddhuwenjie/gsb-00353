import { Router, Request, Response } from 'express';
import { store } from '../store/memory.js';

const router = Router();

router.get('/', (req: Request, res: Response) => {
  const boards = store.getAllBoards();
  res.json(boards);
});

router.get('/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const board = store.getBoard(id);
  if (!board) {
    return res.status(404).json({ error: 'Board not found' });
  }
  res.json(board);
});

router.post('/', (req: Request, res: Response) => {
  const { name = '未命名白板' } = req.body;
  const board = store.createBoard(name);
  res.status(201).json(board);
});

router.put('/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const updates = req.body;
  const board = store.updateBoard(id, updates);
  if (!board) {
    return res.status(404).json({ error: 'Board not found' });
  }
  res.json(board);
});

router.delete('/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const success = store.deleteBoard(id);
  if (!success) {
    return res.status(404).json({ error: 'Board not found' });
  }
  res.json({ success: true });
});

router.post('/:id/copy', (req: Request, res: Response) => {
  const { id } = req.params;
  const newBoard = store.copyBoard(id);
  if (!newBoard) {
    return res.status(404).json({ error: 'Board not found' });
  }
  res.status(201).json(newBoard);
});

export default router;
