// Dividing an area with straight lines. The browser and the server both use this, so both get the same parts.
const r2 = v => Math.round(v * 100) / 100, size = P => Math.abs(P.reduce((s, p, i) => { const n = P[(i + 1) % P.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2;
export const within = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
// The point on the edge that is closest: { x, y, i: the side, t: how far along it, d: how far away }. Within "corner" units a corner wins.
export function onEdge(P, x, y, corner = 0) {
  let b = null; P.forEach((p, i) => { const n = P[(i + 1) % P.length], u = n[0] - p[0], v = n[1] - p[1], l = u * u + v * v; if (!l) return; const t = Math.max(0, Math.min(1, ((x - p[0]) * u + (y - p[1]) * v) / l)), X = p[0] + u * t, Y = p[1] + v * t, d = Math.hypot(x - X, y - Y); if (!b || d < b.d) b = { x: X, y: Y, i, t, d }; });
  if (corner && b) { let c = null; P.forEach((p, i) => { const d = Math.hypot(x - p[0], y - p[1]); if (d < corner && (!c || d < c.d)) c = { x: p[0], y: p[1], i, t: 0, d }; }); if (c) return c; } return b;
}
// The closest point on the edges of several areas.
export const onEdges = (L, x, y, corner) => L.map(P => onEdge(P, x, y, corner)).filter(Boolean).sort((a, b) => a.d - b.d)[0] ?? null;
// One area and one line: the two parts, or null when the line does not go through it from edge to edge.
function halve(P, [x1, y1, x2, y2]) {
  const a = onEdge(P, x1, y1, .3), b = onEdge(P, x2, y2, .3); if (!a || !b || a.d > .5 || b.d > .5 || Math.hypot(a.x - b.x, a.y - b.y) < 2) return null;
  for (let i = 1; i < 40; i++) if (!within(P, a.x + (b.x - a.x) * i / 40, a.y + (b.y - a.y) * i / 40)) return null;
  const walk = (s, e) => { const o = [[s.x, s.y]], at = q => q.i + q.t, n = P.length, from = at(s), len = ((at(e) - from) % n + n) % n; for (let k = Math.floor(from) + 1; k < from + len - 1e-9; k++) o.push(P[k % n]); o.push([e.x, e.y]); return o.map(p => p.map(r2)).filter((p, i, L) => { const q = L[(i + 1) % L.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .02; }); };
  const L = [walk(a, b), walk(b, a)]; return L.every(Q => Q.length > 2 && size(Q) > 4) ? L : null;
}
// All parts, the largest first. Null when one of the lines divides nothing.
export function divide(P, lines) {
  let L = [P]; for (const l of lines) { let hit = false; for (let i = 0; i < L.length && !hit; i++) { const two = halve(L[i], l); if (two) { L.splice(i, 1, ...two); hit = true; } } if (!hit) return null; }
  return L.map(p => [p, size(p)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
// The same line, with both ends exactly on an edge of what is there now.
export function snap(P, lines, [x1, y1, x2, y2], corner = 0) { const L = lines.length ? divide(P, lines) : [P]; if (!L) return null; const a = onEdges(L, x1, y1, corner), b = onEdges(L, x2, y2, corner); return [a.x, a.y, b.x, b.y].map(r2); }
export { size };
