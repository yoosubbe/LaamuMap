// Which reader takes which meters in a month, from an Excel sheet.
import { readSheet, can, at, whereSql, workbook, norm, far } from './kit.js';
import { monthOf } from './readings.js';
import { column, listIsland, here, LOC, readersSql } from './island.js';
export function listRoutes({ on, need, str, q, tx, log }) {
  const month = v => { v = String(v || monthOf()); need(/^20\d\d-(0[1-9]|1[0-2])$/.test(v), 'Choose a month.'); return v + '-01'; };
  const readers = user => q(`SELECT id::int,username FROM users WHERE ${readersSql(user)} OR id=$1 AND may_somewhere(id,'read') ORDER BY lower(username)`, [user.id]);
  // Nobody gets a house on an island where they may not read.
  const allowed = async (t, L) => need(!(await t(`SELECT 1 FROM unnest($1::bigint[],$2::bigint[]) x(u,id) JOIN meters m ON m.id=x.id WHERE NOT may(x.u,'read',${LOC}) LIMIT 1`, [L.map(x => x[0]), L.map(x => x[1])])).length, 'One of these people cannot enter readings on this island. Check their rights first.');
  // Lists that came from paper keep their name when houses are added or taken out.
  const names = (t, M, U, own) => t("SELECT user_id::int u,meter_id::int m,name,taken_from f,pos FROM reading_lists WHERE month=$1 AND user_id=ANY($2) AND own=$3 AND name<>''", [M, U, own]);
  const rename = (t, M, W, own) => W.length && t('UPDATE reading_lists l SET name=x.n,taken_from=x.f,pos=x.p FROM unnest($2::bigint[],$3::bigint[],$4::text[],$5::text[],$6::int[]) x(u,m,n,f,p) WHERE l.month=$1 AND l.user_id=x.u AND l.meter_id=x.m AND l.own=$7', [M, W.map(x => x.u), W.map(x => x.m), W.map(x => x.name), W.map(x => x.f), W.map(x => x.pos), own]);
  const title = a => a.en || a.dv || (a.n ? `Plot ${a.n}` : a.id);
  on('POST', 'lists/preview', at(['assign', 'meter-reading.mylist']), async ({ url, user, body }) => {
    const boss = can(user, 'assign', 'any'); let G; try { G = await readSheet(body); } catch { need(false, 'This file could not be read. Save it as an Excel workbook (.xlsx).'); }
    need(G.length, 'The first sheet is empty.'); need(G.length <= 10000, 'Use a file with at most 10,000 rows.');
    const text = v => str(v instanceof Date ? v.toISOString().slice(0, 10) : v, 300), key = v => text(v).toLowerCase().replace(/[.:]$/, '');
    const HOUSE = ['house', 'address', 'name', 'english name', 'dhivehi name', 'english', 'dhivehi', 'plot', 'plot number', 'plot no', 'meter number', 'meter no', 'meter'], WHO = ['reader', 'person', 'username', 'user', 'read by'];
    let head = G[0].map(key), H = head.map((h, i) => HOUSE.includes(h) ? i : -1).filter(i => i >= 0), W = head.findIndex(h => WHO.includes(h)), first = 1;
    if (!H.length) { H = [0]; first = 0; W = -1; } // A sheet with only names and no first row
    H.sort((a, b) => HOUSE.indexOf(head[a]) - HOUSE.indexOf(head[b]));
    const A = await q(`SELECT a.id,a.name_en en,a.name_dv dv,a.plot_number n,${await column(q)} i FROM addresses a WHERE a.place_id IS NULL AND ${whereSql(user, boss ? 'assign' : 'meter-reading.mylist', 'a.location_id')}`), island = await listIsland(q, user, boss ? 'assign' : 'meter-reading.mylist'), Near = A.filter(a => a.i === island), Mt = await q(`SELECT id::int,address_id a,meter_number no FROM meters m WHERE active AND address_id IS NOT NULL AND ${here(user, boss ? 'assign' : 'meter-reading.mylist')} ORDER BY id`);
    const by = new Map(), add = (k, v) => { if (k) { const L = by.get(k) ?? []; if (!L.includes(v)) L.push(v); by.set(k, L); } }, of = new Map(), P = await readers(user);
    for (const m of Mt) of.set(m.a, [...of.get(m.a) ?? [], m.id]); for (const a of A) { a.k = [norm(a.en), norm(a.dv)]; if (a.i === island) a.k.forEach(k => add(k, a.id)); }
    const plots = new Map(); for (const a of Near) if (a.n) plots.set(norm(a.n), [...plots.get(norm(a.n)) ?? [], a.id]); const nums = new Map(Mt.map(m => [norm(m.no), m])), name = new Map(A.map(a => [a.id, a]));
    const only = url.searchParams.get('u') === 'me' ? Number(user.id) : Number(url.searchParams.get('u')) || null, me = P.find(p => p.id === Number(user.id)), rows = [];
    G.slice(first).forEach((r, i) => {
      const words = H.map(c => text(r[c])).filter(Boolean); if (!words.length) return; const o = { row: i + first + 1, text: words[0] };
      // The first column that leads to a house counts. A second one can decide between houses with the same name.
      let ids = null, meters = null; for (const w of words) { const k = norm(w), m = nums.get(k); if (m) { ids = [m.a]; meters = [m.id]; break; } const L = by.get(k) ?? plots.get(k); if (L) { const both = ids && L.filter(x => ids.includes(x)); ids = both?.length ? both : ids ?? L; if (ids.length === 1) break; } }
      if (!ids) { o.problem = 'notfound'; const k = norm(words[0]); o.maybe = k.length > 2 ? Near.map(a => [Math.min(...a.k.filter(Boolean).map(x => far(k, x)), 9), a]).filter(x => x[0] <= Math.min(2, Math.floor(k.length / 3))).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, a]) => ({ id: a.id, title: title(a) })) : []; }
      else if (ids.length > 1) { o.problem = 'many'; o.maybe = ids.slice(0, 12).map(id => ({ id, title: `${title(name.get(id))}${name.get(id).n ? `, plot ${name.get(id).n}` : ''}`, meters: of.get(id)?.length ?? 0 })); }
      else { o.a = ids[0]; o.title = title(name.get(ids[0])); o.meters = meters ?? of.get(ids[0]) ?? []; if (!o.meters.length) o.problem = 'nometer'; }
      if (!boss) o.user = me?.id; else if (only) o.user = P.find(p => p.id === only)?.id; else { o.who = W >= 0 ? text(r[W]) : ''; o.user = P.find(p => p.username.toLowerCase() === o.who.toLowerCase())?.id; }
      rows.push(o);
    });
    need(rows.length, 'No rows with a house were found.'); need(rows.length <= 6000, 'Use a file with fewer rows.');
    return { rows, readers: boss ? P : undefined, column: W >= 0, metersOf: Object.fromEntries([...new Set(rows.flatMap(r => (r.maybe ?? []).map(x => x.id)))].map(id => [id, of.get(id) ?? []])) };
  }, true);
  on('POST', 'lists/save', at(['assign', 'meter-reading.mylist']), ({ user, body }) => tx(async t => {
    // A personal list belongs to its reader alone. It never touches the lists that were given.
    const M = month(body.month), boss = can(user, 'assign', 'any') && !body.own, rows = (Array.isArray(body.rows) ? body.rows : []).slice(0, 20000), L = new Map();
    for (const r of rows) { const u = Number(r.user), m = Number(r.meter); need(Number.isSafeInteger(u) && Number.isSafeInteger(m), 'Bad request.'); need(!L.has(m) || L.get(m) === u, 'One meter is given to two people. Check the lists again.'); L.set(m, u); }
    need(L.size, 'There is nothing to save.'); const U = [...new Set(L.values())];
    if (!boss) { need(can(user, 'meter-reading.mylist', 'any'), 'Your account does not have the right to do this.', 403); need(U.length === 1 && U[0] === Number(user.id), 'You can only make your own list.', 403); }
    need((await t('SELECT 1 FROM meters WHERE id=ANY($1) AND active', [[...L.keys()]])).length === L.size, 'One of these meters is no longer in use. Upload the file again.', 409);
    if (boss) need(!(await t(`SELECT 1 FROM meters m WHERE id=ANY($1) AND NOT coalesce(${here(user, 'assign')},false) LIMIT 1`, [[...L.keys()]])).length, 'Your account does not have the right to do this on this island.', 403); await allowed(t, [...L].map(([m, u]) => [u, m]));
    const was = await names(t, M, U, !boss); await t('DELETE FROM reading_lists WHERE month=$1 AND user_id=ANY($2) AND own=$3' + (boss ? ` AND meter_id IN (SELECT id FROM meters m WHERE ${here(user, 'assign')})` : ''), [M, U, !boss]); if (boss) await t('DELETE FROM reading_lists WHERE month=$1 AND meter_id=ANY($2) AND NOT own', [M, [...L.keys()]]);
    await t('INSERT INTO reading_lists(month,user_id,meter_id,given_by,own) SELECT $1,u,m,$4,$5 FROM unnest($2::bigint[],$3::bigint[]) x(u,m)', [M, [...L.values()], [...L.keys()], user.id, !boss]); await rename(t, M, was, !boss);
    await log(t, user, boss ? 'Reading lists saved' : 'Own reading list saved', `${M.slice(0, 7)}, ${L.size} meters, ${U.length} ${U.length === 1 ? 'person' : 'people'}`); return { meters: L.size, people: U.length };
  }));
  on('GET', 'lists', at('assign'), async ({ user, url }) => {
    const M = month(url.searchParams.get('m'));
    const people = await q(`SELECT u.id::int,u.username,g.username by,count(l.meter_id)::int meters,count(DISTINCT m.address_id)::int houses,count(c.meter_id)::int done FROM users u LEFT JOIN (reading_lists l JOIN meters m ON m.id=l.meter_id AND m.active AND m.address_id IS NOT NULL AND ${here(user, 'assign')}) ON l.user_id=u.id AND l.month=$1 AND NOT l.own LEFT JOIN users g ON g.id=l.given_by
      LEFT JOIN (SELECT DISTINCT meter_id FROM counted WHERE month=$1) c ON c.meter_id=l.meter_id WHERE ${readersSql(user, 'u.id')} GROUP BY u.id,u.username,g.username ORDER BY lower(u.username)`, [M]);
    const merged = []; for (const p of people) { const o = merged.find(x => x.id === p.id); if (o) { o.meters += p.meters; o.houses += p.houses; o.done += p.done; } else merged.push(p); }
    const [{ free }] = await q(`SELECT count(DISTINCT address_id)::int free FROM meters m WHERE active AND address_id IS NOT NULL AND ${here(user, 'assign')} AND NOT EXISTS(SELECT 1 FROM reading_lists l WHERE l.meter_id=m.id AND l.month=$1 AND NOT l.own)`, [M]);
    const own = new Map((await q(`SELECT l.user_id::int u,count(DISTINCT m.address_id)::int n FROM reading_lists l JOIN meters m ON m.id=l.meter_id WHERE l.own AND l.month=$1 AND ${here(user, 'assign')} GROUP BY 1`, [M])).map(x => [x.u, x.n])); for (const p of merged) p.own = own.get(p.id) ?? 0;
    const N = await q(`SELECT l.user_id::int u,l.own,l.name,l.taken_from from_,count(*)::int n,count(c.meter_id)::int done FROM reading_lists l JOIN meters m ON m.id=l.meter_id AND m.active AND m.address_id IS NOT NULL LEFT JOIN (SELECT DISTINCT meter_id FROM counted WHERE month=$1) c ON c.meter_id=l.meter_id WHERE l.month=$1 AND l.name<>'' AND ${here(user, 'assign')} GROUP BY 1,2,3,4 ORDER BY 3`, [M]); for (const p of merged) p.lists = N.filter(x => x.u === p.id).map(({ u, from_, ...x }) => ({ ...x, from: from_ }));
    return { month: M.slice(0, 7), people: merged, free };
  });
  on('GET', 'lists/(\\d+)', at('assign'), async ({ user, url, m }) => q(`SELECT m.id::int,m.kind,m.label,m.meter_number no,a.id a,a.name_en en,a.name_dv dv,a.plot_number n,EXISTS(SELECT 1 FROM counted c WHERE c.meter_id=m.id AND c.month=$2) done,(SELECT value::float FROM counted c WHERE c.meter_id=m.id AND c.month<$2 ORDER BY c.month DESC,(c.status='accepted') DESC,c.taken_at DESC LIMIT 1) last FROM reading_lists l JOIN meters m ON m.id=l.meter_id JOIN addresses a ON a.id=m.address_id WHERE l.user_id=$1 AND l.month=$2 AND NOT l.own AND ${here(user, 'assign')} ORDER BY a.name_en NULLS LAST,a.id,m.kind,m.id`, [m[1], month(url.searchParams.get('m'))]));
  on('PUT', 'lists/(\\d+)', at('assign'), ({ user, m, body }) => tx(async t => {
    const M = month(body.month), [u] = await t('SELECT username FROM users WHERE id=$1', [m[1]]); need(u, 'Not found.', 404); const a = body.address ? String(body.address) : null;
    const r = await t(`DELETE FROM reading_lists l USING meters m WHERE m.id=l.meter_id AND l.user_id=$1 AND l.month=$2 AND NOT l.own AND ${here(user, 'assign')} AND ($3::text IS NULL OR m.address_id=$3) RETURNING 1`, [m[1], M, a]); await log(t, user, a ? 'House taken off a reading list' : 'Reading list removed', `${u.username}, ${M.slice(0, 7)}`); return { removed: r.length };
  }));
  on('POST', 'lists/copy', at('assign'), ({ user, body }) => tx(async t => {
    const to = month(body.month), from = month(body.from); need(to !== from, 'Choose another month.');
    const r = await t(`INSERT INTO reading_lists(month,user_id,meter_id,given_by,name,pos) SELECT $1,l.user_id,l.meter_id,$3,l.name,l.pos FROM reading_lists l JOIN meters m ON m.id=l.meter_id AND m.active JOIN users u ON u.id=l.user_id AND may(u.id,'read',${LOC}) WHERE l.month=$2 AND NOT l.own AND ${here(user, 'assign')} AND NOT EXISTS(SELECT 1 FROM reading_lists x WHERE x.month=$1 AND x.meter_id=l.meter_id AND NOT x.own) AND ($4::bigint IS NULL OR l.user_id=$4) ON CONFLICT DO NOTHING RETURNING 1`, [to, from, user.id, Number(body.user) || null]);
    need(r.length, `There is nothing to copy from ${from.slice(0, 7)}.`); await log(t, user, 'Reading lists copied', `${from.slice(0, 7)} to ${to.slice(0, 7)}`); return { copied: r.length };
  }));
  // The reader's own list, chosen on the map.
  on('PUT', 'lists/own', at('read'), ({ user, body }) => tx(async t => {
    const M = month(body.month), ids = [...new Set((Array.isArray(body.meters) ? body.meters : []).map(Number))]; need(ids.length <= 6000 && ids.every(Number.isSafeInteger), 'Bad request.'); need((await t('SELECT 1 FROM meters WHERE id=ANY($1) AND active', [ids])).length === ids.length, 'One of these meters is no longer in use. Open the list again.', 409); await allowed(t, ids.map(m => [user.id, m]));
    const was = await names(t, M, [user.id], true); await t('DELETE FROM reading_lists WHERE month=$1 AND user_id=$2 AND own', [M, user.id]); if (ids.length) await t('INSERT INTO reading_lists(month,user_id,meter_id,given_by,own) SELECT $1,$2,m,$2,true FROM unnest($3::bigint[]) m', [M, user.id, ids]); await rename(t, M, was, true); await log(t, user, ids.length ? 'Own reading list saved' : 'Own reading list removed', `${M.slice(0, 7)}, ${ids.length} meters`); return { meters: ids.length };
  }));
  on('POST', 'lists/own/copy', at('read'), ({ user, body }) => tx(async t => {
    const to = month(body.month), from = month(body.from); need(to !== from, 'Choose another month.'); const r = await t(`INSERT INTO reading_lists(month,user_id,meter_id,given_by,own,name,taken_from,pos) SELECT $1,l.user_id,l.meter_id,$3,true,l.name,l.taken_from,l.pos FROM reading_lists l JOIN meters m ON m.id=l.meter_id AND m.active WHERE l.month=$2 AND l.user_id=$3 AND l.own AND ${here(user, 'read')} AND NOT EXISTS(SELECT 1 FROM meter_reading_asks k JOIN users f ON f.id=k.from_user WHERE k.month=$2 AND k.to_user=$3 AND k.state='accepted' AND f.username=l.taken_from AND l.meter_id=ANY(k.meters)) ON CONFLICT DO NOTHING RETURNING 1`, [to, from, user.id]);
    need(r.length, `Your own list of ${from.slice(0, 7)} has nothing new to copy.`); await log(t, user, 'Own reading list copied', `${from.slice(0, 7)} to ${to.slice(0, 7)}`); return { copied: r.length };
  }));
  on('GET', 'lists/example.xlsx', at('assign'), async ({ user, res }) => {
    const A = await q(`SELECT DISTINCT a.name_en en FROM addresses a JOIN meters m ON m.address_id=a.id AND m.active WHERE a.name_en IS NOT NULL AND ${here(user, 'assign')} ORDER BY 1 LIMIT 6`), P = await readers(user), N = A.length ? A.map(a => a.en) : ['Autumn Villa', 'Redbee', 'Ithaa'];
    const b = workbook('Lists', ['House', 'Reader'], N.map((n, i) => [n, P.length ? P[i % P.length].username : 'reader01']), [28, 20]);
    res.writeHead(200, { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="Reading lists example.xlsx"', 'Cache-Control': 'no-store' }); res.end(b); return res;
  });
}
