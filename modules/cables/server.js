// Cables: the underground lines on the map and their details.
import { workRoutes, pointsFor } from './work.js';
import { KINDS, lineRoutes, linesFor, previewLines, saveLines, restoreLines, keepSnapshot } from './lines.js';

export default function start(app) {
  const { q, setting, saveSetting, log, can } = app;
  workRoutes({ ...app, on: app.on, read: lineRoutes(app) });
  return {
    map: async ({ user }) => ({ ...await linesFor(q, setting, user), ...can(user, 'seelines') && { spots: await pointsFor(q) } }),
    // Something to show to people who are not signed in: a kind of line that is switched on and has lines.
    visitors: async () => { const S = await setting('public_lines') ?? {}, on = KINDS.filter(k => S[k] === true); return on.length > 0 && (await q('SELECT 1 FROM net_lines WHERE NOT removed AND part=\'main\' AND kind=ANY($1) LIMIT 1', [on])).length > 0; },
    options: async () => ({ lines: await setting('public_lines'), samples: (await setting('samples')) === true }),
    async saveOptions({ t, user, body }) { if (body.lines) { const v = Object.fromEntries([...KINDS, 'details'].map(k => [k, body.lines[k] === true])); await saveSetting(t, 'public_lines', v); await log(t, user, 'Public underground layers changed', null, null, v); } },
    // Lines that are in the drawing of a new map.
    async drawing(what, d) {
      if (what === 'preview') return previewLines(d.q, d.net);
      if (what === 'keep') return void await keepSnapshot(d.t);
      if (what === 'save') return void await saveLines(d.t, d.net, d.user);
      if (what === 'restore') return void await restoreLines(d.t, (await d.t('SELECT net FROM map_versions WHERE id=$1', [d.version]))[0]?.net);
    },
  };
}
