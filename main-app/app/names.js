// Names to check: the English names that the app wrote from the Dhivehi of a drawing (names_to_check). Only for people who may edit names.
// The same Dhivehi name on several plots is one line, and a correction changes all of them.
import fs from 'node:fs';
import { at, whereSql } from './rights.js';
import path from 'node:path';
const HERE = { house: 'addresses', road: 'roads' };
// L: [[kind, dv, en, how]]. Only names that really stand on the map come into the list.
export async function toCheck(t, island, L) {
  for (const [kind, dv, en, how] of L) await t(`INSERT INTO names_to_check(kind,location_id,dv,en,how) SELECT $1,$2,$3,$4,$5 WHERE EXISTS(SELECT 1 FROM ${HERE[kind]} WHERE location_id=$2 AND name_dv=$3 AND name_en=$4) ON CONFLICT DO NOTHING`, [kind, island, dv, en, how]);
}
// English names compared with a printed map (gan.json, fixes: [[kind, dv, en, right]]). Once. A name that a person corrected or checked stays as it is.
// Every line goes to "Checked until now", so that a person sees what changed and can put it back.
export async function fixNames({ q, tx, log }) {
  const f = path.join(import.meta.dirname, 'gan.json'), done = async t => Number((await t("SELECT value FROM settings WHERE key='gan_names'"))[0]?.value) >= 1; if (await done(q) || !(Number((await q("SELECT value FROM settings WHERE key='gan'"))[0]?.value) >= 3) || !fs.existsSync(f)) return false;
  const { fixes } = JSON.parse(fs.readFileSync(f, 'utf8')); if (!fixes) return false;
  return tx(async t => {
    await t('SELECT pg_advisory_xact_lock(1902)'); if (await done(t)) return false; await t("INSERT INTO settings VALUES('gan_names','1') ON CONFLICT(key) DO UPDATE SET value='1'"); let n = 0;
    for (const [kind, dv, en, right] of fixes.L) {
      if ((await t('SELECT 1 FROM names_to_check WHERE kind=$1 AND location_id=4 AND dv=$2 AND en=$3 AND done_at IS NOT NULL', [kind, dv, en])).length) continue;
      const T = HERE[kind], L = en === right ? await t(`SELECT 1 FROM ${T} WHERE location_id=4 AND name_dv=$1 AND name_en=$2`, [dv, en]) : await t(`UPDATE ${T} SET name_en=$3,updated_at=now() WHERE location_id=4 AND name_dv=$1 AND name_en=$2${kind === 'house' ? ' AND unverified' : ''} RETURNING 1`, [dv, en, right]); if (!L.length) continue; if (en !== right) n += L.length;
      await t("INSERT INTO names_to_check(kind,location_id,dv,en,how,now_en,done_at,src) VALUES($1,4,$2,$3,'sound',$4,now(),$5) ON CONFLICT(kind,location_id,dv,en) DO UPDATE SET now_en=excluded.now_en,done_at=now(),src=excluded.src", [kind, dv, en, right, fixes.src]);
    }
    if (n) await log(t, null, 'English names of Gan corrected', `${n} plots, ${fixes.src}`); return n > 0;
  });
}
export function nameRoutes({ on, need, str, q, tx, log, changed }) {
  // A name that someone changed in another place leaves the list by itself.
  const open = (kind, user) => `SELECT n.id,n.kind,n.dv,n.en,n.how,n.src,l.name island,count(*)::int n,min(a.id::text) at${kind === 'road' ? ',(array_agg(a.spots))[1]->0 spot' : ',NULL::jsonb spot'} FROM names_to_check n JOIN ${HERE[kind]} a ON a.location_id=n.location_id AND a.name_dv=n.dv AND a.name_en=n.en JOIN locations l ON l.id=n.location_id WHERE n.kind='${kind}' AND ${whereSql(user, 'names', 'n.location_id')} AND n.done_at IS NULL GROUP BY n.id,l.name`;
  on('GET', 'names/count', at('names'), async ({ user }) => (await q(`SELECT count(*)::int n FROM (${open('house', user)} UNION ALL ${open('road', user)}) x`))[0]);
  on('GET', 'names', at('names'), async ({ user }) => ({ open: await q(`${open('house', user)} UNION ALL ${open('road', user)} ORDER BY en,id`), done: await q(`SELECT n.id,n.kind,n.dv,n.en was,n.now_en en,n.how,n.done_at at,coalesce(u.username,n.src) by FROM names_to_check n LEFT JOIN users u ON u.id=n.done_by WHERE n.done_at IS NOT NULL AND ${whereSql(user, 'names', 'n.location_id')} ORDER BY n.done_at DESC,n.id`) }));
  // en: the right name. Without a change it was right. "again" puts a line back on the list.
  on('POST', 'names/(\\d+)', at('names', async c => (await q('SELECT location_id i FROM names_to_check WHERE id=$1', [c.m[1]])).map(n => n.i)), ({ user, m, body }) => tx(async t => {
    const [n] = await t('SELECT * FROM names_to_check WHERE id=$1 FOR UPDATE', [m[1]]); need(n, 'This name was not found.', 404); const from = n.now_en ?? n.en, en = body.again ? n.en : str(body.en, 120); need(en, 'Write the English name.');
    const T = HERE[n.kind], [{ c }] = await t(`WITH u AS (UPDATE ${T} SET name_en=$4,updated_at=now()${n.kind === 'house' ? ',unverified=false' : ''} WHERE location_id=$1 AND name_dv=$2 AND name_en=$3 RETURNING 1) SELECT count(*)::int c FROM u`, [n.location_id, n.dv, from, en]); need(c, 'Someone changed this name already.', 409);
    await t(body.again ? 'UPDATE names_to_check SET now_en=NULL,done_at=NULL,done_by=NULL WHERE id=$1' : 'UPDATE names_to_check SET now_en=$2,done_at=now(),done_by=$3 WHERE id=$1', body.again ? [n.id] : [n.id, en, user.id]);
    if (en !== from) await log(t, user, 'English name corrected', en, { name_en: from }, { name_en: en }); return { n: c, changed: en !== from };
  }).then(r => { if (r.changed) changed(); return r; }));
}
