// Puts the rough map of a visitor and all of its pieces together again, and compares it with the whole map of someone who is signed in. node tests/bits.mjs <whole> <rough> <pieces>
import fs from 'node:fs'; import { unpack } from '../main-app/app/public/pack.js';
const [a, b, c] = process.argv.slice(2).map(f => new Uint8Array(fs.readFileSync(f))), W = unpack(a), R = unpack(b), V = new DataView(c.buffer, c.byteOffset), id = new Map(R.shapes.map(s => [s.id, s])), rough = R.shapes.map(s => JSON.stringify(s.p)), out = { n: R.bits.length, got: 0 };
for (let i = 0; i < c.length;) { const n = V.getUint32(i + 10, true), m = unpack(c.slice(i + 14, i + 14 + n)); i += 14 + n; out.got++; for (const s of m.shapes) id.get(s.id).p = s.p; for (const l of m.background.lines) R.background.lines[l.i].d = l.d; for (const l of m.ground) R.ground[l.i].d = l.d; }
const strokes = L => L.flatMap(l => l.d.split('M').slice(1).map(d => [d, l.f, l.s, l.w, l.m, l.e, l.lane].join('|'))).sort().join('\n');
out.shapes = JSON.stringify(W.shapes.map(s => [s.id, s.p])) === JSON.stringify(R.shapes.map(s => [s.id, s.p])); out.lines = strokes(W.background.lines) === strokes(R.background.lines); out.ground = strokes(W.ground) === strokes(R.ground);
out.exact = W.shapes.filter((s, i) => JSON.stringify(s.p) === rough[i]).length; out.all = W.shapes.length; console.log(JSON.stringify(out));
