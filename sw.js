// Service worker: lets Chrome on Android offer "Install" for MatSideLIVE (Home Screen access, access.js), and shows MatSideLIVE alerts
// sent by the Mac (notify.js, tools/matside_alerts.py; Neil, 2026-12-09). Network only: nothing is cached, so phones always get the live site.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
// the start page always comes fresh from the site, never the phone's 10-minute copy, so a change is there the next time the app opens (Neil's alert test, 2026-12-09)
self.addEventListener('fetch', e => { if (e.request.mode === 'navigate') e.respondWith(fetch(e.request, { cache: 'no-store' }).catch(() => fetch(e.request))); });
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  // each alert is also kept for the app's Alerts list (Neil, 2026-12-09); id = its tag, read = no longer in Notification Center
  const at = d.at || Date.now(), id = d.tag || ('a' + at), rec = { id, body: d.body || '', url: d.url || './', ev: d.ev || '', typ: d.typ || '', at };
  e.waitUntil(self.registration.showNotification(d.title || 'MatSideLIVE', { body: d.body || '', icon: 'img/icon-192.png', badge: 'img/icon-192.png', tag: id, data: rec })
    .then(() => caches.open('msl-alerts')).then(c => c.put('/a/' + encodeURIComponent(id), new Response(JSON.stringify(rec)))).catch(() => {})
    .then(syncBadge).then(() => self.clients.matchAll({ type: 'window' })).then(l => l.forEach(c => c.postMessage({ alerts: 1 }))).catch(() => {}));
});
// Icon badge = MatSideLIVE alerts still in Notification Center (Neil, 2026-12-09: "Keep the number of unread notifications"); tapped or cleared ones drop off
function syncBadge() { return self.registration.getNotifications().then(l => l.length ? self.navigator.setAppBadge?.(l.length) : self.navigator.clearAppBadge?.()).catch(() => {}); }
self.addEventListener('notificationclose', e => e.waitUntil(syncBadge()));

// Tapping an alert opens its page. iPhone starts a closed app at its home page and drops the alert's page (Neil's test, 2026-12-09), so the
// page is left in cache msl-go and in this worker's memory FIRST, and only then is the app opened or focused; before 2026-12-09 5 PM these ran
// side by side and a fast app start found nothing and showed My Events (Neil: "Clicking that link on iOS notification took me to the main menu").
let LASTGO = null;
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const raw = e.notification.data && e.notification.data.url, url = new URL(raw || './', self.registration.scope).href;
  if (raw) LASTGO = { url: raw, at: Date.now() };
  e.waitUntil((raw ? caches.open('msl-go').then(c => c.put('/go', new Response(JSON.stringify(LASTGO)))).catch(() => {}) : Promise.resolve())
    .then(syncBadge)
    .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
    .then(list => {
      // iPhone ignores navigate() on an open app, so the open app is told where to go as well
      for (const c of list) if ('focus' in c) { try { c.postMessage({ go: url }); } catch (x) {} c.navigate ? c.navigate(url).catch(() => {}) : 0; return c.focus(); }
      return self.clients.openWindow(url);
    }));
});
// the app asks as it starts, in case the cache note isn't readable yet
self.addEventListener('message', e => { if (e.data && e.data.q === 'go' && e.source) { e.source.postMessage({ lastgo: LASTGO }); if (LASTGO && Date.now() - LASTGO.at > 5000) LASTGO = null; } });
