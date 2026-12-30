// How much somebody may use in one day: searches, directions and houses. The server counts (free.js there). This asks before something opens,
// says it when the day is used up, and draws the numbers in Settings, in People and rights and in My settings.
import { h, put, icon, api, btn, toast } from './ui.js';
import { app } from './mods.js';
export const KINDS = [
  { k: 'search', t: 'Address searches', one: 'search', many: 'searches', icon: 'search', c: 't-blue', first: 20 },
  { k: 'way', t: 'Directions', one: 'direction', many: 'directions', icon: 'nav', c: 't-green', first: 10 },
  { k: 'open', t: 'Houses opened', one: 'house', many: 'houses', icon: 'home', c: 't-yellow', first: 50 }];
const of = k => KINDS.find(x => x.k === k), day = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10);
// "20 searches, 10 directions a day"
export const inWords = d => { const L = KINDS.filter(x => d?.[x.k]).map(x => `${d[x.k]} ${d[x.k] === 1 ? x.one : x.many}`); return L.length ? L.join(', ') + ' a day' : 'No limit'; };

/* ---------- before something opens ---------- */
let caps = {}, offer = null, had = new Set(), register = null;
// Comes from the server at every start. join: opens the page to register, or null when nobody can.
export const setLimits = (c, o, join) => { caps = c ?? {}; offer = o ?? null; register = join; had = new Set(); };
export const capped = k => !!caps[k];
// True when it may open. The same place again on the same day is free, so it is not asked twice.
export async function allow(k, id) {
  const key = `${day()} ${k} ${id}`; if (!caps[k] || app.offline() || had.has(key)) return true;
  try { await api('POST', 'use', { what: k, id }, { silent: true }); had.add(key); return true; } catch (e) {
    if (e.data?.over) { usedUp(k, e.data.max); return false; } if (app.me()) return true; // whoever works with the app is never stopped by a weak connection
    toast(e.status ? e.message : 'There is no connection. Try again in a moment.'); return false;
  }
}
function usedUp(k, max) {
  if (document.querySelector('.over9')) return; const x = of(k), was = document.activeElement, more = register && (!offer?.[k] || offer[k] > max), end = () => { d.remove(); removeEventListener('keydown', key, true); was?.focus?.({ preventScroll: true }); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); end(); } };
  const word = max === 1 ? 'You used it. You get a new one at midnight.' : `You used all ${max}. You get ${max} new ones at midnight.`, back = btn('Back to the map', null, end, more ? '.soft' : ''), d = h('.ask.over9', { role: 'alertdialog', 'aria-label': `No ${x.many} left today`, onclick: e => { if (e.target === d) end(); } }, h('div', {}, h('i.' + x.c, {}, icon(x.icon, 30)), h('h2', {}, `No ${x.many} left today`),
    h('p.sub', {}, more ? `Visitors get ${max} a day. ${offer?.[k] ? `A free account gets ${offer[k]}.` : 'With a free account there is no limit.'}` : `${word} You can still look around on the map.`), more && btn('Make a free account', 'user', () => { end(); register(); }), back));
  addEventListener('keydown', key, true); document.body.append(d); d.querySelector('.btn').focus({ preventScroll: true });
}

/* ---------- the numbers ---------- */
export const stepper = (n, set, off, t, max = 999) => {
  const by = v => v < 10 ? 1 : v < 50 ? 5 : 10, up = v => Math.min(max, v + by(v) - v % by(v)), down = v => { const s = by(v - 1); return Math.max(1, v % s ? v - v % s : v - s); };
  const box = h('input', { type: 'text', inputMode: 'numeric', value: n, maxLength: 3, disabled: off, 'aria-label': t, onfocus: e => e.target.select(), oninput: e => { e.target.value = e.target.value.replace(/\D/g, ''); }, onchange: e => set(Math.min(max, Math.max(1, Number(e.target.value) || n))), onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } } });
  return h('.stp9.dv9.num7', {}, h('button.rb', { type: 'button', 'aria-label': `${t}, less`, disabled: off || n <= 1, onclick: () => set(down(n)) }, icon('minus', 18)), box, h('button.rb', { type: 'button', 'aria-label': `${t}, more`, disabled: off || n >= max, onclick: () => set(up(n)) }, icon('plus', 18)));
};
// One line: a name, the number when there is a limit, and a switch. set(null) takes the limit away.
export const limitLine = (t, sub, n, first, set, off, max) => h('.it.lm9', {}, h('div', {}, h('b', {}, t), h('small', {}, n ? sub : 'No limit')), n > 0 && stepper(n, set, off, t, max), h('input', { type: 'checkbox', role: 'switch', checked: n > 0, disabled: off, 'aria-label': `Limit: ${t}`, onchange: e => set(e.target.checked ? first : null) }));
// All kinds for one group or for visitors. v: { search, way, open }, changed in place.
export function dayBox(v, changed, off, first = {}) { const box = h('.card.dvl9'), draw = () => put(box, KINDS.map(x => limitLine(x.t, 'a day', v[x.k], first[x.k] ?? x.first, n => { v[x.k] = n; draw(); changed(); }, off))); draw(); return box; }
// Bars: used today. L: { search: { used, max } }
export const bars = L => h('.card.usd9', {}, KINDS.filter(x => L[x.k]).map(x => { const { used, max } = L[x.k]; return h('.it', {}, h('i.' + x.c, {}, icon(x.icon, 21)), h('div', {}, h('b', {}, x.t), max > 0 && h('.bars.thin', {}, h('i', { style: `width:${Math.min(100, used / max * 100)}%` }))), h('em.td', {}, max ? `${used} of ${max}` : used)); }));
