// Network first, so updates arrive at once; the cache keeps lessons and stories working offline.
const CACHE = 'kakueki-15';
const SHELL = ['/', '/style.css', '/mascot.css', '/card.css', '/app.js', '/core.js', '/learn.js', '/games.js', '/conj.js', '/exam.js', '/read.js', '/progress.js', '/mascot.js', '/shop.js', '/card.js', '/kana.js', '/text.js', '/strokes.js', '/write.js', '/scenes.js', '/scenes.css', '/sound.js', '/quests.js', '/art.js', '/manga.js', '/manga-data.js', '/manga-art.js', '/course.js', '/course.css', '/report.js', '/tour.js', '/account.js', '/secret.js', '/server.js', '/qr.js', '/train.js', '/train.css', '/server.css', '/access.css', '/ime.js', '/keyboard.js', '/keyboard.css', '/placement.js', '/stops.js', '/stopgames.js', '/near.js', '/fit.js', '/plate.js', '/donate.js', '/stores.js', '/board.js', '/announce.js', '/sounds/ride.mp3', '/sounds/stop.mp3', '/sounds/depart.mp3', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png', '/icons/apple-touch-icon.png', '/icon.svg', '/favicon.svg', '/manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(async () => (await caches.match(e.request)) || (e.request.mode === 'navigate' ? caches.match('/') : Response.error())));
});
