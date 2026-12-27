// Two houses with almost the same name: choosing the right one, "Not the same", and Undo.
import { h, icon, api, toast, form, input, btn, page, closePage, clean, safe, ask, card, item, tag, mayLeave } from './ui.js';
import { find, title } from './map.js';
import { app } from './mods.js';
const name = x => x.en || x.dv, where = x => x.placed ? 'On the map' : 'No place yet';
export const alike = async () => app.can('edit') && !app.offline() ? api('GET', 'alike') : [];
let bar = null;
export const undoMerge = safe(async merge => { bar?.remove(); const r = await api('POST', 'alike/undo', { merge }); await app.reload(); toast('Two houses again'); app.tell('app.houses', {}); return r; });
// Undo stays on the screen for a while after joining.
function offer(merge, n) { bar?.remove(); const b = bar = h('.und', { role: 'status' }, icon('check', 18), h('span', {}, 'Merged into ', h('bdi', {}, n)), h('button.btn.soft.sml', { type: 'button', onclick: async () => { b.remove(); await undoMerge(merge); } }, icon('undo', 17), 'Undo')); document.body.append(b); setTimeout(() => b.remove(), 15000); }
export const mergePair = ({ a, b }) => new Promise(done => {
  let how = a.placed || !b.placed ? 'a' : 'b'; const end = v => { clean(); done(v); }, box = h('.two', { hidden: true }, input('English name', 'en', name(a) === a.dv ? '' : a.en, { maxLength: 200 }), input('Dhivehi name', 'dv', a.dv ?? b.dv, { dir: 'rtl', lang: 'dv', maxLength: 200 })), both = a.placed && b.placed;
  const pick = (k, t, s) => h('label.pk9', {}, h('input', { type: 'radio', name: 'how', value: k, checked: how === k, onchange: () => { how = k; box.hidden = k !== 'own'; } }), h('div', {}, h('b', { dir: 'auto' }, t), s && h('small', {}, s)));
  const f = form('Merge into one', async f => {
    const [w, o] = how === 'b' ? [b, a] : [a, b], v = how === 'own' ? { en: f.get('en'), dv: f.get('dv') } : { en: w.en || o.en, dv: w.dv || o.dv }; const r = await api('POST', 'alike/merge', { a: a.id, b: b.id, ...v }); clean(); await app.reload(); await closePage(true); offer(r.merge, v.en || v.dv); app.tell('app.houses', {}); done(r);
  }, h('.gh', {}, 'Which spelling is right?'), h('.card', {}, pick('a', name(a), [a.en && a.dv && [h('bdi', {}, a.dv), ', '], where(a)]), (name(a) !== name(b) || a.dv !== b.dv) && pick('b', name(b), [b.en && b.dv && [h('bdi', {}, b.dv), ', '], where(b)]), pick('own', 'Another spelling', 'Type it yourself')), box,
  h('.gh', {}, 'After merging'), card(item('home', 'One house', both ? 'Both areas stay on the map and become one address' : a.placed || b.placed ? 'It keeps its place on the map' : 'It still needs its place on the map'), item('list', 'Everything of both houses', 'Details, meters and readings come together'), item('search', 'The other spelling', 'Search still finds the house with it'))); f.lastChild.prepend(icon('join'));
  page('Merge into one', { sub: `${name(a)} and ${name(b)}`, back: async () => { clean(); await closePage(true); end(null); } }, f, btn('Not the same house', 'x', safe(async () => { await api('POST', 'alike/different', { a: a.id, b: b.id }); clean(); await closePage(true); toast('This pair is not shown again'); end({ different: true }); }), '.soft'));
});
