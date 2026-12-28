// Reads an Illustrator (.ai) or PDF file on the server: shapes and texts with their layer. No package needed.
import zlib from 'node:zlib';
const MAX = 150e6, WS = /[\0\t\n\f\r ]/, END = /[\0\t\n\f\r ()<>[\]{}/%]/;
class Name { constructor(n) { this.n = n; } }
class Op { constructor(o) { this.o = o; } }
class Ref { constructor(r) { this.r = r; } }
class Text { constructor(s) { this.s = s; } }

// Reads the values of a PDF one by one.
class Lexer {
  constructor(s, i = 0) { this.s = s; this.i = i; }
  skip() { const s = this.s; for (;;) { while (this.i < s.length && WS.test(s[this.i])) this.i++; if (s[this.i] !== '%') return; while (this.i < s.length && s[this.i] !== '\n' && s[this.i] !== '\r') this.i++; } }
  word() { const a = this.i; while (this.i < this.s.length && !END.test(this.s[this.i])) this.i++; return this.s.slice(a, this.i); }
  next(refs) {
    this.skip(); const s = this.s, c = s[this.i]; if (c === undefined) return undefined;
    if (c === '/') { this.i++; return new Name(this.word().replace(/#([0-9a-f]{2})/gi, (_, x) => String.fromCharCode(parseInt(x, 16)))); }
    if (c === '(') return this.string();
    if (c === '[') { this.i++; const a = []; for (;;) { this.skip(); if (this.i >= s.length) return a; if (s[this.i] === ']') { this.i++; return a; } a.push(this.next(refs)); } }
    if (c === '<' && s[this.i + 1] === '<') { this.i += 2; const d = {}; for (;;) { this.skip(); if (this.i >= s.length) return d; if (s[this.i] === '>') { this.i += 2; return d; } const k = this.next(refs), v = this.next(refs); if (k instanceof Name) d[k.n] = v; } }
    if (c === '<') { const e = s.indexOf('>', this.i), x = s.slice(this.i + 1, e < 0 ? s.length : e).replace(/[^0-9a-f]/gi, ''); this.i = e < 0 ? s.length : e + 1; let o = ''; for (let j = 0; j < x.length; j += 2) o += String.fromCharCode(parseInt((x + '0').slice(j, j + 2), 16)); return new Text(o); }
    if (END.test(c)) { this.i++; return new Op(c); }
    const w = this.word(); if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) { if (refs && /^\d+$/.test(w)) { const m = /^[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+R(?![A-Za-z0-9])/.exec(s.slice(this.i, this.i + 24)); if (m) { this.i += m[0].length; return new Ref(+w); } } return Number(w); }
    return w === 'true' ? true : w === 'false' ? false : w === 'null' ? null : new Op(w);
  }
  string() {
    const s = this.s; let o = '', deep = 1; this.i++;
    for (; this.i < s.length; this.i++) {
      const c = s[this.i]; if (c === '\\') { const n = s[++this.i], q = /^[0-7]{1,3}/.exec(s.slice(this.i, this.i + 3)); if (q) { o += String.fromCharCode(parseInt(q[0], 8) & 255); this.i += q[0].length - 1; } else if (n === '\r') { if (s[this.i + 1] === '\n') this.i++; } else if (n !== '\n') o += { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }[n] ?? n; continue; }
      if (c === '(') deep++; if (c === ')' && !--deep) { this.i++; break; } o += c;
    } return new Text(o);
  }
}

class Pdf {
  constructor(buf) {
    this.buf = buf; const s = this.s = buf.toString('latin1'), re = /(\d+)[ \r\n\t]+\d+[ \r\n\t]+obj\b/g; this.o = new Map(); this.used = 0; let m; const packs = [];
    while ((m = re.exec(s))) {
      const L = new Lexer(s, re.lastIndex), v = L.next(true); L.skip(); const x = { v, at: null }; if (s.startsWith('stream', L.i)) { let a = L.i + 6; if (s[a] === '\r') a++; if (s[a] === '\n') a++; const n = typeof v?.Length === 'number' ? v.Length : -1; let e = n >= 0 && /^\s*endstream/.test(s.slice(a + n, a + n + 14)) ? a + n : s.indexOf('endstream', a); if (e < 0) e = s.length; x.at = [a, e]; re.lastIndex = e; } else re.lastIndex = Math.max(re.lastIndex, L.i);
      this.o.set(+m[1], x); if (x.at && v?.Type?.n === 'ObjStm') packs.push(x);
    }
    for (const p of packs) { const t = this.data(p), L = new Lexer(t), n = Math.min(+p.v.N || 0, 1e5), at = []; for (let i = 0; i < n; i++) at.push([L.next(), L.next()]); for (const [id, off] of at) if (typeof id === 'number' && !this.o.get(id)?.at) this.o.set(id, { v: new Lexer(t, p.v.First + off).next(true), at: null }); }
  }
  get(v) { for (let i = 0; v instanceof Ref && i < 20; i++) v = this.o.get(v.r)?.v; return v; }
  data(x) {
    let b = this.buf.subarray(...x.at); const f = [this.get(x.v.Filter)].flat().filter(Boolean).map(n => this.get(n).n);
    for (const n of f) { if (n !== 'FlateDecode') throw Error('This file is packed in a way that cannot be read.'); b = zlib.inflateSync(b, { maxOutputLength: MAX - this.used, finishFlush: zlib.constants.Z_SYNC_FLUSH }); this.used += b.length; }
    return b.toString('latin1');
  }
  stream(v) { const x = v instanceof Ref ? this.o.get(v.r) : null; return x?.at ? this.data(x) : ''; }
}

const mul = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];
const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const utf = s => { let o = ''; for (let i = 0; i + 1 < s.length; i += 2) o += String.fromCharCode(s.charCodeAt(i) << 8 | s.charCodeAt(i + 1)); return o; };

function font(pdf, ref) {
  const f = pdf.get(ref) ?? {}, wide = f.Subtype?.n === 'Type0', map = new Map(), W = new Map(), num = s => [...s].reduce((n, c) => n * 256 + c.charCodeAt(0), 0); let dw = 500;
  if (f.ToUnicode) { const L = new Lexer(pdf.stream(f.ToUnicode)); let a = []; for (let v; (v = L.next()) !== undefined;) { if (!(v instanceof Op)) { a.push(v); continue; }
    if (v.o === 'endbfchar') for (let i = 0; i + 1 < a.length; i += 2) if (a[i] instanceof Text && a[i + 1] instanceof Text) map.set(num(a[i].s), utf(a[i + 1].s));
    if (v.o === 'endbfrange') for (let i = 0; i + 2 < a.length; i += 3) { if (!(a[i] instanceof Text) || !(a[i + 1] instanceof Text)) continue; const x = num(a[i].s), y = Math.min(num(a[i + 1].s), x + 65535), z = a[i + 2]; for (let c = x; c <= y; c++) { if (Array.isArray(z)) { if (z[c - x] instanceof Text) map.set(c, utf(z[c - x].s)); } else if (z instanceof Text) { const u = utf(z.s); map.set(c, u.slice(0, -1) + String.fromCharCode(u.charCodeAt(u.length - 1) + c - x)); } } } a = []; } }
  if (wide) { const d = pdf.get([pdf.get(f.DescendantFonts)].flat()[0]) ?? {}, w = pdf.get(d.W) ?? []; dw = d.DW ?? 1000; for (let i = 0; i < w.length;) { const c = w[i], n = pdf.get(w[i + 1]); if (Array.isArray(n)) { n.forEach((v, j) => W.set(c + j, v)); i += 2; } else { for (let j = c; j <= Math.min(n, c + 65535); j++) W.set(j, w[i + 2]); i += 3; } } }
  else (pdf.get(f.Widths) ?? []).forEach((v, i) => W.set((f.FirstChar ?? 0) + i, pdf.get(v)));
  return s => { const o = []; for (let i = 0; i < s.length; i += wide ? 2 : 1) { const c = wide ? s.charCodeAt(i) << 8 | (s.charCodeAt(i + 1) || 0) : s.charCodeAt(i); o.push([map.get(c) ?? (wide ? '' : String.fromCharCode(c)), (W.get(c) ?? dw) / 1000, c === 32 && !wide]); } return o; };
}

// All shapes { layer, parts: [[x, y], ...][], stroke, fill, color } and texts { layer, t, x, y } with the middle of the text. y goes down.
export function readArt(buf) {
  if (buf.subarray(0, 1024).indexOf('%PDF-') < 0) throw Error('This is not an Illustrator or PDF file.');
  const pdf = new Pdf(buf), all = [...pdf.o.values()].map(x => x.v); if (/\/Encrypt[ \r\n]+\d+ \d+ R/.test(pdf.s)) throw Error('This file has a password. Save it without one.');
  const page = all.find(v => v?.Type?.n === 'Page'); if (!page) throw Error('There is no drawing in this file.');
  const up = k => { let p = page; for (let i = 0; p && i < 20; i++) { if (p[k] !== undefined) return pdf.get(p[k]); p = pdf.get(p.Parent); } }, box = up('MediaBox') ?? [0, 0, 1000, 1000], shapes = [], texts = [];
  const run = (src, res, m0, layer0, deep) => {
    const L = new Lexer(src), fonts = new Map(), stack = [], marks = []; let g = { m: m0, sc: '0', fc: '0', f: null, fs: 1, tc: 0, tw: 0, tz: 1, tl: 0, rise: 0 }, a = [], P = [], cur = null, tm = null, tl = null, line = null; const here = () => marks.find(Boolean) ?? layer0;
    const paint = (stroke, fill) => { if (P.length) shapes.push({ layer: here(), parts: P, stroke, fill, color: fill ? g.fc : g.sc }); P = []; cur = null; }, pt = (x, y) => { const [u, v] = at(g.m, x, y); return [u - box[0], box[3] - v]; }, go = (x, y) => (cur ?? (P.push(cur = []), cur)).push(pt(x, y)), close = () => { if (cur?.length) { cur.closed = true; const s = cur[0]; P.push(cur = [s]); } };
    const flush = () => { if (line?.t.trim()) texts.push({ layer: here(), t: line.t.trim(), x: (line.a[0] + line.b[0]) / 2, y: (line.a[1] + line.b[1]) / 2 }); line = null; };
    const say = s => { if (!g.f || !tm) return; for (const [t, w, sp] of g.f(s)) { const mid = at(tm, 0, g.fs * .35), p = pt(...mid); line ??= { t: '', a: p, b: p }; line.t += t; tm = mul([1, 0, 0, 1, (w * g.fs + g.tc + (sp ? g.tw : 0)) * g.tz, 0], tm); line.b = pt(...at(tm, 0, g.fs * .35)); } };
    const move = (x, y) => { flush(); tl = mul([1, 0, 0, 1, x, y], tl ?? [1, 0, 0, 1, 0, 0]); tm = tl; };
    for (let v; (v = L.next()) !== undefined;) {
      if (!(v instanceof Op)) { a.push(v); if (a.length > 60) a.shift(); continue; } const o = v.o, n = a; a = [];
      switch (o) {
        case 'q': stack.push({ ...g }); break; case 'Q': g = stack.pop() ?? g; break; case 'cm': if (n.length === 6) g.m = mul(n, g.m); break;
        case 'm': P = P.filter(p => p.length > 1); P.push(cur = [pt(n[0], n[1])]); break; case 'l': go(n[0], n[1]); break; case 'c': go(n[0], n[1]); go(n[2], n[3]); go(n[4], n[5]); cur.bent = true; break; case 'v': case 'y': go(n[0], n[1]); go(n[2], n[3]); cur.bent = true; break;
        case 're': { const [x, y, w, z] = n; const r = [pt(x, y), pt(x + w, y), pt(x + w, y + z), pt(x, y + z), pt(x, y)]; r.closed = true; P.push(r); cur = null; break; } case 'h': close(); break;
        case 'S': paint(true, false); break; case 's': close(); paint(true, false); break; case 'f': case 'F': case 'f*': paint(false, true); break; case 'B': case 'B*': paint(true, true); break; case 'b': case 'b*': close(); paint(true, true); break; case 'n': P = []; cur = null; break;
        case 'g': case 'rg': case 'k': case 'sc': case 'scn': g.fc = n.filter(x => typeof x === 'number').map(x => x.toFixed(2)).join(' '); break; case 'G': case 'RG': case 'K': case 'SC': case 'SCN': g.sc = n.filter(x => typeof x === 'number').map(x => x.toFixed(2)).join(' '); break;
        case 'BMC': marks.push(null); break; case 'BDC': { let w = null; if (n[0]?.n === 'OC' && n[1] instanceof Name) { const d = pdf.get(pdf.get(res.Properties)?.[n[1].n]), s = pdf.get(d?.Name); if (s instanceof Text) w = s.s.startsWith('\xfe\xff') ? utf(s.s.slice(2)) : s.s; } marks.push(w); break; } case 'EMC': flush(); marks.pop(); break;
        case 'BT': tm = tl = [1, 0, 0, 1, 0, 0]; break; case 'ET': flush(); tm = null; break; case 'Tf': { const k = n[0]?.n; if (!fonts.has(k)) fonts.set(k, font(pdf, pdf.get(res.Font)?.[k])); g.f = fonts.get(k); g.fs = n[1]; break; }
        case 'Tc': g.tc = n[0]; break; case 'Tw': g.tw = n[0]; break; case 'Tz': g.tz = n[0] / 100; break; case 'TL': g.tl = n[0]; break; case 'Td': move(n[0], n[1]); break; case 'TD': g.tl = -n[1]; move(n[0], n[1]); break; case 'Tm': if (n.length === 6) { flush(); tm = tl = n; } break; case 'T*': move(0, -g.tl); break;
        case 'Tj': if (n[0] instanceof Text) say(n[0].s); break; case "'": move(0, -g.tl); if (n[0] instanceof Text) say(n[0].s); break; case '"': g.tw = n[0]; g.tc = n[1]; move(0, -g.tl); if (n[2] instanceof Text) say(n[2].s); break;
        case 'TJ': for (const x of Array.isArray(n[0]) ? n[0] : []) if (x instanceof Text) say(x.s); else if (typeof x === 'number' && tm) tm = mul([1, 0, 0, 1, -x / 1000 * g.fs * g.tz, 0], tm); break;
        case 'Do': { const r = pdf.get(res.XObject)?.[n[0]?.n], x = pdf.get(r); if (x?.Subtype?.n === 'Form' && deep < 8) run(pdf.stream(r), pdf.get(x.Resources) ?? res, mul(pdf.get(x.Matrix) ?? [1, 0, 0, 1, 0, 0], g.m), here(), deep + 1); break; }
        case 'BI': { const e = /[\s]EI(?=\s)/g; e.lastIndex = L.i; const q = e.exec(src); L.i = q ? e.lastIndex : src.length; break; }
      }
    }
  };
  run([page.Contents instanceof Ref && !Array.isArray(pdf.get(page.Contents)) ? page.Contents : pdf.get(page.Contents)].flat().filter(Boolean).map(r => pdf.stream(r)).join('\n'), up('Resources') ?? {}, [1, 0, 0, 1, 0, 0], '', 0);
  return { shapes, texts };
}

/* ---------- what the drawing means ---------- */
const box = P => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of P) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; }, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const off = (p, a, b) => { const u = b[0] - a[0], v = b[1] - a[1], q = u * u + v * v, t = q ? Math.max(0, Math.min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / q)) : 0; return Math.hypot(a[0] + u * t - p[0], a[1] + v * t - p[1]); };
export const away = (p, P) => { let d = 1e9; for (let i = 1; i < P.length; i++) d = Math.min(d, off(p, P[i - 1], P[i])); return d; };
const alike = (a, b) => { const A = a.split(' '), B = b.split(' '); return A.length === B.length && A.every((v, i) => Math.abs(v - B[i]) < .03); };
const LAYER = n => /boundary|legend/i.test(n) ? null : /junction|joint/i.test(n) ? 'junction' : /customer|house|drop|service/i.test(n) ? 'house' : /\bDP\b|\bCAB\b|cabinet/i.test(n) ? 'dp' : /cable|trunk|feeder/i.test(n) ? 'main' : null;
// Pieces that go on from each other become one line again. A place where three meet stays an end.
function chain(L) {
  const near = .4, ends = []; const node = p => { let i = ends.findIndex(e => dist(e.p, p) < near); if (i < 0) i = ends.push({ p, l: [] }) - 1; return ends[i]; };
  L = L.filter(l => l.p.length > 1); for (const l of L) for (const e of [0, 1]) { const n = node(e ? l.p.at(-1) : l.p[0]); n.l.push(l); }
  const inner = p => L.some(l => dist(l.p[0], p) >= near && dist(l.p.at(-1), p) >= near && away(p, l.p) < near), gone = new Set(), now = l => { while (l.into) l = l.into; return l; };
  for (const n of ends) { if (n.l.length !== 2 || inner(n.p)) continue; const [a, b] = n.l.map(now); if (a === b || a.part !== b.part || a.gap != null && b.gap != null && a.gap !== b.gap) continue; const A = dist(a.p.at(-1), n.p) < near ? a.p : [...a.p].reverse(), B = dist(b.p[0], n.p) < near ? b.p : [...b.p].reverse(); a.p = [...A, ...B.slice(1)]; a.gap ??= b.gap; b.into = a; gone.add(b); }
  return L.filter(l => !gone.has(l)).map(({ part, p, gap }) => ({ part, p, gap: gap ?? null }));
}
export function readCables(buf) {
  const { shapes, texts } = readArt(buf), size = P => { const b = box(P); return [b[2] - b[0], b[3] - b[1], (b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }; let L = []; const dots = [], add = o => { if (!dots.some(q => q.what === o.what && dist([q.x, q.y], [o.x, o.y]) < o.w * .5)) dots.push(o); };
  for (const s of shapes) {
    const k = LAYER(s.layer ?? ''); if (!k) continue; const round = s.parts.filter(p => p.length > 3).map(p => size(p)).filter(q => q[0] > .5 && Math.abs(q[0] / q[1] - 1) < .12);
    if ((k === 'main' || k === 'house') && s.stroke) { for (const p of s.parts) if (p.length > 1 && !p.bent && !p.closed) L.push({ part: k, p }); }
    else if (k === 'junction') for (const [w, , x, y] of round) add({ what: 'junction', x, y, w });
    else if (k === 'dp' && s.fill) for (const [w, , x, y] of round) add({ what: 'dp', planned: /plan/i.test(s.layer), x, y, w, color: s.color });
  }
  if (!L.length) throw Error('No cables were found. The layers must be named "Main Cables" and "Customer Cable".');
  // Planned dots that were cut into thin slices by a gradient: many small pieces of the same colour that together are as large as a dot.
  const plan = dots.find(d => d.planned); if (plan) { const G = []; for (const s of shapes) { if (!s.fill || !alike(s.color, plan.color)) continue; const b = box(s.parts.flat()); if (b[2] - b[0] > plan.w * 1.2 || b[3] - b[1] > plan.w * 1.2) continue; const c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], q = G.find(q => dist([(q.b[0] + q.b[2]) / 2, (q.b[1] + q.b[3]) / 2], c) < plan.w); if (q) { q.b = [Math.min(q.b[0], b[0]), Math.min(q.b[1], b[1]), Math.max(q.b[2], b[2]), Math.max(q.b[3], b[3])]; } else G.push({ b }); } for (const { b } of G) if (Math.abs((b[2] - b[0]) / plan.w - 1) < .15 && Math.abs((b[3] - b[1]) / plan.w - 1) < .15) add({ what: 'dp', planned: true, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, w: plan.w, color: plan.color }); }
  // Each dot gets the number that is written closest to it.
  const marks = texts.filter(t => /^(CAB|DP)\s*\d+|^\d{2,4}\s*-\s*\d{1,3}$/i.test(t.t)), pairs = dots.filter(d => d.what === 'dp').flatMap(d => marks.map(m => ({ d, m, n: dist([d.x, d.y], [m.x, m.y]) }))).filter(p => p.n < p.d.w * 6).sort((a, b) => a.n - b.n), used = new Set(); for (const { d, m } of pairs) if (!d.name && !used.has(m)) { d.name = m.t; used.add(m); }
  const cab = new Set(); for (const c of new Set(dots.filter(d => d.what === 'dp').map(d => d.color))) { const D = dots.filter(d => d.color === c && d.name); if (D.length && D.filter(d => /^CAB/i.test(d.name)).length > D.length / 2) cab.add(c); } for (const d of dots) if (d.what === 'dp' && cab.has(d.color)) d.what = 'cabinet';
  for (const t of texts) { const m = /^(\d{1,2}(?:\.\d+)?)\s*(ft|feet)?$/i.exec(t.t); if (!m || !m[2] && !['main', 'house'].includes(LAYER(t.layer ?? ''))) continue; let b = null, bd = 6; for (const l of L) { const d = away([t.x, t.y], l.p); if (d < bd) { bd = d; b = l; } } if (b) b.gap = Math.round(m[1] * .3048 * 100) / 100; }
  const one = p => p.map(v => Math.round(v * 100) / 100); L = chain(L);
  return { lines: L.map(l => ({ ...l, p: l.p.map(one) })), points: dots.map(({ what, planned, x, y, name }) => ({ what, planned: !!planned, x, y, name: name ?? null })), names: texts.filter(t => /[a-z\u0780-\u07bf]{3}/i.test(t.t)).map(t => [t.t.slice(0, 80), ...one([t.x, t.y])]) };
}
