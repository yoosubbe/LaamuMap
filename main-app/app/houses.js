// Everything that makes, renames, moves or removes a house. The main app owns the houses, modules ask for changes here.
import { can } from './rights.js';
export const norm = s => (s ?? '').normalize('NFC').toLowerCase().replace(/[\s'’"().,_/-]+/g, '');
// How many letters two names differ. 9 means: too different to look at.
export const far = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
// True when the house "a" has a plot on the map in use.
// Written with lists, not with EXISTS ... OR: with all islands that took the database more than a second each time.
const NOW9 = "FROM plot_shapes s JOIN map_versions v ON v.id=s.map_version_id";
export const PLACED = `(a.id IN (SELECT s.address_id ${NOW9} WHERE v.is_current) OR a.id IN (SELECT b.place_id ${NOW9} JOIN addresses b ON b.id=s.address_id WHERE v.is_current AND b.place_id IS NOT NULL))`;

// Every new house takes the next number. Numbers of houses that are gone stay with them, so Undo and old links cannot meet another house.
export const lastNo = async t => { await t('SELECT pg_advisory_xact_lock(1901)'); return Number((await t('SELECT greatest((SELECT max(substr(id,2)::int) FROM addresses),(SELECT max(substr(id,2)::int) FROM gone_ids),0) n'))[0].n); };
export const idOf = n => 'p' + String(n).padStart(4, '0');
export const CONTACT = "lower(trim(both ' .' from label)) IN ('contact number','contact no')";

/* ---------- almost the same name ---------- */
// One way of writing for sounds that people spell in more than one way.
const plain = s => norm(s).replace(/(aa|ah)/g, 'a').replace(/(oo|ou)/g, 'u').replace(/(ee|ey)/g, 'i').replace(/ph/g, 'f').replace(/(.)\1/g, '$1'), marks = s => norm(s).replace(/[\u07a6-\u07b0]/g, '');
const digits = s => (s.match(/\d+/g) ?? []).join(','), gaps = (s, d) => { let L = new Set([s]); const o = new Set(L); for (let k = 0; k < d; k++) { const N = new Set(); for (const w of L) for (let i = 0; i < w.length; i++) { const x = w.slice(0, i) + w.slice(i + 1); if (!o.has(x)) { o.add(x); N.add(x); } } L = N; } return o; };
const room = s => s.length >= 9 ? 2 : s.length >= 5 ? 1 : 0;
export function alikeIn(H, no = new Set()) {
  const O = H.map(h => ({ h, e: norm(h.en), p: plain(h.en), d: norm(h.dv), m: marks(h.dv) })), pairs = new Map(), meet = (key) => { const B = new Map(); O.forEach((o, i) => { for (const k of key(o)) if (k) B.get(k)?.push(i) ?? B.set(k, [i]); }); for (const L of B.values()) if (L.length > 1 && L.length < 40) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (L[i] !== L[j]) pairs.set(Math.min(L[i], L[j]) * 1e5 + Math.max(L[i], L[j]), 1); };
  meet(o => [o.p]); meet(o => [o.d]); meet(o => o.e.length > 4 ? gaps(o.e, room(o.e)) : []); meet(o => o.d.length > 6 ? gaps(o.d, 1) : []);
  const out = []; for (const k of pairs.keys()) {
    const a = O[Math.floor(k / 1e5)], b = O[k % 1e5], id = [a.h.id, b.h.id].sort(); if (no.has(id.join()) || a.h.i !== b.h.i) continue; if (digits(a.e + a.d) !== digits(b.e + b.d) && digits(a.e) !== digits(b.e)) continue;
    const de = a.e && b.e ? a.e === b.e ? 0 : a.p === b.p ? .5 : far(a.e, b.e) : null, dd = a.d && b.d ? a.d === b.d ? 0 : a.m === b.m ? .5 : far(a.d, b.d) : null;
    // Clearly another name in one of the two languages: two different houses.
    if (de > room(a.e.length < b.e.length ? a.e : b.e) + .4 && !(dd === 0) || dd > 2 || de === null && dd === null || de > 4) continue;
    const same = de === 0 && (a.h.en ?? '').trim().toLowerCase() === (b.h.en ?? '').trim().toLowerCase() && !(dd > 0), why = same ? 'same' : de === 0 && !(dd > 0) ? 'space' : 'letters';
    out.push({ a: a.h, b: b.h, why, s: (de ?? .3) + (dd ?? .3) + (a.h.placed && b.h.placed ? .4 : 0) + (same && a.h.placed && b.h.placed ? 1 : 0) });
  }
  return out.sort((x, y) => x.s - y.s || (x.a.en ?? '').localeCompare(y.a.en ?? '')).map(({ s, ...x }) => x);
}

export function houseTools({ need, str, log, tell, whole }) {
  const nextId = async t => idOf(await lastNo(t) + 1), named = a => a.name_en || a.name_dv || (a.plot_number ? `Plot ${a.plot_number}` : a.id);
  // Another spelling of the same house, so that lists find it next time.
  const alias = async (t, id, name) => { const w = norm(name), [a] = await t('SELECT name_en,name_dv FROM addresses WHERE id=$1', [id]); if (w && a && w !== norm(a.name_en) && w !== norm(a.name_dv)) await t('INSERT INTO house_names VALUES($1,$2) ON CONFLICT(name) DO UPDATE SET address_id=$2', [w, id]); };
  // Rows of modules that did not listen themselves.
  const others = async (t, from, to) => { for (const f of await t("SELECT c.conrelid::regclass::text tb,a.attname col FROM pg_constraint c JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1] WHERE c.contype='f' AND c.confrelid='addresses'::regclass")) if (!['address_details', 'house_names', 'addresses', 'plot_shapes', 'businesses'].includes(f.tb)) await t(`UPDATE ${f.tb} SET ${f.col}=$2 WHERE ${f.col}=$1 AND NOT EXISTS(SELECT 1 FROM ${f.tb} WHERE ${f.col}=$2)`, [from, to]); };
  return {
    norm, far, PLACED, alias,
    // island: the number of its island, Fonadhoo without it.
    async create(t, name, island = 1) { const id = await nextId(t); await t('INSERT INTO addresses(id,name_en,is_address,unverified,location_id) VALUES($1,$2,true,false,$3)', [id, name, island]); return id; },
    async contact(t, id, tel) {
      const f = (await t("SELECT id FROM detail_fields WHERE lower(label)='contact number' AND NOT hidden LIMIT 1"))[0]?.id ?? (await t("INSERT INTO detail_fields(label,kind,about,position) SELECT 'Contact number','phone','contact',coalesce(max(position),0)+1 FROM detail_fields RETURNING id"))[0].id;
      await t('INSERT INTO address_details VALUES($1,$2,$3) ON CONFLICT(address_id,field_id) DO UPDATE SET value=$3', [id, f, tel]);
    },
    // Only a house that never had a plot. Modules say no, or remove their own things, when they hear "house.removing".
    async remove(t, user, id) {
      whole();
      const [h] = await t(`SELECT a.*,${PLACED} placed FROM addresses a WHERE id=$1 FOR UPDATE`, [id]); need(h && !h.placed && !h.place_id && !h.is_place, 'This house was not found.', 404);
      need(!(await t('SELECT 1 FROM plot_shapes WHERE address_id=$1 LIMIT 1', [h.id])).length, 'This house was on an older map, so it stays.', 409); need(!(await t('SELECT 1 FROM businesses WHERE address_id=$1 LIMIT 1', [h.id])).length, 'This house has a business. Remove that first.', 409);
      await tell(t, 'house.removing', { id: h.id, user }); await t('DELETE FROM address_details WHERE address_id=$1', [h.id]); await t('DELETE FROM addresses WHERE id=$1', [h.id]); await log(t, user, 'House removed', h.name_en || h.name_dv);
    },
    // A house from a list goes to its plot. The plot keeps its own number, so old links still work.
    // how: 'same' it is the house that stands there, 'new' the plot gets the name of this house.
    async assign(t, user, id, to, how) {
      whole();
      const [h] = await t(`SELECT a.*,${PLACED} placed FROM addresses a WHERE id=$1`, [id]); need(h && !h.place_id, 'This house was not found.', 404); need(!h.placed, 'This house already has its place on the map.', 409); const [x] = await t('SELECT coalesce(place_id,id) id FROM addresses WHERE id=$1', [String(to ?? '')]), [p] = x ? await t(`SELECT a.*,${PLACED} placed FROM addresses a WHERE id=$1`, [x.id]) : []; need(p?.placed && p.id !== h.id, 'Choose a plot on the map.'); await t('SELECT 1 FROM addresses WHERE id=ANY($1) FOR UPDATE', [[h.id, p.id]]);
      const named = !!(p.name_en || p.name_dv), rename = how === 'new' && named; if (rename) need(can(user, 'edit', p.location_id), 'Your account cannot change names.', 403); need(!named || rename || how === 'same', `${p.name_en || p.name_dv} is on this plot. Say if it is the same house.`, 409);
      if (!named || rename) await t('UPDATE addresses SET name_en=$2,name_dv=$3,is_address=true,unverified=false,category_id=coalesce(category_id,$4),plot_number=coalesce(plot_number,$5),updated_at=now() WHERE id=$1', [p.id, h.name_en, h.name_dv, h.category_id, h.plot_number]); else for (const w of [h.name_en, h.name_dv]) await alias(t, p.id, w);
      await t('UPDATE house_names SET address_id=$2 WHERE address_id=$1', [h.id, p.id]);
      await tell(t, 'house.moved', { from: h.id, to: p.id, why: 'assigned', user }); await t('UPDATE businesses SET address_id=$2 WHERE address_id=$1', [h.id, p.id]);
      await t('INSERT INTO address_details SELECT $2,field_id,value FROM address_details WHERE address_id=$1 ON CONFLICT DO NOTHING', [h.id, p.id]); await t('DELETE FROM address_details WHERE address_id=$1', [h.id]);
      // Everything else that points to the house moves along, also things that later versions add.
      await others(t, h.id, p.id);
      await t('DELETE FROM shops WHERE address_id=$1', [h.id]); const old = (await t('SELECT 1 FROM plot_shapes WHERE address_id=$1 LIMIT 1', [h.id])).length; if (old) await t('UPDATE addresses SET name_en=NULL,name_dv=NULL WHERE id=$1', [h.id]); else await t('DELETE FROM addresses WHERE id=$1', [h.id]);
      await log(t, user, 'House assigned', `${h.name_en || h.name_dv}${named ? `, on the plot of ${p.name_en || p.name_dv}` : ''}`); return p.id;
    },
    async contacts(t) { return t(`SELECT DISTINCT ON (d.address_id) d.address_id id,d.value phone FROM address_details d JOIN detail_fields f ON f.id=d.field_id WHERE ${CONTACT} AND d.value<>'' ORDER BY d.address_id,f.hidden,f.position`); },
    async contactOf(t, id) { return (await t(`SELECT d.value FROM address_details d JOIN detail_fields f ON f.id=d.field_id WHERE ${CONTACT} AND d.value<>'' AND d.address_id=$1 ORDER BY f.hidden,f.position LIMIT 1`, [id]))[0]?.value ?? null; },
    async alike(t) {
      const H = await t(`SELECT a.id,a.name_en en,a.name_dv dv,a.plot_number n,a.location_id i,${PLACED} placed FROM addresses a WHERE a.place_id IS NULL AND (a.name_en IS NOT NULL OR a.name_dv IS NOT NULL) AND (a.is_address OR a.is_place) ORDER BY a.id`);
      return alikeIn(H, new Set((await t('SELECT a,b FROM not_same')).map(x => `${x.a},${x.b}`)));
    },
    async different(t, user, a, b) {
      [a, b] = [String(a), String(b)].sort(); const L = await t('SELECT * FROM addresses WHERE id IN ($1,$2)', [a, b]); need(L.length === 2, 'This house was not found.', 404); need(can(user, 'edit', L.map(x => x.location_id)), 'Your account cannot change names.', 403);
      await t('INSERT INTO not_same(a,b,by_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [a, b, user.id]); await log(t, user, 'Not the same house', L.map(named).join(' and ')); return {};
    },
    // Two houses become one. Everything of both goes to the house that is left, and "saved" holds what Undo needs.
    async merge(t, user, o) {
      whole(); need(o.a !== o.b, 'Choose two different houses.');
      const L = await t(`SELECT a.*,${PLACED} placed FROM addresses a WHERE id=ANY($1) ORDER BY id FOR UPDATE`, [[String(o.a), String(o.b)]]); need(L.length === 2 && L.every(a => !a.place_id), 'One of these houses was not found. Look at the list again.', 409); need(can(user, 'edit', L.map(x => x.location_id)), 'Your account cannot change names.', 403);
      let A = L.find(x => x.id === o.a), B = L.find(x => x.id === o.b); if (!A.placed && B.placed || A.placed === B.placed && B.is_place && !A.is_place) [A, B] = [B, A]; need(!A.placed || !B.placed || A.location_id === B.location_id, 'These houses are on different islands.', 409); need(!(A.is_place && B.is_place), 'Both are joined places. Split one of them first.', 409);
      const en = str(o.en) || null, dv = str(o.dv) || null; need(en || dv, 'Choose the right name.'); const row = ({ placed, ...x }) => x, both = A.placed && B.placed, made = both && !A.is_place;
      let T = A; if (made) { const id = await nextId(t); [T] = await t('INSERT INTO addresses(id,name_en,name_dv,category_id,plot_number,is_place,unverified,is_address,door_x,door_y,location_id,drawing_id) VALUES($1,$2,$3,$4,$5,true,false,true,$6,$7,$8,$9) RETURNING *', [id, en, dv, A.category_id ?? B.category_id, A.plot_number ?? B.plot_number, A.door_x ?? B.door_x, A.door_y ?? B.door_y, A.location_id, A.drawing_id]); }
      const [{ id: merge }] = await t("INSERT INTO merges(address_id,saved,made_by) VALUES($1,'{}',$2) RETURNING id", [T.id, user.id]);
      const detailsOf = async id => Object.fromEntries((await t('SELECT field_id,value FROM address_details WHERE address_id=$1', [id])).map(d => [d.field_id, d.value])), kinds = new Map((await t('SELECT id,kind FROM detail_fields')).map(f => [f.id, f.kind]));
      const S = { made, both, was: row(made ? A : T), before: await detailsOf(T.id), from: [] }, D = { ...S.before };
      for (const F of made ? [A, B] : [B]) {
        const f = { row: row(F), details: await detailsOf(F.id) }; for (const [k, v] of Object.entries(f.details)) if (!D[k]) D[k] = v; else if (D[k].toLowerCase() !== v.toLowerCase() && kinds.get(+k) === 'text') D[k] += ', ' + v;
        await tell(t, 'house.moved', { from: F.id, to: T.id, why: 'merged', user, merge });
        f.names = (await t('UPDATE house_names SET address_id=$2 WHERE address_id=$1 RETURNING name', [F.id, T.id])).map(x => x.name); f.biz = (await t('UPDATE businesses SET address_id=$2 WHERE address_id=$1 RETURNING id', [F.id, T.id])).map(x => x.id);
        f.photos = await t('SELECT id,status FROM house_photos WHERE address_id=$1', [F.id]); await t("UPDATE house_photos SET status='old' WHERE address_id=$1 AND status='live' AND slot IN (SELECT slot FROM house_photos WHERE address_id=$2 AND status='live')", [F.id, T.id]); await t('UPDATE house_photos SET address_id=$2 WHERE address_id=$1', [F.id, T.id]);
        [f.shop] = await t('SELECT * FROM shops WHERE address_id=$1', [F.id]); f.shopMoved = (await t('UPDATE shops SET address_id=$2 WHERE address_id=$1 AND NOT EXISTS(SELECT 1 FROM shops WHERE address_id=$2) RETURNING 1', [F.id, T.id])).length > 0; if (!f.shopMoved) await t('DELETE FROM shops WHERE address_id=$1', [F.id]);
        f.asked = (await t('UPDATE corrections SET address_id=$2 WHERE address_id=$1 RETURNING id', [F.id, T.id])).map(x => x.id); f.aimed = (await t('UPDATE corrections SET target_id=$2 WHERE target_id=$1 RETURNING id', [F.id, T.id])).map(x => x.id);
        await t('DELETE FROM address_details WHERE address_id=$1', [F.id]);
        if (both) await t('UPDATE addresses SET place_id=$2 WHERE id=$1', [F.id, T.id]); else { await others(t, F.id, T.id); f.gone = !(await t('SELECT 1 FROM plot_shapes WHERE address_id=$1 LIMIT 1', [F.id])).length; if (f.gone) await t('DELETE FROM addresses WHERE id=$1', [F.id]); else await t('UPDATE addresses SET name_en=NULL,name_dv=NULL WHERE id=$1', [F.id]); }
        S.from.push(f);
      }
      for (const k in D) await t('INSERT INTO address_details VALUES($1,$2,$3) ON CONFLICT(address_id,field_id) DO UPDATE SET value=$3', [T.id, +k, D[k]]); S.after = D;
      // The other spelling still finds the house. A name that was only in a private list stays private.
      const also = new Set([...A.also ?? [], ...B.also ?? []]), now = [norm(en), norm(dv)], hidden = []; for (const F of [A, B]) for (const w of [F.name_en, F.name_dv]) if (w && !now.includes(norm(w))) F.placed ? also.add(w) : hidden.push(w); S.also = [...also].filter(w => !now.includes(norm(w)));
      await t('UPDATE addresses SET name_en=$2,name_dv=$3,also=$4,is_address=true,unverified=false,category_id=coalesce(category_id,$5),plot_number=coalesce(plot_number,$6),mark=coalesce(mark,$7),updated_at=now() WHERE id=$1', [T.id, en, dv, S.also, B.category_id, B.plot_number, A.mark ?? B.mark]);
      S.hidden = []; for (const w of hidden) if (!(await t('SELECT 1 FROM house_names WHERE name=$1', [norm(w)])).length) { await alias(t, T.id, w); S.hidden.push(norm(w)); }
      S.set = { en, dv }; await t('UPDATE merges SET saved=$2 WHERE id=$1', [merge, JSON.stringify(S)]); await log(t, user, 'Two houses made one', `${named(A)} and ${named(B)}`, null, { name: en ?? dv }); return { id: T.id, merge };
    },
    async unmerge(t, user, merge) {
      whole(); const [m] = await t('SELECT * FROM merges WHERE id=$1 FOR UPDATE', [Number(merge) || 0]); need(m && !m.undone_at, 'This was already undone.', 409); const S = m.saved, to = m.address_id;
      need(!(await t('SELECT 1 FROM merges WHERE address_id=$1 AND undone_at IS NULL AND id>$2', [to, m.id])).length, 'Another house was added after this. Undo that one first.', 409);
      const [T] = await t('SELECT * FROM addresses WHERE id=$1 FOR UPDATE', [to]); need(T && !T.place_id, 'This house was changed too much since then, so it cannot be undone.', 409); need(can(user, 'edit', T.location_id), 'Your account cannot change names.', 403);
      if (S.both) need((await t('SELECT id FROM addresses WHERE id=ANY($1) AND place_id=$2', [S.from.map(f => f.row.id), to])).length === S.from.length, 'This house was changed too much since then, so it cannot be undone.', 409);
      const cur = Object.fromEntries((await t('SELECT field_id,value FROM address_details WHERE address_id=$1', [to])).map(d => [d.field_id, d.value])), first = S.from[0].row.id;
      if (S.made) await t('DELETE FROM address_details WHERE address_id=$1', [to]); else for (const k in S.after) if (cur[k] === S.after[k]) { if (S.before[k]) await t('UPDATE address_details SET value=$3 WHERE address_id=$1 AND field_id=$2', [to, +k, S.before[k]]); else await t('DELETE FROM address_details WHERE address_id=$1 AND field_id=$2', [to, +k]); }
      await t('DELETE FROM house_names WHERE address_id=$1 AND name=ANY($2)', [to, S.hidden]); const live = new Set((await t('SELECT id FROM detail_fields')).map(f => f.id));
      if (!S.made) await t('UPDATE addresses SET name_en=CASE WHEN name_en IS NOT DISTINCT FROM $2 AND name_dv IS NOT DISTINCT FROM $3 THEN $4 ELSE name_en END,name_dv=CASE WHEN name_en IS NOT DISTINCT FROM $2 AND name_dv IS NOT DISTINCT FROM $3 THEN $5 ELSE name_dv END,also=$6,category_id=CASE WHEN category_id IS NOT DISTINCT FROM $7 THEN $8 ELSE category_id END,plot_number=CASE WHEN plot_number IS NOT DISTINCT FROM $9 THEN $10 ELSE plot_number END,mark=CASE WHEN mark IS NOT DISTINCT FROM $11 THEN $12 ELSE mark END,updated_at=now() WHERE id=$1',
        [to, S.set.en, S.set.dv, S.was.name_en, S.was.name_dv, S.was.also ?? [], S.was.category_id ?? S.from[0].row.category_id, S.was.category_id, S.was.plot_number ?? S.from[0].row.plot_number, S.was.plot_number, S.was.mark ?? S.from[0].row.mark ?? null, S.was.mark ?? null]);
      for (const f of S.from) {
        const id = f.row.id, r = f.row; if (f.row.category_id && !(await t('SELECT 1 FROM categories WHERE id=$1', [r.category_id])).length) r.category_id = null;
        if (f.gone) await t('INSERT INTO addresses(id,name_en,name_dv,block,plot_number,is_address,unverified,category_id,also,door_x,door_y,mark,location_id,drawing_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,coalesce((SELECT id FROM drawings WHERE id=$14),CASE WHEN $14::int IS NOT NULL THEN $15::int END))', [id, r.name_en, r.name_dv, r.block, r.plot_number, r.is_address, r.unverified, r.category_id, r.also ?? [], r.door_x, r.door_y, r.mark ?? null, r.location_id ?? 1, r.drawing_id ?? null, T.drawing_id]); else await t('UPDATE addresses SET name_en=$2,name_dv=$3,place_id=NULL WHERE id=$1', [id, r.name_en, r.name_dv]);
        // What was typed on the joined address since then is kept on the first house.
        const D = { ...f.details }; if (S.made && id === first) for (const k in cur) if (cur[k] !== S.after[k]) D[k] = cur[k]; for (const k in D) if (live.has(+k)) await t('INSERT INTO address_details VALUES($1,$2,$3) ON CONFLICT(address_id,field_id) DO UPDATE SET value=$3', [id, +k, D[k]]);
        await tell(t, 'house.unmerged', { merge: m.id, from: id, to, user });
        await t('UPDATE house_names SET address_id=$1 WHERE name=ANY($2) AND address_id=$3', [id, f.names, to]); await t('UPDATE businesses SET address_id=$1 WHERE id=ANY($2) AND address_id=$3', [id, f.biz, to]);
        await t('UPDATE house_photos SET address_id=$1 WHERE id=ANY($2) AND address_id=$3', [id, f.photos.map(p => p.id), to]); await t("UPDATE house_photos p SET status='live' WHERE id=ANY($2) AND address_id=$1 AND status='old' AND NOT EXISTS(SELECT 1 FROM house_photos x WHERE x.address_id=$1 AND x.slot=p.slot AND x.status='live')", [id, f.photos.filter(p => p.status === 'live').map(p => p.id)]);
        if (f.shop) { if (f.shopMoved) await t('UPDATE shops SET address_id=$1 WHERE address_id=$2', [id, to]); else await t('INSERT INTO shops(address_id,public,phone,week,friday,note) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING', [id, f.shop.public, f.shop.phone, f.shop.week, f.shop.friday, f.shop.note]); }
        await t('UPDATE corrections SET address_id=$1 WHERE id=ANY($2) AND address_id=$3', [id, f.asked, to]); await t('UPDATE corrections SET target_id=$1 WHERE id=ANY($2) AND target_id=$3', [id, f.aimed, to]);
      }
      // The joined address goes away again. What came to it afterwards stays with the first house.
      if (S.made) { await tell(t, 'house.moved', { from: to, to: first, why: 'split', user }); await t('UPDATE businesses SET address_id=$2 WHERE address_id=$1', [to, first]); await t("UPDATE house_photos SET status='old' WHERE address_id=$1 AND status='live'", [to]); await t('UPDATE house_photos SET address_id=$2 WHERE address_id=$1', [to, first]); await t('UPDATE house_names SET address_id=$2 WHERE address_id=$1', [to, first]); await t('UPDATE corrections SET address_id=$2 WHERE address_id=$1', [to, first]); await t('UPDATE corrections SET target_id=$2 WHERE target_id=$1', [to, first]); await t('UPDATE addresses SET place_id=NULL WHERE place_id=$1', [to]); await t('DELETE FROM shops WHERE address_id=$1', [to]); await t('DELETE FROM addresses WHERE id=$1', [to]); }
      await t('UPDATE merges SET undone_at=now() WHERE id=$1', [m.id]); await log(t, user, 'Undone, two houses again', S.from.length > 1 ? S.from.map(f => named(f.row)).join(' and ') : `${named(S.was)} and ${named(S.from[0].row)}`); return { id: S.made ? first : to };
    },
  };
}
