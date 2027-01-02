// A block from a drive around it. Only calculating, in metres: P = [[x, y], ...]. Nothing here knows the screen or the phone.
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const sizeOf = P => P.reduce((s, p, i) => { const n = P[(i + 1) % P.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0) / 2;
export const longOf = P => P.reduce((s, p, i) => i ? s + far(P[i - 1], p) : 0, 0);
// How far a place is from the line from a to b.
const away = (p, a, b) => { const u = b[0] - a[0], v = b[1] - a[1], l = u * u + v * v, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / l)) : 0; return Math.hypot(p[0] - a[0] - u * t, p[1] - a[1] - v * t); };
const cross = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
// Do the sides cross each other? Then it is no block.
export const tangled = P => P.some((a, i) => P.some((c, j) => j > i + 1 && !(i === 0 && j === P.length - 1) && cross(a, P[i + 1], c, P[(j + 1) % P.length])));

// The drive as one closed round. What was driven twice, or before and after the round, is left out.
export function round(T) {
  const n = T.length, all = longOf(T); let at = 0, best = null; const L = T.map((p, i) => at += i ? far(T[i - 1], p) : 0);
  for (let i = 0; i < n && L[i] < all * .35; i++) for (let j = n - 1; j > i && L[j] - L[i] > all * .5; j--) { const d = far(T[i], T[j]), s = Math.max(0, d - 6) * 8 + (all - (L[j] - L[i])) * .25 + d; if (!best || s < best.s) best = { s, i, j, d }; }
  return best ? { P: T.slice(best.i, best.j + 1), open: best.d } : { P: T, open: far(T[0], T.at(-1)) };
}
// A place every 2 metres, each one the middle of what is around it. This takes out the shaking of the GPS.
function even(P) {
  const R = [...P, P[0]], O = []; let left = 0; for (let i = 1; i < R.length; i++) { const l = far(R[i - 1], R[i]); let s = left; for (; s < l; s += 2) O.push([0, 1].map(k => R[i - 1][k] + (R[i][k] - R[i - 1][k]) * s / l)); left = s - l; }
  const n = O.length, w = 2; return O.map((_, i) => { const s = [0, 0]; for (let k = -w; k <= w; k++) { const p = O[(i + k + n) % n]; s[0] += p[0]; s[1] += p[1]; } return s.map(v => v / (2 * w + 1)); });
}
// Which places are corners: the ones that stay when everything within "tol" of a straight line is left out.
function corners(P, tol) {
  const n = P.length; let a = 0, b = 0, m = -1; const mid = [0, 1].map(k => P.reduce((s, p) => s + p[k], 0) / n); P.forEach((p, i) => { const d = far(p, mid); if (d > m) { m = d; a = i; } }); m = -1; P.forEach((p, i) => { const d = far(p, P[a]); if (d > m) { m = d; b = i; } });
  const C = new Set([a, b]), go = (i, len) => { let k = 0, d = tol; for (let q = 1; q < len; q++) { const e = away(P[(i + q) % n], P[i % n], P[(i + len) % n]); if (e > d) { d = e; k = q; } } if (k) { C.add((i + k) % n); go(i, k); go((i + k) % n, len - k); } };
  go(a, (b - a + n) % n); go(b, (a - b + n) % n); return [...C].sort((x, y) => x - y);
}
// The straight line that fits best through the places of one side, without the bends at its ends.
function side(P, i, j) {
  const n = P.length, len = (j - i + n) % n || n, cut = Math.min(5, Math.floor(len / 4)), L = []; for (let k = cut; k <= len - cut; k++) L.push(P[(i + k) % n]); const m = [0, 1].map(k => L.reduce((s, p) => s + p[k], 0) / L.length); let xx = 0, xy = 0, yy = 0; for (const p of L) { const u = p[0] - m[0], v = p[1] - m[1]; xx += u * u; xy += u * v; yy += v * v; }
  const a = Math.atan2(2 * xy, xx - yy) / 2, d = [Math.cos(a), Math.sin(a)], w = [P[j][0] - P[i][0], P[j][1] - P[i][1]]; return { m, d: d[0] * w[0] + d[1] * w[1] < 0 ? d.map(v => -v) : d, len: len * 2, i, j };
}
const turn = (s, t) => Math.abs(Math.atan2(s.d[0] * t.d[1] - s.d[1] * t.d[0], s.d[0] * t.d[0] + s.d[1] * t.d[1]));
const meet = (s, t) => { const q = s.d[0] * t.d[1] - s.d[1] * t.d[0], k = ((t.m[0] - s.m[0]) * t.d[1] - (t.m[1] - s.m[1]) * t.d[0]) / q; return [s.m[0] + s.d[0] * k, s.m[1] + s.d[1] * k]; };
// The middle lines of the roads around the block, with their crossings as corners. Null when the drive was no round.
export function trace(T, tol = 6) {
  if (T.length < 8) return null; const { P: Q, open } = round(T); if (Q.length < 8) return null; const P = even(Q); if (P.length < 20) return null; let C = corners(P, tol); const all = P.length * 2, short = Math.min(18, all * .08);
  // A road that bends a little stays one road, and the round of a street corner is no side of its own.
  for (let again = true; again && C.length > 3;) { again = false; const S = C.map((c, i) => side(P, c, C[(i + 1) % C.length])), flat = S.map((s, i) => [turn(S[(i + S.length - 1) % S.length], s), i]).sort((a, b) => a[0] - b[0])[0]; if (flat[0] < .4) { C.splice(flat[1], 1); again = true; continue; }
    const s = S.map((s, i) => [s.len, i]).sort((a, b) => a[0] - b[0])[0]; if (s[0] < short) { const i = s[1], k = (i + 1) % C.length, a = C[i], l = (C[k] - a + P.length) % P.length; C[i] = (a + (l >> 1)) % P.length; C.splice(k, 1); C.sort((x, y) => x - y); again = true; } }
  if (C.length < 3) return null; const S = C.map((c, i) => side(P, c, C[(i + 1) % C.length]));
  const R = S.map((s, i) => { const b = S[(i + S.length - 1) % S.length], p = P[s.i], q = turn(b, s) > .3 ? meet(b, s) : null; return q && far(q, p) < 18 ? q : p; }); return tangled(R) || Math.abs(sizeOf(R)) < 60 ? null : { P: R, open };
}
// The same block with every side moved "by" metres to the inside, or to the outside with less than 0. Null when nothing would be left.
export function inset(P, by) {
  const s = Math.sign(sizeOf(P)), n = P.length, D = P.map((p, i) => { const q = P[(i + 1) % n], l = far(p, q) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; });
  const R = P.map((p, i) => { const a = D[(i + n - 1) % n], b = D[i], u = [-(a[1] + b[1]) * s, (a[0] + b[0]) * s], c = Math.hypot(...u) / 2, l = Math.hypot(...u) || 1, k = by / Math.max(.3, c); return [p[0] + u[0] / l * k, p[1] + u[1] / l * k]; });
  return Math.sign(sizeOf(R)) !== s || Math.abs(sizeOf(R)) < 20 || tangled(R) || R.some((p, i) => { const q = R[(i + 1) % n]; return (q[0] - p[0]) * D[i][0] + (q[1] - p[1]) * D[i][1] < 0; }) ? null : R;
}
