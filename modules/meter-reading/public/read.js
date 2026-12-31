// Meter readings on the phone: photo, location, number, and a waiting list for work without internet.
import { $, h, put, icon, api, toast, form, input, card, item, tag, btn, page, closePage, ask, when, monthName, num, clean, mayLeave, shrink, uuid, seg, safe, find, title, norm, redraw, run, keep, app } from '../../kit.js';
import { between, units } from './bill.js';
import { frame } from './frame.js';
import { GALLERY, pickers, whenTaken, dayTime } from './gallery.js';
export const R = { month: null, meters: [], by: new Map(), queue: [], last: null, prices: null, mine: null, given: null, own: null, lists: [], friends: [], plain: [], asks: { to: [], from: [] }, view: 'all', colors: {}, all: false, left: [], people: [], open: false, test: null, changed: () => {} };
// Test mode is on: no real reading shows, and what is read goes to the test readings.
export const testMark = () => R.test && h('em.tst8', {}, 'Test');
export const mineOf = id => !!R.by.get(id)?.some(m => m.mine);
export const tally = () => { const L = R.meters.filter(m => m.mine); return { all: L.length, done: L.filter(isDone).length }; };
export const thisMonth = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 7);
// A list can be given, be the reader's own, or be of a friend. Older months on a phone do not say which ones are of friends.
const setLists = j => {
  R.test = j?.test ?? null; R.all = !!j?.all; R.left = j?.left ?? []; R.people = j?.people ?? []; R.asks = j?.asks ?? { to: [], from: [] }; const g = j?.given ?? j?.mine; R.given = g?.ids?.length ? g : null; R.own = j?.own?.length ? { by: app.me()?.username, ids: j.own } : null; R.lists = (j?.lists ?? []).map(l => ({ ...l, key: `n:${l.own}|${l.name}` }));
  const F = j?.friends ?? R.lists.filter(l => l.from).map(l => ({ name: l.from, ids: l.ids })), of = new Set(F.flatMap(f => f.ids)); R.friends = F.map(f => ({ ...f, key: 'f:' + f.name })); R.plain = j?.plain ?? every().filter(i => !of.has(i)); pickList();
};
const every = () => [...new Set([...R.given?.ids ?? [], ...R.own?.ids ?? []])];
// 'all': everything of this person. 'mine': without what is of friends. 'f:...': of one friend. 'n:...': one list with a name.
export const listOf = k => k === 'all' ? { ids: every() } : k === 'mine' ? { ids: R.plain } : R.friends.find(f => f.key === k) ?? R.lists.find(l => l.key === k) ?? null;
// Reading is only about the person's own lists, also for someone who may see everything. Without a list there is nothing to read. k: read only that one.
export function pickList(k) { if (k) R.view = k; if (!listOf(R.view)) R.view = 'all'; R.mine = listOf(R.view); if (k) arrange(); }
// The meters of a page: a list of this person, 'everyone', or 'u:<number>' for one reader.
export function metersFor(whose) {
  if (whose === 'everyone') return R.meters; const ids = new Set((whose.startsWith('u:') ? R.people.find(p => p.id === +whose.slice(2)) : listOf(whose))?.ids ?? []), any = new Set(every());
  return R.meters.filter(m => ids.has(m.id) || ['all', 'mine'].includes(whose) && !any.has(m.id) && ownPhoto(m));
}
const ownPhoto = m => !isDone(m) && m.vis?.me && m.vis.kind === 'photo';
// The business in the house that a meter is for. When it is the whole place, the name is there already.
export const shopOf = (m, u = find(m.a)) => { const b = m.business && u?.b?.find(b => Number(b.id) === m.business); return b && !b.w ? b.en || b.dv || '' : ''; };
const mName = m => m.k === 'water' ? 'Water' : 'Electricity', full = m => { const k = mName(m); return [shopOf(m), k, m.l && m.l.toLowerCase() !== k.toLowerCase() && m.l].filter(Boolean).join(', '); }, unit = m => m.k === 'water' ? 'm³' : 'kWh';

function arrange() {
  R.by = new Map(); const mine = R.queue.filter(q => q.user === app.me()?.username && !q.error && q.month === R.month && !!q.test === !!R.test), wait = new Map(mine.filter(q => !q.way).map(q => [q.meter, q])), later = new Map(mine.filter(q => q.way).map(q => [q.meter, q]));
  const list = new Set(R.mine?.ids ?? []), part = R.view !== 'all'; for (const m of R.meters) { const q = wait.get(m.id); m.w = !!q; m.mine = list.has(m.id); m.q = q ?? null; const v = later.get(m.id); if (m.sv === undefined) m.sv = m.vis ?? null; m.vis = v ? { id: v.id, kind: v.way === 'access' ? 'access' : 'photo', at: v.at, photo: !!v.photo, value: v.value ? +v.value : null, back: v.back ? +v.back : null, reason: v.reason, note: v.note, by: v.user, me: true, q: v } : m.sv; if (!part && ownPhoto(m)) m.mine = true; const L = R.by.get(m.a); if (L) L.push(m); else R.by.set(m.a, [m]); }
  // A photo that this person still has to confirm stays with them, also when its house left the list.
  redraw(); R.changed();
}
export const isDone = m => m.r || m.w;
// todo: nobody was there. confirm: there is a photo, and the number comes later. access: nobody could get to the meter.
export const stateOf = m => isDone(m) ? 'done' : m.vis ? m.vis.kind === 'access' ? 'access' : 'confirm' : 'todo';
export const STATES = [['todo', 'To read'], ['confirm', 'To confirm'], ['access', 'No access'], ['done', 'Done']], stateName = Object.fromEntries(STATES), stateTone = { todo: 'rd9', confirm: 'bl9', access: 'na9', done: 'ok' };
export const WHY = { locked: 'Door locked', nobody: 'Nobody home', blocked: 'Meter blocked', other: 'Other' }, whyOf = v => v.reason === 'other' && v.note ? v.note : [WHY[v.reason], v.note].filter(Boolean).join(', ');
// The name on the printed list, when the house is called something else.
export const listName = (m, u = find(m.a)) => m.ln && ![u?.en, u?.dv].some(t => t && norm(t) === norm(m.ln)) ? `on the list ${m.ln}` : '';
export const status = id => { const L = R.by.get(id)?.filter(m => m.mine); return L?.length ? together9(L) : null; };
export const together9 = L => { const S = new Set(L.map(stateOf)); return ['todo', 'confirm', 'access', 'done'].find(k => S.has(k)); };
export const needsCheck = id => R.by.get(id)?.some(m => m.s === 'check' || m.lt > 0);
export async function loadMonth() {
  try { const j = await api('GET', 'month?t=1'); R.month = j.month; R.meters = j.meters; setLists(j); keep.set('month', { user: app.me().username, ...j }); }
  catch (e) { if (e.status) throw e; if (!R.meters.length) { const j = await keep.get('month'); if (j?.user === app.me().username) { R.month = j.month; R.meters = j.meters; setLists(j); if (j.month !== thisMonth()) { R.month = thisMonth(); const test = R.test; setLists(null); R.test = test; for (const m of R.meters) { if (m.r && !test) { m.lv = m.v; m.lb = m.b; m.lm = j.month; m.la = m.ra; } m.b = m.r = m.v = m.s = m.vis = m.sv = null; } } } } }
  await loadQueue();
}
export async function loadQueue() { try { R.queue = await run('queue', 'readonly', s => s.getAll()); R.queue = R.queue.filter(q => !q.module || q.module === 'meter-reading'); R.queue.sort((a, b) => a.at < b.at ? -1 : 1); } catch { } arrange(); }
export const waiting = () => R.queue.filter(q => q.user === app.me()?.username);
let sending = null;
export const flush = () => sending ??= (async () => {
  let sent = 0, late = false; await null;
  try {
    for (const q of waiting()) {
      if (q.error && !q.again) continue;
      try { await (q.way ? api('POST', 'readings/visits', { ...q, kind: q.way === 'access' ? 'access' : 'photo' }, { silent: true }) : api('POST', 'readings', q, { silent: true })); await run('queue', 'readwrite', s => s.delete(q.id)); sent++; late ||= Date.now() - Date.parse(q.at) > 60000; const m = R.meters.find(m => m.id === q.meter); if (m && q.month === R.month && !!q.test === !!R.test) q.way ? m.sv = { id: q.id, kind: q.way === 'access' ? 'access' : 'photo', at: q.at, photo: !!q.photo, value: q.value ? +q.value : null, back: q.back ? +q.back : null, reason: q.reason, note: q.note, by: q.user, me: true } : Object.assign(m, { r: q.id, v: +q.value, b: q.back ? +q.back : null, ra: q.at, me: true, ck: false, was: null, ea: null }); }
      catch (e) { if (!e.status || e.status === 401 || e.status === 429 || e.status >= 500) break; await run('queue', 'readwrite', s => s.put({ ...q, again: false, error: e.message })); }
    }
  } finally { sending = null; }
  if (sent || R.queue.length) await loadQueue(); if (sent) { if (late) toast(sent === 1 ? 'Sent' : `${sent} sent`); loadMonth().catch(() => {}); } return sent;
})();
// Sends what waits, as soon as there is internet again.
// Someone answered, or asks for something: the number in the menu follows, without loading the whole month.
let asked = 0; export const lookAsks = async (wait = 0) => { if (!R.open || !R.month || document.hidden || app.offline() || !app.can('meter-reading.view') || Date.now() - asked < wait) return; asked = Date.now(); try { const a = await api('GET', 'x/meter-reading/asks', null, { silent: true }); if (R.month === thisMonth()) { R.asks = a; app.badges(); } } catch { } };
setInterval(() => lookAsks(), 180000); document.addEventListener('visibilitychange', () => lookAsks(30000));
const mayRead = () => R.open && (app.can('read') || waiting().length > 0);
addEventListener('online', () => mayRead() && flush()); document.addEventListener('visibilitychange', () => { if (!document.hidden && mayRead() && waiting().length) flush(); }); setInterval(() => { if (mayRead() && !document.hidden && waiting().some(q => !q.error)) flush(); }, 45000);

// What this month's reading of a meter says, also while it still waits on the phone.
export const said = m => m.q ? { v: +m.q.value, b: m.q.back ? +m.q.back : null, at: m.q.at } : m.r ? { v: m.v, b: m.b ?? null, at: m.ra } : null;
// A net meter counts two things: the power that was used, and the power that was sent back.
export const sentOf = m => { const s = said(m); return m.net && s?.b != null && m.lb != null ? Math.round((s.b - m.lb) * 1e4) / 1e4 : null; };
export const usedOf = m => { const s = said(m); return s && m.lv != null ? Math.round((s.v - m.lv) * 1e4) / 1e4 : null; };
export const costOf = m => { const s = said(m); return s && m.k !== 'water' && !m.net && m.lv != null && s.v >= m.lv ? between({ m: m.lm, v: m.lv, at: m.la }, { m: R.month, v: s.v, at: s.at }, R.prices, m.fee, true)?.bill?.total ?? null : null; };
export const totalOf = L => { const T = L.map(costOf).filter(x => x != null); return T.length ? { sum: Math.round(T.reduce((s, x) => s + x, 0) * 100) / 100, n: T.length } : null; };
// Only the person who read it, in the same month, and before anyone checked it.
export const mayFix = m => m.w || !!m.r && m.me && !m.ck && R.month === thisMonth();
const USED = 'Power used, kWh', backIn = v => { v = String(v).trim().replace(',', '.'); return /^\d{1,11}(\.\d{1,4})?$/.test(v) ? v : null; };
// The second box of a net meter. say(): what the number means. need(): the number, or it says that it is missing.
export function second(m, now) {
  if (!m.net) return null; const field = input('Power sent back, kWh', 'back', now ?? '', { inputMode: 'decimal', maxLength: 16, autocomplete: 'off' }), inp = field.querySelector('input'), tile = (a, b) => h('.tile', {}, h('small', {}, a), h('b', {}, b)); inp.classList.add('big'); const value = () => backIn(inp.value);
  return { field, value, need() { const v = value(); if (v === null) { inp.focus(); throw Error('Write the power sent back too. It is the second number on a net meter.'); } return v; }, typed() { if (inp.value.trim() && value() === null) this.need(); return value(); },
    say: () => { const v = value(), used = v !== null && m.lb != null ? Math.round((v - m.lb) * 1e4) / 1e4 : null; return v === null ? null : [h('.tiles', {}, tile('Sent back, last time', m.lb != null ? `${num(m.lb)} kWh` : 'None yet'), tile('Sent back', used !== null ? `${num(used)} kWh` : '-')), used < 0 && h('.note.bad', {}, icon('warn', 21), h('span', {}, 'The power sent back is lower than last time. If you save it, someone checks it.'))]; } };
}
// Its boxes say which number is which.
export const valueName = (m, else9) => m.net ? USED : else9;
export function fixPage(m, { show, back }, after) {
  const now = said(m), two = second(m, now.b), field = input(m.net ? USED : `Reading in ${unit(m)}`, 'value', String(now.v), { inputMode: 'decimal', required: true, maxLength: 16 }), inp = field.querySelector('input'), out = h('div'), tile = (a, b) => h('.tile', {}, h('small', {}, a), h('b', {}, b)); inp.classList.add('big'); let photo = null, old = false;
  const val = () => { const v = inp.value.trim().replace(',', '.'); return /^\d{1,11}(\.\d{1,4})?$/.test(v) ? v : null; }, way = pickers(async (p, g) => { try { photo = await shrink(p); old = g; pic(); f.dispatchEvent(new Event('input')); } catch (e) { toast(e.message); } }), shot = h('div');
  const draw = () => { const v = val(), used = v !== null && m.lv != null ? Math.round((v - m.lv) * 1e4) / 1e4 : null, low = used !== null && used < 0, high = !low && used !== null && m.avg > 0 && used > m.avg * 3, c = v !== null && !low && m.k !== 'water' && !m.net && m.lv != null ? between({ m: m.lm, v: m.lv, at: m.la }, { m: R.month, v: +v, at: now.at }, R.prices, m.fee, true)?.bill?.total : null; put(out, h('.tiles', {}, tile('Used now', used !== null ? `${num(used)} ${unit(m)}` : '-'), m.k !== 'water' && !m.net && tile('Amount now', c != null ? money(c) : '-')), two?.say(), (low || high) && h('.note.bad', {}, icon('warn', 21), h('span', {}, `${low ? 'This is lower than last time.' : 'This is much higher than usual.'} It goes to checking.`))); };
  const pic = () => put(shot, photo && h('.ph', {}, h('button.full', { type: 'button', 'aria-label': 'Show the whole photo', onclick: e => e.currentTarget.classList.toggle('on') }, h('img', { src: photo, alt: 'New photo of the meter' }))));
  field.addEventListener('input', draw); two?.field.addEventListener('input', draw); const f = form('Save the change', async () => {
    const v = val(); if (v === null) throw Error('Write the number on the meter, such as 4512.7.'); const b = two?.need(); const b64 = photo && photo.slice(photo.indexOf(',') + 1);
    if (m.w) { await sending; const q = (await run('queue', 'readonly', s => s.get(m.q?.id))) ?? null; if (q) { await run('queue', 'readwrite', s => s.put({ ...q, value: v, ...(two && { back: b }), ...(b64 && { photo: b64 }), error: undefined })); clean(); await loadQueue(); flush(); toast('Changed'); return after(); } }
    const r = await api('PUT', `readings/${m.r ?? m.q?.id}/fix`, { value: v, ...(two && { back: b }), ...(b64 && { photo: b64, gallery: old }) }); clean(); await loadMonth(); toast(r.status === 'check' ? 'Changed. Someone will check it.' : 'Changed'); after();
  }, field, two?.field, out, shot, way.files); f.lastChild.prepend(icon('check')); draw();
  show([h('.hd', {}, h('i.bub.' + (m.k === 'water' ? 'drop' : 'bolt'), { style: 'width:56px;height:56px' }, icon(m.k === 'water' ? 'drop' : 'bolt', 26)), h('div', {}, h('h2', {}, 'Fix the reading'), h('p.sub', { dir: 'auto' }, `${title(find(m.a))}, ${full(m)}`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Back to the house', onclick: async () => { if (await mayLeave()) { clean(); back(); } } }, icon('x', 19))), h('.tiles', {}, tile('You wrote', `${num(now.v)} ${unit(m)}${m.net && now.b != null ? `, sent back ${num(now.b)}` : ''}`), tile(m.lm ? monthName(m.lm) : 'Before', m.lv != null ? `${num(m.lv)} ${unit(m)}` : 'None')), f, h('.two.up8', {}, btn('New photo', 'cam', way.camera, '.soft'), btn('From gallery', 'image', way.gallery, '.soft'))]); clean();
}

// The amount of the electricity bill, with how it is counted behind a tap.
export const money = v => `MVR ${v.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function amount(b, waits) {
  if (!b?.bill) return null; if (b.bill.missing) return h('p.hn', {}, `No amount: the price above ${b.bill.missing} units is not set yet.`); const x = b.bill, box = h('.how', { hidden: true }), tr = (...c) => h('tr', {}, c.map((v, i) => h(i ? 'td' : 'th', { scope: i ? null : 'row' }, v)));
  put(box, h('table.tb', {}, h('tr', {}, ['Units', 'kWh', 'Price', 'MVR'].map(t => h('th', {}, t))), x.lines.map(l => tr(l.units, num(l.kwh), l.price.toFixed(2), l.sum.toFixed(2))), x.discount > 0 && tr('Discount', '', '', '-' + x.discount.toFixed(2)), x.fee > 0 && tr('Monthly fee', '', '', x.fee.toFixed(2)), h('tr.s', {}, h('th', {}, 'Total'), h('td'), h('td'), h('td', {}, x.total.toFixed(2)))), h('p.hn', {}, 'An estimate. A fine or an old unpaid bill is not in it.'));
  return h('', {}, h('button.amt', { type: 'button', 'aria-expanded': 'false', onclick: e => { box.hidden = !box.hidden; e.currentTarget.setAttribute('aria-expanded', String(!box.hidden)); } }, icon('money', 22), h('div', {}, h('small', {}, waits ? 'Bill amount, once the previous reading is approved' : `Bill amount, ${b.days} days`), h('b', {}, money(x.total))), icon('list', 18)), box);
}
// Where the phone is, while a page of one meter is open.
function locate(changed) {
  const o = { loc: null, why: 'Not found yet', stop: () => {}, wait: () => o.why === 'Looking for the location' };
  if (!isSecureContext || !navigator.geolocation) o.why = 'Location only works on the https address';
  else { o.why = 'Looking for the location'; const got = p => { const n = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() }; if (!o.loc || n.acc <= o.loc.acc || n.t - o.loc.t > 20000) o.loc = n; changed(o); }, id = navigator.geolocation.watchPosition(got, e => { if (!o.loc) { o.why = e.code === 1 ? 'Location is not allowed. Turn it on for this site in the phone settings.' : 'No location yet. Go outside and wait a moment.'; changed(o); } }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }); o.stop = () => navigator.geolocation.clearWatch(id); }
  return o;
}
const whenGone = (el, f) => new MutationObserver((_, ob) => { if (!el.isConnected) { f(); ob.disconnect(); } }).observe($('sheet'), { childList: true });
const numberIn = v => { v = String(v).trim().replace(',', '.'); return /^\d{1,11}(\.\d{1,4})?$/.test(v) ? v : null; }, bytes = u => new Blob([Uint8Array.from(atob(u.slice(u.indexOf(',') + 1)), c => c.charCodeAt(0))]);
const headOf = (m, name, sub, back) => h('.hd', {}, h('i.bub.' + (m.k === 'water' ? 'drop' : 'bolt'), { style: 'width:46px;height:46px' }, icon(m.k === 'water' ? 'drop' : 'bolt', 23)), h('div', {}, h('h2', { dir: 'auto' }, name), h('p.sub', { dir: 'auto' }, sub)), h('button.rb.grey', { type: 'button', 'aria-label': 'Back to the house', onclick: async () => { if (await mayLeave()) { clean(); back(); } } }, icon('x', 19)));
// Keeps the work on this phone first, and sends it when it can.
export async function keepWork(q) { await run('queue', 'readwrite', s => s.put(q)); await loadQueue(); flush().then(() => { if (waiting().some(x => x.id === q.id && !x.error)) toast('Saved on this phone. It will be sent when there is internet.'); }); }
const work = (m, at, loc, why) => ({ id: uuid(), user: app.me().username, meter: m.id, month: new Date(Date.parse(at) + 5 * 36e5).toISOString().slice(0, 7), at, loc: loc && { lat: loc.lat, lng: loc.lng, acc: loc.acc }, why: loc ? null : why, name: title(find(m.a)), label: full(m), k: m.k, ...(R.test && { test: true }) });

/* ---------- the camera, and the number on the photo ---------- */
// The camera opens with the tap itself, so the page of the meter can come behind it.
export function camera() { const f = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true }); document.body.append(f); const p = new Promise(ok => { f.addEventListener('change', () => { ok(f.files[0] ?? null); f.remove(); }); f.addEventListener('cancel', () => { ok(null); f.remove(); }); }); f.click(); return p; }
export const touch = () => !matchMedia('(hover:hover) and (pointer:fine)').matches;
// Puts the number from a photo in the box, when nobody typed one. A small line says what happened.
export function helper(inp, what = 'number', none = `The ${what} could not be read. Type it here.`) {
  const box = h('p.say9', { role: 'status', hidden: true }); let turn = 0; const say = (ic, t, cls = '') => { box.hidden = !t; box.className = 'say9' + (cls && ' ' + cls); put(box, t && icon(ic, 17), t); };
  inp.addEventListener('input', e => { if (e.isTrusted) { turn++; say(); } });
  return { box, say, async look(ask9, again = false) {
    const me = ++turn; if (again && inp.value) { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); } if (inp.value.trim()) return; if (!navigator.onLine) return say('off', 'No internet, so type the number.'); say('spin', `Reading the ${what}`);
    let v = null, lost = false; try { v = (await Promise.race([ask9(), new Promise((_, no) => setTimeout(() => no(Error('late')), 25000))])).value; } catch { lost = !navigator.onLine; }
    if (me !== turn || !inp.isConnected || inp.value.trim()) return; if (v == null) return say(lost ? 'off' : 'warn', lost ? 'No internet, so type the number.' : none, 'no');
    inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); say('check', 'Read from the photo. Is it right?', 'yes');
  } };
}
// The number in the frame. For a photo of an earlier month, only the readings before that month help.
export const UNCLEAR = 'The number is not clear. Type it, or take the photo again.';
export const lookIn = (m, jpg, month) => api('POST', `readings/frame?meter=${m.id}&m=${month}${R.test ? '&t=1' : ''}`, bytes(jpg), { raw: true, silent: true });
// What goes with a reading to train the reader later: the small picture, and what the app read in it.
export const lesson = cut => cut ? { frame: cut.jpg.slice(cut.jpg.indexOf(',') + 1), saw: cut.saw ?? '' } : {};
export const lookAt = (m, photo) => api('POST', m ? `readings/look?meter=${m.id}${R.test ? '&t=1' : ''}` : 'meters/look', bytes(photo), { raw: true, silent: true });
// Opens the frame and puts the number in the box. src(): the photo. live(): the page is still open. button: to do it (again).
export function reader9({ m, inp, help, month, src, live }) {
  let cut = null; const button = h('button.link.mvf9', { type: 'button', onclick: () => go(true) }), name = () => { button.hidden = !src(); put(button, icon('image', 17), cut ? 'Move the frame' : 'Read the number from the photo'); };
  const go = safe(async again => {
    if (!navigator.onLine) return again ? toast('No internet, so type the number.') : help.look(); const mine = src(); if (!mine || !again && inp.value.trim()) return;
    const c = await frame(mine, { title: m.net ? 'Put the power used in the frame' : 'Put the number in the frame', was: cut?.was }); if (!c || mine !== src() || !live()) return;
    cut = c; name(); await help.look(async () => { const r = await lookIn(m, c.jpg, month); c.saw = r.value; return r; }, again);
  });
  name(); return { button, go, cut: () => cut, fresh() { cut = null; name(); } };
}
// What a number means: used, the amount, and a warning when it looks strange.
export function meaning(m, v, at, month, before) {
  v = units(m, v); const tile = (a, b) => h('.tile', {}, h('small', {}, a), h('b', {}, b)), lv = before?.v ?? m.lv, p = before ?? (m.lm && m.la ? { m: m.lm, v: m.lv, at: m.la } : null), used = v === null || lv == null ? null : Math.round((v - lv) * 1e4) / 1e4, j = used === null ? '' : used < 0 ? 'lower' : m.avg > 0 && used > m.avg * 3 ? 'high' : 'ok';
  if (R.test) return { j: '', parts: null }; // While testing there is nothing to compare with.
  return { j, parts: v === null ? null : [h('.tiles', {}, tile(p ? monthName(p.m) : 'Last reading', lv != null ? `${num(lv)} ${unit(m)}` : 'None yet'), tile('Used', used != null ? `${num(used)} ${unit(m)}${j === 'ok' && m.avg > 0 ? ', normal' : ''}` : '-')), p && m.k !== 'water' && !m.net && +v >= p.v ? amount(between(p, { m: month, v: +v, at }, R.prices, m.fee, true), !!before) : null, (j === 'lower' || j === 'high') && h('.note.bad', {}, icon('warn', 21), h('span', {}, `${j === 'lower' ? 'This is lower than last time.' : 'This is much higher than usual.'} Look at the meter again. If you save it, someone checks it.`))] };
}
// One meter. The number is what counts. The photo helps, and "Confirm later" keeps it for the office.
export function readPage(m, { show, back, nth, pic, access }, after) {
  const u = find(m.a), again9 = !!m.r; let at = null, photo = null, kept = null, old = null, file = null;
  const place = h('.note.warn', { hidden: true }), spot = h('span.pill.l'), shot = h('.ph'), way = pickers((p, g) => take(p, g)), say = h('div');
  const showLoc = () => { if (old) { place.hidden = true; spot.hidden = false; return put(spot, icon('image', 17), old.taken ? `From gallery, ${dayTime(old.taken)}` : 'From gallery'); } place.hidden = !!L9.loc || L9.wait(); if (!place.hidden) put(place, icon('warn', 21), h('span', {}, L9.why)); spot.hidden = !place.hidden; put(spot, icon('pin', 17), L9.loc ? `Location found, ${Math.round(L9.loc.acc)} m` : 'Finding location'); }, L9 = locate(showLoc);
  const two = second(m), field = input(valueName(m, `Number on the meter, ${unit(m)}`), 'value', '', { inputMode: 'decimal', maxLength: 16, autocomplete: 'off' }), inp = field.querySelector('input'), help = helper(inp, 'number', UNCLEAR); inp.classList.add('big');
  const look = reader9({ m, inp, help, month: thisMonth(), src: () => file, live: () => shot.isConnected });
  const drawShot = () => put(shot, photo ? [h('button.full', { type: 'button', 'aria-label': 'Show the whole photo', onclick: e => e.currentTarget.classList.toggle('on') }, h('img', { src: photo, alt: 'Photo of the meter' })), old ? h('button.pill.r', { type: 'button', onclick: drop }, 'Change') : h('button.pill.r', { type: 'button', onclick: way.camera }, icon('cam', 17), 'Retake')] : way.choice(), spot);
  const drop = () => { photo = old = at = kept = file = null; look.fresh(); help.say(); drawShot(); showLoc(); f.dispatchEvent(new Event('input')); };
  const take = async (p, g) => { if (!p) return; try { const o = g ? await whenTaken(p) : null; if (g && !o) return; const s = await shrink(p); if (!shot.isConnected) return; photo = s; old = o; file = p; look.fresh(); at = o?.at ?? new Date().toISOString(); kept = !o && L9.loc ? { ...L9.loc } : null; if (!kept && !o) { const now = at; setTimeout(() => { if (!kept && at === now && L9.loc) kept = { ...L9.loc }; }, 15000); } drawShot(); showLoc(); f.dispatchEvent(new Event('input')); look.go(false); } catch (e) { toast(e.message); } };
  drawShot(); showLoc();
  const first = m.lv == null && !R.test, pv = input('Previous reading', 'pv', '', { inputMode: 'decimal', maxLength: 16 }), day = new Date(Date.now() + 5 * 36e5), lastDay = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 0)).toISOString().slice(0, 10), pd = input('Its date', 'pd', lastDay, { type: 'date', max: lastDay }), prev = first && h('.pv', { hidden: true }, h('b.pt', {}, icon('clock', 17), 'Previous reading, if you know it'), h('.two', {}, pv, pd), h('.wt', {}, icon('lock', 15), 'Counts after someone approves it'));
  const before = () => { const v = numberIn(pv.querySelector('input').value), d = pd.querySelector('input').value; return first && v && /^\d{4}-\d\d-\d\d$/.test(d) ? { m: d.slice(0, 7), v: +v, at: d + 'T12:00:00+05:00', raw: v, date: d } : null; };
  // For the first time only: what the meter showed before, behind a tap.
  const ask9 = first && h('button.link.pvl9', { type: 'button', hidden: true, onclick: () => { prev.hidden = false; ask9.hidden = true; pv.querySelector('input').focus(); } }, 'Add the previous reading, if you know it');
  const draw = () => { const v = numberIn(inp.value); if (ask9) ask9.hidden = v === null || !prev.hidden; put(say, meaning(m, v, at ?? new Date().toISOString(), thisMonth(), before()).parts, two?.say()); }; field.addEventListener('input', draw); two?.field.addEventListener('input', draw); if (prev) prev.addEventListener('input', draw);
  const save = async (later) => {
    const typed = inp.value.trim(), v = numberIn(typed); if (typed && v === null || !later && v === null) { inp.focus(); throw Error('Write the number on the meter, such as 4512.7.'); } if (later && !photo && v === null) throw Error('Take a photo first, or write the number.'); const b = two && (later ? two.typed() : two.need());
    const past = pv.querySelector('input').value.trim(), was = before(); if (!later && first && past && !was) throw Error('Write the previous reading as a number, such as 4512.7, with its date.'); if (!later && was && was.v > +v) throw Error('The previous reading cannot be higher than this one.');
    const q = { ...work(m, at ?? new Date().toISOString(), old ? null : kept ?? L9.loc, old ? GALLERY : L9.why), ...(!later && was && { prev: { id: uuid(), value: was.raw, date: was.date } }), value: v ?? '', ...(two && { back: b ?? '' }), photo: photo ? photo.slice(photo.indexOf(',') + 1) : '', ...(later ? { way: 'later' } : lesson(look.cut())) };
    try { await keepWork(q); } catch { await (later ? api('POST', 'readings/visits', { ...q, kind: 'photo' }) : api('POST', 'readings', q)); await loadMonth(); } L9.stop(); clean(); R.last = m.a; after(later ? 'confirm' : 'done');
  };
  const f = form('Confirm', () => save(false), field, help.box, look.button, two?.field, ask9, prev, say); f.lastChild.prepend(icon('check'));
  if (!again9) f.append(h('button.btn.yel9', { type: 'button', onclick: async e => { const b = e.currentTarget; b.disabled = true; try { await save(true); } catch (x) { toast(x.message); } finally { b.disabled = false; } } }, icon('clock'), 'Confirm later'));
  show([headOf(m, title(u), [nth, full(m), m.net && 'net meter', m.lv != null && !m.net && `last ${num(m.lv)}`, listName(m, u)].filter(Boolean).join(', '), back), way.files, shot, place, f, access && !again9 && h('button.link.ctr9', { type: 'button', onclick: async () => { if (await mayLeave()) { clean(); L9.stop(); access(); } } }, icon('lock', 17), 'No access')]);
  if (R.test) f.parentNode.querySelector('.hd .sub')?.append(testMark()); clean(); whenGone(f, L9.stop); if (pic) pic.then(take);
}
// Nobody could get to the meter. It stays open, and a photo or a number later in the month takes its place.
export function accessPage(L, { show, back }, after) {
  let why = null, photo = null, old = null; const m = L[0], u = find(m.a), L9 = locate(() => {}), shot = h('div'), way = pickers(async (p, g) => { try { const o = g ? await whenTaken(p) : null; if (g && !o) return; photo = await shrink(p); old = o; put(shot, h('.ph', {}, h('button.full', { type: 'button', 'aria-label': 'Show the whole photo', onclick: e => e.currentTarget.classList.toggle('on') }, h('img', { src: photo, alt: 'Photo of the door' })))); } catch (e) { toast(e.message); } }), note = input('Comment, always needed', 'note', '', { maxLength: 200, dir: 'auto', placeholder: 'Such as: dog in the yard, call first' });
  const opts = [['locked', 'lock', 'The door or the gate is closed'], ['nobody', 'user', 'Nobody opened'], ['blocked', 'warn', 'Something stands in front of it'], ['other', 'note', 'Something else']].map(([k, ic, s]) => { const b = h('button.lin.opt9', { type: 'button', 'aria-pressed': 'false', onclick: () => { why = k; opts.forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); } }, h('i.gi', {}, icon(ic, 21)), h('div', {}, h('b', {}, WHY[k]), h('small', {}, s)), h('span.rad', {}, icon('check', 16))); return b; });
  const cam = h('.two.up8', {}, btn('Add a photo', 'cam', way.camera, '.soft'), btn('From gallery', 'image', way.gallery, '.soft'));
  const go = btn('Save, next house', 'check', async () => { const t = note.querySelector('input').value.trim(); if (!why) return toast('Choose why first.'); if (!t) { note.querySelector('input').focus(); return toast('Write a comment, so the next person knows.'); } go.disabled = true; try { const at = old?.at ?? new Date().toISOString(); for (const x of L) await keepWork({ ...work(x, at, old ? null : L9.loc, old ? GALLERY : L9.why), way: 'access', reason: why, note: t, value: '', photo: photo ? photo.slice(photo.indexOf(',') + 1) : '' }); L9.stop(); clean(); R.last = m.a; after(); } catch (e) { toast(e.message); } finally { go.disabled = false; } });
  show([headOf(m, title(u), 'Why no access?', back), way.files, h('.ops9', {}, opts), note, shot, cam, go]); clean(); whenGone(go, L9.stop);
}
export function waitPage() {
  const L = waiting(); page('Waiting to send', L.length ? `${L.length} ${L.length === 1 ? 'reading' : 'readings'} saved on this phone` : 'Everything is sent',
    L.length > 0 && !navigator.onLine && h('.note.warn', {}, icon('off', 22), h('span', {}, 'No internet. You can keep reading meters.')),
    L.length > 0 && card(L.map(q => item(q.k === 'water' ? 'drop' : 'bolt', q.name, q.error ? `Not accepted: ${q.error}` : `${q.test ? 'Test, ' : ''}${q.label}, ${when(q.at)}`, q.way ? tag(q.way === 'access' ? 'No access' : 'To confirm', q.way === 'access' ? 'na9' : 'bl9') : h('b', {}, q.value), q.error ? async () => { if (await ask('Remove this reading?', `${q.name}: ${q.error}`, 'Remove it', 'Keep it', true)) { await run('queue', 'readwrite', s => s.delete(q.id)); await loadQueue(); waitPage(); } } : null, q.k === 'water' ? 'drop' : 'bolt'))),
    L.length > 0 && btn('Send now', 'up', async e => { const b = e.currentTarget; b.disabled = true; for (const q of L) if (q.error) await run('queue', 'readwrite', s => s.put({ ...q, again: true })); await loadQueue(); await flush(); if ($('page').contains(b)) waitPage(); }), !L.length && btn('Back to the map', 'map', () => closePage()));
}
// Choosing houses on the map for a list. have: the meters that are on the list now, for each house.
export async function chooseMeters(o) {
  const all = await api('GET', 'metered').catch(e => { toast(e.message); }); if (!all) return; const at = id => o.have.get(id) ?? all[id] ?? [], placed = i => find(i) && !find(i).loose, stay = [...o.have].filter(([i]) => !placed(i)).flatMap(x => x[1]);
  await app.choose({ title: o.title, back: o.back, ids: [...o.have.keys()], can: id => at(id).length > 0, no: 'This house has no meters yet', none: 'No house in this block has a meter', count: L => { const n = L.reduce((s, i) => s + at(i).length, 0); return `${n} ${n === 1 ? 'meter' : 'meters'}`; }, note: stay.length ? `${stay.length} ${stay.length === 1 ? 'meter' : 'meters'} without a place on the map also stay on the list.` : '', save: ids => o.save([...ids.flatMap(at), ...stay]) });
}
export { full as meterName, unit as meterUnit, mName as kindOf9 };
export const sendingNow = () => sending;

