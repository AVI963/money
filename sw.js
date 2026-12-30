const C = 'money-v47';
const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
const JSBARCODE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jsbarcode/3.11.6/JsBarcode.all.min.js';
const QRCODE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
const CDN_ASSETS = [XLSX_URL, JSBARCODE_URL, QRCODE_URL];

const CORE_ASSETS = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'layout.js',
  'imgcache.js',
  'vouchers.js',
  'shop.js',
  'car.js',
  'manifest.json'
];
const OPTIONAL_ASSETS = [
  'icon-192.png',
  'xlsx-worker.js',
  ...CDN_ASSETS
];

const SHARE_DB = 'my_money_share_db';
const SHARE_STORE = 'pending';

function openShareDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHARE_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(SHARE_STORE)) {
        req.result.createObjectStore(SHARE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveSharedPayload(payload) {
  const db = await openShareDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SHARE_STORE, 'readwrite');
    tx.objectStore(SHARE_STORE).put(payload, 'latest');
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

async function handleShareTarget(request) {
  try {
    const formData = await request.formData();
    const title = String(formData.get('title') || '');
    const text = String(formData.get('text') || '');
    const url = String(formData.get('url') || '');
    const rawFiles = [...formData.getAll('files'), ...formData.getAll('media')];
    const files = [];
    for (const f of rawFiles) {
      if (f && typeof f === 'object' && typeof f.arrayBuffer === 'function' && f.size > 0) {
        const buf = await f.arrayBuffer();
        files.push({
          name: f.name || 'shared',
          type: f.type || 'application/octet-stream',
          data: buf
        });
      }
    }
    await saveSharedPayload({ title, text, url, files, ts: Date.now() });
  } catch (err) {
    // Redirect cleanly back to app even if payload read failed
  }
  return Response.redirect(new URL('./?shared=1', self.location.href).href, 303);
}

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
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.origin === location.origin && url.searchParams.has('share-target')) {
    e.respondWith(handleShareTarget(e.request));
    return;
  }
  if (e.request.method !== 'GET') return;
  const isSameOrigin = url.origin === location.origin;
  const isAppAsset = isSameOrigin || CDN_ASSETS.includes(url.href);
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
