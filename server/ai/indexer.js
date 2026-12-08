// Keeps CLIP embeddings in the database in sync with posts and photos.
import { query } from '../db.js';
import { categoryLabel } from '../settings.js';
import { readImage } from '../images.js';
import { AI_ENABLED, TEXT_MODEL_ID, embedImage, embedText, isReady, loadModel } from './clip.js';

/** The text the model sees for a post. */
export const postCaption = (p) => `${p.title}. ${categoryLabel(p.category)}. ${p.description}`.slice(0, 400);

/** The text the model sees for a search query. */
export const queryCaption = (text) => String(text).slice(0, 300);

export async function indexPost(postId) {
  const { rows } = await query(
    `SELECT id, title, description, category,
            (text_embedding IS NULL OR text_model IS DISTINCT FROM $2) AS stale
     FROM posts WHERE id = $1`,
    [postId, TEXT_MODEL_ID],
  );
  const post = rows[0];
  if (!post) return;
  if (post.stale) {
    await query('UPDATE posts SET text_embedding = $2, text_model = $3 WHERE id = $1', [postId, await embedText(postCaption(post)), TEXT_MODEL_ID]);
  }
  const images = await query('SELECT id, filename FROM post_images WHERE post_id = $1 AND embedding IS NULL', [postId]);
  for (const img of images.rows) {
    try {
      const embedding = await embedImage(await readImage(img.filename));
      await query('UPDATE post_images SET embedding = $2 WHERE id = $1', [img.id, embedding]);
    } catch (err) {
      console.error(`[ai] could not index image ${img.id}:`, err.message);
    }
  }
}

/**
 * Indexes a post right away when the model is loaded (so "possible matches" are
 * ready immediately), otherwise in the background once it finishes loading.
 *
 * `then` runs in the background after indexing, even when it failed or AI is
 * off: without embeddings, matching still works with keywords and location.
 */
export async function indexSoon(postId, { then } = {}) {
  const job = AI_ENABLED ? loadModel().then(() => indexPost(postId)) : Promise.resolve();
  job.catch((err) => console.error(`[ai] indexing post ${postId} failed:`, err.message));
  if (then) {
    job
      .catch(() => {})
      .then(then)
      .catch((err) => console.error(`[ai] after indexing post ${postId}:`, err.message));
  }
  if (isReady()) await job.catch(() => {});
}

/**
 * Indexes every post that is missing an embedding (e.g. created while the model
 * was down), or whose text was embedded by a different text model.
 */
export async function backfill() {
  const { rows } = await query(
    `SELECT id FROM posts p
     WHERE p.text_embedding IS NULL
        OR p.text_model IS DISTINCT FROM $1
        OR EXISTS (SELECT 1 FROM post_images i WHERE i.post_id = p.id AND i.embedding IS NULL)
     ORDER BY id`,
    [TEXT_MODEL_ID],
  );
  if (!rows.length) return;
  console.log(`[ai] indexing ${rows.length} post(s)...`);
  for (const { id } of rows) await indexPost(id).catch((err) => console.error(`[ai] post ${id}:`, err.message));
  console.log('[ai] indexing done');
}
