// Categories, joined places and changes to many plots at once.
export function placeRoutes({ on, need, str, q, tx, log, changed }) {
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
  on('PUT', 'readingcolors', ['check', 'fields'], ({ user, body }) => done(tx(async t => {
    const v = { done: hex(body.done), partly: hex(body.partly), todo: hex(body.todo) }; await t("UPDATE settings SET value=$1 WHERE key='reading_colors'", [JSON.stringify(v)]); await log(t, user, 'Reading colours changed', null, null, v); return {};
  })));
  on('PUT', 'public', 'settings', ({ user, body }) => done(tx(async t => { await t("UPDATE settings SET value=$1 WHERE key='public'", [JSON.stringify(!!body.on)]); await log(t, user, body.on ? 'Public map turned on' : 'Public map turned off'); return {}; })));

  const ids = b => { const L = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(String))]; need(L.length && L.length <= 3000 && L.every(x => /^p\d+$/.test(x)), 'Choose at least one area.'); return L; };
  // Many plots, one category.
  on('POST', 'many', 'edit', ({ user, body }) => done(tx(async t => {
    const L = ids(body), c = body.category ? (await t('SELECT id,name FROM categories WHERE id=$1', [Number(body.category) || 0]))[0] : null; need(c || !body.category, 'Not found.', 404);
    const r = await t('UPDATE addresses SET category_id=$2,updated_at=now() WHERE id=ANY($1) RETURNING id', [L, c?.id ?? null]); await log(t, user, 'Category set', `${c?.name ?? 'No category'}, ${r.length} places`); return { changed: r.length };
  })));
  // Join areas into one place, or change which areas belong to it.
  on('POST', 'places', 'edit', ({ user, body }) => done(tx(async t => {
    const L = ids(body), en = str(body.en) || null, dv = str(body.dv) || null; need(en || dv, 'Give the place a name.'); need(L.length > 1, 'Choose at least two areas.');
    const A = await t('SELECT * FROM addresses WHERE id=ANY($1) FOR UPDATE', [L]); need(A.length === L.length && A.every(a => !a.is_place), 'One of these areas was not found. Try again.', 409);
    need(A.every(a => !a.place_id), 'One of these areas already belongs to another place. Split that place first.', 409);
    const busy = await t('SELECT DISTINCT address_id id FROM meters WHERE address_id=ANY($1) AND active UNION SELECT address_id FROM address_details WHERE address_id=ANY($1) UNION SELECT address_id FROM shops WHERE address_id=ANY($1)', [L]);
    const [{ n }] = await t('SELECT max(substr(id,2)::int) n FROM addresses'), id = 'p' + String(n + 1).padStart(4, '0');
    const cat = Number(body.category) || null; if (cat) need((await t('SELECT 1 FROM categories WHERE id=$1', [cat])).length, 'Not found.', 404);
    await t('INSERT INTO addresses(id,name_en,name_dv,category_id,is_place,unverified,is_address) VALUES($1,$2,$3,$4,true,false,true)', [id, en, dv, cat]);
    await t('UPDATE addresses SET place_id=$2 WHERE id=ANY($1)', [L, id]);
    // Details and meters of a single filled-in area move to the new place. With two or more, someone has to decide first.
    need(busy.length < 2, 'More than one of these areas already has details or meters. Empty all but one first.', 409);
    if (busy[0]) { await t('UPDATE meters SET address_id=$2 WHERE address_id=$1', [busy[0].id, id]); await t('UPDATE address_details SET address_id=$2 WHERE address_id=$1', [busy[0].id, id]); await t('UPDATE shops SET address_id=$2 WHERE address_id=$1', [busy[0].id, id]); }
    await log(t, user, 'Areas joined', `${en || dv}, ${L.length} areas`); return { id };
  })));
  on('POST', 'places/(p\\d+)/split', 'edit', ({ user, m }) => done(tx(async t => {
    const [p] = await t('SELECT * FROM addresses WHERE id=$1 AND is_place FOR UPDATE', [m[1]]); need(p, 'Not found.', 404);
    const M = await t(`SELECT a.id FROM addresses a LEFT JOIN plot_shapes s ON s.address_id=a.id AND s.map_version_id=(SELECT id FROM map_versions WHERE is_current) WHERE a.place_id=$1 ORDER BY jsonb_array_length(s.points) DESC NULLS LAST,a.id`, [p.id]);
    // Nothing is lost: the first area takes over the name, details and meters.
    if (M[0]) { await t('UPDATE meters SET address_id=$2 WHERE address_id=$1', [p.id, M[0].id]); await t('DELETE FROM address_details WHERE address_id=$1', [M[0].id]); await t('UPDATE address_details SET address_id=$2 WHERE address_id=$1', [p.id, M[0].id]); await t('DELETE FROM shops WHERE address_id=$1', [M[0].id]); await t('UPDATE shops SET address_id=$2 WHERE address_id=$1', [p.id, M[0].id]);
      await t('UPDATE addresses SET name_en=$2,name_dv=$3,plot_number=$4,category_id=$5 WHERE id=$1', [M[0].id, p.name_en, p.name_dv, p.plot_number, p.category_id]); }
    await t('UPDATE addresses SET place_id=NULL WHERE place_id=$1', [p.id]); await t('DELETE FROM addresses WHERE id=$1', [p.id]);
    await log(t, user, 'Place split', p.name_en || p.name_dv || p.id); return { id: M[0]?.id };
  })));
}
