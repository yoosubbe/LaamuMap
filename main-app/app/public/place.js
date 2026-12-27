// "Set map position": the pin stays in the middle of the screen and the map moves under it.
import { $, h, put, icon, api, toast, card, item, tag, btn, ask, safe, page, closePage, num, when } from './ui.js';
import { M, view, pad, kick, flyTo, toScreen, toMap, title, show } from './map.js';
import { okPlace, distance } from './geo.js';
import { G } from './layers.js';
import { real } from './corner.js';
import { able, solve, sameAs, exact, again, onMap, draw, showMe, HELP } from './where.js';
let X = null; const HOLD = 20000;
// The pin never moves by itself, also not when a message opens below. Otherwise the chosen spot would shift.
const spot = () => [Math.round((innerWidth + pad.l) / 2), Math.round(innerHeight * .44)];
// A plot corner right under the pin is used exactly. Anywhere else the pin itself counts.
function corner() { if (view.k < .9) return null; const [px, py] = X.at, [x, y] = toMap(px, py), r = 15 / view.k; let b = null, bd = r; for (const s of M.shapes) if (x > s.x0 - r && x < s.x1 + r && y > s.y0 - r && y < s.y1 + r) for (const v of real(s)) { const d = Math.hypot(v[0] - x, v[1] - y); if (d < bd) { bd = d; b = v; } } return b; }

export async function enter() {
  X = { L: [], S: null, now: null, why: able() ? null : 'Location only works on the https address.', got: [], till: 0, at: [innerWidth / 2, innerHeight / 2], moved: false, last: null }; document.body.classList.add('placing');
  const pin = h('', { id: 'ppin', 'aria-hidden': 'true' }); pin.innerHTML = '<svg width="46" height="60" viewBox="0 0 46 60"><path d="M23 59C21 44 3 40 3 22a20 20 0 0 1 40 0c0 18-18 22-20 37z" fill="#b3261e" stroke="#fff" stroke-width="3"/><circle cx="23" cy="22" r="7.500" fill="#fff"/></svg><i></i><b>On a corner</b><svg class="rg" width="150" height="150" viewBox="0 0 150 150"><circle cx="75" cy="75" r="66" fill="none" stroke="#fff" stroke-width="12"/><circle cx="75" cy="75" r="66" fill="none" stroke="#0b8f5a" stroke-width="9" stroke-linecap="round" stroke-dasharray="415" stroke-dashoffset="415" transform="rotate(-90 75 75)"/></svg>';
  document.body.append(h('', { id: 'pbar' }), pin, h('', { id: 'pbot' })); M.paintOver = dots; M.grab = () => X?.till ? { move() {} } : null; M.wheel = () => !!X?.till; screen();
  if (able()) exact(heard); await reload();
}
export function leave() { if (!X) return; clearInterval(X.clock); X = null; exact(null); M.focus = M.paintOver = M.grab = M.pinch = M.wheel = null; for (const i of ['pbar', 'ppin', 'pbot']) $(i)?.remove(); document.body.classList.remove('placing'); draw(); G.app.room(); }
const reload = safe(async () => { const { points } = await api('GET', 'points'); if (!X) return; X.L = points; X.S = solve(points); G.tmp = X.S?.P ?? null; draw(); screen(); follow(); });
function heard(p, e) {
  if (!X) return; if (!p) { X.no = e.code === 1; if (X.no) X.now = null; X.why = e.code === 1 ? `${HELP} Allow it in the phone settings.` : X.now ? null : 'No GPS yet. Go outside and wait a moment.'; return screen(); }
  X.why = null; X.no = false; X.now = p; if (X.till) { if (X.got.at(-1)?.t !== p.t) X.got.push(p); } else { screen(); follow(); }
}
// With two points the map already knows about where he is, and comes along until he moves it himself.
function follow(force) {
  if (!X || X.till || document.body.classList.contains('paged') || !X.now || X.now.acc > 60 || X.moved && !force) return; const q = onMap(X.now); if (!q) return; if (!force && X.last && distance(X.last.lat, X.last.lng, X.now.lat, X.now.lng) < 6) return;
  const b = M.edge; if (b && (q[0] < b.x0 - 300 || q[0] > b.x1 + 300 || q[1] < b.y0 - 300 || q[1] > b.y1 + 300)) return; X.last = X.now; X.moved = false; const k = Math.max(view.k, 2), [px, py] = X.at, c = toMap(innerWidth / 2, innerHeight / 2), o = toMap(px, py), f = view.k / k; flyTo({ x: q[0] - (o[0] - c[0]) * f, y: q[1] - (o[1] - c[1]) * f, k });
}
export const touched = () => { if (X && !X.till) { X.moved = true; if (X.saved) { X.saved = null; } tools(); } };
function dots(g) { if (!X) return; g.textAlign = 'center'; g.textBaseline = 'middle'; X.L.forEach((p, i) => { const [x, y] = toScreen(p.x, p.y); g.beginPath(); g.arc(x, y, 13, 0, 7); g.fillStyle = X.S?.bad === i ? '#a85b00' : '#435d70'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '700 13px Figtree,sans-serif'; g.fillText(i + 1, x, y + .5); }); }
// Runs with every picture of the map.
export function placeTick() { if (!X) return; const a = spot(); X.at = a; M.focus = a; const e = $('ppin'); if (!e) return; e.style.transform = `translate(${a[0]}px,${a[1]}px)`; if (X.till) return; const c = X.corner = corner(); e.classList.toggle('cor', !!c); if (c) { const [x, y] = toScreen(...c); e.children[1].style.transform = `translate(${x - a[0]}px,${y - a[1]}px)`; } }

const next = () => { const n = X.L.length, S = X.S; return n === 0 ? 'Zoom in. Put the pin where you stand.' : n === 1 ? 'Go far away, to the other end' : n === 2 ? 'Now a place in the middle' : 'One more makes it better'; };
function screen() {
  if (!X) return; const f = X.now, n = X.L.length + 1, lv = f?.acc <= 15 ? 'ok' : 'wn', left = Math.max(0, Math.ceil((X.till - Date.now()) / 1000));
  // Only what changed is drawn again, so a finger on a button never loses it.
  const enough = X.L.length > 2 && X.S?.good && !X.till, k1 = `${n} ${!!X.till} ${X.L.length} ${enough}`, bar = $('pbar'); if (bar.dataset.k !== k1) { bar.dataset.k = k1; put(bar, h('div', {}, h('b', {}, enough ? `${X.L.length} points, all good` : n <= 3 ? `Point ${n} of 3` : `Point ${n}`), h('small', {}, X.till ? 'Stand still. Hold the phone in the open.' : enough ? 'Use them now, or measure more' : next())), h('span.gp'), X.L.length > 0 && !X.till && h('button.rb.grey', { type: 'button', 'aria-label': 'See the points', onclick: () => pointsPage(() => closePage()) }, icon('list', 18)), h('button.rb.grey', { type: 'button', 'aria-label': 'Leave Set location', onclick: () => X?.till ? stopped('Stopped') : G.app.mode('view') }, icon('x', 18))); }
  const gp = bar.querySelector('.gp'); gp.className = 'gp ' + lv; put(gp, icon('target', 15), f ? `GPS ${num(Math.round(f.acc))} m` : 'GPS...');
  const S = X.S, ready = S && X.L.length > 2 && !X.till, far = S && S.wide < 800, msg = X.why ? ['warn', X.why] : f?.acc > 300 ? ['warn', 'Only a rough place. Turn on "Precise Location" for your browser in the phone settings.'] : ready && !S.good ? ['warn', S.bad !== null ? `Point ${S.bad + 1} does not fit the others. Open the list and remove it.` : X.L.length < 4 ? `The points are ${Math.round(S.worst)} m off. Add one more to find the wrong one.` : `The points are up to ${Math.round(S.worst)} m off. Open the list to check them.`] : far && !X.till ? ['warn', `Your points are only ${Math.round(S.wide)} m from each other. Go further away.`] : X.saved ? ['good', X.saved] : ready && !sameAs(S, G.place) ? ['good', `The points agree within ${Math.max(1, Math.round(S.worst))} m`] : null;
  const use = ready && !sameAs(S, G.place), retry = X.no && able(), dead = !retry && (!f || f.acc > 30 || X.till > 0), label = X.till ? left ? `Measuring, ${left} seconds` : 'Saving' : retry ? 'Try again' : !f ? 'Waiting for GPS' : f.acc > 30 ? 'GPS is too weak here' : 'I am here';
  const k2 = JSON.stringify([msg, use && S.good, use, dead, label]); if ($('pbot').dataset.k === k2) return tools(); $('pbot').dataset.k = k2;
  const here = h('button.btn' + (use && S.good ? '.soft' : ''), { type: 'button', disabled: dead, onclick: retry ? () => { X.no = false; X.why = null; screen(); exact(heard); } : collect }, icon(X.till ? 'clock' : 'check'), label);
  put($('pbot'), h('', { id: 'ptool' }), msg && h('.sv.' + msg[0], {}, h('i', {}, icon(msg[0] === 'good' ? 'check' : 'warn', 20)), h('span', {}, msg[1])), use && btn('Use this location', 'check', useIt(S), S.good ? '' : '.soft'), here); tools(); G.app.room(); kick();
}
const tools = () => { const e = $('ptool'), k = String(!!(X && X.moved && !X.till && X.now && onMap(X.now))); if (e && e.dataset.k !== k) { e.dataset.k = k; put(e, X && X.moved && !X.till && X.now && onMap(X.now) && h('button.chip', { type: 'button', onclick: () => follow(true) }, icon('pin', 16), 'Go to my place')); G.app.room(); } };
const useIt = S => safe(async () => { if (!S.good && !await ask('Use it anyway?', S.bad !== null ? 'One point does not fit the others. Removing it first gives a better map.' : 'The points do not agree well.', 'Use it', 'Go back')) return; await api('PUT', 'place', { place: S.P, how: 'gps' }); await closePage(true); await G.app.mode('view'); await G.app.reload(); showMe(); toast('Saved. The whole app uses this location now.'); });
const stopped = t => { if (!X) return; clearInterval(X.clock); X.till = 0; X.got = []; $('ppin')?.classList.remove('run'); screen(); toast(t); };
function collect() {
  const c = corner() ?? toMap(...X.at); X.got = []; X.saved = null; X.till = Date.now() + HOLD; const e = $('ppin'), ring = e.querySelector('.rg circle:last-child'); e.classList.add('run'); M.pinch = () => {}; screen(); let n = 0;
  X.clock = setInterval(safe(async () => {
    if (!X) return; const left = X.till - Date.now(); ring.setAttribute('stroke-dashoffset', String(Math.max(0, 415 * left / HOLD))); if (++n % 5 === 0) again(); if (left > 0) { if (n % 5 === 0) screen(); return; } clearInterval(X.clock); M.pinch = null; screen();
    const L = X.got.filter(p => p.acc <= 30); if (L.length < 3) return stopped('Not enough GPS checks. Go to a more open place and try again.');
    // Better checks count more. Checks far from the middle are left out.
    const mean = L => { let a = 0, b = 0, w = 0; for (const p of L) { const k = 1 / Math.max(3, p.acc) ** 2; a += p.lat * k; b += p.lng * k; w += k; } return { lat: a / w, lng: b / w }; }, m0 = mean(L), D = L.map(p => distance(m0.lat, m0.lng, p.lat, p.lng)), mid = [...D].sort((a, b) => a - b)[D.length >> 1]; if (Math.max(...D) > 40 || mid > 15) return stopped('You moved while measuring. Stand still and try again.');
    const K = L.filter((_, i) => D[i] <= Math.max(4, mid * 2.5)), acc = K.reduce((s, p) => s + p.acc, 0) / K.length; let nb = null, nd = 1e9; for (const u of M.units) if (u.en || u.dv) { const d = Math.hypot(u.cx - c[0], u.cy - c[1]); if (d < nd) { nd = d; nb = u; } }
    for (let i = 0; ; i++) try { await api('POST', 'points', { x: c[0], y: c[1], ...mean(K), acc, near: nb ? title(nb) : '' }); break; } catch (e) { if (e.status || i > 3 || !X) return stopped(e.message); await new Promise(r => setTimeout(r, 2000)); }
    if (!X) return; $('ppin').classList.remove('run'); X.till = 0; X.got = []; X.saved = `Point ${X.L.length + 1} saved. ${['Go to the other end of the island now.', 'Now go to a place in the middle.'][X.L.length] ?? ''}`; X.moved = false; X.last = X.now; try { navigator.vibrate?.(60); } catch {} await reload();
  }), 200);
}

/* ---------- the list of points ---------- */
let back = null; export const pointsPage = safe(async from => {
  if (typeof from === 'function') back = from; const { points: L, before } = await api('GET', 'points'), S = solve(L), now = okPlace(G.place) ? G.place : null, redo = async () => { if (X) await reload(); await pointsPage(); }, same = sameAs(S, now);
  page('Map location', { sub: 'Set with your phone, without Google', ...(back && { back }) }, card(item('pin', now ? same ? 'The map uses these points' : 'The map has a location' : 'Not set yet', now ? same ? 'Nothing more to do' : L.length ? 'The points below are not used yet' : 'You can set it again with points' : 'Measure 3 or 4 places around the island', now && same ? tag('In use', 'ok') : null)),
    h('h3', {}, `Points, ${L.length}`), L.length ? card(L.map((p, i) => item('pin', `Point ${i + 1}${p.near ? `, near ${p.near}` : ''}`, `${when(p.at)}, accuracy ${Math.round(p.acc)} m${S && L.length > 2 ? `, off by ${num(Math.round(S.off[i]))} m` : ''}`, S && L.length > 2 ? S.bad === i || S.bad === null && S.off[i] > 15 ? tag('Check', 'wn') : tag('Fits', 'ok') : null, () => onePoint(p, i, redo)))) : h('p.none', {}, 'No points yet.'),
    S && L.length > 2 && (S.bad !== null ? h('.note.warn', {}, icon('warn', 20), h('span', {}, `Point ${S.bad + 1} does not fit the others. Remove it, or measure it again.`)) : S.good && h('.note.good', {}, icon('check', 20), h('span', {}, `The points agree within ${Math.max(1, Math.round(S.worst))} m`))),
    S && !same && btn('Use this location', 'check', useIt(S)), btn(L.length ? 'Measure another point' : 'Start', 'pin', async () => { await closePage(true); await G.app.mode('place'); }, S && !same ? '.soft' : ''),
    h('.note', {}, h('span', {}, 'Choose open places far from each other: both ends of the island and one in the middle. Road crossings are easy to find on the map.')),
    (before || now) && h('.two', {}, before && btn('Earlier location', 'undo', safe(async () => { await api('PUT', 'place', { back: true }); await G.app.reload(); toast('The earlier location is back'); await redo(); }), '.soft'), now && btn('Remove location', 'trash', safe(async () => { if (!await ask('Remove the location?', 'The blue dot and the lengths stop working. The points stay here.', 'Remove', 'Keep it', true)) return; await api('PUT', 'place', { place: null }); await G.app.reload(); await redo(); }), '.soft.redt')));
});
const onePoint = (p, i, redo) => page(`Point ${i + 1}`, { back: () => pointsPage(), sub: p.near ? `Near ${p.near}` : '' }, card(item('clock', when(p.at), p.by ? `Measured by ${p.by}` : null), item('target', `Accuracy ${Math.round(p.acc)} m`, `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`)), btn('Show on the map', 'map', async () => { await closePage(true); await G.app.mode('place'); touched(); show({ cx: p.x, cy: p.y, x0: p.x - 60, x1: p.x + 60, y0: p.y - 60, y1: p.y + 60 }, { min: 1.4, max: 2.4 }); }, '.soft'), btn('Remove this point', 'trash', safe(async () => { if (!await ask('Remove this point?', 'You can measure it again.', 'Remove', 'Keep it', true)) return; await api('PUT', 'points/' + p.id, {}); toast('Removed'); await redo(); }), '.soft.redt'));
