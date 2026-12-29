// Parts that several lists share: what is near, the search box, the tabs and the filters. It imports nothing of the other lists.
import { h, icon, seg, M, pad, toMap, find, title, num, norm, metres, app } from '../../kit.js';
import { R, STATES } from './read.js';

// Adding is `addmeters`, from before every right had its own switch.
export const EDIT = 'meter-reading.edit', MOVE = 'meter-reading.move', DELETE = 'meter-reading.delete';

/* ---------- what is near ---------- */
// The order stays as it is while someone looks around. It starts again after a reading, and when the place of the phone is found.
const middle = () => { const [x, y] = toMap((pad.l + innerWidth - pad.r) / 2, (pad.t + innerHeight - pad.b) / 2); return { x, y }; };
export function nearer() {
  let from = null, last;
  const start = mark => { if (from && last === mark && (from.me || !M.me)) return from; last = mark; const u = !M.me && mark && find(mark); from = M.me ? { x: M.me.x, y: M.me.y, me: true } : u ? { x: u.cx, y: u.cy } : middle(); return from; };
  const far = u => Math.hypot(u.cx - from.x, u.cy - from.y);
  return { sort: (U, mark = null) => { start(mark); return U.map(u => [u.loose ? Infinity : far(u), u]).sort((a, b) => a[0] - b[0] || title(a[1]).localeCompare(title(b[1]))).map(x => x[1]); }, away: u => { if (u.loose) return 'not on the map yet'; const k = app.unit(); return from && k && (from.me || last) && far(u) > 0 ? `${metres(far(u) * k)} away` : ''; }, forget: () => { from = null; last = undefined; } };
}
// A search box that is made once, so typing goes on while the list changes.
export const finder = (say, on) => { const i = h('input', { type: 'search', placeholder: say, 'aria-label': say, dir: 'auto', oninput: () => on(norm(i.value)) }); const e = h('.find', {}, icon('search', 18), i); e.empty = () => { i.value = ''; on(''); }; return e; };
// The same tabs are given back while nothing on them changed.
export const tabs = pick => { let was = '', e; return (opts, now) => { const k = JSON.stringify([opts, now]); if (k !== was) { was = k; e = seg(opts, now, pick); } return e; }; };

// The colours of the map with how many houses each has, for the bar of the panel. A tap shows only those, a second tap shows all again.
export const colours = (N, now, pick, more = []) => [...STATES, ...more].map(([id, name]) => ({ id, name, n: num(N[id] ?? 0), color: id === 'check' ? '#ffb4a8' : R.colors[id] ?? '#ffffff', on: id === now, go: () => pick(id === now ? 'all' : id) }));

// The filters, each with its colour and how many. The same row is given back while nothing on it changed.
export const filters = pick => { let was = '', e; return (N, now, more = []) => { const L = [['all', 'All'], ...STATES, ...more], k = JSON.stringify([N, now, R.colors]); if (k !== was) { was = k; e = h('.flt9', { role: 'group', 'aria-label': 'Show' }, L.map(([id, t]) => h('button' + (id === now ? '.on' : ''), { type: 'button', 'aria-pressed': String(id === now), onclick: () => pick(id) }, id !== 'all' && h('i', { style: `background:${id === 'check' ? '#d94a3a' : R.colors[id] ?? '#ffffff'}` }), `${t} ${num(N[id] ?? 0)}`))); } return e; }; };
