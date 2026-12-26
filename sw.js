// sw.js — OpenRilievo BIM v1.0.29 (EUPL-1.2)
// L’app in cache si apre subito. Gli altri percorsi consultano prima la rete.
const SCOPE_PATH = (self.registration && self.registration.scope) ? new URL(self.registration.scope).pathname : "/";
const SCOPE_TAG = SCOPE_PATH.replace(/[^a-zA-Z0-9_-]/g, "_") || "root";
const CACHE_PREFIX = `openrilievo-bim:${SCOPE_TAG}:`;
const CACHE_NAME = `${CACHE_PREFIX}v1.0.29-zip`;
const ASSETS = [
  "./",
  "./index.html",
  "./catalogo.html",
  "./candidatura.html",
  "./app.html",
  "./voice-offline.html",
  "./guida-strumenti.html",
  "./guida-offline.html",
  "./manifest.webmanifest",
  "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"
];
const ALLOWED_PATHS = new Set(ASSETS.map((a) => new URL(a, self.location.href).pathname));

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(ASSETS.map((a) => fetch(a, { cache: "no-cache" }).then((r) => {
        if(!r.ok)throw Error(a);
        return cache.put(a,r);
      }).catch(e=>{if(["./app.html","./guida-offline.html","./index.html"].includes(a))throw e;}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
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
  if(url.pathname===new URL("./app.html",self.location.href).pathname){
    const store=caches.open(CACHE_NAME);
    const cached=store.then(cache=>cache.match("./app.html"));
    const refresh=fetch("./app.html",{cache:"no-cache"}).then(async resp=>{
      if(resp.ok&&resp.type==="basic"&&!resp.redirected){
        const copy=resp.clone();
        await store.then(cache=>cache.put("./app.html",copy)).catch(()=>{});
      }
      return resp;
    }).catch(()=>null);
    event.waitUntil(refresh.then(()=>{}));
    event.respondWith(cached.then(async hit=>hit||await refresh||Response.error()));
    return;
  }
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
      if (url.pathname.endsWith("app.html")) return caches.match("./app.html");
      if (url.pathname === "/" || url.pathname.endsWith("/index.html")) return caches.match("./index.html");
      return caches.match("./guida-offline.html").then((off) => off ? new Response(off.body, {
        status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}
      }) : new Response(
        "<!DOCTYPE html><html lang='it'><meta charset='UTF-8'><title>Offline — OpenRilievo BIM</title><body style='font-family:sans-serif;padding:24px'><h1>Sei offline</h1><p>Questa pagina di documentazione non è ancora stata salvata in cache. <a href='./app.html'>Apri l'app offline</a>.</p></body></html>",
        { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
      ));
    }))
  );
});
