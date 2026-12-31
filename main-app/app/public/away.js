// Someone opens the map from a place that is not drawn: the card with the islands, and later a small line.
// Everything is worked out on the phone. The place is not sent.
import { $, h, icon, btn, store } from './ui.js';
import { M, onLand } from './map.js';
import { G } from './layers.js';
import { fromLl, metresPerUnit, okPlace } from './geo.js';
const EDGE = 500, CLOSE = 60000, NS = 'http://www.w3.org/2000/svg';
let X = null, at = null, out = false, asked = false, hushed = false;
export const awaySet = o => { X = o; }; // app.js: islands, go, name, view (only the map is open), free (and nothing is chosen on it)

/* ---------- where someone is ---------- */
// Metres from a point to an outline, along its sides.
const off = (C, x, y, u) => { let d = 1e12; for (let i = 0, j = C.length - 1; i < C.length; j = i++) { const [a, b] = C[j], p = C[i][0] - a, q = C[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * p + (y - b) * q) / (p * p + q * q || 1))); d = Math.min(d, Math.hypot(a + p * t - x, b + q * t - y)); } return d * u; };
const inside = (C, x, y) => { let r = false; for (let i = 0, j = C.length - 1; i < C.length; j = i++) { const [a, b] = C[i], [c, e] = C[j]; if (b > y !== e > y && x < (c - a) * (y - b) / (e - b) + a) r = !r; } return r; };
const outline = i => i.c ?? (i.box ? [[i.box.x0, i.box.y0], [i.box.x1, i.box.y0], [i.box.x1, i.box.y1], [i.box.x0, i.box.y1]] : null), away = (i, x, y, u) => { const C = outline(i); return !C ? 1e12 : inside(C, x, y) ? 0 : off(C, x, y, u); };
// Outside: more than 500 metres from every island, from the land of the open map and from the driven roads, also when the phone is as wrong as it says.
function outside(f) {
  if (!f || !okPlace(G.place) || !M.islands.length || !M.islands.some(outline)) return false; const [x, y] = fromLl(G.place, f.lat, f.lng), u = metresPerUnit(G.place), r = EDGE + f.acc;
  if (M.islands.some(i => away(i, x, y, u) <= r) || (M.driven ?? []).some(d => d.p.some(p => Math.hypot(p[0] - x, p[1] - y) * u <= r))) return false; if (onLand(x, y)) return false;
  for (let m = 100; m <= Math.min(r, 3000); m += 100) for (let k = 0, n = 12 + m / 50; k < n; k++) if (onLand(x + Math.cos(k / n * 6.2832) * m / u, y + Math.sin(k / n * 6.2832) * m / u)) return false; return true;
}
// Every new place comes here (where.js), null when the location is off. The answer: is this person outside?
let last = null, rev = null;
export function awayAt(f) {
  if (!f) { at = null; last = null; out = false; line(); return false; } if (last !== f || rev !== M.rev) { last = f; rev = M.rev; at = f; out = outside(f); } if (!out) { if (at.acc <= EDGE) asked = true; line(); return false; }
  // Once for each opening, right at the start, and not when someone who opened it on an island goes out to sea. After that nothing jumps over what the person is doing.
  if (!asked) { asked = true; if (!Number(store.get('away'))) setTimeout(() => { if (out && X.view() && X.free()) card(); line(); }); } line(); return true;
}
export const awayStart = () => { asked = hushed = false; }; // the map opens
// Someone taps the location button from outside.
export const awayAsk = () => { if (!X.view()) return false; card(); return true; };

/* ---------- the card ---------- */
const picture = C => { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'), X = C.map(q => q[0]), Y = C.map(q => q[1]), x = Math.min(...X), y = Math.min(...Y), w = Math.max(...X) - x, g = Math.max(...Y) - y, m = Math.max(w, g) * .05; s.setAttribute('viewBox', `${x - m} ${y - m} ${w + 2 * m} ${g + 2 * m}`); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', 'M' + C.map(q => q.join(' ')).join('L') + 'Z'); s.append(p); return s; };
const km = m => m < 9950 ? (m / 1000).toFixed(1) : String(Math.round(m / 1000));
function card() {
  let L = X.islands(); if (!L.length) return; $('ovl')?.remove(); const [x, y] = fromLl(G.place, at.lat, at.lng), u = metresPerUnit(G.place), D = new Map(L.map(i => [i.id, away(i, x, y, u)])), near = at.acc < 1000 && Math.min(...D.values()) < CLOSE, one = L.length === 1; if (near) L = [...L].sort((a, b) => D.get(a.id) - D.get(b.id));
  const go = id => { d.remove(); hushed = false; if (id) store.set('away', '1'); X.go(id); line(); }, shut = () => { d.remove(); line(); };
  const d = h('.out9', { id: 'ovl', role: 'dialog', 'aria-label': 'There is no map where you are', tabIndex: -1, onkeydown: e => { if (e.key === 'Escape') { e.preventDefault(); shut(); } }, onclick: e => { if (e.target === d) shut(); } }, h('div', {}, h('.cir', {}, icon('map', 26)), h('h2', {}, 'There is no map where you are'),
    h('p', {}, one ? `LaamuMaps shows ${L[0].name}. Do you want to see it?` : `${near ? 'The nearest island is first.' : `LaamuMaps shows ${L.length} islands in Laamu.`} Which one do you want to see?`),
    h('.isg9', {}, L.map((i, k) => { const C = outline(i); return h('button' + (near && !k && !one ? '.n' : ''), { type: 'button', onclick: () => go(i.id) }, C && picture(C), h('b', { dir: 'auto' }, i.name, near && !k && !one && h('span', {}, 'Nearest')), near && h('small', {}, `${km(D.get(i.id))} km away`)); })),
    one ? btn('Close', null, shut, '.soft') : btn('All islands on one map', 'fit', () => go(0), '.soft')));
  document.body.append(d); d.focus({ preventScroll: true });
}

/* ---------- the small line ---------- */
// It stays while the person is outside, with the name of the island on the screen.
let said = ''; export function line() {
  const e = $('away'), on = out && asked && !hushed && !!X?.view() && !$('ovl') && X.islands().length > 0; if (!on) { said = ''; return e?.remove(); }
  const n = X.name(), t = n ? `You are not on ${n} now` : 'You are outside the map', more = X.islands().length > 1; if (e && said === t + more) return; said = t + more; e?.remove();
  document.body.append(h('', { id: 'away', role: 'note' }, h('span', { dir: 'auto' }, t), more && h('button.ot9', { type: 'button', onclick: card }, 'Other islands'), h('button', { type: 'button', 'aria-label': 'Close this line', onclick: () => { hushed = true; line(); } }, icon('x', 15))));
}
