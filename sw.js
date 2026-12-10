// sw.js — OpenRilievo BIM v1.0.2 (EUPL-1.2)
// Service Worker network-first con fallback 100% offline e isolamento per installazione/scope
const SCOPE_PATH = (self.registration && self.registration.scope) ? new URL(self.registration.scope).pathname : "/";
const SCOPE_TAG = SCOPE_PATH.replace(/[^a-zA-Z0-9_-]/g, "_") || "root";
const CACHE_PREFIX = `openrilievo-bim:${SCOPE_TAG}:`;
const CACHE_NAME = `${CACHE_PREFIX}v1.0.2-fix2`;
const ASSETS = ["./", "./index.html", "./app.html", "./manifest.webmanifest", "./icons/icon.svg"];
const ALLOWED_PATHS = new Set(ASSETS.map((a) => new URL(a, self.location.href).pathname));

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(ASSETS.map((a) => fetch(a, { cache: "no-cache" }).then((r) => (r && r.ok ? cache.put(a, r) : null)).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((k) => (k.startsWith(CACHE_PREFIX) || k.startsWith("openrilievo-bim-v")) && k !== CACHE_NAME)
        .map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  const isNav = event.request.mode === "navigate";
  const isStaticAsset = ALLOWED_PATHS.has(url.pathname);
  if (!isNav && !isStaticAsset) return;
  // Network-first: quando online mostra subito gli aggiornamenti e aggiorna la cache; offline usa la copia locale!
  event.respondWith(
    fetch(event.request, { cache: "no-cache" }).then((resp) => {
      if (resp && resp.status === 200 && resp.type === "basic" && (isStaticAsset || isNav)) {
        const copy = resp.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return resp;
    }).catch(() => caches.match(event.request).then((cached) => {
      if (cached) return cached;
      if (!isNav) return Response.error();
      return url.pathname.endsWith("app.html") ? caches.match("./app.html") : caches.match("./index.html");
    }))
  );
});
