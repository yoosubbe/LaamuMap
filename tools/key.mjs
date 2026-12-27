// Makes a new pair of keys for signing updates: node key.mjs
// update.key is SECRET: never commit, send or publish it. update.pub goes into main-app/app and onto the server (new-key.sh).
import c from 'node:crypto'; import fs from 'node:fs';
if (fs.existsSync('update.key')) { console.log('update.key is already here. Nothing was changed.'); process.exit(0); }
const k = c.generateKeyPairSync('ed25519'); fs.writeFileSync('update.key', k.privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 }); fs.writeFileSync('update.pub', k.publicKey.export({ type: 'spki', format: 'pem' })); console.log('Made update.key (secret) and update.pub.');
