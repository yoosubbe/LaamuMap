// Cables for people who are signed in: show, draw and change lines, and the settings for them.
import { h, icon, api, toast, form, input, select, btn, sw, card, item, tag, ask, clean, safe, page, closePage, mayLeave, when, metres, lengthOf, M, show, boxOf, kick, toScreen, toMap, app } from '../../kit.js';
import view, { KIND, L, head, kinds, lineCard, sampleOnly, turn } from './view.js';
const can = r => app.can(r), draws = () => can('lines') && !app.offline(), count = n => `${n} ${n === 1 ? 'line' : 'lines'}`;

/* ---------- the card of the module ---------- */
function summary() {
  const K = kinds(); app.sheet([h('.hd', {}, h('div', {}, h('h2', {}, 'Cables'), h('p.sub', {}, K.length ? 'Tap a line to see its details' : 'There are no lines yet')), draws() && h('button.btn.sml', { type: 'button', onclick: () => drawLine() }, icon('plus', 18), 'Add a line')),
    app.more() && K.length > 0 && h('.kn', {}, K.map(k => { const on = L.on.has(k); return h('button' + (on ? '.on' : ''), { type: 'button', role: 'switch', 'aria-checked': String(on), style: `--c:${KIND[k].color}`, onclick: () => { turn(k, !on); app.lines(); summary(); } }, h('span', {}, icon(KIND[k].icon, 20)), h('b', {}, KIND[k].name, sampleOnly(k) && h('small', {}, 'Sample')), h('i' + (KIND[k].dash.length ? '.ds' : ''))); }))], 'sum');
}

/* ---------- details ---------- */
const COND = ['', 'Good', 'Fair', 'Poor', 'Out of use'];
function detailCard(l, P) {
  const fresh = !l.id, f = form(fresh ? 'Add this line' : 'Save', async f => {
    const o = { k: l.k, p: P ?? l.p, n: f.get('n'), d: f.get('d'), s: f.get('s'), m: f.get('m'), y: f.get('y'), c: f.get('c'), t: f.get('t') }; const r = await api(fresh ? 'POST' : 'PUT', fresh ? 'lines' : 'lines/' + l.id, o); clean(); endDraw(); turn(l.k, true); await app.reload(); const q = L.real.find(x => x.id === (l.id ?? r.id)); toast('Saved'); if (q) await lineCard(q); app.tell('cables.saved', { id: l.id ?? r.id });
  }, h('.g2', {}, input('Name or number', 'n', l.n, { maxLength: 80, dir: 'auto' }), input('Depth in metres', 'd', l.d, { inputMode: 'decimal' }), input('Size, such as 110 mm', 's', l.s, { maxLength: 60 }), input('Material', 'm', l.m, { maxLength: 60 }), input('Year', 'y', l.y, { inputMode: 'numeric', maxLength: 4 }), select('Condition', 'c', [...new Set([...COND, l.c ?? ''])].map(c => [c, c || 'Not known']), l.c ?? ''), (e => { e.classList.add('w'); return e; })(input('Note', 't', l.t, { maxLength: 500, dir: 'auto' }))));
  app.sheet([head(l, fresh ? 'Details of the line' : l.n || KIND[l.k].long, fresh ? 'You can fill these in later too' : 'Change the details', async () => { if (fresh) { clean(); return drawCard(); } if (await mayLeave()) { clean(); lineCard(l); } }), f, !fresh && h('button.link.red', { type: 'button', onclick: safe(async () => { if (!await ask('Remove this line?', 'It goes to Removed lines, with its details. It can be put back.', 'Remove', 'Keep it', true)) return; await api('PUT', 'lines/' + l.id, { remove: true }); clean(); endDraw(); await app.reload(); await app.shut(true); app.base(); toast('Removed'); }) }, 'Remove this line')]);
}

/* ---------- drawing a line ---------- */
let D = null;
const endDraw = () => { if (!D) return; D = null; L.hide = null; app.busy(null); M.paintOver = M.grab = null; app.lines(); app.chips(); kick(); };
async function drawLine(l) {
  if (!await mayLeave()) return; clean(); await closePage(true); await app.shut(true); D = { l: l ?? { k: [...L.on][0] ?? 'water' }, P: l ? l.p.map(p => [...p]) : [], sel: null, was: [], id: l?.id }; L.hide = l?.id ?? null; M.line = null; app.busy({ id: 'draw', tap: drawTap, cancel }); app.lines();
  const near = (x, y) => { let b = null, bd = 22; D.P.forEach((p, i) => { const [a, c] = toScreen(...p), d = Math.hypot(a - x, c - y); if (d < bd) { bd = d; b = i; } }); return b; };
  M.grab = (x, y) => { const i = near(x, y); if (i === null) return null; let moved = false; return { move: n => { if (!moved) { moved = true; keepIt(); } D.P[i] = toMap(...n); D.sel = i; }, end: tap => { if (!moved || tap) D.sel = D.sel === i ? null : i; drawCard(); } }; };
  M.paintOver = g => { if (!D?.P.length) return; const S = D.P.map(p => toScreen(...p)), col = KIND[D.l.k].color; g.lineJoin = 'round'; for (const [w, c] of [[8, '#fff'], [4.5, col]]) { g.beginPath(); S.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } S.forEach((p, i) => { g.beginPath(); g.arc(...p, i === D.sel ? 11 : 8, 0, 7); g.fillStyle = i === D.sel ? col : '#fff'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = i === D.sel ? '#fff' : col; g.stroke(); }); };
  if (l) show(boxOf(l.p), { min: .8, max: 3 }); drawCard();
}
// Closing the card while drawing asks first, and always leaves the map as it was.
async function cancel() { if (D.was.length && !await ask('Leave without saving?', 'The line you drew is not saved yet.', 'Leave', 'Stay here')) return; clean(); endDraw(); await app.shut(true); app.base(); }
const keepIt = () => { D.was.push(D.P.map(p => [...p])); if (D.was.length > 60) D.was.shift(); };
function drawTap(p) {
  const q = toMap(...p); keepIt(); D.sel = null; let at = null, bd = 12;
  for (let i = 1; i < D.P.length; i++) { const a = toScreen(...D.P[i - 1]), b = toScreen(...D.P[i]), u = b[0] - a[0], v = b[1] - a[1], n = u * u + v * v, t = n ? Math.max(0, Math.min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / n)) : 0, d = Math.hypot(a[0] + u * t - p[0], a[1] + v * t - p[1]); if (d < bd) { bd = d; at = i; } }
  at ? D.P.splice(at, 0, q) : D.P.push(q); drawCard(); kick();
}
function drawCard() {
  const n = D.P.length, unit = app.unit(), len = n > 1 && unit ? metres(lengthOf(D.P) * unit) : null, tool = (ic, t, off, f, on) => h('button.qa' + (on ? '.on' : ''), { type: 'button', disabled: off, onclick: f }, h('i', {}, icon(ic, 21)), t);
  app.sheet([h('.hd', {}, h('div', {}, h('h2', {}, D.id ? 'Move points' : 'New line'), h('p.sub', {}, n < 2 ? 'Tap along the road to add points' : `${n} points${len ? `, ${len}` : ''}. Drag a point to move it, tap the line to add one.`)), h('button.rb.grey', { type: 'button', 'aria-label': 'Stop drawing', onclick: () => cancel() }, icon('x', 19))),
    !D.id && h('.kd', {}, Object.entries(KIND).map(([k, t]) => h('button' + (D.l.k === k ? '.on' : ''), { type: 'button', style: `--c:${t.color}`, 'aria-pressed': String(D.l.k === k), onclick: () => { D.l.k = k; drawCard(); kick(); } }, icon(t.icon, 19), h('small', {}, t.name)))),
    h('.qs', {}, tool('undo', 'Undo', !D.was.length, () => { D.P = D.was.pop(); D.sel = null; drawCard(); kick(); }), tool('trash', 'Remove point', D.sel === null || n < 2, () => { keepIt(); D.P.splice(D.sel, 1); D.sel = null; drawCard(); kick(); }), tool('check', D.id ? 'Save' : 'Next', n < 2, () => { if (!D.id) return detailCard(D.l, D.P); safe(async () => { const l = D.l, { color, dash, path, ...o } = l; await api('PUT', 'lines/' + D.id, { ...o, p: D.P }); endDraw(); await app.reload(); toast('Saved'); const q = L.real.find(x => x.id === l.id); if (q) lineCard(q); app.tell('cables.saved', { id: l.id }); })(); }, true))], 'mini');
}

/* ---------- pages ---------- */
const flip = (f, ok) => safe(async (on, el) => { el.disabled = true; try { await f(on); ok?.(on); toast('Saved'); } catch (e) { el.checked = !on; throw e; } finally { el.disabled = false; } });
const linesPage = safe(async back => {
  const [rem, o] = await Promise.all([api('GET', 'lines/removed'), can('settings') || can('map') || can('fields') ? api('GET', 'options') : {}]), again = () => linesPage(back), unit = app.unit();
  page('All lines', { back: back ?? (() => closePage()), sub: 'From your drawing, or drawn in the app' }, card(Object.entries(KIND).map(([k, t]) => { const R = L.real.filter(l => l.k === k), s = L.samples.some(l => l.k === k); return item(t.icon, t.name, R.length ? `${count(R.length)}${unit ? `, ${metres(R.reduce((s, l) => s + lengthOf(l.p), 0) * unit)}` : ''}` : s ? 'Only samples' : 'None', !R.length && s ? tag('Sample', 'wn') : null); })),
    'samples' in o && card(sw('Show sample lines', 'Only to people who sign in, and only until a layer has real lines', o.samples, flip(on => api('PUT', 'samples', { on }), () => app.reload()))), h('.note', {}, h('span', {}, 'Upload your SVG in Settings, Map file. Name the layers Electricity, Fiber, Water and Sewerage. Details typed here stay when you upload again.')),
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
  D = null; const V = view(), looks = () => can('map') || can('lines');
  L.more = l => draws() && h('.two', {}, btn('Details', 'pen', () => detailCard(l), '.soft'), btn('Move points', 'fit', () => drawLine(l), '.soft'));
  return { ...V,
    modes: [{ id: 'cables', name: 'Lines on the map', chip: 'Cables', icon: 'cable', can: () => can('seelines') || can('lines'), offline: false, summary, enter: () => { if (!L.on.size) { for (const k of kinds()) turn(k, true); app.lines(); } } }],
    layers: () => [...V.layers(), draws() && { name: 'Add a line', icon: 'plus', go: () => drawLine() }].filter(Boolean),
    pages: [{ icon: 'list', name: 'All lines', can: looks, open: () => linesPage() }],
    settings: [{ icon: 'cable', name: 'Underground lines', text: 'All lines, samples and removed lines', can: looks, open: linesPage }],
    mapItems: back => item('cable', 'Underground lines', L.real.length ? count(L.real.length) : L.samples.length ? 'Only samples now' : 'None yet. Put them in the drawing, in layers named Electricity, Fiber, Water and Sewerage.', null, () => linesPage(back)),
    mapInfo, publicItems,
    // Other modules can ask for the lines close to a house: app.ask('cables', 'near', { x, y, metres: 10 }).
    answers: { near: ({ x, y, metres: m = 10 }) => { const u = app.unit(); if (!u) return []; const far = l => Math.min(...l.p.slice(1).map((b, i) => { const a = l.p[i], dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / q)) : 0; return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); })) * u; return L.real.map(l => ({ id: l.id, kind: l.k, name: l.n ?? null, metres: Math.round(far(l) * 10) / 10 })).filter(l => l.metres <= m).sort((a, b) => a.metres - b.metres); } },
  };
}
