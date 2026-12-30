const C = 'money-v44';
const CORE_ASSETS = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'layout.js',
  'imgcache.js',
  'vouchers.js',
  'shop.js',
  'manifest.json'
];
const OPTIONAL_ASSETS = [
  'icon-192.png',
  'xlsx-worker.js',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'
];
const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(C).then(async c => {
      await Promise.allSettled(CORE_ASSETS.map(u => c.add(u)));
      await Promise.allSettled(OPTIONAL_ASSETS.map(u => c.add(u)));
    })
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))
      .then(() => clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const isSameOrigin = url.origin === location.origin;
  const isAppAsset = isSameOrigin || url.href === XLSX_URL;
  if (!isAppAsset) return;

  if (isSameOrigin) {
    e.respondWith((async () => {
      try {
        // network-first, but fall back to cache if the network is slow (flaky connections)
        const res = await Promise.race([
          fetch(e.request, { cache: 'no-cache' }),
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))
        ]);
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(C).then(c => c.put(e.request, clone)).catch(() => {});
        }
        return res;
      } catch (err) {
        const m = await caches.match(e.request, { ignoreSearch: true })
          || (e.request.mode === 'navigate' ? await caches.match('index.html') : null);
        if (m) return m;
        throw err;
      }
    })());
    return;
  }

  e.respondWith(
    caches.match(e.request).then(cached => {
      const netFetch = fetch(e.request).then(res => {
        if (res && (res.status === 200 || res.type === 'opaque')) {
          const clone = res.clone();
          caches.open(C).then(c => c.put(e.request, clone));
        }
        return res;
      });
      if (cached) {
        netFetch.catch(() => {});
        return cached;
      }
      return netFetch;
    })
  );
});
