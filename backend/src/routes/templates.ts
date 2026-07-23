import { Router, Request, Response } from 'express';
import { store } from '../store/memory.js';

const router = Router();

router.get('/', (req: Request, res: Response) => {
  const templates = store.getAllTemplates();
  res.json(templates);
});

router.get('/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const template = store.getTemplate(id);
  if (!template) {
    return res.status(404).json({ error: 'Template not found' });
  }
  res.json(template);
});

router.post('/', (req: Request, res: Response) => {
  const { name, description, category, elements } = req.body;
  if (!name || !category || !elements) {
    return res.status(400).json({ error: 'name, category, and elements are required' });
  }
  const template = store.createTemplate(name, description || '', category, elements);
  res.status(201).json(template);
});

router.delete('/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const success = store.deleteTemplate(id);
  if (!success) {
    return res.status(404).json({ error: 'Template not found' });
  }
  res.json({ success: true });
});

export default router;
