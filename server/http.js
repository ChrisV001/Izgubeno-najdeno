import crypto from 'crypto';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ---- Manage tokens -------------------------------------------------------
// There are no accounts. Whoever creates a post gets a secret link, and the
// link's token is what lets them edit it, read messages and mark it resolved.

export const newToken = () => crypto.randomBytes(24).toString('base64url');
export const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

export function tokenMatches(token, hash) {
  if (!token || !hash) return false;
  const a = Buffer.from(hashToken(token), 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ---- Input validation ----------------------------------------------------

// Error messages are shown to people as they are, so they are in Macedonian.
// `field` is the field's label, e.g. 'Наслов'.

/** Trimmed string, '' when missing. Throws when longer than max. */
export function text(value, field, max, { required = false } = {}) {
  const v = value == null ? '' : String(value).trim();
  if (required && !v) throw new HttpError(400, `Полето „${field}“ е задолжително.`);
  if (v.length > max) throw new HttpError(400, `Полето „${field}“ може да има најмногу ${max} знаци.`);
  return v;
}

export function oneOf(value, field, allowed, fallback) {
  if (value == null || value === '') {
    if (fallback !== undefined) return fallback;
    throw new HttpError(400, `Полето „${field}“ е задолжително.`);
  }
  if (!allowed.includes(value)) throw new HttpError(400, `Полето „${field}“ има неважечка вредност.`);
  return value;
}

export function date(value, field) {
  if (value == null || value === '') return null;
  const v = String(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new HttpError(400, `Полето „${field}“ мора да биде датум.`);
  if (Date.parse(v) > Date.now() + 36 * 3600 * 1000) throw new HttpError(400, 'Датумот не може да биде во иднина.');
  return v;
}

export function id(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, 'Објавата не е пронајдена.');
  return n;
}
