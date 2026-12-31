// The drawing of Gan comes with the app, in a file that is not in the public repository. It is put on the map once.
// Until 2.9.0 Gan had three drawings, one for each ward. Since 2.10.0 it is one. On an installed map the new one takes their place:
// every house keeps its id, and with it its meters, photos, businesses, details and lists. What the app cannot be sure of goes on a list for a person to look at.
import { at as for9 } from './rights.js';
import { toCheck } from './names.js';
import fs from 'node:fs';
import path from 'node:path';
import { norm, far } from './houses.js';
import { partsAgain } from './lands.js';
import { addDrawing, moveDrawing, nudge, placeNow, placeOf } from './islands.js';
import { keepOld } from './isle-file.js';
import { onEdge, within } from './public/cut.js';
import { okPlace, mul, inv, sizeOf, turnOf, toWorld, metresPerUnit } from './public/geo.js';
const CURRENT = '(SELECT id FROM map_versions WHERE is_current)', json = JSON.stringify, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, r6 = v => +v.toPrecision(10), GAN = 4;
const mid = P => [0, 1].map(k => P.reduce((s, p) => s + p[k], 0) / P.length), boxOf = P => P.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e12, 1e12, -1e12, -1e12]);

export async function seedGan({ q, tx, log, tell, holds }) {
  const f = path.join(import.meta.dirname, 'gan.json'); if (!fs.existsSync(f) || !okPlace(await placeNow(q)) || Number((await q("SELECT value FROM settings WHERE key='gan'"))[0]?.value) >= 3) return false;
  const G = JSON.parse(fs.readFileSync(f, 'utf8')); if (G.v !== 3) return false;
  return tx(async t => {
    await t('SELECT pg_advisory_xact_lock(1902)'); const [was] = await t("SELECT value FROM settings WHERE key='gan'"); if (Number(was?.value) >= 3) return false; await t("INSERT INTO settings VALUES('gan','3') ON CONFLICT(key) DO UPDATE SET value='3'"); if (G.clean) await t("INSERT INTO settings VALUES('gan_clean','{\"v\":1}') ON CONFLICT(key) DO UPDATE SET value=excluded.value"); if (G.verge) await t("INSERT INTO settings VALUES('gan_verge',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [json({ v: 1, at: new Date().toISOString() })]); // it is the clean drawing already
    await t('LOCK TABLE map_versions IN EXCLUSIVE MODE'); const D = await t('SELECT * FROM drawings WHERE location_id=$1 ORDER BY id FOR UPDATE', [GAN]), W = G.wards.map(w => D.find(d => d.file_name === w.file) ?? D.find(d => d.name === w.name) ?? null);
    // Someone took the drawings of the app away and put an own one there: that one stays.
    if (D.length && !W.some(Boolean)) return false;
    if (!D.length) { const id = await addDrawing(t, { island: GAN, name: G.name, file: G.file, r: G.r, rough: G.place, details: G.details }); await roads(t, G, id, mul(inv(await placeNow(t)), G.place), []); await toCheck(t, GAN, G.converted); await log(t, null, 'Drawing added', G.name); return true; }
    const n = await swap(t, G, W, tell, holds); await log(t, null, 'New map of Gan', `${n.kept} houses stay, ${n.fresh} new plots, ${n.check} to look at`); return true;
  });
}
// Names of the roads. own: rows that a person wrote on Gan. Their names stay, and the same name does not come twice.
async function roads(t, G, id, Q, own) {
  const has = new Set(own.flatMap(r => [norm(r.name_en), norm(r.name_dv)]).filter(Boolean)), turn = turnOf(Q) * 180 / Math.PI;
  for (const r of G.roads) if (!has.has(norm(r.en)) && !has.has(norm(r.dv))) await t('INSERT INTO roads(name_en,name_dv,spots,location_id,drawing_id) VALUES($1,$2,$3,$4,$5)', [r.en, r.dv, json(r.s.map(([x, y, a]) => [...toWorld(Q, x, y).map(r2), r2(a + turn)])), GAN, id]);
}

// Where a spot of the old map is on the new one: as the plots around it went. C: [[x, y, X, Y]] the middles of plots that are on both.
export function follow(C) {
  const S = 400, m = new Map(), key = (x, y) => Math.floor(x / S) * 65536 + Math.floor(y / S); for (const c of C) { const k = key(c[0], c[1]); m.has(k) ? m.get(k).push(c) : m.set(k, [c]); }
  return (x, y) => {
    let L = []; for (let r = 1; r < 9 && L.length < 6; r++) { L = []; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) L.push(...m.get(key(x + i * S, y + j * S)) ?? []); } if (L.length < 6) L = C;
    L = L.map(c => [Math.hypot(c[0] - x, c[1] - y), c]).sort((a, b) => a[0] - b[0]).slice(0, 10); let w = 0, a = 0, b = 0, A = 0, B = 0; for (const [d, c] of L) { const v = 1 / (d * d + 400); w += v; a += v * c[0]; b += v * c[1]; A += v * c[2]; B += v * c[3]; } a /= w; b /= w; A /= w; B /= w;
    let c0 = 0, s0 = 0, d0 = 0; for (const [d, c] of L) { const v = 1 / (d * d + 400), p = c[0] - a, q = c[1] - b, P = c[2] - A, Q = c[3] - B; c0 += v * (p * P + q * Q); s0 += v * (p * Q - q * P); d0 += v * (p * p + q * q); }
    let k = d0 > 1e-6 ? c0 / d0 : 1, s = d0 > 1e-6 ? s0 / d0 : 0; if (Math.abs(Math.hypot(k, s) - 1) > .2 || Math.abs(s) > .35) { k = 1; s = 0; } return [A + k * (x - a) - s * (y - b), B + s * (x - a) + k * (y - b)];
  };
}
// The number of the first plot of an old drawing: the app gave its plots one number after the other. A few plots tell which number that was.
function firstNo(w, d, A) {
  const I = inv(d.q), M = A.filter(a => a.p).map(a => [Number(a.id.slice(1)), ...toWorld(I, ...mid(a.p))]), V = new Map(); for (const [i, x, y] of w.probe) for (const m of M) if (Math.hypot(m[1] - x, m[2] - y) < 1.5) V.set(m[0] - i, (V.get(m[0] - i) ?? 0) + 1);
  const b = [...V].sort((a, b) => b[1] - a[1])[0]; return b?.[1] > 2 ? b[0] : Math.min(...A.map(a => Number(a.id.slice(1))));
}

async function swap(t, G, W, tell, holds) {
  const P = await placeNow(t), Q = mul(inv(P), G.place), I = inv(Q), old = W.filter(Boolean), was = old.map(d => d.id), N = G.r.plots, B = N.map(o => o.points.map(p => toWorld(Q, ...p).map(r3)));
  // a.full: a person did something with this house.
  const A = await t(`SELECT a.*,s.points p,s.fill f,(NOT a.unverified OR a.is_place OR a.place_id IS NOT NULL OR a.mark IS NOT NULL OR a.door_x IS NOT NULL OR a.category_id IS NOT NULL OR a.also<>'{}' OR EXISTS(SELECT 1 FROM address_details WHERE address_id=a.id AND value<>'') OR EXISTS(SELECT 1 FROM businesses WHERE address_id=a.id) OR EXISTS(SELECT 1 FROM house_photos WHERE address_id=a.id) OR EXISTS(SELECT 1 FROM shops WHERE address_id=a.id) OR EXISTS(SELECT 1 FROM corrections WHERE (address_id=a.id OR target_id=a.id) AND status='waiting') OR EXISTS(SELECT 1 FROM house_names WHERE address_id=a.id) OR ${holds('a')}) AS "full"
    FROM addresses a LEFT JOIN plot_shapes s ON s.address_id=a.id AND s.map_version_id=${CURRENT} WHERE a.drawing_id=ANY($1) ORDER BY a.id`, [was]), byId = new Map(A.map(a => [a.id, a])), no = new Map();
  W.forEach((d, w) => { if (!d) return; const L = A.filter(a => a.drawing_id === d.id), b = L.length ? firstNo(G.wards[w], d, L) : 0; for (const a of L) { const i = Number(a.id.slice(1)) - b; if (i >= 0 && i < G.wards[w].n) no.set(w * 1e5 + i, a); } });
  const splits = await t('SELECT s.* FROM block_splits s JOIN addresses a ON a.id=s.address_id WHERE s.joined_at IS NULL AND a.drawing_id=ANY($1) ORDER BY s.id', [was]), partOf = new Map(splits.flatMap(s => s.parts.map(p => [p.id, s])));

  /* ---------- which house is which plot ---------- */
  const ids = [], taken = new Map(), check = [], X = [], same = (a, n) => !!(a.name_en && n.en && norm(a.name_en) === norm(n.en) || a.name_dv && n.dv && norm(a.name_dv) === norm(n.dv)), give = (n, a, x) => { ids[n] = a.id; taken.set(a.id, { n, ...x }); };
  for (const [n, w, o, kind, overlap, sure] of G.pairs) { const a = no.get(w * 1e5 + o); if (a?.p) X.push({ n, a, kind, sure: !!sure, s: (sure ? 4 : 0) + (a.full ? 2 : 0) + (same(a, N[n]) ? 3 : 0) + overlap }); }
  const first = new Map(); for (const x of X) if (!first.has(x.a.id)) first.set(x.a.id, x.n); X.sort((x, y) => y.s - x.s); for (const x of X) if (!ids[x.n] && !taken.has(x.a.id)) give(x.n, x.a, x);
  const go = follow([...taken].filter(([, x]) => x.kind === 'same' || x.kind === 'close').map(([id, x]) => [...mid(byId.get(id).p), ...mid(B[x.n])])), boxes = B.map(boxOf), plotAt = ([x, y]) => boxes.findIndex((b, i) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && within(B[i], x, y));
  // A block that was divided here: its parts come back on the new plot. When the new drawing divides it too, every part goes to the plot where it lies.
  const kept = [], gone = []; for (const s of splits) { const x = taken.get(s.address_id); if (x && ['same', 'close', 'name'].includes(x.kind)) { kept.push(s); s.parts.slice(1).forEach(p => taken.set(p.id, { n: x.n, part: true, kind: 'same', sure: x.sure })); } else gone.push(s); }
  // Plots the pairs do not know, such as one that was drawn later.
  const known = new Set(X.map(x => x.a.id)); for (const a of A) if (a.p && !taken.has(a.id) && !known.has(a.id)) { const n = plotAt(go(...mid(a.p))); if (n >= 0 && !ids[n]) give(n, a, { kind: 'near', sure: false }); }

  /* ---------- the new drawing ---------- */
  await t(`DELETE FROM plot_shapes s USING addresses a WHERE a.id=s.address_id AND a.drawing_id=ANY($1) AND s.map_version_id=${CURRENT}`, [was]);
  const id = await addDrawing(t, { island: GAN, name: G.name, file: G.file, r: G.r, rough: G.place, details: G.details, ids });
  if (kept.length) { const S = kept.map(s => ({ id: s.address_id, points: B[taken.get(s.address_id).n], fill: '#ffffff' })), again = partsAgain(S, kept); await again.save(t, null); for (const s of S) await t(`UPDATE plot_shapes SET points=$2 WHERE address_id=$1 AND map_version_id=${CURRENT}`, [s.id, json(s.points)]); for (const s of again.add) await t(`INSERT INTO plot_shapes(map_version_id,address_id,points,fill) VALUES(${CURRENT},$1,$2,'#ffffff')`, [s.id, json(s.points)]); }
  if (gone.length) await t('UPDATE block_splits SET joined_at=now() WHERE id=ANY($1)', [gone.map(s => s.id)]);
  // The three old drawings together, as an older drawing of the new one, so that they can be looked at and put back.
  const lines = [], texts = []; for (const d of old) { const M = mul(I, d.q), k = sizeOf(M), turn = turnOf(M), m = [M.a, M.b, -M.b, M.a, M.tx, M.ty].map(r6); for (const l of d.data.lines) { const n = l.m; lines.push({ ...l, m: n ? [M.a * n[0] - M.b * n[1], M.b * n[0] + M.a * n[1], M.a * n[2] - M.b * n[3], M.b * n[2] + M.a * n[3], ...toWorld(M, n[4], n[5])].map(r6) : m, ...(l.w && { w: r3(l.w * k) }) }); } for (const x of d.data.texts) { const [a, b] = toWorld(M, x.x, x.y); texts.push({ ...x, x: r2(a), y: r2(b), a: r3(x.a + turn), s: r2(x.s * k) }); } }
  await t('INSERT INTO drawing_versions(drawing_id,file_name,data,shapes,splits) VALUES($1,$2,$3,$4,$5)', [id, 'The three older drawings', json({ lines, texts }), json(A.filter(a => a.p).map(a => ({ id: a.id, p: a.p.map(p => toWorld(I, ...p).map(r3)), f: a.f }))), json(kept.map(s => s.id))]);

  /* ---------- names, and what has no plot now ---------- */
  const named = a => a.name_en || a.name_dv, why = (a, w, n = null, more) => check.push({ id: a.id, was: named(a) || `Plot ${Number(a.id.slice(1))}`, why: w, ...(n !== null && ids[n] && { at: ids[n] }), ...more }), other = (a, n) => { const e = norm(a.name_en), f = norm(n.en), d = norm(a.name_dv), v = norm(n.dv); return e && f ? far(e, f) > 2 : d && v ? far(d, v) > 2 : false; }, also = new Map(), add = (to, name) => { if (name) also.set(to, [...also.get(to) ?? [], name]); };
  for (const [aid, x] of taken) {
    if (x.part) continue; const a = byId.get(aid), n = N[x.n], differ = other(a, n), cut = partOf.has(aid) && kept.includes(partOf.get(aid));
    // A name that a person wrote stays. Otherwise the new drawing knows best, and the old name can still be found.
    if (!cut && a.unverified && (n.en || n.dv)) { await t('UPDATE addresses SET name_en=$2,name_dv=$3,is_address=true WHERE id=$1', [aid, n.en ?? (differ ? null : a.name_en), n.dv ?? (differ ? null : a.name_dv)]); if (differ) add(aid, named(a)); }
    else if (!cut && !differ && (n.en || n.dv)) await t('UPDATE addresses SET name_en=coalesce(name_en,$2),name_dv=coalesce(name_dv,$3) WHERE id=$1', [aid, n.en, n.dv]);
    if (a.full && !cut && differ) why(a, 'name', x.n, { now: n.en || n.dv }); else if (a.full && !x.sure && x.kind !== 'joined') why(a, x.kind === 'split' ? 'split' : 'shape', x.n); else if (a.full && x.kind === 'joined') why(a, 'joined', x.n);
  }
  let loose = 0; for (const a of A) if (a.p && !taken.has(a.id)) {
    const n = first.get(a.id) ?? null, to = n === null ? null : ids[n]; if (!a.full && !named(a)) continue;
    // Only the old drawing knew this name, and its plot is part of another one now: the name stays findable there.
    if (!a.full && to) { if (norm(named(a)) !== norm(N[n].en) && norm(named(a)) !== norm(N[n].dv)) add(to, named(a)); await t('UPDATE addresses SET name_en=NULL,name_dv=NULL WHERE id=$1', [a.id]); continue; }
    if (!named(a) && !a.place_id) await t("UPDATE addresses SET name_en=$2 WHERE id=$1", [a.id, `Old plot ${Number(a.id.slice(1))}`]); loose++; why(a, 'none', n);
  }
  for (const [aid, L] of also) await t('UPDATE addresses SET also=(SELECT array_agg(DISTINCT x) FROM unnest(also||$2::text[]) x) WHERE id=$1', [aid, L]);

  /* ---------- everything that stands on it ---------- */
  // Inside its own plot a spot stays inside.
  const spot = (aid, x, y) => { const a = byId.get(aid), k = taken.get(aid), p = go(x, y); if (!a?.p || !k || k.part || !within(a.p, x, y) && onEdge(a.p, x, y).d > 12) return p.map(r3); const R = B[k.n]; if (within(R, ...p) || onEdge(R, ...p).d < 12) return p.map(r3); const o = boxOf(a.p), b = boxOf(R); return [b[0] + (x - o[0]) / (o[2] - o[0] || 1) * (b[2] - b[0]), b[1] + (y - o[1]) / (o[3] - o[1] || 1) * (b[3] - b[1])].map(r3); };
  for (const [T, c, i] of [['addresses', 'door_', 'o.id'], ['businesses', '', 'o.address_id'], ['corrections', '', 'o.address_id']]) for (const o of await t(`SELECT o.id,${i} h,o.${c}x x,o.${c}y y FROM ${T} o JOIN addresses a ON a.id=${i} WHERE a.drawing_id=ANY($1) AND o.${c}x IS NOT NULL`, [was])) await t(`UPDATE ${T} SET ${c}x=$2,${c}y=$3 WHERE id=$1`, [o.id, ...spot(o.h, Number(o.x), Number(o.y))]);
  const own = await t('SELECT * FROM roads WHERE drawing_id=ANY($1)', [was]); for (const r of own) await t('UPDATE roads SET spots=$2,drawing_id=$3 WHERE id=$1', [r.id, json(r.spots.map(([x, y, a]) => { const p = go(x, y), e = go(x + 20, y); return [...p.map(r2), r2(a + Math.atan2(e[1] - p[1], e[0] - p[0]) * 180 / Math.PI)]; })), id]); await roads(t, G, id, Q, own);
  for (const c of await t('SELECT id,x,y FROM closed_roads WHERE drawing_id=ANY($1)', [was])) await t('UPDATE closed_roads SET x=$2,y=$3,drawing_id=$4 WHERE id=$1', [c.id, ...go(c.x, c.y).map(r3), id]);
  for (const d of old) for (const p of await t('SELECT id,x,y FROM place_points WHERE drawing_id=$1', [d.id])) await t('UPDATE place_points SET x=$2,y=$3,drawing_id=$4 WHERE id=$1', [p.id, ...toWorld(I, ...go(...toWorld(d.q, p.x, p.y))), id]);
  await t('UPDATE addresses SET drawing_id=$2 WHERE drawing_id=ANY($1)', [was, id]);
  const Z = A.filter(a => a.p).map(a => boxOf(a.p)), r = 60, [x0, y0, x1, y1] = boxOf(Z.flatMap(b => [[b[0], b[1]], [b[2], b[3]]])); await tell(t, 'map.moved', { island: GAN, drawing: id, houses: [...taken.keys()], on: (x, y) => x >= x0 - r && x <= x1 + r && y >= y0 - r && y <= y1 + r, move: (x, y) => go(x, y).map(r3), turn: 0, size: 1, user: null });
  await t('DELETE FROM drawings WHERE id=ANY($1)', [was]); await t("INSERT INTO settings VALUES('gan_was',$1),('gan_check',$2) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [json(was), json(check)]);
  await toCheck(t, GAN, G.converted);
  // Points that were measured on the old drawings go on counting.
  const L = await t('SELECT x,y,lat,lng FROM place_points WHERE drawing_id=$1 ORDER BY id', [id]); if (L.length) { const [d] = await t('SELECT * FROM drawings WHERE id=$1', [id]); await moveDrawing(t, tell, d, placeOf(d, L), null); }
  return { kept: [...taken.values()].filter(x => !x.part).length, fresh: N.length - ids.filter(Boolean).length, check: check.length, loose };
}

// 2.12.0: the same drawing without its leftover lines, with round corners and white roads. Every plot is found by how it looked before, so every house stays.
// What a person or a drive changed stays: a plot with another shape is left alone, a block that moved gets the clean shape where it is now, and the parts of a divided block are cut from the clean one.
export async function cleanGan({ q, tx, log }) {
  const has = async t => (await t("SELECT value FROM settings WHERE key='gan_clean'"))[0]?.value?.v >= 1, f = path.join(import.meta.dirname, 'gan.json'); if (await has(q) || !fs.existsSync(f) || !(Number((await q("SELECT value FROM settings WHERE key='gan'"))[0]?.value) >= 3)) return false;
  const G = JSON.parse(fs.readFileSync(f, 'utf8')); if (!G.clean) return false;
  return tx(async t => {
    await t('SELECT pg_advisory_xact_lock(1902)'); if (await has(t)) return false; const end = async o => { await t("INSERT INTO settings VALUES('gan_clean',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [json({ v: 1, ...o })]); return !!o.at; };
    await t('LOCK TABLE map_versions IN EXCLUSIVE MODE'); const [d, ...more] = await t('SELECT * FROM drawings WHERE location_id=$1 ORDER BY id FOR UPDATE', [GAN]);
    // Somebody has an own drawing there, or changed this one with a file: it stays as it is.
    if (!d || more.length || d.file_name !== G.file) return end({ skipped: 'own drawing' });
    const I = inv(d.q), S = (await t(`SELECT s.address_id id,s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE a.drawing_id=$1 AND s.map_version_id=${CURRENT}`, [d.id])).map(s => ({ id: s.id, p: s.p.map(p => toWorld(I, ...p)) }));
    const splits = (await t('SELECT s.* FROM block_splits s JOIN addresses a ON a.id=s.address_id WHERE s.joined_at IS NULL AND a.drawing_id=$1 ORDER BY s.id', [d.id])), part = new Set(splits.flatMap(s => s.parts.map(p => p.id))), twice = new Set(splits.filter(s => splits.some(o => o !== s && o.parts.some(p => s.parts.some(r => r.id === p.id)))).map(s => s.id));
    // Which plot of the drawing this shape is, and how far it moved since then: up to 6 m.
    const u = metresPerUnit(d.place, d.width / 2, d.height / 2), taken = new Set(), find = P => { const b = boxOf(P), c = mid(P); let m = null; G.old.forEach(([n, ...o], i) => { if (n !== P.length || taken.has(i)) return; const k = [b[0] - o[0], b[1] - o[1]]; if (Math.abs(b[2] - o[2] - k[0]) > .1 || Math.abs(b[3] - o[3] - k[1]) > .1 || Math.abs(c[0] - o[4] - k[0]) > .03 || Math.abs(c[1] - o[5] - k[1]) > .03) return; const far = Math.hypot(...k); if (far * u < 6 && (!m || far < m.far)) m = { i, k, far }; }); if (m) taken.add(m.i); return m; };
    const L = S.filter(s => !part.has(s.id)).map(s => ({ id: s.id, p: s.p })), W = splits.filter(s => !twice.has(s.id)).map(s => ({ id: s.address_id, p: s.whole.map(p => toWorld(I, ...p)), split: s })), alone = [], moved = new Map(); let n = 0;
    const set = [], put = []; for (const s of [...L, ...W]) { const m = find(s.p); if (!m) { alone.push(...s.split ? s.split.parts.map(p => ({ p: p.points.map(q => toWorld(I, ...q)) })) : [s]); continue; } n++; const far = m.far * u > .05; (s.split ? put : set).push({ ...s, i: m.i }); if (far) { const k = m.k.map(r2).join(' '); moved.set(k, [...moved.get(k) ?? [], { ...s, k: m.k }]); } }
    for (const s of S.filter(s => splits.some(x => twice.has(x.id) && x.parts.some(p => p.id === s.id)))) alone.push(s);
    // A drawing that was stretched after a question does not fit any more.
    if (n < S.length * .6) { await log(t, null, 'Clean map of Gan left out', 'This drawing was adjusted'); return end({ skipped: 'adjusted' }); }
    await keepOld(t, d, null); const on = i => G.r.plots[i].points.map(p => toWorld(d.q, ...p).map(r3));
    await t(`UPDATE plot_shapes s SET points=x.p::jsonb FROM unnest($1::text[],$2::text[]) AS x(id,p) WHERE s.address_id=x.id AND s.map_version_id=${CURRENT}`, [set.map(s => s.id), set.map(s => json(on(s.i)))]);
    if (put.length) { const A = put.map(s => ({ id: s.id, points: on(s.i), fill: '#ffffff' })), again = partsAgain(A, put.map(s => s.split)); await again.save(t, null); for (const s of [...A, ...again.add]) await t(`UPDATE plot_shapes SET points=$2 WHERE address_id=$1 AND map_version_id=${CURRENT}`, [s.id, json(s.points)]); }
    // The lines of the new drawing, and a line around every plot that has a shape of its own.
    const ink = G.r.background.lines.at(-1), own = alone.map(s => ({ ...ink, d: s.p.map((p, i) => `${i ? 'L' : 'M'} ${r3(p[0])} ${r3(p[1])}`).join(' ') + ' Z' }));
    const { shore, white, ground } = G.r; await t('UPDATE drawings SET data=$2 WHERE id=$1', [d.id, json({ ...d.data, lines: [...G.r.background.lines, ...own], shore, white, ground })]);
    // Blocks that had moved: they go to the same spot again, now with their clean lines.
    for (const M of moved.values()) await nudge(t, null, { w: d.id, ids: M.flatMap(s => s.split ? s.split.parts.map(p => p.id) : [s.id]), d: M[0].k, own: true, unit: metresPerUnit(await placeNow(t)), user: null, drawn: true });
    await log(t, null, 'Clean map of Gan', `${n} plots, ${alone.length} left as they were`); return end({ at: new Date().toISOString(), left: alone.length });
  });
}

// 2.16.0: the green strips on both sides of the main road, as in the owner's own drawing. Only lines come to the drawing, no plot changes.
export async function vergeGan({ q, tx, log }) {
  const has = async t => !!(await t("SELECT 1 FROM settings WHERE key='gan_verge'"))[0], f = path.join(import.meta.dirname, 'gan.json'); if (await has(q) || !fs.existsSync(f) || !(Number((await q("SELECT value FROM settings WHERE key='gan'"))[0]?.value) >= 3)) return false;
  const G = JSON.parse(fs.readFileSync(f, 'utf8')); if (!G.verge) return false; const all = G.r.background.lines, [from, n] = G.verge, V = all.slice(from, from + n), edge = all.slice(0, from);
  return tx(async t => {
    await t('SELECT pg_advisory_xact_lock(1902)'); if (await has(t)) return false; const end = async o => { await t("INSERT INTO settings VALUES('gan_verge',$1)", [json({ v: 1, ...o })]); return !!o.at; };
    const [d, ...more] = await t('SELECT * FROM drawings WHERE location_id=$1 ORDER BY id FOR UPDATE', [GAN]); if (!d || more.length || d.file_name !== G.file) return end({ skipped: 'own drawing' });
    const L = d.data.lines, D = new Set(L.map(l => l.d)); if (V.some(l => D.has(l.d))) return end({ at: new Date().toISOString() });
    // The green along the shore is the same as in the file: then the strips fit too. Otherwise somebody stretched or changed the drawing.
    if (edge.filter(l => D.has(l.d)).length < edge.length / 2) { await log(t, null, 'Green strips of Gan left out', 'This drawing was adjusted'); return end({ skipped: 'adjusted' }); }
    await keepOld(t, d, null); const at = L.findLastIndex(l => l.e === 2) + 1; await t('UPDATE drawings SET data=$2 WHERE id=$1', [d.id, json({ ...d.data, lines: [...L.slice(0, at), ...V, ...L.slice(at)] })]); await log(t, null, 'Green strips on the main road of Gan', null); return end({ at: new Date().toISOString() });
  });
}

// The list of what a person should look at after the change. "Fine" takes a line away, nothing on the map changes by it.
export function ganRoutes({ on, need, q, tx, log, setting }) {
  on('GET', 'gan/check', for9('map', () => [4]), async () => {
    const L = await setting('gan_check') ?? [], N = new Map((await q(`SELECT a.id,coalesce(b.name_en,b.name_dv,a.name_en,a.name_dv,a.plot_number) n,EXISTS(SELECT 1 FROM plot_shapes s WHERE s.map_version_id=${CURRENT} AND s.address_id=a.id) here FROM addresses a LEFT JOIN addresses b ON b.id=a.place_id WHERE a.id=ANY($1)`, [L.flatMap(c => [c.id, c.at].filter(Boolean))])).map(a => [a.id, a]));
    return L.filter(c => N.has(c.id)).map(c => ({ ...c, name: N.get(c.id).n, here: N.get(c.id).here, ...(c.at && { by: N.get(c.at)?.n ?? null }) }));
  });
  on('POST', 'gan/check', for9('map', () => [4]), ({ user, body }) => tx(async t => { const [s] = await t("SELECT value FROM settings WHERE key='gan_check' FOR UPDATE"), L = s?.value ?? [], c = L.find(x => x.id === body.id); need(c, 'This was already done.', 404); await t("UPDATE settings SET value=$1 WHERE key='gan_check'", [json(L.filter(x => x !== c))]); await log(t, user, 'Plot of Gan looked at', c.was); return {}; }));
}
