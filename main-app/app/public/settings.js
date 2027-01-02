// Settings: one list, in groups. Everyone sees only what their rights allow. Modules add their own lines.
import { $, h, put, icon, toast, api, safe, form, input, select, card, row, item, tag, sw, btn, when, num, page, clean, ask } from './ui.js';
import { G } from './layers.js';
import { app, mods, of } from './mods.js';
import { colorsPage, markPage } from './colors.js';
import { iconsPage } from './levels.js';
import { namesPage, groupOf } from './menu.js';
import { people } from './groups.js';
import { fieldsPage, catsPage, historyPage } from './people.js';
import { importPage, mapPage } from './mapfile.js';
import { pointsPage } from './place.js';
import { fixSettings } from './pop.js';
import { publicPage, buttonsPage, signinPage, linkPage, seoPage, googlePage, extraPage, movePage, mySettings } from './pages.js';
import { okPlace } from './geo.js';
import { islandsPage } from './islands.js';
import { robotPage } from './robot.js';
const can = (r, i) => app.can(r, i);

export const settings = safe(async () => {
  const s = can('settings') ? await api('GET', 'settings') : null, back = settings, reload = () => app.reload(), go = f => safe(() => f());
  const line = ([ic, t, sub, f, ok = true, end]) => ok && item(ic, t, sub, end ?? icon('next', 17), go(f)), group = (t, ...L) => { const K = L.map(line).filter(Boolean); return K.length > 0 && [h('small.gh', {}, t), card(K)]; };
  const net = s && { off: 'Off', connecting: 'Connecting', on: 'Connected', error: 'Problem' }[s.net.mode === 'proxy' ? 'on' : s.net.state ?? 'off'];
  // A module's lines stand in its own group. A line that belongs to a group of the app says so: at: 'people', 'look', 'public', 'map' or 'houses' (module kit 1.8.0).
  const AT = ['people', 'look', 'public', 'map', 'houses'], one9 = x => [x.icon, x.name, x.text, () => x.open(back), x.can?.() ?? true], own9 = m => of(m, 'settings').filter(x => !AT.includes(x.at)).map(one9), theirs = at => mods.flatMap(m => of(m, 'settings').filter(x => x.at === at).map(one9));
  page('Settings', s ? `LaamuMaps ${s.version}` : null,
    group('People', ['people', 'People and rights', 'Who may do what', people, can('people')], ['clock', 'History', 'Who changed what, and when', () => historyPage(back), can('history')], ...theirs('people')),
    group('Look', ['text', 'Text size', 'Only for you', () => mySettings(app.me(), app.offline())], ['menu', 'Menu names', 'Names and descriptions in the menu', () => namesPage(back, app.ownMenu()), !!s], ['user', 'Sign-in page', 'Logo, title and note', () => signinPage(back), !!s], ...theirs('look')),
    group('What everyone sees', ['eye', 'Public map', s?.public ? 'Everyone can open the map' : s?.register ? 'People must register' : 'Only people you added', () => publicPage(back, app.setPublic), !!s], ['spin', 'Buttons on the map', 'For people who are not signed in', () => buttonsPage(back), !!s], ['image', 'Link picture and text', 'When someone shares the app', () => linkPage(back), !!s], ['search', 'Google Search', 'Let people find the map on Google', () => seoPage(back), !!s], ['note', 'Address corrections', 'Let people tell you what is wrong', () => fixSettings(back, v => app.setFix(v.on)), !!s], ...theirs('public')),
    group('Map', ['pin', 'Islands', app.islands().map(i => i.name).join(', '), () => islandsPage(back), can('map') || !!s], ['map', 'Map file', `The drawing of ${app.islandName(1)}, new or download`, () => mapPage(back), can('map', 1)], ['target', 'Map location', okPlace(G.place) ? 'Set' : 'Not set yet', () => pointsPage(back), can('position', 'all') || can('map', 'all')], ['colors', 'Map colours', 'Sea, beach, plots and house marks', () => colorsPage(back), !!s], ['image', 'Watermark', 'Text or logo, and how strong', () => markPage(back), !!s], ['shop', 'Icons on the map', 'Which ones come first, and when', () => iconsPage(back), !!s], ['note', 'Extra details', s?.details ? 'On the map, only for this right' : 'Numbers and measures of the drawing. Off.', () => extraPage(back), !!s && s.details !== undefined], ['globe', 'Google Maps', G.google ? G.place ? 'On, and matched with your drawing' : 'Key saved. Match your drawing next.' : 'Off. Needs a key.', () => googlePage(back, reload), !!s], ...theirs('map')),
    group('Houses', ['colors', 'Categories', 'Names, colours and icons', () => catsPage(back), can('fields')], ['list', 'Address details', 'Boxes shown for every house', () => fieldsPage(back), can('fields')], ['file', 'Import houses', 'Many at once, from Excel', () => importPage(back), can('import')], ...theirs('houses')),
    mods.map(m => group(m.name && groupOf(m).name, ...own9(m))),
    group('App', ['puzzle', 'Modules', s?.modules.map(m => m.name + (m.problem ? ' (problem)' : m.on ? '' : ' (off)')).join(', '), modulesPage, !!s], ['up', 'Updates', s?.failed ? `Version ${s.failed} did not start` : 'From GitHub, or with a file', updatesPage, !!s]),
    group('Server', ['globe', 'Internet access', net, internetPage, !!s], ['lock', 'Robot check', s?.robot, () => robotPage(back), !!s], ['set', 'Port and Wi-Fi', `Port ${s?.port}`, portPage, !!s], ['send', 'Move to another server', 'Takes everything along', () => movePage(back), !!s]),
    s && [h('small.gh', {}, 'Database'), card(row('PostgreSQL', `Connected, version ${s.database}`), s.counts.map(([t, n]) => row(t, num(n))))]);
});

/* ---------- modules ---------- */
const modulesPage = safe(async () => {
  const s = await api('GET', 'settings');
  page('Modules', { back: settings, sub: 'Switch one off and it leaves the menu. Its data stays.' },
    card(s.modules.map(m => m.problem ? item('warn', `${m.name} ${m.version}`, m.problem, tag('Not running', 'wn'), null, 'warn9') : sw(m.name, `${m.about ?? ''}${m.about ? '. ' : ''}Version ${m.version}`, m.on, safe(async (on, c) => { c.disabled = true; try { if (!on && !await ask(`Switch off ${m.name}?`, 'Nobody can open it until you switch it on again. Nothing is deleted.', 'Switch off')) { c.checked = true; return; } await api('PUT', 'modules/' + m.id, { on }); toast(on ? `${m.name} is on` : `${m.name} is off`); await app.boot(); await modulesPage(); } catch (e) { c.checked = !on; throw e; } finally { c.disabled = false; } })))),
    h('small.gh', {}, 'Always on'), card(item('map', 'Map', 'Search, names, photos and directions'), item('people', 'People and rights', 'Who may do what'), item('pin', 'Islands', app.islands().map(i => i.name).join(', '))), h('p.sub', {}, `LaamuMaps ${s.version}`));
});

/* ---------- updates ---------- */
const pass = () => input('Your password', 'password', '', { type: 'password', autocomplete: 'current-password', required: true }), safeNote = () => h('.note', {}, h('span', {}, 'A copy of the database is saved first. If the new version does not start, the old one comes back. Nothing is deleted.'));
export const updatesPage = safe(async () => {
  const [s, u] = await Promise.all([api('GET', 'settings'), api('GET', 'updates')]), again = () => updatesPage(), set = u.repo && u.hasKey;
  page('Updates', { back: settings, sub: 'The main app and each module get their own updates' }, card(row('LaamuMaps', s.version), s.modules.map(m => row(m.name, m.version))),
    s.failed && h('.note.bad', {}, icon('warn', 21), h('span', {}, `Version ${s.failed} did not start, so the app went back to ${s.version}. Nothing was lost.`)), u.failed.map(f => h('.note.bad', {}, icon('warn', 21), h('span', {}, `${s.modules.find(m => m.id === f.id)?.name ?? f.id} ${f.version} did not start, so the version before it is back. Nothing was lost.`))),
    h('small.gh', {}, 'From GitHub'), set && u.error && h('.note.warn', {}, icon('warn', 21), h('span', {}, u.error)),
    set && (u.list.length ? card(u.list.map(x => item('up', `${x.name} ${x.version}`, x.later ?? (x.now ? `You have ${x.now}` : 'New module'), x.later ? null : tag('Look', 'ok'), x.later ? null : () => one(x)))) : h('.note.good', {}, icon('check', 21), h('span', {}, 'Everything is up to date'))),
    set && btn('Look for updates now', 'turnr', safe(async e => { const b = e.currentTarget; b.disabled = true; try { const r = await api('POST', 'updates/check'); toast(r.error ? 'GitHub did not answer well' : r.list.length ? 'There is something new' : 'Nothing new'); } finally { b.disabled = false; } await again(); }), '.soft'), set && u.at && h('p.sub', {}, `Last look ${when(u.at)}. The app looks once a day, and never installs by itself.`),
    card(item('key', set ? 'Updates repository' : 'Connect to GitHub', set ? u.repo : 'Get updates without uploading files', icon('next', 17), () => gitPage(u))),
    s.canUpdate && [h('small.gh', {}, 'With a file'), form('Update', async f => { const file = f.get('zip'); if (!file?.size) throw Error('Choose the update ZIP first.'); toast('Uploading'); const r = await api('POST', 'update', file, { raw: true, headers: { 'X-Password': encodeURIComponent(f.get('password')) } }); clean(); await updating(r); }, h('label', {}, 'Update file (.zip)', h('input.in', { type: 'file', name: 'zip', accept: '.zip' })), pass(), safeNote())]);
});
const one = x => page(`${x.name} ${x.version}`, { back: updatesPage, sub: x.now ? `You have ${x.now}` : 'New module' }, x.notes.length > 0 && card(x.notes.map(n => h('.rw.nt1', {}, h('span', {}, n)))), form('Install now', async f => { const r = await api('POST', 'updates/install', { what: x.what, password: f.get('password') }); clean(); await updating(r); }, pass(), safeNote()));
const gitPage = u => page('Updates from GitHub', { back: updatesPage, sub: 'A private place where new versions are put' }, form(u.hasKey ? 'Save' : 'Connect', async f => { await api('PUT', 'updates', { repo: f.get('repo').trim(), key: f.get('key').trim() }); clean(); toast('Connected'); await updatesPage(); }, input('Updates repository', 'repo', u.repo, { required: true, placeholder: 'name/LaamuMaps-Updates', autocapitalize: 'none', spellcheck: false }), input(u.hasKey ? 'Key from GitHub (leave empty to keep the saved one)' : 'Key from GitHub', 'key', '', { type: 'password', required: !u.hasKey, autocomplete: 'off' }), h('.note', {}, h('span', {}, 'Make a fine-grained key on GitHub that can only read this one repository. It stays on your server and is never shown again.'))),
  u.hasKey && btn('Disconnect', null, safe(async () => { if (!await ask('Disconnect from GitHub?', 'The key is removed. You can still update with a file.', 'Disconnect', 'Cancel', true)) return; await api('PUT', 'updates', { remove: true }); await updatesPage(); }), '.soft.redt'));
// Waits until the server is back with the new version, or with the old one.
async function updating(r) {
  const what = r.module ? `${r.name} ${r.version}` : `LaamuMaps ${r.version}`, wait = (t, s, b) => put($('cover'), h('.cv', {}, h('.in3', { role: 'dialog', 'aria-label': t }, h('.tp', {}, h('img', { src: '/icon.svg', alt: '' }), h('h1', {}, t), h('p', {}, s)), b && h('.cc', {}, b)))), go = btn('Continue', null, () => location.reload());
  wait('Updating', `Installing ${what}. Keep this page open, it can take a few minutes.`);
  for (let i = 0; i < 200; i++) {
    await new Promise(r => setTimeout(r, 2000));
    try { const s = await api('GET', 'settings', null, { silent: true }), v = r.module ? s.modules.find(m => m.id === r.module)?.version : s.version; if (v === r.version) return wait('Updated', `${what} is installed.`, go); if (i > 2) return wait('Not updated', `${what} did not start, so the version before it is back. Nothing was lost.`, go); } catch {}
  }
  wait('Still working', 'This is taking long. Look at the console of the server.', go);
}

/* ---------- internet, port ---------- */
const farOf = s => s.net.host && s.net.host === s.here;
const internetPage = safe(async () => {
  const s = await api('GET', 'settings'), n = s.net, far = farOf(s), say = { off: 'Off', connecting: 'Connecting', on: 'Connected', error: 'Problem' }[n.mode === 'proxy' ? 'on' : n.state ?? 'off']; let twice = false;
  const mode = select('How to open the app from anywhere', 'mode', [['off', 'Off'], ['quick', 'Quick test address (changes at every start)'], ['token', 'My own web address, through Cloudflare'], ['proxy', 'My own HTTPS server or proxy']], n.mode), own = h('div');
  const fill = () => { const m = mode.querySelector('select').value; put(own, m === 'quick' && h('.note', {}, h('span', {}, 'Gives a secure https address made by Cloudflare, with no account. It is for testing. Everything passes through Cloudflare.')), (m === 'token' || m === 'proxy') && input('Your web address, such as map.example.com', 'host', n.host, { required: true, inputMode: 'url', autocapitalize: 'none' }), m === 'token' && [input(n.hasToken ? 'Tunnel token (leave empty to keep the saved one)' : 'Tunnel token from Cloudflare', 'token', '', { type: 'password', required: !n.hasToken }), h('.note', {}, h('span', {}, `In Cloudflare, create a tunnel, copy its token here, and send your web address to http://localhost:${s.port}. Everything passes through Cloudflare.`))], m === 'proxy' && h('.note', {}, h('span', {}, `Your proxy must use https, pass on the web address (Host), and send X-Forwarded-Proto: https to port ${s.port}.`))); }; mode.querySelector('select').addEventListener('change', fill); fill(); 
  page('Internet access', { back: settings, sub: 'Open the map from anywhere' }, form('Save internet access', async f => { const m = f.get('mode'); if (far && !twice) { twice = true; throw Error('You are using this internet address right now. Changing it can lock you out until someone opens the app on the server computer. Press Save again to continue.'); } await api('PUT', 'internet', { mode: m, host: f.get('host'), token: f.get('token') }); clean(); toast('Saved'); if (m === 'off' || m === 'proxy') return internetPage(); const el = $('page').firstChild; for (let i = 0; i < 25; i++) { await new Promise(r => setTimeout(r, 1500)); const t = await api('GET', 'internet').catch(() => null); if (t?.state === 'on' || t?.state === 'error' && i > 3) break; } if (el.isConnected) await internetPage(); }, card(row('Now', say), n.host && n.mode !== 'off' && h('.rw', {}, h('span', {}, 'Address'), h('a', { href: 'https://' + n.host }, n.host))), n.error && h('.note.bad', {}, h('span', {}, n.error)), mode, own));
});
const portPage = safe(async () => {
  const s = await api('GET', 'settings'), far = farOf(s); let portSure = false;
  page('Port and Wi-Fi', { back: settings, sub: 'On the server computer' }, form('Save and restart', async f => { const port = Number(f.get('port')), r = await api('PUT', 'settings', { port, lan: !!f.get('lan'), sure: portSure }).catch(e => { if (/Cloudflare tunnel points/.test(e.message)) { portSure = true; throw Error(e.message + ' Press Save again to continue.'); } throw e; }); clean(); toast('Restarting'); await new Promise(x => setTimeout(x, 2500)); if (far) return location.reload(); const u = new URL(location.href); u.hash = ''; u.port = r.port; if (u.port === location.port) location.reload(); else location.href = u.href; }, input('Port', 'port', s.port, { inputMode: 'numeric', required: true }), card(sw('Same Wi-Fi', 'Phones and computers nearby can open the app. This address is not encrypted.', s.lan, null, { name: 'lan' }), row('Server computer', `localhost:${s.port}`), s.lan && s.addresses.map(a => row('Same Wi-Fi', `${a}:${s.port}`)))));
});
