import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import { db } from '../db/index.js';
import { signToken } from '../middleware/auth.js';

const router = Router();

const PALETTE = ['#0070ba', '#00457c', '#0891b2', '#7c3aed', '#059669', '#dc2626', '#ea580c'];
const SIGNUP_BONUS_CENTS = 10000; // $100 welcome balance so the demo has something to work with

router.post('/register', (req, res) => {
  const { email, username, password, fullName } = req.body;
  if (!email || !username || !password || !fullName) {
    return res.status(400).json({ error: 'email, username, password, and fullName are required' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    return res.status(400).json({ error: 'Username must be 3-20 characters, letters/numbers/underscores only' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ? OR username = ?')
    .get(email.toLowerCase(), username.toLowerCase());
  if (existing) return res.status(409).json({ error: 'Email or username already taken' });

  const id = uuid();
  const hash = bcrypt.hashSync(password, 10);
  const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
  const now = Date.now();

  db.prepare(`
    INSERT INTO users (id, username, email, password_hash, full_name, avatar_color, balance_cents, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, username.toLowerCase(), email.toLowerCase(), hash, fullName, color, SIGNUP_BONUS_CENTS, now);

  db.prepare(`
    INSERT INTO transactions (id, transfer_id, user_id, type, category, amount_cents, note, created_at)
    VALUES (?, ?, ?, 'topup', 'welcome', ?, 'Welcome bonus', ?)
  `).run(uuid(), uuid(), id, SIGNUP_BONUS_CENTS, now);

  const user = { id, username: username.toLowerCase(), full_name: fullName };
  const token = signToken(user);
  res.status(201).json({
    token,
    user: { id, username: user.username, email: email.toLowerCase(), fullName, avatarColor: color, balanceCents: SIGNUP_BONUS_CENTS }
  });
});

router.post('/login', (req, res) => {
  const { emailOrUsername, password } = req.body;
  if (!emailOrUsername || !password) {
    return res.status(400).json({ error: 'emailOrUsername and password are required' });
  }

  const row = db.prepare('SELECT * FROM users WHERE email = ? OR username = ?')
    .get(emailOrUsername.toLowerCase(), emailOrUsername.toLowerCase());
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = signToken(row);
  res.json({
    token,
    user: {
      id: row.id, username: row.username, email: row.email, fullName: row.full_name,
      avatarColor: row.avatar_color, balanceCents: row.balance_cents
    }
  });
});

export default router;
