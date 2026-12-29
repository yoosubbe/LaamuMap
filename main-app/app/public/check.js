// Names to check: the English names that the app wrote from the Dhivehi of a drawing. A tick when it is right, or the pen to correct it.
import { h, put, icon, toast, api, safe, form, input, card, tag, btn, when, num, page, closePage, clean, seg } from './ui.js';
import { M, find, show } from './map.js';
import { app } from './mods.js';
const S = { tab: 'm', L: [], done: [], find: '' }, TAB = { m: ['Guessed', 'Guessed: the app thought it is an English word. Look at these first.'], s: ['By sound', 'By sound: written letter by letter, as the Dhivehi sounds.'], r: ['Roads', 'The roads of the drawing.'] };
const tabOf = n => n.kind === 'road' ? 'r' : n.src ? `Compared with the ${n.src}.` : n.how === 'meaning' ? 'm' : 's', plain = s => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, ''), left = k => S.L.filter(n => tabOf(n) === k).length;
let tell = () => {};
export const countNames = async () => (await api('GET', 'names/count', null, { silent: true })).n;
const load = async () => { const r = await api('GET', 'names'); S.L = r.open; S.done = r.done; tell(S.L.length); };
export const namesPage = safe(async t => { if (t) tell = t; S.find = ''; await load(); if (!left(S.tab)) S.tab = Object.keys(TAB).find(left) ?? 'm'; list(); });
const where = n => n.kind === 'road' ? n.n > 1 ? `, ${n.n} road names` : '' : n.n > 1 ? `, on ${n.n} plots` : '';

function list(y = 0) {
  const L = h('.nmc'), info = h('p.sub'), tabs = h('div'), more = h('div');
  const draw = () => {
    const f = plain(S.find), K = S.L.filter(n => f ? plain(n.en).includes(f) || plain(n.dv).includes(f) : tabOf(n) === S.tab);
    put(tabs, !f && S.L.length > 0 && seg(Object.entries(TAB).map(([k, [t]]) => [k, `${t} ${num(left(k))}`]), S.tab, k => { S.tab = k; draw(); }));
    info.textContent = f ? K.length ? '' : 'Nothing found.' : K.length ? TAB[S.tab][1] : ''; put(L, K.length > 0 && card(K.slice(0, 700).map(row)), !f && !K.length && h('.note.good', {}, icon('check', 21), h('span', {}, S.L.length ? 'All of these are checked.' : 'Every name is checked.')));
    put(more, S.done.length > 0 && btn(`Checked until now, ${num(S.done.length)}`, 'list', donePage, '.soft'));
  };
  const row = n => h('.it.nmr', {}, h('button.nm9', { type: 'button', 'aria-label': `Correct ${n.en}`, onclick: () => one(n) }, h('b', { dir: 'auto' }, n.en), h('span', { lang: 'dv', dir: 'rtl' }, n.dv)), h('button.rb.grey', { type: 'button', 'aria-label': `Correct ${n.en}`, onclick: () => one(n) }, icon('pen', 19)), h('button.rb.yes9', { type: 'button', 'aria-label': `${n.en} is right`, onclick: safe(async e => { const b = e.currentTarget; b.disabled = true; try { await save(n, n.en); } catch (x) { b.disabled = false; throw x; } draw(); }) }, icon('check', 21)));
  page('Names to check', S.L.length ? `The app wrote ${num(S.L.length)} English names from the Dhivehi of ${[...new Set(S.L.map(n => n.island))].join(' and ')}.` : '', S.L.length > 8 && h('input.in', { type: 'search', placeholder: 'Find a name', 'aria-label': 'Find a name', value: S.find, autocomplete: 'off', oninput: e => { S.find = e.target.value; draw(); } }), tabs, info, L, more); draw(); if (y) document.getElementById('page').scrollTop = y;
}
async function save(n, en) { const r = await api('POST', 'names/' + n.id, { en }); S.L = S.L.filter(x => x !== n); S.done.unshift({ ...n, was: n.en, en, at: new Date().toISOString(), by: app.me()?.username }); tell(S.L.length); if (r.changed) app.reload(); return r; }
// One name, large, with the Dhivehi of the drawing above it.
function one(n) {
  const y = document.getElementById('page').scrollTop, f = plain(S.find), K = S.L.filter(x => f ? plain(x.en).includes(f) || plain(x.dv).includes(f) : tabOf(x) === tabOf(n)), next = K[K.indexOf(n) + 1] ?? K.find(x => x !== n), back = () => list(y);
  page('Correct this name', { back, sub: `${n.island}${where(n)}` }, h('.card.dv9', {}, h('small', {}, 'In the drawing'), h('b', { lang: 'dv', dir: 'rtl' }, n.dv)),
    form(next ? 'Save, and show the next one' : 'Save', async d => { const en = d.get('en').trim(), r = await save(n, en); clean(); toast(en === n.en ? 'Marked as right' : r.n > 1 ? `Saved on ${r.n} ${n.kind === 'road' ? 'road names' : 'plots'}` : 'Saved'); next ? one(next) : list(); }, input('English name', 'en', n.en, { required: true, maxLength: 120, autocapitalize: 'words', spellcheck: false }), h('p.sub', {}, n.how === 'meaning' ? 'The app guessed the English word.' : 'Written letter by letter.')),
    btn('Show it on the map', 'pin', safe(() => look(n)), '.soft'), next && btn('Skip', null, () => one(next), '.soft'));
}
async function look(n) {
  await closePage(true); if (n.kind === 'house' && find(n.at)) return app.open(n.at); if (!n.spot) return toast('It is not on the map now'); await app.mode('view'); const [x, y] = n.spot; show({ cx: x, cy: y, x0: x - 60, x1: x + 60, y0: y - 60, y1: y + 60 }, { min: 1.4, max: 2.2 });
}
function donePage() {
  page('Checked until now', { back: () => list(), sub: 'A line can go back on the list.' }, card(S.done.map(n => h('.it.nmr', {}, h('.nm9', {}, h('b', { dir: 'auto' }, n.en), h('small', { dir: 'auto' }, `${n.en === n.was ? 'It was right' : `Before: ${n.was}`}${n.by ? `, ${n.by}` : ''}, ${when(n.at)}`)), btn('Back', null, safe(async e => { e.currentTarget.disabled = true; const r = await api('POST', 'names/' + n.id, { again: true }); if (r.changed) app.reload(); await load(); S.done.length ? donePage() : list(); }), '.soft.sm')))));
}
