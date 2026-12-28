// Finds the number of the meter among the words that were read from a photo.
// last: the reading before. avg: what this meter uses in a month. no: the number of the meter itself, which is never the reading.
const only = t => String(t ?? '').normalize('NFKC').replace(/\s/g, '').replace(/,/g, '.').replace(/(?<=\d)[oO]|[oO](?=\d)/g, '0');
export function numberOf(words, { last = null, avg = null, no = '', water = false } = {}) {
  const W = words.map(w => ({ ...w, t: only(w.t) })).filter(w => /^\.?\d[\d.]*$/.test(w.t) && Math.abs(w.a ?? 0) < .7).sort((a, b) => a.x - b.x), lines = [];
  // Every wheel of a counter can be a word of its own. Words of one height, close together on one line, are one number.
  for (const w of W) { const l = lines.find(l => { const p = l.at(-1), gap = w.x - w.w / 2 - (p.x + p.w / 2), y = p.y + Math.tan(p.w > p.h * 2 ? p.a ?? 0 : 0) * (w.x - p.x); return Math.abs(w.y - y) < Math.max(p.h, w.h) * .55 && w.h / p.h > .6 && w.h / p.h < 1.65 && gap < Math.max(p.h, w.h) * 1.1 && gap > -p.h * .6; }); l ? l.push(w) : lines.push([w]); }
  const own = String(no).replace(/\D/g, ''), C = lines.map(l => ({ t: l.map(w => w.t).join(''), s: Math.min(...l.map(w => w.s)), h: Math.max(...l.map(w => w.h)) })).filter(c => { const d = c.t.replace(/\D/g, ''); return d.length > 2 && d.length < 10 && (c.t.match(/\./g) ?? []).length < 2 && c.s > .4 && !(own.length > 3 && d.length > own.length * .6 && (own.includes(d) || d.includes(own))); }).sort((a, b) => b.h - a.h);
  const tidy = v => String(Math.round(v * 1e4) / 1e4);
  if (last == null) { const c = C[0]; return c && c.s > .8 && !(C[1] && C[1].h > c.h * .8) ? tidy(+c.t) : null; }
  // With the reading before, it is clear where the red wheels start, and a number that cannot be right is not offered.
  const most = last + Math.max((avg ?? 0) * 6, water ? 150 : 2500), want = last + (avg ?? 0);
  for (const c of C) { const n = +c.t, L = (c.t.includes('.') ? [n] : water ? [n, n / 10, n / 100, n / 1000] : [n, n / 10, n / 100]).filter(v => v >= last && v <= most); if (L.length) return tidy(L.sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0]); }
  return null;
}
// The number of the meter itself, for a new one. usual: how long the numbers of the other meters are, the most common first.
export function serialOf(words, usual = []) {
  const C = [];
  for (const w of words) {
    const T = String(w.t ?? '').normalize('NFKC').toUpperCase(), tagged = /(?:\bNO|S\/?N|SERIAL|NUMBER)\s*[.:]*\s*([A-Z0-9][A-Z0-9 -]{4,18})/.exec(T);
    for (const t of new Set([...(tagged ? [tagged[1]] : []), ...T.split(/\s+/)])) { const v = t.replace(/^(NO|S\/?N)[.:]*/, '').replace(/[\s.:-]/g, ''); if (!/^[A-Z0-9]{5,16}$/.test(v) || v.replace(/\D/g, '').length < 5 || /^IEC|^GB|HZ$|KWH/.test(v)) continue; const i = usual.indexOf(v.length); C.push({ v, n: (tagged && tagged[1].replace(/[\s-]/g, '').startsWith(v) ? 3 : 0) + (i === 0 ? 3 : i > 0 ? 2 : 0) + (v.length > 6 ? 1 : 0) + w.s }); }
  }
  C.sort((a, b) => b.n - a.n); return C[0]?.n > 3.6 ? C[0].v : null;
}
