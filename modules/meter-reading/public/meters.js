// The meters of a house: adding and changing them.
import { $, h, put, icon, api, toast, form, input, sw, seg, item, card, btn, clean, mayLeave, ask, safe, title, redraw, num, monthName, norm, find, M, app } from '../../kit.js';
import { loadMonth, thisMonth } from './read.js';
export const kindName = m => { const k = m.kind === 'water' ? 'Water' : 'Electricity'; return !m.label || m.label.toLowerCase() === k.toLowerCase() ? k : m.kind === 'water' ? `${k}, ${m.label}` : m.label; };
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
  const L = all.map(m => ({ m, u: find(m.a) })).filter(x => x.u).map(x => ({ ...x, t: title(x.u), k: [x.u.en, x.u.dv, x.m.number, x.m.sub].map(norm) })).sort((a, b) => a.t.localeCompare(b.t, 'en', { numeric: true }) || (a.u.id < b.u.id ? -1 : a.u.id > b.u.id ? 1 : 0)), n = k => L.filter(x => x.m.kind === k).length, few = !app.wide() && !app.more(), box = h('');
  const line = ({ m, u, t }) => item(m.kind === 'water' ? 'drop' : 'bolt', t, `${kindName(m)}, No. ${m.number}${u.loose ? ', not on the map yet' : ''}`, h('.rt9', {}, h('b', {}, m.v != null ? num(m.v) : 'None'), h('small', {}, m.v != null ? short(m.month) : 'No reading')), () => { at = $('sheet').scrollTop; app.open(u, true); }, m.kind === 'water' ? 'drop' : 'bolt');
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
function meterForm(u, L, m, { back, done, first = '' }) {
  let kind = m?.kind === 'water' ? 'water' : 'electricity'; const see = can('details'), others = L.filter(x => x.id !== m?.id), paid = others.some(x => x.fee), had = [...new Set(others.map(x => x.phone).filter(Boolean))].filter(t => t !== m?.phone).slice(0, 2);
  const kinds = seg([['electricity', 'Electricity', 'bolt'], ['water', 'Water', 'drop']], kind, k => { kind = k; [...kinds.children].forEach((b, i) => { const on = (i ? 'water' : 'electricity') === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); }); look(); kinds.dispatchEvent(new Event('input', { bubbles: true })); });
  const fee = sw('Monthly fee on this meter', 'Counted once for a house', m ? !!m.fee : !paid, null, { name: 'mf' }), look = () => { fee.hidden = kind === 'water'; }, phone = see && input('Contact number', 'mp', tel(m ? m.phone : first), { type: 'tel', inputMode: 'tel', maxLength: 20 });
  let again = false; const f = form('Save', async f => {
    const more = again; again = false; const V = { kind, number: f.get('mn'), sub: f.get('ms'), label: f.get('ml'), fee: kind !== 'water' && !!f.get('mf'), ...(see && { phone: f.get('mp') }) };
    if (m) await api('PUT', 'meters/' + m.id, V); else await api('POST', `address/${u.id}/meters`, { meters: [V] }); clean(); toast(m ? 'Saved' : 'Meter added'); await done(more);
  }, kinds, h('.two', {}, input('Meter number', 'mn', m?.number, { required: true, maxLength: 40 }), input('Sub', 'ms', m?.sub, { inputMode: 'numeric', maxLength: 20 })), input('Name, such as First floor', 'ml', m && m.label !== kindOf(m) ? m.label : '', { maxLength: 80 }),
  phone, see && had.map(t => { const b = h('button.link.mfl', { type: 'button', onclick: () => { const i = phone.querySelector('input'); i.value = tel(t); i.dispatchEvent(new Event('input', { bubbles: true })); b.remove(); } }, `Use ${tel(t)}, from another meter here`); return b; }), see && h('p.hn', {}, 'Only people who may see house details can see this number.'), fee);
  look(); f.classList.add('mf1'); f.lastChild.prepend(icon('check')); if (!m) f.append(h('button.btn.soft', { type: 'submit', onclick: () => { again = true; } }, icon('plus'), 'Save, then add another')); f.addEventListener('invalid', () => { again = false; }, true);
  app.sheet([h('.hd', {}, app.bubble(u, 46, 23), h('div', {}, h('h2', {}, m ? 'Change the meter' : 'Add a meter'), h('p.sub', { dir: 'auto' }, `In ${title(u)}`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Back to the house', onclick: async () => { if (await mayLeave()) { clean(); back(); } } }, icon('x', 19))), f,
    m && h('button.link.red', { type: 'button', onclick: safe(async () => { if (!await ask('Remove this meter?', `${kindName(m)}, ${m.number}. Its old readings stay saved.`, 'Remove', 'Keep it', true)) return; await api('PUT', 'meters/' + m.id, { remove: true }); clean(); toast('Removed'); await done(false); }) }, 'Remove this meter')]); clean();
}
// The number a house had before its first meter.
const oldTel = (a, L) => L.length ? '' : (a.details ?? []).find(d => /^contact number$/i.test(d.label))?.value ?? '';
export async function meterCard(u) {
  const a = await api('GET', 'address/' + u.id); if (app.now() !== 'meters' || M.sel !== u.id) return; const L = a.meters ?? [], again = safe(() => meterCard(u));
  const go = m => meterForm(u, L, m, { first: oldTel(a, L), back: again, done: async more => { await loadMetered(); if (!more) return meterCard(u); const b = await api('GET', 'address/' + u.id); if (M.sel === u.id) { L.splice(0, L.length, ...b.meters ?? []); go(null); } } });
  app.sheet([app.head(u, h('p.sub', {}, L.length ? `${L.length} ${L.length === 1 ? 'meter' : 'meters'}` : 'No meters yet')), L.length > 0 && card(L.map(m => item(ic(m), kindName(m), [m.number, tel(m.phone)].filter(Boolean).join(', '), icon('pen', 18), () => go(m), ic(m)))), btn('Add a meter', 'plus', () => go(null), L.length ? '.soft' : '')]);
}
// Readers with the right add meters on the way.
export const newMeters = safe(async (u, back) => {
  const a = await api('GET', 'address/' + u.id), go = L => meterForm(u, L, null, { first: oldTel(a, L), back, done: async more => { await loadMonth(); if (!more) return back(); go((await api('GET', 'address/' + u.id)).meters ?? []); } }); if (M.sel === u.id) go(a.meters ?? []);
});
