// What the menu calls things: the names of the app and the modules, or what someone wrote in Settings, Menu names.
import { h, api, form, input, card, item, icon, btn, sw, page, clean, toast, safe, ask } from './ui.js';
import { app, mods, of } from './mods.js';
let own = {};
export const setNames = o => { own = o ?? {}; };
// { name, about } to show for one line. first: what the app or the module calls it.
export const called = (key, first) => { const o = own[key]; return { name: o?.name ?? first.name, about: o?.hide ? null : o?.about ?? first.about ?? null, mine: !!o?.name }; };
// A page of a module without an id gets one from its name. Meter reading before 1.8.0 has none: it gets the ids of 1.8.0, so written names stay when it is updated.
const OLD = { 'meter-reading/All meters': 'all', 'meter-reading/Reading lists': 'lists', 'meter-reading/All readings': 'report', 'meter-reading/Waiting to send': 'waiting' };
export const keyOf = (m, x) => `${m.id}/${x.id ?? OLD[`${m.id}/${x.name}`] ?? x.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`;
// The line of a module itself. It has no description until someone writes one.
export const groupOf = m => called(m.id, { name: m.name });

// Everything a module has in the menu: its modes, then its pages. after: the id of the line that a page wants to stand under.
export const inMenu = m => { const L = of(m, 'modes').map(x => [x, false]), at = {}; for (const p of of(m, 'pages')) { const i = p.after ? L.findIndex(([x]) => x.id === p.after) : -1; if (i < 0) L.push([p, true]); else { const n = at[p.after] = (at[p.after] ?? 0) + 1; L.splice(i + n, 0, [p, true]); } } return L; };

const lines = mine => [['Map', mine.map], ...mods.filter(m => m.name).map(m => [m.name, [[m.id, { name: m.name, icon: m.icon }], ...inMenu(m).map(([x]) => [keyOf(m, x), x])]]), ['Main app', mine.app]];
export function namesPage(back, mine) {
  const again = () => namesPage(back, mine);
  page('Menu names', { back, sub: 'Tap a line to change its name or description' }, lines(mine).map(([t, L]) => [h('small.gh', {}, t), card(L.map(([k, f]) => { const c = called(k, f); return item(f.icon, c.name, c.about, icon('pen', 17), () => one(again, t, k, f)); }))]));
}
function one(back, group, key, first) {
  const c = called(key, first), o = own[key] ?? {}, n = input('Name in the menu', 'name', c.name, { maxLength: 40, placeholder: first.name }), d = input('Description', 'about', o.about ?? first.about, { maxLength: 90, placeholder: first.about ?? 'One short line' });
  const show = sw('Show the description', 'Under the name in the menu', !o.hide, null, { name: 'show' }), put = async body => { own = await api('PUT', 'menunames', { key, was: first.name, ...body }); clean(); app.menu(); };
  const f = form('Save', async f => { const name = f.get('name').trim(), about = f.get('about').trim(); await put({ name: name === first.name ? '' : name, about: about === (first.about ?? '') ? '' : about, hide: !f.get('show') || !about && !!first.about }); toast('Saved'); back(); }, n, d, card(show));
  f.lastChild.prepend(icon('check'));
  page(c.name, { back, sub: c.name === first.name ? `In the menu, under ${group}` : `${group}. Its first name is "${first.name}".` }, f, own[key] && btn('Back to the first name and description', 'undo', safe(async () => { await put({ first: true }); toast('The first name is back'); back(); }), '.soft'));
}
