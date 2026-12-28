// What all drives together say about the map. One drive says little: a phone is about 5 metres exact.
// When many drives on several days agree, a block moves by half a metre at the most, and that can be undone.
// People drive on the left, so only both directions together tell where the middle of a road is.
import { okPlace, fromLl, toLl, metresPerUnit, distance } from './public/geo.js';
import { within, onEdge } from './public/cut.js';
import { even, half } from './public/measure.js';
import { placeNow, nudge, putPlace } from './islands.js';
const CURRENT = '(SELECT id FROM map_versions WHERE is_current)', json = JSON.stringify, r1 = v => Math.round(v * 10) / 10;
export const RULE = { drives: 6, days: 3, each: 2, off: .8, step: .5, most: 3, again: 2, whole: 1.5, roads: 8, gain: 25 }; // off, step, most and whole are metres
const GAP = 1.5, SIZE = 260, STEP = 4, MOST = 400, WAIT = 10, NARROW = 6; // metres, and how many of the newest drives count. In a narrow road the GPS is too often behind a wall
const dayOf = d => new Date(new Date(d).getTime() + 5 * 36e5).toISOString().slice(0, 10), rest = () => new Promise(r => setImmediate(r)), mean = L => L.reduce((s, v) => s + v, 0) / L.length;
const boxOf = P => { let a = 1e12, b = 1e12, c = -1e12, d = -1e12; for (const [x, y] of P) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };
const apart = (a, b, r) => a[0] > b[2] + r || b[0] > a[2] + r || a[1] > b[3] + r || b[1] > a[3] + r;
const gapOf = (P, Q) => { let d = 1e12; for (const [A, B] of [[P, Q], [Q, P]]) for (const [x, y] of A) { if (within(B, x, y)) return 0; d = Math.min(d, onEdge(B, x, y)?.d ?? 1e12); } return d; };

// Plots that touch each other are one block. Between two blocks is a road.
export function blocksOf(S, u) {
  const r = GAP / u, up = S.map((_, i) => i), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, by = [...S.keys()].sort((a, b) => S[a].b[0] - S[b].b[0]);
  for (let i = 0; i < by.length; i++) for (let j = i + 1; j < by.length; j++) { const a = S[by[i]], b = S[by[j]]; if (b.b[0] > a.b[2] + r) break; if (a.w !== b.w || apart(a.b, b.b, r)) continue; const x = top(by[i]), y = top(by[j]); if (x !== y && gapOf(a.p, b.p) < r) up[x] = y; }
  const m = new Map(); S.forEach((s, i) => { const t = top(i); m.has(t) ? m.get(t).push(s) : m.set(t, [s]); });
  return [...m.values()].map((L, i) => { const b = boxOf(L.flatMap(s => s.p)); return { i, w: L[0].w, S: L, ids: L.map(s => s.id).sort(), b, small: Math.max(b[2] - b[0], b[3] - b[1]) * u <= SIZE }; });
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
function drawingOf(R, B) {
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
  for (const r of R) { const v = d => 1 / r.O.reduce((s, o) => o.s === d ? s + o.w : s, 0), a = r.O.filter(o => o.s > 0).length, b = r.O.length - a; r.se = r.one ? 9 : Math.max(.12, Math.sqrt(v(1) + v(-1)) / 2); r.ok = a >= RULE.each && b >= RULE.each && r.drives.size >= RULE.drives && r.days.size >= RULE.days; }
  const X = [...E.values()], sure = R.filter(r => r.ok);
  return { T, lane, shake, sure: sure.length >= RULE.roads && round(sure), seT: Math.hypot(...wide) / Math.sqrt(X.length), good: blocksOff(sure, B), maybe: blocksOff(R.filter(r => !r.one), B) };
}
// Which blocks are off by themselves. A road lies in the middle, so it moves half as far as one of its blocks. The block that explains most comes first, then the next one.
function blocksOff(R, B) {
  const G = new Map(), rest = new Map(R.map(r => [r, r.x])); for (const r of R) for (const i of [r.A, r.B]) G.has(i) ? G.get(i).push(r) : G.set(i, [r]);
  const fit = i => { let a = .06, b = 0, c = .06, x = 0, y = 0, was = 0; const L = G.get(i); for (const r of L) { const w = 1 / r.se ** 2, u = r.n[0] / 2, v = r.n[1] / 2, g = rest.get(r); a += w * u * u; b += w * u * v; c += w * v * v; x += w * u * g; y += w * v * g; was += w * g * g; } const d = a * c - b * b, e = [(c * x - b * y) / d, (a * y - b * x) / d]; let now = 0; for (const r of L) now += (rest.get(r) - (r.n[0] * e[0] + r.n[1] * e[1]) / 2) ** 2 / r.se ** 2; return { i, e, gain: was - now, roads: L }; };
  const O = []; for (let k = 0; k < 60; k++) {
    let t = null; for (const i of G.keys()) { if (O.some(o => o.i === i)) continue; const f = fit(i); if (!t || f.gain > t.gain) t = f; } if (!t || t.gain < 6) break;
    // A road alone does not tell which of its two blocks is off.
    t.other = Math.max(0, ...t.roads.map(r => r.A === t.i ? r.B : r.A).filter(i => !O.some(o => o.i === i) && B[i].w === B[t.i].w).map(i => fit(i).gain)); O.push(t); for (const r of t.roads) rest.set(r, rest.get(r) - (r.n[0] * t.e[0] + r.n[1] * t.e[1]) / 2);
  } return O;
}

// S: the plots. D: the drives. P: where the map lies. Gives the blocks, the roads between them, and for every drawing how far it and its blocks are off, in metres.
export async function weigh(S, D, P) {
  // Meanwhile the app answers others: this is done in small pieces.
  const u = metresPerUnit(P), o = { u, W: [] }; await rest(); o.B = blocksOf(S, u); await rest(); const side = sideMap(o.B, u), out = new Map(); for (const d of D) { hear(d, P, u, side, out); await rest(); }
  o.R = [...out.values()]; for (const r of o.R) { const n = [0, 1].map(k => mean(r.O.map(x => x.n[k]))), l = Math.hypot(...n); Object.assign(r, { bent: l < .85, n: n.map(v => v / (l || 1)), wide: half(r.O.map(x => x.wide)), at: r.O[0].at, days: new Set(r.O.map(x => x.day)), drives: new Set(r.O.map(x => x.d)), one: new Set(r.O.map(x => x.s)).size < 2 }); }
  for (const w of new Set(o.B.map(b => b.w))) { const R = o.R.filter(r => !r.bent && r.wide >= NARROW && o.B[r.A].w === w && o.B[r.B].w === w); if (!R.length) continue;  o.W.push({ w, roads: R.length, drives: new Set(R.flatMap(r => [...r.drives])).size, days: new Set(R.flatMap(r => [...r.days])).size, ...drawingOf(R, o.B) }); await rest(); }
  return o;
}
// Is the whole drawing off, for sure?
const wholeOff = W => W.sure && W.drives >= RULE.drives && W.days >= RULE.days && Math.hypot(...W.T) >= RULE.whole && Math.hypot(...W.T) > 3 * W.seT;

export function learnRoutes({ on, need, q, tx, log, changed, setting, host }) {
  const tell = (t, e, d) => host.tell(t, e, d);
  // Everything the drives say, worked out anew. Nothing is changed here.
  async function look(t) {
    const P = await placeNow(t), D = (await t('SELECT id,track,added_at,found FROM drives ORDER BY id DESC LIMIT $1', [MOST])).map(d => ({ ...d, day: dayOf(d.added_at) })), o = { P, D, B: [], R: [], W: [], u: 1 }; if (!okPlace(P)) return o; const u = o.u = metresPerUnit(P);
    const S = (await t(`SELECT a.id,a.drawing_id w,s.points p,coalesce(a.name_en,a.name_dv) name FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=${CURRENT} ORDER BY a.id`)).map(s => ({ ...s, b: boxOf(s.p) })); Object.assign(o, await weigh(S, D, P));
    const roads = (await t('SELECT coalesce(name_en,name_dv) name,spots FROM roads')).flatMap(r => r.spots.map(([x, y]) => ({ x, y, name: r.name }))); o.roads = roads;
    o.name = b => { let n = null, d = 60 / u; for (const r of roads) { const e = Math.hypot(Math.max(b.b[0] - r.x, 0, r.x - b.b[2]), Math.max(b.b[1] - r.y, 0, r.y - b.b[3])); if (e < d) { d = e; n = r.name; } } n ??= b.S.find(s => s.name)?.name; return n ? `Block at ${n}` : 'Block without a name'; }; o.road = r => { let n = null, d = 150 / u; for (const x of roads) { const v = [x.x - r.at[0], x.y - r.at[1]]; if (Math.abs(v[0] * r.n[0] + v[1] * r.n[1]) * u < 9 && Math.hypot(...v) < d) { d = Math.hypot(...v); n = x.name; } } return n; };
    return o;
  }
  const MOVES = 'SELECT m.id,m.version,m.drawing_id w,m.houses,m.name,m.dx,m.dy,m.metres,m.off,m.drives,m.days,m.at,m.before,m.after,m.undone_at,m.free,u.username "by" FROM map_moves m LEFT JOIN users u ON u.id=m.moved_by', live = async t => (await t('SELECT id FROM map_versions WHERE is_current'))[0].id;
  // Drives that came after the last step, on a later day.
  const since = (D, G, m) => { if (!m) return 1e9; const day = dayOf(m.at); return D.filter(d => d.day > day && G.some(r => r.drives.has(d.id))).length; };
  // What a block may do now: { b, e, off, drives, days, how: 'go' | 'wait' | 'stay' | 'far', ... }.
  function judge(o, M, version) {
    const L = [], own9 = m => m.w || m.version === version; for (const W of o.W) for (const f of [...W.good, ...W.maybe.filter(m => !W.good.some(g => g.i === m.i))]) {
      const b = o.B[f.i], off = Math.hypot(...f.e), sure = W.good.includes(f); if (!b.small || off < (sure ? RULE.off : 1)) continue; const own = new Set(b.ids), some = k => new Set(f.roads.flatMap(r => [...r[k]])).size, hist = M.filter(m => m.houses && m.w === b.w && own9(m) && m.houses.some(h => own.has(h))), last = hist[0], sum = hist.filter(m => !m.undone_at).reduce((s, m) => { const k = m.metres / (Math.hypot(m.dx, m.dy) || 1); return [s[0] + m.dx * k, s[1] + m.dy * k]; }, [0, 0]);
      const x = { b, off, drives: some('drives'), days: some('days'), dir: f.e.map(v => v / off), last }; L.push(x);
      x.how = last?.undone_at && !last.free ? 'stay' : !sure ? 'wait' : !W.sure || f.gain < f.other + 6 ? 'few' : f.gain < RULE.gain ? 'unsure' : last && !last.undone_at && since(o.D, f.roads, last) < RULE.again ? 'later' : Math.hypot(...sum) >= RULE.most - .05 ? 'far' : tight(o, b, x.dir) ? 'tight' : 'go';
    } return L.sort((a, b) => b.off - a.off);
  }
  // Would the road beside it get too small?
  function tight(o, b, n) { const s = RULE.step / o.u, r = 4 / o.u; for (const c of o.B) { if (c === b || apart(b.b, c.b, r)) continue; for (const p of b.S) for (const x of c.S) { if (apart(p.b, x.b, r)) continue; const was = gapOf(p.p, x.p), now = gapOf(p.p.map(v => [v[0] + n[0] * s, v[1] + n[1] * s]), x.p); if (now * o.u < 3 && now < was - 1e-6) return true; } } return false; }
  const moves = async t => t(MOVES + ' ORDER BY m.id DESC LIMIT 2000');

  // After every saved drive.
  let busy = null; const again = async user => {
    if ((await setting('drives_move')) !== true) return 0; return tx(async t => {
      await t('SELECT pg_advisory_xact_lock(1915)'); const o = await look(t), v = await live(t), M = await moves(t), L = judge(o, M, v).filter(x => x.how === 'go'); let n = 0;
      // Two blocks beside each other do not move in the same step.
      const done = []; for (const x of L) { if (done.some(b => !apart(b.b, x.b.b, 20 / o.u))) continue; const s = Math.min(RULE.step, x.off) / o.u, d = [x.dir[0] * s, x.dir[1] * s], k = await nudge(t, tell, { w: x.b.w, ids: x.b.ids, d, unit: o.u, user }); await t('INSERT INTO map_moves(version,drawing_id,houses,name,dx,dy,metres,off,drives,days,moved_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', [v, x.b.w, json(x.b.ids), o.name(x.b), ...k, s * o.u, x.off, x.drives, x.days, user?.id ?? null]); await log(t, null, 'Block moved by the drives', `${o.name(x.b)}, ${r1(s * o.u)} m`); done.push(x.b); n++; } return n;
    }).then(n => { if (n) changed(); return n; });
  };
  // One after the other. An error here never touches the drive that was saved.
  const after = user => busy = (busy ?? Promise.resolve()).then(() => again(user)).catch(e => { console.error('  Drives: ' + e.message); return 0; });

  on('GET', 'drives/found', 'map', async () => {
    await busy; const o = await look(q), v = await live(q), M = await moves(q), ll = p => { const a = toLl(o.P, ...p); return [a.lat, a.lng].map(x => Math.round(x * 1e6) / 1e6); }, N = new Map((await q('SELECT d.id,d.name,l.name island FROM drawings d JOIN locations l ON l.id=d.location_id')).map(d => [d.id, `${d.name}, ${d.island}`])), J = judge(o, M, v), on9 = (await setting('drives_move')) === true;
    const said = x => x.how === 'stay' ? 'You put it back, so it stays.' : x.how === 'later' ? 'It goes on when newer drives say the same.' : x.how === 'far' ? `It moved ${RULE.most} m already. Look at it yourself.` : x.how === 'tight' ? 'The road beside it would get too small.' : x.how === 'unsure' ? 'More drives are needed to be sure.' : x.how === 'few' ? 'Drive the other roads around it too.' : x.how === 'go' ? on9 ? 'It moves with the next drive.' : 'Ready to move, but moving is off.' : x.drives < RULE.drives ? `${x.drives} of ${RULE.drives} drives.` : x.days < RULE.days ? `Driven on ${x.days} of ${RULE.days} days.` : 'Drive there in both directions.';
    const at = L => { const S = new Set(L), b = boxOf(o.B.flatMap(x => x.S).filter(s => S.has(s.id)).flatMap(s => s.p)); return b[0] < 1e11 ? { at: ll([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]), houses: L } : { houses: [] }; }, G = new Map();
    for (const m of M) if (m.houses && !m.undone_at && (m.w || m.version === v)) { const k = m.houses[0]; if (!G.has(k)) G.set(k, { name: m.name, ...at(m.houses), steps: [] }); G.get(k).steps.push({ id: m.id, metres: r1(m.metres), at: m.at }); }
    const one = new Map(); for (const r of o.R) if (r.one && r.drives.size >= 5 && r.days.size >= RULE.days) { const n = o.road(r); if (!one.has(n ?? r)) one.set(n ?? r, { name: n, at: ll(r.at) }); }
    const bare = []; for (const d of o.D) for (const p of d.found.bare ?? []) { const m = fromLl(o.P, ...p); if (!bare.some(b => distance(...b, ...p) < 40) && !o.roads?.some(r => Math.hypot(r.x - m[0], r.y - m[1]) * o.u < 25)) bare.push(p); }
    const last = M.find(m => !m.undone_at && (m.w || m.version === v || !m.houses));
    return { on: on9, drives: o.D.length, days: new Set(o.D.map(d => d.day)).size, rule: RULE, moved: [...G.values()], wait: J.slice(0, WAIT).map(x => ({ name: o.name(x.b), off: r1(x.off), how: x.how, say: said(x), id: x.how === 'stay' ? x.last.id : undefined, ...at(x.b.ids) })), more: Math.max(0, J.length - WAIT),
      whole: o.W.filter(wholeOff).map(w => ({ w: w.w ?? 0, name: N.get(w.w) ?? 'Fonadhoo', off: r1(Math.hypot(...w.T)), drives: w.drives })), last: last ? { id: last.id, name: last.name, metres: r1(last.metres), block: !!last.houses } : null, widths: o.R.filter(r => o.B[r.A].w === o.B[r.B].w).length, oneway: [...one.values()], bare, speed: await setting('drive_speed') ?? null };
  });
  on('PUT', 'drives/moving', 'map', ({ user, body }) => tx(async t => { const v = body.on === true; await t("INSERT INTO settings VALUES('drives_move',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [json(v)]); await log(t, user, v ? 'Drives may move blocks' : 'Drives no longer move blocks', null); return {}; }));
  // A whole drawing. Only when a person says so.
  on('POST', 'drives/whole', 'map', ({ user, body }) => tx(async t => {
    await t('SELECT pg_advisory_xact_lock(1915)'); const o = await look(t), w = Number(body.w) || null, W = o.W.find(x => x.w === w); need(W && wholeOff(W), 'This drawing is not off any more.', 409); const [d] = w ? await t('SELECT d.name,l.name island FROM drawings d JOIN locations l ON l.id=d.location_id WHERE d.id=$1', [w]) : [null], name = d ? `${d.name}, ${d.island}` : 'Fonadhoo', off = Math.hypot(...W.T), T = W.T.map(v => v / o.u), [before, after] = await putPlace(t, tell, w, T, user);
    await t('INSERT INTO map_moves(version,drawing_id,name,dx,dy,metres,off,drives,days,before,after,moved_by) VALUES($1,$2,$3,$4,$5,$6,$6,$7,$8,$9,$10,$11)', [await live(t), w, name, ...T, off, W.drives, W.days, json(before), json(after), user.id]); await log(t, user, 'Drawing moved by the drives', `${name}, ${r1(off)} m`); return { metres: r1(off) };
  }).then(r => { changed(); return r; }));
  on('PUT', 'drives/moves/(\\d{1,9})', 'map', ({ user, m, body }) => tx(async t => {
    await t('SELECT pg_advisory_xact_lock(1915)'); const [r] = await t(MOVES + ' WHERE m.id=$1', [m[1]]); need(r, 'This move was not found.', 404);
    if (body.free === true) { need(r.undone_at, 'Bad request.'); await t('UPDATE map_moves SET free=true WHERE id=$1', [r.id]); await log(t, user, 'Block may move again', r.name); return {}; }
    need(body.back === true, 'Bad request.'); need(!r.undone_at, 'This move was already undone.', 409);
    if (r.houses) { need(r.w || r.version === await live(t), 'Another map file came after this move, so it is no longer there.', 409); const P = await placeNow(t); await nudge(t, tell, { w: r.w, ids: r.houses, d: [-r.dx, -r.dy], own: true, unit: okPlace(P) ? metresPerUnit(P) : .45, user }); }
    else await putPlace(t, tell, r.w, null, user, r.after, r.before, need);
    await t('UPDATE map_moves SET undone_at=now(),free=false WHERE id=$1', [r.id]); await log(t, user, 'Move undone', `${r.name}, ${r1(r.metres)} m`); return {};
  }).then(r => { changed(); return r; }));
  // How fast people really drive, for the minutes in directions. Standing still for long does not count.
  const pace = async t => { let m = 0, s = 0; for (const { track: T } of await t('SELECT track FROM drives ORDER BY id DESC LIMIT 60')) for (let i = 1; i < T.length; i++) { const dt = T[i][2] - T[i - 1][2]; if (!(dt > 0 && dt <= 40)) continue; m += distance(T[i - 1][0], T[i - 1][1], T[i][0], T[i][1]); s += dt; } if (m < 3000) return; const v = Math.round(m / s * 60); if (v >= 100 && v <= 1000) await t("INSERT INTO settings VALUES('drive_speed',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [json(v)]); };
  return { after, pace };
}
