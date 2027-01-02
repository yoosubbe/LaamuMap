// Cables: the underground lines on the map and their details.
import { setKit } from './kit.js';
import { workRoutes, pointsFor } from './work.js';
import { KINDS, lineRoutes, linesFor, svgLayers, previewLines, saveLines, restoreLines, keepSnapshot, moveAlong, anyOpen, onMine } from './lines.js';

export default function start(app) {
  setKit(app); const { q, setting, saveSetting, log, can } = app;
  workRoutes({ ...app, on: app.on, read: lineRoutes(app) });
  // The house at the end of a line to a house. When two houses change places the cable stays in the ground, so it stays with its plot.
  app.hear('house.moved', async (t, { from, to, merge }) => {
    if (merge) await t('INSERT INTO cables_moves(merge,line_id,house) SELECT $1,id,$2 FROM net_lines WHERE house_id=$2 ON CONFLICT DO NOTHING', [merge, from]);
    await t('UPDATE net_lines SET house_id=$2 WHERE house_id=$1', [from, to]);
  });
  app.hear('house.unmerged', async (t, { merge, from, to }) => {
    await t('UPDATE net_lines l SET house_id=$2 FROM cables_moves x WHERE x.merge=$1 AND x.house=$2 AND l.id=x.line_id AND l.house_id=$3', [merge, from, to]);
    await t('DELETE FROM cables_moves WHERE merge=$1 AND house=$2', [merge, from]);
  });
  app.hear('map.moved', (t, d) => moveAlong(app, t, d));
  return {
    map: async ({ user }) => {
      const o = { ...await linesFor(app, q, setting, user), ...can(user, 'seelines', 'any') && { spots: await onMine(app, q, user, ['seelines'], await pointsFor(q)) } };
      // ro: the person may look at this one, but draws on other islands only.
      if (can(user, 'lines', 'any') && !can(user, 'lines')) for (const k of ['lines', 'spots']) { const ok = new Set(await onMine(app, q, user, ['lines'], o[k])); for (const x of o[k]) if (!ok.has(x)) x.ro = 1; }
      return o;
    },
    // The downloaded map file: a layer of its own for each kind of line. Never the samples.
    svg: ({ user, island }) => can(user, 'seelines', 'any') ? svgLayers(app, q, island, user) : null,
    // Something to show to people who are not signed in: a kind of line that is switched on and has lines.
    visitors: async () => { const S = await setting('public_lines') ?? {}, on = KINDS.filter(k => S[k] === true); return on.length > 0 && anyOpen(app, q, on); },
    options: async () => ({ lines: await setting('public_lines'), samples: (await setting('samples')) === true }),
    async saveOptions({ t, user, body }) { if (body.lines) { const v = Object.fromEntries([...KINDS, 'details'].map(k => [k, body.lines[k] === true])); await saveSetting(t, 'public_lines', v); await log(t, user, 'Public underground layers changed', null, null, v); } },
    // Lines that are in the drawing of a new map.
    async drawing(what, d) {
      if (what === 'preview') return previewLines(d.q, d.net);
      if (what === 'keep') return void await keepSnapshot(app, d.t);
      if (what === 'save') return void await saveLines(d.t, d.net, d.user);
      if (what === 'restore') return void await restoreLines(d.t, (await d.t('SELECT net FROM map_versions WHERE id=$1', [d.version]))[0]?.net);
    },
  };
}
