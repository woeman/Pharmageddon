// Lets the installed game open and play with no internet.
// Online, every file comes fresh from the server and the saved copy is
// updated. Offline, or if the server takes too long, the saved copy is used.
importScripts('offline-files.js'); // sets self.OFFLINE_FILES

const CACHE = 'pharmageddon';
const PATIENCE = 5000; // ms before giving up on a slow connection
const offlinePages = new Set(); // pages using the saved copy

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(self.OFFLINE_FILES.map((f) => new Request(f, { cache: 'no-cache' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Forget files the game no longer has. Art styles aren't on the list, because
    // they are saved when first worn, so keep those.
    const cache = await caches.open(CACHE);
    const keep = new Set(self.OFFLINE_FILES.map((f) => new URL(f, self.registration.scope).href));
    for (const saved of await cache.keys()) if (!keep.has(saved.url) && !saved.url.includes('/assets/town/looks/')) await cache.delete(saved);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith(answer(e));
});

async function answer(e) {
  const { request } = e;
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request, { ignoreSearch: true });
  // Once a page has needed the saved copy, the rest of its files come from
  // there too. That saves waiting again, and avoids mixing old and new code.
  if (saved && offlinePages.has(e.clientId)) return saved;

  const fresh = fetch(request).then((res) => {
    if (res.status === 200) e.waitUntil(cache.put(request.url.split(/[?#]/)[0], res.clone()));
    return res;
  });
  if (!saved) return fresh;
  try {
    return await Promise.race([fresh, tooSlow()]);
  } catch {
    fresh.catch(() => {});
    offlinePages.add(e.resultingClientId || e.clientId);
    return saved;
  }
}

function tooSlow() {
  return new Promise((_, reject) => { setTimeout(() => reject(new Error('Too slow')), PATIENCE); });
}
