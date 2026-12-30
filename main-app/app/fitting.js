// Bends a drawing until it lies where people really stood and drove. Only works it out, nothing is saved here (fit.js does that).
// Everything is in metres. "drawn" is a spot on the drawing as it is now, "real" is where the GPS says that it is. real = drawn + move.
// 1. findRoad: which drawn road is it that somebody drove? It follows the whole drive, so a road that is 40 m off is found by its bends and its neighbours.
// 2. field: a smooth move for every spot, from the points and the roads. Far from both it fades away.
// 3. every block moves, turns, skews and changes its size as one, so walls stay straight and plots stay together.
export const FIT = { cell: 2, step: 8, grid: 4, reach: 64, lane: 2.5, keep: 24, most: 700, small: 1.5 };
const LONG = [14, 300], SHORT = [7, 110], S0 = Math.hypot(LONG[0], SHORT[0]), rest = () => new Promise(r => setImmediate(r));
const boxOf = P => { let a = 1e12, b = 1e12, c = -1e12, d = -1e12; for (const [x, y] of P) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };

/* ---------- where the plots are ---------- */
// Squares of 2 m. In a plot: how deep (up to 12 m), outside: how far from the next plot, as a negative number (up to 60 m).
export function ground(S) {
  const C = FIT.cell, [a, b, c, d] = boxOf(S.flat()), x0 = a - 80, y0 = b - 80, w = Math.ceil((c - a + 160) / C), h = Math.ceil((d - b + 160) / C), In = new Uint8Array(w * h);
  for (const p of S) { let lo = 1e12, hi = -1e12; for (const q of p) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); } for (let j = Math.floor((lo - y0) / C); j <= (hi - y0) / C; j++) { const y = y0 + (j + .5) * C, X = []; for (let i = 0, k = p.length - 1; i < p.length; k = i++) if ((p[i][1] > y) !== (p[k][1] > y)) X.push(p[k][0] + (y - p[k][1]) / (p[i][1] - p[k][1]) * (p[i][0] - p[k][0])); X.sort((m, n) => m - n); for (let i = 0; i + 1 < X.length; i += 2) for (let k = Math.ceil((X[i] - x0) / C - .5); k <= (X[i + 1] - x0) / C - .5; k++) In[j * w + k] = 1; } }
  // A hair between two plots of one block is no road.
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (!In[k] && (In[k - 1] === 1 && In[k + 1] === 1 || In[k - w] === 1 && In[k + w] === 1)) In[k] = 2; }
  const far = on => { const D = new Uint8Array(w * h).fill(255); for (let k = 0; k < D.length; k++) if (!!In[k] !== on) D[k] = 0; const s = 5, g = 7; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; let v = D[k]; if (!v) continue; if (i) v = Math.min(v, D[k - 1] + s); if (j) { v = Math.min(v, D[k - w] + s); if (i) v = Math.min(v, D[k - w - 1] + g); if (i < w - 1) v = Math.min(v, D[k - w + 1] + g); } D[k] = v; } for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; let v = D[k]; if (!v) continue; if (i < w - 1) v = Math.min(v, D[k + 1] + s); if (j < h - 1) { v = Math.min(v, D[k + w] + s); if (i < w - 1) v = Math.min(v, D[k + w + 1] + g); if (i) v = Math.min(v, D[k + w - 1] + g); } D[k] = v; } return D; };
  const A = far(true), B = far(false), Z = new Float32Array(w * h); for (let k = 0; k < Z.length; k++) Z[k] = In[k] ? A[k] / 5 * C : -B[k] / 5 * C;
  const at = (x, y) => { const i = Math.floor((x - x0) / C), j = Math.floor((y - y0) / C); return i < 0 || j < 0 || i >= w || j >= h ? -102 : Z[j * w + i]; }; return { at, box: [a, b, c, d] };
}
// A main road is wide, so a lane between two blocks is not it.
const broad = z => z > 0 ? wrong(z) : z > -6 ? .4 * (1 + z / 6) : wrong(z);
// How wrong it is to drive at such a spot: deep in a plot is worst. Far from every plot is a little wrong, because the roads of a drawing run along plots.
const wrong = z => z > 0 ? Math.min(1, .35 + z * .13) : z > -2.5 ? .3 * (1 + z / 2.5) : z < -14 ? Math.min(.14, (-z - 14) * .014) : 0;

/* ---------- which drawn road was driven ---------- */
// T: the drive every 8 m, [x, y] real. G: ground. pins: points with their move. guess: the move that is known from elsewhere, or null.
// open: the roads of the open map near a spot. They lie right to a few metres, so all of them together tell which way the drawing is off, also along the road.
// Gives for every spot of the drive the move of the drawing there and how sure it is, across the road.
export function findRoad(T, G, pins, guess, open, main) {
  const g = FIT.grid, m = Math.floor(FIT.reach / g), w = 2 * m + 1, N = w * w, n = T.length, F = new Float32Array(n * N), E = new Float32Array(n * N), own = new Float32Array(N), near = new Uint8Array(n);
  for (let s = 0; s < N; s++) own[s] = .004 * (((s % w) - m) ** 2 + (Math.floor(s / w) - m) ** 2) * (g / 10) ** 2;
  for (let i = 0; i < n; i++) {
    const [x, y] = T[i], o = i * N; near[i] = G.at(x, y) > -45 ? 1 : 0; const P = pins.map(p => ({ p, r: Math.hypot(p.X - x, p.Y - y) })).filter(p => p.r < 250), q = guess?.(x, y), much = main?.(x, y) ? broad : wrong, W = near[i] && open ? open(x, y) : [], k9 = W.length ? .7 * Math.min(1, W.length / 14) / W.length : 0;
    for (let s = 0; s < N; s++) { const u = ((s % w) - m) * g, v = (Math.floor(s / w) - m) * g; let e = own[s] + (near[i] ? much(G.at(x - u, y - v)) : 0); for (const o9 of W) e += k9 * wrong(G.at(o9[0] - u, o9[1] - v)); for (const { p, r } of P) e += .3 * Math.min(6, ((u - p.dx) ** 2 + (v - p.dy) ** 2) / (2 * (4 + p.s + .12 * r) ** 2)); if (q) e += .25 * Math.min(4, ((u - q[0]) ** 2 + (v - q[1]) ** 2) / (2 * (5 + q[2]) ** 2)); E[o + s] = e; }
  }
  // The move may only change slowly along the drive.
  const D1 = .35, D2 = .5, pass = (A, B, o, e) => { for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const s = y * w + x; let v = A[o + s]; if (x) v = Math.min(v, A[o + s - 1] + D1); if (x < w - 1) v = Math.min(v, A[o + s + 1] + D1); if (y) { v = Math.min(v, A[o + s - w] + D1); if (x) v = Math.min(v, A[o + s - w - 1] + D2); if (x < w - 1) v = Math.min(v, A[o + s - w + 1] + D2); } if (y < w - 1) { v = Math.min(v, A[o + s + w] + D1); if (x) v = Math.min(v, A[o + s + w - 1] + D2); if (x < w - 1) v = Math.min(v, A[o + s + w + 1] + D2); } B[e + s] = v; } };
  const buf = new Float32Array(N), R = new Float32Array(N); F.set(E.subarray(0, N), 0); for (let i = 1; i < n; i++) { pass(F, buf, (i - 1) * N, 0); for (let s = 0; s < N; s++) F[i * N + s] = buf[s] + E[i * N + s]; }
  const O = Array(n); for (let i = n - 1; i >= 0; i--) {
    const a = T[Math.max(0, i - 2)], b = T[Math.min(n - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], nx = -d[1], ny = d[0]; let best = 1e9, at = 0; for (let s = 0; s < N; s++) { const v = F[i * N + s] + R[s]; if (v < best) { best = v; at = s; } }
    const u = ((at % w) - m) * g, v = (Math.floor(at / w) - m) * g, c = u * nx + v * ny; let other = 1e9; for (let s = 0; s < N; s++) { const q = (((s % w) - m) * nx + (Math.floor(s / w) - m) * ny) * g; if (Math.abs(q - c) > 16) { const z = F[i * N + s] + R[s]; if (z < other) other = z; } }
    O[i] = { x: T[i][0], y: T[i][1], d, n: [nx, ny], u, v, lead: near[i] ? other - best : 0 };
    if (i) { for (let s = 0; s < N; s++) buf[s] = R[s] + E[i * N + s]; pass(buf, R, 0, 0); }
  } return O;
}
// Close by: the drive should be on the left half of the road between the plots, as people drive here. Gives the move across the road, or null when it is no road.
function across(o, G) {
  const x = o.x - o.u, y = o.y - o.v, [nx, ny] = o.n, wall = s => { for (let r = 0; r <= 26; r += 1) if (G.at(x + s * nx * r, y + s * ny * r) > 0) return r; return null; }, L = wall(1), R = wall(-1); let c = 0; // L: on one side, R: on the other side. North is up or down, so the left side is not known here: the lane is a play to both sides
  if (L === 0 && R === 0) return null; // more: on a wide road nobody knows where on it the drive was.
  let more = 0; if (L !== null && R !== null) { const W = L + R; if (W < 2.5) return null; more = Math.max(0, W - 14) / 4; const mid = (R - L) / 2, play = Math.min(FIT.lane + .5, W * .3); c = Math.sign(mid) * Math.max(0, Math.abs(mid) - play); } else { more = L === null && R === null ? 9 : 5; if (L !== null && L < 3) c = L - 3; else if (R !== null && R < 3) c = 3 - R; }
  // c: how far the drive has to go along n on the drawing, so the drawing goes the other way.
  return [o.u * nx + o.v * ny + c, more];
}

/* ---------- the smooth move ---------- */
const one = (r, [s, l]) => { const z = 2.236 * r / l; return s * s * (1 + z + z * z / 3) * Math.exp(-z); }, kernel = r => one(r, LONG) + one(r, SHORT);
// C: [x, y, nx, ny, move along n, mistake]. Gives the numbers behind the move, which can be saved.
export function field(C) {
  const n = C.length, A = Array.from({ length: n }, (_, i) => { const L = new Float64Array(i + 1); for (let j = 0; j <= i; j++) L[j] = kernel(Math.hypot(C[i][0] - C[j][0], C[i][1] - C[j][1])) * (C[i][2] * C[j][2] + C[i][3] * C[j][3]); L[i] += C[i][5] ** 2; return L; });
  for (let i = 0; i < n; i++) { const a = A[i]; for (let j = 0; j <= i; j++) { const b = A[j]; let s = a[j]; for (let k = 0; k < j; k++) s -= a[k] * b[k]; a[j] = i === j ? Math.sqrt(Math.max(s, 1e-9)) : s / b[j]; } }
  const fw = v => { for (let i = 0; i < n; i++) { let s = v[i]; for (let k = 0; k < i; k++) s -= A[i][k] * v[k]; v[i] = s / A[i][i]; } return v; }, z = fw(Float64Array.from(C, c => c[4])); for (let i = n - 1; i >= 0; i--) { let s = z[i]; for (let k = i + 1; k < n; k++) s -= A[k][i] * z[k]; z[i] = s / A[i][i]; }
  const W = C.map((c, i) => [c[0], c[1], z[i] * c[2], z[i] * c[3]]);
  // How unsure the place of a spot still is: [the better known way, the other way], in metres.
  const doubt = (x, y) => { const K = C.map(c => kernel(Math.hypot(c[0] - x, c[1] - y))), a = fw(Float64Array.from(C, (c, i) => K[i] * c[2])), b = fw(Float64Array.from(C, (c, i) => K[i] * c[3])); let p = S0 * S0, q = p, r = 0; for (let i = 0; i < n; i++) { p -= a[i] * a[i]; q -= b[i] * b[i]; r -= a[i] * b[i]; } const m = (p + q) / 2, h = Math.hypot((p - q) / 2, r); return [Math.sqrt(Math.max(0, m - h)), Math.sqrt(Math.max(0, m + h))]; };
  return { W, move: moveOf(W), doubt };
}
// scale: how many metres one unit of the caller is.
export const moveOf = (W, scale = 1) => (x, y) => { let u = 0, v = 0; x *= scale; y *= scale; for (const w of W) { const dx = w[0] - x, dy = w[1] - y, d = dx * dx + dy * dy; if (d > 6e6) continue; const k = kernel(Math.sqrt(d)); u += k * w[2]; v += k * w[3]; } return [u / scale, v / scale]; };

// The best move, turn, skew and size for one block: [a, b, c, d, x, y] around its middle m.
export function affine(P, move) {
  const n = P.length, m = [0, 1].map(k => P.reduce((s, p) => s + p[k], 0) / n), Q = P.map(p => { const d = move(...p); return [p[0] + d[0], p[1] + d[1]]; }), M = [0, 1].map(k => Q.reduce((s, p) => s + p[k], 0) / n); let a = 0, b = 0, c = 0; const R = [0, 0, 0, 0];
  P.forEach((p, i) => { const u = p[0] - m[0], v = p[1] - m[1]; a += u * u; b += u * v; c += v * v; for (const k of [0, 1]) { R[k * 2] += (Q[i][k] - M[k]) * u; R[k * 2 + 1] += (Q[i][k] - M[k]) * v; } }); const d = a * c - b * b;
  const T = d < 1e-3 * (a + c) ** 2 / 4 ? [1, 0, 0, 1] : [(R[0] * c - R[1] * b) / d, (R[1] * a - R[0] * b) / d, (R[2] * c - R[3] * b) / d, (R[3] * a - R[2] * b) / d]; return { m, T: [...T, M[0] - m[0], M[1] - m[1]] };
}

/* ---------- all together ---------- */
// S: plots, each a list of [x, y]. B: blocks, lists of numbers of plots. pins: [{ x, y, X, Y, s }] drawn and real, s: how many metres it can be off.
// D: drives, each a list of [x, y] every 8 m, a new list where the GPS was lost. Gives { W, move, C, blocks: [{ m, T, far, sure }] }.
// R: the roads of the open map, { p: [[x, y], ...], w: how wide }.
// green: strips of green beside the roads, as rings. Nobody drives on them either.
export async function plan(S, B, pins, D, R = [], green = []) {
  const N9 = new Map(), key = (x, y) => Math.floor(x / 60) * 65536 + Math.floor(y / 60); for (const { p: L, w } of R) for (let i = 1; i < L.length; i++) { const [x, y] = L[i - 1], u = L[i][0] - x, v = L[i][1] - y, n = Math.max(1, Math.round(Math.hypot(u, v) / 12)); for (let j = 0; j < n; j++) { const q = [x + u * (j + .5) / n, y + v * (j + .5) / n, w > 12], k = key(...q); N9.has(k) ? N9.get(k).push(q) : N9.set(k, [q]); } }
  const open = (x, y) => { const O = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const q of N9.get(key(x + i * 60, y + j * 60)) ?? []) if (Math.hypot(q[0] - x, q[1] - y) < 120) O.push(q); return O; }, main = (x, y) => open(x, y).some(q => q[2] && Math.hypot(q[0] - x, q[1] - y) < 13);
  const G = ground([...S, ...green]), [a, b, c, d] = G.box, P = pins.map(p => ({ ...p, dx: p.X - p.x, dy: p.Y - p.y })), T = []; for (const L of D) { let run = []; for (const p of L) { if (p[0] > a - 70 && p[0] < c + 70 && p[1] > b - 70 && p[1] < d + 70) run.push(p); else { if (run.length > 5) T.push(run); run = []; } } if (run.length > 5) T.push(run); }
  // Long drives in pieces that lie over each other, so that it takes little memory.
  const parts = T.flatMap(t => { const O = []; for (let i = 0; i < t.length; i += 150) { const s = Math.max(0, i - 40), e = Math.min(t.length, i + 190); O.push({ t: t.slice(s, e), from: i - s, to: Math.min(t.length, i + 150) - s }); } return O; });
  const base = P.flatMap(p => [[p.x, p.y, 1, 0, p.dx, p.s], [p.x, p.y, 0, 1, p.dy, p.s]]); let C = base, F = field(C), seen = 0;
  for (let round = 0; round < 2; round++) {
    const cells = new Map(), known = round ? F : null, told = new Map(), guess = known && ((x, y) => { const k = Math.floor(x / 40) * 65536 + Math.floor(y / 40); if (!told.has(k)) { const p = [Math.floor(x / 40) * 40 + 20, Math.floor(y / 40) * 40 + 20]; told.set(k, [...known.move(...p), known.doubt(...p)[1]]); } return told.get(k); }); for (const { t, from, to } of parts) {
      const O = findRoad(t, G, P, guess, open, main); await rest();
      for (let i = from; i < to; i++) { const o = O[i], z = O[Math.max(0, i - 3)], y9 = O[Math.min(O.length - 1, i + 3)]; if (o.lead < .35 + Math.hypot(o.u, o.v) / 80 || z.d[0] * y9.d[0] + z.d[1] * y9.d[1] < .94) continue; const a9 = across(o, G); if (!a9) continue; const [m, more] = a9; const f = o.n[1] < 0 || o.n[1] === 0 && o.n[0] < 0 ? -1 : 1, way = Math.round(Math.atan2(o.n[1] * f, o.n[0] * f) / Math.PI * 6) % 6, x = o.x - m * o.n[0], y = o.y - m * o.n[1], k = `${Math.floor(o.x / FIT.keep)} ${Math.floor(o.y / FIT.keep)} ${way}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push([x, y, o.n[0] * f, o.n[1] * f, m * f, 1.8 + 2.5 / o.lead + more]); } }
    let K = [...cells.values()].map(L => { L.sort((a, b) => a[4] - b[4]); const m = L[L.length >> 1], near = L.filter(l => Math.abs(l[4] - m[4]) < 6); return near.length < L.length * .6 ? null : m; }).filter(Boolean); seen = K.length; if (K.length > FIT.most) { const e = K.length / FIT.most; K = Array.from({ length: FIT.most }, (_, i) => K[Math.floor(i * e)]); }
    C = [...base, ...K]; F = field(C); await rest();
    // What does not agree with everything around it counts less.
    for (let k = 0; k < 3; k++) { let any = false; C = C.map(c => { const m = F.move(c[0], c[1]), r = Math.abs(m[0] * c[2] + m[1] * c[3] - c[4]); if (r < 2.2 * c[5] || r < 3) return c; any = true; return [...c.slice(0, 5), c[5] * 2]; }); if (!any) break; F = field(C); await rest(); }
  }
  // Never so much bend that the map folds.
  for (let k = 0; k < 6; k++) { let fold = false; for (const c of C) { const [u, v] = F.move(c[0], c[1]), [p, q] = F.move(c[0] + 12, c[1]), [r, s] = F.move(c[0], c[1] + 12), J = [1 + (p - u) / 12, (r - u) / 12, (q - v) / 12, 1 + (s - v) / 12]; if (J[0] * J[3] - J[1] * J[2] < .6 || Math.abs(J[1]) > .45 || Math.abs(J[2]) > .45) { fold = true; break; } } if (!fold) break; C = C.map(c => [...c.slice(0, 5), c[5] * 1.6]); F = field(C); await rest(); }
  const has = C.length > 0, blocks = []; for (const L of B) { const Q = L.flatMap(i => S[i]), [p, q, r, s] = boxOf(Q), long = Math.max(r - p, s - q) > 260, A = affine(Q, F.move); let far = 0; for (const p of Q) { const m = F.move(...p); far = Math.max(far, Math.hypot(...m)); } blocks.push({ ...A, long, far, clear: has ? clearOf(F.doubt(...A.m)) : 0 }); if (blocks.length % 40 === 0) await rest(); }
  return { W: F.W, move: F.move, C, seen, blocks };
}
// 1: accurate, 0: nobody knows. One road beside a block says a lot, but not how far it is along that road.
const clearOf = ([a, b]) => { const f = s => 1 - Math.max(0, Math.min(1, (s - 2.6) / (S0 * .85 - 2.6))); return .7 * f(a) + .3 * f(b); };
