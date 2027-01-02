// What Google and other search engines get (2.31.0): a page about Laamu Atoll and one for each island that is open to everyone, as plain text.
// Everything else keeps "noindex": homes, the answers of the server, files of modules, and every other address of this server.
// These pages show what a visitor sees on the map, and less: only public places and public businesses. Never a home, and never a place without a category.
import { esc } from './share.js';
import { SHOWN } from './islands.js';
import { PLACED } from './houses.js';
import { SEEN } from './businesses.js';
import { KIND } from './public/kinds.js';
import { OPEN } from './public/openmap.js';
export const ATOLL = '/laamu-atoll';
export const HOME = { title: 'Laamu Atoll Map: islands, places and directions', text: 'Map of Laamu Atoll in the Maldives. See Fonadhoo, Gan and the other islands, find a place by its English or Dhivehi name, and get directions.' };
// Categories by their icon, because the owner can give them other names. Anything that is not here is never listed.
const ICONS = ['gov', 'mosque', 'school', 'health', 'ball', 'star'], NEVER = /council|meter[\s-]*read/i;
const plain = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/[^a-z]/g, ''), slugOf = s => String(s ?? '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Islands where people live, in the ways their names are written.
const LIVE = new Set(['fonadhoo', 'gan', 'maavah', 'isdhoo', 'kalaidhoo', 'kalhaidhoo', 'dhabidhoo', 'dhanbidhoo', 'dhambidhoo', 'maabaidhoo', 'mundoo', 'mundhoo', 'maamendhoo', 'hithadhoo', 'kunahandhoo']);
const ROAD = 'One road joins Gan, Maandhoo, Kahdhoo and Fonadhoo.', LONG = 'A long road joins Isdhoo and Kalaidhoo.';
const ABOUT = { fonadhoo: 'Fonadhoo is the capital of Laamu Atoll in the Maldives. ' + ROAD, gan: 'Gan is an island of Laamu Atoll in the Maldives. ' + ROAD, kahdhoo: 'Kahdhoo is the island with the airport of Laamu Atoll in the Maldives. ' + ROAD, maandhoo: 'Maandhoo is an island of Laamu Atoll in the Maldives. ' + ROAD, isdhoo: 'Isdhoo is an island of Laamu Atoll in the Maldives. ' + LONG, kalaidhoo: 'Kalaidhoo is an island of Laamu Atoll in the Maldives. ' + LONG };
const mid = C => C?.length ? [C.reduce((s, p) => s + p[0], 0) / C.length, C.reduce((s, p) => s + p[1], 0) / C.length] : null;
const CSS = `@font-face{font-family:Figtree;src:url(/figtree.woff2) format("woff2");font-weight:300 900;font-display:swap}@font-face{font-family:Faruma;src:url(/faruma.woff2) format("woff2");font-display:swap}
*{box-sizing:border-box}body{margin:0;background:#dfe7ec;color:#17212a;font:17px/1.5 Figtree,Faruma,system-ui,sans-serif}main{max-width:720px;margin:0 auto;background:#fff;min-height:100vh;padding:20px 20px 40px}@media(min-width:760px){main{margin:28px auto;border-radius:26px;min-height:0;padding:30px 34px 40px;box-shadow:0 10px 40px #1b2a3522}}
nav{font-size:14px;color:#44535e}a{color:#324756}img{display:block;width:100%;height:auto;border-radius:18px;margin:12px 0}h1{font-size:30px;line-height:1.2;margin:14px 0 2px}.dv{font-family:Faruma;font-size:21px;color:#44535e;margin:0}h2{font-size:19px;margin:26px 0 9px}
.go{display:block;text-align:center;color:#fff;font-weight:700;text-decoration:none;border-radius:16px;padding:14px;margin:18px 0;background:linear-gradient(160deg,#5d7d93,#3a5264)}ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}li{background:#e8eef2;border-radius:12px;overflow-wrap:anywhere;max-width:100%}li>*{display:block;padding:9px 13px;color:#324756;font-weight:600;text-decoration:none}li small{font-weight:400}a:focus-visible{outline:3px solid #0b6fd6;outline-offset:2px}.q{font-size:14px;color:#44535e}`;

export function seoRoutes({ on, need, q, tx, log, save, setting, changed, revision, config, hostOf, isHttps, calm }) {
  const now = async () => { const v = await setting('seo') ?? {}; return { on: v.on !== false, code: v.code ?? '' }; }, net = () => config.net?.mode && !['off', 'quick'].includes(config.net.mode) ? config.net.host : null;
  on('GET', 'seo', 'settings', async () => ({ ...await now(), host: net(), public: (await setting('public')) === true }));
  on('PUT', 'seo', 'settings', ({ user, body }) => tx(async t => {
    const v = await now(); if ('on' in body) v.on = body.on === true;
    if ('code' in body) { const s = String(body.code ?? '').trim().slice(0, 400), c = /content\s*=\s*["']?([\w-]+)/i.exec(s)?.[1] ?? s.replace(/^google-site-verification\s*[=:]\s*/i, ''); need(!c || /^[\w-]{20,100}$/.test(c), 'This does not look like the code from Google. Copy the whole line again.'); v.code = c; }
    await save(t, 'seo', v); await log(t, user, 'on' in body ? v.on ? 'Shown on Google' : 'Hidden from Google' : v.code ? 'Google code saved' : 'Google code removed', null); return v;
  }).then(r => { changed(); return r; }));

  // Only the real address, only while the map is open to everyone and the switch is on. null: this stays hidden.
  const open = async req => { const h = net(); if (!h || hostOf(req) !== h || !isHttps(req) || (await setting('public')) !== true) return null; const s = await now(); return s.on ? { home: 'https://' + h, code: s.code } : null; };
  let kept = null;
  const load = async () => {
    const r = revision(); if (kept?.r === r) return kept;
    const L = await q(`SELECT id,name,name_dv dv,coast,EXISTS(SELECT 1 FROM addresses a WHERE a.location_id=l.id AND ${PLACED}) drawn FROM locations l WHERE shown ORDER BY position,id`);
    const P = await q(`SELECT a.id,a.name_en en,a.name_dv dv,a.location_id i,c.name cat,c.icon,c.id cid FROM addresses a JOIN categories c ON c.id=a.category_id WHERE a.place_id IS NULL AND (a.name_en IS NOT NULL OR a.name_dv IS NOT NULL) AND c.icon=ANY($1) AND lower(c.name) NOT LIKE '%house%' AND lower(c.name) NOT LIKE '%home%' AND ${SHOWN} AND ${PLACED} ORDER BY c.position,c.id,lower(coalesce(a.name_en,a.name_dv)),a.id`, [ICONS]);
    const B = await q(`SELECT 'b'||b.id id,b.name_en en,b.name_dv dv,b.type,coalesce(a.location_id,b.location_id) i FROM businesses b LEFT JOIN addresses a ON a.id=b.address_id WHERE b.public AND ${SEEN(null)} ORDER BY lower(coalesce(b.name_en,b.name_dv)),b.id`);
    const fine = x => !NEVER.test(`${x.en} ${x.cat ?? ''}`), isles = [], used = new Set();
    for (const l of L) { if (!l.drawn) continue; let s = slugOf(l.name) || 'island-' + l.id; if (used.has(s)) s += '-' + l.id; used.add(s); isles.push({ id: l.id, name: l.name, dv: l.dv, slug: s, at: mid(l.coast), live: LIVE.has(plain(l.name)), places: P.filter(p => p.i === l.id && fine(p)), shops: B.filter(b => b.i === l.id && fine(b)) }); }
    const names = new Set([...L.map(l => plain(l.name)), ...isles.some(i => plain(i.name) === 'kalaidhoo') ? ['kalhaidhoo'] : []]);
    return kept = { r, isles, others: [...new Set(OPEN.isles.map(i => i[0]))].filter(n => !names.has(plain(n))).sort((a, b) => a.localeCompare(b)) };
  };
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), nameOf = x => esc(x.en || x.dv), list = (L, f) => `<ul>${L.map(x => `<li>${f(x)}</li>`).join('')}</ul>`, link = i => `<a href="${ATOLL}/${i.slug}">${esc(i.name)}</a>`;
  const both = x => `<a href="/h/${x.id}" rel="nofollow"${x.en ? '' : ' lang="dv" dir="rtl"'}>${nameOf(x)}${x.en && x.dv ? ` <bdi lang="dv">${esc(x.dv)}</bdi>` : ''}${x.type && KIND[x.type] ? ` <small>${esc(KIND[x.type][0])}</small>` : ''}</a>`;
  const shell = ({ home, title, text, path, image, body, ld }) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(text)}"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="${home}${path}"><meta name="theme-color" content="#435d70">
<meta property="og:type" content="website"><meta property="og:site_name" content="LaamuMaps"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(text)}"><meta property="og:url" content="${home}${path}"><meta property="og:image" content="${home}${image}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg"><link rel="apple-touch-icon" href="/icon-192.png"><style>${CSS}</style><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': ld }).replace(/</g, '\\u003c')}</script></head>
<body><main>${body}</main></body></html>`;
  const crumbs = (home, L) => ({ '@type': 'BreadcrumbList', itemListElement: L.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: home + p })) });
  const atoll = (o, D) => {
    const live = D.isles.filter(i => i.live), more = D.isles.filter(i => !i.live), title = 'Laamu Atoll: map and islands | LaamuMaps', text = `Laamu Atoll in the south of the Maldives: a map of its islands${live.length ? ', with ' + live.slice(0, 4).map(i => i.name).join(', ') : ''} and more. Find places and get directions.`;
    return shell({ home: o.home, title, text, path: ATOLL, image: '/og.jpg', ld: [{ '@type': 'Place', name: 'Laamu Atoll', alternateName: ['Laamu', 'Haddhunmathi', 'Hadhdhunmathi', 'ލާމު އަތޮޅު'], url: o.home + ATOLL, geo: { '@type': 'GeoCoordinates', latitude: 1.9, longitude: 73.4 }, containedInPlace: { '@type': 'Country', name: 'Maldives' } }, crumbs(o.home, [['LaamuMaps', '/'], ['Laamu Atoll', ATOLL]])],
      body: `<nav aria-label="Where you are"><a href="/">LaamuMaps</a> › Laamu Atoll</nav><img src="/og.jpg" width="1200" height="630" alt="Map of Laamu Atoll in the Maldives, with its islands and reef"><h1>Laamu Atoll</h1><p class="dv" lang="dv">ލާމު އަތޮޅު</p><p>Laamu Atoll, also called Haddhunmathi, is in the south of the Maldives. Its capital is Fonadhoo, and its airport is on Kahdhoo. ${ROAD}</p><p>LaamuMaps is a map of Laamu. Find a place by its English or Dhivehi name, and get directions along the roads.</p><a class="go" href="/">Open the map</a>${live.length ? `<h2>Islands where people live</h2>${list(live, link)}` : ''}${more.length ? `<h2>More islands on the map</h2>${list(more, link)}` : ''}<h2>Other islands of Laamu</h2><p>${D.others.map(esc).join(', ')}.</p><p class="q">Island names © <a href="https://www.openstreetmap.org/copyright" rel="nofollow">OpenStreetMap</a> contributors. Picture contains modified Copernicus Sentinel data 2025-2026.</p>` });
  };
  const island = (o, D, i) => {
    const key = plain(i.name), groups = [...new Map(i.places.map(p => [p.cid, p.cat]))], near = i.at ? D.isles.filter(x => x !== i && x.at).sort((a, b) => far(a.at, i.at) - far(b.at, i.at)).slice(0, 4) : D.isles.filter(x => x !== i).slice(0, 4), path = `${ATOLL}/${i.slug}`;
    const about = ABOUT[key] ?? `${i.name} is an island of Laamu Atoll in the Maldives.`, title = `${i.name} map, Laamu Atoll | LaamuMaps`, text = `Map of ${i.name}${i.dv ? ` (${i.dv})` : ''} in Laamu Atoll, Maldives. Find places${i.shops.length ? ', shops' : ''} and roads, and get directions.`;
    return shell({ home: o.home, title, text, path, image: '/og.jpg', ld: [{ '@type': 'Place', name: i.name, ...(i.dv && { alternateName: i.dv }), url: o.home + path, ...(i.at && { geo: { '@type': 'GeoCoordinates', latitude: +i.at[0].toFixed(4), longitude: +i.at[1].toFixed(4) } }), containedInPlace: { '@type': 'Place', name: 'Laamu Atoll', url: o.home + ATOLL } }, crumbs(o.home, [['LaamuMaps', '/'], ['Laamu Atoll', ATOLL], [i.name, path]])],
      body: `<nav aria-label="Where you are"><a href="/">LaamuMaps</a> › <a href="${ATOLL}">Laamu Atoll</a> › ${esc(i.name)}</nav><h1>${esc(i.name)} map</h1>${i.dv ? `<p class="dv" lang="dv">${esc(i.dv)}</p>` : ''}<p>${esc(about)} Find places by their English or Dhivehi name, and get directions along the roads.</p><a class="go" href="/?island=${i.id}">Open ${esc(i.name)} on the map</a>${groups.map(([c, n]) => `<h2>${esc(n)}</h2>${list(i.places.filter(p => p.cid === c), both)}`).join('')}${i.shops.length ? `<h2>Shops and businesses</h2>${list(i.shops, both)}` : ''}${near.length ? `<h2>Nearby islands</h2>${list(near, link)}` : ''}` });
  };
  const answer = (res, type, body, status = 200) => { res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(body); return true; };
  // True when the address was one of these.
  const serve = async (req, res, path) => {
    const p = path.length > 1 ? path.replace(/\/$/, '') : path, isle = p.startsWith(ATOLL + '/') ? p.slice(ATOLL.length + 1) : null; if (!['/robots.txt', '/sitemap.xml', ATOLL].includes(p) && isle === null) return false;
    calm(req, 300); const o = await open(req);
    // Nothing is forbidden here: a search engine has to read "noindex" to obey it.
    if (p === '/robots.txt') return answer(res, 'text/plain', `User-agent: *\nAllow: /\n${o ? `\nSitemap: ${o.home}/sitemap.xml\n` : ''}`);
    need((await setting('public')) === true, 'Not found.', 404); const D = await load();
    if (p === '/sitemap.xml') { need(o, 'Not found.', 404); return answer(res, 'application/xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', ATOLL, ...D.isles.map(i => `${ATOLL}/${i.slug}`)].map(u => `<url><loc>${o.home}${u}</loc></url>`).join('\n')}\n</urlset>\n`); }
    const i = isle && D.isles.find(x => x.slug === isle); need(isle === null || i, 'Not found.', 404); if (p !== path) { res.writeHead(301, { Location: p }); res.end(); return true; }
    const t = (i ? island : atoll)(o ?? { home: '' }, D, i); if (o) { res.removeHeader('X-Robots-Tag'); if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=2592000'); }
    return answer(res, 'text/html', o ? t : t.replace('content="index,follow,max-image-preview:large"', 'content="noindex"'));
  };
  return { open, serve };
}
