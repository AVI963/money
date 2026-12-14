const APP_CONFIG = Object.assign({
  clientId: '579770283485-41n96q8bol22fh83dkgua1lb5fq4n70c.apps.googleusercontent.com',
  workerUrl: 'https://plain-dust-203fmoney-auth.orbach222.workers.dev',
  driveScope: 'https://www.googleapis.com/auth/drive',
  files: {
    exp: 'סך הוצאת משק בית',
    inv: 'תיק השקעות',
    ins: 'לוח תשלומים ביטוח חיים',
    mort: ['סילוקין', 'משכנתא']
  },
  shoppingFileName: 'my_money_shopping.json',
  salaryFileName: 'my_money_salary.json',
  salCpFileName: 'שכר_וקופונים.xlsx',
  receiptsRootFolder: 'Sedrix',
  receiptsSubFolder: 'קבלות ואחריות',
  financeSubFolder: 'פיננסי'
}, window.APP_CONFIG || {});

const CLIENT_ID = APP_CONFIG.clientId;
const SC = APP_CONFIG.driveScope;
const FILES = APP_CONFIG.files;
const W = APP_CONFIG.workerUrl;

const esc = s => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const num = v => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (v === null || v === undefined || v === '') return 0;
  const n = parseFloat(String(v).replace(/,/g, '').replace(/[^\d.\-+eE]/g, '').trim());
  return Number.isFinite(n) ? n : 0;
};

let toastTimer = 0;
function showToast(text, type = 'ok') {
  const el = document.getElementById('app-toast');
  if (!el || !text) return;
  el.textContent = String(text);
  el.className = 'app-toast on' + (type === 'err' ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2800);
}

const COL = ['#3b5bdb', '#0d9488', '#d97706', '#e11d48', '#0284c7', '#65a30d', '#dc2626', '#7c3aed'];
const ICO = [
  [/עיצוב|ריהוט/, '🛋️'],
  [/דיור|שכר|משכנת/, '🏠'],
  [/סופר|מזון|אוכל|מכולת/, '🛒'],
  [/מסעד|קפה|משלוח/, '🍽️'],
  [/רכב|דלק|תחבור|חני|כביש/, '🚗'],
  [/בריאות|רפוא|תרופ|פארם/, '💊'],
  [/טיפוח|ספא|שיער|קוסמט|תספור/, '💅'],
  [/בילוי|פנאי|חופש|טיול|סרט|הופע/, '🎬'],
  [/אופנ|ביגוד|בגד|הנעל|נעלי/, '👕'],
  [/ילדים|תינוק|גן|צעצוע|חוג/, '🧸'],
  [/חשמל|מים|ארנונה|גז|ועד/, '💡'],
  [/תקשור|סלולר|אינטרנט|טלפון/, '📱'],
  [/לימוד|חינוך|קורס|ספר/, '🎓'],
  [/תרומ|צדק|מעשר/, '🤝'],
  [/ביטוח|בנק|עמל/, '🛡️'],
  [/מתנ/, '🎁'],
  [/שונות/, '📦']
];
const ico = c => (ICO.find(x => x[0].test(c)) || [0, '🏷️'])[1];
const W_CATS = ['מוצרי חשמל', 'רכב', 'ריהוט', 'אלקטרוניקה ומחשבים', 'בית וגינה', 'שונות'];
const wCatOf = w => String((w && w.category) || '').trim() || 'שונות';
const SAL_TPL_KEY = 'sal_tpl', SAL_TPL_AT_KEY = 'sal_tpl_at', SAL_SV_KEY = 'sal_sv', SAL_DIRTY_PUSH_KEY = 'sal_dirty_push', SAL_META_KEY = 'my_money_sal_drive_meta_v1', SAL_DRIVE_FILE = APP_CONFIG.salaryFileName || 'my_money_salary.json';
const S = { exp: [], mon: [], inv: [], pen: [], docs: [], bud: {}, sal: null, salAt: 0, cp: [], ins: null, mort: null, syncAt: 0, ym: 0, tab: 'home', sub: '', dcf: '', dcView: '', dcForm: null, dcSaving: false, dcErr: '', wrStatus: 'all', wrCat: '', glFilter: 'all', glSort: 'prio', glOrderEdit: false, glOrder: null, glForm: null, glPendingCover: null, glSaving: false, glErr: '', cpIdx: null, cpEdit: false, cpOrderEdit: false, cpOrder: null, cpUseAmt: '', cpErr: '', hide: false, theme: '', dnSel: null, syncing: false, mPick: false, moreEdit: false, moreLayout: null, homeEdit: false, homeLayout: null, qaEdit: false, qaLayout: null, wForm: null, wViewId: '', wPendingCover: null, wPendingFiles: [], wSaving: false, wErr: '', dcStatus: 'all', gsOpen: false, gsQ: '', excl: new Set(), unexcl: new Set(), fire: null, salCpRows: [], salCpLoaded: false, salCpErr: '', cpAddOpen: false, pv: { by: 'm', rows: 'c', sel: [], open: [], q: '', from: 0, to: 0, pr: '12', dr: null } };
let token, cc, quotesAbort = null;
const $ = s => document.querySelector(s), ls = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch (e) { } };
const vib = (ms = 8) => { try { navigator.vibrate && navigator.vibrate(ms) } catch (e) { } };
const expKey = e => `${e.ym}|${e.d || 0}|${String(e.c || '').trim()}|${String(e.t || '').trim()}|${e.a}`;
const isExcl = e => { const k = expKey(e); return (e.sheetExcl && !S.unexcl.has(k)) || S.excl.has(k) };
function saveExcl() { ls('excl', JSON.stringify([...S.excl])); ls('unexcl', JSON.stringify([...S.unexcl])) }
const SVG = {
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24"><path d="M9.9 4.2A10.4 10.4 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.2 3.2"/><path d="M6.6 6.6C4 8.4 2 12 2 12s3.5 8 10 8a9.8 9.8 0 0 0 5.4-1.6"/><path d="m2 2 20 20"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
  sync: '<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 0 0-15-6.7L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15 6.7l3-2.7"/><path d="M16 16h5v5"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/></svg>',
  chevD: '<svg class="chev" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>'
};
const isDarkTheme = () => S.theme ? S.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
function applyTheme(t) {
  S.theme = (t === 'dark' || t === 'light') ? t : '';
  if (S.theme) document.documentElement.dataset.theme = S.theme;
  else delete document.documentElement.dataset.theme;
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
    if (S.theme) m.content = S.theme === 'dark' ? '#090d16' : '#f4f6fa';
    else m.content = (m.media && m.media.includes('dark')) ? '#090d16' : '#f4f6fa';
  });
}
const fmt = n => S.hide ? '₪•••' : (n < 0 ? '-' : '') + '₪' + Math.round(Math.abs(n)).toLocaleString('he-IL'), pct = n => Number.isFinite(n) ? (n > 0 ? '+' : '') + n.toFixed(1) + '%' : '—';
const shortK = n => { if (S.hide) return '••'; const a = Math.abs(n); return a >= 1000 ? (a / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : Math.round(a).toLocaleString('he-IL') };
const fix = d => new Date(d.getTime() + 432e5), ymOf = d => { d = fix(d); return d.getFullYear() * 100 + d.getMonth() + 1 };
const ymLb = y => y && Number.isFinite(y) ? new Date(Math.floor(y / 100), y % 100 - 1, 1).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' }) : '';
const ymShort = y => y && Number.isFinite(y) ? new Date(Math.floor(y / 100), y % 100 - 1, 1).toLocaleDateString('he-IL', { month: 'short', year: '2-digit' }) : '';
const T = (a, k) => a.reduce((s, r) => s + (+r[k] || 0), 0), dl = d => d instanceof Date && !isNaN(+d) ? d.toLocaleDateString('he-IL') : '—';

function skeletonScreen() {
  return `<div class="sk-wrap" aria-busy="true" aria-label="טוען נתונים">
    <div class="sk-hdr">
      <div><div class="sk-line w40 h22"></div><div class="sk-line w55 h12" style="margin-top:8px"></div></div>
      <div class="sk-acts"><div class="sk-circle"></div><div class="sk-circle"></div><div class="sk-circle"></div></div>
    </div>
    <div class="sk-pills"><div class="sk-pill"></div><div class="sk-pill"></div><div class="sk-pill"></div><div class="sk-pill"></div></div>
    <div class="card sk-hero">
      <div class="sk-line w30 h12"></div>
      <div class="sk-line w55 h38" style="margin-top:10px"></div>
      <div class="sk-line w70 h14" style="margin-top:12px"></div>
      <div class="sk-box" style="margin-top:16px"></div>
      <div class="sk-trio"><div><div class="sk-line w60 h12"></div><div class="sk-line w75 h16" style="margin-top:6px"></div></div><div><div class="sk-line w60 h12"></div><div class="sk-line w75 h16" style="margin-top:6px"></div></div><div><div class="sk-line w60 h12"></div><div class="sk-line w75 h16" style="margin-top:6px"></div></div></div>
    </div>
    <div class="card">
      <div class="sk-line w45 h16"></div>
      <div class="sk-row"><div class="sk-ico"></div><div style="flex:1"><div class="sk-line w50 h14"></div><div class="sk-line w30 h11" style="margin-top:6px"></div></div><div class="sk-line w20 h16"></div></div>
      <div class="sk-row"><div class="sk-ico"></div><div style="flex:1"><div class="sk-line w45 h14"></div><div class="sk-line w35 h11" style="margin-top:6px"></div></div><div class="sk-line w20 h16"></div></div>
      <div class="sk-row"><div class="sk-ico"></div><div style="flex:1"><div class="sk-line w55 h14"></div><div class="sk-line w25 h11" style="margin-top:6px"></div></div><div class="sk-line w20 h16"></div></div>
    </div>
  </div>`;
}

function msg(t, isHtml = false) {
  $('#app').innerHTML = '<div id="msg"><p>' + (isHtml ? t : esc(t)) + '</p></div>';
}

function reviveInsDates(ins) {
  if (!ins) return null;
  if (ins.end && !(ins.end instanceof Date)) ins.end = new Date(ins.end);
  if (Array.isArray(ins.pay)) ins.pay.forEach(p => { if (p && p.d && !(p.d instanceof Date)) p.d = new Date(p.d) });
  return ins;
}
function reviveMortDates(mort) {
  if (!mort) return null;
  if (Array.isArray(mort.pulses)) mort.pulses.forEach(p => { if (p && p.d && !(p.d instanceof Date)) p.d = new Date(p.d) });
  if (Array.isArray(mort.pay)) mort.pay.forEach(p => { if (p && p.d && !(p.d instanceof Date)) p.d = new Date(p.d) });
  return mort;
}

function saveSnap() {
  const core = { exp: S.exp, mon: S.mon, inv: S.inv.map(r => ({ ...r, live: 0 })), pen: S.pen, docs: S.docs, bud: S.bud, cp: S.cp, salCpRows: S.salCpRows, salCpLoaded: S.salCpLoaded, sal: S.sal, salAt: S.salAt || 0, ym: S.ym, syncAt: S.syncAt };
  if (S.sal && Object.keys(S.sal).length) saveSalTplLocal();
  try { ls('data', JSON.stringify({ ...core, ins: S.ins, mort: S.mort })) }
  catch (e) { try { ls('data', JSON.stringify(core)) } catch (e2) { } }
}
function rehydrateSnap(d) {
  if (!d || typeof d !== 'object') return false;
  const hasExp = Array.isArray(d.exp) && d.exp.length > 0;
  const hasSal = d.sal && typeof d.sal === 'object' && Object.keys(d.sal).length > 0;
  const hasCp = Array.isArray(d.cp) && d.cp.length > 0;
  if (!hasExp && !hasSal && !hasCp) return false;
  if (!Array.isArray(d.exp)) d.exp = [];
  if (!Array.isArray(d.mon)) d.mon = [];
  if (!Array.isArray(d.cp)) d.cp = [];
  if (!Array.isArray(d.salCpRows)) d.salCpRows = [];
  if (Array.isArray(d.inv)) d.inv.forEach(r => { if (r) r.live = 0 });
  if (d.ins) reviveInsDates(d.ins);
  if (d.mort) reviveMortDates(d.mort);
  if (!hasSal && S.sal && Object.keys(S.sal).length) { delete d.sal; delete d.salAt }
  Object.assign(S, d);
  return true;
}
function syncLabel() {
  if (S.syncing) return { cls: 'busy', txt: 'מסנכרן...' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { cls: 'off', txt: 'מצב אופליין' };
  if (!S.syncAt) return { cls: 'off', txt: token ? 'מחובר' : 'לא מסונכרן' };
  const mins = Math.floor((Date.now() - S.syncAt) / 60000);
  const t = mins < 1 ? 'עודכן עכשיו' : mins < 60 ? `לפני ${mins} דק׳` : new Date(S.syncAt).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
  return { cls: token ? '' : 'off', txt: t };
}
function updateSyncPill() {
  const slb = syncLabel();
  document.querySelectorAll('header .sync-pill').forEach(el => {
    el.className = 'sync-pill ' + (slb.cls || '');
    el.innerHTML = '<i></i>' + esc(slb.txt);
  });
  document.querySelectorAll('header [data-sync]').forEach(el => el.classList.toggle('spin', !!S.syncing));
}
function dataSig() {
  return JSON.stringify([
    S.exp.length, S.mon, S.inv.length, S.pen.length, S.docs.length,
    !!S.ins, !!S.mort, S.cp.length, S.salCpLoaded,
    S.sal ? Object.keys(S.sal).length : 0, S.err
  ]);
}
function drawKeepScroll() {
  const wy = window.scrollY || 0;
  const slot = document.getElementById('pw-main-slot');
  const sy = slot ? slot.scrollTop : 0;
  draw(true);
  const slot2 = document.getElementById('pw-main-slot');
  if (slot2 && sy) slot2.scrollTop = sy;
  if (wy) window.scrollTo(0, wy);
}

async function driveFetchWithRetry(url, opts = {}, retried = false) {
  if (!token && ls('rt')) await refresh();
  if (!token) {
    const err = new Error('החיבור פג, לחץ על סנכרן');
    err.code = 401;
    throw err;
  }
  const usedToken = token;
  const headers = { ...(opts.headers || {}), Authorization: 'Bearer ' + usedToken };
  const res = await fetch(url, { ...opts, headers });
  if (res.status === 401 && !retried) {
    if (token === usedToken) { token = null; ls('tok', null) }
    if (token || await refresh()) return driveFetchWithRetry(url, opts, true);
    const err = new Error('החיבור פג, לחץ על סנכרן');
    err.code = 401;
    throw err;
  }
  if (res.status === 429 && !retried) {
    await new Promise(r => setTimeout(r, 1100 + Math.floor(Math.random() * 500)));
    return driveFetchWithRetry(url, opts, true);
  }
  if (res.status === 403) {
    let reason = ''; try { const j = await res.clone().json(); reason = String((j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason) || '') } catch (e) { }
    if (/ratelimit/i.test(reason)) {
      if (!retried) { await new Promise(r => setTimeout(r, 1100 + Math.floor(Math.random() * 500))); return driveFetchWithRetry(url, opts, true) }
      const rl = new Error('Google Drive מגביל זמנית את קצב הבקשות, נסה שוב בעוד רגע'); rl.code = 429; throw rl;
    }
    if (reason === 'insufficientFilePermissions') { const e2 = new Error('אין לך הרשאת עריכה לקובץ או לתיקייה הזאת (צפייה בלבד)'); e2.code = 403; e2.readOnly = true; throw e2 }
    const err = new Error('חסרה הרשאת גישה מלאה ל-Google Drive (403) — לחץ על סנכרן לאישור מחדש');
    err.code = 403;
    err.needScope = true;
    throw err;
  }
  return res;
}

const XLSX_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
let xlsxWorker = null, xlsxWorkerReady = false, xlsxWorkerBroken = false, xlsxReqSeq = 0;
const xlsxPending = new Map();

function initXlsxWorker() {
  if (xlsxWorkerBroken || typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') return null;
  if (xlsxWorker) return xlsxWorker;
  try {
    const src = [
      'const fix=d=>new Date(d.getTime()+432e5);',
      'const ymOf=d=>{const fd=fix(d);return fd.getFullYear()*100+fd.getMonth()+1};',
      'const num=' + num.toString() + ';',
      parseLocalDate.toString(),
      toExcelDate.toString(),
      toMonthYm.toString(),
      fev.toString(),
      extractExtra.toString(),
      parseExpWb.toString(),
      parseInvWb.toString(),
      parseIns.toString(),
      parseMort.toString(),
      'let loaded=false;',
      'function ensure(u){if(loaded&&typeof XLSX!=="undefined")return;importScripts(u);if(typeof XLSX==="undefined")throw new Error("SheetJS_missing");loaded=true;}',
      'self.onmessage=e=>{const d=e.data||{};if(d.type==="init"){try{ensure(d.xlsxUrl);self.postMessage({type:"ready"})}catch(err){self.postMessage({type:"init_err"})}return;}try{ensure(d.xlsxUrl);const wb=XLSX.read(new Uint8Array(d.buffer),{type:"array",cellDates:true});const out=d.type==="exp"?parseExpWb(wb):d.type==="inv"?parseInvWb(wb):d.type==="ins"?parseIns(wb):d.type==="mort"?parseMort(wb):null;if(!out)throw new Error("סוג קובץ לא נתמך");self.postMessage({id:d.id,ok:true,data:out});}catch(err){self.postMessage({id:d.id,ok:false,error:(err&&err.message)?err.message:String(err)});}};'
    ].join('\n');
    const blobUrl = URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
    const w = new Worker(blobUrl);
    setTimeout(() => { try { URL.revokeObjectURL(blobUrl) } catch (e) { } }, 5000);
    w.onmessage = e => {
      const d = e.data || {};
      if (d.type === 'ready') { xlsxWorkerReady = true; return }
      if (d.type === 'init_err') {
        xlsxWorkerBroken = true; xlsxWorkerReady = false;
        try { w.terminate() } catch (err) { }
        xlsxWorker = null;
        return;
      }
      const p = xlsxPending.get(d.id);
      if (!p) return;
      xlsxPending.delete(d.id);
      clearTimeout(p.timer);
      if (d.ok) p.resolve(d.data);
      else p.reject(new Error(d.error || 'שגיאה בפענוח קובץ אקסל'));
    };
    w.onerror = () => {
      xlsxWorkerBroken = true; xlsxWorkerReady = false;
      try { w.terminate() } catch (err) { }
      xlsxWorker = null;
      xlsxPending.forEach(p => { clearTimeout(p.timer); p.reject(new Error('worker_failed')) });
      xlsxPending.clear();
    };
    w.postMessage({ type: 'init', xlsxUrl: XLSX_CDN_URL });
    xlsxWorker = w;
    return w;
  } catch (e) {
    xlsxWorkerBroken = true;
    return null;
  }
}

function toExcelDate(v) {
  if (v instanceof Date) return isNaN(+v) ? null : v;
  if (typeof v === 'number' && v > 20000 && v < 100000) {
    const d = new Date(Math.round((v - 25569) * 864e5));
    return isNaN(+d) ? null : d;
  }
  if (typeof v === 'string' && v.trim()) {
    const d = parseLocalDate(v.trim());
    if (d && !isNaN(+d)) return d;
    const p = new Date(v.trim());
    return isNaN(+p) ? null : p;
  }
  return null;
}
function toMonthYm(v, fallbackYr = 0) {
  if (v === null || v === undefined || v === '') return 0;
  if (v instanceof Date) return isNaN(+v) ? 0 : ymOf(v);
  if (typeof v === 'number') {
    if (v > 20000 && v < 100000) {
      const d = new Date(Math.round((v - 25569) * 864e5));
      return isNaN(+d) ? 0 : ymOf(d);
    }
    const iv = Math.floor(v);
    if (iv >= 190001 && iv <= 210012 && (iv % 100 >= 1 && iv % 100 <= 12)) return iv;
    return 0;
  }
  const s = String(v).trim();
  if (!s) return 0;
  let m = s.match(/^(\d{4})[-./](\d{1,2})(?:[-./]\d{1,2})?$/);
  if (m) { const mo = +m[2]; if (mo >= 1 && mo <= 12) return +m[1] * 100 + mo; }
  m = s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4})$/);
  if (m) { const mo = +m[2]; if (mo >= 1 && mo <= 12) return +m[3] * 100 + mo; }
  m = s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{2})$/);
  if (m) { const mo = +m[2]; if (mo >= 1 && mo <= 12) return (2000 + +m[3]) * 100 + mo; }
  m = s.match(/^(\d{1,2})[-./](\d{4})$/);
  if (m) { const mo = +m[1]; if (mo >= 1 && mo <= 12) return +m[2] * 100 + mo; }
  m = s.match(/^(\d{1,2})[-./](\d{2})$/);
  if (m) { const mo = +m[1]; if (mo >= 1 && mo <= 12) return (2000 + +m[2]) * 100 + mo; }
  const heMonths = [
    [/ינואר|ינו/, 1], [/פברואר|פבר/, 2], [/מרץ|מרס/, 3], [/אפריל|אפר/, 4],
    [/מאי/, 5], [/יוני|יונ/, 6], [/יולי|יול/, 7], [/אוגוסט|אוג/, 8],
    [/ספטמבר|ספט/, 9], [/אוקטובר|אוק/, 10], [/נובמבר|נוב/, 11], [/דצמבר|דצמ/, 12]
  ];
  const hm = heMonths.find(([rx]) => rx.test(s));
  if (hm) {
    const ym = s.match(/\b(20\d{2})\b/) || s.match(/\b(\d{2})\b/);
    if (ym) return (+ym[1] < 100 ? 2000 + +ym[1] : +ym[1]) * 100 + hm[1];
    if (fallbackYr) return fallbackYr * 100 + hm[1];
  }
  const d = toExcelDate(s);
  return d ? ymOf(d) : 0;
}
function parseExpWb(wb) {
  const mainName = wb.Sheets['ראשי'] ? 'ראשי' : wb.SheetNames[0];
  const ws = wb.Sheets[mainName];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, range: 0 });
  const exp = [], cp = [], monMap = {};
  const wNum = v => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (v === null || v === undefined || v === '') return 0;
    const n = parseFloat(String(v).replace(/,/g, '').replace(/[^\d.\-+eE]/g, '').trim());
    return Number.isFinite(n) ? n : 0;
  };
  const gi = (rows[0] || []).findIndex(c => String(c || '').includes('גיפט')), cj = gi >= 0 ? gi : 23;

  const colS = n => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const cellCache = {}, vis = new Set();
  const getSheetVal = (shName, addr) => {
    const targetName = shName || mainName;
    const key = targetName + '!' + addr;
    if (key in cellCache) return cellCache[key];
    const targetWs = wb.Sheets[targetName];
    if (vis.has(key) || !targetWs) return 0;
    const c = targetWs[addr];
    if (!c) return 0;
    if (c.v instanceof Date && !isNaN(+c.v)) {
      const ser = Math.round((c.v.getTime() - Date.UTC(1899, 11, 30)) / 864e5);
      return (cellCache[key] = ser);
    }
    if (typeof c.v === 'number' && Number.isFinite(c.v)) return (cellCache[key] = c.v);
    if (c.f && typeof fev === 'function') {
      vis.add(key);
      const v = fev(c.f, a => getSheetVal(targetName, a), (s, a) => getSheetVal(s, a));
      vis.delete(key);
      if (typeof v === 'number' && Number.isFinite(v)) return (cellCache[key] = v);
      if (typeof v === 'boolean') return (cellCache[key] = +v);
      return (cellCache[key] = typeof v === 'string' ? v : num(v));
    }
    if (typeof c.v === 'string') return (cellCache[key] = c.v);
    return (cellCache[key] = num(c.v));
  };
  const readNumCell = (targetWs, shName, row, colIdx, rowNum) => {
    const raw = row ? row[colIdx] : undefined;
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
    if (raw !== undefined && raw !== null && raw !== '') {
      const p = num(raw);
      if (p) return p;
    }
    if (targetWs) {
      const addr = colS(colIdx) + rowNum;
      const c = targetWs[addr];
      if (c && c.f) return num(getSheetVal(shName, addr));
      if (c && c.w) return num(c.w);
    }
    return 0;
  };
  const readYmCell = (targetWs, shName, row, colIdx, rowNum) => {
    const raw = row ? row[colIdx] : undefined;
    const ym0 = toMonthYm(raw);
    if (ym0) return ym0;
    if (targetWs) {
      const addr = colS(colIdx) + rowNum;
      const c = targetWs[addr];
      if (c && c.v !== undefined) { const ym1 = toMonthYm(c.v); if (ym1) return ym1; }
      if (c && c.w) { const ym2 = toMonthYm(c.w); if (ym2) return ym2; }
      if (c && c.f) { const v = getSheetVal(shName, addr); const ym3 = toMonthYm(v); if (ym3) return ym3; }
    }
    return 0;
  };

  rows.slice(1).forEach(x => {
    if (!x) return;
    const amt = num(x[1]);
    const dt = toExcelDate(x[4]);
    const cat = String(x[2] || '').trim();
    if (amt > 0 && cat && dt) {
      const fd = fix(dt);
      const sheetExcl = /חד[\s-]?פעמי|חריג/.test(`${x[0] || ''} ${x[3] || ''} ${x[5] || ''}`);
      exp.push({ t: String(x[0] || ''), a: amt, c: cat, ym: fd.getFullYear() * 100 + fd.getMonth() + 1, d: fd.getDate(), sheetExcl });
    }
    const cpAmt = typeof x[cj + 1] === 'number' ? x[cj + 1] : num(x[cj + 1]);
    if (x[cj] && cpAmt > 0 && !String(x[cj]).startsWith('סה')) cp.push({ n: String(x[cj]), a: cpAmt, c: String(x[cj + 2] || '') });
  });

  const fallbackYr = exp.length ? Math.floor(Math.max(...exp.map(e => e.ym)) / 100) : new Date().getFullYear();
  const readYmCellYr = (targetWs, shName, row, colIdx, rowNum) => {
    const raw = row ? row[colIdx] : undefined;
    const ym0 = toMonthYm(raw, fallbackYr);
    if (ym0) return ym0;
    if (targetWs) {
      const addr = colS(colIdx) + rowNum;
      const c = targetWs[addr];
      if (c && c.v !== undefined) { const ym1 = toMonthYm(c.v, fallbackYr); if (ym1) return ym1; }
      if (c && c.w) { const ym2 = toMonthYm(c.w, fallbackYr); if (ym2) return ym2; }
      if (c && c.f) { const v = getSheetVal(shName, addr); const ym3 = toMonthYm(v, fallbackYr); if (ym3) return ym3; }
    }
    return 0;
  };

  // Collect all candidate (dtCol, incCol) pairs in main sheet and pick the one with actual monthly income data
  const dtCands = new Set([9]), incCands = new Set([13]);
  for (let hr = 0; hr < Math.min(6, rows.length); hr++) {
    const r = rows[hr] || [];
    for (let c = 6; c < r.length; c++) {
      const txt = String(r[c] || '').trim();
      if (!txt) continue;
      if (/חודש|תאריך|תקופה/.test(txt)) dtCands.add(c);
      if (/הכנס|משכור|נטו|(^|\s)שכר(\s|$)/.test(txt) && !/דיר|ממוצע|יעד|הוצא|פנוי/.test(txt)) incCands.add(c);
    }
  }
  let bestMap = null, bestIncYms = -1, bestIncCount = -1, bestYmCount = -1;
  for (const dCol of dtCands) {
    for (const iCol of incCands) {
      if (dCol === iCol) continue;
      const curMap = {};
      let incCount = 0, ymCount = 0;
      for (let idx = 0; idx < rows.length - 1; idx++) {
        const x = rows[idx + 1];
        if (!x) continue;
        const rowNum = idx + 2;
        const ym = readYmCellYr(ws, mainName, x, dCol, rowNum);
        if (!ym) continue;
        ymCount++;
        const mInc = readNumCell(ws, mainName, x, iCol, rowNum);
        if (mInc > 0) {
          incCount++;
          curMap[ym] = (curMap[ym] || 0) + mInc;
        } else if (!(ym in curMap)) {
          curMap[ym] = 0;
        }
      }
      const incYms = Object.values(curMap).filter(v => v > 0).length;
      const distYms = Object.keys(curMap).length;
      if (incYms > bestIncYms || (incYms === bestIncYms && incCount > bestIncCount) || (incYms === bestIncYms && incCount === bestIncCount && distYms > bestYmCount)) {
        bestIncYms = incYms;
        bestIncCount = incCount;
        bestYmCount = distYms;
        bestMap = curMap;
      }
    }
  }
  if (bestMap) Object.assign(monMap, bestMap);

  // Fallback: if no positive income found on main sheet, scan all other sheets
  if (bestIncCount <= 0) {
    for (const shName of wb.SheetNames) {
      if (shName === mainName) continue;
      const sws = wb.Sheets[shName];
      const sRows = XLSX.utils.sheet_to_json(sws, { header: 1, raw: true, range: 0 });
      let sDt = -1, sInc = -1;
      for (let hr = 0; hr < Math.min(12, sRows.length); hr++) {
        const r = sRows[hr] || [];
        for (let c = 0; c < r.length; c++) {
          const txt = String(r[c] || '').trim();
          if (!txt) continue;
          if (sDt < 0 && /חודש|תאריך|תקופה/.test(txt)) sDt = c;
          if (sInc < 0 && /הכנס|משכור|נטו|(^|\s)שכר(\s|$)/.test(txt) && !/דיר|ממוצע|יעד|הוצא|פנוי/.test(txt)) sInc = c;
        }
      }
      if (sDt >= 0 && sInc >= 0 && sDt !== sInc) {
        for (let idx = 0; idx < sRows.length - 1; idx++) {
          const x = sRows[idx + 1];
          if (!x) continue;
          const rowNum = idx + 2;
          const ym = readYmCellYr(sws, shName, x, sDt, rowNum);
          const mInc = ym ? readNumCell(sws, shName, x, sInc, rowNum) : 0;
          if (ym && mInc > 0) monMap[ym] = (monMap[ym] || 0) + mInc;
        }
      }
    }
  }

  const mon = Object.entries(monMap).map(([ym, inc]) => ({ ym: +ym, inc })).sort((a, b) => a.ym - b.ym);
  const extra = extractExtra(wb);
  return { exp, mon, cp, bud: extra.bud, sal: extra.sal };
}
function parseInvWb(wb) {
  const g = n => wb.Sheets[n] ? XLSX.utils.sheet_to_json(wb.Sheets[n], { cellDates: true }) : [];
  const raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
  const inv = raw.map(r => {
    const out = { ...r };
    const val = num(r['שווי ₪'] ?? r['שווי'] ?? r['שווי בש"ח']);
    const qty = num(r['כמות'] ?? r['יחידות']);
    const cost = num(r['עלות ₪'] ?? r['עלות'] ?? r['עלות רכישה']);
    const secId = String(r['מספר נייר'] ?? r['מספר נייר ערך'] ?? r['סימול'] ?? r['טיקר'] ?? r['Symbol'] ?? '').trim();
    if (val > 0) out['שווי ₪'] = val;
    if (qty > 0) out['כמות'] = qty;
    if (cost > 0) out['עלות ₪'] = cost;
    if (secId) out['מספר נייר'] = secId;
    return out;
  }).filter(r => num(r['שווי ₪']) > 0 || num(r['כמות']) > 0);
  return { inv, pen: g('פנסיה'), docs: g('מסמכים') };
}

function parseExcelMain(type, buffer) {
  if (typeof XLSX === 'undefined') throw new Error('ספריית האקסל עדיין נטענת, נסה שוב בעוד רגע');
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  if (type === 'exp') return parseExpWb(wb);
  if (type === 'inv') return parseInvWb(wb);
  if (type === 'ins') return parseIns(wb);
  if (type === 'mort') return parseMort(wb);
  throw new Error('סוג קובץ לא נתמך: ' + type);
}

async function parseExcel(type, buffer) {
  initXlsxWorker();
  if (!xlsxWorker || !xlsxWorkerReady) return parseExcelMain(type, buffer);
  try {
    return await new Promise((resolve, reject) => {
      const id = ++xlsxReqSeq;
      const timer = setTimeout(() => {
        xlsxPending.delete(id);
        reject(new Error('worker_timeout'));
      }, 4000);
      xlsxPending.set(id, { resolve, reject, timer });
      xlsxWorker.postMessage({ id, type, buffer, xlsxUrl: XLSX_CDN_URL });
    });
  } catch (e) {
    if (!/מבנה|לא נתמך/.test(String(e && e.message || ''))) {
      xlsxWorkerBroken = true; xlsxWorkerReady = false;
      return parseExcelMain(type, buffer);
    }
    throw e;
  }
}

let forceReload = false;
const fileSig = {};
function dataKnown(kind) {
  return kind === 'exp' ? S.exp.length > 0 : kind === 'inv' ? (S.inv.length > 0 || S.pen.length > 0 || S.docs.length > 0) : kind === 'ins' ? !!S.ins : kind === 'mort' ? !!S.mort : kind === 'salcp' ? (S.salCpLoaded && !!salMap()) : false;
}
let acctEmail = ls('acct') || '';
function fixDriveUrl(u) {
  try {
    const url = new URL(u);
    if (!/^(drive|docs)\.google\.com$/.test(url.hostname) || !acctEmail || url.searchParams.has('authuser')) return u;
    url.searchParams.set('authuser', acctEmail);
    return url.toString();
  } catch (e) { return u }
}
async function ensureAcct() {
  if (acctEmail || !token) return;
  try {
    const r = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)');
    if (!r.ok) return;
    const j = await r.json(), m = j.user && j.user.emailAddress;
    if (m) { acctEmail = m; ls('acct', m) }
  } catch (e) { }
}
function tgHas(k) { try { const v = JSON.parse(localStorage.getItem('tg_' + k) || 'null'); return !!(v && v.o) } catch (e) { return false } }
if (window.TG) {
  TG.hooks.gl = { orderOk: () => (S.glSort || 'manual') === 'manual', onOrder: () => { S.glSort = 'manual' } };
  TG.hooks.home = { onOrder: ids => { const m = Object.fromEntries(getHomeList().map(x => [x.id, x])); saveHomeList(ids.map(i => m[i]).filter(Boolean)) } };
  TG.hooks.qa = { onOrder: ids => { const m = Object.fromEntries(getQaList().map(x => [x.id, x])); saveQaList(ids.map(i => m[i]).filter(Boolean)) } };
}
async function getFileBuffer(name, kind) {
  const q = encodeURIComponent((name[0] == '=' ? "name = '" + name.slice(1) + "'" : "name contains '" + name + "'") + " and trashed=false and mimeType!='application/vnd.google-apps.folder'");
  const listRes = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/files?fields=files(id,name,modifiedTime,md5Checksum)&supportsAllDrives=true&includeItemsFromAllDrives=true&orderBy=' + encodeURIComponent('modifiedTime desc') + '&q=' + q);
  const l = await listRes.json();
  if (l.error) {
    const e = new Error(l.error.message || 'שגיאת Google Drive');
    e.code = l.error.code;
    throw e;
  }
  if (!l.files || !l.files.length) throw new Error('לא נמצא בדרייב קובץ ששמו כולל: ' + name);
  if (kind) {
    const f0 = l.files[0], sig = 'p6|' + f0.id + '|' + (f0.md5Checksum || f0.modifiedTime || '');
    if (!forceReload && (f0.md5Checksum || f0.modifiedTime) && dataKnown(kind) && ls('fm_' + kind) === sig) return null; /* unchanged: skip download + parse */
    fileSig[kind] = sig;
  }
  const mediaRes = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/files/' + l.files[0].id + '?alt=media&supportsAllDrives=true');
  if (!mediaRes.ok) throw new Error('שגיאה בהורדת הקובץ מהדרייב (' + mediaRes.status + ')');
  return mediaRes.arrayBuffer();
}

async function getAnyBuffer(names, kind) {
  let er;
  for (const n of names) {
    try { return await getFileBuffer(n, kind) }
    catch (x) { er = x; if (x.code === 401 || x.code === 403 || /פג/.test(x.message)) throw x }
  }
  throw er || new Error('לא נמצא קובץ תואם');
}

async function getFile(name) {
  return XLSX.read(await getFileBuffer(name), { type: 'array', cellDates: true });
}

let loadPromise = null;
async function load() {
  if (loadPromise) return loadPromise;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    S.syncing = false;
    if (!$('nav').hidden) draw(true);
    return;
  }
  loadPromise = (async () => {
    const hadUI = !$('nav').hidden || S.exp.length > 0 || !!salMap();
    const prevSig = hadUI ? dataSig() : '';
    S.syncing = true;
    if (hadUI) { $('nav').hidden = false; updateSyncPill(); }
    else $('#app').innerHTML = skeletonScreen();

    try {
      initXlsxWorker();
      if (!token && ls('rt')) await refresh();

      let renderedEarly = false;
      const applyExpData = d => {
        const hasSalCp = S.salCpLoaded || (salMap() && salMap().layout === 'vert2026');
        S.exp = d.exp; S.mon = d.mon; S.bud = d.bud || {};
        if (!hasSalCp) {
          S.cp = d.cp;
          if (d.sal && Object.keys(d.sal).length) {
            S.sal = d.sal; S.salAt = Date.now();
            saveSalTplLocal();
            syncSalSvWithSheet();
          }
        }
        S.err = ''; S.scopeErr = false;
        const allYms = S.exp.map(e => e.ym);
        if (!allYms.length) S.ym = ymOf(new Date());
        else if (!S.ym || !allYms.includes(S.ym)) S.ym = Math.max(...allYms);
        if (!S.pv.from) setPr('12');
      };

      const expTask = getFileBuffer(FILES.exp, 'exp').then(buf => buf ? parseExcel('exp', buf) : { unchanged: true }).then(d => {
        if (!hadUI && !d.unchanged) {
          applyExpData(d);
          renderedEarly = true;
          $('nav').hidden = false;
          draw();
        }
        return d;
      });
      const invTask = getFileBuffer(FILES.inv, 'inv').then(buf => buf ? parseExcel('inv', buf) : { unchanged: true });
      const insTask = getFileBuffer(FILES.ins, 'ins').then(buf => buf ? parseExcel('ins', buf) : { unchanged: true });
      const mortTask = getAnyBuffer(FILES.mort, 'mort').then(buf => buf ? parseExcel('mort', buf) : { unchanged: true });
      const salCpTask = getSalCpBuffer('salcp').then(buf => buf ? parseSalCpBuffer(buf) : { unchanged: true });

      const [expRes, invRes, insRes, mortRes, salCpRes] = await Promise.allSettled([expTask, invTask, insTask, mortTask, salCpTask]);

      if (expRes.status === 'rejected') throw expRes.reason;
      if (!renderedEarly && !expRes.value.unchanged) applyExpData(expRes.value);

      if (invRes.status === 'fulfilled' && invRes.value.unchanged) { S.invErr = ''; }
      else if (invRes.status === 'fulfilled') {
        S.inv = invRes.value.inv; S.pen = invRes.value.pen; S.docs = invRes.value.docs; S.invErr = '';
      } else {
        S.invErr = invRes.reason && invRes.reason.message ? invRes.reason.message : String(invRes.reason || '');
      }

      if (insRes.status === 'fulfilled' && insRes.value.unchanged) { S.insErr = ''; }
      else if (insRes.status === 'fulfilled') {
        S.ins = reviveInsDates(insRes.value); S.insErr = '';
      } else {
        const msgIns = insRes.reason && insRes.reason.message ? insRes.reason.message : String(insRes.reason || '');
        S.insErr = msgIns;
        if (/לא נמצא|מבנה/.test(msgIns)) S.ins = null;
      }

      if (mortRes.status === 'fulfilled' && mortRes.value.unchanged) { S.mortErr = ''; }
      else if (mortRes.status === 'fulfilled') {
        S.mort = reviveMortDates(mortRes.value); S.mortErr = '';
      } else {
        const msgMort = mortRes.reason && mortRes.reason.message ? mortRes.reason.message : String(mortRes.reason || '');
        S.mortErr = 'שגיאה בקריאת קובץ המשכנתא: ' + msgMort;
        if (/לא נמצא|מבנה/.test(msgMort)) S.mort = null;
      }

      if (salCpRes.status === 'fulfilled' && salCpRes.value.unchanged) { S.salCpLoaded = true; S.salCpErr = ''; }
      else if (salCpRes.status === 'fulfilled') {
        applySalCpData(salCpRes.value);
        S.salCpErr = '';
      } else {
        S.salCpErr = salCpRes.reason && salCpRes.reason.message ? salCpRes.reason.message : String(salCpRes.reason || '');
      }

      S.syncAt = Date.now();
      saveSnap();
      [['exp', expRes], ['inv', invRes], ['ins', insRes], ['mort', mortRes], ['salcp', salCpRes]].forEach(([k, r]) => { if (r.status === 'fulfilled' && !r.value.unchanged && fileSig[k]) ls('fm_' + k, fileSig[k]) });
      recordNetWorthSnap();
      S.rt2 = 0;
      S.syncing = false;
      $('nav').hidden = false;
      if (!hadUI || !renderedEarly && dataSig() !== prevSig) {
        if (hadUI) drawKeepScroll();
        else draw(renderedEarly);
      } else {
        updateSyncPill();
      }
      S.files = null;
      ensureAcct();
      if (S.tab == 'more' && (S.sub == 'dc' || S.sub == 'wr')) loadFiles();
      if (S.inv.length) quotes();
      if (window._shopSync) window._shopSync('pull', true);
      if (salCpPendingPush || ls(SALCP_DIRTY_KEY) === '1') syncSalCpToDrive();
      else if (!S.salCpLoaded) syncSalDrive('pull');
    } catch (e) {
      S.syncing = false;
      if ((e.code === 401 || /פג/.test(e.message)) && !S.rt2) {
        S.rt2 = 1;
        loadPromise = null;
        if (await refresh()) return load();
      }
      S.err = e.message;
      S.scopeErr = !!e.needScope || e.code === 403;
      if (S.exp.length || salMap()) draw();
      else msg(`${esc(e.message)}<br><br><button class="go" ${S.scopeErr ? 'data-sync-consent' : 'data-sync'}>${S.scopeErr ? 'אשר הרשאות Drive מחדש' : 'נסה שוב'}</button>`, true);
    } finally {
      forceReload = false;
      loadPromise = null;
    }
  })();
  return loadPromise;
}

function parseIns(wb) {
  const sm = wb.Sheets['סיכום']; if (!sm || !sm.C6 || !sm.C7) throw new Error('מבנה גיליון ביטוח חיים לא תקין');
  const rawSt = toExcelDate(sm.C6.v);
  if (!rawSt) throw new Error('מבנה גיליון ביטוח חיים לא תקין');
  const pr = XLSX.utils.sheet_to_json(wb.Sheets['פרמיות שנתיות'] || wb.Sheets[wb.SheetNames[1]], { header: 1, raw: true }).slice(4, 36), st = fix(rawSt), yrs = +sm.C7.v || 0, pay = [];
  for (let n = 0; n < yrs * 12; n++) { const y = Math.floor(n / 12), r = pr[y] || [], t = (+r[6] || 0) + (+r[7] || 0); pay.push({ d: new Date(st.getFullYear(), st.getMonth() + n, st.getDate()), a: t ? Math.floor(t / 12 * 100) / 100 : null }) }
  return { yrs, pay, pr, end: new Date(st.getFullYear(), st.getMonth() + yrs * 12, st.getDate()) };
}

function areaChart(pts, opts = {}) {
  const n = pts.length; if (!n) return '';
  const W = 340, H = 144, pX = 14, pT = 20, pB = 12, pW = W - pX * 2, pH = H - pT - pB;
  const maxV = Math.max(...pts.map(p => p.v), opts.avg || 0, 1);
  const coords = pts.map((p, k) => ({
    ...p, k,
    x: +(pX + (n === 1 ? pW / 2 : (1 - k / (n - 1)) * pW)).toFixed(1),
    y: +(pT + pH - (p.v / maxV) * pH).toFixed(1)
  }));
  let line = 'M ' + coords[0].x + ' ' + coords[0].y;
  for (let k = 1; k < coords.length; k++) {
    const a = coords[k - 1], b = coords[k], cx = +((a.x + b.x) / 2).toFixed(1);
    line += ` C ${cx} ${a.y}, ${cx} ${b.y}, ${b.x} ${b.y}`;
  }
  const area = n > 1 ? `${line} L ${coords[n - 1].x} ${pT + pH} L ${coords[0].x} ${pT + pH} Z` : '';
  const avgY = opts.avg ? +(pT + pH - (opts.avg / maxV) * pH).toFixed(1) : null;
  const midY = +(pT + pH * 0.5).toFixed(1);
  const gid = 'ag' + Math.random().toString(36).slice(2, 7);
  const payload = encodeURIComponent(JSON.stringify(coords.map(c => ({ x: c.x, y: c.y, lb: c.lb, flb: c.flb || c.lb, v: c.v, ym: c.ym || 0 }))));
  return `<div class="svgc" data-scrb="${payload}">
    <div class="scrub-tip"></div>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--g)" stop-opacity=".36"/><stop offset="100%" stop-color="var(--g)" stop-opacity="0"/></linearGradient></defs>
      <line x1="${pX}" y1="${midY}" x2="${W - pX}" y2="${midY}" stroke="var(--line)" stroke-width="1" stroke-dasharray="2 4" opacity=".8" vector-effect="non-scaling-stroke"/>
      ${avgY !== null ? `<line x1="${pX}" y1="${avgY}" x2="${W - pX}" y2="${avgY}" stroke="var(--b)" stroke-width="1.5" stroke-dasharray="4 4" opacity=".7" vector-effect="non-scaling-stroke"/>` : ''}
      ${area ? `<path d="${area}" fill="url(#${gid})"/>` : ''}
      ${n > 1 ? `<path d="${line}" fill="none" stroke="var(--g)" stroke-width="2.8" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` : ''}
      <line class="scrub-ln" x1="0" y1="${pT}" x2="0" y2="${pT + pH}" stroke="var(--ink)" stroke-width="1.2" stroke-dasharray="3 3" opacity="0" vector-effect="non-scaling-stroke"/>
      <line class="scrub-dot-ring" x1="0" y1="0" x2="0.001" y2="0" stroke="var(--card)" stroke-width="15" stroke-linecap="round" opacity="0" vector-effect="non-scaling-stroke"/>
      <line class="scrub-dot" x1="0" y1="0" x2="0.001" y2="0" stroke="var(--g)" stroke-width="10" stroke-linecap="round" opacity="0" vector-effect="non-scaling-stroke"/>
      ${coords.map(c => { const x2 = +(c.x + 0.001).toFixed(3); return `${c.on ? `<line x1="${c.x}" y1="${c.y}" x2="${x2}" y2="${c.y}" stroke="var(--g)" stroke-width="20" stroke-linecap="round" opacity=".18" vector-effect="non-scaling-stroke"/>` : ''}<line x1="${c.x}" y1="${c.y}" x2="${x2}" y2="${c.y}" stroke="var(--g)" stroke-width="${c.on ? 12 : 9.5}" stroke-linecap="round" vector-effect="non-scaling-stroke" ${c.ym ? `data-y="${c.ym}"` : ''} style="cursor:pointer"/><line x1="${c.x}" y1="${c.y}" x2="${x2}" y2="${c.y}" stroke="${c.on ? 'var(--g)' : 'var(--card)'}" stroke-width="${c.on ? 6.5 : 5.2}" stroke-linecap="round" vector-effect="non-scaling-stroke" ${c.ym ? `data-y="${c.ym}"` : ''} style="cursor:pointer"/>` }).join('')}
    </svg>
    ${opts.showLabels !== false ? `<div class="xlabs">${[...coords].reverse().map(c => `<span class="${c.on ? 'on' : ''}" ${c.ym ? `data-y="${c.ym}"` : ''} style="cursor:pointer">${esc(c.lb)}</span>`).join('')}</div>` : ''}
  </div>`;
}

const isRent = e => /שכר דירה|שכ["״]?ד|משכנתא/.test(String(e.t || '') + ' ' + String(e.c || ''));
function sparkSvg(vals, col) {
  if (!vals || vals.length < 2) return '';
  const W = 74, H = 28, p = 3.5, mx = Math.max(...vals, 1), mn = Math.min(...vals, 0), sp = Math.max(mx - mn, 1);
  const pts = vals.map((v, i) => {
    const x = p + (i / (vals.length - 1)) * (W - p * 2);
    const y = H - p - ((v - mn) / sp) * (H - p * 2);
    return [x.toFixed(1), y.toFixed(1)];
  });
  const d = 'M ' + pts.map(a => a.join(' ')).join(' L ');
  const last = pts[pts.length - 1];
  return `<svg class="tr-spk" viewBox="0 0 ${W} ${H}"><path d="${d}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="3.2" fill="${col}"/></svg>`;
}
function trendsCard(ys, i) {
  const win = ys.slice(Math.max(0, i - 5), i + 1);
  if (win.length < 4) return `<div class="card sl"><h2>מגמות שקטות</h2><p class="mut">נדרשים לפחות 4 חודשי נתונים לזיהוי מגמות.</p></div>`;
  const mid = Math.floor(win.length / 2), prevYms = win.slice(0, mid), recYms = win.slice(mid);
  const cats = [...new Set(S.exp.filter(e => win.includes(e.ym) && !isRent(e) && !isExcl(e)).map(e => e.c))];
  const items = cats.map(c => {
    const ser = win.map(y => T(S.exp.filter(e => e.ym == y && e.c == c && !isRent(e) && !isExcl(e)), 'a'));
    const activeMonths = ser.filter(v => v > 0).length;
    const a1 = ser.slice(0, mid).reduce((s, x) => s + x, 0) / prevYms.length;
    const a2 = ser.slice(mid).reduce((s, x) => s + x, 0) / recYms.length;
    const diff = a2 - a1, rawPct = a1 >= 150 ? (diff / a1) * 100 : 0;
    const pctCh = Math.abs(rawPct) <= 250 ? rawPct : 0;
    return { c, ser, activeMonths, a1, a2, diff, pctCh, abs: Math.abs(diff) };
  }).filter(x => x.activeMonths >= 2 && x.a1 + x.a2 > 90 && x.abs > 30).sort((a, b) => b.abs - a.abs).slice(0, 4);
  if (!items.length) return `<div class="card sl"><h2>מגמות שקטות</h2><p class="mut">ההוצאות השוטפות יציבות מאוד ביחס לרבעון הקודם.</p></div>`;
  return `<div class="card sl"><div><div class="row"><h2>מגמות שקטות</h2><small class="mut">${recYms.length} חוד׳ מול ${prevYms.length} קודמים</small></div><span class="lb">שינויים בקצב השוטף (ללא שכ״ד וחריגים)</span></div><div>${items.map(it => {
    const up = it.diff > 0, col = up ? (it.pctCh > 18 || it.diff > 250 ? '#ef4444' : '#f59e0b') : '#10b981';
    const desc = up ? `עלייה של ${fmt(it.diff)}/חודש${it.pctCh ? ` (${Math.round(it.pctCh)}%)` : ''}` : `ירידה של ${fmt(-it.diff)}/חודש${it.pctCh ? ` (${Math.abs(Math.round(it.pctCh))}%)` : ''}`;
    return `<div class="tr-row"><span class="ci" style="width:36px;height:36px;font-size:17px;border-radius:12px;background:${col}1c">${ico(it.c)}</span><div class="tr-info"><b>${esc(it.c)}</b><small>${desc}</small></div>${sparkSvg(it.ser, col)}</div>`;
  }).join('')}</div></div>`;
}
const monInc = y => T(S.mon.filter(x => x.ym == y), 'inc');
function cashflowCard(ys, i) {
  const sy = y => T(S.exp.filter(e => e.ym == y), 'a'),
    l6 = ys.slice(Math.max(0, i - 5), i + 1), wi = l6.filter(y => monInc(y) > 0), avgInc = wi.length ? T(wi.map(y => ({ a: monInc(y) })), 'a') / wi.length : 0,
    mx = Math.max(...l6.map(y => Math.max(sy(y), monInc(y), avgInc)), 1), mn = y => new Date(Math.floor(y / 100), y % 100 - 1, 1).toLocaleDateString('he-IL', { month: 'short' });
  const selInc = monInc(S.ym), selExp = sy(S.ym), selNet = selInc - selExp;
  return `<div class="card sl">
    <div class="row" style="padding:0"><h2>הכנסות מול הוצאות</h2><div class="lg2"><span><i class="dot" style="background:var(--g)"></i>הכנסה</span><span><i class="dot" style="background:var(--r)"></i>הוצאה</span></div></div>
    <div class="cf-grid">${l6.map((y, k) => {
    const iv = monInc(y), ev = sy(y), net = iv - ev, on = y == S.ym;
    const ih = iv > 0 ? Math.max(iv / mx * 100, 7) : (avgInc > 0 ? Math.max(avgInc / mx * 100, 7) : 0);
    const eh = ev > 0 ? Math.max(ev / mx * 100, 7) : 0;
    const tip = `${mn(y)}: הכנסה ${iv > 0 ? fmt(iv) : 'אין נתון'} · הוצאה ${fmt(ev)}${iv > 0 ? ` · יתרה ${(net >= 0 ? '+' : '') + fmt(net)}` : ''}`;
    return `<div class="cf-col ${on ? 'on' : ''}" data-y="${y}" title="${esc(tip)}">
        <span class="cf-net ${iv > 0 ? (net >= 0 ? 'pos' : 'neg') : 'mut'}">${iv > 0 ? (net >= 0 ? '+' : '-') + shortK(net) : '—'}</span>
        <div class="cf-bars">
          <div class="cf-bar ${iv > 0 ? 'inc' : (ih > 0 ? 'ghost' : 'ghost empty')}" style="height:${ih.toFixed(1)}%;animation-delay:${k * 35}ms"></div>
          <div class="cf-bar exp${eh > 0 ? '' : ' empty'}" style="height:${eh.toFixed(1)}%;animation-delay:${k * 35 + 20}ms"></div>
        </div>
        <small>${mn(y)}</small>
        <div class="cf-vals">
          <span class="cf-v ${iv > 0 ? 'inc' : 'mut'}">${iv > 0 ? shortK(iv) : '—'}</span>
          <span class="cf-v exp">${shortK(ev)}</span>
        </div>
      </div>`;
  }).join('')}</div>
    <div class="cf-sum">
      <div><span class="lb">הכנסה (${mn(S.ym)})</span><b class="${selInc > 0 ? 'pos' : 'mut'}">${selInc > 0 ? fmt(selInc) : 'אין נתון'}</b></div>
      <div><span class="lb">הוצאה</span><b class="neg">${fmt(selExp)}</b></div>
      <div><span class="lb">יתרה</span><b class="${selInc > 0 ? (selNet >= 0 ? 'pos' : 'neg') : 'mut'}">${selInc > 0 ? (selNet >= 0 ? '+' : '') + fmt(selNet) : '—'}</b></div>
    </div>
  </div>`;
}
function monthSheet(ys, sy) {
  if (!S.mPick || !ys.length) return '';
  const latestYm = ys[ys.length - 1];
  const byYr = {};
  ys.forEach(y => { const yr = Math.floor(y / 100); (byYr[yr] = byYr[yr] || []).push(y) });
  const years = Object.keys(byYr).sort((a, b) => +b - +a);
  const mName = y => new Date(Math.floor(y / 100), y % 100 - 1, 1).toLocaleDateString('he-IL', { month: 'long' });
  return `<div class="ms-back" data-mp-close>
    <div class="ms-sheet">
      <div class="ms-grab"></div>
      <div class="row" style="padding:0 0 8px"><h2 style="margin:0">בחירת חודש</h2>${S.ym !== latestYm ? `<button class="chip2 on" data-y="${latestYm}" style="padding:5px 12px;font-size:12px">חזור לחודש הנוכחי ↩</button>` : `<button class="chip2" data-mp-close style="padding:4px 10px;font-size:12px">✕</button>`}</div>
      ${years.map(yr => `<div><b class="mut" style="font-size:12.5px">${yr}</b><div class="ms-grid">${byYr[yr].slice().reverse().map(y => `<button class="ms-cell ${y == S.ym ? 'on' : ''}" data-y="${y}"><b>${mName(y)}</b><small>${fmt(sy(y))}</small></button>`).join('')}</div></div>`).join('')}
    </div>
  </div>`;
}
function home() {
  const ys = [...new Set(S.exp.map(e => e.ym).filter(y => Number.isFinite(y) && y > 190000))].sort((a, b) => a - b);
  if (!ys.length) return `<div class="card"><p class="mut" style="text-align:center;margin:8px 0">אין עדיין נתוני הוצאות להצגה. לחץ על כפתור הסנכרון למעלה.</p></div>`;
  if (!ys.includes(S.ym)) S.ym = ys[ys.length - 1];
  const i = Math.max(0, ys.indexOf(S.ym)), sy = y => T(S.exp.filter(e => e.ym == y), 'a'),
    m = S.exp.filter(e => e.ym == S.ym), tot = sy(S.ym),
    mExcl = m.filter(isExcl), exclSum = T(mExcl, 'a'),
    rent = T(m.filter(isRent), 'a'), varTot = T(m.filter(e => !isRent(e) && !isExcl(e)), 'a'),
    pm = ys.slice(Math.max(0, i - 6), i),
    avg = pm.length ? T(S.exp.filter(e => pm.includes(e.ym) && !isExcl(e)), 'a') / pm.length : 0,
    pmRentMonths = pm.filter(y => S.exp.some(e => e.ym == y && isRent(e))),
    avgRent = pmRentMonths.length ? T(S.exp.filter(e => pmRentMonths.includes(e.ym) && isRent(e)), 'a') / pmRentMonths.length : 0,
    avgVar = pm.length ? T(S.exp.filter(e => pm.includes(e.ym) && !isRent(e) && !isExcl(e)), 'a') / pm.length : 0,
    inc = monInc(S.ym),
    cat = {};
  m.forEach(e => (cat[e.c] = cat[e.c] || []).push(e));
  const cs = Object.entries(cat).map(([c, a]) => [c, T(a, 'a'), a]).sort((x, y) => y[1] - x[1]),
    cav = c => pm.length ? T(S.exp.filter(e => pm.includes(e.ym) && e.c == c && !isExcl(e)), 'a') / pm.length : 0,
    last = ys.slice(Math.max(0, i - 5), i + 1), sums = last.map(sy),
    now = new Date(), yr = Math.floor(S.ym / 100), mo = S.ym % 100,
    isCur = yr == now.getFullYear() && mo == now.getMonth() + 1,
    isEarly = isCur && now.getDate() <= 7,
    daysInMonth = new Date(yr, mo, 0).getDate(),
    days = isCur ? Math.max(1, now.getDate()) : daysInMonth,
    daysLeft = isCur ? Math.max(1, daysInMonth - now.getDate() + 1) : 0,
    monthPct = isCur ? Math.min(100, Math.max(4, (now.getDate() / daysInMonth) * 100)) : 100;

  const totBud = Object.values(S.bud).reduce((x, y) => x + y, 0);
  const budRentEntry = Object.entries(S.bud).find(([c]) => /דיור|שכר|משכנת/.test(c));
  const expectedRent = rent > 0 ? rent : avgRent;
  const varBudFromSheet = totBud > 0 ? (budRentEntry ? Math.max(0, totBud - budRentEntry[1]) : totBud) : 0;
  const varTarget = varBudFromSheet > 0 ? varBudFromSheet : (avgVar || 1);
  const varPct = varTarget > 0 ? (varTot / varTarget) * 100 : 0;
  const expectedByToday = isCur ? varTarget * (monthPct / 100) : varTarget;
  const paceDiffToday = varTot - expectedByToday;
  const paceRatio = expectedByToday > 0 ? varTot / expectedByToday : 0;

  const dailyVarPace = varTot / days;
  const histDailyVar = varTarget > 0 ? varTarget / daysInMonth : dailyVarPace;
  const projectedVar = isEarly ? (varTot + histDailyVar * Math.max(0, daysInMonth - days)) : (dailyVarPace * daysInMonth);
  const projectedTotal = projectedVar + expectedRent;
  const baselineTotal = varBudFromSheet > 0 ? (budRentEntry ? totBud : totBud + expectedRent) : (avgVar + expectedRent);
  const projDiff = baselineTotal > 0 ? projectedTotal - baselineTotal : 0;

  let st = 'ok';
  if (varTarget > 0) {
    if (varPct > 102 || (isCur && !isEarly && paceRatio > 1.18)) st = 'bad';
    else if (isCur && !isEarly && paceRatio > 1.03) st = 'warn';
  }
  const varLeft = Math.max(0, varTarget - varTot);
  const diffVarClosed = avgVar ? varTot - avgVar : 0;

  let pillMain = '', pillSub = '';
  if (isCur) {
    if (st == 'ok') {
      pillMain = varLeft > 0 ? `קצב מאוזן · נותרו ${fmt(varLeft)} לשוטף` : `הגעת ליעד השוטף החודשי`;
      pillSub = `יום ${now.getDate()}/${daysInMonth}`;
    } else if (st == 'warn') {
      pillMain = `קצב מעט מהיר · נותרו ${fmt(varLeft)} לשוטף`;
      pillSub = `יום ${now.getDate()}/${daysInMonth}`;
    } else {
      pillMain = varTot > varTarget ? `חריגה בשוטף של ${fmt(varTot - varTarget)}` : `קצב גבוה ביחס לזמן שעבר`;
      pillSub = `עוד ${daysLeft} ימים`;
    }
  } else {
    const net = inc ? inc - tot : 0;
    pillMain = inc ? (net >= 0 ? `חודש סגור · נשארו ${fmt(net)}` : `חודש סגור · חריגה של ${fmt(-net)}`) : `סיכום ${ymLb(S.ym)}`;
    pillSub = `${m.length} פעולות`;
  }

  let heroChip = '';
  if (isCur && varTarget > 0) {
    if (Math.abs(paceDiffToday) <= 25) heroChip = `<span class="chip">✓ בקצב מדויק להיום</span>`;
    else if (paceDiffToday < 0) heroChip = `<span class="chip">↓ ${fmt(-paceDiffToday)} מתחת לקצב להיום</span>`;
    else heroChip = `<span class="chip ${st == 'bad' ? 'bad' : 'warn'}">↑ ${fmt(paceDiffToday)} מעל הקצב להיום</span>`;
  } else if (!isCur && avgVar) {
    heroChip = `<span class="chip ${diffVarClosed > 0 ? 'bad' : ''}">${diffVarClosed > 0 ? '↑' : '↓'} ${fmt(Math.abs(diffVarClosed))} בשוטף ${diffVarClosed > 0 ? 'יותר' : 'פחות'} מהממוצע</span>`;
  }

  const pts = last.map((y, k) => ({
    ym: y, v: sums[k], on: y == S.ym,
    lb: new Date(Math.floor(y / 100), y % 100 - 1, 1).toLocaleDateString('he-IL', { month: 'short' }),
    flb: new Date(Math.floor(y / 100), y % 100 - 1, 1).toLocaleDateString('he-IL', { month: 'long', year: '2-digit' })
  }));
  const rentTag = rent > 0 ? `מתוכם ${fmt(rent)} שכ״ד` : '';

  return `<div class="mp-bar">
    <div class="mp-strip" id="mstrip">${ys.map(y => `<button class="mp-pill ${y == S.ym ? 'on' : ''}" ${y == S.ym ? 'data-mp-open' : `data-y="${y}"`}>${y == S.ym ? ymLb(y) : ymShort(y)}</button>`).join('')}</div>
    <button class="mp-cal" data-mp-open title="בחירת חודש ושנה" aria-label="בחירת חודש ושנה">${SVG.cal}</button>
  </div>
  <div class="dpill ${st == 'ok' ? '' : st}"><div class="dp-main"><span class="dp-dot"></span><span class="dp-txt">${pillMain}</span></div><span class="dp-sub">${pillSub}</span></div>
  <div class="card hg ${st == 'ok' ? '' : st}"><div class="row" style="padding:0"><span class="lb">סך הוצאות החודש</span>${rentTag ? `<small class="mut">${rentTag}</small>` : ''}</div><div class="big">${fmt(tot)}</div>
  <div class="chips-inline">${heroChip}${exclSum > 0 ? `<span class="chip mut">ללא חריגים: ${fmt(tot - exclSum)}</span>` : ''}${S.excl.size > 0 ? `<button class="ex-btn" data-ex-share title="העתק או שתף קישור לסנכרון סימוני החד-פעמי במכשיר נוסף">שתף סימונים ↗</button>` : ''}</div>
  ${isCur ? `<div class="rr-box">
    <div class="rr-l">
      <span class="rr-lbl">${isEarly ? 'צפי סוף חודש (הערכה)' : 'צפי סוף חודש'}</span>
      <span class="rr-val">${fmt(projectedTotal)}</span>
    </div>
    ${baselineTotal > 0 ? `<div class="rr-r"><span class="chip ${projDiff > 150 ? 'bad' : projDiff > 0 ? 'warn' : ''}">${projDiff > 0 ? '↑ +' : '↓ '}${fmt(Math.abs(projDiff))}</span><small class="mut" style="font-size:11px">${varBudFromSheet > 0 ? 'מהתקציב' : 'מהממוצע'}</small></div>` : ''}
  </div>`: ''}
  ${varTarget > 0 ? `<div class="pace-box">
    <div class="pace-hdr"><span><b>הוצאות שוטפות</b> <small class="mut">(ללא שכ״ד)</small></span><span><b>${fmt(varTot)}</b> <small class="mut">/ ${fmt(varTarget)}</small></span></div>
    <div class="pace-track">
      <div class="pace-fill ${st == 'ok' ? '' : st}" style="width:${Math.min(100, varPct).toFixed(1)}%"></div>
      ${isCur ? `<div class="pace-now" style="inset-inline-start:${monthPct.toFixed(1)}%"><span class="pace-now-lbl">היום</span></div>` : ''}
    </div>
    <div class="pace-ft"><span>${Math.round(varPct)}% נוצל</span><span>${varTot <= varTarget ? 'נותרו ' + fmt(varLeft) : 'חריגה ' + fmt(varTot - varTarget)}</span></div>
  </div>`: ''}
  ${inc ? (() => {
      const effTot = tot + (rent === 0 && isCur ? avgRent : 0);
      const netCash = inc - effTot;
      const savRate = (netCash / inc) * 100;
      const clampedBar = Math.max(0, Math.min(100, savRate));
      const pctTxt = S.hide ? '•••' : (savRate >= 0 ? `${Math.round(savRate)}%` : `${Math.round(savRate)}%`);
      return `<div class="row s" style="margin-top:12px"><span class="lb">הכנסה ${fmt(inc)}</span><b class="${netCash < 0 ? 'neg' : 'pos'}">יתרה ${fmt(netCash)}</b></div>
    <div class="sav-box"><div class="sav-top"><span>שיעור חיסכון חודשי</span><span class="sav-pct ${netCash < 0 ? 'neg' : ''}">${pctTxt}</span></div><div class="sav-bar"><i class="${netCash < 0 ? 'neg' : ''}" style="width:${clampedBar.toFixed(1)}%"></i></div></div>`;
    })() : ''}
  <div class="trio">
    ${isCur ? `<div><span class="lb">נותר לשוטף</span><b>${fmt(varLeft)}</b></div><div><span class="lb">ממוצע ליום</span><b>${fmt(dailyVarPace)}</b></div><div><span class="lb">פעולות</span><b>${m.length}</b></div>`
      : `<div><span class="lb">הוצאות שוטפות</span><b>${fmt(varTot)}</b></div><div><span class="lb">ממוצע ליום</span><b>${fmt(tot / daysInMonth)}</b></div><div><span class="lb">פעולות</span><b>${m.length}</b></div>`}
  </div></div>
  ${renderHomeModules(tot, inc, avg, cs, cav, ys, i)}`;
}

function priceDotHtml(r) {
  if (!r || !r.live) return '';
  let cls = 'q-dot-ok', title = 'מעודכן';
  if (S.qt) {
    const m = String(S.qt).match(/(\d{1,2})[:.](\d{2})/);
    if (m) {
      const now = new Date(), qd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +m[1], +m[2]);
      const diffHrs = (now - qd) / 36e5;
      if (diffHrs > 3 || diffHrs < -2) { cls = 'q-dot-warn'; title = 'עודכן לפני יותר משעתיים-שלוש'; }
    }
  } else if (S.qtErr) {
    cls = 'q-dot-stale'; title = 'לא מעודכן';
  }
  return `<span class="q-dot ${cls}" title="${title}" aria-label="${title}"></span>`;
}
function inv0() {
  if (!S.inv.length) return `<div class="empty-state"><div class="es-ico">📈</div><h3>אין נתוני השקעות</h3><p>${esc(S.invErr || 'הנתונים נטענים מגיליון ההשקעות ומעדכון המחירים התקופתי.')}</p><button type="button" class="pw-btn-secondary" data-sync>סנכרן נתונים</button></div>`;
  const val = T(S.inv, 'שווי ₪'), cost = T(S.inv, 'עלות ₪'), gain = val - cost, tax = Math.max(0, gain) * .25, acc = {}, top = [...S.inv].sort((a, b) => b['שווי ₪'] - a['שווי ₪']);
  S.inv.forEach(r => (acc[r['חשבון'] || 'כללי'] = acc[r['חשבון'] || 'כללי'] || []).push(r));
  const restVal = top.slice(6).reduce((s, r) => s + num(r['שווי ₪']), 0);
  const segs = [...top.slice(0, 6).map((r, k) => [String(r['שם'] || ''), num(r['שווי ₪']), COL[k]]), ...(restVal > 0 ? [['אחר', restVal, '#94a3b8']] : [])];
  return `<div class="card hg"><div class="lb">שווי תיק השקעות נוכחי</div><div class="big">${fmt(val)}</div>
  <div class="row s" style="margin-top:8px"><span class="lb">עלות רכישה: ${fmt(cost)}</span><span class="chip ${gain < 0 ? 'bad' : ''}">${cost > 0 ? pct(gain / cost * 100) + ' · ' : ''}${fmt(gain)} ${gain >= 0 ? 'רווח' : 'הפסד'}</span></div>
  <div class="stack">${segs.map(([, v, col]) => `<i style="width:${(v / (val || 1) * 100).toFixed(2)}%;background:${col}"></i>`).join('')}</div><div class="lg2">${segs.map(([name, v, col]) => `<span><i class="dot" style="background:${col}"></i>${esc(name)} ${Math.round(v / (val || 1) * 100)}%</span>`).join('')}</div>
  <div class="trio"><div><span class="lb">מס משוער (25%)</span><b>${fmt(-tax)}</b></div><div><span class="lb">שווי לאחר מס</span><b>${fmt(val - tax)}</b></div><div><span class="lb">רווח/הפסד</span><b class="${gain < 0 ? 'neg' : 'pos'}">${fmt(gain)}</b></div></div>
  <p class="mut" style="margin:10px 0 0">הערכה בלבד: מס 25% על הרווח הכולל, בלי הצמדה למדד ובלי עמלות.</p></div>`+
    Object.entries(acc).map(([n, a], k) => {
      const v = T(a, 'שווי ₪'), c = T(a, 'עלות ₪'), accGain = v - c;
      return `<div class="card"><div class="row"><h2 class="pw-sec-title" style="margin:0">${esc(n)}</h2><b>${fmt(v)}</b></div><div class="row s"><span class="mut">תשואה ורווח</span><b class="${accGain < 0 ? 'neg' : 'pos'}">${c > 0 ? pct(accGain / c * 100) + ' · ' : ''}${fmt(accGain)}</b></div>
  ${a.sort((x, y) => y['שווי ₪'] - x['שווי ₪']).map(r => {
        const g = r['שווי ₪'] - (+r['עלות ₪'] || 0), sh = r['שווי ₪'] / (v || 1) * 100; return `<div style="padding-top:12px"><div class="row" style="padding:0"><span>${esc(r['שם'])}${priceDotHtml(r)}</span><b>${fmt(r['שווי ₪'])}</b></div>
  <div class="row s mut" style="padding:0"><span>${sh.toFixed(0)}% מהחשבון · עלות ${fmt(+r['עלות ₪'] || 0)}</span><span class="${g < 0 ? 'neg' : 'pos'}">${fmt(g)}</span></div><div class="bar" style="margin:4px 0 0"><i style="width:${sh}%;background:${COL[k * 3 % 8]}"></i></div></div>`
      }).join('')}</div>`
    }).join('');
}

const pk = e => S.pv.by == 'y' ? Math.floor(e.ym / 100) : e.ym, nf = n => S.hide ? '•••' : Math.round(n).toLocaleString('he-IL');
const plb = p => !p ? '' : S.pv.by == 'y' ? String(p) : new Date(Math.floor(p / 100), p % 100 - 1, 1).toLocaleDateString('he-IL', { month: 'short', year: '2-digit' });
function setPr(p) {
  const P = S.pv, ys = [...new Set(S.exp.map(e => e.ym))].sort((a, b) => a - b);
  if (!ys.length) { const cur = ymOf(new Date()); P.pr = p; P.from = cur; P.to = cur; P.dr = null; return }
  const mx = ys[ys.length - 1], yr = Math.floor(mx / 100), mo = mx % 100; P.pr = p; P.to = mx; P.dr = null;
  if (p == 'all') P.from = ys[0];
  else if (p == 'ty') {
    const inTy = ys.filter(y => y >= yr * 100 + 1);
    P.from = inTy.length ? inTy[0] : ys[0];
  }
  else if (p == 'ly') {
    const lyStart = (yr - 1) * 100 + 1, lyEnd = (yr - 1) * 100 + 12;
    const inLy = ys.filter(y => y >= lyStart && y <= lyEnd);
    P.from = inLy.length ? inLy[0] : ys[0];
    P.to = inLy.length ? inLy[inLy.length - 1] : mx;
  }
  else if (p == 'qtr') {
    const qStartMo = Math.floor((mo - 1) / 3) * 3 + 1;
    const qEndMo = qStartMo + 2;
    const qStart = yr * 100 + qStartMo;
    const qEnd = yr * 100 + qEndMo;
    const inQ = ys.filter(y => y >= qStart && y <= qEnd);
    P.from = inQ.length ? inQ[0] : ys[Math.max(0, ys.length - 3)];
    P.to = inQ.length ? inQ[inQ.length - 1] : mx;
  }
  else P.from = ys[Math.max(0, ys.length - +p)];
}

function pvSlidesExtra(ys) {
  const i = ys.indexOf(S.ym), sy = y => T(S.exp.filter(e => e.ym == y), 'a'), inc = monInc,
    l6 = ys.slice(Math.max(0, i - 5), i + 1), wi = l6.filter(y => inc(y) > 0),
    si = T(wi.map(y => ({ a: inc(y) })), 'a'), se = T(wi.map(y => ({ a: sy(y) })), 'a'),
    w = ys.slice(Math.max(0, i - 11), i + 1), cnt = {};
  S.exp.filter(e => w.includes(e.ym)).forEach(e => { (cnt[e.t] = cnt[e.t] || new Set()).add(e.ym) });
  const fx = new Set(Object.keys(cnt).filter(t => w.length >= 4 && cnt[t].size >= w.length * .75)), cur = S.exp.filter(e => e.ym == S.ym), fs = T(cur.filter(e => fx.has(e.t)), 'a'), tot = sy(S.ym),
    topf = Object.entries(cur.filter(e => fx.has(e.t)).reduce((o, e) => (o[e.t] = (o[e.t] || 0) + e.a, o), {})).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const out = [];
  if (si) {
    out.push(`<div class="card sl"><div><div class="row" style="padding:0"><h2>שיעור חיסכון (חצי שנה אחרונה)</h2><b class="pos" style="font-size:20px">${Math.round((si - se) / si * 100)}%</b></div><span class="lb">מתוך ${wi.length} חודשים עם משכורת</span></div><div class="trio"><div><span class="lb">משכורת ממוצעת</span><b>${fmt(si / wi.length)}</b></div><div><span class="lb">הוצאות ממוצעות</span><b>${fmt(se / wi.length)}</b></div><div><span class="lb">נחסך בממוצע</span><b class="${si > se ? 'pos' : 'neg'}">${fmt((si - se) / wi.length)}</b></div></div></div>`);
  }
  if (fx.size) {
    out.push(`<div class="card sl"><div><h2>קבועות מול משתנות (${ymLb(S.ym)})</h2><span class="lb">הוצאות שחוזרות כמעט כל חודש נחשבות קבועות</span><div class="stack" style="height:12px"><i style="width:${fs / (tot || 1) * 100}%;background:var(--b)"></i><i style="width:${(1 - fs / (tot || 1)) * 100}%;background:var(--line)"></i></div></div><div><div class="trio" style="margin-top:4px"><div><span class="lb">קבועות (${Math.round(fs / (tot || 1) * 100)}%)</span><b>${fmt(fs)}</b></div><div><span class="lb">משתנות (${Math.round((1 - fs / (tot || 1)) * 100)}%)</span><b>${fmt(tot - fs)}</b></div></div>${topf.map(([t, v]) => `<div class="row s"><span class="mut">${esc(t)}</span><b>${fmt(v)}</b></div>`).join('')}</div></div>`);
  }
  return out;
}

function pv() {
  const P = S.pv, R = P.rows, all = [...new Set(S.exp.map(e => e.ym))].sort((a, b) => a - b);
  if (!all.length) return `<div class="card"><p class="mut" style="text-align:center">אין נתוני הוצאות לניתוח.</p></div>`;
  const inr = S.exp.filter(e => e.ym >= P.from && e.ym <= P.to),
    cats = [...new Set(inr.map(e => e.c))].sort((a, b) => T(inr.filter(e => e.c == b), 'a') - T(inr.filter(e => e.c == a), 'a')),
    qNorm = String(P.q || '').toLowerCase(),
    d = inr.filter(e => (!P.sel.length || P.sel.includes(e.c)) && (!qNorm || (e.t + ' ' + e.c).toLowerCase().includes(qNorm))), per = [];
  if (P.by == 'y') { for (let y = Math.floor(P.from / 100); y <= Math.floor(P.to / 100); y++)per.push(y) } else { for (let y = Math.floor(P.from / 100), m = P.from % 100; y * 100 + m <= P.to; m == 12 ? (y++, m = 1) : m++)per.push(y * 100 + m) }
  const M = {}; d.forEach(e => { const r = e[R], p = pk(e); M[r] = M[r] || { t: 0, p: {} }; M[r].t += e.a; M[r].p[p] = (M[r].p[p] || 0) + e.a });
  const rs = Object.entries(M).sort((a, b) => b[1].t - a[1].t), pt = per.map(p => T(d.filter(e => pk(e) == p), 'a')), tot = T(d, 'a'), nmo = all.filter(y => y >= P.from && y <= P.to).length || 1,
    mxc = Math.max(...rs.flatMap(([, v]) => Object.values(v.p)), 1),
    rawMaxP = pt.length ? Math.max(...pt) : 0,
    pi = rawMaxP > 0 ? pt.indexOf(rawMaxP) : -1,
    hasLy = all.some(y => Math.floor(y / 100) === Math.floor(all[all.length - 1] / 100) - 1),
    pr = [['qtr', 'רבעון'], ['3', '3 חודשים'], ['6', 'חצי שנה'], ['12', 'שנה'], ['ty', 'השנה'], ...(hasLy ? [['ly', 'שנה שעברה']] : []), ['all', 'הכל']],
    opt = v => all.map(y => `<option value="${y}" ${y == v ? 'selected' : ''}>${ymLb(y)}</option>`).join('');
  const row = (r, v, sb) => `<tr><td ${R == 'c' && !sb ? `data-x="${encodeURIComponent(r)}" style="cursor:pointer"` : `data-n="${encodeURIComponent(r)}" data-k="${sb ? 't' : R}" style="cursor:pointer"`}>${sb ? '<span class="mut">↳ </span>' : R == 'c' ? (P.open.includes(r) ? '▾ ' : '▸ ') : ''}${esc(r)}</td>${per.map(p => { const x = v.p[p] || 0; return `<td data-r="${encodeURIComponent(r)}" data-k="${sb ? 't' : R}" data-p="${p}" style="background:rgba(16,185,129,${(x / mxc * .42).toFixed(3)})">${x ? nf(x) : ''}</td>` }).join('')}<td data-r="${encodeURIComponent(r)}" data-k="${sb ? 't' : R}" data-p=""><b>${nf(v.t)}</b></td></tr>`,
    sub = c => { const m = {}; d.filter(e => e.c == c).forEach(e => { m[e.t] = m[e.t] || { t: 0, p: {} }; m[e.t].t += e.a; m[e.t].p[pk(e)] = (m[e.t].p[pk(e)] || 0) + e.a }); return Object.entries(m).sort((a, b) => b[1].t - a[1].t) };
  const pvPts = per.map((p, k) => ({ v: pt[k], lb: plb(p), flb: plb(p), on: k === pi }));
  const extraSlides = pvSlidesExtra(all);
  const dotCount = 4 + extraSlides.length;
  return `<div class="card pv-head-card"><div class="pv-head-top"><div><h2 class="pv-head-title">ניתוח הוצאות</h2><span class="pv-head-sub">פילוח לפי תקופה, קטגוריה ומגמת שינוי</span></div></div><div class="chips">${pr.map(([k, t]) => `<button class="chip2 ${P.pr == k ? 'on' : ''}" data-pr="${k}">${t}</button>`).join('')}</div>
  <div class="chips"><select data-sel="from">${opt(P.from)}</select><span class="mut">עד</span><select data-sel="to">${opt(P.to)}</select></div>
  <div class="chips"><div class="qwrap"><input data-q placeholder="חיפוש הוצאה ספציפית (למשל: חשמל)" value="${esc(P.q)}">${P.q ? '<button class="qclr" data-qclr aria-label="נקה חיפוש">✕</button>' : ''}</div></div>
  <div class="chips"><button class="chip2 ${P.by == 'm' ? 'on' : ''}" data-by="m">לפי חודש</button><button class="chip2 ${P.by == 'y' ? 'on' : ''}" data-by="y">לפי שנה</button><button class="chip2 ${R == 'c' ? 'on' : ''}" data-rows="c">קטגוריות</button><button class="chip2 ${R == 't' ? 'on' : ''}" data-rows="t">סוגי הוצאה</button></div></div>
  <div class="car"><div class="card sl"><div><div class="lb">סך הכל בטווח${P.sel.length ? ' (' + P.sel.length + ' קטגוריות נבחרו)' : ''}</div><div class="big">${fmt(tot)}</div>
  <div class="trio"><div><span class="lb">ממוצע לחודש</span><b>${fmt(tot / nmo)}</b></div><div><span class="lb">חודשים</span><b>${nmo}</b></div><div><span class="lb">שיא${pi >= 0 && per[pi] ? ' · ' + plb(per[pi]) : ''}</span><b>${fmt(rawMaxP)}</b></div></div></div>
  ${areaChart(pvPts, { avg: tot / nmo, showLabels: per.length <= 12 })}</div>
  ${pxs(rs, tot, nmo, d, P, all)}${extraSlides.join('')}</div><div class="dots">${Array.from({ length: dotCount }, (_, k) => `<i data-dot="${k}" class="${k ? '' : 'on'}"></i>`).join('')}</div><div class="card"><h2>סינון קטגוריות</h2><div class="chips">${cats.map(c => `<button class="chip2 ${P.sel.includes(c) ? 'on' : ''}" data-cat="${encodeURIComponent(c)}">${ico(c)} ${esc(c)}</button>`).join('')}</div><span class="mut">בחירה מרובה. בלי בחירה מוצגות כולן.</span></div>
  <div class="card" id="tb"><h2>טבלה</h2><div class="tw"><table><tr><th></th>${per.map(p => `<th>${esc(plb(p))}</th>`).join('')}<th>סה״כ</th></tr>
  ${rs.map(([r, v]) => row(r, v, 0) + (R == 'c' && P.open.includes(r) ? sub(r).map(([t, u]) => row(t, u, 1)).join('') : '')).join('')}
  <tr><td><b>סה״כ</b></td>${pt.map(x => `<td><b>${nf(x)}</b></td>`).join('')}<td><b>${nf(tot)}</b></td></tr></table></div><span class="mut">לחץ על תא להצגת ההוצאות שבו.</span></div>
  ${P.dr ? (() => { const it = d.filter(e => e[P.dr.k || R] == P.dr.r && (P.dr.p == null || pk(e) == P.dr.p)).sort((a, b) => P.dr.p == null ? b.ym - a.ym || b.a - a.a : b.a - a.a); return `<div class="card" id="dr"><div class="row"><h2>${esc(P.dr.r)} · ${P.dr.p == null ? 'כל התקופה' : esc(plb(P.dr.p))}</h2><button class="chip2" data-up>↑ לטבלה</button></div><div class="row s"><span class="mut">${it.length} פעולות · ממוצע ${fmt(it.length ? T(it, 'a') / it.length : 0)}</span><b>${fmt(T(it, 'a'))}</b></div>${(P.dr.p == null && P.dr.k == 'c') ? brk(it) : it.map(e => `<div class="row s"><span>${esc(e.t)} <span class="mut">${ymLb(e.ym)}</span></span><b>${fmt(e.a)}</b></div>`).join('')}</div>` })() : ''}`;
}

function nw() {
  const v = T(S.inv, 'שווי ₪'), p = T(S.pen, 'שווי ₪'); if (!v && !p) return '';
  const tot = v + p || 1;
  const hisht = T(S.pen.filter(r => /השתלמות/i.test(String(r['סוג'] || '') + ' ' + String(r['שם'] || ''))), 'שווי ₪');
  const gemel = T(S.pen.filter(r => /גמל/i.test(String(r['סוג'] || '') + ' ' + String(r['שם'] || ''))), 'שווי ₪');
  const penOnly = Math.max(0, p - hisht - gemel);
  const subBoxes = [];
  if (penOnly > 0) subBoxes.push(['פנסיה', penOnly]);
  if (hisht > 0) subBoxes.push(['השתלמות', hisht]);
  if (gemel > 0) subBoxes.push(['קופת גמל', gemel]);
  if (!subBoxes.length) subBoxes.push(['פנסיה והשתלמות', p]);
  const gridCols = subBoxes.length === 1 ? 'repeat(2,minmax(0,1fr))' : 'repeat(' + (1 + subBoxes.length) + ',minmax(0,1fr))';
  return `<div class="card hg nw-hero"><div class="lb">נכסים פיננסיים מתועדים (השקעות ופנסיה)</div><div class="big">${fmt(v + p)}</div><span class="chip">השקעות ופנסיה בלבד · ללא נדל״ן והתחייבויות</span><div class="stack"><i style="width:${(v / tot * 100).toFixed(1)}%;background:var(--pw-emerald)"></i><i style="width:${(p / tot * 100).toFixed(1)}%;background:var(--pw-gold)"></i></div>
  <div class="nw-split-grid" style="grid-template-columns:${gridCols}"><div><span class="lb">השקעות (${Math.round(v / tot * 100)}%)</span><b>${fmt(v)}</b></div>${subBoxes.map(([lbl, val]) => `<div><span class="lb">${esc(lbl)}</span><b>${fmt(val)}</b></div>`).join('')}</div></div>`
}
function penCard() {
  if (!S.pen.length) return '';
  const byType = {};
  S.pen.forEach(r => {
    const tp = String(r['סוג'] || 'חיסכון פנסיוני').trim() || 'חיסכון פנסיוני';
    (byType[tp] = byType[tp] || []).push(r);
  });
  return `<div class="card"><div class="row" style="padding:0 0 6px"><h2 class="pw-sec-title">פנסיה והשתלמות</h2><span class="chip">${S.pen.length} קרנות</span></div>
  ${Object.entries(byType).map(([tp, rows]) => `<div style="margin-top:10px"><div class="pw-ins-kicker" style="margin-bottom:4px">${esc(tp)} · ${fmt(T(rows, 'שווי ₪'))}</div>${rows.map(r => `<div class="row s"><div><b>${esc(r['שם'])}</b><div class="mut" style="font-size:11px">${esc(r['סוג'] || '')}${r['תאריך דוח'] ? ' · דוח ' + esc(r['תאריך דוח']) : r['תאריך'] ? ' · דוח ' + esc(r['תאריך']) : ''}</div></div><b>${fmt(r['שווי ₪'])}</b></div>`).join('')}</div>`).join('')}
  <p class="mut" style="margin-top:10px">לפי הדוח האחרון בקובץ. לעדכון ערוך את הגיליון פנסיה.</p></div>`;
}

function inv() {
  const qBanner = S.qt
    ? `<div class="pw-sync-pill" style="margin:4px 6px 10px"><span class="pw-sync-dot"></span><span>עדכון מחירים אחרון: ${esc(S.qt)} · עדכון תקופתי</span></div>`
    : (S.qtErr ? `<div class="bn" style="margin:4px 0 10px"><span>${esc(S.qtErr)}</span><button type="button" data-sync>רענן</button></div>` : '');
  return qBanner + nw() + nwHistoryCard() + inv0() + penCard();
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function addMonthsISO(isoDate, months) {
  const mNum = Number(months) || 0;
  if (!isoDate || mNum <= 0) return '';
  const [y, m, d] = String(isoDate).split('-').map(Number);
  if (!y || !m || !d) return '';
  const tot = y * 12 + (m - 1) + mNum;
  const ny = Math.floor(tot / 12), nm = tot % 12;
  const maxD = new Date(ny, nm + 1, 0).getDate();
  return `${ny}-${String(nm + 1).padStart(2, '0')}-${String(Math.min(d, maxD)).padStart(2, '0')}`;
}
function parseLocalDate(val) {
  if (!val) return null;
  if (val instanceof Date) return isNaN(+val) ? null : val;
  if (typeof val === 'number' && val > 20000 && val < 100000) {
    const d = new Date(Math.round((val - 25569) * 864e5) + 432e5);
    return isNaN(+d) ? null : d;
  }
  const s = String(val).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3], 12, 0, 0);
  const dmy = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (dmy) return new Date(+dmy[3], +dmy[2] - 1, +dmy[1], 12, 0, 0);
  const d = new Date(s);
  return isNaN(+d) ? null : d;
}
function normDocKey(s) {
  return String(s || '').replace(/\(.*?\)/g, '').replace(/\s*-\s*\d{4}-\d{2}-\d{2}$/, '').replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}
function extractDriveId(url) {
  const m = String(url || '').match(/\/d\/([a-zA-Z0-9_-]{10,})|[?&]id=([a-zA-Z0-9_-]{10,})/);
  return m ? (m[1] || m[2]) : '';
}
function dc0() {
  const now = new Date(), F = S.files, files = F && typeof F === 'object' && Array.isArray(F.out) ? F.out : null,
    wList = window._getWarranties ? window._getWarranties() : [],
    docs = S.docs.map(d => {
      const rawName = String(d['שם'] || '').trim();
      const k = normDocKey(rawName);
      const linkId = extractDriveId(d['קישור']);
      return { ...d, rawName, k, linkId };
    }).filter(d => d.k),
    usedDocs = new Set(),
    linkedFileIds = new Set(),
    linkedFileLinks = new Set(),
    mk = d => ({ cat: String(d['קטגוריה'] || '').trim(), who: String(d['אדם'] || '').trim(), x: parseLocalDate(d['תוקף עד']), sens: String(d['רגיש'] || '').trim() == 'כן' });

  wList.forEach(w => {
    const addLink = lnk => {
      if (!lnk) return;
      linkedFileLinks.add(lnk);
      const eid = extractDriveId(lnk);
      if (eid) linkedFileIds.add(eid);
    };
    if (w.fileId) linkedFileIds.add(w.fileId);
    addLink(w.fileLink);
    if (w.coverId) linkedFileIds.add(w.coverId);
    addLink(w.coverLink);
    if (Array.isArray(w.attachments)) {
      w.attachments.forEach(a => {
        if (a && a.id) linkedFileIds.add(a.id);
        if (a && a.link) addLink(a.link);
      });
    }
  });
  docs.forEach(d => {
    if (d.linkId) linkedFileIds.add(d.linkId);
    if (d['קישור']) linkedFileLinks.add(String(d['קישור']).trim());
  });

  let L = [];
  if (files) {
    files.forEach(f => {
      if (f.name === APP_CONFIG.shoppingFileName || f.name === SAL_DRIVE_FILE || /^my_money_.*\.json$/i.test(f.name)) return;
      const gFolder = String(f.g || '').trim();
      if (gFolder === APP_CONFIG.receiptsSubFolder || gFolder.startsWith(APP_CONFIG.receiptsSubFolder + ' / ')) return;
      if ((f.id && linkedFileIds.has(f.id)) || (f.webViewLink && linkedFileLinks.has(f.webViewLink))) return;
      const baseTitle = f.name.replace(/\.[^.]+$/, '');
      const tNorm = normDocKey(baseTitle);
      let bestDoc = null, bestScore = 0;
      docs.forEach(d => {
        if (usedDocs.has(d)) return;
        if (d.linkId && f.id && d.linkId === f.id) { bestDoc = d; bestScore = 1e6; return }
        if (d.k.length < 2) return;
        if (tNorm === d.k) {
          const sc = 1000 + d.k.length;
          if (sc > bestScore) { bestScore = sc; bestDoc = d }
        } else if (d.k.length >= 3 && tNorm.includes(d.k)) {
          const whoFirst = String(d['אדם'] || '').trim().split(' ')[0].toLowerCase();
          const whoBonus = whoFirst && whoFirst.length >= 2 && tNorm.includes(whoFirst) ? 50 : 0;
          const sc = d.k.length + whoBonus;
          if (sc > bestScore) { bestScore = sc; bestDoc = d }
        }
      });
      if (bestDoc) usedDocs.add(bestDoc);
      const displayName = bestDoc ? bestDoc.rawName : baseTitle.replace(/\s*-\s*\d{4}-\d{2}-\d{2}$/, '').trim();
      L.push({ n: displayName, link: f.webViewLink, ...(bestDoc ? mk(bestDoc) : { cat: String(gFolder.split(' / ')[0] || '').trim() || 'כללי', who: '', x: null, sens: false }) });
    });
    docs.filter(d => !usedDocs.has(d)).forEach(d => L.push({ n: d.rawName, link: d['קישור'] || '', missing: !d['קישור'], ...mk(d) }));
  } else {
    docs.forEach(d => L.push({ n: d.rawName, link: d['קישור'] || '', od: !d['קישור'], ...mk(d) }));
  }

  const allCount = L.length;
  S.dcTotal = allCount; ls('dc_total', String(allCount));
  const dcWithDays = L.map(d => {
    const days = d.x ? Math.round((d.x - now) / 864e5) : null;
    const st = days === null ? 'none' : days < 0 ? 'expired' : days <= 90 ? 'soon' : 'valid';
    return { ...d, days, st };
  });
  const cntDcSoon = dcWithDays.filter(d => d.st === 'soon').length;
  const cntDcExp = dcWithDays.filter(d => d.st === 'expired').length;
  const cs = [...new Set(dcWithDays.map(d => d.cat).filter(Boolean))];
  if (S.dcf && !cs.includes(S.dcf)) S.dcf = '';
  const curDcSt = S.dcStatus || 'all';
  const viewMode = S.dcView || (window.innerWidth >= 900 ? 'grid' : 'list');
  L = dcWithDays.filter(d => {
    if (S.dcf && d.cat !== S.dcf) return false;
    if (curDcSt === 'soon' && d.st !== 'soon') return false;
    if (curDcSt === 'expired' && d.st !== 'expired') return false;
    if (curDcSt === 'valid' && !(d.st === 'valid' || d.st === 'none')) return false;
    return true;
  }).sort((a, b) => (a.x ? +a.x : 9e15) - (b.x ? +b.x : 9e15) || String(a.n).localeCompare(String(b.n), 'he'));

  const openBtn = d => d.link
    ? `<button type="button" class="pr" data-l="${encodeURIComponent(d.link)}" style="background:var(--g);color:#fff">פתח</button>`
    : (d.od ? `<button type="button" class="pr" data-od="${encodeURIComponent(d.n)}" data-op="${encodeURIComponent(d.who || '')}" style="background:var(--g);color:#fff">פתח</button>` : '');

  const cardActions = d => `<div class="pw-dc-actions">
    ${openBtn(d)}
    <button type="button" class="chip2" data-dc-edit="${encodeURIComponent(d.n)}">✎ ערוך</button>
    <button type="button" class="chip2" data-dc-del="${encodeURIComponent(d.n)}" style="color:var(--r);margin-inline-start:auto">מחק</button>
  </div>`;

  const dcModal = S.dcForm ? `<div class="ms-back" data-dc-close>
    <div class="ms-sheet" style="max-width:440px" onclick="event.stopPropagation()">
      <div class="ms-grab"></div>
      <div class="row" style="padding:0 0 8px">
        <h2 style="margin:0">עריכת פרטי מסמך</h2>
        <button type="button" class="chip2" data-dc-close style="padding:4px 10px;font-size:12px">✕</button>
      </div>
      <label class="wf-lbl">שם המסמך</label>
      <input id="dc-f-name" class="wf-inp" type="text" value="${esc(S.dcForm['שם'] || '')}">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
        <div><label class="wf-lbl">קטגוריה</label><input id="dc-f-cat" class="wf-inp" type="text" value="${esc(S.dcForm['קטגוריה'] || '')}"></div>
        <div><label class="wf-lbl">אדם / שיוך</label><input id="dc-f-who" class="wf-inp" type="text" value="${esc(S.dcForm['אדם'] || '')}"></div>
      </div>
      <label class="wf-lbl" style="margin-top:8px">תוקף עד</label>
      <input id="dc-f-exp" class="wf-inp" type="date" value="${esc(S.dcForm['תוקף עד'] || '')}">
      <label class="wf-lbl" style="margin-top:8px">קישור לדרייב</label>
      <input id="dc-f-link" class="wf-inp" type="url" value="${esc(S.dcForm['קישור'] || '')}">
      <div class="row" style="margin-top:14px;padding:0;gap:8px">
        <button type="button" class="pr" data-dc-save style="flex:1;background:var(--g);color:#fff;padding:11px">שמור שינויים ✓</button>
        <button type="button" class="chip2" data-dc-close style="padding:10px 14px">ביטול</button>
      </div>
    </div>
  </div>` : '';

  return `<div class="pw-dc-toolbar">
    <div><h2 class="pw-sec-title">Document Center · מסמכים ותוקפים</h2><span class="lb">${allCount} מסמכים מתועדים במרכז המסמכים</span></div>
    <div style="display:flex;gap:6px">
      <button type="button" class="chip2 ${viewMode === 'list' ? 'on' : ''}" data-dcv="list">רשימה</button>
      <button type="button" class="chip2 ${viewMode === 'grid' ? 'on' : ''}" data-dcv="grid">כרטיסים</button>
    </div>
  </div>
  <div class="chips" style="margin-bottom:4px">
    <button class="chip2 ${curDcSt === 'all' ? 'on' : ''}" data-dcs="all">הכל (${allCount})</button>
    <button class="chip2 ${curDcSt === 'soon' ? 'on' : ''}" data-dcs="soon">עומד לפוג (${cntDcSoon})</button>
    <button class="chip2 ${curDcSt === 'expired' ? 'on' : ''}" data-dcs="expired">פג תוקף (${cntDcExp})</button>
  </div>
  <div class="chips"><button class="chip2 ${S.dcf ? '' : 'on'}" data-dcf="">כל הקטגוריות</button>${cs.map(c => `<button class="chip2 ${S.dcf == c ? 'on' : ''}" data-dcf="${encodeURIComponent(c)}">${esc(c)}</button>`).join('')}</div>${F == 'loading' ? '<p class="mut">טוען קבצים מהדרייב...</p>' : (F == 'err' ? '<div class="bn"><span>לא ניתן לטעון קבצים מהדרייב</span><button type="button" data-fl>נסה שוב</button></div>' : '')}` +
    (L.length ? (viewMode === 'grid'
      ? `<div class="pw-dc-grid" data-tgrid="dc">${L.map(d => {
        const n = d.days, tx = n === null ? 'ללא תוקף' : n < 0 ? 'פג' : n < 60 ? n + ' ימים' : n < 730 ? Math.round(n / 30.4) + ' חודשים' : Math.round(n / 365) + ' שנים', cl = n === null ? 'mut' : n < 0 ? 'neg' : n < 90 ? 'amb' : 'pos';
        return `<div class="pw-dc-tile ${d.missing ? 'missing' : ''}" data-tid="${esc(d.n)}">
          <div class="row" style="padding:0;gap:6px"><span class="pl ${cl}" style="margin:0">${tx}</span>${d.sens ? '<span class="pw-sync-pill" title="מסמך רגיש">🔒 רגיש</span>' : ''}</div>
          <b style="font-size:14px">${esc(d.n)}</b>
          <div class="mut" style="font-size:12px">${[esc(d.who), esc(d.cat), d.x ? 'עד ' + dl(d.x) : ''].filter(Boolean).join(' · ') || 'ללא פרטים נוספים'}</div>
          ${d.missing ? '<div class="mut" style="font-size:11.5px;color:#B45309">חסר קובץ מקושר בדרייב</div>' : ''}
          ${cardActions(d)}
        </div>`;
      }).join('')}</div>`
      : L.map(d => {
        const n = d.days, tx = n === null ? 'ללא תוקף' : n < 0 ? 'פג' : n < 60 ? n + ' ימים' : n < 730 ? Math.round(n / 30.4) + ' חודשים' : Math.round(n / 365) + ' שנים', cl = n === null ? 'mut' : n < 0 ? 'neg' : n < 90 ? 'amb' : 'pos';
        return `<div class="cp" style="flex-wrap:wrap"><div class="pl ${cl}">${tx}</div><div style="min-width:0;flex:1"><b>${esc(d.n)}${d.sens ? ' 🔒' : ''}</b><div class="mut">${[esc(d.who), esc(d.cat), d.x ? 'עד ' + dl(d.x) : '', d.missing ? 'חסר קובץ בדרייב' : ''].filter(Boolean).join(' · ')}</div></div><div style="display:flex;gap:6px;align-items:center">${openBtn(d)}<button type="button" class="chip2" data-dc-edit="${encodeURIComponent(d.n)}" style="padding:5px 9px;font-size:12px">✎</button><button type="button" class="chip2" data-dc-del="${encodeURIComponent(d.n)}" style="color:var(--r);padding:5px 9px;font-size:12px">✕</button></div></div>`;
      }).join('')
    ) : `<div class="empty-state"><div class="es-ico">📁</div><h3>אין מסמכים להצגה</h3><p>לא נמצאו מסמכים התואמים לסינון הנוכחי במרכז המסמכים.</p><button type="button" class="pw-btn-secondary" data-dcs="all">הצג את כל המסמכים</button></div>`) + dcModal;
}

const W_CAT_ICO = { 'מוצרי חשמל': '🔌', 'רכב': '🚗', 'ריהוט': '🛋️', 'אלקטרוניקה ומחשבים': '💻', 'בית וגינה': '🏡', 'שונות': '📦' };
const NW_HIST_KEY = 'my_money_nw_history_v1';
const driveThumbUrl = id => id ? ((window.IMG && IMG.url(id)) || `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w400`) : '';
const driveBigThumbUrl = id => id ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1200` : '';
const normalizeWarranty = w => {
  if (!w || typeof w !== 'object') return null;
  const atts = Array.isArray(w.attachments) ? w.attachments.filter(a => a && (a.link || a.id)) : [];
  if (!atts.length && (w.fileLink || w.fileId)) {
    atts.push({ id: w.fileId || '', name: w.fileName || 'קבלה / תעודת אחריות', link: w.fileLink || '' });
  }
  const coverId = w.coverId || extractDriveId(w.coverLink || '');
  const coverLink = w.coverLink || (coverId ? `https://drive.google.com/file/d/${coverId}/view` : '');
  return { ...w, coverId, coverLink, attachments: atts };
};
const getAllWarranties = () => (window._getWarranties ? window._getWarranties() : []).map(normalizeWarranty).filter(Boolean);
const getCustomWCats = () => { try { const a = JSON.parse(ls('w_custom_cats') || '[]'); return Array.isArray(a) ? a : [] } catch (e) { return [] } };
const saveCustomWCat = c => {
  const clean = String(c || '').trim();
  if (!clean || W_CATS.includes(clean)) return;
  const cur = getCustomWCats();
  if (!cur.includes(clean)) { cur.push(clean); ls('w_custom_cats', JSON.stringify(cur)) }
};

function recordNetWorthSnap() {
  const invV = T(S.inv, 'שווי ₪'), penV = T(S.pen, 'שווי ₪');
  const tot = Math.round(invV + penV);
  if (tot <= 0) return;
  const curYm = ymOf(new Date());
  let hist = [];
  try { hist = JSON.parse(ls(NW_HIST_KEY) || '[]') } catch (e) { hist = [] }
  if (!Array.isArray(hist)) hist = [];
  const idx = hist.findIndex(x => x.ym === curYm);
  const entry = { ym: curYm, inv: Math.round(invV), pen: Math.round(penV), tot, ts: Date.now() };
  if (idx >= 0) hist[idx] = entry; else hist.push(entry);
  hist = hist.sort((a, b) => a.ym - b.ym).slice(-24);
  ls(NW_HIST_KEY, JSON.stringify(hist));
}
function nwHistoryCard() {
  let hist = [];
  try { hist = JSON.parse(ls(NW_HIST_KEY) || '[]') } catch (e) { hist = [] }
  if (!Array.isArray(hist) || hist.length < 2) return '';
  const pts = hist.slice(-8).map((h, k, arr) => ({
    v: h.tot,
    lb: ymShort(h.ym),
    flb: ymLb(h.ym),
    on: k === arr.length - 1
  }));
  const first = pts[0].v, last = pts[pts.length - 1].v, diff = last - first;
  const pctCh = first > 0 ? ((diff / first) * 100).toFixed(1) : '0.0';
  return `<div class="card">
    <div class="row" style="padding:0">
      <div><h2 class="pw-sec-title">התפתחות הון מתועד</h2><span class="lb">השקעות ופנסיה/השתלמות מתועדות בלבד (ללא נכסי נדל״ן או התחייבויות)</span></div>
      <div style="text-align:end"><b class="${diff >= 0 ? 'pos' : 'neg'}" style="font-size:16px">${diff >= 0 ? '+' : ''}${fmt(diff)}</b><div class="mut" style="font-size:11px"><bdi dir="ltr">${diff >= 0 ? '+' : ''}${pctCh}%</bdi></div></div>
    </div>
    <div class="row s" style="padding:4px 0 0"><span class="mut">שווי נוכחי מתועד</span><b>${fmt(last)}</b></div>
    ${areaChart(pts, { showLabels: true })}
  </div>`;
}

function forecastCard(ys, i) {
  const pm = ys.slice(Math.max(0, i - 5), i + 1);
  if (!pm.length) return '';
  const incYs = pm.filter(y => monInc(y) > 0);
  const avgInc = incYs.length ? incYs.reduce((s, y) => s + monInc(y), 0) / incYs.length : 0;
  const avgExp = T(S.exp.filter(e => pm.includes(e.ym) && !isExcl(e)), 'a') / pm.length;
  const now = new Date(), insFuture = S.ins && Array.isArray(S.ins.pay) ? S.ins.pay.filter(p => p.d > now) : [];
  const ins30 = T(insFuture.slice(0, 1), 'a'), ins60 = T(insFuture.slice(0, 2), 'a'), ins90 = T(insFuture.slice(0, 3), 'a');
  const net1 = avgInc - avgExp - ins30;
  const net2 = avgInc * 2 - avgExp * 2 - ins60;
  const net3 = avgInc * 3 - avgExp * 3 - ins90;
  return `<div class="card sl">
    <div><div class="row" style="padding:0"><h2>תזרים צפוי 30 / 60 / 90</h2><span class="chip mut">ללא משכנתא</span></div>
    <span class="lb">תחזית יתרה מצטברת לפי הכנסות ממוצעות, הוצאות שוטפות וביטוח חיים</span></div>
    <div class="fc-grid">
      <div class="fc-box"><small>30 יום</small><b class="${net1 >= 0 ? 'pos' : 'neg'}">${fmt(net1)}</b></div>
      <div class="fc-box"><small>60 יום</small><b class="${net2 >= 0 ? 'pos' : 'neg'}">${fmt(net2)}</b></div>
      <div class="fc-box"><small>90 יום</small><b class="${net3 >= 0 ? 'pos' : 'neg'}">${fmt(net3)}</b></div>
    </div>
    <div class="row s mut" style="margin-top:8px"><span>הכנסה ממוצעת: ${fmt(avgInc)}/חודש</span><span>הוצאות וביטוח: ${fmt(avgExp + ins30)}/חודש</span></div>
  </div>`;
}

function smartAlerts() {
  const now = new Date(), alerts = [];
  getAllWarranties().forEach(w => {
    const x = parseLocalDate(w.expiryDate);
    if (!x) return;
    const days = Math.round((x - now) / 864e5);
    if (days >= 0 && days <= 60) {
      const isCrit = days <= 14;
      alerts.push({ prio: isCrit ? 0 : 1, days, cls: isCrit ? 'crit' : 'warn', sev: isCrit ? 'קריטי' : 'בקרוב', ico: '🧾', title: `אחריות על "${w.name}"`, sub: `תפוג בעוד ${days} ימים · ${dl(x)}`, cta: 'לתיק אחריות ←', act: 'wr', id: w.id });
    }
  });
  S.docs.forEach(d => {
    const x = parseLocalDate(d['תוקף עד']);
    if (!x) return;
    const days = Math.round((x - now) / 864e5);
    if (days >= 0 && days <= 90) {
      const isCrit = days <= 21;
      alerts.push({ prio: isCrit ? 0 : 1, days, cls: isCrit ? 'crit' : 'warn', sev: isCrit ? 'קריטי' : 'תזכורת', ico: '📁', title: `המסמך "${d['שם']}"`, sub: `תוקף בעוד ${days} ימים · ${dl(x)}`, cta: 'למסמכים ←', act: 'dc', id: '' });
    }
  });
  S.cp.forEach(c => {
    const x = parseLocalDate(c.x || c['תוקף']);
    if (!x) return;
    const days = Math.round((x - now) / 864e5);
    if (days >= 0 && days <= 45) {
      alerts.push({ prio: 2, days, cls: 'info', sev: 'הטבה', ico: '🎟️', title: `קופון "${c.n || c['שם']}"`, sub: `${fmt(c.a || 0)} · תפוגה בעוד ${days} ימים`, cta: 'לקופונים ←', act: 'cp', id: '' });
    }
  });
  if (!alerts.length) return '';
  alerts.sort((a, b) => a.prio - b.prio || a.days - b.days);
  return `<div class="card">
    <div class="row" style="padding:0 0 8px"><h2 class="pw-sec-title">התראות חכמות</h2><span class="chip">${alerts.length} פעילות</span></div>
    <div style="display:grid;gap:8px">${alerts.slice(0, 4).map(a => `
      <div class="pw-alert-item ${a.cls}" data-alert-go="${a.act}" data-alert-id="${esc(a.id || '')}">
        <div style="display:flex;align-items:center;gap:10px;min-width:0">
          <span style="font-size:18px;flex:none">${a.ico}</span>
          <div style="min-width:0">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <b style="font-size:13px">${esc(a.title)}</b>
              <span class="pw-alert-sev">${esc(a.sev)}</span>
            </div>
            <div class="mut" style="font-size:11.5px">${esc(a.sub)}</div>
          </div>
        </div>
        <span class="mut" style="font-size:11.5px;font-weight:700;white-space:nowrap">${esc(a.cta)}</span>
      </div>`).join('')}</div>
  </div>`;
}

function clearGsTimer() {
  clearTimeout(window._gsDebTimer);
  window._gsDebTimer = 0;
}

function globalSearchResultsHtml() {
  const q = String(S.gsQ || '').trim().toLowerCase();
  const resExp = q ? S.exp.filter(e => (e.t + ' ' + e.c).toLowerCase().includes(q)).slice(0, 6) : [];
  const resInv = q ? [...S.inv, ...S.pen].filter(r => String(r['שם'] || '').toLowerCase().includes(q)).slice(0, 5) : [];
  const resWr = q ? getAllWarranties().filter(w => (w.name + ' ' + w.store + ' ' + w.category + ' ' + (w.notes || '')).toLowerCase().includes(q)).slice(0, 5) : [];
  const resDoc = q ? S.docs.filter(d => (String(d['שם'] || '') + ' ' + String(d['קטגוריה'] || '')).toLowerCase().includes(q)).slice(0, 5) : [];
  const resGl = q ? (window._getGoals ? window._getGoals() : []).filter(g => (String(g.title || '') + ' ' + String(g.notes || '')).toLowerCase().includes(q)).slice(0, 5) : [];
  const total = resExp.length + resInv.length + resWr.length + resDoc.length + resGl.length;

  return `${!q ? `<p class="mut" style="text-align:center;margin:16px 0">הקלד מילת חיפוש לחיפוש בכל הנתונים באפליקציה.</p>` : ''}
      ${q && !total ? `<p class="mut" style="text-align:center;margin:16px 0">לא נמצאו תוצאות עבור "${esc(S.gsQ)}".</p>` : ''}
      ${resWr.length ? `<div class="gs-res-grp"><div class="gs-res-hdr">אחריות וקבלות (${resWr.length})</div>${resWr.map(w => `<div class="gs-item" data-gs-wr="${esc(w.id)}"><span>🧾 <b>${esc(w.name)}</b> <small class="mut">${esc(w.store || w.category)}</small></span><b>${Number(w.price) > 0 ? fmt(w.price) : ''}</b></div>`).join('')}</div>` : ''}
      ${resExp.length ? `<div class="gs-res-grp"><div class="gs-res-hdr">הוצאות (${resExp.length})</div>${resExp.map(e => `<div class="gs-item" data-gs-ym="${e.ym}"><span>${ico(e.c)} <b>${esc(e.t)}</b> <small class="mut">${ymLb(e.ym)}</small></span><b>${fmt(e.a)}</b></div>`).join('')}</div>` : ''}
      ${resInv.length ? `<div class="gs-res-grp"><div class="gs-res-hdr">השקעות ופנסיה (${resInv.length})</div>${resInv.map(r => `<div class="gs-item" data-gs-tab="inv"><span>📈 <b>${esc(r['שם'])}</b></span><b>${fmt(r['שווי ₪'])}</b></div>`).join('')}</div>` : ''}
      ${resDoc.length ? `<div class="gs-res-grp"><div class="gs-res-hdr">מסמכים (${resDoc.length})</div>${resDoc.map(d => `<div class="gs-item" data-gs-sub="dc"><span>📁 <b>${esc(d['שם'])}</b></span><small class="mut">${esc(d['קטגוריה'] || '')}</small></div>`).join('')}</div>` : ''}
      ${resGl.length ? `<div class="gs-res-grp"><div class="gs-res-hdr">יעדים ורכישות (${resGl.length})</div>${resGl.map(g => `<div class="gs-item" data-gs-gl="${esc(g.id)}"><span>${g.type === 'do' ? '✨' : '🛍️'} <b>${esc(g.title)}</b> <small class="mut">עדיפות ${g.priority}/10${g.done ? ' · הושג' : ''}</small></span><b>${Number(g.cost) > 0 ? fmt(g.cost) : ''}</b></div>`).join('')}</div>` : ''}`;
}

function renderGlobalSearchResults() {
  const box = document.getElementById('gs-results');
  if (box) box.innerHTML = globalSearchResultsHtml();
  else if (S.gsOpen) draw(true);
}

function globalSearchModal() {
  if (!S.gsOpen) return '';

  return `<div class="ms-back" data-gs-close>
    <div class="ms-sheet" style="max-height:86vh">
      <div class="ms-grab"></div>
      <div class="row" style="padding:0 0 8px">
        <h2 style="margin:0">🔍 חיפוש גלובלי</h2>
        <button type="button" class="chip2" data-gs-close style="padding:4px 10px;font-size:12px">✕</button>
      </div>
      <input id="gs-input" class="wf-inp" type="search" placeholder="חפש הוצאה, מניה, קבלה, אחריות או מסמך..." value="${esc(S.gsQ || '')}">
      <div id="gs-results">${globalSearchResultsHtml()}</div>
    </div>
  </div>`;
}

function wr() {
  const now = new Date(), F = S.files, files = F && typeof F === 'object' && Array.isArray(F.out) ? F.out : null,
    wList = getAllWarranties(), fileById = new Map();
  if (files) files.forEach(f => { if (f.id) fileById.set(f.id, f) });

  const allItems = wList.map(w => {
    const atts = w.attachments.map(a => {
      const fObj = a.id ? fileById.get(a.id) : null;
      return { ...a, link: (fObj && fObj.webViewLink) || a.link || '' };
    }).filter(a => a.link || a.id);
    const x = parseLocalDate(w.expiryDate);
    const n = x ? Math.round((x - now) / 864e5) : null;
    const status = n === null ? 'none' : n < 0 ? 'expired' : n < 90 ? 'soon' : 'valid';
    const cat = wCatOf(w);
    const coverImg = w.coverId ? driveThumbUrl(w.coverId) : (w.coverLink || '');
    return { ...w, atts, coverImg, x, n, status, cat };
  });

  const totAssetsVal = allItems.reduce((s, it) => s + (Number(it.price) || 0), 0);
  const cntAll = allItems.length;
  const cntValid = allItems.filter(it => it.n === null || it.n >= 0).length;
  const cntSoon = allItems.filter(it => it.status === 'soon').length;
  const cntExpired = allItems.filter(it => it.status === 'expired').length;
  const curStatus = S.wrStatus || 'all';

  const statusTabs = [
    ['all', `הכל (${cntAll})`],
    ['valid', `בתוקף (${cntValid})`],
    ['soon', `עומד לפוג (${cntSoon})`],
    ['expired', `פג תוקף (${cntExpired})`]
  ];

  const allCats = [...new Set([...W_CATS, ...getCustomWCats(), ...allItems.map(it => it.cat).filter(Boolean)])];
  if (S.wrCat && !allCats.includes(S.wrCat)) S.wrCat = '';

  const filtered = allItems
    .filter(it => {
      if (curStatus === 'valid' && !(it.n === null || it.n >= 0)) return false;
      if (curStatus === 'soon' && it.status !== 'soon') return false;
      if (curStatus === 'expired' && it.status !== 'expired') return false;
      if (S.wrCat && it.cat !== S.wrCat) return false;
      return true;
    })
    .sort((a, b) => (a.x ? +a.x : 9e15) - (b.x ? +b.x : 9e15) || String(a.name).localeCompare(String(b.name), 'he'));

  return `<div class="row" style="padding:0 0 6px;gap:8px">
    <div><h2 style="margin:0">אחריות וקבלות</h2><span class="lb">תיק נכסים, תמונות מוצר וריבוי קבלות</span></div>
    <button class="pr" data-w-open="" style="background:var(--g);color:#fff">+ הוסף מוצר</button>
  </div>
  ${cntAll ? `<div class="card" style="padding:11px 13px;margin-bottom:8px">
    <div class="trio" style="margin:0">
      <div><span class="lb">פריטים מתועדים</span><b>${cntAll}</b></div>
      <div><span class="lb">שווי רכישות</span><b>${fmt(totAssetsVal)}</b></div>
      <div><span class="lb">באחריות פעילה</span><b class="pos">${cntValid}</b></div>
    </div>
  </div>`: ''}
  <div class="chips" style="margin:6px 0">
    ${statusTabs.map(([k, lbl]) => `<button class="chip2 ${curStatus === k ? 'on' : ''}" data-wrs="${k}">${lbl}</button>`).join('')}
  </div>
  <div class="chips" style="margin:4px 0 10px">
    <button class="chip2 ${S.wrCat ? '' : 'on'}" data-wrc="">כל הקטגוריות</button>
    ${allCats.map(c => {
    const cCnt = allItems.filter(it => it.cat === c).length;
    return `<button class="chip2 ${S.wrCat === c ? 'on' : ''}" data-wrc="${encodeURIComponent(c)}">${esc(c)}${cCnt ? ` (${cCnt})` : ''}</button>`;
  }).join('')}
  </div>`+
    (filtered.length ? `<div class="w-grid" data-tgrid="wr">${filtered.map(d => {
      const n = d.n;
      const tx = n === null ? 'ללא תוקף' : n < 0 ? 'פג' : n < 60 ? n + ' ימים' : n < 730 ? Math.round(n / 30.4) + ' חוד׳' : Math.round(n / 365) + ' שנים';
      const cl = n === null ? 'mut' : n < 0 ? 'neg' : n < 90 ? 'amb' : 'pos';
      const meta = [d.cat, d.store, Number(d.price) > 0 ? fmt(d.price) : '', d.x ? 'עד ' + dl(d.x) : ''].filter(Boolean).map(esc).join(' · ');
      const catEmoji = W_CAT_ICO[d.cat] || '🧾';
      const primaryLink = (d.atts[0] && d.atts[0].link) || d.coverLink || '';
      return `<div class="w-card" data-tid="${esc(d.id)}" data-w-view="${esc(d.id)}" role="button" tabindex="0">
      <div class="w-thumb">${d.coverImg ? `<img src="${esc(d.coverImg)}" alt="" loading="lazy" onerror="this.remove()">` : catEmoji}</div>
      <div class="w-body">
        <div class="w-top">
          <span class="w-title">${esc(d.name)}</span>
          <span class="w-badge ${cl}">${tx}</span>
        </div>
        <div class="w-sub">${meta || 'ללא פרטים נוספים'}</div>
        ${d.atts.length ? `<span class="w-files-pill">📎 ${d.atts.length === 1 ? 'קובץ קבלה / אחריות 1' : `${d.atts.length} קבצים מצורפים`}</span>` : ''}
        <div class="w-card-actions" onclick="event.stopPropagation()">
          ${primaryLink ? `<button type="button" class="pr" data-l="${encodeURIComponent(primaryLink)}" style="background:var(--g);color:#fff">פתח</button>` : ''}
          <button type="button" class="chip2" data-w-edit="${esc(d.id)}">✎ ערוך</button>
          <button type="button" class="chip2" data-w-del="${esc(d.id)}" style="color:var(--r);margin-inline-start:auto">מחק</button>
        </div>
      </div>
    </div>`;
    }).join('')}</div>` : `<div class="card"><p class="mut" style="margin:0;text-align:center">${allItems.length ? 'אין פריטים התואמים לסינון שנבחר.' : 'עדיין לא נוספו מוצרים או קבלות. לחץ על "+ הוסף מוצר" למעלה.'}</p></div>`)
    + warrantyDetailSheet() + warrantySheet();
}


function prioMeta(p) {
  const n = Math.min(10, Math.max(1, Number(p) || 1));
  if (n >= 8) return { cls: 'hi', lbl: `דחוף · ${n}/10` };
  if (n >= 5) return { cls: 'md', lbl: `בינוני · ${n}/10` };
  return { cls: 'lo', lbl: `רגיל · ${n}/10` };
}


function getGoalOrderIds(allGoals) {
  let saved = Array.isArray(S.glOrder) ? S.glOrder.filter(Boolean) : [];
  if (!saved.length) {
    try { const raw = JSON.parse(ls('gl_order') || 'null'); if (Array.isArray(raw)) saved = raw.filter(Boolean); } catch (e) {}
  }
  const allIds = allGoals.map(g => g.id);
  const setAll = new Set(allIds);
  const out = saved.filter(id => setAll.has(id));
  allIds.forEach(id => { if (!out.includes(id)) out.push(id); });
  return out;
}
function saveGoalOrderIds(ids) {
  S.glOrder = [...ids];
  ls('gl_order', JSON.stringify(S.glOrder));
}
function getOrderedGoals(allGoals) {
  const orderIds = getGoalOrderIds(allGoals);
  const pos = new Map(orderIds.map((id, i) => [id, i]));
  return [...allGoals].sort((a, b) => (pos.get(a.id) ?? 9999) - (pos.get(b.id) ?? 9999));
}

function cpKeyOf(c) {
  return `${String(c.n || c['שם'] || '').trim()}|${String(c.c || '').trim()}`;
}
function getCouponOrderKeys(cpList) {
  let saved = Array.isArray(S.cpOrder) ? S.cpOrder.filter(Boolean) : [];
  if (!saved.length) {
    try { const raw = JSON.parse(ls('cp_order') || 'null'); if (Array.isArray(raw)) saved = raw.filter(Boolean); } catch (e) {}
  }
  const keys = cpList.map(cpKeyOf);
  const setK = new Set(keys);
  const out = saved.filter(k => setK.has(k));
  keys.forEach(k => { if (!out.includes(k)) out.push(k); });
  return out;
}
function saveCouponOrderKeys(keys) {
  S.cpOrder = [...keys];
  ls('cp_order', JSON.stringify(S.cpOrder));
}
function getOrderedCoupons(cpList) {
  const keys = getCouponOrderKeys(cpList);
  const pos = new Map(keys.map((k, i) => [k, i]));
  return [...cpList].map((c, origIdx) => ({ c, origIdx }))
    .sort((a, b) => (pos.get(cpKeyOf(a.c)) ?? 9999) - (pos.get(cpKeyOf(b.c)) ?? 9999) || a.origIdx - b.origIdx);
}
function gl() {
  const all = window._getGoals ? window._getGoals() : [];
  const open = all.filter(g => !g.done);
  const done = all.filter(g => !!g.done);
  const totCost = open.reduce((s, g) => s + (Number(g.cost) || 0), 0);
  const totSaved = open.reduce((s, g) => s + Math.min(Number(g.cost) || 0, Number(g.saved) || 0), 0);
  const remCost = Math.max(0, totCost - totSaved);
  const overallPct = totCost > 0 ? Math.min(100, Math.round((totSaved / totCost) * 100)) : 0;

  const ordEd = false;
  const flt = S.glFilter || 'all';
  const srt = S.glSort || (tgHas('gl') ? 'manual' : 'prio');

  let list = all.filter(g => {
    if (flt === 'do') return !g.done && g.type === 'do';
    if (flt === 'buy') return !g.done && g.type === 'buy';
    if (flt === 'done') return !!g.done;
    return !g.done;
  });

  if (ordEd) {
    list = getOrderedGoals(list);
  } else {
    list = [...list].sort((a, b) => {
      if (srt === 'manual') {
        const ord = getGoalOrderIds(all);
        return ord.indexOf(a.id) - ord.indexOf(b.id);
      }
      if (srt === 'cost_desc') return (Number(b.cost) || 0) - (Number(a.cost) || 0);
      if (srt === 'cost_asc') return (Number(a.cost) || 0) - (Number(b.cost) || 0);
      return (Number(b.priority) || 0) - (Number(a.priority) || 0) || (Number(a.cost) || 0) - (Number(b.cost) || 0);
    });
  }

  const f = S.glForm;
  const pendCov = S.glPendingCover;
  const existingCovUrl = f ? (f.coverLink || (f.coverId ? driveThumbUrl(f.coverId) : '')) : '';
  const covLabel = pendCov
    ? `🖼️ תמונה חדשה: ${esc(pendCov.name)}`
    : (existingCovUrl ? '✅ קיימת תמונת יעד' : '📷 בחר / צלם תמונה ליעד');

  const modal = f ? `<div class="ms-back" data-gl-close>
    <div class="ms-sheet" style="max-width:460px">
      <div class="ms-grab"></div>
      <div class="row" style="padding:0 0 8px">
        <h2 style="margin:0">${f.id ? 'עריכת יעד / רכישה' : 'הוספת יעד או רכישה'}</h2>
        <button type="button" class="chip2" data-gl-close style="padding:4px 10px;font-size:12px">✕</button>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:10px">
        <button type="button" class="chip2 ${f.type === 'buy' ? 'on' : ''}" data-gl-type="buy" style="flex:1">🛍️ לקנות</button>
        <button type="button" class="chip2 ${f.type === 'do' ? 'on' : ''}" data-gl-type="do" style="flex:1">✨ לעשות</button>
      </div>
      <label class="wf-lbl">שם היעד / הפריט</label>
      <input id="gl-f-title" class="wf-inp" type="text" placeholder="למשל: לטוס ליפן / שואב שוטף" value="${esc(f.title || '')}">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
        <div>
          <label class="wf-lbl">עלות משוערת (₪)</label>
          <input id="gl-f-cost" class="wf-inp" type="number" inputmode="decimal" min="0" value="${Number(f.cost) || ''}" placeholder="0">
        </div>
        <div>
          <label class="wf-lbl">נחסך עד כה (₪)</label>
          <input id="gl-f-saved" class="wf-inp" type="number" inputmode="decimal" min="0" value="${Number(f.saved) || ''}" placeholder="0">
        </div>
      </div>
      <label class="wf-lbl" style="margin-top:8px">סדר עדיפות (1 = לא מיידי · 10 = מיידי)</label>
      <div class="gl-prio-row">
        ${Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<button type="button" class="chip2 gl-prio-btn ${Number(f.priority) === n ? 'on' : ''}" data-gl-prio="${n}">${n}</button>`).join('')}
      </div>
      <label class="wf-lbl" style="margin-top:10px">תמונה ליעד (אופציונלי)</label>
      <input id="gl-f-cover-inp" type="file" accept="image/*" style="display:none">
      <input id="gl-f-cover-cam" type="file" accept="image/*" capture="environment" style="display:none">
      <div style="display:flex;gap:6px;align-items:center">
        <button type="button" id="gl-f-cover-trig" class="wf-file-btn ${pendCov || existingCovUrl ? 'has' : ''}" style="flex:1">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${covLabel}</span>
          <span style="font-weight:700;color:var(--g);flex:none">${pendCov || existingCovUrl ? 'החלף' : 'גלריה'}</span>
        </button>
        <button type="button" id="gl-f-cover-cam-trig" class="chip2" title="צלם תמונה ליעד" aria-label="צלם תמונה ליעד" style="padding:8px 11px;flex:none">📷 צלם</button>
        ${(pendCov || existingCovUrl) ? `<button type="button" class="chip2" data-gl-uncover style="color:var(--r);padding:8px 10px">הסר</button>` : ''}
      </div>
      ${pendCov ? `<div class="gl-cover-preview"><span class="mut" style="font-size:12px">יישמר בעת שמירת היעד: <b>${esc(pendCov.name)}</b></span></div>` : (existingCovUrl ? `<div class="gl-cover-preview"><img src="${esc(f.coverId ? driveThumbUrl(f.coverId) : existingCovUrl)}" alt="${esc(f.title || '')}" onerror="this.style.display='none'"><span class="mut" style="font-size:12px">תמונה משויכת ליעד</span></div>` : '')}
      <label class="wf-lbl" style="margin-top:8px">הערות / קישור</label>
      <input id="gl-f-notes" class="wf-inp" type="text" placeholder="דגם מועדף, תאריך יעד..." value="${esc(f.notes || '')}">
      ${S.glErr ? `<p class="neg" style="font-size:12.5px;margin:8px 0 0">${esc(S.glErr)}</p>` : ''}
      <div class="row" style="margin-top:14px;padding:0;gap:8px">
        <button type="button" class="pr" data-gl-save ${S.glSaving ? 'disabled' : ''} style="flex:1;background:var(--g);color:#fff;padding:11px">${S.glSaving ? 'שומר...' : 'שמור יעד ✓'}</button>
        ${f.id ? `<button type="button" class="chip2" data-gl-del="${esc(f.id)}" style="color:var(--r);padding:10px 14px">מחק</button>` : ''}
      </div>
    </div>
  </div>` : '';

  const zoomModal = S.glZoomUrl ? `<div class="ms-back gl-zoom-back" data-gl-zoom-close>
    <div class="ms-sheet gl-zoom-sheet" onclick="event.stopPropagation()">
      <div class="row" style="padding:0 0 10px">
        <h2 style="margin:0">${esc(S.glZoomTitle || 'תמונת יעד')}</h2>
        <button type="button" class="chip2" data-gl-zoom-close style="padding:4px 10px;font-size:12px">✕</button>
      </div>
      <img src="${esc(S.glZoomUrl)}" alt="${esc(S.glZoomTitle || 'תמונת יעד')}" class="gl-zoom-img" referrerpolicy="no-referrer">
    </div>
  </div>` : '';

  const sortLbl = srt === 'manual' ? 'מיון: סדר ידני ▾' : srt === 'cost_desc' ? 'מיון: יקר לזול ▾' : srt === 'cost_asc' ? 'מיון: זול ליקר ▾' : 'מיון: דחיפות ▾';

  return `${zoomModal}<div class="card hg">
    <div class="row" style="padding:0 0 10px">
      <div><h2 style="margin:0">🎯 יעדים ורכישות</h2><span class="lb">תכנון, תיעדוף ומעקב חיסכון</span></div>
      <div style="display:flex;gap:6px;align-items:center">
        <button type="button" class="pr" data-gl-open style="background:var(--g);color:#fff;padding:8px 14px;font-size:13px">+ חדש</button>
      </div>
    </div>
    <div class="shop-hero-grid">
      <div class="shop-hero-box"><div class="shop-hero-lbl">עלות פתוחה</div><div class="shop-hero-val">${fmt(totCost)}</div></div>
      <div class="shop-hero-box"><div class="shop-hero-lbl">יתרה להשלמה</div><div class="shop-hero-val" style="color:var(--w-ink)">${fmt(remCost)}</div></div>
      <div class="shop-hero-box"><div class="shop-hero-lbl">יעדים פתוחים</div><div class="shop-hero-val">${open.length} <small class="mut" style="font-size:11px">(${done.length} הושגו)</small></div></div>
    </div>
    ${totCost > 0 ? `<div class="gl-prog-wrap" style="margin-top:12px"><div class="gl-prog-bar"><i style="width:${S.hide ? 0 : overallPct}%"></i></div><span class="lb" style="font-size:11.5px">נחסכו ${fmt(totSaved)} (${S.hide ? '••%' : overallPct + '%'})</span></div>` : ''}
  </div>

  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0">
    ${[['all', `פתוחים (${open.length})`], ['buy', `לקנות (${open.filter(x => x.type === 'buy').length})`], ['do', `לעשות (${open.filter(x => x.type === 'do').length})`], ['done', `הושג (${done.length})`]].map(([k, l]) => `<button type="button" class="chip2 ${flt === k ? 'on' : ''}" data-glf="${k}">${l}</button>`).join('')}
    ${!ordEd ? `<button type="button" class="chip2" data-gls style="margin-inline-start:auto;font-size:12px">${sortLbl}</button>` : `<span class="lb" style="margin-inline-start:auto;font-size:11.5px">הזז כרטיסים עם ▲ / ▼</span>`}
  </div>

  ${!list.length ? `<div class="card"><p class="mut" style="margin:0;text-align:center">אין פריטים בקטגוריה זו.</p></div>` : `<div class="gl-grid" data-tgrid="gl">${list.map((g, idx) => {
    const cost = Number(g.cost) || 0;
    const saved = Math.min(cost, Number(g.saved) || 0);
    const pctVal = cost > 0 ? Math.min(100, Math.round((saved / cost) * 100)) : (g.done ? 100 : 0);
    const pm = prioMeta(g.priority);
    const fbIcon = g.type === 'do' ? '✨' : '🛍️';
    const gCovId = g.coverId || extractDriveId(g.coverLink || '');
    const gImgSrc = gCovId ? driveThumbUrl(gCovId) : String(g.coverLink || '').trim();
    const thumbHtml = /^(https?:\/\/|data:image\/|blob:)/i.test(gImgSrc)
      ? `<div class="gl-thumb ${ordEd ? '' : 'gl-thumb-zoom'}" ${ordEd ? '' : `data-gl-zoom="${esc(gCovId ? driveBigThumbUrl(gCovId) : gImgSrc)}" data-gl-zoom-title="${esc(g.title)}" title="לחץ להגדלת התמונה"`}><img src="${esc(gImgSrc)}" alt="${esc(g.title)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="gl-thumb-fb" style="display:none">${fbIcon}</span></div>`
      : `<div class="gl-thumb"><span class="gl-thumb-fb">${fbIcon}</span></div>`;

    const ordCtrls = ordEd ? `<div class="ord-card-ctrls" onclick="event.stopPropagation()">
      <span class="ord-pos-badge">#${idx + 1}</span>
      <button type="button" class="med-btn" data-gl-mv="${esc(g.id)}:-1" ${idx === 0 ? 'disabled' : ''} aria-label="הזז למעלה">▲</button>
      <button type="button" class="med-btn" data-gl-mv="${esc(g.id)}:1" ${idx === list.length - 1 ? 'disabled' : ''} aria-label="הזז למטה">▼</button>
    </div>` : `<button type="button" class="shop-check" data-gl-tog="${esc(g.id)}" onclick="event.stopPropagation()" aria-label="סמן הושג">${g.done ? '✓' : ''}</button>`;

    return `<div class="gl-card ${g.done ? 'done' : ''}" data-tid="${esc(g.id)}" data-gl-edit="${esc(g.id)}" role="button" tabindex="0">
      ${ordCtrls}
      ${thumbHtml}
      <div class="gl-body">
        <div class="gl-top">
          <span class="gl-title">${esc(g.title)}</span>
          <span class="gl-prio ${pm.cls}">${pm.lbl}</span>
        </div>
        ${g.notes ? `<div class="gl-note">${esc(g.notes)}</div>` : ''}
        ${cost > 0 ? `<div class="gl-prog-row">
          <div class="gl-prog-bar"><i style="width:${pctVal}%"></i></div>
          <span class="gl-amt">${saved > 0 ? `${fmt(saved)} / ` : ''}${fmt(cost)}</span>
        </div>` : `<div class="gl-note">ללא עלות כספית</div>`}
      </div>
    </div>`;
  }).join('')}</div>`}
  ${modal}`;
}
function warrantyDetailSheet() {
  if (!S.wViewId) return '';
  const all = getAllWarranties();
  const d = all.find(x => x.id === S.wViewId);
  if (!d) { S.wViewId = ''; return '' }
  const now = new Date(), x = parseLocalDate(d.expiryDate), pDate = parseLocalDate(d.purchaseDate);
  const n = x ? Math.round((x - now) / 864e5) : null;
  const cl = n === null ? 'mut' : n < 0 ? 'neg' : n < 90 ? 'amb' : 'pos';
  const stTx = n === null ? 'ללא הגבלת תוקף' : n < 0 ? `פג לפני ${Math.abs(n)} ימים` : `נותרו ${n} ימים (עד ${dl(x)})`;
  const elapsed = calcElapsedParts(d.purchaseDate, now);
  const elapsedTx = elapsed
    ? (elapsed.diffDays > 0 && (elapsed.years > 0 || elapsed.months > 0)
      ? `${formatElapsedHe(elapsed)} (${elapsed.diffDays.toLocaleString('he-IL')} ימים)`
      : formatElapsedHe(elapsed))
    : '—';
  let progPct = 0;
  if (pDate && x && x > pDate) {
    progPct = Math.min(100, Math.max(0, ((now - pDate) / (x - pDate)) * 100));
  }
  const coverImg = d.coverId ? driveThumbUrl(d.coverId) : (d.coverLink || '');
  const cat = wCatOf(d);
  return `<div class="ms-back" data-wv-close>
    <div class="ms-sheet">
      <div class="ms-grab"></div>
      <div class="row" style="padding:0 0 6px;gap:8px">
        <h2 style="margin:0">${esc(d.name)}</h2>
        <button type="button" class="chip2" data-wv-close style="padding:4px 10px;font-size:12px">✕</button>
      </div>
      <div class="wd-hero">
        <div class="wd-cover" ${d.coverLink ? `data-l="${encodeURIComponent(d.coverLink)}"` : ''}>${coverImg ? `<img src="${esc(coverImg)}" alt="">` : (W_CAT_ICO[cat] || '🧾')}</div>
        <div style="min-width:0;flex:1">
          <span class="w-badge ${cl}" style="display:inline-block;margin-bottom:6px">${stTx}</span>
          <div class="mut" style="font-size:12.5px">${esc(cat)}${d.store ? ' · ' + esc(d.store) : ''}</div>
          ${d.coverLink ? `<div style="margin-top:6px"><button type="button" class="ex-btn" data-l="${encodeURIComponent(d.coverLink)}">הגדל תמונת מוצר ↗</button></div>` : ''}
        </div>
      </div>
      ${x && pDate ? `<div style="margin:8px 0 12px">
        <div class="bar"><i style="width:${progPct.toFixed(1)}%;background:${n < 0 ? 'var(--r)' : n < 90 ? '#f59e0b' : 'var(--g)'}"></i></div>
        <div class="row s mut" style="padding:0;font-size:11px"><span>נרכש: ${dl(pDate)}</span><span>תפוגה: ${dl(x)}</span></div>
      </div>`: ''}
      <div class="wd-grid">
        <div class="wd-kv"><span>מחיר רכישה</span><b>${Number(d.price) > 0 ? fmt(d.price) : 'לא הוזן'}</b></div>
        <div class="wd-kv"><span>משך אחריות</span><b>${Number(d.months) > 0 ? d.months + ' חודשים' : 'ללא תוקף'}</b></div>
        <div class="wd-kv"><span>תאריך רכישה</span><b>${pDate ? dl(pDate) : '—'}</b></div>
        <div class="wd-kv"><span>חנות / ספק</span><b>${esc(d.store || '—')}</b></div>
        <div class="wd-kv wd-kv-wide"><span>זמן מאז הרכישה (עובד ומחזיק)</span><b>${esc(elapsedTx)}</b></div>
      </div>
      ${d.notes ? `<div class="wd-kv" style="margin-bottom:10px"><span>הערות / מספר סידורי</span><b>${esc(d.notes)}</b></div>` : ''}
      <div style="margin-top:10px">
        <b style="font-size:13.5px">קבלות ותעודות אחריות (${d.attachments.length})</b>
        ${d.attachments.length ? `<div class="wd-att-list">${d.attachments.map((a, idx) => `<div class="wd-att-item">
          <span class="wd-att-name">📄 ${esc(a.name || `קובץ ${idx + 1}`)}</span>
          ${a.link ? `<button type="button" class="pr" data-l="${encodeURIComponent(a.link)}">פתח</button>` : ''}
        </div>`).join('')}</div>` : `<p class="mut" style="font-size:12.5px;margin:6px 0">לא צורפו קבצי קבלה למוצר זה.</p>`}
      </div>
      <div class="row" style="margin-top:16px;padding:0;gap:8px">
        <button type="button" class="pr" data-w-edit="${esc(d.id)}" style="flex:1;background:var(--g);color:#fff;padding:11px">✎ ערוך פרטים וקבצים</button>
        <button type="button" class="chip2" data-wv-close style="padding:10px 16px">סגור</button>
      </div>
    </div>
  </div>`;
}

function calcElapsedParts(pVal, now = new Date()) {
  const pDate = parseLocalDate(pVal);
  if (!pDate) return null;
  const start = new Date(pDate.getFullYear(), pDate.getMonth(), pDate.getDate(), 12, 0, 0);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  const diffDays = Math.round((today - start) / 864e5);
  if (diffDays <= 0) return { diffDays, years: 0, months: 0, days: 0 };

  let totalMonths = (today.getFullYear() - start.getFullYear()) * 12 + (today.getMonth() - start.getMonth());
  const anchorFor = mOff => {
    const ty = start.getFullYear() + Math.floor((start.getMonth() + mOff) / 12);
    const tm = (start.getMonth() + mOff) % 12;
    const maxD = new Date(ty, tm + 1, 0).getDate();
    return new Date(ty, tm, Math.min(start.getDate(), maxD), 12, 0, 0);
  };
  let anchor = anchorFor(totalMonths);
  if (anchor > today) {
    totalMonths = Math.max(0, totalMonths - 1);
    anchor = anchorFor(totalMonths);
  }
  const days = Math.max(0, Math.round((today - anchor) / 864e5));
  return { diffDays, years: Math.floor(totalMonths / 12), months: totalMonths % 12, days };
}
function formatElapsedHe(parts) {
  if (!parts) return '';
  if (parts.diffDays < 0) return `בעוד ${Math.abs(parts.diffDays)} ימים (תאריך עתידי)`;
  if (parts.diffDays === 0) return 'נרכש היום (0 ימים)';
  const segs = [];
  if (parts.years) segs.push(parts.years === 1 ? 'שנה' : parts.years === 2 ? 'שנתיים' : `${parts.years} שנים`);
  if (parts.months) segs.push(parts.months === 1 ? 'חודש' : parts.months === 2 ? 'חודשיים' : `${parts.months} חודשים`);
  if (parts.days) segs.push(parts.days === 1 ? (segs.length ? 'יום' : 'יום אחד') : parts.days === 2 ? 'יומיים' : `${parts.days} ימים`);
  if (segs.length === 1) {
    if (parts.years === 1) return 'שנה אחת';
    if (parts.months === 1) return 'חודש אחד';
    return segs[0];
  }
  const last = segs.pop();
  const sep = /^\d/.test(last) ? ' ו-' : ' ו';
  return segs.join(', ') + sep + last;
}
function warrantyAgePreviewHtml(purchaseDate) {
  const parts = calcElapsedParts(purchaseDate);
  if (!parts) return '<span class="mut">בחר תאריך רכישה לחישוב זמן שימוש</span>';
  if (parts.diffDays < 0) {
    return `<span>עובד ומחזיק: <b class="mut">טרם נרכש</b></span><span class="chip mut">עוד ${Math.abs(parts.diffDays)} ימים</span>`;
  }
  if (parts.diffDays === 0) {
    return '<span>עובד ומחזיק: <b>נרכש היום</b></span><span class="chip">0 ימים</span>';
  }
  return `<span>עובד ומחזיק כבר: <b>${formatElapsedHe(parts)}</b></span><span class="chip">${parts.diffDays.toLocaleString('he-IL')} ימים</span>`;
}
function warrantyPreviewHtml(purchaseDate, months) {
  const m = Number(months) || 0;
  if (m <= 0) return '<span class="mut">יישמר כקבלה / מסמך ללא תאריך תפוגה</span><span class="chip mut">ללא תוקף</span>';
  const expIso = addMonthsISO(purchaseDate, m);
  const expD = parseLocalDate(expIso);
  if (!expD) return '<span class="mut">בחר תאריך רכישה לחישוב תוקף</span>';
  const days = Math.round((expD - new Date()) / 864e5);
  const cls = days < 0 ? 'bad' : days < 90 ? 'warn' : '';
  const stTxt = days < 0 ? 'פג תוקף' : days < 60 ? `עוד ${days} ימים` : days < 730 ? `עוד ${Math.round(days / 30.4)} חוד׳` : `עוד ${Math.round(days / 365)} שנים`;
  return `<span>תוקף עד: <b>${dl(expD)}</b> <small class="mut">(${m} חוד׳)</small></span><span class="chip ${cls}">${stTxt}</span>`;
}
function updateWarrantyPreviewDom() {
  const f = S.wForm; if (!f) return;
  const agePv = document.getElementById('wf-age');
  if (agePv) agePv.innerHTML = warrantyAgePreviewHtml(f.purchaseDate);
  const pv = document.getElementById('wf-preview');
  if (pv) pv.innerHTML = warrantyPreviewHtml(f.purchaseDate, f.months);
  document.querySelectorAll('[data-wm]').forEach(btn => {
    const val = btn.dataset.wm;
    if (val === 'custom') btn.classList.toggle('on', !!f.customMode);
    else btn.classList.toggle('on', !f.customMode && Number(val) === Number(f.months));
  });
  const cw = document.getElementById('wf-custom-wrap');
  if (cw) cw.style.display = f.customMode ? 'block' : 'none';
}
function warrantySheet() {
  const f = S.wForm; if (!f) return '';
  const presets = [[0, 'ללא'], [12, '12 חוד׳'], [24, '24 חוד׳'], [36, '36 חוד׳'], [60, '60 חוד׳']];
  const allCats = [...new Set([...W_CATS, ...getCustomWCats(), f.category && f.category !== '__new__' ? f.category : W_CATS[0]])];
  const pendingCover = S.wPendingCover;
  const pendingFiles = Array.isArray(S.wPendingFiles) ? S.wPendingFiles : [];
  const existingAtts = Array.isArray(f.attachments) ? f.attachments : [];
  const coverLabel = pendingCover
    ? `🖼️ תמונה חדשה: ${esc(pendingCover.name)}`
    : (f.coverLink ? `✅ קיימת תמונת מוצר בדרייב` : '📷 צלם / בחר תמונת מוצר מבחוץ');

  return `<div class="ms-back" data-w-close>
    <div class="ms-sheet">
      <div class="ms-grab"></div>
      <div class="row" style="padding:0 0 6px">
        <h2 style="margin:0">${f.id ? 'עריכת מוצר ואחריות' : 'הוספת מוצר / אחריות'}</h2>
        <button type="button" class="chip2" data-w-close style="padding:4px 10px;font-size:12px">✕</button>
      </div>
      ${S.wErr ? `<div class="bn" style="border-color:var(--r);color:var(--r);margin:6px 0">${esc(S.wErr)}</div>` : ''}

      <label class="wf-lbl" for="wf-name">שם המוצר *</label>
      <input id="wf-name" class="wf-inp" type="text" placeholder="למשל: מכונת קפה Ninja / שואב אבק" value="${esc(f.name || '')}" data-wf="name">

      <label class="wf-lbl" for="wf-cat">קטגוריה</label>
      <select id="wf-cat" class="wf-inp" data-wf="category">
        ${allCats.map(c => `<option value="${esc(c)}" ${!f.newCatMode && (f.category || W_CATS[0]) === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        <option value="__new__" ${f.newCatMode ? 'selected' : ''}>+ קטגוריה חדשה...</option>
      </select>
      ${f.newCatMode ? `<div style="margin-top:6px"><input id="wf-new-cat" class="wf-inp" type="text" placeholder="הקלד שם קטגוריה חדשה..." value="${esc(f.newCatName || '')}" data-wf="newCatName"></div>` : ''}

      <label class="wf-lbl">תמונת מוצר מבחוץ (תוצג בכרטיסייה)</label>
      <input id="wf-cover-inp" type="file" accept="image/*" style="display:none">
      <input id="wf-cover-cam" type="file" accept="image/*" capture="environment" style="display:none">
      <div style="display:flex;gap:6px;align-items:center">
        <button type="button" id="wf-cover-trig" class="wf-file-btn ${pendingCover || f.coverLink ? 'has' : ''}" style="flex:1">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${coverLabel}</span>
          <span style="font-weight:700;color:var(--g);flex:none">${pendingCover || f.coverLink ? 'החלף' : 'גלריה'}</span>
        </button>
        <button type="button" id="wf-cover-cam-trig" class="chip2" title="צלם תמונת מוצר" aria-label="צלם תמונת מוצר" style="padding:8px 11px;flex:none">📷 צלם</button>
      </div>
      ${(f.coverLink && !pendingCover) ? `<div style="margin-top:4px;text-align:end"><button type="button" class="ex-btn" data-w-uncover>הסר תמונת מוצר</button></div>` : ''}

      <div class="wf-grid2">
        <div>
          <label class="wf-lbl" for="wf-store">חנות / ספק</label>
          <input id="wf-store" class="wf-inp" type="text" placeholder="KSP / אמזון" value="${esc(f.store || '')}" data-wf="store">
        </div>
        <div>
          <label class="wf-lbl" for="wf-price">מחיר (₪)</label>
          <input id="wf-price" class="wf-inp" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0" value="${esc(f.price || '')}" data-wf="price">
        </div>
      </div>

      <label class="wf-lbl" for="wf-date">תאריך רכישה</label>
      <input id="wf-date" class="wf-inp" type="date" value="${esc(f.purchaseDate || todayISO())}" data-wf="purchaseDate">
      <div class="wf-preview" id="wf-age">${warrantyAgePreviewHtml(f.purchaseDate)}</div>

      <label class="wf-lbl">משך אחריות (חודשים)</label>
      <div class="chips" style="margin:4px 0 6px">
        ${presets.map(([m, lbl]) => `<button type="button" class="chip2 ${!f.customMode && Number(f.months) === m ? 'on' : ''}" data-wm="${m}">${lbl}</button>`).join('')}
        <button type="button" class="chip2 ${f.customMode ? 'on' : ''}" data-wm="custom">מותאם</button>
      </div>
      <div id="wf-custom-wrap" style="display:${f.customMode ? 'block' : 'none'};margin-bottom:6px">
        <input id="wf-custom-m" class="wf-inp" type="number" inputmode="numeric" min="0" max="360" placeholder="מספר חודשים" value="${esc(f.months || '')}" data-wf="customMonths">
      </div>
      <div class="wf-preview" id="wf-preview">${warrantyPreviewHtml(f.purchaseDate, f.months)}</div>

      <label class="wf-lbl">קבלות ותעודות אחריות (ניתן לצרף כמה קבצים / תמונות / PDF)</label>
      <input id="wf-file" type="file" multiple accept="image/*,application/pdf,.pdf,.jpg,.jpeg,.png,.webp,.heic" style="display:none">
      <input id="wf-file-cam" type="file" accept="image/*" capture="environment" style="display:none">
      <div style="display:flex;gap:6px;align-items:center">
        <button type="button" id="wf-file-trig" class="wf-file-btn ${pendingFiles.length || existingAtts.length ? 'has' : ''}" style="flex:1">
          <span>📎 קבצים / גלריה</span>
          <span style="font-weight:700;color:var(--g);flex:none">+ הוסף קבצים</span>
        </button>
        <button type="button" id="wf-file-cam-trig" class="chip2" title="צלם קבלה או תעודת אחריות" aria-label="צלם קבלה או תעודת אחריות" style="padding:8px 11px;flex:none">📷 צלם</button>
      </div>
      ${existingAtts.map((a, i) => `<div class="wf-att-chip">
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">✅ ${esc(a.name || `קובץ ${i + 1}`)}</span>
        <button type="button" class="ex-btn" data-w-rm-att="${i}" style="color:var(--r)">הסר</button>
      </div>`).join('')}
      ${pendingFiles.map((pf, i) => `<div class="wf-att-chip">
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">🆕 ${esc(pf.name)} (${(pf.size / 1048576).toFixed(1)} MB)</span>
        <button type="button" class="ex-btn" data-w-rm-pend="${i}" style="color:var(--r)">ביטול</button>
      </div>`).join('')}

      <label class="wf-lbl" for="wf-notes">הערות / דגם / מספר סידורי</label>
      <input id="wf-notes" class="wf-inp" type="text" placeholder="למשל: 3 שנות אחריות יבואן רשמי" value="${esc(f.notes || '')}" data-wf="notes">

      <div class="row" style="margin-top:16px;padding:0;gap:8px">
        <button type="button" class="pr" data-w-save style="flex:1;background:var(--g);color:#fff;padding:12px" ${S.wSaving ? 'disabled' : ''}>${S.wSaving ? 'שומר ומעלה לדרייב...' : 'שמור מוצר ✓'}</button>
        <button type="button" class="chip2" data-w-close style="padding:11px 16px" ${S.wSaving ? 'disabled' : ''}>ביטול</button>
      </div>
      ${f.id ? `<div style="margin-top:12px;text-align:center"><button type="button" class="ex-btn" data-w-del="${esc(f.id)}" style="color:var(--r);border-color:rgba(239,68,68,.35)">מחק מוצר זה</button></div>` : ''}
    </div>
  </div>`;
}

/* Living Runway + 4% Rule / 300 Months & 300 Salaries Calculator */
function fireDefaults() {
  const now = new Date(), curYm = now.getFullYear() * 100 + now.getMonth() + 1;
  const allYs = [...new Set(S.exp.map(e => e.ym))].sort((a, b) => a - b);
  const closedYs = allYs.filter(y => y < curYm);
  const baseYs = closedYs.length >= 2 ? closedYs.slice(-6) : allYs.slice(-6);
  const avgExp = baseYs.length ? Math.round(T(S.exp.filter(e => baseYs.includes(e.ym) && !isExcl(e)), 'a') / baseYs.length) : 12000;
  const incYs = allYs.filter(y => monInc(y) > 0).slice(-6);
  const avgInc = incYs.length ? Math.round(incYs.reduce((s, y) => s + monInc(y), 0) / incYs.length) : (calcSalNet() > 0 ? Math.round(calcSalNet()) : avgExp);
  const estSave = Math.max(1000, Math.round((avgInc - avgExp) / 500) * 500 || 3000);
  return {
    exp: Math.max(3000, Math.round(avgExp / 100) * 100),
    baseExp: avgExp,
    baseInc: avgInc,
    swr: 4,
    ret: 6,
    save: estSave,
    incPen: false,
    taxAdj: false,
    runwayGoal: 6
  };
}
function calcFire(F, def) {
  const liquidVal = T(S.inv, 'שווי ₪');
  const penVal = T(S.pen, 'שווי ₪');
  const capital = liquidVal + (F.incPen ? penVal : 0);
  const effSwr = F.taxAdj ? F.swr * 0.85 : F.swr;
  const mult = Math.round(1200 / effSwr);
  const monthlyExp = Math.max(1000, +F.exp || def.baseExp);
  const runwayMonths = monthlyExp > 0 ? capital / monthlyExp : 0;
  const runwayPct = Math.min(100, (runwayMonths / Math.max(1, F.runwayGoal)) * 100);
  const runwayGap = Math.max(0, monthlyExp * F.runwayGoal - capital);
  const safeMonthlyNow = (capital * (effSwr / 100)) / 12;
  const expCoveredPct = monthlyExp > 0 ? (safeMonthlyNow / monthlyExp) * 100 : 0;
  const targetByExp = monthlyExp * mult;
  const targetBy300Sal = (def.baseInc || monthlyExp) * 300;
  const firePct = targetByExp > 0 ? Math.min(100, (capital / targetByExp) * 100) : 0;
  const fireGap = Math.max(0, targetByExp - capital);
  const rMon = Math.pow(1 + (+F.ret || 6) / 100, 1 / 12) - 1;
  const saveMon = Math.max(0, +F.save || 0);
  let simCap = capital, monthsToFire = 0;
  if (capital < targetByExp) {
    while (simCap < targetByExp && monthsToFire < 600) {
      simCap = simCap * (1 + rMon) + saveMon;
      monthsToFire++;
    }
  }
  const yrsTo = Math.floor(monthsToFire / 12), mosTo = monthsToFire % 12;
  const targetYear = new Date().getFullYear() + Math.round(monthsToFire / 12);
  let etaHtml = '';
  if (capital >= targetByExp) {
    etaHtml = `<p class="pos" style="font-weight:700;margin:6px 0">🎉 כבר הגעת ליעד שהגדרת! ההון שלך מכסה 100% מהוצאות המחיה לפי כלל ה-${F.swr}%.</p>`;
  } else if (monthsToFire >= 600) {
    etaHtml = `<p class="mut">בקצב ההפקדה הנוכחי ההגעה ליעד רחוקה מ-50 שנה — נסה להגדיל הפקדה חודשית או להפחית הוצאות.</p>`;
  } else {
    etaHtml = `<div class="hl-box" style="margin-top:8px">
      <div><small class="mut" style="display:block">זמן משוער ליעד (${fmt(targetByExp)})</small><b style="font-size:18px">${yrsTo ? yrsTo + ' שנים' : ''}${yrsTo && mosTo ? ' ו-' : ''}${mosTo ? mosTo + ' חודשים' : ''}</b></div>
      <span class="chip">שנת ${targetYear}</span>
    </div>
    <p class="mut" style="margin:10px 0 0">חסרים עוד <b>${fmt(fireGap)}</b> ליעד של ${mult} חודשי מחיה (וליעד 300 משכורות מלאות חסרים ${fmt(Math.max(0, targetBy300Sal - capital))}).</p>`;
  }
  return { liquidVal, penVal, capital, mult, monthlyExp, runwayMonths, runwayPct, runwayGap, safeMonthlyNow, expCoveredPct, targetByExp, targetBy300Sal, firePct, saveMon, etaHtml };
}
function sliderTrackBg(el) {
  const min = +el.min || 0, max = +el.max || 100, val = +el.value || 0;
  const p = Math.min(100, Math.max(0, ((val - min) / (max - min)) * 100));
  return `linear-gradient(270deg, var(--g) ${p.toFixed(1)}%, var(--line) ${p.toFixed(1)}%)`;
}
function updateFireLive() {
  if (!S.fire) return;
  const def = fireDefaults(), C = calcFire(S.fire, def);
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val };
  set('f-fire-pct', C.firePct.toFixed(1) + '% מהיעד');
  set('f-cov-pct', Math.round(C.expCoveredPct) + '%');
  set('f-trio-exp', fmt(C.targetByExp));
  set('f-trio-rw', C.runwayMonths.toFixed(1));
  set('f-rw-chip', C.runwayMonths.toFixed(1) + ' חודשים');
  set('f-rw-goal-txt', `יעד קרן חירום: ${S.fire.runwayGoal} חודשים (${fmt(C.monthlyExp * S.fire.runwayGoal)})`);
  set('f-rw-gap-txt', C.runwayGap > 0 ? 'חסר ' + fmt(C.runwayGap) : 'היעד הושג ✓');
  set('f-lbl-exp', fmt(C.monthlyExp));
  set('f-lbl-save', fmt(C.saveMon));
  const fb = document.getElementById('f-fire-bar'); if (fb) fb.style.width = C.firePct.toFixed(1) + '%';
  const rb = document.getElementById('f-rw-bar');
  if (rb) { rb.style.width = C.runwayPct.toFixed(1) + '%'; rb.style.background = C.runwayMonths >= S.fire.runwayGoal ? 'var(--g)' : 'var(--w)' }
  const rc = document.getElementById('f-rw-chip');
  if (rc) rc.className = 'chip ' + (C.runwayMonths >= S.fire.runwayGoal ? '' : C.runwayMonths >= 3 ? 'warn' : 'bad');
  const eta = document.getElementById('f-eta-wrap'); if (eta) eta.innerHTML = C.etaHtml;
}
function fireView() {
  const def = fireDefaults();
  if (!S.fire) S.fire = { ...def };
  const F = S.fire, C = calcFire(F, def);
  const expPct = Math.min(100, Math.max(0, ((C.monthlyExp - 4000) / (35000 - 4000)) * 100));
  const savePct = Math.min(100, Math.max(0, (C.saveMon / 25000) * 100));
  return `
  <div class="card hg pw-fire-hero">
    <div class="row" style="padding:0"><span class="lb">כלל ה-${F.swr}% · חוק ${C.mult} החודשים</span><span class="chip" id="f-fire-pct">${C.firePct.toFixed(1)}% מהיעד</span></div>
    <div class="big">${fmt(C.safeMonthlyNow)}<span style="font-size:17px;font-weight:600;color:var(--mut)"> / חודש</span></div>
    <span class="lb">קצבה חודשית שההון שלך מייצר כבר היום במשיכת ${F.swr}% בשנה</span>
    <div class="fire-meter"><i id="f-fire-bar" style="width:${C.firePct.toFixed(1)}%"></i></div>
    <div class="pace-ft"><span>הון מחושב: <b>${fmt(C.capital)}</b></span><span>מכסה <b id="f-cov-pct">${Math.round(C.expCoveredPct)}%</b> מההוצאות</span></div>
    <div class="trio">
      <div><span class="lb">יעד ×${C.mult} הוצאות</span><b id="f-trio-exp">${fmt(C.targetByExp)}</b></div>
      <div><span class="lb">יעד 300 משכורות</span><b>${fmt(C.targetBy300Sal)}</b></div>
      <div><span class="lb">חודשי מחיה</span><b id="f-trio-rw">${C.runwayMonths.toFixed(1)}</b></div>
    </div>
  </div>

  <div class="card">
    <div class="row" style="padding:0"><h2>מד חמצן כלכלי (מחיה)</h2><span id="f-rw-chip" class="chip ${C.runwayMonths >= F.runwayGoal ? '' : C.runwayMonths >= 3 ? 'warn' : 'bad'}">${C.runwayMonths.toFixed(1)} חודשים</span></div>
    <span class="lb">כמה חודשי מחיה מלאים ההון שלך מכסה ללא הכנסה כלל</span>
    <div class="bar" style="height:10px;margin:12px 0 6px"><i id="f-rw-bar" style="width:${C.runwayPct.toFixed(1)}%;background:${C.runwayMonths >= F.runwayGoal ? 'var(--g)' : 'var(--w)'}"></i></div>
    <div class="pace-ft"><span id="f-rw-goal-txt">יעד קרן חירום: ${F.runwayGoal} חודשים (${fmt(C.monthlyExp * F.runwayGoal)})</span><span id="f-rw-gap-txt">${C.runwayGap > 0 ? 'חסר ' + fmt(C.runwayGap) : 'היעד הושג ✓'}</span></div>
    <div class="chips" style="margin-top:10px">
      ${[3, 6, 12, 24].map(g => `<button class="chip2 ${F.runwayGoal == g ? 'on' : ''}" data-fw="runwayGoal:${g}">${g} חוד׳</button>`).join('')}
    </div>
  </div>

  <div class="card">
    <div class="row" style="padding:0"><h2>התאמת פרמטרים</h2><button class="chip2" data-freset style="padding:4px 10px;font-size:12px">אפס לנתוני האקסל</button></div>
    <span class="lb">ממוצע ההוצאות שלך ב-6 חודשים סגורים: ${fmt(def.baseExp)} · משכורת ממוצעת: ${fmt(def.baseInc)}</span>

    <div style="margin-top:14px">
      <div class="row s" style="padding:0"><span>הוצאה חודשית למחיה</span><b id="f-lbl-exp">${fmt(C.monthlyExp)}</b></div>
      <input type="range" min="4000" max="35000" step="100" value="${C.monthlyExp}" data-fsl="exp" style="background:linear-gradient(270deg,var(--g) ${expPct.toFixed(1)}%,var(--line) ${expPct.toFixed(1)}%)">
    </div>

    <div style="margin-top:8px">
      <div class="row s" style="padding:0"><span>חיסכון / הפקדה חודשית להשקעות</span><b id="f-lbl-save">${fmt(C.saveMon)}</b></div>
      <input type="range" min="0" max="25000" step="100" value="${C.saveMon}" data-fsl="save" style="background:linear-gradient(270deg,var(--g) ${savePct.toFixed(1)}%,var(--line) ${savePct.toFixed(1)}%)">
    </div>

    <div class="lb" style="margin-top:10px">שיעור משיכה שנתי (כלל 300 = 4%)</div>
    <div class="seg-sw">
      ${[[3.5, '3.5% שמרני (×343)'], [4, '4% קלאסי (×300)'], [4.5, '4.5% גמיש (×267)']].map(([r, t]) => `<button class="${F.swr == r ? 'on' : ''}" data-fw="swr:${r}">${t}</button>`).join('')}
    </div>

    <div class="lb" style="margin-top:10px">תשואה ריאלית שנתית משוערת</div>
    <div class="seg-sw">
      ${[[4, '4% סולידי'], [6, '6% מאוזן'], [8, '8% מנייתי']].map(([r, t]) => `<button class="${F.ret == r ? 'on' : ''}" data-fw="ret:${r}">${t}</button>`).join('')}
    </div>

    <div class="chips" style="margin-top:12px">
      ${C.penVal > 0 ? `<button class="chip2 ${F.incPen ? 'on' : ''}" data-ftog="incPen">${F.incPen ? '✓ כולל פנסיה והשתלמות' : '+ כלול פנסיה והשתלמות'}</button>` : ''}
      <button class="chip2 ${F.taxAdj ? 'on' : ''}" data-ftog="taxAdj">${F.taxAdj ? '✓ כולל גילום מס רווחי הון' : '+ גלם מס רווחי הון'}</button>
    </div>
  </div>

  <div class="card">
    <h2>תחזית הגעה לחופש כלכלי</h2>
    <div id="f-eta-wrap">${C.etaHtml}</div>
  </div>`;
}

function getMoreList() {
  const now = new Date();
  const mtNx = S.mort && S.mort.pay ? S.mort.pay.find(p => p.d > now) : null;
  const insNx = S.ins && S.ins.pay ? S.ins.pay.find(p => p.d > now) : null;
  const cpTot = S.cp.length ? fmt(T(S.cp, 'a')) : '';
  const wCnt = window._getWarranties ? window._getWarranties().length : 0;
  const dcN = S.dcTotal != null ? S.dcTotal : (parseInt(ls('dc_total')) || S.docs.length), dcCnt = dcN ? dcN + ' מסמכים' : '';
  const wrCnt = wCnt ? wCnt + ' קבלות' : '';
  const glList = window._getGoals ? window._getGoals().filter(g => !g.done) : [];
  const glTot = glList.reduce((s, g) => s + (Number(g.cost) || 0), 0);
  const glBadge = glList.length ? `${glList.length} יעדים · ${fmt(glTot)}` : '';
  const def = fireDefaults();
  const liq = T(S.inv, 'שווי ₪');
  const rwBadge = liq && def.baseExp ? (liq / def.baseExp).toFixed(1) + ' חוד׳' : '';
  const catalog = {
    fire: { id: 'fire', i: '🧭', t: 'חופש כלכלי ומחיה', s: 'מד חמצן, כלל 4% ו-300 משכורות', bdg: rwBadge, wide: true, col: '#10b981' },
    gl: { id: 'gl', i: '🎯', t: 'יעדים ורכישות', s: 'רשימת משאלות, תיעדוף וחיסכון', bdg: glBadge, wide: true, col: '#f59e0b' },
    mt: { id: 'mt', i: '🏠', t: 'משכנתא', s: 'יתרה, פעימות, תמהיל ולוח סילוקין', bdg: mtNx ? fmt(mtNx.tot) + '/חודש' : '', wide: true, col: '#4f6bed' },
    cp: { id: 'cp', i: '🎟️', t: 'קופונים', s: 'יתרות זמינות וקודים', bdg: cpTot, wide: false, col: '#10b981' },
    ins: { id: 'ins', i: '🛡️', t: 'ביטוח חיים', s: 'לוח תשלומים והתקדמות', bdg: insNx && insNx.a ? fmt(insNx.a) + '/חודש' : '', wide: false, col: '#06b6d4' },
    dc: { id: 'dc', i: '📁', t: 'מסמכים ותוקפים', s: 'דרכון, רישיון וביטוחים', bdg: dcCnt, wide: false, col: '#f59e0b' },
    wr: { id: 'wr', i: '🧾', t: 'אחריות וקבלות', s: 'קבלות, תוקף אחריות וקטגוריות', bdg: wrCnt, wide: false, col: '#10b981' },
    sl: { id: 'sl', i: '🧮', t: 'מחשבון שכר', s: 'סימולטור משמרות ונטו', bdg: calcSalNet() > 0 ? fmt(calcSalNet()) : '', wide: false, col: '#8b5cf6' }
  };
  const defOrder = ['fire', 'gl', 'mt', 'cp', 'ins', 'dc', 'wr', 'sl'];
  let cfg = Array.isArray(S.moreLayout) ? S.moreLayout.filter(x => x && catalog[x.id]) : [];
  const seen = new Set(cfg.map(x => x.id));
  defOrder.forEach(id => { if (!seen.has(id)) cfg.push({ id, wide: catalog[id].wide }) });
  return cfg.map(x => ({ ...catalog[x.id], wide: !!x.wide }));
}
function saveMoreList(list) {
  S.moreLayout = list.map(x => ({ id: x.id, wide: !!x.wide }));
  ls('more_layout', JSON.stringify(S.moreLayout));
}
function more() {
  const views = { ins, cp, dc, wr, mt, sl, gl, fire: fireView };
  if (S.sub && views[S.sub]) return `<button class="pr" data-sub="" style="margin:4px 0 10px">← חזרה</button>` + views[S.sub]();
  S.sub = '';
  if (S.files == null && token && navigator.onLine !== false) setTimeout(() => { if (S.files == null && !S.sub) loadFiles() }, 0);
  const list = getMoreList();
  return `<div class="row pw-more-bar"><span class="lb">כלים ומודולים נוספים</span></div>
  <div class="mgrid" data-tgrid="more" data-tgsize="always">${list.map(it => `<div class="mtile" data-tid="${it.id}" data-tsz="${it.wide ? '2x1' : '1x1'}" data-sub="${it.id}" role="button" tabindex="0">
      <div class="mt-top"><span class="ci" style="background:${it.col}1c">${it.i}</span>${it.bdg ? `<span class="mt-badge">${it.bdg}</span>` : ''}</div>
      <div class="mt-txt"><b>${it.t}</b><small>${it.s}</small></div>
    </div>`).join('')}</div>`;
}
const greet = () => { const h = new Date().getHours(); return h < 5 ? 'לילה טוב' : h < 12 ? 'בוקר טוב' : h < 18 ? 'צהריים טובים' : 'ערב טוב' };
function insights(cs, cav) {
  const items = [], tot = T(cs.map(x => ({ a: x[1] })), 'a'), ch = cs.filter(([c]) => !/דיור|שכר|משכנת/.test(c)).map(([c, v]) => [c, v - cav(c), cav(c)]).filter(x => x[2] > 0).sort((a, b) => b[1] - a[1]);
  if (ch[0] && ch[0][1] > 0) {
    items.push({ kicker: 'חריגה כלפי מעלה', title: `${ch[0][0]} מעל הממוצע`, sub: `ממוצע קודם: ${fmt(ch[0][2])}`, metric: `+${fmt(ch[0][1])}`, cls: 'neg' });
  }
  const lo = ch[ch.length - 1];
  if (lo && lo[1] < 0) {
    items.push({ kicker: 'חיסכון מול ממוצע', title: `${lo[0]} מתחת לממוצע`, sub: `ממוצע קודם: ${fmt(lo[2])}`, metric: `-${fmt(-lo[1])}`, cls: 'pos' });
  }
  if (cs[0] && tot) {
    const sh = Math.round(cs[0][1] / tot * 100);
    items.push({ kicker: 'קטגוריה מובילה', title: `${cs[0][0]} מובילה את ההוצאות`, sub: `סכום בקטגוריה: ${fmt(cs[0][1])}`, metric: `${sh}%`, cls: '' });
  }
  const inc = monInc(S.ym);
  if (inc > 0) {
    const sr = Math.round(((inc - tot) / inc) * 100);
    items.push({ kicker: 'תזרים חודשי', title: sr >= 0 ? 'חיסכון חודשי חיובי' : 'גירעון תזרימי החודש', sub: `יתרה נטו: ${fmt(inc - tot)}`, metric: S.hide ? '•••' : `${sr}%`, cls: sr >= 0 ? 'pos' : 'neg' });
  }
  const goals = window._getGoals ? window._getGoals().filter(g => !g.done) : [];
  if (goals.length) {
    const gCost = goals.reduce((s, g) => s + Math.max(0, num(g.cost)), 0);
    const gSaved = goals.reduce((s, g) => s + Math.max(0, num(g.saved)), 0);
    items.push({ kicker: 'יעדים פתוחים', title: `${goals.length} יעדים במעקב`, sub: `נחסכו ${fmt(gSaved)} מתוך ${fmt(gCost)}`, metric: gCost > 0 ? `${Math.min(100, Math.round(gSaved / gCost * 100))}%` : '—', cls: 'pos' });
  }
  if (!items.length) return '';
  return `<div class="card">
    <div class="row" style="padding:0 0 8px"><h2 class="pw-sec-title">תובנות אישיות</h2><span class="lb">ניתוח עריכתי</span></div>
    <div style="display:grid;gap:8px">${items.map(it => `
      <div class="pw-ins-card">
        <div style="min-width:0">
          <div class="pw-ins-kicker">${esc(it.kicker)}</div>
          <div class="pw-ins-title">${esc(it.title)}</div>
          <div class="pw-ins-sub">${esc(it.sub)}</div>
        </div>
        <span class="pw-ins-metric ${it.cls}">${esc(it.metric)}</span>
      </div>`).join('')}</div>
  </div>`;
}

const HOME_META = {
  quick: { id: 'quick', t: 'פעולות מהירות' },
  carousel: { id: 'carousel', t: 'קרוסלת גרפים ובריאות פיננסית' },
  alerts: { id: 'alerts', t: 'התראות חכמות' },
  insights: { id: 'insights', t: 'תובנות אישיות' },
  cats: { id: 'cats', t: 'קטגוריות מובילות' }
};
const HOME_DEF_ORDER = ['quick', 'carousel', 'alerts', 'insights', 'cats'];
function getHomeList() {
  let cfg = Array.isArray(S.homeLayout) ? S.homeLayout.filter(x => x && HOME_META[x.id]) : [];
  const seen = new Set(cfg.map(x => x.id));
  HOME_DEF_ORDER.forEach(id => { if (!seen.has(id)) cfg.push({ id, hidden: false }) });
  return cfg.map(x => ({ ...HOME_META[x.id], hidden: !!x.hidden }));
}
function saveHomeList(list) {
  S.homeLayout = list.map(x => ({ id: x.id, hidden: !!x.hidden }));
  ls('home_layout', JSON.stringify(S.homeLayout));
}

const QA_CATALOG = {
  gl: { id: 'gl', i: '🎯', t: 'הוספת יעד', attr: 'data-quick-gl' },
  inv: { id: 'inv', i: '📈', t: 'נכסים', attr: 'data-t="inv"' },
  dc: { id: 'dc', i: '📁', t: 'מסמכים', attr: 'data-gs-sub="dc"' },
  shop: { id: 'shop', i: '🛒', t: 'קניות', attr: 'data-t="shop"' },
  sync: { id: 'sync', i: '🔄', t: 'סנכרון', attr: 'data-sync' },
  wr: { id: 'wr', i: '🧾', t: 'אחריות', attr: 'data-gs-sub="wr"' },
  sl: { id: 'sl', i: '🧮', t: 'מחשבון שכר', attr: 'data-gs-sub="sl"' },
  pv: { id: 'pv', i: '📊', t: 'ניתוח', attr: 'data-t="pv"' },
  fire: { id: 'fire', i: '🧭', t: 'חופש כלכלי', attr: 'data-gs-sub="fire"' },
  mt: { id: 'mt', i: '🏠', t: 'משכנתא', attr: 'data-gs-sub="mt"' }
};
const QA_DEF_ORDER = ['gl', 'inv', 'dc', 'shop', 'sync', 'wr', 'sl', 'pv', 'fire', 'mt'];
function getQaList() {
  let cfg = Array.isArray(S.qaLayout) ? S.qaLayout.filter(x => x && QA_CATALOG[x.id]) : [];
  const seen = new Set(cfg.map(x => x.id));
  QA_DEF_ORDER.forEach((id, idx) => { if (!seen.has(id)) cfg.push({ id, hidden: idx >= 5 }) });
  return cfg.map(x => ({ ...QA_CATALOG[x.id], hidden: !!x.hidden }));
}
function saveQaList(list) {
  S.qaLayout = list.map(x => ({ id: x.id, hidden: !!x.hidden }));
  ls('qa_layout', JSON.stringify(S.qaLayout));
}
function quickActionsCard() {
  const list = getQaList(), ed = S.qaEdit;
  const visible = list.filter(x => !x.hidden);
  return `<div class="card">
    <div class="qa-hdr">
      <h2>פעולות מהירות</h2>
      <div style="display:flex;gap:6px">
        ${ed ? `<button type="button" class="chip2" data-qa-reset style="padding:3px 10px;font-size:11.5px">איפוס</button>` : ''}
        <button type="button" class="chip2 ${ed ? 'on' : ''}" data-qa-tog style="padding:3px 10px;font-size:11.5px">${ed ? 'סיום ✓' : 'התאמה ✎'}</button>
      </div>
    </div>
    ${ed ? `<div class="qa-edit-list" data-tglist="qa">${list.map((it, idx) => `<div class="qa-edit-row" data-tid="${it.id}">
      <span><i class="tg-grip" aria-hidden="true">⋮⋮</i>${it.i} <b>${esc(it.t)}</b> <small class="mut">${it.hidden ? '(מוסתר)' : '(מוצג)'}</small></span>
      <div class="hlay-ctrls">
        <button type="button" class="med-btn" data-qa-mv="${idx}:-1" ${idx === 0 ? 'disabled' : ''}>▲</button>
        <button type="button" class="med-btn" data-qa-mv="${idx}:1" ${idx === list.length - 1 ? 'disabled' : ''}>▼</button>
        <button type="button" class="chip2" data-qa-vis="${it.id}" style="padding:3px 10px;font-size:11px">${it.hidden ? 'הצג' : 'הסתר'}</button>
      </div>
    </div>`).join('')}</div>`
      : `<div class="qa-grid">${(visible.length ? visible : list.slice(0, 5)).map(it => `<button type="button" class="qa-btn" ${it.attr}><span>${it.i}</span><span>${esc(it.t)}</span></button>`).join('')}</div>`}
  </div>`;
}
function financialHealthCard(tot, inc, avgExp, inCar = false) {
  const invVal = T(S.inv, 'שווי ₪'), penVal = T(S.pen, 'שווי ₪'), netWorth = invVal + penVal;
  const baseM = Math.max(1, avgExp || tot || 12000);
  const liqMonths = invVal / baseM;
  const liqScore = invVal > 0 ? Math.min(100, Math.round((liqMonths / 6) * 100)) : (inc > tot ? 65 : 40);

  const savRate = inc > 0 ? ((inc - tot) / inc) * 100 : 0;
  const savScore = inc > 0 ? Math.max(0, Math.min(100, Math.round(savRate * 3.33))) : 50;

  const now = new Date();
  const mtNx = S.mort && Array.isArray(S.mort.pay) ? S.mort.pay.find(p => p.d > now) : null;
  const insNx = S.ins && Array.isArray(S.ins.pay) ? S.ins.pay.find(p => p.d > now) : null;
  const debtM = (mtNx ? num(mtNx.tot) : 0) + (insNx ? num(insNx.a) : 0);
  const debtRatio = inc > 0 ? debtM / inc : (netWorth > 0 ? debtM / (netWorth / 24) : 0);
  const debtScore = debtM === 0 ? 95 : Math.max(15, Math.min(100, Math.round((1 - Math.min(0.85, debtRatio * 1.4)) * 100)));

  const goals = window._getGoals ? window._getGoals() : [];
  const openGoals = goals.filter(g => !g.done);
  const doneGoals = goals.filter(g => g.done);
  const gCost = openGoals.reduce((s, g) => s + Math.max(0, num(g.cost)), 0);
  const gSaved = openGoals.reduce((s, g) => s + Math.max(0, num(g.saved)), 0);
  const goalProg = gCost > 0 ? Math.min(1, gSaved / gCost) : (goals.length ? (doneGoals.length / goals.length) : 0.5);
  const penBoost = penVal > 0 ? 0.25 : 0;
  const goalsScore = Math.max(10, Math.min(100, Math.round((goalProg * 0.75 + penBoost) * 100)));

  const totalScore = Math.max(0, Math.min(100, Math.round(liqScore * 0.30 + savScore * 0.30 + debtScore * 0.20 + goalsScore * 0.20)));
  const statusLbl = totalScore >= 75 ? 'יציבות גבוהה' : totalScore >= 50 ? 'מצב סביר' : 'דורש תשומת לב';
  const ringCol = totalScore >= 75 ? 'var(--pw-emerald)' : totalScore >= 50 ? 'var(--pw-gold)' : '#EF4444';
  const R = 44, C = 2 * Math.PI * R, dash = (totalScore / 100) * C;

  const pillars = [
    { lbl: 'נזילות ורזרבה (30%)', val: liqScore, col: 'var(--pw-emerald)', tip: `נזילות השקעות מול הוצאה חודשית: ${liqMonths.toFixed(1)} חודשים` },
    { lbl: 'שיעור חיסכון (30%)', val: savScore, col: '#3B82F6', tip: `חיסכון חודשי בפועל: ${inc > 0 ? Math.round(savRate) + '%' : 'אין נתון הכנסה'}` },
    { lbl: 'יחס התחייבויות (20%)', val: debtScore, col: 'var(--pw-gold)', tip: `תשלומים חודשיים צפויים (משכנתא/ביטוח): ${fmt(debtM)}` },
    { lbl: 'יעדים ופנסיה (20%)', val: goalsScore, col: '#8B5CF6', tip: `${doneGoals.length} הושגו · ${openGoals.length} פתוחים · פנסיה ${fmt(penVal)}` }
  ];

  return `<div class="card ${inCar ? 'sl' : ''}">
    <div class="row" style="padding:0 0 6px">
      <div><h2 class="pw-sec-title">מדד בריאות פיננסית</h2><span class="lb">הערכה פנימית מבוססת נתוני המערכת</span></div>
      <span class="chip">${esc(statusLbl)}</span>
    </div>
    <div class="pw-health-wrap">
      <div class="pw-ring-box">
        <svg viewBox="0 0 108 108">
          <circle cx="54" cy="54" r="${R}" fill="none" stroke="var(--pw-hairline)" stroke-width="9"/>
          <circle cx="54" cy="54" r="${R}" fill="none" stroke="${ringCol}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${dash.toFixed(1)} ${C.toFixed(1)}"/>
        </svg>
        <div class="pw-ring-center">
          <span class="pw-ring-score">${S.hide ? '•••' : totalScore}</span>
          <span class="pw-ring-sub">מתוך 100</span>
        </div>
      </div>
      <div class="pw-health-pillars">
        ${pillars.map(p => `<div class="pw-pillar-row" title="${esc(p.tip)}">
          <div class="pw-pillar-hd"><span>${esc(p.lbl)}</span><b>${S.hide ? '•••' : p.val}</b></div>
          <div class="pw-pillar-track"><div class="pw-pillar-fill" style="width:${p.val}%;background:${p.col}"></div></div>
        </div>`).join('')}
      </div>
    </div>
    <details class="ct">
      <summary><span>פירוט משקולות והסבר רכיבים</span><b>4 רכיבים</b>${SVG.chevD}</summary>
      <div class="ct-body">
        ${pillars.map(p => `<div class="row s"><span><b>${esc(p.lbl)}</b> — ${esc(p.tip)}</span><b>${S.hide ? '•••' : p.val}/100</b></div>`).join('')}
      </div>
    </details>
    <div class="pw-disclaimer-note">מדד אינפורמטיבי פנימי של האפליקציה ואינו מהווה דירוג בנקאי רשמי או ייעוץ פיננסי.</div>
  </div>`;
}

function renderHomeModules(tot, inc, avg, cs, cav, ys, i) {
  const list = getHomeList();
  const ed = S.homeEdit;
  const bar = `<div class="hlay-bar"><span class="lb">${ed ? 'התאם סדר והצגת כרטיסים במסך הבית' : 'סידור מודולרי של מסך הבית'}</span><div style="display:flex;gap:6px">${ed ? `<button type="button" class="chip2" data-hed-reset style="padding:3px 10px;font-size:11.5px">איפוס</button>` : ''}<button type="button" class="chip2 ${ed ? 'on' : ''}" data-hed-tog style="padding:3px 10px;font-size:11.5px">${ed ? 'סיום ✓' : 'סדר כרטיסים ✎'}</button></div></div>`;
  if (ed) {
    return bar + `<div class="card hlay-card"><div class="qa-hdr"><h2>ניהול כרטיסי מסך הבית</h2><span class="lb">סדר והצגה</span></div><div class="qa-edit-list" data-tglist="home">${list.map((it, idx) => `<div class="hlay-item qa-edit-row" data-tid="${it.id}">
      <span><i class="tg-grip" aria-hidden="true">⋮⋮</i><b>${esc(it.t)}</b> <small class="mut">${it.hidden ? '(מוסתר)' : '(מוצג)'}</small></span>
      <div class="hlay-ctrls">
        <button type="button" class="med-btn" data-hed-mv="${idx}:-1" ${idx === 0 ? 'disabled' : ''} aria-label="הזז למעלה">▲</button>
        <button type="button" class="med-btn" data-hed-mv="${idx}:1" ${idx === list.length - 1 ? 'disabled' : ''} aria-label="הזז למטה">▼</button>
        <button type="button" class="chip2" data-hed-vis="${it.id}" style="padding:3px 10px;font-size:11.5px">${it.hidden ? 'הצג' : 'הסתר'}</button>
      </div>
    </div>`).join('')}</div></div>`;
  }
  const mo = S.ym % 100;
  const pts = ys.slice(Math.max(0, i - 5), i + 1).map((y, k) => ({
    ym: y, v: T(S.exp.filter(e => e.ym == y), 'a'), on: y == S.ym,
    lb: new Date(Math.floor(y / 100), y % 100 - 1, 1).toLocaleDateString('he-IL', { month: 'short' }),
    flb: new Date(Math.floor(y / 100), y % 100 - 1, 1).toLocaleDateString('he-IL', { month: 'long', year: '2-digit' })
  }));
  const renderSec = id => {
    if (id === 'quick') return quickActionsCard();
    if (id === 'carousel') return `<div class="car">${donut(cs, tot)}${financialHealthCard(tot, inc, avg, true)}${cashflowCard(ys, i)}${forecastCard(ys, i)}<div class="card sl"><div><div class="row"><h2>חצי שנה אחרונה</h2><button class="pr" data-t="pv">ניתוח מלא ←</button></div><span class="lb">לחיצה ממושכת על הגרף לפירוט · הקו המקווקו הוא הממוצע ${fmt(avg)}</span></div>${areaChart(pts, { avg })}</div>${trendsCard(ys, i)}</div><div class="dots">${[0, 1, 2, 3, 4, 5].map(k => `<i data-dot="${k}" class="${k ? '' : 'on'}"></i>`).join('')}</div>`;
    if (id === 'alerts') return smartAlerts();
    if (id === 'insights') return insights(cs, cav);
    if (id === 'cats') return `<div class="card"><h2>קטגוריות מובילות</h2><span class="lb">לחץ לפירוט · סימון "חד-פעמי" (או הערה באקסל) מנטרל מהתחזית</span>${cs.map(([c, v, a], k) => {
      const av = cav(c), r = av ? v / av : 0, bg = S.bud[c] || 0, topC = (cs[0] && cs[0][1]) || 1;
      return `<details class="ct"><summary><span class="ci" style="background:${COL[k % 8]}22">${ico(c)}</span><span class="cn"><b>${esc(c)}</b><small>${Math.round(v / (tot || 1) * 100)}% מההוצאות · ${a.length} פעולות</small></span>
    <span class="ca"><b>${fmt(v)}</b>${bg ? `<small class="${v > bg ? 'neg' : 'pos'}">${v > bg ? 'חריגה ' + fmt(v - bg) : 'נשאר ' + fmt(bg - v)} מתוך ${fmt(bg)}</small>` : av ? `<small class="${r > 1.1 ? 'neg' : r < .9 ? 'pos' : 'mut'}">${r > 1.1 ? '▲' : r < .9 ? '▼' : '≈'} ממוצע ${fmt(av)}</small>` : ''}</span>${SVG.chevD}</summary>
    <div class="ct-body"><div class="bar"><i style="width:${bg ? Math.min(v / bg * 100, 100) : v / topC * 100}%;background:${bg && v > bg ? 'var(--r)' : COL[k % 8]}"></i></div>${a.sort((x, y) => y.a - x.a).map(e => { const ek = expKey(e), ex = isExcl(e); return `<div class="it ${ex ? 'ex-off' : ''}"><span>${e.d > 1 ? `<span class="it-day">${e.d}/${mo}</span>` : ''}<span class="it-name">${esc(e.t)}</span></span><div class="it-r"><button class="ex-btn ${ex ? 'on' : ''}" data-ex="${encodeURIComponent(ek)}" data-se="${e.sheetExcl ? 1 : 0}" title="נטרול מהתחזית ומהממוצע">${ex ? (e.sheetExcl ? 'חריג (אקסל)' : 'חריג ✓') : 'חד-פעמי'}</button><b>${fmt(e.a)}</b></div></div>` }).join('')}</div></details>`
    }).join('') || '<p class="mut">אין הוצאות בחודש הזה.</p>'}</div>`;
    return '';
  };
  return bar + list.filter(x => !x.hidden).map(x => renderSec(x.id)).join('');
}
function insSched() {
  const I = S.ins; if (!I || !I.yrs) return ''; const now = new Date();
  return `<div class="card"><h2>לוח תשלומים מלא</h2><div class="tw"><table><tr><th>שנה</th><th>מתאריך</th><th>חודשי</th><th>שנתי</th><th>סטטוס</th></tr>${Array.from({ length: I.yrs }, (_, y) => { const ps = I.pay.slice(y * 12, y * 12 + 12); if (!ps.length) return ''; const a = ps[0].a, dn = ps.filter(p => p.d <= now).length; return `<tr><td>${y + 1}</td><td>${dl(ps[0].d)}</td><td>${a ? fmt(a) : 'טרם פורסם'}</td><td>${a ? fmt(T(ps, 'a')) : '—'}</td><td>${dn == 12 ? '✓ שולם' : dn ? dn + ' מתוך 12' : 'עתידי'}</td></tr>` }).join('')}</table></div></div>`
}
function ins() { return ins0() + insSched() }

let loadFilesPromise = null;
async function loadFiles() {
  if (loadFilesPromise) return loadFilesPromise;
  S.files = 'loading';
  loadFilesPromise = (async () => {
    try {
    const G = async q => {
      const all = []; let pt = '';
      do {
        const u = 'https://www.googleapis.com/drive/v3/files?pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=' + encodeURIComponent('nextPageToken,files(id,name,mimeType,webViewLink)') + '&q=' + encodeURIComponent(q) + (pt ? '&pageToken=' + encodeURIComponent(pt) : '');
        const res = await driveFetchWithRetry(u);
        if (!res.ok) throw new Error('drive_' + res.status);
        const j = await res.json();
        if (Array.isArray(j.files)) all.push(...j.files);
        pt = j.nextPageToken || '';
      } while (pt);
      return all;
    };
    const rootName = APP_CONFIG.receiptsRootFolder.replace(/'/g, "\\'");
    const subName = APP_CONFIG.receiptsSubFolder;
    const root = (await G(`name='${rootName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`))[0]; if (!root) throw 0;
    const out = []; let receiptsId = ''; let lv = [{ id: root.id, p: '' }];
    for (let d = 0; d < 5 && lv.length; d++) {
      const cur = lv, res = await Promise.all(cur.map(f => G("'" + f.id + "' in parents and trashed=false"))); lv = [];
      res.forEach((a, k) => a.forEach(x => {
        if (x.mimeType == 'application/vnd.google-apps.folder') {
          if (d === 0 && x.name === subName) receiptsId = x.id;
          lv.push({ id: x.id, p: (cur[k].p ? cur[k].p + ' / ' : '') + x.name });
        } else {
          out.push({ id: x.id, name: x.name, webViewLink: x.webViewLink, g: cur[k].p });
        }
      }));
    }
    S.files = { root: root.id, receiptsId, out };
  } catch (e) { S.files = 'err' }
  finally { loadFilesPromise = null; }
  if (!S.wForm) draw();
  })();
  return loadFilesPromise;
}
function dc() { return pickCard() + dc0() }

async function prepareUploadBlob(file, maxDim = 2200, minBytes = 2621440) {
  if (!file || !file.type || !file.type.startsWith('image/') || file.size <= minBytes) return { blob: file, ext: (file.name.split('.').pop() || 'jpg').toLowerCase(), mime: file.type || 'application/octet-stream' };
  return new Promise(resolve => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let w = img.width, h = img.height;
      if (Math.max(w, h) > maxDim) { const sc = maxDim / Math.max(w, h); w = Math.round(w * sc); h = Math.round(h * sc) }
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(img, 0, 0, w, h);
      cv.toBlob(b => {
        if (b) resolve({ blob: b, ext: 'jpg', mime: 'image/jpeg' });
        else resolve({ blob: file, ext: (file.name.split('.').pop() || 'jpg').toLowerCase(), mime: file.type });
      }, 'image/jpeg', 0.86);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve({ blob: file, ext: (file.name.split('.').pop() || 'jpg').toLowerCase(), mime: file.type }) };
    img.src = url;
  });
}

async function uploadReceiptToDrive(file, meta) {
  const findFolder = async (name, parentId) => {
    const q = `name='${name.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false` + (parentId ? ` and '${parentId}' in parents` : '');
    const r = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/files?fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true&q=' + encodeURIComponent(q));
    if (!r.ok) throw new Error('שגיאת גישה ל-Google Drive (' + r.status + ')');
    const j = await r.json();
    return (j.files && j.files[0]) ? j.files[0].id : '';
  };
  const createFolder = async (name, parentId) => {
    const body = { name, mimeType: 'application/vnd.google-apps.folder' };
    if (parentId) body.parents = [parentId];
    const r = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/files?fields=id,name&supportsAllDrives=true', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!r.ok) throw new Error('לא ניתן ליצור תיקייה בדרייב (' + r.status + ')');
    return (await r.json()).id;
  };
  const rootFolder = APP_CONFIG.receiptsRootFolder;
  const subFolder = APP_CONFIG.receiptsSubFolder;
  const filesObj = S.files && typeof S.files === 'object' ? S.files : null;
  let rootId = (filesObj && filesObj.root) || await findFolder(rootFolder, '');
  if (!rootId) {
    rootId = await createFolder(rootFolder, '');
    if (filesObj) filesObj.root = rootId;
  }
  let recId = (filesObj && filesObj.receiptsId) || await findFolder(subFolder, rootId);
  if (!recId) {
    recId = await createFolder(subFolder, rootId);
    if (filesObj) filesObj.receiptsId = recId;
  }
  const prep = await prepareUploadBlob(file);
  const clean = s => String(s || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const base = [clean(meta.name), clean(meta.store), clean(meta.purchaseDate)].filter(Boolean).join(' - ') || 'קבלה';
  const uploadName = `${base}.${prep.ext}`;
  const boundary = '-------myMoneyReceiptBoundary' + Date.now();
  const metaJson = JSON.stringify({ name: uploadName, parents: [recId] });
  const headPart = new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metaJson}\r\n--${boundary}\r\nContent-Type: ${prep.mime}\r\n\r\n`]);
  const tailPart = new Blob([`\r\n--${boundary}--`]);
  const multipart = new Blob([headPart, prep.blob, tailPart], { type: `multipart/related; boundary=${boundary}` });
  const upRes = await driveFetchWithRetry('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink', {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: multipart
  });
  if (!upRes.ok) throw new Error('העלאת הקובץ נכשלה (' + upRes.status + ')');
  const uploaded = await upRes.json();
  if (filesObj && Array.isArray(filesObj.out)) {
    filesObj.out.unshift({ id: uploaded.id, name: uploaded.name, webViewLink: uploaded.webViewLink, g: subFolder });
  }
  return uploaded;
}

async function saveWarrantyAction() {
  const f = S.wForm; if (!f || S.wSaving) return;
  const name = String(f.name || '').trim();
  if (!name) { S.wErr = 'נא להזין שם מוצר'; draw(true); return }
  let category = f.newCatMode ? String(f.newCatName || '').trim() : String(f.category || W_CATS[0]).trim();
  if (!category) { S.wErr = 'נא להזין שם קטגוריה'; draw(true); return }
  saveCustomWCat(category);

  const purchaseDate = String(f.purchaseDate || todayISO()).trim();
  const months = Math.max(0, Math.round(Number(f.months) || 0));
  const expiryDate = addMonthsISO(purchaseDate, months);
  const price = Math.max(0, Math.round((parseFloat(String(f.price || '0').replace(',', '.')) || 0) * 100) / 100);
  S.wSaving = true; S.wErr = ''; draw(true);

  try {
    let coverId = f.coverId || '', coverLink = f.coverLink || '';
    if (S.wPendingCover) {
      const upCov = await uploadReceiptToDrive(S.wPendingCover, { name: `${name} (תמונת מוצר)`, store: f.store, purchaseDate });
      coverId = upCov.id || ''; coverLink = upCov.webViewLink || '';
    }
    const attachments = [...(Array.isArray(f.attachments) ? f.attachments : [])];
    const pendingList = Array.isArray(S.wPendingFiles) ? S.wPendingFiles : [];
    for (let idx = 0; idx < pendingList.length; idx++) {
      const suffix = pendingList.length > 1 ? ` (${idx + 1})` : '';
      const up = await uploadReceiptToDrive(pendingList[idx], { name: name + suffix, store: f.store, purchaseDate });
      attachments.push({ id: up.id || '', name: up.name || pendingList[idx].name, link: up.webViewLink || '' });
    }
    const firstAtt = attachments[0] || {};
    const rec = {
      id: f.id || ('w_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
      name,
      category,
      store: String(f.store || '').trim(),
      price,
      purchaseDate,
      months,
      expiryDate,
      notes: String(f.notes || '').trim(),
      coverId,
      coverLink,
      attachments,
      fileId: firstAtt.id || '',
      fileName: firstAtt.name || '',
      fileLink: firstAtt.link || '',
      updatedAt: Date.now()
    };
    if (window._saveWarranty) window._saveWarranty(rec);
    S.wForm = null; S.wPendingCover = null; S.wPendingFiles = []; S.wSaving = false; S.wErr = '';
    draw();
    showToast('המוצר והקבצים נשמרו בהצלחה ✓');
  } catch (err) {
    S.wSaving = false;
    S.wErr = (err && err.message) ? err.message : 'שגיאה בשמירה';
    draw(true);
  }
}

let lastFireVib = 0, qTimer = 0;
document.addEventListener('input', e => {
  if (e.target.dataset.q !== undefined) {
    S.pv.q = e.target.value; S.pv.dr = null;
    clearTimeout(qTimer);
    qTimer = setTimeout(() => {
      const cur = document.querySelector('input[data-q]');
      const hadFocus = document.activeElement === cur;
      const pos = hadFocus && cur ? cur.selectionStart : null;
      draw(true);
      if (hadFocus) {
        const inp = document.querySelector('input[data-q]');
        if (inp) { inp.focus(); if (pos !== null) try { inp.setSelectionRange(pos, pos) } catch (err) { } }
      }
    }, 700);
  }
  if (e.target.dataset.wf !== undefined && S.wForm) {
    const k = e.target.dataset.wf;
    if (k === 'customMonths') {
      S.wForm.months = Math.max(0, parseInt(e.target.value, 10) || 0);
      updateWarrantyPreviewDom();
    } else if (k === 'purchaseDate') {
      S.wForm.purchaseDate = e.target.value;
      updateWarrantyPreviewDom();
    } else {
      S.wForm[k] = e.target.value;
    }
    return;
  }
  if (e.target.id === 'gs-input') {
    S.gsQ = e.target.value;
    clearGsTimer();
    window._gsDebTimer = setTimeout(() => {
      window._gsDebTimer = 0;
      renderGlobalSearchResults();
    }, 750);
    return;
  }
  if (e.target.dataset.fsl !== undefined && S.fire) {
    const v = +e.target.value;
    S.fire[e.target.dataset.fsl] = v;
    e.target.style.background = sliderTrackBg(e.target);
    if (Math.abs(v - lastFireVib) >= 500) { lastFireVib = v; vib(3) }
    updateFireLive();
  }
});

const toDr = () => setTimeout(() => { const x = document.getElementById('dr'); x && x.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, 40);
async function openDoc(name, person) {
  if (!S.files || S.files == 'err' || S.files == 'loading') await loadFiles();
  const F = S.files, all = F && typeof F === 'object' && Array.isArray(F.out) ? F.out : [], key = name.replace(/\(.*?\)/g, '').trim();
  let hit = all.filter(f => (f.g + ' ' + f.name).includes(key)); const h2 = person ? hit.filter(f => f.name.includes(person.split(' ')[0])) : []; if (h2.length) hit = h2;
  if (hit.length == 1) open(fixDriveUrl(hit[0].webViewLink), '_blank', 'noopener');
  else if (hit.length > 1) { S.pick = { name, hit }; draw(); scrollTo(0, 0) }
  else { S.pick = { name: name + ' (לא נמצאה התאמה, כל הקבצים)', hit: all }; draw(); scrollTo(0, 0) }
}
function pickCard() { const p = S.pick; return p ? `<div class="card"><div class="row"><h2>בחר קובץ: ${esc(p.name)}</h2><button class="chip2" data-pk>✕</button></div>${p.hit.map(f => `<div class="row s"><span>${esc(f.name)} <span class="mut">${esc(f.g)}</span></span><button class="pr" data-l="${encodeURIComponent(f.webViewLink)}">פתח</button></div>`).join('')}</div>` : '' }

function syncDots(car) {
  const dots = car.nextElementSibling; if (!dots) return;
  const slides = [...car.querySelectorAll('.sl')], cr = car.getBoundingClientRect(), cx = cr.left + cr.width / 2;
  let best = 0, bd = 1e9;
  slides.forEach((sl, idx) => { const r = sl.getBoundingClientRect(), d = Math.abs((r.left + r.width / 2) - cx); if (d < bd) { bd = d; best = idx } });
  dots.querySelectorAll('i').forEach((d, j) => d.classList.toggle('on', j === best));
}
function centerMonthStrip() {
  const st = document.getElementById('mstrip'); if (!st) return;
  const on = st.querySelector('.mp-pill.on'); if (!on) return;
  st.scrollLeft += (on.getBoundingClientRect().left + on.offsetWidth / 2) - (st.getBoundingClientRect().left + st.clientWidth / 2);
}
function updateSlFloat() {
  const scrolled = window.scrollY > 130;
  const f = document.getElementById('slf');
  if (f) f.classList.toggle('on', scrolled);
  const sf = document.getElementById('shop-float-bar');
  if (sf) sf.classList.toggle('on', S.tab === 'shop' && scrolled);
}
window.addEventListener('scroll', updateSlFloat, { passive: true });
document.addEventListener('scroll', e => { const c = e.target; if (c.classList && c.classList.contains('car')) syncDots(c) }, true);

const post = async (p, b) => (await fetch(W + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json();
function setTok(j) { token = j.access_token; ls('tok', JSON.stringify({ t: token, e: Date.now() + ((+j.expires_in || 3600) - 120) * 1e3 })) }
let refreshPromise = null;
async function refresh() {
  if (refreshPromise) return refreshPromise;
  const rt = ls('rt'); if (!rt) return false;
  refreshPromise = (async () => {
    try {
      const j = await post('/refresh', { refresh_token: rt });
      if (j.access_token) {
        setTok(j);
        if (j.refresh_token) ls('rt', j.refresh_token);
        return true;
      }
      if (j.error == 'invalid_grant' || j.error == 'unauthorized_client') ls('rt', null);
    } catch (e) { }
    return false;
  })();
  try { return await refreshPromise } finally { refreshPromise = null }
}
const fail = m => {
  S.syncing = false;
  S.err = m;
  if (!$('nav').hidden || S.exp.length || salMap()) {
    $('nav').hidden = false;
    draw();
  } else {
    msg(`<div class="logo-badge"><svg viewBox="0 0 24 24"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg></div><h1>הכסף שלי</h1><p class="mut" style="max-width:340px;margin:0 auto 18px">${esc(m)}</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="go" data-sync>התחברות מחדש</button><button class="chip2" data-sync-consent style="padding:12px 18px;font-size:14px">אשר הרשאות Drive</button></div>`, true);
  }
};
async function onAuthCode(r) {
  if (!r || !r.code) {
    fail('לא התקבל קוד אימות מ-Google. נסה להתחבר שוב.');
    return;
  }
  try {
    const x = await post('/exchange', { code: r.code });
    if (!x || !x.access_token) { fail('שגיאת התחברות: ' + ((x && (x.error_description || x.error)) || 'לא התקבל אסימון גישה')); return }
    setTok(x); ls('gd', '1'); S.scopeErr = false; S.err = ''; acctEmail = ''; ls('acct', null);
    if (x.refresh_token) ls('rt', x.refresh_token);
    else showToast('התחברת בהצלחה (ללא חיבור קבוע — מומלץ לאשר הרשאות מחדש במידת הצורך)');
    await load();
  } catch (e) { fail('אין חיבור לשרת ההתחברות (' + (e && e.message ? e.message : 'שגיאת רשת') + ')') }
}
async function waitForGsi(maxMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    if (window.google && google.accounts && google.accounts.oauth2) return true;
    await new Promise(r => setTimeout(r, 120));
  }
  return !!(window.google && google.accounts && google.accounts.oauth2);
}
let loginInFlight = false;
async function login(forceConsent = false) {
  if (loginInFlight) return;
  loginInFlight = true;
  const goBtns = [...document.querySelectorAll('[data-sync],[data-sync-consent]')];
  goBtns.forEach(el => {
    el.disabled = true;
    if (!el.dataset.origText && el.classList.contains('go')) el.dataset.origText = el.textContent;
    if (el.classList.contains('go')) el.textContent = 'מתחבר ל-Google...';
    else el.classList.add('spin');
  });
  const restoreBtn = () => {
    loginInFlight = false;
    document.querySelectorAll('[data-sync],[data-sync-consent]').forEach(el => {
      el.disabled = false;
      el.classList.remove('spin');
      if (el.dataset.origText) el.textContent = el.dataset.origText;
    });
  };
  try {
    if (!forceConsent) {
      if (token && (() => { try { const t = JSON.parse(ls('tok')); return t && t.e > Date.now() + 30000; } catch (e) { return false; } })()) {
        restoreBtn();
        await load();
        return;
      }
      if (await refresh()) {
        restoreBtn();
        await load();
        return;
      }
    }
    const ready = await waitForGsi(6000);
    if (!ready) {
      restoreBtn();
      fail('שירות ההתחברות של Google לא נטען בזמן. בדוק חוסמי פרסומות/סקריפטים ונסה שוב.');
      return;
    }
    const onErr = err => {
      restoreBtn();
      if (err && err.type !== 'popup_closed') {
        fail('שגיאת אימות מול Google' + (err.message ? ': ' + err.message : ''));
      }
    };
    const cfg = {
      client_id: CLIENT_ID,
      scope: SC,
      ux_mode: 'popup',
      callback: r => { restoreBtn(); return onAuthCode(r); },
      error_callback: onErr
    };
    if (forceConsent || !ls('rt')) cfg.prompt = 'consent';
    const client = google.accounts.oauth2.initCodeClient(cfg);
    client.requestCode();
    setTimeout(() => { if (loginInFlight) restoreBtn(); }, 12000);
  } catch (e) {
    restoreBtn();
    fail('שגיאה בהפעלת ההתחברות: ' + (e && e.message ? e.message : 'נסה שוב'));
  }
}
window._getAuthToken = () => token;
window._refreshAuthToken = () => refresh();
window._upgradeDriveScope = () => login(true);

const brk = it => {
  const m = {}; it.forEach(e => { (m[e.t] = m[e.t] || { s: 0, n: 0 }).s += e.a; m[e.t].n++ }); const tot = T(it, 'a') || 1;
  return Object.entries(m).sort((a, b) => b[1].s - a[1].s).map(([t, v]) => `<div style="padding-top:12px"><div class="row" style="padding:0"><span>${esc(t)}</span><b>${fmt(v.s)}</b></div><div class="row s mut" style="padding:0"><span>${v.n} פעולות · ממוצע ${fmt(v.s / v.n)}</span><span>${Math.round(v.s / tot * 100)}%</span></div><div class="bar" style="margin:4px 0 0"><i style="width:${v.s / tot * 100}%;background:var(--g)"></i></div></div>`).join('')
};
async function getAny(a) { let er; for (const n of a) { try { return await getFile(n) } catch (x) { er = x; if (x.code === 401 || x.code === 403 || /פג/.test(x.message)) throw x } } throw er || new Error('לא נמצא קובץ תואם') }

function parseMort(wb) {
  const J = n => wb.Sheets[n] ? XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, range: 'A1:O400' }) : [],
    sm = J('סיכום ומצב נוכחי'), pl = J('פעימות ואימות מול הבנק'), sc = J('לוח סילוקין חודשי'), si = J('סימולטור תרחישים ומחזור'),
    D = x => x instanceof Date ? fix(x) : null, hr = (a, t) => a.findIndex(r => r && r.some(c => String(c || '').trim() == t)),
    va = (a, t) => { for (const r of a) { const i = r ? r.findIndex(c => String(c || '').includes(t)) : -1; if (i >= 0) return r.slice(i + 1).find(c => c !== undefined && c !== null && c !== '') } },
    frame = +va(sm, 'סך מסגרת משכנתא מאושרת') || 0, mi = hr(sm, 'מסלול הלוואה'), pi = hr(pl, 'מועד משיכה משוער'), hi = hr(pl, 'תאריך חיוב בפועל'), ci = hr(sc, 'תאריך חיוב'), ti = hr(si, 'תרחיש כלכלי'),
    ni = sm.findIndex(r => r && String(r[0] || '').includes('סה"כ תשלומים כוללים')); let cum = 0;
  const mix = mi >= 0 ? [1, 2, 3, 4].map(k => sm[mi + k]).filter(r => r && r[0] && typeof +r[1] === 'number' && !isNaN(+r[1]) && +r[1] > 0).map(r => ({ n: String(r[0]), a: +r[1], r: +r[3] || 0, ix: String(r[4] || ''), mech: String(r[5] || ''), dr: +r[6] || 0 })) : [];
  const pulses = pi >= 0 ? [1, 2, 3, 4, 5, 6].map(k => pl[pi + k]).filter(r => r && r[0] && typeof +r[2] === 'number' && !isNaN(+r[2]) && +r[2] > 0).map(r => { const a = +r[2]; cum += a; return { n: String(r[0]), d: D(r[1]), a, cum, t: String(r[5] || ''), st: String(r[6] || ''), note: String(r[7] || '') } }) : [];
  const hist = hi >= 0 ? pl.slice(hi + 1, hi + 40).filter(r => r && typeof r[2] == 'number' && typeof r[3] == 'number').map(r => ({ m: r[1], i: r[2], p: r[3], b: r[5], pu: r[6], e: r[7] })) : [];
  const pay = ci >= 0 ? sc.slice(ci + 1).filter(r => r && typeof r[0] == 'number' && r[1] instanceof Date).map(r => ({ n: r[0], d: fix(r[1]), y: r[2], dr: +r[3] || 0, pr: +r[5] || 0, it: +r[6] || 0, ix: +r[7] || 0, tot: (+r[5] || 0) + (+r[6] || 0) + (+r[7] || 0), bal: +r[11] || 0 })) : [];
  const sim = ti >= 0 ? [1, 2, 3, 4].map(k => si[ti + k] || []).filter(r => r[0]).map(r => ({ n: String(r[0]), mo: +r[5] || 0, cost: +r[6] || 0 })) : [];
  if (!pay.length && !mix.length) throw new Error('מבנה גיליונות המשכנתא לא זוהה');
  return { bank: String(va(sm, 'בנק וסניף') || ''), val: +va(sm, 'שווי נכס') || 0, frame, note: ni >= 0 ? [...sm[ni]].reverse().find(c => typeof c == 'string' && c.length > 20) || '' : '', mix, pulses, hist, pay, sim };
}

function mt() {
  const M = S.mort; if (!M) return `<div class="card"><p>${esc(S.mortErr || 'לא נמצא קובץ המשכנתא בדרייב.')}</p></div>`;
  const now = new Date(), paid = M.pay.filter(p => p.d <= now), nx = M.pay.find(p => p.d > now), last = paid[paid.length - 1] || { bal: 0 }, pp = T(paid, 'pr'), pi = T(paid, 'it'), px = T(paid, 'ix'),
    al = { pr: T(M.pay, 'pr'), it: T(M.pay, 'it'), ix: T(M.pay, 'ix') }, drawn = T(M.mix, 'dr'), wr = M.mix.reduce((s, x) => s + x.a * x.r, 0) / (M.frame || 1), full = M.pay.find(p => p.dr >= M.frame),
    yrs = [...new Set(M.pay.map(p => p.y))], mm = d => (d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2), gy = y => M.pay.filter(p => p.y == y), hs = M.hist, hx = Math.max(...hs.map(h => h.i + h.p), 1),
    cur = a => a.some(p => p.d <= now) && a.some(p => p.d > now), gt = al.pr + al.it + al.ix || 1, LT = [['החזר קרן', pp, al.pr, COL[1]], ['ריבית', pi, al.it, COL[2]], ['הצמדה ועמלות', px, al.ix, COL[3]]],
    lastPayDate = M.pay.length ? dl(M.pay[M.pay.length - 1].d) : '—';
  const st = [['שווי נכס', M.val ? fmt(M.val) : '—'], ['מסגרת מאושרת', fmt(M.frame)], ['שיעור מימון (LTV)', M.val ? (M.frame / M.val * 100).toFixed(1) + '%' : '—'], ['ריבית משוקללת', (wr * 100).toFixed(2) + '%'], ['נמשך עד כה', fmt(drawn) + ' (' + Math.round(drawn / (M.frame || 1) * 100) + '%)'], ['נותר למשיכה', fmt(Math.max(0, M.frame - drawn))]];
  return [
    `<div class="card hg"><div class="lb">משכנתא · ${esc(M.bank || '')}</div><div class="lb">יתרת קרן לסילוק (כולל הצמדה)</div><div class="big">${fmt(last.bal)}</div><span class="chip">${paid.length} מתוך ${M.pay.length} תשלומים</span>
  <div class="bar" style="height:10px;margin:16px 0 6px"><i style="width:${Math.max(paid.length / (M.pay.length || 1) * 100, 1)}%;background:var(--g)"></i></div><div class="lb">${(paid.length / (M.pay.length || 1) * 100).toFixed(1)}% מהתקופה · מסתיימת ב-${lastPayDate}</div>
  <div class="trio"><div><span class="lb">שולם עד היום</span><b>${fmt(pp + pi + px)}</b></div><div><span class="lb">מזה ריבית והצמדה</span><b>${fmt(pi + px)}</b></div><div><span class="lb">קרן שהוחזרה</span><b>${fmt(pp)}</b></div></div></div>`,
    `<div class="grid"><div class="card"><span class="lb">התשלום הבא</span><b>${nx ? fmt(nx.tot) : '—'}</b><span class="lb">${nx ? dl(nx.d) : ''}</span>${nx ? `<div class="mut" style="font-size:12px">קרן ${fmt(nx.pr)} · ריבית ${fmt(nx.it)} · הצמדה ${fmt(nx.ix)}</div>` : ''}</div>
  <div class="card"><span class="lb">אחרי המשיכה האחרונה</span><b>${full ? fmt(full.tot) : '—'}</b><span class="lb">${full ? 'מ-' + dl(full.d) : ''}</span></div></div>${M.note ? `<p class="mut" style="margin:8px 4px">${esc(M.note)}</p>` : ''}`,
    `<div class="grid" style="margin-top:12px">${st.map(([a, b]) => `<div class="card"><span class="lb">${a}</span><b style="font-size:18px">${b}</b></div>`).join('')}</div>`,
    `<div class="card"><h2>תמהיל המשכנתא</h2>${M.mix.map((x, k) => `<div style="padding-top:12px"><div class="row" style="padding:0"><b>${esc(x.n)}</b><b>${fmt(x.a)}</b></div><div class="row s mut" style="padding:0"><span>${(x.r * 100).toFixed(2)}% · ${esc(x.ix)}</span><span>${Math.round(x.a / (M.frame || 1) * 100)}% מהתמהיל</span></div><div class="bar" style="margin:4px 0"><i style="width:${x.dr / (x.a || 1) * 100}%;background:${COL[k % 8]}"></i></div><div class="mut" style="font-size:12px">נמשך ${fmt(x.dr)}${x.a > x.dr ? ' · נותר ' + fmt(x.a - x.dr) : ''} · ${esc(x.mech)}</div></div>`).join('')}</div>`,
    `<div class="card"><h2>פעימות (משיכות לקבלן)</h2>${M.pulses.map(p => `<div class="row" style="align-items:flex-start;padding:10px 0;border-top:1px solid var(--line)"><span style="font-size:20px">${/בוצע/.test(p.st) ? '✅' : '⏳'}</span><div style="flex:1;margin:0 10px"><b>${esc(p.n)}</b><div class="mut">${p.d ? dl(p.d) : ''} · ${esc(p.t)}</div><div class="mut" style="font-size:12px">${esc(p.note || '')}</div></div><div style="text-align:end"><b>${fmt(p.a)}</b><div class="mut">${Math.round(p.cum / (M.frame || 1) * 100)}%</div></div></div>`).join('')}</div>`,
    `<div class="card"><h2>חיובים בפועל בבנק</h2><span class="lb">אדום ריבית ועמלות · ירוק החזר קרן</span><div class="bars">${hs.map(h => { const sumH = (h.i + h.p) || 1; return `<div title="${esc(h.m)}: ${fmt(h.i + h.p)}"><b style="height:${(h.i + h.p) / hx * 80}%;background:linear-gradient(var(--r) ${h.i / sumH * 100}%,var(--g) 0)"></b><small>${esc(String(h.m).slice(0, 2))}</small></div>` }).join('')}</div>
  <details class="ct"><summary><span>פירוט חודשי</span><b>${hs.length} חודשים</b>${SVG.chevD}</summary><div class="ct-body">${hs.map(h => `<div style="padding:6px 0;border-top:1px solid var(--line)"><div class="row s" style="padding:0"><b>${esc(h.m)}</b><span>${fmt(h.i + h.p)} · יתרה משוכה ${fmt(h.b)}</span></div><div class="mut" style="font-size:12px">${esc(h.pu || '')}: ${esc(h.e || '')}</div></div>`).join('')}</div></details></div>`,
    `<div class="card"><h2>עלות כוללת לכל חיי ההלוואה</h2><div class="big" style="font-size:34px">${fmt(al.pr + al.it + al.ix)}</div><span class="lb">על מסגרת של ${fmt(M.frame)} · עלות מימון ${fmt(al.it + al.ix)}</span><div class="stack">${LT.map(x => `<i style="width:${x[2] / gt * 100}%;background:${x[3]}"></i>`).join('')}</div>${LT.map(x => `<div class="row s"><span><i class="dot" style="background:${x[3]}"></i>${x[0]}</span><span class="mut">שולם ${fmt(x[1])} · נותר ${fmt(x[2] - x[1])}</span><b>${fmt(x[2])}</b></div>`).join('')}</div>`,
    `<div class="card"><h2>סיכום שנתי</h2><div class="tw"><table><tr><th>שנה</th><th>תקופה</th><th>חודשי</th><th>קרן</th><th>ריבית</th><th>הצמדה</th><th>סה״כ</th><th>יתרה</th><th>סילוק</th></tr>${yrs.map(y => { const a = gy(y), e = a[a.length - 1]; return `<tr style="${cur(a) ? 'font-weight:700' : ''}"><td>${y}</td><td>${mm(a[0].d)}–${mm(e.d)}</td><td>${nf(T(a, 'tot') / (a.length || 1))}</td><td>${nf(T(a, 'pr'))}</td><td>${nf(T(a, 'it'))}</td><td>${nf(T(a, 'ix'))}</td><td>${nf(T(a, 'tot'))}</td><td>${nf(e.bal)}</td><td>${Math.round((1 - e.bal / (M.frame || 1)) * 100)}%</td></tr>` }).join('')}</table></div></div>`,
    `<div class="card"><h2>לוח סילוקין חודשי</h2><span class="lb">לחץ על שנה לפתיחה · ✓ שולם · ▶ התשלום הבא</span>${yrs.map(y => { const a = gy(y); return `<details ${cur(a) ? 'open' : ''} class="ct"><summary><span>שנה ${y} · ${mm(a[0].d)}–${mm(a[a.length - 1].d)}</span><b>${fmt(a[a.length - 1].bal)}</b>${SVG.chevD}</summary><div class="ct-body"><div class="tw"><table><tr><th>חודש</th><th>קרן</th><th>ריבית</th><th>הצמדה</th><th>סה״כ</th><th>יתרה</th></tr>${a.map(p => `<tr><td>${p.d <= now ? '✓' : p == nx ? '▶' : ''} ${mm(p.d)}</td><td>${nf(p.pr)}</td><td>${nf(p.it)}</td><td>${nf(p.ix)}</td><td><b>${nf(p.tot)}</b></td><td>${nf(p.bal)}</td></tr>`).join('')}</table></div></div></details>` }).join('')}</div>`,
    `<div class="card"><h2>סימולטור תרחישים</h2><span class="lb">רגישות לשינויי ריבית ומדד, לפי הנתונים שבקובץ</span><div style="margin-top:8px">${M.sim.map(s => `<div class="sim-item"><b style="display:block;font-size:14px;margin-bottom:4px">${esc(s.n)}</b><div class="row s" style="padding:0"><span class="mut">החזר חודשי ממוצע: <b style="color:var(--ink)">${fmt(s.mo)}</b></span><span class="mut">עלות ריבית והצמדה: <b style="color:var(--ink)">${fmt(s.cost)}</b></span></div></div>`).join('')}</div></div>`].join('');
}

function pxs(rs, tot, nmo, d, P, all) {
  const R = P.rows, top = rs.slice(0, 5), n = all.filter(y => y >= P.from && y <= P.to), k = n.length, i0 = all.indexOf(n[0]), prev = i0 > 0 ? all.slice(Math.max(0, i0 - k), i0) : [],
    qNorm = String(P.q || '').toLowerCase(),
    pd = S.exp.filter(e => prev.includes(e.ym) && (!P.sel.length || P.sel.includes(e.c)) && (!qNorm || (e.t + ' ' + e.c).toLowerCase().includes(qNorm))), pt = T(pd, 'a'), big = [...d].sort((a, b) => b.a - a.a).slice(0, 5);

  let slide3 = '';
  if (prev.length) {
    const mxC = Math.max(tot, pt, 1), diff = tot - pt;
    const catMap = {};
    d.forEach(e => catMap[e.c] = (catMap[e.c] || 0) + e.a);
    pd.forEach(e => catMap[e.c] = (catMap[e.c] || 0) - e.a);
    const topShift = Object.entries(catMap).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    slide3 = `<div class="card sl">
      <div>
        <div class="row" style="padding:0;gap:6px"><h2 style="font-size:16px">לעומת התקופה הקודמת</h2><span class="chip ${diff > 0 ? 'bad' : ''}">${diff > 0 ? '↑' : '↓'} ${fmt(Math.abs(diff))}${pt ? ` (<bdi dir="ltr">${pct(diff / pt * 100)}</bdi>)` : ''}</span></div>
        <span class="lb">${prev.length} החודשים שלפני הטווח שנבחר</span>
        <div class="cmp-bars">
          <div class="cmp-row"><div class="row s" style="padding:0"><span>בטווח הנבחר</span><b>${fmt(tot)}</b></div><div class="cmp-track"><i style="width:${(tot / mxC * 100).toFixed(1)}%;background:${diff > 0 ? 'var(--r)' : 'var(--g)'}"></i></div></div>
          <div class="cmp-row"><div class="row s" style="padding:0"><span class="mut">תקופה קודמת</span><b>${fmt(pt)}</b></div><div class="cmp-track"><i style="width:${(pt / mxC * 100).toFixed(1)}%;background:var(--b);opacity:.65"></i></div></div>
        </div>
      </div>
      <div>
        <div class="trio" style="margin-top:4px;padding-top:10px">
          <div><span class="lb">ממוצע חודשי</span><b>${fmt(tot / nmo)}</b><small class="mut" style="display:block;font-size:11px">קודם ${fmt(pt / prev.length)}</small></div>
          <div><span class="lb">פעולות</span><b>${d.length}</b><small class="mut" style="display:block;font-size:11px">קודם ${pd.length}</small></div>
          <div><span class="lb">ממוצע לפעולה</span><b>${fmt(d.length ? tot / d.length : 0)}</b><small class="mut" style="display:block;font-size:11px">קודם ${fmt(pd.length ? pt / pd.length : 0)}</small></div>
        </div>
        ${topShift && Math.abs(topShift[1]) > 50 ? `<div class="hl-box"><div style="display:flex;align-items:center;gap:8px;min-width:0"><span style="font-size:18px">${ico(topShift[0])}</span><div style="min-width:0"><small class="mut" style="display:block;font-size:11px">השינוי הבולט בקטגוריות</small><b style="font-size:13.5px">${esc(topShift[0])}</b></div></div><b class="${topShift[1] > 0 ? 'neg' : 'pos'}" style="font-size:14px;white-space:nowrap">${topShift[1] > 0 ? '+' : '-'}${fmt(Math.abs(topShift[1]))}</b></div>` : ''}
      </div>
    </div>`;
  } else {
    const byYr = {};
    d.forEach(e => { const y = Math.floor(e.ym / 100); (byYr[y] = byYr[y] || { t: 0, ms: new Set() }).t += e.a; byYr[y].ms.add(e.ym) });
    const yArr = Object.entries(byYr).sort((a, b) => +b[0] - +a[0]), mxY = Math.max(...yArr.map(x => x[1].t), 1);
    slide3 = `<div class="card sl">
      <div><h2>השוואה לפי שנים</h2><span class="lb">התפלגות סך ההוצאות וממוצע חודשי בכל שנה</span></div>
      <div style="margin:auto 0">${yArr.map(([y, v], idx) => `<div style="padding-top:10px"><div class="row" style="padding:0"><b>${y} <small class="mut">(${v.ms.size} חוד׳)</small></b><b>${fmt(v.t)}</b></div><div class="row s mut" style="padding:0"><span>ממוצע ${fmt(v.t / (v.ms.size || 1))}/חודש</span><span>${Math.round(v.t / (tot || 1) * 100)}%</span></div><div class="bar" style="margin:4px 0 0"><i style="width:${(v.t / mxY * 100).toFixed(1)}%;background:${COL[idx % 8]}"></i></div></div>`).join('') || '<p class="mut">אין נתונים.</p>'}</div>
      <div class="hl-box"><span class="mut" style="font-size:12.5px">סה״כ ${all.length} חודשי תיעוד</span><b>${fmt(tot / nmo)} / חודש</b></div>
    </div>`;
  }

  const bigSum = T(big, 'a'), mxB = big[0] ? big[0].a : 1;
  const slide4 = `<div class="card sl">
    <div><h2>ההוצאות הגדולות בטווח</h2><span class="lb">5 הפעולות הגבוהות ביותר בתקופה הנבחרת</span></div>
    <div style="margin:auto 0">${big.map((e, idx) => {
    const ek = expKey(e), ex = isExcl(e);
    return `<div class="big-row">
        <div class="row" style="padding:0;gap:8px">
          <div style="display:flex;align-items:center;gap:9px;flex:1;min-width:0">
            <span class="ci" style="width:34px;height:34px;font-size:16px;border-radius:11px;background:${COL[idx % 8]}1c">${ico(e.c)}</span>
            <div style="min-width:0"><b style="display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.t)}</b><small class="mut" style="font-size:11.5px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.c)} · ${ymLb(e.ym)}</small></div>
          </div>
          <div class="it-r"><button class="ex-btn ${ex ? 'on' : ''}" data-ex="${encodeURIComponent(ek)}" data-se="${e.sheetExcl ? 1 : 0}">${ex ? (e.sheetExcl ? 'חריג (אקסל)' : 'חריג ✓') : 'חד-פעמי'}</button><b>${fmt(e.a)}</b></div>
        </div>
        <div class="bar" style="height:4px;margin:6px 0 0"><i style="width:${(e.a / mxB * 100).toFixed(1)}%;background:${COL[idx % 8]}"></i></div>
      </div>`;
  }).join('') || '<p class="mut">אין נתונים.</p>'}</div>
    ${big.length ? `<div class="hl-box"><span class="mut" style="font-size:12px">5 הגדולות מהוות ${Math.round(bigSum / (tot || 1) * 100)}% מהטווח</span><b>${fmt(bigSum)}</b></div>` : ''}
  </div>`;

  return `<div class="card sl"><div><h2>מובילים בטווח</h2><span class="lb">הסעיפים עם ההוצאה הגבוהה ביותר</span></div><div style="margin:auto 0">${top.map(([r, v], j) => `<div style="padding-top:8px"><div class="row" style="padding:0"><span>${R == 'c' ? ico(r) + ' ' : ''}${esc(r)}</span><b>${fmt(v.t)}</b></div><div class="row s mut" style="padding:0"><span>ממוצע ${fmt(v.t / nmo)} לחודש</span><span>${Math.round(v.t / (tot || 1) * 100)}%</span></div><div class="bar" style="margin:4px 0 0"><i style="width:${v.t / ((top[0] && top[0][1].t) || 1) * 100}%;background:${COL[j]}"></i></div></div>`).join('') || '<p class="mut">אין נתונים.</p>'}</div></div>${slide3}${slide4}`;
}

function donut(cs, tot) {
  if (!tot) return `<div class="card sl"><h2>לאן הלך הכסף</h2><p class="mut">אין הוצאות בחודש הזה.</p></div>`;
  const rest = cs.slice(6).reduce((s, x) => s + x[1], 0), seg = [...cs.slice(0, 6).map(([c, v], k) => [c, v, COL[k]]), ...(rest ? [['אחר', rest, '#94a3b8']] : [])];
  const R = 56, C = 2 * Math.PI * R, gap = seg.length > 1 ? 2.2 : 0; let off = 0;
  const sel = seg.find(s => s[0] === S.dnSel) || null;
  const arcs = seg.map(([c, v, col]) => {
    const len = Math.max((v / tot) * C - gap, 1), curOff = off; off += (v / tot) * C;
    const act = sel && sel[0] === c, dim = sel && !act;
    return `<circle class="seg ${act ? 'act' : dim ? 'dim' : ''}" cx="80" cy="80" r="${R}" stroke="${col}" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-curOff).toFixed(2)}" data-dn="${encodeURIComponent(c)}"/>`;
  }).join('');
  return `<div class="card sl"><div class="row" style="padding:0"><h2>לאן הלך הכסף</h2>${sel ? `<button class="chip2" data-dn="" style="padding:3px 10px;font-size:11.5px">איפוס ✕</button>` : `<small class="mut">לחץ לפירוט</small>`}</div><div class="dn"><div class="donut-wrap"><svg viewBox="0 0 160 160">${arcs}</svg><div class="donut-center" data-dn="">${sel ? `<span>${ico(sel[0])} ${esc(sel[0])}</span><b>${fmt(sel[1])}</b><small>${Math.round(sel[1] / tot * 100)}%</small>` : `<span>סה״כ</span><b>${fmt(tot)}</b>`}</div></div>
  <div class="lg">${seg.map(([c, v, col]) => { const act = sel && sel[0] === c, dim = sel && !act; return `<div class="lg-row ${act ? 'act' : dim ? 'dim' : ''}" data-dn="${encodeURIComponent(c)}"><span><i class="dot" style="background:${col}"></i>${esc(c)}</span><b>${Math.round(v / tot * 100)}%</b></div>` }).join('')}</div></div></div>`;
}

function fev(f, get, getSheet) {
  const T = String(f || '').replace(/^=/, '').match(/"[^"]*"|(?:'[^']*'|[A-Za-z0-9_.\u0590-\u05FF]+)?!\$?[A-Z]{1,3}\$?\d*(?::\$?[A-Z]{1,3}\$?\d*)?|\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?|(?:\d+\.?\d*|\.\d+)%?|[A-Z][A-Z0-9._]*(?=\()|\bTRUE\b|\bFALSE\b|<=|>=|<>|[-+*\/^(),<>=&]/gi) || [];
  let i = 0;
  const cn = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const cc = s => s.split('').reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
  const readCell = (sh, addr) => {
    if (sh && typeof getSheet === 'function') return getSheet(sh, addr);
    return get(addr);
  };
  const ref = tok => {
    let sh = null, body = tok;
    const bang = tok.indexOf('!');
    if (bang >= 0) {
      sh = tok.slice(0, bang).replace(/^'|'$/g, '');
      body = tok.slice(bang + 1);
    }
    const [a, b] = body.replace(/\$/g, '').toUpperCase().split(':');
    const p = x => {
      const mc = x.match(/[A-Z]+/), mr = x.match(/\d+/);
      return [mc ? cc(mc[0]) : 1, mr ? +mr[0] : 0];
    };
    if (!b) return readCell(sh, a);
    let [c1, r1] = p(a), [c2, r2] = p(b);
    if (r1 === 0) r1 = 1;
    if (r2 === 0) r2 = 500;
    if (r2 - r1 > 1000) r2 = r1 + 1000;
    if (c2 - c1 > 100) c2 = c1 + 100;
    const rows = [];
    for (let r = r1; r <= r2; r++) {
      const row = [];
      for (let c = c1; c <= c2; c++) row.push(readCell(sh, cn(c) + r));
      rows.push(row);
    }
    rows._is2d = true;
    return rows;
  };
  const flatVals = v => {
    if (Array.isArray(v)) {
      const out = [];
      for (const x of v) { if (Array.isArray(x)) out.push(...x); else out.push(x); }
      return out;
    }
    return [v];
  };
  const toNum = x => (typeof x === 'number' ? (Number.isFinite(x) ? x : 0) : typeof x === 'boolean' ? +x : (+String(x || '').replace(/,/g, '').trim() || 0));
  const matchCrit = (val, crit) => {
    if (typeof crit === 'number' || typeof crit === 'boolean') return val === crit || (typeof val === 'number' && val === +crit);
    const cs = String(crit ?? '').trim();
    const m = cs.match(/^(<=|>=|<>|<|>|=)(.*)$/);
    if (m) {
      const op = m[1], rhsRaw = m[2].trim(), rhsNum = parseFloat(rhsRaw), lhsNum = typeof val === 'number' ? val : parseFloat(String(val ?? '').trim());
      const useNum = rhsRaw !== '' && !isNaN(rhsNum) && !isNaN(lhsNum);
      const a = useNum ? lhsNum : String(val ?? '').toLowerCase();
      const b = useNum ? rhsNum : rhsRaw.toLowerCase();
      return op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : op === '>=' ? a >= b : op === '=' ? a === b : a !== b;
    }
    if (cs.includes('*') || cs.includes('?')) {
      const rx = new RegExp('^' + cs.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
      return rx.test(String(val ?? ''));
    }
    if (cs !== '' && !isNaN(+cs) && typeof val === 'number') return val === +cs;
    return String(val ?? '').trim().toLowerCase() === cs.toLowerCase();
  };
  const toSer = d => Math.round((d.getTime() - Date.UTC(1899, 11, 30)) / 864e5);
  const fromSer = v => {
    const n = toNum(v);
    return new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 864e5);
  };
  let E, C, A, M, P, U, V;
  E = () => { const a = C(), o = T[i]; if (['<', '<=', '>', '>=', '=', '<>'].includes(o)) { i++; const b = C(); return o == '<' ? a < b : o == '<=' ? a <= b : o == '>' ? a > b : o == '>=' ? a >= b : o == '=' ? a == b : a != b; } return a; };
  C = () => { let a = A(); while (T[i] == '&') { i++; a = String(a ?? '') + String(A() ?? ''); } return a; };
  A = () => { let a = M(); while (T[i] == '+' || T[i] == '-') { const o = T[i++], b = M(); a = o == '+' ? toNum(a) + toNum(b) : toNum(a) - toNum(b); } return a; };
  M = () => { let a = P(); while (T[i] == '*' || T[i] == '/') { const o = T[i++], b = P(); a = o == '*' ? toNum(a) * toNum(b) : (toNum(b) ? toNum(a) / toNum(b) : 0); } return a; };
  P = () => { let a = U(); while (T[i] == '^') { i++; a = Math.pow(toNum(a), toNum(U())); } return a; };
  U = () => T[i] == '-' ? (i++, -toNum(U())) : T[i] == '+' ? (i++, +toNum(U())) : V();
  V = () => {
    const t = T[i++]; if (!t) return 0; if (t == '(') { const v = E(); if (T[i] == ')') i++; return v; }
    if (t.startsWith('"')) return t.slice(1, -1);
    if (/^(?:TRUE|FALSE)$/i.test(t)) return t.toUpperCase() === 'TRUE';
    if (/^\d|^\./.test(t)) return t.endsWith('%') ? parseFloat(t) / 100 : parseFloat(t);
    if (T[i] == '(' && /^[A-Z][A-Z0-9._]*$/i.test(t)) {
      i++; const args = []; if (T[i] && T[i] != ')') { do { if (T[i] == ',' || T[i] == ';') i++; args.push(E()); } while (T[i] == ',' || T[i] == ';'); } if (T[i] == ')') i++;
      const n = t.toUpperCase(), fl = args.flatMap(flatVals).map(toNum);
      if (n == 'SUM') return fl.reduce((s, x) => s + x, 0);
      if (n == 'AVERAGE') return fl.length ? fl.reduce((s, x) => s + x, 0) / fl.length : 0;
      if (n == 'MAX') return fl.length ? Math.max(...fl) : 0;
      if (n == 'MIN') return fl.length ? Math.min(...fl) : 0;
      if (n == 'IF') return args[0] ? args[1] : (args[2] ?? 0);
      if (n == 'IFS') { for (let j = 0; j < args.length - 1; j += 2) if (args[j]) return args[j + 1]; return 0; }
      if (n == 'AND') return args.flatMap(flatVals).every(Boolean);
      if (n == 'OR') return args.flatMap(flatVals).some(Boolean);
      if (n == 'NOT') return !args[0];
      if (n == 'XOR') return args.flatMap(flatVals).filter(Boolean).length % 2 === 1;
      if (n == 'IFERROR' || n == 'IFNA') return (args[0] !== undefined && args[0] !== null && args[0] !== '' && !(typeof args[0] === 'number' && !Number.isFinite(args[0]))) ? args[0] : (args[1] ?? 0);
      if (n == 'CHOOSE') { const idx = Math.trunc(toNum(args[0])); return (idx >= 1 && idx < args.length) ? args[idx] : 0; }
      if (n == 'ABS') return Math.abs(toNum(args[0]));
      if (n == 'INT') return Math.floor(toNum(args[0]));
      if (n == 'TRUNC') return Math.trunc(toNum(args[0]));
      if (n == 'SIGN') return Math.sign(toNum(args[0]));
      if (n == 'VALUE') return toNum(args[0]);
      if (n == 'ROUND') { const v = toNum(args[0]), f10 = Math.pow(10, toNum(args[1])); return (v < 0 ? -1 : 1) * Math.round(Math.abs(v) * f10) / f10; }
      if (n == 'ROUNDUP') { const v = toNum(args[0]), f10 = Math.pow(10, toNum(args[1])); return (v < 0 ? -1 : 1) * Math.ceil(Math.abs(v) * f10) / f10; }
      if (n == 'ROUNDDOWN') { const v = toNum(args[0]), f10 = Math.pow(10, toNum(args[1])); return (v < 0 ? -1 : 1) * Math.floor(Math.abs(v) * f10) / f10; }
      if (n == 'FLOOR' || n == 'FLOOR.MATH') { const v = toNum(args[0]), s = toNum(args[1]) || 1; return s ? Math.floor(v / s) * s : 0; }
      if (n == 'CEILING' || n == 'CEILING.MATH') { const v = toNum(args[0]), s = toNum(args[1]) || 1; return s ? Math.ceil(v / s) * s : 0; }
      if (n == 'MOD') { const a = toNum(args[0]), b = toNum(args[1]); return b ? a - b * Math.floor(a / b) : 0; }
      if (n == 'POWER') return Math.pow(toNum(args[0]), toNum(args[1]));
      if (n == 'SQRT') return Math.sqrt(Math.max(0, toNum(args[0])));
      if (n == 'SUMPRODUCT') { const arrs = args.map(flatVals), len = arrs[0] ? arrs[0].length : 0; let s = 0; for (let k = 0; k < len; k++) s += arrs.reduce((p, a) => p * toNum(a[k]), 1); return s; }
      if (n == 'COUNT') return args.flatMap(flatVals).filter(x => typeof x === 'number' && Number.isFinite(x)).length;
      if (n == 'COUNTA') return args.flatMap(flatVals).filter(x => x !== '' && x !== null && x !== undefined).length;
      if (n == 'ISBLANK') return args[0] === '' || args[0] === null || args[0] === undefined;
      if (n == 'ISNUMBER') return typeof args[0] === 'number' && Number.isFinite(args[0]);
      if (n == 'SUMIF') {
        const rng = flatVals(args[0]), crit = args[1], srng = args.length >= 3 ? flatVals(args[2]) : rng;
        let s = 0;
        for (let k = 0; k < rng.length; k++) if (matchCrit(rng[k], crit)) s += toNum(srng[k]);
        return s;
      }
      if (n == 'AVERAGEIF') {
        const rng = flatVals(args[0]), crit = args[1], arng = args.length >= 3 ? flatVals(args[2]) : rng;
        let s = 0, cnt = 0;
        for (let k = 0; k < rng.length; k++) if (matchCrit(rng[k], crit)) { s += toNum(arng[k]); cnt++; }
        return cnt ? s / cnt : 0;
      }
      if (n == 'COUNTIF') {
        const rng = flatVals(args[0]), crit = args[1];
        let cnt = 0;
        for (let k = 0; k < rng.length; k++) if (matchCrit(rng[k], crit)) cnt++;
        return cnt;
      }
      if (n == 'SUMIFS') {
        const srng = flatVals(args[0]);
        let s = 0;
        for (let k = 0; k < srng.length; k++) {
          let ok = true;
          for (let j = 1; j < args.length - 1; j += 2) {
            const cr = flatVals(args[j]);
            if (!matchCrit(cr[k], args[j + 1])) { ok = false; break; }
          }
          if (ok) s += toNum(srng[k]);
        }
        return s;
      }
      if (n == 'COUNTIFS') {
        const len = args.length >= 2 ? flatVals(args[0]).length : 0;
        let cnt = 0;
        for (let k = 0; k < len; k++) {
          let ok = true;
          for (let j = 0; j < args.length - 1; j += 2) {
            const cr = flatVals(args[j]);
            if (!matchCrit(cr[k], args[j + 1])) { ok = false; break; }
          }
          if (ok) cnt++;
        }
        return cnt;
      }
      if (n == 'VLOOKUP') {
        const key = args[0], tbl = Array.isArray(args[1]) && args[1]._is2d ? args[1] : [flatVals(args[1])], colIdx = Math.trunc(toNum(args[2])) - 1, approx = args.length >= 4 ? !!args[3] : true;
        if (colIdx < 0) return 0;
        if (!approx) {
          for (const r of tbl) if (matchCrit(r[0], key)) return r[colIdx] ?? 0;
          return 0;
        }
        let best = 0;
        for (const r of tbl) if (r[0] !== '' && r[0] !== null && r[0] !== undefined && r[0] <= key) best = r[colIdx] ?? 0;
        return best;
      }
      if (n == 'HLOOKUP') {
        const key = args[0], tbl = Array.isArray(args[1]) && args[1]._is2d ? args[1] : [flatVals(args[1])], rowIdx = Math.trunc(toNum(args[2])) - 1;
        if (rowIdx < 0 || !tbl[0] || !tbl[rowIdx]) return 0;
        for (let c = 0; c < tbl[0].length; c++) if (matchCrit(tbl[0][c], key)) return tbl[rowIdx][c] ?? 0;
        return 0;
      }
      if (n == 'MATCH') {
        const key = args[0], arr = flatVals(args[1]), tp = args.length >= 3 ? toNum(args[2]) : 1;
        if (tp === 0) {
          for (let k = 0; k < arr.length; k++) if (matchCrit(arr[k], key)) return k + 1;
          return 0;
        }
        let best = 0;
        for (let k = 0; k < arr.length; k++) if (arr[k] !== '' && arr[k] !== null && (tp > 0 ? arr[k] <= key : arr[k] >= key)) best = k + 1;
        return best;
      }
      if (n == 'INDEX') {
        const arr = args[0], r = Math.trunc(toNum(args[1])) - 1, c = args.length >= 3 ? Math.trunc(toNum(args[2])) - 1 : 0;
        if (Array.isArray(arr) && arr._is2d) return (arr[r] && arr[r][c] !== undefined) ? arr[r][c] : 0;
        const flA = flatVals(arr);
        return flA[r >= 0 ? r : 0] ?? 0;
      }
      if (n == 'XLOOKUP') {
        const key = args[0], lArr = flatVals(args[1]), rArr = flatVals(args[2]), fb = args.length >= 4 ? args[3] : 0;
        for (let k = 0; k < lArr.length; k++) if (matchCrit(lArr[k], key)) return rArr[k] ?? fb;
        return fb;
      }
      if (n == 'DATE') {
        const d = new Date(Date.UTC(Math.trunc(toNum(args[0])), Math.trunc(toNum(args[1])) - 1, Math.trunc(toNum(args[2]))));
        return toSer(d);
      }
      if (n == 'TODAY') { const now = new Date(); return toSer(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))); }
      if (n == 'YEAR') return fromSer(args[0]).getUTCFullYear();
      if (n == 'MONTH') return fromSer(args[0]).getUTCMonth() + 1;
      if (n == 'DAY') return fromSer(args[0]).getUTCDate();
      if (n == 'EDATE') {
        const d = fromSer(args[0]), m = Math.trunc(toNum(args[1]));
        return toSer(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m, d.getUTCDate())));
      }
      if (n == 'EOMONTH') {
        const d = fromSer(args[0]), m = Math.trunc(toNum(args[1]));
        return toSer(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m + 1, 0)));
      }
      return 0;
    }
    return (t.includes(':') || t.includes('!')) ? ref(t) : get(t.replace(/\$/g, '').toUpperCase());
  };
  return E();
}
function extractExtra(wb) {
  const bud = {}, sal = {};
  const bs = wb.Sheets['תקציב'];
  if (bs) XLSX.utils.sheet_to_json(bs, { header: 1, raw: true }).forEach(r => {
    if (r && r[0] && typeof r[1] == 'number') bud[String(r[0]).trim()] = r[1];
  });
  const ws = wb.Sheets['ראשי'] || wb.Sheets[wb.SheetNames[0]];
  if (ws) {
    for (let r = 35; r <= 95; r++) for (const l of 'KLMNOPQR') {
      const x = ws[l + r];
      if (x) sal[l + r] = { v: x.v, f: x.f };
    }
    const colN = s => s.split('').reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
    const colS = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26) } return s };
    const queue = Object.keys(sal), seen = new Set(queue);
    while (queue.length) {
      const k = queue.shift(), cell = sal[k];
      if (!cell || !cell.f) continue;
      const refs = String(cell.f).match(/(?:(?:'[^']*'|[A-Za-z0-9_.\u0590-\u05FF]+)!)?\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?/gi) || [];
      for (const rf of refs) {
        if (rf.includes('!')) continue;
        const [p1, p2] = rf.replace(/\$/g, '').toUpperCase().split(':');
        const m1 = p1.match(/^([A-Z]+)(\d+)$/), m2 = p2 ? p2.match(/^([A-Z]+)(\d+)$/) : m1;
        if (!m1 || !m2) continue;
        const c1 = colN(m1[1]), r1 = +m1[2], c2 = colN(m2[1]), r2 = +m2[2];
        if (c2 < c1 || r2 < r1 || (c2 - c1 + 1) * (r2 - r1 + 1) > 500) continue;
        for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
          const addr = colS(c) + r;
          if (!seen.has(addr)) {
            seen.add(addr);
            const x = ws[addr];
            if (x) { sal[addr] = { v: x.v, f: x.f }; queue.push(addr); }
          }
        }
      }
    }
  }
  return { bud, sal };
}
function parseExtra(wb) {
  const ex = extractExtra(wb);
  S.bud = ex.bud;
  S.sal = ex.sal;
}

let sv = null, salDriveMeta = null, salPushTimer = 0, salSyncBusy = false, salPendingPush = false;

function saveSalTplLocal() {
  if (!S.sal || !Object.keys(S.sal).length) return;
  ls(SAL_TPL_KEY, JSON.stringify(S.sal));
  if (S.salAt) ls(SAL_TPL_AT_KEY, String(S.salAt));
}
function saveSalSvLocal(markPush = false) {
  if (sv) ls(SAL_SV_KEY, JSON.stringify(sv));
  if (markPush) { salPendingPush = true; ls(SAL_DIRTY_PUSH_KEY, '1') }
}
function loadSalLocal() {
  try {
    const tpl = JSON.parse(ls(SAL_TPL_KEY));
    if (tpl && typeof tpl === 'object' && Object.keys(tpl).length) {
      S.sal = tpl;
      S.salAt = +ls(SAL_TPL_AT_KEY) || 0;
    }
  } catch (e) { }
  try {
    const savedSv = JSON.parse(ls(SAL_SV_KEY));
    if (savedSv && typeof savedSv === 'object' && Array.isArray(savedSv.c)) sv = savedSv;
  } catch (e) { }
  try { salDriveMeta = JSON.parse(ls(SAL_META_KEY)) } catch (e) { }
  salPendingPush = ls(SAL_DIRTY_PUSH_KEY) === '1';
}

function salCalc(ov) {
  const C = S.sal || {}, m = {}, vis = new Set(),
    get = a => {
      if (a in ov) return ov[a];
      if (a in m) return m[a];
      if (vis.has(a)) return 0;
      const c = C[a];
      if (!c) return 0;
      vis.add(a);
      const res = c.f ? fev(c.f, get) : (typeof c.v == 'number' ? c.v : num(c.v));
      m[a] = typeof res === 'number' && Number.isFinite(res) ? res : (typeof res === 'boolean' ? +res : 0);
      vis.delete(a);
      return m[a];
    };
  return get;
}

function mapSalCells(C) {
  if (!C || typeof C !== 'object') return null;
  if (C.B4 && C.A8 && C.B34 && C.B40) {
    const shMain = [8, 9, 10, 11, 12, 13, 14]
      .map(r => ({ n: String((C['A' + r] && C['A' + r].v) || '').trim(), cA: 'B' + r, rA: 'D' + r, tA: 'E' + r, grp: 'shift' }))
      .filter(s => s.n);
    const exItems = [19, 20, 21]
      .map(r => ({ n: String((C['A' + r] && C['A' + r].v) || '').trim(), cA: 'B' + r, rA: 'D' + r, tA: 'E' + r, grp: 'ex' }))
      .filter(s => s.n);
    const ad = [26, 27, 28, 29]
      .map(r => ({ n: String((C['A' + r] && C['A' + r].v) || '').trim(), a: 'B' + r }))
      .filter(x => x.n);
    const ded = [35, 36, 37, 38, 39]
      .map(r => ({ n: String((C['A' + r] && C['A' + r].v) || '').trim(), a: 'B' + r, abs: true }))
      .filter(x => x.n);
    return {
      layout: 'vert2026',
      wage: 'B4',
      sh: [...shMain, ...exItems],
      mainCount: shMain.length,
      exCount: exItems.length,
      shiftTot: 'E15',
      exTot: 'E22',
      ad,
      addTot: 'B30',
      ded,
      gross: 'B34',
      net: 'B40'
    };
  }
  // Dynamic vertical layout detection (if rows shifted in Drive)
  const keysA = Object.keys(C).filter(k => /^[A-E]\d+$/.test(k))
    .sort((a, b) => (+a.slice(1) - +b.slice(1)) || a[0].localeCompare(b[0]));
  const txtOf = k => String((C[k] && C[k].v) ?? '').trim();
  const findRowA = (rx, minR = 1) => {
    const k = keysA.find(a => a[0] === 'A' && +a.slice(1) >= minR && rx.test(txtOf(a)));
    return k ? +k.slice(1) : 0;
  };
  const wageHdr = keysA.find(a => /שכר לשעה/.test(txtOf(a)));
  const rShiftStart = findRowA(/משמרת בוקר/) || (findRowA(/סוג משמרת/) ? findRowA(/סוג משמרת/) + 1 : 0);
  const rGross = findRowA(/שכר ברוטו|^ברוטו/);
  const rNet = findRowA(/שכר נטו|נטו לתשלום/, rGross || 1);
  if (rShiftStart && rGross && rNet) {
    const wCol = wageHdr ? wageHdr[0] : 'B', wRow = wageHdr ? +wageHdr.slice(1) : 3;
    const wage = C[wCol + (wRow + 1)] ? (wCol + (wRow + 1)) : (wageHdr ? wCol + (wRow + 1) : 'B4');
    const rShiftEnd = findRowA(/סה["״]?כ משמרות/, rShiftStart) || (rShiftStart + 7);
    const shMain = [];
    for (let r = rShiftStart; r < rShiftEnd; r++) {
      const nm = txtOf('A' + r);
      if (nm) shMain.push({ n: nm, cA: 'B' + r, rA: 'D' + r, tA: 'E' + r, grp: 'shift' });
    }
    const rExHdr = findRowA(/סוג כוננות/, rShiftEnd);
    const rExEnd = rExHdr ? (findRowA(/סה["״]?כ כוננ/, rExHdr + 1) || (rExHdr + 4)) : 0;
    const exItems = [];
    if (rExHdr) {
      for (let r = rExHdr + 1; r < rExEnd; r++) {
        const nm = txtOf('A' + r);
        if (nm) exItems.push({ n: nm, cA: 'B' + r, rA: 'D' + r, tA: 'E' + r, grp: 'ex' });
      }
    }
    const rAdHdr = findRowA(/רכיב תוספת/, rExEnd || rShiftEnd);
    const rAdEnd = rAdHdr ? (findRowA(/סה["״]?כ תוספ/, rAdHdr + 1) || (rAdHdr + 5)) : 0;
    const ad = [];
    if (rAdHdr) {
      for (let r = rAdHdr + 1; r < rAdEnd; r++) {
        const nm = txtOf('A' + r);
        if (nm) ad.push({ n: nm, a: 'B' + r });
      }
    }
    const ded = [];
    for (let r = rGross + 1; r < rNet; r++) {
      const nm = txtOf('A' + r);
      if (nm) ded.push({ n: nm, a: 'B' + r, abs: true });
    }
    if (shMain.length) {
      return {
        layout: 'vert2026',
        wage,
        sh: [...shMain, ...exItems],
        mainCount: shMain.length,
        exCount: exItems.length,
        shiftTot: 'E' + rShiftEnd,
        exTot: rExEnd ? 'E' + rExEnd : '',
        ad,
        addTot: rAdEnd ? 'B' + rAdEnd : '',
        ded,
        gross: 'B' + rGross,
        net: 'B' + rNet
      };
    }
  }
  const L = 'KLMNOPQR';
  const keys = Object.keys(C).filter(a => /^[K-R]\d+$/.test(a) && +a.slice(1) >= 35 && +a.slice(1) <= 95)
    .sort((a, b) => (+a.slice(1) - +b.slice(1)) || (L.indexOf(a[0]) - L.indexOf(b[0])));
  const f = (t, minR = 0) => keys.find(a => +a.slice(1) >= minR && String(C[a].v || '').includes(t)),
    a1 = f('משמרת בוקר'), aw = f('שכר לשעה'), a2 = f('הסכמי שכר', a1 ? +a1.slice(1) + 1 : 0), a3 = f('ברוטו', a2 ? +a2.slice(1) + 1 : 0);
  if (!a1 || !aw || !a2 || !a3) return null;
  const r1 = +a1.slice(1), r2 = +a2.slice(1), r3 = +a3.slice(1),
    wa = L.slice(L.indexOf(aw[0]) + 1).split('').map(c => c + aw.slice(1)).find(a => C[a] && (typeof C[a].v == 'number' || C[a].f)),
    nm = (c, r) => String(C[c + r] && C[c + r].v || '').trim();
  if (!wa) return null;
  const i1Start = L.indexOf(a1[0]),
    totCol1 = L.slice(i1Start + 1).split('').find(c => /סה["״]?כ/.test(nm(c, r1))) || '',
    shCols = totCol1 ? L.slice(i1Start, L.indexOf(totCol1)) : L.slice(i1Start, -1),
    shMain = shCols.split('').map(c => ({ n: nm(c, r1), cA: c + (r1 + 1), rA: c + (r1 + 2), tA: c + (r1 + 3), grp: 'shift' })).filter(s => s.n),
    shiftTot = (totCol1 || L[L.indexOf(shCols.slice(-1)) + 1] || 'R') + (r1 + 3);
  const i2Start = L.indexOf(a2[0]),
    exCols = i2Start > i1Start ? L.slice(i1Start, i2Start) : '',
    exItems = exCols.split('').map(c => ({ n: nm(c, r2), cA: c + (r2 + 1), rA: c + (r2 + 2), tA: c + (r2 + 3), grp: 'ex' })).filter(s => s.n),
    totCol2 = L.slice(i2Start + 1).split('').find(c => /סה["״]?כ/.test(nm(c, r2))) || '',
    adCols = totCol2 ? L.slice(i2Start, L.indexOf(totCol2)) : L.slice(i2Start, -1),
    ad = adCols.split('').map(c => ({ n: nm(c, r2), a: c + (r2 + 1) })).filter(x => x.n),
    addTot = (totCol2 || L[L.indexOf(adCols.slice(-1)) + 1] || 'R') + (r2 + 1);
  const i3Start = L.indexOf(a3[0]),
    netCol = L.slice(i3Start + 1).split('').find(c => nm(c, r3).includes('נטו')) || L[L.length - 1],
    dedCols = L.slice(i3Start + 1, L.indexOf(netCol)),
    ded = dedCols.split('').map(c => ({ n: nm(c, r3), a: c + (r3 + 1) })).filter(x => x.n);
  return {
    wage: wa,
    sh: [...shMain, ...exItems],
    mainCount: shMain.length,
    exCount: exItems.length,
    shiftTot,
    ad,
    addTot,
    ded,
    gross: a3[0] + (r3 + 1),
    net: netCol + (r3 + 1)
  };
}
function ensureVert2026Formulas(C, M) {
  if (!C || !M || M.layout !== 'vert2026') return;
  const hasVal = k => C[k] && (C[k].f || (typeof C[k].v === 'number' && Number.isFinite(C[k].v) && C[k].v !== 0));
  if (!hasVal(M.wage)) C[M.wage] = { v: 70.61 };
  const wageNum = C[M.wage].f ? 0 : num(C[M.wage].v);
  if (typeof C[M.wage].v === 'string' && wageNum > 0) C[M.wage].v = wageNum;
  if (!hasVal('D4')) C['D4'] = { v: 58 };
  if (!hasVal('E4')) C['E4'] = { v: 665.5 };
  const mainMult = [
    `IF(SUM(${M.sh[0]?.cA || 'B8'}:${M.sh[Math.max(0, M.mainCount - 1)]?.cA || 'B14'})+${M.sh[M.mainCount]?.cA ? 'B22' : '0'}>=6,8.4,8)`,
    '10.8', '12',
    `IF(SUM(${M.sh[0]?.cA || 'B8'}:${M.sh[Math.max(0, M.mainCount - 1)]?.cA || 'B14'})+${M.sh[M.mainCount]?.cA ? 'B22' : '0'}>=6,8.8,8)`,
    '13.6', '16', '15'
  ];
  const exMult = ['8*(2/3)', '8*(6/7)', '14'];
  M.sh.forEach((s, idx) => {
    const r = +(s.cA.match(/\d+/) || [0])[0];
    if (!r) return;
    if (!C[s.cA]) C[s.cA] = { v: 0 };
    const cCol = 'C' + r;
    if (!hasVal(cCol)) {
      const f = idx < M.mainCount ? (mainMult[idx] || '8') : (exMult[idx - M.mainCount] || '8');
      C[cCol] = { f };
    }
    if (!hasVal(s.rA)) C[s.rA] = { f: `$${M.wage[0]}$${M.wage.slice(1)}*${cCol}` };
    if (!hasVal(s.tA)) C[s.tA] = { f: `${s.cA}*${s.rA}` };
  });
  if (M.mainCount > 0 && M.shiftTot) {
    const r0 = M.sh[0].cA.slice(1), r1 = M.sh[M.mainCount - 1].cA.slice(1);
    const bTot = 'B' + M.shiftTot.slice(1);
    if (!hasVal(bTot)) C[bTot] = { f: `SUM(B${r0}:B${r1})` };
    if (!hasVal(M.shiftTot)) C[M.shiftTot] = { f: `SUM(E${r0}:E${r1})` };
  }
  if (M.exCount > 0 && M.exTot) {
    const r0 = M.sh[M.mainCount].cA.slice(1), r1 = M.sh[M.sh.length - 1].cA.slice(1);
    const bTot = 'B' + M.exTot.slice(1);
    if (!hasVal(bTot)) C[bTot] = { f: `SUM(B${r0}:B${r1})` };
    if (!hasVal(M.exTot)) C[M.exTot] = { f: `SUM(E${r0}:E${r1})` };
  }
  if (M.ad.length && M.addTot) {
    const r0 = M.ad[0].a.slice(1), r1 = M.ad[M.ad.length - 1].a.slice(1);
    if (!hasVal(M.addTot)) C[M.addTot] = { f: `SUM(B${r0}:B${r1})` };
  }
  if (M.gross && !hasVal(M.gross)) {
    const parts = [M.shiftTot, M.exTot, M.addTot].filter(Boolean);
    if (parts.length) C[M.gross] = { f: parts.join('+') };
  }
  const gRef = M.gross || 'B34';
  const addRef = M.addTot || 'B30';
  const pensBaseAd = M.ad[0]?.a || 'B26';
  const gemelAds = M.ad.slice(1).map(x => x.a).join('+') || 'B27+B28+B29';
  const shCntRef = M.shiftTot ? 'B' + M.shiftTot.slice(1) : 'B15';
  const exCntRef = M.exTot ? 'B' + M.exTot.slice(1) : '0';
  const dedFormulas = [
    `-(${gRef}-${addRef}+${pensBaseAd})*0.07`,
    `-((${shCntRef}+${exCntRef})*8*$${M.wage[0]}$${M.wage.slice(1)})*0.025`,
    `-(${gemelAds})*0.05`,
    `=-MAX(0,IF(${gRef}<=7010,${gRef}*0.1,IF(${gRef}<=10060,701+(${gRef}-7010)*0.14,IF(${gRef}<=16150,1128+(${gRef}-10060)*0.2,2346+(${gRef}-16150)*0.31)))-$E$4-0.0245*(${gRef}-236))-IF(${gRef}<=7703,${gRef}*0.0427,328.92+(${gRef}-7703)*0.12)`.slice(1),
    '-$D$4'
  ];
  M.ded.forEach((d, idx) => {
    if (!hasVal(d.a) && dedFormulas[idx]) C[d.a] = { f: dedFormulas[idx] };
  });
  if (M.net && !hasVal(M.net)) {
    const lastDed = M.ded.length ? M.ded[M.ded.length - 1].a.slice(1) : gRef.slice(1);
    C[M.net] = { f: `SUM(${gRef}:B${lastDed})` };
  }
}
function salMap() {
  const M = mapSalCells(S.sal);
  if (M && M.layout === 'vert2026') ensureVert2026Formulas(S.sal, M);
  return M;
}
function getSalBaseInfo(M, base) {
  const w0 = +base(M.wage) || 0;
  const baseC = M.sh.map(s => +base(s.cA) || 0);
  return { w0, baseC, sig: w0 + '|' + baseC.join(',') };
}
function ensureSalSv(M, bi) {
  if (!sv || !Array.isArray(sv.c) || sv.c.length !== M.sh.length) {
    sv = { c: [...bi.baseC], w: bi.w0, baseSig: bi.sig, dirty: false, updatedAt: 0 };
    saveSalSvLocal(false);
    return;
  }
  sv.c = sv.c.map(x => Math.max(0, +x || 0));
  sv.w = +sv.w > 0 ? +sv.w : bi.w0;
}
function syncSalSvWithSheet() {
  const M = salMap(); if (!M) return;
  const base = salCalc({}), bi = getSalBaseInfo(M, base);
  if (!sv || !Array.isArray(sv.c) || sv.c.length !== M.sh.length || !sv.dirty) {
    sv = { c: [...bi.baseC], w: bi.w0, baseSig: bi.sig, dirty: false, updatedAt: (sv && +sv.updatedAt) || 0 };
    saveSalSvLocal(false);
  }
}
function commitSalSv(bi) {
  const sameW = Math.abs((+sv.w || 0) - bi.w0) < 0.001;
  const sameC = sv.c.length === bi.baseC.length && sv.c.every((v, idx) => v === bi.baseC[idx]);
  sv.baseSig = bi.sig;
  sv.dirty = !(sameW && sameC);
  sv.updatedAt = Date.now();
  saveSalSvLocal(true);
  scheduleSalBackup();
}
function calcSalNet() {
  try {
    const M = salMap(); if (!M) return 0;
    const base = salCalc({}), bi = getSalBaseInfo(M, base);
    ensureSalSv(M, bi);
    const ov = { [M.wage]: +sv.w || bi.w0 };
    M.sh.forEach((s, k) => ov[s.cA] = sv.c[k]);
    return +salCalc(ov)(M.net) || 0;
  } catch (e) { return 0 }
}

function scheduleSalBackup(delay = 1200) {
  clearTimeout(salPushTimer);
  salPushTimer = setTimeout(() => syncSalDrive('push'), delay);
}

async function resolveSalFileId(allowCreate) {
  if (salDriveMeta && salDriveMeta.fileId) return { id: salDriveMeta.fileId, created: false };
  const safeName = SAL_DRIVE_FILE.replace(/'/g, "\\'");
  const q = `name='${safeName}' and trashed=false`;
  const res = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/files?fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true&orderBy=' + encodeURIComponent('modifiedTime desc') + '&q=' + encodeURIComponent(q));
  if (!res.ok) return { id: '', created: false };
  const data = await res.json();
  if (Array.isArray(data.files) && data.files.length) {
    salDriveMeta = { fileId: data.files[0].id };
    ls(SAL_META_KEY, JSON.stringify(salDriveMeta));
    return { id: salDriveMeta.fileId, created: false };
  }
  if (!allowCreate) return { id: '', created: false };

  let parentId = (S.files && typeof S.files === 'object' && S.files.root) || '';
  if (!parentId) {
    try {
      const rootSafe = APP_CONFIG.receiptsRootFolder.replace(/'/g, "\\'");
      const rq = `name='${rootSafe}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
      const rRes = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/files?fields=files(id)&supportsAllDrives=true&includeItemsFromAllDrives=true&q=' + encodeURIComponent(rq));
      if (rRes.ok) {
        const rJson = await rRes.json();
        if (rJson.files && rJson.files[0]) parentId = rJson.files[0].id;
      }
    } catch (e) { }
  }

  const boundary = '-------myMoneySalBoundary' + Date.now();
  const meta = { name: SAL_DRIVE_FILE, mimeType: 'application/json' };
  if (parentId) meta.parents = [parentId];
  const initPayload = { version: 1, updatedAt: Date.now(), sal: S.sal || null, salAt: S.salAt || 0, sv: sv || null };
  const bodyBlob = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
    JSON.stringify(meta),
    `\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
    JSON.stringify(initPayload),
    `\r\n--${boundary}--`
  ], { type: `multipart/related; boundary=${boundary}` });

  const cRes = await driveFetchWithRetry('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id', {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: bodyBlob
  });
  if (!cRes.ok) return { id: '', created: false };
  const created = await cRes.json();
  if (created && created.id) {
    salDriveMeta = { fileId: created.id };
    ls(SAL_META_KEY, JSON.stringify(salDriveMeta));
    salPendingPush = false;
    ls(SAL_DIRTY_PUSH_KEY, null);
    return { id: created.id, created: true };
  }
  return { id: '', created: false };
}

async function syncSalDrive(mode = 'pull') {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (!token && ls('rt')) { const ok = await refresh(); if (!ok) return }
  if (!token) return;
  if (salSyncBusy) {
    if (mode === 'push') salPendingPush = true;
    return;
  }
  const hasLocalSal = !!(S.sal && Object.keys(S.sal).length);
  const wantWrite = mode === 'push' || salPendingPush || ls(SAL_DIRTY_PUSH_KEY) === '1';
  salSyncBusy = true;
  try {
    let resolved = await resolveSalFileId(wantWrite || hasLocalSal);
    if (!resolved.id || resolved.created) return;
    let fileId = resolved.id;

    let remote = null;
    const rRes = await driveFetchWithRetry(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`);
    if (rRes.status === 404) {
      salDriveMeta = null; ls(SAL_META_KEY, null);
      resolved = await resolveSalFileId(wantWrite || hasLocalSal);
      if (!resolved.id || resolved.created) return;
      fileId = resolved.id;
    } else if (rRes.ok) {
      const txt = await rRes.text();
      if (txt && txt.trim()) { try { remote = JSON.parse(txt) } catch (e) { } }
    }

    let uiChanged = false, needRemoteWrite = wantWrite;

    if (remote && typeof remote === 'object') {
      const remHasSal = remote.sal && typeof remote.sal === 'object' && Object.keys(remote.sal).length > 0;
      if (!hasLocalSal && remHasSal) {
        S.sal = remote.sal;
        S.salAt = +remote.salAt || Date.now();
        saveSalTplLocal();
        saveSnap();
        uiChanged = true;
      } else if (hasLocalSal && (!remHasSal || JSON.stringify(S.sal) !== JSON.stringify(remote.sal))) {
        if ((S.salAt || 0) >= (+remote.salAt || 0)) needRemoteWrite = true;
      }

      const locUpd = Number(sv && sv.updatedAt) || 0;
      const remUpd = Number(remote.sv && remote.sv.updatedAt) || 0;
      if (remote.sv && Array.isArray(remote.sv.c) && remUpd > locUpd) {
        sv = remote.sv;
        saveSalSvLocal(false);
        uiChanged = true;
      } else if (sv && locUpd > remUpd) {
        needRemoteWrite = true;
      }
    } else if (hasLocalSal || sv) {
      needRemoteWrite = true;
    }

    if (needRemoteWrite && (S.sal || sv)) {
      const payload = { version: 1, updatedAt: Date.now(), sal: S.sal || null, salAt: S.salAt || 0, sv: sv || null };
      const wRes = await driveFetchWithRetry(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&supportsAllDrives=true`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify(payload)
      });
      if (wRes.status === 404) { salDriveMeta = null; ls(SAL_META_KEY, null) }
      else if (wRes.ok) { salPendingPush = false; ls(SAL_DIRTY_PUSH_KEY, null) }
    }

    if (uiChanged && !$('nav').hidden && (S.tab === 'more' && (S.sub === 'sl' || !S.sub))) {
      draw(true);
    }
  } catch (e) { }
  finally {
    salSyncBusy = false;
    if (salPendingPush && navigator.onLine !== false) scheduleSalBackup(1500);
  }
}

function sl() {
  const M = salMap(); if (!M) {
    const errTxt = S.salCpErr ? esc(S.salCpErr) : `לא נמצא מחשבון השכר בקובץ ${esc(APP_CONFIG.salCpFileName)}.${S.exp.length ? '' : ' סנכרן עם הדרייב פעם אחת לשמירה קבועה במכשיר.'}`;
    return `<div class="card"><p>${errTxt}</p><button class="go" data-sync style="margin-top:10px">סנכרן עכשיו</button></div>`;
  }
  const base = salCalc({}), bi = getSalBaseInfo(M, base), w0 = bi.w0;
  ensureSalSv(M, bi);
  const ov = { [M.wage]: +sv.w || w0 }; M.sh.forEach((s, k) => ov[s.cA] = sv.c[k]);
  const g = salCalc(ov), n = g(M.net), gr = g(M.gross), n0 = base(M.net), diff = n - n0,
    mainSh = M.sh.slice(0, M.mainCount), exSh = M.sh.slice(M.mainCount),
    cnt = sv.c.slice(0, M.mainCount).reduce((a, b) => a + b, 0),
    exCnt = sv.c.slice(M.mainCount).reduce((a, b) => a + b, 0),
    exTot = exSh.reduce((sum, s) => sum + g(s.tA), 0),
    mg = M.sh.map((s, k) => salCalc({ ...ov, [s.cA]: sv.c[k] + 1 })(M.net) - n);
  const shRow = (s, k) => `<div class="row" style="align-items:center;padding:10px 0;border-top:1px solid var(--line)"><div><b>${esc(s.n)}</b><div class="mut">${fmt(g(s.rA))} ${s.n.includes('כוננות') ? 'לכוננות' : 'למשמרת'} · נטו נוסף ${fmt(mg[k])}</div></div><div class="stp"><button class="chip2" data-sc="${k}:-1">−</button><b>${sv.c[k]}</b><button class="chip2" data-sc="${k}:1">+</button></div><b style="min-width:72px;text-align:end">${fmt(g(s.tA))}</b></div>`;
  return [`${S.salCpErr ? `<div class="bn"><span>${esc(S.salCpErr)}</span><button data-sync>סנכרן</button></div>` : ''}<div class="sl-float" id="slf" data-up-top><span style="font-size:13px;font-weight:700">נטו חזוי: <b class="pos" style="font-size:15px">${fmt(n)}</b></span>${Math.abs(diff) >= 1 ? `<span class="chip ${diff < 0 ? 'bad' : ''}" style="padding:2px 9px;font-size:11.5px">${diff > 0 ? '+' : ''}${fmt(diff)}</span>` : `<span class="mut" style="font-size:11.5px">${cnt} משמרות${exCnt ? ` · ${exCnt} כוננויות` : ''}</span>`}</div>`,
  `<div class="card hg pw-sal-hero"><div class="lb">מחשבון שכר וסימולטור משמרות</div><div class="lb">שכר נטו חזוי</div><div class="big">${fmt(n)}</div><span class="chip">${fmt(gr)} ברוטו</span><div class="row s" style="margin-top:10px"><span class="lb">בקובץ האקסל כרגע</span><b>${fmt(n0)}</b></div></div>`,
  `<div class="card"><h2>משמרות החודש</h2><span class="lb">נשמר אוטומטית גם באופליין ומגובה ברקע · לא משנה את האקסל</span>${mainSh.map((s, k) => shRow(s, k)).join('')}${exSh.length ? `<div class="lb" style="margin-top:12px;margin-bottom:4px">כוננויות ושבת לילה</div>${exSh.map((s, j) => shRow(s, M.mainCount + j)).join('')}` : ''}
  <div class="row" style="align-items:center;margin-top:8px"><span class="lb">שכר לשעה</span><input type="number" step="0.01" data-sw value="${ov[M.wage]}"></div><button class="chip2" data-sreset style="margin-top:8px">אפס לערכי האקסל</button></div>`,
  `<div class="card"><h2>פירוט</h2><div class="row s"><span>משמרות (${cnt})</span><b>${fmt(g(M.shiftTot))}</b></div>${exSh.length ? `${exSh.map((x, j) => `<div class="row s mut"><span>${esc(x.n)} (${sv.c[M.mainCount + j]})</span><span>${fmt(g(x.tA))}</span></div>`).join('')}<div class="row s"><span>סה״כ כוננויות ושבת לילה (${exCnt})</span><b>${fmt(exTot)}</b></div>` : ''}${M.ad.map(x => `<div class="row s mut"><span>${esc(x.n)}</span><span>${fmt(g(x.a))}</span></div>`).join('')}<div class="row s"><span>סה״כ הוספות</span><b>${fmt(g(M.addTot))}</b></div><div class="row" style="border-top:1px solid var(--line)"><b>ברוטו</b><b>${fmt(gr)}</b></div>${M.ded.map(x => `<div class="row s"><span>${esc(x.n)}</span><b class="neg">${fmt(x.abs ? Math.abs(+g(x.a) || 0) : g(x.a))}</b></div>`).join('')}<div class="row" style="border-top:1px solid var(--line)"><b>שכר נטו</b><b class="pos">${fmt(n)}</b></div></div>`,
  `<div class="card"><h2>תובנות</h2><div class="row s"><span class="lb">ניכויים מהברוטו</span><b>${gr ? ((1 - n / gr) * 100).toFixed(1) : 0}%</b></div><div class="row s"><span class="lb">נטו ממוצע למשמרת</span><b>${cnt ? fmt(n / cnt) : '—'}</b></div></div>`].join('');
}

async function quotes() {
  if (!S.inv.length || navigator.onLine === false) return;
  const getSecId = r => String(r['מספר נייר'] ?? r['מספר נייר ערך'] ?? r['סימול'] ?? r['טיקר'] ?? r['Symbol'] ?? r['נייר'] ?? '').trim();
  const ids = [...new Set(S.inv.map(getSecId).filter(Boolean))];
  if (!ids.length) return;
  if (quotesAbort) quotesAbort.abort();
  const ctrl = new AbortController();
  quotesAbort = ctrl;
  try {
    const res = await fetch(W + '/quote?ids=' + encodeURIComponent(ids.join(',')), { signal: ctrl.signal });
    if (!res.ok) {
      S.qtErr = 'שגיאת עדכון שערים (' + res.status + ')';
      if (S.tab === 'inv') draw(true);
      return;
    }
    const j = await res.json();
    const fx = num((j.fx && (j.fx.USDILS ?? j.fx.usdils)) ?? j.USDILS ?? j.usdils);
    const rawQ = j.quotes || j.data || j.results || {};
    const Q = {};
    if (Array.isArray(rawQ)) {
      rawQ.forEach(item => {
        if (!item) return;
        const k = String(item.id ?? item.symbol ?? item.ticker ?? item.code ?? '').trim();
        if (k) Q[k] = item;
      });
    } else if (rawQ && typeof rawQ === 'object') {
      Object.entries(rawQ).forEach(([k, v]) => {
        const tk = String(k || '').trim();
        if (tk) Q[tk] = v;
      });
    }
    const findQuote = rawId => {
      if (!rawId) return null;
      const cands = [
        rawId,
        rawId.toUpperCase(),
        rawId.toLowerCase(),
        rawId.replace(/^0+/, ''),
        rawId.replace(/\.(TA|IL)$/i, ''),
        rawId.replace(/\.(TA|IL)$/i, '').toUpperCase()
      ];
      for (const c of cands) { if (c && Q[c]) return Q[c] }
      const matchedKey = Object.keys(Q).find(k => {
        const nk = k.replace(/\.(TA|IL)$/i, '').replace(/^0+/, '').toUpperCase();
        const nr = rawId.replace(/\.(TA|IL)$/i, '').replace(/^0+/, '').toUpperCase();
        return nk && nr && nk === nr;
      });
      return matchedKey ? Q[matchedKey] : null;
    };
    let n = 0, matchedAny = false;
    S.inv.forEach(r => {
      const rawId = getSecId(r);
      const q = findQuote(rawId);
      const price = q ? num(q.price ?? q.last ?? q.c ?? q.nav ?? q.value) : 0;
      if (!q || !(price > 0)) return;
      matchedAny = true;
      const cur = String(q.cur || q.currency || 'ILS').toUpperCase();
      const u = cur === 'USD' ? (fx > 0 ? price * fx : 0) : (cur === 'ILA' || cur === 'AGOROT') ? price / 100 : price;
      const qty = num(r['כמות'] ?? r['יחידות']);
      if (u > 0 && qty > 0) {
        r['שווי ₪'] = +(u * qty).toFixed(2);
        r.live = 1;
        n++;
      } else if (num(r['שווי ₪']) > 0) {
        r.live = 1;
        n++;
      }
    });
    S.qtErr = '';
    if (n || matchedAny) {
      S.qt = new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
      saveSnap();
      if (S.tab === 'inv' || S.tab === 'home') drawKeepScroll();
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    S.qtErr = 'לא ניתן למשוך שערי מניות כרגע';
  }
}
setInterval(() => { if (document.visibilityState == 'visible' && (S.tab == 'inv' || S.tab == 'home') && S.inv.length) quotes() }, 90000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (S.tab === 'inv' || S.tab === 'home') && S.inv.length && navigator.onLine !== false) quotes() });

function syncGlFormFromDom() {
  if (!S.glForm) return;
  const tEl = document.getElementById('gl-f-title');
  const cEl = document.getElementById('gl-f-cost');
  const sEl = document.getElementById('gl-f-saved');
  const nEl = document.getElementById('gl-f-notes');
  if (tEl) S.glForm.title = tEl.value;
  if (cEl) S.glForm.cost = cEl.value;
  if (sEl) S.glForm.saved = sEl.value;
  if (nEl) S.glForm.notes = nEl.value;
}

document.addEventListener('change', e => {
  if ((e.target.id === 'gl-f-cover-inp' || e.target.id === 'gl-f-cover-cam') && S.glForm) {
    const file = e.target.files && e.target.files[0];
    if (file) { syncGlFormFromDom(); S.glPendingCover = file; draw(true) }
    return;
  }
  if ((e.target.id === 'wf-cover-inp' || e.target.id === 'wf-cover-cam') && S.wForm) {
    const file = e.target.files && e.target.files[0];
    if (file) { S.wPendingCover = file; draw(true) }
    return;
  }
  if ((e.target.id === 'wf-file' || e.target.id === 'wf-file-cam') && S.wForm) {
    const fl = e.target.files ? Array.from(e.target.files) : [];
    if (fl.length) {
      if (!Array.isArray(S.wPendingFiles)) S.wPendingFiles = [];
      S.wPendingFiles.push(...fl);
      draw(true);
    }
    return;
  }
  if (e.target.dataset.wf === 'purchaseDate' && S.wForm) {
    S.wForm.purchaseDate = e.target.value;
    updateWarrantyPreviewDom();
    return;
  }
  if (e.target.dataset.wf === 'category' && S.wForm) {
    if (e.target.value === '__new__') {
      S.wForm.newCatMode = true;
      S.wForm.newCatName = '';
      draw(true);
      setTimeout(() => { const el = document.getElementById('wf-new-cat'); el && el.focus() }, 40);
    } else {
      S.wForm.newCatMode = false;
      S.wForm.category = e.target.value;
      draw(true);
    }
    return;
  }
  if (e.target.dataset.sw !== undefined) {
    const M = salMap();
    if (M) {
      const base = salCalc({}), bi = getSalBaseInfo(M, base), nw = +e.target.value;
      ensureSalSv(M, bi);
      sv.w = nw > 0 ? nw : bi.w0;
      commitSalSv(bi);
      scheduleSalCpSync();
      draw(true);
    }
  }
  if (e.target.dataset.fsl !== undefined && S.fire) { ls('fire_cfg', JSON.stringify(S.fire)) }
  const s = e.target.dataset.sel;
  if (s) {
    S.pv[s] = +e.target.value;
    if (S.pv.from > S.pv.to) {
      if (s === 'from') S.pv.to = S.pv.from;
      else S.pv.from = S.pv.to;
    }
    S.pv.pr = ''; S.pv.dr = null; draw();
  }
});

function ins0() {
  const I = S.ins; if (!I) return `<div class="card"><p>${esc(S.insErr || 'הנתון זמין אחרי סנכרון עם הדרייב.')}</p></div>`;
  const now = new Date(), pd = I.pay.filter(p => p.d <= now), paid = T(pd, 'a'), nx = I.pay.find(p => p.d > now), pc = pd.length / (I.pay.length || 1) * 100, yi = Math.max(0, Math.min(Math.floor(pd.length / 12), I.yrs - 1)), r = I.pr[yi] || [], miss = I.pay.filter(p => p.a === null).length;
  return `<div class="card hg"><div class="lb">ביטוח חיים · שולם עד היום</div><div class="big">${fmt(paid)}</div><span class="chip">${pd.length} מתוך ${I.pay.length} תשלומים</span>
  <div class="bar" style="height:10px;margin:16px 0 6px"><i style="width:${Math.max(pc, 1)}%;background:var(--g)"></i></div><div class="lb">${pc.toFixed(1)}% מתקופת הביטוח · מסתיים ב-${dl(I.end)}</div></div>
  <div class="grid"><div class="card"><span class="lb">התשלום הבא</span><b>${nx && nx.a ? fmt(nx.a) : '—'}</b><span class="lb">${nx ? dl(nx.d) : ''}</span></div><div class="card"><span class="lb">סכום ביטוח כיום</span><b>${fmt(r[5] || 0)}</b><span class="lb">לכל מבוטח</span></div></div>
  ${miss ? `<p class="mut" style="margin:10px 4px">ל-${miss} תשלומים עתידיים עדיין אין פרמיה בפוליסה.</p>` : ''}
  <div class="card"><h2>פרמיה חודשית לפי שנת ביטוח</h2>${I.pr.filter(x => x && x[0]).map(x => { const m = ((+x[6] || 0) + (+x[7] || 0)) / 12, cur = x[0] == yi + 1; return `<div class="row s" style="${cur ? 'font-weight:700' : 'color:var(--mut)'}"><span>שנה ${esc(x[0])}${cur ? ' (נוכחית)' : ''}</span><span>${m ? fmt(m) : 'טרם פורסם'}</span></div>` }).join('')}</div>`;
}
function cpUrlOf(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^www\./i.test(s)) return 'https://' + s;
  return '';
}
const SALCP_META_KEY = 'salcp_drive_meta';
const SALCP_DIRTY_KEY = 'salcp_dirty_push';
let salCpDriveMeta = null, salCpPushTimer = 0, salCpSyncBusy = false, salCpPendingPush = false;
try { salCpDriveMeta = JSON.parse(ls(SALCP_META_KEY) || 'null') || null; } catch (e) { salCpDriveMeta = null; }
if (ls(SALCP_DIRTY_KEY) === '1') salCpPendingPush = true;

async function findFolderByName(name, parentId = '') {
  const safe = String(name || '').replace(/'/g, "\\'");
  let q = `name='${safe}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  if (parentId) q += ` and '${parentId}' in parents`;
  const res = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/files?fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true&q=' + encodeURIComponent(q));
  if (!res.ok) return '';
  const data = await res.json();
  return (data.files && data.files[0] && data.files[0].id) || '';
}

async function resolveFinanceFolderId(allowCreate = false) {
  const rootId = await findFolderByName(APP_CONFIG.receiptsRootFolder, '');
  if (!rootId) return '';
  const finId = await findFolderByName(APP_CONFIG.financeSubFolder, rootId);
  if (finId) return finId;
  if (!allowCreate) return '';
  const cRes = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: APP_CONFIG.financeSubFolder, mimeType: 'application/vnd.google-apps.folder', parents: [rootId] })
  });
  if (!cRes.ok) return '';
  const created = await cRes.json();
  return created && created.id ? created.id : '';
}

async function findSalCpDriveFile(finFolderId) {
  const rawName = String(APP_CONFIG.salCpFileName || 'שכר_וקופונים.xlsx');
  const baseName = rawName.replace(/\.[^.]+$/, '');
  const safeFile = rawName.replace(/'/g, "\\'");
  const safeBase = baseName.replace(/'/g, "\\'");
  const fields = 'files(id,name,mimeType,parents,modifiedTime,md5Checksum)';
  const queries = [];
  if (finFolderId) {
    queries.push(`name='${safeFile}' and trashed=false and mimeType!='application/vnd.google-apps.folder' and '${finFolderId}' in parents`);
    queries.push(`name contains '${safeBase}' and trashed=false and mimeType!='application/vnd.google-apps.folder' and '${finFolderId}' in parents`);
  }
  queries.push(`name='${safeFile}' and trashed=false and mimeType!='application/vnd.google-apps.folder'`);
  queries.push(`name contains '${safeBase}' and trashed=false and mimeType!='application/vnd.google-apps.folder'`);
  for (const q of queries) {
    const listRes = await driveFetchWithRetry('https://www.googleapis.com/drive/v3/files?fields=' + encodeURIComponent(fields) + '&supportsAllDrives=true&includeItemsFromAllDrives=true&orderBy=' + encodeURIComponent('modifiedTime desc') + '&q=' + encodeURIComponent(q));
    const l = await listRes.json();
    if (l.error) { const e = new Error(l.error.message || 'שגיאת Google Drive'); e.code = l.error.code; throw e; }
    if (l.files && l.files.length) return l.files[0];
  }
  return null;
}

async function getSalCpBuffer(kind = 'salcp') {
  const finFolderId = await resolveFinanceFolderId(false);
  const f0 = await findSalCpDriveFile(finFolderId);
  if (!f0) throw new Error('לא נמצא קובץ ' + APP_CONFIG.salCpFileName + ' בתיקיית ' + APP_CONFIG.receiptsRootFolder + '/' + APP_CONFIG.financeSubFolder);
  salCpDriveMeta = { fileId: f0.id, mimeType: f0.mimeType || '', folderId: finFolderId || (f0.parents && f0.parents[0]) || '' };
  ls(SALCP_META_KEY, JSON.stringify(salCpDriveMeta));
  if (kind) {
    const sig = 'p6|' + f0.id + '|' + (f0.md5Checksum || f0.modifiedTime || '');
    if (!forceReload && (f0.md5Checksum || f0.modifiedTime) && dataKnown(kind) && ls('fm_' + kind) === sig) return null;
    fileSig[kind] = sig;
  }
  const isGS = f0.mimeType === 'application/vnd.google-apps.spreadsheet';
  const dlUrl = isGS
    ? 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(f0.id) + '/export?mimeType=' + encodeURIComponent('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') + '&supportsAllDrives=true'
    : 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(f0.id) + '?alt=media&supportsAllDrives=true';
  const mediaRes = await driveFetchWithRetry(dlUrl);
  if (!mediaRes.ok) throw new Error('שגיאה בהורדת ' + APP_CONFIG.salCpFileName + ' (' + mediaRes.status + ')');
  return mediaRes.arrayBuffer();
}

function parseSalCpBuffer(buffer) {
  if (typeof XLSX === 'undefined') throw new Error('ספריית האקסל עדיין נטענת');
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sal = {};
  const swsName = wb.SheetNames.find(n => n.trim() === 'מחשבון שכר') || wb.SheetNames.find(n => n.includes('מחשבון שכר'));
  const sws = swsName ? wb.Sheets[swsName] : null;
  if (sws) {
    const rng = sws['!ref'] ? XLSX.utils.decode_range(sws['!ref']) : { e: { r: 60 } };
    const maxR = Math.max(45, Math.min(120, (rng.e && rng.e.r ? rng.e.r + 1 : 60)));
    for (let r = 1; r <= maxR; r++) {
      for (const col of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']) {
        const cell = sws[col + r];
        if (cell && (cell.v !== undefined || cell.f !== undefined)) {
          sal[col + r] = { v: cell.v, f: cell.f };
        }
      }
    }
  }
  const cwsName = wb.SheetNames.find(n => n.trim() === 'קופונים') || wb.SheetNames.find(n => n.includes('קופונים'));
  const cws = cwsName ? wb.Sheets[cwsName] : null;
  const _salM = mapSalCells(sal); if (_salM) ensureVert2026Formulas(sal, _salM); if (!sws || !Object.keys(sal).length || !_salM) throw new Error('לא נמצא גיליון "מחשבון שכר" תקין בקובץ ' + APP_CONFIG.salCpFileName + ' (גיליונות: ' + (wb.SheetNames || []).join(', ') + ')');
  const allRows = [];
  const activeCp = [];
  if (cws) {
    for (let r = 5; r <= 120; r++) {
      const nameVal = cws['B' + r] ? String(cws['B' + r].v ?? '').trim() : '';
      const idVal = cws['A' + r] ? cws['A' + r].v : null;
      if (!nameVal && (idVal === null || idVal === undefined || String(idVal).trim() === '')) break;
      if (/^סה["״]?כ/.test(nameVal)) break;
      const initAmt = num(cws['C' + r] && cws['C' + r].v);
      const curAmt = num(cws['D' + r] && cws['D' + r].v);
      const codeVal = cws['E' + r] ? String(cws['E' + r].v ?? '').trim() : '';
      const statusVal = cws['F' + r] ? String(cws['F' + r].v ?? '').trim() : 'פעיל';
      const notesVal = cws['G' + r] ? String(cws['G' + r].v ?? '').trim() : '';
      const rowObj = {
        row: r,
        id: idVal !== null && idVal !== '' ? idVal : (allRows.length + 1),
        n: nameVal,
        init: initAmt,
        a: curAmt,
        c: codeVal,
        status: statusVal || (curAmt > 0 ? 'פעיל' : 'מנוצל'),
        notes: notesVal
      };
      allRows.push(rowObj);
      if (rowObj.status === 'פעיל' && rowObj.a > 0) {
        activeCp.push({
          n: rowObj.n,
          a: rowObj.a,
          c: rowObj.c,
          _id: rowObj.id,
          _init: rowObj.init,
          _status: rowObj.status,
          _notes: rowObj.notes
        });
      }
    }
  }
  return { sal, cp: activeCp, salCpRows: allRows };
}

function applySalCpData(d) {
  if (!d || typeof d !== 'object') return;
  S.salCpLoaded = true;
  if (Array.isArray(d.salCpRows)) S.salCpRows = d.salCpRows;
  if (Array.isArray(d.cp)) S.cp = d.cp;
  if (d.sal && Object.keys(d.sal).length) {
    S.sal = d.sal;
    S.salAt = Date.now();
    saveSalTplLocal();
    syncSalSvWithSheet();
  }
}

function buildSalCpWorkbookBytes() {
  if (typeof XLSX === 'undefined') return null;
  const wb = XLSX.utils.book_new();

  // 1. Sheet: קופונים
  const cpRows = Array.isArray(S.salCpRows) && S.salCpRows.length ? S.salCpRows : [];
  const lastDataRow = Math.max(5, 4 + cpRows.length);
  const cws = {};
  cws['A1'] = { t: 's', v: 'ניהול קופונים, שוברים וגיפטקארדים' };
  cws['A2'] = { t: 's', v: 'סך יתרה פעילה:' };
  cws['B2'] = { t: 'n', f: `SUMIFS(D5:D${Math.max(100, lastDataRow)},F5:F${Math.max(100, lastDataRow)},"פעיל")`, z: '#,##0.00" ₪"' };
  cws['D2'] = { t: 's', v: 'קופונים פעילים:' };
  cws['E2'] = { t: 'n', f: `COUNTIF(F5:F${Math.max(100, lastDataRow)},"פעיל")`, z: '#,##0' };

  const headers = ['מזהה', 'רשת / שם קופון', 'יתרה התחלתית', 'יתרה נוכחית', 'קוד הטבה / קישור', 'סטטוס', 'הערות'];
  headers.forEach((h, idx) => {
    cws[XLSX.utils.encode_cell({ r: 3, c: idx })] = { t: 's', v: h };
  });

  cpRows.forEach((item, idx) => {
    const r = 5 + idx;
    const idNum = Number(item.id) || (idx + 1);
    const initVal = Number(item.init ?? item.a) || 0;
    const curVal = Math.max(0, Number(item.a) || 0);
    const statusStr = curVal <= 0 ? 'מנוצל' : (item.status || 'פעיל');
    cws['A' + r] = { t: 'n', v: idNum, z: '#,##0' };
    cws['B' + r] = { t: 's', v: String(item.n || '') };
    cws['C' + r] = { t: 'n', v: initVal, z: '#,##0.00" ₪"' };
    cws['D' + r] = { t: 'n', v: curVal, z: '#,##0.00" ₪"' };
    cws['E' + r] = { t: 's', v: String(item.c || '') };
    cws['F' + r] = { t: 's', v: statusStr };
    cws['G' + r] = { t: 's', v: String(item.notes || '') };
  });

  const totR = lastDataRow + 1;
  cws['B' + totR] = { t: 's', v: 'סה"כ' };
  cws['C' + totR] = { t: 'n', f: `SUM(C5:C${lastDataRow})`, z: '#,##0.00" ₪"' };
  cws['D' + totR] = { t: 'n', f: `SUM(D5:D${lastDataRow})`, z: '#,##0.00" ₪"' };
  cws['!ref'] = `A1:G${totR}`;
  XLSX.utils.book_append_sheet(wb, cws, 'קופונים');

  // 2. Sheet: מחשבון שכר
  const M = salMap();
  const C = S.sal || {};
  const sws = {};
  const setCell = (addr, val, formula, z) => {
    if (formula) {
      sws[addr] = { t: 'n', f: formula, ...(z ? { z } : {}) };
    } else if (val instanceof Date) {
      sws[addr] = { t: 'd', v: val, z: z || 'dd/mm/yyyy' };
    } else if (typeof val === 'number') {
      sws[addr] = { t: 'n', v: val, ...(z ? { z } : {}) };
    } else {
      sws[addr] = { t: 's', v: String(val ?? '') };
    }
  };

  const wageVal = (sv && +sv.w > 0) ? +sv.w : num((C.B4 && C.B4.v) ?? 70.61);
  const jobPct = num((C.C4 && C.C4.v) ?? 0.88);
  const unionFee = num((C.D4 && C.D4.v) ?? 58);
  const taxCredit = num((C.E4 && C.E4.v) ?? 665.5);

  setCell('A1', 'מחשבון שכר חודשי ומשמרות (88% משרה)');
  setCell('A3', 'מעודכן לתאריך');
  setCell('B3', 'שכר לשעה (₪)');
  setCell('C3', 'אחוז משרה');
  setCell('D3', 'ועד עובדים (₪)');
  setCell('E3', 'נקודות / זיכוי מס (₪)');

  setCell('A4', new Date(), null, 'dd/mm/yyyy');
  setCell('B4', wageVal, null, '#,##0.00" ₪"');
  setCell('C4', jobPct, null, '0%');
  setCell('D4', unionFee, null, '#,##0.00" ₪"');
  setCell('E4', taxCredit, null, '#,##0.00" ₪"');

  setCell('A6', '1. פירוט משמרות');
  setCell('A7', 'סוג משמרת');
  setCell('B7', 'כמות משמרות');
  setCell('C7', 'מכפיל שעות');
  setCell('D7', 'שווי למשמרת');
  setCell('E7', 'סה"כ לתשלום');

  const shiftDefs = [
    [8, 'משמרת בוקר', 'IF(SUM(B8:B14)+B22>=6,8.4,8)'],
    [9, 'משמרת ערב', '10.8'],
    [10, 'משמרת לילה', '12'],
    [11, 'שישי בוקר', 'IF(SUM(B8:B14)+B22>=6,8.8,8)'],
    [12, 'שישי ערב', '13.6'],
    [13, 'שבת בוקר / שישי לילה', '16'],
    [14, 'שבת ערב', '15']
  ];
  shiftDefs.forEach(([r, lbl, multFormula], idx) => {
    const cnt = sv && Array.isArray(sv.c) && sv.c[idx] !== undefined ? (+sv.c[idx] || 0) : num((C['B' + r] && C['B' + r].v) ?? 0);
    setCell('A' + r, (C['A' + r] && C['A' + r].v) || lbl);
    setCell('B' + r, cnt, null, '#,##0');
    setCell('C' + r, null, multFormula, '#,##0.00');
    setCell('D' + r, null, `$B$4*C${r}`, '#,##0.00" ₪"');
    setCell('E' + r, null, `B${r}*D${r}`, '#,##0.00" ₪"');
  });

  setCell('A15', 'סה"כ משמרות');
  setCell('B15', null, 'SUM(B8:B14)', '#,##0');
  setCell('E15', null, 'SUM(E8:E14)', '#,##0.00" ₪"');

  setCell('A17', '2. כוננויות');
  setCell('A18', 'סוג כוננות');
  setCell('B18', 'כמות');
  setCell('C18', 'מכפיל שעות');
  setCell('D18', 'שווי ליחידה');
  setCell('E18', 'סה"כ לתשלום');

  const konDefs = [
    [19, 'כוננות חול', '8*(2/3)'],
    [20, 'כוננות שבת', '8*(6/7)'],
    [21, 'שבת לילה', '14']
  ];
  konDefs.forEach(([r, lbl, multFormula], j) => {
    const shIdx = (M ? M.mainCount : 7) + j;
    const cnt = sv && Array.isArray(sv.c) && sv.c[shIdx] !== undefined ? (+sv.c[shIdx] || 0) : num((C['B' + r] && C['B' + r].v) ?? 0);
    setCell('A' + r, (C['A' + r] && C['A' + r].v) || lbl);
    setCell('B' + r, cnt, null, '#,##0');
    setCell('C' + r, null, multFormula, '#,##0.00');
    setCell('D' + r, null, `$B$4*C${r}`, '#,##0.00" ₪"');
    setCell('E' + r, null, `B${r}*D${r}`, '#,##0.00" ₪"');
  });

  setCell('A22', 'סה"כ כוננויות');
  setCell('B22', null, 'SUM(B19:B21)', '#,##0');
  setCell('E22', null, 'SUM(E19:E21)', '#,##0.00" ₪"');

  setCell('A24', '3. תוספות קבועות והחזרים');
  setCell('A25', 'רכיב תוספת');
  setCell('B25', 'סכום (₪)');
  setCell('C25', 'הערת חישוב');

  const addDefs = [
    [26, 'הסכמי שכר', 364.81, 'נכלל בחישוב פנסיה'],
    [27, 'דמי הבראה', 337.65, 'נכלל בחישוב קופת גמל (5%)'],
    [28, 'דמי ביגוד', 148.25, 'נכלל בחישוב קופת גמל (5%)'],
    [29, 'נסיעות וטלפון', 248.4, 'נכלל בחישוב קופת גמל (5%)']
  ];
  addDefs.forEach(([r, lbl, defVal, note]) => {
    setCell('A' + r, (C['A' + r] && C['A' + r].v) || lbl);
    setCell('B' + r, num((C['B' + r] && C['B' + r].v) ?? defVal), null, '#,##0.00" ₪"');
    setCell('C' + r, (C['C' + r] && C['C' + r].v) || note);
  });

  setCell('A30', 'סה"כ תוספות');
  setCell('B30', null, 'SUM(B26:B29)', '#,##0.00" ₪"');

  setCell('A32', '4. סיכום ברוטו, ניכויים ושכר נטו');
  setCell('A33', 'רכיב');
  setCell('B33', 'סכום (₪)');
  setCell('C33', 'נוסחה / הסבר');

  setCell('A34', 'שכר ברוטו');
  setCell('B34', null, 'E15+E22+B30', '#,##0.00" ₪"');
  setCell('C34', 'סה"כ משמרות + כוננויות + תוספות');

  setCell('A35', 'פנסיה (7%)');
  setCell('B35', null, '-(B34-B30+B26)*0.07', '#,##0.00" ₪"');
  setCell('C35', '7% משכר יסוד + הסכמי שכר');

  setCell('A36', 'קרן השתלמות (2.5%)');
  setCell('B36', null, '-((B15+B22)*8*$B$4)*0.025', '#,##0.00" ₪"');
  setCell('C36', '2.5% לפי 8 שעות תקן למשמרת/כוננות');

  setCell('A37', 'קופת גמל (5%)');
  setCell('B37', null, '-(B27+B28+B29)*0.05', '#,##0.00" ₪"');
  setCell('C37', '5% מהבראה, ביגוד ונסיעות');

  setCell('A38', 'מס הכנסה + ביטוח לאומי ובריאות');
  setCell('B38', null, '-MAX(0,IF(B34<=7010,B34*0.1,IF(B34<=10060,701+(B34-7010)*0.14,IF(B34<=16150,1128+(B34-10060)*0.2,2346+(B34-16150)*0.31)))-$E$4-0.0245*(B34-236))-IF(B34<=7703,B34*0.0427,328.92+(B34-7703)*0.12)', '#,##0.00" ₪"');
  setCell('C38', 'חישוב מדרגות מס + זיכוי + בל"ל/בריאות');

  setCell('A39', 'ועד עובדים');
  setCell('B39', null, '-$D$4', '#,##0.00" ₪"');
  setCell('C39', 'ניכוי קבוע');

  setCell('A40', 'שכר נטו לתשלום');
  setCell('B40', null, 'SUM(B34:B39)', '#,##0.00" ₪"');
  setCell('C40', 'נטו משוער לאחר כל הניכויים');

  sws['!ref'] = 'A1:E40';
  XLSX.utils.book_append_sheet(wb, sws, 'מחשבון שכר');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return out instanceof Uint8Array ? out : new Uint8Array(out);
}

function scheduleSalCpSync(delay = 1200) {
  salCpPendingPush = true;
  ls(SALCP_DIRTY_KEY, '1');
  clearTimeout(salCpPushTimer);
  salCpPushTimer = setTimeout(() => { syncSalCpToDrive(); }, delay);
}

async function syncSalCpToDrive() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    salCpPendingPush = true;
    ls(SALCP_DIRTY_KEY, '1');
    return false;
  }
  if (!token && !ls('rt')) return false;
  if (salCpSyncBusy) return false;
  salCpSyncBusy = true;
  try {
    if (!token && ls('rt')) await refresh();
    let fileId = salCpDriveMeta && salCpDriveMeta.fileId;
    if (!fileId) {
      const finFolderId = await resolveFinanceFolderId(true);
      const found = await findSalCpDriveFile(finFolderId);
      if (found) fileId = found.id;
      if (!fileId) {
        const bytes = buildSalCpWorkbookBytes();
        if (!bytes) return false;
        const boundary = '-------myMoneySalCpBoundary' + Date.now();
        const meta = { name: APP_CONFIG.salCpFileName, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
        if (finFolderId) meta.parents = [finFolderId];
        const bodyBlob = new Blob([
          `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
          JSON.stringify(meta),
          `\r\n--${boundary}\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`,
          bytes,
          `\r\n--${boundary}--`
        ], { type: `multipart/related; boundary=${boundary}` });
        const cRes = await driveFetchWithRetry('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,md5Checksum,modifiedTime', {
          method: 'POST',
          headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
          body: bodyBlob
        });
        if (!cRes.ok) return false;
        const created = await cRes.json();
        fileId = created.id;
        salCpDriveMeta = { fileId, folderId: finFolderId || '' };
        ls(SALCP_META_KEY, JSON.stringify(salCpDriveMeta));
        if (created.md5Checksum || created.modifiedTime) {
          ls('fm_salcp', 'p6|' + fileId + '|' + (created.md5Checksum || created.modifiedTime || ''));
        }
        salCpPendingPush = false;
        ls(SALCP_DIRTY_KEY, null);
        return true;
      }
    }

    const bytes = buildSalCpWorkbookBytes();
    if (!bytes) return false;
    const uRes = await driveFetchWithRetry(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&supportsAllDrives=true&fields=id,md5Checksum,modifiedTime`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
      body: bytes
    });
    if (uRes.status === 404) { salCpDriveMeta = null; ls(SALCP_META_KEY, null); return false; }
    if (!uRes.ok) return false;
    const updMeta = await uRes.json().catch(() => ({}));
    salCpDriveMeta = { ...(salCpDriveMeta || {}), fileId };
    ls(SALCP_META_KEY, JSON.stringify(salCpDriveMeta));
    if (updMeta && (updMeta.md5Checksum || updMeta.modifiedTime)) {
      ls('fm_salcp', 'p6|' + fileId + '|' + (updMeta.md5Checksum || updMeta.modifiedTime || ''));
    }
    salCpPendingPush = false;
    ls(SALCP_DIRTY_KEY, null);
    return true;
  } catch (e) {
    return false;
  } finally {
    salCpSyncBusy = false;
  }
}

function rebuildActiveCouponsFromRows() {
  if (!Array.isArray(S.salCpRows)) return;
  S.cp = S.salCpRows
    .filter(r => (r.status || 'פעיל') === 'פעיל' && (+r.a || 0) > 0)
    .map(r => ({ n: r.n, a: +r.a || 0, c: r.c || '', _id: r.id, _init: r.init, _status: r.status, _notes: r.notes }));
}

function syncCouponEditToRows(cpIdx, newName, newAmt, newCode, markRedeemed = false) {
  const item = S.cp[cpIdx];
  if (!item) return;
  if (!Array.isArray(S.salCpRows) || !S.salCpRows.length) {
    S.salCpRows = S.cp.map((x, i) => ({
      row: 5 + i,
      id: x._id || (i + 1),
      n: x.n,
      init: x._init ?? x.a,
      a: x.a,
      c: x.c || '',
      status: x.a > 0 ? 'פעיל' : 'מנוצל',
      notes: x._notes || ''
    }));
  }
  const target = S.salCpRows.find(r => (item._id !== undefined && String(r.id) === String(item._id)) || (r.n === item.n && Math.abs((+r.a || 0) - (+item.a || 0)) < 0.001 && String(r.c || '') === String(item.c || '')));
  if (target) {
    target.n = newName;
    target.a = markRedeemed ? 0 : Math.max(0, Number(newAmt) || 0);
    target.c = newCode;
    target.status = target.a <= 0 ? 'מנוצל' : 'פעיל';
  }
  rebuildActiveCouponsFromRows();
  S.salCpLoaded = true;
}

function addNewCouponRow(name, amt, code, notes = '') {
  if (!Array.isArray(S.salCpRows)) S.salCpRows = [];
  const maxId = S.salCpRows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0);
  const cleanAmt = Math.max(0, Number(amt) || 0);
  const newRow = {
    row: 5 + S.salCpRows.length,
    id: maxId + 1,
    n: String(name || '').trim(),
    init: cleanAmt,
    a: cleanAmt,
    c: String(code || '').trim(),
    status: cleanAmt > 0 ? 'פעיל' : 'מנוצל',
    notes: String(notes || '').trim()
  };
  S.salCpRows.push(newRow);
  rebuildActiveCouponsFromRows();
  S.salCpLoaded = true;
}

function cp() {
  if (!S.cp.length) return `<div class="card pw-empty-card"><p class="mut">${S.exp.length ? 'לא נמצאו קופונים בקובץ ההוצאות.' : ''}הקופונים זמינים אחרי סנכרון עם הדרייב.</p></div>`;
  const activeIdx = (S.cpIdx !== null && S.cpIdx !== undefined && S.cp[S.cpIdx]) ? S.cpIdx : null;
  const cur = activeIdx !== null ? S.cp[activeIdx] : null;
  const curCode = cur ? String(cur.c || '').trim() : '', curUrl = cpUrlOf(curCode);
  const ordEd = !!S.cpOrderEdit;
  const ordered = getOrderedCoupons(S.cp);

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
          <button type="button" class="pr" data-cp-add-save style="flex:1;background:var(--g);color:#fff;padding:11px">הוסף ושמור לדרייב ✓</button>
        </div>
      </div>
    </div>
  </div>` : '';

  return `<div class="card hg pw-cp-hero">
    <div class="row" style="padding:0;gap:8px;align-items:flex-start">
      <div>
        <div class="lb">ארנק קופונים והטבות</div>
        <div class="big">${fmt(T(S.cp, 'a'))}</div>
        <span class="chip">${S.cp.length} קופונים פעילים</span>
      </div>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        <button type="button" class="chip2" data-cp-add-open style="padding:6px 11px;font-size:12px">+ קופון</button>
        ${ordEd ? `<button type="button" class="chip2" data-cp-ord-reset style="padding:6px 10px;font-size:12px">איפוס</button>` : ''}
        <button type="button" class="chip2 ${ordEd ? 'on' : ''}" data-cp-ord-tog style="padding:6px 11px;font-size:12px">${ordEd ? 'סיום ✓' : 'סדר כרטיסים ✎'}</button>
      </div>
    </div>
  </div>${addModal}
  <div class="cp-grid ${ordEd ? 'ord-mode' : ''}">${ordered.map(({ c, origIdx }, idx) => {
    const codeStr = String(c.c || '').trim(), codeUrl = cpUrlOf(codeStr);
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
            <span class="cp-code-txt">${codeBadge}</span>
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
const prevNums = {}, rmRed = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
function renderBigVal(el, str) {
  const fc = el.firstChild;
  if (!fc) return;
  const m = String(str).match(/^(-?)₪(.+)$/);
  if (!m) {
    if (el.childNodes.length === 1) el.textContent = str;
    else if (fc.nodeType === 3) fc.nodeValue = str;
    return;
  }
  const sign = m[1], numPart = m[2];
  let wrap = fc.nodeType === 1 && fc.classList && fc.classList.contains('big-val') ? fc : null;
  if (!wrap) {
    wrap = document.createElement('span');
    wrap.className = 'big-val';
    el.replaceChild(wrap, fc);
  }
  wrap.innerHTML = `${sign}<span class="cur-sym">₪</span>${esc(numPart)}`;
}
function animNums(skipAnim = false) {
  document.querySelectorAll('.big').forEach((el, idx) => {
    const fc = el.firstChild;
    const raw = (fc && fc.nodeType === 3 ? fc.nodeValue : el.textContent).trim();
    if (S.hide) { renderBigVal(el, raw); return }
    const m = raw.match(/^(-?)₪([\d,]+)$/) || raw.match(/^(-?)(\d+)%$/);
    if (!m) { renderBigVal(el, raw); return }
    const isPct = raw.endsWith('%'), sign = m[1] === '-' ? -1 : 1, target = sign * parseInt(m[2].replace(/,/g, ''), 10);
    const key = S.tab + ':' + S.sub + ':' + idx, from = prevNums[key];
    prevNums[key] = target;
    if (skipAnim || rmRed() || from === undefined || from === target) { renderBigVal(el, raw); return }
    const t0 = performance.now(), dur = 320;
    const step = now => {
      if (!el.isConnected) return;
      const p = Math.min((now - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3), cur = Math.round(from + (target - from) * e);
      if (p >= 1) { renderBigVal(el, raw); return }
      const curStr = isPct ? cur + '%' : (cur < 0 ? '-' : '') + '₪' + Math.abs(cur).toLocaleString('he-IL');
      renderBigVal(el, curStr);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function draw(skipAnim = false) {
  if (window.TG && TG.busy()) { setTimeout(() => draw(skipAnim), 350); return }
  const sp = document.getElementById('page-shopping');
  if (sp && sp.parentElement !== document.body) document.body.appendChild(sp);
  const slb = syncLabel(), dark = isDarkTheme();
  const ys = S.tab === 'home' ? [...new Set(S.exp.map(e => e.ym))].sort((a, b) => a - b) : [];
  const sy = y => T(S.exp.filter(e => e.ym == y), 'a');
  const navItems = [['home', 'בית', '🏠'], ['pv', 'ניתוח', '📊'], ['inv', 'נכסים', '📈'], ['shop', 'קניות', '🛒'], ['more', 'עוד', '☰']];
  const sidebarHtml = `<aside class="pw-sidebar" aria-label="ניווט ראשי"><div class="pw-sb-brand"><b>MY MONEY GOALS</b><small>Private Wealth Workstation</small></div>${navItems.map(([t, lbl, ico]) => `<button type="button" class="pw-sb-btn ${S.tab === t ? 'on' : ''}" data-pw-nav="${t}"><span>${ico}</span><span>${lbl}</span></button>`).join('')}</aside>`;
  const viewHtml = `<div class="view${skipAnim || S.tab === 'shop' ? ' no-anim' : ''}">${({ home, pv, inv, more, shop: () => '' }[S.tab] || home)()}</div>`;
  $('#app').innerHTML = `<header><div class="hdr-title"><b>${greet()}</b><div class="hdr-meta"><span>${new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })}</span><span class="sync-pill ${slb.cls}"><i></i>${slb.txt}</span></div></div><div class="hdr-acts"><button data-gs-open title="חיפוש גלובלי" aria-label="חיפוש גלובלי">${SVG.search}</button><button data-theme-tog title="${dark ? 'מעבר למצב בהיר' : 'מעבר למצב כהה'}" aria-label="${dark ? 'מעבר למצב בהיר' : 'מעבר למצב כהה'}">${dark ? SVG.sun : SVG.moon}</button><button data-eye class="${S.hide ? 'on' : ''}" title="הסתר סכומים" aria-label="הסתר סכומים">${S.hide ? SVG.eyeOff : SVG.eye}</button><button data-sync class="${S.syncing ? 'spin' : ''}" title="סנכרון" aria-label="סנכרון">${SVG.sync}</button></div></header>` +
    (S.err && (!token || S.scopeErr) ? `<div class="bn"><span>${esc(S.err)}</span><button ${S.scopeErr ? 'data-sync-consent' : 'data-sync'}>${S.scopeErr ? 'אשר הרשאות' : 'סנכרן'}</button></div>` : (!token && !ls('rt') ? `<div class="bn"><span>מציג נתונים שמורים במכשיר</span><button data-sync>סנכרן</button></div>` : '')) + `<div class="pw-desktop-shell">${sidebarHtml}<main id="pw-main-slot">${viewHtml}</main></div>${S.tab === 'home' ? monthSheet(ys, sy) : ''}${globalSearchModal()}`;
  if (sp) {
    if (S.tab === 'shop') {
      const slot = document.getElementById('pw-main-slot');
      if (slot) slot.appendChild(sp);
      sp.style.display = 'block';
      if (window._shopRender) window._shopRender();
    } else {
      sp.style.display = 'none';
    }
  }
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.t == S.tab));
  document.querySelectorAll('.car').forEach(syncDots);
  centerMonthStrip();
  updateSlFloat();
  animNums(skipAnim);
  if (window.TG) TG.apply();
  if (window.IMG) IMG.hydrate();
}

const scrbCache = new WeakMap();
function scrubAt(box, clientX) {
  let pts; const raw = box.dataset.scrb, hit = scrbCache.get(box);
  if (hit && hit.raw === raw) pts = hit.pts;
  else { try { pts = JSON.parse(decodeURIComponent(raw)) } catch (e) { return } scrbCache.set(box, { raw, pts }) }
  const svg = box.querySelector('svg'), tip = box.querySelector('.scrub-tip'), ln = box.querySelector('.scrub-ln'), dot = box.querySelector('.scrub-dot'), ring = box.querySelector('.scrub-dot-ring');
  if (!svg || !tip || !pts || !pts.length) return;
  const r = svg.getBoundingClientRect(), relX = ((clientX - r.left) / Math.max(r.width, 1)) * 340;
  let best = pts[0], bd = 1e9; pts.forEach(p => { const d = Math.abs(p.x - relX); if (d < bd) { bd = d; best = p } });
  if (tip.dataset.last !== best.flb) { tip.dataset.last = best.flb; vib(4) }
  tip.textContent = best.flb + ' · ' + fmt(best.v);
  const pctX = Math.min(Math.max((best.x / 340) * 100, 14), 86);
  tip.style.left = pctX + '%'; tip.classList.add('on');
  if (ln) { ln.setAttribute('x1', best.x); ln.setAttribute('x2', best.x); ln.setAttribute('opacity', '0.35') }
  const x2 = +(best.x + 0.001).toFixed(3);
  if (ring) { ring.setAttribute('x1', best.x); ring.setAttribute('x2', x2); ring.setAttribute('y1', best.y); ring.setAttribute('y2', best.y); ring.setAttribute('opacity', '1') }
  if (dot) { dot.setAttribute('x1', best.x); dot.setAttribute('x2', x2); dot.setAttribute('y1', best.y); dot.setAttribute('y2', best.y); dot.setAttribute('opacity', '1') }
}
function scrubEnd(box) {
  if (!box) return;
  box.style.touchAction = '';
  box.querySelector('.scrub-tip')?.classList.remove('on');
  box.querySelector('.scrub-ln')?.setAttribute('opacity', '0');
  box.querySelector('.scrub-dot')?.setAttribute('opacity', '0');
  box.querySelector('.scrub-dot-ring')?.setAttribute('opacity', '0');
}
let scrbHold = null;
function clearScrbHold(endVis = false) {
  if (!scrbHold) return;
  clearTimeout(scrbHold.timer);
  const b = scrbHold.box;
  if (endVis) setTimeout(() => scrubEnd(b), 900);
  else if (b) b.style.touchAction = '';
  scrbHold = null;
}
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-scrb]'); if (!b) return;
  if (e.pointerType === 'mouse') { scrubAt(b, e.clientX); return }
  clearScrbHold();
  const st = { box: b, x: e.clientX, y: e.clientY, active: false, timer: 0 };
  st.timer = setTimeout(() => {
    if (!scrbHold || scrbHold !== st) return;
    st.active = true; b.style.touchAction = 'none'; vib(8); scrubAt(b, st.x);
  }, 220);
  scrbHold = st;
});
document.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { const b = e.target.closest('[data-scrb]'); if (b) scrubAt(b, e.clientX); return }
  if (!scrbHold) return;
  if (!scrbHold.active) {
    if (Math.hypot(e.clientX - scrbHold.x, e.clientY - scrbHold.y) > 10) clearScrbHold(false);
    return;
  }
  scrubAt(scrbHold.box, e.clientX);
});
document.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && e.target && e.target.matches && e.target.matches('[data-scrb]')) scrubEnd(e.target) }, true);
document.addEventListener('pointerup', e => {
  if (e.pointerType === 'mouse') { const b = e.target.closest('[data-scrb]'); if (b) setTimeout(() => scrubEnd(b), 900); return }
  if (scrbHold) { const wasActive = scrbHold.active; clearScrbHold(wasActive) }
});
document.addEventListener('pointercancel', () => clearScrbHold(false));

document.addEventListener('click', async e => {
  const sum = e.target.closest('details.ct > summary');
  if (sum && !rmRed()) {
    const det = sum.parentElement, body = det.querySelector('.ct-body');
    if (body) {
      e.preventDefault(); vib(6);
      if (det.open) {
        const h = body.offsetHeight;
        const a = body.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 190, easing: 'cubic-bezier(.22,1,.36,1)' });
        a.onfinish = () => { det.open = false };
      } else {
        det.open = true;
        const h = body.offsetHeight;
        body.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], { duration: 230, easing: 'cubic-bezier(.22,1,.36,1)' });
      }
      return;
    }
  }
  function switchTab(nt) {
    if (!nt) return;
    vib(8);
    S.tab = nt; S.sub = ''; S.mPick = false; S.moreEdit = false;
    draw(); scrollTo(0, 0);
    if (nt === 'inv' && S.inv.length && navigator.onLine !== false) quotes();
    if (nt === 'shop' && window._shopSync) window._shopSync('pull', true);
  }
  const pwNav = e.target.closest('[data-pw-nav]');
  if (pwNav) { switchTab(pwNav.dataset.pwNav); return; }

  const b = e.target.closest('button,[data-y],[data-r],[data-x],[data-n],[data-dn],[data-dot],[data-ex],[data-ex-share],[data-fw],[data-ftog],[data-up-top],[data-sub],[data-mp-open],[data-mp-close],[data-med-tog],[data-med-sz],[data-med-mv],[data-med-reset],[data-hed-tog],[data-hed-mv],[data-hed-vis],[data-hed-reset],[data-quick-gl],[data-w-open],[data-w-view],[data-wv-close],[data-w-edit],[data-w-close],[data-wm],[data-w-save],[data-w-del],[data-w-uncover],[data-w-rm-att],[data-w-rm-pend],[data-wrs],[data-wrc],[data-glf],[data-gls],[data-gl-open],[data-gl-close],[data-gl-zoom],[data-gl-zoom-close],[data-gl-edit],[data-gl-tog],[data-gl-type],[data-gl-prio],[data-gl-save],[data-gl-del],[data-dcs],[data-dcv],[data-dc-edit],[data-dc-del],[data-dc-save],[data-dc-close],[data-cp-open],[data-cp-close],[data-cp-redeem-all],[data-cp-save],[data-cp-del],[data-alert-go],[data-gs-open],[data-gs-close],[data-gs-wr],[data-gs-gl],[data-gs-ym],[data-gs-tab],[data-gs-sub],[data-l],[data-sync],[data-sync-consent],[data-qa-tog],[data-qa-reset],[data-qa-mv],[data-qa-vis]');
  if (!b) { if (!token && ls('rt') && navigator.onLine !== false) refresh().then(ok => ok && load()); return }
  if (b.classList.contains('ms-back') && e.target !== b) return;
  if ('gsOpen' in b.dataset) {
    clearGsTimer();
    vib(6); S.gsOpen = true; S.gsQ = ''; draw(true);
    setTimeout(() => { const el = document.getElementById('gs-input'); el && el.focus() }, 50);
    return;
  }
  if ('gsClose' in b.dataset) {
    clearGsTimer();
    vib(6); S.gsOpen = false; draw(true); return;
  }
  if (b.dataset.gsWr) {
    clearGsTimer();
    vib(8); S.gsOpen = false; S.tab = 'more'; S.sub = 'wr'; S.wViewId = b.dataset.gsWr; draw(); scrollTo(0, 0); return;
  }
  if (b.dataset.gsGl) {
    clearGsTimer();
    vib(8); S.gsOpen = false; S.tab = 'more'; S.sub = 'gl';
    const item = (window._getGoals ? window._getGoals() : []).find(x => x.id === b.dataset.gsGl);
    if (item) { S.glFilter = item.done ? 'done' : 'all'; S.glPendingCover = null; S.glSaving = false; S.glForm = { ...item, coverId: item.coverId || '', coverLink: item.coverLink || '' }; S.glErr = ''; }
    draw(); scrollTo(0, 0); return;
  }
  if (b.dataset.gsYm) {
    clearGsTimer();
    vib(8); S.gsOpen = false; S.tab = 'home'; S.sub = ''; S.ym = +b.dataset.gsYm; draw(); scrollTo(0, 0); return;
  }
  if (b.dataset.gsTab) {
    clearGsTimer();
    vib(8); S.gsOpen = false; S.tab = b.dataset.gsTab; S.sub = ''; draw(); scrollTo(0, 0); return;
  }
  if (b.dataset.gsSub) {
    clearGsTimer();
    vib(8); S.gsOpen = false; S.tab = 'more'; S.sub = b.dataset.gsSub; draw(); scrollTo(0, 0);
    if ((S.sub === 'dc' || S.sub === 'wr') && token && (!S.files || S.files === 'err')) loadFiles();
    return;
  }
  if (b.dataset.alertGo) {
    vib(8);
    const act = b.dataset.alertGo;
    S.tab = 'more'; S.sub = act;
    if (act === 'wr' && b.dataset.alertId) S.wViewId = b.dataset.alertId;
    draw(); scrollTo(0, 0);
    if ((act === 'dc' || act === 'wr') && token && (!S.files || S.files === 'err')) loadFiles();
    return;
  }
  if (b.dataset.dcs !== undefined) {
    vib(6); S.dcStatus = b.dataset.dcs; draw(); return;
  }
  if (b.dataset.wView) {
    vib(6); S.wViewId = b.dataset.wView; draw(true); return;
  }
  if ('wvClose' in b.dataset) {
    vib(6); S.wViewId = ''; draw(true); return;
  }
  if ('wOpen' in b.dataset) {
    vib(8);
    S.wViewId = ''; S.wPendingCover = null; S.wPendingFiles = []; S.wSaving = false; S.wErr = '';
    S.wForm = { id: '', name: '', category: W_CATS[0], newCatMode: false, newCatName: '', store: '', price: '', purchaseDate: todayISO(), months: 24, customMode: false, notes: '', coverId: '', coverLink: '', attachments: [], fileId: '', fileName: '', fileLink: '' };
    draw(true);
    setTimeout(() => { const el = document.getElementById('wf-name'); el && el.focus() }, 60);
    return;
  }
  if (b.dataset.wEdit) {
    vib(8);
    const wList = getAllWarranties();
    const w = wList.find(x => x.id === b.dataset.wEdit);
    if (w) {
      const presets = [0, 12, 24, 36, 60];
      S.wViewId = ''; S.wPendingCover = null; S.wPendingFiles = []; S.wSaving = false; S.wErr = '';
      S.wForm = { ...w, category: wCatOf(w), newCatMode: false, newCatName: '', attachments: [...w.attachments], customMode: !presets.includes(Number(w.months) || 0) };
      draw(true);
    }
    return;
  }
  if ('wClose' in b.dataset) {
    if (S.wSaving) return;
    vib(6); S.wForm = null; S.wPendingCover = null; S.wPendingFiles = []; S.wErr = ''; draw(true); return;
  }
  if (b.id === 'wf-cover-trig') {
    const inp = document.getElementById('wf-cover-inp'); if (inp) inp.click(); return;
  }
  if (b.id === 'wf-cover-cam-trig') {
    const inp = document.getElementById('wf-cover-cam'); if (inp) inp.click(); return;
  }
  if (b.id === 'wf-file-trig') {
    const inp = document.getElementById('wf-file'); if (inp) inp.click(); return;
  }
  if (b.id === 'wf-file-cam-trig') {
    const inp = document.getElementById('wf-file-cam'); if (inp) inp.click(); return;
  }
  if ('wUncover' in b.dataset && S.wForm) {
    vib(6); S.wForm.coverId = ''; S.wForm.coverLink = ''; draw(true); return;
  }
  if (b.dataset.wRmAtt !== undefined && S.wForm) {
    vib(6);
    const idx = +b.dataset.wRmAtt;
    if (Array.isArray(S.wForm.attachments)) S.wForm.attachments.splice(idx, 1);
    draw(true); return;
  }
  if (b.dataset.wRmPend !== undefined && S.wForm) {
    vib(6);
    const idx = +b.dataset.wRmPend;
    if (Array.isArray(S.wPendingFiles)) S.wPendingFiles.splice(idx, 1);
    draw(true); return;
  }
  if (b.dataset.wrs !== undefined) { vib(6); S.wrStatus = b.dataset.wrs; draw(); return }
  if (b.dataset.glf !== undefined) { vib(6); S.glFilter = b.dataset.glf; draw(true); return }
  if ('gls' in b.dataset) {
    vib(6);
    const order = ['prio', 'cost_desc', 'cost_asc'];
    S.glSort = order[(order.indexOf(S.glSort || 'prio') + 1) % order.length];
    draw(true); return;
  }
  if ('glOpen' in b.dataset) {
    vib(8);
    S.glErr = ''; S.glPendingCover = null; S.glSaving = false;
    S.glForm = { id: '', type: 'buy', title: '', priority: 5, cost: '', saved: '', done: false, notes: '', coverId: '', coverLink: '' };
    draw(true);
    setTimeout(() => { const el = document.getElementById('gl-f-title'); el && el.focus() }, 60);
    return;
  }
  if (b.dataset.glZoom) {
    e.stopPropagation();
    vib(6); S.glZoomUrl = b.dataset.glZoom; S.glZoomTitle = b.dataset.glZoomTitle || 'תמונת יעד'; draw(true); return;
  }
  if ('glZoomClose' in b.dataset) {
    vib(6); S.glZoomUrl = ''; S.glZoomTitle = ''; draw(true); return;
  }
  if (b.dataset.glEdit) {
    vib(8);
    const item = (window._getGoals ? window._getGoals() : []).find(x => x.id === b.dataset.glEdit);
    if (item) { S.glErr = ''; S.glPendingCover = null; S.glSaving = false; S.glForm = { ...item, coverId: item.coverId || '', coverLink: item.coverLink || '' }; draw(true); }
    return;
  }
  if ('glClose' in b.dataset) {
    if (S.glSaving) return;
    vib(6); S.glForm = null; S.glPendingCover = null; S.glErr = ''; draw(true); return;
  }
  if (b.id === 'gl-f-cover-trig' && S.glForm) {
    const inp = document.getElementById('gl-f-cover-inp'); if (inp) inp.click(); return;
  }
  if (b.id === 'gl-f-cover-cam-trig' && S.glForm) {
    const inp = document.getElementById('gl-f-cover-cam'); if (inp) inp.click(); return;
  }
  if ('glUncover' in b.dataset && S.glForm) {
    vib(6); syncGlFormFromDom(); S.glPendingCover = null; S.glForm.coverId = ''; S.glForm.coverLink = ''; draw(true); return;
  }
  if (b.dataset.glType && S.glForm) {
    vib(6);
    syncGlFormFromDom();
    S.glForm.type = b.dataset.glType === 'do' ? 'do' : 'buy';
    draw(true); return;
  }
  if (b.dataset.glPrio && S.glForm) {
    vib(6);
    syncGlFormFromDom();
    S.glForm.priority = Number(b.dataset.glPrio) || 5;
    draw(true); return;
  }
  if ('glOrdTog' in b.dataset) {
    vib(8); S.glOrderEdit = !S.glOrderEdit; draw(true); return;
  }
  if ('glOrdReset' in b.dataset) {
    vib(8); S.glOrder = null; ls('gl_order', null); draw(true); return;
  }
  if (b.dataset.glMv) {
    vib(6);
    const [id, dirStr] = b.dataset.glMv.split(':');
    const dir = Number(dirStr) || 0;
    const all = window._getGoals ? window._getGoals() : [];
    const flt = S.glFilter || 'all';
    const vis = getOrderedGoals(all.filter(g => {
      if (flt === 'do') return !g.done && g.type === 'do';
      if (flt === 'buy') return !g.done && g.type === 'buy';
      if (flt === 'done') return !!g.done;
      return !g.done;
    }));
    const curPos = vis.findIndex(g => g.id === id);
    const ni = curPos + dir;
    if (curPos >= 0 && ni >= 0 && ni < vis.length) {
      const fullOrder = getGoalOrderIds(all);
      const aId = vis[curPos].id;
      const bId = vis[ni].id;
      const ia = fullOrder.indexOf(aId);
      const ib = fullOrder.indexOf(bId);
      if (ia !== -1 && ib !== -1) {
        const tmp = fullOrder[ia];
        fullOrder[ia] = fullOrder[ib];
        fullOrder[ib] = tmp;
        saveGoalOrderIds(fullOrder);
        S.glSort = 'manual';
        draw(true);
      }
    }
    return;
  }
  if ('cpOrdTog' in b.dataset) {
    vib(8); S.cpOrderEdit = !S.cpOrderEdit; draw(true); return;
  }
  if ('cpOrdReset' in b.dataset) {
    vib(8); S.cpOrder = null; ls('cp_order', null); draw(true); return;
  }
  if (b.dataset.cpMv) {
    vib(6);
    const [idxStr, dirStr] = b.dataset.cpMv.split(':');
    const idx = Number(idxStr), dir = Number(dirStr) || 0;
    const ordered = getOrderedCoupons(S.cp);
    const ni = idx + dir;
    if (idx >= 0 && ni >= 0 && ni < ordered.length) {
      const keys = ordered.map(x => cpKeyOf(x.c));
      const tmp = keys[idx];
      keys[idx] = keys[ni];
      keys[ni] = tmp;
      saveCouponOrderKeys(keys);
      draw(true);
    }
    return;
  }
  if (b.dataset.glTog) {
    vib(10);
    const item = (window._getGoals ? window._getGoals() : []).find(x => x.id === b.dataset.glTog);
    if (item && window._saveGoal) {
      window._saveGoal({ ...item, done: !item.done });
      showToast(!item.done ? 'היעד סומן כהושג 🎉' : 'היעד הוחזר לפתוחים');
      draw(true);
    }
    return;
  }
  if ('glSave' in b.dataset && S.glForm && !S.glSaving) {
    vib(10);
    const title = (document.getElementById('gl-f-title')?.value || '').trim();
    const cost = Math.max(0, Number(document.getElementById('gl-f-cost')?.value) || 0);
    const saved = Math.max(0, Number(document.getElementById('gl-f-saved')?.value) || 0);
    const notes = (document.getElementById('gl-f-notes')?.value || '').trim();
    if (!title) { S.glErr = 'נא להזין שם יעד או רכישה'; draw(true); return; }
    const id = S.glForm.id || ('g_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    let coverId = S.glForm.coverId || '';
    let coverLink = S.glForm.coverLink || '';
    if (S.glPendingCover) {
      S.glSaving = true; S.glErr = ''; draw(true);
      try {
        if (typeof uploadReceiptToDrive === 'function' && token) {
          const up = await uploadReceiptToDrive(S.glPendingCover, { name: `${title} (תמונת יעד)`, store: '', purchaseDate: todayISO() });
          coverId = up.id || '';
          coverLink = up.webViewLink || (coverId ? `https://drive.google.com/file/d/${coverId}/view` : '');
        } else {
          const prep = await prepareUploadBlob(S.glPendingCover, 900, 120000);
          const reader = new FileReader();
          coverLink = await new Promise((res, rej) => {
            reader.onload = () => res(String(reader.result || ''));
            reader.onerror = () => rej(new Error('שגיאה בקריאת התמונה'));
            reader.readAsDataURL(prep.blob);
          });
        }
      } catch (err) {
        S.glSaving = false;
        S.glErr = (err && err.message) ? err.message : 'שגיאה בהעלאת התמונה';
        draw(true); return;
      }
      S.glSaving = false;
    }
    if (window._saveGoal) {
      window._saveGoal({
        id,
        type: S.glForm.type === 'do' ? 'do' : 'buy',
        title,
        priority: Number(S.glForm.priority) || 5,
        cost,
        saved,
        done: !!S.glForm.done,
        notes,
        coverId,
        coverLink
      });
    }
    S.glForm = null; S.glPendingCover = null; S.glErr = '';
    showToast('היעד נשמר ✓');
    draw(true); return;
  }
  if (b.dataset.glDel) {
    if (confirm('למחוק יעד זה?')) {
      vib(10);
      if (window._deleteGoal) window._deleteGoal(b.dataset.glDel);
      S.glForm = null; S.glErr = '';
      showToast('היעד נמחק');
      draw(true);
    }
    return;
  }
  if (b.dataset.wrc !== undefined) { vib(6); S.wrCat = decodeURIComponent(b.dataset.wrc); draw(); return }
  if (b.dataset.wm !== undefined && S.wForm) {
    vib(6);
    if (b.dataset.wm === 'custom') {
      S.wForm.customMode = true;
      updateWarrantyPreviewDom();
      setTimeout(() => { const el = document.getElementById('wf-custom-m'); el && el.focus() }, 30);
    } else {
      S.wForm.customMode = false;
      S.wForm.months = Number(b.dataset.wm) || 0;
      updateWarrantyPreviewDom();
    }
    return;
  }
  if ('wSave' in b.dataset) { vib(10); saveWarrantyAction(); return }
  if (b.dataset.wDel) {
    if (confirm('למחוק רשומת אחריות זו? (הקובץ בדרייב יישמר)')) {
      vib(10);
      if (window._deleteWarranty) window._deleteWarranty(b.dataset.wDel);
      S.wForm = null; S.wPendingCover = null; S.wPendingFiles = []; S.wErr = '';
      draw();
    }
    return;
  }
  if ('upTop' in b.dataset) { scrollTo({ top: 0, behavior: 'smooth' }); return }
  if ('mpOpen' in b.dataset) { vib(6); S.mPick = true; draw(); return }
  if ('mpClose' in b.dataset) { vib(6); S.mPick = false; draw(); return }
  if ('medTog' in b.dataset) { vib(8); S.moreEdit = !S.moreEdit; draw(); return }
  if ('medReset' in b.dataset) { vib(8); S.moreLayout = null; ls('more_layout', null); draw(); return }
  if ('hedTog' in b.dataset) { vib(8); S.homeEdit = !S.homeEdit; draw(); return }
  if ('hedReset' in b.dataset) { vib(8); S.homeLayout = null; ls('home_layout', null); draw(); return }
  if (b.dataset.hedMv) {
    vib(6); const [idx, dir] = b.dataset.hedMv.split(':').map(Number), list = getHomeList(), ni = idx + dir;
    if (ni >= 0 && ni < list.length) { const tmp = list[idx]; list[idx] = list[ni]; list[ni] = tmp; saveHomeList(list); draw() }
    return;
  }
  if (b.dataset.hedVis) {
    vib(6); const list = getHomeList(), it = list.find(x => x.id === b.dataset.hedVis);
    if (it) { it.hidden = !it.hidden; saveHomeList(list); draw() }
    return;
  }
  if ('qaTog' in b.dataset) { vib(8); S.qaEdit = !S.qaEdit; draw(true); return }
  if ('qaReset' in b.dataset) { vib(8); S.qaLayout = null; ls('qa_layout', null); draw(true); return }
  if (b.dataset.qaMv) {
    vib(6); const [idx, dir] = b.dataset.qaMv.split(':').map(Number), list = getQaList(), ni = idx + dir;
    if (ni >= 0 && ni < list.length) { const tmp = list[idx]; list[idx] = list[ni]; list[ni] = tmp; saveQaList(list); draw(true) }
    return;
  }
  if (b.dataset.qaVis) {
    vib(6); const list = getQaList(), it = list.find(x => x.id === b.dataset.qaVis);
    if (it) { it.hidden = !it.hidden; saveQaList(list); draw(true) }
    return;
  }
  if ('quickGl' in b.dataset) {
    vib(8); S.tab = 'more'; S.sub = 'gl'; S.glErr = ''; S.glPendingCover = null; S.glSaving = false;
    S.glForm = { id: '', type: 'buy', title: '', priority: 5, cost: '', saved: '', done: false, notes: '', coverId: '', coverLink: '' };
    draw(); scrollTo(0, 0);
    setTimeout(() => { const el = document.getElementById('gl-f-title'); el && el.focus() }, 60);
    return;
  }
  if (b.dataset.medSz) {
    vib(6); const list = getMoreList(), it = list.find(x => x.id === b.dataset.medSz);
    if (it) { it.wide = !it.wide; saveMoreList(list); draw() }
    return;
  }
  if (b.dataset.medMv) {
    vib(6); const [idx, dir] = b.dataset.medMv.split(':').map(Number), list = getMoreList(), ni = idx + dir;
    if (ni >= 0 && ni < list.length) { const tmp = list[idx]; list[idx] = list[ni]; list[ni] = tmp; saveMoreList(list); draw() }
    return;
  }
  if (b.dataset.fw && S.fire) {
    vib(6); const [k, v] = b.dataset.fw.split(':'); S.fire[k] = +v; ls('fire_cfg', JSON.stringify(S.fire)); draw(); return;
  }
  if (b.dataset.ftog && S.fire) {
    vib(6); const k = b.dataset.ftog; S.fire[k] = !S.fire[k]; ls('fire_cfg', JSON.stringify(S.fire)); draw(); return;
  }
  if ('freset' in b.dataset) { vib(8); S.fire = null; ls('fire_cfg', null); draw(); return }
  if ('exShare' in b.dataset) {
    vib(8);
    const url = location.origin + location.pathname + '#excl=' + encodeURIComponent(JSON.stringify([...S.excl]));
    if (navigator.share) navigator.share({ title: 'סימוני הוצאות חד-פעמיות', url }).catch(() => { });
    else if (navigator.clipboard) { navigator.clipboard.writeText(url); b.textContent = 'הקישור הועתק ✓' }
    return;
  }
  if (b.dataset.ex !== undefined) {
    e.stopPropagation(); vib(8);
    const k = decodeURIComponent(b.dataset.ex), se = b.dataset.se === '1';
    if (se) { S.unexcl.has(k) ? S.unexcl.delete(k) : S.unexcl.add(k) }
    else { S.excl.has(k) ? S.excl.delete(k) : S.excl.add(k) }
    saveExcl(); draw(); return;
  }
  if (b.dataset.dot !== undefined) {
    const k = +b.dataset.dot, car = b.parentElement?.previousElementSibling;
    if (car && car.classList.contains('car')) {
      vib(6);
      const sl = car.querySelectorAll('.sl')[k];
      if (sl) sl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
    return;
  }
  if ('qclr' in b.dataset) { vib(6); clearTimeout(qTimer); S.pv.q = ''; S.pv.dr = null; draw(true); const inp = document.querySelector('input[data-q]'); if (inp) inp.focus(); return }
  if ('syncConsent' in b.dataset) { vib(10); if (navigator.onLine === false) { showToast('אין חיבור לאינטרנט — מוצגים נתונים שמורים', 'err'); return } login(true); return }
  if ('sync' in b.dataset) { forceReload = true; vib(10); if (navigator.onLine === false) { showToast('אין חיבור לאינטרנט — מוצגים נתונים שמורים', 'err'); return } login(!!S.scopeErr); return }
  if ('themeTog' in b.dataset) {
    vib(6);
    const next = isDarkTheme() ? 'light' : 'dark';
    ls('theme', next);
    applyTheme(next);
    draw(true);
    return;
  }
  if ('eye' in b.dataset) { vib(8); S.hide = !S.hide; ls('hide', S.hide ? '1' : '0'); draw(); if (window._shopRender) window._shopRender() }
  if (b.dataset.t) { switchTab(b.dataset.t); return; }
  if (b.dataset.dn !== undefined) { vib(6); const c = decodeURIComponent(b.dataset.dn); S.dnSel = (!c || S.dnSel === c) ? null : c; draw(); return }
  if (b.dataset.sc) {
    const M = salMap();
    if (M) {
      vib(6);
      const base = salCalc({}), bi = getSalBaseInfo(M, base), [k, d] = b.dataset.sc.split(':');
      ensureSalSv(M, bi);
      sv.c[+k] = Math.max(0, (+sv.c[+k] || 0) + +d);
      commitSalSv(bi);
      scheduleSalCpSync();
      draw(true);
    }
    return;
  }
  if ('sreset' in b.dataset) {
    vib(8);
    const M = salMap();
    if (M) {
      const base = salCalc({}), bi = getSalBaseInfo(M, base);
      sv = { c: [...bi.baseC], w: bi.w0, baseSig: bi.sig, dirty: false, updatedAt: Date.now() };
      saveSalSvLocal(true);
      scheduleSalBackup();
      scheduleSalCpSync();
    } else {
      sv = null; ls(SAL_SV_KEY, null);
    }
    draw(true);
    return;
  }
  if (b.dataset.pr) { vib(6); setPr(b.dataset.pr); draw() }
  if (b.dataset.by) { vib(6); S.pv.by = b.dataset.by; S.pv.dr = null; draw() }
  if (b.dataset.rows) { vib(6); S.pv.rows = b.dataset.rows; S.pv.dr = null; draw() }
  if (b.dataset.cat) { vib(6); const c = decodeURIComponent(b.dataset.cat), s = S.pv.sel; s.includes(c) ? s.splice(s.indexOf(c), 1) : s.push(c); S.pv.dr = null; draw() }
  if (b.dataset.x) { vib(6); const P = S.pv, c = decodeURIComponent(b.dataset.x), o = P.open, op = o.includes(c); op ? o.splice(o.indexOf(c), 1) : o.push(c); P.dr = op ? (P.dr && P.dr.r == c && P.dr.p == null ? null : P.dr) : { r: c, k: 'c', p: null }; draw(); if (!op) toDr(); return }
  if (b.dataset.n) { vib(6); const P = S.pv, r = decodeURIComponent(b.dataset.n), same = P.dr && P.dr.r == r && P.dr.k == b.dataset.k && P.dr.p == null; P.dr = same ? null : { r, k: b.dataset.k, p: null }; draw(); if (!same) toDr(); return }
  if ('up' in b.dataset) { const t = document.getElementById('tb'); t && t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return }
  if ('pk' in b.dataset) { S.pick = null; draw() }
  if (b.dataset.od) openDoc(decodeURIComponent(b.dataset.od), decodeURIComponent(b.dataset.op || ''));
  if (b.dataset.r) { vib(6); S.pv.dr = { r: decodeURIComponent(b.dataset.r), k: b.dataset.k, p: b.dataset.p === '' ? null : +b.dataset.p }; draw(); toDr() }
  if ('fl' in b.dataset) loadFiles();
  if ('sub' in b.dataset) { vib(8); S.sub = b.dataset.sub; draw(); scrollTo(0, 0); if (S.sub == 'dc' && token && (!S.files || S.files === 'err')) loadFiles(); if (S.sub == 'wr') { if (token && (!S.files || S.files === 'err')) loadFiles(); if (window._shopSync) window._shopSync('pull', true) } if (S.sub == 'sl') { if (salCpPendingPush || ls(SALCP_DIRTY_KEY) === '1') syncSalCpToDrive(); else if (token) getSalCpBuffer('salcp').then(buf => { if (buf) { applySalCpData(parseSalCpBuffer(buf)); saveSnap(); if (fileSig.salcp) ls('fm_salcp', fileSig.salcp); } S.salCpErr = ''; draw(true); }).catch(e => { S.salCpErr = (e && e.message) ? e.message : String(e || ''); draw(true); }); } }
  if ('dcf' in b.dataset) { vib(6); S.dcf = decodeURIComponent(b.dataset.dcf); draw() }
  if (b.dataset.l) open(fixDriveUrl(decodeURIComponent(b.dataset.l)), '_blank', 'noopener');

  if (b.dataset.y) { vib(8); S.ym = +b.dataset.y; S.dnSel = null; S.mPick = false; draw() }
  if (b.dataset.dcv) { vib(6); S.dcView = b.dataset.dcv; draw(true); return; }
  if (b.dataset.dcEdit) {
    vib(6);
    const nm = decodeURIComponent(b.dataset.dcEdit);
    const existing = S.docs.find(x => String(x['שם'] || '').trim() === nm);
    S.dcForm = existing ? { ...existing, _origName: nm } : { 'שם': nm, 'קטגוריה': '', 'אדם': '', 'תוקף עד': '', 'קישור': '', _origName: nm };
    draw(true); return;
  }
  if ('dcClose' in b.dataset) { vib(6); S.dcForm = null; draw(true); return; }
  if ('dcSave' in b.dataset && S.dcForm) {
    vib(8);
    const upd = {
      'שם': (document.getElementById('dc-f-name')?.value || '').trim() || S.dcForm._origName,
      'קטגוריה': (document.getElementById('dc-f-cat')?.value || '').trim(),
      'אדם': (document.getElementById('dc-f-who')?.value || '').trim(),
      'תוקף עד': (document.getElementById('dc-f-exp')?.value || '').trim(),
      'קישור': (document.getElementById('dc-f-link')?.value || '').trim()
    };
    const idx = S.docs.findIndex(x => String(x['שם'] || '').trim() === S.dcForm._origName);
    if (idx >= 0) S.docs[idx] = { ...S.docs[idx], ...upd };
    else S.docs.unshift(upd);
    saveSnap(); S.dcForm = null; showToast('פרטי המסמך עודכנו ✓'); draw(true); return;
  }
  if (b.dataset.dcDel) {
    const nm = decodeURIComponent(b.dataset.dcDel);
    if (confirm(`להסיר את "${nm}" מרשימת המסמכים?`)) {
      vib(10);
      S.docs = S.docs.filter(x => String(x['שם'] || '').trim() !== nm);
      saveSnap(); showToast('המסמך הוסר'); draw(true);
    }
    return;
  }
  if (b.dataset.cpOpen !== undefined) {
    vib(6); S.cpIdx = +b.dataset.cpOpen; S.cpEdit = false; draw(true); return;
  }
  if ('cpClose' in b.dataset) {
    vib(6); S.cpIdx = null; S.cpEdit = false; draw(true); return;
  }
  if ('cpAddOpen' in b.dataset) {
    vib(8); S.cpAddOpen = true; S.cpIdx = null; draw(true);
    setTimeout(() => { const el = document.getElementById('cp-add-name'); el && el.focus(); }, 60);
    return;
  }
  if ('cpAddClose' in b.dataset) {
    vib(6); S.cpAddOpen = false; draw(true); return;
  }
  if ('cpAddSave' in b.dataset) {
    vib(10);
    const name = (document.getElementById('cp-add-name')?.value || '').trim();
    const amt = Math.max(0, Number(document.getElementById('cp-add-amt')?.value) || 0);
    const code = (document.getElementById('cp-add-code')?.value || '').trim();
    if (!name) { showToast('נא להזין שם קופון / רשת'); return; }
    addNewCouponRow(name, amt, code);
    saveSnap();
    scheduleSalCpSync();
    S.cpAddOpen = false;
    showToast('הקופון נוסף ומסונכרן לדרייב ✓');
    draw(true);
    return;
  }
  if (b.dataset.cpRedeemAll !== undefined) {
    vib(10);
    const idx = +b.dataset.cpRedeemAll;
    if (S.cp[idx]) {
      const curItem = S.cp[idx];
      syncCouponEditToRows(idx, curItem.n, 0, curItem.c || '', true);
      saveSnap(); scheduleSalCpSync(); S.cpIdx = null; showToast('הקופון סומן כנוצל במלואו 🎉'); draw(true);
    }
    return;
  }
  if (b.dataset.cpSave !== undefined) {
    vib(8);
    const idx = +b.dataset.cpSave;
    if (S.cp[idx]) {
      const name = (document.getElementById('cp-f-name')?.value || '').trim() || S.cp[idx].n;
      const amt = Math.max(0, Number(document.getElementById('cp-f-amt')?.value) || 0);
      const code = (document.getElementById('cp-f-code')?.value || '').trim();
      syncCouponEditToRows(idx, name, amt, code, amt <= 0);
      saveSnap(); scheduleSalCpSync(); S.cpIdx = null; showToast('הקופון עודכן ומסונכרן ✓'); draw(true);
    }
    return;
  }
  if (b.dataset.cpDel !== undefined) {
    const idx = +b.dataset.cpDel;
    if (S.cp[idx] && confirm(`למחוק את הקופון "${S.cp[idx].n}"?`)) {
      vib(10);
      const item = S.cp[idx];
      if (Array.isArray(S.salCpRows)) {
        const rIdx = S.salCpRows.findIndex(r => (item._id !== undefined && String(r.id) === String(item._id)) || (r.n === item.n && Math.abs((+r.a || 0) - (+item.a || 0)) < 0.001));
        if (rIdx >= 0) S.salCpRows.splice(rIdx, 1);
      }
      S.cp.splice(idx, 1);
      saveSnap(); scheduleSalCpSync(); S.cpIdx = null; showToast('הקופון נמחק'); draw(true);
    }
    return;
  }
  if (b.dataset.c !== undefined) {
    vib(10); const c = S.cp[+b.dataset.c];
    const code = String(c && c.c || '').trim(), url = cpUrlOf(code);
    if (url) { open(url, '_blank', 'noopener'); return; }
    if (code) {
      const onCopied = () => { b.textContent = 'הועתק ✓'; b.classList.add('ok'); showToast('קוד הקופון הועתק ללוח ✓') };
      const copyFallback = () => {
        const ta = document.createElement('textarea');
        ta.value = code; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { if (document.execCommand('copy')) onCopied(); } catch (err) { }
        ta.remove();
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(onCopied).catch(copyFallback);
      } else {
        copyFallback();
      }
    }
    return;
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target && e.target.id === 'gs-input') {
    e.preventDefault();
    clearGsTimer();
    S.gsQ = e.target.value;
    renderGlobalSearchResults();
    return;
  }
  if (e.key !== 'Escape') return;
  if (S.gsOpen) { clearGsTimer(); S.gsOpen = false; draw(true); return }
  if (S.mPick) { S.mPick = false; draw(true); return }
  if (S.wForm) { if (S.wSaving) return; S.wForm = null; S.wPendingCover = null; S.wPendingFiles = []; S.wErr = ''; draw(true); return }
  if (S.wViewId) { S.wViewId = ''; draw(true); return }
  if (S.dcForm) { S.dcForm = null; draw(true); return }
  if (S.cpIdx !== null && S.cpIdx !== undefined) { S.cpIdx = null; S.cpEdit = false; draw(true); return }
  if (S.glForm) { if (S.glSaving) return; S.glForm = null; S.glPendingCover = null; S.glErr = ''; draw(true); return }
  if (S.pick) { S.pick = null; draw(true); return }
});

window._onShopLoaded = () => {
  if (!$('nav').hidden && (S.tab === 'home' || (S.tab === 'more' && !S.sub))) drawKeepScroll();
};

(function boot() {
  S.hide = ls('hide') == '1';
  applyTheme(ls('theme') || '');
  try { matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { if (!S.theme && !$('nav').hidden) draw(true) }) } catch (e) { }
  try { const ex = JSON.parse(ls('excl')); if (Array.isArray(ex)) S.excl = new Set(ex) } catch (e) { }
  try { const uex = JSON.parse(ls('unexcl')); if (Array.isArray(uex)) S.unexcl = new Set(uex) } catch (e) { }
  if (location.hash.startsWith('#excl=')) {
    try {
      const imp = JSON.parse(decodeURIComponent(location.hash.slice(6)));
      if (Array.isArray(imp)) { imp.forEach(k => S.excl.add(k)); saveExcl() }
      history.replaceState(null, '', location.pathname + location.search);
    } catch (e) { }
  }
  try { const ml = JSON.parse(ls('more_layout')); if (Array.isArray(ml)) S.moreLayout = ml } catch (e) { }
  try { const hl = JSON.parse(ls('home_layout')); if (Array.isArray(hl)) S.homeLayout = hl } catch (e) { }
  try { const ql = JSON.parse(ls('qa_layout')); if (Array.isArray(ql)) S.qaLayout = ql } catch (e) { }
  try { const fc = JSON.parse(ls('fire_cfg')); if (fc && typeof fc === 'object') S.fire = fc } catch (e) { }
  loadSalLocal();
  let hasSnap = false;
  try { const d = JSON.parse(ls('data')); hasSnap = rehydrateSnap(d) } catch (e) { }
  if (S.sal && Object.keys(S.sal).length) {
    saveSalTplLocal();
    syncSalSvWithSheet();
  }
  if (hasSnap || salMap() || (navigator.onLine === false && (ls('gd') === '1' || ls('rt')))) {
    if (!S.pv.from) setPr('12');
    if (!S.exp.length && salMap()) { S.tab = 'more'; S.sub = 'sl' }
    $('nav').hidden = false;
    draw();
  }
  try { const t = JSON.parse(ls('tok')); if (t && t.e > Date.now()) token = t.t } catch (e) { }
  if (navigator.onLine !== false) {
    initXlsxWorker();
    if (token) load();
    else if (ls('rt')) refresh().then(ok => { if (ok) load(); else if ($('nav').hidden) fail('פג תוקף החיבור לדרייב, יש להתחבר מחדש') });
  }
  window.addEventListener('offline', () => { if (!$('nav').hidden) draw(true) });
  window.addEventListener('online', () => {
    if (!$('nav').hidden) draw(true);
    if (salPendingPush || ls(SAL_DIRTY_PUSH_KEY) === '1') scheduleSalBackup(300);
    if (salCpPendingPush || ls(SALCP_DIRTY_KEY) === '1') scheduleSalCpSync(300);
    if (token || ls('rt')) {
      if (!S.syncAt || Date.now() - S.syncAt > 5 * 60 * 1e3) {
        (token ? Promise.resolve(true) : refresh()).then(ok => ok && load());
      }
    }
  });
  setInterval(() => { if (document.visibilityState == 'visible' && navigator.onLine !== false && ls('rt')) refresh() }, 40 * 60 * 1e3);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState == 'visible' && navigator.onLine !== false) {
      if (ls('rt')) { let t; try { t = JSON.parse(ls('tok')) } catch (e) { } if (!t || t.e < Date.now()) refresh().then(ok => ok && load()) }
      if (S.tab === 'shop' && window._shopSync) window._shopSync('pull', true);
      if (S.tab === 'more' && S.sub === 'sl') { if (salCpPendingPush || ls(SALCP_DIRTY_KEY) === '1') syncSalCpToDrive(); else if (!S.salCpLoaded) syncSalDrive('pull'); else if (token) getSalCpBuffer('salcp').then(buf => { if (buf) { applySalCpData(parseSalCpBuffer(buf)); saveSnap(); if (fileSig.salcp) ls('fm_salcp', fileSig.salcp); S.salCpErr = ''; draw(true); } }).catch(() => {}); }
    }
  });
})();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    if (reg.update) reg.update().catch(() => { });
  }).catch(() => { });
}


