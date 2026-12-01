const CACHE_NAME = 'mantiqatix-pwa-v13';
const OFFICIAL_LOGO_ICON = '/assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  OFFICIAL_LOGO_ICON,
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/')) return;
  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match(event.request).then((res) => res || caches.match('/'))
    )
  );
});

// Handle Web Push notifications & in-app smart sponsor push broadcasts on Android/Desktop PWA
self.addEventListener('push', (event) => {
  let payload = {
    title: 'MantiqatiX — عرض ممول ذكي 🔥',
    body: 'تم إطلاق عرض خصم حصري جديد لمستخدمي تطبيق الأندرويد.',
    icon: OFFICIAL_LOGO_ICON,
    badge: OFFICIAL_LOGO_ICON,
    data: { url: '/' },
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    // fallback to default payload
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || OFFICIAL_LOGO_ICON,
      badge: payload.badge || OFFICIAL_LOGO_ICON,
      dir: 'rtl',
      lang: 'ar',
      vibrate: [200, 100, 200],
      data: payload.data || { url: '/' },
    })
  );
});

// Allow immediate triggering from client via postMessage for smart sponsor notifications
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_SMART_SPONSOR_NOTIFICATION') {
    const { title, body, couponCode, targetUrl } = event.data.payload || {};
    self.registration.showNotification(title || 'عرض ذكي من MantiqatiX 🔥', {
      body: body || 'احجز الآن واستفد من خصم خاص لمستخدمي تطبيق الأندرويد.',
      icon: OFFICIAL_LOGO_ICON,
      badge: OFFICIAL_LOGO_ICON,
      dir: 'rtl',
      lang: 'ar',
      tag: `sponsor-push-${Date.now()}`,
      data: { url: targetUrl || '/', couponCode },
    });
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
