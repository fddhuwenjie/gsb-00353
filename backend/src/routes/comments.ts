import { Router, Request, Response } from 'express';
import { store } from '../store/memory.js';

const boardCommentsRouter = Router();

boardCommentsRouter.get('/:boardId/comments', (req: Request, res: Response) => {
  const { boardId } = req.params;
  const comments = store.getComments(boardId);
  res.json(comments);
});

boardCommentsRouter.post('/:boardId/comments', (req: Request, res: Response) => {
  const { boardId } = req.params;
  const { userId, userName, userColor, x, y, text, mentions, parentId } = req.body;
  if (!userId || !userName || !userColor || !text) {
    return res.status(400).json({ error: 'userId, userName, userColor, and text are required' });
  }
  const comment = store.addComment(boardId, userId, userName, userColor, x || 0, y || 0, text, mentions || [], parentId);
  if (!comment) {
    return res.status(409).json({ error: 'Comment already exists' });
  }
  res.status(201).json(comment);
});

const commentOperationsRouter = Router();

commentOperationsRouter.delete('/:commentId', (req: Request, res: Response) => {
  const { commentId } = req.params;
  const success = store.deleteComment(commentId);
  if (!success) {
    return res.status(404).json({ error: 'Comment not found' });
  }
  res.json({ success: true });
});

commentOperationsRouter.post('/:commentId/resolve', (req: Request, res: Response) => {
  const { commentId } = req.params;
  const success = store.resolveComment(commentId);
  if (!success) {
    return res.status(404).json({ error: 'Comment not found' });
  }
  res.json({ success: true });
});

commentOperationsRouter.post('/:commentId/reply', (req: Request, res: Response) => {
  const { commentId } = req.params;
  const { userId, userName, userColor, text, mentions } = req.body;
  if (!userId || !userName || !userColor || !text) {
    return res.status(400).json({ error: 'userId, userName, userColor, and text are required' });
  }
  const reply = store.addReply(commentId, userId, userName, userColor, text, mentions || []);
  if (!reply) {
    return res.status(404).json({ error: 'Parent comment not found' });
  }
  res.status(201).json(reply);
});

export { boardCommentsRouter, commentOperationsRouter };
