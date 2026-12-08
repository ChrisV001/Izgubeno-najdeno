import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import multer from 'multer';
import sharp from 'sharp';
import { MAX_IMAGES_PER_POST, MAX_IMAGE_BYTES } from './config.js';
import { HttpError } from './http.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '../uploads');
await fs.mkdir(UPLOAD_DIR, { recursive: true });

const imageOnly = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) cb(null, true);
  else cb(new HttpError(400, `„${file.originalname}“ не е фотографија.`));
};

// Files are kept in memory, then re-encoded by sharp before anything touches the disk.
export const uploadPostImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: MAX_IMAGES_PER_POST },
  fileFilter: imageOnly,
}).array('images', MAX_IMAGES_PER_POST);

export const uploadSearchImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: imageOnly,
}).single('image');

export const imageUrl = (filename) => `/uploads/${filename}`;
export const thumbUrl = (filename) => `/uploads/${filename.replace(/\.webp$/, '_thumb.webp')}`;

/**
 * Re-encodes an uploaded photo to WebP. This fixes phone rotation, shrinks big
 * photos and strips metadata such as the GPS position where the photo was taken.
 * Returns the stored filename.
 */
export async function storeImage(buffer) {
  const base = crypto.randomUUID();
  const filename = `${base}.webp`;
  try {
    const img = sharp(buffer, { failOn: 'error' }).rotate();
    await img.clone().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(UPLOAD_DIR, filename));
    await img.clone().resize(480, 480, { fit: 'cover' }).webp({ quality: 74 }).toFile(path.join(UPLOAD_DIR, `${base}_thumb.webp`));
  } catch {
    await removeImageFiles(filename);
    throw new HttpError(400, 'Една од фотографиите не може да се прочита. Користи JPG, PNG или WebP.');
  }
  return filename;
}

export async function removeImageFiles(filename) {
  await Promise.all(
    [filename, filename.replace(/\.webp$/, '_thumb.webp')].map((f) => fs.rm(path.join(UPLOAD_DIR, f), { force: true })),
  );
}

export const readImage = (filename) => fs.readFile(path.join(UPLOAD_DIR, filename));
