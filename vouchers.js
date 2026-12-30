/* === מודול ארנק שוברים וקופונים (שלבים 0-6) === */
(() => {
  'use strict';

  const TYPES = ['שובר', 'גיפט קארד', 'זיכוי', 'קופון'];
  const CATEGORIES = ['אוכל', 'ביגוד', 'בית', 'פנאי', 'אחר'];
  const KNOWN_CHAINS = [
    ['רמי לוי', ['רמי לוי', 'rami levy']],
    ['שופרסל', ['שופרסל', 'shufersal']],
    ['ויקטורי', ['ויקטורי', 'victory']],
    ['יוחננוף', ['יוחננוף']],
    ['אושר עד', ['אושר עד']],
    ['חצי חינם', ['חצי חינם']],
    ['קרפור', ['קרפור', 'carrefour']],
    ['טיב טעם', ['טיב טעם']],
    ['AM:PM', ['am:pm', 'ampm']],
    ['סופר-פארם', ['סופר-פארם', 'סופר פארם', 'super-pharm', 'superpharm']],
    ['Be', ['be פארם', 'רשת be']],
    ['פוקס', ['פוקס', 'fox', 'fox home', 'פוקס הום']],
    ['קסטרו', ['קסטרו', 'castro']],
    ['רנואר', ['רנואר', 'renuar']],
    ['זארה', ['זארה', 'zara']],
    ['גולף', ['גולף', 'golf', 'golf & co']],
    ['דלתא', ['דלתא', 'delta']],
    ['אדידס', ['אדידס', 'adidas']],
    ['נייקי', ['נייקי', 'nike']],
    ['אמריקן איגל', ['אמריקן איגל', 'american eagle']],
    ['הודיס', ['הודיס', 'hoodies']],
    ['אייס', ['אייס', 'ace']],
    ['הום סנטר', ['הום סנטר', 'home center']],
    ['איקאה', ['איקאה', 'ikea']],
    ['מקס סטוק', ['מקס סטוק', 'max stock']],
    ['BuyMe', ['buyme', 'ביימי', 'ביי מי']],
    ['תו הזהב', ['תו הזהב']],
    ['תו פלוס', ['תו פלוס']],
    ['Swish', ['swish', 'סוויש']],
    ['נופשונית', ['נופשונית']],
    ['הייטקזון', ['הייטקזון', 'htzone']],
    ['מועדון טוב', ['מועדון טוב']],
    ['מקס פינוקים', ['מקס פינוקים']],
    ['וולט', ['וולט', 'wolt']],
    ['תן ביס', ['תן ביס', 'tenbis', '10bis']],
    ['סיבוס', ['סיבוס', 'cibus']],
    ['ארומה', ['ארומה', 'aroma']],
    ['קפה קפה', ['קפה קפה']],
    ['מקדונלדס', ['מקדונלדס', "מקדונלד'ס", 'mcdonald']],
    ['דומינוס', ['דומינוס', "דומינו'ס", 'dominos']],
    ['סינמה סיטי', ['סינמה סיטי', 'cinema city']],
    ['יס פלאנט', ['יס פלאנט', 'yes planet', 'planet']],
    ['סטימצקי', ['סטימצקי', 'steimatzky']],
    ['צומת ספרים', ['צומת ספרים']],
    ['KSP', ['ksp']],
    ['באג', ['באג', 'bug']],
    ['אייבורי', ['אייבורי', 'ivory']],
    ['מחסני חשמל', ['מחסני חשמל']],
    ['א.ל.מ', ['א.ל.מ', 'אלמ']],
    ['שילב', ['שילב', 'shilav']],
    ['טויס אר אס', ['טויס אר אס', 'toys r us']]
  ];

  const SHARE_DB = 'my_money_share_db';
  const SHARE_STORE = 'pending';

  let lastWorkbookMeta = null;
  let vouchersFolderCacheId = '';
  let refreshPromise = null;
  let lastRefreshAt = 0;
  let wakeLockSentinel = null;
  let pendingShareHandled = false;

  const ui = {
    viewTab: 'active',      // 'active' | 'archive'
    q: '',
    catFilter: '',
    sortMode: 'exp',        // 'exp' | 'manual'
    openRowId: null,
    barcodeMode: 'auto',    // 'auto' | 'barcode' | 'qr'
    redeemErr: '',
    editOpen: false,
    zoomFileId: '',
    addModal: null,         // null | { step:'choose'|'confirm', mode:'paste'|'file'|'manual', pasteText:'', n:'', a:'', code:'', url:'', x:'', vType:'', vCat:'', notes:'', driveFileId:'', missing:Set, dupMatch:null, busy:false, statusMsg:'', err:'', fromShare:false, uploadedTempId:'' }
    shareModal: null        // null | { email:'', busy:false, err:'', okMsg:'', perms:[], loading:false }
  };

  function newId() {
    return 'v_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function parseDateSafe(val) {
    if (!val) return null;
    if (val instanceof Date) {
      if (isNaN(+val)) return null;
      return val.getHours() >= 20 ? new Date(val.getTime() + 6 * 3600 * 1000) : val;
    }
    if (typeof val === 'number' && val > 20000 && val < 100000) {
      return new Date(Math.round((val - 25569) * 864e5) + 432e5);
    }
    if (typeof parseLocalDate === 'function') return parseLocalDate(val);
    const p = new Date(String(val).trim());
    return isNaN(+p) ? null : p;
  }

  function toISODate(val) {
    if (val === null || val === undefined || val === '') return '';
    const d = parseDateSafe(val);
    if (!d || isNaN(+d)) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function daysUntilExpiry(isoStr) {
    if (!isoStr) return null;
    const d = parseDateSafe(isoStr);
    if (!d || isNaN(+d)) return null;
    const now = new Date();
    const todayNoon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    const expNoon = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);
    return Math.round((expNoon - todayNoon) / 864e5);
  }

  function isExpiredDate(isoStr) {
    const days = daysUntilExpiry(isoStr);
    return days !== null && days < 0;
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

  function parseHistoryJson(val) {
    if (Array.isArray(val)) return val;
    if (!val || typeof val !== 'string') return [];
    const s = val.trim();
    if (!s) return [];
    try {
      const arr = JSON.parse(s);
      if (!Array.isArray(arr)) return [];
      return arr
        .map(it => {
          if (!it || typeof it !== 'object') return null;
          const a = Number(it.a ?? it.amount) || 0;
          const d = String(it.d || it.date || '');
          if (a <= 0) return null;
          return { d: d || new Date().toISOString(), a, id: String(it.id || newId()) };
        })
        .filter(Boolean);
    } catch (e) {
      return [];
    }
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

  function hasAmount(val) {
    return val !== null && val !== undefined && val !== '' && Number.isFinite(Number(val));
  }

  function isRowActive(r) {
    if (!r || r.deletedAt) return false;
    if ((r.status || 'פעיל') !== 'פעיל') return false;
    if (isExpiredDate(r.x)) return false;
    return !hasAmount(r.a) || Number(r.a) > 0;
  }

  function mapRowToCp(r) {
    return {
      n: r.n,
      a: hasAmount(r.a) ? (+r.a || 0) : null,
      c: r.c || '',
      x: r.x || '',
      vType: r.vType || '',
      vCat: r.vCat || '',
      driveFileId: r.driveFileId || '',
      history: Array.isArray(r.history) ? r.history : [],
      _id: r.id,
      _init: hasAmount(r.init) ? (+r.init || 0) : null,
      _status: r.status,
      _notes: r.notes || '',
      _updatedAt: r.updatedAt || 0
    };
  }

  function isRowArchived(r) {
    if (!r || r.deletedAt) return false;
    if (r.status === 'מנוצל' || isExpiredDate(r.x)) return true;
    return hasAmount(r.a) && Number(r.a) <= 0;
  }

  function rebuildActiveCoupons(salCpRows) {
    if (!Array.isArray(salCpRows)) return [];
    return salCpRows.filter(isRowActive).map(mapRowToCp);
  }

  function getArchivedCoupons(salCpRows) {
    if (!Array.isArray(salCpRows)) return [];
    return salCpRows.filter(isRowArchived).map(mapRowToCp);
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
    const knownCols = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N']);
    if (cws && cws['!ref'] && typeof XLSX !== 'undefined') {
      const rng = XLSX.utils.decode_range(cws['!ref']);
      const maxCol = Math.min(40, rng.e ? rng.e.c : 13);
      for (let c = 14; c <= maxCol; c++) {
        const col = indexToCol(c);
        if (knownCols.has(col)) continue;
        extraColsList.push(col);
        const hdr = cws[col + '4'];
        if (hdr && (hdr.v !== undefined || hdr.f !== undefined)) {
          extraHeaders[col] = cloneCell(hdr);
        }
      }
    }

    const allRows = [];
    if (cws) {
      const numFn = typeof num === 'function' ? num : (v => Number(v) || 0);
      for (let r = 5; r <= 1000; r++) {
        const nameVal = cws['B' + r] ? String(cws['B' + r].v ?? '').trim() : '';
        const idVal = cws['A' + r] ? cws['A' + r].v : null;
        if (!nameVal && (idVal === null || idVal === undefined || String(idVal).trim() === '')) continue;
        if (/^סה["״]?כ/.test(nameVal)) break;

        const rawInit = cws['C' + r] ? cws['C' + r].v : undefined;
        const rawCur = cws['D' + r] ? cws['D' + r].v : undefined;
        const hasInit = rawInit !== undefined && rawInit !== null && String(rawInit).trim() !== '';
        const hasCur = rawCur !== undefined && rawCur !== null && String(rawCur).trim() !== '';
        const initAmt = hasInit ? numFn(rawInit) : null;
        const curAmt = hasCur ? numFn(rawCur) : null;
        const codeVal = cws['E' + r] ? String(cws['E' + r].v ?? '').trim() : '';
        const statusVal = cws['F' + r] ? String(cws['F' + r].v ?? '').trim() : 'פעיל';
        const notesVal = cws['G' + r] ? String(cws['G' + r].v ?? '').trim() : '';
        const expVal = cws['H' + r] ? toISODate(cws['H' + r].v) : '';
        const vTypeVal = cws['I' + r] ? String(cws['I' + r].v ?? '').trim() : '';
        const vCatVal = cws['J' + r] ? String(cws['J' + r].v ?? '').trim() : '';
        const driveIdVal = cws['K' + r] ? String(cws['K' + r].v ?? '').trim() : '';
        const histVal = cws['L' + r] ? parseHistoryJson(cws['L' + r].v) : [];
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
          status: isDeleted ? 'נמחק' : (statusVal || (curAmt === null || curAmt > 0 ? 'פעיל' : 'מנוצל')),
          notes: notesVal,
          x: expVal,
          vType: vTypeVal,
          vCat: vCatVal,
          driveFileId: driveIdVal,
          history: histVal,
          updatedAt: updVal,
          deletedAt: delVal || (statusVal === 'נמחק' ? (updVal || 1) : 0)
        };
        if (Object.keys(extraCols).length) rowObj._extraCols = extraCols;
        allRows.push(rowObj);
      }
    }

    const salExtraCells = {};
    if (sws && sws['!ref'] && typeof XLSX !== 'undefined') {
      const srng = XLSX.utils.decode_range(sws['!ref']);
      const maxR = Math.min(250, srng.e ? srng.e.r : 40);
      const maxC = Math.min(30, srng.e ? srng.e.c : 5);
      for (let r = 0; r <= maxR; r++) {
        for (let c = 0; c <= maxC; c++) {
          if (c < 5 && r < 40) continue;
          const addr = XLSX.utils.encode_cell({ r, c });
          const cell = sws[addr];
          if (cell && (cell.v !== undefined || cell.f !== undefined)) {
            salExtraCells[addr] = cloneCell(cell);
          }
        }
      }
    }
    const extraMeta = {
      extraHeaders,
      extraSheets,
      cpCols: cws && cws['!cols'] ? cws['!cols'] : null,
      salCols: sws && sws['!cols'] ? sws['!cols'] : null,
      salRows: sws && sws['!rows'] ? sws['!rows'] : null,
      salMerges: sws && sws['!merges'] ? sws['!merges'] : null,
      salExtraCells: Object.keys(salExtraCells).length ? salExtraCells : null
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
    locList.forEach(r => { if (r && r.id !== undefined && r.id !== '') locMap.set(String(r.id), r); });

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

    const headers = [
      'מזהה', 'רשת / שם קופון', 'יתרה התחלתית', 'יתרה נוכחית', 'קוד הטבה / קישור', 'סטטוס', 'הערות',
      'תוקף', 'סוג', 'קטגוריה', 'מזהה קובץ בדרייב', 'היסטוריית מימושים', 'עודכן בתאריך', 'נמחק בתאריך'
    ];
    headers.forEach((h, idx) => {
      cws[XLSX.utils.encode_cell({ r: 3, c: idx })] = { t: 's', v: h };
    });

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

    cpRows.forEach((item, idx) => {
      const r = 5 + idx;
      const rawId = item.id;
      const isNumId = rawId !== null && rawId !== undefined && rawId !== '' && (typeof rawId === 'number' || /^\d+$/.test(String(rawId)));
      if (isNumId) cws['A' + r] = { t: 'n', v: Number(rawId), z: '#,##0' };
      else cws['A' + r] = { t: 's', v: String(rawId || (idx + 1)) };

      const hasInit = hasAmount(item.init) || hasAmount(item.a);
      const initVal = hasAmount(item.init) ? Number(item.init) : (hasAmount(item.a) ? Number(item.a) : null);
      const isDeleted = (Number(item.deletedAt) || 0) > 0 || item.status === 'נמחק';
      const hasCur = !isDeleted && hasAmount(item.a);
      const curVal = isDeleted ? 0 : (hasCur ? Math.max(0, Number(item.a)) : null);
      const statusStr = isDeleted
        ? 'נמחק'
        : (item.status === 'מנוצל'
          ? 'מנוצל'
          : (hasCur && curVal <= 0 ? 'מנוצל' : (item.status || 'פעיל')));

      cws['B' + r] = { t: 's', v: String(item.n || '') };
      if (hasInit && initVal !== null) cws['C' + r] = { t: 'n', v: initVal, z: '#,##0.00" ₪"' };
      if (isDeleted) cws['D' + r] = { t: 'n', v: 0, z: '#,##0.00" ₪"' };
      else if (hasCur && curVal !== null) cws['D' + r] = { t: 'n', v: curVal, z: '#,##0.00" ₪"' };
      cws['E' + r] = { t: 's', v: String(item.c || '') };
      cws['F' + r] = { t: 's', v: statusStr };
      cws['G' + r] = { t: 's', v: String(item.notes || '') };

      if (item.x) {
        const dt = parseDateSafe(item.x);
        if (dt && !isNaN(+dt)) cws['H' + r] = { t: 'd', v: dt, z: 'dd/mm/yyyy' };
      }
      if (item.vType) cws['I' + r] = { t: 's', v: String(item.vType) };
      if (item.vCat) cws['J' + r] = { t: 's', v: String(item.vCat) };
      if (item.driveFileId) cws['K' + r] = { t: 's', v: String(item.driveFileId) };
      const hist = Array.isArray(item.history) ? item.history : [];
      if (hist.length) cws['L' + r] = { t: 's', v: JSON.stringify(hist) };

      if (item._extraCols) {
        Object.entries(item._extraCols).forEach(([col, cell]) => {
          const restored = restoreCell(cell);
          if (restored) {
            cws[col + r] = restored;
            maxColIdx = Math.max(maxColIdx, colToIndex(col));
          }
        });
      }

      if ((Number(item.updatedAt) || 0) > 0) cws['M' + r] = { t: 's', v: formatTimestampISO(item.updatedAt) };
      if ((Number(item.deletedAt) || 0) > 0) cws['N' + r] = { t: 's', v: formatTimestampISO(item.deletedAt) };
    });

    const totR = lastDataRow + 1;
    cws['B' + totR] = { t: 's', v: 'סה"כ' };
    cws['C' + totR] = { t: 'n', f: `SUM(C5:C${lastDataRow})`, z: '#,##0.00" ₪"' };
    cws['D' + totR] = { t: 'n', f: `SUM(D5:D${lastDataRow})`, z: '#,##0.00" ₪"' };
    if (meta.cpCols) cws['!cols'] = meta.cpCols;
    cws['!ref'] = `A1:${indexToCol(maxColIdx)}${totR}`;
    XLSX.utils.book_append_sheet(wb, cws, 'קופונים');
  }

  function restoreSalExtraCells(sws, extraMeta) {
    const meta = extraMeta || lastWorkbookMeta;
    if (!sws || !meta || typeof XLSX === 'undefined') return;
    if (meta.salRows) sws['!rows'] = meta.salRows;
    if (meta.salMerges) sws['!merges'] = meta.salMerges;
    if (!meta.salExtraCells) return;
    let maxR = 39, maxC = 4;
    if (sws['!ref']) {
      const cur = XLSX.utils.decode_range(sws['!ref']);
      maxR = Math.max(maxR, cur.e.r);
      maxC = Math.max(maxC, cur.e.c);
    }
    Object.entries(meta.salExtraCells).forEach(([addr, cell]) => {
      const restored = restoreCell(cell);
      if (!restored) return;
      sws[addr] = restored;
      const dec = XLSX.utils.decode_cell(addr);
      if (dec.r > maxR) maxR = dec.r;
      if (dec.c > maxC) maxC = dec.c;
    });
    sws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: maxR, c: maxC } });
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

  function ensureRowsFromCp(state) {
    if (!Array.isArray(state.salCpRows) || !state.salCpRows.length) {
      state.salCpRows = (Array.isArray(state.cp) ? state.cp : []).map((x, i) => ({
        row: 5 + i,
        id: x._id || (i + 1),
        n: x.n,
        init: x._init ?? x.a,
        a: x.a,
        c: x.c || '',
        x: x.x || '',
        vType: x.vType || '',
        vCat: x.vCat || '',
        driveFileId: x.driveFileId || '',
        history: Array.isArray(x.history) ? x.history : [],
        status: (!hasAmount(x.a) || Number(x.a) > 0) ? (x._status || 'פעיל') : 'מנוצל',
        notes: x._notes || '',
        updatedAt: x._updatedAt || 0,
        deletedAt: 0
      }));
    }
  }

  function findRowById(state, id) {
    if (!Array.isArray(state.salCpRows)) return null;
    return state.salCpRows.find(r => r && String(r.id) === String(id)) || null;
  }

  function findRowIndex(state, item) {
    return state.salCpRows.findIndex(r =>
      (item._id !== undefined && item._id !== '' && String(r.id) === String(item._id)) ||
      (r.n === item.n && Math.abs((+r.a || 0) - (+item.a || 0)) < 0.001 && String(r.c || '') === String(item.c || ''))
    );
  }

  function syncEditToRows(state, cpIdx, newName, newAmt, newCode, markRedeemed = false) {
    const item = state.cp[cpIdx];
    if (!item) return;
    ensureRowsFromCp(state);
    const rIdx = findRowIndex(state, item);
    if (rIdx >= 0) {
      const target = state.salCpRows[rIdx];
      target.n = newName;
      if (markRedeemed) {
        target.a = hasAmount(target.a) ? 0 : target.a;
        target.status = 'מנוצל';
      } else {
        const rawNew = (newAmt === null || newAmt === undefined || String(newAmt).trim() === '') ? null : Number(newAmt);
        target.a = (rawNew !== null && Number.isFinite(rawNew)) ? Math.max(0, rawNew) : null;
        target.status = (target.a === null || target.a > 0) ? 'פעיל' : 'מנוצל';
      }
      target.c = newCode;
      target.updatedAt = Date.now();
      target._dirty = true;
    }
    state.cp = rebuildActiveCoupons(state.salCpRows);
    state.salCpLoaded = true;
  }

  function addRow(state, name, amt, code, notes = '', extra = {}) {
    if (!Array.isArray(state.salCpRows)) state.salCpRows = [];
    const rawAmt = (amt === null || amt === undefined || String(amt).trim() === '') ? null : Number(amt);
    const cleanAmt = (rawAmt !== null && Number.isFinite(rawAmt)) ? Math.max(0, rawAmt) : null;
    const now = Date.now();
    const newRow = {
      row: 5 + state.salCpRows.length,
      id: newId(),
      n: String(name || '').trim(),
      init: cleanAmt,
      a: cleanAmt,
      c: String(code || '').trim(),
      x: toISODate(extra.x || ''),
      vType: String(extra.vType || '').trim(),
      vCat: String(extra.vCat || '').trim(),
      driveFileId: String(extra.driveFileId || '').trim(),
      history: Array.isArray(extra.history) ? extra.history : [],
      status: (cleanAmt === null || cleanAmt > 0) ? 'פעיל' : 'מנוצל',
      notes: String(notes || '').trim(),
      updatedAt: now,
      deletedAt: 0,
      _dirty: true
    };
    state.salCpRows.push(newRow);
    state.cp = rebuildActiveCoupons(state.salCpRows);
    state.salCpLoaded = true;
    return newRow;
  }

  function softDeleteRowById(state, rowId) {
    ensureRowsFromCp(state);
    const target = findRowById(state, rowId);
    if (!target) return false;
    const now = Date.now();
    target.a = 0;
    target.status = 'נמחק';
    target.deletedAt = now;
    target.updatedAt = now;
    target._dirty = true;
    state.cp = rebuildActiveCoupons(state.salCpRows);
    state.salCpLoaded = true;
    return true;
  }

  function softDeleteRow(state, cpIdx) {
    const item = state.cp[cpIdx];
    if (!item) return false;
    ensureRowsFromCp(state);
    const rIdx = findRowIndex(state, item);
    if (rIdx < 0) return false;
    return softDeleteRowById(state, state.salCpRows[rIdx].id);
  }

  /* === Stage 2: Local Voucher Text Parser === */
  function isPhoneLike(token, contextBefore = '') {
    const clean = String(token || '').replace(/[\s\-().]/g, '');
    if (/^(?:\+?972|0)(?:5\d{8}|[23489]\d{7}|7\d{8})$/.test(clean)) return true;
    if (/^1[78]00\d{6}$/.test(clean) || /^\*\d{3,5}$/.test(clean)) return true;
    if (/0(?:5\d|[234789]\d?)\s*[-–]?\s*$/.test(contextBefore)) return true;
    if (/(?:טלפון|טל['׳]?|חייגו|מוקד|שירות\s*לקוחות|וואטסאפ|whatsapp)\s*[:\-–]?\s*(?:\+?972|0)?[\d\-*\s]{0,6}$/i.test(contextBefore)) return true;
    return false;
  }

  function isDateLike(token) {
    return /^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(token) || /^\d{4}-\d{2}-\d{2}$/.test(token);
  }

  function parseExpiryFromText(text) {
    const rx = /(?:בתוקף\s*עד|תוקף\s*עד|למימוש\s*עד|תקף\s*עד|פג\s*תוקף|תוקף|עד)\s*[:\-–]?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}-\d{2}-\d{2})/i;
    const m = text.match(rx);
    if (!m) return '';
    let raw = m[1];
    const dmy = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
    if (dmy) {
      let yr = +dmy[3];
      if (yr < 100) yr += 2000;
      const mo = +dmy[2], dy = +dmy[1];
      if (mo >= 1 && mo <= 12 && dy >= 1 && dy <= 31) {
        return `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;
      }
    }
    return toISODate(raw);
  }

  function parseAmountFromText(text) {
    // Match amount near ₪ / ש"ח / שקלים while excluding %
    const cleaned = text.replace(/\d+(?:[.,]\d+)?\s*(?:%|אחוז(?:ים)?)/gi, ' ');
    const patterns = [
      /₪\s*([\d,]+(?:\.\d{1,2})?)/,
      /([\d,]+(?:\.\d{1,2})?)\s*(?:₪|ש["״']?ח|שקלים|שקל)(?!\s*%)/i
    ];
    for (const rx of patterns) {
      const m = cleaned.match(rx);
      if (m) {
        const v = Number(String(m[1]).replace(/,/g, ''));
        if (Number.isFinite(v) && v > 0) return v;
      }
    }
    return null;
  }

  function parseVoucherText(rawText, existingRows = []) {
    const text = String(rawText || '').trim();
    if (!text) {
      return { n: '', a: '', code: '', url: '', x: '', notes: '', missing: new Set(['n', 'a', 'code', 'x']) };
    }

    // 1. First HTTPS link (fallback to HTTP if no HTTPS link exists)
    const httpsMatch = text.match(/https:\/\/[^\s<>"'()]+/i);
    const urlMatch = httpsMatch || text.match(/http:\/\/[^\s<>"'()]+/i);
    const url = urlMatch ? urlMatch[0].replace(/[.,;:!?)\]]+$/, '') : '';
    const textNoUrls = text.replace(/https?:\/\/[^\s<>"'()]+/gi, ' ');

    // 2. Expiry
    const x = parseExpiryFromText(textNoUrls);

    // 3. Amount (never percentages)
    const amtNum = parseAmountFromText(textNoUrls);
    const a = amtNum !== null ? String(amtNum) : '';

    // 4. Code (labeled first, then long alphanumeric/digits, excluding phone numbers & dates)
    let code = '';
    const labeledRx = /(?:קוד(?:\s*(?:הטבה|קופון|שובר|מימוש|הנחה|אישור|קניה|קנייה))?|מספר\s*(?:שובר|קופון|זיכוי|כרטיס)|מס['׳]?\s*(?:שובר|קופון|זיכוי|כרטיס)|PIN|סיסמ[אה])\s*[:\-–]?\s*([A-Za-z0-9][A-Za-z0-9\-]{2,32})/gi;
    let lm;
    while ((lm = labeledRx.exec(textNoUrls)) !== null) {
      const cand = lm[1].replace(/[-]+$/, '');
      const before = textNoUrls.slice(Math.max(0, lm.index - 20), lm.index);
      if (cand && !isDateLike(cand) && !isPhoneLike(cand, before)) {
        code = cand;
        break;
      }
    }
    if (!code) {
      // Strip dates and amounts before scanning generic sequences
      const stripped = textNoUrls
        .replace(/\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b/g, ' ')
        .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ')
        .replace(/₪\s*[\d,.]+|[\d,.]+\s*(?:₪|ש["״']?ח|שקלים|שקל|%)/gi, ' ');
      const tokRx = /\b([A-Z0-9][A-Z0-9\-]{4,30})\b/gi;
      let tm;
      while ((tm = tokRx.exec(stripped)) !== null) {
        const cand = tm[1];
        const digitsOnly = cand.replace(/\D/g, '');
        const hasLetters = /[A-Za-z]/.test(cand);
        const before = stripped.slice(Math.max(0, tm.index - 24), tm.index);
        if (isDateLike(cand) || isPhoneLike(cand, before)) continue;
        // Require either >=6 chars with letters+digits or >=7 digits (or hyphenated code)
        if ((hasLetters && digitsOnly.length >= 2 && cand.length >= 6) || (!hasLetters && digitsOnly.length >= 7) || (cand.includes('-') && cand.length >= 8)) {
          code = cand;
          break;
        }
      }
    }

    // 5. Chain / Network match (saved names first, then known list)
    let n = '';
    const lower = text.toLowerCase();
    const savedNames = [...new Set((existingRows || []).filter(r => r && !r.deletedAt && r.n).map(r => String(r.n).trim()))]
      .sort((a, b) => b.length - a.length);
    for (const sName of savedNames) {
      if (sName.length >= 2 && lower.includes(sName.toLowerCase())) {
        n = sName;
        break;
      }
    }
    if (!n) {
      for (const [canon, aliases] of KNOWN_CHAINS) {
        if (aliases.some(al => lower.includes(al.toLowerCase()))) {
          n = canon;
          break;
        }
      }
    }

    const missing = new Set();
    if (!n) missing.add('n');
    if (!a) missing.add('a');
    if (!code && !url) missing.add('code');
    if (!x) missing.add('x');

    return { n, a, code, url, x, notes: text, missing };
  }

  function findDuplicateVoucher(code, url, existingRows = []) {
    const cNorm = String(code || '').trim().toLowerCase();
    const uNorm = String(url || '').trim().toLowerCase();
    if (!cNorm && !uNorm) return null;
    return (existingRows || []).find(r => {
      if (!r || r.deletedAt) return false;
      const rc = String(r.c || '').trim().toLowerCase();
      if (!rc) return false;
      return (cNorm && rc === cNorm) || (uNorm && rc === uNorm);
    }) || null;
  }

  /* === Stage 3: BarcodeDetector + Drive Folder + Drive OCR === */
  async function detectBarcodeFromFile(file) {
    if (!file || !file.type || !file.type.startsWith('image/')) return '';
    if (typeof BarcodeDetector === 'undefined') return '';
    try {
      let formats = ['qr_code', 'code_128', 'ean_13', 'ean_8', 'code_39', 'itf', 'upc_a', 'upc_e', 'pdf417', 'aztec', 'data_matrix'];
      if (typeof BarcodeDetector.getSupportedFormats === 'function') {
        const sup = await BarcodeDetector.getSupportedFormats();
        const filtered = formats.filter(f => sup.includes(f));
        if (filtered.length) formats = filtered;
      }
      const detector = new BarcodeDetector({ formats });
      if (typeof createImageBitmap === 'function') {
        const bmp = await createImageBitmap(file);
        try {
          const res = await detector.detect(bmp);
          if (res && res[0] && res[0].rawValue) return String(res[0].rawValue).trim();
        } finally {
          if (bmp.close) bmp.close();
        }
      }
    } catch (e) { }
    return '';
  }

  async function resolveVouchersFolderId(allowCreate = true) {
    if (typeof driveFetchWithRetry !== 'function') return '';
    const subName = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.vouchersSubFolder) || 'שוברים';
    if (vouchersFolderCacheId) {
      try {
        const chk = await driveFetchWithRetry(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(vouchersFolderCacheId)}?fields=id,trashed&supportsAllDrives=true`);
        if (chk.ok) {
          const cj = await chk.json();
          if (cj && !cj.trashed) return cj.id;
        }
      } catch (e) { }
      vouchersFolderCacheId = '';
    }

    const finId = typeof resolveFinanceFolderId === 'function' ? await resolveFinanceFolderId(false) : '';
    if (finId && typeof findFolderByName === 'function') {
      const existing = await findFolderByName(subName, finId);
      if (existing) { vouchersFolderCacheId = existing; return existing; }
    }

    // Fallback for partner account where "שוברים" was shared directly
    const safeSub = subName.replace(/'/g, "\\'");
    const qShared = `name='${safeSub}' and mimeType='application/vnd.google-apps.folder' and trashed=false and sharedWithMe=true`;
    const sRes = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/files?fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true&q=' + encodeURIComponent(qShared));
    if (sRes.ok) {
      const sj = await sRes.json();
      if (sj.files && sj.files[0]) { vouchersFolderCacheId = sj.files[0].id; return vouchersFolderCacheId; }
    }

    if (!allowCreate) return '';

    // Create Sedrix/פיננסי/שוברים if missing
    let parentFinId = finId;
    if (!parentFinId && typeof resolveFinanceFolderId === 'function') {
      parentFinId = await resolveFinanceFolderId(true);
      if (!parentFinId) {
        // Ensure Sedrix root exists first
        const rootName = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.receiptsRootFolder) || 'Sedrix';
        const rRes = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: rootName, mimeType: 'application/vnd.google-apps.folder' })
        });
        if (rRes.ok) parentFinId = await resolveFinanceFolderId(true);
      }
    }
    if (!parentFinId) return '';

    const cRes = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: subName, mimeType: 'application/vnd.google-apps.folder', parents: [parentFinId] })
    });
    if (!cRes.ok) return '';
    const created = await cRes.json();
    vouchersFolderCacheId = (created && created.id) || '';
    return vouchersFolderCacheId;
  }

  async function uploadAndOcrVoucherFile(file) {
    const folderId = await resolveVouchersFolderId(true);
    if (!folderId) throw new Error('לא ניתן לגשת לתיקיית השוברים בדרייב');

    const prep = (typeof prepareUploadBlob === 'function' && file.type && file.type.startsWith('image/'))
      ? await prepareUploadBlob(file, 2200, 2621440)
      : { blob: file, ext: (file.name.split('.').pop() || 'bin').toLowerCase(), mime: file.type || 'application/octet-stream' };

    const safeBase = String(file.name || 'voucher').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'שובר';
    const upName = `${safeBase}_${Date.now()}.${prep.ext}`;
    const boundary = '-------myMoneyVoucherBoundary' + Date.now();
    const metaJson = JSON.stringify({ name: upName, parents: [folderId] });
    const headPart = new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metaJson}\r\n--${boundary}\r\nContent-Type: ${prep.mime}\r\n\r\n`]);
    const tailPart = new Blob([`\r\n--${boundary}--`]);
    const multipart = new Blob([headPart, prep.blob, tailPart], { type: `multipart/related; boundary=${boundary}` });

    const upRes = await driveFetchWithRetry('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,webViewLink', {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body: multipart
    });
    if (!upRes.ok) throw new Error('העלאת הקובץ לדרייב נכשלה (' + upRes.status + ')');
    const uploaded = await upRes.json();
    const origFileId = uploaded.id;

    let ocrText = '';
    let tempDocId = '';
    try {
      const copyRes = await driveFetchWithRetry(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(origFileId)}/copy?ocrLanguage=he&supportsAllDrives=true&fields=id`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: '__tmp_ocr_' + Date.now(), mimeType: 'application/vnd.google-apps.document' })
        }
      );
      if (copyRes.ok) {
        const copyJson = await copyRes.json();
        tempDocId = copyJson && copyJson.id ? copyJson.id : '';
        if (tempDocId) {
          const expRes = await driveFetchWithRetry(
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(tempDocId)}/export?mimeType=${encodeURIComponent('text/plain')}&supportsAllDrives=true`
          );
          if (expRes.ok) {
            ocrText = (await expRes.text() || '').replace(/^\uFEFF/, '').trim();
          }
        }
      }
    } catch (e) {
      // OCR best-effort; original file is still saved
    } finally {
      if (tempDocId) {
        driveFetchWithRetry(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(tempDocId)}?supportsAllDrives=true`, {
          method: 'DELETE'
        }).catch(() => {});
      }
    }

    return { driveFileId: origFileId, ocrText };
  }

  function deleteDriveFileBestEffort(fileId) {
    if (!fileId || typeof driveFetchWithRetry !== 'function' || typeof token === 'undefined' || !token) return;
    driveFetchWithRetry(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`, {
      method: 'DELETE'
    }).catch(() => {});
  }

  /* === Stage 4: Web Share Target IndexedDB === */
  function openShareDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') { resolve(null); return; }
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

  async function readPendingShare() {
    try {
      const db = await openShareDb();
      if (!db) return null;
      return await new Promise(resolve => {
        const tx = db.transaction(SHARE_STORE, 'readonly');
        const req = tx.objectStore(SHARE_STORE).get('latest');
        req.onsuccess = () => { db.close(); resolve(req.result || null); };
        req.onerror = () => { db.close(); resolve(null); };
      });
    } catch (e) {
      return null;
    }
  }

  async function clearPendingShare() {
    try {
      const db = await openShareDb();
      if (!db) return;
      await new Promise(resolve => {
        const tx = db.transaction(SHARE_STORE, 'readwrite');
        tx.objectStore(SHARE_STORE).delete('latest');
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); resolve(); };
      });
    } catch (e) { }
  }

  async function processFileIntoAddModal(file, extraText = '') {
    if (!ui.addModal) return;
    ui.addModal.step = 'confirm';
    ui.addModal.mode = 'file';
    ui.addModal.busy = true;
    ui.addModal.statusMsg = 'סורק ברקוד ושומר עותק בדרייב...';
    ui.addModal.err = '';
    if (typeof draw === 'function') draw(true);

    const barcodeVal = await detectBarcodeFromFile(file);
    let driveFileId = '';
    let ocrText = '';

    if (typeof navigator !== 'undefined' && navigator.onLine !== false && typeof token !== 'undefined' && (token || (typeof ls === 'function' && ls('rt')))) {
      try {
        if (!token && typeof refresh === 'function') await refresh();
        if (token) {
          if (ui.addModal) { ui.addModal.statusMsg = 'מעלה לדרייב ומבצע זיהוי טקסט (OCR)...'; if (typeof draw === 'function') draw(true); }
          const res = await uploadAndOcrVoucherFile(file);
          driveFileId = res.driveFileId || '';
          ocrText = res.ocrText || '';
        }
      } catch (e) {
        if (ui.addModal) ui.addModal.err = 'שמירה/זיהוי בדרייב נכשלו — אפשר למלא ידנית';
      }
    } else if (ui.addModal) {
      ui.addModal.err = 'אופליין או לא מחובר לדרייב — התמונה לא הועלתה, אפשר למלא ידנית';
    }

    const combinedText = [extraText, ocrText].filter(Boolean).join('\n').trim();
    const rows = (typeof S !== 'undefined' && Array.isArray(S.salCpRows)) ? S.salCpRows : [];
    const parsed = parseVoucherText(combinedText, rows);

    if (barcodeVal) {
      if (/^https?:\/\//i.test(barcodeVal)) {
        if (!parsed.url) parsed.url = barcodeVal;
      } else {
        parsed.code = barcodeVal;
      }
      parsed.missing.delete('code');
    }

    if (!ui.addModal) {
      if (driveFileId) deleteDriveFileBestEffort(driveFileId);
      return;
    }

    const codeForDup = parsed.code || parsed.url;
    ui.addModal.n = parsed.n;
    ui.addModal.a = parsed.a;
    ui.addModal.code = parsed.code;
    ui.addModal.url = parsed.url;
    ui.addModal.x = parsed.x;
    ui.addModal.notes = parsed.notes || (barcodeVal ? `ברקוד שנסרק: ${barcodeVal}` : '');
    ui.addModal.driveFileId = driveFileId;
    ui.addModal.uploadedTempId = driveFileId;
    ui.addModal.missing = parsed.missing;
    ui.addModal.dupMatch = findDuplicateVoucher(parsed.code, parsed.url, rows);
    ui.addModal.busy = false;
    ui.addModal.statusMsg = '';
    if (typeof draw === 'function') draw(true);
  }

  async function checkPendingShare() {
    if (pendingShareHandled) return;
    if (typeof $ === 'undefined' || $('nav').hidden) return;
    const payload = await readPendingShare();
    if (!payload) return;
    pendingShareHandled = true;
    if (location.search.includes('shared=1')) {
      try { history.replaceState(null, '', location.pathname); } catch (e) { }
    }

    S.tab = 'more';
    S.sub = 'cp';
    ui.openRowId = null;
    const sharedText = [payload.title, payload.text, payload.url].filter(Boolean).join('\n').trim();
    const firstFileObj = Array.isArray(payload.files) && payload.files[0];

    if (firstFileObj && firstFileObj.data) {
      const file = new File([firstFileObj.data], firstFileObj.name || 'shared', { type: firstFileObj.type || 'image/jpeg' });
      openAddModal('file', true);
      await processFileIntoAddModal(file, sharedText);
    } else {
      openConfirmFromText(sharedText, true);
    }
  }

  /* === Stage 5: Wake Lock + Barcode/QR + Refresh === */
  async function acquireWakeLock() {
    if (typeof navigator === 'undefined' || !navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return;
    if (wakeLockSentinel) return;
    try {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
    } catch (e) {
      wakeLockSentinel = null;
    }
  }

  function releaseWakeLock() {
    if (wakeLockSentinel && typeof wakeLockSentinel.release === 'function') {
      wakeLockSentinel.release().catch(() => {});
    }
    wakeLockSentinel = null;
  }

  function renderCodeGraphics() {
    if (!ui.openRowId || typeof S === 'undefined') return;
    const row = findRowById(S, ui.openRowId);
    if (!row || !row.c) return;
    const code = String(row.c).trim();
    const box = document.getElementById('vp-code-graphic');
    if (!box) return;

    const isUrl = /^https?:\/\//i.test(code) || /^www\./i.test(code);
    const asciiOnly = /^[\x20-\x7E]+$/.test(code);
    const preferQr = isUrl || !asciiOnly || code.length > 32 || ui.barcodeMode === 'qr';

    box.innerHTML = '';
    if (!preferQr && typeof JsBarcode === 'function') {
      try {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.id = 'vp-barcode-svg';
        box.appendChild(svg);
        JsBarcode(svg, code, {
          format: 'CODE128',
          lineColor: '#000000',
          background: '#ffffff',
          width: 2.2,
          height: 86,
          displayValue: false,
          margin: 6
        });
        return;
      } catch (e) {
        box.innerHTML = '';
      }
    }
    if (typeof QRCode === 'function') {
      try {
        const qrDiv = document.createElement('div');
        box.appendChild(qrDiv);
        new QRCode(qrDiv, {
          text: code,
          width: 196,
          height: 196,
          colorDark: '#000000',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel ? QRCode.CorrectLevel.M : 0
        });
        return;
      } catch (e) {
        box.innerHTML = '';
      }
    }
    box.innerHTML = '<div class="mut" style="font-size:11.5px;color:#475569">הצגת קוד טקסטואלי</div>';
  }

  function afterDraw() {
    if (typeof S !== 'undefined' && S.tab === 'more' && S.sub === 'cp') {
      if (ui.openRowId) {
        renderCodeGraphics();
        acquireWakeLock();
      } else {
        releaseWakeLock();
      }
    } else {
      releaseWakeLock();
    }
  }

  async function onEnterScreen(forceCheck = false) {
    if (typeof S === 'undefined') return;
    if (typeof hasSalCpDirty === 'function' && hasSalCpDirty()) {
      if (typeof navigator === 'undefined' || navigator.onLine !== false) syncSalCpToDrive();
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (!forceCheck && Date.now() - lastRefreshAt < 2500) return;
    if (refreshPromise) return refreshPromise;
    lastRefreshAt = Date.now();
    refreshPromise = (async () => {
      try {
        if (typeof token === 'undefined' || !token) {
          if (typeof ls === 'function' && ls('rt') && typeof refresh === 'function') {
            const ok = await refresh();
            if (!ok) return;
          } else return;
        }
        if (typeof getSalCpBuffer === 'function' && typeof parseSalCpBuffer === 'function') {
          const buf = await getSalCpBuffer('salcp');
          if (buf && !(typeof hasSalCpDirty === 'function' && hasSalCpDirty())) {
            applySalCpData(parseSalCpBuffer(buf));
            if (typeof saveSnap === 'function') saveSnap();
            if (typeof fileSig !== 'undefined' && fileSig.salcp && typeof ls === 'function') ls('fm_salcp', fileSig.salcp);
            S.salCpErr = '';
            if (S.tab === 'more' && S.sub === 'cp' && typeof drawKeepScroll === 'function') drawKeepScroll();
          }
        }
      } catch (e) {
        // Silent fallback to local cache when offline/transient error
      } finally {
        refreshPromise = null;
      }
    })();
    return refreshPromise;
  }

  /* === Stage 6: Partner Sharing via Drive Permissions API === */
  async function loadSharePermissions() {
    if (!ui.shareModal) return;
    ui.shareModal.loading = true;
    ui.shareModal.err = '';
    if (typeof draw === 'function') draw(true);
    try {
      let fileId = (typeof salCpDriveMeta !== 'undefined' && salCpDriveMeta && salCpDriveMeta.fileId) || '';
      if (!fileId && typeof findSalCpDriveFile === 'function') {
        const finId = typeof resolveFinanceFolderId === 'function' ? await resolveFinanceFolderId(false) : '';
        const f0 = await findSalCpDriveFile(finId);
        if (f0) fileId = f0.id;
      }
      if (!fileId) throw new Error('קובץ השוברים עדיין לא סונכרן לדרייב');
      const res = await driveFetchWithRetry(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions?supportsAllDrives=true&fields=permissions(id,emailAddress,displayName,role,type)`);
      if (!res.ok) throw new Error('לא ניתן לקרוא הרשאות שיתוף (' + res.status + ')');
      const j = await res.json();
      if (ui.shareModal) {
        ui.shareModal.perms = Array.isArray(j.permissions) ? j.permissions : [];
        ui.shareModal.loading = false;
      }
    } catch (e) {
      if (ui.shareModal) {
        ui.shareModal.err = (e && e.message) ? e.message : String(e || '');
        ui.shareModal.loading = false;
      }
    }
    if (typeof draw === 'function') draw(true);
  }

  async function grantPartnerShare(email) {
    if (!ui.shareModal) return;
    const cleanEmail = String(email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      ui.shareModal.err = 'נא להזין כתובת אימייל תקינה של Google';
      if (typeof draw === 'function') draw(true);
      return;
    }
    ui.shareModal.busy = true;
    ui.shareModal.err = '';
    ui.shareModal.okMsg = '';
    if (typeof draw === 'function') draw(true);

    try {
      if (typeof hasSalCpDirty === 'function' && hasSalCpDirty() && typeof syncSalCpToDrive === 'function') {
        await syncSalCpToDrive();
      }
      let fileId = (typeof salCpDriveMeta !== 'undefined' && salCpDriveMeta && salCpDriveMeta.fileId) || '';
      if (!fileId && typeof findSalCpDriveFile === 'function') {
        const finId = typeof resolveFinanceFolderId === 'function' ? await resolveFinanceFolderId(false) : '';
        const f0 = await findSalCpDriveFile(finId);
        if (f0) fileId = f0.id;
      }
      if (!fileId) throw new Error('יש לשמור קובץ שכר_וקופונים.xlsx בדרייב לפני השיתוף');

      const vFolderId = await resolveVouchersFolderId(true);

      const grantOne = async targetId => {
        const res = await driveFetchWithRetry(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(targetId)}/permissions?supportsAllDrives=true&sendNotificationEmail=true`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: 'writer', type: 'user', emailAddress: cleanEmail })
          }
        );
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error((errJson.error && errJson.error.message) || ('שגיאה בשיתוף (' + res.status + ')'));
        }
      };

      await grantOne(fileId);
      if (vFolderId) await grantOne(vFolderId);

      if (ui.shareModal) {
        ui.shareModal.email = '';
        ui.shareModal.okMsg = `שותף בהצלחה עם ${cleanEmail} (הרשאת עריכה לקובץ ולתיקיית שוברים) ✓`;
      }
      await loadSharePermissions();
    } catch (e) {
      if (ui.shareModal) ui.shareModal.err = (e && e.message) ? e.message : String(e || '');
    } finally {
      if (ui.shareModal) ui.shareModal.busy = false;
      if (typeof draw === 'function') draw(true);
    }
  }

  async function revokePartnerShare(permId) {
    if (!ui.shareModal || !permId) return;
    ui.shareModal.busy = true;
    ui.shareModal.err = '';
    if (typeof draw === 'function') draw(true);
    try {
      const fileId = (typeof salCpDriveMeta !== 'undefined' && salCpDriveMeta && salCpDriveMeta.fileId) || '';
      if (fileId) {
        await driveFetchWithRetry(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions/${encodeURIComponent(permId)}?supportsAllDrives=true`, {
          method: 'DELETE'
        });
      }
      const vFolderId = await resolveVouchersFolderId(false);
      if (vFolderId) {
        // Best-effort matching permission delete on folder
        const pRes = await driveFetchWithRetry(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(vFolderId)}/permissions?supportsAllDrives=true&fields=permissions(id,emailAddress)`);
        if (pRes.ok) {
          const pj = await pRes.json();
          const targetPerm = (ui.shareModal.perms || []).find(p => p.id === permId);
          const matchFolderPerm = targetPerm && targetPerm.emailAddress && (pj.permissions || []).find(p => p.emailAddress === targetPerm.emailAddress);
          if (matchFolderPerm) {
            await driveFetchWithRetry(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(vFolderId)}/permissions/${encodeURIComponent(matchFolderPerm.id)}?supportsAllDrives=true`, { method: 'DELETE' });
          }
        }
      }
      await loadSharePermissions();
    } catch (e) {
      if (ui.shareModal) ui.shareModal.err = (e && e.message) ? e.message : String(e || '');
    } finally {
      if (ui.shareModal) ui.shareModal.busy = false;
      if (typeof draw === 'function') draw(true);
    }
  }

  /* === Modal State Helpers === */
  function openAddModal(mode = 'paste', fromShare = false) {
    ui.openRowId = null;
    ui.addModal = {
      step: mode === 'manual' ? 'confirm' : 'choose',
      mode,
      pasteText: '',
      n: '',
      a: '',
      code: '',
      url: '',
      x: '',
      vType: '',
      vCat: '',
      notes: '',
      driveFileId: '',
      missing: new Set(),
      dupMatch: null,
      busy: false,
      statusMsg: '',
      err: '',
      fromShare,
      uploadedTempId: ''
    };
    if (typeof draw === 'function') draw(true);
    if (mode === 'paste') {
      setTimeout(() => { const el = document.getElementById('vp-paste-txt'); el && el.focus(); }, 60);
    } else if (mode === 'manual') {
      setTimeout(() => { const el = document.getElementById('vp-f-name'); el && el.focus(); }, 60);
    }
  }

  function openConfirmFromText(rawText, fromShare = false) {
    const rows = (typeof S !== 'undefined' && Array.isArray(S.salCpRows)) ? S.salCpRows : [];
    const parsed = parseVoucherText(rawText, rows);
    ui.openRowId = null;
    ui.addModal = {
      step: 'confirm',
      mode: 'paste',
      pasteText: rawText,
      n: parsed.n,
      a: parsed.a,
      code: parsed.code,
      url: parsed.url,
      x: parsed.x,
      vType: '',
      vCat: '',
      notes: parsed.notes,
      driveFileId: '',
      missing: parsed.missing,
      dupMatch: findDuplicateVoucher(parsed.code, parsed.url, rows),
      busy: false,
      statusMsg: '',
      err: '',
      fromShare,
      uploadedTempId: ''
    };
    if (typeof draw === 'function') draw(true);
  }

  function closeAddModal(wasSaved = false) {
    if (!ui.addModal) return;
    if (!wasSaved && ui.addModal.uploadedTempId) {
      deleteDriveFileBestEffort(ui.addModal.uploadedTempId);
    }
    if (ui.addModal.fromShare) {
      clearPendingShare();
    }
    ui.addModal = null;
    if (typeof draw === 'function') draw(true);
  }

  function syncAddFormFromDom() {
    if (!ui.addModal || ui.addModal.step !== 'confirm') return;
    const g = id => document.getElementById(id);
    if (g('vp-f-name')) ui.addModal.n = g('vp-f-name').value;
    if (g('vp-f-amt')) ui.addModal.a = g('vp-f-amt').value;
    if (g('vp-f-code')) ui.addModal.code = g('vp-f-code').value;
    if (g('vp-f-url')) ui.addModal.url = g('vp-f-url').value;
    if (g('vp-f-exp')) ui.addModal.x = g('vp-f-exp').value;
    if (g('vp-f-type')) ui.addModal.vType = g('vp-f-type').value;
    if (g('vp-f-cat')) ui.addModal.vCat = g('vp-f-cat').value;
    if (g('vp-f-notes')) ui.addModal.notes = g('vp-f-notes').value;
  }

  /* === Rendering === */
  function expiryBadgeHtml(isoStr, isArchived = false) {
    if (!isoStr) return '';
    const days = daysUntilExpiry(isoStr);
    if (days === null) return '';
    const dlFn = typeof dl === 'function' ? dl : (d => toISODate(d));
    const dt = parseDateSafe(isoStr);
    if (days < 0) return `<span class="vp-exp-badge exp">פג (${dlFn(dt)})</span>`;
    if (days <= 14) return `<span class="vp-exp-badge crit">${days === 0 ? 'פג היום!' : `עוד ${days} ימים`}</span>`;
    if (days <= 45) return `<span class="vp-exp-badge warn">עוד ${days} ימים</span>`;
    return `<span class="vp-exp-badge ok">עד ${dlFn(dt)}</span>`;
  }

  function buildFilteredList(S, getOrderedCoupons) {
    ensureRowsFromCp(S);
    const activeRows = (S.salCpRows || []).filter(isRowActive);
    const archivedRows = (S.salCpRows || []).filter(isRowArchived);
    const sourceRows = ui.viewTab === 'archive' ? archivedRows : activeRows;

    const q = String(ui.q || '').trim().toLowerCase();
    let list = sourceRows.filter(r => {
      if (ui.catFilter && String(r.vCat || '') !== ui.catFilter) return false;
      if (!q) return true;
      const hay = `${r.n || ''} ${r.c || ''} ${r.vType || ''} ${r.vCat || ''} ${r.notes || ''}`.toLowerCase();
      return hay.includes(q);
    });

    if (ui.viewTab === 'active' && (ui.sortMode === 'manual' || S.cpOrderEdit)) {
      const asCp = list.map(mapRowToCp);
      const ordered = getOrderedCoupons(asCp);
      const idOrder = new Map(ordered.map((it, idx) => [String(it.c._id), idx]));
      list = [...list].sort((a, b) => (idOrder.get(String(a.id)) ?? 9999) - (idOrder.get(String(b.id)) ?? 9999));
    } else if (ui.viewTab === 'active') {
      // Nearest expiry first (null expiry at bottom)
      list = [...list].sort((a, b) => {
        const da = daysUntilExpiry(a.x);
        const db = daysUntilExpiry(b.x);
        const ka = da === null ? 999999 : da;
        const kb = db === null ? 999999 : db;
        if (ka !== kb) return ka - kb;
        return String(a.n || '').localeCompare(String(b.n || ''), 'he');
      });
    } else {
      list = [...list].sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));
    }

    return { activeRows, archivedRows, list };
  }

  function renderCardsGridHtml(ctx) {
    const { S, esc, fmt, COL, cpUrlOf, getOrderedCoupons } = ctx;
    const { activeRows, archivedRows, list } = buildFilteredList(S, getOrderedCoupons);
    const ordEd = ui.viewTab === 'active' && !!S.cpOrderEdit;

    if (!list.length) {
      if (ui.viewTab === 'active' && !activeRows.length) {
        const emptyMsg = S.salCpErr
          ? esc(S.salCpErr)
          : (S.salCpLoaded
            ? 'הארנק ריק כרגע. לחץ על "+ שובר" להוספה מהירה מהודעה, תמונה או ידנית.'
            : 'השוברים נטענים מהדרייב, או שאפשר להוסיף שובר ראשון כבר עכשיו.');
        return `<div class="card pw-empty-card">
          <p class="mut" style="margin:0 0 12px">${emptyMsg}</p>
          <button type="button" class="pr" data-vp-add-open="paste" style="background:var(--g);color:#fff;padding:10px 18px">+ הוסף שובר ראשון</button>
        </div>`;
      }
      return `<div class="card pw-empty-card"><p class="mut" style="margin:0">${ui.viewTab === 'archive' ? 'אין שוברים בארכיון.' : 'לא נמצאו שוברים התואמים לחיפוש או לסינון.'}</p></div>`;
    }

    return `<div class="cp-grid ${ordEd ? 'ord-mode' : ''}">${list.map((r, idx) => {
      const codeStr = String(r.c || '').trim();
      const codeUrl = cpUrlOf(codeStr);
      const codeBadge = codeStr ? (codeUrl ? '🔗 קישור' : `🔑 ${esc(codeStr)}`) : 'ללא קוד';
      const expBadge = expiryBadgeHtml(r.x, ui.viewTab === 'archive');
      const archTag = ui.viewTab === 'archive'
        ? (isExpiredDate(r.x) ? '' : '<span class="vp-exp-badge ok">נוצל</span>')
        : '';
      const metaSub = [r.vType, r.vCat].filter(Boolean).map(esc).join(' · ');
      const colorIdx = Math.abs(String(r.id).split('').reduce((s, ch) => s + ch.charCodeAt(0), 0)) % 8;

      const actionBtn = ordEd
        ? `<div class="ord-card-ctrls">
            <span class="ord-pos-badge">#${idx + 1}</span>
            <button type="button" class="med-btn" data-vp-mv="${esc(r.id)}:-1" ${idx === 0 ? 'disabled' : ''} aria-label="הזז למעלה">▲</button>
            <button type="button" class="med-btn" data-vp-mv="${esc(r.id)}:1" ${idx === list.length - 1 ? 'disabled' : ''} aria-label="הזז למטה">▼</button>
          </div>`
        : (codeStr ? `<button type="button" class="pr cp-act-btn" data-vp-quick-act="${esc(r.id)}">${codeUrl ? 'פתח' : 'העתק קוד'}</button>` : '');

      return `<div class="cp pw-cp-item ${ordEd ? 'ord-card' : ''} ${ui.viewTab === 'archive' ? 'vp-archive-card' : ''}" ${ordEd ? '' : `data-vp-open="${esc(r.id)}" role="button" tabindex="0"`}>
        <div class="cp-top-row">
          <div class="am" style="background:${COL[colorIdx]}">${hasAmount(r.a) ? fmt(r.a) : 'ללא סכום'}</div>
          <div class="cp-info">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
              <b class="cp-title">${esc(r.n)}</b>
              ${expBadge || archTag}
            </div>
            <div class="cp-meta-row">
              <span class="cp-code-txt">${codeBadge}${metaSub ? ` · ${metaSub}` : ''}</span>
            </div>
          </div>
        </div>
        <div class="cp-bot-row">
          <span class="cp-hint">${ordEd ? 'התאם מיקום ברשימה' : (r.driveFileId ? '📎 קובץ מצורף · לחץ לפתיחה' : 'לחץ לשימוש ועריכה')}</span>
          ${actionBtn}
        </div>
      </div>`;
    }).join('')}</div>`;
  }

  function renderAddModal(ctx) {
    const m = ui.addModal;
    if (!m) return '';
    const { esc, fmt } = ctx;

    const modeTabs = m.step === 'choose' || m.mode !== 'manual' ? `<div class="vp-mode-tabs">
      <button type="button" class="chip2 ${m.mode === 'paste' ? 'on' : ''}" data-vp-add-mode="paste">📋 הדבקת טקסט</button>
      <button type="button" class="chip2 ${m.mode === 'file' ? 'on' : ''}" data-vp-add-mode="file">📷 תמונה / PDF</button>
      <button type="button" class="chip2 ${m.mode === 'manual' ? 'on' : ''}" data-vp-add-mode="manual">✎ ידני</button>
    </div>` : '';

    let bodyHtml = '';
    if (m.busy) {
      bodyHtml = `<div class="card" style="text-align:center;padding:24px 14px">
        <div style="font-size:26px;margin-bottom:8px">⏳</div>
        <b>${esc(m.statusMsg || 'מעבד...')}</b>
      </div>`;
    } else if (m.step === 'choose' && m.mode === 'paste') {
      bodyHtml = `<div>
        <label class="wf-lbl">הדבק הודעה מוואטסאפ או SMS</label>
        <textarea id="vp-paste-txt" class="wf-inp" rows="5" placeholder="למשל: קיבלת שובר 150 ₪ לרמי לוי! קוד: 98765432 בתוקף עד 31/12/2027">${esc(m.pasteText || '')}</textarea>
        <div class="row" style="margin-top:12px;padding:0;gap:8px">
          <button type="button" class="pr" data-vp-parse-text style="flex:1;background:var(--g);color:#fff;padding:11px">זהה פרטים והמשך ←</button>
        </div>
      </div>`;
    } else if (m.step === 'choose' && m.mode === 'file') {
      bodyHtml = `<div style="display:grid;gap:10px;padding:4px 0">
        <p class="mut" style="margin:0;font-size:12.5px">בחר תמונה או PDF של השובר. הקובץ יישמר בתיקיית <code>Sedrix/פיננסי/שוברים</code>, וייסרק מקומית (ברקוד/QR) וב־OCR של Google Drive.</p>
        <label class="pr" style="display:block;text-align:center;background:var(--g);color:#fff;padding:12px;border-radius:12px;cursor:pointer">
          📁 בחר תמונה או PDF
          <input id="vp-file-inp" type="file" accept="image/*,application/pdf" style="display:none">
        </label>
        <label class="chip2" style="display:block;text-align:center;padding:11px;cursor:pointer">
          📷 צלם שובר במצלמה
          <input id="vp-cam-inp" type="file" accept="image/*" capture="environment" style="display:none">
        </label>
      </div>`;
    } else {
      const missCls = f => (m.missing && m.missing.has(f) && !String(m[f] || '').trim()) ? 'vp-inp-miss' : '';
      const imgPreview = m.driveFileId
        ? `<div style="margin-bottom:10px;text-align:center"><img class="vp-img-preview" src="${esc(typeof driveThumbUrl === 'function' ? driveThumbUrl(m.driveFileId) : '')}" data-did="${esc(m.driveFileId)}" alt="תצוגה מקדימה" onerror="this.style.display='none'"></div>`
        : '';
      const dupBanner = m.dupMatch
        ? `<div class="vp-dup-warn">⚠️ <b>אזהרת כפילות:</b> קוד זה כבר קיים בארנק בשובר <b>"${esc(m.dupMatch.n)}"</b> (${esc(m.dupMatch.status || 'פעיל')}, יתרה ${hasAmount(m.dupMatch.a) ? fmt(m.dupMatch.a) : 'ללא סכום'}).</div>`
        : '';
      const errBanner = m.err ? `<div class="vp-warn-box">${esc(m.err)}</div>` : '';

      bodyHtml = `<div>
        ${errBanner}<div id="vp-dup-slot">${dupBanner}</div>${imgPreview}
        <label class="wf-lbl">שם הרשת / השובר ${missCls('n') ? '<span style="color:#d97706">· לא זוהה</span>' : ''}</label>
        <input id="vp-f-name" class="wf-inp ${missCls('n')}" type="text" placeholder="למשל: רמי לוי / BuyMe" value="${esc(m.n)}">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
          <div>
            <label class="wf-lbl">סכום / יתרה (₪) ${missCls('a') ? '<span style="color:#d97706">· לא זוהה</span>' : ''}</label>
            <input id="vp-f-amt" class="wf-inp ${missCls('a')}" type="number" inputmode="decimal" min="0" step="0.01" placeholder="100" value="${esc(m.a)}">
          </div>
          <div>
            <label class="wf-lbl">תוקף ${missCls('x') ? '<span style="color:#d97706">· ריק = ללא תוקף</span>' : ''}</label>
            <input id="vp-f-exp" class="wf-inp ${missCls('x')}" type="date" value="${esc(m.x)}">
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
          <div>
            <label class="wf-lbl">קוד שובר ${missCls('code') ? '<span style="color:#d97706">· לא זוהה</span>' : ''}</label>
            <input id="vp-f-code" class="wf-inp ${missCls('code')}" type="text" placeholder="קוד או מספר שובר" value="${esc(m.code)}">
          </div>
          <div>
            <label class="wf-lbl">קישור למימוש (אופציונלי)</label>
            <input id="vp-f-url" class="wf-inp" type="url" placeholder="https://..." value="${esc(m.url)}">
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
          <div>
            <label class="wf-lbl">סוג</label>
            <select id="vp-f-type" class="wf-inp">
              <option value="">בחר סוג...</option>
              ${TYPES.map(t => `<option value="${esc(t)}" ${m.vType === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="wf-lbl">קטגוריה</label>
            <select id="vp-f-cat" class="wf-inp">
              <option value="">בחר קטגוריה...</option>
              ${CATEGORIES.map(c => `<option value="${esc(c)}" ${m.vCat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
          </div>
        </div>
        <label class="wf-lbl" style="margin-top:8px">הערות / טקסט מקורי</label>
        <textarea id="vp-f-notes" class="wf-inp" rows="3" placeholder="הערות נוספות...">${esc(m.notes)}</textarea>
        <div class="row" style="margin-top:12px;padding:0;gap:8px">
          <button type="button" class="pr" data-vp-add-save style="flex:1;background:var(--g);color:#fff;padding:11px">שמור שובר ✓</button>
        </div>
      </div>`;
    }

    return `<div class="ms-back" data-vp-add-close>
      <div class="ms-sheet" style="max-width:460px">
        <div class="ms-grab"></div>
        <div class="row" style="padding:0 0 8px">
          <h2 style="margin:0">🎟️ הוספת שובר</h2>
          <button type="button" class="chip2" data-vp-add-close style="padding:4px 10px;font-size:12px">✕</button>
        </div>
        ${modeTabs}
        ${bodyHtml}
      </div>
    </div>`;
  }

  function renderOpenCardModal(ctx) {
    if (!ui.openRowId) return '';
    const { S, esc, fmt, cpUrlOf, dl } = ctx;
    const row = findRowById(S, ui.openRowId);
    if (!row || row.deletedAt) return '';

    const code = String(row.c || '').trim();
    const url = cpUrlOf(code) || (String(row.notes || '').match(/https?:\/\/[^\s<>"'()]+/i) || [''])[0];
    const isCodeUrl = !!cpUrlOf(code);
    const asciiBarcodeOk = code && !isCodeUrl && /^[\x20-\x7E]+$/.test(code) && code.length <= 32;
    const expBadge = expiryBadgeHtml(row.x, isRowArchived(row));
    const hist = Array.isArray(row.history) ? row.history : [];
    const fileUrl = row.driveFileId
      ? (typeof fixDriveUrl === 'function' ? fixDriveUrl(`https://drive.google.com/file/d/${encodeURIComponent(row.driveFileId)}/view`) : `https://drive.google.com/file/d/${encodeURIComponent(row.driveFileId)}/view`)
      : '';
    const imgSrc = row.driveFileId ? (typeof driveBigThumbUrl === 'function' ? driveBigThumbUrl(row.driveFileId) : '') : '';

    return `<div class="ms-back" data-vp-close>
      <div class="ms-sheet" style="max-width:460px">
        <div class="ms-grab"></div>
        <div class="row" style="padding:0 0 8px;gap:8px">
          <div style="min-width:0">
            <h2 style="margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">🎟️ ${esc(row.n)}</h2>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">
              ${row.vType ? `<span class="chip">${esc(row.vType)}</span>` : ''}
              ${row.vCat ? `<span class="chip">${esc(row.vCat)}</span>` : ''}
              ${expBadge}
            </div>
          </div>
          <button type="button" class="chip2" data-vp-close style="padding:4px 10px;font-size:12px">✕</button>
        </div>

        <div class="card hg" style="padding:14px;margin:6px 0 12px">
          <div class="row" style="padding:0">
            <div>
              <div class="lb">יתרה זמינה</div>
              <div class="big" style="font-size:28px">${hasAmount(row.a) ? fmt(row.a) : 'ללא סכום'}</div>
            </div>
            ${hasAmount(row.init) && Number(row.init) > 0 && hasAmount(row.a) && Number(row.init) !== Number(row.a) ? `<div style="text-align:end"><div class="lb">סכום מקורי</div><b>${fmt(row.init)}</b></div>` : ''}
          </div>
        </div>

        ${code ? `<div class="vp-barcode-box">
          <div id="vp-code-graphic" style="min-height:60px;display:flex;align-items:center;justify-content:center;width:100%"></div>
          <div class="vp-code-text">${esc(code)}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center">
            <button type="button" class="pr" data-vp-copy="${esc(row.id)}" style="background:var(--b);color:#fff;padding:8px 14px;font-size:12.5px">העתק קוד 📋</button>
            ${asciiBarcodeOk ? `<button type="button" class="chip2" data-vp-bmode="${ui.barcodeMode === 'qr' ? 'barcode' : 'qr'}" style="color:#111827;border-color:#cbd5e1;background:#f8fafc;padding:7px 11px;font-size:12px">${ui.barcodeMode === 'qr' ? 'הצג ברקוד' : 'הצג QR'}</button>` : ''}
            ${url ? `<button type="button" class="pr" data-l="${encodeURIComponent(url)}" style="background:var(--g);color:#fff;padding:8px 14px;font-size:12.5px">פתח קישור ↗</button>` : ''}
          </div>
        </div>` : (url ? `<div style="margin-bottom:12px"><button type="button" class="pr" data-l="${encodeURIComponent(url)}" style="width:100%;background:var(--b);color:#fff;padding:11px">פתח קישור למימוש ↗</button></div>` : '')}

        ${hasAmount(row.a) && Number(row.a) > 0 ? `<div class="card" style="padding:12px;margin:0 0 12px">
          <div class="lb" style="margin-bottom:6px">מימוש בקופה</div>
          ${ui.redeemErr ? `<div class="vp-warn-box" style="margin-bottom:8px">${esc(ui.redeemErr)}</div>` : ''}
          <div style="display:flex;gap:8px;align-items:center">
            <input id="vp-redeem-amt" class="wf-inp" type="number" inputmode="decimal" min="0.01" step="0.01" max="${Number(row.a) || 0}" placeholder="סכום שמומש (₪)" value="${Number(row.a) || ''}" style="flex:1;margin:0">
            <button type="button" class="pr" data-vp-redeem="${esc(row.id)}" style="background:var(--g);color:#fff;padding:10px 16px;white-space:nowrap">מימשתי ✓</button>
          </div>
        </div>` : (!hasAmount(row.a) && (row.status || 'פעיל') === 'פעיל' ? `<div class="card" style="padding:12px;margin:0 0 12px">
          <div class="lb" style="margin-bottom:6px">סטטוס שימוש</div>
          <button type="button" class="pr" data-vp-mark-used="${esc(row.id)}" style="width:100%;background:var(--g);color:#fff;padding:10px 16px">סמן כנוצל ✓</button>
        </div>` : '')}

        ${row.driveFileId ? `<div class="card" style="padding:12px;margin:0 0 12px">
          <div class="row" style="padding:0">
            <b style="font-size:13px">📎 הקובץ המקורי</b>
            <button type="button" class="chip2" data-l="${encodeURIComponent(fileUrl)}" style="padding:5px 10px;font-size:12px">פתח בדרייב ↗</button>
          </div>
          ${imgSrc ? `<img class="vp-img-preview" src="${esc(imgSrc)}" data-did="${esc(row.driveFileId)}" data-vp-zoom="${esc(row.driveFileId)}" alt="צפייה בתמונה המקורית" onerror="this.style.display='none'">` : ''}
        </div>` : ''}

        ${hist.length ? `<div class="card" style="padding:12px;margin:0 0 12px">
          <b style="font-size:13px">היסטוריית מימושים (${hist.length})</b>
          <div class="vp-hist-list">${hist.map(h => {
            const hd = parseDateSafe(h.d);
            const dStr = hd ? dl(hd) : '';
            return `<div class="vp-hist-item">
              <span><b>${fmt(h.a)}</b> · <span class="mut">${esc(dStr)}</span></span>
              <button type="button" class="chip2" data-vp-undo="${esc(row.id)}:${esc(h.id)}" style="padding:4px 10px;font-size:11.5px;color:var(--r)">ביטול</button>
            </div>`;
          }).join('')}</div>
        </div>` : ''}

        <details class="ct" ${ui.editOpen ? 'open' : ''}>
          <summary><span>✎ עריכת פרטי שובר</span></summary>
          <div style="padding-top:10px">
            <label class="wf-lbl">שם הרשת / השובר</label>
            <input id="vp-e-name" class="wf-inp" type="text" value="${esc(row.n)}">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
              <div>
                <label class="wf-lbl">יתרה נוכחית (₪)</label>
                <input id="vp-e-amt" class="wf-inp" type="number" inputmode="decimal" min="0" step="0.01" placeholder="ללא סכום" value="${hasAmount(row.a) ? Number(row.a) : ''}">
              </div>
              <div>
                <label class="wf-lbl">תוקף</label>
                <input id="vp-e-exp" class="wf-inp" type="date" value="${esc(row.x || '')}">
              </div>
            </div>
            <label class="wf-lbl" style="margin-top:8px">קוד / קישור</label>
            <input id="vp-e-code" class="wf-inp" type="text" value="${esc(row.c || '')}">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
              <div>
                <label class="wf-lbl">סוג</label>
                <select id="vp-e-type" class="wf-inp">
                  <option value="">—</option>
                  ${TYPES.map(t => `<option value="${esc(t)}" ${row.vType === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="wf-lbl">קטגוריה</label>
                <select id="vp-e-cat" class="wf-inp">
                  <option value="">—</option>
                  ${CATEGORIES.map(c => `<option value="${esc(c)}" ${row.vCat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                </select>
              </div>
            </div>
            <label class="wf-lbl" style="margin-top:8px">הערות</label>
            <textarea id="vp-e-notes" class="wf-inp" rows="2">${esc(row.notes || '')}</textarea>
            <div class="row" style="margin-top:12px;padding:0;gap:8px">
              <button type="button" class="pr" data-vp-edit-save="${esc(row.id)}" style="flex:1;background:var(--g);color:#fff;padding:10px">שמור עדכון ✓</button>
              <button type="button" class="chip2" data-vp-del="${esc(row.id)}" style="color:var(--r);padding:9px 12px">מחק שובר</button>
            </div>
          </div>
        </details>
      </div>
    </div>`;
  }

  function renderShareModal(ctx) {
    const sm = ui.shareModal;
    if (!sm) return '';
    const { esc } = ctx;
    const nonOwners = (sm.perms || []).filter(p => p && p.role !== 'owner');
    return `<div class="ms-back" data-vp-share-close>
      <div class="ms-sheet" style="max-width:440px">
        <div class="ms-grab"></div>
        <div class="row" style="padding:0 0 8px">
          <h2 style="margin:0">👥 שיתוף ארנק השוברים</h2>
          <button type="button" class="chip2" data-vp-share-close style="padding:4px 10px;font-size:12px">✕</button>
        </div>
        <div class="vp-dup-warn">
          ⚠️ <b>שימו לב:</b> מתן הרשאת עריכה ישתף את קובץ <code>שכר_וקופונים.xlsx</code> (שכולל גם את גיליון מחשבון השכר) ואת תיקיית <code>שוברים</code>. כל מכשיר ממזג אוטומטית לפני כתיבה ומרענן בכל פתיחה.
        </div>
        ${sm.err ? `<div class="vp-warn-box">${esc(sm.err)}</div>` : ''}
        ${sm.okMsg ? `<div class="card" style="padding:9px 11px;margin:0 0 10px;border-color:var(--g);color:var(--g);font-size:12.5px">${esc(sm.okMsg)}</div>` : ''}
        <label class="wf-lbl">כתובת Google (Gmail) של בת הזוג</label>
        <div style="display:flex;gap:8px;margin-bottom:12px">
          <input id="vp-share-email" class="wf-inp" type="email" placeholder="partner@gmail.com" value="${esc(sm.email || '')}" style="flex:1;margin:0">
          <button type="button" class="pr" data-vp-share-grant ${sm.busy ? 'disabled' : ''} style="background:var(--g);color:#fff;padding:10px 14px;white-space:nowrap">${sm.busy ? 'משתף...' : 'שתף ✓'}</button>
        </div>
        <div class="lb" style="margin-bottom:6px">משותפים כרגע</div>
        ${sm.loading ? '<p class="mut" style="font-size:12.5px">טוען הרשאות...</p>' : (
          nonOwners.length
            ? `<div style="display:grid;gap:6px">${nonOwners.map(p => `<div class="vp-share-row">
                <span><b>${esc(p.emailAddress || p.displayName || 'משתמש')}</b> <small class="mut">(${esc(p.role)})</small></span>
                <button type="button" class="chip2" data-vp-share-revoke="${esc(p.id)}" ${sm.busy ? 'disabled' : ''} style="color:var(--r);padding:4px 9px;font-size:11.5px">הסר</button>
              </div>`).join('')}</div>`
            : '<p class="mut" style="font-size:12.5px;margin:0">הקובץ פרטי ואינו משותף כרגע.</p>'
        )}
      </div>
    </div>`;
  }

  function renderZoomModal(ctx) {
    if (!ui.zoomFileId) return '';
    const { esc } = ctx;
    const src = (typeof IMG !== 'undefined' && IMG.url && IMG.url(ui.zoomFileId))
      || (typeof driveBigThumbUrl === 'function' ? driveBigThumbUrl(ui.zoomFileId) : '');
    return `<div class="ms-back gl-zoom-back" data-vp-zoom-close>
      <div style="position:relative;max-width:95vw;max-height:90vh;display:flex;flex-direction:column;align-items:center;gap:10px">
        <img src="${esc(src)}" data-did="${esc(ui.zoomFileId)}" style="max-width:95vw;max-height:82vh;border-radius:12px;background:#fff;object-fit:contain" alt="תמונה מקורית">
        <button type="button" class="chip2" data-vp-zoom-close style="background:#fff;color:#111827">סגור ✕</button>
      </div>
    </div>`;
  }

  function renderWallet(ctx) {
    const { S, esc, fmt, T, getOrderedCoupons } = ctx;
    const { activeRows, archivedRows } = buildFilteredList(S, getOrderedCoupons);
    const expiring45 = activeRows.filter(r => {
      const d = daysUntilExpiry(r.x);
      return d !== null && d >= 0 && d <= 45;
    }).length;
    const totalActive = activeRows.reduce((s, r) => s + (hasAmount(r.a) ? (+r.a || 0) : 0), 0);
    const ordEd = ui.viewTab === 'active' && !!S.cpOrderEdit;

    const hero = `<div class="card hg pw-cp-hero">
      <div class="row" style="padding:0;gap:8px;align-items:flex-start">
        <div>
          <div class="lb">ארנק שוברים וקופונים</div>
          <div class="big">${fmt(totalActive)}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
            <span class="chip">${activeRows.length} פעילים</span>
            ${expiring45 > 0 ? `<span class="chip bad">⏳ ${expiring45} פוקעים ב-45 יום</span>` : ''}
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end">
          <button type="button" class="pr" data-vp-add-open="paste" style="background:var(--g);color:#fff;padding:7px 12px;font-size:12.5px">+ שובר</button>
          <button type="button" class="chip2 vp-hero-btn" data-vp-share-open style="padding:6px 10px;font-size:12px">👥 שתף</button>
        </div>
      </div>
    </div>`;

    const toolbar = `<div class="vp-toolbar">
      <div class="row" style="padding:0;gap:6px;flex-wrap:wrap">
        <div style="display:flex;gap:6px">
          <button type="button" class="chip2 ${ui.viewTab === 'active' ? 'on' : ''}" data-vp-tab="active">פעילים (${activeRows.length})</button>
          <button type="button" class="chip2 ${ui.viewTab === 'archive' ? 'on' : ''}" data-vp-tab="archive">ארכיון (${archivedRows.length})</button>
        </div>
        ${ui.viewTab === 'active' && activeRows.length ? `<div style="display:flex;gap:6px">
          <button type="button" class="chip2 ${ui.sortMode === 'exp' && !ordEd ? 'on' : ''}" data-vp-sort="${ui.sortMode === 'exp' ? 'manual' : 'exp'}" style="font-size:12px">${ui.sortMode === 'exp' ? 'מיון: תוקף קרוב' : 'מיון: סדר ידני'}</button>
          ${ordEd ? `<button type="button" class="chip2" data-vp-ord-reset style="font-size:12px">איפוס</button>` : ''}
          <button type="button" class="chip2 ${ordEd ? 'on' : ''}" data-vp-ord-tog style="font-size:12px">${ordEd ? 'סיום ✓' : 'סדר ✎'}</button>
        </div>` : ''}
      </div>
      <div class="vp-search-row">
        <input id="vp-search" class="wf-inp" type="search" placeholder="חפש רשת, קוד או הערה..." value="${esc(ui.q)}">
      </div>
      <div class="chips" style="margin:0">
        <button type="button" class="chip2 ${!ui.catFilter ? 'on' : ''}" data-vp-cat="">הכל</button>
        ${CATEGORIES.map(c => `<button type="button" class="chip2 ${ui.catFilter === c ? 'on' : ''}" data-vp-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
    </div>`;

    return `${hero}${toolbar}<div id="vp-list-slot">${renderCardsGridHtml(ctx)}</div>${renderAddModal(ctx)}${renderOpenCardModal(ctx)}${renderShareModal(ctx)}${renderZoomModal(ctx)}`;
  }

  /* === Event Handlers === */
  function getCtx() {
    return {
      S,
      esc,
      fmt,
      T,
      COL,
      cpUrlOf,
      getOrderedCoupons,
      parseLocalDate,
      dl
    };
  }

  function refreshGridOnly() {
    const slot = document.getElementById('vp-list-slot');
    if (slot) slot.innerHTML = renderCardsGridHtml(getCtx());
  }

  function updateConfirmDupBanner() {
    if (!ui.addModal || ui.addModal.step !== 'confirm') return;
    const slot = document.getElementById('vp-dup-slot');
    if (!slot) return;
    const { S, esc, fmt } = getCtx();
    const rows = (S && Array.isArray(S.salCpRows)) ? S.salCpRows : [];
    const dup = findDuplicateVoucher(ui.addModal.code, ui.addModal.url, rows);
    ui.addModal.dupMatch = dup;
    slot.innerHTML = dup
      ? `<div class="vp-dup-warn">⚠️ <b>אזהרת כפילות:</b> קוד זה כבר קיים בארנק בשובר <b>"${esc(dup.n)}"</b> (${esc(dup.status || 'פעיל')}, יתרה ${hasAmount(dup.a) ? fmt(dup.a) : 'ללא סכום'}).</div>`
      : '';
  }

  function handleInput(e) {
    if (e.target && e.target.id === 'vp-search') {
      ui.q = e.target.value || '';
      refreshGridOnly();
      return true;
    }
    if (e.target && (e.target.id === 'vp-f-code' || e.target.id === 'vp-f-url') && ui.addModal && ui.addModal.step === 'confirm') {
      if (e.target.id === 'vp-f-code') ui.addModal.code = e.target.value || '';
      if (e.target.id === 'vp-f-url') ui.addModal.url = e.target.value || '';
      updateConfirmDupBanner();
      return true;
    }
    return false;
  }

  function handleChange(e) {
    if (!e.target) return false;
    if (e.target.id === 'vp-file-inp' || e.target.id === 'vp-cam-inp') {
      const file = e.target.files && e.target.files[0];
      if (file) processFileIntoAddModal(file);
      return true;
    }
    return false;
  }

  function handleKeydown(e) {
    if (e.key !== 'Escape') return false;
    if (ui.zoomFileId) { ui.zoomFileId = ''; draw(true); return true; }
    if (ui.shareModal) { ui.shareModal = null; draw(true); return true; }
    if (ui.addModal) { closeAddModal(false); return true; }
    if (ui.openRowId) { ui.openRowId = null; ui.redeemErr = ''; ui.editOpen = false; releaseWakeLock(); draw(true); return true; }
    return false;
  }

  function handleClick(e) {
    const t = e.target;
    if (!t || !t.closest) return false;

    const zoomEl = t.closest('[data-vp-zoom], [data-vp-zoom-close]');
    if (zoomEl) {
      if ('vpZoomClose' in zoomEl.dataset) {
        if (zoomEl.classList.contains('ms-back') && t !== zoomEl) return true;
        ui.zoomFileId = '';
        draw(true);
        return true;
      }
      if (zoomEl.dataset.vpZoom) {
        ui.zoomFileId = zoomEl.dataset.vpZoom;
        draw(true);
        return true;
      }
    }

    const b = t.closest('[data-vp-add-open],[data-vp-add-close],[data-vp-add-mode],[data-vp-parse-text],[data-vp-add-save],[data-vp-open],[data-vp-close],[data-vp-copy],[data-vp-bmode],[data-vp-redeem],[data-vp-mark-used],[data-vp-undo],[data-vp-edit-save],[data-vp-del],[data-vp-tab],[data-vp-cat],[data-vp-sort],[data-vp-ord-tog],[data-vp-ord-reset],[data-vp-mv],[data-vp-quick-act],[data-vp-share-open],[data-vp-share-close],[data-vp-share-grant],[data-vp-share-revoke]');
    if (!b) return false;
    if (b.classList.contains('ms-back') && t !== b) return true;

    if (b.dataset.vpAddOpen !== undefined) {
      if (typeof vib === 'function') vib(8);
      openAddModal(b.dataset.vpAddOpen || 'paste', false);
      return true;
    }
    if ('vpAddClose' in b.dataset) {
      if (typeof vib === 'function') vib(6);
      closeAddModal(false);
      return true;
    }
    if (b.dataset.vpAddMode) {
      if (typeof vib === 'function') vib(6);
      const nextMode = b.dataset.vpAddMode;
      if (ui.addModal) {
        syncAddFormFromDom();
        ui.addModal.mode = nextMode;
        ui.addModal.step = nextMode === 'manual' ? 'confirm' : 'choose';
        ui.addModal.err = '';
        if (typeof draw === 'function') draw(true);
        if (nextMode === 'paste') setTimeout(() => { const el = document.getElementById('vp-paste-txt'); el && el.focus(); }, 60);
      }
      return true;
    }
    if ('vpParseText' in b.dataset) {
      if (typeof vib === 'function') vib(8);
      const raw = (document.getElementById('vp-paste-txt')?.value || '').trim();
      if (!raw) { if (typeof showToast === 'function') showToast('נא להדביק טקסט של הודעה'); return true; }
      openConfirmFromText(raw, ui.addModal ? ui.addModal.fromShare : false);
      return true;
    }
    if ('vpAddSave' in b.dataset) {
      if (typeof vib === 'function') vib(10);
      syncAddFormFromDom();
      const m = ui.addModal;
      if (!m) return true;
      const name = String(m.n || '').trim();
      const rawAmtStr = String(m.a ?? '').trim();
      const amt = rawAmtStr === '' ? null : Math.max(0, Number(rawAmtStr) || 0);
      const codeStr = String(m.code || '').trim();
      const urlStr = String(m.url || '').trim();
      if (!name) {
        m.missing = new Set([...(m.missing || []), 'n']);
        m.err = 'נא להזין שם רשת / שובר';
        if (typeof draw === 'function') draw(true);
        return true;
      }
      const primaryCode = codeStr || urlStr;
      let notesStr = String(m.notes || '').trim();
      if (codeStr && urlStr && !notesStr.includes(urlStr)) {
        notesStr = notesStr ? `${notesStr}\nקישור: ${urlStr}` : urlStr;
      }
      addRow(S, name, amt, primaryCode, notesStr, {
        x: m.x,
        vType: m.vType,
        vCat: m.vCat,
        driveFileId: m.driveFileId
      });
      if (typeof saveSnap === 'function') saveSnap();
      if (typeof scheduleSalCpSync === 'function') scheduleSalCpSync(1200, true);
      if (typeof showToast === 'function') showToast('נשמר במכשיר');
      ui.viewTab = 'active';
      closeAddModal(true);
      return true;
    }

    if (b.dataset.vpTab) {
      if (typeof vib === 'function') vib(6);
      ui.viewTab = b.dataset.vpTab;
      if (ui.viewTab !== 'active') S.cpOrderEdit = false;
      if (typeof draw === 'function') draw(true);
      return true;
    }
    if (b.dataset.vpCat !== undefined) {
      if (typeof vib === 'function') vib(6);
      ui.catFilter = b.dataset.vpCat;
      if (typeof draw === 'function') draw(true);
      return true;
    }
    if (b.dataset.vpSort) {
      if (typeof vib === 'function') vib(6);
      ui.sortMode = b.dataset.vpSort;
      S.cpOrderEdit = false;
      if (typeof draw === 'function') draw(true);
      return true;
    }
    if ('vpOrdTog' in b.dataset) {
      if (typeof vib === 'function') vib(8);
      S.cpOrderEdit = !S.cpOrderEdit;
      if (S.cpOrderEdit) ui.sortMode = 'manual';
      if (typeof draw === 'function') draw(true);
      return true;
    }
    if ('vpOrdReset' in b.dataset) {
      if (typeof vib === 'function') vib(8);
      S.cpOrder = null;
      if (typeof ls === 'function') ls('cp_order', null);
      if (typeof draw === 'function') draw(true);
      return true;
    }
    if (b.dataset.vpMv) {
      if (typeof vib === 'function') vib(6);
      const idxLast = b.dataset.vpMv.lastIndexOf(':');
      const rowId = b.dataset.vpMv.slice(0, idxLast);
      const dir = Number(b.dataset.vpMv.slice(idxLast + 1)) || 0;
      const ordered = getOrderedCoupons(S.cp);
      const curPos = ordered.findIndex(it => String(it.c._id) === String(rowId));
      const ni = curPos + dir;
      if (curPos >= 0 && ni >= 0 && ni < ordered.length) {
        const keys = ordered.map(x => cpKeyOf(x.c));
        const tmp = keys[curPos];
        keys[curPos] = keys[ni];
        keys[ni] = tmp;
        saveCouponOrderKeys(keys);
        if (typeof draw === 'function') draw(true);
      }
      return true;
    }

    if (b.dataset.vpOpen !== undefined) {
      if (typeof vib === 'function') vib(6);
      ui.openRowId = b.dataset.vpOpen;
      ui.redeemErr = '';
      ui.editOpen = false;
      ui.barcodeMode = 'auto';
      if (typeof draw === 'function') draw(true);
      return true;
    }
    if ('vpClose' in b.dataset) {
      if (typeof vib === 'function') vib(6);
      ui.openRowId = null;
      ui.redeemErr = '';
      ui.editOpen = false;
      releaseWakeLock();
      if (typeof draw === 'function') draw(true);
      return true;
    }
    if (b.dataset.vpBmode) {
      if (typeof vib === 'function') vib(6);
      ui.barcodeMode = b.dataset.vpBmode;
      if (typeof draw === 'function') draw(true);
      return true;
    }
    if (b.dataset.vpCopy !== undefined || b.dataset.vpQuickAct !== undefined) {
      if (typeof vib === 'function') vib(10);
      const rid = b.dataset.vpCopy ?? b.dataset.vpQuickAct;
      const row = findRowById(S, rid);
      const code = String((row && row.c) || '').trim();
      const url = cpUrlOf(code);
      if (url && b.dataset.vpQuickAct !== undefined) { open(url, '_blank', 'noopener'); return true; }
      if (code) {
        const onCopied = () => {
          if (b.dataset.vpQuickAct !== undefined) { b.textContent = 'הועתק ✓'; b.classList.add('ok'); }
          if (typeof showToast === 'function') showToast('קוד השובר הועתק ללוח ✓');
        };
        const copyFallback = () => {
          const ta = document.createElement('textarea');
          ta.value = code; ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          try { if (document.execCommand('copy')) onCopied(); } catch (err) { }
          ta.remove();
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(onCopied).catch(copyFallback);
        } else copyFallback();
      }
      return true;
    }

    if (b.dataset.vpRedeem !== undefined) {
      if (typeof vib === 'function') vib(10);
      const row = findRowById(S, b.dataset.vpRedeem);
      if (!row) return true;
      const amt = Number(document.getElementById('vp-redeem-amt')?.value);
      if (!Number.isFinite(amt) || amt <= 0) {
        ui.redeemErr = 'נא להזין סכום חיובי';
        if (typeof draw === 'function') draw(true);
        return true;
      }
      const curBal = +row.a || 0;
      if (amt > curBal + 0.001) {
        ui.redeemErr = `הסכום (${fmt(amt)}) גדול מהיתרה הזמינה (${fmt(curBal)})`;
        if (typeof draw === 'function') draw(true);
        return true;
      }
      const nextBal = Math.max(0, Math.round((curBal - amt) * 100) / 100);
      if (!Array.isArray(row.history)) row.history = [];
      row.history.unshift({ d: new Date().toISOString(), a: amt, id: newId() });
      row.a = nextBal;
      row.status = nextBal <= 0 ? 'מנוצל' : 'פעיל';
      row.updatedAt = Date.now();
      row._dirty = true;
      ui.redeemErr = '';
      S.cp = rebuildActiveCoupons(S.salCpRows);
      if (typeof saveSnap === 'function') saveSnap();
      if (typeof scheduleSalCpSync === 'function') scheduleSalCpSync(1200, true);
      if (typeof showToast === 'function') showToast('נשמר במכשיר');
      if (typeof draw === 'function') draw(true);
      return true;
    }

    if (b.dataset.vpMarkUsed !== undefined) {
      if (typeof vib === 'function') vib(10);
      const row = findRowById(S, b.dataset.vpMarkUsed);
      if (!row) return true;
      row.status = 'מנוצל';
      row.updatedAt = Date.now();
      row._dirty = true;
      S.cp = rebuildActiveCoupons(S.salCpRows);
      ui.openRowId = null;
      ui.editOpen = false;
      releaseWakeLock();
      if (typeof saveSnap === 'function') saveSnap();
      if (typeof scheduleSalCpSync === 'function') scheduleSalCpSync(1200, true);
      if (typeof showToast === 'function') showToast('סומן כנוצל ✓');
      if (typeof draw === 'function') draw(true);
      return true;
    }

    if (b.dataset.vpUndo !== undefined) {
      if (typeof vib === 'function') vib(8);
      const idxLast = b.dataset.vpUndo.lastIndexOf(':');
      const rid = b.dataset.vpUndo.slice(0, idxLast);
      const hid = b.dataset.vpUndo.slice(idxLast + 1);
      const row = findRowById(S, rid);
      if (!row || !Array.isArray(row.history)) return true;
      const hIdx = row.history.findIndex(h => String(h.id) === String(hid));
      if (hIdx < 0) return true;
      const removed = row.history.splice(hIdx, 1)[0];
      row.a = Math.round(((+row.a || 0) + (+removed.a || 0)) * 100) / 100;
      row.status = row.a > 0 ? 'פעיל' : 'מנוצל';
      row.updatedAt = Date.now();
      row._dirty = true;
      S.cp = rebuildActiveCoupons(S.salCpRows);
      if (typeof saveSnap === 'function') saveSnap();
      if (typeof scheduleSalCpSync === 'function') scheduleSalCpSync(1200, true);
      if (typeof showToast === 'function') showToast('נשמר במכשיר');
      if (typeof draw === 'function') draw(true);
      return true;
    }

    if (b.dataset.vpEditSave !== undefined) {
      if (typeof vib === 'function') vib(8);
      const row = findRowById(S, b.dataset.vpEditSave);
      if (!row) return true;
      const nm = (document.getElementById('vp-e-name')?.value || '').trim() || row.n;
      const rawAmtStr = String(document.getElementById('vp-e-amt')?.value ?? '').trim();
      const amt = rawAmtStr === '' ? null : Math.max(0, Number(rawAmtStr) || 0);
      const code = (document.getElementById('vp-e-code')?.value || '').trim();
      const exp = (document.getElementById('vp-e-exp')?.value || '').trim();
      const vType = (document.getElementById('vp-e-type')?.value || '').trim();
      const vCat = (document.getElementById('vp-e-cat')?.value || '').trim();
      const notes = (document.getElementById('vp-e-notes')?.value || '').trim();
      row.n = nm;
      row.a = amt;
      row.c = code;
      row.x = exp;
      row.vType = vType;
      row.vCat = vCat;
      row.notes = notes;
      row.status = (amt === null || amt > 0) ? 'פעיל' : 'מנוצל';
      row.updatedAt = Date.now();
      row._dirty = true;
      S.cp = rebuildActiveCoupons(S.salCpRows);
      ui.openRowId = null;
      ui.editOpen = false;
      releaseWakeLock();
      if (typeof saveSnap === 'function') saveSnap();
      if (typeof scheduleSalCpSync === 'function') scheduleSalCpSync(1200, true);
      if (typeof showToast === 'function') showToast('נשמר במכשיר');
      if (typeof draw === 'function') draw(true);
      return true;
    }

    if (b.dataset.vpDel !== undefined) {
      const row = findRowById(S, b.dataset.vpDel);
      if (row && confirm(`למחוק את השובר "${row.n}"?`)) {
        if (typeof vib === 'function') vib(10);
        softDeleteRowById(S, row.id);
        ui.openRowId = null;
        ui.editOpen = false;
        releaseWakeLock();
        if (typeof saveSnap === 'function') saveSnap();
        if (typeof scheduleSalCpSync === 'function') scheduleSalCpSync(1200, true);
        if (typeof showToast === 'function') showToast('נשמר במכשיר');
        if (typeof draw === 'function') draw(true);
      }
      return true;
    }

    if ('vpShareOpen' in b.dataset) {
      if (typeof vib === 'function') vib(8);
      ui.shareModal = { email: '', busy: false, err: '', okMsg: '', perms: [], loading: true };
      if (typeof draw === 'function') draw(true);
      loadSharePermissions();
      return true;
    }
    if ('vpShareClose' in b.dataset) {
      if (typeof vib === 'function') vib(6);
      ui.shareModal = null;
      if (typeof draw === 'function') draw(true);
      return true;
    }
    if ('vpShareGrant' in b.dataset) {
      if (typeof vib === 'function') vib(8);
      const em = document.getElementById('vp-share-email')?.value || '';
      if (ui.shareModal) ui.shareModal.email = em;
      grantPartnerShare(em);
      return true;
    }
    if (b.dataset.vpShareRevoke) {
      if (typeof vib === 'function') vib(8);
      revokePartnerShare(b.dataset.vpShareRevoke);
      return true;
    }

    return false;
  }

  document.addEventListener('visibilitychange', () => {
    if (typeof S === 'undefined') return;
    if (document.visibilityState === 'visible') {
      if (S.tab === 'more' && S.sub === 'cp') {
        if (ui.openRowId) acquireWakeLock();
        onEnterScreen(true);
      }
      checkPendingShare();
    } else {
      wakeLockSentinel = null;
    }
  });

  window.Vouchers = {
    TYPES,
    CATEGORIES,
    newId,
    toISODate,
    daysUntilExpiry,
    isExpiredDate,
    parseTimestampMs,
    formatTimestampISO,
    parseCouponsSheet,
    mergeCouponRows,
    writeCouponsSheet,
    restoreSalExtraCells,
    appendExtraSheets,
    rebuildActiveCoupons,
    getArchivedCoupons,
    syncEditToRows,
    addRow,
    softDeleteRow,
    softDeleteRowById,
    parseVoucherText,
    findDuplicateVoucher,
    detectBarcodeFromFile,
    resolveVouchersFolderId,
    uploadAndOcrVoucherFile,
    checkPendingShare,
    readPendingShare,
    clearPendingShare,
    onEnterScreen,
    afterDraw,
    renderWallet,
    handleClick,
    handleInput,
    handleChange,
    handleKeydown,
    getUiState: () => ui,
    getLastWorkbookMeta: () => lastWorkbookMeta
  };
})();
