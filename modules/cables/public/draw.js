// Drawing and changing one line: along the road, beside the plots, sticking to other lines, straight corners and exact lengths.
import { M, h, icon, api, toast, form, input, select, ask, clean, safe, closePage, mayLeave, metres, lengthOf, show, boxOf, kick, toScreen, toMap, store, num, app } from '../../kit.js';
import { KIND, L, head, lineCard, turn, pipe } from './view.js';
import { S, overlay, stroke, pill, ready } from './show.js';
import { way, neat, clear, grid, onLine, dist } from './road.js';
const FT = .3048, fine = () => matchMedia('(pointer:fine)').matches, unit = () => app.unit(), roomy = () => innerWidth >= 900;
let D = null, frame = 0;

/* ---------- small parts of the card ---------- */
export const tool = (ic, t, off, f, on) => h('button.qa' + (on ? '.on' : ''), { type: 'button', disabled: !!off, onclick: f }, h('i', {}, icon(ic, 21)), t);
// A number with minus and plus, in feet. null is not known yet.
export const step = (t, v, set, { none = 'Not set', start = 2, low = 0 } = {}) => h('.cables-st', {}, h('span', {}, t), h('button', { type: 'button', disabled: v == null, 'aria-label': `${t}: less`, onclick: () => set(v - .5 < low ? null : v - .5) }, icon('minus', 20)), h('b', { 'aria-live': 'polite' }, v == null ? none : `${num(v)} ft`), h('button', { type: 'button', 'aria-label': `${t}: more`, onclick: () => set(v == null ? start : Math.min(v + .5, 100)) }, icon('plus', 20)));
export const kindRow = (k, pick) => h('.kd', {}, Object.entries(KIND).map(([i, t]) => h('button' + (k === i ? '.on' : ''), { type: 'button', style: `--c:${t.color}`, 'aria-pressed': String(k === i), onclick: () => pick(i) }, icon(t.icon, 19), h('small', {}, t.name))));
const seg3 = (now, pick) => h('.seg', {}, [['left', 'Left'], ['middle', 'Middle'], ['right', 'Right']].map(([k, t]) => h('button' + (k === now ? '.on' : ''), { type: 'button', 'aria-pressed': String(k === now), onclick: () => pick(k) }, t)));
const ft = m => m == null ? null : Math.round(m / FT * 10) / 10, m = f => f == null || f === '' ? null : Math.round(Number(String(f).replace(',', '.')) * FT * 100) / 100;

/* ---------- the details ---------- */
// Usual outer sizes of pipes. Another size can be typed.
const SIZES = { water: [20, 25, 32, 40, 50, 63, 75, 90, 110, 160, 200], sewerage: [110, 160, 200, 250, 315] }, STUFF = { water: ['HDPE', 'PVC'], sewerage: ['PVC', 'HDPE', 'Concrete'] };
const among = (id, L) => h('datalist', { id }, L.map(v => h('option', { value: v })));
const number = v => v == null || String(v).trim() === '' ? null : Number(String(v).replace(',', '.'));
const COND = ['', 'Good', 'Fair', 'Poor', 'Out of use'];
export function detailCard(l, P, back, done = endDraw) {
  const fresh = !l.id, pp = pipe(l.k), sew = l.k === 'sewerage', end = i => fresh && sew ? S.spots.find(o => o.k === l.k && o.lo != null && dist([o.x, o.y], (P ?? l.p).at(i)) < 1)?.lo : null;
  const f = form(fresh ? 'Add this line' : 'Save', async f => {
    const d = m(f.get('d')), gap = m(f.get('gap')); if (Number.isNaN(d) || Number.isNaN(gap)) throw Error('Write the depth and the distance in feet, such as 2.5.');
    const lv = sew ? { la: number(f.get('la')), lb: number(f.get('lb')), sl: number(f.get('sl')) } : {}; if (Object.values(lv).some(Number.isNaN)) throw Error('Write levels in metres and the slope in percent, such as 1.25.'); if (sew) { const n = unit() ? lengthOf(P ?? l.p) * unit() : 0; if (lv.la != null && lv.lb != null) lv.sl = null; else if (n && lv.sl != null && (lv.la != null || lv.lb != null)) { const fall = lv.sl / 100 * n, r = v => Math.round(v * 1000) / 1000; if (lv.la != null) lv.lb = r(lv.la - fall); else lv.la = r(lv.lb + fall); lv.sl = null; } }
    const side = l.side === 'middle' && gap == null ? 'middle' : l.side === 'middle' ? null : l.side ?? null, o = { k: l.k, p: P ?? l.p, n: f.get('n'), d, s: f.get('s'), m: f.get('m'), y: f.get('y'), c: f.get('c'), t: f.get('t'), part: f.get('part'), gap, side, ...lv }; if (pp && o.s) store.set('cables.size.' + l.k, o.s);
    const r = await api(fresh ? 'POST' : 'PUT', fresh ? 'lines' : 'lines/' + l.id, o); clean(); done(); turn(l.k, true); await app.reload(); const q = L.real.find(x => x.id === (l.id ?? r.id)); toast('Saved'); if (q) await lineCard(q); app.tell('cables.saved', { id: l.id ?? r.id });
  }, h('.g2', {}, input('Name or number', 'n', l.n, { maxLength: 80, dir: 'auto' }), select('This is', 'part', [['main', 'Main cable or pipe'], ['house', 'Line to a house']], l.part ?? 'main'), input('Depth in feet', 'd', ft(l.d) ?? '', { inputMode: 'decimal' }), input('From the plots, in feet', 'gap', ft(l.gap) ?? '', { inputMode: 'decimal' }), input(pp ? 'Pipe size' : 'Size, such as 25 mm2', 's', l.s ?? (fresh && pp ? store.get('cables.size.' + l.k) : null), { maxLength: 60, ...pp && { list: 'cables-sz', placeholder: 'Such as 110 mm' } }), input('Material', 'm', l.m, { maxLength: 60, ...pp && { list: 'cables-mt' } }), pp && [among('cables-sz', SIZES[l.k].map(v => v + ' mm')), among('cables-mt', STUFF[l.k])],
    sew && [input('Level at the start (A), in metres', 'la', l.la ?? end(0) ?? '', { inputMode: 'text' }), input('Level at the end (B), in metres', 'lb', l.lb ?? end(-1) ?? '', { inputMode: 'text' }), (e => { e.classList.add('w'); return e; })(input('Slope in percent, down from A to B', 'sl', l.sl ?? '', { inputMode: 'text', placeholder: 'With one level, the other one is worked out' }))], input('Year', 'y', l.y, { inputMode: 'numeric', maxLength: 4 }), select('Condition', 'c', [...new Set([...COND, l.c ?? ''])].map(c => [c, c || 'Not known']), l.c ?? ''), (e => { e.classList.add('w'); return e; })(input('Note', 't', l.t, { maxLength: 500, dir: 'auto' }))));
  app.sheet([head(l, fresh ? 'Details of the line' : l.n || KIND[l.k].long, fresh ? 'You can fill these in later too' : 'Change the details', async () => { if (fresh) { clean(); return back?.(); } if (await mayLeave()) { clean(); lineCard(l); } }), f, !fresh && h('button.link.red', { type: 'button', onclick: safe(async () => { if (!await ask('Remove this line?', 'It goes to Removed lines, with its details. It can be put back.', 'Remove', 'Keep it', true)) return; await api('PUT', 'lines/' + l.id, { remove: true }); clean(); endDraw(); await app.reload(); await app.shut(true); app.base(); toast('Removed'); }) }, 'Remove this line')]);
}

/* ---------- drawing ---------- */
const HOW = { road: ['way', 'Road'], stick: ['target', 'Stick'], square: ['ruler', 'Straight'] };
const keepSet = () => store.set('cables.draw', JSON.stringify({ road: D.road, stick: D.stick, square: D.square, side: D.side, gap: D.gap }));
export const endDraw = () => { if (!D) return; removeEventListener('keydown', key, true); $map().removeEventListener('pointermove', hover); removeEventListener('pointerdown', double, true); cancelAnimationFrame(frame); D = null; L.hide = null; app.busy(null); M.paintOver = M.grab = null; ready(); app.lines(); app.chips(); kick(); };
const $map = () => document.getElementById('map');
export async function drawLine(l) {
  if (!await mayLeave()) return; clean(); await closePage(true); await app.shut(true); let o = {}; try { o = JSON.parse(store.get('cables.draw') ?? '{}'); } catch {}
  // base: points that stay as they are. legs: taps after it, each with its way along the road. P: the line that comes out.
  D = { l: l ?? { k: [...L.on][0] ?? 'fiber', part: 'main' }, id: l?.id, base: l ? l.p.map(p => [...p]) : [], legs: [], P: [], was: [], sel: null, tip: null, stuck: null, more: false, road: o.road ?? true, stick: o.stick ?? true, square: !!o.square && !(o.road ?? true), side: l?.side ?? o.side ?? 'left', gap: l ? ft(l.gap) ?? o.gap ?? 3 : o.gap ?? 3, d: ft(l?.d) };
  L.hide = l?.id ?? null; M.line = null; build(); app.busy({ id: 'draw', tap: tapped, cancel }); app.lines(); M.grab = grab; M.paintOver = paint; addEventListener('keydown', key, true); if (fine()) { $map().addEventListener('pointermove', hover); addEventListener('pointerdown', double, true); }
  if (l) show(boxOf(l.p), { min: .8, max: 3 }); drawCard(); setTimeout(() => { if (D?.road) grid(); }, 60);
}
// Closing the card while drawing asks first, and always leaves the map as it was.
export async function cancel() { if (D.was.length && !await ask('Leave without saving?', 'The line you drew is not saved yet.', 'Leave', 'Stay here')) return; clean(); endDraw(); await app.shut(true); app.base(); }

const gapUnits = () => unit() ? (D.gap ?? 0) * FT / unit() : 2.6;
// Puts the ways along the road and the straight pieces together. All road pieces that follow each other become one clean line.
function joinUp(base, legs) {
  let P = base.map(p => [...p]); for (let i = 0; i < legs.length;) {
    const a = legs[i]; if (!a.raw) { P.push(a.p); i++; continue; } const raw = [...a.raw]; let z = a, j = i + 1; while (legs[j]?.raw) { z = legs[j]; raw.push(...z.raw.slice(1)); j++; }
    // Each end lies beside the tap, so a tap next to the road does not move the line.
    const N = neat(raw, D.side, gapUnits()); if (N.length > 1) { N[0] = nearEnd(N[0], N[1], a.from); N[N.length - 1] = nearEnd(N.at(-1), N.at(-2), z.p); }
    if (P.length) { const e = P.at(-1); if (a.first) P.pop(); else if (dist(e, N[0]) < .5) N.shift(); } P.push(...N); if (z.fix) P.push(z.p); i = j;
  } return clear(P);
}
// The end of a piece is where the finger was, measured along that piece.
const nearEnd = (e, b, q) => { const u = e[0] - b[0], v = e[1] - b[1], n = u * u + v * v; if (!n) return e; const t = Math.max(.02, ((q[0] - b[0]) * u + (q[1] - b[1]) * v) / n), p = [b[0] + u * t, b[1] + v * t]; return dist(p, e) < 30 ? p : e; };
const build = () => { D.P = joinUp(D.base, D.legs); };
const freeze = () => { if (along()) D.along = true; D.base = D.P.map(p => [...p]); D.legs = []; };
const keepIt = () => { D.was.push({ base: D.base.map(p => [...p]), legs: [...D.legs], sel: D.sel }); if (D.was.length > 80) D.was.shift(); D.tip = null; };
const undo = () => { const o = D.was.pop(); if (!o) return; Object.assign(D, o, { sel: null, tip: null }); build(); drawCard(); kick(); };

// The nearest line end, cabinet, DP or line that a point can stick to. Corners of plots only when no road is followed.
function stick([x, y], self) {
  if (!D.stick) return null; let b = null; const at = (p, r, name) => { const [a, c] = toScreen(...p), d = Math.hypot(a - x, c - y); if (d < r && (!b || d + (b.r > r ? 6 : 0) < b.d)) b = { p: [...p], d, r, name }; }, q = toMap(x, y);
  for (const o of S.spots) if (L.on.has(o.k)) at([o.x, o.y], 18, o.n || 'this point'); for (const l of L.real) if (l.id !== D.id && L.on.has(l.k)) { const n = l.n || (l.part === 'house' ? 'the line' : 'the cable'); at(l.p[0], 16, n); at(l.p.at(-1), 16, n); if (!b) { const o = onLine(l.p, q); if (o) at(o.p, 13, n); } }
  if (!b && self == null && D.P.length > 3) at(D.P[0], 14, 'the start'); if (!b && !D.road) for (const s of M.shapes) { if (q[0] < s.x0 - 20 || q[0] > s.x1 + 20 || q[1] < s.y0 - 20 || q[1] > s.y1 + 20) continue; for (const p of s.p) at(p, 8, 'a corner'); } return b;
}
// Straight: only 45 and 90 degree corners with the piece before, or with the line where it starts.
function squared(p, i = D.P.length) {
  const a = D.P[i - 1]; if (!D.square || !a) return p; let u = D.P[i - 2] && [a[0] - D.P[i - 2][0], a[1] - D.P[i - 2][1]]; if (!u) for (const l of L.real) { if (l.id === D.id) continue; const o = onLine(l.p, a); if (o && o.d < .6) { u = [l.p[o.i][0] - l.p[o.i - 1][0], l.p[o.i][1] - l.p[o.i - 1][1]]; break; } }
  if (!u) { let b = null; for (const s of M.shapes) { if (a[0] < s.x0 - 40 || a[0] > s.x1 + 40 || a[1] < s.y0 - 40 || a[1] > s.y1 + 40) continue; const o = onLine([...s.p, s.p[0]], a); if (o && (!b || o.d < b.d)) { const P = [...s.p, s.p[0]]; b = { d: o.d, u: [P[o.i][0] - P[o.i - 1][0], P[o.i][1] - P[o.i - 1][1]] }; } } u = b?.u; } if (!u) return p;
  const w = Math.atan2(u[1], u[0]), v = [p[0] - a[0], p[1] - a[1]], t = w + Math.round((Math.atan2(v[1], v[0]) - w) / (Math.PI / 4)) * Math.PI / 4, r = v[0] * Math.cos(t) + v[1] * Math.sin(t); return [a[0] + Math.cos(t) * r, a[1] + Math.sin(t) * r];
}
// What a tap here would add: a way along the road, or a straight piece.
function leg(x, y) {
  const s = stick([x, y]); let p = s?.p ?? toMap(x, y); const from = D.legs.at(-1)?.p ?? D.P.at(-1); if (!from) return { p, fix: !!s, name: s?.name }; if (!s) p = D.road ? p : squared(p);
  if (D.road && dist(from, p) > 6) { const raw = way(from, p); if (raw && raw.length > 1) return { p, raw, from, fix: !!s, name: s?.name, first: D.base.length === 1 && !D.legs.length && !D.fix0 }; } return { p, fix: !!s, name: s?.name };
}
function tapped(c) {
  if (!D) return; const q = toMap(...c); D.tip = null;
  // A tap on the line itself adds a point there.
  if (D.P.length > 1) { let at = null, bd = 12; for (let i = 1; i < D.P.length; i++) { const o = onLine([D.P[i - 1], D.P[i]], q), [a, b] = toScreen(...o.p), d = Math.hypot(a - c[0], b - c[1]); if (d < bd) { bd = d; at = [i, o.p]; } } if (at && !D.P.some(p => { const [a, b] = toScreen(...p); return Math.hypot(a - c[0], b - c[1]) < 20; })) { keepIt(); freeze(); D.base.splice(at[0], 0, at[1]); D.sel = at[0]; D.P = D.base.map(p => [...p]); drawCard(); return kick(); } }
  // Going on with a line that was there: from the end that is closest.
  if (D.id && !D.legs.length && D.P.length > 1 && !D.turned) { D.turned = true; if (dist(D.P[0], q) < dist(D.P.at(-1), q)) { D.base.reverse(); D.P.reverse(); if (D.side !== 'middle') D.side = D.side === 'left' ? 'right' : 'left'; D.l = { ...D.l, la: D.l.lb, lb: D.l.la, sl: D.l.sl == null ? D.l.sl : -D.l.sl }; } }
  const o = leg(...c); keepIt(); D.sel = null; if (!D.P.length) { D.base = [o.p]; D.fix0 = o.fix; } else D.legs = [...D.legs, o]; build(); if (o.fix) toast(`Joined to ${o.name}`); drawCard(); kick();
}
function grab(x, y) {
  let i = null, bd = 22; D.P.forEach((p, n) => { const [a, c] = toScreen(...p), d = Math.hypot(a - x, c - y); if (d < bd) { bd = d; i = n; } }); if (i === null) return null; let moved = false;
  return { move: n => { if (!moved) { moved = true; keepIt(); freeze(); } const s = stick(n, i); D.stuck = s; D.drag = i; D.base[i] = s?.p ?? toMap(...n); D.P = D.base.map(p => [...p]); D.sel = i; }, end: tap => { D.stuck = null; D.drag = null; if (!moved || tap) D.sel = D.sel === i ? null : i; drawCard(); kick(); } };
}
function hover(e) { if (!D || e.buttons || !D.P.length || D.sel !== null) { if (D?.tip) { D.tip = null; kick(); } return; } const c = [e.clientX, e.clientY]; cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { if (!D) return; const o = leg(...c), P = joinUp(D.base, [...D.legs, o]); D.tip = { P, at: c, name: o.name, len: lengthOf(P) - lengthOf(D.P) }; kick(); }); }
// A double-click finishes the line. The map would zoom in on it, so it stops here.
let lastDown = [0, 0, 0]; function double(e) { if (!D || e.target !== $map() || e.pointerType !== 'mouse' || e.button) return; const [t, x, y] = lastDown; lastDown = [e.timeStamp, e.clientX, e.clientY]; if (e.timeStamp - t < 320 && Math.hypot(e.clientX - x, e.clientY - y) < 8) { e.stopPropagation(); e.preventDefault(); lastDown = [0, 0, 0]; setTimeout(() => { if (D && D.P.length > 1 && D.sel === null) next(); }, 240); } }
function key(e) {
  if (!D || document.querySelector('.ask')) return; const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName); if (e.key === 'Escape' && !typing) { e.preventDefault(); e.stopPropagation(); return void cancel(); } if (typing || D.form) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); } else if (e.key === 'Enter' && D.P.length > 1 && !document.activeElement?.closest?.('#sheet')) { e.preventDefault(); next(); } else if ((e.key === 'Delete' || e.key === 'Backspace') && D.sel !== null) { e.preventDefault(); drop(); }
}
const drop = () => { if (D.sel === null || D.P.length < 2) return; keepIt(); freeze(); D.base.splice(D.sel, 1); D.sel = null; D.P = D.base.map(p => [...p]); drawCard(); kick(); };

/* ---------- painting ---------- */
function paint(g) {
  overlay(g); if (!D?.P.length) return; const col = KIND[D.l.k].color, w = D.l.part === 'house' ? 3 : 4.5, near = (a, b) => { const s = toScreen(...a), e = toScreen(...b); return [Math.hypot(e[0] - s[0], e[1] - s[1]), (s[0] + e[0]) / 2, (s[1] + e[1]) / 2]; };
  if (D.tip) { g.save(); g.globalAlpha = .6; stroke(g, D.tip.P, col, 3, [7, 7]); g.restore(); } stroke(g, D.P, col, w);
  if (D.drag != null) copy(g, D.P[D.drag]); const u = unit(); if (u && !D.form) for (let i = 1; i < D.P.length; i++) { const [n, x, y] = near(D.P[i - 1], D.P[i]); if (n > 78 && x > 0 && x < innerWidth && y > 0) pill(g, x, y, metres(dist(D.P[i - 1], D.P[i]) * u)); }
  D.P.forEach((p, i) => { const s = toScreen(...p); g.beginPath(); g.arc(...s, i === D.sel ? 11 : 8, 0, 7); g.fillStyle = i === D.sel ? col : '#fff'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = i === D.sel ? '#fff' : col; g.stroke(); });
  if (D.tip) pill(g, D.tip.at[0] + 20, D.tip.at[1] + 32, D.tip.name ? `Join to ${D.tip.name}` : u ? metres(Math.max(0, D.tip.len) * u) : 'Tap', D.tip.name ? '#0b7a4b' : undefined);
  if (D.drag != null) glass(g, D.P[D.drag], col); else if (D.stuck) pill(g, ...toScreen(...D.stuck.p), `Joined to ${D.stuck.name}`, '#0b7a4b');
}
// The zoom circle shows what is under the finger, in the corner where the finger is not.
const LR = 62, LZ = 2.4; let lens = null; function copy(g, p) { const s = toScreen(...p), q = g.canvas.width / innerWidth, n = Math.ceil(2 * LR / LZ * q); lens ??= document.createElement('canvas'); lens.width = lens.height = n; lens.getContext('2d').drawImage(g.canvas, (s[0] - LR / LZ) * q, (s[1] - LR / LZ) * q, n, n, 0, 0, n, n); }
function glass(g, p, col) {
  const s = toScreen(...p), r = LR, left = s[0] > innerWidth / 2, cx = roomy() ? s[0] : left ? r + 18 : innerWidth - r - 18, cy = roomy() ? Math.max(r + 16, s[1] - r - 54) : 176;
  g.save(); g.shadowColor = '#0005'; g.shadowBlur = 18; g.beginPath(); g.arc(cx, cy, r + 3, 0, 7); g.fillStyle = '#fff'; g.fill(); g.restore(); g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); g.drawImage(lens, cx - r, cy - r, 2 * r, 2 * r); g.restore(); g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.lineWidth = 3; g.strokeStyle = '#435d70'; g.stroke(); g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fillStyle = D.stuck ? '#0b7a4b' : col; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.restore(); if (D.stuck) pill(g, Math.max(90, Math.min(innerWidth - 90, cx)), cy + r + 18, `Joined to ${D.stuck.name}`, '#0b7a4b');
}

/* ---------- the card while drawing ---------- */
const flip = k => { D[k] = !D[k]; if (k === 'road' && D.road) { D.square = false; setTimeout(grid, 30); } if (k === 'square' && D.square) D.road = false; keepSet(); drawCard(); kick(); };
export function drawCard() {
  if (!D) return; D.form = false; const n = D.P.length, u = unit(), len = n > 1 && u ? metres(lengthOf(D.P) * u) : null, wide = roomy(), hasRoad = D.road && (D.legs.some(l => l.raw) || !D.id);
  const tip = !n ? 'Tap where the line starts' : n < 2 ? D.road ? 'Tap where it ends. The line follows the road.' : 'Tap the next point' : [len, D.sel !== null ? 'one point chosen' : D.road ? 'tap to go on along the road' : 'tap to add a point'].filter(Boolean).join(', ');
  app.sheet([h('.hd', {}, h('div', {}, h('h2', {}, D.id ? 'Change the line' : 'New line'), h('p.sub', {}, tip)), h('button.rb.grey', { type: 'button', 'aria-label': 'Stop drawing', onclick: () => cancel() }, icon('x', 19))),
    !D.id && !n && kindRow(D.l.k, k => { D.l.k = k; drawCard(); kick(); }),
    h('.cables-tg', {}, Object.entries(HOW).map(([k, [ic, t]]) => h('button' + (D[k] ? '.on' : ''), { type: 'button', 'aria-pressed': String(!!D[k]), onclick: () => flip(k) }, icon(ic, 18), t))),
    n > 1 && hasRoad && seg3(D.side, k => { D.side = k; keepSet(); build(); drawCard(); kick(); }),
    n > 1 && h('.cables-two', {}, hasRoad && D.side !== 'middle' && u && step('From the plots', D.gap, v => { D.gap = v ?? 0; keepSet(); build(); drawCard(); kick(); }, { start: 3 }), step('Depth', D.d, v => { D.d = v; drawCard(); }, { low: .5 })),
    n > 1 && hasRoad && !u && h('p.sub', {}, 'Set the map location or a distance in Settings, Map file. Then you can choose the feet from the plots.'),
    (D.more || wide) && n > 1 && h('.qs', {}, tool('ruler', 'Length', !u, lengthCard), tool('trash', 'Remove point', D.sel === null, drop)),
    (n > 1 || D.was.length > 0) && h('.qs', {}, tool('undo', 'Undo', !D.was.length, undo), !wide && n > 1 && tool(D.more ? 'minus' : 'plus', 'More tools', false, () => { D.more = !D.more; drawCard(); }), n > 1 && tool('check', D.id ? 'Save' : 'Next', false, next, true)),
    wide && fine() && h('p.sub', { style: 'margin:0' }, 'Double-click to finish, Ctrl+Z to undo, Esc to stop.')], 'mini');
}
// The side and the distance are kept only for a line that was drawn along the road from start to end.
const along = () => D.along || D.legs.length > 0 && D.base.length < 2 && D.legs.every(l => l.raw);
const withDraw = () => { const o = { ...D.l, d: m(D.d), side: D.l.side ?? null, gap: D.l.gap ?? null }; if (!D.id && along()) { o.side = D.side; o.gap = D.side === 'middle' || !unit() ? null : m(D.gap); } return o; };
function next() {
  if (!D || D.P.length < 2) return; if (!D.id) { D.form = true; return detailCard(withDraw(), D.P, drawCard); }
  safe(async () => { const { color, dash, path, box, ...o } = withDraw(), id = D.id, was = L.real.find(x => x.id === id)?.p, far = i => { const p = D.P.at(i); return was && dist(p, was[0]) > .6 && dist(p, was.at(-1)) > .6; }; let lost = false;
    // An end that moved has another level now.
    if (o.la != null && far(0)) { o.la = null; lost = true; } if (o.lb != null && far(-1)) { o.lb = null; lost = true; }
    await api('PUT', 'lines/' + id, { ...o, p: D.P }); endDraw(); await app.reload(); toast(lost ? 'Saved. Write the level of the new end in Details.' : 'Saved'); const q = L.real.find(x => x.id === id); if (q) lineCard(q); app.tell('cables.saved', { id }); })();
}
// The length of the piece before the chosen point, or of the last piece.
function lengthCard() {
  const i = Math.max(1, D.sel ?? D.P.length - 1), u = unit(), now = Math.round(dist(D.P[i - 1], D.P[i]) * u * 10) / 10; D.sel = i; D.form = true; kick();
  const f = form('Set', async f => { const v = Number(String(f.get('v')).replace(',', '.')); if (!(v > 0 && v < 20000)) throw Error('Write the length in metres, such as 24.5.'); keepIt(); freeze(); const a = D.base[i - 1], b = D.base[i], r = v / u / (dist(a, b) || 1); D.base[i] = [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r]; D.P = D.base.map(p => [...p]); D.sel = null; clean(); drawCard(); kick(); }, input('Length of this piece, in metres', 'v', now, { inputMode: 'decimal', required: true }));
  app.sheet([h('.hd', {}, h('div', {}, h('h2', {}, 'Exact length'), h('p.sub', {}, 'The dark point moves. The others stay.')), h('button.rb.grey', { type: 'button', 'aria-label': 'Back', onclick: () => { clean(); D.sel = null; drawCard(); kick(); } }, icon('left', 19))), f], 'mini'); f.querySelector('input').select();
}
