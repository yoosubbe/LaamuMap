// Monthly meter readings: saving, checking, history and the Excel file.
import fs from 'node:fs';
import path from 'node:path';
import { between } from './public/bill.js';
import { readPhotoFile, readFrame } from './prelist.js';
import { CODE, CODE_COLS } from './codes.js';
import { numberOf, serialOf, choose, agreed, whole } from './dial.js';
import { sampleRoutes } from './samples.js';
import { trialRoutes } from './trial.js';
import { dashRoutes } from './dash.js';
import { friendRoutes } from './friends.js';
import { can, whereSql, at, workbook, bareJpeg, okPlace, toLl, distance, location, businesses } from './kit.js';
import { LOC, here, islands } from './island.js';
const ZONE = 5 * 3600e3; // Maldives time
export const monthOf = (d = new Date()) => new Date(d.getTime() + ZONE).toISOString().slice(0, 7);
const parse = v => { v = String(v ?? '').trim().replace(',', '.'); return /^\d{1,11}(\.\d{1,4})?$/.test(v) ? v : null; };
// A net meter has a second number: the power that was sent back. What an older phone does not know is null.
const second = (need, v) => { if (v == null || String(v).trim() === '') return null; v = parse(v); need(v !== null, 'Write the second number as a number, such as 4512.7.'); return v; };
const names = 'a.name_en en,a.name_dv dv,a.plot_number n';

const backFlags = (b, last) => b === null ? ['noback'] : last != null && +b < last ? ['backlow'] : [];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// Who may see the readings of everyone. A reader without it gets only the houses on their own lists, and what they read themselves.
// Every island on its own: someone can check readings on one island and only read on another. isle: a number, or 'any'.
const ALL9 = ['meter-reading.all', 'check', 'assign', 'meter-reading.report'];
export const seesAll = (u, isle) => ALL9.some(r => can(u, r, isle)) || can(u, 'meters', isle) && !can(u, 'read', isle);
export const seesSql = (u, m = 'm') => `(${[...ALL9.map(r => here(u, r, m)), `${here(u, 'meters', m)} AND NOT ${here(u, 'read', m)}`].join(' OR ')})`;
export const onList = (u, meter) => `EXISTS(SELECT 1 FROM reading_lists WHERE user_id=${Number(u.id)} AND meter_id=${meter} AND month>='${monthOf()}-01')`;
export const hidden = (u, meter = 'm.id') => `(NOT coalesce(${seesSql(u)},false) AND NOT ${onList(u, meter)})`;
// Readings of one meter, newest first, with everything the history needs.
export const historySql = (lim, user) => `SELECT coalesce(json_agg(json_build_object('id',x.id,'m',to_char(x.month,'YYYY-MM'),'v',x.value::float,'back',x.back::float,'at',x.taken_at,'by',x.by,'s',x.status,'late',x.late,'why',x.reason,'lat',x.lat,'lng',x.lng,'nl',x.no_location_reason,'photo',x.photo_file IS NOT NULL,'cb',x.cb,'f',x.flags) ORDER BY x.month DESC,x.taken_at DESC),'[]')
  FROM (SELECT r.*,u.username by,c.username cb FROM readings r JOIN users u ON u.id=r.read_by LEFT JOIN users c ON c.id=r.checked_by WHERE r.meter_id=m.id AND r.status<>'replaced' AND (${seesSql(user)} OR r.read_by=${Number(user.id)} OR ${onList(user, 'm.id')}) ORDER BY r.month DESC,r.taken_at DESC LIMIT ${lim}) x`;

export const REASONS = { locked: 'Door locked', nobody: 'Nobody home', blocked: 'Meter blocked', other: 'Other' };
// The phone writes this in place of a location, when the photo was chosen from the gallery. Someone looks at such a reading.
export const GALLERY = 'From gallery', noPlace = why => why === GALLERY ? 'gallery' : 'nolocation';
export function readingRoutes(app) {
  const { on, need, str, q, tx, log, dataDir, setting } = app;
  const dir = path.join(dataDir, 'photos'); fs.mkdirSync(dir, { recursive: true });
  const okTime = at => at.getTime() < Date.now() + 9e5 && at.getTime() > Date.now() - 62 * 864e5;
  // A photo is a help, not a must. When there is one, it has to be a real one.
  const picture = b64 => { if (!b64) return null; const p = bareJpeg(Buffer.from(String(b64), 'base64')); need(p, 'This photo could not be read. Take it again.'); return p; };
  const place9 = body => { const L = body.loc; if (!L) return { lat: null, lng: null, acc: null, why: str(body.why, 200) || 'No location' }; const [lat, lng, acc] = [L.lat, L.lng, L.acc].map(Number); need(Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && acc >= 0 && acc < 1e6, 'Bad request.'); return { lat, lng, acc, why: null }; };
  const visit = async id => { need(UUID.test(id), 'Bad request.'); const [v] = await q("SELECT *,to_char(month,'YYYY-MM-DD') AS month FROM meter_reading_visits WHERE id=$1", [id]); need(v, 'This photo was not found.', 404); return v; };
  // The islands of what a request touches, for at().
  const I = islands(q), isleOf = async meter => (await I.meters([meter]))[0] ?? 0, byMeter = c => I.meters([c.body.meter]), byWork = c => I.work(c.m[1]), byUrl = c => I.meters([c.url.searchParams.get('meter')]);
  const mine = async (user, v) => need(String(v.added_by) === String(user.id) || can(user, 'check', await isleOf(v.meter_id)), 'You can only confirm your own photos.', 403);
  // Work that comes from a phone. Someone who had the right on this island when they did the work can still send it: it waits for a person who checks readings, so nothing is lost.
  const late9 = async (user, meter, when) => {
    const i = await isleOf(meter); if (can(user, 'read', i)) return false; const [{ ok }] = await q("SELECT might($1,'read',$2,$3) ok", [user.id, i, when]);
    need(ok, 'Your account does not have the right to enter readings on this island. This reading was not saved.', 403); return true;
  };
  const maySee = async (user, by, meter) => { const i = await isleOf(meter); return can(user, 'meters', i) && (seesAll(user, i) || String(by) === String(user.id) || (await q(`SELECT ${onList(user, Number(meter))} ok`))[0].ok); };
  const listed = async (t, user, meter, M) => (await t('SELECT 1 FROM reading_lists WHERE user_id=$1 AND meter_id=$2 AND month=$3 LIMIT 1', [user, meter, M])).length > 0;
  const give = (res, file) => { const f = file && path.join(dir, file); need(f && fs.existsSync(f), 'The photo was not found.', 404); res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600' }); fs.createReadStream(f).pipe(res); return res; };
  const month = v => { v = v || monthOf(); need(/^20\d\d-(0[1-9]|1[0-2])$/.test(v), 'Choose a month.'); return v + '-01'; };
  const S9 = sampleRoutes(app), T = trialRoutes(app, { UUID, okTime, parse, second, place9, picture, monthOf, REASONS }), F9 = friendRoutes(app, T); dashRoutes(app, T);
  // Everything a reader needs for the month, also kept on the phone for work without internet.
  on('GET', 'month', at(['read', 'check', 'assign', 'meter-reading.all', 'meter-reading.report', 'meter-reading.dash']), async ({ user, url }) => {
    const M = month(url.searchParams.get('m')), all = await q('SELECT l.meter_id::int id,u.username by,l.own,l.name,l.taken_from f FROM reading_lists l LEFT JOIN users u ON u.id=l.given_by WHERE l.user_id=$1 AND l.month=$2', [user.id, M]), given = all.filter(x => !x.own), own = all.filter(x => x.own), every = seesAll(user, 'any'), now = M === monthOf() + '-01';
    const meters = await q(`SELECT m.id::int,m.address_id a,m.kind k,m.label l,m.meter_number no,m.sub,m.net,m.list_name ln,m.fee,m.business::int,r.id r,r.value::float v,r.back::float b,p.back::float lb,r.status s,r.photo_file IS NOT NULL ph,ru.username rb,x.vis,r.taken_at ra,(r.read_by=$2) me,r.checked_at IS NOT NULL ck,r.was::float was,r.edited_at ea,
        p.value::float lv,to_char(p.month,'YYYY-MM') lm,p.taken_at la,u.avg::float avg,(SELECT count(*)::int FROM readings WHERE meter_id=m.id AND late IS NOT NULL AND status='check') lt
      FROM meters m
      LEFT JOIN LATERAL (SELECT id,value,back,status,taken_at,read_by,checked_at,was,edited_at,photo_file FROM counted WHERE meter_id=m.id AND month=$1 ORDER BY (status='check') DESC,taken_at DESC LIMIT 1) r ON true LEFT JOIN users ru ON ru.id=r.read_by
      LEFT JOIN LATERAL (SELECT json_build_object('id',v.id,'kind',v.kind,'at',v.taken_at,'photo',v.photo_file IS NOT NULL,'value',v.value::float,'back',v.back::float,'reason',v.reason,'note',v.note,'by',vu.username,'me',v.added_by=$2) vis,v.added_by FROM meter_reading_visits v JOIN users vu ON vu.id=v.added_by WHERE v.meter_id=m.id AND v.month=$1 AND v.done_at IS NULL ORDER BY v.taken_at DESC LIMIT 1) x ON true
      LEFT JOIN LATERAL (SELECT value,back,month,taken_at FROM counted WHERE meter_id=m.id AND month<$1 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1) p ON true
      LEFT JOIN LATERAL (SELECT avg(d) FROM (SELECT value-lag(value) OVER (ORDER BY month) d,month FROM readings WHERE meter_id=m.id AND month<$1 AND status='accepted' ORDER BY month DESC LIMIT 6) x WHERE d>=0) u ON true
      WHERE m.active AND m.address_id IS NOT NULL AND ${here(user, 'meters')} AND (${seesSql(user)} OR m.id=ANY($3) OR r.read_by=$2 OR x.added_by=$2) ORDER BY m.address_id,m.kind,m.id`, [M, user.id, all.map(x => x.id)]); for (const m of meters) { m.lv = whole(m.lv, m.k); m.lb = whole(m.lb, m.k); }
    // Photos of earlier months that still have no number.
    const left = now ? await q(`SELECT v.id,v.meter_id::int meter,to_char(v.month,'YYYY-MM') AS month,v.taken_at at,v.photo_file IS NOT NULL photo,v.value::float AS value,v.back::float AS back,u.username by,(v.added_by=$2) me,p.value::float lv,p.back::float lb,m.net,m.list_name ln,to_char(p.month,'YYYY-MM') lm,p.taken_at la,m.address_id a,m.kind k,m.label l,m.meter_number no,m.fee,m.business::int FROM meter_reading_visits v JOIN meters m ON m.id=v.meter_id AND m.active AND m.address_id IS NOT NULL JOIN users u ON u.id=v.added_by
      LEFT JOIN LATERAL (SELECT value,back,month,taken_at FROM counted WHERE meter_id=m.id AND month<v.month ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1) p ON true WHERE v.kind='photo' AND v.done_at IS NULL AND v.month<$1 AND ${here(user, 'meters')} AND (${seesSql(user)} OR v.added_by=$2) ORDER BY v.taken_at LIMIT 500`, [M, user.id]) : []; for (const m of left) { m.lv = whole(m.lv, m.k); m.lb = whole(m.lb, m.k); }
    const people = every ? await q(`SELECT u.id::int,u.username name,array_agg(DISTINCT l.meter_id::int) ids FROM reading_lists l JOIN users u ON u.id=l.user_id JOIN meters m ON m.id=l.meter_id AND m.active AND m.address_id IS NOT NULL WHERE l.month=$1 AND ${here(user, 'meters')} AND ${seesSql(user)} GROUP BY 1,2 ORDER BY lower(u.username)`, [M]) : undefined;
    const out = { month: M.slice(0, 7), all: every, meters, left, people, given: given.length ? { by: given[0].by, ids: given.map(x => x.id) } : null, own: own.map(x => x.id), asks: now ? await F9.asks(user) : undefined, friends: Object.entries(all.filter(x => x.f).reduce((o, x) => { (o[x.f] ??= new Set()).add(x.id); return o; }, {})).map(([name, S]) => ({ name, ids: [...S] })), plain: [...new Set(all.filter(x => !x.f).map(x => x.id))], lists: Object.values(all.filter(x => x.name).reduce((o, x) => { (o[`${x.own}|${x.name}`] ??= { own: x.own, name: x.name, from: x.f, by: x.by, ids: [] }).ids.push(x.id); return o; }, {})) };
    // Only a phone that knows test mode asks for it. An older one goes on with the real readings.
    const test = now && url.searchParams.get('t') === '1' ? await T.state() : null; return test ? { ...await T.month(out, user, M), test } : out;
  });
  on('POST', 'readings', '', async x => { const r = await saveReading(x); await S9.keep(x.body); return r; });
  const saveReading = async ({ user, body }) => {
    const X9 = body.visit ? await T.get(String(body.visit)) : null; if (body.test || X9) { await late9(user, X9?.meter_id ?? body.meter, X9?.taken_at ?? new Date(body.at)); return T.save(user, body, 'read'); }
    const id = str(body.id, 40); need(UUID.test(id), 'Bad request.');
    let value = parse(body.value); need(value !== null, 'Write the number on the meter, such as 4512.7.'); const sent = second(need, body.back);
    // With a visit the photo, the time and the place were saved before. Only its number is new.
    const V = body.visit ? await visit(str(body.visit, 40)) : null; if (V) { await mine(user, V); if (V.done_at) { need((await q('SELECT 1 FROM readings WHERE id=$1', [id])).length, 'This photo was already confirmed.', 409); return { again: true }; } }
    const at = V ? V.taken_at : new Date(body.at); need(V || okTime(at), 'The date on this phone is not right. Correct it and try again.');
    const photo = V ? null : picture(body.photo), reader = V ? V.added_by : user.id;
    const B = body.prev && String(body.prev.value ?? '').trim() ? { id: str(body.prev.id, 40), value: parse(body.prev.value), at: new Date(String(body.prev.date) + 'T12:00:00+05:00') } : null;
    if (B) { need(UUID.test(B.id) && B.value !== null, 'Write the previous reading as a number, such as 4512.7.'); need(!isNaN(B.at) && monthOf(B.at) < monthOf(at) && B.at.getTime() > at.getTime() - 800 * 864e5, 'The previous reading needs a date in an earlier month.'); need(+B.value <= +value, 'The previous reading cannot be higher than this one.'); }
    const L = V ? V.lat != null : !!body.loc, { lat, lng, acc, why } = V ? { lat: V.lat, lng: V.lng, acc: V.accuracy_m, why: V.no_location_reason } : place9(body), meter = V ? V.meter_id : Number(body.meter) || 0, gone = (await q('SELECT 1 FROM meters WHERE id=$1', [meter])).length > 0 && await late9(user, meter, at);
    const M = monthOf(at) + '-01', file = V ? V.photo_file : photo ? `${M.slice(0, 7)}/${id}.jpg` : null; let made = false;
    try {
      return await tx(async t => {
        await t('SELECT pg_advisory_xact_lock($1)', [meter]);
        if (V) need((await t('SELECT 1 FROM meter_reading_visits WHERE id=$1 AND done_at IS NULL FOR UPDATE', [V.id])).length, 'This photo was already confirmed.', 409);
        const [same] = await t('SELECT status,read_by FROM readings WHERE id=$1', [id]); if (same) return { status: same.status, again: true };
        const [m] = await t('SELECT m.*,a.name_en,a.name_dv FROM meters m LEFT JOIN addresses a ON a.id=m.address_id WHERE m.id=$1', [meter]); need(m, 'This meter is no longer in the list.', 404);
        const [p] = await t("SELECT value::float v,back::float b FROM counted WHERE meter_id=$1 AND month<$2 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1", [m.id, M]), back = m.net ? whole(sent, m.kind) : null; value = whole(value, m.kind); if (p) { p.v = whole(p.v, m.kind); p.b = whole(p.b, m.kind); }
        const [u] = await t("SELECT avg(d)::float a FROM (SELECT value-lag(value) OVER (ORDER BY month) d,month FROM readings WHERE meter_id=$1 AND month<$2 AND status='accepted' ORDER BY month DESC LIMIT 6) x WHERE d>=0", [m.id, M]);
        const flags = []; if (p && +value < p.v) flags.push('lower'); if (p && u.a > 0 && value - p.v > u.a * 3) flags.push('high'); if (m.net) flags.push(...backFlags(back, p?.b)); if (!L) flags.push(noPlace(why));
        // A reader reads the meters of their own lists. Work from an older phone, or after the list changed, is kept, and someone looks at it.
        if (!await listed(t, reader, m.id, M) && !can(user, 'check', await isleOf(m.id))) flags.push('notlisted'); if (gone) flags.push('ended');
        // With the map matched to the world, a reading taken far from the house is noticed.
        if (L) { const place = await setting('place'); if (okPlace(place)) { const [s] = await t("SELECT points FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=(SELECT id FROM map_versions WHERE is_current) AND (a.id=$1 OR a.place_id=$1) LIMIT 1", [m.address_id]); if (s) { const X = s.points.map(p => p[0]), Y = s.points.map(p => p[1]), c = toLl(place, (Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2); if (distance(c.lat, c.lng, lat, lng) > 90 + 2 * Math.min(acc, 100)) flags.push('far'); } } }
        if ((await t("SELECT 1 FROM counted WHERE meter_id=$1 AND month=$2 LIMIT 1", [m.id, M])).length) flags.push('second');
        const status = flags.length ? 'check' : 'accepted';
        if (photo) { fs.mkdirSync(path.join(dir, M.slice(0, 7)), { recursive: true }); fs.writeFileSync(path.join(dir, file), photo); made = true; }
        await t('INSERT INTO readings(id,meter_id,month,value,photo_file,lat,lng,accuracy_m,no_location_reason,taken_at,read_by,flags,status,back) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)', [id, m.id, M, value, file, lat, lng, acc, why, at, reader, flags, status, back]);
        // The month has its reading now, so nothing of it waits any more.
        await t('UPDATE meter_reading_visits SET done_at=now(),done_by=$3 WHERE meter_id=$1 AND month=$2 AND done_at IS NULL', [m.id, M, user.id]);
        if (B && !(await t('SELECT 1 FROM readings WHERE id=$1 OR (meter_id=$2 AND status<>\'replaced\' AND month<$3)', [B.id, m.id, M])).length) await t("INSERT INTO readings(id,meter_id,month,value,no_location_reason,taken_at,read_by,flags,status,late,reason) VALUES($1,$2,$3,$4,'Added later',$5,$6,'{}','check','previous',$7)", [B.id, m.id, monthOf(B.at) + '-01', B.value, B.at, user.id, 'First reading of this meter']);
        await log(t, user, V ? 'Reading confirmed from the photo' : 'Reading saved', `${m.name_en || m.name_dv || 'Plot'}, ${m.kind} ${m.meter_number}`); return { status, flags };
      });
    } catch (e) { if (made) fs.rmSync(path.join(dir, file), { force: true }); throw e; }
  };
  // A photo to confirm later, or a meter nobody could get to. The meter is not read yet.
  on('POST', 'readings/visits', '', async ({ user, body }) => {
    if (body.test) await late9(user, body.meter, new Date(body.at)); if (body.test) return T.save(user, body, body.kind === 'access' ? 'access' : 'photo');
    const id = str(body.id, 40), kind = body.kind === 'access' ? 'access' : 'photo'; need(UUID.test(id), 'Bad request.'); const at = new Date(body.at); need(okTime(at), 'The date on this phone is not right. Correct it and try again.');
    const photo = picture(body.photo), typed = String(body.value ?? '').trim(), value = kind === 'photo' && typed ? parse(typed) : null; need(!typed || kind === 'access' || value !== null, 'Write the number on the meter, such as 4512.7.'); need(kind === 'access' || photo || value !== null, 'Take a photo of the meter, or write its number.');
    const back = kind === 'photo' ? second(need, body.back) : null; const reason = kind === 'access' ? str(body.reason, 20) : null, note = kind === 'access' ? str(body.note, 200) || null : null; need(kind === 'photo' || REASONS[reason], 'Choose why you could not get to the meter.'); need(reason !== 'other' || note, 'Write a few words about why.');
    const { lat, lng, acc, why } = place9(body), M = monthOf(at) + '-01', file = photo ? `${M.slice(0, 7)}/${id}.jpg` : null; let made = false;
    try {
      return await tx(async t => {
        await t('SELECT pg_advisory_xact_lock($1)', [Number(body.meter) || 0]); if ((await t('SELECT 1 FROM meter_reading_visits WHERE id=$1', [id])).length) return { again: true };
        const [m] = await t('SELECT m.*,a.name_en,a.name_dv FROM meters m LEFT JOIN addresses a ON a.id=m.address_id WHERE m.id=$1', [Number(body.meter) || 0]); need(m, 'This meter is no longer in the list.', 404); await late9(user, m.id, at);
        // Work can arrive late from a phone. A reading, a newer visit, or a photo when this one has none, stays in front.
        const over = (await t("SELECT 1 FROM counted WHERE meter_id=$1 AND month=$2 UNION ALL SELECT 1 FROM meter_reading_visits WHERE meter_id=$1 AND month=$2 AND done_at IS NULL AND (taken_at>$3 AND NOT (kind='access' AND $4='photo') OR kind='photo' AND $4='access') LIMIT 1", [m.id, M, at, kind])).length > 0;
        if (!over) await t('UPDATE meter_reading_visits SET done_at=now(),done_by=$3 WHERE meter_id=$1 AND month=$2 AND done_at IS NULL', [m.id, M, user.id]);
        if (photo) { fs.mkdirSync(path.join(dir, M.slice(0, 7)), { recursive: true }); fs.writeFileSync(path.join(dir, file), photo); made = true; }
        await t('INSERT INTO meter_reading_visits(id,meter_id,month,kind,value,photo_file,reason,note,lat,lng,accuracy_m,no_location_reason,taken_at,added_by,done_at,done_by,back) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,CASE WHEN $15 THEN now() END,CASE WHEN $15 THEN $14::bigint END,$16)', [id, m.id, M, kind, value, file, reason, note, lat, lng, acc, why, at, user.id, over, m.net ? back : null]);
        await log(t, user, kind === 'access' ? 'No access to a meter' : 'Photo saved, to confirm later', `${m.name_en || m.name_dv || 'Plot'}, ${m.kind} ${m.meter_number}${reason ? `, ${REASONS[reason]}` : ''}`); return { over };
      });
    } catch (e) { if (made) fs.rmSync(path.join(dir, file), { force: true }); throw e; }
  });
  on('PUT', 'readings/visits/([0-9a-f-]{36})', at(['read', 'check'], byWork), async ({ user, m, body }) => { need(body.remove, 'Bad request.'); const X = await T.get(m[1]); if (X) return T.remove(user, X); const V = await visit(m[1]); await mine(user, V); return tx(async t => { const r = await t('UPDATE meter_reading_visits SET done_at=now(),done_by=$2 WHERE id=$1 AND done_at IS NULL RETURNING 1', [V.id, user.id]); need(r.length, 'This was already done.', 409); const [x] = await t('SELECT a.name_en en,a.name_dv dv,m.meter_number no FROM meters m LEFT JOIN addresses a ON a.id=m.address_id WHERE m.id=$1', [V.meter_id]); await log(t, user, V.kind === 'access' ? 'No access removed' : 'Photo to confirm removed', `${x.en || x.dv || 'Plot'}, ${x.no}`); return {}; }); });
  on('GET', 'readings/visits/([0-9a-f-]{36})/photo', at('meters', byWork), async ({ user, m, res }) => { const V = await T.get(m[1]) ?? await visit(m[1]); need(await maySee(user, V.added_by, V.meter_id), 'The photo was not found.', 404); return give(res, V.photo_file); });
  // The number on a photo, read on this server. It is only a help: a person always looks at it. null: it could not be read.
  const about = async (meter, before) => { const [x] = await q("SELECT m.kind,m.meter_number no,(SELECT value::float FROM counted WHERE meter_id=m.id AND month<$2 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1) AS last,(SELECT avg(d)::float FROM (SELECT value-lag(value) OVER (ORDER BY month) d,month FROM readings WHERE meter_id=m.id AND month<$2 AND status='accepted' ORDER BY month DESC LIMIT 6) y WHERE d>=0) AS avg,(SELECT count(*)::int-1 FROM (SELECT DISTINCT month FROM readings WHERE meter_id=m.id AND month<$2 AND status='accepted') y) AS months FROM meters m WHERE m.id=$1", [meter, before]); need(x, 'This meter is no longer in the list.', 404); return x; };
  const dial = async (jpg, meter, before, test) => {
    const x = await about(meter, before);
    try { return whole(numberOf(await readPhotoFile(jpg, path.join(dataDir, 'tmp')), { last: test ? null : x.last, avg: test ? null : x.avg, no: x.no, water: x.kind === 'water' }), x.kind); } catch (e) { console.error('Photo of a meter:', e.message); return null; }
  };
  on('POST', 'readings/look', at('read', byUrl), async ({ url, body }) => { const jpg = bareJpeg(body); need(jpg, 'This photo could not be read. Take it again.'); return { value: await dial(jpg, Number(url.searchParams.get('meter')) || 0, monthOf() + '-01', url.searchParams.get('t') === '1') }; }, 8e6);
  // Only the part of the photo that stood in the frame. When the small reader is not sure, the reader for printed text looks at it too.
  on('POST', 'readings/frame', at(['read', 'check'], byUrl), async ({ url, body }) => {
    const jpg = bareJpeg(body); need(jpg, 'This photo could not be read. Take it again.'); const M = month(url.searchParams.get('m')), x = await about(Number(url.searchParams.get('meter')) || 0, M), test = url.searchParams.get('t') === '1', c = { last: test ? null : x.last, avg: test ? null : x.avg, months: test ? 0 : x.months, water: x.kind === 'water' }, tmp = path.join(dataDir, 'tmp');
    try { const says = await readFrame(jpg, tmp); return { value: choose(says, c) ?? agreed(says, whole(numberOf(await readPhotoFile(jpg, tmp), { ...c, no: x.no }), x.kind), c.water) }; } catch (e) { console.error('Number in the frame:', e.message); return { value: null }; }
  }, 2e6);
  // For a new meter: its own number, from a photo that is not kept.
  on('POST', 'meters/look', at('addmeters'), async ({ body }) => {
    const jpg = bareJpeg(body); need(jpg, 'This photo could not be read. Take it again.'); const usual = (await q('SELECT length(meter_number)::int n FROM meters WHERE active GROUP BY 1 ORDER BY count(*) DESC LIMIT 3')).map(x => x.n);
    try { return { value: serialOf(await readPhotoFile(jpg, path.join(dataDir, 'tmp')), usual) }; } catch (e) { console.error('Photo of a meter:', e.message); return { value: null }; }
  }, 8e6);
  on('GET', 'readings/visits/([0-9a-f-]{36})/look', at(['read', 'check'], byWork), async ({ user, m }) => {
    const X = await T.get(m[1]), V = X ?? await visit(m[1]); await mine(user, V); if (V.guess != null || !V.photo_file) return { value: V.guess || null }; const f = path.join(dir, V.photo_file); if (!fs.existsSync(f)) return { value: null };
    const v = await dial(fs.readFileSync(f), V.meter_id, V.month, !!X); await q(`UPDATE ${X ? 'meter_reading_tests' : 'meter_reading_visits'} SET guess=$2 WHERE id=$1`, [V.id, v ?? '']); return { value: v };
  });
  // Readers fix their own number in the same month, until someone has checked it. The first number is kept.
  on('PUT', 'readings/([0-9a-f-]{36})/fix', at('read', byWork), async ({ user, m, body }) => {
    const X = await T.get(m[1]); if (X) return T.fix(user, X, body);
    let v = parse(body.value), sent = second(need, body.back); need(v !== null, 'Write the number on the meter, such as 4512.7.'); let photo = null; if (body.photo) { photo = bareJpeg(Buffer.from(String(body.photo), 'base64')); need(photo, 'This photo could not be read. Take it again.'); }
    let file = null; try { return await tx(async t => {
      const [r] = await t('SELECT r.*,m.meter_number,m.kind,m.net,a.name_en,a.name_dv FROM readings r JOIN meters m ON m.id=r.meter_id LEFT JOIN addresses a ON a.id=m.address_id WHERE r.id=$1', [m[1]]); need(r && r.status !== 'replaced', 'This reading was already changed. Open the list again.', 409); await t('SELECT pg_advisory_xact_lock($1)', [r.meter_id]);
      v = whole(v, r.kind); sent = whole(sent, r.kind); const [now] = await t('SELECT status,checked_at,value,back FROM readings WHERE id=$1', [r.id]), back = r.net && sent !== null ? sent : now.back; need(String(r.read_by) === String(user.id), 'You can only change your own readings.', 403); need(now.status !== 'replaced' && !now.checked_at, 'Someone has already checked this reading. Ask them to change it.', 409); need(!r.late && monthOf(r.taken_at) === monthOf(), 'This month is closed. Ask someone who checks readings.', 409);
      if (+v === +now.value && +(back ?? -1) === +(now.back ?? -1) && !photo) return { status: now.status }; const M = monthOf() + '-01', [p] = await t("SELECT value::float v,back::float b FROM counted WHERE meter_id=$1 AND month<$2 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1", [r.meter_id, M]), [u] = await t("SELECT avg(d)::float a FROM (SELECT value-lag(value) OVER (ORDER BY month) d,month FROM readings WHERE meter_id=$1 AND month<$2 AND status='accepted' ORDER BY month DESC LIMIT 6) x WHERE d>=0", [r.meter_id, M]);
      if (p) { p.v = whole(p.v, r.kind); p.b = whole(p.b, r.kind); } const flags = r.flags.filter(f => !['lower', 'high', 'noback', 'backlow', photo && 'gallery'].includes(f)); if (photo && body.gallery) flags.push('gallery'); if (r.net) flags.push(...backFlags(back, p?.b)); if (p && +v < p.v) flags.push('lower'); if (p && u.a > 0 && v - p.v > u.a * 3) flags.push('high'); const status = flags.length ? 'check' : 'accepted';
      if (photo) { file = `${M.slice(0, 7)}/${r.id}-${Date.now()}.jpg`; fs.mkdirSync(path.join(dir, M.slice(0, 7)), { recursive: true }); fs.writeFileSync(path.join(dir, file), photo); }
      await t('UPDATE readings SET value=$2,was=CASE WHEN $2::numeric<>value THEN coalesce(was,value) ELSE was END,edited_at=now(),flags=$3,status=$4,photo_file=coalesce($5,photo_file),back=$6 WHERE id=$1', [r.id, v, flags, status, file, back]);
      await log(t, user, 'Own reading fixed', `${r.name_en || r.name_dv || 'Plot'}, ${r.kind} ${r.meter_number}`, { value: +now.value, ...(r.net && { back: now.back && +now.back }) }, { value: +v, ...(r.net && { back: back && +back }) }); return { status, flags };
    }); } catch (e) { if (file) fs.rmSync(path.join(dir, file), { force: true }); throw e; }
  });
  // A month nobody read, or the reading before the first one. It counts once someone with the right approves it.
  const near = async (t, meter, M, kind) => [(await t("SELECT value::float v,to_char(month,'YYYY-MM') AS m FROM counted WHERE meter_id=$1 AND month<$2 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1", [meter, M]))[0], (await t("SELECT value::float v,to_char(month,'YYYY-MM') AS m FROM counted WHERE meter_id=$1 AND month>$2 ORDER BY month,(status='accepted') DESC,taken_at DESC LIMIT 1", [meter, M]))[0]].map(x => x && { ...x, v: whole(x.v, kind) });
  const fits = (v, [a, b]) => { need(!a || +v >= a.v, `The number must be at least ${a?.v}, the reading of ${a?.m}.`); need(!b || +v <= b.v, `The number must be at most ${b?.v}, the reading of ${b?.m}.`); };
  on('POST', 'readings/late', at(['read', 'check'], byMeter), async ({ user, body }) => {
    const id = str(body.id, 40); need(UUID.test(id), 'Bad request.'); let value = parse(body.value); need(value !== null, 'Write the number on the meter, such as 4512.7.'); const back = second(need, body.back);
    const at = new Date(String(body.date) + 'T12:00:00+05:00'); need(!isNaN(at) && at.getTime() < Date.now() + 432e5 && at.getTime() > Date.now() - 1100 * 864e5, 'Choose the date of that reading.');
    const M = monthOf(at) + '-01', reason = str(body.reason, 200) || null; let photo = null; if (body.photo) { photo = bareJpeg(Buffer.from(String(body.photo), 'base64')); need(photo, 'This photo could not be read. Take it again.'); }
    const file = photo ? `${M.slice(0, 7)}/${id}.jpg` : null;
    return tx(async t => {
      await t('SELECT pg_advisory_xact_lock($1)', [Number(body.meter) || 0]); if ((await t('SELECT 1 FROM readings WHERE id=$1', [id])).length) return { again: true };
      const [m] = await t('SELECT m.*,a.name_en,a.name_dv FROM meters m LEFT JOIN addresses a ON a.id=m.address_id WHERE m.id=$1', [Number(body.meter) || 0]); need(m, 'This meter is no longer in the list.', 404);
      need(!(await t("SELECT 1 FROM readings WHERE meter_id=$1 AND month=$2 AND status<>'replaced'", [m.id, M])).length, 'This month already has a reading, or one that waits for approval.', 409);
      value = whole(value, m.kind); const N = await near(t, m.id, M, m.kind); need(M.slice(0, 7) < monthOf(), 'Enter this month in the usual way, with a photo.'); fits(value, N);
      if (photo) { fs.mkdirSync(path.join(dir, M.slice(0, 7)), { recursive: true }); fs.writeFileSync(path.join(dir, file), photo); }
      await t("INSERT INTO readings(id,meter_id,month,value,photo_file,no_location_reason,taken_at,read_by,flags,status,late,reason,back) VALUES($1,$2,$3,$4,$5,'Added later',$6,$7,'{}','check',$8,$9,$10)", [id, m.id, M, value, file, at, user.id, N[0] ? 'missing' : 'previous', reason, m.net ? back : null]);
      await log(t, user, 'Missing reading added', `${m.name_en || m.name_dv || 'Plot'}, ${m.kind} ${m.meter_number}, ${M.slice(0, 7)}`); return {};
    });
  });
  on('GET', 'readings/([0-9a-f-]{36})/photo', at('meters', byWork), async ({ user, m, res }) => { const X = await T.get(m[1]); if (X) { need(can(user, 'meter-reading.test') || await maySee(user, X.added_by, X.meter_id), 'The photo was not found.', 404); return give(res, X.photo_file); } const [r] = await q('SELECT photo_file f,read_by,meter_id FROM readings WHERE id=$1', [m[1]]); need(r && await maySee(user, r.read_by, r.meter_id), 'The photo was not found.', 404); return give(res, r.f); });
  on('GET', 'meters/(\\d+)', at('meters', c => I.meters([c.m[1]])), async ({ user, m }) => {
    const [x] = await q(`SELECT m.id::int,m.kind,m.label,m.meter_number number,m.fee,m.net,m.address_id a,${names},${hidden(user)} hid,(${historySql(240, user)}) h FROM meters m LEFT JOIN addresses a ON a.id=m.address_id WHERE m.id=$1`, [m[1]]); need(x, 'Not found.', 404); return x;
  });
  on('GET', 'checks', at('check'), ({ user, url }) => q(`SELECT r.id,to_char(r.month,'YYYY-MM') AS month,r.value::float AS value,r.back::float AS back,m.net,r.lat,r.lng,r.accuracy_m acc,r.no_location_reason why,r.taken_at at,r.received_at added,r.flags,r.late,r.reason,r.photo_file IS NOT NULL photo,r.was::float was,u.username by,m.id::int meter,m.fee,m.business::int,m.kind,m.label,m.meter_number number,m.address_id a,${names},
      (SELECT json_build_object('m',to_char(p.month,'YYYY-MM'),'v',p.value::float,'back',p.back::float,'at',p.taken_at) FROM counted p WHERE p.meter_id=m.id AND p.month<r.month ORDER BY p.month DESC,(p.status='accepted') DESC,p.taken_at DESC LIMIT 1) last,
      (SELECT json_build_object('m',to_char(p.month,'YYYY-MM'),'v',p.value::float,'back',p.back::float,'at',p.taken_at) FROM counted p WHERE p.meter_id=m.id AND p.month>r.month ORDER BY p.month,(p.status='accepted') DESC,p.taken_at DESC LIMIT 1) next
    FROM readings r JOIN meters m ON m.id=r.meter_id JOIN addresses a ON a.id=m.address_id JOIN users u ON u.id=r.read_by WHERE r.status='check' AND ${here(user, 'check')} AND (r.month=$1 OR r.late IS NOT NULL) ORDER BY r.late IS NULL,r.month,r.taken_at,r.id`, [month(url.searchParams.get('m'))]));
  on('PUT', 'readings/([0-9a-f-]{36})', at('check', byWork), ({ user, m, body }) => tx(async t => {
    const [r] = await t('SELECT r.*,m.kind,m.meter_number,a.name_en,a.name_dv,a.location_id FROM readings r JOIN meters m ON m.id=r.meter_id LEFT JOIN addresses a ON a.id=m.address_id WHERE r.id=$1', [m[1]]); need(r && r.status !== 'replaced', 'This reading was already changed. Open the list again.', 409);
    await t('SELECT pg_advisory_xact_lock($1)', [r.meter_id]);
    const who = `${r.name_en || r.name_dv || 'Plot'}, ${r.meter_number}`;
    // Nobody approves what they added themselves, unless nobody else can.
    if (r.late && r.status === 'check' && r.read_by === user.id && !body.remove) need(!(await t("SELECT 1 FROM users WHERE may(id,'check',$2) AND id<>$1 LIMIT 1", [user.id, r.location_id])).length, 'You added this one yourself. Someone else with the right has to approve it.', 403);
    if (body.remove) { await t("UPDATE readings SET status='replaced',checked_by=$2,checked_at=now() WHERE id=$1", [r.id, user.id]); await log(t, user, r.late && r.status === 'check' ? 'Added reading refused' : 'Reading removed', who, { value: +r.value }, null); return {}; }
    const back = second(need, body.back) ?? r.back, given = body.value == null || body.value === '' ? r.value : parse(body.value); need(given !== null, 'Write the number on the meter, such as 4512.7.'); const v = +given === +r.value ? r.value : whole(given, r.kind);
    if (r.late) fits(v, await near(t, r.meter_id, r.month, r.kind));
    // One reading counts for a month. Approving this one sets the others aside.
    await t("UPDATE readings SET status='replaced' WHERE meter_id=$1 AND month=$2 AND id<>$3 AND status<>'replaced'", [r.meter_id, r.month, r.id]);
    await t("UPDATE readings SET status='accepted',value=$2,back=$4,checked_by=$3,checked_at=now() WHERE id=$1", [r.id, v, user.id, back]);
    await log(t, user, +v === +r.value && +(back ?? -1) === +(r.back ?? -1) ? 'Reading approved' : 'Reading corrected', who, { value: +r.value, ...(r.back != null && { back: +r.back }) }, { value: +v, ...(back != null && { back: +back }) }); return {};
  }));
  on('GET', 'readings.xlsx', at('meter-reading.report'), async ({ user, url, res }) => {
    const M = month(url.searchParams.get('m')), prices = await setting('prices');
    const R = await q(`SELECT ${names},m.kind,m.label,m.meter_number,m.sub,m.ctype,m.business::int,m.fee,m.net,m.list_name ln,${CODE_COLS},p.value::float last,p.back::float lb,r.back::float b,to_char(p.month,'YYYY-MM') lm,p.taken_at la,r.value::float v,r.taken_at at,u.username,c.username cb,r.lat,r.lng,r.accuracy_m acc,r.flags,r.status,x.kind vk,x.reason vr,x.note vn FROM meters m ${CODE} LEFT JOIN addresses a ON a.id=m.address_id
      LEFT JOIN LATERAL (SELECT * FROM counted WHERE meter_id=m.id AND month=$1 ORDER BY (status='accepted') DESC,taken_at DESC LIMIT 1) r ON true LEFT JOIN users u ON u.id=r.read_by LEFT JOIN users c ON c.id=r.checked_by LEFT JOIN LATERAL (SELECT kind,reason,note FROM meter_reading_visits WHERE meter_id=m.id AND month=$1 AND done_at IS NULL ORDER BY taken_at DESC LIMIT 1) x ON true
      LEFT JOIN LATERAL (SELECT value,back,month,taken_at FROM counted WHERE meter_id=m.id AND month<$1 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1) p ON true WHERE ${here(user, 'meter-reading.report')} AND (m.active AND m.address_id IS NOT NULL OR r.id IS NOT NULL) ORDER BY a.name_en NULLS LAST,a.id,m.kind,m.id`, [M]);
    const S = new Map((await businesses.list(q)).map(b => [Number(b.id), b.en || b.dv]));
    const F = { lower: 'Lower than last month', high: 'Unusually high', nolocation: 'No location', gallery: 'Photo from the gallery', second: 'Second reading', far: 'Far from the house', noback: 'Second number missing', backlow: 'Sent back is lower than last month', notlisted: 'Not on the list of this reader', ended: 'The right ended before it arrived' };
    const B = r => r.v != null && r.last != null ? between({ m: r.lm, v: r.last, at: r.la }, { m: M.slice(0, 7), v: r.v, at: r.at }, prices, r.fee, r.kind === 'electricity') : null;
    const rows = R.map(r => [r.en, r.dv, r.n, r.kind === 'water' ? 'Water' : 'Electricity', r.label, r.meter_number, r.last, r.v, r.v != null && r.last != null ? Math.round((r.v - r.last) * 1e4) / 1e4 : null, B(r)?.days ?? null, r.kind === 'electricity' && !r.net ? B(r)?.bill?.total ?? null : null, r.at && new Date(r.at.getTime() + ZONE).toISOString().slice(0, 16).replace('T', ' '), r.username, r.cb, r.lat, r.lng, r.acc && Math.round(r.acc), r.lat != null ? `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}` : null, r.v == null ? r.vk === 'photo' ? 'To confirm' : r.vk ? 'No access' : 'Not read' : r.status === 'check' ? 'To check' : 'Accepted', [...(r.flags ?? []).map(f => F[f] ?? f), r.v == null && REASONS[r.vr], r.v == null && r.vn].filter(Boolean).join(', '), r.sub, r.ctype, S.get(r.business) ?? null, r.ln, r.net ? 'Yes' : null, r.lb, r.b, r.b != null && r.lb != null ? Math.round((r.b - r.lb) * 1e4) / 1e4 : null, r.cn, r.cc]);
    const b = workbook(M.slice(0, 7), ['English name', 'Dhivehi name', 'Plot number', 'Type', 'Meter', 'Meter number', 'Last reading', 'This reading', 'Used', 'Days', 'Bill MVR (estimate)', 'Time', 'Read by', 'Checked by', 'Latitude', 'Longitude', 'Accuracy (m)', 'Map link', 'Status', 'Notes', 'Sub', 'Customer type', 'Business', 'Reading list name', 'Net meter', 'Sent back, last', 'Sent back, this', 'Sent back in this time', 'Name of the code', 'Category'], rows, [24, 24, 12, 12, 20, 16, 13, 13, 11, 8, 18, 17, 14, 14, 12, 12, 13, 30, 12, 28, 15, 14, 24, 24, 11, 15, 15, 15, 20, 18]);
    res.writeHead(200, { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${location.name} readings ${M.slice(0, 7)}.xlsx"`, 'Cache-Control': 'no-store' }); res.end(b); return res;
  });
}
