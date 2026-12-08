// Read-only evaluation of the matching and search ranking on the demo data.
// Usage (from the project folder, after `npm run seed`): node --env-file=.env scripts/eval.js
// Prints the tables used in chapter 6 of the thesis. It only reads from the database.
import { pathToFileURL } from 'url';
import path from 'path';
import fs from 'fs/promises';

const ROOT = process.cwd();
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const { default: pool } = await imp('server/db.js');
const { loadSettings } = await imp('server/settings.js');
const { loadCandidates } = await imp('server/posts.js');
const { rank, matchQuery } = await imp('server/ai/ranking.js');
const { embedText, loadModel } = await imp('server/ai/clip.js');
const { queryCaption } = await imp('server/ai/indexer.js');

await loadSettings();
const links = JSON.parse(await fs.readFile(path.join(ROOT, '.seed-links.json'), 'utf8'));
const keyById = new Map(links.posts.map((p) => [p.id, p.key]));
const all = (await loadCandidates({ status: 'all' })).filter((p) => keyById.has(p.id));
const obj = (p) => keyById.get(p.id).replace(/-(lost|found)$/, '');

console.log('posts', all.length, 'with photos', all.filter((p) => p.images.length).length,
  'image embeddings', all.reduce((a, p) => a + p.images.filter((i) => i.embedding).length, 0),
  'text embeddings', all.filter((p) => p.text_embedding).length);

// Variants of the data/query that simulate parts of the system being switched off.
const noAi = (p) => ({ ...p, text_embedding: null, images: p.images.map((i) => ({ ...i, embedding: null })) });
const variants = {
  full: { post: (p) => p, q: (q) => q },
  noLocCat: { post: (p) => p, q: (q) => ({ ...q, place: '', room: '', category: undefined }) },
  keywordOnly: { post: noAi, q: (q) => ({ ...q, textEmb: undefined, imageEmbs: [] }) },
  clipOnly: { post: (p) => p, q: (q) => ({ ...q, keywords: '' }) },
  imageOnly: { post: (p) => ({ ...p, text_embedding: null }), q: (q) => ({ ...q, textEmb: undefined, keywords: '', place: '', room: '', category: undefined }) },
};

function stats(ranks) {
  const n = ranks.length;
  const hit = (k) => ranks.filter((r) => r && r <= k).length / n;
  const mrr = ranks.reduce((a, r) => a + (r ? 1 / r : 0), 0) / n;
  return { n, hit1: +hit(1).toFixed(3), hit3: +hit(3).toFixed(3), mrr: +mrr.toFixed(3) };
}

// ---- 1. Pair matching: lost <-> found ----------------------------------------
const pairs = [...new Set(all.map(obj))].filter((o) => all.filter((p) => obj(p) === o).length === 2);
console.log('\npairs', pairs.join(', '));
const pairRows = [];
for (const [name, v] of Object.entries(variants)) {
  const ranks = [];
  const trueScores = [];
  const wrongTop = [];
  for (const o of pairs) {
    for (const kind of ['lost', 'found']) {
      const src = all.find((p) => obj(p) === o && p.kind === kind);
      const cands = all.filter((p) => p.kind !== kind).map(v.post);
      const res = rank(v.q(matchQuery(src)), cands, { minScore: 0, limit: 1000 });
      const i = res.findIndex((r) => obj(r.post) === o);
      ranks.push(i >= 0 ? i + 1 : null);
      trueScores.push(i >= 0 ? res[i].score : 0);
      const w = res.find((r) => obj(r.post) !== o);
      wrongTop.push(w ? w.score : 0);
      if (name === 'full') pairRows.push({ o, kind, rank: i + 1, score: res[i]?.score, bestWrong: w?.score, reasons: res[i]?.reasons.join(' | ') });
    }
  }
  const s = stats(ranks);
  console.log(name.padEnd(12), JSON.stringify(s),
    'trueScore min/mean', Math.min(...trueScores).toFixed(2), (trueScores.reduce((a, b) => a + b, 0) / trueScores.length).toFixed(2),
    'bestWrong max/mean', Math.max(...wrongTop).toFixed(2), (wrongTop.reduce((a, b) => a + b, 0) / wrongTop.length).toFixed(2));
}
console.table(pairRows);

// Alert threshold: every lost x found combination, full system
const scoresTrue = [], scoresFalse = [];
for (const src of all) {
  const cands = all.filter((p) => p.kind !== src.kind);
  for (const r of rank(matchQuery(src), cands, { minScore: 0, limit: 1000 })) {
    (obj(r.post) === obj(src) ? scoresTrue : scoresFalse).push(r.score);
  }
}
for (const t of [0.35, 0.45, 0.55, 0.65]) {
  console.log(`threshold ${t}: true pairs >= t ${scoresTrue.filter((s) => s >= t).length}/${scoresTrue.length}, wrong pairs >= t ${scoresFalse.filter((s) => s >= t).length}/${scoresFalse.length}`);
}
console.log('max wrong', Math.max(...scoresFalse).toFixed(2), 'min true', Math.min(...scoresTrue).toFixed(2));

// ---- 2. Text queries in Macedonian and English ----------------------------------
const QUERIES = [
  ['бели безжични слушалки', 'white wireless earbuds', ['earbuds']],
  ['син ранец', 'blue backpack', ['backpack']],
  ['метално шише за вода', 'metal water bottle', ['bottle']],
  ['чадор', 'umbrella', ['umbrella']],
  ['научен калкулатор', 'scientific calculator', ['calc']],
  ['клучеви', 'keys', ['keys']],
  ['очила', 'glasses', ['glasses']],
  ['кожен паричник', 'leather wallet', ['wallet']],
  ['фудбалска топка', 'football', ['ball']],
  ['црвен шал', 'red scarf', ['scarf']],
  ['дигитален часовник', 'digital watch', ['watch']],
  ['џинс јакна', 'denim jacket', ['jacket']],
];
await loadModel();
const t0 = Date.now();
const qs = [];
for (const [mk, en, rel] of QUERIES) {
  for (const [lang, text] of [['mk', mk], ['en', en]]) {
    const t = Date.now();
    const textEmb = await embedText(queryCaption(text));
    qs.push({ lang, text, rel, q: { keywords: text, textEmb }, ms: Date.now() - t });
  }
}
console.log('\nquery embedding ms mean', (qs.reduce((a, q) => a + q.ms, 0) / qs.length).toFixed(1), 'total', Date.now() - t0);
const qRows = [];
for (const name of ['full', 'keywordOnly', 'clipOnly']) {
  const v = variants[name];
  const cands = all.map(v.post);
  for (const lang of ['mk', 'en', 'all']) {
    const ranks = [];
    for (const item of qs.filter((x) => lang === 'all' || x.lang === lang)) {
      const t = Date.now();
      const res = rank(v.q(item.q), cands, { minScore: 0.2, limit: 24 });
      const i = res.findIndex((r) => item.rel.includes(obj(r.post)));
      ranks.push(i >= 0 ? i + 1 : null);
      if (name === 'full' && lang !== 'all') qRows.push({ q: item.text, rank: i >= 0 ? i + 1 : '-', top: res[0] ? keyById.get(res[0].post.id) : '-', score: res[i]?.score, rankMs: Date.now() - t });
    }
    console.log(name.padEnd(12), lang, JSON.stringify(stats(ranks)), 'misses', ranks.filter((r) => !r).length);
  }
}
console.table(qRows);
await pool.end();
process.exit(0);
