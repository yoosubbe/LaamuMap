// Turns the island SVG into map areas. Visible lines are the plot borders; live text is the names.
import { Resvg } from '@resvg/resvg-js';
const S = 2, STROKE = 3.4; // pixels per point, and how thick borders are drawn while scanning so that small gaps close
const decode = s => s.replace(/&(#x?[\da-f]+|amp|lt|gt|quot|apos);/gi, (_, e) => e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e.toLowerCase()]);
export const areaOf = P => Math.abs(P.reduce((s, p, i) => { const n = P[(i + 1) % P.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2;
export const inside = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
const hull = P => { const s = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = L => { const o = []; for (const p of L) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; }; return [...half(s), ...half(s.reverse())]; };

export function readSize(svg) {
  const m = /<svg\b[^>]*\bviewBox="([^"]+)"/.exec(svg.slice(0, 5000)); if (!m) return null;
  const v = m[1].trim().split(/[\s,]+/).map(Number); return v.length === 4 && v.every(Number.isFinite) && v[2] > 0 && v[3] > 0 ? v : null;
}

function names(svg, ox, oy) {
  const style = {}; for (const m of svg.matchAll(/\.([\w-]+(?:\s*,\s*\.[\w-]+)*)\s*\{([^}]*)\}/g)) { const f = /font-size:\s*([\d.]+)/.exec(m[2]); if (f) for (const c of m[1].split(/\s*,\s*\.?/)) style[c.replace(/^\./, '')] = +f[1]; }
  const out = [];
  for (const m of svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)) {
    const t = decode(m[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim(); if (!t) continue;
    let a = 1, b = 0, c = 0, d = 1, e = 0, f = 0; const mul = (A, B, C, D, E, F) => [a, b, c, d, e, f] = [a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f];
    for (const q of (/transform="([^"]*)"/.exec(m[1])?.[1] ?? '').matchAll(/(\w+)\(([^)]*)\)/g)) { const v = q[2].trim().split(/[\s,]+/).map(Number); if (q[1] === 'translate') mul(1, 0, 0, 1, v[0], v[1] || 0); if (q[1] === 'scale') mul(v[0], 0, 0, v[1] ?? v[0], 0, 0); if (q[1] === 'rotate') { const r = v[0] * Math.PI / 180; mul(Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0); } if (q[1] === 'matrix') mul(...v); }
    const px = +(/font-size[=:]"?\s*([\d.]+)/.exec(m[0])?.[1] ?? (/class="([^"]*)"/.exec(m[0])?.[1] ?? '').split(' ').map(k => style[k]).find(Boolean) ?? 5);
    const X = +(/\bx="([-\d.]+)"/.exec(m[1])?.[1] ?? 0) + t.length * px * .245, Y = +(/\by="([-\d.]+)"/.exec(m[1])?.[1] ?? 0) - px * .3;
    out.push({ t, px: px * Math.hypot(a, b), a: Math.atan2(b, a), x: a * X + c * Y + e - ox, y: b * X + d * Y + f - oy });
  }
  return out;
}

// The visible lines and fills exactly as drawn, for showing on screen.
function lines(src, ox, oy) {
  const o = new Resvg(src, { font: { loadSystemFonts: false }, logLevel: 'off' }).toString(), out = [], st = [[1, 0, 0, 1, -ox, -oy]];
  const at = (s, k) => new RegExp(`\\s${k}="([^"]*)"`).exec(s)?.[1], col = (v, op) => !v || v === 'none' ? null : /^#[\da-f]{6}$/i.test(v) ? v + (op && +op < 1 ? Math.round(op * 255).toString(16).padStart(2, '0') : '') : '#9aa6ac';
  const mul = (m, v) => { if (!v) return m; const n = /matrix\(([^)]*)\)/.exec(v)?.[1].trim().split(/[\s,]+/).map(Number); if (!n) return m; const [a, b, c, d, e, f] = m, [A, B, C, D, E, F] = n; return [a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f]; };
  let skip = 0;
  for (const m of o.matchAll(/<(\/?)(\w+)([^>]*?)(\/?)>/g)) {
    const [, end, tag, at0, self] = m;
    if (['defs', 'clipPath', 'mask', 'pattern'].includes(tag)) { if (end) skip--; else if (!self) skip++; continue; }
    if (skip) continue;
    if (tag === 'g') { if (end) st.pop(); else if (!self) st.push(mul(st.at(-1), at(at0, 'transform'))); continue; }
    if (tag !== 'path' || end) continue;
    const M = mul(st.at(-1), at(at0, 'transform')), d = at(at0, 'd').replace(/-?\d+\.\d{3,}/g, v => String(+(+v).toFixed(2))), f = col(at(at0, 'fill') ?? '#000000', at(at0, 'fill-opacity')), l = col(at(at0, 'stroke'), at(at0, 'stroke-opacity'));
    if (!f && !l) continue;
    const q = { d, f, s: l, w: l ? +(at(at0, 'stroke-width') ?? 1) : 0, ...(at(at0, 'fill-rule') === 'evenodd' && { e: 1 }), ...(M.some((v, i) => Math.abs(v - [1, 0, 0, 1, 0, 0][i]) > 1e-6) && { m: M }) }, z = out.at(-1);
    if (z && !z.f && !f && z.s === q.s && z.w === q.w && !z.m && !q.m) z.d += ' ' + q.d; else out.push(q);
  }
  return out;
}

// Connected runs of pixels, so the whole sheet never has to be in memory.
class Runs {
  constructor() { this.par = []; this.rows = []; this.prev = []; }
  find(i) { while (this.par[i] !== i) i = this.par[i] = this.par[this.par[i]]; return i; }
  row(y, runs) {
    const cur = []; let j = 0;
    for (const [a, b] of runs) {
      const id = this.par.length; this.par.push(id); cur.push([a, b, id]);
      while (j < this.prev.length && this.prev[j][1] < a) j++;
      for (let k = j; k < this.prev.length && this.prev[k][0] <= b; k++) { const p = this.find(this.prev[k][2]), q = this.find(id); if (p !== q) this.par[Math.max(p, q)] = Math.min(p, q); }
    }
    for (const r of cur) this.rows.push([y, r[0], r[1], r[2]]); this.prev = cur;
  }
  groups() { const g = new Map(); for (const [y, a, b, id] of this.rows) { const k = this.find(id); let o = g.get(k); if (!o) g.set(k, o = { runs: [], area: 0, x0: 1e9, x1: -1, y0: y, y1: y }); o.runs.push([y, a, b]); o.area += b - a + 1; if (a < o.x0) o.x0 = a; if (b > o.x1) o.x1 = b; o.y1 = y; } return [...g.values()]; }
}
function trace(o, grow) {
  const p = grow + 2, w = o.x1 - o.x0 + 1 + 2 * p, h = o.y1 - o.y0 + 1 + 2 * p, m = new Uint8Array(w * h);
  // Grow every run by a disc, which puts the border back where the line was.
  for (const [y, a, b] of o.runs) for (let d = -grow; d <= grow; d++) { const e = Math.floor(Math.sqrt(grow * grow - d * d + .5)), r = (y - o.y0 + p + d) * w; m.fill(1, r + a - o.x0 + p - e, r + b - o.x0 + p + e + 1); }
  const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], s = m.indexOf(1), sx = s % w, sy = (s - sx) / w; let x = sx, y = sy, d = 0; const P = [];
  for (let n = 0; n < 4 * w * h; n++) { P.push([x, y]); let i = 0; for (; i < 8; i++) { const q = (d + 5 + i) % 8; if (m[(y + D[q][1]) * w + x + D[q][0]]) { d = q; break; } } if (i === 8) break; x += D[d][0]; y += D[d][1]; if (x === sx && y === sy && P.length > 2) break; }
  return P.map(([x, y]) => [(x + .5 + o.x0 - p) / S, (y + .5 + o.y0 - p) / S]);
}
function simplify(P, eps) {
  const n = P.length; if (n < 5) return P; let far = 0, best = -1; for (let i = 0; i < n; i++) { const d = (P[i][0] - P[0][0]) ** 2 + (P[i][1] - P[0][1]) ** 2; if (d > best) { best = d; far = i; } }
  const keep = new Uint8Array(n + 1), at = i => P[i % n]; keep[0] = keep[far] = keep[n] = 1; const st = [[0, far], [far, n]];
  while (st.length) { const [a, b] = st.pop(), A = at(a), B = at(b), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const q = at(i), d = Math.abs((B[0] - A[0]) * (A[1] - q[1]) - (A[0] - q[0]) * (B[1] - A[1])) / L; if (d > m) { m = d; k = i; } } if (m > eps) { keep[k] = 1; st.push([a, k], [k, b]); } }
  return P.filter((_, i) => keep[i]);
}
const round = P => P.map(p => p.map(v => Math.round(v * 10) / 10));

// The four underground layers of the drawing. They become lines of their own, never houses.
const KINDS = [['electricity', /electric|power ?cable/], ['fiber', /fib(er|re)/], ['water', /water/], ['sewerage', /sew(er|age)/]];
const idOf = a => { const m = /\b(?:data-name|inkscape:label)="([^"]*)"/.exec(a) ?? /\sid="([^"]*)"/.exec(a); return m ? decode(m[1].replace(/_x([\dA-Fa-f]{2,4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16)))).replace(/_\d+_$|_0{4,}\d+_?$/g, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim() : ''; };
const kindOf = n => KINDS.find(k => k[1].test(n.toLowerCase()))?.[0];
// Layers that the app itself puts in the file you download. They are not part of the drawing. One name alone can be a layer of the owner, so three are needed.
export const fileOf = svg => { const m = /<g\b[^>]*\b(?:id|data-name|inkscape:label)="LaamuMaps(?:_x20_|[ _])file(?:_x20_|[ _])(\d{1,9})["_]/i.exec(svg); return m ? Number(m[1]) : null; };
const EXTRA = ['credits', 'split lines', 'sea and land', 'house marks', 'road names', 'addresses', 'businesses', 'meters'];
function dropExtra(svg) {
  const re = /<!--[\s\S]*?-->|<(\/?)g\b((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g, found = []; let m, depth = 0, cur = null;
  while ((m = re.exec(svg))) { if (m[2] === undefined || m[3]) continue; if (m[1]) { depth--; if (cur && depth === cur.depth) { found.push([cur.start, re.lastIndex]); cur = null; } continue; } if (!cur && depth < 2 && (EXTRA.includes(idOf(m[2]).toLowerCase()) || /^laamumaps file \d+$/i.test(idOf(m[2])))) cur = { depth, start: m.index }; depth++; }
  if (found.length < 3 && fileOf(svg) === null) return svg; let out = '', at = 0; for (const [a, b] of found) { out += svg.slice(at, a); at = b; } return out + svg.slice(at);
}
export function takeLayers(svg) {
  const re = /<!--[\s\S]*?-->|<(\/?)([\w:]+)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g, found = [], groups = []; let m, depth = 0, cur = null;
  while ((m = re.exec(svg))) {
    if (!m[2] || m[2] !== 'g') continue; if (m[4]) continue;
    if (m[1]) { depth--; if (cur && depth === cur.depth) { cur.end = re.lastIndex; found.push(cur); cur = null; } continue; }
    if (!cur) { const n = idOf(m[3]), k = depth < 2 && kindOf(n); if (k) cur = { k, n, depth, start: m.index }; else if (depth < 2 && n) groups.push(n); } depth++;
  }
  if (!found.length) return { rest: svg, lines: [], kinds: [], groups };
  let rest = '', at = 0; for (const f of found) { rest += svg.slice(at, f.start); at = f.end; } rest += svg.slice(at);
  const [ox, oy] = readSize(svg), root = /<svg\b[^>]*>/.exec(svg)[0], defs = [...svg.matchAll(/<defs\b[\s\S]*?<\/defs>/g)].map(x => x[0]).join(''), info = []; let body = '', skipped = 0;
  // Every line gets a number of its own, so that its name and layer are still known after the drawing is flattened. Hidden layers count too.
  for (const f of found) { const st = []; body += svg.slice(f.start, f.end).replace(/<!--[\s\S]*?-->/g, '').replace(/<(text|image|style|foreignObject|script)\b[\s\S]*?(?:\/>|<\/\1>)/g, '').replace(re, (all, end, tag, a, self) => {
    if (tag === 'g') { if (end) st.pop(); else if (!self) st.push(st.length ? idOf(a) : ''); } if (end) return all;
    const keep = a.replace(/\s(?:id|class|style|fill|stroke|stroke-[\w-]+|opacity|display|visibility|clip-path|mask|filter|data-[\w-]+|inkscape:[\w-]+)="[^"]*"/g, '');
    if (!['path', 'line', 'polyline', 'polygon', 'rect', 'circle', 'ellipse', 'use'].includes(tag)) return `<${tag}${keep}${self}>`;
    let n = idOf(a) || st.filter(Boolean).at(-1) || ''; const bare = n.toLowerCase().replace(/[\s\d_-]+/g, ''); if (/^(path|line|polyline|polygon|rect|vector|use|layer)?$/.test(bare) || KINDS.some(k => bare.replace(/(cable|cables|pipe|pipes|network|line|lines|s)$/, '').replace(/^(electric|electricity|fiber|fibre|water|sewer|sewerage|sewage)$/, '') === '')) n = '';
    info.push({ k: f.k, n: n.slice(0, 80) || null }); return `<${tag} id="L${info.length - 1}"${keep}${self}>`;
  }); }
  const flat = new Resvg(`${root}${defs.replace(/<style[\s\S]*?<\/style>/g, '')}<g fill="none" stroke="#000" stroke-width="1">${body}</g></svg>`, { font: { loadSystemFonts: false }, logLevel: 'off' }).toString();
  const mul = (M, v) => { const n = /matrix\(([^)]*)\)/.exec(v ?? '')?.[1].trim().split(/[\s,]+/).map(Number); if (!n) return M; const [a, b, c, d, e, f] = M, [A, B, C, D, E, F] = n; return [a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f]; };
  const attr = (s, k) => new RegExp(`\\s${k}="([^"]*)"`).exec(s)?.[1], st = [{ M: [1, 0, 0, 1, -ox, -oy], id: null }], out = []; let skip = 0;
  for (const t of flat.matchAll(/<(\/?)(\w+)([^>]*?)(\/?)>/g)) {
    const [, end, tag, a, self] = t; if (['defs', 'clipPath', 'mask', 'pattern'].includes(tag)) { if (end) skip--; else if (!self) skip++; continue; } if (skip) continue;
    const id = /^L(\d+)$/.exec(attr(a, 'id') ?? '')?.[1]; if (tag === 'g') { if (end) st.pop(); else if (!self) st.push({ M: mul(st.at(-1).M, attr(a, 'transform')), id: id ?? st.at(-1).id }); continue; }
    if (tag !== 'path' || end) continue; const M = mul(st.at(-1).M, attr(a, 'transform')), i = info[id ?? st.at(-1).id]; if (!i) continue;
    for (const P of flatten(attr(a, 'd') ?? '')) {
      const Q = P.map(([x, y]) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]]), X = Q.map(p => p[0]), Y = Q.map(p => p[1]), big = Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)), shut = Q.length > 3 && Math.hypot(Q[0][0] - Q.at(-1)[0], Q[0][1] - Q.at(-1)[1]) < .01;
      if (big < 1 || shut && big < 30) { skipped++; continue; } out.push({ k: i.k, n: i.n, p: round(thin(Q, .12)) });
    }
  }
  return { rest, lines: out, kinds: [...new Set(found.map(f => f.k))], groups, skipped };
}
function flatten(d) {
  const out = []; let P = null, x = 0, y = 0, sx = 0, sy = 0; const T = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []; let i = 0, c = ''; const n = () => +T[i++];
  while (i < T.length) {
    if (/[A-Za-z]/.test(T[i])) c = T[i++]; else if (!c || c === 'Z') break;
    if (c === 'M') { x = sx = n(); y = sy = n(); out.push(P = [[x, y]]); c = 'L'; } else if (c === 'Z') { if (P && (x !== sx || y !== sy)) P.push([sx, sy]); x = sx; y = sy; }
    else if (c === 'L') P.push([x = n(), y = n()]); else if (c === 'H') P.push([x = n(), y]); else if (c === 'V') P.push([x, y = n()]);
    else if (c === 'C' || c === 'Q') { const q = c === 'C' ? [n(), n(), n(), n(), n(), n()] : (() => { const a = n(), b = n(), e = n(), f = n(); return [x + 2 / 3 * (a - x), y + 2 / 3 * (b - y), e + 2 / 3 * (a - e), f + 2 / 3 * (b - f), e, f]; })(), K = Math.min(40, Math.max(4, Math.ceil(Math.hypot(q[4] - x, q[5] - y) / 6)));
      for (let k = 1; k <= K; k++) { const t = k / K, u = 1 - t; P.push([u ** 3 * x + 3 * u * u * t * q[0] + 3 * u * t * t * q[2] + t ** 3 * q[4], u ** 3 * y + 3 * u * u * t * q[1] + 3 * u * t * t * q[3] + t ** 3 * q[5]]); } x = q[4]; y = q[5]; }
    else break;
  }
  return out.filter(p => p.length > 1);
}
// Leaves out points that lie on a straight part.
function thin(P, eps) {
  const keep = new Uint8Array(P.length), st = [[0, P.length - 1]]; keep[0] = keep[P.length - 1] = 1;
  while (st.length) { const [a, b] = st.pop(), A = P[a], B = P[b], L = Math.hypot(B[0] - A[0], B[1] - A[1]); let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const q = P[i], d = L < 1e-6 ? Math.hypot(q[0] - A[0], q[1] - A[1]) : Math.abs((B[0] - A[0]) * (A[1] - q[1]) - (A[0] - q[0]) * (B[1] - A[1])) / L; if (d > m) { m = d; k = i; } } if (m > eps) { keep[k] = 1; st.push([a, k], [k, b]); } }
  return P.filter((_, i) => keep[i]);
}

export function scan(full, progress = () => {}) {
  const { rest: svg, ...net } = takeLayers(dropExtra(full));
  const box = readSize(svg); if (!box) throw Error('This SVG has no size (viewBox).');
  const [ox, oy, W, H] = box, text = names(svg, ox, oy);
  const base = svg.replace(/<!DOCTYPE[\s\S]*?(?:\]\s*)?>/, '').replace(/<(image|script|foreignObject)\b[^>]*\/>/g, '').replace(/<(image|script|foreignObject|text)\b[\s\S]*?<\/\1>/g, '');
  // Faded and clipped groups can stop the renderer, and do not matter for finding plots.
  const plain = base.replace(/([\s;{"])(?:opacity|clip-path|mask|mix-blend-mode|filter)\s*:\s*[^;}"]+;?/g, '$1').replace(/\s(?:opacity|clip-path|mask|filter)="[^"]*"/g, '');
  const strip = (src, y, h, k) => { const r = new Resvg(src.replace(/(<svg\b[^>]*?)\s+viewBox="[^"]*"([^>]*>)/, (_, a, b) => `${a.replace(/\s(?:width|height)="[^"]*"/g, '')} viewBox="${ox} ${oy + y} ${W} ${h}" width="${Math.round(W * k)}" height="${Math.round(h * k)}"${b.replace(/\s(?:width|height)="[^"]*"/g, '')}`), { background: '#fff', font: { loadSystemFonts: false }, logLevel: 'off' }).render(); return { w: r.width, h: r.height, p: r.pixels }; };
  const thick = plain.replace(/stroke-width\s*:\s*[^;}"]+;?/g, '').replace(/stroke-width="[^"]*"/g, '').replace(/stroke-linecap\s*:\s*[^;}"]+;?/g, '').replace(/<svg\b/, `<svg stroke-width="${STROKE}" stroke-linecap="square"`);
  const free = new Runs(), ST = 400;
  for (let y = 0; y < H; y += ST) {
    const h = Math.min(ST, H - y), { w, h: hh, p } = strip(thick, y, h, S);
    for (let r = 0; r < hh; r++) {
      const F = []; let f = -1, i = r * w * 4;
      for (let x = 0; x <= w; x++, i += 4) {
        let isF = false; if (x < w) { isF = Math.min(p[i], p[i + 1], p[i + 2]) > 235; }
        if (isF) { if (f < 0) f = x; } else if (f >= 0) { F.push([f, x - 1]); f = -1; }
      }
      free.row(Math.round(y * S) + r, F); 
    }
    globalThis.gc?.(); progress(.95 * (y + h) / H);
  }
  const Wp = Math.round(W * S), Hp = Math.round(H * S), px = S * S, plots = [], rings = [];
  for (const o of free.groups()) {
    if (o.area < 60 * px || o.x0 === 0 || o.y0 === 0 || o.x1 >= Wp - 1 || o.y1 >= Hp - 1) continue;
    const hv = areaOf(hull(o.runs.flatMap(([y, a, b]) => [[a, y], [b, y]]))); const full = o.area / hv; if (full < .5) { if (full > .12 && Math.max(o.x1 - o.x0, o.y1 - o.y0) < 500 * S) rings.push(o); continue; }
    const P = round(simplify(trace(o, 3), .45)), A = areaOf(P); if (A < 110) continue;
    plots.push({ points: P, area: A });
  }
  // A frame around other areas, such as the grass around a pitch. It comes last and counts with its whole outline.
  for (const o of rings) { const P = round(simplify(trace(o, 3), .45)), A = areaOf(P); if (A > 400) plots.push({ points: P, area: A, ring: true }); }
  for (const o of plots) { o.fill = '#ffffff'; o.names = []; delete o.samples; }
  const lost = [];
  for (const t of text) { const hit = plots.filter(o => inside(o.points, t.x, t.y)).sort((a, b) => a.area - b.area)[0]; t.p = hit ? plots.indexOf(hit) : -1; if (hit) hit.names.push(t); else if (t.px < 40) lost.push(t.t); }
  for (const o of plots) { const N = o.names.sort((a, b) => a.y - b.y || a.x - b.x).map(t => t.t); o.en = N.filter(t => !/[\u0780-\u07bf]/.test(t)).join(' ') || null; o.dv = N.filter(t => /[\u0780-\u07bf]/.test(t)).join(' ') || null; delete o.names; }
  const r2 = v => Math.round(v * 100) / 100;
  return { size: [W, H], file: fileOf(full), plots, lost, net, background: { lines: lines(base, ox, oy), texts: text.filter(t => t.px < 40).map(t => ({ t: t.t, x: r2(t.x), y: r2(t.y), a: Math.round(t.a * 1e4) / 1e4, s: r2(t.px), p: t.p })) } };
}
const centre = P => { let a = 0, x = 0, y = 0; P.forEach((p, i) => { const n = P[(i + 1) % P.length], c = p[0] * n[1] - n[0] * p[1]; a += c; x += (p[0] + n[0]) * c; y += (p[1] + n[1]) * c; }); return a ? [x / 3 / a, y / 3 / a] : P[0]; };
// Pairs old and new plots by overlap. [dx,dy] moves the old map onto the new one.
export function match(old, fresh, [dx, dy] = [0, 0]) {
  const bb = P => { const X = P.map(p => p[0]), Y = P.map(p => p[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
  const O = old.map(o => { const P = o.points.map(p => [p[0] + dx, p[1] + dy]); return { id: o.id, P, b: bb(P) }; }), N = fresh.map((o, i) => ({ i, P: o.points, b: bb(o.points) })), pairs = [];
  for (const n of N) for (const o of O) {
    const x0 = Math.max(n.b[0], o.b[0]), y0 = Math.max(n.b[1], o.b[1]), x1 = Math.min(n.b[2], o.b[2]), y1 = Math.min(n.b[3], o.b[3]); if (x1 <= x0 || y1 <= y0) continue;
    const X0 = Math.min(n.b[0], o.b[0]), Y0 = Math.min(n.b[1], o.b[1]), X1 = Math.max(n.b[2], o.b[2]), Y1 = Math.max(n.b[3], o.b[3]), K = 26; let I = 0, U = 0;
    for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) { const x = X0 + (a + .5) / K * (X1 - X0), y = Y0 + (b + .5) / K * (Y1 - Y0), p = inside(n.P, x, y), q = inside(o.P, x, y); if (p && q) I++; if (p || q) U++; }
    if (I / U > .15) pairs.push([I / U, n.i, o.id]);
  }
  pairs.sort((a, b) => b[0] - a[0]); const byNew = new Map(), used = new Set(), unsure = [];
  for (const [v, i, id] of pairs) if (!byNew.has(i) && !used.has(id)) { if (v < .3) continue; byNew.set(i, id); used.add(id); if (v < .6) unsure.push(i); }
  return { byNew, unsure: new Set(unsure), gone: old.filter(o => !used.has(o.id)).map(o => o.id) };
}
