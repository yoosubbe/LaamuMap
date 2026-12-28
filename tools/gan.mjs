// node tools/gan.mjs <gan-map folder>   ->  main-app/app/gan.json
// The three drawings of Gan with their first, rough place. The folder is in the project files, not here: this repository is public.
// Run it before tools/make_release.sh. The file is in .gitignore, and it goes only into the ZIP and the private updates repository.
import fs from 'node:fs';
import path from 'node:path';
import { scan } from '../main-app/app/mapscan.js';
import { fit, toWorld, worldToLl, llToWorld } from '../main-app/app/public/geo.js';
const dir = process.argv[2]; if (!dir) { console.log('node tools/gan.mjs <gan-map folder>'); process.exit(1); }
// W: the place by the open roads. OLD: the first place, by the satellite picture (2.5.0 and 2.6.0). A ward that still lies there is moved by the update.
const read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), W = read('open-map/wards-place-from-roads.json'), OLD = read('satellite/wards-place.json'), UNSURE = ['Mathimaradhoo'];
// UTM zone 43 north to latitude and longitude.
function fromUtm(E, N) {
  const a = 6378137, f = 1 / 298.257223563, k0 = .9996, e2 = f * (2 - f), ep = e2 / (1 - e2), M = N / k0, mu = M / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu), s = Math.sin(p), c = Math.cos(p), t = Math.tan(p) ** 2, C = ep * c * c, n = a / Math.sqrt(1 - e2 * s * s), r = a * (1 - e2) / (1 - e2 * s * s) ** 1.5, D = (E - 500000) / (n * k0);
  return [(p - n * Math.tan(p) / r * (D * D / 2 - (5 + 3 * t + 10 * C - 4 * C * C - 9 * ep) * D ** 4 / 24)) * 180 / Math.PI, 75 + (D - (1 + 2 * t + C) * D ** 3 / 6 + (5 - 2 * C + 28 * t - 3 * C * C + 8 * ep + 24 * t * t) * D ** 5 / 120) / c * 180 / Math.PI];
}
const out = Object.entries(W).map(([name, k]) => {
  const r = scan(fs.readFileSync(path.join(dir, 'ready', name + ' clean.svg'), 'utf8')), [w, h] = r.size, placed = ([kr, ki, tr, ti]) => { const at = (x, y) => llToWorld(...fromUtm(331480 + 10 * (kr * x - ki * y + tr), 217270 - 10 * (ki * x + kr * y + ti))); return fit([[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => [x, y, ...at(x, y)])); };
  const place = placed(k), was = placed(OLD[name]), m = worldToLl(...toWorld(place, w / 2, h / 2)); console.log(name, r.plots.length, 'plots, middle', m.lat.toFixed(5), m.lng.toFixed(5));
  return { name, file: name + ' clean.svg', place, was, unsure: UNSURE.includes(name), r: { size: r.size, plots: r.plots, background: r.background } };
});
const to = path.join(import.meta.dirname, '../main-app/app/gan.json'); fs.writeFileSync(to, JSON.stringify(out)); console.log(to, Math.round(fs.statSync(to).size / 1024), 'KB');
