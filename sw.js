/* Service Worker de MultiCrono para funcionamiento 100 % sin conexión */
const CACHE_NAME = 'multicrono-v17';

const RECURSOS_LOCALES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/tokens.css',
  './css/base.css',
  './css/app.css',
  './js/presets.js',
  './js/voice-store.js',
  './js/audio.js',
  './js/storage.js',
  './js/timer-engine.js',
  './js/app.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(RECURSOS_LOCALES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(
          claves.map((clave) => (clave === CACHE_NAME ? null : caches.delete(clave)))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  /* Nunca cachear rutas dinámicas de sincronización TV */
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  /* Recursos locales: caché primero con actualización en segundo plano */
  if (url.origin === self.location.origin) {
    evento.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const enCache = await cache.match(request);
        const promesaRed = fetch(request)
          .then((respuesta) => {
            if (respuesta && respuesta.ok) {
              cache.put(request, respuesta.clone());
            }
            return respuesta;
          })
          .catch(() => enCache);

        return enCache || promesaRed;
      })
    );
    return;
  }

  /* Tipografías externas: caché oportunista sin bloquear sin red */
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    evento.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const enCache = await cache.match(request);
        if (enCache) return enCache;
        try {
          const respuesta = await fetch(request);
          if (respuesta && respuesta.ok) {
            cache.put(request, respuesta.clone());
          }
          return respuesta;
        } catch {
          return new Response('', { status: 204 });
        }
      })
    );
  }
});
