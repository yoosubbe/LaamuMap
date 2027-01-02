// The meters of a house, and what happens to them when a house moves.
import { monthOf, hidden, seesSql, onList } from './readings.js';
import { can, at, houses, businesses } from './kit.js';
import { here, islands } from './island.js';
import { CODE, CODE_COLS } from './codes.js';
// A contact number is personal: only people who may see the details of houses get it, and only they can change it.
export const phoneOf = v => { const t = String(v ?? '').trim(); return /^\+?[\d\s-]{3,20}$/.test(t) ? t.replace(/[\s-]/g, '') : t ? null : ''; };
// Every right has its own switch. The right to add is `addmeters`, from before there were four.
export const EDIT = 'meter-reading.edit', MOVE = 'meter-reading.move', DELETE = 'meter-reading.delete';
// Meters L come to a house that has meters already: the plain names get the next numbers, and the monthly fee counts once. Names that someone wrote stay.
// With same they were in this house already, for a business.
async function fit(t, L, to, same) {
  const N = (await t('SELECT id::int,kind,label,fee,business FROM meters WHERE address_id=$1 AND active ORDER BY kind,id', [to])).filter(x => !L.some(y => y.id === x.id)), paid = N.some(x => x.fee);
  for (const k of ['electricity', 'water']) {
    const H = N.filter(x => x.kind === k && !x.business), used = new Set(H.map(x => x.label)); let n = H.length;
    for (const y of L.filter(y => y.kind === k)) {
      y.label2 = y.label; y.fee2 = y.fee && (same || !paid);
      if (H.length && (same || !y.business) && /^(Electricity|Water|Meter \d+)$/i.test(y.label ?? '')) { do n++; while (used.has(`Meter ${n}`)); y.label2 = `Meter ${n}`; }
      if (y.label2 !== y.label || y.fee2 !== y.fee) await t('UPDATE meters SET label=$2,fee=$3 WHERE id=$1', [y.id, y.label2, y.fee2]);
    }
  }
}
// New in a house: the meter joins the lists its house is already on this month, unless it is on one itself.
const joinLists = (t, house, ids) => t('INSERT INTO reading_lists(month,user_id,meter_id,given_by,own) SELECT DISTINCT ON (l.user_id,n.id,l.own) l.month,l.user_id,n.id,l.given_by,l.own FROM reading_lists l JOIN meters m ON m.id=l.meter_id CROSS JOIN unnest($2::bigint[]) n(id) WHERE m.address_id=$1 AND l.month=$3 AND NOT l.meter_id=ANY($2) AND NOT EXISTS(SELECT 1 FROM reading_lists y WHERE y.meter_id=n.id AND y.month=$3) ON CONFLICT DO NOTHING', [house, ids, monthOf() + '-01']);
// Meters go to another house, or off their house when to is null. Readings and photos stay with the meter. Gives back what moved.
export async function moveTo(t, ids, to) {
  const moved = [];
  for (const id of ids) {
    const [x] = await t('SELECT id::int,address_id a,kind,label,meter_number no,fee FROM meters WHERE id=$1 AND active FOR UPDATE', [id]); if (!x || x.a === to) continue;
    // "Meter 2" was its place in the old house.
    const y = { ...x, label: /^Meter \d+$/i.test(x.label ?? '') ? x.kind === 'water' ? 'Water' : 'Electricity' : x.label }; if (to && x.kind === 'electricity' && !(await t("SELECT 1 FROM meters WHERE address_id=$1 AND active AND kind='electricity' LIMIT 1", [to])).length) y.fee = true;
    await t('UPDATE meters SET address_id=NULL,business=NULL,label=$2,fee=$3 WHERE id=$1', [id, y.label, y.fee]);
    // The house still pays its monthly fee, on another of its meters.
    if (x.a && x.fee) await t("UPDATE meters SET fee=true WHERE id=(SELECT id FROM meters WHERE address_id=$1 AND active AND kind='electricity' ORDER BY business NULLS FIRST,id LIMIT 1) AND NOT EXISTS(SELECT 1 FROM meters WHERE address_id=$1 AND active AND fee)", [x.a]);
    if (to) { await fit(t, [y], to); await t('UPDATE meters SET address_id=$2 WHERE id=$1', [id, to]); await joinLists(t, to, [id]); }
    moved.push(x);
  }
  return moved;
}
export function meterRoutes({ on, need, str, q, tx, log, hear, saveSetting }) {
  const I = islands(q), byHouse = c => I.houses([c.m[1]]), byMeter = c => I.meters([c.m[1]]), byIds = async c => [...await I.meters(Array.isArray(c.body.ids) ? c.body.ids : []), ...await I.houses([c.body.to])];
  // The meters of one house. The list replaces the old one, or only adds to it.
  // Without a house (id is null) it only knows the meter `only`. Each kind of change needs its own right.
  const may = (user, right, isle) => need(can(user, right, isle), 'Your account does not have the right to do this.', 403);
  const saveMeters = async (t, user, id, L, add, only = null) => {
    const isle = id ? (await t('SELECT location_id::int i FROM addresses WHERE id=$1', [id]))[0].i : 0;
    const before = {}, after = {}, made = [], body = { meters: L }; need(L.length <= 60, 'That is too many meters.');
    const have = new Map((await t('SELECT id::int,kind,label,meter_number,fee,sub,phone,net,business::int FROM meters WHERE active AND (address_id=$1 OR $1::text IS NULL AND address_id IS NULL AND id=$2)', [id, only])).map(x => [x.id, x]));
    const show = x => `${x.kind}, ${x.label}, ${x.meter_number}${x.net ? ', net meter' : ''}${x.fee ? ', monthly fee' : ''}${x.sub ? `, Sub ${x.sub}` : ''}${S.has(x.business) ? `, for ${S.get(x.business)}` : ''}`, S = new Map((id ? await businesses.list(t, id) : []).map(b => [Number(b.id), b.en || b.dv])), tel = can(user, 'contacts', isle);
    if (!add) for (const o of have.values()) {
      if (body.meters.some(x => Number(x.id) === o.id)) continue;
      may(user, DELETE, isle); const used = (await t('SELECT 1 FROM readings WHERE meter_id=$1 UNION ALL SELECT 1 FROM meter_reading_visits WHERE meter_id=$1 LIMIT 1', [o.id])).length;
      await t(used ? 'UPDATE meters SET active=false WHERE id=$1' : 'DELETE FROM meters WHERE id=$1', [o.id]);
      before['meter ' + o.id] = show(o);
    }
    for (const x of body.meters) {
      const n = { kind: x.kind, label: str(x.label, 80), meter_number: str(x.number, 40), fee: x.fee === undefined ? x.id ? have.get(Number(x.id))?.fee ?? false : x.kind === 'electricity' && body.meters.find(y => y.kind === 'electricity' && !y.id) === x && !body.meters.some(y => y !== x && (y.fee ?? have.get(Number(y.id))?.fee)) : !!x.fee && x.kind === 'electricity' };
      need(['electricity', 'water'].includes(n.kind), 'Choose electricity or water for each meter.');
      need(n.meter_number, 'Fill in the number of every meter.');
      n.label ||= n.kind === 'water' ? 'Water' : 'Electricity';
      const o = add ? null : have.get(Number(x.id));
      // What a screen does not send stays as it is. An older phone knows nothing about the Sub, the contact number and the business.
      n.sub = x.sub === undefined ? o?.sub ?? null : str(x.sub, 20).replace(/\D/g, '') || null; n.phone = x.phone === undefined || !tel ? o?.phone ?? null : phoneOf(x.phone); need(n.phone !== null || x.phone === undefined || !tel, 'Write the contact number with digits only, such as 7000000.'); n.phone ||= null;
      n.business = x.business === undefined ? o?.business ?? null : Number(x.business) || null; need(!n.business || n.business === o?.business || S.has(n.business), 'This business is no longer in this house.', 409);
      n.net = n.kind === 'electricity' && (x.net === undefined ? o?.net ?? false : !!x.net);
      if (o) {
        const called = (o.phone ?? null) !== n.phone;
        if (show(o) !== show(n) || called) { may(user, EDIT, isle); await t('UPDATE meters SET kind=$2,label=$3,meter_number=$4,fee=$5,sub=$6,phone=$7,business=$8,net=$9,look=CASE WHEN meter_number=$4 AND sub IS NOT DISTINCT FROM $6 THEN look END WHERE id=$1', [o.id, n.kind, n.label, n.meter_number, n.fee, n.sub, n.phone, n.business, n.net]); before['meter ' + o.id] = show(o); after['meter ' + o.id] = show(n) + (called ? ', contact number changed' : ''); }
      } else {
        may(user, 'addmeters', isle);
        // The number that the house had before meters had their own goes to its first meter. Who sees the number has it in the form already.
        if (id && !tel && !have.size && !made.length) n.phone = phoneOf(await houses.contactOf(t, id)) || null;
        // A second one without a name gets the next number, as on the printed list.
        if (!str(x.label, 80)) { const same = (await t('SELECT count(*)::int n FROM meters WHERE address_id=$1 AND active AND kind=$2 AND business IS NOT DISTINCT FROM $3::bigint', [id, n.kind, n.business]))[0].n; if (same) n.label = `Meter ${same + 1}`; }
        const [r] = await t('INSERT INTO meters(address_id,kind,label,meter_number,fee,sub,phone,business,net) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id', [id, n.kind, n.label, n.meter_number, n.fee, n.sub, n.phone, n.business, n.net]);
        after['meter ' + r.id] = show(n); made.push(Number(r.id));
      }
    }
    return { before, after, made };
  };
  // Once: the contact numbers of the houses go to their meters. They are copied, so nothing is lost on the houses.
  const copy = () => tx(async t => {
    await t('SELECT pg_advisory_xact_lock(1901)'); if ((await t("SELECT 1 FROM settings WHERE key='meter-reading.contacts'")).length) return;
    const C = (await houses.contacts(t)).map(x => [x.id, phoneOf(x.phone)]).filter(x => x[1]);
    const r = C.length ? await t('UPDATE meters m SET phone=x.p FROM unnest($1::text[],$2::text[]) x(a,p) WHERE m.address_id=x.a AND m.phone IS NULL RETURNING 1', [C.map(x => x[0]), C.map(x => x[1])]) : [];
    await saveSetting(t, 'meter-reading.contacts', { houses: C.length, meters: r.length });
  });
  copy().catch(e => console.error('  Contact numbers for meters: ' + e.message));
  const houseOf = async (t, id) => { const [a] = await t('SELECT id,name_en,name_dv,place_id FROM addresses WHERE id=$1 FOR UPDATE', [id]); need(a && !a.place_id, 'This address was not found.', 404); return a; };
  on('PUT', 'address/(p\\d+)/meters', at(['addmeters', EDIT, DELETE], byHouse), ({ user, m, body }) => tx(async t => { const a = await houseOf(t, m[1]); need(Array.isArray(body.meters), 'Bad request.'); const r = await saveMeters(t, user, a.id, body.meters); if (Object.keys(r.after).length || Object.keys(r.before).length) await log(t, user, 'Meters changed', a.name_en || a.name_dv || a.id, r.before, r.after); return {}; }));
  // One meter, from its own form. The other meters of the house stay as they are.
  on('PUT', 'meters/(\\d+)', at([EDIT, DELETE], byMeter), ({ user, m, body }) => tx(async t => {
    const [x] = await t('SELECT address_id a FROM meters WHERE id=$1 AND active', [m[1]]); need(x, 'This meter is no longer in the list.', 404); const a = x.a ? await houseOf(t, x.a) : { id: null, name_en: 'No house' }, id = Number(m[1]);
    const L = (await t('SELECT id::int,kind,label,meter_number number,fee FROM meters WHERE active AND (address_id=$1 OR $1::text IS NULL AND id=$2) ORDER BY id', [a.id, id])).filter(y => !body.remove || y.id !== id).map(y => y.id === id ? { kind: body.kind, label: body.label, number: body.number, fee: body.fee, sub: body.sub, phone: body.phone, business: body.business, net: body.net, id } : y);
    const r = await saveMeters(t, user, a.id, L, false, id); if (Object.keys(r.after).length || Object.keys(r.before).length) await log(t, user, body.remove ? 'Meter removed' : 'Meters changed', a.name_en || a.name_dv || a.id, r.before, r.after); return {};
  }));
  // Which meters of the house are for a business. The others of the house stay as they are.
  on('PUT', 'meters/business/(\\d+)', at(EDIT, async c => { const b = await businesses.get(q, Number(c.m[1])); return b ? I.houses([b.house]) : []; }), ({ user, m, body }) => tx(async t => {
    const b = await businesses.get(t, Number(m[1])); need(b, 'This business is no longer there.', 404); const a = await houseOf(t, b.house); need(Array.isArray(body.ids), 'Bad request.');
    const L = await t('SELECT id::int,kind,label,meter_number no,fee,business::int FROM meters WHERE address_id=$1 AND active ORDER BY kind,id', [a.id]), ids = new Set(body.ids.map(Number)), was = L.filter(x => x.business === Number(b.id)), now = L.filter(x => ids.has(x.id)), out = was.filter(x => !ids.has(x.id)); need(now.length === ids.size, 'One of these meters is no longer in this house. Open it again.', 409);
    if (out.length || now.some(x => !was.includes(x))) { await fit(t, out, a.id, true); await t('UPDATE meters SET business=CASE WHEN id=ANY($2) THEN $3::bigint END WHERE id=ANY($1)', [[...out, ...now].map(x => x.id), [...ids], b.id]); await log(t, user, 'Meters of a business changed', b.en || b.dv, { meters: was.map(x => x.no).join(', ') }, { meters: now.map(x => x.no).join(', ') }); }
    return {};
  }));
  // Added while reading: the new meter joins the lists its house is already on this month.
  on('POST', 'address/(p\\d+)/meters', at('addmeters', byHouse), ({ user, m, body }) => tx(async t => {
    const a = await houseOf(t, m[1]); need(Array.isArray(body.meters) && body.meters.length, 'Fill in the meter first.'); const r = await saveMeters(t, user, a.id, body.meters.map(x => ({ ...x, id: undefined })), true); await joinLists(t, a.id, r.made);
    await log(t, user, 'Meters added', a.name_en || a.name_dv || a.id, null, r.after); return { ids: r.made };
  }));
  // A new meter whose house is not known yet.
  on('POST', 'meters', 'addmeters', ({ user, body }) => tx(async t => { const r = await saveMeters(t, user, null, [{ ...body, id: undefined, business: null }], true); await log(t, user, 'Meters added', 'No house', null, r.after); return { ids: r.made }; }));
  // Several meters at once: to another house, off their house, or away.
  const several = async (t, body) => { const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(Number))]; need(ids.length && ids.length <= 500 && ids.every(Number.isSafeInteger), 'Choose the meters first.'); const L = await t('SELECT m.id::int,m.address_id a,m.kind,m.label,m.meter_number no,coalesce(a.name_en,a.name_dv,a.id) house FROM meters m LEFT JOIN addresses a ON a.id=m.address_id WHERE m.id=ANY($1) AND m.active ORDER BY m.kind,m.id FOR UPDATE OF m', [ids]); need(L.length === ids.length, 'One of these meters is no longer in the list. Open the list again.', 409); return L; };
  on('PUT', 'meters/move', at(MOVE, async c => [...await byIds(c), ...(c.body.to == null ? [0] : [])]), ({ user, body }) => tx(async t => {
    let a = null; if (body.to != null) { need(/^p\d+$/.test(body.to), 'Choose the house first.'); const [x] = await t('SELECT coalesce(place_id,id) id FROM addresses WHERE id=$1', [body.to]); need(x, 'This address was not found.', 404); a = await houseOf(t, x.id); }
    const L = await several(t, body), done = await moveTo(t, L.map(x => x.id), a?.id ?? null), to = a ? a.name_en || a.name_dv || a.id : 'No house', K = L.filter(x => done.some(y => y.id === x.id)), was = Object.fromEntries(K.map(x => [`meter ${x.no}`, x.house ?? 'No house']));
    if (K.length) await log(t, user, a ? 'Meters moved' : 'Meters taken off a house', K.length === 1 ? `${K[0].no}, to ${to}` : `${K.length} meters, to ${to}`, was, Object.fromEntries(Object.keys(was).map(k => [k, to]))); return { moved: K.length };
  }));
  on('PUT', 'meters/delete', at(DELETE, byIds), ({ user, body }) => tx(async t => {
    const L = await several(t, body), ids = L.map(x => x.id), used = (await t('SELECT DISTINCT meter_id::int id FROM (SELECT meter_id FROM readings WHERE meter_id=ANY($1) UNION ALL SELECT meter_id FROM meter_reading_visits WHERE meter_id=ANY($1)) x', [ids])).map(x => x.id);
    await t('UPDATE meters SET active=false WHERE id=ANY($1)', [used]); await t('DELETE FROM meters WHERE id=ANY($1) AND NOT id=ANY($2)', [ids, used]);
    await log(t, user, L.length === 1 ? 'Meter removed' : 'Meters removed', L.length === 1 ? L[0].house ?? 'No house' : `${L.length} meters`, Object.fromEntries(L.map(x => ['meter ' + x.id, `${x.kind}, ${x.label}, ${x.no}, ${x.house ?? 'No house'}`])), {}); return { removed: L.length };
  }));
  // Every meter with its last reading that counts, for the lists of meters. The screen knows the names of the houses.
  // Who only reads gets the meters of their own lists, those of friends too, and no others.
  on('GET', 'meters', at(['meter-reading.list', 'addmeters']), ({ user }) => q(`SELECT m.id::int,m.address_id a,m.kind,m.label,m.meter_number number,m.sub,m.fee,m.ctype,${CODE_COLS},(m.code_name IS NOT NULL OR m.code_category IS NOT NULL) AS own,m.net,m.look,m.list_name ln,m.business::int,CASE WHEN ${here(user, 'contacts')} THEN m.phone END phone,${hidden(user)} hid,CASE WHEN ${hidden(user)} THEN NULL ELSE r.value::float END v,CASE WHEN ${hidden(user)} THEN NULL ELSE r.back::float END back,CASE WHEN ${hidden(user)} THEN NULL ELSE to_char(r.month,'YYYY-MM') END AS month FROM meters m ${CODE}
    LEFT JOIN LATERAL (SELECT value,month,back FROM counted WHERE meter_id=m.id ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1) r ON true WHERE m.active AND (${here(user, 'meter-reading.list')} OR ${here(user, 'addmeters')}) AND (${[seesSql(user), ...[EDIT, MOVE, DELETE, 'addmeters'].map(r => here(user, r)), onList(user, 'm.id')].join(' OR ')}) ORDER BY m.address_id,m.kind,m.id`));
  on('GET', 'metered', at(['addmeters', 'assign', 'read']), ({ user }) => q(`SELECT address_id a,array_agg(id::int ORDER BY id) m FROM meters m WHERE active AND address_id IS NOT NULL AND ${here(user, 'meters')} GROUP BY 1`).then(r => Object.fromEntries(r.map(x => [x.a, x.m]))));

  // Another part of the app moves, joins or removes houses. Everything here runs inside the same change.
  hear('house.moved', async (t, { from, to, why, merge }) => {
    const L = await t('SELECT id::int,kind,label,fee,active,business::int FROM meters WHERE address_id=$1 ORDER BY kind,id', [from]);
    if (why === 'assigned' || why === 'merged') await fit(t, L.filter(x => x.active), to);
    if (merge) for (const y of L) await t('INSERT INTO meter_reading_moves(merge,meter_id,house,label,fee,business,new_label,new_fee) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING', [merge, y.id, from, y.label, y.fee, y.business, y.label2 ?? y.label, y.fee2 ?? y.fee]);
    await t('UPDATE meters SET address_id=$2 WHERE address_id=$1', [from, to]);
  });
  // Only what came with this merge goes back. What someone changed by hand after it stays changed.
  hear('house.unmerged', async (t, { merge, from, to }) => {
    await t(`UPDATE meters m SET address_id=$2,label=CASE WHEN m.label IS NOT DISTINCT FROM x.new_label THEN x.label ELSE m.label END,fee=CASE WHEN m.fee=x.new_fee THEN x.fee ELSE m.fee END,business=(SELECT id FROM businesses WHERE id=x.business)
      FROM meter_reading_moves x WHERE x.merge=$1 AND x.house=$2 AND m.id=x.meter_id AND m.address_id=$3`, [merge, from, to]);
    await t('DELETE FROM meter_reading_moves WHERE merge=$1 AND house=$2', [merge, from]);
  });
  hear('business.moved', (t, { id, to }) => t('UPDATE meters SET address_id=$2 WHERE business=$1', [id, to]));
  // The meters stay, and are of the house again.
  hear('business.removed', async (t, { id, house }) => { const L = await t('SELECT id::int,kind,label,fee FROM meters WHERE business=$1 AND active ORDER BY kind,id', [id]); await fit(t, L, house, true); await t('UPDATE meters SET business=NULL WHERE business=$1', [id]); });
  hear('house.swapped', (t, { a, b }) => t('UPDATE meters SET address_id=CASE address_id WHEN $1 THEN $2 ELSE $1 END WHERE address_id IN ($1,$2)', [a, b]));
  // A house stays while someone has read its meters. Numbers that only came from a list go with it.
  hear('house.removing', async (t, { id }) => {
    need(!(await t("SELECT 1 FROM readings r JOIN meters m ON m.id=r.meter_id WHERE m.address_id=$1 AND r.no_location_reason IS DISTINCT FROM 'From a list' UNION ALL SELECT 1 FROM meter_reading_visits v JOIN meters m ON m.id=v.meter_id WHERE m.address_id=$1 LIMIT 1", [id])).length, 'Someone has already read a meter of this house, so it stays.', 409);
    await t('DELETE FROM reading_lists WHERE meter_id IN (SELECT id FROM meters WHERE address_id=$1)', [id]); await t('DELETE FROM readings WHERE meter_id IN (SELECT id FROM meters WHERE address_id=$1)', [id]); await t('DELETE FROM meters WHERE address_id=$1', [id]);
  });
}
