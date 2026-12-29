// Where the drawing lies on the world. place = { a, b, tx, ty } turns drawing points into Web Mercator (0 to 256).
const R = 6378137;
export const toWorld = (p, x, y) => [p.a * x - p.b * y + p.tx, p.b * x + p.a * y + p.ty];
export const fromWorld = (p, X, Y) => { const d = p.a * p.a + p.b * p.b, u = X - p.tx, v = Y - p.ty; return [(p.a * u + p.b * v) / d, (p.a * v - p.b * u) / d]; };
export const llToWorld = (lat, lng) => { const s = Math.min(.9999, Math.max(-.9999, Math.sin(lat * Math.PI / 180))); return [(lng + 180) / 360 * 256, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256]; };
export const worldToLl = (X, Y) => ({ lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * Y / 256))) * 180 / Math.PI, lng: X / 256 * 360 - 180 });
export const toLl = (p, x, y) => worldToLl(...toWorld(p, x, y));
export const fromLl = (p, lat, lng) => fromWorld(p, ...llToWorld(lat, lng));
export const metresPerUnit = (p, x = 5000, y = 5400) => Math.hypot(p.a, p.b) * 2 * Math.PI * R * Math.cos(toLl(p, x, y).lat * Math.PI / 180) / 256;
export const okPlace = p => !!p && ['a', 'b', 'tx', 'ty'].every(k => Number.isFinite(p[k])) && Math.hypot(p.a, p.b) > 1e-9 && Math.hypot(p.a, p.b) < 1;
// Best position for pairs of [x, y, X, Y]: moved, turned and resized, never bent.
export function fit(P) {
  if (P.length < 2) return null; const n = P.length, m = i => P.reduce((s, p) => s + p[i], 0) / n, [mx, my, MX, MY] = [0, 1, 2, 3].map(m); let c = 0, s = 0, d = 0;
  for (const [x, y, X, Y] of P) { const u = x - mx, v = y - my, U = X - MX, V = Y - MY; c += u * U + v * V; s += u * V - v * U; d += u * u + v * v; } if (d < 1e-6) return null;
  const a = c / d, b = s / d; return { a, b, tx: MX - a * mx + b * my, ty: MY - b * mx - a * my };
}
export const distance = (a, b, c, d) => { const r = Math.PI / 180, q = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(q)); };
export const lengthOf = P => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; };
// Two positions after each other: first q, then p. And the way back.
export const mul = (p, q) => ({ a: p.a * q.a - p.b * q.b, b: p.b * q.a + p.a * q.b, tx: p.a * q.tx - p.b * q.ty + p.tx, ty: p.b * q.tx + p.a * q.ty + p.ty });
export const inv = p => { const d = p.a * p.a + p.b * p.b, a = p.a / d, b = -p.b / d; return { a, b, tx: -(a * p.tx - b * p.ty), ty: -(b * p.tx + a * p.ty) }; };
export const sizeOf = p => Math.hypot(p.a, p.b), turnOf = p => Math.atan2(p.b, p.a);

/* ---------- placing a drawing with points: { x, y, lat, lng } ---------- */
const pair = p => [p.x, p.y, ...llToWorld(p.lat, p.lng)], gap = (P, p) => { const w = toWorld(P, p.x, p.y), q = llToWorld(p.lat, p.lng); return Math.hypot(w[0] - q[0], w[1] - q[1]) / Math.hypot(P.a, P.b) * metresPerUnit(P, p.x, p.y); };
// Finds the best position. With four points or more, one bad point can be told from the good ones.
export function solve(L) {
  const P = L.length > 1 ? fit(L.map(pair)) : null; if (!okPlace(P)) return null; const off = L.map(p => gap(P, p)), worst = Math.max(...off); let bad = null;
  if (L.length > 3 && worst > 10) { const T = L.map((p, i) => { const R = L.filter((_, j) => j !== i), Q = fit(R.map(pair)); return okPlace(Q) ? { i, in: Math.max(...R.map(r => gap(Q, r))), out: gap(Q, p) } : null; }).filter(Boolean).sort((a, b) => a.in - b.in)[0]; if (T && T.out > 15 && T.in < worst * .6) bad = T.i; }
  let wide = 0; for (const a of L) for (const b of L) wide = Math.max(wide, distance(a.lat, a.lng, b.lat, b.lng)); return { P, off, worst, bad, wide, good: bad === null && worst <= 15 };
}
// The position from any number of points, beginning with a rough one. One point only moves the drawing, two that are more than "reach" metres apart also turn and resize it.
export function settle(rough, L, reach = 60) {
  const S = solve(L); if (S && S.wide > reach) { if (S.bad === null) return S.P; const P = fit(L.filter((_, i) => i !== S.bad).map(pair)); return okPlace(P) ? P : S.P; } if (!L.length) return rough;
  let dx = 0, dy = 0; for (const p of L) { const w = toWorld(rough, p.x, p.y), q = llToWorld(p.lat, p.lng); dx += (q[0] - w[0]) / L.length; dy += (q[1] - w[1]) / L.length; } return { ...rough, tx: rough.tx + dx, ty: rough.ty + dy };
}
// Reads "1.90650, 73.54120", as people copy it. Also with N and E, or the two the other way round for the Maldives.
export function readLl(text) {
  const n = String(text ?? '').replace(/[\u2212\u2013]/g, '-').match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []; let v = null;
  if (n.length === 2) v = n; else if (n.length === 6 && /[°'′"″]/.test(text)) v = [n[0] + n[1] / 60 + n[2] / 3600, n[3] + n[4] / 60 + n[5] / 3600]; if (!v) return null;
  let [lat, lng] = v; if (Math.abs(lat) > 60 && Math.abs(lng) < 10) [lat, lng] = [lng, lat]; return Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
