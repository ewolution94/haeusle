/**
 * The offline shell, the same pattern as Cantina's (cantina/public/sw.js).
 *
 * Installed, Häusle opens like an app and works without a signal; the duties live on the device anyway.
 *
 * The rules:
 *
 *  - **Navigations go to the network first.** The shell is only served from cache when the
 *    network actually fails, so a deploy always reaches people who keep the app installed.
 *  - **Fingerprinted files go to the cache first.** Everything under /assets/ carries a
 *    content hash, so a hit is always correct.
 *  - **Everything else of ours is network-first, cache as a fallback**: boot.js, the icons and
 *    the manifest keep their names across deploys.
 *  - **Census's beacon and /healthz are never touched.**
 *
 * To retire this worker, ship one whose `install` calls `self.registration.unregister()`.
 */

/** Bump to evict everything a previous version cached. */
const VERSION = 'v1';
const SHELL = `haeusle-shell-${VERSION}`;
const ASSETS = `haeusle-assets-${VERSION}`;
const MINE = [SHELL, ASSETS];

/** The document every path is served from; also the offline fallback. */
const SHELL_URL = '/';

/**
 * The shell and every file of this build (/assets.json, written by the build): the 3D house is loaded
 * after the page and named nowhere in it. All of them or no new version: a failed fetch fails the install.
 */
async function precacheShell() {
  const [shell, assets] = await Promise.all([caches.open(SHELL), caches.open(ASSETS)]);
  const files = await (await fetch('/assets.json', { cache: 'reload' })).json();
  const fresh = (href) => new Request(href, { cache: 'reload' });
  await assets.addAll(files.filter((f) => f.startsWith('/assets/')).map(fresh));
  await shell.addAll([SHELL_URL, '/manifest.webmanifest', '/icon.svg', '/icons/apple-touch-icon.png'].map(fresh));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    precacheShell().then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !MINE.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Only a real, own-origin 200 is worth keeping. */
function storable(response) {
  return response && response.status === 200 && response.type === 'basic';
}

async function matchIn(cacheName, request) {
  const cache = await caches.open(cacheName);
  return cache.match(request);
}

async function fromCacheFirst(request, cacheName) {
  const hit = await matchIn(cacheName, request);
  if (hit) return hit;
  const response = await fetch(request);
  if (storable(response)) {
    const copy = response.clone();
    void caches.open(cacheName).then((cache) => cache.put(request, copy));
  }
  return response;
}

async function fromNetworkFirst(request, cacheName) {
  try {
    // `no-store`, or "network first" quietly becomes "HTTP cache first".
    const response = await fetch(request, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (storable(response)) {
      const copy = response.clone();
      void caches.open(cacheName).then((cache) => cache.put(request, copy));
    }
    return response;
  } catch (error) {
    const hit = await matchIn(cacheName, request);
    if (hit) return hit;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Census's beacon and page views go straight to the network; a cached copy would be stale.
  if (url.pathname === '/healthz' || url.pathname === '/_e.js' || url.pathname === '/_e') return;
  // The feedback button's script comes from Dashboard and changes with it: never from the cache.
  if (url.pathname === '/_f.js' || url.pathname === '/_f') return;
  if (url.pathname.startsWith('/cdn-cgi/')) return;

  if (request.mode === 'navigate') {
    // Every path is served the same document, so one cached entry answers all.
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request.url, { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(5000) });
          if (storable(response)) {
            const copy = response.clone();
            void caches.open(SHELL).then((cache) => cache.put(SHELL_URL, copy));
          }
          return response;
        } catch {
          return (await matchIn(SHELL, SHELL_URL)) ?? Response.error();
        }
      })(),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(fromCacheFirst(request, ASSETS));
    return;
  }

  event.respondWith(fromNetworkFirst(request, SHELL));
});
