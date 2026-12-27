// The meters of a house: adding and changing them.
import { $, h, put, icon, api, toast, form, input, sw, seg, select, item, card, btn, page, closePage, clean, mayLeave, ask, safe, title, redraw, num, monthName, norm, find, M, app } from '../../kit.js';
import { rowText, rowEnd } from './history.js';
import { loadMonth, thisMonth, shopOf } from './read.js';
export const kindName = m => { const k = m.kind === 'water' ? 'Water' : 'Electricity'; return !m.label || m.label.toLowerCase() === k.toLowerCase() ? k : m.kind === 'water' ? `${k}, ${m.label}` : m.label; };
// With the business in front, where the meters of a house are mixed.
export const named = (m, u) => [shopOf(m, u), kindName(m)].filter(Boolean).join(', ');
const can = r => app.can(r);
// Which houses have meters, for the colours in Meters.
export let metered = {}; let all = null, words = '', kind = 'all', shown = 100, at = 0;
export const loadMetered = async () => { [metered, all] = await Promise.all([api('GET', 'metered'), api('GET', 'meters')]); redraw(); };
export const enterMeters = () => { words = ''; kind = 'all'; shown = 100; at = 0; return loadMetered(); };
export const forgetMeters = () => { metered = {}; all = null; words = ''; };

/* ---------- the list of all meters, while no house is chosen ---------- */
const short = m => monthName(m).slice(0, 3) + (m.slice(0, 4) === thisMonth().slice(0, 4) ? '' : ` ${m.slice(0, 4)}`), many = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
export function meterList() {
  if (!all) return app.sheet([h('p.none', {}, 'Loading the meters...')], 'sum');
  const L = all.map(m => ({ m, u: find(m.a) })).filter(x => x.u).map(x => ({ ...x, t: title(x.u), k: [x.u.en, x.u.dv, shopOf(x.m, x.u), x.m.number, x.m.sub].map(norm) })).sort((a, b) => a.t.localeCompare(b.t, 'en', { numeric: true }) || (a.u.id < b.u.id ? -1 : a.u.id > b.u.id ? 1 : 0)), n = k => L.filter(x => x.m.kind === k).length, few = !app.wide() && !app.more(), box = h('');
  const line = ({ m, u, t }) => item(m.kind === 'water' ? 'drop' : 'bolt', t, `${named(m, u)}, No. ${m.number}${u.loose ? ', not on the map yet' : ''}`, h('.rt9', {}, h('b', {}, m.v != null ? num(m.v) : 'None'), h('small', {}, m.v != null ? short(m.month) : 'No reading')), () => { at = $('sheet').scrollTop; app.open(u, true); }, m.kind === 'water' ? 'drop' : 'bolt');
  // The card stays small on a phone after it was pulled down. A search still shows what it finds.
  const draw = () => { const k = norm(words), V = L.filter(x => (kind === 'all' || x.m.kind === kind) && (!k || x.k.some(t => t.includes(k)))), max = few && !k ? 2 : shown; put(box, V.length ? card(V.slice(0, max).map(line)) : h('p.none', {}, L.length ? 'Nothing found.' : 'No meters yet. Tap a house on the map to add one.'), V.length > max && !(few && !k) && btn(`Show more, ${num(V.length - max)} left`, 'plus', () => { shown += 200; draw(); }, '.soft')); };
  const tabs = seg([['all', `All, ${num(L.length)}`], ['electricity', `Electricity, ${num(n('electricity'))}`], ['water', `Water, ${num(n('water'))}`]], kind, k => { kind = k; shown = 100; [...tabs.children].forEach((b, i) => { const on = ['all', 'electricity', 'water'][i] === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); }); draw(); }); tabs.classList.add('mls');
  draw(); app.sheet([h('.hd', {}, h('div', {}, h('h2', {}, 'Meters'), h('p.sub', {}, `${many(L.length, 'meter')} in ${many(new Set(L.map(x => x.u.id)).size, 'house')}`))), L.length > 0 && [h('.find', {}, icon('search', 18), h('input', { type: 'search', value: words, placeholder: 'House, meter number or Sub', 'aria-label': 'House, meter number or Sub', dir: 'auto', oninput: e => { words = e.target.value; shown = 100; draw(); } })), !few && tabs], box], 'sum');
  $('sheet').scrollTop = at;
}

/* ---------- one meter, in its own form ---------- */
export const tel = t => String(t ?? '').replace(/^(\d{3})(\d{4})$/, '$1 $2');
const kindOf = m => m.kind === 'water' ? 'Water' : 'Electricity', ic = m => m.kind === 'water' ? 'drop' : 'bolt';
// L: the meters the house has now. m: the one to change, or nothing for a new one. done(again): again is true after "Save, then add another".
function meterForm(u, L, m, { back, done, first = '', shop = null }) {
  let kind = m?.kind === 'water' ? 'water' : 'electricity'; const see = can('details'), others = L.filter(x => x.id !== m?.id), paid = others.some(x => x.fee), had = [...new Set(others.map(x => x.phone).filter(Boolean))].filter(t => t !== m?.phone).slice(0, 2);
  const kinds = seg([['electricity', 'Electricity', 'bolt'], ['water', 'Water', 'drop']], kind, k => { kind = k; [...kinds.children].forEach((b, i) => { const on = (i ? 'water' : 'electricity') === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); }); look(); kinds.dispatchEvent(new Event('input', { bubbles: true })); });
  const fee = sw('Monthly fee on this meter', 'Counted once for a house', m ? !!m.fee : !paid, null, { name: 'mf' }), look = () => { fee.hidden = kind === 'water'; }, phone = see && input('Contact number', 'mp', tel(m ? m.phone : first), { type: 'tel', inputMode: 'tel', maxLength: 20 });
  // Only a house with businesses asks whom the meter is for.
  const B = u.b ?? [], whom = B.length > 0 && select('This meter is for', 'mb', [['', B.some(b => b.w) ? 'The house itself' : 'The house'], ...B.map(b => [String(b.id), b.en || b.dv])], String(m ? m.business ?? '' : shop?.id ?? ''));
  let again = false; const f = form('Save', async f => {
    const more = again; again = false; const V = { kind, number: f.get('mn'), sub: f.get('ms'), label: f.get('ml'), fee: kind !== 'water' && !!f.get('mf'), ...(see && { phone: f.get('mp') }), ...(whom && { business: Number(f.get('mb')) || null }) };
    if (m) await api('PUT', 'meters/' + m.id, V); else await api('POST', `address/${u.id}/meters`, { meters: [V] }); clean(); toast(m ? 'Saved' : 'Meter added'); await done(more);
  }, kinds, h('.two', {}, input('Meter number', 'mn', m?.number, { required: true, maxLength: 40 }), input('Sub', 'ms', m?.sub, { inputMode: 'numeric', maxLength: 20 })), input('Name, such as First floor', 'ml', m && m.label !== kindOf(m) ? m.label : '', { maxLength: 80 }),
  whom, phone, see && had.map(t => { const b = h('button.link.mfl', { type: 'button', onclick: () => { const i = phone.querySelector('input'); i.value = tel(t); i.dispatchEvent(new Event('input', { bubbles: true })); b.remove(); } }, `Use ${tel(t)}, from another meter here`); return b; }), see && h('p.hn', {}, 'Only people who may see house details can see this number.'), fee);
  look(); f.classList.add('mf1'); f.lastChild.prepend(icon('check')); if (!m) f.append(h('button.btn.soft', { type: 'submit', onclick: () => { again = true; } }, icon('plus'), 'Save, then add another')); f.addEventListener('invalid', () => { again = false; }, true);
  app.sheet([h('.hd', {}, app.bubble(u, 46, 23), h('div', {}, h('h2', {}, m ? 'Change the meter' : 'Add a meter'), h('p.sub', { dir: 'auto' }, `In ${title(u)}`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Back to the house', onclick: async () => { if (await mayLeave()) { clean(); back(); } } }, icon('x', 19))), f,
    m && h('button.link.red', { type: 'button', onclick: safe(async () => { if (!await ask('Remove this meter?', `${kindName(m)}, ${m.number}. Its old readings stay saved.`, 'Remove', 'Keep it', true)) return; await api('PUT', 'meters/' + m.id, { remove: true }); clean(); toast('Removed'); await done(false); }) }, 'Remove this meter')]); clean();
}
// The number a house had before its first meter.
const oldTel = (a, L) => L.length ? '' : (a.details ?? []).find(d => /^contact number$/i.test(d.label))?.value ?? '';
export async function meterCard(u) {
  const a = await api('GET', 'address/' + u.id); if (app.now() !== 'meters' || M.sel !== u.id) return; const L = a.meters ?? [], again = safe(() => meterCard(u));
  const go = m => meterForm(u, L, m, { first: oldTel(a, L), back: again, done: async more => { await loadMetered(); if (!more) return meterCard(u); const b = await api('GET', 'address/' + u.id); if (M.sel === u.id) { L.splice(0, L.length, ...b.meters ?? []); go(null); } } });
  app.sheet([app.head(u, h('p.sub', {}, L.length ? `${L.length} ${L.length === 1 ? 'meter' : 'meters'}` : 'No meters yet')), L.length > 0 && card(L.map(m => item(ic(m), named(m, u), [m.number, tel(m.phone)].filter(Boolean).join(', '), icon('pen', 18), () => go(m), ic(m)))), btn('Add a meter', 'plus', () => go(null), L.length ? '.soft' : '')]);
}
// Readers with the right add meters on the way.
export const newMeters = safe(async (u, back) => {
  const a = await api('GET', 'address/' + u.id), go = L => meterForm(u, L, null, { first: oldTel(a, L), back, done: async more => { await loadMonth(); if (!more) return back(); go((await api('GET', 'address/' + u.id)).meters ?? []); } }); if (M.sel === u.id) go(a.meters ?? []);
});

/* ---------- the lines in the window of a house, or of one business in it ---------- */
// After a change the house is opened again, so its lines are right.
const showAgain = (u, b) => app.open(b && find('b' + b.id) || u, false, !b);
const reopen = async (id, b) => { await app.reload(); if (app.now() === 'meters') await loadMetered(); else if (can('read') || can('check')) loadMonth().catch(() => {}); const u = find(id); if (u) showAgain(u, b); };
const addHere = safe(async (u, shop) => {
  const a = await api('GET', 'address/' + u.id), go = L => meterForm(u, L, null, { first: oldTel(a, L), shop, back: () => showAgain(u, shop), done: async more => { if (!more) return reopen(u.id, shop); go((await api('GET', 'address/' + u.id)).meters ?? []); } }); go(a.meters ?? []);
});
// A business can have none, one or several of the meters in its house.
const shopPage = safe(async (u, b) => {
  const L = (await api('GET', 'address/' + u.id)).meters ?? []; if (!L.length) return addHere(u, b); const name = b.en || b.dv, end = async () => { clean(); await closePage(true); };
  const f = form('Save', async f => { await api('PUT', 'meters/business/' + b.id, { ids: f.getAll('m').map(Number) }); await end(); toast('Saved'); await reopen(u.id, b); }, h('.card', {}, L.map(m => { const other = m.business !== Number(b.id) && shopOf(m, u); return h('label.mpk', {}, h('i.' + ic(m), {}, icon(ic(m), 19)), h('div', {}, h('b', { dir: 'auto' }, kindName(m)), h('small', { dir: 'auto' }, [m.number, other && `now for ${other}`].filter(Boolean).join(', '))), h('input', { type: 'checkbox', name: 'm', value: m.id, checked: m.business === Number(b.id) })); }))); f.lastChild.prepend(icon('check'));
  page('Meters of the business', { back: async () => { if (await mayLeave()) await end(); }, sub: `${name} in ${title(u)}` }, h('h3', {}, 'Meters in this house'), f, btn('Add a new meter', 'plus', async () => { if (await mayLeave()) { await end(); addHere(u, b); } }, '.soft')); clean();
});
export function houseRows(u, a, b, history) {
  if (!a?.meters) return null; const S = new Set((u.b ?? []).map(b => Number(b.id))), L = a.meters.filter(m => b ? m.business === Number(b.id) : !S.has(m.business)), may = can('addmeters') && !app.offline(); if (!L.length && !may) return null;
  const line = m => { const k = kindOf(m), own = m.label && m.label.toLowerCase() !== k.toLowerCase(); return { icon: ic(m), tone: ic(m), name: own ? m.label : k, text: [own && k, rowText(m)].filter(Boolean).join(', '), ...(m.phone && { phone: m.phone }), end: rowEnd(m), go: () => history(m.id, () => showAgain(u, b)) }; };
  return { title: 'Meters', rows: L.map(line), ...(may && { add: { name: 'Add a meter', go: () => b ? shopPage(u, b) : addHere(u) } }) };
}
