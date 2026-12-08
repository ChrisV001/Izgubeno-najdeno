// Multi-modal ranking.
//
// A query can contain any mix of text, a photo and a location. Each post is
// compared to it with several independent "signals", each scaled to 0..1:
//
//   visual    query photo  <-> post photos        (CLIP image vs image)
//   cross     query text   <-> post photos, and
//             query photo  <-> post description  (CLIP text vs image)
//   semantic  query text   <-> post description  (CLIP text vs text)
//   keyword   shared words, catches names, brands and exact words
//   location  same place / same room
//
// Only signals that apply are used. A text-only query has no "visual" signal,
// and a post without photos is judged on its text, so it isn't punished.
import { cosine } from './clip.js';
import { OTHER_PLACE } from '../config.js';
import { categoryLabel } from '../settings.js';

// Raw CLIP cosine values sit in narrow, different bands per comparison type.
// These ranges map "clearly unrelated" to 0 and "clearly the same thing" to 1.
// They were measured with real photos of school items and Macedonian and
// English text (CLIP ViT-B/32 photos + multilingual CLIP text).
const RANGES = {
  visual: [0.62, 0.92],
  cross: [0.21, 0.32],
  semantic: [0.84, 0.97],
};
// How much each signal counts when picking the strongest one. Text-to-text
// similarity is noisy for short queries, and a shared word like "црн" proves little.
const TRUST = { visual: 1, cross: 1, semantic: 0.8, keyword: 0.85 };

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const scale = (v, [lo, hi]) => clamp01((v - lo) / (hi - lo));

function bestPair(as, bs) {
  let best = -1;
  for (const a of as) for (const b of bs) best = Math.max(best, cosine(a, b));
  return best;
}

// ---- Keywords --------------------------------------------------------------

// Lowercase and drop accents (č -> c, ќ -> к) so spelling variants still match.
const fold = (str) =>
  String(str ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '');

const STOPWORDS = new Set(
  fold(`a an the and or of in on at to for with my your is was it its i we lost found near by from this that
   have has had left forgot someone some photo picture item thing please help
   и или на во со од за до по при кај без низ околу но а да не ќе ли дека тоа тој таа тие ние вие јас ти
   мој моја мое мои мојот мојата моето ме мене ми го ја ги му ѝ се е сум си беше бев има имаше
   еден една едно некој нешто предмет изгубив изгуби изгубен изгубена изгубено изгубени
   најдов најде најден најдена најдено најдени барам бара ве молам помош фотографија слика
   i na vo so od za do moj moja moe moi ja go se e izgubeno najdeno`).split(/\s+/),
);

/** Words worth matching, folded for comparison. */
export function tokenize(str) {
  return words(str).map((w) => w.key);
}

/** Like tokenize, but also keeps each word as written, for showing it to people. */
function words(str) {
  return String(str ?? '')
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .map((raw) => ({ raw, key: fold(raw) }))
    .filter(({ key }) => key && (key.length >= 2 || /\d/.test(key)) && !STOPWORDS.has(key));
}

function commonPrefix(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

// Macedonian changes word endings a lot: ранец/ранецот, клуч/клучеви, сина/сино.
// Two words match when they share almost all of the shorter word's beginning.
function wordsMatch(q, p) {
  if (q === p) return true;
  const shorter = Math.min(q.length, p.length);
  if (shorter < 3) return false;
  const c = commonPrefix(q, p);
  return c === shorter || (c >= 3 && c >= shorter - 1) || (c >= 4 && c >= shorter - 2);
}

function keywordScore(queryWords, post) {
  const postTokens = [...new Set(tokenize(`${post.title} ${post.description} ${categoryLabel(post.category)} ${post.location_details}`))];
  const matched = queryWords.filter((q) => postTokens.some((p) => wordsMatch(q.key, p))).map((q) => q.raw);
  return { score: matched.length / queryWords.length, matched };
}

// ---- Location --------------------------------------------------------------

const ROOM_WORDS = new Set('room classroom class rm nr no ucilnica soba kabinet училница соба кабинет просторија бр'.split(' '));
/** "Room 204", "classroom 204" and "204" all become "204". */
export const normRoom = (room) =>
  String(room ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t && !ROOM_WORDS.has(t))
    .join('');
const samePlace = (a, b) => a && b && a.trim().toLowerCase() === b.trim().toLowerCase();

function locationScore(q, post) {
  const wantPlace = q.place && q.place !== OTHER_PLACE ? q.place : '';
  const wantRoom = normRoom(q.room);
  if (!wantPlace && !wantRoom) return null;
  const placeHit = Boolean(wantPlace && samePlace(wantPlace, post.place));
  const roomHit = Boolean(wantRoom && (wantRoom === normRoom(post.room) || tokenize(post.location_details).includes(wantRoom)));
  let score;
  if (wantPlace && wantRoom) score = placeHit && roomHit ? 1 : roomHit ? 0.7 : placeHit ? 0.4 : 0;
  else score = placeHit || roomHit ? 1 : 0;
  const label = roomHit ? `Иста училница${post.room ? ` (${post.room})` : ''}` : placeHit ? `Исто место (${post.place})` : null;
  return { score, label };
}

// ---- Putting it together ---------------------------------------------------

/**
 * @param q query: { textEmb?, imageEmbs?, keywords?, place?, room?, category? }
 *          q.category is a soft signal (used for "possible matches"), not a filter.
 * @param post a post row with text_embedding and images[{ embedding }]
 */
export function scorePost(q, post) {
  const signals = {};
  const postImages = (post.images ?? []).map((i) => i.embedding).filter(Boolean);
  const queryImages = q.imageEmbs ?? [];

  if (queryImages.length && postImages.length) signals.visual = scale(bestPair(queryImages, postImages), RANGES.visual);

  const cross = [];
  if (q.textEmb && postImages.length) cross.push(bestPair([q.textEmb], postImages));
  if (queryImages.length && post.text_embedding) cross.push(bestPair(queryImages, [post.text_embedding]));
  if (cross.length) signals.cross = scale(Math.max(...cross), RANGES.cross);

  if (q.textEmb && post.text_embedding) signals.semantic = scale(cosine(q.textEmb, post.text_embedding), RANGES.semantic);

  const queryWords = words(q.keywords);
  let matchedWords = [];
  if (queryWords.length) {
    const kw = keywordScore(queryWords, post);
    signals.keyword = kw.score;
    matchedWords = kw.matched;
  }

  // Content: mostly the strongest signal (one confident modality is enough),
  // plus the average so agreement between modalities pushes a post higher.
  const values = Object.entries(signals).map(([k, v]) => v * TRUST[k]);
  const content = values.length ? 0.6 * Math.max(...values) + 0.4 * (values.reduce((a, b) => a + b, 0) / values.length) : null;

  const location = locationScore(q, post);
  const sameCategory = q.category ? (q.category === post.category ? 1 : 0) : null;

  const parts = [];
  if (content != null) parts.push([content, 1]);
  if (location) parts.push([location.score, 0.25]);
  if (sameCategory != null) parts.push([sameCategory, 0.15]);
  const totalWeight = parts.reduce((a, [, w]) => a + w, 0);
  const score = totalWeight ? parts.reduce((a, [v, w]) => a + v * w, 0) / totalWeight : 0;

  const reasons = [];
  if (signals.visual >= 0.45) reasons.push('Фотографиите се слични');
  if (signals.cross >= 0.45) reasons.push(q.textEmb && postImages.length ? 'Фотографијата одговара на описот' : 'Описот одговара на фотографијата');
  if (signals.semantic >= 0.45) reasons.push('Сличен опис');
  if (matchedWords.length) reasons.push(`Ги спомнува ${matchedWords.slice(0, 3).map((w) => `„${w}“`).join(', ')}`);
  if (location?.label) reasons.push(location.label);
  if (sameCategory) reasons.push('Иста категорија');

  const round = (v) => (v == null ? null : Math.round(v * 100) / 100);
  return {
    score: round(score),
    signals: Object.fromEntries([...Object.entries(signals), ['location', location?.score]].map(([k, v]) => [k, round(v)])),
    reasons,
  };
}

/** The query that finds posts looking like `post` (loaded with its embeddings). */
export function matchQuery(post) {
  return {
    textEmb: post.text_embedding,
    imageEmbs: post.images.map((i) => i.embedding).filter(Boolean),
    keywords: post.title,
    place: post.place,
    room: post.room,
    category: post.category,
  };
}

/** Scores and sorts posts, best first, dropping weak results. */
export function rank(q, posts, { minScore = 0.2, limit = 24 } = {}) {
  return posts
    .map((post) => ({ post, ...scorePost(q, post) }))
    .filter((r) => r.score >= minScore)
    .sort((a, b) => b.score - a.score || new Date(b.post.created_at) - new Date(a.post.created_at))
    .slice(0, limit);
}
