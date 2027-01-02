// The islands and their drawings. Fonadhoo has the first drawing, and its numbers are the numbers of the whole map.
// Every other drawing lies on the world with its own points, and its plots are kept in the numbers of the map.
// When its points change, everything that stands on that drawing moves along.
import { can, at as for9, inIsles, settleRights } from './rights.js';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { readFile } from './maps.js';
import { coastOf, lanesOf } from './coast.js';
import { compare, change, older, keepOld } from './isle-file.js';
import { lastEdit } from './edits.js';
import { mover, SAME } from './warp.js';
import { lastNo, idOf } from './houses.js';
import { onEdge, within } from './public/cut.js';
import { okPlace, mul, inv, sizeOf, turnOf, toWorld, fromLl, toLl, llToWorld, worldToLl, metresPerUnit, distance, settle, solve, readLl } from './public/geo.js';
const CURRENT = '(SELECT id FROM map_versions WHERE is_current)', INK = { s: '#231f20', w: .25 }, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, r6 = v => +v.toPrecision(10);
const boxOf = P => { let a = 1e12, b = 1e12, c = -1e12, d = -1e12; for (const [x, y] of P) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };
const at = (p, [x, y]) => toWorld(p, x, y).map(r3), only = p => ({ a: p.a, b: p.b, tx: p.tx, ty: p.ty }), json = JSON.stringify;
// Houses that everyone may see. "a" is the address.
export const SHOWN = 'a.location_id IN (SELECT id FROM locations WHERE shown)';
// all: true is every island, a list is those islands, and false is what everyone may see.
export const isleSql = (all, col) => all === true ? 'true' : Array.isArray(all) ? inIsles(all, col) : `${col} IN (SELECT id FROM locations WHERE shown)`;
// What a person sees: null is every island, a list is their own islands and the ones that are open, false is someone who did not sign in.
export const sight = async (q, user) => !user ? false : user.isles === null ? null : [...new Set([...user.isles, ...(await q('SELECT id FROM locations WHERE shown')).map(l => l.id)])];
export const placeNow = async q => (await q("SELECT value FROM settings WHERE key='place'"))[0]?.value ?? null;

// The island and the drawing that a spot on the map belongs to: those of the nearest plot.
export async function spotOf(q, x, y) {
  let b = { d: 1e12, location: 1, drawing: null }; for (const s of await q(`SELECT a.location_id l,a.drawing_id w,s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=${CURRENT}`)) { const [x0, y0, x1, y1] = boxOf(s.p), d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)); if (d < b.d) b = { d, location: s.l, drawing: s.w }; } return b;
}
// The same for many spots: the plots are read once. finder(q) gives (x, y) => { id, open }.
export async function finder(q) {
  const S = (await q(`SELECT a.location_id l,l.shown o,s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id JOIN locations l ON l.id=a.location_id WHERE s.map_version_id=${CURRENT}`)).map(s => [...boxOf(s.p), s.l, s.o]);
  return (x, y) => { let d = 1e12, id = 1, open = true; for (const s of S) { const n = Math.hypot(Math.max(s[0] - x, 0, x - s[2]), Math.max(s[1] - y, 0, y - s[3])); if (n < d) { d = n; id = s[4]; open = s[5]; } } return { id, open }; };
}
// The island of a place with a pin. An island without a drawing counts with its coast.
export async function isleOf(q, x, y) {
  const s = await spotOf(q, x, y), P = await placeNow(q); let b = { d: s.d, location: s.location, drawing: s.drawing }; if (!okPlace(P)) return b;
  for (const l of await q('SELECT id,coast FROM locations l WHERE id<>1 AND coast IS NOT NULL AND NOT EXISTS(SELECT 1 FROM drawings WHERE location_id=l.id)')) { const C = l.coast.map(([lat, lng]) => fromLl(P, lat, lng)), d = within(C, x, y) ? 0 : onEdge(C, x, y).d; if (d < b.d) b = { d, location: l.id, drawing: null }; } return b;
}
// For the public map: says if a spot belongs to an island that is not public. null when every island is.
export async function hiddenAt(q) {
  const S = (await q(`SELECT l.shown,s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id JOIN locations l ON l.id=a.location_id WHERE s.map_version_id=${CURRENT}`)).map(s => [...boxOf(s.p), s.shown]); if (S.every(s => s[4])) return null;
  return ([x, y]) => { let d = 1e12, open = true; for (const [a, b, c, e, shown] of S) { const n = Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - e)); if (n < d) { d = n; open = shown; } } return !open; };
}
// Another version of the drawing of Fonadhoo: the plots of the other drawings come along.
export async function carry(t, from, to) {
  await t('DELETE FROM plot_shapes s USING addresses a WHERE a.id=s.address_id AND s.map_version_id=$1 AND a.drawing_id IS NOT NULL', [to]);
  await t('INSERT INTO plot_shapes(map_version_id,address_id,points,fill) SELECT $2,s.address_id,s.points,s.fill FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=$1 AND a.drawing_id IS NOT NULL', [from, to]);
}

/* ---------- what the map shows ---------- */
// The lines, texts and the ground of the other drawings, in the numbers of the map. all: also of islands that are not public.
export async function others(q, all) {
  const D = await q(`SELECT d.id,d.q,d.data FROM drawings d JOIN locations l ON l.id=d.location_id WHERE ${isleSql(all, 'l.id')} ORDER BY d.id`), o = { lines: [], texts: [], ground: [], shores: [] }; if (!D.length) return o;
  for (const { q: Q, data } of D) {
    const k = sizeOf(Q), a = turnOf(Q), m = [r6(Q.a), r6(Q.b), r6(-Q.b), r6(Q.a), r3(Q.tx), r3(Q.ty)], after = n => n ? [Q.a * n[0] - Q.b * n[1], Q.b * n[0] + Q.a * n[1], Q.a * n[2] - Q.b * n[3], Q.b * n[2] + Q.a * n[3], ...toWorld(Q, n[4], n[5])].map(r6) : m;
    for (const l of data.lines) o.lines.push({ ...l, m: after(l.m), ...(l.w && { w: r3(l.w * k) }) }); if (data.shore) o.shores.push({ ...data.shore, m }); [...(data.ground ?? '').split('|'), data.white].forEach((d, i) => { if (d) o.ground.push({ d, m, ...(i && { lane: i }) }); });
    for (const x of data.texts) { const [X, Y] = toWorld(Q, x.x, x.y); o.texts.push({ ...x, x: r2(X), y: r2(Y), a: r3(x.a + a), s: r2(x.s * k) }); }
  }
  // Blocks that were divided there: their lines are not in the file.
  for (const s of await q('SELECT s.id,s.lines FROM block_splits s JOIN addresses a ON a.id=s.address_id WHERE s.joined_at IS NULL AND a.drawing_id=ANY($1)', [D.map(d => d.id)])) for (const [a, b, c, d] of s.lines) o.lines.push({ d: `M ${a} ${b} L ${c} ${d}`, ...INK, cut: s.id });
  return o;
}
// The extra details of the drawings, in the numbers of the map. Only for people with the right "settings", and only when the switch is on: the caller checks both.
export async function detailsOf(q) {
  const o = []; for (const { q: Q, details } of await q('SELECT q,details FROM drawings WHERE details IS NOT NULL ORDER BY id')) { const k = sizeOf(Q), a = turnOf(Q); for (const [kind, text, x, y, t, s] of details) o.push([kind, text, ...toWorld(Q, x, y).map(r2), r3(t + a), r2(s * k)]); } return o;
}
// Every island with its coast in the numbers of the map, and the reef around them. Without a place for Fonadhoo only the names. all: also an island that is not public and that nobody can see on a map.
export async function islandsOf(q, all) {
  const P = await placeNow(q), put = L => okPlace(P) && L ? L.map(([lat, lng]) => fromLl(P, lat, lng).map(v => Math.round(v * 10) / 10)) : undefined;
  return { islands: (await q('SELECT id,name,name_dv dv,shown,exact,coast FROM locations' + (all === true ? '' : ` WHERE ${isleSql(all, 'id')} OR coast IS NOT NULL`) + ' ORDER BY position,id')).map(i => ({ id: i.id, name: i.name, dv: i.dv ?? undefined, hid: i.shown || Array.isArray(all) && all.includes(i.id) ? undefined : true, dr: i.exact ? undefined : true, c: put(i.coast) })), reef: put((await q("SELECT value FROM settings WHERE key='reef'"))[0]?.value) };
}

/* ---------- moving a drawing ---------- */
export async function moveDrawing(t, tell, d, place, user) {
  const P = await placeNow(t); if (!okPlace(P)) return 0; const Q = mul(inv(P), place), D = mul(Q, inv(d.q)), k = sizeOf(D), turn = turnOf(D), mv = p => at(D, p), xy = (x, y) => at(D, [x, y]);
  const far = Math.max(...[[0, 0], [d.width, 0], [0, d.height], [d.width, d.height]].map(p => { const a = toWorld(d.q, ...p), b = toWorld(Q, ...p); return Math.hypot(a[0] - b[0], a[1] - b[1]); }));
  await t('UPDATE drawings SET place=$2,q=$3 WHERE id=$1', [d.id, json(only(place)), json(Q)]); if (far < 1e-3) return 0;
  const S = await t(`SELECT s.address_id id,s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE a.drawing_id=$1 AND s.map_version_id=${CURRENT}`, [d.id]);
  await t(`UPDATE plot_shapes s SET points=x.p::jsonb FROM unnest($1::text[],$2::text[]) AS x(id,p) WHERE s.address_id=x.id AND s.map_version_id=${CURRENT}`, [S.map(s => s.id), S.map(s => json(s.p.map(mv)))]);
  for (const a of await t('SELECT id,door_x x,door_y y FROM addresses WHERE drawing_id=$1 AND door_x IS NOT NULL', [d.id])) await t('UPDATE addresses SET door_x=$2,door_y=$3 WHERE id=$1', [a.id, ...xy(a.x, a.y)]);
  for (const b of await t('SELECT b.id,b.x,b.y FROM businesses b LEFT JOIN addresses a ON a.id=b.address_id WHERE coalesce(a.drawing_id,b.drawing_id)=$1 AND b.x IS NOT NULL', [d.id])) await t('UPDATE businesses SET x=$2,y=$3 WHERE id=$1', [b.id, ...xy(b.x, b.y)]);
  for (const c of await t('SELECT c.id,c.x,c.y FROM corrections c JOIN addresses a ON a.id=c.address_id WHERE a.drawing_id=$1 AND c.x IS NOT NULL', [d.id])) await t('UPDATE corrections SET x=$2,y=$3 WHERE id=$1', [c.id, ...xy(c.x, c.y)]);
  for (const s of await t('SELECT s.id,s.parts,s.lines,s.whole FROM block_splits s JOIN addresses a ON a.id=s.address_id WHERE a.drawing_id=$1', [d.id])) await t('UPDATE block_splits SET parts=$2,lines=$3,whole=$4 WHERE id=$1', [s.id, json(s.parts.map(p => ({ ...p, points: p.points.map(mv) }))), json(s.lines.map(([a, b, c, e]) => [...xy(a, b), ...xy(c, e)])), json(s.whole.map(mv))]);
  for (const r of await t('SELECT id,spots FROM roads WHERE drawing_id=$1', [d.id])) await t('UPDATE roads SET spots=$2 WHERE id=$1', [r.id, json(r.spots.map(([x, y, a]) => [...xy(x, y), r2(a + turn * 180 / Math.PI)]))]);
  for (const c of await t('SELECT id,x,y FROM closed_roads WHERE drawing_id=$1', [d.id])) await t('UPDATE closed_roads SET x=$2,y=$3 WHERE id=$1', [c.id, ...xy(c.x, c.y)]);
  // What modules drew there. "on" says if a spot, in the old numbers, lies on this drawing.
  const [x0, y0, x1, y1] = S.length ? boxOf(S.flatMap(s => s.p)) : [0, 0, 0, 0];
  await tell(t, 'map.moved', { island: d.location_id, drawing: d.id, houses: S.map(s => s.id), on: (x, y) => x >= x0 - 60 && x <= x1 + 60 && y >= y0 - 60 && y <= y1 + 60, move: xy, turn, size: k, user });
  return Math.round(far * metresPerUnit(P));
}
// The drawing of Fonadhoo got another place. The others stay where they are on the world, so their numbers change.
export async function worldMoved(t, tell, user) { const P = await placeNow(t); if (!okPlace(P)) return; for (const d of await t('SELECT id,location_id,q,place,width,height FROM drawings ORDER BY id')) await moveDrawing(t, tell, d, d.place, user); }

// One block, a little: its plots, lines, doors and businesses. d: how far, in the numbers of the map, or of its own drawing when "own" is set.
// Gives back how far in the numbers of its own drawing, so that the same way back is exact.
// drawn: only the plots and the drawing, because everything else is there already.
export async function nudge(t, tell, { w, ids, d, own, unit, user, drawn }) {
  const [D] = w ? await t('SELECT id,location_id,q,data FROM drawings WHERE id=$1 FOR UPDATE', [w]) : [null], Q = D?.q ?? { a: 1, b: 0, tx: 0, ty: 0 }, n = Q.a * Q.a + Q.b * Q.b, [dx, dy] = own ? [Q.a * d[0] - Q.b * d[1], Q.b * d[0] + Q.a * d[1]] : d, k = own ? d : [(Q.a * dx + Q.b * dy) / n, (Q.a * dy - Q.b * dx) / n];
  const S = (await t(`SELECT address_id id,points p FROM plot_shapes WHERE map_version_id=${CURRENT} AND address_id=ANY($1)`, [ids])).map(s => ({ ...s, b: boxOf(s.p) })), [x0, y0, x1, y1] = boxOf(S.flatMap(s => s.p)), near = (x, y, r) => x >= x0 - r && x <= x1 + r && y >= y0 - r && y <= y1 + r && S.some(s => x >= s.b[0] - r && x <= s.b[2] + r && y >= s.b[1] - r && y <= s.b[3] + r && (within(s.p, x, y) || onEdge(s.p, x, y).d <= r)), mv = r => ([x, y]) => near(x, y, r) ? [r3(x + dx), r3(y + dy)] : [x, y], IN = 1.3 / unit, BY = 4 / unit;
  await t(`UPDATE plot_shapes s SET points=x.p::jsonb FROM unnest($1::text[],$2::text[]) AS x(id,p) WHERE s.address_id=x.id AND s.map_version_id=${CURRENT}`, [S.map(s => s.id), S.map(s => json(s.p.map(([x, y]) => [r3(x + dx), r3(y + dy)])))]);
  const all = drawn ? [] : [...new Set([...ids, ...(await t('SELECT place_id p FROM addresses WHERE id=ANY($1) AND place_id IS NOT NULL', [ids])).map(a => a.p)])];
  for (const [T, c, i] of [['addresses', 'door_', 'id'], ['businesses', '', 'address_id'], ['corrections', '', 'address_id']]) for (const o of await t(`SELECT id,${c}x x,${c}y y FROM ${T} WHERE ${i}=ANY($1) AND ${c}x IS NOT NULL`, [all])) await t(`UPDATE ${T} SET ${c}x=$2,${c}y=$3 WHERE id=$1`, [o.id, ...mv(BY)([Number(o.x), Number(o.y)])]);
  for (const s of await t('SELECT id,parts,lines,whole FROM block_splits WHERE address_id=ANY($1)', [ids])) await t('UPDATE block_splits SET parts=$2,lines=$3,whole=$4 WHERE id=$1', [s.id, json(s.parts.map(p => ({ ...p, points: p.points.map(mv(IN)) }))), json(s.lines.map(([a, b, c, e]) => [...mv(IN)([a, b]), ...mv(IN)([c, e])])), json(s.whole.map(mv(IN)))]);
  // The lines of the drawing: every spot on this block goes along, the rest stays. Only with the letters M, L, C and Z, as mapscan.js writes them.
  const lines = L => { let any = false; const O = L.map(l => { if (typeof l.d !== 'string' || /[^MLCZ\d\s.,e+-]/.test(l.d)) return l; const m = l.m ?? [1, 0, 0, 1, 0, 0], det = m[0] * m[3] - m[1] * m[2]; if (!det) return l; const mx = r3((m[3] * k[0] - m[2] * k[1]) / det), my = r3((m[0] * k[1] - m[1] * k[0]) / det); let hit = false;
    const d9 = l.d.replace(/(-?[\d.]+(?:e[-+]?\d+)?)([\s,]+)(-?[\d.]+(?:e[-+]?\d+)?)/g, (s, a, gap, b) => { const x = +a, y = +b; if (!near(...toWorld(Q, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]), IN)) return s; hit = true; return r3(x + mx) + gap + r3(y + my); }); if (!hit) return l; any = true; return { ...l, d: d9 }; }); return any ? O : null; };
  const texts = T => T.map(x => near(...toWorld(Q, x.x, x.y), 0) ? { ...x, x: r3(x.x + k[0]), y: r3(x.y + k[1]) } : x), put = async (B, sql, id) => { if (Array.isArray(B) || !B?.lines) return; const L = lines(B.lines), W = B.white && lines([{ d: B.white }]); await t(sql, [id, json({ ...B, lines: L ?? B.lines, ...(W && { white: W[0].d }), texts: texts(B.texts ?? []) })]); };
  if (D) await put(D.data, 'UPDATE drawings SET data=$2 WHERE id=$1', D.id); else { const [m] = await t('SELECT id,background b FROM map_versions WHERE is_current'); await put(m.b, 'UPDATE map_versions SET background=$2 WHERE id=$1', m.id); }
  if (!drawn) await tell(t, 'map.moved', { island: D?.location_id ?? 1, drawing: w ?? null, houses: ids, on: (x, y) => near(x, y, IN), move: (x, y) => mv(IN)([x, y]), turn: 0, size: 1, user }); return k;
}
// A whole drawing, because the drives say so, or back to where it was. T: how far, in the numbers of the map.
export async function putPlace(t, tell, w, T, user, was, back, need) {
  const P = await placeNow(t), [d] = w ? await t('SELECT * FROM drawings WHERE id=$1 FOR UPDATE', [w]) : [null], now = only(d ? d.place : P), same = (a, b) => ['a', 'b', 'tx', 'ty'].every(k => Math.abs(a[k] - b[k]) < 1e-9); if (back) need(same(now, was), 'The position was changed after this move. Look at Set map position.', 409);
  const by = T && [P.a * T[0] - P.b * T[1], P.b * T[0] + P.a * T[1]], next = back ?? { ...now, tx: now.tx + by[0], ty: now.ty + by[1] };
  if (d) { await t('UPDATE drawings SET rough=$2 WHERE id=$1', [d.id, json({ ...only(d.rough), tx: d.rough.tx + next.tx - now.tx, ty: d.rough.ty + next.ty - now.ty })]); await moveDrawing(t, tell, d, next, user); }
  else { await t("UPDATE settings SET value=$1 WHERE key='place_before'", [json(now)]); await t("UPDATE settings SET value=$1 WHERE key='place'", [json(next)]); await worldMoved(t, tell, user); } return [now, next];
}

// Parts of a drawing of another island move, turn or stretch, because a person said yes to what the drives say. parts: [{ ids, m, T }] in the numbers of the map (warp.js).
// back: the way back of an earlier step. Everything on the drawing goes along. The drawing of before is kept too.
export async function bend(t, tell, { w, parts, back, user }) {
  await t('LOCK TABLE map_versions IN EXCLUSIVE MODE'); const [d] = await t('SELECT * FROM drawings WHERE id=$1 FOR UPDATE', [w]), P = await placeNow(t); if (!d) return false; await keepOld(t, d, user);
  const S = await t(`SELECT s.address_id id,s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE a.drawing_id=$1 AND s.map_version_id=${CURRENT}`, [w]), by = new Map(); parts.forEach((p, i) => p.ids.forEach(id => by.set(id, i)));
  const G = parts.map(p => ({ ...p, S: [] })), still = { m: [0, 0], T: SAME, S: [] }; for (const s of S) (G[by.get(s.id)] ?? still).S.push(s.p); const A = [...G, still].filter(p => p.S.length); if (!A.length) return false;
  const f = mover(A, back), own = new Map(S.map(s => { const g = G[by.get(s.id)] ?? still, h = mover([g], back); return [s.id, h]; }));
  return moveSpots(t, tell, { d, S, f, own: (id, p) => own.get(id)(...p), user });
}
// Everything on one drawing goes along when the drawing is bent. f: where a spot goes, own: where a corner of a plot goes, both in the numbers of the map. d: the row of drawings, null for Fonadhoo.
// stay: lines of the drawing that keep their place.
export async function moveSpots(t, tell, { d, S, f, own, user, stay }) {
  const w = d?.id ?? null, P = await placeNow(t), mv = ([x, y]) => f(x, y).map(r3), turnAt = (x, y) => { const a = f(x, y), b = f(x + 5, y); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  await t(`UPDATE plot_shapes s SET points=x.p::jsonb FROM unnest($1::text[],$2::text[]) AS x(id,p) WHERE s.address_id=x.id AND s.map_version_id=${CURRENT}`, [S.map(s => s.id), S.map(s => json(s.p.map(p => own(s.id, p).map(r3))))]);
  for (const [T, c, i] of [['addresses', 'door_', 'o.id'], ['businesses', '', 'o.address_id'], ['corrections', '', 'o.address_id']]) for (const o of await t(`SELECT o.id,o.${c}x x,o.${c}y y FROM ${T} o ${i === 'o.id' ? '' : 'LEFT '}JOIN addresses a ON a.id=${i} WHERE ${T === 'businesses' ? 'coalesce(a.drawing_id,o.drawing_id)' : 'a.drawing_id'} IS NOT DISTINCT FROM $1::int AND o.${c}x IS NOT NULL`, [w])) await t(`UPDATE ${T} SET ${c}x=$2,${c}y=$3 WHERE id=$1`, [o.id, ...mv([Number(o.x), Number(o.y)])]);
  for (const s of await t('SELECT s.id,s.parts,s.lines,s.whole FROM block_splits s JOIN addresses a ON a.id=s.address_id WHERE a.drawing_id IS NOT DISTINCT FROM $1::int', [w])) await t('UPDATE block_splits SET parts=$2,lines=$3,whole=$4 WHERE id=$1', [s.id, json(s.parts.map(p => ({ ...p, points: p.points.map(mv) }))), json(s.lines.map(([a, b, c, e]) => [...mv([a, b]), ...mv([c, e])])), json(s.whole.map(mv))]);
  for (const r of await t('SELECT id,spots FROM roads WHERE drawing_id IS NOT DISTINCT FROM $1::int', [w])) await t('UPDATE roads SET spots=$2 WHERE id=$1', [r.id, json(r.spots.map(([x, y, a]) => [...mv([x, y]), r2(a + turnAt(x, y) * 180 / Math.PI)]))]);
  for (const c of await t('SELECT id,x,y FROM closed_roads WHERE drawing_id IS NOT DISTINCT FROM $1::int', [w])) await t('UPDATE closed_roads SET x=$2,y=$3 WHERE id=$1', [c.id, ...mv([Number(c.x), Number(c.y)])]);
  // The drawing itself, in its own numbers. Only with the letters M, L, C and Z, as mapscan.js writes them.
  const Q = d?.q ?? { a: 1, b: 0, tx: 0, ty: 0 }, data = d ? d.data : (await t('SELECT background b FROM map_versions WHERE is_current'))[0].b, I = inv(Q), g = (x, y) => toWorld(I, ...f(...toWorld(Q, x, y))), NUM = /(-?[\d.]+(?:e[-+]?\d+)?)([\s,]+)(-?[\d.]+(?:e[-+]?\d+)?)/g, white = data.white?.replace(NUM, (s, a, gap, b) => { const [x, y] = g(+a, +b); return r3(x) + gap + r3(y); }), lines = data.lines.map(l => { if (stay?.(l) || typeof l.d !== 'string' || /[^MLCZ\d\s.,e+-]/.test(l.d)) return l; const m = l.m ?? [1, 0, 0, 1, 0, 0], { m: _, ...o } = l, z = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])); return { ...o, ...(l.w && l.m && { w: r3(l.w * z) }), d: l.d.replace(/(-?[\d.]+(?:e[-+]?\d+)?)([\s,]+)(-?[\d.]+(?:e[-+]?\d+)?)/g, (s, a, gap, b) => { const [x, y] = g(m[0] * a + m[2] * b + m[4], m[1] * a + m[3] * b + m[5]); return r3(x) + gap + r3(y); }) }; });
  const texts = (data.texts ?? []).map(x => { const [X, Y] = toWorld(Q, x.x, x.y), [a, b] = g(x.x, x.y); return { ...x, x: r3(a), y: r3(b), a: r3(x.a + turnAt(X, Y)) }; }), now = new Map(S.map(s => [s.id, s.p.map(p => toWorld(I, ...own(s.id, p)))]));
  if (d?.details) await t('UPDATE drawings SET details=$2 WHERE id=$1', [w, json(d.details.map(([k, t9, x, y, a, z]) => [k, t9, ...g(x, y).map(r3), r3(a + turnAt(...toWorld(Q, x, y))), z]))]);
  // Fonadhoo has its drawing with the versions of its map file. Its coast is worked out from the drawing, so it is made again.
  if (!d) { await t('UPDATE map_versions SET background=$1 WHERE is_current', [json({ ...data, lines, texts })]); await t("DELETE FROM settings WHERE key='coast'"); }
  else await t('UPDATE drawings SET data=$2 WHERE id=$1', [w, json({ ...data, lines, texts, ...(white && { white }), ground: groundOf([...now.values()], lines, metresPerUnit(d.place, d.width / 2, d.height / 2)) })]);
  for (const p of await t('SELECT id,x,y FROM place_points WHERE drawing_id IS NOT DISTINCT FROM $1::int', [w])) await t('UPDATE place_points SET x=$2,y=$3 WHERE id=$1', [p.id, ...g(p.x, p.y)]);
  const [x0, y0, x1, y1] = boxOf(S.flatMap(s => s.p)), r = 25 / metresPerUnit(P); await tell(t, 'map.moved', { island: d?.location_id ?? 1, drawing: w, houses: S.map(s => s.id), on: (x, y) => x >= x0 - r && x <= x1 + r && y >= y0 - r && y <= y1 + r, move: (x, y) => f(x, y).map(r3), turn: 0, size: 1, user }); return true;
}

// The place of a drawing from its points. Points that are close together say little about the far end of a long drawing with a good first place: they only move it.
export const placeOf = (d, L) => settle(d.rough, L, d.unsure ? 60 : Math.max(60, Math.hypot(d.width, d.height) * metresPerUnit(d.rough, d.width / 2, d.height / 2) * .25));

/* ---------- a new drawing ---------- */
// The land that a drawing shows, and after the | the narrow roads that it shows with two lines.
export const groundOf = (plots, lines, unit) => { try { return (coastOf(plots, lines, 17 / unit, []) ?? '') + '|' + lanesOf(plots, lines, unit); } catch (e) { console.error('  Ground: ' + e.message); return null; } };
// r: what mapscan.js read. rough: where it probably lies on the world. ids: a plot that has a house already keeps its id, only its shape is put here.
export async function addDrawing(t, { island, name, file, r, rough, unsure = false, user, ids = [], details = null }) {
  const P = await placeNow(t), Q = mul(inv(P), rough), k = sizeOf(Q); let no = await lastNo(t);
  const S = r.plots.map((o, i) => ({ ...o, id: ids[i] ?? idOf(++no), fresh: !ids[i] })), N = S.filter(s => s.fresh), data = { lines: r.background.lines, texts: r.background.texts.map(({ p, ...x }) => ({ ...x, ...(p >= 0 && { id: S[p].id }) })), ground: r.ground ?? groundOf(S.map(s => s.points), r.background.lines, metresPerUnit(rough, r.size[0] / 2, r.size[1] / 2)), ...(r.shore && { shore: r.shore }), ...(r.white && { white: r.white }), ...(r.draft && { draft: true }) };
  const [d] = await t('INSERT INTO drawings(location_id,name,file_name,width,height,data,rough,place,q,unsure,added_by,details) VALUES($1,$2,$3,$4,$5,$6,$7,$7,$8,$9,$10,$11) RETURNING id', [island, name, file, ...r.size, json(data), json(only(rough)), json(Q), unsure, user?.id ?? null, details && json(details)]);
  await t('INSERT INTO addresses(id,name_en,name_dv,is_address,location_id,drawing_id) SELECT x.*,$5,$6 FROM unnest($1::text[],$2::text[],$3::text[],$4::bool[]) x', [N.map(s => s.id), N.map(s => s.en), N.map(s => s.dv), N.map(s => !!(s.en || s.dv) || !s.ring && s.area * k * k < 4500), island, d.id]);
  await t(`INSERT INTO plot_shapes(map_version_id,address_id,points,fill) SELECT ${CURRENT},a,p::jsonb,'#ffffff' FROM unnest($1::text[],$2::text[]) AS x(a,p)`, [S.map(s => s.id), S.map(s => json(s.points.map(p => at(Q, p))))]);
  return d.id;
}
// Where a drawing goes before it has points: in the middle of its island, north up, or west of everything when the coast is not known.
async function guess(t, island, r) {
  const P = await placeNow(t), [{ coast }] = await t('SELECT coast FROM locations WHERE id=$1', [island]), [x0, y0, x1, y1] = boxOf(r.plots.flatMap(p => p.points)); let cx, cy, k;
  if (coast) { const [a, b, c, d] = boxOf(coast.map(p => llToWorld(...p))); k = Math.min((c - a) / (x1 - x0), (d - b) / (y1 - y0)) * .7; cx = (a + c) / 2; cy = (b + d) / 2; }
  else { const [a, , , d] = boxOf([...(await t('SELECT coast FROM locations WHERE coast IS NOT NULL')).flatMap(l => l.coast.map(p => llToWorld(...p))), toWorld(P, 5000, 5000)]), m = sizeOf(P) / metresPerUnit(P); k = 1500 * m / Math.max(x1 - x0, y1 - y0); cx = a - 2500 * m; cy = d - 1500 * m; }
  return { a: k, b: 0, tx: cx - k * (x0 + x1) / 2, ty: cy - k * (y0 + y1) / 2 };
}
export function islandRoutes({ on, need, str, q, tx, log, changed, dataDir, host }) {
  const tell = (t, e, d) => host.tell(t, e, d), done = p => p.then(r => { changed(); return r; }), one = async (t, id) => { const [d] = await t('SELECT d.*,l.name island FROM drawings d JOIN locations l ON l.id=d.location_id WHERE d.id=$1 FOR UPDATE OF d', [Number(id) || 0]); need(d, 'This drawing was not found.', 404); return d; };
  const ofDraw = async id => (await q('SELECT location_id i FROM drawings WHERE id=$1', [Number(id) || 0])).map(d => d.i);
  const pointsOf = (t, d) => t(`SELECT p.id,p.x,p.y,p.lat,p.lng,p.accuracy_m::float acc,p.near,p.added_at at,u.username by FROM place_points p LEFT JOIN users u ON u.id=p.added_by WHERE p.drawing_id ${d ? '=$1' : 'IS NULL'} ORDER BY p.id`, d ? [d] : []);
  // How sure the place of a drawing is, for the lists.
  // A drawing of another island bends to its points, so what counts is how far each point is from its spot now.
  const offOf = (d, p) => { const a = toLl(d.place, p.x, p.y); return distance(a.lat, a.lng, p.lat, p.lng); };
  const sure = (L, d) => { const S = solve(L); if (d && L.length) { const off = Math.max(...L.map(p => offOf(d, p))); return { points: L.length, off: Math.round(off), wide: S ? Math.round(S.wide) : 0, bad: null, good: L.length > 2 && off <= 10 }; } return { points: L.length, off: S && L.length > 2 ? Math.round(S.worst) : null, wide: S ? Math.round(S.wide) : 0, bad: S?.bad ?? null, good: !!S?.good && L.length > 2 }; };

  on('GET', 'islands', for9(['map', 'settings']), async ({ user }) => {
    const N = new Map((await q(`SELECT a.location_id l,count(*)::int n,count(*) FILTER (WHERE a.name_en IS NOT NULL OR a.name_dv IS NOT NULL)::int k FROM addresses a WHERE a.place_id IS NULL AND EXISTS(SELECT 1 FROM plot_shapes s JOIN addresses b ON b.id=s.address_id WHERE s.map_version_id=${CURRENT} AND (b.id=a.id OR b.place_id=a.id)) GROUP BY 1`)).map(x => [x.l, x])), D = await q("SELECT id,location_id l,name,unsure,auto,fit,place,added_at at,data->'draft'='true'::jsonb draft FROM drawings ORDER BY id"); for (const d of D) { Object.assign(d, sure(await pointsOf(q, d.id), d)); delete d.place; }
    return { ready: okPlace(await placeNow(q)), first: sure(await pointsOf(q)), islands: (await q('SELECT id,name,name_dv dv,shown,exact FROM locations ORDER BY position,id')).filter(i => can(user, 'settings') || can(user, 'map', i.id)).map(i => ({ ...i, houses: N.get(i.id)?.n ?? 0, names: N.get(i.id)?.k ?? 0, drawings: D.filter(d => d.l === i.id) })) };
  });
  const names = async (t, b, id = 0) => { const en = str(b.en, 60), dv = str(b.dv, 60) || null; need(en, 'Write the name of the island.'); need(!(await t('SELECT 1 FROM locations WHERE lower(name)=lower($1) AND id<>$2', [en, id])).length, 'There is an island with this name already.'); return [en, dv]; };
  on('POST', 'islands', 'map', ({ user, body }) => done(tx(async t => { await t('LOCK TABLE locations IN EXCLUSIVE MODE'); const v = await names(t, body), [r] = await t('INSERT INTO locations(id,name,name_dv,position) SELECT max(id)+1,$1,$2,max(position)+1 FROM locations RETURNING id', v); await settleRights(t); await log(t, user, 'Island added', v[0]); return r; })));
  on('PUT', 'islands/(\\d+)', for9(['map', 'settings'], c => [c.m[1]]), ({ user, m, body }) => done(tx(async t => {
    const [o] = await t('SELECT id,name,name_dv,shown FROM locations WHERE id=$1 FOR UPDATE', [m[1]]); need(o, 'This island was not found.', 404);
    // Who may see the map belongs to the settings, like the switch of the whole public map.
    if ('shown' in body) { need(can(user, 'settings'), 'Your account does not have the right to do this.', 403); need(o.id !== 1, 'For Fonadhoo, use the switch of the public map.'); await t('UPDATE locations SET shown=$2 WHERE id=$1', [o.id, body.shown === true]); await log(t, user, body.shown ? 'Island opened to everyone' : 'Island only after sign-in', o.name); return {}; }
    need(can(user, 'map', m[1]), 'Your account does not have the right to do this.', 403);
    if ('exact' in body) { await t('UPDATE locations SET exact=$2 WHERE id=$1', [o.id, body.exact === true]); await log(t, user, body.exact ? 'Position of the island is right' : 'Island is a draft', o.name); return {}; }
    if (body.remove) { need(!(await t('SELECT 1 FROM businesses WHERE location_id=$1 LIMIT 1', [o.id])).length, 'There is a place with a pin on this island. Remove it first.', 409); need(o.id !== 1 && !(await t('SELECT 1 FROM drawings WHERE location_id=$1 UNION ALL SELECT 1 FROM addresses WHERE location_id=$1 LIMIT 1', [o.id])).length, 'Remove its drawings first.', 409); await t('DELETE FROM closed_roads WHERE location_id=$1', [o.id]); await t('DELETE FROM roads WHERE location_id=$1', [o.id]); need(!(await t('SELECT 1 FROM people_groups WHERE isles=ARRAY[$1::int]', [o.id])).length, 'A group of people has only this island. Change that group first.', 409); await t('UPDATE people_groups SET isles=array_remove(isles,$1::int) WHERE $1::int=ANY(isles)', [o.id]); await t('DELETE FROM locations WHERE id=$1', [o.id]); await settleRights(t); await log(t, user, 'Island removed', o.name); return {}; }
    const v = await names(t, body, o.id); await t('UPDATE locations SET name=$2,name_dv=$3 WHERE id=$1', [o.id, ...v]); await log(t, user, 'Island name changed', v[0], { name: o.name }, { name: v[0] }); return {};
  })));

  /* ---------- upload ---------- */
  let job = null; const dir = path.join(dataDir, 'maps'), ready = async () => need(okPlace(await placeNow(q)), 'First set the map position of Fonadhoo. The other islands are placed beside it.', 409);
  on('POST', 'drawings', for9('map', c => [Number(c.url.searchParams.get('island')) || null]), async ({ req, url, body }) => {
    need(!job || job.state !== 'working', 'Another drawing is still being read. Wait until it is done.', 409); await ready(); const island = Number(url.searchParams.get('island')); need(island !== 1, 'A new drawing of Fonadhoo goes to Map file.'); need((await q('SELECT 1 FROM locations WHERE id=$1', [island || 0])).length, 'This island was not found.', 404);
    const { text, name } = need1(body, req); const me = job = { id: crypto.randomUUID(), state: 'working', progress: 0, island, name };
    readFile(dir, text, p => { me.progress = p; }).then(async r => {
      // A file that was downloaded here: it goes back to its own place.
      if (r.file !== null && r.file !== undefined) { const [f] = await q('SELECT f.*,l.name FROM map_files f LEFT JOIN locations l ON l.id=f.location_id WHERE f.id=$1', [r.file]); if (!f) throw Error('This file is too old, or from another map. Download the island again and change that file.'); if (!f.location_id) throw Error('This file has all the islands. It is only to look at and to print. To change an island, download it by itself.'); if (f.location_id !== island) throw Error(`This is the file of ${f.name}. Open ${f.name} and upload it there.`); me.f = f; const old9 = (await q("SELECT value FROM settings WHERE key='gan_was'"))[0]?.value ?? []; if (f.drawings.some(d => old9.includes(d.id))) throw Error(`${f.name} got a new map after this file was downloaded. Download the island again and change that file.`); const clean = (await q("SELECT value FROM settings WHERE key='gan_clean'"))[0]?.value; if (island === 4 && clean?.at && new Date(f.added_at) < new Date(clean.at)) throw Error(`${f.name} got a cleaner map after this file was downloaded. Download the island again and change that file.`); if ((await q('SELECT 1 FROM map_moves m JOIN drawings d ON d.id=m.drawing_id WHERE d.location_id=$1 AND (m.shape IS NOT NULL OR m.fit IS NOT NULL) AND greatest(m.at,m.undone_at)>$2 LIMIT 1', [island, f.added_at])).length) throw Error(`${f.name} was adjusted after this file was downloaded. Download the island again and change that file.`); const hand = await lastEdit(q, island, f.added_at); if (hand) throw Error(`${f.name} was changed by hand after this file was downloaded. Download the island again and change that file.`); if (!r.plots.length) throw Error('No closed plots were found in the layer Map. Draw every plot with a closed line there.'); }
      if (r.plots.length < 3 && !me.f) throw Error('Only a few closed plots were found. Check that the plot lines are closed and visible.'); me.r = r; if (me.f) { const was = path.join(dataDir, 'mapfiles', me.f.id + '.svg.gz'); me.first = fs.existsSync(was) ? (await readFile(dir, zlib.gunzipSync(fs.readFileSync(was)), () => {})).plots : null; } const c = me.f && await compare(q, me.f, r, await placeNow(q), me.first); me.state = 'ready'; me.summary = { ...c?.sum, placed: !!me.f, plots: r.plots.length, named: r.plots.filter(p => p.en || p.dv).length, lost: r.lost.slice(0, 40) }; }).catch(e => { me.state = 'error'; me.error = e.message; });
    return { id: me.id };
  }, 95e6);
  const need1 = (body, req) => { const text = body.toString('utf8'); need(/<svg[\s>]/i.test(text.slice(0, 20000)) && /<\/svg>\s*$/.test(text.slice(-200)), /^%PDF/.test(text) ? 'This is a PDF. Save the drawing as SVG first.' : 'This is not a complete SVG file.'); let name = 'map.svg'; try { name = str(decodeURIComponent(req.headers['x-name'] ?? 'map.svg'), 120); } catch {} return { text, name }; };
  on('GET', 'drawings', for9('map'), async ({ user }) => job && can(user, 'map', job.island) ? { id: job.id, state: job.state, progress: job.progress, name: job.name, island: job.island, error: job.error, summary: job.summary } : { state: 'none' });
  on('POST', 'drawings/discard', for9('map', () => [job?.island]), async () => { need(job?.state !== 'working', 'Wait until the drawing is read.', 409); job = null; return {}; });
  on('POST', 'drawings/add', for9('map', () => [job?.island]), async ({ user, body }) => {
    need(job?.state === 'ready' && job.id === body.id, 'Upload the drawing again.', 409); await ready(); const me = job, name = str(body.name, 60); need(name || me.summary.again, 'Give the drawing a name, such as the name of the ward.'); me.state = 'saving';
    if (me.summary.again) try { await done(tx(async t => { const ids = await change(t, me.f, me.r, await placeNow(t), { name: me.name, names: body.names === true, user, groundOf, first: me.first }); await log(t, user, 'Drawing changed with a file', `${me.f.name}, ${me.name}`); return ids; })); job = null; return { again: true }; } catch (e) { me.state = 'ready'; throw e; }
    try { const id = await done(tx(async t => { const [l] = await t('SELECT name FROM locations WHERE id=$1', [me.island]); need(l, 'This island was not found.', 404); const id = await addDrawing(t, { island: me.island, name, file: me.name, r: me.r, rough: me.f ? me.f.place : await guess(t, me.island, me.r), unsure: !me.f, user }); await log(t, user, 'Drawing added', `${l.name}, ${name}`); return id; })); job = null; return { id }; } catch (e) { me.state = 'ready'; throw e; }
  });
  on('PUT', 'drawings/(\\d+)', for9('map', c => ofDraw(c.m[1])), ({ user, m, body }) => done(tx(async t => {
    const d = await one(t, m[1]);
    if (typeof body.auto === 'boolean') { await t('UPDATE drawings SET auto=$2 WHERE id=$1', [d.id, body.auto]); await log(t, user, body.auto ? 'Blocks move by themselves' : 'Blocks move only after a yes', `${d.island}, ${d.name}`); return {}; }
    if (!body.remove) { const n = str(body.name, 60); need(n, 'Give the drawing a name, such as the name of the ward.'); await t('UPDATE drawings SET name=$2 WHERE id=$1', [d.id, n]); await log(t, user, 'Drawing name changed', `${d.island}, ${n}`, { name: d.name }, { name: n }); return {}; }
    // Only while nothing was filled in on it, so that no work can be lost.
    host.whole(); const busy = await t(`SELECT coalesce(a.name_en,a.name_dv,a.plot_number,a.id) n FROM addresses a WHERE a.drawing_id=$1 AND (a.is_place OR a.place_id IS NOT NULL OR a.mark IS NOT NULL OR NOT a.unverified OR EXISTS(SELECT 1 FROM address_details WHERE address_id=a.id) OR EXISTS(SELECT 1 FROM businesses WHERE address_id=a.id) OR EXISTS(SELECT 1 FROM house_photos WHERE address_id=a.id) OR EXISTS(SELECT 1 FROM shops WHERE address_id=a.id) OR ${host.holds('a')}) LIMIT 4`, [d.id]);
    need(!busy.length, `Something was filled in on this drawing, such as on ${busy.map(b => b.n).slice(0, 3).join(', ')}. So it stays, and nothing is lost.`, 409);
    const ids = (await t('SELECT id FROM addresses WHERE drawing_id=$1', [d.id])).map(a => a.id); await t('DELETE FROM block_splits WHERE address_id=ANY($1)', [ids]); await t('DELETE FROM plot_shapes WHERE address_id=ANY($1)', [ids]); await t('DELETE FROM addresses WHERE id=ANY($1)', [ids]); await t('DELETE FROM drawings WHERE id=$1', [d.id]); await log(t, user, 'Drawing removed', `${d.island}, ${d.name}`); return {};
  })));

  on('GET', 'drawings/(\\d+)/versions', for9('map', c => ofDraw(c.m[1])), async ({ m }) => q('SELECT v.id,v.file_name name,v.added_at at,jsonb_array_length(v.shapes) plots,u.username "by" FROM drawing_versions v LEFT JOIN users u ON u.id=v.added_by WHERE v.drawing_id=$1 ORDER BY v.id DESC', [m[1]]));
  on('POST', 'drawings/(\\d+)/versions/(\\d+)/use', for9('map', c => ofDraw(c.m[1])), ({ user, m }) => done(tx(async t => { await t('LOCK TABLE map_versions IN EXCLUSIVE MODE'); const d = await one(t, m[1]), [v] = await t('SELECT * FROM drawing_versions WHERE id=$1 AND drawing_id=$2', [m[2], d.id]); need(v, 'This older drawing was not found.', 404); v.data.ground ??= groundOf(v.shapes.map(s => s.p), v.data.lines, metresPerUnit(d.place, d.width / 2, d.height / 2)); await host.fit?.older(t, d, v.added_at); await older(t, need, d, v, user, host); await log(t, user, 'Older drawing put back', `${d.island}, ${d.name}`); return {}; })));

  /* ---------- the points ---------- */
  // Without "d" they are the points of Fonadhoo. There a person decides when they are used.
  on('GET', 'points', for9(['map', 'position'], c => Number(c.url.searchParams.get('d')) ? ofDraw(c.url.searchParams.get('d')) : [1]), async ({ url }) => {
    const id = Number(url.searchParams.get('d')) || null; if (!id) return { points: await pointsOf(q), before: !!(await q("SELECT value FROM settings WHERE key='place_before'"))[0]?.value };
    const [d] = await q('SELECT d.id,d.location_id island,d.name,d.q,d.unsure FROM drawings d WHERE d.id=$1', [id]); need(d, 'This drawing was not found.', 404); const L = await pointsOf(q, id);
    return { drawing: { key: d.q.tx, id: d.id, island: d.island, name: d.name, unsure: d.unsure }, points: L.map(p => { const [X, Y] = toWorld(d.q, p.x, p.y); return { ...p, X, Y }; }), before: false };
  });
  // Three points and more, or a drawing that was bent already: the whole drawing stays where it is and only bends to the new point (fit.js).
  const firm = async (t, d, n) => n > 3 || (await t('SELECT 1 FROM map_moves WHERE drawing_id=$1 AND fit IS NOT NULL AND undone_at IS NULL LIMIT 1', [d.id])).length > 0;
  const again = async (t, d, user, by) => {
    if (by && await firm(t, d, by)) return { moved: 0, ...sure(await pointsOf(t, d.id), d) };
    const L = await pointsOf(t, d.id), p = placeOf(d, L), moved = await moveDrawing(t, tell, d, p, user), was = metresPerUnit(d.place, d.width / 2, d.height / 2), now = metresPerUnit(p, d.width / 2, d.height / 2);
    // Another size: the ground around the plots has to be found again.
    if (Math.abs(now / was - 1) > .15) { const Q = inv(mul(inv(await placeNow(t)), p)), S = (await t(`SELECT s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE a.drawing_id=$1 AND s.map_version_id=${CURRENT}`, [d.id])).map(s => s.p.map(x => at(Q, x))); await t("UPDATE drawings SET data=jsonb_set(data,'{ground}',$2) WHERE id=$1", [d.id, json(groundOf(S, d.data.lines, now))]); }
    return { moved, ...sure(L, { place: p }) };
  };
  const LAAMU = [1.86, 73.52];
  on('POST', 'points', for9(['map', 'position'], c => c.body.d ? ofDraw(c.body.d) : [1]), ({ user, body }) => tx(async t => {
    const typed = body.how === 'typed', ll = typed ? readLl(body.text) : { lat: Number(body.lat), lng: Number(body.lng) }, x = Number(body.x), y = Number(body.y), acc = typed ? null : Number(body.acc);
    need(ll, 'Write two numbers with a comma between them, such as 1.86000, 73.52000.'); need([x, y, ll.lat, ll.lng].every(Number.isFinite) && Math.abs(ll.lat) <= 85 && Math.abs(ll.lng) <= 180 && Math.abs(x) < 1e5 && Math.abs(y) < 1e5, 'Bad request.'); need(typed || acc > 0 && acc <= 30, 'The GPS is too weak here. Go to an open place and try again.');
    const d = body.d ? await one(t, body.d) : null; need(!d || body.key === d.q.tx, 'The map was moved by someone else. Put the pin again.', 409); const near = str(body.near, 80) || null;
    if (typed) { const km = distance(...LAAMU, ll.lat, ll.lng) / 1000; need(km < 100, `This place is ${Math.round(km).toLocaleString('en-GB')} km from Laamu. Look at the numbers again.`); const [l] = await t('SELECT name,coast FROM locations WHERE id=$1', [d?.location_id ?? 1]); if (l.coast) { const C = l.coast.map(p => [p[1], p[0]]), m = within(C, ll.lng, ll.lat) ? 0 : Math.min(...C.map(p => distance(ll.lat, ll.lng, p[1], p[0]))); need(m < 1500, `This place is ${(m / 1000).toFixed(1)} km from ${l.name}. Look at the numbers again.`); } }
    const L = await pointsOf(t, d?.id); need(L.length < 40, 'There are enough points. Remove one first.'); const [X, Y] = d ? toWorld(inv(d.q), x, y) : [x, y];
    need(!typed || !L.some(p => distance(p.lat, p.lng, ll.lat, ll.lng) < 1 || Math.hypot(p.x - X, p.y - Y) < 1e-6), 'There is a point here already. Remove it first.', 409);
    const [r] = await t('INSERT INTO place_points(x,y,lat,lng,accuracy_m,near,added_by,drawing_id,was) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id', [X, Y, ll.lat, ll.lng, acc, near, user.id, d?.id ?? null, d ? offOf(d, { x: X, y: Y, ...ll }) : null]); await log(t, user, 'Map point added', [d && `${d.island}, ${d.name}`, near].filter(Boolean).join(': ') || null); if (!d) return { ...r, ...ll };
    return { ...r, ...ll, w: d.id, ...await again(t, d, user, L.length + 1) };
  }).then(async r => { if (!('moved' in r)) return r; changed(); const { w, ...o } = r, far = await host.fit?.run(w); return { ...o, moved: Math.max(o.moved, Math.round(far ?? 0)) }; }));
  on('PUT', 'points/(\\d+)', for9(['map', 'position'], async c => { const [p] = await q('SELECT coalesce(d.location_id,1) i FROM place_points p LEFT JOIN drawings d ON d.id=p.drawing_id WHERE p.id=$1', [c.m[1]]); return p ? [p.i] : []; }), ({ user, m }) => tx(async t => { const [r] = await t('DELETE FROM place_points WHERE id=$1 RETURNING near,drawing_id d', [m[1]]); need(r, 'This point was already removed.', 404); await log(t, user, 'Map point removed', r.near); return r.d ? again(t, await one(t, r.d), user, (await pointsOf(t, r.d)).length + 1) : {}; }).then(r => { if ('moved' in r) changed(); return r; }));
}
