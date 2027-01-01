// Pages that open from the side panel and from Settings.
import { h, put, icon, api, toast, store, form, input, card, item, tag, sw, btn, page, closePage, clean, ask, safe, when, shrink, uuid, sees } from './ui.js';
import { M, find, title, redraw } from './map.js';
import { G, matchPage } from './layers.js';
import { call } from './mods.js';
import { able, running, locPause } from './where.js';
import { compassAsk } from './turn.js';
import { mine9 } from './devices.js';
import { okPlace } from './geo.js';
import { KINDS, bars, dayBox, inWords } from './limits.js';

/* ---------- text size, for each person ---------- */
const wide = () => innerWidth >= 900, SIZES = [['s', 'Small'], ['n', 'Normal'], ['l', 'Large'], ['x', 'Extra large']], F = () => wide() ? { s: .92, n: 1, l: 1.13, x: 1.27 } : { s: 1, n: 1.1, l: 1.22, x: 1.36 };
export const sizeNow = () => { const v = store.get('size'); return F()[v] ? v : wide() ? 'n' : 's'; };
export function applySize(k = sizeNow()) { const z = F()[k]; document.documentElement.style.setProperty('--z', z); document.documentElement.dataset.size = k; M.z = 1 + (z - 1) * .5; redraw(); }
addEventListener('resize', () => applySize());
export function mySettings(me, offline, password, free) {
  const devs = h('div'), today = h('div'), box = h('.szs', { role: 'radiogroup', 'aria-label': 'Text size' }), draw = () => put(box, SIZES.map(([k, t], i) => h('button.sz' + (sizeNow() === k ? '.on' : ''), { type: 'button', role: 'radio', 'aria-checked': String(sizeNow() === k), onclick: async () => { store.set('size', k); applySize(); draw(); if (me && !offline) try { await api('PUT', 'prefs', { size: k }); me.prefs = { ...me.prefs, size: k }; } catch (e) { toast(e.message); } } }, h('b', { style: `font-size:${[15, 18, 22, 26][i]}px` }, 'Aa'), h('small', {}, t)))); draw();
  page('My settings', free ? `${me.username}. Free account` : me ? 'Only for you, on every phone and computer' : 'Kept on this device', today, free && !offline && devs, h('h3', {}, 'Text size'), box, h('h3', {}, 'Preview'), card(item('home', 'Autumn Villa', 'House', h('b', {}, 'Plot 12'))), me && !free && able() && okPlace(G.place) && [h('h3', {}, 'Location'), card(item('pin', running() ? 'Location is on' : 'Location is off now', running() ? 'Turn it off for a while to save battery' : 'Turn it on again', icon('next', 17), async () => { await closePage(); locPause(); }), compassAsk() && item('spin', 'Turn with the compass', compassAsk().on ? 'On until you close the app' : 'The map turns the way your phone points. The iPhone asks you each time.', compassAsk().on ? tag('On', 'ok') : icon('next', 17), async () => { const on = await compassAsk().ask(); toast(on ? 'The map turns with the compass' : 'The map still turns the way you move'); mySettings(me, offline, password); }))], me && !free && !offline && devs, me && !offline && [h('h3', {}, 'Account'), card(item('key', 'Change password', me.username, icon('next', 17), () => password()))]); if (me && !offline) { mine9(devs, put); api('GET', 'limits').then(L => { if (Object.keys(L).length) put(today, h('h3', {}, 'Used today'), bars(L), h('.note.good', {}, icon('clock', 21), h('span', {}, 'Starts again at midnight.'))); }).catch(() => {}); }
}

/* ---------- house photos ---------- */
export function photoBox(u, a, c, redo) {
  const edit = G.app.can('photos', u), add = (edit || G.app.can('addphotos', u)) && !G.app.offline(), house = !c || c.icon === 'home', P = a.photos ?? []; if (!P.length && !house && !add) return null;
  const S = [1, 2].map(n => { const wait = P.filter(p => p.slot === n && p.s === 'waiting').at(-1), live = P.find(p => p.slot === n && p.s === 'live'), p = wait && !edit ? wait : live ?? wait; return { n, p, wait, t: n === 1 ? 'Front' : 'Street' }; }); let at = 0;
  const tr = h('.trk', { tabIndex: 0, 'aria-label': 'Photos of this house' }, S.map(s => h('.sl', {}, s.p ? h('button', { type: 'button', 'aria-label': `${s.t}, show the whole photo`, onclick: () => sees(`${title(u)}, ${s.t}`, '/api/photos/' + s.p.id) }, h('img', { src: '/api/photos/' + s.p.id, alt: `${title(u)}, ${s.t}`, loading: 'lazy' })) : house ? h('img', { src: s.n === 1 ? '/house-front.svg' : '/house-street.svg', alt: 'General picture of a house' }) : h('.np', { style: `background:${c.color}` }, icon(c.icon, 46)))));
  const lb = h('span.lb1'), cn = h('span.cn'), dt = h('span.dts'), file = h('input', { type: 'file', accept: 'image/*', hidden: true }), del = h('button.cb.dl', { type: 'button', 'aria-label': 'Remove this photo', onclick: safe(async () => { const s = S[at]; if (!await ask('Remove this photo?', 'The general picture comes back until there is a new one.', 'Remove', 'Keep it', true)) return; await api('PUT', 'photos/' + s.p.id, { remove: true }); toast('Removed'); redo(); }) }, icon('trash', 17)), go = n => tr.scrollTo({ left: n * tr.clientWidth, behavior: 'smooth' });
  const show = () => { const s = S[at]; lb.textContent = !s.p ? `${s.t}, general picture` : s.p.s === 'waiting' ? `${s.t}, waiting for approval` : s.wait ? `${s.t}, a new one is waiting` : s.t; cn.textContent = `${at + 1} of 2`; put(dt, S.map((_, i) => h('i' + (i === at ? '.on' : '')))); del.hidden = !(edit && add && s.p?.s === 'live'); };
  tr.addEventListener('scroll', () => { const n = Math.round(tr.scrollLeft / (tr.clientWidth || 1)); if (n !== at) { at = Math.min(1, Math.max(0, n)); show(); } }, { passive: true }); tr.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(0); });
  file.addEventListener('change', safe(async () => { const f = file.files[0]; file.value = ''; if (!f) return; const n = S[at].n; toast('Sending the photo'); const d = await shrink(f), r = await api('POST', 'photos', { id: uuid(), address: a.id, slot: n, photo: d.slice(d.indexOf(',') + 1) }); toast(r.status === 'live' ? 'Photo saved' : 'Sent. It shows once someone approves it.'); redo(); }));
  show(); return h('.one', {}, tr, cn, lb, dt, add && h('button.cb', { type: 'button', 'aria-label': 'Add or replace this photo', onclick: () => file.click() }, icon('cam', 18)), add && del, h('button.nx1.a', { type: 'button', 'aria-label': 'First photo', onclick: () => go(0) }, icon('left', 18)), h('button.nx1.b', { type: 'button', 'aria-label': 'Second photo', onclick: () => go(1) }, icon('left', 18)), file);
}
export const photosPage = safe(async () => {
  const L = await api('GET', 'photos'), pic = (src, t, c = '') => h('.hp' + c, {}, h('img', { src, alt: t, onclick: () => sees(t, src) }), h('span', {}, t));
  page('Photos to approve', L.length ? `${L.length} waiting` : 'Nothing is waiting', L.map(p => { const u = find(p.a), side = p.slot === 1 ? 'Front' : 'Street', act = body => safe(async e => { e.currentTarget.disabled = true; await api('PUT', 'photos/' + p.id, body); toast(body.remove ? 'Refused' : 'Approved'); await photosPage(); G.app.photos?.(); }); return h('.card.pq', {}, h('.it', {}, h('i.gi', {}, icon('home', 19)), h('div', {}, h('b', { dir: 'auto' }, `${title(u ?? p)}, ${side}`), h('small', {}, `${p.by}, ${when(p.at)}`))), h('.hps', {}, pic(p.now ? '/api/photos/' + p.now : p.slot === 1 ? '/house-front.svg' : '/house-street.svg', p.now ? 'Now' : 'Now, general picture'), pic('/api/photos/' + p.id, 'New', '.nw2')), h('.two', {}, btn('Refuse', 'x', act({ remove: true }), '.soft.redt'), btn('Approve', 'check', act({})))); }));
});

/* ---------- settings: public map, sign-in page, Google ---------- */
const flip = (get, body, ok) => safe(async (on, el) => { el.disabled = true; try { await api('PUT', ...body(on)); ok?.(on); } catch (e) { el.checked = !on; throw e; } finally { el.disabled = false; } });
export const extraPage = safe(async back => {
  const o = await api('GET', 'options'); page('Extra details', { back, sub: 'Numbers of blocks and plots, dots and measures, as on your drawing' }, card(sw('Show the extra details', 'Off: nobody sees them, also not you', o.details, flip(0, on => ['options', { details: on }], async on => { await app.reload(); toast(on ? 'They are on the map now' : 'They are hidden'); }))),
    h('.note', {}, h('span', {}, 'Only people who have the right "Settings" ever get them. People without an account and all others never see them. The button for map layers hides them on your own device.')));
});
// Who can open the map: everyone, people who made a free account, or only people who were added.
export const publicPage = safe(async (back, changed) => {
  const [o, A] = await Promise.all([api('GET', 'options'), api('GET', 'access')]), again = () => publicPage(back, changed), go = async (b, say) => { try { Object.assign(A, await api('PUT', 'access', b)); toast(say); } finally { draw(); } };
  const WHO = [['all', 'Everyone', 'No account needed', 'The map is open to everyone'], ['free', 'Must register', 'Anyone can make a free account', 'People must register now'], ['own', 'Only people I add', 'Nobody can register', 'Only people you add can open the map']], top = h('div'), extra = h('div'), only = h('div'), may = G.app.can('people');
  const line = (ic, t, s, on) => on ? item(ic, t, s, icon('next', 17), on) : item(ic, t, s);
  const draw = () => {
    put(top, h('.card.dvl9', { role: 'radiogroup', 'aria-label': 'Who can open the map?' }, WHO.map(([k, t, s, say]) => h('label.it', {}, h('div', {}, h('b', {}, t), h('small', {}, s)), h('input.ck9.rd8', { type: 'radio', name: 'who9', value: k, checked: A.who === k, onchange: safe(async () => { await go({ who: k }, say); changed(k === 'all'); }) })))),
      h('h3', {}, 'Free accounts'), card(sw('I approve new accounts', A.approve ? 'On: they wait until you say yes, in People and rights' : 'Off: they can start at once', A.approve, safe(on => go({ approve: on }, 'Saved'))), line('user', 'Limits for free accounts', inWords(A.free.day), may && safe(async () => (await import('./groups.js')).freeLimits(again)))),
      h('h3', {}, 'When you choose Everyone'), card(sw('Offer a free account too', 'For more searches and directions', A.offer, safe(on => go({ offer: on }, 'Saved'))), line('eye', 'Limits for visitors', inWords(A.day), () => visitorLimits(A, again))),
      h('.note.good', {}, icon('lock', 21), h('span', {}, 'A free account sees the same as a visitor. Never owners, details or photos.')));
    extra.hidden = A.who === 'own'; only.hidden = A.who !== 'all';
  };
  put(only, card(sw('Search only after sign-in', 'Tapping the search opens the sign-in page', o.search, flip(0, on => ['options', { search: on }], () => toast('Saved')))), h('.gap'));
  put(extra, h('h3', {}, 'What they see'), card(item('note', 'First visit', 'The message with Accept, the terms, and rides of visitors', icon('next', 18), () => visitPage(again))), h('.gap'), card(sw('Location is needed to use the map', okPlace(G.place) ? 'People you added can still work without it' : 'Starts after you set the map location', o.loc, flip(0, on => ['options', { loc: on }], () => toast('Saved')))), h('.gap'), only,
    card(sw('Show the house marks', 'Lived in, under construction, empty plot and green zone', o.marks, flip(0, on => ['options', { marks: on }], () => toast('Saved')))), call('publicItems', o));
  draw(); page('Public map', { back, sub: 'Who can open the map?' }, top, extra, h('.gap'), card(sw('Counting visits', 'Numbers for Statistics. Visitors read about it in the terms. Off: nothing is counted.', o.count, flip(0, on => ['counting', { on }], () => toast('Saved')))));
});
function visitorLimits(A, back) {
  const v = { ...A.day }, f = form('Save', async () => { await api('PUT', 'access', { day: Object.fromEntries(KINDS.map(x => [x.k, v[x.k] ?? null])) }); clean(); toast('Saved'); back(); }, h('h3', {}, 'Each visitor, every day'), dayBox(v, () => f.dispatchEvent(new Event('input')), false, { search: 5, way: 3, open: 20 }), h('.note.good', {}, icon('clock', 21), h('span', {}, 'Counting starts again at midnight.')), h('p.sub', {}, 'Counts for people without an account, by browser. Someone who clears the browser starts again.'));
  page('Limits for visitors', { back, sub: 'Only when you choose Everyone' }, f);
}
// What people read the first time, the terms, and if their rides are used.
const visitPage = safe(async back => {
  const v = await api('GET', 'firstvisit'); let rides = v.rides, again = false; const area = (t, n, val, rows, max) => h('label', {}, t, h('textarea.in', { name: n, rows, maxLength: max, dir: 'auto' }, val)), dirty = () => f.dispatchEvent(new Event('input'));
  const f = form('Save', async d => { await api('PUT', 'firstvisit', { title: d.get('title'), about: d.get('about'), terms: d.get('terms'), rides, again }); clean(); toast('Saved'); back(); },
    card(sw('Use rides of visitors', 'Without a name, phone or time. They help to correct the roads, but never change the map alone.', rides, on => { const t = f.elements.about; if (t.value === (on ? v.first.off : v.first.about)) t.value = on ? v.first.about : v.first.off; rides = on; dirty(); })), h('.gap'),
    input('Title', 'title', v.title, { maxLength: 60, dir: 'auto' }), area('Message', 'about', v.about, 5, 600), h('p.sub', {}, 'Under it is one button, Accept, and a link to the terms.'), area('Terms of use', 'terms', v.terms, 14, 6000), h('p.sub', {}, 'An empty line starts a new part. The first line of a part is its title.'),
    h('button.link', { type: 'button', onclick: () => { f.elements.title.value = v.first.title; f.elements.about.value = rides ? v.first.about : v.first.off; f.elements.terms.value = v.first.terms; dirty(); } }, 'Use the first texts again'),
    card(sw('Show it to everyone again', 'Also to people who tapped Accept before. Use it after a large change.', false, on => { again = on; dirty(); })), h('.gap'));
  page('First visit', { back, sub: 'What people see when they open the map the first time' }, f);
});
export const movePage = back => page('Move to another server', { back, sub: 'Takes everything along' },
  h('.note', {}, h('span', {}, 'The new server needs Debian 13, for example a container on Proxmox. You get one command to paste there. It installs the map and copies the addresses, readings, photos, accounts and settings.')),
  h('.note', {}, h('span', {}, 'This computer keeps running the map until you switch.')),
  form('Make the command', async f => { const r = await api('POST', 'move', { password: f.get('password') }), c = `wget -qO- ${r.url} | bash`; clean(); page('Paste this command', { back, sub: 'In the Console of the new server, signed in as root' }, h('.cmd', { dir: 'ltr', tabIndex: 0 }, c), btn('Copy the command', 'file', async () => { try { await navigator.clipboard.writeText(c); toast('Copied'); } catch { const s = getSelection(); s.selectAllChildren(document.querySelector('.cmd')); toast('Press Copy on your keyboard or phone'); } }), h('.note.warn', {}, icon('warn', 21), h('span', {}, 'Do not show this command to anyone. It gives a full copy of the map with all accounts. It stops working after 24 hours.')), r.open && h('.note.warn', {}, icon('warn', 21), h('span', {}, 'It uses your own network without encryption. Only use it at home or in the office.'))); }, input('Your password', 'password', '', { type: 'password', autocomplete: 'current-password', required: true })));
// Which buttons the public gets. People who sign in always have all of them.
export const buttonsPage = safe(async back => {
  const o = await api('GET', 'options'), v = { ...o.buttons }, near = h('div'), one = (k, t, s) => sw(t, s, v[k] !== false, flip(0, on => ['options', { buttons: { ...v, [k]: on } }], on => { v[k] = on; near.hidden = v.me === false; toast('Saved'); }));
  put(near, card(one('dir', 'Direction', 'Shows which way the phone points'), one('follow', 'Turn with the phone', 'Tap the pin button a second time'))); near.hidden = v.me === false;
  page('Buttons on the map', { back, sub: 'For people who are not signed in' }, card(one('me', 'My location', 'The blue dot and the pin button')), h('.gap'), near, h('.gap'), card(one('way', 'Show direction', 'The way to a house, in the small window'), one('turn', 'Turn the map', 'With two fingers, and a compass button'), one('layers', 'Layers', 'Lines you made public'), one('home', 'Whole island', 'Zooms out to the full map')), h('.note', {}, h('span', {}, 'People who sign in always have all buttons. A change shows when someone opens the map again.')));
});
// What a chat shows when someone shares the address of the app. The picture is cut here to the shape that chat apps want, 1200 by 630.
const linkCut = async p => {
  const url = URL.createObjectURL(p); try {
    const i = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('This picture could not be opened.')); i.src = url; }), W = 1200, H = 630, w = i.naturalWidth || W, hh = i.naturalHeight || H, k = Math.max(W / w, H / hh), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high'; x.drawImage(i, (W - w * k) / 2, (H - hh * k) / 2, w * k, hh * k);
    // WhatsApp leaves out big pictures, so it stays under 280 KB.
    let d, q = .88; do { d = c.toDataURL('image/jpeg', q); q -= .1; } while (d.length > 373e3 && q > .3); return d;
  } finally { URL.revokeObjectURL(url); }
};
export const linkPage = safe(async back => {
  const v = await api('GET', 'link'), src = p => p ? '/link.jpg?v=' + p : '/og.jpg'; let pic; const img = h('img', { src: src(v.pic), alt: 'Picture of the link' }), t = h('b', { dir: 'auto' }, v.title), n = h('span', { dir: 'auto' }, v.text), file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true }), touched = () => f.dispatchEvent(new Event('input')), rm = h('button.link.red', { type: 'button', hidden: !v.pic, onclick: () => { pic = null; img.src = src(null); rm.hidden = true; touched(); } }, 'Use the first one again');
  file.addEventListener('change', safe(async () => { const p = file.files[0]; file.value = ''; if (!p) return; pic = await linkCut(p); img.src = pic; rm.hidden = false; touched(); }));
  const f = form('Save', async f => { await api('PUT', 'link', { title: f.get('title'), text: f.get('text'), ...(pic !== undefined && { pic: pic && pic.slice(pic.indexOf(',') + 1) }) }); clean(); toast('Saved'); back(); }, input('Title', 'title', v.title, { maxLength: 70, dir: 'auto', oninput: e => t.textContent = e.target.value.trim() || v.first.title }), h('label', {}, 'Text', h('textarea.in', { name: 'text', rows: 3, maxLength: 200, dir: 'auto', oninput: e => n.textContent = e.target.value.trim() || v.first.text }, v.text)),
    h('p.sub', {}, 'Any photo is fine, the app cuts it to the right shape. A link to one house or shop keeps its own picture and name.'), h('p.sub', {}, 'Everyone who gets the link can see these. WhatsApp and Facebook can remember an old picture for some days.'));
  page('Link picture and text', { back, sub: 'When someone shares the app' }, h('small.gh', {}, 'How it looks in a chat'), h('.lkp9', {}, h('div', {}, img, h('div', {}, t, n, h('small', { dir: 'ltr' }, v.host || location.host)))), h('.two', {}, btn('Choose a picture', 'image', () => file.click(), '.soft'), rm), file, f);
});
// Whether Google and other search engines may show the map (seo.js).
export const seoPage = safe(async back => {
  const v = await api('GET', 'seo'), ready = v.host && v.public;
  page('Google Search', { back, sub: 'Found by people who search for Laamu' }, card(sw('Show on Google', 'And on other search engines. Off: they are asked to leave the map out.', v.on, safe(async on => { await api('PUT', 'seo', { on }); toast('Saved'); }))),
    !ready && h('.note.warn', {}, icon('warn', 21), h('span', {}, v.host ? 'This works only while the map is open to everyone: Settings, Public map.' : 'This works only with your own web address: Settings, Internet access.')),
    h('.note.good', {}, icon('lock', 21), h('span', {}, 'Google gets the map page, a page about Laamu Atoll and a page for each open island, with public places and public businesses. Never homes.')),
    card(item('globe', 'See the page', 'Laamu Atoll and its islands', icon('next', 17), () => open('/laamu-atoll', '_blank', 'noopener'))),
    h('h3', {}, 'Google Search Console'), h('p.sub', {}, 'Google gives you one line to prove that the site is yours. Paste it here.'),
    form('Save', async f => { await api('PUT', 'seo', { code: f.get('code') }); clean(); toast('Saved'); seoPage(back); }, input('Line or code from Google', 'code', v.code, { maxLength: 400, spellcheck: false, autocapitalize: 'none' })));
});
export const signinPage = safe(async back => {
  const { signin: v } = await api('GET', 'state'); let logo; const pic = h('img', { src: v.logo ? '/api/logo?v=' + v.logo : '/icon.svg', alt: 'Logo' }), t = h('h1', { dir: 'auto' }, v.title), n = h('p', { dir: 'auto' }, v.note), file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml', hidden: true }), rm = h('button.link.red', { type: 'button', hidden: !v.logo, onclick: () => { logo = null; pic.src = '/icon.svg'; rm.hidden = true; f.dispatchEvent(new Event('input')); } }, 'Use the app icon again');
  file.addEventListener('change', safe(async () => { const p = file.files[0]; file.value = ''; if (!p) return; const url = URL.createObjectURL(p); try { const i = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('This picture could not be opened.')); i.src = url; }), w = i.naturalWidth || 256, hh = i.naturalHeight || 256, k = Math.min(1, 320 / Math.max(w, hh)) * (i.naturalWidth && !/svg/.test(p.type) ? 1 : 320 / Math.max(w, hh) / Math.min(1, 320 / Math.max(w, hh))), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(hh * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); logo = c.toDataURL('image/png'); pic.src = logo; rm.hidden = false; f.dispatchEvent(new Event('input')); } finally { URL.revokeObjectURL(url); } }));
  const f = form('Save', async f => { await api('PUT', 'signin', { title: f.get('title'), note: f.get('note'), ...(logo !== undefined && { logo: logo && logo.slice(logo.indexOf(',') + 1) }) }); clean(); toast('Saved'); back(); }, input('Title', 'title', v.title, { maxLength: 60, dir: 'auto', oninput: e => t.textContent = e.target.value || 'LaamuMaps' }), h('label', {}, 'Note', h('textarea.in', { name: 'note', rows: 3, maxLength: 200, dir: 'auto', oninput: e => n.textContent = e.target.value }, v.note)), h('p.sub', {}, 'Everyone can read these, also without an account.'));
  page('Sign-in page', { back, sub: 'Logo, title and note' }, h('.prev', {}, h('.tp', {}, pic, t, n)), h('.two', {}, btn('Choose a logo', 'image', () => file.click(), '.soft'), rm), file, f);
});
export const googlePage = safe(async (back, reload) => {
  const o = await api('GET', 'options'), out = h('b', {}, o.strength + '%'), again = () => googlePage(back, reload);
  page('Google Maps', { back, sub: 'Satellite picture behind your drawing' }, form(o.google.set ? 'Save the key' : 'Save', async f => { await api('PUT', 'options', { google: f.get('key') }); clean(); await reload(); toast('Saved'); again(); }, input('Google Maps key', 'key', o.google.key ?? '', { maxLength: 100, spellcheck: false, autocapitalize: 'none' })),
    h('.note', {}, h('span', {}, `In Google Cloud, turn on "Maps JavaScript API", make a key, and allow it only for ${location.host}. Google asks for a payment card and can charge for heavy use.`)),
    o.google.set && [card(item('globe', G.place ? 'Matched with your drawing' : 'Match with your drawing', G.place ? 'Open to change the position' : 'Do this once', icon('next', 17), G.app.can('position', 'all') ? () => matchPage() : null)), h('h3', {}, 'Google strength'), card(h('label.rg', {}, h('.rw', {}, h('span', {}, 'How strong Google looks in "Both"'), out), h('input', { type: 'range', min: 5, max: 100, step: 5, value: o.strength, oninput: e => out.textContent = e.target.value + '%', onchange: safe(async e => { await api('PUT', 'options', { strength: +e.target.value }); await reload(); toast('Saved for everyone'); }) })))]);
});
