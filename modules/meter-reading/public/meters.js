// The meters of a house: adding and changing them.
import { $, h, put, icon, api, toast, form, input, select, sw, seg, item, card, btn, clean, mayLeave, title, redraw, num, monthName, norm, find, app } from '../../kit.js';
import { R, loadMonth, thisMonth } from './read.js';
export const kindName = m => { const k = m.kind === 'water' ? 'Water' : 'Electricity'; return !m.label || m.label.toLowerCase() === k.toLowerCase() ? k : m.kind === 'water' ? `${k}, ${m.label}` : m.label; };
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
// The meters of a house as open boxes. Used in Meters, and in Read for new ones.
function meterBoxes(L, paid) {
  const list = h('.ms'), add = (m = {}) => { const face = h('i'), t = h('b'), s = h('small'), c = h('details.mt', { open: !m.id }, h('summary', {}, face, h('div', {}, t, s), icon('pen', 18)), h('.in2', {}, h('.two', {}, select('Type', 'mk', [['electricity', 'Electricity'], ['water', 'Water']], m.kind), input('Meter number', 'mn', m.number, { required: true, maxLength: 40 })), input('Name, such as First floor', 'ml', m.label, { maxLength: 80 }), sw('Monthly fee on this meter', 'Counted once for a house', m.id ? !!m.fee : !paid && !m.kind && !list.querySelector('[name=mf]:checked'), null, { name: 'mf' })), h('button.link.red', { type: 'button', onclick: () => { c.remove(); list.dispatchEvent(new Event('input', { bubbles: true })); } }, 'Remove this meter'));
    const val = n => c.querySelector(`[name=${n}]`).value.trim(), look = () => { const w = val('mk') === 'water'; c.querySelector('.sw').hidden = w; face.className = w ? 'drop' : 'bolt'; put(face, icon(w ? 'drop' : 'bolt', 20)); t.textContent = kindName({ kind: val('mk'), label: val('ml') }); s.textContent = val('mn') || 'New meter'; };
    c.addEventListener('input', look); c.addEventListener('invalid', () => { c.open = true; }, true); look(); c.dataset.id = m.id ?? ''; list.append(c); return c; };
  L.forEach(add); return { list, add, values: () => [...list.children].map(c => ({ id: c.dataset.id, kind: c.querySelector('[name=mk]').value, number: c.querySelector('[name=mn]').value, label: c.querySelector('[name=ml]').value, fee: c.querySelector('[name=mk]').value !== 'water' && c.querySelector('[name=mf]').checked })) };
}
const more = B => btn('Add a meter', 'plus', () => { const c = B.add(); c.scrollIntoView({ block: 'nearest' }); c.querySelector('[name=mn]').focus(); }, '.soft');
export async function meterCard(u) {
  const a = await api('GET', 'address/' + u.id); if (app.now() !== 'meters') return;
  const n = a.meters?.length ?? 0, B = meterBoxes(a.meters ?? []); if (!n) B.add(); const f = form('Save meters', async () => { await api('PUT', `address/${a.id}/meters`, { meters: B.values() }); clean(); await loadMetered(); await app.shut(true); app.base(); toast('Saved'); }, B.list); f.lastChild.before(more(B)); f.lastChild.prepend(icon('check'));
  app.sheet([app.head(u, h('p.sub', {}, n ? `${n} ${n === 1 ? 'meter' : 'meters'}` : 'No meters yet')), f]);
}
// Readers with the right add meters on the way.
export function newMeters(u, back) {
  const B = meterBoxes([], (R.by.get(u.id) ?? []).some(m => m.fee)); B.add(); const f = form('Save', async () => { const V = B.values(); if (!V.length) throw Error('Fill in the meter first.'); await api('POST', `address/${u.id}/meters`, { meters: V }); clean(); await loadMonth(); toast(V.length === 1 ? 'Meter added' : `${V.length} meters added`); back(); }, B.list); f.lastChild.before(more(B)); f.lastChild.prepend(icon('check'));
  app.sheet([h('.hd', {}, app.bubble(u, 46, 23), h('div', {}, h('h2', {}, 'Add meters'), h('p.sub', { dir: 'auto' }, `To ${title(u)}`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Back to the house', onclick: async () => { if (await mayLeave()) { clean(); back(); } } }, icon('x', 19))), f]); clean();
}
