// Lets the game open and play with no internet.
// Online, every file comes fresh from the server and the saved copy is
// updated. Offline, or if the server takes too long, the saved copy is used.
//
// Saving happens in two parts, so it never holds up the page someone is looking
// at. Installing saves the town and all the code, a few MB. The other games'
// pictures and music follow one at a time, only while the page wants nothing,
// when install.js asks for them.
importScripts('offline-files.js'); // sets self.OFFLINE_CORE and self.OFFLINE_REST, as { file: stamp }

const CACHE = 'pharmageddon';
const PATIENCE = 5000; // ms before giving up on a slow connection
const STAMP = 'x-saved-as'; // on a saved copy: which version of the file it is
const FILES = { ...self.OFFLINE_CORE, ...self.OFFLINE_REST };
const address = (file) => new URL(file, self.registration.scope).href;
const STAMPS = new Map(Object.entries(FILES).map(([file, stamp]) => [address(file), stamp]));
const offlinePages = new Set(); // pages using the saved copy
let busy = 0, lastAsked = 0; // what the pages themselves are downloading

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE), files = Object.keys(self.OFFLINE_CORE).map(address);
    const hand = async () => { for (let f = files.shift(); f; f = files.shift()) await save(cache, f); };
    await Promise.all([hand(), hand(), hand(), hand()]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Forget files the game no longer has. Art styles aren't on the list, because
    // they are saved when first worn, so keep those.
    const cache = await caches.open(CACHE);
    for (const saved of await cache.keys()) if (!STAMPS.has(saved.url) && !saved.url.includes('/assets/town/looks/')) await cache.delete(saved);
    await self.clients.claim();
  })());
});

/** A copy to keep, marked with its version. The body is already unzipped. */
function marked(res, stamp) {
  const headers = new Headers(res.headers);
  headers.delete('content-encoding'); headers.delete('content-length');
  if (stamp) headers.set(STAMP, stamp); else headers.delete(STAMP);
  return new Response(res.body, { headers });
}
/** Download one file, unless this version of it is already here. */
async function save(cache, url) {
  const stamp = STAMPS.get(url), saved = await cache.match(url);
  if (saved && (!stamp || saved.headers.get(STAMP) === stamp)) return;
  const res = await fetch(new Request(url, { cache: 'no-cache', priority: 'low' }));
  if (res.status !== 200) throw new Error(`${res.status} for ${url}`);
  await cache.put(url, marked(res, stamp));
}

// ---- Saving the rest ----------------------------------------------------
let saving = null;
self.addEventListener('message', (e) => {
  const { save: how, loaded = [] } = e.data ?? {};
  if (!how) return;
  // Phones in a browser tab keep only the game they opened. See install.js.
  const page = new URL(e.source.url).pathname.match(/([a-z]+)\.html$/)?.[1];
  const mine = (f) => page && (f.startsWith(`assets/${page}/`) || f.startsWith(`assets/audio/${page}-`));
  const files = [...loaded.filter((u) => u.startsWith(`${self.registration.scope}assets/`)), ...Object.keys(self.OFFLINE_REST).filter((f) => how === 'all' || mine(f)).map(address)];
  e.waitUntil((async () => {
    while (saving) await saving; // one lot at a time
    saving = topUp(new Set(files));
    const done = await saving;
    saving = null;
    if (done) e.source?.postMessage({ saved: how });
  })());
});
/** True once every file is here. It stops early when there is no internet, and carries on next time. */
async function topUp(files) {
  const cache = await caches.open(CACHE);
  let missing = 0;
  for (const url of files) {
    while (busy || Date.now() - lastAsked < 1000) await new Promise((done) => { setTimeout(done, 300); });
    try { await save(cache, url); } catch (err) { if (err instanceof TypeError) return false; missing++; }
  }
  return !missing;
}

// ---- Answering the page -------------------------------------------------
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith(answer(e));
});

async function answer(e) {
  const { request } = e, url = request.url.split(/[?#]/)[0];
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request, { ignoreSearch: true });
  // Once a page has needed the saved copy, the rest of its files come from
  // there too. That saves waiting again, and avoids mixing old and new code.
  if (saved && offlinePages.has(e.clientId)) return saved;
  // Music and lettering are big, and the same from one version to the next.
  const stamp = saved?.headers.get(STAMP);
  if (stamp && stamp === STAMPS.get(url) && /\.(mp3|woff2)$/.test(url)) return saved;

  busy++; lastAsked = Date.now();
  const fresh = fetch(request).then((res) => {
    if (res.status !== 200) { busy--; return res; }
    const tag = res.headers.get('etag') ?? res.headers.get('last-modified'), same = tag && tag === (saved?.headers.get('etag') ?? saved?.headers.get('last-modified'));
    // Kept once it has all arrived, which is also when the page has it.
    e.waitUntil(cache.put(url, marked(res.clone(), same ? stamp : null)).catch(() => {}).then(() => { busy--; lastAsked = Date.now(); }));
    return res;
  }, (err) => { busy--; throw err; });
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
