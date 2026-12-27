// Keeps the program itself on the phone, so the app opens without internet. Never stores answers from the server.
// Every version has its own folder of files, so an old file can never meet a new one.
// The server writes the list of files, so a new file in this folder is never forgotten.
const B = '{{BUILD}}', V = `/v/${B}/`, NAME = 'shell-' + B, APP = {{FILES}}.map(f => V + f);
const ROOT = ['/figtree.woff2', '/faruma.woff2', '/thaana.woff2', '/cover.jpg', '/house-front.svg', '/house-street.svg', '/icon.svg', '/icon-192.png', '/manifest.webmanifest'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil((async () => {
  const c = await caches.open(NAME), r = await fetch('/', { cache: 'no-store' }), t = await r.clone().text(); if (!r.ok || !t.includes(V)) throw Error('The app changed while it was being saved.'); await c.addAll([...APP, ...ROOT]);
  // The modules of the person who is signed in. Without them the old version stays, so work without internet never breaks.
  const s = await fetch('/api/shell', { cache: 'no-store' }), j = await s.json(); if (!s.ok || j.build !== B) throw Error('The app changed while it was being saved.');
  if (j.files.length) { await c.addAll(j.files.map(f => V + f)); await c.put(V + 'shell.json', new Response(JSON.stringify({ modules: j.modules, location: j.location }))); }
  await c.put('/', r);
})()); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return; const nav = e.request.mode === 'navigate';
  if (nav && u.pathname !== '/' && !u.pathname.startsWith('/h/')) return; if (!nav && !u.pathname.startsWith(V) && !ROOT.includes(u.pathname)) return;
  e.respondWith((async () => {
    const old = await (await caches.open(NAME)).match(nav ? '/' : u.pathname); if (!old) return fetch(e.request); if (!nav) return old;
    // The start page comes from the internet when it answers in time. It names its own files, so both ways are complete.
    return Promise.race([fetch(e.request).then(r => r.ok ? r : old).catch(() => old), new Promise(r => setTimeout(() => r(old.clone()), 4000))]);
  })());
});
