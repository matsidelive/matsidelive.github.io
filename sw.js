// Service worker: lets Chrome on Android offer "Install" for MatSideLIVE (Home Screen access, access.js), and shows MatSideLIVE alerts
// sent by the Mac (notify.js, tools/matside_alerts.py; Neil, 2026-12-09), and keeps a copy of the app so it opens with no signal.
// Network first, always: with a signal phones get the live site exactly as before; the copy (cache msl-shell) is used only when the network fails
// (Neil, 2026-12-17: open MatSideLIVE in a gym with no signal and see what it last had; the data side is flo.js msl-data).
const SHELL = 'msl-shell', HOME = new URL('./', self.registration.scope).href;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim().then(() => fetch(HOME, { cache: 'no-store' })).then(keepShell).catch(() => {})));
// the start page and every file it names (app.js?v=…, app.css?v=…, logo) are kept; copies of older versions are dropped
async function keepShell(res) {
  if (!res || !res.ok) return;
  const html = await res.clone().text(), c = await caches.open(SHELL);
  await c.put(HOME, res);
  const want = new Set([...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => new URL(m[1], HOME).href));
  // files of this version that the page doesn't name and a phone fetched later stay too (team.js and team.css: only phones with DC Wrestling load them)
  const cur = (html.match(/app\.js(\?v=\d+)"/) || [])[1]; if (cur) for (const q of await c.keys()) if (q.url.endsWith(cur)) want.add(q.url);
  for (const u of want) if (!(await c.match(u))) await fetch(u).then(r => r.ok && c.put(u, r)).catch(() => {});
  // the heading font (Barlow Condensed) too: without it the phone falls back to a wider font offline and labels run off the edge (Neil's iPhone, 2026-12-17)
  for (const [, f] of html.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/[^"]+)"/g)) {
    const u = f.replace(/&amp;/g, '&'); const r = await fetch(u).catch(() => null); if (!r || !r.ok) continue;
    const css = await r.clone().text(); await c.put(u, r);
    for (const [, w] of css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)) if (!(await c.match(w))) await fetch(w).then(x => x.ok && c.put(w, x)).catch(() => {});
  }
  // the Black and orange sheet (theme.js) is fetched only by a device that uses it, so the start page doesn't name it: this version's copy is kept like the rest
  const bk = new Set([...want].filter(u => /\/app\.css\?v=/.test(u)).map(u => u.replace('/app.css?v=', '/app-bk.css?v=')));
  for (const q of await c.keys()) if ((/\?v=/.test(q.url) && !want.has(q.url) && !bk.has(q.url)) || /[?&](fresh|vc)=/.test(q.url)) await c.delete(q); // older ?v= copies, and the self-update checks cached before 2026-12-22
}
const keepable = u => (u.origin === self.location.origin && !u.pathname.includes('/replay/')) || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
self.addEventListener('fetch', e => {
  const r = e.request;
  // the start page always comes fresh from the site, never the phone's 10-minute copy, so a change is there the next time the app opens (Neil's alert test, 2026-12-09)
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r, { cache: 'no-store' }).then(res => { if (res.ok && new URL(r.url).origin === self.location.origin) e.waitUntil(keepShell(res.clone()).catch(() => {})); return res; })
      .catch(() => fetch(r)).catch(() => caches.open(SHELL).then(c => c.match(HOME)).then(x => x || Response.error())));
    return;
  }
  if (r.method !== 'GET' || r.cache === 'no-store') return; // the app's own freshness checks (?fresh=, ?vc=) never go in the cache: each had a unique URL and msl-shell grew ~480 entries a day (audit 2026-12-22)
  const u = new URL(r.url); if (!keepable(u)) return;
  e.respondWith(fetch(r).then(res => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); e.waitUntil(caches.open(SHELL).then(c => c.put(r, cp)).catch(() => {})); } return res; })
    .catch(() => caches.open(SHELL).then(c => c.match(r, /\?v=/.test(u.search) ? {} : { ignoreSearch: true })).then(x => x || Response.error())));
});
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
