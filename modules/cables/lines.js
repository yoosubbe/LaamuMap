// Underground lines: drawn in the app or taken from the drawing. Their details live here, never in the drawing.
import fs from 'node:fs';
import { can, at } from './kit.js';
export const KINDS = ['electricity', 'fiber', 'water', 'sewerage'];
const NAMES = { electricity: 'Electricity', fiber: 'Fiber', water: 'Water', sewerage: 'Sewerage' };
const SAMPLES = JSON.parse(fs.readFileSync(new URL('samples.json', import.meta.url), 'utf8'));
export const len = P => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; };
const toSeg = (x, y, a, b) => { const u = b[0] - a[0], v = b[1] - a[1], d = u * u + v * v, t = d ? Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / d)) : 0; return Math.hypot(a[0] + u * t - x, a[1] + v * t - y); };
const dots = P => { const L = len(P), n = Math.max(4, Math.min(60, Math.ceil(L / 5))), o = []; let i = 1, at = 0; for (let k = 0; k <= n; k++) { const w = L * k / n; while (i < P.length - 1 && at + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) < w) { at += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); i++; } const s = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) || 1, t = Math.min(1, (w - at) / s); o.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]); } return o; };
const box = P => { const X = P.map(p => p[0]), Y = P.map(p => p[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
const on6 = (D, P) => D.filter(([x, y]) => { for (let i = 1; i < P.length; i++) if (toSeg(x, y, P[i - 1], P[i]) <= 6) return true; return false; }).length / D.length;
const prep = o => ({ ...o, L: len(o.p), b: box(o.p), D: dots(o.p) });
const share = (a, b) => a.b[0] > b.b[2] + 6 || b.b[0] > a.b[2] + 6 || a.b[1] > b.b[3] + 6 || b.b[1] > a.b[3] + 6 ? 0 : a.L <= b.L ? on6(a.D, b.p) : on6(b.D, a.p); // how much of the shorter line lies on the longer one
const same = (a, b) => Math.abs(a.L - b.L) < 1 && on1(a.D, b.p) && on1(b.D, a.p);
const on1 = (D, P) => D.every(([x, y]) => { for (let i = 1; i < P.length; i++) if (toSeg(x, y, P[i - 1], P[i]) <= .8) return true; return false; });
// Finds which line of the new drawing is which line of the app. old: { id, k, n, p, removed }, fresh: { k, n, p }
export function pair(old, fresh) {
  const O = old.map(prep), N = fresh.map((o, i) => ({ ...prep(o), i })), got = new Map(), used = new Map(), key = n => (n ?? '').toLowerCase().replace(/\s+/g, ' ').trim(), take = (n, o) => { got.set(n.i, { id: o.id, how: same(n, o) && !o.removed ? 'same' : 'changed' }); used.set(o.id, n.i); };
  const pairs = []; for (const n of N) for (const o of O) if (n.k === o.k) { const s = share(n, o), nm = key(n.n) && key(n.n) === key(o.n); if (nm || s >= .7) pairs.push({ n, o, s, nm }); }
  // A shared name comes first when it is the only one or lies at the same place, then the place itself.
  const count = (L, x) => L.filter(y => y.k === x.k && key(y.n) === key(x.n)).length, score = q => (q.nm ? (q.s >= .7 ? 4 : count(N, q.n) === 1 && count(O, q.o) === 1 ? 3 : 0) : 0) + (q.s >= .7 ? q.s + Math.min(q.n.L, q.o.L) / Math.max(q.n.L, q.o.L, 1) : 0) - (q.o.removed ? .5 : 0);
  for (const q of pairs.map(q => ({ ...q, v: score(q) })).filter(q => q.v > 1).sort((a, b) => b.v - a.v)) if (!got.has(q.n.i) && !used.has(q.o.id)) take(q.n, q.o);
  // One old line that became several: each part gets the details.
  for (const n of N) if (!got.has(n.i)) { const o = O.filter(o => !o.removed && o.k === n.k && o.L > n.L * 1.05 && share(n, o) >= .7).sort((a, b) => share(n, b) - share(n, a))[0]; got.set(n.i, o ? { from: o.id, how: 'split' } : { how: 'new' }); }
  return { lines: N.map(n => got.get(n.i)), gone: O.filter(o => !used.has(o.id) && !o.removed && o.source === 'svg').map(o => o.id) };
}
const COLS = `id,kind k,name n,points p,depth::float d,size s,material m,year y,condition c,note t,part,side,gap::float gap,house_id house,level_a::float la,level_b::float lb,slope::float sl,source`;
const DASH = { fiber: [9, 6], sewerage: [20, 7] }, COLORS = { electricity: '#d92d20', fiber: '#e07b00', water: '#0b6fd6', sewerage: '#7a4a21' };
// Which island a spot is on. Spots close together are asked once. A line belongs to the island of its middle point.
const isles = (app, t) => { const got = new Map(); return (x, y) => { const k = `${Math.round(x / 20)} ${Math.round(y / 20)}`; if (!got.has(k)) got.set(k, app.islandAt(t, x, y)); return got.get(k); }; }, middle = p => p[p.length >> 1];
export const HOME = 1; // The older drawings are only of this island. The others have drawings of their own.
async function onlyOn(app, t, L, island) { const of = await app.isleFinder(t); return L.filter(l => of(...middle(l.p)).id === island); }
/* ---------- rights by island ---------- */
// The islands of what a request touches, for at(). lines and points are numbers, drawn are the points of lines, spots are places on the map.
const okAt = p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && Math.abs(v) < 1e5), int = L => L.map(Number).filter(Number.isSafeInteger);
export const touched = async (app, { lines = [], points = [], drawn = [], spots = [] }) => {
  const S = spots.filter(okAt); for (const P of drawn) if (Array.isArray(P) && P.length && P.every(okAt)) S.push(middle(P));
  if (int(lines).length) S.push(...(await app.q('SELECT points p FROM net_lines WHERE id=ANY($1)', [int(lines)])).map(l => middle(l.p))); if (int(points).length) S.push(...(await app.q('SELECT x::float x,y::float y FROM cables_points WHERE id=ANY($1)', [int(points)])).map(o => [o.x, o.y]));
  if (!S.length) return []; const of = await app.isleFinder(app.q); return [...new Set(S.map(p => of(...p).id))];
};
// Only the lines (with p) or points (with x and y) on the islands where this person has the right.
export async function onMine(app, t, user, rights, L) { if (rights.some(r => can(user, r)) || !L.length) return L; const of = await app.isleFinder(t); return L.filter(o => { const i = of(...(o.p ? middle(o.p) : [o.x, o.y])).id; return rights.some(r => can(user, r, i)); }); }
// For the map file. island: empty is the first island, a number is that island, 'all' is every line.
export const svgLayers = async (app, q, island, user) => { const A = await onMine(app, q, user, ['seelines'], await q('SELECT kind,name,points p FROM net_lines WHERE NOT removed ORDER BY id')), L = island === 'all' ? A : await onlyOn(app, q, A, island ?? HOME); return KINDS.map(k => ({ name: NAMES[k], ...(typeof island === 'number' && { island }), lines: L.filter(l => l.kind === k).map(l => ({ name: l.name, p: l.p, color: COLORS[k], dash: DASH[k] })) })); };
export const allLines = q => q(`SELECT ${COLS},removed FROM net_lines ORDER BY id`);
export async function previewLines(q, net) {
  const kinds = net.kinds, old = (await allLines(q)).filter(o => kinds.includes(o.k)), m = pair(old, net.lines), by = new Map(old.map(o => [o.id, o])), has = o => o && ['d', 's', 'm', 'y', 'c', 't'].some(k => o[k] != null && o[k] !== '');
  const info = { kinds: kinds.map(k => { const c = { kind: k, total: 0, same: 0, changed: 0, split: 0, new: 0, gone: [], length: 0 }; net.lines.forEach((l, i) => { if (l.k !== k) return; c.total++; c[m.lines[i].how]++; c.length += len(l.p); }); for (const id of m.gone) if (by.get(id).k === k) c.gone.push({ name: by.get(id).n || `Line ${id}`, details: has(by.get(id)) }); return c; }), skipped: net.skipped };
  return { info, view: { fresh: net.lines.map((l, i) => ({ id: 'l' + i, k: l.k, n: l.n, p: l.p, how: m.lines[i].how })), old: old.filter(o => !o.removed).map(o => ({ id: o.id, k: o.k, n: o.n, p: o.p, gone: m.gone.includes(o.id) })) } };
}
const snap = async (app, t) => onlyOn(app, t, await t('SELECT id,name n,points p,source s,removed r FROM net_lines ORDER BY id'), HOME);
export const keepSnapshot = async (app, t) => t('UPDATE map_versions SET net=$1 WHERE is_current', [JSON.stringify(await snap(app, t))]);
// The drawing of an island got another place: the lines and points on it go along, also in the copies kept with older maps.
export async function moveAlong(app, t, { island, on, move }) {
  const at = isles(app, t), r1 = v => Math.round(v * 10) / 10, to = p => move(...p).map(r1);
  // Drawings of two islands can overlap at the edge. The plots have moved already, so the new spot is the one to ask about.
  const mine = async p => on(...p) && (await at(...move(...p))).id === island, change = (l, p) => { if (JSON.stringify(p) === JSON.stringify(l.p)) return 0; l.p = p; l.moved = true; return 1; };
  // When only one block moves, "move" gives every spot that is not on it back as it was. A spot far away tells which of the two it is: an island that slides without turning also has turn 0 and size 1.
  const FAR = -1e7, block = move(FAR, FAR).every(v => v === FAR), step = p => { const [x, y] = move(...p); return x === p[0] && y === p[1] ? p : [r1(x), r1(y)]; };
  const shift = async L => { let n = 0; for (const l of L) if (Array.isArray(l.p) && l.p.length) { if (block) n += change(l, l.p.map(step)); else if (await mine(middle(l.p))) n += change(l, l.p.map(to)); } return n; };
  const L = await t('SELECT id,points p FROM net_lines'); await shift(L); for (const l of L) if (l.moved) await t('UPDATE net_lines SET points=$2 WHERE id=$1', [l.id, JSON.stringify(l.p)]);
  for (const o of await t('SELECT id,x::float x,y::float y FROM cables_points')) if (block ? step([o.x, o.y]).some((v, i) => v !== [o.x, o.y][i]) : await mine([o.x, o.y])) await t('UPDATE cables_points SET x=$2,y=$3 WHERE id=$1', [o.id, ...to([o.x, o.y])]);
  for (const v of await t('SELECT id,net FROM map_versions WHERE net IS NOT NULL')) if (Array.isArray(v.net) && await shift(v.net)) await t('UPDATE map_versions SET net=$2 WHERE id=$1', [v.id, JSON.stringify(v.net.map(({ moved, ...l }) => l))]);
}
// Is there a line that people who are not signed in may see? Not one on an island that is not open yet.
export async function anyOpen(app, q, kinds) { const at = isles(app, q); for (const l of await q("SELECT points p FROM net_lines WHERE NOT removed AND part='main' AND kind=ANY($1) ORDER BY id", [kinds])) if ((await Promise.all(l.p.map(p => at(...p)))).every(i => i.open)) return true; return false; }
export async function saveLines(t, net, user) {
  const old = (await allLines(t)).filter(o => net.kinds.includes(o.k)), m = pair(old, net.lines), by = new Map(old.map(o => [o.id, o]));
  for (const [i, l] of net.lines.entries()) {
    const g = m.lines[i]; if (g.how === 'same' && !l.n) continue;
    // The levels belong to the first and the last point, so a line keeps its direction.
    const was = by.get(g.id ?? g.from)?.p, z = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); if (was && z(l.p[0], was.at(-1)) + z(l.p.at(-1), was[0]) < z(l.p[0], was[0]) + z(l.p.at(-1), was.at(-1))) l.p = [...l.p].reverse();
    if (g.id) await t("UPDATE net_lines SET points=$2,name=coalesce($3,name),source='svg',removed=false,updated_at=now(),updated_by=$4 WHERE id=$1", [g.id, JSON.stringify(l.p), l.n, user.id]);
    else await t(`INSERT INTO net_lines(kind,name,points,source,updated_by${g.from ? ',depth,size,material,year,condition,note,part,side,gap,level_a,level_b,slope' : ''}) ${g.from ? 'SELECT $1,coalesce($2,name),$3::jsonb,\'svg\',$4,depth,size,material,year,condition,note,part,side,gap,NULL,NULL,slope FROM net_lines WHERE id=$5' : "VALUES($1,$2,$3,'svg',$4)"}`, [l.k, l.n, JSON.stringify(l.p), user.id, ...(g.from ? [g.from] : [])]);
  }
  if (m.gone.length) await t('UPDATE net_lines SET removed=true,updated_at=now(),updated_by=$2 WHERE id=ANY($1)', [m.gone, user.id]);
}
export async function restoreLines(t, net) {
  if (!Array.isArray(net)) return; const ids = net.map(o => o.id);
  for (const o of net) await t('UPDATE net_lines SET points=$2,name=$3,removed=$4 WHERE id=$1', [o.id, JSON.stringify(o.p), o.n, !!o.r]);
  await t("UPDATE net_lines SET removed=true WHERE source='svg' AND NOT id=ANY($1)", [ids]);
}
// What a person may get. The public only gets the layers that are switched on, and never a sample.
// Someone who signed in without the right to see lines gets the same as the public.
// Lines to houses, cabinets and DP never go to the public.
export async function linesFor(app, q, setting, user) {
  const L = await q(`SELECT ${COLS} FROM net_lines WHERE NOT removed ORDER BY id`);
  const open = async L => { const S = await setting('public_lines') ?? {}; return L.filter(l => S[l.k] === true && l.part === 'main').map(l => S.details === true ? { id: l.id, k: l.k, n: l.n, p: l.p, d: l.d, s: l.s, m: l.m, y: l.y, c: l.c } : { id: l.id, k: l.k, p: l.p }); };
  if (!can(user, 'seelines', 'any')) return { lines: await open(L) };
  // On some islands: there all lines, on the others only what everyone gets, and nothing of an island that is not open yet.
  if (!can(user, 'seelines')) {
    const of = await app.isleFinder(q), M = [], O = []; for (const l of L) (can(user, 'seelines', of(...middle(l.p)).id) ? M : O).push(l); const { lines, samples } = full(M); if (!can(user, 'seelines', HOME)) samples.length = 0;
    return { lines: [...lines, ...await open(O.filter(l => l.p.every(p => of(...p).open)))], samples: samples.length && (await setting('samples')) === true ? samples : [] };
  }
  const { lines, samples } = full(L); return { lines, samples: (await setting('samples')) === true ? samples : [] };
}
function full(L) {
  const real = new Set(L.map(l => l.k)); return { lines: L.map(({ source, ...l }) => l), samples: SAMPLES.filter(s => !real.has(s.k)).map((s, i) => ({ ...s, id: 's' + i, sample: 1 })) };
}
export function lineRoutes(app) {
  const { on, need, str, q, tx, log, changed } = app;
  const done = p => p.then(r => { changed(); return r; });
  const read = b => {
    const P = b.p; need(Array.isArray(P) && P.length > 1 && P.length <= 4000 && P.every(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && Math.abs(v) < 1e5)), 'Draw at least two points.'); need(len(P) > 1, 'This line is too short.');
    const num = (v, a, z, m) => { if (v == null || v === '') return null; const n = Number(String(v).replace(',', '.')); need(Number.isFinite(n) && n >= a && n <= z, m); return n; };
    need(b.part == null || ['main', 'house'].includes(b.part), 'Choose what this line is.'); need(b.side == null || ['left', 'middle', 'right'].includes(b.side), 'Choose the side of the road.');
    // What an older page does not send stays as it was.
    const more = {}; if (b.part != null) more.part = b.part; if (b.side !== undefined) more.side = b.side; if (b.gap !== undefined) more.gap = num(b.gap, 0, 100, 'Write the distance from the plots in feet, such as 3.'); if (b.la !== undefined) more.la = num(b.la, -100, 100, 'Write the level in metres, such as 1.25.'); if (b.lb !== undefined) more.lb = num(b.lb, -100, 100, 'Write the level in metres, such as 1.25.'); if (b.sl !== undefined) more.sl = num(b.sl, -50, 50, 'Write the slope in percent, such as 1.');
    return { points: JSON.stringify(P.map(p => p.map(v => Math.round(v * 10) / 10))), name: str(b.n, 80) || null, depth: num(b.d, 0, 50, 'Write the depth in feet, such as 2.5.'), size: str(b.s, 60) || null, material: str(b.m, 60) || null, year: num(b.y, 1900, 2100, 'Write the year with four numbers.'), condition: str(b.c, 40) || null, note: str(b.t, 500) || null, ...more };
  };
  const show = o => `${NAMES[o.kind]}, ${o.name || 'line ' + (o.id ?? '')}`.trim();
  on('POST', 'lines', at('lines', c => touched(app, { drawn: [c.body.p] })), ({ user, body }) => done(tx(async t => {
    need(KINDS.includes(body.k), 'Choose what kind of line this is.'); const v = read(body);
    const [r] = await t('INSERT INTO net_lines(kind,points,name,depth,size,material,year,condition,note,part,side,gap,level_a,level_b,slope,updated_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id', [body.k, v.points, v.name, v.depth, v.size, v.material, v.year, v.condition, v.note, v.part ?? 'main', v.side ?? null, v.gap ?? null, v.la ?? null, v.lb ?? null, v.sl ?? null, user.id]); await log(t, user, 'Underground line added', show({ kind: body.k, name: v.name, id: r.id })); return r;
  })));
  on('PUT', 'lines/(\\d+)', at(['lines', 'map', 'cables.all'], c => touched(app, { lines: [c.m[1]], drawn: [c.body.p] })), ({ user, m, body, isles }) => done(tx(async t => {
    const [o] = await t('SELECT * FROM net_lines WHERE id=$1 FOR UPDATE', [m[1]]); need(o, 'This line was not found.', 404);
    if (body.remove) need(can(user, 'lines', isles) || can(user, 'map', isles), 'Your account does not have the right to do this.', 403); if (body.remove || body.back) { await t('UPDATE net_lines SET removed=$2,updated_at=now(),updated_by=$3 WHERE id=$1', [o.id, !!body.remove, user.id]); await log(t, user, body.remove ? 'Underground line removed' : 'Underground line put back', show(o)); return {}; }
    need(can(user, 'lines', isles), 'Your account does not have the right to do this.', 403);
    const own = x => x == null ? null : Number(x); Object.assign(o, { la: o.level_a, lb: o.level_b, sl: o.slope }); const v = { part: o.part, side: o.side, gap: own(o.gap), la: own(o.la), lb: own(o.lb), sl: own(o.sl), ...read(body) }, before = {}, after = {}; for (const k of ['name', 'depth', 'size', 'material', 'year', 'condition', 'note', 'part', 'side', 'gap', 'la', 'lb', 'sl']) { const w = o[k] != null && ['depth', 'gap', 'la', 'lb', 'sl'].includes(k) ? Number(o[k]) : o[k]; if (w !== v[k]) { const f = { la: 'start level', lb: 'end level', sl: 'slope' }[k] ?? k; before[f] = w; after[f] = v[k]; } } if (JSON.stringify(o.points) !== v.points) after.drawing = 'Changed';
    await t('UPDATE net_lines SET points=$2,name=$3,depth=$4,size=$5,material=$6,year=$7,condition=$8,note=$9,part=$10,side=$11,gap=$12,level_a=$13,level_b=$14,slope=$15,updated_at=now(),updated_by=$16 WHERE id=$1', [o.id, v.points, v.name, v.depth, v.size, v.material, v.year, v.condition, v.note, v.part, v.side, v.gap, v.la, v.lb, v.sl, user.id]); if (Object.keys(after).length) await log(t, user, 'Underground line changed', show({ ...o, name: v.name }), before, after); return {};
  })));
  on('GET', 'lines/removed', at('cables.all'), async ({ user }) => onMine(app, q, user, ['cables.all'], await q(`SELECT ${COLS},updated_at at FROM net_lines l WHERE removed AND NOT EXISTS(SELECT 1 FROM cables_files f WHERE f.id=l.file_id AND f.removed_at=l.updated_at) ORDER BY updated_at DESC LIMIT 200`)));
  on('PUT', 'samples', ['map', 'lines'], ({ user, body }) => done(tx(async t => { await t("UPDATE settings SET value=$1 WHERE key='samples'", [JSON.stringify(!!body.on)]); await log(t, user, body.on ? 'Sample lines shown' : 'Sample lines removed', null); return {}; })));
  return read;
}
