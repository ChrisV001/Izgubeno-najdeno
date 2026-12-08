import { Router } from 'express';
import { query, transaction } from '../db.js';
import { MAX_IMAGES_PER_POST } from '../config.js';
import { categoryIds } from '../settings.js';
import { HttpError, newToken, hashToken, tokenMatches, text, oneOf, date, id as parseId } from '../http.js';
import { uploadPostImages, storeImage, removeImageFiles } from '../images.js';
import { getPost, listPosts, loadCandidates, toPublic, toSummary } from '../posts.js';
import { indexSoon } from '../ai/indexer.js';
import { matchQuery, rank } from '../ai/ranking.js';
import { sendMatchAlerts } from '../alerts.js';

const router = Router();

function email(value) {
  const v = text(value, 'Е-пошта', 120);
  if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new HttpError(400, 'Адресата за е-пошта не изгледа точно.');
  return v;
}

// Arrives as true/false in JSON and as 'true'/'false' in multipart forms. On by default.
const flag = (v) => v == null || v === '' || v === true || v === 'true';

// Index the post, then email the posters of posts that look like it.
const indexAndAlert = (postId) => indexSoon(postId, { then: () => sendMatchAlerts(postId) });

// API field -> [database column, parser]
const FIELDS = {
  title: ['title', (v) => text(v, 'Наслов', 100, { required: true })],
  description: ['description', (v) => text(v, 'Опис', 2000)],
  category: ['category', (v) => oneOf(v, 'Категорија', categoryIds(), 'other')],
  place: ['place', (v) => text(v, 'Место', 80)],
  room: ['room', (v) => text(v, 'Училница', 40)],
  locationDetails: ['location_details', (v) => text(v, 'Повеќе за локацијата', 300)],
  happenedOn: ['happened_on', (v) => date(v, 'Датум')],
  whereabouts: ['whereabouts', (v) => text(v, 'Каде е сега', 200)],
  contactName: ['contact_name', (v) => text(v, 'Твоето име', 80, { required: true })],
  contactEmail: ['contact_email', email],
  contactPhone: ['contact_phone', (v) => text(v, 'Телефон', 40)],
  contactOther: ['contact_other', (v) => text(v, 'Друг контакт', 120)],
  verificationQuestion: ['verification_question', (v) => text(v, 'Прашање за сопственост', 200)],
  alertsEnabled: ['alerts_enabled', flag],
};
// Changing these means the text embedding has to be recomputed.
const EMBEDDED_FIELDS = new Set(['title', 'description', 'category']);

/** Parses the given fields. With partial=true only fields present in body are returned. */
function readFields(body, { partial = false } = {}) {
  const columns = {};
  for (const [key, [column, parse]] of Object.entries(FIELDS)) {
    if (partial && !(key in body)) continue;
    columns[column] = parse(body[key]);
  }
  return columns;
}

/** Loads a post and checks the secret manage token sent in the X-Manage-Token header. */
async function requireOwner(req) {
  const post = await getPost(parseId(req.params.id));
  if (!post) throw new HttpError(404, 'Објавата не е пронајдена.');
  if (!tokenMatches(req.get('x-manage-token'), post.manage_token_hash)) {
    throw new HttpError(403, 'Оваа врска за управување не важи за оваа објава.');
  }
  return post;
}

async function saveImages(files) {
  const saved = [];
  try {
    for (const file of files ?? []) saved.push(await storeImage(file.buffer));
  } catch (err) {
    await Promise.all(saved.map(removeImageFiles));
    throw err;
  }
  return saved;
}

// ---- Public ----------------------------------------------------------------

router.get('/', async (req, res) => {
  const { kind, status = 'open', category, place } = req.query;
  const filters = {
    kind: kind ? oneOf(kind, 'Тип', ['lost', 'found']) : undefined,
    status: oneOf(status, 'Статус', ['open', 'resolved', 'closed', 'all']),
    category: category ? oneOf(category, 'Категорија', categoryIds()) : undefined,
    place: place || undefined,
  };
  const limit = Math.min(60, Math.max(1, Number(req.query.limit) || 24));
  const offset = Math.max(0, Number(req.query.offset) || 0);
  res.json(await listPosts(filters, { limit, offset }));
});

router.post('/', uploadPostImages, async (req, res) => {
  const kind = oneOf(req.body.kind, 'Тип', ['lost', 'found']);
  const columns = readFields(req.body);
  const filenames = await saveImages(req.files);
  const token = newToken();

  let postId;
  try {
    postId = await transaction(async (db) => {
      const names = Object.keys(columns);
      const { rows } = await db.query(
        `INSERT INTO posts (kind, manage_token_hash, ${names.join(', ')})
         VALUES ($1, $2, ${names.map((_, i) => `$${i + 3}`).join(', ')}) RETURNING id`,
        [kind, hashToken(token), ...Object.values(columns)],
      );
      for (const [position, filename] of filenames.entries()) {
        await db.query('INSERT INTO post_images (post_id, filename, position) VALUES ($1, $2, $3)', [rows[0].id, filename, position]);
      }
      return rows[0].id;
    });
  } catch (err) {
    await Promise.all(filenames.map(removeImageFiles));
    throw err;
  }

  await indexAndAlert(postId);
  res.status(201).json({ post: toPublic(await getPost(postId)), manageToken: token });
});

router.get('/:id', async (req, res) => {
  const post = await getPost(parseId(req.params.id));
  if (!post) throw new HttpError(404, 'Објавата не е пронајдена.');
  res.json({ post: toPublic(post) });
});

// Open posts of the opposite kind that look like this one: lost <-> found.
router.get('/:id/matches', async (req, res) => {
  const post = await getPost(parseId(req.params.id), { withEmbeddings: true });
  if (!post) throw new HttpError(404, 'Објавата не е пронајдена.');
  const candidates = await loadCandidates({
    kind: post.kind === 'lost' ? 'found' : 'lost',
    status: 'open',
    excludeId: post.id,
  });
  const results = rank(matchQuery(post), candidates, { minScore: 0.35, limit: 6 });
  res.json({ results: results.map((r) => ({ post: toSummary(r.post), score: r.score, reasons: r.reasons })) });
});

router.post('/:id/responses', async (req, res) => {
  const post = await getPost(parseId(req.params.id));
  if (!post) throw new HttpError(404, 'Објавата не е пронајдена.');
  if (post.status !== 'open') throw new HttpError(409, 'Оваа објава веќе не е активна.');
  const name = text(req.body.name, 'Твоето име', 80, { required: true });
  const contact = text(req.body.contact, 'Како да те контактираат', 160, { required: true });
  const message = text(req.body.message, 'Порака', 1500, { required: true });
  const answer = text(req.body.verificationAnswer, 'Одговор', 300);
  await query('INSERT INTO responses (post_id, name, contact, message, verification_answer) VALUES ($1, $2, $3, $4, $5)', [
    post.id,
    name,
    contact,
    message,
    answer,
  ]);
  res.status(201).json({ ok: true });
});

// ---- Owner only (needs the manage token) -------------------------------------

router.get('/:id/manage', async (req, res) => {
  const post = await requireOwner(req);
  const { rows } = await query(
    `SELECT id, name, contact, message, verification_answer AS "verificationAnswer", created_at AS "createdAt"
     FROM responses WHERE post_id = $1 ORDER BY created_at DESC`,
    [post.id],
  );
  res.json({ post: toPublic(post), responses: rows });
});

router.patch('/:id', async (req, res) => {
  const post = await requireOwner(req);
  const body = req.body ?? {};
  const columns = readFields(body, { partial: true });
  const names = Object.keys(columns);
  if (names.length) {
    const reembed = Object.keys(body).some((k) => EMBEDDED_FIELDS.has(k));
    await query(
      `UPDATE posts SET ${names.map((n, i) => `${n} = $${i + 2}`).join(', ')},
         ${reembed ? 'text_embedding = NULL,' : ''} updated_at = now()
       WHERE id = $1`,
      [post.id, ...Object.values(columns)],
    );
    if (reembed) await indexAndAlert(post.id);
  }
  res.json({ post: toPublic(await getPost(post.id)) });
});

// Mark as resolved (the item got back to its owner), closed, or reopen.
router.post('/:id/status', async (req, res) => {
  const post = await requireOwner(req);
  const status = oneOf(req.body?.status, 'Статус', ['open', 'resolved', 'closed']);
  const note = text(req.body?.note, 'Белешка', 300);
  await query(
    `UPDATE posts SET status = $2, resolution_note = $3,
       resolved_at = CASE WHEN $2 = 'open' THEN NULL ELSE now() END, updated_at = now()
     WHERE id = $1`,
    [post.id, status, status === 'open' ? '' : note],
  );
  res.json({ post: toPublic(await getPost(post.id)) });
});

router.post('/:id/images', uploadPostImages, async (req, res) => {
  const post = await requireOwner(req);
  const files = req.files ?? [];
  if (post.images.length + files.length > MAX_IMAGES_PER_POST) {
    throw new HttpError(400, `Објавата може да има најмногу ${MAX_IMAGES_PER_POST} фотографии.`);
  }
  const filenames = await saveImages(files);
  const start = post.images.length;
  for (const [i, filename] of filenames.entries()) {
    await query('INSERT INTO post_images (post_id, filename, position) VALUES ($1, $2, $3)', [post.id, filename, start + i]);
  }
  await query('UPDATE posts SET updated_at = now() WHERE id = $1', [post.id]);
  await indexAndAlert(post.id);
  res.status(201).json({ post: toPublic(await getPost(post.id)) });
});

router.delete('/:id/images/:imageId', async (req, res) => {
  const post = await requireOwner(req);
  const image = post.images.find((i) => i.id === Number(req.params.imageId));
  if (!image) throw new HttpError(404, 'Фотографијата не е пронајдена.');
  await query('DELETE FROM post_images WHERE id = $1', [image.id]);
  await removeImageFiles(image.filename);
  res.json({ post: toPublic(await getPost(post.id)) });
});

router.delete('/:id', async (req, res) => {
  const post = await requireOwner(req);
  await query('DELETE FROM posts WHERE id = $1', [post.id]);
  await Promise.all(post.images.map((i) => removeImageFiles(i.filename)));
  res.json({ ok: true });
});

export default router;
