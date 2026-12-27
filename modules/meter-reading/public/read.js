// Meter readings on the phone: photo, location, number, and a waiting list for work without internet.
import { $, h, put, icon, api, toast, form, input, card, item, tag, btn, page, closePage, ask, when, monthName, num, clean, mayLeave, shrink, uuid, seg, find, title, redraw, run, keep, app } from '../../kit.js';
import { between } from './bill.js';
export const R = { month: null, meters: [], by: new Map(), queue: [], last: null, prices: null, mine: null, given: null, own: null, lists: [], view: 'given', colors: {}, open: false, changed: () => {} };
export const listOn = () => !!R.mine, mineOf = id => !!R.by.get(id)?.some(m => m.mine);
export const tally = () => { const L = R.mine ? R.meters.filter(m => m.mine) : R.meters; return { all: L.length, done: L.filter(isDone).length }; };
export const thisMonth = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 7);
// Two lists can exist side by side: the one that was given, and the reader's own.
const setLists = j => { const g = j?.given ?? j?.mine; R.given = g?.ids?.length ? g : null; R.own = j?.own?.length ? { by: app.me()?.username, ids: j.own } : null; R.lists = (j?.lists ?? []).map(l => ({ ...l, key: `n:${l.own}|${l.name}` })); pickList(); };
export function pickList(k) { if (k) R.view = k; const one = R.lists.find(l => l.key === R.view); if (!one && R.view !== 'all' && !R[R.view]) R.view = R.given ? 'given' : 'own'; R.mine = one ?? (R.view === 'all' ? null : R[R.view]); if (k) arrange(); }
// The business in the house that a meter is for. When it is the whole place, the name is there already.
export const shopOf = (m, u = find(m.a)) => { const b = m.business && u?.b?.find(b => Number(b.id) === m.business); return b && !b.w ? b.en || b.dv || '' : ''; };
const mName = m => m.k === 'water' ? 'Water' : 'Electricity', full = m => { const k = mName(m); return [shopOf(m), k, m.l && m.l.toLowerCase() !== k.toLowerCase() && m.l].filter(Boolean).join(', '); }, unit = m => m.k === 'water' ? 'm³' : 'kWh';

function arrange() {
  R.by = new Map(); const wait = new Map(R.queue.filter(q => q.user === app.me()?.username && !q.error && q.month === R.month).map(q => [q.meter, q]));
  const list = R.mine && new Set(R.mine.ids); for (const m of R.meters) { const q = wait.get(m.id); m.w = !!q; m.mine = !!list?.has(m.id); m.q = q ?? null; const L = R.by.get(m.a); if (L) L.push(m); else R.by.set(m.a, [m]); }
  redraw(); R.changed();
}
export const isDone = m => m.r || m.w;
export const status = id => { let L = R.by.get(id); if (!L) return null; if (R.mine) { L = L.filter(m => m.mine); if (!L.length) L = R.by.get(id); } const d = L.filter(isDone).length; return d === L.length ? 'done' : d ? 'partly' : 'todo'; };
export const needsCheck = id => R.by.get(id)?.some(m => m.s === 'check' || m.lt > 0);
export async function loadMonth() {
  try { const j = await api('GET', 'month'); R.month = j.month; R.meters = j.meters; setLists(j); keep.set('month', { user: app.me().username, ...j }); }
  catch (e) { if (e.status) throw e; if (!R.meters.length) { const j = await keep.get('month'); if (j?.user === app.me().username) { R.month = j.month; R.meters = j.meters; setLists(j); if (j.month !== thisMonth()) { R.month = thisMonth(); setLists(null); for (const m of R.meters) { if (m.r) { m.lv = m.v; m.lm = j.month; m.la = m.ra; } m.r = m.v = m.s = null; } } } } }
  await loadQueue();
}
export async function loadQueue() { try { R.queue = await run('queue', 'readonly', s => s.getAll()); R.queue = R.queue.filter(q => !q.module || q.module === 'meter-reading'); R.queue.sort((a, b) => a.at < b.at ? -1 : 1); } catch { } arrange(); }
export const waiting = () => R.queue.filter(q => q.user === app.me()?.username);
let sending = null;
export const flush = () => sending ??= (async () => {
  let sent = 0; await null;
  try {
    for (const q of waiting()) {
      if (q.error && !q.again) continue;
      try { await api('POST', 'readings', q, { silent: true }); await run('queue', 'readwrite', s => s.delete(q.id)); sent++; const m = R.meters.find(m => m.id === q.meter); if (m && q.month === R.month) Object.assign(m, { r: q.id, v: +q.value, ra: q.at, me: true, ck: false, was: null, ea: null }); }
      catch (e) { if (!e.status || e.status === 401 || e.status === 429 || e.status >= 500) break; await run('queue', 'readwrite', s => s.put({ ...q, again: false, error: e.message })); }
    }
  } finally { sending = null; }
  if (sent || R.queue.length) await loadQueue(); if (sent) { toast(sent === 1 ? 'Reading sent' : `${sent} readings sent`); loadMonth().catch(() => {}); } return sent;
})();
// Sends what waits, as soon as there is internet again.
const mayRead = () => R.open && app.can('read');
addEventListener('online', () => mayRead() && flush()); document.addEventListener('visibilitychange', () => { if (!document.hidden && mayRead() && waiting().length) flush(); }); setInterval(() => { if (mayRead() && !document.hidden && waiting().some(q => !q.error)) flush(); }, 45000);

// What this month's reading of a meter says, also while it still waits on the phone.
export const said = m => m.q ? { v: +m.q.value, at: m.q.at } : m.r ? { v: m.v, at: m.ra } : null;
export const usedOf = m => { const s = said(m); return s && m.lv != null ? Math.round((s.v - m.lv) * 1e4) / 1e4 : null; };
export const costOf = m => { const s = said(m); return s && m.k !== 'water' && m.lv != null && s.v >= m.lv ? between({ m: m.lm, v: m.lv, at: m.la }, { m: R.month, v: s.v, at: s.at }, R.prices, m.fee)?.bill?.total ?? null : null; };
export const totalOf = L => { const T = L.map(costOf).filter(x => x != null); return T.length ? { sum: Math.round(T.reduce((s, x) => s + x, 0) * 100) / 100, n: T.length } : null; };
// Only the person who read it, in the same month, and before anyone checked it.
export const mayFix = m => m.w || !!m.r && m.me && !m.ck && R.month === thisMonth();
export function fixPage(m, { show, back }, after) {
  const now = said(m), field = input(`Reading in ${unit(m)}`, 'value', String(now.v), { inputMode: 'decimal', required: true, maxLength: 16 }), inp = field.querySelector('input'), out = h('div'), tile = (a, b) => h('.tile', {}, h('small', {}, a), h('b', {}, b)); inp.classList.add('big'); let photo = null;
  const val = () => { const v = inp.value.trim().replace(',', '.'); return /^\d{1,11}(\.\d{1,4})?$/.test(v) ? v : null; }, file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true }), shot = h('div');
  const draw = () => { const v = val(), used = v !== null && m.lv != null ? Math.round((v - m.lv) * 1e4) / 1e4 : null, low = used !== null && used < 0, high = !low && used !== null && m.avg > 0 && used > m.avg * 3, c = v !== null && !low && m.k !== 'water' && m.lv != null ? between({ m: m.lm, v: m.lv, at: m.la }, { m: R.month, v: +v, at: now.at }, R.prices, m.fee)?.bill?.total : null; put(out, h('.tiles', {}, tile('Used now', used !== null ? `${num(used)} ${unit(m)}` : '-'), m.k !== 'water' && tile('Amount now', c != null ? money(c) : '-')), (low || high) && h('.note.bad', {}, icon('warn', 21), h('span', {}, `${low ? 'This is lower than last time.' : 'This is much higher than usual.'} It goes to checking.`))); };
  const pic = () => put(shot, photo && h('.ph', {}, h('button.full', { type: 'button', 'aria-label': 'Show the whole photo', onclick: e => e.currentTarget.classList.toggle('on') }, h('img', { src: photo, alt: 'New photo of the meter' })))); file.addEventListener('change', async () => { const p = file.files[0]; file.value = ''; if (!p) return; try { photo = await shrink(p); pic(); f.dispatchEvent(new Event('input')); } catch (e) { toast(e.message); } });
  field.addEventListener('input', draw); const f = form('Save the change', async () => {
    const v = val(); if (v === null) throw Error('Write the number on the meter, such as 4512.7.'); const b64 = photo && photo.slice(photo.indexOf(',') + 1);
    if (m.w) { await sending; const q = (await run('queue', 'readonly', s => s.get(m.q?.id))) ?? null; if (q) { await run('queue', 'readwrite', s => s.put({ ...q, value: v, ...(b64 && { photo: b64 }), error: undefined })); clean(); await loadQueue(); flush(); toast('Changed'); return after(); } }
    const r = await api('PUT', `readings/${m.r ?? m.q?.id}/fix`, { value: v, ...(b64 && { photo: b64 }) }); clean(); await loadMonth(); toast(r.status === 'check' ? 'Changed. Someone will check it.' : 'Changed'); after();
  }, field, out, shot, file); f.lastChild.prepend(icon('check')); draw();
  show([h('.hd', {}, h('i.bub.' + (m.k === 'water' ? 'drop' : 'bolt'), { style: 'width:56px;height:56px' }, icon(m.k === 'water' ? 'drop' : 'bolt', 26)), h('div', {}, h('h2', {}, 'Fix the reading'), h('p.sub', { dir: 'auto' }, `${title(find(m.a))}, ${full(m)}`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Back to the house', onclick: async () => { if (await mayLeave()) { clean(); back(); } } }, icon('x', 19))), h('.tiles', {}, tile('You wrote', `${num(now.v)} ${unit(m)}`), tile(m.lm ? monthName(m.lm) : 'Before', m.lv != null ? `${num(m.lv)} ${unit(m)}` : 'None')), f, btn('Take a new photo', 'cam', () => file.click(), '.soft')]); clean();
}

// The amount of the electricity bill, with how it is counted behind a tap.
export const money = v => `MVR ${v.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function amount(b, waits) {
  if (!b?.bill) return null; if (b.bill.missing) return h('p.hn', {}, `No amount: the price above ${b.bill.missing} units is not set yet.`); const x = b.bill, box = h('.how', { hidden: true }), tr = (...c) => h('tr', {}, c.map((v, i) => h(i ? 'td' : 'th', { scope: i ? null : 'row' }, v)));
  put(box, h('table.tb', {}, h('tr', {}, ['Units', 'kWh', 'Price', 'MVR'].map(t => h('th', {}, t))), x.lines.map(l => tr(l.units, num(l.kwh), l.price.toFixed(2), l.sum.toFixed(2))), x.discount > 0 && tr('Discount', '', '', '-' + x.discount.toFixed(2)), x.fee > 0 && tr('Monthly fee', '', '', x.fee.toFixed(2)), h('tr.s', {}, h('th', {}, 'Total'), h('td'), h('td'), h('td', {}, x.total.toFixed(2)))), h('p.hn', {}, 'An estimate. A fine or an old unpaid bill is not in it.'));
  return h('', {}, h('button.amt', { type: 'button', 'aria-expanded': 'false', onclick: e => { box.hidden = !box.hidden; e.currentTarget.setAttribute('aria-expanded', String(!box.hidden)); } }, icon('money', 22), h('div', {}, h('small', {}, waits ? 'Bill amount, once the previous reading is approved' : `Bill amount, ${b.days} days`), h('b', {}, money(x.total))), icon('list', 18)), box);
}
export function readPage(m, { show, back, nth }, after) {
  const u = find(m.a), wasMonth = thisMonth(); let loc = null, why = 'Not found yet', at = null, photo = null, sure = '', stopWatch = () => {};
  const place = h('.note.warn', { hidden: true }), spot = h('span.pill.l'), shot = h('.ph'), file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true }), say = h('div');
  const showLoc = () => { const wait = why === 'Looking for the location'; place.hidden = !!loc || wait; if (!place.hidden) put(place, icon('warn', 21), h('span', {}, why)); spot.hidden = !place.hidden; put(spot, icon('pin', 17), loc ? `Location found, ${Math.round(loc.acc)} m` : 'Finding location'); };
  if (!isSecureContext || !navigator.geolocation) why = 'Location only works on the https address';
  else { why = 'Looking for the location'; const got = p => { const n = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() }; if (!loc || n.acc <= loc.acc || n.t - loc.t > 20000) loc = n; showLoc(); }, id = navigator.geolocation.watchPosition(got, e => { if (!loc) { why = e.code === 1 ? 'Location is not allowed. Turn it on for this site in the phone settings.' : 'No location yet. Go outside and wait a moment.'; showLoc(); } }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }); stopWatch = () => navigator.geolocation.clearWatch(id); }
  showLoc(); let kept = null;
  const drawShot = () => put(shot, photo ? [h('button.full', { type: 'button', 'aria-label': 'Show the whole photo', onclick: e => e.currentTarget.classList.toggle('on') }, h('img', { src: photo, alt: 'Photo of the meter' })), h('button.pill.r', { type: 'button', onclick: () => file.click() }, icon('cam', 17), 'Retake')] : h('button.take', { type: 'button', onclick: () => file.click() }, icon('cam', 32), h('b', {}, 'Take a photo of the meter')), spot);
  file.addEventListener('change', async () => { const pic = file.files[0]; file.value = ''; if (!pic) return; try { photo = await shrink(pic); at = new Date().toISOString(); kept = loc && { ...loc }; if (!kept) setTimeout(() => { if (!kept && loc) kept = { ...loc }; }, 15000); drawShot(); f.dispatchEvent(new Event('input')); field.querySelector('input').focus(); } catch (e) { toast(e.message); } }); drawShot();
  const field = input(`Reading in ${unit(m)}`, 'value', '', { inputMode: 'decimal', required: true, maxLength: 16 }); field.querySelector('input').classList.add('big');
  const value = () => { const v = field.querySelector('input').value.trim().replace(',', '.'); return /^\d{1,11}(\.\d{1,4})?$/.test(v) ? v : null; };
  const first = m.lv == null, pv = input('Previous reading', 'pv', '', { inputMode: 'decimal', maxLength: 16 }), day = new Date(Date.now() + 5 * 36e5), lastDay = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 0)).toISOString().slice(0, 10), pd = input('Its date', 'pd', lastDay, { type: 'date', max: lastDay }), prev = first && h('.pv', {}, h('b.pt', {}, icon('clock', 17), 'Previous reading, if you know it'), h('.two', {}, pv, pd), h('.wt', {}, icon('lock', 15), 'Counts after someone approves it'));
  const before = () => { const v = pv.querySelector('input').value.trim().replace(',', '.'), d = pd.querySelector('input').value; return first && /^\d{1,11}(\.\d{1,4})?$/.test(v) && /^\d{4}-\d\d-\d\d$/.test(d) ? { m: d.slice(0, 7), v: +v, at: d + 'T12:00:00+05:00', raw: v, date: d } : null; };
  const judge = () => { const v = value(); if (v === null) return ['', null]; const used = m.lv == null ? null : Math.round((v - m.lv) * 1e4) / 1e4; return [used === null ? '' : used < 0 ? 'lower' : m.avg > 0 && used > m.avg * 3 ? 'high' : 'ok', used]; };
  field.addEventListener('input', () => { sure = ''; const [j, used] = judge(); f.querySelector('.btn[type=submit]').textContent = j === 'lower' || j === 'high' ? 'Save and send for checking' : 'Save reading';
    const tile = (a, b) => h('.tile', {}, h('small', {}, a), h('b', {}, b));
    put(say, h('.tiles', {}, tile(m.lv != null && m.lm ? monthName(m.lm) : 'Last reading', m.lv != null ? `${num(m.lv)} ${unit(m)}` : 'None yet'), tile('Used', used != null ? `${num(used)} ${unit(m)}${j === 'ok' ? ', normal' : ''}` : '-')), (() => { const p = first ? before() : m.lm && m.la ? { m: m.lm, v: m.lv, at: m.la } : null, v = value(); return p && v !== null && m.k !== 'water' && +v >= p.v ? amount(between(p, { m: thisMonth(), v: +v, at: at ?? new Date().toISOString() }, R.prices, m.fee), first) : null; })(), (j === 'lower' || j === 'high') && h('.note.bad', {}, icon('warn', 21), h('span', {}, j === 'lower' ? 'This is lower than last time. Look at the meter again.' : 'This is much higher than usual. Look at the meter again.'))); });
  if (prev) prev.addEventListener('input', () => field.querySelector('input').dispatchEvent(new Event('input')));
  const f = form('Save reading', async () => {
    if (!photo) throw Error('Take a photo of the meter first.'); const v = value(); if (v === null) throw Error('Write the number on the meter, such as 4512.7.');
    const typed = pv.querySelector('input').value.trim(), was = before(); if (first && typed && !was) throw Error('Write the previous reading as a number, such as 4512.7, with its date.'); if (was && was.v > +v) throw Error('The previous reading cannot be higher than this one.');
    const here = kept ?? loc, q = { ...(was && { prev: { id: uuid(), value: was.raw, date: was.date } }), id: uuid(), user: app.me().username, meter: m.id, month: new Date(Date.parse(at) + 5 * 36e5).toISOString().slice(0, 7), value: v, at, photo: photo.slice(photo.indexOf(',') + 1), loc: here && { lat: here.lat, lng: here.lng, acc: here.acc }, why: here ? null : why, name: title(u), label: full(m), k: m.k };
    try { await run('queue', 'readwrite', s => s.put(q)); } catch { await api('POST', 'readings', q); m.r = q.id; m.v = +v; }
    stopWatch(); clean(); R.last = m.a; await loadQueue(); flush().then(() => { if (waiting().some(x => x.id === q.id)) toast('Saved on this phone. It will be sent when there is internet.'); }); after();
  }, field, prev, say);
  show([h('.hd', {}, h('i.bub.' + (m.k === 'water' ? 'drop' : 'bolt'), { style: 'width:56px;height:56px' }, icon(m.k === 'water' ? 'drop' : 'bolt', 26)), h('div', {}, h('h2', { dir: 'auto' }, title(u)), h('p.sub', {}, [nth, full(m), m.no].filter(Boolean).join(', '))), h('button.rb.grey', { type: 'button', 'aria-label': 'Back to the house', onclick: async () => { if (await mayLeave()) { clean(); back(); } } }, icon('x', 19))), file, shot, place, f]);
  field.querySelector('input').dispatchEvent(new Event('input', { bubbles: true })); clean();
  new MutationObserver((_, ob) => { if (!f.isConnected) { stopWatch(); ob.disconnect(); } }).observe($('sheet'), { childList: true });
}

export function waitPage() {
  const L = waiting(); page('Waiting to send', L.length ? `${L.length} ${L.length === 1 ? 'reading' : 'readings'} saved on this phone` : 'Everything is sent',
    L.length > 0 && !navigator.onLine && h('.note.warn', {}, icon('off', 22), h('span', {}, 'No internet. You can keep reading meters.')),
    L.length > 0 && card(L.map(q => item(q.k === 'water' ? 'drop' : 'bolt', q.name, q.error ? `Not accepted: ${q.error}` : `${q.label}, ${when(q.at)}`, h('b', {}, q.value), q.error ? async () => { if (await ask('Remove this reading?', `${q.name}: ${q.error}`, 'Remove it', 'Keep it', true)) { await run('queue', 'readwrite', s => s.delete(q.id)); await loadQueue(); waitPage(); } } : null, q.k === 'water' ? 'drop' : 'bolt'))),
    L.length > 0 && btn('Send now', 'up', async e => { const b = e.currentTarget; b.disabled = true; for (const q of L) if (q.error) await run('queue', 'readwrite', s => s.put({ ...q, again: true })); await loadQueue(); await flush(); if ($('page').contains(b)) waitPage(); }), !L.length && btn('Back to the map', 'map', () => closePage()));
}
// Choosing houses on the map for a list. have: the meters that are on the list now, for each house.
export async function chooseMeters(o) {
  const all = await api('GET', 'metered').catch(e => { toast(e.message); }); if (!all) return; const at = id => o.have.get(id) ?? all[id] ?? [], placed = i => find(i) && !find(i).loose, stay = [...o.have].filter(([i]) => !placed(i)).flatMap(x => x[1]);
  await app.choose({ title: o.title, back: o.back, ids: [...o.have.keys()], can: id => at(id).length > 0, no: 'This house has no meters yet', none: 'No house in this block has a meter', count: L => { const n = L.reduce((s, i) => s + at(i).length, 0); return `${n} ${n === 1 ? 'meter' : 'meters'}`; }, note: stay.length ? `${stay.length} ${stay.length === 1 ? 'meter' : 'meters'} without a place on the map also stay on the list.` : '', save: ids => o.save([...ids.flatMap(at), ...stay]) });
}
export { full as meterName, unit as meterUnit };

// The month as a list: what is left and what is done. Works without internet, except for uploading.
export function listPage(open = u => app.openHouse(u), offline = app.offline(), tab = 'todo') {
  let q = ''; const box = h('.card'), names = L => [...new Set(L.map(m => mName(m)))].join(', '), norm = t => (t ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim(), again = () => listPage(open, offline, tab), ownNow = R.view === 'own' && R.own;
  const U = [...R.by].map(([id, L]) => { const u = find(id), W = R.mine ? L.filter(m => m.mine) : L; return u && W.length && { u, L: W, left: W.filter(m => !isDone(m)), at: R.mine?.name ? Math.min(...W.map(m => R.mine.ids.indexOf(m.id))) : 0 }; }).filter(Boolean).sort((a, b) => a.at - b.at || title(a.u).localeCompare(title(b.u))), T = U.filter(x => x.left.length), F = U.filter(x => !x.left.length), { all, done } = tally();
  const read = x => { const t = totalOf(x.L), one = x.L.length === 1 ? x.L[0] : null, w = one && usedOf(one); return item(x.L[0].k === 'water' ? 'drop' : 'bolt', title(x.u), one ? w != null ? `Used ${num(w)} ${unit(one)}` : mName(one) : `${x.L.length} meters`, h('.rt9', {}, h('b', {}, one ? num(said(one).v) : `${x.L.length} readings`), h('small', {}, t ? money(t.sum) : one?.k === 'water' ? 'Water' : 'No amount')), () => open(x.u), x.L[0].k === 'water' ? 'drop' : 'bolt'); };
  const todo = x => item(x.left[0].k === 'water' ? 'drop' : 'bolt', title(x.u), x.left.length < x.L.length ? `${names(x.left)} left` : names(x.L) + (x.u.loose ? ', not on the map yet' : ''), tag(x.left.length < x.L.length ? `${x.left.length} left` : 'To read', x.left.length < x.L.length ? 'wn' : 'td'), () => open(x.u), x.left[0].k === 'water' ? 'drop' : 'bolt');
  const draw = () => { const L = (tab === 'todo' ? T : F).filter(x => !q || [x.u.en, x.u.dv, x.u.n, ...x.L.flatMap(m => [m.no, m.sub])].some(t => norm(t).includes(q))); put(box, L.slice(0, 250).map(tab === 'todo' ? todo : read), L.length > 250 && h('p.none', {}, `${L.length - 250} more. Search to find them.`), !L.length && h('p.none', {}, q ? 'Nothing found.' : tab === 'todo' ? 'Everything is read.' : 'Nothing is read yet.')); };
  const named = R.mine?.name ? R.mine : null, from = l => l.from ? `Taken over from ${l.from}` : l.own ? 'Your own list' : `Given by ${l.by ?? 'a removed account'}`;
  const views = named ? [] : [R.given && ['given', `Given to me, ${R.given.ids.length}`], R.own && ['own', `My own, ${R.own.ids.length}`], ['all', 'All']].filter(Boolean);
  page(named ? named.name : ownNow ? `My own list, ${monthName(R.month)}` : R.mine ? `My list, ${monthName(R.month)}` : `Houses, ${monthName(R.month)}`, named ? { back: () => myLists(open, offline), sub: `${from(named)}, ${monthName(R.month)}` } : ownNow ? 'Only for you. It does not change the list you were given.' : R.mine ? `Given by ${R.mine.by ?? 'a removed account'}` : R.given || R.own ? 'All houses with meters' : 'All houses with meters. You have no list this month.', h('.seg.ml', {}, h('button', { type: 'button', onclick: () => closePage(true) }, icon('map', 15), 'Map'), h('button.on', { type: 'button', 'aria-pressed': 'true' }, icon('list', 15), 'List')), !named && R.lists.length > 0 && card(item('list', 'My lists', R.lists.map(l => l.name).slice(0, 3).join(', '), icon('next', 17), () => myLists(open, offline))), views.length > 1 && seg(views, R.view, k => { pickList(k); again(); }),
    h('p.sub', {}, `${done} of ${all} meters read`), h('.bars', {}, h('i', { style: `width:${all ? done / all * 100 : 0}%` })), h('.find', {}, icon('search', 18), h('input', { type: 'search', placeholder: 'Search this list', 'aria-label': 'Search this list', dir: 'auto', oninput: e => { q = norm(e.target.value); draw(); } })),
    seg([['todo', `To read, ${T.length}`], ['done', `Done, ${F.length}`]], tab, k => listPage(open, offline, k)), box, named && !offline && [h('a.btn.soft', { href: `/api/lists/named.xlsx?m=${R.month}&own=${named.own ? 1 : 0}&name=${encodeURIComponent(named.name)}`, download: '' }, icon('file', 18), 'Export to Excel'), named.own && btn('Remove this list', 'trash', async () => { if (!await ask('Remove this list?', 'The houses, meters and readings stay.', 'Remove', 'Keep it', true)) return; try { await api('PUT', 'lists/named', { month: R.month, name: named.name }); await loadMonth(); myLists(open, offline); } catch (e) { toast(e.message); } }, '.soft.redt')], !named && !offline && btn(R.own ? 'Change my own list' : 'Make my own list', R.own ? 'pen' : 'plus', () => ownPage(open), '.soft')); draw();
}
// Lists from paper keep their own name, and can come from someone else.
export function myLists(open, offline) {
  const L = R.lists, by = new Map(R.meters.map(m => [m.id, m])), back = () => { pickList(R.given ? 'given' : R.own ? 'own' : 'all'); listPage(open, offline); }; if (!L.length) return back(); const took = [...new Set(L.filter(l => l.from).map(l => l.from))];
  page(`My lists, ${monthName(R.month)}`, { back, sub: `${L.length} ${L.length === 1 ? 'list' : 'lists'}` }, card(L.map(l => { const M9 = l.ids.map(i => by.get(i)).filter(Boolean), d = M9.filter(isDone).length; return item('list', l.name, `${l.from ? `Taken over from ${l.from}` : l.own ? 'Your own list' : 'Given to you'}, ${M9.length} ${M9.length === 1 ? 'meter' : 'meters'}`, tag(`${d} of ${M9.length}`, M9.length && d === M9.length ? 'ok' : 'td'), () => { pickList(l.key); listPage(open, offline); }); })),
    took.length > 0 && h('.note', {}, h('span', { dir: 'auto' }, `${took.join(' and ')} still ${took.length === 1 ? 'has this list' : 'have these lists'} too. A meter that you read shows as done on both.`)), !offline && btn('Upload a list', 'up', () => import('./houses.js').then(x => x.uploadPre(() => myLists(open, offline))), '.soft'));
}
// The reader's own list: from the map, from Excel, or from last month.
export function ownPage(open) {
  const back = () => listPage(open, false), d = new Date(R.month + '-15'); d.setUTCMonth(d.getUTCMonth() - 1); const prev = d.toISOString().slice(0, 7), done = async () => { await loadMonth(); pickList(R.own ? 'own' : 'given'); back(); };
  page('My own list', { back, sub: `${monthName(R.month, true)}${R.own ? `, ${R.own.ids.length} ${R.own.ids.length === 1 ? 'meter' : 'meters'}` : ''}` }, card(
    item('map', 'Choose on the map', 'Tap houses, take a whole block, or search', icon('next', 17), async () => { const have = new Map(); for (const m of R.meters) if (R.own?.ids.includes(m.id)) have.set(m.a, [...have.get(m.a) ?? [], m.id]); await chooseMeters({ title: 'My own list', have, back, save: async ids => { await api('PUT', 'lists/own', { month: R.month, meters: ids }); toast(ids.length ? 'Your list is saved' : 'Your list is empty now'); await done(); } }); }),
    item('file', 'Upload Excel', 'One column with house names', icon('next', 17), () => import('./lists.js').then(p => p.uploadList({ own: true, month: R.month, back: () => ownPage(open), done }))),
    item('up', 'Upload a pre-reading list', 'The printed list, as Excel or a photo', icon('next', 17), () => import('./houses.js').then(x => x.uploadPre(() => ownPage(open)))),
    item('clock', `Copy ${monthName(prev)}`, 'Your own list from last month', icon('next', 17), async () => { try { const r = await api('POST', 'lists/own/copy', { month: R.month, from: prev }); toast(`${r.copied} meters copied`); await done(); } catch (e) { toast(e.message); } })),
    R.own && btn('Remove my own list', 'trash', async () => { if (!await ask('Remove your own list?', 'Readings that were already taken stay. The list you were given does not change.', 'Remove', 'Keep it', true)) return; try { await api('PUT', 'lists/own', { month: R.month, meters: [] }); await done(); } catch (e) { toast(e.message); } }, '.soft.redt'));
}
