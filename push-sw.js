// OEC Hub service worker: phone notifications (shows the messages the GitHub workflow sends through Firebase Cloud
// Messaging and opens the right page when one is tapped) and instant opening.
//
// Instant open: the site's code, styles and images are kept on the phone after the first visit, so the app opens
// from the phone instead of downloading them again. Every file the site changes gets a new ?v= number, so a kept
// copy is never out of date: a new version is simply a new file. League data is never kept here (scores, bets and
// the season files always come fresh from GitHub and the database), and the page itself is fetched fresh each time,
// falling back to the kept copy only when the connection is too slow or gone.
const CACHE = 'oec-files-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const DATA = /\/(season|archive|live|videos|moments|push-state|league-data|demo)\.json$/;
const FILES = /\.(js|css|png|jpg|jpeg|svg|webp|ico|woff2?)$/;
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  let u; try { u = new URL(r.url); } catch (err) { return; }
  const same = u.origin === self.location.origin;
  if (same && (DATA.test(u.pathname) || u.searchParams.has('t'))) return;
  if (u.searchParams.has('fresh')) return;   // a retry after a stalled load: straight from the network   // league data and freshness checks: always the network
  if (same && (r.mode === 'navigate' || /\.html$|\/$/.test(u.pathname))) { e.respondWith(pageFirst(r)); return; }
  // The site's own files with a version number, the Firebase code (its address includes its version) and fonts
  // never change at the same address, so they come straight from the phone once kept.
  const fixed = (same && FILES.test(u.pathname) && (u.searchParams.has('v') || /\.(png|jpg|jpeg|svg|webp|ico)$/.test(u.pathname)))
    || (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/'))
    || u.hostname === 'fonts.gstatic.com';
  if (fixed) { e.respondWith(keptFirst(r, same)); return; }
  if (u.hostname === 'fonts.googleapis.com') e.respondWith(keptFirst(r, false));
});
async function keptFirst(r, same) {
  const c = await caches.open(CACHE), hit = await c.match(r);
  if (hit) return hit;
  const res = await fetch(r);
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    (async () => {
      // One copy per file: when app.js?v=278 arrives, the kept app.js?v=277 is removed.
      if (same) { const p = new URL(r.url).pathname; for (const k of await c.keys()) { const ku = new URL(k.url); if (ku.pathname === p && ku.href !== r.url) await c.delete(k); } }
      await c.put(r, copy);
    })().catch(() => { });
  }
  return res;
}
async function pageFirst(r) {
  const c = await caches.open(CACHE), key = new URL(r.url); key.search = ''; key.hash = '';
  const kept = await c.match(key.href);
  const net = fetch(r).then(res => { if (res && res.ok) c.put(key.href, res.clone()).catch(() => { }); return res; });
  if (!kept) return net;
  // Fresh page if it arrives within 3 seconds; otherwise the kept one (it loads the same versioned files).
  return Promise.race([net.catch(() => kept), new Promise(ok => setTimeout(() => ok(kept), 3000))]);
}

self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (err) { p = { data: { body: e.data ? e.data.text() : '' } }; }
  const d = p.data || {}, n = p.notification || {};
  const title = d.title || n.title || 'OEC Hub';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || n.body || '',
    icon: 'icon-192.png',
    badge: 'badge-96.png',   // Android shows this in the status bar using only its see-through shape, so it's a white logo on clear
    tag: d.tag || undefined,
    data: { link: d.link || (p.fcmOptions && p.fcmOptions.link) || './index.html#home' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.link || './index.html#home', self.registration.scope).href;
  const u = new URL(url), hash = u.hash || '#home', ext = u.origin !== self.location.origin;
  e.waitUntil((async () => {
    if (ext) return self.clients.openWindow(url);   // e.g. YouTube
    // The site is already open (any page of it): bring it forward and tell it which page to show. Changing only
    // the #part doesn't always reload on iPhones, so the page itself switches over when it gets this message.
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const w = wins.find(c => c.url.startsWith(self.registration.scope)) || wins[0];
    if (w) {
      try { await w.focus(); } catch (err) { }
      w.postMessage({ type: 'oec-open', hash });
      return;
    }
    return self.clients.openWindow(url);   // not open: start it on that page
  })());
});
