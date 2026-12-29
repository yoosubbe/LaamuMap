// The drawing of the island: a new file, its versions, and the import of many houses from Excel.
import { h, put, icon, toast, api, safe, ask, form, card, row, item, tag, sw, btn, when, num, page, closePage, clean } from './ui.js';
import { M, setMap, show, redraw, toScreen, boxOf } from './map.js';
import { G, matchPage, scalePage } from './layers.js';
import { pointsPage } from './place.js';
import { app, call } from './mods.js';

/* ---------- import ---------- */
let from = null; // the page to go back to
export function importPage(back = from) {
  from = back; const own = h('div'); page('Import houses', { back, sub: 'Fill in many houses at once, from Excel' }, own, h('.note', {}, h('span', {}, 'The first row needs column names: English name, Dhivehi name, Plot number, Category, or Area with the number of the plot, such as p0123. You can also use the names of your details, such as Owner.')),
    form('Check the file', async f => { const file = f.get('file'), fill = !!f.get('fill'); if (!file?.size) throw Error('Choose an Excel file first.'); const r = await api('POST', 'import/preview' + (fill ? '?fill=1' : ''), file, { raw: true }); clean(); fill ? filling(r) : review(r); }, h('label', {}, 'Excel file (.xlsx)', h('input.in', { type: 'file', name: 'file', accept: '.xlsx' })), card(sw('Only fill in what is empty', 'Names that are on the map stay as they are', true, null, { name: 'fill' }))));
  // The names that were read from the owner's own drawing.
  api('GET', 'import/names').then(r => { if (own.isConnected && r.rows.length) put(own, h('.gh', {}, 'Ready for you'), card(item('text', `${num(r.rows.length)} names from your PDF map`, 'Only where a name is missing. Look first, then add.', icon('next', 18), () => filling(r, true))), h('.gap')); }).catch(() => {});
}
const both = x => [x.en, x.dv].filter(Boolean).join(', ');
// Shows what will be added. Nothing that is on the map now is changed.
function filling(r, mine) {
  const { rows, differ, same, gone, ignored, unknown } = r, more = (L, n = 60) => L.length > n && h('p.none', {}, `and ${num(L.length - n)} more`);
  page(mine ? 'Names from your PDF map' : 'Check the import', { back: () => importPage(), sub: 'Nothing is saved yet' }, card(row('Will be filled in', num(rows.length)), row('Already on the map', num(same)), differ.length > 0 && row('Another name is there, it stays', num(differ.length)), gone > 0 && row('Not matched to a plot', num(gone))), ignored.length > 0 && h('.note', {}, h('span', {}, `These columns are not used: ${ignored.join(', ')}`)), unknown.length > 0 && h('.note.warn', {}, h('span', {}, `These categories do not exist, so they are left out: ${unknown.slice(0, 12).join(', ')}`)),
    rows.length > 0 && btn(`Add to ${num(rows.length)} ${rows.length === 1 ? 'house' : 'houses'}`, 'check', safe(async e => { const b = e.currentTarget; b.disabled = true; try { const s = await api('POST', 'import/save', { rows, fill: true }); await app.reload(); await closePage(true); toast(`Added to ${num(s.saved)} houses`); } finally { b.disabled = false; } })), h('.note.good', {}, icon('lock', 20), h('span', {}, 'Your map, its lines and every name that is there now stay as they are.')),
    differ.length > 0 && [h('h3', {}, 'Your name stays'), card(differ.slice(0, 60).map(d => item('home', d.now, `In the file: ${d.file}`))), more(differ)], rows.length > 0 && [h('h3', {}, 'What will be added'), card([...rows].sort((a, b) => (b.ask ?? 0) - (a.ask ?? 0)).slice(0, 60).map(x => item('plus', both(x) || 'Details', x.now ? `For ${x.now}` : null, x.ask ? tag('Please check', 'wn') : null))), more(rows)]);
}
function review(r) {
  const { rows, ignored, unknown } = r, open = rows.filter(x => !x.id), ok = rows.length - open.length;
  page('Check the import', { back: () => importPage() }, card(row('Rows', num(rows.length)), row('Matched to a plot', num(ok)), row('Need a plot', num(open.length))), h('.note.warn', {}, icon('warn', 21), h('span', {}, 'Names that are on the map now are replaced by the names in the file.')), ignored.length > 0 && h('.note.warn', {}, h('span', {}, `These columns are not used: ${ignored.join(', ')}`)), unknown?.length > 0 && h('.note.warn', {}, h('span', {}, `These categories do not exist, so they are left out: ${unknown.slice(0, 12).join(', ')}`)),
    ok > 0 && btn(`Import ${ok} ${ok === 1 ? 'address' : 'addresses'}`, 'up', safe(async e => { const b = e.currentTarget; b.disabled = true; try { const s = await api('POST', 'import/save', { fill: false, rows: rows.filter(x => x.id) }); await app.reload(); await closePage(true); toast(`${s.saved} addresses imported`); } finally { b.disabled = false; } })),
    open.length > 0 && [h('h3', {}, 'Tap a row to pick its plot, or leave it out'), card(open.slice(0, 200).map(x => item('pin', x.en || x.dv, x.n ? `Plot ${x.n}` : `Row ${x.row}`, tag('Pick'), () => pickFor(x, r))))]);
}
const pickFor = (x, r) => app.pickOne(`Tap the plot for ${x.en || x.dv}`, u => u.place ? 'This is a joined place. Pick a single plot.' : r.rows.some(q => q.id === u.id) ? 'Another row already uses that plot.' : null, u => { x.id = u.id; review(r); }, () => review(r));

/* ---------- map file ---------- */
let back0 = null;
export async function mapPage(back = back0) { back0 = back;
  const j = await api('GET', 'mapfile'); if (j.state === 'working') return working(); if (j.state === 'ready') return newMap(j); const v = await api('GET', 'mapversions');
  page('Map file', { back, sub: M.islands.length > 1 ? `The drawing of ${app.islandName(1)}` : 'Upload a new drawing of the island' }, j.state === 'error' && h('.note.bad', {}, icon('warn', 21), h('span', {}, j.error)), form('Upload and check', async f => { const file = f.get('svg'); if (!file?.size) throw Error('Choose the SVG file first.'); if (file.size > 95e6) throw Error('This file is too large. The limit is 95 MB.'); toast('Uploading'); await api('POST', 'mapfile', file, { raw: true, headers: { 'X-Name': encodeURIComponent(file.name) } }); clean(); await working(); }, h('label', {}, 'Map drawing (.svg)', h('input.in', { type: 'file', name: 'svg', accept: '.svg,image/svg+xml' })), h('.note', {}, h('span', {}, 'Use the same artboard size every time and keep names as text. Nothing changes until you publish.'))),
    v.versions.length > 0 && app.can('mapsvg', 1) && [h('h3', {}, 'Download'), card(item('file', 'The map as an SVG file', 'With layers: map, road names, addresses, businesses, meters and each kind of line', icon('next', 18), svgFile))],
    h('h3', {}, 'On the map'), card(item('target', 'Map location', G.place ? 'Set. Open to change it.' : 'Set it with your phone, without Google', null, () => pointsPage(() => mapPage(), null)), item('globe', 'Match with Google Maps', !G.google ? 'Add the key in Settings first' : G.place ? 'Matched. Open to change it.' : 'Move your drawing over the satellite picture', null, G.google ? () => matchPage() : null), item('ruler', 'Set a known distance', G.place ? 'Not needed, Google Maps gives the scale' : G.unit ? 'Set. Open to change it.' : 'So the app can count lengths without Google', null, G.place ? null : () => scalePage()), call('mapItems', () => mapPage())),
    h('h3', {}, 'Versions'), card(v.versions.map(x => item('map', x.name, `${when(x.at)}${x.by ? ', by ' + x.by : ''}`, x.current ? tag('In use', 'ok') : tag('Use'), x.current ? null : safe(async () => { if (!await ask('Use this map?', x.name, 'Use this map')) return; await api('POST', `mapversions/${x.id}/use`); await app.reload(); await mapPage(); toast('Map changed'); })))), v.orphans.length > 0 && [h('h3', {}, 'Addresses without a plot'), h('p.sub', {}, 'These are kept, but the map in use has no plot for them.'), card(v.orphans.map(t => h('.rw', {}, h('b', { dir: 'auto' }, t))))]);
}
const svgFile = () => { const a = h('a', { href: '/api/map.svg', download: '' }); document.body.append(a); a.click(); a.remove(); toast('The file is being made'); };
async function working() { const b = h('i', { style: 'width:2%' }), el = page('Reading the map', 'Finding every plot. This can take a minute.', h('.bars', {}, b)); while (el.isConnected) { const j = await api('GET', 'mapfile'); if (j.state !== 'working') { if (el.isConnected) await mapPage(); return; } b.style.width = Math.max(2, j.progress * 100) + '%'; await new Promise(r => setTimeout(r, 1000)); } }
// What modules say about their lines in the new drawing.
const netInfo = m => call('mapInfo', m.net ?? null, m);
function newMap(j) {
  if (j.summary.only) return page('Check the new lines', j.name, netInfo(j.summary), btn('Look at the new lines', 'map', safe(look), '.soft'), form('Publish these lines', async () => { await api('POST', 'mapfile/publish', { id: j.id }); clean(); await app.reload(); await closePage(true); toast('New lines published'); }), btn('Do not use this file', null, safe(async () => { await api('POST', 'mapfile/discard'); clean(); await mapPage(); }), '.soft'), h('p.sub', {}, 'This file has no houses, so the houses on the map stay as they are.'));
  const m = j.summary, list = (t, s, L) => L.length > 0 && [h('h3', {}, t), s && h('p.sub', {}, s), card(L.slice(0, 60).map(x => h('.rw', {}, h('b', { dir: 'auto' }, x)))), L.length > 60 && h('p.sub', {}, `and ${L.length - 60} more`)];
  page('Check the new map', j.name, card(row('Plots matched', num(m.matched)), row('Changed a lot', num(m.unsure.length)), row('New plots', num(m.fresh)), row('No longer on the map', num(m.goneCount))), netInfo(m), btn('Look at the new map', 'map', safe(look), '.soft'),
    form('Publish this map', async f => { await api('POST', 'mapfile/publish', { id: j.id, names: !!f.get('names') }); clean(); await app.reload(); await closePage(true); toast('New map published'); }, m.names.length > 0 && card(sw('Use the names from the drawing', `${m.names.length} are different. Leave off to keep the names in the app.`, false, null, { name: 'names' }))), btn('Do not use this map', null, safe(async () => { await api('POST', 'mapfile/discard'); clean(); await mapPage(); }), '.soft'),
    list('Please check these', 'Their plot changed a lot in size or place.', m.unsure), list('No plot for these addresses', 'They are kept in the app.', m.gone), m.names.length > 0 && [h('h3', {}, 'Different names'), card(m.names.slice(0, 60).map(x => row(x.now, x.drawing)))], list('Names outside any plot', '', m.lost));
}
async function look() {
  const m = await api('GET', 'mapfile/shapes'); await closePage(true); await app.shut(true); const N = m.net, col = { new: '#0b8f5a', split: '#0b8f5a', changed: '#d98a00', same: '#56626c' };
  if (!m.only) { m.shapes.forEach(s => { s.h = true; }); setMap(m, true); } else M.preview = true; document.body.classList.add('busy'); app.chips(); M.nets = []; redraw();
  // Old lines are faint, new ones are bright.
  if (N) M.paintOver = g => { const path = L => { g.beginPath(); for (const l of L) l.p.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...toScreen(...p))); g.stroke(); }; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#17212a2e'; path(N.old); g.setLineDash([5, 5]); g.lineWidth = 3; g.strokeStyle = '#b3261e'; path(N.old.filter(l => l.gone)); g.setLineDash([]); g.lineWidth = 3.6; for (const k in col) { g.strokeStyle = col[k]; path(N.fresh.filter(l => l.how === k)); } };
  const f = M.shapes.find(x => x.mark), q = N?.fresh.find(l => l.how !== 'same') ?? N?.fresh[0]; if (f && !m.only) show(f, { min: 1.2, max: 1.4 }); else if (q) show(boxOf(q.p), { min: .5, max: 1.6 });
  const b = h('.pick', {}, h('b', {}, m.only ? 'Preview of the new lines' : 'Preview of the new map'), h('p.sub', {}, N ? 'Green is new. Yellow changed. Red dashes are missing.' : 'Green is new. Yellow changed a lot.'), h('button.link', { type: 'button', onclick: safe(async () => { b.remove(); M.paintOver = null; M.preview = false; document.body.classList.remove('busy'); await app.reload(); await mapPage(); }) }, 'Back to the check')); document.body.append(b);
}

