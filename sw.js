// Offline: precache every app file. Bump CACHE when any file changes; new version takes over on next open.
const CACHE = 'rockmass-v2.4';
const FILES = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest',
  'js/app.js', 'js/model.js', 'js/structure.js', 'js/charts.js', 'js/rating.js', 'js/sets.js', 'js/rmr.js', 'js/smr.js', 'js/q.js', 'js/hoekbrown.js', 'js/kinematic.js', 'js/analysis.js', 'js/conclusion.js', 'js/workbook.js', 'js/olah.js', 'js/calc.js', 'js/convert.js', 'js/sensor.js', 'js/ukur.js', 'js/tables.js', 'js/orientation.js', 'js/export.js', 'js/photo.js', 'js/store.js',
  'vendor/xlsx.full.min.js', 'vendor/jszip.min.js', 'icons/icon-192.png', 'icons/icon-512.png',
];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
