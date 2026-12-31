// For people who are not signed in: the exact lines of the part they look at. The rest of the map is only there roughly.
// What was seen once stays on this phone, locked with the same key as the map (db.js).
import { M, view, finer, redraw } from './map.js';
import { unpack } from './pack.js';
import { hook } from './ui.js';
import { saveBits, savedBits } from './db.js';
let all = [], want = new Set(), have = new Set(), kept = new Map(), busy = false, soon = null, again = 0, wait = null; const NEAR = .16, MOST = 160;
const over = (b, x0, y0, x1, y1) => b[1] < x1 && b[3] > x0 && b[2] < y1 && b[4] > y0;
// After every new map. bits: what there is, with the part of the map that each one covers.
export async function bitsOf(bits) {
  all = bits ?? []; want = new Set(); have = new Set(); clearTimeout(soon); M.mark9 = !!bits; M.looks = bits ? look : null; if (!bits) { kept = new Map(); return; }
  const mine = all; if (!kept.size) kept = await savedBits(); if (all !== mine) return; const ids = new Set(all.map(b => b[0])); for (const k of [...kept.keys()]) if (!ids.has(k)) kept.delete(k); redraw();
}
function look(x0, y0, x1, y1, k) { if (k < NEAR) return; let n = 0; for (const b of all) if (!have.has(b[0]) && !want.has(b[0]) && over(b, x0, y0, x1, y1)) { want.add(b[0]); n++; } if (n && !busy) { clearTimeout(soon); soon = setTimeout(load, 40); } }
function put(id, b) { have.add(id); want.delete(id); finer(unpack(b)); }
async function load() {
  if (busy) return; busy = true; const mine = all; try {
    let n9 = 0; for (const id of [...want]) if (kept.has(id)) { n9++; const b = kept.get(id); kept.delete(id); kept.set(id, b); put(id, b); } if (n9) hook.had?.(n9);
    // The middle of the screen comes first.
    while (want.size && all === mine && performance.now() > again) {
      const far = b => Math.hypot((b[1] + b[3]) / 2 - view.x, (b[2] + b[4]) / 2 - view.y), L = all.filter(b => want.has(b[0])).sort((a, b) => far(a) - far(b)).slice(0, 24).map(b => b[0]), r = await fetch('/api/map/bits?n=' + L.join()); if (!r.ok) throw 0; const B = new Uint8Array(await r.arrayBuffer()); if (all !== mine) break;
      const V = new DataView(B.buffer), got = new Set(); for (let i = 0; i < B.length;) { const id = String.fromCharCode(...B.subarray(i, i + 10)), n = V.getUint32(i + 10, true), b = B.slice(i + 14, i + 14 + n); i += 14 + n; got.add(id); kept.set(id, b); put(id, b); }
      if (Number(r.headers.get('x-later'))) again = performance.now() + 12e3; else for (const id of L) if (!got.has(id)) { want.delete(id); have.add(id); }
      while (kept.size > MOST) kept.delete(kept.keys().next().value); clearTimeout(wait); wait = setTimeout(() => saveBits(kept), 1500);
    }
  } catch { again = performance.now() + 5000; } finally { busy = false; }
  if (all !== mine) { if (want.size) soon = setTimeout(load, 40); } else if (want.size) { clearTimeout(soon); soon = setTimeout(() => { want = new Set(); redraw(); }, Math.max(500, again - performance.now())); }
}
// The way from one place to another is looked for roughly, and then once more with the exact lines beside it. False: they were there already.
export async function exact(P) {
  const L = all.filter(b => !have.has(b[0]) && P.some(([x, y]) => over(b, x - 60, y - 60, x + 60, y + 60))).map(b => b[0]); if (!L.length) return false; for (const id of L) want.add(id); const end = performance.now() + 5000;
  while (performance.now() < end && L.some(id => want.has(id)) && again < performance.now()) { if (!busy) load(); await new Promise(r => setTimeout(r, 50)); } M.rev++; return true;
}
