const CACHE_NAME = 'clashpop-arcade-v1';

const POKEMON_IDS = [
  1, 4, 6, 7, 9, 12, 18, 25, 26, 35, 39, 52, 54, 58, 59, 65, 68, 79, 94, 104,
  113, 129, 130, 131, 133, 134, 135, 136, 143, 149, 150, 151, 152, 155, 158,
  175, 196, 197, 212, 248, 249, 250, 252, 255, 257, 258, 282, 302, 359, 384,
  393, 445, 448, 493, 658, 700, 722, 778, 813, 887,
];

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  ...POKEMON_IDS.map((id) => `/assets/pokemon/${id}.png`),
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;

  // Network-first for HTML navigation, cache-first for static assets
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          return res;
        })
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      });
    }),
  );
});
