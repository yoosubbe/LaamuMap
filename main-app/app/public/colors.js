// The colours of the map in Settings, with a small picture that changes along.
import { h, put, icon, toast, api, safe, ask, form, card, btn, page, clean, colorField, input, sw } from './ui.js';
import { LAND, M, redraw } from './map.js';
import { one, fontOf, logoAt } from './mark.js';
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
// The watermark over the map (mark.js), with the same small picture.
const HIGH = 320, png = async p => { const url = URL.createObjectURL(p); try { const i = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('This picture could not be opened.')); i.src = url; }), w = i.naturalWidth || 256, hh = i.naturalHeight || 256, s = HIGH / Math.max(w, hh), k = /svg/.test(p.type) ? s : Math.min(1, s), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hh * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/png'); } finally { URL.revokeObjectURL(url); } };
export const markPage = safe(async back => {
  const v = await api('GET', 'watermark'); let logo; const img = new Image(), cv = h('canvas.cpic', { width: 680, height: 300, role: 'img', 'aria-label': 'Small picture of the map with this watermark' }), out = h('b', {}, v.a + '%');
  const draw = () => { picture(cv, LAND); if (!v.on) return; const c = cv.getContext('2d'); for (const [x, y] of [[150, 84], [530, 84], [340, 222]]) { c.save(); c.translate(x, y); one(c, v, img, 1.75); c.restore(); } };
  const show = h('img', { alt: 'Logo', hidden: !v.logo }), pick = s => { img.src = show.src = s; show.hidden = false; }; img.onload = () => draw(); if (v.logo) pick(logoAt(v.logo));
  const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml', hidden: true }), touched = () => f.dispatchEvent(new Event('input')); file.addEventListener('change', safe(async () => { const p = file.files[0]; file.value = ''; if (!p) return; logo = await png(p); pick(logo); touched(); }));
  const text = input('Text', 'text', v.text, { maxLength: 40, dir: 'auto', oninput: e => { v.text = e.target.value; letters(); draw(); } }), own = h('.card.wml9', {}, show, btn('Choose a logo', 'image', () => file.click(), '.soft')), letters = () => { const [w, n] = fontOf(v.text); document.fonts?.load(`${w} 21px ${n}`, v.text).then(draw, () => {}); };
  const kinds = h('.seg', { role: 'group', 'aria-label': 'Text or logo' }, [['text', 'Text', 'text'], ['logo', 'Logo', 'image']].map(([k, t, ic]) => h('button', { type: 'button', 'data-k': k, onclick: () => { v.kind = k; kind(); touched(); } }, icon(ic, 17), t))), kind = () => { for (const b of kinds.children) { const on = b.dataset.k === v.kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } text.hidden = v.kind !== 'text'; own.hidden = v.kind !== 'logo'; draw(); };
  const f = form('Save', async () => { await api('PUT', 'watermark', { on: v.on, kind: v.kind, text: v.text, a: v.a, ...(logo && { logo: logo.slice(logo.indexOf(',') + 1) }) }); clean(); toast('Saved'); back(); }, card(sw('Show the watermark', 'For people who are not signed in', v.on, on => { v.on = on; draw(); })), kinds, text, own,
    card(h('label.rg', {}, h('.rw', {}, h('span', {}, 'Opacity'), out), h('input', { type: 'range', min: 1, max: 50, step: 1, value: v.a, oninput: e => { v.a = +e.target.value; out.textContent = v.a + '%'; draw(); } }))));
  f.lastChild.prepend(icon('check'));
  page('Watermark', { back, sub: 'The light mark over the map' }, cv, f, file); kind(); letters();
});
