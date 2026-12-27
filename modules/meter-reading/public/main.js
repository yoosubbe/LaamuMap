// Meter reading: the three ways to use the map (Read, Check, Meters), the pages, and what a house shows.
import { h, icon, api, toast, form, input, select, card, row, item, tag, btn, page, closePage, ask, clean, safe, when, monthName, num, colorField, M, view, find, title, app } from '../../kit.js';
import { R, said, usedOf, costOf, totalOf, mayFix, fixPage, money, loadMonth, loadQueue, flush, waiting, status, needsCheck, isDone, readPage, waitPage, meterName, meterUnit, thisMonth, mineOf, listOn, tally, listPage } from './read.js';
import { metered, loadMetered, enterMeters, forgetMeters, meterList, meterCard, newMeters, houseRows, named } from './meters.js';
import { between } from './bill.js';
import { historyCard, together, latest } from './history.js';
import { housesPage, housesChanged } from './houses.js';
import { listsPage } from './lists.js';
import { pricesPage } from './prices.js';
const can = r => app.can(r), on = r => can(r) && !app.offline();

/* ---------- colours on the map ---------- */
// Houses on a person's own list always stand out, also when "To read" has no colour of its own.
const colorOf = t => R.colors[t] !== '#ffffff' ? R.colors[t] : listOn() ? '#c9deec' : null;
const readFill = u => { const t = listOn() && !mineOf(u.id) ? null : status(u.id); return t ? colorOf(t) : null; }, key = (c, t) => h('span', {}, h('i', { style: `background:${c}` }), t);
function readChips() {
  const mine = on('check') || on('fields'), leg = [['done', 'Done'], ['partly', 'Partly'], ['todo', 'To read']].map(([k, t]) => key(colorOf(k) ?? R.colors[k], t));
  return [h((mine ? 'button' : '') + '.legend', mine ? { type: 'button', onclick: readingColors, 'aria-label': 'Done, partly, to read. Change the reading colours' } : {}, leg, mine && icon('pen', 15)), app.offline() && h('.legend.off', {}, icon('off', 18), 'No internet')];
}
const openHistory = safe(async (u, id, back) => { const at = M.sel, a = await api('GET', 'address/' + u.id); if (M.sel !== at) return; clean(); historyCard(u, a.meters, id, { sheet: k => app.sheet(k), back: back ?? (() => app.open(u, false, true)), again: x => openHistory(u, x, back), can, offline: app.offline() }); });

/* ---------- Read ---------- */
const ring = p => {
  const el = (t, a, ...k) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const n in a) e.setAttribute(n, a[n]); e.append(...k); return e; }, L = 2 * Math.PI * 33, c = { cx: 42, cy: 42, r: 33, fill: 'none', 'stroke-width': 9 };
  return h('span.ring', {}, el('svg', { width: 80, height: 80, viewBox: '0 0 84 84', 'aria-hidden': 'true' }, el('circle', { ...c, stroke: '#dde6ec' }), el('circle', { ...c, stroke: '#435d70', 'stroke-linecap': 'round', 'stroke-dasharray': `${p ? Math.max(.5, L * p) : 0} ${L}`, transform: 'rotate(-90 42 42)' })), h('b', {}, `${Math.floor(p * 100)}%`));
};
const face = m => h('i.' + (m.k === 'water' ? 'drop' : 'bolt'), {}, icon(m.k === 'water' ? 'drop' : 'bolt', 20)), left = n => `${n} ${n === 1 ? 'meter' : 'meters'} left`;
function readSummary() {
  if (!R.month) return app.sheet([h('p.none', {}, 'Loading the meters...')], 'sum');
  const { all, done } = tally(), W = waiting(), from = find(R.last) ?? { cx: view.x, cy: view.y }, next = [...R.by].map(([id, L]) => [find(id), L.filter(m => (!listOn() || m.mine) && !isDone(m))]).filter(([u, L]) => u && L.length).sort((a, b) => !!a[0].loose - !!b[0].loose || Math.hypot(a[0].cx - from.cx, a[0].cy - from.cy) - Math.hypot(b[0].cx - from.cx, b[0].cy - from.cy)).slice(0, app.wide() ? 8 : 4);
  app.sheet([h('.pr', {}, ring(all ? done / all : 0), h('div', {}, h('h2', {}, listOn() ? `My list, ${monthName(R.month)}` : monthName(R.month)), h('p.sub', {}, all ? `${done.toLocaleString()} of ${all.toLocaleString()} meters read` : 'No meters yet. Add them to houses in Meters.')), all > 0 && h('button.btn.sml.soft', { type: 'button', onclick: () => listPage() }, icon('list', 18), 'List')),
    W.length > 0 && h('button.note.warn', { type: 'button', onclick: () => waitPage() }, icon('off', 21), h('span', {}, `${W.length} waiting to send`), icon('arrow', 19)),
    next.length > 0 && [h('button.nxh', { type: 'button', onclick: () => app.open(next[0][0]) }, face(next[0][1][0]), h('div', {}, h('small.gh', {}, 'Next house'), h('b', { dir: 'auto' }, title(next[0][0])), h('small', {}, left(next[0][1].length))), h('span.gb', {}, icon('cam', 19), 'Read')),
      app.more() && next.slice(1).map(([u, L]) => h('button.nx', { type: 'button', onclick: () => app.open(u) }, face(L[0]), h('div', {}, h('b', { dir: 'auto' }, title(u)), h('small', {}, left(L.length))), icon('next', 17)))], all > 0 && done === all && h('.note.good', {}, icon('check', 21), h('span', {}, listOn() ? 'Your list is done' : 'All meters are read this month'))], 'sum');
}
function readCard(u) {
  const L = R.by.get(u.id) ?? [], next = L.find(m => !isDone(m) && m.mine) ?? L.find(m => !isDone(m)), one = L.length === 1, go = m => readPage(m, { nth: L.length > 1 ? `Meter ${L.indexOf(m) + 1} of ${L.length}` : '', show: k => app.sheet(k), back: () => { if (M.sel !== u.id) return; one ? app.shut() : readCard(u); } }, async () => { if (M.sel !== u.id) return; const N = R.by.get(u.id) ?? [], left = N.find(x => !isDone(x) && (!listOn() || x.mine || !N.some(y => y.mine))); app.select(u.id); if (left) { toast('Saved. Now the next meter.'); go(left); } else { toast('This house is done'); await app.shut(true); app.base(); } });
  if (listOn() && L.length && !L.some(m => m.mine)) toast('This house is not on your list'); 
  const T = totalOf(L), D = L.filter(isDone), fix = m => fixPage(m, { show: k => app.sheet(k), back: () => { if (M.sel === u.id) readCard(u); } }, () => { if (M.sel === u.id) readCard(u); });
  const line = m => { const s = said(m), w = usedOf(m), c = costOf(m), un = meterUnit(m); return h('.ed9', {}, h('i.' + (m.k === 'water' ? 'drop' : 'bolt'), {}, icon(m.k === 'water' ? 'drop' : 'bolt', 19)), h('div', {}, h('b', { dir: 'auto' }, meterName(m)), h('small', {}, `${num(s.v)} ${un}${w != null ? `, used ${num(w)}` : ''}`), c != null && h('small', {}, money(c)), m.was != null && !m.w && h('small', {}, `Changed ${when(m.ea)}. It was ${num(m.was)}.`), m.w && h('small', {}, 'Waiting to be sent')), mayFix(m) && (m.w || !app.offline()) ? h('button.edb', { type: 'button', onclick: () => fix(m) }, icon('pen', 16), 'Edit') : m.ck ? h('span.ckd', {}, icon('lock', 15), 'Checked') : tag('Done', 'ok')); };
  app.sheet([app.head(u, h('p.sub', {}, L.length ? `${D.length} of ${L.length} read in ${monthName(R.month)}` : '')), u.loose && h('.note.warn', {}, icon('pinoff', 20), h('span', {}, 'This house has no place on the map yet.')), !L.length && h('p.none', {}, 'This house has no meters yet.' + (can('addmeters') ? '' : ' Ask someone who adds meters.')),
    T && h('.tot9', {}, h('div', {}, `Total for ${monthName(R.month)}`, h('small', {}, `${T.n} ${T.n === 1 ? 'meter' : 'meters'}, estimate`)), h('b', {}, money(T.sum))), D.length > 0 && h('.card.eds', {}, D.map(line)),
    L.length > D.length && card(L.filter(m => !isDone(m)).map(m => item(m.k === 'water' ? 'drop' : 'bolt', meterName(m), m.no, tag('To read'), () => go(m), m.k === 'water' ? 'drop' : 'bolt'))),
    next && btn('Enter reading', 'cam', () => go(next)), can('addmeters') && !app.offline() && btn('Add a meter', 'plus', () => newMeters(u, () => readCard(u)), '.soft'), D.some(m => !mayFix(m)) && h('button.link', { type: 'button', onclick: async () => { const m = D.find(m => !mayFix(m)); if (await ask('Read this meter again?', `${meterName(m)} already has a reading this month. The new one goes to checking.`, 'Read again')) go(m); } }, 'Read a meter again'), L.length > 0 && !app.offline() && h('button.link.nxl', { type: 'button', onclick: () => openHistory(u, L[0].id, () => readCard(u)) }, 'Older readings')]);
}
const readingColors = back => page('Reading colours', { back: typeof back === 'function' ? back : null, sub: 'Only used in Read mode, the same for everyone' }, form('Save colours', async f => { await api('PUT', 'readingcolors', { done: f.get('done'), partly: f.get('partly'), todo: f.get('todo') }); clean(); await app.reload(); typeof back === 'function' ? back() : closePage(true); toast('Saved'); }, [['done', 'Done'], ['partly', 'Partly done'], ['todo', 'To read']].map(([k, t]) => colorField(t, k, R.colors[k]))));
/* ---------- check mode ---------- */
let checks = [];
const billLine = r => { if (r.kind !== 'electricity' || !r.last) return null; const b = between(r.last, { m: r.month, v: r.value, at: r.at }, R.prices, r.fee); return b && row('Used', `${num(b.used)} kWh in ${b.days} days${b.bill?.total != null ? `, MVR ${b.bill.total.toLocaleString('en', { minimumFractionDigits: 2 })}` : ''}`); };
async function checkSummary() {
  const N = R.meters.filter(m => m.s === 'check' || m.lt > 0), done = R.meters.filter(m => m.r).length, all = R.meters.length;
  app.sheet([h('.pr', {}, ring(all ? done / all : 0), h('div', {}, h('h2', {}, R.month ? monthName(R.month) : 'Loading'), h('p.sub', {}, N.length ? `${N.length} ${N.length === 1 ? 'reading needs' : 'readings need'} checking` : 'Nothing to check'))),
    app.more() && [N.slice(0, app.wide() ? 8 : 3).map(m => { const u = find(m.a); return u && h('button.nx', { type: 'button', onclick: () => app.open(u) }, h('i.red', {}, icon('warn', 20)), h('div', {}, h('b', { dir: 'auto' }, title(u)), h('small', {}, meterName(m) + (m.lt > 0 ? ', added later' : ''))), icon('next', 17)); }), btn('Months and Excel', 'file', () => monthPage(), '.soft')]], 'sum');
}
async function checkCard(u) {
  try { checks = await api('GET', 'checks'); } catch (e) { return toast(e.message); } if (M.sel !== u.id) return;
  const L = checks.filter(r => r.a === u.id), F = { lower: 'Lower than last time', high: 'Much higher than usual', nolocation: 'No location was saved', second: 'This meter has two readings this month', far: 'The reader was far from this house' };
  const after = async t => { clean(); toast(t); await loadMonth().catch(() => {}); if (M.sel === u.id) { await checkCard(u); if (!checks.some(r => r.a === u.id)) { await app.shut(true); app.base(); } } };
  if (!L.length) return app.sheet([app.head(u, h('p.sub', {}, 'Nothing to check here')), (R.by.get(u.id) ?? []).length > 0 && card(R.by.get(u.id).map(m => item(m.k === 'water' ? 'drop' : 'bolt', meterName(m), m.no, m.r ? tag(num(m.v), 'ok') : tag('To read'), () => openHistory(u, m.id, () => checkCard(u)), m.k === 'water' ? 'drop' : 'bolt')))]);
  const nb = (t, x) => h('.tile', {}, h('small', {}, x ? monthName(x.m) : t), h('b', {}, x ? num(x.v) : 'None'));
  app.sheet([app.head(u), L.map(r => h('.card.ck', {}, h('b.t', {}, `${named(r)}, ${r.number}`), r.late && h('.note.warn', {}, icon('clock', 20), h('span', {}, h('b', {}, `Added later for ${monthName(r.month, true)}`), h('small', {}, `By ${r.by}, ${when(r.added)}${r.reason ? `. ${r.reason}` : ''}`))), r.flags.map(f => h('.note.bad', {}, icon('warn', 20), h('span', {}, F[f] ?? f))), r.photo ? h('img.photo', { src: `/api/readings/${r.id}/photo`, alt: 'Photo of the meter' }) : h('p.none', {}, 'No photo was added'),
    h('.tiles.t3', {}, nb('Before', r.last), h('.tile.me2', {}, h('small', {}, 'This one'), h('b', {}, num(r.value))), nb('After', r.next)), billLine(r), row(r.late ? 'Date of the reading' : 'Read by', r.late ? new Date(r.at).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : `${r.by}, ${when(r.at)}`), r.lat != null && h('a.link', { href: `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`, target: '_blank', rel: 'noopener' }, `Open the place in Google Maps (${Math.round(r.acc)} m)`),
    form('Approve', async f => { const v = f.get('value').trim().replace(',', '.'); await api('PUT', 'readings/' + r.id, { value: v }); await after(+v === r.value ? 'Approved' : 'Corrected'); }, (() => { const l = input(`Reading in ${(r.kind === 'water' ? 'm³' : 'kWh')}`, 'value', r.value, { inputMode: 'decimal', required: true }), i = l.querySelector('input'); i.classList.add('big'); i.addEventListener('input', () => i.form.querySelector('.btn').textContent = +i.value.replace(',', '.') === r.value ? 'Approve' : 'Save the corrected number'); return l; })()),
    h('button.link.red', { type: 'button', onclick: safe(async () => { if (await ask(r.late ? 'Refuse this reading?' : 'Remove this reading?', r.late ? 'The month stays empty. The history keeps a note.' : 'The meter goes back to "To read". The history keeps a note.', r.late ? 'Refuse' : 'Remove', 'Keep it', true)) { await api('PUT', 'readings/' + r.id, { remove: true }); await after(r.late ? 'Refused' : 'Removed'); } }) }, r.late ? 'Refuse this reading' : 'Remove this reading')))]);
}
const monthPage = safe(async (m = thisMonth()) => {
  const j = await api('GET', 'month?m=' + m), n = j.meters.filter(x => x.r).length, c = j.meters.filter(x => x.s === 'check').length, L = []; for (let d = new Date(thisMonth() + '-15'), i = 0; i < 24; i++, d.setMonth(d.getMonth() - 1)) L.push([d.toISOString().slice(0, 7), monthName(d.toISOString().slice(0, 7), true)]);
  page('All readings', 'Every month, with the Excel file', select('Month', 'm', L, m, { onchange: e => monthPage(e.target.value) }), h('.bars', {}, h('i', { style: `width:${j.meters.length ? n / j.meters.length * 100 : 0}%` })), card(row('Read', num(n)), row('Still to read', num(j.meters.length - n)), row('To check', num(c))), h('a.btn', { href: '/api/readings.xlsx?m=' + m, download: '' }, icon('file'), 'Export to Excel'));
});


/* ---------- what the map gets from this module ---------- */
export default function start() {
  Object.assign(R, { open: true, month: null, meters: [], by: new Map(), queue: [], last: null, prices: null, mine: null, given: null, own: null, lists: [], view: 'given', colors: {} }); forgetMeters();
  R.changed = () => { app.chips(); if (['read', 'check'].includes(app.now())) app.base(); app.badges(); };
  return {
    modes: [
      { id: 'read', name: 'Read', icon: 'gauge', can: () => can('read'), offline: true, follow: true, fill: readFill, fade: u => listOn() && !mineOf(u.id), chips: readChips, summary: readSummary, card: readCard, enter: loadMonth },
      { id: 'check', name: 'Check', icon: 'check', can: () => can('check'), fill: u => needsCheck(u.id) ? '#ffb4a8' : null, chips: () => h('.legend', {}, key('#ffb4a8', 'Needs checking')), summary: checkSummary, card: checkCard, enter: loadMonth },
      { id: 'meters', name: 'Meters', icon: 'bolt', can: () => can('addmeters'), fill: u => metered[u.id] ? '#c9deec' : u.h ? '#fff3d6' : null, chips: () => h('.legend', {}, key('#c9deec', 'Has a meter'), key('#fff3d6', 'No meter yet')), summary: meterList, card: meterCard, enter: enterMeters }],
    pages: [
      { icon: 'home', name: 'Houses', can: () => can('meters'), open: () => housesPage() },
      { icon: 'people', name: 'Reading lists', can: () => can('assign'), open: () => listsPage() },
      { icon: 'list', name: 'All readings', can: () => can('check'), open: () => monthPage() },
      { icon: 'up', name: 'Waiting to send', can: () => can('read'), open: () => waitPage(), badge: () => waiting().length }],
    settings: [{ icon: 'money', name: 'Electricity prices', text: 'For the bill amount of a reading', can: () => can('settings'), open: pricesPage }, { icon: 'colors', name: 'Reading colours', text: 'Done, partly and to read', can: () => can('check') || can('fields'), open: back => readingColors(back) }],
    quick: (u, a) => [can('read') && a?.meters?.length > 0 && { name: 'New reading', icon: 'cam', main: true, mode: 'read' }, on('addmeters') && { name: 'Meters', icon: 'bolt', mode: 'meters' }].filter(Boolean),
    rows: (u, a, b) => houseRows(u, a, b, (id, back) => openHistory(u, id, back)),
    house: (u, a) => a.meters?.length > 1 && together(a.meters),
    map: m => { R.prices = m.prices ?? null; R.colors = m.readingColors ?? {}; },
    details: () => item('gauge', 'Meter numbers', 'Come from the meter list of each house'),
    async boot(mode) {
      if (mode === 'meters') return loadMetered(); if (!can('read') && !can('check')) return; const first = mode === 'read' || mode === 'check'; await (first ? loadMonth() : loadQueue());
      if (on('read')) { if (!first) loadMonth().catch(() => {}); flush(); }
    },
    // Readings that are not sent yet stay on the phone.
    async leave() { const n = waiting().length; if (n && !await ask('Readings are waiting', `${n} ${n === 1 ? 'reading is' : 'readings are'} not sent yet. They stay on this phone and are sent when you sign in here again.`, 'Sign out', 'Stay')) return false; R.open = false; },
    hears: { 'app.houses'() { housesChanged(); if (app.now() === 'meters') loadMetered().then(() => app.base()).catch(() => {}); } },
    // Other modules can ask: app.ask('meter-reading', 'house', 'p12').
    answers: { house: async id => { if (!can('meters') || app.offline()) return undefined; const a = await api('GET', 'address/' + id, null, { silent: true }); return (a.meters ?? []).map(m => ({ id: m.id, kind: m.kind, number: m.number, label: m.label, last: latest(m) ?? null })); } },
  };
}
