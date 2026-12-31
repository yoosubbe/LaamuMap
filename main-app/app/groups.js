// People and groups. A group has a name, islands and ticks. A person with a group has only the ticks of their groups, each on the islands of its own group.
import { limitOf, LIMIT } from './devices.js';
import { DAILY, dayFrom, dayOf, settleFree } from './free.js';
import { can, GROUPS, RIGHTS, RIGHT, WHOLE, complete, at, withGrants, everything, settleRights } from './rights.js';
// Buttons that are work with a beginning and an end, so the app never starts with them.
const NOT_FIRST = ['position', 'collect'];
export function peopleRoutes({ on, need, str, q, tx, log, host, hash, pass, uname, devices, usedBy }) {
  const free = r => RIGHTS.includes(r) && !host.offRights().has(r), clean = L => complete((Array.isArray(L) ? L : []).map(String).filter(free)).filter(free), known = L => L.filter(r => RIGHTS.includes(r));
  const NOT = 'You can only give or take away rights that you have yourself.';
  // Has "user" everything that this group gives? isles: null is all.
  const holds = (user, rights, isles) => known(rights).filter(r => free(r)).every(r => isles === null ? can(user, r) : can(user, r, isles) || !isles.length);
  // Has "user" everything that this person has? Otherwise they may not touch the account.
  const over = (user, o) => [...o.grants].every(([r, s]) => s === null ? can(user, r) : can(user, r, [...s]));
  const one = async (t, id) => { const [o] = await t('SELECT * FROM users WHERE id=$1', [id]); need(o, 'Not found.', 404); return (await withGrants(t, [o], host.offRights()))[0]; };
  // Somebody always keeps every right on every island. "before" is asked first, so that an app that never had one is not stuck.
  const boss = async t => (await withGrants(t, await t('SELECT * FROM users WHERE active'))).some(everything);
  const kept = async (t, before) => { await settleRights(t); need(!before || await boss(t), 'This is the only account with all rights on all islands. Give all rights to someone else first.'); };
  const lock = t => t('LOCK TABLE users,people_groups,group_people IN EXCLUSIVE MODE');
  // What someone could do until now is remembered for a while: work that waits on a phone without internet is not lost, a module asks "might".
  // The limits are looked at here too, because a person can get another one in many ways: their own, a group, joining, leaving. More devices than the new limit: the longest unused are signed out.
  const change = (user, token, f) => tx(async t => {
    await lock(t); const all9 = async () => new Map((await withGrants(t, await t('SELECT * FROM users'))).map(u => [Number(u.id), u])), old = await all9(), had = new Map([...old].map(([id, u]) => [id, u.grants])), r = await f(t); await settleRights(t); await settleFree(t); const next = await all9(), have = new Map([...next].map(([id, u]) => [id, u.grants]));
    for (const [id, u] of next) { const o = old.get(id), a = o ? limitOf(o) : 0, b = limitOf(u); if (o && (a !== b || DAILY.some(k => limitOf(o, k) !== limitOf(u, k)))) need(over(user, o), `${u.username} has rights that you do not have, so you cannot change their limits.`, 403); if (a === b) continue; const L = await devices.trim(t, id, b, token); if (L.length) await log(t, user, 'Devices signed out', u.username, null, { devices: L.map(s => s.kind ?? 'Device').join(', ') }); }
    const all = [0, ...(await t('SELECT id FROM locations')).map(l => l.id)], gone = [];
    for (const [id, G] of had) for (const [what, s] of G) { const n = have.get(id)?.get(what); if (n === null) continue; for (const i of s ?? all) if (!n?.has(i)) gone.push([id, what, i]); }
    if (gone.length) { await t("DELETE FROM rights_ended WHERE at<now()-interval '90 days'"); await t('INSERT INTO rights_ended(user_id,what,isle) SELECT * FROM unnest($1::bigint[],$2::text[],$3::int[]) ON CONFLICT(user_id,what,isle) DO UPDATE SET at=now()', [0, 1, 2].map(k => gone.map(x => x[k]))); } return r;
  });
  const isleNames = async (t, isles) => isles === null ? 'All islands' : (await t('SELECT name FROM locations WHERE id=ANY($1) ORDER BY position,id', [isles])).map(l => l.name).join(', ') || 'No island';
  // The first group ends the rights of the person's own. Leaving the last one does not bring them back.
  const join = async (t, group, L, only) => { if (!L.length) return; await t('INSERT INTO group_people(group_id,user_id) SELECT $1,unnest($2::bigint[]) ON CONFLICT DO NOTHING', [group, L]); if (only) return; await t("UPDATE users SET by_groups=true,rights='{}' WHERE id=ANY($1::bigint[]) AND NOT by_groups", [L]); };

  on('GET', 'rights', at(['people', 'history']), async () => host.groups().map(({ id, name, icon, rights, off, module }) => { const see = host.mods.find(m => m.id === id)?.man.see; return { id, name, icon, rights: rights.map(r => ({ ...r, see: r.see ?? (r.key === see || /^See\b/i.test(r.name) || undefined) })), off, module }; }));
  // A limit from the screen. undefined: not sent. null: none is set here. 0: no limit, only for one person.
  const limit = (v, own) => { if (v === undefined) return undefined; if (v === null) return null; const n = Number(v); need(Number.isInteger(n) && (own && n === 0 || n >= LIMIT.min && n <= LIMIT.max), `Choose a number from ${LIMIT.min} to ${LIMIT.max}.`); return n; };
  const setLimit = (t, table, id, n) => t(`UPDATE ${table} SET limits=CASE WHEN $2::int IS NULL THEN limits-'devices' ELSE limits||jsonb_build_object('devices',$2::int) END WHERE id=$1`, [id, n]), said = (n, none) => n == null ? none : n || 'no limit';
  // The limits for a day (free.js). Only the ones that were sent change.
  const setDay = async (t, table, id, day) => { for (const k in day) await t(`UPDATE ${table} SET limits=CASE WHEN $3::int IS NULL THEN limits-$2::text ELSE limits||jsonb_build_object($2::text,$3::int) END WHERE id=$1`, [id, k, day[k]]); };
  const DAYS = { search: 'searches a day', way: 'directions a day', open: 'houses opened a day' }, dayDiff = (was, day, none, before, after) => { for (const k in day) if ((was[k] ?? null) !== day[k]) { before[DAYS[k]] = said(was[k], none); after[DAYS[k]] = said(day[k], none); } };

  // The first page from the screen. undefined: not sent. null: none. A new one has to be a button of the menu, the old one may stay while its module is switched off.
  const pageName = k => { if (k === 'view') return 'View'; for (const g of GROUPS) for (const r of g.rights) if (r.menu && !NOT_FIRST.includes(r.key) && (g.module ? `${g.id}/${r.menu}` : r.menu) === k) return r.name; };
  const first = (v, had, own) => { if (v === undefined) return had ?? null; if (v === null || v === '') return null; need(typeof v === 'string' && (v === had || own && v === 'last' || pageName(v)), 'This page cannot be the first page.'); return v; };
  const sayFirst = (v, none) => v == null ? none : v === 'last' ? 'the page used last' : pageName(v) ?? v;

  on('GET', 'users', 'people', async ({ token }) => { const F = new Set((await q('SELECT p.user_id::int u FROM group_people p JOIN people_groups g ON g.id=p.group_id WHERE g.free')).map(x => x.u)), N = await usedBy((await q('SELECT id::int FROM users')).map(u => u.id)), C = await q('SELECT user_id::int u,what,isle,give FROM user_changes ORDER BY what,isle'), S = await devices.list(q, (await q('SELECT id::int FROM users')).map(u => u.id), token); return (await withGrants(q, await q('SELECT id::int,username,rights,by_groups,changed,active,must_change_password waiting,limits,first_page,registered_at,approved FROM users ORDER BY active DESC,lower(username)'), host.offRights())).map(u => ({ id: u.id, username: u.username, rights: u.rights, active: u.active, waiting: u.waiting, own: !u.by_groups, groups: u.groups, limitGroups: u.limitGroups, limit: u.limits.devices ?? null, first: u.first_page ?? null, day: dayOf(u.limits), used: N.get(u.id) ?? {}, free: F.has(u.id) || undefined, registered: u.registered_at ?? undefined, approved: u.approved, devices: S.filter(s => s.u === u.id).map(devices.face), changes: C.filter(c => c.u === u.id && RIGHTS.includes(c.what)).map(({ u: _, ...c }) => c) })); });
  on('POST', 'users', 'people', async ({ user, token, body }) => {
    const u = uname(body.username), w = clean(body.rights), h = await hash(pass(body.password)), L = groupIds(body); need(w.every(r => can(user, r)), NOT, 403); need(!w.length || !L?.length, 'Choose groups or own rights, not both.');
    const lim = limit(body.limit, true), X = groupIds(body, 'limitGroups'), day = dayFrom(need, body.day, true), page = first(body.first, null, true);
    return change(user, token, async t => {
      const [r] = await t('INSERT INTO users(username,password_hash,rights,first_page) VALUES($1,$2,$3,$4) RETURNING id::int', [u, h, w, page]); const G = L?.length ? { groups: await setGroups(t, user, r.id, [], L) } : { rights: w }; if (L?.length && Array.isArray(body.changes)) { const [, b] = await singles(t, user, r.id, body.changes); if (b !== 'none') G.changes = b; } if (X?.length) G.limitGroups = await setGroups(t, user, r.id, [], X, 'limits'); if (lim != null) { await setLimit(t, 'users', r.id, lim); G.devices = said(lim); } await setDay(t, 'users', r.id, day); dayDiff({}, day, 'as the group', {}, G); if (page) G.firstPage = sayFirst(page); await log(t, user, 'Account created', u, null, G); return { id: r.id };
    });
  });
  const groupIds = (b, k = 'groups') => { if (!Array.isArray(b[k])) return null; const L = [...new Set(b[k].map(Number))]; need(L.length <= 50 && L.every(Number.isInteger), 'Bad request.'); return L; };
  async function setGroups(t, user, id, had, L, kind = 'rights') {
    const G = await t('SELECT * FROM people_groups WHERE id=ANY($1)', [[...new Set([...had, ...L])]]); need(L.every(x => G.some(g => g.id === x && g.kind === kind)), 'This group was removed. Look again.', 409);
    for (const g of G) if (had.includes(g.id) !== L.includes(g.id)) need(holds(user, g.rights, g.isles), NOT, 403);
    await t('DELETE FROM group_people p USING people_groups g WHERE p.user_id=$1 AND NOT p.group_id=ANY($2) AND g.id=p.group_id AND g.kind=$3', [id, L, kind]); for (const g of L) await join(t, g, [id], kind === 'limits'); return G.filter(g => L.includes(g.id)).map(g => g.name).join(', ') || 'none';
  }
  // Single ticks of one person, on the islands of their groups. They are kept as differences, so later changes of the group still reach this person.
  async function singles(t, user, id, L) {
    const had = await t('SELECT what,isle,give FROM user_changes WHERE user_id=$1 ORDER BY isle,what', [id]), key = c => `${c.what} ${c.isle} ${c.give}`, names = new Map((await t('SELECT id,name FROM locations ORDER BY position,id')).map(l => [l.id, l.name])), G = await t('SELECT g.isles FROM group_people p JOIN people_groups g ON g.id=p.group_id WHERE p.user_id=$1', [id]), here = i => G.some(g => g.isles === null || g.isles.includes(i));
    need(L.length <= 5000, 'Bad request.'); const C = new Map(had.filter(c => !free(c.what)).map(c => [`${c.what} ${c.isle}`, c])); // of a module that is switched off
    for (const x of L) { const c = { what: String(x?.what), isle: Number(x?.isle), give: x?.give === true }; need(free(c.what) && !RIGHT(c.what).hidden && names.has(c.isle), 'Bad request.'); need(!WHOLE(c.what), 'This tick is only for a group with all islands.'); if (here(c.isle)) C.set(`${c.what} ${c.isle}`, c); }
    const now = [...C.values()].sort((a, b) => a.isle - b.isle || (a.what < b.what ? -1 : 1)), A = new Set(had.map(key)), B = new Set(now.map(key));
    for (const c of [...now.filter(c => !A.has(key(c))), ...had.filter(c => !B.has(key(c)))]) need(complete([c.what]).every(r => can(user, r, c.isle)), NOT, 403);
    await t('DELETE FROM user_changes WHERE user_id=$1', [id]); if (now.length) await t('INSERT INTO user_changes(user_id,what,isle,give) SELECT $1::bigint,* FROM unnest($2::text[],$3::int[],$4::boolean[])', [id, now.map(c => c.what), now.map(c => c.isle), now.map(c => c.give)]); await t('UPDATE users SET changed=$2 WHERE id=$1', [id, now.length > 0]);
    const say = L => [...names].map(([i, n]) => [n, L.filter(c => c.isle === i)]).filter(x => x[1].length).map(([n, L]) => `${n}: ${L.map(c => `${RIGHT(c.what)?.name ?? c.what} ${c.give ? 'on' : 'off'}`).join(', ')}`).join('. ') || 'none'; return [say(had), say(now)];
  }
  on('PUT', 'users/(\\d+)', 'people', async ({ user, token, m, body }) => {
    const h = body.password ? await hash(pass(body.password)) : null, L = groupIds(body), X = groupIds(body, 'limitGroups'), lim = limit(body.limit, true), day = dayFrom(need, body.day, true);
    return change(user, token, async t => {
      const o = await one(t, m[1]), was = await boss(t); need(over(user, o), 'This person has rights that you do not have, so you cannot change this account.', 403);
      const active = body.active !== false, before = { active: o.active }, after = { active }, names = async ids => (await t('SELECT name FROM people_groups WHERE id=ANY($1) ORDER BY name', [ids])).map(g => g.name).join(', ') || 'none';
      if (L && (L.length || o.groups.length)) { before[o.by_groups ? 'groups' : 'rights'] = o.by_groups ? await names(o.groups) : o.rights; after.groups = await setGroups(t, user, o.id, o.groups, L); }
      // Own rights only for someone in no group. Rights of a module that is switched off stay as they are.
      if (Array.isArray(body.rights) && !(L ?? o.groups).length) { const w = [...clean(body.rights), ...o.rights.filter(r => !free(r))]; need(RIGHTS.filter(r => w.includes(r) !== o.rights.includes(r)).every(r => can(user, r)), NOT, 403); if (w.length || !o.by_groups) await t('UPDATE users SET rights=$2,by_groups=false WHERE id=$1', [o.id, w]); if (w.length || o.rights.length) { before.rights = o.rights; after.rights = w; } }
      if (Array.isArray(body.changes)) { const [a, b] = await singles(t, user, o.id, body.changes); if (a !== b) { before.changes = a; after.changes = b; } }
      if (X && (X.length || o.limitGroups.length)) { before.limitGroups = await names(o.limitGroups); after.limitGroups = await setGroups(t, user, o.id, o.limitGroups, X, 'limits'); }
      if (lim !== undefined && lim !== (o.limits.devices ?? null)) { await setLimit(t, 'users', o.id, lim); before.devices = said(o.limits.devices, 'as the group'); after.devices = said(lim, 'as the group'); }
      await setDay(t, 'users', o.id, day); dayDiff(o.limits, day, 'as the group', before, after); if (body.approved === true && !o.approved) { await t('UPDATE users SET approved=true WHERE id=$1', [o.id]); before.approved = 'waiting'; after.approved = 'yes'; }
      const page = first(body.first, o.first_page, true); if (page !== (o.first_page ?? null)) { await t('UPDATE users SET first_page=$2 WHERE id=$1', [o.id, page]); before.firstPage = sayFirst(o.first_page, 'as the group'); after.firstPage = sayFirst(page, 'as the group'); }
      await t('UPDATE users SET active=$2,password_hash=coalesce($3,password_hash),must_change_password=must_change_password OR $3 IS NOT NULL WHERE id=$1', [o.id, active, h]); await kept(t, was);
      if (h || !active) await t('DELETE FROM sessions WHERE user_id=$1', [o.id]);
      await log(t, user, h ? 'Account changed, new password set' : 'Rights changed', o.username, before, after); return {};
    });
  });

  // Signs out one device of someone, or all of them. Not the one that asks.
  on('POST', 'users/(\\d+)/out', 'people', ({ user, token, m, body }) => tx(async t => {
    const o = await one(t, m[1]); need(over(user, o), 'This person has rights that you do not have, so you cannot sign them out.', 403);
    const L = (await devices.list(t, [o.id], token)).filter(s => !s.here && (body.all === true || s.id === body.id)); if (L.length) { await devices.out(t, L.map(s => s.id)); await log(t, user, 'Devices signed out', o.username, null, { devices: L.map(s => s.kind ?? 'Device').join(', ') }); }
    return { devices: (await devices.list(t, [o.id], token)).map(devices.face) };
  }));
  // Everyone sees their own devices.
  on('GET', 'devices', '', async ({ user, token }) => ({ max: limitOf(user), devices: (await devices.list(q, [user.id], token)).map(devices.face) }));
  on('POST', 'devices/out', '', ({ user, token, body }) => tx(async t => {
    const s = (await devices.list(t, [user.id], token)).find(s => s.id === body.id && !s.here); if (s) { await devices.out(t, [s.id]); await log(t, user, 'Device signed out', user.username, null, { device: s.kind ?? 'Device' }); }
    return { max: limitOf(user), devices: (await devices.list(t, [user.id], token)).map(devices.face) };
  }));

  /* ---------- groups ---------- */
  const read = async (t, b, had) => {
    const name = str(b.name, 40); need(name, 'Give the group a name.'); need(!(await t('SELECT 1 FROM people_groups WHERE lower(name)=lower($1) AND id<>$2', [name, had?.id ?? 0])).length, 'There is a group with this name already.');
    const kind = had?.kind ?? (b.kind === 'limits' ? 'limits' : 'rights'), max = limit(b.limit) ?? (b.limit === undefined ? had?.limits.devices ?? null : null), day = dayFrom(need, b.day), any = { ...dayOf(had?.limits), ...day }; need(kind === 'rights' || had?.free || max || Object.values(any).some(Boolean), 'Choose at least one limit.');
    const people = Array.isArray(b.people) ? [...new Set(b.people.map(Number))] : null; need(!people || people.length <= 2000 && people.every(Number.isInteger), 'Bad request.'); if (kind === 'limits') return { kind, max, day, name, isles: [], rights: [], people };
    const all = (await t('SELECT id FROM locations')).map(l => l.id), isles = b.isles === null ? null : [...new Set((Array.isArray(b.isles) ? b.isles : []).map(Number))].sort((x, y) => x - y); need(isles === null || isles.length && isles.every(i => all.includes(i)), 'Choose at least one island.');
    const rights = [...clean(b.rights), ...(had?.rights ?? []).filter(r => !free(r))], w = rights.filter(WHOLE); need(isles === null || !w.length, 'Settings, people, and details and categories are for the whole app. A group needs "All islands" for them.');
    return { kind, max, day, name, isles, rights, people, page: first(b.first, had?.first_page) };
  };
  // The people of a group. Everyone who joins or leaves is someone that "user" may change.
  const members = async (t, user, id, L, only) => {
    if (!L) return null; const had = (await t('SELECT user_id::int id FROM group_people WHERE group_id=$1', [id])).map(p => p.id), move = [...L.filter(x => !had.includes(x)), ...had.filter(x => !L.includes(x))]; if (!move.length) return null;
    const U = await withGrants(t, await t('SELECT * FROM users WHERE id=ANY($1::bigint[])', [move]), host.offRights()); need(U.length === move.length, 'Not found.', 404); for (const o of U) need(over(user, o), `${o.username} has rights that you do not have, so you cannot change this account.`, 403);
    await t('DELETE FROM group_people WHERE group_id=$1 AND NOT user_id=ANY($2::bigint[])', [id, L]); await join(t, id, L.filter(x => !had.includes(x)), only);
    const say = async ids => (await t('SELECT username FROM users WHERE id=ANY($1::bigint[]) ORDER BY lower(username)', [ids])).map(u => u.username).join(', ') || 'nobody'; return [await say(had), await say(L)];
  };
  // The fixed group of free accounts: who registered stays, others can be added by hand as long as they have no rights. The page sends only what changes, because this list can be long.
  const freePeople = async (t, g, b) => {
    const L = v => (Array.isArray(v) ? v : []).map(Number).filter(Number.isInteger), add = L(b.add), drop = L(b.drop); if (!add.length && !drop.length) return { people: undefined };
    for (const u of await withGrants(t, await t('SELECT * FROM users WHERE id=ANY($1::bigint[])', [add]))) need(!u.grants.size && !u.groups.length, `${u.username} has rights, so this cannot be a free account.`); for (const u of await t('SELECT username FROM users WHERE id=ANY($1::bigint[]) AND registered_at IS NOT NULL', [drop])) need(false, `${u.username} registered, so the account stays here until you give it rights.`);
    return { people: [...new Set([...(await t('SELECT user_id::int id FROM group_people WHERE group_id=$1', [g.id])).map(p => p.id), ...add])].filter(i => !drop.includes(i)) };
  };
  on('GET', 'groups', 'people', async () => (await q('SELECT g.id,g.name,g.isles,g.rights,g.kind,g.free,g.limits,g.first_page "first",coalesce((SELECT json_agg(p.user_id::int ORDER BY p.user_id) FROM group_people p WHERE p.group_id=g.id),\'[]\') people FROM people_groups g ORDER BY g.id')).map(({ limits, free, ...g }) => ({ ...g, rights: known(g.rights), limit: limits.devices ?? null, day: dayOf(limits), ...free && { free } })));
  on('POST', 'groups', 'people', ({ user, token, body }) => change(user, token, async t => {
    const was = await boss(t), v = await read(t, body); need(holds(user, v.rights, v.isles), NOT, 403); need((await t('SELECT count(*)::int n FROM people_groups'))[0].n < 200, 'There are too many groups.');
    const [g] = await t('INSERT INTO people_groups(name,isles,rights,kind,limits,first_page) VALUES($1,$2,$3,$4,$5,$6) RETURNING id', [v.name, v.isles, v.rights, v.kind, JSON.stringify({ ...v.max && { devices: v.max }, ...dayOf(v.day) }), v.page ?? null]), P = await members(t, user, g.id, v.people, v.kind === 'limits'); await kept(t, was);
    await log(t, user, 'Group added', v.name, null, { ...v.kind === 'rights' && { islands: await isleNames(t, v.isles), rights: v.rights }, ...v.page && { firstPage: sayFirst(v.page) }, ...v.max && { devices: v.max }, ...Object.fromEntries(Object.entries(dayOf(v.day)).map(([k, n]) => [DAYS[k], n])), ...P && { people: P[1] } }); return g;
  }));
  on('PUT', 'groups/(\\d{1,9})', 'people', ({ user, token, m, body }) => change(user, token, async t => {
    const was = await boss(t), [g] = await t('SELECT * FROM people_groups WHERE id=$1', [m[1]]); need(g, 'This group was already removed.', 404); need(holds(user, g.rights, g.isles), 'This group has rights that you do not have, so you cannot change it.', 403);
    if (g.free) { need(body.remove !== true, 'This group is part of the app, so it stays.'); body = { ...body, name: g.name, ...(await freePeople(t, g, body)) }; }
    if (body.remove === true) { const P = await members(t, user, g.id, []); await t('DELETE FROM people_groups WHERE id=$1', [g.id]); await kept(t, was); await log(t, user, 'Group removed', g.name, { ...g.kind === 'rights' && { islands: await isleNames(t, g.isles), rights: g.rights }, ...g.limits.devices && { devices: g.limits.devices }, people: P?.[0] ?? 'nobody' }, null); return {}; }
    const v = await read(t, body, g); need(holds(user, v.rights, v.isles), NOT, 403); await t('UPDATE people_groups SET name=$2,isles=$3,rights=$4,first_page=$5 WHERE id=$1', [g.id, v.name, v.isles, v.rights, v.page ?? null]); await setLimit(t, 'people_groups', g.id, v.max); await setDay(t, 'people_groups', g.id, v.day); const P = await members(t, user, g.id, v.people, g.kind === 'limits'); await kept(t, was);
    const before = {}, after = {}, put = (k, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) { before[k] = a; after[k] = b; } }; put('name', g.name, v.name); put('islands', await isleNames(t, g.isles), await isleNames(t, v.isles)); put('rights', [...g.rights].sort(), [...v.rights].sort()); put('devices', said(g.limits.devices, 'no limit'), said(v.max, 'no limit')); dayDiff(g.limits, v.day, 'no limit', before, after); put('firstPage', sayFirst(g.first_page, 'the page used last'), sayFirst(v.page, 'the page used last')); if (P) put('people', ...P);
    if (Object.keys(after).length) await log(t, user, 'Group changed', v.name, before, after); return {};
  }));
}
