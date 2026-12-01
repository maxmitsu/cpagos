const CACHE = 'casapagos-v9';

const APP_SHELL = [
  '/cpagos/',
  '/cpagos/index.html',
  '/cpagos/manifest.json',
  '/cpagos/icon-192.png?v=2',
  '/cpagos/icon-512.png?v=2',
  '/cpagos/apple-touch-icon.png?v=2',
  '/cpagos/favicon.svg?v=2'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      // cache:'reload' evita que se guarden copias viejas del navegador
      .then(cache => cache.addAll(APP_SHELL.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  const isHTML =
    request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html');

  // Páginas: siempre la versión más nueva; sin internet, la guardada
  if (isHTML && sameOrigin) {
    event.respondWith(
      fetch(new Request(request.url, { cache: 'no-store' }))
        .then(res => {
          if (res && res.status === 200 && (url.pathname.endsWith('/index.html') || url.pathname.endsWith('/cpagos/'))) {
            const clone = res.clone();
            caches.open(CACHE).then(cache => cache.put('/cpagos/index.html', clone));
          }
          return res;
        })
        .catch(() => caches.match('/cpagos/index.html'))
    );
    return;
  }

  // Archivos propios (íconos, manifest): responde rápido con la copia y la actualiza por detrás
  if (sameOrigin) {
    event.respondWith(
      caches.open(CACHE).then(async cache => {
        const cached = await cache.match(request);
        const network = fetch(request).then(res => {
          if (res && res.status === 200) cache.put(request, res.clone());
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  // Otros sitios (Google, fuentes, jsPDF): directo a la red, nunca guardar datos de Google
  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request))
  );
});
