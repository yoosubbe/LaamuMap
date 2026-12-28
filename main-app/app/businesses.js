// Shops, cafés and restaurants in the houses. A house can have several, and each keeps its number for ever.
import { can } from './rights.js';
import { within, onEdge } from './public/cut.js';
import { PLACED } from './houses.js';
import { SHOWN } from './islands.js';
export const TYPES = ['shop', 'cafe', 'restaurant', 'other'];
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
  list: (t, house) => t(`SELECT ${SEE} FROM businesses ${house ? 'WHERE address_id=$1' : ''} ORDER BY id`, house ? [house] : []),
  get: async (t, id) => (await t(`SELECT ${SEE} FROM businesses WHERE id=$1`, [Number(id) || 0]))[0] ?? null,
});
// For the map: only what is drawn or searched. People who are not signed in never hear of one that is not public.
export const onMap = (q, user) => q(`SELECT b.id,b.address_id a,b.name_en en,b.name_dv dv,b.type t,b.whole w,b.x,b.y,CASE WHEN b.also<>'{}' THEN b.also END o${user ? ',CASE WHEN NOT b.public THEN true END p' : ''} FROM businesses b JOIN addresses a ON a.id=b.address_id WHERE ${user ? '' : `b.public AND ${SHOWN} AND `}${PLACED} ORDER BY b.id`).then(L => L.map(b => Object.fromEntries(Object.entries(b).filter(([, v]) => v !== null && v !== false))));
export const ofHouse = (q, user, id) => q(`SELECT id,name_en en,name_dv dv,also,type,whole,x,y,phone,week,friday,note,public FROM businesses WHERE address_id=$1 ${user ? '' : 'AND public'} ORDER BY id`, [id]);

export function businessRoutes({ on, need, str, tx, log, changed, host, hours }) {
  const num = v => v == null || v === '' ? null : Number(v), names = v => { const L = (Array.isArray(v) ? v : String(v ?? '').split(/[,،\n]/)).map(x => str(x, 80)).filter(Boolean); need(L.length <= 12, 'Twelve common names are enough.'); return [...new Map(L.map(x => [x.toLowerCase(), x])).values()]; };
  // Checks what the form sends. The pin has to be on the house, or close beside it.
  const read = async (t, b, house) => {
    const v = { name_en: str(b.en) || null, name_dv: str(b.dv) || null, also: names(b.also), type: TYPES.includes(b.type) ? b.type : 'shop', whole: b.whole === true, x: num(b.x), y: num(b.y), public: b.public !== false, phone: str(b.phone, 30) || null, week: hours(b.week, 'Saturday to Thursday'), friday: hours(b.friday, 'Friday'), note: str(b.note, 120) || null };
    need(v.name_en || v.name_dv, 'Write the name of the business.'); need(!v.phone || /^[+\d][\d\s-]{5,}$/.test(v.phone), 'Write the phone number with digits only.');
    need((v.x === null) === (v.y === null) && [v.x, v.y].every(n => n === null || Number.isFinite(n) && Math.abs(n) < 1e5) && (v.whole || v.x !== null), 'Put the pin on the map first.');
    const [a] = await t(`SELECT a.*,${PLACED} placed FROM addresses a WHERE id=$1`, [house]); need(a && !a.place_id && a.placed, 'This address was not found.', 404); if (v.x !== null) need((await landOf(t, [house])).near(v.x, v.y) < 45, 'The pin is too far from this house.'); return [v, a];
  };
  const cols = v => Object.entries(v), house = a => a.name_en || a.name_dv || (a.plot_number ? `Plot ${a.plot_number}` : a.id), done = p => p.then(r => { changed(); return r; });
  on('POST', 'businesses', 'edit', ({ user, body }) => done(tx(async t => {
    const [v, a] = await read(t, body, str(body.house, 20)), C = cols(v), [r] = await t(`INSERT INTO businesses(address_id,added_by,${C.map(c => c[0])}) VALUES($1,$2,${C.map((_, i) => '$' + (i + 3))}) RETURNING id`, [a.id, user.id, ...C.map(c => c[1])]);
    await log(t, user, 'Business added', named(v), null, { house: house(a), type: v.type, public: v.public }); return r;
  })));
  on('PUT', 'businesses/(\\d+)', 'edit', ({ user, m, body }) => done(tx(async t => {
    const [o] = await t('SELECT * FROM businesses WHERE id=$1 FOR UPDATE', [m[1]]); need(o, 'This business was not found.', 404);
    if (body.remove) { host.whole(); await host.tell(t, 'business.removed', { id: o.id, house: o.address_id, user }); await t('DELETE FROM businesses WHERE id=$1', [o.id]); await log(t, user, 'Business removed', named(o)); return {}; }
    const to = str(body.house, 20) || o.address_id, [v, a] = await read(t, body, to), C = cols(v), before = {}, after = {};
    for (const [k, x] of C) if (!['x', 'y'].includes(k) && JSON.stringify(x) !== JSON.stringify(o[k])) { before[k] = o[k]; after[k] = x; }
    await t(`UPDATE businesses SET ${C.map(([k], i) => `${k}=$${i + 2}`)},updated_at=now() WHERE id=$1`, [o.id, ...C.map(c => c[1])]);
    if (to !== o.address_id) { host.whole(); await t('UPDATE businesses SET address_id=$2 WHERE id=$1', [o.id, to]); await host.tell(t, 'business.moved', { id: o.id, from: o.address_id, to, user }); after.house = house(a); }
    await log(t, user, 'Business changed', named(v), before, after); return { id: o.id };
  })));
}
