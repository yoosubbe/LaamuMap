// Requests people send about the map: a wrong name, a house in the wrong place, a door, a closed road. Nothing changes before an editor approves it.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { can, at, homeSql, whereSql } from './rights.js';
import { bareJpeg } from './jpeg.js';
import { real } from './public/corner.js';
import { SHOWN, spotOf, isleSql } from './islands.js';
export const fixFor = async (setting, user) => { const s = await setting('corrections'); return s?.on === true && (!!user || s.public === true); };
const DAY = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10), WHY = ['Road work', 'Water on the road', 'Event', 'Other'];
// Opening hours and doors only belong to places everyone visits, never to homes.
const OPEN = ['gov', 'mosque', 'school', 'health', 'shop', 'ball', 'star', 'food', 'boat', 'pin'], SHOP = ['gov', 'health', 'shop', 'food', 'boat', 'school', 'pin', 'ball', 'star'];
export const closedNow = (q, all = true) => q(`SELECT id,x,y,why,to_char(until,'YYYY-MM-DD') until FROM closed_roads a WHERE ${isleSql(all, 'a.location_id')} AND opened_at IS NULL AND (until IS NULL OR until>=$1::date) ORDER BY id`, [DAY()]);
const boxOf = P => { const X = P.map(p => p[0]), Y = P.map(p => p[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
const gapTo = (P, x, y) => { let d = 1e9, inside = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [x1, y1] = P[j], [x2, y2] = P[i], u = x2 - x1, v = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * u + (y - y1) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(x - x1 - u * t, y - y1 - v * t)); if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) inside = !inside; } return inside ? 0 : d; };
export const hoursOf = (need, str) => (v, w) => { v = str(v, 11); if (!v) return null; if (v === 'closed') return v; need(/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(v) && v.slice(0, 5) !== v.slice(6), `Write both times for ${w}.`); return v; };
export async function shopOf(q, user, a, isle) {
  const [s] = await q('SELECT s.public,s.phone,s.week,s.friday,s.note,c.icon FROM shops s JOIN addresses a ON a.id=s.address_id JOIN categories c ON c.id=a.category_id WHERE s.address_id=$1', [a]); if (!s || !SHOP.includes(s.icon) || !s.public && !can(user, 'edit', isle)) return undefined; delete s.icon; return s;
}
export function fixRoutes({ on, need, str, q, tx, log, changed, setting, ipOf, dataDir, calm, host, islesOf, spend, robot }) {
  const hours = hoursOf(need, str), dir = path.join(dataDir, 'requests'); fs.mkdirSync(dir, { recursive: true });
  const sent = new Map(), slow = ip => { const now = Date.now(); if (sent.size > 20000) sent.clear(); const L = (sent.get(ip) ?? []).filter(t => now - t < 36e5); need(L.length < 30, 'You sent many requests. Try again in an hour.', 429); L.push(now); sent.set(ip, L); };
  // The islands of a request: those of its house and of the plot it goes to, or the one where the road is.
  const ofFix = async id => { const [c] = await q('SELECT address_id a,target_id b,x,y FROM corrections WHERE id=$1', [Number(id) || 0]); return !c ? [] : c.a ? islesOf([c.a, c.b]) : [(await spotOf(q, c.x, c.y)).location]; };
  const keys = new Map(); // lets the sender add photos for some minutes
  const current = t => t('SELECT id FROM map_versions WHERE is_current').then(r => r[0].id), shapes = async (t, a) => (await t('SELECT s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=$2 AND (a.id=$1 OR a.place_id=$1)', [a, await current(t)])).map(r => r.p);
  const point = b => { const x = Number(b.x), y = Number(b.y); need(b.x != null && b.y != null && Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) < 1e5 && Math.abs(y) < 1e5, 'Put the pin on the map first.'); return [x, y]; };
  const named = a => a.name_en || a.name_dv || (a.plot_number ? `Plot ${a.plot_number}` : a.id);
  const date = v => { if (!v) return null; need(/^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(new Date(v)) && v >= DAY() && v < '2100', 'Choose a day that is not in the past.'); return v; };
  const doorOk = async (t, a, x, y) => { const S = await shapes(t, a); need(S.length && Math.min(...S.map(p => gapTo(p, x, y))) < 45, 'The pin is too far from this house.'); };

  on('POST', 'corrections', 'open', async ({ req, user, body }) => {
    const kind = String(body.kind ?? 'name'); need(await fixFor(setting, user) || kind !== 'name' && can(user, 'edit', 'any'), 'Corrections are turned off.', 403); const note = str(body.note, 500) || null; need(['name', 'place', 'door', 'road'].includes(kind), 'Bad request.');
    let isle = null; const v = { address: null, en: null, dv: null, target: null, x: null, y: null, why: null, until: null };
    if (kind !== 'road') {
      const [a] = await q(`SELECT id,name_en,name_dv,place_id,is_place,location_id FROM addresses a WHERE id=$1 AND (${homeSql(user, 'a.location_id')} OR ${SHOWN})`, [str(body.address, 20)]); need(a && !a.place_id, 'This address was not found.', 404); v.address = a.id; isle = a.location_id;
      if (kind === 'name') { const en = str(body.en, 200), dv = str(body.dv, 200); v.en = en && en !== a.name_en ? en : null; v.dv = dv && dv !== a.name_dv ? dv : null; need(v.en || v.dv || note, 'Change a name, or write what is wrong.'); }
      if (kind === 'place') { need(!a.is_place, 'This place is made of several plots. Write what is wrong instead.'); const [b] = await q('SELECT id,place_id,is_place,location_id FROM addresses WHERE id=$1', [str(body.target, 20)]); need(b && !b.place_id && !b.is_place && b.location_id === a.location_id, 'Choose a single plot.'); need(b.id !== a.id, 'The house is already on this plot.'); v.target = b.id; }
      if (kind === 'door') { [v.x, v.y] = point(body); await doorOk(q, a.id, v.x, v.y); }
    } else { [v.x, v.y] = point(body); need(WHY.includes(body.why), 'Choose why the road is closed.'); v.why = body.why; v.until = date(body.until); if (user) isle = (await spotOf(q, v.x, v.y)).location; }
    need(await fixFor(setting, user) || can(user, 'edit', isle), 'Corrections are turned off.', 403);
    const [{ n }] = await q("SELECT count(*)::int n FROM corrections WHERE status='waiting' AND sent_by IS NOT DISTINCT FROM $1", [user?.id ?? null]); need(n < (user ? 100 : 300), 'Many requests are still waiting. Try again later.', 429);
    if (!user) { await robot.check(req, 'fix', body.robot); slow(ipOf(req)); } let r; for (let i = 0; !r && i < 20; i++) [r] = await q('INSERT INTO corrections(kind,address_id,name_en,name_dv,note,target_id,x,y,why,until,sent_by,code) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT(code) DO NOTHING RETURNING id,code', [kind, v.address, v.en, v.dv, note, v.target, v.x, v.y, v.why, v.until, user?.id ?? null, String(crypto.randomInt(100000, 1000000))]);
    const key = crypto.randomBytes(18).toString('base64url'); if (keys.size > 5000) keys.clear(); keys.set(key, { id: r.id, n: 0, till: Date.now() + 15 * 60000 });
    // Editors do not have to approve their own marks.
    if (kind !== 'name' && can(user, 'edit', isle)) { await tx(t => decide(t, user, r.id, true)); changed(); return { code: r.code, key, done: true }; } return { code: r.code, key };
  });
  on('POST', 'corrections/photo', 'open', async ({ req, body }) => {
    const k = keys.get(String(req.headers['x-key'] ?? '')); need(k && k.till > Date.now(), 'The photo came too late. Your request itself was sent.', 403); need(k.n < 2, 'Two photos are enough.'); const b = bareJpeg(body); need(b && b.length < 3e6, 'This photo could not be read. Choose another one.');
    k.n++; const id = crypto.randomUUID(); fs.writeFileSync(path.join(dir, id + '.jpg'), b, { flag: 'wx' }); try { await q('INSERT INTO request_photos(id,correction_id) VALUES($1,$2)', [id, k.id]); } catch (e) { fs.rmSync(path.join(dir, id + '.jpg'), { force: true }); throw e; } return {};
  }, 3.2e6);
  // Only how far it is. What was sent stays private, because someone could guess a number.
  on('GET', 'corrections/no/(\\d{6})', 'open', async ({ req, m }) => { calm(req, 60); const [c] = await q('SELECT status FROM corrections WHERE code=$1', [m[1]]); return { status: c?.status ?? null }; });
  on('GET', 'corrections/photo/([0-9a-f-]{36})', at('requests', async c => ofFix((await q('SELECT correction_id i FROM request_photos WHERE id=$1', [c.m[1]]))[0]?.i)), async ({ m, res }) => { const [p] = await q('SELECT id FROM request_photos WHERE id=$1', [m[1]]), f = p && path.join(dir, p.id + '.jpg'); need(f && fs.existsSync(f), 'The photo was not found.', 404); res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600' }); fs.createReadStream(f).pipe(res); return res; });
  const tidy = async () => { for (const p of await q("DELETE FROM request_photos p USING corrections c WHERE c.id=p.correction_id AND c.decided_at<now()-interval '30 days' RETURNING p.id")) fs.rmSync(path.join(dir, p.id + '.jpg'), { force: true }); };
  on('GET', 'corrections', at('requests'), async ({ user }) => { await tidy(); const L = await q(`SELECT c.id,c.kind,c.code,c.address_id a,c.name_en,c.name_dv,c.note,c.x,c.y,c.why,to_char(c.until,'YYYY-MM-DD') until,c.sent_at at,u.username by,a.name_en en,a.name_dv dv,a.plot_number n,c.target_id t,b.name_en ten,b.name_dv tdv,b.plot_number tn,
    coalesce((SELECT json_agg(p.id ORDER BY p.added_at) FROM request_photos p WHERE p.correction_id=c.id),'[]') photos FROM corrections c LEFT JOIN addresses a ON a.id=c.address_id LEFT JOIN addresses b ON b.id=c.target_id LEFT JOIN users u ON u.id=c.sent_by WHERE c.status='waiting' AND (a.id IS NULL OR ${whereSql(user, 'requests', 'a.location_id')}) ORDER BY c.sent_at LIMIT 300`); if (can(user, 'requests')) return L; const o = []; for (const c of L) if (c.a || can(user, 'requests', (await spotOf(q, c.x, c.y)).location)) o.push(c); return o; });

  // Two houses change places. The land keeps its plot number, everything about the house goes along.
  async function swap(t, user, A, B) {
    host.whole();
    const L = await t('SELECT * FROM addresses WHERE id=ANY($1) ORDER BY id FOR UPDATE', [[A, B]]), a = L.find(x => x.id === A), b = L.find(x => x.id === B); need(a && b && !a.place_id && !b.place_id && !a.is_place && !b.is_place, 'One of these plots now belongs to a joined place. Refuse this request.', 409);
    const put = (id, o) => t('UPDATE addresses SET name_en=$2,name_dv=$3,category_id=$4,is_address=$5,unverified=false,door_x=NULL,door_y=NULL,updated_at=now() WHERE id=$1', [id, o.name_en, o.name_dv, o.category_id, o.is_address]); await put(A, b); await put(B, { ...a, is_address: true });
    await host.tell(t, 'house.swapped', { a: A, b: B, user });
    for (const [tab, cols] of [['address_details', 'field_id,value'], ['shops', 'public,phone,week,friday,note']]) { const R = await t(`DELETE FROM ${tab} WHERE address_id IN ($1,$2) RETURNING *`, [A, B]), C = cols.split(','); for (const r of R) await t(`INSERT INTO ${tab}(address_id,${cols}) VALUES($1,${C.map((_, i) => '$' + (i + 2)).join(',')})`, [r.address_id === A ? B : A, ...C.map(c => r[c])]); }
    { // The pin of a business keeps its place inside the house.
      const size = async id => boxOf((await shapes(t, id)).flat()), P = { [A]: await size(A), [B]: await size(B) }; for (const b of await t('SELECT id,address_id,x,y FROM businesses WHERE address_id IN ($1,$2)', [A, B])) { const to = b.address_id === A ? B : A, f = P[b.address_id], g = P[to], move = (v, i) => v === null ? null : g[i] + (v - f[i]) / (f[i + 2] - f[i] || 1) * (g[i + 2] - g[i]); await t('UPDATE businesses SET address_id=$2,x=$3,y=$4 WHERE id=$1', [b.id, to, move(b.x, 0), move(b.y, 1)]); }
    }
    const live = (await t("SELECT id FROM house_photos WHERE address_id IN ($1,$2) AND status='live'", [A, B])).map(r => r.id); await t("UPDATE house_photos SET status='old' WHERE id=ANY($1)", [live]); await t('UPDATE house_photos SET address_id=CASE address_id WHEN $1 THEN $2 ELSE $1 END WHERE address_id IN ($1,$2)', [A, B]); await t("UPDATE house_photos SET status='live' WHERE id=ANY($1)", [live]);
    await log(t, user, b.name_en || b.name_dv ? 'Two houses changed places' : 'House moved to another plot', named(a), { plot: A }, { plot: B, ...(b.name_en || b.name_dv ? { 'changed with': named(b) } : {}) });
  }
  async function decide(t, user, id, yes) {
    const [c] = await t('SELECT * FROM corrections WHERE id=$1 FOR UPDATE', [id]); need(c && c.status === 'waiting', 'This request was already handled.', 409); const [a] = c.address_id ? await t('SELECT * FROM addresses WHERE id=$1', [c.address_id]) : [];
    await t('UPDATE corrections SET status=$2,decided_by=$3,decided_at=now() WHERE id=$1', [c.id, yes ? 'approved' : 'refused', user.id]); const who = a ? named(a) : c.why;
    if (!yes) return void await log(t, user, c.kind === 'name' ? 'Correction refused' : 'Request refused', who, null, { kind: c.kind });
    if (c.kind === 'name') {
      if (c.name_en || c.name_dv) await t('UPDATE addresses SET name_en=coalesce($2,name_en),name_dv=coalesce($3,name_dv),is_address=true,unverified=false,updated_at=now() WHERE id=$1', [c.address_id, c.name_en, c.name_dv]);
      const before = {}, after = {}; if (c.name_en) { before.name_en = a.name_en; after.name_en = c.name_en; } if (c.name_dv) { before.name_dv = a.name_dv; after.name_dv = c.name_dv; } await log(t, user, 'Correction approved', who, before, after);
    }
    if (c.kind === 'place') { await swap(t, user, c.address_id, c.target_id); await t("UPDATE corrections SET status='refused',decided_by=$3,decided_at=now() WHERE status='waiting' AND kind IN ('place','door') AND (address_id IN ($1,$2) OR target_id IN ($1,$2))", [c.address_id, c.target_id, user.id]); }
    if (c.kind === 'door') { await doorOk(t, c.address_id, c.x, c.y); await t('UPDATE addresses SET door_x=$2,door_y=$3 WHERE id=$1', [c.address_id, c.x, c.y]); await log(t, user, 'Door marked', who); }
    if (c.kind === 'road') { const [{ d }] = await t("SELECT to_char($1::date,'YYYY-MM-DD') d", [c.until]); need(!d || d >= DAY(), 'The last day has passed. Refuse this request.', 409); const at = await spotOf(t, c.x, c.y); await t('INSERT INTO closed_roads(x,y,why,until,closed_by,location_id,drawing_id) VALUES($1,$2,$3,$4,$5,$6,$7)', [c.x, c.y, c.why, c.until, user.id, at.location, at.drawing]); await log(t, user, 'Road closed', c.why, null, { until: d ?? 'not known' }); }
  }
  on('PUT', 'corrections/(\\d+)', at('requests', c => ofFix(c.m[1])), ({ user, m, body }) => tx(t => decide(t, user, m[1], !body.refuse)).then(() => { if (!body.refuse) changed(); return {}; }));
  on('PUT', 'roads/(\\d+)', at(['edit', 'requests'], async c => (await q('SELECT location_id i FROM closed_roads WHERE id=$1', [c.m[1]])).map(r => r.i)), ({ user, m }) => tx(async t => { const [r] = await t('UPDATE closed_roads SET opened_at=now() WHERE id=$1 AND opened_at IS NULL RETURNING why', [m[1]]); need(r, 'This road is already open.', 409); await log(t, user, 'Road opened', r.why); return {}; }).then(r => { changed(); return r; }));
  on('PUT', 'address/(p\\d+)/door', at('edit', c => islesOf([c.m[1]])), ({ user, m, body }) => tx(async t => { const [a] = await t('SELECT * FROM addresses WHERE id=$1', [m[1]]); need(a && !a.place_id, 'This address was not found.', 404); need(body.remove, 'Bad request.'); await t('UPDATE addresses SET door_x=NULL,door_y=NULL WHERE id=$1', [a.id]); await log(t, user, 'Door mark removed', named(a)); return {}; }).then(r => { changed(); return r; }));
  // Where directions should end. For a home only the middle of the right side, for public places the entrance.
  on('GET', 'way/(p\\d+)', 'open', async ({ req, res, user, who, m }) => {
    calm(req, 300); await spend({ req, res, who }, 'way', m[1]); const [a] = await q(`SELECT a.id,a.is_place,a.door_x x,a.door_y y,c.icon FROM addresses a LEFT JOIN categories c ON c.id=a.category_id WHERE a.id=$1 AND (${homeSql(user, 'a.location_id')} OR ${SHOWN})`, [m[1]]); if (a?.x == null) return {}; if (a.is_place || OPEN.includes(a.icon)) return { stop: [a.x, a.y] };
    const [P] = await shapes(q, a.id); if (!P) return {}; const C = real({ p: P }), K = C.length > 2 ? C : P; let best = null; K.forEach((p, i) => { const n = K[(i + 1) % K.length], d = gapTo([p, n], a.x, a.y); if (!best || d < best.d) best = { d, s: [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2] }; }); return { stop: best.s.map(v => Math.round(v * 10) / 10) };
  });
  on('PUT', 'address/(p\\d+)/shop', at('edit', c => islesOf([c.m[1]])), ({ user, m, body }) => tx(async t => {
    const [a] = await t('SELECT a.*,c.icon FROM addresses a LEFT JOIN categories c ON c.id=a.category_id WHERE a.id=$1', [m[1]]); need(a && !a.place_id, 'This address was not found.', 404); need(SHOP.includes(a.icon), 'This is only for shops and services, not for homes. Choose the category first.');
    const v = { public: body.public === true, phone: str(body.phone, 30) || null, week: hours(body.week, 'Saturday to Thursday'), friday: hours(body.friday, 'Friday'), note: str(body.note, 120) || null }; need(!v.phone || /^[+\d][\d\s-]{5,}$/.test(v.phone), 'Write the phone number with digits only.');
    const [o] = await t('SELECT public,phone,week,friday,note FROM shops WHERE address_id=$1', [a.id]); await t('INSERT INTO shops(address_id,public,phone,week,friday,note) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(address_id) DO UPDATE SET public=$2,phone=$3,week=$4,friday=$5,note=$6', [a.id, ...Object.values(v)]); await log(t, user, 'Shop information changed', named(a), o ?? null, v); return {};
  }));
}
