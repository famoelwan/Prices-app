const CACHE_NAME = "search-hud-pwa-v3.4.1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./categories.html",
  "./projects.html",
  "./admin.html",
  "./tv.html",
  "./offline.html",
  "./manifest.json",
  "./pwa-tv-bridge.js",
  "./icons/icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS).catch((err) => {
        console.warn("[SW] بعض الملفات لم تُخزن مسبقاً:", err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // استثناء طلبات Firebase و YouTube API من التخزين المباشر
  const isDynamic =
    url.hostname.includes("firestore.googleapis.com") ||
    url.hostname.includes("identitytoolkit.googleapis.com") ||
    url.hostname.includes("youtube.com") ||
    url.hostname.includes("googleapis.com") ||
    url.hostname.includes("gstatic.com");

  if (isDynamic) {
    event.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }

  // استراتيجية Network-First مع Fallback للكاش ثم صفحة offline
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.mode === "navigate") {
          return caches.match("./offline.html");
        }
        return new Response("Offline", { status: 503, statusText: "Offline" });
      })
  );
});