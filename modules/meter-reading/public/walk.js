// Read as a walk: the list beside the map on a computer, the cards to swipe on a phone.
import { h, icon, btn, tag, find, title, norm, num, monthName, M, app } from '../../kit.js';
import { R, STATES, stateOf, stateName, stateTone, together9, whyOf, isDone, said, usedOf, tally, meterName, meterUnit, waiting, waitPage, pickList, camera, touch } from './read.js';
import { nearer, finder, colours, steps, often } from './parts.js';
import { has, toConfirm, confirmPage, listPage, ownPage } from './list.js';

/* ---------- Read ---------- */
let tab = 'todo', words = '', straight = null, note = null, noted = 0; const near = nearer(), find9 = finder('Search this list', k => { words = k; app.panel(); }), pick9 = k => { tab = k; app.panel(); };
export const startWalk = () => { R.view = 'all'; if (R.month) pickList('all'); tab = 'todo'; words = ''; near.forget(); held = null; find9.empty(); };
/* The closest house is in front, also while someone walks. A house that they swiped to stays, until they walked on. */
let first = null, held = null, auto = false, solo = null, touched = 0; for (const t of ['pointerdown', 'pointermove', 'touchmove', 'wheel', 'keydown']) addEventListener(t, e => { if (e.pointerType !== 'mouse' || t !== 'pointermove') touched = Date.now(); }, { passive: true, capture: true });
const bring = id => {
  if (!id || id === app.front()) return; auto = true;
  // While the map follows the person it goes on following. So the card changes without moving the map.
  try { if (document.body.classList.contains('led')) { solo = id; app.panel(); solo = null; app.panel(); } else app.front(id); } finally { solo = null; auto = false; }
};
export const closest = () => { held = null; bring(first); };
const resting = () => app.now() === 'read' && !M.sel && !document.body.classList.contains('paged') && !document.querySelector('.ask,.frm9') && Date.now() - touched > 2500 && !document.activeElement?.closest?.('.find');
often(() => {
  if (!R.month || !M.me || !resting()) return; const list = document.querySelector('#pan .prs,#strip .prs'); if (list && list.scrollTop > 60) return;
  if (near.moved()) app.panel(); if (held && steps(held) > 25) held = null; if (!held) bring(first);
});
const hint = h('.note.nt9', {}, icon('pin', 20), h('span', {}, 'Turn on your location. Then the closest house comes first.'));
// The button on a card goes straight to the meter. On a phone the camera opens with the same tap.
export const goStraight = u => { const y = straight?.id === u.id ? straight : null; straight = null; return y; };
const of = u => (R.by.get(u.id) ?? []).filter(m => m.mine), ic = m => m.k === 'water' ? 'drop' : 'bolt', kind = m => m.k === 'water' ? 'Water' : 'Electricity', count = n => `${n} ${n === 1 ? 'meter' : 'meters'}`, open9 = m => ['todo', 'access'].includes(stateOf(m));
const month = m => monthName(m).slice(0, 3), about = m => { const s = stateOf(m); return s === 'done' ? `${num(said(m).v)} ${meterUnit(m)}${usedOf(m) != null ? `, used ${num(usedOf(m))}` : ''}` : s === 'confirm' ? 'The photo is saved' : s === 'access' ? whyOf(m.vis) : m.lv != null ? `Last ${num(m.lv)}${m.lm ? ` in ${month(m.lm)}` : ''}` : 'No reading yet'; };
const meter = m => h('.mt1.' + ic(m), {}, icon(ic(m), 20), h('div', {}, h('b', { dir: 'auto' }, meterName(m)), h('small', { dir: 'auto' }, m.w ? 'Waiting to be sent' : about(m))));
const readIt = u => { straight = { id: u.id, pic: touch() ? camera() : null }; app.open(u); }, noWay = u => { straight = { id: u.id, access: true }; app.open(u); }, confirm9 = L => confirmPage(toConfirm(L), async () => { await app.mode('read'); });
const nothing = h('.nol9', {}, h('p', {}, app.can('meter-reading.mylist') ? 'You have no list yet. Scan your list, or choose your houses on the map.' : 'You have no list yet. Choose your houses on the map.'), h('button.btn', { type: 'button', onclick: () => ownPage() }, icon('list'), 'Get my list'));
// Someone chose to read only one of their lists on the map.
export const onlyThis = () => R.view === 'all' || !R.mine ? '' : `Only ${R.view === 'mine' ? 'my own list' : `the list ${R.view.startsWith('f:') ? `from ${R.mine.name}` : R.mine.name}`}. Show all`, showAll = () => { pickList('all'); app.panel(); };
export function walkPanel(pen) {
  if (!R.month) return { title: 'Reading', sub: 'Loading the meters', ids: [], empty: 'Loading the meters' };
  const U = [...R.by.keys()].map(id => find(id)).filter(u => u && of(u).length), { all, done } = tally(), W = waiting().length, wide = app.wide(), none = !U.length && !R.given && !R.own, every = U.flatMap(of), N = { all: every.length }; for (const [k] of STATES) N[k] = every.filter(m => stateOf(m) === k).length;
  const part = wide && onlyThis() && h('button.note.nt9', { type: 'button', onclick: showAll }, icon('list', 20), h('span', { dir: 'auto' }, onlyThis()));
  const L = near.sort(U.filter(u => has(of(u), tab) && (!words || [u.en, u.dv, u.n, ...(u.b ?? []).flatMap(b => [b.en, b.dv]), ...of(u).flatMap(m => [m.no, m.sub, m.ln])].some(t => norm(t).includes(words)))), R.last); first = L[0]?.id ?? null;
  if (!W) note = null; else if (!note || noted !== W) { noted = W; note = h('button.note.warn.nt9', { type: 'button', onclick: () => waitPage() }, icon('off', 20), h('span', {}, `${W} waiting to send`), icon('arrow', 18)); }
  return {
    title: `${R.test ? 'Test, ' : ''}${none ? 'Reading' : 'My list'}, ${monthName(R.month)}`, sub: all ? `${num(done)} of ${num(all)} meters done` : none ? 'You have no list yet' : 'No meters yet', short: none ? 'no list yet' : `${num(done)} of ${num(all)}`, bar: none ? null : all ? done / all : 0, tool: { icon: 'list', name: 'The list, with photos', go: () => listPage({ whose: R.view, walk: true }) },
    colors: none ? null : colours(N, tab, pick9), top: none ? [note] : [note, part, !wide && !M.me && hint, wide && find9, pen], ids: solo ? [solo] : L.map(u => u.id),
    front: u => { if (!auto && M.me) held = { x: M.me.x, y: M.me.y, id: u.id }; },
    row(u) { const M9 = of(u), S = M9.filter(m => has([m], tab)), m = S[0] ?? M9[0], s = tab === 'all' ? together9(M9) : tab, far = near.away(u); return { icon: ic(m), tone: ic(m), text: [S.length > 1 ? count(S.length) : s === 'access' ? whyOf((S.find(x => x.vis) ?? m).vis ?? {}) : s === 'done' && usedOf(m) != null ? `Used ${num(usedOf(m))} ${meterUnit(m)}` : kind(m), s !== 'done' && far].filter(Boolean).join(', '), end: s === 'done' && S.length === 1 ? tag(num(said(m).v), 'ok') : tag(stateName[s], stateTone[s]) }; },
    card(u) { const M9 = of(u), left = M9.filter(open9), wait = M9.filter(m => stateOf(m) === 'confirm'), S = left.length ? left : wait.length ? wait : M9, far = near.away(u), next = L[L.indexOf(u) + 1];
      return [h('.wlh', {}, h('div', {}, h('h2', { dir: 'auto' }, title(u)), h('small', {}, [left.length ? L[0] === u ? M.me ? 'Closest house' : 'Next house' : '' : wait.length ? 'Only the number is missing' : 'This house is done', far].filter(Boolean).join(', ') || count(left.length))),
          !u.loose && h('button.rb.grey', { type: 'button', 'aria-label': 'Show direction', onclick: () => app.way(u) }, icon('nav', 21)), next && h('button.rb.grey', { type: 'button', 'aria-label': 'Next house', onclick: () => app.front(next.id) }, icon('next', 22))),
        h('.mtl', {}, S.slice(0, 2).map(meter)), S.length > 2 && h('p.hn', {}, `And ${count(S.length - 2)} more`),
        left.length > 0 ? h('.act', {}, left.some(m => !m.vis) && h('button.btn.soft.nac', { type: 'button', onclick: () => noWay(u) }, 'No access'), btn('Take the photo', 'cam', () => readIt(u))) : wait.length > 0 && btn('Confirm the number', 'check', () => confirm9(wait))]; },
    empty: words ? 'Nothing found' : none ? nothing : !all ? 'The meters of your list are no longer there.' : { all: 'This list is empty', todo: N.confirm ? `Everything has a photo. ${num(N.confirm)} to confirm.` : 'Your list is done', confirm: 'Nothing to confirm', access: 'No house without access', done: 'Nothing is read yet' }[tab]
  };
}
