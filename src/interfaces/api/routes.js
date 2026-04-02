// src/interfaces/api/routes.js
import { Router } from 'express';
import { startSession, approvePhase, rejectPhase } from '../../orchestrator/orchestrator.js';
import { getSession } from '../../orchestrator/session.js';

export const router = Router();

router.post('/', async (req, res) => {
  const { texto, arquivos = [], repo = null } = req.body;
  if (!texto) return res.status(400).json({ error: 'texto is required' });

  try {
    const session = await startSession({ texto, arquivos, repo });
    res.status(201).json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  const session = await getSession(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  res.json(session);
});

router.post('/:id/approve', async (req, res) => {
  try {
    const session = await approvePhase(req.params.id);
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/reject', async (req, res) => {
  const { feedback } = req.body;
  if (!feedback) return res.status(400).json({ error: 'feedback is required' });

  try {
    const session = await rejectPhase(req.params.id, feedback);
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
