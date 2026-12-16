/* Moh23rd — Portfolio service worker.
   Bump CACHE_VERSION when local assets change. */

const CACHE_VERSION = 'v1';
const CACHE_NAME = `moh23rd-portfolio-${CACHE_VERSION}`;
const SCOPE = self.registration.scope;
const INDEX_URL = new URL('index.html', SCOPE).href;
const ROOT_URL = new URL('./', SCOPE).href;

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/style.css',
  './assets/js/main.js',
  './assets/fonts/PlusJakartaSans.ttf',
  './assets/fonts/PlusJakartaSans-Italic.ttf',
  './assets/fonts/InstrumentSerif-Italic.ttf',
  './assets/img/favicon.svg',
  './assets/img/preview.png',
  './assets/img/icon-192.png',
  './assets/img/icon-512.png',
  './assets/img/icon-maskable-192.png',
  './assets/img/icon-maskable-512.png',
  './assets/img/apple-touch-icon.png',
  './assets/portraits/shot-1.jpg',
  './assets/portraits/shot-2.jpg',
  './assets/portraits/shot-3.jpg',
  './assets/portraits/shot-4.jpg',
  './assets/portraits/shot-5.jpg',
  './assets/portraits/shot-6.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith('moh23rd-portfolio-') && key !== CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Keep the optional photo list fresh. If it is offline, the page falls
  // back to the bundled portraits already in the cache.
  if (url.pathname.endsWith('/data/photos.json')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_URL, copy));
          }
          return response;
        })
        .catch(() =>
          caches
            .match(INDEX_URL)
            .then((cached) => cached || caches.match(ROOT_URL)),
        ),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
