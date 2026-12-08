// Database access for posts, plus converting rows to the JSON the client sees.
import { query } from './db.js';
import { imageUrl, thumbUrl, removeImageFiles } from './images.js';
import { TEXT_MODEL_ID } from './ai/clip.js';

const IMAGES_JSON = (withEmbeddings) => `
  COALESCE((
    SELECT json_agg(json_build_object(
      'id', i.id, 'filename', i.filename${withEmbeddings ? ", 'embedding', i.embedding" : ''}
    ) ORDER BY i.position, i.id)
    FROM post_images i WHERE i.post_id = p.id
  ), '[]'::json) AS images`;

const publicImage = (img) => ({ id: img.id, url: imageUrl(img.filename), thumbUrl: thumbUrl(img.filename) });

/** Short form, used in lists and search results. Contact details are left out. */
export function toSummary(row) {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    description: row.description.length > 160 ? `${row.description.slice(0, 157)}...` : row.description,
    category: row.category,
    place: row.place,
    room: row.room,
    happenedOn: row.happened_on,
    status: row.status,
    createdAt: row.created_at,
    image: row.images[0] ? publicImage(row.images[0]) : null,
    imageCount: row.images.length,
  };
}

/** Full public form for the post page. Never includes the token hash or embeddings. */
export function toPublic(row) {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    description: row.description,
    category: row.category,
    place: row.place,
    room: row.room,
    locationDetails: row.location_details,
    happenedOn: row.happened_on,
    whereabouts: row.whereabouts,
    contact: {
      name: row.contact_name,
      email: row.contact_email,
      phone: row.contact_phone,
      other: row.contact_other,
    },
    verificationQuestion: row.verification_question,
    alertsEnabled: row.alerts_enabled,
    status: row.status,
    resolutionNote: row.resolution_note,
    resolvedAt: row.resolved_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    images: row.images.map(publicImage),
  };
}

// A text embedding made by a different text model lives in a different space,
// so it can't be compared. Ignore it until the post is re-indexed.
function dropStaleEmbedding(row) {
  if (row.text_model !== TEXT_MODEL_ID) row.text_embedding = null;
  return row;
}

export async function getPost(id, { withEmbeddings = false } = {}) {
  const { rows } = await query(`SELECT p.*, ${IMAGES_JSON(withEmbeddings)} FROM posts p WHERE p.id = $1`, [id]);
  if (!rows[0]) return null;
  return withEmbeddings ? dropStaleEmbedding(rows[0]) : rows[0];
}

function filterSql({ kind, status, category, place, excludeId, search }) {
  const where = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replaceAll('?', `$${params.length}`));
  };
  if (kind) add('p.kind = ?', kind);
  if (status && status !== 'all') add('p.status = ?', status);
  if (category) add('p.category = ?', category);
  if (place) add('p.place = ?', place);
  if (excludeId) add('p.id <> ?', excludeId);
  if (search) {
    // Escape LIKE wildcards, so searching for "100%" finds "100%"
    const like = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
    add('(p.title ILIKE ? OR p.description ILIKE ? OR p.contact_name ILIKE ? OR p.contact_email ILIKE ?)', like);
  }
  return { where: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

export async function listPosts(filters, { limit = 24, offset = 0, map = toSummary } = {}) {
  const { where, params } = filterSql(filters);
  const { rows } = await query(
    `SELECT p.*, ${IMAGES_JSON(false)}, count(*) OVER () AS total
     FROM posts p ${where}
     ORDER BY p.created_at DESC, p.id DESC
     LIMIT ${Number(limit)} OFFSET ${Number(offset)}`,
    params,
  );
  return { items: rows.map((row) => map(row)), total: Number(rows[0]?.total ?? 0) };
}

/** Posts with their embeddings, for the AI ranking. */
export async function loadCandidates(filters) {
  const { where, params } = filterSql(filters);
  const { rows } = await query(`SELECT p.*, ${IMAGES_JSON(true)} FROM posts p ${where} ORDER BY p.created_at DESC LIMIT 5000`, params);
  return rows.map(dropStaleEmbedding);
}

export async function getStats() {
  const { rows } = await query(`
    SELECT
      count(*) FILTER (WHERE status = 'open' AND kind = 'lost')  AS open_lost,
      count(*) FILTER (WHERE status = 'open' AND kind = 'found') AS open_found,
      count(*) FILTER (WHERE status = 'resolved')                AS reunited
    FROM posts`);
  const r = rows[0];
  return { openLost: Number(r.open_lost), openFound: Number(r.open_found), reunited: Number(r.reunited) };
}

export async function setPostStatus(id, status, note = '') {
  await query(
    `UPDATE posts SET status = $2, resolution_note = $3,
       resolved_at = CASE WHEN $2 = 'open' THEN NULL ELSE now() END, updated_at = now()
     WHERE id = $1`,
    [id, status, status === 'open' ? '' : note],
  );
}

export async function deletePost(post) {
  await query('DELETE FROM posts WHERE id = $1', [post.id]);
  await Promise.all(post.images.map((i) => removeImageFiles(i.filename)));
}
