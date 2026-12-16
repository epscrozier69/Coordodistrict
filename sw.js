importScripts("./version.js");
const CACHE_VERSION = "coordodistrict-" + (self.APP_VERSION || "v3");
const PRECACHE_URLS = [
  "./coordodistrict.html",
  "./version.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
  "./vendor/exceljs.min.js",
  "./vendor/leaflet.css",
  "./vendor/leaflet.js",
  "./vendor/images/marker-icon.png",
  "./vendor/images/marker-icon-2x.png",
  "./vendor/images/marker-shadow.png",
  "./vendor/images/layers.png",
  "./vendor/images/layers-2x.png"
];

self.addEventListener("install", (event) => {
  // { cache: "reload" } ci-dessous : sans ça, ces requêtes peuvent être
  // servies par le cache HTTP du navigateur (ex: GitHub Pages renvoie un
  // Cache-Control de plusieurs minutes) au lieu d'aller chercher la version
  // tout juste publiée — ce qui a déjà bloqué une mise à jour (incident du
  // 2026-12-16 : nouvelle version de sw.js bien détectée et installée, mais
  // avec un contenu encore ancien pré-mis en cache).
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) =>
      Promise.all(PRECACHE_URLS.map((u) =>
        fetch(u, { cache: "reload" }).then((r) => r.ok && cache.put(u, r)).catch(() => {})))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('coordodistrict-') && k !== CACHE_VERSION).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // ne jamais intercepter d'autres origines

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req, { cache: "no-store" })
        .then((res) => {
          caches.open(CACHE_VERSION).then((cache) => cache.put(req, res.clone()));
          return res;
        })
        .catch(() =>
          caches.open(CACHE_VERSION).then((cache) =>
            cache.match(req, { ignoreVary: true, ignoreSearch: true }).then(
              (cached) => cached || cache.match("./coordodistrict.html", { ignoreVary: true })
            )
          )
        )
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_VERSION).then((cache) =>
      cache.match(req, { ignoreVary: true }).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});
