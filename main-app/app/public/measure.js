// Small sums about drives. The browser and the server both use them.
export const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), half = L => L.length ? [...L].sort((a, b) => a - b)[L.length >> 1] : null;
// A place every 4 metres, without the shaking of the GPS.
export function even(T, step) {
  const O = [T[0]]; let left = step; for (let i = 1; i < T.length; i++) { const l = far(T[i - 1], T[i]); let s = left; for (; s <= l; s += step) O.push([0, 1].map(k => T[i - 1][k] + (T[i][k] - T[i - 1][k]) * s / l)); left = s - l; } O.push(T.at(-1));
  return O.map((_, i) => { const w = Math.min(3, i, O.length - 1 - i), s = [0, 0]; for (let k = -w; k <= w; k++) { s[0] += O[i + k][0]; s[1] += O[i + k][1]; } return s.map(v => v / (2 * w + 1)); });
}

// The closest spot on a line, and which way the line goes there.
export function closest(P, x, y) { let b = null; for (let i = 1; i < P.length; i++) { const [a, c] = P[i - 1], u = P[i][0] - a, v = P[i][1] - c, t = Math.max(0, Math.min(1, ((x - a) * u + (y - c) * v) / (u * u + v * v || 1))), q = [a + u * t, c + v * t], d = Math.hypot(x - q[0], y - q[1]); if (!b || d < b.d) b = { d, p: q, u, v, end: t === 0 && i === 1 || t === 1 && i === P.length - 1 }; } return b; }
const steady = (V, w) => V.map((_, i) => { const r = Math.min(w, i, V.length - 1 - i), S = V.slice(i - r, i + r + 1); return S.reduce((s, v) => s + v, 0) / S.length; });
// A causeway of the open map takes the shape of the driven roads beside it. Where nobody drove yet it goes back to its own shape, slowly.
// D: [{ p, w }]. u: metres for one step of the map. Gives { p, w }, w is empty when nobody drove there.
export function alongDrives(P, D, u, reach = 60) {
  const Q = [P[0]], step = 6 / u; for (let i = 1; i < P.length; i++) { const l = far(P[i - 1], P[i]), n = Math.max(1, Math.round(l / step)); for (let k = 1; k <= n; k++) Q.push([0, 1].map(j => P[i - 1][j] + (P[i][j] - P[i - 1][j]) * k / n)); }
  const W = [], off = Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1]; let best = null; for (const d of D) { const c = closest(d.p, ...q); if (!c || c.end || c.d > reach / u || best && c.d > best.d) continue; const s = Math.abs(dx * c.v - dy * c.u) / (Math.hypot(dx, dy) * Math.hypot(c.u, c.v) || 1); if (s < .7) best = { ...c, w: d.w }; } if (best) W.push(best.w / u); return best && [best.p[0] - q[0], best.p[1] - q[1]]; });
  if (!W.length) return { p: P, w: null }; const n = 12;
  // Beside the driven part the step gets smaller over about 70 m.
  const full = off.map((o, i) => { if (o) return o; let a = null, l = n + 1; for (let k = 1; k <= n; k++) { const f = off[i - k] ?? off[i + k]; if (f) { a = f; l = k; break; } } return a ? a.map(v => v * (1 - l / (n + 1))) : [0, 0]; });
  const X = steady(full.map(o => o[0]), 3), Y = steady(full.map(o => o[1]), 3); return { p: Q.map((q, i) => [q[0] + X[i], q[1] + Y[i]]), w: W.length > Q.length / 2 ? half(W) : null };
}
// A road that was driven gets better with every drive over it. P: the road as it was drawn first, T: the drives, all in metres.
// Nobody drives in the middle: when there are drives both ways, the middle lies between them.
export function betterRoad(P, T, reach = 25) {
  let Q = [P[0]]; for (let i = 1; i < P.length; i++) { const l = far(P[i - 1], P[i]), n = Math.max(1, Math.round(l / 8)); for (let k = 1; k <= n; k++) Q.push([0, 1].map(j => P[i - 1][j] + (P[i][j] - P[i - 1][j]) * k / n)); }
  const mid = L => { L.sort((a, b) => a - b); const h = L.length >> 1; return L.length % 2 ? L[h] : (L[h - 1] + L[h]) / 2; }; let used = 0;
  for (let round = 0; round < 2; round++) {
    const go = Q.map(() => [[], []]); used = 0; for (const t of T) {
      let hit = 0; Q.forEach((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = far(a, b) || 1, x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l, best = [null, null];
        for (let j = 1; j < t.length; j++) { const p0 = t[j - 1], p1 = t[j]; if (Math.min(Math.abs(p0[0] - q[0]), Math.abs(p1[0] - q[0])) > 99 || Math.min(Math.abs(p0[1] - q[1]), Math.abs(p1[1] - q[1])) > 99) continue; const s0 = (p0[0] - q[0]) * x + (p0[1] - q[1]) * y, s1 = (p1[0] - q[0]) * x + (p1[1] - q[1]) * y; if (s0 === s1 || s0 * s1 > 0) continue;
          const f = s0 / (s0 - s1), o = -((p0[0] + (p1[0] - p0[0]) * f - q[0]) * y) + (p0[1] + (p1[1] - p0[1]) * f - q[1]) * x, w = s1 > s0 ? 0 : 1; if (Math.abs(s1 - s0) < far(p0, p1) * .7 || Math.abs(o) > reach) continue; if (best[w] === null || Math.abs(o) < Math.abs(best[w])) best[w] = o; }
        for (const w of [0, 1]) if (best[w] !== null) { go[i][w].push(best[w]); hit++; } }); if (hit > 3) used++; }
    const D = go.map(([a, b]) => a.length && b.length ? (mid(a) + mid(b)) / 2 : a.length ? mid(a) : b.length ? mid(b) : null), F = D.map((d, i) => { if (d !== null) return d; for (let k = 1; k < 6; k++) { const v = D[i - k] ?? D[i + k]; if (v != null) return v * (1 - k / 6); } return 0; }), S = steady(F, 4);
    Q = Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = far(a, b) || 1; return [q[0] - (b[1] - a[1]) / l * S[i], q[1] + (b[0] - a[0]) / l * S[i]]; });
  } return { p: Q, used };
}
// Fewer corners: nothing moves more than e.
export function thin(P, e) { if (P.length < 3) return P; const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]]; while (st.length) { const [a, b] = st.pop(), [x, y] = P[a], u = P[b][0] - x, v = P[b][1] - y, l = Math.hypot(u, v) || 1; let m = 0, k = 0; for (let i = a + 1; i < b; i++) { const d = Math.abs((P[i][0] - x) * v - (P[i][1] - y) * u) / l; if (d > m) { m = d; k = i; } } if (m > e) { keep[k] = 1; st.push([a, k], [k, b]); } } return P.filter((_, i) => keep[i]); }
