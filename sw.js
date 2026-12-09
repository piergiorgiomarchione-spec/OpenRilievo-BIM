// sw.js — OpenRilievo BIM v1.60_2026 (EUPL-1.2)
// Service Worker cache-first 100% offline con isolamento per installazione/scope
const SCOPE_PATH = (self.registration && self.registration.scope) ? new URL(self.registration.scope).pathname : "/";
const SCOPE_TAG = SCOPE_PATH.replace(/[^a-zA-Z0-9_-]/g, "_") || "root";
const CACHE_PREFIX = `openrilievo-bim:${SCOPE_TAG}:`;
const CACHE_NAME = `${CACHE_PREFIX}v1.60_2026`;
const ASSETS = ["./", "./index.html", "./app.html", "./manifest.webmanifest", "./icons/icon.svg"];
const ALLOWED_PATHS = new Set(ASSETS.map((a) => new URL(a, self.location.href).pathname));

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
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
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).then((resp) => {
      if (resp && resp.status === 200 && resp.type === "basic" && (isStaticAsset || isNav)) {
        const copy = resp.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return resp;
    }).catch(() => {
      if (!isNav) return Response.error();
      return url.pathname.endsWith("app.html") ? caches.match("./app.html") : caches.match("./index.html");
    }))
  );
});
