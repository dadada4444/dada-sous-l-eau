// Service worker : permet d'utiliser l'appli sans connexion internet.
// Pensez à changer VERSION à chaque mise à jour importante.
const VERSION = 'dada-sous-l-eau-v1';

const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/app.js',
  'js/store.js',
  'js/ui.js',
  'js/zip.js',
  'js/zxu.js',
  'js/stats.js',
  'js/charts.js',
  'js/pages/common.js',
  'js/pages/dashboard.js',
  'js/pages/dives.js',
  'js/pages/map.js',
  'js/pages/data.js',
  'img/ocean.svg',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

// La bibliothèque de carte (Leaflet) est aussi gardée en cache après le premier chargement.
const CDN = 'https://cdnjs.cloudflare.com/';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Réseau d'abord (pour avoir les mises à jour), sinon la copie locale.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const sameOrigin = new URL(req.url).origin === self.location.origin;
  if (!sameOrigin && !req.url.startsWith(CDN)) return; // les fonds de carte ne sont pas mis en cache
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (sameOrigin ? caches.match('index.html') : undefined))),
  );
});
