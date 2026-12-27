// Puts a finished update in the updates repository, where the app looks for it:
//   node tools/publish.mjs <folder of the updates repository> <update.zip> "What is new" "Another line"
// It only changes files in that folder. Commit and push it afterwards.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const { unzipSync } = createRequire(path.join(import.meta.dirname, '../main-app/app/package.json'))('fflate'), stop = t => { console.error(t); process.exit(1); };
const [dir, zip, ...notes] = process.argv.slice(2); if (!dir || !zip || !notes.length) stop('node tools/publish.mjs <folder> <update.zip> "What is new" ...'); if (!fs.existsSync(dir)) stop(`There is no folder ${dir}.`);
const raw = fs.readFileSync(zip); if (raw.length > 95e6) stop('This file is too large for GitHub.');
const Z = unzipSync(raw, { filter: f => ['update.json', 'module/module.json'].includes(f.name) }), read = n => JSON.parse(Buffer.from(Z[n]).toString()), info = read('update.json'), id = /^laamumaps-module:(.+)$/.exec(info.app)?.[1];
const { signed } = await import('../main-app/app/signed.js'), pub = fs.readFileSync(path.join(import.meta.dirname, '../main-app/app/update.pub'), 'utf8');
if (!info.signature || !crypto.verify(null, signed(info), pub, Buffer.from(info.signature, 'base64'))) stop('This file is not signed with the right key, so the app would refuse it.');
const list = path.join(dir, 'updates.json'), j = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, 'utf8')) : {}, file = `${id ?? 'main'}/${path.basename(zip)}`, m = id && read('module/module.json');
if (id) (j.modules ??= {})[id] = { name: m.name, version: m.version, file, kit: m.kit, needs: m.needs, notes }; else j.main = { version: info.version, file, notes };
fs.mkdirSync(path.join(dir, path.dirname(file)), { recursive: true }); fs.copyFileSync(zip, path.join(dir, file)); fs.writeFileSync(list, JSON.stringify(j, null, 2) + '\n'); console.log(`Added ${id ? m.name : 'LaamuMaps'} ${info.version}. Now commit and push ${dir}.`);
