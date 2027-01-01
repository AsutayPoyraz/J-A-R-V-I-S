/* JARVIS PWA service worker (Faz 2).
   - Sayfalar ağ öncelikli, statik varlıklar cache-first.
   - /api ve /ws: asla önbelleklenmez (canlı veri); çevrimdışında başarısız olur,
     UI zaten offline durumuna düşer.
*/
const CACHE = 'jarvis-shell-v1';
const SHELL = ["/", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(SHELL.map(async (path) => (await c.match(path)) || c.add(new Request(path, { cache: 'reload' }))))).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") return;
  if (url.pathname.startsWith("/api") || url.pathname.startsWith("/ws")) return;

  // Sayfa kabuğunda önce ağ, çevrimdışında son önbellek.
   if (event.request.mode === 'navigate' && url.origin === self.location.origin) {
      event.respondWith(fetch(event.request, { cache: 'no-store' }).then(async (resp) => {
         if (resp.ok) await caches.open(CACHE).then((c) => c.put('/', resp.clone())).catch(() => {});
         return resp;
      }).catch(async () => (await caches.match('/')) || Response.error()));
      return;
   }
   // Statik varlıklar: cache-first, miss ise ağa düş ve önbelleğe yaz.
  event.respondWith(
    caches.match(event.request).then((hit) => {
      if (hit) return hit;
      return fetch(event.request)
        .then(async (resp) => {
          if (resp.ok && url.origin === self.location.origin) {
            await caches.open(CACHE).then((c) => c.put(event.request, resp.clone())).catch(() => {});
          }
          return resp;
        })
        .catch(() =>
          url.pathname === "/" ? caches.match("/") : Response.error()
        );
    })
  );
});
