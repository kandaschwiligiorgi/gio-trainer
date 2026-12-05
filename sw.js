/* GIO-Trainer Service Worker: macht die App offline nutzbar */
const CACHE = "gio-trainer-v3.3.2";
const FILES = [
  "./", "index.html", "manifest.webmanifest", "css/app.css",
  "js/data.js", "js/i18n.js", "js/i18n-texte.js", "js/store.js", "js/charts.js", "js/muscles.js", "js/anim.js", "js/foodai.js", "js/health.js", "js/app.js",
  "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
];
// cache: "reload" umgeht den 10-Minuten-Zwischenspeicher von GitHub, damit Updates sofort ankommen
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Erst Netz (immer frisch), bei Offline aus dem Cache
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.includes("/videos/")) return; // Videos direkt vom Netz (Teil-Anfragen)
  e.respondWith(
    fetch(req, { cache: "no-cache" }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })
      .then(hit => hit || (req.mode === "navigate" ? caches.match("index.html") : undefined)))
  );
});
