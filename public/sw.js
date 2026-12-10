const CACHE = 'mytask';
const MAX_ENTRIES = 60;

const linked = (text, pattern, base) => [...text.matchAll(pattern)].map((m) => new URL(m[1], base).href);

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const response = await fetch('./', { cache: 'reload' });
      if (!response.ok) return;
      const html = await response.clone().text();
      const cache = await caches.open(CACHE);
      await cache.put('./', response);
      const assets = linked(html, /(?:src|href)="(\.\/[^"]+)"/g, location.href);
      await cache.addAll(assets);
      for (const css of assets.filter((url) => url.endsWith('.css'))) {
        const text = await (await cache.match(css)).text();
        await cache.addAll(linked(text, /url\((\.\/[^)]+)\)/g, css));
      }
    })().catch(() => {}),
  );
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

async function keep(request, response) {
  if (!response.ok) return;
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
  const keys = await cache.keys();
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES))) await cache.delete(old);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          event.waitUntil(keep(request, response.clone()));
          return response;
        })
        .catch(
          async () =>
            (await caches.match(request, { ignoreVary: true })) ??
            (await caches.match('./', { ignoreVary: true })) ??
            Response.error(),
        ),
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreVary: true }).then(
      (hit) =>
        hit ??
        fetch(request).then((response) => {
          event.waitUntil(keep(request, response.clone()));
          return response;
        }),
    ),
  );
});
