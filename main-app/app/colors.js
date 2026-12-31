// The colours of the map: the first ones, and what someone made of them in Settings.
import { at } from './rights.js';
export const COLORS = { sea: '#a5d8e8', deep: '#b5e0ec', reef: '#c8eaf0', sand: '#f0e2bd', road: '#ffffff', plot: '#f4efe3', green: '#a8cf8f', line: '#8a8f8c', live: '#e6e3d3', build: '#d8e3ea', empty: '#fdfdfb', zone: '#cbe5b6' };
export const MARKS = { live: 'Lived in', build: 'Under construction', empty: 'Empty plot', zone: 'Green zone' };
const ok = v => typeof v === 'string' && /^#[\da-f]{6}$/i.test(v);
export const colorsOf = v => Object.fromEntries(Object.entries(COLORS).map(([k, c]) => [k, ok(v?.[k]) ? v[k].toLowerCase() : c]));

// Land outside a drawing: the green, mixed with the sand of the plots. The browser does the same, see LAND.wild in map.js.
export const wildOf = K => '#' + [1, 3, 5].map(i => Math.round(parseInt(K.green.slice(i, i + 2), 16) * .38 + parseInt(K.plot.slice(i, i + 2), 16) * .62).toString(16).padStart(2, '0')).join('');

export function colorRoutes({ on, need, tx, log, save, setting, changed, islesOf }) {
  const done = p => p.then(r => { changed(); return r; });
  on('PUT', 'mapcolors', 'settings', ({ user, body }) => done(tx(async t => {
    if (body.first) { await save(t, 'map_colors', null); await log(t, user, 'First map colours put back', null); return COLORS; }
    const was = colorsOf(await setting('map_colors')), now = { ...was }; for (const k in COLORS) if (k in body) { need(ok(body[k]), 'Write each colour as #435D70.'); now[k] = body[k].toLowerCase(); }
    const diff = Object.keys(now).filter(k => now[k] !== was[k]), pick = o => Object.fromEntries(diff.map(k => [k, o[k]])); await save(t, 'map_colors', now); if (diff.length) await log(t, user, 'Map colours changed', null, pick(was), pick(now)); return now;
  })));
  // One or many houses at once. Areas of a joined place count as that place.
  on('PUT', 'marks', at('edit', c => islesOf(Array.isArray(c.body.ids) ? c.body.ids.map(String) : [])), ({ user, body }) => done(tx(async t => {
    const mark = body.mark ?? null, L = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(String))]; need(mark === null || mark in MARKS, 'Choose lived in, under construction, empty plot or green zone.'); need(L.length && L.length <= 500, 'Choose a house first.');
    const A = await t('SELECT id,mark,name_en,name_dv,plot_number FROM addresses WHERE id IN (SELECT coalesce(place_id,id) FROM addresses WHERE id=ANY($1)) ORDER BY id FOR UPDATE', [L]); need(A.length, 'This house was not found.', 404);
    const C = A.filter(a => a.mark !== mark); if (!C.length) return { changed: 0 }; await t('UPDATE addresses SET mark=$2,updated_at=now() WHERE id=ANY($1)', [C.map(a => a.id), mark]);
    const say = m => MARKS[m] ?? 'no mark'; if (C.length === 1) await log(t, user, 'House marked', C[0].name_en || C[0].name_dv || (C[0].plot_number ? `Plot ${C[0].plot_number}` : C[0].id), { mark: say(C[0].mark) }, { mark: say(mark) }); else await log(t, user, 'Houses marked', `${say(mark)}, ${C.length} houses`); return { changed: C.length };
  })));
}
