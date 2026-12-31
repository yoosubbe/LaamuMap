// The screens of the example module, for people who are signed in.
import { h, icon, api, toast, form, input, card, item, tag, clean, safe, page, closePage, find, app } from '../../kit.js';
let stars = new Set();
const save = safe(async (u, on, note = '') => { await api('PUT', 'x/example/stars/' + u.id, { on, note }); clean(); await app.reload(); await app.shut(true); app.base(); toast('Saved'); app.tell('example.changed', { house: u.id }); });

// The card of a house in the mode "Stars".
async function starCard(u) {
  const a = await api('GET', 'address/' + u.id), f = form(a.star ? 'Save' : 'Give a star', f => save(u, true, f.get('note')), input('Note', 'note', a.star?.note, { maxLength: 200, dir: 'auto' }));
  app.sheet([app.head(u, h('p.sub', {}, a.star ? 'Has a star' : 'No star yet')), f, a.star && app.can('example.mark', u) && h('button.link.red', { type: 'button', onclick: () => save(u, false) }, 'Remove the star')]);
}
const starsPage = safe(async () => {
  const L = await api('GET', 'x/example/stars');
  page('All stars', { back: () => closePage(), sub: `${L.length} ${L.length === 1 ? 'house' : 'houses'}` }, L.length ? card(L.map(s => item('star', s.en || s.dv || s.id, s.note, icon('next', 17), () => app.openHouse(find(s.id))))) : h('p.none', {}, 'No house has a star yet.'));
});

export default function start() {
  const sees = () => app.can('example.see'), marks = () => app.can('example.mark') && !app.offline();
  return {
    modes: [{ id: 'example', name: 'Stars', about: 'Tap a house to give it a star', icon: 'star', can: marks, fill: u => stars.has(u.id) ? '#ffe27a' : null, chips: () => h('.legend', {}, h('span', {}, h('i', { style: 'background:#ffe27a' }), 'Has a star')), card: starCard }],
    pages: [{ id: 'all', icon: 'list', name: 'All stars', about: 'Every house with a star', can: sees, open: starsPage }],
    quick: () => marks() && { name: 'Star', icon: 'star', mode: 'example' },
    house: (u, a) => a.star && card(item('star', 'Has a star', a.star.note, tag('Star', 'wn'))),
    map: m => { stars = new Set(m.stars ?? []); },
    answers: { has: ({ house }) => stars.has(house) },
    // Another module says that something happened. The name starts with the id of that module.
    hears: { 'cables.saved': () => {} },
  };
}
