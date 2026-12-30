// People and groups. A group has a name, islands and ticks. A person with a group has only the ticks of their groups, each on the islands of its own group.
import { can, RIGHTS, RIGHT, WHOLE, complete, at, withGrants, everything, settleRights } from './rights.js';
export function peopleRoutes({ on, need, str, q, tx, log, host, hash, pass, uname }) {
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
  const now = async t => new Map((await withGrants(t, await t('SELECT * FROM users'))).map(u => [Number(u.id), u.grants]));
  const change = f => tx(async t => {
    await lock(t); const had = await now(t), r = await f(t); await settleRights(t); const have = await now(t), all = [0, ...(await t('SELECT id FROM locations')).map(l => l.id)], gone = [];
    for (const [id, G] of had) for (const [what, s] of G) { const n = have.get(id)?.get(what); if (n === null) continue; for (const i of s ?? all) if (!n?.has(i)) gone.push([id, what, i]); }
    if (gone.length) { await t("DELETE FROM rights_ended WHERE at<now()-interval '90 days'"); await t('INSERT INTO rights_ended(user_id,what,isle) SELECT * FROM unnest($1::bigint[],$2::text[],$3::int[]) ON CONFLICT(user_id,what,isle) DO UPDATE SET at=now()', [0, 1, 2].map(k => gone.map(x => x[k]))); } return r;
  });
  const isleNames = async (t, isles) => isles === null ? 'All islands' : (await t('SELECT name FROM locations WHERE id=ANY($1) ORDER BY position,id', [isles])).map(l => l.name).join(', ') || 'No island';
  // The first group ends the rights of the person's own. Leaving the last one does not bring them back.
  const join = async (t, group, L) => { if (!L.length) return; await t('INSERT INTO group_people(group_id,user_id) SELECT $1,unnest($2::bigint[]) ON CONFLICT DO NOTHING', [group, L]); await t("UPDATE users SET by_groups=true,rights='{}' WHERE id=ANY($1::bigint[]) AND NOT by_groups", [L]); };

  on('GET', 'rights', at(['people', 'history']), async () => host.groups().map(({ id, name, icon, rights, off, module }) => { const see = host.mods.find(m => m.id === id)?.man.see; return { id, name, icon, rights: rights.map(r => ({ ...r, see: r.see ?? (r.key === see || /^See\b/i.test(r.name) || undefined) })), off, module }; }));
  on('GET', 'users', 'people', async () => { const C = await q('SELECT user_id::int u,what,isle,give FROM user_changes ORDER BY what,isle'); return (await withGrants(q, await q('SELECT id::int,username,rights,by_groups,changed,active,must_change_password waiting FROM users ORDER BY active DESC,lower(username)'), host.offRights())).map(u => ({ id: u.id, username: u.username, rights: u.rights, active: u.active, waiting: u.waiting, own: !u.by_groups, groups: u.groups, changes: C.filter(c => c.u === u.id && RIGHTS.includes(c.what)).map(({ u: _, ...c }) => c) })); });
  on('POST', 'users', 'people', async ({ user, body }) => {
    const u = uname(body.username), w = clean(body.rights), h = await hash(pass(body.password)), L = groupIds(body); need(w.every(r => can(user, r)), NOT, 403); need(!w.length || !L?.length, 'Choose groups or own rights, not both.');
    return change(async t => {
      const [r] = await t('INSERT INTO users(username,password_hash,rights) VALUES($1,$2,$3) RETURNING id::int', [u, h, w]); const G = L?.length ? { groups: await setGroups(t, user, r.id, [], L) } : { rights: w }; if (L?.length && Array.isArray(body.changes)) { const [, b] = await singles(t, user, r.id, body.changes); if (b !== 'none') G.changes = b; } await log(t, user, 'Account created', u, null, G); return { id: r.id };
    });
  });
  const groupIds = b => { if (!Array.isArray(b.groups)) return null; const L = [...new Set(b.groups.map(Number))]; need(L.length <= 50 && L.every(Number.isInteger), 'Bad request.'); return L; };
  async function setGroups(t, user, id, had, L) {
    const G = await t('SELECT * FROM people_groups WHERE id=ANY($1)', [[...new Set([...had, ...L])]]); need(L.every(x => G.some(g => g.id === x)), 'This group was removed. Look again.', 409);
    for (const g of G) if (had.includes(g.id) !== L.includes(g.id)) need(holds(user, g.rights, g.isles), NOT, 403);
    await t('DELETE FROM group_people WHERE user_id=$1 AND NOT group_id=ANY($2)', [id, L]); for (const g of L) await join(t, g, [id]); return G.filter(g => L.includes(g.id)).map(g => g.name).join(', ') || 'none';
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
  on('PUT', 'users/(\\d+)', 'people', async ({ user, m, body }) => {
    const h = body.password ? await hash(pass(body.password)) : null, L = groupIds(body);
    return change(async t => {
      const o = await one(t, m[1]), was = await boss(t); need(over(user, o), 'This person has rights that you do not have, so you cannot change this account.', 403);
      const active = body.active !== false, before = { active: o.active }, after = { active }, names = async ids => (await t('SELECT name FROM people_groups WHERE id=ANY($1) ORDER BY name', [ids])).map(g => g.name).join(', ') || 'none';
      if (L && (L.length || o.groups.length)) { before[o.by_groups ? 'groups' : 'rights'] = o.by_groups ? await names(o.groups) : o.rights; after.groups = await setGroups(t, user, o.id, o.groups, L); }
      // Own rights only for someone in no group. Rights of a module that is switched off stay as they are.
      if (Array.isArray(body.rights) && !(L ?? o.groups).length) { const w = [...clean(body.rights), ...o.rights.filter(r => !free(r))]; need(RIGHTS.filter(r => w.includes(r) !== o.rights.includes(r)).every(r => can(user, r)), NOT, 403); if (w.length || !o.by_groups) await t('UPDATE users SET rights=$2,by_groups=false WHERE id=$1', [o.id, w]); if (w.length || o.rights.length) { before.rights = o.rights; after.rights = w; } }
      if (Array.isArray(body.changes)) { const [a, b] = await singles(t, user, o.id, body.changes); if (a !== b) { before.changes = a; after.changes = b; } }
      await t('UPDATE users SET active=$2,password_hash=coalesce($3,password_hash),must_change_password=must_change_password OR $3 IS NOT NULL WHERE id=$1', [o.id, active, h]); await kept(t, was);
      if (h || !active) await t('DELETE FROM sessions WHERE user_id=$1', [o.id]);
      await log(t, user, h ? 'Account changed, new password set' : 'Rights changed', o.username, before, after); return {};
    });
  });

  /* ---------- groups ---------- */
  const read = async (t, b, had) => {
    const name = str(b.name, 40); need(name, 'Give the group a name.'); need(!(await t('SELECT 1 FROM people_groups WHERE lower(name)=lower($1) AND id<>$2', [name, had?.id ?? 0])).length, 'There is a group with this name already.');
    const all = (await t('SELECT id FROM locations')).map(l => l.id), isles = b.isles === null ? null : [...new Set((Array.isArray(b.isles) ? b.isles : []).map(Number))].sort((x, y) => x - y); need(isles === null || isles.length && isles.every(i => all.includes(i)), 'Choose at least one island.');
    const rights = [...clean(b.rights), ...(had?.rights ?? []).filter(r => !free(r))], w = rights.filter(WHOLE); need(isles === null || !w.length, 'Settings, people, and details and categories are for the whole app. A group needs "All islands" for them.');
    const people = Array.isArray(b.people) ? [...new Set(b.people.map(Number))] : null; need(!people || people.length <= 2000 && people.every(Number.isInteger), 'Bad request.'); return { name, isles, rights, people };
  };
  // The people of a group. Everyone who joins or leaves is someone that "user" may change.
  const members = async (t, user, id, L) => {
    if (!L) return null; const had = (await t('SELECT user_id::int id FROM group_people WHERE group_id=$1', [id])).map(p => p.id), move = [...L.filter(x => !had.includes(x)), ...had.filter(x => !L.includes(x))]; if (!move.length) return null;
    const U = await withGrants(t, await t('SELECT * FROM users WHERE id=ANY($1::bigint[])', [move]), host.offRights()); need(U.length === move.length, 'Not found.', 404); for (const o of U) need(over(user, o), `${o.username} has rights that you do not have, so you cannot change this account.`, 403);
    await t('DELETE FROM group_people WHERE group_id=$1 AND NOT user_id=ANY($2::bigint[])', [id, L]); await join(t, id, L.filter(x => !had.includes(x)));
    const say = async ids => (await t('SELECT username FROM users WHERE id=ANY($1::bigint[]) ORDER BY lower(username)', [ids])).map(u => u.username).join(', ') || 'nobody'; return [await say(had), await say(L)];
  };
  on('GET', 'groups', 'people', async () => (await q('SELECT g.id,g.name,g.isles,g.rights,coalesce((SELECT json_agg(p.user_id::int ORDER BY p.user_id) FROM group_people p WHERE p.group_id=g.id),\'[]\') people FROM people_groups g ORDER BY g.id')).map(g => ({ ...g, rights: known(g.rights) })));
  on('POST', 'groups', 'people', ({ user, body }) => change(async t => {
    const was = await boss(t), v = await read(t, body); need(holds(user, v.rights, v.isles), NOT, 403); need((await t('SELECT count(*)::int n FROM people_groups'))[0].n < 200, 'There are too many groups.');
    const [g] = await t('INSERT INTO people_groups(name,isles,rights) VALUES($1,$2,$3) RETURNING id', [v.name, v.isles, v.rights]), P = await members(t, user, g.id, v.people); await kept(t, was);
    await log(t, user, 'Group added', v.name, null, { islands: await isleNames(t, v.isles), rights: v.rights, ...P && { people: P[1] } }); return g;
  }));
  on('PUT', 'groups/(\\d{1,9})', 'people', ({ user, m, body }) => change(async t => {
    const was = await boss(t), [g] = await t('SELECT * FROM people_groups WHERE id=$1', [m[1]]); need(g, 'This group was already removed.', 404); need(holds(user, g.rights, g.isles), 'This group has rights that you do not have, so you cannot change it.', 403);
    if (body.remove === true) { const P = await members(t, user, g.id, []); await t('DELETE FROM people_groups WHERE id=$1', [g.id]); await kept(t, was); await log(t, user, 'Group removed', g.name, { islands: await isleNames(t, g.isles), rights: g.rights, people: P?.[0] ?? 'nobody' }, null); return {}; }
    const v = await read(t, body, g); need(holds(user, v.rights, v.isles), NOT, 403); await t('UPDATE people_groups SET name=$2,isles=$3,rights=$4 WHERE id=$1', [g.id, v.name, v.isles, v.rights]); const P = await members(t, user, g.id, v.people); await kept(t, was);
    const before = {}, after = {}, put = (k, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) { before[k] = a; after[k] = b; } }; put('name', g.name, v.name); put('islands', await isleNames(t, g.isles), await isleNames(t, v.isles)); put('rights', [...g.rights].sort(), [...v.rights].sort()); if (P) put('people', ...P);
    if (Object.keys(after).length) await log(t, user, 'Group changed', v.name, before, after); return {};
  }));
}
