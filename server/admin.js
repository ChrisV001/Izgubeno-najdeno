// Admin login. There is one shared password (ADMIN_PASSWORD in .env).
// Logging in returns a signed token that expires. The browser sends it back in X-Admin-Token.
import crypto from 'crypto';
import { HttpError } from './http.js';

const SESSION_MS = 8 * 3600 * 1000;
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest();

// The key comes from the password, so changing the password logs everybody out.
const signingKey = () => sha256(`admin-session:${process.env.ADMIN_PASSWORD}`);
const sign = (expires) => crypto.createHmac('sha256', signingKey()).update(String(expires)).digest('base64url');
const sameBytes = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);

// Slows down password guessing: 5 wrong tries per IP, then wait 15 minutes.
const failures = new Map(); // ip -> { count, until }
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;

export function login(password, ip) {
  if (!process.env.ADMIN_PASSWORD) throw new HttpError(503, 'Админ панелот е исклучен. Постави ADMIN_PASSWORD во .env.');
  const now = Date.now();
  const f = failures.get(ip);
  if (f && f.count >= MAX_FAILURES && f.until > now) {
    throw new HttpError(429, 'Премногу погрешни обиди. Обиди се повторно за 15 минути.');
  }
  // Hashing both sides first makes them the same length, which timingSafeEqual needs.
  if (!sameBytes(sha256(password ?? ''), sha256(process.env.ADMIN_PASSWORD))) {
    failures.set(ip, { count: f && f.until > now ? f.count + 1 : 1, until: now + LOCK_MS });
    throw new HttpError(401, 'Погрешна лозинка.');
  }
  failures.delete(ip);
  const expires = now + SESSION_MS;
  return { token: `${expires}.${sign(expires)}`, expiresAt: new Date(expires).toISOString() };
}

/** Express middleware: lets the request through only with a valid, unexpired admin token. */
export function requireAdmin(req, res, next) {
  if (!process.env.ADMIN_PASSWORD) throw new HttpError(503, 'Админ панелот е исклучен.');
  const [expires, signature] = String(req.get('x-admin-token') ?? '').split('.');
  const valid =
    expires && signature && Number(expires) > Date.now() && sameBytes(Buffer.from(signature), Buffer.from(sign(expires)));
  if (!valid) throw new HttpError(401, 'Најави се повторно.');
  next();
}
