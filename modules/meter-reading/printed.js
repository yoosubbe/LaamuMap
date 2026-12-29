// The printed lists of all meters, as PDF: electricity, water and net meters. Every meter goes to its house, and keeps the name it has on the list.
import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { can, at as for9, norm, houses, businesses, PLACED } from './kit.js';
import { monthOf } from './readings.js';
import { column, listIsland, here, islands } from './island.js';
import { phoneOf, moveTo, EDIT } from './meters.js';
import { splitAddress, dateOf, reading, mnum } from './prelist.js';
import { matcher, ways } from './match.js';
const KINDS = ['electricity', 'water', 'net'], loud = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9-]/g, '');

/* ---------- reading the PDF ---------- */
const run = (data, dir) => { const id = randomUUID(), a = path.join(dir, id + '.pdf'), b = path.join(dir, id + '.json'); fs.writeFileSync(a, data); return new Promise((ok, no) => { const c = fork(path.join(import.meta.dirname, 'pdf', 'read.mjs'), [a, b], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'], execArgv: [] }), t = setTimeout(() => c.kill('SIGKILL'), 60000); c.on('error', () => { clearTimeout(t); no(Error('start')); }); c.on('exit', () => { clearTimeout(t); try { const r = JSON.parse(fs.readFileSync(b, 'utf8')); r.rows ? ok(r) : no(Error(r.error)); } catch { no(Error('stopped')); } }); }).finally(() => { for (const f of [a, b]) fs.rmSync(f, { force: true }); }); };
export async function readPrinted(data, dir, need) {
  let r; try { r = await run(data, dir); } catch (e) { console.error('A list as PDF:', e.message); need(false, 'This PDF could not be read. Save it again from the program it comes from.'); }
  // Paper that was scanned to a PDF: the pages come back as photos, and go the way of photos.
  if (r.pages?.length) return { pages: r.pages };
  need(r.words, 'This PDF has only pictures in it. Take photos of the pages instead.'); need(r.rows.length, 'No meters were found in this PDF. Use the "Pre Reading List".');
  const kind = /net\s*meter/i.test(r.title) ? 'net' : /water/i.test(r.title) ? 'water' : 'electricity';
  const rows = r.rows.map(x => { let type = x.type.toUpperCase(), addr = x.addr; if (!type && /\bSTELCO\b/.test(addr)) { type = 'STELCO'; addr = addr.replace(/\s*\bSTELCO\b/, ''); } return { n: x.n, sub: x.sub.replace(/\D/g, ''), ...splitAddress(addr), type, no: loud(x.no), date: dateOf(x.date), last: reading(x.last) }; });
  return { pdf: kind, title: r.title, rows, missing: r.total && r.total !== rows.length ? r.total - rows.length : 0 };
}

/* ---------- a list name finds its house ---------- */
const shopFor = (B, name) => { const W = ways(name).map(norm); return B.find(b => [norm(b.en), norm(b.dv)].some(k => k && W.includes(k))); };
// Everything of the house "from", which has no place on the map, goes to the house "to". The name on the map stays as it is, also when there is none.
async function bind(t, user, from, to, name) {
  const L = (await t('SELECT id::int FROM meters WHERE address_id=$1 AND active ORDER BY kind,id', [from])).map(x => x.id); await moveTo(t, L, to); await t('UPDATE meters SET address_id=$2 WHERE address_id=$1', [from, to]);
  const B = await businesses.list(t, to); if (B.length) for (const m of await t('SELECT id,list_name FROM meters WHERE id=ANY($1) AND business IS NULL AND list_name IS NOT NULL', [L])) { const b = shopFor(B, m.list_name); if (b) await t('UPDATE meters SET business=$2 WHERE id=$1', [m.id, b.id]); }
  await t('UPDATE house_names SET address_id=$2 WHERE address_id=$1', [from, to]); await houses.alias(t, to, name);
  // The house from the list was only a place to wait. When someone gave it more than meters, it stays.
  if (!(await t('SELECT 1 FROM address_details WHERE address_id=$1 UNION ALL SELECT 1 FROM businesses WHERE address_id=$1 UNION ALL SELECT 1 FROM house_photos WHERE address_id=$1 UNION ALL SELECT 1 FROM plot_shapes WHERE address_id=$1 LIMIT 1', [from])).length) await houses.remove(t, user, from);
  return L.length;
}
const waiting = async t => t(`SELECT a.id,${await column(t)} i,coalesce(a.name_en,a.name_dv) AS name,count(*) FILTER (WHERE m.kind='electricity')::int e,count(*) FILTER (WHERE m.kind='water')::int w,max(m.phone) phone,min(m.meter_number) no FROM addresses a JOIN meters m ON m.address_id=a.id AND m.active WHERE a.place_id IS NULL AND NOT ${PLACED} AND coalesce(a.name_en,a.name_dv) IS NOT NULL GROUP BY a.id HAVING bool_or(m.list_name IS NOT NULL) ORDER BY lower(coalesce(a.name_en,a.name_dv)),a.id`);
// One matcher for every island that has names waiting.
async function matchers(t, W) { const M = new Map(); for (const i of new Set(W.map(w => w.i))) M.set(i, await matcher(t, i)); return M; }
// When a house on the map got the name of meters that wait, they go there by themselves. More than one house, or only almost the same: a person looks.
export async function settle(t, user = null) {
  const W = await waiting(t); if (!W.length) return []; const M = await matchers(t, W), done = [];
  for (const w of W) { const L = M.get(w.i).same(w.name); if (L.length === 1) done.push([w.name, await bind(t, user, w.id, L[0], w.name)]); }
  return done;
}

export function printedRoutes({ on, need, str, q, tx, log, changed }) {
  const NO = 'Your account does not have the right to do this.', full = (u, isle) => can(u, 'prelist', isle) && can(u, 'addmeters', isle), lock = t => t('SELECT pg_advisory_xact_lock(1900)');
  const lists = body => { const L = (Array.isArray(body.lists) ? body.lists : []).slice(0, 3); need(L.length && L.reduce((s, l) => s + (l.rows?.length ?? 0), 0) <= 9000, 'No meters were found in this list.'); return KINDS.flatMap(k => L.filter(l => l.kind === k)).map(l => ({ kind: l.kind, title: str(l.title, 80), rows: (Array.isArray(l.rows) ? l.rows : []).map((r, i) => { const type = str(r.type, 10).toUpperCase(); return { n: Number(r.n) > 0 ? Math.floor(+r.n) : i + 1, sub: str(r.sub, 20).replace(/\D/g, ''), name: str(r.name, 200), phone: phoneOf(str(r.phone, 20)) || null, ph: [1, 3].includes(+r.ph) ? +r.ph : null, type: /^[A-Z][A-Z0-9-]*$/.test(type) ? type : null, no: loud(str(r.no, 40)), date: dateOf(str(r.date, 12)), last: reading(str(r.last, 20)) }; }).filter(r => r.no.length > 2) })); };
  // Which meter and which house every row means. Nothing is saved here.
  async function plan(t, L, user) {
    // Someone with rights on some islands: the meters of the others stay as they are, only their numbers are taken.
    const island = await listIsland(t, user, 'prelist'); need(full(user, island), NO, 403);
    const M = await matcher(t, island), all = await t(`SELECT id::int,address_id a,kind,meter_number no,sub,net,coalesce(${here(user, 'prelist')} AND ${here(user, 'addmeters')},false) mine FROM meters m WHERE active ORDER BY id`), Mt = all.filter(m => m.mine || !m.a), bySub = new Map(), byNo = new Map(), home = new Map(); for (const m of Mt) { byNo.set(m.kind + mnum(m.no), m); if (m.sub) { const k = m.kind + m.sub, S = bySub.get(k); S ? S.push(m) : bySub.set(k, [m]); if (m.a) home.set(m.sub, m.a); } }
    const G = new Map(), group = (key, o) => { let g = G.get(key); if (!g) G.set(key, g = { key, meters: 0, ...o }); return g; }, at = id => { const a = M.of.get(id); return group(id, { id, name: a?.en || a?.dv || '', placed: !!a?.placed }); }, where = new Map(), out = [], net = [], names = new Set(L.flatMap(l => l.rows.map(r => norm(r.name)))), made = new Map(), taken = new Set(all.map(m => m.kind + mnum(m.no))), mine = new Set();
    for (const l of L) if (l.kind !== 'net') {
      const subs = new Set(l.rows.map(r => r.sub)), twice = new Map(); for (const r of l.rows) { const k = mnum(r.no), S = twice.get(k); S ? S.push(r) : twice.set(k, [r]); }
      for (const r of l.rows) {
        const k9 = mnum(r.no), S = (r.sub && bySub.get(l.kind + r.sub) || []).filter(x => !mine.has(x.id)), no = byNo.get(l.kind + k9), two = twice.get(k9), late = two.length > 1 ? [...two].sort((a, b) => (b.date ?? '') < (a.date ?? '') ? -1 : 1)[0] : r, look = []; let m = S.find(x => mnum(x.no) === k9) ?? null, number = r.no;
        // The number is known, and its Sub is not on this list: the app had another Sub, or none.
        if (!m && r === late && no && !mine.has(no.id) && (!no.sub || !subs.has(no.sub))) { m = no; if (no.sub && r.sub) look.push(`Its Sub was ${no.sub} before this list.`); }
        if (!m && S.length === 1) { m = S[0]; if (!m.no.startsWith(r.no + '-')) look.push(`The list has the number ${r.no} for this Sub.`); }
        // One number for two Subs: both meters stay, and someone finds out which one is right.
        if (two.length > 1) look.push(`The list has the number ${r.no} twice. It is also at ${two.find(x => x !== r).name || 'another house'}.`);
        if (m) mine.add(m.id); else { for (let n = 2; r !== late && n === 2 && number === r.no || taken.has(l.kind + mnum(number)); n++) number = `${r.no}-${n}`; if (number !== r.no && two.length < 2) look.push(`Another meter has the number ${r.no} too.`); taken.add(l.kind + mnum(number)); }
        const id = m?.a ?? home.get(r.sub); let g = id ? at(id) : where.get(r.sub);
        if (!g) { const H = M.same(r.name); if (H.length === 1) g = at(H[0]); else { const label = r.name || `No name, Sub ${r.sub || r.no}`, base = ways(label).filter(w => names.has(norm(w))).at(-1) ?? label, k = norm(base), old = M.loose.get(k) ?? M.loose.get(norm(label)); g = old ? at(old) : group('n:' + k, { id: null, name: base, placed: false }); } }
        if (r.sub) where.set(r.sub, g); g.meters++; const x = { l, r, m, g, number, look: look.join(' ') || null }; out.push(x); if (l.kind === 'electricity') made.set(r.sub, x);
      }
    } else for (const r of l.rows) { const x = made.get(r.sub), S = bySub.get('electricity' + r.sub) ?? [], m = x ? null : S.find(m => mnum(m.no) === mnum(r.no)) ?? S[0] ?? byNo.get('electricity' + mnum(r.no)) ?? null; net.push({ r, x, m, look: (x ? mnum(x.r.no) : m && mnum(m.no)) !== mnum(r.no) ? `The net meter list has the number ${r.no}.` : null, found: !!(x || m) }); }
    for (const g of G.values()) g.state = g.placed ? 'same' : M.maybe(g.name).length ? 'like' : 'none';
    return { island, out, net, G: [...G.values()] };
  }
  on('POST', 'printed/check', for9('prelist'), async ({ user, body }) => {
    const L = lists(body), { out, net, G } = await plan(q, L, user), n = k => { const V = G.filter(g => g.state === k && g.meters); return { houses: V.length, meters: V.reduce((s, g) => s + g.meters, 0), names: V.slice(0, 400).map(g => [g.name, g.meters]) }; };
    return { same: n('same'), like: n('like'), none: n('none'), meters: out.length, fresh: out.filter(x => !x.m).length, net: net.length, lost: net.filter(x => !x.found).length, look: out.filter(x => x.look).length + net.filter(x => x.found && x.look).length };
  });
  on('POST', 'printed/save', for9('prelist'), ({ user, body }) => tx(async t => {
    const L = lists(body); await lock(t); const { island, out, net, G } = await plan(t, L, user), now = monthOf(), sum = { meters: out.length, added: 0, readings: 0, waiting: 0, kept: 0, net: 0, lost: 0, look: 0 }, say = 'UPDATE meters SET look=CASE WHEN looked IS DISTINCT FROM $2 THEN $2 END WHERE id=$1 AND look IS DISTINCT FROM $2';
    for (const g of G) if (!g.id && g.meters) g.id = await houses.create(t, g.name, island);
    const have = new Map(), S = new Map(); for (const x of await t('SELECT address_id a,kind,fee,business::int FROM meters WHERE active AND address_id=ANY($1)', [G.map(g => g.id)])) { const V = have.get(x.a); V ? V.push(x) : have.set(x.a, [x]); } for (const b of await businesses.list(t)) { const V = S.get(b.house); V ? V.push(b) : S.set(b.house, [b]); }
    for (const x of out) {
      const { r, l, g } = x, k = l.kind;
      if (x.m) { if (!x.m.a) await moveTo(t, [x.m.id], g.id); await t("UPDATE meters SET sub=coalesce(nullif($2,''),sub),phases=coalesce($3,phases),ctype=coalesce($4,ctype),phone=coalesce(nullif(phone,''),$5),list_name=nullif($6,'') WHERE id=$1", [x.m.id, r.sub, r.ph, r.type, r.phone, r.name]); x.id = x.m.id; }
      else {
        const E = have.get(g.id) ?? [], b = shopFor(S.get(g.id) ?? [], r.name), shop = b ? Number(b.id) : null, same = E.filter(y => y.kind === k && y.business === shop).length, fee = k === 'electricity' && !E.some(y => y.fee);
        [{ id: x.id }] = await t("INSERT INTO meters(address_id,kind,label,meter_number,fee,sub,phases,ctype,phone,business,list_name) VALUES($1,$2,$3,$4,$5,nullif($6,''),$7,$8,$9,$10,nullif($11,'')) RETURNING id::int", [g.id, k, same ? `Meter ${same + 1}` : k === 'water' ? 'Water' : 'Electricity', x.number, fee, r.sub, r.ph, r.type, r.phone, shop, r.name]); E.push({ kind: k, fee, business: shop }); have.set(g.id, E); sum.added++;
      }
    }
    // The last readings of the list. A month that has a reading keeps it.
    const R = new Map(), ok = can(user, 'check', island), I = []; for (const c of await t("SELECT meter_id::int id,to_char(month,'YYYY-MM') AS m,value::float v,status s FROM readings WHERE status<>'replaced' AND meter_id=ANY($1)", [out.filter(x => x.m).map(x => x.id)])) { const V = R.get(c.id); V ? V.push(c) : R.set(c.id, [c]); }
    for (const x of out) {
      const { r } = x; if (r.last === null || !r.date) continue; const M = r.date.slice(0, 7); if (M > now) continue; const V = R.get(x.id) ?? [], e = V.find(c => c.m === M); if (e) { if (e.v !== +r.last) sum.kept++; continue; }
      const lo = V.filter(c => c.m < M).sort((a, b) => a.m < b.m ? 1 : -1)[0], hi = V.filter(c => c.m > M).sort((a, b) => a.m < b.m ? -1 : 1)[0], good = ok && !(lo?.v > +r.last) && !(hi?.v < +r.last); I.push([x.id, M + '-01', r.last, r.date + 'T12:00:00+05:00', good, !lo, x.l.title]); good ? sum.readings++ : sum.waiting++;
    }
    if (I.length) await t("INSERT INTO readings(id,meter_id,month,value,no_location_reason,taken_at,read_by,flags,status,late,reason,checked_by,checked_at) SELECT gen_random_uuid(),x.m,x.d,x.v,'From a list',x.at,$1,'{}',CASE WHEN x.ok THEN 'accepted' ELSE 'check' END,CASE WHEN x.f THEN 'previous' ELSE 'missing' END,left('From the list '||x.l,200),CASE WHEN x.ok THEN $1::bigint END,CASE WHEN x.ok THEN now() END FROM unnest($2::bigint[],$3::date[],$4::numeric[],$5::timestamptz[],$6::boolean[],$7::boolean[],$8::text[]) x(m,d,v,at,ok,f,l)", [user.id, ...[0, 1, 2, 3, 4, 5, 6].map(i => I.map(r => r[i]))]);
    // The second number of a net meter goes to the reading of the same month, or to the one just before it.
    for (const n of net) { const id = n.x?.id ?? n.m?.id; if (!id) { sum.lost++; continue; } sum.net++; if (n.look) { if (n.x) n.x.look = [n.x.look, n.look].filter(Boolean).join(' '); else sum.look += (await t(say + ' RETURNING look', [id, n.look])).filter(x => x.look).length; } await t('UPDATE meters SET net=true WHERE id=$1', [id]); if (n.r.last !== null && n.r.date) await t("UPDATE readings SET back=$3 WHERE meter_id=$1 AND status<>'replaced' AND back IS NULL AND month=(SELECT max(month) FROM readings WHERE meter_id=$1 AND status<>'replaced' AND month<=$2::date AND month>=$2::date-62)", [id, n.r.date.slice(0, 7) + '-01', n.r.last]); }
    for (const x of out) if (x.look) sum.look += (await t(say + ' RETURNING look', [x.id, x.look])).filter(y => y.look).length;
    await settle(t, user); await log(t, user, 'List of meters uploaded', [L.map(l => ({ electricity: 'Electricity', water: 'Water', net: 'Net meters' })[l.kind]).join(', '), `${out.length} meters`, `${sum.added} new`].join(', ')); return sum;
  }).then(r => { changed(); return r; }));

  // Names that still wait for their house, with the houses it could be.
  on('GET', 'printed/open', for9('addmeters'), async ({ user }) => { const W = (await waiting(q)).filter(w => can(user, 'addmeters', w.i)), M = await matchers(q, W); return W.map(({ phone, i, ...w }) => ({ ...w, ...(can(user, 'contacts', i) && phone && { phone }), maybe: M.get(i).maybe(w.name) })); });
  on('PUT', 'printed/(p\\d+)', for9('addmeters', c => islands(q).houses([c.m[1], c.body.to])), ({ user, m, body }) => tx(async t => {
    await lock(t); const w = (await waiting(t)).find(x => x.id === m[1]); need(w, 'This one is done already.', 409);
    if (Array.isArray(body.not)) { for (const id of body.not.slice(0, 20)) await t('INSERT INTO meter_reading_other_house(name,address_id,by_id) SELECT $1,id,$3 FROM addresses WHERE id=$2 ON CONFLICT DO NOTHING', [norm(w.name), String(id), user.id]); return {}; }
    return { id: await place(t, user, w.id, body.to, w.name) };
  }).then(r => { if (r.id) changed(); return r; }));
  // One meter with something to look at: a person said it is right.
  on('PUT', 'meters/(\\d+)/right', for9(EDIT, c => islands(q).meters([c.m[1]])), ({ user, m }) => tx(async t => { const [x] = await t('UPDATE meters SET looked=look,look=NULL WHERE id=$1 AND active AND look IS NOT NULL RETURNING meter_number no,looked', [m[1]]); if (x) await log(t, user, 'Meter checked', x.no, null, { note: x.looked }); return {}; }));
  async function place(t, user, id, to, name) {
    const [p] = await t(`SELECT a.id,a.name_en,a.name_dv,a.plot_number n,${PLACED} placed FROM addresses a WHERE a.id=(SELECT coalesce(place_id,id) FROM addresses WHERE id=$1)`, [String(to ?? '')]); need(p?.placed, 'Choose a plot on the map.'); await t('SELECT 1 FROM addresses WHERE id=ANY($1) FOR UPDATE', [[id, p.id]]);
    await t('DELETE FROM meter_reading_other_house WHERE name=$1 AND address_id=$2', [norm(name), p.id]); const n = await bind(t, user, id, p.id, name); await log(t, user, 'House found for a list name', `${name}, on ${p.name_en || p.name_dv || (p.n ? `plot ${p.n}` : 'a plot without a name')}, ${n} ${n === 1 ? 'meter' : 'meters'}`); return p.id;
  }

  // Names change in many parts of the main app. Every change is in the history, so this looks only when something new is there.
  let last = null, busy = false; const watch = async () => {
    if (busy) return; busy = true; try { const [{ n }] = await q('SELECT max(id)::text n FROM history'); if (n === last) return; const done = await tx(async t => { await lock(t); const L = await settle(t); for (const [name, k] of L) await log(t, null, 'Meters went to their house', `${name}, ${k} ${k === 1 ? 'meter' : 'meters'}`); return L; }); last = n; if (done?.length) changed(); } catch (e) { console.error('  Names of the list: ' + e.message); } finally { busy = false; }
  }; setInterval(watch, 5000).unref();
  return { place, isListed: async (t, id) => (await waiting(t)).find(w => w.id === id) };
}
