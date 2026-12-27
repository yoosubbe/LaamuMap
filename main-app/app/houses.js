// Everything that makes, renames, moves or removes a house. The main app owns the houses, modules ask for changes here.
import { can } from './rights.js';
export const norm = s => (s ?? '').normalize('NFC').toLowerCase().replace(/[\s'’"().,_/-]+/g, '');
// How many letters two names differ. 9 means: too different to look at.
export const far = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
// True when the house "a" has a plot on the map in use.
export const PLACED = "EXISTS(SELECT 1 FROM plot_shapes s JOIN map_versions v ON v.id=s.map_version_id JOIN addresses b ON b.id=s.address_id WHERE v.is_current AND (b.id=a.id OR b.place_id=a.id))";

export function houseTools({ need, log, tell, whole }) {
  const nextId = async t => { await t('SELECT pg_advisory_xact_lock(1901)'); const [{ n }] = await t('SELECT coalesce(max(substr(id,2)::int),0) n FROM addresses'); return 'p' + String(Number(n) + 1).padStart(4, '0'); };
  // Another spelling of the same house, so that lists find it next time.
  const alias = async (t, id, name) => { const w = norm(name), [a] = await t('SELECT name_en,name_dv FROM addresses WHERE id=$1', [id]); if (w && a && w !== norm(a.name_en) && w !== norm(a.name_dv)) await t('INSERT INTO house_names VALUES($1,$2) ON CONFLICT(name) DO UPDATE SET address_id=$2', [w, id]); };
  return {
    norm, far, PLACED, alias,
    async create(t, name) { const id = await nextId(t); await t('INSERT INTO addresses(id,name_en,is_address,unverified) VALUES($1,$2,true,false)', [id, name]); return id; },
    async contact(t, id, tel) {
      const f = (await t("SELECT id FROM detail_fields WHERE lower(label)='contact number' AND NOT hidden LIMIT 1"))[0]?.id ?? (await t("INSERT INTO detail_fields(label,kind,position) SELECT 'Contact number','phone',coalesce(max(position),0)+1 FROM detail_fields RETURNING id"))[0].id;
      await t('INSERT INTO address_details VALUES($1,$2,$3) ON CONFLICT(address_id,field_id) DO UPDATE SET value=$3', [id, f, tel]);
    },
    // Only a house that never had a plot. Modules say no, or remove their own things, when they hear "house.removing".
    async remove(t, user, id) {
      whole();
      const [h] = await t(`SELECT a.*,${PLACED} placed FROM addresses a WHERE id=$1 FOR UPDATE`, [id]); need(h && !h.placed && !h.place_id && !h.is_place, 'This house was not found.', 404);
      need(!(await t('SELECT 1 FROM plot_shapes WHERE address_id=$1 LIMIT 1', [h.id])).length, 'This house was on an older map, so it stays.', 409);
      await tell(t, 'house.removing', { id: h.id, user }); await t('DELETE FROM address_details WHERE address_id=$1', [h.id]); await t('DELETE FROM addresses WHERE id=$1', [h.id]); await log(t, user, 'House removed', h.name_en || h.name_dv);
    },
    // A house from a list goes to its plot. The plot keeps its own number, so old links still work.
    // how: 'same' it is the house that stands there, 'new' the plot gets the name of this house.
    async assign(t, user, id, to, how) {
      whole();
      const [h] = await t(`SELECT a.*,${PLACED} placed FROM addresses a WHERE id=$1`, [id]); need(h && !h.place_id, 'This house was not found.', 404); need(!h.placed, 'This house already has its place on the map.', 409); const [x] = await t('SELECT coalesce(place_id,id) id FROM addresses WHERE id=$1', [String(to ?? '')]), [p] = x ? await t(`SELECT a.*,${PLACED} placed FROM addresses a WHERE id=$1`, [x.id]) : []; need(p?.placed && p.id !== h.id, 'Choose a plot on the map.'); await t('SELECT 1 FROM addresses WHERE id=ANY($1) FOR UPDATE', [[h.id, p.id]]);
      const named = !!(p.name_en || p.name_dv), rename = how === 'new' && named; if (rename) need(can(user, 'edit'), 'Your account cannot change names.', 403); need(!named || rename || how === 'same', `${p.name_en || p.name_dv} is on this plot. Say if it is the same house.`, 409);
      if (!named || rename) await t('UPDATE addresses SET name_en=$2,name_dv=$3,is_address=true,unverified=false,category_id=coalesce(category_id,$4),plot_number=coalesce(plot_number,$5),updated_at=now() WHERE id=$1', [p.id, h.name_en, h.name_dv, h.category_id, h.plot_number]); else for (const w of [h.name_en, h.name_dv]) await alias(t, p.id, w);
      await t('UPDATE house_names SET address_id=$2 WHERE address_id=$1', [h.id, p.id]);
      await tell(t, 'house.moved', { from: h.id, to: p.id, why: 'assigned', user });
      await t('INSERT INTO address_details SELECT $2,field_id,value FROM address_details WHERE address_id=$1 ON CONFLICT DO NOTHING', [h.id, p.id]); await t('DELETE FROM address_details WHERE address_id=$1', [h.id]);
      // Everything else that points to the house moves along, also things that later versions add.
      for (const f of await t("SELECT c.conrelid::regclass::text tb,a.attname col FROM pg_constraint c JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1] WHERE c.contype='f' AND c.confrelid='addresses'::regclass")) if (!['address_details', 'house_names', 'addresses', 'plot_shapes'].includes(f.tb)) await t(`UPDATE ${f.tb} SET ${f.col}=$2 WHERE ${f.col}=$1 AND NOT EXISTS(SELECT 1 FROM ${f.tb} WHERE ${f.col}=$2)`, [h.id, p.id]);
      await t('DELETE FROM shops WHERE address_id=$1', [h.id]); const old = (await t('SELECT 1 FROM plot_shapes WHERE address_id=$1 LIMIT 1', [h.id])).length; if (old) await t('UPDATE addresses SET name_en=NULL,name_dv=NULL WHERE id=$1', [h.id]); else await t('DELETE FROM addresses WHERE id=$1', [h.id]);
      await log(t, user, 'House assigned', `${h.name_en || h.name_dv}${named ? `, on the plot of ${p.name_en || p.name_dv}` : ''}`); return p.id;
    },
  };
}
