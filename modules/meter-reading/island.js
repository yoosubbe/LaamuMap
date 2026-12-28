// The same house name can be on two islands. A list belongs to one island, so its names only mean houses there.
let known = false;
// Main apps before 2.5.0 have no islands. Then every house is on the first one.
export async function column(t) { return (known ||= (await t("SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='addresses' AND column_name='location_id'")).length > 0) ? 'a.location_id::int' : '1'; }
// The island of a list: where most of the meters are, and the first island while there are none.
export async function listIsland(t) {
  if (await column(t) === '1') return 1;
  return (await t('SELECT a.location_id::int i FROM meters m JOIN addresses a ON a.id=m.address_id WHERE m.active GROUP BY 1 ORDER BY count(*) DESC,1 LIMIT 1'))[0]?.i ?? 1;
}
