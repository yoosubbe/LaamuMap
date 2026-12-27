// The meters of a house: adding and changing them.
import { h, put, icon, api, toast, form, input, select, sw, btn, clean, mayLeave, title, redraw, app } from '../../kit.js';
import { R, loadMonth } from './read.js';
export const kindName = m => { const k = m.kind === 'water' ? 'Water' : 'Electricity'; return !m.label || m.label.toLowerCase() === k.toLowerCase() ? k : m.kind === 'water' ? `${k}, ${m.label}` : m.label; };
// Which houses have meters, for the colours in Meters.
export let metered = {}; export const loadMetered = async () => { metered = await api('GET', 'metered'); redraw(); };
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
  const n = a.meters?.length ?? 0, B = meterBoxes(a.meters ?? []); if (!n) B.add(); const f = form('Save meters', async () => { await api('PUT', `address/${a.id}/meters`, { meters: B.values() }); clean(); await loadMetered(); await app.shut(true); toast('Saved'); }, B.list); f.lastChild.before(more(B)); f.lastChild.prepend(icon('check'));
  app.sheet([app.head(u, h('p.sub', {}, n ? `${n} ${n === 1 ? 'meter' : 'meters'}` : 'No meters yet')), f]);
}
// Readers with the right add meters on the way.
export function newMeters(u, back) {
  const B = meterBoxes([], (R.by.get(u.id) ?? []).some(m => m.fee)); B.add(); const f = form('Save', async () => { const V = B.values(); if (!V.length) throw Error('Fill in the meter first.'); await api('POST', `address/${u.id}/meters`, { meters: V }); clean(); await loadMonth(); toast(V.length === 1 ? 'Meter added' : `${V.length} meters added`); back(); }, B.list); f.lastChild.before(more(B)); f.lastChild.prepend(icon('check'));
  app.sheet([h('.hd', {}, app.bubble(u, 46, 23), h('div', {}, h('h2', {}, 'Add meters'), h('p.sub', { dir: 'auto' }, `To ${title(u)}`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Back to the house', onclick: async () => { if (await mayLeave()) { clean(); back(); } } }, icon('x', 19))), f]); clean();
}
