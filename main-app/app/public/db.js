// What stays on the phone: things waiting to be sent, and a copy for work without internet.
// The name and version never change, so waiting work from older versions is still found.
const db = new Promise((ok, no) => { const r = indexedDB.open('fonadhoo', 1); r.onupgradeneeded = () => { r.result.createObjectStore('queue', { keyPath: 'id' }); r.result.createObjectStore('keep'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); db.catch(() => {});
export const run = async (s, mode, f) => { const d = await db; return new Promise((ok, no) => { const t = d.transaction(s, mode), r = f(t.objectStore(s)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const keep = { get: k => run('keep', 'readonly', s => s.get(k)).catch(() => null), set: (k, v) => run('keep', 'readwrite', s => s.put(v, k)).catch(() => {}), del: k => run('keep', 'readwrite', s => s.delete(k)).catch(() => {}), wipe: () => run('keep', 'readwrite', s => s.clear()).catch(() => {}) };

/* ---------- the map on this phone ---------- */
// The map is saved, so that the app opens at once and only downloads it again when it changed. It is locked with a key that never leaves this browser and cannot be read out.
// Without a safe address (https) there is no lock. Then it is only saved for people who work without internet, as before.
const key9 = async () => { let k = await keep.get('lock'); if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await keep.set('lock', k); } return k; };
export async function saveMap(user, tag, b, must) {
  try { if (globalThis.crypto?.subtle) { const iv = crypto.getRandomValues(new Uint8Array(12)); await keep.set('map', { user, tag, iv, c: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key9(), b) }); } else if (must) await keep.set('map', { user, tag, b }); } catch {}
}
export async function savedMap() {
  try { const m = await keep.get('map'); if (!m) return null; if (m.m) return { user: m.user, old: m.m }; return { user: m.user, tag: m.tag, b: m.b ?? new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: m.iv }, await key9(), m.c)) }; } catch { return null; }
}
// The pieces of the map that a visitor looked at (bits.js), locked in the same way.
export async function saveBits(M) {
  try { if (!globalThis.crypto?.subtle) return; const L = [...M], n = L.reduce((s, [, b]) => s + 14 + b.length, 0), o = new Uint8Array(n), v = new DataView(o.buffer); let i = 0; for (const [id, b] of L) { for (let j = 0; j < 10; j++) o[i + j] = id.charCodeAt(j); v.setUint32(i + 10, b.length, true); o.set(b, i + 14); i += 14 + b.length; }
    const iv = crypto.getRandomValues(new Uint8Array(12)); await keep.set('bits', { iv, c: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key9(), o) }); } catch {}
}
export async function savedBits() {
  const M = new Map(); try { const k = await keep.get('bits'); if (!k) return M; const o = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: k.iv }, await key9(), k.c)), v = new DataView(o.buffer); for (let i = 0; i < o.length;) { const n = v.getUint32(i + 10, true); M.set(String.fromCharCode(...o.subarray(i, i + 10)), o.slice(i + 14, i + 14 + n)); i += 14 + n; } } catch {} return M;
}
