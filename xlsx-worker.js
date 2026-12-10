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

function toMonthYm(v) {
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
  }
  const d = wDate(s);
  return d ? ymOf(d) : 0;
}

function fev(f, get) {
  const T = String(f || '').replace(/^=/, '').match(/"[^"]*"|\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?|(?:\d+\.?\d*|\.\d+)%?|[A-Z][A-Z0-9._]*(?=\()|\bTRUE\b|\bFALSE\b|<=|>=|<>|[-+*\/^(),<>=]/gi) || []; let i = 0;
  const cn = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26) } return s }, cc = s => s.split('').reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0),
    ref = s => { const [a, b] = s.replace(/\$/g, '').toUpperCase().split(':'), p = x => [cc(x.match(/[A-Z]+/)[0]), +x.match(/\d+/)[0]], A1 = p(a), B1 = b ? p(b) : A1, o = []; for (let r = A1[1]; r <= B1[1]; r++)for (let c = A1[0]; c <= B1[0]; c++)o.push(get(cn(c) + r)); return o };
  let E, A, M, P, U, V;
  E = () => { const a = A(), o = T[i]; if (['<', '<=', '>', '>=', '=', '<>'].includes(o)) { i++; const b = A(); return o == '<' ? a < b : o == '<=' ? a <= b : o == '>' ? a > b : o == '>=' ? a >= b : o == '=' ? a == b : a != b } return a };
  A = () => { let a = M(); while (T[i] == '+' || T[i] == '-') { const o = T[i++], b = M(); a = o == '+' ? (+a || 0) + (+b || 0) : (+a || 0) - (+b || 0) } return a };
  M = () => { let a = P(); while (T[i] == '*' || T[i] == '/') { const o = T[i++], b = P(); a = o == '*' ? (+a || 0) * (+b || 0) : ((+b || 0) ? (+a || 0) / (+b || 0) : 0) } return a };
  P = () => { let a = U(); while (T[i] == '^') { i++; a = Math.pow(+a || 0, +U() || 0) } return a };
  U = () => T[i] == '-' ? (i++, -(+U() || 0)) : T[i] == '+' ? (i++, +(+U() || 0)) : V();
  V = () => {
    const t = T[i++]; if (!t) return 0; if (t == '(') { const v = E(); if (T[i] == ')') i++; return v }
    if (t.startsWith('"')) return t.slice(1, -1);
    if (/^(?:TRUE|FALSE)$/i.test(t)) return t.toUpperCase() === 'TRUE';
    if (/^\d|^\./.test(t)) return t.endsWith('%') ? parseFloat(t) / 100 : parseFloat(t);
    if (T[i] == '(' && /^[A-Z][A-Z0-9._]*$/i.test(t)) {
      i++; const args = []; if (T[i] && T[i] != ')') { do { if (T[i] == ',') i++; args.push(E()) } while (T[i] == ',') } if (T[i] == ')') i++; const n = t.toUpperCase(), fl = args.flat().map(x => +x || 0);
      if (n == 'SUM') return fl.reduce((s, x) => s + x, 0);
      if (n == 'AVERAGE') return fl.length ? fl.reduce((s, x) => s + x, 0) / fl.length : 0;
      if (n == 'MAX') return fl.length ? Math.max(...fl) : 0;
      if (n == 'MIN') return fl.length ? Math.min(...fl) : 0;
      if (n == 'IF') return args[0] ? args[1] : (args[2] ?? 0);
      if (n == 'IFS') { for (let j = 0; j < args.length - 1; j += 2) if (args[j]) return args[j + 1]; return 0 }
      if (n == 'AND') return args.flat().every(Boolean);
      if (n == 'OR') return args.flat().some(Boolean);
      if (n == 'NOT') return !args[0];
      if (n == 'XOR') return args.flat().filter(Boolean).length % 2 === 1;
      if (n == 'IFERROR') return Number.isFinite(+args[0]) && args[0] !== '' ? args[0] : (args[1] ?? 0);
      if (n == 'ABS') return Math.abs(+args[0] || 0);
      if (n == 'INT') return Math.floor(+args[0] || 0);
      if (n == 'TRUNC') return Math.trunc(+args[0] || 0);
      if (n == 'SIGN') return Math.sign(+args[0] || 0);
      if (n == 'ROUND') { const v = +args[0] || 0, f10 = Math.pow(10, +args[1] || 0); return (v < 0 ? -1 : 1) * Math.round(Math.abs(v) * f10) / f10 }
      if (n == 'ROUNDUP') { const v = +args[0] || 0, f10 = Math.pow(10, +args[1] || 0); return (v < 0 ? -1 : 1) * Math.ceil(Math.abs(v) * f10) / f10 }
      if (n == 'ROUNDDOWN') { const v = +args[0] || 0, f10 = Math.pow(10, +args[1] || 0); return (v < 0 ? -1 : 1) * Math.floor(Math.abs(v) * f10) / f10 }
      if (n == 'FLOOR' || n == 'FLOOR.MATH') { const v = +args[0] || 0, s = +args[1] || 1; return s ? Math.floor(v / s) * s : 0 }
      if (n == 'CEILING' || n == 'CEILING.MATH') { const v = +args[0] || 0, s = +args[1] || 1; return s ? Math.ceil(v / s) * s : 0 }
      if (n == 'MOD') { const a = +args[0] || 0, b = +args[1] || 0; return b ? a - b * Math.floor(a / b) : 0 }
      if (n == 'POWER') return Math.pow(+args[0] || 0, +args[1] || 0);
      if (n == 'SQRT') return Math.sqrt(Math.max(0, +args[0] || 0));
      if (n == 'SUMPRODUCT') { const arrs = args.map(a => Array.isArray(a) ? a : [a]), len = arrs[0] ? arrs[0].length : 0; let s = 0; for (let k = 0; k < len; k++) s += arrs.reduce((p, a) => p * (+a[k] || 0), 1); return s }
      if (n == 'COUNT') return args.flat().filter(x => typeof x === 'number' && Number.isFinite(x)).length;
      if (n == 'COUNTA') return args.flat().filter(x => x !== '' && x !== null && x !== undefined).length;
      if (n == 'ISBLANK') return args[0] === '' || args[0] === null || args[0] === undefined;
      if (n == 'ISNUMBER') return typeof args[0] === 'number' && Number.isFinite(args[0]);
      return 0
    }
    return t.includes(':') ? ref(t) : get(t.replace(/\$/g, '').toUpperCase())
  };
  return E();
}

function parseExp(wb) {
  const ws = wb.Sheets['ראשי'] || wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true });
  const exp = [], cp = [], bud = {}, sal = {}, monMap = {};
  const gi = (rows[0] || []).findIndex(c => String(c || '').includes('גיפט'));
  const cj = gi >= 0 ? gi : 23;
  let incCol = -1, dtCol = -1, amtCol = -1;
  for (let hr = 0; hr < Math.min(3, rows.length); hr++) {
    const r = rows[hr] || [];
    for (let c = 6; c < Math.min(r.length, cj); c++) {
      const txt = String(r[c] || '').trim();
      if (!txt) continue;
      if (incCol < 0 && /הכנס|משכור/.test(txt) && !/ממוצע|יעד/.test(txt)) incCol = c;
      else if (dtCol < 0 && /חודש|תאריך/.test(txt)) dtCol = c;
      else if (amtCol < 0 && /הוצא/.test(txt) && !/ממוצע|יעד/.test(txt)) amtCol = c;
    }
  }
  if (incCol < 0) incCol = 13;
  if (dtCol < 0 || dtCol >= incCol) dtCol = 9;
  if (amtCol < 0 || amtCol === dtCol || amtCol === incCol) amtCol = dtCol === 9 ? 11 : dtCol + 2;

  const wNum = v => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (v === null || v === undefined || v === '') return 0;
    const n = parseFloat(String(v).replace(/,/g, '').replace(/[^\d.\-+eE]/g, '').trim());
    return Number.isFinite(n) ? n : 0;
  };
  const colS = n => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const cellCache = {}, vis = new Set();
  const getWsVal = addr => {
    if (addr in cellCache) return cellCache[addr];
    if (vis.has(addr) || !ws) return 0;
    const c = ws[addr];
    if (!c) return 0;
    if (typeof c.v === 'number' && Number.isFinite(c.v)) return (cellCache[addr] = c.v);
    if (c.f) {
      vis.add(addr);
      const v = fev(c.f, getWsVal);
      vis.delete(addr);
      const out = typeof v === 'number' && Number.isFinite(v) ? v : (typeof v === 'boolean' ? +v : wNum(v));
      return (cellCache[addr] = out);
    }
    return (cellCache[addr] = wNum(c.v));
  };
  const readNumCell = (row, colIdx, rowNum) => {
    const raw = row[colIdx];
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
    if (raw !== undefined && raw !== null && raw !== '') {
      const p = wNum(raw);
      if (p) return p;
    }
    if (ws) {
      const addr = colS(colIdx) + rowNum;
      const c = ws[addr];
      if (c && c.f) return getWsVal(addr);
      if (c && c.w) return wNum(c.w);
    }
    return 0;
  };

  rows.slice(1).forEach((x, idx) => {
    if (!x) return;
    const wAmt = wNum(x[1]);
    const wDt = wDate(x[4]);
    const wCat = String(x[2] || '').trim();
    if (wAmt > 0 && wCat && wDt) {
      const fd = fix(wDt);
      const sheetExcl = /חד[\s-]?פעמי|חריג/.test(`${x[0] || ''} ${x[3] || ''} ${x[5] || ''}`);
      exp.push({
        t: String(x[0] || ''),
        a: wAmt,
        c: wCat,
        ym: fd.getFullYear() * 100 + fd.getMonth() + 1,
        d: fd.getDate(),
        sheetExcl
      });
    }
    const ym = toMonthYm(x[dtCol]);
    if (ym) {
      const rowNum = idx + 2;
      const mAmt = readNumCell(x, amtCol, rowNum);
      const mInc = readNumCell(x, incCol, rowNum);
      if (mInc > 0 || mAmt > 0) monMap[ym] = (monMap[ym] || 0) + Math.max(0, mInc);
    }
    const cpAmt = typeof x[cj + 1] === 'number' ? x[cj + 1] : wNum(x[cj + 1]);
    if (x[cj] && cpAmt > 0 && !String(x[cj]).startsWith('סה')) {
      cp.push({ n: String(x[cj]), a: cpAmt, c: String(x[cj + 2] || '') });
    }
  });
  const mon = Object.entries(monMap).map(([ym, inc]) => ({ ym: +ym, inc })).sort((a, b) => a.ym - b.ym);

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