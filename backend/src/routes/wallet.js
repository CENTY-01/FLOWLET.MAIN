import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { transferMoney, topUp, withdraw, InsufficientFundsError, UserNotFoundError } from '../lib/ledger.js';

const router = Router();
router.use(requireAuth);

// Sends at or above this amount require the wallet PIN — mirrors how real
// wallets step up security for larger transfers instead of gating every
// single send behind a PIN prompt.
const PIN_REQUIRED_THRESHOLD_CENTS = 20000; // $200

function publicUser(row) {
  return {
    id: row.id, username: row.username, email: row.email, fullName: row.full_name,
    avatarColor: row.avatar_color, balanceCents: row.balance_cents, hasPin: !!row.pin_hash
  };
}

router.get('/me', (req, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json(publicUser(row));
});

router.get('/balance', (req, res) => {
  const row = db.prepare('SELECT balance_cents FROM users WHERE id = ?').get(req.user.id);
  res.json({ balanceCents: row.balance_cents });
});

router.get('/transactions', (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const rows = db.prepare(
    'SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?'
  ).all(req.user.id, limit);
  res.json(rows);
});

router.post('/pin', (req, res) => {
  const { pin } = req.body;
  if (!/^\d{4,6}$/.test(pin || '')) return res.status(400).json({ error: 'PIN must be 4-6 digits' });
  const hash = bcrypt.hashSync(pin, 10);
  db.prepare('UPDATE users SET pin_hash = ? WHERE id = ?').run(hash, req.user.id);
  res.json({ message: 'PIN set' });
});

router.post('/send', (req, res) => {
  const { toUsername, amount, note, category, pin } = req.body;
  if (!toUsername || !amount) return res.status(400).json({ error: 'toUsername and amount are required' });

  const amountCents = Math.round(Number(amount) * 100);
  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    return res.status(400).json({ error: 'amount must be a positive number' });
  }
  if (toUsername.toLowerCase() === req.user.username.toLowerCase()) {
    return res.status(400).json({ error: "You can't send money to yourself" });
  }

  const recipient = db.prepare('SELECT * FROM users WHERE username = ?').get(toUsername.toLowerCase());
  if (!recipient) return res.status(404).json({ error: 'Recipient not found' });

  if (amountCents >= PIN_REQUIRED_THRESHOLD_CENTS) {
    const sender = db.prepare('SELECT pin_hash FROM users WHERE id = ?').get(req.user.id);
    if (sender.pin_hash) {
      if (!pin) return res.status(428).json({ error: 'PIN required for this amount', pinRequired: true });
      if (!bcrypt.compareSync(pin, sender.pin_hash)) {
        return res.status(401).json({ error: 'Incorrect PIN' });
      }
    }
  }

  try {
    const result = transferMoney({
      fromUserId: req.user.id,
      toUserId: recipient.id,
      amountCents,
      note,
      category: category || 'general'
    });

    const io = req.app.get('io');
    io?.to(`user:${recipient.id}`).emit('wallet:received', {
      transaction: result.recipientTx,
      balanceCents: result.recipientBalance,
      from: req.user.name
    });
    io?.to(`user:${req.user.id}`).emit('wallet:sent', {
      transaction: result.senderTx,
      balanceCents: result.senderBalance
    });

    res.status(201).json({
      transferId: result.transferId,
      balanceCents: result.senderBalance,
      transaction: result.senderTx
    });
  } catch (err) {
    if (err instanceof InsufficientFundsError || err instanceof UserNotFoundError) {
      return res.status(err.status).json({ error: err.message });
    }
    throw err;
  }
});

router.post('/topup', (req, res) => {
  const { amount, note } = req.body;
  const amountCents = Math.round(Number(amount) * 100);
  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    return res.status(400).json({ error: 'amount must be a positive number' });
  }
  const result = topUp({ userId: req.user.id, amountCents, note });
  const io = req.app.get('io');
  io?.to(`user:${req.user.id}`).emit('wallet:updated', { balanceCents: result.balance, transaction: result.tx });
  res.status(201).json({ balanceCents: result.balance, transaction: result.tx });
});

router.post('/withdraw', (req, res) => {
  const { amount, note } = req.body;
  const amountCents = Math.round(Number(amount) * 100);
  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    return res.status(400).json({ error: 'amount must be a positive number' });
  }
  try {
    const result = withdraw({ userId: req.user.id, amountCents, note });
    const io = req.app.get('io');
    io?.to(`user:${req.user.id}`).emit('wallet:updated', { balanceCents: result.balance, transaction: result.tx });
    res.status(201).json({ balanceCents: result.balance, transaction: result.tx });
  } catch (err) {
    if (err instanceof InsufficientFundsError) return res.status(err.status).json({ error: err.message });
    throw err;
  }
});

router.get('/lookup/:username', (req, res) => {
  const row = db.prepare('SELECT id, username, full_name, avatar_color FROM users WHERE username = ?')
    .get(req.params.username.toLowerCase());
  if (!row) return res.status(404).json({ error: 'User not found' });
  res.json({ id: row.id, username: row.username, fullName: row.full_name, avatarColor: row.avatar_color });
});

export default router;
