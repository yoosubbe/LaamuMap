import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import { unzipSync } from 'fflate';
import { readSheet } from 'read-excel-file/node';
import { can, RIGHTS, complete, all } from './rights.js';
import { placeRoutes } from './places.js';
import { readingRoutes, historySql, monthOf } from './readings.js';
import { mapRoutes } from './maps.js';
import { listRoutes } from './lists.js';
import { prelistRoutes, PLACED } from './prelist.js';
import { photoRoutes, photosOf } from './photos.js';
import { lineRoutes, linesFor, KINDS } from './lines.js';
import { fixRoutes, fixFor, closedNow, shopOf } from './fixes.js';
import { shareRoutes, esc } from './share.js';
import { okPlace, metresPerUnit } from './public/geo.js';
import { createMove } from './move.js';

const scrypt = promisify(crypto.scrypt), gzip = promisify(zlib.gzip);
export const VERSION = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'package.json'), 'utf8')).version;
const newer = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const PUB = path.join(import.meta.dirname, 'public');
// Changes with every change of the app's files. Phones use it to keep one version together.
const BUILD = crypto.createHash('sha256').update(fs.readdirSync(PUB).sort().filter(f => /\.(js|css|html)$/.test(f)).map(f => f + '\0' + fs.readFileSync(path.join(PUB, f), 'utf8')).join('\0')).digest('hex').slice(0, 12);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const sha = t => crypto.createHash('sha256').update(t).digest();
export async function hash(p) {
  const s = crypto.randomBytes(16);
  return `scrypt$${s.toString('base64')}$${(await scrypt(p, s, 64, { N: 32768, r: 8, p: 1, maxmem: 67108864 })).toString('base64')}`;
}
async function verify(p, h) {
  const [, s, k] = h.split('$');
  return crypto.timingSafeEqual(Buffer.from(k, 'base64'), await slot(() => scrypt(p, Buffer.from(s, 'base64'), 64, { N: 32768, r: 8, p: 1, maxmem: 67108864 })));
}
class Bad extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const need = (ok, msg, status = 400) => { if (!ok) throw new Bad(status, msg); };
const str = (v, max = 200) => { v = v == null ? '' : String(v).normalize('NFC').trim(); need(v.length <= max, 'That text is too long.'); return v; };
const loop = r => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(r.socket.remoteAddress);
const hostOf = r => (r.headers.host ?? '').replace(/:\d+$/, '').toLowerCase();
const passed = r => ['cf-connecting-ip', 'x-forwarded-for', 'x-forwarded-proto', 'x-forwarded-host', 'forwarded', 'cf-ray', 'x-real-ip'].some(h => r.headers[h]);
// Requests from a tunnel or proxy also arrive from 127.0.0.1, so they must not count as someone sitting at this computer.
const isLocal = r => loop(r) && !passed(r) && ['localhost', '127.0.0.1'].includes(hostOf(r));
const isHttps = r => r.headers['x-forwarded-proto'] === 'https';
const ipOf = r => loop(r) ? String(r.headers['cf-connecting-ip'] ?? r.headers['x-forwarded-for']?.split(',').at(-1).trim() ?? 'local') : r.socket.remoteAddress;
const PUBKEY = fs.readFileSync(path.join(import.meta.dirname, 'update.pub'), 'utf8');
export const signed = i => Buffer.from(JSON.stringify([i.app, i.version, i.launcher, Object.entries(i.files).sort((a, b) => a[0] < b[0] ? -1 : 1)]));
// Password checks use a lot of memory on purpose, so only a few run at once.
let busy = 0; const line = [];
const slot = async f => { if (busy >= 4) { need(line.length < 50, 'The app is busy. Try again in a moment.', 503); await new Promise(r => line.push(r)); } busy++; try { return await f(); } finally { busy--; line.shift()?.(); } };
const pass = p => { need(typeof p === 'string' && p.length >= 8 && p.length <= 200, 'Use a password of at least 8 characters.'); return p; };
const uname = u => { u = str(u, 40); need(/^[\p{L}\p{N}._-]{2,40}$/u.test(u), 'Use 2 to 40 letters or numbers for the username, with no spaces.'); return u; };
const portFree = (port, host) => new Promise(r => { const s = net.createServer().once('error', () => r(false)).once('listening', () => s.close(() => r(true))).listen(port, host); });
export const lanAddresses = () => Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => i.address);

export function createApp({ db, config, saveConfig, onStop, dataDir, tunnel }) {
  const { q, tx } = db;
  const fails = new Map();
  const dummy = hash('no such user');
  const log = (t, user, action, target, before, after) =>
    t('INSERT INTO history(user_id,action,target,before,after) VALUES($1,$2,$3,$4,$5)', [user?.id ?? null, action, target ?? null, before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null]);
  const session = async (req, res, id) => {
    const token = crypto.randomBytes(32).toString('base64url');
    await q('DELETE FROM sessions WHERE expires_at<now()');
    await q("INSERT INTO sessions VALUES($1,$2,now()+interval '12 hours')", [sha(token), id]);
    res.setHeader('Set-Cookie', `fm=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${isHttps(req) ? '; Secure' : ''}`);
  };
  const me = u => u && { username: u.username, mustChange: u.must_change_password, rights: u.rights, prefs: u.prefs ?? {} };
  const scale = async () => { const p = await setting('place'); return okPlace(p) ? metresPerUnit(p) : await setting('unit') ?? null; };
  // The map only changes when someone edits something, so visitors get a ready-made copy.
  let rev = 0; const changed = () => { rev++; }, setting = async k => (await q('SELECT value FROM settings WHERE key=$1', [k]))[0]?.value;
  const visits = new Map(), calm = (req, max) => { const k = ipOf(req), now = Date.now(); if (visits.size > 20000) visits.clear(); const v = visits.get(k); if (!v || now - v.at > 60000) visits.set(k, { at: now, n: 1 }); else need(++v.n <= max, 'Too many requests. Wait a minute and try again.', 429); };
  const noUsers = async () => !(await q('SELECT 1 FROM users LIMIT 1')).length;

  const move = createMove({ db, config, saveConfig, dataDir, tunnel, version: VERSION });
  const routes = [];
  // right: null = open to all, '' = any signed-in user, otherwise a right from rights.js
  const on = (method, re, right, fn, raw) => routes.push({ method, re: new RegExp(`^/api/${re}$`), right, fn, raw });

  on('GET', 'state', null, async ({ req, user }) => ({ setup: await noUsers(), local: isLocal(req), version: user ? VERSION : undefined, public: (await setting('public')) === true, search: (await setting('public_search')) !== false ? 'signin' : 'open', signin: await setting('signin'), fix: await fixFor(setting, user), loc: (await setting('need_location')) !== false && (!!user || (await setting('buttons'))?.me !== false), off: user ? undefined : Object.entries(await setting('buttons') ?? {}).filter(([, v]) => v === false).map(([k]) => k), user: me(user) }));
  // The person's own settings. They follow the account to every device.
  on('PUT', 'prefs', '', async ({ user, body }) => { need(['s', 'n', 'l', 'x'].includes(body.size), 'Choose a text size.'); await q("UPDATE users SET prefs=prefs||jsonb_build_object('size',$2::text) WHERE id=$1", [user.id, body.size]); return {}; });
  on('POST', 'setup', null, async ({ req, res, body }) => {
    need(isLocal(req), 'Create the first admin on the server computer itself.', 403);
    const u = uname(body.username), h = await hash(pass(body.password));
    const id = await tx(async t => {
      await t('LOCK TABLE users IN EXCLUSIVE MODE');
      need(!(await t('SELECT 1 FROM users LIMIT 1')).length, 'Setup is already done.', 409);
      const [r] = await t("INSERT INTO users(username,password_hash,level,must_change_password,rights) VALUES($1,$2,'admin',false,$3) RETURNING id", [u, h, RIGHTS]);
      await log(t, r, 'First admin created', u);
      return r.id;
    });
    await session(req, res, id);
    return {};
  });
  on('POST', 'login', null, async ({ req, res, body }) => {
    const name = str(body.username, 40), ip = ipOf(req), now = Date.now();
    // Slows down guessing: per person and place, per place, and per username from everywhere.
    const keys = [[`a|${name.toLowerCase()}|${ip}`, 5], [`b|${ip}`, 25], ...(isLocal(req) ? [] : [[`c|${name.toLowerCase()}`, 40]])];
    if (fails.size > 20000) for (const [k, f] of fails) if (now - f.at > 9e5) fails.delete(k);
    for (const [k, max] of keys) { const f = fails.get(k); need(!f || f.n < max || now - f.at > 60000 * Math.min(15, f.n - max + 1), 'Too many tries. Wait a few minutes and try again.', 429); }
    const [u] = await q('SELECT * FROM users WHERE lower(username)=lower($1) AND active', [name]);
    const ok = await verify(String(body.password ?? '').slice(0, 200), u ? u.password_hash : await dummy);
    if (!u || !ok) { for (const [k] of keys) { const f = fails.get(k); fails.set(k, { n: (f && now - f.at < 9e5 ? f.n : 0) + 1, at: now }); } need(false, 'The username or password is not right.', 401); }
    fails.delete(keys[0][0]); fails.delete(`c|${name.toLowerCase()}`);
    await session(req, res, u.id);
    return {};
  });
  on('POST', 'logout', '', async ({ res, token }) => { await q('DELETE FROM sessions WHERE token_hash=$1', [sha(token)]); res.setHeader('Set-Cookie', 'fm=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return {}; });
  on('POST', 'password', '', async ({ req, res, user, body }) => {
    need(await verify(String(body.old ?? ''), user.password_hash), 'Your current password is not right.');
    need(body.old !== body.password, 'Choose a password that is different from the current one.');
    const h = await hash(pass(body.password));
    await q('UPDATE users SET password_hash=$1,must_change_password=false WHERE id=$2', [h, user.id]);
    await q('DELETE FROM sessions WHERE user_id=$1', [user.id]);
    await session(req, res, user.id);
    return {};
  });

  // 'open' = signed-in people, and everyone while the public map is on.
  let ready = null;
  on('GET', 'map', 'open', async ({ req, user, send }) => {
    const pub = !user, ed = can(user, 'edit'); if (pub) { calm(req, 300); if (ready?.rev === rev) return send(200, null, ready.gz); }
    const at = rev, [m] = await q('SELECT id,background FROM map_versions WHERE is_current');
    const shapes = await q(`SELECT a.id,a.name_en en,a.name_dv dv,a.plot_number n,a.is_address h,a.category_id c,a.place_id g${ed ? ',a.unverified u,CASE WHEN a.door_x IS NOT NULL THEN json_build_array(a.door_x,a.door_y) END d' : ''},s.points p
      FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=$1 ORDER BY a.id`, [m.id]);
    const places = await q(`SELECT id,name_en en,name_dv dv,plot_number n,category_id c${ed ? ',CASE WHEN door_x IS NOT NULL THEN json_build_array(door_x,door_y) END d' : ''} FROM addresses a WHERE is_place AND EXISTS(SELECT 1 FROM addresses b JOIN plot_shapes s ON s.address_id=b.id AND s.map_version_id=$1 WHERE b.place_id=a.id)`, [m.id]);
    const o = { background: m.background, shapes, places, categories: await q('SELECT id,name,color,icon FROM categories ORDER BY position,id'), ...(await linesFor(q, setting, user)) }; if (o.lines.length || user) o.unit = await scale(); o.place = await setting('place') ?? null; o.closed = await closedNow(q);
    if (user) { const g = await setting('google'); Object.assign(o, { readingColors: await setting('reading_colors'), google: !!g?.key, strength: (await setting('layer'))?.strength ?? 35 }); if (can(user, 'meters')) { o.prices = await setting('prices'); o.loose = await q(`SELECT a.id,a.name_en en,a.name_dv dv,a.plot_number n,a.category_id c FROM addresses a WHERE a.place_id IS NULL AND (a.name_en IS NOT NULL OR a.name_dv IS NOT NULL OR EXISTS(SELECT 1 FROM meters WHERE address_id=a.id AND active)) AND NOT ${PLACED}`); } }
    if (pub) { ready = { rev: at, gz: await gzip(JSON.stringify(o)) }; return send(200, null, ready.gz); }
    return o;
  });
  const loadMeters = id => q(`SELECT m.id::int,m.kind,m.label,m.meter_number number,m.fee,m.sub,m.phases ph,m.ctype,(${historySql(14)}) h FROM meters m WHERE m.address_id=$1 AND m.active ORDER BY m.kind,m.id`, [id]);
  const loadDetails = id => q(`SELECT f.id,f.label,f.kind,f.choices,coalesce(d.value,'') value FROM detail_fields f
    LEFT JOIN address_details d ON d.field_id=f.id AND d.address_id=$1 WHERE NOT f.hidden ORDER BY f.position,f.id`, [id]);
  on('GET', 'address/(p\\d+)', 'open', async ({ req, user, m }) => {
    if (!user) calm(req, 300);
    const [a] = await q('SELECT id,name_en en,name_dv dv,plot_number n,is_address h,category_id c,is_place pl,place_id g FROM addresses WHERE id=$1', [m[1]]);
    need(a, 'This address was not found.', 404); if (!can(user, 'meters')) need((await q(`SELECT 1 FROM addresses a WHERE id=$1 AND ${PLACED}`, [a.g ?? a.id])).length, 'This address was not found.', 404);
    if (can(user, 'details')) a.details = await loadDetails(a.id);
    if (can(user, 'meters')) a.meters = await loadMeters(a.id);
    a.shop = a.g ? undefined : await shopOf(q, user, a.id); if (user && !a.g) a.photos = await photosOf(q, user, a.id);
    return a;
  });
  on('PUT', 'address/(p\\d+)', 'edit', ({ user, m, body }) => tx(async t => {
    const id = m[1];
    const [old] = await t('SELECT name_en,name_dv,plot_number,is_address,category_id FROM addresses WHERE id=$1 FOR UPDATE', [id]);
    need(old, 'This address was not found.', 404);
    const now = { name_en: str(body.en) || null, name_dv: str(body.dv) || null, plot_number: str(body.n, 20) || null, is_address: body.h !== false, category_id: Number(body.c) || null };
    const cats = new Map((await t('SELECT id,name FROM categories')).map(c => [c.id, c.name])); need(!now.category_id || cats.has(now.category_id), 'This category was removed. Choose another.');
    await t('UPDATE addresses SET name_en=$2,name_dv=$3,plot_number=$4,is_address=$5,category_id=$6,unverified=false,updated_at=now() WHERE id=$1', [id, ...Object.values(now)]);
    const before = {}, after = {};
    for (const k in now) if (now[k] !== old[k]) { const w = v => k === 'category_id' ? cats.get(v) ?? null : v; before[k] = w(old[k]); after[k] = w(now[k]); }
    const fields = new Map((await t(`SELECT f.*,d.value FROM detail_fields f LEFT JOIN address_details d ON d.field_id=f.id AND d.address_id=$1 WHERE NOT f.hidden`, [id])).map(f => [f.id, f]));
    for (const d of can(user, 'details') && Array.isArray(body.details) ? body.details : []) {
      const f = fields.get(Number(d.id)); if (!f) continue;
      const v = str(d.value, 1000);
      if (v === (f.value ?? '')) continue;
      if (v && f.kind === 'number') need(Number.isFinite(Number(v)), `${f.label} must be a number.`);
      if (v && f.kind === 'date') need(/^\d{4}-\d\d-\d\d$/.test(v), `${f.label} must be a date.`);
      if (v && f.kind === 'choice') need(f.choices?.includes(v), `Choose one of the options for ${f.label}.`);
      before[f.label] = f.value ?? ''; after[f.label] = v;
      if (v) await t('INSERT INTO address_details VALUES($1,$2,$3) ON CONFLICT(address_id,field_id) DO UPDATE SET value=$3', [id, f.id, v]);
      else await t('DELETE FROM address_details WHERE address_id=$1 AND field_id=$2', [id, f.id]);
    }
    if (Object.keys(after).length || Object.keys(before).length) await log(t, user, 'Address changed', now.name_en || now.name_dv || id, before, after);
    return {};
  }).then(r => { changed(); return r; }));

  // The meters of one house. The list replaces the old one, or only adds to it.
  const saveMeters = async (t, id, L, add) => {
    const before = {}, after = {}, made = [], body = { meters: L }; need(L.length <= 60, 'That is too many meters.');
    const have = new Map((await t('SELECT id::int,kind,label,meter_number,fee FROM meters WHERE address_id=$1 AND active', [id])).map(x => [x.id, x]));
    const show = x => `${x.kind}, ${x.label}, ${x.meter_number}${x.fee ? ', monthly fee' : ''}`;
    if (!add) for (const o of have.values()) {
      if (body.meters.some(x => Number(x.id) === o.id)) continue;
      const used = (await t('SELECT 1 FROM readings WHERE meter_id=$1 LIMIT 1', [o.id])).length;
      await t(used ? 'UPDATE meters SET active=false WHERE id=$1' : 'DELETE FROM meters WHERE id=$1', [o.id]);
      before['meter ' + o.id] = show(o);
    }
    for (const x of body.meters) {
      const n = { kind: x.kind, label: str(x.label, 80), meter_number: str(x.number, 40), fee: x.fee === undefined ? x.id ? have.get(Number(x.id))?.fee ?? false : x.kind === 'electricity' && body.meters.find(y => y.kind === 'electricity' && !y.id) === x && !body.meters.some(y => y !== x && (y.fee ?? have.get(Number(y.id))?.fee)) : !!x.fee && x.kind === 'electricity' };
      need(['electricity', 'water'].includes(n.kind), 'Choose electricity or water for each meter.');
      need(n.meter_number, 'Fill in the number of every meter.');
      n.label ||= n.kind === 'water' ? 'Water' : 'Electricity';
      const o = add ? null : have.get(Number(x.id));
      if (o) {
        if (show(o) !== show(n)) { await t('UPDATE meters SET kind=$2,label=$3,meter_number=$4,fee=$5 WHERE id=$1', [o.id, n.kind, n.label, n.meter_number, n.fee]); before['meter ' + o.id] = show(o); after['meter ' + o.id] = show(n); }
      } else {
        const [r] = await t('INSERT INTO meters(address_id,kind,label,meter_number,fee) VALUES($1,$2,$3,$4,$5) RETURNING id', [id, n.kind, n.label, n.meter_number, n.fee]);
        after['meter ' + r.id] = show(n); made.push(Number(r.id));
      }
    }
    return { before, after, made };
  };
  const houseOf = async (t, id) => { const [a] = await t('SELECT id,name_en,name_dv,place_id FROM addresses WHERE id=$1 FOR UPDATE', [id]); need(a && !a.place_id, 'This address was not found.', 404); return a; };
  on('PUT', 'address/(p\\d+)/meters', 'addmeters', ({ user, m, body }) => tx(async t => { const a = await houseOf(t, m[1]); need(Array.isArray(body.meters), 'Bad request.'); const r = await saveMeters(t, a.id, body.meters); if (Object.keys(r.after).length || Object.keys(r.before).length) await log(t, user, 'Meters changed', a.name_en || a.name_dv || a.id, r.before, r.after); return {}; }));
  // Added while reading: the new meter joins the lists its house is already on this month.
  on('POST', 'address/(p\\d+)/meters', 'addmeters', ({ user, m, body }) => tx(async t => {
    const a = await houseOf(t, m[1]); need(Array.isArray(body.meters) && body.meters.length, 'Fill in the meter first.'); const r = await saveMeters(t, a.id, body.meters.map(x => ({ ...x, id: undefined })), true), M = monthOf() + '-01';
    await t('INSERT INTO reading_lists(month,user_id,meter_id,given_by,own) SELECT DISTINCT ON (l.user_id,n.id,l.own) l.month,l.user_id,n.id,l.given_by,l.own FROM reading_lists l JOIN meters m ON m.id=l.meter_id CROSS JOIN unnest($2::bigint[]) n(id) WHERE m.address_id=$1 AND l.month=$3 AND NOT l.meter_id=ANY($2) ON CONFLICT DO NOTHING', [a.id, r.made, M]);
    await log(t, user, 'Meters added', a.name_en || a.name_dv || a.id, null, r.after); return { ids: r.made };
  }));
  on('GET', 'metered', ['addmeters', 'assign', 'read'], () => q('SELECT address_id a,array_agg(id::int ORDER BY id) m FROM meters WHERE active GROUP BY 1').then(r => Object.fromEntries(r.map(x => [x.a, x.m]))));

  on('GET', 'fields', 'fields', () => q('SELECT id,label,kind,choices FROM detail_fields WHERE NOT hidden ORDER BY position,id'));
  const field = b => {
    const label = str(b.label, 60); need(label, 'Give the detail a name.');
    need(['text', 'number', 'choice', 'date', 'phone'].includes(b.kind), 'Choose a type.');
    const c = b.kind === 'choice' ? [...new Set((b.choices ?? []).map(x => str(x, 60)).filter(Boolean))] : null;
    need(!c || c.length, 'Write at least one choice.');
    return [label, b.kind, c && JSON.stringify(c)];
  };
  on('POST', 'fields', 'fields', ({ user, body }) => tx(async t => {
    const f = field(body);
    await t('INSERT INTO detail_fields(label,kind,choices,position) SELECT $1,$2,$3,coalesce(max(position),0)+1 FROM detail_fields', f);
    await log(t, user, 'Detail added', f[0]); return {};
  }));
  on('PUT', 'fields/(\\d+)', 'fields', ({ user, m, body }) => tx(async t => {
    if (body.hidden) { const [f] = await t('UPDATE detail_fields SET hidden=true WHERE id=$1 RETURNING label', [m[1]]); need(f, 'Not found.', 404); await log(t, user, 'Detail removed', f.label); return {}; }
    const f = field(body);
    const [o] = await t('SELECT kind FROM detail_fields WHERE id=$1', [m[1]]); need(o, 'Not found.', 404);
    await t('UPDATE detail_fields SET label=$2,kind=$3,choices=$4 WHERE id=$1', [m[1], ...f]);
    await log(t, user, 'Detail changed', f[0]); return {};
  }));

  // People. Nobody can give, or act on an account with, rights that they do not have themselves.
  const above = (user, list) => list.filter(r => !can(user, r));
  on('GET', 'users', 'people', () => q('SELECT id::int,username,rights,active,must_change_password waiting FROM users ORDER BY active DESC,lower(username)'));
  const wanted = (user, b, had = []) => { const w = complete(Array.isArray(b.rights) ? b.rights : []); need(!above(user, RIGHTS.filter(r => w.includes(r) !== had.includes(r))).length, 'You can only give or take away rights that you have yourself.', 403); return w; };
  on('POST', 'users', 'people', async ({ user, body }) => {
    const u = uname(body.username), w = wanted(user, body), h = await hash(pass(body.password));
    return tx(async t => { await t('INSERT INTO users(username,password_hash,rights) VALUES($1,$2,$3)', [u, h, w]); await log(t, user, 'Account created', u, null, { rights: w }); return {}; });
  });
  on('PUT', 'users/(\\d+)', 'people', async ({ user, m, body }) => {
    const h = body.password ? await hash(pass(body.password)) : null;
    return tx(async t => {
      await t('LOCK TABLE users IN EXCLUSIVE MODE');
      const [o] = await t('SELECT * FROM users WHERE id=$1', [m[1]]); need(o, 'Not found.', 404);
      need(!above(user, o.rights).length, 'This person has rights that you do not have, so you cannot change this account.', 403);
      const active = body.active !== false, w = wanted(user, body, o.rights);
      if (all(o) && o.active && !(active && RIGHTS.every(r => w.includes(r))))
        need((await t('SELECT 1 FROM users WHERE rights @> $1 AND active AND id<>$2 LIMIT 1', [RIGHTS, o.id])).length, 'This is the only account with all rights. Give all rights to someone else first.');
      await t('UPDATE users SET rights=$2,active=$3,password_hash=coalesce($4,password_hash),must_change_password=must_change_password OR $4 IS NOT NULL WHERE id=$1', [o.id, w, active, h]);
      if (h || !active) await t('DELETE FROM sessions WHERE user_id=$1', [o.id]);
      await log(t, user, h ? 'Account changed, new password set' : 'Rights changed', o.username, { rights: o.rights, active: o.active }, { rights: w, active });
      return {};
    });
  });
  // Old and new values can hold owner details, so only people who may see those get them.
  on('GET', 'history', 'history', async ({ user }) => {
    const L = await q('SELECT h.id::int,h.at,h.action,h.target,h.before,h.after,u.username FROM history h LEFT JOIN users u ON u.id=h.user_id ORDER BY h.id DESC LIMIT 300');
    if (!can(user, 'details')) for (const e of L) if (e.action === 'Address changed') { e.before = e.after = null; } return L;
  });

  // Excel import: read and preview first, save on the second call.
  on('POST', 'import/preview', 'import', async ({ body }) => {
    let G;
    try { G = await readSheet(body); } catch { need(false, 'This file could not be read. Save it as an Excel workbook (.xlsx).'); }
    need(G.length, 'The first sheet is empty.');
    need(G.length <= 10000, 'Use a file with at most 10,000 rows.');
    const cell = v => str(v instanceof Date ? v.toISOString().slice(0, 10) : v, 1000);
    const alias = { category: 'c', 'plot number': 'n', plot: 'n', 'plot no': 'n', number: 'n', 'english name': 'en', english: 'en', name: 'en', 'dhivehi name': 'dv', dhivehi: 'dv' };
    const fields = await q('SELECT id,label FROM detail_fields WHERE NOT hidden');
    const cols = {};
    G[0].forEach((c, i) => { const h = cell(c).toLowerCase().replace(/\.$/, ''); const f = fields.find(x => x.label.toLowerCase().replace(/\.$/, '') === h); cols[i] = alias[h] ?? (f ? 'f' + f.id : null); });
    need(Object.values(cols).includes('en') || Object.values(cols).includes('dv'), 'The first row needs a column called "English name" or "Dhivehi name".');
    const A = await q('SELECT id,name_en,name_dv,plot_number FROM addresses WHERE place_id IS NULL'), cats = new Set((await q('SELECT lower(name) n FROM categories')).map(c => c.n));
    const nn = s => (s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
    const rows = [], taken = new Set(), unknown = new Set();
    G.slice(1).forEach((r, i) => {
      const o = { row: i + 2 }; for (const k in cols) if (cols[k]) { const v = cell(r[k]); if (v) o[cols[k]] = v; }
      if (!o.en && !o.dv) return;
      if (o.c && !cats.has(o.c.toLowerCase())) { unknown.add(o.c); delete o.c; }
      let c = A.filter(a => (o.en && nn(a.name_en) === nn(o.en)) || (o.dv && a.name_dv === o.dv));
      if (c.length > 1 && o.n) c = c.filter(a => a.plot_number === o.n);
      if (!c.length && o.n) { c = A.filter(a => a.plot_number === o.n); if (c[0]?.name_en || c[0]?.name_dv) c = []; }
      if (c.length === 1 && !taken.has(c[0].id)) { o.id = c[0].id; taken.add(o.id); }
      rows.push(o);
    });
    need(rows.length, 'No rows with a name were found.');
    return { rows, unknown: [...unknown], ignored: Object.keys(cols).filter(k => !cols[k]).map(k => cell(G[0][k])).filter(Boolean) };
  }, true);
  on('POST', 'import/save', 'import', ({ user, body }) => tx(async t => {
    const cats = new Map((await t('SELECT id,lower(name) n FROM categories')).map(c => [c.n, c.id]));
    const rows = (Array.isArray(body.rows) ? body.rows : []).filter(r => /^p\d+$/.test(r.id ?? '')); need(rows.length, 'There is nothing to import.');
    need(new Set(rows.map(r => r.id)).size === rows.length, 'Two rows use the same plot.');
    const F = new Map((await t('SELECT id,label,kind,choices FROM detail_fields WHERE NOT hidden')).map(f => [f.id, f]));
    for (const r of rows) {
      const [u] = await t('UPDATE addresses SET name_en=coalesce($2,name_en),name_dv=coalesce($3,name_dv),category_id=coalesce($4,category_id),plot_number=coalesce($5,plot_number),unverified=false,updated_at=now() WHERE id=$1 RETURNING id',
        [r.id, str(r.en) || null, str(r.dv) || null, cats.get(str(r.c, 60).toLowerCase()) ?? null, str(r.n, 20) || null]);
      need(u, `Row ${r.row}: the plot was not found.`);
      for (const k in r) if (/^f\d+$/.test(k) && F.has(+k.slice(1))) {
        const f = F.get(+k.slice(1)), v = str(r[k], 1000); if (!v) continue;
        need(f.kind !== 'number' || Number.isFinite(Number(v)), `Row ${r.row}: ${f.label} must be a number.`);
        need(f.kind !== 'date' || /^\d{4}-\d\d-\d\d$/.test(v), `Row ${r.row}: ${f.label} must be a date.`);
        need(f.kind !== 'choice' || f.choices?.includes(v), `Row ${r.row}: "${v}" is not one of the choices for ${f.label}.`);
        await t('INSERT INTO address_details VALUES($1,$2,$3) ON CONFLICT(address_id,field_id) DO UPDATE SET value=$3', [r.id, f.id, v]);
      }
    }
    await log(t, user, 'Addresses imported', `${rows.length} rows`); return { saved: rows.length };
  }).then(r => { changed(); return r; }));

  on('GET', 'settings', 'settings', async ({ req }) => ({ version: VERSION, public: (await setting('public')) === true, canUpdate: !!process.env.FM_CAN_UPDATE, net: { mode: config.net?.mode ?? 'off', host: config.net?.host ?? '', hasToken: !!config.net?.token, ...tunnel.status() }, here: hostOf(req), failed: failedUpdate(), port: config.port, lan: !!config.lan, addresses: lanAddresses(), database: (await q('SHOW server_version'))[0].server_version, counts: (await q("SELECT (SELECT count(*)::int FROM addresses WHERE is_address) addresses,(SELECT count(*)::int FROM meters WHERE active) meters,(SELECT count(*)::int FROM readings WHERE status<>'replaced') readings"))[0] }));
  on('PUT', 'settings', 'settings', async ({ user, body }) => {
    const port = Number(body.port), lan = !!body.lan;
    need(Number.isInteger(port) && port >= 1024 && port <= 65535, 'Use a port from 1024 to 65535.');
    need(port !== config.dbPort, 'The database is using that port. Choose another.');
    if (port !== config.port) need(await portFree(port, lan ? '0.0.0.0' : '127.0.0.1') && await portFree(port, '127.0.0.1'), `Port ${port} is already used by another program.`);
    const old = { port: config.port, lan: !!config.lan };
    if (old.port === port && old.lan === lan) return { port };
    need(!config.net || config.net.mode !== 'token' || port === old.port || body.sure, `Your Cloudflare tunnel points to port ${old.port}. Change it to ${port} there too, or the internet address stops working.`);
    await tx(t => log(t, user, 'Server settings changed', `Port ${port}`, old, { port, lan }));
    setTimeout(async () => {
      await stop();
      Object.assign(config, { port, lan });
      try { await start(); saveConfig(); tunnel.start(); console.log(`Now open at http://localhost:${port}`); }
      catch (e) { console.error('Could not use the new port:', e.message); Object.assign(config, old); await start(); }
    }, 300);
    return { port };
  });

  on('PUT', 'internet', 'settings', async ({ user, body }) => {
    const mode = body.mode, was = config.net ?? { mode: 'off' }; need(['off', 'quick', 'token', 'proxy'].includes(mode), 'Choose how to open the app over the internet.');
    const host = str(body.host, 200).toLowerCase().replace(/^https?:\/\//, '').replace(/[/:].*$/, ''), token = str(body.token, 4000).replace(/^.*\s/, '') || (mode === 'token' ? was.token : '');
    if (mode === 'token' || mode === 'proxy') need(/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(host), 'Write your web address, such as map.example.com.');
    if (mode === 'token') need(/^[\w+/=-]{60,}$/.test(token ?? ''), 'Paste the tunnel token from Cloudflare.');
    await tx(t => log(t, user, 'Internet access changed', mode, { mode: was.mode, host: was.host }, { mode, host }));
    config.net = { mode, ...(mode === 'token' || mode === 'proxy' ? { host } : {}), ...(mode === 'token' ? { token } : {}) }; move.back(); saveConfig();
    setTimeout(() => tunnel.start(), 400); return {};
  });
  on('GET', 'internet', 'settings', async () => tunnel.status());
  // A command for the new server. It gives away everything, so it needs all rights and the password.
  on('POST', 'move', 'settings', async ({ user, body }) => {
    need(RIGHTS.every(r => can(user, r)), 'Only a person with all rights can move the app.', 403); need(!config.moved, 'The app has already moved.', 409); need(await verify(String(body.password ?? ''), user.password_hash), 'Your password is not right.');
    const st = tunnel.status(), far = config.net?.mode === 'token' && st.state === 'on' ? config.net.host : null, near = config.lan ? lanAddresses()[0] : null; need(far || near, 'The new server cannot reach this computer. Turn on "Same Wi-Fi" in Settings first.');
    await tx(t => log(t, user, 'Command made for moving to another server', null)); return { url: `${far ? `https://${far}` : `http://${near}:${config.port}`}/m/${move.code()}`, open: !far };
  });
  mapRoutes({ on, need, str, q, tx, log, dataDir, changed });
  placeRoutes({ on, need, str, q, tx, log, changed });
  readingRoutes({ on, need, str, q, tx, log, dataDir, setting });
  listRoutes({ on, need, str, q, tx, log });
  prelistRoutes({ on, need, str, q, tx, log, dataDir, changed });
  photoRoutes({ on, need, str, q, tx, log, dataDir });
  fixRoutes({ on, need, str, q, tx, log, changed, setting, ipOf, dataDir, calm });
  lineRoutes({ on, need, str, q, tx, log, changed, setting });
  const share = shareRoutes({ q, setting, revision: Object.assign(() => rev, { start: Date.now() }) });

  // Sign-in page: title, note and logo. Everybody sees these before signing in.
  const logo = path.join(dataDir, 'logo.png'), save = (t, k, v) => t('INSERT INTO settings VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=$2', [k, JSON.stringify(v)]);
  on('PUT', 'signin', 'settings', ({ user, body }) => tx(async t => {
    const old = await setting('signin') ?? {}, v = { title: str(body.title, 60) || 'Fonadhoo address map', note: str(body.note, 200), logo: old.logo ?? null };
    if (body.logo === null) v.logo = null; else if (body.logo) { const b = Buffer.from(String(body.logo), 'base64'); need(b.length < 1.5e6 && b.length > 60 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), 'This picture could not be used. Choose a PNG or JPG file.'); fs.writeFileSync(logo + '.new', b); fs.renameSync(logo + '.new', logo); v.logo = sha(b).toString('hex').slice(0, 10); }
    await save(t, 'signin', v); await log(t, user, 'Sign-in page changed', v.title); return v;
  }));
  on('GET', 'logo', null, async ({ res }) => { need(fs.existsSync(logo) && (await setting('signin'))?.logo, 'Not found.', 404); res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' }); fs.createReadStream(logo).pipe(res); return res; });
  const BUTTONS = ['me', 'dir', 'follow', 'way', 'turn', 'layers', 'home'];
  on('GET', 'options', ['settings', 'map', 'fields'], async ({ user }) => { const g = await setting('google'), all = can(user, 'settings'); return { search: (await setting('public_search')) !== false, lines: await setting('public_lines'), strength: (await setting('layer'))?.strength ?? 35, google: g?.key ? { set: true, ...(all && { key: g.key }) } : { set: false }, prices: await setting('prices'), fix: await setting('corrections'), buttons: { ...Object.fromEntries(BUTTONS.map(k => [k, true])), ...await setting('buttons') }, loc: (await setting('need_location')) !== false, samples: (await setting('samples')) === true, unit: await setting('unit'), scale: await scale() }; });
  on('PUT', 'options', 'settings', ({ user, body }) => tx(async t => {
    if ('search' in body) { await save(t, 'public_search', !!body.search); await log(t, user, body.search ? 'Search needs sign-in' : 'Search opened to everyone', null); }
    if (body.lines) { const v = Object.fromEntries([...KINDS, 'details'].map(k => [k, body.lines[k] === true])); await save(t, 'public_lines', v); await log(t, user, 'Public underground layers changed', null, null, v); }
    if ('loc' in body) { await save(t, 'need_location', !!body.loc); await log(t, user, body.loc ? 'Location needed to use the map' : 'Location no longer needed', null); }
    if (body.buttons) { const v = Object.fromEntries(BUTTONS.map(k => [k, body.buttons[k] !== false])); await save(t, 'buttons', v); await log(t, user, 'Buttons on the public map changed', null, null, v); }
    if (body.fix) { const v = { on: body.fix.on === true, public: body.fix.public === true }; await save(t, 'corrections', v); await log(t, user, v.on ? v.public ? 'Corrections opened to everyone' : 'Corrections turned on' : 'Corrections turned off', null); }
    if ('strength' in body) { const n = Math.round(Number(body.strength)); need(n >= 5 && n <= 100, 'Choose a strength from 5 to 100.'); await save(t, 'layer', { strength: n }); await log(t, user, 'Google strength changed', `${n}%`); }
    if ('google' in body) { const k = str(body.google, 100); need(!k || /^[\w-]{20,100}$/.test(k), 'This does not look like a Google Maps key. Copy it again.'); await save(t, 'google', { key: k }); await log(t, user, k ? 'Google Maps key saved' : 'Google Maps key removed', null); }
    if (body.prices) {
      const num = (v, m) => { const n = Number(v); need(v !== '' && v != null && Number.isFinite(n) && n >= 0 && n < 1e5, m); return n; }, L = body.prices; need(Array.isArray(L) && L.length && L.length <= 60, 'Bad request.');
      const v = L.map(p => { need(/^20\d\d-(0[1-9]|1[0-2])$/.test(p.from), 'Choose the month from which the prices count.'); need(Array.isArray(p.steps) && p.steps.length && p.steps.length <= 20, 'Add at least one step.'); let last = 0; return { from: p.from, steps: p.steps.map(([to, price]) => { to = num(to, 'Write the units of every step.'); need(to > last, 'Every step must end higher than the one before.'); last = to; return [to, num(price, 'Write the price of every step.')]; }), above: p.above === '' || p.above == null ? null : num(p.above, 'Write the price above the last step as a number.'), discount: num(p.discount || 0, 'Write the discount as a number.'), fee: num(p.fee || 0, 'Write the monthly fee as a number.') }; });
      need(new Set(v.map(p => p.from)).size === v.length, 'Two price lists start in the same month.'); v.sort((a, b) => a.from < b.from ? -1 : 1); await save(t, 'prices', v); await log(t, user, 'Electricity prices changed', `From ${v.at(-1).from}`, null, { prices: v.at(-1) });
    }
    return {};
  }).then(r => { changed(); return r; }));
  // Google Maps runs in a frame of its own, so the app itself never has to let other websites' code in.
  on('GET', 'gmap', '', async ({ res }) => {
    const g = await setting('google'); need(g?.key, 'Google Maps is not set up.', 404); const nonce = crypto.randomBytes(16).toString('base64');
    const G = 'https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com https://*.ggpht.com';
    res.setHeader('Content-Security-Policy', `default-src 'none'; script-src 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval' blob:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src 'self' data: blob: ${G}; connect-src 'self' data: blob: ${G}; worker-src blob:; frame-src https://*.google.com; frame-ancestors 'self'; base-uri 'none'; form-action 'none'`);
    res.setHeader('X-Frame-Options', 'SAMEORIGIN'); res.setHeader('Referrer-Policy', 'strict-origin'); res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' });
    res.end(`<!DOCTYPE html><meta charset="utf-8"><title>Google Maps</title><style>html,body,#g{margin:0;height:100%;overflow:hidden;background:#e4e8ea}</style><div id="g"></div><script nonce="${nonce}" src="/gframe.js"></script><script nonce="${nonce}" async src="https://maps.googleapis.com/maps/api/js?key=${g.key}&v=weekly&loading=async&callback=fmReady"></script>`); return res;
  });

  // App update from a ZIP. It replaces the program itself, so it needs an admin who types the password again. From another computer it must also carry the maker's signature.
  const versionFile = path.join(dataDir, 'version.json');
  const failedUpdate = () => { try { return JSON.parse(fs.readFileSync(versionFile, 'utf8')).failed ?? null; } catch { return null; } };
  let updating = false;
  on('POST', 'update', 'settings', async ({ req, user, body }) => {
    need(process.env.FM_CAN_UPDATE, 'This copy cannot update itself.', 403);
    let pw = ''; try { pw = decodeURIComponent(req.headers['x-password'] ?? ''); } catch {}
    need(await verify(pw, user.password_hash), 'Your password is not right.');
    need(!updating, 'An update is already running.', 409);
    let total = 0, files, info;
    try { files = unzipSync(body, { filter: f => { total += f.originalSize; if (total > 200e6) throw Error('size'); return true; } }); info = JSON.parse(Buffer.from(files['update.json']).toString()); } catch { need(false, 'This is not a Fonadhoo Map update file.'); }
    need(info.app === 'fonadhoo-map' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(info.version ?? '') && info.files && typeof info.files === 'object', 'This is not a Fonadhoo Map update file.');
    need(newer(info.version, VERSION), `This file has version ${info.version}. You already have ${VERSION}.`);
    need((info.launcher ?? 1) <= 1, 'This update needs a new installer.');
    const names = Object.keys(info.files); need(names.includes('start.mjs') && names.includes('package.json'), 'The update file is not complete.');
    for (const n of names) {
      need(/^[\w@.+-]+(\/[\w@.+-]+)*$/.test(n) && !n.split('/').some(x => /^\.+$/.test(x)), 'The update file has a wrong file name in it.');
      const f = files['app/' + n]; need(f && sha(f).toString('hex') === info.files[n], 'The update file is damaged. Download it again.');
    }
    let real = false; try { real = crypto.verify(null, signed(info), PUBKEY, Buffer.from(info.signature ?? '', 'base64')); } catch {}
    need(real || isLocal(req), 'This update file is not signed, so it can only be used on the server computer.', 403);
    updating = true;
    try {
      const dir = path.join(dataDir, 'updates', info.version), part = dir + '.part';
      fs.rmSync(part, { recursive: true, force: true }); fs.rmSync(dir, { recursive: true, force: true });
      for (const n of names) { const t = path.join(part, ...n.split('/')); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, files['app/' + n]); }
      fs.renameSync(part, dir);
      await tx(t => log(t, user, 'App update started', `${VERSION} to ${info.version}`));
      fs.writeFileSync(versionFile + '.new', JSON.stringify({ version: info.version, previous: VERSION, trial: true })); fs.renameSync(versionFile + '.new', versionFile);
    } catch (e) { updating = false; throw e; }
    setTimeout(() => onStop(75), 400);
    return { version: info.version };
  }, true);

  const handler = async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('X-Robots-Tag', 'noindex');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self'; frame-src 'self'; manifest-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
    const url = new URL(req.url, 'http://x');
    const send = async (s, o, gz) => {
      const small = /\bgzip\b/.test(req.headers['accept-encoding'] ?? ''), H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Accept-Encoding' };
      let b = gz ?? Buffer.from(JSON.stringify(o)), z = !!gz; if (gz && !small) { b = zlib.gunzipSync(gz); z = false; } else if (!gz && small && b.length > 2000) { b = await gzip(b); z = true; }
      res.writeHead(s, z ? { ...H, 'Content-Encoding': 'gzip' } : H); res.end(b); return res;
    };
    try {
      if (url.pathname.startsWith('/api/')) {
        res.setHeader('X-Build', BUILD);
        // Only answer to this computer's own names, so other websites cannot reach the app through a visitor's browser.
        const host = hostOf(req), out = [config.net?.host, tunnel.status().host].filter(Boolean);
        need(['localhost', '127.0.0.1', os.hostname().toLowerCase(), ...(config.lan ? lanAddresses() : []), ...out].includes(host), 'This web address is not set up yet. Open the app on the server computer and add it in Settings, under Internet access.', 403);
        need(!out.includes(host) || isHttps(req), 'Open this address with https:// so that passwords are protected.', 403);
        if (req.method !== 'GET') need(req.headers['x-app'] === '1' && (!req.headers.origin || req.headers.origin === `${isHttps(req) ? 'https' : 'http'}://${req.headers.host}`), 'Refused.', 403);
        const token = /(?:^|;\s*)fm=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
        const user = token ? (await q('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active', [sha(token)]))[0] : null;
        for (const r of routes) {
          const m = r.method === req.method && r.re.exec(url.pathname); if (!m) continue;
          if (r.right === 'open' ? user || (await setting('public')) !== true : r.right !== null) {
            need(user, 'Please sign in.', 401);
            if (user.must_change_password) need(/^\/api\/(password|logout)$/.test(url.pathname), 'Change your password first.', 403);
            if (r.right && r.right !== 'open') need([r.right].flat().some(x => can(user, x)), 'Your account does not have the right to do this.', 403);
          }
          if (req.method !== 'GET' && move.paused() && !/^\/api\/(login|logout|internet)$/.test(url.pathname)) need(false, move.moved() ? 'The map has moved to a new server. Close this one.' : 'The map is moving to a new server. Try again in a few minutes.', 503);
          let body;
          if (req.method !== 'GET') {
            const max = r.raw === true ? 60e6 : r.raw || (user ? 5e6 : 20000), parts = []; let n = 0;
            for await (const c of req) { n += c.length; need(n <= max, 'This is too large.', 413); parts.push(c); }
            body = Buffer.concat(parts);
            if (!r.raw) { try { body = JSON.parse(body.toString() || '{}'); } catch { need(false, 'Bad request.'); } need(body && typeof body === 'object', 'Bad request.'); }
          }
          const out2 = await r.fn({ req, res, url, user, token, m, body, send }); return out2 === res ? undefined : await send(200, out2);
        }
        need(false, 'Not found.', 404);
      }
      if (url.pathname.startsWith('/m/')) { calm(req, 60); const far = hostOf(req) === config.net?.host && isHttps(req); if (await move.serve(req, res, url, `${far ? 'https' : 'http'}://${far ? hostOf(req) : req.headers.host}`)) return; }
      need(req.method === 'GET', 'Not found.', 404);
      const og = /^\/og\/(p\d+)\.png$/.exec(url.pathname);
      if (og) { calm(req, 300); const b = await share.picture(og[1]); need(b, 'Not found.', 404); res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' }); return res.end(b); }
      const one = /^\/h\/([\w-]{1,20})\/?$/.exec(url.pathname);
      if (url.pathname === '/' || url.pathname === '/index.html' || one) {
        // The link preview needs full addresses. Only this server's own names are used.
        const own = [config.net?.host, tunnel.status().host].find(x => x && x === hostOf(req)) ?? config.net?.host, home = own ? `https://${own}` : '';
        if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=2592000');
        const a = one && /^p\d+$/.test(one[1]) ? await share.info(one[1]).catch(() => null) : null, S = { TITLE: a ? esc(a.title) : 'Fonadhoo address map', TEXT: a ? esc(a.text) : 'Find any house in Fonadhoo by its English or Dhivehi name.', URL: `${home}${a ? '/h/' + a.id : '/'}`, IMAGE: `${home}${a ? a.image : '/og.jpg'}`, HOME: home, BUILD };
        res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-cache' }); return res.end(fs.readFileSync(path.join(PUB, 'index.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => S[k] ?? ''));
      }
      const own2 = /^\/v\/(\w+)\/([\w-]+\.(?:js|css))$/.exec(url.pathname); if (own2) need(own2[1] === BUILD, 'This version is not here any more.', 404);
      if (url.pathname === '/sw.js') { res.writeHead(200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store' }); return res.end(fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8').replaceAll('{{BUILD}}', BUILD)); }
      const f = path.join(PUB, own2 ? own2[2] : url.pathname === '/app.js' ? 'old.js' : path.basename(url.pathname));
      need(fs.existsSync(f) && fs.statSync(f).isFile(), 'Not found.', 404);
      if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=2592000');
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'Cache-Control': own2 ? 'public, max-age=31536000, immutable' : url.pathname === '/app.js' ? 'no-store' : 'no-cache' });
      fs.createReadStream(f).pipe(res);
    } catch (e) {
      if (e.status) return send(e.status, { error: e.message });
      if (e.code === 'EEXIST') return send(409, { error: 'This photo was already sent.' });
      if (e.code === '23505') return send(409, { error: e.constraint?.startsWith('users') ? 'That username is already used.' : 'That meter number is already used at another house.' });
      console.error(new Date().toISOString(), req.method, url.pathname, e.code ?? '', e.message);
      if (!res.headersSent) send(500, { error: 'Something went wrong. Please try again.' });
    }
  };
  let server;
  const start = () => new Promise((ok, no) => { server = http.createServer(handler).once('error', no).listen(config.port, config.lan ? '0.0.0.0' : '127.0.0.1', ok); });
  const stop = () => new Promise(r => { if (!server) return r(); server.close(() => r()); server.closeAllConnections(); });
  return { start, stop };
}
