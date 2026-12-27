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
