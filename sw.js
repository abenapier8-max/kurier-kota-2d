const CACHE = 'ninja-express-3d-v2';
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
  const isNav = e.request.mode === 'navigate';
  // Navigasi: network-first supaya versi baru sentiasa sampai
  if (isNav) {
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(e.request).then(hit => hit || caches.match('./index.html')))
    );
    return;
  }
  // Aset: cache-first, tapi kemas kini di belakang
  e.respondWith(
    caches.match(e.request).then(hit => {
      if (hit) {
        fetch(e.request).then(res => { caches.open(CACHE).then(c => c.put(e.request, res.clone())).catch(() => {}); }).catch(() => {});
        return hit;
      }
      return fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});

// Mesej dari halaman: paksa buang cache lama
self.addEventListener('message', (e) => {
  if (e.data === 'skip-waiting') self.skipWaiting();
});
