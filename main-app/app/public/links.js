// The way from one drawing to another: over the roads that were drawn by driving, the roads of the open map and the causeways.
// Every drawing finds its own ways (road.js). Here they are joined: the end of such a road touches a drawing, or another road.
import { M, onLand, openLines, openMedians, openWays } from './map.js';
import { keepLeft } from './median.js';
import { roads, reach, roadNear, spot, wayFrom, long } from './road.js';
import { onEdge, within } from './cut.js';
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), JOIN = 60, TOUCH = 18, NEAR = 400; // metres
// The drawing of the closest plot, and how far it is. In the numbers of the map.
export function drawingAt(x, y) { let b = null, bd = 1e12; for (const s of M.shapes) { const r = Math.hypot(Math.max(s.x0 - x, 0, x - s.x1), Math.max(s.y0 - y, 0, y - s.y1)); if (r >= bd) continue; const d = within(s.p, x, y) ? 0 : onEdge(s.p, x, y).d; if (d < bd) { bd = d; b = s; } } return b ? { w: b.w, d: bd } : null; }
// The closest spot on a line: how far along it, and how far away.
function onto(P, x, y) { let s = 0, b = { d: 1e12, s: 0 }; for (let i = 1; i < P.length; i++) { const [a, c] = P[i - 1], u = P[i][0] - a, v = P[i][1] - c, l = Math.hypot(u, v), t = Math.max(0, Math.min(1, ((x - a) * u + (y - c) * v) / (l * l || 1))), d = Math.hypot(x - a - u * t, y - c - v * t); if (d < b.d) b = { d, s: s + l * t }; s += l; } return b; }
// All roads outside the drawings, each with a box around it. Kept until the map changes.
let R9 = null;
export function outside() {
  const near = openLines(); if (R9?.rev === M.rev && R9.near === near && R9.driven === M.driven) return R9.L;
  const L = [...M.driven, ...openWays(), ...near].filter(r => r.p?.length > 1).map(r => { const X = r.p.map(p => p[0]), Y = r.p.map(p => p[1]); return { p: r.p, x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) }; }); R9 = { rev: M.rev, near, driven: M.driven, L }; return L;
}
const apart = (r, x, y) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1));
export const roadAt = (x, y) => { let b = null; outside().forEach((r, i) => { if (b && apart(r, x, y) >= b.d) return; const o = onto(r.p, x, y); if (!b || o.d < b.d) b = { ...o, r: i }; }); return b; };
function piece(P, a, b) { if (a > b) return piece(P, b, a).reverse(); const O = [], at = (i, t) => [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; let s = 0; for (let i = 1; i < P.length; i++) { const l = far(P[i - 1], P[i]); if (s + l >= a && !O.length) O.push(at(i, l ? (a - s) / l : 0)); if (O.length) { if (s + l >= b) { O.push(at(i, l ? (b - s) / l : 0)); break; } O.push(P[i]); } s += l; } return O; }

// Where these roads touch drawings and each other. Kept until the map changes.
let net = null, legs = new Map(), mark = '';
function links(u) {
  const R = outside(); if (net?.R === R) return net; const N = [], add = o => { o.i = N.length; o.go = []; N.push(o); return o; }, join = (a, b, p) => { const m = long(p); a.go.push({ to: b.i, m, p }); b.go.push({ to: a.i, m, p: [...p].reverse() }); }, on = R.map(() => []);
  R.forEach((r, i) => { const l = long(r.p); for (const [s, p] of [[0, r.p[0]], [l, r.p.at(-1)]]) { const n = add({ r: i, s, p }), g = drawingAt(...p); on[i].push(n); if (g && g.d < NEAR / u) n.grid = { w: g.w }; } });
  for (const n of [...N]) R.forEach((r, i) => { if (i === n.r || apart(r, ...n.p) > TOUCH / u) return; const o = onto(r.p, ...n.p); if (o.d > TOUCH / u) return; const p = piece(r.p, o.s, o.s + 1e-6)[0] ?? r.p.at(-1), c = add({ r: i, s: o.s, p }); on[i].push(c); join(n, c, [n.p, p]); });
  // Two roads that cross in their middle.
  R.forEach((a, i) => { for (let j = i + 1; j < R.length; j++) { const b = R[j]; if (a.x1 < b.x0 || b.x1 < a.x0 || a.y1 < b.y0 || b.y1 < a.y0) continue; let s = 0; for (let k = 1; k < a.p.length; k++) { const [x, y] = a.p[k - 1], u1 = a.p[k][0] - x, v1 = a.p[k][1] - y, l = Math.hypot(u1, v1); let z = 0; for (let m = 1; m < b.p.length; m++) { const [g, h] = b.p[m - 1], u2 = b.p[m][0] - g, v2 = b.p[m][1] - h, w = Math.hypot(u2, v2), d = u1 * v2 - v1 * u2; if (d) { const t = ((g - x) * v2 - (h - y) * u2) / d, e = ((g - x) * v1 - (h - y) * u1) / d; if (t >= 0 && t < 1 && e >= 0 && e < 1) { const p = [x + u1 * t, y + v1 * t], c = add({ r: i, s: s + l * t, p }), o = add({ r: j, s: z + w * e, p }); on[i].push(c); on[j].push(o); join(c, o, [p, p]); } } z += w; } s += l; } } });
  on.forEach((L, i) => { L.sort((a, b) => a.s - b.s); for (let k = 1; k < L.length; k++) join(L[k - 1], L[k], piece(R[i].p, L[k - 1].s, L[k].s)); });
  // Which roads hang together (n.c), and whether they lead from one drawing to another. A road that ends in a field is of no use on the way.
  let c = 0; const sees = []; for (const n of N) { if (n.c !== undefined) continue; const st = [n], W = new Set(); n.c = c; while (st.length) { const x = st.pop(); if (x.grid) W.add(x.grid.w); for (const g of x.go) if (N[g.to].c === undefined) { N[g.to].c = c; st.push(N[g.to]); } } sees[c++] = W.size > 1; }
  legs = new Map(); return net = { R, N, on, sees };
}
const dot = p => ({ x0: p[0] - 1, x1: p[0] + 1, y0: p[1] - 1, y1: p[1] + 1, cx: p[0], cy: p[1], p: [[p[0] - 1, p[1] - 1], [p[0] + 1, p[1] - 1], [p[0] + 1, p[1] + 1], [p[0] - 1, p[1] + 1]] });
// The road of a drawing that such an end reaches. Farther away only straight over open land, such as the wide ground before the causeway of Fonadhoo.
const touch = (q, p, u) => { const i = roadNear(q, ...p); if (i < 0) return -1; const [x, y] = spot(q, i), d = Math.hypot(x - p[0], y - p[1]) * u, n = Math.ceil(d / 12); if (d < JOIN * 1.6) return i; if (d > NEAR) return -1;
  for (let k = 1; k < n; k++) { const a = p[0] + (x - p[0]) * k / n, b = p[1] + (y - p[1]) * k / n; if (k * d / n > 25 && !onLand(a, b) || M.shapes.some(s => a > s.x0 && a < s.x1 && b > s.y0 && b < s.y1 && within(s.p, a, b))) return -1; } return i; };

// from and to: { w, p } a spot on a drawing, or { r, s, p } a spot on a road outside. goal(q) starts the search at the house itself.
// u: how many metres one step of the map is. shut: closed roads. Null when nothing joins them.
export async function across(from, to, goal, shut, u) {
  const { R: roads9, N, on, sees } = links(u), key = JSON.stringify(shut.map(c => [c.x, c.y])); if (key !== mark) { legs = new Map(); mark = key; } if (!N.length) return null;
  const A = { i: 'a', go: [] }, back = new Map(), G = new Map(); const mine = from.r === undefined ? -1 : on[from.r][0].c; for (const n of N) if (n.grid && (sees[n.c] || n.c === mine)) G.set(n.grid.w, [...G.get(n.grid.w) ?? [], n]);
  // On such a road already: on to the next joints both ways.
  if (from.r !== undefined) for (const n of on[from.r]) A.go.push({ to: n.i, m: Math.abs(n.s - from.s), p: piece(roads9[from.r].p, from.s, n.s) });
  // The drawing of the goal comes last, because its search is used again on the way.
  for (const w of [...new Set([...G.keys(), ...from.r === undefined ? [from.w] : []])].filter(w => w !== to.w).concat(G.has(to.w) ? [to.w] : [])) {
    const L = G.get(w) ?? [], start = from.r === undefined && from.w === w, last = w === to.w; if (!L.length || !start && !last && L.length < 2) continue; const q = await roads(shut, w); if (!q.size) continue; const cells = L.map(n => touch(q, n.p, u)), ok = (n, i, p) => p && [n.p, ...p];
    if (start) { const c = dot(from.p); if (from.parts ? reach(q, from.u, from.parts) : reach(q, c, [c])) L.forEach((n, k) => { const p = cells[k] >= 0 && ok(n, k, wayFrom(q, cells[k])); if (p) A.go.push({ to: n.i, m: long(p), p: p.reverse() }); }); }
    // Through a drawing that is neither the start nor the goal.
    if (!start && !last) for (let a = 0; a < L.length; a++) for (let b = a + 1, done = false; b < L.length; b++) { const id = `${L[a].i} ${L[b].i}`; if (!legs.has(id)) { if (!done) { const c = dot(L[a].p); done = cells[a] >= 0 && reach(q, c, [c]); } const p = done && cells[b] >= 0 && ok(L[b], b, wayFrom(q, cells[b])); legs.set(id, p ? { m: long(p), p } : null); } }
    if (last) { if (!goal(q)) return null; to.q = q; L.forEach((n, k) => { const p = cells[k] >= 0 && ok(n, k, wayFrom(q, cells[k])); if (p) back.set(n.i, { m: long(p), p }); }); }
  }
  // The shortest of all.
  const D = new Map([['a', 0]]), up = new Map(), todo = new Set(['a']), done = new Set(); let best = null; while (todo.size) {
    let i = null; for (const x of todo) if (i === null || D.get(x) < D.get(i)) i = x; todo.delete(i); done.add(i); const d = D.get(i); if (best && d >= best.d) break; const e = back.get(i); if (e && (!best || d + e.m < best.d)) best = { d: d + e.m, i, p: e.p };
    const go = [...i === 'a' ? A.go : N[i].go]; if (i !== 'a') for (const [id, l] of legs) { if (!l) continue; const [a, b] = id.split(' ').map(Number); if (b === i) go.push({ to: a, m: l.m, p: l.p }); else if (a === i) go.push({ to: b, m: l.m, p: [...l.p].reverse() }); }
    for (const s of go) { const v = d + s.m; if (!done.has(s.to) && v < (D.get(s.to) ?? 1e15)) { D.set(s.to, v); up.set(s.to, { i, p: s.p }); todo.add(s.to); } }
  }
  if (!best) return null; const R = [best.p]; for (let i = best.i; i !== 'a'; i = up.get(i).i) R.unshift(up.get(i).p); const O = []; for (const p of R.flat()) if (!O.length || far(O.at(-1), p) > .5) O.push(p); return O.length > 1 ? keepLeft(O, openMedians(), u) : null;
}
