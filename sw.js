// Service worker: lets Chrome on Android offer "Install" for MatSide (Home Screen access, access.js), and shows MatSide LIVE alerts
// sent by the Mac (notify.js, tools/matside_alerts.py; Neil, 2026-12-09). Network only: nothing is cached, so phones always get the live site.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'MatSide LIVE', { body: d.body || '', icon: 'img/icon-192.png', badge: 'img/icon-192.png', tag: d.tag || undefined, data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => { // opens the event the alert is about
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    // iPhone ignores navigate() on an open app (Neil's test, 2026-12-09: the alert opened My Events), so the open app is told where to go as well
    for (const c of list) if ('focus' in c) { try { c.postMessage({ go: url }); } catch (x) {} c.navigate ? c.navigate(url).catch(() => {}) : 0; return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
// Test (Neil, 2026-12-09: can the app tell which alerts were seen?): note each alert closed or tapped, read by the #ntest screen
const note = (k, n) => caches.open('msl-seen').then(c => c.put('/' + k + '/' + encodeURIComponent((n && n.tag) || '') + '/' + Date.now(), new Response('1'))).catch(() => {});
self.addEventListener('notificationclose', e => e.waitUntil(note('closed', e.notification)));
self.addEventListener('notificationclick', e => e.waitUntil(note('tapped', e.notification)));
