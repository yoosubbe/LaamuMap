// Signs the list of files of an update. Used by make_update.py. The secret key: $UPDATE_KEY, or update.key beside this file.
import c from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
const i = JSON.parse(fs.readFileSync(0)), key = process.env.UPDATE_KEY || path.join(import.meta.dirname, 'update.key');
process.stdout.write(c.sign(null, Buffer.from(JSON.stringify([i.app, i.version, i.launcher, Object.entries(i.files).sort((a, b) => a[0] < b[0] ? -1 : 1)])), fs.readFileSync(key)).toString('base64'));
