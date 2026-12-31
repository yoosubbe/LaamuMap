// Parts that several lists share: what is near, the search box, the tabs and the filters. It imports nothing of the other lists.
import { h, icon, seg, M, pad, toMap, find, title, num, norm, metres, app } from '../../kit.js';
import { R, STATES } from './read.js';

// Adding is `addmeters`, from before every right had its own switch.
export const EDIT = 'meter-reading.edit', MOVE = 'meter-reading.move', DELETE = 'meter-reading.delete';

/* ---------- what is near ---------- */
// The closest first. With the place of the phone the order follows the person, but only after some steps, so small jumps of the GPS do not shake it.
// Without it the order stays while someone looks around, and starts again after a reading.
const middle = () => { const [x, y] = toMap((pad.l + innerWidth - pad.r) / 2, (pad.t + innerHeight - pad.b) / 2); return { x, y }; };
export const steps = (a, b = M.me) => a && b && app.unit() ? Math.hypot(a.x - b.x, a.y - b.y) * app.unit() : 0;
export function nearer() {
  let from = null, last; const enough = () => Math.max(15, Math.min(60, (M.me?.r ?? 0) * (app.unit() ?? 0)) / 2), moved = () => !!M.me && (!from?.me || steps(from) > enough());
  const start = mark => { if (from && last === mark && !moved() && (M.me || !from.me)) return from; last = mark; const u = !M.me && mark && find(mark); from = M.me ? { x: M.me.x, y: M.me.y, me: true } : u ? { x: u.cx, y: u.cy } : middle(); return from; };
  const far = u => Math.hypot(u.cx - from.x, u.cy - from.y);
  return { moved, sort: (U, mark = null) => { start(mark); return U.map(u => [u.loose ? Infinity : far(u), u]).sort((a, b) => a[0] - b[0] || title(a[1]).localeCompare(title(b[1]))).map(x => x[1]); }, away: u => { if (u.loose) return 'not on the map yet'; const k = app.unit(); return from && k && (from.me || last) && far(u) > 0 ? `${metres(far(u) * k)} away` : ''; }, forget: () => { from = null; last = undefined; } };
}
// Calls f now and then while the page is looked at.
export const often = f => setInterval(() => { if (!document.hidden && R.open) f(); }, 2000);
// A search box that is made once, so typing goes on while the list changes.
export const finder = (say, on) => { const i = h('input', { type: 'search', placeholder: say, 'aria-label': say, dir: 'auto', oninput: () => on(norm(i.value)) }); const e = h('.find', {}, icon('search', 18), i); e.empty = () => { i.value = ''; on(''); }; return e; };
// The same tabs are given back while nothing on them changed.
export const tabs = pick => { let was = '', e; return (opts, now) => { const k = JSON.stringify([opts, now]); if (k !== was) { was = k; e = seg(opts, now, pick); } return e; }; };

// The colours of the map with how many meters each has, for the bar of the panel. A tap shows only those, a second tap shows all again.
export const colours = (N, now, pick, more = []) => [...STATES, ...more].map(([id, name]) => ({ id, name, n: num(N[id] ?? 0), color: id === 'check' ? '#a9b8c2' : R.colors[id] ?? '#ffffff', on: id === now, go: () => pick(id === now ? 'all' : id) }));

// The filters, each with its colour and how many. "Half done" is about houses, the others count meters.
const HALF = 'linear-gradient(135deg,var(--d) 50%,var(--t) 50%)', LOOK = { half: () => `--d:${R.colors.done ?? '#97d5ae'};--t:${R.colors.todo ?? '#f59a90'};background:${HALF}`, check: () => 'background:#d94a3a', today: () => `background:${R.colors.done ?? '#ffffff'}` };
export const FILTERS = [['all', 'All'], ['todo', 'To read'], ['half', 'Half done'], ['confirm', 'To confirm'], ['access', 'No access'], ['done', 'Done']];
export const filters = (N, now, pick, more = []) => h('.flt9', { role: 'group', 'aria-label': 'Show' }, [...FILTERS, ...more].map(([id, t]) => h('button' + (id === now ? '.on' : ''), { type: 'button', 'aria-pressed': String(id === now), onclick: () => pick(id) }, id !== 'all' && h('i', { style: LOOK[id]?.() ?? `background:${R.colors[id] ?? '#ffffff'}` }), `${t} ${num(N[id] ?? 0)}`)));
