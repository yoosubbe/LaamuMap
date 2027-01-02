// Requests about the map: the pin that shows a place, a door or a closed road, the photo, and the number to follow it.
import { $, h, put, icon, api, toast, store, card, item, tag, btn, form, input, ask, safe, shrink, clean, page, closePage, when } from './ui.js';
import { M, find, title, toScreen, toMap, hit, unitOf, partsOf, select, flyTo, show, view, pad, kick, boxOf } from './map.js';
import { G } from './layers.js';
import { able, running, locate } from './where.js';
import { okPlace } from './geo.js';
import { withRobot } from './robot.js';
const nice = n => `${n.slice(0, 3)} ${n.slice(3)}`, day = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }), plus = n => new Date(Date.now() + 5 * 36e5 + n * 864e5).toISOString().slice(0, 10);
export const WHAT = { name: ['pen', 'new name'], place: ['pin', 'new place'], door: ['door', 'door'], road: ['road', 'Closed road'] };

/* ---------- sending ---------- */
// One or two photos that go along. Only people who check requests see them.
export function photoAdder(redraw) {
  const L = [], box = h('.pha'), file = h('input', { type: 'file', accept: 'image/*', hidden: true }), draw = () => { put(box, file, L.map((p, i) => h('.pic', {}, h('img', { src: p, alt: `Photo ${i + 1}` }), h('button', { type: 'button', 'aria-label': 'Remove this photo', onclick: () => { L.splice(i, 1); draw(); } }, icon('x', 14)))), L.length < 2 && h('button.addp', { type: 'button', onclick: () => file.click() }, icon('cam', 19), L.length ? 'One more' : 'Add a photo'), !L.length && h('small', {}, 'Only the people who check it can see it')); redraw?.(); };
  file.addEventListener('change', async () => { const p = file.files[0]; file.value = ''; if (!p) return; try { L.push(await shrink(p, 1400)); draw(); } catch (e) { toast(e.message); } }); draw(); return { box, L };
}
export async function send(body, photos, name) {
  const r = await withRobot(robot => api('POST', 'corrections', { ...body, robot })); let lost = 0; for (const p of photos) try { await api('POST', 'corrections/photo', bytes(p), { raw: true, headers: { 'X-Key': r.key } }); } catch { lost++; }
  if (lost) toast('Your request was sent, but not the photo.'); if (r.done) return r; const L = mine(); L.unshift({ no: r.code, kind: body.kind ?? 'name', name, at: new Date().toISOString() }); store.set('asked', JSON.stringify(L.slice(0, 40))); return r;
}
const bytes = u => new Blob([Uint8Array.from(atob(u.slice(u.indexOf(',') + 1)), c => c.charCodeAt(0))]);
const mine = () => { try { const L = JSON.parse(store.get('asked') ?? '[]'); return Array.isArray(L) ? L : []; } catch { return []; } };
export const thanks = no => [h('.sent', {}, h('i', {}, icon('check', 26)), h('div', {}, h('b', {}, 'Sent. Thank you.'), h('small', {}, 'Someone checks it first.'))), h('small.sn', {}, 'Your number'), h('.no9', {}, nice(no)), h('small.sn', {}, 'You find it in the menu, under My requests.')];

/* ---------- the pin ---------- */
// "spot" is a pin for anything else: { title, sub, at, k, body(), move(x, y), tap(area), end() }. body() gives what stands in the card below.
let P = null; export const pinning = () => !!P, pinBody = () => body(), pinAt = () => toMap(...spot()), pinTap = s => { if (P?.kind !== 'spot' || !P.o.tap) return false; P.o.tap(s); return true; };
const spot = () => [Math.round((innerWidth + pad.l) / 2), Math.round(innerHeight * .36)];
export function pinEnd() { if (!P) return; clearInterval(P.t); const o = P.o; P = null; M.focus = null; if (o?.gone) o.gone(); for (const i of ['rqt', 'rqp', 'rqb']) $(i)?.remove(); document.body.classList.remove('pinning'); select(null); G.app.room(); kick(); }
const leave = () => { pinEnd(); G.app.unpick(); };
// Runs with every picture of the map.
export function pinTick() { if (!P) return; const a = spot(); M.focus = a; const e = $('rqp'); if (e) e.style.transform = `translate(${a[0]}px,${a[1]}px)`; if (P.kind === 'spot') { const p = toMap(...a); if (P.o.move && (!P.p || Math.hypot(p[0] - P.p[0], p[1] - P.p[1]) > .05)) { P.p = p; P.o.move(...p); } return; } if (P.kind !== 'place' && P.kind !== 'assign') return; const s = hit(...a), u = s && P.kind === 'assign' ? unitOf(s) : s && !s.g ? s : null; if (u?.id !== P.over) { P.over = u?.id; select(u?.id ?? null); body(); } }
export function pinStart(kind, u, o) {
  pinEnd(); G.app.unpop(); P = { kind, u, o, why: null, until: '', pics: null }; document.body.classList.add('pinning'); const pin = h('', { id: 'rqp', 'aria-hidden': 'true' }); pin.innerHTML = '<svg width="46" height="60" viewBox="0 0 46 60"><path d="M23 59C21 44 3 40 3 22a20 20 0 0 1 40 0c0 18-18 22-20 37z" fill="#b3261e" stroke="#fff" stroke-width="3"/><circle cx="23" cy="22" r="7.500" fill="#fff"/></svg>';
  const T = { place: [['Where is ', h('bdi', {}, u && title(u)), '?'], 'Move the map until the pin is on the house'], assign: [['Where is ', h('bdi', {}, u && title(u)), '?'], 'Move the map until the pin is on the house'], door: [['Where is the door of ', h('bdi', {}, u && title(u)), '?'], 'Move the map until the pin is on the door'], road: [['Which road is closed?'], 'Move the map until the pin is on the road'], spot: [o?.title, o?.sub] }[kind]; if (o?.noPin) pin.hidden = true;
  document.body.append(h('', { id: 'rqt', role: 'group', 'aria-label': 'Put the pin on the map' }, h('div', {}, h('b', {}, T[0]), h('small', {}, T[1])), h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: () => { leave(); o?.end?.(); } }, icon('x', 18))), pin, h('', { id: 'rqb' }));
  P.pics = photoAdder(() => P && G.app.room()); if (kind === 'door') select(u.id); if (kind === 'spot') { if (u) select(u.id); body(); if (o.at) go(o.at, Math.max(view.k, o.k ?? 2)); return kick(); } body(); if (kind === 'assign') { const n = o.near; go(n ? [n.cx, n.cy] : toMap(innerWidth / 2, innerHeight / 2), Math.max(view.k, 1.8)); } else if (u) go(u.d ?? [u.cx, u.cy], Math.max(view.k, kind === 'door' ? 3 : 1.8)); else go(toMap(innerWidth / 2, innerHeight / 2), Math.max(view.k, 1.6)); kick();
}
const go = (p, k) => { const a = spot(), dx = (a[0] - innerWidth / 2) / k, dy = (a[1] - innerHeight / 2) / k, c = Math.cos(M.ang?.() ?? 0), s = Math.sin(M.ang?.() ?? 0); flyTo({ x: p[0] - (c * dx + s * dy), y: p[1] - (c * dy - s * dx), k }); };
export const pinGo = go;
export function atMe() { if (!P) return; if (M.me) { const o = M.me.to ?? M.me; go([o.x, o.y], Math.max(view.k, 2.6)); return; } if (!running()) locate(); toast('Looking for your place'); let n = 0; clearInterval(P.t); P.t = setInterval(() => { if (!P || ++n > 60) return clearInterval(P?.t); if (M.me) { clearInterval(P.t); atMe(); } }, 400); }
const chips = (L, now, set) => h('.c9', {}, L.map(([k, t]) => h('button' + (k === now ? '.on' : ''), { type: 'button', 'aria-pressed': String(k === now), onclick: () => { set(k); body(); } }, t)));
function body() {
  const e = $('rqb'); if (!e || !P) return; if (P.kind === 'spot') { $('rqp').hidden = !!P.o.noPin; put($('rqt').firstChild, h('b', {}, P.o.title), h('small', {}, P.o.sub)); put(e, P.o.body()); return G.app.room(); } const { kind, u } = P, t = P.over && find(P.over), here = able() && okPlace(G.place) && G.ok('me') && h('button.btn.soft', { type: 'button', onclick: atMe }, icon('target', 18), kind === 'door' ? 'I am at the door now' : kind === 'road' ? 'I am on this road now' : 'I am at the house now');
  if (kind === 'assign') {
    const { o } = P, name = title(u), had = t && (t.en || t.dv), n = `${o.count} ${o.count === 1 ? 'meter' : 'meters'}`, act = (how, next) => safe(async e => { const L = [...$('rqb').querySelectorAll('button')]; L.forEach(b => b.disabled = true); try { await o.done(t.id, how, next); } finally { L.forEach(b => b.disabled = false); } }), two = (label, how) => [h('button.btn', { type: 'button', onclick: act(how) }, icon('check', 18), label), o.more > 0 && h('button.btn.soft', { type: 'button', onclick: act(how, true) }, icon('next', 17), 'Save, then the next house')];
    return put(e, h('div', {}, h('b', { dir: 'auto' }, !t ? 'No plot here' : had ? `${title(t)} is on this plot` : 'This plot has no name yet'), h('small', {}, !t ? 'Move the map to the right plot.' : had ? `If it is the same house, the ${n} go there and the name on the map stays.` : `${name} and its ${n} go to this plot.`)), t && (had ? [two('It is the same house', 'same'), o.rename && h('button.link', { type: 'button', onclick: async x => { const go = act('new'); if (await ask(`Change ${title(t)} to ${name}?`, 'The old name goes off the map. The history keeps it.', 'Change the name')) await go(x); } }, `Change its name to ${name}`)] : two('Assign here')), here), G.app.room();
  }
  const same = kind === 'place' && (!t || t.id === u.id), off = kind === 'road' ? !P.why : same;
  put(e, kind === 'place' ? h('div', {}, h('b', { dir: 'auto' }, !t ? 'No plot here' : t.id === u.id ? 'This is where it is now' : t.en || t.dv ? `${title(t)} is here now` : 'This plot has no name yet'), h('small', {}, !t || t.id === u.id ? 'Move the map to the right plot.' : t.en || t.dv ? 'You ask that the two houses change places.' : 'You ask to move the house to this plot.'))
    : kind === 'door' ? h('div', {}, h('b', {}, 'Only used for directions'), h('small', {}, 'Other people do not see the door on the map.'))
    : [h('b', {}, 'Why?'), chips([['Road work', 'Road work'], ['Water on the road', 'Water on the road'], ['Event', 'Event'], ['Other', 'Other']], P.why, k => P.why = k), h('b', {}, 'Until when?'), chips([[plus(0), 'Today'], [plus(7), '1 week'], [plus(30), '1 month'], ['', 'I do not know']], P.until, k => P.until = k)],
    P.pics.box, h('button.btn', { type: 'button', disabled: off, onclick: safe(async b => { const x = b.currentTarget; x.disabled = true; try { await submit(); } finally { x.disabled = false; } }) }, icon('send', 18), 'Send'), here); G.app.room();
}
async function submit() {
  const { kind, u, why, until, pics } = P, [x, y] = toMap(...spot()), t = P.over; const r = await send({ kind, ...(u && { address: u.id }), ...(kind === 'place' ? { target: t } : { x, y }), ...(kind === 'road' && { why, until: until || null }) }, pics.L, u ? title(u) : why); if (!P) return;
  if (r.done) { leave(); await G.app.reload(); return toast(kind === 'door' ? 'Door saved' : kind === 'road' ? 'The road is closed on the map' : 'Moved'); }
  put($('rqb'), thanks(r.code), btn('Done', 'check', leave)); $('rqt')?.remove(); $('rqp')?.remove(); G.app.room();
}

/* ---------- my requests ---------- */
export const minePage = safe(async () => {
  const L = mine(), box = h('div'), look = h('div'), S = { waiting: ['Waiting', 'wn'], approved: ['Approved', 'ok'], refused: ['Refused', ''] }, name = x => x.kind === 'road' ? `Closed road, ${x.name}` : `${x.name}, ${WHAT[x.kind]?.[1] ?? ''}`, st = s => s ? tag(...S[s]) : tag('Not found');
  const draw = () => put(box, L.length ? card(L.map(x => item(WHAT[x.kind]?.[0] ?? 'note', name(x), `Number ${nice(x.no)}, ${when(x.at)}`, x.s === undefined ? null : st(x.s)))) : h('p.none', {}, 'You have not sent anything from this phone yet.')); draw();
  const f = form('Check', async f => { const n = f.get('no').replace(/\s/g, ''); if (!/^\d{6}$/.test(n)) throw Error('The number has 6 digits.'); const r = await api('GET', 'corrections/no/' + n); clean(); put(look, card(item('note', `Number ${nice(n)}`, null, st(r.status)))); }, input('Request number', 'no', '', { inputMode: 'numeric', maxLength: 8, placeholder: '123 456' }));
  page('My requests', 'Kept on this phone', btn('A road is closed', 'road', async () => { await closePage(true); await G.app.mode('view'); await G.app.shut(true); pinStart('road'); }, '.soft'), h('.gap'), box, h('h3', {}, 'Look up a number'), f, look);
  for (const x of L.slice(0, 20)) try { x.s = (await api('GET', 'corrections/no/' + x.no, null, { silent: true })).status; } catch { break; } if (box.isConnected) draw();
});

/* ---------- closed roads on the map ---------- */
const today = () => plus(0); export const closed = () => (G.closed ?? []).filter(c => !c.until || c.until >= today());
export const roadAt = (x, y) => view.k < .35 ? null : closed().find(c => { const [a, b] = toScreen(c.x, c.y); return Math.hypot(a - x, b - y) < 22; });
export function roadCard(c) {
  G.app.unpick(); G.app.sheet([h('.hd', {}, h('i.bub', { style: 'width:52px;height:52px;background:#b3261e;color:#fff' }, icon('road', 25)), h('div', {}, h('h2', {}, 'Closed road'), h('p.sub', {}, `${c.why}. ${c.until ? `Until ${day(c.until)}` : 'Nobody knows until when'}`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: () => G.app.shut() }, icon('x', 19))), h('p.sub', {}, 'Show direction goes around it.'),
    (G.app.can('edit') || G.app.can('requests')) && !G.app.offline() && btn('Open this road', 'check', safe(async () => { if (!await ask('Open this road?', 'The red sign goes away for everyone.', 'Open it')) return; await api('PUT', 'roads/' + c.id, {}); await G.app.shut(true); await G.app.reload(); toast('The road is open'); }), '.soft')], 'mini');
}
export function signs(g) { if (view.k < .12) return; for (const c of closed()) { const [x, y] = toScreen(c.x, c.y), r = view.k < .35 ? 8 : 14; g.beginPath(); g.arc(x, y, r + 2.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#b3261e'; g.fill(); g.fillStyle = '#fff'; g.fillRect(x - r * .58, y - r * .18, r * 1.16, r * .36); } const u = M.sel && G.app.now() === 'edit' && find(M.sel); if (u?.d) { const [x, y] = toScreen(...u.d); g.beginPath(); g.arc(x, y, 14, 0, 7); g.fillStyle = '#0b6b57'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.fillRect(x - 5, y - 7, 10, 13); g.fillStyle = '#0b6b57'; g.fillRect(x + 1.5, y - 1, 2, 2); } }

/* ---------- opening hours ---------- */
const clock = () => { const d = new Date(Date.now() + 5 * 36e5); return [d.getUTCDay(), d.toISOString().slice(11, 16)]; }, say = v => !v ? null : v === 'closed' ? 'Closed' : v.replace('-', ' to ');
const span = (v, t) => { if (!v || v === 'closed') return null; const [a, b] = v.split('-'); return a < b ? t >= a && t < b : t >= a || t < b; };
export function openNow(s) { if (!s || !s.week && !s.friday) return null; const [d, t] = clock(), of = x => x === 5 ? s.friday : s.week, yd = of((d + 6) % 7), late = yd && yd !== 'closed' && yd.split('-')[0] > yd.split('-')[1] && t < yd.split('-')[1], v = late ? yd : of(d), on = late || !!span(v, t) && !(v.split('-')[0] > v.split('-')[1] && t < v.split('-')[1]); return v ? { on, till: on ? v.split('-')[1] : null } : null; }
export function shopBox(s) {
  if (!s) return null; const [d, t] = clock(), of = x => x === 5 ? s.friday : s.week, yd = of((d + 6) % 7), late = yd && yd !== 'closed' && yd.split('-')[0] > yd.split('-')[1] && t < yd.split('-')[1], v = late ? yd : of(d), on = late || !!span(v, t) && !(v.split('-')[0] > v.split('-')[1] && t < v.split('-')[1]);
  return h('.shp', {}, v && h('.op9' + (on ? '' : '.no'), {}, h('i'), h('span', {}, h('b', {}, on ? 'Open now' : 'Closed now'), on ? `, until ${v.split('-')[1]}` : v !== 'closed' && t < v.split('-')[0] ? `, opens at ${v.split('-')[0]}` : '')), (s.week || s.friday) && h('.hr9', {}, s.week && h('div', {}, h('span', {}, 'Saturday to Thursday'), h('span', {}, say(s.week))), s.friday && h('div', {}, h('span', {}, 'Friday'), h('span', {}, say(s.friday)))), s.note && h('small', { dir: 'auto' }, s.note), !s.public && h('small.prv', {}, icon('lock', 13), 'Not shown to the public'));
}
