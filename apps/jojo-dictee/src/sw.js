/* Jojo Dictée Offline-First Scoped Service Worker */
const CACHE_PREFIX = 'jojo-dictee-';
const CACHE_NAME = '__BUILD_CACHE_VERSION__';

const FRESH_PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest'
];

const STATIC_PRECACHE_URLS = [
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await Promise.all(
          FRESH_PRECACHE_URLS.map(async (url) => {
            const resp = await fetch(new Request(url, { cache: 'reload' }));
            if (resp && resp.ok) {
              await cache.put(url, resp);
            }
          })
        );
        await cache.addAll(STATIC_PRECACHE_URLS);
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isFreshFirstPath(request, pathname) {
  return (
    request.mode === 'navigate' ||
    pathname.endsWith('/') ||
    pathname.endsWith('/index.html') ||
    pathname.endsWith('/manifest.webmanifest')
  );
}

async function networkFirstWithTimeout(request, cache, timeoutMs = 2000) {
  const cached = await cache.match(request, { ignoreSearch: true });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(new Request(request, { cache: 'no-cache' }), {
      signal: controller.signal
    });
    clearTimeout(timer);
    if (response && response.status === 200) {
      cache.put(request, response.clone());
      return response;
    }
    return cached || response;
  } catch {
    clearTimeout(timer);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const fallback = (await cache.match('./index.html')) || (await cache.match('./'));
      if (fallback) return fallback;
    }
    throw new Error('Offline and resource not cached');
  }
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (isFreshFirstPath(event.request, url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) => networkFirstWithTimeout(event.request, cache, 2000))
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request, { ignoreSearch: true });
      if (cached) return cached;
      const response = await fetch(event.request);
      if (response && response.status === 200) {
        cache.put(event.request, response.clone());
      }
      return response;
    })
  );
});
