/* Local cache for Drive images (goal covers, warranty covers).
   Images are downloaded once, downsized and kept in IndexedDB; later draws use an in-memory blob URL
   so nothing is fetched again unless the cover file id changes (a replaced cover has a new id). */
(function () {
  'use strict';
  var DB = 'mm-img', STORE = 'thumbs', MAX_ENTRIES = 400, MAX_DIM = 520;
  var mem = new Map();        // id -> blob: URL
  var pending = new Set();
  var queue = [], running = 0, MAX_PAR = 3;
  var db = null, isReady = false, failed = new Set();
  var observer = null;

  function openDb() {
    return new Promise(function (res) {
      try {
        var r = indexedDB.open(DB, 1);
        r.onupgradeneeded = function () { r.result.createObjectStore(STORE) };
        r.onsuccess = function () { res(r.result) };
        r.onerror = function () { res(null) };
        r.onblocked = function () { res(null) };
      } catch (e) { res(null) }
    });
  }

  var ready = (async function () {
    db = await openDb();
    if (db) {
      await new Promise(function (res) {
        try {
          var rq = db.transaction(STORE, 'readonly').objectStore(STORE).openCursor();
          rq.onsuccess = function () {
            var c = rq.result;
            if (c) { try { mem.set(c.key, URL.createObjectURL(c.value.blob)) } catch (e) { } c.continue(); } else res();
          };
          rq.onerror = function () { res() };
        } catch (e) { res() }
      });
    }
    isReady = true;
    hydrate();
    observeDom();
  })();

  function put(id, blob) {
    if (!db) return;
    try {
      var tx = db.transaction(STORE, 'readwrite'), os = tx.objectStore(STORE);
      os.put({ blob: blob, ts: Date.now() }, id);
      var cnt = os.count();
      cnt.onsuccess = function () {
        if (cnt.result <= MAX_ENTRIES) return;
        var all = [], cur = os.openCursor();
        cur.onsuccess = function () {
          var c = cur.result;
          if (c) { all.push({ k: c.key, ts: c.value.ts || 0 }); c.continue(); }
          else { all.sort(function (a, b) { return a.ts - b.ts }).slice(0, all.length - MAX_ENTRIES).forEach(function (x) { os.delete(x.k) }); }
        };
      };
    } catch (e) { }
  }

  function shrink(blob) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(blob), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h || Math.max(w, h) <= MAX_DIM) { resolve(blob); return; }
        var sc = MAX_DIM / Math.max(w, h), cv = document.createElement('canvas');
        cv.width = Math.round(w * sc); cv.height = Math.round(h * sc);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        cv.toBlob(function (b) { resolve(b || blob) }, 'image/jpeg', 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  async function download(id) {
    if (typeof driveFetchWithRetry !== 'function') throw new Error('no_drive');
    var base = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id);
    var blob = null;
    /* small server-side thumbnail first, original file as a fallback */
    try {
      var mres = await driveFetchWithRetry(base + '?fields=thumbnailLink&supportsAllDrives=true');
      if (mres.ok) {
        var j = await mres.json();
        if (j.thumbnailLink) {
          var tr = await fetch(j.thumbnailLink.replace(/=s\d+$/, '=s' + MAX_DIM));
          if (tr.ok) { var tb = await tr.blob(); if (tb && /^image\//.test(tb.type)) blob = tb; }
        }
      }
    } catch (e) { }
    if (!blob) {
      var res = await driveFetchWithRetry(base + '?alt=media&supportsAllDrives=true');
      if (!res.ok) throw new Error('http_' + res.status);
      var b = await res.blob();
      if (!b || !/^image\//.test(b.type)) throw new Error('not_image');
      blob = b;
    }
    return shrink(blob);
  }

  function pump() {
    while (running < MAX_PAR && queue.length) {
      (function (id) {
        running++;
        download(id).then(function (blob) {
          if (!blob) { failed.add(id); return; }
          put(id, blob);
          mem.set(id, URL.createObjectURL(blob));
          hydrate();
        }).catch(function () { failed.add(id) }).then(function () { pending.delete(id); running--; pump(); });
      })(queue.shift());
    }
  }

  function enqueue(id) {
    if (!id || pending.has(id) || failed.has(id) || mem.has(id)) return;
    pending.add(id); queue.push(id); pump();
  }

  function idFromSrc(src) {
    var s = String(src || '');
    var m = s.match(/(?:drive\.google\.com\/thumbnail\?(?:[^#]*&)?id=|\/d\/)([a-zA-Z0-9_-]{10,})/);
    return m ? m[1] : '';
  }

  /* swap network thumbnails for cached blobs and queue the rest for caching */
  function hydrate(root) {
    if (!isReady) return;
    var imgs = (root || document).querySelectorAll('img[src*="drive.google.com/thumbnail"], img[data-did]');
    Array.prototype.forEach.call(imgs, function (img) {
      var id = img.getAttribute('data-did') || idFromSrc(img.getAttribute('src'));
      if (!id) return;
      img.setAttribute('data-did', id);
      var u = mem.get(id);
      if (u && img.getAttribute('src') !== u) img.src = u;
      else if (!u && typeof token !== 'undefined' && token) enqueue(id);
    });
  }

  function observeDom() {
    if (observer || typeof MutationObserver === 'undefined' || !document.body) return;
    observer = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        if (mutations[i].addedNodes && mutations[i].addedNodes.length) {
          hydrate();
          break;
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  window.IMG = {
    url: function (id) { return mem.get(id) || '' },
    hydrate: hydrate,
    ready: ready,
    has: function (id) { return mem.has(id) },
    clear: function () {
      mem.forEach(function (u) { try { URL.revokeObjectURL(u) } catch (e) { } });
      mem.clear();
      try { if (db) db.transaction(STORE, 'readwrite').objectStore(STORE).clear(); } catch (e) { }
    }
  };
})();
