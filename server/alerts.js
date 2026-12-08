// Match alerts. When a post is created, or changed so that it looks different,
// the open posts of the opposite kind that look like it are found, and their
// posters get an email: "someone found something that looks like what you lost".
// Each poster hears about a given post at most once.
import { query } from './db.js';
import { imageUrl } from './images.js';
import { getPost, loadCandidates } from './posts.js';
import { matchQuery, rank } from './ai/ranking.js';
import { PUBLIC_URL, sendMail } from './mail.js';

// Real pairs in the demo data score 0.65 and up, unrelated posts stay below 0.45.
// An email interrupts someone, so it needs more confidence than the matches list (0.35).
const MIN_SCORE = 0.55;
// The most posters emailed about one post.
const MAX_ALERTS = 5;

export async function sendMatchAlerts(postId) {
  const post = await getPost(postId, { withEmbeddings: true });
  if (!post || post.status !== 'open') return;
  const candidates = (
    await loadCandidates({ kind: post.kind === 'lost' ? 'found' : 'lost', status: 'open', excludeId: post.id })
  ).filter((c) => c.alerts_enabled && c.contact_email);
  if (!candidates.length) return;

  for (const r of rank(matchQuery(post), candidates, { minScore: MIN_SCORE, limit: MAX_ALERTS })) {
    // Claim the pair before sending, so two quick edits can't send the same alert twice.
    const claim = await query('INSERT INTO match_alerts (post_id, match_id, score) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [
      r.post.id,
      post.id,
      r.score,
    ]);
    if (!claim.rowCount) continue;
    try {
      await sendMail(alertEmail(r.post, post, r.reasons));
    } catch (err) {
      console.error(`[alerts] could not email the poster of post ${r.post.id}:`, err.message);
      // Let a later change of the post try again.
      await query('DELETE FROM match_alerts WHERE post_id = $1 AND match_id = $2', [r.post.id, post.id]);
    }
  }
}

// ---- The email ---------------------------------------------------------------

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const day = (iso) => (iso ? iso.split('-').reverse().join('.') : '');

function where(p) {
  const room = p.room && /^\d/.test(p.room) ? `Училница ${p.room}` : p.room;
  return [p.place, room].filter(Boolean).join(' · ');
}

/**
 * @param mine  the post of the person being emailed
 * @param match the new post that looks like it
 */
function alertEmail(mine, match, reasons) {
  const lost = mine.kind === 'lost';
  const subject = lost ? `Можеби некој го најде: „${mine.title}“` : `Можеби го бара сопственикот: „${mine.title}“`;
  const intro = lost
    ? `некој објави најден предмет што личи на она што го изгуби („${mine.title}“).`
    : `некој објави дека изгубил предмет што личи на она што го најде („${mine.title}“).`;
  const matchUrl = `${PUBLIC_URL}/posts/${match.id}`;
  const offUrl = `${PUBLIC_URL}/alerts/off?token=${mine.alerts_token}`;
  const details = [where(match), day(match.happened_on)].filter(Boolean).join(' · ');
  const description = match.description.length > 300 ? `${match.description.slice(0, 297)}...` : match.description;
  const photo = match.images[0] ? `${PUBLIC_URL}${imageUrl(match.images[0].filename)}` : '';
  const closeTip = lost
    ? 'Ако предметот веќе ти е вратен, означи ја твојата објава како пронајдена преку приватната врска за управување.'
    : 'Ако предметот веќе е вратен, означи ја твојата објава како вратена преку приватната врска за управување.';

  const text = [
    `Здраво ${mine.contact_name}, ${intro}`,
    [match.title, details, description, reasons.length ? `Зошто е слично: ${reasons.join(', ')}.` : ''].filter(Boolean).join('\n'),
    `Погледни ја објавата: ${matchUrl}`,
    `Ако не е тоа, само игнорирај ја оваа порака. ${closeTip}`,
    `Не сакаш вакви пораки за „${mine.title}“? ${offUrl}`,
  ].join('\n\n');

  const html = `<!doctype html>
<html lang="mk"><body style="margin:0;padding:24px 12px;background:#f4f4f7;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#1d1d2c;line-height:1.5">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:14px;padding:24px;border:1px solid #e3e3ea">
    <p style="margin:0 0 4px;font-weight:700;color:#6c5ce7">Изгубено·Најдено</p>
    <p style="margin:0 0 18px">Здраво ${esc(mine.contact_name)}, ${esc(intro)}</p>
    <div style="border:1px solid #e3e3ea;border-radius:12px;overflow:hidden">
      ${photo ? `<img src="${esc(photo)}" alt="" width="520" style="display:block;width:100%;max-height:280px;object-fit:cover">` : ''}
      <div style="padding:14px 16px">
        <span style="display:inline-block;font-size:12px;font-weight:700;letter-spacing:.04em;padding:2px 8px;border-radius:999px;${lost ? 'background:#e2f7ee;color:#127a52">НАЈДЕНО' : 'background:#fde8e6;color:#b4342a">ИЗГУБЕНО'}</span>
        <h2 style="margin:8px 0 2px;font-size:18px">${esc(match.title)}</h2>
        ${details ? `<p style="margin:0 0 8px;color:#6b6b80;font-size:14px">${esc(details)}</p>` : ''}
        ${description ? `<p style="margin:0 0 8px;font-size:14px">${esc(description)}</p>` : ''}
        ${reasons.length ? `<p style="margin:0;color:#6b6b80;font-size:13px">${reasons.map(esc).join(' · ')}</p>` : ''}
      </div>
    </div>
    <p style="margin:20px 0"><a href="${esc(matchUrl)}" style="display:inline-block;background:#6c5ce7;color:#fff;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:10px">Погледни ја објавата</a></p>
    <p style="margin:0;color:#6b6b80;font-size:14px">Ако не е тоа, само игнорирај ја оваа порака. ${esc(closeTip)}</p>
  </div>
  <p style="max-width:520px;margin:14px auto 0;text-align:center;color:#8a8a9c;font-size:12px">
    Ја добиваш оваа порака затоа што ја објави „${esc(mine.title)}“. <a href="${esc(offUrl)}" style="color:#8a8a9c">Не испраќај ми повеќе вакви пораки</a>
  </p>
</body></html>`;

  return {
    to: mine.contact_email,
    subject,
    text,
    html,
    // Lets mail apps show their own "unsubscribe" button (one click, RFC 8058).
    headers: {
      'List-Unsubscribe': `<${PUBLIC_URL}/api/alerts/off?token=${mine.alerts_token}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
}
