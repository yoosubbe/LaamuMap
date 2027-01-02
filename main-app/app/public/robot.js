// The robot check (Cloudflare Turnstile). The box runs in a frame of its own, robot.js on the server writes it. Nothing of it is loaded before it is needed.
import { h, put, icon, api, toast, card, row, sw, btn, form, input, page, clean, safe, num } from './ui.js';
const ERR = { load: 'The robot check could not be loaded. Check the internet and try again.', browser: 'This browser is too old for the robot check. Use another one.' };
// What Cloudflare answers when something is wrong with the keys. Only the person in Settings reads it.
const KEYS = { 110100: 'Cloudflare does not know this site key. Copy it again.', 110110: 'Cloudflare does not know this site key. Copy it again.', 400020: 'Cloudflare does not know this site key. Copy it again.', 110200: 'This web address is missing in the widget. Add it in Cloudflare, under Hostname Management.', 400070: 'This widget is switched off in Cloudflare.' };
// The box itself. tell(kind, text): 'ok' with the answer, 'bad' with what is wrong, 'old' when it has to be done again.
function box(what, tell) {
  const f = h('iframe.rbf9', { src: '/api/robot/box?a=' + what, title: 'Robot check' }), el = h('.rb9', {}, f); let t = 0, up = false;
  const say = (k, v) => tell(k, k === 'bad' ? what === 'try' && KEYS[v] || ERR[v] || 'The robot check did not work. Try again.' : v);
  const hear = e => { if (!f.isConnected) return up && stop(); if (e.source !== f.contentWindow || e.origin !== location.origin || !e.data?.robot) return; clearTimeout(t); if (e.data.robot === 'ready') f.style.height = el.style.height = (e.data.v === 142 ? 142 : 67) + 'px'; say(e.data.robot, e.data.v); }, stop = () => { clearTimeout(t); removeEventListener('message', hear); };
  addEventListener('message', hear); f.addEventListener('load', () => { up = true; }); t = setTimeout(() => f.isConnected && say('bad', 'load'), 15000); return { el, stop };
}
// The box inside a form. token(): the answer, once. Without one the server asks, and the small window below comes.
export function robotBox(what) { let k = null; const b = box(what, (t, v) => { k = t === 'ok' ? v : t === 'ready' ? k : null; }); return { el: b.el, token: () => { const t = k; k = null; return t ?? undefined; } }; }
// A small window with the box. It closes by itself when the check is done. null: the person went back.
const small = what => new Promise(done => {
  const was = document.activeElement, at = h('div'), say = h('p.sub', { 'aria-live': 'polite' }); let b = null;
  const end = v => { b?.stop(); d.remove(); removeEventListener('keydown', key, true); was?.focus?.(); done(v); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); end(null); } };
  const go = () => { b?.stop(); put(say, 'We check that you are not a robot.'); again.hidden = true; b = box(what, (t, v) => { if (t === 'ok') return end(v); if (t === 'bad') { put(say, v); again.hidden = false; } }); put(at, b.el); };
  const again = btn('Try again', null, () => go()), no = h('button.btn.soft', { type: 'button', onclick: () => end(null) }, 'Cancel'), d = h('.ask', { role: 'dialog', 'aria-label': 'One moment' }, h('div', {}, h('h2', {}, 'One moment'), say, at, again, no));
  addEventListener('keydown', key, true); document.body.append(d); go(); no.focus();
});
// go(answer) sends something. When the server asks for the check, it is done here and everything is sent again.
export async function withRobot(go, first) {
  let k = first; for (let i = 0; ; i++) try { return await go(k); } catch (e) { const what = e.data?.robot; if (!what || i > 2) throw e; k = await small(what); if (!k) throw Error('The robot check was not finished. Try again.'); }
}

/* ---------- settings ---------- */
const WHERE = [['register', 'Making a free account', 'Every time'], ['login', 'Signing in', 'Only after 3 wrong passwords'], ['fix', 'Corrections from visitors', 'When they send one']];
export const robotPage = safe(async (back, want) => {
  const v = await api('GET', 'robot'), here = v.home === location.hostname && location.protocol === 'https:', ready = v.site && v.hasSecret, where = { ...v.where }, site = input('Site key', 'site', v.site, { autocapitalize: 'none', autocorrect: 'off', spellcheck: false }), secret = input(v.hasSecret ? 'Secret key (leave empty to keep the saved one)' : 'Secret key', 'secret', '', { type: 'password', autocomplete: 'new-password' });
  let on = v.on || !!want; const good = h('p.sub', { 'aria-live': 'polite' }), at = h('div'), again = btn('Try again', null, () => test(), '.soft'); again.hidden = true;
  const test = () => { again.hidden = true; put(good, 'Cloudflare looks at it now.'); const no = m => { put(good, m); again.hidden = false; }, b = box('try', async (t, k) => { if (t === 'bad') return no(k); if (t !== 'ok') return; b.stop(); try { await api('POST', 'robot/try', { robot: k }); if (on) await api('PUT', 'robot', { on: true }); if (!at.isConnected) return; toast(on ? 'It works. The robot check is on.' : 'The keys work'); robotPage(back); } catch (e) { no(e.message); } }); put(at, b.el); };
  const trying = ready && !v.tried && (here ? [h('small.gh', {}, 'Try it'), h('.card.rbt9', {}, good, at, again)] : h('.note.warn', {}, icon('warn', 21), h('span', {}, v.home ? ['Now open Settings at ', h('a', { href: 'https://' + v.home }, v.home), '. The keys are tried there, and then it can be switched on.'] : 'The robot check needs your own web address. Set it in Internet access first.')));
  const f = form('Save', async d => {
    const fresh = d.get('site').trim() !== v.site || !!d.get('secret').trim(); if (on && !d.get('site').trim()) throw Error('Paste the two keys from Cloudflare first.');
    await api('PUT', 'robot', { on: on && v.tried && !fresh, site: d.get('site'), secret: d.get('secret'), where }); clean(); if (on && (fresh || !v.tried)) { toast('Saved. Now the keys are tried.'); return robotPage(back, true); } toast('Saved'); back();
  }, card(sw('Robot check', 'Stops programs that fill in forms by themselves', on, x => { on = x; })), site, secret,
    !v.on && h('.note', {}, h('span', {}, 'In Cloudflare, open Turnstile, Add widget. ', v.home ? `Add the address ${v.home}` : 'Add your web address', ' and choose Managed. Copy the two keys here. It is free.')),
    h('small.gh', {}, 'Where to check'), card(WHERE.map(([k, t, s]) => sw(t, s, where[k], x => { where[k] = x; }))));
  page('Robot check', { back, sub: 'Cloudflare Turnstile' }, card(row('Now', v.on ? v.problem ? 'Problem' : 'On' : 'Off'), (v.on || v.stopped > 0) && row('Stopped in 7 days', num(v.stopped))), v.problem && h('.note.bad', {}, h('span', {}, v.problem)), v.moved && h('.note.warn', {}, icon('warn', 21), h('span', {}, `It was on for ${v.moved}. Your web address is different now, so try the keys again.`)), trying, f);
  if (ready && !v.tried && here) test();
});
