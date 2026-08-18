import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { transferMoney, InsufficientFundsError } from '../lib/ledger.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const incoming = db.prepare(`
    SELECT r.*, u.full_name as requester_name, u.username as requester_username, u.avatar_color as requester_color
    FROM money_requests r JOIN users u ON u.id = r.requester_id
    WHERE r.payer_id = ? ORDER BY r.created_at DESC
  `).all(req.user.id);

  const outgoing = db.prepare(`
    SELECT r.*, u.full_name as payer_name, u.username as payer_username, u.avatar_color as payer_color
    FROM money_requests r JOIN users u ON u.id = r.payer_id
    WHERE r.requester_id = ? ORDER BY r.created_at DESC
  `).all(req.user.id);

  res.json({ incoming, outgoing });
});

router.post('/', (req, res) => {
  const { fromUsername, amount, note } = req.body;
  if (!fromUsername || !amount) return res.status(400).json({ error: 'fromUsername and amount are required' });

  const amountCents = Math.round(Number(amount) * 100);
  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    return res.status(400).json({ error: 'amount must be a positive number' });
  }
  if (fromUsername.toLowerCase() === req.user.username.toLowerCase()) {
    return res.status(400).json({ error: "You can't request money from yourself" });
  }

  const payer = db.prepare('SELECT * FROM users WHERE username = ?').get(fromUsername.toLowerCase());
  if (!payer) return res.status(404).json({ error: 'User not found' });

  const id = uuid();
  const now = Date.now();
  db.prepare(`
    INSERT INTO money_requests (id, requester_id, payer_id, amount_cents, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, req.user.id, payer.id, amountCents, note || null, now);

  const io = req.app.get('io');
  io?.to(`user:${payer.id}`).emit('request:incoming', { requestId: id, from: req.user.name, amountCents, note });

  res.status(201).json({ id, requesterId: req.user.id, payerId: payer.id, amountCents, note, status: 'pending', created_at: now });
});

router.post('/:id/accept', (req, res) => {
  const request = db.prepare('SELECT * FROM money_requests WHERE id = ?').get(req.params.id);
  if (!request) return res.status(404).json({ error: 'Request not found' });
  if (request.payer_id !== req.user.id) return res.status(403).json({ error: 'Not your request to accept' });
  if (request.status !== 'pending') return res.status(400).json({ error: `Request already ${request.status}` });

  try {
    const result = transferMoney({
      fromUserId: req.user.id,
      toUserId: request.requester_id,
      amountCents: request.amount_cents,
      note: request.note || 'Money request',
      category: 'request'
    });

    db.prepare("UPDATE money_requests SET status = 'accepted', resolved_at = ? WHERE id = ?")
      .run(Date.now(), request.id);

    const io = req.app.get('io');
    io?.to(`user:${request.requester_id}`).emit('request:accepted', { requestId: request.id, amountCents: request.amount_cents });
    io?.to(`user:${req.user.id}`).emit('wallet:sent', { transaction: result.senderTx, balanceCents: result.senderBalance });

    res.json({ status: 'accepted', balanceCents: result.senderBalance });
  } catch (err) {
    if (err instanceof InsufficientFundsError) return res.status(400).json({ error: err.message });
    throw err;
  }
});

router.post('/:id/decline', (req, res) => {
  const request = db.prepare('SELECT * FROM money_requests WHERE id = ?').get(req.params.id);
  if (!request) return res.status(404).json({ error: 'Request not found' });
  if (request.payer_id !== req.user.id) return res.status(403).json({ error: 'Not your request to decline' });
  if (request.status !== 'pending') return res.status(400).json({ error: `Request already ${request.status}` });

  db.prepare("UPDATE money_requests SET status = 'declined', resolved_at = ? WHERE id = ?")
    .run(Date.now(), request.id);

  const io = req.app.get('io');
  io?.to(`user:${request.requester_id}`).emit('request:declined', { requestId: request.id });

  res.json({ status: 'declined' });
});

export default router;
