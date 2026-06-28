const CACHE_NAME = "fitfinance-digital-v1";
const ASSETS_TO_CACHE = ["./", "./index.html", "./app.js", "./manifest.json"];

// Pemasangan Service Worker dan Caching Berkas Utama
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    }),
  );
});

// Aktivasi dan Pembersihan Cache Lama jika ada Pembaruan Versi
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        }),
      );
    }),
  );
});

// Strategi Pengambilan Data: Cache First untuk Aset Lokal, Lewatkan untuk Endpoint API Google
self.addEventListener("fetch", (event) => {
  if (
    event.request.method === "GET" &&
    !event.request.url.includes("script.google.com")
  ) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        return cachedResponse || fetch(event.request);
      }),
    );
  }
});
