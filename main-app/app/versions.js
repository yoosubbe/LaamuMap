// What moved by itself and nobody looked at yet: the corrected version, and every earlier one (his words: "it can show the corrected version and earlier versions in the waiting for approval tab").
// The moves themselves are rows of map_moves. A drawing keeps how it was before each of them (drawing_versions, at the same moment). A block that moved alone is counted back.
import { can, at } from './rights.js';
import { toWorld } from './public/geo.js';
const r1 = v => Math.round(v * 10) / 10, boxOf = P => { let a = 1e12, b = 1e12, c = -1e12, d = -1e12; for (const [x, y] of P) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; }, mid = P => { const b = boxOf(P); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
const LIVE = `SELECT m.id,m.at,m.name,m.metres,m.drives,m.drawing_id w,m.houses,m.dx,m.dy,m.auto,m.approved_at ok,coalesce(d.location_id,1) isle FROM map_moves m LEFT JOIN drawings d ON d.id=m.drawing_id
  WHERE m.undone_at IS NULL AND (m.drawing_id IS NOT NULL OR m.version=(SELECT id FROM map_versions WHERE is_current)) ORDER BY m.id DESC`;
const keyOf = m => m.houses ? `b${m.w ?? 0}-${[...m.houses].sort()[0]}` : `d${m.w ?? 0}`;

export function versionRoutes({ on, need, q, tx, log, changed, learn, unit }) {
  // Everything that goes together: one block, or one whole drawing. Newest move first. Only as far back as the last one that a person said yes to.
  const groups = async t => { const G = new Map(); for (const m of await t(LIVE)) { const k = keyOf(m); G.has(k) ? G.get(k).push(m) : G.set(k, [m]); } const O = []; for (const [key, L] of G) { const n = L.findIndex(m => !m.auto || m.ok); const M = n < 0 ? L : L.slice(0, n); if (M.length) O.push({ key, isle: M[0].isle, w: M[0].w, M, first: n < 0 }); } return O; };
  let kept = new Map();
  async function show(g, now, u) {
    const k = g.M.map(m => m.id).join(), V = []; if (g.M[0].houses) { const [{ q: Q }] = g.w ? await q('SELECT q FROM drawings WHERE id=$1', [g.w]) : [{ q: { a: 1, b: 0 } }]; let x = 0, y = 0; for (const m of g.M) { x += Q.a * m.dx - Q.b * m.dy; y += Q.b * m.dx + Q.a * m.dy; V.push({ m, by: [x, y] }); } }
    else { const d = (await q('SELECT q FROM drawings WHERE id=$1', [g.w]))[0]; if (!d) return null; for (const m of g.M) { const [v] = await q('SELECT v.shapes FROM drawing_versions v JOIN map_moves m ON m.drawing_id=v.drawing_id AND m.at=v.added_at WHERE m.id=$1 ORDER BY v.id LIMIT 1', [m.id]); if (!v) break; V.push({ m, by: new Map(v.shapes.map(s => [s.id, s.p.map(p => toWorld(d.q, ...p))])) }); } }
    const own = now.filter(s => s.w === g.w), old = (v, s) => v.by instanceof Map ? v.by.get(s.id) : g.M[0].houses.includes(s.id) ? s.p.map(p => [p[0] - v.by[0], p[1] - v.by[1]]) : s.p, off = (a, b) => { if (!a || a.length !== b.length) return 0; let d = 0; a.forEach((p, i) => { d = Math.max(d, Math.hypot(p[0] - b[i][0], p[1] - b[i][1])); }); return d; };
    // The part of the drawing that moved most, with what lies around it.
    const last = V.at(-1); let top = null, far = -1; for (const s of own) { const d = last ? off(old(last, s), s.p) : 0; if (d > far) { far = d; top = s; } } if (!top) return null; const [x, y] = mid(top.p), L = own.map(s => { const m = mid(s.p); return { s, d: Math.hypot(m[0] - x, m[1] - y) }; }).sort((a, b) => a.d - b.d).slice(0, 40).map(o => o.s), P = L.map(s => s.p.map(p => p.map(r1))), all = [{ at: g.M[0].at, p: P }]; let prev = L.map(s => s.p), n = 0;
    // A version that looks the same here is left out, going back further takes it along.
    for (const v of V) { n++; const p = L.map(s => old(v, s) ?? s.p); if (Math.max(...p.map((a, i) => off(a, prev[i]))) * u < .3 && v !== last) continue; prev = p; const e = all.at(-1); if (Math.max(...p.map((a, i) => off(a, e.p[i]))) * u < .3) { all.push({ ...e, back: g.M.slice(0, n).map(m => m.id) }); continue; } all.push({ p: p.map(a => a.map(c => c.map(r1))), back: g.M.slice(0, n).map(m => m.id), at: g.M[n]?.at ?? null, first: n === g.M.length && g.first }); }
    const few = all.length > 5 ? [...all.slice(0, 4), all.at(-1)] : all, box = boxOf(few.flatMap(v => v.p.flat())); return { k, key: g.key, isle: g.isle, name: g.M[0].name, block: !!g.M[0].houses, metres: Math.round(far * u * 10) / 10, drives: g.M[0].drives, at: g.M[0].at, n: g.M.length, ids: g.M.map(m => m.id), houses: g.M[0].houses ?? [top.id], box, versions: few };
  }
  on('GET', 'steps/moved', at(['map']), async ({ user }) => {
    const G = (await groups(q)).filter(g => can(user, 'map', g.isle)); if (!G.length) return { moved: [], more: 0 }; const now = (await q('SELECT s.address_id id,a.drawing_id w,s.points p FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE s.map_version_id=(SELECT id FROM map_versions WHERE is_current)')), u = await unit(), O = [];
    G.sort((a, b) => (a.M[0].houses ? 1 : 0) - (b.M[0].houses ? 1 : 0) || b.M[0].id - a.M[0].id); for (const g of G.slice(0, 30)) { const s = await show(g, now, u); if (s) O.push(s); await new Promise(r => setImmediate(r)); } return { moved: O, more: Math.max(0, G.length - 30) };
  });
  on('GET', 'steps/moved/count', at(['map']), async ({ user }) => { const n = {}; for (const g of await groups(q)) if (can(user, 'map', g.isle)) n[g.isle] = (n[g.isle] ?? 0) + 1; return { n }; });
  // ids: what the page showed. back: these go back, newest first. Then the rest of them is approved, because a person chose that version.
  on('POST', 'steps/moved', at(['map']), ({ user, body }) => tx(async t => {
    await t('SELECT pg_advisory_xact_lock(1914)'); await t('SELECT pg_advisory_xact_lock(1915)'); const g = (await groups(t)).find(g => g.key === body.key); need(g && can(user, 'map', g.isle), 'This was already done.', 409); const ids = Array.isArray(body.ids) ? body.ids : [], back = Array.isArray(body.back) ? body.back : [];
    need(g.M.map(m => m.id).join() === ids.join(), 'Something changed meanwhile. Look at it again.', 409); need(back.every((id, i) => id === ids[i]), 'Bad request.');
    for (const id of back) await learn.undo(t, user, id); const rest = ids.slice(back.length); if (rest.length) { await t('UPDATE map_moves SET approved_at=now(),approved_by=$2 WHERE id=ANY($1)', [rest, user.id]); if (!back.length) await log(t, user, 'Move approved', `${g.M[0].name}, up to ${r1(Math.max(...g.M.map(m => m.metres)))} m`); } return { n: back.length };
  }).then(r => { if (r.n) changed(); learn.after(); return r; }));
}
