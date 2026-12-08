// Offline support. Pages and scripts are network-first, so a new version shows on the next visit;
// the cache is only the fallback when offline. Images and fonts are cache-first.
const CACHE = 'sql-mkt-v9';
const SHELL = ['./', 'index.html', 'course.js', 'functions.js', 'vendor/sql-asm.js', 'manifest.webmanifest',
  'assets/zen-dots-latin.woff2', 'assets/cat.webp',
  'assets/favicon-32.png', 'assets/favicon-192.png', 'assets/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const save = (req, res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/v2/')) return; // SQL for Martech (v2) manages its own loading
  const fresh = req.mode === 'navigate' || /\.(html|js|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (fresh) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => save(req, res)).catch(() => caches.match(req).then(hit => hit || caches.match('./'))));
  } else {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => save(req, res))));
  }
});
