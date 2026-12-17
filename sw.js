/* Moh23rd — Portfolio service worker.
   Bump CACHE_VERSION when local assets change. The page shows a refresh
   notice when a new worker is waiting. */

const CACHE_VERSION = 'v9';
const CACHE_NAME = `moh23rd-portfolio-${CACHE_VERSION}`;
const SCOPE = self.registration.scope;
const INDEX_URL = new URL('index.html', SCOPE).href;
const ROOT_URL = new URL('./', SCOPE).href;
const PHOTOS_URL = new URL('data/photos.json', SCOPE).href;

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/style.css',
  './assets/js/main.js',
  './assets/fonts/PlusJakartaSans.ttf',
  './assets/fonts/PlusJakartaSans-Italic.ttf',
  './assets/fonts/InstrumentSerif-Italic.ttf',
  './assets/fonts/Caveat-latin.woff2',
  './assets/img/favicon.svg',
  './assets/img/preview.png',
  './assets/toys/soccer-ball.png',
  './assets/toys/goal-net.png',
  './assets/toys/camera.png',
  './assets/toys/books.png',
  './assets/toys/laptop.png',
  './assets/toys/headphone.png',
  './assets/toys/video-game.png',
  './assets/toys/framed-picture.png',
  './assets/img/icon-192.png',
  './assets/img/icon-512.png',
  './assets/img/icon-maskable-192.png',
  './assets/img/icon-maskable-512.png',
  './assets/img/apple-touch-icon.png',
  './assets/img/screenshot-mobile.png',
  './assets/img/screenshot-desktop.png',
  './assets/portraits/shot-1.jpg',
  './assets/portraits/shot-2.jpg',
  './assets/portraits/shot-3.jpg',
  './assets/portraits/shot-4.jpg',
  './assets/portraits/shot-5.jpg',
  './assets/portraits/shot-6.jpg',
  './data/photos.json',
];

const PRECACHE_REQUESTS = CORE_ASSETS.map(
  (url) => new Request(url, { cache: 'reload' }),
);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_REQUESTS))
      .then(() => caches.keys())
      .then((keys) => {
        // v1 had no update notice. Activate v2 right away so v1 users move
        // to the new cache on their next reload. Later versions wait for the
        // Refresh button instead.
        if (keys.includes('moh23rd-portfolio-v1')) return self.skipWaiting();
        return undefined;
      }),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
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

  // Remote photos are cached as they load, so the photo list can still show
  // them offline after a visit. Opaque image responses are allowed in Cache.
  if (url.origin !== self.location.origin) {
    if (
      request.destination === 'image' &&
      /\.(jpe?g|png|webp)$/i.test(url.pathname)
    ) {
      event.respondWith(
        caches.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((response) => {
            if (response && (response.ok || response.type === 'opaque')) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          });
        }),
      );
    }
    return;
  }

  // Keep the photo list fresh, but fall back to the cached copy offline.
  if (url.pathname.endsWith('/data/photos.json')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(PHOTOS_URL, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(PHOTOS_URL).then(
            (cached) =>
              cached ||
              new Response('{"photos":[]}', {
                headers: { 'Content-Type': 'application/json' },
              }),
          ),
        ),
    );
    return;
  }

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
