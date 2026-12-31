// The server part of the example module. It runs once, when the app starts.
export default function start(app) {
  const { on, q, tx, need, str, log, can, whereSql, at, changed } = app;
  // A right counts on an island. Everything here follows the island of its house.
  const isle = async id => (await q('SELECT location_id i FROM addresses WHERE id=$1', [id]))[0]?.i;

  // GET /api/x/example/stars. The third word is the right. The server checks it before this function runs: on one island or more, and the list has only those islands.
  on('GET', 'stars', at('example.see'), ({ user }) => q(`SELECT s.address_id id,a.name_en en,a.name_dv dv,s.note FROM example_stars s JOIN addresses a ON a.id=s.address_id WHERE ${whereSql(user, 'example.see', 'a.location_id')} ORDER BY a.name_en`));

  // PUT /api/x/example/stars/p0001. m[1] is what stands between the brackets. Only on the island of this house.
  on('PUT', 'stars/(p\\d+)', at('example.mark', ({ m }) => isle(m[1])), async ({ user, body, m }) => {
    const note = str(body.note, 200);
    await tx(async t => {
      const [a] = await t('SELECT id,name_en FROM addresses WHERE id=$1', [m[1]]); need(a, 'This house was not found.', 404);
      if (body.on) await t('INSERT INTO example_stars(address_id,note,user_id) VALUES($1,$2,$3) ON CONFLICT(address_id) DO UPDATE SET note=$2', [a.id, note, user.id]);
      else await t('DELETE FROM example_stars WHERE address_id=$1', [a.id]);
      await log(t, user, body.on ? 'Star given' : 'Star removed', a.name_en);
      await app.tell(t, 'changed', { house: a.id }); // other modules can hear "example.changed"
    });
    changed(); return {};
  });

  // Two houses changed places on the map, or a house moved to another number. The stars go along.
  app.hear('house.swapped', (t, { a, b }) => t('UPDATE example_stars SET address_id=CASE address_id WHEN $1 THEN $2 ELSE $1 END WHERE address_id IN ($1,$2)', [a, b]));
  app.hear('house.moved', async (t, { from, to }) => { await t('UPDATE example_stars SET address_id=$2 WHERE address_id=$1 AND NOT EXISTS(SELECT 1 FROM example_stars WHERE address_id=$2)', [from, to]); await t('DELETE FROM example_stars WHERE address_id=$1', [from]); });

  // Another module can ask: await app.ask('example', 'has', user, { house })
  app.answer('has', async ({ user, data }) => can(user, 'example.see', await isle(data.house)) && (await q('SELECT 1 FROM example_stars WHERE address_id=$1', [data.house])).length > 0);

  return {
    // Goes into the answer about one house, and into the map. user is null for people who are not signed in.
    house: async ({ user, id, island }) => can(user, 'example.see', island) ? { star: (await q('SELECT note FROM example_stars WHERE address_id=$1', [id]))[0] ?? null } : null,
    map: async ({ user }) => can(user, 'example.see', 'any') ? { stars: (await q(`SELECT s.address_id id FROM example_stars s JOIN addresses a ON a.id=s.address_id WHERE ${whereSql(user, 'example.see', 'a.location_id')}`)).map(x => x.id) } : null,
    counts: async () => [['Stars', (await q('SELECT count(*)::int n FROM example_stars'))[0].n]],
  };
}
