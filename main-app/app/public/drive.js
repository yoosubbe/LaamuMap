// What a drive tells: where no map is, a road; where a map is, only how well it fits. Nothing here changes the map.
import { M, onLand, title, unitOf } from './map.js';
import { fromLl, toLl, metresPerUnit } from './geo.js';
import { within, onEdge } from './cut.js';
import { thin, long, roads as gridOf, roadWithin } from './road.js';
import { drawingAt } from './links.js';
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), half = L => L.length ? [...L].sort((a, b) => a - b)[L.length >> 1] : null, STEP = 4; // metres
const MAP = 40, SAME = 12; // metres: this close to a plot is on the map, this close to a drawn road is that road

// The plots around a spot, r in the numbers of the map.
const near = (x, y, r) => M.shapes.filter(s => x > s.x0 - r && x < s.x1 + r && y > s.y0 - r && y < s.y1 + r);
export const plotNear = (x, y, r) => near(x, y, r).some(s => within(s.p, x, y) || onEdge(s.p, x, y).d < r);
const lineNear = (P, x, y, r) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], u = P[i][0] - a, v = P[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); if (Math.hypot(x - a - u * t, y - b - v * t) < r) return true; } return false; };
export const roadNear9 = (x, y, r) => M.driven.some(d => lineNear(d.p, x, y, r));
// Is there a map here already? 'map', 'road' for one that was driven before, or 'new'.
export const known = (x, y, u) => plotNear(x, y, MAP / u) ? 'map' : roadNear9(x, y, SAME / u) ? 'road' : 'new';
// From the middle to the plots on both sides of the road, in the numbers of the map. a: the way someone drives.
export function sides(x, y, a, max) {
  const n = [-Math.sin(a), Math.cos(a)], O = [max, max]; for (const s of near(x, y, max)) for (let i = 0, j = s.p.length - 1; i < s.p.length; j = i++) { const [x1, y1] = s.p[j], u = s.p[i][0] - x1, v = s.p[i][1] - y1, q = n[0] * v - n[1] * u; if (Math.abs(q) < 1e-9) continue; const d = ((x1 - x) * v - (y1 - y) * u) / q, t = ((x1 - x) * n[1] - (y1 - y) * n[0]) / q; if (t < 0 || t > 1) continue; const k = d > 0 ? 0 : 1; O[k] = Math.min(O[k], Math.abs(d)); }
  return O[0] < max && O[1] < max ? O : null;
}
// A place every 4 metres, without the shaking of the GPS.
export function even(T, step) {
  const O = [T[0]]; let left = step; for (let i = 1; i < T.length; i++) { const l = far(T[i - 1], T[i]); let s = left; for (; s <= l; s += step) O.push([0, 1].map(k => T[i - 1][k] + (T[i][k] - T[i - 1][k]) * s / l)); left = s - l; } O.push(T.at(-1));
  return O.map((_, i) => { const w = Math.min(3, i, O.length - 1 - i), s = [0, 0]; for (let k = -w; k <= w; k++) { s[0] += O[i + k][0]; s[1] += O[i + k][1]; } return s.map(v => v / (2 * w + 1)); });
}
// Pieces shorter than n take the kind of what is around them.
function calm(K, n, only) { for (let i = 0, j; i < K.length; i = j) { for (j = i; j < K.length && K[j] === K[i];) j++; const k = i ? K[i - 1] : K[j]; if (j - i < n && (!only || K[i] === only) && k !== undefined) K.fill(k, i, j); } return K; }

// T: [[lat, lng], ...]. place: where the map lies.
export async function sift(T, place) {
  const u = metresPerUnit(place), P = even(T.map(p => fromLl(place, ...p)), STEP / u), n = P.length, ll = p => { const o = toLl(place, ...p); return [o.lat, o.lng]; }, way = i => { const a = P[Math.max(0, i - 2)], b = P[Math.min(n - 1, i + 2)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  const K = P.map(p => known(...p, u)); calm(K, 6, 'map'); // One house beside an open road is no map yet.
  // Directions do not know every road of a drawing, such as one along its outer edge. Where the drive takes one, it is kept for directions, unseen.
  const off = P.map(() => false), by = new Map(); P.forEach((p, i) => { if (K[i] !== 'map' || roadNear9(...p, SAME / u)) return; const w = drawingAt(...p)?.w; by.has(w) ? by.get(w).push(i) : by.set(w, [i]); }); for (const [w, I] of by) { const q = await gridOf([], w); for (const i of I) off[i] = !roadWithin(q, ...P[i], 10 / u); } calm(off, 6);
  // There and back again is one road: a place close to an earlier one of this drive is not drawn twice.
  const cellOf = p => `${Math.floor(p[0] * u / SAME)} ${Math.floor(p[1] * u / SAME)}`, seen = new Map();
  for (let i = 0; i < n; i++) { if (K[i] !== 'new' && !off[i]) continue; const [cx, cy] = cellOf(P[i]).split(' ').map(Number); let twice = false; for (let a = -1; a < 2 && !twice; a++) for (let b = -1; b < 2 && !twice; b++) twice = (seen.get(`${cx + a} ${cy + b}`) ?? []).some(j => i - j > 15 && far(P[i], P[j]) * u < SAME); if (twice) { if (off[i]) off[i] = false; else K[i] = 'road'; } else { const c = cellOf(P[i]); seen.has(c) ? seen.get(c).push(i) : seen.set(c, [i]); } }
  calm(K, 5);
  // How wide the roads of the map are, and whether the drive runs in their middle.
  const W = P.map((p, i) => { if (K[i] !== 'map') return null; const o = sides(...p, way(i), 16 / u); return o && (o[0] + o[1]) * u < 26 ? [(o[0] + o[1]) * u, (o[0] - o[1]) / 2 * u] : null; }), G = W.filter(Boolean), widthAt = i => half(W.slice(Math.max(0, i - 40), i).filter(Boolean).map(w => w[0]));
  const roads = []; let last = null;
  for (let i = 0; i < n;) {
    if (K[i] !== 'new') { if (W[i]) last = widthAt(i + 1) ?? last; i++; continue; } let j = i; while (j < n && K[j] === 'new') j++; if ((j - i) * STEP >= 40) {
      // One place more at each end, so the road joins the one before and after it.
      const a = Math.max(0, i - 3), b = Math.min(n - 1, j + 2), S = calm(P.slice(a, b + 1).map(p => onLand(...p)), 6), w = Math.round(Math.max(5, Math.min(14, last ?? half(W.slice(b).filter(Boolean).map(x => x[0])) ?? 7)) * 2) / 2;
      for (let x = 0; x < S.length - 1;) { let y = x; while (y < S.length && S[y] === S[x]) y++; const e = Math.min(S.length - 1, y), Q = thin(P.slice(a + x, a + e + 1), 1.8 / u); if (Q.length > 1) roads.push({ p: Q.map(ll), w, seen: !S[x], m: long(Q) * u }); x = y; }
    } i = j;
  }
  for (let i = 0; i < n;) { if (!off[i]) { i++; continue; } let j = i; while (j < n && off[j]) j++; const Q = thin(P.slice(Math.max(0, i - 4), Math.min(n, j + 4)), 1.8 / u); if ((j - i) * STEP >= 12 && Q.length > 1) roads.push({ p: Q.map(ll), w: 6, seen: false, m: long(Q) * u }); i = j; }
  // Pieces of the map: straight parts of at least 60 m, to see which ones have no name.
  const names = [...M.roads.flatMap(r => r.s.map(([x, y, a]) => [x, y, a * Math.PI / 180])), ...M.words.map(t => [t.x, t.y, t.a])], bare = [], through = [];
  for (let i = 0; i < n;) { if (K[i] !== 'map') { i++; continue; } let j = i; while (j < n && K[j] === 'map') j++; const Q = thin(P.slice(i, j), 5 / u); for (let q = 1; q < Q.length; q++) { const [a, b] = [Q[q - 1], Q[q]], l = far(a, b); if (l * u < 60) continue; const d = Math.atan2(b[1] - a[1], b[0] - a[0]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c = Math.cos(d), s = Math.sin(d); if (!sides(...m, d, 16 / u)) continue;
      if (!names.some(([x, y, t]) => Math.abs(Math.sin(t - d)) < .35 && Math.abs((y - m[1]) * c - (x - m[0]) * s) * u < 10 && Math.abs((x - m[0]) * c + (y - m[1]) * s) < l / 2 + 180 / u) && !bare.some(o => Math.abs(Math.sin(o.d - d)) < .35 && Math.abs((o.m[1] - m[1]) * c - (o.m[0] - m[0]) * s) * u < 12)) bare.push({ m, d }); } i = j; }
  // A way straight through a plot: 16 metres or more, and not just along its edge.
  for (let i = 0; i < n;) { const s = near(...P[i], 0).find(s => within(s.p, ...P[i]) && onEdge(s.p, ...P[i]).d * u > 4); if (!s) { i++; continue; } let j = i; while (j < n && within(s.p, ...P[j])) j++; if ((j - i) * STEP >= 16 && !through.some(t => t.id === unitOf(s).id)) through.push({ id: unitOf(s).id, at: ll(P[(i + j) >> 1]), name: title(unitOf(s)) }); i = j; }
  const mapM = K.filter(k => k === 'map').length * STEP;
  return { roads, found: { on: mapM, off: G.length > 9 ? half(G.map(g => Math.abs(g[1]))) : null, wide: G.length > 9 ? half(G.map(g => g[0])) : null, bare: bare.map(b => ll(b.m)), through: through.map(({ at, name }) => ({ at, name })) } };
}
