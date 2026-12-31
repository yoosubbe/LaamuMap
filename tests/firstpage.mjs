// The first page for groups and people, on a new map after setup_fresh.py. Everything filled in is invented.
// NODE_PATH or an installed Playwright is needed: node tests/firstpage.mjs    PICS=<folder> also saves pictures.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const U = (process.env.FM_URL ?? 'http://localhost:8080') + '/', B = U + 'api/', H = { 'X-App': '1' }, PICS = process.env.PICS, T = String(Date.now()).slice(-5); let bad = 0, n = 0;
const ok = (t, c, x = '') => { n++; if (!c) bad++; console.log(c ? 'ok ' : 'BAD', t, c ? '' : JSON.stringify(x)?.slice(0, 400)); };
const b = await chromium.launch({ args: ['--no-proxy-server'] }), errs = [];
const ctx = async (w = 390, h = 844) => { const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900 }); c.setDefaultTimeout(8000); await c.addInitScript(() => { localStorage.setItem('loc', 'no'); localStorage.setItem('locAsked', '1'); }); return c; };
const call = async (c, m, p, data, fail) => { const r = await c.request[m](B + p, { data, headers: H }), t = await r.text(); if (!r.ok() && !fail) throw Error(`${m} ${p} ${r.status()} ${t.slice(0, 200)}`); return fail ? r.status() : t ? JSON.parse(t) : null; };
const login = (c, u, p = 'own-pass-99') => call(c, 'post', 'login', { username: u, password: p });
const A = await ctx(); await login(A, 'admin01', 'admin-pass-1');
const users = () => call(A, 'get', 'users'), groups = () => call(A, 'get', 'groups'), usr = async u => (await users()).find(x => x.username === u + T), grp = async g => (await groups()).find(x => x.name === g + T);
const add = async (u, o) => { await call(A, 'post', 'users', { username: u + T, password: 'first-pass-1', rights: [], ...o }); const c = await ctx(); await login(c, u + T, 'first-pass-1'); await call(c, 'post', 'password', { old: 'first-pass-1', password: 'own-pass-99' }); await c.close(); return (await usr(u)).id; };
const body = g => ({ name: g.name, isles: g.isles, rights: g.rights, people: g.people });

/* ---------- the server ---------- */
const r1 = await add('rita'), m1 = await add('mona'), o1 = await add('olga', { rights: ['house', 'edit'], first: 'edit' });
await call(A, 'post', 'groups', { name: 'Readers ' + T, isles: [1], rights: ['read', 'meter-reading.mylist', 'house'], people: [r1], first: 'meter-reading/read' });
await call(A, 'post', 'groups', { name: 'Office ' + T, isles: [1], rights: ['meters', 'meter-reading.dash', 'meter-reading.list', 'house'], people: [m1], first: 'meter-reading/dash' });
const R = () => grp('Readers '), O = () => grp('Office ');
const first = async u => { const c = await ctx(); await login(c, u + T); const s = await call(c, 'get', 'state'); await c.close(); return s.user.first; };
ok('the groups keep their page', (await R()).first === 'meter-reading/read' && (await O()).first === 'meter-reading/dash');
ok('the person gets it', await first('rita') === 'meter-reading/read' && await first('olga') === 'edit', [await first('rita'), await first('olga')]);
for (const f of ['meter-reading/nothing', 'collect', 'place', 'last', 'share', '<b>', 5]) ok(`a group refuses ${f}`, await call(A, 'put', 'groups/' + (await R()).id, { ...body(await R()), first: f }, true) === 400);
await call(A, 'put', 'groups/' + (await R()).id, body(await R())); ok('an old screen that does not send it changes nothing', (await R()).first === 'meter-reading/read');
await call(A, 'put', 'users/' + r1, { first: 'last' }); ok('the own choice wins: the page used last', await first('rita') === undefined && (await usr('rita')).first === 'last');
await call(A, 'put', 'users/' + r1, { first: null }); ok('and back to the group', await first('rita') === 'meter-reading/read');
await call(A, 'put', 'groups/' + (await O()).id, { ...body(await O()), people: [m1, r1] }); ok('two groups: the first in the list', await first('rita') === 'meter-reading/read');
await call(A, 'put', 'groups/' + (await R()).id, { ...body(await R()), first: null }); ok('the first one has none: the next one counts', await first('rita') === 'meter-reading/dash');
await call(A, 'put', 'groups/' + (await R()).id, { ...body(await R()), first: 'meter-reading/read' }); await call(A, 'put', 'groups/' + (await O()).id, { ...body(await O()), people: [m1] });
const h9 = JSON.stringify(await call(A, 'get', 'history')); ok('it is in History', h9.includes('"firstPage":"Reading"') && h9.includes('the page used last'), h9.slice(0, 300));
{ const c = await ctx(); await login(c, 'rita' + T); ok('without the right nobody changes it', await call(c, 'put', 'users/' + r1, { first: 'view' }, true) === 403); await c.close(); }

/* ---------- opening the app ---------- */
const quiet = g => g.evaluate(() => { document.querySelector('#ovl')?.remove(); [...document.querySelectorAll('button')].filter(e => ['Not now', 'Accept'].includes(e.textContent.trim())).forEach(e => e.click()); });
const go = async (g, path = '') => { await g.goto(U + path); await g.waitForFunction(() => !!document.querySelector('#top *') || !!document.querySelector('#side *')); await g.waitForTimeout(1800); await quiet(g); };
const at = g => g.evaluate(() => ({ mode: localStorage.getItem('mode'), page: document.body.classList.contains('paged') ? document.querySelector('#page h1')?.textContent : null }));
// The time that the app was left, some minutes ago. The picture of the app has no script that writes it again.
const later = async (g, min) => { await g.goto(U + 'icon.svg'); await g.evaluate(m => { const L = JSON.parse(localStorage.getItem('left')); L[1] -= m * 6e4; localStorage.setItem('left', JSON.stringify(L)); }, min); };
const start = async (u, w, h) => { const c = await ctx(w, h); await login(c, u + T); const g = await c.newPage(); g.on('pageerror', e => errs.push(u + ': ' + e.message)); await go(g); return [c, g]; };
const pic = (g, f) => PICS && g.screenshot({ path: `${PICS}/${f}.png` });
const is = async (t, g, mode, page) => { const x = await at(g); ok(t, x.mode === mode && x.page === page, x); };

async function reader() {
  const [c, g] = await start('rita'); await is('phone: a reader starts in Reading', g, 'read', null); await pic(g, 'reader');
  await g.evaluate(() => document.querySelector('#mbar button, #rbar button, #strip button')); await g.evaluate(async () => { const v = /\/v\/(\w+)\//.exec([...document.querySelectorAll('script[src]')].map(s => s.src).join())[1]; await (await import(`/v/${v}/mods.js`)).app.mode('view'); }); await is('goes to View', g, 'view', null);
  await go(g); await is('the phone loads the app again: stays in View', g, 'view', null);
  await later(g, 29); await go(g); await is('29 minutes later: still View', g, 'view', null);
  await later(g, 31); await go(g); await is('31 minutes later: Reading', g, 'read', null);
  await g.evaluate(async () => { const v = /\/v\/(\w+)\//.exec([...document.querySelectorAll('script[src]')].map(s => s.src).join())[1]; await (await import(`/v/${v}/mods.js`)).app.mode('view'); });
  const M = await call(c, 'get', 'map'), s = M.shapes.find(s => s.en && !s.g); await later(g, 60); await go(g, 'h/' + s.id); const x = await at(g); ok('a link to a house opens the house', x.mode === 'view' && x.page === null && (await g.evaluate(() => document.body.innerText)).includes(s.en), x);
  // The app stays open in the pocket: the phone does not load it again.
  const sleep = async min => { await g.evaluate(m => { const set = v => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }; set(true); const L = JSON.parse(localStorage.getItem('left')); L[1] -= m * 6e4; localStorage.setItem('left', JSON.stringify(L)); set(false); }, min); await g.waitForTimeout(900); };
  await go(g); await sleep(10); await is('10 minutes in the pocket: nothing changes', g, 'view', null); await sleep(45); await is('45 minutes in the pocket: Reading', g, 'read', null);
  await c.setOffline(true); await sleep(45); await c.setOffline(false); await g.waitForTimeout(1500); await is('without internet for a moment: Reading', g, 'read', null);
  // Really without internet: the app opens from the phone, in Reading as before.
  await g.waitForTimeout(1500); const sw = await g.evaluate(() => !!navigator.serviceWorker?.controller); if (sw) { await c.setOffline(true); await g.reload(); await g.waitForTimeout(2500); await is('a start without internet: Reading', g, 'read', null); await c.setOffline(false); } else ok('the app is saved on the phone', false);
  await c.close();
}
async function office(w, h, name) {
  const [c, g] = await start('mona', w, h); await is(`${name}: the office starts on Dashboard`, g, 'view', 'Dashboard'); await pic(g, 'office-' + name);
  await go(g); await is(`${name}: loaded again: Dashboard is still there`, g, 'view', 'Dashboard');
  await g.locator('.bk').click(); await g.waitForTimeout(400); await is(`${name}: Back goes to the map`, g, 'view', null); await go(g); await is(`${name}: loaded again: the map`, g, 'view', null);
  await later(g, 40); await go(g); await is(`${name}: later: Dashboard`, g, 'view', 'Dashboard');
  if (name === 'computer') {
    await call(A, 'put', 'groups/' + (await O()).id, { ...body(await O()), rights: ['meters', 'meter-reading.list', 'house'] }); ok('the tick is gone, the choice stays', (await O()).first === 'meter-reading/dash');
    await later(g, 40); await go(g); await is('the tick is gone: View opens', g, 'view', null); await call(A, 'put', 'groups/' + (await O()).id, { ...body(await O()), rights: ['meters', 'meter-reading.dash', 'meter-reading.list', 'house'] });
    await call(A, 'put', 'modules/meter-reading', { on: false }); await later(g, 40); await go(g); await is('the module is switched off: View opens', g, 'view', null); const X = await O(); await call(A, 'put', 'groups/' + X.id, { ...body(X), first: X.first }); ok('saving the group then keeps the choice', (await O()).first === 'meter-reading/dash'); await call(A, 'put', 'modules/meter-reading', { on: true });
  }
  await c.close();
}
async function alone() {
  const [c, g] = await start('olga'); await is('a person without a group: House details', g, 'edit', null); await c.close();
  // Nothing is chosen: as before.
  const [d, k] = await (async () => { const d = await ctx(); await login(d, 'admin01', 'admin-pass-1'); const k = await d.newPage(); k.on('pageerror', e => errs.push(e.message)); await go(k); return [d, k]; })();
  await is('nothing chosen: View', k, null, null); await k.evaluate(() => localStorage.setItem('mode', 'read')); await go(k); await is('nothing chosen: the mode used last', k, 'read', null); await d.close();
  const v = await ctx(), p = await v.newPage(); await go(p); await is('not signed in: the map', p, null, null);
  // Signing in on the screen, a moment after someone else.
  await p.evaluate(() => { localStorage.setItem('mode', 'edit'); }); await p.getByRole('button', { name: 'Sign in' }).first().click().catch(async () => { await p.locator('.mnb:visible,.mnu:visible,[aria-label=Menu]:visible').first().click(); await p.waitForTimeout(500); await p.getByRole('button', { name: 'Sign in' }).last().click(); });
  await p.locator('[name=username]').fill('mona' + T); await p.locator('[name=password]').fill('own-pass-99'); await p.locator('.cc button[type=submit]').click(); await p.waitForTimeout(3000); await quiet(p); await is('signing in: the first page', p, 'view', 'Dashboard'); await v.close();
}
await Promise.all([reader(), office(390, 844, 'phone'), alone()]); await office(1280, 800, 'computer');

/* ---------- the pages of a group and a person ---------- */
async function pages(w, h, name) {
  const c = await ctx(w, h); await login(c, 'admin01', 'admin-pass-1'); const g = await c.newPage(); g.on('pageerror', e => errs.push(name + ': ' + e.message)); await go(g);
  const people = async tab => { await g.evaluate(async () => { const v = /\/v\/(\w+)\//.exec([...document.querySelectorAll('script[src]')].map(s => s.src).join())[1]; await (await import(`/v/${v}/groups.js`)).people(); }); await g.waitForTimeout(300); await g.getByRole('tab', { name: tab, exact: true }).click(); await g.waitForTimeout(400); }, txt = () => g.locator('#page').innerText(), save = async () => { await g.locator('.svb button').click(); await g.waitForTimeout(1100); };
  await people('Groups'); await g.locator('#page button', { hasText: 'Readers ' + T }).first().click(); await g.waitForTimeout(400); ok(`${name}: the group shows its page`, /Reading\s+Opens first for this person/.test(await txt()), (await txt()).slice(0, 300)); await pic(g, 'group-' + name);
  await g.locator('[name=name]').fill('Readers ' + T + 'x'); await g.locator('button.it', { hasText: 'Opens first' }).click(); await g.waitForTimeout(300); const L = await g.locator('#page .it b').allInnerTexts(); ok(`${name}: only what is ticked`, JSON.stringify(L) === JSON.stringify(['The page they used last', 'View', 'House details', 'Reading', 'Upload my list']), L); await pic(g, 'choose-' + name);
  await g.locator('#page label.it', { hasText: 'Upload my list' }).click(); await g.waitForTimeout(500); ok(`${name}: chosen, and the typed name is still there`, /Upload my list\s+Opens first/.test(await txt()) && await g.locator('[name=name]').inputValue() === 'Readers ' + T + 'x');
  await g.locator('.bk').click(); await g.waitForTimeout(300); ok(`${name}: it asks before leaving`, await g.getByText('Leave without saving?').count() === 1); await g.getByText('Stay here').click();
  await g.locator('[data-r="meter-reading.mylist"]').click(); ok(`${name}: the tick goes, View opens`, /View\s+The chosen button has no tick any more/.test(await txt())); await g.locator('[data-r="meter-reading.mylist"]').click(); await g.locator('[name=name]').fill('Readers ' + T); await save(); ok(`${name}: saved`, (await R()).first === 'meter-reading/upload', await R());
  await people('People'); await g.locator('button.it', { hasText: 'rita' + T }).click(); await g.waitForTimeout(400); ok(`${name}: the person: same as the group`, /Same as the group\s+Upload my list/.test(await txt()), (await txt()).slice(0, 300)); await pic(g, 'person-' + name);
  await g.locator('label.it', { hasText: 'Own page' }).click(); await g.waitForTimeout(300); await g.locator('.bk').click(); await g.waitForTimeout(300); ok(`${name}: back without choosing keeps the group`, await g.locator('label.it', { hasText: 'Same as the group' }).first().locator('input').isChecked());
  await g.locator('label.it', { hasText: 'Own page' }).click(); await g.waitForTimeout(300); await g.locator('#page label.it', { hasText: 'House details' }).click(); await g.waitForTimeout(500); ok(`${name}: own page chosen`, /Own page\s+House details/.test(await txt()) && await g.locator('label.it', { hasText: 'Own page' }).locator('input').isChecked()); await save(); ok(`${name}: own page saved`, (await usr('rita')).first === 'edit', await usr('rita'));
  await people('People'); await g.locator('button.it', { hasText: 'rita' + T }).click(); await g.waitForTimeout(400); await g.locator('label.it', { hasText: 'Same as the group' }).first().click(); await save(); ok(`${name}: the same as the group again`, (await usr('rita')).first === null);
  await people('People'); await g.locator('button.it', { hasText: 'olga' + T }).click(); await g.waitForTimeout(400); const o = (await txt()).split(/how many devices/i)[0]; ok(`${name}: no group: no "Same as the group"`, !/Same as the group/.test(o) && /Own page\s+House details/.test(o), o);
  await people('Groups'); await g.getByRole('button', { name: 'Add a group' }).click(); await g.waitForTimeout(400); ok(`${name}: a new group starts with the page used last`, /First page\s+The page they used last/i.test(await txt())); await g.locator('label.it', { hasText: 'Only limits' }).click(); ok(`${name}: a group with only limits has none`, !/First page/i.test(await txt()));
  await call(A, 'put', 'groups/' + (await R()).id, { ...body(await R()), first: 'meter-reading/read' }); await c.close();
}
await pages(390, 844, 'phone'); await pages(1280, 800, 'computer');
ok('no errors on the screens', !errs.length, errs); await b.close(); console.log(bad ? `${bad} of ${n} are wrong` : `All ${n} are right`); process.exit(bad ? 1 : 0);
