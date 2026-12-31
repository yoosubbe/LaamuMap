// People who are not signed in: the message of the first visit, the terms, and their rides.
// Nothing is written down before "Accept". Then a ride counts only while the map is open, location is on and the person moves at riding speed.
// The first and the last 100 metres stay on the phone. The rest goes in pieces with a gap between them, without a name, a phone or a time.
import { $, h, put, icon, api, store, btn, sw, card, page, safe } from './ui.js';
import { distance } from './geo.js';
import { G } from './layers.js';
import { beat } from './count.js';
let F = null, asking = null;
// "new": accepted while registering, when the map was still closed.
export const visitIs = f => { F = f ?? null; ride = null; if (F && store.get('accepted') === 'new') store.set('accepted', String(F.v)); };
export const accepted = () => !!F && Number(store.get('accepted')) >= F.v, mine = () => store.get('rides') !== 'off';
// Are the rides of this person used? For the words where the app asks for the place.
export const rides = () => !G.app.me() && !!F?.rides && mine();

/* ---------- the message ---------- */
const para = t => t.split(/\n\s*\n/).map(p => { const m = /your (?:rides? (?:is|are)|drives? (?:is|are)) used[^.]*\.?/i.exec(p); return h('p', { dir: 'auto' }, m ? [p.slice(0, m.index), h('b', {}, m[0]), p.slice(m.index + m[0].length)] : p); });
const parts = t => t.split(/\n\s*\n/).map(p => { const [a, ...b] = p.split('\n'); return h('.card.trm', { dir: 'auto' }, b.length ? [h('b', {}, a), h('p', {}, b.join('\n'))] : h('p', {}, a)); });
const mySwitch = on => on && card(sw('Use my rides for the map', 'You can turn this off at any time.', mine(), v => { store.set('rides', v ? 'on' : 'off'); if (!v) ride = null; }));
// Done when the person tapped Accept, or when nobody has to be asked.
export const welcome = () => asking ??= new Promise(ok => {
  if (!F || G.app.me() || accepted()) return ok(true); $('ovl')?.remove(); const v = F.v, box = h('div'), d = h('', { id: 'ovl', role: 'dialog', 'aria-label': F.title, tabIndex: -1 }, box);
  const first = () => { put(box, h('.cir', {}, icon('map', 30)), h('h2', { dir: 'auto' }, F.title), para(F.about), btn('Accept', null, () => { store.set('accepted', String(v)); d.remove(); beat(); ok(true); }), h('small.agr', {}, 'By tapping Accept you agree to the ', h('button.link', { type: 'button', onclick: safe(terms) }, 'terms of use'), '.')); d.focus({ preventScroll: true }); };
  const terms = async () => { const t = await api('GET', 'terms'); put(box, h('h2', {}, 'Terms of use'), h('.trms', { tabIndex: 0 }, parts(t.terms), mySwitch(t.rides)), btn('Back', 'left', first, '.soft')); box.querySelector('.trms').focus({ preventScroll: true }); };
  document.body.append(d); first();
}).finally(() => { asking = null; });
// The terms in a window over the page to register.
export const readTerms = safe(async () => { const t = await api('GET', 'terms'); $('ovl')?.remove(); const d = h('', { id: 'ovl', role: 'dialog', 'aria-label': 'Terms of use' }, h('div', {}, h('h2', {}, 'Terms of use'), h('.trms', { tabIndex: 0 }, parts(t.terms)), btn('Back', 'left', () => d.remove(), '.soft'))); document.body.append(d); d.querySelector('.trms').focus({ preventScroll: true }); });
export const termsPage = safe(async () => { const t = await api('GET', 'terms'); page('Terms of use', null, parts(t.terms), !G.app.me() && mySwitch(t.rides)); });

/* ---------- the rides ---------- */
const CUT = 100, LONG = 600, SLOW = 2.2; let ride = null;
const far = (a, b) => distance(a[0], a[1], b[0], b[1]), long = L => L.reduce((s, p, i) => i ? s + far(L[i - 1], p) : 0, 0);
// L without its first 100 metres, along the road and also straight.
const cut = L => { let m = 0, i = 0; while (++i < L.length) { m += far(L[i - 1], L[i]); if (m >= CUT && far(L[0], L[i]) >= CUT) return L.slice(i); } return []; };
function send(L) {
  const m = long(L); if (L.length < 10 || L.length > 400 || m < 160 || m > 1400) return; let t = 0; for (let i = 1; i < L.length; i++) t += Math.min(12, L[i][2] - L[i - 1][2]); if (m / Math.max(1, t) < SLOW) return;
  api('POST', 'rides', { p: L.map(p => p.slice(0, 2)) }, { silent: true }).catch(() => {});
}
function end() { const R = ride; ride = null; if (!R || !R.go) return; send(cut([...R.L].reverse()).reverse()); }
export function rideAt(n) {
  if (!rides() || !accepted() || document.hidden) return ride = null; if (n.acc > 25) return; const q = [+n.lat.toFixed(5), +n.lng.toFixed(5), n.t / 1000];
  if (!ride) return ride = { L: [q] }; const l = ride.L.at(-1), d = far(l, q), s = q[2] - l[2]; if (d < 5) { if (s > 120) { end(); ride = { L: [q] }; } return; } if (d > 110 || s > 120 || d / Math.max(.5, s) > 35) { end(); return ride = { L: [q] }; }
  ride.L.push(q); if (!ride.go) { const L = cut(ride.L); if (L.length) { ride.L = L; ride.go = true; } return; }
  // One piece, then a gap of 30 to 80 metres. The last 100 metres always wait.
  if (long(ride.L) > LONG + CUT + 80) { let m = 0, i = 0; while (m < LONG) m += far(ride.L[i], ride.L[++i]); send(ride.L.slice(0, i + 1)); const gap = 30 + Math.random() * 50; m = 0; while (m < gap && i < ride.L.length - 1) m += far(ride.L[i], ride.L[++i]); ride.L = ride.L.slice(i); }
}
export const rideEnd = () => end();
document.addEventListener('visibilitychange', () => { if (document.hidden) end(); });
