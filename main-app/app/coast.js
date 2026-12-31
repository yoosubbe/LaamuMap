// Finds the coast of the island in the drawing, so that the sea, the sand and the land can have their colours.
// The drawing has no line for the coast. So the plots, the green and all lines become thick, the sea fills up from outside,
// and then goes back by the same distance. The ends of the roads are closed by that, and the lines themselves stay as they are.
import { Resvg } from '@resvg/resvg-js';
// Water with land around it: the harbour of Fonadhoo. The place is in the numbers of the drawing.
const HARBOUR = [[5330, 4950]];
const path = P => 'M' + P.map(p => p.join(' ')).join('L') + 'Z';

// All pixels that can be reached from a start without crossing a wall.
function flood(W, H, wall, from, most = Infinity) {
  const seen = new Uint8Array(W * H), todo = new Int32Array(W * H); let a = 0, b = 0; const add = i => { if (!wall[i] && !seen[i]) { seen[i] = 1; todo[b++] = i; } };
  from.forEach(add); while (a < b) { if (b > most) return null; const i = todo[a++], x = i % W; if (x) add(i - 1); if (x < W - 1) add(i + 1); if (i >= W) add(i - W); if (i < W * (H - 1)) add(i + W); } return seen;
}
// Every pixel becomes the lowest or highest one around it.
function spread(W, H, A, r, v) {
  const run = (I, step, n, m, mStep) => { const O = new Uint8Array(I.length); for (let j = 0; j < m; j++) { let last = -1e9; const at = j * mStep; for (let i = 0; i < n + r; i++) { if (i < n && I[at + i * step] === v) last = i; if (i >= r && i - last <= 2 * r) O[at + (i - r) * step] = 1; } } return O; };
  const flip = O => { if (!v) for (let i = 0; i < O.length; i++) O[i] ^= 1; return O; }; return flip(run(flip(run(A, 1, W, H, W)), W, H, W, 1));
}
// The edges of a picture as closed lines.
function trace(W, H, A) {
  const next = new Map(), put = (a, b) => { const o = next.get(a); if (o === undefined) next.set(a, [b]); else o.push(b); }, w = W + 1, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && A[y * W + x] === 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (A[y * W + x]) { const p = y * w + x; if (!on(x, y - 1)) put(p, p + 1); if (!on(x + 1, y)) put(p + 1, p + w + 1); if (!on(x, y + 1)) put(p + w + 1, p + w); if (!on(x - 1, y)) put(p + w, p); }
  const L = []; for (const [a, o] of next) while (o.length) { const P = []; let i = a; do { P.push([i % w, Math.floor(i / w)]); i = next.get(i).pop(); } while (i !== a); L.push(P); } return L;
}
export function thin(P, eps) {
  const n = P.length, keep = new Uint8Array(n); let far = 0, d = 0; P.forEach((p, i) => { const q = Math.hypot(p[0] - P[0][0], p[1] - P[0][1]); if (q > d) { d = q; far = i; } }); keep[0] = keep[far] = 1; const S = [[0, far], [far, n]];
  while (S.length) { const [a, b] = S.pop(), A = P[a], B = P[b % n], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; let m = eps, k = 0; for (let i = a + 1; i < b; i++) { const q = Math.abs((B[0] - A[0]) * (P[i][1] - A[1]) - (B[1] - A[1]) * (P[i][0] - A[0])) / l; if (q > m) { m = q; k = i; } } if (k) { keep[k] = 1; S.push([a, k], [k, b]); } } return P.filter((_, i) => keep[i]);
}
const areaOf = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };

// shapes: [[x, y], ...] of every plot. lines: the lines of the drawing. Gives the land as the text of an SVG path, or null.
// near: how far apart two things can be and still be the same land. water: harbours, only for the drawing of Fonadhoo.
export function coastOf(shapes, lines, NEAR = 30, WATER = HARBOUR) {
  if (shapes.length < 20 || !Array.isArray(lines)) return null; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const see = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }; for (const S of shapes) for (const [x, y] of S) see(x, y);
  const m = 24 * NEAR - 20; x0 -= m; y0 -= m; x1 += m; y1 += m; const k = Math.min(.5, 6000 / (x1 - x0), 4000 / (y1 - y0)), W = Math.ceil((x1 - x0) * k), H = Math.ceil((y1 - y0) * k), r = NEAR;
  const draw = body => { const B = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${x0} ${y0} ${W / k} ${H / k}">${body}</svg>`, { font: { loadSystemFonts: false }, logLevel: 'off' }).render().pixels, O = new Uint8Array(W * H); for (let i = 0; i < O.length; i++) O[i] = B[i * 4 + 3] > 127 ? 1 : 0; return O; };
  const plots = `<path d="${shapes.map(path).join('')}"/>`, line = (l, w) => `<path d="${l.d}"${l.m ? ` transform="matrix(${l.m.join(' ')})"` : ''} fill="${l.f && !/^#f{6}/i.test(l.f) ? '#000' : 'none'}" stroke="#000" stroke-width="${w}"/>`, all = w => `<g stroke="#000" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${plots}${lines.map(l => line(l, w)).join('')}</g>`;
  const wall = draw(all(NEAR * 8 / 30)), edge = []; for (let x = 0; x < W; x++) edge.push(x, (H - 1) * W + x); for (let y = 0; y < H; y++) edge.push(y * W, y * W + W - 1);
  const out = flood(W, H, draw(all(2 * r)), edge), back = trace(W, H, out).map(P => path(thin(P, .7).map(p => [p[0] / k + x0, p[1] / k + y0]))).join('');
  const sea = draw(`<path d="${back}" fill-rule="evenodd" stroke="#000" stroke-width="${2 * r}" stroke-linejoin="round"/>`); let land = new Uint8Array(W * H); for (let i = 0; i < land.length; i++) land[i] = sea[i] ? 0 : 1;
  // Thin leftovers, such as a line that goes into the sea, are not land.
  land = spread(W, H, spread(W, H, land, 3, 0), 3, 1);
  const room = land.reduce((a, b) => a + b, 0) * .03;
  for (const [x, y] of WATER) { const i = Math.round((y - y0) * k) * W + Math.round((x - x0) * k); if (!(i >= 0 && i < land.length) || !land[i]) continue; const w = flood(W, H, wall, [i], room); if (w) { const v = spread(W, H, w, 2, 1); for (let j = 0; j < land.length; j++) if (v[j]) land[j] = 0; } }
  const L = trace(W, H, land).filter(P => areaOf(P) > 500 * k * k).map(P => thin(P, 1).map(p => [Math.round(p[0] / k + x0), Math.round(p[1] / k + y0)])); return L.length ? L.map(path).join('') : null;
}

// Narrow roads that a drawing shows with two thin lines beside each other, away from the plots. coastOf cannot see them: they are thinner than its dots.
// Every pair of lines that run side by side gives one piece of road between them. unit: metres for one step of the drawing.
export function lanesOf(shapes, lines, unit) {
  const S = [], LOW = 2.4 / unit, WIDE = 15 / unit, LONG = 5 / unit, C = 24 / unit, BLOCK = 70 / unit, AVENUE = 80 / unit, put = (a, b, m) => { if (m) [a, b] = [a, b].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]); const w = b[0] - a[0], h = b[1] - a[1], l = Math.hypot(w, h); if (l > LONG / 3) S.push({ a, b, l, u: w / l, v: h / l }); };
  for (const l of lines) {
    if (l.cut || l.f && !l.s) continue; let at = [0, 0], from = at; const t = l.d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []; if (t.some(c => /[a-df-zABD-KN-Y]/.test(c))) continue;
    for (let i = 0, c = ''; i < t.length;) { if (/[A-Z]/.test(t[i])) c = t[i++]; if (c === 'Z') { put(at, from, l.m); at = from; c = ''; continue; } const n = k => { const o = t.slice(i, i + k).map(Number); i += k; return o; }; if (c === 'M') { from = at = n(2); c = 'L'; } else if (c === 'L') { const p = n(2); put(at, p, l.m); at = p; } else if (c === 'C') { const q = n(6), A = at; for (let k = 1; k <= 6; k++) { const s = k / 6, r = 1 - s, p = [0, 1].map(j => r * r * r * A[j] + 3 * r * r * s * q[j] + 3 * r * s * s * q[j + 2] + s * s * s * q[j + 4]); put(at, p, l.m); at = p; } } else break; }
  }
  // Wide avenues lie between the long straight sides of two blocks. They are longer than wide: a square between two plots is no road.
  const thin9 = S.length; for (const P of shapes) P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > BLOCK) put(p, q); });
  const cells = L => { const m = new Map(); L.forEach((s, no) => { const n = Math.ceil(s.l / C), seen = new Set(); for (let i = 0; i <= n; i++) { const k = Math.floor((s.a[0] + (s.b[0] - s.a[0]) * i / n) / C) + ' ' + Math.floor((s.a[1] + (s.b[1] - s.a[1]) * i / n) / C); if (!seen.has(k)) { seen.add(k); m.has(k) ? m.get(k).push(no) : m.set(k, [no]); } } }); return m; }, grid = cells(S);
  const B = shapes.map(P => { const X = P.map(p => p[0]), Y = P.map(p => p[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; }), G = new Map(), D = 60 / unit; B.forEach((b, i) => { for (let x = Math.floor(b[0] / D); x <= b[2] / D; x++) for (let y = Math.floor(b[1] / D); y <= b[3] / D; y++) { const k = x + ' ' + y; G.has(k) ? G.get(k).push(i) : G.set(k, [i]); } });
  const inPlot = (x, y) => (G.get(Math.floor(x / D) + ' ' + Math.floor(y / D)) ?? []).some(i => { const b = B[i]; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) return false; const P = shapes[i]; let o = false; for (let j = 0, k = P.length - 1; j < P.length; k = j++) if (P[j][1] > y !== P[k][1] > y && x < (P[k][0] - P[j][0]) * (y - P[j][1]) / (P[k][1] - P[j][1]) + P[j][0]) o = !o; return o; });
  const out = []; S.forEach((s, no) => {
    const near = new Set(), n = Math.ceil(s.l / C), wide = s.l > BLOCK, R = wide ? 4 : 1; if (no >= thin9 && !wide) return; for (let i = 0; i <= n; i++) { const x = Math.floor((s.a[0] + (s.b[0] - s.a[0]) * i / n) / C), y = Math.floor((s.a[1] + (s.b[1] - s.a[1]) * i / n) / C); for (let u = -R; u <= R; u++) for (let v = -R; v <= R; v++) for (const o of grid.get((x + u) + ' ' + (y + v)) ?? []) if (o > no) near.add(o); }
    for (const o of near) { const q = S[o], c = s.u * q.u + s.v * q.v; if (Math.abs(c) < .97) continue; const on = p => [(p[0] - s.a[0]) * s.u + (p[1] - s.a[1]) * s.v, (p[1] - s.a[1]) * s.u - (p[0] - s.a[0]) * s.v]; let A = on(q.a), E = on(q.b); if (A[0] > E[0]) [A, E] = [E, A];
      const x0 = Math.max(0, A[0]), x1 = Math.min(s.l, E[0]); if (x1 - x0 < .5 / unit) continue; const y = x => A[1] + (E[1] - A[1]) * (x - A[0]) / (E[0] - A[0] || 1), w = y((x0 + x1) / 2), h = Math.abs(w), big = wide && q.l > BLOCK && h > 30 / unit && h < AVENUE && x1 - x0 > h * 1.2 && Math.abs(c) > .995; if (!big && (o >= thin9 || no >= thin9)) continue; if (!big && (h < LOW || h > WIDE || (E[0] - A[0] < LONG || s.l < LONG) && x1 - x0 < h * .2)) continue;
      const at = (x, v) => [s.a[0] + s.u * x - s.v * v, s.a[1] + s.v * x + s.u * v]; if ((big ? [.03, .15, .3, .5, .7, .85, .97] : [.25, .5, .75]).some(f => (big ? [.1, .3, .5, .7, .9] : [.5]).some(g => inPlot(...at(x0 + (x1 - x0) * g, w * f))))) continue; const e = big ? 24 / unit : Math.min(1 / unit, h * .15); let P = [at(x0 - e, 0), at(x1 + e, 0), at(x1 + e, y(x1)), at(x0 - e, y(x0))]; if (w < 0) P.reverse(); out.push(path(P.map(p => p.map(v => Math.round(v * 10) / 10)))); }
  }); return out.join('');
}

// The shore of a drawing: d is its outline, e the pieces with a green edge. Jetties, harbour walls and thin tips get none. L: the outline.
export function shoreOf(L, unit) {
  const inside = (x, y) => { let o = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) if (L[j][1] > y !== L[i][1] > y && x < (L[i][0] - L[j][0]) * (y - L[j][1]) / (L[i][1] - L[j][1]) + L[j][0]) o = !o; return o; };
  const STEP = 8 / unit, P = []; L.forEach((a, i) => { const b = L[(i + 1) % L.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP)); for (let k = 0; k < n; k++) P.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
  const n = P.length, ok = P.map((p, i) => { const a = P[(i - 4 + n) % n], b = P[(i + 4) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (b[0] - a[0]) / l, v = (b[1] - a[1]) / l, on = (s, m) => inside(p[0] - v * s * m / unit, p[1] + u * s * m / unit); const s = on(1, 12) ? 1 : -1; return [12, 30, 55, 80].every(m => on(s, m)); });
  const at = ok.indexOf(false), runs = []; for (let k = 0, run = null; k <= n; k++) { const i = (Math.max(0, at) + k) % n; if (ok[i] && k < n) (run ??= []).push(P[i]); else { if (run?.length > 6) runs.push(thin(run, .6)); run = null; } }
  const r1 = v => Math.round(v * 10) / 10, line = Q => 'M' + Q.map(p => p.map(r1).join(' ')).join('L'); return { d: line(thin(L, .5)) + 'Z', e: runs.map(line).join('') };
}
