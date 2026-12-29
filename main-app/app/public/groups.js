// People and rights: the people, and the groups the owner makes. A group has a name, islands, ticks and people.
// The server checks everything again (groups.js there). This file only shows it, and says before Save what somebody keeps and loses.
import { h, put, icon, toast, api, safe, ask, form, input, select, card, item, tag, sw, btn, page, clean } from './ui.js';
import { M } from './map.js';
import { app } from './mods.js';
const wide = () => innerWidth >= 900, ALL = 'All islands', low = s => s[0].toLowerCase() + s.slice(1), up = s => s[0].toUpperCase() + s.slice(1), many = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const title = r => r.see ? up(r.name.replace(/^See (?=\S)/, '')) : r.name, list = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L.at(-1);

/* ---------- what there is ---------- */
let D = null, tab = 'people';
const load = async () => {
  for (let i = 0; i < 40 && !M.islands.length; i++) await new Promise(r => setTimeout(r, 150)); // a slow phone: the map brings the islands
  const [U, R, G] = await Promise.all([api('GET', 'users'), api('GET', 'rights'), api('GET', 'groups')]), on = R.filter(g => !g.off), all = on.flatMap(g => g.rights);
  // The most used islands first: where a group is already, then as on the map.
  const I = [...M.islands].sort((a, b) => G.filter(g => g.isles?.includes(b.id)).length - G.filter(g => g.isles?.includes(a.id)).length);
  return D = { U, G, on, all, by: new Map(all.map(r => [r.key, r])), I, need: Object.fromEntries(all.filter(r => r.needs).map(r => [r.key, r.needs])) };
};
const isle = i => D.I.find(x => x.id === i)?.name ?? 'An island', isles = L => L === null ? ALL : L.length > 4 ? `${L.slice(0, 3).map(isle).join(', ')} and ${L.length - 3} more` : L.map(isle).join(', ');
// Where every right counts. null is all islands, as on the server.
const grants = (own, G) => { const m = new Map(), add = (r, s) => { const w = m.get(r); if (!D.by.has(r) || w === null) return; m.set(r, s === null ? null : new Set([...w ?? [], ...s])); }; for (const r of own) add(r, null); for (const g of G) for (const r of g.rights) if (g.isles === null || !D.by.get(r)?.whole) add(r, g.isles); return m; };
const of = u => grants(u.own ? u.rights : [], u.groups.map(id => D.G.find(g => g.id === id)).filter(Boolean)), mine = g => [...g].every(([r, s]) => s === null ? app.can(r, 'all') : [...s].every(i => app.can(r, i)));
const boss = u => u.active && D.all.every(r => of(u).get(r.key) === null);
// Adds and takes away with what belongs together.
const step = (have, r, on) => { if (on === have.has(r)) return; on ? have.add(r) : have.delete(r); if (on) for (const n of D.need[r] ?? []) step(have, n, true); else for (const k in D.need) if (D.need[k].includes(r)) step(have, k, false); };
const same = (a, b) => a === b || !!a && !!b && a.size === b.size && [...a].every(x => b.has(x));
const names = L => { const N = L.map(k => title(D.by.get(k))).map((t, i) => i ? low(t) : t); return N.length > 6 ? `${N.slice(0, 5).join(', ')} and ${N.length - 5} more` : list(N); };
// What changes when the rights go from a to b: [[icon, text, class]].
function changes(a, b) {
  const out = [], put = (word, L, ic, cls) => { const S = []; for (const [r, s, t] of L) { const x = S.find(x => same(x.s, s) && x.t === t); x ? x.r.push(r) : S.push({ s, t, r: [r] }); } for (const x of S) out.push([ic, `${word}: ${low(names(x.r))}${x.t ?? (x.s === null ? '' : ' in ' + list([...x.s].map(isle)))}`, cls]); };
  const keep = [], lose = [], gain = [], K = new Set([...a.keys(), ...b.keys()]);
  for (const r of D.all.map(r => r.key).filter(r => K.has(r))) {
    const x = a.get(r), y = b.get(r), h = s => s === null ? 'all' : [...s]; if (x === undefined) { gain.push([r, y]); continue; } if (y === undefined) { lose.push([r, null]); continue; }
    keep.push([r, x === null ? y : y === null ? x : new Set(h(x).filter(i => y.has(i)))]); if (keep.at(-1)[1]?.size === 0) keep.pop();
    if (y !== null && (x === null || h(x).some(i => !y.has(i)))) lose.push([r, null, x === null ? ` on all other islands` : ' on ' + list(h(x).filter(i => !y.has(i)).map(isle))]);
    if (x !== null && (y === null || h(y).some(i => !x.has(i)))) gain.push([r, y === null ? null : new Set(h(y).filter(i => !x.has(i)))]);
  }
  put('Keeps', keep, 'check', 'yes9'); put('New', gain, 'plus', 'yes9'); put('Loses', lose, 'x', 'ls9'); return out;
}
// The look of a group comes from its ticks.
const face = g => { if (g.rights.some(r => D.by.get(r)?.whole)) return ['set', 'gn']; const L = D.on.map((o, i) => [o, i, o.rights.filter(r => g.rights.includes(r.key)).length]).filter(x => x[0].module && x[2]).sort((a, b) => b[2] / b[0].rights.length - a[2] / a[0].rights.length)[0]; return L ? [L[0].icon, L[0].id === 'meter-reading' ? 'bolt' : L[0].id === 'cables' ? 'drop' : 'gi'] : ['gov', 'gi']; };
const pic = g => { const [i, c] = face(g); return h('i.' + c, {}, icon(i, 20)); }, av = u => h('i.av' + (u.active ? '' : '.no'), {}, u.username[0].toUpperCase());
const x9 = (t, on) => h('button.rb.x9', { type: 'button', 'aria-label': t, title: t, onclick: on }, icon('x', 18));
// Save stands on top and stays in sight.
const saver = (P, f) => { const b = f.querySelector('button[type=submit]'); f.id = 'gf9'; b.setAttribute('form', 'gf9'); P.prepend(h('.svb', {}, b)); f.classList.add('sv9'); return P; };
const touch = f => f?.dispatchEvent(new Event('input'));

/* ---------- the page ---------- */
export const people = safe(async () => { await load(); show(); });
function show(t = tab) {
  tab = t; const n = D.G.length, P = page('People and rights', `${many(D.U.length, 'person', 'people')}, ${n ? many(n, 'group', 'groups') : 'no groups yet'}`,
    h('.seg.sg9', { role: 'tablist' }, [['people', 'People'], ['groups', 'Groups']].map(([k, s]) => h('button' + (k === t ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(k === t), onclick: async () => { if (k !== tab && await leave()) show(k); } }, s))), t === 'people' ? peopleTab() : wide() && n ? table() : groupsTab());
  if (t === 'groups' && wide() && n) { P.classList.add('wide9'); saver(P, P.querySelector('form')); }
}
const leave = async () => (await import('./ui.js')).mayLeave();
function peopleTab() {
  const { U } = D, box = h('.card'), full = D.all.length; let words = '';
  const say = u => { if (!u.active) return 'Turned off'; if (boss(u)) return 'All rights, all islands'; if (u.own) return u.rights.length ? 'Own rights, all islands' : 'Map and search'; return u.groups.map(i => D.G.find(g => g.id === i)?.name).filter(Boolean).join(', ') || 'Only what everyone sees'; };
  const draw = () => { const L = U.filter(u => u.username.toLowerCase().includes(words)); put(box, L.map(u => h('button.it', { type: 'button', onclick: () => person(u) }, av(u), h('div', {}, h('b', {}, u.username), h('small', {}, say(u)), u.active && u.waiting && h('small', {}, 'Has not chosen a password yet')), u.active && !u.groups.length && !boss(u) && tag('No group', 'wn'), icon('next', 17))), !L.length && h('p.none', {}, 'Nobody found.')); }; draw();
  return [!U.some(u => u.groups.length) && h('.note.warn', {}, icon('people', 21), h('span', {}, h('b', {}, 'Nobody is in a group yet. '), 'Their rights count on all islands, as before.')), U.length > 6 && h('.find', {}, icon('search', 18), h('input', { type: 'search', placeholder: 'Search a person', 'aria-label': 'Search a person', oninput: e => { words = e.target.value.trim().toLowerCase(); draw(); } })), box, btn('Add a person', 'plus', () => person(null), '.soft')];
}
const everyone = () => h('.it', {}, h('i.gi', {}, icon('user', 20)), h('div', {}, h('b', {}, 'Everyone, not signed in'), h('small', {}, 'Never sees house details, on any island')), icon('lock', 19));
function groupsTab() {
  return [!D.G.length && h('.note', {}, icon('people', 21), h('span', {}, 'A group is for people who do the same work. You choose its islands, and what they may see and do there.')), D.G.length > 0 && card(D.G.map(g => h('button.it', { type: 'button', onclick: () => group(g) }, pic(g), h('div', {}, h('b', { dir: 'auto' }, g.name), h('small', {}, `${isles(g.isles)}. ${many(g.people.length, 'person', 'people')}`)), icon('next', 17)))), btn('Add a group', 'plus', () => group(null), '.soft'), h('.gap'), card(everyone())];
}

/* ---------- all ticks on one page, for a computer ---------- */
const body = g => ({ name: g.name, isles: g.isles, rights: [...g.rights], people: g.people });
function table() {
  const H = D.G.map(g => ({ g, have: new Set(g.rights), lock: !mine(grants([], [g])) })), boxes = [];
  const sync = () => { for (const [e, x, r] of boxes) e.checked = x.have.has(r); };
  const cell = (x, r) => { const e = h('input.ck9', { type: 'checkbox', checked: x.have.has(r.key), 'aria-label': `${title(r)}, ${x.g.name}`, disabled: x.lock || r.whole && x.g.isles !== null || !(x.g.isles === null ? app.can(r.key, 'all') : x.g.isles.every(i => app.can(r.key, i))), title: r.whole && x.g.isles !== null ? 'Only for a group with all islands' : null, onchange: () => { step(x.have, r.key, e.checked); sync(); } }); boxes.push([e, x, r.key]); return h('td', {}, e); };
  const lockd = () => h('td.ev9', {}, h('span.lk9', { title: 'Always closed' }, icon('lock', 15))), rows = L => L.map(r => h('tr', {}, h('th', { scope: 'row' }, title(r)), lockd(), H.map(x => cell(x, r)))), head = t => h('tr.hd9', {}, h('th', { colSpan: 2 + H.length }, t)), yes = () => h('input.ck9', { type: 'checkbox', checked: true, disabled: true, 'aria-label': 'Always' });
  const f = form('Save', async () => { for (const x of H) if (!same(x.have, new Set(x.g.rights))) { await api('PUT', 'groups/' + x.g.id, { ...body(x.g), rights: [...x.have] }); x.g.rights = [...x.have]; } await done(); },
    h('.card.tb9', {}, h('table', {}, h('thead', {}, h('tr', {}, h('td'), h('th.ev9', { scope: 'col' }, 'Everyone, not signed in', h('small', {}, 'All open islands')), H.map(({ g }) => h('th', { scope: 'col' }, h('button', { type: 'button', title: 'Open this group', onclick: async () => { if (await leave()) group(g); } }, h('b', { dir: 'auto' }, g.name), h('small', {}, isles(g.isles)), h('small', {}, many(g.people.length, 'person', 'people'))))))),
      h('tbody', {}, head('What they see'), h('tr', {}, h('th', { scope: 'row' }, 'House names, roads, directions'), h('td.ev9', {}, yes()), H.map(() => h('td', {}, yes()))), rows(D.all.filter(r => r.see)), head('What they do'), rows(D.all.filter(r => !r.see))))),
    h('p.sub.lk8', {}, h('span.lk9', {}, icon('lock', 15)), 'Always closed. Nobody can open this for people who are not signed in.'));
  return [f, btn('Add a group', 'plus', () => leave().then(y => y && group(null)), '.soft')];
}
// Whoever changes their own rights gets a new start.
const done = async () => { clean(); const was = JSON.stringify([app.me().rights, app.me().at]), me = (await api('GET', 'state').catch(() => null))?.me; if (me && JSON.stringify([me.rights, me.at]) !== was) return app.boot(); await people(); toast('Saved'); };

/* ---------- one group ---------- */
function group(g) {
  const v = { isles: g ? g.isles && [...g.isles] : [], have: new Set(g?.rights ?? []), people: [...g?.people ?? []] }, lock = !!g && !mine(grants([], [g])), chips = h('.chs9'), see = h('.card'), work = h('.card'), who = h('div'), note = h('div'); let more = false, adding = false, words = '';
  const now = () => ({ id: g?.id ?? 0, isles: v.isles, rights: [...v.have] });
  const may = r => !lock && !(r.whole && v.isles !== null) && (v.isles === null ? app.can(r.key, 'all') : v.isles.every(i => app.can(r.key, i)));
  const tick = r => h('label.tk9', {}, h('div', {}, h('b', {}, title(r)), h('small', {}, r.whole && v.isles !== null ? 'Only for a group with all islands' : r.text)), h('input.ck9', { type: 'checkbox', checked: v.have.has(r.key), disabled: !may(r), 'data-r': r.key, onchange: e => { step(v.have, r.key, e.target.checked); draw(); f.querySelector(`[data-r="${r.key}"]`)?.focus({ preventScroll: true }); } }));
  const draw = () => {
    const chip = (t, on, f) => h('button.ch9' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': String(on), disabled: lock, onclick: () => { f(); touch(chips.closest('form')); draw(); } }, on && icon('check', 15), t), L = D.I.filter((x, i) => more || i < 4 || v.isles?.includes(x.id)), n = D.I.length - L.length;
    put(chips, chip(ALL, v.isles === null, () => { v.isles = v.isles === null ? [] : null; if (v.isles) for (const r of D.all) if (r.whole) step(v.have, r.key, false); }), L.map(x => chip(x.name, !!v.isles?.includes(x.id), () => { if (v.isles === null) { v.isles = []; for (const r of D.all) if (r.whole) step(v.have, r.key, false); } v.isles = v.isles.includes(x.id) ? v.isles.filter(i => i !== x.id) : [...v.isles, x.id]; })), n > 0 && h('button.ch9', { type: 'button', onclick: () => { more = true; draw(); } }, `${n} more`));
    put(note, h('.note.good', {}, icon(v.isles === null ? 'globe' : 'lock', 21), h('span', {}, v.isles === null ? 'The ticks count on every island, also on islands you add later.' : 'On all other islands they see only what everyone sees.')));
    put(see, D.all.filter(r => r.see).map(tick)); put(work, D.all.filter(r => !r.see).map(tick)); drawWho();
  };
  const lost = u => { const a = of(u), rest = D.G.filter(x => x.id !== g?.id && u.groups.includes(x.id)), b = grants([], [...rest, now()]); return changes(a, b).filter(c => c[2] === 'ls9').map(c => c[1]); };
  const drawWho = () => {
    const P = v.people.map(id => D.U.find(u => u.id === id)).filter(Boolean), sub = u => { const o = u.groups.filter(i => i !== g?.id).map(i => D.G.find(x => x.id === i)?.name).filter(Boolean); return o.length ? 'Also in ' + list(o) : 'Only this group'; };
    const free = D.U.filter(u => u.active && !v.people.includes(u.id) && mine(of(u)) && u.username.toLowerCase().includes(words));
    put(who, P.length > 0 && card(P.map(u => h('.it', {}, av(u), h('div', {}, h('b', {}, u.username), h('small', {}, sub(u)), !g?.people.includes(u.id) && (L => L.length ? L.map(t => h('small.ls9', {}, t)) : u.own && u.rights.length > 0 && h('small', {}, 'Keeps all rights they have now'))(lost(u))), !lock && x9(`Take ${u.username} out`, () => { v.people = v.people.filter(i => i !== u.id); touch(f); drawWho(); })))),
      P.some(u => u.own && u.rights.length) && h('.note.good', {}, icon('lock', 21), h('span', {}, 'The old rights end here. Only the ticks of the group count.')),
      adding ? card(D.U.length > 6 && h('.find.fi9', {}, icon('search', 18), h('input', { type: 'search', placeholder: 'Search a person', 'aria-label': 'Search a person', value: words, oninput: e => { e.stopPropagation(); words = e.target.value.trim().toLowerCase(); drawWho(); const i = who.querySelector('input'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } })), free.map(u => h('button.it', { type: 'button', onclick: () => { v.people.push(u.id); words = ''; touch(f); drawWho(); } }, av(u), h('div', {}, h('b', {}, u.username), h('small', {}, boss(u) ? 'All rights, all islands' : u.own ? u.rights.length ? 'Own rights, all islands' : 'Map and search' : u.groups.map(i => D.G.find(x => x.id === i)?.name).join(', ') || 'No group')), icon('plus', 18))), !free.length && h('p.none', {}, 'Nobody else to add.')) : !lock && btn('Add people', 'plus', () => { adding = true; drawWho(); }, '.soft'));
  };
  const f = form(g ? 'Save' : 'Add', async d => {
    const b = { name: d.get('name'), isles: v.isles, rights: [...v.have], people: v.people }; if (!v.have.size && !await ask('Save without a tick?', 'The people of this group see only what everyone sees.', 'Save')) return;
    await api(g ? 'PUT' : 'POST', g ? 'groups/' + g.id : 'groups', b); tab = 'groups'; await done();
  }, lock && h('.note.warn', {}, icon('lock', 21), h('span', {}, 'This group has rights that you do not have, so you cannot change it.')), input('Name of the group', 'name', g?.name, { required: true, maxLength: 40, disabled: lock, placeholder: 'For example: Fonadhoo office' }), h('h3', {}, 'On these islands'), chips, note, h('h3', {}, 'They can see'), see, h('h3', {}, 'They can do'), work, h('h3', {}, 'People in this group'), who,
    g && !lock && btn('Remove this group', null, safe(async () => { const P = D.U.filter(u => v.people.includes(u.id) && u.groups.length < 2); if (await ask(`Remove ${g.name}?`, P.length ? `${list(P.map(u => u.username))} will see only what everyone sees, until you put them in another group.` : 'Nobody loses anything.', 'Remove', 'Cancel', true)) { await api('PUT', 'groups/' + g.id, { remove: true }); tab = 'groups'; await done(); } }), '.soft.redt'));
  draw(); saver(page(g ? g.name : 'New group', { back: () => { tab = 'groups'; show(); }, sub: g ? many(g.people.length, 'person', 'people') : 'You choose the name, the islands and the ticks' }, f), f); if (lock) document.querySelector('.svb').remove();
}

/* ---------- one person ---------- */
function person(u) {
  const { U, G } = D, start = u ? of(u) : new Map(), had = u?.groups ?? [], have = new Set(u?.own ? u.rights : []), lock = !!u && !mine(start), top = h('div'), below = h('div'), own = h('div'), counts = [], boxes = {}; let L = [...had], open = !had.length;
  const giv = g => !lock && mine(grants([], [g]));
  /* own rights, as before there were groups */
  const count = () => counts.forEach(([e, g]) => { const n = g.rights.filter(r => have.has(r.key)).length; e.textContent = `${n} of ${g.rights.length}`; e.className = n ? 'ok' : 'td'; }), sync = () => { for (const r in boxes) boxes[r].checked = have.has(r); count(); }, set = (r, on) => { step(have, r, on); sync(); };
  const folds = D.on.map((g, i) => { const n = h('em.td'); counts.push([n, g]); return h('details.fold', { open: u?.own ? g.rights.some(r => have.has(r.key)) : i === 0 && !G.length }, h('summary', {}, icon(g.icon, 21), h('b', {}, g.name), n, icon('chev', 17)), g.rights.map(r => { const s = sw(r.name, r.text, have.has(r.key), on => set(r.key, on), { disabled: lock || !app.can(r.key, 'all'), 'data-r': r.key }); boxes[r.key] = s.querySelector('input'); return s; })); }); count();
  const others = U.filter(x => x !== u && x.active && x.own && x.rights.length);
  put(own, h('h3', {}, 'Own rights, on all islands'), !lock && others.length > 0 && select('Copy rights from another person', 'copy', [['', 'Choose a person'], ...others.map(x => [x.id, x.username])], '', { onchange: e => { const o = U.find(x => String(x.id) === e.target.value); if (!o) return; for (const { key } of D.all) if (app.can(key, 'all')) set(key, false); for (const { key } of D.all) if (app.can(key, 'all') && o.rights.includes(key)) set(key, true); toast(`Copied from ${o.username}. Save to keep it.`); } }), h('.gap'), card(sw('See map and search', 'Everyone who signs in', true, null, { disabled: true })), folds, h('.note', {}, h('span', {}, 'You can only give rights that you have yourself. At least one person always keeps all rights.')));
  /* groups */
  const flip = g => { L = L.includes(g.id) ? L.filter(i => i !== g.id) : [...L, g.id]; touch(f); draw(); }, info = g => [pic(g), h('div', {}, h('b', { dir: 'auto' }, g.name), h('small', {}, isles(g.isles)))];
  const pick = P => card(P.map(g => h('label.it.pk9', {}, info(g), h('input.ck9', { type: 'checkbox', checked: L.includes(g.id), disabled: !giv(g), 'aria-label': g.name, onchange: () => flip(g) }))));
  function draw() {
    const In = G.filter(g => L.includes(g.id)), Out = G.filter(g => !L.includes(g.id)), next = grants([], In);
    put(top, !G.length ? !lock && [h('h3', {}, 'Group'), card(item('people', 'No groups yet', 'Make one to give rights on chosen islands', icon('next', 17), async () => { if (await leave()) group(null); }))]
      : !had.length ? [h('h3', {}, 'Group'), pick(G)]
      : [h('h3', {}, 'Groups'), In.length ? card(In.map(g => h('.it', {}, info(g), giv(g) && x9(`Take out of ${g.name}`, () => flip(g))))) : h('.note.warn', {}, icon('eye', 21), h('span', {}, 'In no group. They see only what everyone sees. The rights from before the groups do not come back.')), Out.length > 0 && !lock && (open ? pick(Out) : btn('Add to a group', 'plus', () => { open = true; draw(); }, '.soft'))]);
    const C = u && start.size && !(L.length === had.length && L.every(i => had.includes(i))) ? changes(start, L.length ? next : grants([], [])) : [];
    put(below, C.length > 0 && [h('h3', {}, `What changes for ${u.username}`), card(C.map(([i, t, c]) => h('.it.cg9', {}, h('span.' + c, {}, icon(i, 20)), h('div', {}, h('b', {}, t)))))], u?.own && u.rights.length > 0 && L.length > 0 && h('.note.good', {}, icon('lock', 21), h('span', {}, 'The old rights end here. Only the ticks of the group count.')), L.length > 0 && [h('h3', {}, 'Together that is'), together(next)]);
    own.hidden = L.length > 0;
  }
  const f = form(u ? 'Save' : 'Create account', async d => {
    const g = L.length || had.length ? { groups: L } : {}, r = L.length ? {} : { rights: [...have] }; await api(u ? 'PUT' : 'POST', u ? 'users/' + u.id : 'users', { username: d.get('username'), password: d.get('password'), active: d.get('active') !== 'no', ...g, ...r }); tab = 'people'; if (u?.username === app.me().username) { clean(); return app.boot(); } await done();
  }, !u && [input('Username', 'username', '', { required: true, autocapitalize: 'none' }), input('First password', 'password', '', { type: 'password', autocomplete: 'new-password', required: true, minLength: 8 })], top, below, own,
    u && [h('h3', {}, 'Account'), select('Account', 'active', [['yes', 'On'], ['no', 'Turned off']], u.active ? 'yes' : 'no'), input('New password (leave empty to keep the old one)', 'password', '', { type: 'password', autocomplete: 'new-password', minLength: 8 })]);
  draw(); saver(page(u ? u.username : 'New account', { back: () => { tab = 'people'; show(); }, sub: u ? !u.active ? 'Turned off' : boss(u) ? 'All rights, all islands' : had.length ? many(had.length, 'group', 'groups') : 'No group' : 'The person chooses their own password at the first sign-in' }, lock && h('.note.warn', {}, icon('lock', 21), h('span', {}, 'This person has rights that you do not have, so you cannot change this account.')), f), f); if (lock) document.querySelector('.svb').remove();
}
// What somebody can see and do on each island, all groups together.
function together(m) {
  const every = [...m].filter(([, s]) => s === null).map(([r]) => r), on = D.I.map(i => [i, D.all.filter(r => { const s = m.get(r.key); return s === null || s?.has(i.id); }).map(r => r.key)]).filter(x => x[1].length > every.length), G = [];
  for (const [i, r] of on) { const g = G.find(x => x.r.join() === r.join()); g ? g.i.push(i.name) : G.push({ r, i: [i.name] }); }
  const line = (cls, t, s) => h('.it', {}, h('i.' + cls, {}, icon('map', 20)), h('div', {}, h('b', {}, t), h('small', {}, s))), say = r => r.length ? up(r.map(k => low(title(D.by.get(k)))).join(', ')) : 'The same as everyone';
  return card(G.map(g => line('gn', list(g.i), say(g.r))), line(every.length ? 'gn' : 'gi', G.length ? 'All other islands' : ALL, say(every)));
}
