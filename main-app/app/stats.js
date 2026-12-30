// Statistics: who opens the map, how long, and how much data goes over the line. Only counts are kept.
// Visitors: a random number in a cookie, the kind of phone, times and amounts, and only the name of the island. Never a name, an internet address, a place, a searched word or which house.
// The phone says about once a minute that it is still open (public/count.js). Hits and data are counted here in memory and written once a minute.
import crypto from 'node:crypto';
import { workbook } from './xlsx.js';
import { createMachine } from './machine.js';
const AWAY = 30 * 60e3, KEEP = 366, COOKIE = 'lm_d', ACTS = ['house', 'search', 'way', 'share'], sha = t => crypto.createHash('sha256').update(t).digest();
const local = (d = Date.now()) => new Date(d + 5 * 36e5), dayOf = d => local(d).toISOString().slice(0, 10), step = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
const bucket = s => s < 30 ? 0 : s < 120 ? 1 : s < 300 ? 2 : s < 900 ? 3 : s < 1800 ? 4 : 5;
// The part of the terms of use that tells about it. Nothing is counted before a visitor has accepted it.
export const VISITS = 'Your visits\nWe count visits, the kind of phone, the time inside, the data used and which island you look at. When your location is on, we also count which island your phone is on. Your name, phone number and exact place are not saved with it.';
export const ISLES = 'Your island\nWe also count which island you look at. When your location is on, we count which island your phone is on. The exact place is not saved.';
// What the app itself said before. It is taken out of the terms of somebody who saved it.
export const OLD = ['Your visits\nWe count visits, the kind of phone, the time inside and the data used. Your name, phone number and place are not saved with it.'];
// A map counts as looked at after 10 seconds in a visit. An island with fewer than FEW devices has no number.
const LOOK = 10, FEW = 5;
export const counting = async setting => (await setting('count_visits')) !== false;

/* ---------- what kind of device ---------- */
const word = (v, n = 40) => typeof v === 'string' ? v.replace(/[^\w .,()+/-]/g, '').trim().slice(0, n) : '';
// Samsung gives a code. The first two numbers of the A series are the name, the S series has its own.
function model(m) {
  m = word(m); const s = /^SM-([A-Z])(\d)(\d)(\d)/.exec(m); if (!s) return /^[A-Z]$|^K$/.test(m) ? '' : m; const [, k, a, b, c] = s, S = { 0: 'S20', 9: 'S21', 1: 'S23', 2: 'S24', 3: 'S25', 4: 'S26' };
  if ('AMF'.includes(k)) return `Samsung Galaxy ${k}${a}${b}`; if (k === 'S' && a === '9' && '1234'.includes(b)) return `Samsung Galaxy ${S[b]}${{ 6: '+', 8: ' Ultra' }[c] ?? ''}`; if (k === 'S' && a === '9' && b === '0') return `Samsung Galaxy S22${{ 6: '+', 8: ' Ultra' }[c] ?? ''}`; return `Samsung ${m}`;
}
export function deviceOf(ua, d = {}) {
  ua = String(ua ?? '').slice(0, 500); const m = r => r.exec(ua)?.[1], major = v => String(v ?? '').split(/[._]/)[0], touch = Number(d.touch) > 1, pv = word(d.pv, 20);
  const browser = m(/SamsungBrowser\/(\d+)/) ? 'Samsung Internet' : /EdgiOS|EdgA?\//.test(ua) ? 'Edge' : /OPR\/|OPT\//.test(ua) ? 'Opera' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) || /iPhone|iPad|Macintosh/.test(ua) ? 'Safari' : 'Other browser';
  // Newer iPhones always say the same old iOS version, the version of Safari says more.
  const ios = () => String(Math.max(Number(major(m(/OS (\d+)_/))) || 0, Number(major(m(/Version\/(\d+)/))) || 0) || ''); let kind, system, name = '';
  if (/iPhone|iPod/.test(ua)) { kind = 'iPhone'; system = `iOS ${ios()}`; } else if (/iPad/.test(ua) || /Macintosh/.test(ua) && touch) { kind = 'iPad'; system = `iPadOS ${ios()}`; }
  else if (/Android/.test(ua)) { kind = /Mobile/.test(ua) ? 'Android phone' : 'Android tablet'; system = `Android ${major(pv) || major(m(/Android (\d+)/)) || ''}`; name = model(d.model || m(/Android [\d.]+; ([^;)]+?)(?: Build|\))/)); }
  else if (/Windows/.test(ua)) { kind = 'Windows computer'; system = pv ? Number(major(pv)) >= 13 ? 'Windows 11' : 'Windows 10' : 'Windows'; } else if (/Macintosh/.test(ua)) { kind = 'Mac'; system = 'macOS'; } else if (/CrOS/.test(ua)) { kind = 'Chromebook'; system = 'ChromeOS'; } else if (/Linux/.test(ua)) { kind = 'Linux computer'; system = 'Linux'; } else { kind = 'Other device'; system = ''; }
  const scr = Array.isArray(d.screen) && d.screen.length === 2 && d.screen.every(v => Number.isInteger(v) && v > 0 && v < 20000) ? d.screen.join(' x ') : null; return { kind, name: name || null, system: system.trim(), browser, screen: scr, home: d.home === true };
}

export function statsRoutes({ on, need, q, tx, log, save, setting, calm, ipOf, isHttps, version, dataDir, cuts }) {
  const cookieOf = req => new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]{32})(?:;|$)`).exec(req.headers.cookie ?? '')?.[1];
  const machine = createMachine(dataDir); let live = true; const look = async () => { live = await counting(setting); };

  /* ---------- hits and data ---------- */
  let H = new Map(), P = new Map(), minute = 0, last = { bits: 0, at: 0 }; const seen = new WeakMap(); // seen: how far each connection was counted
  const kindOf = p => /^\/api\/(map|address|islands|terms)\b/.test(p) ? 's_map' : /^\/api\/(photos?|og)\b|^\/og|photo/.test(p) ? 's_photo' : !p.startsWith('/api/') ? 's_app' : 's_other';
  const hit = (req, res, path) => {
    const s = req.socket, k = kindOf(path), key = cookieOf(req);
    res.once('close', () => { const w = seen.get(s) ?? { r: 0, w: 0 }, got = Math.max(0, s.bytesRead - w.r), sent = Math.max(0, s.bytesWritten - w.w); seen.set(s, { r: s.bytesRead, w: s.bytesWritten }); if (!live) return; minute += sent; const quiet = path === '/api/beat', t = local(), h = `${t.toISOString().slice(0, 10)} ${t.getUTCHours()}`, a = H.get(h) ?? { hits: 0, failed: 0, sent: 0, got: 0, s_map: 0, s_photo: 0, s_app: 0, s_other: 0, top: 0 };
      if (!quiet) { a.hits++; if (res.statusCode >= 400 && res.statusCode !== 401) a.failed++; } a.sent += sent; a.got += got; a[k] += sent; H.set(h, a);
      if (key && (P.has(key) || P.size < 5000)) { const d = P.get(key) ?? { hits: 0, sent: 0, got: 0 }; if (!quiet) d.hits++; d.sent += sent; d.got += got; P.set(key, d); } });
  };
  // The pieces of the map (server.js): how many went out, how much data, how many a phone still had, how often fast copying was slowed down or stopped.
  let C9 = new Map(); const bits = ({ n = 0, b = 0, saved = 0, slow = 0, stop = 0 }) => { if (!live) return; const d = dayOf(), o = C9.get(d) ?? C9.set(d, [0, 0, 0, 0, 0]).get(d); [n, b, saved, slow, stop].forEach((v, i) => { o[i] += v; }); };
  let busy = null, cleaned = '';
  const flush = full => busy ??= (async () => { // full: a whole minute has passed
    const now = local(), h9 = `${now.toISOString().slice(0, 10)} ${now.getUTCHours()}`, A = H, B = P, C = C9; C9 = new Map(); if (full === true && minute && live) { const a = A.get(h9) ?? { hits: 0, failed: 0, sent: 0, got: 0, s_map: 0, s_photo: 0, s_app: 0, s_other: 0, top: 0 }; a.top = Math.max(a.top, minute); A.set(h9, a); } if (full === true) { last = { bits: minute * 8 / 60, at: Date.now() }; minute = 0; } H = new Map(); P = new Map();
    try {
      await look(); await machine.look(); await tx(async t => {
        await machine.save(t);
        for (const [k, a] of A) { const [day, hour] = k.split(' '); await t('INSERT INTO hit_hours AS x VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(day,hour) DO UPDATE SET hits=x.hits+$3,failed=x.failed+$4,sent=x.sent+$5,got=x.got+$6,s_map=x.s_map+$7,s_photo=x.s_photo+$8,s_app=x.s_app+$9,s_other=x.s_other+$10,top=greatest(x.top,$11)', [day, hour, a.hits, a.failed, a.sent, a.got, a.s_map, a.s_photo, a.s_app, a.s_other, a.top]); }
        for (const [day, o] of C) await t('INSERT INTO piece_days AS x VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(day) DO UPDATE SET sent=x.sent+$2,bytes=x.bytes+$3,saved=x.saved+$4,slow=x.slow+$5,stopped=x.stopped+$6', [day, ...o]);
        if (B.size) { const L = [...B]; await t('INSERT INTO device_days AS x(device_id,day,hits,sent,got) SELECT d.id,$1,y.h,y.s,y.g FROM unnest($2::bytea[],$3::int[],$4::bigint[],$5::bigint[]) AS y(k,h,s,g) JOIN devices d ON d.key_hash=y.k ORDER BY d.id ON CONFLICT(device_id,day) DO UPDATE SET hits=x.hits+excluded.hits,sent=x.sent+excluded.sent,got=x.got+excluded.got', [now.toISOString().slice(0, 10), L.map(([k]) => sha(k)), L.map(([, d]) => d.hits), L.map(([, d]) => d.sent), L.map(([, d]) => d.got)]); }
      });
      // A device that did not come for a year is forgotten. The totals of the days stay.
      if (cleaned !== dayOf()) { cleaned = dayOf(); await q('DELETE FROM devices WHERE last_at<now()-make_interval(days=>$1)', [KEEP]); }
    } catch (e) { console.error('  Statistics: ' + e.message); }
  })().finally(() => { busy = null; });
  setInterval(() => flush(true), 60e3).unref();

  /* ---------- the phone is still open ---------- */
  // how: 1 adds, -1 takes away. Used when a visitor signs in during a visit: the visit goes over to the other side.
  const add = (t, day, signed, o) => { const K = Object.keys(o).filter(k => o[k]); return K.length ? t(`INSERT INTO visit_days AS x(day,signed,${K}) VALUES($1,$2,${K.map((_, i) => '$' + (i + 3))}) ON CONFLICT(day,signed) DO UPDATE SET ${K.map((k, i) => `${k}=x.${k}+$${i + 3}`)}`, [day, signed, ...K.map(k => o[k])]) : null; };
  let born = { day: '', by: new Map() };
  on('POST', 'beat', null, async ({ req, res, user, free, body }) => {
    if (!user) { calm(req, 300); need(free || (await setting('public')) === true, 'Not used.', 409); } if (!live || !await counting(setting)) { live = false; return { off: true }; } live = true; if (Number.isInteger(body.p) && body.p > 0) bits({ saved: Math.min(body.p, 500) });
    const secs = Math.round(Math.min(120, Math.max(0, Number(body.s) || 0))), looks = body.l && typeof body.l === 'object' && !Array.isArray(body.l) ? Object.entries(body.l).slice(0, 12).filter(([k, v]) => /^\d{1,6}$/.test(k) && Number.isFinite(v) && v > 0).map(([k, v]) => [Number(k), Math.min(Math.round(v), 120)]) : [], stands = Number.isInteger(body.i) && body.i >= 0 && body.i < 1e6 ? body.i : null, acts = ACTS.filter(a => Array.isArray(body.a) && body.a.includes(a)), gone = body.gone === true, first = body.d && typeof body.d === 'object' ? deviceOf(req.headers['user-agent'], body.d) : null; let key = cookieOf(req);
    if (!key) { if (!first) return { again: true }; const d = dayOf(), ip = ipOf(req); if (born.day !== d) born = { day: d, by: new Map() }; const n = (born.by.get(ip) ?? 0) + 1; if (n > 200 || born.by.size > 20000) return {}; born.by.set(ip, n); key = crypto.randomBytes(24).toString('base64url'); }
    const k = sha(key), now = Date.now();
    const known = await tx(async t => {
      let [d] = await t('SELECT * FROM devices WHERE key_hash=$1 FOR UPDATE', [k]); if (!d && !first) return false;
      if (!d) { await t('INSERT INTO devices(key_hash,kind,last_at) VALUES($1,$2,to_timestamp(0)) ON CONFLICT DO NOTHING', [k, first.kind]); [d] = await t('SELECT * FROM devices WHERE key_hash=$1 FOR UPDATE', [k]); }
      const signed = !!user, fresh = !d.v_day || now - new Date(d.last_at).getTime() > AWAY, day = fresh ? dayOf() : d.v_day; let had = fresh ? 0 : d.v_secs, mask = fresh ? 0 : d.v_acts; if (fresh) await add(t, day, signed, { visits: 1, b0: 1 });
      else if (signed && !d.v_signed) { const o = { visits: 1, secs: had, ['b' + bucket(had)]: 1 }; ACTS.forEach((a, i) => { if (mask >> i & 1) o[a] = 1; }); await add(t, day, true, o); await add(t, day, false, Object.fromEntries(Object.entries(o).map(([a, v]) => [a, -v]))); }
      const side = fresh ? signed : signed || d.v_signed, all = had + secs, o = { secs }; if (bucket(had) !== bucket(all)) { o['b' + bucket(had)] = -1; o['b' + bucket(all)] = 1; } ACTS.forEach((a, i) => { if (acts.includes(a) && !(mask >> i & 1)) { mask |= 1 << i; o[a] = 1; } }); await add(t, day, side, o);
      if (fresh || secs) await t('INSERT INTO device_days AS x(device_id,day,visits,secs) VALUES($1,$2,$3,$4) ON CONFLICT(device_id,day) DO UPDATE SET visits=x.visits+$3,secs=x.secs+$4', [d.id, day, fresh ? 1 : 0, secs]);
      // Which map: it counts from LOOK seconds in this visit on, and then with all of its time. Never more than the visit itself.
      const seen = fresh ? {} : { ...d.v_isles }, real = looks.length || stands ? new Set((await t('SELECT id::int FROM locations')).map(l => l.id)) : null; let room = secs + 5;
      for (const [i, s0] of looks.sort((a, b) => a[0] - b[0])) { const s = Math.min(s0, room); if (!real.has(i) || s <= 0) continue; room -= s; const was = seen[i] ?? 0, now9 = was + s; seen[i] = now9; if (now9 >= LOOK) await t('INSERT INTO isle_days AS x(day,location_id,visits,secs) VALUES($1,$2,$3,$4) ON CONFLICT(day,location_id) DO UPDATE SET visits=x.visits+$3,secs=x.secs+$4', [day, i, was < LOOK ? 1 : 0, was < LOOK ? now9 : s]); }
      await t('UPDATE devices SET v_isles=$2,isle=CASE WHEN $3::int IS NULL THEN isle ELSE $3 END,isle_day=CASE WHEN $3::int IS NULL THEN isle_day ELSE $4::date END WHERE id=$1', [d.id, JSON.stringify(seen), stands === null ? null : real?.has(stands) ? stands : 0, dayOf()]);
      await t('UPDATE devices SET last_at=now(),here_until=CASE WHEN $2 THEN now() ELSE now()+interval \'100 seconds\' END,v_day=$3,v_secs=$4,v_acts=$5,v_signed=$6,user_id=$7 WHERE id=$1', [d.id, gone, day, all, mask, side, user?.id ?? null]);
      if (first) await t('UPDATE devices SET kind=$2,name=coalesce($3,name),system=$4,browser=$5,screen=coalesce($6,screen),home=$7,version=$8 WHERE id=$1', [d.id, first.kind, first.name, first.system, first.browser, first.screen, first.home, version]); return true;
    });
    if (!known) return { again: true }; if (first) res.setHeader('Set-Cookie', `${COOKIE}=${key}; HttpOnly; SameSite=Lax; Path=/; Max-Age=34560000${isHttps(req) ? '; Secure' : ''}`); return {};
  });

  /* ---------- reading ---------- */
  const span = v => { const n = [1, 7, 30, 365].includes(Number(v)) ? Number(v) : 30, to = dayOf(); return { n, to, from: step(to, 1 - n) }; };
  const DEV = `d.id::int,d.kind,d.name,d.system,d.browser,d.home,u.username who,d.first_at first,d.last_at last,coalesce(d.here_until>now(),false) here`;
  const devices = (from, to, more = '', args = []) => q(`SELECT ${DEV},coalesce(sum(x.visits),0)::int visits,coalesce(sum(x.secs),0)::int secs,coalesce(sum(x.hits),0)::int hits,coalesce(sum(x.sent),0)::float8 sent,coalesce(sum(x.got),0)::float8 got FROM devices d LEFT JOIN users u ON u.id=d.user_id JOIN device_days x ON x.device_id=d.id AND x.day BETWEEN $1 AND $2 ${more} GROUP BY d.id,u.username ORDER BY d.last_at DESC`, [from, to, ...args]);
  const daysOf = (from, to) => q('SELECT day::text,signed,visits,secs::int,b0,b1,b2,b3,b4,b5,house,search,way,share FROM visit_days WHERE day BETWEEN $1 AND $2 ORDER BY day', [from, to]);
  const hoursOf = (from, to) => q('SELECT day::text,hour,hits,failed,sent::float8,got::float8,s_map::float8 map,s_photo::float8 photo,s_app::float8 app,s_other::float8 other,top::float8 FROM hit_hours WHERE day BETWEEN $1 AND $2 ORDER BY day,hour', [from, to]);
  // The islands: on which one the devices of this time were last (only the number, none below FEW), and which map was looked at.
  const islesOf = async (from, to) => {
    const names = await q('SELECT id::int,name FROM locations ORDER BY position,id'), known = new Set(names.map(l => l.id)), W = new Map((await q('SELECT CASE WHEN d.isle_day>=$1 THEN d.isle END i,count(*)::int n FROM devices d WHERE EXISTS(SELECT 1 FROM device_days x WHERE x.device_id=d.id AND x.day BETWEEN $1 AND $2) GROUP BY 1', [from, to])).map(r => [r.i, r.n])), L = new Map((await q('SELECT location_id::int id,sum(visits)::int visits,sum(secs)::int secs FROM isle_days WHERE day BETWEEN $1 AND $2 GROUP BY 1', [from, to])).map(r => [r.id, r]));
    const few = n => n > 0 && n < FEW ? { few: FEW } : { n }, else9 = [...W].filter(([i]) => i !== null && !known.has(i)).reduce((s, [, n]) => s + n, 0), [f] = await q('SELECT min(day)::text d FROM isle_days');
    return { since: f.d, at: names.filter(l => W.get(l.id)).map(l => ({ name: l.name, ...few(W.get(l.id)) })), else: few(else9), unknown: W.get(null) ?? 0, look: names.filter(l => L.has(l.id)).map(l => ({ name: l.name, visits: L.get(l.id).visits, secs: L.get(l.id).secs })) };
  };
  const piecesOf = (from, to) => q('SELECT day::text,sent,bytes::float8,saved,slow,stopped FROM piece_days WHERE day BETWEEN $1 AND $2 ORDER BY day', [from, to]);
  on('GET', 'stats', 'stats', async ({ url }) => {
    await flush(); const { n, from, to } = span(url.searchParams.get('p')), V = await daysOf(from, to), h = await hoursOf(from, to), D = await devices(from, to), [f] = await q('SELECT least((SELECT min(day) FROM visit_days),(SELECT min(day) FROM hit_hours))::text d,(SELECT coalesce(max(id),0)::int FROM devices) ever');
    // Every hour of the week, and the totals of each day. The single hours stay here.
    const week = Array.from({ length: 7 }, () => Array(24).fill(0)), day = new Map(), kinds = { map: 0, photo: 0, app: 0, other: 0 }; let top = null, eve = 0; const evenings = new Set();
    for (const x of h) { week[(new Date(x.day).getUTCDay() + 6) % 7][x.hour] += x.hits; const o = day.get(x.day) ?? { day: x.day, hits: 0, failed: 0, sent: 0, got: 0 }; for (const k of ['hits', 'failed', 'sent', 'got']) o[k] += x[k]; day.set(x.day, o); for (const k in kinds) kinds[k] += x[k]; if (x.top && (!top || x.top > top.b)) top = { b: x.top, day: x.day }; if (x.hour >= 18 && x.hour < 23) { eve += x.sent; evenings.add(x.day); } }
    const each = await q('SELECT day::text,count(*)::int n FROM device_days WHERE day BETWEEN $1 AND $2 AND visits>0 GROUP BY day ORDER BY day', [from, to]);
    return { days: n, from, to, since: f.d, each, on: await counting(setting), visits: V, server: await machine.report(q, from, to), pieces: { cut: await cuts(), days: await piecesOf(from, to) }, data: [...day.values()], hours: n === 1 ? h.map(({ hour, hits, sent }) => ({ hour, hits, sent })) : undefined, week, kinds, isles: await islesOf(from, to), devices: D.slice(0, 2000), types: Object.entries(D.reduce((o, d) => { o[d.kind] = (o[d.kind] ?? 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]), count: { all: D.length, ever: f.ever, vis: D.filter(d => !d.who).length, users: new Set(D.filter(d => d.who).map(d => d.who)).size, fresh: D.filter(d => dayOf(new Date(d.first).getTime()) >= from).length, here: D.filter(d => d.here).length, hereSigned: D.filter(d => d.here && d.who).length },
      speed: { now: Date.now() - last.at < 130e3 ? last.bits : 0, evening: evenings.size ? eve * 8 / (evenings.size * 5 * 3600) : 0, top: top && { bits: top.b * 8 / 60, day: top.day } } };
  });
  on('GET', 'stats/device/(\\d{1,15})', 'stats', async ({ url, m }) => {
    await flush(); const { n, from, to } = span(url.searchParams.get('p')), [d] = await q(`SELECT ${DEV},d.screen,d.version FROM devices d LEFT JOIN users u ON u.id=d.user_id WHERE d.id=$1`, [m[1]]); need(d, 'This device is not in the list any more.', 404);
    return { ...d, days: n, from, to, list: await q('SELECT day::text,visits,secs,hits,sent::float8,got::float8 FROM device_days WHERE device_id=$1 AND day BETWEEN $2 AND $3 ORDER BY day', [d.id, from, to]) };
  });
  on('GET', 'stats\\.xlsx', 'stats', async ({ url, res }) => {
    await flush(); const { from, to } = span(url.searchParams.get('p')), day = v => local(new Date(v).getTime()).toISOString().slice(0, 16).replace('T', ' '), mb = v => Math.round(v / 1e4) / 100, min = v => Math.round(v / 6) / 10; let b;
    if (url.searchParams.get('of') === 'devices') b = workbook('Devices', ['Device', 'System', 'Browser', 'Home Screen', 'Who', 'First time', 'Last time', 'Visits', 'Minutes inside', 'Hits', 'Data sent (MB)', 'Data received (MB)'], (await devices(from, to)).map(d => [d.name || d.kind, d.system, d.browser, d.home ? 'Yes' : '', d.who ?? 'Visitor', day(d.first), day(d.last), d.visits, min(d.secs), d.hits, mb(d.sent), mb(d.got)]), [26, 16, 18, 13, 18, 17, 17, 9, 15, 9, 16, 18]);
    else if (url.searchParams.get('of') === 'islands') b = workbook('Islands', ['Day', 'Island', 'Visits', 'Minutes'], (await q('SELECT i.day::text,l.name,i.visits,i.secs::int FROM isle_days i JOIN locations l ON l.id=i.location_id WHERE i.day BETWEEN $1 AND $2 ORDER BY i.day,l.position,l.id', [from, to])).map(r => [r.day, r.name, r.visits, min(r.secs)]), [12, 20, 10, 12]);
    else { const M = new Map(), at = d => { if (!M.has(d)) M.set(d, { v: {}, s: {}, h: {} }); return M.get(d); }; for (const x of await daysOf(from, to)) at(x.day)[x.signed ? 's' : 'v'] = x; for (const x of await piecesOf(from, to)) at(x.day).p = x; for (const x of await hoursOf(from, to)) { const o = at(x.day).h; for (const k of ['hits', 'failed', 'sent', 'got']) o[k] = (o[k] ?? 0) + x[k]; }
      b = workbook('Days', ['Day', 'Visits of visitors', 'Visits signed in', 'Minutes of visitors', 'Minutes signed in', 'Hits', 'Failed hits', 'Data sent (MB)', 'Data received (MB)', 'Map pieces sent', 'Map pieces from the saved copy', 'Data of map pieces (MB)', 'Fast copying slowed down', 'Whole map refused'], [...M].sort().map(([d, x]) => [d, x.v.visits ?? 0, x.s.visits ?? 0, min(x.v.secs ?? 0), min(x.s.secs ?? 0), x.h.hits ?? 0, x.h.failed ?? 0, mb(x.h.sent ?? 0), mb(x.h.got ?? 0), x.p?.sent ?? 0, x.p?.saved ?? 0, mb(x.p?.bytes ?? 0), x.p?.slow ?? 0, x.p?.stopped ?? 0]), [12, 18, 17, 20, 18, 10, 12, 16, 18, 17, 30, 24, 25, 19]); }
    res.writeHead(200, { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="laamumaps-statistics-${from}-${to}${{ devices: '-devices', islands: '-islands' }[url.searchParams.get('of')] ?? ''}.xlsx"`, 'Cache-Control': 'no-store' }); res.end(b); return res;
  });
  on('PUT', 'counting', 'settings', ({ user, body }) => tx(async t => { await save(t, 'count_visits', body.on === true); await log(t, user, body.on === true ? 'Counting visits switched on' : 'Counting visits switched off', null); return {}; }).then(async r => { await look(); return r; }));
  look().catch(() => {}); return { hit, flush, bits };
}
