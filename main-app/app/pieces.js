// People who are not signed in get the map in pieces. First a rough picture of everything (enough for far away), then the exact lines only of the part they look at.
// So nobody opens one address and has the whole drawing. The rough picture is up to about 2 m off, and very small things are left out of it.
import crypto from 'node:crypto';
import { pack } from './public/pack.js';
const STEP = 4, TILE = 640; // in units of the map: 1 is about 45 cm
const NUMS = { M: 2, L: 2, C: 6, Z: 0 };
// The separate strokes of a line: the text, its points, and how far it reaches.
function strokes(d) {
  const O = []; let o = null; for (const m of d.matchAll(/([MLCZ])([^MLCZ]*)/g)) { if (m[1] === 'M' || !o) O.push(o = { d: '', P: [], end: false, x0: 1e12, y0: 1e12, x1: -1e12, y1: -1e12 }); o.d += m[0]; if (m[1] === 'Z') { o.end = true; continue; } const N = (m[2].match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number); if (N.length !== NUMS[m[1]]) return null; if (N.length === 6) { const [a, b] = o.P.at(-1) ?? [N[0], N[1]]; o.P.push([(a + 3 * N[0] + 3 * N[2] + N[4]) / 8, (b + 3 * N[1] + 3 * N[3] + N[5]) / 8]); } o.P.push([N.at(-2), N.at(-1)]); for (let i = 0; i < N.length; i += 2) { if (N[i] < o.x0) o.x0 = N[i]; if (N[i] > o.x1) o.x1 = N[i]; if (N[i + 1] < o.y0) o.y0 = N[i + 1]; if (N[i + 1] > o.y1) o.y1 = N[i + 1]; } } return O;
}
// Fewer points, and those on a coarse grid. Neighbours share their corners, so they still fit together.
function thin(P, e) {
  const R = []; for (const [x, y] of P) { const q = [Math.round(x / e) * e, Math.round(y / e) * e], l = R.at(-1); if (!l || l[0] !== q[0] || l[1] !== q[1]) R.push(q); } if (R.length < 3) return R; const keep = new Uint8Array(R.length), S = [[0, R.length - 1]]; keep[0] = keep[R.length - 1] = 1;
  while (S.length) { const [a, b] = S.pop(), [x, y] = R[a], u = R[b][0] - x, v = R[b][1] - y, n = Math.hypot(u, v); let w = 0, at = -1; for (let i = a + 1; i < b; i++) { const p = R[i][0] - x, q = R[i][1] - y, t = n ? Math.max(0, Math.min(1, (p * u + q * v) / n / n)) : 0, c = Math.hypot(p - t * u, q - t * v); if (c > w) { w = c; at = i; } } if (w > e * .75) { keep[at] = 1; S.push([a, at], [at, b]); } } return R.filter((_, i) => keep[i]);
}
const r2 = v => Math.round(v * 100) / 100, text = (P, end) => P.map(([x, y], i) => `${i ? 'L' : 'M'}${r2(x)} ${r2(y)}`).join('') + (end ? 'Z' : '');
const rough = (o, e) => { if (o.x1 - o.x0 < 2 * e && o.y1 - o.y0 < 2 * e) return ''; const P = thin(o.P, e); return P.length < 2 ? '' : text(P, o.end); };
const scaleOf = m => m ? Math.hypot(m[0], m[1]) : 1, laid = (m, o) => { if (!m) return [o.x0, o.y0, o.x1, o.y1]; const X = [], Y = []; for (const x of [o.x0, o.x1]) for (const y of [o.y0, o.y1]) { X.push(m[0] * x + m[2] * y + m[4]); Y.push(m[1] * x + m[3] * y + m[5]); } return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
// Which piece something belongs to: the square it lies in. Large things have larger squares.
const cell = b => { let t = TILE, n = 0; while (Math.max(b[2] - b[0], b[3] - b[1]) > t) { t *= 2; n++; } return `${n} ${Math.floor((b[0] + b[2]) / 2 / t)} ${Math.floor((b[1] + b[3]) / 2 / t)}`; };
// Filled areas and their holes stay together: whatever overlaps is one group.
function groups(L) { const up = L.map((_, i) => i), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, S = L.map((_, i) => i).sort((a, b) => L[a].x0 - L[b].x0); let on = []; for (const i of S) { on = on.filter(j => L[j].x1 >= L[i].x0); for (const j of on) if (L[j].y0 <= L[i].y1 && L[j].y1 >= L[i].y0) up[top(i)] = top(j); on.push(i); } const G = new Map(); L.forEach((o, i) => { const t = top(i); G.has(t) ? G.get(t).push(o) : G.set(t, [o]); }); return [...G.values()]; }
const join = L => L.reduce((a, o) => ({ x0: Math.min(a.x0, o.x0), y0: Math.min(a.y0, o.y0), x1: Math.max(a.x1, o.x1), y1: Math.max(a.y1, o.y1) }), { x0: 1e12, y0: 1e12, x1: -1e12, y1: -1e12 });

// A line that did not change is not cut again.
const known = new Map();
function cut(l) {
  const k = `${l.f ? 'f' : ''}${l.m ?? ''} ${l.d}`; if (known.has(k)) return known.get(k); const S = strokes(l.d); let r = null;
  if (S) { const e = STEP / scaleOf(l.m), T = new Map(); for (const G of l.f || l.f === undefined && !l.s ? groups(S) : S.map(o => [o])) { const b = laid(l.m, join(G)), c = cell(b), t = T.get(c) ?? T.set(c, { d: '', low: '', b }).get(c); for (const o of G) { t.d += o.d; t.low += rough(o, e); } t.b = [Math.min(t.b[0], b[0]), Math.min(t.b[1], b[1]), Math.max(t.b[2], b[2]), Math.max(t.b[3], b[3])]; } r = [...T]; }
  if (known.size > 3000) known.clear(); known.set(k, r); return r;
}
export function pieces(m) {
  if (Array.isArray(m.background)) return { first: m, parts: new Map() }; const T = new Map(), put = (c, b, k, v) => { const t = T.get(c) ?? T.set(c, { b: [...b], shapes: [], lines: [], ground: [] }).get(c); t[k].push(v); t.b = [Math.min(t.b[0], b[0]), Math.min(t.b[1], b[1]), Math.max(t.b[2], b[2]), Math.max(t.b[3], b[3])]; };
  const shapes = m.shapes.map(s => { const X = s.p.map(p => p[0]), Y = s.p.map(p => p[1]), b = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; let p = thin(s.p, STEP); if (p.length > 3 && p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1]) p.pop(); const g = v => Math.round(v / STEP) * STEP; if (p.length < 3) p = [[g(b[0]), g(b[1])], [Math.max(g(b[2]), g(b[0]) + STEP), g(b[1])], [Math.max(g(b[2]), g(b[0]) + STEP), Math.max(g(b[3]), g(b[1]) + STEP)], [g(b[0]), Math.max(g(b[3]), g(b[1]) + STEP)]]; put(cell(b), b, 'shapes', { id: s.id, p: s.p }); return { ...s, p }; });
  const all = (L, k) => { const O = []; for (const l of L ?? []) { const C = l.cut ? null : cut(l); if (!C) { O.push(l); continue; } for (const [c, { d, low, b }] of C) { put(c, b, k, { i: O.length, d }); O.push({ ...l, d: low }); } } return O; };
  const lines = all(m.background.lines, 'lines'), ground = all(m.ground, 'ground'), parts = new Map(), bits = []; for (const t of T.values()) { const b = Buffer.from(pack({ shapes: t.shapes, background: { lines: t.lines, texts: [] }, ground: t.ground })), id = crypto.createHash('sha256').update(b).digest('base64url').slice(0, 10); parts.set(id, b); bits.push([id, Math.floor(t.b[0]), Math.floor(t.b[1]), Math.ceil(t.b[2]), Math.ceil(t.b[3])]); }
  return { first: { ...m, shapes, background: { ...m.background, lines }, ground, bits }, parts };
}
