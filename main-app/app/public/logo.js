// The logo of a place as its icon: choosing the part that shows, and how big it is on the map.
import { h, icon, btn } from './ui.js';
import { M, view, redraw, OUT9, IN9 } from './map.js';
import { pinStart, pinEnd, pinGo } from './ask.js';
const N = 192, line = R => R.style.setProperty('--v', (R.value - R.min) / (R.max - R.min) * 100 + '%'); // the line of a slider is dark up to its button
// The logo is moved and zoomed behind a round window. Gives a small square picture, or null.
export async function cutLogo(file) {
  const url = URL.createObjectURL(file); let i; try { i = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('This picture could not be opened. Choose another one.')); i.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 5e3); }
  // Some drawings (SVG) have no size of their own.
  const w = i.naturalWidth || 512, H = i.naturalHeight || 512, m = Math.min(1, 1024 / Math.max(w, H)), src = h('canvas', { width: Math.max(1, Math.round(w * m)), height: Math.max(1, Math.round(H * m)) }), c = src.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(i, 0, 0, src.width, src.height);
  const { bg, inner } = look(c, src.width, src.height), full = Math.max(N / src.width, N / src.height), all = N * .74 / Math.max(inner[2] - inner[0], inner[3] - inner[1]), min = Math.min(all * .7, full), max = Math.max(full, all) * 6; let s = src.width / src.height > .8 && src.width / src.height < 1.25 && bg.solid ? full : all, x = (inner[0] + inner[2]) / 2, y = (inner[1] + inner[3]) / 2; if (s === full) { x = src.width / 2; y = src.height / 2; }
  const cv = h('canvas.lgc9', { width: N, height: N, tabIndex: 0, role: 'img', 'aria-label': 'The logo as it will look. Drag to move it' }), small = h('canvas.lgs9', { width: N, height: N, 'aria-hidden': 'true' }), paint = k => { const g = k.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = bg.color; g.fillRect(0, 0, N, N); g.imageSmoothingQuality = 'high'; g.setTransform(s, 0, 0, s, N / 2 - x * s, N / 2 - y * s); g.drawImage(src, 0, 0); }, draw = () => { x = Math.min(src.width, Math.max(0, x)); y = Math.min(src.height, Math.max(0, y)); paint(cv); paint(small); };
  const R = h('input.rng', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': 'Zoom the logo', oninput: () => { s = min * (max / min) ** (R.value / 100); line(R); draw(); } }), show = () => { R.value = Math.round(100 * Math.log(s / min) / Math.log(max / min)); line(R); }, size = v => { s = Math.min(max, Math.max(min, v)); show(); draw(); }; show(); draw();
  const P = new Map(), un = () => N / (cv.getBoundingClientRect().width || N); cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); };
  cv.onpointermove = e => { const a = P.get(e.pointerId); if (!a) return; const b = [e.clientX, e.clientY], o = [...P].find(([k]) => k !== e.pointerId)?.[1], half = o ? 2 : 1; x -= (b[0] - a[0]) * un() / s / half; y -= (b[1] - a[1]) * un() / s / half; P.set(e.pointerId, b); if (o) size(s * Math.hypot(b[0] - o[0], b[1] - o[1]) / (Math.hypot(a[0] - o[0], a[1] - o[1]) || 1)); else draw(); }; cv.onpointerup = cv.onpointercancel = e => P.delete(e.pointerId);
  cv.addEventListener('wheel', e => { e.preventDefault(); size(s * Math.exp(-e.deltaY * .002)); }, { passive: false }); cv.onkeydown = e => { const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key]; if (d) { e.preventDefault(); x -= d[0] / s; y -= d[1] / s; draw(); } };
  return new Promise(done => {
    const was = document.activeElement, end = v => { d.remove(); removeEventListener('keydown', key, true); was?.focus?.({ preventScroll: true }); done(v); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); end(null); } };
    const d = h('.ask', { role: 'dialog', 'aria-label': 'The logo as an icon' }, h('.lgq9', {}, h('h2', {}, 'The logo as an icon'), h('p.sub', {}, 'Move and zoom it until the best part fills the circle. Small words cannot be read on the map.'), h('.lgw9', {}, cv, h('div', {}, small, h('small', {}, 'On the map'))), h('.lgz9', {}, icon('minus', 18), R, icon('plus', 18)), btn('Use this', 'check', () => end(cv.toDataURL('image/jpeg', .88))), btn('Cancel', null, () => end(null), '.soft')));
    addEventListener('keydown', key, true); document.body.append(d); cv.focus();
  });
}
// The colour behind the logo, and where the logo is inside its picture.
function look(c, w, H) {
  const D = c.getImageData(0, 0, w, H).data, at = (x, y) => [...D.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)], E = [at(0, 0), at(w - 1, 0), at(0, H - 1), at(w - 1, H - 1)], clear = E.filter(p => p[3] < 128).length >= 2, k = E.find(p => p[3] >= 128) ?? [255, 255, 255, 255], solid = !clear && E.every(p => Math.hypot(p[0] - k[0], p[1] - k[1], p[2] - k[2]) < 40), step = Math.max(1, Math.floor(Math.max(w, H) / 256)); let x0 = w, y0 = H, x1 = 0, y1 = 0, n = 0, light = 0;
  for (let y = 0; y < H; y += step) for (let x = 0; x < w; x += step) { const i = (y * w + x) * 4; if (clear ? D[i + 3] < 128 : solid && Math.hypot(D[i] - k[0], D[i + 1] - k[1], D[i + 2] - k[2]) < 40) continue; n++; if (D[i] + D[i + 1] + D[i + 2] > 690) light++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  // A white logo without a colour behind it gets the colour of the app, otherwise nobody would see it.
  return { bg: { color: clear || !solid ? n && light > n * .7 ? '#435d70' : '#ffffff' : `rgb(${k[0]},${k[1]},${k[2]})`, solid: solid || !clear }, inner: x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : [0, 0, w, H] };
}
// o: { of, t, g, s, far, x, y, en }. The place stands on the map as it will be. One slider is its size from far, the other close by, and the map goes there by itself.
export function sizeOnMap(o, done) {
  let out = null, sent = 0; const T = M.trial = { ...o, id: 'trial', far: o.far ?? 1, cx: o.x, cy: o.y, en: o.en, biz: {} };
  const row = (key, name, to, there) => {
    const say = h('small', {}), R = h('input.rng', { type: 'range', min: .8, max: 2, step: .1, value: T[key], 'aria-label': 'Size of the logo, ' + name.toLowerCase(), oninput: () => { set(+R.value); if (!there() && performance.now() - sent > 900) { sent = performance.now(); pinGo([o.x, o.y], to); } } });
    const set = s => { T[key] = s; R.setAttribute('aria-valuetext', say.textContent = s === 1 ? 'Like the other icons' : s < 1 ? 'A little smaller' : s >= 2 ? 'As big as it can be' : `${Math.round(s * 100 - 100)}% bigger`); line(R); redraw(); }; set(T[key]);
    return [h('.lgn9', {}, h('b', {}, name), say), h('.lgz9', {}, icon('minus', 18), R, icon('plus', 18))];
  };
  const K = [row('far', 'Zoomed out', OUT9, () => view.k <= OUT9 * 1.02), row('s', 'Zoomed in', IN9 * 1.1, () => view.k >= IN9 * .98)];
  pinStart('spot', null, { title: 'How big should it be?', sub: 'One size for far away, one for close by. The map zooms by itself.', noPin: true, at: [o.x, o.y], k: IN9 * 1.1, gone: () => { M.trial = null; redraw(); }, end: () => done(out), body: () => [...K, btn('Use these sizes', 'check', () => { out = { size: T.s, far: T.far }; pinEnd(); done(out); })] });
}
