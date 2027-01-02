/* Longbox Service Worker: App offline nutzbar. Bei jeder Veröffentlichung VERSION hochzählen. */
const VERSION = 'longbox-v62';
const FILES = ['./', 'index.html', 'katalog.js', 'config.js', 'manifest.json', 'vendor/supabase.js', 'vendor/barcode/ponyfill.js', 'vendor/barcode/zxing_reader.wasm',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'fonts/anton-latin-400-normal.woff2', 'fonts/inter-latin-400-normal.woff2', 'fonts/inter-latin-500-normal.woff2', 'fonts/inter-latin-600-normal.woff2', 'fonts/inter-latin-700-normal.woff2', 'fonts/inter-latin-800-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== 'longbox-ocr-1' && k !== 'longbox-cv-1' && k !== 'longbox-mp-1').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = e.request.mode === 'navigate' || u.pathname.endsWith('config.js') || u.pathname.endsWith('katalog.js') || u.pathname.endsWith('bilder.json') || u.pathname.endsWith('neu.json') || u.pathname.endsWith('de.json') || u.pathname.endsWith('info.json');
  if (page) {
    // Seite, Katalog, Bilderliste und Zugangsdaten: erst Netz (damit Updates ankommen), offline aus dem Speicher.
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  } else if (u.pathname.includes('/vendor/ocr/')) {
    // Texterkennung (ca. 10 MB): erst beim ersten Kartenscan laden, dann dauerhaft aufheben, auch über Versionen hinweg
    e.respondWith(caches.open('longbox-ocr-1').then(c => c.match(e.request).then(r => r || fetch(e.request).then(x => { if (x.ok) c.put(e.request, x.clone()); return x; }))));
  } else if (u.pathname.includes('/vendor/mediapipe/')) {
    // Modell zum Ausschneiden des Covers (ca. 40 MB): erst beim ersten Cover-Foto laden, dann dauerhaft aufheben
    e.respondWith(caches.open('longbox-mp-1').then(c => c.match(e.request).then(r => r || fetch(e.request).then(x => { if (x.ok) c.put(e.request, x.clone()); return x; }))));
  } else if (u.pathname.includes('/cv/')) {
    // Gespiegelte Cover: einmal laden, dann aus dem Speicher (Dateiname ändert sich, wenn sich das Bild ändert)
    e.respondWith(caches.open('longbox-cv-1').then(c => c.match(e.request).then(r => r || fetch(e.request).then(x => { if (x.ok) c.put(e.request, x.clone()); return x; }))));
  } else {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
  }
});
