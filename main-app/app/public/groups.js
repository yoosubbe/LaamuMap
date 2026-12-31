// People and rights: the people, and the groups the owner makes. A group has a name, islands, ticks and people.
// The server checks everything again (groups.js there). This file only shows it, and says before Save what somebody keeps and loses.
import { h, put, icon, toast, api, safe, ask, form, input, select, card, item, tag, btn, page, clean, sw, MON } from './ui.js';
import { M } from './map.js';
import { app, mods } from './mods.js';
import { called, inMenu } from './menu.js';
import { ticks } from './ticks.js';
import { KINDS, bars, dayBox, inWords, limitLine, stepper } from './limits.js';
import * as first from './first.js';
import { ONE, devs, over, rows, used, step as steps } from './devices.js';
const wide = () => innerWidth >= 900, ALL = 'All islands', low = s => s[0].toLowerCase() + s.slice(1), up = s => s[0].toUpperCase() + s.slice(1), many = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const title = r => r.t ?? r.name, list = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L.at(-1);

/* ---------- what there is ---------- */
let D = null, tab = 'people';
const load = async () => {
  for (let i = 0; i < 40 && !M.islands.length; i++) await new Promise(r => setTimeout(r, 150)); // a slow phone: the map brings the islands
  const [U, R, G0] = await Promise.all([api('GET', 'users'), api('GET', 'rights'), api('GET', 'groups')]), on = R.filter(g => !g.off), all = on.flatMap(g => g.rights);
  // Groups that only hold limits have no islands and no ticks. They stand apart, so nothing of the rights looks at them.
  const G = G0.filter(g => g.kind !== 'limits'), X = G0.filter(g => g.kind === 'limits'), F = G0.find(g => g.free);
  // The most used islands first: where a group is already, then as on the map.
  const I = [...M.islands].sort((a, b) => G.filter(g => g.isles?.includes(b.id)).length - G.filter(g => g.isles?.includes(a.id)).length);
  D = { U, G, X, F, on, all, by: new Map(all.map(r => [r.key, r])), I, T: ticks(all), ids: M.islands.map(i => i.id) }; menu(on); return D;
};
// The rights as they stand in the menu: under each group its buttons, with the names and pictures of the menu, and under a button what works inside it.
// A right without "menu" and "under" (a module that does not follow kit 1.9.0 yet) is a line of its own.
function menu(on) {
  const own = app.ownMenu(), mine = new Map([...own.map, ...own.app]);
  D.menu = on.map(g => {
    const m = mods.find(x => x.id === g.id), L = m ? inMenu(m).map(([x]) => x) : [], main = !g.module, tone = 't-' + app.tone(g.id), of9 = r => r.menu && (main ? mine.get(r.menu) : L.find(x => x.id === r.menu));
    for (const r of g.rights) { const x = of9(r); r.t = r.menu ? called(main ? r.menu : `${g.id}/${r.menu}`, { name: x?.name ?? r.name }).name : r.see ? up(r.name.replace(/^See (?=\S)/, '')) : r.name; r.about = r.menu && x ? called(main ? r.menu : `${g.id}/${r.menu}`, x).about : null; r.ic = r.under ? null : x?.icon ?? r.icon ?? g.icon; r.tone = tone; }
    const R = g.rights.filter(r => !r.hidden), B = R.filter(r => !r.under || !R.some(x => x.key === r.under)).map(r => ({ r, sub: R.filter(x => x.under === r.key) }));
    for (const x of L) if (x.comes && D.by.has(x.comes)) B.push({ with: D.by.get(x.comes), t: called(`${g.id}/${x.id}`, x).name, ic: x.icon, tone, why: x.why });
    return { id: g.id, main, name: main && g.id !== 'main' ? g.name : called(g.id === 'main' ? 'map' : g.id, { name: g.name }).name, B };
  }).filter(g => g.B.length);
}
// The buttons that can be the first page. has(right): is it ticked.
const VIEW = () => { const c = called('view', app.ownMenu().map.find(x => x[0] === 'view')?.[1] ?? { name: 'View', about: null }); return { key: 'view', t: c.name, s: c.about, ic: 'eye', tone: 't-green' }; }, USED = (key = null) => ({ key, t: 'The page they used last', s: 'As it works without a choice', ic: 'clock', tone: 'gi' });
const firsts = has => [VIEW(), ...D.menu.flatMap(g => g.B.filter(b => b.r?.menu && !first.NOT.includes(b.r.key) && has(b.r.key)).map(({ r }) => ({ key: g.main ? r.menu : `${g.id}/${r.menu}`, t: r.t, s: r.about, ic: r.ic ?? 'set', tone: r.tone })))];
// What a choice comes down to: without its tick View opens.
const opens = (key, L) => key === null || key === first.LAST ? USED() : L.find(x => x.key === key) ?? { ...VIEW(), s: 'The chosen button has no tick any more' };
// How many devices this person may use: own limit, otherwise the highest of the groups, otherwise 0 for no limit.
const most = (own, L) => own ?? Math.max(0, ...L.map(g => g.limit ?? 0)), groupsOf = (u, but) => [...D.G, ...D.X].filter(g => g.id !== but && (g.kind === 'limits' ? u.limitGroups : u.groups).includes(g.id)), limit = u => most(u.limit, groupsOf(u));
// The label says which one it is for: without that a tap on the words would press the first button in it.
let rNo = 0; const radio = (t, s, on, set, off, end, id = 'r8' + ++rNo) => h('label.it', { htmlFor: id }, h('div', {}, h('b', {}, t), s && h('small', {}, s)), end, h('input.ck9.rd8', { id, type: 'radio', name: 'r8' + (off?.n ?? ''), checked: on, disabled: !!off?.lock, 'aria-label': t, onchange: set }));
const isle = i => D.I.find(x => x.id === i)?.name ?? 'An island', isles = L => L === null ? ALL : L.length > 4 ? `${L.slice(0, 3).map(isle).join(', ')} and ${L.length - 3} more` : L.map(isle).join(', ');
// Where every right counts. null is all islands, as on the server.
const grants = (own, G) => { const m = new Map(), add = (r, s) => { const w = m.get(r); if (!D.by.has(r) || w === null) return; m.set(r, s === null ? null : new Set([...w ?? [], ...s])); }; for (const r of own) add(r, null); for (const g of G) for (const r of g.rights) if (g.isles === null || !D.by.get(r)?.whole) add(r, g.isles); return m; };
const ownTicks = (m, C) => D.T.apply(m, C.filter(c => D.by.has(c.what)), D.ids), of = u => ownTicks(grants(u.own ? u.rights : [], u.groups.map(id => D.G.find(g => g.id === id)).filter(Boolean)), u.changes ?? []), mine = g => [...g].every(([r, s]) => s === null ? app.can(r, 'all') : [...s].every(i => app.can(r, i)));
const boss = u => u.active && D.all.every(r => of(u).get(r.key) === null);
// Adds and takes away with what belongs together. "brings": the button of a smaller right is ticked along, but it can be taken off again.
const step = (have, r, on, ok = () => true) => { if (on === have.has(r)) return; if (!on) return void D.T.off(have, r); D.T.on(have, r); for (const b of D.by.get(r)?.brings ?? []) if (D.by.has(b) && ok(b)) D.T.on(have, b); };
const same = (a, b) => a === b || !!a && !!b && a.size === b.size && [...a].every(x => b.has(x));
const names = L => { const N = L.map(k => title(D.by.get(k))).map((t, i) => i ? low(t) : t); return N.length > 6 ? `${N.slice(0, 5).join(', ')} and ${N.length - 5} more` : list(N); };
// What changes when the rights go from a to b: [[icon, text, class]].
function changes(a, b) {
  const out = [], put = (word, L, ic, cls) => { const S = []; for (const [r, s, t] of L) { const x = S.find(x => same(x.s, s) && x.t === t); x ? x.r.push(r) : S.push({ s, t, r: [r] }); } for (const x of S) out.push([ic, `${word}: ${low(names(x.r))}${x.t ?? (x.s === null ? '' : ' in ' + list([...x.s].map(isle)))}`, cls]); };
  const keep = [], lose = [], gain = [], K = new Set([...a.keys(), ...b.keys()]);
  for (const r of D.all.filter(r => !r.hidden).map(r => r.key).filter(r => K.has(r))) {
    const x = a.get(r), y = b.get(r), h = s => s === null ? 'all' : [...s]; if (x === undefined) { gain.push([r, y]); continue; } if (y === undefined) { lose.push([r, null]); continue; }
    keep.push([r, x === null ? y : y === null ? x : new Set(h(x).filter(i => y.has(i)))]); if (keep.at(-1)[1]?.size === 0) keep.pop();
    if (y !== null && (x === null || h(x).some(i => !y.has(i)))) lose.push([r, null, x === null ? ` on all other islands` : ' on ' + list(h(x).filter(i => !y.has(i)).map(isle))]);
    if (x !== null && (y === null || h(y).some(i => !x.has(i)))) gain.push([r, y === null ? null : new Set(h(y).filter(i => !x.has(i)))]);
  }
  put('Keeps', keep, 'check', 'yes9'); put('New', gain, 'plus', 'yes9'); put('Loses', lose, 'x', 'ls9'); return out;
}
// The look of a group comes from its ticks.
const face = g => { if (g.rights.some(r => D.by.get(r)?.whole)) return ['set', 'gn']; const L = D.on.map((o, i) => [o, i, o.rights.filter(r => g.rights.includes(r.key)).length]).filter(x => x[0].module && x[2]).sort((a, b) => b[2] / b[0].rights.length - a[2] / a[0].rights.length)[0]; return L ? [L[0].icon, 't-' + app.tone(L[0].id)] : ['gov', 'gi']; };
const pic = g => { const [i, c] = face(g); return h('i.' + c, {}, icon(i, 20)); }, av = u => h('i.av' + (u.active ? '' : '.no'), {}, u.username[0].toUpperCase());
const x9 = (t, on) => h('button.rb.x9', { type: 'button', 'aria-label': t, title: t, onclick: on }, icon('x', 18));
// Save stands on top and stays in sight.
const saver = (P, f) => { const b = f.querySelector('button[type=submit]'); f.id = 'gf9'; b.setAttribute('form', 'gf9'); P.prepend(h('.svb', {}, b)); f.classList.add('sv9'); return P; };
// One tick. o: { sub: it stands under a button, on, off: closed, lock: a closed one shows a lock, text, tag, set }
const line = (r, o) => h('label.tk9' + (o.sub ? '.sb9' : '') + (o.lock ? '.of9' : ''), {}, !o.sub && h('i.' + (r.tone ?? 'gi'), {}, icon(r.ic ?? 'set', 21)), h('div', {}, h('b', { dir: 'auto' }, r.t), o.text && h('small', { dir: 'auto' }, o.text)), o.tag, h('input.ck9' + (o.lock ? '.lo9' : ''), { type: 'checkbox', checked: !!o.on, disabled: !!o.off || !!o.lock, 'data-r': r.key ?? null, 'aria-label': o.say ?? null, onchange: e => o.set?.(e.target.checked) }));
// All ticks as they stand in the menu. see(r): what "line" needs for one right, or null to leave it out.
const SHORT = ['read', 'addphotos', 'history', 'import', 'map'], hint = r => SHORT.includes(r.key) || !r.menu && !r.under ? r.text : null, ONLY = 'Only for a group with all islands';
const cards = (see, has) => D.menu.map(g => { const L = g.B.flatMap(b => b.with ? has(b.with.key) || see(b.with) ? line({ t: b.t, ic: b.ic, tone: b.tone }, { on: has(b.with.key), off: true, text: `Comes with ${b.with.t}${b.why ? ', ' + b.why : ''}` }) : [] : [b.r, ...b.sub].map((r, i) => { const o = see(r); return o && line(r, { ...o, sub: i > 0 }); })).filter(Boolean); return L.length > 0 && [h('h3', { dir: 'auto' }, g.name), h('.card.mn9', {}, L)]; });
const free9 = () => h('p.sub', {}, 'View, My requests and Share this map are for everyone.');
const touch = f => f?.dispatchEvent(new Event('input'));

/* ---------- the page ---------- */
export const people = safe(async () => { await load(); show(); });
function show(t = tab) {
  tab = t; const n = D.G.length, all = n + D.X.filter(g => !g.free).length, free = D.U.filter(u => u.free).length, wait = D.U.filter(u => u.free && u.active && !u.approved).length, P = page('People and rights', `${many(D.U.length - free, 'person', 'people')}, ${free ? many(free, 'free account', 'free accounts') : all ? many(all, 'group', 'groups') : 'no groups yet'}`,
    h('.seg.sg9', { role: 'tablist' }, [['people', 'People'], ['groups', 'Groups'], ['free', 'Free']].map(([k, s]) => h('button' + (k === t ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(k === t), onclick: async () => { if (k !== tab && await leave()) show(k); } }, s, k === 'free' && wait > 0 && h('em.bdg.in9.tb7', {}, wait)))), t === 'free' ? freeTab() : t === 'people' ? peopleTab() : wide() && n ? table() : groupsTab());
  if (t === 'groups' && wide() && n) { P.classList.add('wide9'); saver(P, P.querySelector('form')); }
}
const leave = async () => (await import('./ui.js')).mayLeave();
function peopleTab() {
  const U = D.U.filter(u => !u.free), box = h('.card'), full = D.all.length; let words = '';
  const say = u => { if (!u.active) return 'Turned off'; if (boss(u)) return 'All rights, all islands'; if (u.own) return u.rights.length ? 'Own rights, all islands' : 'Map and search'; return (t => t ? t + (u.changes.length ? ', with own ticks' : '') : 'Only what everyone sees')(u.groups.map(i => D.G.find(g => g.id === i)?.name).filter(Boolean).join(', ')); };
  const draw = () => { const L = U.filter(u => u.username.toLowerCase().includes(words)); put(box, L.map(u => h('button.it', { type: 'button', onclick: () => person(u) }, av(u), h('div', {}, h('b', {}, u.username), h('small', {}, say(u)), u.active && u.waiting && h('small', {}, 'Has not chosen a password yet')), u.active && !u.groups.length && !boss(u) && tag('No group', 'wn'), icon('next', 17))), !L.length && h('p.none', {}, 'Nobody found.')); }; draw();
  return [!U.some(u => u.groups.length) && h('.note.warn', {}, icon('people', 21), h('span', {}, h('b', {}, 'Nobody is in a group yet. '), 'Their rights count on all islands, as before.')), U.length > 6 && h('.find', {}, icon('search', 18), h('input', { type: 'search', placeholder: 'Search a person', 'aria-label': 'Search a person', oninput: e => { words = e.target.value.trim().toLowerCase(); draw(); } })), box, btn('Add a person', 'plus', () => person(null), '.soft')];
}
const everyone = () => h('.it', {}, h('i.gi', {}, icon('user', 20)), h('div', {}, h('b', {}, 'Everyone, not signed in'), h('small', {}, 'Never sees house details, on any island')), icon('lock', 19));
const saysLimits = g => [g.limit && `${many(g.limit, 'device', 'devices')} each`, inWords(g.day) !== 'No limit' && inWords(g.day)].filter(Boolean).join('. ') || 'No limit';
const limits = () => D.X.length > 0 && [h('h3', {}, 'Only limits'), card(D.X.map(g => h('button.it', { type: 'button', onclick: async () => { if (await leave()) g.free ? freeGroup() : group(g); } }, h('i.t-blue', {}, icon(g.free ? 'user' : 'mobile', 20)), h('div', {}, h('b', { dir: 'auto' }, g.name), h('small', {}, `${saysLimits(g)}. ${many(g.people.length, 'person', 'people')}`)), icon('next', 17))))];
function groupsTab() {
  return [!D.G.length && !D.X.some(g => !g.free) && h('.note', {}, icon('people', 21), h('span', {}, 'A group is for people who do the same work. You choose its islands, and what they may see and do there.')), D.G.length > 0 && card(D.G.map(g => h('button.it', { type: 'button', onclick: () => group(g) }, pic(g), h('div', {}, h('b', { dir: 'auto' }, g.name), h('small', {}, `${isles(g.isles)}. ${many(g.people.length, 'person', 'people')}${saysLimits(g) === 'No limit' ? '' : `. ${saysLimits(g)}`}`)), icon('next', 17)))), limits(), btn('Add a group', 'plus', () => group(null), '.soft'), h('.gap'), card(everyone())];
}

/* ---------- free accounts ---------- */
const on9 = d => { const x = new Date(d), n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return n < 1 ? 'today' : n === 1 ? 'yesterday' : `${x.getDate()} ${MON[x.getMonth()]}${x.getFullYear() === new Date().getFullYear() ? '' : ' ' + x.getFullYear()}`; };
// What counts for this person: own limit, otherwise the highest of the groups. 0: no limit.
const dayMax = (u, k, L = groupsOf(u)) => u.day[k] ?? Math.max(0, ...L.map(g => g.day[k] ?? 0)), ownDay = u => Object.keys(u.day).length > 0 || u.limit != null;
const today9 = u => { const x = KINDS.find(x => dayMax(u, x.k)) ?? KINDS[0], n = u.used[x.k] ?? 0, m = dayMax(u, x.k); return m ? `${n} of ${m} ${x.many}` : n ? `${n} ${n === 1 ? x.one : x.many}` : ''; };
const face9 = (u, s, end) => h('button.it', { type: 'button', onclick: async () => { if (await leave()) person(u); } }, av(u), h('div', {}, h('b', { dir: 'auto' }, u.username), h('small', {}, s)), end ?? icon('next', 17));
// A long list shows its first part. Searching looks through all of it.
const search9 = (n, set) => n > 8 && h('.find', {}, icon('search', 18), h('input', { type: 'search', placeholder: 'Search a person', 'aria-label': 'Search a person', oninput: e => { e.stopPropagation(); set(e.target.value.trim().toLowerCase()); } })), PART = 40;
function freeTab() {
  const box = h('div'); let words = '', full = false; const F = D.U.filter(u => u.free).sort((a, b) => a.registered && b.registered ? new Date(b.registered) - new Date(a.registered) : !!b.registered - !!a.registered), week = Date.now() - 7 * 864e5;
  const say = u => !u.active ? 'Cannot sign in' : [u.registered ? `Registered ${on9(u.registered)}` : 'Added by hand', ownDay(u) ? 'Own limit' : today9(u)].filter(Boolean).join('. ');
  const part = (t, L, f = u => face9(u, say(u))) => L.length > 0 && [h('h3', {}, t), card(L.slice(0, full || words ? 400 : PART).map(f)), L.length > PART && !full && !words && btn(`${L.length - PART} more`, null, () => { full = true; draw(); }, '.soft')];
  const yes = u => h('.it', {}, av(u), h('div', {}, h('b', { dir: 'auto' }, u.username), h('small', {}, `Registered ${on9(u.registered)}`)), h('button.so8.ys8', { type: 'button', 'aria-label': `Approve ${u.username}`, onclick: safe(async e => { e.currentTarget.disabled = true; await api('PUT', 'users/' + u.id, { approved: true }); u.approved = true; toast(`${u.username} can use the map now`); show('free'); }) }, 'Approve'), h('button.rb.x9', { type: 'button', 'aria-label': `Turn ${u.username} off`, title: 'Turn off', onclick: safe(async () => { if (!await ask(`Refuse ${u.username}?`, 'The account is turned off. You can turn it on again later.', 'Refuse', 'Cancel', true)) return; await api('PUT', 'users/' + u.id, { active: false }); u.active = false; show('free'); }) }, icon('x', 18)));
  const draw = () => { const L = F.filter(u => u.username.toLowerCase().includes(words)), A = L.filter(u => u.active && u.approved), fresh = u => u.registered && new Date(u.registered) > week; put(box, part('Waiting for approval', L.filter(u => u.active && !u.approved), yes), part('New this week', A.filter(fresh)), part('Earlier', A.filter(u => !fresh(u))), part('Turned off', L.filter(u => !u.active)), words && !L.length && h('p.none', {}, 'Nobody found.')); }; draw();
  return [!F.length && h('.note', {}, icon('user', 21), h('span', {}, 'Nobody has a free account yet. People can make one when you choose Must register in Settings, Public map.')), search9(F.length, w => { words = w; draw(); }), box, h('h3', {}, 'Limits'), card(item('user', D.F.name, saysLimits(D.F), icon('next', 17), async () => { if (await leave()) freeGroup(() => show('free')); })), h('.note.good', {}, icon('people', 21), h('span', {}, 'Give someone rights and they leave the free accounts by themselves.'))];
}
// The fixed group: what every free account may use, and who is in it.
export const freeLimits = async back => { await load(); freeGroup(back); };
function freeGroup(back = () => { tab = 'groups'; show(); }) {
  const g = D.F, v = { ...g.day }, who = h('div'), dev = h('.card.dvl9'); let max = g.limit, words = '', adding = false, full = false; const add = new Set(), drop = new Set(), touch9 = () => touch(f);
  const drawDev = () => put(dev, limitLine('Devices', 'for each person', max, 2, n => { max = n; drawDev(); touch9(); }, false, 20)), over9 = u => { const gone = u.active ? over(u.devices, most(u.limit, [...groupsOf(u, g.id), { limit: max }])) : []; return gone.length ? `${many(gone.length, 'device', 'devices')} signed out when you save` : ''; };
  const drawWho = () => {
    const In = D.U.filter(u => (g.people.includes(u.id) || add.has(u.id)) && !drop.has(u.id)), L = In.filter(u => u.username.toLowerCase().includes(words)), out = D.U.filter(u => u.active && !u.free && !add.has(u.id) && !u.groups.length && !u.rights.length), say = u => [today9({ ...u, day: u.day }) && today9(u) + ' today', ownDay(u) && 'Own limit', !u.active && 'Turned off', over9(u)].filter(Boolean).join('. ') || 'Nothing used today';
    put(who, L.length > 0 && card(L.slice(0, full || words ? 400 : PART).map(u => u.registered ? face9(u, say(u)) : h('.it', {}, av(u), h('div', {}, h('b', {}, u.username), h('small', {}, 'Added by hand')), x9(`Take ${u.username} out`, () => { add.delete(u.id) || drop.add(u.id); touch9(); drawWho(); })))), !L.length && h('p.none', {}, words ? 'Nobody found.' : 'Nobody yet.'), L.length > PART && !full && !words && btn(`${L.length - PART} more`, null, () => { full = true; drawWho(); }, '.soft'),
      adding ? [h('h3', {}, 'Who should be a free account?'), card(out.map(u => h('button.it', { type: 'button', onclick: () => { drop.delete(u.id) || add.add(u.id); touch9(); drawWho(); } }, av(u), h('div', {}, h('b', {}, u.username), h('small', {}, 'No rights')), icon('plus', 18))), !out.length && h('p.none', {}, 'Nobody. Only people without any right can be here.'))] : btn('Add people', 'plus', () => { adding = true; drawWho(); }, '.soft'));
  };
  const f = form('Save', async () => { await api('PUT', 'groups/' + g.id, { day: Object.fromEntries(KINDS.map(x => [x.k, v[x.k] ?? null])), limit: max, add: [...add], drop: [...drop] }); clean(); await load(); toast('Saved'); back(); },
    h('h3', {}, 'Each person, every day'), dayBox(v, () => { touch9(); }), h('h3', {}, 'Signed in at once'), dev, h('.note.good', {}, icon('clock', 21), h('span', {}, 'Counting starts again at midnight.')), h('p.sub', {}, 'Who has an own limit keeps it. To give one, open the person.'), h('h3', {}, 'People in this group'), search9(g.people.length, w => { words = w; drawWho(); }), who);
  drawDev(); drawWho(); saver(page(g.name, { back, sub: many(g.people.length, 'person', 'people') }, f), f);
}

/* ---------- all ticks on one page, for a computer ---------- */
const body = g => ({ name: g.name, isles: g.isles, rights: [...g.rights], people: g.people });
function table() {
  const H = D.G.map(g => ({ g, have: new Set(g.rights), lock: !mine(grants([], [g])) })), boxes = [];
  const sync = () => { for (const [e, x, r] of boxes) e.checked = x.have.has(r); };
  const cell = (x, r) => { const e = h('input.ck9', { type: 'checkbox', checked: x.have.has(r.key), 'aria-label': `${title(r)}, ${x.g.name}`, disabled: x.lock || r.whole && x.g.isles !== null || !(x.g.isles === null ? app.can(r.key, 'all') : x.g.isles.every(i => app.can(r.key, i))), title: r.whole && x.g.isles !== null ? ONLY : null, onchange: () => { step(x.have, r.key, e.checked, k => x.g.isles === null || !D.by.get(k).whole); sync(); } }); boxes.push([e, x, r.key]); return h('td', {}, e); };
  const lockd = () => h('td.ev9', {}, h('span.lk9', { title: 'Always closed' }, icon('lock', 15))), rows = g => g.B.filter(b => b.r).flatMap(b => [b.r, ...b.sub].map((r, i) => h('tr', {}, h('th' + (i ? '.sb8' : '.bt8'), { scope: 'row' }, !i && h('i.' + r.tone, {}, icon(r.ic, 17)), title(r)), lockd(), H.map(x => cell(x, r))))), head = t => h('tr.hd9', {}, h('th', { colSpan: 2 + H.length }, t)), yes = () => h('input.ck9', { type: 'checkbox', checked: true, disabled: true, 'aria-label': 'Always' });
  const f = form('Save', async () => { for (const x of H) if (!same(x.have, new Set(x.g.rights))) { await api('PUT', 'groups/' + x.g.id, { ...body(x.g), rights: [...x.have] }); x.g.rights = [...x.have]; } await done(); },
    h('.card.tb9', {}, h('table', {}, h('thead', {}, h('tr', {}, h('td'), h('th.ev9', { scope: 'col' }, 'Everyone, not signed in', h('small', {}, 'All open islands')), H.map(({ g }) => h('th', { scope: 'col' }, h('button', { type: 'button', title: 'Open this group', onclick: async () => { if (await leave()) group(g); } }, h('b', { dir: 'auto' }, g.name), h('small', {}, isles(g.isles)), h('small', {}, many(g.people.length, 'person', 'people'))))))),
      h('tbody', {}, h('tr', {}, h('th', { scope: 'row' }, 'House names, roads, directions'), h('td.ev9', {}, yes()), H.map(() => h('td', {}, yes()))), D.menu.map(g => [head(g.name), rows(g)])))),
    h('p.sub.lk8', {}, h('span.lk9', {}, icon('lock', 15)), 'Always closed. Nobody can open this for people who are not signed in.'));
  return [f, limits(), btn('Add a group', 'plus', () => leave().then(y => y && group(null)), '.soft')];
}
// Whoever changes their own rights gets a new start.
const done = async () => { clean(); const was = JSON.stringify([app.me().rights, app.me().at]), me = (await api('GET', 'state').catch(() => null))?.me; if (me && JSON.stringify([me.rights, me.at]) !== was) return app.boot(); await people(); toast('Saved'); };

/* ---------- one group ---------- */
function group(g) {
  const v = { kind: g?.kind ?? 'rights', max: g?.limit ?? null, isles: g ? g.isles && [...g.isles] : [], have: new Set(g?.rights ?? []), people: [...g?.people ?? []], day: { ...g?.day }, first: g?.first ?? null }, fp = h('div'), lock = !!g && !mine(grants([], [g])), chips = h('.chs9'), see = h('div'), who = h('div'), note = h('div'), dev = h('div'), day9 = h('div', {}, h('h3', {}, 'Each person, every day'), dayBox(v.day, () => touch(f), lock)), what = h('div'), place9 = h('div', {}, h('h3', {}, 'On these islands'), chips, note, see, free9()), only = () => v.kind === 'limits'; let more = false, adding = false, words = '';
  const now = () => ({ id: g?.id ?? 0, isles: v.isles, rights: [...v.have] });
  const may = r => !lock && !(r.whole && v.isles !== null) && (v.isles === null ? app.can(r.key, 'all') : v.isles.every(i => app.can(r.key, i)));
  const tick = r => { const lock9 = r.whole && v.isles !== null; return { on: v.have.has(r.key), off: !may(r), lock: lock9, text: lock9 ? ONLY : hint(r), set: on => { step(v.have, r.key, on, k => v.isles === null || !D.by.get(k).whole); draw(); f.querySelector(`[data-r="${r.key}"]`)?.focus({ preventScroll: true }); } }; };
  const drawKind = () => { put(what, !g && [h('h3', {}, 'What is this group for?'), h('.card.dvl9', {}, radio('Rights and devices', 'You choose islands and ticks too', !only(), () => { v.kind = 'rights'; v.max = null; draw(); }), radio('Only limits', 'Rights stay as they are', only(), () => { v.kind = 'limits'; draw(); }))]); place9.hidden = only(); };
  const drawFirst = () => { if (only()) return put(fp); const L = firsts(r => v.have.has(r)), x = opens(v.first, L), n = v.people.length; put(fp, h('h3', {}, 'First page'), h('.card', {}, first.face(v.first !== null && L.some(y => y.key === v.first) ? { ...x, s: n ? `Opens first for ${n === 1 ? 'this person' : `these ${n} people`}` : 'Opens first for everyone in this group' } : x, !lock && (() => { const dirty = f.dataset.t; first.choose({ list: [USED(), ...L], now: v.first, sub: `What opens first for ${f.elements.name.value.trim() || 'this group'}`, note: 'Only buttons this group has a tick for are here. Take the tick away and View opens instead.', back: k => { if (k !== v.first || dirty) touch(f); v.first = k; drawFirst(); fp.querySelector('button')?.focus({ preventScroll: true }); } }); })))); };
  const drawDev = () => { const n = v.people.length, set = x => { v.max = x; touch(f); drawDev(); drawWho(); }, line = () => h('.it', {}, h('div', {}, h('b', {}, 'Devices for each person')), steps(v.max, set, lock)); put(dev, h('h3', {}, 'Devices'), h('.card.dvl9', {}, sw('Limit the devices', 'Phones and computers signed in at once', v.max > 0, on => { v.max = on ? 2 : null; drawDev(); drawWho(); }, { disabled: lock }), v.max > 0 && line()), v.max > 0 && [h('.note.good', {}, icon('people', 21), h('span', {}, `${n ? `Counts for the ${n === 1 ? 'person' : `${n} people`} here, except those with their own limit.` : 'Counts for everyone in this group, except those with their own limit.'}`)), h('p.sub', {}, ONE)]); };
  // What this group makes of someone's devices.
  const devs9 = u => { const was = limit(u), max = most(u.limit, [...groupsOf(u, g?.id), { limit: v.max }]), gone = over(u.devices, max); return [h('small', {}, only() && !was && u.limit == null && !g?.people.includes(u.id) ? 'No limit until now' : devs(u.devices.length, max) + (u.limit != null ? u.limit ? '. Own limit' : '. Own rule: no limit' : '')), gone.length > 0 && h('small.gn8', {}, `Signed out when you save: ${gone.map(d => `${d.kind}, ${low(used(d.used))}`).join('. ')}`)]; };
  const draw = () => {
    drawKind(); drawFirst(); drawDev(); if (only()) return drawWho();
    const chip = (t, on, f) => h('button.ch9' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': String(on), disabled: lock, onclick: () => { f(); touch(chips.closest('form')); draw(); } }, on && icon('check', 15), t), L = D.I.filter((x, i) => more || i < 4 || v.isles?.includes(x.id)), n = D.I.length - L.length;
    put(chips, chip(ALL, v.isles === null, () => { v.isles = v.isles === null ? [] : null; if (v.isles) for (const r of D.all) if (r.whole) step(v.have, r.key, false); }), L.map(x => chip(x.name, !!v.isles?.includes(x.id), () => { if (v.isles === null) { v.isles = []; for (const r of D.all) if (r.whole) step(v.have, r.key, false); } v.isles = v.isles.includes(x.id) ? v.isles.filter(i => i !== x.id) : [...v.isles, x.id]; })), n > 0 && h('button.ch9', { type: 'button', onclick: () => { more = true; draw(); } }, `${n} more`));
    put(note, h('.note.good', {}, icon(v.isles === null ? 'globe' : 'lock', 21), h('span', {}, v.isles === null ? 'The ticks count on every island, also on islands you add later.' : 'On all other islands they see only what everyone sees.')));
    put(see, cards(tick, r => v.have.has(r))); drawWho();
  };
  const lost = u => { const a = of(u), rest = D.G.filter(x => x.id !== g?.id && u.groups.includes(x.id)), b = ownTicks(grants([], [...rest, now()]), u.changes); return changes(a, b).filter(c => c[2] === 'ls9').map(c => c[1]); };
  const drawWho = () => {
    const P = v.people.map(id => D.U.find(u => u.id === id)).filter(Boolean), sub = u => { const o = u.groups.filter(i => i !== g?.id).map(i => D.G.find(x => x.id === i)?.name).filter(Boolean); return o.length ? 'Also in ' + list(o) : 'Only this group'; };
    const free = D.U.filter(u => u.active && !v.people.includes(u.id) && mine(of(u)) && (!u.free || words) && u.username.toLowerCase().includes(words)).slice(0, 200);
    put(who, P.length > 0 && card(P.map(u => h('.it', {}, av(u), h('div', {}, h('b', {}, u.username), devs9(u), !only() && h('small', {}, sub(u)), !only() && !g?.people.includes(u.id) && (L => L.length ? L.map(t => h('small.ls9', {}, t)) : u.own && u.rights.length > 0 && h('small', {}, 'Keeps all rights they have now'))(lost(u))), !lock && x9(`Take ${u.username} out`, () => { v.people = v.people.filter(i => i !== u.id); touch(f); drawFirst(); drawDev(); drawWho(); })))),
      !only() && P.some(u => u.own && u.rights.length) && h('.note.good', {}, icon('lock', 21), h('span', {}, 'The old rights end here. Only the ticks of the group count.')),
      adding ? card(D.U.length > 6 && h('.find.fi9', {}, icon('search', 18), h('input', { type: 'search', placeholder: 'Search a person', 'aria-label': 'Search a person', value: words, oninput: e => { e.stopPropagation(); words = e.target.value.trim().toLowerCase(); drawWho(); const i = who.querySelector('input'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } })), free.map(u => h('button.it', { type: 'button', onclick: () => { v.people.push(u.id); words = ''; touch(f); drawFirst(); drawDev(); drawWho(); } }, av(u), h('div', {}, h('b', {}, u.username), h('small', {}, boss(u) ? 'All rights, all islands' : u.free ? 'Free account' : u.own ? u.rights.length ? 'Own rights, all islands' : 'Map and search' : u.groups.map(i => D.G.find(x => x.id === i)?.name).join(', ') || 'No group')), icon('plus', 18))), !free.length && h('p.none', {}, 'Nobody else to add.')) : !lock && btn('Add people', 'plus', () => { adding = true; drawWho(); }, '.soft'));
  };
  const f = form(g ? 'Save' : 'Add', async d => {
    const b = { name: d.get('name'), ...only() ? { kind: 'limits' } : { isles: v.isles, rights: [...v.have], first: v.first }, limit: v.max, day: Object.fromEntries(KINDS.map(x => [x.k, v.day[x.k] ?? null])), people: v.people }; if (!only() && !v.have.size && !await ask('Save without a tick?', 'The people of this group see only what everyone sees.', 'Save')) return;
    await api(g ? 'PUT' : 'POST', g ? 'groups/' + g.id : 'groups', b); tab = 'groups'; await done();
  }, lock && h('.note.warn', {}, icon('lock', 21), h('span', {}, 'This group has rights that you do not have, so you cannot change it.')), what, input('Name of the group', 'name', g?.name, { required: true, maxLength: 40, disabled: lock, placeholder: 'For example: Fonadhoo office' }), fp, dev, day9, place9, h('h3', {}, 'People in this group'), who,
    g && !lock && btn('Remove this group', null, safe(async () => { const P = only() ? [] : D.U.filter(u => v.people.includes(u.id) && u.groups.length < 2); if (await ask(`Remove ${g.name}?`, only() ? 'Its limits end. Everyone keeps their rights.' : P.length ? `${list(P.map(u => u.username))} will see only what everyone sees, until you put them in another group.` : 'Nobody loses anything.', 'Remove', 'Cancel', true)) { await api('PUT', 'groups/' + g.id, { remove: true }); tab = 'groups'; await done(); } }), '.soft.redt'));
  f.addEventListener('input', () => { f.dataset.t = '1'; }); draw(); saver(page(g ? g.name : 'New group', { back: () => { tab = 'groups'; show(); }, sub: g ? many(g.people.length, 'person', 'people') + (only() ? '. Only limits' : '') : 'You choose what it is for, and who is in it' }, f), f); if (lock) document.querySelector('.svb').remove();
}

/* ---------- one person ---------- */
function person(u) {
  const { U, G } = D, start = u ? of(u) : new Map(), had = u?.groups ?? [], have = new Set(u?.own ? u.rights : []), lock = !!u && !mine(start), day = h('div'), rest = h('div'), dev = h('div'), top = h('div'), below = h('div'), own = h('div'), single = h('div'), who = () => u?.username ?? 'this person'; let L = [...had], open = !had.length;
  const giv = g => !lock && mine(grants([], [g]));
  /* own rights, as before there were groups: on all islands */
  const others = U.filter(x => x !== u && x.active && x.own && x.rights.length), ticks9 = h('div'), drawOwn = () => put(ticks9, cards(r => ({ on: have.has(r.key), off: lock || !app.can(r.key, 'all'), text: hint(r), set: on => { step(have, r.key, on); drawOwn(); drawFirst(); f.querySelector(`[data-r="${r.key}"]`)?.focus({ preventScroll: true }); } }), r => have.has(r)));
  put(own, h('h3', {}, 'Own rights, on all islands'), !lock && others.length > 0 && select('Copy rights from another person', 'copy', [['', 'Choose a person'], ...others.map(x => [x.id, x.username])], '', { onchange: e => { const o = U.find(x => String(x.id) === e.target.value); if (!o) return; for (const { key } of D.all) if (app.can(key, 'all')) o.rights.includes(key) ? have.add(key) : have.delete(key); drawOwn(); drawFirst(); toast(`Copied from ${o.username}. Save to keep it.`); } }), ticks9, free9(), h('.note', {}, h('span', {}, 'You can only give rights that you have yourself. At least one person always keeps all rights.')));
  /* single ticks: C holds what differs from the groups, "right island" -> on or off */
  const C = new Map((u?.changes ?? []).map(c => [`${c.what} ${c.isle}`, c.give])), diffs = () => [...C].map(([k, give]) => { const [what, isle] = k.split(' '); return { what, isle: Number(isle), give }; }), In = () => G.filter(g => L.includes(g.id)), here = P => P.some(g => g.isles === null) ? D.I : D.I.filter(i => P.some(g => g.isles.includes(i.id)));
  let at = null, all9 = false, more = false; const has = (m, r, i) => { const s = m.get(r); return s === null || !!s?.has(i); };
  function drawSingle() {
    const P = In(), I = here(P), base = grants([], P), ok = i => I.some(x => x.id === i); single.hidden = !I.length; if (!I.length) return put(single); if (!ok(at)) at = (I.find(x => [...C.keys()].some(k => k.endsWith(' ' + x.id))) ?? I[0]).id;
    const m = ownTicks(base, diffs().filter(c => ok(c.isle))), name = who(), few = I.length <= 3, S = more ? I : I.filter((x, i) => i < 5 || x.id === at || [...C.keys()].some(k => k.endsWith(' ' + x.id)));
    const set = (r, on) => {
      const was = new Set(D.all.map(x => x.key).filter(k => has(m, k, at))), now = new Set(was); step(now, r, on, k => !D.by.get(k).whole);
      for (const { key, hidden, whole } of D.all) if (!hidden && !whole && was.has(key) !== now.has(key)) now.has(key) === has(base, key, at) ? C.delete(`${key} ${at}`) : C.set(`${key} ${at}`, now.has(key));
      touch(f); drawSingle(); drawFirst(); f.querySelector(`[data-r="${r}"]`)?.focus({ preventScroll: true });
    };
    const see = r => {
      const on = has(m, r.key, at), g = has(base, r.key, at), own9 = C.has(`${r.key} ${at}`) && on !== g; if (!all9 && !(r.under ? own9 : on || own9)) return null; if (r.whole) return { on, off: true, lock: !on, text: on ? 'From the group, for the whole app' : ONLY };
      const kids = all9 || r.under || !on ? [] : D.all.filter(x => x.under === r.key && has(m, x.key, at) && !C.has(`${x.key} ${at}`)).map(x => low(x.t));
      return { on, off: lock || !D.T.complete([r.key]).every(k => app.can(k, at)), text: (own9 ? g ? 'The group has it' : 'Not in the group' : g ? 'From the group' : all9 ? '' : 'Not in the group') + (kids.length ? `, with ${list(kids)}` : ''), tag: own9 && tag(`Only ${name}`, on ? 'gn' : 'rd9'), set: x => set(r.key, x) };
    }, rows = cards(see, r => has(m, r, at));
    put(single, h('h3', { dir: 'auto' }, u ? `Rights of ${name}` : 'Rights of this person'), I.length > 1 ? few ? h('.sg9.is9', { role: 'tablist' }, I.map(x => h('button' + (x.id === at ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(x.id === at), onclick: () => { at = x.id; drawSingle(); } }, x.name))) : h('.chs9', {}, S.map(x => h('button.ch9' + (x.id === at ? '.on' : ''), { type: 'button', 'aria-pressed': String(x.id === at), onclick: () => { at = x.id; drawSingle(); } }, x.name)), S.length < I.length && h('button.ch9', { type: 'button', onclick: () => { more = true; drawSingle(); } }, `${I.length - S.length} more`)) : h('p.sub', {}, `On ${I[0].name}`),
      rows.some(Boolean) ? rows : h('p.none', {}, 'Only what everyone sees.'), free9(), btn(all9 ? 'Show only what they have' : 'Show all buttons', null, () => { all9 = !all9; drawSingle(); }, '.soft'), diffs().some(c => ok(c.isle)) && !lock && btn('Same as the group again', 'undo', () => { C.clear(); touch(f); drawSingle(); drawFirst(); }, '.soft'));
  }
  /* limits for a day: own, or the highest of the groups. Only one of them is open at a time. */
  const V = { ...u?.day }, last = Object.fromEntries(KINDS.map(x => [x.k, u?.day?.[x.k] || null])); let at8 = u?.free ? 'search' : null;
  function drawDay() {
    const L = [...In(), ...D.X.filter(g => X.includes(g.id))], grp = k => Math.max(0, ...L.map(g => g.day[k] ?? 0)), many9 = n => n ? `${n} a day` : 'No limit', set = (k, n) => { if (n === null) delete V[k]; else V[k] = n; if (n) last[k] = n; touch(f); drawDay(); }, o = KINDS.find(x => x.k === at8), max = k => V[k] ?? grp(k), U9 = u?.used ?? {};
    put(day, o && [h('h3', {}, `${o.t} a day`), h('.card.dvl9', {}, radio('Same as the group', many9(grp(o.k)), V[o.k] === undefined, () => set(o.k, null), { lock, n: 'y' }), radio('Own limit', null, V[o.k] > 0, () => set(o.k, last[o.k] ?? (grp(o.k) || o.first)), { lock, n: 'y' }, stepper(V[o.k] || last[o.k] || grp(o.k) || o.first, n => set(o.k, n), lock, o.t)), radio('No limit', null, V[o.k] === 0, () => set(o.k, 0), { lock, n: 'y' }))],
      h('h3', {}, o ? 'Other limits' : 'Limits for a day'), card(KINDS.filter(x => x !== o).map(x => item(x.icon, x.t, V[x.k] === undefined ? `Same as the group, ${many9(grp(x.k)).toLowerCase()}` : V[x.k] ? `Own limit, ${many9(V[x.k])}` : 'Own rule: no limit', icon('next', 17), () => { at8 = x.k; drawDay(); }, x.c))),
      u && KINDS.some(x => max(x.k) || U9[x.k]) && [h('h3', {}, 'Today'), bars(Object.fromEntries(KINDS.filter(x => max(x.k) || U9[x.k]).map(x => [x.k, { used: max(x.k) ? Math.min(max(x.k), U9[x.k] ?? 0) : U9[x.k], max: max(x.k) }])))]);
  }
  /* the first page: own, or of the first group in the list that has one */
  let fp = u?.first ?? null, ownFp = fp && fp !== first.LAST ? fp : null; const fpBox = h('div');
  function drawFirst() {
    const P = In(), m = P.length ? ownTicks(grants([], P), diffs().filter(c => here(P).some(i => i.id === c.isle))) : grants([...have], []), L = firsts(r => m.has(r)), G1 = P.find(g => g.first), n = { lock, n: 'f' }, grp = opens(G1?.first ?? null, L), set = k => { fp = k; touch(f); drawFirst(); };
    const pick = () => { const dirty = f.dataset.t; first.choose({ list: L, now: ownFp, sub: `Only for ${who()}`, note: `Only buttons ${who()} has a tick for are here. Without the tick View opens instead.`, back: k => { if (k) { if (k !== fp || dirty) touch(f); fp = ownFp = k; } else if (dirty) touch(f); drawFirst(); fpBox.querySelector('input:checked')?.focus({ preventScroll: true }); } }); }, own = fp && fp !== first.LAST;
    put(fpBox, h('h3', {}, 'First page'), h('.card.dvl9', {}, P.length > 0 && radio('Same as the group', G1 ? P.length > 1 ? `${grp.t}, from ${G1.name}` : grp.t : grp.t, fp === null, () => set(null), n),
      radio('Own page', ownFp ? opens(ownFp, L).t : 'Choose one, only for this person', !!own, () => ownFp ? set(ownFp) : pick(), n, !lock && h('button.rb.x9', { type: 'button', 'aria-label': 'Choose the own page', onclick: e => { e.preventDefault(); pick(); } }, icon('next', 17))), radio('The page they used last', 'As it works without a choice', fp === first.LAST || fp === null && !P.length, () => set(P.length ? first.LAST : null), n)));
  }
  /* how many devices, and the ones that are signed in */
  let lim = u?.limit ?? null, X = [...u?.limitGroups ?? []], own9 = u?.limit || 2, few9 = true; const signed = u?.devices ?? [];
  function drawDev() {
    const grp = most(null, [...In(), ...D.X.filter(g => X.includes(g.id))]), max = lim ?? grp, set = n => { lim = n; if (n) own9 = n; touch(f); drawDev(); }, off = { lock, n: 'd' }, gone = over(signed, max), S = few9 ? signed.slice(0, 5) : signed;
    put(dev, h('h3', {}, 'How many devices'), h('.card.dvl9', {}, radio('Same as the group', grp ? many(grp, 'device', 'devices') : 'No limit set', lim === null, () => set(null), off), radio('Own limit', null, lim > 0, () => set(own9), off, steps(lim || own9, set, lock)), radio('No limit', null, lim === 0, () => set(0), off)), h('p.sub', {}, ONE),
      u && [h('h3', {}, 'Signed in now, ' + (max ? `${signed.length} of ${max}` : signed.length)), signed.length ? rows(S, lock ? null : id => out({ id }), gone) : h('p.none', {}, 'On no device.'), S.length < signed.length && btn(`${signed.length - S.length} more`, null, () => { few9 = false; drawDev(); }, '.soft'), !lock && signed.some(d => !d.here) && btn(signed.some(d => d.here) ? 'Sign out all other devices' : 'Sign out all devices', null, safe(async () => { if (await ask(`Sign out ${signed.some(d => d.here) ? 'all other devices' : 'all devices'} of ${u.username}?`, 'They show only what everyone sees, until someone signs in there again.', 'Sign out', 'Cancel', true)) await out({ all: true }); }), '.soft.redt')],
      D.X.some(g => !g.free) && [h('h3', {}, 'Groups with limits'), card(D.X.filter(g => !g.free).map(g => h('label.it.pk9', {}, h('i.t-blue', {}, icon('mobile', 20)), h('div', {}, h('b', { dir: 'auto' }, g.name), h('small', {}, saysLimits(g))), h('input.ck9', { type: 'checkbox', checked: X.includes(g.id), disabled: lock, 'aria-label': g.name, onchange: () => { X = X.includes(g.id) ? X.filter(i => i !== g.id) : [...X, g.id]; drawDev(); drawDay(); } }))))]);
  }
  const out = async b => { const r = await api('POST', `users/${u.id}/out`, b); signed.splice(0, signed.length, ...r.devices); drawDev(); toast('Signed out'); };
  /* groups */
  const flip = g => { L = L.includes(g.id) ? L.filter(i => i !== g.id) : [...L, g.id]; touch(f); draw(); }, info = g => [pic(g), h('div', {}, h('b', { dir: 'auto' }, g.name), h('small', {}, isles(g.isles)))];
  const pick = P => card(P.map(g => h('label.it.pk9', {}, info(g), h('input.ck9', { type: 'checkbox', checked: L.includes(g.id), disabled: !giv(g), 'aria-label': g.name, onchange: () => flip(g) }))));
  function draw() {
    const P = In(), Out = G.filter(g => !L.includes(g.id)), next = ownTicks(grants([], P), diffs().filter(c => here(P).some(i => i.id === c.isle)));
    put(top, !G.length ? !lock && [h('h3', {}, 'Group'), card(item('people', 'No groups yet', 'Make one to give rights on chosen islands', icon('next', 17), async () => { if (await leave()) group(null); }))]
      : !had.length ? [h('h3', {}, 'Group'), pick(G)]
      : [h('h3', {}, 'Groups'), P.length ? card(P.map(g => h('.it', {}, info(g), giv(g) && x9(`Take out of ${g.name}`, () => flip(g))))) : h('.note.warn', {}, icon('eye', 21), h('span', {}, 'In no group. They see only what everyone sees. The rights from before the groups do not come back.')), Out.length > 0 && !lock && (open ? pick(Out) : btn('Add to a group', 'plus', () => { open = true; draw(); }, '.soft'))]);
    const X = u && start.size && !(L.length === had.length && L.every(i => had.includes(i))) ? changes(start, L.length ? next : new Map()) : [];
    put(below, X.length > 0 && [h('h3', {}, `What changes for ${u.username}`), card(X.map(([i, t, c]) => h('.it.cg9', {}, h('span.' + c, {}, icon(i, 20)), h('div', {}, h('b', {}, t)))))], u?.own && u.rights.length > 0 && L.length > 0 && h('.note.good', {}, icon('lock', 21), h('span', {}, 'The old rights end here. Only the ticks of the group count.')));
    own.hidden = L.length > 0; own.hidden ? put(ticks9) : drawOwn(); drawSingle(); drawFirst(); drawDev(); drawDay();
  }
  const f = form(u ? 'Save' : 'Create account', async d => {
    const I = here(In()), g = L.length || had.length ? { groups: L, ...(L.length && { changes: diffs().filter(c => I.some(i => i.id === c.isle)) }) } : {}, r = L.length ? {} : { rights: [...have] }; await api(u ? 'PUT' : 'POST', u ? 'users/' + u.id : 'users', { username: d.get('username'), password: d.get('password'), active: d.get('active') !== 'no', limit: lim, first: fp, limitGroups: X, day: Object.fromEntries(KINDS.map(x => [x.k, V[x.k] ?? null])), ...g, ...r }); tab = u?.free && !L.length && !have.size ? 'free' : 'people'; if (u?.username === app.me().username) { clean(); return app.boot(); } await done();
  }, !u && [input('Username', 'username', '', { required: true, autocapitalize: 'none' }), input('First password', 'password', '', { type: 'password', autocomplete: 'new-password', required: true, minLength: 8 })], u?.free ? [day, dev, rest] : [fpBox, dev, top, below, single, own, day],
    u && [h('h3', {}, 'Account'), select('Account', 'active', [['yes', 'On'], ['no', 'Turned off']], u.active ? 'yes' : 'no'), input('New password (leave empty to keep the old one)', 'password', '', { type: 'password', autocomplete: 'new-password', minLength: 8 })]);
  f.addEventListener('input', () => { f.dataset.t = '1'; });
  if (u?.free) put(rest, btn('Give rights', 'key', () => put(rest, h('.note', {}, icon('people', 21), h('span', {}, 'With a right it is not a free account any more. The limits of the free accounts end.')), fpBox, top, below, single, own), '.soft'));
  draw(); saver(page(u ? u.username : 'New account', { back: () => { tab = u?.free ? 'free' : 'people'; show(); }, sub: u ? !u.active ? 'Turned off' : u.free ? !u.approved ? 'Free account, waiting for approval' : `Free account${u.registered ? `, registered ${on9(u.registered)}` : ''}` : boss(u) ? 'All rights, all islands' : had.map(i => G.find(g => g.id === i)?.name).filter(Boolean).join(', ') || 'No group' : 'The person chooses their own password at the first sign-in' }, lock && h('.note.warn', {}, icon('lock', 21), h('span', {}, 'This person has rights that you do not have, so you cannot change this account.')), f), f); if (lock) document.querySelector('.svb').remove();
}
