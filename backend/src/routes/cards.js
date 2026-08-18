import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const BRANDS = ['visa', 'mastercard', 'flowlet'];
const THEMES = ['midnight', 'sunset', 'ocean', 'forest'];

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM cards WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json(rows);
});

router.post('/', (req, res) => {
  const { label, brand, theme } = req.body;
  const id = uuid();
  const now = Date.now();

  // Generates a plausible-looking (not real, not Luhn-valid-to-a-real-network)
  // card number for display purposes only — this is a portfolio demo, not
  // a payment processor, so no real card data ever exists here.
  const lastFour = String(Math.floor(1000 + Math.random() * 9000));
  const expiryMonth = 1 + Math.floor(Math.random() * 12);
  const expiryYear = new Date().getFullYear() + 3 + Math.floor(Math.random() * 3);

  db.prepare(`
    INSERT INTO cards (id, user_id, label, last_four, brand, expiry_month, expiry_year, theme, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, req.user.id, label || 'Flowlet Card',
    lastFour, BRANDS.includes(brand) ? brand : 'flowlet',
    expiryMonth, expiryYear,
    THEMES.includes(theme) ? theme : THEMES[Math.floor(Math.random() * THEMES.length)],
    now
  );

  res.status(201).json(db.prepare('SELECT * FROM cards WHERE id = ?').get(id));
});

router.delete('/:id', (req, res) => {
  const card = db.prepare('SELECT * FROM cards WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!card) return res.status(404).json({ error: 'Card not found' });
  db.prepare('DELETE FROM cards WHERE id = ?').run(req.params.id);
  res.json({ message: 'Card removed' });
});

export default router;
