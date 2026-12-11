const CACHE = "retro-rivals-pixel-v5-1";
const FILES = [
  "./",
  "./index.html",
  "./styles.css?v=5.1",
  "./playbook.js?v=5.1",
  "./stadium.js?v=5.1",
  "./game.js?v=5.1",
  "./manifest.webmanifest",
  "./rivals-pixel.ttf",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("retro-rivals-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    new URL(e.request.url).origin !== self.location.origin
  )
    return;
  if (["localhost", "127.0.0.1", "[::1]"].includes(self.location.hostname)) {
    e.respondWith(fetch(e.request));
    return;
  }
  if (e.request.mode === "navigate")
    e.respondWith(
      fetch(e.request)
        .then((r) => {
          if (r.ok) {
            const copy = r.clone();
            caches.open(CACHE).then((c) => c.put("./index.html", copy));
          }
          return r;
        })
        .catch(() => caches.match("./index.html")),
    );
  else
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
