const CACHE = 'axiora-shell-v2';
const SHELL = ['/', '/login', '/offline.html', '/manifest.webmanifest', '/logo.png', '/icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // Authenticated pages and APIs must never be served from a shared cache.
  if (url.pathname.startsWith('/app') || url.pathname.startsWith('/admin') || url.pathname.startsWith('/api') || url.pathname.startsWith('/receipt') || url.pathname.startsWith('/invoice')) return;
  if (url.pathname.startsWith('/_next/static') || url.pathname.startsWith('/fonts') || url.pathname.startsWith('/icons')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; })));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; }).catch(() => caches.match(req).then(hit => hit || caches.match('/offline.html'))));
  }
});
