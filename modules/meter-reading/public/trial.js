// Settings, Test mode: the switch for everyone who reads, and the test readings.
import { h, icon, api, toast, card, item, tag, sw, btn, page, ask, safe, when, num, sees, app } from '../../kit.js';
import { R, WHY, loadMonth } from './read.js';
const many = n => `${num(n)} test ${n === 1 ? 'reading' : 'readings'}`;
export const trialPage = safe(async back => {
  const T = await api('GET', 'trial'), again = () => trialPage(back), fresh = async () => { if (R.month) await loadMonth().catch(() => {}); await again(); };
  const flip = safe(async (on, c) => { c.disabled = true; try { await api('PUT', 'trial', { on }); toast(on ? 'Test mode is on' : 'Test mode is off'); await fresh(); } catch (e) { c.checked = !on; c.disabled = false; throw e; } });
  page('Test mode', { back: typeof back === 'function' ? back : null, sub: 'Try the reading in the field' }, card(sw('Test mode', 'For everyone who reads. Nothing counts.', !!T.on, flip)), T.on && h('.note.warn', { role: 'status' }, icon('warn', 21), h('span', {}, `Test mode is on since ${when(T.on.since)}, by ${T.on.by}.`)),
    h('small.gh', {}, 'While it is on'), card(item('list', 'Every meter starts as To read', 'Also the ones that are already read'), item('eyeoff', 'No previous reading is shown', 'The real ones stay saved, only hidden'), item('lock', 'Test readings are kept apart', 'Never in the history, bills or Excel')), h('p.hn', {}, 'A phone without internet follows as soon as it is online and Reading is opened again.'),
    h('small.gh', {}, 'Test readings'), T.n ? card(app.can('meters') ? item('bolt', many(T.n), 'See them, with their photos', icon('next', 17), () => listOf(T, again)) : item('bolt', many(T.n), 'Kept until you delete them')) : h('p.none', {}, 'Nothing was read in test mode yet.'),
    T.any > 0 && btn('Delete the test readings', 'trash', safe(async () => { if (!await ask('Delete the test readings?', `${many(T.any)}, with the photos. Real readings are not touched.`, 'Delete', 'Keep them', true)) return; const r = await api('PUT', 'trial', { remove: true }); toast(`${many(r.removed)} deleted`); await fresh(); }), '.soft.redt'));
});
function listOf(T, back) {
  const say = x => x.kind === 'access' ? x.note || WHY[x.reason] : x.value != null ? num(x.value) + (x.back != null ? `, sent back ${num(x.back)}` : '') : 'Number is missing';
  page('Test readings', { back, sub: T.n > T.list.length ? `The newest ${num(T.list.length)} of ${num(T.n)}` : many(T.n) }, card(T.list.map(x => item(x.k === 'water' ? 'drop' : 'bolt', x.name, `${say(x)}. ${x.by}, ${when(x.at)}${x.why === 'From gallery' ? ', from gallery' : ''}`, x.photo ? icon('image', 19) : tag({ read: 'Done', photo: 'To confirm', access: 'No access' }[x.kind], { read: 'ok', photo: 'bl9', access: 'na9' }[x.kind]), x.photo ? () => sees('Photo of the meter', `/api/readings/${x.id}/photo`) : null, x.k === 'water' ? 'drop' : 'bolt'))));
}
