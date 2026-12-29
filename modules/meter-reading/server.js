// Meter reading: meters, monthly readings, checking, reading lists, prices and the Excel files.
import { setKit } from './kit.js';
import { here } from './island.js';
import { meterRoutes } from './meters.js';
import { readingRoutes, historySql, hidden } from './readings.js';
import { listRoutes } from './lists.js';
import { prelistRoutes } from './prelist.js';
import { codeRoutes, CODE, CODE_COLS } from './codes.js';
import { printedRoutes } from './printed.js';

export default function start(app) {
  setKit(app); codeRoutes(app); const { on, need, str, q, tx, log, changed, setting, saveSetting, can, where } = app;
  meterRoutes(app); readingRoutes(app); listRoutes(app); prelistRoutes(app, printedRoutes(app));
  const hex = v => { v = str(v, 9).toLowerCase(); if (/^[0-9a-f]{6}$/.test(v)) v = '#' + v; need(/^#[0-9a-f]{6}$/.test(v), 'Write the colour as a code, such as #CFE0FF.'); return v; };
  on('PUT', 'readingcolors', ['check', 'fields'], ({ user, body }) => tx(async t => {
    const was = colors(await setting('reading_colors')), v = Object.fromEntries(['done', 'todo', 'confirm', 'access'].map(k => [k, body[k] === undefined ? was[k] : hex(body[k])])); v.partly = v.confirm; await saveSetting(t, 'reading_colors', v); await log(t, user, 'Reading colours changed', null, null, v); return {};
  }).then(r => { changed(); return r; }));
  // What was the colour of "Partly" is now the colour of "To confirm".
  const colors = v => ({ access: '#f3b8a4', confirm: v?.partly ?? '#ffd873', ...v });
  const meters = (id, user, island) => q(`SELECT m.id::int,${can(user, 'contacts', island) ? 'm.phone,' : ''}m.kind,m.label,m.meter_number number,m.fee,m.sub,m.business::int,m.phases ph,m.ctype,${CODE_COLS},m.net,m.look,m.list_name ln,${hidden(user)} hid,(${historySql(14, user)}) h FROM meters m ${CODE} WHERE m.address_id=$1 AND m.active ORDER BY m.kind,m.id`, [id]);
  return {
    house: async ({ user, id, island }) => can(user, 'meters', island) ? { meters: await meters(id, user, island) } : null,
    map: async ({ user }) => user ? { readingColors: colors(await setting('reading_colors')), ...(can(user, 'meters', 'any') && { prices: await setting('prices') }) } : null,
    // The map as a file with layers: one mark for each meter in use. No names, contact numbers or readings.
    svg: async ({ user, q }) => can(user, 'meters', 'any') ? [{ name: 'Meters', marks: (await q(`SELECT address_id house,kind,meter_number text FROM meters m WHERE active AND address_id IS NOT NULL AND ${here(user, 'meters')} ORDER BY address_id,kind,id`)).map(m => ({ house: m.house, kind: m.kind, color: m.kind === 'water' ? '#2f8fe0' : '#f2b705', text: m.text })) }] : null,
    // Houses that came with a list and have no place on the map yet.
    loose: user => can(user, 'meters') || where(user, 'meters'),
    holds: a => `EXISTS(SELECT 1 FROM meters WHERE address_id=${a}.id AND active)`,
    counts: async () => { const [x] = await q("SELECT (SELECT count(*)::int FROM meters WHERE active) m,(SELECT count(*)::int FROM readings WHERE status<>'replaced') r"); return [['Meters', x.m], ['Readings', x.r]]; },
    clash: c => /^meter/.test(c) ? 'That meter number is already used at another house.' : null,
    options: async () => ({ prices: await setting('prices') }),
    async saveOptions({ t, user, body }) {
      if (!body.prices) return;
      const num = (v, m) => { const n = Number(v); need(v !== '' && v != null && Number.isFinite(n) && n >= 0 && n < 1e5, m); return n; }, L = body.prices; need(Array.isArray(L) && L.length && L.length <= 60, 'Bad request.');
      const v = L.map(p => { need(/^20\d\d-(0[1-9]|1[0-2])$/.test(p.from), 'Choose the month from which the prices count.'); need(Array.isArray(p.steps) && p.steps.length && p.steps.length <= 20, 'Add at least one step.'); let last = 0; return { from: p.from, steps: p.steps.map(([to, price]) => { to = num(to, 'Write the units of every step.'); need(to > last, 'Every step must end higher than the one before.'); last = to; return [to, num(price, 'Write the price of every step.')]; }), above: p.above === '' || p.above == null ? null : num(p.above, 'Write the price above the last step as a number.'), discount: num(p.discount || 0, 'Write the discount as a number.'), fee: num(p.fee || 0, 'Write the monthly fee as a number.') }; });
      need(new Set(v.map(p => p.from)).size === v.length, 'Two price lists start in the same month.'); v.sort((a, b) => a.from < b.from ? -1 : 1); await saveSetting(t, 'prices', v); await log(t, user, 'Electricity prices changed', `From ${v.at(-1).from}`, null, { prices: v.at(-1) });
    },
  };
}
