// A list of houses beside the map, for a mode of a module: a panel on a computer, cards to swipe on a phone.
// What a module gives is described in module-kit/KIT.md, section 11.
import { $, h, put, icon, lifted } from './ui.js';
import { M, find, title, show, kick } from './map.js';
const wide = () => innerWidth >= 900, calm = matchMedia('(prefers-reduced-motion:reduce)');
let D = null, A = null, box = null, seen = null, up = false, at = null, tops = [], ids = [], last = '', quiet = 0;
export const panelSet = o => { A = o; };
export const panelOn = () => !!D, frontId = () => at;
export const panelOff = () => { seen?.disconnect(); box?.remove(); $('rbar')?.remove(); box = seen = D = null; up = false; at = null; tops = []; ids = []; last = ''; M.front = null; document.body.classList.remove('strip', 'pulled'); };
const open = u => { const f = D.open; front(u.id, false); f ? f(u) : A.open(u, true); };
const line = u => { const r = D.row?.(u) ?? { name: title(u) }; return [h('i.' + (r.tone ?? 'gi'), {}, icon(r.icon ?? 'home', 19)), h('div', {}, h('b', { dir: 'auto' }, r.name ?? title(u)), r.text && h('small', { dir: 'auto' }, r.text)), r.end]; };
// Only what is in view is filled in, so a list may be long.
const fill = e => { const u = find(e.dataset.id); if (!u) return; e.dataset.ok = '1'; if (e.classList.contains('stc')) put(e, h('button.hnd', { type: 'button', 'aria-label': 'Show the list', onclick: () => pull(true) }), D.card ? D.card(u) : h('.it', {}, line(u))); else put(e, line(u)); };
const watch = root => { seen?.disconnect(); seen = new IntersectionObserver(L => { for (const x of L) if (x.isIntersecting && !x.target.dataset.ok) fill(x.target); }, { root, rootMargin: '300px' }); };
const mark = () => box?.querySelectorAll('[data-id]').forEach(e => e.classList.toggle('fr', e.dataset.id === at));
function front(id, fly = true) { if (id !== at) { at = id; M.front = id; kick(); mark(); const u = find(id); if (u) { D.front?.(u); if (fly && !u.loose) show(u, { min: 1.2, max: 2.2 }); } } }
// Brings a house to the front, from a module. Without an id it only says which one is there.
export function toFront(id) { if (id === undefined) return at; if (!D || !ids.includes(id)) return null; front(id); go(id, true); return id; }
const go = (id, soft) => { const e = box?.querySelector(`[data-id="${id}"]`); if (!e) return; quiet = Date.now() + (soft ? 700 : 150); if (e.classList.contains('stc')) e.parentNode.scrollTo({ left: e.offsetLeft - 14, behavior: soft && !calm.matches ? 'smooth' : 'instant' }); else e.scrollIntoView({ block: 'nearest' }); };

const bar = () => D.bar != null && h('.bars.thin', {}, h('i', { style: `width:${Math.max(D.bar > 0 ? 3 : 0, Math.min(100, D.bar * 100))}%` })), tool = () => D.tool && h('button.rb', { type: 'button', 'aria-label': D.tool.name, title: D.tool.name, onclick: D.tool.go }, icon(D.tool.icon, 20));
// The colours of the list with how many houses each has. A tap shows only those. { id, name, color, n, on, go }
const keys = () => D.colors?.length > 0 && h('.cls', { role: 'group', 'aria-label': 'What the colours mean' }, D.colors.map(c => h('button' + (c.on ? '.on' : ''), { type: 'button', 'aria-pressed': String(!!c.on), onclick: c.go }, h('i', { style: `background:${c.color}` }), c.name, h('b', {}, c.n))));
// One bar at the top of a phone: leave, how far, search, and the list.
function topbar() {
  let e = $('rbar'); if (!e) { e = h('', { id: 'rbar' }); document.body.append(e); }
  put(e, h('.rb9', {}, h('button.rb.grey', { type: 'button', 'aria-label': `Leave ${D.name ?? D.title}`, onclick: () => A.leave() }, icon('x', 19)), h('button.rbt', { type: 'button', 'aria-label': 'Show the list', onclick: () => pull(!up) }, h('b', {}, [D.name, D.short ?? D.sub ?? D.title].filter(Boolean).join(', ')), bar()), h('button.rb', { type: 'button', 'aria-label': 'Search a house', onclick: () => A.find() }, icon('search', 21)), tool() || h('button.rb', { type: 'button', 'aria-label': 'Show the list', onclick: () => pull(!up) }, icon('list', 21))), keys());
}
export function panelDraw(def) {
  if (!def) { if (D) { panelOff(); A.room(); } return false; } const kind = wide() ? 'pan' : up ? 'pulled' : 'strip', L = (def.ids ?? []).filter(i => find(i)), key = L.join(), was = D && box?.dataset.k === kind; D = def; document.body.classList.toggle('strip', !wide()); document.body.classList.toggle('pulled', !wide() && up);
  // The house that was in front stays there. When it left the list, the next one takes its place.
  if (!L.includes(at)) { const i = ids.indexOf(at); at = L[Math.min(Math.max(i, 0), L.length - 1)] ?? null; } M.front = wide() ? null : at; ids = L; kick();
  if (!was) { seen?.disconnect(); box?.remove(); box = h('', { id: wide() ? 'pan' : 'strip', 'data-k': kind, role: 'region', 'aria-label': def.title }); document.body.append(box); tops = []; last = ''; }
  if (wide()) $('rbar')?.remove(); else topbar(); if (kind === 'strip') strip(key); else list(key, kind); mark(); A.room(); return true;
}
function list(key, kind) {
  if (!box.querySelector('.prs')) box.append(...[kind === 'pulled' && h('button.gr', { type: 'button', 'aria-label': 'Show less' }), h('.sc.phd', {}), h('.sc.ptp', {}), h('.sc.prs', {})].filter(Boolean)); const [hd, tp, rs] = ['.phd', '.ptp', '.prs'].map(c => box.querySelector(c));
  put(hd, h('.hd', {}, h('div', {}, h('h2', {}, D.title), D.sub && h('p.sub', {}, D.sub)), tool(), kind === 'pan' && h('button.rb.grey', { type: 'button', 'aria-label': `Leave ${D.name ?? D.title}`, title: `Leave ${D.name ?? D.title}`, onclick: () => A.leave() }, icon('x', 18)), kind === 'pulled' && h('button.rb.grey', { type: 'button', 'aria-label': 'Show less', onclick: () => pull(false) }, icon('chev', 19))), kind === 'pan' && [bar(), keys()]);
  // The same parts are left alone, so someone who types in them can go on.
  const T = (D.top ?? []).filter(Boolean); if (T.length !== tops.length || T.some((x, i) => x !== tops[i])) { put(tp, T); tops = T; }
  if (key === last && ids.length) return void rs.querySelectorAll('[data-ok]').forEach(fill); last = key; const y = rs.scrollTop; watch(rs);
  put(rs, ids.length ? h('.card', {}, ids.map(i => h('button.it', { type: 'button', 'data-id': i, onclick: () => { const u = find(i); if (kind === 'pulled') pull(false); open(u); } }))) : h('p.none', {}, D.empty ?? 'Nothing here')); rs.querySelectorAll('[data-id]').forEach(e => seen.observe(e)); rs.scrollTop = y;
}
function strip(key) {
  if (!box.firstChild) { put(box, h('.stk9', {})); let t; box.lastChild.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(settle, 110); }, { passive: true }); drag(box.firstChild); }
  const c = box.firstChild;
  if (key === last && ids.length) return void c.querySelectorAll('[data-ok]').forEach(fill); last = key; watch(c);
  put(c, ids.length ? ids.map(i => h('.stc', { 'data-id': i, onclick: e => { if (e.target.closest('button,a,input') || Date.now() < quiet9) return; const u = find(i); if (at !== i) { front(i); go(i, true); } else open(u); } })) : h('.stc.emp', {}, D.empty ?? 'Nothing here')); c.querySelectorAll('[data-id]').forEach(e => seen.observe(e)); if (at) go(at);
}
// After a swipe the card in the middle is the house in front.
function settle() { if (!box || up || Date.now() < quiet || !D) return; const c = box.firstChild, m = c.scrollLeft + c.clientWidth / 2; let b = null; for (const e of c.querySelectorAll('[data-id]')) { const d = Math.abs(e.offsetLeft + e.offsetWidth / 2 - m); if (!b || d < b.d) b = { e, d }; } if (b) front(b.e.dataset.id); }
function pull(v) { if (up === v) return; up = v; panelDraw(D); if (v && at) go(at); }
// Pull a card up for the list, and the list down for the cards.
let quiet9 = 0; function drag(e) { let a = null; e.addEventListener('pointerdown', x => { a = [x.clientX, x.clientY]; }); e.addEventListener('pointermove', x => { if (!a) return; const dy = a[1] - x.clientY; if (dy > 26 && dy > Math.abs(a[0] - x.clientX) * 1.5) { a = null; quiet9 = Date.now() + 500; pull(true); } }); e.addEventListener('pointerup', () => { a = null; }); e.addEventListener('pointercancel', () => { a = null; }); lifted(() => { a = null; }); }
let drop9 = null; lifted(() => drop9?.()); addEventListener('pointerdown', x => { const g = x.target.closest?.('#strip .gr'); if (!g) return; const y0 = x.clientY; let d = 0; const mv = e => { d = Math.max(0, e.clientY - y0); box.style.transform = `translateY(${d}px)`; }, off = () => { drop9 = null; removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', off); if (box) box.style.transform = ''; }, end = () => { off(); if (d > 50 || d < 6) pull(false); }; addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', off); drop9 = off; });
addEventListener('resize', () => { if (D && box && (box.id === 'pan') !== wide()) panelDraw(D); });
export { up as pulledUp };
