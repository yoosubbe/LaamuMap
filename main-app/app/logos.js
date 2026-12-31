// The logo of a place, as its icon on the map. The phone makes it square and small, and the map draws it round with a white edge.
import crypto from 'node:crypto';
import { bareJpeg } from './jpeg.js';
import { SEEN } from './businesses.js';
export const SIZES = [.8, 2];
// The size of a picture, from the picture itself.
const sizeOf = b => { let i = 2; while (i + 9 < b.length && b[i] === 0xff) { const k = b[i + 1]; if (k >= 0xc0 && k <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(k)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); } return null; };
// What the form sends: nothing (it stays), null (away), or a new picture. Gives the code of the picture.
export async function logoFrom(t, need, v) {
  if (v === null || v === '') return null; const b = bareJpeg(Buffer.from(String(v), 'base64')), s = b && sizeOf(b); need(b && b.length < 9e4 && s && s[0] === s[1] && s[0] >= 32 && s[0] <= 512, 'This logo could not be read. Choose it again.');
  const code = crypto.createHash('sha256').update(b).digest('hex').slice(0, 16); await t('INSERT INTO logos VALUES($1,$2) ON CONFLICT DO NOTHING', [code, b]); return code;
}
export const tidyLogos = t => t('DELETE FROM logos l WHERE NOT EXISTS(SELECT 1 FROM businesses WHERE logo=l.code)');
export function logoRoutes({ on, need, q }) {
  // Only who gets the place on the map gets its logo.
  on('GET', 'logo/([0-9a-f]{16})', 'open', async ({ user, m, res }) => {
    const [l] = await q(`SELECT picture FROM logos WHERE code=$1 AND EXISTS(SELECT 1 FROM businesses b LEFT JOIN addresses a ON a.id=b.address_id WHERE b.logo=$1 AND ${SEEN(user)})`, [m[1]]); need(l, 'This logo was not found.', 404);
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': l.picture.length, 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' }); res.end(l.picture); return res;
  });
}
