// Starts the database and the app, then opens the browser.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { open } from './db.js';
import { createApp, hash } from './server.js';
import { RIGHTS } from './rights.js';
import { createTunnel } from './tunnel.js';
import { bringIn, KEEP } from './move.js';
import { loadModules, newRights, readState, writeState } from './modules.js';

const win = process.platform === 'win32', exe = win ? '.exe' : '';
const DATA = process.env.FM_DATA || path.join(process.env.LOCALAPPDATA || os.homedir(), 'FonadhooMap');
const BIN = process.env.FM_PG || path.join(import.meta.dirname, '..', 'pgsql', 'bin');
const PGD = path.join(DATA, 'database'), CFG = path.join(DATA, 'config.json');
const run = (f, a) => new Promise((ok, no) => spawn(path.join(BIN, f + exe), a, { stdio: 'ignore' }).once('error', no).once('exit', c => ok(c)));
const free = p => new Promise(r => { const s = net.createServer().once('error', () => r(false)).once('listening', () => s.close(() => r(true))).listen(p, '127.0.0.1'); });
const pick = async p => { while (!await free(p)) p++; return p; };
const browse = u => { if (!process.env.FM_NO_BROWSER) spawn(win ? 'explorer.exe' : 'xdg-open', [u], { stdio: 'ignore', detached: true }).once('error', () => {}).unref(); };

// Tells the launcher that a new version started well, and keeps only recent copies.
function updateWorked() {
  const f = path.join(DATA, 'version.json'); if (!process.env.FM_TRIAL) return;
  const v = JSON.parse(fs.readFileSync(f, 'utf8')); delete v.trial; fs.writeFileSync(f + '.new', JSON.stringify(v)); fs.renameSync(f + '.new', f);
  try {
    const b = path.join(DATA, 'backups'), old = fs.readdirSync(b).map(n => path.join(b, n)).filter(n => /[\\/]before-\d/.test(n)).sort((x, y) => fs.statSync(y).ctimeMs - fs.statSync(x).ctimeMs).slice(2);
    for (const o of old) fs.rmSync(o, { recursive: true, force: true });
    for (const n of fs.readdirSync(path.join(DATA, 'updates'))) if (![v.version, v.previous].includes(n)) fs.rmSync(path.join(DATA, 'updates', n), { recursive: true, force: true });
  } catch (e) { console.error('  Old copies could not be removed: ' + e.message); }
}

// An update of a module is tried once. A copy of the database is made first, and comes back when the module does not start.
const rm = d => fs.rmSync(d, { recursive: true, force: true }), copyOf = T => path.join(DATA, 'backups', `before-${T.id}-${T.version}`);
async function tryModule() {
  const S = readState(DATA), T = S.trial; if (!T) return; if (await run('pg_ctl', ['status', '-D', PGD]) === 0) await run('pg_ctl', ['stop', '-D', PGD, '-m', 'fast', '-w']); const copy = copyOf(T);
  const drop = () => { rm(path.join(DATA, 'modules', T.id, T.version)); delete S.trial; S.failed = { ...S.failed, [T.id]: T.version }; writeState(DATA, S); };
  if (!T.tries) {
    console.log(`  Updating ${T.name} to version ${T.version}. Saving a copy of the database first...`);
    try { rm(copy); rm(copy + '.part'); fs.cpSync(PGD, copy + '.part', { recursive: true }); fs.chmodSync(copy + '.part', 0o700); fs.renameSync(copy + '.part', copy); T.tries = 1; writeState(DATA, S); } catch (e) { console.error('  The copy could not be made, so the update was cancelled. ' + e.message); rm(copy + '.part'); drop(); }
    return;
  }
  console.error(`  ${T.name} ${T.version} did not start. Going back to ${T.previous ?? 'the app without it'}.`);
  // The copy is put beside the database first, so there is a complete database at every moment.
  if (fs.existsSync(copy)) { const back = PGD + '-back', bad = PGD + '-failed-' + Date.now(); rm(back); fs.cpSync(copy, back, { recursive: true }); fs.chmodSync(back, 0o700); fs.renameSync(PGD, bad); fs.renameSync(back, PGD); rm(bad); rm(copy); }
  drop();
}
function moduleWorked(working) {
  const S = readState(DATA); delete S.trial; writeState(DATA, { ...S, working });
  try {
    const b = path.join(DATA, 'backups'); if (fs.existsSync(b)) for (const o of fs.readdirSync(b).filter(n => /^before-[a-z]/.test(n)).map(n => path.join(b, n)).sort((x, y) => fs.statSync(y).ctimeMs - fs.statSync(x).ctimeMs).slice(2)) rm(o);
    // The version in use and the one before it stay.
    const d = path.join(DATA, 'modules'); if (fs.existsSync(d)) for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) { const n = v => v.split('.').reduce((s, x) => s * 1e4 + +x, 0), L = fs.readdirSync(path.join(d, e.name)); for (const v of L.filter(v => v.endsWith('.part'))) rm(path.join(d, e.name, v)); for (const v of L.filter(v => /^[\d.]+$/.test(v)).sort((x, y) => n(y) - n(x)).slice(2)) rm(path.join(d, e.name, v)); }
  } catch (e) { console.error('  Old copies could not be removed: ' + e.message); }
}

let config = {};
const saveConfig = () => { fs.writeFileSync(CFG + '.new', JSON.stringify(config, null, 2), { mode: 0o600 }); fs.renameSync(CFG + '.new', CFG); };
async function main() {
  if (win) process.title = 'LaamuMaps - keep this window open';
  fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
  if (fs.existsSync(CFG)) config = JSON.parse(fs.readFileSync(CFG, 'utf8'));
  const cmd = process.argv[2];
  const STOP = path.join(DATA, 'stop.request'), RUN = path.join(DATA, 'running');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  if (cmd === 'stop') {
    if (!config.port) return;
    fs.writeFileSync(STOP, '');
    for (let i = 0; i < 40 && fs.existsSync(RUN); i++) await wait(500);
    if (await run('pg_ctl', ['status', '-D', PGD]) === 0) await run('pg_ctl', ['stop', '-D', PGD, '-m', 'fast', '-w']);
    fs.rmSync(STOP, { force: true }); return;
  }
  const up = async () => { for (let i = 0; i < 3; i++) { try { return 'setup' in await fetch(`http://127.0.0.1:${config.port}/api/state`, { signal: AbortSignal.timeout(2500) }).then(r => r.json()); } catch { await wait(300); } } return false; };
  if (!cmd && config.port && fs.existsSync(RUN) && await up()) { browse(`http://localhost:${config.port}`); return; }
  fs.rmSync(STOP, { force: true });

  if (cmd !== 'bring-in' && cmd !== 'go-live') console.log('\n  LaamuMaps\n  Starting, please wait...');
  config.dbPassword ??= crypto.randomBytes(24).toString('hex');
  config.port ??= await pick(8080);
  saveConfig();
  const ready = async () => {
    if (!fs.existsSync(path.join(PGD, 'READY'))) {
      if (fs.existsSync(PGD)) fs.renameSync(PGD, PGD + '-unfinished-' + Date.now());
      console.log('  Setting up the database for the first time. This can take a minute.');
      const pw = path.join(DATA, 'pw.tmp'); fs.writeFileSync(pw, config.dbPassword, { mode: 0o600 });
      const r = spawnSync(path.join(BIN, 'initdb' + exe), ['-D', PGD, '-U', 'fonadhoo', '-E', 'UTF8', '--locale=C', '-A', 'scram-sha-256', '--pwfile=' + pw], { encoding: 'utf8' });
      fs.rmSync(pw, { force: true });
      if (r.status !== 0) throw new Error('The database could not be created. ' + (r.error?.message ?? r.stderr ?? '').slice(-600));
      fs.appendFileSync(path.join(PGD, 'postgresql.conf'), "\nlisten_addresses = '127.0.0.1'\nunix_socket_directories = ''\n");
      fs.writeFileSync(path.join(PGD, 'READY'), '1');
    }
    if (!cmd) await tryModule();
    if (await run('pg_ctl', ['status', '-D', PGD]) === 0) config.dbPort = Number(fs.readFileSync(path.join(PGD, 'postmaster.pid'), 'utf8').split('\n')[3]);
    else {
      config.dbPort = await pick(config.dbPort || 5433);
      const c = await run('pg_ctl', ['start', '-w', '-t', '90', '-D', PGD, '-l', path.join(DATA, 'database.log'), '-o', `-p ${config.dbPort}`]);
      if (c !== 0) throw new Error('The database did not start. See ' + path.join(DATA, 'database.log'));
    }
    saveConfig();
    return open({ host: '127.0.0.1', port: config.dbPort, user: 'fonadhoo', password: config.dbPassword, database: 'postgres' });
  };
  const stopDb = async () => { if (await run('pg_ctl', ['status', '-D', PGD]) === 0) await run('pg_ctl', ['stop', '-D', PGD, '-m', 'fast', '-w']); };
  // A move starts with an empty database. What was here before is put aside, and comes back when the move does not work.
  // It stays aside, unless it is only the first copy of this same move, which "laamumap switch" makes again.
  const mark = path.join(DATA, 'brought-in'), again = fs.existsSync(mark), aside = path.join(DATA, `before-move-${Date.now()}`), ALL = ['database', ...KEEP, 'logo.png', 'link.jpg'].map(n => [path.join(DATA, n), path.join(aside, n)]);
  const undo = async () => { await stopDb(); for (const [now, was] of ALL) { rm(now); if (fs.existsSync(was)) fs.renameSync(was, now); } rm(aside); };
  if (cmd === 'bring-in') { await stopDb(); fs.mkdirSync(aside, { mode: 0o700 }); for (const [now, was] of ALL) if (fs.existsSync(now)) fs.renameSync(now, was); }
  let db; try { db = await ready(); } catch (e) { if (cmd === 'bring-in') await undo(); throw e; }
  // Modules that came along from the old server are needed before their tables can be filled.
  if (cmd === 'bring-in') { const from = path.join(process.argv[3] ?? '', 'files', 'modules'); if (fs.existsSync(from)) { rm(path.join(DATA, 'modules')); fs.cpSync(from, path.join(DATA, 'modules'), { recursive: true }); } }
  const version = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'package.json'), 'utf8')).version;
  let modules; try { modules = await loadModules({ db, dataDir: DATA, version }); } catch (e) { if (cmd === 'bring-in') { await db.end(); await undo(); } throw e; }
  if (cmd === 'bring-in' || cmd === 'go-live') {
    let bad = null; try {
      if (cmd === 'go-live') { rm(mark); if (config.waiting) { config.net = config.waiting; delete config.waiting; saveConfig(); } }
      else { const dir = process.argv[3], n = await bringIn({ db, dir, dataDir: DATA, config, saveConfig, version }), z = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')).zone; if (/^[\w+\/-]{1,60}$/.test(z ?? '')) fs.writeFileSync(path.join(DATA, 'zone'), z); console.log(`       ${n.addresses} addresses, ${n.meters} meters, ${n.readings} readings, ${n.users} accounts, ${n.pictures} pictures`); }
    } catch (e) { bad = e; }
    await db.end(); await run('pg_ctl', ['stop', '-D', PGD, '-m', 'fast', '-w']);
    if (cmd === 'bring-in') { if (bad) await undo(); else { fs.writeFileSync(mark, new Date().toISOString()); if (again || !fs.readdirSync(aside).length) rm(aside); } }
    if (bad) throw bad; process.exit(0);
  }
  await newRights(db, RIGHTS); for (const b of modules.broken) console.error(`  Module ${b.name} is not running: ${b.why}`);
  let ending = false;
  const end = async code => { if (ending) return; ending = true; console.log('  Stopping...'); tunnel.stop(); await app.stop(); await db.end(); await run('pg_ctl', ['stop', '-D', PGD, '-m', 'fast', '-w']); fs.rmSync(RUN, { force: true }); process.exit(code === 75 ? 75 : 0); };
  const tunnel = createTunnel({ config, dataDir: DATA });
  const app = createApp({ tunnel, db, config, saveConfig, onStop: end, dataDir: DATA, modules });
  // An update of the main app never leaves a module behind that worked before. The launcher then goes back to the version before.
  if (process.env.FM_TRIAL) { const was = readState(DATA).working, lost = modules.broken.filter(b => was ? was.includes(b.id) : true); if (lost.length) throw Error(`With this update ${lost.map(b => `${b.name} (${b.why})`).join(', ')} would stop working.`); }
  if (cmd === 'reset-admin') {
    const p = crypto.randomBytes(6).toString('hex');
    const [u] = await db.q("SELECT id,username FROM users ORDER BY (rights @> $1) DESC,('people'=ANY(rights)) DESC,active DESC,id LIMIT 1", [RIGHTS]);
    if (!u) console.log('  There is no admin yet. Open LaamuMaps to create one.');
    else {
      await db.q('UPDATE users SET password_hash=$1,must_change_password=true,active=true,by_groups=false,changed=false,rights=(SELECT array_agg(DISTINCT x) FROM unnest(rights||$3::text[]) x) WHERE id=$2', [await hash(p), u.id, RIGHTS]);
      for (const t of ['sessions', 'group_people', 'user_changes', 'user_has']) await db.q(`DELETE FROM ${t} WHERE user_id=$1`, [u.id]);
      console.log(`\n  Username: ${u.username}\n  New temporary password: ${p}\n\n  You will choose your own password when you sign in.`);
    }
    await db.end(); if (!win) process.exit(0);
    console.log('\n  You can close this window.'); await new Promise(r => setTimeout(r, 600000)); return;
  }
  for (let i = 0; i < 12 && !await free(config.port); i++) await new Promise(r => setTimeout(r, 500));
  if (!await free(config.port)) { const p = await pick(config.port + 1); console.log(`  Port ${config.port} is used by another program, so the app is using ${p}.`); config.port = p; saveConfig(); }
  await app.start();
  updateWorked(); moduleWorked(modules.mods.map(m => m.id)); tunnel.start();
  fs.writeFileSync(RUN, String(process.pid));
  setInterval(() => { if (fs.existsSync(STOP)) end(0); }, 700);
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) try { process.on(s, () => end(0)); } catch {}
  const u = `http://localhost:${config.port}`;
  console.log(`  Ready. Open ${u}${win ? '\n\n  Keep this window open while you use the app. Close it to stop.' : ''}`);
  browse(u);
}
main().catch(async e => {
  console.error('\n  The app could not start.\n  ' + e.message);
  try { fs.appendFileSync(path.join(DATA, 'error.log'), new Date().toISOString() + ' ' + e.stack + '\n'); } catch {}
  // A module update that failed: start again, and the version before it comes back.
  if (!process.argv[2] && !process.env.FM_TRIAL && process.env.FM_CAN_UPDATE && readState(DATA).trial?.tries) { await run('pg_ctl', ['stop', '-D', PGD, '-m', 'fast', '-w']); process.exit(75); }
  if (win && !process.env.FM_TRIAL) { console.error('\n  Please send a photo of this window. It closes in 10 minutes.'); await new Promise(r => setTimeout(r, 600000)); }
  process.exit(1);
});
