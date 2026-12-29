// Names to check: the English names that the app wrote from the Dhivehi of a drawing (names_to_check). Only for people who may edit names.
// The same Dhivehi name on several plots is one line, and a correction changes all of them.
const HERE = { house: 'addresses', road: 'roads' };
// L: [[kind, dv, en, how]]. Only names that really stand on the map come into the list.
export async function toCheck(t, island, L) {
  for (const [kind, dv, en, how] of L) await t(`INSERT INTO names_to_check(kind,location_id,dv,en,how) SELECT $1,$2,$3,$4,$5 WHERE EXISTS(SELECT 1 FROM ${HERE[kind]} WHERE location_id=$2 AND name_dv=$3 AND name_en=$4) ON CONFLICT DO NOTHING`, [kind, island, dv, en, how]);
}
export function nameRoutes({ on, need, str, q, tx, log, changed }) {
  // A name that someone changed in another place leaves the list by itself.
  const open = kind => `SELECT n.id,n.kind,n.dv,n.en,n.how,l.name island,count(*)::int n,min(a.id::text) at${kind === 'road' ? ',(array_agg(a.spots))[1]->0 spot' : ',NULL::jsonb spot'} FROM names_to_check n JOIN ${HERE[kind]} a ON a.location_id=n.location_id AND a.name_dv=n.dv AND a.name_en=n.en JOIN locations l ON l.id=n.location_id WHERE n.kind='${kind}' AND n.done_at IS NULL GROUP BY n.id,l.name`;
  on('GET', 'names/count', 'edit', async () => (await q(`SELECT count(*)::int n FROM (${open('house')} UNION ALL ${open('road')}) x`))[0]);
  on('GET', 'names', 'edit', async () => ({ open: await q(`${open('house')} UNION ALL ${open('road')} ORDER BY en,id`), done: await q("SELECT n.id,n.kind,n.dv,n.en was,n.now_en en,n.how,n.done_at at,u.username by FROM names_to_check n LEFT JOIN users u ON u.id=n.done_by WHERE n.done_at IS NOT NULL ORDER BY n.done_at DESC,n.id") }));
  // en: the right name. Without a change it was right. "again" puts a line back on the list.
  on('POST', 'names/(\\d+)', 'edit', ({ user, m, body }) => tx(async t => {
    const [n] = await t('SELECT * FROM names_to_check WHERE id=$1 FOR UPDATE', [m[1]]); need(n, 'This name was not found.', 404); const from = n.now_en ?? n.en, en = body.again ? n.en : str(body.en, 120); need(en, 'Write the English name.');
    const T = HERE[n.kind], [{ c }] = await t(`WITH u AS (UPDATE ${T} SET name_en=$4,updated_at=now()${n.kind === 'house' ? ',unverified=false' : ''} WHERE location_id=$1 AND name_dv=$2 AND name_en=$3 RETURNING 1) SELECT count(*)::int c FROM u`, [n.location_id, n.dv, from, en]); need(c, 'Someone changed this name already.', 409);
    await t(body.again ? 'UPDATE names_to_check SET now_en=NULL,done_at=NULL,done_by=NULL WHERE id=$1' : 'UPDATE names_to_check SET now_en=$2,done_at=now(),done_by=$3 WHERE id=$1', body.again ? [n.id] : [n.id, en, user.id]);
    if (en !== from) await log(t, user, 'English name corrected', en, { name_en: from }, { name_en: en }); return { n: c, changed: en !== from };
  }).then(r => { if (r.changed) changed(); return r; }));
}
