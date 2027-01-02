// The codes on the printed lists: the owner writes what they are called, and chooses a category. For all meters with a code, or only for some.
import { h, put, icon, api, toast, input, btn, tag, safe, num, norm, find, title, app } from '../../kit.js';
import { scene, dock, go } from './scan.js';
import { EDIT } from './parts.js';
const FIRST = ['Domestic', 'Business', 'Government', 'Mosque', 'Power company'], ORDER = ['D', 'B', 'BS', 'G', 'MSQ', 'SL', 'STELCO', 'DM'], many = n => `${num(n)} ${n === 1 ? 'meter' : 'meters'}`, isDM = m => /^DM/i.test(m.number);
// What stands on the list for a meter. DM is in the number, and has its place here too.
export const codeOf = m => [m.ctype, isDM(m) && 'DM'].filter(Boolean).join(', ');
let C = null; // { codes: Map, cats, meters, back }
const load = async () => { const [j, L] = await Promise.all([api('GET', 'meters/codes'), api('GET', 'meters')]); C = { ...C, codes: new Map(j.codes.map(c => [c.code, c])), meters: L }; C.cats = [...new Set([...FIRST, ...j.codes.map(c => c.category), ...j.used].filter(Boolean))]; };
const having = k => C.meters.filter(m => k === 'DM' ? isDM(m) : m.ctype === k);
export const codesPage = safe(async back => { C = { back }; await load(); list(); });
function list() {
  const K = [...new Set([...C.codes.keys(), ...C.meters.map(m => m.ctype), C.meters.some(isDM) && 'DM'].filter(Boolean))].map(k => [k, having(k).length]).filter(x => x[1]).sort((a, b) => (ORDER.indexOf(a[0]) + 1 || 99) - (ORDER.indexOf(b[0]) + 1 || 99) || a[0].localeCompare(b[0]));
  scene('Codes on the lists', { back: C.back, sub: 'Kept as they are printed' }, K.map(([k, n]) => { const c = C.codes.get(k); return h('button.lin', { type: 'button', onclick: () => codePage(k) }, h('span.cd7', {}, k), h('div', {}, h('b', { dir: 'auto' }, c?.name || 'No name yet'), h('small', {}, c?.category ? `Category ${c.category}` : k === 'DM' ? 'Number starts with DM' : app.can(EDIT, 'all') ? 'Tap to name it' : 'Not named yet')), h('span.cn7', {}, num(n)), icon('next', 17)); }), !K.length && h('p.none', {}, 'No codes yet. They come with the printed lists.'));
}
// The name and the category, with one more category behind "New".
function fields(now) {
  const name = input('Name', 'cn', now?.name ?? '', { maxLength: 60, dir: 'auto', autocomplete: 'off' }), more = input('New category', 'cc', '', { maxLength: 40, dir: 'auto', autocomplete: 'off' }), box = h('.flt9', { role: 'group', 'aria-label': 'Category' }); let at = now?.category ?? null, fresh = false; more.hidden = true;
  const draw = () => put(box, C.cats.map(c => h('button' + (c === at && !fresh ? '.on' : ''), { type: 'button', 'aria-pressed': String(c === at && !fresh), onclick: () => { at = c === at && !fresh ? null : c; fresh = false; more.hidden = true; draw(); } }, c)), h('button' + (fresh ? '.on' : ''), { type: 'button', 'aria-pressed': String(fresh), onclick: () => { fresh = !fresh; more.hidden = !fresh; draw(); if (fresh) more.querySelector('input').focus(); } }, icon('plus', 16), 'New')); draw();
  return { parts: [name, h('.lab9', {}, 'Category'), box, more], value: () => ({ name: name.querySelector('input').value.trim(), category: fresh ? more.querySelector('input').value.trim() : at }) };
}
function codePage(k) {
  const L = having(k), own = L.filter(m => m.own).length, may = app.can(EDIT, 'all'), some = app.can(EDIT), c = C.codes.get(k), F = may && fields(c), n = L.length - own;
  scene(k, { back: list, sub: many(L.length) }, may ? F.parts : h('.lin.nml7', {}, h('div', {}, h('small', {}, 'Name'), h('b', { dir: 'auto' }, c?.name || 'No name yet'), c?.category && h('small', {}, `Category ${c.category}`))),
    h('button.lin', { type: 'button', onclick: () => somePage(k) }, h('i.gi', {}, icon('list', 21)), h('div', {}, h('b', {}, some ? 'Choose only some meters' : 'Show the meters'), some && h('small', {}, 'When they are not all the same')), icon('next', 17)),
    h('p.hn', {}, `The code ${k} stays on every meter. The next lists get the same name by themselves.`, own > 0 && ` ${many(own)} ${own === 1 ? 'has its' : 'have their'} own name and ${own === 1 ? 'keeps' : 'keep'} it.`),
    may && dock(go(n ? `Save for ${many(n)}` : 'Save', safe(async e => { const b = e.currentTarget; b.disabled = true; try { await api('PUT', 'meters/codes/' + k, F.value()); await load(); toast('Saved'); list(); } finally { b.disabled = false; } }))));
}
function somePage(k, picked = new Set()) {
  const L = having(k), may = app.can(EDIT), box = h('div'), foot = h('div'); let q = '', most = 100; const house = m => { const u = m.a && find(m.a); return u ? title(u) : m.ln || 'No house yet'; };
  const draw = () => {
    const t = norm(q), V = L.filter(m => !t || [m.number, m.sub, m.ln, house(m), m.cn].some(x => x && norm(x).includes(t)));
    put(box, may && V.length > 1 && h('button.link', { type: 'button', onclick: () => { const all = V.every(m => picked.has(m.id)); for (const m of V) all ? picked.delete(m.id) : picked.add(m.id); draw(); } }, V.every(m => picked.has(m.id)) ? 'Choose none' : `Choose all ${num(V.length)}`),
      V.slice(0, most).map(m => { const on = picked.has(m.id); return h((may ? 'button' : '') + '.lin' + (on ? '.on' : ''), may ? { type: 'button', 'aria-pressed': String(on), onclick: () => { on ? picked.delete(m.id) : picked.add(m.id); draw(); } } : {}, may && h('span.bx7', {}, icon('check', 16)), h('div', {}, h('b', {}, m.number), h('small', { dir: 'auto' }, [...new Set([m.ln, house(m)].filter(Boolean))].join(', '))), m.own && m.cn && tag(m.cn, 'td')); }),
      V.length > most && btn(`Show ${num(Math.min(200, V.length - most))} more`, 'arrow', () => { most += 200; draw(); }, '.soft'), !V.length && h('p.none', {}, 'Nothing found.'));
    put(foot, picked.size > 0 && dock(go(`Name ${many(picked.size)}`, () => namePage(k, picked), 'pen')));
  };
  scene(k, { back: () => codePage(k), sub: many(L.length) }, h('.find', {}, icon('search', 18), h('input', { type: 'search', placeholder: 'Meter number or name', 'aria-label': 'Meter number or name', dir: 'auto', oninput: e => { q = e.target.value; draw(); } })), box, foot); foot.className = 'ft6'; draw();
}
function namePage(k, picked) {
  const P = C.meters.filter(m => picked.has(m.id)), one = P.every(m => m.cn === P[0].cn && m.cc === P[0].cc) ? { name: P[0].cn, category: P[0].cc } : null, F = fields(one), save = v => safe(async e => { const b = e.currentTarget; b.disabled = true; try { await api('PUT', 'meters/code', { ids: P.map(m => m.id), ...v() }); await load(); toast('Saved'); somePage(k); } finally { b.disabled = false; } });
  scene(`Name ${many(P.length)}`, { back: () => somePage(k, picked), sub: `Code ${k}` }, F.parts, P.some(m => m.own) && h('button.link', { type: 'button', onclick: save(() => ({ name: '', category: '' })) }, `Same as the code ${k} again`), dock(go('Save', save(F.value))));
}
