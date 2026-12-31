// The first page: what the app opens for a group or for one person. groups.js shows it on its pages, app.js opens it.
// The choice is the key of a button in the menu. null: nothing chosen. 'last': the page that was used last, for one person.
import { h, put, icon, page } from './ui.js';
export const LAST = 'last', NOT = ['position', 'collect']; // work with a beginning and an end, so the app never starts with it
const line = (x, end, a) => h(a ? 'label.it' : '.it', a ?? {}, h('i.' + x.tone, {}, icon(x.ic, 20)), h('div', {}, h('b', { dir: 'auto' }, x.t), x.s && h('small', { dir: 'auto' }, x.s)), end);
export const face = (x, on) => { const e = line(x, on && icon('next', 17)); if (!on) return e; const b = h('button.it', { type: 'button', onclick: on }); b.append(...e.childNodes); return b; };
// The list to choose from. It stands over the page of the group or the person, which comes back as it was.
export function choose({ list, now, sub, note, back }) {
  const box = document.getElementById('page'), was = box.firstChild, y = box.scrollTop; let v = now, done = false; // a tap chooses and closes, the arrow keys only choose
  const shut = () => { put(box, was); box.scrollTop = y; back(v); };
  page('First page', { back: shut, sub }, h('.card.dvl9', {}, list.map(x => line(x, h('input.ck9.rd8', { type: 'radio', name: 'fp9', checked: x.key === now, onchange: () => { v = x.key; } }), { onclick: e => { if (e.detail && !done) { done = true; setTimeout(shut, 160); } } }))), note && h('.note.good', {}, icon('check', 21), h('span', {}, note)));
}
