// Free accounts: who can use the map, registering, and how much one person or visitor may use in one day.
// A free account is in the fixed group "Free accounts" and has no rights. In server.js it counts as a visitor in every request, so it never gets more than what everyone sees.
import crypto from 'node:crypto';
import { limitOf } from './devices.js';
import { withGrants } from './rights.js';
// What is counted in a day: addresses opened from the search, directions, houses opened. The same place again on the same day is free.
export const DAILY = ['search', 'way', 'open'], MOST = 999;
const WORD = { search: ['searches', 'search'], way: ['directions', 'direction'], open: ['houses', 'house'] }, COOKIE = 'lm_v';
const sha = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 24), today = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10);
// The part of the terms of use that tells about it.
export const ACCOUNTS = 'Free accounts and daily limits\nFor a free account you choose a username and a password. We count how many searches, directions and houses you use in a day. What you looked for is not shown to anyone and is deleted the next day.';

// "all": everyone, without an account. "free": people must register. "own": only people who were added.
export async function accessOf(setting) {
  const [pub, a] = await Promise.all([setting('public'), setting('access')]), who = pub === true ? 'all' : a?.must === true ? 'free' : 'own';
  return { who, offer: a?.offer === true, approve: a?.approve === true, join: who === 'free' || who === 'all' && a?.offer === true };
}
// Are accounts or the day of visitors counted? Then the terms say so.
export const saysAccounts = async setting => (await accessOf(setting)).join || Object.keys(await setting('visitor_day') ?? {}).length > 0;
// May this free account use the map now?
export const freeOk = (u, a) => u.approved && (a.who !== 'own' || !u.registered_at);

// After every change of people and groups. Whoever has a right leaves the free accounts, otherwise their limits would still count. Someone who registered and has no right is in them.
export async function settleFree(t) {
  const [g] = await t('SELECT id FROM people_groups WHERE free'); if (!g) return;
  const U = await withGrants(t, await t('SELECT * FROM users WHERE registered_at IS NOT NULL OR id IN (SELECT user_id FROM group_people WHERE group_id=$1)', [g.id])), out = U.filter(u => u.grants.size || u.groups.length).map(u => u.id), add = U.filter(u => u.registered_at && !u.grants.size && !u.groups.length).map(u => u.id);
  if (out.length) await t('DELETE FROM group_people WHERE group_id=$1 AND user_id=ANY($2::bigint[])', [g.id, out]);
  if (add.length) await t('INSERT INTO group_people(group_id,user_id) SELECT $1,unnest($2::bigint[]) ON CONFLICT DO NOTHING', [g.id, add]);
}

// Limits for a day from the screen. Only what was sent: null takes the limit away, 0 is "no limit" and only for one person.
export function dayFrom(need, b, own) {
  const o = {}; if (b === undefined || b === null) return o; need(typeof b === 'object' && !Array.isArray(b), 'Bad request.');
  for (const k of DAILY) if (k in b) { const n = b[k] === null ? null : Number(b[k]); need(n === null || Number.isInteger(n) && (own && n === 0 || n >= 1 && n <= MOST), `Choose a number from 1 to ${MOST}.`); o[k] = n; } return o;
}
export const dayOf = l => Object.fromEntries(DAILY.filter(k => l?.[k] != null).map(k => [k, l[k]]));

export function freeRoutes({ on, need, str, q, tx, log, save, setting, ipOf, isHttps, hash, pass, uname, devices, changed, robot }) {
  /* ---------- how much was used today ---------- */
  const visitorOf = req => new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]{32})(?:;|$)`).exec(req.headers.cookie ?? '')?.[1];
  const capsOf = async (user, free) => { const L = user ? Object.fromEntries(DAILY.map(k => [k, limitOf(user, k)])) : dayOf(await setting('visitor_day')); return Object.fromEntries(Object.entries(L).filter(([, n]) => n > 0)); };
  // One address on the internet can be many phones, so this only stops someone who begins again all the time.
  let day = '', ips = new Map(); const count = (key, max) => { const d = today(); if (d !== day) { day = d; ips = new Map(); } const n = ips.get(key) ?? 0; if (n >= max || ips.size > 50000) return false; ips.set(key, n + 1); return true; };
  // Counts one use. who: the account, or null for a visitor. Answers with what is left, or stops with 429 when the day is used up.
  async function spend({ req, res, who }, what, place) {
    const max = (await capsOf(who))[what]; if (!max) return null; const d = today(); let key = who ? null : visitorOf(req), fresh = false; if (!who && !key) { key = crypto.randomBytes(24).toString('base64url'); fresh = true; }
    const id = who ? 'u' + who.id : 'v' + sha(key), mark = sha(`${d} ${id} ${what} ${place}`);
    const left = await tx(async t => {
      await t('SELECT pg_advisory_xact_lock(hashtextextended($1,32))', [`${id} ${what}`]); const L = await t('SELECT place FROM day_uses WHERE day=$1 AND who=$2 AND what=$3', [d, id, what]); if (L.some(x => x.place === mark)) return Math.max(0, max - L.length);
      if (L.length >= max || !who && !count(`${what} ${ipOf(req)}`, max * 100)) return -1; await t('INSERT INTO day_uses(day,who,what,place) VALUES($1,$2,$3,$4)', [d, id, what, mark]); return max - L.length - 1;
    });
    if (left < 0) throw Object.assign(new Error(`No ${WORD[what][0]} left today.`), { status: 429, more: { over: what, max } });
    if (fresh) res.appendHeader('Set-Cookie', `${COOKIE}=${key}; HttpOnly; SameSite=Lax; Path=/; Max-Age=172800${isHttps(req) ? '; Secure' : ''}`); return Math.max(0, left);
  }
  const usedBy = async ids => { const m = new Map(); for (const r of await q('SELECT who,what,count(*)::int n FROM day_uses WHERE day=$1 AND who=ANY($2) GROUP BY who,what', [today(), ids.map(i => 'u' + i)])) { const k = Number(r.who.slice(1)); m.set(k, { ...m.get(k), [r.what]: r.n }); } return m; };
  const tidy = () => q('DELETE FROM day_uses WHERE day<$1', [today()]).catch(() => {}); setTimeout(tidy, 3000).unref(); setInterval(tidy, 6e5).unref();

  on('POST', 'use', 'open', async ({ req, res, who, body }) => { need(DAILY.includes(body.what) && /^[pbr]\d{1,9}$/.test(body.id), 'Bad request.'); return { left: await spend({ req, res, who }, body.what, body.id) }; });
  on('GET', 'limits', '', async ({ user }) => { const C = await capsOf(user), U = (await usedBy([user.id])).get(Number(user.id)) ?? {}; return Object.fromEntries(Object.entries(C).map(([k, max]) => [k, { max, used: Math.min(max, U[k] ?? 0) }])); });

  /* ---------- registering ---------- */
  // Names that could be taken for the people who run the map.
  const KEPT = /^(admin|administrator|laamu|laamumaps?|moderator|owner|root|support|system|staff|official|help|info|server)$/;
  const nameOk = v => { const u = uname(v); need(!KEPT.test(u.toLowerCase().replace(/[\d._-]/g, '')), 'This username cannot be used. Choose another one.'); return u; };
  const takenOf = async L => new Set((await q('SELECT lower(username) u FROM users WHERE lower(username) IN (SELECT lower(x) FROM unnest($1::text[]) x)', [L])).map(x => x.u)), lowOf = async L => (await q('SELECT lower(x) l FROM unnest($1::text[]) x', [L])).map(x => x.l);
  // Up to three free names made from a taken one.
  async function ideas(name) {
    const b = [...name].slice(0, 35).join(''), dig = /\d$/.test(b), r = () => 10 + crypto.randomInt(90), A = Array.from({ length: 9 }, (_, i) => `${b}${dig ? '_' : ''}${i + 1}`), B = Array.from({ length: 12 }, () => `${b}${dig ? '.' : ''}${r()}`), C = Array.from({ length: 9 }, (_, i) => `${b}${dig ? '_0' : '_'}${i + 1}`), D = Array.from({ length: 6 }, () => `${b}_${crypto.randomInt(1000, 10000)}`);
    const all = [...A, ...B, ...C, ...D], T = await takenOf(all), low = await lowOf(all), free = L => L.find(x => !T.has(low[all.indexOf(x)])); return [...new Set([free(A), free(B), free(C), free(D)].filter(Boolean))].slice(0, 3);
  }
  const taken = async name => (await takenOf([name])).size > 0;
  const minute = new Map(), slow = (req, max) => { const k = ipOf(req), now = Date.now(); if (minute.size > 20000) minute.clear(); const v = minute.get(k); if (!v || now - v.at > 60000) minute.set(k, { at: now, n: 1 }); else need(++v.n <= max, 'Too many requests. Wait a minute and try again.', 429); };
  const open = async () => { const a = await accessOf(setting); need(a.join, 'New accounts cannot be made now.', 403); return a; };
  on('POST', 'register/name', null, async ({ req, body }) => { await open(); slow(req, 60); const u = nameOk(body.username); need(count('name ' + ipOf(req), 3000), 'Too many requests. Wait a minute and try again.', 429); return await taken(u) ? { taken: true, ideas: await ideas(u) } : { ok: true }; });
  on('POST', 'register', null, async ({ req, res, body }) => {
    const a = await open(); slow(req, 60); const u = nameOk(body.username), p = pass(body.password); need(body.terms === true, 'Accept the terms of use first.');
    const no = async () => { throw Object.assign(new Error('This username is taken.'), { status: 409, more: { taken: true, ideas: await ideas(u) } }); }; if (await taken(u)) await no();
    await robot.check(req, 'register', body.robot);
    const ip = ipOf(req), key = visitorOf(req), many = 'Too many new accounts were made from here today. Try again tomorrow.'; need(count('new all', 2000) && count('new ' + ip, 60) && (!key || count('new ' + sha(key), 5)), many, 429);
    const h = await hash(p); let set;
    try {
      set = await tx(async t => {
        const [r] = await t("INSERT INTO users(username,password_hash,rights,must_change_password,registered_at,approved) VALUES($1,$2,'{}',false,now(),$3) RETURNING id::int", [u, h, !a.approve]); await t('INSERT INTO group_people(group_id,user_id) SELECT id,$1 FROM people_groups WHERE free', [r.id]);
        await log(t, r, 'Free account made', u, null, a.approve ? { approved: 'waiting' } : null); return devices.start(t, req, res, r.id, { kind: devices.kindOf(req, body.touch === true) });
      });
    } catch (e) { if (e.code === '23505') await no(); throw e; }
    set(); if (!key) res.appendHeader('Set-Cookie', `${COOKIE}=${crypto.randomBytes(24).toString('base64url')}; HttpOnly; SameSite=Lax; Path=/; Max-Age=172800${isHttps(req) ? '; Secure' : ''}`); return { waiting: a.approve || undefined };
  });

  /* ---------- settings ---------- */
  const all = async () => { const { who, offer, approve } = await accessOf(setting), [g] = await q("SELECT limits,(SELECT count(*)::int FROM group_people WHERE group_id=g.id) n FROM people_groups g WHERE free"); return { who, offer, approve, day: dayOf(await setting('visitor_day')), free: { day: dayOf(g?.limits), devices: g?.limits.devices ?? null, people: g?.n ?? 0 } }; };
  on('GET', 'access', 'settings', all);
  on('PUT', 'access', 'settings', async ({ user, body }) => {
    const was = await all(), v = dayFrom(need, body.day), SAY = { all: 'Everyone', free: 'Must register', own: 'Only people who were added' }; need(!('who' in body) || SAY[body.who], 'Bad request.');
    const now = { who: body.who ?? was.who, offer: 'offer' in body ? body.offer === true : was.offer, approve: 'approve' in body ? body.approve === true : was.approve, day: dayOf({ ...was.day, ...v }) };
    await tx(async t => {
      await save(t, 'public', now.who === 'all'); await save(t, 'access', { must: now.who === 'free', offer: now.offer, approve: now.approve }); await save(t, 'visitor_day', now.day); const yes = b => b ? 'on' : 'off', words = o => DAILY.map(k => `${WORD[k][0]} ${o[k] ?? 'no limit'}`).join(', ');
      if (now.who !== was.who) await log(t, user, 'Who can use the map', SAY[now.who], { who: SAY[was.who] }, { who: SAY[now.who] }); if (now.offer !== was.offer) await log(t, user, 'Free accounts offered to visitors', yes(now.offer)); if (now.approve !== was.approve) await log(t, user, 'New free accounts need approval', yes(now.approve)); if (words(now.day) !== words(was.day)) await log(t, user, 'Limits for visitors changed', null, { day: words(was.day) }, { day: words(now.day) });
    }); changed(); return all();
  });
  return { spend, capsOf, usedBy };
}
