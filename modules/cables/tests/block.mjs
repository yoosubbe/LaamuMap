// One block moves a little, or a whole island slides without turning: which spots of the lines go along. Needs no app: node modules/cables/tests/block.mjs
import { moveAlong } from '../lines.js';
let bad = 0; const ok = (t, c, x) => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', t, c ? '' : JSON.stringify(x)); };
async function run(event) {
  const lines = [{ id: 1, p: [[10, 10], [200, 10], [400, 10]] }, { id: 2, p: [[1000, 0], [1100, 0]] }], points = [{ id: 1, x: 12, y: 10 }, { id: 2, x: 1000, y: 0 }], maps = [{ id: 9, net: structuredClone(lines).map(l => ({ ...l, n: 'x', r: false })) }], out = { lines: {}, points: {}, maps: {} };
  const t = async (sql, v) => sql.startsWith('SELECT id,points') ? structuredClone(lines) : sql.startsWith('SELECT id,x') ? points : sql.startsWith('SELECT id,net') ? structuredClone(maps) : (/net_lines/.test(sql) ? out.lines[v[0]] = JSON.parse(v[1]) : /cables_points/.test(sql) ? out.points[v[0]] = v.slice(1) : out.maps[v[0]] = JSON.parse(v[1]), []);
  // The first island ends at x 700, the second starts there.
  await moveAlong({ islandAt: async (t, x) => ({ id: x < 700 ? 1 : 2, open: true }) }, t, { turn: 0, size: 1, ...event }); return out;
}
const onBlock = x => x > 0 && x < 50, B = await run({ island: 1, on: onBlock, move: (x, y) => onBlock(x) ? [x + 1.1, y] : [x, y] });
ok('block: only the spot on it moves', JSON.stringify(B.lines) === '{"1":[[11.1,10],[200,10],[400,10]]}', B.lines); ok('block: the pit on it moves, the other stays', JSON.stringify(B.points) === '{"1":[13.1,10]}', B.points);
ok('block: the copy with the older map too', B.maps[9]?.[0].p[0][0] === 11.1 && B.maps[9][0].n === 'x' && !('moved' in B.maps[9][0]) && B.maps[9][1].p[0][0] === 1000, B.maps);
const S = await run({ island: 2, on: x => x > 900, move: (x, y) => [x + 5, y] });
ok('an island slides: only its own line and pit move', JSON.stringify(S.lines) === '{"2":[[1005,0],[1105,0]]}' && JSON.stringify(S.points) === '{"2":[1005,0]}', S);
console.log(bad ? bad + ' BAD' : 'ALL OK'); process.exit(bad ? 1 : 0);
