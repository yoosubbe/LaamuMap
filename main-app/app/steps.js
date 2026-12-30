// Steps for each island: Map drawn, Points, Roads, Blocks. A person says how sure each one is. A checked step never changes by itself, it asks.
// Everything the drives changed is in one list for each island, and one can go back to any moment of it.
import { okPlace, fromLl, toLl, metresPerUnit, distance } from './public/geo.js';
import { within } from './public/cut.js';
import { can, at } from './rights.js';
import { placeNow } from './islands.js';
import { better, ROADS } from './drives.js';
import { OPEN } from './public/openmap.js';
export const STEPS = ['drawing', 'points', 'roads', 'blocks'], NAMES = { drawing: 'Map drawn', points: 'Points', roads: 'Roads', blocks: 'Blocks' };
const SAY = { none: 'Not started', work: 'Unsure, work on it', ok: 'Checked' }, r1 = v => Math.round(v * 10) / 10, dayOf = d => new Date(new Date(d).getTime() + 5 * 36e5).toISOString().slice(0, 10);

// What people said about the steps, and what may change by itself.
export async function rulesOf(t) {
  const S = new Map((await t('SELECT location_id i,step,state FROM island_steps')).map(s => [`${s.i} ${s.step}`, s.state])), L = new Map((await t('SELECT id,auto FROM locations')).map(l => [l.id, l.auto])), D = await t('SELECT id,location_id i,auto FROM drawings');
  const of = new Map(D.map(d => [d.id, d.i])), own = new Map(D.map(d => [d.id, d.auto])), state = (i, step) => S.get(`${i} ${step}`), free = (i, step) => !['ok', 'none'].includes(state(i, step)), on = w => L.get(w ? of.get(w) : 1) ?? (w ? own.get(w) : false);
  const bend = w => { const s = ['drawing', 'points'].map(k => state(of.get(w), k)); return s.includes('none') ? 'no' : s.includes('ok') ? 'ask' : 'free'; }; // the whole drawing, to its points and drives
  return { of, state, bend, may: (w, step) => !!on(w) && free(w ? of.get(w) : 1, step), any: on(0) || D.some(d => on(d.id)), auto: i => L.get(i) ?? D.some(d => d.i === i && d.auto),
    // Roads got their shape from the drives everywhere before there were steps, so they still do until somebody says otherwise.
    road: i => state(i, 'roads') === 'none' ? 'no' : state(i, 'roads') === 'ok' || L.get(i) === false ? 'ask' : 'free' };
}

export function stepRoutes({ on, need, q, tx, log, changed, learn, fit }) {
  const map = at(['map'], c => [c.m[1]]), isle = async (t, id) => { const [l] = await t('SELECT id,name,auto FROM locations WHERE id=$1', [id]); need(l, 'This island was not found.', 404); return l; };
  // All changes that are still there, newest first. Everything of one island, of blocks, parts, whole drawings and roads.
  const LIST = `SELECT * FROM (SELECT 'm'||m.id k,m.id n,coalesce(d.location_id,1) isle,m.at,m.name,m.metres,m.drives,m.auto,CASE WHEN m.fit IS NULL THEN m.houses ELSE (SELECT jsonb_agg(i) FROM jsonb_array_elements(m.fit->'B') b,jsonb_array_elements(b->0) i) END houses,m.shape,m.dx,m.dy,m.drawing_id w,NULL::int road,NULL::jsonb line,u.username "by",m.fit IS NOT NULL bent
      FROM map_moves m LEFT JOIN drawings d ON d.id=m.drawing_id LEFT JOIN users u ON u.id=m.moved_by WHERE m.undone_at IS NULL AND (m.drawing_id IS NOT NULL OR m.houses IS NULL OR m.version=(SELECT id FROM map_versions WHERE is_current))
    UNION ALL SELECT 'r'||c.id,c.id,c.location_id,c.at,c.name,c.metres,c.drives,c.changed_by IS NULL,NULL,NULL,0,0,NULL,c.road_id,c.after,u.username,false FROM road_changes c LEFT JOIN users u ON u.id=c.changed_by WHERE c.undone_at IS NULL) x`, ORDER = ' ORDER BY at DESC,left(k,1) DESC,n DESC';
  const list = (t, id) => t(`${LIST} WHERE isle=$1${ORDER} LIMIT 300`, [id]);
  const wishes = async t => (await t('SELECT id,points,wish,wish_no,drives FROM driven_roads WHERE wish IS NOT NULL')).filter(r => r.wish_no == null || r.wish.n >= r.wish_no + 2);

  on('GET', 'steps', at(['map']), async ({ user }) => {
    const S = await q('SELECT s.location_id i,s.step,s.state,s.at,u.username "by" FROM island_steps s LEFT JOIN users u ON u.id=s.set_by'), Z = await rulesOf(q), N = await q(`SELECT isle i,count(*)::int n,max(at) last FROM (${LIST}) y GROUP BY 1`);
    return { isles: (await q('SELECT id FROM locations ORDER BY position,id')).filter(l => can(user, 'map', l.id)).map(l => ({ id: l.id, auto: Z.auto(l.id), steps: Object.fromEntries(S.filter(s => s.i === l.id).map(({ i, step, ...s }) => [step, s])), changes: N.find(n => n.i === l.id)?.n ?? 0, last: N.find(n => n.i === l.id)?.last ?? null })) };
  });
  // The questions, and how many blocks have enough drives. This looks at all drives, so it comes after the page.
  on('GET', 'steps/asks', at(['map']), async ({ user }) => {
    const X = await learn.state(), Z = await rulesOf(q), P = await placeNow(q), B = {}; for (const [w, b] of X.blocks) { const i = w ? Z.of.get(w) : 1; if (!can(user, 'map', i)) continue; const o = B[i] ??= { all: 0, enough: 0 }; o.all += b.all; o.enough += b.enough; }
    const O = X.asks.filter(a => can(user, 'map', a.isle)).map(({ key, kind, isle, step, checked, title, say, parts, drives, days, rest, now, then, box }) => ({ key, kind, isle, step, checked, title, say, parts, drives, days, rest, now, then, box }));
    if (okPlace(P)) { const u = metresPerUnit(P), m = p => fromLl(P, ...p).map(v => r1(v * u)), I = await ROADS.isles(q), nm = await ROADS.names(q), blocks = X.o.B.flatMap(b => b.S);
      for (const r of await wishes(q)) { const i = I(r.points); if (!can(user, 'map', i) || Z.road(i) === 'no') continue; const a = r.points.map(m), b = r.wish.p.map(m), all = [...a, ...b], bx = [0, 1].map(k => Math.min(...all.map(p => p[k])) - 15).concat([0, 1].map(k => Math.max(...all.map(p => p[k])) + 15)), n = nm(r.points), W = r.wish.dw;
        O.push({ key: `r${r.id}`, kind: 'road', isle: i, step: 'roads', checked: Z.state(i, 'roads') === 'ok', title: n ?? 'A road without a name', say: [r.wish.m >= 1 && `It should be moved up to ${r1(r.wish.m)} m.`, W && `It should be ${Math.abs(W)} m ${W > 0 ? 'wider' : 'smaller'}.`].filter(Boolean).join(' '), drives: r.wish.n, line: true, now: [a], then: [b], near: blocks.filter(s => s.b[0] * u < bx[2] && s.b[2] * u > bx[0] && s.b[1] * u < bx[3] && s.b[3] * u > bx[1]).slice(0, 400).map(s => s.p.map(p => p.map(v => r1(v * u)))), box: bx }); } }
    for (const { w, ...a } of await fit.asks(Z)) { const i = Z.of.get(w); if (can(user, 'map', i)) O.push({ ...a, kind: 'bent', isle: i, step: a.room || Z.state(i, 'points') === 'ok' ? 'points' : 'drawing', checked: !a.room }); }
    return { asks: O, blocks: B };
  });
  // The roads of an island: how much of them was driven. From the open map, which has all roads.
  const cut9 = (() => { let L = null; return () => L ??= OPEN.streets.map(s => { const O = []; let x = 0, y = 0; for (let i = 0; i < s.p.length; i += 2) { x += s.p[i]; y += s.p[i + 1]; O.push([OPEN.from[0] + y / 1e6, OPEN.from[1] + x / 1e6]); } return O; }); })(), kept = new Map();
  async function roadsOf(id) {
    const [{ n, c }] = await q('SELECT coalesce(max(id),0) n,count(*)::int c FROM drives'), k = `${n} ${c}`; if (kept.get(id)?.k === k) return kept.get(id).v; const [l] = await q('SELECT coast FROM locations WHERE id=$1', [id]); if (!l?.coast) return null;
    const box = l.coast.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [99, 199, -99, -199]), kx = 111320 * Math.cos(box[0] * Math.PI / 180), m = p => [(p[1] - box[1]) * kx, (p[0] - box[0]) * 110580], here = p => p[0] > box[0] - 5e-4 && p[0] < box[2] + 5e-4 && p[1] > box[1] - 5e-4 && p[1] < box[3] + 5e-4;
    const every = (P, s) => { const O = []; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.max(1, Math.round(d / s)); if (d > 0) for (let j = 0; j < h; j++) O.push([a[0] + (b[0] - a[0]) * j / h, a[1] + (b[1] - a[1]) * j / h, (b[0] - a[0]) / d, (b[1] - a[1]) / d]); } return O; };
    const G = new Map(), days = new Set(); let drives = 0; for (const d of await q('SELECT track,added_at FROM drives')) { const T = d.track.filter(here); if (T.length < 2) continue; drives++; days.add(dayOf(d.added_at)); for (let i = 1; i < d.track.length; i++) { const a = d.track[i - 1], b = d.track[i]; if (!here(a) || !here(b) || distance(a[0], a[1], b[0], b[1]) > 80) continue; for (const e of every([m(a), m(b)], 6)) { const g = `${Math.floor(e[0] / 20)} ${Math.floor(e[1] / 20)}`; G.has(g) ? G.get(g).push(e) : G.set(g, [e]); } } }
    let all = 0, driven = 0, both = 0; const missing = []; for (const s of cut9()) { if (!within(l.coast, ...s[s.length >> 1])) continue; const E = every(s.map(m), 10); if (E.length < 3) continue; all++; let a = 0, b = 0; for (const e of E) { let f = 0; const x = Math.floor(e[0] / 20), y = Math.floor(e[1] / 20); for (let i = -1; i <= 1 && f < 3; i++) for (let j = -1; j <= 1 && f < 3; j++) for (const o of G.get(`${x + i} ${y + j}`) ?? []) { const c = e[2] * o[2] + e[3] * o[3]; if (Math.abs(c) > .8 && Math.hypot(e[0] - o[0], e[1] - o[1]) < 15) f |= c > 0 ? 1 : 2; } if (f) a++; if (f === 3) b++; } if (a > E.length * .6) driven++; if (b > E.length * .6) both++; else missing.push(s); }
    const v = { all, driven, both, drives, days: days.size, missing }; kept.set(id, { k, v }); return v;
  }
  on('GET', 'steps/(\\d{1,9})', map, async ({ m }) => { const l = await isle(q, m[1]), R = await roadsOf(l.id), P = await placeNow(q); return { roads: R && { ...R, missing: okPlace(P) ? R.missing.map(s => s.map(p => fromLl(P, ...p).map(r1))) : [] } }; });
  on('GET', 'steps/(\\d{1,9})/changes', map, async ({ m }) => {
    const l = await isle(q, m[1]), P = await placeNow(q), G = new Map((await q('SELECT address_id id,points p FROM plot_shapes WHERE map_version_id=(SELECT id FROM map_versions WHERE is_current)')).map(s => [s.id, s.p])), mid = L => { let a = 1e12, b = 1e12, c = -1e12, d = -1e12; for (const p of L) for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return a < 1e11 ? [(a + c) / 2, (b + d) / 2] : null; };
    const D = new Map((await q('SELECT id,q FROM drawings')).map(d => [d.id, d.q])), T = P ? P : { a: 1, b: 0 }, deg = (x, y, w) => { const k = w && D.get(w), v = k ? [k.a * x - k.b * y, k.b * x + k.a * y] : [x, y]; const e = okPlace(P) ? (() => { const o = toLl(P, 0, 0), z = toLl(P, ...v); return [z.lng - o.lng, z.lat - o.lat]; })() : [v[0], -v[1]]; return ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'][(Math.round(Math.atan2(e[1], e[0]) / Math.PI * 4) + 8) % 8]; };
    return (await list(q, l.id)).map(c => ({ key: c.k, at: c.at, name: c.name, metres: r1(c.metres), drives: c.drives, auto: c.auto, by: c.auto ? undefined : c.by, kind: c.road ? 'road' : c.bent ? 'bent' : c.houses ? 'block' : 'shape', way: c.houses && !c.bent ? deg(c.dx, c.dy, c.w) : undefined, houses: c.houses ?? undefined, spot: c.road ? okPlace(P) ? fromLl(P, ...c.line[c.line.length >> 1]).map(r1) : null : c.houses ? mid(c.houses.map(i => G.get(i)).filter(Boolean)) : c.shape ? mid(c.shape.flatMap(s => s.ids).map(i => G.get(i)).filter(Boolean)) : null, line: c.road && okPlace(P) ? c.line.map(p => fromLl(P, ...p).map(r1)) : undefined }));
  });
  on('PUT', 'steps/(\\d{1,9})', map, ({ user, m, body }) => tx(async t => {
    const l = await isle(t, m[1]);
    if (typeof body.auto === 'boolean') { await t('UPDATE locations SET auto=$2 WHERE id=$1', [l.id, body.auto]); await log(t, user, body.auto ? 'The map may adjust by itself' : 'The map asks before it changes', l.name); return {}; }
    need(STEPS.includes(body.step) && SAY[body.state], 'Bad request.'); need(body.state !== 'ok' || l.id === 1 || (await t('SELECT 1 FROM drawings WHERE location_id=$1 LIMIT 1', [l.id])).length, 'There is no drawing of this island yet.'); const [o] = await t('SELECT state FROM island_steps WHERE location_id=$1 AND step=$2', [l.id, body.step]);
    await t('INSERT INTO island_steps(location_id,step,state,set_by) VALUES($1,$2,$3,$4) ON CONFLICT(location_id,step) DO UPDATE SET state=$3,set_by=$4,at=now()', [l.id, body.step, body.state, user.id]); await log(t, user, 'Step of an island', `${l.name}, ${NAMES[body.step]}`, { state: o ? SAY[o.state] : 'Not said' }, { state: SAY[body.state] });
    return { bend: ['drawing', 'points'].includes(body.step) ? (await t('SELECT id FROM drawings WHERE location_id=$1', [l.id])).map(d => d.id) : [] };
  }).then(({ bend }) => { changed(); learn.after(); for (const w of bend ?? []) fit.now(w, null); return {}; }));

  /* ---------- roads ---------- */
  const undoRoad = async (t, user, id) => {
    const [c] = await t('SELECT c.*,r.points FROM road_changes c JOIN driven_roads r ON r.id=c.road_id WHERE c.id=$1 FOR UPDATE OF r', [id]); need(c, 'This change was not found.', 404); need(!c.undone_at, 'This change was already undone.', 409);
    need(!(await t('SELECT 1 FROM road_changes WHERE road_id=$1 AND id>$2 AND undone_at IS NULL LIMIT 1', [c.road_id, id])).length, 'This road changed again after this. Undo the later change first.', 409);
    await t('UPDATE driven_roads SET points=$2,mark=$2,held=true,wish=NULL,wish_no=drives WHERE id=$1', [c.road_id, JSON.stringify(c.before)]); await t('UPDATE road_changes SET undone_at=now() WHERE id=$1', [id]); await log(t, user, 'Change of a road undone', `${c.name ?? 'Road without a name'}, ${r1(c.metres)} m`);
  };
  on('POST', 'steps/answer', at(['map']), async ({ user, body }) => {
    const f = /^f(\d{1,9})$/.exec(String(body.key ?? '')); if (!f) return answer(user, body); const w = Number(f[1]), Z = await rulesOf(q); need(can(user, 'map', Z.of.get(w)), 'Your account does not have the right to do this on this island.', 403); need((await fit.asks(Z)).some(a => a.w === w), 'This question is no longer open. Look at the list again.', 409);
    if (body.yes !== true) { await tx(async t => { await t('SELECT pg_advisory_xact_lock(1916)'); await fit.leave(t, w); }); return {}; } const far = await fit.now(w, user); return { metres: far === null ? 0 : Math.round(far) };
  });
  const answer = (user, body) => tx(async t => {
    const own = i => need(can(user, 'map', i), 'Your account does not have the right to do this on this island.', 403), key = String(body.key ?? ''), r = /^r(\d{1,9})$/.exec(key); if (!r) return learn.answer(t, user, { key, yes: body.yes === true }, a => own(a.isle));
    await t('SELECT pg_advisory_xact_lock(1914)'); const [w] = await t('SELECT id,points,wish,mark FROM driven_roads WHERE id=$1 AND wish IS NOT NULL FOR UPDATE', [r[1]]); need(w, 'This question is no longer open. Look at the list again.', 409); own((await ROADS.isles(t))(w.points));
    if (body.yes !== true) { await t('UPDATE driven_roads SET wish_no=$2 WHERE id=$1', [w.id, w.wish.n]); return {}; }
    await ROADS.set(t, w, w.wish, user); return { metres: w.wish.m };
  }).then(r => { changed(); learn.after(); return r; });
  // One change, or everything back to a moment: all of it or nothing. "keys" is what the page showed, so nobody undoes something they did not see.
  on('POST', 'steps/(\\d{1,9})/back', map, ({ user, m, body }) => tx(async t => {
    await t('SELECT pg_advisory_xact_lock(1914)'); await t('SELECT pg_advisory_xact_lock(1915)'); const l = await isle(t, m[1]), L = await list(t, l.id), K = Array.isArray(body.keys) ? body.keys.map(String) : []; need(K.length > 0 && K.length <= 300, 'Bad request.');
    if (body.one === true) need(K.length === 1 && L.some(c => c.k === K[0]), 'This change was already undone.', 409); else need(K.every((k, i) => L[i]?.k === k), 'Something changed meanwhile. Look at the list again.', 409);
    for (const k of K) if (k[0] === 'r') await undoRoad(t, user, Number(k.slice(1))); else await learn.undo(t, user, Number(k.slice(1))); if (K.length > 1) await log(t, user, 'Went back on the map', `${l.name}, ${K.length} changes`); return { n: K.length };
  }).then(r => { changed(); learn.after(); return r; }));
}
