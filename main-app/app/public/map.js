// The map: the drawing's own lines, smooth movement, and finding what was tapped.
import { $, drawing, lifted } from './ui.js';
import { within, onEdge } from './cut.js';
import { mouths, onBeach } from './joint.js';
import { medians } from './median.js';
import { metresPerUnit, fromLl } from './geo.js';
import { KIND, CELL, cellOf, kindOf, HOUSEKIND, levelsOf, levelFor } from './kinds.js';
import { beside, closest, openShape, ownShore } from './measure.js';
export const M = { shapes: [], driven: [], words: [], byId: new Map(), places: new Map(), loose: new Map(), biz: new Map(), roads: [], units: [], cats: [], sel: null, picks: null, hits: new Set(), only: null, onlyCat: null, icons: levelsOf(), work: () => false, fill: () => null, fade: null, guest: () => false, dots: false, preview: false, layer: 'my', place: null, islands: [], maxZoom: 20, nets: [], line: null, z: 1 };
const cv = $('map'), g = cv.getContext('2d'); let off = document.createElement('canvas'), o = off.getContext('2d'), off2 = null;
let W = 0, H = 0, D = 1, lines = [], texts = new Map(), loose = [], plain = false, lim = { x0: 0, x1: 1e4, y0: 0, y1: 9e3 };
export const view = { x: 5000, y: 5400, k: .3 };
// Google Maps always has north on top. The drawing turns to match it, and only then.
let C = 1, S = 0, rot = 0, spin = null, lead = null; const turn = (x, y) => [C * x - S * y, S * x + C * y], unturn = (x, y) => [C * x + S * y, C * y - S * x], over = () => M.layer !== 'my' && !!M.place;
export const toScreen = (x, y) => { const [a, b] = turn((x - view.x) * view.k, (y - view.y) * view.k); return [a + W / 2, b + H / 2]; }, toMap = (x, y) => { const [a, b] = unturn((x - W / 2) / view.k, (y - H / 2) / view.k); return [view.x + a, view.y + b]; };
const shift = (dx, dy) => { const [a, b] = unturn(dx / view.k, dy / view.k); view.x -= a; view.y -= b; };
// On the own map the drawing can be turned freely. "lay" is how it rests: Fonadhoo as it was drawn, the other islands with north on top.
let lay = 0; export const rest = () => lay, straight = () => turnTo(lay); const north = () => M.place ? Math.atan2(M.place.b, M.place.a) : 0, layOf = id => id === 1 || M.islands.length < 2 ? 0 : north();
const turnedTo = (a, f) => { const c = [C, S]; if (!over()) [C, S] = [Math.cos(a), Math.sin(a)]; const r = f(); [C, S] = c; return r; };
const aim = () => { const p = over() ? M.place : null, l = p ? Math.hypot(p.a, p.b) : 1; [C, S] = p ? [p.a / l, p.b / l] : rot ? [Math.cos(rot), Math.sin(rot)] : [1, 0]; };
M.ang = () => Math.atan2(S, C);
export const near = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a <= -Math.PI ? a + 2 * Math.PI : a; }, angle = () => Math.atan2(S, C), canTurn = () => M.turn !== false && !over();
export const turnTo = a => { if (over()) { rot = lay; return; } spin = { to: near(a) }; kick(); };
const turnAt = (d, x, y) => { const p = toMap(x, y); rot = near(rot + d); aim(); const q = toMap(x, y); view.x += p[0] - q[0]; view.y += p[1] - q[1]; };
// The map comes along with the blue dot. to is the turn it should have, k the zoom.
const led = () => lead && !M.still?.();
export const leading = () => !!lead, light = () => { document.body.classList.toggle('led', !!lead || !!M.easy); if (D !== dots()) resize(); }, startLead = o => { stop(); spin = null; lead = { to: null, k: view.k, ...o }; light(); kick(); }, setLead = o => { if (lead) { Object.assign(lead, o); kick(); } }, endLead = () => { if (lead) { lead = null; light(); M.unled?.(); kick(); } };
export function setLayer(kind, place = M.place, keep) {
  M.layer = kind; M.place = place; if (over()) { rot = lay; spin = null; } aim(); cv.classList.toggle('over', over()); if (!keep) view.k = clampK(view.k); redraw();
}
const calm = matchMedia('(prefers-reduced-motion:reduce)');
export const areaOf = P => Math.abs(P.reduce((s, p, i) => { const n = P[(i + 1) % P.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2;
const box = (s, P) => { s.x0 = s.y0 = 1e9; s.x1 = s.y1 = -1e9; for (const [x, y] of P) { if (x < s.x0) s.x0 = x; if (x > s.x1) s.x1 = x; if (y < s.y0) s.y0 = y; if (y > s.y1) s.y1 = y; } s.cx = (s.x0 + s.x1) / 2; s.cy = (s.y0 + s.y1) / 2; return s; };
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * t + parseInt(b.slice(i, i + 2), 16) * (1 - t)).toString(16).padStart(2, '0')).join('');
// How wide a plot is along its own text, and the middle of a coast.
const span = (P, a) => { const c = Math.cos(a), s = Math.sin(a), L = P.map(([x, y]) => x * c + y * s); return Math.max(...L) - Math.min(...L); }, middle = P => { let a = 0, x = 0, y = 0; P.forEach((p, i) => { const n = P[(i + 1) % P.length], c = p[0] * n[1] - n[0] * p[1]; a += c; x += (p[0] + n[0]) * c; y += (p[1] + n[1]) * c; }); return [x / 3 / a, y / 3 / a]; };
export const nodv = s => s.replace(/[\u07a6-\u07b0]/g, ''), norm = s => (s ?? '').normalize('NFC').toLowerCase().replace(/[\s'’"().,_/-]+/g, '');
export const title = u => u.en || u.dv || !(u.hush && M.guest()) && u.as || (u.n ? `Plot ${u.n}` : 'No name yet');
// A tapped area stands for the joined place it belongs to.
export const unitOf = s => s && (s.g && M.places.get(s.g) || s);
export const partsOf = u => u.parts ?? [u];

// The drawing reaches a little further than its closed areas.
const edges = L => { const e = box({}, L.flatMap(l => { if (l.m || !l.s) return []; const n = l.d.match(/-?[\d.]+/g)?.map(Number) ?? [], P = []; for (let i = 1; i < n.length; i += 2) P.push([n[i - 1], n[i]]); return P; })); return e.x1 > e.x0 ? [[e.x0, e.y0], [e.x1, e.y1]] : []; };
// What a plot needs only when it is drawn is made then. There are thousands, and most of them are on another island.
const PLOT = { get path() { const p = new Path2D(), P = this.p; for (let i = 0; i < P.length; i++) i ? p.lineTo(P[i][0], P[i][1]) : p.moveTo(P[i][0], P[i][1]); p.closePath(); Object.defineProperty(this, 'path', { value: p, writable: true, configurable: true }); return p; }, get wd() { const w = this.i > 1 ? span(this.p, this.a0) : undefined; Object.defineProperty(this, 'wd', { value: w, writable: true, configurable: true }); return w; } };
// A line of a drawing and where it reaches, in the numbers of the map.
const reach = (l, o) => { if (!l.q) return o; const [a, b, c, d] = l.q, m = l.m; return Object.assign(o, box({}, [[a, b], [c, b], [c, d], [a, d]].map(([x, y]) => m ? [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]] : [x, y]))); }, seen9 = (l, vis) => !vis || l.x0 === undefined || vis(l);
// The colours of the map. The lines of the drawing stay where they are, only thinner to the eye.
// They come from the server, because they can be changed in Settings.
export const LAND = {};
// What a house can be marked as.
export const MARK = { live: 'Lived in', build: 'Under construction', empty: 'Empty plot' };
let coast = null, coast9 = [], reef = null, grounds = [], rings9 = [], shores9 = [], own9 = null; const tinted = () => !!coast && !over(), isGreen = f => { const m = /^#(..)(..)(..)$/.exec(f ?? ''); if (!m) return false; const [r, g, b] = m.slice(1).map(x => parseInt(x, 16)); return g > r * 1.15 && g > b * 1.15; };
// The open map of the four islands (openmap.js): beach, reef, land, roads and airport. It lies under the drawings, so a drawing always wins.
// Where a drawing is, the roads of the open map are covered: every plot has a white edge as wide as half a road.
let OM = null, laidOM = null, others9 = null, all8 = null, halfRoad = 0, keyOM = '', lateOM = false;
async function openMap() { if (lateOM) return; lateOM = true; try { OM = (await import('./openmap.js')).OPEN; layOpen(); redraw(); M.opened?.(); } catch { lateOM = false; } }
function layOpen() {
  if (!OM || !M.place) { laidOM = null; return; } own9 ??= document.createElement('canvas').getContext('2d'); const P = M.shapes.filter(s => s.w); all8 = null; others9 = () => { if (!all8) { all8 = new Path2D(); for (const s of M.shapes) if (s.w) all8.addPath(s.path); } return all8; }; halfRoad = 9 / metresPerUnit(M.place);
  const key = JSON.stringify([M.place, shores9.map(s => [s.d.length, ...s.m])]); if (keyOM !== key || !laidOM) {
    const [a0, b0] = OM.from, at = (u, v) => fromLl(M.place, a0 + v / 1e6, b0 + u / 1e6), u9 = metresPerUnit(M.place), turned = Math.atan2(M.place.b, M.place.a), o = {}; keyOM = key;
    const ring = (q, s) => { let x = 0, y = 0; for (let i = 0; i < s.length; i += 2) { const p = at(x += s[i], y += s[i + 1]); i ? q.lineTo(...p) : q.moveTo(...p); } };
    const lineOf = s => { const p = []; let x = 0, y = 0; for (let i = 0; i < s.length; i += 2) p.push(at(x += s[i], y += s[i + 1])); return p; }; const A9 = ownShore(Object.fromEntries(Object.entries(OM.areas).map(([k, L]) => [k, L.map(q => q.map(lineOf))])), shores9.map(s => s.p), u9); for (const k in A9) { o[k] = new Path2D(); const L = o[k + 's'] = []; for (const q of A9[k]) { const path = new Path2D(); for (const p of q) { p.forEach((a, i) => i ? path.lineTo(...a) : path.moveTo(...a)); path.closePath(); } o[k].addPath(path); L.push({ ...box({}, q[0]), path }); } }
    o.streets = OM.streets.map(s => ({ p: lineOf(s.p), w: s.w / u9, join: s.join })); o.lines = OM.lines.map(l => { const path = new Path2D(); ring(path, l.p); return { path, w: l.w / u9 }; }); o.flat = OM.lines.map(l => box({}, lineOf(l.p))); o.ways = OM.ways.map(w => ({ p: lineOf(w.p), w: w.w })); o.titles = OM.roads.map(([t, u, v, a]) => [t, ...at(u, v), a * Math.PI / 180 - turned]); o.spots = OM.spots.map(([t, u, v]) => [t, ...at(u, v)]); laidOM = o;
  }
  // The causeways between the islands. Where someone drove, the drives say how they run. Other roads move a little with every drive.
  const u = metresPerUnit(M.place), D = M.driven.filter(d => !d.h), trace9 = p => { const q = new Path2D(); p.forEach((a, i) => i ? q.lineTo(...a) : q.moveTo(...a)); return q; }, { strips, streets: all9, own, go } = openShape(laidOM.ways, laidOM.streets, D, u, M.widths), streets = beside(all9, rings9, u);
  laidOM.go = go; laidOM.strips = strips.map(w => ({ ...w, path: trace9(w.p), by: w.by.map(x => ({ ...x, path: trace9(x.p) })) })); laidOM.beach = strips.flatMap(s => s.by.flatMap(b => onBeach(coast9, b.p, b.w, u).map(p => ({ w: b.w, path: trace9(p) })))); laidOM.mouths = strips.flatMap(s => s.by.flatMap(b => mouths(coast9, b.p, b.w, u))).map(o => ({ shape: trace9(o.shape), seam: trace9(o.seam), sides: o.sides.map(trace9) })); M.own = own.map(o => ({ u: o.w, path: trace9(o.p) }));
  // The grass strip in the middle. Only the drawings whose box the causeway touches are asked for land.
  laidOM.medians = strips.flatMap(s => { const b = box({}, s.p), R = rings9.filter(r => r.x0 < b.x1 && r.x1 > b.x0 && r.y0 < b.y1 && r.y1 > b.y0); return medians(s.p, Math.min(...s.by.map(x => x.w)), (x, y) => R.some(r => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) && onLand(x, y), u); }).map(o => ({ ...o, path: trace9(o.p) }));
  laidOM.byWide = new Map(); laidOM.near = streets.map(({ p, w, no, ok }) => { const path = trace9(p); if (!laidOM.byWide.has(w)) laidOM.byWide.set(w, new Path2D()); laidOM.byWide.get(w).addPath(path); return { ...box({}, p), path, w, p, no, ok }; });
  // For people who may change the map: the pieces that no drawing shows and that were not driven enough yet. They are a draft.
  laidOM.draft = []; if (M.drafts) { const e = 40 / u, C = 90, seen = new Set(); for (const s of P) for (let x = Math.floor((s.x0 - e) / C); x <= (s.x1 + e) / C; x++) for (let y = Math.floor((s.y0 - e) / C); y <= (s.y1 + e) / C; y++) seen.add(x + ' ' + y);
    const under = ([x, y]) => seen.has(Math.floor(x / C) + ' ' + Math.floor(y / C)) && P.some(s => x > s.x0 - e && x < s.x1 + e && y > s.y0 - e && y < s.y1 + e) || onLand(x, y);
    for (const [L, way] of [[streets, false], [strips.flatMap((s, no) => s.by.map(b => ({ ...b, no }))), true]]) for (const s of L) { if (s.ok) continue; let run = null; const end = () => { if (run?.length > 1) laidOM.draft.push({ ...box({}, run), path: trace9(run), w: s.w, way }); run = null; }; for (let i = 1; i < s.p.length; i++) { const a = s.p[i - 1], b = s.p[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * u / 25)); for (let k = i === 1 ? 0 : 1; k <= n; k++) { const q = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; if (under(q)) end(); else (run ??= []).push(q); } } end(); } }
  // A road name only where no drawing is: a drawing has its own names.
  laidOM.names = laidOM.titles.map(t => { const m = go?.([t[1], t[2]]); return m ? [t[0], ...m, t[3]] : t; }).filter(([, x, y]) => !(coast && own9.isPointInPath(coast, x, y, 'evenodd')) && !P.some(s => x > s.x0 - 40 && x < s.x1 + 40 && y > s.y0 - 40 && y < s.y1 + 40));
}
// Is there a road of the open map this close?
export const openRoad = (x, y, r) => { if (!laidOM) return false; for (const s of [...laidOM.streets, ...laidOM.ways]) { s.b ??= box({}, s.p); if (x < s.b.x0 - r || x > s.b.x1 + r || y < s.b.y0 - r || y > s.b.y1 + r) continue; if (closest(s.p, x, y).d < r) return true; } return false; };
// The road of the open map at a spot, for setting its width: its whole first line, and where on it the spot is.
export function openAt(x, y, r) {
  if (!laidOM) return null; let b = null; const see = (p, w, L, no, ok) => { const c = closest(p, x, y); if (c.d < Math.max(r, w / 2) && (!b || c.d < b.d)) b = { d: c.d, w, ok, first: L[no].p, at: c.p }; };
  for (const s of laidOM.near) if (x > s.x0 - 40 && x < s.x1 + 40 && y > s.y0 - 40 && y < s.y1 + 40) see(s.p, s.w, laidOM.streets, s.no, s.ok); laidOM.strips.forEach((w, no) => w.by.forEach(s => see(s.p, s.w, laidOM.ways, no, s.ok))); if (!b) return null;
  const u = metresPerUnit(M.place), hand = (M.widths ?? []).find(h => { const c = closest(b.first, x, y).p; return closest(h.p, ...c).d * u < 3; }); return { ok: b.ok, w: Math.round(b.w * u * 2) / 2, first: b.first, spot: closest(b.first, ...b.at).p, hand, now: p => p.map(q => laidOM.go?.(q) ?? q), driven: M.driven.find(d => !d.h && closest(d.p, ...b.at).d * u < 9) };
}
// The roads of the open map as lines, for finding the way where a drawing has no plots.
export const openLines = () => laidOM?.near ?? [];
// The causeways too, as they are drawn now.
export const openWays = () => laidOM?.strips ?? [];
export const openMedians = () => laidOM?.medians ?? [];
// The land that a drawing shows, with its roads and avenues: there one can go from road to road, also far from the plots.
export const openGround = c => { for (const p of grounds) c.fill(p, p.rule); };
// Does the screen show something of the open map now: a road, a causeway, a jetty, the airport, a name, or land that no drawing covers?
export function openSeen() {
  if (!laidOM) return false; const c = [[0, 0], [innerWidth, 0], [0, innerHeight], [innerWidth, innerHeight]].map(p => toMap(...p)), v = box({}, c), on = b => b.x0 < v.x1 && b.x1 > v.x0 && b.y0 < v.y1 && b.y1 > v.y0, dot = (x, y) => x > v.x0 && x < v.x1 && y > v.y0 && y < v.y1, O = laidOM;
  // The land of the first island lies under its own drawing. The shore of a drawing has short pieces of the open map.
  const E = rings9.filter(r => !r.lane), own = b => { const x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2; return E.some(r => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1); };
  return O.near.some(on) || O.strips.some(s => (s.b ??= box({}, s.p)) && on(s.b)) || O.piers.some(on) || O.flat.some(on) || O.grounds.some(b => on(b) && !own(b)) || shores9.some(s => on(box({}, s.p)) && s.p.some(p => dot(...p))) || O.names.some(t => dot(t[1], t[2])) || O.spots.some(t => dot(t[1], t[2]));
}
export const openShown = () => !!laidOM && tinted();
// The shore of a drawing itself: a thin beach, the land, and a green edge on the land side.
function ownLand(c, k) {
  // Everything of one kind first, so that two drawings on one island have no line between them.
  const u = metresPerUnit(M.place); c.strokeStyle = LAND.sand; c.lineWidth = 16 / u; for (const s of shores9) c.stroke(s.land);
  if (k > .12) { c.strokeStyle = LAND.line; c.lineWidth = 1.6 / k; c.globalAlpha = Math.min(.75, k * 1.6); for (const s of shores9) c.stroke(s.land); c.globalAlpha = 1; }
  c.fillStyle = LAND.plot; for (const s of shores9) c.fill(s.land);
  for (const s of shores9) { c.save(); c.clip(s.land); c.lineCap = 'butt'; c.strokeStyle = LAND.green; c.lineWidth = 32 / u; c.stroke(s.green); c.restore(); }
}
// Close by, only the pieces on the screen are drawn. That is what keeps the map quick.
function openLand(c, vis) {
  const t = c.getTransform(), k = Math.hypot(t.a, t.b), O = laidOM, near9 = vis && k > .3, each = (q, f) => { if (near9) { for (const p of O[q + 's']) if (vis(p)) f(p.path); } else f(O[q]); }, f = (q, col) => { c.fillStyle = col; each(q, p => c.fill(p, 'evenodd')); }; const strip = (col, by, road) => { c.lineCap = road ? 'round' : 'butt'; c.strokeStyle = col; for (const w of O.strips) for (const s of road ? w.by : [w]) { c.lineWidth = s.w + by; c.stroke(s.path); } };
  // The broken orange edge of a draft.
  const draft = way => { if (k < .2 || !O.draft.length) return; c.save(); c.lineCap = 'butt'; c.strokeStyle = '#c4741a'; c.setLineDash([8 / k, 6 / k]); for (const s of O.draft) if (s.way === way && (!vis || vis(s))) { c.lineWidth = s.w + 4 / k; c.stroke(s.path); } c.restore(); }; c.lineJoin = 'round'; f('deep', LAND.deep); f('reef', LAND.reef); f('sand', LAND.sand); strip(LAND.sand, 14 / metresPerUnit(M.place)); strip(LAND.line, 1.6 / k); f('ground', LAND.plot);
  c.strokeStyle = LAND.line; c.lineWidth = .8 / k; if (k > .12) { c.globalAlpha = Math.min(.75, k * 1.6); each('ground', p => c.stroke(p)); c.globalAlpha = 1; } ownLand(c, k); f('edge', LAND.green); c.lineCap = 'butt'; for (const [col, by] of [[LAND.line, 1.6 / k], ['#e3e7ea', 0]]) { c.strokeStyle = col; for (const l of O.lines) { c.lineWidth = l.w + by; c.stroke(l.path); } }
  f('pier', LAND.road); c.strokeStyle = LAND.line; c.lineWidth = .8 / k; c.stroke(O.pier); c.lineCap = c.lineJoin = 'round';
  const draw = near9 ? O.near.filter(vis).map(s => [s.w, s.path]) : [...O.byWide]; for (const [col, by] of k > .12 ? [[LAND.line, 1.2 / k], [LAND.road, 0]] : [[LAND.road, 0]]) { if (!by) draft(false); c.lineCap = 'round'; c.strokeStyle = col; for (const [w, p] of draw) { c.lineWidth = w + by; c.stroke(p); } } draft(true); strip(LAND.road, 0, true);
}
// Names of the open map: roads close by, harbours and the airport from farther away.
function halo(c, d, t, X, Y, f, a = 0) { c.save(); c.setTransform(d, 0, 0, d, X * d, Y * d); if (a) { a += Math.atan2(S, C); if (Math.cos(a) < -.02) a += Math.PI; c.rotate(a); } c.font = `650 ${f * M.z}px Figtree,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = f * .28; c.strokeStyle = '#ffffffe0'; c.strokeText(t, 0, 0); c.fillStyle = '#33475a'; c.fillText(t, 0, 0); c.restore(); }
function openNames(c, d, P, k, vis) {
  const on = (x, y) => vis({ x0: x - 40, x1: x + 40, y0: y - 40, y1: y + 40 }); if (k > .45) for (const [t, x, y, a] of laidOM.names) if (on(x, y)) halo(c, d, t, ...P(x, y), Math.min(14, 8 + 4 * k), a); if (k > .1 && k < 1.4) for (const [t, x, y] of laidOM.spots) if (on(x, y)) halo(c, d, t, ...P(x, y), 13);
}
// Sea, sand, land and plots, under everything else. The canvas counts in the numbers of the drawing here.
function shore(c, vis) {
  if (laidOM && M.place) openLand(c, vis); else { c.lineJoin = 'round'; for (const [col, w] of [[LAND.deep, 520], [LAND.reef, 220]]) { c.strokeStyle = col; if (reef) { c.lineWidth = w === 520 ? 380 : 40; c.stroke(reef); if (w === 220) { c.fillStyle = col; c.fill(reef); } } c.lineWidth = w; c.stroke(coast); } }
  // The real coast. The land outside a drawing is green, with sand along the water.
  for (const i of M.islands) if (i.path && !laidOM) { c.strokeStyle = LAND.sand; c.lineWidth = 32; c.stroke(i.path); c.fillStyle = LAND.wild; c.fill(i.path); }
  c.strokeStyle = LAND.sand; c.lineWidth = 32; c.stroke(coast); if (laidOM) joints(c); c.fillStyle = LAND.road; c.fill(coast, 'evenodd'); if (laidOM) { c.strokeStyle = LAND.road; c.lineWidth = 2; for (const o of laidOM.mouths) c.stroke(o.seam); for (const p of grounds) if (seen9(p, vis)) c.fill(p, p.rule); c.fillStyle = c.strokeStyle = LAND.road; c.lineWidth = halfRoad * 2; if (vis) { for (const s of M.shapes) if (s.w && vis(s)) c.stroke(s.path); } else c.stroke(others9()); } else for (const p of grounds) if (seen9(p, vis)) c.fill(p, p.rule); drivenRoads(c);
  if (laidOM) grass(c); c.fillStyle = LAND.plot; for (const s of M.shapes) if (!vis || vis(s)) c.fill(s.path);
}
// The grass strip of the causeways, with a thin line around it. From far away the road is too thin for it.
function grass(c) { const t = c.getTransform(), k = Math.hypot(t.a, t.b); if (k < .12 || !laidOM.medians.length) return; c.save(); c.lineCap = c.lineJoin = 'round'; for (const o of laidOM.medians) { const w = Math.min(Math.max(o.w, 1.8 / k), o.road / 3); for (const [col, by] of [[LAND.line, 1.6 / k], [LAND.green, 0]]) { c.strokeStyle = col; c.lineWidth = w + by; c.stroke(o.path); } } c.restore(); }
// The causeways go on over the beach of the drawing, without sand between them.
function joints(c) { const t = c.getTransform(), k = Math.hypot(t.a, t.b), O = laidOM.mouths; c.save(); c.lineCap = 'butt'; c.lineJoin = 'round'; const road = (col, by) => { c.strokeStyle = col; for (const o of laidOM.beach) { c.lineWidth = o.w + by; c.stroke(o.path); } }; road(LAND.line, 1.6 / k); for (const [col, w] of [[LAND.sand, 14 / metresPerUnit(M.place)], [LAND.line, 1.6 / k]]) { c.strokeStyle = col; c.lineWidth = w; for (const o of O) for (const s of o.sides) c.stroke(s); } c.lineCap = 'round'; road(LAND.road, 0); c.fillStyle = LAND.road; for (const o of O) c.fill(o.shape); c.restore(); }
// Roads drawn by driving. A road that a drawing shows already is not drawn a second time.
function drivenRoads(c) { const t = c.getTransform(), k = Math.hypot(t.a, t.b), L = laidOM ? M.own : M.driven.filter(d => !d.h); if (!L.length) return; c.lineJoin = c.lineCap = 'round'; for (const [col, by] of [[LAND.line, 1.6], [LAND.road, 0]]) { c.strokeStyle = col; for (const d of L) { c.lineWidth = Math.max(d.u, 2.4 / k) + by / k; c.stroke(d.path); } } }
// Is a spot on land that a drawing shows, also away from its plots?
export const onLand = (x, y) => { own9 ??= document.createElement('canvas').getContext('2d'); return !!coast && own9.isPointInPath(coast, x, y, 'evenodd') || grounds.some(p => own9.isPointInPath(p, x, y, p.rule)); };
export { KIND };
// The point inside an area that is farthest from its edges.
const heart = s => { let b = [s.cx, s.cy, -1]; for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) { const x = s.x0 + (s.x1 - s.x0) * i / 16, y = s.y0 + (s.y1 - s.y0) * j / 16; if (!within(s.p, x, y)) continue; const d = onEdge(s.p, x, y).d - Math.hypot(x - s.cx, y - s.cy) * .16; if (d > b[2]) b = [x, y, d]; } return b; };
const laid = l => { const q = new Path2D(); q.addPath(new Path2D(l.d), new DOMMatrix(l.m)); return q; };
export function setMap(m, preview) {
  pure = null; const b = m.background; plain = Array.isArray(b); M.preview = !!preview; if (!preview) M.extra = m.extra ?? []; if (m.colors) { Object.assign(LAND, m.colors); LAND.wild = mix(LAND.green, LAND.plot, .38); } if (!preview && 'place' in m) M.place = m.place; if (!preview) M.speed = m.speed || null;
  const line = P => new Path2D('M' + P.map(p => p.join(' ')).join('L') + 'Z'); M.islands = preview ? [] : (m.islands ?? []).map(i => ({ ...i, path: i.c && line(i.c) })); reef = !preview && m.reef ? line(m.reef) : null; grounds = preview ? [] : (m.ground ?? []).map(g => Object.assign(reach(g, laid(g)), { m: g.m, rule: g.lane ? 'nonzero' : 'evenodd' })); shores9 = preview ? [] : (m.shores ?? []).map(s => { const n = s.d.match(/-?[\d.]+/g).map(Number), t = s.m, P = []; for (let i = 1; i < n.length; i += 2) P.push([t[0] * n[i - 1] + t[2] * n[i] + t[4], t[1] * n[i - 1] + t[3] * n[i] + t[5]]); return { ...s, p: P, land: laid(s), green: laid({ d: s.e, m: t }) }; }); rings9 = preview ? [] : [...m.coast ? [{ d: m.coast }] : [], ...m.ground ?? []].flatMap(({ d, m: t, lane }) => d.split('M').slice(1).map(q => { const n = q.match(/-?[\d.]+/g).map(Number), P = []; for (let i = 1; i < n.length; i += 2) P.push(t ? [t[0] * n[i - 1] + t[2] * n[i] + t[4], t[1] * n[i - 1] + t[3] * n[i] + t[5]] : [n[i - 1], n[i]]); return box({ p: P, lane }, P); })); coast = !preview && m.coast ? new Path2D(m.coast) : null; coast9 = coast ? rings9.slice(0, m.coast.split('M').length - 1).map(r => r.p) : []; M.driven = preview || !m.place ? [] : (m.driven ?? []).map(d => ({ ...d, u: d.w / metresPerUnit(m.place), path: bend(d.p) })); M.widths = preview || !m.place ? [] : m.widths ?? [];
  lines = plain ? b.map(l => ({ f: l.fill, path: new Path2D('M' + l.points.map(p => p.join(' ')).join('L') + 'Z') })) : b.lines.map(l => { return reach(l, { ...l, path: l.m ? laid(l) : new Path2D(l.d) }); });
  texts = new Map(); loose = []; for (const t of plain ? [] : b.texts) if (t.id) texts.set(t.id, [...texts.get(t.id) ?? [], t]); else loose.push(t); M.words = loose;
  M.shapes = m.shapes.map(s => { box(s, s.p); Object.setPrototypeOf(s, PLOT); s.area = areaOf(s.p); s.i ??= 1; if (s.i > 1) { s.a0 = -north(); for (const t of texts.get(s.id) ?? []) t.w = span(s.p, t.a) * .9; } return s; }).sort((a, b) => b.area - a.area);
  M.byId = new Map(M.shapes.map(s => [s.id, s])); M.places = new Map((m.places ?? []).map(p => [p.id, { ...p, i: p.i ?? 1, h: true, place: true, parts: [] }]));
  for (const s of M.shapes) M.places.get(s.g)?.parts.push(s); for (const p of M.places.values()) if (p.parts.length) box(p, p.parts.flatMap(s => s.p)); else M.places.delete(p.id); for (const p of M.places.values()) p.w = p.parts[0].w;
  M.units = [...M.places.values(), ...M.shapes.filter(s => !M.places.has(s.g))]; for (const u of M.units) { u.kE = norm(u.en); u.kD = norm(u.dv); u.kN = nodv(u.kD); }
  if (!preview) M.loose = new Map((m.loose ?? []).map(u => [u.id, { ...u, i: u.i ?? 1, h: true, loose: true, parts: [] }]));
  if (!preview) M.icons = levelsOf(m.icons); M.cats = m.categories ?? M.cats; for (const u of M.units) u.kO = (u.o ?? []).map(norm);
  // Businesses stand in a house, but they are found, tapped and shared like a house. A divided block has its lines, so its names go to the middle of each part.
  M.roads = (m.roads ?? []).map(r => ({ ...r, i: r.i ?? 1, kE: norm(r.en), kD: norm(r.dv), kN: nodv(norm(r.dv)) })); if (!preview) M.biz = new Map(); for (const b of m.biz ?? []) {
    // One that stands by itself: its "house" is only the spot around it.
    const u = b.a ? M.places.get(b.a) ?? M.byId.get(b.a) : { id: 'b' + b.id, alone: true, i: b.i ?? 1, w: b.d ?? (b.i > 1 ? -1 : undefined), parts: [], x0: b.x - 150, x1: b.x + 150, y0: b.y - 9, y1: b.y + 9, cx: b.x, cy: b.y }; if (!u) continue; const e = { id: 'b' + b.id, biz: b, house: u, i: u.i, w: u.w, en: b.en, dv: b.dv, h: true, parts: partsOf(u), kE: norm(b.en), kD: norm(b.dv), kN: nodv(norm(b.dv)), kO: (b.o ?? []).map(norm) }; Object.assign(e, b.x == null ? { x0: u.x0, x1: u.x1, y0: u.y0, y1: u.y1, cx: u.cx, cy: u.cy } : { x0: b.x, x1: b.x, y0: b.y, y1: b.y, cx: b.x, cy: b.y });
    M.biz.set(e.id, e); (u.b ??= []).push({ ...b, i: kindOf(b.t)[1] }); if (b.w) { u.whole = b.t; if (b.p) u.hush = true; if (!u.en && !u.dv) u.as ??= b.en || b.dv; }
  }
  for (const l of lines) if (l.cut) { const [a, b, c, d] = l.d.match(/-?[\d.]+/g).map(Number); for (const s of M.shapes) if (onEdge(s.p, (a + c) / 2, (b + d) / 2).d < 1) s.cut = heart(s); }
  // How far every island reaches, and all of them together.
  const first = lim.first !== false, ends = L => L.flatMap(s => [[s.x0, s.y0], [s.x1, s.y1]]), own = edges(plain ? [] : b.lines); for (const i of M.islands) { const L = M.shapes.filter(s => s.i === i.id), P = [...ends(L), ...i.id === 1 ? own : [], ...i.c && !L.length ? i.c : []]; i.n = L.length; i.box = P.length ? box({}, P) : null; }
  lim = { ...box({}, [...ends(M.shapes), ...own, ...M.islands.flatMap(i => i.c ?? []), ...(M.driven ?? []).flatMap(d => d.p)]), first: false }; M.edge = lim; M.rev = (M.rev ?? 0) + 1; if (first) start(); if (!preview && 'place' in m) setLayer(M.layer, m.place); if (!preview && M.place && coast) { layOpen(); openMap(); } redraw(); if (!preview) M.redone?.();
}
// Someone changes the drawing (change.js): the map shows it with these changes, and keeps what the server sent, to compare with and to go back to.
// S: the drawing with its changes (edit.js), S0: without them. first, own: where its lines are in the list. put(id, x, y): where a spot of a plot is now. names: what new and joined plots are called.
let pure = null; const sets = () => ({ lines, grounds, shapes: M.shapes, byId: M.byId, units: M.units, places: M.places, biz: M.biz }), use = s => { ({ lines, grounds } = s); for (const k of ['shapes', 'byId', 'units', 'places', 'biz']) M[k] = s[k]; all8 = null; };
export function patch(c) {
  if (pure) use(pure); if (!c) { pure = null; return redraw(); } pure ??= sets(); const { S, S0, first, own, island, put, names, cuts } = c, was = new Map(), like = M.shapes.find(s => S0.plots.has(s.id)), size9 = Math.hypot(S.Q[0], S.Q[1]);
  const make = s => { Object.setPrototypeOf(box(s, s.p), PLOT); s.area = areaOf(s.p); if (cuts.has(s.id)) s.cut = heart(s); const n = names.get(s.id); if (n) Object.assign(s, n, { kE: norm(n.en), kD: norm(n.dv), kN: nodv(norm(n.dv)) }); return s; };
  M.shapes = M.shapes.flatMap(s => { const a = S0.plots.get(s.id), b = S.plots.get(s.id); if (!a || a.p === b?.p && !names.has(s.id) && !cuts.has(s.id)) return [s]; if (!b) { was.set(s, null); return []; } const n = make({ ...s, p: b.p }); was.set(s, n); return [n]; });
  for (const b of S.plots.values()) if (!S0.plots.has(b.id)) M.shapes.push(make({ id: b.id, p: b.p, f: b.f ?? like?.f, i: island, w: like?.w, a0: like?.a0, h: names.get(b.id)?.h ?? false, kE: '', kD: '', kN: '', kO: [], fresh: true })); M.shapes.sort((a, b) => b.area - a.area); M.byId = new Map(M.shapes.map(s => [s.id, s]));
  M.places = new Map([...M.places].map(([id, p]) => { if (!p.parts.some(s => was.has(s))) return [id, p]; const parts = p.parts.map(s => was.has(s) ? was.get(s) : s).filter(Boolean); if (!parts.length) return null; const n = box({ ...p, parts }, parts.flatMap(s => s.p)); was.set(p, n); return [id, n]; }).filter(Boolean)); M.units = [...M.places.values(), ...M.shapes.filter(s => !M.places.has(s.g))];
  M.biz = new Map([...M.biz].flatMap(([id, e]) => { if (!was.has(e.house)) return [[id, e]]; const u = was.get(e.house); if (!u) return []; const n = { ...e, house: u, parts: partsOf(u) }; if (e.biz.x == null) Object.assign(n, { x0: u.x0, x1: u.x1, y0: u.y0, y1: u.y1, cx: u.cx, cy: u.cy }); else { const [x, y] = put(u.id, e.biz.x, e.biz.y); Object.assign(n, { biz: { ...e.biz, x, y }, x0: x, x1: x, y0: y, y1: y, cx: x, cy: y }); } return [[id, n]]; }));
  // The lines of this drawing: those that did not change are the same ones.
  const from = pure.lines, mine = new Set(S0.lines.filter(l => l.world).map(l => l.cut)), old = from.slice(first, first + own), drawn = S.lines.flatMap(l => { const w = l.i === undefined ? null : l.i < own ? old[l.i] : null; if (!l.S || w && !l.new) return w ? [w] : []; if (!l.S.length) return []; if (l.seen?.of !== l.S) { l.seen = seenLine(l, w?.w ?? (l.w ?? S.ink) * size9); l.seen.of = l.S; } return [l.seen]; });
  lines = [...from.slice(0, first), ...drawn, ...from.slice(first + own).filter(l => l.cut === undefined || !mine.has(l.cut))]; grounds = [...pure.grounds, ...S.white.map(p => { const q = new Path2D('M' + p.map(a => a.join(' ')).join('L') + 'Z'); q.rule = 'nonzero'; return box(q, p); })]; all8 = null; redraw();
}
const seenLine = (l, w) => { const q = new Path2D(), P = []; for (const s of l.S) { s.c.forEach((c, i) => { const p = s.w[i].flat(); if (c === 'M') q.moveTo(...p); else if (c === 'L') q.lineTo(...p); else if (c === 'C') q.bezierCurveTo(...p); else q.closePath(); }); P.push([s.b[0], s.b[1]], [s.b[2], s.b[3]]); } return box({ s: l.s, f: l.f, e: l.e, w, path: q }, P); };
// The exact lines of a part come in (bits.js). Until then the rough ones are there.
export function finer(m) {
  const b0 = [], cut = lines.filter(l => l.cut); for (const { id, p } of m.shapes) { const s = M.byId.get(id); if (!s) continue; s.p = p; delete s.path; delete s.wd; box(s, p); s.area = areaOf(p); if (s.i > 1) for (const t of texts.get(id) ?? []) t.w = span(p, t.a) * .9; const g = M.places.get(s.g); if (g) b0.push(g); for (const e of s.b ?? []) if (e.x == null) { const u = M.biz.get('b' + e.id); if (u) Object.assign(u, { x0: s.x0, x1: s.x1, y0: s.y0, y1: s.y1, cx: s.cx, cy: s.cy }); }
    for (const l of cut) { const [a, b, c, d] = l.d.match(/-?[\d.]+/g).map(Number); if (onEdge(p, (a + c) / 2, (b + d) / 2).d < 1) s.cut = heart(s); } }
  for (const g of new Set(b0)) box(g, g.parts.flatMap(s => s.p)); for (const { i, d, q } of m.background.lines) { const l = lines[i]; if (l) reach(Object.assign(l, { d, q }), Object.assign(l, { path: l.m ? laid(l) : new Path2D(d) })); } for (const { i, d, q } of m.ground) { const g = grounds[i]; if (g) { const p = laid({ d, m: g.m }); p.m = g.m; p.rule = g.rule; reach({ m: g.m, q }, p); grounds[i] = p; } } redraw();
}
// Everything that is not a road, for finding the way.
export const ground = c => { for (const l of lines) if (l.f && l.e !== 2 && !/^#(f{3}|f{6})$/i.test(l.f)) c.fill(l.path, l.e ? 'evenodd' : 'nonzero'); for (const s of M.shapes) c.fill(s.path); };
// Houses from a list that have no plot yet. Only staff receive them.
export const find = id => M.biz.get(id) ?? M.places.get(id) ?? M.byId.get(id) ?? M.loose.get(id);

/* ---------- drawing ---------- */
let stale = true, queued = false, layer = { x: 0, y: 0, k: 1, w: 0, h: 0, a: 0 }, selA = 0, last = 0;
export const redraw = () => { stale = true; seat8 = null; kick(); };
export const kick = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };
const dots = () => Math.min(lead || M.easy ? 2 : 3, devicePixelRatio || 1);
function resize() { D = dots(); W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D; redraw(); }
addEventListener('resize', resize);
const say = (c, d, t, X, Y, a, f, max, col, bold) => {
  const th = /[\u0780-\u07bf]/.test(t); c.save(); c.setTransform(d, 0, 0, d, X * d, Y * d); a += Math.atan2(S, C); if (Math.cos(a) < -.02) a += Math.PI; c.rotate(a); c.direction = th ? 'rtl' : 'ltr'; c.fillStyle = col; f *= M.z; if (th) f *= 1.18;
  const F = () => c.font = th ? `400 ${f}px Faruma,Thaana,Figtree,sans-serif` : `${bold ? 600 : 400} ${f}px Figtree,sans-serif`; F(); const w = c.measureText(t).width; if (max && w > max) { f *= max / w; F(); } if (f > 4.5) { if (over() && col !== '#fff') { c.strokeStyle = '#ffffffd9'; c.lineWidth = Math.max(2, f * .28); c.lineJoin = 'round'; c.strokeText(t, 0, 0); } c.fillText(t, 0, 0); } c.restore();
};
const placeSize = u => Math.min(17, Math.max(5, (u.x1 - u.x0) / (u.en || u.dv || 'x').length * 1.2));
function names(c, d, P, k, V, col, only) {
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (!only) for (const t of loose) say(c, d, t.t, ...P(t.x, t.y), t.a, t.s * k, 0, col);
  const Q = !only || M.sel ? seat8 : null;
  for (const u of V) {
    const t = u.en || u.dv || !(u.hush && M.guest()) && u.as; if (!t || Q && (Q.quiet.has(u) || !only && under8(Q, u, t, k))) continue; const up = u.b ? stepAside(u) : 0;
    if (u.place) { say(c, d, t, ...P(u.cx, u.cy + up), -Math.atan2(S, C), placeSize(u) * k, (u.x1 - u.x0) * .8 * k, col, true); continue; }
    const q = u.cut ? null : texts.get(u.id), same = q && q.map(z => z.t).join(' ') === t;
    if (same) for (const z of q) say(c, d, z.t, ...P(z.x, z.y + up), z.a, z.s * k, (z.w ?? 0) * k, col); else say(c, d, t, ...P(q ? q[0].x : u.cut?.[0] ?? u.cx, (q ? q[0].y : u.cut?.[1] ?? u.cy) + up), q ? q[0].a : u.a0 ?? 0, 5.08 * k, (u.wd ?? u.x1 - u.x0) * .82 * k, col);
  }
}
// The name of a house makes room for the sign of a business.
const stepAside = u => { const t = !u.place && !u.cut && texts.get(u.id)?.[0], y = t?.y ?? u.cut?.[1] ?? u.cy, x = t?.x ?? u.cut?.[0] ?? u.cx, w = (u.x1 - u.x0) * .3, L = u.b.filter(b => b.x != null && Math.abs(b.x - x) < w + 14 && Math.abs(b.y - y) < 12); if (!L.length) return 0; const m = L.reduce((a, b) => a + b.y, 0) / L.length, up = Math.min(0, m - y - 10.5), down = Math.max(0, m + 16.5 - y), ok = v => y + v > u.y0 + 4 && y + v < u.y1 - 4; return m >= y - 2 ? ok(up) || !ok(down) ? up : down : ok(down) || !ok(up) ? down : up; };
// Names of roads stand along the road.
function roadNames(c, d, P, k, vis) { c.textAlign = 'center'; c.textBaseline = 'middle'; for (const r of M.roads) for (const [x, y, a] of r.s) if (vis({ x0: x - 40, x1: x + 40, y0: y - 40, y1: y + 40 })) say(c, d, r.en || r.dv, ...P(x, y), a * Math.PI / 180, Math.min(15, 6.2 * k), 0, '#4a6377', true); }
// Extra details of a drawing: numbers of blocks and plots, dots with numbers, measures. The server sends them only to people with the right "Settings", and only when the switch is on.
const EXTRA = { block: ['#2b4a63', 700], plot: ['#a8641a', 600], measure: ['#0f7c80', 500], dot: ['#fff', 700] }; export const hasExtra = () => (M.extra?.length ?? 0) > 0;
function extras(c, d, P, k, vis) {
  c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [kind, t, x, y, a, s] of M.extra) { const f = Math.min(kind === 'block' ? 30 : 22, s * k) * M.z; if (f < (kind === 'block' ? 6 : 4.5) || !vis({ x0: x - 20, x1: x + 20, y0: y - 20, y1: y + 20 })) continue; const [X, Y] = P(x, y), [col, w] = EXTRA[kind] ?? EXTRA.plot; c.save(); c.setTransform(d, 0, 0, d, X * d, Y * d); let r = a + Math.atan2(S, C); if (Math.cos(r) < -.02) r += Math.PI; c.rotate(r);
    c.font = `${w} ${kind === 'dot' ? f * .55 : f}px Figtree,sans-serif`; if (kind === 'dot') { c.beginPath(); c.arc(0, 0, Math.max(f * .5, c.measureText(t).width / 2 + 2), 0, 7); c.fillStyle = '#26343f'; c.fill(); } else { c.strokeStyle = '#ffffffd9'; c.lineWidth = Math.max(1.5, f * .2); c.lineJoin = 'round'; c.strokeText(t, 0, 0); } c.fillStyle = col; c.fillText(t, 0, 0); c.restore(); }
}
// The signs: businesses, and the mosques, schools, health centres and football grounds among the houses. They come and go with the zoom: every kind and every place has a level (kinds.js).
// "All": a chosen category shows all of its signs from everywhere, and in the modes of the modules the signs of businesses are as they always were.
const old8 = k => Math.min(17, Math.max(9.5, 6.4 * k)) * Math.sqrt(M.z), size8 = k => Math.min(16, 11 + 2.6 * k) * Math.sqrt(M.z);
const words8 = new Map(), wide8 = (t, f, th) => { const key = t + (th ? '|' : ' ') + f; let w = words8.get(key); if (w === undefined) { if (words8.size > 4000) words8.clear(); g.font = `${th ? 400 : 650} ${f}px ${th ? 'Faruma,Thaana' : 'Figtree'},sans-serif`; words8.set(key, w = g.measureText(t).width); } return w; };
const dv8 = t => /[\u0780-\u07bf]/.test(t);
// The name of a house as it stands on the map: its middle and half its size, in points of the screen from the middle of the drawing. null: too small to read.
function name8(u, t, k) {
  if (u.place) { const f = placeSize(u) * k; if (k <= .3 || f <= 8.5) return null; const [x, y] = turn(u.cx * k, u.cy * k); return [x, y, Math.min((u.x1 - u.x0) * .4 * k, f * t.length * .28), f * .6]; }
  if (k < .85) return null; const q = u.cut ? null : texts.get(u.id), same = q && q.map(z => z.t).join(' ') === t, up = u.b ? stepAside(u) : 0, z = q?.[0], s = same ? z.s : 5.08, n = same ? Math.max(...q.map(a => a.t.length)) : t.length, most = same ? z.w || 1e9 : (u.wd ?? u.x1 - u.x0) * .82, y0 = same ? Math.min(...q.map(a => a.y)) : z?.y ?? u.cut?.[1] ?? u.cy, y1 = same ? Math.max(...q.map(a => a.y)) : y0;
  const w = Math.min(most, s * n * .53), f = Math.min(s, w / n / .5); if (f * k < 8) return null; const a = (z ? z.a : u.a0 ?? 0) + Math.atan2(S, C), c = Math.abs(Math.cos(a)), d = Math.abs(Math.sin(a)), W2 = w / 2 * k, H2 = ((y1 - y0) / 2 + f * .6) * k, [x, y] = turn((z?.x ?? u.cut?.[0] ?? u.cx) * k, ((y0 + y1) / 2 + up) * k); return [x, y, c * W2 + d * H2, d * W2 + c * H2];
}
// Boxes on the screen, quick to ask.
const boxes8 = () => { const G = new Map(), each = (b, f) => { for (let i = Math.floor(b[0] / 64); i <= b[2] / 64; i++) for (let j = Math.floor(b[1] / 64); j <= b[3] / 64; j++) if (f(i * 65536 + j)) return true; return false; }; return { add: b => each(b, c => { G.has(c) ? G.get(c).push(b) : G.set(c, [b]); }), hit: b => each(b, c => G.get(c)?.some(a => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1])) }; };
// The houses by where they are, to find those under a name.
let near8 = null; function houses8(x0, y0, x1, y1, f) {
  if (near8?.of !== M.units) { near8 = new Map(); near8.of = M.units; for (const u of M.units) if (u.en || u.dv || u.as) for (let i = Math.floor(u.x0 / 200); i <= u.x1 / 200; i++) for (let j = Math.floor(u.y0 / 200); j <= u.y1 / 200; j++) { const c = i * 65536 + j; near8.has(c) ? near8.get(c).push(u) : near8.set(c, [u]); } }
  for (let i = Math.floor(x0 / 200); i <= x1 / 200; i++) for (let j = Math.floor(y0 / 200); j <= y1 / 200; j++) for (const u of near8.get(i * 65536 + j) ?? []) if (u.x1 > x0 && u.x0 < x1 && u.y1 > y0 && u.y0 < y1 && f(u)) return true; return false;
}
const shown8 = u => u.en || u.dv || !(u.hush && M.guest()) && u.as || '';
// Where every sign and its name stands at this zoom. It is worked out for the whole map and not for the screen, so nothing changes while the map moves.
let seat8 = null;
// A logo has one size from far and one close by, where all icons are on the map. In between it grows slowly.
export const OUT9 = .55, IN9 = 2, logoSize = (f, n, k) => { const t = Math.min(1, Math.max(0, Math.log(k / OUT9) / Math.log(IN9 / OUT9))); return (f ?? 1) + ((n ?? 1) - (f ?? 1)) * t * t * (3 - 2 * t); };
function seats(k) {
  const all = !!M.only, work = !all && !!M.work(), hid = M.guest(), far = !all && !M.where(), key = [k, C, S, hid, work, far, M.only, M.onlyCat, M.z, M.layer, !!M.trial].join(); if (seat8?.key === key && seat8.biz === M.biz && seat8.units === M.units) return seat8;
  const L = [], on = [], T = M.trial, quiet = new Set(), B = boxes8(), r = work ? old8(k) : size8(k); seat8 = { key, biz: M.biz, units: M.units, r, on, quiet, B }; if ((far || work && k <= .8) && !T) return seat8;
  // A logo that somebody makes bigger or smaller right now (logo.js).
  if (T) L.push({ e: T, u: T, t: T.t, g: T.g, s: logoSize(T.far, T.s, k), z: -1, n: 0, x: T.x, y: T.y });
  if (M.onlyCat == null) for (const e of M.biz.values()) { const b = e.biz, mid = b.x == null; if (T && b.id === T.of || b.p && hid || all && b.t !== M.only || mid && (work || !b.w)) continue; const z = levelFor(M.icons, b.t, b.l).k; if (all || work || k >= z) L.push({ e, u: e.house, t: b.t, g: b.g, s: b.g && logoSize(b.f, b.z, k), z, n: +b.id, mid, own: b.w && !e.house.en && !e.house.dv, x: mid ? e.house.cx : b.x, y: mid ? e.house.cy : b.y }); }
  if (!all && !work) { const K = new Map(M.cats.map(c => [c.id, HOUSEKIND[c.icon]])); for (const u of M.units) { const t = u.c != null && (M.onlyCat == null || u.c === M.onlyCat) && (u.en || u.dv) && !(u.whole && !(u.hush && hid)) && K.get(u.c); if (!t) continue; const z = levelFor(M.icons, t).k; if (M.onlyCat != null || k >= z) L.push({ e: u, u, t: t === 'sports' && /\bpark\b|garden/i.test(u.en ?? '') ? 'plants' : t, z, n: 0, mid: true, own: true, x: u.cx, y: u.cy }); } }
  // Close by, nothing is left out any more: two signs on one spot are both there, one over the other.
  const free = all || work || k >= Math.min(3, top() * .6); L.sort((a, b) => a.z - b.z || a.n - b.n || (a.u.id < b.u.id ? -1 : 1));
  for (const o of L) {
    const R = (o.r = r * (o.s || 1)) + 3; [o.X, o.Y] = turn(o.x * k, o.y * k); o.name = o.own ? name8(o.u, shown8(o.u), k) : null; // In the middle of a house: over its name when both have room in there, otherwise in its place, and the name goes beside the sign.
    if (o.name && o.mid) { const Y = o.name[1] - o.name[3] - R; if (Y - R + 3 > o.Y - (o.u.y1 - o.u.y0) / 2 * k) { o.X = o.name[0]; o.Y = Y; } else o.name = null; } const b = [o.X - R, o.Y - R, o.X + R, o.Y + R]; if (!free && B.hit(b)) continue; B.add(b); on.push(o);
  }
  // Then the names, where there is room: beside the sign or under it, never on another sign or on the name of a house.
  for (const o of on) {
    const r = o.r; if (o.name || k < (work ? 1.5 : Math.max(.4, o.z + .2))) continue; if (o.mid && !o.own) o.own = false; const t = o.own ? shown8(o.u) : o.e.en || o.e.dv; if (!t) continue; const th = dv8(t), f = 11.5 * M.z * (th ? 1.15 : 1), w = wide8(t, f, th), h = f * .62, inner = o.u.cx < o.x - 3 / k ? -1 : 1;
    const side = s => [s * (r + 4), .5, s > 0 ? 'left' : 'right', s > 0 ? r + 3.1 : -r - w - 6, -h, s > 0 ? r + w + 6 : -r - 3.1, h], low = [0, r + f * .75, 'center', -w / 2 - 2, r + .5, w / 2 + 2, r + f * 1.4];
    const near = k >= 3, S3 = k < 1.6 ? [low, side(1), side(-1)] : [side(inner), low, side(-inner)]; // close by, every name is there
    for (const [i, [x, y, al, x0, y0, x1, y1]] of (near ? [...S3, ...S3, S3[0]] : S3).entries()) { const b = [o.X + x0, o.Y + y0, o.X + x1, o.Y + y1]; if (i < 6 && B.hit(b) || i < 3 && k >= .85 && onName(b, k, o.own && o.u)) continue; B.add(b); o.w = { t, th, f, x, y, al, box: [x0, y0, x1, y1] }; if (o.own) quiet.add(o.u); break; }
  }
  return seat8;
}
function onName(b, k, not) { const P = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([x, y]) => unturn(x / k, y / k)), X = P.map(p => p[0]), Y = P.map(p => p[1]); return houses8(Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y), u => { const t = shown8(u), n = t && u !== not && !seat8.quiet.has(u) && name8(u, t, k); return !!n && n[0] - n[2] < b[2] && n[0] + n[2] > b[0] && n[1] - n[3] < b[3] && n[1] + n[3] > b[1]; }); }
// A name under a sign waits until there is room for both, and from zoom 3 it is always there. Small names that nobody can read yet make room for all signs.
function under8(Q, u, t, k) { if (!Q.on.length || k >= 3) return false; const n = name8(u, t, k); if (n) return Q.B.hit([n[0] - n[2], n[1] - n[3], n[0] + n[2], n[1] + n[3]]); const [x, y] = turn(u.cx * k, (u.cy + (u.b ? stepAside(u) : 0)) * k), w = Math.min((u.x1 - u.x0) * .38, 1.3 * t.length) * k; return Q.B.hit([x - w, y - 2 * k, x + w, y + 2 * k]); }
// The pictures are on one sheet, which is loaded when the first sign is drawn. Every sign is made once for its size, with its white circle and its shadow, and then only copied: that is quick on old phones too.
let sheet9 = null; const signs9 = new Map();
// Logos of places. A logo that has not come yet, or cannot come without internet, leaves the icon of the kind there.
const logos8 = new Map(), logo8 = code => { if (!code) return null; let i = logos8.get(code); if (!i) { if (logos8.size > 300) logos8.clear(); logos8.set(code, i = new Image()); i.onload = () => redraw(); i.src = logoAt(code); } return i.complete && i.naturalWidth ? i : null; };
export const logoAt = code => code.startsWith('data:') ? code : '/api/logo/' + code;
// Round, with a raised white edge, turned a little like the other pictures.
function coin(c, i, R) { const g9 = c.createLinearGradient(-R * .7, -R * .7, R * .7, R * .7); g9.addColorStop(0, '#ffffff'); g9.addColorStop(.6, '#eef2f5'); g9.addColorStop(1, '#b4c1cb'); c.fillStyle = g9; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.save(); c.translate(-R * .035, -R * .035); c.beginPath(); c.arc(0, 0, R * .88, 0, 7); c.clip(); c.imageSmoothingQuality = 'high'; const s = R * 1.76; c.save(); c.transform(1, .05, 0, 1, 0, 0); c.drawImage(i, -s / 2, -s / 2, s, s); c.restore(); const l = c.createLinearGradient(0, -R, 0, R); l.addColorStop(0, '#ffffff38'); l.addColorStop(.5, '#ffffff00'); l.addColorStop(1, '#17263218'); c.fillStyle = l; c.fillRect(-R, -R, 2 * R, 2 * R); c.restore(); }
function sign(t, r, d, code) {
  if (!sheet9) { sheet9 = new Image(); sheet9.onload = () => { signs9.clear(); redraw(); }; sheet9.src = new URL('./kinds.webp', import.meta.url).href; }
  const R = Math.max(1, Math.round(r * d * 2) / 2), own = logo8(code), key = (own ? code.slice(-60) + code.length : t) + ' ' + R, old = signs9.get(key); if (old) return old; if (signs9.size > 160) signs9.clear();
  const e = document.createElement('canvas'), n = Math.ceil(R + 6 * d), c = e.getContext('2d'); e.width = e.height = 2 * n; c.translate(n, n); c.beginPath(); c.arc(0, 0, R, 0, 7); c.fillStyle = '#fff'; c.shadowColor = '#1726325a'; c.shadowBlur = 4 * d; c.shadowOffsetY = d; c.fill(); c.shadowColor = 'transparent';
  if (own) coin(c, own, R); else if (sheet9.complete && sheet9.naturalWidth) { const [x, y] = cellOf(t), s = R * 1.56; c.imageSmoothingQuality = 'high'; c.drawImage(sheet9, x * CELL, y * CELL, CELL, CELL, -s / 2, -s / 2, s, s); }
  else { const q = R * 1.1 / 24; c.scale(q, q); c.translate(-12, -12); c.strokeStyle = '#26343f'; c.lineWidth = 2.2; c.lineCap = c.lineJoin = 'round'; c.stroke(drawing(kindOf(t)[1])); }
  signs9.set(key, e); return e;
}
function signsOn(c, d, P, L, vis, dark) {
  for (const o of L) {
    if (vis && !vis({ x0: o.x - 60, x1: o.x + 60, y0: o.y - 60, y1: o.y + 60 })) continue; const [px, py] = P(o.x, o.y), [X0, Y0] = turn(o.x * view.k, o.y * view.k), s9 = sign(o.t, o.r, d, o.g); c.save(); c.setTransform(d, 0, 0, d, (px + o.X - X0) * d, (py + o.Y - Y0) * d); c.drawImage(s9, -s9.width / 2 / d, -s9.height / 2 / d, s9.width / d, s9.height / d);
    if (o.w) { const { t, th, f, x, y, al } = o.w; c.font = `${th ? 400 : 650} ${f}px ${th ? 'Faruma,Thaana' : 'Figtree'},sans-serif`; c.textAlign = al; c.direction = 'ltr'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = dark ? '#435d70' : '#ffffffe6'; c.lineJoin = 'round'; c.strokeText(t, x, y); c.fillStyle = dark ? '#fff' : '#17212a'; c.fillText(t, x, y); }
    c.restore();
  }
}
// The signs of the house that is open. The one that was looked for is there at every zoom.
function signsOf(Z, a) {
  const Q = seats(view.k), h = Z.house ?? Z, L = Q.on.filter(o => o.u === h); if (Z.biz && !(Z.biz.p && M.guest()) && !L.some(o => o.e === Z) && (Z.biz.x != null || Z.biz.w)) L.push({ e: Z, u: h, t: Z.biz.t, g: Z.biz.g, r: Q.r * (Z.biz.g ? logoSize(Z.biz.f, Z.biz.z, view.k) : 1), x: Z.cx, y: Z.cy, X: turn(Z.cx * view.k, Z.cy * view.k)[0], Y: turn(Z.cx * view.k, Z.cy * view.k)[1] }); if (!L.length) return; g.globalAlpha = a; signsOn(g, D, toScreen, L, null, true); g.globalAlpha = 1;
}
// The sign or its name that is under the finger. Only one that is on the map now can be tapped. It gives a business, or the house of a mosque or a school.
export const bizAt = (x, y) => {
  if (M.layer === 'google' || M.preview) return null; const Q = seats(view.k), [ox, oy] = turn(view.x * view.k, view.y * view.k); x += ox - W / 2; y += oy - H / 2; let best = null;
  for (const o of Q.on) { const d = Math.hypot(x - o.X, y - o.Y), b = o.w?.box; if ((d < o.r + 7 || b && x > o.X + b[0] && x < o.X + b[2] && y > o.Y + b[1] - 3 && y < o.Y + b[3] + 3) && (!best || d < best.d)) best = { e: o.e, d }; } return best?.e ?? null;
};
// The road whose name is under the finger.
export const roadNameAt = (x, y) => { if (view.k < .7) return null; let best = null; for (const r of M.roads) for (const [X, Y, a] of r.s) { const [p, q] = toScreen(X, Y), t = a * Math.PI / 180 + Math.atan2(S, C), u = (x - p) * Math.cos(t) + (y - q) * Math.sin(t), v = Math.abs((y - q) * Math.cos(t) - (x - p) * Math.sin(t)), w = Math.min(15, 6.2 * view.k) * .3 * (r.en || r.dv).length + 6; if (Math.abs(u) < w && v < 14 && (!best || v < best.v)) best = { r, v }; } return best?.r ?? null; };
// The broken blue edge of blocks that nobody confirmed yet by a drive or a point. It fades as the place gets surer. Only people who work on the map get it (fit.js).
export function setBlue(L) { M.blue = L.map(([a, R]) => { const E = [], p = new Path2D(); for (const r of R) for (let i = 0, x = 0, y = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; E.push([x / 2, y / 2]); i ? p.lineTo(x / 2, y / 2) : p.moveTo(x / 2, y / 2); } return { ...box({}, E), a, path: p }; }); redraw(); }
const blue = (c, k, vis) => { if (!M.blue?.length || M.preview || k < .2) return; const q = Math.min(1, Math.max(.5, k / 1.3)); c.save(); c.lineCap = 'butt'; c.lineJoin = 'round'; c.strokeStyle = '#1769d2'; c.lineWidth = 2.6 * q / k; c.setLineDash([8 * q / k, 5 * q / k]); for (const b of M.blue) if (vis(b)) { c.globalAlpha = Math.min(1, b.a * (k < .4 ? .7 : 1)); c.stroke(b.path); } c.restore(); };
const strokes = (c, k, vis) => {
  const hair = .75 / k, on = over(); if (on && M.layer === 'google') return; c.lineJoin = 'miter';
  const lines9 = vis ? lines.filter(l => seen9(l, vis)) : lines; if (on) { c.globalAlpha = .6; c.strokeStyle = '#fff'; for (const l of lines9) if (l.s) { c.lineWidth = Math.max(l.w, hair) + 2 / k; c.stroke(l.path); } c.globalAlpha = 1; }
  const own = tinted(); for (const l of lines9) { if (l.f && !((on || own) && /^#f{6}/i.test(l.f))) { c.fillStyle = own && isGreen(l.f) ? LAND.green : l.f; if (on) c.globalAlpha = .4; c.fill(l.path, l.e ? 'evenodd' : 'nonzero'); c.globalAlpha = 1; } if (l.s) { c.strokeStyle = own ? LAND.line : l.s; c.lineWidth = Math.max(l.w, own && k > .7 ? hair * 1.25 : hair); if (own) c.globalAlpha = Math.max(.3, Math.min(.8, .25 + k * .55)); c.stroke(l.path); c.globalAlpha = 1; } }
  if (plain) { c.strokeStyle = '#231f20'; c.lineWidth = hair; for (const s of M.shapes) c.stroke(s.path); }
};
// Underground lines keep the same width on the screen at every zoom.
// Lines that modules put on the map: { p: points, color, dash, sample }.
const pathOf = l => l.path ??= new Path2D('M' + l.p.map(p => p.join(' ')).join('L'));
function net(c, k, L, big) {
  const q = Math.min(1, Math.max(.45, k / 1.1)); c.lineJoin = 'round'; c.lineCap = 'butt';
  for (const l of L) { const col = l.color ?? '#435d70', dash = l.dash ?? [], P = pathOf(l); if (big) { c.globalAlpha = .28; c.strokeStyle = col; c.lineWidth = 17 / k; c.stroke(P); } c.globalAlpha = l.sample && !big ? .62 : 1; c.strokeStyle = '#fff'; c.lineWidth = (big ? 8.5 : 6.4 * q) / k; c.stroke(P); c.strokeStyle = col; c.lineWidth = (big ? 5.5 : 3.6 * q) / k; c.setLineDash(dash.map(v => v * q / k)); c.stroke(P); c.setLineDash([]); }
  c.globalAlpha = 1;
}
// Samples say so on the line itself, so nobody takes them for real ones.
function sampleMarks(c, d, P, k, L) { c.textAlign = 'center'; c.textBaseline = 'middle'; for (const l of L) if (l.sample) for (let i = 1; i < l.p.length; i++) { const a = P(...l.p[i - 1]), b = P(...l.p[i]), n = Math.hypot(b[0] - a[0], b[1] - a[1]); if (n < 120) continue; let r = Math.atan2(b[1] - a[1], b[0] - a[0]); if (Math.cos(r) < -.02) r += Math.PI; const m = Math.max(1, Math.floor(n / 260)); for (let j = 0; j < m; j++) { const t = (j + .5) / m; c.save(); c.setTransform(d, 0, 0, d, (a[0] + (b[0] - a[0]) * t) * d, (a[1] + (b[1] - a[1]) * t) * d); c.rotate(r); c.beginPath(); c.roundRect ? c.roundRect(-27, -8, 54, 16, 8) : c.rect(-27, -8, 54, 16); c.fillStyle = '#fff0c4'; c.fill(); c.strokeStyle = (l.color ?? '#435d70'); c.lineWidth = 1.3; c.stroke(); c.fillStyle = '#5e3d00'; c.font = '700 10px Figtree,sans-serif'; c.fillText('SAMPLE', 0, .5); c.restore(); } } }
// The map is drawn once onto a larger picture. While it moves, that picture moves, which keeps phones smooth.
const world = (c, d, w, h, x, y, k) => { const [a, b] = turn(x * k, y * k); c.setTransform(d * k * C, d * k * S, -d * k * S, d * k * C, (w / 2 - a) * d, (h / 2 - b) * d); };
function render() {
  render1(); if (!M.twin || !pure) { if (off2) { off2.width = off2.height = 0; off2 = null; } return; }
  // Before and after: the map as it was is drawn a second time.
  off2 ??= document.createElement('canvas'); const now = sets(), a = off, b = o, k = back, t = wait9; off = off2; o = off.getContext('2d'); use(pure); try { render1(); } finally { use(now); off = a; o = b; back = k; wait9 = t; }
}
function render1() {
  const sq = !over() && (rot || spin || lead) ? Math.hypot(W, H) * 1.12 : 0, w = sq || W * 1.5, h = sq || H * 1.5, d = Math.min(D, Math.sqrt(9e6 / (w * h)) || 1), k = view.k, hw = (Math.abs(C) * w + Math.abs(S) * h) / 2 / k, hh = (Math.abs(S) * w + Math.abs(C) * h) / 2 / k, L = view.x - hw, T = view.y - hh, R = view.x + hw, B = view.y + hh, on = over(), { x: vx0, y: vy0 } = view;
  const P = (x, y) => { const [a, b] = turn((x - vx0) * k, (y - vy0) * k); return [a + w / 2, b + h / 2]; };
  if (off.width !== Math.ceil(w * d) || off.height !== Math.ceil(h * d)) { off.width = Math.ceil(w * d); off.height = Math.ceil(h * d); }
  layer = { x: view.x, y: view.y, k, w, h, d, a: angle() }; o.setTransform(1, 0, 0, 1, 0, 0); if (on) o.clearRect(0, 0, off.width, off.height); else { o.fillStyle = tinted() ? LAND.sea : '#fff'; o.fillRect(0, 0, off.width, off.height); }
  world(o, d, w, h, view.x, view.y, k); const vis = s => s.x1 > L && s.x0 < R && s.y1 > T && s.y0 < B;
  if (tinted()) shore(o, vis); o.lineJoin = 'round'; for (const s of M.shapes) if (vis(s)) { const c = M.fill(s, unitOf(s)); if (c) { o.fillStyle = o.strokeStyle = c; o.lineWidth = 1.1; if (on) o.globalAlpha = .5; o.fill(s.path); if (!on) o.stroke(s.path); o.globalAlpha = 1; } }
  strokes(o, k, vis); blue(o, k, vis); const V = M.units.filter(vis), a = Math.min(1, Math.max(0, (k - .85) / .5)), nm = !on || M.layer === 'both';
  const Q8 = nm && !M.preview ? seats(k) : null; if (!Q8) seat8 = null; if (a > 0 && nm) { o.globalAlpha = a; names(o, d, P, k, V.filter(u => !u.place), '#231f20'); o.globalAlpha = 1; }
  if (k > .3 && nm) names(o, d, P, k, V.filter(u => u.place && placeSize(u) * k > 8.5), '#231f20', true);
  if (k > .62 && nm) { o.globalAlpha = Math.min(1, (k - .62) / .25); roadNames(o, d, P, k, vis); o.globalAlpha = 1; }
  if (laidOM && tinted()) openNames(o, d, P, k, vis);
  if (hasExtra() && M.extraOn && nm) extras(o, d, P, k, vis);
  if (M.fade && !on) { world(o, d, w, h, view.x, view.y, k); o.fillStyle = '#ffffff9c'; for (const s of M.shapes) if (vis(s) && M.fade(s, unitOf(s))) o.fill(s.path); }
  if (M.nets.length) { world(o, d, w, h, view.x, view.y, k); net(o, k, M.nets); if (k > .45) sampleMarks(o, d, P, k, M.nets); }
  if (M.dots && k > .5) { o.setTransform(d, 0, 0, d, 0, 0); o.fillStyle = '#d98a00'; for (const u of V) if (u.h && !u.en && !u.dv && !u.as) { o.beginPath(); o.arc(...P(u.cx, u.cy), Math.min(3.2, 1.5 * k + 1), 0, 7); o.fill(); } }
  M.looks?.(L, T, R, B, k);
  if (Q8?.on.length) signsOn(o, d, P, Q8.on, vis);
  if (M.mark9) stamp(o, d, P, k, L, T, R, B);
  o.setTransform(1, 0, 0, 1, 0, 0); if (stale) { back = null; wait9 = performance.now() + 600; setTimeout(kick, 650); } stale = false; drawn = performance.now();
}
// The name of the app, very light, on what people see without signing in. It stays at its place on the map.
function stamp(c, d, P, k, L, T, R, B) { const n = 2 ** Math.round(Math.log2(330 / k)); c.fillStyle = '#26343f'; c.globalAlpha = .06; c.font = '700 21px Figtree,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = Math.floor(L / n); i <= R / n; i++) for (let j = Math.floor(T / n * 2); j <= B / n * 2; j++) { const [x, y] = P((i + (j & 1) / 2) * n, j * n / 2); c.setTransform(d, 0, 0, d, x * d, y * d); c.rotate(-.42); c.fillText('LaamuMaps', 0, 0); } c.globalAlpha = 1; }
// A small picture of the whole island lies behind it, so fast moves never show an empty edge.
// It takes a moment to draw, so that waits until the map itself is there.
let back = null, drawn = 0, wait9 = 0;
function behind() {
  const m = tinted() ? 420 : 40, x = lim.x0 - m, y = lim.y0 - m, w = lim.x1 - lim.x0 + 2 * m, h = lim.y1 - lim.y0 + 2 * m, k = Math.min(2600 / w, 2600 / h), c = document.createElement('canvas'), b = c.getContext('2d'); c.width = w * k; c.height = h * k;
  const on = over(); if (!on) { b.fillStyle = tinted() ? LAND.sea : '#fff'; b.fillRect(0, 0, c.width, c.height); } b.setTransform(k, 0, 0, k, -x * k, -y * k); if (tinted()) shore(b); if (on) b.globalAlpha = .5; for (const s of M.shapes) { const f = M.fill(s, unitOf(s)); if (f) { b.fillStyle = f; b.fill(s.path); } } b.globalAlpha = 1; strokes(b, k); if (M.nets.length) net(b, k, M.nets); back = { c, x, y, w, h };
}
const moving = () => pts.size > 0 || fly || zoom || Math.hypot(vx, vy) > .004;
function paint(busy) {
  const r = view.k / layer.k, on = over(), [ox, oy] = turn((layer.x - view.x) * view.k, (layer.y - view.y) * view.k), da = near(angle() - layer.a), c = Math.cos(da), s = Math.sin(da), cover = [[-W, -H], [W, -H], [W, H], [-W, H]].every(([x, y]) => { x = x / 2 - ox; y = y / 2 - oy; return Math.abs(c * x + s * y) <= layer.w * r / 2 && Math.abs(c * y - s * x) <= layer.h * r / 2; }), exact = r === 1 && Math.abs(da) < 1e-4 && cover && Math.abs(ox) < W * .2 && Math.abs(oy) < H * .2;
  if (stale || (busy ? (!cover || r > 2 || Math.abs(da) > .5) && performance.now() - drawn > (back ? 220 : 0) : !exact)) { render(); return paint2(1, 0, 0, true, on, 0); }
  paint2(r, ox, oy, cover, on, da);
}
function paint2(q, ox, oy, cover, on, da) {
  if (!back && (!cover || performance.now() > wait9)) behind(); const w = layer.w * q, h = layer.h * q, x = W / 2 - w / 2 + ox, y = H / 2 - h / 2 + oy, at0 = () => world(g, D, W, H, view.x, view.y, view.k); g.setTransform(1, 0, 0, 1, 0, 0); if (on) g.clearRect(0, 0, cv.width, cv.height); else { g.fillStyle = tinted() ? LAND.sea : '#fff'; g.fillRect(0, 0, cv.width, cv.height); }
  if (!cover) { g.save(); if (on) { g.beginPath(); g.rect(0, 0, cv.width, cv.height); g.rect(x * D, y * D, w * D, h * D); g.clip('evenodd'); } at0(); g.drawImage(back.c, back.x, back.y, back.w, back.h); g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); }
  if (da) { const c = Math.cos(da), s = Math.sin(da); g.setTransform(c, s, -s, c, (W / 2 + ox) * D, (H / 2 + oy) * D); g.drawImage(off, -w * D / 2, -h * D / 2, w * D, h * D); g.setTransform(1, 0, 0, 1, 0, 0); } else g.drawImage(off, x * D, y * D, w * D, h * D);
  if (M.twin && off2) { g.save(); g.beginPath(); g.rect(0, 0, M.twin.x * D, H * D); g.clip(); if (da) { const c = Math.cos(da), s = Math.sin(da); g.setTransform(c, s, -s, c, (W / 2 + ox) * D, (H / 2 + oy) * D); g.drawImage(off2, -w * D / 2, -h * D / 2, w * D, h * D); } else g.drawImage(off2, x * D, y * D, w * D, h * D); g.restore(); }
  const at = M.sel ?? M.front, Z0 = at && find(at), Z = Z0?.loose ? null : Z0, mark = (list, col, a, line) => {
    at0(); g.save(); const P = new Path2D(); for (const s of list) P.addPath(s.path); g.lineJoin = 'round';
    if (on) { g.globalAlpha = a * .45; g.fillStyle = col; g.fill(P); g.globalAlpha = a; g.strokeStyle = '#fff'; g.lineWidth = 7 / view.k; g.stroke(P); g.strokeStyle = line ?? col; g.lineWidth = 3.4 / view.k; g.stroke(P); }
    else { g.globalAlpha = a; g.fillStyle = g.strokeStyle = col; g.lineWidth = 1.1; g.fill(P); g.stroke(P); g.globalAlpha = 1; const E = new Path2D(); for (const s of list) E.rect(s.x0 - 1.5, s.y0 - 1.5, s.x1 - s.x0 + 3, s.y1 - s.y0 + 3); g.clip(E); const e = box({}, list.flatMap(s => [[s.x0 - 9, s.y0 - 9], [s.x1 + 9, s.y1 + 9]])); strokes(g, view.k, l => l.x1 > e.x0 && l.x0 < e.x1 && l.y1 > e.y0 && l.y0 < e.y1); } g.restore();
  };
  if (Z) { mark(partsOf(Z), '#435d70', M.sel ? selA : 1); if (view.k > .85 && !Z.house?.alone) { g.globalAlpha = M.sel ? selA : 1; names(g, D, toScreen, view.k, [Z.house ?? Z], '#fff', true); g.globalAlpha = 1; } if (!M.preview && M.layer !== 'google') signsOf(Z, M.sel ? selA : 1); }
  if (M.picks?.size) { const L = [...M.picks].map(i => M.byId.get(i)).filter(Boolean); mark(L, '#a9c3d4', 1, '#435d70'); if (view.k > .85) names(g, D, toScreen, view.k, [...new Set(L.map(unitOf))], '#17212a', true); }
  if (M.nets.length && (Z || M.picks?.size)) { at0(); net(g, view.k, M.nets); }
  if (M.line) { at0(); net(g, view.k, [M.line], true); if (M.line.sample) sampleMarks(g, D, toScreen, view.k, [M.line]); }
  if (M.way) { at0(); road(g, view.k, M.way); }
  isleNames(g); if (M.signs) { g.setTransform(D, 0, 0, D, 0, 0); M.signs(g); }
  if (M.under) { g.setTransform(D, 0, 0, D, 0, 0); M.under(g); }
  if (M.me) { const [x, y] = toScreen(M.me.x, M.me.y), r = M.me.r * view.k; g.setTransform(D, 0, 0, D, 0, 0); if (r > 13) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#0b6fd620'; g.fill(); g.lineWidth = 1.3; g.strokeStyle = '#0b6fd670'; g.stroke(); } if (M.head != null) { const a = M.head + angle() - Math.PI / 2, q = g.createRadialGradient(x, y, 8, x, y, 62); q.addColorStop(0, '#0b6fd6c8'); q.addColorStop(1, '#0b6fd600'); g.beginPath(); g.moveTo(x, y); g.arc(x, y, 62, a - .42, a + .42); g.fillStyle = q; g.fill(); } g.beginPath(); g.arc(x, y, 11.5, 0, 7); g.fillStyle = '#fff'; g.shadowColor = '#0006'; g.shadowBlur = 8 * D; g.shadowOffsetY = 2 * D; g.fill(); g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetY = 0; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fillStyle = '#0b6fd6'; g.fill(); }
  if (M.paintOver) { g.setTransform(D, 0, 0, D, 0, 0); M.paintOver(g); }
  M.painted?.();
}

// The way to a house: a blue line along the roads, with a pin at its end.
function road(c, k, w) {
  const P = w.p, e = P.at(-1); if (P.length > 1) { w.path ??= bend(P); c.lineJoin = c.lineCap = 'round'; const b = Math.min(11, Math.max(6, 5 * k)); c.strokeStyle = '#fff'; c.lineWidth = (b + 4) / k; c.stroke(w.path); c.strokeStyle = '#0b6fd6'; c.lineWidth = b / k; c.stroke(w.path); }
  c.setTransform(D, 0, 0, D, 0, 0); if (w.from) { const [x, y] = toScreen(...P[0]); c.beginPath(); c.arc(x, y, 9, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#435d70'; c.stroke(); }
  const [x, y] = toScreen(...e); c.save(); c.translate(x, y); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-4, -9, -14, -14, -14, -25); c.arc(0, -25, 14, Math.PI, 0); c.bezierCurveTo(14, -14, 4, -9, 0, 0); c.fillStyle = '#c8321f'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.stroke(); c.beginPath(); c.arc(0, -25, 5, 0, 7); c.fillStyle = '#fff'; c.fill(); c.restore();
}
const bend = P => { const o = new Path2D(); o.moveTo(...P[0]); for (let i = 1; i < P.length - 1; i++) { const cut = q => { const u = q[0] - P[i][0], v = q[1] - P[i][1], l = Math.hypot(u, v) || 1, t = Math.min(10, l / 2) / l; return [P[i][0] + u * t, P[i][1] + v * t]; }; o.lineTo(...cut(P[i - 1])); o.quadraticCurveTo(...P[i], ...cut(P[i + 1])); } o.lineTo(...P.at(-1)); return o; };

/* ---------- movement ---------- */
let vx = 0, vy = 0, zoom = null, fly = null;
// The smallest zoom shows all islands in the free space, and no more.
const fitK = (e = lim) => { const w = e.x1 - e.x0, h = e.y1 - e.y0, a = Math.abs(C) * w + Math.abs(S) * h, b = Math.abs(S) * w + Math.abs(C) * h; return Math.max(.0015, Math.min(Math.max(150, W - pad.l - pad.r - 28) / a, Math.max(150, H - (W < 900 ? 130 : pad.t + 24) - pad.b) / b)); };
const centreAt = (k, e = lim) => { const [a, b] = unturn((pad.l - pad.r) / 2 / k, (pad.t - pad.b) / 2 / k); return [e.cx - a, e.cy - b]; };
const top = () => over() ? Math.min(9, Math.hypot(M.place.a, M.place.b) * 2 ** M.maxZoom) : 9, clampK = k => M.free ? Math.min(top(), Math.max(Math.min(.02, fitK()), k)) : Math.min(top(), Math.max(fitK(), k));
const at = (k, cx, cy) => { const p = toMap(cx, cy); view.k = k; const q = toMap(cx, cy); view.x += p[0] - q[0]; view.y += p[1] - q[1]; };
// The dot slides to its new place, so the map under it moves smoothly.
export function setMe(o) { const m = M.me; if (!o) M.me = null; else if (m && Math.hypot(o.x - m.x, o.y - m.y) < 120 && !calm.matches) m.to = o; else M.me = { ...o }; kick(); }
const slide = dt => { const m = M.me, o = m?.to; if (!o) return false; const e = 1 - Math.exp(-dt / 280); for (const k of ['x', 'y', 'r']) m[k] += (o[k] - m[k]) * e; if (Math.hypot(o.x - m.x, o.y - m.y) * view.k < .3 && Math.abs(o.r - m.r) * view.k < .5) { Object.assign(m, o); m.to = null; } return true; };
// Where the dot stays while the map comes along: low on the screen when what is ahead is above it.
const seat = () => { const t = 110; return [W / 2 + (pad.l - pad.r) / 2, t + (H - pad.b - t) * (lead.to !== null && !over() ? .72 : .5)]; };
function come(dt) {
  // An open house card holds the map still.
  if (!M.me || M.still?.()) return false; let more = false; const e = calm.matches ? 1 : 1 - Math.exp(-dt / 240);
  if (lead.to !== null && !over()) { const d = near(lead.to - rot); if (Math.abs(d) > .045) lead.on = true; if (lead.on) { if (Math.abs(d) < .006) { rot = near(lead.to); lead.on = false; } else rot = near(rot + d * e); aim(); more = true; } }
  const z = Math.log(clampK(lead.k) / view.k); if (Math.abs(z) > .002) { view.k *= Math.exp(z * e); more = true; }
  const [ax, ay] = seat(), [x, y] = toScreen(M.me.x, M.me.y), u = ax - x, v = ay - y, far = Math.hypot(u, v); // Walking straight, the map only comes along after a few steps, so small GPS jumps do not shake it.
  if (lead.to === null && !lead.go && far < 26) return more; lead.go = far > .6; if (far > .4) { shift(u * e, v * e); more = true; } return more;
}
// While someone drives, everything on the screen moves without a pause. A phone that draws all the time has no time left for a finger on a button.
// So then the map is drawn about 20 times a second, a little less sharp, and the bars over it are not see-through (body.led).
const EASY = 45; export const easy = on => { M.easy = on; light(); kick(); };
function tick(t) {
  if ((lead || M.easy) && !pts.size && t - last < EASY && t >= last) return void requestAnimationFrame(tick);
  queued = false; const dt = Math.min(50, t - last || 16); last = t; let more = false;
  if (fly) { const p = Math.min(1, (fly.t += dt) / fly.d), q = p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2, a = fly.a, b = fly.b; view.x = a.x + (b.x - a.x) * q; view.y = a.y + (b.y - a.y) * q; view.k = Math.exp(Math.log(a.k) + (Math.log(b.k) - Math.log(a.k)) * q - fly.dip * Math.sin(Math.PI * q)); if (p === 1) { Object.assign(view, b); const f = fly.end; fly = null; f?.(); } more = true; }
  if (zoom) { const e = calm.matches ? 1 : 1 - Math.exp(-dt / 85), n = view.k * (zoom.k / view.k) ** e; at(Math.abs(Math.log(zoom.k / n)) < .002 ? zoom.k : n, zoom.x, zoom.y); if (view.k === zoom.k) zoom = null; more = true; }
  if (!pts.size && (vx || vy)) { shift(vx * dt, vy * dt); const f = Math.exp(-dt / 330); vx *= f; vy *= f; if (Math.hypot(vx, vy) < .012) vx = vy = 0; more = true; }
  if (spin) { const d = near(spin.to - rot); if (Math.abs(d) < .004 || calm.matches) { rot = spin.to; spin = null; } else rot = near(rot + d * (1 - Math.exp(-dt / 110))); aim(); more = true; }
  if (slide(dt)) more = true; if (lead && come(dt)) more = true;
  // Past the edge the map eases back.
  if (!pts.size && !fly && !M.free && !lead) {
    const lo = fitK(); if (!zoom && view.k < lo * .998) { zoom = { k: lo, x: W / 2 + (pad.l - pad.r) / 2, y: H / 2 + (pad.t - pad.b) / 2 }; more = true; }
    const z = Math.min(1, Math.max(0, (view.k / lo - 1) / 1.5)), m = centreAt(view.k);
    for (const [c, mid, a, b] of [['x', m[0], lim.x0, lim.x1], ['y', m[1], lim.y0, lim.y1]]) { const to = Math.min(mid + (b - mid) * z, Math.max(mid + (a - mid) * z, view[c])), d = to - view[c]; if (d) { view[c] = Math.abs(d) * view.k < .5 || calm.matches ? to : view[c] + d * (1 - Math.exp(-dt / 110)); vx *= .8; vy *= .8; more = true; } }
  }
  if (M.sel ? selA < 1 : selA > 0) { selA = M.sel ? Math.min(1, calm.matches ? 1 : selA + dt / 180) : 0; more = true; }
  paint(more || pts.size > 0); if (more) kick();
}
// Someone draws outside of everything that is there: the map can be moved that far too.
export const wider = P => { for (const [x, y] of P) { lim.x0 = Math.min(lim.x0, x); lim.x1 = Math.max(lim.x1, x); lim.y0 = Math.min(lim.y0, y); lim.y1 = Math.max(lim.y1, y); } };
export const select = id => { if (M.sel !== id) { M.sel = id; selA = 0; kick(); } };
export const stop = () => { vx = vy = 0; zoom = fly = null; };
export function zoomBy(f, x = M.focus?.[0] ?? W / 2, y = M.focus?.[1] ?? H / 2) { if (led()) { lead.k = clampK(lead.k * f); return kick(); } fly = null; vx = vy = 0; zoom = { k: clampK((zoom?.k ?? view.k) * f), x, y }; kick(); }
export function flyTo(b, end) {
  if (!M.still?.()) endLead(); stop(); b.k = clampK(b.k); if (calm.matches) { Object.assign(view, b); kick(); end?.(); return; }
  const far = Math.hypot(b.x - view.x, b.y - view.y) * Math.min(b.k, view.k) / Math.max(W, H), z = Math.abs(Math.log(b.k / view.k)); if (far < .01 && z < .02) { Object.assign(view, b); kick(); end?.(); return; }
  fly = { a: { ...view }, b, t: 0, d: Math.min(1700, 380 + far * 190 + z * 160), dip: far > .8 ? Math.min(1.5, Math.log(1 + far) * .55) : 0, end }; kick();
}
export const pad = { l: 0, r: 0, t: 0, b: 0 }; // room taken by the cards on the screen
export function show(u, { min = 1.7, max = 3 } = {}) {
  if (u.loose) return;
  const w = W - pad.l - pad.r, h = H - pad.t - pad.b, a = u.x1 - u.x0, b = u.y1 - u.y0, turned = u.i && M.islands.length > 1 && !over() && !lead && u.i !== M.where() && layOf(u.i) !== rot, go = () => {
    const fit = Math.min(w * .72 / (Math.abs(C) * a + Math.abs(S) * b || 1), h * .72 / (Math.abs(S) * a + Math.abs(C) * b || 1)), k = clampK(Math.min(fit, Math.max(min, Math.min(max, view.k)))), [x, y] = unturn((pad.l - pad.r) / 2 / k, (pad.t - pad.b) / 2 / k);
    flyTo({ k, x: u.cx - x, y: u.cy - y }); };
  // A house on another island: the map turns the way that island rests.
  if (turned) { lay = layOf(u.i); turnedTo(lay, go); turnTo(lay); } else go();
}
let homed = null; export const atFit = () => !M.free && rot === lay && !lead && !!homed && Math.abs(view.k / homed.k - 1) < .02 && Math.hypot(view.x - homed.x, view.y - homed.y) * view.k < 30;
export const boxOf = P => box({}, P);
// The map opens close enough to read the names, in the middle of the houses that have a name.
export const NEAR = 1.7; let opened = null;
export const atStart = () => !!opened && rot === lay && !lead && !M.sel && ['k', 'x', 'y'].every(i => view[i] === opened[i]);
export function start() {
  const is = M.islands.find(i => i.id === M.first && i.n)?.id ?? 1, on = u => M.preview || u.i === is, N = M.units.filter(u => on(u) && u.h && (u.en || u.dv)), L = N.length > 30 ? N : M.shapes.filter(on), mid = i => L.map(u => u[i]).sort((a, b) => a - b)[L.length >> 1]; if (!L.length) return; lay = rot = layOf(is); aim(); const [ox, oy] = unturn((pad.l - pad.r) / 2 / NEAR, (pad.t - pad.b) / 2 / NEAR);
  Object.assign(view, { k: NEAR, x: mid('cx') - ox, y: mid('cy') - oy }); opened = { ...view }; kick();
}
// Shows a whole island, or all of them with 0. It always rests straight, so its size is taken with that turn.
export function home(id = homed && atFit() ? homed.id : M.where() || M.last || 1) {
  const e = M.islands.find(i => i.id === id)?.box ?? lim, to = layOf(id), b = turnedTo(to, () => { const k = fitK(e), [x, y] = centreAt(k, e); return { k, x, y }; }); if (id) M.last = id; homed = { ...b, id }; const turns = near(rot - to) !== 0 || spin || lead; endLead(); lay = to; if (over()) rot = lay; if (!turns || over()) return flyTo(b);
  stop(); const far = Math.hypot(b.x - view.x, b.y - view.y) * Math.min(b.k, view.k) / Math.max(W, H); fly = { a: { ...view }, b, t: 0, d: Math.min(1500, 700 + far * 150), dip: 0 }; turnTo(lay);
}
// The button: first the island, then all of them, then the island again.
export const homeNext = () => home(M.islands.filter(i => i.n || i.c).length > 1 && homed?.id && atFit() ? 0 : M.where() || M.last || 1);
// The island in the middle of the screen. 0: so far away that all are seen.
let whereAt = '', whereIs = 1; M.where = () => {
  if (M.islands.length < 2) return 1; const [x, y] = toMap((W + pad.l - pad.r) / 2, (H + pad.t - pad.b) / 2), k = `${Math.round(x / 20)} ${Math.round(y / 20)} ${view.k < fitK() * 1.3} ${M.rev}`; if (k === whereAt) return whereIs; whereAt = k; if (view.k < fitK() * 1.3) return whereIs = 0;
  let b = 1, d = 1e12; for (const i of M.islands) { const e = i.c ? within(i.c, x, y) ? 0 : Math.min(...i.c.map(p => Math.hypot(p[0] - x, p[1] - y))) : i.box ? Math.hypot(Math.max(i.box.x0 - x, 0, x - i.box.x1), Math.max(i.box.y0 - y, 0, y - i.box.y1)) : 1e12; if (e < d) { d = e; b = i.id; } } M.last = b; return whereIs = b;
};
// From far away the islands have their names, but not the one that is on the screen already.
const labels = []; function isleNames(c) {
  labels.length = 0; if (M.islands.length < 2 || M.preview || view.k > .4) return; const now = M.where(); c.setTransform(D, 0, 0, D, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.direction = 'ltr'; c.font = `700 ${15 * M.z}px Figtree,sans-serif`;
  const L = [], l = 19 * M.z; for (const i of M.islands) { if (i.id === now || !i.c && !i.box) continue; const e = i.mid ??= i.c ? middle(i.c) : [i.box.cx, i.box.cy], [x, y] = toScreen(...e); if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue; const w = c.measureText(i.name).width / 2 + 10; L.push({ i, w, y, x: Math.max(pad.l + w, Math.min(W - w, x)) }); }
  // Islands that are close together: their names go apart, up and down, in the order in which the islands lie.
  L.sort((a, b) => a.y - b.y); for (let k = 0; k < 60; k++) { let any = false; for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const A = L[a], Z = L[b], d = l - (Z.y - A.y); if (d < .5 || Math.abs(A.x - Z.x) > A.w + Z.w - 14) continue; A.y -= d / 2; Z.y += d / 2; any = true; } if (!any) break; }
  for (const { i, w, x, y } of L) { c.strokeStyle = '#ffffffe0'; c.lineWidth = 5; c.strokeText(i.name, x, y); c.fillStyle = '#2f4858'; c.fillText(i.name, x, y); labels.push([i.id, x, y, w]); }
}
export const isleAt = (x, y) => labels.filter(l => Math.abs(x - l[1]) < l[3] && Math.abs(y - l[2]) < 20).sort((a, b) => Math.abs(y - a[2]) - Math.abs(y - b[2]))[0]?.[0] ?? null;

/* ---------- touch and mouse ---------- */
const pts = new Map(); let holdT = null, held = null, twist = 0, twisting = false, moved = 0, trail = [], tapT = null, tapAt = null;
cv.addEventListener('pointerdown', e => { if (e.button) return; const gliding = moving(); try { cv.setPointerCapture(e.pointerId); } catch {} stop(); if (!pts.size) moved = gliding && Math.hypot(vx, vy) > .1 ? 9 : 0; pts.set(e.pointerId, [e.clientX, e.clientY]); spin = null; twist = 0; twisting = false; trail = []; clearTimeout(holdT); if (pts.size === 1) { const p = [e.clientX, e.clientY]; held = M.grab?.(...p) ?? null; if (!held && e.pointerType !== 'mouse' && M.hold) holdT = setTimeout(() => { if (pts.size === 1 && moved < 9 && M.hold(hit(...p), p)) { moved = 99; try { navigator.vibrate?.(15); } catch {} } }, 480); } else held = null; document.activeElement?.blur?.(); M.down?.(); });
cv.addEventListener('pointermove', e => {
  const a = pts.get(e.pointerId); if (!a) return; const n = [e.clientX, e.clientY], b = [...pts].find(([i]) => i !== e.pointerId)?.[1]; let dx = n[0] - a[0], dy = n[1] - a[1]; moved += Math.hypot(dx, dy); if (moved >= 9) clearTimeout(holdT);
  if (held && !b) { pts.set(e.pointerId, n); held.move(n, dx, dy); return kick(); }
  if (b && M.pinch) { const A = Math.atan2(a[1] - b[1], a[0] - b[0]), B = Math.atan2(n[1] - b[1], n[0] - b[0]), l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; pts.set(e.pointerId, n); M.pinch(Math.hypot(n[0] - b[0], n[1] - b[1]) / l, B - A, b); return kick(); }
  if (b) {
    const f = led() ? seat() : [M.focus?.[0] ?? (n[0] + b[0]) / 2, M.focus?.[1] ?? (n[1] + b[1]) / 2], t = near(Math.atan2(n[1] - b[1], n[0] - b[0]) - Math.atan2(a[1] - b[1], a[0] - b[0]));
    // Zooming always turns the fingers a little. Only a clear turn counts.
    if (canTurn()) { twist += t; if (!twisting && Math.abs(twist) > .21) { twisting = true; endLead(); } else if (twisting) turnAt(t, ...f); }
    if (led()) { const d = p => Math.hypot(p[0] - b[0], p[1] - b[1]); lead.k = clampK(view.k * d(n) / (d(a) || 1)); at(lead.k, ...f); moved += 9; trail = []; pts.set(e.pointerId, n); return kick(); }
    const d = p => Math.hypot(p[0] - b[0], p[1] - b[1]); shift(dx / 2, dy / 2); at(clampK(view.k * d(n) / (d(a) || 1)), ...f); moved += 9; trail = []; }
  else if (e.shiftKey && e.pointerType === 'mouse' && canTurn()) { endLead(); const [x, y] = M.focus ?? [W / 2, H / 2]; turnAt(near(Math.atan2(n[1] - y, n[0] - x) - Math.atan2(a[1] - y, a[0] - x)), x, y); moved += 9; trail = []; }
  else if (lead && moved < 9) return void pts.set(e.pointerId, n);
  else { endLead(); if (view.x < lim.x0 || view.x > lim.x1) dx *= .4; if (view.y < lim.y0 || view.y > lim.y1) dy *= .4; shift(dx, dy); trail.push([e.timeStamp, n[0], n[1]]); if (trail.length > 8) trail.shift(); }
  pts.set(e.pointerId, n); kick();
});
export const hit = (cx, cy) => { const [x, y] = toMap(cx, cy); let best = null; for (const s of M.shapes) if (x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1 && (!best || s.area < best.area) && inside(s.p, x, y)) best = s; return best; };
const inside = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
cv.addEventListener('pointerup', e => {
  clearTimeout(holdT); if (!pts.delete(e.pointerId) || pts.size) return; if (held) { const q = held; held = null; q.end?.(moved < 9, [e.clientX, e.clientY]); return kick(); }
  if (rot !== lay && Math.abs(near(rot - lay)) < .13 && !lead) straight();
  if (moved < 9) {
    const p = [e.clientX, e.clientY]; if (tapT && Math.hypot(p[0] - tapAt[0], p[1] - tapAt[1]) < 34) { clearTimeout(tapT); tapT = null; zoomBy(2.3, ...p); return; }
    tapAt = p; tapT = setTimeout(() => { tapT = null; M.tap?.(hit(...p), p); }, 210); return;
  }
  const now = e.timeStamp, T = trail.filter(q => now - q[0] < 110); if (T.length > 1 && !calm.matches) { const a = T[0], b = T.at(-1), d = Math.max(12, now - a[0]); vx = Math.max(-4, Math.min(4, (b[1] - a[1]) / d)); vy = Math.max(-4, Math.min(4, (b[2] - a[2]) / d)); if (Math.hypot(vx, vy) < .08) vx = vy = 0; } kick();
});
const letGo = p => { const q = held; held = null; if (q) q.end?.(false, p); };
cv.addEventListener('pointercancel', e => { clearTimeout(holdT); const p = pts.get(e.pointerId); pts.delete(e.pointerId); letGo(p ?? [e.clientX, e.clientY]); kick(); });
// A finger that is still counted but no longer there would turn every tap into nothing and every drag into a zoom.
lifted(() => { if (!pts.size) return; const p = [...pts.values()][0]; clearTimeout(holdT); pts.clear(); trail = []; letGo(p); kick(); });
cv.addEventListener('contextmenu', e => { e.preventDefault(); if (e.pointerType !== 'touch') M.hold?.(hit(e.clientX, e.clientY), [e.clientX, e.clientY]); });
// The nearest visible line within reach of a finger.
export function lineAt(cx, cy, reach = 13) { let best = null, bd = reach; for (const l of M.nets) for (let i = 1; i < l.p.length; i++) { const a = toScreen(...l.p[i - 1]), b = toScreen(...l.p[i]), u = b[0] - a[0], v = b[1] - a[1], q = u * u + v * v, t = q ? Math.max(0, Math.min(1, ((cx - a[0]) * u + (cy - a[1]) * v) / q)) : 0, d = Math.hypot(a[0] + u * t - cx, a[1] + v * t - cy); if (d < bd) { bd = d; best = l; } } return best; }
cv.addEventListener('wheel', e => { e.preventDefault(); if (M.wheel?.(e)) return kick(); if (e.ctrlKey && !led()) { stop(); at(clampK(view.k * Math.exp(-e.deltaY * .012)), e.clientX, e.clientY); kick(); } else zoomBy(Math.exp(-Math.max(-180, Math.min(180, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * .0032), e.clientX, e.clientY); }, { passive: false });
cv.addEventListener('keydown', e => { const s = 90 / view.k, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (d) { e.preventDefault(); flyTo({ x: view.x + unturn(...d)[0], y: view.y + unturn(...d)[1], k: view.k }); } else if (e.key === '+' || e.key === '=') zoomBy(1.5); else if (e.key === '-') zoomBy(1 / 1.5); });

/* ---------- a whole block ---------- */
const gap = (a, b, max) => { for (const [P, Q] of [[a.p, b.p], [b.p, a.p]]) for (const [x, y] of P) { if (x < Math.min(b.x0, a.x0) - max) continue; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [x1, y1] = Q[j], [x2, y2] = Q[i], dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x - x1 - t * dx, y - y1 - t * dy) < max) return true; } } return false; };
export function blockOf(ids) {
  const out = new Set(ids), todo = ids.map(i => M.byId.get(i)); while (todo.length) { const a = todo.pop(); for (const b of M.shapes) if (!out.has(b.id) && b.x0 < a.x1 + 3 && b.x1 > a.x0 - 3 && b.y0 < a.y1 + 3 && b.y1 > a.y0 - 3 && (gap(a, b, 2.4) || inside(a.p, ...b.p[0]) || inside(b.p, ...a.p[0]))) { out.add(b.id); todo.push(b); } if (out.size > 400) break; } return out;
}
resize();
