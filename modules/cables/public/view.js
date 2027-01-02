// The lines on the map. People who are not signed in get this file only, and only when a kind of line is public.
import { $, h, put, icon, card, row, num, clean, mayLeave, store, metres, lengthOf, kick, M, app } from '../../kit.js';
export const KIND = { electricity: { name: 'Electricity', icon: 'bolt', long: 'Electricity cable', color: '#d92d20', dash: [] }, fiber: { name: 'Fiber', icon: 'fiber', long: 'Fiber cable', color: '#e07b00', dash: [9, 6] }, water: { name: 'Water', icon: 'drop', long: 'Water pipe', color: '#0b6fd6', dash: [] }, sewerage: { name: 'Sewerage', icon: 'sewer', long: 'Sewerage pipe', color: '#7a4a21', dash: [20, 7] } };
// on: the kinds that are switched on. hide: a line that is being changed right now. more: buttons for people with the right.
export const L = { real: [], samples: [], on: new Set(), hide: null, more: null };
// Depth and distance are kept in metres and shown in feet.
export const feet = m => `${num(Math.round(m / .3048 * 10) / 10)} ft`;
// Pipes have a size, and sewerage has levels and a slope. Down from the first to the last point is plus.
export const pipe = k => k === 'water' || k === 'sewerage';
export const slopeOf = l => { const u = app.unit(), n = u ? lengthOf(l.p) * u : 0; return l.la != null && l.lb != null ? n ? (l.la - l.lb) / n * 100 : null : l.sl ?? null; };
export const slopeText = s => s == null ? null : Math.abs(s) < .005 ? 'Flat' : `${num(Math.round(Math.abs(s) * 100) / 100)}%, 1 in ${num(Math.round(100 / Math.abs(s)))}`;
const all = () => [...L.real, ...L.samples];
export const kinds = () => Object.keys(KIND).filter(k => all().some(l => l.k === k));
export const sampleOnly = k => !L.real.some(l => l.k === k);
export const turn = (k, on) => { on ? L.on.add(k) : L.on.delete(k); store.set('nets', JSON.stringify([...L.on])); };

const lines = () => { const N = all().filter(l => L.on.has(l.k) && l.id !== L.hide); banner(N); return N; };
function banner(N) {
  let e = $('ban'); const S = [...new Set(N.filter(l => l.sample).map(l => l.k))], real = N.some(l => !l.sample); document.body.classList.toggle('smp', S.length > 0);
  if (!S.length) return e?.remove(); if (!e) { e = h('', { id: 'ban', role: 'status' }); document.body.append(e); }
  put(e, icon('warn', 18), h('span', {}, h('b', {}, real ? `${S.map(k => KIND[k].name).join(', ')}: samples, not real` : 'Sample lines, not real'), 'Do not use them for digging'));
}
export const head = (l, t, s, close) => h('.hd', {}, h('i.bub', { style: `width:46px;height:46px;background:${KIND[l.k].color};color:#fff` }, icon(KIND[l.k].icon, 22)), h('div', {}, h('h2', { dir: 'auto' }, t), h('p.sub', {}, s)), h('button.rb.grey', { type: 'button', 'aria-label': close ? 'Back' : 'Close', onclick: close ?? (() => app.shut()) }, icon(close ? 'left' : 'x', 19)));
export async function lineCard(l) {
  if (!await mayLeave()) return; clean(); app.unpick(); M.line = l; kick(); const tile = (a, b) => h('.tile', {}, h('small', {}, a), h('b', { dir: 'auto' }, b ?? '-')), unit = app.unit(), len = unit ? metres(lengthOf(l.p) * unit) : null, name = KIND[l.k].long;
  if (l.sample) return app.sheet([head(l, name, 'Underground, sample'), h('.tiles.t3', {}, tile('Length'), tile('Depth'), tile('Size')), h('.note.warn', {}, icon('warn', 20), h('span', {}, h('b', {}, 'This is a sample. '), 'There is no real line here. It goes away when your own lines are added.'))], 'mini');
  const from = l.side === 'middle' ? 'Middle' : l.gap != null ? feet(l.gap) : null, more = ['gap' in l && !pipe(l.k) && ['Size', l.s], pipe(l.k) && 'gap' in l && ['From the plots', from], l.k === 'sewerage' && 'gap' in l && ['Slope', slopeText(slopeOf(l))], l.k === 'sewerage' && l.la != null && ['Level at A', `${num(l.la)} m`], l.k === 'sewerage' && l.lb != null && ['Level at B', `${num(l.lb)} m`], ['Material', l.m], ['Year', l.y && String(l.y)], ['Condition', l.c], ['Note', l.t]].filter(x => x?.[1]);
  const sort = l.part === 'house' ? `${name} to ${l.house && L.where?.(l.house) || 'a house'}` : name;
  app.sheet([head(l, l.n || (l.part === 'house' ? 'Line to a house' : name), l.n || l.part === 'house' ? sort : 'Underground'), h('.tiles.t3', {}, tile('Length', len), 'd' in l && [tile('Depth', l.d != null ? feet(l.d) : null), 'gap' in l && !pipe(l.k) ? tile('From plots', from) : tile('Size', l.s)]), more.length > 0 && card(more.map(([a, b]) => row(a, b))),
    !len && app.can('map') && h('p.sub', {}, 'Lengths show once the map location is set, or a distance is set in Map file.'), L.more?.(l), h('.note', {}, icon('warn', 19), h('span', {}, 'Ask before digging. The place may not be exact.'))], 'mini');
}
export default function start() {
  Object.assign(L, { real: [], samples: [], hide: null, more: null }); try { L.on = new Set(JSON.parse(store.get('nets') ?? '[]').filter(k => KIND[k])); } catch { L.on = new Set(); } $('ban')?.remove(); document.body.classList.remove('smp');
  return {
    map: m => { const kit = l => ({ ...l, color: KIND[l.k].color, dash: KIND[l.k].dash }); L.real = (m.lines ?? []).map(kit); L.samples = (m.samples ?? []).map(kit); },
    lines, layersName: 'Underground',
    layers: () => kinds().map(k => ({ name: KIND[k].name, icon: KIND[k].icon, color: KIND[k].color, on: L.on.has(k), note: sampleOnly(k) && 'Sample', set: on => turn(k, on) })),
    tap: p => { const l = app.lineAt(...p); if (!l || !KIND[l.k]) return false; lineCard(l); return true; },
  };
}
