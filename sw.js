/* Service worker: network-first everywhere, cache only as an offline fallback,
   so an installed app never runs a stale copy of the quiz. */
const CACHE = 'qz-v7';
const SHELL = ['./', './index.html', './app.css', './app.js', './config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png', './favicon-32.png', './plexa-300.woff2', './plexa-400.woff2', './plexa-500.woff2', './plexa-600.woff2', './plexa-700.woff2', './plexl-300.woff2', './plexl-400.woff2', './plexl-700.woff2'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;   // backend + fonts go straight to the network
  /* the admin panel is never cached and never served from cache: it must always come from the network,
     so a panel change reaches the phone the moment it opens */
  if (url.pathname.indexOf('/admin') === 0) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req, { cache: 'no-store' });
      if (res && res.ok) {
        const c = await caches.open(CACHE);
        c.put(req, res.clone()).catch(() => {});
      }
      return res;
    } catch (err) {
      const hit = await caches.match(req);
      if (hit) return hit;
      if (req.mode === 'navigate') {
        const idx = await caches.match('./index.html');
        if (idx) return idx;
      }
      throw err;
    }
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});
