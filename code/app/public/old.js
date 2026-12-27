// A phone that still has the start page of an older version asks for the program at its old address.
// It gets this: throw the old copies away and open the map again. Readings that wait on the phone are kept.
(async () => {
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch {}
  try { for (const k of await caches.keys()) await caches.delete(k); } catch {}
  let n = 0; try { n = +sessionStorage.getItem('old') || 0; sessionStorage.setItem('old', n + 1); } catch {}
  if (n < 4) setTimeout(() => location.reload(), n * 1500);
})();
