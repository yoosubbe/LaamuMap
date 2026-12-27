// The one place that says which rights exist. The server checks them on every request.
export const RIGHTS = ['details', 'edit', 'import', 'photos', 'addphotos', 'meters', 'addmeters', 'read', 'check', 'assign', 'people', 'map', 'lines', 'fields', 'history', 'settings'];
const NEEDS = { addmeters: ['meters'], import: ['details'], read: ['meters'], check: ['meters'], assign: ['meters'] };
// Adds the rights that a chosen right cannot work without.
export const complete = list => RIGHTS.filter(r => list.includes(r) || list.some(x => NEEDS[x]?.includes(r)));
export const can = (user, right) => !!user?.rights?.includes(right);
export const all = u => RIGHTS.every(r => u.rights.includes(r));
