/* === מודול ארנק שוברים וקופונים === */
(() => {
  'use strict';

  let lastWorkbookMeta = null;

  function newId() {
    return 'v_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function toISODate(val) {
    if (val === null || val === undefined || val === '') return '';
    let d = null;
    if (val instanceof Date) {
      if (isNaN(+val)) return '';
      d = val.getHours() >= 20 ? new Date(val.getTime() + 6 * 3600 * 1000) : val;
    } else if (typeof val === 'number' && val > 20000 && val < 100000) {
      d = new Date(Math.round((val - 25569) * 864e5) + 432e5);
    } else if (typeof parseLocalDate === 'function') {
      d = parseLocalDate(val);
    } else {
      const p = new Date(String(val).trim());
      d = isNaN(+p) ? null : p;
    }
    if (!d || isNaN(+d)) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseTimestampMs(val) {
    if (val === null || val === undefined || val === '') return 0;
    if (val instanceof Date) return isNaN(+val) ? 0 : val.getTime();
    if (typeof val === 'number') {
      if (!Number.isFinite(val) || val <= 0) return 0;
      if (val > 20000 && val < 100000) return Math.round((val - 25569) * 864e5);
      return Math.round(val);
    }
    const s = String(val).trim();
    if (!s) return 0;
    if (/^\d+$/.test(s)) {
      const n = Number(s);
      return Number.isFinite(n) ? n : 0;
    }
    const ms = Date.parse(s);
    return Number.isFinite(ms) ? ms : 0;
  }

  function formatTimestampISO(ms) {
    const n = Number(ms) || 0;
    return n > 0 ? new Date(n).toISOString() : '';
  }

  function cloneCell(cell) {
    if (!cell || typeof cell !== 'object') return null;
    const out = { t: cell.t || 's', v: cell.v };
    if (cell.v instanceof Date) {
      out.t = 'd';
      out.v = cell.v.toISOString();
      out._isDate = true;
    }
    if (cell.f) out.f = cell.f;
    if (cell.z) out.z = cell.z;
    return out;
  }

  function restoreCell(cell) {
    if (!cell || typeof cell !== 'object') return null;
    const out = { t: cell.t || 's', v: cell.v };
    if (cell._isDate && typeof cell.v === 'string') {
      const d = new Date(cell.v);
      if (!isNaN(+d)) {
        out.t = 'd';
        out.v = d;
      }
    }
    if (cell.f) out.f = cell.f;
    if (cell.z) out.z = cell.z;
    return out;
  }

  function colToIndex(col) {
    let n = 0;
    for (let i = 0; i < col.length; i++) n = n * 26 + (col.charCodeAt(i) - 64);
    return n - 1;
  }

  function indexToCol(idx) {
    let s = '';
    let n = idx + 1;
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function rebuildActiveCoupons(salCpRows) {
    if (!Array.isArray(salCpRows)) return [];
    return salCpRows
      .filter(r => r && !r.deletedAt && (r.status || 'פעיל') === 'פעיל' && (+r.a || 0) > 0)
      .map(r => ({
        n: r.n,
        a: +r.a || 0,
        c: r.c || '',
        x: r.x || '',
        _id: r.id,
        _init: r.init,
        _status: r.status,
        _notes: r.notes,
        _updatedAt: r.updatedAt || 0
      }));
  }

  function parseCouponsSheet(wb) {
    const cwsName = wb.SheetNames.find(n => n.trim() === 'קופונים') || wb.SheetNames.find(n => n.includes('קופונים'));
    const cws = cwsName ? wb.Sheets[cwsName] : null;
    const swsName = wb.SheetNames.find(n => n.trim() === 'מחשבון שכר') || wb.SheetNames.find(n => n.includes('מחשבון שכר'));
    const sws = swsName ? wb.Sheets[swsName] : null;

    const extraSheets = [];
    wb.SheetNames.forEach(name => {
      if (name !== cwsName && name !== swsName && wb.Sheets[name]) {
        extraSheets.push({ name, sheet: wb.Sheets[name] });
      }
    });

    const extraHeaders = {};
    const extraColsList = [];
    const knownReserved = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'M', 'N']);
    if (cws && cws['!ref'] && typeof XLSX !== 'undefined') {
      const rng = XLSX.utils.decode_range(cws['!ref']);
      const maxCol = Math.min(40, rng.e ? rng.e.c : 13);
      for (let c = 8; c <= maxCol; c++) {
        const col = indexToCol(c);
        if (knownReserved.has(col)) continue;
        extraColsList.push(col);
        const hdr = cws[col + '4'];
        if (hdr && (hdr.v !== undefined || hdr.f !== undefined)) {
          extraHeaders[col] = cloneCell(hdr);
        }
      }
    }

    const allRows = [];
    if (cws) {
      for (let r = 5; r <= 1000; r++) {
        const nameVal = cws['B' + r] ? String(cws['B' + r].v ?? '').trim() : '';
        const idVal = cws['A' + r] ? cws['A' + r].v : null;
        if (!nameVal && (idVal === null || idVal === undefined || String(idVal).trim() === '')) break;
        if (/^סה["״]?כ/.test(nameVal)) break;

        const numFn = typeof num === 'function' ? num : (v => Number(v) || 0);
        const initAmt = numFn(cws['C' + r] && cws['C' + r].v);
        const curAmt = numFn(cws['D' + r] && cws['D' + r].v);
        const codeVal = cws['E' + r] ? String(cws['E' + r].v ?? '').trim() : '';
        const statusVal = cws['F' + r] ? String(cws['F' + r].v ?? '').trim() : 'פעיל';
        const notesVal = cws['G' + r] ? String(cws['G' + r].v ?? '').trim() : '';
        const expVal = cws['H' + r] ? toISODate(cws['H' + r].v) : '';
        const updVal = cws['M' + r] ? parseTimestampMs(cws['M' + r].v) : 0;
        const delVal = cws['N' + r] ? parseTimestampMs(cws['N' + r].v) : 0;

        const extraCols = {};
        extraColsList.forEach(col => {
          const cell = cws[col + r];
          if (cell && (cell.v !== undefined || cell.f !== undefined)) {
            extraCols[col] = cloneCell(cell);
          }
        });

        const isDeleted = delVal > 0 || statusVal === 'נמחק';
        const rowObj = {
          row: r,
          id: idVal !== null && idVal !== '' ? idVal : (allRows.length + 1),
          n: nameVal,
          init: initAmt,
          a: isDeleted ? 0 : curAmt,
          c: codeVal,
          status: isDeleted ? 'נמחק' : (statusVal || (curAmt > 0 ? 'פעיל' : 'מנוצל')),
          notes: notesVal,
          x: expVal,
          updatedAt: updVal,
          deletedAt: delVal || (statusVal === 'נמחק' ? (updVal || 1) : 0)
        };
        if (Object.keys(extraCols).length) rowObj._extraCols = extraCols;
        allRows.push(rowObj);
      }
    }

    const extraMeta = {
      extraHeaders,
      extraSheets,
      cpCols: cws && cws['!cols'] ? cws['!cols'] : null,
      salCols: sws && sws['!cols'] ? sws['!cols'] : null
    };
    lastWorkbookMeta = extraMeta;

    return {
      cp: rebuildActiveCoupons(allRows),
      salCpRows: allRows,
      extraMeta
    };
  }

  function mergeCouponRows(localRows, remoteRows) {
    const locList = Array.isArray(localRows) ? localRows : [];
    const remList = Array.isArray(remoteRows) ? remoteRows : [];
    const locMap = new Map();
    const remMap = new Map();

    locList.forEach(r => { if (r && r.id !== undefined && r.id !== '') locMap.set(String(r.id), r); });
    remList.forEach(r => { if (r && r.id !== undefined && r.id !== '') remMap.set(String(r.id), r); });

    const mergeExtra = (winner, loser) => {
      if (!loser || !loser._extraCols) return winner;
      const mergedExtra = { ...(loser._extraCols || {}), ...(winner._extraCols || {}) };
      return Object.keys(mergedExtra).length ? { ...winner, _extraCols: mergedExtra } : winner;
    };

    const merged = [];
    const seenIds = new Set();

    remList.forEach(rem => {
      if (!rem || rem.id === undefined || rem.id === '') return;
      const key = String(rem.id);
      seenIds.add(key);
      const loc = locMap.get(key);
      if (!loc) {
        merged.push({ ...rem });
        return;
      }
      const locTs = Math.max(Number(loc.updatedAt) || 0, Number(loc.deletedAt) || 0);
      const remTs = Math.max(Number(rem.updatedAt) || 0, Number(rem.deletedAt) || 0);
      const locWins = (locTs > remTs) || (locTs === remTs && !!loc._dirty && !rem._dirty);
      const chosen = locWins ? { ...loc } : { ...rem };
      const other = locWins ? rem : loc;
      merged.push(mergeExtra(chosen, other));
    });

    locList.forEach(loc => {
      if (!loc || loc.id === undefined || loc.id === '') return;
      const key = String(loc.id);
      if (seenIds.has(key)) return;
      // Keep locally-created rows not yet synced to Drive
      if (loc._dirty) {
        seenIds.add(key);
        merged.push({ ...loc });
      }
    });

    merged.forEach((r, idx) => { r.row = 5 + idx; });
    return merged;
  }

  function writeCouponsSheet(wb, salCpRows, extraMeta) {
    const meta = extraMeta || lastWorkbookMeta || {};
    const cpRows = Array.isArray(salCpRows) && salCpRows.length ? salCpRows : [];
    const lastDataRow = Math.max(5, 4 + cpRows.length);
    const formulaEnd = Math.max(1000, lastDataRow);
    const cws = {};

    cws['A1'] = { t: 's', v: 'ניהול קופונים, שוברים וגיפטקארדים' };
    cws['A2'] = { t: 's', v: 'סך יתרה פעילה:' };
    cws['B2'] = { t: 'n', f: `SUMIFS(D5:D${formulaEnd},F5:F${formulaEnd},"פעיל")`, z: '#,##0.00" ₪"' };
    cws['D2'] = { t: 's', v: 'קופונים פעילים:' };
    cws['E2'] = { t: 'n', f: `COUNTIF(F5:F${formulaEnd},"פעיל")`, z: '#,##0' };

    const headers = ['מזהה', 'רשת / שם קופון', 'יתרה התחלתית', 'יתרה נוכחית', 'קוד הטבה / קישור', 'סטטוס', 'הערות'];
    headers.forEach((h, idx) => {
      cws[XLSX.utils.encode_cell({ r: 3, c: idx })] = { t: 's', v: h };
    });
    cws['H4'] = { t: 's', v: 'תוקף' };
    cws['M4'] = { t: 's', v: 'עודכן בתאריך' };
    cws['N4'] = { t: 's', v: 'נמחק בתאריך' };

    let maxColIdx = 13; // N
    if (meta.extraHeaders) {
      Object.entries(meta.extraHeaders).forEach(([col, cell]) => {
        const restored = restoreCell(cell);
        if (restored) {
          cws[col + '4'] = restored;
          maxColIdx = Math.max(maxColIdx, colToIndex(col));
        }
      });
    }

    const parseDateFn = typeof parseLocalDate === 'function' ? parseLocalDate : (s => new Date(s));

    cpRows.forEach((item, idx) => {
      const r = 5 + idx;
      const rawId = item.id;
      const isNumId = rawId !== null && rawId !== undefined && rawId !== '' && (typeof rawId === 'number' || /^\d+$/.test(String(rawId)));
      if (isNumId) cws['A' + r] = { t: 'n', v: Number(rawId), z: '#,##0' };
      else cws['A' + r] = { t: 's', v: String(rawId || (idx + 1)) };

      const initVal = Number(item.init ?? item.a) || 0;
      const isDeleted = (Number(item.deletedAt) || 0) > 0 || item.status === 'נמחק';
      const curVal = isDeleted ? 0 : Math.max(0, Number(item.a) || 0);
      const statusStr = isDeleted ? 'נמחק' : (curVal <= 0 ? 'מנוצל' : (item.status || 'פעיל'));

      cws['B' + r] = { t: 's', v: String(item.n || '') };
      cws['C' + r] = { t: 'n', v: initVal, z: '#,##0.00" ₪"' };
      cws['D' + r] = { t: 'n', v: curVal, z: '#,##0.00" ₪"' };
      cws['E' + r] = { t: 's', v: String(item.c || '') };
      cws['F' + r] = { t: 's', v: statusStr };
      cws['G' + r] = { t: 's', v: String(item.notes || '') };

      if (item.x) {
        const dt = parseDateFn(item.x);
        if (dt && !isNaN(+dt)) {
          cws['H' + r] = { t: 'd', v: dt, z: 'dd/mm/yyyy' };
        }
      }

      if (item._extraCols) {
        Object.entries(item._extraCols).forEach(([col, cell]) => {
          const restored = restoreCell(cell);
          if (restored) {
            cws[col + r] = restored;
            maxColIdx = Math.max(maxColIdx, colToIndex(col));
          }
        });
      }

      if ((Number(item.updatedAt) || 0) > 0) {
        cws['M' + r] = { t: 's', v: formatTimestampISO(item.updatedAt) };
      }
      if ((Number(item.deletedAt) || 0) > 0) {
        cws['N' + r] = { t: 's', v: formatTimestampISO(item.deletedAt) };
      }
    });

    const totR = lastDataRow + 1;
    cws['B' + totR] = { t: 's', v: 'סה"כ' };
    cws['C' + totR] = { t: 'n', f: `SUM(C5:C${lastDataRow})`, z: '#,##0.00" ₪"' };
    cws['D' + totR] = { t: 'n', f: `SUM(D5:D${lastDataRow})`, z: '#,##0.00" ₪"' };
    if (meta.cpCols) cws['!cols'] = meta.cpCols;
    cws['!ref'] = `A1:${indexToCol(maxColIdx)}${totR}`;
    XLSX.utils.book_append_sheet(wb, cws, 'קופונים');
  }

  function appendExtraSheets(wb, extraMeta) {
    const meta = extraMeta || lastWorkbookMeta;
    if (!meta || !Array.isArray(meta.extraSheets)) return;
    meta.extraSheets.forEach(s => {
      if (s && s.name && s.sheet && !wb.Sheets[s.name]) {
        XLSX.utils.book_append_sheet(wb, s.sheet, s.name);
      }
    });
  }

  function ensureRowsFromCp(S) {
    if (!Array.isArray(S.salCpRows) || !S.salCpRows.length) {
      S.salCpRows = (Array.isArray(S.cp) ? S.cp : []).map((x, i) => ({
        row: 5 + i,
        id: x._id || (i + 1),
        n: x.n,
        init: x._init ?? x.a,
        a: x.a,
        c: x.c || '',
        x: x.x || '',
        status: x.a > 0 ? 'פעיל' : 'מנוצל',
        notes: x._notes || '',
        updatedAt: x._updatedAt || 0,
        deletedAt: 0
      }));
    }
  }

  function findRowIndex(S, item) {
    return S.salCpRows.findIndex(r =>
      (item._id !== undefined && item._id !== '' && String(r.id) === String(item._id)) ||
      (r.n === item.n && Math.abs((+r.a || 0) - (+item.a || 0)) < 0.001 && String(r.c || '') === String(item.c || ''))
    );
  }

  function syncEditToRows(S, cpIdx, newName, newAmt, newCode, markRedeemed = false) {
    const item = S.cp[cpIdx];
    if (!item) return;
    ensureRowsFromCp(S);
    const rIdx = findRowIndex(S, item);
    if (rIdx >= 0) {
      const target = S.salCpRows[rIdx];
      target.n = newName;
      target.a = markRedeemed ? 0 : Math.max(0, Number(newAmt) || 0);
      target.c = newCode;
      target.status = target.a <= 0 ? 'מנוצל' : 'פעיל';
      target.updatedAt = Date.now();
      target._dirty = true;
    }
    S.cp = rebuildActiveCoupons(S.salCpRows);
    S.salCpLoaded = true;
  }

  function addRow(S, name, amt, code, notes = '') {
    if (!Array.isArray(S.salCpRows)) S.salCpRows = [];
    const cleanAmt = Math.max(0, Number(amt) || 0);
    const now = Date.now();
    const newRow = {
      row: 5 + S.salCpRows.length,
      id: newId(),
      n: String(name || '').trim(),
      init: cleanAmt,
      a: cleanAmt,
      c: String(code || '').trim(),
      x: '',
      status: cleanAmt > 0 ? 'פעיל' : 'מנוצל',
      notes: String(notes || '').trim(),
      updatedAt: now,
      deletedAt: 0,
      _dirty: true
    };
    S.salCpRows.push(newRow);
    S.cp = rebuildActiveCoupons(S.salCpRows);
    S.salCpLoaded = true;
    return newRow;
  }

  function softDeleteRow(S, cpIdx) {
    const item = S.cp[cpIdx];
    if (!item) return false;
    ensureRowsFromCp(S);
    const rIdx = findRowIndex(S, item);
    const now = Date.now();
    if (rIdx >= 0) {
      const target = S.salCpRows[rIdx];
      target.a = 0;
      target.status = 'נמחק';
      target.deletedAt = now;
      target.updatedAt = now;
      target._dirty = true;
    }
    S.cp = rebuildActiveCoupons(S.salCpRows);
    S.salCpLoaded = true;
    return true;
  }

  function renderWallet({ S, esc, fmt, T, COL, cpUrlOf, getOrderedCoupons, parseLocalDate, dl }) {
    const activeIdx = (S.cpIdx !== null && S.cpIdx !== undefined && S.cp[S.cpIdx]) ? S.cpIdx : null;
    const cur = activeIdx !== null ? S.cp[activeIdx] : null;
    const curCode = cur ? String(cur.c || '').trim() : '';
    const curUrl = cpUrlOf(curCode);
    const curExp = cur && cur.x ? parseLocalDate(cur.x) : null;
    const ordEd = !!S.cpOrderEdit;
    const ordered = getOrderedCoupons(S.cp);

    const addModal = S.cpAddOpen ? `<div class="ms-back" data-cp-add-close>
      <div class="ms-sheet" style="max-width:440px">
        <div class="ms-grab"></div>
        <div class="row" style="padding:0 0 8px">
          <h2 style="margin:0">🎟️ הוספת קופון / שובר</h2>
          <button type="button" class="chip2" data-cp-add-close style="padding:4px 10px;font-size:12px">✕</button>
        </div>
        <div style="padding-top:6px">
          <label class="wf-lbl">שם הרשת / הקופון</label>
          <input id="cp-add-name" class="wf-inp" type="text" placeholder="למשל: רמי לוי / BuyMe / Swish">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
            <div>
              <label class="wf-lbl">יתרה / סכום (₪)</label>
              <input id="cp-add-amt" class="wf-inp" type="number" inputmode="decimal" min="0" step="0.01" placeholder="100">
            </div>
            <div>
              <label class="wf-lbl">קוד / קישור למימוש</label>
              <input id="cp-add-code" class="wf-inp" type="text" placeholder="קוד או https://...">
            </div>
          </div>
          <div class="row" style="margin-top:14px;padding:0;gap:8px">
            <button type="button" class="pr" data-cp-add-save style="flex:1;background:var(--g);color:#fff;padding:11px">הוסף קופון ✓</button>
          </div>
        </div>
      </div>
    </div>` : '';

    const hero = `<div class="card hg pw-cp-hero">
      <div class="row" style="padding:0;gap:8px;align-items:flex-start">
        <div>
          <div class="lb">ארנק קופונים והטבות</div>
          <div class="big">${fmt(T(S.cp, 'a'))}</div>
          <span class="chip">${S.cp.length} קופונים פעילים</span>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
          <button type="button" class="chip2" data-cp-add-open style="padding:6px 11px;font-size:12px">+ קופון</button>
          ${S.cp.length ? `${ordEd ? `<button type="button" class="chip2" data-cp-ord-reset style="padding:6px 10px;font-size:12px">איפוס</button>` : ''}
          <button type="button" class="chip2 ${ordEd ? 'on' : ''}" data-cp-ord-tog style="padding:6px 11px;font-size:12px">${ordEd ? 'סיום ✓' : 'סדר כרטיסים ✎'}</button>` : ''}
        </div>
      </div>
    </div>`;

    if (!S.cp.length) {
      const emptyMsg = S.salCpErr
        ? esc(S.salCpErr)
        : (S.salCpLoaded
          ? 'הארנק ריק כרגע. לחץ על "+ קופון" כדי להוסיף את הקופון הראשון.'
          : 'הקופונים נטענים מהדרייב, או שאפשר להוסיף קופון ראשון כבר עכשיו.');
      return `${hero}${addModal}<div class="card pw-empty-card">
        <p class="mut" style="margin:0 0 12px">${emptyMsg}</p>
        <button type="button" class="pr" data-cp-add-open style="background:var(--g);color:#fff;padding:10px 18px">+ הוסף קופון ראשון</button>
      </div>`;
    }

    const modal = cur ? `<div class="ms-back" data-cp-close>
      <div class="ms-sheet" style="max-width:440px">
        <div class="ms-grab"></div>
        <div class="row" style="padding:0 0 8px">
          <h2 style="margin:0">🎟️ ${esc(cur.n)}</h2>
          <button type="button" class="chip2" data-cp-close style="padding:4px 10px;font-size:12px">✕</button>
        </div>
        <div class="card hg" style="padding:14px;margin:6px 0 12px">
          <div class="lb">יתרה זמינה בקופון</div>
          <div class="big" style="font-size:28px">${fmt(cur.a)}</div>
          ${curCode ? `<div class="mut" style="margin-top:6px;word-break:break-all;font-size:12.5px">קוד / קישור: <b>${esc(curCode)}</b></div>` : ''}
          ${curExp ? `<div class="mut" style="margin-top:4px;font-size:12px">תוקף עד: <b>${dl(curExp)}</b></div>` : ''}
        </div>

        <div style="display:flex;gap:8px;margin-bottom:12px">
          ${curCode ? `<button type="button" class="pr" data-c="${activeIdx}" style="flex:1;background:var(--b);color:#fff;padding:11px">${curUrl ? 'פתח קישור למימוש ↗' : 'העתק קוד קופון 📋'}</button>` : ''}
          <button type="button" class="pr" data-cp-redeem-all="${activeIdx}" style="flex:1;background:var(--g);color:#fff;padding:11px">נוצל במלואו ✓</button>
        </div>

        <details class="ct" ${S.cpEdit ? 'open' : ''}>
          <summary><span>✎ עריכת פרטי קופון / ניצול חלקי</span></summary>
          <div style="padding-top:10px">
            <label class="wf-lbl">שם הרשת / הקופון</label>
            <input id="cp-f-name" class="wf-inp" type="text" value="${esc(cur.n)}">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
              <div>
                <label class="wf-lbl">יתרה מעודכנת (₪)</label>
                <input id="cp-f-amt" class="wf-inp" type="number" inputmode="decimal" min="0" step="0.01" value="${Number(cur.a) || 0}">
              </div>
              <div>
                <label class="wf-lbl">קוד / קישור</label>
                <input id="cp-f-code" class="wf-inp" type="text" value="${esc(cur.c || '')}">
              </div>
            </div>
            <div class="row" style="margin-top:12px;padding:0;gap:8px">
              <button type="button" class="pr" data-cp-save="${activeIdx}" style="flex:1;background:var(--g);color:#fff;padding:10px">שמור עדכון ✓</button>
              <button type="button" class="chip2" data-cp-del="${activeIdx}" style="color:var(--r);padding:9px 12px">מחק קופון</button>
            </div>
          </div>
        </details>
      </div>
    </div>` : '';

    return `${hero}${addModal}<div class="cp-grid ${ordEd ? 'ord-mode' : ''}">${ordered.map(({ c, origIdx }, idx) => {
      const codeStr = String(c.c || '').trim();
      const codeUrl = cpUrlOf(codeStr);
      const expD = c.x ? parseLocalDate(c.x) : null;
      const codeBadge = codeStr ? (codeUrl ? '🔗 קישור למימוש' : `🔑 ${esc(codeStr)}`) : 'ללא קוד';
      const actionBtn = ordEd
        ? `<div class="ord-card-ctrls">
            <span class="ord-pos-badge">#${idx + 1}</span>
            <button type="button" class="med-btn" data-cp-mv="${idx}:-1" ${idx === 0 ? 'disabled' : ''} aria-label="הזז למעלה">▲</button>
            <button type="button" class="med-btn" data-cp-mv="${idx}:1" ${idx === ordered.length - 1 ? 'disabled' : ''} aria-label="הזז למטה">▼</button>
          </div>`
        : (codeStr ? `<button type="button" class="pr cp-act-btn" data-c="${origIdx}">${codeUrl ? 'פתח' : 'העתק קוד'}</button>` : '');

      return `<div class="cp pw-cp-item ${ordEd ? 'ord-card' : ''}" ${ordEd ? '' : `data-cp-open="${origIdx}" role="button" tabindex="0"`}>
        <div class="cp-top-row">
          <div class="am" style="background:${COL[origIdx % 8]}">${fmt(c.a)}</div>
          <div class="cp-info">
            <b class="cp-title">${esc(c.n)}</b>
            <div class="cp-meta-row">
              <span class="cp-code-txt">${codeBadge}${expD ? ` · תוקף ${dl(expD)}` : ''}</span>
            </div>
          </div>
        </div>
        <div class="cp-bot-row">
          <span class="cp-hint">${ordEd ? 'התאם מיקום ברשימה' : 'לחץ לעריכה וניצול'}</span>
          ${actionBtn}
        </div>
      </div>`;
    }).join('')}</div>${modal}`;
  }

  window.Vouchers = {
    newId,
    toISODate,
    parseTimestampMs,
    formatTimestampISO,
    parseCouponsSheet,
    mergeCouponRows,
    writeCouponsSheet,
    appendExtraSheets,
    rebuildActiveCoupons,
    syncEditToRows,
    addRow,
    softDeleteRow,
    renderWallet,
    getLastWorkbookMeta: () => lastWorkbookMeta
  };
})();
