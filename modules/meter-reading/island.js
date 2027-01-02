import { can, where, whereSql, inIsles } from './kit.js';
// The same house name can be on two islands. A list belongs to one island, so its names only mean houses there.
export const column = async () => 'a.location_id::int';
// The island of a meter "m", or of another alias. null: a meter without a house. Only people with a right on all islands see those.
export const LOC = '(SELECT location_id::int FROM addresses WHERE id=m.address_id)', locOf = m => LOC.replace('m.address', m + '.address');
// A piece of SQL: may this person do this with the meter "m"?
export const here = (user, right, m = 'm') => whereSql(user, right, locOf(m));
// The islands of meters, houses, photos and readings, for at(). 0: without a house.
export const islands = q => {
  const nums = L => L.map(Number).filter(Number.isSafeInteger), go = async (sql, L) => L.length ? (await q(sql, [L])).map(x => x.i ?? 0) : [];
  const meters = L => go('SELECT DISTINCT a.location_id::int i FROM meters m LEFT JOIN addresses a ON a.id=m.address_id WHERE m.id=ANY($1::bigint[])', nums(L));
  return { meters, houses: L => go('SELECT DISTINCT location_id::int i FROM addresses WHERE id=ANY($1::text[])', L.filter(x => typeof x === 'string')),
    // A reading, a photo or something from test mode.
    work: id => /^[0-9a-f-]{36}$/.test(String(id ?? '')) ? go('SELECT DISTINCT a.location_id::int i FROM (SELECT meter_id FROM readings WHERE id=ANY($1::uuid[]) UNION SELECT meter_id FROM meter_reading_visits WHERE id=ANY($1::uuid[]) UNION SELECT meter_id FROM meter_reading_tests WHERE id=ANY($1::uuid[])) w JOIN meters m ON m.id=w.meter_id LEFT JOIN addresses a ON a.id=m.address_id', [id]) : [] };
};
// The island of a list: where most of the meters are, among the islands where this person may do this. The first island while there are none.
export async function listIsland(t, user, ...rights) {
  const mine = rights.length ? some(user, ...rights) : null;
  return (await t(`SELECT a.location_id::int i FROM meters m JOIN addresses a ON a.id=m.address_id WHERE m.active AND ${inIsles(mine, 'a.location_id')} GROUP BY 1 ORDER BY count(*) DESC,1 LIMIT 1`))[0]?.i ?? mine?.[0] ?? 1;
}
// Who can enter readings, for someone who gives out lists: only the readers of the islands where that person does this.
export const readersSql = (user, u = 'id') => { const L = where(user, 'assign'); return L === null ? `may_somewhere(${u},'read')` : L.length ? `EXISTS(SELECT 1 FROM unnest('{${L.map(Number)}}'::int[]) i WHERE may(${u},'read',i))` : 'false'; };
// The islands where someone has one of these rights. null: all of them.
export const some = (user, ...rights) => { const L = rights.map(r => where(user, r)); return L.includes(null) ? null : [...new Set(L.flat())]; };
