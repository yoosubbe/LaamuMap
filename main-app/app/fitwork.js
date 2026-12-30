// Works a bend out beside the app, so that the map stays quick for everyone while it takes some seconds.
import { parentPort, workerData as g } from 'node:worker_threads';
import { plan } from './fitting.js';
const { W, C, blocks } = await plan(g.M, g.B, g.pins, g.drives, g.roads, g.green); parentPort.postMessage({ W, C, blocks });
