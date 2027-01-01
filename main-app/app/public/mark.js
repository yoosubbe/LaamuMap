// The watermark: a light text or logo over the map, for people who are not signed in. Changed in Settings, Watermark (the update after 2.31.0).
export const FIRST = { on: true, kind: 'text', text: 'LaamuMaps', a: 6, logo: null };
export const logoAt = v => '/api/watermark/logo?v=' + v;
let now = FIRST, pic = null;
export const fontOf = t => /[\u0780-\u07bf]/.test(t) ? ['400', 'Faruma,Thaana,Figtree,sans-serif', 1.25] : ['700', 'Figtree,sans-serif', 1];
// What the server says. "done" draws the map again when the logo or the letters have come.
export function setMark(v, done) {
  now = v ?? FIRST; pic = null; if (!now.on) return;
  if (now.kind === 'logo') { const i = new Image(); i.onload = () => { if (now === v) { pic = i; done(); } }; i.src = logoAt(now.logo); }
  else { const [w, f] = fontOf(now.text); document.fonts?.load(`${w} 21px ${f}`, now.text).then(() => done(), () => {}); }
}
// One mark with its middle at 0,0. s: how big, 1 on the map. Long texts become smaller, so that they never run into the next one.
export function one(c, v, img, s = 1) {
  c.globalAlpha = v.a / 100;
  if (v.kind === 'logo') { if (!img?.naturalWidth) return; const r = img.naturalWidth / img.naturalHeight, h = Math.min(48, 110 / r) * s, w = h * r; c.drawImage(img, -w / 2, -h / 2, w, h); return; }
  const [w, f, big] = fontOf(v.text), size = 21 * big * s; c.fillStyle = '#26343f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${w} ${size}px ${f}`; const l = c.measureText(v.text).width, most = 190 * s; if (l > most) c.font = `${w} ${size * most / l}px ${f}`;
  c.rotate(-.42); c.fillText(v.text, 0, 0);
}
// It stays at its place on the map. L, T, R, B: the part of the map that shows.
export function stamp(c, d, P, k, L, T, R, B) {
  if (!now.on) return; const n = 2 ** Math.round(Math.log2(330 / k));
  for (let i = Math.floor(L / n); i <= R / n; i++) for (let j = Math.floor(T / n * 2); j <= B / n * 2; j++) { const [x, y] = P((i + (j & 1) / 2) * n, j * n / 2); c.setTransform(d, 0, 0, d, x * d, y * d); one(c, now, pic); }
  c.globalAlpha = 1;
}
