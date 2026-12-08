// Мамчкин и Папчкин — Service Worker
// Сетевой приоритет для страниц, кеш для статических ресурсов и офлайн-резерв.

const CACHE = 'mamchkin-papchkin-v18';
const LEGACY_CACHES = ['mamchkin-v3', 'mamchkin-v5', 'mamchkin-papchkin-v11'];

const CORE_FILES = [
  './',
  'index.html'
];

const OPTIONAL_FILES = [
  'emblem.png',
  'manifest.json',
  'icon-silver.svg',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'h-waiting.jpg',
  'h-team.jpg',
  'h-secret.jpg',
  'h-memories.jpg',
  'E-h-main.jpg',
  'E-h-waiting.jpg',
  'E-h-team.jpg',
  'E-h-secret.jpg',
  'E-h-memories.jpg',
  'notes-calm.webp',
  'notes-dreamer.webp',
  'notes-storage.js',
  'i18n.js',
  'addon-i18n.js',
  'printer.js',
  'premium-account.js',
  'telegram-export.js'
];

const STATIC_DESTINATIONS = new Set([
  'image',
  'script',
  'style',
  'font',
  'audio',
  'worker'
]);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE_FILES);
    await Promise.all(OPTIONAL_FILES.map(file => cache.add(file).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(
      names
        .filter(name => name.startsWith('mamchkin-papchkin-') || LEGACY_CACHES.includes(name))
        .filter(name => name !== CACHE)
        .map(name => caches.delete(name))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);
  const scopeUrl = new URL(self.registration.scope);
  if (requestUrl.origin !== scopeUrl.origin || !requestUrl.pathname.startsWith(scopeUrl.pathname)) return;

  const isPage =
    request.mode === 'navigate' ||
    request.destination === 'document' ||
    requestUrl.pathname.endsWith('/index.html');

  if (isPage) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok && response.type === 'basic') {
          const cache = await caches.open(CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;
        const appPage = await caches.match(new URL('index.html', scopeUrl).href);
        if (appPage) return appPage;
        return Response.error();
      }
    })());
    return;
  }

  if (!STATIC_DESTINATIONS.has(request.destination)) return;
  event.respondWith((async () => {
    const cached = await caches.match(request);
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE);
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      return cached || Response.error();
    }
  })());
});
