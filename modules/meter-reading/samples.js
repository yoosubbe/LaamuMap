// The small pictures from the frame with the number that a person confirmed. The owner downloads them to train the reader with.
// They have no house, meter number or name with them, and nothing here can stop a reading from being saved.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { bareJpeg, location } from './kit.js';
const MOST = 3000, BIG = 5e5;

export function sampleRoutes(app) {
  const { on, q, tx, log } = app, dir = path.join(app.files, 'samples'), drop = L => { for (const x of L) fs.rmSync(path.join(dir, x.file), { force: true }); };
  // A number that was corrected later counts as it is now. A reading that waits for checking, or was set aside, is left out.
  const GOOD = `SELECT s.id,s.kind,coalesce(r.value,t.value,s.number)::float number,s.saw::float saw,s.file,s.test,to_char(s.created_at,'YYYY-MM-DD') AS day FROM meter_reading_samples s LEFT JOIN readings r ON r.id=s.id LEFT JOIN meter_reading_tests t ON t.id=s.id WHERE r.id IS NULL OR r.status='accepted'`;
  // body: what the phone sent with the reading. frame: the small picture. saw: what the app read in it.
  async function keep(body) {
    if (!body.frame) return;
    try {
      const jpg = bareJpeg(Buffer.from(String(body.frame), 'base64')); if (!jpg || jpg.length > BIG) return; const saw = /^\d{1,11}(\.\d{1,4})?$/.test(body.saw ?? '') ? body.saw : null, file = `${body.id}.jpg`;
      const [x] = await q('SELECT r.value,m.kind,false test FROM readings r JOIN meters m ON m.id=r.meter_id WHERE r.id=$1 UNION ALL SELECT t.value,m.kind,true FROM meter_reading_tests t JOIN meters m ON m.id=t.meter_id WHERE t.id=$1', [body.id]); if (x?.value == null) return;
      if (!(await q('INSERT INTO meter_reading_samples(id,kind,number,saw,file,test) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING 1', [body.id, x.kind, x.value, saw, file, x.test])).length) return;
      fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, file), jpg); drop(await q('DELETE FROM meter_reading_samples WHERE id IN (SELECT id FROM meter_reading_samples ORDER BY created_at DESC OFFSET $1) RETURNING file', [MOST]));
    } catch (e) { console.error('Picture for training:', e.message); }
  }
  on('GET', 'samples', 'settings', async () => Object.fromEntries((await q(`SELECT kind,count(*)::int n,count(saw)::int seen,count(*) FILTER (WHERE saw=number)::int good FROM (${GOOD}) x GROUP BY 1`)).map(({ kind, ...x }) => [kind, x])));
  on('GET', 'samples.zip', 'settings', async ({ user, res }) => {
    const L = (await q(`${GOOD} ORDER BY s.created_at,s.id`)).filter(x => fs.existsSync(path.join(dir, x.file))).map((x, i) => ({ ...x, name: `${x.kind}-${String(i + 1).padStart(4, '0')}.jpg` }));
    const list = ['file,meter,number,app read,test mode,date', ...L.map(x => [x.name, x.kind, x.number, x.saw ?? '', x.test ? 'yes' : '', x.day].join(','))].join('\r\n') + '\r\n';
    await tx(t => log(t, user, 'Photos for training downloaded', `${L.length}`));
    res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${location.name} meter photos ${new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10)}.zip"`, 'Cache-Control': 'no-store' });
    // A ZIP without packing (photos are packed already), sent file by file so it needs little memory.
    const ends = []; let at = 0; const send = async b => { at += b.length; if (!res.write(b)) await new Promise(ok => { const go = () => { res.off('drain', go); res.off('close', go); ok(); }; res.on('drain', go); res.on('close', go); }); };
    for (const [name, read] of [['numbers.csv', () => Buffer.from(list)], ...L.map(x => [x.name, () => fs.readFileSync(path.join(dir, x.file))])]) {
      if (res.destroyed) return res; const b = read(), n = Buffer.from(name), h = Buffer.alloc(26); h.writeUInt16LE(20, 0); h.writeUInt16LE(33, 8); h.writeUInt32LE(zlib.crc32(b), 10); h.writeUInt32LE(b.length, 14); h.writeUInt32LE(b.length, 18); h.writeUInt16LE(n.length, 22);
      const end = Buffer.alloc(46); end.writeUInt32LE(0x02014b50, 0); end.writeUInt16LE(20, 4); h.copy(end, 6); end.writeUInt32LE(at, 42); ends.push(end, n); await send(Buffer.concat([Buffer.from('PK\x03\x04'), h, n, b]));
    }
    const from = at, dirs = Buffer.concat(ends), z = Buffer.alloc(22); z.writeUInt32LE(0x06054b50, 0); z.writeUInt16LE(L.length + 1, 8); z.writeUInt16LE(L.length + 1, 10); z.writeUInt32LE(dirs.length, 12); z.writeUInt32LE(from, 16); await send(dirs); res.end(z); return res;
  });
  on('PUT', 'samples', 'settings', async ({ user, body }) => { if (!body.remove) return {}; const L = await tx(async t => { const R = await t('DELETE FROM meter_reading_samples RETURNING file'); await log(t, user, 'Photos for training deleted', `${R.length}`); return R; }); drop(L); return { removed: L.length }; });
  return { keep };
}
