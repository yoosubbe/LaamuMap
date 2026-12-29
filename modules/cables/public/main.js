// Cables for people who are signed in: show, draw and change lines, and the settings for them.
import { h, icon, api, toast, form, input, btn, sw, item, tag, card, ask, clean, safe, page, closePage, when, metres, lengthOf, title, find, app } from '../../kit.js';
import view, { KIND, L, kinds, sampleOnly, turn } from './view.js';
import { S, forMap, ready, reset, tap, thin } from './show.js';
import { drawLine, detailCard, endDraw } from './draw.js';
import { moreCard, housesTool, placeSpot, spotForm } from './tools.js';
import { pickFile } from './file.js';
const can = (r, at) => app.can(r, at), draws = () => can('lines') && !app.offline(), count = n => `${n} ${n === 1 ? 'line' : 'lines'}`;

/* ---------- the card of the module ---------- */
function summary() {
  ready(); const K = kinds(); app.sheet([h('.hd', {}, h('div', {}, h('h2', {}, 'Cables'), h('p.sub', {}, K.length ? 'Tap a line to see its details' : 'There are no lines yet')), draws() && h('button.btn.sml', { type: 'button', onclick: () => drawLine() }, icon('plus', 18), 'Add a line')),
    app.more() && draws() && h('.cables-ad', {}, h('button', { type: 'button', onclick: () => placeSpot() }, icon('target', 19), 'Add a point'), h('button', { type: 'button', onclick: pickFile }, icon('up', 19), 'Bring in a file')),
    app.more() && K.length > 0 && h('.kn', {}, K.map(k => { const on = L.on.has(k); return h('button' + (on ? '.on' : ''), { type: 'button', role: 'switch', 'aria-checked': String(on), style: `--c:${KIND[k].color}`, onclick: () => { turn(k, !on); app.lines(); summary(); } }, h('span', {}, icon(KIND[k].icon, 20)), h('b', {}, KIND[k].name, sampleOnly(k) && h('small', {}, 'Sample')), h('i' + (KIND[k].dash.length ? '.ds' : ''))); }))], 'sum');
}

/* ---------- pages ---------- */
const flip = (f, ok) => safe(async (on, el) => { el.disabled = true; try { await f(on); ok?.(on); toast('Saved'); } catch (e) { el.checked = !on; throw e; } finally { el.disabled = false; } });
// One depth for every line that has none.
function depthPage(back) {
  const N = Object.keys(KIND).flatMap(k => ['main', 'house'].map(part => [k, part, L.real.filter(l => l.k === k && (l.part ?? 'main') === part && l.d == null).length])).filter(x => x[2]);
  page('Lines without depth', { back, sub: 'Write one depth for all of them. You can change each line later.' }, N.length ? N.map(([k, part, n]) => { const f = form('Set the depth', async f => { const v = Number(String(f.get('d')).replace(',', '.')); if (!(v > 0 && v <= 160)) throw Error('Write the depth in feet, such as 2.5.'); if (!await ask(`Set ${v} ft for ${count(n)}?`, 'Lines that have a depth stay as they are.', 'Set')) return; const r = await api('POST', 'x/cables/depth', { k, part, d: Math.round(v * .3048 * 100) / 100 }); clean(); toast(`Depth set for ${count(r.n)}`); await app.reload(); depthPage(back); }, input('Depth in feet', 'd', '', { inputMode: 'decimal', required: true })); return [h('h3', {}, `${KIND[k].name}: ${part === 'house' ? 'lines to houses' : 'main cables and pipes'}, ${n}`), f]; }) : h('p.sub', {}, 'Every line has a depth.'));
}
// Lines this person may change that have no depth yet.
const bare = () => L.real.filter(l => l.d == null && !l.ro && l.part !== undefined);
const linesPage = safe(async back => {
  const [files, rem, o] = await Promise.all([can('lines') ? api('GET', 'x/cables/files') : [], api('GET', 'lines/removed'), can('settings') || can('map') || can('fields') ? api('GET', 'options') : {}]), again = () => linesPage(back), unit = app.unit();
  page('All lines', { back: back ?? (() => closePage()), sub: 'From your drawing, or drawn in the app' }, card(Object.entries(KIND).map(([k, t]) => { const R = L.real.filter(l => l.k === k), s = L.samples.some(l => l.k === k); return item(t.icon, t.name, R.length ? `${count(R.length)}${unit ? `, ${metres(R.reduce((s, l) => s + lengthOf(l.p), 0) * unit)}` : ''}` : s ? 'Only samples' : 'None', !R.length && s ? tag('Sample', 'wn') : null); })),
    draws() && card(item('up', 'Bring in a cabling file', 'From Illustrator (.ai) or PDF', null, pickFile), bare().length > 0 && item('ruler', 'Lines without depth', count(bare().length), null, () => depthPage(again))),
    files.length > 0 && [h('h3', {}, 'Files you brought in'), card(files.map(f => item('file', f.name, `${KIND[f.k].name}, ${count(f.n)}, ${f.c} points, ${when(f.at)}`, tag(f.gone ? 'Put back' : 'Take back'), safe(async () => { if (!f.gone && !await ask('Take this file back?', 'All its lines and points go off the map. You can put them back here.', 'Take back', 'Keep it', true)) return; await api('PUT', 'x/cables/file/' + f.id, f.gone ? { back: true } : { remove: true }); await app.reload(); toast(f.gone ? 'Put back' : 'Taken back'); await again(); }))))],
    'samples' in o && (can('map', 'all') || can('lines', 'all')) && card(sw('Show sample lines', 'Only to people who sign in, and only until a layer has real lines', o.samples, flip(on => api('PUT', 'samples', { on }), () => app.reload()))), h('.note', {}, h('span', {}, 'Upload your SVG in Settings, Map file. Name the layers Electricity, Fiber, Water and Sewerage. Details typed here stay when you upload again.')),
    rem.length > 0 && [h('h3', {}, 'Removed lines'), card(rem.map(l => item(KIND[l.k].icon, l.n || `${KIND[l.k].name} line`, `Removed ${when(l.at)}`, tag('Put back'), safe(async () => { await api('PUT', 'lines/' + l.id, { back: true }); await app.reload(); toast('Put back'); await again(); }))))]);
});
// What a new drawing changes.
const mapInfo = (n, m) => { if (!n) return !m.only && L.real.length > 0 && h('p.sub', {}, 'This drawing has no underground layers, so the lines stay as they are.'); const unit = app.unit(); return [h('h3', {}, 'Underground lines'), card(n.kinds.map(k => item(KIND[k.kind].icon, `${KIND[k.kind].name}: ${count(k.total)}${unit ? `, ${metres(k.length * unit)}` : ''}`, [k.same && `${k.same} same`, k.changed && `${k.changed} moved or renamed`, k.new && `${k.new} new`, k.split && `${k.split} parts of a line that was split, with its details`, k.gone.length && `${k.gone.length} missing`].filter(Boolean).join(', ') || 'Empty layer'))), n.kinds.some(k => k.gone.length) && h('.note.warn', {}, icon('warn', 21), h('span', {}, `Missing lines go to Removed lines with their details: ${n.kinds.flatMap(k => k.gone.map(g => g.name + (g.details ? ' (has details)' : ''))).slice(0, 12).join(', ')}`)), n.skipped > 0 && h('p.sub', {}, `${n.skipped} dots or small shapes were left out.`)]; };
// The switches on the page Public map.
function publicItems(o) {
  const v = { ...o.lines }, one = (k, t, s) => sw(t, s, v[k], flip(on => api('PUT', 'options', { lines: { ...v, [k]: on } }), on => { v[k] = on; }));
  return [h('h3', {}, 'Underground lines'), card(Object.entries(KIND).map(([k, t]) => one(k, t.name, sampleOnly(k) ? 'No real lines yet. Samples are never public.' : 'Everyone can see these lines')), one('details', 'Show depth and details', 'Name, depth, size, material, year and condition')), h('.note.warn', {}, icon('warn', 20), h('span', {}, 'Showing the exact place of cables and pipes can help someone damage or steal them.'))];
}

export default function start() {
  endDraw(); reset(); const V = view(), looks = () => can('map') || can('lines');
  L.where = id => { const u = find(id); return u ? title(u) : null; };
  L.more = l => draws() && !l.ro && l.part !== undefined && [h('.two', {}, btn('Details', 'pen', () => detailCard(l), '.soft'), thin(l) ? btn('Go on, move', 'fit', () => drawLine(l), '.soft') : btn('Houses', 'home', () => housesTool(l), '.soft')), btn('More tools', 'plus', () => moreCard(l, drawLine), '.soft')];
  S.more = o => draws() && !o.ro && h('.two', {}, btn('Details', 'pen', () => spotForm(o), '.soft'), btn('Move', 'fit', () => placeSpot(o), '.soft'));
  return { ...V, tap,
    map: m => { V.map(m); S.spots = m.spots ?? []; S.sel = null; },
    lines: () => { ready(); return forMap(V.lines()); },
    modes: [{ id: 'cables', name: 'Lines on the map', about: 'Power, fiber, water, sewerage', chip: 'Cables', icon: 'cable', can: () => can('seelines') || can('lines'), offline: false, summary, enter: () => { if (!L.on.size) for (const k of kinds()) turn(k, true); app.lines(); } }],
    layers: () => [...V.layers(), draws() && { name: 'Add a line', icon: 'plus', go: () => drawLine() }].filter(Boolean),
    pages: [{ id: 'all', icon: 'list', name: 'All lines', about: 'List with length and depth', can: looks, open: () => linesPage() }],
    settings: [{ icon: 'cable', name: 'Underground lines', text: 'All lines, samples and removed lines', can: looks, open: linesPage }],
    mapItems: back => item('cable', 'Underground lines', L.real.length ? count(L.real.length) : L.samples.length ? 'Only samples now' : 'None yet. Put them in the drawing, in layers named Electricity, Fiber, Water and Sewerage.', null, () => linesPage(back)),
    mapInfo, publicItems,
    // Other modules can ask for the lines close to a house: app.ask('cables', 'near', { x, y, metres: 10 }).
    answers: { near: ({ x, y, metres: m = 10 }) => { const u = app.unit(); if (!u) return []; const far = l => Math.min(...l.p.slice(1).map((b, i) => { const a = l.p[i], dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / q)) : 0; return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); })) * u; return L.real.map(l => ({ id: l.id, kind: l.k, name: l.n ?? null, metres: Math.round(far(l) * 10) / 10 })).filter(l => l.metres <= m).sort((a, b) => a.metres - b.metres); } },
  };
}
