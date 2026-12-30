// Counting visits, for Statistics. About once a minute the phone says that the map is still open on the screen, and which of four things were done: opened a house, searched, asked the way, shared.
// It also says how long the map of which island was on the screen, and, when location is on already, on which island the phone is: only the island, never the place.
// It never says which house, which words or where exactly someone is. Visitors are only counted after "Accept".
import { api, hook } from './ui.js';
import { leading, M } from './map.js';
let may = () => false, told = false, since = null, used = Date.now(), acts = new Set(), own = 0, busy = false; const IDLE = 10 * 60e3;
// Every 5 seconds: which island is in the middle. Not while a page lies over the map, and not from so far away that all are seen.
let looks = {}; const STEP = 5; setInterval(() => { if (document.hidden || since === null || !may() || document.body.classList.contains('paged') || M.preview || Date.now() - used > IDLE && !leading()) return; const i = M.islands.length ? M.where() : 0; if (i) looks[i] = (looks[i] ?? 0) + STEP; }, STEP * 1000);
export const countIf = f => { may = f; told = false; if (!document.hidden && may()) since ??= Date.now(); setTimeout(beat, 2500); };
hook.did = a => acts.add(a);
hook.had = n => { own += n; }; // pieces of the map that this phone still had
for (const t of ['pointerdown', 'keydown', 'wheel']) addEventListener(t, () => { if (Date.now() - used > IDLE && since) since = Date.now(); used = Date.now(); }, { passive: true, capture: true });
async function about() {
  const d = { touch: navigator.maxTouchPoints || 0, screen: [Math.round(screen.width * devicePixelRatio), Math.round(screen.height * devicePixelRatio)], home: navigator.standalone === true || matchMedia('(display-mode: standalone)').matches };
  try { const u = await navigator.userAgentData?.getHighEntropyValues(['model', 'platformVersion']); if (u) { d.model = u.model; d.pv = u.platformVersion; } } catch {} return d;
}
// A screen that nobody touched for ten minutes does not count, unless the map follows someone who moves.
export async function beat(gone) {
  gone = gone === true; if (busy || !may()) return; if (since === null && !gone) since = Date.now(); const now = Date.now(), idle = now - used > IDLE && !leading(), s = idle || since === null ? 0 : Math.min(120, (now - since) / 1000), a = [...acts]; since = document.hidden ? null : now; if (idle && !gone) return;
  busy = true; const d = told ? undefined : gone ? null : await about(); if (d === null) { busy = false; return; } acts = new Set(); const p = own, l = looks, back = () => { for (const i in l) looks[i] = (looks[i] ?? 0) + l[i]; }; own = 0; looks = {};
  try { const r = await api('POST', 'beat', { s: Math.round(s), a, d, gone, p: p || undefined, l: Object.keys(l).length ? l : undefined, i: hook.isle?.() ?? undefined }, { silent: true, last: gone }); told = !r.again; if (r.again) { own += p; back(); for (const x of a) acts.add(x); if (!gone && !d) setTimeout(beat, 1000); } } catch { own += p; back(); for (const x of a) acts.add(x); } finally { busy = false; }
}
setInterval(() => { if (!document.hidden) beat(); }, 60e3);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (told) beat(true); since = null; } else { since = Date.now(); used = Date.now(); beat(); } });
addEventListener('pagehide', () => { if (told && since !== null) beat(true); });
