import { Router } from 'express';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/spending', (req, res) => {
  const rows = db.prepare(`
    SELECT category, SUM(-amount_cents) as total_cents, COUNT(*) as count
    FROM transactions
    WHERE user_id = ? AND amount_cents < 0
    GROUP BY category
    ORDER BY total_cents DESC
  `).all(req.user.id);

  const income = db.prepare(`
    SELECT COALESCE(SUM(amount_cents), 0) as total FROM transactions
    WHERE user_id = ? AND amount_cents > 0
  `).get(req.user.id);

  const outflow = db.prepare(`
    SELECT COALESCE(SUM(-amount_cents), 0) as total FROM transactions
    WHERE user_id = ? AND amount_cents < 0
  `).get(req.user.id);

  // Last 14 days of net balance change, for a trend sparkline
  const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
  const daily = db.prepare(`
    SELECT
      CAST(created_at / 86400000 AS INTEGER) as day_bucket,
      SUM(amount_cents) as net_cents
    FROM transactions
    WHERE user_id = ? AND created_at >= ?
    GROUP BY day_bucket
    ORDER BY day_bucket ASC
  `).all(req.user.id, fourteenDaysAgo);

  res.json({
    byCategory: rows,
    totalIncomeCents: income.total,
    totalOutflowCents: outflow.total,
    dailyNet: daily.map(d => ({ day: d.day_bucket, netCents: d.net_cents }))
  });
});

export default router;
