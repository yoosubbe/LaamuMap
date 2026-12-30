// Signed-in devices and how many of them one person may use. Shown in People and rights, in My settings and after signing in with one too many.
import { h, icon, api, ask, card, btn, tag, safe, MON } from './ui.js';
const many = n => `${n} ${n === 1 ? 'device' : 'devices'}`;
export const pad = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1; // an iPad says that it is a Mac
export const ONE = 'A device is one browser. The app on the Home Screen of an iPhone and Safari on it count as two.';
export const devs = (n, max) => max ? `${n} of ${many(max)}` : n ? many(n) : 'Not signed in';
const day = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return +x; };
export function used(d) {
  const m = (Date.now() - new Date(d)) / 6e4, n = Math.round((day(Date.now()) - day(d)) / 864e5); if (m < 2) return 'Used just now'; if (m < 60) return `Used ${Math.round(m)} minutes ago`;
  if (n < 1) return (k => `Used ${k} ${k === 1 ? 'hour' : 'hours'} ago`)(Math.round(m / 60)); return n === 1 ? 'Used yesterday' : `Used ${n} days ago`;
}
const since = d => (x => `Signed in ${x.getDate()} ${MON[x.getMonth()]}${x.getFullYear() === new Date().getFullYear() ? '' : ' ' + x.getFullYear()}`)(new Date(d));
const big = k => /computer|Mac|Chromebook/.test(k);
export const face = (d, gone) => [h('i.' + (big(d.kind) ? 't-slate' : 't-blue'), {}, icon(big(d.kind) ? 'screen' : 'mobile', 21)), h('div', {}, h('b', {}, d.kind), h('small', {}, d.here ? since(d.made) : used(d.used)), gone && h('small.gn8', {}, 'Signed out when you save'))];
// The devices that have to go when only "max" are allowed: the longest unused, never the one in the hand. As on the server.
export const over = (L, max) => max ? [...L].sort((a, b) => !!b.here - !!a.here || (a.used < b.used ? 1 : -1)).slice(max) : [];
export const step = (n, set, off) => h('.stp9.dv9', {}, h('button.rb', { type: 'button', 'aria-label': 'One device less', disabled: off || n <= 1, onclick: () => set(n - 1) }, icon('minus', 18)), h('b', { 'aria-live': 'polite' }, n), h('button.rb', { type: 'button', 'aria-label': 'One device more', disabled: off || n >= 20, onclick: () => set(n + 1) }, icon('plus', 18)));
// go(id): signs one out and gives the new list back.
export const rows = (L, go, gone = []) => card(L.map(d => h('.it', {}, face(d, gone.includes(d)), d.here ? tag('This one', 'ok') : !gone.includes(d) && go && h('button.so8', { type: 'button', 'aria-label': `Sign out ${d.kind}`, onclick: safe(async () => { if (await ask(`Sign out this ${/^i|^Mac/.test(d.kind) ? d.kind : d.kind.toLowerCase()}?`, 'It shows only what everyone sees, until someone signs in there again.', 'Sign out', 'Cancel', true)) await go(d.id); }) }, 'Sign out'))));
export function mine9(box, put) {
  const show = r => put(box, h('h3', {}, 'Your devices, ' + (r.max ? `${r.devices.length} of ${r.max}` : r.devices.length)), rows(r.devices, async id => show(await api('POST', 'devices/out', { id }))), h('.note.good', {}, icon('lock', 21), h('span', {}, 'Lost a phone? Sign it out here, or ask the person who runs the app.')));
  api('GET', 'devices').then(show).catch(() => {});
}
// After the right password, with one device too many. enter(id): signs in again and ends that device.
export function choose(r, enter, form, cancel) {
  let at = r.devices.at(-1)?.id; const f = form('Sign it out and continue', () => enter(at), h('.rds9', {}, r.devices.map(d => h('label.it', {}, face(d), h('input.ck9.rd8', { type: 'radio', name: 'out', value: d.id, checked: d.id === at, onchange: () => { at = d.id; } })))));
  f.dataset.loose = '1'; f.append(btn('Cancel', null, cancel, '.soft'), h('.note.good', {}, icon('lock', 21), h('span', {}, 'Work that still waits on that device is not lost. It is sent after the next sign-in there.')));
  return [`You are on ${many(r.devices.length)}`, `That is your limit. Sign one out to use this ${/iPhone|Android.*Mobile/.test(navigator.userAgent) ? 'phone' : pad || /iPad|Android/.test(navigator.userAgent) ? 'tablet' : 'computer'}.`, f];
}
