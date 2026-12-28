// "Collect map data": roads drawn by driving where no map is, and what a drive tells about the map that is there.
// Everyone sees the roads. The drives themselves are only for people who may change the map.
import { fromLl, okPlace, distance } from './public/geo.js';
import { within } from './public/cut.js';
import { betterRoad, thin } from './public/measure.js';
import { placeNow } from './islands.js';
const r6 = v => Math.round(v * 1e6) / 1e6, r1 = v => Math.round(v * 10) / 10, good = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 85 && Math.abs(p[1]) <= 180;
const long = P => P.reduce((s, p, i) => i ? s + distance(P[i - 1][0], P[i - 1][1], p[0], p[1]) : 0, 0);

// The roads in the numbers of the map. all: for people with an account. Others do not get the parts on an island with houses that is not public yet.
export async function drivenOn(q, all) {
  const P = await placeNow(q); if (!okPlace(P)) return []; const D = await q('SELECT id,points p,width w,seen,drives n FROM driven_roads ORDER BY id'); if (!D.length) return [];
  const H = all ? [] : (await q('SELECT coast FROM locations l WHERE NOT shown AND coast IS NOT NULL AND EXISTS(SELECT 1 FROM drawings WHERE location_id=l.id)')).map(l => l.coast), hid = p => H.some(c => within(c, ...p)), O = [];
  for (const d of D) { let part = []; const end = () => { if (part.length > 1) O.push({ id: d.id, p: part, w: d.w, ...d.n > 1 && { n: d.n }, ...!d.seen && { h: 1 } }); part = []; }; for (const p of d.p) if (hid(p)) end(); else part.push(fromLl(P, ...p).map(r1)); end(); } return O;
}

// The roads near this drive get their shape again, from their first shape and all drives over them. So it does not matter in which order drives come or go.
const boxLl = (P, by = 0) => P.reduce((b, p) => [Math.min(b[0], p[0] - by), Math.min(b[1], p[1] - by), Math.max(b[2], p[0] + by), Math.max(b[3], p[1] + by)], [99, 199, -99, -199]), meet = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
async function better(t, track) {
  const near = boxLl(track, 3e-4), R = (await t('SELECT id,points,first,drives FROM driven_roads WHERE seen')).map(r => ({ ...r, base: r.first ?? r.points })).filter(r => meet(boxLl(r.base), near)); if (!R.length) return 0;
  const T = (await t('SELECT track FROM drives ORDER BY id DESC LIMIT 200')).map(d => ({ p: d.track, b: boxLl(d.track) })); let n = 0;
  for (const r of R) {
    const b = boxLl(r.base, 5e-4), [a0, b0] = r.base[0], kx = 111320 * Math.cos(a0 * Math.PI / 180), m = p => [(p[1] - b0) * kx, (p[0] - a0) * 110580], parts = [];
    for (const d of T) { if (parts.length >= 60) break; if (!meet(d.b, b)) continue; const L = []; let on = false; for (const p of d.p) { const i = p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]; if (i) L.push(m(p)); else if (on) L.push([1e7, 1e7]); on = i; } if (L.length > 1) parts.push(L); }
    const f = betterRoad(r.base.map(m), parts), P = f.used < 2 ? r.base : thin(f.p, .6).map(([x, y]) => [r6(a0 + y / 110580), r6(b0 + x / kx)]), same = JSON.stringify(P) === JSON.stringify(r.points); if (same && f.used === r.drives) continue;
    await t('UPDATE driven_roads SET points=$2,first=$3,drives=$4 WHERE id=$1', [r.id, JSON.stringify(P), f.used < 2 ? null : JSON.stringify(r.base), Math.max(1, f.used)]); if (!same) n++;
  } return n;
}

export function driveRoutes({ on, need, q, tx, log, changed, learn, version }) {
  // The third number of a place is the second of the drive when someone was there.
  const times = T => T.map(p => Array.isArray(p) && Number.isInteger(p[2]) && p[2] >= 0 && p[2] < 1e6 ? p[2] : null);
  const list = (v, min, max, m) => { need(Array.isArray(v) && v.length >= min && v.length <= max && v.every(good), m); return v.map(p => p.map(r6)); }, wide = v => { const w = Number(v); need(w >= 2 && w <= 40, 'A road is 2 to 40 metres wide.'); return Math.round(w * 2) / 2; };
  const num = (v, max) => Number.isFinite(v) ? Math.max(-max, Math.min(max, r1(v))) : null, name = v => String(v ?? '').slice(0, 120);
  // Only the few numbers and spots that the page shows. Everything else is dropped.
  const found = f => ({ off: num(f?.off, 200), on: num(f?.on, 1e6), wide: num(f?.wide, 200), bare: (Array.isArray(f?.bare) ? f.bare : []).slice(0, 30).filter(good).map(p => p.map(r6)), through: (Array.isArray(f?.through) ? f.through : []).slice(0, 30).filter(t => good(t?.at)).map(t => ({ at: t.at.map(r6), name: name(t.name) })) });
  const SEE = 'SELECT d.id,d.points,d.width w,d.seen,d.drives,d.added_at at,u.username "by" FROM driven_roads d LEFT JOIN users u ON u.id=d.added_by ORDER BY d.id DESC';
  on('GET', 'drives', 'map', async () => ({ roads: (await q(SEE)).map(({ points, ...r }) => ({ ...r, m: Math.round(long(points)) })), drives: await q('SELECT d.id,d.metres m,d.found,d.added_at at,u.username "by" FROM drives d LEFT JOIN users u ON u.id=d.added_by ORDER BY d.id DESC LIMIT 50') }));
  // Everything that was collected, as one file (GeoJSON). For large changes of the map that someone works out on a computer. Without the names of the drivers.
  on('GET', 'drives/file', 'map', async ({ user, res }) => {
    const ll = p => [p[1], p[0]], f = (kind, coordinates, o, type = 'LineString') => ({ type: 'Feature', properties: { kind, ...o }, geometry: coordinates && { type, coordinates } }), day = d => new Date(d).toISOString();
    const D = await q('SELECT id,track,metres,found,added_at at FROM drives ORDER BY id'), R = await q('SELECT id,points,first,width,seen,drives,drive_id,added_at at FROM driven_roads ORDER BY id'), V = await q('SELECT m.*,d.name dn FROM map_moves m LEFT JOIN drawings d ON d.id=m.drawing_id ORDER BY m.id'), W = await q('SELECT d.id,d.name,d.width::float w,d.height::float h,d.place,l.name island FROM drawings d JOIN locations l ON l.id=d.location_id ORDER BY d.id'), B = await q('SELECT id,corners,road,added_at at FROM drawn_blocks ORDER BY id');
    const out = JSON.stringify({ type: 'FeatureCollection', app: 'LaamuMaps', version, made: day(Date.now()), place: await placeNow(q), drawings: W, features: [
      ...D.map(d => f('drive', d.track.map(ll), { id: d.id, at: day(d.at), metres: d.metres, seconds: d.track.map(p => p[2] ?? null), found: d.found })),
      ...R.map(r => f('road', r.points.map(ll), { id: r.id, at: day(r.at), width: r.width, shown: r.seen, drives: r.drives, drive: r.drive_id, ...r.first && { first: r.first.map(ll) } })),
      ...B.map(b => f('block', [[...b.corners, b.corners[0]].map(ll)], { id: b.id, at: day(b.at), road: b.road }, 'Polygon')),
      ...V.map(v => f('move', null, { id: v.id, at: day(v.at), drawing: v.drawing_id, plots: v.houses, dx: v.dx, dy: v.dy, metres: v.metres, off: v.off, drives: v.drives, days: v.days, undone: !!v.undone_at }))] });
    await tx(t => log(t, user, 'Driving data downloaded', `${D.length} drives`)); res.writeHead(200, { 'Content-Type': 'application/geo+json', 'Content-Disposition': `attachment; filename="laamumaps-drives-${day(Date.now()).slice(0, 10)}.geojson"`, 'Cache-Control': 'no-store' }); res.end(out); return res;
  });
  on('POST', 'drives', 'map', ({ user, body }) => {
    need(Array.isArray(body.track), 'Bad request.'); const S = times(body.track), T = list(body.track.map(p => Array.isArray(p) ? p.slice(0, 2) : p), 2, 12000, 'This drive is too long. Save it in parts.').map((p, i) => S[i] === null ? p : [...p, S[i]]), R = (Array.isArray(body.roads) ? body.roads : []).map(r => ({ p: list(r?.p, 2, 3000, 'This road is not complete. Drive again.'), w: wide(r?.w), seen: r?.seen !== false })); need(R.length <= 60, 'Bad request.');
    return tx(async t => {
      await t('SELECT pg_advisory_xact_lock(1914)'); need((await t('SELECT count(*)::int n FROM driven_roads'))[0].n + R.length <= 1500, 'There are too many drawn roads. Remove some first.');
      const [d] = await t('INSERT INTO drives(track,metres,found,added_by) VALUES($1,$2,$3,$4) RETURNING id', [JSON.stringify(T), Math.round(long(T)), JSON.stringify(found(body.found)), user.id]);
      for (const r of R) await t('INSERT INTO driven_roads(points,width,seen,drive_id,added_by) VALUES($1,$2,$3,$4,$5)', [JSON.stringify(r.p), r.w, r.seen, d.id, user.id]);
      const shaped = await better(t, T); await learn.pace(t);
      await log(t, user, R.some(r => r.seen) ? 'Road drawn by driving' : 'Map checked by driving', `${Math.round(R.length ? R.reduce((s, r) => s + long(r.p), 0) : long(T))} m`); return { ...d, shaped };
    }).then(async r => { changed(); return { ...r, moved: await learn.after(user) }; });
  });
  on('PUT', 'driven/(\\d{1,9})', 'map', ({ user, m, body }) => tx(async t => {
    const [r] = body.remove === true ? await t('DELETE FROM driven_roads WHERE id=$1 RETURNING id', [m[1]]) : await t('UPDATE driven_roads SET width=$2 WHERE id=$1 RETURNING id', [m[1], wide(body.w)]); need(r, 'This road was already removed.', 404); await log(t, user, body.remove ? 'Drawn road removed' : 'Width of a drawn road changed', `Road ${r.id}`); return {};
  }).then(r => { changed(); return r; }));
  // A drive with what it found. The roads that came from it stay.
  on('PUT', 'drives/(\\d{1,9})', 'map', ({ user, m, body }) => tx(async t => { need(body.remove === true, 'Bad request.'); const [r] = await t('DELETE FROM drives WHERE id=$1 RETURNING id,track', [m[1]]); need(r, 'This drive was already removed.', 404); await better(t, r.track); await log(t, user, 'Drive removed', `Drive ${r.id}`); return {}; }).then(r => { changed(); return r; }));
}
