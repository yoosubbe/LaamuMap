// Underground lines: drawn in the app or taken from the drawing. Their details live here, never in the drawing.
import fs from 'node:fs';
import { okPlace } from './public/geo.js';
export const KINDS = ['electricity', 'fiber', 'water', 'sewerage'];
const NAMES = { electricity: 'Electricity', fiber: 'Fiber', water: 'Water', sewerage: 'Sewerage' };
const SAMPLES = JSON.parse(fs.readFileSync(new URL('samples.json', import.meta.url), 'utf8'));
const len = P => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; };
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
const COLS = `id,kind k,name n,points p,depth::float d,size s,material m,year y,condition c,note t,source`;
export const allLines = q => q(`SELECT ${COLS},removed FROM net_lines ORDER BY id`);
export async function previewLines(q, net) {
  const kinds = net.kinds, old = (await allLines(q)).filter(o => kinds.includes(o.k)), m = pair(old, net.lines), by = new Map(old.map(o => [o.id, o])), has = o => o && ['d', 's', 'm', 'y', 'c', 't'].some(k => o[k] != null && o[k] !== '');
  return { m, kinds: kinds.map(k => { const c = { kind: k, total: 0, same: 0, changed: 0, split: 0, new: 0, gone: [], length: 0 }; net.lines.forEach((l, i) => { if (l.k !== k) return; c.total++; c[m.lines[i].how]++; c.length += len(l.p); }); for (const id of m.gone) if (by.get(id).k === k) c.gone.push({ name: by.get(id).n || `Line ${id}`, details: has(by.get(id)) }); return c; }), old, skipped: net.skipped };
}
const snap = t => t("SELECT coalesce(json_agg(json_build_object('id',id,'n',name,'p',points,'s',source,'r',removed)),'[]') j FROM net_lines").then(r => r[0].j);
export const keepSnapshot = async t => t('UPDATE map_versions SET net=$1 WHERE is_current', [JSON.stringify(await snap(t))]);
export async function saveLines(t, net, user) {
  const old = (await allLines(t)).filter(o => net.kinds.includes(o.k)), m = pair(old, net.lines);
  for (const [i, l] of net.lines.entries()) {
    const g = m.lines[i]; if (g.how === 'same' && !l.n) continue;
    if (g.id) await t("UPDATE net_lines SET points=$2,name=coalesce($3,name),source='svg',removed=false,updated_at=now(),updated_by=$4 WHERE id=$1", [g.id, JSON.stringify(l.p), l.n, user.id]);
    else await t(`INSERT INTO net_lines(kind,name,points,source,updated_by${g.from ? ',depth,size,material,year,condition,note' : ''}) ${g.from ? 'SELECT $1,coalesce($2,name),$3::jsonb,\'svg\',$4,depth,size,material,year,condition,note FROM net_lines WHERE id=$5' : "VALUES($1,$2,$3,'svg',$4)"}`, [l.k, l.n, JSON.stringify(l.p), user.id, ...(g.from ? [g.from] : [])]);
  }
  if (m.gone.length) await t('UPDATE net_lines SET removed=true,updated_at=now(),updated_by=$2 WHERE id=ANY($1)', [m.gone, user.id]);
}
export async function restoreLines(t, net) {
  if (!Array.isArray(net)) return; const ids = net.map(o => o.id);
  for (const o of net) await t('UPDATE net_lines SET points=$2,name=$3,removed=$4 WHERE id=$1', [o.id, JSON.stringify(o.p), o.n, !!o.r]);
  await t("UPDATE net_lines SET removed=true WHERE source='svg' AND NOT id=ANY($1)", [ids]);
}
// What a person may get. The public only gets the layers that are switched on, and never a sample.
export async function linesFor(q, setting, user) {
  const L = await q(`SELECT ${COLS} FROM net_lines WHERE NOT removed ORDER BY id`);
  if (!user) { const S = await setting('public_lines') ?? {}; return { lines: L.filter(l => S[l.k] === true).map(l => S.details === true ? { id: l.id, k: l.k, n: l.n, p: l.p, d: l.d, s: l.s, m: l.m, y: l.y, c: l.c } : { id: l.id, k: l.k, p: l.p }) }; }
  const real = new Set(L.map(l => l.k)); return { lines: L.map(({ source, ...l }) => l), samples: (await setting('samples')) === true ? SAMPLES.filter(s => !real.has(s.k)).map((s, i) => ({ ...s, id: 's' + i, sample: 1 })) : [] };
}
export function lineRoutes({ on, need, str, q, tx, log, changed, setting }) {
  const done = p => p.then(r => { changed(); return r; });
  const read = b => {
    const P = b.p; need(Array.isArray(P) && P.length > 1 && P.length <= 4000 && P.every(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && Math.abs(v) < 1e5)), 'Draw at least two points.'); need(len(P) > 1, 'This line is too short.');
    const num = (v, a, z, m) => { if (v == null || v === '') return null; const n = Number(String(v).replace(',', '.')); need(Number.isFinite(n) && n >= a && n <= z, m); return n; };
    return { points: JSON.stringify(P.map(p => p.map(v => Math.round(v * 10) / 10))), name: str(b.n, 80) || null, depth: num(b.d, 0, 50, 'Write the depth in metres, such as 0.8.'), size: str(b.s, 60) || null, material: str(b.m, 60) || null, year: num(b.y, 1900, 2100, 'Write the year with four numbers.'), condition: str(b.c, 40) || null, note: str(b.t, 500) || null };
  };
  const show = o => `${NAMES[o.kind]}, ${o.name || 'line ' + (o.id ?? '')}`.trim();
  on('POST', 'lines', 'lines', ({ user, body }) => done(tx(async t => {
    need(KINDS.includes(body.k), 'Choose what kind of line this is.'); const v = read(body);
    const [r] = await t('INSERT INTO net_lines(kind,points,name,depth,size,material,year,condition,note,updated_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id', [body.k, ...Object.values(v), user.id]); await log(t, user, 'Underground line added', show({ kind: body.k, name: v.name, id: r.id })); return r;
  })));
  on('PUT', 'lines/(\\d+)', ['lines', 'map'], ({ user, m, body }) => done(tx(async t => {
    const [o] = await t('SELECT * FROM net_lines WHERE id=$1 FOR UPDATE', [m[1]]); need(o, 'This line was not found.', 404);
    if (body.remove || body.back) { await t('UPDATE net_lines SET removed=$2,updated_at=now(),updated_by=$3 WHERE id=$1', [o.id, !!body.remove, user.id]); await log(t, user, body.remove ? 'Underground line removed' : 'Underground line put back', show(o)); return {}; }
    need(user.rights.includes('lines'), 'Your account does not have the right to do this.', 403);
    const v = read(body), before = {}, after = {}; for (const k of ['name', 'depth', 'size', 'material', 'year', 'condition', 'note']) { const w = o[k] != null && k === 'depth' ? Number(o[k]) : o[k]; if (w !== v[k]) { before[k] = w; after[k] = v[k]; } } if (JSON.stringify(o.points) !== v.points) after.drawing = 'Changed';
    await t('UPDATE net_lines SET points=$2,name=$3,depth=$4,size=$5,material=$6,year=$7,condition=$8,note=$9,updated_at=now(),updated_by=$10 WHERE id=$1', [o.id, ...Object.values(v), user.id]); if (Object.keys(after).length) await log(t, user, 'Underground line changed', show({ ...o, name: v.name }), before, after); return {};
  })));
  on('GET', 'lines/removed', ['lines', 'map'], () => q(`SELECT ${COLS},updated_at at FROM net_lines WHERE removed ORDER BY updated_at DESC LIMIT 200`));
  // Where the drawing lies on the world, and how long one unit of it is.
  on('PUT', 'place', 'map', ({ user, body }) => done(tx(async t => {
    if (body.back) { const [b] = await t("SELECT value FROM settings WHERE key='place_before'"); need(okPlace(b?.value), 'There is no earlier position.'); body.place = b.value; body.how = 'back'; }
    const p = body.place; need(p === null || okPlace(p), 'This position is not complete. Move the map again.');
    const v = p && { a: p.a, b: p.b, tx: p.tx, ty: p.ty }; await t("UPDATE settings SET value=(SELECT value FROM settings WHERE key='place') WHERE key='place_before'"); await t("UPDATE settings SET value=$1 WHERE key='place'", [JSON.stringify(v)]); await log(t, user, !v ? 'Map location removed' : body.how === 'gps' ? 'Map location set with GPS' : body.how === 'back' ? 'Earlier map location put back' : 'Map matched with Google Maps', null); return {};
  })));
  on('PUT', 'unit', 'map', ({ user, body }) => done(tx(async t => { const u = body.unit === null ? null : Number(body.unit); need(u === null || u > .001 && u < 1000, 'Write the distance in metres.'); await t("UPDATE settings SET value=$1 WHERE key='unit'", [JSON.stringify(u)]); await log(t, user, 'Map scale changed', null); return {}; })));
  on('PUT', 'samples', ['map', 'lines'], ({ user, body }) => done(tx(async t => { await t("UPDATE settings SET value=$1 WHERE key='samples'", [JSON.stringify(!!body.on)]); await log(t, user, body.on ? 'Sample lines shown' : 'Sample lines removed', null); return {}; })));
}
