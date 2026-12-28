// The way from one drawing to another, over the roads that were drawn by driving.
// Every drawing finds its own ways (road.js). Here they are joined: the end of a driven road touches a drawing, or another driven road.
import { M } from './map.js';
import { roads, reach, roadNear, wayFrom, long } from './road.js';
import { onEdge, within } from './cut.js';
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), JOIN = 60, TOUCH = 18; // metres
// The drawing of the closest plot, and how far it is. In the numbers of the map.
export function drawingAt(x, y) { let b = null, bd = 1e12; for (const s of M.shapes) { const r = Math.hypot(Math.max(s.x0 - x, 0, x - s.x1), Math.max(s.y0 - y, 0, y - s.y1)); if (r >= bd) continue; const d = within(s.p, x, y) ? 0 : onEdge(s.p, x, y).d; if (d < bd) { bd = d; b = s; } } return b ? { w: b.w, d: bd } : null; }
// The closest spot on a line: how far along it, and how far away.
function onto(P, x, y) { let s = 0, b = { d: 1e12, s: 0 }; for (let i = 1; i < P.length; i++) { const [a, c] = P[i - 1], u = P[i][0] - a, v = P[i][1] - c, l = Math.hypot(u, v), t = Math.max(0, Math.min(1, ((x - a) * u + (y - c) * v) / (l * l || 1))), d = Math.hypot(x - a - u * t, y - c - v * t); if (d < b.d) b = { d, s: s + l * t }; s += l; } return b; }
export const drivenAt = (x, y) => { let b = null; M.driven.forEach((r, i) => { const o = onto(r.p, x, y); if (!b || o.d < b.d) b = { ...o, r: i }; }); return b; };
function piece(P, a, b) { if (a > b) return piece(P, b, a).reverse(); const O = [], at = (i, t) => [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; let s = 0; for (let i = 1; i < P.length; i++) { const l = far(P[i - 1], P[i]); if (s + l >= a && !O.length) O.push(at(i, l ? (a - s) / l : 0)); if (O.length) { if (s + l >= b) { O.push(at(i, l ? (b - s) / l : 0)); break; } O.push(P[i]); } s += l; } return O; }

// Where driven roads touch drawings and each other. Kept until the map changes.
let net = null, legs = new Map(), mark = '';
function links(u) {
  if (net?.rev === M.rev) return net; const N = [], add = o => { o.i = N.length; o.go = []; N.push(o); return o; }, join = (a, b, p) => { const m = long(p); a.go.push({ to: b.i, m, p }); b.go.push({ to: a.i, m, p: [...p].reverse() }); }, on = M.driven.map(() => []);
  M.driven.forEach((r, i) => { const l = long(r.p); for (const [s, p] of [[0, r.p[0]], [l, r.p.at(-1)]]) { const n = add({ r: i, s, p }), g = drawingAt(...p); on[i].push(n); if (g && g.d < JOIN * 1.6 / u) n.grid = { w: g.w }; } });
  for (const n of [...N]) M.driven.forEach((r, i) => { if (i === n.r) return; const o = onto(r.p, ...n.p); if (o.d > TOUCH / u) return; const p = piece(r.p, o.s, o.s + 1e-6)[0] ?? r.p[0], c = add({ r: i, s: o.s, p }); on[i].push(c); join(n, c, [n.p, p]); });
  on.forEach((L, i) => { L.sort((a, b) => a.s - b.s); for (let k = 1; k < L.length; k++) join(L[k - 1], L[k], piece(M.driven[i].p, L[k - 1].s, L[k].s)); });
  legs = new Map(); return net = { rev: M.rev, N, on };
}
const dot = p => ({ x0: p[0] - 1, x1: p[0] + 1, y0: p[1] - 1, y1: p[1] + 1, cx: p[0], cy: p[1], p: [[p[0] - 1, p[1] - 1], [p[0] + 1, p[1] - 1], [p[0] + 1, p[1] + 1], [p[0] - 1, p[1] + 1]] });
const touch = (q, p, u) => { const i = roadNear(q, ...p); if (i < 0) return -1; const x = (i % q.W) / q.R + q.x0, y = Math.floor(i / q.W) / q.R + q.y0; return Math.hypot(x - p[0], y - p[1]) * u < JOIN * 1.6 ? i : -1; };

// from and to: { w, p } a spot on a drawing, or { r, s, p } a spot on a driven road. goal(q) starts the search at the house itself.
// u: how many metres one step of the map is. shut: closed roads. Null when nothing joins them.
export async function across(from, to, goal, shut, u) {
  const { N, on } = links(u), key = JSON.stringify(shut.map(c => [c.x, c.y])); if (key !== mark) { legs = new Map(); mark = key; } if (!N.length) return null;
  const A = { i: 'a', go: [] }, back = new Map(), G = new Map(); for (const n of N) if (n.grid) G.set(n.grid.w, [...G.get(n.grid.w) ?? [], n]);
  // On a driven road already: on to the next joints both ways.
  if (from.r !== undefined) for (const n of on[from.r]) A.go.push({ to: n.i, m: Math.abs(n.s - from.s), p: piece(M.driven[from.r].p, from.s, n.s) });
  // The drawing of the goal comes last, because its search is used again on the way.
  for (const w of [...new Set([...G.keys(), ...from.r === undefined ? [from.w] : []])].filter(w => w !== to.w).concat(G.has(to.w) ? [to.w] : [])) {
    const L = G.get(w) ?? [], start = from.r === undefined && from.w === w, last = w === to.w; if (!L.length || !start && !last && L.length < 2) continue; const q = await roads(shut, w); if (!q.size) continue; const cells = L.map(n => touch(q, n.p, u)), ok = (n, i, p) => p && [n.p, ...p];
    if (start) { const c = dot(from.p); if (from.parts ? reach(q, from.u, from.parts) : reach(q, c, [c])) L.forEach((n, k) => { const p = cells[k] >= 0 && ok(n, k, wayFrom(q, cells[k])); if (p) A.go.push({ to: n.i, m: long(p), p: p.reverse() }); }); }
    for (let a = 0; a < L.length; a++) for (let b = a + 1, done = false; b < L.length; b++) { const id = `${L[a].i} ${L[b].i}`; if (!legs.has(id)) { if (!done) { const c = dot(L[a].p); done = cells[a] >= 0 && reach(q, c, [c]); } const p = done && cells[b] >= 0 && ok(L[b], b, wayFrom(q, cells[b])); legs.set(id, p ? { m: long(p), p } : null); } }
    if (last) { if (!goal(q)) return null; to.q = q; L.forEach((n, k) => { const p = cells[k] >= 0 && ok(n, k, wayFrom(q, cells[k])); if (p) back.set(n.i, { m: long(p), p }); }); }
  }
  // The shortest of all.
  const D = new Map([['a', 0]]), up = new Map(), todo = new Set(['a']), done = new Set(); let best = null; while (todo.size) {
    let i = null; for (const x of todo) if (i === null || D.get(x) < D.get(i)) i = x; todo.delete(i); done.add(i); const d = D.get(i); if (best && d >= best.d) break; const e = back.get(i); if (e && (!best || d + e.m < best.d)) best = { d: d + e.m, i, p: e.p };
    const go = [...i === 'a' ? A.go : N[i].go]; if (i !== 'a') for (const [id, l] of legs) { if (!l) continue; const [a, b] = id.split(' ').map(Number); if (b === i) go.push({ to: a, m: l.m, p: l.p }); else if (a === i) go.push({ to: b, m: l.m, p: [...l.p].reverse() }); }
    for (const s of go) { const v = d + s.m; if (!done.has(s.to) && v < (D.get(s.to) ?? 1e15)) { D.set(s.to, v); up.set(s.to, { i, p: s.p }); todo.add(s.to); } }
  }
  if (!best) return null; const R = [best.p]; for (let i = best.i; i !== 'a'; i = up.get(i).i) R.unshift(up.get(i).p); const O = []; for (const p of R.flat()) if (!O.length || far(O.at(-1), p) > .5) O.push(p); return O.length > 1 ? O : null;
}
