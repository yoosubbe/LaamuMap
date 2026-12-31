// Asking a friend to read a part of my list, and answering such a request. Nothing here works without internet.
import { h, icon, api, toast, card, tag, btn, input, page, closePage, clean, mayLeave, ask, safe, find, title, num, monthName, app } from '../../kit.js';
import { R, isDone, loadMonth, listOf } from './read.js';
import { scene, dock, go, face } from './scan.js';
import { listPage } from './list.js';
const many = (n, a = 'meter', b = 'meters') => `${num(n)} ${n === 1 ? a : b}`, houses = L => new Set(L.map(m => m.a)).size, kind = m => m.k === 'water' ? 'Water' : 'Electricity';
const put9 = async (id, what) => { await api('PUT', `x/meter-reading/asks/${id}`, { do: what }); await loadMonth(); app.badges(); };
const open9 = () => R.meters.filter(m => R.plain.includes(m.id) && !isDone(m));

/* ---------- on top of My reading list ---------- */
export function askCards({ again, offline, own }) {
  const A = R.asks, wait = A.to.filter(a => a.state === 'waiting'), got = A.to.filter(a => a.state === 'accepted'), can9 = own && !offline && open9().length > 0;
  const line = (a, i, t, s, end, on) => h((on ? 'button' : '') + '.m14', on ? { type: 'button', onclick: on } : {}, face(a.name, i), h('div', {}, h('b', { dir: 'auto' }, t), h('small', {}, s)), end);
  const answer = (a, yes) => safe(async e => { const b = e.currentTarget; b.disabled = true; try { await put9(a.id, yes ? 'accept' : 'reject'); toast(yes ? `Accepted. It is on your list, from ${a.name}.` : 'Rejected'); } finally { b.disabled = false; } again(yes && listOf('f:' + a.name) ? { whose: 'f:' + a.name } : {}); });
  const takeBack = a => safe(async () => { if (!await ask('Take it back?', `${a.name} can then no longer accept it.`, 'Take it back', 'Leave it')) return; try { await put9(a.id, 'back'); toast('Taken back'); } catch (e) { await loadMonth(); toast(e.message); } again({}); });
  return [wait.map((a, i) => h('.card.rq14', {}, h('.m14', {}, face(a.name, i), h('div', {}, h('b', { dir: 'auto' }, `${a.name} asks you to read ${many(a.meters.length)}`), h('small', {}, `In ${many(houses(a.meters), 'house', 'houses')}. `, h('button.link', { type: 'button', onclick: () => whichPage(a, () => again({})) }, 'See which ones')))), a.words && h('.q14', { dir: 'auto' }, `“${a.words}”`), offline ? h('p.hn', {}, 'To answer, you need internet.') : h('.two', {}, btn('Reject', 'x', answer(a, false), '.soft'), btn('Accept', 'check', answer(a, true))))),
    got.length > 0 && h('.card.st14', {}, got.map((a, i) => line(a, i, `From ${a.name}`, `${num(a.done)} of ${num(a.n)} read`, tag('Accepted', 'ok'), listOf('f:' + a.name) && (() => again({ whose: 'f:' + a.name }))))),
    A.from.length > 0 ? h('.card.st14', {}, A.from.map((a, i) => line(a, i + got.length + 1, a.name, a.state === 'accepted' ? `${many(a.n)}, ${num(a.done)} read` : a.state === 'waiting' && !offline ? [`${many(a.n)}. `, h('button.link', { type: 'button', onclick: takeBack(a) }, 'Take it back')] : many(a.n), tag({ accepted: 'Accepted', rejected: 'Rejected', waiting: 'Waiting' }[a.state], { accepted: 'ok', rejected: 'rd9', waiting: 'bl9' }[a.state]))), can9 && btn('Ask a friend', 'people', () => askPage(), '.soft')) : can9 && btn('Ask a friend', 'people', () => askPage(), '.soft.af14')];
}
// Which houses, before someone says yes. No readings, only the meters.
function whichPage(a, back) {
  const by = new Map(); for (const m of a.meters) by.set(m.a, [...by.get(m.a) ?? [], m]); const U = [...by].map(([id, L]) => ({ u: find(id), L })).sort((x, y) => (x.u ? title(x.u) : 'zz').localeCompare(y.u ? title(y.u) : 'zz', 'en', { numeric: true }));
  page(`From ${a.name}`, { back, sub: `${many(a.meters.length)} in ${many(U.length, 'house', 'houses')}` }, h('.card.st14', {}, U.map(({ u, L }) => h('.m14', {}, h('div', {}, h('b', { dir: 'auto' }, u ? title(u) : 'A house'), h('small', {}, L.map(m => `${kind(m)}, ${m.no}`).join('. ')))))));
}

/* ---------- ask ---------- */
let people = null;
export const askPage = safe(async (S = {}) => {
  if (!S.go) { people = null; await loadMonth(); people = await api('GET', 'x/meter-reading/asks/people'); S = { what: 'all', to: null, ids: [], words: '', go: true }; }
  const by = new Map(R.meters.map(m => [m.id, m])), left = open9(), L = S.what === 'all' ? left : S.ids.map(i => by.get(i)).filter(m => m && !isDone(m)), again = x => { S.words = say.querySelector('input').value; askPage({ ...S, ...x }); }, back = async () => { if (await mayLeave()) { clean(); listPage(); } };
  if (!left.length) return scene('Ask a friend', { back: () => listPage(), sub: 'To read a part of my list' }, h('p.none', {}, 'Everything on your own list is read.'));
  // Only people who read on every island of the chosen meters.
  const isles = [...new Set(L.map(m => find(m.a)?.i).filter(i => i != null))], P = people.filter(p => isles.every(i => p.isles.includes(i))), who = P.find(p => p.id === S.to), had = who ? new Set(R.asks.from.filter(a => a.to === who.id && a.ids).flatMap(a => a.ids)) : new Set(), fresh = L.filter(m => !had.has(m.id));
  const opt = (on, lead, t, s, tap) => h('button.lin.opt9' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': String(on), onclick: tap }, lead, h('div', {}, h('b', { dir: 'auto' }, t), h('small', {}, s)), h('span.rad', {}, icon('check', 16))), say = input('A few words, if you like', 'words', S.words, { maxLength: 200, dir: 'auto', placeholder: 'Such as: I am away until Sunday' });
  const choose = () => { S.words = say.querySelector('input').value; clean(); const of = new Map(); for (const m of left) of.set(m.a, [...of.get(m.a) ?? [], m.id]); return app.choose({ title: 'Houses to ask for', back: () => askPage(S), ids: S.what === 'some' ? [...new Set(L.map(m => m.a))] : [], can: id => of.has(id), no: 'Nothing left to read here on your list', none: 'No house of your list in this block', count: H => many(H.reduce((n, i) => n + (of.get(i)?.length ?? 0), 0)), save: H => { const ids = H.flatMap(i => of.get(i) ?? []); return askPage({ ...S, what: ids.length ? 'some' : 'all', ids }); } }); };
  scene('Ask a friend', { back, sub: 'To read a part of my list' }, h('.lab9', {}, 'What?'), opt(S.what === 'all', h('i.gi', {}, icon('list', 21)), 'All that is not read yet', `${many(left.length)} in ${many(houses(left), 'house', 'houses')}`, () => again({ what: 'all' })), opt(S.what === 'some', h('i.gi', {}, icon('map', 21)), 'Choose houses', S.what === 'some' ? `${many(L.length)} in ${many(houses(L), 'house', 'houses')}. Tap to change` : 'On the map', choose),
    h('.lab9', {}, 'Who?'), P.length ? P.map((p, i) => opt(p.id === S.to, face(p.name, i), p.name, `Reads in ${p.isles.map(i => app.islandName(i)).join(', ')}`, () => again({ to: p.id }))) : h('p.none', {}, people.length ? 'Nobody else reads on all of these islands.' : 'Nobody else can read meters on your island yet.'), P.length > 0 && say, who && fresh.length < L.length && h('p.hn', {}, fresh.length ? `You already asked ${who.name} for ${many(L.length - fresh.length)} of these. The other ${num(fresh.length)} are asked now.` : `You already asked ${who.name} for all of these.`),
    who && fresh.length > 0 && dock(go(`Ask ${who.name}`, safe(async e => { const b = e.currentTarget; b.disabled = true; try { await api('POST', 'x/meter-reading/asks', { to: who.id, meters: fresh.map(m => m.id), words: say.querySelector('input').value }); } catch (x) { b.disabled = false; throw x; } clean(); await loadMonth(); toast(`${who.name} is asked`); listPage(); }), 'people')));
});
