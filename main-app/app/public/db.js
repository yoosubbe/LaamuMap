// What stays on the phone: things waiting to be sent, and a copy for work without internet.
// The name and version never change, so waiting work from older versions is still found.
const db = new Promise((ok, no) => { const r = indexedDB.open('fonadhoo', 1); r.onupgradeneeded = () => { r.result.createObjectStore('queue', { keyPath: 'id' }); r.result.createObjectStore('keep'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); db.catch(() => {});
export const run = async (s, mode, f) => { const d = await db; return new Promise((ok, no) => { const t = d.transaction(s, mode), r = f(t.objectStore(s)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const keep = { get: k => run('keep', 'readonly', s => s.get(k)).catch(() => null), set: (k, v) => run('keep', 'readwrite', s => s.put(v, k)).catch(() => {}), wipe: () => run('keep', 'readwrite', s => s.clear()).catch(() => {}) };
