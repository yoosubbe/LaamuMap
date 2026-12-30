import { okPlace } from './public/geo.js';
import { at } from './rights.js';
import { lastNo, idOf } from './houses.js';
import { landOf, tellMoved } from './businesses.js';
import { worldMoved } from './islands.js';
import { seedGan } from './gan.js';
import { seedIsles } from './isles.js';
import { fixNames } from './names.js';
// Categories, joined places and changes to many plots at once.
export function placeRoutes({ on, need, str, q, tx, log, changed, host, islesOf }) {
  const hex = v => { v = str(v, 9).toLowerCase(); if (/^[0-9a-f]{6}$/.test(v)) v = '#' + v; if (/^#[0-9a-f]{3}$/.test(v)) v = '#' + [...v.slice(1)].map(c => c + c).join(''); need(/^#[0-9a-f]{6}$/.test(v), 'Write the colour as a code, such as #CFE0FF.'); return v; };
  const done = p => p.then(r => { changed(); return r; });
  const ICONS = ['home', 'gov', 'mosque', 'school', 'health', 'shop', 'ball', 'star', 'bolt', 'leaf', 'empty', 'pin', 'boat', 'food'];
  const cat = b => { const name = str(b.name, 40); need(name, 'Give the category a name.'); return [name, hex(b.color), ICONS.includes(b.icon) ? b.icon : 'pin']; };
  on('POST', 'categories', 'fields', ({ user, body }) => done(tx(async t => {
    const c = cat(body); await t('INSERT INTO categories(name,color,icon,position) SELECT $1,$2,$3,coalesce(max(position),0)+1 FROM categories', c); await log(t, user, 'Category added', c[0]); return {};
  })));
  on('PUT', 'categories/(\\d+)', 'fields', ({ user, m, body }) => done(tx(async t => {
    const [o] = await t('SELECT * FROM categories WHERE id=$1', [m[1]]); need(o, 'Not found.', 404);
    if (body.remove) { await t('DELETE FROM categories WHERE id=$1', [m[1]]); await log(t, user, 'Category removed', o.name); return {}; }
    if (body.move) { const [n] = await t(`SELECT id,position FROM categories WHERE position ${body.move < 0 ? '<' : '>'} $1 ORDER BY position ${body.move < 0 ? 'DESC' : 'ASC'} LIMIT 1`, [o.position]); if (n) { await t('UPDATE categories SET position=$2 WHERE id=$1', [o.id, n.position]); await t('UPDATE categories SET position=$2 WHERE id=$1', [n.id, o.position]); } return {}; }
    const c = cat(body); await t('UPDATE categories SET name=$2,color=$3,icon=$4 WHERE id=$1', [m[1], ...c]);
    await log(t, user, 'Category changed', c[0], { name: o.name, color: o.color }, { name: c[0], color: c[1] }); return {};
  })));
  on('PUT', 'public', 'settings', ({ user, body }) => done(tx(async t => { await t("UPDATE settings SET value=$1 WHERE key='public'", [JSON.stringify(!!body.on)]); if (!body.on) await t("UPDATE settings SET value=value||'{\"must\":false}' WHERE key='access'"); await log(t, user, body.on ? 'Public map turned on' : 'Public map turned off'); return {}; })));

  const ids = b => { const L = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(String))]; need(L.length && L.length <= 3000 && L.every(x => /^p\d+$/.test(x)), 'Choose at least one area.'); return L; };
  // Many plots, one category.
  on('POST', 'many', at('edit', c => islesOf(Array.isArray(c.body.ids) ? c.body.ids.map(String) : [])), ({ user, body }) => done(tx(async t => {
    const L = ids(body), c = body.category ? (await t('SELECT id,name FROM categories WHERE id=$1', [Number(body.category) || 0]))[0] : null; need(c || !body.category, 'Not found.', 404);
    const r = await t('UPDATE addresses SET category_id=$2,updated_at=now() WHERE id=ANY($1) RETURNING id', [L, c?.id ?? null]); await log(t, user, 'Category set', `${c?.name ?? 'No category'}, ${r.length} places`); return { changed: r.length };
  })));
  // Join areas into one place, or change which areas belong to it.
  on('POST', 'places', at('edit', c => islesOf(Array.isArray(c.body.ids) ? c.body.ids.map(String) : [])), ({ user, body }) => done(tx(async t => {
    host.whole(); const L = ids(body), en = str(body.en) || null, dv = str(body.dv) || null; need(en || dv, 'Give the place a name.'); need(L.length > 1, 'Choose at least two areas.');
    const A = await t('SELECT * FROM addresses WHERE id=ANY($1) FOR UPDATE', [L]); need(A.length === L.length && A.every(a => !a.is_place), 'One of these areas was not found. Try again.', 409);
    need(A.every(a => a.location_id === A[0].location_id), 'These areas are on different islands.'); need(A.every(a => !a.place_id), 'One of these areas already belongs to another place. Split that place first.', 409);
    const busy = await t(`SELECT a.id FROM addresses a WHERE a.id=ANY($1) AND (EXISTS(SELECT 1 FROM address_details WHERE address_id=a.id) OR EXISTS(SELECT 1 FROM shops WHERE address_id=a.id) OR ${host.holds('a')})`, [L]);
    const id = idOf(await lastNo(t) + 1);
    const cat = Number(body.category) || null; if (cat) need((await t('SELECT 1 FROM categories WHERE id=$1', [cat])).length, 'Not found.', 404);
    await t('INSERT INTO addresses(id,name_en,name_dv,category_id,is_place,unverified,is_address,mark,location_id,drawing_id) VALUES($1,$2,$3,$4,true,false,true,$5,$6,$7)', [id, en, dv, cat, A.sort((a, b) => L.indexOf(a.id) - L.indexOf(b.id)).find(a => a.mark)?.mark ?? null, A[0].location_id, A[0].drawing_id]);
    await t('UPDATE addresses SET place_id=$2 WHERE id=ANY($1)', [L, id]);
    // Details, and what the modules hold, of a single filled-in area move to the new place. With two or more, someone has to decide first.
    need(busy.length < 2, 'More than one of these areas already has details or meters. Empty all but one first.', 409);
    if (busy[0]) { await host.tell(t, 'house.moved', { from: busy[0].id, to: id, why: 'joined', user }); await t('UPDATE address_details SET address_id=$2 WHERE address_id=$1', [busy[0].id, id]); await t('UPDATE shops SET address_id=$2 WHERE address_id=$1', [busy[0].id, id]); }
    await t('UPDATE businesses SET address_id=$2 WHERE address_id=ANY($1)', [L, id]);
    await log(t, user, 'Areas joined', `${en || dv}, ${L.length} areas`); return { id };
  })));
  on('POST', 'places/(p\\d+)/split', at('edit', c => islesOf([c.m[1]])), ({ user, m }) => done(tx(async t => {
    host.whole(); const [p] = await t('SELECT * FROM addresses WHERE id=$1 AND is_place FOR UPDATE', [m[1]]); need(p, 'Not found.', 404);
    const M = await t(`SELECT a.id FROM addresses a LEFT JOIN plot_shapes s ON s.address_id=a.id AND s.map_version_id=(SELECT id FROM map_versions WHERE is_current) WHERE a.place_id=$1 ORDER BY jsonb_array_length(s.points) DESC NULLS LAST,a.id`, [p.id]);
    // Nothing is lost: the first area takes over the name, the details and what the modules hold.
    if (M[0]) { await host.tell(t, 'house.moved', { from: p.id, to: M[0].id, why: 'split', user }); await t('DELETE FROM address_details WHERE address_id=$1', [M[0].id]); await t('UPDATE address_details SET address_id=$2 WHERE address_id=$1', [p.id, M[0].id]); await t('DELETE FROM shops WHERE address_id=$1', [M[0].id]); await t('UPDATE shops SET address_id=$2 WHERE address_id=$1', [p.id, M[0].id]);
      await t('UPDATE addresses SET name_en=$2,name_dv=$3,plot_number=$4,category_id=$5,mark=coalesce($6,mark) WHERE id=$1', [M[0].id, p.name_en, p.name_dv, p.plot_number, p.category_id, p.mark]); }
        // A business stays on the area where its pin is.
    if (M[0]) { const L = await landOf(t, M.map(x => x.id)); for (const b of await t('UPDATE businesses SET address_id=$2 WHERE address_id=$1 RETURNING id,whole,x,y', [p.id, M[0].id])) await tellMoved(host, t, user, b, M[0].id, b.whole ? null : L.at(b.x, b.y)); }
    await t('UPDATE addresses SET place_id=NULL WHERE place_id=$1', [p.id]); if (M[0]) { await t('UPDATE house_names SET address_id=$2 WHERE address_id=$1', [p.id, M[0].id]); await t("UPDATE house_photos h SET status='old' WHERE address_id=$1 AND status='live' AND slot IN (SELECT slot FROM house_photos WHERE address_id=$2 AND status='live')", [p.id, M[0].id]); await t('UPDATE house_photos SET address_id=$2 WHERE address_id=$1', [p.id, M[0].id]); await t('UPDATE corrections SET address_id=$2 WHERE address_id=$1', [p.id, M[0].id]); } await t('DELETE FROM addresses WHERE id=$1', [p.id]);
    await log(t, user, 'Place split', p.name_en || p.name_dv || p.id); return { id: M[0]?.id };
  })));

  // Where the drawing lies on the world, and how long one unit of it is.
  on('PUT', 'place', 'position', ({ user, body }) => done(tx(async t => {
    if (body.back) { const [b] = await t("SELECT value FROM settings WHERE key='place_before'"); need(okPlace(b?.value), 'There is no earlier position.'); body.place = b.value; body.how = 'back'; }
    const p = body.place; need(p === null || okPlace(p), 'This position is not complete. Move the map again.');
    const v = p && { a: p.a, b: p.b, tx: p.tx, ty: p.ty }; await t("UPDATE settings SET value=(SELECT value FROM settings WHERE key='place') WHERE key='place_before'"); await t("UPDATE settings SET value=$1 WHERE key='place'", [JSON.stringify(v)]); await worldMoved(t, (...a) => host.tell(...a), user); await log(t, user, !v ? 'Map location removed' : body.how === 'gps' ? 'Map location set with GPS' : body.how === 'back' ? 'Earlier map location put back' : 'Map matched with Google Maps', null); return {};
  })).then(async r => { if (await seedGan({ q, tx, log, tell: (t, e, d) => host.tell(t, e, d), holds: host.holds })) changed(); if (await seedIsles({ q, tx, log })) changed(); if (await fixNames({ q, tx, log })) changed(); return r; }));
  on('PUT', 'unit', 'position', ({ user, body }) => done(tx(async t => { const u = body.unit === null ? null : Number(body.unit); need(u === null || u > .001 && u < 1000, 'Write the distance in metres.'); await t("UPDATE settings SET value=$1 WHERE key='unit'", [JSON.stringify(u)]); await log(t, user, 'Map scale changed', null); return {}; })));
}
