// node tools/isles.mjs <nine-islands folder>  ->  main-app/app/isles.json
// The drawings of nine more islands of Laamu. They hold names of houses, so they are not in this repository: never commit isles.json.
// Only the files named here are read. "PRIVATE names left off.json" stays where it is.
import fs from 'node:fs';
import path from 'node:path';
import { groundOf } from '../main-app/app/islands.js';
import { shoreOf } from '../main-app/app/coast.js';
import { metresPerUnit } from '../main-app/app/public/geo.js';
const dir = path.join(process.argv[2], 'ready'), ring = A => A.map(P => P.map((q, i) => `${i ? 'L' : 'M'}${q.join(' ')}`).join('') + 'Z').join(''), out = [];
for (const n of ['Isdhoo', 'Kalaidhoo', 'Dhabidhoo', 'Maabaidhoo', 'Mundhoo', 'Maamendhoo', 'Hithadhoo', 'Kunahandhoo', 'Maavah']) {
  const G = JSON.parse(fs.readFileSync(path.join(dir, n + '.json'), 'utf8')), r = G.r, u = metresPerUnit(G.place, r.size[0] / 2, r.size[1] / 2);
  // The green edge (e: 2 is no street, see coast.js), the water of the harbours, then the lines of the drawing.
  const lines = [...G.green.map(A => ({ f: '#00a650', e: 2, d: ring(A) })), ...G.harbour.map(P => ({ f: '#c8eaf0', d: ring([P]) })), ...r.background.lines];
  out.push({ name: n, dv: G.dv, file: G.file, place: G.place, cats: r.plots.map(p => p.cat ?? null), r: { size: r.size, plots: r.plots.map(({ cat, water, ...p }) => p), background: { lines, texts: r.background.texts }, shore: { ...shoreOf(G.land, u), e: '' }, draft: true, ground: groundOf(r.plots.map(p => p.points), r.background.lines, u) } });
  console.log(n, r.plots.length, 'plots,', r.plots.filter(p => p.en || p.dv).length, 'names');
}
const to = path.join(import.meta.dirname, '../main-app/app/isles.json'); fs.writeFileSync(to, JSON.stringify({ v: 1, L: out })); console.log(to, Math.round(fs.statSync(to).size / 1024), 'KB');
