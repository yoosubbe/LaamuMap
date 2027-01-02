// Names of the roads, and blocks that their owner divided into parts.
import { divide, snap, size, within } from './public/cut.js';
import { at } from './rights.js';
import { lastNo, idOf } from './houses.js';
import { tellMoved } from './businesses.js';
import { spotOf } from './islands.js';
const box = P => { const X = P.map(p => p[0]), Y = P.map(p => p[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; }, r2 = v => Math.round(v * 100) / 100;
const CURRENT = '(SELECT id FROM map_versions WHERE is_current)', INK = { s: '#231f20', w: .25 };
// The new lines belong to the drawing, so everyone sees them, also in the link pictures. "cut" says which split made them.
const draw = (t, id, lines, version = CURRENT) => t(`UPDATE map_versions SET background=jsonb_set(background,'{lines}',background->'lines'||$1::jsonb) WHERE id=${version} AND jsonb_typeof(background)='object'`, [JSON.stringify(lines.map(([a, b, c, d]) => ({ d: `M ${a} ${b} L ${c} ${d}`, ...INK, cut: id })))]);

/* ---------- a new drawing ---------- */
// The new drawing usually still shows the undivided block, sometimes the parts. "old" are the areas now, "fresh" the plots of the drawing.
export async function wholeAgain(q, old, fresh) {
  const S = await q('SELECT id,address_id,parts,lines,whole FROM block_splits WHERE joined_at IS NULL ORDER BY id DESC'), close = (P, Q) => { const a = box(P), b = box(Q), m = Math.max(a[2] - a[0], a[3] - a[1]) * .12 + 2; return a.every((v, i) => Math.abs(v - b[i]) < m) && Math.abs(size(P) / size(Q) - 1) < .15; }, kept = []; let L = old;
  for (const s of S) { const ids = s.parts.map(p => p.id), here = L.filter(o => ids.includes(o.id)); if (here.length !== ids.length || !fresh.some(f => close(f.points, s.whole))) continue; L = L.filter(o => !ids.includes(o.id) || o.id === s.address_id).map(o => o.id === s.address_id ? { ...o, points: s.whole } : o); kept.unshift(s); }
  return { old: L, kept };
}
// Divides the blocks again on the new drawing. S are its areas with their ids. The lines are drawn after the map is saved.
export function partsAgain(S, kept) {
  const add = [], lines = []; for (const s of kept) {
    const A = [...S, ...add].find(x => x.id === s.address_id); if (!A) continue; const a = box(s.whole), b = box(A.points), k = [(b[2] - b[0]) / (a[2] - a[0] || 1), (b[3] - b[1]) / (a[3] - a[1] || 1)], move = ([x, y]) => [r2(b[0] + (x - a[0]) * k[0]), r2(b[1] + (y - a[1]) * k[1])], whole = A.points;
    A.points = s.parts[0].points.map(move); for (const p of s.parts.slice(1)) add.push({ id: p.id, points: p.points.map(move), fill: A.fill }); lines.push({ id: s.id, whole, parts: [A, ...add.slice(1 - s.parts.length)].map(x => ({ id: x.id, points: x.points })), lines: s.lines.map(([x1, y1, x2, y2]) => [...move([x1, y1]), ...move([x2, y2])]) });
  } return { add, async save(t, version) { for (const l of lines) { await t('UPDATE block_splits SET whole=$2,parts=$3,lines=$4 WHERE id=$1', [l.id, JSON.stringify(l.whole), JSON.stringify(l.parts), JSON.stringify(l.lines)]); if (version) await draw(t, l.id, l.lines, version); } } };
}

// Everything of one plot goes to another one that becomes one with it, or that takes its place. x and a: the rows of both. The plot itself is not touched here.
export async function into(t, host, x, a, user, why = 'joined') {
  const id = x.id, first = a.id; await host.tell(t, 'house.moved', { from: id, to: first, why, user }); await t('INSERT INTO address_details SELECT $2,field_id,value FROM address_details WHERE address_id=$1 ON CONFLICT DO NOTHING', [id, first]); await t('DELETE FROM address_details WHERE address_id=$1', [id]);
  await t('UPDATE businesses SET address_id=$2 WHERE address_id=$1', [id, first]); await t("UPDATE house_photos SET status='old' WHERE address_id=$1 AND status='live' AND slot IN (SELECT slot FROM house_photos WHERE address_id=$2 AND status='live')", [id, first]); await t('UPDATE house_photos SET address_id=$2 WHERE address_id=$1', [id, first]); await t('UPDATE shops SET address_id=$2 WHERE address_id=$1 AND NOT EXISTS(SELECT 1 FROM shops WHERE address_id=$2)', [id, first]); await t('DELETE FROM shops WHERE address_id=$1', [id]); await t('UPDATE house_names SET address_id=$2 WHERE address_id=$1', [id, first]); await t('UPDATE corrections SET address_id=$2 WHERE address_id=$1', [id, first]); await t('UPDATE corrections SET target_id=$2 WHERE target_id=$1', [id, first]);
  // The name of the part still finds the block.
  const also = [x.name_en, x.name_dv, ...x.also].filter(w => w && w !== a.name_en && w !== a.name_dv); if (also.length) await t('UPDATE addresses SET also=ARRAY(SELECT DISTINCT unnest(also||$2::text[])) WHERE id=$1', [first, also]);
  if (x.mark) await t('UPDATE addresses SET mark=coalesce(mark,$2) WHERE id=$1', [first, x.mark]);
}

// Another version of the drawing of Fonadhoo: only the splits whose lines and parts are on it count.
export async function splitsAgain(t) {
  await t(`WITH b AS (SELECT background b FROM map_versions WHERE is_current AND jsonb_typeof(background)='object'), c AS (SELECT DISTINCT (l->>'cut')::int id FROM b,jsonb_array_elements(b.b->'lines') l WHERE l ? 'cut'), s AS (SELECT s.id,s.id IN (SELECT id FROM c) AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(s.parts) p WHERE NOT EXISTS(SELECT 1 FROM plot_shapes x WHERE x.address_id=p->>'id' AND x.map_version_id=${CURRENT})) o FROM block_splits s JOIN addresses a ON a.id=s.address_id WHERE a.drawing_id IS NULL)
    UPDATE block_splits x SET joined_at=CASE WHEN s.o THEN NULL ELSE now() END FROM s WHERE s.id=x.id AND s.o<>(x.joined_at IS NULL) AND EXISTS(SELECT 1 FROM b)`);
}

export function landRoutes({ on, need, str, q, tx, log, changed, host, islesOf }) {
  const done = p => p.then(r => { changed(); return r; }), named = a => a.name_en || a.name_dv || (a.plot_number ? `Plot ${a.plot_number}` : a.id);

  /* ---------- roads ---------- */
  const road = b => { const en = str(b.en, 120) || null, dv = str(b.dv, 120) || null; need(en || dv, 'Write the name of the road.'); const S = Array.isArray(b.spots) ? b.spots : []; need(S.length && S.length <= 60 && S.every(p => Array.isArray(p) && p.length === 3 && p.every(v => Number.isFinite(v) && Math.abs(v) < 1e5)), 'Put the name on the map first.'); return [en, dv, JSON.stringify(S.map(p => p.map(v => Math.round(v * 10) / 10)))]; };
  on('POST', 'roadnames', at('edit', async c => { const p = c.body.spots?.[0]; return Array.isArray(p) && p.every(Number.isFinite) ? [(await spotOf(q, p[0], p[1])).location] : []; }), ({ user, body }) => done(tx(async t => { const v = road(body), at = await spotOf(t, body.spots[0][0], body.spots[0][1]), [r] = await t('INSERT INTO roads(name_en,name_dv,spots,location_id,drawing_id) VALUES($1,$2,$3,$4,$5) RETURNING id', [...v, at.location, at.drawing]); await log(t, user, 'Road name added', v[0] ?? v[1]); return r; })));
  on('PUT', 'roadnames/(\\d+)', at('edit', async c => (await q('SELECT location_id i FROM roads WHERE id=$1', [c.m[1]])).map(r => r.i)), ({ user, m, body }) => done(tx(async t => {
    const [o] = await t('SELECT * FROM roads WHERE id=$1 FOR UPDATE', [m[1]]); need(o, 'This road was not found.', 404); if (body.remove) { await t('DELETE FROM roads WHERE id=$1', [o.id]); await log(t, user, 'Road name removed', o.name_en ?? o.name_dv, { name_en: o.name_en, name_dv: o.name_dv }); return {}; }
    const v = road({ spots: o.spots, ...body }); await t('UPDATE roads SET name_en=$2,name_dv=$3,spots=$4,updated_at=now() WHERE id=$1', [o.id, ...v]); await log(t, user, 'Road name changed', v[0] ?? v[1], { name_en: o.name_en, name_dv: o.name_dv }, { name_en: v[0], name_dv: v[1] }); return {};
  })));

  /* ---------- dividing a block ---------- */
  on('POST', 'address/(p\\d+)/divide', at('edit', c => islesOf([c.m[1]])), ({ user, m, body }) => done(tx(async t => {
    host.whole(); const [a] = await t('SELECT * FROM addresses WHERE id=$1 FOR UPDATE', [m[1]]), [s] = a ? await t(`SELECT points,fill FROM plot_shapes WHERE address_id=$1 AND map_version_id=${CURRENT}`, [a.id]) : []; need(a && s && !a.is_place, 'This address was not found.', 404); need(!a.place_id, 'This belongs to a joined place. Split that place first.', 409);
    const L = Array.isArray(body.lines) ? body.lines : []; need(L.length && L.length <= 20 && L.every(l => Array.isArray(l) && l.length === 4 && l.every(v => Number.isFinite(v) && Math.abs(v) < 1e5)), 'Draw at least one line.');
    const lines = []; for (const l of L) { const x = snap(s.points, lines, l); need(x, 'One of the lines does not go through the block.'); lines.push(x); } const P = divide(s.points, lines); need(P, 'One of the lines does not go through the block.');
    const N = Array.isArray(body.parts) ? body.parts : []; need(N.length === P.length, 'Draw the lines again.'); const v = N.map(p => ({ en: str(p.en) || null, dv: str(p.dv) || null }));
    let no = await lastNo(t); const ids = P.map((_, i) => i ? idOf(++no) : a.id), [sp] = await t('INSERT INTO block_splits(address_id,parts,lines,whole,made_by) VALUES($1,$2,$3,$4,$5) RETURNING id', [a.id, JSON.stringify(P.map((points, i) => ({ id: ids[i], points }))), JSON.stringify(lines), JSON.stringify(s.points), user.id]);
    await t(`UPDATE plot_shapes SET points=$2 WHERE address_id=$1 AND map_version_id=${CURRENT}`, [a.id, JSON.stringify(P[0])]);
    if (v[0].en || v[0].dv) await t('UPDATE addresses SET name_en=$2,name_dv=$3,is_address=true,unverified=false,updated_at=now() WHERE id=$1', [a.id, v[0].en, v[0].dv]);
    for (let i = 1; i < P.length; i++) { await t('INSERT INTO addresses(id,name_en,name_dv,category_id,is_address,unverified,location_id,drawing_id) VALUES($1,$2,$3,$4,true,false,$5,$6)', [ids[i], v[i].en, v[i].dv, a.category_id, a.location_id, a.drawing_id]); await t(`INSERT INTO plot_shapes(map_version_id,address_id,points,fill) SELECT ${CURRENT},$1,$2,$3`, [ids[i], JSON.stringify(P[i]), s.fill]); }
    // On the drawing of another island the lines come from the split itself, see islands.js.
    if (!a.drawing_id) await draw(t, sp.id, lines);
    // A business goes with the part its pin is on. A door too far away is forgotten.
    for (const b of await t('SELECT id,whole,x,y FROM businesses WHERE address_id=$1', [a.id])) if (b.x !== null) await tellMoved(host, t, user, b, a.id, ids[P.findIndex(p => within(p, b.x, b.y))]);
    if (a.door_x !== null) { const i = P.findIndex(p => within(p, a.door_x, a.door_y)); if (i > 0) { await t('UPDATE addresses SET door_x=NULL,door_y=NULL WHERE id=$1', [a.id]); await t('UPDATE addresses SET door_x=$2,door_y=$3 WHERE id=$1', [ids[i], a.door_x, a.door_y]); } }
    await log(t, user, 'Block split', named(a), null, { parts: v.map((p, i) => p.en || p.dv || (i ? 'no name' : named(a))).join(', ') }); return { ids };
  })));
  // The parts become one block again. Everything goes to the first part.
  on('POST', 'address/(p\\d+)/undivide', at('edit', c => islesOf([c.m[1]])), ({ user, m }) => done(tx(async t => {
    host.whole(); const [s] = await t("SELECT * FROM block_splits WHERE joined_at IS NULL AND parts @> $1::jsonb ORDER BY id DESC LIMIT 1 FOR UPDATE", [JSON.stringify([{ id: m[1] }])]); need(s, 'This block was not split.', 404); const ids = s.parts.map(p => p.id), A = await t('SELECT * FROM addresses WHERE id=ANY($1) FOR UPDATE', [ids]), S = await t(`SELECT address_id id FROM plot_shapes WHERE address_id=ANY($1) AND map_version_id=${CURRENT}`, [ids]);
    need(A.length === ids.length && S.length === ids.length && A.every(a => !a.place_id), 'These parts were changed since then. Undo that first.', 409); need(!(await t('SELECT 1 FROM block_splits WHERE joined_at IS NULL AND id>$1 AND address_id=ANY($2)', [s.id, ids])).length, 'One of the parts was split again. Join those first.', 409);
    const first = ids[0], a = A.find(x => x.id === first), rest = ids.slice(1), D = await t('SELECT d.address_id a,d.field_id f,d.value v FROM address_details d WHERE address_id=ANY($1)', [ids]);
    need(!D.some(d => D.some(e => e.a !== d.a && e.f === d.f && e.v.toLowerCase() !== d.v.toLowerCase())), 'Two parts have different details. Empty the details of one part first.', 409);
    for (const id of rest) {
      await into(t, host, A.find(y => y.id === id), a, user);
      await t(`DELETE FROM plot_shapes WHERE address_id=$1 AND map_version_id=${CURRENT}`, [id]); if ((await t('SELECT 1 FROM plot_shapes WHERE address_id=$1 LIMIT 1', [id])).length) await t('UPDATE addresses SET name_en=NULL,name_dv=NULL WHERE id=$1', [id]); else await t('DELETE FROM addresses WHERE id=$1', [id]);
    }
    await t(`UPDATE plot_shapes SET points=$2 WHERE address_id=$1 AND map_version_id=${CURRENT}`, [first, JSON.stringify(s.whole)]); await t('UPDATE block_splits SET joined_at=now() WHERE id=$1', [s.id]);
    await t(`UPDATE map_versions SET background=jsonb_set(background,'{lines}',(SELECT coalesce(jsonb_agg(l ORDER BY n),'[]') FROM jsonb_array_elements(background->'lines') WITH ORDINALITY AS x(l,n) WHERE (l->>'cut')::int IS DISTINCT FROM $1)) WHERE id=${CURRENT} AND jsonb_typeof(background)='object'`, [s.id]);
    await log(t, user, 'Block joined again', named(a)); return { id: first };
  })));
}
