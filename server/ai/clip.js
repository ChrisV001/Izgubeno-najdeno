// CLIP turns pictures and text into vectors ("embeddings") that live in the
// same space. Two things that mean the same, e.g. a photo of a blue backpack
// and the words "син ранец", end up close to each other. That is what makes
// the multi-modal search work. The models run locally on the CPU, so no API
// key is needed. They are downloaded once (around 900 MB) and cached.
//
// Two models are used together:
//   - photos: OpenAI CLIP ViT-B/32 image encoder
//   - text:   multilingual CLIP text encoder (50+ languages incl. Macedonian),
//             trained to produce vectors in the same space as that image encoder
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { env, AutoModel, AutoProcessor, AutoTokenizer, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const MODEL_ID = process.env.CLIP_MODEL || 'Xenova/clip-vit-base-patch32';
// Must be a multilingual CLIP text model that matches the image model above.
export const TEXT_MODEL_ID = process.env.CLIP_TEXT_MODEL || 'aurantium/clip-ViT-B-32-multilingual-v1';
// fp32 is the most accurate. 'q8' is about 4x smaller and a bit less accurate.
const DTYPE = process.env.CLIP_DTYPE || 'fp32';

env.cacheDir = process.env.MODEL_CACHE_DIR || path.join(__dirname, '../../.model-cache');
env.allowLocalModels = false;

// Set DISABLE_AI=1 to run without the model (keyword and location search only).
export const AI_ENABLED = process.env.DISABLE_AI !== '1';

let state = AI_ENABLED ? 'idle' : 'disabled'; // idle | loading | ready | error | disabled
let lastError = null;
let loading = null;
let parts = null;

export function aiStatus() {
  return { state, model: MODEL_ID, textModel: TEXT_MODEL_ID, dtype: DTYPE, error: lastError };
}

export const isReady = () => state === 'ready';

export function loadModel() {
  if (!AI_ENABLED) return Promise.reject(new Error('AI is disabled (DISABLE_AI=1).'));
  if (loading) return loading;
  state = 'loading';
  const started = Date.now();
  loading = Promise.all([
    AutoProcessor.from_pretrained(MODEL_ID),
    CLIPVisionModelWithProjection.from_pretrained(MODEL_ID, { dtype: DTYPE }),
    AutoTokenizer.from_pretrained(TEXT_MODEL_ID),
    AutoModel.from_pretrained(TEXT_MODEL_ID, { dtype: DTYPE }),
  ])
    .then(([processor, vision, tokenizer, text]) => {
      parts = { processor, vision, tokenizer, text };
      state = 'ready';
      console.log(`[ai] ${MODEL_ID} + ${TEXT_MODEL_ID} (${DTYPE}) ready in ${((Date.now() - started) / 1000).toFixed(1)}s`);
    })
    .catch((err) => {
      state = 'error';
      lastError = err.message;
      loading = null; // allow a retry later
      console.error('[ai] failed to load CLIP model:', err.message);
      throw err;
    });
  return loading;
}

// Model calls are CPU heavy. Running them one at a time keeps the server responsive.
let queue = Promise.resolve();
function serial(fn) {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

function normalize(data) {
  let sum = 0;
  for (const v of data) sum += v * v;
  const norm = Math.sqrt(sum) || 1;
  return Array.from(data, (v) => v / norm);
}

async function toRawImage(buffer) {
  const { data, info } = await sharp(buffer)
    .rotate() // respect phone camera orientation
    .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  return new RawImage(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), info.width, info.height, info.channels);
}

/** Returns a unit-length embedding for an image (Buffer of any common format). */
export async function embedImage(buffer) {
  await loadModel();
  const image = await toRawImage(buffer);
  return serial(async () => {
    const inputs = await parts.processor(image);
    const { image_embeds } = await parts.vision(inputs);
    return normalize(image_embeds.data);
  });
}

/** Returns unit-length embeddings for a list of strings. */
export async function embedTexts(texts) {
  await loadModel();
  return serial(async () => {
    const inputs = parts.tokenizer(texts, { padding: true, truncation: true, max_length: 128 });
    // sentence_embedding already includes the pooling and the projection into CLIP space
    const { sentence_embedding } = await parts.text(inputs);
    const [n, dim] = sentence_embedding.dims;
    const out = [];
    for (let i = 0; i < n; i++) out.push(normalize(sentence_embedding.data.subarray(i * dim, (i + 1) * dim)));
    return out;
  });
}

export async function embedText(text) {
  const [embedding] = await embedTexts([text]);
  return embedding;
}

export function cosine(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot; // both vectors are unit length
}
