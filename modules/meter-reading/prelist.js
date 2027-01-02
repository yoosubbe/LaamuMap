// The printed reading list: from Excel or from a photo into houses, meters, last readings and a reading list.
import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readSheet, can, at, whereSql, inIsles, workbook, norm, far, PLACED, houses, businesses } from './kit.js';
import { monthOf } from './readings.js';
import { column, listIsland, some, here, islands, LOC, readersSql } from './island.js';
import { phoneOf, moveTo, DELETE } from './meters.js';
import { readPrinted } from './printed.js';
const close = (a, b) => a.length > 3 && b.length > 3 && far(a, b) <= Math.min(2, Math.floor(Math.min(a.length, b.length) / 3));
export const mnum = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
// The codes as they are printed. What they mean is for the owner to say.
export const TYPES = ['D', 'B', 'BS', 'G', 'MSQ', 'SL', 'STELCO'];
const nice = s => s.toLowerCase().replace(/(^|[\s(./-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\s+/g, ' ').trim();
const mixed = s => /[a-z]/.test(s) && /[A-Z]/.test(s);

// "SEA VIEW 2 (1.PH) 7000000" is a name, the phases of an electricity meter, and a phone number.
export function splitAddress(s) {
  s = String(s ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim(); const o = {}; let m = /\(?\s*([1-3])\s*[.,]?\s*P\s*\.?\s*H\s*\.?\s*\)?/i.exec(s); if (m) { o.ph = m[1] === '3' ? 3 : 1; s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); }
  m = /(?:^|\D)([3679](?:[ -]?\d){6})\s*\/?\s*$/.exec(s); if (m) { o.phone = m[1].replace(/\D/g, ''); s = s.slice(0, m.index + (m[0].length - m[0].trimStart().length)).concat(/\d/.test(m[0][0]) ? '' : m[0][0] === '(' ? '' : m[0][0]); }
  s = s.trim().replace(/([A-Za-z])(\d+)$/, '$1 $2').replace(/\s*\(\s*$/, '').replace(/\s+/g, ' ').trim(); o.name = mixed(s) ? s : nice(s); return o;
}
// The year on the paper is cut off ("20-11-20"). It means the last day like that before today.
export function dateOf(v, now = new Date()) {
  if (v instanceof Date) return isNaN(v) ? null : v.toISOString().slice(0, 10); const s = String(v ?? '').trim(); let m = /^(20\d\d)-(\d\d)-(\d\d)/.exec(s), y, mo, d; if (m) [y, mo, d] = [+m[1], +m[2], +m[3]]; else { m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2,4})\b/.exec(s); if (!m) return null; [d, mo, y] = [+m[1], +m[2], +m[3]]; if (m[3].length === 2 && y !== 20) y += 2000; else if (m[3].length !== 4) y = 0; }
  const f = Y => { const t = new Date(Date.UTC(Y, mo - 1, d)); return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? t : null; }, today = now.getTime() + 5 * 36e5; if (!y) { y = new Date(today).getUTCFullYear(); const t = f(y); if (!t || t.getTime() > today) y--; } return f(y)?.toISOString().slice(0, 10) ?? null;
}
export const reading = v => { if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? String(Math.round(v * 1e4) / 1e4) : null; const s = String(v ?? '').replace(/\s/g, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.'); return /^\d{1,11}(\.\d{1,4})?$/.test(s) ? s : null; };
const heading = L => { L = L.map(s => String(s).trim()).filter(s => s && !/pre\W*read|list$/i.test(s)); return { title: L[0] ?? '', who: L.length > 1 ? L.at(-1).replace(/^.*:\s*/, '') : '' }; };

/* ---------- Excel ---------- */
export function fromSheet(G) {
  const T = v => v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '').trim(), key = v => T(v).toLowerCase().replace(/[^a-z#]/g, ''), WANT = { no: /^meter(no|number|num)?$/, sub: /^sub/, addr: /^(address|name|house|customer)/, type: /^type/, pdate: /^(pre|prev|last).*date$/, last: /^(pre|prev|previous|last)reading$/, n: /^(#|no|row|sno|serial)$/ };
  const at = G.findIndex(r => r.some(c => WANT.no.test(key(c))) && r.some(c => WANT.addr.test(key(c)) || WANT.sub.test(key(c)))); if (at < 0) return null;
  const C = {}; G[at].forEach((c, i) => { const k = key(c); for (const w in WANT) if (!(w in C) && WANT[w].test(k)) { C[w] = i; break; } }); if (!('last' in C)) { const i = G[at].findIndex(c => /reading/.test(key(c)) && !/date/.test(key(c))); if (i >= 0) C.last = i; }
  const rows = G.slice(at + 1).filter(r => T(r[C.no]) || T(r[C.addr])).map((r, i) => ({ n: Number(T(r[C.n])) || i + 1, sub: T(r[C.sub]).replace(/\D/g, ''), ...splitAddress(T(r[C.addr])), type: T(r[C.type]).toUpperCase(), no: mnum(T(r[C.no])), date: dateOf(r[C.pdate]), last: reading(r[C.last]) })); return { ...heading(G.slice(0, at).flat().map(T)), rows };
}

/* ---------- a photo ---------- */
// Words with their place become rows. The lines of a photo lean a little, and not all the same.
export function fromWords(W) {
  const wide = W.filter(w => w.w > .08 && w.s > .6), mid = L => L.sort((a, b) => a - b)[L.length >> 1] ?? 0, A = mid(wide.map(w => w.a)), H = mid(W.map(w => w.h)), Y = mid(wide.map(w => w.y)); let sy = 0, sa = 0; for (const w of wide) if (Math.abs(w.a - A) < .05) { sa += (w.y - Y) * (w.a - A); sy += (w.y - Y) ** 2; } const k = sy > .05 ? sa / sy : 0;
  for (const w of W) w.v = w.y - Math.tan(A + k * (w.y - Y)) * (w.x - .5); W = [...W].sort((a, b) => a.v - b.v); const L = []; for (const w of W) { const l = L.at(-1); if (l && w.v - l.v / l.n < H * .62) { l.w.push(w); l.v += w.v; l.n++; } else L.push({ w: [w], v: w.v, n: 1 }); }
  const DATE = /^\(?(\d{1,2})[-—–./](\d{1,2})[-—–./]?(\d{2,4})/, rows = [], top = [];
  for (const l of L) {
    const S = l.w.sort((a, b) => a.x - b.x), t = S.map(w => ({ ...w, t: w.t.normalize('NFKC').trim(), ...(w.o && { o: w.o.normalize('NFKC').trim() }) })), d = t.findIndex((w, i) => i > 1 && DATE.test(w.t)); if (d < 0) { if (!rows.length) top.push(t); continue; }
    const o = { doubt: [] }, left = t.slice(0, d), low = (w, f) => { if (w.s < .8 || w.o) o.doubt.push(f); if (w.o) (o.alt ??= {})[f] = f === 'no' ? mnum(w.o) : reading(w.o.replace(/[^\d.,]/g, '')); }; o.date = dateOf(t[d].t.replace(/[—–./]/g, '-')); const r = t.slice(d + 1).find(w => /^\d/.test(w.t)); o.last = r ? reading(r.t.replace(/[^\d.,]/g, '')) : null; if (r) low(r, 'last'); if (o.last === null) o.doubt.push('last');
    const e = left.pop(); o.no = mnum(e?.t); if (e) low(e, 'no'); let i = left.length - 1; if (i >= 0 && /^(D|B|BS|8S|G|0|O|8|6|C|85)$/i.test(left[i].t)) { const T = left[i].t.toUpperCase(); o.type = { '0': 'D', O: 'D', 8: 'B', '8S': 'BS', 85: 'BS', 6: 'G', C: 'G' }[T] ?? T; if (o.type !== T) o.doubt.push('type'); left.length = i; } else o.type = '';
    let s = left.map((w, j) => j && w.t.length < 2 ? '' : w.t).filter(Boolean).join(' '); if (/^[^\w]*\S?\s?\d{1,4}\s/.test(s)) { const m = /^\D*(\d{1,4})\s+/.exec(s); if (m) { o.n = +m[1]; s = s.slice(m[0].length); } } const m = /(1\d{10})\s*([A-Z](?=\s))?/.exec(s); if (m) { o.sub = m[1]; s = s.slice(m.index + m[0].length); } else { const q = /^\s*(\d{9,12})/.exec(s); if (q) { o.sub = q[1]; s = s.slice(q[0].length); } else o.sub = ''; o.doubt.push('sub'); }
    Object.assign(o, splitAddress(s.replace(/^\s*\d{1,3}\s*(?=[A-Z]{3})/, ''))); const nm = left.find(w => /[A-Z]{3}/i.test(w.t)); if (!nm || nm.s < .8 || nm.o && norm(splitAddress(nm.o.replace(/^\D?1\d{10}/, '')).name) !== norm(splitAddress(nm.t.replace(/^\D?1\d{10}/, '')).name)) o.doubt.push('name'); if (o.no.length < 5) o.doubt.push('no'); const a = S[0], b = S.at(-1); o.box = [a.x, a.y, b.x, b.y, H].map(v => Math.round(v * 1e4) / 1e4); rows.push(o);
  }
  // One zero too few in a long Sub is easy to miss. All of a list have the same length.
  const len = mid(rows.map(r => r.sub.length)); for (const r of rows) if (r.sub.length === len - 1) { const z = /^([1-9]*)(0{3,})/.exec(r.sub); if (z) r.sub = `${z[1]}0${r.sub.slice(z[1].length)}`; }
  // A number that was not read is known from its neighbours.
  rows.forEach((r, i) => { if (!r.n) { const p = rows[i - 1]?.n, q = rows[i + 1]?.n; if (p) r.n = p + 1; else if (q) r.n = q - 1; } });
  const words = top.flat().filter(w => !/^\W*$/.test(w.t)), hd = top.findIndex(t => t.some(w => /^(sub|address|type)$/i.test(w.t))), upper = (hd < 0 ? words : top.slice(0, hd).flat()).sort((a, b) => a.x - b.x).map(w => (w.o && w.o.length >= w.t.length ? w.o : w.t).replace(/([a-z])(\d)/g, '$1 $2')).filter(t => /[a-z]{3}/i.test(t)); return { ...heading(upper), rows };
}
let line = Promise.resolve();
// One photo at a time, in its own process, so the app stays quick and gets its memory back.
const reader = script => (jpg, dir) => { const go = async () => {
  const id = randomUUID(), a = path.join(dir, id + '.jpg'), b = path.join(dir, id + '.json'); fs.writeFileSync(a, jpg);
  try { return await new Promise((ok, no) => { const c = fork(path.join(import.meta.dirname, 'ocr', script), [a, b], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'], execArgv: [] }), t = setTimeout(() => c.kill('SIGKILL'), 85000); c.on('error', () => { clearTimeout(t); no(Error('start')); }); c.on('exit', () => { clearTimeout(t); try { const r = JSON.parse(fs.readFileSync(b, 'utf8')); r.words ? ok(r.words) : no(Error(r.error)); } catch { no(Error('stopped')); } }); }); } finally { for (const f of [a, b]) fs.rmSync(f, { force: true }); }
}; const p = line.then(go, go); line = p.catch(() => {}); return p; };
// All words of a photo, or only the number of a meter in the frame.
export const readPhotoFile = reader('read.mjs'), readFrame = reader('meter.mjs');

export function prelistRoutes({ on, need, str, q, tx, log, dataDir, changed, setting }, printed) {
  const dir = path.join(dataDir, 'tmp'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const I = islands(q), MINE = ['meter-reading.mylist', 'prelist', 'assign'], full = (u, isle) => can(u, 'prelist', isle) && can(u, 'addmeters', isle), title = a => a.en || a.dv || (a.n ? `Plot ${a.n}` : 'No name yet'), readers = user => q(`SELECT id::int,username FROM users WHERE ${readersSql(user)} OR id=$1 AND may_somewhere(id,'read') ORDER BY lower(username)`, [user.id]);
  // Whatever arrives is made clean again. Nothing is trusted because it looked right on the phone.
  const tidy = R => { need(Array.isArray(R) && R.length && R.length <= 3000, 'No rows were found in this list.'); return R.map((r, i) => ({ n: Number.isSafeInteger(+r.n) && r.n > 0 ? +r.n : i + 1, sub: str(r.sub, 20).replace(/\D/g, ''), name: str(r.name, 200), phone: str(r.phone, 20).replace(/\D/g, '').slice(0, 12), ph: [1, 3].includes(+r.ph) ? +r.ph : null, type: TYPES.includes(str(r.type, 6).toUpperCase()) ? str(r.type, 6).toUpperCase() : '', no: mnum(str(r.no, 40)), date: dateOf(str(r.date, 12)), last: reading(str(r.last, 20)), ...(['electricity', 'water'].includes(r.kind) && { kind: r.kind }), ...(r.alt && typeof r.alt === 'object' && { alt: { no: r.alt.no ? mnum(str(r.alt.no, 40)) : undefined, last: r.alt.last ? reading(str(r.alt.last, 20)) : undefined } }), doubt: (Array.isArray(r.doubt) ? r.doubt : []).filter(x => ['name', 'sub', 'type', 'no', 'last'].includes(x)), ...(Array.isArray(r.box) && r.box.length === 5 && r.box.every(Number.isFinite) && { box: r.box, p: +r.p || 0 }) })); };
  // A list with last readings of this month is for the next one. Someone who gives out lists can choose a later month.
  const after = m => { const d = new Date(m + '-15'); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 7); };
  // While testing, a list is for now: people want to try it today.
  const monthFor = async (rows, want) => { const now = monthOf(), test = (await setting('meter-reading.test'))?.on, last = rows.reduce((s, r) => r.date && r.date > s ? r.date : s, '').slice(0, 7), m = last >= now && !test ? after(last) : now; return want === after(now) && want > m ? want : m; };
  // A PDF says for the whole list what its meters are. Paper says it with the phases.
  const kind = r => r.kind ?? (r.ph ? 'electricity' : 'water');

  on('POST', 'prelist/read', at(MINE), async ({ user, body }) => {
    if (body.subarray(0, 1024).includes('%PDF-')) { return readPrinted(body, dir, need); }
    if (body[0] === 0xff && body[1] === 0xd8) { let W; try { W = await readPhotoFile(body, dir); } catch (e) { console.error('Photo of a list:', e.message); need(false, 'This photo could not be read. Take it again, straight from above and in good light.'); } const r = fromWords(W); need(r.rows.length, 'No rows were found in this photo. Take it again, straight from above and in good light.'); return { ...r, photo: true }; }
    let G; try { G = await readSheet(body); } catch { need(false, 'This file could not be read. Use a PDF, an Excel workbook (.xlsx) or a photo.'); } const r = fromSheet(G); if (!r) return { names: true }; // Another kind of Excel: house names, maybe with a reader. See lists/preview.
    need(r.rows.length, 'No rows were found in this list.'); return r;
  }, 30e6);

  // Which house and meter each row means.
  on('POST', 'prelist/check', at(MINE), async ({ user, body }) => {
    // Only houses and meters of the islands where this person may do something with lists.
    const mine9 = some(user, ...MINE);
    const B = await businesses.list(q); // A shop can be the whole place. Then the list has its name and the house has none.
    const rows = tidy(body.rows), A = await q(`SELECT a.id,a.name_en en,a.name_dv dv,a.plot_number n,${PLACED} placed,${await column(q)} i FROM addresses a WHERE a.place_id IS NULL AND ${inIsles(mine9, 'a.location_id')} AND (a.name_en IS NOT NULL OR a.name_dv IS NOT NULL OR EXISTS(SELECT 1 FROM meters WHERE address_id=a.id AND active) OR a.id=ANY($1))`, [B.map(b => b.house)]), of = new Map(A.map(a => [a.id, a])), island = await listIsland(q, user, ...MINE), here = id => of.get(id)?.i === island, Mt = (await q('SELECT id::int,address_id a,kind,meter_number no,sub FROM meters WHERE active')).filter(m => of.has(m.a)), byNo = new Map(Mt.map(m => [m.kind + mnum(m.no), m])), bySub = new Map(); for (const m of Mt) if (m.sub) bySub.set(m.sub, [...bySub.get(m.sub) ?? [], m]);
    const by = new Map(), add = (k, id) => { if (k) by.set(k, new Set([...by.get(k) ?? [], id])); }; for (const a of A) { a.k = norm(a.en); if (here(a.id)) { add(a.k, a.id); add(norm(a.dv), a.id); } } for (const x of await q('SELECT name,address_id a FROM house_names')) if (here(x.a) && !by.has(x.name)) add(x.name, x.a);
    for (const b of B) { const a = of.get(b.house); if (!a) continue; if (b.whole && !a.en && !a.dv) { a.en = b.en; a.dv = b.dv; } if (here(a.id)) for (const k of [norm(b.en), norm(b.dv)]) if (!by.has(k) || [...by.get(k)].every(i => B.some(x => x.house === i && [norm(x.en), norm(x.dv)].includes(k)))) add(k, b.house); }
    const names = new Set(rows.map(r => norm(r.name))), base = n => { const m = /^(.*\D)\s*(\d{1,2})$/.exec(n.trim()); return m && +m[2] > 1 && (names.has(norm(m[1])) || by.has(norm(m[1])) || rows.some(r => close(norm(r.name), norm(m[1])) && r.name !== n)) ? m[1].trim() : n; }, H = new Map(), seen = new Set();
    for (const r of rows) {
      r.kind = kind(r); r.house = base(r.name); const k = norm(r.house), known = byNo.get(r.kind + r.no), twin = (bySub.get(r.sub) ?? []).find(m => m.kind === r.kind); r.ask = null;
      if (seen.has(r.kind + r.no) && r.no) r.ask = 'twice'; seen.add(r.kind + r.no); if (known) r.meter = known.id; else if (twin && !rows.some(x => x !== r && x.kind === twin.kind && x.no === mnum(twin.no))) { r.old = { id: twin.id, no: twin.no }; r.ask ??= 'number'; }
      const id = known?.a ?? twin?.a ?? bySub.get(r.sub)?.[0]?.a ?? (by.get(k)?.size === 1 ? [...by.get(k)][0] : null), g = id ?? 'n:' + (k || 'row' + r.n); let o = H.get(g); if (!o) { o = { key: g, id, name: r.house, rows: [] }; if (id) { o.title = title(of.get(id)); o.placed = of.get(id).placed; } else if (by.get(k)?.size > 1) { o.ask = 'many'; o.maybe = [...by.get(k)].slice(0, 12).map(i => ({ id: i, title: title(of.get(i)) + (of.get(i).n ? `, plot ${of.get(i).n}` : ''), placed: of.get(i).placed })); } H.set(g, o); } o.rows.push(rows.indexOf(r));
    }
    // A name in the list can belong to a house that the app knew by its meter.
    for (const o of [...H.values()]) if (!o.id && !o.ask) { const p = [...H.values()].find(x => x.id && x.rows.some(i => norm(rows[i].house) === norm(o.name))); if (p) { p.rows.push(...o.rows); H.delete(o.key); } }
    for (const o of H.values()) for (const i of o.rows) if (norm(rows[i].house) === norm(o.name) && rows[i].house.split(' ').length > o.name.split(' ').length) o.name = rows[i].house;
    const L = [...H.values()], ph = o => new Set(o.rows.map(i => rows[i].phone).filter(Boolean));
    for (const o of L) if (!o.id && !o.ask) { const k = norm(o.name), mine = ph(o), t = L.find(x => x !== o && !x.same && close(k, norm(x.title ?? x.name)) && [...ph(x)].some(p => mine.has(p)) && (x.rows.length > o.rows.length || x.rows.length === o.rows.length && L.indexOf(x) < L.indexOf(o))); if (t) { o.ask = 'same'; o.same = t.key; continue; } const c = A.filter(a => a.k && here(a.id) && close(k, a.k)).map(a => [far(k, a.k), a]).sort((a, b) => a[0] - b[0])[0]; if (c) { o.ask = 'like'; o.maybe = [{ id: c[1].id, title: title(c[1]), placed: c[1].placed }]; } }
    for (const r of rows) { if (!r.name || /\d{4}/.test(r.name)) r.doubt = [...new Set([...r.doubt, 'name'])]; if (r.no.length < 5) r.doubt = [...new Set([...r.doubt, 'no'])]; if (r.last !== null && !r.date) r.doubt.push('date'); }
    const who = str(body.who, 60), P = await readers(user), k = norm(who); let owner = null; if (k) { const [x] = await q('SELECT u.id::int,u.username FROM list_people l JOIN users u ON u.id=l.user_id AND u.active WHERE l.name=$1', [k]); owner = x ?? P.find(p => norm(p.username) === k) ?? null; }
    // A list name that was read a little wrong becomes the name it had before.
    const N0 = norm(str(body.name, 80)), D0 = N0.replace(/\D/g, ''), was = N0 ? (await q("SELECT name FROM reading_lists WHERE name<>'' GROUP BY name ORDER BY max(month) DESC LIMIT 300")).find(x => norm(x.name).replace(/\D/g, '') === D0 && far(norm(x.name), N0) <= 2)?.name : null;
    // Who can read it: what they have this month, and who had this list last time.
    const boss = can(user, 'assign', 'any'), month = await monthFor(rows, body.month), nm = was ?? str(body.name, 80);
    if (boss) { const n = new Map((await q('SELECT user_id::int u,count(*)::int n FROM reading_lists WHERE month=$1 AND NOT own GROUP BY 1', [month + '-01'])).map(x => [x.u, x.n])), [h] = nm ? await q("SELECT user_id::int u,to_char(month,'YYYY-MM') m FROM reading_lists WHERE name=$1 AND month<$2 AND NOT own ORDER BY month DESC LIMIT 1", [nm, month + '-01']) : []; for (const p of P) { p.meters = n.get(p.id) ?? 0; if (h?.u === p.id) p.had = h.m; } }
    return { rows, month, houses: L, title: was ?? undefined, who, owner, me: Number(user.id), full: full(user, island), boss, read: can(user, 'read', 'any'), check: can(user, 'check', island), readers: boss ? P : undefined, unknown: rows.filter(r => !r.meter).length };
  });

  on('POST', 'prelist/save', at(MINE), ({ user, body }) => tx(async t => {
    const name = str(body.name, 80), who = str(body.who, 60), rows = tidy(body.rows), H = Array.isArray(body.houses) ? body.houses : [], now = monthOf(), wait = Number(body.waiting) || null; let W = null, island = await listIsland(t, user, ...MINE); if (wait) { [W] = await t('SELECT *,to_char(month,\'YYYY-MM\') mm FROM list_waiting WHERE id=$1 FOR UPDATE', [wait]); need(W, 'These meters were already added.', 409); need(full(user, W.isle), 'Your account does not have the right to do this.', 403); island = W.isle ?? island; }
    const F = full(user, island), mine9 = some(user, ...MINE), onMine = i => mine9 === null || i == null || mine9.includes(i);
    await t("SELECT pg_advisory_xact_lock(1900)"); const used = new Set(), got = [], sum = { houses: 0, fresh: 0, meters: 0, added: 0, readings: 0, waiting: 0, kept: 0 };
    const left = [];
    for (const h of H) {
      const R = [...new Set(Array.isArray(h.rows) ? h.rows.map(Number) : [])].map(i => [i, rows[i]]).filter(([i, r]) => r && !used.has(i)); if (!R.length) continue; R.forEach(([i]) => used.add(i)); for (const [, r] of R) { r.kind = kind(r); need(r.no.length >= 3, `Row ${r.n}: write the meter number.`); }
      // Same meter, but the app had its number wrong.
      if (F) for (const [i, r] of R) if (body.rows[i].fix && Number(body.rows[i].old?.id) && !(await t("SELECT 1 FROM meters WHERE active AND kind=$1 AND upper(regexp_replace(meter_number,'[^A-Za-z0-9]','','g'))=$2", [r.kind, r.no])).length) await t(`UPDATE meters m SET meter_number=$2 WHERE id=$1 AND active AND sub=$3 AND kind=$4 AND ${here(user, 'prelist')}`, [Number(body.rows[i].old.id), r.no, r.sub, r.kind]);
      const have = new Map(); for (const [i, r] of R) { const [m] = await t(`SELECT m.id::int,m.address_id,m.sub,m.phases,m.ctype,${LOC} isle FROM meters m WHERE m.active AND m.kind=$1 AND upper(regexp_replace(m.meter_number,'[^A-Za-z0-9]','','g'))=$2`, [r.kind, r.no]); if (m && F) need(onMine(m.isle), `Row ${r.n}: the meter number ${r.no} is already used on another island.`, 409); if (m && onMine(m.isle)) have.set(i, m); }
      if (!F) { for (const [i, m] of have) if (!m.address_id) have.delete(i); for (const [i, r] of R) have.has(i) ? got.push([have.get(i).id, r.n]) : left.push(r); if (R.some(([i]) => have.has(i))) sum.houses++; continue; }
      let id = [...have.values()].find(m => m.address_id)?.address_id ?? null; const label = str(h.name, 200) || R[0][1].name;
      if (!id && /^p\d+$/.test(h.id ?? '')) { const [a] = await t('SELECT coalesce(place_id,id) id FROM addresses WHERE id=$1', [h.id]); need(a, 'One of these houses is no longer there. Upload the list again.', 409); id = a.id; }
      if (!id) { need(label, `Row ${R[0][1].n}: write the name of the house.`); id = await houses.create(t, label, island); sum.fresh++; }
      const [own] = await t('SELECT name_en,name_dv,location_id::int i FROM addresses WHERE id=$1', [id]); need(full(user, own.i), 'Your account does not have the right to do this on this island.', 403); const S = await businesses.list(t, id), shopOf = w => { const k = norm(w), b = k && ![norm(own.name_en), norm(own.name_dv)].includes(k) && S.find(b => [norm(b.en), norm(b.dv)].includes(k)); return b ? Number(b.id) : null; };
      sum.houses++; await t('SELECT 1 FROM addresses WHERE id=$1 FOR UPDATE', [id]); for (const w of new Set([label, ...(Array.isArray(h.also) ? h.also.slice(0, 20).map(x => str(x, 200)) : [])])) if (!shopOf(w)) await houses.alias(t, id, w);
      for (const [i, r] of R) {
        let m = have.get(i); if (!m && Number(body.rows[i].old?.id) && body.rows[i].swap) { await t(`UPDATE meters m SET active=false WHERE id=$1 AND active AND sub=$2 AND kind=$3 AND ${here(user, 'prelist')}`, [Number(body.rows[i].old.id), r.sub, r.kind]); }
        if (m && !m.address_id) await moveTo(t, [m.id], id);
        if (m) await t("UPDATE meters SET sub=coalesce(nullif($2,''),sub),phases=coalesce($3,phases),ctype=coalesce(nullif($4,''),ctype),phone=coalesce(nullif($5,''),phone) WHERE id=$1", [m.id, r.sub, r.ph, r.type, r.phone]);
        else { const E = await t('SELECT kind,fee,business::int FROM meters WHERE address_id=$1 AND active', [id]), shop = shopOf(r.name) ?? shopOf(label), same = E.filter(x => x.kind === r.kind && x.business === shop).length, k = r.kind === 'water' ? 'Water' : 'Electricity'; [m] = await t('INSERT INTO meters(address_id,kind,label,meter_number,fee,sub,phases,ctype,phone,business) VALUES($1,$2,$3,$4,$5,nullif($6,\'\'),$7,nullif($8,\'\'),nullif($9,\'\'),$10) RETURNING id::int', [id, r.kind, same ? `Meter ${same + 1}` : k, r.no, r.kind === 'electricity' && !E.some(x => x.fee), r.sub, r.ph, r.type, r.phone || (E.length ? '' : phoneOf(await houses.contactOf(t, id)) ?? ''), shop]); sum.added++; }
        sum.meters++; got.push([m.id, r.n]);
        if (r.last !== null && r.date && r.date.slice(0, 7) <= now) {
          const at = new Date(r.date + 'T12:00:00+05:00'), M = r.date.slice(0, 7) + '-01', near = async (o, d) => (await t(`SELECT value::float v FROM counted WHERE meter_id=$1 AND month${o}$2 ORDER BY month ${d},(status='accepted') DESC LIMIT 1`, [m.id, M]))[0]?.v, [e] = await t("SELECT value::float v FROM readings WHERE meter_id=$1 AND month=$2 AND status<>'replaced' LIMIT 1", [m.id, M]);
          if (e) { if (e.v !== +r.last) sum.kept++; } else if (at.getTime() < Date.now() + 432e5) { const lo = await near('<', 'DESC'), hi = await near('>', 'ASC'), ok = can(user, 'check', own.i) && !(lo > +r.last) && !(hi < +r.last); await t("INSERT INTO readings(id,meter_id,month,value,no_location_reason,taken_at,read_by,flags,status,late,reason,checked_by,checked_at) VALUES($1,$2,$3,$4,'From a list',$5,$6,'{}',$7,$8,$9,$10,$11)", [randomUUID(), m.id, M, r.last, at, user.id, ok ? 'accepted' : 'check', lo === undefined ? 'previous' : 'missing', str(`From the list ${name}`, 200), ok ? user.id : null, ok ? new Date() : null]); ok ? sum.readings++ : sum.waiting++; }
        }
      }
    }
    need(used.size, 'There is nothing to save.');
    /* the reading list itself */
    const month = W ? W.mm : await monthFor(rows, body.month); let list = null;
    if (body.owner && who && !W) { const o = Number(body.owner); need(o === Number(user.id) && can(user, 'read', 'any') || can(user, 'assign', 'any'), 'Your account does not have the right to do this.', 403); need((await t("SELECT 1 FROM users WHERE id=$1 AND active", [o])).length, 'Not found.', 404); const [x] = await t('SELECT user_id::int u FROM list_people WHERE name=$1', [norm(who)]); if (!x || can(user, 'assign', 'any')) await t('INSERT INTO list_people VALUES($1,$2) ON CONFLICT(name) DO UPDATE SET user_id=$2', [norm(who), o]); }
    const put = async (u, own, from) => {
      let P = got.filter((x, i) => got.findIndex(y => y[0] === x[0]) === i); if (!P.length) return;
      // Nobody gets a house on an island where they may not read.
      const may = new Set((await t(`SELECT m.id::int FROM meters m WHERE m.id=ANY($1) AND may($2,'read',${LOC})${own ? '' : ` AND ${here(user, 'assign')}`}`, [P.map(x => x[0]), u])).map(x => x.id)); if (W && !may.size) return; need(may.size, 'This person cannot enter readings on this island. Check their rights first.'); P = P.filter(x => may.has(x[0])); if (!own) await t('DELETE FROM reading_lists WHERE month=$1 AND meter_id=ANY($2) AND NOT own AND user_id<>$3', [month + '-01', P.map(x => x[0]), u]);
      const N = await t('INSERT INTO reading_lists(month,user_id,meter_id,given_by,own,name,taken_from,pos) SELECT $1,$2,m,$3,$4,$5,$6,p FROM unnest($7::bigint[],$8::int[]) x(m,p) ON CONFLICT(month,user_id,meter_id,own) DO UPDATE SET name=$5,taken_from=$6,pos=excluded.pos,given_by=$3 RETURNING (xmax=0) fresh', [month + '-01', u, own ? u : user.id, own, name, from, P.map(x => x[0]), P.map(x => x[1])]); list = { month, own, user: u, added: N.filter(x => x.fresh).length };
    };
    if (W) { const [u] = await t("SELECT 1 FROM users WHERE id=$1 AND may_somewhere(id,'read')", [W.added_by]); if (u) await put(Number(W.added_by), true, W.who && !(await t('SELECT 1 FROM list_people WHERE name=$1 AND user_id=$2', [norm(W.who), W.added_by])).length ? W.who : null); await t('DELETE FROM list_waiting WHERE id=$1', [wait]); }
    else if (body.to === 'me') { need(can(user, 'read', 'any'), 'Your account cannot have a reading list. It has no right to enter readings.', 403); await put(Number(user.id), true, body.mine ? null : who || null); }
    else if (body.to) { need(can(user, 'assign', 'any'), 'Your account does not have the right to do this.', 403); const [u] = await t("SELECT id::int FROM users WHERE id=$1 AND may_somewhere(id,'read')", [Number(body.to) || 0]); need(u, 'This person cannot enter readings. Check their rights first.'); await put(u.id, false, null); }
    if (left.length) { await t('DELETE FROM list_waiting WHERE added_by=$1 AND name=$2', [user.id, name]); await t('INSERT INTO list_waiting(name,who,rows,month,added_by,isle) VALUES($1,$2,$3,$4,$5,$6)', [name, who || null, JSON.stringify(left.map(({ box, p, alt, ...r }) => r)), month + '-01', user.id, island]); }
    await log(t, user, body.to === 'me' && !body.mine && who ? 'Reading list taken over' : 'Reading list uploaded', [name || 'List', who && (body.to === 'me' && !body.mine ? `from ${who}` : `of ${who}`), `${sum.houses} houses`, `${got.length} meters`].filter(Boolean).join(', ')); return { ...sum, list, left: left.length, month };
  }).then(r => { changed(); return r; }));

  /* ---------- the houses panel ---------- */
  on('GET', 'houses', at('meter-reading.houses'), async ({ user }) => ({
    shops: (await (async () => { const B = await businesses.list(q), L = new Set((await q(`SELECT id FROM addresses a WHERE id=ANY($1) AND ${whereSql(user, 'meter-reading.houses', 'a.location_id')}`, [B.map(b => b.house)])).map(x => x.id)); return B.filter(b => L.has(b.house)); })()).map(b => ({ house: b.house, en: b.en, dv: b.dv, whole: b.whole })),
    houses: await q(`SELECT a.id,a.name_en en,a.name_dv dv,a.plot_number n,${PLACED} placed,${await column(q)} i,coalesce(m.e,0) e,coalesce(m.w,0) w,m.nos,m.ln FROM addresses a LEFT JOIN (SELECT address_id,array_agg(DISTINCT list_name) FILTER (WHERE list_name IS NOT NULL) ln,count(*) FILTER (WHERE kind='electricity')::int e,count(*) FILTER (WHERE kind='water')::int w,array_agg(meter_number||' '||coalesce(sub,'') ORDER BY id) nos FROM meters WHERE active GROUP BY 1) m ON m.address_id=a.id
      WHERE a.place_id IS NULL AND ${whereSql(user, 'meter-reading.houses', 'a.location_id')} AND (m.address_id IS NOT NULL OR (a.name_en IS NOT NULL OR a.name_dv IS NOT NULL) AND NOT ${PLACED}) ORDER BY lower(coalesce(a.name_en,a.name_dv)) NULLS LAST,a.id`),
    waiting: can(user, 'prelist', 'any') && can(user, 'addmeters', 'any') ? await q(`SELECT w.id,w.name,w.who,jsonb_array_length(w.rows) n,u.username by,w.added_at at FROM list_waiting w JOIN users u ON u.id=w.added_by WHERE ${whereSql(user, 'prelist', 'w.isle')} AND ${whereSql(user, 'addmeters', 'w.isle')} ORDER BY w.id`) : [] }));
  on('GET', 'prelist/waiting/(\\d+)', at('prelist'), async ({ user, m }) => { const [w] = await q('SELECT name,who,rows,isle FROM list_waiting WHERE id=$1', [m[1]]); need(w, 'These meters were already added.', 409); need(full(user, w.isle), 'Your account does not have the right to do this.', 403); return w; });
  on('PUT', 'prelist/waiting/(\\d+)', at('prelist'), ({ user, m }) => tx(async t => { const [w] = await t('DELETE FROM list_waiting WHERE id=$1 RETURNING name,isle', [m[1]]); if (w) need(full(user, w.isle), 'Your account does not have the right to do this.', 403); if (w) await log(t, user, 'New meters refused', w.name); return {}; }));
  // Only a house without a place, and only while nobody has read its meters.
  on('PUT', 'houses/(p\\d+)', at('prelist', c => I.houses([c.m[1]])), ({ user, m, body }) => tx(async t => {
    const [i] = await I.houses([m[1]]); need(full(user, i) && can(user, DELETE, i), 'Your account does not have the right to do this.', 403); need(body.remove, 'Bad request.'); await houses.remove(t, user, m[1]); return {};
  }).then(r => { changed(); return r; }));
  // A house from a list goes to its plot. Its meters go along, see "house.moved" in meters.js.
  on('POST', 'houses/(p\\d+)/assign', at('addmeters', c => I.houses([c.m[1], c.body.to])), ({ user, m, body }) => tx(async t => {
    const [{ n }] = await t('SELECT count(*)::int n FROM meters WHERE address_id=$1 AND active', [m[1]]);
    // A name from a printed list is only for this module. The plot does not take it, unless someone who may change names says so.
    const w = body.name !== 'new' && await printed.isListed(t, m[1]), id = w ? await printed.place(t, user, w.id, body.to, w.name) : await houses.assign(t, user, m[1], body.to, body.name); return { id, meters: n };
  }).then(r => { changed(); return r; }));

  /* ---------- a named list: remove it, or take it back to paper ---------- */
  on('PUT', 'lists/named', at(['read', 'assign']), ({ user, body }) => tx(async t => {
    const u = Number(body.user) || Number(user.id), own = body.own !== false, M = str(body.month, 7); need(/^20\d\d-(0[1-9]|1[0-2])$/.test(M), 'Choose a month.'); need(own && u === Number(user.id) || can(user, 'assign', 'any'), 'Your account does not have the right to do this.', 403);
    const r = await t(`DELETE FROM reading_lists WHERE month=$1 AND user_id=$2 AND own=$3 AND name=$4${own && u === Number(user.id) ? '' : ` AND meter_id IN (SELECT id FROM meters m WHERE ${here(user, 'assign')})`} RETURNING 1`, [M + '-01', u, own, str(body.name, 80)]); await log(t, user, 'Reading list removed', `${str(body.name, 80) || 'List'}, ${M}`); return { removed: r.length };
  }));
  on('GET', 'lists/named.xlsx', at(['read', 'assign', 'check']), async ({ user, url, res }) => {
    const g = k => url.searchParams.get(k), u = Number(g('u')) || Number(user.id), M = g('m') ?? ''; need(/^20\d\d-(0[1-9]|1[0-2])$/.test(M), 'Choose a month.'); need(u === Number(user.id) || can(user, 'assign', 'any') || can(user, 'check', 'any'), 'Your account does not have the right to do this.', 403); const day = d => d && new Date(d.getTime() + 5 * 36e5).toISOString().slice(0, 10).split('-').reverse().join('-');
    const R = await q(`SELECT l.pos,l.taken_from,a.name_en en,a.name_dv dv,a.plot_number n,m.kind,m.label,m.business::int,m.meter_number no,m.sub,m.phases,m.ctype,p.value::float pv,p.taken_at pa,c.value::float v,c.taken_at at,CASE WHEN ${here(user, 'contacts')} THEN m.phone END tel FROM reading_lists l JOIN meters m ON m.id=l.meter_id JOIN addresses a ON a.id=m.address_id
      LEFT JOIN LATERAL (SELECT value,taken_at FROM counted WHERE meter_id=m.id AND month<$1 ORDER BY month DESC,(status='accepted') DESC,taken_at DESC LIMIT 1) p ON true LEFT JOIN LATERAL (SELECT value,taken_at FROM counted WHERE meter_id=m.id AND month=$1 ORDER BY (status='accepted') DESC,taken_at DESC LIMIT 1) c ON true WHERE l.month=$1 AND l.user_id=$2 AND l.own=$3 AND l.name=$4 AND ${u === Number(user.id) ? here(user, 'meters') : inIsles(some(user, 'assign', 'check'), LOC)} ORDER BY l.pos NULLS LAST,a.name_en,m.id`, [M + '-01', u, g('own') !== '0', g('name') ?? '']); need(R.length, 'This list is empty.', 404);
    const S = new Map((await businesses.list(q)).map(b => [Number(b.id), b.en || b.dv]));
    const nr = r => /(\d+)$/.exec(r.label ?? '')?.[1], b = workbook('List', ['#', 'Sub', 'Address', 'Type', 'Meter No', 'Pre Reading Date', 'Pre Reading', 'Reading', 'Date'], R.map((r, i) => [r.pos ?? i + 1, r.sub, [(S.get(r.business) ?? title(r)) + (nr(r) && /^Meter/.test(r.label) ? ` ${nr(r)}` : ''), r.kind === 'electricity' ? `(${r.phases ?? 1}.PH)` : '', r.tel].filter(Boolean).join(' '), r.ctype, r.no, day(r.pa), r.pv, r.v, day(r.at)]), [7, 15, 44, 7, 18, 17, 14, 14, 12]);
    res.writeHead(200, { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${(g('name') || 'List').replace(/[^\w .-]+/g, ' ')} ${M}.xlsx"`, 'Cache-Control': 'no-store' }); res.end(b); return res;
  });
}
