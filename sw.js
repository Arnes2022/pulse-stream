// Keeps the app itself available offline. Online music, podcasts and lyrics still need a connection.
const CACHE = 'pulse-stream-v2';
const SHELL = ['./', './index.html', './styles.css', './app.js', './manifest.json', './assets/midnight-pulse.mp3', './assets/icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || e.request.headers.has('range')) return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
