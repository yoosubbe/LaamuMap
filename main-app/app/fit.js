// Drawings bend to the points and drives (2.23.0). His words: "i want the app to adjust the drawing of mine to make it accurate, skew move, resize etc. but don't delete anything".
// The points say exactly where somebody stood, so they are never called wrong. fitting.js works the bend out, here it is read, saved, listed and taken back.
// It runs once after the update with everything that was collected before, then after every new point and drive. Fonadhoo only bends when a person says so.
import { can } from './rights.js';
import { okPlace, fromLl, toLl, toWorld, inv, metresPerUnit, distance } from './public/geo.js';
import { within, onEdge } from './public/cut.js';
import { even } from './public/measure.js';
import { OPEN } from './public/openmap.js';
import { placeNow, moveSpots, placeOf } from './islands.js';
import { keepOld } from './isle-file.js';
import { blocksOf } from './learn.js';
import { moveOf, FIT } from './fitting.js';
import { rulesOf } from './steps.js';
import { calm } from './room.js';
import { Worker } from 'node:worker_threads';
const CURRENT = '(SELECT id FROM map_versions WHERE is_current)', json = JSON.stringify, SAME = { a: 1, b: 0, tx: 0, ty: 0 }, r5 = v => Math.round(v * 1e5) / 1e5, rest = () => new Promise(r => setImmediate(r));
export const RUN = { least: 3, most: 300, gap: 60, wild: 60 }; // metres that something has to be off, how many of the newest drives count, a hole in a drive, and how far off a new point may be before somebody has to say yes (metres)
const boxOf = P => { let a = 1e12, b = 1e12, c = -1e12, d = -1e12; for (const [x, y] of P) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };

/* ---------- the drawing and what was collected on it, in metres on the drawing ---------- */
const drawingOf = async (t, w, lock) => { if (!w) { const P = await placeNow(t); if (!okPlace(P)) return null; const [m] = await t('SELECT id,background b,width::float w,height::float h FROM map_versions WHERE is_current'); return Array.isArray(m.b) ? null : { w: null, isle: 1, row: null, place: P, q: SAME, data: m.b, s: metresPerUnit(P), v: m.id }; } const [d] = await t(`SELECT * FROM drawings WHERE id=$1${lock ? ' FOR UPDATE' : ''}`, [w]); return d && okPlace(d.place) ? { w: d.id, isle: d.location_id, row: d, place: d.place, q: d.q, data: d.data, s: metresPerUnit(d.place, d.width / 2, d.height / 2), v: null } : null; };
const plotsOf = (t, w) => t(`SELECT s.address_id id,s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE a.drawing_id IS NOT DISTINCT FROM $1::int AND s.map_version_id=${CURRENT} ORDER BY s.address_id`, [w]);
const markOf = S => { let h = 7; for (const s of S) for (const [x, y] of s.p) h = (h * 31 + Math.round(x * 100) * 7 + Math.round(y * 100)) % 4294967291; return `${S.length} ${h}`; };
// Lines of the green beside the roads, as rings. d: "M x yL x y..Z".
const ringsOf = l => { const m = l.m ?? [1, 0, 0, 1, 0, 0]; return typeof l.d === 'string' ? l.d.split('M').slice(1).map(r => [...r.matchAll(/(-?[\d.]+(?:e[-+]?\d+)?)[\s,]+(-?[\d.]+(?:e[-+]?\d+)?)/g)].map(x => [m[0] * x[1] + m[2] * x[2] + m[4], m[1] * x[1] + m[3] * x[2] + m[5]])).filter(r => r.length > 3) : []; };
const greens = D => (D.data.lines ?? []).filter(l => l.f && l.e === 2);
// The shore comes from satellite pictures and the open map, so it is in its place. The green along it stays there too.
const shoreOf = D => { const S = D.data.shore ? ringsOf(D.data.shore) : []; if (!S.length) return () => false; const C = 40 / D.s, m = new Set(), key = (x, y) => `${Math.floor(x / C)} ${Math.floor(y / C)}`; for (const r of S) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / C * 2)); for (let k = 0; k < n; k++) for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) m.add(key(a[0] + (b[0] - a[0]) * k / n + u * C, a[1] + (b[1] - a[1]) * k / n + v * C)); } return l => { if (!l.f || l.e !== 2) return false; const P = ringsOf(l).flat(); return P.length > 0 && P.every(p => m.has(key(...p))); }; };

async function gather(t, w) {
  const D = await drawingOf(t, w); if (!D) return null; const I = inv(D.q), s = D.s, S = await plotsOf(t, w); if (S.length < 3) return null; const M = S.map(x => x.p.map(p => toWorld(I, ...p).map(v => v * s))), box = boxOf(M.flat()), real = (lat, lng) => fromLl(D.place, lat, lng).map(v => v * s), near = p => p[0] > box[0] - 90 && p[0] < box[2] + 90 && p[1] > box[1] - 90 && p[1] < box[3] + 90;
  const points = await t('SELECT id,x,y,lat,lng,accuracy_m::float acc,was FROM place_points WHERE drawing_id IS NOT DISTINCT FROM $1::int ORDER BY id', [w]), pins = points.map(p => { const [X, Y] = real(p.lat, p.lng); return { id: p.id, x: p.x * s, y: p.y * s, X, Y, s: p.was !== null && p.was < 4 ? 10 : Math.max(1.5, p.acc ?? 1.5) }; }); // set where the app showed the person anyway: it says little about the drawing
  const drives = [], ids = []; for (const d of await t('SELECT id,track FROM drives ORDER BY id DESC LIMIT $1', [RUN.most])) { let run = [], used = false; const end = () => { if (run.length > 1 && run.some(near)) { drives.push(even(run, FIT.step)); used = true; } run = []; }; d.track.forEach((p, i) => { const a = d.track[i - 1]; if (a && distance(a[0], a[1], p[0], p[1]) > RUN.gap) end(); run.push(real(p[0], p[1])); }); end(); if (used) ids.push(d.id); }
  const roads = OPEN.streets.map(r => { const L = []; let x = 0, y = 0; for (let i = 0; i < r.p.length; i += 2) { x += r.p[i]; y += r.p[i + 1]; L.push(real(OPEN.from[0] + y / 1e6, OPEN.from[1] + x / 1e6)); } return { p: L, w: r.w }; }).filter(r => r.p.some(near));
  const B = blocksOf(S.map((x, i) => ({ id: x.id, w: 'fit' + (w ?? 0), p: M[i], b: boxOf(M[i]) })), 1), at = new Map(S.map((x, i) => [x.id, i])); return { D, S, M, B: B.map(b => b.ids.map(i => at.get(i))), pins, drives, ids, roads, green: greens(D).flatMap(ringsOf).map(r => r.map(p => p.map(v => v * s))), shore: (D.data.shore ? ringsOf(D.data.shore) : []).map(r => r.map(p => p.map(v => v * s))), mark: `${markOf(S)} ${points.map(p => p.id).join()} ${ids[0]} ${ids.length}` };
}
const think = (g, all) => new Promise((ok, no) => { const { M, B, pins, drives, roads, green, shore } = g, w = new Worker(new URL('./fitwork.js', import.meta.url), { workerData: { M, B, pins, drives, roads, green, shore, all } }); w.once('message', r => ok({ ...r, move: moveOf(r.W) })).once('error', no).once('exit', c => no(Error('The bend stopped, ' + c))); });

/* ---------- the bend, there and back ---------- */
// F: { s, W, K, B: [[ids, m, T]] } in metres on the drawing. K: blocks without empty land, around them it moves less (room.js). Gives for a spot (numbers of the map) where it goes. S: the plots as they are now.
function goer(F, D, S, back) {
  const I = inv(D.q), s = D.s, move = calm(moveOf(F.W), F.K), out = (x, y) => toWorld(D.q, x / s, y / s), into = (x, y) => toWorld(I, x, y).map(v => v * s), use = ([, m, T], x, y) => [m[0] + T[0] * (x - m[0]) + T[1] * (y - m[1]) + T[4], m[1] + T[2] * (x - m[0]) + T[3] * (y - m[1]) + T[5]], unuse = ([, m, T], x, y) => { const u = x - m[0] - T[4], v = y - m[1] - T[5], d = T[0] * T[3] - T[1] * T[2]; return [m[0] + (T[3] * u - T[1] * v) / d, m[1] + (T[0] * v - T[2] * u) / d]; };
  const by = new Map(); F.B.forEach(b => b[0].forEach(id => by.set(id, b))); const C = 40, net = new Map(); for (const x of S) { const b = by.get(x.id); if (!b) continue; const p = x.p.map(q => into(...q)), k = boxOf(p); for (let i = Math.floor((k[0] - 1.3) / C); i <= Math.floor((k[2] + 1.3) / C); i++) for (let j = Math.floor((k[1] - 1.3) / C); j <= Math.floor((k[3] + 1.3) / C); j++) { const q = i * 65536 + j; net.has(q) ? net.get(q).push([b, p, k]) : net.set(q, [[b, p, k]]); } }
  const block = (x, y) => { let e = null, d = 1.3; for (const [b, p, k] of net.get(Math.floor(x / C) * 65536 + Math.floor(y / C)) ?? []) { if (x < k[0] - d || x > k[2] + d || y < k[1] - d || y > k[3] + d) continue; if (within(p, x, y)) return b; const r = onEdge(p, x, y)?.d ?? 9; if (r < d) { d = r; e = b; } } return e; };
  const free = (x, y) => { if (!back) { const m = move(x, y); return [x + m[0], y + m[1]]; } let q = [x, y]; for (let k = 0; k < 40; k++) { const m = move(...q), n = [x - m[0], y - m[1]], e = Math.hypot(n[0] - q[0], n[1] - q[1]); q = n; if (e < 1e-4) break; } return q; }, step = (b, x, y) => b ? (back ? unuse : use)(b, x, y) : free(x, y);
  return { f: (X, Y) => { const [x, y] = into(X, Y); return out(...step(block(x, y), x, y)); }, own: (id, p) => { const [x, y] = into(...p); return out(...step(by.get(id) ?? null, x, y)); } };
}
// The drawing got another size since then.
const sized = (F, s) => { const k = s / F.s; return Math.abs(k - 1) < 1e-9 ? F : { s, W: F.W.map(c => [c[0] * k, c[1] * k, c[2] * k, c[3] * k]), ...(F.K && { K: F.K.map(c => c.map(v => v * k)) }), B: F.B.map(([i, m, T]) => [i, m.map(v => v * k), [...T.slice(0, 4), T[4] * k, T[5] * k]]) }; };
// An older drawing is put back: its points go to their spots on that one, and the list says which bends are in it.
async function older(t, d, since) {
  const L = await t('SELECT id,at,undone_at u,fit FROM map_moves WHERE drawing_id=$1 AND fit IS NOT NULL ORDER BY id', [d.id]), had = m => m.at < since && !(m.u && m.u < since), now = m => !m.u, D = await drawingOf(t, d.id, true); if (!D) return;
  const off = L.filter(m => now(m) && !had(m)).reverse(), on = L.filter(m => had(m) && !now(m)); if (!off.length && !on.length) return;
  for (const [m, back] of [...off.map(m => [m, true]), ...on.map(m => [m, false])]) { const I = inv(D.q), G = goer(sized(m.fit, D.s), D, [], back); for (const p of await t('SELECT id,x,y FROM place_points WHERE drawing_id=$1', [d.id])) await t('UPDATE place_points SET x=$2,y=$3 WHERE id=$1', [p.id, ...toWorld(I, ...G.f(...toWorld(D.q, p.x, p.y)))]); await t(`UPDATE map_moves SET undone_at=${back ? 'now()' : 'NULL'} WHERE id=$1`, [m.id]); }
  await t('UPDATE drawings SET fit=false WHERE id=$1', [d.id]);
}
// Undo of one bend. Everything that came onto the drawing meanwhile goes along. need: from the server.
export async function unfit(t, tell, r, user, need) {
  await t('LOCK TABLE map_versions IN EXCLUSIVE MODE'); const D = await drawingOf(t, r.w, true); need(D && (r.w || r.version === D.v), 'Another drawing came after this move, so it is no longer there.', 409); need(!(await t('SELECT 1 FROM map_moves WHERE id>$1 AND drawing_id IS NOT DISTINCT FROM $2::int AND undone_at IS NULL AND (fit IS NOT NULL OR shape IS NOT NULL) LIMIT 1', [r.id, r.w])).length, 'Undo the later moves of this drawing first.', 409);
  const F = sized(r.fit, D.s);
  if (D.row) await keepOld(t, D.row, user); const S = await plotsOf(t, r.w), G = goer(F, D, S, true); await moveSpots(t, tell, { d: D.row, S, ...G, user, stay: shoreOf(D) }); if (r.w) await t('UPDATE drawings SET fit=false WHERE id=$1', [r.w]);
}

export function fitRoutes({ on, need, q, tx, log, changed, setting, host }) {
  const tell = (t, e, d) => host.tell(t, e, d), save = (t, k, v) => t('INSERT INTO settings VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=$2', [k, json(v)]); let busy = null, moved = 0, rev = 0; const queue = f => busy = (busy ?? Promise.resolve()).then(f).catch(e => { console.error('  Fit: ' + e.stack); return null; });
  // How far every block is known: 1 is accurate. Kept, because working it out takes a while.
  const keep = async (w, g, p) => { const c = {}; g.B.forEach((L, i) => { c[g.S[L[0]].id] = Math.round(p.blocks[i].clear * 100) / 100; }); await tx(async t => { await t('SELECT pg_advisory_xact_lock(1916)'); await save(t, 'fit_clear', { ...(await t("SELECT value FROM settings WHERE key='fit_clear'"))[0]?.value, [w ?? 0]: c }); }); rev++; };
  // On an island where the drawing or its points are checked nothing bends by itself: it becomes a question (Settings, Islands). p: what the bend would do, null when there is nothing to ask.
  const hold = (w, p) => tx(async t => { await t('SELECT pg_advisory_xact_lock(1916)'); const all = (await t("SELECT value FROM settings WHERE key='fit_wait'"))[0]?.value ?? {}, old = all[w]; if (!p && !old) return; if (p) all[w] = { ...p, no: old?.no }; else delete all[w]; await save(t, 'fit_wait', all); rev++; });
  const bendOf = (g, p) => ({ s: g.D.s, W: p.W.map(c => c.map(r5)), ...(p.K?.length && { K: p.K.map(c => c.map(r5)) }), B: g.B.map((L, i) => [L.map(k => g.S[k].id), p.blocks[i].m.map(r5), p.blocks[i].T.map((v, k) => k < 4 ? +v.toFixed(8) : r5(v)), p.blocks[i].long]).filter(b => !b[3]).map(b => b.slice(0, 3)) }), farOf = p => Math.max(...p.blocks.map(b => b.far)), r1 = v => Math.round(v * 10) / 10;
  // Now and after, around the block that would move most.
  const shown = (g, p) => { const G = goer(bendOf(g, p), g.D, g.S, false), some = p.some?.stay ?? p.blocks.map((b, i) => i), top = some.reduce((a, i) => p.blocks[i].far > p.blocks[a].far ? i : a, some[0]), mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], [x, y] = mid(boxOf(g.B[top].flatMap(i => g.S[i].p))), L = g.S.map(s => { const m = mid(boxOf(s.p)); return { s, d: Math.hypot(m[0] - x, m[1] - y) }; }).sort((a, b) => a.d - b.d).slice(0, 45).map(o => o.s), now = L.map(s => s.p.map(q => q.map(r1))), then = L.map(s => s.p.map(q => G.own(s.id, q).map(r1))); const box = boxOf([...now.flat(), ...then.flat()]), over = (p.some?.over ?? []).map(([x, y, n]) => [[x, y], [x + n, y], [x + n, y + 1], [x, y + 1]].map(q => toWorld(g.D.q, ...q.map(v => v / g.D.s)).map(r1))).filter(o => o[0][0] > box[0] && o[0][0] < box[2] && o[0][1] > box[1] && o[0][1] < box[3]).slice(0, 600); return { now, then, box, ...(over.length && { over }) }; };
  const held = p => { const S = new Set(p.stay); return { ...p, blocks: p.blocks.map((b, i) => S.has(i) ? { ...b, T: [1, 0, 0, 1, 0, 0], long: false, far: 0, clear: Math.min(b.clear, .2) } : b) }; };
  // The questions, for steps.js.
  const asks = async Z => { const W = await setting('fit_wait') ?? {}, N = new Map((await q('SELECT id,name FROM drawings')).map(d => [d.id, d.name])); return Object.entries(W).map(([w, p]) => ({ w: Number(w), ...p })).filter(p => N.has(p.w) && (Z.bend(p.w) === 'ask' || p.room && Z.bend(p.w) === 'free') && (p.no == null || p.n >= p.no + 2)).map(p => ({ key: 'f' + p.w, w: p.w, ...(p.room ? { room: true, title: `No empty land for ${p.room === 1 ? 'a block' : p.room + ' blocks'} of ${N.get(p.w)}`, say: `${p.room === 1 ? 'It' : 'They'} would lie on another block or in the sea (orange), so ${p.room === 1 ? 'it' : 'they'} did not move.`, over: p.over } : { title: `${N.get(p.w)} does not lie on the points and drives`, say: `It should move and stretch, up to ${Math.round(p.metres)} m. Nothing is deleted.` }), points: p.points, drives: p.drives, now: p.now, then: p.then, box: p.box })); };
  const leave = (t, w) => t(`UPDATE settings SET value=jsonb_set(value,ARRAY[$1,'no'],value->$1->'n') WHERE key='fit_wait' AND value ? $1`, [String(w)]);
  // One drawing. user: who asked for it, null when it runs by itself. Gives how far it moved, 0 when it is right, null when there is nothing to go by.
  // all: also the blocks without empty land, after a yes to exactly that.
  async function run(w, user, all) {
    for (let tries = 0; tries < 3; tries++) {
      const g = await gather(q, w); if (!g) return null; if (!user) g.pins = g.pins.filter(p => Math.hypot(p.X - p.x, p.Y - p.y) < RUN.wild); const full = await think(g, all || !w), p = full.some ? { ...full, ...full.some, move: calm(full.move, full.some.K) } : full, told = p.C.length > 0, how = user ? 'free' : w && g.D.row.fit ? (await rulesOf(q)).bend(w) : 'no', off = told ? Math.max(0, ...p.C.map(c => Math.abs((m => m[0] * c[2] + m[1] * c[3])(p.move(c[0], c[1]))))) : 0;
      const wish = { metres: farOf(full), n: (g.ids[0] ?? 0) + Math.max(0, ...g.pins.map(p => p.id)), drives: g.ids.length, points: g.pins.length }, stuck = told && p !== full ? { ...wish, room: full.some.stay.length, ...shown(g, full) } : null;
      if (!told || off < RUN.least || how !== 'free' || stuck && farOf(p) < RUN.least) { if (w) await hold(w, how === 'ask' && told && off >= RUN.least ? { ...wish, ...shown(g, { ...full, some: null }) } : how === 'free' ? stuck : null); await keep(w, g, told && off >= RUN.least ? { blocks: p.blocks.map(b => ({ clear: b.far > RUN.least * 1.5 ? Math.min(b.clear, .2) : b.clear })) } : p); return told ? 0 : null; }
      const F = bendOf(g, p), far = farOf(p);
      const ok = await tx(async t => {
        await t('SELECT pg_advisory_xact_lock(1915)'); await t('LOCK TABLE map_versions IN EXCLUSIVE MODE'); const D = await drawingOf(t, w, true), S = D && await plotsOf(t, w); if (!D || markOf(S) !== markOf(g.S) || Math.abs(D.s / g.D.s - 1) > 1e-9 || !(user || D.row.fit)) return false; // someone changed it meanwhile
        if (D.row) await keepOld(t, D.row, user); await moveSpots(t, tell, { d: D.row, S, ...goer(F, D, S, false), user, stay: shoreOf(D) });
        const days = g.ids.length ? (await t('SELECT count(DISTINCT added_at::date)::int n FROM drives WHERE id=ANY($1)', [g.ids]))[0].n : 0, name = D.row?.name ?? 'Fonadhoo', v = (await t('SELECT id FROM map_versions WHERE is_current'))[0].id;
        await t('INSERT INTO map_moves(version,drawing_id,name,dx,dy,metres,off,drives,days,fit,moved_by,auto) VALUES($1,$2,$3,0,0,$4,$4,$5,$6,$7,$8,$9)', [v, w, name, far, g.ids.length, days, json(F), user?.id ?? null, !user]); if (user && w) await t('UPDATE drawings SET fit=true WHERE id=$1', [w]);
        await log(t, user, 'Drawing bent to points and drives', `${name}, up to ${Math.round(far)} m`); return true;
      });
      if (ok) { moved++; if (w) await hold(w, stuck); await keep(w, g, p); changed(); return far; } await rest();
    } return null;
  }
  const all = async user => { for (const d of await q('SELECT id FROM drawings ORDER BY id')) await run(d.id, user); await run(null, null); };
  // After a drive: every drawing it went over. Nobody waits long for it.
  const wait = p => Promise.race([p, new Promise(r => setTimeout(r, 4000, null))]);
  // Drives that come while a bend is being worked out wait together for one more, not each for its own.
  let want = [], next = null;
  const under = async T => { const L = [], on = (d, k) => T.some(t => t.some(p => { const [x, y] = fromLl(d.place, p[0], p[1]); return x > -k && y > -k && x < d.w + k && y < d.h + k; })); for (const d of await q('SELECT id,place,fit,width::float w,height::float h FROM drawings')) if (okPlace(d.place) && (T.includes(null) || on(d, 100 / metresPerUnit(d.place)))) L.push(d); return L; };
  const after = async track => {
    moved = 0; want.push(track ?? null); const p = next ??= queue(async () => { const T = want; next = null; want = []; const L = await under(T); for (const d of L) await run(d.id, null); if (T.includes(null) || !L.length) await run(null, null); });
    const Z = await rulesOf(q); return (await under([track ?? null])).some(d => d.fit && Z.bend(d.id) === 'free') ? wait(p) : null; // nothing can move: nobody waits
  };
  // Everything that was there before this version, once.
  const first = () => queue(async () => {
    if (await setting('fit_first') || !okPlace(await placeNow(q))) return;
    // A point that was set right where the app showed the person: the drawing was right there, or the map was not moved under the pin. Found again from the points before it.
    for (const d of await q('SELECT * FROM drawings ORDER BY id')) { const L = await q('SELECT id,x,y,lat,lng FROM place_points WHERE drawing_id=$1 AND was IS NULL ORDER BY id', [d.id]); for (let i = 0; i < L.length; i++) { const P = placeOf(d, L.slice(0, i)), a = toLl(P, L[i].x, L[i].y); await q('UPDATE place_points SET was=$2 WHERE id=$1', [L[i].id, Math.min(1e5, distance(a.lat, a.lng, L[i].lat, L[i].lng))]); } }
    await all(null); await tx(t => save(t, 'fit_first', 1)); changed();
  });

  // The blue lines: the outer edge of every block, and how sure its place is. Nobody but people who work on the map gets them.
  let kept = { k: null }; const SEE = ['map', 'editmap', 'collect'];
  on('GET', 'fit/lines', { rights: SEE }, async ({ user }) => {
    const C = await setting('fit_clear') ?? {}, X = await q('SELECT id FROM locations WHERE exact'), P = await placeNow(q); if (!okPlace(P)) return { L: [] }; const u = metresPerUnit(P), S = await q(`SELECT a.id,a.drawing_id w,a.location_id i,s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=${CURRENT} AND a.drawing_id IS NOT NULL ORDER BY a.id`), k = `${markOf(S)} ${rev} ${X.map(x => x.id)}`;
    if (kept.k !== k) { const no = new Set(X.map(x => x.id)), T = S.filter(s => !no.has(s.i)), of = new Map(T.map(s => [s.id, s])), L = []; for (const b of blocksOf(T.map(s => ({ id: s.id, w: s.w, p: s.p, b: boxOf(s.p) })), u)) { const c = C[b.w] ?? {}, v = b.ids.map(i => c[i]).find(v => v !== undefined) ?? 0; if (v < .93) L.push([of.get(b.ids[0]).i, Math.round((1 - v) * 100) / 100, outer(b.S.map(s => s.p), u)]); if (L.length % 60 === 0) await rest(); } kept = { k, L }; }
    const may = new Map(), see = i => { if (!may.has(i)) may.set(i, SEE.some(r => can(user, r, i))); return may.get(i); }; return { L: kept.L.filter(l => see(l[0])).map(l => l.slice(1)) };
  });
  const last = (t, w) => t('SELECT id,version,drawing_id w,metres,at,drives,fit,undone_at FROM map_moves WHERE fit IS NOT NULL AND undone_at IS NULL AND drawing_id IS NOT DISTINCT FROM $1::int ORDER BY id DESC LIMIT 1', [w]), isle = async w => w ? (await q('SELECT location_id i FROM drawings WHERE id=$1', [w])).map(d => d.i) : [1], of = { rights: ['map'], find: c => isle(Number(c.m[1])) };
  on('GET', 'fit/(\\d{1,9})', of, async ({ m }) => { const w = Number(m[1]) || null, [l] = await last(q, w), C = Object.values((await setting('fit_clear') ?? {})[w ?? 0] ?? {}); return { on: w ? (await q('SELECT fit FROM drawings WHERE id=$1', [w]))[0]?.fit ?? false : false, last: l ? { id: l.id, metres: Math.round(l.metres), at: l.at, drives: l.drives } : null, blocks: C.length, sure: C.filter(v => v >= .93).length, some: C.filter(v => v >= .3 && v < .93).length }; });
  // now: bend it now. on: false stops it. back: the last bend is undone, and it does not bend again by itself.
  on('POST', 'fit/(\\d{1,9})', of, async ({ user, m, body }) => {
    const w = Number(m[1]) || null; need(!w || (await isle(w)).length, 'This drawing was not found.', 404);
    if (body.back === true) { const r = await tx(async t => { await t('SELECT pg_advisory_xact_lock(1915)'); const [r] = await last(t, w); need(r && r.id === body.id, 'This was already undone.', 409); await unfit(t, tell, r, user, need); await t('UPDATE map_moves SET undone_at=now(),free=false WHERE id=$1', [r.id]); await log(t, user, 'Move undone', `up to ${Math.round(r.metres)} m`); return {}; }); changed(); queue(() => run(w, null)); return r; }
    if (typeof body.on === 'boolean') { need(w, 'Bad request.'); await tx(async t => { await t('UPDATE drawings SET fit=$2 WHERE id=$1', [w, body.on]); await log(t, user, body.on ? 'Drawing bends by itself' : 'Drawing does not bend by itself', (await t('SELECT name FROM drawings WHERE id=$1', [w]))[0]?.name); }); if (!body.on) return {}; }
    else need(body.now === true, 'Bad request.'); const far = await queue(() => run(w, user)); return { metres: far === null ? null : Math.round(far) };
  });
  return { asks, leave, now: (w, user) => queue(() => run(w, user, !!user)), after, first, older, undo: (t, r, user) => unfit(t, tell, r, user, need), run: (w, user = null) => wait(queue(() => run(w, user))), self: () => moved, idle: () => busy };
}

// The outer edge of a block: sides that no other plot of the block has on their other side. As open lines, in halves of a map number, each corner as the step from the one before.
function outer(S, u) {
  const B = S.map(boxOf), L = [], h2 = ([x, y]) => [Math.round(x * 2), Math.round(y * 2)];
  for (let i = 0; i < S.length; i++) {
    const p = S[i]; let area = 0, run = null; p.forEach((a, k) => { const b = p[(k + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; }); const f = area > 0 ? 1 : -1;
    p.forEach((a, k) => {
      const b = p[(k + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(1, Math.min(12, Math.round(l * u / 12))), nx = (b[1] - a[1]) / l * f, ny = -(b[0] - a[0]) / l * f, on = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; let same = false;
      for (let j = 0; j < n; j++) { const [mx, my] = on((j + .5) / n); if ([1, 2.4].some(e => { const x = mx + nx * e / u, y = my + ny * e / u; return S.some((q, m) => m !== i && x >= B[m][0] && x <= B[m][2] && y >= B[m][1] && y <= B[m][3] && within(q, x, y)); })) { run = null; same = false; continue; } if (!run) L.push(run = [h2(on(j / n))]); if (same) run.pop(); run.push(h2(on((j + 1) / n))); same = true; }
    });
  }
  return L.map(R => { const o = []; let x = 0, y = 0; R.forEach(([a, b], i) => { if (i && a === x && b === y) return; o.push(a - x, b - y); x = a; y = b; }); return o; }).filter(o => o.length > 2);
}
