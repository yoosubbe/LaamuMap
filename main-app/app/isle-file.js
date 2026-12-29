// A changed file of an island goes back into the app. The file (svg.js) knows where it lies, so every plot finds its drawing and its house again.
// A plot that did not change is not touched at all. What stands on a house stays with it.
import { match } from './mapscan.js';
import { wholeAgain, partsAgain } from './lands.js';
import { onEdge, within } from './public/cut.js';
import { mul, inv, sizeOf, turnOf, toWorld, metresPerUnit } from './public/geo.js';
import { lastNo, idOf } from './houses.js';
import { namesAgain } from './edits.js';
const CURRENT = '(SELECT id FROM map_versions WHERE is_current)', r3 = v => Math.round(v * 1000) / 1000, at = (Q, p) => toWorld(Q, ...p).map(r3), json = JSON.stringify, title = a => a.name_en || a.name_dv || (a.plot_number ? `Plot ${a.plot_number}` : 'Unnamed plot');
const off = (P, Q) => Math.max(...P.map(p => onEdge(Q, ...p).d)), boxOf = P => P.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e12, 1e12, -1e12, -1e12]);
const shapesOf = (q, id) => q(`SELECT a.id,a.name_en,a.name_dv,a.plot_number,s.points,s.fill FROM plot_shapes s JOIN addresses a ON a.id=s.address_id WHERE a.drawing_id=$1 AND s.map_version_id=${CURRENT}`, [id]);

// What the file changes, before anything is saved. f: the row of map_files, r: what mapscan.js read. P: where the map lies now.
// first: the plots that were read from the same file as it was downloaded. Reading a drawing twice at another size never finds exactly the same,
// so only what differs between the two files is a change. Without it the file is compared with the map itself.
export async function compare(q, f, r, P, first) {
  const D = (await q('SELECT * FROM drawings WHERE location_id=$1 ORDER BY id', [f.location_id])).filter(d => f.drawings.some(x => x.id === d.id)); if (!D.length) return null;
  for (const d of D) { d.sheet = mul(inv(f.drawings.find(x => x.id === d.id).place), f.place); d.T = mul(d.q, d.sheet); d.first = []; d.S = (await shapesOf(q, d.id)).map(s => ({ ...s, b: boxOf(s.points) })); d.plots = []; }
  // Every plot and line goes to the drawing whose plots are closest.
  const nearest = p => { let b = null, bd = 1e12; for (const d of D) { const [x, y] = toWorld(d.T, ...p); for (const s of d.S) { const n = Math.hypot(Math.max(s.b[0] - x, 0, x - s.b[2]), Math.max(s.b[1] - y, 0, y - s.b[3])); if (n < bd) { bd = n; b = d; if (!n) return d; } } } return b ?? D[0]; };
  r.plots.forEach((o, i) => { const b = boxOf(o.points), d = nearest([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]); d.plots.push({ ...o, no: i, points: o.points.map(p => at(d.T, p)) }); }); for (const o of first ?? []) { const b = boxOf(o.points), d = nearest([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]); d.first.push({ ...o, points: o.points.map(p => at(d.T, p)) }); }
  const near = 1.3 / metresPerUnit(P); for (const d of D) {
    const { old, kept } = await wholeAgain(q, d.S, d.plots), by = new Map(old.map(o => [o.id, o])), like = (a, b, n) => off(b, a) < n && off(a, b) < n; d.kept = kept; d.by = by; d.stay = [];
    if (first) {
      // The same plot in both files: nothing happened to it. When the map does not know it, it is only a gap between plots.
      const m0 = match(old, d.first), mm = match(d.first.map((o, i) => ({ id: i, points: o.points })), d.plots), same = new Map([...mm.byNew].filter(([i, j]) => like(d.first[j].points, d.plots[i].points, near / 2))), know = new Set([...same.values()].map(j => m0.byNew.get(j)).filter(Boolean));
      const left = d.plots.map((_, i) => i).filter(i => !same.has(i)), B = left.map(i => boxOf(d.plots[i].points)), meets = o => { const b = boxOf(o.points); return B.some(c => c[0] < b[2] && c[2] > b[0] && c[1] < b[3] && c[3] > b[1]); }, lost = new Set(m0.gone), rest = old.filter(o => !know.has(o.id) && !(lost.has(o.id) && !meets(o))), m = match(rest, left.map(i => d.plots[i]));
      d.stay = old.filter(o => !know.has(o.id) && !rest.includes(o)); const keep = d.plots.map((_, i) => i).filter(i => !same.has(i) || m0.byNew.has(same.get(i))), no = new Map(keep.map((i, n) => [i, n])); d.plots = keep.map(i => d.plots[i]);
      d.m = { byNew: new Map([...[...same].filter(([, j]) => m0.byNew.has(j)).map(([i, j]) => [no.get(i), m0.byNew.get(j)]), ...[...m.byNew].map(([i, id]) => [no.get(left[i]), id])]), unsure: new Set([...m.unsure].map(i => no.get(left[i]))), gone: m.gone }; d.same = new Set([...same].filter(([, j]) => m0.byNew.has(j)).map(([i]) => no.get(i)));
    } else { d.m = match(old, d.plots); d.same = new Set([...d.m.byNew].filter(([i, id]) => like(by.get(id).points, d.plots[i].points, near)).map(([i]) => i)); }
    d.gone = d.m.gone.map(id => by.get(id));
  }
  const all = k => D.flatMap(k); return { D, nearest, sum: { again: true, same: all(d => [...d.same]).length + all(d => d.stay).length, changed: all(d => [...d.m.byNew.keys()].filter(i => !d.same.has(i))).length, fresh: all(d => d.plots.filter((_, i) => !d.m.byNew.has(i))).length, gone: all(d => d.gone).length, goneNames: all(d => d.gone.filter(a => a.name_en || a.name_dv).map(title)).slice(0, 80), unsure: all(d => [...d.m.unsure].map(i => title(d.by.get(d.m.byNew.get(i))))).slice(0, 80), empty: D.filter(d => !d.plots.length).map(d => d.name) } };
}

export async function keepOld(t, d, user) {
  const back = inv(d.q); await t('INSERT INTO drawing_versions(drawing_id,file_name,data,shapes,splits,added_by) VALUES($1,$2,$3,$4,$5,$6)', [d.id, d.file_name, json(d.data), json((await shapesOf(t, d.id)).map(s => ({ id: s.id, p: s.points.map(p => at(back, p)), f: s.fill }))), json(await splits(t, d.id)), user?.id ?? null]);
  await t('DELETE FROM drawing_versions WHERE drawing_id=$1 AND id NOT IN (SELECT id FROM drawing_versions WHERE drawing_id=$1 ORDER BY id DESC LIMIT 12)', [d.id]);
}
const splits = async (t, id) => (await t('SELECT s.id FROM block_splits s JOIN addresses a ON a.id=s.address_id WHERE s.joined_at IS NULL AND a.drawing_id=$1 ORDER BY s.id', [id])).map(s => s.id);

// Green that people may cross (e: 2, the shore and beside a main road) comes back from a file as plain green. It is known by where it lies.
const reach9 = l => { const N = (l.d.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number), m = l.m ?? [1, 0, 0, 1, 0, 0], b = [1e12, 1e12, -1e12, -1e12]; for (let i = 1; i < N.length; i += 2) { const x = m[0] * N[i - 1] + m[2] * N[i] + m[4], y = m[1] * N[i - 1] + m[3] * N[i] + m[5]; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return b; };
function crossed(was, L) { const O = (was ?? []).filter(l => l.e === 2).map(reach9); if (O.length) for (const l of L) if (l.f && l.e === 1) { const b = reach9(l); if (O.some(o => o.every((v, i) => Math.abs(v - b[i]) < 6))) l.e = 2; } }

export async function change(t, f, r, P, { name, names, user, groundOf, first }) {
  await t('LOCK TABLE map_versions IN EXCLUSIVE MODE'); await t('SELECT id FROM drawings WHERE location_id=$1 FOR UPDATE', [f.location_id]); const { D, nearest } = await compare(t, f, r, P, first); let next = await lastNo(t);
  // Lines of the file, in the numbers of their own drawing.
  const lines = new Map(D.map(d => [d.id, []])), I = [1, 0, 0, 1, 0, 0]; for (const l of r.background.lines) {
    const n = /-?[\d.]+(?:e[-+]?\d+)?[\s,]+-?[\d.]+/i.exec(l.d)?.[0].split(/[\s,]+/).map(Number); if (!n) continue; const m = l.m ?? I, d = nearest([m[0] * n[0] + m[2] * n[1] + m[4], m[1] * n[0] + m[3] * n[1] + m[5]]), Q = d.sheet, M = [Q.a * m[0] - Q.b * m[1], Q.b * m[0] + Q.a * m[1], Q.a * m[2] - Q.b * m[3], Q.b * m[2] + Q.a * m[3], ...toWorld(Q, m[4], m[5])], plain = M.every((v, i) => Math.abs(v - I[i]) < (i > 3 ? 5e-3 : 1e-5)), { m: _, ...o } = l;
    lines.get(d.id).push({ ...o, ...(l.w && { w: r3(l.w * Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2]))) }), ...(!plain && { m: M.map(v => +v.toPrecision(10)) }) });
  }
  for (const d of D) {
    await keepOld(t, d, user); const S = d.plots.map((o, i) => { const id = d.m.byNew.get(i); return { ...o, id: id ?? idOf(++next), fresh: !id, same: d.same.has(i), points: d.same.has(i) ? d.by.get(id).points : o.points }; }), N = S.filter(s => s.fresh), K = S.filter(s => !s.fresh && (s.en || s.dv)), k = sizeOf(d.T); S.push(...d.stay.map(o => ({ id: o.id, points: o.points }))); const again = partsAgain(S, d.kept); S.push(...again.add);
    await t('INSERT INTO addresses(id,name_en,name_dv,is_address,location_id,drawing_id) SELECT x.*,$5,$6 FROM unnest($1::text[],$2::text[],$3::text[],$4::bool[]) x', [N.map(s => s.id), N.map(s => s.en), N.map(s => s.dv), N.map(s => !!(s.en || s.dv) || !s.ring && s.area * k * k < 4500), f.location_id, d.id]);
    await t(`UPDATE addresses a SET name_en=${names ? 'coalesce(x.en,a.name_en)' : 'coalesce(a.name_en,x.en)'},name_dv=${names ? 'coalesce(x.dv,a.name_dv)' : 'coalesce(a.name_dv,x.dv)'} FROM unnest($1::text[],$2::text[],$3::text[]) AS x(id,en,dv) WHERE a.id=x.id`, [K.map(s => s.id), K.map(s => s.en), K.map(s => s.dv)]);
    await t(`DELETE FROM plot_shapes s USING addresses a WHERE a.id=s.address_id AND a.drawing_id=$1 AND s.map_version_id=${CURRENT}`, [d.id]);
    await t(`INSERT INTO plot_shapes(map_version_id,address_id,points,fill) SELECT ${CURRENT},a,p::jsonb,f FROM unnest($1::text[],$2::text[],$3::text[]) AS x(a,p,f)`, [S.map(s => s.id), S.map(s => json(s.points)), S.map(s => d.S.find(o => o.id === s.id)?.fill ?? s.fill ?? '#ffffff')]); await again.save(t, null);
    // Texts of the drawing stay, texts that were written in the file come along.
    const here = new Set(S.map(s => s.id)), byNo = new Map(S.filter(s => s.no !== undefined).map(s => [s.no, s])), old = d.data.texts.filter(x => !x.id || here.has(x.id)), fresh = r.background.texts.filter(x => x.p >= 0 ? byNo.has(x.p) && !old.some(o => o.id === byNo.get(x.p).id && o.t === x.t) : nearest([x.x, x.y]) === d).map(({ p, ...x }) => { const [X, Y] = at(d.sheet, [x.x, x.y]); return { ...x, x: X, y: Y, a: r3(x.a + turnOf(d.sheet)), s: r3(x.s * sizeOf(d.sheet)), ...(p >= 0 && { id: byNo.get(p).id }) }; });
    const back = inv(d.q), L = lines.get(d.id); crossed(d.data.lines, L); d.data = { ...d.data, lines: L, texts: [...old, ...fresh], ground: groundOf(S.map(s => s.points.map(p => at(back, p))), L, metresPerUnit(d.place, d.width / 2, d.height / 2)) }; await t('UPDATE drawings SET data=$2,file_name=$3 WHERE id=$1', [d.id, json(d.data), name]);
  } return D.map(d => d.id);
}

// An older drawing comes back. The one of now is kept too.
export async function older(t, need, d, v, user, host) {
  const now = await splits(t, d.id), back = v.splits.filter(id => !now.includes(id)), off = now.filter(id => !v.splits.includes(id)), hand = (await t('SELECT 1 FROM map_edits WHERE drawing_id=$1 AND at>=$2 LIMIT 1', [d.id, v.added_at])).length > 0; if (back.length + off.length) need(hand && (await t('SELECT s.id FROM block_splits s WHERE id=ANY($1) AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(s.parts) p WHERE NOT EXISTS(SELECT 1 FROM addresses WHERE id=p->>\'id\' AND place_id IS NULL))', [back])).length === back.length, 'A block was split or joined since then. Undo that first.', 409); await keepOld(t, d, user); await t(`DELETE FROM plot_shapes s USING addresses a WHERE a.id=s.address_id AND a.drawing_id=$1 AND s.map_version_id=${CURRENT}`, [d.id]);
  await t(`INSERT INTO plot_shapes(map_version_id,address_id,points,fill) SELECT ${CURRENT},x.a,x.p::jsonb,x.f FROM unnest($1::text[],$2::text[],$3::text[]) AS x(a,p,f) JOIN addresses a ON a.id=x.a`, [v.shapes.map(s => s.id), v.shapes.map(s => json(s.p.map(p => at(d.q, p)))), v.shapes.map(s => s.f)]); await t('UPDATE drawings SET data=$2,file_name=$3 WHERE id=$1', [d.id, json(v.data), v.file_name]); await t('UPDATE block_splits SET joined_at=NULL WHERE id=ANY($1)', [back]); await t('UPDATE block_splits SET joined_at=now() WHERE id=ANY($1)', [off]); await namesAgain(t, host, user); await t('DELETE FROM drawing_versions WHERE id=$1', [v.id]);
}
