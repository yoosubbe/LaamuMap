import pg from 'pg';
import fs from 'node:fs';
const here = f => new URL(f, import.meta.url);
// How many rows every table has. After an update nothing may be missing.
export const countAll = async q => { const o = {}; for (const { n } of await q("SELECT c.relname n FROM pg_class c JOIN pg_namespace s ON s.oid=c.relnamespace WHERE s.nspname='public' AND c.relkind='r' ORDER BY 1")) o[n] = (await q(`SELECT count(*)::int c FROM "${n.replaceAll('"', '""')}"`))[0].c; return o; };
export const nothingLost = (before, after) => { for (const n in before) if (!(after[n] >= before[n])) throw Error(`The update would lose data (${n}: ${before[n]} rows before, ${after[n] ?? 0} after), so it was stopped.`); };
export async function open(opts) {
  const pool = new pg.Pool({ ...opts, max: 8 });
  pool.on('error', e => console.error('Database connection:', e.message));
  await pool.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())');
  const q = (t, v) => pool.query(t, v).then(r => r.rows);
  const tx = async fn => {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      const r = await fn((t, v) => c.query(t, v).then(x => x.rows));
      await c.query('COMMIT');
      return r;
    } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
  };
  const had = new Set((await q('SELECT name FROM migrations')).map(x => x.name));
  // 2.0.0 was tested coming from 1.9.0. An older map has to go to 1.9.0 first.
  if (had.has('001') && !had.has('008')) { await pool.end(); throw Error('This map is older than 1.9.0. Install update 1.9.0 first, then this one. Nothing was changed.'); }
  const before = had.has('001') && !had.has('010') ? await countAll(q) : null;
  if (!had.has('001')) {
    await tx(async t => {
      await t(fs.readFileSync(here('001.sql'), 'utf8'));
      const m = JSON.parse(fs.readFileSync(here('map.json'), 'utf8'));
      const bg = m.shapes.filter(s => !s.id).map(({ points, fill }) => ({ points, fill }));
      const S = m.shapes.filter(s => s.id);
      const [v] = await t('INSERT INTO map_versions(file_name,width,height,background,is_current) VALUES($1,$2,$3,$4,true) RETURNING id',
        ['Starting map', m.size[0], m.size[1], JSON.stringify(bg)]);
      await t('INSERT INTO addresses(id,name_en,block,plot_number) SELECT * FROM unnest($1::text[],$2::text[],$3::text[],$4::text[])',
        [S.map(s => s.id), S.map(s => s.name || null), S.map(s => s.block || null), S.map(s => s.number || null)]);
      await t('INSERT INTO plot_shapes(map_version_id,address_id,points,fill) SELECT $1,a,p::jsonb,f FROM unnest($2::text[],$3::text[],$4::text[]) AS x(a,p,f)',
        [v.id, S.map(s => s.id), S.map(s => JSON.stringify(s.points)), S.map(s => s.fill)]);
      await t(`INSERT INTO detail_fields(label,kind,choices,position) VALUES
        ('Owner','text',null,1),('Owner number','text',null,2),('Registry no.','text',null,3),('Plot size','text',null,4),
        ('Status','choice','["Occupied","Empty","Under construction"]',5)`);
      await t("INSERT INTO migrations(name) VALUES('001')");
    });
  }
  // 002: the map from the owner's own SVG. Plots keep the addresses they had.
  if (!(await q("SELECT 1 FROM migrations WHERE name='002'")).length) await tx(async t => {
    const m = JSON.parse(fs.readFileSync(here('map2.json'), 'utf8')), N = m.shapes.filter(s => s.new), S = m.shapes;
    await t('DELETE FROM map_versions');
    await t('INSERT INTO addresses(id,name_en,is_address) SELECT * FROM unnest($1::text[],$2::text[],$3::bool[])', [N.map(s => s.id), N.map(s => s.en), N.map(s => !s.other)]);
    await t(`UPDATE addresses a SET name_en=coalesce(a.name_en,x.en),name_dv=coalesce(a.name_dv,x.dv) FROM unnest($1::text[],$2::text[],$3::text[]) AS x(id,en,dv) WHERE a.id=x.id AND a.unverified`, [S.map(s => s.id), S.map(s => s.en), S.map(s => s.dv)]);
    await saveMap(t, 'Fonadhoo_LUP_copy.svg', m.size, m.background, S, null);
    await t(`DELETE FROM addresses a WHERE a.unverified AND a.name_en IS NULL AND a.name_dv IS NULL AND NOT EXISTS (SELECT 1 FROM plot_shapes WHERE address_id=a.id)
      AND NOT EXISTS (SELECT 1 FROM address_details WHERE address_id=a.id) AND NOT EXISTS (SELECT 1 FROM meters WHERE address_id=a.id)`);
    await t("INSERT INTO migrations(name) VALUES('002')");
  });
  // 003: show the drawing's own lines and names instead of filled plots.
  if (!(await q("SELECT 1 FROM migrations WHERE name='003'")).length) await tx(async t => {
    await t(`UPDATE map_versions v SET background=$1 WHERE jsonb_typeof(background)='array' AND (SELECT count(*) FROM plot_shapes WHERE map_version_id=v.id)=$2`, [fs.readFileSync(here('map3.json'), 'utf8'), JSON.parse(fs.readFileSync(here('map2.json'), 'utf8')).shapes.length]);
    await t("INSERT INTO migrations(name) VALUES('003')");
  });
  // 004: rights per person, categories, joined places, readings. Also the frames around pitches as areas of their own.
  if (!(await q("SELECT 1 FROM migrations WHERE name='004'")).length) await tx(async t => {
    await t(fs.readFileSync(here('004.sql'), 'utf8'));
    const X = JSON.parse(fs.readFileSync(here('map4.json'), 'utf8')), n2 = JSON.parse(fs.readFileSync(here('map2.json'), 'utf8')).shapes.length;
    const vs = await t('SELECT id FROM map_versions v WHERE (SELECT count(*) FROM plot_shapes WHERE map_version_id=v.id)=$1', [n2]);
    if (vs.length) {
      const [{ n }] = await t('SELECT coalesce(max(substr(id,2)::int),0) n FROM addresses'), ids = X.map((_, i) => 'p' + String(Number(n) + i + 1).padStart(4, '0'));
      await t('INSERT INTO addresses(id,is_address) SELECT x,false FROM unnest($1::text[]) x', [ids]);
      for (const v of vs) await t('INSERT INTO plot_shapes(map_version_id,address_id,points,fill) SELECT $1,a,p::jsonb,$4 FROM unnest($2::text[],$3::text[]) AS x(a,p)', [v.id, ids, X.map(o => JSON.stringify(o.points)), '#ffffff']);
    }
    await t("INSERT INTO migrations(name) VALUES('004')");
  });
  // 005: settings per person, reading lists, late readings, prices, house photos, underground lines.
  if (!(await q("SELECT 1 FROM migrations WHERE name='005'")).length) await tx(async t => { await t(fs.readFileSync(here('005.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('005')"); });
  // 006: corrections, and points measured with a phone.
  if (!(await q("SELECT 1 FROM migrations WHERE name='006'")).length) await tx(async t => { await t(fs.readFileSync(here('006.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('006')"); });
  // 007: meters apart from names, own lists, requests of all kinds, closed roads, shops.
  if (!(await q("SELECT 1 FROM migrations WHERE name='007'")).length) await tx(async t => { await t(fs.readFileSync(here('007.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('007')"); });
  // 008: pre-reading lists, houses without a place, named lists, four decimals.
  if (!(await q("SELECT 1 FROM migrations WHERE name='008'")).length) await tx(async t => { await t(fs.readFileSync(here('008.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('008')"); });
  // 009: locations, rights of modules.
  if (!had.has('009')) await tx(async t => {
    const was = await t('SELECT id,rights FROM users'); await t(fs.readFileSync(here('009.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('009')");
    const now = new Map((await t('SELECT id,rights FROM users')).map(u => [u.id, u.rights])); for (const u of was) if (!u.rights.every(r => now.get(u.id)?.includes(r))) throw Error('The update would take away rights, so it was stopped.');
    if (before) nothingLost(before, await countAll(t));
  });
  // 010: businesses, road names, divided blocks, two houses that are one. The road names come from the owner's own drawing.
  if (!had.has('010')) await tx(async t => {
    await t(fs.readFileSync(here('010.sql'), 'utf8')); const R = JSON.parse(fs.readFileSync(here('roads.json'), 'utf8'));
    await t('INSERT INTO roads(name_en,name_dv,spots) SELECT e,d,s::jsonb FROM unnest($1::text[],$2::text[],$3::text[]) AS x(e,d,s)', [R.map(x => x.en || null), R.map(x => x.dv || null), R.map(x => JSON.stringify(x.s))]);
    await t("INSERT INTO migrations(name) VALUES('010')"); if (before) nothingLost(before, await countAll(t));
  });
  // 011: houses that are lived in, under construction or empty.
  if (!had.has('011')) await tx(async t => { await t(fs.readFileSync(here('011.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('011')"); if (before) nothingLost(before, await countAll(t)); });
  // 012: blocks drawn by driving.
  if (!had.has('012')) await tx(async t => { await t(fs.readFileSync(here('012.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('012')"); if (before) nothingLost(before, await countAll(t)); });
  // 013: more islands. The coast comes from an open satellite picture.
  if (!had.has('013')) await tx(async t => {
    await t(fs.readFileSync(here('013.sql'), 'utf8')); const S = JSON.parse(fs.readFileSync(here('islands.json'), 'utf8'));
    for (const i of S.islands) await t('INSERT INTO locations(id,name,position,name_dv,coast) VALUES($1,$2,$1,$3,$4) ON CONFLICT(id) DO UPDATE SET coast=$4', [i.id, i.name, i.dv, JSON.stringify(i.coast)]);
    await t("INSERT INTO settings VALUES('reef',$1) ON CONFLICT DO NOTHING", [JSON.stringify(S.reef)]);
    await t("INSERT INTO migrations(name) VALUES('013')"); if (before) nothingLost(before, await countAll(t));
  });
  // 014: roads drawn by driving.
  if (!had.has('014')) await tx(async t => { await t(fs.readFileSync(here('014.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('014')"); if (before) nothingLost(before, await countAll(t)); });
  if (!had.has('015')) await tx(async t => { await t(fs.readFileSync(here('015.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('015')"); if (before) nothingLost(before, await countAll(t)); });
  if (!had.has('016')) await tx(async t => { await t(fs.readFileSync(here('016.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('016')"); if (before) nothingLost(before, await countAll(t)); });
  if (!had.has('017')) await tx(async t => { await t(fs.readFileSync(here('017.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('017')"); if (before) nothingLost(before, await countAll(t)); });
  if (!had.has('018')) await tx(async t => { await t(fs.readFileSync(here('018.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('018')"); if (before) nothingLost(before, await countAll(t)); });
  if (!had.has('019')) await tx(async t => { await t(fs.readFileSync(here('019.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('019')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.10.1: names compared with a map of another source.
  if (!had.has('020')) await tx(async t => { await t(fs.readFileSync(here('020.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('020')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.11.0: blocks that move by themselves.
  if (!had.has('021')) await tx(async t => { await t(fs.readFileSync(here('021.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('021')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.12.0: the islands are open to everyone, places with a pin.
  if (!had.has('022')) await tx(async t => { await t(fs.readFileSync(here('022.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('022')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.13.0: groups of people with islands.
  if (!had.has('023')) await tx(async t => { await t(fs.readFileSync(here('023.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('023')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.15.0: statistics.
  if (!had.has('024')) await tx(async t => { await t(fs.readFileSync(here('024.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('024')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.16.0: the pieces of the map, counted.
  if (!had.has('025')) await tx(async t => { await t(fs.readFileSync(here('025.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('025')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.17.0: Edit the map.
  if (!had.has('026')) await tx(async t => { await t(fs.readFileSync(here('026.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('026')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.19.0: islands in the statistics.
  if (!had.has('027')) await tx(async t => { await t(fs.readFileSync(here('027.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('027')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.20.0: a right for every button, and single ticks for one person.
  if (!had.has('028')) await tx(async t => { await t(fs.readFileSync(here('028.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('028')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.22.0: people stay signed in, and limits for devices.
  if (!had.has('029')) await tx(async t => { await t(fs.readFileSync(here('029.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('029')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.23.0: drawings bend to the points and drives.
  if (!had.has('030')) await tx(async t => { await t(fs.readFileSync(here('030.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('030')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.24.0: steps for each island, and a list of the changes of roads.
  if (!had.has('031')) await tx(async t => { await t(fs.readFileSync(here('031.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('031')"); if (before) nothingLost(before, await countAll(t)); });
  // 2.25.0: what moved by itself waits for a yes.
  if (!had.has('033')) await tx(async t => { await t(fs.readFileSync(here('033.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('033')"); if (before) nothingLost(before, await countAll(t)); });
  // Free accounts, and what somebody may use in one day.
  if (!had.has('032')) await tx(async t => { await t(fs.readFileSync(here('032.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('032')"); if (before) nothingLost(before, await countAll(t)); });
  if (!had.has('034')) await tx(async t => { await t(fs.readFileSync(here('034.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('034')"); if (before) nothingLost(before, await countAll(t)); });
  // Every place can have its own level on the map.
  if (!had.has('035')) await tx(async t => { await t(fs.readFileSync(here('035.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('035')"); if (before) nothingLost(before, await countAll(t)); });
  // A logo has a size for far away and one for close by.
  if (!had.has('036')) await tx(async t => { await t(fs.readFileSync(here('036.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('036')"); if (before) nothingLost(before, await countAll(t)); });
  // 037: a plot can be a green zone.
  if (!had.has('037')) await tx(async t => { await t(fs.readFileSync(here('037.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('037')"); if (before) nothingLost(before, await countAll(t)); });
  // The first page for groups and people.
  if (!had.has('038')) await tx(async t => { await t(fs.readFileSync(here('038.sql'), 'utf8')); await t("INSERT INTO migrations(name) VALUES('038')"); if (before) nothingLost(before, await countAll(t)); });
  return { q, tx, end: () => pool.end() };
}

// Stores a map version and makes it the one in use. Runs inside the caller's transaction.
export async function saveMap(t, name, size, background, S, userId) {
  await t('UPDATE map_versions SET is_current=false WHERE is_current');
  const [v] = await t('INSERT INTO map_versions(file_name,width,height,background,is_current,uploaded_by) VALUES($1,$2,$3,$4,true,$5) RETURNING id', [name, size[0], size[1], JSON.stringify(background), userId]);
  await t('INSERT INTO plot_shapes(map_version_id,address_id,points,fill) SELECT $1,a,p::jsonb,f FROM unnest($2::text[],$3::text[],$4::text[]) AS x(a,p,f)', [v.id, S.map(s => s.id), S.map(s => JSON.stringify(s.points)), S.map(s => s.fill)]);
  return v.id;
}
