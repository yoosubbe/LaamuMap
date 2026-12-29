// The one place that says which rights exist. The server checks them on every request.
// The main app has its own rights. Every module adds the rights from its module.json.
// see: a tick under "They can see", the others are under "They can do". whole: only for all islands together.
export const GROUPS = [
  { id: 'main', name: 'Map and houses', icon: 'map', rights: [
    { key: 'owner', name: 'Owner name', text: 'Who a house belongs to', see: true },
    { key: 'contacts', name: 'Contact numbers', text: 'Phone numbers of houses and meters', see: true },
    { key: 'details', name: 'Other house details', text: 'The boxes you made yourself', see: true },
    { key: 'seephotos', name: 'House photos', text: 'The photos of a house', see: true },
    { key: 'edit', name: 'Edit names', text: 'Names, category, plot number, join areas, requests' },
    { key: 'import', name: 'Import houses', text: 'Many addresses at once, from Excel', needs: ['owner', 'contacts', 'details'] },
    { key: 'photos', name: 'Edit house photos', text: 'Add, replace, remove and approve', needs: ['seephotos'] },
    { key: 'addphotos', name: 'Add house photos', text: 'Each photo waits for approval', needs: ['seephotos'] },
    { key: 'map', name: 'Change the map', text: 'New SVG, match with Google Maps' },
    { key: 'mapsvg', name: 'Download the map file', text: 'One SVG with names, businesses, meter numbers and underground lines' }] },
  { id: 'app', name: 'Whole app', icon: 'set', rights: [
    { key: 'people', name: 'Manage people', text: 'Add accounts, make groups, change rights', whole: true },
    { key: 'fields', name: 'Details and categories', text: 'Boxes and colours', whole: true },
    { key: 'history', name: 'See history', text: 'Who changed what, and when' },
    { key: 'stats', name: 'See statistics', text: 'Visits, devices, time and data. Staff show with their account name', see: true, whole: true },
    { key: 'settings', name: 'Settings, modules and updates', text: 'Public map, port, internet, app updates', whole: true }] }];
export const RIGHTS = GROUPS.flatMap(g => g.rights.map(r => r.key));
const needs = r => GROUPS.flatMap(g => g.rights).find(x => x.key === r)?.needs ?? [];
// Called once for every module when the app starts.
export function addRights(m) {
  const twice = m.rights.find(r => RIGHTS.includes(r.key)); if (twice) throw Error(`The right "${twice.key}" exists already.`);
  GROUPS.splice(GROUPS.length - 1, 0, { id: m.id, name: m.name, icon: m.icon, rights: m.rights, module: true }); RIGHTS.push(...m.rights.map(r => r.key));
}
// Adds the rights that a chosen right cannot work without.
export const complete = list => { const s = new Set(list.filter(r => RIGHTS.includes(r))), add = r => { for (const n of needs(r)) if (!s.has(n) && RIGHTS.includes(n)) { s.add(n); add(n); } }; for (const r of [...s]) add(r); return RIGHTS.filter(r => s.has(r)); };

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
export const WHOLE = r => !!GROUPS.flatMap(g => g.rights).find(x => x.key === r)?.whole;
// What one person may do. own: users.rights, G: their groups [{ isles, rights }].
export function grantsOf(u, G, off = new Set()) {
  const m = new Map(), put = (r, isles) => { if (!RIGHTS.includes(r) || off.has(r) || isles !== null && WHOLE(r)) return; const was = m.get(r); if (was === null) return; if (isles === null) m.set(r, null); else m.set(r, new Set([...was ?? [], ...isles])); };
  if (!u.by_groups) for (const r of u.rights) put(r, null); else for (const g of G) for (const r of g.rights) put(r, g.isles);
  for (const [r, s] of m) if (s && !s.size) m.delete(r);
  return m;
}
export async function withGrants(q, U, off) {
  const ids = U.map(u => Number(u.id)), G = ids.length ? await q('SELECT p.user_id::int u,g.id,g.isles,g.rights FROM group_people p JOIN people_groups g ON g.id=p.group_id WHERE p.user_id=ANY($1::bigint[])', [ids]) : [];
  for (const u of U) {
    const own = G.filter(g => g.u === Number(u.id)); u.groups = own.map(g => g.id); u.grants = grantsOf(u, own, off);
    // Someone without a group sees the map as before 2.13.0: every island.
    u.isles = !u.by_groups || [...u.grants.values()].includes(null) ? null : new Set([...u.grants.values()].flatMap(s => [...s]));
    u.everywhere = [...u.grants].filter(([, s]) => s === null).map(([r]) => r);
  } return U;
}
export const everything = u => RIGHTS.every(r => u.grants.get(r) === null);
