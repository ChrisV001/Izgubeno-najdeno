import { Router } from 'express';
import { query } from '../db.js';
import { HttpError } from '../http.js';

const router = Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/alerts/off?token=...  stops match alert emails for one post.
// Used by the "stop these emails" page and by mail apps' own unsubscribe button,
// which sends the token in the address. It is a POST so that link scanners
// opening every link in an email can't switch alerts off by accident.
router.post('/off', async (req, res) => {
  const token = String(req.query.token ?? req.body?.token ?? '');
  if (!UUID.test(token)) throw new HttpError(404, 'Оваа врска не важи.');
  const { rows } = await query('UPDATE posts SET alerts_enabled = false WHERE alerts_token = $1 RETURNING title', [token]);
  if (!rows[0]) throw new HttpError(404, 'Оваа врска не важи или објавата е избришана.');
  res.json({ title: rows[0].title });
});

export default router;
