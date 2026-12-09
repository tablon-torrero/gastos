// Service worker de Gastos: guarda la app en el móvil para que abra al instante y sin conexión.
// Los datos NO pasan por aquí: la app los guarda ella misma (localStorage) y las llamadas
// a Apps Script (otro dominio) van siempre directas a la red.
// Al publicar una versión nueva basta con subir los archivos; si cambia esta lista, sube VERSION.
const VERSION = 'gastos-v5';
const FUENTES = 'gastos-fuentes';   // la letra (Google Fonts): se guarda la primera vez y ya no cambia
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
  // cache: 'reload' → siempre del servidor, no de la caché del navegador (GitHub Pages la deja 10 min)
  ev.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== FUENTES).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Lo guardado se sirve al momento y, a la vez, se trae la versión nueva para la próxima vez.
// cache: 'no-cache' → pregunta siempre al servidor (si no ha cambiado, la respuesta es mínima).
self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const host = new URL(req.url).hostname;
  if (host === 'fonts.googleapis.com' || host === 'fonts.gstatic.com') {
    ev.respondWith(caches.open(FUENTES).then(c => c.match(req).then(g => g || fetch(req).then(r => {
      if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone());
      return r;
    }))));
    return;
  }
  if (new URL(req.url).origin !== self.location.origin) return;
  const esPagina = req.mode === 'navigate';
  const clave = esPagina ? './index.html' : req;
  const url = esPagina ? new URL('./index.html', self.registration.scope).href : req.url;
  let guardar = Promise.resolve();
  const red = fetch(url, { cache: 'no-cache' }).then(r => {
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
