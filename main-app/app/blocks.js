// "Collect map data": blocks drawn by driving around them. They stay beside the map. Only for the right to change the map.
import { sizeOf, tangled } from './public/block.js';
const r7 = v => Math.round(v * 1e7) / 1e7, good = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 85 && Math.abs(p[1]) <= 180;
export function blockRoutes({ on, need, q, tx, log }) {
  const list = (v, min, max, m) => { need(Array.isArray(v) && v.length >= min && v.length <= max && v.every(good), m); return v.map(p => p.map(r7)); };
  const shape = body => {
    const C = list(body.corners, 3, 100, 'A block needs 3 corners or more.'), k = Math.cos(C[0][0] * Math.PI / 180), P = C.map(p => [(p[1] - C[0][1]) * 111320 * k, (p[0] - C[0][0]) * 111320]), s = Math.abs(sizeOf(P)), road = Number(body.road);
    need(!tangled(P), 'The lines of this block cross each other. Move a corner first.'); need(s >= 20, 'This block is too small.'); need(s <= 4e6, 'This block is too large.'); need(road >= 0 && road <= 40, 'Bad request.'); return [JSON.stringify(C), road];
  };
  const SEE = 'SELECT b.id,b.corners,b.track,b.road::float road,b.added_at at,u.username "by" FROM drawn_blocks b LEFT JOIN users u ON u.id=b.added_by';
  on('GET', 'blocks', 'collect', async () => ({ blocks: await q(SEE + ' ORDER BY b.id') }));
  on('POST', 'blocks', 'collect', ({ user, body }) => { const S = shape(body), T = list(body.track, 0, 3000, 'This drive is too long. Drive around one block.'); return tx(async t => {
    await t('SELECT pg_advisory_xact_lock(1912)'); need((await t('SELECT count(*)::int n FROM drawn_blocks'))[0].n < 500, 'There are 500 blocks already. Remove some first.');
    const [r] = await t('INSERT INTO drawn_blocks(corners,road,track,added_by) VALUES($1,$2,$3,$4) RETURNING id', [...S, JSON.stringify(T), user.id]); await log(t, user, 'Block drawn by driving', `Block ${r.id}`); return r;
  }); });
  on('PUT', 'blocks/(\\d{1,9})', 'collect', ({ user, m, body }) => { const S = body.remove === true ? null : shape(body); return tx(async t => {
    const [r] = S ? await t('UPDATE drawn_blocks SET corners=$2,road=$3,changed_at=now() WHERE id=$1 RETURNING id', [m[1], ...S]) : await t('DELETE FROM drawn_blocks WHERE id=$1 RETURNING id', [m[1]]);
    need(r, 'This block was already removed.', 404); await log(t, user, S ? 'Drawn block changed' : 'Drawn block removed', `Block ${r.id}`); return {};
  }); });
}
