/* ==========================================================================
   car.js — קטגוריית רכב ("הכסף שלי" v47)
   קריאה בלבד מ-S.exp ו-S.docs — לעולם לא משנה את קבצי האקסל או את S.exp.
   סנכרון הגדרות והחרגות מול my_money_car.json בתוך Sedrix/פיננסי.
   ========================================================================== */
(function () {
  'use strict';

  const STORAGE_KEY = 'my_money_car_v1';
  const META_KEY = 'my_money_car_drive_meta_v1';
  const DIRTY_KEY = 'my_money_car_dirty_v1';
  const DRIVE_FILE_NAME = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.carFileName) || 'my_money_car.json';
  const DEFAULT_CATEGORY = 'תחבורה ורכבים';

  const TYPES = [
    { id: 'fuel',      label: 'דלק',              icon: '⛽', color: '#f97316', annual: false },
    { id: 'insurance', label: 'ביטוח',            icon: '🛡️', color: '#3b82f6', annual: true  },
    { id: 'test',      label: 'טסט ורישוי',       icon: '📋', color: '#8b5cf6', annual: true  },
    { id: 'service',   label: 'טיפולים ותיקונים', icon: '🔧', color: '#10b981', annual: false },
    { id: 'parking',   label: 'חניה',             icon: '🅿️', color: '#06b6d4', annual: false },
    { id: 'tolls',     label: 'כבישי אגרה',       icon: '🛣️', color: '#eab308', annual: false },
    { id: 'fines',     label: 'קנסות',            icon: '🚨', color: '#ef4444', annual: false },
    { id: 'transit',   label: 'תחבורה ציבורית',   icon: '🚌', color: '#ec4899', annual: false },
    { id: 'other',     label: 'אחר',              icon: '🚗', color: '#64748b', annual: false }
  ];
  const TYPE_MAP = {};
  TYPES.forEach(t => { TYPE_MAP[t.id] = t; });

  const KEYWORD_RULES = [
    {
      id: 'fines',
      words: ['קנס', 'דוח', 'דוחות', 'אכיפה', 'פיקוח']
    },
    {
      id: 'tolls',
      words: ['כביש 6', 'חוצה צפון', 'כביש אגרה', 'מנהרות הכרמל', 'הנתיב המהיר', 'נתיב מהיר', 'שפירים']
    },
    {
      id: 'test',
      words: ['טסט', 'רישוי', 'רישיון רכב', 'רשיון רכב', 'רישיון', 'רשיון', 'אגרת רישוי', 'אגרה', 'מכון רישוי', 'קומפיוטסט', 'דינמומטר', 'משרד התחבורה', 'לוחית רישוי']
    },
    {
      id: 'insurance',
      words: ['ביטוח', 'חובה', 'מקיף', 'צד ג', 'ליברה', 'ווישור', 'wesure', 'ביטוח ישיר', '9000000', 'aig', 'הראל', 'מגדל', 'כלל', 'פניקס', 'הפניקס', 'מנורה', 'איילון', 'הכשרה', 'שומרה']
    },
    {
      id: 'transit',
      words: ['רב קו', 'רכבת', 'אוטובוס', 'מונית', 'גט טקסי', 'gett', 'yango', 'יאנגו', 'קורקינט', 'ליים', 'lime', 'bird', 'בירד', 'ווינד', 'wind', 'דוט', 'dott', 'מוביט', 'moovit', 'הופאון', 'hopon', 'אגד', 'דן', 'קווים', 'מטרופולין', 'אפיקים', 'סופרבוס', 'אקסטרה', 'נתיב אקספרס', 'כרמלית', 'כפיר']
    },
    {
      id: 'parking',
      words: ['חניה', 'חניון', 'פנגו', 'pango', 'סלופארק', 'cellopark', 'איזי פארק', 'easypark', 'אחוזות החוף', 'אחוזת החוף']
    },
    {
      id: 'fuel',
      words: ['דלק', 'תדלוק', 'סונול', 'פז', 'דור אלון', 'מנטה', 'yellow', 'אלונית', 'בנזין', 'סולר', 'סדש', 'טעינה חשמלית', 'עמדת טעינה', 'חשמל רכב', 'גז לרכב', 'מיקה', 'ten', 'טן']
    },
    {
      id: 'service',
      words: ['טיפול', 'מוסך', 'תיקון', 'פנצר', 'צמיג', 'מצבר', 'בלמים', 'שמן', 'מזגן', 'פחחות', 'שטיפה', 'שטיפת רכב', 'וישר', 'מגב', 'גרר', 'חלקי חילוף', 'אביזרי רכב', 'דיטיילינג', 'פוליש']
    }
  ];

  // ── UI State (non-persisted) ─────────────────────────────────────────────
  let ui = {
    view: 'overview',      // 'overview' | 'filter'
    filterQ: '',
    modalType: null,       // type id string when breakdown modal is open
    selYm: null,           // optional highlighted month from chart click
    showAllTx: false,      // expand beyond first 6 months
    syncStatus: 'idle',    // 'idle' | 'syncing' | 'ok' | 'off' | 'warn'
    syncMsg: ''
  };

  let syncInFlight = false;
  let pendingPush = false;
  let pushTimer = null;

  // ── Normalization & Classification ───────────────────────────────────────
  const WHOLE_WORDS = new Set([
    'קנס', 'דוח', 'טסט', 'חובה', 'מקיף', 'צד ג', 'אגרה',
    'ליברה', 'ווישור', 'wesure', 'aig', 'הראל', 'מגדל', 'כלל', 'פניקס', 'הפניקס', 'מנורה', 'איילון', 'הכשרה', 'שומרה',
    'רב קו', 'gett', 'yango', 'יאנגו', 'ליים', 'lime', 'bird', 'בירד', 'ווינד', 'wind', 'דוט', 'dott', 'מוביט', 'moovit', 'הופאון', 'hopon', 'אגד', 'דן', 'קווים', 'כפיר',
    'פנגו', 'pango', 'סלופארק', 'cellopark', 'easypark',
    'דלק', 'סונול', 'פז', 'מנטה', 'yellow', 'סדש', 'מיקה', 'ten', 'טן',
    'שמן', 'מגב', 'גרר', 'וישר', 'רישיון', 'רשיון'
  ]);

  function escapeRegex(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function normalizeName(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/[\u05BE\u2010-\u2015\u2212\-_]/g, ' ') // Hebrew maqaf, dashes, hyphen, underscore
      .replace(/["'״׳`´]+/g, '') // Strip Hebrew gershayim/geresh/quotes inside words (e.g. דו"ח -> דוח)
      .replace(/[.,/\\()[\]{}:;!?]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/(^|\s)([בלהומ]?)רבקו(?=\s|$)/g, '$1$2רב קו');
  }

  function classifyByKeywords(rawName) {
    const n = normalizeName(rawName);
    if (!n) return 'other';
    for (const rule of KEYWORD_RULES) {
      for (const w of rule.words) {
        const isLicenseOnly = w === 'רישיון' || w === 'רשיון';
        if (w.length <= 3 || WHOLE_WORDS.has(w)) {
          const hasHeb = /[\u0590-\u05FF]/.test(w);
          const prefix = hasHeb ? '[בלהומ]?' : '';
          const suffix = isLicenseOnly ? '(?!\\s+נהיגה)' : '';
          const re = new RegExp(`(?:^|\\s)${prefix}${escapeRegex(w)}${suffix}(?:$|\\s)`);
          if (re.test(n)) return rule.id;
        } else if (n.includes(w)) {
          return rule.id;
        }
      }
    }
    return 'other';
  }

  // ── Persistence ──────────────────────────────────────────────────────────
  function emptyState() {
    return {
      version: 1,
      categoryName: '',
      categoryUpdatedAt: 0,
      excludedNames: {}, // normKey -> { val: boolean, ts: number, label: string }
      excludedTx: {},    // expKey -> { val: boolean, ts: number }
      typeOverrides: {}  // normKey -> { type: string, ts: number }
    };
  }

  let state = loadLocal();

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      const parsed = JSON.parse(raw);
      return normalizeState(parsed);
    } catch {
      return emptyState();
    }
  }

  function normalizeState(src) {
    const base = emptyState();
    if (!src || typeof src !== 'object') return base;
    if (typeof src.categoryName === 'string') base.categoryName = src.categoryName.trim();
    if (typeof src.categoryUpdatedAt === 'number') base.categoryUpdatedAt = src.categoryUpdatedAt;
    if (src.excludedNames && typeof src.excludedNames === 'object') {
      for (const [k, v] of Object.entries(src.excludedNames)) {
        if (!v || typeof v !== 'object') continue;
        const nk = normalizeName(k) || k;
        const ts = Number(v.ts) || 0;
        if (!base.excludedNames[nk] || ts >= base.excludedNames[nk].ts) {
          base.excludedNames[nk] = {
            val: !!v.val,
            ts,
            label: String(v.label || k)
          };
        }
      }
    }
    if (src.excludedTx && typeof src.excludedTx === 'object') {
      for (const [k, v] of Object.entries(src.excludedTx)) {
        if (!v || typeof v !== 'object') continue;
        base.excludedTx[k] = { val: !!v.val, ts: Number(v.ts) || 0 };
      }
    }
    if (src.typeOverrides && typeof src.typeOverrides === 'object') {
      for (const [k, v] of Object.entries(src.typeOverrides)) {
        if (!v || typeof v !== 'object' || !TYPE_MAP[v.type]) continue;
        const nk = normalizeName(k) || k;
        const ts = Number(v.ts) || 0;
        if (!base.typeOverrides[nk] || ts >= base.typeOverrides[nk].ts) {
          base.typeOverrides[nk] = { type: v.type, ts };
        }
      }
    }
    return base;
  }

  function saveLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  }

  function markDirty() {
    try { localStorage.setItem(DIRTY_KEY, '1'); } catch {}
  }

  function clearDirty() {
    try { localStorage.removeItem(DIRTY_KEY); } catch {}
  }

  function isDirty() {
    try { return localStorage.getItem(DIRTY_KEY) === '1'; } catch { return false; }
  }

  function mergeTimestampMap(localMap, remoteMap) {
    const out = {};
    const keys = new Set([...Object.keys(localMap || {}), ...Object.keys(remoteMap || {})]);
    for (const k of keys) {
      const a = localMap && localMap[k];
      const b = remoteMap && remoteMap[k];
      if (a && !b) out[k] = { ...a };
      else if (b && !a) out[k] = { ...b };
      else if ((b.ts || 0) >= (a.ts || 0)) out[k] = { ...b };
      else out[k] = { ...a };
    }
    return out;
  }

  function mergeStates(localSt, remoteSt) {
    const l = normalizeState(localSt);
    const r = normalizeState(remoteSt);
    const useRemoteCat = (r.categoryUpdatedAt || 0) > (l.categoryUpdatedAt || 0);
    return {
      version: 1,
      categoryName: useRemoteCat ? r.categoryName : l.categoryName,
      categoryUpdatedAt: Math.max(l.categoryUpdatedAt || 0, r.categoryUpdatedAt || 0),
      excludedNames: mergeTimestampMap(l.excludedNames, r.excludedNames),
      excludedTx: mergeTimestampMap(l.excludedTx, r.excludedTx),
      typeOverrides: mergeTimestampMap(l.typeOverrides, r.typeOverrides)
    };
  }

  function statesEqual(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  // ── Drive Sync (my_money_car.json inside Sedrix/פיננסי) ──────────────────
  function getDriveMeta() {
    try {
      const raw = localStorage.getItem(META_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveDriveMeta(meta) {
    try {
      if (meta) localStorage.setItem(META_KEY, JSON.stringify(meta));
      else localStorage.removeItem(META_KEY);
    } catch {}
  }

  async function ensureToken() {
    if (typeof token !== 'undefined' && token) return token;
    if (typeof refresh === 'function' && typeof ls === 'function' && ls('rt')) {
      const ok = await refresh();
      if (ok && typeof token !== 'undefined' && token) return token;
    }
    return '';
  }

  async function apiFetch(url, opts = {}) {
    if (typeof driveFetchWithRetry === 'function') {
      return driveFetchWithRetry(url, opts);
    }
    const tok = await ensureToken();
    const headers = Object.assign({}, opts.headers || {}, tok ? { Authorization: 'Bearer ' + tok } : {});
    return fetch(url, Object.assign({}, opts, { headers }));
  }

  async function resolveCarFileId() {
    const meta = getDriveMeta();
    if (meta && meta.fileId) return meta.fileId;

    let folderId = '';
    if (typeof resolveFinanceFolderId === 'function') {
      try { folderId = await resolveFinanceFolderId(true); } catch {}
    }

    const qName = DRIVE_FILE_NAME.replace(/'/g, "\\'");
    const qParts = [`name = '${qName}'`, 'trashed = false'];
    if (folderId) qParts.push(`'${folderId}' in parents`);
    const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(qParts.join(' and '))}&fields=files(id,name,modifiedTime)&pageSize=5&supportsAllDrives=true&includeItemsFromAllDrives=true`;
    const sRes = await apiFetch(searchUrl);
    if (!sRes.ok) throw new Error('drive_search_' + sRes.status);
    const sData = await sRes.json();
    if (sData && Array.isArray(sData.files) && sData.files.length) {
      const id = sData.files[0].id;
      saveDriveMeta({ fileId: id });
      return id;
    }

    // Create empty JSON file inside Sedrix/פיננסי
    const bodyMeta = {
      name: DRIVE_FILE_NAME,
      mimeType: 'application/json'
    };
    if (folderId) bodyMeta.parents = [folderId];
    const cRes = await apiFetch('https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(bodyMeta)
    });
    if (!cRes.ok) throw new Error('drive_create_' + cRes.status);
    const created = await cRes.json();
    saveDriveMeta({ fileId: created.id });
    return created.id;
  }

  async function readRemote(fileId) {
    const res = await apiFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`);
    if (res.status === 404) {
      saveDriveMeta(null);
      return null;
    }
    if (!res.ok) throw new Error('drive_read_' + res.status);
    const txt = await res.text();
    if (!txt || !txt.trim()) return emptyState();
    return normalizeState(JSON.parse(txt));
  }

  async function writeRemote(fileId, payload) {
    const res = await apiFetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&supportsAllDrives=true`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(Object.assign({}, payload, { version: 1, updatedAt: Date.now() }))
    });
    if (!res.ok) throw new Error('drive_write_' + res.status);
  }

  function schedulePush(delay = 800) {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { sync('push', true); }, delay);
  }

  async function sync(mode = 'pull', silent = false) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      ui.syncStatus = 'off';
      ui.syncMsg = 'לא מקוון';
      return;
    }
    const tok = await ensureToken();
    if (!tok) {
      ui.syncStatus = 'off';
      ui.syncMsg = 'מקומי בלבד';
      return;
    }
    if (syncInFlight) {
      if (mode === 'push') pendingPush = true;
      return;
    }

    syncInFlight = true;
    if (!silent) {
      ui.syncStatus = 'syncing';
      ui.syncMsg = 'מסנכרן...';
    }
    try {
      let fileId = await resolveCarFileId();
      let remote = await readRemote(fileId);
      if (remote === null) {
        fileId = await resolveCarFileId();
        remote = (await readRemote(fileId)) || emptyState();
      }

      const merged = mergeStates(state, remote);
      const changed = !statesEqual(state, merged);
      const remoteNeedsWrite = mode === 'push' || pendingPush || isDirty() || !statesEqual(remote, merged);

      if (changed) {
        state = merged;
        saveLocal();
      }
      if (remoteNeedsWrite) {
        pendingPush = false;
        await writeRemote(fileId, state);
        clearDirty();
      }

      ui.syncStatus = 'ok';
      ui.syncMsg = 'מסונכרן';
      if (changed && typeof draw === 'function' && typeof S !== 'undefined' && S.tab === 'more') {
        draw(true);
      }
    } catch {
      ui.syncStatus = 'warn';
      ui.syncMsg = 'שגיאת סנכרון';
    } finally {
      syncInFlight = false;
      if (pendingPush) {
        pendingPush = false;
        schedulePush(400);
      }
    }
  }

  // ── Data Helpers (strictly read-only on S.exp & S.docs) ──────────────────
  function getExpKey(e) {
    if (typeof expKey === 'function') return expKey(e);
    return `${e.ym}|${e.d || 0}|${String(e.c || '').trim()}|${String(e.t || '').trim()}|${e.a}`;
  }

  function isOneTime(e) {
    if (typeof isExcl === 'function') return isExcl(e);
    return !!e.sheetExcl;
  }

  function getTypeOf(e) {
    const norm = normalizeName(e.t);
    const ov = state.typeOverrides[norm];
    if (ov && TYPE_MAP[ov.type]) return ov.type;
    return classifyByKeywords(e.t);
  }

  function isExcludedByCar(e) {
    const k = getExpKey(e);
    if (Object.prototype.hasOwnProperty.call(state.excludedTx, k)) {
      return !!state.excludedTx[k].val;
    }
    const norm = normalizeName(e.t);
    if (Object.prototype.hasOwnProperty.call(state.excludedNames, norm)) {
      return !!state.excludedNames[norm].val;
    }
    return false;
  }

  function isExcludedByNameOnly(norm) {
    if (Object.prototype.hasOwnProperty.call(state.excludedNames, norm)) {
      return !!state.excludedNames[norm].val;
    }
    return false;
  }

  function getAllCategories(appState) {
    const exp = (appState && Array.isArray(appState.exp)) ? appState.exp : [];
    const counts = new Map();
    for (const e of exp) {
      const c = String(e.c || '').trim();
      if (!c) continue;
      counts.set(c, (counts.get(c) || 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }

  function getCategoryRows(appState) {
    const exp = (appState && Array.isArray(appState.exp)) ? appState.exp : [];
    const explicit = state.categoryName;
    if (explicit) {
      const rows = exp.filter(e => String(e.c || '').trim() === explicit);
      return { rows, mode: 'explicit', matchedCats: [explicit] };
    }
    const exact = exp.filter(e => String(e.c || '').trim() === DEFAULT_CATEGORY);
    if (exact.length) {
      return { rows: exact, mode: 'default', matchedCats: [DEFAULT_CATEGORY] };
    }
    // Auto-detect fallback matching /תחבור|רכב/
    const matched = new Set();
    const fallback = exp.filter(e => {
      const c = String(e.c || '').trim();
      if (/תחבור|רכב/.test(c)) { matched.add(c); return true; }
      return false;
    });
    return { rows: fallback, mode: 'auto', matchedCats: [...matched] };
  }

  function prevYm(ym, step) {
    let y = Math.floor(ym / 100);
    let m = ym % 100;
    m -= step;
    while (m <= 0) { m += 12; y -= 1; }
    while (m > 12) { m -= 12; y += 1; }
    return y * 100 + m;
  }

  function last12MonthsEnding(endYm) {
    const out = [];
    for (let i = 11; i >= 0; i--) out.push(prevYm(endYm, i));
    return out;
  }

  function fmtMoney(n) {
    const v = Number(n) || 0;
    if (typeof fmt === 'function') return fmt(v);
    return '₪' + Math.round(v).toLocaleString('he-IL');
  }

  function fmtYm(ym) {
    if (typeof ymLb === 'function') return ymLb(ym);
    const y = Math.floor(ym / 100), m = ym % 100;
    return `${String(m).padStart(2, '0')}/${y}`;
  }

  function fmtYmShort(ym) {
    if (typeof ymShort === 'function') return ymShort(ym);
    return `${ym % 100}/${String(Math.floor(ym / 100)).slice(-2)}`;
  }

  function escapeHtml(s) {
    if (typeof esc === 'function') return esc(s);
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function safeParseDate(v) {
    if (typeof parseLocalDate === 'function') return parseLocalDate(v);
    if (!v) return null;
    if (v instanceof Date) return isNaN(+v) ? null : v;
    const d = new Date(v);
    return isNaN(+d) ? null : d;
  }

  // ── Analytics Computation ────────────────────────────────────────────────
  function computeMetrics(appState) {
    const { rows, mode, matchedCats } = getCategoryRows(appState);
    const included = [];
    const excluded = [];
    let excludedTotal = 0;

    for (const e of rows) {
      const amt = Number(e.a) || 0;
      const tId = getTypeOf(e);
      const norm = normalizeName(e.t);
      const key = getExpKey(e);
      const oneTime = isOneTime(e);
      const enriched = { e, key, norm, amt, type: tId, oneTime };
      if (isExcludedByCar(e)) {
        excluded.push(enriched);
        excludedTotal += amt;
      } else {
        included.push(enriched);
      }
    }

    const now = new Date();
    const curCalYm = now.getFullYear() * 100 + (now.getMonth() + 1);
    const allYms = [...new Set(included.map(x => Number(x.e.ym) || 0).filter(Boolean))].sort((a, b) => a - b);
    const latestYm = curCalYm;
    const latestYear = now.getFullYear();

    // Current month total (includes one-time)
    const monthItems = included.filter(x => x.e.ym === latestYm);
    const monthTotal = monthItems.reduce((s, x) => s + x.amt, 0);

    // Year total (includes one-time)
    const yearTotal = included
      .filter(x => Math.floor((x.e.ym || 0) / 100) === latestYear)
      .reduce((s, x) => s + x.amt, 0);

    // 12-month window ending at previous full calendar month (including full months with ₪0)
    const prevFullDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevFullYm = prevFullDate.getFullYear() * 100 + (prevFullDate.getMonth() + 1);
    const avgEndYm = prevFullYm;
    const monthsInDataUpToEnd = allYms.filter(y => y <= avgEndYm);
    const minYm = monthsInDataUpToEnd.length ? monthsInDataUpToEnd[0] : avgEndYm;
    const avgWindow = last12MonthsEnding(avgEndYm).filter(y => y >= minYm);
    const avgDivisor = Math.max(1, avgWindow.length);
    const avgWindowSet = new Set(avgWindow);

    // Annual payments (insurance, test) are spread as amount/12 over the last 12 months
    const annualWindow12Set = new Set(last12MonthsEnding(avgEndYm));
    let regularSum = 0;
    let annualSum = 0;
    for (const x of included) {
      if (x.oneTime) continue; // Exclude one-time/unusual from monthly average
      const isAnn = !!TYPE_MAP[x.type].annual;
      if (isAnn) {
        if (annualWindow12Set.has(x.e.ym)) annualSum += x.amt;
      } else {
        if (avgWindowSet.has(x.e.ym)) regularSum += x.amt;
      }
    }
    const monthlyAvg = (regularSum / avgDivisor) + (annualSum / 12);

    // Chart 12 months ending at latestYm
    const chartMonths = last12MonthsEnding(latestYm);
    const chartMonthSet = new Set(chartMonths);
    const chartSeries = chartMonths.map(ym => {
      const byType = {};
      let tot = 0;
      for (const x of included) {
        if (x.e.ym !== ym) continue;
        byType[x.type] = (byType[x.type] || 0) + x.amt;
        tot += x.amt;
      }
      return { ym, byType, tot };
    });

    // Breakdown by type over last 12 months (matches chart)
    const breakdownMap = {};
    TYPES.forEach(t => {
      breakdownMap[t.id] = { type: t, total: 0, count: 0, items: [] };
    });
    for (const x of included) {
      if (!chartMonthSet.has(x.e.ym)) continue;
      const b = breakdownMap[x.type];
      b.total += x.amt;
      b.count += 1;
      b.items.push(x);
    }
    const breakdown = Object.values(breakdownMap)
      .filter(b => b.count > 0)
      .sort((a, b) => b.total - a.total);
    const breakdownGrandTotal = breakdown.reduce((s, b) => s + b.total, 0);

    // Fuel card stats (selected month or latest month with fuel data if latest has 0)
    const fuelTargetYm = ui.selYm || latestYm;
    const fuelMonth = included.filter(x => x.type === 'fuel' && x.e.ym === fuelTargetYm);
    const fuelMonthTot = fuelMonth.reduce((s, x) => s + x.amt, 0);
    const fuelMonthCnt = fuelMonth.length;
    const fuelMonthAvg = fuelMonthCnt ? fuelMonthTot / fuelMonthCnt : 0;

    const fuel12 = included.filter(x => x.type === 'fuel' && chartMonthSet.has(x.e.ym));
    const fuel12Tot = fuel12.reduce((s, x) => s + x.amt, 0);
    const fuel12Avg = fuel12.length ? fuel12Tot / fuel12.length : 0;

    // Group included (+ car-excluded shown faded so user can re-include) by month
    const byMonth = new Map();
    for (const e of rows) {
      const ym = Number(e.ym) || 0;
      if (!byMonth.has(ym)) byMonth.set(ym, { ym, total: 0, items: [] });
      const grp = byMonth.get(ym);
      const isEx = isExcludedByCar(e);
      const amt = Number(e.a) || 0;
      if (!isEx) grp.total += amt;
      grp.items.push({
        e,
        key: getExpKey(e),
        norm: normalizeName(e.t),
        amt,
        type: getTypeOf(e),
        oneTime: isOneTime(e),
        excluded: isEx
      });
    }
    const monthGroups = [...byMonth.values()]
      .sort((a, b) => b.ym - a.ym)
      .map(g => {
        g.items.sort((a, b) => (b.e.d || 0) - (a.e.d || 0));
        return g;
      });

    // Unique normalized names for "מה נכלל"
    const nameMap = new Map();
    for (const e of rows) {
      const norm = normalizeName(e.t);
      const label = String(e.t || '').trim() || norm || 'ללא שם';
      if (!nameMap.has(norm)) {
        nameMap.set(norm, {
          norm,
          label,
          count: 0,
          total: 0,
          excluded: isExcludedByNameOnly(norm),
          type: (state.typeOverrides[norm] && TYPE_MAP[state.typeOverrides[norm].type])
            ? state.typeOverrides[norm].type
            : classifyByKeywords(label)
        });
      }
      const g = nameMap.get(norm);
      g.count += 1;
      g.total += Number(e.a) || 0;
    }
    const uniqueNames = [...nameMap.values()].sort((a, b) => b.total - a.total);

    return {
      rows,
      mode,
      matchedCats,
      included,
      excluded,
      excludedTotal,
      latestYm,
      latestYear,
      monthTotal,
      yearTotal,
      monthlyAvg,
      avgMonthsCount: avgDivisor,
      chartSeries,
      breakdown,
      breakdownGrandTotal,
      fuelTargetYm,
      fuelMonthTot,
      fuelMonthCnt,
      fuelMonthAvg,
      fuel12Avg,
      monthGroups,
      uniqueNames
    };
  }

  // ── Reminders from S.docs ────────────────────────────────────────────────
  function getReminders(appState) {
    const docs = (appState && Array.isArray(appState.docs)) ? appState.docs : [];
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const targets = [
      { id: 'test',      label: 'טסט / רישיון רכב', icon: '📋', re: /טסט|רישיון\s*רכב|רשיון\s*רכב/ },
      { id: 'insurance', label: 'ביטוח רכב',        icon: '🛡️', re: /ביטוח\s*רכב|ביטוח\s*חובה|ביטוח\s*מקיף|חובה|מקיף/ },
      { id: 'license',   label: 'רישיון נהיגה',     icon: '🪪', re: /רישיון\s*נהיגה|רשיון\s*נהיגה/ }
    ];

    return targets.map(t => {
      const matches = docs.filter(d => {
        const hay = `${d['שם'] || ''} ${d['קטגוריה'] || ''}`;
        return t.re.test(hay);
      });
      if (!matches.length) {
        return { ...t, found: false };
      }
      // Prefer doc with nearest/valid expiry date
      matches.sort((a, b) => {
        const da = safeParseDate(a['תוקף עד']);
        const db = safeParseDate(b['תוקף עד']);
        if (da && !db) return -1;
        if (!da && db) return 1;
        if (da && db) return +db - +da;
        return 0;
      });
      const d = matches[0];
      const dt = safeParseDate(d['תוקף עד']);
      let daysLeft = null;
      let status = 'ok';
      if (dt) {
        dt.setHours(0, 0, 0, 0);
        daysLeft = Math.round((+dt - +now) / 86400000);
        if (daysLeft < 0) status = 'exp';
        else if (daysLeft <= 14) status = 'crit';
        else if (daysLeft <= 45) status = 'warn';
      }
      return {
        ...t,
        found: true,
        name: String(d['שם'] || '').trim(),
        dateStr: dt ? dt.toLocaleDateString('he-IL') : 'ללא תאריך תוקף',
        daysLeft,
        status,
        link: d['קישור'] ? String(d['קישור']).trim() : ''
      };
    });
  }

  // ── Public Tile Badge ────────────────────────────────────────────────────
  function getBadge(appState) {
    try {
      const { rows } = getCategoryRows(appState);
      if (!rows.length) return '';
      const m = computeMetrics(appState);
      if (!m.monthlyAvg) return '';
      return fmtMoney(m.monthlyAvg) + '/חודש';
    } catch {
      return '';
    }
  }

  // ── Render Helpers ───────────────────────────────────────────────────────
  function renderTypeOptions(selectedId) {
    return TYPES.map(t => `<option value="${t.id}"${t.id === selectedId ? ' selected' : ''}>${t.icon} ${t.label}</option>`).join('');
  }

  function renderSyncPill() {
    const cls = ui.syncStatus === 'ok' ? 'ok' : ui.syncStatus === 'syncing' ? 'syncing' : ui.syncStatus === 'warn' ? 'warn' : 'off';
    const txt = ui.syncMsg || (typeof token !== 'undefined' && token ? 'דרייב מחובר' : 'מקומי בלבד');
    return `<button class="sync-pill ${cls}" type="button" data-car-act="sync" title="סנכרן הגדרות רכב מול Google Drive"><i></i><span>${escapeHtml(txt)}</span></button>`;
  }

  function renderHero(m) {
    const catNote = m.mode === 'explicit'
      ? `קטגוריה: ${escapeHtml(state.categoryName)}`
      : m.matchedCats.length
        ? `קטגוריה: ${escapeHtml(m.matchedCats.join(', '))}`
        : 'לא נמצאה קטגוריית רכב';
    return `<div class="card hg car-hero">
      <div class="car-hero-top">
        <div>
          <div class="car-hero-title">🚗 רכב ותחבורה</div>
          <div class="car-hero-sub">${catNote}</div>
        </div>
        <div class="car-hero-actions">
          ${renderSyncPill()}
          <button type="button" class="car-top-btn" data-car-view="filter">מה נכלל</button>
        </div>
      </div>
      <div class="car-hero-grid">
        <div class="car-kpi">
          <div class="car-kpi-lbl">${escapeHtml(fmtYm(m.latestYm))}</div>
          <div class="car-kpi-val">${fmtMoney(m.monthTotal)}</div>
        </div>
        <div class="car-kpi main">
          <div class="car-kpi-lbl">ממוצע חודשי (${m.avgMonthsCount} חוד׳)</div>
          <div class="car-kpi-val">${fmtMoney(m.monthlyAvg)}</div>
        </div>
        <div class="car-kpi">
          <div class="car-kpi-lbl">סה״כ ${m.latestYear}</div>
          <div class="car-kpi-val">${fmtMoney(m.yearTotal)}</div>
        </div>
      </div>
      <div class="car-hero-foot">ביטוח וטסט נפרסים ל-12 חודשים בממוצע · חד־פעמי/חריג כלול בסה״כ ולא בממוצע</div>
    </div>`;
  }

  function renderChart(m) {
    const maxTot = Math.max(1, ...m.chartSeries.map(s => s.tot));
    const bars = m.chartSeries.map(s => {
      const pct = Math.max(0, (s.tot / maxTot) * 100);
      const isSel = ui.selYm === s.ym;
      const segs = TYPES
        .filter(t => (s.byType[t.id] || 0) > 0)
        .map(t => {
          const h = s.tot > 0 ? ((s.byType[t.id] / s.tot) * 100) : 0;
          return `<span class="car-bar-seg" style="height:${h.toFixed(2)}%;background:${t.color}" title="${t.label}: ${fmtMoney(s.byType[t.id])}"></span>`;
        }).join('');
      return `<button type="button" class="car-bar-col${isSel ? ' sel' : ''}" data-car-ym="${s.ym}" title="${escapeHtml(fmtYm(s.ym))}: ${fmtMoney(s.tot)}">
        <span class="car-bar-val">${s.tot > 0 ? Math.round(s.tot / 100) / 10 >= 1 ? (s.tot / 1000).toFixed(1) + 'k' : Math.round(s.tot) : ''}</span>
        <span class="car-bar-track"><span class="car-bar-fill" style="height:${pct.toFixed(1)}%">${segs}</span></span>
        <span class="car-bar-lbl">${escapeHtml(fmtYmShort(s.ym))}</span>
      </button>`;
    }).join('');

    const legendTypes = TYPES.filter(t => m.breakdown.some(b => b.type.id === t.id));
    const legend = legendTypes.map(t =>
      `<span class="car-leg-item"><i style="background:${t.color}"></i>${escapeHtml(t.label)}</span>`
    ).join('');

    return `<div class="card car-card">
      <div class="car-sec-head">
        <h3>הוצאות 12 חודשים אחרונים</h3>
        ${ui.selYm ? `<button type="button" class="chip2" data-car-ym="">נקה סינון חודש</button>` : ''}
      </div>
      <div class="car-chart">${bars}</div>
      ${legend ? `<div class="car-legend">${legend}</div>` : ''}
    </div>`;
  }

  function renderBreakdown(m) {
    if (!m.breakdown.length) return '';
    const rows = m.breakdown.map(b => {
      const pct = m.breakdownGrandTotal > 0 ? (b.total / m.breakdownGrandTotal) * 100 : 0;
      const avg = b.count ? b.total / b.count : 0;
      return `<button type="button" class="car-brk-row" data-car-type="${b.type.id}">
        <div class="car-brk-top">
          <span class="car-brk-name"><i style="background:${b.type.color}"></i>${b.type.icon} ${escapeHtml(b.type.label)} <span class="mut">(${b.count})</span></span>
          <span class="car-brk-amt">${fmtMoney(b.total)}</span>
        </div>
        <div class="car-brk-bar"><span style="width:${pct.toFixed(1)}%;background:${b.type.color}"></span></div>
        <div class="car-brk-meta">ממוצע לפעולה: ${fmtMoney(avg)} · ${pct.toFixed(1)}%</div>
      </button>`;
    }).join('');

    return `<div class="card car-card">
      <div class="car-sec-head">
        <h3>פילוח לפי סוג הוצאה (12 חוד׳)</h3>
        <span class="mut" style="font-size:12px;">לחץ לפירוט</span>
      </div>
      <div class="car-brk-list">${rows}</div>
    </div>`;
  }

  function renderFuelCard(m) {
    return `<div class="card car-card car-fuel">
      <div class="car-sec-head">
        <h3>⛽ דלק — ${escapeHtml(fmtYm(m.fuelTargetYm))}</h3>
        ${m.fuel12Avg > 0 ? `<span class="mut" style="font-size:12px;">ממוצע שנתי לתדלוק: ${fmtMoney(m.fuel12Avg)}</span>` : ''}
      </div>
      <div class="car-fuel-grid">
        <div class="car-fuel-box">
          <div class="car-fuel-lbl">סה״כ חודשי</div>
          <div class="car-fuel-val">${fmtMoney(m.fuelMonthTot)}</div>
        </div>
        <div class="car-fuel-box">
          <div class="car-fuel-lbl">מס׳ תדלוקים</div>
          <div class="car-fuel-val">${m.fuelMonthCnt}</div>
        </div>
        <div class="car-fuel-box">
          <div class="car-fuel-lbl">ממוצע לתדלוק</div>
          <div class="car-fuel-val">${fmtMoney(m.fuelMonthAvg)}</div>
        </div>
      </div>
    </div>`;
  }

  function renderReminders(appState) {
    const items = getReminders(appState);
    const html = items.map(it => {
      if (!it.found) {
        return `<div class="car-rem-row miss">
          <span class="car-rem-name">${it.icon} ${escapeHtml(it.label)}</span>
          <span class="car-rem-badge ok">לא נמצא במסמכים</span>
        </div>`;
      }
      const badgeTxt = it.daysLeft == null
        ? it.dateStr
        : it.daysLeft < 0
          ? `פג לפני ${Math.abs(it.daysLeft)} ימים`
          : it.daysLeft === 0
            ? 'פג היום!'
            : `בעוד ${it.daysLeft} ימים`;
      const linkBtn = it.link
        ? `<a class="car-rem-link" href="${escapeHtml(it.link)}" target="_blank" rel="noopener">פתח</a>`
        : '';
      return `<div class="car-rem-row">
        <div class="car-rem-info">
          <span class="car-rem-name">${it.icon} ${escapeHtml(it.label)}</span>
          <span class="mut" style="font-size:11.5px;">${escapeHtml(it.name)} · ${escapeHtml(it.dateStr)}</span>
        </div>
        <div class="car-rem-side">
          <span class="car-rem-badge ${it.status}">${escapeHtml(badgeTxt)}</span>
          ${linkBtn}
        </div>
      </div>`;
    }).join('');

    return `<div class="card car-card">
      <div class="car-sec-head">
        <h3>📅 תזכורות ותוקפים</h3>
        <button type="button" class="chip2" data-sub="dc">כל המסמכים</button>
      </div>
      <div class="car-rem-list">${html}</div>
    </div>`;
  }

  function renderMonthGroups(m) {
    const filteredGroups = ui.selYm
      ? m.monthGroups.filter(g => g.ym === ui.selYm)
      : (ui.showAllTx ? m.monthGroups : m.monthGroups.slice(0, 6));

    if (!filteredGroups.length) {
      return `<div class="card car-card"><div class="mut" style="text-align:center;padding:12px 0;">אין הוצאות להצגה בקטגוריה זו.</div></div>`;
    }

    const groupsHtml = filteredGroups.map(g => {
      const itemsHtml = g.items.map(it => {
        const t = TYPE_MAP[it.type] || TYPE_MAP.other;
        const dayStr = it.e.d ? `${String(it.e.d).padStart(2, '0')}/${String(g.ym % 100).padStart(2, '0')}` : '';
        const kEnc = encodeURIComponent(it.key);
        const nEnc = encodeURIComponent(it.norm);
        const exBadge = it.excluded ? '<span class="car-tag ex">מוחרג</span>' : (it.oneTime ? '<span class="car-tag ot">חד־פעמי</span>' : '');
        return `<div class="car-tx-row${it.excluded ? ' is-ex' : ''}">
          <div class="car-tx-main">
            <div class="car-tx-title">${escapeHtml(it.e.t || 'ללא שם')} ${exBadge}</div>
            <div class="car-tx-meta">
              ${dayStr ? `<span>${dayStr}</span>` : ''}
              <select class="car-type-sel" data-car-type-norm="${nEnc}" aria-label="סוג הוצאה" style="border-color:${t.color}66">
                ${renderTypeOptions(it.type)}
              </select>
            </div>
          </div>
          <div class="car-tx-right">
            <div class="car-tx-amt">${fmtMoney(it.amt)}</div>
            <button type="button" class="car-tx-btn" data-car-toggle-tx="${kEnc}" data-car-tx-cur="${it.excluded ? '1' : '0'}" title="${it.excluded ? 'החזר לחישוב רכב' : 'החרג מחישוב רכב'}">
              ${it.excluded ? 'החזר' : 'החרג'}
            </button>
          </div>
        </div>`;
      }).join('');

      return `<details class="card car-card car-month-det" open>
        <summary class="car-month-sum">
          <span>${escapeHtml(fmtYm(g.ym))} <span class="mut" style="font-weight:500;font-size:12px;">(${g.items.filter(x => !x.excluded).length} פעולות)</span></span>
          <strong>${fmtMoney(g.total)}</strong>
        </summary>
        <div class="car-tx-list">${itemsHtml}</div>
      </details>`;
    }).join('');

    const hasMore = !ui.selYm && !ui.showAllTx && m.monthGroups.length > 6;
    const moreBtn = hasMore
      ? `<button type="button" class="car-more-btn" data-car-act="showAll">הצג את כל ${m.monthGroups.length} החודשים</button>`
      : '';

    return `<div class="car-sec-label">פירוט הוצאות לפי חודש</div>${groupsHtml}${moreBtn}`;
  }

  function renderFilterScreen(m, appState) {
    const cats = getAllCategories(appState);
    const catOpts = `<option value=""${!state.categoryName ? ' selected' : ''}>זיהוי אוטומטי (${escapeHtml(m.matchedCats.join(', ') || DEFAULT_CATEGORY)})</option>`
      + cats.map(c => `<option value="${escapeHtml(c.name)}"${state.categoryName === c.name ? ' selected' : ''}>${escapeHtml(c.name)} (${c.count})</option>`).join('');

    const q = ui.filterQ.trim().toLowerCase();
    const list = q
      ? m.uniqueNames.filter(x => x.label.toLowerCase().includes(q) || x.norm.includes(normalizeName(q)))
      : m.uniqueNames;

    const rowsHtml = list.length ? list.map(it => {
      const nEnc = encodeURIComponent(it.norm);
      const lEnc = encodeURIComponent(it.label);
      const included = !it.excluded;
      const t = TYPE_MAP[it.type] || TYPE_MAP.other;
      return `<div class="car-flt-row${it.excluded ? ' is-ex' : ''}">
        <div class="car-flt-main">
          <div class="car-flt-name">${escapeHtml(it.label)}</div>
          <div class="car-flt-meta">
            <span>${it.count} פעולות · ${fmtMoney(it.total)}</span>
            <select class="car-type-sel" data-car-type-norm="${nEnc}" aria-label="סוג הוצאה" style="border-color:${t.color}66">
              ${renderTypeOptions(it.type)}
            </select>
          </div>
        </div>
        <button type="button" class="car-switch${included ? ' on' : ''}" role="switch" aria-checked="${included}"
                data-car-toggle-name="${nEnc}" data-car-name-label="${lEnc}" data-car-name-cur="${it.excluded ? '1' : '0'}"
                title="${included ? 'כלול — לחץ להחרגה' : 'מוחרג — לחץ להכללה'}">
          <i></i>
        </button>
      </div>`;
    }).join('') : `<div class="mut" style="text-align:center;padding:18px 0;">לא נמצאו שמות הוצאה תואמים.</div>`;

    return `<div class="car-wrap">
      <div class="card hg car-hero">
        <div class="car-hero-top">
          <div>
            <div class="car-hero-title">⚙️ מה נכלל בחישוב הרכב</div>
            <div class="car-hero-sub">כיבוי שם מחריג את כל הפעולות שלו (עבר ועתיד)</div>
          </div>
          <button type="button" class="car-top-btn" data-car-view="overview">← לדשבורד</button>
        </div>
        <div class="car-cat-row">
          <label for="car-cat-sel">קטגוריה באקסל:</label>
          <select id="car-cat-sel" class="car-cat-sel" data-car-cat>${catOpts}</select>
        </div>
      </div>

      <div class="card car-card">
        <input id="car-flt-q" class="wf-inp" type="search" placeholder="חפש שם הוצאה (למשל: רב קו, פז, פנגו)..." value="${escapeHtml(ui.filterQ)}" style="margin-bottom:10px;">
        <div class="car-flt-list">${rowsHtml}</div>
      </div>

      <div class="car-ex-summary">
        הוחרגו <strong>${m.excluded.length}</strong> פעולות, <strong>${fmtMoney(m.excludedTotal)}</strong>
      </div>
    </div>`;
  }

  function renderTypeModal(m) {
    if (!ui.modalType) return '';
    const entry = m.breakdown.find(b => b.type.id === ui.modalType);
    if (!entry) return '';
    const avg = entry.count ? entry.total / entry.count : 0;
    const rows = entry.items
      .slice()
      .sort((a, b) => (b.e.ym - a.e.ym) || ((b.e.d || 0) - (a.e.d || 0)))
      .slice(0, 40)
      .map(x => `<div class="car-mod-tx">
        <div>
          <div style="font-weight:600;font-size:13.5px;">${escapeHtml(x.e.t || 'ללא שם')}</div>
          <div class="mut" style="font-size:11.5px;">${escapeHtml(fmtYm(x.e.ym))}${x.e.d ? ` · יום ${x.e.d}` : ''}</div>
        </div>
        <strong>${fmtMoney(x.amt)}</strong>
      </div>`).join('');

    return `<div class="ms-back" data-car-act="closeModal">
      <div class="ms-sheet" role="dialog" aria-modal="true">
        <div class="car-mod-head">
          <h3>${entry.type.icon} ${escapeHtml(entry.type.label)}</h3>
          <button type="button" class="car-mod-close" data-car-act="closeModal" aria-label="סגור">✕</button>
        </div>
        <div class="car-mod-kpis">
          <div><span>מס׳ פעולות</span><strong>${entry.count}</strong></div>
          <div><span>ממוצע לפעולה</span><strong>${fmtMoney(avg)}</strong></div>
          <div><span>סה״כ (12 חוד׳)</span><strong>${fmtMoney(entry.total)}</strong></div>
        </div>
        <div class="car-mod-list">${rows}</div>
      </div>
    </div>`;
  }

  function renderEmptyState(appState) {
    const cats = getAllCategories(appState);
    const catOpts = `<option value="">זיהוי אוטומטי (${escapeHtml(DEFAULT_CATEGORY)})</option>`
      + cats.map(c => `<option value="${escapeHtml(c.name)}"${state.categoryName === c.name ? ' selected' : ''}>${escapeHtml(c.name)} (${c.count})</option>`).join('');

    return `<div class="car-wrap">
      <div class="card hg car-hero">
        <div class="car-hero-top">
          <div>
            <div class="car-hero-title">🚗 רכב ותחבורה</div>
            <div class="car-hero-sub">לא נמצאו הוצאות תואמות בקטגוריה</div>
          </div>
          ${renderSyncPill()}
        </div>
      </div>
      <div class="card car-card">
        <p style="margin:0 0 10px;">לא נמצאו שורות בקטגוריה <strong>${escapeHtml(state.categoryName || DEFAULT_CATEGORY)}</strong>. בחר את שם הקטגוריה המדויק מהאקסל שלך:</p>
        <select id="car-cat-sel" class="car-cat-sel" data-car-cat style="width:100%;">${catOpts}</select>
      </div>
      ${renderReminders(appState)}
    </div>`;
  }

  function render(appState) {
    const s = appState || (typeof S !== 'undefined' ? S : { exp: [], docs: [] });
    const m = computeMetrics(s);
    if (ui.view === 'filter') {
      return renderFilterScreen(m, s);
    }
    if (!m.rows.length) {
      return renderEmptyState(s);
    }
    return `<div class="car-wrap">
      ${renderHero(m)}
      ${renderChart(m)}
      ${renderBreakdown(m)}
      ${renderFuelCard(m)}
      ${renderReminders(s)}
      ${renderMonthGroups(m)}
      ${m.excluded.length ? `<div class="car-ex-summary car-ex-inline" data-car-view="filter" role="button">
        הוחרגו <strong>${m.excluded.length}</strong> פעולות (${fmtMoney(m.excludedTotal)}) · לחץ לניהול
      </div>` : ''}
      ${renderTypeModal(m)}
    </div>`;
  }

  // ── Actions & Event Delegation ───────────────────────────────────────────
  function isCarScreenActive() {
    return typeof S !== 'undefined' && S.tab === 'more' && S.sub === 'car';
  }

  function commitMutation() {
    saveLocal();
    markDirty();
    schedulePush(700);
    if (typeof drawKeepScroll === 'function') drawKeepScroll();
    else if (typeof draw === 'function') draw(true);
  }

  function handleClick(e) {
    if (!isCarScreenActive()) return false;
    const el = e.target;

    // Close modal when clicking backdrop
    if (el.classList && el.classList.contains('ms-back') && el.dataset.carAct === 'closeModal') {
      ui.modalType = null;
      if (typeof draw === 'function') draw(true);
      return true;
    }

    const viewBtn = el.closest('[data-car-view]');
    if (viewBtn) {
      if (typeof vib === 'function') vib(6);
      ui.view = viewBtn.dataset.carView === 'filter' ? 'filter' : 'overview';
      ui.modalType = null;
      if (typeof draw === 'function') draw(true);
      scrollTo(0, 0);
      return true;
    }

    const actBtn = el.closest('[data-car-act]');
    if (actBtn) {
      const act = actBtn.dataset.carAct;
      if (act === 'closeModal') {
        ui.modalType = null;
        if (typeof draw === 'function') draw(true);
        return true;
      }
      if (act === 'sync') {
        if (typeof vib === 'function') vib(8);
        sync('pull', false).then(() => { if (typeof draw === 'function') draw(true); });
        return true;
      }
      if (act === 'showAll') {
        ui.showAllTx = true;
        if (typeof drawKeepScroll === 'function') drawKeepScroll();
        return true;
      }
    }

    const ymBtn = el.closest('[data-car-ym]');
    if (ymBtn) {
      if (typeof vib === 'function') vib(6);
      const y = Number(ymBtn.dataset.carYm) || 0;
      ui.selYm = (!y || ui.selYm === y) ? null : y;
      if (typeof drawKeepScroll === 'function') drawKeepScroll();
      return true;
    }

    const typeBtn = el.closest('[data-car-type]');
    if (typeBtn) {
      if (typeof vib === 'function') vib(6);
      ui.modalType = typeBtn.dataset.carType || null;
      if (typeof draw === 'function') draw(true);
      return true;
    }

    const togName = el.closest('[data-car-toggle-name]');
    if (togName) {
      if (typeof vib === 'function') vib(8);
      const norm = decodeURIComponent(togName.dataset.carToggleName);
      const label = decodeURIComponent(togName.dataset.carNameLabel || norm);
      const currentlyExcluded = togName.dataset.carNameCur === '1';
      state.excludedNames[norm] = { val: !currentlyExcluded, ts: Date.now(), label };
      commitMutation();
      return true;
    }

    const togTx = el.closest('[data-car-toggle-tx]');
    if (togTx) {
      if (typeof vib === 'function') vib(8);
      const key = decodeURIComponent(togTx.dataset.carToggleTx);
      const currentlyExcluded = togTx.dataset.carTxCur === '1';
      state.excludedTx[key] = { val: !currentlyExcluded, ts: Date.now() };
      commitMutation();
      return true;
    }

    return false;
  }

  function handleChange(e) {
    if (!isCarScreenActive()) return false;
    const t = e.target;
    if (t && t.dataset && t.dataset.carTypeNorm !== undefined) {
      const norm = decodeURIComponent(t.dataset.carTypeNorm);
      const val = t.value;
      if (TYPE_MAP[val]) {
        state.typeOverrides[norm] = { type: val, ts: Date.now() };
        commitMutation();
      }
      return true;
    }
    if (t && t.hasAttribute && t.hasAttribute('data-car-cat')) {
      state.categoryName = String(t.value || '').trim();
      state.categoryUpdatedAt = Date.now();
      ui.selYm = null;
      commitMutation();
      return true;
    }
    return false;
  }

  function handleInput(e) {
    if (!isCarScreenActive()) return false;
    if (e.target && e.target.id === 'car-flt-q') {
      ui.filterQ = e.target.value;
      const pos = e.target.selectionStart;
      if (typeof draw === 'function') draw(true);
      const inp = document.getElementById('car-flt-q');
      if (inp) {
        inp.focus();
        try { inp.setSelectionRange(pos, pos); } catch {}
      }
      return true;
    }
    return false;
  }

  function handleKeydown(e) {
    if (!isCarScreenActive()) return false;
    if (e.key === 'Escape' && ui.modalType) {
      ui.modalType = null;
      if (typeof draw === 'function') draw(true);
      return true;
    }
    return false;
  }

  function onEnterScreen() {
    ui.modalType = null;
    if (typeof navigator !== 'undefined' && navigator.onLine !== false) {
      sync(isDirty() ? 'push' : 'pull', true);
    }
  }

  window.Car = {
    TYPES,
    render,
    getBadge,
    handleClick,
    handleChange,
    handleInput,
    handleKeydown,
    onEnterScreen,
    sync,
    normalizeName,
    classifyType: classifyByKeywords
  };
})();
