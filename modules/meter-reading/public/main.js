// Meter reading: the three ways to use the map (Read, Check, Meters), the pages, and what a house shows.
import { h, icon, api, toast, form, input, select, card, row, item, tag, btn, page, closePage, ask, clean, safe, when, monthName, num, colorField, sees, M, view, find, show, boxOf, toScreen, pad, title, app } from '../../kit.js';
import { R, STATES, stateOf, stateName, stateTone, whyOf, accessPage, kindOf9, said, usedOf, sentOf, listName, second, valueName, costOf, totalOf, mayFix, fixPage, money, loadMonth, loadQueue, flush, waiting, status, needsCheck, isDone, readPage, waitPage, meterName, meterUnit, thisMonth, mineOf, tally } from './read.js';
import { toConfirm, confirmPage, photoOf, ownPage, listPage } from './list.js';
import { everyPanel, enterEvery, mineNow } from './every.js';
import { metered, loadMetered, enterMeters, forgetMeters, metersPanel, meterCard, missing, houseRows, named } from './meters.js';
import { walkPanel, startWalk, goStraight, closest, onlyThis, showAll } from './walk.js';
import { between } from './bill.js';
import { historyCard, together, latest } from './history.js';
import { housesPage, housesChanged } from './houses.js';
import { listsPage } from './lists.js';
import { metersPage } from './all.js';
import { pricesPage } from './prices.js';
import { trialPage } from './trial.js';
import { dashPage } from './dash.js';
import { samplesPage } from './samples.js';
const can = (r, at) => app.can(r, at), on = (r, at) => can(r, at) && !app.offline();

/* ---------- colours on the map ---------- */
// White is drawn too, because the land has a colour of its own.
const colorOf = t => R.colors[t] ?? null, sees9 = () => can('meter-reading.all');
const readFill = u => { const t = status(u.id); return t ? colorOf(t) : null; }, key = (c, t) => h('span', {}, h('i', { style: `background:${c}` }), t);
// The colours themselves are in the bar of the list. Here is only what is out of the ordinary.
function readChips() {
  const W = app.wide() ? 0 : waiting().length;
  return [app.now() === 'read' && !app.wide() && onlyThis() && h('button.legend', { type: 'button', dir: 'auto', onclick: showAll }, icon('list', 18), onlyThis()), R.test && h('.legend.on8', { role: 'status' }, 'Test mode'), app.offline() && h('.legend.off', {}, icon('off', 18), 'No internet'), W > 0 && h('button.legend', { type: 'button', onclick: () => waitPage() }, icon('up', 18), `${W} waiting to send`)];
}
let pen = null; const penOf = () => on('check') || on('fields') ? pen ??= h('button.link.pen8', { type: 'button', onclick: () => readingColors() }, icon('pen', 15), 'Change the colours') : null;
const openHistory = safe(async (u, id, back) => { const at = M.sel, a = await api('GET', 'address/' + u.id); if (M.sel !== at) return; clean(); historyCard(u, a.meters, id, { sheet: k => app.sheet(k), back: back ?? (() => app.open(u, false, true)), again: x => openHistory(u, x, back), can, offline: app.offline() }); });

/* ---------- Read ---------- */
// The own houses come into view, when none of them is.
function toMine() {
  if (M.sel) return; const U = [...R.by.keys()].filter(mineOf).map(id => find(id)).filter(u => u && !u.loose); if (!U.length) return; const at = !app.wide() && find(app.front()), inside = u => { const [x, y] = toScreen(u.cx, u.cy); return x > pad.l && y > pad.t && x < innerWidth - pad.r && y < innerHeight - pad.b; };
  if (at && !at.loose) { if (!inside(at)) show(at, { min: 1.2, max: 2.2 }); } else if (!U.some(inside)) show(boxOf(U.map(u => [u.cx, u.cy])), { min: .2, max: 2.2 });
}
const onList9 = (L, u) => { const N = [...new Set(L.map(m => listName(m, u) && m.ln).filter(Boolean))]; return N.length > 0 && h('p.sub.rln7', { dir: 'auto' }, `Reading list name: ${N.join(', ')}`); };
// Only the meters of the own list can be read here.
function readCard(u) {
  const every = R.by.get(u.id) ?? [], L = every.filter(m => m.mine), open9 = m => ['todo', 'access'].includes(stateOf(m)), next = L.find(open9), one = L.length === 1, home = () => { if (M.sel !== u.id) return; one ? app.shut() : readCard(u); }, way = goStraight(u);
  const ended = async () => { if (M.sel !== u.id) return; const left = (R.by.get(u.id) ?? []).find(x => stateOf(x) === 'todo' && x.mine); app.select(u.id); if (left) { toast('Saved. Now the next meter.'); go(left); } else { await app.shut(true); app.base(); closest(); } };
  const shut9 = () => accessPage(L.filter(m => stateOf(m) === 'todo'), { show: k => app.sheet(k), back: home }, ended), go = (m, pic) => readPage(m, { pic, access: stateOf(m) === 'todo' && shut9, nth: L.length > 1 ? `Meter ${L.indexOf(m) + 1} of ${L.length}` : '', show: k => app.sheet(k), back: home }, ended);
  if (app.front() !== u.id) app.front(u.id); if (way?.access && L.some(m => stateOf(m) === 'todo')) return shut9(); if (way && next) return go(next, way.pic); const wait = L.filter(m => stateOf(m) === 'confirm'), sure = m => confirmPage(toConfirm(m ? [m] : wait).filter(x => x.month === R.month), async () => { await closePage(true); app.open(u); });
  const T = totalOf(L), D = L.filter(isDone), fix = m => fixPage(m, { show: k => app.sheet(k), back: () => { if (M.sel === u.id) readCard(u); } }, () => { if (M.sel === u.id) readCard(u); });
  const line = m => { const s = said(m), w = usedOf(m), c = costOf(m), un = meterUnit(m); return h('.ed9', {}, h('i.' + (m.k === 'water' ? 'drop' : 'bolt'), {}, icon(m.k === 'water' ? 'drop' : 'bolt', 19)), h('div', {}, h('b', { dir: 'auto' }, meterName(m)), h('small', {}, `${num(s.v)} ${un}${w != null ? `, used ${num(w)}` : ''}`), m.net && h('small', {}, s.b != null ? `Sent back ${num(s.b)}${sentOf(m) != null ? `, ${num(sentOf(m))} this time` : ''}` : 'No number for power sent back'), c != null && h('small', {}, money(c)), m.was != null && !m.w && h('small', {}, `Changed ${when(m.ea)}. It was ${num(m.was)}.`), m.w && h('small', {}, 'Waiting to be sent')), mayFix(m) && (m.w || !app.offline()) ? h('button.edb', { type: 'button', onclick: () => fix(m) }, icon('pen', 16), 'Edit') : m.ck ? h('span.ckd', {}, icon('lock', 15), 'Checked') : tag('Done', 'ok')); };
  app.sheet([app.head(u, h('p.sub', {}, L.length ? `${D.length} of ${L.length} read in ${monthName(R.month)}` : ''), onList9(L, u)), u.loose && h('.note.warn', {}, icon('pinoff', 20), h('span', {}, 'This house has no place on the map yet.')), !L.length && h('p.none', {}, every.length || !R.all ? 'This house is not on your list.' : 'This house has no meters yet.' + (can('addmeters', u) ? '' : ' Ask someone who adds meters.')),
    T && h('.tot9', {}, h('div', {}, `Total for ${monthName(R.month)}`, h('small', {}, `${T.n} ${T.n === 1 ? 'meter' : 'meters'}, estimate`)), h('b', {}, money(T.sum))), D.length > 0 && h('.card.eds', {}, D.map(line)),
    L.length > D.length && card(L.filter(m => !isDone(m)).map(m => item(m.k === 'water' ? 'drop' : 'bolt', meterName(m), stateOf(m) === 'access' ? whyOf(m.vis) : [m.no, m.net && 'net meter'].filter(Boolean).join(', '), tag(stateName[stateOf(m)], stateTone[stateOf(m)]), () => stateOf(m) === 'confirm' ? sure(m) : go(m), m.k === 'water' ? 'drop' : 'bolt'))),
    next ? btn(next.vis ? 'Read it now' : 'Enter the reading', 'cam', () => go(next)) : wait.length > 0 && btn('Confirm the number', 'check', () => sure()), h('.lks', {}, D.some(m => !mayFix(m)) && h('button.link', { type: 'button', onclick: async () => { const m = D.find(m => !mayFix(m)); if (await ask('Read this meter again?', `${meterName(m)} already has a reading this month. The new one goes to checking.`, 'Read again')) go(m); } }, 'Read a meter again'), L.length > 0 && !R.test && !app.offline() && h('button.link', { type: 'button', onclick: () => openHistory(u, L[0].id, () => readCard(u)) }, 'Older readings'), can('addmeters', u) && !app.offline() && h('button.link', { type: 'button', onclick: () => missing(u) }, 'A meter is missing here'))]);
}
const readingColors = back => page('Reading colours', { back: typeof back === 'function' ? back : null, sub: 'Only used while reading, the same for everyone' }, form('Save colours', async f => { await api('PUT', 'readingcolors', Object.fromEntries(STATES.map(([k]) => [k, f.get(k)]))); clean(); await app.reload(); typeof back === 'function' ? back() : closePage(true); toast('Saved'); }, STATES.map(([k, t]) => colorField(t, k, R.colors[k]))));
/* ---------- Everyone: for the manager, and for the people who were chosen ---------- */
async function everyCard(u) {
  let a = null; if (!app.offline()) try { a = await api('GET', 'address/' + u.id); } catch (e) { toast(e.message); } if (M.sel !== u.id || app.now() !== 'check') return;
  const L = R.by.get(u.id) ?? [], tile = (t, v) => h('.tile', {}, h('small', {}, t), h('b', {}, v)), readers = m => R.people.filter(p => p.ids.includes(m.id)).map(p => p.name).join(', ');
  app.sheet([app.head(u, h('p.sub', {}, L.length ? `${L.length} ${L.length === 1 ? 'meter' : 'meters'}, ${monthName(R.month)}` : 'No meters here'), onList9(L, u)), L.map(m => {
    const s = stateOf(m), v = m.vis, x = said(m), src = s === 'done' ? m.ph && m.r ? `/api/readings/${m.r}/photo` : null : v ? photoOf(v) : null, used = usedOf(m), c = costOf(m), who = s === 'done' ? m.rb : v?.by ?? readers(m), old = (R.test ? [] : a?.meters?.find(y => y.id === m.id)?.h ?? []).filter(r => r.m < R.month).slice(0, 2);
    return h('.card.ev9', {}, h('.wlk', {}, h('i.' + (m.k === 'water' ? 'drop' : 'bolt'), {}, icon(m.k === 'water' ? 'drop' : 'bolt', 19)), h('div', {}, h('b', { dir: 'auto' }, meterName(m)), h('small', { dir: 'auto' }, who || 'On nobody\'s list')), tag(stateName[s], stateTone[s])),
      src && h('button.evp9', { type: 'button', 'aria-label': 'Show the whole photo', onclick: () => sees('Photo of the meter', src) }, h('img', { src, alt: 'Photo of the meter', loading: 'lazy' })), s !== 'todo' && h('p.hn', { dir: 'auto' }, [s === 'access' && whyOf(v), when(s === 'done' ? x.at : v.at), !src && 'no photo'].filter(Boolean).join(', ')),
      h('.tiles', {}, !R.test && tile(m.lm ? monthName(m.lm) : 'Before', m.lv != null ? num(m.lv) : 'None'), tile(s === 'done' ? 'This month' : 'Number', x ? num(x.v) : v?.value != null ? `${num(v.value)}?` : 'Not yet')), used != null && row('Used', `${num(used)} ${meterUnit(m)}${c != null ? `, ${money(c)}` : ''}`), m.net && row('Power sent back', x?.b != null ? `${num(x.b)}${sentOf(m) != null ? `, ${num(sentOf(m))} this time` : ''}` : v?.back != null ? `${num(v.back)}?` : 'Not yet'), old.map(r => row(`${monthName(r.m)}, ${r.by}`, num(r.v))),
      s === 'confirm' && can('check', u) && btn('Confirm the number', 'check', () => confirmPage(toConfirm([m]).filter(y => y.month === R.month), async () => { await closePage(true); app.open(u); })), a && !R.test && h('button.link', { type: 'button', onclick: () => openHistory(u, m.id, () => everyCard(u)) }, 'Older readings')); })]);
}
/* ---------- checking ---------- */
let checks = [];
const billLine = r => { if (r.kind !== 'electricity' || !r.last) return null; const b = between(r.last, { m: r.month, v: r.value, at: r.at }, R.prices, r.fee, true); return b && row('Used', `${num(b.used)} kWh in ${b.days} days${!r.net && b.bill?.total != null ? `, MVR ${b.bill.total.toLocaleString('en', { minimumFractionDigits: 2 })}` : ''}`); };
async function checkCard(u) {
  try { checks = await api('GET', 'checks'); } catch (e) { return toast(e.message); } if (M.sel !== u.id) return;
  const L = checks.filter(r => r.a === u.id), F = { lower: 'Lower than last time', high: 'Much higher than usual', nolocation: 'No location was saved', gallery: 'The photo is from the gallery', notlisted: 'This meter was not on the list of the reader', second: 'This meter has two readings this month', far: 'The reader was far from this house', ended: 'This person could no longer read here when it arrived', noback: 'The power sent back was not written', backlow: 'The power sent back is lower than last time' };
  const after = async t => { clean(); toast(t); await loadMonth().catch(() => {}); if (M.sel === u.id) { await checkCard(u); if (!checks.some(r => r.a === u.id)) { await app.shut(true); app.base(); } } };
  if (!L.length) return everyCard(u);
  const nb = (t, x) => h('.tile', {}, h('small', {}, x ? monthName(x.m) : t), h('b', {}, x ? num(x.v) : 'None'));
  const sb = (t, v) => h('.tile', {}, h('small', {}, t), h('b', {}, v != null ? num(v) : 'None')), twos = new Map(L.filter(r => r.net).map(r => [r.id, second({ net: true, lb: r.last?.back }, r.back)]));
  app.sheet([app.head(u, onList9(R.by.get(u.id) ?? [], u)), L.map(r => h('.card.ck', {}, h('b.t', {}, `${named(r)}, ${r.number}`), r.late && h('.note.warn', {}, icon('clock', 20), h('span', {}, h('b', {}, `Added later for ${monthName(r.month, true)}`), h('small', {}, `By ${r.by}, ${when(r.added)}${r.reason ? `. ${r.reason}` : ''}`))), r.flags.map(f => h('.note.bad', {}, icon('warn', 20), h('span', {}, F[f] ?? f))), r.photo ? h('img.photo', { src: `/api/readings/${r.id}/photo`, alt: 'Photo of the meter' }) : h('p.none', {}, 'No photo was added'),
    h('.tiles.t3', {}, nb('Before', r.last), h('.tile.me2', {}, h('small', {}, 'This one'), h('b', {}, num(r.value))), nb('After', r.next)), r.net && h('.tiles.t3', {}, sb('Sent back before', r.last?.back), h('.tile.me2', {}, h('small', {}, 'Sent back'), h('b', {}, r.back != null ? num(r.back) : 'None')), sb('After', r.next?.back)), billLine(r), row(r.late ? 'Date of the reading' : 'Read by', r.late ? new Date(r.at).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : `${r.by}, ${when(r.at)}`), r.lat != null && h('a.link', { href: `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`, target: '_blank', rel: 'noopener' }, `Open the place in Google Maps (${Math.round(r.acc)} m)`),
    form('Approve', async f => { const v = f.get('value').trim().replace(',', '.'); await api('PUT', 'readings/' + r.id, { value: v, ...(twos.has(r.id) && { back: twos.get(r.id).typed() ?? undefined }) }); await after(+v === r.value && (!twos.has(r.id) || twos.get(r.id).value() === null || +twos.get(r.id).value() === r.back) ? 'Approved' : 'Corrected'); }, (() => { const l = input(valueName(r, `Reading in ${(r.kind === 'water' ? 'm³' : 'kWh')}`), 'value', r.value, { inputMode: 'decimal', required: true }), i = l.querySelector('input'); i.classList.add('big'); i.addEventListener('input', () => i.form.querySelector('.btn').textContent = +i.value.replace(',', '.') === r.value ? 'Approve' : 'Save the corrected number'); return l; })(), twos.get(r.id)?.field),
    h('button.link.red', { type: 'button', onclick: safe(async () => { if (await ask(r.late ? 'Refuse this reading?' : 'Remove this reading?', r.late ? 'The month stays empty. The history keeps a note.' : 'The meter goes back to "To read". The history keeps a note.', r.late ? 'Refuse' : 'Remove', 'Keep it', true)) { await api('PUT', 'readings/' + r.id, { remove: true }); await after(r.late ? 'Refused' : 'Removed'); } }) }, r.late ? 'Refuse this reading' : 'Remove this reading')))]);
}
const monthPage = safe(async (m = thisMonth()) => {
  const j = await api('GET', 'month?m=' + m), n = j.meters.filter(x => x.r).length, c = j.meters.filter(x => x.s === 'check').length, L = []; for (let d = new Date(thisMonth() + '-15'), i = 0; i < 24; i++, d.setMonth(d.getMonth() - 1)) L.push([d.toISOString().slice(0, 7), monthName(d.toISOString().slice(0, 7), true)]);
  page('Monthly report', 'Every month, with the Excel file', select('Month', 'm', L, m, { onchange: e => monthPage(e.target.value) }), h('.bars', {}, h('i', { style: `width:${j.meters.length ? n / j.meters.length * 100 : 0}%` })), card(row('Read', num(n)), row('Still to read', num(j.meters.length - n)), row('To check', num(c))), h('a.btn', { href: '/api/readings.xlsx?m=' + m, download: '' }, icon('file'), 'Export to Excel'));
});


// The same page as "Get my list", straight from the menu.
const uploadPage = safe(async () => { if (app.offline()) return toast('This needs internet.'); if (!R.month) await loadMonth(); await ownPage(undefined, true); });
const mylistPage = safe(async () => { await loadMonth(); listPage(); });

/* ---------- what the map gets from this module ---------- */
export default function start() {
  Object.assign(R, { open: true, month: null, meters: [], by: new Map(), queue: [], last: null, prices: null, mine: null, given: null, own: null, lists: [], friends: [], plain: [], asks: { to: [], from: [] }, view: 'all', colors: {}, test: null }); forgetMeters();
  R.changed = () => { app.chips(); if (['read', 'check'].includes(app.now())) { app.base(); app.panel(); } app.badges(); };
  return {
    modes: [
      { id: 'read', name: 'Reading', about: 'Read the meters, house by house', icon: 'gauge', can: () => can('read'), offline: true, follow: true, fill: readFill, fade: u => R.mine?.ids.length > 0 && !mineOf(u.id), chips: readChips, panel: () => walkPanel(penOf()), card: readCard, enter: async () => { startWalk(); await loadMonth(); if (app.now() === 'read') toMine(); } },
      { id: 'check', name: 'Progress of everyone', about: 'Who has read what this month', icon: 'bars', can: sees9, fill: u => { const t = mineNow(u.id); return t === 'check' ? '#a9b8c2' : t && colorOf(t); }, short: 'Everyone', chips: readChips, panel: () => everyPanel(can('meter-reading.report') && monthPage, penOf()), card: u => can('check', u) && needsCheck(u.id) ? checkCard(u) : everyCard(u), enter: () => { enterEvery(); return loadMonth(); } },
      { id: 'meters', name: 'Add meters', short: 'Meters', about: 'Put a meter on a house', icon: 'bolt', can: () => can('addmeters'), fill: u => metered[u.id] ? '#c9deec' : u.h && can('addmeters', u) ? '#fff3d6' : null, chips: () => h('.legend', {}, key('#c9deec', 'Has a meter'), key('#fff3d6', 'No meter yet')), panel: metersPanel, card: meterCard, enter: enterMeters }],
    pages: [
      { id: 'mylist', after: 'read', icon: 'list', name: 'My reading list', about: 'What is left, with Excel', can: () => can('meter-reading.view'), open: () => mylistPage(), badge: () => R.asks.to.filter(a => a.state === 'waiting').length },
      { id: 'dash', after: 'read', icon: 'chart', name: 'Dashboard', about: 'Numbers and charts', can: () => can('meter-reading.dash'), open: () => dashPage() },
      { id: 'test', after: 'read', icon: 'spin', name: 'Test mode', about: 'Switch it on or off', can: () => can('meter-reading.test'), open: () => trialPage(), badge: () => R.test ? 'On' : 0 },
      { id: 'upload', after: 'read', icon: 'scan', name: 'Upload my list', about: 'Sheet, photo, Excel or PDF', can: () => can('meter-reading.mylist'), open: () => uploadPage() },
      { id: 'all', icon: 'list', name: 'All meters', about: 'Find, change or move a meter', can: () => can('meter-reading.list'), open: () => metersPage() },
      { id: 'houses', icon: 'home', name: 'Houses', about: 'Every house with its meters', can: () => can('meter-reading.houses'), open: () => housesPage() },
      { id: 'lists', icon: 'give', name: 'Give out lists', about: 'Who reads which houses', can: () => can('assign'), open: () => listsPage() },
      { id: 'report', icon: 'cal', name: 'Monthly report', about: 'All readings, with Excel', can: () => can('meter-reading.report'), open: () => monthPage() },
      { id: 'waiting', icon: 'clock', name: 'Waiting to send', about: 'Not sent from this phone yet', comes: 'read', why: 'so none gets lost', can: () => can('read') || waiting().length > 0, open: () => waitPage(), badge: () => waiting().length }],
    settings: [{ icon: 'money', name: 'Electricity prices', text: 'For the bill amount of a reading', can: () => can('settings'), open: pricesPage }, { icon: 'colors', name: 'Reading colours', text: 'To read, to confirm, no access and done', can: () => can('check', 'all') || can('fields'), open: back => readingColors(back) }, { icon: 'spin', name: 'Test mode', text: 'Try the reading in the field. Nothing counts.', can: () => can('meter-reading.test'), open: trialPage }, { icon: 'image', name: 'Photos for training', text: 'How well photos are read, and the file to download', can: () => can('settings'), open: samplesPage }],
    // The card above the search, for someone with a list that is not finished.
    work: () => { const { all, done } = tally(); return R.month && can('read') && done < all && { mode: 'read', text: `${num(done)} of ${num(all)}`, bar: done / all }; },
    quick: (u, a) => [can('read', u) && mineOf(u.id) && a?.meters?.some(m => !m.hid) && { name: 'New reading', icon: 'cam', main: true, mode: 'read' }, on('addmeters', u) && { name: 'Meters', icon: 'bolt', mode: 'meters' }].filter(Boolean),
    rows: (u, a, b) => houseRows(u, a, b, (id, back) => openHistory(u, id, back)),
    house: (u, a) => a.meters?.length > 1 && together(a.meters),
    map: m => { R.prices = m.prices ?? null; R.colors = m.readingColors ?? {}; },
    details: () => item('gauge', 'Meter numbers', 'Come from the meter list of each house'),
    async boot(mode) {
      if (mode === 'meters') return enterMeters(); if (!can('read') && !sees9() && !can('assign') && !can('meter-reading.report')) { await loadQueue(); return void flush(); } const first = mode === 'read' || mode === 'check'; await (first ? loadMonth() : loadQueue());
      if (on('read')) { if (!first) loadMonth().catch(() => {}); flush(); }
    },
    // The right to read ended while readings waited on this phone. They are sent once more, and then someone who checks readings looks at them.
    async leftover() { await loadQueue(); const n = await flush(); R.open = false; return n; },
    // Readings that are not sent yet stay on the phone.
    async leave() { const n = waiting().length; if (n && !await ask('Readings are waiting', `${n} ${n === 1 ? 'reading is' : 'readings are'} not sent yet. They stay on this phone and are sent when you sign in here again.`, 'Sign out', 'Stay')) return false; R.open = false; },
    hears: { 'app.houses'() { housesChanged(); if (app.now() === 'meters') loadMetered().then(() => app.base()).catch(() => {}); } },
    // Other modules can ask: app.ask('meter-reading', 'house', 'p12').
    answers: { house: async id => { if (!can('meters') || app.offline()) return undefined; const a = await api('GET', 'address/' + id, null, { silent: true }); return (a.meters ?? []).map(m => ({ id: m.id, kind: m.kind, number: m.number, label: m.label, last: latest(m) ?? null })); } },
  };
}
