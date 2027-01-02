import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { AsyncLocalStorage } from 'node:async_hooks';
import zlib from 'node:zlib';
import { readSheet } from 'read-excel-file/node';
import { can, RIGHTS, at, where, home, homeSql, withGrants, inIsles, settleRights } from './rights.js';
import { peopleRoutes } from './groups.js';
import { createDevices } from './devices.js';
import { placeRoutes } from './places.js';
import { mapRoutes } from './maps.js';
import { houseTools, PLACED, CONTACT, norm, far } from './houses.js';
import { businessRoutes, businessTools, onMap, ofHouse, oneAlone } from './businesses.js';
import { landRoutes } from './lands.js';
import { editRoutes } from './edits.js';
import { createHost, filesOf, hashOf, readState } from './modules.js';
import { updateRoutes } from './updates.js';
import { photoRoutes, photosOf } from './photos.js';
import { fixRoutes, fixFor, closedNow, shopOf, hoursOf } from './fixes.js';
import { shareRoutes, esc } from './share.js';
import { coastOf } from './coast.js';
import { svgRoutes } from './svg.js';
import { MARKS, colorsOf, colorRoutes } from './colors.js';
import { iconsNow, iconRoutes } from './levels.js';
import { logoRoutes } from './logos.js';
import { menuFor, menuRoutes } from './menu.js';
import { blockRoutes } from './blocks.js';
import { drivenOn, widthsOn, driveRoutes, spotsOnce } from './drives.js';
import { learnRoutes } from './learn.js';
import { stepRoutes } from './steps.js';
import { fitRoutes } from './fit.js';
import { versionRoutes } from './versions.js';
import { rideRoutes, firstVisit } from './rides.js';
import { freeRoutes, accessOf, freeOk, settleFree } from './free.js';
import { statsRoutes, counting } from './stats.js';
import { islandRoutes, hiddenAt, islandsOf, others, detailsOf, spotOf, finder, SHOWN, isleSql, sight } from './islands.js';
import { seedGan, cleanGan, vergeGan, ganRoutes } from './gan.js';
import { seedIsles, fixPatch } from './isles.js';
import { seoRoutes, HOME as SEO, ATOLL } from './seo.js';
import { nameRoutes, fixNames } from './names.js';
import { okPlace, metresPerUnit } from './public/geo.js';
import { pack } from './public/pack.js';
import { pieces } from './pieces.js';
import { createMove } from './move.js';
import { createRobot } from './robot.js';

const scrypt = promisify(crypto.scrypt), gzip = promisify(zlib.gzip);
export const VERSION = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'package.json'), 'utf8')).version;
const PUB = path.join(import.meta.dirname, 'public');
// Changes with every change of the app's files. Phones use it to keep one version together.
const OWN = crypto.createHash('sha256').update(fs.readdirSync(PUB).sort().filter(f => /\.(js|css|html|webp)$/.test(f)).map(f => f + '\0' + fs.readFileSync(path.join(PUB, f), 'utf8')).join('\0')).digest('hex');
const SHELL = fs.readdirSync(PUB).filter(f => /\.(js|css|webp)$/.test(f) && !['sw.js', 'old.js', 'gframe.js'].includes(f)).sort();
// The files that the start page needs, all named at once, so that a phone asks for them together and not one after the other.
const HEAD = (() => { const S = new Set(), go = f => { if (S.has(f)) return; S.add(f); for (const m of fs.readFileSync(path.join(PUB, f), 'utf8').matchAll(/^(?:import|export)\s[^'"]*?from\s*'\.\/([\w-]+\.js)'/gm)) go(m[1]); }; go('app.js'); return [...S].filter(f => f !== 'app.js'); })();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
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
// Password checks use a lot of memory on purpose, so only a few run at once.
let busy = 0; const line = [];
const slot = async f => { if (busy >= 4) { need(line.length < 50, 'The app is busy. Try again in a moment.', 503); await new Promise(r => line.push(r)); } busy++; try { return await f(); } finally { busy--; line.shift()?.(); } };
const pass = p => { need(typeof p === 'string' && p.length >= 8 && p.length <= 200, 'Use a password of at least 8 characters.'); return p; };
const uname = u => { u = str(u, 40); need(/^[\p{L}\p{N}._-]{2,40}$/u.test(u), 'Use 2 to 40 letters or numbers for the username, with no spaces.'); return u; };
const portFree = (port, host) => new Promise(r => { const s = net.createServer().once('error', () => r(false)).once('listening', () => s.close(() => r(true))).listen(port, host); });
export const lanAddresses = () => Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => i.address);

export function createApp({ db, config, saveConfig, onStop, dataDir, tunnel, modules }) {
  const { q, tx } = db, BUILD = crypto.createHash('sha256').update(OWN + hashOf(modules.mods)).digest('hex').slice(0, 12);
  const fails = new Map(), passed9 = new Map();
  const dummy = hash('no such user');
  // The islands of the request that is running, so that every line of the history knows its island. Without one it is about the whole app.
  const now9 = new AsyncLocalStorage();
  const log = (t, user, action, target, before, after, module) =>
    t('INSERT INTO history(location_id,user_id,action,target,before,after,module) VALUES($7,$1,$2,$3,$4,$5,$6)', [user?.id ?? null, action, target ?? null, before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null, module ?? null, now9.getStore()?.length === 1 ? now9.getStore()[0] : null]);
  const devices = createDevices({ q, isHttps });
  const me = u => u && { username: u.username, mustChange: u.must_change_password, rights: [...u.grants.keys()], at: Object.fromEntries([...u.grants].filter(([, s]) => s).map(([r, s]) => [r, [...s]])), isles: u.isles && [...u.isles], first: u.first && u.first !== 'last' ? u.first : undefined, prefs: u.prefs ?? {} };
  const scale = async () => { const p = await setting('place'); return okPlace(p) ? metresPerUnit(p) : await setting('unit') ?? null; };
  // The map only changes when someone edits something, so visitors get a ready-made copy.
  let rev = 0; const changed = () => { rev++; }, setting = async k => (await q('SELECT value FROM settings WHERE key=$1', [k]))[0]?.value;
  const visits = new Map(), calm = (req, max) => { const k = ipOf(req), now = Date.now(); if (visits.size > 20000) visits.clear(); const v = visits.get(k); if (!v || now - v.at > 60000) visits.set(k, { at: now, n: 1 }); else need(++v.n <= max, 'Too many requests. Wait a minute and try again.', 429); };
  const noUsers = async () => !(await q('SELECT 1 FROM users LIMIT 1')).length;

  const move = createMove({ db, config, saveConfig, dataDir, tunnel, version: VERSION });
  const routes = [];
  // right: null = open to all, '' = any signed-in user, otherwise a right from rights.js that has to count on all islands.
  // at(right, find): the right on the islands that the request touches, see rights.js.
  const on = (method, re, right, fn, raw, mod) => routes.push({ method, re: new RegExp(`^/api/${re}$`), right, fn, raw, mod });
  // Which islands houses are on, for at().
  const islesOf = async ids => { const L = ids.filter(x => typeof x === 'string' && x); return L.length ? (await q('SELECT DISTINCT location_id i FROM addresses WHERE id=ANY($1)', [L])).map(x => x.i) : []; }, ofHouse9 = c => islesOf([c.m[1]]);
  const save = (t, k, v) => t('INSERT INTO settings VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=$2', [k, JSON.stringify(v)]);
  // The modules. "tell" is needed by the house functions before the modules are connected.
  let host = null; const location = { id: 1, name: 'Fonadhoo' }, houses = houseTools({ need, str, log, tell: (t, e, d) => host.tell(t, e, d), whole: () => host.whole() });
  host = createHost({ ...modules, trial: readState(dataDir).trial, base: { on, need, str, q, tx, log, changed, setting, saveSetting: save, dataDir, calm, ipOf, location, islands: (t = q) => t('SELECT id,name FROM locations ORDER BY position,id'), islandAt: async (t, x, y) => { const { location: id } = await spotOf(t, x, y); return { id, open: (await t('SELECT shown FROM locations WHERE id=$1', [id]))[0].shown }; }, isleFinder: (t = q) => finder(t), houses, businesses: businessTools() } });
  const readyModules = async () => { host.setOff(await setting('modules_off')); const [l] = await q('SELECT id,name FROM locations ORDER BY position LIMIT 1'); if (l) Object.assign(location, l); try { await seedGan({ q, tx, log, tell: (t, e, d) => host.tell(t, e, d), holds: host.holds }); } catch (e) { console.error('  Gan: ' + e.stack); } try { await cleanGan({ q, tx, log }); await vergeGan({ q, tx, log }); } catch (e) { console.error('  Gan: ' + e.stack); } try { await seedIsles({ q, tx, log }); } catch (e) { console.error('  Islands: ' + e.stack); } try { await fixPatch({ q, tx }); } catch (e) { console.error('  Kalaidhoo: ' + e.stack); } try { await fixNames({ q, tx, log }); } catch (e) { console.error('  Names: ' + e.stack); } try { await spotsOnce({ q, tx }); } catch (e) { console.error('  Roads: ' + e.stack); } };
  // What the browser needs of each module. People who are not signed in only get the open part, and only when it has something to show.
  const mine = user => host.on().filter(m => m.man.rights.some(r => can(user, r.key, 'any')) || m.man.also?.some(r => can(user, r, 'any'))).map(m => ({ id: m.id, name: m.man.name, icon: m.man.icon, tone: m.man.tone, version: m.man.version, main: `m/${m.id}/main.js`, css: filesOf(m).filter(f => f.endsWith('.css')).map(f => `m/${m.id}/${f}`), files: filesOf(m).map(f => `m/${m.id}/${f}`), offline: m.man.offline?.some(r => can(user, r, 'any')) || undefined }));
  // Modules whose right to work without internet ended a short time ago. What still waits on a phone is sent with their files, and nothing of them is shown.
  const leftover = async user => { const E = new Set((await q("SELECT DISTINCT what FROM rights_ended WHERE user_id=$1 AND at>now()-interval '62 days'", [user.id])).map(x => x.what)), have = new Set(mine(user).map(m => m.id)); return host.on().filter(m => !have.has(m.id) && m.man.offline?.some(r => E.has(r))).map(m => ({ id: m.id, main: `m/${m.id}/main.js`, files: filesOf(m).map(f => `m/${m.id}/${f}`) })); };
  const shown = async () => { const o = []; for (const m of host.on()) if (m.man.open?.length && await m.hooks.visitors?.()) o.push({ main: `m/${m.id}/${m.man.open[0]}`, files: m.man.open.map(f => `m/${m.id}/${f}`) }); return o; };
  const userOf = async req => { const token = /(?:^|;\s*)fm=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1], user = token ? (await q("SELECT u.*,json_build_object('id',s.id,'kind',s.kind,'used_at',s.used_at) device FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active", [sha(token)]))[0] : null; if (user) { await withGrants(q, [user], host.offRights()); user.rights = user.everywhere; } return { token, user }; };

  // Free accounts are visitors with a name (free.js): "user" stays empty for them, "who" is the account. free: the account may use the map now.
  on('GET', 'state', null, async ({ req, user, who, account, free }) => { const A = await accessOf(setting), seen = A.who === 'all' || !!free, caps = await daily.capsOf(who), offer = !user && !account && A.join ? await daily.capsOf({ limits: (await q('SELECT limits FROM people_groups WHERE free'))[0]?.limits }) : undefined; return { setup: await noUsers(), local: isLocal(req), version: user ? VERSION : undefined, public: seen, join: !account && !user && A.join || undefined, offer, caps: Object.keys(caps).length ? caps : undefined, robot: !user && !account && robot.asks(req, 'register') || undefined, account: account ? { username: account.username, prefs: account.prefs ?? {}, state: free ? 'on' : account.approved ? 'closed' : 'waiting' } : undefined, search: !free && (await setting('public_search')) !== false ? 'signin' : 'open', signin: await setting('signin'), mark: !user && seen ? await markNow() : undefined, fix: await fixFor(setting, user), loc: (await setting('need_location')) !== false && (!!user || (await setting('buttons'))?.me !== false), off: user ? undefined : Object.entries(await setting('buttons') ?? {}).filter(([, v]) => v === false).map(([k]) => k), user: me(user), first: !user && seen ? await firstVisit(setting) : undefined, count: await counting(setting), map: user?.must_change_password || !user && !seen ? undefined : mapTag(user), location: seen || user ? location.name : undefined, menu: seen || user ? menuFor(await setting('menu_names'), user) : undefined, modules: user ? user.must_change_password ? [] : mine(user) : seen ? await shown() : [] }; });
  on('GET', 'leftover', '', async ({ user }) => leftover(user));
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
    (await devices.start(q, req, res, id))();
    return {};
  });
  on('POST', 'login', null, async ({ req, res, body, send }) => {
    const name = str(body.username, 40), ip = ipOf(req), now = Date.now();
    // Slows down guessing: per person and place, per place, and per username from everywhere.
    const keys = [[`a|${name.toLowerCase()}|${ip}`, 5], [`b|${ip}`, 25], ...(isLocal(req) ? [] : [[`c|${name.toLowerCase()}`, 40]])];
    if (fails.size > 20000) for (const [k, f] of fails) if (now - f.at > 9e5) fails.delete(k);
    for (const [k, max] of keys) { const f = fails.get(k); need(!f || f.n < max || now - f.at > 60000 * Math.min(15, f.n - max + 1), 'Too many tries. Wait a few minutes and try again.', 429); }
    // After 3 wrong passwords for this name, or many from this place, the robot check comes first. Whoever passed it and then has to choose a device is not asked twice.
    const wrong = k => { const f = fails.get(k); return f && now - f.at < 9e5 ? f.n : 0; }, mine9 = keys[0][0]; if ((passed9.get(mine9) ?? 0) < now && (wrong(`c|${name.toLowerCase()}`) >= 3 || wrong(`b|${ip}`) >= 10)) await robot.check(req, 'login', body.robot, { open: true });
    const [u] = await q('SELECT * FROM users WHERE lower(username)=lower($1) AND active', [name]);
    const ok = await verify(String(body.password ?? '').slice(0, 200), u ? u.password_hash : await dummy);
    if (!u || !ok) { for (const [k] of keys) { const f = fails.get(k); fails.set(k, { n: (f && now - f.at < 9e5 ? f.n : 0) + 1, at: now }); } need(false, 'The username or password is not right.', 401); }
    fails.delete(keys[0][0]); fails.delete(`c|${name.toLowerCase()}`);
    const r = await tx(async t => { const r = await devices.enter(t, req, res, u.id, u.password_hash, body); if (r?.gone) await log(t, u, 'Device signed out', u.username, null, { device: r.gone.kind ?? 'Device' }); return r; });
    need(r, 'The username or password is not right.', 401);
    passed9.delete(mine9); if (r.full) { if (passed9.size > 5000) passed9.clear(); passed9.set(mine9, now + 3e5); }
    if (r.full) return send(409, { error: 'You are signed in on too many devices.', ...r.full });
    r.set();
    return {};
  });
  on('POST', 'logout', '', async ({ res, token }) => { await q('DELETE FROM sessions WHERE token_hash=$1', [sha(token)]); res.setHeader('Set-Cookie', 'fm=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return {}; });
  on('POST', 'password', '', async ({ req, res, user, body }) => {
    need(await verify(String(body.old ?? ''), user.password_hash), 'Your current password is not right.');
    need(body.old !== body.password, 'Choose a password that is different from the current one.');
    const h = await hash(pass(body.password));
    // All other devices are signed out. This one goes on with a new key.
    const set = await tx(async t => {
      await t('UPDATE users SET password_hash=$1,must_change_password=false WHERE id=$2', [h, user.id]);
      const [d] = await t('DELETE FROM sessions WHERE user_id=$1 AND id=$2 RETURNING kind,made_at', [user.id, user.device.id]);
      await t('DELETE FROM sessions WHERE user_id=$1', [user.id]);
      return devices.start(t, req, res, user.id, { kind: d?.kind, made: d?.made_at });
    });
    set();
    return {};
  });

  // 'open' = signed-in people, and everyone while the public map is on.
  const ready = new Map(); let plain9 = null, wrote = 0, bits9 = null; const now8 = () => `${rev} ${wrote} ${new Date().toDateString()}`;
  // The land of the map in use. It is found once for every drawing and then kept.
  const coastNow = async (id, shapes, background) => { const c = await setting('coast'); if (c?.v === id) return c.d; let d = null; try { d = coastOf(shapes.map(s => s.p), background.lines); } catch (e) { console.error('  Coast: ' + e.message); } await q("INSERT INTO settings VALUES('coast',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [JSON.stringify({ v: id, d })]); return d; };
  const mapFor = async user => {
    const pub = !user, ed = can(user, 'edit', 'any');
    // V: null when the person has every island, otherwise the islands they see. H: the ones where they have a right. The others are as for the public.
    const [m] = await q('SELECT id,background FROM map_versions WHERE is_current'), pm = (await setting('public_marks')) === true, V = await sight(q, user), H = i => home(user, i ?? 1), E = i => can(user, 'edit', i ?? 1), SEEN = V === null ? '' : ` AND ${V === false ? SHOWN : isleSql(V, 'a.location_id')}`;
    const marks = user || pm ? ',a.mark st' : '', bare = s => { if (user && user.isles && !H(s.i) && !pm) delete s.st; if (ed && !E(s.i)) { delete s.u; delete s.d; } };
    const shapes = await q(`SELECT a.id,a.name_en en,a.name_dv dv,a.plot_number n,a.is_address h,a.category_id c,a.place_id g,CASE WHEN a.also<>'{}' THEN a.also END o${marks},a.location_id i,a.drawing_id w${ed ? ',a.unverified u,CASE WHEN a.door_x IS NOT NULL THEN json_build_array(a.door_x,a.door_y) END d' : ''},s.points p
      FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=$1${SEEN} ORDER BY a.id`, [m.id]); for (const s of shapes) { bare(s); if (s.i === 1) delete s.i; if (!s.w) delete s.w; }
    const places = await q(`SELECT id,name_en en,name_dv dv,plot_number n,category_id c,CASE WHEN also<>'{}' THEN also END o${marks},nullif(location_id,1) i${ed ? ',CASE WHEN door_x IS NOT NULL THEN json_build_array(door_x,door_y) END d' : ''} FROM addresses a WHERE is_place AND EXISTS(SELECT 1 FROM addresses b JOIN plot_shapes s ON s.address_id=b.id AND s.map_version_id=$1 WHERE b.place_id=a.id)${SEEN}`, [m.id]); places.forEach(bare);
    const all = V === null || V, more = await others(q, all), land = await islandsOf(q, all);
    const o = { background: Array.isArray(m.background) ? m.background : { lines: [...m.background.lines, ...more.lines], texts: [...m.background.texts, ...more.texts] }, ground: more.ground, ...(more.shores.length && { shores: more.shores }), ...land, coast: await coastNow(m.id, shapes.filter(s => !s.w), m.background), colors: colorsOf(await setting('map_colors')), shapes, places, categories: await q('SELECT id,name,color,icon FROM categories ORDER BY position,id'), biz: await onMap(q, user), icons: await iconsNow(q, can(user, 'edit', 'any') || can(user, 'settings')), roads: await q(`SELECT id,name_en en,name_dv dv,spots s,nullif(location_id,1) i FROM roads a WHERE true${SEEN} ORDER BY id`), ...Object.assign({}, ...await host.ask('map', { user })) }; if (pub && o.lines?.length) { const hid = await hiddenAt(q); if (hid) o.lines = o.lines.filter(l => !l.p.some(hid)); } if (o.lines?.length || user) o.unit = await scale(); o.place = await setting('place') ?? null; o.closed = await closedNow(q, all); o.driven = await drivenOn(q, all, can(user, 'map')); const W9 = await widthsOn(q, all); if (W9.length) o.widths = W9; o.speed = await setting('drive_speed');
    if (user) { const g = await setting('google'); Object.assign(o, { google: !!g?.key, strength: (await setting('layer'))?.strength ?? 35 }); if (can(user, 'settings') && (await setting('details_on')) === true) o.extra = await detailsOf(q); const Z = await seesLoose(user); if (Z !== false) { o.loose = await q(`SELECT a.id,a.name_en en,a.name_dv dv,a.plot_number n,a.category_id c,nullif(a.location_id,1) i FROM addresses a WHERE a.place_id IS NULL AND (a.name_en IS NOT NULL OR a.name_dv IS NOT NULL OR ${host.holds('a')}) AND ${inIsles(Z, 'a.location_id')} AND NOT ${PLACED}`); } }
    if (V !== null) o.roads = o.roads.filter(r => H(r.i) || !/council/i.test(r.en ?? '')); // a word that people who are not signed in never see
    return o;
  };
  // The answer is made once and kept, for each person by themselves, until somebody saves something. Its mark says what is in it: a phone that has the same one does not get it again.
  const mapKey = user => user ? JSON.stringify([user.id, [...user.grants].map(([r, s]) => [r, s && [...s]]), user.isles && [...user.isles]]) : '';
  const fresh = r => r?.at === now8();
  const mapOf = async user => {
    const k = mapKey(user), had = ready.get(k); if (fresh(had)) { ready.delete(k); ready.set(k, had); return had.p; }
    const r = { at: now8() }; r.p = (async () => { const m = await mapFor(user), cut = user ? null : pieces(m), b = Buffer.from(pack(cut?.first ?? m)); if (cut) bits9 = cut.parts; return { tag: sha(b).toString('hex').slice(0, 24), gz: await gzip(b, { level: 6 }) }; })(); r.p.then(x => { r.tag = x.tag; }, () => { if (ready.get(k) === r) ready.delete(k); });
    ready.delete(k); ready.set(k, r); while (ready.size > 16) ready.delete(ready.keys().next().value); return r.p;
  };
  // Known without any work, or nothing.
  const mapTag = user => { const r = ready.get(mapKey(user)); return fresh(r) ? r.tag : undefined; };
  on('GET', 'map', 'open', async ({ req, res, url, user, send }) => {
    if (!user) calm(req, 300); if (!url.searchParams.has('p')) { if (user) return mapFor(user); if (!req.headers['x-app']) { stats.bits({ stop: 1 }); need(false, 'The map is not a file.', 404); } if (!fresh(plain9)) plain9 = { at: now8(), gz: await gzip(JSON.stringify(pieces(await mapFor(null)).first)) }; return send(200, null, plain9.gz); }
    const { tag, gz } = await mapOf(user), H = { 'Cache-Control': 'no-store', 'X-Map': tag }; if (url.searchParams.get('have') === tag) { res.writeHead(204, H); res.end(); return res; }
    const small = /\bgzip\b/.test(req.headers['accept-encoding'] ?? ''); res.writeHead(200, { ...H, 'Content-Type': 'application/octet-stream', Vary: 'Accept-Encoding', ...(small && { 'Content-Encoding': 'gzip' }) }); res.end(small ? gz : zlib.gunzipSync(gz)); return res;
  });
  // The exact lines of the part that someone looks at. One place on the internet gets half of the map as fast as it asks, then one new piece every ten seconds, and that adds up again while nobody asks. Enough for everybody who looks, also when many phones share one address, not for a program that takes everything.
  const took = new Map(); let took9 = '';
  on('GET', 'map/bits', 'open', async ({ req, res, url }) => {
    calm(req, 300); const day = new Date().toDateString(); if (took9 !== day) { took.clear(); took9 = day; } if (!bits9) await mapOf(null); const all = bits9, ip = ipOf(req), now = Date.now(), most = Math.max(40, all.size / 2), t = took.get(ip) ?? took.set(ip, { had: new Set(), left: most, at: now }).get(ip), L = []; let later = 0, sent = 0; t.left = Math.min(most, t.left + (now - t.at) / 10e3); t.at = now;
    for (const id of new Set((url.searchParams.get('n') ?? '').split(',').slice(0, 40))) { const b = all.get(id); if (!b) continue; if (!t.had.has(id)) { if (t.left < 1) { later++; continue; } t.left--; t.had.add(id); } sent++; const h = Buffer.alloc(14); h.write(id, 0, 'latin1'); h.writeUInt32LE(b.length, 10); L.push(h, b); }
    const b = Buffer.concat(L), small = /\bgzip\b/.test(req.headers['accept-encoding'] ?? ''), o = small ? await gzip(b, { level: 2 }) : b; res.writeHead(200, { 'Cache-Control': 'no-store', 'Content-Type': 'application/octet-stream', 'X-Later': String(later), Vary: 'Accept-Encoding', ...(small && { 'Content-Encoding': 'gzip' }) }); res.end(o); stats.bits({ n: sent, b: o.length, slow: later && now - (t.told ?? 0) > 6e5 ? (t.told = now, 1) : 0 }); return res;
  });
  // Houses without a place on the map are only for people a module lets see them.
  // null: on every island, a list: on those islands, false: nowhere. A module answers with true, or with the list from where().
  const seesLoose = async user => { if (!user) return false; const L = await host.ask('loose', user); if (L.some(x => x === true || x === 'all')) return null; const S = new Set(L.filter(Array.isArray).flat()); return S.size ? [...S] : false; }, looseOn = (Z, i) => Z === null || Z !== false && Z.includes(i);
  // Which right opens which box, and the boxes that a person may see on an island.
  const BOX = { owner: 'owner', contact: 'contacts', other: 'details' }, boxes = (user, i) => Object.keys(BOX).filter(k => can(user, BOX[k], i));
  const loadDetails = (id, K) => q(`SELECT f.id,f.label,f.kind,f.choices,coalesce(d.value,'') value FROM detail_fields f
    LEFT JOIN address_details d ON d.field_id=f.id AND d.address_id=$1 WHERE NOT f.hidden AND f.about=ANY($2) ORDER BY f.position,f.id`, [id, K]);
  // A place that stands by itself, for its window.
  on('GET', 'address/b(\\d{1,9})', 'open', async ({ req, res, user, who, m }) => { if (!user) calm(req, 300); const b = await oneAlone(q, user, Number(m[1])); need(b, 'This place was not found.', 404); await daily.spend({ req, res, who }, 'open', 'b' + b.id); const { i, ...biz } = b; return { id: 'b' + b.id, alone: true, i, biz: [biz] }; });
  on('GET', 'address/(p\\d+)', 'open', async ({ req, res, user: who, who: person, m }) => {
    if (!who) calm(req, 300);
    const [a] = await q(`SELECT id,name_en en,name_dv dv,plot_number n,is_address h,category_id c,is_place pl,place_id g,mark st,location_id i FROM addresses a WHERE id=$1 AND (${homeSql(who, 'a.location_id')} OR ${SHOWN})`, [m[1]]);
    // On an island where they have no right, a person gets the same as someone who did not sign in.
    need(a, 'This address was not found.', 404); const user = home(who, a.i) ? who : null; if (!looseOn(await seesLoose(user), a.i)) need((await q(`SELECT 1 FROM addresses a WHERE id=$1 AND ${PLACED}`, [a.g ?? a.id])).length, 'This address was not found.', 404);
    await daily.spend({ req, res, who: person }, 'open', a.g ?? a.id); if (!user && (await setting('public_marks')) !== true) delete a.st;
    a.biz = a.g ? undefined : await ofHouse(q, user, a.id);
    // While a module looks after contact numbers, the old number is only shown, and only until the module has its own lines.
    const K = boxes(user, a.i); if (K.length) { a.details = await loadDetails(a.id, K); if (host.keeps('contact')) { const old = (await q(`SELECT id FROM detail_fields WHERE ${CONTACT}`)).map(f => f.id); if (K.includes('contact')) a.contact = await houses.contactOf(q, a.id) ?? undefined; a.details = a.details.filter(d => !old.includes(d.id)); } }
    if (can(user, 'edit', a.i) && !a.g) { const [x] = await q('SELECT id,address_id,saved FROM merges WHERE address_id=$1 AND undone_at IS NULL ORDER BY id DESC LIMIT 1', [a.id]); if (x) a.merged = { id: x.id, names: (x.saved.from ?? []).map(f => f.row.name_en || f.row.name_dv) }; a.split = (await q('SELECT 1 FROM block_splits WHERE joined_at IS NULL AND parts @> $1::jsonb LIMIT 1', [JSON.stringify([{ id: a.id }])])).length > 0 || undefined; }
    if (user) Object.assign(a, ...await host.ask('house', { user, id: a.id, island: a.i }));
    a.shop = a.g ? undefined : await shopOf(q, user, a.id, a.i); if (can(user, 'seephotos', a.i) && !a.g) a.photos = await photosOf(q, user, a.id, a.i);
    return a;
  });
  on('PUT', 'address/(p\\d+)', at('edit', ofHouse9), ({ user, m, body }) => tx(async t => {
    const id = m[1];
    const [old] = await t('SELECT name_en,name_dv,plot_number,is_address,category_id,mark,location_id FROM addresses WHERE id=$1 FOR UPDATE', [id]);
    need(old, 'This address was not found.', 404);
    const now = { name_en: str(body.en) || null, name_dv: str(body.dv) || null, plot_number: str(body.n, 20) || null, is_address: body.h !== false, category_id: Number(body.c) || null, mark: 'st' in body ? body.st || null : old.mark }; need(now.mark === null || now.mark in MARKS, 'Choose lived in, under construction, empty plot or green zone.');
    const cats = new Map((await t('SELECT id,name FROM categories')).map(c => [c.id, c.name])); need(!now.category_id || cats.has(now.category_id), 'This category was removed. Choose another.');
    await t('UPDATE addresses SET name_en=$2,name_dv=$3,plot_number=$4,is_address=$5,category_id=$6,mark=$7,unverified=false,updated_at=now() WHERE id=$1', [id, ...Object.values(now)]);
    const before = {}, after = {};
    for (const k in now) if (now[k] !== old[k]) { const w = v => k === 'category_id' ? cats.get(v) ?? null : k === 'mark' ? MARKS[v] ?? null : v; before[k] = w(old[k]); after[k] = w(now[k]); }
    const fields = new Map((await t(`SELECT f.*,d.value FROM detail_fields f LEFT JOIN address_details d ON d.field_id=f.id AND d.address_id=$1 WHERE NOT f.hidden AND f.about=ANY($2)`, [id, boxes(user, old.location_id)])).map(f => [f.id, f]));
    for (const d of Array.isArray(body.details) ? body.details : []) {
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

  // Two houses with almost the same name. The app only shows them, a person decides.
  on('GET', 'alike', at('edit'), async ({ user }) => { const Z = await seesLoose(user); return (await houses.alike(q)).filter(x => can(user, 'edit', x.a.i) && (looseOn(Z, x.a.i) || x.a.placed && x.b.placed)); });
  on('POST', 'alike/merge', at('edit', c => islesOf([c.body.a, c.body.b])), ({ user, body }) => tx(t => houses.merge(t, user, body)).then(r => { changed(); return r; }));
  on('POST', 'alike/different', at('edit', c => islesOf([c.body.a, c.body.b])), ({ user, body }) => tx(t => houses.different(t, user, body.a, body.b)));
  on('POST', 'alike/undo', at('edit', async c => islesOf((await q('SELECT address_id a FROM merges WHERE id=$1', [Number(c.body.merge) || 0])).map(x => x.a))), ({ user, body }) => tx(t => houses.unmerge(t, user, body.merge)).then(r => { changed(); return r; }));

  on('GET', 'fields', 'fields', () => q('SELECT id,label,kind,choices,about FROM detail_fields WHERE NOT hidden ORDER BY position,id'));
  const field = b => {
    const label = str(b.label, 60); need(label, 'Give the detail a name.');
    need(['text', 'number', 'choice', 'date', 'phone'].includes(b.kind), 'Choose a type.');
    const c = b.kind === 'choice' ? [...new Set((b.choices ?? []).map(x => str(x, 60)).filter(Boolean))] : null;
    need(!c || c.length, 'Write at least one choice.');
    return [label, b.kind, c && JSON.stringify(c), ['owner', 'contact'].includes(b.about) ? b.about : 'other'];
  };
  on('POST', 'fields', 'fields', ({ user, body }) => tx(async t => {
    const f = field(body);
    await t('INSERT INTO detail_fields(label,kind,choices,about,position) SELECT $1,$2,$3,$4,coalesce(max(position),0)+1 FROM detail_fields', f);
    await log(t, user, 'Detail added', f[0]); return {};
  }));
  on('PUT', 'fields/(\\d+)', 'fields', ({ user, m, body }) => tx(async t => {
    if (body.hidden) { const [f] = await t('UPDATE detail_fields SET hidden=true WHERE id=$1 RETURNING label', [m[1]]); need(f, 'Not found.', 404); await log(t, user, 'Detail removed', f.label); return {}; }
    const f = field(body);
    const [o] = await t('SELECT kind,about FROM detail_fields WHERE id=$1', [m[1]]); need(o, 'Not found.', 404); if (!('about' in body)) f[3] = o.about;
    await t('UPDATE detail_fields SET label=$2,kind=$3,choices=$4,about=$5 WHERE id=$1', [m[1], ...f]);
    await log(t, user, 'Detail changed', f[0]); return {};
  }));

  // Every right there is, in groups: the main app first, then the modules.
  // People and groups: groups.js. Nobody can give, or act on an account with, rights that they do not have themselves.
  const robot = createRobot({ on, need, str, tx, log, config, saveConfig, can, hostOf, isHttps, ipOf, dataDir });
  const daily = freeRoutes({ on, need, str, q, tx, log, save, setting, ipOf, isHttps, hash, pass, uname, devices, changed, robot });
  peopleRoutes({ on, need, str, q, tx, log, host, hash, pass, uname, devices, usedBy: daily.usedBy });
  // Old and new values can hold owner details, so only people who may see those get them.
  on('GET', 'history', at('history'), async ({ user }) => {
    // Lines without an island are about the whole app. Only someone with the history of all islands gets those.
    const L = await q(`SELECT h.id::int,h.at,h.action,h.target,h.before,h.after,h.module,h.location_id i,u.username FROM history h LEFT JOIN users u ON u.id=h.user_id WHERE ${inIsles(where(user, 'history'), 'h.location_id')} ORDER BY h.id DESC LIMIT 300`), F = new Map((await q('SELECT label,about FROM detail_fields ORDER BY hidden DESC')).map(f => [f.label, f.about])), CORE = ['name_en', 'name_dv', 'plot_number', 'is_address', 'category_id', 'mark'];
    for (const e of L) if (e.action === 'Address changed') { const K = boxes(user, e.i ?? undefined); if (!K.length) e.before = e.after = null; else if (K.length < 3) for (const o of [e.before, e.after]) for (const k in o) if (!CORE.includes(k) && !K.includes(F.get(k))) delete o[k]; }
    // Details that a module wrote are for people who may open that module.
    for (const e of L) if (e.module) { const m = host.mods.find(x => x.id === e.module); if (!m || !can(user, m.man.see, e.i ?? undefined)) e.before = e.after = null; } for (const e of L) delete e.i; return L;
  });

  // Excel import: read and preview first, save on the second call.
  // With "fill" nothing that is already there changes: only what is still empty gets the new text.
  async function fillPlan(rows, user) {
    const A = new Map((await q(`SELECT a.id,a.name_en en,a.name_dv dv,a.plot_number n,a.category_id c,a.place_id g,${PLACED} placed FROM addresses a WHERE ${inIsles(where(user, 'import'), 'a.location_id')}`)).map(a => [a.id, a])), D = new Map(); for (const d of await q("SELECT address_id a,field_id f FROM address_details WHERE value<>''")) D.set(d.a + d.f, 1);
    const out = [], differ = [], gone = []; let same = 0; for (const r of rows) {
      const a = r.id && A.get(r.id); if (!a || !a.placed) { gone.push(r); continue; } if (a.g) { same++; continue; }
      // Another name stands there already, so the other language of this one would be wrong too.
      const off = (x, y) => x && y && norm(x) !== norm(y) && far(norm(x), norm(y)) > 2; if (off(a.en, r.en) || off(a.dv, r.dv) && !(a.en && r.en)) { differ.push({ id: a.id, now: a.en || a.dv, file: r.en || r.dv }); continue; }
      const o = { row: r.row, id: a.id, now: a.en || a.dv || null, ...(r.ask && { ask: 1 }) }; let n = 0; for (const k in r) if (k === 'en' && !a.en || k === 'dv' && !a.dv || k === 'c' && !a.c || k === 'n' && !a.n || /^f\d+$/.test(k) && !D.has(a.id + k.slice(1))) if (r[k]) { o[k] = r[k]; n++; } if (n) out.push(o); else same++;
    } return { rows: out, differ, same, gone: gone.length };
  }
  // The names from the owner's own drawing come with the app. They wait here until someone looks at them and adds them.
  let own = null; on('GET', 'import/names', at('import'), async ({ user }) => { own ??= JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'names.json'), 'utf8')); return { fill: true, unknown: [], ignored: [], ...await fillPlan(own.map((r, i) => ({ row: i + 1, ...r })), user) }; });
  on('POST', 'import/preview', at('import'), async ({ user, url, body }) => {
    const fill = url.searchParams.get('fill') === '1'; let G;
    try { G = await readSheet(body); } catch { need(false, 'This file could not be read. Save it as an Excel workbook (.xlsx).'); }
    need(G.length, 'The first sheet is empty.');
    need(G.length <= 10000, 'Use a file with at most 10,000 rows.');
    const cell = v => str(v instanceof Date ? v.toISOString().slice(0, 10) : v, 1000);
    const alias = { island: 'i', category: 'c', area: 'id', 'plot number': 'n', plot: 'n', 'plot no': 'n', number: 'n', 'english name': 'en', english: 'en', name: 'en', 'dhivehi name': 'dv', dhivehi: 'dv' };
    const fields = await q('SELECT id,label FROM detail_fields WHERE NOT hidden');
    const cols = {};
    G[0].forEach((c, i) => { const h = cell(c).toLowerCase().replace(/\.$/, ''); const f = fields.find(x => x.label.toLowerCase().replace(/\.$/, '') === h); cols[i] = alias[h] ?? (f ? 'f' + f.id : null); });
    need(Object.values(cols).includes('en') || Object.values(cols).includes('dv'), 'The first row needs a column called "English name" or "Dhivehi name".');
    const every = (await q('SELECT id,name_en,name_dv,plot_number,location_id l FROM addresses WHERE place_id IS NULL')).filter(a => can(user, 'import', a.l)), first = every.filter(a => a.l === 1), land = new Map((await q('SELECT id,lower(name) n FROM locations')).filter(l => can(user, 'import', l.id)).map(l => [l.n, l.id])), cats = new Set((await q('SELECT lower(name) n FROM categories')).map(c => c.n));
    const nn = s => (s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
    const rows = [], taken = new Set(), unknown = new Set();
    G.slice(1).forEach((r, i) => {
      const o = { row: i + 2 }; for (const k in cols) if (cols[k]) { const v = cell(r[k]); if (v) o[cols[k]] = v; }
      if (!o.en && !o.dv) return; if (o.id !== undefined && !/^p\d+$/.test(o.id)) delete o.id;
      // The same name can be on two islands. Without a column "Island" a row is for Fonadhoo, and only then for another island.
      const l = land.get((o.i ?? '').toLowerCase()); need(!o.i || l, `Row ${o.row}: the island "${o.i}" was not found.`); delete o.i;
      if (o.c && !cats.has(o.c.toLowerCase())) { unknown.add(o.c); delete o.c; }
      if (o.id && every.some(a => a.id === o.id) && !taken.has(o.id)) { taken.add(o.id); rows.push(o); return; } delete o.id;
      const same = A => A.filter(a => (o.en && nn(a.name_en) === nn(o.en)) || (o.dv && a.name_dv === o.dv)), A = l ? every.filter(a => a.l === l) : first; let c = same(A); if (!c.length && !l) c = same(every);
      if (c.length > 1 && o.n) c = c.filter(a => a.plot_number === o.n);
      if (!c.length && o.n) { c = A.filter(a => a.plot_number === o.n); if (c[0]?.name_en || c[0]?.name_dv) c = []; }
      if (c.length === 1 && !taken.has(c[0].id)) { o.id = c[0].id; taken.add(o.id); }
      rows.push(o);
    });
    need(rows.length, 'No rows with a name were found.'); const list = { unknown: [...unknown], ignored: Object.keys(cols).filter(k => !cols[k]).map(k => cell(G[0][k])).filter(Boolean) };
    if (fill) return { fill, ...list, ...await fillPlan(rows, user) };
    return { rows, ...list };
  }, true);
  on('POST', 'import/save', at('import', c => islesOf((Array.isArray(c.body.rows) ? c.body.rows : []).map(r => r?.id))), ({ user, body }) => tx(async t => {
    const cats = new Map((await t('SELECT id,lower(name) n FROM categories')).map(c => [c.n, c.id]));
    const rows = (Array.isArray(body.rows) ? body.rows : []).filter(r => /^p\d+$/.test(r.id ?? '')); need(rows.length, 'There is nothing to import.');
    need(new Set(rows.map(r => r.id)).size === rows.length, 'Two rows use the same plot.');
    const F = new Map((await t('SELECT id,label,kind,choices FROM detail_fields WHERE NOT hidden')).map(f => [f.id, f]));
    const fill = body.fill !== false, keep = (a, b) => fill ? `coalesce(${a},${b})` : `coalesce(${b},${a})`;
    for (const r of rows) {
      const [u] = await t(`UPDATE addresses SET name_en=${keep('name_en', '$2')},name_dv=${keep('name_dv', '$3')},category_id=${keep('category_id', '$4::int')},plot_number=${keep('plot_number', '$5')},is_address=is_address OR $2::text IS NOT NULL OR $3::text IS NOT NULL,unverified=unverified AND ${fill},updated_at=now() WHERE id=$1 RETURNING id`,
        [r.id, str(r.en) || null, str(r.dv) || null, cats.get(str(r.c, 60).toLowerCase()) ?? null, str(r.n, 20) || null]);
      need(u, `Row ${r.row}: the plot was not found.`);
      for (const k in r) if (/^f\d+$/.test(k) && F.has(+k.slice(1))) {
        const f = F.get(+k.slice(1)), v = str(r[k], 1000); if (!v) continue;
        need(f.kind !== 'number' || Number.isFinite(Number(v)), `Row ${r.row}: ${f.label} must be a number.`);
        need(f.kind !== 'date' || /^\d{4}-\d\d-\d\d$/.test(v), `Row ${r.row}: ${f.label} must be a date.`);
        need(f.kind !== 'choice' || f.choices?.includes(v), `Row ${r.row}: "${v}" is not one of the choices for ${f.label}.`);
        await t('INSERT INTO address_details VALUES($1,$2,$3) ON CONFLICT(address_id,field_id) DO ' + (fill ? "UPDATE SET value=$3 WHERE address_details.value=''" : 'UPDATE SET value=$3'), [r.id, f.id, v]);
      }
    }
    await log(t, user, 'Addresses imported', `${rows.length} rows`); return { saved: rows.length };
  }).then(r => { changed(); return r; }));

  on('GET', 'settings', 'settings', async ({ req }) => ({ version: VERSION, public: (await setting('public')) === true, register: (await accessOf(setting)).who === 'free', canUpdate: !!process.env.FM_CAN_UPDATE, details: (await q('SELECT 1 FROM drawings WHERE details IS NOT NULL LIMIT 1')).length ? (await setting('details_on')) === true : undefined, modules: moduleList(), net: { mode: config.net?.mode ?? 'off', host: config.net?.host ?? '', hasToken: !!config.net?.token, ...tunnel.status() }, here: hostOf(req), failed: updates.failed(), robot: robot.word(), port: config.port, lan: !!config.lan, addresses: lanAddresses(), database: (await q('SHOW server_version'))[0].server_version, counts: [['Addresses', (await q('SELECT count(*)::int n FROM addresses WHERE is_address'))[0].n], ...(await host.ask('counts')).flat()] }));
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
    need(RIGHTS.filter(r => !host.offRights().has(r)).every(r => can(user, r)), 'Only a person with all rights can move the app.', 403); need(!config.moved, 'The app has already moved.', 409); need(await verify(String(body.password ?? ''), user.password_hash), 'Your password is not right.');
    const st = tunnel.status(), far = config.net?.mode === 'token' && st.state === 'on' ? config.net.host : null, near = config.lan ? lanAddresses()[0] : null; need(far || near, 'The new server cannot reach this computer. Turn on "Same Wi-Fi" in Settings first.');
    await tx(t => log(t, user, 'Command made for moving to another server', null)); return { url: `${far ? `https://${far}` : `http://${near}:${config.port}`}/m/${move.code()}`, open: !far };
  });
  mapRoutes({ on, need, str, q, tx, log, dataDir, changed, host });
  placeRoutes({ on, need, str, q, tx, log, changed, host, islesOf });
  photoRoutes({ on, need, str, q, tx, log, dataDir, islesOf });
  fixRoutes({ on, need, str, q, tx, log, changed, setting, ipOf, dataDir, calm, host, islesOf, spend: daily.spend, robot });
  islandRoutes({ on, need, str, q, tx, log, changed, dataDir, host }); ganRoutes({ on, need, q, tx, log, setting }); nameRoutes({ on, need, str, q, tx, log, changed });
  businessRoutes({ on, need, str, q, tx, log, changed, host, islesOf, hours: hoursOf(need, str) });
  landRoutes({ on, need, str, q, tx, log, changed, host, islesOf }); editRoutes({ on, need, q, tx, log, changed, host });
  // Modules: which are here, and switching one off. Its data stays, and it is back when it is switched on.
  const moduleList = () => [...host.mods.map(m => ({ id: m.id, name: m.man.name, icon: m.man.icon, about: m.man.about, version: m.man.version, kit: m.man.kit, on: host.isOn(m) })), ...host.broken.map(b => ({ id: b.id, name: b.name, version: b.version, icon: 'warn', on: false, problem: b.why }))];
  on('PUT', 'modules/([a-z0-9-]{2,31})', 'settings', ({ user, m, body }) => tx(async t => {
    const x = host.mods.find(x => x.id === m[1]); need(x, 'Not found.', 404); const L = new Set(await setting('modules_off') ?? []); body.on ? L.delete(x.id) : L.add(x.id); await save(t, 'modules_off', [...L]); await log(t, user, body.on ? 'Module switched on' : 'Module switched off', x.man.name); return L;
  }).then(L => { host.setOff(L); changed(); return {}; }));
  // The files that a phone keeps for work without internet.
  on('GET', 'shell', null, async ({ user }) => ({ build: BUILD, files: user && !user.must_change_password ? mine(user).flatMap(m => m.files) : [], ...(user && !user.must_change_password && { modules: mine(user), location: location.name }) }));
  const updates = updateRoutes({ on, need, str, q, tx, log, dataDir, config, saveConfig, onStop, host, version: VERSION, isLocal, check: (u, p) => verify(p, u.password_hash) });
  const stats = statsRoutes({ dataDir, on, need, q, tx, log, save, setting, calm, ipOf, isHttps, version: VERSION, cuts: async () => { if (await setting('public') !== true || !(await q('SELECT 1 FROM map_versions WHERE is_current'))[0]) return null; if (!bits9) await mapOf(null); return { n: bits9.size, b: [...bits9.values()].reduce((s, b) => s + b.length, 0), first: (await mapOf(null)).gz.length }; } });
  const fit = host.fit = fitRoutes({ on, need, q, tx, log, changed, setting, host }), learn = learnRoutes({ on, need, q, tx, log, changed, setting, host, rev: () => rev }); stepRoutes({ on, need, q, tx, log, changed, learn, fit }); versionRoutes({ on, need, q, tx, log, changed, learn, unit: async () => { const p = await setting('place'); return okPlace(p) ? metresPerUnit(p) : .45; } });
  logoRoutes({ on, need, q }); iconRoutes({ on, need, str, tx, log, save, changed }); colorRoutes({ on, need, tx, log, save, setting, changed, islesOf }); menuRoutes({ on, need, tx, log, save }); blockRoutes({ on, need, q, tx, log }); driveRoutes({ version: VERSION, on, need, q, tx, log, changed, learn: { ...learn, after: async track => { await fit.after(track); return learn.after(); }, self: () => learn.self() + fit.self() } }); rideRoutes({ robot, on, need, str, q, tx, log, save, setting, calm, ipOf, changed });
  svgRoutes({ dataDir, colors: async () => colorsOf(await setting('map_colors')), on, need, q, tx, log, host, location: async () => (await q('SELECT name FROM locations ORDER BY position LIMIT 1'))[0]?.name ?? 'Island', coastNow });
  const share = shareRoutes({ q, setting, revision: Object.assign(() => rev, { start: Date.now() }) });

  const seo = seoRoutes({ on, need, q, tx, log, save, setting, changed, revision: () => rev, config, hostOf, isHttps, calm });

  // Sign-in page: title, note and logo. Everybody sees these before signing in.
  const logo = path.join(dataDir, 'logo.png');
  // What chat apps show when someone shares the address of the app (2.18.0): title, text and picture. A link to one house or shop has its own, see share.js.
  const linkPic = path.join(dataDir, 'link.jpg'), LINK = { title: 'LaamuMaps', text: 'Find any house in Laamu by its English or Dhivehi name.' }, linkNow = async () => { const v = await setting('link') ?? {}; return { title: v.title || LINK.title, text: v.text || LINK.text, pic: v.pic && fs.existsSync(linkPic) ? v.pic : null }; };
  on('GET', 'link', 'settings', async () => ({ ...await linkNow(), first: LINK, host: config.net?.mode !== 'off' && config.net?.host || null }));
  on('PUT', 'link', 'settings', ({ user, body }) => tx(async t => {
    const line = (x, n) => str(x, n).replace(/\s+/g, ' ').trim(), old = await linkNow(), own = (k, n) => { const x = line(body[k], n); return x === LINK[k] ? '' : x; }, v = { title: own('title', 70), text: own('text', 200), pic: old.pic };
    if (body.pic === null) v.pic = null; else if (body.pic) { const b = Buffer.from(String(body.pic), 'base64'); need(b.length > 500 && b.length < 1e6 && b[0] === 255 && b[1] === 216 && b[2] === 255 && b.at(-2) === 255 && b.at(-1) === 217, 'This picture could not be used. Choose a JPG or PNG file.'); fs.writeFileSync(linkPic + '.new', b); fs.renameSync(linkPic + '.new', linkPic); v.pic = sha(b).toString('hex').slice(0, 10); }
    await save(t, 'link', v); await log(t, user, 'Link picture and text changed', v.title || LINK.title); return linkNow();
  }));
  on('PUT', 'signin', 'settings', ({ user, body }) => tx(async t => {
    const old = await setting('signin') ?? {}, v = { title: str(body.title, 60) || 'LaamuMaps', note: str(body.note, 200), logo: old.logo ?? null };
    if (body.logo === null) v.logo = null; else if (body.logo) { const b = Buffer.from(String(body.logo), 'base64'); need(b.length < 1.5e6 && b.length > 60 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), 'This picture could not be used. Choose a PNG or JPG file.'); fs.writeFileSync(logo + '.new', b); fs.renameSync(logo + '.new', logo); v.logo = sha(b).toString('hex').slice(0, 10); }
    await save(t, 'signin', v); await log(t, user, 'Sign-in page changed', v.title); return v;
  }));
  on('GET', 'logo', null, async ({ res }) => { need(fs.existsSync(logo) && (await setting('signin'))?.logo, 'Not found.', 404); res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' }); fs.createReadStream(logo).pipe(res); return res; });
  // The watermark over the map, for people who are not signed in (public/mark.js). Everybody who sees the map gets it.
  const markPic = path.join(dataDir, 'mark.png'), MARK = { on: true, kind: 'text', text: 'LaamuMaps', a: 6, logo: null }, markNow = async () => { const v = { ...MARK, ...await setting('watermark') }; if (!v.logo || !fs.existsSync(markPic)) { v.logo = null; v.kind = 'text'; } return v; };
  on('GET', 'watermark', 'settings', () => markNow());
  on('PUT', 'watermark', 'settings', ({ user, body }) => tx(async t => {
    const old = await markNow(), v = { on: body.on !== false, kind: body.kind === 'logo' ? 'logo' : 'text', text: str(body.text, 40).replace(/\s+/g, ' ').trim() || old.text, a: Number(body.a), logo: old.logo };
    need(v.kind === 'logo' || str(body.text, 40), 'Write a text first.'); need(Number.isInteger(v.a) && v.a >= 1 && v.a <= 50, 'Choose an opacity from 1 to 50.'); let b = null;
    if (body.logo) { b = Buffer.from(String(body.logo), 'base64'); need(b.length < 1.5e6 && b.length > 60 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), 'This picture could not be used. Choose a PNG or JPG file.'); v.logo = sha(b).toString('hex').slice(0, 10); }
    need(v.kind === 'text' || v.logo, 'Choose a logo first.'); if (b) { fs.writeFileSync(markPic + '.new', b); fs.renameSync(markPic + '.new', markPic); }
    await save(t, 'watermark', v); await log(t, user, 'Watermark changed', !v.on ? 'Off' : v.kind === 'logo' ? 'Logo' : v.text); return v;
  }));
  on('GET', 'watermark/logo', null, async ({ res }) => { need((await markNow()).logo, 'Not found.', 404); res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' }); fs.createReadStream(markPic).pipe(res); return res; });
  const BUTTONS = ['me', 'dir', 'follow', 'way', 'turn', 'layers', 'home'];
  on('GET', 'options', at(['settings', 'map', 'fields']), async ({ user }) => { const g = await setting('google'), all = can(user, 'settings'); return { marks: (await setting('public_marks')) === true, count: await counting(setting), details: all && (await q('SELECT 1 FROM drawings WHERE details IS NOT NULL LIMIT 1')).length ? (await setting('details_on')) === true : undefined, search: (await setting('public_search')) !== false, strength: (await setting('layer'))?.strength ?? 35, google: g?.key ? { set: true, ...(all && { key: g.key }) } : { set: false }, fix: await setting('corrections'), buttons: { ...Object.fromEntries(BUTTONS.map(k => [k, true])), ...await setting('buttons') }, loc: (await setting('need_location')) !== false, unit: await setting('unit'), scale: await scale(), ...Object.assign({}, ...await host.ask('options', { user })) }; });
  on('PUT', 'options', 'settings', ({ user, body }) => tx(async t => {
    if ('search' in body) { await save(t, 'public_search', !!body.search); await log(t, user, body.search ? 'Search needs sign-in' : 'Search opened to everyone', null); }
    if ('loc' in body) { await save(t, 'need_location', !!body.loc); await log(t, user, body.loc ? 'Location needed to use the map' : 'Location no longer needed', null); }
    if ('details' in body) { await save(t, 'details_on', body.details === true); await log(t, user, body.details ? 'Extra details of the drawing switched on' : 'Extra details of the drawing switched off', null); }
    if ('marks' in body) { await save(t, 'public_marks', body.marks === true); await log(t, user, body.marks ? 'House marks opened to everyone' : 'House marks only after sign-in', null); }
    if (body.buttons) { const v = Object.fromEntries(BUTTONS.map(k => [k, body.buttons[k] !== false])); await save(t, 'buttons', v); await log(t, user, 'Buttons on the public map changed', null, null, v); }
    if (body.fix) { const v = { on: body.fix.on === true, public: body.fix.public === true }; await save(t, 'corrections', v); await log(t, user, v.on ? v.public ? 'Corrections opened to everyone' : 'Corrections turned on' : 'Corrections turned off', null); }
    if ('strength' in body) { const n = Math.round(Number(body.strength)); need(n >= 5 && n <= 100, 'Choose a strength from 5 to 100.'); await save(t, 'layer', { strength: n }); await log(t, user, 'Google strength changed', `${n}%`); }
    if ('google' in body) { const k = str(body.google, 100); need(!k || /^[\w-]{20,100}$/.test(k), 'This does not look like a Google Maps key. Copy it again.'); await save(t, 'google', { key: k }); await log(t, user, k ? 'Google Maps key saved' : 'Google Maps key removed', null); }
    await host.ask('saveOptions', { t, user, body });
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

  const small9 = new Map(), OWN9 = /^\/api\/(logout|password|prefs|limits|devices(\/out)?)$/, isFree = u => !!u?.free && !u.must_change_password;
  const handler = async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('X-Robots-Tag', 'noindex');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self'; frame-src 'self'; manifest-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
    const url = new URL(req.url, 'http://x'); stats.hit(req, res, url.pathname);
    const send = async (s, o, gz) => {
      const small = /\bgzip\b/.test(req.headers['accept-encoding'] ?? ''), H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Accept-Encoding' };
      let b = gz ?? Buffer.from(JSON.stringify(o)), z = !!gz; if (gz && !small) { b = zlib.gunzipSync(gz); z = false; } else if (!gz && small && b.length > 2000) { b = await gzip(b); z = true; }
      res.writeHead(s, z ? { ...H, 'Content-Encoding': 'gzip' } : H); res.end(b); return res;
    };
    try {
      if (url.pathname.startsWith('/api/')) {
        res.setHeader('X-Build', BUILD);
        // Only answer to this computer's own names, so other websites cannot reach the app through a visitor's browser.
        const name = hostOf(req), out = [config.net?.host, tunnel.status().host].filter(Boolean);
        need(['localhost', '127.0.0.1', os.hostname().toLowerCase(), ...(config.lan ? lanAddresses() : []), ...out].includes(name), 'This web address is not set up yet. Open the app on the server computer and add it in Settings, under Internet access.', 403);
        need(!out.includes(name) || isHttps(req), 'Open this address with https:// so that passwords are protected.', 403);
        if (req.method !== 'GET') need(req.headers['x-app'] === '1' && (!req.headers.origin || req.headers.origin === `${isHttps(req) ? 'https' : 'http'}://${req.headers.host}`), 'Refused.', 403);
        const { token, user: known } = await userOf(req); if (known) await devices.stay(req, res, token, known.device, url.searchParams.get('t') === '1');
        // A free account is a visitor in every request, except for its own password, devices and settings. free: it may use the map, also when visitors may not.
        const account = isFree(known) ? known : null, free = !!account && freeOk(account, await accessOf(setting)), who = account && !free ? null : known;
        for (const r of routes) {
          const m = r.method === req.method && r.re.exec(url.pathname); if (!m) continue; if (r.mod && !host.isOn(r.mod)) need(false, 'This part of the app is switched off.', 404);
          const user = account && !(r.right === '' && OWN9.test(url.pathname)) ? null : known;
          if (r.right === 'open' ? !free && (user || (await setting('public')) !== true) : r.right !== null) {
            need(user || !account, r.right === 'open' ? account?.approved ? 'The map is closed for free accounts now.' : 'Your account waits for approval.' : 'Your account does not have the right to do this.', 403);
            need(user, 'Please sign in.', 401);
            if (user.must_change_password) need(/^\/api\/(password|logout)$/.test(url.pathname), 'Change your password first.', 403);
            if (r.right?.rights) need(r.right.rights.some(x => can(user, x, 'any')), 'Your account does not have the right to do this.', 403);
            else if (r.right && r.right !== 'open') need([r.right].flat().some(x => can(user, x)), 'Your account does not have the right to do this.', 403);
          }
          if (req.method !== 'GET' && move.paused() && !/^\/api\/(login|logout|internet)$/.test(url.pathname)) need(false, move.moved() ? 'The map has moved to a new server. Close this one.' : 'The map is moving to a new server. Try again in a few minutes.', 503);
          let body;
          if (req.method !== 'GET') {
            const max = r.raw === true ? 60e6 : r.raw || (user && !account ? 5e6 : 20000), parts = []; let n = 0;
            for await (const c of req) { n += c.length; need(n <= max, 'This is too large.', 413); parts.push(c); }
            body = Buffer.concat(parts);
            if (!r.raw) { try { body = JSON.parse(body.toString() || '{}'); } catch { need(false, 'Bad request.'); } need(body && typeof body === 'object', 'Bad request.'); }
          }
          // The islands that this request touches. The right has to count on each of them.
          let isles = null; if (r.right?.rights && r.right.find) { isles = [...new Set([await r.right.find({ req, url, user, m, body })].flat().filter(i => i != null).map(Number))]; need(isles.every(i => r.right.rights.some(x => can(user, x, i))), 'Your account does not have the right to do this on this island.', 403); }
          const out2 = await now9.run(isles, () => r.fn({ req, res, url, user, who, account, free, token, m, body, send, isles })); if (user && !account && url.pathname !== '/api/use' && req.method !== 'GET' && url.pathname !== '/api/beat' && !/^\/api\/edit\/\d+\/draft$/.test(url.pathname)) wrote++; return out2 === res ? undefined : await send(200, out2);
        }
        need(false, 'Not found.', 404);
      }
      if (url.pathname.startsWith('/m/')) { calm(req, 60); const far = hostOf(req) === config.net?.host && isHttps(req); if (await move.serve(req, res, url, `${far ? 'https' : 'http'}://${far ? hostOf(req) : req.headers.host}`)) return; }
      need(req.method === 'GET', 'Not found.', 404);
      if (await seo.serve(req, res, url.pathname)) return;
      const og = /^\/og\/([pb]\d+)\.png$/.exec(url.pathname);
      if (og) { calm(req, 300); const b = await share.picture(og[1]); need(b, 'Not found.', 404); res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' }); return res.end(b); }
      if (url.pathname === '/link.jpg') { calm(req, 300); need((await linkNow()).pic, 'Not found.', 404); res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' }); return void fs.createReadStream(linkPic).pipe(res); }
      const one = /^\/h\/([\w-]{1,20})\/?$/.exec(url.pathname);
      if (url.pathname === '/' || url.pathname === '/index.html' || one) {
        // The link preview needs full addresses. Only this server's own names are used.
        const own = [config.net?.host, tunnel.status().host].find(x => x && x === hostOf(req)) ?? config.net?.host, home = own ? `https://${own}` : '';
        if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=2592000');
        const a = one && /^[pb]\d+$/.test(one[1]) ? await share.info(one[1]).catch(() => null) : null, L9 = a ? null : await linkNow(), G9 = one ? null : await seo.open(req), S = { FILES: HEAD.map(f => `<link rel="modulepreload" href="/v/${BUILD}/${f}">`).join(''), NAME: a ? esc(a.title) : G9 ? esc(SEO.title) + ' | LaamuMaps' : 'LaamuMaps', ABOUT: esc(G9 ? SEO.text : a ? a.text : L9.text), ROBOTS: G9 ? 'index,follow,max-image-preview:large' : 'noindex', SEO: G9 ? `<link rel="canonical" href="${G9.home}/">${G9.code ? `<meta name="google-site-verification" content="${esc(G9.code)}">` : ''}<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'LaamuMaps', alternateName: 'Laamu Atoll Map', url: G9.home + '/' })}</script>` : '', READ: G9 ? `<noscript><h1>Laamu Atoll Map</h1><p>${esc(SEO.text)}</p><p><a href="${ATOLL}">Laamu Atoll and its islands</a></p></noscript>` : '', TITLE: esc(a ? a.title : L9.title), TEXT: esc(a ? a.text : L9.text), PLACE: esc(location.name), URL: `${home}${a ? '/h/' + a.id : '/'}`, IMAGE: `${home}${a ? a.image : L9.pic ? '/link.jpg?v=' + L9.pic : '/og.jpg'}`, HOME: home, BUILD };
        if (G9) res.removeHeader('X-Robots-Tag');
        res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-cache' }); return res.end(fs.readFileSync(path.join(PUB, 'index.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => S[k] ?? ''));
      }
      const own2 = /^\/v\/(\w+)\/([\w-]+\.(?:js|css|webp))$/.exec(url.pathname); if (own2) need(own2[1] === BUILD, 'This version is not here any more.', 404);
      // The files of the modules. Nobody gets them without the right to open that module, and nothing between here and the phone keeps them.
      const mf = /^\/v\/(\w+)\/m\/([a-z0-9-]+)\/([\w@.+\/-]+)$/.exec(url.pathname);
      if (mf) {
        need(mf[1] === BUILD, 'This version is not here any more.', 404); const name = `m/${mf[2]}/${mf[3]}`, { user: known } = await userOf(req), account = isFree(known), user = account ? null : known, ok = user ? !user.must_change_password && [...mine(user), ...await leftover(user)].some(x => x.files.includes(name)) : ((await setting('public')) === true || account && freeOk(known, await accessOf(setting))) && (await shown()).some(x => x.files.includes(name)); need(ok, 'Not found.', 404);
        const f = path.join(host.mods.find(x => x.id === mf[2]).dir, 'public', ...mf[3].split('/')); if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=2592000');
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'private, max-age=31536000, immutable', Vary: 'Cookie' }); return void fs.createReadStream(f).pipe(res);
      }
      if (url.pathname === '/sw.js') { res.writeHead(200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store' }); return res.end(fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8').replaceAll('{{BUILD}}', BUILD).replace('{{FILES}}', JSON.stringify(SHELL))); }
      const f = path.join(PUB, own2 ? own2[2] : url.pathname === '/app.js' ? 'old.js' : path.basename(url.pathname));
      need(fs.existsSync(f) && fs.statSync(f).isFile(), 'Not found.', 404);
      if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=2592000');
      // The picture and the icon that stand beside a search result.
      if (['/og.jpg', '/icon.svg', '/icon-192.png', '/icon-512.png'].includes(url.pathname) && await seo.open(req)) res.removeHeader('X-Robots-Tag');
      const H = { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'Cache-Control': own2 ? 'public, max-age=31536000, immutable' : url.pathname === '/app.js' ? 'no-store' : 'no-cache' };
      // The program is a quarter of its size on the way. It is made small once.
      if (own2 && !own2[2].endsWith('.webp') && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) { if (!small9.has(own2[2])) small9.set(own2[2], await gzip(fs.readFileSync(f), { level: 9 })); res.writeHead(200, { ...H, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' }); return void res.end(small9.get(own2[2])); }
      res.writeHead(200, H);
      fs.createReadStream(f).pipe(res);
    } catch (e) {
      if (e.status) return send(e.status, { error: e.message, ...e.more });
      if (e.code === 'EEXIST') return send(409, { error: 'This photo was already sent.' });
      if (e.code === '23505') return send(409, { error: e.constraint?.startsWith('users') ? 'That username is already used.' : e.constraint === 'category_name' ? 'That name is already used.' : host.say(e.constraint ?? '') ?? 'This is already there.' });
      console.error(new Date().toISOString(), req.method, url.pathname, e.code ?? '', e.message);
      if (!res.headersSent) send(500, { error: 'Something went wrong. Please try again.' });
    }
  };
  let server;
  const start = async () => { await readyModules(); await tx(async t => { await settleRights(t); await settleFree(t); }); await new Promise((ok, no) => { server = http.createServer(handler).once('error', no).listen(config.port, config.lan ? '0.0.0.0' : '127.0.0.1', ok); }); host.fit.first(); };
  const stop = async () => { await stats.flush(); await close(); }, close = () => new Promise(r => { if (!server) return r(); server.close(() => r()); server.closeAllConnections(); });
  return { start, stop };
}
