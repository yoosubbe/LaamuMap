// Chooses which version of the app to run, and goes back to the previous one if an update does not start.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const here = import.meta.dirname, win = process.platform === 'win32';
const DATA = process.env.FM_DATA || path.join(process.env.LOCALAPPDATA || os.homedir(), 'FonadhooMap');
const PG = process.env.FM_PG || path.join(here, 'pgsql', 'bin'), PGD = path.join(DATA, 'database'), CUR = path.join(DATA, 'version.json');
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const write = o => { fs.writeFileSync(CUR + '.new', JSON.stringify(o)); fs.renameSync(CUR + '.new', CUR); };
const newer = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const bundled = path.join(here, 'app'), bv = read(path.join(bundled, 'package.json')).version;
const folder = v => v === bv ? bundled : path.join(DATA, 'updates', v);
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) try { process.on(s, () => {}); } catch {}
let child, again = false; process.on('SIGTERM', () => child?.kill('SIGTERM'));
for (;;) {
  const c = read(CUR); let v = bv;
  if (c?.version && newer(c.version, bv) && fs.existsSync(path.join(folder(c.version), 'start.mjs'))) v = c.version;
  const trial = v !== bv && c.trial, copy = path.join(DATA, 'backups', 'before-' + v);
  if (trial && !fs.existsSync(path.join(copy, 'READY'))) {
    console.log(`\n  Updating to version ${v}. Saving a copy of the database first...`);
    spawnSync(path.join(PG, 'pg_ctl' + (win ? '.exe' : '')), ['stop', '-D', PGD, '-m', 'fast', '-w'], { stdio: 'ignore' });
    fs.rmSync(copy, { recursive: true, force: true });
    try { fs.cpSync(PGD, copy + '.part', { recursive: true }); fs.chmodSync(copy + '.part', 0o700); fs.renameSync(copy + '.part', copy); }
    catch (e) { console.error('  The copy could not be made, so the update was cancelled. ' + e.message); fs.rmSync(copy + '.part', { recursive: true, force: true }); write({ version: c.previous ?? bv, failed: v }); again = true; continue; }
  }
  const code = await new Promise(r => { child = spawn(process.execPath, [path.join(folder(v), 'start.mjs'), ...process.argv.slice(2)], { stdio: process.argv[2] === 'stop' ? 'ignore' : 'inherit', env: { ...process.env, FM_PG: PG, FM_DATA: DATA, FM_CAN_UPDATE: '1', ...(trial && { FM_TRIAL: '1' }), ...(again && { FM_NO_BROWSER: '1' }) } }); child.once('error', () => r(1)).once('exit', x => r(x ?? 1)); });
  if (code === 75) { again = true; continue; }
  if (trial && read(CUR)?.trial) {
    console.error(`\n  Version ${v} did not start. Going back to the previous version.`);
    spawnSync(path.join(PG, 'pg_ctl' + (win ? '.exe' : '')), ['stop', '-D', PGD, '-m', 'fast', '-w'], { stdio: 'ignore' });
    const bad = PGD + '-failed-' + Date.now(); fs.renameSync(PGD, bad); fs.cpSync(copy, PGD, { recursive: true }); fs.chmodSync(PGD, 0o700); fs.rmSync(bad, { recursive: true, force: true });
    fs.rmSync(folder(v), { recursive: true, force: true }); fs.rmSync(copy, { recursive: true, force: true });
    write({ version: c.previous ?? bv, failed: v }); again = true; continue;
  }
  process.exit(code);
}
