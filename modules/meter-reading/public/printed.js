// The printed lists of all meters as PDF: looking at them, saving them, and finding the house for every name.
import { h, put, icon, api, toast, card, item, tag, btn, ask, safe, num, norm, title, find, M, pinStart, closePage, app } from '../../kit.js';
import { scene, dock, go, stat } from './scan.js';
import { loadMonth } from './read.js';
import { tel } from './meters.js';
const can = r => app.can(r), many = (n, a, b = a + 's') => `${num(n)} ${n === 1 ? a : b}`, NAME = { electricity: 'Electricity list', water: 'Water list', net: 'Net meter list' }, ORDER = Object.keys(NAME);
const group = (ic, tone, t, s, n, cls, on) => h((on ? 'button' : '') + '.lin', on ? { type: 'button', onclick: on } : {}, h('i.' + tone, {}, icon(ic, 21)), h('div', {}, h('b', {}, t), h('small', {}, s)), h('em.' + cls, {}, num(n)));
const what = w => [w.e && many(w.e, 'electricity meter'), w.w && many(w.w, 'water meter')].filter(Boolean).join(', '), about = w => [w.e + w.w === 1 ? `No. ${w.no}` : what(w), w.phone && tel(w.phone)].filter(Boolean).join(', ');
const follow = async () => { await app.reload(); if (can('read') || can('check')) loadMonth().catch(() => {}); };

/* ---------- the upload ---------- */
// r: what the server read from one PDF. st: { back, lists }. A list that comes again takes the place of the one before.
export async function printedPage(st, r) {
  if (r) { st.lists = [...(st.lists ?? []).filter(l => l.kind !== r.pdf), { kind: r.pdf, title: r.title, rows: r.rows, missing: r.missing }].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)); }
  const L = st.lists, C = await api('POST', 'printed/check', { lists: L }), back = () => draw(), names = (t, s, g) => () => scene(t, { back, sub: s }, card(g.names.map(([n, k]) => item('home', n, many(k, 'meter')))), g.houses > g.names.length && h('p.none', {}, `And ${num(g.houses - g.names.length)} more.`));
  const add = h('input', { type: 'file', accept: '.pdf,application/pdf', multiple: true, hidden: true, onchange: safe(async () => { const F = [...add.files]; add.value = ''; more.disabled = true; try { await readPdfs(st, F); } finally { more.disabled = false; } }) }), more = btn('Add another PDF', 'plus', () => add.click(), '.soft');
  const save = safe(async () => { b.disabled = true; b.lastChild.textContent = 'Saving'; try { const r = await api('POST', 'printed/save', { lists: L }); await follow(); saved(r, st); } finally { b.disabled = false; b.lastChild.textContent = words; } }), words = C.meters ? `Save ${many(C.meters, 'meter')}` : `Save ${many(C.net, 'net meter')}`, b = go(h('span', {}, words), save);
  function draw() {
    scene(L.length === 1 ? NAME[L[0].kind] : 'Meter lists', { back: async () => { if (await ask('Leave this list?', 'Nothing is saved yet.', 'Leave', 'Stay here')) st.back(); }, sub: L.map(l => `${num(l.rows.length)} ${{ electricity: 'electricity', water: 'water', net: 'net meters' }[l.kind]}`).join(', ') },
      L.filter(l => l.missing).map(l => h('.note.bad', { role: 'alert' }, icon('warn', 21), h('span', {}, `${NAME[l.kind]}: ${many(l.missing, 'meter')} could not be read. The list says ${num(l.rows.length + l.missing)}.`))),
      C.meters > 0 && [group('check', 'drop', 'The same name', 'Goes to the house by itself', C.same.meters, 'ok', C.same.meters && names('The same name', `${many(C.same.houses, 'house')}, ${many(C.same.meters, 'meter')}`, C.same)),
        group('search', 'bolt', 'Almost the same', 'You say yes or no', C.like.meters, 'wn', C.like.meters && names('Almost the same', many(C.like.houses, 'name'), C.like)),
        group('home', 'gi', 'No house with this name', 'You choose the block', C.none.meters, 'na9', C.none.meters && names('No house with this name', many(C.none.houses, 'name'), C.none))],
      C.net > 0 && group('bolt', 'bolt', 'Net meters', 'They get their mark and their second number', C.net, 'ok'), C.look > 0 && group('warn', 'bolt', 'Not clear', 'They are saved with the mark "To check"', C.look, 'wn'),
      C.lost > 0 && h('.note.warn', {}, icon('warn', 21), h('span', {}, `${many(C.lost, 'net meter is', 'net meters are')} not in the app yet. Add the electricity list first.`)),
      C.meters > 0 && h('.note.pri7', {}, h('span', {}, h('b', {}, 'You can stop and go on later'), h('small', {}, 'Every meter is saved at once, with its Sub, contact number and last reading.'))),
      L.length < 3 && more, add, dock(b));
  }
  draw();
}
// One PDF after the other. The picture on the screen is only drawn once, at the end.
export async function readPdfs(st, F) { let r = null; for (const f of F) { const x = await api('POST', 'prelist/read', f, { raw: true }); if (!x.pdf) throw Error(`${f.name} is not a list of meters.`); if (r) st.lists = [...(st.lists ?? []).filter(l => l.kind !== r.pdf), { kind: r.pdf, title: r.title, rows: r.rows, missing: r.missing }]; r = x; } if (r) await printedPage(st, r); }
function saved(r, st) {
  scene('Saved', { back: st.back, sub: many(r.meters || r.net, 'meter') }, h('.note.good', {}, icon('check', 21), h('span', {}, r.added ? `${many(r.added, 'new meter is', 'new meters are')} in the app.` : 'The meters are up to date.')), stat(r.readings, 'last readings', 'to compare with', null),
    r.waiting > 0 && h('.note', {}, icon('clock', 21), h('span', {}, `${many(r.waiting, 'last reading waits', 'last readings wait')} for someone who checks readings.`)), r.kept > 0 && h('.note', {}, h('span', {}, `For ${many(r.kept, 'meter')} the app had another number for that month. It stays.`)), r.look > 0 && h('.note.warn', {}, icon('warn', 21), h('span', {}, `${many(r.look, 'meter has', 'meters have')} the mark "To check". You find them in All meters.`)), r.lost > 0 && h('.note.warn', {}, icon('warn', 21), h('span', {}, `${many(r.lost, 'net meter was', 'net meters were')} not found. Upload the electricity list, then this list again.`)),
    dock(go('Go on with the names', () => namesPage(st.back), 'home')));
}

/* ---------- names that wait for their house ---------- */
const open = () => api('GET', 'printed/open'), known = w => w.maybe.map(find).filter(Boolean);
// A card for other pages: how many names wait. Nothing when there are none.
export function waitCard(back) { const box = h('div'); if (can('addmeters') && !app.offline()) open().then(L => { if (L.length) put(box, group('search', 'bolt', 'Names without a house', 'From the printed lists', L.length, 'wn', () => namesPage(back))); }).catch(() => {}); return box; }
export const namesPage = safe(async (back, L) => {
  L ??= await open(); const A = L.filter(w => known(w).length), N = L.filter(w => !known(w).length), again = () => namesPage(back); let q = ''; const box = h('div');
  const draw = () => { const k = norm(q), V = (k ? L : N).filter(w => !k || norm(w.name).includes(k)); put(box, V.slice(0, 150).map(w => h('button.lin', { type: 'button', onclick: () => known(w).length ? askPage([w], 0, again) : choose([w], 0, again) }, h('i.gi', {}, icon('home', 21)), h('div', {}, h('b', { dir: 'auto' }, w.name), h('small', {}, about(w))), icon('next', 17))), V.length > 150 && h('p.none', {}, `${num(V.length - 150)} more. Search to find them.`), k && !V.length && h('p.none', {}, 'Nothing found.')); };
  scene('Names without a house', { back, sub: L.length ? many(L.length, 'name') : 'Everything has its house' }, !L.length && h('.note.good', {}, icon('check', 21), h('span', {}, 'Every name of the lists has its house.')),
    A.length > 0 && group('search', 'bolt', 'Almost the same', 'One question after the other', A.length, 'wn', () => askPage(A, 0, again)), N.length > 0 && group('map', 'gi', 'No house with this name', 'Choose the blocks, one after the other', N.length, 'na9', () => choose(N, 0, again)),
    L.length > 0 && [h('p.hn', {}, 'When a house on the map gets one of these names, its meters go there by themselves.'), h('.find', {}, icon('search', 18), h('input', { type: 'search', placeholder: 'Search a name', 'aria-label': 'Search a name', dir: 'auto', oninput: e => { q = e.target.value; draw(); } })), box]); draw();
});
const listed = (w, small) => h('.lin.nml7', {}, h('div', {}, h('small', {}, 'Name on the list'), h('b', { dir: 'auto' }, w.name), h('small', {}, small ?? about(w))));
const bind = async (w, u) => { await api('PUT', 'printed/' + w.id, { to: u.id }); follow().catch(() => {}); toast(u.en || u.dv || u.n ? `${w.name} is at ${title(u)}` : `${w.name} is on its block now`); };

// "Is it the same house?", one name after the other.
function askPage(L, i, end) {
  const w = L[i]; if (!w) { if (L.length > 1) toast('That was the last one'); return end(); } const H = known(w), next = () => askPage(L, i + 1, end); let at = H.length === 1 ? H[0] : null; const box = h('.ops9'), foot = h('div');
  const yes = safe(async e => { const b = e.currentTarget; b.disabled = true; try { await bind(w, at); next(); } finally { b.disabled = false; } }), no = safe(async () => { await api('PUT', 'printed/' + w.id, { not: H.map(u => u.id) }); next(); });
  const show = u => { let then = () => askPage(L, i, end); pinStart('spot', u, { title: title(u), sub: `On the list: ${w.name}`, at: [u.cx, u.cy], k: 3, noPin: true, tap: () => true, end: () => then(), body: () => h('div', {}, btn('Yes, the same house', 'check', safe(async () => { await bind(w, u); then = next; leavePin(); })), btn('Back', 'left', () => leavePin(), '.soft')) }); };
  const see = async u => { await closePage(true); await app.shut(true); show(u); };
  const draw = () => {
    put(box, H.map(u => { const on = u === at, t = h('div', {}, H.length === 1 && h('small', {}, 'House on the map'), h('b', { dir: 'auto' }, title(u)), u.n && h('small', {}, `Plot ${u.n}`)); return H.length === 1 ? h('.lin.nml7', {}, t) : h('button.lin.opt9' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': String(on), onclick: () => { at = u; draw(); } }, h('i.gi', {}, icon('home', 21)), t, h('span.rad', {}, icon('check', 16))); }));
    const y = btn('Yes, the same house', 'check', yes); y.disabled = !at; put(foot, y, btn(H.length === 1 ? 'No' : 'None of these', 'x', no, '.soft'), h('.nol9', {}, at && h('button.link', { type: 'button', onclick: () => see(at) }, 'Show on the map'), h('button.link', { type: 'button', onclick: next }, 'Skip')));
  };
  scene(H.length === 1 ? 'Is it the same house?' : 'Which house is it?', { back: end, sub: `${num(i + 1)} of ${num(L.length)}` }, listed(w), box, foot); draw();
}
// Takes the card on the map away again, as its own button does. What comes next is in "end" of that card.
const leavePin = end => { const b = document.querySelector('#rqt .rb'); b ? b.click() : end(); };

// Tap the block of a name on the map.
async function choose(L, i, end) {
  const w = L[i]; if (!w) { if (L.length > 1) toast('That was the last one'); return leavePin(end); } await closePage(true); await app.shut(true); let at = null, words = ''; const box = h('.chb7'), hits = h('div'), foot = h('div');
  const pick = (u, fly) => { at = u; app.select(u.id); if (fly) { words = ''; inp.value = ''; start(u); } else draw(); };
  const draw = () => {
    const k = norm(words), V = k ? M.units.filter(u => !u.loose && [u.en, u.dv, u.n].some(t => t && norm(t).includes(k))).slice(0, 4) : []; put(hits, V.map(u => h('button.lin', { type: 'button', onclick: () => pick(u, true) }, h('div', {}, h('b', { dir: 'auto' }, title(u)))))); 
    put(foot, h('button.btn', { type: 'button', disabled: !at, onclick: safe(async e => { const b = e.currentTarget; b.disabled = true; try { await bind(w, at); choose(L, i + 1, end); } finally { b.disabled = false; } }) }, icon('check', 20), at ? at.en || at.dv || at.n ? `This is ${title(at)}` : 'This is the block' : 'Tap the block on the map'), L.length > 1 && h('button.link', { type: 'button', onclick: () => choose(L, i + 1, end) }, 'Skip'));
  };
  const inp = h('input', { type: 'search', placeholder: 'Or search the house', 'aria-label': 'Search the house', dir: 'auto', oninput: () => { words = inp.value; draw(); } }); put(box, h('.find', {}, icon('search', 18), inp), hits, foot);
  const start = u => { pinStart('spot', u ?? null, { title: w.name, sub: [L.length > 1 && `${num(i + 1)} of ${num(L.length)}`, about(w)].filter(Boolean).join(', '), ...(u && { at: [u.cx, u.cy], k: 2.6 }), noPin: true, end, body: () => box, tap: s => { const u = s && find(s.g || s.id); if (u) pick(u); return true; } }); draw(); }; start();
}
