// The colours of the map in Settings, with a small picture that changes along.
import { h, put, icon, toast, api, safe, ask, form, card, btn, page, clean, colorField } from './ui.js';
import { LAND, M, redraw } from './map.js';
const NAMES = [['The island', [['sea', 'Sea'], ['deep', 'Shallow water'], ['reef', 'Water near the beach'], ['sand', 'Beach'], ['road', 'Roads'], ['plot', 'Plots'], ['green', 'Trees'], ['line', 'Lines']]], ['House marks', [['live', 'Lived in'], ['build', 'Under construction'], ['empty', 'Empty plot'], ['zone', 'Green zone']]]];
function picture(cv, C) {
  const c = cv.getContext('2d'), W = 680, H = 300, box = (k, x, y, w, hh) => { c.fillStyle = C[k]; c.strokeStyle = C.line; c.lineWidth = 2; c.beginPath(); c.roundRect(x, y, w, hh, 8); c.fill(); c.stroke(); }; c.fillStyle = C.sea; c.fillRect(0, 0, W, H);
  const shore = d => { c.beginPath(); c.moveTo(0, 214 + d); c.bezierCurveTo(180, 232 + d, 420, 186 + d, W, 208 + d); c.lineTo(W, 0); c.lineTo(0, 0); c.fill(); }; for (const [k, d] of [['deep', 58], ['reef', 34], ['sand', 12], ['road', 0]]) { c.fillStyle = C[k]; shore(d); }
  box('live', 16, 16, 128, 78); box('live', 144, 16, 128, 78); box('build', 16, 94, 128, 78); box('empty', 144, 94, 128, 78); box('plot', 308, 16, 150, 156); box('live', 458, 16, 100, 78); box('zone', 458, 94, 100, 78); box('green', 590, 16, 74, 160);
}
export function colorsPage(back) {
  const now = { ...LAND }, cv = h('canvas.cpic', { width: 680, height: 300, role: 'img', 'aria-label': 'Small picture of the map in these colours' }), draw = () => picture(cv, now); draw();
  const f = form('Save', async () => { Object.assign(LAND, await api('PUT', 'mapcolors', now)); clean(); redraw(); await M.recolor?.(); toast('Saved'); }, NAMES.map(([t, L]) => [h('h3', {}, t), h('.g2.cols', {}, L.map(([k, n]) => { const e = colorField(n, k, now[k], { short: true, names: ['plot', 'live', 'build', 'empty', 'zone', 'road'].includes(k) }); e.addEventListener('input', () => { const m = /^#?([\da-f]{6})$/i.exec(e.querySelector('input[name]').value.trim()); if (m) { now[k] = '#' + m[1].toLowerCase(); draw(); } }); return e; }))]));
  f.lastChild.prepend(icon('check'));
  page('Map colours', { back, sub: 'Everyone sees these colours' }, cv, f, btn('Back to the first colours', 'undo', safe(async () => { if (!await ask('Back to the first colours?', 'Your own colours are forgotten.', 'Yes, go back')) return; Object.assign(LAND, await api('PUT', 'mapcolors', { first: true })); clean(); redraw(); await M.recolor?.(); colorsPage(back); toast('First colours are back'); }), '.soft'));
}
