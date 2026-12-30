// Businesses in a house: the list on the house, the window of one business, the form, and the pin that shows where it is.
import { $, h, put, icon, api, toast, form, input, select, card, sw, btn, page, closePage, clean, safe, ask, seg, share, mayLeave } from './ui.js';
import { TYPES, GROUPS, COLS, ROWS, cellOf, kindOf, levelFor } from './kinds.js';
import { M, logoAt, find, title, KIND, partsOf, unitOf, hit, kick, toMap, toScreen } from './map.js';
import { able } from './where.js';
import { okPlace } from './geo.js';
import { G } from './layers.js';
import { call } from './mods.js';
import { pinStart, pinEnd, pinBody, pinAt, atMe, shopBox, openNow } from './ask.js';
import { within } from './cut.js';
import { levelChips, levelOnMap } from './levels.js';
import { cutLogo, sizeOnMap } from './logo.js';
// The own name of the house, when it has one.
export const placeName = u => u.en || u.dv || (u.n ? `Plot ${u.n}` : '');
const A = () => G.app, bad = m => { throw Error(m); }, bdi = t => h('bdi', {}, t);
// The picture of a type.
export const badge = (t, s = 40) => { const [x, y] = cellOf(t); return h('i.kp9', { 'aria-hidden': 'true', style: `width:${s}px;height:${s}px;background-size:${COLS * s}px ${ROWS * s}px;background-position:${-x * s}px ${-y * s}px` }); };
// The picture of one place: its logo, or the one of its type.
export const face = (t, g, s = 40) => g ? h('img.cn9', { src: logoAt(g), alt: '', width: s, height: s, style: `width:${s}px;height:${s}px`, onerror: e => e.target.replaceWith(badge(t, s)) }) : badge(t, s);
// The types in their groups, to choose one. L: only these.
export const kindGrid = (L, now, pick, s = 44) => GROUPS.map(g => [g, L.filter(k => KIND[k][3] === g)]).filter(x => x[1].length).map(([g, G9]) => [h('.gh', {}, g), h('.kg9', {}, G9.map(k => h('button' + (k === now ? '.on' : ''), { type: 'button', 'aria-pressed': String(k === now), onclick: () => pick(k) }, badge(k, s), KIND[k][0])))]);

/* ---------- lines that modules give, such as meters ---------- */
export const linesOf = (u, a, b) => a && A().me() ? call('rows', u, a, b).filter(x => x && (x.rows?.length || x.add)) : [];
export function rowsBox(u, a, b) {
  return linesOf(u, a, b).map(x => h('.rws', {}, x.title && h('.gh', {}, x.title), h('.card', {}, (x.rows ?? []).map(r => {
    const tel = r.phone && h('a.rb.tl9', { href: 'tel:' + String(r.phone).replace(/[^\d+]/g, ''), 'aria-label': `Call ${r.name}` }, icon('phone', 18)), body = [h('i.' + (r.tone ?? 'gi'), {}, icon(r.icon ?? 'note', 19)), h('div', {}, h('b', { dir: 'auto' }, r.name), r.text && h('small', { dir: 'auto' }, r.text))];
    return h('.rwl', {}, h((r.go ? 'button' : '') + '.it', r.go ? { type: 'button', onclick: r.go } : {}, body, r.end), tel);
  }), x.add && h('button.it.add9', { type: 'button', onclick: x.add.go }, h('i.gi', {}, icon('plus', 19)), h('div', {}, h('b', {}, x.add.name)))))); }

/* ---------- on the house ---------- */
const state = b => { const o = openNow(b); return o ? o.on ? [', ', h('span.on9', {}, 'open'), ` until ${o.till}`] : ', closed now' : ''; };
// "plain" is the list as everyone sees it.
export function bizList(u, a, plain) {
  const L0 = a?.biz ?? (u.b ?? []).map(b => ({ id: b.id, en: b.en, dv: b.dv, type: b.t, logo: b.g, public: !b.p })), ed = !plain && A().can('edit', u) && !A().offline(), L = plain ? L0.filter(b => b.public !== false) : L0, add = ed && !u.loose && !u.biz; if (!L.length && !add) return null;
  return h('.rws', {}, L.length > 0 && h('.gh', {}, u.place ? 'In this place' : 'In this house'), h('.card', {}, L.map(b => h('button.it', { type: 'button', onclick: () => { const e = find('b' + b.id); if (ed) A().leaving(() => bizForm(u, b, a)); else A().open(e, false); } }, face(b.type, b.logo, 36), h('div', {}, h('b', { dir: 'auto' }, b.en || b.dv), h('small', {}, kindOf(b.type)[0], state(b), b.public === false && ', not public')), icon('next', 17))), add && h('button.it.add9', { type: 'button', onclick: () => A().leaving(() => placeBiz(u)) }, h('i.gi', {}, icon('plus', 19)), h('div', {}, h('b', {}, 'Add a business')))));
}

/* ---------- the window of one business ---------- */
export function bizCard(e, a) {
  const b = a?.biz?.find(x => x.id === e.biz.id), t = b?.type ?? e.biz.t, q = (ic, n, on) => h('button.qa', { type: 'button', onclick: on }, h('i', {}, icon(ic, 21)), n), also = b?.also ?? e.biz.o ?? [], home = e.house;
  return [h('.hd', {}, face(t, b?.logo ?? e.biz.g, 46), h('div', {}, h('h2', { dir: 'auto' }, title(e)), e.en && e.dv && h('.dv', {}, e.dv), h('p.sub', {}, kindOf(t)[0], placeName(home) && placeName(home) !== title(e) && [' in ', bdi(placeName(home))]), also.length > 0 && h('p.sub', {}, 'Also called ', bdi(also.join(', ')))), h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: () => A().shut() }, icon('x', 17))),
    b && shopBox(b), h('.act', {}, G.ok('way') && btn('Show direction', 'nav', () => A().way(e)), h('button.sq', { type: 'button', 'aria-label': 'Share', title: 'Share', onclick: () => share(title(e), e.id) }, icon('share', 20), !G.ok('way') && 'Share')),
    h('.qs', {}, b?.phone && h('a.qa', { href: 'tel:' + b.phone.replace(/[^\d+]/g, '') }, h('i', {}, icon('phone', 21)), 'Call'), (home.en || home.dv) && q('home', home.place ? 'The place' : 'The house', () => A().open(home, false)))];
}

/* ---------- the pin ---------- */
// Where is it? One spot, or the whole place. Then the form, or only the new position when the business is there already.
export async function placeBiz(u, b, back) {
  await closePage(true); await A().shut(true); let whole = !!b?.whole, more = new Set(); const first = [u.cx, u.cy], over = () => { const [x, y] = pinAt(); return partsOf(u).some(s => within(s.p, x, y)); };
  const paint = () => { M.picks = whole ? new Set([...partsOf(u).map(s => s.id), ...more]) : null; kick(); }, next = v => { M.picks = null; pinEnd(); (back ?? (w => bizForm(u, null, null, w)))(v); };
  const o = { title: 'Where is the business?', sub: 'Move the map until the pin is on it', at: b?.x != null ? [b.x, b.y] : first, k: 2.6, gone: () => { M.picks = null; kick(); }, move: () => { const v = over(); if (v !== o.was) { o.was = v; pinBody(); } },
    tap: s => { if (!whole || u.place || !s) return; if (partsOf(u).includes(s)) return; if (s.g) return toast('This belongs to a joined place. Split it first.'); more.has(s.id) ? more.delete(s.id) : more.add(s.id); paint(); pinBody(); },
    body: () => { o.noPin = whole; o.sub = whole ? ['In ', bdi(placeName(u) || 'this place')] : 'Move the map until the pin is on it'; const n = more.size; return [seg([[false, 'One spot'], [true, 'The whole place']], whole, k => { whole = k; if (!k) more.clear(); paint(); pinBody(); }), whole ? h('div', {}, h('b', {}, n ? `${n + 1} areas together` : ['All of ', bdi(placeName(u) || 'this area')]), h('small', {}, u.place ? 'The whole area gets the colour of the business.' : 'The whole area gets the colour of the business. Tap more areas if it is larger.')) : h('div', {}, h('b', {}, o.was === false ? ['Outside ', bdi(placeName(u) || 'this area')] : ['In ', bdi(placeName(u) || 'this area')]), h('small', {}, 'Put it on a corner, along one side, or anywhere in the house. Directions end here.')),
      btn(whole ? 'Use the whole place' : 'It is here', 'check', async () => { if (!whole) { const [x, y] = pinAt(); return next({ whole: false, x, y }); } const L = [...more]; M.picks = null; pinEnd(); const p = await entrance(u, b ? b.en || b.dv : placeName(u), b?.whole && b.x != null ? [b.x, b.y] : null); (back ?? (w => bizForm(u, null, null, w)))({ whole: true, x: p?.[0] ?? null, y: p?.[1] ?? null, more: L }); })]; } };
  paint(); pinStart('spot', u, o);
}
// "Add a place": the pin goes anywhere on the map. In a house the place is added to that house, elsewhere it stands by itself. b: a place that is there already and moves.
export async function addPlace(b, back) {
  await closePage(true); await A().shut(true); let was; const under = () => { const s = hit(...toScreen(...pinAt())), u = s && unitOf(s); return u?.h && !u.loose ? u : null; };
  const o = { title: b ? ['Where is ', bdi(b.en || b.dv), '?'] : 'Where is the place?', sub: 'Move the map until the pin is on it', at: b ? [b.x, b.y] : toMap(innerWidth / 2, innerHeight / 2), k: b ? 2.6 : 1.7, move: () => { const u = under(); if (u !== was) { was = u; pinBody(); } },
    body: () => { was = under(); return [h('div', {}, h('b', {}, !was ? 'Not in a house' : placeName(was) ? ['In ', bdi(placeName(was))] : 'In a house without a name'), h('small', {}, was ? 'It is added to this house. Directions end at the pin.' : 'It gets its own place on the map. Directions end at the pin.')),
      btn('It is here', 'check', () => { const [x, y] = pinAt(), u = under(), at = { whole: false, x, y }; pinEnd(); back ? back(u, at) : bizForm(u, null, null, at); }), able() && okPlace(G.place) && G.ok('me') && btn('Use where I am now', 'target', () => atMe(), '.soft')]; } };
  pinStart('spot', null, o);
}
// "Where is the entrance?" Gives the place, or null when it is skipped.
export const entrance = (u, name, at) => new Promise(done => { let r = null; pinStart('spot', u, { title: 'Where is the entrance?', sub: 'Move the map until the pin is on it', at: at ?? u.d ?? [u.cx, u.cy], k: 2.6, gone: () => setTimeout(() => done(r)), body: () => [h('div', {}, h('b', {}, 'For people who use directions'), h('small', {}, 'The way to ', bdi(name || 'this place'), ' ends here. You can also add it later.')), btn('The entrance is here', 'check', () => { r = pinAt(); pinEnd(); }), btn('Skip', null, () => pinEnd(), '.soft')] }); });
// After areas were joined into one address.
export async function askEntrance(u) { const p = await entrance(u, title(u)); if (!p) return; try { await api('POST', 'corrections', { kind: 'door', address: u.id, x: p[0], y: p[1] }); await A().reload(); toast('Entrance saved'); } catch (e) { toast(e.message); } }

/* ---------- the form ---------- */
const HOURS = v => v === 'closed' ? 'closed' : v ? 'times' : '';
export const hoursBox = (t, n, v) => { const [x, y] = v && v !== 'closed' ? v.split('-') : ['', ''], T = h('.two', {}, input('Opens', n + '1', x, { type: 'time' }), input('Closes', n + '2', y, { type: 'time' })), k = select(t, n, [['', 'Not known'], ['times', 'Open'], ['closed', 'Closed']], HOURS(v), { onchange: e => { T.hidden = e.target.value !== 'times'; } }); T.hidden = HOURS(v) !== 'times'; return [k, T]; };
export const hoursIn = (f, n, t) => f.get(n) === 'closed' ? 'closed' : f.get(n) !== 'times' ? '' : (f.get(n + '1') && f.get(n + '2') || bad(`Write both times for ${t}.`)) && `${f.get(n + '1')}-${f.get(n + '2')}`;
export function bizForm(u, b, a, at) {
  if (u?.alone || u?.house?.alone) u = null; // it stands by itself
  const v = { type: 'shop', public: true, also: [], ...b, ...at }; let type = v.type, move = null, wide9 = !b, level = v.level ?? null, logo = v.logo ?? null, size = v.size ?? 1, far = v.far ?? 1; const lvl = h('.lvb9'), drawLv = () => put(lvl, levelChips(type, level, id => { level = id; drawLv(); }, A().can('settings') && !A().offline() && newLevel)); const kinds = h('.kf9'), draw = to => { put(kinds, h('button.it', { type: 'button', 'aria-expanded': String(wide9), onclick: () => { wide9 = !wide9; draw(true); } }, badge(type, 44), h('div', {}, h('b', {}, kindOf(type)[0]), h('small', {}, wide9 ? 'Choose what it is' : 'Tap to change')), icon('chev', 18)), wide9 && kindGrid(TYPES, type, k => { type = k; wide9 = false; draw(true); drawLv(); drawLg(); })); if (to) kinds.firstChild.focus({ preventScroll: true }); }; draw();
  // The picture on the map: the one of its type, or its own logo.
  const lg = h('.lvb9'), pickLogo = () => { const i = h('input', { type: 'file', accept: 'image/*', onchange: safe(async () => { const r = i.files[0] && await cutLogo(i.files[0]); if (r) { logo = r; changed(); } }) }); i.click(); }, changed = () => { drawLg(); f.dispatchEvent(new Event('input')); };
  const drawLg = () => put(lg, h('b', {}, 'Icon on the map'), h('.lgr9', {}, face(type, logo, 56), h('div', {}, h('b', {}, logo ? 'Own logo' : kindOf(type)[0]), h('small', {}, logo ? 'Everyone who sees this place sees its logo.' : 'You can use the logo of this place instead.'))), h('.c9', {}, h('button', { type: 'button', onclick: pickLogo }, icon('image', 16), logo ? 'Change the logo' : 'Add a logo'), logo && h('button', { type: 'button', onclick: toSize }, icon('fit', 16), 'Size on the map'), logo && h('button', { type: 'button', onclick: () => { logo = null; size = far = 1; changed(); } }, icon('trash', 16), 'Remove the logo')));
  const toSize = () => away(back9 => sizeOnMap({ of: b?.id, t: type, g: logo, s: size, far, x: v.x ?? u.cx, y: v.y ?? u.cy, en: f.elements.en.value || f.elements.dv.value }, s => back9(s ?? {}))), newLevel = () => away(back9 => levelOnMap(null, l => back9({ level: l?.id ?? level })));
  // Something is chosen on the map. What was typed here stays.
  async function away(go) { const g = new FormData(f), t = n => { try { return hoursIn(g, n, ''); } catch { return ''; } }, now = { ...v, type, en: g.get('en'), dv: g.get('dv'), also: g.get('also').split(/[,،]/).map(x => x.trim()).filter(Boolean), phone: g.get('phone'), week: t('w'), friday: t('f'), note: g.get('note'), public: !!g.get('public') }, again = o => { bizForm(u, b, a, { ...now, logo, size, far, level, ...o }); $('page').querySelector('form')?.dispatchEvent(new Event('input')); }; clean(); await closePage(true); go(again); }
  const show = id => { const e = find('b' + id); if (e) e.house?.alone ? A().open(e, true, true) : A().open(e.house ?? e, true); }, hint = t => h('p.hint', {}, t);
  const f = form(b ? 'Save' : u ? 'Add the business' : 'Add the place', async f => {
    const o = { en: f.get('en'), dv: f.get('dv'), also: f.get('also'), type, phone: f.get('phone'), week: hoursIn(f, 'w', 'Saturday to Thursday'), friday: hoursIn(f, 'f', 'Friday'), note: f.get('note'), public: !!f.get('public'), level, size, far, ...(logo !== (b?.logo ?? null) && { logo: logo && logo.slice(logo.indexOf(',') + 1) }), whole: !!v.whole, x: v.x, y: v.y }; let house = u?.id; if (!o.en.trim() && !o.dv.trim()) bad(u ? 'Write the name of the business.' : 'Write the name of the place.');
    // More areas together become one place first. It gets the name of the house, or of the business when there is none.
    if (v.more?.length) { house = (await api('POST', 'places', { ids: [...partsOf(u).map(s => s.id), ...v.more], en: u.en || (u.dv ? '' : o.en), dv: u.dv || (u.en ? '' : o.dv), category: u.c })).id; v.more = []; u = { ...u, id: house, place: true }; }
    const where = u ? { house: u.id } : { alone: true }, r = b ? await api('PUT', 'businesses/' + b.id, { ...o, ...where }) : await api('POST', 'businesses', { ...o, ...where }); clean(); await A().reload(); await closePage(true); toast(b ? 'Saved' : 'Added'); show(r.id);
  }, h('.gh', {}, 'What is it?'), kinds, hint('Place is for anything that is not a business, such as a jetty or a park.'), input('English name', 'en', v.en, { maxLength: 200 }), input('Dhivehi name', 'dv', v.dv, { dir: 'rtl', lang: 'dv', maxLength: 200 }), input('Common name, if people use another', 'also', v.also.join(', '), { maxLength: 400, dir: 'auto' }), hint('Not on the map. People find it when they search for it. Several names: put a comma between them.'), lg, lvl,
    input('Phone number for customers', 'phone', v.phone, { type: 'tel', maxLength: 30 }), hint('Everyone who opens the map can see this number.'), h('details.fold', { open: !!(v.week || v.friday || v.note) }, h('summary', {}, icon('clock', 20), h('b', {}, 'Opening hours'), icon('chev', 18)), h('.pdb', {}, hoursBox('Saturday to Thursday', 'w', v.week), hoursBox('Friday', 'f', v.friday), input('Note, such as Closed at prayer times', 'note', v.note, { maxLength: 120, dir: 'auto' }))), card(sw('Show to the public', 'On from the start. Turn it off to hide it.', v.public, null, { name: 'public' }))); f.lastChild.prepend(icon('check'));
  drawLg(); drawLv(); page(b ? b.en || b.dv : u ? 'Add a business' : 'Add a place', { sub: !u ? 'Not in a house' : placeName(u) ? `In ${placeName(u)}` : v.whole ? 'The whole place' : 'In a house without a name', back: async () => { clean(); await closePage(true); if (b) show(b.id); } }, f, b && [h('.gh', {}, 'More'), btn('Move it on the map', 'pin', async () => { if (await mayLeave()) { clean(); if (u) placeBiz(u, b, w => bizForm(u, b, a, w)); else addPlace(b, (n, w) => bizForm(n, b, a, w)); } }, '.soft'), u && !b.whole && btn('Put it outside this house', 'pin', async () => { if (await mayLeave()) { clean(); addPlace(b, (n, w) => bizForm(n, b, a, w)); } }, '.soft'), u && rowsBox(u, a, { id: b.id, en: b.en, dv: b.dv }), btn(u ? 'Remove this business' : 'Remove this place', 'trash', safe(async () => { if (!await ask(`Remove ${b.en || b.dv}?`, u ? 'It goes off the map. If it has meters, they go back to the house.' : 'It goes off the map.', 'Remove', 'Cancel', true)) return; await api('PUT', 'businesses/' + b.id, { remove: true }); clean(); await A().reload(); await closePage(true); toast('Removed'); if (u) A().open(find(u.id), false); }), '.soft.redt')]);
}
