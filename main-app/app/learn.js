// What all drives together say about the map. One drive says little: a phone is about 5 metres exact.
// When enough drives agree, the app asks. Nothing moves before a person says yes, and everything can be undone.
// Only on a drawing with "auto" (the nine islands of 2.11.0) small corrections are made without asking, see alone().
// The map of Fonadhoo is good, so it needs many drives. The other drawings are not sure, so the app asks sooner there.
// People drive on the left, so only both directions together tell where the middle of a road is.
import { okPlace, fromLl, toLl, metresPerUnit, distance, turnOf, toWorld, inv } from './public/geo.js';
import { within, onEdge } from './public/cut.js';
import { even, half } from './public/measure.js';
import { placeNow, nudge, putPlace, bend } from './islands.js';
import { middles, partsOf, placePart, spots, netOf, use, unuse, floor } from './warp.js';
import { OPEN } from './public/openmap.js';
import { suggested } from './rides.js';
import { rulesOf } from './steps.js';
const CURRENT = '(SELECT id FROM map_versions WHERE is_current)', json = JSON.stringify, r1 = v => Math.round(v * 10) / 10;
export const RULE = { drives: 10, days: 5, each: 2, off: .8, most: 3, again: 2, whole: 1.5, roads: 8, gain: 25 }; // off, most and whole are metres
export const ruleOf = w => w ? { ...RULE, drives: 4, days: 2 } : RULE;
// To move something without asking, more is needed than for a question. A block that was seen from one or two roads only was sometimes the wrong one in tries with invented drives, from three roads never.
const ALONE = { drives: 6, days: 3, roads: 3, off: 1, most: 8, side: 45 }; // most: no plot of a drawing moves farther by itself, side: blocks this near to each other do not move after the same drive. Metres
const BEND = .35, FIRM = 8, CLEAR = 3, CROWD = { near: 200, most: 2, gain: 15 }; // see firmly()
const GAP = 1.5, SIZE = 260, STEP = 4, MOST = 400, WAIT = 10, NARROW = 6; // metres, and how many of the newest drives count. In a narrow road the GPS is too often behind a wall
const dayOf = d => new Date(new Date(d).getTime() + 5 * 36e5).toISOString().slice(0, 10), rest = () => new Promise(r => setImmediate(r)), mean = L => L.reduce((s, v) => s + v, 0) / L.length;
const boxOf = P => { let a = 1e12, b = 1e12, c = -1e12, d = -1e12; for (const [x, y] of P) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };
const apart = (a, b, r) => a[0] > b[2] + r || b[0] > a[2] + r || a[1] > b[3] + r || b[1] > a[3] + r;
const gapOf = (P, Q) => { let d = 1e12; for (const [A, B] of [[P, Q], [Q, P]]) for (const [x, y] of A) { if (within(B, x, y)) return 0; d = Math.min(d, onEdge(B, x, y)?.d ?? 1e12); } return d; };

// The plots of one drawing that hang together, as numbers in the list.
function groups(S, r) {
  const up = S.map((_, i) => i), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, by = [...S.keys()].sort((a, b) => S[a].b[0] - S[b].b[0]);
  for (let i = 0; i < by.length; i++) for (let j = i + 1; j < by.length; j++) { const a = S[by[i]], b = S[by[j]]; if (b.b[0] > a.b[2] + r) break; if (apart(a.b, b.b, r)) continue; const x = top(by[i]), y = top(by[j]); if (x !== y && gapOf(a.p, b.p) < r) up[x] = y; }
  const m = new Map(); S.forEach((_, i) => { const t = top(i); m.has(t) ? m.get(t).push(i) : m.set(t, [i]); }); return [...m.values()];
}
// Plots that touch each other are one block. Between two blocks is a road.
// Finding them takes long, so every drawing keeps its blocks until one of its plots changes.
const kept9 = new Map();
export function blocksOf(S, u) {
  const r = GAP / u, W = new Map(); S.forEach((s, i) => { W.has(s.w) ? W.get(s.w).push(i) : W.set(s.w, [i]); }); const m = [];
  for (const [w, I] of W) {
    let h = 0; for (const i of I) { for (const c of S[i].id) h = (h * 31 + c.charCodeAt(0)) % 4294967291; for (const [x, y] of S[i].p) h = (h * 31 + Math.round(x * 1000) * 7 + Math.round(y * 1000)) % 4294967291; } const key = `${I.length} ${h} ${r}`; let G = kept9.get(w); if (G?.key !== key) { kept9.set(w, G = { key, L: groups(I.map(i => S[i]), r) }); if (kept9.size > 60) kept9.delete(kept9.keys().next().value); }
    for (const g of G.L) m.push(g.map(k => I[k])); }
  // In the order of the plots, the same every time.
  return m.sort((a, b) => a[0] - b[0]).map(g => g.map(i => S[i])).map((L, i) => { const b = boxOf(L.flatMap(s => s.p)); return { i, w: L[0].w, S: L, ids: L.map(s => s.id).sort(), b, small: Math.max(b[2] - b[0], b[3] - b[1]) * u <= SIZE }; });
}
// All sides of all plots, in squares, so that the ones near a car are found at once.
function sideMap(B, u) {
  const C = 30 / u, m = new Map(); for (const b of B) for (const s of b.S) s.p.forEach((p, i) => { const q = s.p[(i + 1) % s.p.length], e = [p[0], p[1], q[0] - p[0], q[1] - p[1], b.i]; for (let x = Math.floor(Math.min(p[0], q[0]) / C); x <= Math.floor(Math.max(p[0], q[0]) / C); x++) for (let y = Math.floor(Math.min(p[1], q[1]) / C); y <= Math.floor(Math.max(p[1], q[1]) / C); y++) { const k = x * 65536 + y; m.has(k) ? m.get(k).push(e) : m.set(k, [e]); } });
  // The first wall to both sides of the way someone drives: [distance, block] twice, or null.
  return (x, y, n, max) => { const O = [[max], [max]], seen = new Set(), cx = Math.floor(x / C), cy = Math.floor(y / C), r = Math.ceil(max / C); for (let a = cx - r; a <= cx + r; a++) for (let b = cy - r; b <= cy + r; b++) for (const e of m.get(a * 65536 + b) ?? []) { if (seen.has(e)) continue; seen.add(e); const q = n[0] * e[3] - n[1] * e[2]; if (Math.abs(q) < 1e-9) continue; const d = ((e[0] - x) * e[3] - (e[1] - y) * e[2]) / q, t = ((e[0] - x) * n[1] - (e[1] - y) * n[0]) / q; if (t < 0 || t > 1) continue; const k = d > 0 ? 0 : 1; if (Math.abs(d) < O[k][0]) O[k] = [Math.abs(d), e[4]]; } return O[0].length > 1 && O[1].length > 1 ? O : null; };
}
// One drive: beside which blocks it went, on which side of the middle, and which way.
function hear(D, P, u, side, out) {
  const T = even(D.track.map(p => fromLl(P, p[0], p[1])), STEP / u), own = new Map(), H = [], way = (a, b) => Math.atan2(T[b][1] - T[a][1], T[b][0] - T[a][0]);
  for (let i = 5; i < T.length - 5; i++) {
    const h = way(i - 2, i + 2); if (Math.cos(way(i - 3, i) - way(i, i + 3)) < .95) continue; const n = [-Math.sin(h), Math.cos(h)], o = side(...T[i], n, 16 / u); if (!o || o[0][1] === o[1][1]) continue; const wide = (o[0][0] + o[1][0]) * u; if (wide > 20 || wide < 3) continue; H[i] = { o, n, wide }; }
  // Only where the same two blocks are on both sides for a while. At a corner nobody drives in the middle.
  const pair = i => H[i] && `${Math.min(H[i].o[0][1], H[i].o[1][1])}|${Math.max(H[i].o[0][1], H[i].o[1][1])}`;
  for (let i = 5; i < T.length - 5; i++) {
    if (!H[i] || [1].some(k => pair(i - k) !== pair(i) || pair(i + k) !== pair(i))) continue; const { o, n, wide } = H[i];
    // n9 looks from the block with the lower number to the other one, so it is the same for both directions.
    const flip = o[0][1] < o[1][1], A = Math.min(o[0][1], o[1][1]), B = Math.max(o[0][1], o[1][1]), s = flip ? -1 : 1, k = `${A}|${B}|${s}`; if (!own.has(k)) own.set(k, { A, B, s, L: [] }); own.get(k).L.push([s * (o[1][0] - o[0][0]) / 2 * u, s * n[0], s * n[1], wide, ...T[i]]);
  }
  for (const { A, B, s, L } of own.values()) { if (L.length < 3) continue; const c = i => half(L.map(l => l[i])), k = `${A}|${B}`; if (!out.has(k)) out.set(k, { A, B, O: [] }); out.get(k).O.push({ s, d: D.id, day: D.day, off: c(0), n: [mean(L.map(l => l[1])), mean(L.map(l => l[2]))], wide: c(3), at: [c(4), c(5)] }); }
}
// The best shift for many [n, off, weight], where a road moves by n·shift. Far ones count less. pull: how strongly it stays at "to".
function shiftOf(L, pull, to = [0, 0], start = to) {
  let T = start; for (let k = 0; k < 12; k++) { let a = pull, b = 0, c = pull, x = pull * to[0], y = pull * to[1]; for (const [n, off, w = 1] of L) { const v = w / Math.max(.4, Math.abs(off - n[0] * T[0] - n[1] * T[1])); a += v * n[0] ** 2; b += v * n[0] * n[1]; c += v * n[1] ** 2; x += v * n[0] * off; y += v * n[1] * off; } const d = a * c - b * b; if (d < 1e-9) return null; T = [(c * x - b * y) / d, (a * y - b * x) / d]; } return T;
}
// Do the roads run in both directions, so that a shift to every side can be seen?
const round = R => { const a = R.reduce((s, r) => s + r.n[0] ** 2, 0), c = R.length - a, b = R.reduce((s, r) => s + r.n[0] * r.n[1], 0); return R.length / 2 - Math.hypot((a - c) / 2, b) > R.length * .1; };
// One drawing. The mistake of a phone is nearly the same during one drive, so it shows on all roads of that drive and is taken out first.
// What stays on a road is the map. What all drives have in common is the whole drawing.
function drawingOf(R, B, rule) {
  const O = new Map(), lane9 = L => half(L) ?? 0; for (const r of R) { r.x = 0; for (const o of r.O) { o.r = r; O.has(o.d) ? O.get(o.d).push(o) : O.set(o.d, [o]); } } const all = R.flatMap(r => r.O); let T = [0, 0], lane = lane9(all.map(o => o.s * o.off)); const E = new Map([...O.keys()].map(d => [d, [0, 0]])), clean = o => o.off - o.s * lane - o.n[0] * E.get(o.d)[0] - o.n[1] * E.get(o.d)[1];
  let shake = 1.2, wide = [2, 2]; for (const o of all) o.w = 1;
  for (let k = 0; k < 16; k++) {
    for (const [d, L] of O) E.set(d, shiftOf(L.map(o => [o.n, o.off - o.s * lane - o.r.x]), .4, T, E.get(d)) ?? T); T = shiftOf(all.map(o => [o.n, o.off - o.s * lane - o.r.x]), .5, [0, 0], T) ?? T;
    for (const r of R) { const m = L => L.length ? L.reduce((s, o) => s + o.w * clean(o), 0) / L.reduce((s, o) => s + o.w, 0) : null, a = m(r.O.filter(o => o.s > 0)), b = m(r.O.filter(o => o.s < 0)); r.x = r.one ? 0 : (a + b) / 2 * r.O.length / (r.O.length + 1); }
    const S = R.filter(r => !r.one), c = S.length >= RULE.roads && round(S) ? shiftOf(S.map(r => [r.n, r.x]), .2) : null; if (c) { for (const r of S) r.x -= r.n[0] * c[0] + r.n[1] * c[1]; for (const e of E.values()) { e[0] += c[0]; e[1] += c[1]; } T = [T[0] + c[0], T[1] + c[1]]; } lane = lane9(all.map(o => o.s * (clean(o) + o.s * lane - o.r.x)));
    // How much drives on the same road still differ, and how much whole drives differ. A drive on two roads only says little about its own mistake.
    if (k < 8) continue; let q = 0, n = 0; for (const r of R) for (const d of [1, -1]) { const L = r.O.filter(o => o.s === d).map(clean); if (L.length < 2) continue; const m = mean(L); q += L.reduce((s, v) => s + Math.min(4, Math.abs(v - m)) ** 2, 0); n += L.length - 1; } if (n > 20) shake = Math.max(.3, Math.sqrt(q / n)); wide = [0, 1].map(k => Math.max(.3, Math.sqrt(mean([...E.values()].map(e => (e[k] - T[k]) ** 2)))));
    for (const L of O.values()) { let a = 1 / wide[0] ** 2, b = 0, c = 1 / wide[1] ** 2; for (const { n } of L) { a += n[0] ** 2 / shake ** 2; b += n[0] * n[1] / shake ** 2; c += n[1] ** 2 / shake ** 2; } const d = a * c - b * b; for (const o of L) o.w = 1 / (shake ** 2 + (c * o.n[0] ** 2 - 2 * b * o.n[0] * o.n[1] + a * o.n[1] ** 2) / d); }
  }
  for (const r of R) { const v = d => 1 / r.O.reduce((s, o) => o.s === d ? s + o.w : s, 0), a = r.O.filter(o => o.s > 0).length, b = r.O.length - a; r.se = r.one ? 9 : Math.max(.12, Math.sqrt(v(1) + v(-1)) / 2); r.ok = a >= RULE.each && b >= RULE.each && r.drives.size >= rule.drives && r.days.size >= rule.days; }
  const X = [...E.values()], sure = R.filter(r => r.ok);
  return { T, lane, shake, sure: sure.length >= RULE.roads && round(sure), seT: Math.hypot(...wide) / Math.sqrt(X.length), good: blocksOff(sure, B), maybe: blocksOff(R.filter(r => !r.one), B) };
}
// Which blocks are off by themselves. A road lies in the middle, so it moves half as far as one of its blocks. The block that explains most comes first, then the next one.
function blocksOff(R, B) {
  const G = new Map(), rest = new Map(R.map(r => [r, r.x])); for (const r of R) for (const i of [r.A, r.B]) G.has(i) ? G.get(i).push(r) : G.set(i, [r]);
  const fit = (i, more = 0) => { let a = .06, b = 0, c = .06, x = 0, y = 0, was = 0; const L = G.get(i); for (const r of L) { const w = 1 / (r.se ** 2 + more), u = r.n[0] / 2, v = r.n[1] / 2, g = rest.get(r); a += w * u * u; b += w * u * v; c += w * v * v; x += w * u * g; y += w * v * g; was += w * g * g; } const d = a * c - b * b, e = [(c * x - b * y) / d, (a * y - b * x) / d]; let now = 0; for (const r of L) now += (rest.get(r) - (r.n[0] * e[0] + r.n[1] * e[1]) / 2) ** 2 / (r.se ** 2 + more); return { i, e, gain: was - now, roads: L }; };
  const O = []; for (let k = 0; k < 60; k++) {
    let t = null; for (const i of G.keys()) { if (O.some(o => o.i === i)) continue; const f = fit(i); if (!t || f.gain > t.gain) t = f; } if (!t || t.gain < 6) break;
    // A road alone does not tell which of its two blocks is off.
    const next = t.roads.map(r => r.A === t.i ? r.B : r.A).filter(i => !O.some(o => o.i === i) && B[i].w === B[t.i].w), best = more => Math.max(0, ...next.map(i => fit(i, more).gain)); t.other = best(); t.firm = fit(t.i, BEND ** 2).gain; t.firmOther = best(BEND ** 2); O.push(t); for (const r of t.roads) rest.set(r, rest.get(r) - (r.n[0] * t.e[0] + r.n[1] * t.e[1]) / 2);
  } return O;
}

// S: the plots. D: the drives. P: where the map lies. Gives the blocks, the roads between them, and for every drawing how far it and its blocks are off, in metres.
export async function weigh(S, D, P) {
  // Meanwhile the app answers others: this is done in small pieces.
  const u = metresPerUnit(P), o = { u, W: [] }; await rest(); o.B = blocksOf(S, u); await rest(); const side = sideMap(o.B, u), out = new Map(); for (const d of D) { hear(d, P, u, side, out); await rest(); }
  o.R = [...out.values()]; for (const r of o.R) { const n = [0, 1].map(k => mean(r.O.map(x => x.n[k]))), l = Math.hypot(...n); Object.assign(r, { bent: l < .85, n: n.map(v => v / (l || 1)), wide: half(r.O.map(x => x.wide)), at: r.O[0].at, days: new Set(r.O.map(x => x.day)), drives: new Set(r.O.map(x => x.d)), one: new Set(r.O.map(x => x.s)).size < 2 }); }
  for (const w of new Set(o.B.map(b => b.w))) { const R = o.R.filter(r => !r.bent && r.wide >= NARROW && o.B[r.A].w === w && o.B[r.B].w === w); if (!R.length) continue;  o.W.push({ w, roads: R.length, drives: new Set(R.flatMap(r => [...r.drives])).size, days: new Set(R.flatMap(r => [...r.days])).size, ...drawingOf(R, o.B, ruleOf(w)) }); await rest(); }
  return o;
}
// A part in the numbers of its drawing, and back. q: the sheet on the map.
const turned = (T, q) => { const l = q.a * q.a + q.b * q.b, [a, b, c, d, x, y] = T, r = [q.a, -q.b, q.b, q.a], i = [q.a / l, q.b / l, -q.b / l, q.a / l], m = (A, B) => [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3]]; return [...m(m(i, [a, b, c, d]), r), i[0] * x + i[1] * y, i[2] * x + i[3] * y]; };
export const inSheet = (p, q) => ({ ids: p.ids, m: toWorld(inv(q), ...p.m), T: turned(p.T, q) }), onMap9 = (p, q) => ({ ids: p.ids, m: toWorld(q, ...p.m), T: turned(p.T, inv(q)) });
// Is the drawing of Fonadhoo off as a whole, for sure? The others have parts, see shapeOf.
const wholeOff = W => !W.w && W.sure && W.drives >= RULE.drives && W.days >= RULE.days && Math.hypot(...W.T) >= RULE.whole && Math.hypot(...W.T) > 3 * W.seT;


/* ---------- size, turn and place of the parts of a drawing of another island ---------- */
const FAR = 90; // metres around a part where roads and drives still count
// S: the plots of one drawing, D: the drives, V: rides of visitors, L: the open roads as lines. All in metres.
// Gives its parts: { ids, S, drives, days, seen: how much of its roads was driven, how: 'go' | 'ok' | 'few' | 'unsure' | 'both' | 'none', m, T, before, after }.
export async function shapeOf(S, B, D, V, L) {
  const rule = ruleOf(1), no = partsOf(B.map(b => b.S.map(s => s.p))), of = new Map(); B.forEach((b, i) => b.S.forEach(s => of.set(s.id, no[i]))); const M = middles(S.map(s => s.p)), O = [], net = P => netOf(P), hits = (m, x, y, r) => { const R = Math.ceil(r / 30), a = Math.floor(x / 30), b = Math.floor(y / 30); for (let i = a - R; i <= a + R; i++) for (let j = b - R; j <= b + R; j++) for (const e of m.get(i * 65536 + j) ?? []) if (Math.hypot(e[0] - x, e[1] - y) < r) return true; return false; };
  let next = Math.max(-1, ...no) + 1; const todo = [...new Set(no)], half = new Set(); while (todo.length) {
    const c = todo.shift(), P = S.filter(s => of.get(s.id) === c), mm = M.filter(e => of.get(S[e[4]].id) === c), b = boxOf(P.flatMap(s => s.p)), at = net(mm), here = e => e[0] > b[0] - FAR && e[0] < b[2] + FAR && e[1] > b[1] - FAR && e[1] < b[3] + FAR, o = { c, ids: P.map(s => s.id), S: P.map(s => s.p), drives: 0, days: 0, seen: 0, how: 'none' }; O.push(o); if (mm.length < 30) continue; await rest();
    // Only what was driven between its plots, not on a road far beside them.
    const G = D.map(d => ({ day: d.day, own: true, E: d.E.filter(e => here(e) && hits(at, e[0], e[1], 30)) })).filter(d => d.E.length > 6), W = V.map(E => ({ E: E.filter(e => here(e) && hits(at, e[0], e[1], 30)) })).filter(d => d.E.length > 6); if (!G.length) continue;
    o.drives = G.length; o.days = new Set(G.map(d => d.day)).size; const net9 = net(G.flatMap(d => d.E)), near = mm.filter(e => hits(net9, e[0], e[1], 30)); o.seen = near.length / mm.length;
    // Both ways: on the same road someone drove the other way too.
    const E = G.flatMap(d => d.E), both = E.filter(e => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const f of net9.get((Math.floor(e[0] / 30) + i) * 65536 + Math.floor(e[1] / 30) + j) ?? []) if (e[2] * f[2] + e[3] * f[3] < -.8 && Math.hypot(e[0] - f[0], e[1] - f[1]) < 16) return true; return false; }).length / E.length;
    if (o.drives < rule.drives || o.days < rule.days) { o.how = 'few'; continue; } if (o.seen < .4) { o.how = 'some'; continue; } if (both < .3) { o.how = 'both'; continue; }
    // One road that was driven often says no more than one that was driven twice. A visitor counts half as much.
    const cell = new Map(), key = e => `${Math.round(e[0] / 12)} ${Math.round(e[1] / 12)} ${Math.round(Math.atan2(e[3], e[2]) * 2 / Math.PI)}`; for (const [Z, w] of [[G, 1], [W, .5]]) for (const d of Z) for (const e of d.E) { const k = key(e), q = cell.get(k); if (!q) cell.set(k, [e[0], e[1], e[2], e[3], w, 1]); else if (q[5] < 12) { const n = q[5]; q[0] = (q[0] * n + e[0]) / (n + 1); q[1] = (q[1] * n + e[1]) / (n + 1); q[4] = Math.min(3, q[4] + w); q[5]++; } }
    const Z = [...cell.values()], open = L.flatMap(p => spots(p, 1)).filter(here), r = await placePart(o.S, open.length < 60 ? near : mm, open, Z, rest); Object.assign(o, { m: r.m, T: r.T, before: r.before, after: r.after, lead: r.lead }); const Q = P.flatMap(s => s.p).map(p => { const q = use(r.T, r.m, ...p); return Math.hypot(q[0] - p[0], q[1] - p[1]); }).sort((x, y) => x - y); o.off = Q[Q.length >> 1]; o.most = Q.at(-1);
    // cut: how much of the drives runs through plots. Nobody drives through a house.
    const f = r.after, g = r.before, fits = f.good > .5 && f.cut < .17 && r.lead > (o.off > 40 ? 3 : 1.2), gain = f.good - g.good > .12 || g.cut - f.cut > .1; o.how = g.good > .55 && g.cut < .1 || fits && o.off < 1.5 && o.most < 4 ? 'ok' : fits && gain ? 'go' : 'unsure';
    // A part that does not fit as a whole was perhaps drawn from two pieces. Each half is tried by itself.
    if (o.how === 'unsure' && P.length > 100 && !half.has(c)) { const I = [...B.keys()].filter(i => of.get(B[i].S[0].id) === c), mid = I.map(i => { const q = boxOf(B[i].S.flatMap(s => s.p)); return [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2, i]; }), k = b[2] - b[0] > b[3] - b[1] ? 0 : 1; mid.sort((x, y) => x[k] - y[k]); let n = 0; const H = [next++, next++]; for (const x of mid) { const h = n < P.length / 2 ? H[0] : H[1]; n += B[x[2]].S.length; for (const s of B[x[2]].S) of.set(s.id, h); } for (const h of H) half.add(h); O.pop(); todo.push(...H); }
  }
  // Moved parts may not lie on others, more than they do already: two drawings of one island can overlap a little.
  const go = O.filter(o => o.how === 'go'), as = (o, moved) => o.S.map(p => moved ? p.map(q => use(o.T, o.m, ...q)) : p).map(p => ({ p, b: boxOf(p) })), on9 = (A, X) => { let n = 0; for (const x of A) for (const y of X) if (!apart(x.b, y.b, 0) && (x.p.some(q => within(y.p, ...q)) || y.p.some(q => within(x.p, ...q)))) n++; return n; };
  const first = new Map(go.map(o => [o, O.filter(b => b !== o).reduce((n, b) => n + on9(as(o), as(b)), 0)])); for (let k = 0; k < go.length + 1; k++) { let bad = null; for (const a of go) { if (a.how !== 'go') continue; const A = as(a, true), n = O.filter(b => b !== a).reduce((n, b) => n + on9(A, as(b, b.how === 'go')), 0) - first.get(a); if (n > 2 && (!bad || n > bad.n)) bad = { n, o: a }; } if (!bad) break; bad.o.how = 'near'; }
  return O;
}
// In plain words what a part does. north: how far the map is turned.
export function saysOf(o, north) {
  const [a, b, c, d, x, y] = o.T, C = Math.cos(north), Z = Math.sin(north), t = ([u, v]) => [C * u - Z * v, Z * u + C * v], back = ([u, v]) => [C * u + Z * v, -Z * u + C * v], go = v => { const [p, q] = back(v), r = t([a * p + b * q, c * p + d * q]); return r; }, e = go([1, 0]), n = go([0, 1]), ew = Math.round((Math.hypot(...e) - 1) * 100), ns = Math.round((Math.hypot(...n) - 1) * 100), turn = Math.round(Math.atan2(c - b, a + d) * 180 / Math.PI), [mx, my] = t([x, y]), far = Math.round(Math.hypot(mx, my)), W = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][(Math.round(Math.atan2(my, mx) / Math.PI * 4) + 8) % 8], L = [];
  if (Math.abs(ew - ns) <= 1 && Math.abs(ew) > 1) L.push(`${Math.abs(ew)}% ${ew > 0 ? 'larger' : 'smaller'}`); else { if (Math.abs(ew) > 1) L.push(`${Math.abs(ew)}% ${ew > 0 ? 'wider' : 'narrower'} from east to west`); if (Math.abs(ns) > 1) L.push(`${Math.abs(ns)}% ${ns > 0 ? 'longer' : 'shorter'} from north to south`); }
  if (turn) L.push(`turned by ${Math.abs(turn)}° to the ${turn > 0 ? 'right' : 'left'}`); if (far > 1) L.push(`moved ${far} m to the ${W}`); return L.length ? L : [`moved up to ${Math.round(o.most)} m`];
}

// Is this block for sure the one that is off, so that it may move without asking? In tries with many invented drives a neighbour block moved now and then before 2.19.1. So:
// - a road is never quite straight, and its middle never sure to more than BEND metres, however many drove there: "firm" is the gain with that in mind,
// - its best neighbour must explain clearly less,
// - when other blocks near it are off too, or many on the island, a whole piece of the drawing is probably off, and the block at its edge would move the wrong way.
export function firmly(W, B, f, u) {
  const off = f => Math.hypot(...f.e), b = B[f.i].b, away = c => Math.hypot(Math.max(0, c[0] - b[2], b[0] - c[2]), Math.max(0, c[1] - b[3], b[1] - c[3])) * u;
  if (f.roads.length < ALONE.roads || off(f) < ALONE.off || off(f) > RULE.most || f.firm < FIRM || f.firm - f.firmOther < CLEAR) return false;
  const more = W.good.filter(h => h !== f && h.gain >= CROWD.gain && off(h) >= RULE.off); return more.length <= CROWD.most && !more.some(h => away(B[h.i].b) < CROWD.near);
}
export function learnRoutes({ on, need, q, tx, log, changed, setting, host, rev }) {
  const tell = (t, e, d) => host.tell(t, e, d);
  // The parts of the drawings of other islands. This takes some seconds, so it is only done again when something changed.
  let kept = { k: null, L: [] }; const lines = P => { const [a0, b0] = OPEN.from, u = metresPerUnit(P); return OPEN.streets.map(s => { const L = []; let x = 0, y = 0; for (let i = 0; i < s.p.length; i += 2) { x += s.p[i]; y += s.p[i + 1]; L.push(fromLl(P, a0 + y / 1e6, b0 + x / 1e6).map(v => v * u)); } return L; }); };
  async function partsNow(t, o, S, D, P) {
    const W = [...new Set(S.map(s => s.w).filter(Boolean))], [{ v, n }] = await t('SELECT coalesce(max(day)::text,\'\') v,count(*)::int n FROM public_rides'); if (!W.length || !D.length) return []; const ck = W.map(w => { let h = 0; for (const s of S) if (s.w === w) h = (h * 31 + s.p[0][0] * 1000 + s.p[0][1]) % 1e9; return h; }), k = json([P.a, P.b, P.tx, P.ty, D.length, D[0].id, v, n, ck, D.at(-1).id]); if (kept.k === k) return kept.L;
    const u = o.u, m = p => fromLl(P, p[0], p[1]).map(v => v * u), all = boxOf(S.filter(s => s.w).flatMap(s => s.p)).map((v, i) => v * u + (i < 2 ? -FAR : FAR)), E9 = T => spots(even(T.map(m), 8), 1).filter(e => e[0] > all[0] && e[1] > all[1] && e[0] < all[2] && e[1] < all[3]), E = D.map(d => ({ id: d.id, day: d.day, E: E9(d.track) })).filter(d => d.E.length), V = (await t('SELECT track FROM public_rides ORDER BY day DESC LIMIT 1500')).map(r => E9(r.track)).filter(e => e.length), L = lines(P), O = [];
    // Only drawings where someone drove. That is quick to see, and the rest takes long.
    for (const w of W) { const b9 = boxOf(S.filter(s => s.w === w).flatMap(s => s.p)).map((v, i) => v * u + (i < 2 ? -FAR : FAR)); if (!E.some(d => d.E.some(e => e[0] > b9[0] && e[0] < b9[2] && e[1] > b9[1] && e[1] < b9[3]))) continue;
      const Q = S.filter(s => s.w === w).map(s => ({ id: s.id, p: s.p.map(p => p.map(v => v * u)) })), B = o.B.filter(b => b.w === w).map(b => ({ S: b.S.map(s => ({ id: s.id, p: s.p.map(p => p.map(v => v * u)) })) })); for (const p of await shapeOf(Q, B, E, V, L)) O.push({ ...p, w }); await rest(); }
    kept = { k, L: O }; return O;
  }
  // Everything the drives say, worked out anew. Nothing is changed here.
  async function look(t) {
    const P = await placeNow(t), D = (await t('SELECT id,track,added_at,found FROM drives ORDER BY id DESC LIMIT $1', [MOST])).map(d => ({ ...d, day: dayOf(d.added_at) })), o = { P, D, B: [], R: [], W: [], u: 1 }; if (!okPlace(P)) return o; const u = o.u = metresPerUnit(P);
    const S = (await t(`SELECT a.id,a.drawing_id w,s.points p,coalesce(a.name_en,a.name_dv) name FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=${CURRENT} ORDER BY a.id`)).map(s => ({ ...s, b: boxOf(s.p) })); Object.assign(o, await weigh(S, D, P)); o.parts = await partsNow(t, o, S, D, P);
    const roads = (await t('SELECT coalesce(name_en,name_dv) name,spots FROM roads')).flatMap(r => r.spots.map(([x, y]) => ({ x, y, name: r.name }))); o.roads = roads;
    o.name = b => { let n = null, d = 60 / u; for (const r of roads) { const e = Math.hypot(Math.max(b.b[0] - r.x, 0, r.x - b.b[2]), Math.max(b.b[1] - r.y, 0, r.y - b.b[3])); if (e < d) { d = e; n = r.name; } } n ??= b.S.find(s => s.name)?.name; return n ? `Block at ${n}` : 'Block without a name'; }; o.road = r => { let n = null, d = 150 / u; for (const x of roads) { const v = [x.x - r.at[0], x.y - r.at[1]]; if (Math.abs(v[0] * r.n[0] + v[1] * r.n[1]) * u < 9 && Math.hypot(...v) < d) { d = Math.hypot(...v); n = x.name; } } return n; };
    return o;
  }
  const MOVES = 'SELECT m.id,m.version,m.drawing_id w,m.houses,m.name,m.dx,m.dy,m.metres,m.off,m.drives,m.days,m.at,m.before,m.after,m.undone_at,m.free,m.shape,m.auto,m.fit,u.username "by" FROM map_moves m LEFT JOIN users u ON u.id=m.moved_by', live = async t => (await t('SELECT id FROM map_versions WHERE is_current'))[0].id;
  // Drives that came after the last step, on a later day.
  const since = (D, G, m) => { if (!m) return 1e9; const day = dayOf(m.at); return D.filter(d => d.day > day && G.some(r => r.drives.has(d.id))).length; };
  // What a block may do now: { b, e, off, drives, days, how: 'go' | 'wait' | 'stay' | 'far', ... }.
  function judge(o, M, version) {
    const L = [], own9 = m => m.w || m.version === version; for (const W of o.W) { const held = new Set(o.parts.filter(p => p.w === W.w && ['go', 'unsure', 'near'].includes(p.how)).flatMap(p => p.ids)); for (const f of [...W.good, ...W.maybe.filter(m => !W.good.some(g => g.i === m.i))]) {
      const b = o.B[f.i], off = Math.hypot(...f.e), sure = W.good.includes(f); if (b.ids.some(i => held.has(i))) continue; if (!b.small || off < (sure ? RULE.off : 1)) continue; const own = new Set(b.ids), some = k => new Set(f.roads.flatMap(r => [...r[k]])).size, hist = M.filter(m => m.houses && m.w === b.w && own9(m) && m.houses.some(h => own.has(h))), last = hist[0], sum = hist.filter(m => !m.undone_at).reduce((s, m) => { const k = m.metres / (Math.hypot(m.dx, m.dy) || 1); return [s[0] + m.dx * k, s[1] + m.dy * k]; }, [0, 0]);
      const x = { b, off, drives: some('drives'), days: some('days'), dir: f.e.map(v => v / off), last, back: hist.some(m => m.undone_at), roads: f.roads.length, firm: sure && firmly(W, o.B, f, o.u) }; L.push(x);
      x.how = last?.undone_at && !last.free ? 'stay' : !sure ? 'wait' : !W.sure || f.gain < f.other + 6 ? 'few' : f.gain < RULE.gain ? 'unsure' : last && !last.undone_at && since(o.D, f.roads, last) < RULE.again ? 'later' : (x.by = Math.min(off, RULE.most - Math.hypot(...sum))) < .3 ? 'far' : tight(o, b, x.dir, x.by) ? 'tight' : 'go';
    } } return L.sort((a, b) => b.off - a.off);
  }
  // Would the road beside it get too small?
  function tight(o, b, n, by) { const s = by / o.u, r = 4 / o.u; for (const c of o.B) { if (c === b || apart(b.b, c.b, r)) continue; for (const p of b.S) for (const x of c.S) { if (apart(p.b, x.b, r)) continue; const was = gapOf(p.p, x.p), now = gapOf(p.p.map(v => [v[0] + n[0] * s, v[1] + n[1] * s]), x.p); if (now * o.u < 3 && now < was - 1e-6) return true; } } return false; }
  const moves = async t => t(MOVES + ' ORDER BY m.id DESC LIMIT 2000');

  // The questions that are open now. Nothing moves by itself.
  const asks = async (t, o, M, J) => { const N = new Map((await t('SELECT d.id,d.name,l.name island FROM drawings d JOIN locations l ON l.id=d.location_id')).map(d => [d.id, d.name === d.island ? d.name : `${d.name}, ${d.island}`])), L = [], u = o.u, north = turnOf(o.P), box = R => { const b = boxOf(R.flat()); return b; };
    const show = (now, then) => ({ now: now.map(p => p.map(q => q.map(r1))), then: then.map(p => p.map(q => q.map(r1))) });
    for (const w of new Set(o.parts.filter(p => p.how === 'go').map(p => p.w))) { const G = o.parts.filter(p => p.w === w && p.how === 'go'), last = M.find(m => m.w === w && m.shape && m.undone_at && !m.free); if (last && !o.D.some(d => d.day > dayOf(last.undone_at))) continue; const all = o.parts.filter(p => p.w === w), whole = G.length === all.length; L.push({ kind: 'shape', key: `s${w}`, w, name: N.get(w), title: `${N.get(w)} does not fit the roads`, say: G.length === 1 ? `${whole ? 'It' : 'One part of it'} should be ${saysOf(G[0], north).join(', ')}.` : `${G.length} parts of it should move, each on its own.`, parts: G.length > 1 ? G.map(g => ({ houses: g.ids.length, say: saysOf(g, north).join(', ') })) : undefined, off: r1(Math.max(...G.map(g => g.off))), most: Math.max(...G.map(g => g.most)), drives: Math.max(...G.map(g => g.drives)), days: Math.max(...G.map(g => g.days)), rest: whole ? undefined : 'The other parts stay where they are until more was driven there.', ...show(all.flatMap(g => g.S), all.flatMap(g => g.how === 'go' ? g.S.map(p => p.map(q => use(g.T, g.m, ...q))) : g.S)), box: box(G.flatMap(g => [...g.S, ...g.S.map(p => p.map(q => use(g.T, g.m, ...q)))])) }); }
    for (const W of o.W.filter(wholeOff)) { const S = o.B.filter(b => !b.w).flatMap(b => b.S.map(s => s.p.map(p => p.map(v => v * u)))); L.push({ kind: 'whole', key: 'w', w: 0, name: 'Fonadhoo', title: 'The map of Fonadhoo lies a little beside its place', say: `It should be ${saysOf({ T: [1, 0, 0, 1, ...W.T], most: 9 }, north).join(', ')}.`, off: r1(Math.hypot(...W.T)), drives: W.drives, days: W.days, ...show(S, S.map(p => p.map(q => [q[0] + W.T[0], q[1] + W.T[1]]))), box: box(S) }); }
    for (const x of J.filter(x => x.how === 'go').slice(0, 12)) { const T = x.dir.map(v => v * x.by), b = x.b.b.map(v => v * u), near = o.B.flatMap(c => c === x.b || apart(c.b, x.b.b, 45 / u) ? [] : c.S.map(s => s.p.map(p => p.map(v => v * u)))), S = x.b.S.map(s => s.p.map(p => p.map(v => v * u))); L.push({ kind: 'block', key: `b${x.b.ids[0]}`, id: x.b.ids[0], w: x.b.w ?? 0, name: o.name(x.b), title: `${o.name(x.b)} lies ${r1(x.off)} m beside its place`, say: `It should be moved ${r1(x.by)} m to the ${wayTo(T, north)}.`, off: r1(x.off), drives: x.drives, days: x.days, ...show([...S, ...near], [...S.map(p => p.map(q => [q[0] + T[0], q[1] + T[1]])), ...near]), box: [b[0] - 12, b[1] - 12, b[2] + 12, b[3] + 12] }); }
    const no = await setting('drives_no') ?? {}; const Z = await rulesOf(t); for (const a of L) { a.step = a.kind === 'block' ? 'blocks' : 'points'; a.isle = a.w ? Z.of.get(a.w) : 1; a.checked = Z.state(a.isle, a.step) === 'ok'; }
    return L.filter(a => !(no[a.key] >= o.D[0].id) && Z.state(a.isle, a.step) !== 'none'); };
  const wayTo = (T, north) => { const x = Math.cos(north) * T[0] - Math.sin(north) * T[1], y = Math.sin(north) * T[0] + Math.cos(north) * T[1]; return ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][(Math.round(Math.atan2(y, x) / Math.PI * 4) + 8) % 8]; };
  // One thing that the drives say is done. user: who said yes, null when it moves by itself.
  async function apply(t, o, a, J, v, user) {
    if (a.kind === 'block') { const x = J.find(x => x.how === 'go' && x.b.ids[0] === a.id), s = x.by / o.u, k = await nudge(t, tell, { w: x.b.w, ids: x.b.ids, d: [x.dir[0] * s, x.dir[1] * s], unit: o.u, user }); await t('INSERT INTO map_moves(version,drawing_id,houses,name,dx,dy,metres,off,drives,days,moved_by,auto) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)', [v, x.b.w, json(x.b.ids), a.name, ...k, x.by, x.off, x.drives, x.days, user?.id ?? null, !user]); await log(t, user, user ? 'Block moved, as the drives say' : 'Block moved by itself, as the drives say', `${a.name}, ${r1(x.by)} m`); }
    else if (a.kind === 'whole') { const W = o.W.find(x => !x.w), T = W.T.map(v => v / o.u), off = Math.hypot(...W.T), [before, after] = await putPlace(t, tell, null, T, user); await t('INSERT INTO map_moves(version,name,dx,dy,metres,off,drives,days,before,after,moved_by) VALUES($1,$2,$3,$4,$5,$5,$6,$7,$8,$9,$10)', [v, a.name, ...T, off, W.drives, W.days, json(before), json(after), user.id]); await log(t, user, 'Drawing moved, as the drives say', `${a.name}, ${r1(off)} m`); }
    else {
      // Kept in the numbers of the drawing, so the way back is right even when the whole map got another place.
      const G = o.parts.filter(p => p.w === a.w && p.how === 'go'), parts = G.map(p => ({ ids: p.ids, m: p.m.map(v => v / o.u), T: [...p.T.slice(0, 4), p.T[4] / o.u, p.T[5] / o.u] })), [d] = await t('SELECT q FROM drawings WHERE id=$1', [a.w]); need(await bend(t, tell, { w: a.w, parts, user }), 'This drawing is not on the map now.', 409); const off = Math.max(...G.map(p => p.off));
      await t('INSERT INTO map_moves(version,drawing_id,name,dx,dy,metres,off,drives,days,shape,moved_by,auto) VALUES($1,$2,$3,0,0,$4,$4,$5,$6,$7,$8,$9)', [v, a.w, a.name, off, a.drives, a.days, json(parts.map(p => inSheet(p, d.q))), user?.id ?? null, !user]); await log(t, user, user ? 'Drawing adjusted, as the drives say' : 'Drawing adjusted by itself, as the drives say', `${a.name}, ${G.length} ${G.length === 1 ? 'part' : 'parts'}`);
    }
  }
  // Drawings where small corrections are made without asking. What someone put back once only moves again after a yes, and so does everything that is larger.
  async function alone() {
    if (!(await rulesOf(q)).any) return auto9 = false, 0; auto9 = true; let left = null;
    const n = await tx(async t => {
      await t('SELECT pg_advisory_xact_lock(1915)'); const Z = await rulesOf(t), o = await look(t); if (!okPlace(o.P)) return auto9 = false, 0; const v = await live(t), M = await moves(t), J = judge(o, M, v), all = await asks(t, o, M, J), A = all.filter(a => Z.may(a.w, a.step)), done = []; let n = 0; left = all.length;
      for (const a of A) if (a.kind === 'shape' && a.most <= ALONE.most && a.drives >= ALONE.drives && a.days >= ALONE.days && !M.some(m => m.w === a.w && m.shape && m.undone_at)) { await apply(t, o, a, J, v, null); n++; }
      // A part with an open question has none about its blocks, see judge().
      for (const a of A) { if (a.kind !== 'block') continue; const x = J.find(x => x.how === 'go' && x.b.ids[0] === a.id); if (x.back || !x.firm || x.drives < ALONE.drives || x.days < ALONE.days || done.some(b => !apart(b, x.b.b, ALONE.side / o.u))) continue; await apply(t, o, a, J, v, null); done.push(x.b.b); n++; }
      return n;
    }); if (n) changed(); else if (left !== null) open9 = left; return n;
  }
  // After every saved drive: how many questions there are. An error here never touches the drive that was saved, and nobody waits long for it.
  let busy = null, open9 = 0; const count = async () => { const o = await look(q); if (!okPlace(o.P)) return open9 = 0; const M = await moves(q); return open9 = (await asks(q, o, M, judge(o, M, await live(q)))).length; };
  let self = 0, auto9 = false; const after = () => { self = 0; busy = (busy ?? Promise.resolve()).then(async () => { self = await alone(); return self || !auto9 ? count() : open9; }).catch(e => { console.error('  Drives: ' + e.stack); return open9; }); return Promise.race([busy, new Promise(r => setTimeout(r, 6000, null))]); };

  on('GET', 'drives/found', 'collect', async () => {
    await busy; const o = await look(q), v = await live(q), M = await moves(q), ll = p => { const a = toLl(o.P, ...p); return [a.lat, a.lng].map(x => Math.round(x * 1e6) / 1e6); }, N = new Map((await q('SELECT d.id,d.name,l.name island FROM drawings d JOIN locations l ON l.id=d.location_id')).map(d => [d.id, d.name === d.island ? d.name : `${d.name}, ${d.island}`])), J = judge(o, M, v);
    const said = x => x.how === 'stay' ? 'You put it back, so it stays.' : x.how === 'later' ? 'It goes on when newer drives say the same.' : x.how === 'far' ? `It moved ${RULE.most} m already. Look at it yourself.` : x.how === 'tight' ? 'The road beside it would get too small.' : x.how === 'unsure' ? 'More drives are needed to be sure.' : x.how === 'few' ? 'Drive the other roads around it too.' : x.drives < ruleOf(x.b.w).drives ? `${x.drives} of ${ruleOf(x.b.w).drives} drives.` : x.days < ruleOf(x.b.w).days ? `Driven on ${x.days} of ${ruleOf(x.b.w).days} days.` : 'Drive there in both directions.';
    const at = L => { const S = new Set(L), b = boxOf(o.B.flatMap(x => x.S).filter(s => S.has(s.id)).flatMap(s => s.p)); return b[0] < 1e11 ? { at: ll([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]), houses: L } : { houses: [] }; }, G = new Map();
    for (const m of M) if (m.houses && !m.undone_at && (m.w || m.version === v)) { const k = m.houses[0]; if (!G.has(k)) G.set(k, { name: m.name, ...at(m.houses), steps: [] }); G.get(k).steps.push({ id: m.id, metres: r1(m.metres), at: m.at }); }
    const one = new Map(); for (const r of o.R) if (r.one && r.drives.size >= 5 && r.days.size >= RULE.days) { const n = o.road(r); if (!one.has(n ?? r)) one.set(n ?? r, { name: n, at: ll(r.at) }); }
    const bare = []; for (const d of o.D) for (const p of d.found.bare ?? []) { const m = fromLl(o.P, ...p); if (!bare.some(b => distance(...b, ...p) < 40) && !o.roads?.some(r => Math.hypot(r.x - m[0], r.y - m[1]) * o.u < 25)) bare.push(p); }
    const last = M.find(m => !m.undone_at && (m.w || m.version === v || !m.houses));
    const A = okPlace(o.P) ? await asks(q, o, M, J) : [], W9 = J.filter(x => x.how !== 'go'), PART = { few: p => `${p.drives} of ${ruleOf(1).drives} drives, ${p.days} of ${ruleOf(1).days} days.`, some: p => `${Math.round(p.seen * 100)}% of its roads were driven. Drive more of them.`, both: () => 'Drive its roads in both directions.', unsure: () => 'It does not fit, but the drives do not say clearly where it belongs. Drive more of its roads.', near: () => 'It would lie on the part beside it. Drive that part too.', ok: () => 'It fits.' }; open9 = A.length;
    return { ask: A, roads: okPlace(o.P) ? await suggested(q, o.P, lines(o.P), setting) : [], parts: o.parts.filter(p => PART[p.how]).map((p, i) => ({ name: N.get(p.w), how: p.how, plots: p.ids.length, say: PART[p.how](p), ...at(p.ids) })), drives: o.D.length, days: new Set(o.D.map(d => d.day)).size, rule: RULE, rule2: ruleOf(1), moved: [...G.values()], wait: W9.slice(0, WAIT).map(x => ({ name: o.name(x.b), off: r1(x.off), how: x.how, say: said(x), id: x.how === 'stay' ? x.last.id : undefined, ...at(x.b.ids) })), more: Math.max(0, W9.length - WAIT),
      self: M.filter(m => m.auto && !m.undone_at && (m.w || m.version === v)).slice(0, 80).map(m => ({ id: m.id, name: m.name, island: N.get(m.w), metres: r1(m.metres), when: m.at, drives: m.drives, shape: !!m.shape || !!m.fit, ...m.fit && { bent: true }, ...at(m.houses ?? m.fit?.B.flatMap(b => b[0]) ?? (m.shape ?? []).flatMap(p => p.ids)) })), alone: (await rulesOf(q)).any, rule3: ALONE,
      last: last ? { id: last.id, name: last.name, metres: r1(last.metres), block: !!last.houses, shape: !!last.shape || !!last.fit } : null, widths: o.R.filter(r => o.B[r.A].w === o.B[r.B].w).length, oneway: [...one.values()], bare, speed: await setting('drive_speed') ?? null };
  });
  // Yes to a question, or not now: then it comes back when there are 3 more drives.
  const answer = async (t, user, body, may) => {
    await t('SELECT pg_advisory_xact_lock(1915)'); const o = await look(t), v = await live(t), M = await moves(t), J = judge(o, M, v), a = (okPlace(o.P) ? await asks(t, o, M, J) : []).find(a => a.key === body.key); need(a, 'This question is no longer open. Look at the list again.', 409); may?.(a);
    if (body.yes !== true) { const no = { ...await setting('drives_no'), [a.key]: o.D[0].id + 2 }; await t("INSERT INTO settings VALUES('drives_no',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [json(no)]); return {}; }
    await apply(t, o, a, J, v, user); return { metres: a.off };
  };
  on('POST', 'drives/answer', 'collect', ({ user, body }) => tx(t => answer(t, user, body)).then(r => { changed(); after(); return r; }));
  // One move goes back, with everything on it.
  const undo = async (t, user, id, body = { back: true }) => {
    await t('SELECT pg_advisory_xact_lock(1915)'); const [r] = await t(MOVES + ' WHERE m.id=$1', [id]), M9 = await moves(t); need(r, 'This move was not found.', 404);
    if (body.free === true) { need(r.undone_at, 'Bad request.'); await t('UPDATE map_moves SET free=true WHERE id=$1', [r.id]); await log(t, user, 'Block may move again', r.name); return {}; }
    need(body.back === true, 'Bad request.'); need(!r.undone_at, 'This move was already undone.', 409);
    if (r.houses) { need(r.w || r.version === await live(t), 'Another map file came after this move, so it is no longer there.', 409); need(!(await t("SELECT 1 FROM map_edits e WHERE e.at>$1 AND EXISTS(SELECT 1 FROM jsonb_array_elements(e.names) n WHERE n->>'id'=ANY($2)) LIMIT 1", [r.at, r.houses])).length && (await t(`SELECT count(*)::int n FROM plot_shapes WHERE map_version_id=${CURRENT} AND address_id=ANY($1)`, [r.houses]))[0].n === r.houses.length, `${r.name} was changed by hand after this move, so it cannot go back by itself.`, 409); const P = await placeNow(t); await nudge(t, tell, { w: r.w, ids: r.houses, d: [-r.dx, -r.dy], own: true, unit: okPlace(P) ? metresPerUnit(P) : .45, user }); }
    else if (r.fit) await host.fit.undo(t, r, user);
    // Every move and every undo keeps the drawing from before too, at its own time. Those are no files.
    else if (r.shape) { need(!M9.some(m => m.id > r.id && m.w === r.w && !m.undone_at), 'Undo the later moves of this drawing first.', 409); need(!(await t('SELECT 1 FROM drawing_versions v JOIN map_moves m ON m.id=$1 WHERE v.drawing_id=m.drawing_id AND v.added_at>m.at AND NOT EXISTS(SELECT 1 FROM map_moves x WHERE x.drawing_id=v.drawing_id AND v.added_at IN (x.at,x.undone_at)) LIMIT 1', [r.id])).length, 'The drawing was changed with a file after this move. Look at its older drawings.', 409); const [d] = await t('SELECT q FROM drawings WHERE id=$1', [r.w]); await bend(t, tell, { w: r.w, parts: r.shape.map(p => onMap9(p, d.q)), back: true, user }); }
    else await putPlace(t, tell, r.w, null, user, r.after, r.before, need);
    await t('UPDATE map_moves SET undone_at=now(),free=false WHERE id=$1', [r.id]); await log(t, user, 'Move undone', `${r.name}, ${r1(r.metres)} m`); return {};
  };
  on('PUT', 'drives/moves/(\\d{1,9})', 'collect', ({ user, m, body }) => tx(t => undo(t, user, m[1], body)).then(r => { changed(); after(); return r; }));
  // For the steps of the islands: what is asked now, and how many blocks have enough drives. Worked out once until something changes.
  let seen9 = null; const state = async () => { await busy; const k = `${rev()} ${(await q('SELECT max(id) n FROM drives'))[0].n}`; if (seen9?.k !== k) seen9 = { k, p: (async () => {
    const o = await look(q), B = new Map(); if (!okPlace(o.P)) return { asks: [], blocks: B, near: () => [], o }; const M = await moves(q), A = await asks(q, o, M, judge(o, M, await live(q))); open9 = A.length;
    const ok = new Map(); for (const W of o.W) for (const f of o.R) if (f.ok && o.B[f.A].w === W.w && o.B[f.B].w === W.w) for (const i of [f.A, f.B]) ok.set(i, (ok.get(i) ?? 0) + 1); for (const b of o.B) if (b.small) { const w = b.w ?? 0; if (!B.has(w)) B.set(w, { all: 0, enough: 0 }); B.get(w).all++; if ((ok.get(b.i) ?? 0) >= 2) B.get(w).enough++; } return { asks: A, blocks: B, o };
  })().catch(e => { seen9 = null; throw e; }) }; return seen9.p; };
  // How fast people really drive, for the minutes in directions. Standing still for long does not count.
  const pace = async t => { let m = 0, s = 0; for (const { track: T } of await t('SELECT track FROM drives ORDER BY id DESC LIMIT 60')) for (let i = 1; i < T.length; i++) { const dt = T[i][2] - T[i - 1][2]; if (!(dt > 0 && dt <= 40)) continue; m += distance(T[i - 1][0], T[i - 1][1], T[i][0], T[i][1]); s += dt; } if (m < 3000) return; const v = Math.round(m / s * 60); if (v >= 100 && v <= 1000) await t("INSERT INTO settings VALUES('drive_speed',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [json(v)]); };
  return { after, pace, state, answer, undo, open: () => open9, self: () => self };
}
