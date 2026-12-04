// Offline support: cache the app shell on install, serve cache-first, refresh in the background.
const CACHE = 'sql-mkt-v4';
const SHELL = ['./', 'index.html', 'course.js', 'vendor/sql-asm.js', 'manifest.webmanifest',
  'assets/zen-dots-latin.woff2', 'assets/cat.webp',
  'assets/magnifier.webp', 'assets/dashboard.webp', 'assets/grapes.webp', 'assets/robot.webp', 'assets/tv.webp', 'assets/flower.webp', 'assets/star.webp',
  'assets/favicon-32.png', 'assets/favicon-192.png', 'assets/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(res => { if (res.ok) caches.open(CACHE).then(c => c.put(e.request, res.clone())); return res; }).catch(() => hit);
    return hit || net;
  }));
});
