import { Router } from 'express';
import { categoryIds } from '../settings.js';
import { HttpError, text, oneOf } from '../http.js';
import { uploadSearchImage } from '../images.js';
import { loadCandidates, toSummary } from '../posts.js';
import { aiStatus, embedImage, embedText, isReady } from '../ai/clip.js';
import { queryCaption } from '../ai/indexer.js';
import { rank } from '../ai/ranking.js';

const router = Router();

// POST /api/search  (multipart/form-data)
//   text      what the item looks like, e.g. "blue water bottle with stickers"
//   image     a photo of the item (optional)
//   place     e.g. "Main building" (optional)
//   room      e.g. "204" (optional)
//   kind      'found' | 'lost' | '' (all)
//   category  optional hard filter
//   status    'open' (default) | 'all'
router.post('/', uploadSearchImage, async (req, res) => {
  const body = req.body ?? {};
  const q = {
    keywords: text(body.text, 'Текст за пребарување', 300),
    place: text(body.place, 'Место', 80),
    room: text(body.room, 'Училница', 40),
  };
  const kind = oneOf(body.kind, 'Тип', ['lost', 'found', ''], '');
  const category = oneOf(body.category, 'Категорија', ['', ...categoryIds()], '');
  const status = oneOf(body.status, 'Статус', ['open', 'all'], 'open');

  if (!q.keywords && !req.file && !q.place && !q.room) {
    throw new HttpError(400, 'Опиши го предметот, додај фотографија или избери место за да пребаруваш.');
  }

  // Use the AI model when it's loaded. Until then, fall back to keywords and location.
  const useAi = isReady();
  if (req.file && !useAi) {
    throw new HttpError(503, 'Пребарувањето со фотографија сè уште се вклучува. Обиди се повторно за една минута или пребарувај со зборови.');
  }
  if (useAi) {
    if (q.keywords) q.textEmb = await embedText(queryCaption(q.keywords));
    if (req.file) {
      try {
        q.imageEmbs = [await embedImage(req.file.buffer)];
      } catch {
        throw new HttpError(400, 'Таа фотографија не може да се прочита. Користи JPG, PNG или WebP.');
      }
    }
  }

  const candidates = await loadCandidates({ kind: kind || undefined, category: category || undefined, status });
  const results = rank(q, candidates);
  res.json({
    usedAi: useAi,
    ai: aiStatus(),
    results: results.map((r) => ({ post: toSummary(r.post), score: r.score, reasons: r.reasons, signals: r.signals })),
  });
});

export default router;
