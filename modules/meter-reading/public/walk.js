// Read as a walk: the list beside the map on a computer, the cards to swipe on a phone. And what is near.
import { h, icon, btn, tag, seg, M, pad, toMap, find, title, norm, num, monthName, metres, app } from '../../kit.js';
import { R, isDone, said, usedOf, listOn, tally, meterName, meterUnit, waiting, waitPage, listPage } from './read.js';

/* ---------- what is near ---------- */
// The order stays as it is while someone looks around. It starts again after a reading, and when the place of the phone is found.
const middle = () => { const [x, y] = toMap((pad.l + innerWidth - pad.r) / 2, (pad.t + innerHeight - pad.b) / 2); return { x, y }; };
export function nearer() {
  let from = null, last;
  const start = mark => { if (from && last === mark && (from.me || !M.me)) return from; last = mark; const u = !M.me && mark && find(mark); from = M.me ? { x: M.me.x, y: M.me.y, me: true } : u ? { x: u.cx, y: u.cy } : middle(); return from; };
  const far = u => Math.hypot(u.cx - from.x, u.cy - from.y);
  return { sort: (U, mark = null) => { start(mark); return U.map(u => [u.loose ? Infinity : far(u), u]).sort((a, b) => a[0] - b[0] || title(a[1]).localeCompare(title(b[1]))).map(x => x[1]); }, away: u => { if (u.loose) return 'not on the map yet'; const k = app.unit(); return from && k && (from.me || last) && far(u) > 0 ? `${metres(far(u) * k)} away` : ''; }, forget: () => { from = null; last = undefined; } };
}
// A search box that is made once, so typing goes on while the list changes.
export const finder = (say, on) => { const i = h('input', { type: 'search', placeholder: say, 'aria-label': say, dir: 'auto', oninput: () => on(norm(i.value)) }); const e = h('.find', {}, icon('search', 18), i); e.empty = () => { i.value = ''; on(''); }; return e; };
// The same tabs are given back while nothing on them changed.
export const tabs = pick => { let was = '', e; return (opts, now) => { const k = JSON.stringify([opts, now]); if (k !== was) { was = k; e = seg(opts, now, pick); } return e; }; };

/* ---------- Read ---------- */
let tab = 'todo', words = '', straight = null, note = null, noted = 0; const near = nearer(), find9 = finder('Search this list', k => { words = k; app.panel(); }), tabs9 = tabs(k => { tab = k; app.panel(); });
export const startWalk = () => { tab = 'todo'; words = ''; near.forget(); find9.empty(); };
// "Read" on a card goes straight to the meter.
export const goStraight = u => { const y = straight === u.id; straight = null; return y; };
const of = u => (R.by.get(u.id) ?? []).filter(m => !listOn() || m.mine), ic = m => m.k === 'water' ? 'drop' : 'bolt', kind = m => m.k === 'water' ? 'Water' : 'Electricity', count = n => `${n} ${n === 1 ? 'meter' : 'meters'}`;
const month = m => monthName(m).slice(0, 3), meter = m => h('.wlk', {}, h('i.' + ic(m), {}, icon(ic(m), 19)), h('div', {}, h('b', { dir: 'auto' }, meterName(m)), h('small', {}, isDone(m) ? `${num(said(m).v)} ${meterUnit(m)}${usedOf(m) != null ? `, used ${num(usedOf(m))}` : ''}` : m.lv != null ? `Last ${num(m.lv)}${m.lm ? ` in ${month(m.lm)}` : ''}` : 'No reading yet')), isDone(m) ? tag(m.w ? 'Waiting' : 'Done', 'ok') : tag('To read'));
export function walkPanel() {
  if (!R.month) return { title: 'Read', sub: 'Loading the meters', ids: [], empty: 'Loading the meters' };
  const U = [...R.by.keys()].map(id => find(id)).filter(u => u && of(u).length), T = U.filter(u => of(u).some(m => !isDone(m))), F = U.filter(u => !of(u).some(m => !isDone(m))), { all, done } = tally(), W = waiting().length, wide = app.wide();
  const L = near.sort((tab === 'todo' ? T : F).filter(u => !words || [u.en, u.dv, u.n, ...(u.b ?? []).flatMap(b => [b.en, b.dv]), ...of(u).flatMap(m => [m.no, m.sub])].some(t => norm(t).includes(words))), R.last);
  if (!W) note = null; else if (!note || noted !== W) { noted = W; note = h('button.note.warn.nt9', { type: 'button', onclick: () => waitPage() }, icon('off', 20), h('span', {}, `${W} waiting to send`), icon('arrow', 18)); }
  return {
    title: wide ? `${listOn() ? 'My list' : 'Read'}, ${monthName(R.month)}` : listOn() ? `My list, ${monthName(R.month)}` : monthName(R.month), sub: all ? `${num(done)} of ${num(all)} meters read` : 'No meters yet', short: `${num(done)} of ${num(all)}${W ? `, ${W} to send` : ''}`, bar: all ? done / all : 0, tool: { icon: 'list', name: 'My lists and all houses', go: () => listPage() },
    top: [note, wide && find9, tabs9([['todo', `To read, ${num(T.length)}`], ['done', `Done, ${num(F.length)}`]], tab)], ids: L.map(u => u.id),
    row(u) { const M9 = of(u), left = M9.filter(m => !isDone(m)), m = left[0] ?? M9[0], part = left.length > 0 && left.length < M9.length, far = near.away(u); return { icon: ic(m), tone: ic(m), text: [part ? `${[...new Set(left.map(kind))].join(', ')} left` : left.length || M9.length > 1 ? count(M9.length) : usedOf(m) != null ? `Used ${num(usedOf(m))} ${meterUnit(m)}` : kind(m), left.length > 0 && far].filter(Boolean).join(', '), end: left.length ? tag(part ? `${left.length} left` : 'To read', part ? 'wn' : 'td') : tag(M9.length === 1 ? num(said(m).v) : 'Done', 'ok') }; },
    card(u) { const M9 = of(u), left = M9.filter(m => !isDone(m)), S = (left.length ? left : M9), far = near.away(u); return [h('.wlh', {}, app.bubble(u, 42, 21), h('div', {}, h('b', { dir: 'auto' }, title(u)), h('small', {}, [L[0] === u && left.length > 0 ? 'Next house' : left.length ? '' : 'This house is done', far].filter(Boolean).join(', ') || count(left.length)))), S.slice(0, 2).map(meter), S.length > 2 && h('p.hn', {}, `And ${count(S.length - 2)} more`), left.length > 0 && btn('Read', 'cam', () => { straight = u.id; app.open(u); })]; },
    empty: words ? 'Nothing found' : tab === 'done' ? 'Nothing is read yet' : all ? listOn() ? 'Your list is done' : 'All meters are read this month' : 'No meters yet. Someone adds them in Meters.'
  };
}
