// The meters of a house, and what happens to them when a house moves.
import { monthOf } from './readings.js';
export function meterRoutes({ on, need, str, q, tx, log, hear }) {
  // The meters of one house. The list replaces the old one, or only adds to it.
  const saveMeters = async (t, id, L, add) => {
    const before = {}, after = {}, made = [], body = { meters: L }; need(L.length <= 60, 'That is too many meters.');
    const have = new Map((await t('SELECT id::int,kind,label,meter_number,fee FROM meters WHERE address_id=$1 AND active', [id])).map(x => [x.id, x]));
    const show = x => `${x.kind}, ${x.label}, ${x.meter_number}${x.fee ? ', monthly fee' : ''}`;
    if (!add) for (const o of have.values()) {
      if (body.meters.some(x => Number(x.id) === o.id)) continue;
      const used = (await t('SELECT 1 FROM readings WHERE meter_id=$1 LIMIT 1', [o.id])).length;
      await t(used ? 'UPDATE meters SET active=false WHERE id=$1' : 'DELETE FROM meters WHERE id=$1', [o.id]);
      before['meter ' + o.id] = show(o);
    }
    for (const x of body.meters) {
      const n = { kind: x.kind, label: str(x.label, 80), meter_number: str(x.number, 40), fee: x.fee === undefined ? x.id ? have.get(Number(x.id))?.fee ?? false : x.kind === 'electricity' && body.meters.find(y => y.kind === 'electricity' && !y.id) === x && !body.meters.some(y => y !== x && (y.fee ?? have.get(Number(y.id))?.fee)) : !!x.fee && x.kind === 'electricity' };
      need(['electricity', 'water'].includes(n.kind), 'Choose electricity or water for each meter.');
      need(n.meter_number, 'Fill in the number of every meter.');
      n.label ||= n.kind === 'water' ? 'Water' : 'Electricity';
      const o = add ? null : have.get(Number(x.id));
      if (o) {
        if (show(o) !== show(n)) { await t('UPDATE meters SET kind=$2,label=$3,meter_number=$4,fee=$5 WHERE id=$1', [o.id, n.kind, n.label, n.meter_number, n.fee]); before['meter ' + o.id] = show(o); after['meter ' + o.id] = show(n); }
      } else {
        const [r] = await t('INSERT INTO meters(address_id,kind,label,meter_number,fee) VALUES($1,$2,$3,$4,$5) RETURNING id', [id, n.kind, n.label, n.meter_number, n.fee]);
        after['meter ' + r.id] = show(n); made.push(Number(r.id));
      }
    }
    return { before, after, made };
  };
  const houseOf = async (t, id) => { const [a] = await t('SELECT id,name_en,name_dv,place_id FROM addresses WHERE id=$1 FOR UPDATE', [id]); need(a && !a.place_id, 'This address was not found.', 404); return a; };
  on('PUT', 'address/(p\\d+)/meters', 'addmeters', ({ user, m, body }) => tx(async t => { const a = await houseOf(t, m[1]); need(Array.isArray(body.meters), 'Bad request.'); const r = await saveMeters(t, a.id, body.meters); if (Object.keys(r.after).length || Object.keys(r.before).length) await log(t, user, 'Meters changed', a.name_en || a.name_dv || a.id, r.before, r.after); return {}; }));
  // Added while reading: the new meter joins the lists its house is already on this month.
  on('POST', 'address/(p\\d+)/meters', 'addmeters', ({ user, m, body }) => tx(async t => {
    const a = await houseOf(t, m[1]); need(Array.isArray(body.meters) && body.meters.length, 'Fill in the meter first.'); const r = await saveMeters(t, a.id, body.meters.map(x => ({ ...x, id: undefined })), true), M = monthOf() + '-01';
    await t('INSERT INTO reading_lists(month,user_id,meter_id,given_by,own) SELECT DISTINCT ON (l.user_id,n.id,l.own) l.month,l.user_id,n.id,l.given_by,l.own FROM reading_lists l JOIN meters m ON m.id=l.meter_id CROSS JOIN unnest($2::bigint[]) n(id) WHERE m.address_id=$1 AND l.month=$3 AND NOT l.meter_id=ANY($2) ON CONFLICT DO NOTHING', [a.id, r.made, M]);
    await log(t, user, 'Meters added', a.name_en || a.name_dv || a.id, null, r.after); return { ids: r.made };
  }));
  // Every meter with its last reading that counts, for the list in Meters. The screen knows the names of the houses.
  on('GET', 'meters', 'addmeters', () => q(`SELECT m.id::int,m.address_id a,m.kind,m.label,m.meter_number number,m.sub,r.value::float v,to_char(r.month,'YYYY-MM') AS month FROM meters m
    LEFT JOIN LATERAL (SELECT value,month FROM counted WHERE meter_id=m.id ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1) r ON true WHERE m.active ORDER BY m.address_id,m.kind,m.id`));
  on('GET', 'metered', ['addmeters', 'assign', 'read'], () => q('SELECT address_id a,array_agg(id::int ORDER BY id) m FROM meters WHERE active GROUP BY 1').then(r => Object.fromEntries(r.map(x => [x.a, x.m]))));

  // Another part of the app moves, joins or removes houses. Everything here runs inside the same change.
  hear('house.moved', async (t, { from, to, why }) => {
    // On a plot that has meters already, the new ones get the next numbers.
    if (why === 'assigned') { const N = await t('SELECT id::int,kind,fee FROM meters WHERE address_id=$1 AND active ORDER BY kind,id', [to]), Q = await t('SELECT id::int,kind,label,fee FROM meters WHERE address_id=$1 AND active ORDER BY kind,id', [from]); for (const k of ['electricity', 'water']) { let n = N.filter(y => y.kind === k).length; if (n) for (const y of Q.filter(y => y.kind === k)) await t('UPDATE meters SET label=$2,fee=$3 WHERE id=$1', [y.id, `Meter ${++n}`, y.fee && !N.some(z => z.fee)]); } }
    await t('UPDATE meters SET address_id=$2 WHERE address_id=$1', [from, to]);
  });
  hear('house.swapped', (t, { a, b }) => t('UPDATE meters SET address_id=CASE address_id WHEN $1 THEN $2 ELSE $1 END WHERE address_id IN ($1,$2)', [a, b]));
  // A house stays while someone has read its meters. Numbers that only came from a list go with it.
  hear('house.removing', async (t, { id }) => {
    need(!(await t("SELECT 1 FROM readings r JOIN meters m ON m.id=r.meter_id WHERE m.address_id=$1 AND r.no_location_reason IS DISTINCT FROM 'From a list' LIMIT 1", [id])).length, 'Someone has already read a meter of this house, so it stays.', 409);
    await t('DELETE FROM reading_lists WHERE meter_id IN (SELECT id FROM meters WHERE address_id=$1)', [id]); await t('DELETE FROM readings WHERE meter_id IN (SELECT id FROM meters WHERE address_id=$1)', [id]); await t('DELETE FROM meters WHERE address_id=$1', [id]);
  });
}
