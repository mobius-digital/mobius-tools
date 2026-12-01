/* Locus as a phone app (2026-10-10): the offline shell.
 *
 * Scope /profit/. Only the app's own files are cached; every number comes from the workers live and is never
 * cached here (those are other origins, and a cached number would be a wrong number).
 *   - Opening Locus (a navigation): the network first, so a deploy shows at once; offline = the last copy of the
 *     page, or offline.html when there is none yet.
 *   - The app's files (scripts, styles, icons, fonts, the mark): the cached copy at once, refreshed behind.
 *     Every script tag carries ?v=, so a new version is a new URL and never waits on the old copy.
 *   - Anything else (the API, Meta and Triple Whale images, POSTs): straight to the network, untouched.
 * Bump VERSION to drop every old copy. */
const VERSION = 'locus-v5';   /* v5 (2026-11-29): v6 files are no longer cached here either */ /* v4 (2026-11-26): v5 files are no longer cached here (a deploy showed the old screens) */
//   /* v3 (2026-10-21): the manifest gained share_target (Save to Locus) */ //   /* v2 (2026-10-11): the bead icons from logo/locus/icons replace the Mobius mark */
const SHELL = ['./', './index.html', './offline.html', './manifest.webmanifest', '../logo/locus/icons/icon-192.png', '../logo/locus/icons/icon-512.png', '../mobius.css'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const sameOrigin = u => u.origin === self.location.origin;
const isAsset = u => sameOrigin(u) && !u.pathname.startsWith('/profit/v5/') && !u.pathname.startsWith('/profit/v6/') && /\.(js|css|png|svg|webp|jpg|ico|woff2?|webmanifest|gif)$/i.test(u.pathname);
const isFont = u => u.origin === 'https://fonts.googleapis.com' || u.origin === 'https://fonts.gstatic.com';
/* v5 and v6 are their own apps under this scope: their pages go straight to the network, so an offline v6 address never
   gets the old app's cached index.html (whose relative scripts 404 under /profit/v6/). */
const ownApp = u => u.pathname.startsWith('/profit/v5/') || u.pathname.startsWith('/profit/v6/');

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (req.mode === 'navigate' && sameOrigin(u) && u.pathname.startsWith('/profit/') && !ownApp(u)) {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok && (u.pathname === '/profit/' || u.pathname === '/profit/index.html')) {
          const c = await caches.open(VERSION); c.put('./index.html', res.clone()).catch(() => {});
        }
        return res;
      } catch {
        const c = await caches.open(VERSION);
        return (await c.match('./index.html')) || (await c.match('./offline.html')) || new Response('You are offline.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
      }
    })());
    return;
  }
  if (isAsset(u) || isFont(u)) {
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      const hit = await c.match(req);
      const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()).catch(() => {}); return res; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      return (await net) || new Response('', { status: 504 });
    })());
  }
});
