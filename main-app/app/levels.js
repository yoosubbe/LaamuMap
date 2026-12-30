// The levels of the icons on the map: from which zoom they show. Four are there from the start, and the owner adds his own in Settings.
import { levelsOf, firstLevel, isKind, kindOf, LEVELS, LAST, MOST } from './public/kinds.js';
const KEY = 'icon_levels', raw = async (t, lock = '') => (await t(`SELECT value FROM settings WHERE key='${KEY}'${lock}`))[0]?.value;
// Names of levels are only for people who work with them.
export const iconsNow = async (t, user = true) => { const V = levelsOf(await raw(t)); return user ? V : { ...V, levels: V.levels.map(({ id, k }) => ({ id, k })) }; };
const when = k => k <= .02 ? 'from the whole island' : `at zoom ${k}`;

export function iconRoutes({ on, need, str, tx, log, save, changed }) {
  // Everything in one step after the other: two people at once do not undo each other.
  const go = f => async c => { const r = await tx(async t => { await t('SELECT pg_advisory_xact_lock(280035)'); const v = await raw(t), V = levelsOf(v); V.no = v?.no ?? 0; await f(t, V, c); await save(t, KEY, V); return iconsNow(t); }); changed(); return r; };
  const zoom = k => { k = Number(k); need(Number.isFinite(k) && k >= 0 && k <= 9, 'Choose on the map where it starts.'); return Math.round(Math.min(LAST, k) * 1000) / 1000; };
  const called = (v, V, me) => { const n = str(v, 24); need(n, 'Give the level a name.'); need(!V.levels.some(l => l.id !== me && l.name.toLowerCase() === n.toLowerCase()), 'There is a level with this name already.'); return n; };
  const find = (V, id) => { const l = V.levels.find(l => l.id === id); need(l, 'This level is not there any more. Choose another.', 404); return l; };
  on('PUT', 'icons', 'settings', go(async (t, V, { user, body }) => {
    if (body.first === true) { V.levels = LEVELS.map(l => ({ ...l })); V.kinds = {}; await t('UPDATE businesses SET level=NULL WHERE level<>ALL($1)', [LEVELS.map(l => l.id)]); return log(t, user, 'First icon levels put back', null); }
    if (body.order) {
      // The zooms stay where they are, and the levels change places: the one on top starts first.
      const O = Array.isArray(body.order) ? body.order.map(String) : [], K = V.levels.map(l => l.k), was = V.levels.map(l => l.name); need(O.length === K.length && new Set(O).size === K.length, 'The levels changed in the meantime. Open this page again.'); V.levels = O.map((id, i) => ({ ...find(V, id), k: K[i] }));
      const now = V.levels.map(l => l.name); if (now.join() !== was.join()) await log(t, user, 'Icon levels in another order', null, { order: was.join(', ') }, { order: now.join(', ') }); return;
    }
    const E = Object.entries(body.kinds && typeof body.kinds === 'object' ? body.kinds : {}); need(E.length && E.every(([k]) => isKind(k)), 'Choose a kind first.');
    for (const [k, id] of E) { const to = find(V, String(id)), was = V.kinds[k] ?? firstLevel(k); if (was === to.id) continue; if (to.id === firstLevel(k)) delete V.kinds[k]; else V.kinds[k] = to.id; await log(t, user, 'Icon level changed', kindOf(k)[0], { level: V.levels.find(l => l.id === was)?.name }, { level: to.name }); }
  }));
  on('POST', 'icons/levels', 'settings', go(async (t, V, { user, body }) => {
    need(V.levels.length < MOST, `${MOST} levels are enough. Remove one first.`); const l = { id: 'l' + ++V.no, name: called(body.name, V), k: zoom(body.k) }; V.levels = levelsOf({ levels: [...V.levels, l] }).levels; await log(t, user, 'Icon level added', l.name, null, { starts: when(l.k) });
  }));
  on('PUT', 'icons/levels/(\\w{1,12})', 'settings', go(async (t, V, { user, m, body }) => {
    const l = find(V, m[1]), was = { ...l };
    if (body.remove) {
      need(!LEVELS.some(x => x.id === l.id), 'The first four levels stay. You can give them another name or another start.'); const i = V.levels.indexOf(l), to = V.levels[i + 1] ?? V.levels[i - 1]; V.levels.splice(i, 1);
      for (const k in V.kinds) if (V.kinds[k] === l.id) { if (to.id === firstLevel(k)) delete V.kinds[k]; else V.kinds[k] = to.id; } await t('UPDATE businesses SET level=$2 WHERE level=$1', [l.id, to.id]); return log(t, user, 'Icon level removed', l.name, null, { level: to.name });
    }
    if (body.name !== undefined) l.name = called(body.name, V, l.id); if (body.k !== undefined) l.k = zoom(body.k); V.levels = levelsOf({ levels: V.levels }).levels;
    const o = x => ({ name: x.name, starts: when(x.k) }); if (was.name !== l.name || was.k !== l.k) await log(t, user, 'Icon level changed', l.name, o(was), o(l));
  }));
}
