const CACHE_NAME = 'mantiqatix-pwa-v15';
const APP_SCOPE_URL = self.registration.scope;
const appUrl = (path = '') => new URL(String(path).replace(/^\\/+/, ''), APP_SCOPE_URL).toString();
const OFFICIAL_LOGO_ICON = appUrl('assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png');
const API_PATH_PREFIX = new URL('api/', APP_SCOPE_URL).pathname;
const CORE_ASSETS = [
  appUrl(''),
  appUrl('index.html'),
  appUrl('manifest.json'),
  OFFICIAL_LOGO_ICON,
  appUrl('pwa-192x192.png'),
  appUrl('pwa-512x512.png'),
  appUrl('pwa-maskable-512x512.png'),
  appUrl('apple-touch-icon.png'),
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
      Promise.all(keys.filter((key) => key.startsWith('mantiqatix-pwa-') && key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin && url.pathname.startsWith(API_PATH_PREFIX)) return;

  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      // Only navigation requests may fall back to the cached app shell.
      // Returning index.html for a failed JS/CSS/image request causes MIME errors
      // and can leave the user with a blank screen.
      if (event.request.mode === 'navigate') {
        return (await caches.match(appUrl(''))) || Response.error();
      }
      return Response.error();
    })
  );
});

// Handle Web Push notifications and in-app smart sponsor push broadcasts.
self.addEventListener('push', (event) => {
  let payload = {
    title: 'MantiqatiX — عرض ممول ذكي',
    body: 'تم إطلاق عرض جديد لمستخدمي MantiqatiX.',
    icon: OFFICIAL_LOGO_ICON,
    badge: OFFICIAL_LOGO_ICON,
    data: {url: appUrl('')},
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {...payload, ...parsed};
    }
  } catch {
    // Keep the safe default payload when push data is malformed.
  }

  const notificationData = {...(payload.data || {})};
  notificationData.url = appUrl(notificationData.url || '');

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon ? appUrl(payload.icon) : OFFICIAL_LOGO_ICON,
      badge: payload.badge ? appUrl(payload.badge) : OFFICIAL_LOGO_ICON,
      dir: 'rtl',
      lang: 'ar',
      vibrate: [200, 100, 200],
      data: notificationData,
    })
  );
});

// Allow an authenticated client flow to request an in-app notification.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_SMART_SPONSOR_NOTIFICATION') {
    const {title, body, couponCode, targetUrl} = event.data.payload || {};
    self.registration.showNotification(title || 'عرض ذكي من MantiqatiX', {
      body: body || 'تم نشر عرض جديد.',
      icon: OFFICIAL_LOGO_ICON,
      badge: OFFICIAL_LOGO_ICON,
      dir: 'rtl',
      lang: 'ar',
      tag: `sponsor-push-${Date.now()}`,
      data: {url: appUrl(targetUrl || ''), couponCode},
    });
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || appUrl('');
  event.waitUntil(
    self.clients.matchAll({type: 'window', includeUncontrolled: true}).then((clientList) => {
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
