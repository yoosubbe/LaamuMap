// Brings in a cabling file from Illustrator. The server reads it. Here it is laid on the map, by the house names that both have.
import { M, h, icon, api, toast, btn, clean, closePage, mayLeave, metres, lengthOf, norm, show, boxOf, toScreen, kick, view, app } from '../../kit.js';
import { KIND, turn } from './view.js';
import { overlay, stroke, spot, ready } from './show.js';
import { plotAt } from './road.js';
import { kindRow } from './draw.js';
const put = (T, [x, y]) => [T.a * x - T.b * y + T.x, T.b * x + T.a * y + T.y];
// Moves, turns and resizes, never bends: the best position for pairs of [from, to].
function best(P) { const n = P.length, mean = (k, i) => P.reduce((s, p) => s + p[k][i], 0) / n, [a, b, c, d] = [mean(0, 0), mean(0, 1), mean(1, 0), mean(1, 1)]; let p = 0, q = 0, r = 0; for (const [f, t] of P) { const x = f[0] - a, y = f[1] - b, X = t[0] - c, Y = t[1] - d; p += x * X + y * Y; q += x * Y - y * X; r += x * x + y * y; } if (r < 1e-6) return null; const A = p / r, B = q / r; return { a: A, b: B, x: c - A * a + B * b, y: d - B * a - A * b }; }
// The same house name may stand on several islands, so every island is tried by itself. The one with the most names at the right place is it.
export function lay(names) {
  const L = app.islands().map(i => ({ island: i.id, ...layOn(names, M.units.filter(u => (u.i ?? 1) === i.id)) })).filter(f => f.T); return L.sort((a, b) => b.good - a.good)[0] ?? null;
}
function layOn(names, units) {
  const mine = new Map(), theirs = new Map(), add = (m, k, v) => m.set(k, m.has(k) ? null : v); for (const u of units) { if (u.en) add(mine, norm(u.en), [u.cx, u.cy]); if (u.dv) add(mine, norm(u.dv), [u.cx, u.cy]); } for (const [t, x, y] of names) add(theirs, norm(t), [x, y]);
  // Only names that both have exactly once.
  const P = [...theirs].filter(([k, v]) => v && k.length > 2 && mine.get(k)).map(([k, v]) => [v, mine.get(k)]); if (P.length < 4) return null; const off = (T, p) => { const q = put(T, p[0]); return Math.hypot(q[0] - p[1][0], q[1] - p[1][1]); }; let top = null;
  const step = Math.max(1, Math.floor(P.length * P.length / 6000)); let n = 0; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { if (n++ % step) continue; if (Math.hypot(P[i][0][0] - P[j][0][0], P[i][0][1] - P[j][0][1]) < 20) continue; const T = best([P[i], P[j]]); if (!T) continue; let c = 0; for (const p of P) if (off(T, p) < 25) c++; if (!top || c > top.c) top = { T, c }; }
  if (!top || top.c < 4 || top.c < P.length * .4) return null; let T = top.T; for (let r = 0; r < 4; r++) { const G = P.filter(p => off(T, p) < 25); if (G.length < 4) return null; T = best(G) ?? T; } return { T, good: P.filter(p => off(T, p) < 25).length, all: P.length };
}
const close = (x, y, i) => M.shapes.some(s => (s.i ?? 1) === i && x > s.x0 - 100 && x < s.x1 + 100 && y > s.y0 - 100 && y < s.y1 + 100);
export function place(r, T, island) {
  const one = p => put(T, p).map(v => Math.round(v * 10) / 10), lines = r.lines.map(l => ({ ...l, p: l.p.map(one) })).filter(l => l.p.some(p => close(...p, island)) && lengthOf(l.p) > 1), points = r.points.map(o => { const [x, y] = one([o.x, o.y]); return { w: o.what, pl: o.planned, n: o.name, x, y }; }).filter(o => close(o.x, o.y, island));
  // A line to a house belongs to the plot in which it ends.
  for (const l of lines) if (l.part === 'house') l.house = (plotAt(...l.p.at(-1)) ?? plotAt(...l.p[0]))?.id ?? null; return { lines, points };
}
export function pickFile() { const i = h('input', { type: 'file', accept: '.ai,.pdf,application/pdf,application/postscript,application/illustrator', hidden: true, onchange: async () => { const f = i.files[0]; i.remove(); if (f) { toast('Reading the file...'); try { await open(f); } catch (e) { toast(e.message); } } } }); document.body.append(i); i.click(); }
async function open(f) {
  if (f.size > 38e6) throw Error('This file is too large. It can be 38 MB.'); const r = await api('POST', 'x/cables/file', f, { raw: true }), fit = lay(r.names); if (!fit) throw Error('This drawing does not fit on the map. It needs house names that are the same as on the map.');
  const o = place(r, fit.T, fit.island); if (!o.lines.length) throw Error('No cables lie on this map.'); if (!await mayLeave()) return; clean(); await closePage(true); if (app.now() !== 'cables') await app.mode('cables'); await app.shut(true);
  let k = 'fiber'; const u = app.unit(), of = p => o.lines.filter(l => l.part === p), dots = (w, pl) => o.points.filter(q => q.w === w && !!q.pl === pl).length, long = L => u ? `, ${metres(L.reduce((s, l) => s + lengthOf(l.p), 0) * u)}` : '';
  const end = async () => { app.busy(null); M.paintOver = null; ready(); app.chips(); await app.shut(true); app.base(); kick(); };
  app.busy({ id: 'cables', tap: () => {}, cancel: end }); app.chips();
  M.paintOver = g => { overlay(g); const z = Math.min(1, Math.max(.4, view.k)); for (const l of o.lines) stroke(g, l.p, KIND[k].color, (l.part === 'house' ? 2.6 : 4.5) * z); for (const p of o.points) if (p.w !== 'junction' || view.k > .9) spot(g, { ...p, k }, ...toScreen(p.x, p.y), Math.min(10, Math.max(2, 5 * view.k))); };
  const sheet = () => { const H = of('house'), rows = [of('main').length && ['Main cables', `${of('main').length}${long(of('main'))}`], H.length && ['Lines to houses', `${H.length}${long(H)}`], o.points.length > 0 && ['Points', [[dots('cabinet', false) + dots('cabinet', true), 'cabinets'], [dots('dp', false), 'DP'], [dots('dp', true), 'planned DP'], [dots('junction', false), 'junctions']].filter(x => x[0]).map(x => x.join(' ')).join(', ')]].filter(Boolean);
    app.sheet([h('.hd', {}, h('div', {}, h('h2', {}, 'Does it fit?'), h('p.sub', {}, `${fit.good} of ${fit.all} house names${app.islands().length > 1 ? ' on ' + app.islandName(fit.island) : ''} lie at the right place. Nothing is saved yet.`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: end }, icon('x', 19))), h('p.sub', { style: 'margin:0 0 8px' }, 'What kind of cables are these?'), kindRow(k, x => { k = x; sheet(); kick(); }), h('.cables-in', {}, rows.map(([a, b]) => h('p', {}, h('b', {}, a), ' ', b))), btn('Add to the map', 'check', async e => { const b = e.currentTarget; b.disabled = true; try { const s = await api('POST', 'x/cables/file/save', { name: f.name, k, ...o }); turn(k, true); await end(); await app.reload(); app.base(); toast(`${s.lines} lines and ${s.points} points added`); app.tell('cables.saved', {}); } catch (x) { toast(x.message); b.disabled = false; } })], 'mini'); };
  sheet(); const X = o.lines.flatMap(l => l.p); show(boxOf(X), { min: .05, max: 3 }); kick();
}
