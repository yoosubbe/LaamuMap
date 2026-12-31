// The roads are the white space between the blocks. This finds the way along them, on the phone itself.
import { M, ground, openGround, openLines } from './map.js';
import { thin } from './measure.js';
export { thin };
const rest = () => new Promise(r => setTimeout(r));
let Q = null, rev = null;
const LAND = 90, SIDE = 18; // units of the drawing: how wide open water is, and how far from a wall people like to walk
// Distance to the nearest cell where on(i) is true, three for each cell.
function away(W, H, on) {
  const d = new Uint16Array(W * H); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { if (on(i)) continue; let v = 60000; if (x) v = d[i - 1] + 3; if (y) { v = Math.min(v, d[i - W] + 3); if (x) v = Math.min(v, d[i - W - 1] + 4); if (x < W - 1) v = Math.min(v, d[i - W + 1] + 4); } d[i] = Math.min(v, 60000); }
  for (let y = H - 1, i = W * H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--, i--) { let v = d[i]; if (!v) continue; if (x < W - 1) v = Math.min(v, d[i + 1] + 3); if (y < H - 1) { v = Math.min(v, d[i + W] + 3); if (x < W - 1) v = Math.min(v, d[i + W + 1] + 4); if (x) v = Math.min(v, d[i + W - 1] + 4); } d[i] = v; } return d;
}
// Every drawing has its own roads: "w" is the drawing of the house, nothing for Fonadhoo.
export async function roads(shut = [], w) {
  const mark = JSON.stringify(shut.map(c => [c.x, c.y])); if (Q && rev === M.rev && Q.w === w) { if (Q.mark !== mark) { Q.mark = mark; block(Q, shut); } return Q; } const l = w ? laid(M.shapes.filter(s => s.w === w).flatMap(s => s.p)) : { c: 1, s: 0, e: M.islands.find(i => i.id === 1)?.box ?? M.edge }, e = l.e, m = 110, wide = e.x1 - e.x0 + 2 * m, high = e.y1 - e.y0 + 2 * m, R = Math.min(.5, Math.sqrt(7e6 / (wide * high))), W = Math.ceil(wide * R), H = Math.ceil(high * R), x0 = e.x0 - m, y0 = e.y0 - m, N = W * H, at = M.rev; await rest();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true }); c.setTransform(R * l.c, -R * l.s, R * l.s, R * l.c, -x0 * R, -y0 * R); c.fillStyle = '#000'; ground(c); const px = c.getImageData(0, 0, W, H).data, wall = new Uint8Array(N); for (let i = 0; i < N; i++) wall[i] = px[i * 4 + 3] > 127 ? 1 : 0; 
  // Between two villages of one drawing there can be nothing for a long way. There the roads of the open map join them.
  const open9 = new Uint8Array(N); if (w && openLines().length) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.setTransform(R * l.c, -R * l.s, R * l.s, R * l.c, -x0 * R, -y0 * R); openGround(c); c.lineCap = c.lineJoin = 'round'; for (const o of openLines()) { c.lineWidth = Math.max(o.w, 3 / R); c.stroke(o.path); } const ox = c.getImageData(0, 0, W, H).data; for (let i = 0; i < N; i++) if (ox[i * 4 + 3] > 127) open9[i] = 1; } cv.width = cv.height = 1; await rest();
  // Land is everything close to a plot from all sides. The sea and the beach outside do not count as road.
  const d = away(W, H, i => wall[i]), far = LAND * R * 3; await rest(); const out = away(W, H, i => { const x = i % W; return d[i] > far || !x || x === W - 1 || i < W || i >= N - W; }); await rest();
  const cost = new Uint8Array(N), side = SIDE * R; for (let i = 0; i < N; i++) if (!wall[i] && (out[i] > far || open9[i])) { const q = Math.max(0, (side - d[i] / 3) / side); cost[i] = 8 + Math.round(24 * q * q); }
  // Closed yards have no road to them, so only the largest connected part stays.
  const part = new Uint16Array(N), st = new Int32Array(N); let n = 0, best = 0, size = 0; for (let i = 0; i < N; i++) if (cost[i] && !part[i] && n < 65000) { let k = 0, z = 1; st[k++] = i; part[i] = ++n; while (k) { const j = st[--k]; for (const o of [j - 1, j + 1, j - W, j + W]) if (cost[o] && !part[o]) { part[o] = n; st[k++] = o; z++; } } if (z > size) { size = z; best = n; } }
  for (let i = 0; i < N; i++) if (part[i] !== best) cost[i] = 0; if (at !== M.rev) return roads(shut, w);
  rev = at; Q = { w, c: l.c, s: l.s, W, H, R, x0, y0, cost, full: cost, wall: d, size, mark, shut: [], dist: new Int32Array(N), up: new Int32Array(N) }; Q.open = on => { Q.cost = on ? Q.full : Q.cut ?? Q.full; }; block(Q, shut); return Q;
}
// A closed road is cut over its whole width at the sign.
function block(q, L) {
  q.shut = []; q.cut = null; q.cost = q.full; if (!L.length) return; const C = q.full.slice(); for (const c of L) { let i = roadNear(q, c.x, c.y); if (i < 0) continue; for (let n = 0; n < 40; n++) { let b = i; for (const j of [i - 1, i + 1, i - q.W, i + q.W, i - q.W - 1, i - q.W + 1, i + q.W - 1, i + q.W + 1]) if (q.full[j] && q.wall[j] > q.wall[b]) b = j; if (b === i) break; i = b; }
    const [sx, sy] = spot(q, i); if (Math.hypot(sx - c.x, sy - c.y) > 60) continue; const r = Math.ceil(q.wall[i] / 3) + 3, x = i % q.W, y = Math.floor(i / q.W); for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (u * u + v * v <= r * r) { const j = (y + v) * q.W + x + u; if (j >= 0 && j < C.length) C[j] = 0; } q.shut.push({ x: sx, y: sy, r: r / q.R }); }
  q.cut = C; q.cost = C;
}
// A long island is laid along the sheet, so that the same number of cells shows narrower roads. c and s: the turn.
const cell = (q, x, y) => [Math.min(q.W - 1, Math.max(0, Math.round((q.c * x + q.s * y - q.x0) * q.R))), Math.min(q.H - 1, Math.max(0, Math.round((q.c * y - q.s * x - q.y0) * q.R)))], spotAt = (q, a, b) => { const u = a / q.R + q.x0, v = b / q.R + q.y0; return [q.c * u - q.s * v, q.s * u + q.c * v]; };
export const spot = (q, i) => spotAt(q, i % q.W, Math.floor(i / q.W));
const ends = (P, c, s) => { const o = { x0: 1e12, y0: 1e12, x1: -1e12, y1: -1e12 }; for (const [x, y] of P) { const u = c * x + s * y, v = c * y - s * x; if (u < o.x0) o.x0 = u; if (v < o.y0) o.y0 = v; if (u > o.x1) o.x1 = u; if (v > o.y1) o.y1 = v; } return o; };
const laid = P => { let b = null; for (let a = 0; a < 90; a += 6) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), e = ends(P, c, s), z = (e.x1 - e.x0) * (e.y1 - e.y0); if (!b || z < b.z * (a ? .97 : 1)) b = { z, c, s, e }; } return b; };
// The road cell closest to a point, also when the point lies inside a plot.
export function roadNear(q, x, y) { const [a, b] = cell(q, x, y); let best = -1, bd = 1e18; for (let r = 0; r < 2500 && r * r <= bd; r++) for (let k = -r; k <= r; k++) for (const [u, v] of r ? [[k, -r], [k, r], [-r, k], [r, k]] : [[0, 0]]) { const X = a + u, Y = b + v; if (X < 0 || Y < 0 || X >= q.W || Y >= q.H) continue; const i = Y * q.W + X, z = u * u + v * v; if (q.cost[i] && z < bd) { bd = z; best = i; } } return best; }
// Is a road known to directions within r of this spot?
export function roadWithin(q, x, y, r) { const [a, b] = cell(q, x, y), n = Math.ceil(r * q.R); for (let v = -n; v <= n; v++) for (let u = -n; u <= n; u++) { const X = a + u, Y = b + v; if (u * u + v * v <= n * n && X >= 0 && Y >= 0 && X < q.W && Y < q.H && q.full[Y * q.W + X]) return true; } return false; }
// The road beside a house: every side that has one, the middle of each side first.
function sides(q, parts) {
  const L = []; let low = 1e9; for (const s of parts) { const P = s.p, E = [[s.x0 - 80, s.y0 - 80], [s.x1 + 80, s.y0 - 80], [s.x1 + 80, s.y1 + 80], [s.x0 - 80, s.y1 + 80]].map(p => cell(q, ...p)), ax = Math.min(...E.map(p => p[0])), bx = Math.max(...E.map(p => p[0])), ay = Math.min(...E.map(p => p[1])), by = Math.max(...E.map(p => p[1])); for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) { const i = y * q.W + x; if (!q.cost[i]) continue; const [X, Y] = spotAt(q, x, y); let d = 1e9; for (let k = 0, j = P.length - 1; k < P.length; j = k++) { const [x1, y1] = P[j], u = P[k][0] - x1, v = P[k][1] - y1, t = Math.max(0, Math.min(1, ((X - x1) * u + (Y - y1) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(X - x1 - u * t, Y - y1 - v * t)); } if (d < 80) { low = Math.min(low, d); L.push([i, d, s]); } } }
  const max = Math.max(5 / q.R * .5 + 1, low + 3 / q.R * .5); return L.filter(l => l[1] <= max);
}
// From the house outwards over the whole island. Afterwards the way from any point is known at once.
export function reach(q, u, parts) {
  const { W, cost, dist, up } = q; dist.fill(-1); up.fill(-1); const B = [], add = (v, i) => { (B[v] ??= []).push(i); }, big = Math.max(u.x1 - u.x0, u.y1 - u.y0) > 160; let S = sides(q, parts);
  if (!S.length) { const i = roadNear(q, u.cx, u.cy); if (i < 0) return false; S = [[i, 0, u]]; }
  const tmp = new Map(); for (const [i, , s] of S) { const [x, y] = spot(q, i), v = Math.round(Math.hypot(x - s.cx, y - s.cy) * q.R * 16 * (big ? .3 : 2)); if (!tmp.has(i) || tmp.get(i) > v) tmp.set(i, v); } const low = Math.min(...tmp.values()); for (const [i, v] of tmp) { dist[i] = v - low; add(v - low, i); }
  for (let v = 0; v < B.length; v++) { const L = B[v]; if (!L) continue; B[v] = null; for (let n = 0; n < L.length; n++) { const i = L[n]; if (dist[i] !== v) continue; const c = cost[i], l = cost[i - 1], r = cost[i + 1], t = cost[i - W], b = cost[i + W];
    const go = (j, w) => { const z = v + w; if (dist[j] < 0 || z < dist[j]) { dist[j] = z; up[j] = i; add(z, j); } };
    if (l) go(i - 1, c + l); if (r) go(i + 1, c + r); if (t) go(i - W, c + t); if (b) go(i + W, c + b); const k = 1.41421;
    if (t && l && cost[i - W - 1]) go(i - W - 1, Math.round((c + cost[i - W - 1]) * k)); if (t && r && cost[i - W + 1]) go(i - W + 1, Math.round((c + cost[i - W + 1]) * k)); if (b && l && cost[i + W - 1]) go(i + W - 1, Math.round((c + cost[i + W - 1]) * k)); if (b && r && cost[i + W + 1]) go(i + W + 1, Math.round((c + cost[i + W + 1]) * k)); } }
  return true;
}
// Points on a nearly straight piece are left out.
const free = (q, a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * q.R * 1.5); for (let j = 1; j < n; j++) { const [x, y] = cell(q, a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n); if (!q.cost[y * q.W + x]) return false; } return true; };
// Where a straight piece would cut across a plot, more points stay.
function tidy(q, P, e) { const T = thin(P, e), o = [T[0]]; let from = 0; for (let i = 1; i < T.length; i++) { const to = P.indexOf(T[i], from + 1); if (to - from > 1 && e > .4 && !free(q, T[i - 1], T[i])) o.push(...tidy(q, P.slice(from, to + 1), e / 2).slice(1)); else o.push(T[i]); from = to; } return o; }
export function wayFrom(q, i) { if (i < 0 || q.dist[i] < 0) return null; const P = [spot(q, i)]; for (let n = 0; q.up[i] >= 0 && n < 1e6; n++) P.push(spot(q, i = q.up[i])); if (P.length < 2) P.push([...P[0]]); return tidy(q, P, 6); }
// Starting at a house: from its best side.
export function wayFromHouse(q, u, parts) { let b = -1; for (const [i] of sides(q, parts)) if (q.dist[i] >= 0 && (b < 0 || q.dist[i] < q.dist[b])) b = i; return wayFrom(q, b < 0 ? roadNear(q, u.cx, u.cy) : b); }

/* ---------- reading the way ---------- */
export const long = P => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; };
// Where on the way someone is, and what is still ahead.
export function ahead(P, x, y) { let b = null; for (let i = 1; i < P.length; i++) { const [x1, y1] = P[i - 1], u = P[i][0] - x1, v = P[i][1] - y1, t = Math.max(0, Math.min(1, ((x - x1) * u + (y - y1) * v) / (u * u + v * v || 1))), p = [x1 + u * t, y1 + v * t], d = Math.hypot(x - p[0], y - p[1]); if (!b || d < b.d - 1e-6) b = { d, i, p }; } return { off: b.d, p: [b.p, ...P.slice(b.i)] }; }
const along = (P, s) => { if (s <= 0) return P[0]; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (s <= l && l) return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * s / l, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * s / l]; s -= l; } return P.at(-1); };
const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), bow = a => Math.atan2(Math.sin(a), Math.cos(a));
// The next real turn. A small bend, or a step to the side and back, is not one. m is one metre in the drawing.
export function nextTurn(P, m) {
  const all = long(P), r = 9 * m; let s = 0; const C = []; for (let i = 1; i < P.length - 1; i++) { s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (s > 2 * m && s < all - 8 * m) C.push([s, bow(dir(P[i], P[i + 1]) - dir(P[i - 1], P[i]))]); }
  for (let i = 0; i < C.length;) { let j = i; while (j + 1 < C.length && C[j + 1][0] - C[j][0] < 12 * m) j++; const a = C[i][0], b = C[j][0], t = bow(dir(along(P, b), along(P, b + r)) - dir(along(P, Math.max(0, a - r)), along(P, a))); if (Math.abs(t) > .66) return { at: a, a: t }; i = j + 1; } return null;
}
export const heading = (P, m) => dir(P[0], along(P, 12 * m)) + Math.PI / 2;
