// The first visit: a short message with "Accept", and the terms. And the rides of visitors, which help to correct the roads.
// A ride comes in pieces. Kept are only the places and the day: no name, no phone, no internet address, no time, and nothing that says which pieces belong together.
// Rides of visitors never change the map alone (betterRoad in measure.js, shapeOf in learn.js). A new road is only suggested.
import { okPlace, distance, fromLl, toLl, metresPerUnit } from './public/geo.js';
import { even, thin } from './public/measure.js';
import { placeNow } from './islands.js';
import { VISITS, ISLES, OLD, counting } from './stats.js';
import { ACCOUNTS, saysAccounts } from './free.js';
import { ROBOT } from './robot.js';
const r6 = v => Math.round(v * 1e6) / 1e6, MOST = 6000;
// The texts as the app has them. A person can change them in Settings, Public map, First visit.
export const TEXT = { title: 'LaamuMaps', about: 'When you ride with the map open and location on, your ride is used to correct the roads on the map.\n\nYour name and phone are not saved with it.',
  terms: 'The map\nIt helps you find places. It can have mistakes, so follow the road and the signs.\n\nYour place\nYour phone asks you before the map can see it.\n\nYour rides\nUsed only to correct the map. The start and the end of a ride are left out. Your name, phone and the time are not saved with it.\n\nWhat you send us\nA correction or a name you send is checked, and can then be shown on the map.' };
const OFF = 'By using this map you agree to the terms of use.';
// The terms with the part about counting visits, also when somebody wrote own terms, and without it when nothing is counted.
const withVisits = (t, on, free) => { const L = t.split(/\n\s*\n/).filter(p => ![VISITS, ISLES, ACCOUNTS, ...OLD].includes(p.trim())), at = r => L.findIndex(p => r.test(p.trim())), v = at(/^your visits\b/i); if (on && v < 0) { const i = at(/^your rides\b/i); L.splice(i < 0 ? L.length : i + 1, 0, VISITS); }
  // Somebody wrote an own part about visits: the islands (2.19.0) are said too.
  else if (on && !/\bislands?\b/i.test(L[v])) L.splice(v + 1, 0, ISLES); if (free && at(/^free accounts\b/i) < 0) L.push(ACCOUNTS); return L.join('\n\n'); };
// Counting came later (2.15.0), and then the islands (2.19.0), so while it is on everyone reads and accepts the terms once more each time. Before that nothing of it is counted.
export const firstVisit = async setting => { const f = await setting('first_visit') ?? {}, rides = f.rides !== false; return { v: (f.v ?? 1) + (await counting(setting) ? 2 : 0) + (await saysAccounts(setting) ? .5 : 0), title: f.title || TEXT.title, about: f.about || (rides ? TEXT.about : OFF), rides }; };

export function rideRoutes({ robot, on, need, str, q, tx, log, save, setting, calm, ipOf, changed }) {
  on('GET', 'terms', null, async ({ req }) => { calm(req, 300); const f = await setting('first_visit') ?? {}; return { terms: withVisits(f.terms || TEXT.terms, await counting(setting), await saysAccounts(setting)) + (robot.on() ? '\n\n' + ROBOT : ''), rides: f.rides !== false }; });
  on('GET', 'firstvisit', 'settings', async () => { const f = await setting('first_visit') ?? {}; return { ...await firstVisit(setting), terms: withVisits(f.terms || TEXT.terms, await counting(setting), await saysAccounts(setting)), first: { ...TEXT, terms: withVisits(TEXT.terms, await counting(setting), await saysAccounts(setting)), off: OFF } }; });
  on('PUT', 'firstvisit', 'settings', ({ user, body }) => tx(async t => {
    const was = await setting('first_visit') ?? {}, now = { v: (was.v ?? 1) + (body.again === true ? 1 : 0), rides: body.rides !== false, title: str(body.title, 60), about: str(body.about, 600), terms: str(body.terms, 6000) }; if (now.title === TEXT.title) now.title = ''; if ([TEXT.about, OFF].includes(now.about)) now.about = ''; now.terms = withVisits(now.terms, false); if (now.terms === TEXT.terms) now.terms = '';
    need(!/council|meter[\s-]*read/i.test(`${now.title} ${now.about} ${now.terms}`), 'Everyone reads this. Choose other words.');
    // Nobody agrees to something that is not said.
    need(!now.rides || !now.about || /\brides?\b|\bdriv|\blocation\b/i.test(now.about), 'Rides are used, so the message must say so. Write about the rides, or turn "Use rides of visitors" off.');
    await save(t, 'first_visit', now); await log(t, user, 'First visit changed', now.rides ? 'Rides of visitors are used' : 'Rides of visitors are not used'); return {};
  }).then(r => { changed(); return r; }));

  // How much one address sends is only counted in memory, for one day.
  let day = '', sent = new Map(); const today = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10);
  on('POST', 'rides', null, async ({ req, user, free, body }) => {
    calm(req, 60); need(!user && (free || (await setting('public')) === true) && (await firstVisit(setting)).rides, 'Not used.', 409); const P = await placeNow(q); need(okPlace(P), 'Not used.', 409);
    const T = body.p; need(Array.isArray(T) && T.length > 9 && T.length <= 400 && T.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)), 'Bad request.'); let m = 0; for (let i = 1; i < T.length; i++) { const d = distance(...T[i - 1], ...T[i]); need(d < 120, 'Bad request.'); m += d; } const o = toLl(P, 5000, 5000); need(m >= 150 && m <= 1500 && T.every(p => Math.abs(p[0] - o.lat) < .3 && Math.abs(p[1] - o.lng) < .3), 'Bad request.');
    const d = today(); if (d !== day) { day = d; sent = new Map(); } const k = ipOf(req), n = (sent.get(k) ?? 0) + 1; need(n <= 200 && sent.size < 20000, 'Too many requests. Wait a minute and try again.', 429); sent.set(k, n);
    await q('INSERT INTO public_rides(day,track,metres) VALUES($1,$2,$3)', [d, JSON.stringify(T.map(p => p.map(v => Math.round(v * 1e5) / 1e5))), Math.round(m)]); if (Math.random() < .05) await q('DELETE FROM public_rides WHERE id NOT IN (SELECT id FROM public_rides ORDER BY day DESC LIMIT $1)', [MOST]); return {};
  });
  // A road that visitors ride and that no map shows: draw it, or never ask about it again.
  on('POST', 'drives/suggested', 'collect', ({ user, body }) => tx(async t => {
    const p = body.p; need(Array.isArray(p) && p.length > 1 && p.length <= 400 && p.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 85 && Math.abs(p[1]) <= 180), 'Bad request.');
    if (body.yes === true) { const [r] = await t('INSERT INTO driven_roads(points,width,seen,added_by) VALUES($1,6,true,$2) RETURNING id', [JSON.stringify(p.map(p => p.map(r6))), user.id]); await log(t, user, 'Road drawn from rides of visitors', `Road ${r.id}`); }
    else { const L = [...await setting('rides_no') ?? [], p[p.length >> 1].map(r6)].slice(-300); await save(t, 'rides_no', L); await log(t, user, 'Suggested road left out'); } return {};
  }).then(r => { changed(); return r; }));
}

// Where at least 3 pieces on 2 days or more run along each other and there is no plot, no open road and no driven road. L: the open roads in metres.
export async function suggested(q, P, L, setting) {
  const u = metresPerUnit(P), V = (await q('SELECT day::text,track FROM public_rides ORDER BY day DESC LIMIT 1500')).map(r => ({ day: r.day, p: even(r.track.map(p => fromLl(P, ...p).map(v => v * u)), 10) })); if (V.length < 3) return [];
  const C = 10, taken = new Set(), key = (x, y) => Math.floor(x / C) * 1e6 + Math.floor(y / C), mark = (S, p, r, ring) => { for (let i = ring ? 0 : 1; i < p.length; i++) { const a = p[(i || p.length) - 1], b = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / C)), k = Math.ceil(r / C); for (let j = 0; j <= n; j++) { const x = a[0] + (b[0] - a[0]) * j / n, y = a[1] + (b[1] - a[1]) * j / n; for (let c = -k; c <= k; c++) for (let d = -k; d <= k; d++) if (Math.hypot(c, d) * C <= r) S.add(key(x + c * C, y + d * C)); } } };
  for (const p of L) mark(taken, p, 30); for (const r of await q('SELECT points p FROM driven_roads')) mark(taken, r.p.map(p => fromLl(P, ...p).map(v => v * u)), 20); for (const s of await q('SELECT s.points p FROM plot_shapes s WHERE s.map_version_id=(SELECT id FROM map_versions WHERE is_current)')) mark(taken, s.p.map(p => p.map(v => v * u)), 40, true);
  const no = (await setting('rides_no') ?? []).map(p => fromLl(P, ...p).map(v => v * u)), R = []; V.forEach((v, i) => { v.set = new Set(); mark(v.set, v.p, 15); let run = []; const end = () => { if (run.length > 6) R.push({ i, p: run }); run = []; }; for (const p of v.p) taken.has(key(...p)) ? end() : run.push(p); end(); });
  const O = [], used = new Set(); for (const r of R.sort((a, b) => b.p.length - a.p.length)) { if (O.length > 9) break; const free = r.p.filter(p => !used.has(key(...p))); if (free.length < r.p.length * .7) continue; const with9 = V.filter((v, j) => j === r.i || r.p.filter(p => v.set.has(key(...p))).length > r.p.length * .7), days = new Set(with9.map(v => v.day)).size; if (with9.length < 3 || days < 2) continue; mark(used, r.p, 25); const c = r.p[r.p.length >> 1]; if (no.some(n => Math.hypot(n[0] - c[0], n[1] - c[1]) < 60)) continue; O.push({ p: thin(r.p, 1.5).map(p => { const o = toLl(P, p[0] / u, p[1] / u); return [r6(o.lat), r6(o.lng)]; }), rides: with9.length, m: r.p.length * 10 }); }
  return O;
}
