// Upload, check and publish a new island map.
import { at as for9, whereSql } from './rights.js';
import { fork } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { readSize, match, fileOf } from './mapscan.js';
import { saveMap } from './db.js';
import { lastNo, idOf } from './houses.js';
import { wholeAgain, partsAgain, splitsAgain } from './lands.js';
import { carry } from './islands.js';
import { namesAgain, lastEdit } from './edits.js';
// Reads a drawing in its own process. tell gets how far it is, from 0 to 1.
export function readFile(dir, svg, tell) {
  const id = crypto.randomUUID(), file = path.join(dir, id + '.svg'), out = path.join(dir, id + '.json'); fs.writeFileSync(file, svg);
  return new Promise((yes, no) => {
    const child = fork(path.join(import.meta.dirname, 'scan-child.js'), [file, out], { execArgv: ['--expose-gc', '--max-old-space-size=3000'], stdio: ['ignore', 'ignore', 'ignore', 'ipc'] }), timer = setTimeout(() => child.kill('SIGKILL'), 15 * 60000);
    child.on('message', tell); child.on('error', () => {}); child.on('exit', () => {
      clearTimeout(timer); try { const r = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : { error: 'The drawing could not be read. Save it again from Illustrator as SVG.' }; if (r.error) throw Error(/parsing|root node/i.test(r.error) ? 'This drawing is damaged or empty. Save it again from Illustrator as SVG.' : r.error); yes(r); } catch (e) { no(e); }
      fs.rmSync(file, { force: true }); fs.rmSync(out, { force: true });
    });
  });
}
const title = a => a.name_en || a.name_dv || (a.plot_number ? `Plot ${a.plot_number}` : 'Unnamed plot');

export function mapRoutes({ on, need, str, q, tx, log, dataDir, changed, host }) {
  // Lines in the drawing belong to a module. Without it they are left out, and nothing else changes.
  const lines = async (what, d) => (await host.ask('drawing', what, d))[0] ?? null;
  let job = null;
  const dir = path.join(dataDir, 'maps'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const old = async () => q(`SELECT a.id,a.name_en,a.name_dv,a.block,a.plot_number,s.points FROM plot_shapes s JOIN addresses a ON a.id=s.address_id JOIN map_versions v ON v.id=s.map_version_id WHERE v.is_current AND a.drawing_id IS NULL`);

  on('POST', 'mapfile', for9('map', () => [1]), async ({ req, body }) => {
    need(!job || job.state !== 'working', 'Another map is still being read. Wait until it is done.', 409);
    const svg = body.toString('utf8'), box = readSize(svg); need(box && /<\/svg>\s*$/.test(svg.slice(-200)), 'This is not a complete SVG file.');
    const [cur] = await q('SELECT width::float w,height::float h FROM map_versions WHERE is_current');
    const [other] = fileOf(svg) ? await q('SELECT l.name FROM map_files f LEFT JOIN locations l ON l.id=f.location_id WHERE f.id=$1', [fileOf(svg)]) : []; need(!other, other?.name ? `This is the file of ${other.name}. Upload it in Settings, Islands, ${other.name}.` : 'This file has all the islands. It is only to look at and to print. To change an island, download it by itself.');
    need(Math.abs(box[2] / cur.w - 1) < .005 && Math.abs(box[3] / cur.h - 1) < .005, `This drawing is ${box[2]} × ${box[3]}, but the map is ${cur.w} × ${cur.h}. Export it with the same artboard.`);
    let name = 'map.svg'; try { name = str(decodeURIComponent(req.headers['x-name'] ?? 'map.svg'), 120); } catch {}
    const id = crypto.randomUUID(), me = job = { id, state: 'working', progress: 0, name };
    readFile(dir, body, p => { me.progress = p; }).then(async r => {
      const net = r.net?.kinds.length ? await lines('preview', { q, net: r.net }) : null, only = r.plots.length < 20 && net?.info.kinds.some(k => k.total); me.netInfo = net?.info; me.netView = net?.view; if (r.net && !net) me.groups = r.net.groups;
      if (only) { Object.assign(me, { r, only: true, state: 'ready', summary: { only: true, net: me.netInfo } }); return; }
      if (r.plots.length < 20) throw Error('Only a few closed plots were found, and no underground lines. Check that the plot lines are visible, or that the layers are named Electricity, Fiber, Water and Sewerage.');
      const { old: O, kept } = await wholeAgain(q, await old(), r.plots), m = match(O, r.plots), by = new Map(O.map(o => [o.id, o]));
      Object.assign(me, { r, m, kept, state: 'ready', summary: { net: me.netInfo, groups: me.groups,
        matched: m.byNew.size, fresh: r.plots.length - m.byNew.size, unsure: [...m.unsure].map(i => title(by.get(m.byNew.get(i)))),
        gone: m.gone.map(id => by.get(id)).filter(a => a.name_en || a.name_dv).map(title), goneCount: m.gone.length, lost: r.lost,
        names: [...m.byNew].map(([i, id]) => ({ now: by.get(id), svg: r.plots[i] })).filter(({ now, svg }) => (svg.en && now.name_en && svg.en !== now.name_en) || (svg.dv && now.name_dv && svg.dv !== now.name_dv)).map(({ now, svg }) => ({ now: title(now), drawing: svg.en || svg.dv })) } });
    }).catch(e => { me.state = 'error'; me.error = e.message; });
    return { id };
  }, 95e6);
  on('GET', 'mapfile', for9('map', () => [1]), async () => job ? { id: job.id, state: job.state, progress: job.progress, name: job.name, error: job.error, summary: job.summary, hand: await lastEdit(q, 1, (await q("SELECT max(created_at) x FROM map_versions WHERE file_name<>'Changed by hand'"))[0].x) } : { state: 'none' });
  on('GET', 'mapfile/shapes', for9('map', () => [1]), async () => { need(job?.state === 'ready', 'There is no new map to look at.', 404); const net = job.netView ? { net: job.netView } : {};
    if (job.only) return { only: true, ...net };
    return { ...net, background: { ...job.r.background, texts: job.r.background.texts.map(({ p, ...x }) => ({ ...x, ...(p >= 0 && { id: 'n' + p }) })) }, shapes: job.r.plots.map((o, i) => ({ id: 'n' + i, p: o.points, f: o.fill, en: o.en, dv: o.dv, h: true, mark: !job.m.byNew.has(i) ? 'new' : job.m.unsure.has(i) ? 'unsure' : '' })) }; });
  on('POST', 'mapfile/discard', for9('map', () => [1]), async () => { need(job?.state !== 'working', 'Wait until the map is read.', 409); job = null; return {}; });
  on('POST', 'mapfile/publish', for9('map', () => [1]), async ({ user, body }) => {
    need(job?.state === 'ready' && job.id === body.id, 'Upload the map again.', 409); const { r, m, name, kept } = job; job.state = 'saving';
    try {
      await tx(async t => {
        await t('LOCK TABLE map_versions IN EXCLUSIVE MODE'); await lines('keep', { t });
        // Only lines in the file: the houses stay, and this still becomes a version of its own.
        if (job.only) {
          const [v] = await t('INSERT INTO map_versions(file_name,width,height,background,is_current,uploaded_by) SELECT $1,width,height,background,false,$2 FROM map_versions WHERE is_current RETURNING id', [name, user.id]);
          await t('INSERT INTO plot_shapes(map_version_id,address_id,points,fill) SELECT $1,address_id,points,fill FROM plot_shapes WHERE map_version_id=(SELECT id FROM map_versions WHERE is_current)', [v.id]);
          await t('UPDATE map_versions SET is_current=false WHERE is_current'); await t('UPDATE map_versions SET is_current=true WHERE id=$1', [v.id]); await lines('save', { t, net: r.net, user }); await log(t, user, 'New underground lines published', name); return;
        }
        let next = await lastNo(t);
        const S = r.plots.map((o, i) => ({ ...o, id: m.byNew.get(i) ?? idOf(++next), fresh: !m.byNew.has(i) })), N = S.filter(s => s.fresh), K = S.filter(s => !s.fresh && (s.en || s.dv));
        await t('INSERT INTO addresses(id,name_en,name_dv,is_address) SELECT * FROM unnest($1::text[],$2::text[],$3::text[],$4::bool[])', [N.map(s => s.id), N.map(s => s.en), N.map(s => s.dv), N.map(s => !!(s.en || s.dv) || (!s.ring && s.area < 4500))]);
        await t(`UPDATE addresses a SET name_en=${body.names ? 'coalesce(x.en,a.name_en)' : 'coalesce(a.name_en,x.en)'},name_dv=${body.names ? 'coalesce(x.dv,a.name_dv)' : 'coalesce(a.name_dv,x.dv)'} FROM unnest($1::text[],$2::text[],$3::text[]) AS x(id,en,dv) WHERE a.id=x.id`, [K.map(s => s.id), K.map(s => s.en), K.map(s => s.dv)]);
        const again = partsAgain(S, kept ?? []); S.push(...again.add);
        const [now] = await t('SELECT id FROM map_versions WHERE is_current'), version = await saveMap(t, name, r.size, { ...r.background, texts: r.background.texts.map(({ p, ...x }) => ({ ...x, ...(p >= 0 && { id: S[p].id }) })) }, S, user.id); await carry(t, now.id, version); await again.save(t, version);
        if (r.net?.kinds.length) await lines('save', { t, net: r.net, user });
        await log(t, user, 'New map published', name);
      });
      job = null; changed(); return {};
    } catch (e) { job.state = 'ready'; throw e; }
  });
  on('GET', 'mapversions', for9('map', () => [1]), async ({ user }) => ({
    versions: await q('SELECT v.id,v.file_name name,v.created_at at,v.is_current current,u.username by FROM map_versions v LEFT JOIN users u ON u.id=v.uploaded_by ORDER BY v.id DESC'),
    orphans: (await q(`SELECT a.* FROM addresses a WHERE (a.name_en IS NOT NULL OR a.name_dv IS NOT NULL OR EXISTS(SELECT 1 FROM address_details WHERE address_id=a.id) OR ${host.holds('a')})
      AND NOT EXISTS(SELECT 1 FROM plot_shapes s JOIN map_versions v ON v.id=s.map_version_id JOIN addresses b ON b.id=s.address_id WHERE v.is_current AND (b.id=a.id OR b.place_id=a.id)) AND ${whereSql(user, 'map', 'a.location_id')} ORDER BY a.name_en`)).map(title) }));
  on('POST', 'mapversions/(\\d+)/use', for9('map', () => [1]), ({ user, m }) => tx(async t => {
    await t('LOCK TABLE map_versions IN EXCLUSIVE MODE');
    const [v] = await t('SELECT file_name FROM map_versions WHERE id=$1', [m[1]]); need(v, 'Not found.', 404); const [now] = await t('SELECT id FROM map_versions WHERE is_current');
    await lines('keep', { t }); await t('UPDATE map_versions SET is_current=false WHERE is_current'); await lines('restore', { t, version: Number(m[1]) }); await t('UPDATE map_versions SET is_current=true WHERE id=$1', [m[1]]); await carry(t, now.id, Number(m[1])); await splitsAgain(t); await namesAgain(t, host, user);
    await log(t, user, 'Map version changed', v.file_name); job = null; return {};
  }).then(r => { changed(); return r; }));
}
