// The one place that says which rights exist. The server checks them on every request.
// The main app has its own rights. Every module adds the rights from its module.json.
export const GROUPS = [
  { id: 'main', name: 'Map and houses', icon: 'map', rights: [
    { key: 'details', name: 'See house details', text: 'Owner, owner number and more' },
    { key: 'edit', name: 'Edit names', text: 'Names, category, plot number, join areas, requests' },
    { key: 'import', name: 'Import houses', text: 'Many addresses at once, from Excel', needs: ['details'] },
    { key: 'photos', name: 'Edit house photos', text: 'Add, replace, remove and approve' },
    { key: 'addphotos', name: 'Add house photos', text: 'Each photo waits for approval' },
    { key: 'map', name: 'Change the map', text: 'New SVG, match with Google Maps' },
    { key: 'mapsvg', name: 'Download the map file', text: 'One SVG with names, businesses, meter numbers and underground lines' }] },
  { id: 'app', name: 'Whole app', icon: 'set', rights: [
    { key: 'people', name: 'Manage people', text: 'Add accounts and change rights' },
    { key: 'fields', name: 'Details and categories', text: 'Boxes and colours' },
    { key: 'history', name: 'See history', text: 'Who changed what, and when' },
    { key: 'settings', name: 'Settings, modules and updates', text: 'Public map, port, internet, app updates' }] }];
export const RIGHTS = GROUPS.flatMap(g => g.rights.map(r => r.key));
const needs = r => GROUPS.flatMap(g => g.rights).find(x => x.key === r)?.needs ?? [];
// Called once for every module when the app starts.
export function addRights(m) {
  const twice = m.rights.find(r => RIGHTS.includes(r.key)); if (twice) throw Error(`The right "${twice.key}" exists already.`);
  GROUPS.splice(GROUPS.length - 1, 0, { id: m.id, name: m.name, icon: m.icon, rights: m.rights, module: true }); RIGHTS.push(...m.rights.map(r => r.key));
}
// Adds the rights that a chosen right cannot work without.
export const complete = list => { const s = new Set(list.filter(r => RIGHTS.includes(r))), add = r => { for (const n of needs(r)) if (!s.has(n) && RIGHTS.includes(n)) { s.add(n); add(n); } }; for (const r of [...s]) add(r); return RIGHTS.filter(r => s.has(r)); };
export const can = (user, right) => !!user?.rights?.includes(right);
export const all = u => RIGHTS.every(r => u.rights.includes(r));
