// The map itself: search, houses, names, the menu, signing in. Everything else is in its own file or in a module.
import { lifted, $, h, put, icon, toast, store, api, apiMap, hook, safe, ask, form, input, select, sw, btn, page, closePage, mayLeave, clean, share, seg, num } from './ui.js';
import { TYPES, HOUSEKIND, kindOf } from './kinds.js';
import { M, bizAt, roadNameAt, setMap, setBlue, find, unitOf, partsOf, title, norm, nodv, redraw, kick, select as pick, show, home, homeNext, isleAt, zoomBy, pad, blockOf, view, toScreen, boxOf, atFit, lineAt, start, atStart, LAND, MARK } from './map.js';
import { app, mods, call, callEach, of, openMods, saveMods, keptMods, dropMods, sendLeft } from './mods.js';
import { setNames, called, groupOf, keyOf, inMenu } from './menu.js';
import { keep, saveMap, savedMap } from './db.js';
import { unpack } from './pack.js';
import { G, setPlace, layerTap, menu, menuBtn, closeMenu, resetLayers, cancelBusy, drawLines } from './layers.js';
import { pad as ipad, choose } from './devices.js';
import { photoBox, photosPage, mySettings, applySize } from './pages.js';
import { people } from './groups.js';
import { settings } from './settings.js';
import { countNames, namesPage } from './check.js';
import { turnButtons, turnTick, along, isTurning } from './turn.js';
import { wayTo, wayEnd, wayTap, wayPicked, waying } from './way.js';
import { allow, capped, setLimits } from './limits.js';
import { joinSet, startPage, waitPage, closedPage, registerPage } from './join.js';
import { withRobot } from './robot.js';
import { visitIs, welcome, termsPage, accepted } from './visit.js';
import { countIf } from './count.js';
import { bitsOf } from './bits.js';
import { setMark } from './mark.js';
import { statistics } from './stats.js';
import { locButton, locReady, locOff, locAsk, locLook, able } from './where.js';
import { awaySet, line as awayLine } from './away.js';
import { enter, leave, touched, placeTick } from './place.js';
import { collect, collectEnd, collectLeave, collectTap, collectTick } from './collect.js';
import { change, changeEnd, changeTap } from './change.js';
import { pinStart, pinEnd, pinning, pinTap, pinTick, minePage, signs, roadAt, roadCard } from './ask.js';
import { popUp, popOff, popPlace, fixesPage, markLine } from './pop.js';
import { bizList, bizCard, bizForm, placeBiz, addPlace, rowsBox, linesOf, badge, face, kindGrid, placeName, askEntrance, hoursBox, hoursIn } from './biz.js';
import { roadShow, roadEdit, roadPin, splitBlock } from './areas.js';
import { alike, mergePair, undoMerge } from './names.js';
import { panelSet, panelDraw, panelOff, panelOn, toFront } from './panel.js';

let canFix = false, newFixes = 0, newNames = 0, gate = false, look0 = null, wantSearch = false, me = null, acct = null, joins = false, robot9 = false, isPublic = false, offline = false, mode = 'view', filter = null, choosing = false;
// me: someone who works with the app. acct: a free account, which sees the same as a visitor, so "me" stays empty. who: the name for the circle.
const who = () => me ?? acct;
// Has this person the right? Alone: somewhere. With an island (a number, or a house) there, and with 'all' on every island.
const can = (r, at) => { if (!me?.rights.includes(r)) return false; const L = me.at?.[r]; return !L || at === undefined || at !== 'all' && L.includes(Number(at && typeof at === 'object' ? at.i ?? 1 : at)); }, wide = () => innerWidth >= 900;
// The ways to use the map. The first ones belong to the map, the others come from modules.
// View is the same for everyone, signed in or not. What only some people may see or change is in Names and in the modes of the modules.
const seesMore = () => !offline && can('house');
// Where a module works, or houses are chosen, no signs of mosques and schools come over the colours.
M.work = () => !['view', 'edit'].includes(mode) || !!picker || choosing || !!marking;
M.guest = () => mode === 'view' && !M.preview && !picker;
const OWN = [{ id: 'view', name: 'View', about: 'Find a house, shop or road', icon: 'eye', can: () => true }, { id: 'edit', name: 'House details', about: 'Names, shops and marks', icon: 'pen', can: seesMore }, { id: 'place', name: 'Set map position', about: 'Fit it to the real place', icon: 'pin', can: () => can('position', 'all') && !offline && able() }, { id: 'collect', name: 'Collect map data', about: 'Draw and check roads by driving', icon: 'way', can: () => can('collect', 'all') && !offline }, { id: 'change', name: 'Edit the map', about: 'Move, split, join and draw', icon: 'change', can: () => can('editmap') && !offline }];
const alone = k => ['place', 'collect', 'change'].includes(k); // these have the whole screen
const modesOf = m => of(m, 'modes').filter(x => x.can() && (!offline || x.offline)), modes = () => M.preview ? [] : [...OWN.filter(m => m.can()), ...mods.flatMap(modesOf)], now = () => modes().find(m => m.id === mode);
// The other lines of the menu that belong to the main app. Their words can be changed in Settings, Menu names.
const LINES = { map: { name: 'Map', icon: 'map' }, checknames: { name: 'Names to check', short: 'Names', about: 'English names the app wrote', icon: 'text' }, requests: { name: 'Requests', about: 'Corrections that people sent', icon: 'note' }, mine: { name: 'My requests', about: 'Corrections that you sent', icon: 'send' }, photos: { name: 'Photos to approve', short: 'Photos', about: 'New photos of houses', icon: 'image' }, people: { name: 'People and rights', short: 'People', about: 'Who may do what', icon: 'people' }, stats: { name: 'Statistics', about: 'Visits, devices and data', icon: 'chart' }, settings: { name: 'Settings', about: 'Colours, updates and more', icon: 'set' }, terms: { name: 'Terms of use', short: 'Terms', about: 'How your rides help the map', icon: 'file' }, share: { name: 'Share this map', short: 'Share', about: 'Send the link to someone', icon: 'share' } };
// The button that leaves a mode: the short name of the module, unless someone chose another name for the menu.
const modeName = m => { const w = mods.find(x => modesOf(x).includes(m)) ?? mods.find(x => of(x, 'modes').some(y => y.id === m.id)), c = called(w ? keyOf(w, m) : m.id, m); return c.mine ? c.name : m.chip ?? c.name; };
let picker = null; // the houses someone is choosing for a module
const shopCat = () => M.cats.find(c => c.icon === 'shop');
// A business that is the whole place gives its colour to the area.
const catOf = u => u?.whole && !(u.hush && M.guest()) ? { id: u.c, name: kindOf(u.whole)[0], icon: kindOf(u.whole)[1], color: kindOf(u.whole)[2], kind: u.whole } : M.cats.find(c => c.id === u?.c);

/* ---------- lived in, under construction, empty plot, green zone ---------- */
let marking = null, keyShut = false, keyOpen = false, turn = Promise.resolve(); // marking: { mark, block }
const showMarks = () => store.get('marks') !== '0', hasMarks = () => M.units.some(u => u.st), square = (k, s = 28) => h('i.mk', { style: `background:${LAND[k]};width:${s}px;height:${s}px` });
const threeMarks = (on, pick) => h('.mk3', { role: 'group', 'aria-label': 'Lived in, under construction, empty plot or green zone' }, Object.entries(MARK).map(([k, t]) => h('button' + (k === on ? '.on' : ''), { type: 'button', 'aria-pressed': String(k === on), onclick: () => pick(k) }, square(k), t)));
// What the colours mean, at the bottom of the map: one line. A tap opens the whole list.
function legend() {
  work(); const old = $('lgd'); if (mode !== 'view' || keyShut || !showMarks() || !hasMarks() || filter || hushed() || M.layer === 'google') { old?.remove(); return room(); } const used = new Set(M.units.map(u => u.st)), L = Object.keys(MARK).filter(k => used.has(k)), e = old ?? h('', { id: 'lgd' }); if (!old) $('low').append(e); e.classList.toggle('all', keyOpen);
  const flip = () => { keyOpen = !keyOpen; legend(); };
  put(e, keyOpen ? L.map(k => h('div', {}, square(k, 24), h('span', {}, MARK[k]), k === 'empty' && h('span', { lang: 'dv', dir: 'rtl' }, 'ފަޅު ގޯތި'))) : h('button.ln9' + (L.length > 3 ? '.four' : ''), { type: 'button', 'aria-label': 'What the colours mean', 'aria-expanded': 'false', onclick: flip }, L.map(k => h('span', {}, square(k, 15), MARK[k]))), h('button.cl9', { type: 'button', 'aria-label': 'Close the list of colours', onclick: () => { if (keyOpen) return flip(); keyShut = true; legend(); } }, icon('x', 15))); room();
}
// Work that is not finished: one card above the search, with a button to go on. Modules say it with their hook "work".
const nameIn = id => { const w = mods.find(m => of(m, 'modes').some(x => x.id === id)), m = w ? of(w, 'modes').find(x => x.id === id) : OWN.find(x => x.id === id), c = m && called(w ? keyOf(w, m) : id, m); return !m ? '' : c.mine ? c.name : m.short ?? c.name; };
const works = () => me && !M.preview ? call('work').map(w => ({ ...w, name: `${nameIn(w.mode)}, ${w.text}`, go: () => setMode(w.mode) })) : [];
const workCard = (w, go) => h('.wk1', {}, h('i.rb.t-yellow', {}, icon(w.icon ?? 'gauge', 21)), h('div', {}, h('b', {}, w.name), w.bar != null && h('.bars.thin', {}, h('i', { style: `width:${Math.max(3, Math.min(100, w.bar * 100))}%` }))), h('button.btn', { type: 'button', onclick: go }, w.button ?? 'Continue'));
function work() {
  const w = mode === 'view' && !wide() && !hushed() && works()[0], old = $('wrk'); if (!w) return old?.remove(); const e = old ?? h('', { id: 'wrk' }); if (!old) $('low').append(e); put(e, workCard(w, () => w.go()));
}
async function startMarks() { if (!await mayLeave()) return; clean(); await shut(true); marking = { mark: 'live', block: false }; panelOff(); search?.reset(); M.dots = false; redraw(); chips(); markCard(); }
function endMarks() { if (!marking) return; marking = null; M.dots = mode === 'edit' && can('edit'); put($('sheet')); $('sheet').className = ''; document.body.classList.remove('open', 'base'); redraw(); chips(); room(); }
function markCard() {
  const is = M.where() || M.last || 1, U = M.units.filter(u => u.h && u.i === is), n = U.filter(u => u.st).length;
  sheet([h('.hd', {}, h('div', {}, h('h2', {}, 'Mark houses'), h('p.sub', {}, marking.block ? 'Choose one, then tap a block.' : 'Choose one, then tap the houses. Tap again to take it off.')), h('button.rb.grey', { type: 'button', 'aria-label': 'Stop marking', onclick: endMarks }, icon('x', 19))), threeMarks(marking.mark, k => { marking.mark = k; markCard(); }), seg([[false, 'One house'], [true, 'Whole block']], marking.block, k => { marking.block = k; markCard(); }), h('p.sub.mkn', { 'aria-live': 'polite' }, `${num(n)} of ${num(U.length)} marked`)], 'mini');
}
// The colour changes at once. The server gets the taps one after the other. When one fails, that house goes back.
function markTap(s) {
  if (!s) return; const L = marking.block ? [...new Set([...blockOf([s.id])].map(i => unitOf(M.byId.get(i))))] : [unitOf(s)], to = L.every(u => u.st === marking.mark) ? null : marking.mark, was = L.map(u => u.st ?? null);
  for (const u of L) u.st = to; redraw(); markCard(); turn = turn.then(() => api('PUT', 'marks', { ids: L.map(u => u.id), mark: to })).catch(e => { L.forEach((u, i) => { const v = find(u.id); if (v?.st === to) v.st = was[i]; }); redraw(); if (marking) markCard(); toast(e.message); });
}

/* ---------- colours on the map ---------- */
M.fill = (s, u) => {
  if (M.preview) return s.mark === 'new' ? '#86d9ae' : s.mark === 'unsure' ? '#ffd166' : null;
  if (M.hits.has(u.id)) return '#c3d6e2';
  if (picker) return picker.can(u.id) ? '#fff3d6' : null;
  const f = now()?.fill; if (f) return f(u, s);
  if (M.layer === 'google' && !filter) return null; if (M.only) return u.b?.some(b => b.t === M.only && !(b.p && M.guest())) ? kindOf(M.only)[2] : null; const c = catOf(u); if (filter && u.b?.length && filter === shopCat()?.id) return c?.color ?? shopCat().color; const own = c?.color && c.color !== '#ffffff' && (!filter || filter === c.id) ? c.color : filter && c?.id === filter ? '#eef1f3' : null;
  // A mark. A mosque or a school that is in use keeps its own colour.
  return !filter && u.st && (marking || showMarks()) && (u.st !== 'live' || !own || c.icon === 'home') ? LAND[u.st] : own;
};
M.fade = (s, u) => !picker && !M.preview && !!now()?.fade?.(u, s);
const needsCopy = () => mods.some(m => of(m, 'modes').some(x => x.offline && x.can()));
// The map that is saved on this phone, and the mark that says what is in it. "tag": what the server has now, when it knows that already.
let copy9 = null, blueNo = 0;
// How sure the place of every block is. It comes after the map, and without internet there is none.
const blueOf = () => { const n = ++blueNo; if (M.drafts && M.place) api('GET', 'fit/lines', undefined, { silent: true }).then(r => { if (n === blueNo) setBlue(r.L); }).catch(() => {}); };
async function loadMap(tag, early) {
  const who = me?.username ?? '', mine = copy9?.user === who && copy9.tag ? copy9 : null; let b = mine && tag && tag === mine.tag ? mine.b : null, done = null;
  if (!b) { const r = early ?? await apiMap(mine?.tag); if (r) { copy9 = { user: who, ...r }; saveMap(who, r.tag, r.b, needsCopy()); } b = (r ?? mine).b; }
  // It was unpacked already while the server was asked. That one is used once: the map writes into it.
  if (copy9.m) { if (copy9.b === b) done = copy9.m; copy9.m = null; } const m = done ?? unpack(b), first = Number(store.get('isle')); if (first) M.first = first; M.drafts = ['map', 'editmap', 'collect'].some(r => can(r)); M.blue = null; setMap(m); blueOf(); bitsOf(m.bits); setPlace(m); locReady();
}

/* ---------- the top of the screen, and the search ---------- */
let search = null;
const round = (ic, t, f, c = '') => h('button.rb' + c, { type: 'button', 'aria-label': t, title: t, onclick: f }, icon(ic, 21)), av = (c = 'button', a = {}) => h(c + '.av', a, who().username[0].toUpperCase());
// The menu opens with the circle of the person. Its number says how many things wait. Before signing in it is the picture of a person.
const waits9 = () => groups().reduce((a, g) => a + g.L.reduce((b, l) => b + (Number(l.n?.()) || 0), 0), 0);
const menuBtn9 = c => h('button.rb.me9' + c, { type: 'button', 'aria-label': 'Menu', title: who() ? 'Menu' : 'Menu and sign in', onclick: () => side(true) }, who() ? av('i') : icon('user', 23), me && bdg(waits9));
const isleBtn = (...k) => app.location && h('button.loc', { type: 'button', id: 'isle', onclick: async () => { if (document.body.classList.contains('paged')) { if (!await mayLeave()) return; clean(); await closePage(true); } isles(); } }, icon('map', 18), ...k, h('b', {}, app.location));
// The words that find a type: its name, every word of it, and others, also in Dhivehi.
const kinds8 = new Map(), wordsOf = t => kinds8.get(t) ?? kinds8.set(t, ['other', 'place'].includes(t) ? [] : [kindOf(t)[0], ...kindOf(t)[0].split(' '), ...kindOf(t)[4].split(' ')].map(norm).filter(Boolean)).get(t);
function topBar() {
  let on = 0, L = []; const inp = h('input', { type: 'search', placeholder: 'House, shop or road', 'aria-label': 'Search a house, shop or road in English or Dhivehi', autocomplete: 'off', dir: 'auto', enterKeyHint: 'search' }), drop = h('.drop', { hidden: true }), clear = h('button.rb.grey', { type: 'button', hidden: true, 'aria-label': 'Clear search', onclick: () => { inp.value = ''; go(); inp.blur(); finding(false); } }, icon('x', 18));
  const finding = v => { document.body.classList.toggle('finding', v); room(); };
  const choose = async u => { drop.hidden = true; inp.blur(); finding(false); M.hits = new Set(); redraw(); if (await allow('search', u.house?.id ?? u.id)) openUnit(u, true); };
  const go = () => {
    const near = M.where() || M.last || 1, far = u => new Set(M.units.map(x => x.i)).size > 1 && h('span.isn', {}, isleName(u.i)), q = norm(inp.value), th = /[\u0780-\u07bf]/.test(q), q2 = nodv(q), score = u => { const v = base9(u); if (v < 9) return v; if (u.kO?.some(k => k.startsWith(q))) return 1.5; if (u.kO?.some(k => k.includes(q))) return 1.7; return u.biz && q.length > 2 && wordsOf(u.biz.t).some(k => k.startsWith(q)) ? 3 : 9; }, base9 = u => th ? u.kD.startsWith(q) ? 0 : u.kD.includes(q) ? 1 : q2 && u.kN.includes(q2) ? 2 : 9 : u.kE.startsWith(q) ? 0 : u.kE.includes(q) ? 1 : u.n && u.n === inp.value.trim() ? 2 : 9;
    L = q ? [...M.units.filter(u => u.h && !(u.loose && M.guest())), ...[...M.biz.values()].filter(e => !(e.biz.p && M.guest()))].map(u => [score(u), u]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || (b[1].i === near) - (a[1].i === near) || title(a[1]).localeCompare(title(b[1]))).map(x => x[1]) : []; on = 0; M.hits = new Set(capped('search') ? [] : L.map(u => u.house?.id ?? u.id)); const R = q ? M.roads.filter(r => th ? r.kD.includes(q) || q2 && r.kN.includes(q2) : r.kE.includes(q)).sort((a, b) => (th ? b.kD.startsWith(q) - a.kD.startsWith(q) : b.kE.startsWith(q) - a.kE.startsWith(q)) || (a.en ?? '').localeCompare(b.en ?? '')) : []; clear.hidden = !inp.value && !document.body.classList.contains('finding'); drop.hidden = !q; redraw();
    const also = u => { const i = th ? -1 : 0; if (i + base9(u) > 8 || base9(u) > 8) { const k = u.kO?.findIndex(x => x.includes(q)) ?? -1; if (k > -1) return h('small', {}, 'Also called ', h('bdi', {}, (u.biz ?? u).o[k])); } return u.biz ? h('small', {}, kindOf(u.biz.t)[0], placeName(u.house) && placeName(u.house) !== title(u) && [' in ', h('bdi', {}, placeName(u.house))]) : null; };
    put(drop, L.length + R.length ? [L.slice(0, 40).map((u, i) => h('button.res' + (i ? '' : '.on'), { type: 'button', onclick: () => choose(u) }, u.biz ? face(u.biz.t, u.biz.g) : bubble(u, 40, 19), h('div', {}, h('b', { dir: 'auto' }, title(u)), also(u) ? also(u) : u.en && u.dv ? h('span.dv', {}, u.dv) : u.n && h('small', {}, `Plot ${u.n}`)), far(u), icon('next', 17))), L.length > 40 && h('p.none', {}, capped('search') ? `${L.length - 40} more. Type more letters.` : `${L.length - 40} more are lit up on the map.`), R.slice(0, 8).map((r, i) => h('button.res' + (i || L.length ? '' : '.on'), { type: 'button', onclick: async () => { drop.hidden = true; inp.blur(); finding(false); M.hits = new Set(); redraw(); if (await allow('search', 'r' + r.id)) goRoad(r); } }, h('i.bub', { style: 'width:40px;height:40px;background:#dfe7ec' }, icon('way', 19)), h('div', {}, h('b', { dir: 'auto' }, r.en || r.dv), h('small', {}, r.en && r.dv ? ['Road, ', h('bdi', {}, r.dv)] : 'Road')), far(r), icon('next', 17)))] : h('p.none', {}, 'No house found. Try fewer letters.'));
  };
  inp.addEventListener('input', () => { if (norm(inp.value).length > 1) hook.did('search'); go(); }); inp.addEventListener('focus', () => { if (inp.readOnly) return; finding(true); clear.hidden = false; if (norm(inp.value)) drop.hidden = false; });
  inp.addEventListener('keydown', e => { const c = [...drop.querySelectorAll('.res')]; if (e.key === 'Escape') { inp.value = ''; go(); inp.blur(); finding(false); } if (!c.length) return; if (e.key === 'Enter') { e.preventDefault(); c[on].click(); } if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); c[on].classList.remove('on'); on = (on + (e.key === 'ArrowDown' ? 1 : c.length - 1)) % c.length; c[on].classList.add('on'); c[on].scrollIntoView({ block: 'nearest' }); } });
  const shutIn = !me && gate; if (shutIn) { inp.readOnly = true; inp.addEventListener('pointerdown', e => { e.preventDefault(); }); inp.addEventListener('click', () => { wantSearch = true; signIn(); }); inp.addEventListener('keydown', e => { if (e.key.length === 1 || e.key === 'Enter') { e.preventDefault(); wantSearch = true; signIn(); } }); }
  search = { focus: () => inp.focus(), reset: () => { if (inp.value) { inp.value = ''; go(); } drop.hidden = true; finding(false); }, hide: () => { drop.hidden = true; if (document.activeElement === inp) inp.blur(); finding(false); } };
  put($('top'), h('.tl', {}, menuBtn9('.mnu'), !wide() && isleBtn()),
    h('.tr', {}, round('search', 'Search a house', () => { finding(true); inp.focus(); if (inp.readOnly) inp.click(); }, '.srb'), h('span', { id: 'cats9' })));
  put($('dock'), h('.find1', {}, menuBtn9('.mnb'), icon('search', 20), inp, clear, h('span', { id: 'locs' })), drop);
  chips(); isleTick(true);
}
/* ---------- the categories ---------- */
// One button. A tap opens the list, the cross shows everything again.
// Under the categories of the houses stand the types of the businesses that are on the map, with their pictures.
const sift = k => { filter = k; M.onlyCat = typeof k === 'number' && HOUSEKIND[M.cats.find(c => c.id === k)?.icon] ? k : null; M.only = typeof k === 'string' ? k.slice(5) : null; };
function catBtn(C, K, top) {
  const c = M.only ? { name: kindOf(M.only)[0], kind: M.only } : C.find(x => x.id === filter), dot = x => x.kind ? h('i.cdot.kd9', {}, badge(x.kind, 24)) : h('i.cdot', { style: `background:${x.color}` }, icon(x.icon, 16)), set = k => { sift(k); redraw(); chips(); $('cats')?.focus({ preventScroll: true }); };
  const open = () => {
    if ($('lay')?.classList.contains('cat8')) return closeMenu(); closeMenu(); const line = (x, kids) => h('button.r' + ((x?.id ?? null) === filter ? '.on' : ''), { type: 'button', 'aria-pressed': String((x?.id ?? null) === filter), onclick: () => { closeMenu(); set(x?.id ?? null); } }, kids);
    const e = h('.isl.cat8', { id: 'lay', role: 'group', 'aria-label': 'Choose a category', onkeydown: k => { if (k.key === 'Escape') { k.preventDefault(); closeMenu(); $('cats')?.focus(); } } }, line(null, [h('i.cdot', { style: 'background:#e4eaee' }, icon('map', 16)), h('div', {}, 'Show all')]), C.map(x => line(x, [dot(x), h('div', {}, x.name)])), K.length > 0 && kindGrid(K, M.only, k => { closeMenu(); set('kind:' + k); })); if (K.length) e.classList.add('wd8');
    document.body.append(e); under9(e, $('cats')); $('cats').setAttribute('aria-expanded', 'true'); e.querySelector('button').focus({ preventScroll: true });
  };
  return h(top ? 'button.loc' : 'button.chip', { type: 'button', id: 'cats', class: (top ? c || wide() ? 'loc' : 'rb' : 'chip') + (c ? ' on' : ''), 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': c ? `${c.name}. Choose a category` : 'Choose a category', title: top && !c && !wide() ? 'Categories' : null, onclick: e => e.target.closest('.x9') ? (closeMenu(), set(null)) : open() }, c ? [dot(c), h('b', {}, c.name), h('span.x9', { title: 'Show all' }, icon('x', 16))] : top && !wide() ? icon('shop', 21) : [top && icon('shop', 18), h('b', {}, 'Categories'), icon('chev', 16)]);
}
/* ---------- the islands ---------- */
// People who are not signed in choose between the islands that are open to everyone.
const choices = () => M.islands.filter(i => (i.n || i.c) && (me || !i.hid)), isleName = id => M.islands.find(i => i.id === id)?.name ?? app.location;
let isleNow = null; const isleTick = force => { const b = $('isle'); if (!b) return $('draft')?.remove(); const id = M.where(), k = `${id} ${choices().length} ${M.rev}`; if (!force && k === isleNow) return; isleNow = k; const t = id ? isleName(id) : 'All islands', more = choices().length > 1; b.lastChild.textContent = t; b.setAttribute('aria-label', more ? `${t}. Choose an island` : `${t}. Show the whole island`); for (const e of document.querySelectorAll('.lc9 b')) e.textContent = t; draftNote(M.islands.find(i => i.id === id)); seatBar(); };
// Islands whose position nobody has called right yet say so, until the note is closed.
let noted = false; function draftNote(i) { const e = $('draft'), on = !!i?.dr && i.n > 0 && !noted && !M.preview; if (!on) return e?.remove(); if (!e) document.body.append(h('', { id: 'draft', role: 'note' }, icon('note', 17), h('span', {}, 'Draft map, may not be accurate yet'), h('button', { type: 'button', 'aria-label': 'Close this note', onclick: () => { noted = true; $('draft')?.remove(); } }, icon('x', 15)))); }
const goIsle = id => { closeMenu(); if (id) store.set('isle', String(id)); home(id); };
awaySet({ islands: () => choices().filter(i => i.n), go: id => goIsle(id), name: () => M.where() ? isleName(M.where()) : '', view: () => mode === 'view' && !M.preview && !waying() && !pinning() && !$('cover').firstChild,
  free: () => !M.sel && !typing() && !$('ovl') && !$('lay') && $('veil').hidden && !document.body.classList.contains('paged') });
function isles() {
  const L = choices(); if (L.length < 2) return home(); if ($('lay')?.classList.contains('isl')) return closeMenu(); closeMenu(); const at = M.where(), line = (id, t, s, ic) => h('button.r' + (id === at ? '.on' : ''), { type: 'button', 'aria-pressed': String(id === at), onclick: () => goIsle(id) }, icon(ic, 19), h('div', {}, t, s && h('small', {}, s)));
  const e = h('.isl', { id: 'lay', role: 'group', 'aria-label': 'Choose an island', onkeydown: k => { if (k.key === 'Escape') { k.preventDefault(); closeMenu(); $('isle')?.focus(); } } }, L.map(i => line(i.id, i.name, i.n ? i.hid ? 'Only after sign-in' : i.dr ? 'Draft, may not be accurate yet' : null : 'No drawing yet', i.n ? 'map' : 'leaf')), line(0, 'All islands', null, 'fit')); document.body.append(e); under9(e, $('isle')); e.querySelector('button').focus({ preventScroll: true });
}
// On a computer a small menu opens right under its button, whatever the text size is.
function under9(e, at) { if (!wide() || !at) return; const z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--z')) || 1, a = at.getBoundingClientRect(); Object.assign(e.style, { left: 'auto', right: Math.max(14, innerWidth - a.right) / z + 'px', top: (a.bottom + 10) / z + 'px', bottom: 'auto', maxHeight: (innerHeight - a.bottom - 24) / z + 'px', overflowY: 'auto' }); }
// The person: own settings, own requests, and signing out.
const bdg = (n, c = '') => { const e = h('em.bdg' + c, { hidden: true }); badges.push([e, n]); return e; };
function whoMenu(at) {
  if ($('lay')?.classList.contains('who9')) return closeMenu(); closeMenu(); const line = (ic, t, f, n) => h('button.r', { type: 'button', onclick: async () => { closeMenu(); await go2(f); } }, icon(ic, 19), h('div', {}, t), n > 0 && h('em.bdg.in9', {}, n)), T = k => called(k, LINES[k]).name;
  const e = h('.isl.who9', { id: 'lay', role: 'group', 'aria-label': who().username, onkeydown: k => { if (k.key === 'Escape') { k.preventDefault(); closeMenu(); at?.focus(); } } }, h('b.hh', { dir: 'auto' }, who().username), line('user', 'My settings', my9), !offline && can('requests') && line('note', T('requests'), () => fixesPage(P9), newFixes), !offline && (canFix || can('edit') || can('requests')) && line('send', T('mine'), () => minePage()), !offline && can('approve') && newPhotos > 0 && line('image', T('photos'), () => photosPage(), newPhotos), wide() && G9words() && about9(() => { closeMenu(); hubKey = ''; room(); markSide(); sideBadges(); }), line('out', 'Sign out', signOut)); document.body.append(e);
  under9(e, at);
  e.querySelector('button').focus({ preventScroll: true });
}
const my9 = () => mySettings(who(), offline, passwordPage, !!acct);
const goRoad = async r => { await shut(true); base(); roadShow(r); };
const go2 = async f => { if (await mayLeave()) { clean(); await f(); } };
const bubble = (u, s = 52, i = 24) => { const c = catOf(u); if (c?.kind) return badge(c.kind, s); const e = h('i.bub', { style: `width:${s}px;height:${s}px;background:${c && c.color !== '#ffffff' ? c.color : '#e4eaee'}` }, icon(c?.icon ?? 'home', i)); return e; };
function chips() {
  const at = $('chips'); if (!at) return; const chip = (kids, on, click, a = {}) => h('button.chip' + (on ? '.on' : ''), { type: 'button', onclick: click, 'aria-pressed': String(!!on), ...a }, kids);
  put($('cats9')); legend(); if (M.preview) return put(at); if (marking) return put(at, h('button.chip.md', { type: 'button', 'aria-label': 'Stop marking', onclick: endMarks }, icon('home', 18), 'Mark houses', icon('x', 16))); if (picker) return put(at, h('button.chip.md', { type: 'button', 'aria-label': 'Stop choosing', onclick: () => stopPicker() }, icon('list', 18), h('bdi', {}, picker.title), icon('x', 16)));
  const m9 = mode !== 'view' && now(), n9 = m9 && modeName(m9), leave = m9 && h('button.chip.md', { type: 'button', 'aria-label': `Leave ${n9}`, onclick: () => setMode('view') }, icon(m9.icon, 18), n9, icon('x', 16));
  if (m9?.chips) return put(at, !m9.panel && leave, m9.chips());
  const here = new Set([...M.biz.values()].filter(e => !(e.biz.p && M.guest())).map(e => e.biz.t)); if (M.only && !here.has(M.only)) { sift(null); redraw(); } const used = new Set(M.units.map(u => u.c)), C = M.cats.filter(c => used.has(c.id) || M.biz.size && c === shopCat());
  const ed = mode === 'edit' && can('edit'), inTop = mode === 'view' || mode === 'edit', K = TYPES.filter(k => here.has(k)), pickCat = C.length + K.length > 0 && !choosing && catBtn(C, K, inTop); if (inTop && pickCat) put($('cats9'), pickCat);
  put(at, leave, ed && !choosing && chip([icon('pin', 18), 'Add a place'], false, async () => { if (await mayLeave()) { clean(); addPlace(); } }), ed && !choosing && chip([icon('home', 18), 'Mark houses'], false, startMarks), ed && chip([icon('join', 18), 'Select areas'], choosing, () => choosing ? endChoose() : startChoose()), ed && !choosing && chip([icon('way', 18), 'Name a road'], false, async () => { if (await mayLeave()) { clean(); roadPin(); } }), !inTop && pickCat, ed && h('.legend', {}, h('i.dot'), 'No name yet'));
}

// What the small window beside a house needs.
const isShop = u => { const c = catOf(u); return !!c && !['home', 'leaf', 'empty', 'mosque'].includes(c.icon); };
M.signs = g => signs(g); M.still = () => !document.body.classList.contains('guide') && !!(M.sel || M.line || picker || choosing || pinning() || document.body.classList.contains('paged'));
let autoFol = false; // in some modes the map follows by itself, until the person moves it
M.recolor = () => chips();
const P9 = { more: () => seesMore(), full: u => openUnit(u, true, true), shop: u => isShop(u), look: async c => { await closePage(true); if (mode !== 'view') await setMode('view'); await shut(true); const A = c.a && find(c.a), B = c.t && find(c.t), P = c.kind === 'place' ? [A, B].filter(Boolean).flatMap(u => [[u.x0, u.y0], [u.x1, u.y1]]) : [[c.x - 45, c.y - 45], [c.x + 45, c.y + 45]]; if (!P.length) return; M.picks = new Set([A, c.kind === 'place' && B].filter(Boolean).flatMap(u => partsOf(u).map(s => s.id))); M.paintOver = c.x == null ? null : g => { const [x, y] = toScreen(c.x, c.y); g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = '#b3261e'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }; show(boxOf(P), { min: 2.4, max: 2.4 }); document.body.classList.add('busy'); const b = h('.pick', {}, h('b', {}, c.kind === 'place' ? 'Both plots are blue' : 'The red dot is the place'), h('p.sub', {}, c.kind === 'place' ? 'The house moves from one to the other.' : 'Nothing has changed yet.'), h('button.link', { type: 'button', onclick: () => { b.remove(); M.picks = M.paintOver = null; document.body.classList.remove('busy'); kick(); fixesPage(P9); } }, 'Back to the request')); document.body.append(b); }, bubble: (...a) => bubble(...a), cat: u => catOf(u), can, me: () => me, offline: () => offline, fix: () => canFix, leave: mayLeave, shut: f => shut(f), way: async u => { if (!await allow('way', u.house?.id ?? u.id)) return; popOff(); return wayTo(u); }, sent: () => countPhotos(), showAt: async u => { await closePage(true); if (mode !== 'view') await setMode('view'); openUnit(u, true); } };
// What the map offers to its own files and to modules. The list for modules is in module-kit/KIT.md.
Object.assign(app, {
  me: () => me, can, islands: () => M.islands.length ? M.islands.map(i => ({ id: i.id, name: i.name })) : [{ id: 1, name: app.location }], island: () => M.where() || M.last || 1, islandName: id => isleName(id), offline: () => offline, wide, unit: () => G.unit, now: () => mode, mode: k => setMode(k), place: () => G.place, ok: k => G.ok(k), more: () => summaryOpen,
  marks: { has: () => mode === 'view' && hasMarks(), on: showMarks, set: on => { store.set('marks', on ? '1' : '0'); keyShut = false; redraw(); legend(); } },
  open: (u, far = true, full) => openUnit(typeof u === 'string' ? find(u) : u, far, full), openHouse: async u => { await closePage(true); if (mode === 'view' && seesMore()) { await setMode('edit'); return openUnit(u, true, true); } openUnit(u, true); }, showAt: u => P9.showAt(typeof u === 'string' ? find(u) : u), look: () => locLook(),
  sheet: (k, c) => { sheet(k, c); room(); }, shut: f => shut(f), base: () => { if (!G.busy && !choosing) base(); }, head: (u, x) => head(u, x), bubble: (...a) => bubble(...a), select: id => pick(id), unpick: () => { popOff(); search?.hide(); pick(null); if (location.pathname !== '/') history.replaceState(null, '', '/'); }, unpop: () => popOff(),
  chips: () => chips(), room: () => room(), badges: () => sideBadges(), menu: () => { chips(); side(undefined, true); }, tone: id => { const m = mods.find(m => m.id === id); return id === 'main' ? 'green' : m ? toneOf(m) : 'slate'; }, ownMenu: () => ({ map: [['map', LINES.map], ...OWN.map(m => [m.id, m])], app: Object.entries(LINES).filter(([k]) => k !== 'map') }), room: () => room(), lines: () => drawLines(), lineAt: (x, y) => lineAt(x, y), reload: async () => { await loadMap(); chips(); }, boot: () => boot(), side: on => { if (!wide()) side(on); },
  choose: o => startPicker(o), pickOne: (t, test, done, cancel) => pickOne(t, test, done, cancel), busy: o => { G.busy = o; if (o) panelOff(); document.body.classList.toggle('busy', !!o); }, busyNow: () => !!G.busy,
  autoFollow: () => { if (!autoFol || !now()?.follow) return false; autoFol = false; return true; }, painted: () => { isleTick(); awayLine(); popPlace(); placeTick(); collectTick(); turnTick(); pinTick(); }, photos: () => countPhotos(), signIn: () => { wantSearch = false; signIn(); },
  leaving: async f => { if (await mayLeave()) { clean(); f(); } }, way: u => P9.way(u), alike, merge: mergePair, undoMerge, panel: () => { if (!hushed()) base(); }, front: id => toFront(id),
  fixes: () => fixesPage(P9), setPublic: v => { isPublic = v; }, setFix: v => { canFix = v; }, preview: v => { M.preview = v; }
});

panelSet({ open: (u, far) => openUnit(u, far), room: () => room(), leave: () => setMode('view'), find: () => { document.body.classList.add('finding'); room(); search.focus(); } });

/* ---------- modes ---------- */
const markSide = () => { const p = document.body.classList.contains('paged'); for (const x of document.querySelectorAll('.nv[data-k], #hub .nv')) x.classList.toggle('on', p ? !!x.closest('#hub') && !!pageAt && x.dataset.p === here : x.dataset.k === mode); for (const x of $('side').querySelectorAll('.rl')) x.classList.toggle('on', x.dataset.g === (hub ?? (p ? pageAt : groupAt()))); };
async function setMode(k) {
  here = null; closeMenu();
  if (k === mode && !document.body.classList.contains('paged')) return; if (G.busy) return toast('Finish what you are doing on the map first.'); pinEnd(); if (!await mayLeave()) return; clean(); if (choosing) endChoose(true); endMarks(); const m = modes().find(x => x.id === k); if (!m) return;
  if (!await collectLeave()) return; leave(); collectEnd(); changeEnd(); panelOff(); mode = k; if (hub) hub = groupAt(); pageAt = null; if (wide()) side(); autoFol = !!m.follow; if (!alone(k)) store.set('mode', k); sift(null); M.dots = k === 'edit' && can('edit'); put($('page')); document.body.classList.remove('paged'); await shut(true); markSide(); chips(); redraw();
  if (alone(k)) { if (!wide()) side(false); return k === 'place' ? enter() : k === 'change' ? change() : collect(); }
  if (m.follow && M.me && app.autoFollow() && !isTurning()) along(); base();
  if (m.enter) try { await m.enter(); } catch (e) { toast(e.message); } if (mode === k) { chips(); redraw(); app.base(); }
}

/* ---------- the card at the bottom (at the side on a computer) ---------- */
let summaryOpen = store.get('summary') !== '0';
function sheet(kids, kind = '') {
  closeMenu(); popOff(); const s = $('sheet'), had = s.firstChild; s.className = kind; put(s, h('button.gr', { type: 'button', 'aria-label': kind === 'sum' ? 'Show more or less' : 'Close' }), h('.sc', {}, kids)); s.scrollTop = 0; document.body.classList.add('open'); document.body.classList.toggle('base', kind === 'sum');
  if (!had) { s.classList.add('in'); s.addEventListener('animationend', () => s.classList.remove('in'), { once: true }); } room();
}
// What takes room on the map. --lo: how far the lowest card or bar reaches up. --up: the same with the lines above it, for the buttons at the right.
const seen9 = e => !!e && e.offsetHeight > 0, topOf = e => innerHeight - e.getBoundingClientRect().top;
const room = () => {
  seatBar(); seatHub(); const C = document.body.classList, css = document.documentElement.style, W = wide(), pb = $('wcd') ?? $('rqb') ?? $('pbot') ?? (W ? null : $('edp')) ?? document.querySelector('.pick'), s = pb ?? $('mbar') ?? (!W && !$('sheet').childElementCount && seen9($('strip')) ? $('strip') : $('sheet')), on = s.childElementCount > 0, was = M.units.length > 0 && atFit(), pl = pad.l, pr = pad.r;
  pad.l = W ? hubL + ((C.contains('pan') || C.contains('editing')) && !C.contains('paged') ? 336 : 0) : 0; pad.r = W && $('sheet').childElementCount && !pb ? 372 : 0;
  const card = (!W || pb) && on ? Math.max(0, topOf(s)) : 0, dock = !W && !card && !C.contains('finding') && seen9($('dock')) ? topOf($('dock')) : 0; css.setProperty('--lo', (card || dock) + 'px');
  pad.b = card || (W ? 0 : Math.max(dock, ...['lgd', 'wrk'].map($).filter(seen9).map(topOf))); const rb = $('rbar'), sb = $('side'); pad.t = W && sb.firstChild ? sb.getBoundingClientRect().bottom + 14 : seen9(rb) ? rb.getBoundingClientRect().bottom : 80; css.setProperty('--rb', pad.t + 'px'); C.toggle('tall', pad.b > innerHeight * .46); css.setProperty('--up', pad.b + 'px'); seatLoc(); if (pl !== pad.l || pr !== pad.r) { if (was) home(); else if (atStart()) start(); }
};
{ const o = new ResizeObserver(() => room()); o.observe($('sheet')); o.observe($('side')); } addEventListener('resize', room);
async function shut(force) { if (marking) { endMarks(); if (!force) return true; } if (picker) { if (force) dropPicker(); else { stopPicker(); return false; } } if (!force && G.busy) { await cancelBusy(); return false; } if (!force && !await mayLeave()) return false; clean(); popOff(); wayEnd(); pinEnd(); pick(null); M.line = null; kick(); search?.reset(); put($('sheet')); $('sheet').className = ''; document.body.classList.remove('open', 'base'); room(); if (location.pathname !== '/' || location.hash) history.replaceState(null, '', '/'); if (!force) base(); return true; }
{ // Pull the card down to close it.
  let y0 = null, d = 0; const s = $('sheet');
  s.addEventListener('pointerdown', e => { if (e.target.closest('.gr')) { y0 = e.clientY; d = 0; s.setPointerCapture(e.pointerId); } });
  s.addEventListener('pointermove', e => { if (y0 != null) { d = Math.max(0, e.clientY - y0); if (!wide()) s.style.transform = `translateY(${d}px)`; } });
  const up = async e => { if (y0 == null) return; y0 = null; s.style.transform = ''; if (s.className.includes('sum')) { if (d > 30 || d < 6) { summaryOpen = d > 30 ? false : !summaryOpen; store.set('summary', summaryOpen ? '1' : '0'); base(); } } else if (d > 70 || d < 6) shut(); };
  s.addEventListener('pointerup', up); const off = () => { if (y0 !== null) { y0 = null; s.style.transform = ''; } }; s.addEventListener('pointercancel', off); lifted(off);
  s.addEventListener('keydown', e => { if (e.target.classList.contains('gr') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (s.className.includes('sum')) { summaryOpen = !summaryOpen; base(); } else shut(); } });
}
addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented) return; if ($('side').classList.contains('on') && !wide()) side(false); else if (document.body.classList.contains('paged')) closePage(); else if (M.sel || M.line) shut(); });
// What the card shows when no house is chosen.
const hushed = () => choosing || !!marking || !!picker || M.preview || !!G.busy;
function base() {
  if (hushed()) { panelDraw(null); return; } const p = now()?.panel; let d = null; if (p) try { d = p(); if (d) d.name = nameIn(mode); } catch (e) { console.error(e); }
  if (d) { if (M.sel || M.line) { if (wide() || panelOn()) panelDraw(d); return; } put($('sheet')); $('sheet').className = ''; document.body.classList.remove('open', 'base'); panelDraw(d); return room(); } panelDraw(null);
  if (M.sel || M.line) return; const s = now()?.summary; if (s && s() !== false) return;
  put($('sheet')); $('sheet').className = ''; document.body.classList.remove('open', 'base'); room();
}
const head = (u, extra) => h('.hd', {}, bubble(u, 46, 23), h('div', {}, h('h2', { dir: 'auto' }, title(u)), u.en && u.dv && h('.dv', {}, u.dv), extra), h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: () => shut() }, icon('x', 19)));

let asked = 0;
async function openUnit(u, far, full) {
  if (!u || waying() === 'go') return; if (u.loose && mode === 'view' && seesMore()) { await setMode('edit'); if (mode === 'edit') openUnit(find(u.id), far, true); return; } const B = u.biz && mode === 'edit' && !full && !picker && !waying() ? u : null; if (u.alone) u = find(u.id); if (u.biz && mode !== 'view' && !waying() && !u.house.alone) u = u.house; if (pinning()) { search?.reset(); return show(u, { min: 1.6, max: 2.4 }); } if (picker) { search?.reset(); u = u.house ?? u; if (!M.units.includes(u)) return; if (!pickHouse(u)) return; return show(u, { min: 1.2, max: 2 }); } if (wayPicked(u)) return; wayEnd(); if (!await mayLeave()) return; clean(); popOff(); M.line = null; closeMenu(); if (document.body.classList.contains('paged')) { put($('page')); document.body.classList.remove('paged'); }
  const n = ++asked; search?.hide(); if (!await allow('open', u.house?.id ?? u.id) || n !== asked) return; pick(u.id); if (/^[pb]\d+$/.test(u.id)) history.replaceState(null, '', '/h/' + u.id);
  const go = () => { if (u.loose) return room(); room(); const k = view.k, [x, y] = toScreen(u.cx, u.cy), out = x < pad.l + 40 || x > innerWidth - pad.r - 40 || y < (wide() ? pad.t + 30 : 110) || y > innerHeight - pad.b - 40; if (far) show(u, { min: 1.2, max: 2 }); else if (out) show(u, { min: k, max: k }); };
  // View: a small window beside the house. The map keeps its zoom.
  if (mode === 'view' && !full && !u.loose) { hook.did('house'); put($('sheet')); $('sheet').className = ''; document.body.classList.remove('open', 'base'); room(); if (far) show(u, { min: 1.2, max: 2 }); return popUp(u, P9, far); }
  hook.did('house'); const m = now(); if (m?.card && !u.house?.alone) { try { await m.card(u); } catch (e) { return toast(e.message); } if (n === asked && M.sel === u.id) go(); return; }
  let a; const id9 = u.house?.id ?? u.id; try { a = await api('GET', 'address/' + id9); } catch (e) { if (n !== asked) return; if (e.status) return toast(e.message); a = { ...u, meters: undefined }; }
  if (n !== asked || M.sel !== u.id) return;
  // A business in Names: its form, or only its window and lines for someone who may not edit.
  const b = B && a.biz?.find(x => x.id === B.biz.id); if (b) { go(); return can('edit', u) ? bizForm(u, b, a) : sheet([bizCard(B, a), rowsBox(u, a, { id: b.id, en: b.en, dv: b.dv })], 'mini'); }
  mode === 'edit' && can('edit', u) && !full ? editCard(u, a) : u.biz ? sheet(bizCard(u, a), 'mini') : viewCard(u, a); go();
}
// The buttons of a house that come from modules, for the small window and the full card.
const quick = (u, a) => call('quick', u, a).map(q => ({ ...q, go: async () => { if (q.mode) { await setMode(q.mode); if (mode === q.mode) openUnit(find(u.id)); } else q.go(); } }));
// The facts first: the photo is small beside the name, and the buttons are in one row at the end.
function viewCard(u, a) {
  const D = (a.details ?? []).filter(d => d.value), own = !linesOf(u, a).some(x => x.rows?.length), tel = D.find(d => d.kind === 'phone') ?? (own && a.contact ? { value: a.contact } : null), c = catOf(a), st = MARK[find(u.id)?.st], sub = h('p.sub', {}, [c && c.icon !== 'home' && c.name, a.n && `Plot ${a.n}`, st && (a.n || c && c.icon !== 'home' ? st.toLowerCase() : st)].filter(Boolean).join(', '));
  if (!me) return sheet([head(u, sub), btn('Share', 'share', () => share(title(u), u.id), '.soft'), bizList(u, a)], 'mini');
  const ph = a.photos && photoBox(u, a, c, () => openUnit(find(u.id), false, true)), all = ph && h('.phw', { hidden: true }, ph), P = a.photos ?? [], best = [1, 2].map(n => P.find(p => p.slot === n && p.s === 'live') ?? P.find(p => p.slot === n)).find(Boolean), house = !c || c.icon === 'home', src = best ? '/api/photos/' + best.id : house ? '/house-front.svg' : null;
  const flip = () => { all.hidden = !all.hidden; thumb.setAttribute('aria-expanded', String(!all.hidden)); if (!all.hidden) all.scrollIntoView({ block: 'nearest' }); }, thumb = ph && h('button.thm', { type: 'button', 'aria-label': 'Show the photos large', 'aria-expanded': 'false', onclick: flip, style: src ? null : `background:${c.color}` }, src ? h('img', { src, alt: `Photo of ${title(u)}` }) : icon(c.icon, 30), best && h('span', {}, `${best.slot} of 2`));
  let first = true; const q = (ic, t, on, o = {}) => { const m = first; first = false; return h((o.href ? 'a' : 'button') + '.qa' + (m ? '.on' : ''), { ...(o.href ? o : { type: 'button', onclick: on }) }, h('i', {}, icon(ic, 21)), t); }, Q = quick(u, a).sort((x, y) => !!y.main - !!x.main), addPh = ph && !offline && (can('photos', u) || can('addphotos', u));
  sheet([h('.hd.hd4', {}, thumb || bubble(u, 46, 23), h('div', {}, h('h2', { dir: 'auto' }, title(u)), u.en && u.dv && h('.dv', {}, u.dv), sub), h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: () => shut() }, icon('x', 19))), all,
    rowsBox(u, a), bizList(u, a), call('house', u, a),
    own && a.contact && h('.card', {}, h('.rw', {}, h('span', {}, 'Contact number'), h('b', {}, a.contact))),
    D.length ? [h('.gh', {}, 'Details'), h('.card', {}, D.map(d => h('.rw', {}, h('span', {}, d.label), h('b', { dir: 'auto' }, d.kind === 'date' ? new Date(d.value).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : d.value))))] : a.details && h('p.none', {}, 'No details filled in yet.'),
    h('.qs.row9', {}, Q.map(x => q(x.icon, x.name, x.go)), can('edit', u) && !offline && q('pen', 'Edit', async () => { await setMode('edit'); openUnit(find(u.id)); }), can('edit', u) && !offline && !u.loose && !u.biz && q('shop', 'Business', () => app.leaving(() => placeBiz(u))), addPh && q('cam', 'Photo', () => { if (all.hidden) flip(); }), tel && q('phone', 'Call', null, { href: 'tel:' + tel.value.replace(/[^\d+]/g, '') }), q('share', 'Share', () => share(title(u), u.id)))]);
}

/* ---------- edit mode ---------- */
function editCard(u, a) {
  const S = M.byId.get(u.id), wide2 = e => { e.classList.add('w'); return e; };
  const shopNow = isShop(u);
  const boxes = [input('English name', 'en', a.en, { maxLength: 200 }), input('Dhivehi name', 'dv', a.dv, { dir: 'rtl', lang: 'dv', maxLength: 200 }), select('Category', 'c', [['', 'None'], ...M.cats.map(c => [c.id, c.name])], a.c), input('Plot number', 'n', a.n, { maxLength: 20 }),
    ...(a.details ?? []).map(d => d.kind === 'choice' ? select(d.label, 'd' + d.id, ['', ...new Set([...d.choices ?? [], ...d.value ? [d.value] : []])], d.value) : input(d.label, 'd' + d.id, d.value, { type: d.kind === 'date' ? 'date' : d.kind === 'phone' ? 'tel' : 'text', inputMode: d.kind === 'number' ? 'decimal' : null, dir: 'auto' })), !a.pl && select('Shown in search', 'h', [['yes', 'Yes'], ['no', 'No']], a.h ? 'yes' : 'no')].filter(Boolean);
  if (boxes.length % 2) wide2(boxes.at(-1));
  // The mark of this house. Tapping the same one again takes it off.
  const st = h('input', { type: 'hidden', name: 'st', value: a.st ?? '' }), own = h('.mkw'), three = () => put(own, threeMarks(st.value, k => { st.value = st.value === k ? '' : k; three(); st.dispatchEvent(new Event('input', { bubbles: true })); })); three();
  const f = form('Save', async f => {
    await api('PUT', 'address/' + a.id, { en: f.get('en'), dv: f.get('dv'), n: f.get('n'), c: f.get('c'), h: f.get('h') !== 'no', st: f.get('st'), details: (a.details ?? []).map(d => ({ id: d.id, value: f.get('d' + d.id) })) });
    clean(); await loadMap(); chips(); await shut(true); toast('Saved');
  }, own, st, h('.g2', {}, boxes)); f.classList.add('ed'); f.lastChild.prepend(icon('check'));
  sheet([h('.hd', {}, bubble(u, 46, 23), h('div', {}, h('h2', { dir: 'auto' }, a.en || a.dv ? `Edit ${a.en || a.dv}` : 'Edit address'), h('p.sub', {}, a.pl ? `Joined place, made of ${u.parts.length} areas` : S?.u && (a.en || a.dv || a.n) ? 'Not checked yet. Saving marks it as checked.' : 'Tap a box to change it')), h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: () => shut() }, icon('x', 19))), !a.pl && !u.place && h('.qs.one1', {}, h('button.qa', { type: 'button', onclick: async () => { if (await mayLeave()) { clean(); blockFrom(u.id); } } }, h('i', {}, icon('join', 21)), 'Whole block'), !S?.g && h('button.qa', { type: 'button', onclick: async () => { if (await mayLeave()) { clean(); splitBlock(S); } } }, h('i', {}, icon('ruler', 21)), 'Split this block'), h('button.qa', { type: 'button', onclick: async () => { if (await mayLeave()) { clean(); startChoose([u.id]); } } }, h('i', {}, icon('plus', 21)), 'Select more')), f,
    bizList(u, a), a.split && btn('Join the parts again', 'join', safe(async () => { if (!await ask('Join the parts again?', 'The lines of the split go away. Meters and details of all parts come together at the first part, and search still finds the names of the others.', 'Join')) return; const r = await api('POST', `address/${a.id}/undivide`); clean(); await loadMap(); chips(); await shut(true); toast('Joined again'); openUnit(find(r.id), true); }), '.soft'), a.merged && btn(h('span', {}, 'Undo: ', h('bdi', {}, a.merged.names.join(' and ')), a.merged.names.length > 1 ? ' are two houses' : ' is another house'), 'undo', async () => { if (!await ask('Two houses again?', 'Everything goes back to the house it came from. What was added since then stays here.', 'Undo')) return; clean(); await shut(true); await undoMerge(a.merged.id); }, '.soft'),
    btn(u.d ? (a.pl ? 'Move the entrance' : 'Move the door mark') : a.pl ? 'Mark the entrance' : 'Mark the door', 'door', async () => { if (await mayLeave()) { clean(); await shut(true); a.pl ? askEntrance(u) : pinStart('door', u); } }, '.soft'), u.d && h('button.link.red', { type: 'button', onclick: safe(async () => { await api('PUT', `address/${u.id}/door`, { remove: true }); clean(); await shut(true); await loadMap(); chips(); toast('Door mark removed'); }) }, 'Remove the door mark'), btn('All about this house', 'list', () => openUnit(u, false, true), '.soft'), shopNow && btn('Opening hours and phone', 'shop', () => shopCard(u, a), '.soft'),
    a.pl && btn('Split into areas again', 'join', safe(async () => { if (!await ask('Split this place?', 'The areas become separate again. The name, details and meters move to the largest one.', 'Split')) return; await api('POST', `places/${a.id}/split`); clean(); await loadMap(); chips(); await shut(true); toast('Split'); }), '.soft')]);
}
// Choosing houses on the map for a module: tap, whole block, or search.
// { title, note, no, can(id), count(id), ids, save(ids), back() }
async function startPicker(o) { await closePage(true); await shut(true); panelOff(); picker = { ...o, ids: new Set([...o.ids].filter(i => find(i) && !find(i).loose)), block: false }; redraw(); chips(); pickCard(); const L = [...picker.ids].map(find); if (L.length) show(boxOf(L.flatMap(u => [[u.x0, u.y0], [u.x1, u.y1]])), { min: 1.6, max: 1.6 }); }
function pickHouse(u, quiet) { if (!picker.can(u.id)) { if (!quiet) toast(picker.no ?? 'This house cannot be chosen'); return false; } picker.ids.has(u.id) && !quiet ? picker.ids.delete(u.id) : picker.ids.add(u.id); if (!quiet) pickCard(); return true; }
function pickCard() {
  const L = [...picker.ids], n = picker.count?.(L); M.picks = new Set(L.flatMap(i => partsOf(find(i)).map(s => s.id))); kick();
  sheet([h('.hd', {}, h('div', {}, h('h2', {}, L.length ? `${L.length} ${L.length === 1 ? 'house' : 'houses'}${n ? `, ${n}` : ''}` : 'Choose houses'), h('p.sub', {}, `Tap a house to add it or take it out.${picker.note ? ` ${picker.note}` : ''}`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Stop choosing', onclick: () => stopPicker() }, icon('x', 19))), seg([[false, 'One house'], [true, 'Whole block']], picker.block, k => { picker.block = k; pickCard(); }),
    btn('Save the list', 'check', safe(async e => { const b = e.currentTarget; b.disabled = true; const o = picker; try { await o.save([...o.ids]); if (picker === o) dropPicker(); } finally { b.disabled = false; } }))], 'mini');
}
function dropPicker() { if (!picker) return; picker = null; M.picks = null; put($('sheet')); $('sheet').className = ''; document.body.classList.remove('open', 'base'); redraw(); chips(); room(); kick(); }
const stopPicker = () => { const o = picker; dropPicker(); o?.back(); };
// Only for shops and services. The server refuses it for homes.
function shopCard(u, a) {
  const s = a.shop ?? {};
  const f = form('Save', async f => { await api('PUT', `address/${u.id}/shop`, { week: hoursIn(f, 'w', 'Saturday to Thursday'), friday: hoursIn(f, 'f', 'Friday'), phone: f.get('phone'), note: f.get('note'), public: !!f.get('public') }); clean(); toast('Saved'); await shut(true); }, hoursBox('Saturday to Thursday', 'w', s.week), hoursBox('Friday', 'f', s.friday), input('Phone number for customers', 'phone', s.phone, { type: 'tel', maxLength: 30 }), input('Note, such as Closed at prayer times', 'note', s.note, { maxLength: 120, dir: 'auto' }), h('.card', {}, sw('Show to the public', 'Only if the owner wants it', s.public, null, { name: 'public' }))); f.lastChild.prepend(icon('check'));
  sheet([h('.hd', {}, bubble(u, 46, 23), h('div', {}, h('h2', {}, 'Opening hours and phone'), h('p.sub', { dir: 'auto' }, title(u))), h('button.rb.grey', { type: 'button', 'aria-label': 'Back', onclick: async () => { if (await mayLeave()) { clean(); openUnit(find(u.id)); } } }, icon('left', 19))), f]); clean();
}
let whole = false;
const freeOf = a => { const T = [...a].filter(i => M.places.has(M.byId.get(i).g)); if (T.length) toast('Areas of a joined place were left out'); return [...a].filter(i => !T.includes(i)); };
const blockFrom = id => { const L = freeOf(blockOf([id])); startChoose(L); };
function startChoose(ids = []) { choosing = true; panelOff(); search?.reset(); pick(null); M.picks = new Set(ids); chips(); chooseCard(); kick(); }
function endChoose(quiet) { choosing = false; M.picks = null; put($('sheet')); document.body.classList.remove('open'); room(); kick(); if (!quiet) { chips(); base(); } }
function chooseCard() {
  const n = M.picks.size, L = [...M.picks];
  sheet([h('.hd', {}, h('div', {}, h('h2', {}, n ? `${n} ${n === 1 ? 'area' : 'areas'} selected` : 'Select areas'), h('p.sub', {}, whole ? 'Every tap takes the whole block.' : 'Tap an area to add it or take it out.')), h('button.rb.grey', { type: 'button', 'aria-label': 'Stop selecting', onclick: () => endChoose() }, icon('x', 19))),
    seg([[false, 'One area'], [true, 'Whole block']], whole, k => { whole = k; if (k && n) { M.picks = new Set(freeOf(blockOf(L))); kick(); } chooseCard(); }), n > 0 && h('.qs', {}, n > 1 && h('button.qa.on', { type: 'button', onclick: joinCard }, h('i', {}, icon('join', 23)), 'Join'), h('button.qa', { type: 'button', onclick: manyCard }, h('i', {}, icon('colors', 23)), 'Category'), h('button.qa', { type: 'button', onclick: () => startChoose() }, h('i', {}, icon('x', 23)), 'Clear'))], 'mini');
}
const joinCard = () => { const L = [...M.picks], named = L.map(i => M.byId.get(i)).find(s => s.en || s.dv); sheet([h('.hd', {}, h('div', {}, h('h2', {}, `Join ${L.length} areas`), h('p.sub', {}, 'They become one place. The lines of the map stay as they are.')), h('button.rb.grey', { type: 'button', 'aria-label': 'Back', onclick: async () => { if (await mayLeave()) { clean(); chooseCard(); } } }, icon('left', 19))),
  form('Make one place', async f => { const r = await api('POST', 'places', { ids: L, en: f.get('en'), dv: f.get('dv'), category: f.get('c') }); clean(); endChoose(true); await loadMap(); chips(); toast('Joined'); show(find(r.id)); askEntrance(find(r.id)); }, input('English name', 'en', named?.en, { maxLength: 200 }), input('Dhivehi name', 'dv', named?.dv, { dir: 'rtl', lang: 'dv', maxLength: 200 }), select('Category', 'c', [['', 'None'], ...M.cats.map(c => [c.id, c.name])], named?.c))]); };
const manyCard = () => { const L = [...M.picks]; sheet([h('.hd', {}, h('div', {}, h('h2', {}, 'Choose a category'), h('p.sub', {}, `For ${L.length} ${L.length === 1 ? 'area' : 'areas'}`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Back', onclick: chooseCard }, icon('left', 19))),
  h('.cats', {}, [...M.cats, { id: null, name: 'No category', color: '#ffffff', icon: 'empty' }].map(c => h('button', { type: 'button', onclick: safe(async () => { const r = await api('POST', 'many', { ids: L, category: c.id }); endChoose(true); await loadMap(); chips(); base(); toast(`${r.changed} changed`); }) }, h('i', { style: `background:${c.color}` }, icon(c.icon, 19)), c.name)))]); };

// One tap on the map answers a question, such as the plot of a row in an Excel file.
let picking = null;
async function pickOne(text, test, done, cancel) { await closePage(true); await shut(true); document.body.classList.add('busy'); const end = f => { picking = null; bx.remove(); document.body.classList.remove('busy'); f(); }, bx = h('.pick', {}, h('b', { dir: 'auto' }, text), h('button.link', { type: 'button', onclick: () => end(cancel) }, 'Cancel')); document.body.append(bx); picking = u => { const no = test(u); if (no) return toast(no); end(() => done(u)); }; }

/* ---------- the menu ---------- */
// The same lines for everyone's screen: on a phone a panel with large buttons, on a computer a slim bar with one panel beside it.
const mayset = () => ['fields', 'map', 'import', 'settings', 'history'].some(r => can(r));
let badges = [], hub = null, pageAt = null; // badges: [element, how many]. hub: the group whose column is open on a computer. pageAt: the group of the page that is open.
const TONES = ['yellow', 'blue', 'green', 'slate', 'teal', 'orange', 'red'], toneOf = m => { if (TONES.includes(m.tone)) return m.tone; const used = mods.map(x => x.tone), free = ['blue', 'teal', 'orange', 'red', 'yellow'].filter(t => !used.includes(t)); return free[mods.filter(x => x.name && !TONES.includes(x.tone)).indexOf(m) % free.length]; };
const groupAt = () => mods.find(m => modesOf(m).some(x => x.id === mode))?.id ?? 'map';
// [{ id, name, icon, tone, L: [{ key, icon, name, about, short, k: its mode, pg: it opens a page, n: its number, go }] }]
function groups() {
  const line = (key, go, o) => { const l = LINES[key], c = called(key, key === 'map' ? { ...l, about: called('view', OWN[0]).about } : l); return { key, icon: l.icon, name: c.name, short: c.mine ? null : l.short, about: c.about, go, ...o }; }, mk = (m, w) => { const c = called(w ? keyOf(w, m) : m.id, m); return { key: m.id, icon: m.icon, name: c.name, about: c.about, k: m.id, go: () => setMode(m.id) }; };
  const own = M.preview ? [] : OWN.filter(m => m.can()), O = [], g = called('map', LINES.map);
  if (own.length) O.push({ id: 'map', name: g.name, icon: 'map', tone: 'green', L: own.length < 2 ? [line('map', async () => { if (mode === 'view') await closePage(true); else await setMode('view'); }, { k: 'view' })] : own.map(m => mk(m)) });
  for (const m of mods.filter(m => m.name)) { const on = modesOf(m).map(x => x.id), L = inMenu(m).filter(([x, page]) => page ? !offline && (x.can?.() ?? true) : on.includes(x.id)).map(([x, page]) => { if (!page) return mk(x, m); const c = called(keyOf(m, x), x); return { key: keyOf(m, x), icon: x.icon, name: c.name, about: c.about, go: x.open, pg: true, n: x.badge }; }), c = groupOf(m); if (L.length) O.push({ id: m.id, name: c.name, about: c.about, icon: m.icon, tone: toneOf(m), L }); }
  O.push({ id: 'app', name: 'Main app', icon: 'set', tone: 'slate', L: [...offline ? [] : [can('names') && line('checknames', () => namesPage(n => { newNames = n; sideBadges(); }), { pg: true, n: () => newNames }), can('requests') && line('requests', () => fixesPage(P9), { pg: true, n: () => newFixes }), (canFix || can('edit') || can('requests')) && me && line('mine', () => minePage(), { pg: true }), can('approve') && line('photos', () => photosPage(), { pg: true, n: () => newPhotos }), can('people') && line('people', people, { pg: true }), can('stats') && line('stats', () => statistics(), { pg: true }), mayset() && line('settings', () => settings(), { pg: true })], line('share', () => share('LaamuMaps')), !me && !offline && !!hasTerms && line('terms', () => termsPage(), { pg: true })].filter(Boolean) }); return O;
}
const G9words = () => groups().some(g => g.L.length > 1);
const words9 = () => store.get('about') === '1', run9 = (l, g) => async () => { if (!await mayLeave()) return; clean(); if (wide()) hubTap = false; else side(false); await openLine(l, g); };
// Opens a line of the menu, and remembers a page for a start within half an hour.
const openLine = async (l, g) => { if (hub) hub = g.id; await l.go(); if (l.pg && document.body.classList.contains('paged')) { pageAt = wide() && !me ? l.key : g.id; here = l.key; } if (wide()) room(); markSide(); };
// One line of the menu: a button with its picture and its name, or with its small line too.
const tile9 = (l, g) => h('button.nv', { type: 'button', 'data-k': l.k || null, 'data-p': l.key, title: wide() && !words9() ? l.about : null, onclick: run9(l, g) }, h('i.t-' + g.tone, {}, icon(l.icon, 21), l.n && bdg(l.n)), h('span', { dir: 'auto' }, l.name, words9() && l.about && h('small', {}, l.about)));
const about9 = again => h('button.ab9', { type: 'button', role: 'switch', 'aria-checked': String(words9()), onclick: () => { store.set('about', words9() ? '0' : '1'); again(); } }, wide() ? 'Show what each button does' : 'Show descriptions', h('span.tg' + (words9() ? '.on' : '')));
const go9 = f => async () => { if (await mayLeave()) { clean(); side(false); f(); } };
const WAITS = ['checknames', 'requests', 'photos'];
// A wide line: the first of a group, with a button of its own. w: the work that is not finished, with how far it is.
const wide9 = (l, g, w) => h('button.nv.wd9.w-' + g.tone, { type: 'button', 'data-k': l.k || null, onclick: w ? async () => { side(false); await w.go(); } : run9(l, g) }, h('i.t-' + g.tone, {}, icon(l.icon, 21), l.n && bdg(l.n)), h('span', { dir: 'auto' }, l.name, w ? h('small', {}, `${w.text} done`) : l.about && h('small', {}, l.about), w?.bar != null && h('.bars.thin', {}, h('i', { style: `width:${Math.max(3, Math.min(100, w.bar * 100))}%` }))), h('em.go9', {}, w ? w.button ?? 'Continue' : l.k === mode ? 'On' : l.pg ? 'Open' : 'Start'));
// The buttons of a group without a lonely one at the end: four across, five when the phone is wide enough and it saves a row, two beside each other as rows.
function card9(g, W) {
  let L = g.L, top = null; const roomy = innerWidth / M.z >= 370, w = W.find(w => L.some(l => l.k === w.mode)); if (w) { const l = L.find(l => l.k === w.mode); top = wide9(l, g, w); L = L.filter(x => x !== l); } else if (L.length === 1 || (roomy && L.length > 4 ? L.length % 5 === 1 && L.length > 6 : L.length % 4 === 1)) { top = wide9(L[0], g); L = L.slice(1); }
  const n = L.length, c = n === 1 ? '.n1' : n === 2 ? '.n2' : roomy && [5, 9, 10, 13, 14, 15].includes(n) ? '.n5' : [3, 5, 6, 9].includes(n) ? '.n3' : '';
  return h('.cd9', {}, h('small.gh', { dir: 'auto' }, h('u.t-' + g.tone), g.name, g.about && words9() && h('i', {}, `, ${g.about}`)), words9() ? h('.mnt.wr9', {}, g.L.map(l => tile9(l, g))) : [top, n > 0 && h('.mnt' + c, {}, L.map(l => tile9(l, g)))]);
}
// Someone with few buttons gets large ones: the own work first, and nothing left over at the end.
function few9(G) {
  const O = [...G.filter(g => !['map', 'app'].includes(g.id)), ...G.filter(g => ['map', 'app'].includes(g.id))], A = O.flatMap(g => g.L.map(l => [l, g])), w = works()[0], at = w ? A.findIndex(([l]) => l.k === w.mode) : A[0] && !['map', 'app'].includes(A[0][1].id) && A[0][0].k ? 0 : -1, R = A.filter((_, i) => i !== at);
  return words9() ? h('.cd9', {}, h('.mnt.wr9', {}, A.map(([l, g]) => tile9(l, g)))) : [at >= 0 && wide9(...A[at], w), h('.few9', {}, R.map(([l, g]) => tile9(l, g)))];
}
function mine9(G9) {
  const T = G9.find(g => g.id === 'app'), Q = T?.L.filter(l => WAITS.includes(l.key)) ?? [], G = G9.map(g => g === T ? { ...g, L: g.L.filter(l => !Q.includes(l)) } : g).filter(g => g.L.length), n = G.reduce((a, g) => a + g.L.length, 0);
  return [Q.length > 0 && h('.wt9.q' + Q.length, {}, Q.map(l => h('button.nv', { type: 'button', onclick: run9(l, T) }, h('b', {}, num9(l.n), icon(l.icon, 19)), h('span', { dir: 'auto' }, l.name, words9() && l.about && h('small', {}, l.about))))), n <= 8 ? few9(G) : G.map(g => card9(g, works()))];
}
// A number that always shows, grey when nothing waits.
const num9 = n => { const e = h('em.n9'); badges.push([e, n, true]); return e; };
function side(on, quiet) {
  if (on) closeMenu();
  const s = $('side'), was = s.classList.contains('on'), G9 = groups(); badges = badges.filter(([e]) => !s.contains(e) && !$('hub')?.contains(e) && document.contains(e)); if (wide()) { s.className = 'bar'; s.inert = false; $('veil').hidden = true; slim(s, G9); return done(); } if (on === undefined) on = was; $('hub')?.remove(); if (!on && !s.firstChild) return done();
  const n = G9.reduce((a, g) => a + g.L.length, 0), few = n <= 9, y = s.querySelector('.list')?.scrollTop ?? 0, tiles = (L, c = '') => h('.mnt' + (words9() ? '.wr9' : c), {}, L);
  put(s, h('button.gr', { type: 'button', 'aria-label': 'Close the menu', onclick: () => side(false) }), h('.brand', {}, who() ? h('button.me1', { type: 'button', 'aria-label': 'My settings', onclick: go9(my9) }, av('i'), h('div', {}, h('b', { dir: 'auto' }, who().username), h('small', {}, 'My settings'))) : h('b', {}, 'LaamuMaps'), app.location && h('button.lc9', { type: 'button', 'aria-label': 'Choose an island', onclick: async () => { if (await mayLeave()) { clean(); side(false); await closePage(true); isles(); } } }, icon('map', 17), h('b', {}, M.islands.length > 1 && M.where() ? isleName(M.where()) : app.location)), h('button.rb.grey', { type: 'button', 'aria-label': 'Close the menu', onclick: () => side(false) }, icon('x', 19))),
    h('.list', {}, me ? mine9(G9) : few ? tiles(G9.flatMap(g => g.L.map(l => tile9(l, g))), '.big') : G9.map(g => [h('small.gh', { dir: 'auto' }, g.name, g.about && words9() && h('i', {}, `, ${g.about}`)), tiles(g.L.map(l => tile9(l, g)))]), !who() && about9(() => side(true, true))), who() ? h('.ft9', {}, about9(() => side(true, true)), h('button.so9', { type: 'button', 'aria-label': 'Sign out', onclick: go9(signOut) }, icon('out', 18), 'Sign out')) : [joins && btn('Make a free account', 'plus', () => { side(false); registerPage(); }, '.soft'), btn('Sign in', 'user', () => { side(false); signIn(); })]);
  s.className = on ? 'on' : ''; s.inert = !on; $('veil').hidden = !on; s.querySelector('.list').scrollTop = y; if (on && !was) { s.tabIndex = -1; s.focus({ preventScroll: true }); } done();
  function done() { markSide(); sideBadges(); room(); }
}
// The bar on top of a computer: the map, every module and the main app, then the search, what waits, the island and the person. Visitors have only a few lines, so those stand in the bar themselves.
function slim(s, G9) {
  const T = G9.find(g => g.id === 'app'), tab = (g, pic, t, f, a) => h('button.rl', { type: 'button', 'data-g': g, onclick: f, ...a }, pic, h('span', { dir: 'auto' }, t)), one = (l, g) => tab(l.key, icon(l.icon, 18), l.short ?? l.name, run9(l, g));
  const open = g => async () => { if (g.L.length < 2) return run9(g.L[0], g)(); closeMenu(); search?.hide(); hub = hub === g.id ? null : g.id; hubTap = true; room(); markSide(); sideBadges(); };
  put(s, h('button.lg', { type: 'button', 'aria-label': 'Show the whole island', onclick: async () => { if (!await mayLeave()) return; clean(); if (hubOver) hubOff(); await closePage(true); pageAt = null; markSide(); home(); } }, icon('pin', 23)),
    h('.list', {}, me ? G9.map(g => tab(g.id, h('u.t-' + g.tone), g.name, open(g), g.L.length > 1 && { 'aria-expanded': 'false' })) : G9.flatMap(g => g.L.map(l => one(l, g)))), h('span', { id: 'fs9' }),
    h('.en9', {}, me && T.L.filter(l => WAITS.includes(l.key)).map(l => h('button.rb', { type: 'button', 'aria-label': l.name, title: l.name, onclick: run9(l, T) }, icon(l.icon, 21), bdg(l.n))), isleBtn(icon('chev', 15)),
      who() ? h('button.rb.who9', { type: 'button', 'aria-label': 'You and your settings', title: who().username, onclick: e => whoMenu(e.currentTarget) }, av('i')) : [joins && h('button.rl.jn8', { type: 'button', onclick: () => registerPage() }, h('span', {}, 'Make a free account')), h('button.rl.sgr', { type: 'button', onclick: () => signIn() }, icon('user', 19), h('span', {}, 'Sign in'))]));
  isleTick(true);
}
// The bar never cuts anything off: when it is too narrow its parts get smaller, and at last it takes two rows. The search stands in its free part.
function seatBar() {
  const s = $('side'), d = $('dock').style, f = $('fs9'); if (!wide() || !f) { if (d.width) d.left = d.width = d.top = ''; return; } const css = document.documentElement.style;
  s.classList.remove('n1', 'n2', 'n3'); for (const c of ['n1', 'n2', 'n3']) { if (s.scrollWidth <= s.clientWidth) break; s.classList.add(c); }
  const r = f.getBoundingClientRect(); const w = Math.min(r.width, 460); d.left = r.left + (r.width - w) / 2 + 'px'; d.width = w + 'px'; d.top = r.top + 'px'; css.setProperty('--t', s.getBoundingClientRect().bottom + 14 + 'px');
}
document.fonts?.ready.then(() => room());
// At the left under the bar: the buttons of one group in a column. It stays open while someone works, and everything else stands beside it (--h, hubL).
// Too low for all buttons: the name stands beside the icon ('low9'). Too narrow for a column beside the list: it lies over it and closes after a choice (hubOver).
let hubKey = '', hubL = 14, hubOver = false, hubTap = false;
function seatHub() {
  const B = document.body.classList, css = document.documentElement.style, p = $('pan'), g = wide() && hub && !M.preview && me ? groups().find(g => g.id === hub && g.L.length > 1) : null, old = $('hub'), none = () => { $('hub')?.remove(); hubKey = ''; hubL = 14; hubOver = false; css.setProperty('--h', '14px'); }; B.toggle('pan', !!p && wide());
  const say = on => { for (const x of $('side').querySelectorAll('.rl[aria-expanded]')) x.setAttribute('aria-expanded', String(on && x.dataset.g === hub)); }; say(!!g); if (!g) return none();
  const k = JSON.stringify([g.id, words9(), g.name, g.L.map(l => [l.key, l.name, l.about]), innerWidth, innerHeight, css.getPropertyValue('--t'), getComputedStyle(document.documentElement).getPropertyValue('--z'), document.fonts?.status]), e = old ?? h('', { id: 'hub', role: 'group' });
  if (k !== hubKey || !old) { const top = old?.scrollTop ?? 0, at = e.contains(document.activeElement) ? document.activeElement.dataset.p : null, same = e.dataset.g === g.id; hubKey = k; e.dataset.g = g.id; badges = badges.filter(([x]) => !e.contains(x)); e.setAttribute('aria-label', g.name); e.classList.remove('low9', 'more9'); put(e, h('.mnt' + (words9() ? '.wr9' : '.rw9'), {}, g.L.map(l => tile9(l, g)))); if (!old) $('side').after(e); const high = () => e.scrollHeight > e.clientHeight + 1; if (!words9()) e.classList.toggle('low9', high()); e.classList.toggle('more9', high()); if (same) e.scrollTop = top; if (at) e.querySelector(`[data-p="${at}"]`)?.focus(); }
  const w = e.offsetWidth; hubOver = w > 0 && innerWidth - (w + 24 + (p && !B.contains('paged') ? 336 : 0)) < 600; if (hubOver && !hubTap) { hub = null; say(false); none(); return markSide(); }
  hubL = w && !hubOver ? w + 24 : 14; css.setProperty('--h', hubL + 'px');
}
function hubOff() { if (hub === null) return; hub = null; room(); markSide(); }
addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented || !$('hub') || !hubOver && !$('hub').contains(document.activeElement) && !$('side').contains(document.activeElement)) return; const g = hub; hubOff(); $('side').querySelector(`.rl[data-g="${g}"]`)?.focus(); });
const sideBadges = () => { for (const [e, n, all] of badges) { let v = 0; try { v = n(); } catch {} e.textContent = v > 99 ? '99+' : v || (all ? '0' : ''); e.hidden = !v && !all; if (all) e.classList.toggle('no', !v); } seatBar(); };
let newPhotos = 0; const countPhotos = async () => { if (can('requests') && !offline) try { newFixes = (await api('GET', 'corrections', null, { silent: true })).length; sideBadges(); } catch {} if (can('names') && !offline) try { newNames = await countNames(); sideBadges(); } catch {} if (!can('approve') || offline) return; try { newPhotos = (await api('GET', 'photos', null, { silent: true })).length; sideBadges(); } catch {} };
$('veil').addEventListener('click', () => side(false)); hook.page = () => { if (!document.body.classList.contains('paged')) pageAt = here = null; markSide(); room(); };
{ // Pull the menu down to close it.
  let y0 = null, d = 0; const s = $('side'), off = () => { y0 = null; s.style.transform = ''; }; lifted(off); s.addEventListener('pointerdown', e => { if (!wide() && e.target.closest('.gr,.brand')) { y0 = e.clientY; d = 0; } }); addEventListener('pointermove', e => { if (y0 !== null) { d = Math.max(0, e.clientY - y0); s.style.transform = d > 4 ? `translateY(${d}px)` : ''; } }); addEventListener('pointerup', () => { if (y0 === null) return; off(); if (d > 70) side(false); }); addEventListener('pointercancel', off); }

/* ---------- account and start ---------- */
const passwordPage = forced => { const f = form('Save password', async f => { if (f.get('password') !== f.get('again')) throw Error('The two new passwords are not the same.'); await api('POST', 'password', { old: f.get('old'), password: f.get('password') }); clean(); if (forced) boot(); else { await closePage(true); toast('Password changed'); } }, input('Current password', 'old', '', { type: 'password', autocomplete: 'current-password', required: true }), input('New password (at least 8 characters)', 'password', '', { type: 'password', autocomplete: 'new-password', required: true, minLength: 8 }), input('New password again', 'again', '', { type: 'password', autocomplete: 'new-password', required: true })); if (forced) cover('Choose your password', 'You were given a first password. Pick your own to continue.', f); else page('Change password', null, f); };
async function signOut() { for (const m of mods) if (m.hooks.leave && await m.hooks.leave() === false) return; try { await api('POST', 'logout'); } catch (e) { if (e.status !== 401) return toast(e.message); } store.set('in', ''); began = null; store.set('left', ''); await keep.wipe(); copy9 = null; await dropMods(); me = acct = null; boot(); }
const eyeBox = l => { const i = l.querySelector('input'), b = h('button.eye', { type: 'button', 'aria-label': 'Show the password', onclick: () => { const on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.setAttribute('aria-label', on ? 'Hide the password' : 'Show the password'); put(b, icon(on ? 'eyeoff' : 'eye', 19)); } }, icon('eye', 19)); l.append(b); return l; };
const lined = (ic, l) => { l.classList.add('lined'); const t = l.firstChild, i = l.querySelector('input'); i.placeholder = t.textContent; const s = h('span.vh', {}, t.textContent); t.replaceWith(s); l.prepend(icon(ic, 18)); return l; };
const loginForm = () => { const f = form('Sign in', async f => { const enter = async out => { try { await withRobot(robot => api('POST', 'login', { username: f.get('username'), password: f.get('password'), touch: ipad, out, robot }, { silent: true })); } catch (e) { if (e.status !== 409 || !e.data?.devices) throw e; const [t, s, c] = choose(e.data, enter, form, () => signIn()); cover(t, s, c); return; } clean(); began = null; store.set('left', ''); await boot(); }; await enter(); }, lined('user', input('Username', 'username', '', { required: true, autocomplete: 'username', autocapitalize: 'none' })), eyeBox(lined('lock', input('Password', 'password', '', { type: 'password', autocomplete: 'current-password', required: true })))); f.dataset.loose = '1'; f.lastChild.prepend(icon('out', 18)); return f; };
const signIn = () => cover(look0?.title || 'LaamuMaps', look0?.note, loginForm(), !!joins && h('button.link.jn9', { type: 'button', onclick: () => registerPage() }, 'Make a free account'), isPublic ? { back: true } : joins ? { back: () => startPage(), word: 'Back' } : { back: false });
// The page before the map: a small card in the middle, with the logo, a title and a note on top.
const cover = (t, s, ...k) => { const o = k.at(-1)?.back !== undefined ? k.pop() : {}; put($('cover'), h('.cv', {}, h('.in3', { role: 'dialog', 'aria-label': t }, h('.tp', {}, h('img', { src: look0?.logo ? '/api/logo?v=' + look0.logo : '/icon.svg', alt: '' }), h('h1', { dir: 'auto' }, t), s && h('p', { dir: 'auto' }, s)), k.flat().some(Boolean) && h('.cc', {}, k), o.back && h('button.bk2', { type: 'button', onclick: () => { clean(); wantSearch = false; if (o.word) return o.back(); put($('cover')); start9(); } }, icon(o.word ? 'left' : 'map', 17), o.word ?? 'Back to the map')))); if (matchMedia('(pointer:fine)').matches || wantSearch) $('cover').querySelector('input')?.focus({ preventScroll: true }); };
hook.lost = () => { if (!who()) return; if (!store.get('in')) toast('Please sign in again'); me = acct = null; boot(); };
joinSet({ robot: () => robot9, look: () => look0, boot: () => boot(), signIn: () => signIn(), signOut: () => signOut(), eye: l => eyeBox(l), back: () => { if (!isPublic) return startPage(); put($('cover')); start9(); } });
// No connection at the start: it tries again by itself.
let wait9 = 0; const later9 = () => { clearTimeout(wait9); wait9 = setTimeout(async () => { try { if ((await fetch('/api/state', { cache: 'no-store' })).ok) return boot(); } catch {} if (wait9) later9(); }, 5000); }, noNet = () => { later9(); const u = store.get('in'); return cover('LaamuMaps', u ? 'No connection. You are still signed in. It opens by itself when the internet is back.' : 'No connection. It opens by itself when the internet is back.', btn('Try again', null, boot)); };

M.hold = s => { if (mode !== 'edit' || marking || !s || picking || G.busy || M.preview || document.body.classList.contains('paged')) return false; if (M.places.has(s.g)) { toast('This belongs to a joined place. Split it first.'); return true; } mayLeave().then(y => { if (!y) return; clean(); const L = freeOf(blockOf([s.id])); startChoose(choosing && M.picks ? [...M.picks, ...L] : L); }); return true; };
M.tap = (s, p) => { closeMenu(); if (pinning() && pinTap(s)) return; if (mode === 'collect') return collectTap(p); if (mode === 'change') return void changeTap(s, p).catch(e => toast(e.message)); if (M.preview || mode === 'place' || pinning() || document.body.classList.contains('busy') && !picking && !G.busy) return; if (layerTap(p)) return; if (marking) return markTap(s); if (!picking && !choosing && !picker && !waying()) { const l = isleAt(...p); if (l) return goIsle(l); const c = roadAt(...p); if (c) return roadCard(c); if (mode === 'view' || mode === 'edit') { const b = bizAt(...p); if (b) return openUnit(b); } if (mode === 'edit' && (!s || !unitOf(s).h)) { const r = roadNameAt(...p); if (r) return mayLeave().then(y => { if (y) { clean(); roadEdit(r); } }); } } if (wayTap(unitOf(s))) return; if (!picking && !choosing && !picker && (closeMenu(), call('tap', p).some(Boolean))) return; const u = unitOf(s); if (picker) { if (!s) return; if (!picker.block) return void pickHouse(u); const L = [...new Set([...blockOf([s.id])].map(i => unitOf(M.byId.get(i))))].filter(x => picker.can(x.id)); if (!L.length) return toast(picker.none ?? 'No house in this block can be chosen'); const out = L.every(x => picker.ids.has(x.id)); for (const x of L) out ? picker.ids.delete(x.id) : pickHouse(x, true); return pickCard(); } if (picking) { if (u) picking(u); return; } if (choosing) { if (!s) return; if (M.places.has(s.g)) return toast('This belongs to a joined place. Split it first.'); { const on = M.picks.has(s.id), B = whole ? freeOf(blockOf([s.id])) : [s.id]; for (const i of B) on ? M.picks.delete(i) : M.picks.add(i); } chooseCard(); return kick(); } if (u && mode === 'view' && !u.h && !u.en && !u.dv) return M.sel || M.line ? shut() : undefined; if (u) openUnit(u); else if (M.sel || M.line) shut(); };
M.down = () => { if (hubOver) hubOff(); touched(); search?.hide(); closeMenu(); };
let zoomEnd = null; lifted(() => zoomEnd?.());
function tools() {
  const hold = (ic, t, f) => { let a, b; const end = () => { clearTimeout(a); clearInterval(b); zoomEnd = null; }; return h('button.zm', { type: 'button', 'aria-label': t, onpointerdown: () => { zoomEnd?.(); zoomEnd = end; zoomBy(f); a = setTimeout(() => b = setInterval(() => zoomBy(f ** .35), 90), 380); }, onpointerup: end, onpointerleave: end, onpointercancel: end, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zoomBy(f); } } }, icon(ic, 21)); };
  put($('tool'), h('.stk', {}, h('button', { type: 'button', id: 'layb', 'aria-label': 'Map layers', 'aria-expanded': 'false', hidden: true, onclick: () => menu() }, icon('layers', 20)), hold('plus', 'Zoom in', 1.7), hold('minus', 'Zoom out', 1 / 1.7), turnButtons(), h('button.fit', { type: 'button', hidden: !G.ok('home'), 'aria-label': 'Show the whole island, then all islands', onclick: () => homeNext() }, icon('fit', 20)))); loc = locButton(); $('tool').append(loc); seatLoc(); menuBtn(); locReady();
}
// The pin sits in the search bar on a phone. When a card covers the bar, it moves to the other buttons.
let loc = null;
const seatLoc = () => { const to = $('locs'); if (!loc) return; const at = !wide() && to && !['open', 'strip'].some(c => document.body.classList.contains(c)) && !waying() && !pinning() ? to : $('tool'); if (loc.parentNode !== at) at.append(loc); };
const linked = () => /^\/h\/([pb]\d+)/.exec(location.pathname)?.[1] ?? /^#([pb]\d+)$/.exec(location.hash)?.[1];
// The first visit comes before the question for the place.
let hasTerms = false; const start9 = async () => { await welcome(); if (!$('cover').firstChild) locAsk(); };
/* ---------- the first page ---------- */
// me.first: the button that this person's groups, or the person alone, start with. Without it the app opens as it always did, in the way to use the map that was used last.
// Whoever comes back within half an hour stays where they were, because a phone loads the app again by itself. began: who the app has opened for. here: the page of the menu that is open.
const HALF = 30 * 6e4; let began = null, here = null;
const lineOf = key => { const [a, b] = key.includes('/') ? key.split('/') : [null, key]; for (const g of groups()) if (a ? g.id === a : !mods.some(m => m.id === g.id)) { const l = g.L.find(l => l.key === key || l.k === b); if (l) return { l, g }; } return null; };
const leftAt = () => { try { const [u, at, page] = JSON.parse(store.get('left')); return u === me?.username && Date.now() - at < HALF && at <= Date.now() ? { page } : null; } catch { return null; } };
const leaving9 = () => { if (began) store.set('left', JSON.stringify([began, Date.now(), here])); };
// What a start opens: { mode } and, for a page, { go }. null: as it always did.
function startWith() {
  if (!me?.first || offline || began === me.username || linked() || wantSearch) return null;
  const was = leftAt(); if (was) { const x = was.page && lineOf(was.page); return x?.l.pg ? { go: x } : null; }
  const x = lineOf(me.first); return x?.l.k && !alone(x.l.k) ? { mode: x.l.k } : { mode: 'view', go: x };
}
// The app was not closed but nobody looked at it for a long time: that is opening it again. Never while somebody is in the middle of something.
async function firstAgain() {
  const x = lineOf(me.first); if (x?.l.k) return setMode(x.l.k); if (document.body.classList.contains('paged')) await closePage(true); if (mode !== 'view') await setMode('view'); if (x) await openLine(x.l, x.g);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return leaving9(); if (!began || !me?.first || offline || leftAt() || typing() || choosing || picking || marking || $('cover').firstChild) return;
  const who9 = began; began = null; firstAgain().catch(e => toast(e.message)).finally(() => { began = who9; });
});
addEventListener('pagehide', leaving9);
async function boot() {
  clearTimeout(wait9); wait9 = 0;
  picking = null; choosing = whole = false; panelOff(); dropPicker(); clean(); wayEnd(); pinEnd(); leave(); collectEnd(); changeEnd(); popOff(); locOff(); resetLayers(); newPhotos = newFixes = newNames = 0; M.preview = false; document.querySelectorAll('.pick,.ask').forEach(e => e.remove()); for (const i of ['top', 'dock', 'chips', 'tool', 'sheet', 'page', 'side']) put($(i)); $('sheet').className = ''; $('side').className = ''; hub = null; badges = []; mods.length = 0; loc = null; $('veil').hidden = true; document.body.className = ''; pick(null); M.picks = null; M.hits = new Set(); sift(null); offline = false;
  let kept = null, s; const saved9 = copy9 ? Promise.resolve(copy9) : savedMap().then(c => { if (c?.b) try { c.m = unpack(c.b); } catch { return null; } return c; }), early9 = saved9.then(c => c?.tag ? null : apiMap(null, true).catch(() => null)); /* nothing saved: the map is asked for at once */ try { s = await api('GET', 'state' + (ipad ? '?t=1' : ''), null, { silent: true }); }
  catch (e) { const k = await keep.get('me'), m = await saved9; if (e.status) return cover('LaamuMaps', e.message, btn('Try again', null, boot)); if (!k || !m || m.user !== k.username) return noNet(); s = { user: k }; offline = true; Object.assign(s, await keptMods()); kept = m.old ? JSON.parse(m.old) : m.m ?? unpack(m.b); }
  me = s.user ?? null; acct = s.account ?? null; joins = !!s.join; robot9 = !!s.robot; setLimits(s.caps, s.offer, joins ? () => registerPage() : null); setNames(s.menu); app.location = s.location ?? ''; isPublic = !!s.public; gate = s.search !== 'open'; canFix = !!s.fix; G.needLoc = s.loc !== false; G.off = new Set(me ? [] : s.off ?? []); M.turn = G.ok('turn'); hasTerms = !!s.first; G.counts = !!s.count; visitIs(s.first); countIf(() => !offline && s.count && (me ? !me.mustChange : isPublic && accepted())); look0 = s.signin ?? look0; if (s.mark) setMark(s.mark, redraw); if (who()?.prefs?.size) store.set('size', who().prefs.size); applySize();
  if (s.setup) return s.local ? cover('Welcome', 'Create the first admin account for LaamuMaps.', form('Create admin', async f => { if (f.get('password') !== f.get('again')) throw Error('The two passwords are not the same.'); await api('POST', 'setup', { username: f.get('username'), password: f.get('password') }); clean(); await boot(); }, input('Username', 'username', '', { required: true, autocapitalize: 'none' }), input('Password (at least 8 characters)', 'password', '', { type: 'password', autocomplete: 'new-password', required: true, minLength: 8 }), input('Password again', 'again', '', { type: 'password', autocomplete: 'new-password', required: true }))) : cover('Not ready yet', 'Open the app on the server computer first to create the admin account.');
  // Signed out from somewhere else, or not used for a long time. The copies on this phone go, work that waits to be sent stays.
  if (who()) { if (!offline) store.set('in', who().username); } else if (store.get('in')) { store.set('in', ''); await keep.wipe(); await dropMods(); copy9 = null; setTimeout(() => toast('This device was signed out'), 600); }
  if (!me && !isPublic) return acct ? acct.state === 'closed' ? closedPage(acct.username) : waitPage(acct.username) : joins && !wantSearch ? startPage() : cover(look0?.title || 'LaamuMaps', look0?.note, loginForm());
  // Other rights than before, or no account any more: the copies on this phone go. What waits to be sent stays.
  const had9 = offline ? null : await keep.get('me'), of9 = u => JSON.stringify([u?.username, [...u?.rights ?? []].sort(), Object.entries(u?.at ?? {}).sort(), u?.isles ?? null]); if (had9 && of9(had9) !== of9(me)) { await keep.wipe(); await dropMods(); copy9 = null; } else copy9 = await saved9; if (copy9 && copy9.user !== (me?.username ?? '')) { copy9 = null; await keep.del('map'); }
  if (me?.mustChange) return passwordPage(true);
  await openMods(s.modules); if (kept) { setMap(kept); setPlace(kept); } if (offline && !modes().some(m => m.offline)) return noNet();
  put($('cover')); const want = store.get('mode'), has = modes(); mode = me && !alone(want) && has.some(m => m.id === want) ? want : 'view'; const first9 = startWith(); if (first9?.mode) { mode = first9.mode; store.set('mode', mode); } if (offline) mode = has.find(m => m.offline).id; autoFol = !!now()?.follow; M.dots = mode === 'edit' && can('edit');
  if (!offline && needsCopy()) { keep.set('me', me); saveMods(s); }
  topBar(); tools(); hub = mode === 'view' ? null : groupAt(); pageAt = null; side(false, true);
  if (!offline) { try { const e9 = await early9; await loadMap(s.map, e9); } catch (e) { return cover('LaamuMaps', e.message, btn('Try again', null, boot)); } } chips(); redraw(); base(); await callEach('boot', mode); chips(); app.base();
  if (me && !offline) sendLeft(me.username).then(n => n && toast(`${n} ${n === 1 ? 'reading was' : 'readings were'} still on this phone. Sent, and someone checks ${n === 1 ? 'it' : 'them'}.`));
  if (offline) toast('No internet. You can keep working.'); const u = find(linked()); if (u) openUnit(unitOf(u), true); else if (linked()) { history.replaceState(null, '', '/'); toast('This address is not on the map.'); } if (wantSearch && me) search.focus(); wantSearch = false; began = me?.username ?? null; here = null; if (first9?.go) await openLine(first9.go.l, first9.go.g).catch(e => toast(e.message)); countPhotos(); start9();
  for (const f of ['16px Faruma', '16px Figtree', '600 16px Figtree']) document.fonts.load(f, f.includes('Fa') ? 'އ' : 'a').then(redraw);
}
// Glass costs work to draw, so simple phones get plain panels.
if ((navigator.deviceMemory ?? 8) <= 2 || (navigator.hardwareConcurrency ?? 8) <= 2) document.documentElement.classList.add('weak');
// The server has a newer version. At the start the map opens again by itself, later the person chooses.
let late = false, started = false; const typing = () => !!document.querySelector('form') || G.busy || alone(mode) || !!waying() || pinning() || !!picker || $('sheet').querySelector('.ph') || document.body.classList.contains('finding');
hook.newer = b => { if (late) return; late = true; let was; try { was = sessionStorage.getItem('fresh'); sessionStorage.setItem('fresh', b); } catch {} if (!started && was !== b) return location.reload(); document.body.append(h('button.chip', { id: 'newv', type: 'button', onclick: async () => { if (await mayLeave()) { clean(); location.reload(); } } }, icon('up', 17), 'New version. Tap to refresh')); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && late && !typing()) location.reload(); });
addEventListener('online', () => { if (offline) boot(); }); addEventListener('offline', () => { if (now()?.offline) toast('No internet. Your work waits on this phone.'); });
let width = innerWidth; addEventListener('resize', () => { if ($('lay')?.classList.contains('who9')) closeMenu(); if ((width >= 900) !== wide() && $('side').firstChild) { topBar(); side(false, true); base(); } width = innerWidth; });
addEventListener('hashchange', () => { const u = find(linked()); if (u && M.sel !== u.id) openUnit(unitOf(u), true); });
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});
// A page about one island (seo.js) opens the map on that island: /?island=4
const isle9 = Number(new URLSearchParams(location.search).get('island')); if (Number.isInteger(isle9) && isle9 > 0) { store.set('isle', String(isle9)); history.replaceState(null, '', '/'); }
boot().finally(() => { started = true; });