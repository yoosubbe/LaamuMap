// Test mode: people try the reading in the field. Nothing here touches the real readings, and nothing real is shown as "previous".
import fs from 'node:fs';
import path from 'node:path';
import { can } from './kit.js';
import { here, islands } from './island.js';
import { whole } from './dial.js';
const KEY = 'meter-reading.test', BLANK = { r: null, v: null, b: null, lb: null, s: null, ph: false, rb: null, vis: null, ra: null, me: false, ck: false, was: null, ea: null, lv: null, lm: null, la: null, avg: null, lt: 0 };

// h: the checks for what a phone sends, the same as for real readings.
export function trialRoutes({ on, need, q, tx, log, dataDir, setting, saveSetting, changed }, h) {
  const dir = path.join(dataDir, 'photos'), mine = async (user, x) => need(String(x.added_by) === String(user.id) || can(user, 'check', (await islands(q).meters([x.meter_id]))[0] ?? 0), 'You can only change your own readings.', 403), name = "coalesce(a.name_en,a.name_dv,'Plot')";
  const state = async () => { const s = await setting(KEY); return s?.on ? { since: s.since, by: s.by } : null; };
  const get = async id => /^[0-9a-f-]{36}$/.test(id ?? '') ? (await q("SELECT *,to_char(month,'YYYY-MM-DD') AS month FROM meter_reading_tests WHERE id=$1", [id]))[0] : null;
  // What a phone sends with the mark "test", or what belongs to a photo from the test.
  async function save(user, body, kind) {
    const { UUID, okTime, parse, second, place9, picture, monthOf, REASONS } = h; need(UUID.test(body.id), 'Bad request.');
    const V = body.visit ? await get(String(body.visit)) : null; if (V) { await mine(user, V); if (V.done_at) { need(await get(body.id), 'This photo was already confirmed.', 409); return { again: true, test: true }; } }
    const at = V ? V.taken_at : new Date(body.at); need(V || okTime(at), 'The date on this phone is not right. Correct it and try again.'); const typed = String(body.value ?? '').trim(), value = kind === 'access' || !typed ? null : parse(typed), photo = V ? null : picture(body.photo);
    need(kind === 'access' || value !== null || kind === 'photo' && !typed && photo, 'Write the number on the meter, such as 4512.7.'); const back = kind === 'access' ? null : second(need, body.back), reason = kind === 'access' ? String(body.reason ?? '') : null, note = kind === 'access' ? String(body.note ?? '').trim().slice(0, 200) || null : null; need(kind !== 'access' || Object.hasOwn(REASONS, reason), 'Choose why you could not get to the meter.'); need(reason !== 'other' || note, 'Write a few words about why.');
    const L = V ? { lat: V.lat, lng: V.lng, acc: V.accuracy_m, why: V.no_location_reason } : place9(body), M = monthOf(at) + '-01', file = V ? V.photo_file : photo ? `test/${body.id}.jpg` : null; let made = false;
    try {
      return await tx(async t => {
        const meter = V ? V.meter_id : Number(body.meter) || 0; await t('SELECT pg_advisory_xact_lock($1)', [meter]); if ((await t('SELECT 1 FROM meter_reading_tests WHERE id=$1', [body.id])).length) return { status: 'accepted', again: true, test: true };
        if (V) need((await t('SELECT 1 FROM meter_reading_tests WHERE id=$1 AND done_at IS NULL FOR UPDATE', [V.id])).length, 'This photo was already confirmed.', 409);
        const [m] = await t('SELECT id,net,kind FROM meters WHERE id=$1', [meter]); need(m, 'This meter is no longer in the list.', 404); if (photo) { fs.mkdirSync(path.join(dir, 'test'), { recursive: true }); fs.writeFileSync(path.join(dir, file), photo); made = true; }
        // Work can arrive late from a phone. What is newer stays in front, and a reading stays before a photo or "No access".
        const over = !V && (await t("SELECT 1 FROM meter_reading_tests WHERE meter_id=$1 AND month=$2 AND done_at IS NULL AND (kind='read' AND $4<>'read' OR kind='photo' AND $4='access' OR taken_at>$3 AND kind=$4) LIMIT 1", [m.id, M, at, kind])).length > 0;
        if (!over) await t('UPDATE meter_reading_tests SET done_at=now() WHERE meter_id=$1 AND month=$2 AND done_at IS NULL', [m.id, M]);
        await t('INSERT INTO meter_reading_tests(id,meter_id,month,kind,value,back,photo_file,reason,note,lat,lng,accuracy_m,no_location_reason,taken_at,added_by,done_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,CASE WHEN $16 THEN now() END)', [body.id, m.id, M, kind, whole(value, m.kind), m.net ? whole(back, m.kind) : null, file, reason, note, L.lat, L.lng, L.acc, L.why, at, V ? V.added_by : user.id, over]);
        return { status: 'accepted', flags: [], test: true };
      });
    } catch (e) { if (made) fs.rmSync(path.join(dir, file), { force: true }); throw e; }
  }
  async function fix(user, x, body) {
    const v = h.parse(body.value), sent = h.second(need, body.back), photo = h.picture(body.photo); need(v !== null, 'Write the number on the meter, such as 4512.7.'); need(String(x.added_by) === String(user.id), 'You can only change your own readings.', 403); need(!x.done_at, 'This reading was already changed. Open the list again.', 409);
    const file = photo ? `test/${x.id}-${Date.now()}.jpg` : null; if (photo) { fs.mkdirSync(path.join(dir, 'test'), { recursive: true }); fs.writeFileSync(path.join(dir, file), photo); }
    await q('UPDATE meter_reading_tests SET value=$2,was=CASE WHEN $2::numeric<>value THEN coalesce(was,value) ELSE was END,edited_at=now(),back=coalesce($3,back),photo_file=coalesce($4,photo_file) WHERE id=$1', [x.id, v, sent, file]); if (file && x.photo_file) fs.rmSync(path.join(dir, x.photo_file), { force: true }); return { status: 'accepted', flags: [], test: true };
  }
  const remove = async (user, x) => { await mine(user, x); need(!x.done_at, 'This was already done.', 409); await q('UPDATE meter_reading_tests SET done_at=now() WHERE id=$1', [x.id]); return {}; };
  // The month as it looks in test mode: every meter starts new, and only test readings stand in it.
  async function month(j, user, M) {
    const T = new Map((await q("SELECT x.*,x.value::float v,x.back::float b,x.was::float w,u.username by FROM meter_reading_tests x JOIN users u ON u.id=x.added_by WHERE x.month=$1 AND x.done_at IS NULL", [M])).map(x => [Number(x.meter_id), x]));
    for (const m of j.meters) {
      Object.assign(m, BLANK); const x = T.get(m.id); if (!x) continue; const me = String(x.added_by) === String(user.id);
      if (x.kind === 'read') Object.assign(m, { r: x.id, v: x.v, b: x.b, s: 'accepted', ph: !!x.photo_file, rb: x.by, ra: x.taken_at, me, was: x.w, ea: x.edited_at });
      else m.vis = { id: x.id, kind: x.kind, at: x.taken_at, photo: !!x.photo_file, value: x.v, back: x.b, reason: x.reason, note: x.note, by: x.by, me };
    }
    j.left = []; return j;
  }

  on('GET', 'trial', 'meter-reading.test', async ({ user }) => {
    const L = await q(`SELECT x.id,x.kind,x.value::float AS value,x.back::float AS back,x.reason,x.note,x.taken_at at,x.photo_file IS NOT NULL photo,x.no_location_reason why,u.username by,m.kind k,m.meter_number no,${name} AS name FROM meter_reading_tests x JOIN meters m ON m.id=x.meter_id LEFT JOIN addresses a ON a.id=m.address_id JOIN users u ON u.id=x.added_by WHERE x.done_at IS NULL AND ${here(user, 'meters')} ORDER BY x.taken_at DESC LIMIT 500`), [n] = await q('SELECT count(*) FILTER (WHERE done_at IS NULL)::int n,count(*)::int all FROM meter_reading_tests');
    return { on: await state(), n: n.n, any: n.all, list: L };
  });
  on('PUT', 'trial', 'meter-reading.test', async ({ user, body }) => {
    if (body.remove) {
      const F = await tx(async t => { const R = await t('DELETE FROM meter_reading_tests RETURNING photo_file f'); await log(t, user, 'Test readings deleted', `${R.length}`); return R; }); for (const f of new Set(F.map(x => x.f).filter(Boolean))) fs.rmSync(path.join(dir, f), { force: true }); return { removed: F.length };
    }
    need(typeof body.on === 'boolean', 'Bad request.'); await tx(async t => { await saveSetting(t, KEY, body.on ? { on: true, since: new Date().toISOString(), by: user.username } : { on: false }); await log(t, user, body.on ? 'Test mode switched on' : 'Test mode switched off', 'Meter reading'); }); changed(); return { on: await state() };
  });
  return { state, get, save, fix, remove, month };
}
