// The names in the menu and the small line under each, as someone wrote them in Settings, Menu names. Without a row here the app and the modules use their own.
const OPEN = ['map', 'view', 'mine', 'terms', 'share']; // what people who are not signed in have in their menu too
const tidy = v => String(v ?? '').replace(/\s+/g, ' ').trim();
// Nobody who is not signed in gets the names of the modules.
export const menuFor = (v, user) => Object.fromEntries(Object.entries(v ?? {}).filter(([k]) => user || OPEN.includes(k)));

export function menuRoutes({ on, need, tx, log, save }) {
  // name: another name. about: another line. hide: no line. What is left out stays as the app has it. first: everything as the app has it.
  on('PUT', 'menunames', 'settings', ({ user, body }) => tx(async t => {
    const key = String(body.key ?? ''); need(/^[a-z][a-z0-9-]{0,40}(\/[a-z0-9-]{1,40})?$/.test(key), 'Bad request.'); await t('SELECT pg_advisory_xact_lock(1911)');
    const all = (await t("SELECT value FROM settings WHERE key='menu_names'"))[0]?.value ?? {}, was = all[key], name = tidy(body.name), about = tidy(body.about), now = {};
    need(name.length <= 40, 'This name is too long. Use 40 letters or less.'); need(about.length <= 90, 'This description is too long. Use 90 letters or less.');
    if (!body.first) { if (name) now.name = name; if (about) now.about = about; if (body.hide === true) now.hide = true; }
    need(!OPEN.includes(key) || !/council|meter[\s-]*read/i.test(`${name} ${about}`), 'People who are not signed in see this line too. Choose other words.');
    if (Object.keys(now).length) all[key] = now; else delete all[key];
    need(Object.keys(all).length <= 300, 'That is too many names.'); await save(t, 'menu_names', all); await log(t, user, 'Name in the menu changed', tidy(body.was).slice(0, 60) || key, was ?? null, all[key] ?? null); return all;
  }));
}
