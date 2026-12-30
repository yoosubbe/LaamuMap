// Signed-in devices. One device is one browser on one address. People stay signed in until they sign out, or until a device was not used for 90 days.
import crypto from 'node:crypto';
import { withGrants } from './rights.js';
import { deviceOf } from './stats.js';
const DAYS = 90, MAX = 20, sha = t => crypto.createHash('sha256').update(t).digest(), tokenOf = req => /(?:^|;\s*)fm=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
const kindOf = (req, touch) => (k => k === 'Other device' ? 'Device' : k)(deviceOf(req.headers['user-agent'], { touch: touch ? 5 : 0 }).kind);
export const LIMIT = { min: 1, max: MAX };
// The limit that counts: the person's own, otherwise the highest of the groups, otherwise none. 0: no limit. k: "devices", or one of the limits for a day (free.js).
export const limitOf = (u, k = 'devices') => u.limits?.[k] ?? u.most?.[k] ?? 0;

export function createDevices({ q, isHttps }) {
  // The database is written at most once an hour for each device. What happened since then is only remembered here.
  const seen = new Map(), usedAt = s => Math.max(+new Date(s.used_at), seen.get(s.id) ?? 0);
  const cookie = (req, res, token) => res.setHeader('Set-Cookie', `fm=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${DAYS * 86400}${isHttps(req) ? '; Secure' : ''}`);
  // The devices of these people, last used first. "token": the device that asks is marked.
  async function list(t, ids, token) {
    const here = token ? sha(token) : null;
    return (await t('SELECT id,user_id::int u,kind,made_at,used_at,token_hash h FROM sessions WHERE expires_at>now() AND user_id=ANY($1::bigint[])', [ids])).map(({ h, ...s }) => ({ ...s, used: usedAt(s), here: !!here && here.equals(h) })).sort((a, b) => b.used - a.used);
  }
  const face = s => ({ id: s.id, kind: s.kind ?? 'Device', made: s.made_at, used: new Date(s.used).toISOString(), here: s.here || undefined });
  // A new sign-in. An earlier one in the same browser ends.
  async function start(t, req, res, id, { kind, made } = {}) {
    const token = crypto.randomBytes(32).toString('base64url'), was = tokenOf(req);
    await t('DELETE FROM sessions WHERE expires_at<now() OR token_hash=$1', [was ? sha(was) : null]);
    await t(`INSERT INTO sessions(token_hash,user_id,expires_at,kind,made_at) VALUES($1,$2,now()+interval '${DAYS} days',$3,coalesce($4,now()))`, [sha(token), id, kind ?? kindOf(req), made ?? null]);
    return () => cookie(req, res, token);
  }
  // Every request of someone who is signed in. The 90 days start again, at most once an hour.
  async function stay(req, res, token, s, touch) {
    const now = Date.now(); seen.set(s.id, now); if (seen.size > 20000) for (const [k, v] of seen) if (now - v > 36e5) seen.delete(k);
    const pad = touch && s.kind === 'Mac'; if (s.kind && !pad && now - new Date(s.used_at) < 36e5) return;
    const [r] = await q(`UPDATE sessions SET used_at=now(),expires_at=now()+interval '${DAYS} days',kind=$2 WHERE id=$1 RETURNING id`, [s.id, s.kind && !pad ? s.kind : kindOf(req, touch)]); if (r) cookie(req, res, token);
  }
  const out = (t, ids) => t('DELETE FROM sessions WHERE id=ANY($1::uuid[])', [ids]);
  // More devices than the limit: those that were not used for the longest time are signed out. The device in use stays.
  async function trim(t, id, max, token) {
    if (!max) return []; const L = (await list(t, [id], token)).sort((a, b) => b.here - a.here || b.used - a.used).slice(max); if (L.length) await out(t, L.map(s => s.id)); return L;
  }
  // Signs in after the right password. With too many devices: the list of them, unless one of them was chosen to end.
  async function enter(t, req, res, id, hash, body) {
    const [u] = await t('SELECT * FROM users WHERE id=$1 AND active AND password_hash=$2 FOR UPDATE', [id, hash]); if (!u) return null;
    const max = limitOf((await withGrants(t, [u]))[0]), L = (await list(t, [id], tokenOf(req))).filter(s => !s.here), gone = L.find(s => s.id === body.out), left = L.filter(s => s !== gone); if (gone) await out(t, [gone.id]);
    if (max && left.length >= max) return { full: { devices: left.map(face), max } };
    return { set: await start(t, req, res, id, { kind: kindOf(req, body.touch === true) }), gone };
  }
  return { start, stay, trim, enter, list, face, out, kindOf };
}
