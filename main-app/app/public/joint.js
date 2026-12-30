// Where a causeway meets a drawing: "this should join causeway to fonadhoo" (30 December 2026). Only works it out.
// The beach of a drawing runs all around it, so it also ran across the road. A mouth is the piece of road that goes over it: as wide as the end of the drawing on one side, as wide as the causeway on the other.
// It is worked out from the drawing and the causeway as they lie now, so they stay joined when one of them moves.
import { within, onEdge } from './cut.js';
const REACH = 30, BEACH = 9, MOST = 150; // metres: how far away the corner of the drawing may be, the beach with a little more, the longest mouth
// Spots along a line from s steps on, every h steps: [x, y, and the way it goes there].
function along(P, i, x, y, h, most) { const O = []; let [a, b] = [x, y], left = 0, s = 0; for (let k = i; k < P.length && s <= most; k++) { const [c, d] = P[k], l = Math.hypot(c - a, d - b); if (!l) continue; const u = (c - a) / l, v = (d - b) / l; let g = left; for (; g <= l && s <= most; g += h, s += h) O.push([a + u * g, b + v * g, u, v]); left = g - l; [a, b] = [c, d]; } return O; }
// From the crossing along the edge of the drawing to its corner beside the road: the spots on the way, or null when the edge just goes on.
function corner(R, i, step, X, t, side, h, reach) {
  const n = R.length, O = []; let [a, b] = X, s = 0, best = null; for (let k = step > 0 ? i : i - 1, c = 0; c < n; c++, k += step) { const p = R[(k + n) % n]; s += Math.hypot(p[0] - a, p[1] - b); if (s > reach) break; [a, b] = p; O.push(p); const x = p[0] - X[0], y = p[1] - X[1], l = (x * -t[1] + y * t[0]) * side, f = x * t[0] + y * t[1], v = l - Math.max(0, -f); if (l > h && (!best || v > best.v)) best = { v, n: O.length, l, s }; }
  return best && best.s < reach * .9 && s > best.s ? { p: O.slice(0, best.n), l: best.l } : null;
}
// rings: the edges of the drawing, P: the middle of the causeway, w: how wide it is, m: how many metres one step is. Gives { shape, sides, seam (where both whites meet) } for every place where it crosses an edge.
export function mouths(rings, P, w, m) {
  const O = [], h = w / 2; for (const R of rings) for (let i = 0; i < R.length; i++) {
    const [a, b] = R[(i + R.length - 1) % R.length], [c, d] = R[i]; for (let k = 1; k < P.length; k++) {
      const [e, f] = P[k - 1], u = P[k][0] - e, v = P[k][1] - f, q = u * (d - b) - v * (c - a); if (!q) continue; const r = ((a - e) * (d - b) - (b - f) * (c - a)) / q, z = ((a - e) * v - (b - f) * u) / q; if (r < 0 || r >= 1 || z < 0 || z >= 1) continue;
      const X = [e + u * r, f + v * r], l = Math.hypot(u, v), inside = within(R, X[0] + u / l / m, X[1] + v / l / m), W = inside ? [...P].reverse() : P, L = along(W, inside ? P.length - k : k, ...X, 2 / m, MOST / m); if (L.length < 3) continue;
      const t = [L[1][2], L[1][3]], turn = (c - a) * -t[1] + (d - b) * t[0] > 0 ? 1 : -1, C = [1, -1].map(s => corner(R, i, turn * s, X, t, s, h, REACH / m)); let end = L.findIndex(p => onEdge(R, p[0], p[1]).d > h + BEACH / m); if (end < 0) end = L.length - 1;
      end = Math.min(L.length - 1, Math.max(end, ...C.map(x => x ? Math.ceil((x.l - h) * 3 * m / 2) : 0))); const E = L[end], sides = C.map((x, j) => { const s = j ? -1 : 1, edge = p => [p[0] - p[3] * h * s, p[1] + p[2] * h * s]; if (!x) return L.slice(0, end + 1).map(edge);
        const A = x.p.at(-1), B = edge(E), g = Math.hypot(B[0] - A[0], B[1] - A[1]) * .45; return Array.from({ length: 13 }, (_, n) => { const y = n / 12, o = 1 - y; return [0, 1].map(j => A[j] * o ** 3 + (A[j] + t[j] * g) * 3 * o * o * y + (B[j] - E[2 + j] * g) * 3 * o * y * y + B[j] * y ** 3); }); });
      O.push({ sides, seam: [...[...C[0]?.p ?? [sides[0][0]]].reverse(), X, ...C[1]?.p ?? [sides[1][0]]], shape: [...(C[0]?.p ?? []), ...sides[0], ...[...sides[1]].reverse(), ...[...C[1]?.p ?? []].reverse(), X] });
    }
  }
  return O;
}
// The stretches of the causeway that lie on the beach of the drawing, also where it only runs beside it: lines, painted once more over the sand.
export function onBeach(rings, P, w, m) {
  const O = [], r = w / 2 + BEACH / m, L = P.length > 1 ? along(P, 1, ...P[0], 2 / m, 1e12) : []; if (!L.length) return O; L.push(P.at(-1)); const X = L.map(p => p[0]), Y = L.map(p => p[1]), b = [Math.min(...X) - r, Math.min(...Y) - r, Math.max(...X) + r, Math.max(...Y) + r];
  // Only the pieces of the edge that lie around the causeway count. That keeps it quick.
  const E = rings.flatMap(R => R.map((p, i) => [R[(i + R.length - 1) % R.length], p])).filter(([p, q]) => Math.max(p[0], q[0]) > b[0] && Math.min(p[0], q[0]) < b[2] && Math.max(p[1], q[1]) > b[1] && Math.min(p[1], q[1]) < b[3]);
  let run = null; L.forEach(([x, y], i) => { if (E.some(([p, q]) => { const u = q[0] - p[0], v = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * u + (y - p[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - p[0] - u * t, y - p[1] - v * t) < r; })) { if (!run) O.push(run = i ? [L[i - 1].slice(0, 2)] : []); run.push([x, y]); } else { if (run) run.push([x, y]); run = null; } }); return O.filter(q => q.length > 1);
}
