// Runs the map scan in its own process, so a bad drawing can never stop the app.
import fs from 'node:fs';
import { scan } from './mapscan.js';
const [, , file, out] = process.argv; let last = 0;
try { const r = scan(fs.readFileSync(file, 'utf8'), p => { if (p - last > .02) { last = p; process.send?.(p); } }); fs.writeFileSync(out, JSON.stringify(r)); process.exit(0); }
catch (e) { fs.writeFileSync(out, JSON.stringify({ error: e.message })); process.exit(0); }
