import { Router } from 'express';
import { query } from '../db.js';
import { HttpError, text, oneOf, id as parseId } from '../http.js';
import { login, requireAdmin } from '../admin.js';
import { getPost, listPosts, toSummary, setPostStatus, deletePost } from '../posts.js';
import { getSettings, saveSetting } from '../settings.js';
import { AI_ENABLED, loadModel } from '../ai/clip.js';
import { backfill } from '../ai/indexer.js';

const router = Router();

// Admins also see who posted it.
const toAdminRow = (row) => ({ ...toSummary(row), contactName: row.contact_name, contactEmail: row.contact_email });

async function findPost(req) {
  const post = await getPost(parseId(req.params.id));
  if (!post) throw new HttpError(404, 'Објавата не е пронајдена.');
  return post;
}

router.post('/login', (req, res) => {
  res.json(login(req.body?.password, req.ip));
});

// ---- Everything below needs a valid admin token ----
router.use(requireAdmin);

router.get('/posts', async (req, res) => {
  const filters = {
    kind: req.query.kind ? oneOf(req.query.kind, 'Тип', ['lost', 'found']) : undefined,
    status: oneOf(req.query.status || 'all', 'Статус', ['open', 'resolved', 'closed', 'all']),
    search: text(req.query.q, 'Пребарување', 100) || undefined,
  };
  const offset = Math.max(0, Number(req.query.offset) || 0);
  res.json(await listPosts(filters, { limit: 30, offset, map: toAdminRow }));
});

router.post('/posts/:id/status', async (req, res) => {
  const post = await findPost(req);
  const status = oneOf(req.body?.status, 'Статус', ['open', 'resolved', 'closed']);
  await setPostStatus(post.id, status, text(req.body?.note, 'Белешка', 300));
  res.json({ post: toAdminRow(await getPost(post.id)) });
});

router.delete('/posts/:id', async (req, res) => {
  await deletePost(await findPost(req));
  res.json({ ok: true });
});

router.get('/settings', (req, res) => res.json(getSettings()));

router.put('/settings/:key', async (req, res) => {
  const before = getSettings().categories; // saveSetting swaps in a new array, so this stays the old one
  const value = await saveSetting(req.params.key, req.body?.value);
  if (req.params.key === 'categories') await afterCategoriesChanged(before, value);
  res.json({ value });
});

// Posts in a deleted category move to "Друго". The category name is part of the text
// the AI reads, so posts in a renamed or deleted category get a new embedding.
async function afterCategoriesChanged(before, after) {
  const removed = before.filter((old) => !after.some((c) => c.id === old.id)).map((c) => c.id);
  const renamed = before.filter((old) => after.some((c) => c.id === old.id && c.label !== old.label)).map((c) => c.id);

  if (removed.length) {
    await query(`UPDATE posts SET category = 'other', text_embedding = NULL WHERE category = ANY($1)`, [removed]);
  }
  if (renamed.length) {
    await query('UPDATE posts SET text_embedding = NULL WHERE category = ANY($1)', [renamed]);
  }
  if ((removed.length || renamed.length) && AI_ENABLED) {
    loadModel()
      .then(backfill)
      .catch((err) => console.error('[ai] re-indexing after category change failed:', err.message));
  }
}

export default router;
