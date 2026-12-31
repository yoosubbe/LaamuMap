export const $ = i => document.getElementById(i);
// Builds elements. Text always goes in as text, never as HTML.
export const h = (tag, a = {}, ...kids) => {
  const [t, ...c] = tag.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' ');
  for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list' && typeof v !== 'object') e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.flat(9).filter(x => x != null && x !== false).map(x => x instanceof Node ? x : String(x))); return e;
};
export const put = (el, ...k) => el.replaceChildren(...k.flat(9).filter(Boolean));
const I = { choose: '<path d="m6 4 12.500 7-5.300 1.700L10.500 18z"/>', corner: '<path d="M4.500 19.500V13a8.500 8.500 0 0 1 8.500-8.500h6.500"/><circle cx="7" cy="7" r="1.800"/>', move: '<path d="M12 3.500v17M3.500 12h17M9.500 6 12 3.500 14.500 6M9.500 18l2.500 2.500 2.500-2.500M6 9.500 3.500 12 6 14.500M18 9.500l2.500 2.500-2.500 2.500"/>', split: '<rect x="4" y="5" width="16" height="14" rx="2.500"/><path d="M12 3v3M12 9v2.500M12 14v2M12 18.500V21"/>', unite: '<path d="M10 5H6.500A2.500 2.500 0 0 0 4 7.500v9A2.500 2.500 0 0 0 6.500 19H10M14 5h3.500A2.500 2.500 0 0 1 20 7.500v9a2.500 2.500 0 0 1-2.500 2.500H14M8 12h8M10.500 9.500 8 12l2.500 2.500M13.500 9.500 16 12l-2.500 2.500"/>', street: '<path d="M7.500 4 5 20M16.500 4 19 20M12 5v2.500M12 11v2.500M12 17v2.500"/>', plot: '<path d="M6 6.500 18 5l1.500 12L5 18.500z"/><circle cx="6" cy="6.500" r="1.700"/><circle cx="18" cy="5" r="1.700"/><circle cx="19.500" cy="17" r="1.700"/><circle cx="5" cy="18.500" r="1.700"/>', tree: '<path d="M12 20.500v-7M12 14c-4 0-6-2.300-6-5s2.500-5.500 6-5.500S18 6.300 18 9s-2 5-6 5z"/>', faults: '<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5 5M8 10.500l1.800 1.800 3-3.300"/>', redo: '<path d="m16 5 4 4-4 4"/><path d="M19.500 9H10a5.500 5.500 0 0 0 0 11h3"/>', compare: '<rect x="4" y="5" width="16" height="14" rx="2.500"/><path d="M12 3v18M15 9h2M15 12.500h2"/>', change: '<path d="M4 18.500 8 7l8 2.500"/><circle cx="8" cy="7" r="1.900"/><circle cx="4.500" cy="18.500" r="1.900"/><path d="m12.500 19 .600-2.800 5.300-5.300 2.200 2.200-5.300 5.300z"/>',
  cpu: '<rect x="6.500" y="6.500" width="11" height="11" rx="2.500"/><path d="M10 3.500v3M14 3.500v3M10 17.500v3M14 17.500v3M3.500 10h3M3.500 14h3M17.500 10h3M17.500 14h3"/>', ram: '<rect x="3.500" y="7.500" width="17" height="8" rx="1.800"/><path d="M8 10.500v2M12 10.500v2M16 10.500v2M6.500 15.500v2.500M10 15.500v2.500M14 15.500v2.500M17.500 15.500v2.500"/>', disk: '<ellipse cx="12" cy="6.500" rx="7.500" ry="2.800"/><path d="M4.500 6.500v11c0 1.600 3.400 2.800 7.500 2.800s7.500-1.200 7.500-2.800v-11M4.500 12c0 1.600 3.400 2.800 7.500 2.800s7.500-1.200 7.500-2.800"/>', load: '<path d="M3.500 13h4l2.500-7 4 12.500 2.500-5.500h4"/>',
  chart: '<path d="M4 20h16M6.500 16.500v-5M12 16.500V5M17.500 16.500V8.500"/>', pc: '<rect x="3.500" y="5" width="17" height="11.500" rx="2"/><path d="M9 20h6M12 16.500V20"/>', ph: '<rect x="7" y="3" width="10" height="18" rx="2.800"/><path d="M11 18h2"/>', tab: '<rect x="5" y="3.500" width="14" height="17" rx="2.500"/><path d="M11 17.500h2"/>', dn: '<path d="M12 4.500v11m-4.500-4.500 4.500 4.500 4.500-4.500M5 19.500h14"/>',
  grid: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.800"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.800"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.800"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.800"/>', pause: '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="3"/>',
  cup: '<path d="M5 9.500h11.500V14a4.500 4.500 0 0 1-4.500 4.500H9.500A4.500 4.500 0 0 1 5 14zM16.500 10.500h1.300a2.200 2.200 0 0 1 0 4.400h-1.400M8.200 3.800v2.500M11 3.800v2.500M13.800 3.800v2.500M4.500 21h13"/>',
  cable: '<circle cx="5" cy="18.5" r="2.200"/><circle cx="19" cy="5.500" r="2.200"/><path d="M7.200 18.500H11a3 3 0 0 0 3-3v-7a3 3 0 0 1 2.800-3"/>', chev: '<path d="m6.500 9.500 5.500 5.500 5.500-5.500"/>', next: '<path d="m9.500 6.500 5.500 5.500-5.500 5.500"/>', puzzle: '<path d="M9 4.500a2 2 0 0 1 4 0V7h5v5h-1.500a2 2 0 0 0 0 4H18v4.500h-5V19a2 2 0 0 0-4 0v1.500H4V15h1.500a2 2 0 0 0 0-4H4V7h5z"/>',
  door: '<path d="M6 20.500V4.500h12v16M3.500 20.500h17M14.500 12.500v.6"/>', road: '<circle cx="12" cy="12" r="8.700"/><path d="M7.500 12h9" stroke-width="3"/>',
  nav: '<path d="M12 3.500l6.800 16.500-6.800-3.500L5.200 20z" fill="currentColor"/>', way: '<path d="M6 20v-7a4 4 0 0 1 4-4h9M15 5l4 4-4 4"/>', wayl: '<path d="M18 20v-7a4 4 0 0 0-4-4H5M9 5 5 9l4 4"/>', ahead: '<path d="M12 20.500V4M6.500 9.500 12 4l5.500 5.500"/>', around: '<path d="M7 20V9.500a5 5 0 0 1 10 0V15M13.500 11.800 17 15.300l3.500-3.500"/>', spin: '<path d="M12 7.500l3.600 8.500-3.600-1.700L8.400 16z" fill="currentColor"/><path d="M4.200 8.500A9 9 0 0 1 19 6.300M19.800 15.500A9 9 0 0 1 5 17.700M19.500 2.800v3.700h-3.700M4.500 21.200v-3.700h3.700"/>',
  pinoff: '<path d="M8.200 5A6.600 6.600 0 0 1 18.600 10.200c0 1.700-.700 3.400-1.700 5M14.800 17.800 12 21s-6.600-6-6.600-10.800c0-.900.200-1.700.500-2.500M4 3.500 20 20.500"/>',
  target: '<circle cx="12" cy="12" r="6.500"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3"/>',
  layers: '<path d="m12 3.5 9 4.8-9 4.8-9-4.8zM3.6 12.6l8.4 4.5 8.4-4.5M3.6 16.8l8.4 4.5 8.4-4.5"/>', globe: '<circle cx="12" cy="12" r="8.7"/><path d="M3.3 12h17.4M12 3.3c5 4.8 5 12.6 0 17.4M12 3.3c-5 4.8-5 12.6 0 17.4"/>', fiber: '<circle cx="12" cy="17.8" r="1.7"/><path d="M8.3 14.2a5.3 5.3 0 0 1 7.4 0M5.4 11.2a9.4 9.4 0 0 1 13.2 0M2.6 8.2a13.4 13.4 0 0 1 18.8 0"/>', sewer: '<path d="M3 7h7a5 5 0 0 1 5 5v5M3 12h5.5a1.5 1.5 0 0 1 1.5 1.5V17M7.500 17h10M9 20.5h7M3 5v9"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4.500 17 5-4.500 3.500 3 3-2.500 4 3.500"/>', undo: '<path d="M8 5 4 9l4 4"/><path d="M4.500 9H14a5.500 5.500 0 0 1 0 11h-3"/>', turnl: '<path d="M4 5v5h5"/><path d="M4.600 10A8 8 0 1 1 4 13.500"/>', turnr: '<path d="M20 5v5h-5"/><path d="M19.400 10A8 8 0 1 0 20 13.500"/>', ruler: '<path d="m4 15.500 11.500-11.500 4.500 4.500L8.500 20z"/><path d="m8 11.500 2 2M11 8.500l2 2M14 5.500l2 2"/>', text: '<path d="M4 18 8.500 6h1L14 18M5.500 14.500h7M15 18l2.800-7h.7l2.500 7M16 15.800h4"/>', send: '<path d="M4 12 20 4.500 15.500 20l-4-6.500z"/><path d="m11.500 13.500 8.500-9"/>', trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7"/>', money: '<rect x="3.500" y="6.500" width="17" height="11" rx="2.500"/><circle cx="12" cy="12" r="2.500"/>', note: '<path d="M5 6h14M5 11h14M5 16h9"/>', eyeoff: '<path d="M4 4l16 16M9.500 6.200A9 9 0 0 1 12 6c6 0 9 6 9 6a15 15 0 0 1-2.600 3.300M6.500 8A15 15 0 0 0 3 12s3 6 9 6a9 9 0 0 0 4-.900"/>',
  menu: '<path d="M4 8.500h16M4 15.500h11"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>', user: '<circle cx="12" cy="8.5" r="3.7"/><path d="M4.8 20c1-4 4-5.5 7.2-5.5s6.2 1.5 7.2 5.5"/>', eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>', pen: '<path d="m4 20 1-4.5L16 4.5l3.5 3.5L8.5 19z"/>',
  gauge: '<path d="M4 17a8.5 8.5 0 1 1 16 0"/><path d="m12 14 3.5-4.5"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', map: '<path d="m3.5 6.5 5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2zM9 4.5v13M15 6.5v13"/>', people: '<circle cx="9" cy="9" r="3.2"/><path d="M3 19c.7-3.5 3-4.8 6-4.8s5.3 1.3 6 4.8M16 6.3a3 3 0 0 1 0 5.6M17.5 14.5c2 .5 3.1 2 3.5 4.5"/>',
  up: '<path d="M12 16V5m-4.5 4L12 4.5 16.5 9M5 16v3.5h14V16"/>', set: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', scan: '<path d="M4 8.500V4h4.500M15.500 4H20v4.500M20 15.500V20h-4.500M8.500 20H4v-4.500M8 9.500h8M8 14.500h5"/>', bars: '<path d="M5 20v-6M12 20V5M19 20v-10" stroke-width="2.6"/>', cal: '<rect x="4" y="5.500" width="16" height="14.500" rx="3"/><path d="M4 10.500h16M8.500 3.500v4M15.500 3.500v4"/>', give: '<circle cx="8.500" cy="8.500" r="3.200"/><path d="M2.800 19c.7-3.500 2.900-4.800 5.700-4.800 1.600 0 3 .4 4 1.300M14 9h7m-3-3 3 3-3 3"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>', out: '<path d="M10 4.5H5v15h5M14 8l4 4-4 4M18 12H9.5"/>', cam: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.3"/>',
  mobile: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M10.500 17.800h3"/>', screen: '<rect x="3.500" y="4.500" width="17" height="11.500" rx="2"/><path d="M12 16v3.500M8.500 19.500h7"/>',
  phone: '<path d="M6 4h3.5l1.5 4-2 1.5a10 10 0 0 0 5.5 5.5l1.5-2 4 1.5V18a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z"/>', join: '<path d="M4 4h7v7H4zM13 13h7v7h-7zM11 7.5h5.5V13"/>', drop: '<path d="M12 3.5s6 6.4 6 10.6a6 6 0 0 1-12 0c0-4.2 6-10.6 6-10.6z"/>', bolt: '<path d="M13 3 5.5 14H11l-1 7 8-11h-5.5z"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4.5h4.5M15.5 4.5H20V9M20 15v4.5h-4.5M8.5 19.5H4V15"/>', share: '<path d="M12 14V4m-4 3.5L12 3.5l4 4M6 11v8.5h12V11"/>', left: '<path d="m14.5 5-7 7 7 7"/>', higher: '<path d="M12 19V6m-5 5 5-5 5 5"/>', arrow: '<path d="M5 12h13m-5-5 5 5-5 5"/>', pin: '<path d="M12 21s7-6.5 7-11.5a7 7 0 0 0-14 0C5 14.5 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  warn: '<path d="M12 4 3 19.5h18z"/><path d="M12 10v4.5M12 17v.1"/>', off: '<path d="M3 9a14 14 0 0 1 18 0M6.5 13a9 9 0 0 1 11 0M10 17a3.5 3.5 0 0 1 4 0M4 4l16 16"/>', list: '<path d="M9 7h11M9 12h11M9 17h11M4.5 7v.1M4.5 12v.1M4.5 17v.1"/>', file: '<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/>', colors: '<circle cx="8" cy="9" r="4.5"/><circle cx="16" cy="9" r="4.5"/><circle cx="12" cy="15.5" r="4.5"/>', key: '<circle cx="8" cy="14" r="4"/><path d="m11 11 8.5-7.5M16 6.5l2.5 3"/>',
  home: '<path d="m4 11 8-7 8 7v8.5h-5.5V14h-5v5.5H4z"/>', gov: '<path d="M4 9.5 12 4.5l8 5zM5.5 19.5h13M7 10v6.5M12 10v6.5M17 10v6.5"/>', mosque: '<path d="M5 20v-7a7 7 0 0 1 14 0v7zM12 6V3.5M10 20v-3.5a2 2 0 0 1 4 0V20"/>', school: '<path d="m2.5 9 9.5-4.5L21.5 9 12 13.5zM6 11v5c3.5 2.5 8.5 2.5 12 0v-5"/>', health: '<path d="M9.5 4.5h5v5h5v5h-5v5h-5v-5h-5v-5h5z"/>', shop: '<path d="M5 10v9.5h14V10M4 9l1.5-4.5h13L20 9a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 9z"/>', ball: '<circle cx="12" cy="12" r="8.3"/><path d="m12 8.5 3.3 2.4-1.3 3.9h-4l-1.3-3.9z"/>',
  star: '<path d="m12 4 2.4 5 5.5.7-4 3.8 1 5.5-4.9-2.7L7.1 19l1-5.5-4-3.8 5.5-.7z"/>', leaf: '<path d="M5 19C5 10 10 5 19.5 4.5 19.5 14 15 19 8 18M5 19l8-8"/>', empty: '<rect x="5" y="5" width="14" height="14" rx="3" stroke-dasharray="3 3"/>', boat: '<path d="M4 14h16l-2.5 5h-11zM12 14V4l6 7h-6"/>', food: '<path d="M7 4v16M4.5 4v5a2.5 2.5 0 0 0 5 0V4M16.5 20V4c-2.5 1.5-3.5 4-3.5 8h3.5"/>' };
export const icon = (k, s = 22) => { const e = document.createElement('span'); e.className = 'ic'; e.innerHTML = `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k] ?? I.pin}</svg>`; return e; };
// The same icon for the map itself. Only for icons that are made of lines.
const L9 = {}; export const drawing = k => L9[k] ??= new Path2D([...I[k].matchAll(/ d="([^"]+)"/g)].map(m => m[1]).join(' '));
let tt; export const toast = m => { $('toast').textContent = m; clearTimeout(tt); tt = setTimeout(() => $('toast').textContent = '', 3800); };
export const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

/* ---------- fingers that are gone ---------- */
// An iPhone can take a finger away without telling the page: no "up" and no "cancel" (iOS 27, and when another app comes in front).
// Whoever waits for a finger gives a function here. It runs as soon as it is sure that no finger is left from before.
const lifts = []; export const lifted = f => { lifts.push(f); }; const lift = () => { for (const f of lifts) try { f(); } catch {} };
for (const t of ['touchend', 'touchcancel']) addEventListener(t, e => { if (!e.touches.length) lift(); }, { passive: true });
addEventListener('pointerdown', e => { if (e.isPrimary && e.pointerType !== 'mouse') lift(); }, true);
addEventListener('pagehide', lift); addEventListener('blur', lift); document.addEventListener('visibilitychange', () => { if (document.hidden) lift(); });
// After typing, an iPhone sometimes leaves the page pushed up. Then a tap lands beside the button that is seen.
addEventListener('focusout', () => setTimeout(() => { const v = window.visualViewport; if (v && Math.abs(v.scale - 1) < .01 && (v.offsetTop > .5 || scrollY > 0) && !document.activeElement?.matches?.('input,textarea,select')) scrollTo(0, 0); }, 350));

export const hook = { lost: () => {}, newer: () => {}, did: () => {} }; // did: what people do, for the statistics (count.js)
export const BUILD = /\/v\/(\w+)\//.exec(import.meta.url)?.[1];
export async function api(method, url, body, { raw, headers, silent, last } = {}) {
  let r; const E = (m, status) => Object.assign(Error(m), { status });
  try { r = await fetch('/api/' + url, { method, headers: method === 'GET' ? {} : { 'X-App': '1', 'Content-Type': raw ? 'application/octet-stream' : 'application/json', ...headers }, body: raw ? body : body && JSON.stringify(body), keepalive: last === true }); }
  catch { throw E('There is no connection to the app. Check the internet and try again.', 0); }
  const j = await r.json().catch(() => null), nb = r.headers.get('x-build'); if (nb && BUILD && nb !== BUILD) hook.newer(nb);
  if (r.status === 401 && !silent) hook.lost();
  if (!r.ok) throw Object.assign(E(j?.error || 'The app did not answer. Try again in a moment.', j ? r.status : 0), { data: j });
  return j ?? {};
}
// The map comes packed (pack.js). "have": the mark of the copy that is on this phone. null: it is still the same.
export async function apiMap(have, early) {
  const E = (m, status) => Object.assign(Error(m), { status }), no = 'There is no connection to the app. Check the internet and try again.'; let r; try { r = await fetch('/api/map?p=1' + (have ? '&have=' + have : '')); } catch { throw E(no, 0); }
  if (r.status === 204) return null; if (!r.ok) { const j = await r.json().catch(() => null); if (r.status === 401 && !early) hook.lost(); throw E(j?.error || 'The app did not answer. Try again in a moment.', j ? r.status : 0); }
  try { return { tag: r.headers.get('x-map'), b: new Uint8Array(await r.arrayBuffer()) }; } catch { throw E(no, 0); }
}
export const safe = f => async (...a) => { try { return await f(...a); } catch (e) { toast(e.message); } };

/* ---------- unsaved changes ---------- */
let dirty = null; export const clean = () => dirty = null;
export const mayLeave = () => { if (!dirty || !dirty.isConnected) { dirty = null; return Promise.resolve(true); } return ask('Leave without saving?', 'What you typed here is not saved yet.', 'Leave', 'Stay here').then(y => { if (y) dirty = null; return y; }); };
export const ask = (t, s, yes, no = 'Cancel', bad) => new Promise(r => {
  const was = document.activeElement, end = v => { d.remove(); removeEventListener('keydown', key, true); was?.focus?.(); r(v); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); end(false); } };
  const y = h('button.btn' + (bad ? '.bad' : ''), { onclick: () => end(true) }, yes), d = h('.ask', { role: 'alertdialog', 'aria-label': t }, h('div', {}, h('h2', {}, t), s && h('p.sub', {}, s), y, h('button.btn.soft', { onclick: () => end(false) }, no)));
  addEventListener('keydown', key, true); document.body.append(d); y.focus();
});
addEventListener('beforeunload', e => { if (dirty?.isConnected) e.preventDefault(); });

/* ---------- building blocks ---------- */
export const form = (label, submit, ...kids) => {
  const err = h('.note.bad', { hidden: true, role: 'alert' }), b = h('button.btn', { type: 'submit' }, label);
  const f = h('form', { oninput: () => { if (!f.dataset.loose) dirty = f; }, onsubmit: async e => { e.preventDefault(); b.disabled = true; err.hidden = true; try { await submit(new FormData(f), f); if (dirty === f) dirty = null; } catch (x) { err.textContent = x.message; err.hidden = false; err.scrollIntoView({ block: 'nearest' }); } b.disabled = false; } }, kids, err, b); return f;
};
export const input = (label, name, value = '', a = {}) => h('label', {}, label, h('input.in', { name, value: value ?? '', autocomplete: 'off', ...a }));
export const select = (label, name, opts, value, a = {}) => h('label', {}, label, h('select.in', { name, ...a }, opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: String(v) === String(value ?? '') }, t); })));
export const card = (...k) => h('.card', {}, k);
export const row = (k, v) => h('.rw', {}, h('span', {}, k), h('b', { dir: 'auto' }, v));
export const item = (ic, t, s, end, on, cls = 'gi') => h((on ? 'button' : '') + '.it', on ? { type: 'button', onclick: on } : {}, h('i.' + cls, {}, icon(ic, 21)), h('div', {}, h('b', { dir: 'auto' }, t), s && h('small', { dir: 'auto' }, s)), end);
export const tag = (t, c = 'td') => h('em.' + c, {}, t);
export const sw = (t, d, on, change, a = {}) => { const c = h('input', { type: 'checkbox', role: 'switch', checked: !!on, onchange: e => change?.(e.target.checked, e.target), ...a }); return h('label.sw', {}, h('div', {}, h('b', {}, t), d && h('small', {}, d)), c); };
export const btn = (t, ic, on, cls = '') => h('button.btn' + cls, { type: 'button', onclick: on }, ic && icon(ic), t);
export const when = d => new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
export const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (m, y) => MON[+m.slice(5) - 1] + (y ? ' ' + m.slice(0, 4) : '');
export const num = v => Number(v).toLocaleString('en', { maximumFractionDigits: 4 });

export const closePage = async force => { if (!force && !await mayLeave()) return false; put($('page')); document.body.classList.remove('paged'); hook.page?.(''); return true; };
export const page = (name, sub, ...k) => {
  clean(); const back = typeof sub === 'object' && sub?.back; if (sub && typeof sub === 'object') sub = sub.sub;
  put($('page'), h('div', {}, h('button.bk', { type: 'button', 'aria-label': 'Back', onclick: async () => { if (back) { if (await mayLeave()) back(); } else closePage(); } }, icon('left', 21)), h('h1', { tabIndex: -1, dir: 'auto' }, name), sub && h('p.sub', { dir: 'auto' }, sub), k)); document.body.classList.add('paged');
  $('page').scrollTop = 0; $('page').querySelector('h1').focus({ preventScroll: true }); return $('page').firstChild;
};
export async function share(title, id) {
  const url = location.origin + '/' + (id ? 'h/' + id : ''); hook.did('share');
  try { if (navigator.share) return void await navigator.share({ title, text: id ? title : undefined, url }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { page('Share', title, h('.card', {}, h('input.in', { value: url, readOnly: true, onfocus: e => e.target.select() }))); }
}
export const uuid = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const x = [...b].map(v => v.toString(16).padStart(2, '0')).join(''); return [x.slice(0, 8), x.slice(8, 12), x.slice(12, 16), x.slice(16, 20), x.slice(20)].join('-'); };
// Makes a photo small enough to send. Drawing it again also drops the place and phone name hidden in the file.
export async function shrink(file, max = 1600, q = .74) {
  const url = URL.createObjectURL(file);
  try { const src = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('This photo could not be opened. Take it again.')); i.src = url; }); const k = Math.min(1, max / Math.max(src.naturalWidth, src.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(src.naturalWidth * k); c.height = Math.round(src.naturalHeight * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); } finally { URL.revokeObjectURL(url); }
}
export const seg = (opts, now, pick) => h('.seg', { role: 'tablist' }, opts.map(([k, t, ic]) => h('button' + (k === now ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(k === now), onclick: () => pick(k) }, ic && icon(ic, 15), t)));
export const sees = (t, s = 340) => { const e = h('.big1', { role: 'dialog', 'aria-label': t, tabIndex: -1, onclick: () => e.remove(), onkeydown: k => { if (k.key === 'Escape') { k.stopPropagation(); k.preventDefault(); e.remove(); } } }, h('button.rb', { type: 'button', 'aria-label': 'Close' }, icon('x', 21)), h('img', { src: s, alt: t })); document.body.append(e); e.focus(); };

// A colour as a code and as a picker, kept equal.
export function colorField(t, name, v, { short, names = true } = {}) {
  const p = h('input', { type: 'color', value: v, 'aria-label': `${t}, choose a colour` }), l = input(short ? t : t ? `${t}, colour code` : 'Colour code', name, v.toUpperCase(), { maxLength: 7, spellcheck: false }), c = l.querySelector('input'), note = h('.note.warn', { hidden: true }, icon('warn', 21), h('span', {}, 'Names will be hard to read on this colour'));
  const look = () => { const m = /^#?([\da-f]{6})$/i.exec(c.value.trim()); if (!m) return; p.value = '#' + m[1].toLowerCase(); const L = [0, 2, 4].map(i => { const x = parseInt(m[1].slice(i, i + 2), 16) / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }), lum = .2126 * L[0] + .7152 * L[1] + .0722 * L[2]; note.hidden = !names || (lum + .05) / .065 >= 4.5; };
  c.addEventListener('input', look); p.addEventListener('input', () => { c.value = p.value.toUpperCase(); look(); }); look(); return h('div', {}, h('.colr', {}, p, l), note);
}
