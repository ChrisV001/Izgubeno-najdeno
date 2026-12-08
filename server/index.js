import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { query, initDb } from './db.js';
import { MAX_IMAGES_PER_POST, MAX_IMAGE_BYTES } from './config.js';
import { getSettings, loadSettings } from './settings.js';
import { UPLOAD_DIR } from './images.js';
import { getStats } from './posts.js';
import { AI_ENABLED, aiStatus, loadModel } from './ai/clip.js';
import { backfill } from './ai/indexer.js';
import postsRouter from './routes/posts.js';
import searchRouter from './routes/search.js';
import alertsRouter from './routes/alerts.js';
import adminRouter from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '100kb' }));

// ---- API -------------------------------------------------------------------

app.get('/api/meta', (req, res) => {
  const { categories, places, announcement } = getSettings();
  res.json({ categories, places, announcement, maxImages: MAX_IMAGES_PER_POST, maxImageBytes: MAX_IMAGE_BYTES });
});

app.get('/api/stats', async (req, res) => {
  res.json({ ...(await getStats()), ai: aiStatus() });
});

app.get('/api/ai-status', (req, res) => res.json(aiStatus()));

// Check that the database is reachable
app.get('/api/db-health', async (req, res) => {
  try {
    const { rows } = await query('SELECT NOW() AS now');
    res.json({ ok: true, now: rows[0].now });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.use('/api/posts', postsRouter);
app.use('/api/search', searchRouter);
app.use('/api/alerts', alertsRouter);
app.use('/api/admin', adminRouter);
app.use('/api', (req, res) => res.status(404).json({ error: 'Не е пронајдено.' }));

// ---- Files -------------------------------------------------------------------

// Uploaded photos have random names, so browsers may cache them forever.
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '365d', immutable: true, fallthrough: false }));

// Serve the built Vue app in production
const distPath = path.join(__dirname, '../client/dist');
app.use(express.static(distPath));

// Send index.html for any other route (so Vue Router works)
app.use((req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

// ---- Errors ------------------------------------------------------------------

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const messages = {
      LIMIT_FILE_SIZE: `Секоја фотографија мора да биде помала од ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)} MB.`,
      LIMIT_FILE_COUNT: `Можеш да додадеш најмногу ${MAX_IMAGES_PER_POST} фотографии.`,
      LIMIT_UNEXPECTED_FILE: `Можеш да додадеш најмногу ${MAX_IMAGES_PER_POST} фотографии.`,
    };
    return res.status(400).json({ error: messages[err.code] ?? err.message });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Неважечки податоци.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Податоците се преголеми.' });
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Нешто тргна наопаку на серверот. Обиди се повторно.' : err.message });
});

// ---- Start -------------------------------------------------------------------

try {
  await initDb();
  await loadSettings();
} catch (err) {
  console.error(`\nCould not set up the database: ${err.message}`);
  console.error('Check DATABASE_URL in your .env file and that PostgreSQL is running.\n');
  process.exit(1);
}

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

// Load the AI model in the background. The site works (with keyword search)
// while it loads. The first start downloads the model, which takes a few minutes.
if (AI_ENABLED) {
  loadModel()
    .then(backfill)
    .catch(() => console.error('[ai] multi-modal search is unavailable; keyword and location search still work.'));
}
