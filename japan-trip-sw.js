'use strict';
const CACHE = 'japan-trip-3045a7fd519a92';
const ASSETS = ['./japan-trip.html', './japan-trip.webmanifest', './japan-trip-192.png', './japan-trip-512.png'];
const PAGE = new URL('./japan-trip.html', self.location).href;
async function saveAll() {
  const cache = await caches.open(CACHE);
  // Only signal readiness after every resource has been stored successfully.
  await cache.addAll(ASSETS.map(path => new Request(new URL(path, self.location), { cache: 'reload' })));
}
async function isReady() {
  const cache = await caches.open(CACHE);
  return (await Promise.all(ASSETS.map(path => cache.match(new URL(path, self.location).href)))).every(Boolean);
}
self.addEventListener('install', event => {
  event.waitUntil(saveAll().then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('japan-trip-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (!['SAVE_OFFLINE', 'CHECK_OFFLINE'].includes(event.data?.type)) return;
  event.waitUntil((async () => {
    try {
      if (event.data.type === 'SAVE_OFFLINE') await saveAll();
      event.ports[0]?.postMessage({ ready: await isReady(), version: CACHE });
    } catch (error) { event.ports[0]?.postMessage({ error: 'Could not save complete offline copy' }); }
  })());
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname === new URL(PAGE).pathname) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(event.request, { signal: controller.signal });
        if (!response.ok) throw new Error('Unavailable');
        await cache.put(PAGE, response.clone());
        return response;
      } catch (error) {
        return await cache.match(PAGE) || new Response('Connect to the internet once to save the Japan guide.', {
          status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      } finally { clearTimeout(timer); }
    })());
  } else if (ASSETS.some(path => new URL(path, self.location).pathname === url.pathname)) {
    event.respondWith(caches.open(CACHE).then(async cache => await cache.match(url.origin + url.pathname) || fetch(event.request)));
  }
});
