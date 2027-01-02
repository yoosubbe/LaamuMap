// Two photos for every house. Photos from people without the editing right wait for approval.
import fs from 'node:fs';
import path from 'node:path';
import { can, at, whereSql } from './rights.js';
import { bareJpeg } from './jpeg.js';
export function photoRoutes({ on, need, str, q, tx, log, dataDir, islesOf }) {
  const dir = path.join(dataDir, 'houses'); fs.mkdirSync(dir, { recursive: true });
  const who = 'a.name_en en,a.name_dv dv,a.plot_number n', side = s => s === 1 ? 'Front' : 'Street';
  const nameOf = a => a.name_en || a.name_dv || a.id;
  const ofPhoto = async id => (await q('SELECT a.location_id i FROM house_photos p JOIN addresses a ON a.id=p.address_id WHERE p.id=$1', [id])).map(p => p.i);
  on('POST', 'photos', at(['photos', 'addphotos'], c => islesOf([c.body.address])), async ({ user, body, isles }) => {
    const id = str(body.id, 40), slot = Number(body.slot), b = bareJpeg(Buffer.from(String(body.photo ?? ''), 'base64')); need(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) && (slot === 1 || slot === 2), 'Bad request.'); need(b && b.length < 3e6, 'This photo could not be read. Choose another one.');
    const live = can(user, 'photos', isles); fs.writeFileSync(path.join(dir, id + '.jpg'), b, { flag: 'wx' });
    try {
      return await tx(async t => {
        const [a] = await t('SELECT id,name_en,name_dv,place_id FROM addresses WHERE id=$1 FOR UPDATE', [str(body.address, 20)]); need(a && !a.place_id, 'This address was not found.', 404);
        if (live) await t("UPDATE house_photos SET status='old' WHERE address_id=$1 AND slot=$2 AND status='live'", [a.id, slot]);
        // A new photo from the same person takes the place of the one that still waits.
        else { await t("UPDATE house_photos SET status='old' WHERE address_id=$1 AND slot=$2 AND status='waiting' AND added_by=$3", [a.id, slot, user.id]); need((await t("SELECT 1 FROM house_photos WHERE added_by=$1 AND status='waiting'", [user.id])).length < 200, 'Many of your photos are still waiting. Let someone approve them first.'); }
        await t('INSERT INTO house_photos(id,address_id,slot,status,added_by,decided_by,decided_at) VALUES($1,$2,$3,$4,$5,$6,$7)', [id, a.id, slot, live ? 'live' : 'waiting', user.id, live ? user.id : null, live ? new Date() : null]);
        await log(t, user, live ? 'House photo changed' : 'House photo added, waiting', `${nameOf(a)}, ${side(slot)}`); return { status: live ? 'live' : 'waiting' };
      });
    } catch (e) { fs.rmSync(path.join(dir, id + '.jpg'), { force: true }); throw e; }
  });
  on('GET', 'photos/([0-9a-f-]{36})', '', async ({ user, m, res }) => {
    const [p] = await q('SELECT p.id,p.status,p.added_by,a.location_id i FROM house_photos p JOIN addresses a ON a.id=p.address_id WHERE p.id=$1', [m[1]]); need(p && (p.status === 'live' && can(user, 'seephotos', p.i) || ['photos', 'approve'].some(r => can(user, r, p.i)) || p.status === 'waiting' && p.added_by === user.id), 'The photo was not found.', 404);
    const f = path.join(dir, p.id + '.jpg'); need(fs.existsSync(f), 'The photo was not found.', 404); res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' }); fs.createReadStream(f).pipe(res); return res;
  });
  on('GET', 'photos', at('approve'), ({ user }) => q(`SELECT p.id,p.slot,p.added_at at,u.username by,a.id a,${who},(SELECT id FROM house_photos l WHERE l.address_id=p.address_id AND l.slot=p.slot AND l.status='live') now FROM house_photos p JOIN addresses a ON a.id=p.address_id JOIN users u ON u.id=p.added_by WHERE p.status='waiting' AND ${whereSql(user, 'approve', 'a.location_id')} ORDER BY p.added_at LIMIT 200`));
  on('PUT', 'photos/([0-9a-f-]{36})', at(['photos', 'approve'], c => ofPhoto(c.m[1])), ({ user, m, body, isles }) => tx(async t => {
    const [p] = await t('SELECT p.*,a.name_en,a.name_dv FROM house_photos p JOIN addresses a ON a.id=p.address_id WHERE p.id=$1 FOR UPDATE OF p', [m[1]]); need(p && p.status !== 'old', 'This photo was already handled.', 409); const to = `${nameOf(p)}, ${side(p.slot)}`;
    need(can(user, p.status === 'waiting' ? 'approve' : 'photos', isles), 'Your account does not have the right to do this.', 403); // a photo that waits is for "Photos to approve", one on the map for "Edit photos"
    if (body.remove) { await t("UPDATE house_photos SET status='old',decided_by=$2,decided_at=now() WHERE id=$1", [p.id, user.id]); await log(t, user, p.status === 'waiting' ? 'House photo refused' : 'House photo removed', to); return {}; }
    need(p.status === 'waiting', 'This photo was already handled.', 409);
    await t("UPDATE house_photos SET status='old' WHERE address_id=$1 AND slot=$2 AND status='live'", [p.address_id, p.slot]); await t("UPDATE house_photos SET status='live',decided_by=$2,decided_at=now() WHERE id=$1", [p.id, user.id]); await log(t, user, 'House photo approved', to); return {};
  }));
}
export const photosOf = (q, user, id, isle) => q(`SELECT p.id,p.slot,p.status s,u.username by FROM house_photos p JOIN users u ON u.id=p.added_by WHERE p.address_id=$1 AND (p.status='live' OR p.status='waiting' AND ($2 OR p.added_by=$3)) ORDER BY p.slot,p.status,p.added_at`, [id, can(user, 'photos', isle) || can(user, 'approve', isle), user.id]);
