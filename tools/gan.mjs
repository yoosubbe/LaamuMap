// node --expose-gc tools/gan.mjs <gan-map folder>   ->  main-app/app/gan.json
// The drawing of Gan with its place, its road names, its extra details, and how the plots of the three older drawings become its plots.
// The folder is in the project files, not here: this repository is public. Run it before tools/make_release.sh.
// The file is in .gitignore, and it goes only into the ZIP and the private updates repository.
import fs from 'node:fs';
import path from 'node:path';
import { scan } from '../main-app/app/mapscan.js';
import { groundOf } from '../main-app/app/islands.js';
import { shoreOf } from '../main-app/app/coast.js';
import { onEdge, within } from '../main-app/app/public/cut.js';
import { metresPerUnit, toLl } from '../main-app/app/public/geo.js';
const dir = process.argv[2]; if (!dir) { console.log('node tools/gan.mjs <gan-map folder>'); process.exit(1); }
const read = f => JSON.parse(fs.readFileSync(path.join(dir, 'ready-2', f), 'utf8')), [G] = read('gan.json'), pairs = read('pairs.json').pairs, details = read('details.json'), r = G.r, u = metresPerUnit(G.place, r.size[0] / 2, r.size[1] / 2), mid = P => [0, 1].map(k => Math.round(P.reduce((s, p) => s + p[k], 0) / P.length * 100) / 100);
// Plots with a person's name stay off the map until the owner says so. This stops a release that has one of them.
for (const { plot, words } of read('PRIVATE people.json')) { const p = r.plots[plot], now = `${p.en} ${p.dv}`; if ((p.en || p.dv) && words.some(w => w.length > 2 && now.includes(w))) { console.log(`Plot ${plot} still has a name from the private list. Nothing was made.`); process.exit(1); } }
// Green areas are plots with a colour here. The map shows them as a filled shape under the lines.
// The clean drawing (2.12.0): round corners, no leftover lines, all roads as white areas. The same plots in the same order. "old" says how every plot looked before, so that an installed map finds them again.
const clean = read('clean-2.json'); if (clean.plots.length !== r.plots.length) throw Error('clean.json does not fit gan.json.');
const boxOf = P => [0, 1].map(k => Math.min(...P.map(p => p[k]))).concat([0, 1].map(k => Math.max(...P.map(p => p[k])))), old = r.plots.map(p => [p.points.length, ...[...boxOf(p.points), ...mid(p.points)].map(v => Math.round(v * 100) / 100)]), ink = r.background.lines[0];
r.plots.forEach((p, i) => { p.points = clean.plots[i]; }); r.background.lines = [{ ...ink, d: clean.line }];
// A name that would now stand outside its plot goes to the point inside that is farthest from the edges.
let off = 0; for (const x of r.background.texts) if (x.p >= 0 && !within(r.plots[x.p].points, x.x, x.y)) { const P = r.plots[x.p].points, [a, b, c, d] = boxOf(P); let m = [x.x, x.y, -1]; for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) { const X = a + (c - a) * i / 24, Y = b + (d - b) * j / 24; if (within(P, X, Y)) { const e = onEdge(P, X, Y).d; if (e > m[2]) m = [X, Y, e]; } } [x.x, x.y] = m; off++; } console.log(off, 'names moved into their plots');
const green = r.plots.filter(p => p.fill), lines = [...green.map(p => ({ d: p.points.map((q, i) => `${i ? 'L' : 'M'} ${q.join(' ')}`).join(' ') + ' Z', f: p.fill })), ...r.background.lines.map(l => ({ f: null, s: '#231f20', w: 1, ...l }))];
// The green along the shore, about 14 m wide, cut by the roads and the plots, none at the harbours. The owner chose it. It lies under all lines. e: 2 means: the way to a house may cross it.
const shoreG = read('green.json'), pathOf9 = A => A.map(P => P.map((q, i) => `${i ? 'L' : 'M'}${q.join(' ')}`).join('') + 'Z').join('');
// All roads as white areas. They turn the same way round as the other roads.
const turned = P => P.reduce((n, p, i) => { const q = P[(i + 1) % P.length]; return n + p[0] * q[1] - q[0] * p[1]; }, 0) > 0, white = read('clean.json').white.map(A => pathOf9(A.map((P, i) => turned(P) === !i ? P : [...P].reverse()))).join('');
const edge = shoreG.green.map(A => ({ f: green[0].fill, e: 2, d: pathOf9(A) }));
// The green strips on both sides of the main road (2.16.0), as in the owner's own drawing. They lie on the white of the road, so the white is not cut out below them (clean.white is; read('clean.json') has it whole). e: 2: cars cross them at the side streets.
const verge = clean.verge.map(A => ({ f: green[0].fill, e: 2, s: '#231f20', w: 1, d: pathOf9(A) }));
// The three older drawings: a few plots of each are enough to find out which house is which one on an installed map.
const wards = ['Thundi', 'Mathimaradhoo', 'Mukurimagu'].map(name => { const o = scan(fs.readFileSync(path.join(dir, 'ready', name + ' clean.svg'), 'utf8')); return { name, file: name + ' clean.svg', n: o.plots.length, probe: o.plots.map((p, i) => [i, ...mid(p.points)]).filter((_, i) => i % 9 === 0) }; });
for (const p of pairs) if (!(p.old < wards.find(w => w.name === p.ward)?.n) || !r.plots[p.new]) throw Error('The pairs do not fit the older drawings.');
const by = new Map(); for (const o of r.roads) { const k = `${o.en}|${o.dv}`; if (!by.has(k)) by.set(k, { en: o.en || null, dv: o.dv || null, s: [] }); by.get(k).s.push([o.x, o.y, Math.round(o.a * 1800 / Math.PI) / 10]); }
// English names that were written from the Dhivehi: people who may edit names check them in the app.
const conv = new Map(), told = (kind, o) => { if (o.converted && o.en && o.dv) conv.set([kind, o.dv, o.en].join('|'), [kind, o.dv, o.en, o.spelling === 'meaning' ? 'meaning' : 'sound']); };
for (const n of read('names.json')) if (r.plots[n.plot].en === n.en && r.plots[n.plot].dv === n.dv) told('house', n); for (const o of r.roads) told('road', o);
// English names compared with the map of 2023 of the Bureau of Statistics: only the names, nothing else of that map. fixes-2023.json was made by hand after matching the plots.
const fixes = { src: 'map of 2023', L: read('fixes-2023.json') };
const out = { v: 3, clean: 1, verge: [edge.length, verge.length], old, fixes, converted: [...conv.values()], name: G.name, file: 'Gan.svg', place: G.place, r: { size: r.size, plots: r.plots.map(({ fill, en, dv, ...p }) => ({ ...p, en: en || null, dv: dv || null })), background: { lines: [...edge, ...verge, ...lines], texts: r.background.texts }, shore: { ...shoreOf(read('coast.json').land, u), e: '' }, white, draft: shoreG.draft === true, ground: groundOf(r.plots.map(p => p.points), lines, u)?.split('|')[0] + '|' }, roads: [...by.values()], details, wards, pairs: pairs.map(p => [p.new, wards.findIndex(w => w.name === p.ward), p.old, p.kind, p.overlap ?? 0, p.sure ? 1 : 0]) };
const m = toLl(G.place, r.size[0] / 2, r.size[1] / 2); console.log(r.plots.length, 'plots,', green.length, 'green,', out.roads.length, 'roads,', details.length, 'details,', conv.size, 'names to check, middle', m.lat.toFixed(5), m.lng.toFixed(5));
const to = path.join(import.meta.dirname, '../main-app/app/gan.json'); fs.writeFileSync(to, JSON.stringify(out)); console.log(to, Math.round(fs.statSync(to).size / 1024), 'KB');
