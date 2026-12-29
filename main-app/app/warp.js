// Is a drawing right in its size and shape? The drives over it say so, together with the roads of the open map.
// A drive runs along a road, so it must run between the plots. When it does not, the parts of the drawing are moved, turned and stretched until it does.
// A part is a group of blocks that stand beside each other and in the same direction. Everything here is in metres and only worked out. A person decides if it is used (learn.js).
const CELL = 20; // metres
// The middle of every road of a drawing: from the side of a plot to the next block. S: rings in metres. Gives [[x, y, dx, dy, ring]].
export function middles(S) {
  const m = new Map(), put = (e, x, y) => { const k = x * 65536 + y; m.has(k) ? m.get(k).push(e) : m.set(k, [e]); }, O = [];
  S.forEach((p, s) => p.forEach((a, i) => { const b = p[(i + 1) % p.length], e = [a[0], a[1], b[0] - a[0], b[1] - a[1], s]; for (let x = Math.floor(Math.min(a[0], b[0]) / CELL); x <= Math.floor(Math.max(a[0], b[0]) / CELL); x++) for (let y = Math.floor(Math.min(a[1], b[1]) / CELL); y <= Math.floor(Math.max(a[1], b[1]) / CELL); y++) put(e, x, y); }));
  const hit = (x, y, n, s) => { let d = 18, seen = new Set(); const x1 = x + n[0] * 18, y1 = y + n[1] * 18; for (let a = Math.floor(Math.min(x, x1) / CELL); a <= Math.floor(Math.max(x, x1) / CELL); a++) for (let b = Math.floor(Math.min(y, y1) / CELL); b <= Math.floor(Math.max(y, y1) / CELL); b++) for (const e of m.get(a * 65536 + b) ?? []) { if (e[4] === s || seen.has(e)) continue; seen.add(e); const q = n[0] * e[3] - n[1] * e[2]; if (Math.abs(q) < 1e-9) continue; const r = ((e[0] - x) * e[3] - (e[1] - y) * e[2]) / q, t = ((e[0] - x) * n[1] - (e[1] - y) * n[0]) / q; if (t >= 0 && t <= 1 && r > -.5 && r < d) d = r; } return d; };
  S.forEach((p, s) => { let area = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; }); const w = area > 0 ? 1 : -1;
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 6) return; const dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l, n = [dy * w, -dx * w], k = Math.max(1, Math.round(l / 8)); for (let j = 0; j < k; j++) { const f = (j + .5) / k, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, d = hit(x + n[0] * .3, y + n[1] * .3, n, s) + .3; if (d > 3.5 && d < 16) O.push([x + n[0] * d / 2, y + n[1] * d / 2, dx, dy, s]); } }); });
  return O;
}
const key = (x, y) => Math.floor(x / 30) * 65536 + Math.floor(y / 30), put9 = (m, k, v) => { m.has(k) ? m.get(k).push(v) : m.set(k, [v]); };
export const netOf = L => { const m = new Map(); for (const e of L) put9(m, key(e[0], e[1]), e); return m; };
// Spots along a road: [x, y, dx, dy, weight].
export function spots(P, w, step = 8) { const O = []; for (let i = 1; i < P.length; i++) { const u = P[i][0] - P[i - 1][0], v = P[i][1] - P[i - 1][1], l = Math.hypot(u, v); if (l < .5) continue; const n = Math.max(1, Math.round(l / step)); for (let k = 0; k < n; k++) O.push([P[i - 1][0] + u * (k + .5) / n, P[i - 1][1] + v * (k + .5) / n, u / l, v / l, w]); } return O; }
// The nearest road that runs the same way, or null. m: from netOf.
function near(m, x, y, dx, dy, r) { let b = null, bd = r; const R = Math.ceil(r / 30), cx = Math.floor(x / 30), cy = Math.floor(y / 30); for (let i = cx - R; i <= cx + R; i++) for (let j = cy - R; j <= cy + R; j++) { const L = m.get(i * 65536 + j); if (L) for (const e of L) { const u = x - e[0], v = y - e[1]; if (Math.abs(u * e[2] + v * e[3]) > 8) continue; const d = Math.abs(u * e[3] - v * e[2]); if (d < bd && Math.abs(dx * e[3] - dy * e[2]) < .2) { bd = d; b = e; } } } return b && { e: b, d: bd }; }

/* ---------- the parts of a drawing ---------- */
// B: the blocks, each a list of rings in metres. Gives for every block the number of its part.
export function partsOf(B) {
  const I = B.map(L => { const b = [1e12, 1e12, -1e12, -1e12]; let c = 0, s = 0; for (const p of L) p.forEach((a, i) => { const q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]), t = 4 * Math.atan2(q[1] - a[1], q[0] - a[0]); if (l > 6) { c += l * Math.cos(t); s += l * Math.sin(t); } b[0] = Math.min(b[0], a[0]); b[1] = Math.min(b[1], a[1]); b[2] = Math.max(b[2], a[0]); b[3] = Math.max(b[3], a[1]); }); return { b, t: Math.atan2(s, c), n: L.length }; });
  const up = B.map((_, i) => i), top = i => { while (up[i] !== i) i = up[i]; return i; }, gap = (a, b) => Math.hypot(Math.max(a[0] - b[2], b[0] - a[2], 0), Math.max(a[1] - b[3], b[1] - a[3], 0)), turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) / 4;
  for (let i = 0; i < I.length; i++) for (let j = i + 1; j < I.length; j++) if (gap(I[i].b, I[j].b) < 45 && turn(I[i].t, I[j].t) < .07) up[top(i)] = top(j);
  // A small group goes with its nearest neighbour.
  for (let k = 0; k < 60; k++) { const n = new Map(); I.forEach((b, i) => n.set(top(i), (n.get(top(i)) ?? 0) + b.n)); const s = [...n].filter(([, c]) => c < 40).sort((a, b) => a[1] - b[1])[0]; if (!s || n.size < 2) break; let b = -1, bd = 1e12; I.forEach((x, i) => { if (top(i) === s[0]) I.forEach((y, j) => { if (top(j) !== s[0]) { const d = gap(x.b, y.b) + 200 * turn(x.t, y.t); if (d < bd) { bd = d; b = j; } } }); }); up[s[0]] = top(b); }
  const no = new Map(); return I.map((_, i) => { const t = top(i); if (!no.has(t)) no.set(t, no.size); return no.get(t); });
}

/* ---------- where a part belongs ---------- */
// T: [a, b, c, d, x, y] around the middle m of the part: a stretch and a turn, then a move.
export const use = (T, m, x, y) => [m[0] + T[0] * (x - m[0]) + T[1] * (y - m[1]) + T[4], m[1] + T[2] * (x - m[0]) + T[3] * (y - m[1]) + T[5]];
export const unuse = (T, m, x, y) => { const u = x - m[0] - T[4], v = y - m[1] - T[5], d = T[0] * T[3] - T[1] * T[2]; return [m[0] + (T[3] * u - T[1] * v) / d, m[1] + (T[0] * v - T[2] * u) / d]; };
export const SAME = [1, 0, 0, 1, 0, 0];
const wayOf = (T, dx, dy) => { const u = T[0] * dx + T[1] * dy, v = T[2] * dx + T[3] * dy, l = Math.hypot(u, v); return [u / l, v / l]; };
// Where the plots of a part are, in squares of 4 m: 1 inside a plot, 3 deep inside, 2 beside one. A road through a plot is wrong.
export function floor(S) {
  let x0 = 1e12, y0 = 1e12, x1 = -1e12, y1 = -1e12; for (const p of S) for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } x0 -= 16; y0 -= 16; const w = Math.ceil((x1 - x0) / 4) + 5, h = Math.ceil((y1 - y0) / 4) + 5, A = new Uint8Array(w * h);
  for (const p of S) { let a = 1e12, b = -1e12; for (const q of p) { a = Math.min(a, q[1]); b = Math.max(b, q[1]); } for (let j = Math.floor((a - y0) / 4); j <= (b - y0) / 4; j++) { const y = y0 + j * 4 + 2, X = []; for (let i = 0, k = p.length - 1; i < p.length; k = i++) if ((p[i][1] > y) !== (p[k][1] > y)) X.push(p[k][0] + (y - p[k][1]) / (p[i][1] - p[k][1]) * (p[i][0] - p[k][0])); X.sort((m, n) => m - n); for (let i = 0; i + 1 < X.length; i += 2) for (let k = Math.ceil((X[i] - x0 - 2) / 4); k <= (X[i + 1] - x0 - 2) / 4; k++) A[j * w + k] = 1; } }
  const near = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (A[j * w + i] !== 1) { let hit = false; for (let b = -3; b <= 3 && !hit; b++) for (let a = -3; a <= 3; a++) if (A[(j + b) * w + i + a] === 1 && j + b >= 0 && j + b < h && i + a >= 0 && i + a < w) { hit = true; break; } if (hit) near.push(j * w + i); } for (const i of near) A[i] = 2; const deep = []; for (let i = w; i < A.length - w; i++) if (A[i] === 1 && [i - 1, i + 1, i - w, i + w, i - w - 1, i - w + 1, i + w - 1, i + w + 1].every(k => A[k] === 1)) deep.push(i); for (const i of deep) A[i] = 3;
  return { x0, y0, w, h, A };
}
const cuts = (T, m, F, C, deep = false) => { let a = 0, b = 0; for (const e of C) { const [x, y] = unuse(T, m, e[0], e[1]), i = Math.floor((x - F.x0) / 4), j = Math.floor((y - F.y0) / 4); if (i < 0 || j < 0 || i >= F.w || j >= F.h) continue; const v = F.A[j * F.w + i]; if (v === 3 || v === 1 && !deep) a++; else if (v) b++; } return a / (a + b || 1); };
// How badly the roads of a part fit: in both directions, 12 m at the most. M: its road middles, R: the roads (open map and drives), D: only the drives, as spots.
// mid: also the middle mistake of its roads, and how many of them fit.
export function misfit(T, m, M, R, D, G, most = 12, mid = false) {
  let a = 0, b = 0, w = 0; const Z = []; for (const e of M) { const [x, y] = use(T, m, e[0], e[1]), [dx, dy] = wayOf(T, e[2], e[3]), d = near(R, x, y, dx, dy, most)?.d ?? most; a += d; if (mid) Z.push(d); }
  for (const e of D) { const [x, y] = unuse(T, m, e[0], e[1]); b += (near(G, x, y, ...wayOf([T[3], -T[1], -T[2], T[0]], e[2], e[3]), most)?.d ?? most) * e[4]; w += e[4]; } return { roads: M.length ? a / M.length : most, drives: w ? b / w : null, ...mid && { mid: Z.sort((x, y) => x - y)[Z.length >> 1] ?? most, good: Z.filter(d => d < 4).length / (Z.length || 1) } };
}
function better(T, m, M, R, D, G, r, free) {
  const A = Array.from({ length: 6 }, () => new Float64Array(7)), add = (J, z, w) => { for (let i = 0; i < 6; i++) { for (let j = 0; j < 6; j++) A[i][j] += w * J[i] * J[j]; A[i][6] += w * J[i] * z; } }, S = 200; let n = 0;
  const take = (u, v, x, y, e, d, w) => { const nx = -e[3], ny = e[2], z = (e[0] - x) * nx + (e[1] - y) * ny; w /= 1 + (d / 5) ** 2; n += w; add([nx * u / S, nx * v / S, ny * u / S, ny * v / S, nx, ny], z, w); };
  for (const e of M) { const [x, y] = use(T, m, e[0], e[1]), f = near(R, x, y, ...wayOf(T, e[2], e[3]), r); if (f) take(e[0] - m[0], e[1] - m[1], x, y, f.e, f.d, 1); }
  for (const e of D) { const [u, v] = unuse(T, m, e[0], e[1]), f = near(G, u, v, ...wayOf([T[3], -T[1], -T[2], T[0]], e[2], e[3]), r); if (!f) continue; const [x, y] = use(T, m, f.e[0], f.e[1]), [dx, dy] = wayOf(T, f.e[2], f.e[3]); take(f.e[0] - m[0], f.e[1] - m[1], x, y, [e[0], e[1], dx, dy], f.d, e[4]); }
  if (n < 8) return T; // A stretch to one side only needs more proof than a turn or a new size.
  const k = n * free, now = T; add([1, 0, 0, -1, 0, 0], -(now[0] - now[3]) * S, k); add([0, 1, 1, 0, 0, 0], -(now[1] + now[2]) * S, k); for (let i = 0; i < 4; i++) add([0, 1, 2, 3, 4, 5].map(j => +(j === i)), -(now[i] - (i % 3 ? 0 : 1)) * S, n * free * .1); for (let i = 0; i < 6; i++) A[i][i] += 1e-6;
  for (let i = 0; i < 6; i++) { let p = i; for (let j = i + 1; j < 6; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; for (let j = 0; j < 6; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let q = i; q < 7; q++) A[j][q] -= f * A[i][q]; } } const v = A.map((L, i) => L[6] / L[i]);
  return [T[0] + v[0] / S, T[1] + v[1] / S, T[2] + v[2] / S, T[3] + v[3] / S, T[4] + v[4], T[5] + v[5]];
}
const full = (s, cut) => (s.drives === null ? s.roads : (s.roads + s.drives) / 2) + 12 * cut;
// The best place for one part. rest: lets the server answer others in between.
// S: its plots, M: the middles of its roads, L: the spots of the open roads, D: the spots of the drives.
export async function placePart(S9, M, L9, D, rest) {
  const m = [0, 1].map(k => M.reduce((s, e) => s + e[k], 0) / M.length), G = netOf(M), R = netOf([...L9, ...D]), box = S9.flat().reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e12, 1e12, -1e12, -1e12]), C = [...L9, ...D].filter(e => e[0] > box[0] - 90 && e[0] < box[2] + 90 && e[1] > box[1] - 90 && e[1] < box[3] + 90), Fl = floor(S9), few = (L, n) => L.length <= n ? L : L.filter((_, i) => i * n % L.length < n), F = few(M, 130), E = few(D, 90), Q = few(C, 350), S = [];
  for (let t = -15; t <= 15; t += 3) { const c = Math.cos(t * Math.PI / 180), s = Math.sin(t * Math.PI / 180); for (let x = -72; x <= 72; x += 9) for (let y = -72; y <= 72; y += 9) { if (Math.hypot(x, y) > 75) continue; const T = [c, -s, s, c, x, y], f = full(misfit(T, m, F, R, E, G), cuts(T, m, Fl, Q)); S.push({ T, f, g: f + Math.hypot(x, y) / 75 * .4 + Math.abs(t) / 15 * .3 }); } await rest(); }
  S.sort((a, b) => a.g - b.g); const O = []; for (const s of S) { if (O.length > 7) break; if (O.some(o => Math.hypot(o.T0[4] - s.T[4], o.T0[5] - s.T[5]) < 12 && Math.abs(o.T0[1] - s.T[1]) < .06)) continue; let T = s.T; for (const [r, k] of [[22, 3], [20, 3], [18, 1], [16, .3], [14, .1], [12, .05], [12, .05], [10, .05], [8, .05], [8, .05], [8, .05], [8, .05]]) T = better(T, m, M, R, D, G, r, k); const f = misfit(T, m, M, R, D, G); const cut = cuts(T, m, Fl, C); O.push({ T0: s.T, T, ...f, cut, f: full(f, cut) + Math.hypot(T[4], T[5]) / 75 * .4 }); await rest(); }
  O.sort((a, b) => a.f - b.f); const b = O[0], other = O.find(o => Math.hypot(o.T[4] - b.T[4], o.T[5] - b.T[5]) > 12); return { m, T: b.T, before: { ...misfit(SAME, m, M, R, D, G, 12, true), cut: cuts(SAME, m, Fl, D, true) }, after: { ...misfit(b.T, m, M, R, D, G, 12, true), cut: cuts(b.T, m, Fl, D, true) }, lead: other ? other.f - b.f : 9 };
}

/* ---------- a whole drawing, piece by piece ---------- */
// Every spot goes with the part it stands on or beside. Between two parts it goes with both, more with the nearer one, so a cable from one to the other stays whole.
// P: [{ m, T, S }] parts with their plots, one of them may stay as it is (T = SAME). back: the way back, S are then the plots as they are now.
export function mover(P, back) {
  if (P.length === 1) { const { T, m } = P[0], go = back ? unuse : use; return (x, y) => go(T, m, x, y); }
  if (back) { // The same way back: look for the spot that came here.
    const guess = spread(P, unuse), go = spread(P.map(p => ({ ...p, S: p.S.map(r => r.map(q => unuse(p.T, p.m, ...q))) })), use); return (x, y) => { const g = guess(x, y); let p = g; for (let k = 0; k < 60; k++) { const q = go(...p), a = x - q[0], b = y - q[1]; if (Math.hypot(a, b) < 1e-4) return p; p = [p[0] + a * .8, p[1] + b * .8]; } return g; };
  } return spread(P, use);
}
function spread(P, go) {
  const L = P.flatMap((p, i) => p.S.map(r => { const b = r.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e12, 1e12, -1e12, -1e12]); return { i, r, b }; }));
  const edge = (r, x, y) => { let d = 1e12, on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[j], u = r[i][0] - a, v = r[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(x - a - u * t, y - b - v * t)); if ((b > y) !== (r[i][1] > y) && x < u * (y - b) / v + a) on = !on; } return on ? 0 : d; };
  return (x, y) => { const D = P.map(() => 1e12); for (const l of L) { const q = Math.hypot(Math.max(l.b[0] - x, 0, x - l.b[2]), Math.max(l.b[1] - y, 0, y - l.b[3])); if (q >= D[l.i]) continue; const d = q > 400 ? q : edge(l.r, x, y); if (d < D[l.i]) D[l.i] = d; } let w = 0, a = 0, b = 0; P.forEach((p, i) => { const k = 1 / (D[i] ** 4 + 1e-9), [u, v] = go(p.T, p.m, x, y); w += k; a += k * u; b += k * v; }); return [a / w, b / w]; };
}
