// Where the person stands, shown on the drawing. The position never leaves the phone,
// except when someone with the right measures a point for the map itself.
import { $, h, put, icon, toast, store, btn } from './ui.js';
import { M, view, kick, flyTo, toScreen, setMe, leading, atStart, NEAR } from './map.js';
import { okPlace, fromLl, llToWorld, toWorld, fit, metresPerUnit, distance } from './geo.js';
import { G } from './layers.js';
import { compass, course, byMoving, compassButton, canFollow, follow, unfollow, along, come, isTurning } from './turn.js';
import { step } from './way.js';
export const able = () => isSecureContext && 'geolocation' in navigator;
export const HELP = 'Location is turned off for this site.';
const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1, STEPS = apple ? ['Open the phone Settings, then Privacy & Security, then Location Services. Turn it on, also for your browser.', 'In the browser, open the page menu beside the web address, then Website Settings, and set Location to Allow.', 'Come back here and tap "Try again".'] : ['Turn on Location on the phone or computer.', 'Tap the sign left of the web address, open Permissions, and allow Location.', 'Come back here and tap "Try again".'];

/* ---------- the GPS itself ---------- */
// Exact while the person moves. After a minute in one place it only looks now and then, which saves the battery.
let id = null, timer = null, fix = null, rest = null, checks = 0, want = false, precise = false, wantCentre = false, wantFol = false, first = true, said = false, tell = null, busy = false;
const clear = () => { if (id !== null) navigator.geolocation.clearWatch(id); clearInterval(timer); id = timer = null; };
// The way someone moves. A phone that does not say it itself: from one place to the next, when they are clearly apart.
let was = null;
function moving(c, n) {
  if (Number.isFinite(c.heading) && c.speed > 0) { was = n; return course(c.heading, c.speed); } if (!was || n.t - was.t > 30000) { was = n; return course(null, 0); }
  // The first places are rough and jump. That is no walking.
  if (n.acc > 30 || was.acc > 30) { if (n.acc < was.acc) was = n; return course(null, 0); }
  const d = distance(was.lat, was.lng, n.lat, n.lng), s = (n.t - was.t) / 1000; if (d < Math.max(8, n.acc, was.acc)) return course(null, 0); const from = was; was = n; if (d / s > 40) return course(null, 0);
  // At most 3 metres a second, so a compass that works counts more than this.
  const r = Math.PI / 180, y = (n.lng - from.lng) * Math.cos(n.lat * r); course((Math.atan2(y, n.lat - from.lat) / r + 360) % 360, Math.min(3, d / s));
}
const got = p => {
  const n = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() }; if (!want) return; moving(p.coords, n);
  const d = rest ? distance(rest.lat, rest.lng, n.lat, n.lng) : 1e9;
  if (timer !== null) { if (d > 25 && d > n.acc) { fix = n; rest = n; watch(); } else if (n.acc < fix.acc) fix = n; }
  else { fix = n; if (d > Math.max(12, Math.min(40, n.acc))) rest = n; else if (n.t - rest.t > 60000 && !precise && !busy) sleep(); }
  draw(); tell?.(n);
};
const bad = e => { if (e.code === 1) { const was = want; stopIt(); store.set('loc', 'no'); if (was) tell?.(null, e); if (was && !precise && !$('ovl')) refused(); } else tell?.(null, e); };
function watch() { clear(); if (!document.hidden) id = navigator.geolocation.watchPosition(got, bad, { enableHighAccuracy: true, maximumAge: precise ? 0 : 3000, timeout: 30000 }); }
function sleep() { clear(); checks = 0; timer = setInterval(() => { if (!document.hidden) navigator.geolocation.getCurrentPosition(got, () => {}, { enableHighAccuracy: ++checks % 3 === 0, maximumAge: 10000, timeout: 15000 }); }, 20000); }
export const running = () => want;
export function startIt() { if (want) return; want = true; rest = null; watch(); compass(true); look(); }
export const stopIt = () => { clear(); want = false; fix = null; setMe(null); compass(false); look(); };
// While the map turns along or shows the way, the GPS never rests.
export const awake = on => { busy = on; if (on && want && timer !== null) { rest = null; watch(); } };
document.addEventListener('visibilitychange', () => { if (!want) return; if (document.hidden) clear(); else { rest = null; watch(); } });
// While points are measured the GPS never rests. listen gets every place that arrives.
export function exact(listen) { precise = !!listen; tell = listen ?? null; if (listen) { store.set('loc', 'yes'); off = 0; if (want) { rest = null; watch(); if (fix) listen(fix); } else startIt(); } else G.tmp = null; }
export const again = () => { if (want && document.visibilityState === 'visible') navigator.geolocation.getCurrentPosition(got, () => {}, { enableHighAccuracy: true, maximumAge: 0, timeout: 8000 }); };

/* ---------- the blue dot ---------- */
const place = () => okPlace(G.tmp) ? G.tmp : okPlace(G.place) ? G.place : null;
export const onMap = f => { const p = place(); return p && f ? fromLl(p, f.lat, f.lng) : null; };
export function draw() {
  const p = place(); if (!p || !fix) return setMe(null); const [x, y] = fromLl(p, fix.lat, fix.lng), u = metresPerUnit(p), b = M.edge, e = 1500 / u, out = b && (x < b.x0 - e || x > b.x1 + e || y < b.y0 - e || y > b.y1 + e);
  G.away = !!out; setMe(out ? null : { x, y, r: Math.min(fix.acc, 400) / u }); step(); if (M.me && G.app.autoFollow()) along(); if (out && wantCentre) { wantCentre = false; toast(`You are not in ${G.app.location} now, so the map cannot show you.`); }
  if (first && (M.me || out)) { first = false; if (M.me && !wantCentre && atStart()) centre(); }
  if (M.me && wantCentre) { wantCentre = false; wantFol ? withMe() : centre(); wantFol = false; } if (M.me && fix.acc > 300 && !said) { said = true; toast('Only a rough place. Turn on "Precise Location" for your browser.'); } kick();
}
const centre = () => flyTo({ x: M.me.x, y: M.me.y, k: view.k < .6 ? NEAR : view.k });

/* ---------- the button on the map ---------- */
let off = 0, back = null; // off: until when a signed-in person switched it off. 1 means until the map is opened again.
const offNow = () => off === 1 || off > Date.now(), mine = () => G.app.can('map') && !G.app.offline();
const look = () => { compassButton(); if (busy && !leading() && !document.body.classList.contains('guide')) awake(false); const b = $('locb'); if (!b) return; const T = isTurning(), L = leading(), k = `${want}${L}${T}`; if (b.dataset.k === k) return; b.dataset.k = k; b.classList.toggle('on', want); put(b, icon(T ? 'nav' : L ? 'target' : want ? 'pin' : 'pinoff', 20)); b.setAttribute('aria-label', T ? 'Stop following me' : L ? 'Turn the map with me' : want ? 'Follow me' : 'Location is off. Turn it on.'); };
const turns = () => byMoving() ? 'The map turns the way you move' : 'The map turns with you';
const withMe = async () => { const t = await come(); if (t === null) return; if (t) awake(true); toast(t ? turns() : 'The map follows you'); };
export const locButton = () => h('button', { type: 'button', id: 'locb', hidden: true, onclick: async () => {
  if (!okPlace(G.place)) return mine() ? G.app.mode('place') : null; if (!want) { off = 0; store.set('locoff', ''); wantCentre = wantFol = true; return (await state()) === 'granted' ? go() : question(); }
  if (!M.me) { wantCentre = wantFol = true; again(); return fix ? draw() : toast('Looking for your place. Go outside if it takes long.'); }
  // One tap: the map follows and turns with me. The next one stops it. A phone that does not say which way it points only follows.
  const guide = document.body.classList.contains('guide'); if (isTurning()) { awake(false); return unfollow(); } again();
  if (!leading() && !guide) return withMe();
  if (guide || canFollow()) { if (await follow()) { awake(true); if (!guide) toast(turns()); return; } }
  unfollow(); toast('The map stays here');
} });
export const locLook = () => look();
export function locReady() { const b = $('locb'); if (b) b.hidden = !G.ok('me') || !able() || !okPlace(G.place) && !mine(); look(); if (want) draw(); }
export const locOff = () => { tell = null; precise = false; G.tmp = null; close(); if (want) stopIt(); };
const state = async () => { try { return (await navigator.permissions.query({ name: 'geolocation' })).state; } catch { return 'prompt'; } };
const go = () => { store.set('loc', 'yes'); startIt(); };

/* ---------- asking ---------- */
const close = () => $('ovl')?.remove();
function box(t, ...kids) { close(); const d = h('', { id: 'ovl', role: 'dialog', 'aria-label': t, tabIndex: -1 }, h('div', {}, h('.cir', {}, icon('pin', 30)), h('h2', {}, t), kids)); document.body.append(d); (d.querySelector('button') ?? d).focus({ preventScroll: true }); return d; }
export const locate = async () => { off = 0; store.set('locoff', ''); (await state()) === 'granted' ? go() : question(); };
export const locPause = () => { if (want) return pause(); off = 0; store.set('locoff', ''); wantCentre = true; locate(); };
const must = () => !G.app.me() && G.needLoc !== false, signIn = () => !G.app.me() && h('button.link', { type: 'button', onclick: () => { close(); G.app.signIn(); } }, 'Sign in instead');
// The phone asks its own question after this one. No page can skip that.
function question() { box('Show where you are?', h('p', {}, 'The map shows your place, so you find houses faster. Your location stays on your phone. Nobody else can see it.'), btn('Allow location', 'check', wait), !must() && btn('Not now', null, () => { off = 1; wantCentre = false; close(); }, '.soft'), must() && signIn()); }
function wait() {
  const d = box('Looking for your place', h('p', {}, 'If the phone asks, choose "Allow".')), end = () => { clearTimeout(t); if (tell === hear) tell = null; if (d.isConnected) d.remove(); }, hear = (p, e) => { if (p || e.code !== 1) return end(); end(); refused(); }, t = setTimeout(end, 45000); tell = hear; wantCentre = true; go();
}
function refused() { const m = must(); if (!m && !G.app.me()) { off = 1; } box('Location is turned off', h('ol.stps', {}, STEPS.map(s => h('li', {}, s))), btn('Try again', 'check', wait), m ? signIn() : btn('Continue without it', null, () => { off = 1; close(); }, '.soft')); }
function pause() { const set = t => () => { off = t; store.set('locoff', t === 1 ? '' : String(t)); stopIt(); close(); plan(); toast(t === 1 ? 'Off until you open the map again' : 'Off for 1 hour'); }; box('Turn off location for now?', h('p', {}, 'This saves battery. It comes back on by itself.'), btn('For 1 hour', 'clock', () => set(Date.now() + 36e5)()), btn('Until I open the map again', null, set(1), '.soft'), btn('Keep it on', null, close, '.soft')); }
const plan = () => { clearTimeout(back); if (off > 1) back = setTimeout(() => { off = 0; store.set('locoff', ''); if (!document.hidden) locAsk(); }, Math.max(1000, off - Date.now())); };
// Every time the map opens. Allowed before: it simply starts.
export async function locAsk() {
  if (!G.ok('me') || !able() || !okPlace(G.place) || want) return; const t = Number(store.get('locoff')) || 0; if (G.app.me() && t > Date.now()) off = t; if (G.app.me() && offNow()) return plan();
  const s = await state(); if (want || $('cover').firstChild) return; if (s === 'granted') return go(); if (s === 'denied') return must() ? refused() : undefined; store.get('loc') === 'yes' ? wait() : question(); if (store.get('loc') === 'yes') wantCentre = false;
}

/* ---------- placing the whole drawing with measured points ---------- */
const pair = p => [p.x, p.y, ...llToWorld(p.lat, p.lng)], gap = (P, p) => { const w = toWorld(P, p.x, p.y), q = llToWorld(p.lat, p.lng); return Math.hypot(w[0] - q[0], w[1] - q[1]) / Math.hypot(P.a, P.b) * metresPerUnit(P, p.x, p.y); };
// Finds the best position. With four points or more, one bad point can be told from the good ones.
export function solve(L) {
  const P = L.length > 1 ? fit(L.map(pair)) : null; if (!okPlace(P)) return null; const off = L.map(p => gap(P, p)), worst = Math.max(...off); let bad = null;
  if (L.length > 3 && worst > 10) { const T = L.map((p, i) => { const R = L.filter((_, j) => j !== i), Q = fit(R.map(pair)); return okPlace(Q) ? { i, in: Math.max(...R.map(r => gap(Q, r))), out: gap(Q, p) } : null; }).filter(Boolean).sort((a, b) => a.in - b.in)[0]; if (T && T.out > 15 && T.in < worst * .6) bad = T.i; }
  let wide = 0; for (const a of L) for (const b of L) wide = Math.max(wide, distance(a.lat, a.lng, b.lat, b.lng)); return { P, off, worst, bad, wide, good: bad === null && worst <= 15 };
}
export const sameAs = (S, now) => !!S && okPlace(now) && Math.abs(now.a - S.P.a) < 1e-12 && Math.abs(now.tx - S.P.tx) < 1e-9 && Math.abs(now.ty - S.P.ty) < 1e-9;
export const showMe = () => { wantCentre = true; off = 0; want ? draw() : go(); };
