// The grass strip in the middle of the causeways: "the bed in middle of the road", "yes i like that" (31 December 2026). Only works it out.
// It is worked out from the causeway as it lies now, so it goes along when a drive moves the causeway or gives it another width.
import { closest } from './measure.js';
const WIDE = 2, STEP = 5, OPEN = 45, FULL = 30, LEAST = 150; // metres: the strip, how close its spots are, the open road at both ends, where a way is all on its side, the shortest causeway with a strip
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const fine = (P, h) => { const O = []; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], n = Math.max(1, Math.ceil(far(P[i - 1], P[i]) / h)); for (let k = 0; k < n; k++) O.push([a + (c - a) * k / n, b + (d - b) * k / n]); } if (P.length) O.push(P.at(-1)); return O; };
// Without its first and last metres.
function inner(P, s) { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + far(P[i - 1], P[i])); return P.filter((_, i) => L[i] >= s && L.at(-1) - L[i] >= s); }
// P: the middle of the causeway, w: how wide it is, land(x, y): does a drawing show land there, m: how many metres one step is.
// Gives { way: the stretch over the sea, p: the strip on it, w: how wide the strip is, road: how wide the causeway is }. A narrow road gets a narrow strip, so that there is room on both sides.
export function medians(P, w, land, m) {
  const O = []; let run = []; const end = () => { const l = run.reduce((s, q, i) => s + (i ? far(run[i - 1], q) : 0), 0) * m, p = l < LEAST ? [] : inner(run, OPEN / m); if (p.length > 1) O.push({ way: run, p, w: Math.min(WIDE / m, w / 6), road: w }); run = []; };
  for (const q of fine(P, STEP / m)) if (land(...q)) end(); else run.push(q); end(); return O;
}
// People drive on the left. A way along the middle of the road goes to the left of the strip, and back to the middle at its ends. The numbers of the map grow to the right and down.
export function keepLeft(P, L, m) {
  if (P.length < 2) return P;
  for (const s of L) {
    const h = s.road / 2, X = s.way.map(q => q[0]), Y = s.way.map(q => q[1]), b = [Math.min(...X) - h, Math.min(...Y) - h, Math.max(...X) + h, Math.max(...Y) + h], by = (s.w / 2 + h) / 2, O = [P[0]]; let moved = false;
    const put = (p, u, v) => { if (p[0] < b[0] || p[1] < b[1] || p[0] > b[2] || p[1] > b[3]) return p; const c = closest(s.way, ...p); if (c.d > h) return p; const r = Math.min(1, Math.min(far(c.p, s.way[0]), far(c.p, s.way.at(-1))) * m / FULL), l = Math.hypot(c.u, c.v); if (!r || !l) return p; const d = (u * c.u + v * c.v < 0 ? -1 : 1) * by * r / l; moved = true; return [0, 1].map(i => c.p[i] + (i ? -c.u : c.v) * d + (p[i] - c.p[i]) * (1 - r)); };
    for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], u = q[0] - p[0], v = q[1] - p[1]; if (Math.max(p[0], q[0]) < b[0] || Math.min(p[0], q[0]) > b[2] || Math.max(p[1], q[1]) < b[1] || Math.min(p[1], q[1]) > b[3]) { O.push(q); continue; } const F = fine([p, q], 2 * STEP / m).map(z => put(z, u, v)); if (i === 1) O[0] = F[0]; O.push(...F.slice(1)); }
    if (moved) P = O;
  }
  return P;
}
