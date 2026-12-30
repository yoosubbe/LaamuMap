// The meters of a house: adding and changing them.
import { $, h, put, icon, api, toast, form, input, sw, seg, select, item, card, btn, page, closePage, clean, mayLeave, ask, safe, shrink, title, redraw, num, norm, find, M, app } from '../../kit.js';
import { rowText, rowEnd } from './history.js';
import { R, loadMonth, shopOf, helper, lookAt, touch } from './read.js';
import { nearer, finder, tabs, EDIT, DELETE } from './parts.js';
import { pickers } from './gallery.js';
export const kindName = m => { const k = m.kind === 'water' ? 'Water' : 'Electricity'; return !m.label || m.label.toLowerCase() === k.toLowerCase() ? k : m.kind === 'water' ? `${k}, ${m.label}` : m.label; };
// With the business in front, where the meters of a house are mixed.
export const named = (m, u) => [shopOf(m, u), kindName(m)].filter(Boolean).join(', ');
const can = (r, at) => app.can(r, at);
// Which houses have meters, for the colours in Meters.
export let metered = {}; let all = null, words = '', tab = 'yes', last = null, preset = null, trip = null;
const near = nearer(), byMeter = new Map(), find9 = finder('House, meter number or Sub', k => { words = k; app.panel(); }), tabs9 = tabs(k => { tab = k; app.panel(); });
export const loadMetered = async () => { [metered, all] = await Promise.all([api('GET', 'metered'), api('GET', 'meters')]); byMeter.clear(); for (const m of all) if (m.a) { const L = byMeter.get(m.a); if (L) L.push(m); else byMeter.set(m.a, [m]); } redraw(); };
export const enterMeters = () => { tab = app.wide() ? 'yes' : 'no'; last = null; near.forget(); find9.empty(); return loadMetered(); };
export const forgetMeters = () => { metered = {}; all = null; byMeter.clear(); words = ''; trip = preset = null; };

/* ---------- Meters: the list beside the map, and the cards on a phone ---------- */
const many = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`, empty = () => M.units.filter(u => u.h && !u.loose && !metered[u.id] && can('addmeters', u));
// One tap on a card: the house opens with the form for this kind of meter.
const addTo = (u, kind) => { preset = { id: u.id, kind }; app.open(u); };
const addAny = h('button.btn.ad9', { type: 'button', onclick: () => { const u = M.sel && find(M.sel); if (u && !u.biz) return addTo(u, null); app.pickOne('Tap the house of the new meter', u => u.loose ? 'This house has no place on the map yet' : '', u => addTo(u, null), () => app.base()); } }, icon('plus'), 'Add a meter');
export function metersPanel() {
  if (!all) return { title: 'Meters', sub: 'Loading the meters', ids: [], empty: 'Loading the meters' }; const wide = app.wide(), H = [...byMeter.keys()].map(id => find(id)).filter(Boolean), E = empty(), line = m => h('.wlk', {}, h('i.' + ic(m), {}, icon(ic(m), 19)), h('div', {}, h('b', { dir: 'auto' }, named(m)), h('small', {}, `No. ${m.number}`)));
  const hit = u => !words || [u.en, u.dv, u.n, ...(u.b ?? []).flatMap(b => [b.en, b.dv]), ...(byMeter.get(u.id) ?? []).flatMap(m => [m.number, m.sub, m.ln])].some(t => norm(t).includes(words)), V = (tab === 'yes' ? H : E).filter(hit), name = u => u.en || u.dv || u.n, byName = V => V.sort((a, b) => title(a).localeCompare(title(b), 'en', { numeric: true }));
  // By name on a computer, with the houses that have no name yet at the end. On a phone the nearest comes first.
  const L = wide ? [...byName(V.filter(name)), ...near.sort(V.filter(u => !name(u)), last)] : near.sort(V, last);
  return {
    title: 'Meters', sub: `${many(all.filter(m => m.a).length, 'meter')} in ${many(H.length, 'house')}`, top: [wide && !app.offline() && addAny, find9, tabs9([['yes', `With meters, ${num(H.length)}`], ['no', `No meter, ${num(E.length)}`]], tab)], ids: L.map(u => u.id),
    row(u) { const N = byMeter.get(u.id) ?? [], one = N.length === 1 && N[0]; return { icon: one ? ic(one) : 'home', tone: one ? ic(one) : 'gi', text: [one ? `${named(one, u)}, No. ${one.number}` : N.length ? `${many(N.length, 'meter')}` : near.away(u) || 'No meter yet', u.loose && 'not on the map yet'].filter(Boolean).join(', '), end: icon('next', 17) }; },
    card(u) { const N = byMeter.get(u.id) ?? [], add = (k, i, t) => btn(t, i, () => addTo(u, k), '.soft'); return [h('.wlh', {}, app.bubble(u, 42, 21), h('div', {}, h('b', { dir: 'auto' }, title(u)), h('small', {}, [N.length ? many(N.length, 'meter') : 'No meter yet', near.away(u)].filter(Boolean).join(', ')))), N.slice(0, 2).map(line), N.length > 2 && h('p.hn', {}, `And ${many(N.length - 2, 'meter')} more`), h('p.hn.adl', {}, 'Add a meter'), h('.act', {}, add('electricity', 'bolt', 'Electricity'), add('water', 'drop', 'Water'))]; },
    empty: words ? 'Nothing found' : tab === 'yes' ? 'No meters yet' : 'Every house has a meter'
  };
}

/* ---------- one meter, in its own form ---------- */
export const tel = t => String(t ?? '').replace(/^(\d{3})(\d{4})$/, '$1 $2');
const kindOf = m => m.kind === 'water' ? 'Water' : 'Electricity', ic = m => m.kind === 'water' ? 'drop' : 'bolt';
// A keypad with only figures, while every number of this kind has only figures.
export const figures = (k, A = all) => { const L = (A ?? []).filter(m => m.kind === k); return L.length > 9 && L.every(m => /^\d+$/.test(m.number)); };
// On a phone a photo can fill in the number of a new meter. The photo itself is not kept.
export function numberPhoto(number) {
  const inp = number.querySelector('input'), help = helper(inp, 'meter number'), shot = h('.ph.add9'), way = pickers(async p => { try { const s = await shrink(p); draw9(s); help.look(() => lookAt(null, s)); } catch (e) { toast(e.message); } }), draw9 = src => put(shot, src ? h('button.take', { type: 'button', 'aria-label': 'Choose another photo', onclick: () => draw9() }, h('img', { src, alt: 'Photo of the meter' })) : way.choice('Photo of the number')); draw9();
  return { file: way.files, shot, box: help.box };
}
// L: the meters the house has now. m: the one to change, or nothing for a new one. want: the kind that was chosen already.
// more: the name of a second button for a new meter. done(true) comes after that one.
function meterForm(u, L, m, { back, done, first = '', shop = null, want = null, more: next = 'Save, then add another' }) {
  let kind = m ? (m.kind === 'water' ? 'water' : 'electricity') : want ?? 'electricity'; const see = can('contacts', u), others = L.filter(x => x.id !== m?.id), paid = others.some(x => x.fee), had = [...new Set(others.map(x => x.phone).filter(Boolean))].filter(t => t !== m?.phone).slice(0, 2);
  const kinds = seg([['electricity', 'Electricity', 'bolt'], ['water', 'Water', 'drop']], kind, k => { kind = k; [...kinds.children].forEach((b, i) => { const on = (i ? 'water' : 'electricity') === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); }); look(); kinds.dispatchEvent(new Event('input', { bubbles: true })); });
  const fee = sw('Monthly fee on this meter', 'Counted once for a house', m ? !!m.fee : !paid, null, { name: 'mf' }), number = input('Meter number', 'mn', m?.number, { required: true, maxLength: 40, autocapitalize: 'characters' }), look = () => { fee.hidden = kind === 'water'; number.querySelector('input').inputMode = figures(kind) ? 'numeric' : 'text'; }, phone = see && input('Contact number', 'mp', tel(m ? m.phone : first), { type: 'tel', inputMode: 'tel', maxLength: 20 });
  // Only a house with businesses asks whom the meter is for.
  const B = u.b ?? [], whom = B.length > 0 && select('This meter is for', 'mb', [['', B.some(b => b.w) ? 'The house itself' : 'The house'], ...B.map(b => [String(b.id), b.en || b.dv])], String(m ? m.business ?? '' : shop?.id ?? ''));
  const had9 = see && had.map(t => { const b = h('button.link.mfl', { type: 'button', onclick: () => { const i = phone.querySelector('input'); i.value = tel(t); i.dispatchEvent(new Event('input', { bubbles: true })); b.remove(); } }, `Use ${tel(t)}, from another meter here`); return b; });
  const { file, shot, box: help9 } = numberPhoto(number), cam = !m && touch();
  // The rest stays out of the way for a new meter.
  const rest = h('.mrr', { hidden: !m }, !m && phone, !m && had9, h('.two', {}, input('Sub', 'ms', m?.sub, { inputMode: 'numeric', maxLength: 20 }), input('Name, such as First floor', 'ml', m && m.label !== kindOf(m) ? m.label : '', { maxLength: 80 })), fee, see && h('p.hn', {}, 'Only people who may see contact numbers can see it.')), open = !m && h('button.link.mfl', { type: 'button', 'aria-expanded': 'false', onclick: () => { rest.hidden = false; open.remove(); } }, see ? 'More: contact number, Sub, name' : 'More: Sub, name, monthly fee');
  let again = false; const f = form('Save', async f => {
    const more = again; again = false; const V = { kind, number: f.get('mn'), sub: f.get('ms'), label: f.get('ml'), fee: kind !== 'water' && !!f.get('mf'), ...(see && { phone: f.get('mp') }), ...(whom && { business: Number(f.get('mb')) || null }) };
    if (m) await api('PUT', 'meters/' + m.id, V); else await api('POST', `address/${u.id}/meters`, { meters: [V] }); clean(); toast(m ? 'Saved' : 'Meter added'); await done(more);
  }, cam && [file, shot], !want && kinds, m && see ? h('.two', {}, number, phone) : number, help9, m && had9, whom, open, rest);
  look(); f.classList.add('mf1'); const ok = f.lastChild; ok.prepend(icon('check')); if (!m && next) { const two = h('.act', {}); ok.replaceWith(two); const more9 = h('button.btn' + (next === 'Save, next house' ? '' : '.soft'), { type: 'submit', onclick: () => { again = true; } }, next); if (next === 'Save, next house') { two.className = 'nxt9'; ok.classList.add('soft'); two.append(more9, ok); } else two.append(ok, more9); } f.addEventListener('invalid', () => { again = false; }, true);
  app.sheet([h('.hd', {}, want ? h('i.bub.' + ic({ kind }), { style: 'width:46px;height:46px' }, icon(ic({ kind }), 23)) : app.bubble(u, 46, 23), h('div', {}, h('h2', {}, m ? 'Change the meter' : want ? `${want === 'water' ? 'Water' : 'Electricity'} meter` : 'Add a meter'), h('p.sub', { dir: 'auto' }, u.en || u.dv || u.n ? `For ${title(u)}` : 'For the dark house on the map')), h('button.rb.grey', { type: 'button', 'aria-label': 'Back to the house', onclick: async () => { if (await mayLeave()) { clean(); back(); } } }, icon('x', 19))), f,
    m && can(DELETE, u) && h('button.link.red', { type: 'button', onclick: safe(async () => { if (!await ask('Remove this meter?', `${kindName(m)}, ${m.number}. Its old readings stay saved.`, 'Remove', 'Keep it', true)) return; await api('PUT', 'meters/' + m.id, { remove: true }); clean(); toast('Removed'); await done(false); }) }, 'Remove this meter')]); clean(); if (!m && app.wide()) f.querySelector('[name=mn]').focus();
}
// The number a house had before its first meter.
const oldTel = (a, L) => L.length ? '' : (a.details ?? []).find(d => /^contact number$/i.test(d.label))?.value ?? '';
export async function meterCard(u) {
  const a = await api('GET', 'address/' + u.id); if (app.now() !== 'meters' || M.sel !== u.id) return; const L = a.meters ?? [], again = safe(() => meterCard(u)), home = trip === u.id, set = preset?.id === u.id ? preset : null; trip = preset = null; if (app.front() !== u.id) app.front(u.id);
  if (home) return meterForm(u, L, null, { first: oldTel(a, L), more: '', back: () => backToRead(u), done: async () => { await onMyList(u, L).catch(() => {}); return backToRead(u); } });
  const go = (m, want) => meterForm(u, L, m, { first: oldTel(a, L), want, more: 'Save, next house', back: again, done: async more => { last = u.id; await loadMetered(); app.panel(); if (!more) return meterCard(u); const n = near.sort(empty(), u.id)[0]; if (!n) { toast('Every house has a meter'); return meterCard(u); } preset = { id: n.id, kind: want }; clean(); app.open(n, false); } });
  if (set) return go(null, set.kind);
  app.sheet([app.head(u, h('p.sub', {}, L.length ? many(L.length, 'meter') : 'No meters yet')), L.length > 0 && card(L.map(m => item(ic(m), named(m, u), [m.number, tel(m.phone)].filter(Boolean).join(', '), can(EDIT, u) && icon('pen', 18), can(EDIT, u) ? () => go(m) : null, ic(m)))), !can('addmeters', u) ? h('p.hn.adl', {}, 'You cannot add meters on this island.') : [h('p.hn.adl', {}, 'Add a meter'), h('.act', {}, btn('Electricity', 'bolt', () => go(null, 'electricity'), '.soft'), btn('Water', 'drop', () => go(null, 'water'), '.soft'))]]);
}
// The new meter goes on the own list of who found it, so they can read it right away.
const onMyList = async (u, L) => { const had = new Set(L.map(m => Number(m.id))), a = await api('GET', 'address/' + u.id), N = (a.meters ?? []).map(m => Number(m.id)).filter(i => !had.has(i)), now = new Set(R.meters.map(m => m.id)); if (N.length && R.month) await api('PUT', 'lists/own', { month: R.month, meters: [...(R.own?.ids ?? []).filter(i => now.has(i)), ...N] }); };
// A meter that is missing on the way: to its form in Meters, and then back to Read.
const backToRead = async u => { clean(); await app.mode('read'); app.open(find(u.id)); };
export const missing = safe(async u => { await app.mode('meters'); trip = u.id; app.open(find(u.id)); });

/* ---------- the lines in the window of a house, or of one business in it ---------- */
// After a change the house is opened again, so its lines are right.
const showAgain = (u, b) => app.open(b && find('b' + b.id) || u, false, !b);
const reopen = async (id, b) => { await app.reload(); if (app.now() === 'meters') await loadMetered(); else if (can('read') || can('check')) loadMonth().catch(() => {}); const u = find(id); if (u) showAgain(u, b); };
const addHere = safe(async (u, shop) => {
  const a = await api('GET', 'address/' + u.id), go = L => meterForm(u, L, null, { first: oldTel(a, L), shop, back: () => showAgain(u, shop), done: async more => { if (!more) return reopen(u.id, shop); go((await api('GET', 'address/' + u.id)).meters ?? []); } }); go(a.meters ?? []);
});
// A business can have none, one or several of the meters in its house.
const shopPage = safe(async (u, b) => {
  const L = (await api('GET', 'address/' + u.id)).meters ?? []; if (!L.length && can('addmeters', u)) return addHere(u, b); const name = b.en || b.dv, end = async () => { clean(); await closePage(true); };
  const f = form('Save', async f => { await api('PUT', 'meters/business/' + b.id, { ids: f.getAll('m').map(Number) }); await end(); toast('Saved'); await reopen(u.id, b); }, h('.card', {}, L.map(m => { const other = m.business !== Number(b.id) && shopOf(m, u); return h('label.mpk', {}, h('i.' + ic(m), {}, icon(ic(m), 19)), h('div', {}, h('b', { dir: 'auto' }, kindName(m)), h('small', { dir: 'auto' }, [m.number, other && `now for ${other}`].filter(Boolean).join(', '))), h('input', { type: 'checkbox', name: 'm', value: m.id, checked: m.business === Number(b.id) })); }))); f.lastChild.prepend(icon('check'));
  page('Meters of the business', { back: async () => { if (await mayLeave()) await end(); }, sub: `${name} in ${title(u)}` }, h('h3', {}, 'Meters in this house'), f, can('addmeters', u) && btn('Add a new meter', 'plus', async () => { if (await mayLeave()) { await end(); addHere(u, b); } }, '.soft')); clean();
});
export function houseRows(u, a, b, history) {
  if (!a?.meters) return null; const S = new Set((u.b ?? []).map(b => Number(b.id))), L = a.meters.filter(m => b ? m.business === Number(b.id) : !S.has(m.business)), may = (can('addmeters', u) || b && can(EDIT, u)) && !app.offline(); if (!L.length && !may) return null;
  const line = m => { const k = kindOf(m), own = m.label && m.label.toLowerCase() !== k.toLowerCase(); return { icon: ic(m), tone: ic(m), name: own ? m.label : k, text: [own && k, rowText(m)].filter(Boolean).join(', '), ...(m.phone && { phone: m.phone }), end: rowEnd(m), go: () => history(m.id, () => showAgain(u, b)) }; };
  return { title: 'Meters', rows: L.map(line), ...(may && { add: { name: 'Add a meter', go: () => b && can(EDIT, u) ? shopPage(u, b) : addHere(u, b) } }) };
}
