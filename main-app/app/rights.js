import { ticks } from './public/ticks.js';
// The one place that says which rights exist. The server checks them on every request.
// The main app has its own rights. Every module adds the rights from its module.json.
// see: a tick under "They can see", the others are under "They can do". whole: only for all islands together.
// menu: the button of the menu that this right opens. under: the button it stands under. brings: ticked along on the page, but it can be taken off again.
// needs: does not work without it. hidden (modules): comes and goes with the rights that need it, see public/ticks.js.
export const GROUPS = [
  { id: 'main', name: 'Map', icon: 'map', rights: [
    { key: 'house', name: 'House details', text: 'The button, with what is ticked below', menu: 'edit' },
    { key: 'owner', name: 'Owner name', text: 'Who a house belongs to', see: true, under: 'house', brings: ['house'] },
    { key: 'contacts', name: 'Contact numbers', text: 'Phone numbers of houses and meters', see: true, under: 'house', brings: ['house'] },
    { key: 'details', name: 'Other house details', text: 'The boxes you made yourself', see: true, under: 'house', brings: ['house'] },
    { key: 'seephotos', name: 'House photos', text: 'The photos of a house', see: true, under: 'house', brings: ['house'] },
    { key: 'edit', name: 'Edit names and shops', text: 'Names, category, plot number, join areas', under: 'house', needs: ['house'] },
    { key: 'addphotos', name: 'Add photos', text: 'Each one waits for approval', under: 'house', needs: ['house', 'seephotos'] },
    { key: 'photos', name: 'Edit photos', text: 'Add, replace and remove, without waiting', under: 'house', needs: ['house', 'seephotos'] },
    { key: 'import', name: 'Import houses', text: 'Many at once, from Excel. In Settings', under: 'house', needs: ['house', 'owner', 'contacts', 'details'] },
    { key: 'position', name: 'Set map position', text: 'Fit it to the real place', menu: 'place', whole: true },
    { key: 'collect', name: 'Collect map data', text: 'Draw and check roads by driving', menu: 'collect', whole: true },
    { key: 'editmap', name: 'Edit the map', text: 'Move, split, join and draw', menu: 'change' },
    { key: 'mapsvg', name: 'Download the map file', text: 'One SVG with names, businesses, meter numbers and underground lines', under: 'editmap', brings: ['editmap'] }] },
  { id: 'app', name: 'Main app', icon: 'set', rights: [
    { key: 'names', name: 'Names to check', text: 'English names the app wrote', menu: 'checknames' },
    { key: 'requests', name: 'Requests', text: 'Corrections that people sent', menu: 'requests' },
    { key: 'approve', name: 'Photos to approve', text: 'New photos of houses', menu: 'photos', needs: ['seephotos'] },
    { key: 'people', name: 'People and rights', text: 'Add accounts, make groups, change rights', menu: 'people', whole: true },
    { key: 'stats', name: 'Statistics', text: 'Visits, devices, time and data. Staff show with their account name', menu: 'stats', see: true, whole: true },
    { key: 'settings', name: 'Settings', text: 'Public map, modules, internet and app updates', menu: 'settings', whole: true },
    { key: 'history', name: 'History', text: 'Who changed what, and when', under: 'settings' },
    { key: 'fields', name: 'Details and categories', text: 'Boxes and colours', under: 'settings', whole: true },
    { key: 'map', name: 'Islands and drawings', text: 'Upload a new drawing, set its points', under: 'settings' }] }];
export const RIGHTS = GROUPS.flatMap(g => g.rights.map(r => r.key));
let T = null; export const tick = () => T ??= ticks(GROUPS.flatMap(g => g.rights));
// Called once for every module when the app starts.
export function addRights(m) {
  const twice = m.rights.find(r => RIGHTS.includes(r.key)); if (twice) throw Error(`The right "${twice.key}" exists already.`);
  GROUPS.splice(GROUPS.length - 1, 0, { id: m.id, name: m.name, icon: m.icon, rights: m.rights, module: true }); RIGHTS.push(...m.rights.map(r => r.key)); T = null;
}
// Adds the rights that a chosen right cannot work without.
export const complete = L => tick().complete(L);

/* ---------- asking ---------- */
// user.grants says where each right counts: null is every island, also those that come later, otherwise a set of islands.
// Without an island the answer is yes only when the right counts everywhere. So a place that forgets the island shows too little, never too much.
// isle: a number, a list (all of them), or 'any' (one island is enough: then the caller has to look at the island itself).
export const can = (user, right, isle) => {
  const g = user?.grants?.get(right); if (g === undefined) return false; if (g === null || isle === 'any') return true;
  const L = isle == null ? [] : [isle].flat(); return L.length > 0 && L.every(i => g.has(Number(i)));
};
// null: on all islands. Otherwise the numbers of the islands, for a list or for SQL.
export const where = (user, right) => { const g = user?.grants?.get(right); return g === null ? null : [...g ?? []].sort((a, b) => a - b); };
// The same as a piece of SQL. col is the column with the island.
export const inIsles = (L, col) => L === null ? 'true' : L.length ? `${col} IN (${L.map(Number)})` : 'false';
export const whereSql = (user, right, col) => inIsles(where(user, right), col);
// The islands where someone has any right at all. On the others they are like a person who did not sign in. null: every island.
export const home = (user, isle) => !!user && (user.isles === null || user.isles.has(Number(isle)));
export const homeSql = (user, col) => !user ? 'false' : inIsles(user.isles === null ? null : [...user.isles], col);
// For on(): the right is asked with an island. find(c) gives the islands the request touches. Without find the route looks itself.
export const at = (right, find) => ({ rights: [right].flat(), find });

/* ---------- groups ---------- */
export const RIGHT = r => GROUPS.flatMap(g => g.rights).find(x => x.key === r), WHOLE = r => !!RIGHT(r)?.whole;
// What one person may do. own: users.rights, G: their groups [{ isles, rights }].
export function grantsOf(u, G, off = new Set()) {
  const m = new Map(), put = (r, isles) => { if (!RIGHTS.includes(r) || off.has(r) || isles !== null && WHOLE(r)) return; const was = m.get(r); if (was === null) return; if (isles === null) m.set(r, null); else m.set(r, new Set([...was ?? [], ...isles])); };
  if (!u.by_groups) for (const r of u.rights) put(r, null); else for (const g of G) for (const r of g.rights) put(r, g.isles);
  for (const [r, s] of m) if (s && !s.size) m.delete(r);
  return m;
}
// The same for someone with single ticks of their own: "settleRights" has written down what they have.
const kept = (H, off = new Set()) => { const m = new Map(); for (const h of H) if (RIGHTS.includes(h.what) && !off.has(h.what)) if (!h.isle) m.set(h.what, null); else if (m.get(h.what) !== null && !WHOLE(h.what)) m.set(h.what, (m.get(h.what) ?? new Set()).add(h.isle)); return m; };
// Works out again what people with single ticks have. After every change of people, groups or islands, and when the app starts. Ticks on islands that none of their groups has end here.
export async function settleRights(t) {
  const U = await t('SELECT * FROM users WHERE changed'); if (!U.length) return;
  const isles = (await t('SELECT id FROM locations')).map(l => l.id), ids = U.map(u => u.id), C = await t('SELECT user_id u,what,isle,give FROM user_changes WHERE user_id=ANY($1::bigint[])', [ids]), G = await t('SELECT p.user_id u,g.isles,g.rights FROM group_people p JOIN people_groups g ON g.id=p.group_id WHERE p.user_id=ANY($1::bigint[])', [ids]);
  await t('DELETE FROM user_has WHERE user_id=ANY($1::bigint[])', [ids]);
  for (const u of U) {
    const own = G.filter(g => g.u === u.id), here = own.some(g => g.isles === null) ? isles : [...new Set(own.flatMap(g => g.isles))], L = C.filter(c => c.u === u.id && here.includes(c.isle));
    await t('DELETE FROM user_changes WHERE user_id=$1 AND NOT isle=ANY($2)', [u.id, here]); if (!L.length) { await t('UPDATE users SET changed=false WHERE id=$1', [u.id]); continue; }
    const have = [...tick().apply(grantsOf({ by_groups: true }, own), L.filter(c => RIGHTS.includes(c.what) && !WHOLE(c.what)), isles)].flatMap(([r, s]) => s === null ? [[r, 0]] : [...s].map(i => [r, i]));
    if (have.length) await t('INSERT INTO user_has(user_id,what,isle) SELECT $1::bigint,* FROM unnest($2::text[],$3::int[])', [u.id, have.map(x => x[0]), have.map(x => x[1])]);
  }
}
export async function withGrants(q, U, off) {
  const ids = U.map(u => Number(u.id)), G = ids.length ? await q("SELECT p.user_id::int u,g.id,g.isles,g.rights,g.kind,g.free,g.limits,g.first_page FROM group_people p JOIN people_groups g ON g.id=p.group_id WHERE p.user_id=ANY($1::bigint[]) ORDER BY g.id", [ids]) : [];
  const X = U.filter(u => u.changed).map(u => Number(u.id)), H = X.length ? await q('SELECT user_id::int u,what,isle FROM user_has WHERE user_id=ANY($1::bigint[])', [X]) : [];
  for (const u of U) {
    const all = G.filter(g => g.u === Number(u.id)), own = all.filter(g => g.kind === 'rights'), most = {}; for (const g of all) for (const k in g.limits) if (g.limits[k]) most[k] = Math.max(most[k] ?? 0, g.limits[k]); u.groups = own.map(g => g.id); u.limitGroups = all.filter(g => g.kind === 'limits').map(g => g.id); u.most = most; u.grants = u.changed ? kept(H.filter(h => h.u === Number(u.id)), off) : grantsOf(u, own, off);
    // A free account (free.js): in the fixed group and without any right. For the server it is the same as a visitor.
    u.free = !u.grants.size && all.some(g => g.free);
    // The first page: the own choice, otherwise the first group in the list that has one. It is only a wish and gives no right.
    u.first = u.first_page ?? own.find(g => g.first_page)?.first_page ?? null;
    // Someone without a group sees the map as before 2.13.0: every island.
    u.isles = !u.by_groups || [...u.grants.values()].includes(null) ? null : new Set([...u.grants.values()].flatMap(s => [...s]));
    u.everywhere = [...u.grants].filter(([, s]) => s === null).map(([r]) => r);
  } return U;
}
export const everything = u => RIGHTS.every(r => u.grants.get(r) === null);
