// Checks if a module follows the module kit: node module-kit/check.mjs modules/<id>
// Without a name it checks every module. The release tool runs it too, so a module that breaks a rule cannot become an update.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { KIT, HOOKS, newer, wrong } from '../main-app/app/manifest.js';
import { RIGHTS as MAIN } from '../main-app/app/rights.js';
const ROOT = path.join(import.meta.dirname, '..'), PUB = path.join(ROOT, 'main-app/app/public'), read = f => fs.readFileSync(f, 'utf8'), VERSION = JSON.parse(read(path.join(ROOT, 'main-app/app/package.json'))).version;
const kitNames = new Set([...read(path.join(PUB, 'kit.js')).matchAll(/export \{([^}]+)\}/g)].flatMap(m => m[1].split(',').map(s => s.trim()))), CLIENT = /const HOOKS = \[([^\]]+)\]/.exec(read(path.join(PUB, 'mods.js')))[1].match(/\w+/g);
const uiText = read(path.join(PUB, 'ui.js')), icons = new Set([...uiText.slice(uiText.indexOf('const I = {'), uiText.indexOf('export const icon')).matchAll(/[\s,{]([a-z][a-z0-9]*): ?'</g)].map(m => m[1]));
const walk = (d, b = '') => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter(e => !['node_modules', 'tests'].includes(e.name)).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name), b + e.name + '/') : [b + e.name]) : [];
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const purple = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; if (!d || d < .12) return false; const t = (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; return t > 252 && t < 318; };

export function check(dir) {
  const bad = [], note = [], F = walk(dir), has = f => F.includes(f), file = f => read(path.join(dir, f)); let man = null;
  try { man = JSON.parse(file('module.json')); } catch { return { bad: ['module.json is missing or broken.'], note }; }
  const why = wrong(man, VERSION); if (why) bad.push(why); if (man.id !== path.basename(path.resolve(dir))) bad.push(`The folder must have the name of the module, "${man.id}".`);
  if (!bad.length && newer(KIT, man.kit)) note.push(`The kit is now ${KIT}, this module follows ${man.kit}. Read module-kit/CHANGES.md and bring the module up to date.`);
  for (const f of ['server.js', 'public/main.js', 'package.json']) if (!has(f)) bad.push(`${f} is missing.`);
  if (man.icon && !icons.has(man.icon)) bad.push(`There is no icon "${man.icon}".`);
  if (man.tone && !['yellow', 'blue', 'green', 'slate', 'teal', 'orange', 'red'].includes(man.tone)) bad.push(`"${man.tone}" is not a tone. Take yellow, blue, green, slate, teal, orange or red.`);
  const first = ['meter-reading', 'cables'].includes(man.id); // these two are older than the kit and keep their old names
  if (!first) { for (const r of man.rights ?? []) if (!r.key.startsWith(man.id + '.')) bad.push(`The right "${r.key}" must start with "${man.id}.".`); if (man.addresses?.length) bad.push('"addresses" is only for the first two modules.'); }
  const own = new Set((man.rights ?? []).map(r => r.key)), all = new Set([...own, ...MAIN]);
  for (const r of man.rights ?? []) { for (const k of [r.under, ...r.needs ?? [], ...r.brings ?? []].filter(Boolean)) if (!all.has(k)) bad.push(`The right "${r.key}" names "${k}", which does not exist.`); if (r.icon && !icons.has(r.icon)) bad.push(`There is no icon "${r.icon}".`); if (!r.menu && !r.under && !r.hidden && !newer('1.9.0', man.kit)) note.push(`The right "${r.key}" says no button: give it "menu", "under" or "hidden".`); }
  const pack = has('package.json') ? JSON.parse(file('package.json')) : {}, deps = Object.keys(pack.dependencies ?? {}); if (pack.type !== 'module') bad.push('package.json must say "type": "module".'); if (deps.length && !has('package-lock.json')) bad.push('package-lock.json is missing.');
  for (const o of man.open ?? []) if (!has('public/' + o)) bad.push(`The open file ${o} is not in public/.`); else if (/council|meter[ -]?read/i.test(file('public/' + o))) bad.push(`public/${o} is for everyone, so it may not say who reads meters or who owns the map.`);
  for (const f of F.filter(f => /\.m?js$/.test(f) && !/\.min\./.test(f))) {
    const s = file(f), t = bare(s), web = f.startsWith('public/'), r = spawnSync(process.execPath, ['--check', path.join(dir, f)], { encoding: 'utf8' }); if (r.status) bad.push(`${f} has a mistake: ${r.stderr.split('\n').find(l => /Error/.test(l)) ?? ''}`);
    for (const [, names = '', from] of t.matchAll(/^\s*(?:import|export)\s+(?:([^'"();=]*?)\s+from\s+)?['"]([^'"\n]+)['"]/gm)) {
      const own = from.startsWith('.') && walk(dir).includes(path.posix.normalize(path.posix.join(path.posix.dirname(f), from)));
      if (web) { const kit = path.posix.normalize(path.posix.join('m/x', path.posix.dirname(f).replace(/^public\/?/, ''), from)) === 'kit.js'; if (kit) { for (const n of /\{([^}]*)\}/.exec(names)?.[1].split(',').map(x => x.trim().split(/\s+as\s+/)[0]).filter(Boolean) ?? []) if (!kitNames.has(n)) bad.push(`${f} asks for "${n}", which is not in the kit.`); } else if (!own || !path.posix.join(path.posix.dirname(f), from).startsWith('public')) bad.push(`${f} may only import the kit and its own files, not ${from}.`); }
      else if (!own && !from.startsWith('node:') && !deps.some(d => from === d || from.startsWith(d + '/'))) bad.push(`${f} may only import its own files, node: and its own packages, not ${from}.`);
    }
    if (web && /\.(inner|outer)HTML\b|insertAdjacentHTML|document\.write|\beval\(|new Function\(/.test(t)) bad.push(`${f} puts text in as HTML. Use h().`);
    if (web && /(fetch\(|import\(|src: ?|url\()['"`]?https?:/.test(t)) bad.push(`${f} asks another website for something. The browser may only talk to this app.`);
    if (!web && !first && /FROM (users|sessions)\b/i.test(t)) bad.push(`${f} reads accounts from the database. Use the user that every request brings.`);
  }
  const S = F.filter(f => f.startsWith('sql/')).sort(); S.forEach((f, i) => { if (f !== `sql/${String(i + 1).padStart(3, '0')}.sql`) bad.push(`${f}: the files in sql/ are 001.sql, 002.sql and so on.`); const t = file(f).replace(/--.*$/gm, ''); for (const [, n] of t.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(\w+)/gi)) if (!n.startsWith(man.id.replaceAll('-', '_') + '_')) bad.push(`${f}: the table ${n} must start with ${man.id.replaceAll('-', '_')}_.`); if (/\b(DROP (TABLE|COLUMN)|TRUNCATE)\b/i.test(t)) bad.push(`${f} removes data. Nothing is ever deleted by an update.`); });
  for (const f of F.filter(f => /\.(js|css|svg)$/.test(f) && f.startsWith('public/'))) for (const [x] of file(f).matchAll(/#[0-9a-f]{6}\b/gi)) if (purple(x)) bad.push(`${f} has the colour ${x}. No purple.`);
  if (F.some(f => /\.(key|pem)$|^\.env/.test(f))) bad.push('There is a key in the folder. Take it out now.');
  if (!has('CLAUDE.md')) note.push('CLAUDE.md is missing. The chat of this module needs it to find the kit.');
  return { bad: [...new Set(bad)], note, man };
}
export { HOOKS, CLIENT };
if (process.argv[1] === import.meta.filename) {
  const L = process.argv[2] ? [process.argv[2]] : [...fs.readdirSync(path.join(ROOT, 'modules')).map(m => path.join(ROOT, 'modules', m)).filter(d => fs.existsSync(path.join(d, 'module.json'))), path.join(ROOT, 'module-kit/example')]; let n = 0;
  for (const d of L) { const { bad, note, man } = check(d); console.log(`${man?.name ?? d} ${man?.version ?? ''}: ${bad.length ? 'NOT OK' : `follows module kit ${KIT}`}`); for (const b of bad) console.log('  - ' + b); for (const b of note) console.log('  note: ' + b); n += bad.length; }
  process.exit(n ? 1 : 0);
}
