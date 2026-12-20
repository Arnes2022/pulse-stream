// Keeps the app itself available offline. Online music, podcasts and lyrics still need a connection.
const CACHE = 'pulse-stream-v27';
const SHELL = ['./', './index.html', './styles.css', './app.js', './manifest.json', './assets/midnight-pulse.mp3', './assets/icon-512.png', './assets/cat-reminders.jpg', './assets/cat-quran.jpg', './assets/cat-prophets.jpg', './assets/cat-dua.jpg', './assets/music-popular.jpg', './assets/music-nasheeds.jpg', './assets/music-quran.jpg', './assets/music-podcasts.jpg'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || e.request.headers.has('range')) return;
  // Newest version first, so updates show right away; the saved copy is used when offline.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then((hit) => hit || caches.match('./index.html'))));
});
