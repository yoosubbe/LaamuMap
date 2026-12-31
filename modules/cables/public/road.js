// Draws along the roads. A road is the white space between the plots.
import { M } from '../../kit.js';
const OPEN = 90, SIDE = 18, REACH = 46; // units of the drawing: open ground is no road, how far from a plot the middle is, how wide half a road can be
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const inside = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
export const plotAt = (x, y) => { let b = null; for (const s of M.shapes) if (x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1 && (!b || s.area < b.area) && inside(s.p, x, y)) b = s; return b; };
// The nearest place on a line: { p, i, d }, i is the end of the piece it lies on.
export function onLine(P, q) { let o = null; for (let i = 1; i < P.length; i++) { const a = P[i - 1], u = P[i][0] - a[0], v = P[i][1] - a[1], n = u * u + v * v, t = n ? Math.max(0, Math.min(1, ((q[0] - a[0]) * u + (q[1] - a[1]) * v) / n)) : 0, p = [a[0] + u * t, a[1] + v * t], d = dist(p, q); if (!o || d < o.d) o = { p, i, d }; } return o; }

/* ---------- finding the way ---------- */
let Q = null, fields = new Map();
function away(W, H, on) {
  const d = new Uint16Array(W * H); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { if (on[i]) continue; let v = 60000; if (x) v = d[i - 1] + 3; if (y) { v = Math.min(v, d[i - W] + 3); if (x) v = Math.min(v, d[i - W - 1] + 4); if (x < W - 1) v = Math.min(v, d[i - W + 1] + 4); } d[i] = Math.min(v, 60000); }
  for (let y = H - 1, i = W * H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--, i--) { let v = d[i]; if (!v) continue; if (x < W - 1) v = Math.min(v, d[i + 1] + 3); if (y < H - 1) { v = Math.min(v, d[i + W] + 3); if (x < W - 1) v = Math.min(v, d[i + W + 1] + 4); if (x) v = Math.min(v, d[i + W - 1] + 4); } d[i] = v; } return d;
}
// Made once for each drawing. Takes less than a second on a phone.
export function grid() {
  if (Q?.rev === M.rev) return Q; const m = 60, e = M.shapes.reduce((b, s) => [Math.min(b[0], s.x0), Math.min(b[1], s.y0), Math.max(b[2], s.x1), Math.max(b[3], s.y1)], [1e9, 1e9, -1e9, -1e9]), w = e[2] - e[0] + 2 * m, h = e[3] - e[1] + 2 * m, R = Math.min(.5, Math.sqrt(5e6 / (w * h))), W = Math.ceil(w * R), H = Math.ceil(h * R), x0 = e[0] - m, y0 = e[1] - m;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true }); c.setTransform(R, 0, 0, R, -x0 * R, -y0 * R); for (const s of M.shapes) c.fill(s.path); const px = c.getImageData(0, 0, W, H).data, N = W * H, wall = new Uint8Array(N); for (let i = 0; i < N; i++) wall[i] = px[i * 4 + 3] > 127 ? 1 : 0; cv.width = cv.height = 1;
  const d = away(W, H, wall), cost = new Uint8Array(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (wall[i] || d[i] > OPEN * R * 3) continue; const q = Math.max(0, (SIDE - d[i] / 3 / R) / SIDE); cost[i] = 8 + Math.round(24 * q * q); }
  fields = new Map(); return Q = { rev: M.rev, W, H, R, x0, y0, cost, d };
}
const spot = (q, i) => [(i % q.W) / q.R + q.x0, Math.floor(i / q.W) / q.R + q.y0];
// The road cell closest to a point, then a few steps to the middle of that road.
function cell(q, [x, y]) {
  const a = Math.round((x - q.x0) * q.R), b = Math.round((y - q.y0) * q.R); let best = -1, bd = 1e9;
  for (let r = 0; r < 150 * q.R && r * r <= bd; r++) for (let k = -r; k <= r; k++) for (const [u, v] of r ? [[k, -r], [k, r], [-r, k], [r, k]] : [[0, 0]]) { const X = a + u, Y = b + v; if (X < 1 || Y < 1 || X >= q.W - 1 || Y >= q.H - 1) continue; const i = Y * q.W + X, z = u * u + v * v; if (q.cost[i] && z < bd) { bd = z; best = i; } }
  if (best >= 0) for (let n = 0; n < 16 * q.R; n++) { let c = best; for (const j of [best - 1, best + 1, best - q.W, best + q.W]) if (q.cost[j] && q.d[j] > q.d[c]) c = j; if (c === best) break; best = c; } return best;
}
// From one place outwards over all roads. Afterwards the way to any other place is known at once.
function field(q, s) {
  let f = fields.get(s); if (f) { fields.delete(s); fields.set(s, f); return f; } while (fields.size > 2) fields.delete(fields.keys().next().value);
  const { W, cost } = q, dist = new Int32Array(cost.length).fill(-1), up = new Int32Array(cost.length).fill(-1), B = [[s]]; dist[s] = 0; const N = [[-1, 1], [1, 1], [-W, 1], [W, 1], [-W - 1, 1.41421], [-W + 1, 1.41421], [W - 1, 1.41421], [W + 1, 1.41421]];
  for (let v = 0; v < B.length; v++) { const L = B[v]; if (!L) continue; B[v] = null; for (let n = 0; n < L.length; n++) { const i = L[n]; if (dist[i] !== v) continue; for (const [o, k] of N) { const j = i + o; if (!cost[j]) continue; if (k > 1) { const s = o < 0 ? -W : W; if (!cost[i + s] || !cost[i + o - s]) continue; } const z = v + Math.round((cost[i] + cost[j]) * k); if (dist[j] < 0 || z < dist[j]) { dist[j] = z; up[j] = i; (B[z] ??= []).push(j); } } } }
  f = { dist, up }; fields.set(s, f); return f;
}
// The way from a to b in the middle of the roads, or null.
export function way(a, b) { const q = grid(), s = cell(q, a), e = cell(q, b); if (s < 0 || e < 0) return null; const f = field(q, s); if (f.dist[e] < 0) return null; const P = []; for (let i = e, n = 0; i >= 0 && n < 1e6; i = f.up[i], n++) P.push(spot(q, i)); return P.reverse(); }

/* ---------- making a clean line of it ---------- */
export function thin(P, e) { if (P.length < 3) return P; const keep = new Uint8Array(P.length), st = [[0, P.length - 1]]; keep[0] = keep[P.length - 1] = 1; while (st.length) { const [a, b] = st.pop(), [x, y] = P[a], u = P[b][0] - x, v = P[b][1] - y, l = Math.hypot(u, v); let m = 0, k = 0; for (let i = a + 1; i < b; i++) { const d = l < 1e-6 ? dist(P[i], P[a]) : Math.abs((P[i][0] - x) * v - (P[i][1] - y) * u) / l; if (d > m) { m = d; k = i; } } if (m > e) { keep[k] = 1; st.push([a, k], [k, b]); } } return P.filter((_, i) => keep[i]); }
const cross = (a, b) => { const [p, u] = a, [q, v] = b, n = u[0] * v[1] - u[1] * v[0]; if (Math.abs(n) < .2) return null; const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / n; return [p[0] + u[0] * t, p[1] + u[1] * t]; };
const project = ([p, u], q) => { const t = (q[0] - p[0]) * u[0] + (q[1] - p[1]) * u[1]; return [p[0] + u[0] * t, p[1] + u[1] * t]; };
// How far it is from o to a plot in direction n.
function ray(E, o, n) { let best = REACH; for (const [a, b] of E) { const u = b[0] - a[0], v = b[1] - a[1], c = n[0] * v - n[1] * u; if (Math.abs(c) < 1e-9) continue; const x = a[0] - o[0], y = a[1] - o[1], t = (x * v - y * u) / c, s = (x * n[1] - y * n[0]) / c; if (t >= 0 && t < best && s >= 0 && s <= 1) best = t; } return best < REACH ? best : null; }
// The straight line through points, without the ones that lie apart (corners, side roads).
function straight(H, dir) {
  for (let r = 0; r < 6 && H.length >= 3; r++) { const n = H.length, x = H.reduce((s, p) => s + p[0], 0) / n, y = H.reduce((s, p) => s + p[1], 0) / n; let a = 0, b = 0, c = 0; for (const p of H) { const u = p[0] - x, v = p[1] - y; a += u * u; b += u * v; c += v * v; } const t = Math.atan2(2 * b, a - c) / 2; let u = [Math.cos(t), Math.sin(t)]; if (u[0] * dir[0] + u[1] * dir[1] < 0) u = [-u[0], -u[1]]; const off = p => Math.abs((p[0] - x) * u[1] - (p[1] - y) * u[0]), K = H.filter(p => off(p) < 1.2); if (K.length === n) return u[0] * dir[0] + u[1] * dir[1] > .94 ? [[x, y], u] : null; if (K.length < 3) { H = [...H].sort((p, q) => off(p) - off(q)).slice(0, Math.ceil(n * .7)); if (H.length === n) return null; } else H = K; } return null;
}
// raw: the way in the middle. side: 'left', 'middle' or 'right', seen in the direction of drawing. gap: units from the plots.
export function neat(raw, side, gap) {
  let R = thin(raw, 4.5); if (R.length < 2) return raw.length > 1 ? [raw[0], raw.at(-1)] : raw; const b = R.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]), E = []; for (const s of M.shapes) if (s.x1 > b[0] - REACH && s.x0 < b[2] + REACH && s.y1 > b[1] - REACH && s.y0 < b[3] + REACH) s.p.forEach((p, i) => E.push([p, s.p[(i + 1) % s.p.length]]));
  const L = []; for (let i = 1; i < R.length; i++) {
    const a = R[i - 1], c = R[i], l = dist(a, c); if (l < 28 && R.length > 2) continue; const u = [(c[0] - a[0]) / l, (c[1] - a[1]) / l], near = E.filter(([p, q]) => { const d = r => Math.abs((r[0] - a[0]) * u[1] - (r[1] - a[1]) * u[0]); return Math.min(d(p), d(q)) < REACH * 2; }), n = Math.max(7, Math.min(60, Math.round(l / 4))), left = [u[1], -u[0]], right = [-u[1], u[0]], A = [], B = [], C = [];
    for (let k = 0; k <= n; k++) { const t = .06 + .88 * k / n, o = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], x = ray(near, o, left), y = ray(near, o, right); if (x != null) A.push([o, x]); if (y != null) B.push([o, y]); if (x != null && y != null) C.push([o, x, y]); }
    const mid = H => [...H].sort((p, q) => p[1] - q[1])[Math.floor(H.length / 2)]?.[1], fit = (H, n) => { const m = mid(H); return H.length < 3 ? null : straight(H.filter(h => Math.abs(h[1] - m) < 5).map(([o, d]) => [o[0] + n[0] * d, o[1] + n[1] * d]), u); }; let f = null;
    if (side === 'middle') { const w = [...C].sort((p, q) => p[1] + p[2] - q[1] - q[2])[Math.floor(C.length / 3)], K = w ? C.filter(q => Math.abs(q[1] + q[2] - w[1] - w[2]) < 4) : []; f = straight(K.map(([o, x, y]) => [o[0] + left[0] * (x - y) / 2, o[1] + left[1] * (x - y) / 2]), u); }
    else { const s = side === 'left' ? left : right; f = fit(side === 'left' ? A : B, s); if (f) f = [[f[0][0] - s[0] * gap, f[0][1] - s[1] * gap], f[1]]; else { const o = fit(side === 'left' ? B : A, side === 'left' ? right : left), m = mid(side === 'left' ? B : A); if (o) f = [[o[0][0] + s[0] * (2 * m - gap), o[0][1] + s[1] * (2 * m - gap)], o[1]]; } }
    L.push({ f: f ?? [a, u], a, c });
  }
  if (!L.length) return [raw[0], raw.at(-1)]; const P = [project(L[0].f, raw[0])];
  for (let i = 1; i < L.length; i++) { const A = L[i - 1], B = L[i], x = cross(A.f, B.f), j = [(A.c[0] + B.a[0]) / 2, (A.c[1] + B.a[1]) / 2]; if (x && dist(x, j) < 45) P.push(x); else { const p = project(A.f, j), q = project(B.f, j); P.push(...dist(p, q) < 1.5 ? [[(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]] : [p, q]); } }
  P.push(project(L.at(-1).f, raw.at(-1))); return clear(P);
}
// Leaves out points that change nothing.
export const clear = P => { const o = []; for (const p of P) { if (o.length && dist(o.at(-1), p) < .3) continue; if (o.length > 1) { const a = o.at(-2), b = o.at(-1), l = dist(a, p) || 1; if (Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l < .15 && (b[0] - a[0]) * (p[0] - b[0]) + (b[1] - a[1]) * (p[1] - b[1]) > 0) o.pop(); } o.push(p); } return o; };
// A line beside another one. d in units, to the left when it is positive.
export function beside(P, d) { return P.map((p, i) => { const n = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; }, a = i ? n(P[i - 1], p) : n(p, P[1]), b = i < P.length - 1 ? n(p, P[i + 1]) : a, c = Math.max(.35, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] + (a[0] + b[0]) / c * d, p[1] + (a[1] + b[1]) / c * d]; }); }
// The short line from a main cable to a house: straight to the plot, and a little into it.
export function toHouse(P, parts, deep) {
  let best = null; for (const s of parts) for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], l = dist(a, b); if (l < 1) continue; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; let t = Math.max(0, Math.min(l, (s.cx - a[0]) * u[0] + (s.cy - a[1]) * u[1])); const f = [a[0] + u[0] * t, a[1] + u[1] * t];
    // Straight away from the cable when that hits the plot, otherwise to its middle.
    const sg = Math.sign((s.cx - f[0]) * -u[1] + (s.cy - f[1]) * u[0]) || 1; for (const n of [[-u[1] * sg, u[0] * sg], (d => [(s.cx - f[0]) / d, (s.cy - f[1]) / d])(dist(f, [s.cx, s.cy]) || 1)]) { let d = null; for (let r = 0; r < 160; r += .4) if (inside(s.p, f[0] + n[0] * r, f[1] + n[1] * r)) { d = r; break; } if (d == null) continue; if (!best || d < best.d) best = { d, p: [f, [f[0] + n[0] * (d + deep), f[1] + n[1] * (d + deep)]] }; break; }
  } return best?.p ?? null;
}
