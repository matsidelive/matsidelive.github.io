// Minimal service worker: lets Chrome on Android offer "Install" for MatSide (Home Screen access, access.js).
// Network only: nothing is cached, so phones always get the live site.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
