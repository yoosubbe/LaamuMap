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

/* ---------- drives move the roads of the open map a little ---------- */
// Which driven roads run along a road of the open map. S: its roads [{ p }], D: the driven ones [{ p, n }], u: metres for one step of the map.
// Gives the pushes [[x, y, dx, dy]] and for every driven road the parts that are a road of their own.
export function pushes(S, D, u) {
  const C = 60 / u, grid = new Map(), key = (x, y) => Math.floor(x / C) + ' ' + Math.floor(y / C), P = [], own = [];
  for (const s of S) for (let i = 1; i < s.p.length; i++) { const [a, b] = [s.p[i - 1], s.p[i]], n = Math.ceil(far(a, b) / C) + 1; let last = ''; for (let k = 0; k <= n; k++) { const q = key(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); if (q !== last) { grid.has(q) ? grid.get(q).push([a, b]) : grid.set(q, [[a, b]]); last = q; } } }
  for (const d of D) {
    // Phones are a few metres off, so one drive moves a road 2 m at the most, and every drive more another 2 m.
    const most = Math.min(20, 2 * (d.n ?? 1)) / u, Q = [d.p[0]]; for (let i = 1; i < d.p.length; i++) { const l = far(d.p[i - 1], d.p[i]), n = Math.max(1, Math.round(l * u / 10)); for (let k = 1; k <= n; k++) Q.push([0, 1].map(j => d.p[i - 1][j] + (d.p[i][j] - d.p[i - 1][j]) * k / n)); }
    const on = Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, cx = Math.floor(q[0] / C), cy = Math.floor(q[1] / C); let best = null; for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const s of grid.get(x + ' ' + y) ?? []) { const c = closest(s, ...q); if (c.d * u > 22 || best && c.d >= best.d || Math.abs(dx * c.v - dy * c.u) / (l * Math.hypot(c.u, c.v) || 1) > .4) continue; best = c; } if (!best) return false; const v = [q[0] - best.p[0], q[1] - best.p[1]], m = Math.hypot(...v), f = m > most ? most / m : 1; P.push([...best.p, v[0] * f, v[1] * f]); return true; });
    for (let i = 1; i < on.length - 1; i++) if (!on[i] && on[i - 1] && on.slice(i + 1, i + 5).includes(true)) on[i] = true;
    let L = []; Q.forEach((q, i) => { if (!on[i]) { if (!L.length && i) L.push(Q[i - 1]); L.push(q); } else if (L.length) { L.push(q); own.push({ d, p: L }); L = []; } }); if (L.length > 1) own.push({ d, p: L });
  } return { P, own };
}
// Everything near a push goes along, less and less over 60 m, so crossings stay together.
export function pushed(P, u) {
  if (!P.length) return null; const C = 60 / u, grid = new Map(); for (const p of P) { const k = Math.floor(p[0] / C) + ' ' + Math.floor(p[1] / C); grid.has(k) ? grid.get(k).push(p) : grid.set(k, [p]); }
  return ([x, y]) => { const cx = Math.floor(x / C), cy = Math.floor(y / C); let w = 0, a = 0, b = 0, top = 0; for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) for (const p of grid.get(i + ' ' + j) ?? []) { const t = 1 - Math.hypot(p[0] - x, p[1] - y) / C; if (t <= 0) continue; const f = t ** 6; w += f; a += f * p[2]; b += f * p[3]; if (t > top) top = t; } if (!w) return null; const s = Math.min(1, top / .8), z = s * s * (3 - 2 * s); return [x + a / w * z, y + b / w * z]; };
}
// The road with more places on it, moved.
export function moveRoad(p, go, u) {
  if (!p.some(go) && !p.some((q, i) => i && go([(q[0] + p[i - 1][0]) / 2, (q[1] + p[i - 1][1]) / 2]))) { let far9 = false; for (let i = 1; i < p.length && !far9; i++) { const l = far(p[i - 1], p[i]) * u; for (let k = 40; k < l; k += 40) if (go([0, 1].map(j => p[i - 1][j] + (p[i][j] - p[i - 1][j]) * k / l))) { far9 = true; break; } } if (!far9) return p; }
  const O = [go(p[0]) ?? p[0]]; for (let i = 1; i < p.length; i++) { const n = Math.max(1, Math.round(far(p[i - 1], p[i]) * u / 12)); for (let k = 1; k <= n; k++) { const q = [0, 1].map(j => p[i - 1][j] + (p[i][j] - p[i - 1][j]) * k / n), m = go(q); if (m) O.push(m); else if (k === n) O.push(q); } } return O;
}
// The roads of the open map as the drives say: the causeways follow them at once, other roads move a little with every drive.
// W: causeways [{ p, w }], w in metres. S: roads [{ p }]. D: driven roads. go moves a single place too, or gives null.
export function openShape(W, S, D, u) {
  const push = [], strips = W.map(w => { const r = alongDrives(w.p, D, u); r.p.forEach(q => { const c = closest(w.p, ...q); if (c.d * u > .5) push.push([...c.p, q[0] - c.p[0], q[1] - c.p[1]]); }); return { p: r.p, w: Math.max(r.w ?? 0, w.w / u) }; });
  // Near a causeway only the causeway pushes, so that it meets the road on land.
  const s = pushes([...S, ...strips], D, u), go = pushed([...push, ...s.P.filter(p => !push.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) * u < 40))], u);
  return { strips, streets: S.map(r => ({ ...r, p: go ? moveRoad(r.p, go, u) : r.p })), own: s.own, go };
}
