// "Collect map data": roads drawn by driving where no map is, and what a drive tells about the map that is there.
// Everyone sees the roads. The drives themselves are only for people who may change the map.
import { fromLl, okPlace, distance } from './public/geo.js';
import { within } from './public/cut.js';
import { betterRoad, thin, closest, even, SURE } from './public/measure.js';
import { placeNow, isleSql } from './islands.js';
import { OPEN } from './public/openmap.js';
import { rulesOf } from './steps.js';
const r6 = v => Math.round(v * 1e6) / 1e6, r1 = v => Math.round(v * 10) / 10, good = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 85 && Math.abs(p[1]) <= 180;
const long = P => P.reduce((s, p, i) => i ? s + distance(P[i - 1][0], P[i - 1][1], p[0], p[1]) : 0, 0);

// Does a spot lie on an island with houses that is not public yet? null when there is no such island.
const hiddenOn = async (q, all) => { const H = (await q(`SELECT coast FROM locations l WHERE NOT ${isleSql(all, 'l.id')} AND coast IS NOT NULL AND EXISTS(SELECT 1 FROM drawings WHERE location_id=l.id)`)).map(l => l.coast); return p => H.some(c => within(c, p[0], p[1])); };
// The roads in the numbers of the map. all: for people with an account. Others do not get the parts on an island with houses that is not public yet.
// map: for people who may change the map. Only they learn which pieces are checked.
export async function drivenOn(q, all, map) {
  const P = await placeNow(q); if (!okPlace(P)) return []; const D = await q('SELECT id,points p,width w,seen,drives n,spots k,hand FROM driven_roads ORDER BY id'); if (!D.length) return [];
  const hid = all === true ? () => false : await hiddenOn(q, all), O = [];
  for (const d of D) { let part = []; const K = (d.k ?? []).filter(k => (k[2] || map && k[3] >= SURE && k[4] >= SURE) && !hid(k)).map(k => [...fromLl(P, k[0], k[1]).map(r1), k[2], ...map && k[3] >= SURE && k[4] >= SURE ? [1] : []]), end = () => { if (part.length > 1) O.push({ id: d.id, p: part, w: d.w, ...d.n > 1 && { n: d.n }, ...!d.seen && { h: 1 }, ...d.hand && { hand: 1 }, ...K.length && { k: K } }); part = []; }; for (const p of d.p) if (hid(p)) end(); else part.push(fromLl(P, ...p).map(r1)); end(); } return O;
}
// Widths that a person set for pieces of the open map.
export async function widthsOn(q, all) { const P = await placeNow(q); if (!okPlace(P)) return []; const hid = all === true ? () => false : await hiddenOn(q, all); return (await q('SELECT id,points p,width w FROM road_widths ORDER BY id DESC')).filter(r => !r.p.some(hid)).map(r => ({ id: r.id, w: r.w, p: r.p.map(p => fromLl(P, ...p).map(v => Math.round(v * 100) / 100)) })); }

// The roads near this drive get their shape again, from their first shape and all drives over them. So it does not matter in which order drives come or go.
const boxLl = (P, by = 0) => P.reduce((b, p) => [Math.min(b[0], p[0] - by), Math.min(b[1], p[1] - by), Math.max(b[2], p[0] + by), Math.max(b[3], p[1] + by)], [99, 199, -99, -199]), meet = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
// The main road from Fonadhoo to Gan with its causeways has two lanes, one for each way (he said so). It is drawn from the widest roads of the open map.
const MAIN = [...OPEN.streets.filter(s => s.w > 12), ...OPEN.ways].map(s => { const L = []; let x = 0, y = 0; for (let i = 0; i < s.p.length; i += 2) { x += s.p[i]; y += s.p[i + 1]; L.push([OPEN.from[0] + y / 1e6, OPEN.from[1] + x / 1e6]); } return { L, b: boxLl(L, 4e-4) }; }), LANE = 3;
// A road that takes another shape is one line in the list of its island. Small steps on the same day are one line, below half a metre there is none yet.
const kx9 = a => 111320 * Math.cos(a * Math.PI / 180), apart9 = (A, B) => { const k = kx9(A[0][0]), m = p => [(p[1] - A[0][1]) * k, (p[0] - A[0][0]) * 110580], L = A.map(m); return Math.max(...even(B.map(m), 10).map(p => closest(L, ...p)?.d ?? 0)); }, broad = K => { const W = (K ?? []).map(k => k[2]).filter(Boolean).sort((a, b) => a - b); return W.length ? W[W.length >> 1] : 0; };
export const ROADS = {
  // The island of a road: inside its coast, otherwise the nearest coast.
  isles: async t => { const C = (await t('SELECT id,coast FROM locations WHERE coast IS NOT NULL ORDER BY position,id')).map(l => ({ id: l.id, c: l.coast, b: boxLl(l.coast) })), k = new Map(); return P => { const p = P[P.length >> 1], key = p.join(); if (k.has(key)) return k.get(key); let b = { d: 1e12, id: 1 }; for (const l of C) { if (p[0] > l.b[0] && p[0] < l.b[2] && p[1] > l.b[1] && p[1] < l.b[3] && within(l.c, ...p)) { b = l; break; } for (const c of l.c) { const d = distance(...c, ...p); if (d < b.d) b = { d, id: l.id }; } } k.set(key, b.id); return b.id; }; },
  names: async t => { const P = await placeNow(t); if (!okPlace(P)) return () => null; const S = (await t('SELECT coalesce(name_en,name_dv) name,spots FROM roads')).flatMap(r => r.spots.map(([x, y]) => ({ x, y, name: r.name }))); return L => { const k = kx9(L[0][0]), m = p => [(p[1] - L[0][1]) * k, (p[0] - L[0][0]) * 110580], Q = L.map(p => fromLl(P, ...p)), u = distance(...L[0], ...L.at(-1)) / (Math.hypot(Q[0][0] - Q.at(-1)[0], Q[0][1] - Q.at(-1)[1]) || 1) || 1; let b = null; for (const s of S) { const d = (closest(Q, s.x, s.y)?.d ?? 1e9) * u; if (d < 12 && (!b || d < b.d)) b = { d, name: s.name }; } return b?.name ?? null; }; },
  // Gives a road its new shape and writes it down. user: who said yes, null: by itself.
  async set(t, r, w, user = null) {
    const mark = r.mark ?? r.points, m = apart9(mark, w.p), line = m >= .5 || user; await t('UPDATE driven_roads SET points=$2,first=$3,drives=$4,spots=$5,mark=$6,held=false,wish=NULL,wish_no=NULL WHERE id=$1', [r.id, JSON.stringify(w.p), w.first ? JSON.stringify(w.first) : null, Math.max(1, w.n), JSON.stringify(w.k), JSON.stringify(line ? w.p : mark)]); if (!line) return;
    const [c] = user ? [] : await t("SELECT id,before FROM road_changes WHERE road_id=$1 AND undone_at IS NULL AND id=(SELECT max(id) FROM road_changes WHERE road_id=$1) AND changed_by IS NULL AND (at+interval '5 hours')::date=(now()+interval '5 hours')::date", [r.id]); if (c) return void await t('UPDATE road_changes SET after=$2,metres=$3,drives=$4,at=now() WHERE id=$1', [c.id, JSON.stringify(w.p), apart9(c.before, w.p), w.n]);
    await t('INSERT INTO road_changes(road_id,location_id,name,metres,drives,before,after,changed_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [r.id, (await ROADS.isles(t))(w.p), (await ROADS.names(t))(w.p), m, w.n, JSON.stringify(mark), JSON.stringify(w.p), user?.id ?? null]);
  }
};
export async function better(t, track) {
  const near = boxLl(track, 3e-4), R = (await t('SELECT id,points,first,drives,spots,mark,held,wish FROM driven_roads r WHERE seen')).map(r => ({ ...r, base: r.first ?? r.points })).filter(r => meet(boxLl(r.base), near)); if (!R.length) return 0; const Z = await rulesOf(t), isle = await ROADS.isles(t);
  const T = (await t('SELECT track FROM drives ORDER BY id DESC LIMIT 200')).map(d => ({ p: d.track, b: boxLl(d.track) })), V = (await t('SELECT track FROM public_rides ORDER BY day DESC LIMIT 3000')).map(d => ({ p: d.track, b: boxLl(d.track) })); let n = 0;
  for (const r of R) {
    const b = boxLl(r.base, 5e-4), [a0, b0] = r.base[0], kx = 111320 * Math.cos(a0 * Math.PI / 180), m = p => [(p[1] - b0) * kx, (p[0] - a0) * 110580], parts = [];
    let own = 0; for (const [Z, most] of [[T, 60], [V, 100]]) { for (const d of Z) { if (parts.length >= most) break; if (!meet(d.b, b)) continue; const L = []; let on = false; for (const p of d.p) { const i = p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]; if (i) L.push(m(p)); else if (on) L.push([1e7, 1e7]); on = i; } if (L.length > 1) parts.push(L); } if (Z === T) own = parts.length; }
    const ll9 = ([x, y]) => [r6(a0 + y / 110580), r6(b0 + x / kx)], near9 = MAIN.filter(w => meet(w.b, b)).map(w => w.L.map(m)), lane = near9.length ? (q, a, z) => near9.some(L => { const c = closest(L, ...q); return c && c.d < 25 && Math.abs((z[0] - a[0]) * c.v - (z[1] - a[1]) * c.u) < .4 * Math.hypot(z[0] - a[0], z[1] - a[1]) * Math.hypot(c.u, c.v); }) ? LANE : 0 : null, f = betterRoad(r.base.map(m), parts, 25, own, lane), stay = f.used < 2 && !f.laned, K = JSON.stringify(f.spots.map(k => [...ll9(k), ...k.slice(2)])), P = stay ? r.base : thin(f.p, .6).map(ll9), same = JSON.stringify(P) === JSON.stringify(r.points); if (same && f.used === r.drives && r.spots && K === JSON.stringify(r.spots)) continue;
    const w = { p: P, first: stay ? null : r.base, n: f.used, k: JSON.parse(K) }, gate = Z.road(isle(r.base)); if (gate === 'free' && !r.held) { await ROADS.set(t, r, w); if (!same) n++; continue; }
    // Checked, put back, or "asks first": the road stays as it is, and what the drives say waits for a yes. Nothing is asked for less than a metre.
    const off9 = r1(apart9(r.points, P)), w0 = broad(r.spots), w1 = broad(w.k), dw = w0 && w1 && Math.abs(w1 - w0) >= 1 ? Math.round(w1 - w0) : 0; await t('UPDATE driven_roads SET wish=$2 WHERE id=$1', [r.id, gate !== 'no' && (off9 >= 1 || dw) ? JSON.stringify({ ...w, m: off9, dw }) : null]);
  } return n;
}

// Roads from before 2.9.0: what is known along them is worked out once.
export const spotsOnce = ({ q, tx }) => tx(async t => { await t('SELECT pg_advisory_xact_lock(1914)'); for (const r of await t('SELECT points FROM driven_roads WHERE seen AND spots IS NULL')) await better(t, r.points); });

export function driveRoutes({ on, need, q, tx, log, changed, learn, version }) {
  // The third number of a place is the second of the drive when someone was there.
  const times = T => T.map(p => Array.isArray(p) && Number.isInteger(p[2]) && p[2] >= 0 && p[2] < 1e6 ? p[2] : null);
  const list = (v, min, max, m) => { need(Array.isArray(v) && v.length >= min && v.length <= max && v.every(good), m); return v.map(p => p.map(r6)); }, wide = v => { const w = Number(v); need(w >= 2 && w <= 40, 'A road is 2 to 40 metres wide.'); return Math.round(w * 2) / 2; };
  const num = (v, max) => Number.isFinite(v) ? Math.max(-max, Math.min(max, r1(v))) : null, name = v => String(v ?? '').slice(0, 120);
  // Only the few numbers and spots that the page shows. Everything else is dropped.
  const found = f => ({ off: num(f?.off, 200), on: num(f?.on, 1e6), wide: num(f?.wide, 200), bare: (Array.isArray(f?.bare) ? f.bare : []).slice(0, 30).filter(good).map(p => p.map(r6)), through: (Array.isArray(f?.through) ? f.through : []).slice(0, 30).filter(t => good(t?.at)).map(t => ({ at: t.at.map(r6), name: name(t.name) })) });
  const SEE = 'SELECT d.id,d.points,d.width w,d.seen,d.drives,d.added_at at,u.username "by" FROM driven_roads d LEFT JOIN users u ON u.id=d.added_by ORDER BY d.id DESC';
  on('GET', 'drives', 'collect', async () => ({ roads: (await q(SEE)).map(({ points, ...r }) => ({ ...r, m: Math.round(long(points)) })), drives: await q('SELECT d.id,d.metres m,d.found,d.added_at at,u.username "by" FROM drives d LEFT JOIN users u ON u.id=d.added_by ORDER BY d.id DESC LIMIT 50'), ask: learn.open() }));
  // Everything that was collected, as one file (GeoJSON). For large changes of the map that someone works out on a computer. Without the names of the drivers.
  on('GET', 'drives/file', 'collect', async ({ user, res }) => {
    const ll = p => [p[1], p[0]], f = (kind, coordinates, o, type = 'LineString') => ({ type: 'Feature', properties: { kind, ...o }, geometry: coordinates && { type, coordinates } }), day = d => new Date(d).toISOString();
    const D = await q('SELECT id,track,metres,found,added_at at FROM drives ORDER BY id'), R = await q('SELECT id,points,first,width,hand,spots,seen,drives,drive_id,added_at at FROM driven_roads ORDER BY id'), Y = await q('SELECT id,points,width,added_at at FROM road_widths ORDER BY id'), Z = await q('SELECT day::text,track,metres FROM public_rides ORDER BY day,id'), V = await q('SELECT m.*,d.name dn FROM map_moves m LEFT JOIN drawings d ON d.id=m.drawing_id ORDER BY m.id'), W = await q('SELECT d.id,d.name,d.width::float w,d.height::float h,d.place,l.name island FROM drawings d JOIN locations l ON l.id=d.location_id ORDER BY d.id'), B = await q('SELECT id,corners,road,added_at at FROM drawn_blocks ORDER BY id');
    const out = JSON.stringify({ type: 'FeatureCollection', app: 'LaamuMaps', version, made: day(Date.now()), place: await placeNow(q), drawings: W, features: [
      ...D.map(d => f('drive', d.track.map(ll), { id: d.id, at: day(d.at), metres: d.metres, seconds: d.track.map(p => p[2] ?? null), found: d.found })),
      ...R.map(r => f('road', r.points.map(ll), { id: r.id, at: day(r.at), width: r.width, by_hand: r.hand, known: r.spots?.map(k => [k[1], k[0], ...k.slice(2)]), shown: r.seen, drives: r.drives, drive: r.drive_id, ...r.first && { first: r.first.map(ll) } })),
      ...Y.map(r => f('width', r.points.map(ll), { id: r.id, at: day(r.at), width: r.width })),
      ...Z.map(r => f('visitor', r.track.map(ll), { day: r.day, metres: r.metres })),
      ...B.map(b => f('block', [[...b.corners, b.corners[0]].map(ll)], { id: b.id, at: day(b.at), road: b.road }, 'Polygon')),
      ...V.map(v => f('move', null, { id: v.id, at: day(v.at), drawing: v.drawing_id, plots: v.houses, dx: v.dx, dy: v.dy, metres: v.metres, off: v.off, parts: v.shape ?? undefined, drives: v.drives, days: v.days, undone: !!v.undone_at }))] });
    await tx(t => log(t, user, 'Driving data downloaded', `${D.length} drives`)); res.writeHead(200, { 'Content-Type': 'application/geo+json', 'Content-Disposition': `attachment; filename="laamumaps-drives-${day(Date.now()).slice(0, 10)}.geojson"`, 'Cache-Control': 'no-store' }); res.end(out); return res;
  });
  on('POST', 'drives', 'collect', ({ user, body }) => {
    need(Array.isArray(body.track), 'Bad request.'); const S = times(body.track), T = list(body.track.map(p => Array.isArray(p) ? p.slice(0, 2) : p), 2, 12000, 'This drive is too long. Save it in parts.').map((p, i) => S[i] === null ? p : [...p, S[i]]), R = (Array.isArray(body.roads) ? body.roads : []).map(r => ({ p: list(r?.p, 2, 3000, 'This road is not complete. Drive again.'), w: wide(r?.w), seen: r?.seen !== false })); need(R.length <= 60, 'Bad request.');
    return tx(async t => {
      await t('SELECT pg_advisory_xact_lock(1914)'); need((await t('SELECT count(*)::int n FROM driven_roads'))[0].n + R.length <= 1500, 'There are too many drawn roads. Remove some first.');
      const [d] = await t('INSERT INTO drives(track,metres,found,added_by) VALUES($1,$2,$3,$4) RETURNING id', [JSON.stringify(T), Math.round(long(T)), JSON.stringify(found(body.found)), user.id]);
      for (const r of R) await t('INSERT INTO driven_roads(points,width,seen,drive_id,added_by) VALUES($1,$2,$3,$4,$5)', [JSON.stringify(r.p), r.w, r.seen, d.id, user.id]);
      const shaped = await better(t, T); await learn.pace(t);
      await log(t, user, R.some(r => r.seen) ? 'Road drawn by driving' : 'Map checked by driving', `${Math.round(R.length ? R.reduce((s, r) => s + long(r.p), 0) : long(T))} m`); return { ...d, shaped };
    }).then(async r => { changed(); const ask = await learn.after(T); return { ...r, ask, moved: learn.self() }; });
  });
  on('PUT', 'driven/(\\d{1,9})', 'collect', ({ user, m, body }) => tx(async t => {
    const [r] = body.remove === true ? await t('DELETE FROM driven_roads WHERE id=$1 RETURNING id', [m[1]]) : await t('UPDATE driven_roads SET width=$2,hand=true WHERE id=$1 RETURNING id', [m[1], wide(body.w)]); need(r, 'This road was already removed.', 404); await log(t, user, body.remove ? 'Drawn road removed' : 'Width of a drawn road changed', `Road ${r.id}`); return {};
  }).then(r => { changed(); return r; }));
  // The width of a piece of the open map, set by hand. It always wins. Without a number the piece goes back to what the drives say.
  on('PUT', 'widths', 'collect', ({ user, body }) => tx(async t => {
    const P = list(body.p, 2, 3000, 'Choose the road again.'), key = p => p.join(), S = new Set(P.map(key)), gone = (await t('SELECT id,points FROM road_widths')).filter(r => { const n = r.points.filter(p => S.has(key(p))).length; return n > 1 || r.points.length === n; }).map(r => r.id); if (gone.length) await t('DELETE FROM road_widths WHERE id=ANY($1)', [gone]);
    const w = body.w === null ? null : wide(body.w); if (w) { need((await t('SELECT count(*)::int n FROM road_widths'))[0].n < 2000, 'There are too many widths. Remove some first.'); await t('INSERT INTO road_widths(points,width,added_by) VALUES($1,$2,$3)', [JSON.stringify(P), w, user.id]); } await log(t, user, w ? 'Width of a road set' : 'Width of a road left to the drives', w ? `${w} m` : null); return {};
  }).then(r => { changed(); return r; }));
  // A drive with what it found. The roads that came from it stay.
  on('PUT', 'drives/(\\d{1,9})', 'collect', ({ user, m, body }) => tx(async t => { need(body.remove === true, 'Bad request.'); const [r] = await t('DELETE FROM drives WHERE id=$1 RETURNING id,track', [m[1]]); need(r, 'This drive was already removed.', 404); await better(t, r.track); await log(t, user, 'Drive removed', `Drive ${r.id}`); return {}; }).then(r => { changed(); return r; }));
}
