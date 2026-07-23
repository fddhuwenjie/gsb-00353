import { Router, Request, Response } from 'express';
import { store } from '../store/memory.js';

const router = Router();

router.post('/:boardId', (req: Request, res: Response) => {
  const { boardId } = req.params;
  const { permission, expiresAt } = req.body;
  if (!permission) {
    return res.status(400).json({ error: 'permission is required' });
  }
  const shareLink = store.createShareLink(boardId, permission, expiresAt);
  res.status(201).json(shareLink);
});

router.get('/:boardId', (req: Request, res: Response) => {
  const { boardId } = req.params;
  const shareLinks = store.getShareLinks(boardId);
  res.json(shareLinks);
});

router.get('/link/:token', (req: Request, res: Response) => {
  const { token } = req.params;
  const shareLink = store.getShareLink(token);
  if (!shareLink) {
    return res.status(404).json({ error: 'Share link not found' });
  }
  res.json(shareLink);
});

router.delete('/:linkId', (req: Request, res: Response) => {
  const { linkId } = req.params;
  const success = store.deleteShareLink(linkId);
  if (!success) {
    return res.status(404).json({ error: 'Share link not found' });
  }
  res.json({ success: true });
});

export default router;
