// Keeps the app itself available offline. Online music, podcasts and lyrics still need a connection.
const CACHE = 'pulse-stream-v60';
const SHELL = ['./', './index.html', './styles.css', './app.js', './manifest.json', './assets/midnight-pulse.mp3', './assets/icon-512.png', './assets/icon-192.png', './assets/cat-nasheeds.jpg', './assets/cat-quranrec.jpg', './assets/cat-podcasts.jpg', './assets/cat-videos.jpg', './assets/cat-dua.jpg', './assets/cat-lectures.jpg', './assets/cat-reminders.jpg', './assets/cat-quran.jpg', './assets/cat-prophets.jpg', './assets/cat-dua.jpg', './assets/music-popular.jpg', './assets/music-nasheeds.jpg', './assets/music-quran.jpg', './assets/music-podcasts.jpg'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// "Share → Pulse Stream" from other apps (Android): save the shared audio files, then open My Library,
// where they are recognised and sorted like files added with the + button.
function saveShared(files) {
  return new Promise((res, rej) => {
    const r = indexedDB.open('pulse-stream', 2);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' }); if (!db.objectStoreNames.contains('downloads')) db.createObjectStore('downloads', { keyPath: 'id' }); };
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const tx = r.result.transaction('files', 'readwrite'), st = tx.objectStore('files'), now = Date.now();
      files.forEach((f, n) => { const name = (f.name || 'Shared audio').replace(/\.[^.]+$/, ''); st.put({ id: 'file-' + now + '-s' + n, title: name, artist: '', blob: f, fileName: f.name || '', added: now + n }); });
      tx.oncomplete = () => res(files.length); tx.onerror = () => rej(tx.error);
    };
  });
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      let n = 0;
      try {
        const form = await e.request.formData();
        const files = form.getAll('audio').filter((f) => f && typeof f === 'object' && f.size > 0 && (/^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|opus|flac|wma|amr)$/i.test(f.name || '')));
        if (files.length) n = await saveShared(files);
      } catch { /* nothing saved */ }
      return Response.redirect('./index.html?shared=' + n + '#library', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin || e.request.headers.has('range')) return;
  // Newest version first, so updates show right away; the saved copy is used when offline.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then((hit) => hit || caches.match('./index.html'))));
});
