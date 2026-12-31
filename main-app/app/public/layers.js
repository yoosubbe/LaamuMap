// What lies behind and on the drawing: Google Maps behind it, lines of modules on it.
import { $, h, put, icon, toast, store, form, input, btn, ask, clean, safe, closePage, mayLeave, num, api, page } from './ui.js';
import { M, setLayer, view, pad, kick, redraw, toScreen, toMap, stop, zoomBy, endLead, straight, openShown, hasExtra, openSeen } from './map.js';
import { okPlace, toWorld, fromWorld, toLl, llToWorld, metresPerUnit, lengthOf, fit } from './geo.js';
import { app, call } from './mods.js';
// busy: someone draws, measures or matches on the map. { id, tap(point), cancel() }
export const G = { unit: null, google: false, place: null, strength: 35, app, busy: null, off: new Set(), away: false, ok: k => !!app.me?.() || !G.off.has(k) };
const can = (r, i) => app.can(r, i);
export const metres = u => { if (!u) return null; const m = u; return m >= 1000 ? `${num(Math.round(m / 10) / 100)} km` : `${num(Math.round(m))} m`; };

export function setPlace(m) {
  G.unit = m.unit ?? null; G.google = !!m.google; G.place = okPlace(m.place) ? m.place : null; G.closed = m.closed ?? []; G.strength = m.strength ?? 35; M.extraOn = store.get('extra') !== 'false'; call('map', m); drawLines();
  const want = store.get('layer') ?? 'my'; if (!G.busy) pickLayer(ready() && ['my', 'google', 'both'].includes(want) ? want : 'my', true); menuBtn();
}
const ready = () => G.google && !!G.place && !app.offline(), items = () => G.ok('layers') ? call('layers') : [];
// Asks the modules again which lines they show.
export function drawLines() { M.nets = G.ok('layers') ? call('lines') : []; if (M.line && !M.nets.includes(M.line)) M.line = null; redraw(); menuBtn(); }

/* ---------- the layer menu ---------- */
export const hasMenu = () => G.ok('layers') && (ready() || items().length > 0 || app.marks?.has() || hasExtra() || G.google && can('position', 'all'));
export const menuBtn = () => { const b = $('layb'); if (b) { b.hidden = !hasMenu(); b.classList.toggle('on', M.layer !== 'my' || M.nets.length > 0); } };
// A small menu closes when something else is pressed. Its own button opens and closes it itself.
const opener = e => e.classList.contains('who9') ? '#side .who9' : e.classList.contains('cat8') ? '#cats' : e.classList.contains('isl') ? '#isle' : '#layb';
for (const k of ['pointerdown', 'click']) addEventListener(k, x => { const e = $('lay'); if (e && !e.contains(x.target) && !x.target.closest?.(opener(e))) closeMenu(); }, true);
export const closeMenu = () => { if ($('lay')) { $('lay').remove(); $('layb')?.setAttribute('aria-expanded', 'false'); } };
export function menu() {
  if ($('lay')) return closeMenu(); const e = h('', { id: 'lay', role: 'group', 'aria-label': 'Map layers', onkeydown: k => { if (k.key === 'Escape') { k.preventDefault(); closeMenu(); $('layb')?.focus(); } } }); document.body.append(e); $('layb')?.setAttribute('aria-expanded', 'true');
  const draw = () => { const L = items(), sws = L.filter(x => x.set), names = call('layersName'); put(e, ready() && [['my', 'My map', 'map'], ['google', 'Google', 'globe'], ['both', 'Both', 'layers']].map(([k, t, ic]) => h('button.r' + (M.layer === k ? '.on' : ''), { type: 'button', 'aria-pressed': String(M.layer === k), onclick: () => { pickLayer(k); draw(); } }, icon(ic, 19), t)),
    G.google && !G.place && can('position', 'all') && !app.offline() && h('button.r', { type: 'button', onclick: () => { closeMenu(); matchPage(); } }, icon('globe', 19), 'Match with Google'),
    app.marks?.has() && h('button.r', { type: 'button', role: 'switch', 'aria-checked': String(app.marks.on()), onclick: () => { app.marks.set(!app.marks.on()); draw(); } }, icon('home', 19), 'House marks', h('span.tg' + (app.marks.on() ? '.on' : ''))),
    hasExtra() && h('button.r', { type: 'button', role: 'switch', 'aria-checked': String(!!M.extraOn), onclick: () => { M.extraOn = !M.extraOn; store.set('extra', M.extraOn); redraw(); draw(); } }, icon('note', 19), 'Extra details', h('span.tg' + (M.extraOn ? '.on' : ''))),
    sws.length > 0 && ready() && h('small.hh', {}, names.join(', ') || 'Lines'),
    L.map(x => x.set ? h('button.r', { type: 'button', role: 'switch', 'aria-checked': String(!!x.on), onclick: () => { x.set(!x.on); drawLines(); draw(); app.base(); } }, h('span', { style: `color:${x.color ?? 'inherit'};display:flex` }, icon(x.icon, 19)), x.name, x.note && h('em.smpt', {}, x.note), h('span.tg' + (x.on ? '.on' : '')))
      : h('button.r', { type: 'button', onclick: () => { closeMenu(); x.go(); } }, icon(x.icon, 19), x.name))); }; draw(); e.querySelector('button')?.focus({ preventScroll: true });
}

/* ---------- Google Maps behind the drawing ---------- */
let frame = null, live = false, late = null, lastRect = '';
addEventListener('message', e => {
  if (e.origin !== location.origin || !frame || e.source !== frame.contentWindow || !e.data?.fm) return; const { fm, v } = e.data;
  if (fm === 'ready') { live = true; clearTimeout(late); frame.classList.add('live'); lastRect = ''; sync(); kick(); } if (fm === 'max') M.maxZoom = Math.min(21, Math.max(16, v)); if (fm === 'refused' || fm === 'failed') lost(fm === 'refused' ? 'Google did not accept the key. Check it in Settings.' : 'Google Maps could not be opened.');
});
const lost = t => { drop(); toast(t); if (G.busy?.id === 'match') endMatch(); if (M.layer !== 'my') { setLayer('my', G.place); menuBtn(); } };
const drop = () => { clearTimeout(late); frame?.remove(); frame = null; live = false; };
function open() { if (frame) return; frame = h('iframe', { id: 'gm', src: '/api/gmap', title: 'Google Maps', tabIndex: -1 }); frame.setAttribute('aria-hidden', 'true'); $('map').before(frame); lastRect = ''; late = setTimeout(() => { if (!live) lost('Google Maps did not answer. Check the internet.'); }, 20000); }
export function pickLayer(k, quiet) { if (k !== 'my' && !ready() && G.busy?.id !== 'match') k = 'my'; if (!quiet) store.set('layer', k); if (k !== 'my') open(); setLayer(k, G.busy?.id === 'match' ? M.place : G.place); if (frame) { frame.style.display = k === 'my' ? 'none' : ''; } strength(); if (k === 'my' && frame && !quiet) setTimeout(() => { if (M.layer === 'my') drop(); }, 60000); menuBtn(); }
const strength = v => { if (frame) frame.style.opacity = M.layer === 'both' && G.busy?.id !== 'match' ? (v ?? G.strength) / 100 : 1; };
// Google shows only the free part of the screen, so its name and credits are never covered.
function sync() {
  if (!frame || M.layer === 'my' || !M.place) return; const W = innerWidth, H = innerHeight, l = pad.l, w = W - pad.l - pad.r, hh = Math.max(120, H - (pad.b ? pad.b - 3 : 0)), r = [l, w, hh].join();
  if (r !== lastRect) { lastRect = r; Object.assign(frame.style, { left: l + 'px', width: w + 'px', height: hh + 'px' }); }
  if (!live) return; const c = toLl(M.place, ...toMap(l + w / 2, hh / 2)), z = Math.log2(view.k / Math.hypot(M.place.a, M.place.b)); try { frame.contentWindow.fmMove(c.lat, c.lng, z); } catch {}
}
// Who made the open map. The name is on the map as long as the open map is, and leads to its licence.
// Where only the drawings show, nothing is from OpenStreetMap, and there is only the small "i" that leads to the page.
// Where the map around them shows: the whole line for more than five seconds, then the "i". Their rules allow this.
let told = null, seen9 = false, at9 = 0, late9 = null;
function credit() {
  const on = openShown(), e = $('osm'); if (!on) return e?.remove(); const now = Date.now(); if (now - at9 > 400 || !e) { at9 = now; seen9 = openSeen(); } else late9 ??= setTimeout(() => { late9 = null; at9 = 0; credit(); }, 450);
  if (seen9) told ??= setTimeout(() => { told = true; credit(); }, 7000); const small = told === true || !seen9; if (e) return e.classList.contains('i9') !== small && e.classList.toggle('i9', small);
  const open = safe(async () => { if (await mayLeave()) { clean(); await creditsPage(); } });
  $('low').append(h('' + (small ? '.i9' : ''), { id: 'osm' }, h('button.inf', { type: 'button', 'aria-label': 'Who made this map', onclick: open }, 'i'), h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, '© OpenStreetMap'), h('button', { type: 'button', 'aria-label': 'Who made this map', onclick: open }, 'and others')));
}
const ext = (u, t) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);
// The words that the licences ask for (ODbL, Copernicus), as short as they may be. The links must stay.
export const creditsPage = back => page('Who made this map', { back }, h('.note', { id: 'credits' }, h('span', {}, h('p', {}, 'Map around the drawings: ', ext('https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors'), ', ', ext('https://overturemaps.org', 'Overture Maps Foundation'), ', simplified (', ext('https://opendatacommons.org/licenses/odbl/1-0/', 'ODbL'), ').'), h('p', {}, 'Beaches and reef: contains modified Copernicus Sentinel data 2025-2026.'))));
M.painted = () => { sync(); credit(); app.painted?.(); }; export const resetLayers = () => { drop(); G.busy = null; M.nets = []; M.line = null; M.free = false; M.paintOver = M.grab = M.pinch = M.wheel = null; M.layer = 'my'; closeMenu(); $('mbar')?.remove(); setLayer('my', null); endLead(); straight(); };

/* ---------- matching with Google Maps ---------- */
let X = null; const mulc = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c];
const camera = () => { const l = Math.hypot(M.place.a, M.place.b); return { c: toWorld(M.place, view.x, view.y), z: view.k / l }; }, worldAt = (x, y, q = camera()) => [q.c[0] + (x - innerWidth / 2) / q.z, q.c[1] + (y - innerHeight / 2) / q.z];
// Changes the drawing while Google stays where it is.
function put2(P, q = camera()) { [view.x, view.y] = fromWorld(P, ...q.c); view.k = q.z * Math.hypot(P.a, P.b); setLayer('both', P, true); }
function change(f, r, [qx, qy], dx = 0, dy = 0) { const p = M.place, m = [f * Math.cos(r), f * Math.sin(r)], A = mulc(m, [p.a, p.b]), t = mulc(m, [p.tx - qx, p.ty - qy]); put2({ a: A[0], b: A[1], tx: qx + t[0] + dx, ty: qy + t[1] + dy }); }
const mid = () => [(innerWidth + pad.l - pad.r) / 2, (innerHeight - pad.b) / 2];
export async function matchPage() {
  if (!G.google) return toast('Add the Google Maps key in Settings first.'); if (!await mayLeave()) return; clean(); await closePage(true); await app.shut(true); app.side(false);
  G.busy = { id: 'match', tap: p => { if (X.step) matchTap(p); }, cancel: () => {} }; document.body.classList.add('busy', 'match'); const first = !G.place, s = 2.75e-6, [WX, WY] = llToWorld(1.8343, 73.5028), P = G.place ?? { a: s, b: 0, tx: WX - 5000 * s, ty: WY - 5400 * s };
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
export function endMatch() { X = null; G.busy = null; M.free = false; M.grab = M.pinch = M.wheel = M.paintOver = null; $('mbar')?.remove(); document.body.classList.remove('busy', 'match'); lastRect = ''; pickLayer(ready() ? store.get('layer') ?? 'my' : 'my', true); app.chips(); kick(); }
function bar() {
  let e = $('mbar'); if (!e) { e = h('', { id: 'mbar' }); document.body.append(e); } setTimeout(app.room); const n = X.pairs.length, tool = (ic, t, f, a = {}) => h('button.qa', { type: 'button', onclick: f, ...a }, h('i', {}, icon(ic, 20)), t), step = (f, r) => () => { X.was.push(M.place); change(f, r, worldAt(...mid())); bar(); kick(); }, u = metresPerUnit(M.place), off = n > 2 ? Math.sqrt(X.pairs.reduce((s, p) => { const w = toWorld(M.place, p[0], p[1]); return s + (w[0] - p[2]) ** 2 + (w[1] - p[3]) ** 2; }, 0) / n) / Math.hypot(M.place.a, M.place.b) * u : null;
  put(e, h('.hd', {}, h('div', {}, h('h2', {}, X.step ? `Point ${n + 1}` : 'Match with Google Maps'), h('p.sub', {}, X.step === 'mine' ? 'Tap a corner on your drawing' : X.step === 'google' ? 'Now tap the same place on Google' : off !== null ? `${n} points, about ${num(Math.round(off * 10) / 10)} m apart on average` : X.move === 'one' ? 'Drag your drawing. Use two fingers to turn and resize it.' : 'Moving both, to look around')), h('button.rb.grey', { type: 'button', 'aria-label': 'Close without saving', onclick: async () => { if (X.was.length && !await ask('Leave without saving?', 'The new position is not saved yet.', 'Leave', 'Stay here')) return; endMatch(); } }, icon('x', 19))),
    X.step ? h('.qs', {}, tool('minus', 'Zoom out', () => { zoomBy(1 / 1.6); }), tool('plus', 'Zoom in', () => zoomBy(1.6)), X.half && tool('undo', 'Other corner', () => { X.half = null; X.step = 'mine'; bar(); kick(); }), tool('check', 'Done', () => { X.step = X.half = null; bar(); kick(); }))
      : [h('.seg', {}, [['one', 'Move drawing'], ['both', 'Move both']].map(([k, t]) => h('button' + (X.move === k ? '.on' : ''), { type: 'button', onclick: () => { X.move = k; bar(); } }, t))),
        h('.qs', {}, tool('turnl', 'Turn', step(1, -.004)), tool('turnr', 'Turn', step(1, .004)), tool('minus', 'Smaller', step(1 / 1.004, 0)), tool('plus', 'Bigger', step(1.004, 0)), tool('pin', n ? 'Points' : 'Points', () => { if (n >= 4) X.pairs = []; X.step = 'mine'; X.move = 'both'; bar(); kick(); }), tool('undo', 'Undo', () => { const q = camera(), P = X.was.pop(); X.pairs = []; put2(P, q); bar(); kick(); }, { disabled: !X.was.length })),
        btn('Save', 'check', safe(async () => { const P = M.place; await api('PUT', 'place', { place: P }); X.was = []; G.place = P; store.set('layer', 'both'); endMatch(); await app.reload(); toast('Saved. Switch layers with the layer button.'); }))]);
}
export const layerTap = p => { if (!G.busy) return false; G.busy.tap?.(p); return true; };
export const cancelBusy = () => G.busy?.cancel();

/* ---------- one known distance, when Google is not used ---------- */
let Y = null; export async function scalePage() { await closePage(true); await app.shut(true); G.busy = { id: 'scale', tap: scaleTap, cancel: async () => { clean(); await endScale(); } }; document.body.classList.add('busy'); Y = []; M.paintOver = g => { const S = Y.map(p => toScreen(...p)); if (S.length > 1) { g.beginPath(); g.moveTo(...S[0]); g.lineTo(...S[1]); g.lineWidth = 4; g.strokeStyle = '#435d70'; g.stroke(); } for (const p of S) { g.beginPath(); g.arc(...p, 8, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#435d70'; g.stroke(); } }; scaleCard(); }
const endScale = () => { G.busy = null; document.body.classList.remove('busy'); M.paintOver = null; Y = null; kick(); return app.shut(true); };
const scaleTap = p => { if (Y.length > 1) Y = []; Y.push(toMap(...p)); scaleCard(); kick(); };
const scaleCard = () => app.sheet([h('.hd', {}, h('div', {}, h('h2', {}, 'Set a known distance'), h('p.sub', {}, Y.length < 2 ? `Tap ${Y.length ? 'the other end' : 'one end of a road or wall that was measured'}` : 'Write how long it is')), h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: () => cancelBusy() }, icon('x', 19))), Y.length > 1 && form('Save', async f => { const m = Number(f.get('m').replace(',', '.')); if (!(m > 0)) throw Error('Write the distance in metres.'); await api('PUT', 'unit', { unit: m / lengthOf(Y) }); clean(); await endScale(); await app.reload(); toast('Saved'); }, input('Metres', 'm', '', { inputMode: 'decimal', required: true }))], 'mini');
export { strength as showStrength };
