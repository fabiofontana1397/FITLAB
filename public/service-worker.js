// FitLab service worker: offline start for the Home Screen web app, plus the push reminders.
//
// Caching:
// - pages (navigations): network first, so a new deploy shows up at the next opening; offline, the last copy of
//   that page, or the app shell ('/'), which routes on the client;
// - the build's JS/CSS (/_expo/static, file names change with every build), fonts and images: cache first;
// - anything else same-origin: network, falling back to the cache.
// Other origins (Supabase, Open Food Facts, Gemini…) are never touched: their data always comes live.
//
// Bump VERSION when this caching logic changes; a new deploy of the app alone does not need it.
const VERSION = 'v1';
const SHELL_CACHE = `fitlab-shell-${VERSION}`;
const STATIC_CACHE = `fitlab-static-${VERSION}`;
const PAGES_CACHE = `fitlab-pages-${VERSION}`;
const KEEP = [SHELL_CACHE, STATIC_CACHE, PAGES_CACHE];

const SHELL = [
  '/',
  '/manifest.json',
  '/splash-logo.png',
  '/splash-logo-dark.png',
  '/apple-touch-icon.png?v=6',
  '/icon-192.png?v=6',
];

/** Caps the number of entries kept in a cache (oldest out first), so meal photos can't grow it without limit. */
async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      // One failed file must not stop the worker from installing.
      .then((cache) => Promise.all(SHELL.map((url) => cache.add(url).catch(() => undefined))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith('fitlab-') && !KEEP.includes(n)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

function isStatic(url) {
  return url.pathname.startsWith('/_expo/static/')
    || url.pathname.startsWith('/assets/')
    || /\.(?:png|jpe?g|webp|gif|svg|ico|woff2?|ttf|otf)$/i.test(url.pathname);
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGES_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
      trim(PAGES_CACHE, 40);
    }
    return response;
  } catch {
    return (await cache.match(request, { ignoreSearch: true }))
      || (await caches.match('/', { ignoreSearch: true }))
      || new Response('FitLab non è raggiungibile. Controlla la connessione e riprova.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(STATIC_CACHE);
    cache.put(request, response.clone());
    trim(STATIC_CACHE, 400);
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/service-worker.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
  } else if (isStatic(url)) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(fetch(request).catch(() => caches.match(request).then((r) => r || Response.error())));
  }
});

self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data?.text() || '' }; }
  const title = payload.title || 'FitLab';
  event.waitUntil(self.registration.showNotification(title, {
    body: payload.body || 'Il tuo promemoria FitLab è pronto.',
    icon: '/apple-touch-icon.png?v=6',
    badge: '/apple-touch-icon.png?v=6',
    data: { url: payload.url || '/' },
    tag: payload.tag || 'fitlab-reminder',
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => client.url.startsWith(self.location.origin));
    if (existing) return existing.navigate(url).then(() => existing.focus());
    return self.clients.openWindow(url);
  }));
});
