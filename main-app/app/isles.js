// Nine more islands of Laamu (2.11.0): Isdhoo, Kalaidhoo, Dhabidhoo, Maabaidhoo, Mundhoo, Maamendhoo, Hithadhoo, Kunahandhoo, Maavah.
// They come once onto the map, after Fonadhoo has its place. Nothing that is there already is touched, and an island that someone removes later does not come back.
// isles.json comes from tools/isles.mjs. It is in the update, not in the public repository.
import fs from 'node:fs';
import path from 'node:path';
import { addDrawing, placeNow } from './islands.js';
import { okPlace, toLl } from './public/geo.js';
const json = JSON.stringify, plain = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}]/gu, '');
// The same island written in another way.
const ALSO = { Dhabidhoo: ['dhanbidhoo', 'dhambidhoo', 'dhabidhu', 'dhanbidhu'], Kalaidhoo: ['kalhaidhoo', 'kalaidhu', 'isdhookalaidhoo'], Isdhoo: ['isdhu', 'isdhookalaidhoo'], Maabaidhoo: ['mabaidhoo', 'maabaidhu'], Mundhoo: ['mundhu'], Maamendhoo: ['maamendhu', 'mamendhoo'], Hithadhoo: ['hithadhu'], Kunahandhoo: ['kunahandhu'], Maavah: ['maava', 'mavah'] };

export async function seedIsles({ q, tx, log }) {
  const f = path.join(import.meta.dirname, 'isles.json'), done = async t => Number((await t("SELECT value FROM settings WHERE key='isles'"))[0]?.value) >= 1; if (!fs.existsSync(f) || await done(q) || !okPlace(await placeNow(q))) return false;
  const { v, L } = JSON.parse(fs.readFileSync(f, 'utf8')); if (v !== 1) return false;
  return tx(async t => {
    await t('SELECT pg_advisory_xact_lock(1902)'); if (await done(t)) return false; await t("INSERT INTO settings VALUES('isles','1') ON CONFLICT(key) DO UPDATE SET value='1'"); await t('LOCK TABLE map_versions,locations IN EXCLUSIVE MODE');
    const has = await t('SELECT id,name,name_dv,coast FROM locations ORDER BY id'), cats = new Map((await t('SELECT id,lower(name) n FROM categories')).map(c => [c.n, c.id])); let n = 0;
    for (const G of L) {
      const same = has.find(l => [plain(G.name), ...ALSO[G.name] ?? []].includes(plain(l.name)) || G.dv && plain(l.name_dv) === plain(G.dv));
      // Someone added this island and gave it a drawing or houses: theirs stays as it is.
      if (same && (await t('SELECT 1 FROM drawings WHERE location_id=$1 UNION ALL SELECT 1 FROM addresses WHERE location_id=$1 LIMIT 1', [same.id])).length) continue;
      const c = (G.r.shore.d.match(/-?[\d.]+/g) ?? []).map(Number), C = []; for (let i = 1; i < c.length; i += 2) { const p = toLl(G.place, c[i - 1], c[i]); C.push([+p.lat.toFixed(6), +p.lng.toFixed(6)]); } const step = Math.ceil(C.length / 160), coast = C.filter((_, i) => i % step === 0);
      // Open to everyone. A note says that the drawing is a draft (locations.exact).
      const id = same ? (await t('UPDATE locations SET shown=true,name_dv=coalesce(name_dv,$2),coast=coalesce(coast,$3) WHERE id=$1 RETURNING id', [same.id, G.dv, json(coast)]))[0].id : (await t('INSERT INTO locations(id,name,name_dv,position,coast,shown) SELECT max(id)+1,$1,$2,max(position)+1,$3,true FROM locations RETURNING id', [G.name, G.dv, json(coast)]))[0].id;
      const w = await addDrawing(t, { island: id, name: G.name, file: G.file, r: G.r, rough: G.place }); await t('UPDATE drawings SET auto=true WHERE id=$1', [w]);
      // The categories of this map, by their names. A category that is not there is left out.
      const P = await t('SELECT id FROM addresses WHERE drawing_id=$1 ORDER BY length(id),id', [w]), K = P.map((a, i) => [a.id, cats.get(G.cats[i]?.toLowerCase())]).filter(k => k[1]); await t('UPDATE addresses a SET category_id=x.c FROM unnest($1::text[],$2::int[]) AS x(id,c) WHERE a.id=x.id', [K.map(k => k[0]), K.map(k => k[1])]);
      n++; await log(t, null, 'Island added', G.name);
    } return n > 0;
  });
}

// Kalaidhoo (once): a white square between two plots by the long road to Isdhoo looked like a road and reached into the sea. Only that piece goes away.
const PATCH = 'M9067.8 4064.2L9500.8 4510.8L9218.9 4771L8797.1 4314Z';
export async function fixPatch({ q, tx }) {
  if (Number((await q("SELECT value FROM settings WHERE key='isles_patch'"))[0]?.value) >= 1 || !(await q("SELECT 1 FROM settings WHERE key='isles'")).length) return false;
  return tx(async t => { await t('LOCK TABLE map_versions IN EXCLUSIVE MODE'); await t("INSERT INTO settings VALUES('isles_patch','1') ON CONFLICT(key) DO UPDATE SET value='1'"); return (await t("UPDATE drawings SET data=jsonb_set(data,'{ground}',to_jsonb(replace(data->>'ground',$1,''))) WHERE file_name='Kalaidhoo.svg' AND position($1 in data->>'ground')>0 RETURNING id", [PATCH])).length > 0; });
}
