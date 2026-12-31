// Larger work on lines: several at once, cut, join, cabinets and DP, and bringing in a cabling file.
import { can, at } from './kit.js';
import { KINDS, len, touched, onMine } from './lines.js';
import { readCables, away } from './ai.js';
const WHAT = { cabinet: 'Cabinet', dp: 'DP', junction: 'Junction', pit: 'Catch pit', manhole: 'Manhole', pump: 'Pump station', valve: 'Valve' }, FT = .3048;
const COPY = 'kind,name,depth,size,material,year,condition,note,part,side,gap,slope,house_id,file_id';

export const pointsFor = q => q('SELECT id,what w,planned pl,kind k,name n,note t,size s,top::float hi,bottom::float lo,x::float x,y::float y FROM cables_points WHERE NOT removed ORDER BY id');

export function workRoutes(app) {
  const { on, need, str, q, tx, log, changed, read } = app, all = x => Array.isArray(x) ? x : [], drawn = c => all(c.body.lines).map(l => l?.p);
  const done = p => p.then(r => { changed(); return r; }), one = v => Math.round(v * 10) / 10, okAt = p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && Math.abs(v) < 1e5);
  const line = async (t, id) => { const [o] = await t('SELECT * FROM net_lines WHERE id=$1 AND NOT removed FOR UPDATE', [Number.isInteger(id) ? id : 0]); need(o, 'This line was not found.', 404); return o; };
  const house = async (t, id) => id && (await t('SELECT id FROM addresses WHERE id=$1', [String(id)]))[0]?.id || null;
  const put = async (t, user, k, l, file = null) => { const v = read(l); return (await t('INSERT INTO net_lines(kind,points,name,depth,size,material,year,condition,note,part,side,gap,level_a,level_b,slope,house_id,file_id,updated_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING id', [k, v.points, v.name, v.depth, v.size, v.material, v.year, v.condition, v.note, v.part ?? 'main', v.side ?? null, v.gap ?? null, v.la ?? null, v.lb ?? null, v.sl ?? null, await house(t, l.house), file, user.id]))[0].id; };

  // Several lines in one go, such as the lines to houses.
  on('POST', 'many', at('lines', c => touched(app, { drawn: drawn(c) })), ({ user, body }) => done(tx(async t => {
    need(KINDS.includes(body.k), 'Choose what kind of line this is.'); need(Array.isArray(body.lines) && body.lines.length > 0 && body.lines.length <= 300, 'Choose between 1 and 300 houses.');
    const ids = []; for (const l of body.lines) ids.push(await put(t, user, body.k, l)); await log(t, user, 'Underground lines added', `${ids.length} ${body.k === 'electricity' ? 'electricity' : body.k} lines to houses`); return { ids };
  })));
  // Cut at point p on piece i: the second half becomes a new line with the same details.
  on('POST', 'cut', at('lines', c => touched(app, { lines: [c.body.id] })), ({ user, body }) => done(tx(async t => {
    const o = await line(t, body.id), i = body.i, P = o.points; need(okAt(body.p) && Number.isInteger(i) && i > 0 && i < P.length && away(body.p, [P[i - 1], P[i]]) < 5, 'Tap on the line where it must be cut.');
    const p = body.p.map(one), a = [...P.slice(0, i), p], b = [p, ...P.slice(i)]; need(len(a) > 1 && len(b) > 1, 'This is too close to the end of the line.');
    // The level at the cut lies between the two ends.
    const A = o.level_a, B = o.level_b, L = A != null && B != null ? Math.round((Number(A) + (B - A) * len(a) / (len(a) + len(b))) * 1000) / 1000 : null;
    await t('UPDATE net_lines SET points=$2,level_b=$4,updated_at=now(),updated_by=$3 WHERE id=$1', [o.id, JSON.stringify(a), user.id, L]); const [n] = await t(`INSERT INTO net_lines(${COPY},points,updated_by,level_a,level_b) SELECT ${COPY},$2::jsonb,$3,$4,$5 FROM net_lines WHERE id=$1 RETURNING id`, [o.id, JSON.stringify(b), user.id, L, B]);
    await log(t, user, 'Underground line cut in two', o.name || `line ${o.id}`); return { id: n.id };
  })));
  // Two lines become one, from the ends that are closest. The details of the first one stay. The second goes to Removed lines.
  on('POST', 'join', at('lines', c => touched(app, { lines: [c.body.a, c.body.b] })), ({ user, body }) => done(tx(async t => {
    need(body.a !== body.b, 'Tap another line.'); const a = await line(t, body.a), b = await line(t, body.b); need(a.kind === b.kind && a.part === b.part, 'Only two lines of the same kind can be joined.');
    const d = (p, r) => Math.hypot(p[0] - r[0], p[1] - r[1]), R = P => [...P].reverse(), A = [a.level_a, a.level_b, a.slope], B = [b.level_a, b.level_b], W = [[a.points, b.points, A[0], B[1]], [a.points, R(b.points), A[0], B[0]], [R(a.points), b.points, A[1], B[1], 1], [R(a.points), R(b.points), A[1], B[0], 1]].sort((x, y) => d(x[0].at(-1), x[1][0]) - d(y[0].at(-1), y[1][0]))[0], P = [...W[0], ...W[1].slice(d(W[0].at(-1), W[1][0]) < .5 ? 1 : 0)]; need(P.length <= 4000, 'This line would have too many points.');
    await t('UPDATE net_lines SET points=$2,level_a=$4,level_b=$5,slope=$6,updated_at=now(),updated_by=$3 WHERE id=$1', [a.id, JSON.stringify(P), user.id, W[2], W[3], W[4] && A[2] != null ? -A[2] : A[2]]); await t('UPDATE net_lines SET removed=true,updated_at=now(),updated_by=$2 WHERE id=$1', [b.id, user.id]);
    await log(t, user, 'Underground lines joined', `${a.name || `line ${a.id}`} and ${b.name || `line ${b.id}`}`); return { id: a.id };
  })));
  // One depth for all lines that have none yet.
  on('POST', 'depth', at('lines'), ({ user, body }) => done(tx(async t => {
    need(KINDS.includes(body.k) && ['main', 'house'].includes(body.part), 'Choose what kind of line this is.'); const d = Number(body.d); need(body.d !== '' && body.d != null && Number.isFinite(d) && d > 0 && d <= 50, 'Write the depth in feet, such as 2.5.');
    const L = await onMine(app, t, user, ['lines'], await t('SELECT id,points p FROM net_lines WHERE kind=$1 AND part=$2 AND depth IS NULL AND NOT removed', [body.k, body.part])), R = await t('UPDATE net_lines SET depth=$2,updated_at=now(),updated_by=$3 WHERE id=ANY($1) RETURNING id', [L.map(l => l.id), d, user.id]); if (R.length) await log(t, user, 'Depth set', `${R.length} ${body.k} lines`, null, { depth: `${Math.round(d / FT * 10) / 10} ft` }); return { n: R.length };
  })));

  /* ---------- cabinets, DP, catch pits and other points ---------- */
  const level = v => { if (v == null || v === '') return null; const n = Number(String(v).replace(',', '.')); need(Number.isFinite(n) && Math.abs(n) <= 100, 'Write the level in metres, such as 1.25.'); return n; };
  const dot = b => { need(WHAT[b.w], 'Choose what this is.'); need(KINDS.includes(b.k), 'Choose what kind of line this belongs to.'); need(okAt([b.x, b.y]), 'Tap the place on the map.'); return [b.w, b.w !== 'junction' && b.pl === true, b.k, str(b.n, 80) || null, str(b.t, 500) || null, one(b.x), one(b.y), str(b.s, 60) || null, level(b.hi), level(b.lo)]; };
  on('POST', 'points', at('lines', c => touched(app, { spots: [[c.body.x, c.body.y]] })), ({ user, body }) => done(tx(async t => { const v = dot(body), [r] = await t('INSERT INTO cables_points(what,planned,kind,name,note,x,y,size,top,bottom,updated_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id', [...v, user.id]); await log(t, user, `${WHAT[v[0]]} added`, v[3] ?? `${r.id}`); return r; })));
  on('PUT', 'points/(\\d+)', at('lines', c => touched(app, { points: [c.m[1]], spots: [[c.body.x, c.body.y]] })), ({ user, m, body }) => done(tx(async t => {
    const [o] = await t('SELECT * FROM cables_points WHERE id=$1 FOR UPDATE', [m[1]]); need(o, 'This was not found.', 404); const nm = o.name ?? `${o.id}`;
    if (body.remove || body.back) { await t('UPDATE cables_points SET removed=$2,updated_at=now(),updated_by=$3 WHERE id=$1', [o.id, !!body.remove, user.id]); await log(t, user, `${WHAT[o.what]} ${body.remove ? 'removed' : 'put back'}`, nm); return {}; }
    const v = dot(body); await t('UPDATE cables_points SET what=$2,planned=$3,kind=$4,name=$5,note=$6,x=$7,y=$8,size=$9,top=$10,bottom=$11,updated_at=now(),updated_by=$12 WHERE id=$1', [o.id, ...v, user.id]); await log(t, user, `${WHAT[v[0]]} changed`, v[3] ?? nm); return {};
  })));

  /* ---------- a cabling file ---------- */
  on('POST', 'file', at('lines'), ({ body }) => { need(body.length, 'This file is empty.'); let r; try { r = readCables(body); } catch (e) { need(false, /[a-z ]+\.$/.test(e.message) && !e.code ? e.message : 'This file cannot be read. In Illustrator, save it with "Create PDF Compatible File" switched on.'); } need(r.lines.length <= 5000 && r.points.length <= 5000, 'This file has too many lines.'); return r; }, 40e6);
  on('POST', 'file/save', at('lines', c => touched(app, { drawn: drawn(c), spots: all(c.body.points).map(p => [p?.x, p?.y]) })), ({ user, body }) => done(tx(async t => {
    need(KINDS.includes(body.k), 'Choose what kind of cables these are.'); need(Array.isArray(body.lines) && body.lines.length && body.lines.length <= 5000 && Array.isArray(body.points) && body.points.length <= 5000, 'This file has no cables.');
    const key = P => JSON.stringify(P.map(p => p.map(v => Math.round(v)))), have = new Set((await t('SELECT points FROM net_lines WHERE kind=$1 AND NOT removed', [body.k])).map(r => key(r.points))), dots = await t('SELECT what,x::float x,y::float y FROM cables_points WHERE kind=$1 AND NOT removed', [body.k]);
    const [f] = await t('INSERT INTO cables_files(name,kind,added_by) VALUES($1,$2,$3) RETURNING id', [str(body.name, 120) || 'Cabling file', body.k, user.id]); let n = 0, c = 0, same = 0;
    for (const l of body.lines) { need(Array.isArray(l?.p) && l.p.every(okAt), 'This file has a broken line.'); if (have.has(key(l.p))) { same++; continue; } await put(t, user, body.k, l, f.id); n++; }
    for (const p of body.points) { const v = dot({ ...p, k: body.k }); if (dots.some(o => o.what === v[0] && Math.hypot(o.x - v[5], o.y - v[6]) < 1)) { same++; continue; } await t('INSERT INTO cables_points(what,planned,kind,name,note,x,y,size,top,bottom,file_id,updated_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)', [...v, f.id, user.id]); c++; }
    need(n + c, 'Everything in this file is on the map already.'); await log(t, user, 'Cabling file added', str(body.name, 120) || 'Cabling file', null, { lines: n, points: c }); return { lines: n, points: c, same };
  })));
  // Someone with rights on some islands only sees files that are on those islands with everything.
  const inFile = async id => [...await q('SELECT points p FROM net_lines WHERE file_id=$1', [id]), ...await q('SELECT x::float x,y::float y FROM cables_points WHERE file_id=$1', [id])];
  const whole = async (user, F) => { if (can(user, 'lines')) return F; const out = []; for (const f of F) { const L = await inFile(f.id); if (L.length && (await onMine(app, q, user, ['lines'], L)).length === L.length) out.push(f); } return out; };
  on('GET', 'files', at('lines'), async ({ user }) => whole(user, await q('SELECT f.id,f.name,f.kind k,f.added_at at,f.removed_at gone,(SELECT count(*)::int FROM net_lines WHERE file_id=f.id) n,(SELECT count(*)::int FROM cables_points WHERE file_id=f.id) c FROM cables_files f ORDER BY f.id DESC LIMIT 50')));
  // Taking a file back hides what it brought. Putting it back shows exactly those again.
  on('PUT', 'file/(\\d+)', at('lines', async c => { const L = await inFile(c.m[1]); return touched(app, { drawn: L.map(l => l.p), spots: L.map(o => [o.x, o.y]) }); }), ({ user, m, body }) => done(tx(async t => {
    const [f] = await t('SELECT * FROM cables_files WHERE id=$1 FOR UPDATE', [m[1]]); need(f, 'This file was not found.', 404); need(!!f.removed_at === !!body.back, 'This was done already. Open the page again.', 409);
    if (body.back) { for (const T of ['net_lines', 'cables_points']) await t(`UPDATE ${T} SET removed=false,updated_at=now(),updated_by=$2 WHERE file_id=$1 AND removed AND updated_at=(SELECT removed_at FROM cables_files WHERE id=$1)`, [f.id, user.id]); await t('UPDATE cables_files SET removed_at=NULL WHERE id=$1', [f.id]); }
    else { for (const T of ['net_lines', 'cables_points']) await t(`UPDATE ${T} SET removed=true,updated_at=now(),updated_by=$2 WHERE file_id=$1 AND NOT removed`, [f.id, user.id]); await t('UPDATE cables_files SET removed_at=now() WHERE id=$1', [f.id]); }
    await log(t, user, body.back ? 'Cabling file put back' : 'Cabling file taken back', f.name); return {};
  })));
}
