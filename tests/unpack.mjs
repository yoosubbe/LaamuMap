// Reads a packed map from the input and writes it as JSON, for the other tests.
import { unpack } from '../main-app/app/public/pack.js';
const L = []; for await (const c of process.stdin) L.push(c); const m = unpack(new Uint8Array(Buffer.concat(L))); for (const l of [...m.background.lines ?? [], ...m.ground ?? [], ...m.shores ?? []]) delete l.q; process.stdout.write(JSON.stringify(m));
