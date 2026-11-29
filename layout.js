/* Tile layout engine: long-press to rearrange, drag to move, pick a size per card.
   Containers:  [data-tgrid="key"]  -> tiles [data-tid="id"] (optional data-tsz="2x1")
                [data-tglist="key"] -> rows  [data-tid="id"] (drag only, saved via TG.hooks[key].onOrder)
   Layout is stored per grid in localStorage under "tg_<key>" as {o:[ids], s:{id:size}}. */
(function () {
  'use strict';
  var SIZES = ['1x1', '2x1', '1x2', '2x2'];
  var SZ_LBL = { '1x1': 'ריבוע קטן', '2x1': 'מלבן רחב', '1x2': 'מלבן גבוה', '2x2': 'ריבוע גדול' };
  var mq = window.matchMedia ? window.matchMedia('(min-width:900px)') : { matches: true };
  var editKey = '';
  var st = null;            // active press / drag state
  var suppressClickUntil = 0;
  var hooks = {};           // key -> { onOrder(ids), orderOk(), onReset() }

  function lsGet(k) { try { return localStorage.getItem(k) } catch (e) { return null } }
  function lsSet(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch (e) { } }
  function load(key) {
    try {
      var v = JSON.parse(lsGet('tg_' + key) || 'null');
      if (v && typeof v === 'object') return { o: Array.isArray(v.o) ? v.o : null, s: v.s && typeof v.s === 'object' ? v.s : {} };
    } catch (e) { }
    return { o: null, s: {} };
  }
  function save(key, lay) { lsSet('tg_' + key, JSON.stringify(lay)); }
  function tilesOf(g) { return Array.prototype.filter.call(g.children, function (c) { return c.hasAttribute('data-tid') }); }
  function sizeOn(g) { return g.getAttribute('data-tgsize') === 'always' || mq.matches; }
  function keyOf(g) { return g.getAttribute('data-tgrid') || g.getAttribute('data-tglist') || ''; }
  function isRtl(el) { return getComputedStyle(el).direction === 'rtl'; }

  function flip(tiles, mutate, skip) {
    var before = new Map();
    tiles.forEach(function (t) { before.set(t, t.getBoundingClientRect()) });
    mutate();
    tiles.forEach(function (t) {
      if (t === skip || !t.animate) return;
      var a = before.get(t), b = t.getBoundingClientRect();
      var dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      t.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 190, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }

  function ctlHtml(cur) {
    return '<div class="tg-ctl" role="group" aria-label="גודל כרטיס">' + SIZES.map(function (s) {
      return '<button type="button" class="tg-sz' + (s === cur ? ' on' : '') + '" data-tg-sz="' + s + '" title="' + SZ_LBL[s] + '" aria-label="' + SZ_LBL[s] + '"><i class="tg-ico tg-ico-' + s + '"></i></button>';
    }).join('') + '</div>';
  }

  function buildBar(g, key, editing) {
    var bar = document.createElement('div');
    bar.className = 'tg-bar';
    bar.setAttribute('data-tgbar', key);
    var hint = editing
      ? (sizeOn(g) ? 'גרור כרטיס כדי להזיז · בחר גודל בתחתית כל כרטיס' : 'גרור כרטיס כדי להזיז אותו')
      : 'לחיצה ארוכה על כרטיס מאפשרת להזיז אותו';
    bar.innerHTML = '<span class="lb">' + hint + '</span><div class="tg-bar-btns">' +
      (editing ? '<button type="button" class="chip2" data-tg-reset="' + key + '">איפוס</button>' : '') +
      '<button type="button" class="chip2' + (editing ? ' on' : '') + '" data-tg-toggle="' + key + '">' + (editing ? 'סיום ✓' : 'סידור כרטיסים ✎') + '</button></div>';
    return bar;
  }

  function apply() {
    var grids = Array.prototype.slice.call(document.querySelectorAll('[data-tgrid]'));
    var lists = Array.prototype.slice.call(document.querySelectorAll('[data-tglist]'));
    if (editKey && !grids.some(function (g) { return keyOf(g) === editKey })) editKey = '';
    grids.forEach(function (g) {
      var key = keyOf(g), lay = load(key), h = hooks[key] || {};
      var tiles = tilesOf(g);
      if (lay.o && (!h.orderOk || h.orderOk())) {
        var pos = function (id) { var k = lay.o.indexOf(id); return k < 0 ? 1e9 : k };
        tiles.map(function (t, i) { return { t: t, i: i, p: pos(t.getAttribute('data-tid')) } })
          .sort(function (a, b) { return a.p - b.p || a.i - b.i })
          .forEach(function (x) { g.appendChild(x.t) });
        tiles = tilesOf(g);
      }
      var on = sizeOn(g), editing = editKey === key;
      g.classList.toggle('tg-on', on);
      g.classList.toggle('tg-edit', editing);
      tiles.forEach(function (t) {
        var id = t.getAttribute('data-tid');
        t.classList.add('tg-tile');
        if (on) t.setAttribute('data-sz', lay.s[id] && SIZES.indexOf(lay.s[id]) >= 0 ? lay.s[id] : (t.getAttribute('data-tsz') || '1x1'));
        else t.removeAttribute('data-sz');
        var ctl = t.querySelector(':scope > .tg-ctl');
        if (editing && on) {
          if (!ctl) t.insertAdjacentHTML('beforeend', ctlHtml(t.getAttribute('data-sz')));
          else Array.prototype.forEach.call(ctl.querySelectorAll('.tg-sz'), function (b) { b.classList.toggle('on', b.getAttribute('data-tg-sz') === t.getAttribute('data-sz')) });
        } else if (ctl) ctl.remove();
      });
      var prev = g.previousElementSibling;
      if (prev && prev.classList.contains('tg-bar')) prev.remove();
      if (tiles.length) g.insertAdjacentElement('beforebegin', buildBar(g, key, editing));
    });
    lists.forEach(function (l) {
      tilesOf(l).forEach(function (t) { t.classList.add('tg-tile', 'tg-row') });
      l.classList.add('tg-list');
    });
  }

  function setEdit(key) {
    editKey = key || '';
    apply();
  }

  /* ---------- drag ---------- */
  function cancelPress() {
    if (!st) return;
    clearTimeout(st.timer);
    if (st.active) endDrag(true);
    st = null;
  }

  function activate() {
    if (!st || st.active) return;
    var g = st.grid, key = keyOf(g);
    if (g.hasAttribute('data-tgrid') && editKey !== key) setEdit(key);
    st.active = true;
    try { navigator.vibrate && navigator.vibrate(12) } catch (e) { }
    var r = st.tile.getBoundingClientRect();
    var wrap = document.createElement('div');
    wrap.className = (g.className + ' tg-ghost-wrap').replace(/\btg-edit\b/, '');
    wrap.style.cssText = 'position:fixed;z-index:99999;pointer-events:none;display:block;margin:0;padding:0;background:none;border:0;box-shadow:none;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;';
    var gh = st.tile.cloneNode(true);
    gh.removeAttribute('data-tid');
    gh.classList.add('tg-ghost');
    gh.style.cssText = 'width:100%;height:100%;margin:0;';
    var c = gh.querySelector('.tg-ctl'); if (c) c.remove();
    wrap.appendChild(gh);
    document.body.appendChild(wrap);
    st.ghost = wrap;
    st.offX = st.x - r.left; st.offY = st.y - r.top;
    st.tile.classList.add('tg-ph');
    document.documentElement.classList.add('tg-dragging');
    loop();
  }

  function pickTarget(x, y) {
    var g = st.grid, tiles = tilesOf(g).filter(function (t) { return t !== st.tile });
    var hit = null, best = 1e12;
    for (var i = 0; i < tiles.length; i++) {
      var r = tiles[i].getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return tiles[i];
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2, d = (cx - x) * (cx - x) + (cy - y) * (cy - y);
      if (d < best) { best = d; hit = tiles[i] }
    }
    var gr = g.getBoundingClientRect();
    if (x >= gr.left - 20 && x <= gr.right + 20 && y >= gr.top - 20 && y <= gr.bottom + 20) return hit;
    return null;
  }

  function moveOver(x, y) {
    if (!st || !st.active) return;
    st.ghost.style.left = (x - st.offX) + 'px';
    st.ghost.style.top = (y - st.offY) + 'px';
    var now = Date.now();
    if (now - st.lastMove < 140) return;
    var t = pickTarget(x, y);
    if (!t) return;
    var g = st.grid, tiles = tilesOf(g);
    var di = tiles.indexOf(st.tile), ti = tiles.indexOf(t);
    if (di < 0 || ti < 0 || di === ti) return;
    var r = t.getBoundingClientRect();
    /* require the pointer to be well inside the target to avoid flip-flopping between neighbours */
    var inX = Math.abs(x - (r.left + r.width / 2)) <= r.width * 0.36, inY = Math.abs(y - (r.top + r.height / 2)) <= r.height * 0.36;
    if (!(inX && inY) && !(di === tiles.length - 1 || ti === tiles.length - 1)) return;
    st.lastMove = now;
    flip(tiles, function () { if (di < ti) t.after(st.tile); else t.before(st.tile); }, st.tile);
  }

  function loop() {
    if (!st || !st.active) return;
    var y = st.y, vh = window.innerHeight, edge = 90, dy = 0;
    if (y < edge) dy = -Math.ceil((edge - y) / 6);
    else if (y > vh - edge) dy = Math.ceil((y - (vh - edge)) / 6);
    if (dy) { window.scrollBy(0, dy); moveOver(st.x, st.y); }
    st.raf = requestAnimationFrame(loop);
  }

  function endDrag(abort) {
    if (!st || !st.active) return;
    cancelAnimationFrame(st.raf);
    var g = st.grid, key = keyOf(g), tile = st.tile;
    var gh = st.ghost, r = tile.getBoundingClientRect();
    if (gh) {
      gh.style.transition = 'left .16s ease, top .16s ease, opacity .16s ease';
      gh.style.left = r.left + 'px'; gh.style.top = r.top + 'px'; gh.style.opacity = '0.2';
      setTimeout(function () { gh.remove() }, 170);
    }
    tile.classList.remove('tg-ph');
    document.documentElement.classList.remove('tg-dragging');
    suppressClickUntil = Date.now() + 350;
    var ids = tilesOf(g).map(function (t) { return t.getAttribute('data-tid') });
    if (!abort) {
      if (g.hasAttribute('data-tgrid')) { var lay = load(key); lay.o = ids; save(key, lay); }
      var h = hooks[key]; if (h && h.onOrder) { try { h.onOrder(ids) } catch (e) { } }
    }
  }

  document.addEventListener('pointerdown', function (e) {
    if (e.button > 0 || !e.isPrimary) return;
    if (st) cancelPress();
    var tile = e.target.closest ? e.target.closest('[data-tid]') : null;
    if (!tile) return;
    var g = tile.parentElement;
    if (!g || !(g.hasAttribute('data-tgrid') || g.hasAttribute('data-tglist'))) return;
    if (e.target.closest('.tg-ctl, input, textarea, select, label')) return;
    var key = keyOf(g), isList = g.hasAttribute('data-tglist'), editing = isList || editKey === key;
    if (!editing && e.target.closest('button, a, summary, [data-l]')) return;
    var touch = e.pointerType !== 'mouse';
    st = { grid: g, tile: tile, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, touch: touch, editing: editing, active: false, lastMove: 0, timer: 0 };
    if (editing && !touch) return; /* mouse in edit mode: drag begins on first movement */
    st.timer = setTimeout(activate, editing ? 160 : 450);
  }, true);

  document.addEventListener('pointermove', function (e) {
    if (!st) return;
    st.x = e.clientX; st.y = e.clientY;
    if (!st.active) {
      var dist = Math.hypot(st.x - st.x0, st.y - st.y0);
      if (st.editing && !st.touch) { if (dist > 5) activate(); }
      else if (dist > 9) { clearTimeout(st.timer); st = null; }
      return;
    }
    moveOver(st.x, st.y);
  }, true);

  function release() {
    if (!st) return;
    clearTimeout(st.timer);
    var was = st.active;
    if (was) endDrag(false);
    st = null;
  }
  document.addEventListener('pointerup', release, true);
  document.addEventListener('pointercancel', function () { if (st && st.active) release(); else { if (st) clearTimeout(st.timer); st = null; } }, true);

  /* once a drag is active, stop the page from scrolling under the finger */
  document.addEventListener('touchmove', function (e) { if (st && st.active) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', function (e) {
    if (e.target.closest && e.target.closest('[data-tid]') && (st || editKey)) e.preventDefault();
  }, true);
  document.addEventListener('selectstart', function (e) { if (st && st.active) e.preventDefault(); }, true);

  /* ---------- clicks ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (Date.now() < suppressClickUntil && t.closest && t.closest('[data-tid]')) { e.stopPropagation(); e.preventDefault(); return; }
    var tog = t.closest && t.closest('[data-tg-toggle]');
    if (tog) { e.stopPropagation(); e.preventDefault(); var k = tog.getAttribute('data-tg-toggle'); setEdit(editKey === k ? '' : k); return; }
    var rs = t.closest && t.closest('[data-tg-reset]');
    if (rs) {
      e.stopPropagation(); e.preventDefault();
      var k2 = rs.getAttribute('data-tg-reset');
      lsSet('tg_' + k2, null);
      var h = hooks[k2]; if (h && h.onReset) { try { h.onReset() } catch (er) { } }
      if (typeof window.draw === 'function') window.draw(true); else apply();
      return;
    }
    var sz = t.closest && t.closest('[data-tg-sz]');
    if (sz) {
      e.stopPropagation(); e.preventDefault();
      var tile = sz.closest('[data-tid]'), g = tile && tile.parentElement;
      if (!g) return;
      var key = keyOf(g), lay = load(key);
      lay.s[tile.getAttribute('data-tid')] = sz.getAttribute('data-tg-sz');
      save(key, lay);
      flip(tilesOf(g), function () { apply() });
      return;
    }
    if (editKey && t.closest) {
      var inTile = t.closest('.tg-edit > [data-tid]');
      if (inTile) { e.stopPropagation(); e.preventDefault(); }
    }
  }, true);

  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && editKey) setEdit(''); });
  if (mq.addEventListener) mq.addEventListener('change', function () { apply() });

  window.TG = { apply: apply, setEdit: setEdit, hooks: hooks, isEditing: function () { return editKey }, busy: function () { return !!(st && st.active) } };
})();
