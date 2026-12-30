// Edit the map: what a change does to a drawing. The phone uses it to show a draft, the server uses the same to put it on the map.
// Everything here is in the numbers of the map. A state is never changed, every change makes a new one, so undo is simply one change less.
import { divide, onEdge, size, snap, within } from './cut.js';
export const TOL = 1.5; // about 70 cm: this near, a line or a corner belongs to a plot. The older drawing of Fonadhoo needs more
const r3 = v => Math.round(v * 1000) / 1000, pt = p => [r3(p[0]), r3(p[1])], hyp = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2), mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const hash = v => { const s = typeof v === 'string' ? v : JSON.stringify(v); let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + s.length.toString(36); };
export const boxOf = P => { let a = 1e12, b = 1e12, c = -1e12, d = -1e12; for (const [x, y] of P) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };
const hits = (a, b, r = 0) => a[0] <= b[2] + r && a[2] >= b[0] - r && a[1] <= b[3] + r && a[3] >= b[1] - r, stop = m => { throw Object.assign(Error(m), { say: true }); };
const mul = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], back = m => { const d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], n = P[(i + 1) % P.length]; s += p[0] * n[1] - n[0] * p[1]; } return s / 2; };

/* ---------- lines ---------- */
const NUMS = { M: 1, L: 1, C: 3, Z: 0 };
// A stroke: t its text as it was, c the letters, w its points in the numbers of the map: one list for each letter.
export function parse(d, T) {
  const O = []; let o = null; for (const m of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) { const n = NUMS[m[1]], N = m[2].match(/-?[\d.]+(?:e[-+]?\d+)?/g) ?? []; if (n === undefined || N.length !== n * 2) return null; if (m[1] === 'M' || !o) O.push(o = { t: '', c: [], w: [] }); o.t += m[0]; o.c.push(m[1]); o.w.push(Array.from({ length: n }, (_, i) => mul(T, [+N[i * 2], +N[i * 2 + 1]]))); } for (const s of O) seal(s); return O;
}
const seal = s => { s.b = boxOf(s.w.flat()); return s; }, made = (c, w) => seal({ t: null, c, w }), textOf = (s, B) => s.t ?? s.c.map((c, i) => c + s.w[i].map(p => { const q = mul(B, p); return ` ${r3(q[0])} ${r3(q[1])}`; }).join('')).join(' ');
// A line that was kept in the numbers of the map goes to the numbers of its drawing with own().
export const asOwn = (l, T) => ({ ...l, T, S: l.S.map(s => made(s.c, s.w)) });
export const lineText = l => { const B = back(l.T); return l.S.map(s => textOf(s, B)).join(' '); };
const lone = (P, end) => made(P.map((_, i) => i ? 'L' : 'M').concat(end ? ['Z'] : []), P.map(p => [p]).concat(end ? [[]] : []));
export const pathOf = (P, T) => { const B = back(T); return 'M' + P.map(p => mul(B, p).map(v => Math.round(v * 100) / 100).join(' ')).join('L') + 'Z'; };
export const pathLong = s => { let n = 0, a = null; const first = s.w[0]?.[0]; s.c.forEach((c, i) => { const e = c === 'Z' ? first : s.w[i].at(-1); if (a) n += hyp(a, e); a = e; }); return n; };
export const shut = s => s.c.at(-1) === 'Z' || s.w.length > 3 && hyp(s.w[0][0], s.w.at(-1).at(-1)) < .5;
// Points along a stroke, no farther apart than step.
export function walk(s, step) { const O = [], first = s.w[0]?.[0]; let a = null; const line = (p, q) => { const n = Math.max(1, Math.ceil(hyp(p, q) / step)); for (let i = 1; i <= n; i++) O.push(mix(p, q, i / n)); }; s.c.forEach((c, i) => { const w = s.w[i]; if (c === 'M') O.push(w[0]); else if (c === 'L') line(a, w[0]); else if (c === 'Z') line(a, first); else for (let k = 1; k <= 6; k++) O.push(cubic(a, ...w, k / 6)); a = c === 'Z' ? first : w.at(-1); }); return O; }
const cubic = (a, b, c, d, t) => { const u = 1 - t, f = i => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]; return [f(0), f(1)]; };

/* ---------- a state ---------- */
// b: { u: metres in one unit, q: the numbers of its own drawing or null, plots: [[id, points, fill]], lines, roads: new roads are possible }
export function load(b) {
  const Q = b.q ? [b.q.a, b.q.b, -b.q.b, b.q.a, b.q.tx, b.q.ty] : [1, 0, 0, 1, 0, 0], plots = new Map(b.plots.map(([id, p, f]) => [id, { id, p, f, b: boxOf(p) }]));
  const lines = b.lines.map((l, i) => { const m = l.m, T = m ? [Q[0] * m[0] + Q[2] * m[1], Q[1] * m[0] + Q[3] * m[1], Q[0] * m[2] + Q[2] * m[3], Q[1] * m[2] + Q[3] * m[3], ...mul(Q, [m[4], m[5]])] : l.world ? [1, 0, 0, 1, 0, 0] : Q; return { ...l, i, T, S: parse(l.d, T) }; });
  return { u: b.u, tol: b.q ? TOL : 2.5, thin: b.q ? .25 : 1, Q, roads: !!b.roads, plots, lines, white: [], had: b.white ? parse(b.white, Q).map(s => { const p = s.w.flat(); return { p, b: s.b }; }) : [], pins: [], base: new Map(b.plots.map(([id, p]) => [id, p])), touched: new Set(), ink: lines.find(l => l.s && !l.f)?.w ?? .25, green: lines.find(l => /^#(?!f)/i.test(l.f ?? ''))?.f ?? '#00a650', news: 0 };
}
const copy = S => ({ ...S, plots: new Map(S.plots), lines: [...S.lines], white: [...S.white], pins: [...S.pins], touched: new Set() });
const set = (S, id, p, more) => { const o = S.plots.get(id); p = p.map(pt).filter((q, i, L) => hyp(q, L[(i + 1) % L.length]) > .01); if (p.length < 3 || size(p) < 2) stop('This would leave nothing of a plot. Move it less far.'); S.plots.set(id, { ...o, ...more, id, p, b: boxOf(p) }); if (S.base.has(id)) S.touched.add(id); };
const drop = (S, id) => { S.plots.delete(id); if (S.base.has(id)) S.touched.add(id); };
const plotOf = (S, id) => S.plots.get(id) ?? stop('A plot of this change is not on the map any more.');
const addLine = (S, P, o = {}, end) => { S.lines.push({ s: '#231f20', w: S.ink, T: S.Q, fresh: true, ...o, S: [lone(P, end)] }); };
// Every stroke near a box may be given back as another list of strokes. null: it stays.
const redo = (S, b, f) => { S.lines = S.lines.map(l => { if (!l.S) return l; let any = false; const O = []; for (const s of l.S) { const r = hits(s.b, b, S.tol + .1) ? f(s, l) : null; if (r) { any = true; O.push(...r); } else O.push(s); } return any ? { ...l, S: O, new: true } : l; }); };
// Spots of a polygon that lie inside the line from a to b, in their order.
const between = (P, a, b, tol, whose) => { const l = hyp(a, b), O = []; if (l < tol) return O; for (const q of P) { const t = ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / l / l, m = mix(a, b, t); if (t * l > tol && (1 - t) * l > tol && hyp(m, q) <= tol) O.push([t, m, q]); } O.sort((x, y) => x[0] - y[0]); const R = O.filter((m, i) => !i || hyp(m[1], O[i - 1][1]) > .05); return R.map(x => whose ? [x[1], x[2]] : x[1]); };

// How far a spot is from the edge of an area.
const dist = (P, [x, y]) => { let b = 1e18; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[i + 1 < n ? i + 1 : 0], u = q[0] - p[0], v = q[1] - p[1], l = u * u + v * v; let t = l ? ((x - p[0]) * u + (y - p[1]) * v) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const a = x - p[0] - u * t, c = y - p[1] - v * t, d = a * a + c * c; if (d < b) b = d; } return Math.sqrt(b); };

/* ---------- moving corners ---------- */
// The outline with real corners: where one is cut off a little, the spot where both sides meet. from: the point of P that every point came from.
const sharp = (S, P) => { const put = new Map(), out = new Set(); for (const k of knots(P, S.u, S.thin)) if (k.i.length > 1 && !k.all && Math.max(hyp([k.x, k.y], P[k.i[0]]), hyp([k.x, k.y], P[k.i.at(-1)])) <= 3.4) { put.set(k.i[0], [k.x, k.y]); k.i.forEach(i => out.add(i)); } const Q = [], from = []; P.forEach((p, i) => { const q = put.get(i) ?? (out.has(i) ? null : p); if (q) { Q.push(q); from.push(i); } }); return { Q, from }; };
// The small steps between two corners go along in part. W: how far every point goes, null where it is not said.
const fill = (R, W) => { const z = R.length, h = W.findIndex(Boolean); if (h < 0) return R; for (let i = h; i < h + z;) { let j = i + 1, l = hyp(R[i % z], R[j % z]); while (!W[j % z]) { j++; l += hyp(R[(j - 1) % z], R[j % z]); } let g = 0; const a = W[i % z], b = W[j % z]; for (let m = i + 1; m < j; m++) { g += hyp(R[(m - 1) % z], R[m % z]); W[m % z] = mix(a, b, g / l); } i = j; } return R.map((p, i) => [p[0] + W[i][0], p[1] + W[i][1]]); };
// The new outline when corners go: K the corners of knots(), D how far each of them goes.
export const pull = (P, K, D) => { const W = P.map(() => null); K.forEach((k, j) => k.i.forEach(i => W[i] = D[j] ?? [0, 0])); return fill(P, W).map(pt); };
const knotsOf = (S, o) => o.k ??= knots(o.p, S.u, S.thin);
// The corners of a plot get other places. What shares an edge or a corner with it comes along, so no gap opens.
function bend(S, id, N) {
  const O = plotOf(S, id).p; if (N.length !== O.length) stop('This plot was changed since then.'); const D = O.map((p, i) => [N[i][0] - p[0], N[i][1] - p[1]]), some = d => d && (Math.abs(d[0]) > .001 || Math.abs(d[1]) > .001), mid = I => { const d = [0, 0]; for (const i of I) { d[0] += D[i][0] / I.length; d[1] += D[i][1] / I.length; } return d; }; if (!D.some(some)) return;
  if (N.length < 300 && knotted(N) && !knotted(O)) stop('The lines cross each other.'); const { Q, from } = sharp(S, O), E = from.map(i => D[i]), mine = knots(O, S.u, S.thin).map(k => ({ q: [k.x, k.y], d: mid(k.i) })), big = S.tol * 2.2, b0 = boxOf(Q), b = [b0[0] - 12, b0[1] - 12, b0[2] + 12, b0[3] + 12], near = [];
  const by = q => { if (q[0] < b0[0] - S.tol || q[0] > b0[2] + S.tol || q[1] < b0[1] - S.tol || q[1] > b0[3] + S.tol) return null; const e = onEdge(Q, ...q); return e.d > S.tol ? null : mix(E[e.i], E[(e.i + 1) % E.length], e.t); };
  // Every corner around here, and how far it goes: with mine, along my edge, or not at all.
  const goes = v => { let d = null, m = big; for (const x of mine) { const e = hyp(x.q, v); if (e < m) { m = e; d = x.d; } } return d ?? by(v) ?? [0, 0]; }, side = [...S.plots.values()].filter(o => o.id !== id && hits(o.b, b0, big)), all = side.reduce((a, o) => [Math.min(a[0], o.b[0]), Math.min(a[1], o.b[1]), Math.max(a[2], o.b[2]), Math.max(a[3], o.b[3])], b).map((v, i) => i < 2 ? Math.max(v, b0[i] - 300) : Math.min(v, b0[i] + 300));
  const posts = Q.map((q, i) => ({ q, d: E[i] })), have = new Map(); for (const o of S.plots.values()) if (o.id !== id && hits(o.b, all, S.tol)) { const K = knotsOf(S, o).map(c => ({ i: c.i, q: [c.x, c.y], d: goes([c.x, c.y]) })); have.set(o.id, K); for (const k of K) if (hits([...k.q, ...k.q], all, S.tol) && !posts.some(p => hyp(p.q, k.q) < big)) posts.push(k); }
  const spots = posts.map(p => p.q), dOf = new Map(posts.map(p => [p.q, p.d])), on = (p, q) => between(spots, p, q, S.tol, true);
  for (const o of side) { const k = o.id, P = o.p, n = P.length, at = new Map(), own = new Map(); let any = false; for (const c of have.get(k)) { for (const i of c.i) { at.set(i, c.d); own.set(i, c.q); } any ||= some(c.d); }
    // Corners of others in the middle of its sides, then the small steps between two corners go along in part.
    const R = [], W = []; P.forEach((p, i) => { let w = at.get(i) ?? null; if (!w) { let m = S.tol; for (const x of posts) { const e = hyp(x.q, p); if (e <= m) { m = e; w = x.d; } } any ||= some(w); } R.push(p); W.push(w); const q = P[(i + 1) % n]; for (const [m, v] of on(p, q)) { if (own.has(i) && hyp(own.get(i), v) < big || own.has((i + 1) % n) && hyp(own.get((i + 1) % n), v) < big) continue; const d = dOf.get(v); any ||= some(d); R.push(m); W.push(d); } }); if (!any) continue;
    const F = fill(R, W); if (F.length < 120 && knotted(F) && !knotted(P)) stop('This goes over the plot next to it.'); set(S, k, F); near.push({ R, W, b: boxOf(R) }); }
  const line = q => { const d = by(q); if (d) return d; let r = null, m = S.tol; for (const c of near) if (hits(c.b, [...q, ...q], S.tol)) { const e = onEdge(c.R, ...q); if (e.d <= m) { m = e.d; r = mix(c.W[e.i], c.W[(e.i + 1) % c.W.length], e.t); } } return r; }, mv = q => { const d = line(q); return some(d) ? [q[0] + d[0], q[1] + d[1]] : q; };
  redo(S, near.reduce((a, c) => [Math.min(a[0], c.b[0]), Math.min(a[1], c.b[1]), Math.max(a[2], c.b[2]), Math.max(a[3], c.b[3])], b), s => {
    const c = [], w = []; let a = null, any = false; const first = s.w[0][0], to = e => { for (const [q] of on(a, e)) { const r = mv(q); c.push('L'); w.push([r]); any ||= r !== q; } };
    s.c.forEach((k, i) => { const W = s.w[i]; if (k === 'L') to(W[0]); if (k === 'Z') to(first); c.push(k); if (k === 'C') { const d0 = line(a), d1 = line(W[2]); if (some(d0) || some(d1)) any = true; w.push([W[0], W[1], W[2]].map((q, j) => { const d = j ? d1 : d0; return d ? [q[0] + d[0], q[1] + d[1]] : q; })); } else w.push(W.map(q => { const r = mv(q); if (r !== q) any = true; return r; })); a = k === 'Z' ? first : W.at(-1); });
    return any ? [made(c, w)] : null;
  });
  set(S, id, N); S.pins.push({ id, O, N });
}
// Where a door or a sign goes when its plot changed: with the corners near it.
export const pinTo = ({ O, N }, x, y) => { let sx = 0, sy = 0, s = 0; for (let i = 0; i < O.length; i++) { const a = O[i], b = O[(i + 1) % O.length], e = onEdge([a, b, b], x, y), w = hyp(a, b) / (e.d * e.d + .01) ** 1.5, t = e.i ? 1 : e.t, d = mix([N[i][0] - a[0], N[i][1] - a[1]], [N[(i + 1) % O.length][0] - b[0], N[(i + 1) % O.length][1] - b[1]], t); sx += d[0] * w; sy += d[1] * w; s += w; } return s ? [x + sx / s, y + sy / s] : [x, y]; };
// The corners that a finger can take. A round corner has many points, but it is one corner. i: its points, x and y: where it would be if it were square.
// thin: small steps in a line, from tracing a picture, are no corners.
const thin = (P, e) => { const n = P.length; if (n < 5 || !e) return P.map((_, i) => i); let a = 0, b = 0, m = -1; P.forEach((p, i) => { const d = hyp(P[0], p); if (d > m) { m = d; a = i; } }); m = -1; P.forEach((p, i) => { const d = hyp(P[a], p); if (d > m) { m = d; b = i; } }); const keep = new Set([a, b]), go = (i, j) => { const len = (j - i + n) % n; let w = -1, m = e; for (let k = 1; k < len; k++) { const q = (i + k) % n, d = hyp(P[i], P[j]) ? onEdge([P[i], P[j], P[j]], ...P[q]).d : hyp(P[i], P[q]); if (d > m) { m = d; w = q; } } if (w >= 0) { keep.add(w); go(i, w); go(w, j); } }; go(a, b); go(b, a); return [...keep].sort((x, y) => x - y); };
export function knots(F, u, e = 0) {
  const I = thin(F, e), N = F.length, all = L => L.length < 2 ? [I[L[0]]] : Array.from({ length: (I[L.at(-1)] - I[L[0]] + N) % N + 1 }, (_, k) => (I[L[0]] + k) % N), P = I.map(i => F[i]); if (P.length < 3) return [];
  const n = P.length, short = 5 / u, turn = i => { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n]; return Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])); }, T = P.map((_, i) => turn(i)), join = i => { const j = (i + 1) % n; return hyp(P[i], P[j]) < short && T[i] * T[j] > 0 && Math.abs(T[i]) < 1.25 && Math.abs(T[j]) < 1.25 && Math.abs(T[i]) + Math.abs(T[j]) > .12; };
  let s = 0; while (s < n && join((s + n - 1) % n)) s++; if (s === n) return [{ i: F.map((_, i) => i), x: P[0][0], y: P[0][1], all: true }]; const O = []; for (let k = 0; k < n;) { const L = [(s + k) % n]; while (k + L.length < n && join(L.at(-1))) L.push((L.at(-1) + 1) % n); k += L.length;
    let [x, y] = P[L[0]]; if (L.length > 1) { const a = P[(L[0] + n - 1) % n], b = P[L[0]], c = P[L.at(-1)], d = P[(L.at(-1) + 1) % n], z = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]), m = mix(b, c, .5); [x, y] = m; if (Math.abs(z) > 1e-6) { const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / z, q = mix(a, b, t); if (hyp(q, m) < hyp(b, c) * 2 + 1) [x, y] = q; } }
    if (L.length > 1 || Math.abs(T[L[0]]) > .05) O.push({ i: all(L), x, y }); } return O;
}

/* ---------- round corners ---------- */
const grid = (L, box, n) => { const G = new Map(); for (const o of L) { const [a, b, c, d] = box(o); for (let x = Math.floor(a / n); x <= Math.floor(c / n); x++) for (let y = Math.floor(b / n); y <= Math.floor(d / n); y++) { const k = x * 1e5 + y; G.has(k) ? G.get(k).push(o) : G.set(k, [o]); } } return (x, y) => G.get(Math.floor(x / n) * 1e5 + Math.floor(y / n)) ?? []; };
// The plots near a spot. It is made once for every state.
export const nearby = S => S.near ??= grid([...S.plots.values()], o => [o.b[0] - 6, o.b[1] - 6, o.b[2] + 6, o.b[3] + 6], 40);
// Square corners at a road: only one plot has them, and they point outwards. The mouth of a thin slit in a plot is none. ids: only of these plots. A corner that is cut off a little counts as square.
const unit = (a, b) => { const l = hyp(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, bow = (A, u, v, r, most) => { const c = u[0] * v[0] + u[1] * v[1], half = Math.sqrt((1 - c) / (1 + c + 1e-9)), t = Math.min(r / half, most); return { A, u, v, c, t, R: t * half }; };
export function corners(S, ids, r = 3.5 / S.u) {
  const O = [], at = nearby(S); for (const id of ids ?? S.plots.keys()) { const o = S.plots.get(id); if (!o) continue; const P = o.p, n = P.length, way = area(P) > 0 ? 1 : -1, K = knots(P, S.u, S.thin); if (K.length < 3) continue;
    K.forEach((k, j) => { const A = [k.x, k.y], f = k.i[0], g = k.i.at(-1); if (Math.max(hyp(A, P[f]), hyp(A, P[g])) > 3.4) return; const p = K[(j + K.length - 1) % K.length], q = K[(j + 1) % K.length], la = hyp(A, [p.x, p.y]), lb = hyp(A, [q.x, q.y]); if (la < 4 || lb < 4) return;
      // The way along both sides: as far as the round part needs, but not over the next corner.
      const far = (i, d, end) => { let m = i; for (let s = 0; s < n; s++) { m = (m + d + n) % n; if (end.i.includes(m)) return end.i.length > 1 ? [end.x, end.y] : P[m]; if (hyp(P[m], A) > r * 1.5) return P[m]; } return P[m]; }, u = unit(A, far(f, -1, p)), v = unit(A, far(g, 1, q)), z = (v[0] * u[1] - v[1] * u[0]) * way, x = bow(A, u, v, r, Math.min(la, lb) * .45); if (z <= 0 || x.c < -.82 || x.c > .97 || x.t < 1) return;
      const probe = [[-4.5, 2], [2, -4.5], [-3.2, -3.2]].map(([a, b]) => [A[0] + u[0] * a + v[0] * b, A[1] + u[1] * a + v[1] * b]); if (probe.some(x => within(P, ...x)) || at(...A).some(q => q.id !== id && hits(q.b, [...A, ...A], 6) && (dist(q.p, A) <= S.tol || probe.some(x => within(q.p, ...x))))) return; O.push({ ...x, id, i: k.i, r }); }); }
  return O;
}
const arc = k => { const { A, u, v, t, R, c } = k, h = [u[0] + v[0], u[1] + v[1]], l = Math.sqrt(h[0] ** 2 + h[1] ** 2), far = Math.sqrt(t * t + R * R), C = [A[0] + h[0] / l * far, A[1] + h[1] / l * far], p = [A[0] + u[0] * t, A[1] + u[1] * t], q = [A[0] + v[0] * t, A[1] + v[1] * t], x = [p[0] - C[0], p[1] - C[1]], y = [q[0] - C[0], q[1] - C[1]], w = Math.PI - Math.acos(Math.max(-1, Math.min(1, c))), n = Math.max(3, Math.min(10, Math.ceil(w / .28))), s = Math.sin(w); return Array.from({ length: n + 1 }, (_, i) => { const a = Math.sin(w * (1 - i / n)) / s, b = Math.sin(w * i / n) / s; return [C[0] + x[0] * a + y[0] * b, C[1] + x[1] * a + y[1] * b]; }); };
function round(S, L) {
  if (!L.length) stop('No square corner is there.'); const by = new Map();
  const near = grid(L, k => [k.A[0] - S.tol, k.A[1] - S.tol, k.A[0] + S.tol, k.A[1] + S.tol], 24), at = q => { let b = null, d = S.tol; for (const k of near(...q)) { const e = hyp(k.A, q); if (e <= d) { d = e; b = k; } } return b; }, half = new Map();
  redo(S, boxOf(L.map(k => k.A)), s => {
    if (!s.w.some(w => w.length && at(w.at(-1)))) return null; let P = s.c.map((c, i) => ({ c, w: s.w[i] })).filter(x => x.c !== 'Z'); const same = P.length > 3 && hyp(P[0].w[0], P.at(-1).w.at(-1)) < .05, ring = s.c.at(-1) === 'Z' || same;
    if (same) { const z = P.pop(); P[0] = { c: z.c, w: z.w }; } const n = P.length, end = i => P[i].w.at(-1), O = P.map(x => [x]), out = new Set(); let any = false;
    // Along the line to the first point that is farther away than the round part reaches. What lies before it goes.
    const seek = (i, d, k, q) => { const skip = []; let j = i; for (let m = 1; m < n; m++) { const from = j; j += d; if (ring) j = (j + n) % n; if (j < 0 || j >= n) return skip.length && hyp(end(from), q) > k.t * .6 ? { p: end(from), skip } : null; if (P[d > 0 ? j : from].c === 'C' && !(from !== i || hyp(end(j), q) > k.t)) return null; if (hyp(end(j), q) > k.t * 1.02) return { p: end(j), skip, c: P[d > 0 ? j : from].c === 'C' }; skip.push(j); } return null; };
    P.forEach((x, i) => { const q = end(i), k = at(q); if (!k || out.has(i)) return; const a = seek(i, -1, k, q), b = seek(i, 1, k, q), side = p => { const d = unit(q, p); return d[0] * k.u[0] + d[1] * k.u[1] > .9 ? 'u' : d[0] * k.v[0] + d[1] * k.v[1] > .9 ? 'v' : null; }, da = a && side(a.p), db = b && side(b.p); if (a?.c || b?.c || x.c === 'C') return;
      if (da && db && da !== db) { const w = arc(bow(q, unit(q, a.p), unit(q, b.p), k.r, k.t * 1.3)); O[i] = w.map(p => ({ c: 'L', w: [p] })); for (const j of [...a.skip, ...b.skip]) out.add(j); k.full = true; any = true; }
      else if ((!a && db || !b && da) && !ring) { const w = shift(k, q); O[i] = [{ c: 'L', w: [(da || db) === 'u' ? w[0] : w.at(-1)] }]; for (const j of (a ?? b).skip) out.add(j); half.set(k, w); k.half = true; any = true; } });
    if (!any) return null; const F = O.flatMap((x, i) => out.has(i) ? [] : x); if (F.length < 2) return []; const z = F[0]; F[0] = { c: 'M', w: [z.w.at(-1)] }; if (ring && z.c === 'C') F.push(z); return [made([...F.map(x => x.c), ...ring ? ['Z'] : []], [...F.map(x => x.w), ...ring ? [[]] : []])];
  });
  for (const [k, w] of half) if (!k.full) addLine(S, w);
  L = L.filter(k => k.full || k.half); if (!L.length) stop('A line goes on over this corner.'); for (const k of L) by.has(k.id) ? by.get(k.id).push(k) : by.set(k.id, [k]);
  // In the plot itself: the arc comes in the place of the corner and of the points before and after it that it passes.
  for (const [id, K] of by) { const P = plotOf(S, id).p, n = P.length, put = new Map(), out = new Set(); for (const k of K) { put.set(k.i[0], arc(k)); k.i.forEach(i => out.add(i)); for (const [i, d] of [[k.i[0], -1], [k.i.at(-1), 1]]) for (let m = (i + d + n) % n, s = 0; s < n && hyp(P[m], k.A) < k.t * 1.02; m = (m + d + n) % n, s++) out.add(m); } set(S, id, P.flatMap((p, i) => put.get(i) ?? (out.has(i) ? [] : [p]))); }
}
const shift = (k, q) => arc(k).map(p => [p[0] + q[0] - k.A[0], p[1] + q[1] - k.A[1]]);

// The square corners that can really become round: no line goes on over them.
export function square(S, ids, r) { const L = corners(S, ids, r); try { if (L.length) round(copy(S), L); } catch (e) { if (!e.say) throw e; } return L.filter(k => k.full || k.half); }

/* ---------- joining, removing ---------- */
// The outline of plots that lie side by side, and the walls between them.
export function unite(L, tol = TOL) {
  const V = [], of = new Map(), R = L.map((P, r) => (area(P) > 0 ? P : [...P].reverse()).map(p => { let b = null, d = tol; for (const v of V) { const e = hyp(v, p); if (e <= (of.get(v) === r ? .01 : d)) { d = e; b = v; } } if (!b) { V.push(b = p); of.set(p, r); } return b; })), key = new Map(V.map((v, i) => [v, i])), E = new Map(), walls = [];
  R.forEach((P, r) => P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (a === b) return; const l = hyp(a, b), M = [[0, a], [1, b]]; for (const v of V) { if (v === a || v === b || of.get(v) === r && !L.some((_, k) => k !== r && R[k].includes(v))) continue; const t = ((v[0] - a[0]) * (b[0] - a[0]) + (v[1] - a[1]) * (b[1] - a[1])) / l / l; if (t > 0 && t < 1 && hyp(mix(a, b, t), v) <= tol) M.push([t, v]); } M.sort((x, y) => x[0] - y[0]); for (let k = 1; k < M.length; k++) { const p = M[k - 1][1], q = M[k][1], me = `${key.get(p)} ${key.get(q)}`, other = `${key.get(q)} ${key.get(p)}`; if (p === q) continue; if (E.has(other)) { E.delete(other); walls.push([p, q]); } else E.set(me, [p, q]); } }));
  const from = new Map(); for (const [p, q] of E.values()) from.has(p) ? from.get(p).push(q) : from.set(p, [q]); const rings = []; for (const [s] of from) while (from.get(s)?.length) { const O = [s]; let p = s, q = from.get(s).pop(); for (let n = 0; q && q !== s && n < 1e4; n++) { O.push(q); const N = from.get(q); if (!N?.length) { q = null; break; } let b = 0; if (N.length > 1) { const a0 = Math.atan2(p[1] - q[1], p[0] - q[0]); let m = 9; N.forEach((x, i) => { const w = ((Math.atan2(x[1] - q[1], x[0] - q[0]) - a0) % 6.283185307 + 6.283185307) % 6.283185307 || 6.29; if (w < m) { m = w; b = i; } }); } p = q; q = N.splice(b, 1)[0]; } if (q && O.length > 2) rings.push(O); }
  const outer = rings.filter(r => area(r) > 4), holes = rings.filter(r => area(r) < -30); return { p: outer.length === 1 ? outer[0] : null, parts: outer.length, holes: holes.length, walls };
}
// Takes the lines away that lie on these walls. A longer line is only cut there.
function wipe(S, walls) {
  if (!walls.length) return; const b = boxOf(walls.flat()); redo(S, b, (s, l) => {
    if (l.f) return null; const W = walls.filter(w => hits(boxOf(w), s.b, S.tol)); if (!W.length) return null; const O = []; let run = [], any = false, a = null; const cutHere = () => { if (run.length > 1) O.push(run); run = []; }, first = s.w[0][0], on = q => W.some(([p, r]) => dist([p, r], q) <= S.tol);
    const line = e => { const n = hyp(a, e); let F = [[0, 1]]; if (n > .01) for (const [p, r] of W) { const T = [p, r].map(q => Math.max(0, Math.min(1, ((q[0] - a[0]) * (e[0] - a[0]) + (q[1] - a[1]) * (e[1] - a[1])) / n / n))).sort((x, y) => x - y); if ((T[1] - T[0]) * n < Math.min(S.tol, n * .8) || T.some(t => dist([p, r], mix(a, e, t)) > S.tol)) continue; F = F.flatMap(([x, y]) => [[x, Math.min(y, T[0])], [Math.max(x, T[1]), y]].filter(([i, j]) => (j - i) * n > .4)); any = true; }
      for (const [x, y] of F) { if (x > 0) { cutHere(); run = [['M', [mix(a, e, x)]]]; } run.push(['L', [mix(a, e, y)]]); if (y < 1) cutHere(); } if (!F.length) cutHere(); if (!run.length) run = [['M', [e]]]; };
    s.c.forEach((c, i) => { const w = s.w[i]; if (c === 'M') { cutHere(); run = [['M', w]]; } else if (c === 'L') line(w[0]); else if (c === 'Z') line(first); else if ([.1, .35, .65, .9].every(t => on(cubic(a, ...w, t)))) { any = true; cutHere(); run = [['M', [w[2]]]]; } else run.push(['C', w]); a = c === 'Z' ? first : w.at(-1); }); cutHere(); if (!any) return null; return O.map(r => made(r.map(x => x[0]), r.map(x => x[1]))).filter(x => pathLong(x) > S.tol * .7);
  });
}
// Bits of a line that are left inside an area: short ones go, and an end that sticks in is cut at the edge.
function tidy(S, P) {
  const most = S.tol * 3, deep = q => within(P, ...q) && dist(P, q) > .15; redo(S, boxOf(P), (s, l) => { if (l.f || shut(s) || s.c.includes('C')) return null; const W = s.w.map(w => w[0]); if (pathLong(s) < most && W.every(q => within(P, ...q) || dist(P, q) <= S.tol) && W.some(deep)) return []; let any = false;
    for (const e of [0, 1]) { if (e) W.reverse(); const q = W[0]; if (W.length > 1 && deep(q) && dist(P, q) < most && !deep(W[1]) && hyp(q, W[1]) > most) { for (let k = 1; k <= 60; k++) { const x = mix(q, W[1], Math.min(1, k * .15 / hyp(q, W[1]))); if (!deep(x)) { W[0] = x; any = true; break; } } } if (e) W.reverse(); } return any ? [lone(W)] : null; });
}
// A plot is gone: what is left of its outline, such as a round corner, goes too when no other plot is there.
function bare(S, P) {
  const b = boxOf(P), N = [...S.plots.values()].filter(q => hits(q.b, b, S.tol)), off = q => dist(P, q) <= S.tol && !N.some(o => dist(o.p, q) <= S.tol);
  redo(S, b, (s, l) => { if (l.f || shut(s) && !s.w.flat().some(off)) return null; const O = []; let run = [], any = false, a = null; const first = s.w[0][0], end = () => { if (run.length > 1) O.push(run); run = []; };
    s.c.forEach((c, i) => { const w = s.w[i], e = c === 'Z' ? first : w.at(-1); if (c === 'M') { end(); run = [['M', w]]; } else { const T = [.1, .35, .65, .9].map(t => c === 'C' ? cubic(a, ...w, t) : mix(a, e, t)); if (hyp(a, e) > .01 && T.every(off)) { any = true; end(); run = [['M', [e]]]; } else run.push(c === 'Z' ? ['L', [e]] : [c, w]); } a = e; }); end(); return any ? O.map(r => made(r.map(x => x[0]), r.map(x => x[1]))).filter(x => pathLong(x) > S.tol * .7) : null; });
}
// The edges of a plot that no other plot has.
function own(S, id, P) { const b = boxOf(P), N = [...S.plots.values()].filter(q => q.id !== id && hits(q.b, b, S.tol)).map(q => sharp(S, q.p).Q), W = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], M = [a, ...N.flatMap(q => between(q, a, b, S.tol)).sort((x, y) => hyp(a, x) - hyp(a, y)), b]; for (let k = 1; k < M.length; k++) if (hyp(M[k - 1], M[k]) > .3 && !N.some(q => [.25, .5, .75].every(t => dist(q, mix(M[k - 1], M[k], t)) <= S.tol))) W.push([M[k - 1], M[k]]); }); return W; }

/* ---------- something new ---------- */
const cross = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
export const knotted = P => P.some((p, i) => P.some((q, j) => j > i + 1 && !(i === 0 && j === P.length - 1) && cross(p, P[(i + 1) % P.length], q, P[(j + 1) % P.length])));
// The plots that an area would lie on, more than only at the edge.
export function under(S, P, but) { const b = boxOf(P), deep = (Q, x, y) => within(Q, x, y) && dist(Q, [x, y]) > S.tol * 1.4, along = Q => Q.flatMap((p, i) => { const n = Q[(i + 1) % Q.length], k = Math.max(1, Math.ceil(hyp(p, n) / 8)); return Array.from({ length: k }, (_, j) => mix(p, n, j / k)); }), A = along(P), O = []; for (const o of S.plots.values()) if (o.id !== but && hits(o.b, b)) { const mid = [(o.b[0] + o.b[2]) / 2, (o.b[1] + o.b[3]) / 2]; if (A.some(q => deep(o.p, ...q)) || along(o.p).some(q => deep(P, ...q)) || within(o.p, ...mid) && deep(P, ...mid)) O.push(o); } return O; }
const okArea = P => { if (P.length < 3 || size(P) < 6) stop('This is too small.'); if (knotted(P)) stop('The lines cross each other.'); };
// A road as an area: its middle line with a width.
export function band(L, w) { const N = L.slice(1).map((p, i) => { const l = hyp(L[i], p) || 1; return [-(p[1] - L[i][1]) / l, (p[0] - L[i][0]) / l]; }), side = s => L.map((p, i) => { const a = N[i - 1] ?? N[i], b = N[i] ?? N[i - 1], m = [a[0] + b[0], a[1] + b[1]], q = Math.max(.35, (m[0] * m[0] + m[1] * m[1]) / 2); return [p[0] + m[0] / q * s * w / 2, p[1] + m[1] / q * s * w / 2]; }); const P = [...side(1), ...side(-1).reverse()]; return area(P) > 0 ? P : P.reverse(); }
// An area that is a little bigger on all sides.
function wider(P, by) { const s = area(P) > 0 ? by : -by; return P.map((p, i) => { const a = unit(P[(i + P.length - 1) % P.length], p), b = unit(p, P[(i + 1) % P.length]), m = [a[1] + b[1], -a[0] - b[0]], q = Math.max(.5, (m[0] * m[0] + m[1] * m[1]) / 2); return [p[0] + m[0] / q * s, p[1] + m[1] / q * s]; }); }
// One more white area. All of them turn the same way round.
function paint(S, p) { const big = S.had.reduce((m, r) => { const n = area(r.p); return Math.abs(n) > Math.abs(m) ? n : m; }, 1); S.white.push(((area(p) > 0) === (big > 0) ? p : [...p].reverse()).map(pt)); }
function road(S, c) {
  if (!S.roads) stop('Here everything between the blocks is road already.'); const L = c.p; if (L.length < 2) stop('A road needs two points.'); const P = band(L, c.w), at = nearby(S), O = new Set(); for (const s of [L, ...[1, -1].map(k => P.slice(k > 0 ? 0 : L.length, k > 0 ? L.length : 2 * L.length))]) for (let i = 1; i < s.length; i++) { const n = Math.ceil(hyp(s[i - 1], s[i]) / 4); for (let k = 0; k <= n; k++) { const q = mix(s[i - 1], s[i], k / n); for (const o of at(...q)) if (within(o.p, ...q) && dist(o.p, q) > S.tol * 1.4) O.add(o.id); } } if (O.size) stop('The road runs over a plot. To go through it, split the plot on both sides of the road and remove the part between.');
  const add = p => paint(S, p), b = boxOf(P), near = [...S.had, ...S.white.map(p => ({ p, b: boxOf(p) }))].filter(r => hits(r.b, b, c.r + 2)), isRoad = q => { let n = 0; for (const r of near) if (within(r.p, ...q)) n += area(r.p) > 0 ? 1 : -1; return n !== 0; };
  const E = []; if (c.r > 0) for (const r of near) r.p.forEach((p, i) => { const n = r.p[(i + 1) % r.p.length]; if (hyp(p, n) > .01 && hits(boxOf([p, n]), b, 1)) E.push([p, n]); });
  add(P); for (const f of fillets(P, E, c.r)) if (!isRoad(f.q)) add(f);
}
// Round corners where the edge of a new road meets the edge of a road that is there. R: the edges near it, as lines. Every corner is a small white piece.
export function fillets(P, R, r) { const O = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; for (const [c, d] of R) { if (!cross(a, b, c, d)) continue; const l = hyp(a, b), m = hyp(c, d), z = ((b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0])), t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / z, X = mix(a, b, t);
  for (const [e, f] of [[a, 1], [b, 1]]) for (const g of [c, d]) { const u = [(e[0] - X[0]) / (hyp(e, X) || 1), (e[1] - X[1]) / (hyp(e, X) || 1)], v = [(g[0] - X[0]) / (hyp(g, X) || 1), (g[1] - X[1]) / (hyp(g, X) || 1)], q = [X[0] + (u[0] + v[0]) * .7, X[1] + (u[1] + v[1]) * .7]; if (within(P, ...q)) continue; const k = u[0] * v[0] + u[1] * v[1], half = Math.sqrt((1 - k) / (1 + k + 1e-9)), T = Math.min(r / half, hyp(e, X) * .9, hyp(g, X) * .9); if (T < .5 || k > .95 || k < -.95) continue; O.push({ X, e, g, q, P: [X, ...arc({ A: X, u, v, t: T, R: T * half, c: k })] }); } } } return O.map(o => area(o.P) > 0 ? { ...o } : { ...o, P: [...o.P].reverse() }).map(o => Object.assign(o.P, { q: o.q })); }

/* ---------- one change ---------- */
export function apply(was, c) {
  const S = copy(was); S.near = S.eye = null;
  if (c.k === 'move') bend(S, c.id, c.p);
  else if (c.k === 'round') round(S, c.at ? corners(was, [c.id], c.r).filter(k => hyp(k.A, c.at) <= .5) : corners(was, c.ids ?? null, c.r));
  else if (c.k === 'join') { const L = c.ids.map(id => plotOf(S, id)), U = unite(L.map(o => sharp(S, o.p).Q), S.tol); if (L.length < 2 || !U.p) stop('These plots do not touch each other.'); if (U.holes) stop('Something is left in the middle of these plots.'); wipe(S, U.walls); for (const o of L) if (o.id !== c.keep) drop(S, o.id); set(S, c.keep, U.p); tidy(S, U.p); }
  else if (c.k === 'split') { const o = plotOf(S, c.id), P = divide(o.p, c.lines); if (!P || P.length !== c.parts.length) stop('One of the lines does not go through the plot any more.'); P.forEach((p, i) => i ? set(S, c.parts[i].id, p, { f: o.f, h: true, en: c.parts[i].en, dv: c.parts[i].dv, like: c.id }) : set(S, c.id, p)); for (const [a, b, d, e] of c.lines) addLine(S, [[a, b], [d, e]], { cut: c.n }); }
  else if (c.k === 'gone') { const { Q } = sharp(S, plotOf(S, c.id).p); if (c.to) plotOf(S, c.to); const P0 = plotOf(S, c.id).p; wipe(S, own(S, c.id, Q)); drop(S, c.id); bare(S, P0); tidy(S, Q);
    // The white around the plots beside it covers most of its place. The rest becomes white too, so that no sliver of land stays. A big plot becomes land.
    if (S.roads && size(P0) * S.u * S.u < 1200) paint(S, wider(P0, .4 / S.u)); }
  else if (c.k === 'block') { okArea(c.p); const U = under(S, c.p); if (U.length) stop('This lies on another plot.'); set(S, c.id, c.p, { f: '#ffffff', h: size(c.p) * S.u * S.u < 900 }); addLine(S, c.p, {}, true); }
  else if (c.k === 'green') { okArea(c.p); addLine(S, c.p, { f: S.green, e: 2 }, true); }
  else if (c.k === 'road') road(S, c);
  else if (c.k === 'strike') { const X = new Map(); for (const [i, h] of c.s) X.has(i) ? X.get(i).add(h) : X.set(i, new Set([h])); let n = 0; S.lines = S.lines.map((l, i) => { if (!X.has(i) || !l.S) return l; const O = l.S.filter(s => { const g = X.get(i).has(nameOf(s)); if (g) n++; return !g; }); return O.length === l.S.length ? l : { ...l, S: O, new: true }; }); if (n < c.s.length) stop('A line of this change is not on the map any more.'); }
  else stop('This change is not known.');
  return S;
}
// The name of a stroke: what it looks like, not its place in the list.
export const nameOf = s => s.n ??= hash(s.t ?? s.w.map(w => w.map(p => p.map(v => Math.round(v * 10)))));
// All changes, one after the other. bad: the numbers of the changes that do not fit the map any more. They are left out.
export function play(S0, L, whole) {
  let S = S0; const bad = [], touched = new Set(); L.forEach((c, i) => { try { if (!c.ok) for (const [id, h] of Object.entries(c.b ?? {})) if (S0.base.has(id) ? hash(S0.base.get(id)) !== h : true) stop('Someone changed this part of the map since then.'); S = apply(S, c); for (const id of S.touched) touched.add(id); } catch (e) { if (whole || !e.say) throw e; bad.push([i, e.message]); } }); return { S, bad, touched };
}
// What the change looked at: how these plots were before anything was changed.
export const basis = S => Object.fromEntries([...S.touched].map(id => [id, hash(S.base.get(id))]));
// What came from the phone is only used when it has this form.
export function proper(c) {
  const n = v => Number.isFinite(v) && Math.abs(v) < 1e6, P = (L, a, b = 4000) => Array.isArray(L) && L.length >= a && L.length <= b && L.every(p => Array.isArray(p) && p.length === 2 && p.every(n)), id = v => typeof v === 'string' && /^[pn][\w-]{1,30}$/.test(v), fresh = v => typeof v === 'string' && /^n[\w-]{4,30}$/.test(v), ids = (L, a) => Array.isArray(L) && L.length >= a && L.length <= 6000 && L.every(id) && new Set(L).size === L.length, r = v => n(v) && v > 0 && v < 200, word = v => v == null || typeof v === 'string' && v.length <= 200;
  if (!c || typeof c !== 'object' || JSON.stringify(c.b ?? {}).length > 4e5) return false;
  return { move: () => id(c.id) && P(c.p, 3), round: () => r(c.r) && (c.at ? id(c.id) && P([c.at], 1) : c.ids === undefined || ids(c.ids, 1)), join: () => ids(c.ids, 2) && c.ids.length <= 40 && c.ids.includes(c.keep), split: () => id(c.id) && Array.isArray(c.lines) && c.lines.length > 0 && c.lines.length <= 20 && c.lines.every(l => Array.isArray(l) && l.length === 4 && l.every(n)) && Array.isArray(c.parts) && c.parts.every((p, i) => word(p?.en) && word(p?.dv) && (!i || fresh(p.id))) && typeof c.n === 'string', gone: () => id(c.id) && (c.to == null || id(c.to) && c.to !== c.id), block: () => fresh(c.id) && P(c.p, 3, 400), green: () => P(c.p, 3, 400), road: () => P(c.p, 2, 200) && r(c.w) && (c.r === 0 || r(c.r)), strike: () => Array.isArray(c.s) && c.s.length > 0 && c.s.length <= 3000 && c.s.every(x => Array.isArray(x) && Number.isInteger(x[0]) && x[0] >= 0 && typeof x[1] === 'string') }[c.k]?.() ?? false;
}

/* ---------- find faults ---------- */
// Where an open line lies: 'road' on a road and of no block, 'double' beside an edge that is there, 'free' somewhere else, null when it is the edge of plots or lies on them.
const eye = S => S.eye ??= { at: nearby(S), wide: grid([...S.plots.values()], o => o.b, 40) };
export function lying(S, s) {
  if (s.c.length < 2 || shut(s)) return null; const m = 1 / S.u; if (pathLong(s) < 8 * m) return null; const { at, wide } = eye(S), W = walk(s, 6); let on = 0, twin = 0, road = 0;
  const near = (q, r) => { let d = 1e9, w = null; for (const o of at(...q)) if (hits(o.b, [...q, ...q], r)) { if (within(o.p, ...q)) w = o.id; const e = dist(o.p, q); if (e < d) d = e; } return { d, w }; }, beside = (q, d) => { for (const s of [1, -1]) { let hit = false; for (let k = 3; k <= 30 && !hit; k += 3) { const x = q[0] + d[0] * k * s, y = q[1] + d[1] * k * s; hit = wide(x, y).some(o => x >= o.b[0] && x <= o.b[2] && y >= o.b[1] && y <= o.b[3] && within(o.p, x, y)); } if (!hit) return false; } return true; };
  W.forEach((q, j) => { const e = near(q, 6); if (e.d <= S.tol || e.w) return void on++; const u = unit(W[Math.max(0, j - 1)], W[Math.min(W.length - 1, j + 1)]); if (e.d <= 2.2 * m) twin++; if (beside(q, [-u[1], u[0]])) road++; });
  return on > W.length * .5 ? null : twin > W.length * .6 ? 'double' : road > W.length * .7 ? 'road' : 'free';
}
// It only shows them. lines: on a road and of no block. double: beside an edge that is there. gaps: a narrow strip between two plots.
export function faults(S) {
  const at = nearby(S), O = { lines: [], double: [], gaps: [], corners: square(S) }, m = 1 / S.u;
  S.lines.forEach((l, i) => { if (!l.S || l.f || !l.s || l.cut) return; for (const s of l.S) { const k = lying(S, s); if (k === 'double') O.double.push({ i, s, n: pathLong(s) * S.u }); else if (k === 'road') O.lines.push({ i, s, n: pathLong(s) * S.u }); } });
  const had = new Set(); for (const o of S.plots.values()) { const n = o.p.length; o.p.forEach((a, i) => { const b = o.p[(i + 1) % n]; if (hyp(a, b) < 5) return; for (const e of at(...mix(a, b, .5))) { if (e.id === o.id || !hits(e.b, [...a, ...a], 4) || !hits(e.b, [...b, ...b], 4) || had.has(`${e.id} ${o.id} `)) continue; const M = dist(e.p, mix(a, b, .5)); if (M <= S.tol || M > 1.2 * m) continue; const D = [a, mix(a, b, .3), mix(a, b, .7), b].map(q => onEdge(e.p, ...q)); if (D.some(d => d.d <= S.tol || d.d > 1.2 * m) || D.some((d, k) => within(e.p, ...[a, mix(a, b, .3), mix(a, b, .7), b][k])) || hyp([D[0].x, D[0].y], [D[3].x, D[3].y]) < 3) continue; had.add(`${o.id} ${e.id} `); O.gaps.push({ id: o.id, with: e.id, i, j: (i + 1) % n, a, b, to: [[D[0].x, D[0].y], [D[3].x, D[3].y]], d: Math.max(...D.map(d => d.d)) * S.u }); } }); } return O;
}
export { snap, within, onEdge, size, divide, area };
export const sharpOf = (S, P) => sharp(S, P).Q;
