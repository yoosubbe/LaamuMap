// Finds, starts and connects the modules. What a module may use is described in module-kit/KIT.md.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { readSheet } from 'read-excel-file/node';
import { can, addRights, GROUPS } from './rights.js';
import { workbook } from './xlsx.js';
import { bareJpeg } from './jpeg.js';
import * as geo from './public/geo.js';

const here = import.meta.dirname, json = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
export const KIT = json(path.join(here, 'kit.json')).version;
export const newer = (a, b) => { const [x, y] = [a, b].map(v => String(v).split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const V = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/, ID = /^[a-z][a-z0-9-]{1,30}$/, FILE = /^[\w@.+-]+(\/[\w@.+-]+)*$/;

// Which version of each module runs, and an update that is still being tried.
const stateFile = dataDir => path.join(dataDir, 'modules', 'state.json');
export const readState = dataDir => ({ failed: {}, ...json(stateFile(dataDir)) });
export const writeState = (dataDir, s) => { const f = stateFile(dataDir); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.new', JSON.stringify(s)); fs.renameSync(f + '.new', f); };

// Says what is wrong with a module.json, or null.
export function wrong(m, version) {
  if (!m || !ID.test(m.id ?? '') || !V.test(m.version ?? '') || !V.test(m.kit ?? '') || !V.test(m.needs ?? '')) return 'Its module.json is not complete.';
  if (typeof m.name !== 'string' || !m.name || m.name.length > 40 || typeof m.icon !== 'string') return 'Its module.json has no name or icon.';
  if (!Array.isArray(m.rights) || !m.rights.length || !m.rights.every(r => /^[a-z][\w.-]{1,60}$/.test(r?.key ?? '') && r.name)) return 'Its module.json has no rights.';
  if (!m.rights.some(r => r.key === m.see)) return 'Its module.json does not say which right opens it.';
  if (!Array.isArray(m.addresses ?? []) || ![m.open ?? [], m.offline ?? [], m.folders ?? [], m.also ?? []].every(L => Array.isArray(L) && L.every(f => FILE.test(f)))) return 'Its module.json has a wrong list.';
  if (m.kit.split('.')[0] !== KIT.split('.')[0] || newer(m.kit, KIT)) return `It was made with module kit ${m.kit}. This app has kit ${KIT}.`;
  if (newer(m.needs, version)) return `It needs LaamuMaps ${m.needs} or newer. This is ${version}.`;
  return null;
}

// Every module that is here, with all its versions, the newest first.
export function discover(dataDir, version) {
  const L = new Map(), add = (dir, mine) => { const man = json(path.join(dir, 'module.json')); if (!man || !fs.existsSync(path.join(dir, 'server.js'))) return; const o = L.get(man.id) ?? []; o.push({ dir, man, mine, why: wrong(man, version) }); L.set(man.id, o); };
  const list = d => { try { return fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => path.join(d, e.name)); } catch { return []; } };
  for (const d of list(process.env.FM_MODULES || path.join(here, 'modules'))) add(d, true);
  for (const d of list(path.join(dataDir, 'modules'))) for (const v of list(d)) if (V.test(path.basename(v)) && ID.test(path.basename(d))) add(v, false);
  const failed = readState(dataDir).failed ?? {};
  for (const o of L.values()) { for (const c of o) if (!c.mine && failed[c.man.id] === c.man.version) c.why ??= 'This version did not start.'; o.sort((a, b) => newer(a.man.version, b.man.version) ? -1 : newer(b.man.version, a.man.version) ? 1 : b.mine - a.mine); }
  return L;
}

const HOOKS = ['house', 'map', 'loose', 'counts', 'options', 'saveOptions', 'scan', 'drawing', 'visitors', 'clash'];
export async function loadModules({ db, dataDir, version }) {
  const mods = [], broken = [], trial = readState(dataDir).trial, ORDER = ['meter-reading', 'cables'], rank = id => ORDER.indexOf(id) + 1 || 99;
  const found = [...discover(dataDir, version)].sort((a, b) => rank(a[0]) - rank(b[0]) || (a[0] < b[0] ? -1 : 1));
  for (const [id, C] of found) {
    let ok = false, why = null;
    for (const c of C) {
      if (c.why) { why ??= c.why; continue; }
      try {
        const S = await import(pathToFileURL(path.join(c.dir, 'server.js')).href + `?v=${c.man.version}`); if (typeof S.default !== 'function') throw Error('server.js has no default function.');
        await migrate(db, c); addRights(c.man); mods.push({ id, man: c.man, dir: c.dir, start: S.default, hooks: {} }); ok = true; break;
      } catch (e) {
        why ??= 'It did not start.'; console.error(`  Module ${c.man.name} ${c.man.version}: ${e.stack}`);
        // A new version that does not start: the whole start is undone, so its changes to the database go too.
        if (trial?.id === id && trial.version === c.man.version) throw Object.assign(Error(`${c.man.name} ${c.man.version} did not start. ${e.message}`), { trial: true });
      }
    }
    if (!ok) broken.push({ id, name: C[0].man.name, version: C[0].man.version, why });
  }
  return { mods, broken };
}
async function migrate(db, c) {
  const dir = path.join(c.dir, 'sql'), F = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /^\d{3}\.sql$/.test(f)).sort() : []; if (!F.length) return;
  const have = new Set((await db.q('SELECT name FROM migrations WHERE name LIKE $1', [c.man.id + '/%'])).map(x => x.name));
  for (const f of F) { const n = `${c.man.id}/${f.slice(0, 3)}`; if (!have.has(n)) await db.tx(async t => { await t(fs.readFileSync(path.join(dir, f), 'utf8')); await t('INSERT INTO migrations(name) VALUES($1)', [n]); }); }
}

// Accounts that had every right also get the rights of a new module. Nobody else gets anything.
export async function newRights({ q, tx }, RIGHTS) {
  const known = (await q("SELECT value FROM settings WHERE key='rights_known'"))[0]?.value ?? [], fresh = RIGHTS.filter(r => !known.includes(r)); if (!fresh.length) return;
  await tx(async t => { const base = known.filter(r => RIGHTS.includes(r)); await t('UPDATE users SET rights=rights||$1::text[] WHERE rights @> $2::text[] AND NOT rights && $1::text[]', [fresh, base]); await t("INSERT INTO settings VALUES('rights_known',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [JSON.stringify([...known, ...fresh])]); });
}

// Connects the modules that started with the rest of the app.
export function createHost({ mods, broken, base, trial }) {
  const off = new Set(), ears = new Map(), answers = new Map(), isOn = m => !off.has(m.id) && mods.includes(m), get = id => mods.find(m => m.id === id);
  const host = {
    mods, broken, off, isOn,
    on: () => mods.filter(isOn),
    setOff: L => { off.clear(); for (const id of L ?? []) off.add(id); },
    // Rights of a module that is switched off stay with the person, but do nothing.
    offRights: () => new Set(mods.filter(m => !isOn(m)).flatMap(m => m.man.rights.map(r => r.key))),
    groups: () => GROUPS.map(g => ({ ...g, off: g.module && off.has(g.id) || undefined })),
    // Moving houses would leave things of a missing module behind, so it waits until the module works again.
    whole: () => { base.need(!broken.length, `${broken.map(b => b.name).join(', ')} is not running, so houses cannot be moved or joined now. Look at Settings, Modules.`, 409); },
    // Calls a hook of every module that is switched on, one after the other.
    async ask(name, ...a) { const o = []; for (const m of mods) if (isOn(m) && m.hooks[name]) o.push(await m.hooks[name](...a)); return o.filter(x => x != null); },
    // Runs inside the same change of the database, also for modules that are off, so nothing is left behind.
    async tell(t, event, data) { for (const e of ears.get(event) ?? []) await e(t, data); },
    holds: a => mods.filter(m => m.hooks.holds).map(m => `(${m.hooks.holds(a)})`).join(' OR ') || 'false',
    say: c => { for (const m of mods) { const s = m.hooks.clash?.(c); if (s) return s; } return null; },
  };
  for (const m of [...mods]) {
    const own = new Set(m.man.addresses ?? []), { on, log } = base;
    const add = (method, p, right, fn, raw) => { base.need(right !== undefined, 'A route needs a right.'); on(method, p, right, fn, raw, m); };
    const app = {
      id: m.id, version: m.man.version, dir: m.dir, dataDir: base.dataDir, need: base.need, str: base.str, q: base.q, tx: base.tx, changed: base.changed, setting: base.setting, saveSetting: base.saveSetting, calm: base.calm, ipOf: base.ipOf,
      // New addresses are /api/x/<module>/<path>. The first two modules keep the addresses they had in 1.9.0.
      on: (method, p, right, fn, raw) => { const first = /^[\w-]+/.exec(p)?.[0]; add(method, own.has(first) || own.has(p) ? p : `x/${m.id}/${p}`, right, fn, raw); },
      log: (t, user, action, target, before, after) => log(t, user, action, target, before, after, m.id),
      location: base.location, houses: base.houses, can, readSheet, workbook, bareJpeg, geo,
      hear: (event, fn) => { ears.set(event, [...ears.get(event) ?? [], fn]); }, tell: (t, event, data) => host.tell(t, `${m.id}.${event}`, data),
      answer: (question, fn) => { answers.set(`${m.id}.${question}`, fn); },
      // undefined: the other module is not here, is switched off, or does not know this question.
      ask: async (id, question, user, data) => { const x = get(id), f = answers.get(`${id}.${question}`); return x && isOn(x) && f ? f({ user, data }) : undefined; },
    };
    try { const H = m.start(app) ?? {}; for (const k in H) if (![...HOOKS, 'holds'].includes(k)) throw Error(`"${k}" is not a hook of the module kit.`); m.hooks = H; }
    catch (e) { if (trial?.id === m.id && trial.version === m.man.version) throw Object.assign(Error(`${m.man.name} ${m.man.version} did not start. ${e.message}`), { trial: true }); console.error(`  Module ${m.man.name} ${m.man.version}: ${e.stack}`); mods.splice(mods.indexOf(m), 1); broken.push({ id: m.id, name: m.man.name, version: m.man.version, why: 'It did not start.' }); }
  }
  return host;
}

/* ---------- the files of the modules for the browser ---------- */
const walk = (d, b = '') => { try { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name), b + e.name + '/') : [b + e.name]); } catch { return []; } };
export const filesOf = m => m.files ??= walk(path.join(m.dir, 'public')).filter(f => FILE.test(f)).sort();
export const hashOf = mods => { const h = crypto.createHash('sha256'); for (const m of mods) for (const f of filesOf(m)) h.update(`${m.id}/${f}\0`).update(fs.readFileSync(path.join(m.dir, 'public', ...f.split('/')))).update('\0'); return h.digest('hex'); };
