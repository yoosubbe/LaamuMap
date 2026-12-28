// Which way the phone points, and the map that turns with it.
import { $, h, put, icon, toast } from './ui.js';
import { M, view, kick, near, angle, turnTo, straight, rest, canTurn, leading, startLead, setLead, endLead } from './map.js';
import { okPlace } from './geo.js';
import { G } from './layers.js';

/* ---------- the compass ---------- */
const DO = window.DeviceOrientationEvent, asks = typeof DO?.requestPermission === 'function' && !('ondeviceorientationabsolute' in window), RAD = Math.PI / 180;
let on = false, state = asks ? 'ask' : 'yes', H = null, shown = null, t0 = 0, gps = null, path = null, want = false;
// Only an iPhone has to be asked. Android phones answer at once.
// Works with the phone lying flat and held up: the top edge and the back of the phone point the same way.
export function pointing(e) {
  const c = e.webkitCompassHeading; if (Number.isFinite(c)) return e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > 50 ? null : c * RAD;
  if (e.alpha == null || e.beta == null || e.type === 'deviceorientation' && !e.absolute) return undefined; const a = e.alpha * RAD, b = e.beta * RAD, g = (e.gamma ?? 0) * RAD, s = Math.sin, k = Math.cos;
  const x = -s(a) * k(b) - k(a) * s(g) - s(a) * s(b) * k(g), y = k(a) * k(b) - s(a) * s(g) + k(a) * s(b) * k(g); return Math.hypot(x, y) < .15 ? undefined : Math.atan2(x, y);
}
function hear(e) {
  let v = pointing(e); if (v === undefined) return; if (v === null) { H = null; return apply(); } v += (screen.orientation?.angle ?? window.orientation ?? 0) * RAD;
  const now = performance.now(), k = 1 - Math.exp(-Math.min(200, now - t0) / 130); t0 = now; H = H === null ? near(v) : near(H + near(v - H) * k); if (shown === null || Math.abs(near(H - shown)) > .02) { shown = H; apply(); }
}
const KIND = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
function listen() { const go = want && !document.hidden && state === 'yes' && !!DO && (G.ok('dir') || G.ok('follow')); if (go === on) return; on = go; if (go) addEventListener(KIND, hear); else { removeEventListener(KIND, hear); H = shown = null; apply(); } }
document.addEventListener('visibilitychange', listen);
// An iPhone asks for the compass, only right after a tap, and forgets the answer when the app is closed. So nothing asks by itself:
// the map turns the way someone moves, and only the button "Turn with the compass" asks.
const askMotion = () => DO.requestPermission().then(r => { state = r === 'granted' ? 'yes' : 'no'; listen(); }).catch(() => {});
export const byMoving = () => state !== 'yes';
export function compassButton() {
  const on = state === 'ask' && isTurning() && !document.body.classList.contains('guide'), b = $('cmpa'); if (!on) return b?.remove(); if (b) return;
  $('low').prepend(h('button', { type: 'button', id: 'cmpa', onclick: async () => { await askMotion(); compassButton(); if (state !== 'ask') toast(state === 'yes' ? 'The map turns with the compass' : 'The map still turns the way you move'); } }, icon('spin', 18), 'Turn with the compass'));
}
export const compass = go => { want = go; if (!go) { gps = null; M.head = null; if (leading()) endLead(); } listen(); };
// On a motorbike the way someone moves says more than the compass beside the engine.
export const course = (a, v) => { gps = Number.isFinite(a) && v > .8 ? { a: a * RAD, v, t: Date.now() } : gps && Date.now() - gps.t > 6000 ? null : gps; apply(); };
const facing = () => { const g = gps && Date.now() - gps.t < 6000 ? gps : null; return g && g.v > 3 ? g.a : H ?? g?.a ?? null; };
const base = () => okPlace(G.place) ? Math.atan2(G.place.b, G.place.a) : 0;
// While someone is guided, the road itself says what is ahead when nothing else does.
export const roadAhead = a => { path = a; apply(); };
// Only the small light beside the dot turns: eight times a second is enough, however often the compass speaks.
let waitT = null; const soon = () => { waitT ??= setTimeout(() => { waitT = null; kick(); }, 120); };
function apply() { const f = facing(), a = f === null ? null : near(f - base()); M.head = G.ok('dir') ? a : null; const b = a ?? path; if (leading() && turning && (b !== null || !G.ok('follow') || !byMoving())) setLead({ to: G.ok('follow') && b !== null ? near(-b) : null }); else return soon(); kick(); } // Standing still says nothing about the way, so the map stays as it is.

/* ---------- the map comes along ---------- */
let turning = false; export const isTurning = () => turning && leading();
// The map follows and stays straight.
export const along = () => { if (!M.me) return false; turning = false; startLead({ k: view.k < .9 ? 1.4 : view.k, to: null }); G.app.look(); return true; };
// One tap: the map follows at once, and turns as soon as the phone says which way it points.
// true: it turns. false: it only follows. null: someone moved the map or tapped again before that.
export async function come() {
  if (!along()) return null; if (!G.ok('follow') || !canTurn()) return false; if (byMoving()) { turning = true; apply(); G.app.look(); return true; }
  for (let i = 0; i < 8 && facing() === null && leading() && !turning && state === 'yes'; i++) await new Promise(r => setTimeout(r, 200));
  if (!leading() || turning) return null; if (facing() === null) return false; turning = true; apply(); G.app.look(); return true;
}
export const canFollow = () => G.ok('follow') && canTurn() && (byMoving() || facing() !== null);
export async function follow(k) {
  if (!byMoving() && facing() === null && path === null) { await new Promise(r => setTimeout(r, 700)); if (facing() === null && path === null) return toast('This phone does not say which way it points'), false; }
  if (!M.me) return false; turning = true; startLead({ k: k ?? (view.k < 1.2 ? 1.8 : view.k) }); apply(); G.app.look(); return true;
}
export const unfollow = () => { turning = false; endLead(); straight(); };
M.unled = () => G.app?.look();

/* ---------- the buttons ---------- */
let rose = null, turned = '';
export const turnButtons = () => {
  const b = h('button', { type: 'button', id: 'cmpb', hidden: true, 'aria-label': 'Make the map straight', onclick: () => { endLead(); straight(); } }); b.innerHTML = '<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><g><path d="M15 3l4.500 12h-9z" fill="#c8321f"/><path d="M15 27l4.500-12h-9z" fill="#8a97a1"/></g></svg>'; rose = b.querySelector('g'); turned = '';
  return [b, h('button', { type: 'button', id: 'rotb', 'aria-label': 'Turn the map', title: 'Turn the map. You can also hold Shift and drag.', hidden: !G.ok('turn'), onclick: () => { endLead(); turnTo((Math.round(angle() / (Math.PI / 4)) + 1) * Math.PI / 4); } }, icon('spin', 21))];
};
// Runs with every picture of the map. The red end always shows north.
export function turnTick() { const b = $('cmpb'); if (!b) return; const a = angle(), off = M.layer !== 'my' || Math.abs(near(a - rest())) < .004; if (b.hidden !== off) { b.hidden = off; G.app.look(); } const r = `rotate(${((a - base()) / RAD).toFixed(1)} 15 15)`; if (!off && r !== turned) { turned = r; rose.setAttribute('transform', r); } }
