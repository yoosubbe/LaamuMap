// Shops, cafés and restaurants in the houses. A house can have several, and each keeps its number for ever.
import { can, at, homeSql } from './rights.js';
import { within, onEdge } from './public/cut.js';
import { PLACED } from './houses.js';
import { SHOWN, isleOf } from './islands.js';
import { TYPES } from './public/kinds.js';
import { iconsNow } from './levels.js';
import { logoFrom, tidyLogos, SIZES } from './logos.js';
// place: not a business, such as a jetty or a park. A place without a house (address_id is null) stands by itself on its island.
export { TYPES };
// Who may see one that stands by itself. An island without any house is never closed.
export const ALONE = 'EXISTS(SELECT 1 FROM locations l WHERE l.id=b.location_id AND (l.shown OR NOT EXISTS(SELECT 1 FROM addresses WHERE location_id=l.id)))';
const named = b => b.name_en || b.name_dv, SEE = "id,address_id house,name_en en,name_dv dv,type,public,whole";
// Where the areas are on the map in use: at() gives the area under a point, near() how far the closest one is.
export async function landOf(t, ids) {
  const L = await t('SELECT s.address_id id,s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=(SELECT id FROM map_versions WHERE is_current) AND (a.id=ANY($1) OR a.place_id=ANY($1))', [ids]);
  return { n: L.length, at: (x, y) => L.find(s => within(s.p, x, y))?.id ?? null, near: (x, y) => L.length ? Math.min(...L.map(s => within(s.p, x, y) ? 0 : onEdge(s.p, x, y).d)) : 1e9 };
}
// The house of a business moved, and this business belongs somewhere else. "from" is where the modules think it is.
export async function tellMoved(host, t, user, b, from, to) { if (!to || to === from) return; await t('UPDATE businesses SET address_id=$2 WHERE id=$1', [b.id, to]); await host.tell(t, 'business.moved', { id: b.id, from, to, user }); }
// The two calls that modules get, see section 10 of the module kit.
export const businessTools = () => ({
  list: (t, house) => t(`SELECT ${SEE} FROM businesses WHERE ${house ? 'address_id=$1' : 'address_id IS NOT NULL'} ORDER BY id`, house ? [house] : []),
  get: async (t, id) => (await t(`SELECT ${SEE} FROM businesses WHERE id=$1`, [Number(id) || 0]))[0] ?? null,
});
// Which ones somebody gets: b is the business, a its house.
export const SEEN = user => `(a.id IS NOT NULL AND ${PLACED} OR b.address_id IS NULL) AND (${homeSql(user, 'coalesce(a.location_id,b.location_id)')} OR b.public AND (a.id IS NOT NULL AND ${SHOWN} OR b.address_id IS NULL AND ${ALONE}))`;
// For the map: only what is drawn or searched. People who are not signed in never hear of one that is not public.
export const onMap = (q, user) => q(`SELECT b.id,b.address_id a,b.name_en en,b.name_dv dv,b.type t,b.whole w,b.x,b.y,b.level l,b.logo g,CASE WHEN b.logo IS NOT NULL AND b.logo_size<>1 THEN b.logo_size END z,CASE WHEN b.logo IS NOT NULL AND b.logo_far<>1 THEN b.logo_far END f,CASE WHEN b.also<>'{}' THEN b.also END o${user ? ',CASE WHEN NOT b.public THEN true END p' : ''},b.location_id i,b.drawing_id d FROM businesses b LEFT JOIN addresses a ON a.id=b.address_id WHERE ${SEEN(user)} ORDER BY b.id`).then(L => L.map(b => Object.fromEntries(Object.entries(b).filter(([, v]) => v !== null && v !== false))));
export const ofHouse = (q, user, id) => q(`SELECT id,name_en en,name_dv dv,also,type,whole,x,y,phone,week,friday,note,public,logo${user ? ',level,logo_size size,logo_far far' : ''} FROM businesses WHERE address_id=$1 ${user ? '' : 'AND public'} ORDER BY id`, [id]);

export const oneAlone = async (q, user, id) => (await q(`SELECT id,name_en en,name_dv dv,also,type,whole,x,y,phone,week,friday,note,public,logo${user ? ',level,logo_size size,logo_far far' : ''},location_id i FROM businesses b WHERE id=$1 AND address_id IS NULL AND (${homeSql(user, 'b.location_id')} OR public AND ${ALONE})`, [id]))[0] ?? null;

export function businessRoutes({ on, need, str, tx, log, changed, host, hours, islesOf, q }) {
  // The islands that a change touches: where it stands now, and where the pin or the house is.
  const pinned = async b => Number.isFinite(Number(b.x)) && Number.isFinite(Number(b.y)) && b.x != null ? [(await isleOf(q, Number(b.x), Number(b.y))).location] : [], ofBiz = async id => (await q('SELECT coalesce(a.location_id,b.location_id) i FROM businesses b LEFT JOIN addresses a ON a.id=b.address_id WHERE b.id=$1', [id])).map(b => b.i);
  const num = v => v == null || v === '' ? null : Number(v), names = v => { const L = (Array.isArray(v) ? v : String(v ?? '').split(/[,،\n]/)).map(x => str(x, 80)).filter(Boolean); need(L.length <= 12, 'Twelve common names are enough.'); return [...new Map(L.map(x => [x.toLowerCase(), x])).values()]; };
  // Checks what the form sends. The pin has to be on the house, or close beside it.
  const read = async (t, b, house) => {
    const v = { name_en: str(b.en) || null, name_dv: str(b.dv) || null, also: names(b.also), type: TYPES.includes(b.type) ? b.type : 'shop', whole: b.whole === true, x: num(b.x), y: num(b.y), public: b.public !== false, phone: str(b.phone, 30) || null, week: hours(b.week, 'Saturday to Thursday'), friday: hours(b.friday, 'Friday'), note: str(b.note, 120) || null };
    // Nothing sent (a page that was opened before 2.28.0): it stays as it is. Empty: like its kind.
    if (b.level !== undefined) { v.level = str(b.level, 12) || null; need(!v.level || (await iconsNow(t)).levels.some(l => l.id === v.level), 'This level is not there any more. Choose another.'); }
    if (b.logo !== undefined) v.logo = await logoFrom(t, need, b.logo); for (const [k, c] of [['size', 'logo_size'], ['far', 'logo_far']]) if (b[k] !== undefined) { v[c] = Number(b[k]); need(v[c] >= SIZES[0] && v[c] <= SIZES[1], 'Choose how big the logo is.'); }
    need(v.name_en || v.name_dv, house === null ? 'Write the name of the place.' : 'Write the name of the business.'); need(!v.phone || /^[+\d][\d\s-]{5,}$/.test(v.phone), 'Write the phone number with digits only.');
    need((v.x === null) === (v.y === null) && [v.x, v.y].every(n => n === null || Number.isFinite(n) && Math.abs(n) < 1e5) && (v.whole || v.x !== null), 'Put the pin on the map first.');
    if (house === null) { need(!v.whole && v.x !== null, 'Put the pin on the map first.'); const s = await isleOf(t, v.x, v.y); return [{ ...v, address_id: null, location_id: s.location, drawing_id: s.drawing }, null]; }
    const [a] = await t(`SELECT a.*,${PLACED} placed FROM addresses a WHERE id=$1`, [house]); need(a && !a.place_id && a.placed, 'This address was not found.', 404); if (v.x !== null) need((await landOf(t, [house])).near(v.x, v.y) < 45, 'The pin is too far from this house.'); return [{ ...v, address_id: a.id, location_id: null, drawing_id: null }, a];
  };
  const cols = v => Object.entries(v), house = a => a.name_en || a.name_dv || (a.plot_number ? `Plot ${a.plot_number}` : a.id), done = p => p.then(r => { changed(); return r; });
  on('POST', 'businesses', at('edit', c => c.body.alone === true ? pinned(c.body) : islesOf([c.body.house])), ({ user, body }) => done(tx(async t => {
    const [v, a] = await read(t, body, body.alone === true ? null : str(body.house, 20)), C = cols(v), [r] = await t(`INSERT INTO businesses(added_by,${C.map(c => c[0])}) VALUES($1,${C.map((_, i) => '$' + (i + 2))}) RETURNING id`, [user.id, ...C.map(c => c[1])]);
    await log(t, user, a ? 'Business added' : 'Place added', named(v), null, { ...(a && { house: house(a) }), type: v.type, public: v.public, ...(v.logo && { logo: 'own logo' }) }); return r;
  })));
  on('PUT', 'businesses/(\\d+)', at('edit', async c => [...await ofBiz(c.m[1]), ...c.body.remove ? [] : c.body.alone === true ? await pinned(c.body) : await islesOf([c.body.house])]), ({ user, m, body }) => done(tx(async t => {
    const [o] = await t('SELECT * FROM businesses WHERE id=$1 FOR UPDATE', [m[1]]); need(o, 'This business was not found.', 404);
    if (body.remove) { if (o.address_id) { host.whole(); await host.tell(t, 'business.removed', { id: o.id, house: o.address_id, user }); } await t('DELETE FROM businesses WHERE id=$1', [o.id]); await tidyLogos(t); await log(t, user, o.address_id ? 'Business removed' : 'Place removed', named(o)); return {}; }
    const to = body.alone === true ? null : str(body.house, 20) || o.address_id, [v, a] = await read(t, body, to), C = cols(v), before = {}, after = {};
    for (const [k, x] of C) if (!['x', 'y', 'address_id', 'location_id', 'drawing_id'].includes(k) && JSON.stringify(x) !== JSON.stringify(o[k])) { before[k] = o[k]; after[k] = x; }
    if ('level' in after) { const { levels } = await iconsNow(t), n = id => levels.find(l => l.id === id)?.name ?? 'like its kind'; before.level = n(before.level); after.level = n(after.level); }
    if ('logo' in after) { before.logo = o.logo ? 'own logo' : 'none'; after.logo = v.logo ? o.logo ? 'another logo' : 'own logo' : 'none'; }
    // Modules know only what stands in a house. For them one that leaves its house is gone, and its meters stay with the house.
    if (o.address_id && !to) { host.whole(); await host.tell(t, 'business.removed', { id: o.id, house: o.address_id, user }); after.house = null; }
    await t(`UPDATE businesses SET ${C.map(([k], i) => `${k}=$${i + 2}`)},updated_at=now() WHERE id=$1`, [o.id, ...C.map(c => c[1])]); if (o.logo && v.logo !== undefined && v.logo !== o.logo) await tidyLogos(t);
    if (to && !o.address_id) after.house = house(a); if (to && o.address_id && to !== o.address_id) { host.whole(); await host.tell(t, 'business.moved', { id: o.id, from: o.address_id, to, user }); after.house = house(a); }
    await log(t, user, to ? 'Business changed' : 'Place changed', named(v), before, after); return { id: o.id };
  })));
}
