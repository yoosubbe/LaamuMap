// Every meter in one list: search and filters, one meter, moving it to another house, and on a computer a table for several at once.
import { h, put, icon, api, toast, form, input, sw, seg, select, tag, btn, closePage, clean, mayLeave, ask, safe, monthName, title, num, norm, find, M, app } from '../../kit.js';
import { loadMonth, touch } from './read.js';
import { loadMetered, numberPhoto, figures, kindName, tel } from './meters.js';
import { EDIT, MOVE, DELETE } from './parts.js';
import { scene, dock, go } from './scan.js';
const can = r => app.can(r), ic = m => m.kind === 'water' ? 'drop' : 'bolt', many = n => `${num(n)} ${n === 1 ? 'meter' : 'meters'}`, kind = m => m.kind === 'water' ? 'Water' : 'Electricity';
const TABS = [['all', 'All'], ['yes', 'With house'], ['no', 'No house'], ['off', 'Not on the map']], FIRST = 100;
let L = [], S = null; // L: every meter as the server gave it. S: what is searched, filtered and chosen.
const houseOf = m => m.a ? find(m.a) : null, place = m => { const u = houseOf(m); return !m.a ? 'no' : u && !u.loose ? 'yes' : 'off'; };
const shop = m => houseOf(m)?.b?.find(b => Number(b.id) === m.business), own = m => m.label && !/^(electricity|water)$/i.test(m.label) ? m.label : '';
const where = m => m.a ? [houseOf(m) ? title(houseOf(m)) : 'A house', shop(m) && (shop(m).en || shop(m).dv), own(m)].filter(Boolean).join(', ') : 'No house yet';
const load = async () => { L = (await api('GET', 'meters')).sort((a, b) => !!a.a - !!b.a || a.number.localeCompare(b.number, 'en', { numeric: true })); };
// After a change the map and the other lists follow.
const changed = async () => { clean(); await app.reload(); if (app.now() === 'meters') await loadMetered().catch(() => {}); else if (can('read') || can('check')) loadMonth().catch(() => {}); await load(); };

/* ---------- the list ---------- */
export const metersPage = safe(async () => { S = { tab: 'all', words: '', most: FIRST, picked: new Set() }; await load(); list(); });
const back = safe(async () => { await load(); list(); });
function list() {
  const wide = app.wide(), some = wide && (can(MOVE) || can(DELETE)), box = h('div'), foot = h('div'), flt = h('.flt9', { role: 'group', 'aria-label': 'Show' }), N = { all: L.length }; for (const m of L) N[place(m)] = (N[place(m)] ?? 0) + 1; const ids = new Set(L.map(m => m.id)); for (const id of S.picked) if (!ids.has(id)) S.picked.delete(id);
  const shown = () => { const k = norm(S.words); return L.filter(m => (S.tab === 'all' || place(m) === S.tab) && (!k || [m.number, m.sub, m.label, houseOf(m)?.en, houseOf(m)?.dv, houseOf(m)?.n, shop(m)?.en, shop(m)?.dv].some(t => t && norm(t).includes(k)))); };
  const mark = m => place(m) === 'no' ? h('em.na9', {}, 'No house') : place(m) === 'off' && tag('Not on the map', 'wn');
  const one = m => h('button.lin', { type: 'button', onclick: () => meterPage(m) }, h('i.' + ic(m), {}, icon(ic(m), 21)), h('div', {}, h('b', {}, m.number), h('small', { dir: 'auto' }, where(m))), mark(m));
  const act = (i, t, on, cls = '') => h('button.ac6' + cls, { type: 'button', title: t, 'aria-label': t, onclick: on }, icon(i, 19));
  const pick = (m, on) => { on ? S.picked.add(m.id) : S.picked.delete(m.id); draw(); };
  const tr = m => h('tr' + (S.picked.has(m.id) ? '.on' : ''), {}, some && h('td.ck6', {}, h('input', { type: 'checkbox', 'aria-label': `Choose ${m.number}`, checked: S.picked.has(m.id), onchange: e => pick(m, e.target.checked) })), h('td.ic6' + (m.kind === 'water' ? '.wt6' : ''), {}, icon(ic(m), 19)), h('td', {}, h('button.nr6', { type: 'button', onclick: () => meterPage(m) }, m.number)), h('td', { dir: 'auto' }, place(m) === 'no' ? mark(m) : [where(m), ' ', mark(m)]), h('td', {}, m.sub), h('td', {}, m.hid ? '' : m.v != null ? num(m.v) : 'None'),
    h('td.ac', {}, can(EDIT) && act('pen', `Edit ${m.number}`, () => editPage(m, list)), can(MOVE) && act('arrow', `Move ${m.number}`, () => movePage([m], list), '.mv6'), can(DELETE) && act('trash', `Delete ${m.number}`, () => remove([m]), '.del6')));
  const table = V => h('.card.tbl6', {}, h('table', {}, h('thead', {}, h('tr', {}, some && h('th.ck6', {}, h('input', { type: 'checkbox', 'aria-label': 'Choose all in this list', checked: V.length > 0 && V.every(m => S.picked.has(m.id)), onchange: e => { for (const m of V) e.target.checked ? S.picked.add(m.id) : S.picked.delete(m.id); draw(); } })), h('th'), h('th', {}, 'Meter number'), h('th', {}, 'House'), h('th', {}, 'Sub'), h('th', {}, 'Last reading'), h('th'))), h('tbody', {}, V.slice(0, S.most).map(tr))));
  const draw = () => {
    const V = shown(), P = L.filter(m => S.picked.has(m.id));
    put(flt, TABS.map(([k, t]) => h('button' + (k === S.tab ? '.on' : ''), { type: 'button', 'aria-pressed': String(k === S.tab), onclick: () => { S.tab = k; S.most = FIRST; draw(); } }, `${t} ${num(N[k] ?? 0)}`)));
    put(box, V.length ? wide ? table(V) : V.slice(0, S.most).map(one) : h('p.none', {}, S.words ? 'Nothing found.' : { all: 'No meters yet.', yes: 'No meter has a house yet.', no: 'Every meter has a house.', off: 'Every house is on the map.' }[S.tab]), V.length > S.most && btn(`Show ${num(Math.min(200, V.length - S.most))} more`, 'arrow', () => { S.most += 200; draw(); }, '.soft'));
    put(foot, P.length > 0 && h('.dok', {}, h('b.nm6', {}, `${num(P.length)} chosen`), h('button.link', { type: 'button', onclick: () => { S.picked.clear(); draw(); } }, 'Choose none'), can(MOVE) && go('Move to a house', () => movePage(P, list), 'arrow'), can(DELETE) && btn('Delete', 'trash', () => remove(P), '.soft.redt')));
  };
  const add = can('addmeters') && (wide ? btn('Add a meter', 'plus', () => addPage()) : h('button.add6', { type: 'button', 'aria-label': 'Add a meter', onclick: () => addPage() }, icon('plus', 22)));
  const say = 'Meter number, house or Sub', e = scene('Meters', { sub: many(L.length) }, !wide && add, h('.bar6', {}, h('.find', {}, icon('search', 18), h('input', { type: 'search', value: S.words, placeholder: say, 'aria-label': say, dir: 'auto', oninput: e => { S.words = e.target.value; S.most = FIRST; draw(); } })), wide && add), flt, box, foot);
  e.classList.add('all6'); foot.className = 'ft6'; draw();
}

/* ---------- one meter ---------- */
function meterPage(m) {
  const u = houseOf(m), again = () => meterPage(m), tile = (t, v) => h('.tile', {}, h('small', {}, t), h('b', { dir: 'auto' }, v)), line = (i, tone, t, s, on) => h('button.lin', { type: 'button', onclick: on }, h('i.' + tone, {}, icon(i, 21)), h('div', {}, h('b', {}, t), h('small', {}, s)));
  scene(m.number, { back, sub: [`${kind(m)} meter`, own(m)].filter(Boolean).join(', ') },
    h(u ? 'button.lin' : '.lin', u ? { type: 'button', onclick: () => app.openHouse(u) } : {}, h('i.gi', {}, icon('home', 21)), h('.hs6', {}, h('small', {}, 'House'), h('b', { dir: 'auto' }, u ? title(u) : m.a ? 'A house' : 'No house yet'), u && shop(m) && h('small', { dir: 'auto' }, `For ${shop(m).en || shop(m).dv}`)), u?.loose && tag('Not on the map', 'wn'), u && h('span.sh6', {}, 'Show')),
    h('.tiles', {}, tile(m.month ? `Last reading, ${monthName(m.month)}` : 'Last reading', m.hid ? 'Not on your list' : m.v != null ? num(m.v) : 'None'), tile('Sub', m.sub || 'None'), can('details') && tile('Contact number', m.phone ? h('a.mtl6', { href: 'tel:' + m.phone }, tel(m.phone)) : 'None'), m.kind !== 'water' && tile('Monthly fee', m.fee ? 'Yes' : 'No')),
    can(EDIT) && line('pen', 'gi', 'Edit', can('details') ? 'Number, contact number, Sub' : 'Number, Sub, name', () => editPage(m, again)),
    can(MOVE) && line('arrow', 'mv6', m.a ? 'Move to another house' : 'Move to a house', 'Its old readings go with it', () => movePage([m], again)),
    can(MOVE) && m.a && line('pinoff', 'bolt', 'Take off this house', 'It goes to "No house"', safe(async () => { if (!await ask('Take off this house?', `${m.number} goes to "No house". Its old readings stay with it.`, 'Take off', 'Cancel')) return; await api('PUT', 'meters/move', { ids: [m.id], to: null }); await changed(); toast('Taken off'); open(m.id); })),
    can(DELETE) && line('trash', 'del6', 'Delete', 'Old readings stay saved', () => remove([m])));
}
const open = id => { const m = L.find(x => x.id === id); m ? meterPage(m) : list(); };
const remove = safe(async P => {
  if (!await ask(P.length === 1 ? 'Delete this meter?' : `Delete ${num(P.length)} meters?`, P.length === 1 ? `${P[0].number}, ${where(P[0])}. Its old readings stay saved.` : 'They go off the list. Their old readings stay saved.', 'Delete', 'Keep', true)) return;
  await api('PUT', 'meters/delete', { ids: P.map(m => m.id) }); await changed(); toast(P.length === 1 ? 'Deleted' : `${many(P.length)} deleted`); list();
});

/* ---------- edit, and add ---------- */
const kinds = (now, on) => { let k = now; const e = seg([['electricity', 'Electricity', 'bolt'], ['water', 'Water', 'drop']], now, v => { k = v; [...e.children].forEach((b, i) => { const yes = (i ? 'water' : 'electricity') === v; b.classList.toggle('on', yes); b.setAttribute('aria-selected', String(yes)); }); on(v); e.dispatchEvent(new Event('input', { bubbles: true })); }); e.now = () => k; return e; };
const leave = to => async () => { if (await mayLeave()) { clean(); to(); } };
function fields(m) {
  const see = can('details'), number = input('Meter number', 'mn', m.number, { required: true, maxLength: 40, autocapitalize: 'characters' }), fee = sw('Monthly fee on this meter', 'Counted once for a house', m.fee ?? true, null, { name: 'mf' }), look = k => { fee.hidden = k === 'water'; number.querySelector('input').inputMode = figures(k, L) ? 'numeric' : 'text'; }, K = kinds(m.kind ?? 'electricity', look); look(K.now());
  return { K, number, fee, more: h('.two', {}, input('Sub', 'ms', m.sub, { inputMode: 'numeric', maxLength: 20 }), input('Name, such as First floor', 'ml', own(m), { maxLength: 80 })), phone: see && input('Contact number', 'mp', tel(m.phone), { type: 'tel', inputMode: 'tel', maxLength: 20 }), value: f => ({ kind: K.now(), number: f.get('mn'), sub: f.get('ms'), label: f.get('ml'), fee: K.now() !== 'water' && !!f.get('mf'), ...(see && { phone: f.get('mp') }) }) };
}
function editPage(m, to) {
  const F = fields(m), B = houseOf(m)?.b ?? [], whom = B.length > 0 && select('This meter is for', 'mb', [['', 'The house'], ...B.map(b => [String(b.id), b.en || b.dv])], String(m.business ?? ''));
  const f = form('Save', async f => { await api('PUT', 'meters/' + m.id, { ...F.value(f), ...(whom && { business: Number(f.get('mb')) || null }) }); await changed(); toast('Saved'); to === list ? list() : open(m.id); }, F.K, F.number, F.phone, F.more, whom, F.fee);
  f.lastChild.prepend(icon('check')); scene(`Edit ${m.number}`, { back: leave(to), sub: where(m) }, f); clean();
}
// D keeps what was typed while the house is chosen.
function addPage(D = { kind: 'electricity' }) {
  const F = fields(D), cam = touch() && numberPhoto(F.number), keep = () => { const v = F.value(new FormData(f)); Object.assign(D, v); clean(); };
  const f = form('Save', async f => { const v = F.value(f), r = D.u ? await api('POST', `address/${D.u.id}/meters`, { meters: [v] }) : await api('POST', 'meters', v); await changed(); toast('Meter added'); open(r.ids[0]); }, cam && [cam.file, cam.shot], F.K, F.number, cam && cam.box,
    h('button.lin', { type: 'button', onclick: () => { keep(); housePage({ name: 'Choose the house', sub: 'For the new meter', at: D.u, yes: u => `Choose ${title(u)}`, back: () => addPage(D), save: u => { D.u = u; addPage(D); } }); } }, h('i.gi', {}, icon('home', 21)), h('.hs6', {}, h('small', {}, 'House'), h('b', { dir: 'auto' }, D.u ? title(D.u) : 'No house yet')), h('span.sh6', {}, D.u ? 'Change' : 'Choose')), D.u && h('button.link', { type: 'button', onclick: () => { keep(); D.u = null; addPage(D); } }, 'Add it without a house'), F.phone, F.more, F.fee);
  f.lastChild.prepend(icon('check')); scene('Add a meter', { back: leave(list), sub: 'The house can come later' }, f); clean(); if (app.wide() && !D.number) F.number.querySelector('input').focus();
}

/* ---------- to which house ---------- */
function movePage(P, to) {
  const one = P.length === 1, from = new Set(P.map(m => m.a)), same = from.size === 1 ? P[0].a : null;
  housePage({ name: one ? `Move ${P[0].number}` : `Move ${many(P.length)}`, sub: one || same ? P[0].a ? `From ${houseOf(P[0]) ? title(houseOf(P[0])) : 'a house'}` : 'It has no house yet' : 'To one house', not: same, yes: u => `Move to ${title(u)}`, back: to,
    save: safe(async u => { await api('PUT', 'meters/move', { ids: P.map(m => m.id), to: u.id }); await changed(); S.picked.clear(); toast(`Moved to ${title(u)}`); one && to !== list ? open(P[0].id) : list(); }) });
}
// o: { name, sub, at: chosen already, not: the house it is in, yes: the words on the button, back, save }
function housePage(o, words = '') {
  let at = o.at ?? null, q = words; const box = h('div'), foot = h('div'), by = new Map(); for (const m of L) if (m.a) by.set(m.a, [...by.get(m.a) ?? [], m]);
  const has = u => { const V = by.get(u.id) ?? [], e = V.filter(m => m.kind !== 'water').length, w = V.length - e; return [e && `${e} electricity ${e === 1 ? 'meter' : 'meters'}`, w && `${w} water ${w === 1 ? 'meter' : 'meters'}`].filter(Boolean).join(', ') || 'No meters yet'; }, all = [...M.units, ...M.loose.values()];
  const names = u => [u.en, u.dv, u.n, ...(u.b ?? []).flatMap(b => [b.en, b.dv])].filter(Boolean).map(norm), hits = () => { const k = norm(q); return !k ? [] : all.filter(u => u.id !== o.not && names(u).some(t => t.includes(k))).map(u => [Math.min(...names(u).map(t => t === k ? 0 : t.startsWith(k) ? 1 : 2)), u]).sort((a, b) => a[0] - b[0] || title(a[1]).localeCompare(title(b[1]), 'en', { numeric: true })).map(x => x[1]); };
  const line = u => { const on = u.id === at?.id; return h('button.lin.opt9' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': String(on), onclick: () => { at = u; draw(); } }, h('i.gi', {}, icon('home', 21)), h('div', {}, h('b', { dir: 'auto' }, title(u)), h('small', {}, [has(u), u.loose && 'not on the map yet'].filter(Boolean).join(', '))), h('span.rad', {}, icon('check', 16))); };
  const draw = () => { const V = hits(); put(box, h('.ops9', {}, at && !V.slice(0, 30).some(u => u.id === at.id) && line(at), V.slice(0, 30).map(line)), V.length > 30 && h('p.none', {}, `${num(V.length - 30)} more. Type more of the name.`), !V.length && (norm(q) ? h('p.none', {}, 'Nothing found.') : !at && h('p.hn', {}, 'Type the name of the house, or tap it on the map.'))); put(foot, at && dock(go(o.yes(at), () => o.save(at)))); };
  const i = h('input', { type: 'search', value: q, placeholder: 'Search the house', 'aria-label': 'Search the house', dir: 'auto', oninput: () => { q = i.value; draw(); } });
  const map = () => app.pickOne('Tap the new house of the meter', u => u.biz ? 'Tap the house, not the business' : u.id === o.not ? 'The meter is in this house already' : '', u => housePage({ ...o, at: u }), () => housePage({ ...o, at }, q));
  scene(o.name, { back: o.back, sub: o.sub }, h('.find', {}, icon('search', 18), i), box, btn('Choose on the map', 'map', map, '.soft'), foot); foot.className = 'ft6'; draw(); if (app.wide()) i.focus();
}
