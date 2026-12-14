/* xlsx-worker.js — Background Excel Parser for My Money PWA */
let xlsxLoaded = false;

function ensureXlsx(customUrl) {
  if (xlsxLoaded && typeof XLSX !== 'undefined') return;
  const candidates = [
    customUrl,
    'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'
  ].filter(Boolean);

  for (const url of candidates) {
    try {
      importScripts(url);
      if (typeof XLSX !== 'undefined') {
        xlsxLoaded = true;
        return;
      }
    } catch (e) {}
  }
  throw new Error('לא ניתן לטעון את ספריית SheetJS ברקע');
}

const fix = d => new Date(d.getTime() + 432e5);
const ymOf = d => {
  const fd = fix(d);
  return fd.getFullYear() * 100 + fd.getMonth() + 1;
};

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

function wDate(v) {
  if (v instanceof Date) return isNaN(+v) ? null : v;
  if (typeof v === 'number' && v > 20000 && v < 100000) {
    const d = new Date(Math.round((v - 25569) * 864e5));
    return isNaN(+d) ? null : d;
  }
  if (typeof v === 'string' && v.trim()) {
    return parseLocalDate(v.trim());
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
  const d = wDate(s);
  return d ? ymOf(d) : 0;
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
function parseExp(wb) {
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
      return (cellCache[key] = typeof v === 'string' ? v : wNum(v));
    }
    if (typeof c.v === 'string') return (cellCache[key] = c.v);
    return (cellCache[key] = wNum(c.v));
  };
  const readNumCell = (targetWs, shName, row, colIdx, rowNum) => {
    const raw = row ? row[colIdx] : undefined;
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
    if (raw !== undefined && raw !== null && raw !== '') {
      const p = wNum(raw);
      if (p) return p;
    }
    if (targetWs) {
      const addr = colS(colIdx) + rowNum;
      const c = targetWs[addr];
      if (c && c.f) return wNum(getSheetVal(shName, addr));
      if (c && c.w) return wNum(c.w);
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
    const amt = wNum(x[1]);
    const dt = wDate(x[4]);
    const cat = String(x[2] || '').trim();
    if (amt > 0 && cat && dt) {
      const fd = fix(dt);
      const sheetExcl = /חד[\s-]?פעמי|חריג/.test(`${x[0] || ''} ${x[3] || ''} ${x[5] || ''}`);
      exp.push({ t: String(x[0] || ''), a: amt, c: cat, ym: fd.getFullYear() * 100 + fd.getMonth() + 1, d: fd.getDate(), sheetExcl });
    }
    const cpAmt = typeof x[cj + 1] === 'number' ? x[cj + 1] : wNum(x[cj + 1]);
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
  const bud = {}, sal = {};
  const bs = wb.Sheets['תקציב'];
  if (bs) {
    XLSX.utils.sheet_to_json(bs, { header: 1, raw: true }).forEach(r => {
      if (r && r[0] && typeof r[1] === 'number') bud[String(r[0]).trim()] = r[1];
    });
  }
  if (ws) {
    for (let r = 35; r <= 95; r++) {
      for (const l of 'KLMNOPQR') {
        const cell = ws[l + r];
        if (cell) sal[l + r] = { v: cell.v, f: cell.f };
      }
    }
  }
  return { exp, mon, cp, bud, sal };
}
function parseInv(wb) {
  const toNum = v => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (v === null || v === undefined || v === '') return 0;
    const n = parseFloat(String(v).replace(/,/g, '').replace(/[^\d.\-+eE]/g, '').trim());
    return Number.isFinite(n) ? n : 0;
  };
  const g = n => (wb.Sheets[n] ? XLSX.utils.sheet_to_json(wb.Sheets[n], { cellDates: true }) : []);
  const raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
  const inv = raw.map(r => {
    const out = Object.assign({}, r);
    const val = toNum(r['שווי ₪'] != null && r['שווי ₪'] !== '' ? r['שווי ₪'] : (r['שווי'] != null && r['שווי'] !== '' ? r['שווי'] : r['שווי בש"ח']));
    const qty = toNum(r['כמות'] != null && r['כמות'] !== '' ? r['כמות'] : r['יחידות']);
    const cost = toNum(r['עלות ₪'] != null && r['עלות ₪'] !== '' ? r['עלות ₪'] : (r['עלות'] != null && r['עלות'] !== '' ? r['עלות'] : r['עלות רכישה']));
    const secId = String(r['מספר נייר'] || r['מספר נייר ערך'] || r['סימול'] || r['טיקר'] || r['Symbol'] || '').trim();
    if (val > 0) out['שווי ₪'] = val;
    if (qty > 0) out['כמות'] = qty;
    if (cost > 0) out['עלות ₪'] = cost;
    if (secId) out['מספר נייר'] = secId;
    return out;
  }).filter(r => toNum(r['שווי ₪']) > 0 || toNum(r['כמות']) > 0);
  const pen = g('פנסיה');
  const docs = g('מסמכים');
  return { inv, pen, docs };
}

function parseIns(wb) {
  const sm = wb.Sheets['סיכום'];
  if (!sm || !sm.C6 || !sm.C7) throw new Error('מבנה גיליון ביטוח חיים לא תקין');
  const pr = XLSX.utils.sheet_to_json(wb.Sheets['פרמיות שנתיות'] || wb.Sheets[wb.SheetNames[1]], { header: 1, raw: true }).slice(4, 36);
  const rawSt = wDate(sm.C6.v);
  if (!rawSt) throw new Error('מבנה גיליון ביטוח חיים לא תקין');
  const st = fix(rawSt);
  const yrs = +sm.C7.v || 0;
  const pay = [];
  for (let n = 0; n < yrs * 12; n++) {
    const y = Math.floor(n / 12);
    const r = pr[y] || [];
    const t = (+r[6] || 0) + (+r[7] || 0);
    pay.push({
      d: new Date(st.getFullYear(), st.getMonth() + n, st.getDate()),
      a: t ? Math.floor(t / 12 * 100) / 100 : null
    });
  }
  return {
    yrs,
    pay,
    pr,
    end: new Date(st.getFullYear(), st.getMonth() + yrs * 12, st.getDate())
  };
}

function parseMort(wb) {
  const J = n => (wb.Sheets[n] ? XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, range: 'A1:O400' }) : []);
  const sm = J('סיכום ומצב נוכחי');
  const pl = J('פעימות ואימות מול הבנק');
  const sc = J('לוח סילוקין חודשי');
  const si = J('סימולטור תרחישים ומחזור');
  const D = x => (x instanceof Date ? fix(x) : null);
  const hr = (a, t) => a.findIndex(r => r && r.some(c => String(c || '').trim() == t));
  const va = (a, t) => {
    for (const r of a) {
      const i = r ? r.findIndex(c => String(c || '').includes(t)) : -1;
      if (i >= 0) return r.slice(i + 1).find(c => c !== undefined && c !== null && c !== '');
    }
  };

  const frame = +va(sm, 'סך מסגרת משכנתא מאושרת') || 0;
  const mi = hr(sm, 'מסלול הלוואה');
  const pi = hr(pl, 'מועד משיכה משוער');
  const hi = hr(pl, 'תאריך חיוב בפועל');
  const ci = hr(sc, 'תאריך חיוב');
  const ti = hr(si, 'תרחיש כלכלי');
  const ni = sm.findIndex(r => r && String(r[0] || '').includes('סה"כ תשלומים כוללים'));
  let cum = 0;

  const mix = mi >= 0
    ? [1, 2, 3, 4]
        .map(k => sm[mi + k])
        .filter(r => r && r[0] && typeof +r[1] === 'number' && !isNaN(+r[1]) && +r[1] > 0)
        .map(r => ({ n: String(r[0]), a: +r[1], r: +r[3] || 0, ix: String(r[4] || ''), mech: String(r[5] || ''), dr: +r[6] || 0 }))
    : [];

  const pulses = pi >= 0
    ? [1, 2, 3, 4, 5, 6]
        .map(k => pl[pi + k])
        .filter(r => r && r[0] && typeof +r[2] === 'number' && !isNaN(+r[2]) && +r[2] > 0)
        .map(r => {
          const a = +r[2];
          cum += a;
          return { n: String(r[0]), d: D(r[1]), a, cum, t: String(r[5] || ''), st: String(r[6] || ''), note: String(r[7] || '') };
        })
    : [];

  const hist = hi >= 0
    ? pl.slice(hi + 1, hi + 40)
        .filter(r => r && typeof r[2] === 'number' && typeof r[3] === 'number')
        .map(r => ({ m: r[1], i: r[2], p: r[3], b: r[5], pu: r[6], e: r[7] }))
    : [];

  const pay = ci >= 0
    ? sc.slice(ci + 1)
        .filter(r => r && typeof r[0] === 'number' && r[1] instanceof Date)
        .map(r => ({
          n: r[0],
          d: fix(r[1]),
          y: r[2],
          dr: +r[3] || 0,
          pr: +r[5] || 0,
          it: +r[6] || 0,
          ix: +r[7] || 0,
          tot: (+r[5] || 0) + (+r[6] || 0) + (+r[7] || 0),
          bal: +r[11] || 0
        }))
    : [];

  const sim = ti >= 0
    ? [1, 2, 3, 4]
        .map(k => si[ti + k] || [])
        .filter(r => r[0])
        .map(r => ({ n: String(r[0]), mo: +r[5] || 0, cost: +r[6] || 0 }))
    : [];

  if (!pay.length && !mix.length) throw new Error('מבנה גיליונות המשכנתא לא זוהה');

  return {
    bank: String(va(sm, 'בנק וסניף') || ''),
    val: +va(sm, 'שווי נכס') || 0,
    frame,
    note: ni >= 0 ? [...sm[ni]].reverse().find(c => typeof c === 'string' && c.length > 20) || '' : '',
    mix,
    pulses,
    hist,
    pay,
    sim
  };
}

self.onmessage = e => {
  const { id, type, buffer, xlsxUrl } = e.data || {};
  if (type === 'init') {
    try { ensureXlsx(xlsxUrl); } catch (err) {}
    return;
  }
  try {
    ensureXlsx(xlsxUrl);
    const wb = XLSX.read(new Uint8Array(buffer), { type: 'array', cellDates: true });
    let data;
    if (type === 'exp') data = parseExp(wb);
    else if (type === 'inv') data = parseInv(wb);
    else if (type === 'ins') data = parseIns(wb);
    else if (type === 'mort') data = parseMort(wb);
    else throw new Error('סוג פענוח לא מוכר: ' + type);
    self.postMessage({ id, ok: true, data });
  } catch (err) {
    self.postMessage({ id, ok: false, error: (err && err.message) ? err.message : String(err) });
  }
};