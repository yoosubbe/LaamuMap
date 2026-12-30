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
// The drives from "own" on are rides of visitors. They only help where one of the others drove too, and never count more than those.
// Gives also what is known every 40 m: [x, y, width or 0, drives one way, drives the other way].
// lane(q): on a road with a lane for each way, how far a lane is from the middle. People drive on the left, so when only one way was driven, the middle is that far to their right.
export function betterRoad(P, T, reach = 25, own = T.length, lane = null) {
  let Q = [P[0]]; for (let i = 1; i < P.length; i++) { const l = far(P[i - 1], P[i]), n = Math.max(1, Math.round(l / 8)); for (let k = 1; k <= n; k++) Q.push([0, 1].map(j => P[i - 1][j] + (P[i][j] - P[i - 1][j]) * k / n)); }
  const mid = L => { L.sort((a, b) => a - b); const h = L.length >> 1; return L.length % 2 ? L[h] : (L[h - 1] + L[h]) / 2; }; let used = 0, go = [], both = [], laned = false;
  for (let round = 0; round < 2; round++) {
    go = Q.map(() => [[], []]); both = Q.map(() => []); used = 0; const more = Q.map(() => [[], []]); T.forEach((t, no) => {
      let hit = 0; Q.forEach((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = far(a, b) || 1, x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l, best = [null, null];
        for (let j = 1; j < t.length; j++) { const p0 = t[j - 1], p1 = t[j]; if (Math.min(Math.abs(p0[0] - q[0]), Math.abs(p1[0] - q[0])) > 99 || Math.min(Math.abs(p0[1] - q[1]), Math.abs(p1[1] - q[1])) > 99) continue; const s0 = (p0[0] - q[0]) * x + (p0[1] - q[1]) * y, s1 = (p1[0] - q[0]) * x + (p1[1] - q[1]) * y; if (s0 === s1 || s0 * s1 > 0) continue;
          const f = s0 / (s0 - s1), o = -((p0[0] + (p1[0] - p0[0]) * f - q[0]) * y) + (p0[1] + (p1[1] - p0[1]) * f - q[1]) * x, w = s1 > s0 ? 0 : 1; if (Math.abs(s1 - s0) < far(p0, p1) * .7 || Math.abs(o) > reach) continue; if (best[w] === null || Math.abs(o) < Math.abs(best[w])) best[w] = o; }
        for (const w of [0, 1]) if (best[w] !== null) { (no < own ? go : more)[i][w].push(best[w]); hit++; } if (no < own && best[0] !== null && best[1] !== null) both[i].push([no, best[0] - best[1]]); }); if (hit > 3 && no < own) used++; });
    const near = (i, w) => { const L = go[i][w], M = more[i][w]; return L.length && M.length ? [...L, ...L, ...M.slice(0, L.length)] : L; };
    const side = i => { const v = lane?.(Q[i], Q[Math.max(0, i - 1)], Q[Math.min(Q.length - 1, i + 1)]) || 0; if (v) laned = true; return v; };
    const D = go.map((_, i) => [near(i, 0), near(i, 1)]).map(([a, b], i) => a.length && b.length ? (mid(a) + mid(b)) / 2 : a.length ? mid(a) - side(i) : b.length ? mid(b) + side(i) : null), F = D.map((d, i) => { if (d !== null) return d; for (let k = 1; k < 6; k++) { const v = D[i - k] ?? D[i + k]; if (v != null) return v * (1 - k / 6); } return 0; }), S = steady(F, 4);
    Q = Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = far(a, b) || 1; return [q[0] - (b[1] - a[1]) / l * S[i], q[1] + (b[0] - a[0]) / l * S[i]]; });
  }
  // There and back in one drive has the same mistake both ways, so the distance between the two is right. It is about half of the road.
  // Someone who rides in the middle both ways says nothing about the width.
  // On a road with two lanes, many drives that went only one way each say it too: the middle of 5 or more there, and of 5 or more back.
  const lanes = i => { if (!lane?.(Q[i], Q[i - 1], Q[Math.min(Q.length - 1, i + 1)])) return 0; const L = []; for (let k = Math.max(0, i - 12); k <= Math.min(Q.length - 1, i + 12); k++) { const [a, b] = go[k]; if (a.length > 4 && b.length > 4) L.push(2 * (mid(a) - mid(b))); } return L.length > 7 ? half(L) : 0; };
  const spots = []; for (let i = 2; i < Q.length; i += 5) { const by = new Map(); for (let k = Math.max(0, i - 12); k <= Math.min(Q.length - 1, i + 12); k++) for (const [no, d] of both[k]) by.has(no) ? by.get(no).push(d) : by.set(no, [d]); const W = [...by.values()].filter(L => L.length > 7).map(L => 2 * half(L)), v = W.length > 1 ? half(W) : lanes(i), w = v < 3 ? 0 : Math.round(Math.min(16, v) * 2) / 2, c = k => half([-2, -1, 0, 1, 2].map(o => go[i + o]?.[k].length).filter(v => v !== undefined)); if (c(0) || c(1)) spots.push([...Q[i], w, c(0), c(1)]); }
  return { p: Q, used, spots, laned };
}
// Fewer corners: nothing moves more than e.
export function thin(P, e) { if (P.length < 3) return P; const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]]; while (st.length) { const [a, b] = st.pop(), [x, y] = P[a], u = P[b][0] - x, v = P[b][1] - y, l = Math.hypot(u, v) || 1; let m = 0, k = 0; for (let i = a + 1; i < b; i++) { const d = Math.abs((P[i][0] - x) * v - (P[i][1] - y) * u) / l; if (d > m) { m = d; k = i; } } if (m > e) { keep[k] = 1; st.push([a, k], [k, b]); } } return P.filter((_, i) => keep[i]); }

/* ---------- the roads of the open map are a draft, the drives correct them ---------- */
export const SURE = 3; // this many drives each way, and a road is checked
const REACH = 30; // metres: this close and the same way, and it is the same road
const lineMap = C => { const m = new Map(), key = (x, y) => Math.floor(x / C) + ' ' + Math.floor(y / C); return { add(p, o) { for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], n = Math.ceil(far(a, b) / C) + 1, e = { a, b, o }; let last = ''; for (let k = 0; k <= n; k++) { const q = key(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); if (q !== last) { m.has(q) ? m.get(q).push(e) : m.set(q, [e]); last = q; } } } },
  // The closest line that runs the same way.
  at(x, y, dx, dy, r, not) { const l = Math.hypot(dx, dy) || 1, cx = Math.floor(x / C), cy = Math.floor(y / C); let best = null; for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) for (const e of m.get(i + ' ' + j) ?? []) { if (e.o === not) continue; const c = closest([e.a, e.b], x, y); if (c.d > r || best && c.d >= best.d || Math.abs(dx * c.v - dy * c.u) / (l * Math.hypot(c.u, c.v) || 1) > .4) continue; best = c; best.o = e.o; } return best; }, get empty() { return !m.size; } }; };
const steps = (p, s) => { const Q = [p[0]]; for (let i = 1; i < p.length; i++) { const n = Math.max(1, Math.round(far(p[i - 1], p[i]) / s)); for (let k = 1; k <= n; k++) Q.push([0, 1].map(j => p[i - 1][j] + (p[i][j] - p[i - 1][j]) * k / n)); } return Q; };
// Which driven roads run along a road of the open map. S: its roads [{ p }], D: the driven ones [{ p }], u: metres for one step of the map.
// Gives the pushes [[x, y, dx, dy]] and for every driven road the parts that are a road of their own.
export function pushes(S, D, u) {
  const P = [], own = [], O = lineMap(60 / u), V = lineMap(60 / u); for (const s of S) O.add(s.p, s); for (const d of D) V.add(d.p, d);
  for (const d of D) {
    const Q = steps(d.p, 10 / u), on = Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], c = O.at(...q, dx, dy, REACH / u); if (!c) return false;
      // Two driven roads beside one road of the open map: it belongs to the closer one, the other is a road of its own.
      const other = c.d * u > 8 && V.at(...c.p, dx, dy, c.d - 5 / u, d); if (other) return false; P.push([...c.p, q[0] - c.p[0], q[1] - c.p[1]]); return true; });
    for (let i = 1; i < on.length - 1; i++) if (!on[i] && on[i - 1] && on.slice(i + 1, i + 5).includes(true)) on[i] = true;
    let L = []; Q.forEach((q, i) => { if (!on[i]) { if (!L.length && i) L.push(Q[i - 1]); L.push(q); } else if (L.length) { L.push(q); own.push({ d, p: L }); L = []; } }); if (L.length > 1) own.push({ d, p: L });
  } return { P, own };
}
// Everything near a push goes along, less and less over 60 m, so crossings stay together.
export function pushed(P, u) {
  if (!P.length) return null; const C = 60 / u, grid = new Map(); for (const p of P) { const k = Math.floor(p[0] / C) + ' ' + Math.floor(p[1] / C); grid.has(k) ? grid.get(k).push(p) : grid.set(k, [p]); }
  return ([x, y]) => { const cx = Math.floor(x / C), cy = Math.floor(y / C); let w = 0, a = 0, b = 0, top = 0; for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) for (const p of grid.get(i + ' ' + j) ?? []) { const t = 1 - Math.hypot(p[0] - x, p[1] - y) / C; if (t <= 0) continue; const f = t ** 6; w += f; a += f * p[2]; b += f * p[3]; if (t > top) top = t; } if (!w) return null; const s = Math.min(1, top / .8), z = s * s * (3 - 2 * s); return [x + a / w * z, y + b / w * z]; };
}
// What is known about the roads: from the drives (d.k: [[x, y, width or 0, checked]] every 40 m) and what a person set by hand.
// H: [{ p, w }] pieces of the open map as it was drawn first, w in metres.
function knownOf(D, H, u) {
  const V = lineMap(60 / u), M = lineMap(60 / u); for (const d of D) if (d.p.length > 1) V.add(d.p, d); H.forEach((h, no) => M.add(h.p, { ...h, no }));
  return { empty: V.empty && M.empty, hand: (q, dx, dy) => M.empty ? null : M.at(...q, dx, dy, 3 / u)?.o ?? null, drive(q, dx, dy) { if (V.empty) return null; const c = V.at(...q, dx, dy, 9 / u); if (!c) return null; let k = null, kd = 45 / u; for (const s of c.o.k ?? []) { const l = Math.hypot(s[0] - q[0], s[1] - q[1]); if (l < kd) { kd = l; k = s; } } return { d: c.o, w: c.o.hand ? c.o.w : k?.[2] || 0, ok: !!k?.[3] }; } };
}
// One road in pieces of the same width: [{ p, w, ok, no }], w in the numbers of the map. ok: checked by the drives. no: which width by hand.
function pieces(Q, F, w, K, u) {
  const L = Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], a0 = F[Math.max(0, i - 1)], b0 = F[Math.min(F.length - 1, i + 1)], h = K.hand(F[i], b0[0] - a0[0], b0[1] - a0[1]), v = K.drive(q, b[0] - a[0], b[1] - a[1]); return { w: h ? h.w / u : v?.w ? v.w / u : w, ok: !!v?.ok }; });
  const O = []; for (let i = 0; i < Q.length - 1; i++) { const o = O.at(-1), k = L[i]; if (o && Math.abs(o.w - k.w) < 1e-6 && o.ok === k.ok) o.p.push(Q[i + 1]); else O.push({ p: [Q[i], Q[i + 1]], ...k }); } return O;
}
// The roads of the open map as the drives say. They are a draft, so they go all the way to where someone drove, with every bend.
// W: causeways [{ p, w }], w in metres. S: roads [{ p, w }]. D: driven roads. H: widths by hand. go moves a single place too, or gives null.
export function openShape(W, S, D, u, H = []) {
  const push = [], K = knownOf(D, H, u), strips = W.map(w => { const r = alongDrives(w.p, D, u), F = r.p.map(q => closest(w.p, ...q).p); r.p.forEach((q, i) => { if (far(q, F[i]) * u > .5) push.push([...F[i], q[0] - F[i][0], q[1] - F[i][1]]); }); return { p: r.p, w: w.w / u, by: K.empty ? [{ p: r.p, w: w.w / u, ok: false }] : pieces(r.p, F, w.w / u, K, u) }; });
  // Near a causeway only the causeway pushes, so that it meets the road on land.
  const s = pushes([...S, ...strips], D, u), go = pushed([...push, ...s.P.filter(p => !push.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) * u < 40))], u);
  const B = L => L.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e12, 1e12, -1e12, -1e12]), near = [...D.filter(d => d.p.length > 1), ...H].map(d => B(d.p)), r = 90 / u, streets = [];
  S.forEach((o, no) => { const b = K.empty ? null : B(o.p); if (!b || !near.some(n => n[0] < b[2] + r && n[2] > b[0] - r && n[1] < b[3] + r && n[3] > b[1] - r)) return streets.push({ ...o, no, ok: false }); const F = steps(o.p, 12 / u), Q = F.map(q => go?.(q) ?? q); for (const x of pieces(Q, F, o.w, K, u)) streets.push({ ...x, p: thin(x.p, .3 / u), no, join: o.join }); });
  return { strips, streets, own: s.own.flatMap(o => pieces(steps(o.p, 12 / u), steps(o.p, 12 / u), o.d.w / u, { ...K, hand: () => null }, u).map(x => ({ ...x, d: o.d }))), go };
}

// How far it is to the land, below zero inside, and the closest spot on its edge. Farther than "most" is just "far".
// The edges lie in squares, so that only the ones close by are looked at. Without that, all islands together kept a phone busy for seconds.
function landOf(R, most) {
  const C = most / 2, cell = (a, b) => a * 1e6 + b, G = new Map(), H = new Map(), row = y => Math.floor(y / C), E = []; let x0 = 1e12, y0 = 1e12, x1 = -1e12, y1 = -1e12;
  const put = (m, k, v) => { const L = m.get(k); if (L) L.push(v); else m.set(k, [v]); };
  R.forEach((r, n) => {
    if (r.x0 < x0) x0 = r.x0; if (r.y0 < y0) y0 = r.y0; if (r.x1 > x1) x1 = r.x1; if (r.y1 > y1) y1 = r.y1; const P = r.p;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const p = P[j][0], q = P[j][1], u = P[i][0], w = P[i][1], k = E.length, a = row(Math.min(p, u)), a1 = row(Math.max(p, u)), b = row(Math.min(q, w)), b1 = row(Math.max(q, w)); E.push(p, q, u, w, n);
      for (let c = b; c <= b1; c++) { for (let e = a; e <= a1; e++) put(G, cell(e, c), k); if (q !== w) put(H, c, k); } // H: by height only, for "inside"
    }
  });
  return (x, y) => {
    let d = 1e9, to = null; if (x < x0 - most || x > x1 + most || y < y0 - most || y > y1 + most) return { d, to };
    const a = row(x), b = row(y); for (let n = 0; n <= 3 && (n - 1) * C < d; n++) for (let i = a - n; i <= a + n; i++) for (let j = b - n; j <= b + n; j += n && Math.abs(i - a) < n ? 2 * n : 1) { const L = G.get(cell(i, j)); if (L) for (const k of L) { const p = E[k], q = E[k + 1], v = E[k + 2] - p, z = E[k + 3] - q, t = Math.max(0, Math.min(1, ((x - p) * v + (y - q) * z) / (v * v + z * z || 1))), X = x - p - v * t, Y = y - q - z * t, l = Math.sqrt(X * X + Y * Y); if (l < d) { d = l; to = [p + v * t, q + z * t]; } } }
    const L = H.get(b); let inside = false; if (L) for (let i = 0; i < L.length;) { const n = E[L[i] + 4]; let here = false; for (; i < L.length && E[L[i] + 4] === n; i++) { const k = L[i], q = E[k + 1], w = E[k + 3]; if (q > y !== w > y && x < E[k] + (E[k + 2] - E[k]) * (y - q) / (w - q)) here = !here; } if (here) inside = R[n].lane || !inside; }
    return { d: inside ? -d : d, to };
  };
}
// The roads of the open map stop where a drawing is, because the drawing has its own. R: the land of the drawings, as rings with a box.
// A road that runs beside that land is the same road a second time, so it goes away too, also a short one a little farther away. What is left reaches the land, so that both are one road.
export function beside(S, R, u) {
  R = R.filter(r => r.lane !== 2); // The small white pieces only fill a gap in a road, they are no land of their own.
  const NEAR = 24 / u, STEP = 6 / u, LONG = 45 / u, SAME = 75 / u, out = [];
  const land = landOf(R, SAME);
  for (const s of S) {
    // The road from one village to another (join) stays whole. Where a drawing has a street of its own, that lies on top of it.
    if (s.join) { out.push(s); continue; }
    const P = []; for (let i = 0; i < s.p.length; i++) { if (i) { const [a, b] = s.p[i - 1], [c, e] = s.p[i], n = Math.max(1, Math.round(Math.hypot(c - a, e - b) / STEP)); for (let k = 1; k < n; k++) P.push([a + (c - a) * k / n, b + (e - b) * k / n, 1]); } P.push(s.p[i]); }
    const L = P.map(p => land(p[0], p[1])); if (L.every(l => l.d >= NEAR)) { out.push(s); continue; }
    for (let i = 0; i < P.length; i++) { if (L[i].d < NEAR) continue; let j = i, a, b, long = 0, most = L[i].d; while (j + 1 < P.length && L[j + 1].d >= NEAR) { long += Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]); j++; most = Math.max(most, L[j].d); } a = i; b = j; i = j; if (long < LONG || most < SAME && long < LONG * 7) continue;
      const reach = (k, d) => { const tail = []; for (let n = 0; n < LONG / STEP; n++) { k += d; if (!P[k]) return L[k - d].d < NEAR && L[k - d].d > 0 && n ? [...tail, L[k - d].to] : tail; tail.push(P[k]); if (L[k].d < -4 / u) return tail; } const m = tail.findIndex((_, n) => L[(d > 0 ? b : a) + d * (n + 1)].d < NEAR * .8); return m < 0 ? tail : [...tail.slice(0, m + 1), L[(d > 0 ? b : a) + d * (m + 1)].to]; };
      const Q = [...a > 0 ? reach(a, -1).reverse() : [], ...P.slice(a, b + 1), ...b < P.length - 1 ? reach(b, 1) : []]; out.push({ ...s, p: Q.filter((p, n) => !p[2] || !n || n === Q.length - 1).map(p => [p[0], p[1]]) }); }
  }
  return out;
}

// Some drawings have their own shore. There the land and the green edge of the open map go away, and its beach lies under the new land without a hole. Only a lagoon stays open: a hole with hardly any land of a drawing in it.
// A: { ground, edge, sand }, each a list of pieces, a piece is a list of rings. R: the shores as rings. Gives the same, for the new map.
export function ownShore(A, R, u) {
  if (!R.length) return A; const boxes = new Map(), boxOf = P => { let b = boxes.get(P); if (!b) { b = [1e12, 1e12, -1e12, -1e12]; for (const [x, y] of P) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } boxes.set(P, b); } return b; };
  const inside = (P, x, y) => { const b = boxOf(P); if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) return false; let o = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[j][1] > y !== P[i][1] > y && x < (P[i][0] - P[j][0]) * (y - P[j][1]) / (P[i][1] - P[j][1]) + P[j][0]) o = !o; return o; };
  const near = 90 / u, mine = q => { const L = q[0], n = Math.max(1, Math.floor(L.length / 24)); let k = 0, all = 0; for (let i = 0; i < L.length; i += n) { all++; const [x, y] = L[i]; if (R.some(P => [[0, 0], [near, 0], [-near, 0], [0, near], [0, -near]].some(([a, b]) => inside(P, x + a, y + b)))) k++; } return k > all * .7; };
  const lagoon = H => H.filter(p => R.some(P => inside(P, p[0], p[1]))).length < H.length * .05 && R.every(P => P.filter(p => inside(H, p[0], p[1])).length < 4);
  return { ...A, ground: A.ground.filter(q => !mine(q)), edge: A.edge.filter(q => !mine(q)), sand: A.sand.map(q => mine(q) ? q.filter((H, i) => !i || lagoon(H)) : q) };
}
