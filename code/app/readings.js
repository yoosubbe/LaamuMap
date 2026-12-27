// Monthly meter readings: saving, checking, history and the Excel file.
import fs from 'node:fs';
import path from 'node:path';
import { workbook } from './xlsx.js';
import { between } from './public/bill.js';
import { okPlace, toLl, distance } from './public/geo.js';
const ZONE = 5 * 3600e3; // Maldives time
export const monthOf = (d = new Date()) => new Date(d.getTime() + ZONE).toISOString().slice(0, 7);
const parse = v => { v = String(v ?? '').trim().replace(',', '.'); return /^\d{1,11}(\.\d{1,4})?$/.test(v) ? v : null; };
const names = 'a.name_en en,a.name_dv dv,a.plot_number n';

// Photos from phones hold the place and the phone's name. Only the picture itself is kept.
export function bareJpeg(b) {
  if (!(b.length > 500 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) return null; const out = [b.subarray(0, 2)]; let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff) { const k = b[i + 1]; if (k === 0xff) { i++; continue; } if (k === 0xda) { out.push(b.subarray(i)); return Buffer.concat(out); } const n = b.readUInt16BE(i + 2); if (n < 2 || i + 2 + n > b.length) return null; if (!(k >= 0xe1 && k <= 0xef && k !== 0xee) && k !== 0xfe) out.push(b.subarray(i, i + 2 + n)); i += 2 + n; }
  return null;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// Readings of one meter, newest first, with everything the history needs.
export const historySql = lim => `SELECT coalesce(json_agg(json_build_object('id',x.id,'m',to_char(x.month,'YYYY-MM'),'v',x.value::float,'at',x.taken_at,'by',x.by,'s',x.status,'late',x.late,'why',x.reason,'lat',x.lat,'lng',x.lng,'nl',x.no_location_reason,'photo',x.photo_file IS NOT NULL,'cb',x.cb,'f',x.flags) ORDER BY x.month DESC,x.taken_at DESC),'[]')
  FROM (SELECT r.*,u.username by,c.username cb FROM readings r JOIN users u ON u.id=r.read_by LEFT JOIN users c ON c.id=r.checked_by WHERE r.meter_id=m.id AND r.status<>'replaced' ORDER BY r.month DESC,r.taken_at DESC LIMIT ${lim}) x`;

export function readingRoutes({ on, need, str, q, tx, log, dataDir, setting }) {
  const dir = path.join(dataDir, 'photos'); fs.mkdirSync(dir, { recursive: true });
  const month = v => { v = v || monthOf(); need(/^20\d\d-(0[1-9]|1[0-2])$/.test(v), 'Choose a month.'); return v + '-01'; };
  // Everything a reader needs for the month, also kept on the phone for work without internet.
  on('GET', 'month', ['read', 'check'], async ({ user, url }) => {
    const M = month(url.searchParams.get('m')), all = await q('SELECT l.meter_id::int id,u.username by,l.own,l.name,l.taken_from f FROM reading_lists l LEFT JOIN users u ON u.id=l.given_by WHERE l.user_id=$1 AND l.month=$2', [user.id, M]), given = all.filter(x => !x.own), own = all.filter(x => x.own);
    const meters = await q(`SELECT m.id::int,m.address_id a,m.kind k,m.label l,m.meter_number no,m.sub,m.fee,r.id r,r.value::float v,r.status s,r.taken_at ra,(r.read_by=$2) me,r.checked_at IS NOT NULL ck,r.was::float was,r.edited_at ea,
        p.value::float lv,to_char(p.month,'YYYY-MM') lm,p.taken_at la,u.avg::float avg,(SELECT count(*)::int FROM readings WHERE meter_id=m.id AND late IS NOT NULL AND status='check') lt
      FROM meters m
      LEFT JOIN LATERAL (SELECT id,value,status,taken_at,read_by,checked_at,was,edited_at FROM counted WHERE meter_id=m.id AND month=$1 ORDER BY (status='check') DESC,taken_at DESC LIMIT 1) r ON true
      LEFT JOIN LATERAL (SELECT value,month,taken_at FROM counted WHERE meter_id=m.id AND month<$1 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1) p ON true
      LEFT JOIN LATERAL (SELECT avg(d) FROM (SELECT value-lag(value) OVER (ORDER BY month) d,month FROM readings WHERE meter_id=m.id AND month<$1 AND status='accepted' ORDER BY month DESC LIMIT 6) x WHERE d>=0) u ON true
      WHERE m.active ORDER BY m.address_id,m.kind,m.id`, [M, user.id]);
    return { month: M.slice(0, 7), meters, given: given.length ? { by: given[0].by, ids: given.map(x => x.id) } : null, own: own.map(x => x.id), lists: Object.values(all.filter(x => x.name).reduce((o, x) => { (o[`${x.own}|${x.name}`] ??= { own: x.own, name: x.name, from: x.f, by: x.by, ids: [] }).ids.push(x.id); return o; }, {})) };
  });
  on('POST', 'readings', 'read', async ({ user, body }) => {
    const id = str(body.id, 40); need(UUID.test(id), 'Bad request.');
    const value = parse(body.value); need(value !== null, 'Write the number on the meter, such as 4512.7.');
    const at = new Date(body.at); need(at.getTime() < Date.now() + 9e5 && at.getTime() > Date.now() - 62 * 864e5, 'The date on this phone is not right. Correct it and try again.');
    const photo = bareJpeg(Buffer.from(String(body.photo ?? ''), 'base64')); need(photo, 'Take a photo of the meter first.');
    const B = body.prev && String(body.prev.value ?? '').trim() ? { id: str(body.prev.id, 40), value: parse(body.prev.value), at: new Date(String(body.prev.date) + 'T12:00:00+05:00') } : null;
    if (B) { need(UUID.test(B.id) && B.value !== null, 'Write the previous reading as a number, such as 4512.7.'); need(!isNaN(B.at) && monthOf(B.at) < monthOf(at) && B.at.getTime() > at.getTime() - 800 * 864e5, 'The previous reading needs a date in an earlier month.'); need(+B.value <= +value, 'The previous reading cannot be higher than this one.'); }
    let lat = null, lng = null, acc = null; const L = body.loc;
    if (L) { [lat, lng, acc] = [L.lat, L.lng, L.acc].map(Number); need(Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && acc >= 0 && acc < 1e6, 'Bad request.'); }
    const why = L ? null : str(body.why, 200) || 'No location';
    const M = monthOf(at) + '-01', file = `${M.slice(0, 7)}/${id}.jpg`; let made = false;
    try {
      return await tx(async t => {
        await t('SELECT pg_advisory_xact_lock($1)', [Number(body.meter) || 0]);
        const [same] = await t('SELECT status,read_by FROM readings WHERE id=$1', [id]); if (same) return { status: same.status, again: true };
        const [m] = await t('SELECT m.*,a.name_en,a.name_dv FROM meters m JOIN addresses a ON a.id=m.address_id WHERE m.id=$1', [Number(body.meter) || 0]); need(m, 'This meter is no longer in the list.', 404);
        const [p] = await t("SELECT value::float v FROM counted WHERE meter_id=$1 AND month<$2 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1", [m.id, M]);
        const [u] = await t("SELECT avg(d)::float a FROM (SELECT value-lag(value) OVER (ORDER BY month) d,month FROM readings WHERE meter_id=$1 AND month<$2 AND status='accepted' ORDER BY month DESC LIMIT 6) x WHERE d>=0", [m.id, M]);
        const flags = []; if (p && +value < p.v) flags.push('lower'); if (p && u.a > 0 && value - p.v > u.a * 3) flags.push('high'); if (!L) flags.push('nolocation');
        // With the map matched to the world, a reading taken far from the house is noticed.
        if (L) { const place = await setting('place'); if (okPlace(place)) { const [s] = await t("SELECT points FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=(SELECT id FROM map_versions WHERE is_current) AND (a.id=$1 OR a.place_id=$1) LIMIT 1", [m.address_id]); if (s) { const X = s.points.map(p => p[0]), Y = s.points.map(p => p[1]), c = toLl(place, (Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2); if (distance(c.lat, c.lng, lat, lng) > 90 + 2 * Math.min(acc, 100)) flags.push('far'); } } }
        if ((await t("SELECT 1 FROM counted WHERE meter_id=$1 AND month=$2 LIMIT 1", [m.id, M])).length) flags.push('second');
        const status = flags.length ? 'check' : 'accepted';
        fs.mkdirSync(path.join(dir, M.slice(0, 7)), { recursive: true }); fs.writeFileSync(path.join(dir, file), photo); made = true;
        await t('INSERT INTO readings(id,meter_id,month,value,photo_file,lat,lng,accuracy_m,no_location_reason,taken_at,read_by,flags,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)', [id, m.id, M, value, file, lat, lng, acc, why, at, user.id, flags, status]);
        if (B && !(await t('SELECT 1 FROM readings WHERE id=$1 OR (meter_id=$2 AND status<>\'replaced\' AND month<$3)', [B.id, m.id, M])).length) await t("INSERT INTO readings(id,meter_id,month,value,no_location_reason,taken_at,read_by,flags,status,late,reason) VALUES($1,$2,$3,$4,'Added later',$5,$6,'{}','check','previous',$7)", [B.id, m.id, monthOf(B.at) + '-01', B.value, B.at, user.id, 'First reading of this meter']);
        await log(t, user, 'Reading saved', `${m.name_en || m.name_dv || 'Plot'}, ${m.kind} ${m.meter_number}`); return { status, flags };
      });
    } catch (e) { if (made) fs.rmSync(path.join(dir, file), { force: true }); throw e; }
  });
  // Readers fix their own number in the same month, until someone has checked it. The first number is kept.
  on('PUT', 'readings/([0-9a-f-]{36})/fix', 'read', async ({ user, m, body }) => {
    const v = parse(body.value); need(v !== null, 'Write the number on the meter, such as 4512.7.'); let photo = null; if (body.photo) { photo = bareJpeg(Buffer.from(String(body.photo), 'base64')); need(photo, 'This photo could not be read. Take it again.'); }
    let file = null; try { return await tx(async t => {
      const [r] = await t('SELECT r.*,m.meter_number,m.kind,a.name_en,a.name_dv FROM readings r JOIN meters m ON m.id=r.meter_id JOIN addresses a ON a.id=m.address_id WHERE r.id=$1', [m[1]]); need(r && r.status !== 'replaced', 'This reading was already changed. Open the list again.', 409); await t('SELECT pg_advisory_xact_lock($1)', [r.meter_id]);
      const [now] = await t('SELECT status,checked_at,value FROM readings WHERE id=$1', [r.id]); need(String(r.read_by) === String(user.id), 'You can only change your own readings.', 403); need(now.status !== 'replaced' && !now.checked_at, 'Someone has already checked this reading. Ask them to change it.', 409); need(!r.late && monthOf(r.taken_at) === monthOf(), 'This month is closed. Ask someone who checks readings.', 409);
      if (+v === +now.value && !photo) return { status: now.status }; const M = monthOf() + '-01', [p] = await t("SELECT value::float v FROM counted WHERE meter_id=$1 AND month<$2 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1", [r.meter_id, M]), [u] = await t("SELECT avg(d)::float a FROM (SELECT value-lag(value) OVER (ORDER BY month) d,month FROM readings WHERE meter_id=$1 AND month<$2 AND status='accepted' ORDER BY month DESC LIMIT 6) x WHERE d>=0", [r.meter_id, M]);
      const flags = r.flags.filter(f => !['lower', 'high'].includes(f)); if (p && +v < p.v) flags.push('lower'); if (p && u.a > 0 && v - p.v > u.a * 3) flags.push('high'); const status = flags.length ? 'check' : 'accepted';
      if (photo) { file = `${M.slice(0, 7)}/${r.id}-${Date.now()}.jpg`; fs.mkdirSync(path.join(dir, M.slice(0, 7)), { recursive: true }); fs.writeFileSync(path.join(dir, file), photo); }
      await t('UPDATE readings SET value=$2,was=CASE WHEN $2::numeric<>value THEN coalesce(was,value) ELSE was END,edited_at=now(),flags=$3,status=$4,photo_file=coalesce($5,photo_file) WHERE id=$1', [r.id, v, flags, status, file]);
      await log(t, user, 'Own reading fixed', `${r.name_en || r.name_dv || 'Plot'}, ${r.kind} ${r.meter_number}`, { value: +now.value }, { value: +v }); return { status, flags };
    }); } catch (e) { if (file) fs.rmSync(path.join(dir, file), { force: true }); throw e; }
  });
  // A month nobody read, or the reading before the first one. It counts once someone with the right approves it.
  const near = async (t, meter, M) => [(await t("SELECT value::float v,to_char(month,'YYYY-MM') AS m FROM counted WHERE meter_id=$1 AND month<$2 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1", [meter, M]))[0], (await t("SELECT value::float v,to_char(month,'YYYY-MM') AS m FROM counted WHERE meter_id=$1 AND month>$2 ORDER BY month,(status='accepted') DESC,taken_at DESC LIMIT 1", [meter, M]))[0]];
  const fits = (v, [a, b]) => { need(!a || +v >= a.v, `The number must be at least ${a?.v}, the reading of ${a?.m}.`); need(!b || +v <= b.v, `The number must be at most ${b?.v}, the reading of ${b?.m}.`); };
  on('POST', 'readings/late', ['read', 'check'], async ({ user, body }) => {
    const id = str(body.id, 40); need(UUID.test(id), 'Bad request.'); const value = parse(body.value); need(value !== null, 'Write the number on the meter, such as 4512.7.');
    const at = new Date(String(body.date) + 'T12:00:00+05:00'); need(!isNaN(at) && at.getTime() < Date.now() + 432e5 && at.getTime() > Date.now() - 1100 * 864e5, 'Choose the date of that reading.');
    const M = monthOf(at) + '-01', reason = str(body.reason, 200) || null; let photo = null; if (body.photo) { photo = bareJpeg(Buffer.from(String(body.photo), 'base64')); need(photo, 'This photo could not be read. Take it again.'); }
    const file = photo ? `${M.slice(0, 7)}/${id}.jpg` : null;
    return tx(async t => {
      await t('SELECT pg_advisory_xact_lock($1)', [Number(body.meter) || 0]); if ((await t('SELECT 1 FROM readings WHERE id=$1', [id])).length) return { again: true };
      const [m] = await t('SELECT m.*,a.name_en,a.name_dv FROM meters m JOIN addresses a ON a.id=m.address_id WHERE m.id=$1', [Number(body.meter) || 0]); need(m, 'This meter is no longer in the list.', 404);
      need(!(await t("SELECT 1 FROM readings WHERE meter_id=$1 AND month=$2 AND status<>'replaced'", [m.id, M])).length, 'This month already has a reading, or one that waits for approval.', 409);
      const N = await near(t, m.id, M); need(M.slice(0, 7) < monthOf(), 'Enter this month in the usual way, with a photo.'); fits(value, N);
      if (photo) { fs.mkdirSync(path.join(dir, M.slice(0, 7)), { recursive: true }); fs.writeFileSync(path.join(dir, file), photo); }
      await t("INSERT INTO readings(id,meter_id,month,value,photo_file,no_location_reason,taken_at,read_by,flags,status,late,reason) VALUES($1,$2,$3,$4,$5,'Added later',$6,$7,'{}','check',$8,$9)", [id, m.id, M, value, file, at, user.id, N[0] ? 'missing' : 'previous', reason]);
      await log(t, user, 'Missing reading added', `${m.name_en || m.name_dv || 'Plot'}, ${m.kind} ${m.meter_number}, ${M.slice(0, 7)}`); return {};
    });
  });
  on('GET', 'readings/([0-9a-f-]{36})/photo', 'meters', async ({ m, res }) => {
    const [r] = await q('SELECT photo_file f FROM readings WHERE id=$1', [m[1]]); const f = r?.f && path.join(dir, r.f); need(f && fs.existsSync(f), 'The photo was not found.', 404);
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600' }); fs.createReadStream(f).pipe(res); return res;
  });
  on('GET', 'meters/(\\d+)', 'meters', async ({ m }) => {
    const [x] = await q(`SELECT m.id::int,m.kind,m.label,m.meter_number number,m.fee,m.address_id a,${names},(${historySql(240)}) h FROM meters m JOIN addresses a ON a.id=m.address_id WHERE m.id=$1`, [m[1]]); need(x, 'Not found.', 404); return x;
  });
  on('GET', 'checks', 'check', ({ url }) => q(`SELECT r.id,to_char(r.month,'YYYY-MM') AS month,r.value::float AS value,r.lat,r.lng,r.accuracy_m acc,r.no_location_reason why,r.taken_at at,r.received_at added,r.flags,r.late,r.reason,r.photo_file IS NOT NULL photo,r.was::float was,u.username by,m.id::int meter,m.fee,m.kind,m.label,m.meter_number number,m.address_id a,${names},
      (SELECT json_build_object('m',to_char(p.month,'YYYY-MM'),'v',p.value::float,'at',p.taken_at) FROM counted p WHERE p.meter_id=m.id AND p.month<r.month ORDER BY p.month DESC,(p.status='accepted') DESC,p.taken_at DESC LIMIT 1) last,
      (SELECT json_build_object('m',to_char(p.month,'YYYY-MM'),'v',p.value::float,'at',p.taken_at) FROM counted p WHERE p.meter_id=m.id AND p.month>r.month ORDER BY p.month,(p.status='accepted') DESC,p.taken_at DESC LIMIT 1) next
    FROM readings r JOIN meters m ON m.id=r.meter_id JOIN addresses a ON a.id=m.address_id JOIN users u ON u.id=r.read_by WHERE r.status='check' AND (r.month=$1 OR r.late IS NOT NULL) ORDER BY r.late IS NULL,r.month,r.taken_at,r.id`, [month(url.searchParams.get('m'))]));
  on('PUT', 'readings/([0-9a-f-]{36})', 'check', ({ user, m, body }) => tx(async t => {
    const [r] = await t('SELECT r.*,m.meter_number,a.name_en,a.name_dv FROM readings r JOIN meters m ON m.id=r.meter_id JOIN addresses a ON a.id=m.address_id WHERE r.id=$1', [m[1]]); need(r && r.status !== 'replaced', 'This reading was already changed. Open the list again.', 409);
    await t('SELECT pg_advisory_xact_lock($1)', [r.meter_id]);
    const who = `${r.name_en || r.name_dv || 'Plot'}, ${r.meter_number}`;
    // Nobody approves what they added themselves, unless nobody else can.
    if (r.late && r.status === 'check' && r.read_by === user.id && !body.remove) need(!(await t("SELECT 1 FROM users WHERE active AND 'check'=ANY(rights) AND id<>$1 LIMIT 1", [user.id])).length, 'You added this one yourself. Someone else with the right has to approve it.', 403);
    if (body.remove) { await t("UPDATE readings SET status='replaced',checked_by=$2,checked_at=now() WHERE id=$1", [r.id, user.id]); await log(t, user, r.late && r.status === 'check' ? 'Added reading refused' : 'Reading removed', who, { value: +r.value }, null); return {}; }
    const v = body.value == null || body.value === '' ? r.value : parse(body.value); need(v !== null, 'Write the number on the meter, such as 4512.7.');
    if (r.late) fits(v, await near(t, r.meter_id, r.month));
    // One reading counts for a month. Approving this one sets the others aside.
    await t("UPDATE readings SET status='replaced' WHERE meter_id=$1 AND month=$2 AND id<>$3 AND status<>'replaced'", [r.meter_id, r.month, r.id]);
    await t("UPDATE readings SET status='accepted',value=$2,checked_by=$3,checked_at=now() WHERE id=$1", [r.id, v, user.id]);
    await log(t, user, +v === +r.value ? 'Reading approved' : 'Reading corrected', who, { value: +r.value }, { value: +v }); return {};
  }));
  on('GET', 'readings.xlsx', 'check', async ({ url, res }) => {
    const M = month(url.searchParams.get('m')), prices = await setting('prices');
    const R = await q(`SELECT ${names},m.kind,m.label,m.meter_number,m.sub,m.ctype,m.fee,p.value::float last,to_char(p.month,'YYYY-MM') lm,p.taken_at la,r.value::float v,r.taken_at at,u.username,c.username cb,r.lat,r.lng,r.accuracy_m acc,r.flags,r.status FROM meters m JOIN addresses a ON a.id=m.address_id
      LEFT JOIN LATERAL (SELECT * FROM counted WHERE meter_id=m.id AND month=$1 ORDER BY (status='accepted') DESC,taken_at DESC LIMIT 1) r ON true LEFT JOIN users u ON u.id=r.read_by LEFT JOIN users c ON c.id=r.checked_by
      LEFT JOIN LATERAL (SELECT value,month,taken_at FROM counted WHERE meter_id=m.id AND month<$1 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1) p ON true WHERE m.active OR r.id IS NOT NULL ORDER BY a.name_en NULLS LAST,a.id,m.kind,m.id`, [M]);
    const F = { lower: 'Lower than last month', high: 'Unusually high', nolocation: 'No location', second: 'Second reading', far: 'Far from the house' };
    const B = r => r.v != null && r.last != null ? between({ m: r.lm, v: r.last, at: r.la }, { m: M.slice(0, 7), v: r.v, at: r.at }, prices, r.fee) : null;
    const rows = R.map(r => [r.en, r.dv, r.n, r.kind === 'water' ? 'Water' : 'Electricity', r.label, r.meter_number, r.last, r.v, r.v != null && r.last != null ? Math.round((r.v - r.last) * 1e4) / 1e4 : null, B(r)?.days ?? null, r.kind === 'electricity' ? B(r)?.bill?.total ?? null : null, r.at && new Date(r.at.getTime() + ZONE).toISOString().slice(0, 16).replace('T', ' '), r.username, r.cb, r.lat, r.lng, r.acc && Math.round(r.acc), r.lat != null ? `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}` : null, r.v == null ? 'Not read' : r.status === 'check' ? 'To check' : 'Accepted', (r.flags ?? []).map(f => F[f] ?? f).join(', '), r.sub, r.ctype]);
    const b = workbook(M.slice(0, 7), ['English name', 'Dhivehi name', 'Plot number', 'Type', 'Meter', 'Meter number', 'Last reading', 'This reading', 'Used', 'Days', 'Bill MVR (estimate)', 'Time', 'Read by', 'Checked by', 'Latitude', 'Longitude', 'Accuracy (m)', 'Map link', 'Status', 'Notes', 'Sub', 'Customer type'], rows, [24, 24, 12, 12, 20, 16, 13, 13, 11, 8, 18, 17, 14, 14, 12, 12, 13, 30, 12, 28, 15, 14]);
    res.writeHead(200, { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="Fonadhoo readings ${M.slice(0, 7)}.xlsx"`, 'Cache-Control': 'no-store' }); res.end(b); return res;
  });
}
