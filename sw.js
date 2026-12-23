/* 11SMD Analytics PWA service worker: app shell cache-first, data network-first, works offline with last data. */
const CACHE = "smd-v10";
const SHELL = ["./", "index.html", "app.css", "app.js", "insights-core.js", "insights-core.css", "manifest.json", "icons/apple-touch-icon-v4.png", "icons/icon-192-v4.png", "icons/logo-v4.png",
  "https://cdn.jsdelivr.net/npm/echarts@5.5.1/dist/echarts.min.js"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  const fresh = url.pathname.endsWith("mobile_data.json") || url.pathname.endsWith(".js") || url.pathname.endsWith(".css")
    || url.pathname.endsWith("/") || url.pathname.endsWith(".html");
  if (fresh && url.origin === location.origin) {  // network first, so each publish shows at once
    e.respondWith(fetch(e.request).then(r => {
      const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request.url.split("?")[0], copy)); return r;
    }).catch(() => caches.match(e.request.url.split("?")[0])));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok || r.type === "opaque") { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  })));
});
