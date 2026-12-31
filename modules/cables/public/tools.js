// Tools that start from a line that is there: a line beside it, lines to houses, cut, join. And cabinets, DP and junctions.
import { M, h, icon, api, toast, form, input, select, btn, ask, clean, safe, closePage, mayLeave, lengthOf, unitOf, partsOf, kick, toScreen, toMap, app } from '../../kit.js';
import { KIND, L, lineCard, turn } from './view.js';
import { S, WHAT, whatFor, deepPit, overlay, stroke, spot, spotCard, spotName, ready } from './show.js';
import { beside, toHouse, plotAt, onLine, clear } from './road.js';
import { step, tool, kindRow, detailCard } from './draw.js';
const FT = .3048, metre = f => f == null ? null : Math.round(f * FT * 100) / 100;
const top = (t, s, close) => h('.hd', {}, h('div', {}, h('h2', {}, t), h('p.sub', {}, s)), h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: close }, icon('x', 19)));
let X = null; const key = e => { if (e.key === 'Escape' && X && !document.querySelector('.ask')) { e.preventDefault(); e.stopPropagation(); X.stop(); } };
// Takes over the taps of the map until end(). paint comes on top of the lines.
async function take({ tap, paint, changed = () => false }) { if (!await mayLeave()) return false; clean(); await closePage(true); await app.shut(true); X = { stop: async () => { if (changed() && !await ask('Leave without saving?', 'What you chose is not saved yet.', 'Leave', 'Stay here')) return; clean(); end(); await app.shut(true); app.base(); } }; app.busy({ id: 'cables', tap: p => tap(p), cancel: X.stop }); M.paintOver = g => { overlay(g); paint?.(g); }; addEventListener('keydown', key, true); app.chips(); kick(); return true; }
export const end = () => { removeEventListener('keydown', key, true); X = null; M.picks = null; M.paintOver = null; S.hold = null; ready(); app.busy(null); app.lines(); app.chips(); kick(); };
const shown = async id => { await app.reload(); const q = L.real.find(x => x.id === id); if (q) await lineCard(q); app.tell('cables.saved', { id }); };
const nameOf = l => l.n || (l.part === 'house' ? 'this line' : 'this cable');

/* ---------- a line beside ---------- */
export async function besideTool(l) {
  let k = l.k === 'electricity' ? 'fiber' : 'electricity', gap = 1.5, d = l.d == null ? null : Math.round(l.d / FT * 2) / 2, left = true; const u = app.unit(); if (!u) return toast('Set the map location or a distance in Settings, Map file first.');
  const line = () => clear(beside(l.p, (left ? 1 : -1) * gap * FT / u)); if (!await take({ tap: () => {}, paint: g => stroke(g, line(), KIND[k].color, 4.5, KIND[k].dash), changed: () => true })) return;
  const card = () => { app.sheet([top('Line beside', `A new line next to ${nameOf(l)}`, X.stop), kindRow(k, x => { k = x; card(); kick(); }), step('Distance', gap, v => { gap = v ?? .5; card(); kick(); }, { low: .5 }), step('Depth', d, v => { d = v; card(); }, { low: .5 }),
    h('.qs', {}, tool('turnl', 'Other side', false, () => { left = !left; card(); kick(); }), tool('check', 'Next', false, () => { const P = line(), o = { k, part: l.part, d: metre(d), side: null, gap: null }; detailCard(o, P, card, end); }, true))], 'mini'); }; card();
}

/* ---------- lines to houses ---------- */
export async function housesTool(l) {
  const u = app.unit(), deep = u ? Math.min(12, Math.max(3, 1.6 / u)) : 5, C = new Map(); let d = null;
  const has = id => L.real.some(x => x.part === 'house' && x.k === l.k && x.house === id), tap = p => {
    const s = plotAt(...toMap(...p)); if (!s) return; const w = unitOf(s), ids = partsOf(w).map(x => x.id), old = ids.find(i => C.has(i)); if (old) C.delete(old);
    else { const q = has(s.id) && 'This house has a line already.', P = toHouse(l.p, [s], deep); if (!P) return toast('This house is too far from the line.'); if (app.unit() && lengthOf(P) * u > 60) return toast('This house is too far from the line.'); C.set(s.id, P); if (q) toast(q); } M.picks = new Set([...C.keys()]); card(); kick();
  };
  if (!await take({ tap, paint: g => { stroke(g, l.p, KIND[l.k].color, 4.5); for (const P of C.values()) stroke(g, P, KIND[l.k].color, 3); }, changed: () => C.size > 0 })) return;
  const card = () => app.sheet([top('Lines to houses', C.size ? `${C.size} ${C.size === 1 ? 'house' : 'houses'}. Tap a house to add or remove it.` : `Tap the houses that get a line from ${nameOf(l)}`, X.stop), step('Depth', d, v => { d = v; card(); }, { low: .5, start: 1.5 }),
    h('.qs', {}, tool('undo', 'Undo', !C.size, () => { C.delete([...C.keys()].at(-1)); M.picks = new Set(C.keys()); card(); kick(); }), tool('check', C.size > 1 ? `Add ${C.size} lines` : 'Add line', !C.size, safe(async () => { const n = C.size; await api('POST', 'x/cables/many', { k: l.k, lines: [...C].map(([house, p]) => ({ p, house, part: 'house', d: metre(d) })) }); end(); toast(n > 1 ? `${n} lines added` : 'Line added'); await shown(l.id); }), true))], 'mini'); card();
}

/* ---------- cut and join ---------- */
export async function cutTool(l) {
  let c = null; if (!await take({ tap: p => { const o = onLine(l.p, toMap(...p)), [a, b] = toScreen(...o.p); if (Math.hypot(a - p[0], b - p[1]) > 26) return toast('Tap on the line.'); c = o; card(); kick(); }, paint: g => { stroke(g, l.p, KIND[l.k].color, 5.5); if (c) spot(g, { k: l.k, w: 'dp', pl: true }, ...toScreen(...c.p), 10, true); } })) return;
  const card = () => app.sheet([top('Cut the line', c ? 'It becomes two lines here. Both keep the details.' : 'Tap the place on the line', X.stop), btn('Cut here', 'check', safe(async () => { if (!c) return toast('Tap the place on the line first.'); await api('POST', 'x/cables/cut', { id: l.id, i: c.i, p: c.p }); end(); toast('Now there are two lines'); await shown(l.id); }))], 'mini'); card();
}
export async function joinTool(l) {
  let o = null; const tap = p => { let q = null, bd = 18; for (const x of L.real) { if (x === l || x.k !== l.k || (x.part ?? 'main') !== (l.part ?? 'main')) continue; const [a, b] = toScreen(...onLine(x.p, toMap(...p)).p), d = Math.hypot(a - p[0], b - p[1]); if (d < bd) { bd = d; q = x; } } if (!q) return toast('Tap another line of the same kind.'); o = q; card(); kick(); };
  if (!await take({ tap, paint: g => { for (const x of [l, o]) if (x) stroke(g, x.p, KIND[l.k].color, 6); } })) return;
  const card = () => app.sheet([top('Join two lines', o ? `${o.n || 'The other line'} becomes part of ${nameOf(l)}. The details of ${nameOf(l)} stay.` : 'Tap the other line', X.stop), btn('Join', 'join', safe(async () => { if (!o) return toast('Tap the other line first.'); await api('POST', 'x/cables/join', { a: l.id, b: o.id }); end(); toast('Joined'); await shown(l.id); }))], 'mini'); card();
}
// Everything that can be done with one line.
export const moreCard = (l, change) => app.sheet([top(l.n || (l.part === 'house' ? 'Line to a house' : KIND[l.k].long), 'What do you want to do?', () => lineCard(l)), h('.qs.cables-g', {}, tool('fit', 'Go on, move', false, () => change(l)), tool('home', 'Houses', l.part === 'house', () => housesTool(l)), tool('layers', 'Beside', false, () => besideTool(l)), tool('minus', 'Cut', false, () => cutTool(l)), tool('join', 'Join', false, () => joinTool(l)), tool('pen', 'Details', false, () => detailCard(l)))], 'mini');

/* ---------- cabinets, DP, catch pits and other points ---------- */
export async function placeSpot(o) {
  const old = o?.id ? o : null, v = o ? { ...o } : { w: 'dp', pl: false, k: [...L.on][0] ?? 'fiber' }; if (!old) v.w = whatFor(v.k)[v.k === 'electricity' || v.k === 'fiber' ? 1 : 0][0]; if (old) S.hold = old; const tap = p => { let q = toMap(...p), b = 14; for (const l of L.real) { if (!L.on.has(l.k)) continue; const c = onLine(l.p, q); if (!c) continue; const [x, y] = toScreen(...c.p), d = Math.hypot(x - p[0], y - p[1]); if (d < b) { b = d; q = c.p; } } [v.x, v.y] = q; card(); kick(); };
  if (!await take({ tap, paint: g => { if (v.x != null) spot(g, v, ...toScreen(v.x, v.y), 10, true); }, changed: () => old ? old.x !== v.x || old.y !== v.y : v.x != null })) return; if (old) S.hold = old;
  const card = () => app.sheet([top(old ? 'Move' : 'New point', v.x == null ? 'Tap the place on the map' : 'Tap again to move it', X.stop), !old && [kindRow(v.k, k => { v.k = k; if (!WHAT[v.w].on.includes(k)) v.w = whatFor(k)[0][0]; card(); kick(); }), h('.seg', {}, whatFor(v.k).map(([k, t]) => h('button' + (v.w === k ? '.on' : ''), { type: 'button', 'aria-pressed': String(v.w === k), onclick: () => { v.w = k; if (k === 'junction') v.pl = false; card(); kick(); } }, t.name)))],
    btn(old ? 'Save' : 'Next', 'check', safe(async () => { if (v.x == null) return toast('Tap the place on the map first.'); if (!old) return spotForm(v, card); await api('PUT', 'x/cables/points/' + v.id, v); end(); await spotSaved(v.id); }))], 'mini'); card();
}
const spotSaved = async id => { await app.reload(); const o = S.spots.find(x => x.id === id); toast('Saved'); if (o) { turn(o.k, true); app.lines(); await spotCard(o); } app.tell('cables.saved', { point: id }); };
export function spotForm(v, back) {
  const f = form(v.id ? 'Save' : 'Add', async f => { const o = { ...v, n: f.get('n'), t: f.get('t'), w: f.get('w'), s: f.get('s'), hi: f.get('hi') ?? v.hi, lo: f.get('lo') ?? v.lo, pl: f.get('pl') === '1' }, r = await api(v.id ? 'PUT' : 'POST', 'x/cables/points' + (v.id ? '/' + v.id : ''), o); clean(); if (X) end(); await spotSaved(v.id ?? r.id); },
    h('.g2', {}, input('Name or number', 'n', v.n, { maxLength: 80, dir: 'auto' }), select('This is', 'w', (WHAT[v.w].on.includes(v.k) ? whatFor(v.k) : Object.entries(WHAT)).map(([k, t]) => [k, t.name]), v.w), select('Now', 'pl', [['0', 'It is there'], ['1', 'Planned']], v.pl ? '1' : '0'), input('Size', 's', v.s, { maxLength: 60, placeholder: deepPit(v) ? 'Such as 600 x 600 mm' : '' }), deepPit(v) && [input('Cover level, in metres', 'hi', v.hi ?? '', { inputMode: 'text' }), input('Bottom level, in metres', 'lo', v.lo ?? '', { inputMode: 'text' })], (e => { e.classList.add('w'); return e; })(input('Note', 't', v.t, { maxLength: 500, dir: 'auto' }))));
  app.sheet([top(v.id ? v.n || spotName(v) : 'Details', v.id ? 'Change the details' : 'You can fill these in later too', async () => { if (!v.id) { clean(); return back(); } if (await mayLeave()) { clean(); spotCard(v); } }), f,
    v.id && h('button.link.red', { type: 'button', onclick: safe(async () => { if (!await ask('Remove this?', 'It disappears from the map. History keeps a note of it.', 'Remove', 'Keep it', true)) return; await api('PUT', 'x/cables/points/' + v.id, { remove: true }); clean(); S.sel = null; await app.reload(); await app.shut(true); app.base(); toast('Removed'); }) }, 'Remove')], 'mini');
}
