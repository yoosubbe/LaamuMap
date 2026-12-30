// Works a bend out beside the app, so that the map stays quick for everyone while it takes some seconds.
import { parentPort, workerData as g } from 'node:worker_threads';
import { plan, affine } from './fitting.js';
import { fitIn } from './room.js';
// some: the same bend, but blocks without empty land stay. null when all of them have room.
const { W, C, blocks, move } = await plan(g.M, g.B, g.pins, g.drives, g.roads, g.green), r = g.all ? null : fitIn(g.M, g.B, move, blocks, g.shore, affine);
parentPort.postMessage({ W, C, blocks, some: r?.stay.length ? r : null });
