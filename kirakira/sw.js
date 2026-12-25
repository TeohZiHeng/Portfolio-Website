/* KIRAKIRA · sw.js — makes the app open without internet.
   Online it always fetches the latest files first, so a new push shows up
   on the next open. Offline (or on a very slow line) it uses the saved copy.
   It only looks after this folder; the portfolio is never touched. */
const CACHE = 'kirakira-v1';
const SHELL = ['./', 'app.css', 'core.js', 'art.js', 'share.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('kirakira-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function fresh(req, key) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(key);
  const net = fetch(req).then((r) => { if (r.ok) cache.put(key, r.clone()); return r; });
  if (!saved) return net;
  const slow = new Promise((res) => setTimeout(() => res(saved), 2500));
  return Promise.race([net.catch(() => saved), slow]);
}
async function fonts(req) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(req.url);
  if (saved) return saved;
  const r = await fetch(req);
  if (r.ok) cache.put(req.url, r.clone());
  return r;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) { e.respondWith(fonts(req)); return; }
  if (url.origin !== location.origin || !req.url.startsWith(self.registration.scope)) return;
  e.respondWith(fresh(req, req.mode === 'navigate' ? self.registration.scope : url.origin + url.pathname));
});
