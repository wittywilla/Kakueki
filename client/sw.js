// Network first, so updates arrive at once; the cache keeps lessons and stories working offline.
const CACHE = 'kakueki-30', VOICE = 'kakueki-voice-2', LISTENING = 'kakueki-listening';
const SHELL = ['/', '/style.css', '/diorama.css', '/diorama.js', '/mascot.css', '/card.css', '/app.js', '/core.js', '/fonts.js', '/learn.js', '/games.js', '/conj.js', '/exam.js', '/read.js', '/progress.js', '/mascot.js', '/shop.js', '/card.js', '/kana.js', '/text.js', '/strokes.js', '/write.js', '/scenes.js', '/scenes.css', '/sound.js', '/quests.js', '/errands.js', '/people.js', '/journey.js', '/quest-words.js', '/art.js', '/stamps.js', '/speak.js', '/ear.js', '/hearing.js', '/hearing-worker.js', '/phones.js', '/ort.js', '/manga.js', '/manga-data.js', '/manga-art.js', '/manga-staff.js', '/anime-art.js', '/story-names.js', '/story-text.js', '/anime.js', '/anime.css', '/anime-list.js', '/stamp-anime.js', '/anime/series.txt', '/course.js', '/course.css', '/report.js', '/tour.js', '/account.js', '/secret.js', '/server.js', '/qr.js', '/train.js', '/train.css', '/server.css', '/access.css', '/ime.js', '/keyboard.js', '/keyboard.css', '/placement.js', '/stops.js', '/stopgames.js', '/near.js', '/fit.js', '/plate.js', '/tutor.js', '/donate.js', '/getvoice.js', '/cast.js', '/manga-words.js', '/stores.js', '/board.js', '/sentences.js', '/exchanges.js', '/drills.js', '/lesson.js', '/today.js', '/lesson.css', '/manga-long.js', '/manga-n5.js', '/manga-n4.js', '/manga-n3.js', '/manga-n2.js', '/manga-n1.js', '/manga-props.js', '/manga-words-more.js', '/again.js', '/briefs.js', '/manga-text.js', '/talks.js', '/radio.js', '/news.js', '/news.css', '/talks.css', '/welcome.js', '/glance.js', '/kawaii.css', '/sides.js', '/inside.js', '/older.js', '/announce.js', '/sounds/ride.mp3', '/sounds/stop.mp3', '/sounds/depart.mp3', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png', '/icons/apple-touch-icon.png', '/icon.svg', '/favicon.svg', '/manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![CACHE, VOICE, LISTENING].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && url.origin === location.origin && url.pathname === '/api/tts' && url.searchParams.get('voice') === '0') return void e.respondWith(line(e.request));
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(async () => (await caches.match(e.request)) || (e.request.mode === 'navigate' ? caches.match('/') : Response.error())));
});
// Recorded lines are kept once heard, so they play offline. Players ask for part of a file, so the part is cut from the whole.
async function line(req) {
  const box = await caches.open(VOICE); let r = await box.match(req.url);
  if (!r) { try { r = await fetch(req.url, { credentials: 'same-origin' }); } catch { return Response.error(); } if (!r.ok) return r; if (r.headers.get('Content-Type') === 'audio/mpeg') await box.put(req.url, r.clone()).catch(() => {}); }
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || ''); if (!m) return r;
  const b = await r.arrayBuffer(), from = +m[1], to = Math.min(m[2] ? +m[2] : Infinity, b.byteLength - 1); if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.byteLength}` } });
  return new Response(b.slice(from, to + 1), { status: 206, headers: { 'Content-Type': r.headers.get('Content-Type'), 'Accept-Ranges': 'bytes', 'Content-Length': String(to - from + 1), 'Content-Range': `bytes ${from}-${to}/${b.byteLength}` } });
}
