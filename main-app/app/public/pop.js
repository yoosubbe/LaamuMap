// The small window beside a house in Explore, and corrections people suggest.
import { h, put, icon, api, toast, form, input, card, sw, btn, page, clean, safe, share, when } from './ui.js';
import { find, title, toScreen, toMap, flyTo, view, pad } from './map.js';
import { G } from './layers.js';
import { mods } from './mods.js';
import { photoAdder, send, thanks, pinStart, shopBox } from './ask.js';
import { bizList, bizCard, rowsBox, linesOf } from './biz.js';
let el = null, unit = null, A = null;
export const popOff = () => { el?.remove(); el = unit = null; };
const box = u => { const P = [[u.x0, u.y0], [u.x1, u.y0], [u.x1, u.y1], [u.x0, u.y1]].map(p => toScreen(...p)), Y = P.map(p => p[1]); return { x: toScreen(u.cx, u.cy)[0], top: Math.min(...Y), bot: Math.max(...Y) }; };
const roof = () => (document.getElementById('chips')?.getBoundingClientRect().bottom ?? 110) + 8;
// Keeps the window beside its house while the map moves.
export function popPlace() {
  if (!el) return; const b = box(unit), w = el.offsetWidth, H = el.offsetHeight, l = pad.l + 10, r = innerWidth - pad.r - 10, x = Math.max(l, Math.min(r - w, b.x - w / 2)), up = b.top - H - 14 >= roof() || b.bot + H + 14 > innerHeight - pad.b, y = up ? b.top - H - 13 : b.bot + 13;
  el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; el.classList.toggle('dn', !up); el.style.setProperty('--ax', Math.max(24, Math.min(w - 24, b.x - x)) + 'px'); el.style.visibility = b.x < l - 60 || b.x > r + 60 || b.bot < 0 || b.top > innerHeight ? 'hidden' : '';
}
// A long list in the window becomes shorter, so that the window and its house fit on the screen together.
function short() {
  const r = el?.querySelector('.rsc'); if (!r?.childElementCount) return; r.style.maxHeight = ''; const over = el.offsetHeight - (innerHeight - pad.b - roof() - 70); if (over <= 0) return;
  r.style.maxHeight = Math.max(84, parseFloat(getComputedStyle(r).height) - over / (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--z')) || 1)) + 'px';
}
// Moves the map just enough to fit the window. The zoom stays as it is.
function fitIn(always) {
  if (!el) return; const b = box(unit), w = el.offsetWidth, H = el.offsetHeight, t = roof(), up = b.top - H - 14 >= t && b.top < innerHeight - pad.b - 30, dn = b.bot + H + 24 <= innerHeight - pad.b && b.bot > t; let dx = 0, dy = 0;
  if (b.x < pad.l + 30) dx = pad.l + 60 - b.x; else if (b.x > innerWidth - pad.r - 30) dx = innerWidth - pad.r - 60 - b.x; if (always ? !up : !up && !dn) dy = Math.min(t + H + 16, innerHeight - pad.b - 34) - b.top; if (!dx && !dy) return;
  const [x, y] = toMap(innerWidth / 2 - dx, innerHeight / 2 - dy); flyTo({ x, y, k: view.k });
}
const head = (u, t, s, back) => h('.hd', {}, A.bubble(u, 46, 22), h('div', {}, h('h2', { dir: 'auto' }, t), !back && u.en && u.dv && h('.dv', {}, u.dv), s && h('p.sub', {}, s)), h('button.rb.grey', { type: 'button', 'aria-label': back ? 'Back' : 'Close', onclick: back ?? (() => A.shut()) }, icon(back ? 'left' : 'x', 17)));
export function popUp(u, app, moving) {
  A = app; popOff(); unit = u; el = h('', { id: 'pop', role: 'dialog', 'aria-label': title(u) }); document.body.append(el); const mine = el;
  const fill = a => { if (el !== mine) return; if (u.biz) { put(el, bizCard(u, a)); const n = el.querySelector('.qs'); if (n) n.hidden = !n.childElementCount; short(); return popPlace(); } const c = A.cat(u), L9 = linesOf(u, a), tel = a?.details?.find(d => d.kind === 'phone' && d.value) ?? (a?.contact && !L9.some(x => x.rows?.length) ? { value: a.contact } : null), q = (ic, t, on, main) => h('button.qa' + (main ? '.on' : ''), { type: 'button', onclick: on }, h('i', {}, icon(ic, 21)), t);
    const Q = A.quick(u, a);
    put(el, head(u, title(u), [c?.name, u.n && title(u) !== `Plot ${u.n}` && `Plot ${u.n}`].filter(Boolean).join(', ')), shopBox(a?.shop), h('.act', {}, G.ok('way') && btn('Show direction', 'nav', () => A.way(u)), h('button.sq', { type: 'button', 'aria-label': 'Share', title: 'Share', onclick: () => share(title(u), u.id) }, icon('share', 20), !G.ok('way') && 'Share')),
      h('.qs', {}, A.me() && q('list', 'Details', () => A.open(u)), a?.shop?.phone ? h('a.qa', { href: 'tel:' + a.shop.phone.replace(/[^\d+]/g, '') }, h('i', {}, icon('phone', 21)), 'Call') : tel && h('a.qa', { href: 'tel:' + tel.value.replace(/[^\d+]/g, '') }, h('i', {}, icon('phone', 21)), 'Call'), Q.map(x => q(x.icon, x.name, x.go, x.main)), A.can('edit') && !A.offline() && q('pen', 'Edit', () => A.go('edit', u))),
      h('.rsc', {}, bizList(u, a), rowsBox(u, a)),
      A.fix() && !A.offline() && h('button.cor', { type: 'button', onclick: () => u.en || u.dv ? choose(u) : suggest(u) }, icon('pen', 18), u.en || u.dv ? 'Suggest a correction' : 'Do you know this house?', icon('next', 17))); const n = el.querySelector('.qs'); n.hidden = !n.childElementCount; n.classList.toggle('many', n.childElementCount > 5); short(); popPlace(); };
  let still = !moving; fill(null); if (moving) setTimeout(() => { still = true; if (el === mine) fitIn(); }, 1000); else fitIn();
  if (!A.offline() && (A.me() && (A.can('details') || mods.some(m => m.name)) || A.shop(u) || u.biz || u.b?.length)) api('GET', 'address/' + (u.house?.id ?? u.id), null, { silent: true }).then(a => { if (el === mine && !el.querySelector('form')) { fill(a); if (still) fitIn(); } }).catch(() => {});
}
// What is wrong: the name, the place, or the door is not known yet.
function choose(u) {
  const it = (ic, t, s, f) => h('button', { type: 'button', onclick: f }, icon(ic, 20), h('div', {}, h('b', {}, t), h('small', {}, s)), icon('arrow', 16));
  put(el, head(u, 'Suggest a correction', `For ${title(u)}`, () => popUp(u, A)), h('.cor9', {}, it('pen', 'The name is wrong', 'Write the right name', () => suggest(u)), !u.place && it('pin', 'The place is wrong', 'Show where this house really is', () => pinStart('place', u)), it('door', 'Mark the door', 'Helps people arrive on the right side', () => pinStart('door', u)))); popPlace(); fitIn(true);
}
function suggest(u) {
  const known = !!(u.en || u.dv), P = photoAdder(() => el && popPlace());
  const f = form('Send', async f => { const r = await send({ kind: 'name', address: u.id, en: f.get('en'), dv: f.get('dv'), note: f.get('note') }, P.L, known ? title(u) : f.get('en') || f.get('dv') || title(u)); clean(); put(el, head(u, title(u)), thanks(r.code), btn('Done', 'check', () => A.shut())); popPlace(); A.sent(); }, input('English name', 'en', u.en, { maxLength: 200 }), input('Dhivehi name', 'dv', u.dv, { dir: 'rtl', lang: 'dv', maxLength: 200 }), input(known ? 'What is wrong?' : 'Anything else?', 'note', '', { maxLength: 500, dir: 'auto' }), P.box);
  f.lastChild.prepend(icon('send', 17)); put(el, head(u, known ? 'The name is wrong' : 'Send its name', known ? `For ${title(u)}` : 'Do you know this house?', async () => { if (await A.leave()) { clean(); known ? choose(u) : popUp(u, A); } }), f); popPlace(); fitIn(true);
}
export const fixesPage = safe(async a => {
  if (a) A = a; const L = await api('GET', 'corrections'), side = (e, d, n) => e || d || (n ? `Plot ${n}` : 'Plot without a name'), dif = (t, o, n) => n && [h('small', {}, t), h('div', {}, o ? h('s', { dir: 'auto' }, o) : h('small', {}, 'Empty'), icon('arrow', 14), h('b', { dir: 'auto' }, n))];
  page('Requests', L.length ? `${L.length} waiting` : 'Nothing is waiting', L.map(c => { const u = c.a && find(c.a), names = c.kind === 'name' && (c.name_en || c.name_dv), real9 = names || c.kind !== 'name', act = refuse => safe(async e => { e.currentTarget.disabled = true; try { await api('PUT', 'corrections/' + c.id, { refuse }); toast(refuse ? 'Refused' : real9 ? 'Approved' : 'Done'); if (!refuse && real9) await G.app.reload(); } finally { await fixesPage(); A.sent(); } });
    return h('.card.pq', {}, h('.it', {}, h('i.gi', {}, icon({ place: 'pin', door: 'door', road: 'road' }[c.kind] ?? 'home', 19)), h('div', {}, h('b', { dir: 'auto' }, c.kind === 'road' ? 'A road is closed' : c.kind === 'door' ? `Door of ${title(u ?? c)}` : title(u ?? c)), h('small', {}, `${c.by ?? 'Not signed in'}, ${when(c.at)}`)), u && c.kind === 'name' && h('button.rb', { type: 'button', 'aria-label': 'Show on the map', onclick: () => A.showAt(u) }, icon('pin', 18))), names && h('.dif', {}, dif('English name', c.en, c.name_en), dif('Dhivehi name', c.dv, c.name_dv)), c.kind === 'place' && [h('.dif', {}, dif('Place', 'Plot now', c.ten || c.tdv ? `Plot of ${c.ten || c.tdv}` : side(null, null, c.tn))), (c.ten || c.tdv) && h('.note', {}, h('span', {}, h('bdi', {}, c.ten || c.tdv), ' is on that plot. Approving lets the two houses change places, with everything that belongs to them.'))], c.kind === 'road' && h('p.nt9', {}, `${c.why}. ${c.until ? `Until ${new Date(c.until + 'T12:00:00Z').toLocaleDateString('en-GB', { dateStyle: 'medium' })}` : 'Until: not known'}`),
      c.note && h('p.nt9', { dir: 'auto' }, c.note), c.photos?.length > 0 && h('.rph', {}, c.photos.map(p => h('button', { type: 'button', 'aria-label': 'Show the photo larger', onclick: e => e.currentTarget.classList.toggle('big') }, h('img', { src: `/api/corrections/photo/${p}`, alt: 'Photo with this request', loading: 'lazy' })))), c.kind !== 'name' && btn(c.kind === 'place' ? 'See both on the map' : 'See it on the map', 'map', () => A.look(c), '.soft'), h('.two', {}, btn('Refuse', 'x', act(true), '.soft.redt'), btn(real9 ? 'Approve' : 'Done', 'check', act(false)))); }));
});
export const fixSettings = safe(async (back, changed) => {
  const o = await api('GET', 'options'), v = { on: true, public: false, ...o.fix }, pub = h('div'), set = k => safe(async (on, c) => { c.disabled = true; try { await api('PUT', 'options', { fix: { ...v, [k]: on } }); v[k] = on; pub.hidden = !v.on; changed(v); toast('Saved'); } catch (e) { c.checked = !on; throw e; } finally { c.disabled = false; } });
  put(pub, card(sw('Also without signing in', 'Anyone who opens the public map', v.public, set('public')))); pub.hidden = !v.on;
  page('Address corrections', { back, sub: 'Let people tell you what is wrong' }, card(sw('People can suggest corrections', 'Shows "Suggest a correction" on every house', v.on, set('on'))), h('.gap'), pub, h('.note', {}, h('span', {}, 'Nothing on the map changes until someone with the right "Edit names" approves it. They find it under Requests in the menu.')));
});
