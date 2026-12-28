// Settings, Islands: an island, its drawings, and who sees it. The points of a drawing are set in place.js.
import { h, put, icon, toast, api, safe, ask, form, input, card, row, item, tag, sw, btn, when, num, page, closePage, clean } from './ui.js';
import { G } from './layers.js';
import { pointsPage, toDrawing } from './place.js';
import { mapPage } from './mapfile.js';
import { app } from './mods.js';
let back = null; const next = () => icon('next', 17), can = r => app.can(r), many = (n, a, b) => `${num(n)} ${n === 1 ? a : b}`;
// In few words how well a drawing lies on the map.
const lies = d => d.points > 2 ? d.good ? ['Exact', 'ok', `${d.points} points, they agree within ${Math.max(1, d.off)} m`] : ['Check', 'wn', d.bad !== null ? `Point ${d.bad + 1} does not fit the others` : `${d.points} points, up to ${d.off} m off`] : d.points ? ['Rough', 'wn', `${many(d.points, 'point', 'points')}. ${3 - d.points} more ${d.points === 2 ? 'shows' : 'show'} a mistake.`] : ['Rough', 'wn', d.unsure ? 'Placed roughly, 100 m off or more. Set its points.' : 'Placed roughly. Set its points.'];

export const islandsPage = safe(async from => {
  if (typeof from === 'function') back = from; const s = await api('GET', 'islands');
  page('Islands', { back, sub: 'All islands lie on one map' }, card(s.islands.map(i => item(i.houses ? 'map' : 'leaf', i.name, [i.houses ? many(i.houses, 'plot', 'plots') : 'No drawing yet', i.drawings.length > 1 && `${i.drawings.length} drawings`, !i.shown && 'only after sign-in'].filter(Boolean).join(', '), i.drawings.some(d => lies(d)[1] === 'wn') ? tag('Set points', 'wn') : next(), () => islandPage(i.id)))),
    can('map') && btn('Add an island', 'plus', () => page('Add an island', { back: () => islandsPage() }, form('Add', async f => { const r = await api('POST', 'islands', { en: f.get('en'), dv: f.get('dv') }); clean(); await app.reload(); await islandPage(r.id); }, input('English name', 'en', '', { required: true, maxLength: 60 }), input('Dhivehi name', 'dv', '', { dir: 'rtl', lang: 'dv', maxLength: 60 }))), '.soft'),
    h('.note', {}, h('span', {}, 'The coast and the reef are from satellite pictures and are rough. Contains modified Copernicus Sentinel data 2025-2026.')));
});
const islandPage = safe(async id => {
  const s = await api('GET', 'islands'), i = s.islands.find(x => x.id === id), again = () => islandPage(id); if (!i) return islandsPage(); const set = can('settings'), map = can('map');
  page(i.name, { back: () => islandsPage(), sub: i.dv ? h('bdi', { lang: 'dv' }, i.dv) : null },
    i.houses > 0 && card(row('Plots', num(i.houses)), row('With a name', num(i.names))),
    id === 1 ? map && [h('small.gh', {}, 'Drawing'), card(item('map', 'Map file', 'Upload a new drawing, older versions', next(), () => mapPage(again)), item('pin', 'Map location', s.first.points ? many(s.first.points, 'point', 'points') : 'No points yet', next(), () => pointsPage(again)))]
      : [h('small.gh', {}, 'Drawings'), i.drawings.length ? card(i.drawings.map(d => { const [t, c, say] = lies(d); return item('map', d.name, say, tag(t, c), map ? () => drawingPage(i, d.id) : null); })) : h('p.none', {}, 'No drawing yet. The coast is on the map already, if it is known.'),
        map && (s.ready ? btn('Add a drawing', 'up', () => uploadPage(i), i.drawings.length ? '.soft' : '') : h('.note.warn', {}, icon('warn', 20), h('span', {}, `First set the map location of ${s.islands[0].name}. The other islands are placed beside it.`)))],
    id !== 1 && set && [h('small.gh', {}, 'Public map'), card(sw('Show to everyone', 'Off: only people with an account see its houses', i.shown, safe(async (on, c) => { c.disabled = true; try { if (on && !await ask(`Show ${i.name} to everyone?`, 'Its houses, names and roads are then on the public map. Look at the names first.', 'Show it')) { c.checked = false; return; } await api('PUT', 'islands/' + id, { shown: on }); await app.reload(); toast(on ? `${i.name} is on the public map` : `${i.name} is only for people with an account`); } catch (e) { c.checked = !on; throw e; } finally { c.disabled = false; } })))],
    map && [h('small.gh', {}, 'Name'), form('Save the name', async f => { await api('PUT', 'islands/' + id, { en: f.get('en'), dv: f.get('dv') }); clean(); await app.reload(); toast('Saved'); await again(); }, input('English name', 'en', i.name, { required: true, maxLength: 60 }), input('Dhivehi name', 'dv', i.dv, { dir: 'rtl', lang: 'dv', maxLength: 60 })),
      id > 4 && !i.drawings.length && btn('Remove this island', 'trash', safe(async () => { if (!await ask('Remove this island?', i.name, 'Remove', 'Keep it', true)) return; await api('PUT', 'islands/' + id, { remove: true }); await app.reload(); toast('Removed'); await islandsPage(); }), '.soft.redt')]);
});
const drawingPage = safe(async (i, id) => {
  const s = await api('GET', 'islands'), d = s.islands.find(x => x.id === i.id)?.drawings.find(x => x.id === id), again = () => drawingPage(i, id); if (!d) return islandPage(i.id); const [t, c, say] = lies(d);
  page(d.name, { back: () => islandPage(i.id), sub: i.name }, card(item('pin', 'Its place on the map', say, tag(t, c))), btn(d.points ? 'Add a point' : 'Set its points', 'pin', () => toDrawing({ id, island: i.id }), d.good ? '.soft' : ''), card(item('list', `Points, ${d.points}`, 'See, check or remove them', next(), () => pointsPage(again, id))),
    h('.note', {}, h('span', {}, 'One point moves the drawing. A second one, far away, also turns and resizes it. A third one shows a mistake. Everything on the drawing moves along.')),
    h('small.gh', {}, 'Name'), form('Save the name', async f => { await api('PUT', 'drawings/' + id, { name: f.get('name') }); clean(); toast('Saved'); await again(); }, input('Name, such as the ward', 'name', d.name, { required: true, maxLength: 60 })),
    btn('Remove this drawing', 'trash', safe(async () => { if (!await ask(`Remove ${d.name}?`, 'Its plots and their names leave the map. This only works while nothing else was filled in on them.', 'Remove', 'Keep it', true)) return; await api('PUT', 'drawings/' + id, { remove: true }); await app.reload(); toast('Removed'); await islandPage(i.id); }), '.soft.redt'), h('p.sub', {}, `Added ${when(d.at)}`));
});

/* ---------- a new drawing ---------- */
const uploadPage = safe(async i => {
  const j = await api('GET', 'drawings'); if (j.state === 'working' && j.island === i.id) return reading(i); if (j.state === 'ready' && j.island === i.id) return checkPage(i, j);
  page('Add a drawing', { back: () => islandPage(i.id), sub: i.name }, j.state === 'error' && j.island === i.id && h('.note.bad', {}, icon('warn', 21), h('span', {}, j.error)), form('Upload', async f => { const file = f.get('svg'); if (!file?.size) throw Error('Choose the SVG file first.'); if (file.size > 95e6) throw Error('This file is too large. The limit is 95 MB.'); toast('Uploading'); await api('POST', 'drawings?island=' + i.id, file, { raw: true, headers: { 'X-Name': encodeURIComponent(file.name) } }); clean(); await reading(i); }, h('label', {}, 'Drawing (.svg)', h('input.in', { type: 'file', name: 'svg', accept: '.svg,image/svg+xml' })), h('.note', {}, h('span', {}, 'Every plot needs a closed line. Keep the names as text. An island can have several drawings, such as one for each ward.'))));
});
async function reading(i) { const b = h('i', { style: 'width:2%' }), el = page('Reading the drawing', 'Finding every plot. This can take a minute.', h('.bars', {}, b)); while (el.isConnected) { const j = await api('GET', 'drawings'); if (j.state !== 'working') { if (el.isConnected) await uploadPage(i); return; } b.style.width = Math.max(2, j.progress * 100) + '%'; await new Promise(r => setTimeout(r, 1000)); } }
const checkPage = (i, j) => page('Check the drawing', { back: () => islandPage(i.id), sub: j.name }, card(row('Plots', num(j.summary.plots)), row('With a name', num(j.summary.named))), form(`Add to ${i.name}`, async f => { const r = await api('POST', 'drawings/add', { id: j.id, name: f.get('name') }); clean(); await app.reload(); await toDrawing({ id: r.id, island: i.id }); toast('Now set its points'); }, input('Name, such as the ward', 'name', j.name.replace(/\.svg$/i, ''), { required: true, maxLength: 60 })), btn('Do not use this file', null, safe(async () => { await api('POST', 'drawings/discard'); clean(); await uploadPage(i); }), '.soft'),
  j.summary.lost.length > 0 && [h('h3', {}, 'Names outside any plot'), h('p.sub', {}, 'They stay on the drawing, such as names of roads.'), card(j.summary.lost.map(x => h('.rw', {}, h('b', { dir: 'auto' }, x))))]);
