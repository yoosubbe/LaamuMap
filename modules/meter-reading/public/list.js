// The month as a list with its filters, confirming the photos, and the reader's own lists. Works without internet, except for uploading.
import { $, h, put, icon, api, toast, card, item, tag, btn, page, closePage, ask, when, monthName, num, seg, find, title, input, clean, mayLeave, run, uuid, safe, sees, app } from '../../kit.js';
import { filters } from './parts.js';
import { R, STATES, stateOf, stateName, stateTone, whyOf, isDone, said, usedOf, totalOf, tally, money, meterUnit, meterName, kindOf9 as mName, pickList, loadMonth, loadQueue, keepWork, sendingNow, helper, meaning, chooseMeters } from './read.js';
import { scene, dock, go } from './scan.js';
const ic = m => m.k === 'water' ? 'drop' : 'bolt';
export const has = (L, k) => k === 'all' || L.some(m => stateOf(m) === k);
export const photoOf = v => v.q ? v.q.photo ? 'data:image/jpeg;base64,' + v.q.photo : null : v.photo ? `/api/readings/visits/${v.id}/photo` : null;
// A small picture that never leaves a broken one behind.
const thumb = (src, m) => { const box = h('i.thb9.' + ic(m), {}, icon(ic(m), 20)); if (src) { const i = h('img', { src, alt: '', loading: 'lazy' }); i.onerror = () => i.remove(); box.append(i); } return box; };

/* ---------- photos that wait for their number ---------- */
// Everything this person may confirm: photos of this month, and of earlier months.
export function toConfirm(L = R.meters) {
  const boss = app.can('check'), gone = new Set(R.queue.filter(q => q.visit).map(q => q.visit)), old = R.left.filter(v => (v.me || boss) && !gone.has(v.id)).map(v => ({ m: { ...v, id: v.meter }, vis: { id: v.id, kind: 'photo', at: v.at, photo: v.photo, value: v.value, by: v.by, me: v.me }, month: v.month }));
  return [...old, ...L.filter(m => stateOf(m) === 'confirm' && (m.vis.me || boss)).map(m => ({ m, vis: m.vis, month: R.month })).sort((a, b) => a.vis.at < b.vis.at ? -1 : 1)];
}
async function confirmIt(x, value) {
  const { m, vis } = x, base = { id: uuid(), user: app.me().username, meter: m.id, month: x.month, value, at: vis.at, name: title(find(m.a)), label: meterName(m), k: m.k };
  if (vis.q) { await sendingNow(); const q = await run('queue', 'readonly', s => s.get(vis.id)); if (q) { const { way, ...rest } = q; return keepWork({ ...rest, value, error: undefined }); } }
  return keepWork({ ...base, visit: vis.id });
}
const looks = new Map(), look = v => { if (v.q || !v.photo) return Promise.resolve({ value: null }); if (!looks.has(v.id)) { const p = api('GET', `readings/visits/${v.id}/look`, null, { silent: true }); looks.set(v.id, p); p.catch(() => looks.delete(v.id)); } return looks.get(v.id); };
// One photo after the other. L does not change while someone goes through it.
export function confirmPage(L, back, i = 0) {
  const x = L[i]; if (!x) { toast(L.length === 1 ? 'Confirmed' : 'All photos are done'); return back(); } const { m, vis } = x, src = photoOf(vis), un = meterUnit(m), next = () => confirmPage(L, back, i + 1), box = h('div');
  const field = input(`Number on the ${vis.photo ? 'photo' : 'meter'}, ${un}`, 'value', vis.value ?? '', { inputMode: 'decimal', maxLength: 16, autocomplete: 'off' }), inp = field.querySelector('input'), help = helper(inp); inp.classList.add('big');
  const value = () => { const v = inp.value.trim().replace(',', '.'); return /^\d{1,11}(\.\d{1,4})?$/.test(v) ? v : null; }, draw = () => put(box, meaning(m, value(), vis.at, x.month).parts); field.addEventListener('input', draw);
  const pic = h('.cfp9', {}, src ? h('button', { type: 'button', 'aria-label': 'Show the photo larger', onclick: () => sees('Photo of the meter', src) }, h('img', { src, alt: 'Photo of the meter', onerror: () => put(pic, h('p.none', {}, icon('off', 20), app.offline() ? 'The photo needs internet.' : 'The photo could not be shown.')) })) : h('p.none', {}, 'No photo was taken.'));
  let busy = false; const save = safe(async () => { const v = value(); if (v === null) { inp.focus(); throw Error('Write the number on the meter, such as 4512.7.'); } if (busy) return; busy = true; try { await confirmIt(x, v); clean(); next(); } finally { busy = false; } });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
  scene(title(find(m.a)), { back: async () => { if (await mayLeave()) { clean(); back(); } }, sub: [L.length > 1 && `${i + 1} of ${L.length}`, meterName(m), x.month !== R.month && monthName(x.month, true)].filter(Boolean).join(', ') }, pic, h('p.sub.cfs9', {}, [when(vis.at), !vis.me && `by ${vis.by}`].filter(Boolean).join(', ')), field, help.box, box,
    h('.lks', {}, L.length > 1 && i < L.length - 1 && h('button.link', { type: 'button', onclick: () => { clean(); next(); } }, 'Skip this one'), !vis.q && !app.offline() && h('button.link.red', { type: 'button', onclick: safe(async () => { if (!await ask('Remove this photo?', 'The meter goes back to "To read".', 'Remove', 'Keep it', true)) return; await api('PUT', 'readings/visits/' + vis.id, { remove: true }); clean(); await loadMonth(); next(); }) }, 'Remove this photo')),
    dock(go(i < L.length - 1 ? 'Confirm, next' : 'Confirm', save)));
  clean(); draw(); if (vis.value == null && src) help.look(() => vis.q ? import('./read.js').then(r => r.lookAt(m, src)) : look(vis)); const n = L[i + 1]; if (n && n.vis.value == null && navigator.onLine) look(n.vis).catch(() => {});
}

/* ---------- the list ---------- */
export function listPage(open = u => app.openHouse(u), offline = app.offline(), tab = 'all') {
  if (!R.all && !R.given && !R.own && !R.lists.length && !R.meters.length) return offline ? page('My list', monthName(R.month), h('p.none', {}, 'You have no list on this phone yet. It needs internet once.')) : ownPage(open);
  let q = '', most = 100; const box = h('div'), norm = t => (t ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim(), again = (k = tab) => listPage(open, offline, k), ownNow = R.view === 'own' && R.own;
  const U = [...R.by].map(([id, L]) => { const u = find(id), W = R.mine ? L.filter(m => m.mine) : L; return u && W.length && { u, L: W, at: R.mine?.name ? Math.min(...W.map(m => R.mine.ids.indexOf(m.id))) : 0 }; }).filter(Boolean).sort((a, b) => a.at - b.at || title(a.u).localeCompare(title(b.u), 'en', { numeric: true })), { all, done } = tally(), C = toConfirm(U.flatMap(x => x.L)), old = C.filter(x => x.month !== R.month);
  // One line for each meter, so its photo and its number have their place.
  const rows = k => U.flatMap(x => x.L.filter(m => has([m], k)).map(m => ({ u: x.u, m, several: x.L.length > 1 }))), N = { all: rows('all').length }; for (const [k] of STATES) N[k] = rows(k).length; N.confirm += old.length;
  const one = ({ u, m, several }) => { const s = stateOf(m), v = m.vis, x = said(m), used = usedOf(m), src = s === 'done' ? m.q ? m.q.photo ? 'data:image/jpeg;base64,' + m.q.photo : null : m.ph && m.r ? `/api/readings/${m.r}/photo` : null : v ? photoOf(v) : null, kind = several ? meterName(m) : mName(m);
    const sub = s === 'done' ? [kind, used != null && `used ${num(used)}`].filter(Boolean).join(', ') : s === 'access' ? `${kind}, ${whyOf(v)}` : s === 'confirm' ? `${kind}, ${when(v.at)}` : [kind, m.lv != null && `last ${num(m.lv)}`, u.loose && 'not on the map yet'].filter(Boolean).join(', ');
    return h('button.lin', { type: 'button', onclick: () => { const c = s === 'confirm' && C.findIndex(y => y.m === m); return s === 'confirm' && c >= 0 ? confirmPage([C[c]], () => again()) : open(u); } }, thumb(src, m), h('div', {}, h('b', { dir: 'auto' }, title(u)), h('small', { dir: 'auto' }, sub)), s === 'done' ? h('.val', {}, h('b', {}, num(x.v)), m.w && h('small', {}, 'Waiting')) : tag(stateName[s], stateTone[s])); };
  const oldRow = x => h('button.lin.hot', { type: 'button', onclick: () => confirmPage([x], () => again()) }, thumb(photoOf(x.vis), x.m), h('div', {}, h('b', { dir: 'auto' }, title(find(x.m.a))), h('small', {}, `${mName(x.m)}, ${monthName(x.month)}`)), tag('To confirm', 'wn'));
  const draw = () => { const hit = (u, m) => !q || [u?.en, u?.dv, u?.n, m.no, m.sub].some(t => norm(t).includes(q)), L = rows(tab).filter(x => hit(x.u, x.m)), O = tab === 'all' || tab === 'confirm' ? old.filter(x => hit(find(x.m.a), x.m)) : []; put(box, O.map(oldRow), L.slice(0, most).map(one), L.length > most && btn(`Show ${num(Math.min(200, L.length - most))} more`, 'arrow', () => { most += 200; draw(); }, '.soft'), !L.length && !O.length && h('p.none', {}, q ? 'Nothing found.' : { all: 'This list is empty.', todo: 'Everything is read.', confirm: 'Nothing to confirm.', access: 'No house without access.', done: 'Nothing is read yet.' }[tab])); };
  const named = R.mine?.name ? R.mine : null, from = l => l.from ? `Taken over from ${l.from}` : l.own ? 'Your own list' : `Given by ${l.by ?? 'a removed account'}`, T = totalOf(U.flatMap(x => x.L));
  const views = named ? [] : [R.given && ['given', `Given to me, ${R.given.ids.length}`], R.own && ['own', `My own, ${R.own.ids.length}`], (R.all || R.given && R.own) && ['all', R.all ? 'All houses' : 'Both']].filter(Boolean), M9 = monthName(R.month);
  scene(named ? named.name : ownNow ? 'My own list' : R.mine ? 'My list' : R.all ? 'All houses' : 'My lists', { ...(named && { back: () => myLists(open, offline) }), sub: `${named ? `${from(named)}, ` : ''}${M9}, ${num(done)} of ${num(all)} done` }, h('.bars', {}, h('i', { style: `width:${all ? done / all * 100 : 0}%` })),
    views.length > 1 && seg(views, R.view, k => { pickList(k); again(); }), !named && R.lists.length > 0 && card(item('list', 'My lists', R.lists.map(l => l.name).slice(0, 3).join(', '), icon('next', 17), () => myLists(open, offline))),
    filters(k => again(k))(N, tab), h('.find', {}, icon('search', 18), h('input', { type: 'search', placeholder: 'Search this list', 'aria-label': 'Search this list', dir: 'auto', oninput: e => { q = norm(e.target.value); draw(); } })), box, T && tab === 'done' && h('p.hn', {}, `Together about ${money(T.sum)}, ${T.n} ${T.n === 1 ? 'meter' : 'meters'}.`),
    named && !offline && [h('a.btn.soft', { href: `/api/lists/named.xlsx?m=${R.month}&own=${named.own ? 1 : 0}&name=${encodeURIComponent(named.name)}`, download: '' }, icon('file', 18), 'Export to Excel'), named.own && btn('Remove this list', 'trash', safe(async () => { if (!await ask('Remove this list?', 'The houses, meters and readings stay.', 'Remove', 'Keep it', true)) return; await api('PUT', 'lists/named', { month: R.month, name: named.name }); await loadMonth(); myLists(open, offline); }), '.soft.redt')], !named && !offline && app.can('read') && btn(R.own ? 'Change my own list' : 'Make my own list', R.own ? 'pen' : 'plus', () => ownPage(open), '.soft'),
    C.length > 0 && ['all', 'confirm'].includes(tab) ? dock(go(C.length === 1 ? 'Confirm 1 photo' : `Confirm ${num(C.length)}, one by one`, () => confirmPage(C, () => again('confirm')))) : dock(go('Map', () => closePage(true), 'map'))); draw();
}
// Lists from paper keep their own name, and can come from someone else.
export function myLists(open, offline) {
  const L = R.lists, by = new Map(R.meters.map(m => [m.id, m])), back = () => { pickList(R.given ? 'given' : R.own ? 'own' : 'all'); listPage(open, offline); }; if (!L.length) return back(); const took = [...new Set(L.filter(l => l.from).map(l => l.from))];
  page(`My lists, ${monthName(R.month)}`, { back, sub: `${L.length} ${L.length === 1 ? 'list' : 'lists'}` }, card(L.map(l => { const M9 = l.ids.map(i => by.get(i)).filter(Boolean), d = M9.filter(isDone).length; return item('list', l.name, `${l.from ? `Taken over from ${l.from}` : l.own ? 'Your own list' : 'Given to you'}, ${M9.length} ${M9.length === 1 ? 'meter' : 'meters'}`, tag(`${d} of ${M9.length}`, M9.length && d === M9.length ? 'ok' : 'td'), () => { pickList(l.key); listPage(open, offline); }); })),
    took.length > 0 && h('.note', {}, h('span', { dir: 'auto' }, `${took.join(' and ')} still ${took.length === 1 ? 'has this list' : 'have these lists'} too. A meter that you read shows as done on both.`)), !offline && btn('Scan a reading list', 'cam', () => import('./scan.js').then(x => x.scanPage({ own: true, back: () => myLists(open, offline), done: async () => { await loadMonth(); pickList('own'); listPage(open, offline); } })), '.soft'));
}
// The reader's own list: from the paper, from the map, or from last month.
export async function ownPage(open) {
  const { scanCard, tiles } = await import('./scan.js'), back = () => R.all || R.given || R.own || R.lists.length ? listPage(open, false) : closePage(true), d = new Date(R.month + '-15'); d.setUTCMonth(d.getUTCMonth() - 1); const prev = d.toISOString().slice(0, 7), again = () => ownPage(open), done = async () => { await loadMonth(); pickList(R.own ? 'own' : 'given'); back(); };
  const map = async () => { const have = new Map(); for (const m of R.meters) if (R.own?.ids.includes(m.id)) have.set(m.a, [...have.get(m.a) ?? [], m.id]); await chooseMeters({ title: 'My reading list', have, back, save: async ids => { await api('PUT', 'lists/own', { month: R.month, meters: ids }); toast(ids.length ? 'Your list is saved' : 'Your list is empty now'); await done(); } }); };
  const copy = async () => { try { const r = await api('POST', 'lists/own/copy', { month: R.month, from: prev }); toast(`${r.copied} meters copied`); await done(); } catch (e) { toast(e.message); } };
  scene('My reading list', { back, sub: `${monthName(R.month, true)}${R.own ? `, ${R.own.ids.length} ${R.own.ids.length === 1 ? 'meter' : 'meters'} now` : ''}` }, scanCard({ own: true, month: R.month, back: again, done }, 'Scan the reading list', 'The app finds the houses and meters'), h('.lab9', {}, 'Without the paper'), tiles([['map', 'Choose on the map', map, 'grn'], ['clock', `Copy ${monthName(prev)}`, copy, 'org']]),
    R.own && btn('Remove my own list', 'trash', async () => { if (!await ask('Remove your own list?', 'Readings that were already taken stay. The list you were given does not change.', 'Remove', 'Keep it', true)) return; try { await api('PUT', 'lists/own', { month: R.month, meters: [] }); await done(); } catch (e) { toast(e.message); } }, '.soft.redt'));
}
