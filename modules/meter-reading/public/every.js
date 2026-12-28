// Everyone: all readers, how far they are, and every house with its status. Only the manager, and people with the right for it, get this from the server.
import { h, tag, find, title, norm, num, monthName, redraw, app } from '../../kit.js';
import { R, STATES, stateOf, stateName, stateTone, together9, isDone, needsCheck, whyOf, said } from './read.js';
import { filters, finder } from './parts.js';
import { has } from './list.js';
import { face } from './scan.js';
let who = null, tab = 'all', words = '', row9 = null, was = ''; const again = () => { redraw(); app.panel(); app.chips(); }, flt9 = filters(k => { tab = k; again(); }), find9 = finder('House or meter number', k => { words = k; app.panel(); });
export const enterEvery = () => { who = null; tab = 'all'; words = ''; find9.empty(); };
export const checking = () => tab === 'check';
let ids = new Map(), key = null; const of = id => { if (key !== R.people) { key = R.people; ids = new Map(R.people.map(p => [p.id, new Set(p.ids)])); } const L = R.by.get(id) ?? [], S = who && ids.get(who); return S ? L.filter(m => S.has(m.id)) : L; };
// The colour of a house: its status, for the reader and the filter that are chosen.
export const mineNow = id => { const L = of(id); if (!L.length) return null; if (tab === 'check') return needsCheck(id) ? 'check' : null; return tab === 'all' ? together9(L) : has(L, tab) ? tab : null; };
const people = () => {
  const n = L => [L.filter(isDone).length, L.length, L.filter(m => stateOf(m) === 'confirm').length], by = new Map(R.meters.map(m => [m.id, m])), P = [{ id: null, name: 'All readers', c: n(R.meters) }, ...R.people.map(p => ({ ...p, c: n(p.ids.map(i => by.get(i)).filter(Boolean)) }))], k = JSON.stringify([who, P.map(p => [p.id, p.c])]); if (k === was) return row9; was = k;
  return row9 = h('.ppl9', { role: 'group', 'aria-label': 'Readers' }, P.map((p, i) => h('button' + (p.id === who ? '.on' : ''), { type: 'button', 'aria-pressed': String(p.id === who), onclick: () => { who = p.id; again(); } }, i ? face(p.name, i - 1) : h('i.fac', { style: 'background:#435d70' }, 'All'), h('div', {}, h('b', {}, p.name), h('small', {}, `${num(p.c[0])} of ${num(p.c[1])}${p.c[2] ? `, ${num(p.c[2])} to confirm` : ''}`), h('.bars', {}, h('i', { style: `width:${p.c[1] ? p.c[0] / p.c[1] * 100 : 0}%` }))))));
};
export function everyPanel(month) {
  if (!R.month) return { title: 'Everyone', sub: 'Loading the meters', ids: [], empty: 'Loading the meters' };
  const U = [...R.by.keys()].map(id => find(id)).filter(u => u && of(u.id).length), all = U.flatMap(u => of(u.id)), done = all.filter(isDone).length, C = U.filter(u => needsCheck(u.id)), N = { all: U.length, check: C.length }; for (const [k] of STATES) N[k] = U.filter(u => has(of(u.id), k)).length;
  if (tab === 'check' && !C.length) tab = 'all';
  const L = (tab === 'check' ? C : U.filter(u => has(of(u.id), tab))).filter(u => !words || [u.en, u.dv, u.n, ...of(u.id).flatMap(m => [m.no, m.sub, m.ln])].some(t => norm(t).includes(words))).sort((a, b) => title(a).localeCompare(title(b), 'en', { numeric: true })), name = who && R.people.find(p => p.id === who)?.name;
  return {
    title: `${R.test ? 'Test, ' : ''}${name ?? 'Everyone'}, ${monthName(R.month)}`, sub: `${num(done)} of ${num(all.length)} meters done`, short: `${name ? `${name}, ` : ''}${num(done)} of ${num(all.length)}${C.length && !name ? `, ${num(C.length)} to check` : ''}`, bar: all.length ? done / all.length : 0, tool: month && { icon: 'file', name: 'Months and Excel', go: () => month() },
    top: [people(), flt9(N, tab, C.length ? [['check', 'To check']] : []), app.wide() && find9], ids: L.map(u => u.id),
    row(u) { const M9 = of(u.id), s = tab === 'check' ? 'check' : tab === 'all' ? together9(M9) : tab, m = M9.find(x => stateOf(x) === s) ?? M9[0], w = isDone(m) ? m.rb : m.vis?.by ?? R.people.find(p => p.ids.includes(m.id))?.name; return { icon: m.k === 'water' ? 'drop' : 'bolt', tone: m.k === 'water' ? 'drop' : 'bolt', text: [s === 'access' ? whyOf(m.vis) : M9.length > 1 ? `${M9.length} meters` : isDone(m) ? num(said(m).v) : null, w].filter(Boolean).join(', ') || 'On nobody\'s list', end: s === 'check' ? tag('To check', 'na9') : tag(stateName[s], stateTone[s]) }; },
    empty: words ? 'Nothing found' : all.length ? 'Nothing here' : 'No meters yet'
  };
}
