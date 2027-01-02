// "Show direction": the way to a house along the roads, and the guide that walks along.
import { $, h, put, icon, toast, btn, api, hook } from './ui.js';
import { exact } from './bits.js';
import { M, title, partsOf, show, boxOf, kick, select } from './map.js';
import { okPlace, metresPerUnit } from './geo.js';
import { G } from './layers.js';
import { able, running, locate, awake, again } from './where.js';
import { roads, reach, roadNear, wayFrom, wayFromHouse, long, ahead, nextTurn, heading } from './road.js';
import { across, drawingAt, outside, roadAt } from './links.js';
import { follow, unfollow, roadAhead } from './turn.js';
import { closed } from './ask.js';
let W = null; export const waying = () => W?.stage ?? null;
const unit = () => okPlace(G.place) ? metresPerUnit(G.place) : G.unit, near10 = m => m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`, mins = (m, v) => Math.max(1, Math.round(m / v)), WALK = 75, name = u => h('bdi', {}, title(u)), LONG = 2500, time = m => m > LONG ? `About ${mins(m, M.speed ?? 330)} min by motorbike` : `${mins(m, WALK)} min walk`;
export function wayEnd() { if (!W) return; const go = W.stage === 'go'; clearInterval(W.t); W.lock?.release?.().catch(() => {}); W = null; M.way = null; roadAhead(null); $('wcd')?.remove(); $('wtn')?.remove(); document.body.classList.remove('way', 'guide'); awake(false); if (go) unfollow(); G.app.room(); kick(); }
const stop = () => G.app.shut();
const goal = (q, me) => { const [x, y] = me.stop ?? [], d = { x0: x - 1, x1: x + 1, y0: y - 1, y1: y + 1, cx: x, cy: y, p: [[x - 1, y - 1], [x + 1, y - 1], [x + 1, y + 1], [x - 1, y + 1]] }; return me.stop ? reach(q, d, [d]) : reach(q, me.u, partsOf(me.u)); };
// The way, and whether a closed road had to be avoided or could not be.
function find9(me, make) { const q = me.q; me.around = me.shut = false; let p = make(); if (!q.shut.length) return p; const L = p && long(p); q.open(true); goal(q, me); const free = make(), hits = free && q.shut.some(c => ahead(free, c.x, c.y).off < c.r); q.open(false); goal(q, me); if (!p && free) { me.shut = true; return free; } me.around = !!hits && L > long(free) * 1.02; return p; }
function card(key, t, s, ...kids) { let e = $('wcd'); if (!e) { e = h('', { id: 'wcd', role: 'group', 'aria-label': 'Show direction' }); document.body.append(e); } if (e.dataset.k === key) return; e.dataset.k = key; put(e, h('div', {}, h('b', {}, t), s && h('small', {}, s)), kids); G.app.room(); }
const x = () => h('button.rb.grey', { type: 'button', 'aria-label': 'Close', onclick: stop }, icon('x', 18));

export async function wayTo(u) {
  wayEnd(); hook.did('way'); const me = W = { u, stage: 'load' }; document.body.classList.add('way'); card('load', 'Looking for the way', h('span', {}, 'To ', name(u)), x()); await new Promise(r => setTimeout(r, 60));
  // The server only says on which side of the house to stop.
  const s = u.biz?.x != null ? { stop: [u.biz.x, u.biz.y] } : G.app.offline() ? null : await api('GET', 'way/' + (u.house?.id ?? u.id), null, { silent: true }).catch(() => null); if (W !== me) return; me.stop = s?.stop ?? null;
  let q; try { q = await roads(closed(), u.w); if (W !== me) return; if (!q.size || !goal(q, me)) throw 0; } catch { if (W === me) { stop(); toast('No way was found on this map.'); } return; } me.q = q;
  if (near()) return look(); if (M.me) return pick(apart()); if (!able() || !okPlace(G.place) || !G.ok('me')) return pick(); if (!running()) locate(); wait();
}
// Where the way starts: on a drawing, or on a road outside it. Null when nothing is close.
const place = (x, y) => { const k = unit() || .45, g = drawingAt(x, y), r = roadAt(x, y), p = [x, y]; return g && g.d * k < 60 ? { w: g.w, p } : r && r.d * k < 60 ? { r: r.r, s: r.s, p } : g && g.d * k < 180 ? { w: g.w, p } : r && r.d * k < 400 ? { r: r.r, s: r.s, p } : null; };
const here = () => { const o = M.me?.to ?? M.me; return o ? place(o.x, o.y) : null; }, same = s => s.r === undefined && s.w === W.u.w;
// The place of the phone can take a moment. Meanwhile a house can be the start.
const near = () => { const s = here(); return !!s && (same(s) || outside().length > 0); }, apart = () => `No road to ${G.app.islandName(W.u.i)} is drawn from your place yet.`;
function wait() {
  const me = W; me.stage = 'wait'; me.n = 0; card('wait', 'Looking for your place', 'Go outside if it takes long', btn('Choose the start', null, () => pick(), '.soft'), x());
  me.t = setInterval(() => { if (W !== me || me.stage !== 'wait') return clearInterval(me.t); if (M.me) { clearInterval(me.t); near() ? look() : pick(apart()); } else if (G.away) { clearInterval(me.t); pick('You are not on the map now.'); } else if (++me.n % 20 === 0) again(); }, 400);
}
function pick(why) { clearInterval(W.t); W.stage = 'pick'; W.from = null; M.way = null; kick(); card('pick' + why, 'Where do you start?', [why, 'Tap a house, or search for it.'].filter(Boolean).join(' '), x()); }
// A tap on the map while a way is shown. True when it was used here.
export function wayTap(u) { if (!W) return false; if (W.stage === 'go' || W.stage === 'load') return true; if (W.stage === 'pick') { if (u && (u.h || u.en || u.dv)) wayPicked(u); return true; } return !u; }
export function wayPicked(u) { if (W?.stage !== 'pick') return false; if (u.id === W.u.id) { toast('This is the house you want to go to.'); return true; } look(u); return true; }

// Over the roads between the drawings.
const over = (me, s) => { const to = { w: me.u.w }; return across(s, to, q => goal(q, me), closed(), unit() || .45).then(p => { if (p) me.q = to.q; return p; }); };
async function look(from) {
  const me = W, s = from ? { w: from.w, p: [from.cx, from.cy], u: from, parts: partsOf(from) } : here(); let p = null; if (!s) return pick(apart());
  const seek = async () => { // twice for people who are not signed in, see bits.js
  if (same(s)) { if (me.far) { me.q = await roads(closed(), me.u.w); if (W !== me || !goal(me.q, me)) return false; me.far = false; } p = find9(me, () => from ? wayFromHouse(me.q, from, partsOf(from)) : wayFrom(me.q, roadNear(me.q, ...s.p))); if (!p) { stop(); toast('No way was found on this map.'); return false; } }
  else { clearInterval(me.t); me.stage = 'load'; card('far', 'Looking for the way', h('span', {}, 'To ', name(me.u)), x()); await new Promise(r => setTimeout(r, 40)); if (W !== me) return false; me.far = true; me.around = me.shut = false; p = await over(me, s).catch(() => null); if (W !== me) return false; if (!p) { pick(from ? 'No road is drawn between these two places yet.' : apart()); return false; } }
  return true; };
  if (!await seek()) return; if (M.mark9) { const rough9 = p; if (await exact(p)) { if (W !== me) return; if (same(s)) { const q = await roads(closed(), me.u.w); if (W !== me) return; if (q.size && goal(q, me)) { me.q = q; if (!await seek()) return; } else p = rough9; } else if (!await seek()) return; } }
  me.stage = 'look'; me.from = from ?? null; me.p = p; M.way = { p, from: !!from }; select(me.u.id); const k = unit(), m = k && long(p) * k, to = h('span', {}, m ? `${near10(m)} to ` : 'The way to ', name(me.u), from && [' from ', name(from)]);
  card(`look${from?.id ?? ''}${Math.round(m)}`, m ? time(m) : 'This way', [to, m > 150 && m <= LONG && [h('br'), `About ${mins(m, M.speed ?? 330)} min by motorbike`], me.around && [h('br'), 'Goes around a closed road'], me.shut && [h('br'), h('b.shut9', {}, 'This way passes a closed road')]], !from && btn('Start', 'nav', go), x());
  const b = boxOf([...p, ...from ? [] : [[M.me.x, M.me.y]]]), g = 30; Object.assign(b, { x0: b.x0 - g, x1: b.x1 + g, y0: b.y0 - g, y1: b.y1 + g }); show(b, { min: 2.2, max: 2.2 });
}
async function go() {
  const me = W; if (!me || !M.me) return; const f = follow(2.3); me.stage = 'go'; me.off = 0; document.body.classList.add('guide'); G.app.unpop(); if (!$('wtn')) document.body.append(h('', { id: 'wtn', role: 'status' })); awake(true); step(); await f;
  // The screen stays on while someone is on the way.
  try { me.lock = await navigator.wakeLock?.request('screen'); if (W !== me) me.lock?.release(); } catch {}
}
document.addEventListener('visibilitychange', async () => { if (!document.hidden && W?.stage === 'go') try { W.lock = await navigator.wakeLock?.request('screen'); } catch {} });
// Every new place of the phone.
export function step() {
  if (W?.stage !== 'go' || !M.me) return; const me = W, o = M.me.to ?? M.me, k = unit(), a = ahead(me.p, o.x, o.y), wide = Math.max(22, Math.min(60, o.r * k)); let p = a.p;
  const s = here(); if (a.off * k > wide && ++me.off > 1 && me.far && s && !same(s)) { me.off = 0; if (!me.busy) { me.busy = true; over(me, s).catch(() => null).then(n => { me.busy = false; if (n && W === me && me.stage === 'go') { me.p = n; toast('New way'); step(); } }); } } else if (a.off * k > wide && me.off > 1) { const n = wayFrom(me.q, roadNear(me.q, o.x, o.y)); if (n) { me.p = p = n; me.off = 0; toast('New way'); } } else if (a.off * k <= wide) { me.off = 0; me.p = p; }
  M.way = { p }; const m = long(p) * k; if (m < 14 && a.off * k < 30) return there(p); const on = heading(p, 1 / k); roadAhead(on); const t = nextTurn(p, 1 / k), back = M.head != null && Math.cos(M.head - on) < -.6, d = t ? t.at * k : m, side = back ? ['Turn around', 'around'] : t && (Math.abs(t.a) > 2.6 ? ['Turn around', 'around'] : t.a > 0 ? ['Turn right', 'way'] : ['Turn left', 'wayl']);
  turn(side?.[1] ?? 'ahead', side?.[0] ?? 'Go straight', back ? 'The way is behind you' : t ? d < 12 ? 'now' : `in ${near10(d)}` : `${near10(d)} to the end`); card(`go${near10(m)}${time(m)}`, time(m), h('span', {}, `${near10(m)} to `, name(me.u)), btn('Stop', null, stop, '.soft')); kick();
}
const turn = (ic, t, s) => { const e = $('wtn'), k = ic + t + s; if (!e || e.dataset.k === k) return; e.dataset.k = k; put(e, icon(ic, 36), h('div', {}, h('b', {}, t), h('small', {}, s))); };
function there(p) {
  const me = W, u = me.u, [ax, ay] = p[0], e = p.at(-1), h0 = M.head ?? null, side = h0 === null ? null : Math.sin(Math.atan2(u.cx - ax, -(u.cy - ay)) - h0); me.stage = 'there'; M.way = { p: [e] }; awake(false); try { navigator.vibrate?.([60, 80, 60]); } catch {}
  put($('wtn'), icon('check', 32), h('div', {}, h('b', {}, 'You are there'), h('small', {}, side !== null && Math.abs(side) > .5 ? side > 0 ? 'On your right' : 'On your left' : 'The house is beside you'))); card('there', name(u), me.stop ? 'The way ends here. The entrance is on this side.' : 'The way ends here. The door can be on another side.', btn('Done', 'check', () => { unfollow(); stop(); })); kick();
}
