// Training Log web app service worker.
// When online, always take the newest page (waiting at most 2.5 s, so a weak gym signal never blocks opening).
// When offline or slow, open the last copy saved on the phone. Training data lives in the page's own storage and is never touched here.
const CACHE = 'trk-webapp-2.0';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
// Only this app's own old copies are removed: other apps share this address.
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('trk-webapp-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const isPage = req.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(req.url).pathname);
    if (isPage) {
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
        const r = await fetch(req, { cache: 'no-store', signal: ctl.signal });
        const whole = r && r.ok ? await r.clone().blob() : null; clearTimeout(t); // the limit covers the whole page, not only its start
        if (whole) { cache.put('./index.html', r.clone()); return r; }
      } catch (err) { /* offline or slow: fall through to the saved copy */ }
      return (await cache.match('./index.html')) || (await cache.match(req)) || Response.error();
    }
    const hit = await cache.match(req);
    if (hit) return hit;
    try { const r = await fetch(req); if (r && r.ok) cache.put(req, r.clone()); return r; } catch (err) { return Response.error(); }
  })());
});
