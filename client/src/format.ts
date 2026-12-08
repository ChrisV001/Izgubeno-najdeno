import type { Kind } from './types';

// Dates are formatted by hand: Chrome and Edge don't include Macedonian date
// data and would fall back to English ("Wed", "min").
const WEEKDAYS = ['недела', 'понеделник', 'вторник', 'среда', 'четврток', 'петок', 'сабота'];
const MONTHS = ['јануари', 'февруари', 'март', 'април', 'мај', 'јуни', 'јули', 'август', 'септември', 'октомври', 'ноември', 'декември'];

export const kindLabel = (kind: Kind) => (kind === 'lost' ? 'Изгубено' : 'Најдено');

// Macedonian uses the singular after numbers ending in 1, except 11: 1 ден, 21 ден, 11 дена.
const plural = (n: number, one: string, many: string) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : many}`;

/** '2026-10-28T10:00:00Z' -> 'пред 3 часа' */
export function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'штотуку';
  if (minutes < 60) return `пред ${plural(minutes, 'минута', 'минути')}`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `пред ${plural(hours, 'час', 'часа')}`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'вчера';
  if (days < 7) return `пред ${plural(days, 'ден', 'дена')}`;
  if (days < 30) return `пред ${plural(Math.round(days / 7), 'недела', 'недели')}`;
  if (days < 365) return `пред ${plural(Math.round(days / 30), 'месец', 'месеци')}`;
  return `пред ${plural(Math.round(days / 365), 'година', 'години')}`;
}

/** 'YYYY-MM-DD' -> 'среда, 28 октомври' (with the year when it's not this year). */
export function formatDay(day: string | null) {
  if (!day) return '';
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y ?? 0, (m ?? 1) - 1, d ?? 1);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}${sameYear ? '' : ` ${date.getFullYear()}`}`;
}

export function todayIso() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function locationText(place: string, room: string) {
  const r = room && /^\d/.test(room) ? `Училница ${room}` : room;
  return [place, r].filter(Boolean).join(' · ');
}

export function matchLabel(score: number) {
  if (score >= 0.65) return 'Многу слично';
  if (score >= 0.45) return 'Слично';
  return 'Можеби';
}

/**
 * Shrinks big phone photos in the browser before uploading, so uploads are
 * fast on mobile data. Falls back to the original file if anything fails.
 */
export async function shrinkImage(file: File, max = 1600): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1_500_000) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}
