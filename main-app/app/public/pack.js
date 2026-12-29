// The map as small as it goes: the same drawing, only its numbers are written another way. The server packs it, the phone unpacks it.
// Every number is written as the step from the one before it, in hundredths. That is a quarter of the text it stands for.
const CMD = 'MLCZ', NUMS = [2, 2, 6, 0], enc = new TextEncoder(), dec = new TextDecoder();
// 5 mm on the ground at most: hundredths of a unit of the drawing.
const Q = 100, hund = v => Math.round(v * Q);
class Out { constructor(n) { this.b = new Uint8Array(n); this.n = 0; } room(k) { if (this.n + k > this.b.length) { const c = new Uint8Array(this.b.length * 2 + k); c.set(this.b); this.b = c; } } all(r) { this.room(r.length); this.b.set(r, this.n); this.n += r.length; } u(v) { this.room(10); while (v > 127) { this.b[this.n++] = v % 128 | 128; v = Math.floor(v / 128); } this.b[this.n++] = v; } s(v) { this.u(v < 0 ? -2 * v - 1 : 2 * v); } }
// Anything else than these four letters is left as it is.
const parts = d => { const L = []; let n = 0; for (const m of d.matchAll(/([MLCZ])([^MLCZ]*)/g)) { const N = m[2].trim() ? m[2].trim().split(/[\s,]+/).map(Number) : [], c = CMD.indexOf(m[1]); if (N.length !== NUMS[c] || N.some(v => !Number.isFinite(v))) return null; n += m[0].length; L.push([c, N]); } return n === d.length ? L : null; };
// Everything of the answer that is a line: where it is, and under which name.
const paths = m => [...Array.isArray(m.background) ? [] : m.background?.lines ?? [], ...m.ground ?? [], ...m.shores ?? []];
// The lines of a drawing stay the same for months, so what was made of them is kept.
const known = new Map();
function pathBytes(d) {
  if (known.has(d)) return known.get(d); let r = null; const L = parts(d);
  if (L && !L.some(([, N]) => N.some(v => hund(v) / Q !== v))) {
    // Runs of the same letter are counted, most lines are only "line to".
    const o = new Out(4096), R = []; let x = 0, y = 0, i = 0; for (const [c] of L) R.at(-1)?.[0] === c ? R.at(-1)[1]++ : R.push([c, 1]); o.u(R.length);
    for (const [c, n] of R) { o.u(n * 4 + c); for (let j = 0; j < n; j++, i++) { const N = L[i][1]; for (let a = 0; a < N.length; a += 2) { const p = hund(N[a]), q = hund(N[a + 1]); o.s(p - x); o.s(q - y); x = p; y = q; } } } r = o.b.slice(0, o.n);
  }
  if (known.size > 2000) known.clear(); known.set(d, r); return r;
}
export function pack(m) {
  const o = new Out(1 << 20); let x = 0, y = 0; const slim = { ...m, shapes: m.shapes.map(({ p, ...s }) => { o.u(p.length); for (const [a, b] of p) { const u = hund(a), v = hund(b); o.s(u - x); o.s(v - y); x = u; y = v; } return s; }) };
  if (!Array.isArray(m.background)) slim.background = { ...m.background, lines: m.background.lines.map(l => ({ ...l })) }; for (const k of ['ground', 'shores']) if (m[k]) slim[k] = m[k].map(l => ({ ...l }));
  for (const l of [...paths(slim), slim]) for (const k of l === slim ? ['coast'] : ['d', 'e']) { if (typeof l[k] !== 'string') continue; const r = pathBytes(l[k]); if (r) { l[k] = 0; o.all(r); } }
  const j = enc.encode(JSON.stringify(slim)), b = new Uint8Array(4 + j.length + o.n); new DataView(b.buffer).setUint32(0, j.length); b.set(j, 4); b.set(o.b.subarray(0, o.n), 4 + j.length); return b;
}
export function unpack(b) {
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0), m = JSON.parse(dec.decode(b.subarray(4, 4 + n))); let i = 4 + n, x = 0, y = 0;
  const u = () => { let v = 0, k = 1, c; do { c = b[i++]; v += (c & 127) * k; k *= 128; } while (c > 127); return v; }, s = () => { const v = u(); return v & 1 ? -(v + 1) / 2 : v / 2; };
  for (const q of m.shapes) { const c = u(), P = q.p = Array(c); for (let k = 0; k < c; k++) { x += s(); y += s(); P[k] = [x / Q, y / Q]; } }
  for (const l of [...paths(m), m]) for (const k of l === m ? ['coast'] : ['d', 'e']) { if (l[k] !== 0) continue; let t = '', x0 = 1e12, y0 = 1e12, x1 = -1e12, y1 = -1e12; x = y = 0; for (let r = u(); r > 0; r--) { const v = u(), c = v & 3, w = NUMS[c]; for (let j = v >> 2; j > 0; j--) { t += CMD[c]; for (let a = 0; a < w; a += 2) { x += s(); y += s(); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; t += (a ? ' ' : '') + x / Q + ' ' + y / Q; } } } l[k] = t; if (k === 'd' && x1 >= x0) l.q = [x0 / Q, y0 / Q, x1 / Q, y1 / Q]; } // q: how far it reaches, so that only what is on the screen is drawn
  return m;
}
