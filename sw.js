// Service worker de Gastos: guarda la app en el móvil para que abra al instante y sin conexión.
// Los datos NO pasan por aquí: la app los guarda ella misma (localStorage) y las llamadas
// a Apps Script (otro dominio) van siempre directas a la red.
// Al publicar una versión nueva basta con subir los archivos; si cambia esta lista, sube VERSION.
const VERSION = 'gastos-v1';
const ARCHIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Lo guardado se sirve al momento y, a la vez, se trae la versión nueva para la próxima vez
self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const clave = req.mode === 'navigate' ? './index.html' : req;
  let guardar = Promise.resolve();
  const red = fetch(req).then(r => {
    if (r && r.ok && !r.redirected) {
      const copia = r.clone();
      guardar = caches.open(VERSION).then(c => c.put(clave, copia));
    }
    return r;
  });
  ev.waitUntil(red.then(() => guardar).catch(() => {}));
  ev.respondWith(
    caches.match(clave, { ignoreSearch: true, cacheName: VERSION })
      .then(g => g || red.catch(() => caches.match('./index.html', { cacheName: VERSION })))
  );
});
