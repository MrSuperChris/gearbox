const CACHE = 'gearbox-v2';
const ASSETS = [
  '.',
  'index.html',
  'style.css',
  'icon.svg',
  'manifest.json',
  'js/app.js',
  'js/session.js',
  'js/audio.js',
  'audio/cues/manifest.json',
  'js/steps.js',
  'js/cues.js',
  'js/store.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// network-first, cache fallback — updates flow through when online, works offline
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
