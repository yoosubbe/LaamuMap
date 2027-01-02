// Moving the whole app to another server: the program, the database, the pictures and the settings.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
export const KEEP = ['photos', 'houses', 'maps', 'requests', 'modules', 'files'];
const HOURS = 24, sha = t => crypto.createHash('sha256').update(t).digest('hex');
// Everything in one stream, in the plain tar format every Linux can open.
async function* tar(items) {
  const head = (n, size, type) => { const b = Buffer.alloc(512), oct = (v, at, len) => b.write(v.toString(8).padStart(len - 1, '0'), at, 'ascii'); b.write(n, 0, 100, 'utf8'); oct(0o644, 100, 8); oct(0, 108, 8); oct(0, 116, 8); oct(size, 124, 12); oct(Math.floor(Date.now() / 1000), 136, 12); b.write('        ', 148); b.write(type, 156); b.write('ustar\0' + '00', 257); let s = 0; for (const x of b) s += x; b.write(s.toString(8).padStart(6, '0') + '\0 ', 148); return b; };
  const fill = n => Buffer.alloc((512 - n % 512) % 512);
  for await (const [name, body] of items) { const n = Buffer.byteLength(name); if (n > 99) { const l = Buffer.from(name + '\0'); yield head('././@LongLink', l.length, 'L'); yield l; yield fill(l.length); } const b = Buffer.isBuffer(body) ? body : Buffer.from(body); yield head(Buffer.from(name).subarray(0, 99).toString(), b.length, '0'); yield b; yield fill(b.length); }
  yield Buffer.alloc(1024);
}
const walk = function* (dir, base = '') { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const n = base ? `${base}/${e.name}` : e.name; if (e.isDirectory()) yield* walk(path.join(dir, e.name), n); else if (e.isFile()) yield n; } };
const id = n => '"' + n.replaceAll('"', '""') + '"';
const tablesOf = t => t("SELECT c.relname n FROM pg_class c JOIN pg_namespace s ON s.oid=c.relnamespace WHERE s.nspname='public' AND c.relkind='r' ORDER BY 1").then(r => r.map(x => x.n));

// Rows travel as the database writes them itself, so every value arrives exactly. That needs the same columns in the same order.
const colsOf = t => t("SELECT table_name t,string_agg(column_name||' '||udt_name,',' ORDER BY ordinal_position) c FROM information_schema.columns WHERE table_schema='public' GROUP BY 1 ORDER BY 1").then(r => r.map(x => `${x.t}: ${x.c}`).join('\n'));

export function createMove({ db, config, saveConfig, dataDir, tunnel, version }) {
  const right = c => { const m = config.move; if (!m || m.until < Date.now()) return false; const a = Buffer.from(sha(c)), b = Buffer.from(m.hash); return a.length === b.length && crypto.timingSafeEqual(a, b); };
  const code = () => { const L = '23456789abcdefghjkmnpqrstuvwxyz'; let s = ''; while (s.length < 16) { const b = crypto.randomBytes(1)[0]; if (b < 248) s += L[b % 31]; } config.move = { hash: sha(s), until: Date.now() + HOURS * 36e5 }; saveConfig(); return s; };
  async function* data() {
    const c = [], out = await db.tx(async t => { await t('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY'); const L = [], counts = {}; for (const n of await tablesOf(t)) { const R = await t(`SELECT whole_row_::text j FROM ${id(n)} whole_row_`); counts[n] = R.length; L.push([`data/db/${n}.jsonl`, Buffer.from(R.map(r => JSON.stringify(r.j)).join('\n'))]); } return { L, counts, cols: await colsOf(t) }; });
    for (const d of KEEP) { const p = path.join(dataDir, d); if (fs.existsSync(p)) for (const f of walk(p)) c.push([`data/files/${d}/${f}`, path.join(p, ...f.split('/'))]); } for (const f of ['logo.png', 'link.jpg', 'mark.png']) if (fs.existsSync(path.join(dataDir, f))) c.push(['data/files/' + f, path.join(dataDir, f)]);
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone; yield ['data/manifest.json', JSON.stringify({ app: 'fonadhoo-map', version, zone, counts: out.counts, cols: out.cols, files: c.length, port: config.port, net: config.net ?? { mode: 'off' }, robot: config.robot, dbPort: config.dbPort })]; yield* out.L; for (const [n, p] of c) yield [n, fs.readFileSync(p)];
  }
  async function* program() { const here = import.meta.dirname; yield ['launch.mjs', fs.readFileSync(path.join(here, 'linux', 'launch.mjs'))]; yield ['laamumap', fs.readFileSync(path.join(here, 'linux', 'laamumap'))]; for (const n of walk(here)) if (!/^bin\/|^node_modules\/@resvg\/resvg-js-win32/.test(n)) yield ['app/' + n, fs.readFileSync(path.join(here, ...n.split('/')))]; }
  const stream = async (res, items) => { res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store, no-transform' }); const z = zlib.createGzip({ level: 5 }); z.pipe(res); const broken = new Promise((_, no) => { res.once('close', () => no(Error('closed'))); z.once('error', no); }); broken.catch(() => {}); try { for await (const b of tar(items)) if (b.length && !z.write(b)) await Promise.race([new Promise(r => z.once('drain', r)), broken]); z.end(); } catch (e) { z.destroy(); res.destroy(); if (e.message !== 'closed') throw e; } };
  // Between these steps nobody can change anything, so nothing written during the move is lost.
  let held = 0; const paused = () => held > Date.now() || !!config.moved;
  async function serve(req, res, url, base) {
    const m = /^\/m\/([\w]{1,40})(?:\/(app|data|hold|release|done))?$/.exec(url.pathname); if (!m) return false; const say = (s, t) => { res.writeHead(s, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(t); return true; }, ok = right(m[1]), what = m[2];
    if (!what) { if (req.method !== 'GET') return say(404, ''); if (!ok) return say(200, 'echo; echo "  This command is too old or not complete. Make a new one in the app: Settings, Move to another server."; echo; exit 1\n'); return say(200, fs.readFileSync(path.join(import.meta.dirname, 'linux', 'install.sh'), 'utf8').replaceAll('{{URL}}', `${base}/m/${m[1]}`).replaceAll('{{VERSION}}', version)); }
    if (!ok) return say(404, 'too old'); if (config.moved && what !== 'done') return say(409, 'already moved');
    if (what === 'app' || what === 'data') { if (req.method !== 'GET') return say(404, ''); await stream(res, what === 'app' ? program() : data()); return true; }
    if (req.method !== 'POST') return say(404, ''); if (what === 'hold') { held = Date.now() + 15 * 60000; return say(200, 'ok'); } if (what === 'release') { held = 0; return say(200, 'ok'); }
    config.moved = { at: Date.now(), net: config.net }; config.net = { mode: 'off', ...(config.net?.host && { host: config.net.host }), ...(config.net?.token && { token: config.net.token }) }; saveConfig(); say(200, 'ok'); setTimeout(() => tunnel.stop(), 1500); return true;
  }
  return { code, serve, paused, moved: () => !!config.moved, back: () => { held = 0; if (config.moved) { delete config.moved; delete config.move; saveConfig(); } } };
}

/* ---------- on the new server ---------- */
export async function bringIn({ db, dir, dataDir, config, saveConfig, version }) {
  const man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')); if (man.app !== 'fonadhoo-map') throw Error('This is not a copy of the map.'); if (man.version !== version) throw Error(`The old server has version ${man.version} and this one ${version}. Update both to the same version first.`);
  await db.tx(async t => {
    await t("SET LOCAL session_replication_role='replica'"); const T = await tablesOf(t), names = Object.keys(man.counts); if (names.slice().sort().join() !== T.slice().sort().join()) throw Error('The two databases do not have the same tables.'); if (man.cols !== await colsOf(t)) throw Error('The two databases do not have the same columns.');
    await t(`TRUNCATE ${T.map(id).join(',')} RESTART IDENTITY CASCADE`);
    for (const n of T) {
      const f = fs.readFileSync(path.join(dir, 'db', n + '.jsonl'), 'utf8'), L = f ? f.split('\n') : []; if (L.length !== man.counts[n]) throw Error(`The copy of ${n} is not complete.`);
      for (let i = 0; i < L.length;) { const part = []; let size = 0; while (i < L.length && part.length < 1000 && size < 8e6) { size += L[i].length; part.push(JSON.parse(L[i++])); } await t(`INSERT INTO ${id(n)} OVERRIDING SYSTEM VALUE SELECT (r).* FROM (SELECT v::${id(n)} r FROM unnest($1::text[]) v OFFSET 0) q`, [part]); }
      const [{ c }] = await t(`SELECT count(*)::int c FROM ${id(n)}`); if (c !== L.length) throw Error(`${n} did not arrive completely.`);
    }
    for (const s of await t("SELECT table_name t,column_name c FROM information_schema.columns WHERE table_schema='public' AND is_identity='YES'")) await t(`SELECT setval(pg_get_serial_sequence($1,$2),coalesce((SELECT max(${id(s.c)}) FROM ${id(s.t)}),0)+1,false)`, [id(s.t), s.c]);
  });
  let n = 0; const from = path.join(dir, 'files'); for (const d of KEEP) { fs.rmSync(path.join(dataDir, d), { recursive: true, force: true }); } if (fs.existsSync(from)) for (const f of walk(from)) { const to = path.join(dataDir, ...f.split('/')); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(from, ...f.split('/')), to); n++; } if (n !== man.files) throw Error('Not all pictures arrived.');
  // The internet address stays off here until the switch, so the two servers never answer at the same time.
  config.port = man.port; config.lan = true; config.net = { mode: 'off' }; config.waiting = man.net; if (man.robot) config.robot = man.robot; else delete config.robot; saveConfig(); return { ...man.counts, pictures: n };
}
