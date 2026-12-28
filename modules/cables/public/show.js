// What the module Cables paints on the map itself: thin lines to houses, cabinets, DP, junctions, distance and depth.
import { M, h, icon, card, row, btn, view as cam, toScreen, kick, clean, mayLeave, num, app } from '../../kit.js';
import { KIND, L, lineCard, feet, pipe, slopeOf, slopeText } from './view.js';
export const S = { spots: [], more: null, hold: null, sel: null };
// What can stand on which kind of line.
const WIRE = ['electricity', 'fiber'], SEWER = ['sewerage'];
export const WHAT = { cabinet: { name: 'Cabinet', icon: 'door', on: WIRE }, dp: { name: 'DP', icon: 'target', on: WIRE }, pit: { name: 'Catch pit', icon: 'sewer', on: SEWER }, manhole: { name: 'Manhole', icon: 'target', on: SEWER }, pump: { name: 'Pump', icon: 'spin', on: SEWER }, valve: { name: 'Valve', icon: 'drop', on: ['water'] }, junction: { name: 'Junction', icon: 'join', on: [...WIRE, 'water'] } };
export const whatFor = k => Object.entries(WHAT).filter(([, w]) => w.on.includes(k));
export const deepPit = o => o.w === 'pit' || o.w === 'manhole' || o.w === 'pump';
const on = () => app.now() === 'cables', TX = '#17212a';
export const thin = l => l.part === 'house';
// In Cables the thin lines are painted here, so the map gets only the main cables.
export const forMap = N => on() ? N.filter(l => !thin(l) || l === M.line) : N;
const seen = l => { l.box ??= l.p.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]); const r = Math.hypot(innerWidth, innerHeight) / 2 / cam.k; return l.box[2] > cam.x - r && l.box[0] < cam.x + r && l.box[3] > cam.y - r && l.box[1] < cam.y + r; };
export function stroke(g, P, col, w, dash = []) { const Q = P.map(p => toScreen(...p)); g.save(); g.lineJoin = 'round'; for (const [a, c] of [[w + 3, '#fff'], [w, col]]) { g.beginPath(); Q.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.lineWidth = a; g.strokeStyle = c; g.lineCap = dash.length ? 'butt' : 'round'; g.setLineDash(c === '#fff' ? [] : dash); g.stroke(); } g.restore(); }
export function pill(g, x, y, t, bg = TX) { g.save(); g.font = '700 13px Figtree,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(t).width + 18; for (const [d, c] of [[0, '#fff'], [1.5, bg]]) { g.beginPath(); g.roundRect ? g.roundRect(x - w / 2 + d, y - 13 + d, w - 2 * d, 26 - 2 * d, 13) : g.rect(x - w / 2 + d, y - 13 + d, w - 2 * d, 26 - 2 * d); g.fillStyle = c; g.fill(); } g.fillStyle = '#fff'; g.fillText(t, x, y + .5); g.restore(); }
const word = (g, t, x, y, a = 0, dy = 0, f = 12) => { g.save(); g.translate(x, y); g.rotate(a); g.font = `700 ${f}px Figtree,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#ffffffe8'; g.strokeText(t, 0, dy); g.fillStyle = TX; g.fillText(t, 0, dy); g.restore(); };
export const says = l => [pipe(l.k) && l.s, l.k === 'sewerage' && slopeText(slopeOf(l))?.split(',')[0], l.side === 'middle' ? 'Middle' : l.gap != null && feet(l.gap), l.d != null && `${feet(l.d)} deep`].filter(Boolean).join(', ');
// The words stand beside the longest piece that is on the screen and long enough for them.
let taken = []; // where words stand already, so they never cover each other
export function label(g, l) {
  const t = says(l); if (!t) return; g.save(); g.font = '700 12px Figtree,sans-serif'; const w = g.measureText(t).width + 14; g.restore(); let b = null, bl = w;
  for (let i = 1; i < l.p.length; i++) { const a = toScreen(...l.p[i - 1]), c = toScreen(...l.p[i]), n = Math.hypot(c[0] - a[0], c[1] - a[1]), x = (a[0] + c[0]) / 2, y = (a[1] + c[1]) / 2; if (n > bl && x > 0 && y > 0 && x < innerWidth && y < innerHeight) { bl = n; b = [a, c, x, y]; } }
  if (!b || taken.some(([x, y, v]) => Math.abs(x - b[2]) < (v + w) / 2 && Math.abs(y - b[3]) < (v + w) / 2 * .5 + 6)) return; taken.push([b[2], b[3], w]); let r = Math.atan2(b[1][1] - b[0][1], b[1][0] - b[0][0]); if (Math.cos(r) < -.02) r += Math.PI; word(g, t, b[2], b[3], r, thin(l) ? 11 : 13);
}
export function spot(g, o, x, y, r, sel) {
  const c = KIND[o.k].color; g.save(); g.beginPath(); if (['cabinet', 'pit', 'pump'].includes(o.w)) g.rect(x - r, y - r, 2 * r, 2 * r); else if (o.w === 'valve') { g.moveTo(x - r * 1.2, y - r * .8); g.lineTo(x + r * 1.2, y + r * .8); g.lineTo(x + r * 1.2, y - r * .8); g.lineTo(x - r * 1.2, y + r * .8); g.closePath(); } else g.arc(x, y, o.w === 'junction' ? r * .55 : r * .9, 0, 7); if (sel) { g.lineWidth = 12; g.strokeStyle = '#435d7055'; g.stroke(); }
  const open = o.pl || o.w === 'junction' || o.w === 'pit' || o.w === 'manhole'; g.lineWidth = open ? Math.min(5, r) : Math.min(4, r); g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = open ? '#fff' : o.w === 'cabinet' ? TX : c; g.fill(); if (open) { g.lineWidth = Math.min(2.5, r * .7); g.strokeStyle = o.w === 'cabinet' ? TX : c; if (o.pl) g.setLineDash([4, 2.5]); g.stroke(); } g.restore();
}
// Small arrows show where the sewerage flows: down.
function flow(g, l) { const s = slopeOf(l); if (!s) return; for (let i = 1; i < l.p.length; i++) { const a = toScreen(...l.p[i - 1]), b = toScreen(...l.p[i]), n = Math.hypot(b[0] - a[0], b[1] - a[1]); if (n < 34) continue; const c = Math.max(1, Math.floor(n / 110)), r = Math.atan2(b[1] - a[1], b[0] - a[0]) + (s < 0 ? Math.PI : 0); for (let j = 0; j < c; j++) { const t = (j + .25) / c, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue; g.save(); g.translate(x, y); g.rotate(r); g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, -6.5); g.lineTo(-5, 6.5); g.closePath(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = KIND[l.k].color; g.fill(); g.restore(); } } }
const spots = () => S.spots.filter(o => L.on.has(o.k) && o !== S.hold);
export function overlay(g) {
  if (!on()) return; const k = cam.k, all = L.real.filter(l => L.on.has(l.k) && l.id !== L.hide && seen(l)); for (const l of all) if (thin(l) && l !== M.line) stroke(g, l.p, KIND[l.k].color, Math.min(3, Math.max(1, 1.3 * k)));
  taken = []; if (k > 1.2) for (const l of all) label(g, l);
  if (k > .8) for (const l of all) if (l.k === 'sewerage') flow(g, l); if (M.line?.k === 'sewerage' && !M.line.sample) ['A', 'B'].forEach((t, i) => { const [x, y] = toScreen(...M.line.p.at(-i)); pill(g, x, y + 23, t); });
  const r = Math.min(10, Math.max(2, 5 * k)); for (const o of spots()) { const [x, y] = toScreen(o.x, o.y); if (x < -40 || y < -40 || x > innerWidth + 40 || y > innerHeight + 40 || o.w === 'junction' && k < .9) continue; spot(g, o, x, y, o.w === 'cabinet' ? Math.max(3.5, r) : r, o === S.sel); if (o.n && (k > .75 || o === S.sel)) word(g, o.n, x, y - r - 9); }
}
// Other tools borrow the brush of the map. It comes back when they are ready. A new mode gets the full list of lines again.
let was = null; const brush = g => { const m = app.now(); if (was !== null && was !== m) queueMicrotask(() => app.lines()); was = m; overlay(g); };
export const ready = () => { if (!M.paintOver) M.paintOver = brush; };
export const reset = () => { S.spots = []; S.sel = S.hold = null; was = null; };

export const spotAt = (x, y, reach = 17) => { let b = null, bd = reach; if (on()) for (const o of spots()) { if (o.w === 'junction' && cam.k < .9) continue; const [a, c] = toScreen(o.x, o.y), d = Math.hypot(a - x, c - y); if (d < bd) { bd = d; b = o; } } return b; };
export const thinAt = (x, y, reach = 13) => { let b = null, bd = reach; if (on()) for (const l of L.real) { if (!thin(l) || !L.on.has(l.k) || !seen(l)) continue; for (let i = 1; i < l.p.length; i++) { const a = toScreen(...l.p[i - 1]), c = toScreen(...l.p[i]), u = c[0] - a[0], v = c[1] - a[1], n = u * u + v * v, t = n ? Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / n)) : 0, d = Math.hypot(a[0] + u * t - x, a[1] + v * t - y); if (d < bd) { bd = d; b = l; } } } return b; };
export const spotName = o => `${o.pl ? 'Planned ' : ''}${o.pl && o.w !== 'dp' ? WHAT[o.w].name.toLowerCase() : WHAT[o.w].name}`;
export async function spotCard(o) {
  if (!await mayLeave()) return; clean(); app.unpick(); M.line = null; S.sel = o; kick();
  app.sheet([h('.hd', {}, h('i.bub', { style: `width:46px;height:46px;background:${KIND[o.k].color};color:#fff` }, icon(WHAT[o.w].icon, 22)), h('div', {}, h('h2', { dir: 'auto' }, o.n || spotName(o)), h('p.sub', {}, [o.n && spotName(o), KIND[o.k].name].filter(Boolean).join(', '))), h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: () => { S.sel = null; app.shut(); } }, icon('x', 19))), (R => R.length > 0 && card(R.map(([a, b]) => row(a, b))))([['Size', o.s], ['Cover level', o.hi != null && `${num(o.hi)} m`], ['Bottom level', o.lo != null && `${num(o.lo)} m`], ['Depth', o.hi != null && o.lo != null && feet(o.hi - o.lo)], ['Note', o.t]].filter(x => x[1])), S.more?.(o)], 'mini');
}
export function tap(p) {
  const o = spotAt(...p); if (o) { spotCard(o); return true; } S.sel = null;
  const l = app.lineAt(...p) ?? thinAt(...p); if (!l || !KIND[l.k]) return false; lineCard(l); return true;
}
