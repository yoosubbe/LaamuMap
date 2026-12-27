// The real corners of a plot: where its edge clearly turns. Points along a straight or slowly bending edge are not corners.
const R = 5;
export function real(s) {
  if (s.cor) return s.cor; const P = s.p.filter((p, i) => { const q = s.p[(i + 1) % s.p.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .01; }), n = P.length; if (n < 3) return s.cor = P;
  const walk = (i, d) => { let left = R, a = P[i], j = i; for (let k = 0; k < n; k++) { j = (j + d + n) % n; const b = P[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l >= left) return [a[0] + (b[0] - a[0]) * left / l, a[1] + (b[1] - a[1]) * left / l]; left -= l; a = b; } return a; };
  const T = P.map((p, i) => { const a = walk(i, -1), b = walk(i, 1), t = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]); return Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); });
  // A round corner has many points. The one that turns most stands for it.
  return s.cor = P.filter((p, i) => T[i] > .6 && P.every((q, j) => j === i || Math.hypot(p[0] - q[0], p[1] - q[1]) > R || T[j] < T[i] || T[j] === T[i] && j > i));
}
