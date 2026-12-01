/* 3PLUS service worker — تثبيت PWA + كاش للعمل دون اتصال */
const CACHE = "3plus-v2";
const CORE = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE)).catch(() => {}),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // واجهات API والبيانات: شبكة فقط (الداتا دائمًا طازجة)
  if (url.pathname.startsWith("/api/")) return;

  e.respondWith(
    caches.match(req).then((cached) => {
      // لا تعرض من الكاش إلا استجابة 200 سليمة — استجابة تحويل مخزّنة
      // (مثلاً "/" التي كانت تحوّل إلى /login) ترفضها Safari.
      const good = cached && cached.status === 200 ? cached : undefined;
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => good);
      // stale-while-revalidate: أعرض الكاش فورًا وحدّثه في الخلفية
      return good || network;
    }),
  );
});
