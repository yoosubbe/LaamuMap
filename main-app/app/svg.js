// The drawing of Fonadhoo as one SVG file with layers, for Illustrator. Only for people with the right "mapsvg".
// The names of these layers are known to the upload (mapscan.js): it leaves them out, so a changed file can go back into the app.
import { esc } from './share.js';
import { onMap } from './businesses.js';
import { MARKS } from './colors.js';
const n1 = v => +(+v).toFixed(2), path = (P, z) => 'M' + P.map(p => n1(p[0]) + ' ' + n1(p[1])).join('L') + (z ? 'Z' : ''), dhivehi = t => /[\u0780-\u07bf]/.test(t);
const COLOR = { shop: '#bfe0f0', cafe: '#ffd59b', restaurant: '#ffc9a3', other: '#dbe4ea' };
const layer = (name, body) => `<g id="${esc(name).replace(/ /g, '_')}" data-name="${esc(name)}" inkscape:groupmode="layer" inkscape:label="${esc(name)}">\n${body}\n</g>\n`;
const text = (t, x, y, size, o = {}) => t ? `<text transform="translate(${n1(x)} ${n1(y)})${o.a ? ` rotate(${n1(o.a)})` : ''}" font-family="${dhivehi(t) ? 'Faruma' : 'Figtree, Arial, sans-serif'}" font-size="${n1(size)}"${o.bold && !dhivehi(t) ? ' font-weight="600"' : ''} ${o.dy ? ` y="${n1(o.dy)}"` : ''} fill="${o.fill ?? '#231f20'}" text-anchor="${o.at ?? 'middle'}">${esc(t)}</text>` : '';

export function svgRoutes({ on, need, q, tx, log, host, location, coastNow, colors }) {
  on('GET', 'map.svg', 'mapsvg', async ({ user, res }) => {
    const [m] = await q('SELECT id,background b,width::float w,height::float h FROM map_versions WHERE is_current'); need(m && Array.isArray(m.b.lines), 'This map has no drawing.', 404);
    const S = await q('SELECT a.id,a.name_en en,a.name_dv dv,a.place_id g,a.mark st,s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=$1 AND a.drawing_id IS NULL ORDER BY a.id', [m.id]), places = await q('SELECT id,name_en en,name_dv dv,mark st FROM addresses WHERE is_place');
    const box = L => { const X = L.flatMap(s => s.p.map(p => p[0])), Y = L.flatMap(s => s.p.map(p => p[1])), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y); return { w: b - a, x: (a + b) / 2, y: (c + d) / 2 }; }, parts = new Map(); for (const s of S) { const k = s.g ?? s.id; parts.set(k, [...parts.get(k) ?? [], s]); }
    const units = new Map([...S.filter(s => !s.g), ...places].filter(u => parts.has(u.id)).map(u => [u.id, { ...u, ...box(parts.get(u.id)) }])), unitOf = id => units.get(id) ?? units.get(S.find(s => s.id === id)?.g), T = new Map(); for (const t of m.b.texts ?? []) if (t.id && !T.has(t.id)) T.set(t.id, t);
    const K = await colors(), out = [], coast = await coastNow(m.id, S, m.b);
    out.push(layer('Sea and land', `<rect width="${m.w}" height="${m.h}" fill="${K.sea}"/>` + (coast ? [K.deep + ' 520', K.reef + ' 220', K.sand + ' 32'].map(x => x.split(' ')).map(([c, w]) => `<path d="${coast}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`).join('') + `<path d="${coast}" fill="${K.road}" fill-rule="evenodd"/>` : '') + `<g fill="${K.plot}">${S.map(s => `<path d="${path(s.p, true)}"/>`).join('')}</g>`));
    const marked = [...units.values()].filter(u => u.st); if (marked.length) out.push(layer('House marks', Object.entries(MARKS).map(([k, n]) => `<g data-name="${n}" fill="${K[k]}">${marked.filter(u => u.st === k).flatMap(u => parts.get(u.id)).map(s => `<path d="${path(s.p, true)}"/>`).join('')}</g>`).join('\n')));
    // The drawing itself: the same lines, colours and widths as in the file that was uploaded.
    out.push(layer('Map', m.b.lines.map(l => `<path d="${esc(l.d)}"${l.m ? ` transform="matrix(${l.m.join(' ')})"` : ''} fill="${l.f ?? 'none'}"${l.e ? ' fill-rule="evenodd"' : ''}${l.s ? ` stroke="${l.s}" stroke-width="${l.w}"` : ''}/>`).join('\n')));
    out.push(layer('Road names', (await q('SELECT name_en en,name_dv dv,spots s FROM roads WHERE location_id=1 ORDER BY id')).flatMap(r => r.s.map(([x, y, a]) => text(r.en || r.dv, x, y, 5.6, { a, dy: 2, bold: true, fill: '#4a6377' }))).join('\n')));
    out.push(layer('Addresses', [...units.values()].filter(u => u.en || u.dv).map(u => { const t = parts.get(u.id).length === 1 ? T.get(u.id) : null, x = t?.x ?? u.x, y = t?.y ?? u.y, a = (t?.a ?? 0) * 180 / Math.PI, fit = s => Math.min(5.08, u.w * .82 / (s.length * .52)); return `<g id="${u.id}">${text(u.en, x, y, fit(u.en ?? ''), { a, dy: u.dv ? -.6 : 1.6 })}${text(u.dv, x, y, fit(u.dv ?? '') * 1.05, { a, dy: u.en ? 5.4 : 1.6 })}</g>`; }).join('\n')));
    const biz = (await onMap(q, user)).filter(b => unitOf(b.a)).map(b => { const u = unitOf(b.a); return { ...b, x: b.x ?? u?.x, y: b.y ?? u?.y }; }).filter(b => b.x != null);
    out.push(layer('Businesses', biz.map(b => `<g><circle cx="${n1(b.x)}" cy="${n1(b.y)}" r="3.4" fill="${COLOR[b.t]}" stroke="#ffffff" stroke-width="1"/>${text(b.en || b.dv, b.x + 5.4, b.y + 1.6, 4.4, { at: 'start', bold: true })}</g>`).join('\n')));
    // Layers of the modules, such as meters and cables. Each module checks the rights itself.
    for (const L of (await host.ask('svg', { user, q })).flat()) {
      if (!L?.name) continue; const per = new Map(), marks = (L.marks ?? []).map(k => { const u = unitOf(k.house); if (!u) return ''; const i = per.get(u.id) ?? 0; per.set(u.id, i + 1); const y = u.y + 10 + i * 6, x = u.x - 9; return `<g data-house="${esc(k.house)}"><circle cx="${n1(x)}" cy="${n1(y)}" r="1.9" fill="${esc(k.color)}"/>${text(k.text, x + 3.4, y + 1.3, 3.6, { at: 'start' })}</g>`; });
      out.push(layer(L.name, [...marks, ...(L.lines ?? []).map(l => `<path${l.name ? ` data-name="${esc(l.name)}"` : ''} d="${path(l.p)}" fill="none" stroke="${esc(l.color)}" stroke-width="3" stroke-linejoin="round"${l.dash?.length ? ` stroke-dasharray="${l.dash.join(' ')}"` : ''}/>`)].filter(Boolean).join('\n')));
    }
    const name = await location(), svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${m.w}" height="${m.h}" viewBox="0 0 ${m.w} ${m.h}">\n${out.join('')}</svg>\n`;
    await tx(t => log(t, user, 'Map file downloaded'));
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Content-Disposition': `attachment; filename="${name.replace(/[^\w .-]+/g, ' ')} map ${new Date().toISOString().slice(0, 10)}.svg"`, 'Cache-Control': 'no-store' }); res.end(svg); return res;
  });
}
