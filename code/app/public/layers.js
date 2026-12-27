// What lies under and over the drawing: Google Maps behind it, underground lines on it.
import { $, h, put, icon, api, toast, store, form, input, select, row, tag, btn, ask, clean, safe, page, closePage, mayLeave, num, card, item } from './ui.js';
import { M, setLayer, view, pad, kick, redraw, toScreen, toMap, NET, lineAt, show, boxOf, stop, zoomBy, endLead, turnTo } from './map.js';
import { okPlace, toWorld, fromWorld, toLl, llToWorld, metresPerUnit, lengthOf, fit } from './geo.js';
export const G = { lines: [], samples: [], unit: null, google: false, place: null, strength: 35, on: new Set(), app: null, busy: null, off: new Set(), away: false, ok: k => !!G.app?.me() || !G.off.has(k) };
export const KIND = { electricity: ['Electricity', 'bolt'], fiber: ['Fiber', 'fiber'], water: ['Water', 'drop'], sewerage: ['Sewerage', 'sewer'] };
const LONG = { electricity: 'Electricity cable', fiber: 'Fiber cable', water: 'Water pipe', sewerage: 'Sewerage pipe' }, can = r => G.app.can(r);
export const metres = u => { if (!u) return null; const m = u; return m >= 1000 ? `${num(Math.round(m / 10) / 100)} km` : `${num(Math.round(m))} m`; };

export function setLines(m) {
  G.lines = m.lines ?? []; G.samples = m.samples ?? []; G.unit = m.unit ?? null; G.google = !!m.google; G.place = okPlace(m.place) ? m.place : null; G.closed = m.closed ?? []; G.strength = m.strength ?? 35;
  if (G.first !== false) { G.first = false; try { G.on = new Set(JSON.parse(store.get('nets') ?? '[]').filter(k => KIND[k])); } catch {} }
  nets(); const want = store.get('layer') ?? 'my'; if (!G.busy) pickLayer(ready() && ['my', 'google', 'both'].includes(want) ? want : 'my', true); menuBtn();
}
const ready = () => G.google && !!G.place && !G.app.offline();
const all = () => [...G.lines, ...G.samples], kinds = () => Object.keys(KIND).filter(k => all().some(l => l.k === k));
function nets() { M.nets = !G.ok('layers') ? [] : all().filter(l => G.on.has(l.k)); if (M.line && !M.nets.includes(M.line)) M.line = null; banner(); redraw(); }
function banner() {
  let e = $('ban'); const S = [...new Set(M.nets.filter(l => l.sample).map(l => l.k))], real = M.nets.some(l => !l.sample); document.body.classList.toggle('smp', S.length > 0);
  if (!S.length) return e?.remove(); if (!e) { e = h('', { id: 'ban', role: 'status' }); document.body.append(e); }
  put(e, icon('warn', 18), h('span', {}, h('b', {}, real ? `${S.map(k => KIND[k][0]).join(', ')}: samples, not real` : 'Sample lines, not real'), 'Do not use them for digging'));
}

/* ---------- the layer menu ---------- */
export const hasMenu = () => G.ok('layers') && (ready() || kinds().length > 0 || can('lines') && !G.app.offline() || G.google && can('map'));
export const menuBtn = () => { const b = $('layb'); if (b) { b.hidden = !hasMenu(); b.classList.toggle('on', M.layer !== 'my' || M.nets.length > 0); } };
export const closeMenu = () => { if ($('lay')) { $('lay').remove(); $('layb')?.setAttribute('aria-expanded', 'false'); } };
export function menu() {
  if ($('lay')) return closeMenu(); const e = h('', { id: 'lay', role: 'group', 'aria-label': 'Map layers', onkeydown: k => { if (k.key === 'Escape') { k.preventDefault(); closeMenu(); $('layb')?.focus(); } } }); document.body.append(e); $('layb')?.setAttribute('aria-expanded', 'true');
  const draw = () => { const K = kinds(); put(e, ready() && [['my', 'My map', 'map'], ['google', 'Google', 'globe'], ['both', 'Both', 'layers']].map(([k, t, ic]) => h('button.r' + (M.layer === k ? '.on' : ''), { type: 'button', 'aria-pressed': String(M.layer === k), onclick: () => { pickLayer(k); draw(); } }, icon(ic, 19), t)),
    G.google && !G.place && can('map') && !G.app.offline() && h('button.r', { type: 'button', onclick: () => { closeMenu(); matchPage(); } }, icon('globe', 19), 'Match with Google'),
    K.length > 0 && [ready() && h('small.hh', {}, 'Underground'), K.map(k => h('button.r', { type: 'button', role: 'switch', 'aria-checked': String(G.on.has(k)), onclick: () => { G.on.has(k) ? G.on.delete(k) : G.on.add(k); store.set('nets', JSON.stringify([...G.on])); nets(); draw(); menuBtn(); } }, h('span', { style: `color:${NET[k][0]};display:flex` }, icon(KIND[k][1], 19)), KIND[k][0], !G.lines.some(l => l.k === k) && h('em.smpt', {}, 'Sample'), h('span.tg' + (G.on.has(k) ? '.on' : ''))))],
    can('lines') && !G.app.offline() && h('button.r', { type: 'button', onclick: () => { closeMenu(); drawLine(); } }, icon('plus', 19), 'Add a line')); }; draw(); e.querySelector('button')?.focus({ preventScroll: true });
}

/* ---------- Google Maps behind the drawing ---------- */
let frame = null, live = false, late = null, lastRect = '';
addEventListener('message', e => {
  if (e.origin !== location.origin || !frame || e.source !== frame.contentWindow || !e.data?.fm) return; const { fm, v } = e.data;
  if (fm === 'ready') { live = true; clearTimeout(late); frame.classList.add('live'); lastRect = ''; sync(); kick(); } if (fm === 'max') M.maxZoom = Math.min(21, Math.max(16, v)); if (fm === 'refused' || fm === 'failed') lost(fm === 'refused' ? 'Google did not accept the key. Check it in Settings.' : 'Google Maps could not be opened.');
});
const lost = t => { drop(); toast(t); if (G.busy === 'match') endMatch(); if (M.layer !== 'my') { setLayer('my', G.place); menuBtn(); } };
const drop = () => { clearTimeout(late); frame?.remove(); frame = null; live = false; };
function open() { if (frame) return; frame = h('iframe', { id: 'gm', src: '/api/gmap', title: 'Google Maps', tabIndex: -1 }); frame.setAttribute('aria-hidden', 'true'); $('map').before(frame); lastRect = ''; late = setTimeout(() => { if (!live) lost('Google Maps did not answer. Check the internet.'); }, 20000); }
export function pickLayer(k, quiet) { if (k !== 'my' && !ready() && G.busy !== 'match') k = 'my'; if (!quiet) store.set('layer', k); if (k !== 'my') open(); setLayer(k, G.busy === 'match' ? M.place : G.place); if (frame) { frame.style.display = k === 'my' ? 'none' : ''; } strength(); if (k === 'my' && frame && !quiet) setTimeout(() => { if (M.layer === 'my') drop(); }, 60000); menuBtn(); }
const strength = v => { if (frame) frame.style.opacity = M.layer === 'both' && G.busy !== 'match' ? (v ?? G.strength) / 100 : 1; };
// Google shows only the free part of the screen, so its name and credits are never covered.
function sync() {
  if (!frame || M.layer === 'my' || !M.place) return; const W = innerWidth, H = innerHeight, l = pad.l, w = W - pad.l - pad.r, hh = Math.max(120, H - (pad.b ? pad.b - 3 : 0)), r = [l, w, hh].join();
  if (r !== lastRect) { lastRect = r; Object.assign(frame.style, { left: l + 'px', width: w + 'px', height: hh + 'px' }); }
  if (!live) return; const c = toLl(M.place, ...toMap(l + w / 2, hh / 2)), z = Math.log2(view.k / Math.hypot(M.place.a, M.place.b)); try { frame.contentWindow.fmMove(c.lat, c.lng, z); } catch {}
}
M.painted = () => { sync(); G.app?.painted(); }; export const resetLayers = () => { drop(); G.busy = null; G.first = true; G.on = new Set(); M.nets = []; M.line = null; M.free = false; M.paintOver = M.grab = M.pinch = M.wheel = null; M.layer = 'my'; closeMenu(); $('ban')?.remove(); $('mbar')?.remove(); document.body.classList.remove('smp'); setLayer('my', null); endLead(); turnTo(0); };

/* ---------- one line ---------- */
export function tapLine(p) { if (!M.nets.length) return false; const l = lineAt(...p); if (!l) return false; lineCard(l); return true; }
const head = (l, t, s, close) => h('.hd', {}, h('i.bub', { style: `width:52px;height:52px;background:${NET[l.k][0]};color:#fff` }, icon(KIND[l.k][1], 24)), h('div', {}, h('h2', { dir: 'auto' }, t), h('p.sub', {}, s)), h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: close ?? (() => G.app.shut()) }, icon(close ? 'left' : 'x', 19)));
export async function lineCard(l) {
  if (!await mayLeave()) return; clean(); G.app.unpick(); M.line = l; kick(); const tile = (a, b) => h('.tile', {}, h('small', {}, a), h('b', { dir: 'auto' }, b ?? '-')), len = G.unit ? metres(lengthOf(l.p) * G.unit) : null;
  if (l.sample) return G.app.sheet([head(l, LONG[l.k], 'Underground, sample'), h('.tiles.t3', {}, tile('Length'), tile('Depth'), tile('Size')), h('.note.warn', {}, icon('warn', 20), h('span', {}, h('b', {}, 'This is a sample. '), 'There is no real line here. It goes away when your own lines are added.'))], 'mini');
  G.app.sheet([head(l, l.n || LONG[l.k], l.n ? LONG[l.k] : 'Underground'), h('.tiles.t3', {}, tile('Length', len), 'd' in l && [tile('Depth', l.d != null ? `${num(l.d)} m` : null), tile('Size', l.s)]),
    [['Material', l.m], ['Year', l.y && String(l.y)], ['Condition', l.c], ['Note', l.t]].some(x => x[1]) && card([['Material', l.m], ['Year', l.y && String(l.y)], ['Condition', l.c], ['Note', l.t]].filter(x => x[1]).map(([a, b]) => row(a, b))),
    !len && can('map') && h('p.sub', {}, 'Lengths show once the map is matched with Google Maps, or a distance is set in Map file.'), can('lines') && !G.app.offline() && h('.two', {}, btn('Details', 'pen', () => detailCard(l), '.soft'), btn('Move points', 'fit', () => drawLine(l), '.soft')), h('.note', {}, icon('warn', 19), h('span', {}, 'Ask before digging. The place may not be exact.'))], 'mini');
}
const COND = ['', 'Good', 'Fair', 'Poor', 'Out of use'];
function detailCard(l, P) {
  const fresh = !l.id, f = form(fresh ? 'Add this line' : 'Save', async f => {
    const o = { k: l.k, p: P ?? l.p, n: f.get('n'), d: f.get('d'), s: f.get('s'), m: f.get('m'), y: f.get('y'), c: f.get('c'), t: f.get('t') }; const r = await api(fresh ? 'POST' : 'PUT', fresh ? 'lines' : 'lines/' + l.id, o); clean(); endDraw(true); G.on.add(l.k); store.set('nets', JSON.stringify([...G.on])); await G.app.reload(); const q = G.lines.find(x => x.id === (l.id ?? r.id)); toast('Saved'); if (q) await lineCard(q);
  }, h('.g2', {}, input('Name or number', 'n', l.n, { maxLength: 80, dir: 'auto' }), input('Depth in metres', 'd', l.d, { inputMode: 'decimal' }), input('Size, such as 110 mm', 's', l.s, { maxLength: 60 }), input('Material', 'm', l.m, { maxLength: 60 }), input('Year', 'y', l.y, { inputMode: 'numeric', maxLength: 4 }), select('Condition', 'c', [...new Set([...COND, l.c ?? ''])].map(c => [c, c || 'Not known']), l.c ?? ''), (e => { e.classList.add('w'); return e; })(input('Note', 't', l.t, { maxLength: 500, dir: 'auto' }))));
  G.app.sheet([head(l, fresh ? 'Details of the line' : l.n || LONG[l.k], fresh ? 'You can fill these in later too' : 'Change the details', async () => { if (fresh) { clean(); return card2(); } if (await mayLeave()) { clean(); lineCard(l); } }), f, !fresh && h('button.link.red', { type: 'button', onclick: safe(async () => { if (!await ask('Remove this line?', 'It goes to Removed lines in Map file, with its details. It can be put back.', 'Remove', 'Keep it', true)) return; await api('PUT', 'lines/' + l.id, { remove: true }); clean(); endDraw(true); await G.app.reload(); await G.app.shut(true); toast('Removed'); }) }, 'Remove this line')]);
}

/* ---------- drawing a line ---------- */
let D = null;
export const endDraw = quiet => { if (!D) return; D = null; G.busy = null; document.body.classList.remove('busy'); M.paintOver = M.grab = null; G.app.chips(); if (!quiet) G.app.shut(true); kick(); };
export async function drawLine(l) {
  if (!await mayLeave()) return; clean(); await G.app.shut(true); if (l) { l = { ...l, path: null }; } D = { l: l ?? { k: [...G.on][0] ?? 'water' }, P: l ? l.p.map(p => [...p]) : [], sel: null, was: [], id: l?.id }; G.busy = 'draw'; document.body.classList.add('busy'); M.line = null; M.nets = M.nets.filter(x => x.id !== l?.id || !l); redraw();
  const near = (x, y) => { let b = null, bd = 22; D.P.forEach((p, i) => { const [a, c] = toScreen(...p), d = Math.hypot(a - x, c - y); if (d < bd) { bd = d; b = i; } }); return b; };
  M.grab = (x, y) => { const i = near(x, y); if (i === null) return null; let moved = false; return { move: n => { if (!moved) { moved = true; keepIt(); } D.P[i] = toMap(...n); D.sel = i; }, end: tap => { if (!moved || tap) D.sel = D.sel === i ? null : i; card2(); } }; };
  M.paintOver = g => { if (!D.P.length) return; const S = D.P.map(p => toScreen(...p)), col = NET[D.l.k][0]; g.lineJoin = 'round'; for (const [w, c] of [[8, '#fff'], [4.5, col]]) { g.beginPath(); S.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } S.forEach((p, i) => { g.beginPath(); g.arc(...p, i === D.sel ? 11 : 8, 0, 7); g.fillStyle = i === D.sel ? col : '#fff'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = i === D.sel ? '#fff' : col; g.stroke(); }); };
  if (l) show(boxOf(l.p), { min: .8, max: 3 }); card2();
}
// Closing the card while drawing or measuring asks first, and always leaves the map as it was.
export async function cancelBusy() { if (G.busy === 'draw') { if (D.was.length && !await ask('Leave without saving?', 'The line you drew is not saved yet.', 'Leave', 'Stay here')) return; clean(); endDraw(true); await G.app.reload(); await G.app.shut(true); } else if (G.busy === 'scale') { clean(); await endScale(); } }
const keepIt = () => { D.was.push(D.P.map(p => [...p])); if (D.was.length > 60) D.was.shift(); };
function drawTap(p) {
  const q = toMap(...p); keepIt(); D.sel = null; let at = null, bd = 12;
  for (let i = 1; i < D.P.length; i++) { const a = toScreen(...D.P[i - 1]), b = toScreen(...D.P[i]), u = b[0] - a[0], v = b[1] - a[1], n = u * u + v * v, t = n ? Math.max(0, Math.min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / n)) : 0, d = Math.hypot(a[0] + u * t - p[0], a[1] + v * t - p[1]); if (d < bd) { bd = d; at = i; } }
  at ? D.P.splice(at, 0, q) : D.P.push(q); card2(); kick();
}
function card2() {
  const n = D.P.length, len = n > 1 && G.unit ? metres(lengthOf(D.P) * G.unit) : null;
  G.app.sheet([h('.hd', {}, h('div', {}, h('h2', {}, D.id ? 'Move points' : 'New line'), h('p.sub', {}, n < 2 ? 'Tap along the road to add points' : `${n} points${len ? `, ${len}` : ''}. Drag a point to move it, tap the line to add one.`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Stop drawing', onclick: () => cancelBusy() }, icon('x', 19))),
    !D.id && h('.kd', {}, Object.entries(KIND).map(([k, [t, ic]]) => h('button' + (D.l.k === k ? '.on' : ''), { type: 'button', style: `--c:${NET[k][0]}`, 'aria-pressed': String(D.l.k === k), onclick: () => { D.l.k = k; card2(); kick(); } }, icon(ic, 19), h('small', {}, t)))),
    h('.qs', {}, h('button.qa', { type: 'button', disabled: !D.was.length, onclick: () => { D.P = D.was.pop(); D.sel = null; card2(); kick(); } }, h('i', {}, icon('undo', 21)), 'Undo'), h('button.qa', { type: 'button', disabled: D.sel === null || n < 2, onclick: () => { keepIt(); D.P.splice(D.sel, 1); D.sel = null; card2(); kick(); } }, h('i', {}, icon('trash', 21)), 'Remove point'), h('button.qa.on', { type: 'button', disabled: n < 2, onclick: () => { if (D.id) return safe(async () => { const l = D.l; await api('PUT', 'lines/' + D.id, { ...l, p: D.P }); endDraw(true); await G.app.reload(); toast('Saved'); const q = G.lines.find(x => x.id === l.id); if (q) lineCard(q); })(); detailCard(D.l, D.P); } }, h('i', {}, icon('check', 21)), D.id ? 'Save' : 'Next'))], 'mini');
}

/* ---------- matching with Google Maps ---------- */
let X = null; const mulc = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c];
const camera = () => { const l = Math.hypot(M.place.a, M.place.b); return { c: toWorld(M.place, view.x, view.y), z: view.k / l }; }, worldAt = (x, y, q = camera()) => [q.c[0] + (x - innerWidth / 2) / q.z, q.c[1] + (y - innerHeight / 2) / q.z];
// Changes the drawing while Google stays where it is.
function put2(P, q = camera()) { [view.x, view.y] = fromWorld(P, ...q.c); view.k = q.z * Math.hypot(P.a, P.b); setLayer('both', P, true); }
function change(f, r, [qx, qy], dx = 0, dy = 0) { const p = M.place, m = [f * Math.cos(r), f * Math.sin(r)], A = mulc(m, [p.a, p.b]), t = mulc(m, [p.tx - qx, p.ty - qy]); put2({ a: A[0], b: A[1], tx: qx + t[0] + dx, ty: qy + t[1] + dy }); }
const mid = () => [(innerWidth + pad.l - pad.r) / 2, (innerHeight - pad.b) / 2];
export async function matchPage() {
  if (!G.google) return toast('Add the Google Maps key in Settings first.'); if (!await mayLeave()) return; clean(); await closePage(true); await G.app.shut(true); G.app.side(false);
  G.busy = 'match'; document.body.classList.add('busy', 'match'); const first = !G.place, s = 2.75e-6, [WX, WY] = llToWorld(1.8343, 73.5028), P = G.place ?? { a: s, b: 0, tx: WX - 5000 * s, ty: WY - 5400 * s };
  X = { move: 'one', was: [], pairs: [], step: null, half: null }; M.free = true; M.place = P; pickLayer('both', true); setLayer('both', P, true); if (first) { stop(); Object.assign(view, { x: 5000, y: 5400, k: Math.min(innerWidth, innerHeight) / 9000 }); }
  M.grab = (x, y) => X.move !== 'one' || X.step ? null : (() => { X.was.push(M.place); return { move: (n, dx, dy) => { const q = camera(); change(1, 0, q.c, dx / q.z, dy / q.z); }, end: tap => { if (tap) X.was.pop(); bar(); } }; })();
  M.pinch = (f, r, c) => { if (X.move === 'one' && !X.step) change(f, r, worldAt(...c)); else { const q = camera(), w = worldAt(...c, q), z = Math.max(200, Math.min(2 ** 21, q.z * f)); q.c = [w[0] - (c[0] - innerWidth / 2) / z, w[1] - (c[1] - innerHeight / 2) / z]; q.z = z; put2(M.place, q); } };
  M.wheel = e => { if (X.move !== 'one' || X.step) return false; if (!X.wt || Date.now() - X.wt > 700) X.was.push(M.place); X.wt = Date.now(); change(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * .0012), 0, worldAt(e.clientX, e.clientY)); return true; };
  M.paintOver = g => { const dot = (p, n, col, cross) => { g.beginPath(); g.arc(...p, 11, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '700 12px Figtree,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, p[0], p[1] + .5); }; const q = camera(), W = w => [(w[0] - q.c[0]) * q.z + innerWidth / 2, (w[1] - q.c[1]) * q.z + innerHeight / 2]; X.pairs.forEach((p, i) => { const a = toScreen(p[0], p[1]), b = W([p[2], p[3]]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineWidth = 3; g.strokeStyle = '#ffd166'; g.stroke(); dot(b, i + 1, '#b3261e'); dot(a, i + 1, '#435d70'); }); if (X.half) dot(toScreen(...X.half), X.pairs.length + 1, '#435d70'); };
  bar(); kick();
}
function matchTap(p) {
  if (X.step === 'mine') { let b = null, bd = 16; for (const s of M.shapes) for (const v of s.p) { const q = toScreen(...v), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; b = v; } } X.half = b ? [...b] : toMap(...p); X.step = 'google'; }
  else if (X.step === 'google') { X.was.push(M.place); X.pairs.push([...X.half, ...worldAt(...p)]); X.half = null; X.step = X.pairs.length < 4 ? 'mine' : null; settle(); } bar(); kick();
}
function settle() { const L = X.pairs; if (L.length === 1) { const [x, y, WX, WY] = L[0], w = toWorld(M.place, x, y), q = camera(); change(1, 0, q.c, WX - w[0], WY - w[1]); } const P = fit(L); if (P && Math.hypot(P.a, P.b) > 1e-7) put2(P); }
export function endMatch() { X = null; G.busy = null; M.free = false; M.grab = M.pinch = M.wheel = M.paintOver = null; $('mbar')?.remove(); document.body.classList.remove('busy', 'match'); lastRect = ''; pickLayer(ready() ? store.get('layer') ?? 'my' : 'my', true); G.app.chips(); kick(); }
function bar() {
  let e = $('mbar'); if (!e) { e = h('', { id: 'mbar' }); document.body.append(e); } setTimeout(G.app.room); const n = X.pairs.length, tool = (ic, t, f, a = {}) => h('button.qa', { type: 'button', onclick: f, ...a }, h('i', {}, icon(ic, 20)), t), step = (f, r) => () => { X.was.push(M.place); change(f, r, worldAt(...mid())); bar(); kick(); }, u = metresPerUnit(M.place), off = n > 2 ? Math.sqrt(X.pairs.reduce((s, p) => { const w = toWorld(M.place, p[0], p[1]); return s + (w[0] - p[2]) ** 2 + (w[1] - p[3]) ** 2; }, 0) / n) / Math.hypot(M.place.a, M.place.b) * u : null;
  put(e, h('.hd', {}, h('div', {}, h('h2', {}, X.step ? `Point ${n + 1}` : 'Match with Google Maps'), h('p.sub', {}, X.step === 'mine' ? 'Tap a corner on your drawing' : X.step === 'google' ? 'Now tap the same place on Google' : off !== null ? `${n} points, about ${num(Math.round(off * 10) / 10)} m apart on average` : X.move === 'one' ? 'Drag your drawing. Use two fingers to turn and resize it.' : 'Moving both, to look around')), h('button.rb.grey', { type: 'button', 'aria-label': 'Close without saving', onclick: async () => { if (X.was.length && !await ask('Leave without saving?', 'The new position is not saved yet.', 'Leave', 'Stay here')) return; endMatch(); } }, icon('x', 19))),
    X.step ? h('.qs', {}, tool('minus', 'Zoom out', () => { zoomBy(1 / 1.6); }), tool('plus', 'Zoom in', () => zoomBy(1.6)), X.half && tool('undo', 'Other corner', () => { X.half = null; X.step = 'mine'; bar(); kick(); }), tool('check', 'Done', () => { X.step = X.half = null; bar(); kick(); }))
      : [h('.seg', {}, [['one', 'Move drawing'], ['both', 'Move both']].map(([k, t]) => h('button' + (X.move === k ? '.on' : ''), { type: 'button', onclick: () => { X.move = k; bar(); } }, t))),
        h('.qs', {}, tool('turnl', 'Turn', step(1, -.004)), tool('turnr', 'Turn', step(1, .004)), tool('minus', 'Smaller', step(1 / 1.004, 0)), tool('plus', 'Bigger', step(1.004, 0)), tool('pin', n ? 'Points' : 'Points', () => { if (n >= 4) X.pairs = []; X.step = 'mine'; X.move = 'both'; bar(); kick(); }), tool('undo', 'Undo', () => { const q = camera(), P = X.was.pop(); X.pairs = []; put2(P, q); bar(); kick(); }, { disabled: !X.was.length })),
        btn('Save', 'check', safe(async () => { const P = M.place; await api('PUT', 'place', { place: P }); X.was = []; G.place = P; store.set('layer', 'both'); endMatch(); await G.app.reload(); toast('Saved. Switch layers with the layer button.'); }))]);
}
export const layerTap = p => { if (G.busy === 'draw') { if (D) drawTap(p); return true; } if (G.busy === 'match') { if (X.step) matchTap(p); return true; } if (G.busy === 'scale') { scaleTap(p); return true; } return false; };

/* ---------- one known distance, when Google is not used ---------- */
let Y = null; export async function scalePage() { await closePage(true); await G.app.shut(true); G.busy = 'scale'; document.body.classList.add('busy'); Y = []; M.paintOver = g => { const S = Y.map(p => toScreen(...p)); if (S.length > 1) { g.beginPath(); g.moveTo(...S[0]); g.lineTo(...S[1]); g.lineWidth = 4; g.strokeStyle = '#435d70'; g.stroke(); } for (const p of S) { g.beginPath(); g.arc(...p, 8, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#435d70'; g.stroke(); } }; scaleCard(); }
const endScale = () => { G.busy = null; document.body.classList.remove('busy'); M.paintOver = null; Y = null; kick(); return G.app.shut(true); };
const scaleTap = p => { if (Y.length > 1) Y = []; Y.push(toMap(...p)); scaleCard(); kick(); };
const scaleCard = () => G.app.sheet([h('.hd', {}, h('div', {}, h('h2', {}, 'Set a known distance'), h('p.sub', {}, Y.length < 2 ? `Tap ${Y.length ? 'the other end' : 'one end of a road or wall that was measured'}` : 'Write how long it is')), h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: () => cancelBusy() }, icon('x', 19))), Y.length > 1 && form('Save', async f => { const m = Number(f.get('m').replace(',', '.')); if (!(m > 0)) throw Error('Write the distance in metres.'); await api('PUT', 'unit', { unit: m / lengthOf(Y) }); clean(); await endScale(); await G.app.reload(); toast('Saved'); }, input('Metres', 'm', '', { inputMode: 'decimal', required: true }))], 'mini');
export { strength as showStrength };
