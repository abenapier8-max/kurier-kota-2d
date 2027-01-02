const CACHE = 'ninja-express-3d-v1';
const ASSETS = [
  './', './index.html', './style.css', './manifest.webmanifest',
  './src/main_tycoon.js', './src/data.js', './src/tycoon.js', './src/scene3d.js',
  './vendor/three.module.js', './vendor/three.core.js',
  './favicon.png', './ikon/ikon-192.png', './ikon/ikon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
