// The picture and text that chat apps show for a shared address.
import { Resvg } from '@resvg/resvg-js';
import path from 'node:path';
import crypto from 'node:crypto';
const font = f => path.join(import.meta.dirname, 'fonts', f), FONT = { fontFiles: [font('figtree-bold.ttf'), font('faruma.ttf')], loadSystemFonts: false, defaultFontFamily: 'FigB' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');
const P = a => 'M' + a.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z', bb = P => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of P) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };
// How wide the English name gets, so that a long one is made smaller instead of cut.
const wide = (s, z, f) => { try { const b = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="200"><text x="10" y="120" font-family="${f}" font-size="${z}">${esc(s)}</text></svg>`, { font: FONT, logLevel: 'off' }).getBBox(); return b ? b.width : 0; } catch { return s.length * z * .55; } };
export function shareRoutes({ q, setting, revision }) {
  let base = null; const pics = new Map();
  const load = async () => { const r = revision(); if (base?.r === r) return base; const [m] = await q('SELECT id,background b FROM map_versions WHERE is_current'); const S = await q('SELECT s.address_id id,a.place_id g,s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=$1', [m.id]); for (const s of S) s.b = bb(s.p); pics.clear(); return base = { r, S, lines: m.b.lines ?? [] }; };
  const find = async id => { if ((await setting('public')) !== true) return null;
    // A business has the address /h/b5. It shows the picture of its house, with its own name.
    if (/^b\d+$/.test(id)) { const [b] = await q('SELECT id,address_id,name_en en,name_dv dv FROM businesses WHERE id=$1 AND public', [Number(id.slice(1)) % 1e9]), h = b && (await q('SELECT coalesce(place_id,id) id FROM addresses WHERE id=$1', [b.address_id]))[0]; return h ? { id, house: h.id, en: b.en, dv: b.dv } : null; } const [a] = await q('SELECT id,name_en en,name_dv dv,place_id g FROM addresses WHERE id=$1', [id]); if (a?.g) return find(a.g); return a && (a.en || a.dv) ? { ...a, house: a.id } : null; };
  const info = async id => { const a = await find(id); if (!a) return null; const v = crypto.createHash('sha256').update(JSON.stringify([a.en, a.dv, revision.start, revision()])).digest('hex').slice(0, 10); return { ...a, title: `${a.en || a.dv}, Fonadhoo`, text: a.en && a.dv ? a.dv : a.id === a.house ? 'Open this house on the map of Fonadhoo.' : 'Open this place on the map of Fonadhoo.', image: `/og/${a.id}.png?v=${v}` }; };
  const picture = async id => {
    const a = await find(id); if (!a) return null; const B = await load(); if (pics.has(a.id)) return pics.get(a.id);
    const sel = B.S.filter(s => s.id === a.house || s.g === a.house); if (!sel.length) return null;
    const x0 = Math.min(...sel.map(s => s.b[0])), y0 = Math.min(...sel.map(s => s.b[1])), x1 = Math.max(...sel.map(s => s.b[2])), y1 = Math.max(...sel.map(s => s.b[3])), w = Math.max(620, (x1 - x0) * 2.6, (y1 - y0) * 5), h = w * 630 / 1200, vx = (x0 + x1) / 2 - w / 2, vy = (y0 + y1) / 2 - h * .47, k = 1200 / w;
    const near = B.S.filter(s => s.b[0] < vx + w && s.b[2] > vx && s.b[1] < vy + h && s.b[3] > vy);
    const drawn = f => B.lines.filter(l => !!l.f === f).map(l => `<path d="${l.d}"${l.m ? ` transform="matrix(${l.m.join(' ')})"` : ''} fill="${f && !/^#f{6}/i.test(l.f) ? '#1f9d63' : 'none'}"${f ? '' : ` stroke="#5d7385" stroke-width="${(1.7 / k).toFixed(2)}"`}/>`).join('');
    let ez = 74, dz = 66; const ew = a.en ? wide(a.en, ez, 'FigB') : 0, dw = a.dv ? wide(a.dv, dz, 'Faruma') : 0, room = 1092 - (ew && dw ? 50 : 0), sc = Math.min(1, room / (ew + dw || 1)); let two = false; if (sc < .62) { two = true; ez = Math.min(62, ez * 1092 / (ew || 1)); dz = Math.min(56, dz * 1092 / (dw || 1)); } else { ez *= sc; dz *= sc; }
    const names = two ? `<text x="54" y="478" font-family="FigB" font-size="${ez}" fill="#fff">${esc(a.en)}</text><text x="${1146}" y="572" text-anchor="end" font-family="Faruma" font-size="${dz}" fill="#fff" class="dv">${esc(a.dv)}</text>` : (a.en ? `<text x="54" y="566" font-family="FigB" font-size="${ez}" fill="#fff">${esc(a.en)}</text>` : '') + (a.dv ? `<text x="${a.en ? 1146 - dw * sc : 54}" y="560" font-family="Faruma" font-size="${dz}" fill="#fff">${esc(a.dv)}</text>` : '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#1b2a35" stop-opacity="0"/><stop offset=".88" stop-color="#1b2a35" stop-opacity=".92"/></linearGradient><filter id="b" x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="7"/></filter></defs>
<g transform="scale(${k}) translate(${-vx} ${-vy})"><rect x="${vx}" y="${vy}" width="${w}" height="${h}" fill="#dfe7ec"/><g fill="#fff" stroke="#fff" stroke-width="3">${near.map(s => `<path d="${P(s.p)}"/>`).join('')}</g>${drawn(true)}<g fill="#435d70" stroke="#435d70" stroke-width="2">${sel.map(s => `<path d="${P(s.p)}"/>`).join('')}</g>${drawn(false)}</g>
<ellipse cx="600" cy="292" rx="42" ry="11" fill="#0a1a30" opacity=".45" filter="url(#b)"/><g transform="translate(525 98) scale(.67)"><path d="M112 288C112 288 16 186 16 110a96 96 0 0 1 192 0c0 76-96 178-96 178z" fill="#435d70" stroke="#fff" stroke-width="14" stroke-linejoin="round"/><path d="M66 156v-52l46-38 46 38v52a7 7 0 0 1-7 7H73a7 7 0 0 1-7-7z" fill="#fff"/><path d="M98 163v-27a14 14 0 0 1 28 0v27z" fill="#435d70"/></g>
<rect width="1200" height="630" fill="url(#g)"/>${names}</svg>`;
    const png = new Resvg(svg, { font: FONT, logLevel: 'off' }).render().asPng(); if (pics.size > 60) pics.delete(pics.keys().next().value); pics.set(a.id, png); return png;
  };
  return { info, picture };
}
