/* 3PLUS service worker — تثبيت PWA + كاش للأصول الثابتة فقط.
 *
 * قاعدة مهمة: لا يُحفَظ في الكاش إلا ما له اسم ملف مبني على المحتوى
 * (‎/_next/static/‎ — ملفات JS/CSS بأسماء مشفّرة تتغير مع كل نشر).
 * صفحات HTML وطلبات RSC (‎?_rsc‎) والداتا تمر على الشبكة مباشرة،
 * لأن تخزينها في الكاش كان يعرض نسخًا قديمة بعد كل تحديث:
 * التعديلات والحالات والتقفيل كانت تظهر متأخرة أو لا تظهر أصلًا.
 */
const CACHE = "3plus-v4";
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
  // طلبات RSC (تحديث الصفحات بعد كل حفظ) والصفحات نفسها:
  // شبكة فقط — لا كاش إطلاقًا، حتى يظهر كل حفظ فورًا.
  if (url.searchParams.has("_rsc")) return;
  if (req.mode === "navigate") return;

  // الأصول الثابتة المبنية على المحتوى فقط: كاش أولًا، والشبكة
  // لتحديثه في الخلفية (أسماؤها تتغير مع كل نشر فلا تقدَم).
  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
  // أي طلب آخر لنفس النطاق: شبكة فقط.
});

// إشعارات التليفون (Web Push): تصل والتطبيق مقفول
self.addEventListener("push", (e) => {
  let data = {};
  try {
    data = e.data ? e.data.json() : {};
  } catch {
    data = { title: "3PLUS", body: e.data ? e.data.text() : "" };
  }
  const title = data.title || "3PLUS";
  e.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      dir: "rtl",
      lang: "ar",
      data: { url: data.url || "/shop/notifications" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/shop/notifications";
  e.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if ("focus" in client) {
            client.navigate(url).catch(() => {});
            return client.focus();
          }
        }
        return self.clients.openWindow(url);
      }),
  );
});
