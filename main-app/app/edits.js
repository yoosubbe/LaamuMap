// Edit the map. A person changes the drawing on the screen, the changes stay a draft that only they see, and "Put on the map" does all of it or nothing.
// public/edit.js says what a change does to a drawing. The phone and the server use the same, and here it is done again from the drawing as it is now.
import { at, can } from './rights.js';
import { load, play, proper, lineText, asOwn, pathOf, unite, sharpOf, pinTo, within, onEdge, boxOf } from './public/edit.js';
import { lastNo, idOf } from './houses.js';
import { into } from './lands.js';
import { tellMoved } from './businesses.js';
import { keepOld } from './isle-file.js';
import { placeNow, groundOf, sight, isleSql, carry } from './islands.js';
import { okPlace, metresPerUnit, inv, toWorld } from './public/geo.js';
const CURRENT = '(SELECT id FROM map_versions WHERE is_current)', json = JSON.stringify, r3 = v => Math.round(v * 1000) / 1000, SOME = .4512, named = a => a.name_en || a.name_dv || (a.plot_number ? `Plot ${a.plot_number}` : 'a plot without a name');

// The drawing as it is now, with the numbers of the map for its plots. d: the row of drawings, or null for Fonadhoo.
async function drawingOf(q, island, d) {
  const P = await placeNow(q), u = okPlace(P) ? metresPerUnit(P) : SOME, plots = (await q(`SELECT a.id,s.points p,s.fill f FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=${CURRENT} AND a.location_id=$1 AND ${d ? 'a.drawing_id=$2' : 'a.drawing_id IS NULL'} ORDER BY a.id`, d ? [island, d.id] : [island])).map(s => [s.id, s.p, s.f]);
  if (!d) { const [m] = await q('SELECT background b FROM map_versions WHERE is_current'); return { u, q: null, roads: false, plots, lines: Array.isArray(m.b) ? [] : m.b.lines }; }
  const cuts = (await q('SELECT s.id,s.lines FROM block_splits s JOIN addresses a ON a.id=s.address_id WHERE s.joined_at IS NULL AND a.drawing_id=$1 ORDER BY s.id', [d.id])).flatMap(s => s.lines.map(([a, b, c, e]) => ({ d: `M ${a} ${b} L ${c} ${e}`, s: '#231f20', w: .25, cut: s.id, world: true })));
  return { u, q: d.q, roads: true, plots, lines: [...d.data.lines, ...cuts], white: d.data.white };
}

// What stands on a plot went along when the plot moved. When the plot is back at its old place, it goes back too, and forward again with the newer map.
const alike = (A, B) => A.length === B.length && A.every((p, i) => Math.abs(p[0] - B[i][0]) < .06 && Math.abs(p[1] - B[i][1]) < .06);
const tellPin = (t, host, e, n, o, user) => { const b = boxOf(o.O), on = (x, y) => x >= b[0] - 2 && x <= b[2] + 2 && y >= b[1] - 2 && y <= b[3] + 2 && (within(o.O, x, y) || onEdge(o.O, x, y).d <= 2); return host.tell(t, 'map.moved', { island: e.location_id, drawing: e.drawing_id, houses: [n.id], on, move: (x, y) => on(x, y) ? pinTo(o, x, y).map(r3) : [x, y], turn: 0, size: 1, user }); };
async function pinsAgain(t, host, user) {
  const E = await t('SELECT id,location_id,drawing_id,names FROM map_edits ORDER BY id DESC LIMIT 60'), by = new Map(), used = new Set(); for (const e of E) for (const n of e.names) if (n.P) by.set(n.id, [...by.get(n.id) ?? [], { e, n }]); if (!by.size) return;
  for (const { id, p } of await t(`SELECT address_id id,points p FROM plot_shapes WHERE map_version_id=${CURRENT} AND address_id=ANY($1)`, [[...by.keys()]])) {
    const L = by.get(id), D = L.filter(x => !x.n.back), U = L.filter(x => x.n.back).reverse(); let go = [], k = D.findIndex(x => alike(x.n.a, p)); if (k >= 0 && !alike(D[0].n.z, p)) go = D.slice(0, k + 1).flatMap(x => { x.n.back = true; used.add(x.e); return x.n.P.toReversed().map(o => ({ O: o.N, N: o.O, x })); }); else if ((k = U.findIndex(x => alike(x.n.z, p))) >= 0) go = U.slice(0, k + 1).flatMap(x => { delete x.n.back; used.add(x.e); return x.n.P.map(o => ({ ...o, x })); });
    for (const o of go) { for (const [T, c, i] of [['addresses', 'door_', 'id'], ['businesses', '', 'address_id'], ['corrections', '', 'address_id']]) for (const r of await t(`SELECT id,${c}x x,${c}y y FROM ${T} WHERE ${i}=$1 AND ${c}x IS NOT NULL`, [id])) await t(`UPDATE ${T} SET ${c}x=$2,${c}y=$3 WHERE id=$1`, [r.id, ...pinTo(o, Number(r.x), Number(r.y)).map(r3)]); if (o.x.e.drawing_id) await tellPin(t, host, o.x.e, o.x.n, o, user); }
  }
  for (const e of used) await t('UPDATE map_edits SET names=$2 WHERE id=$1', [e.id, json(e.names)]);
}
// An older map came back: a plot that has its place again gets its name again.
export async function namesAgain(t, host, user) {
  await pinsAgain(t, host, user);
  for (const e of await t('SELECT id,names FROM map_edits ORDER BY id DESC LIMIT 60')) for (const n of e.names) {
    if (n.P) continue;
    const [a] = await t(`SELECT a.id FROM addresses a JOIN plot_shapes s ON s.address_id=a.id AND s.map_version_id=${CURRENT} WHERE a.id=$1 AND a.name_en IS NULL AND a.name_dv IS NULL`, [n.id]); if (!a || !(n.en || n.dv)) continue;
    await t('UPDATE addresses SET name_en=$2,name_dv=$3 WHERE id=$1', [a.id, n.en, n.dv]); if (n.took) await t('UPDATE addresses SET name_en=NULL,name_dv=NULL WHERE id=$1 AND name_en IS NOT DISTINCT FROM $2 AND name_dv IS NOT DISTINCT FROM $3', [n.to, n.en, n.dv]); if (n.to) await t('UPDATE addresses SET also=ARRAY(SELECT x FROM unnest(also) x WHERE NOT x=ANY($2::text[])) WHERE id=$1', [n.to, [n.en, n.dv].filter(Boolean)]);
  }
}
// The last time that a person put changes on this drawing, or undefined.
export const lastEdit = async (q, island, since) => (await q('SELECT e.at,u.username "by" FROM map_edits e LEFT JOIN users u ON u.id=e.made_by WHERE e.location_id=$1 AND e.at>$2 ORDER BY e.at DESC LIMIT 1', [island, since ?? '2000-01-01']))[0];

// Everything on the map in one step. L: the changes. Runs inside the caller's transaction.
export async function publish(t, { need, host, log, user, island, d, L }) {
  const S0 = load(await drawingOf(t, island, d)), { S, bad, touched } = play(S0, L); if (bad.length) return { bad };
  const ids = new Map(), my = id => ids.get(id) ?? id, houses = L.some(c => ['join', 'gone', 'split'].includes(c.k)), names = [], base = S0.base, cutOf = new Map(), closed = new Set(), mixed = new Set();
  if (houses) { need(can(user, 'edit', island), 'To join, split or remove plots you also need the right “Edit names and shops”.', 403); host.whole(); }
  if (d) await keepOld(t, d, user); let no = await lastNo(t); for (const c of L) { if (c.k === 'block') ids.set(c.id, idOf(++no)); if (c.k === 'split') c.parts.slice(1).forEach(p => ids.set(p.id, idOf(++no))); }
  const row = async id => { const [a] = await t('SELECT * FROM addresses WHERE id=$1 FOR UPDATE', [my(id)]); need(a, 'A plot of this change is not on the map any more.', 409); need(!a.place_id, `${named(a)} belongs to a joined place. Split that place first.`, 409); return a; };
  const add = (id, en, dv, like, isHouse) => t('INSERT INTO addresses(id,name_en,name_dv,category_id,is_address,unverified,location_id,drawing_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [my(id), en || null, dv || null, like?.category_id ?? null, isHouse, !(en || dv), island, d?.id ?? null]);
  const join9 = async (x, a) => {
    // A detail that both have: the words of both stay.
    for (const o of await t("SELECT x.field_id f,x.value v,a.value w,f.kind FROM address_details x JOIN address_details a ON a.field_id=x.field_id AND a.address_id=$2 JOIN detail_fields f ON f.id=x.field_id WHERE x.address_id=$1 AND lower(x.value)<>lower(a.value)", [x.id, a.id])) if (['text', 'phone'].includes(o.kind)) await t('UPDATE address_details SET value=$3 WHERE address_id=$1 AND field_id=$2', [a.id, o.f, [o.w, o.v].filter(Boolean).join(', ')]); else names.push({ id: x.id, field: o.f, value: o.v });
    const took = !(a.name_en || a.name_dv) && !!(x.name_en || x.name_dv); names.push({ id: x.id, en: x.name_en, dv: x.name_dv, to: a.id, ...(took && { took }) }); await into(t, host, x, a, user); await t('UPDATE addresses SET name_en=NULL,name_dv=NULL,mark=NULL,door_x=NULL,door_y=NULL WHERE id=$1', [x.id]);
    if (took) await t('UPDATE addresses SET name_en=$2,name_dv=$3,is_address=true,also=ARRAY(SELECT w FROM unnest(also) w WHERE w IS DISTINCT FROM $2 AND w IS DISTINCT FROM $3) WHERE id=$1', [a.id, x.name_en, x.name_dv]); else if (x.is_address) await t('UPDATE addresses SET is_address=true WHERE id=$1', [a.id]);
  };
  for (const c of L) {
    if (c.k === 'block') await add(c.id, null, null, null, S.plots.has(c.id) && S.plots.get(c.id).h === true);
    if (c.k === 'split') {
      const a = await row(c.id), [v, ...rest] = c.parts; if (v.en || v.dv) await t('UPDATE addresses SET name_en=$2,name_dv=$3,is_address=true,unverified=false,updated_at=now() WHERE id=$1', [a.id, v.en || null, v.dv || null]); for (const p of rest) await add(p.id, p.en, p.dv, a, true);
      const [s] = await t("INSERT INTO block_splits(address_id,parts,lines,whole,made_by) VALUES($1,$2,'[]','[]',$3) RETURNING id", [a.id, json(c.parts.map((p, i) => ({ id: i ? my(p.id) : a.id, points: [] }))), user.id]); cutOf.set(c.n, s.id); touched.add(c.id);
    }
    if (c.k === 'join') { const a = await row(c.keep); for (const id of c.ids) { mixed.add(my(id)); if (id !== c.keep) await join9(await row(id), (await t('SELECT * FROM addresses WHERE id=$1', [a.id]))[0]); } }
    if (c.k === 'gone') { const x = await row(c.id); mixed.add(x.id); if (c.to) await join9(x, await row(c.to)); else { const [b] = await t('SELECT 1 FROM businesses WHERE address_id=$1 LIMIT 1', [x.id]); need(!b, `There is a business on ${named(x)}. Move it to another plot.`, 409); await t('UPDATE addresses SET door_x=NULL,door_y=NULL WHERE id=$1', [x.id]); } }
  }
  // What stands on a plot goes along with it.
  const seen = [...touched].filter(id => base.has(id) && S.plots.has(id)), pins = id => S.pins.filter(p => p.id === id), put9 = (id, x, y) => { let p = [x, y]; for (const n of pins(id)) p = pinTo(n, ...p); const A = base.get(id), B = S.plots.get(id).p, off = (P, q) => within(P, ...q) ? 0 : onEdge(P, ...q).d, o = off(A, [x, y]); if (o < 6 && off(B, p) > o + .5) { const e = onEdge(B, ...p); p = [e.x, e.y]; } return p.map(r3); };
  const cutBy = L.filter(c => c.k === 'split');
  for (const [T, c, i] of [['addresses', 'door_', 'id'], ['businesses', '', 'address_id'], ['corrections', '', 'address_id']]) for (const o of await t(`SELECT id,${i} a,${c}x x,${c}y y FROM ${T} WHERE ${i}=ANY($1) AND ${c}x IS NOT NULL`, [seen])) { const p = put9(o.a, Number(o.x), Number(o.y)); if (p[0] !== Number(o.x) || p[1] !== Number(o.y)) await t(`UPDATE ${T} SET ${c}x=$2,${c}y=$3 WHERE id=$1`, [o.id, ...p]); }
  for (const c of cutBy) { const P = c.parts.map((p, i) => ({ id: i ? my(p.id) : my(c.id), p: S.plots.get(i ? p.id : c.id)?.p })).filter(p => p.p), part = (x, y) => P.find(p => within(p.p, x, y)), a = my(c.id);
    for (const b of await t('SELECT id,x,y FROM businesses WHERE address_id=$1 AND x IS NOT NULL', [a])) { await tellMoved(host, t, user, b, a, part(Number(b.x), Number(b.y))?.id); }
    const [o] = await t('SELECT door_x x,door_y y FROM addresses WHERE id=$1 AND door_x IS NOT NULL', [a]); if (o) { const p = part(Number(o.x), Number(o.y)); if (p && p.id !== a) { await t('UPDATE addresses SET door_x=NULL,door_y=NULL WHERE id=$1', [a]); await t('UPDATE addresses SET door_x=$2,door_y=$3 WHERE id=$1', [p.id, o.x, o.y]); } } }
  // Blocks that were split: their parts follow. When one of them became something else, the split is over and its lines stay as they are.
  const all = await t(`SELECT s.* FROM block_splits s JOIN addresses a ON a.id=s.address_id WHERE s.joined_at IS NULL AND a.location_id=$1 AND ${d ? 'a.drawing_id=$2' : 'a.drawing_id IS NULL'} ORDER BY s.id DESC`, d ? [island, d.id] : [island]), now = new Map([...S.plots.values()].map(o => [my(o.id), o])), dirty = new Set([...touched].map(my)), leaf = (id, than) => { const s = all.findLast(x => x.id > than && x.address_id === id); return s ? s.parts.flatMap(p => leaf(p.id, s.id)) : [id]; }, realCut = l => cutOf.get(l.cut) ?? l.cut, hold = [];
  for (const s of all) {
    const P = s.parts.map(p => leaf(p.id, s.id)), F = P.flat(); if (!F.some(id => dirty.has(id) || mixed.has(id) || !now.has(id))) continue; const poly = L9 => L9.length === 1 ? now.get(L9[0]).p : unite(L9.map(id => sharpOf(S, now.get(id).p)), S.tol).p, over = F.some(id => !now.has(id) || mixed.has(id)), parts = over ? null : P.map(poly), whole = parts?.every(Boolean) ? F.length === 1 ? null : poly(F) : null;
    if (!whole) { closed.add(s.id); await t('UPDATE block_splits SET joined_at=now() WHERE id=$1', [s.id]); continue; }
    const seg = S.lines.filter(l => l.S && realCut(l) === s.id).flatMap(l => l.S.flatMap(k => k.w.map(w => w.at(-1)).flatMap((p, i, W) => i && p ? [[...W[i - 1], ...p].map(r3)] : []))); hold.push([s.id, s.parts.map((p, i) => ({ id: p.id, points: parts[i] })), seg, whole]);
  }
  for (const [id, parts, seg, whole] of hold) await t('UPDATE block_splits SET parts=$2,lines=$3,whole=$4 WHERE id=$1', [id, json(parts), json(seg), json(whole)]);
  // The drawing itself. A split line of another island lives in block_splits, see islands.js.
  const lines = S.lines.flatMap(l => { const { i, T, S: K, fresh, new: any, world, cut, d: was, ...o } = l; if (!K) return [{ ...o, d: was }]; const c = cut === undefined ? undefined : cutOf.get(cut) ?? cut, open = c !== undefined && !closed.has(c); if (d && open) return []; if (!K.length) return []; if (!fresh && !any && !world) return [{ ...o, d: was, ...(open && { cut: c }) }]; return [{ ...o, d: lineText(d && (world || cut !== undefined) ? asOwn(l, S.Q) : l), ...(open && { cut: c }) }]; });
  const gone = new Set([...base.keys()].filter(id => !S.plots.has(id))), movedText = T => (T ?? []).filter(x => !x.id || !gone.has(x.id)).map(x => { const P = x.id ? pins(x.id) : []; if (!P.length) return x; let p = d ? toWorld(d.q, x.x, x.y) : [x.x, x.y]; for (const n of P) p = pinTo(n, ...p); if (d) p = toWorld(inv(d.q), ...p); return { ...x, x: r3(p[0]), y: r3(p[1]) }; });
  if (d) {
    const sheet = inv(d.q), D = { ...d.data, lines, texts: movedText(d.data.texts) }; if (S.white.length) D.white = (d.data.white ?? '') + S.white.map(p => pathOf(p, S.Q)).join('');
    D.ground = groundOf([...S.plots.values()].map(o => o.p.map(p => toWorld(sheet, ...p))), lines, metresPerUnit(d.place, d.width / 2, d.height / 2)) ?? d.data.ground; await t('UPDATE drawings SET data=$2 WHERE id=$1', [d.id, json(D)]);
  } else {
    // Fonadhoo gets a version of its own, so the one before it can come back. The plots of the other islands are only in the version in use.
    await host.ask('drawing', 'keep', { t }); const [v0] = await t('SELECT * FROM map_versions WHERE is_current'), [v] = await t("INSERT INTO map_versions(file_name,width,height,background,net,is_current,uploaded_by) VALUES('Changed by hand',$1,$2,$3,$4,false,$5) RETURNING id", [v0.width, v0.height, json({ ...v0.background, lines, texts: movedText(v0.background.texts) }), v0.net && json(v0.net), user.id]);
    await t('INSERT INTO plot_shapes(map_version_id,address_id,points,fill) SELECT $1,s.address_id,s.points,s.fill FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=$2 AND a.drawing_id IS NULL', [v.id, v0.id]); await carry(t, v0.id, v.id); await t('DELETE FROM plot_shapes s USING addresses a WHERE a.id=s.address_id AND s.map_version_id=$1 AND a.drawing_id IS NOT NULL', [v0.id]);
    await t('UPDATE map_versions SET is_current=false WHERE is_current'); await t('UPDATE map_versions SET is_current=true WHERE id=$1', [v.id]);
    // The land stays, unless something is outside of it now.
    const [c] = await t("SELECT value v FROM settings WHERE key='coast'"), R = c?.v?.v === v0.id && c.v.d ? c.v.d.split('M').filter(Boolean).map(s => s.match(/-?[\d.]+/g).map(Number)).map(N => N.flatMap((x, i) => i % 2 ? [] : [[x, N[i + 1]]])) : null, onLand = p => R.reduce((n, r) => n + (r.length > 2 && within(r, ...p) ? 1 : 0), 0) % 2 === 1, W = [...[...touched].filter(id => S.plots.has(id)).flatMap(id => S.plots.get(id).p), ...S.lines.filter(l => l.fresh).flatMap(l => l.S.flatMap(s => s.w.flat()))]; if (R && W.every(onLand)) await t("UPDATE settings SET value=$1 WHERE key='coast'", [json({ v: v.id, d: c.v.d })]);
  }
  const ch = [...S.plots.values()].filter(o => touched.has(o.id) || !base.has(o.id)), old = ch.filter(o => base.has(o.id)), fresh = ch.filter(o => !base.has(o.id));
  await t(`DELETE FROM plot_shapes WHERE map_version_id=${CURRENT} AND address_id=ANY($1)`, [[...gone]]); await t(`UPDATE plot_shapes s SET points=x.p::jsonb FROM unnest($1::text[],$2::text[]) AS x(id,p) WHERE s.address_id=x.id AND s.map_version_id=${CURRENT}`, [old.map(o => o.id), old.map(o => json(o.p))]);
  await t(`INSERT INTO plot_shapes(map_version_id,address_id,points,fill) SELECT ${CURRENT},a,p::jsonb,f FROM unnest($1::text[],$2::text[],$3::text[]) AS x(a,p,f)`, [fresh.map(o => my(o.id)), fresh.map(o => json(o.p)), fresh.map(o => o.f ?? '#ffffff')]);
  // What modules drew on a plot that moved.
  // The versions of Fonadhoo keep their own cables: those stay as they were.
  const nets = d ? [] : await t('SELECT id,net FROM map_versions WHERE net IS NOT NULL AND NOT is_current'); for (const n of S.pins) await tellPin(t, host, { location_id: island, drawing_id: d?.id ?? null }, { id: my(n.id) }, n, user); for (const v of nets) await t('UPDATE map_versions SET net=$2 WHERE id=$1', [v.id, json(v.net)]);
  for (const id of new Set(S.pins.map(n => n.id))) if (base.has(id) && S.plots.has(id)) names.push({ id, a: base.get(id), z: S.plots.get(id).p, P: pins(id).map(({ O, N }) => ({ O, N })) });
  await t('INSERT INTO map_edits(location_id,drawing_id,made_by,changes,names) VALUES($1,$2,$3,$4,$5)', [island, d?.id ?? null, user.id, L.length, json(names)]); await t('DELETE FROM map_drafts WHERE user_id=$1 AND location_id=$2 AND drawing_id=$3', [user.id, island, d?.id ?? 0]);
  return { done: L.length };
}

export function editRoutes({ on, need, q, tx, log, changed, host }) {
  const isle = c => [Number(c.m[1])], R = at('editmap', isle);
  const pick = async (t, island, id) => {
    const [l] = await t('SELECT id,name FROM locations WHERE id=$1', [island]); need(l, 'This island was not found.', 404); if (l.id === 1) return { l, d: null };
    const D = await t('SELECT * FROM drawings WHERE location_id=$1 ORDER BY id', [island]); need(D.length, `${l.name} has no drawing yet. Add one in Settings, Islands.`, 409); const d = Number(id) ? D.find(x => x.id === Number(id)) : D[0]; need(d, 'This drawing was not found.', 404); return { l, d, D };
  };
  const changes = b => { const L = Array.isArray(b.changes) ? b.changes : null; need(L && L.length <= 2000 && L.every(proper), 'These changes are not complete. Open Edit the map again.'); return L.map(({ k, ...c }) => ({ k, ...c })); };
  on('GET', 'edit/(\\d+)', R, async ({ user, m, url }) => {
    const { l, d, D } = await pick(q, Number(m[1]), url.searchParams.get('d')), b = await drawingOf(q, l.id, d); need(b.plots.length && b.lines.length, 'This drawing cannot be changed here.', 409);
    // Where the lines of this drawing are in the list that the map has.
    let first = 0; if (d) { const V = await sight(q, user); first = Number((await q("SELECT coalesce(jsonb_array_length(CASE WHEN jsonb_typeof(background)='object' THEN background->'lines' END),0) n FROM map_versions WHERE is_current"))[0].n) + Number((await q(`SELECT coalesce(sum(jsonb_array_length(d.data->'lines')),0) n FROM drawings d JOIN locations l ON l.id=d.location_id WHERE d.id<$1 AND ${isleSql(V === null || V, 'l.id')}`, [d.id]))[0].n); }
    const [w] = await q('SELECT changes,updated_at at FROM map_drafts WHERE user_id=$1 AND location_id=$2 AND drawing_id=$3', [user.id, l.id, d?.id ?? 0]);
    return { island: l.id, name: l.name, drawing: d?.id ?? 0, ...(D?.length > 1 && { drawings: D.map(x => ({ id: x.id, name: x.name })) }), first, own: d ? d.data.lines.length : b.lines.length, edit: can(user, 'edit', l.id), ...b, ...(w && { draft: w }) };
  });
  on('PUT', 'edit/(\\d+)/draft', R, async ({ user, m, body }) => {
    const L = changes(body), { l, d } = await pick(q, Number(m[1]), body.d); if (!L.length) await q('DELETE FROM map_drafts WHERE user_id=$1 AND location_id=$2 AND drawing_id=$3', [user.id, l.id, d?.id ?? 0]); else await q('INSERT INTO map_drafts(user_id,location_id,drawing_id,changes) VALUES($1,$2,$3,$4) ON CONFLICT(user_id,location_id,drawing_id) DO UPDATE SET changes=$4,updated_at=now()', [user.id, l.id, d?.id ?? 0, json(L)]); return {};
  });
  // What stands on some plots, before they become one or go.
  on('GET', 'edit/(\\d+)/houses', R, async ({ user, m, url }) => {
    const ids = (url.searchParams.get('ids') ?? '').split(',').filter(id => /^p\d{1,9}$/.test(id)).slice(0, 40); return q(`SELECT a.id,a.name_en en,a.name_dv dv,a.plot_number n,a.place_id IS NOT NULL joined,(SELECT count(*)::int FROM businesses WHERE address_id=a.id) biz,(SELECT count(*)::int FROM house_photos WHERE address_id=a.id AND status<>'old') photos,EXISTS(SELECT 1 FROM address_details WHERE address_id=a.id AND value<>'') details,(${host.holds('a')}) more FROM addresses a WHERE a.id=ANY($1) AND a.location_id=$2`, [ids, Number(m[1])]);
  });
  let busy = false;
  on('POST', 'edit/(\\d+)/publish', R, async ({ user, m, body }) => {
    const L = changes(body); need(L.length, 'There are no changes.'); need(!busy, 'Someone puts changes on the map right now. Try again in a moment.', 409); busy = true;
    try { return await tx(async t => {
      await t('LOCK TABLE map_versions IN EXCLUSIVE MODE'); const { l, d: d0 } = await pick(t, Number(m[1]), body.d), d = d0 && (await t('SELECT * FROM drawings WHERE id=$1 FOR UPDATE', [d0.id]))[0]; const r = await publish(t, { need, host, log, user, island: l.id, d, L }); if (r.bad) return r;
      const say = {}; for (const c of L) say[c.k] = (say[c.k] ?? 0) + 1; const W = { move: 'moved', round: 'round corners', join: 'joined', split: 'split', gone: 'removed', block: 'new block', green: 'green area', road: 'new road', strike: 'lines removed' }; await log(t, user, 'Map changed by hand', l.name, null, { changes: Object.entries(say).map(([k, n]) => `${W[k]}: ${n}`).join(', ') }); return r;
    }).then(r => { if (!r.bad) changed(); return r; }); } finally { busy = false; }
  });
}
