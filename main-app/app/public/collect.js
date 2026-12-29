// "Collect map data": where no map is, the app draws the road someone drives. Where a map is, it only checks how well it fits.
// A drive around a block draws the block too. It writes down the drive only while this is open and started.
// Blocks stay beside the map. Roads are for everyone, so nothing is saved before the page "What this drive found".
import { lifted, $, h, put, icon, api, toast, card, item, sw, row, tag, btn, ask, safe, page, closePage, num, when, store } from './ui.js';
import { openAt, openRoad, easy, M, view, kick, toScreen, toMap, show, boxOf, leading, wider } from './map.js';
import { okPlace, distance, fromLl, toLl, metresPerUnit } from './geo.js';
import { G } from './layers.js';
import { come, unfollow } from './turn.js';
import { sift, known, sides, plotNear } from './drive.js';
import { roadPin } from './areas.js';
import { trace, inset, longOf, tangled } from './block.js';
import { able, exact, HELP } from './where.js';
const ROAD = 6, KEEP = 'drive', TAIL = 'drive-end', RAD = Math.PI / 180;
// step: home, drive, pause, edit. T: the drive. C: the corners. All of it in latitude and longitude.
// K: for every place of the drive, if a map is there ('map', 'road', 'open' or 'new').
let X = null, L = [], R = [], D = [], ask9 = 0, lock = null; const MOST = 11500;
const P = () => G.place, at = p => fromLl(P(), p[0], p[1]), scr = p => toScreen(...at(p)), me = () => String(G.app.me()?.id ?? G.app.me()?.username ?? '');
const flat = o => { const k = Math.cos(o[0] * RAD) * 111320; return { to: p => [(p[1] - o[1]) * k, (o[0] - p[0]) * 111320], from: p => [o[0] - p[1] / 111320, o[1] + p[0] / k] }; };
const gone = T => T.length ? longOf(T.map(flat(T[0]).to)) : 0, near = p => distance(X.T[0][0], X.T[0][1], p[0], p[1]);
// A drive is written down on the phone at every place, so nothing is lost when the app stops. The whole drive only now and then, the places since then each time.
const six = L => L.map(p => p.map(v => +v.toFixed(6))); let whole = 0;
const forget = () => { store.set(KEEP, ''); store.set(TAIL, ''); whole = 0; }, keep = () => { if (!X.T.length) return forget(); store.set(KEEP, JSON.stringify({ who: me(), T: six(X.T) })); store.set(TAIL, ''); whole = X.T.length; };
const keepEnd = () => { if (X.T.length < 2 || X.T.length - whole >= 60 || whole > X.T.length || !whole) return keep(); store.set(TAIL, JSON.stringify({ n: whole, T: six(X.T.slice(whole)) })); };
const kept = () => { try { const k = JSON.parse(store.get(KEEP)); if (k?.who !== me()) return null; let e = null; try { e = JSON.parse(store.get(TAIL)); } catch {} if (e?.n === k.T.length) k.T.push(...e.T); return k.T.length > 1 ? k.T : null; } catch { return null; } };
lifted(() => { if (X?.step === 'drive' && document.hidden) keep(); });
const awake = async on => { try { if (on) { const l = await navigator.wakeLock?.request('screen'); if (X?.step === 'drive') { lock?.release(); lock = l; } else l?.release(); } else { lock?.release(); lock = null; } } catch {} };
document.addEventListener('visibilitychange', () => { if (!document.hidden && X?.step === 'drive') awake(true); });

export async function collect() {
  X = { step: 'home', T: [], C: null, id: null, road: ROAD, now: null, why: null, sel: null, was: [], new: false }; document.body.classList.add('placing'); document.body.append(h('', { id: 'pbar' }), h('', { id: 'pbot' })); M.under = under; M.paintOver = over; M.grab = grab;
  const T = kept(); if (T) { X.T = T; X.m = gone(T); if (okPlace(P())) { X.K = T.map(kind); wideNow(); } X.step = 'pause'; X.old = true; } screen(); if (okPlace(P()) && able()) exact(heard); await reload();
}
export function collectEnd() { if (!X) return; if (X.step === 'drive' || X.step === 'pause') { keep(); if (X.T.length > 1) toast('Your drive is kept. Open this again to go on.'); } X = null; awake(false); exact(null); easy(false); unfollow(); M.under = M.paintOver = M.grab = null; for (const i of ['pbar', 'pbot']) $(i)?.remove(); document.body.classList.remove('placing'); G.app.room(); kick(); }
// Asks before corners that were moved are lost.
export const collectLeave = async () => !X || X.step !== 'edit' || !X.new && !X.was.length || await ask('Leave without saving?', X.new ? X.kept ? 'This block is not saved yet. The road is saved.' : 'This block is not saved yet. The drive is kept.' : 'What you moved is not saved yet.', 'Leave', 'Stay here');
const reload = safe(async () => { const [r, d] = await Promise.all([api('GET', 'blocks'), api('GET', 'drives')]); L = r.blocks; R = d.roads; D = d.drives; ask9 = d.ask ?? 0; screen(); kick(); });
// 'open': the road is there from the open map. It is a draft, and a drive puts it where it really is.
const kind = p => { const q = at(p), u = metresPerUnit(P()), k = known(...q, u); return k === 'new' && openRoad(...q, 22 / u) ? 'open' : k; };

/* ---------- the drive ---------- */
function heard(p, e) {
  if (!X) return; if (!p) { X.why = e.code === 1 ? `${HELP} Allow it in the phone settings.` : X.now && Date.now() - X.now.t < 20000 ? null : 'No GPS now. Wait a moment.'; return screen(); }
  X.now = p; X.why = null; if (X.step === 'drive' && !X.led && M.me) { X.led = true; come(); } X.zero ??= p.t - (X.T.at(-1)?.[2] ?? -100) * 1000 - 1e5; if (X.step === 'drive') { const q = [p.lat, p.lng], l = X.T.at(-1), d = l ? distance(l[0], l[1], ...q) : 1e9;
    // Weak places and jumps are left out. When the new place stays, it was no jump.
    if (p.acc <= 25 && d >= 3) { const s = Math.max(1, (p.t - (X.t ?? 0)) / 1000); if (l && X.t && d / s > 35 && ++X.jump < 4) return screen(); X.jump = 0; X.t = p.t; wider([at(q)]); X.T.push([...q, Math.max(0, Math.round((p.t - X.zero) / 1000))]); X.K.push(kind(q)); X.m = (X.m ?? 0) + (l ? d : 0); wideNow(); X.far = Math.max(X.far ?? 0, near(q)); keepEnd(); const b = X.far > 25 && X.m > 100 && near(q) < 15; if (b && !X.back) try { navigator.vibrate?.([60, 80, 60]); } catch {} X.back = b; }
    if (X.T.length >= MOST) { X.step = 'pause'; keep(); awake(false); toast('This drive is long enough. Finish it, then start the next one.'); } } screen(); kick();
}
// How wide the road is here, measured between the plots on both sides.
const wideNow = () => { X.kind = X.K.at(-1); if (X.kind !== 'map' || X.T.length < 2) return; const a = at(X.T.at(-2)), b = at(X.T.at(-1)), u = metresPerUnit(P()), o = sides(...b, Math.atan2(b[1] - a[1], b[0] - a[0]), 16 / u); if (o && (o[0] + o[1]) * u < 26) X.wide = Math.round((o[0] + o[1]) * u); };
// The map comes along and turns the way someone drives, also when the first place arrives after Start.
const start = () => { X.zero = null; X.T = []; X.K = []; X.kind = X.wide = null; X.t = null; X.m = X.far = X.jump = 0; X.back = false; X.old = false; forget(); on(); };
const on = () => { X.step = 'drive'; if (X.K?.length !== X.T.length) X.K = X.T.map(kind); wideNow(); X.t = null; X.jump = 0; X.m = gone(X.T); X.far = X.T.reduce((s, p) => Math.max(s, near(p)), 0); X.old = false; if (X.why) { X.why = null; exact(heard); } awake(true); screen(); X.led = !!M.me; if (M.me) come(); else toast('Looking for your place. Go outside if it takes long.'); };
const pause = () => { X.step = 'pause'; keep(); awake(false); screen(); };
const drop = async () => { if (!await ask('Delete this drive?', 'Nothing of it is drawn.', 'Delete', 'Keep it', true) || !X) return; X.T = []; keep(); home(); };
const home = () => { X.step = 'home'; X.T = []; X.K = []; X.C = null; X.id = X.sel = null; X.was = []; X.new = X.kept = X.back = false; awake(false); unfollow(); screen(); kick(); };
const finish = async () => {
  if (X.T.length < 8 || X.m < 40) return toast('Drive a little further first.'); X.step = 'pause'; keep(); awake(false); unfollow(); screen(); const r = await sift(X.T, P()); if (!X) return; const F = flat(X.T[0]), t = X.m < 6000 && trace(X.T.map(F.to)), C = t && t.open < 30 && inset(t.P, (r.roads[0]?.w ?? ROAD) / 2);
  // A round where no map is: the block inside it can be drawn too.
  const Q = C && C.map(F.from), c = Q && at([0, 1].map(k => Q.reduce((s, p) => s + p[k], 0) / Q.length)); r.block = r.roads.some(x => x.seen) && c && !plotNear(...c, 15 / metresPerUnit(P())) ? Q : null; foundPage(r);
};
const m9 = v => v >= 1000 ? `${(v / 1000).toFixed(1)} km` : `${num(Math.round(v / 10) * 10)} m`, spot9 = async p => { await closePage(true); const [x, y] = at(p); show({ cx: x, cy: y, x0: x - 60, x1: x + 60, y0: y - 60, y1: y + 60 }, { min: 1.4, max: 2.4 }); };
// Naming a road starts at the place where someone drove.
const named = async p => { await closePage(true); await G.app.mode('view'); const [x, y] = at(p); show({ cx: x, cy: y, x0: x - 40, x1: x + 40, y0: y - 40, y1: y + 40 }, { min: 1.8, max: 2.4 }); await new Promise(r => setTimeout(r, 900)); roadPin(); };
// The checks of a drive, the same just after it and later in the list.
const checks = (f, later) => [f.on > 0 && item(f.off === null || f.off < 4 ? 'check' : 'warn', 'Map position', f.off === null ? 'Too short to say' : f.off < 4 ? 'The drive runs in the middle of your roads' : `The drive runs ${num(Math.round(f.off))} m beside the middle of your roads`, f.off === null ? null : f.off < 4 ? tag('Fits', 'ok') : tag('Check', 'wn')), f.wide > 0 && item('ruler', `Road width, about ${num(Math.round(f.wide))} m`, 'Measured between the plots'),
  f.bare.map((p, i) => item('text', f.bare.length > 1 ? `Road without a name, ${i + 1}` : '1 road without a name', later ? 'Show it on the map' : 'You can name it after saving', later ? tag('Add', 'wn') : null, later ? () => named(p) : null)), f.through.map(t => item('warn', 'A road looks closed on the map', `You drove through ${t.name}`, later ? tag('Check', 'wn') : null, later ? () => spot9(t.at) : null))];
function foundPage(r) {
  const N = r.roads.filter(x => x.seen), l = N.reduce((s, x) => s + x.m, 0), open = r.open > 60 ? r.open : 0, links = r.roads.filter(x => !x.seen).reduce((s, x) => s + x.m, 0), f = r.found, more = r.again > 60, any = f.on > 0 || more; let W = N[0]?.w ?? 6; const out = h('b', {}, `${num(W)} m`), by = d => () => { W = Math.max(3, Math.min(30, W + d)); out.textContent = `${num(W)} m`; };
  page('What this drive found', { back: () => closePage(), sub: `${m9(X.m)} collected. Save it to keep it.` },
    h('small.gh', {}, 'Roads'), N.length > 0 && card(l - open > 30 && item('way', `New road, ${m9(l - open)}`, 'Where no map is. Everyone sees it on the map.', tag('Drawn', 'ok')), open > 0 && item('way', `Road of the open map, ${m9(open)}`, 'It was a draft. Now it lies where you drove, with its bends. More drives also give its width.', tag('Better', 'ok')), r.block && item('fit', 'A block', 'You drove around it. After saving you can correct its corners.')), l - open > 30 && h('.sv.rdw', {}, h('span', {}, 'Road width'), h('button.rb.grey', { type: 'button', 'aria-label': 'Road smaller', onclick: by(-1) }, icon('minus', 18)), out, h('button.rb.grey', { type: 'button', 'aria-label': 'Road wider', onclick: by(1) }, icon('plus', 18))), !N.length && h('p.none', {}, any ? 'No new road: this drive is on your map already. It is used to check your map.' : 'No new road was drawn.'),
    links > 30 && h('p.sub', {}, `${m9(links)} are on your drawing already, so they are not drawn again. Directions use them.`), any && [h('small.gh', {}, 'On your map already'), card(more && item('way', `Driven before, ${m9(r.again)}`, 'After saving, the road takes the middle of all its drives', tag('Better', 'ok')), checks(f)), f.on > 0 && h('p.sub', {}, 'A drive moves no block. When many drives say that something is off, the app asks you first.')],
    btn('Save', 'check', safe(async () => {
      if (X.busy) return; X.busy = true; let done; try { done = await api('POST', 'drives', { track: X.T, roads: r.roads.map(x => ({ p: x.p, w: x.seen ? W : x.w, seen: x.seen })), found: f }); } finally { if (X) X.busy = false; } const T = X.T; forget(); home(); await closePage(true); await G.app.reload(); if (!X) return; toast('Saved'); await reload();
      if (X && done.shaped && !done.ask) toast(done.shaped > 1 ? `Saved. ${done.shaped} roads have a better shape now.` : 'Saved. The road has a better shape now.');
      if (X && done.ask) toast(done.ask > 1 ? `Saved. The drives have ${done.ask} questions for you.` : 'Saved. The drives have a question for you.');
      if (X && r.block) { Object.assign(X, { step: 'edit', T: T.slice(-2900), C: r.block, id: null, road: W, sel: null, was: [], new: true, kept: true }); screen(); see(); }
    })), btn('Go on driving', 'way', async () => { await closePage(true); if (X) on(); }, '.soft'), btn('Delete this drive', 'trash', safe(async () => { if (!await ask('Delete this drive?', 'Nothing of it is drawn.', 'Delete', 'Keep it', true) || !X) return; forget(); home(); await closePage(true); }), '.soft.redt'));
}
const see = () => { wider(X.C.map(at)); const b = boxOf(X.C.map(at)), g = 14 / (G.unit || 1); Object.assign(b, { x0: b.x0 - g, x1: b.x1 + g, y0: b.y0 - g, y1: b.y1 + g }); G.app.room(); show(b, { min: .5, max: 6 }); };

/* ---------- the corners ---------- */
const open = b => { Object.assign(X, { step: 'edit', id: b.id, C: b.corners.map(p => [...p]), T: b.track, road: b.road, sel: null, was: [], new: false }); unfollow(); screen(); see(); };
const copy = () => ({ C: X.C.map(p => [...p]), road: X.road }), done = was => { X.was.push(was); if (X.was.length > 60) X.was.shift(); screen(); kick(); };
const mid = i => { const a = X.C[i], b = X.C[(i + 1) % X.C.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
// A finger on a corner moves it. On a small dot between two corners it makes a new one.
function grab(x, y) {
  if (X?.step !== 'edit') return null; let b = null; const find = (p, i, r, add) => { const s = scr(p), d = Math.hypot(s[0] - x, s[1] - y); if (d < r && (!b || d < b.d)) b = { d, i, add, dx: s[0] - x, dy: s[1] - y }; }; X.C.forEach((p, i) => find(p, i, 28)); if (!b) X.C.forEach((_, i) => { const [p, q] = [scr(X.C[i]), scr(X.C[(i + 1) % X.C.length])]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 60) find(mid(i), i + 1, 22, true); }); if (!b) return null;
  const was = copy(), sel = X.sel; if (b.add) X.C.splice(b.i, 0, mid(b.i - 1)); X.sel = b.i; X.drag = true;
  return { move(n) { const o = toLl(P(), ...toMap(n[0] + b.dx, n[1] + b.dy)); if (X?.C[b.i]) X.C[b.i] = [o.lat, o.lng]; }, end(tap) { if (!X) return; X.drag = false; if (tap) { X.C = was.C; X.sel = b.add || sel === b.i ? null : b.i; screen(); return kick(); } done(was); } };
}
const wide = by => { const F = flat(X.C[0]), C = inset(X.C.map(F.to), by / 2); if (!C || X.road + by < 0 || X.road + by > 40) return toast('It cannot go further.'); const was = copy(); X.C = C.map(F.from); X.road += by; done(was); };
const less = () => { const was = copy(); X.C.splice(X.sel, 1); X.sel = null; done(was); };
const undo = () => { Object.assign(X, X.was.pop(), { sel: null }); screen(); kick(); };
const save = safe(async () => {
  const F = flat(X.C[0]); if (tangled(X.C.map(F.to))) return toast('The lines cross each other. Move a corner first.'); if (X.busy) return; X.busy = true; screen(); const fresh = X.new;
  try { await api(X.id ? 'PUT' : 'POST', X.id ? 'blocks/' + X.id : 'blocks', { corners: X.C, road: X.road, ...X.id ? {} : { track: X.T.map(p => p.slice(0, 2)) } }); } finally { if (X) { X.busy = false; screen(); } }
  if (fresh) forget(); if (!X) return; home(); toast('Saved'); await reload();
});
const remove = safe(async () => { if (!await ask('Remove this block?', 'The map itself stays as it is.', 'Remove', 'Keep it', true)) return; await api('PUT', 'blocks/' + X.id, { remove: true }); if (!X) return; home(); toast('Removed'); await reload(); });
const back = async () => { if (!await collectLeave() || !X) return; if (X.new && !X.kept) { X.step = 'pause'; X.C = null; X.new = false; X.was = []; screen(); kick(); } else home(); };
const again = async () => { if (await ask('Drive this block again?', 'This drive is deleted.', 'Drive again', 'Go back', true) && X) { home(); start(); } };
// A tap on a block that is there already opens it, which is easy with a mouse.
export function collectTap([x, y]) { if (X?.step !== 'home' && X?.step !== 'road') return; const on = b => { const Q = b.corners.map(scr); let r = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > y) !== (Q[j][1] > y) && x < (Q[j][0] - Q[i][0]) * (y - Q[i][1]) / (Q[j][1] - Q[i][1]) + Q[i][0]) r = !r; return r; }, b = okPlace(P()) && L.findLast(on); if (b) return open(b); const r = okPlace(P()) && openAt(...toMap(x, y), 14 / view.k); if (r) roadOf(r); else if (X.step === 'road') home(); }
/* ---------- one road of the open map ---------- */
// Its width by hand, for the piece around the tap or for the whole road. By hand always wins over the drives.
const roadOf = o => { const u = metresPerUnit(P()), m = o.first.reduce((s, p, i) => i ? s + Math.hypot(p[0] - o.first[i - 1][0], p[1] - o.first[i - 1][1]) * u : 0, 0); Object.assign(X, { step: 'road', r: { ...o, m, was: o.w, all: m < 260 } }); screen(); kick(); };
const piece9 = r => { if (r.all) return r.first; const u = metresPerUnit(P()), F = r.first, S = [0]; for (let i = 1; i < F.length; i++) S.push(S[i - 1] + Math.hypot(F[i][0] - F[i - 1][0], F[i][1] - F[i - 1][1]) * u); let c = 0, cd = 1e9; const O = []; for (let i = 1; i < F.length; i++) { const l = S[i] - S[i - 1], n = Math.max(1, Math.round(l / 5)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const q = [0, 1].map(j => F[i - 1][j] + (F[i][j] - F[i - 1][j]) * k / n), s = S[i - 1] + l * k / n, d = Math.hypot(q[0] - r.spot[0], q[1] - r.spot[1]); if (d < cd) { cd = d; c = s; } O.push([q, s]); } } return O.filter(o => Math.abs(o[1] - c) <= 100).map(o => o[0]); };
const widen = by => () => { const r = X.r; r.w = Math.max(2, Math.min(30, Math.round(r.w) + by)); screen(); kick(); };
const saveWidth = w => safe(async () => { if (X.busy) return; X.busy = true; const p = piece9(X.r).map(q => { const o = toLl(P(), ...q); return [o.lat, o.lng]; }); try { await api('PUT', 'widths', { p, w }); } finally { if (X) X.busy = false; } if (!X) return; home(); await G.app.reload(); toast(w ? 'Saved. This width stays until you change it.' : 'The drives set the width again'); });
const roadBot = () => { const r = X.r, d = r.driven; return [h('.sv.' + (r.ok ? 'good' : 'warn'), {}, h('i', {}, icon(r.ok ? 'check' : 'way', 20)), h('span', {}, r.ok ? 'Checked. The drives agree about this road.' : d ? `Draft. Driven ${d.n > 1 ? `${num(d.n)} times` : 'once'}. After about 3 drives each way it is checked.` : 'Draft. Nobody drove here yet.')),
  h('.sv.rdw', {}, h('span', {}, 'Road width', h('small', {}, r.hand ? 'Set by hand' : r.ok ? 'From the drives' : 'A guess until now')), h('button.rb.grey', { type: 'button', 'aria-label': 'Road smaller', onclick: widen(-1) }, icon('minus', 18)), h('b', {}, `${num(r.w)} m`), h('button.rb.grey', { type: 'button', 'aria-label': 'Road wider', onclick: widen(1) }, icon('plus', 18))),
  r.m >= 260 && h('.seg', {}, [[false, 'Here, 200 m'], [true, `The whole road, ${m9(r.m)}`]].map(([v, t]) => h('button' + (r.all === v ? '.on' : ''), { type: 'button', 'aria-pressed': String(r.all === v), onclick: () => { r.all = v; screen(); kick(); } }, t))),
  h('.two', {}, btn('Cancel', null, home, '.soft'), btn('Save', 'check', saveWidth(r.w))), r.hand && btn('Let the drives set the width', 'undo', saveWidth(null), '.soft')]; };
const sizes = b => { const F = flat(b.corners[0]), Q = b.corners.map(F.to); return `${b.corners.length} corners, ${num(Math.round(longOf([...Q, Q[0]])))} m around`; };
const listPage = () => page('Collected until now', { back: () => closePage() }, D.length > 0 && card(item('fit', 'What the drives found', ask9 ? `${num(ask9)} ${ask9 === 1 ? 'question' : 'questions'} for you` : 'Positions, one-way roads, roads without a name', ask9 ? tag(num(ask9), 'wn') : null, safe(learned))), h('small.gh', {}, `Drives, ${D.length}`), D.length ? card(D.map(d => item('way', m9(d.m), `${when(d.at)}${d.by ? `, ${d.by}` : ''}`, d.found.bare.length + d.found.through.length + (d.found.off >= 4) ? tag('Look', 'wn') : null, () => drivePage(d)))) : h('p.none', {}, 'No drives yet.'),
  h('small.gh', {}, `Drawn roads, ${R.filter(r => r.seen).length}`), R.some(r => r.seen) ? card(R.filter(r => r.seen).map(r => item('way', `Road ${r.id}, ${m9(r.m)}`, `${num(r.w)} m wide, ${r.drives > 1 ? `from ${num(r.drives)} drives` : when(r.at)}`, null, () => roadPage(r)))) : h('p.none', {}, 'No drawn roads yet.'),
  h('small.gh', {}, `Drawn blocks, ${L.length}`), h('p.sub', {}, 'They are beside the map and change nothing on it.'), L.length ? card(L.map(b => item('way', `Block ${b.id}`, `${sizes(b)}. ${when(b.at)}${b.by ? `, ${b.by}` : ''}`, null, async () => { await closePage(true); if (X) open(b); }))) : h('p.none', {}, 'No blocks yet.'),
  D.length + R.length > 0 && [h('small.gh', {}, 'As a file'), btn('Download the driving data', 'file', dataFile, '.soft'), h('p.sub', {}, 'All drives, the roads from them and what they moved, without the names of the drivers. Send this file when the map needs a large change.')]);
const dataFile = () => { const a = h('a', { href: '/api/drives/file', download: '' }); document.body.append(a); a.click(); a.remove(); toast('The file is being made'); };
// Everything that all drives together say. The server works it out. It moves nothing before someone says so here.
const day9 = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), HOW = { stay: ['Stays', 'td'], far: ['Look', 'wn'], tight: ['Look', 'wn'] };
const seen9 = async o => { if (!o.at) return toast('This is not on the map now.'); await spot9(o.at); if (!X) return; X.mark = { ids: new Set(o.houses), to: Date.now() + 9000 }; kick(); setTimeout(() => { if (X?.mark && Date.now() >= X.mark.to) { X.mark = null; kick(); } }, 9100); };
// How it is now (dotted) and how it would be, side by side in one picture.
const picture = a => { const [x0, y0, x1, y1] = a.box, w = x1 - x0, d = y1 - y0, m = Math.max(w, d) * .04, px = Math.max(w, d) / 320, E = (t, o) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in o) e.setAttribute(k, o[k]); return e; }, way = L => L.map(p => 'M' + p.map(q => q.join(' ')).join('L') + 'z').join(''), s = E('svg', { viewBox: `${x0 - m} ${y0 - m} ${w + 2 * m} ${d + 2 * m}`, role: 'img', 'aria-label': 'How it is now and how it would be' }); s.append(E('path', { d: way(a.then), fill: '#d9eadf', stroke: '#1c7a4f', 'stroke-width': 1.3 * px }), E('path', { d: way(a.now), fill: 'none', stroke: '#a3580f', 'stroke-width': 1.3 * px, 'stroke-dasharray': `${4 * px} ${3 * px}` })); return h('.nowt', {}, s, h('small', {}, h('i.a'), 'Now', h('i.b'), 'After')); };
async function learned() {
  page('What the drives found', { back: () => listPage() }, h('p.none', {}, 'Looking at all drives')); const f = await api('GET', 'drives/found'); if (!X) return; ask9 = f.ask.length; X.hint = null;
  const again = async (m, u, b, t) => { await api(m, u, b); toast(t); await G.app.reload(); if (X) await reload(); if (X) await learned(); }, mm = v => `${num(v)} m`, roads = L => L.map(o => item('nav', o.name ?? 'Keep driving', 'Everyone drove it the same way. Is it a one-way road?', tag('Check', 'wn'), () => spot9(o.at)));
  const question = a => h('.card.ques', {}, h('b.qt', { dir: 'auto' }, a.title), h('p', {}, a.say), a.parts && h('ul', {}, a.parts.map(p => h('li', {}, `${num(p.houses)} plots: ${p.say}`))), picture(a), h('p.sub', {}, `${num(a.drives)} drives on ${num(a.days)} days say so. ${a.rest ?? ''} You can undo it.`), h('.two', {}, btn('Not now', null, safe(async () => { await again('POST', 'drives/answer', { key: a.key }, 'It asks again after more drives'); }), '.soft'), btn('Adjust it', 'check', safe(async e => { e.currentTarget.disabled = true; await again('POST', 'drives/answer', { key: a.key, yes: true }, 'Adjusted'); }))));
  const road = r => h('.card.ques', {}, h('b.qt', {}, `A road that is not on the map, ${m9(r.m)}`), h('p', {}, `${num(r.rides)} rides of visitors go here. Everyone sees the road after you draw it.`), btn('Show it on the map', 'map', async () => { await spot9(r.p[r.p.length >> 1]); if (!X) return; X.hint = r.p; kick(); }, '.soft'), h('.two', {}, btn('Not a road', null, safe(() => again('POST', 'drives/suggested', { p: r.p }, 'It does not ask again')), '.soft'), btn('Draw it', 'check', safe(() => again('POST', 'drives/suggested', { p: r.p, yes: true }, 'Drawn')))));
  page('What the drives found', { back: () => listPage(), sub: `${num(f.drives)} ${f.drives === 1 ? 'drive' : 'drives'} on ${num(f.days)} ${f.days === 1 ? 'day' : 'days'}` },
    f.ask.length + f.roads.length > 0 && [h('small.gh', {}, 'Questions for you'), f.ask.map(question), f.roads.map(road)],
    f.parts.length > 0 && [h('small.gh', {}, 'Other islands'), card(f.parts.map(p => item(p.how === 'ok' ? 'check' : 'clock', `${p.name}, ${num(p.plots)} plots`, p.say, p.how === 'ok' ? tag('Fits', 'ok') : tag('Waiting', 'wn'), () => seen9(p))))],
    h('small.gh', {}, 'Positions'), f.moved.length + f.wait.length ? card(f.moved.map(m => item('check', m.name, `Moved ${m.steps.slice(0, 3).reverse().map(s => `${mm(s.metres)} on ${day9(s.at)}`).join(', ')}`, tag('Moved', 'ok'), () => seen9(m))),
      f.wait.map(w => item('clock', w.name, `Maybe ${mm(w.off)} off. ${w.say}`, tag(...HOW[w.how] ?? ['Waiting', 'wn']), w.how === 'stay' ? safe(async () => { if (await ask('Ask about this block again?', 'Then the app asks when the drives say that it is off.', 'Yes, ask me', 'No, it stays')) await again('PUT', 'drives/moves/' + w.id, { free: true }, 'It can ask again'); }) : () => seen9(w)))) : h('p.none', {}, f.drives ? 'No block looks off until now.' : 'Drive first. Then you see here how well the map fits.'), f.more > 0 && h('p.sub', {}, `${num(f.more)} more look a little off.`),
    f.last && btn('Undo the last change', 'undo', safe(async () => { if (await ask('Undo this change?', `${f.last.name} goes back to where it was${f.last.block ? ' and then stays there' : ''}.`, 'Undo', 'Keep it')) await again('PUT', 'drives/moves/' + f.last.id, { back: true }, 'Put back'); }), '.soft'),
    (f.widths || f.oneway.length || f.bare.length || f.speed) && [h('small.gh', {}, 'Also learned'), card(f.widths > 0 && item('ruler', 'Road widths', `${num(f.widths)} ${f.widths === 1 ? 'road' : 'roads'} measured between the blocks`), roads(f.oneway), f.bare.map((p, i) => item('text', f.bare.length > 1 ? `Road without a name, ${i + 1}` : 'Road without a name', 'Someone drove here', tag('Add', 'wn'), () => named(p))), f.speed && item('clock', 'Real driving times', `About ${num(Math.round(f.speed * 6 / 100))} km an hour. Directions use this for the minutes.`))],
    h('p.sub', {}, `Nothing moves before you say so. It asks after ${f.rule.drives} drives on ${f.rule.days} days for Fonadhoo, and after ${f.rule2.drives} drives on ${f.rule2.days} days for other islands, always in both directions. Rides of visitors do not count for this.`));
}
const redo = async () => { await G.app.reload(); if (X) await reload(); if (X) listPage(); };
const drivePage = d => page(m9(d.m), { back: () => listPage(), sub: `${when(d.at)}${d.by ? `, ${d.by}` : ''}` }, d.found.on > 0 ? card(checks(d.found, true)) : h('p.none', {}, 'This drive was where no map is.'), btn('Remove this drive', 'trash', safe(async () => { if (!await ask('Remove this drive?', 'The roads that came from it stay on the map.', 'Remove', 'Keep it', true)) return; await api('PUT', 'drives/' + d.id, { remove: true }); toast('Removed'); await redo(); }), '.soft.redt'));
const roadPage = r => { let w = r.w; const out = h('b', {}, `${num(w)} m`), by = d => () => { w = Math.max(3, Math.min(30, w + d)); out.textContent = `${num(w)} m`; }; page(`Road ${r.id}`, { back: () => listPage(), sub: m9(r.m) }, h('.sv.rdw', {}, h('span', {}, 'Road width'), h('button.rb.grey', { type: 'button', 'aria-label': 'Road smaller', onclick: by(-1) }, icon('minus', 18)), out, h('button.rb.grey', { type: 'button', 'aria-label': 'Road wider', onclick: by(1) }, icon('plus', 18))), btn('Save the width', 'check', safe(async () => { await api('PUT', 'driven/' + r.id, { w }); toast('Saved'); await redo(); })), btn('Show on the map', 'map', async () => { const d = M.driven.find(d => d.id === r.id); if (!d) return toast('This road is not on the map.'); await closePage(true); const b = boxOf(d.p); show(b, { min: .1, max: 2 }); }, '.soft'), btn('Remove this road', 'trash', safe(async () => { if (!await ask('Remove this road?', 'It goes off the map for everyone, and directions no longer use it.', 'Remove', 'Keep it', true)) return; await api('PUT', 'driven/' + r.id, { remove: true }); toast('Removed'); await redo(); }), '.soft.redt')); };

/* ---------- what is drawn on the map ---------- */
const line = (g, T, end) => { g.beginPath(); T.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...scr(p))); if (end) g.closePath(); };
function under(g) {
  if (!X || !okPlace(P())) return; g.save(); g.lineJoin = g.lineCap = 'round';
  for (const b of L) if (b.id !== X.id) { line(g, b.corners, true); g.fillStyle = '#0b6fd61f'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#435d70'; g.stroke(); }
  if (X.step === 'road') { const Q = X.r.now(piece9(X.r)); g.beginPath(); Q.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...toScreen(...p))); const w = Math.max(6, X.r.w / metresPerUnit(P()) * view.k); g.lineWidth = w + 6; g.strokeStyle = '#0b6fd6'; g.stroke(); g.lineWidth = w; g.strokeStyle = '#fff'; g.stroke(); g.restore(); return; }
  if (X.T.length > 1) { const D = X.step === 'edit'; if (!D) { fresh(g); if (X.step !== 'home') dot(g, scr(X.T[0]), 9, '#435d70', 5); g.restore(); return; } line(g, X.T); if (!D) { g.lineWidth = Math.max(9, ROAD / (G.unit || 1) * view.k); g.strokeStyle = '#8b99a4'; g.lineWidth += 2; g.stroke(); g.lineWidth -= 2; g.strokeStyle = '#fff'; g.stroke(); } g.lineWidth = D ? 2 : 4; g.setLineDash(D ? [2, 7] : []); g.strokeStyle = '#0b6fd6'; g.stroke(); g.setLineDash([]); if (!D) dot(g, scr(X.T[0]), 9, '#435d70', 5); }
  g.restore();
}
// Where no map is, the new road. Where a map is, only a dotted line.
// Only what is on the screen is drawn, so a long drive costs no more than a short one.
function fresh(g) { const K = X.K ?? [], w = Math.max(9, (X.wide ?? ROAD) / (G.unit || 1) * view.k); if (X.at?.T !== X.T || X.at.P !== P()) X.at = { T: X.T, P: P(), L: [] }; const Q = X.at.L; while (Q.length < X.T.length) Q.push(at(X.T[Q.length]));
  const big = Math.max(innerWidth, innerHeight), S = [], e = w + 20, out = (a, b) => a[0] < -e && b[0] < -e || a[1] < -e && b[1] < -e || a[0] > innerWidth + e && b[0] > innerWidth + e || a[1] > big + e && b[1] > big + e; let run = null, b = Q.length ? toScreen(...Q[0]) : null;
  for (let i = 1; i < Q.length; i++) { const a = b; b = toScreen(...Q[i]); const n = K[i] === 'new'; if (out(a, b)) { run = null; continue; } if (!run || run.n !== n) S.push(run = { n, L: [a] }); const z = run.L.at(-1); if (Math.hypot(b[0] - z[0], b[1] - z[1]) > 4 || i === Q.length - 1 || (K[i + 1] === 'new') !== n) run.L.push(b); }
  for (const { n, L } of S) { g.beginPath(); L.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); if (n) { g.lineWidth = w + 2; g.strokeStyle = '#8b99a4'; g.stroke(); g.lineWidth = w; g.strokeStyle = '#fff'; g.stroke(); } g.lineWidth = 4; g.setLineDash(n ? [] : [1, 8]); g.strokeStyle = '#0b6fd6'; g.stroke(); g.setLineDash([]); } }
const dot = (g, [x, y], r, col, w = 4) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
function over(g) {
  if (X?.hint) { g.save(); g.lineJoin = g.lineCap = 'round'; line(g, X.hint); g.lineWidth = 7; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#0b6fd6'; g.stroke(); g.restore(); }
  if (X?.mark) { g.save(); g.lineJoin = 'round'; for (const s of M.shapes) if (X.mark.ids.has(s.id)) { g.beginPath(); s.p.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...toScreen(...p))); g.closePath(); g.fillStyle = '#ffd87366'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#a86a00'; g.stroke(); } g.restore(); }
  if (X?.step !== 'edit' || !X.C) return; g.save(); g.lineJoin = 'round'; line(g, X.C, true); g.fillStyle = '#f4efe3b8'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#435d70'; g.stroke();
  if (!X.drag) X.C.forEach((p, i) => { const a = scr(p), b = scr(X.C[(i + 1) % X.C.length]); if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 60) dot(g, scr(mid(i)), 4.5, '#8195a2', 2); }); X.C.forEach((p, i) => dot(g, scr(p), i === X.sel ? 13 : 10, i === X.sel ? '#b3261e' : '#435d70')); g.restore();
}

/* ---------- the words and the buttons ---------- */
const HEAD = { road: ['Road', 'Tap another road to change that one'], home: ['Collect map data', 'Draw and check roads by driving'], edit: ['Is this block right?', 'Move a corner if it is not in its place'] };
// While driving: one banner with its own words and colour for every state, to read with one look. [colour, status, large, one sentence]
function banner() {
  const f = X.now, gps = f ? `GPS ${num(Math.round(f.acc))} m` : 'GPS...', q = f && okPlace(P()) && at([f.lat, f.lng]), o = q && X.step === 'drive' && roadNear(q), name = o || null;
  if (X.step === 'pause') return ['off', X.old ? 'This drive is kept' : 'Nothing is written down', X.old ? 'Not finished' : 'Paused', X.old ? 'Go on with it, or finish it now.' : 'Tap "Go on" when you drive again.'];
  if (X.why) return ['weak', 'No GPS', 'Looking for your place', X.why]; if (!f) return ['weak', gps, 'Looking for your place', 'Go outside if it takes long.']; if (f.acc > 25) return ['weak', `Weak GPS, ${num(Math.round(f.acc))} m`, name ?? 'The GPS is weak here', 'Drive on, away from trees and walls.'];
  if (X.back && X.kind !== 'map') return ['new', `Collecting, ${gps}`, 'Back at the start', 'You can finish now.'];
  return X.kind === 'new' ? ['new', `New road, ${gps}`, name ?? 'No map here yet', 'The road is drawn while you drive.'] : X.kind === 'open' ? ['on', `Draft road, ${gps}`, name ?? 'Keep driving', 'Your drive puts it where it really is.'] : X.kind === 'road' ? ['on', `Collecting, ${gps}`, name ?? 'Keep driving', 'Driven before. This makes its shape better.'] : X.kind === 'map' ? ['on', `Collecting, ${gps}`, name ?? 'Keep driving', 'On the map already. Checking its place.'] : ['on', `Collecting, ${gps}`, 'Drive now', 'Leave this open.'];
}
// The name on the map that stands on this road: beside the middle by less than 9 metres, in the direction of the drive.
const nameAt = q => {
  if (X.T.length < 2) return null; const u = metresPerUnit(P()), a = at(X.T.at(-2)), b = at(X.T.at(-1)), h = Math.atan2(b[1] - a[1], b[0] - a[0]); let best = null;
  for (const r of M.roads) for (const [x, y, d] of r.s) { const t = d * RAD, off = Math.abs(Math.sin(t - h)); if (off > .45) continue; const dx = q[0] - x, dy = q[1] - y, v = Math.abs(dy * Math.cos(t) - dx * Math.sin(t)) * u, l = Math.hypot(dx, dy) * u; if (v < 9 && l < 260 && (!best || l < best.l)) best = { l, n: r.en || r.dv }; }
  return best?.n ?? null;
};
// The name of the road here, looked up again only after 8 metres.
let last9 = null; const roadNear = q => { const u = metresPerUnit(P()); if (last9 && last9.rev === M.rev && Math.hypot(q[0] - last9.q[0], q[1] - last9.q[1]) * u < 8) return last9.n; const n = nameAt(q); last9 = { q, n, rev: M.rev }; return n; };
const wide9 = () => X.wide ?? (X.kind === 'new' ? ROAD : null);
function screen() {
  if (!X || !$('pbar')) return; const s = X.step; if (!!M.easy !== (s === 'drive')) easy(s === 'drive'); const f = X.now, no = !okPlace(P()), way = !no && (s === 'drive' || s === 'pause'), bar = $('pbar'), T = way ? banner() : [...HEAD[s] ?? HEAD.home]; if (s === 'edit' && !X.new) T[0] = `Block ${X.id}`; if (way) T.shift(); const look = way ? banner()[0] : '';
  const k1 = s + X.id + X.new + way; if (bar.dataset.k !== k1) { bar.dataset.k = k1; put(bar, h('div', {}, way && h('em', { 'aria-live': 'polite' }), h('b', { dir: 'auto' }), h('small', {})), !way && h('span.gp', { hidden: s === 'edit' }), h('button.rb.grey', { type: 'button', 'aria-label': s === 'edit' || s === 'road' ? 'Back' : 'Leave Collect map data', onclick: () => s === 'road' ? home() : s === 'edit' ? back() : G.app.mode('view') }, icon(s === 'edit' || s === 'road' ? 'left' : 'x', way ? 21 : 18))); }
  bar.className = way ? 'drv ' + look : ''; const set = (q, t) => { const e = bar.querySelector(q); if (e && e.textContent !== t) e.textContent = t; }; if (way) set('em', T.shift()); set('b', T[0]); set('small', T[1]);
  if (!way) { const gp = bar.querySelector('.gp'); gp.className = 'gp ' + (f?.acc <= 15 ? 'ok' : 'wn'); put(gp, icon('target', 15), f ? `GPS ${num(Math.round(f.acc))} m` : 'GPS...'); gp.hidden = s === 'edit' || s === 'road' || no || !able(); }
  const say = (t, kind = 'good') => h('.sv.' + kind, {}, h('i', {}, icon(kind === 'good' ? 'way' : 'warn', 20)), h('span', {}, t)), lost = s === 'drive' && X.lost, k2 = JSON.stringify(s === 'drive' ? [k1, no] : [k1, no, X.why, f?.acc > 25, X.back, X.old, L.length, X.sel, X.was.length > 0, X.road, X.busy, lost, X.T.length > 7, X.kind, X.wide, R.length, D.length, ask9, s === 'road' && [X.r.w, X.r.all, X.r.spot]]); const bot = $('pbot');
  const two = (...b) => h('.two', {}, b), weak = X.why ? say(X.why, 'warn') : f?.acc > 25 ? say('The GPS is weak here. Drive on, away from trees and walls.', 'warn') : null;
  // While driving the buttons stay the same ones, and only the words change. A button that is made again under a finger does not hear the tap.
  if (bot.dataset.k !== k2) { bot.dataset.k = k2; draw9(); } if (way) { const m = $('pmet'), v = `${num(Math.round(X.m ?? gone(X.T)))} m`, w = wide9() ? `${num(wide9())} m` : 'Not yet'; if (m && m.dataset.k !== v + w) { m.dataset.k = v + w; put(m, h('span', {}, h('b', {}, v), ' collected'), h('span', {}, h('b', {}, w), ' road width')); } }
  if (s === 'drive' && !no) { const t = $('ptool'); if (t && t.dataset.k !== String(lost)) { t.dataset.k = lost; put(t, lost && h('button.chip', { type: 'button', onclick: async () => { await come(); if (X) screen(); } }, icon('pin', 16), 'Follow me')); } }
  G.app.room(); kick();
  function draw9() { put(bot, no ? [say('The app has to know where this map lies first.', 'warn'), btn('Set map position', 'pin', () => G.app.mode('place'))]
    : s === 'home' ? [able() ? weak ?? say('Drive in the middle of the road. Where no map is, the road is drawn. Where a map is, your drive checks it. Roads with an orange edge are a draft. Tap one to set its width.') : say('Driving works only on the https address. You can correct blocks here.', 'warn'), able() && btn('Start driving', 'way', start), ask9 > 0 && btn(ask9 > 1 ? `The drives have ${num(ask9)} questions` : 'The drives have a question', 'fit', safe(learned), '.soft'), L.length + R.length + D.length > 0 && btn('Collected until now', 'list', listPage, '.soft')]
    : s === 'road' ? roadBot() : s === 'drive' ? [h('', { id: 'ptool' }), h('.dcd', {}, h('', { id: 'pmet' }), two(btn('Pause', 'pause', pause, '.soft'), btn('Finish', 'check', safe(finish))))]
    : s === 'pause' ? [h('.dcd', {}, h('', { id: 'pmet' }), two(btn('Go on', 'way', on, '.soft'), btn('Finish', 'check', safe(finish))), h('button.link.red', { type: 'button', onclick: safe(drop) }, icon('trash', 17), 'Delete this drive'))]
    : [h('.sv.rdw', {}, h('span', {}, 'Road width'), h('button.rb.grey', { type: 'button', 'aria-label': 'Road smaller, block larger', onclick: () => wide(-1) }, icon('minus', 18)), h('b', {}, `${num(X.road)} m`), h('button.rb.grey', { type: 'button', 'aria-label': 'Road wider, block smaller', onclick: () => wide(1) }, icon('plus', 18))),
      (X.was.length > 0 || X.sel !== null) && two(X.was.length > 0 && btn('Undo', 'undo', undo, '.soft'), X.sel !== null && X.C.length > 3 && btn('Remove corner', 'trash', less, '.soft.redt')), two(X.new ? btn('Drive again', 'way', safe(again), '.soft') : btn('Remove', 'trash', remove, '.soft.redt'), h('button.btn', { type: 'button', disabled: !!X.busy, onclick: save }, icon('check'), X.busy ? 'Saving' : 'Save'))]);
  }
}
// The map says when it no longer follows.
export const collectTick = () => { if (X?.step === 'drive' && X.lost !== (!leading() && !!X.now && !!M.me)) { X.lost = !X.lost; screen(); } };
