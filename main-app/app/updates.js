// Updates of the main app and of each module: from the private updates repository on GitHub, or from a ZIP file.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { newer, readState, writeState, wrong, KIT } from './modules.js';
const PUBKEY = fs.readFileSync(path.join(import.meta.dirname, 'update.pub'), 'utf8'), sha = b => crypto.createHash('sha256').update(b).digest('hex');
const V = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/, REPO = /^[\w.-]{1,60}\/[\w.-]{1,100}$/, MAIN = 'fonadhoo-map', MODULE = 'laamumaps-module:'; // the main app keeps its first name, so that 1.9.0 accepts it
export const signed = i => Buffer.from(JSON.stringify([i.app, i.version, i.launcher, Object.entries(i.files).sort((a, b) => a[0] < b[0] ? -1 : 1)]));
const DAY = 864e5;
// The owner's private repository counts as the owner: only that GitHub account can put something there. Set to true to ask for the signature there as well.
const GITHUB_NEEDS_KEY = false;

export function updateRoutes({ on, need, str, q, tx, log, dataDir, config, saveConfig, onStop, host, version, isLocal, check }) {
  const versionFile = path.join(dataDir, 'version.json'), canUpdate = () => !!process.env.FM_CAN_UPDATE;
  const failed = () => { try { return JSON.parse(fs.readFileSync(versionFile, 'utf8')).failed ?? null; } catch { return null; } };
  let updating = false;

  // Looks at a ZIP and says what it is. Nothing is written before everything in it is right.
  function open(zip, trusted) {
    let total = 0, files, info; const not = 'This is not a LaamuMaps update file.';
    try { files = unzipSync(zip, { filter: f => { total += f.originalSize; if (total > 400e6) throw Error('size'); return true; } }); info = JSON.parse(Buffer.from(files['update.json']).toString()); } catch { need(false, not); }
    const id = typeof info?.app === 'string' && info.app.startsWith(MODULE) ? info.app.slice(MODULE.length) : null; need((info?.app === MAIN || id) && V.test(info.version ?? '') && info.files && typeof info.files === 'object', not);
    const names = Object.keys(info.files), folder = id ? 'module/' : 'app/'; need((id ? ['module.json', 'server.js'] : ['start.mjs', 'package.json']).every(n => names.includes(n)), 'The update file is not complete.');
    for (const n of names) { need(/^[\w@.+-]+(\/[\w@.+-]+)*$/.test(n) && !n.split('/').some(x => /^\.+$/.test(x)), 'The update file has a wrong file name in it.'); const f = files[folder + n]; need(f && sha(f) === info.files[n], 'The update file is damaged. Download it again.'); }
    let real = false; try { real = crypto.verify(null, signed(info), PUBKEY, Buffer.from(info.signature ?? '', 'base64')); } catch {}
    need(real || trusted, 'This update file is not signed, so it can only be used on the server computer.', 403);
    return { id, info, names, get: n => files[folder + n] };
  }
  const write = (dir, z) => { const part = dir + '.part'; fs.rmSync(part, { recursive: true, force: true }); for (const n of z.names) { const t = path.join(part, ...n.split('/')); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, z.get(n)); } fs.rmSync(dir, { recursive: true, force: true }); fs.renameSync(part, dir); };
  async function install(zip, user, local, want) {
    need(canUpdate(), 'This copy cannot update itself.', 403); need(!updating, 'An update is already running.', 409); const z = open(zip, local), { id, info } = z; need(!want || want === (id ?? 'main'), 'GitHub sent another file than expected. Try again later.');
    if (id) {
      let man = null; try { man = JSON.parse(Buffer.from(z.get('module.json')).toString()); } catch {} need(man?.id === id && man.version === info.version, 'The update file is not complete.');
      const why = wrong(man, version), now = host.mods.find(m => m.id === id); need(!why, `${man.name} ${man.version} cannot be used here. ${why ?? ''}`); need(!now || newer(man.version, now.man.version), `${man.name}: this file has version ${man.version}. You already have ${now?.man.version}.`);
      updating = true;
      try { write(path.join(dataDir, 'modules', id, man.version), z); await tx(t => log(t, user, 'Module update started', `${man.name}, ${now ? `${now.man.version} to ` : ''}${man.version}`)); const s = readState(dataDir); delete s.failed[id]; writeState(dataDir, { ...s, trial: { id, name: man.name, version: man.version, previous: now?.man.version ?? null, tries: 0 } }); } catch (e) { updating = false; throw e; }
      setTimeout(() => onStop(75), 400); return { module: id, name: man.name, version: man.version };
    }
    need(newer(info.version, version), `This file has version ${info.version}. You already have ${version}.`); need((info.launcher ?? 1) <= 1, 'This update needs a new installer.');
    updating = true;
    try { write(path.join(dataDir, 'updates', info.version), z); await tx(t => log(t, user, 'App update started', `${version} to ${info.version}`)); fs.writeFileSync(versionFile + '.new', JSON.stringify({ version: info.version, previous: version, trial: true })); fs.renameSync(versionFile + '.new', versionFile); } catch (e) { updating = false; throw e; }
    setTimeout(() => onStop(75), 400); return { version: info.version };
  }

  // It replaces the program itself, so it needs a person with the right who types the password again. From another computer it must also carry the maker's signature.
  on('POST', 'update', 'settings', async ({ req, user, body }) => {
    need(canUpdate(), 'This copy cannot update itself.', 403); let pw = ''; try { pw = decodeURIComponent(req.headers['x-password'] ?? ''); } catch {} need(await check(user, pw), 'Your password is not right.');
    return install(body, user, isLocal(req));
  }, 95e6);

  /* ---------- GitHub ---------- */
  let list = null, error = null, at = 0;
  const say = s => s === 401 ? 'GitHub did not accept the key. It may have run out. Make a new one and paste it here.' : s === 403 || s === 404 ? 'GitHub did not show the updates. The key needs the right to read the updates repository.' : `GitHub answered with an error (${s}). Try again later.`;
  async function get(file, limit) {
    const u = config.updates; let r; try { r = await fetch(`${process.env.FM_GITHUB || 'https://api.github.com'}/repos/${u.repo}/contents/${file.split('/').map(encodeURIComponent).join('/')}`, { headers: { Authorization: `Bearer ${u.key}`, Accept: 'application/vnd.github.raw+json', 'User-Agent': 'LaamuMaps', 'X-GitHub-Api-Version': '2022-11-28' }, signal: AbortSignal.timeout(limit) }); } catch { throw Error('GitHub could not be reached. Check the internet of the server.'); }
    if (!r.ok) throw Error(say(r.status)); return Buffer.from(await r.arrayBuffer());
  }
  async function look() {
    const u = config.updates; if (!u?.repo || !u?.key) { list = null; error = null; return; }
    try { const j = JSON.parse((await get('updates.json', 20000)).toString()); need(j && typeof j === 'object' && (!j.main || V.test(j.main.version ?? '')), 'x'); list = j; error = null; } catch (e) { error = e instanceof SyntaxError || e.message === 'x' ? 'The list of updates on GitHub is not complete. Try again later.' : e.message; } at = Date.now();
  }
  // What is newer than what runs here. Every file name comes from the list, so it is checked before it is used.
  const file = x => typeof x?.file === 'string' && /^[\w.-]+(\/[\w.-]+)*\.zip$/.test(x.file) && !x.file.split('/').some(p => /^\.+$/.test(p)) && V.test(x.version ?? '');
  const news = x => (Array.isArray(x.notes) ? x.notes : []).filter(n => typeof n === 'string').slice(0, 12).map(n => n.slice(0, 200));
  const waiting = () => {
    const L = []; if (!list) return L; if (file(list.main) && newer(list.main.version, version)) L.push({ what: 'main', name: 'LaamuMaps', now: version, version: list.main.version, notes: news(list.main) });
    for (const [id, x] of Object.entries(list.modules ?? {})) { if (!/^[a-z][a-z0-9-]{1,30}$/.test(id) || !file(x)) continue; const m = host.mods.find(m => m.id === id), bad = readState(dataDir).failed?.[id]; if (m && !newer(x.version, m.man.version)) continue; const later = newer(x.needs ?? '0.0.0', version) ? `Update LaamuMaps first. It needs ${x.needs}.` : newer(x.kit ?? '0.0.0', KIT) ? 'Update LaamuMaps first.' : bad === x.version ? 'This version was tried and did not start.' : null; L.push({ what: id, name: str(x.name ?? id, 40), now: m?.man.version ?? null, version: x.version, notes: news(x), later }); }
    return L;
  };
  const state = () => ({ repo: config.updates?.repo ?? '', hasKey: !!config.updates?.key, at: at || null, error, list: waiting(), kit: KIT, failed: Object.entries(readState(dataDir).failed ?? {}).map(([id, v]) => ({ id, version: v })) });
  on('GET', 'updates', 'settings', async () => { if (config.updates?.key && Date.now() - at > DAY) await look(); return state(); });
  on('PUT', 'updates', 'settings', async ({ user, body }) => {
    if (body.remove) { delete config.updates; saveConfig(); list = error = null; at = 0; await tx(t => log(t, user, 'Updates from GitHub turned off')); return state(); }
    const repo = str(body.repo, 160).replace(/^https:\/\/github\.com\//, '').replace(/\.git$|\/$/g, ''), key = str(body.key, 300) || config.updates?.key; need(REPO.test(repo), 'Write the updates repository, such as name/LaamuMaps-Updates.'); need(/^[\w-]{20,300}$/.test(key ?? ''), 'Paste the key from GitHub.');
    const was = config.updates; config.updates = { repo, key }; await look(); if (error) { const e = error; config.updates = was; if (!was) delete config.updates; error = null; need(false, e); } saveConfig(); await tx(t => log(t, user, 'Updates from GitHub turned on', repo)); return state();
  });
  on('POST', 'updates/check', 'settings', async () => { need(config.updates?.key, 'Add the key from GitHub first.'); await look(); return state(); });
  on('POST', 'updates/install', 'settings', async ({ user, body }) => {
    need(await check(user, String(body.password ?? '')), 'Your password is not right.'); need(canUpdate(), 'This copy cannot update itself.', 403); need(!updating, 'An update is already running.', 409); await look(); need(!error, error); const w = waiting().find(x => x.what === body.what); need(w, 'This update is already installed.', 409); need(!w.later, w.later);
    let zip; try { zip = await get((body.what === 'main' ? list.main : list.modules[body.what]).file, 15 * 60000); } catch (e) { need(false, e.message, 502); } return install(zip, user, !GITHUB_NEEDS_KEY, body.what);
  });
  // Once a day the server looks by itself. It never installs anything by itself.
  const timer = setInterval(() => { if (Date.now() - at > DAY) look(); }, 36e5); timer.unref(); setTimeout(look, 30000).unref();
  return { failed };
}
