// Service worker de Cuadros 3D.
// Sube el número de versión cuando quieras forzar que todos descarguen todo de nuevo.
const CACHE = 'cuadros3d-v29';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith('http')) return;
  // Las comprobaciones de versión (?chk=) van siempre directas a la red.
  if (new URL(req.url).searchParams.has('chk')) return;
  // La tabla general (Firebase) siempre va directa a la red, sin copia guardada.
  if (/firebase|googleapis/i.test(new URL(req.url).hostname)) return;
  // El audio va directo a la red (el navegador lo guarda solo): así no se rompen las peticiones por tramos.
  if (/\.(mp3|ogg|m4a|wav)$/i.test(new URL(req.url).pathname)) return;
  // La configuración siempre se pide a la red primero, para que un cambio se vea al momento.
  if (new URL(req.url).pathname.endsWith('/config.js')) {
    e.respondWith(fetch(req, { cache: 'no-store' }).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; }).catch(() => caches.match(req)));
    return;
  }

  // La página: primero la red (así recibes las actualizaciones); sin internet, la copia guardada.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Resto (Three.js, Tailwind, fuentes, iconos): copia guardada al instante y se refresca en segundo plano.
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
