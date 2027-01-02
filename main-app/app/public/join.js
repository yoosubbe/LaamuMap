// The pages before the map for people without rights: the start page when everyone must register, making a free account, and waiting for approval.
import { $, h, put, icon, api, btn, form, input, clean, store } from './ui.js';
import { pad } from './devices.js';
import { readTerms } from './visit.js';
import { robotBox, withRobot } from './robot.js';
let R = {}; // what app.js gives: { look, boot, signIn, signOut, back, eye, robot }
export const joinSet = o => { R = o; };
const light = (t, ...k) => { put($('cover'), h('.cv.lt9', {}, h('.in3', { role: 'dialog', 'aria-label': t }, k))); $('cover').firstChild.scrollTop = 0; };
const logo = (t, s) => { const L = R.look(); return [L?.logo ? h('img.lgo9', { src: '/api/logo?v=' + L.logo, alt: '' }) : h('i.lgo9', {}, icon('map', 34)), h('h1.mid7', { dir: 'auto' }, t), h('p.sub.mid7', { dir: 'auto' }, s)]; };
export const startPage = () => light('LaamuMaps', logo(R.look()?.title || 'LaamuMaps', 'Find any house, shop or road'), btn('Make a free account', 'user', () => registerPage()), btn('Sign in', null, () => R.signIn(), '.soft'), h('p.sub.mid7', {}, 'Free. It takes less than a minute.'));
export const waitPage = name => light('Waiting for approval', logo('Waiting for approval', `Your account ${name} is ready. The person who runs the map looks at it first. Open the map again later.`), btn('Look again', null, () => R.boot()), btn('Sign out', null, () => R.signOut(), '.soft'));
export const closedPage = name => light('The map is closed', logo('The map is closed', `Only people who were added can open it now. Your account ${name} stays.`), btn('Look again', null, () => R.boot()), btn('Sign out', null, () => R.signOut(), '.soft'));

export function registerPage() {
  const user = input('Username', 'username', '', { required: true, autocomplete: 'username', autocapitalize: 'none', autocorrect: 'off', spellcheck: false, maxLength: 40, dir: 'auto', 'aria-describedby': 'say7' }), box = user.querySelector('input'), mark = h('span.mk7'), say = h('div', { id: 'say7', 'aria-live': 'polite' }); user.classList.add('nmb9'); user.append(mark);
  let no = 0, t = 0, known = '';
  const show = (k, ...kids) => { user.classList.toggle('ok7', k === 'ok'); user.classList.toggle('no7', k === 'no'); put(mark, k && icon(k === 'ok' ? 'check' : 'x', 20)); put(say, kids); };
  const taken = L => show('no', h('p.no8', {}, L?.length ? 'This username is taken. These are free:' : 'This username is taken. Choose another one.'), L?.length > 0 && h('.chs9', {}, L.map(x => h('button.ch9', { type: 'button', dir: 'auto', onclick: () => { box.value = x; look(); } }, x))));
  const free = v => { known = v; show('ok', h('p.ok8', {}, 'This username is free.')); };
  async function look() {
    clearTimeout(t); const v = box.value.trim(), n = ++no; if (v.length < 2) return show(''); try { const r = await api('POST', 'register/name', { username: v }, { silent: true }); if (n === no) r.ok ? free(v) : taken(r.ideas); } catch (e) { if (n === no) e.status === 400 ? show('no', h('p.no8', {}, e.message)) : show(''); }
  }
  box.addEventListener('input', () => { if (box.value.trim() !== known) show(''); no++; clearTimeout(t); t = setTimeout(look, 450); });
  const rb = R.robot() && robotBox('register');
  const f = form('Make my account', async d => {
    clearTimeout(t); no++; if (!d.get('terms')) throw Error('Accept the terms of use first.');
    try { await withRobot(robot => api('POST', 'register', { username: d.get('username'), password: d.get('password'), terms: true, touch: pad, robot }, { silent: true }), rb && rb.token()); } catch (e) { if (!e.data?.taken) throw e; taken(e.data.ideas); return box.scrollIntoView({ block: 'center' }); }
    store.set('accepted', 'new'); clean(); await R.boot();
  }, user, say, R.eye(input('Password (at least 8 characters)', 'password', '', { type: 'password', autocomplete: 'new-password', required: true, minLength: 8 })),
    h('.card', {}, h('label.it.trm9', {}, h('input.ck9', { type: 'checkbox', name: 'terms', value: '1' }), h('div', {}, h('b', {}, 'I accept the terms of use')), h('button.link', { type: 'button', onclick: e => { e.preventDefault(); readTerms(); } }, 'Read'))), rb && rb.el);
  f.dataset.loose = '1'; light('Free account', h('button.bk', { type: 'button', 'aria-label': 'Back', onclick: () => { clean(); R.back(); } }, icon('left', 21)), h('h1', {}, 'Free account'), h('p.sub', {}, 'Then you can use the map'), f, h('.note.warn', {}, icon('lock', 21), h('span', {}, 'Write your password down. If you forget it, ask the person who runs the map for a new one.')), h('p.sub.mid7', {}, 'Do you have an account? ', h('button.link', { type: 'button', onclick: () => R.signIn() }, 'Sign in')));
  $('cover').firstChild.classList.add('top9');
  if (matchMedia('(pointer:fine)').matches) box.focus({ preventScroll: true });
}
