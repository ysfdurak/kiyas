// Kıyas · dosya okuyucu: xlsx ve csv
// DOM'a, ağa ya da dosya sistemine dokunmaz; web ve MCP aynı dosyayı kullanır.
// xlsx için dış kütüphane yok: JSZip ile açılan OOXML parçaları burada okunur (yalnız değerler; biçim ve formül değil).
// Neden kendi okuyucumuz? npm'deki SheetJS (0.18.5) bilinen açıklar taşıyor; düzeltilmiş sürüm npm'de yok.

export const LIMITS = { fileBytes: 200 * 1024 * 1024, entryBytes: 400 * 1024 * 1024, cells: 8_000_000 };

/* ---------------------------------------------------------------- CSV */

/** Bayttan metne: BOM; geçerli UTF-8 değilse Türkçe Windows-1254. */
export function decodeText(b) {
  if (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) return new TextDecoder('utf-8').decode(b.subarray(3));
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b.subarray(2));
  if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b.subarray(2));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1254').decode(b); }
}

/** Ayırıcıyı ilk satırlardan bulur: her satırda aynı sayıda geçen ve en sık olan aday. */
export function detectDelimiter(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim()).slice(0, 30);
  let best = ',', score = -1;
  for (const d of [';', ',', '\t', '|']) {
    const counts = lines.map(l => splitCsvLine(l, d).length);
    if (!counts.length) continue;
    const freq = new Map(); counts.forEach(c => freq.set(c, (freq.get(c) || 0) + 1));
    const mode = [...freq.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
    const same = freq.get(mode) / counts.length;
    const s = mode > 1 ? same * 10 + Math.min(mode, 50) / 50 : 0;
    if (s > score) { score = s; best = d; }
  }
  return best;
}
function splitCsvLine(l, d) { return parseCsv(l, d)[0] || []; }

/** RFC 4180 benzeri: tırnaklı alan, "" kaçışı, alan içinde satır sonu. */
export function parseCsv(text, delim) {
  const rows = []; let row = [], cur = '', q = false, i = 0; const n = text.length;
  while (i < n) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i += 2; continue; } q = false; i++; continue; }
      cur += c; i++; continue;
    }
    if (c === '"' && cur === '') { q = true; i++; continue; }
    if (c === delim) { row.push(cur); cur = ''; i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; i++; continue; }
    cur += c; i++;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

export function readCsv(bytes, name = 'csv') {
  const text = decodeText(bytes), delim = detectDelimiter(text);
  const rows = parseCsv(text, delim).map(r => r.map(v => (v === '' ? null : v)));
  return { sheets: [{ name, rows }], delimiter: delim };
}

/* ---------------------------------------------------------------- XLSX */

const unesc = s => s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi, (m, e) => {
  const k = e.toLowerCase();
  if (k === 'lt') return '<'; if (k === 'gt') return '>'; if (k === 'amp') return '&'; if (k === 'quot') return '"'; if (k === 'apos') return "'";
  const cp = k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
  return Number.isFinite(cp) && cp <= 0x10FFFF ? String.fromCodePoint(cp) : '';
});
const attr = (tag, a) => { const m = new RegExp('\\s' + a + '="([^"]*)"').exec(tag); return m ? unesc(m[1]) : null; };
/** <t> öğelerinin metnini birleştirir (zengin metinde birden çok <r><t> olur; fonetik <rPh> atlanır). */
const textOf = xml => { let out = ''; const s = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, ''); s.replace(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t\s*\/>/g, (m, t) => { out += t ? unesc(t) : ''; return m; }); return out; };

/** "BC12" → 54 (0 tabanlı sütun) */
export function colIndex(ref) { let n = 0; for (const ch of ref) { const c = ch.charCodeAt(0); if (c < 65 || c > 90) break; n = n * 26 + (c - 64); } return n - 1; }

const BUILTIN_DATE = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 30, 36, 45, 46, 47, 50, 57]);
/** Biçim kodu tarih mi? Tırnaklı metin ve [renk] blokları atılıp d/m/y/h aranır. */
export function isDateFormat(code) {
  const s = String(code).replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '');
  return /[dmyh]/i.test(s) && !/^[#0.,%\s]*$/.test(s);
}
/** Biçim kodu yüzde mi ("0%", "0.00%", "#,##0.0%")? Tırnaklı metindeki ve \ ile kaçışlanmış % sayılmaz (K58). */
export function isPctFormat(code) {
  return /%/.test(String(code).replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, ''));
}
/** Excel seri tarihi → "YYYY-AA-GG" (saat varsa "YYYY-AA-GG SS:DD"). 1900 sistemi (artık yıl hatası dahil) ve 1904 sistemi. */
export function serialToDate(v, date1904) {
  if (!Number.isFinite(v)) return null;
  const days = date1904 ? v + 1462 : v;
  const ms = Math.round((days - 25569) * 86400000);
  const d = new Date(ms); if (isNaN(d)) return null;
  const p = n => String(n).padStart(2, '0');
  const date = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
  const t = d.getUTCHours() * 60 + d.getUTCMinutes();
  return t ? `${date} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` : date;
}

/**
 * Açılmış bir JSZip nesnesinden çalışma kitabını okur.
 * read(path) → Promise<string>; sınır aşılırsa hata atar (zip bombasına karşı, açılırken sayılan bayt).
 */
export async function readXlsxEntries(has, read) {
  const wb = await read('xl/workbook.xml');
  const rels = has('xl/_rels/workbook.xml.rels') ? await read('xl/_rels/workbook.xml.rels') : '';
  const relMap = new Map(); (rels.match(/<Relationship\b[^>]*>/g) || []).forEach(r => relMap.set(attr(r, 'Id'), attr(r, 'Target')));
  const date1904 = /<workbookPr\b[^>]*\bdate1904="(1|true)"/.test(wb);
  const shared = [];
  if (has('xl/sharedStrings.xml')) { const ss = await read('xl/sharedStrings.xml'); (ss.match(/<si>[\s\S]*?<\/si>|<si\/>/g) || []).forEach(si => shared.push(textOf(si))); }
  const dateStyle = [], pctStyle = [];
  if (has('xl/styles.xml')) {
    const st = await read('xl/styles.xml'), custom = new Map();
    (st.match(/<numFmt\b[^>]*>/g) || []).forEach(f => custom.set(+attr(f, 'numFmtId'), attr(f, 'formatCode') || ''));
    const xfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(st);
    (xfs ? xfs[1].match(/<xf\b[^>]*>/g) || [] : []).forEach(x => {
      const id = +(attr(x, 'numFmtId') || 0);
      dateStyle.push(BUILTIN_DATE.has(id) || (custom.has(id) && isDateFormat(custom.get(id))));
      pctStyle.push(id === 9 || id === 10 || (custom.has(id) && isPctFormat(custom.get(id))));   // 9: 0%, 10: 0.00%
    });
  }
  const sheets = [];
  for (const s of wb.match(/<sheet\b[^>]*>/g) || []) {
    const name = attr(s, 'name'), rid = attr(s, 'r:id'), state = attr(s, 'state');
    let target = relMap.get(rid); if (!target) continue;
    target = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
    if (!has(target)) continue;
    const xml = await read(target), info = {};
    const rows = sheetRows(xml, shared, dateStyle, date1904, info, pctStyle);
    // pct: ham sütun indisine göre yüzde biçimli sayı hücresi sayısı; değer 0,15 olarak kalır, biçim yalnız gösterimi belirler
    sheets.push({ name, hidden: state === 'hidden' || state === 'veryHidden', rows, noValue: info.noValue, pct: info.pct });
  }
  return { sheets, date1904 };
}

function sheetRows(xml, shared, dateStyle, date1904, info = {}, pctStyle = []) {
  const rows = []; let cells = 0; info.noValue = 0; info.pct = [];
  const rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b[^>]*\/>/g; let rm, nextRow = 0;
  while ((rm = rowRe.exec(xml))) {
    const ra = rm[1] || '', r = /\sr="(\d+)"/.exec(ra), ri = r ? +r[1] - 1 : nextRow; nextRow = ri + 1;
    const out = []; let nextCol = 0;
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g; let cm;
    while ((cm = cellRe.exec(rm[2] || ''))) {
      const a = cm[1], body = cm[2] || '', ref = /\sr="([A-Z]+)\d+"/.exec(a), ci = ref ? colIndex(ref[1]) : nextCol; nextCol = ci + 1;
      const t = (/\st="(\w+)"/.exec(a) || [])[1] || 'n', s = +((/\ss="(\d+)"/.exec(a) || [])[1] || 0);
      const vm = /<v>([\s\S]*?)<\/v>/.exec(body);
      let v = null;
      // Formülü olup hesaplanmış değeri olmayan hücre (betikle ya da ERP ile yazılmış, Excel'de hiç açılmamış dosya):
      // değeri bilinmez. Eskiden boş <v></v> Number('') = 0 okunuyordu; şimdi boş sayılır ve sayfa bilgisine yazılır.
      if (/<f[\s>\/]/.test(body) && (!vm || (vm[1] === '' && t !== 'str'))) { info.noValue++; continue; }
      if (t === 's') v = vm ? (shared[+vm[1]] ?? null) : null;
      else if (t === 'inlineStr') v = textOf(body);
      else if (t === 'str') v = vm ? unesc(vm[1]) : null;
      else if (t === 'b') v = vm ? (vm[1] === '1' ? 'TRUE' : 'FALSE') : null;
      else if (t === 'e') v = null;
      else if (vm && vm[1].trim() !== '') { const num = Number(vm[1]); v = dateStyle[s] ? serialToDate(num, date1904) ?? num : num;   // tarih biçimli ama tarih olamayacak kadar büyük değer kaybolmaz
        if (pctStyle[s] && typeof v === 'number') info.pct[ci] = (info.pct[ci] || 0) + 1; }
      if (v === '') v = null;
      if (v != null) { out[ci] = v; if (++cells > LIMITS.cells) throw Object.assign(new Error('tooManyCells'), { code: 'tooManyCells' }); }
    }
    for (let k = 0; k < out.length; k++) if (out[k] === undefined) out[k] = null;
    rows[ri] = out;
  }
  for (let k = 0; k < rows.length; k++) if (!rows[k]) rows[k] = [];
  return rows;
}

/** Dosyanın ilk baytlarından tür: zip (xlsx), ole (xls ya da korumalı), metin. */
export function sniff(head) {
  if (head[0] === 0x50 && head[1] === 0x4B) return 'zip';
  if (head[0] === 0xD0 && head[1] === 0xCF && head[2] === 0x11 && head[3] === 0xE0) return 'ole';
  return 'text';
}

/** Zip girdisini akışla okur ve sayar; sınır aşılınca durur (zip başlığındaki boyut beyanına güvenilmez). */
function readEntry(entry, max) {
  return new Promise((resolve, reject) => {
    const parts = []; let total = 0, done = false;
    const h = entry.internalStream('uint8array');
    const stop = e => { if (done) return; done = true; try { h.pause(); } catch (x) { /* durdu */ } reject(e); };
    h.on('data', d => { if (done) return; total += d.length; if (total > max) { stop(Object.assign(new Error('tooLarge'), { code: 'tooLarge' })); return; } parts.push(d); })
      .on('error', stop)
      .on('end', () => { if (done) return; done = true; const out = new Uint8Array(total); let o = 0; parts.forEach(p => { out.set(p, o); o += p.length; }); resolve(out); })
      .resume();
  });
}

/** Metin dosyası mı? NUL baytı ya da çok sayıda denetim karakteri varsa ikili dosyadır (resim, pdf, zip olmayan Office). */
export function looksBinary(bytes) {
  const n = Math.min(bytes.length, 4096); if (!n) return false;
  if (bytes[0] === 0xFF && bytes[1] === 0xFE || bytes[0] === 0xFE && bytes[1] === 0xFF) return false;   // UTF-16 metin
  let ctrl = 0;
  for (let i = 0; i < n; i++) { const b = bytes[i]; if (b === 0) return true; if (b < 9 || (b > 13 && b < 32)) ctrl++; }
  return ctrl / n > 0.05;
}
const filled = sheets => sheets.some(s => s.rows.some(r => r && r.some(v => v != null && String(v).trim() !== '')));

/**
 * Bir dosyanın baytlarından çalışma kitabı: { sheets: [{ name, hidden, rows }], kind }.
 * JSZip web'de window.JSZip, Node'da paket olarak verilir. Hata kodları: tooLarge, xls, protected, notTable, empty.
 * Okunamayan dosya sessizce "0 satır" sayılmaz: öbür dosyanın her satırı "eklendi" görünürdü.
 */
export async function readWorkbook(bytes, name, JSZip) {
  if (bytes.length > LIMITS.fileBytes) throw Object.assign(new Error('tooLarge'), { code: 'tooLarge' });
  const kind = sniff(bytes.subarray(0, 8));
  if (kind === 'ole') throw Object.assign(new Error(/\.xls$/i.test(name) ? 'xls' : 'protected'), { code: /\.xls$/i.test(name) ? 'xls' : 'protected' });
  let wb;
  if (kind === 'zip') {
    const zip = await JSZip.loadAsync(bytes).catch(() => { throw Object.assign(new Error('notTable'), { code: 'notTable' }); }), dec = new TextDecoder('utf-8');
    const files = new Map(); zip.forEach((p, e) => { if (!e.dir) files.set(p.toLowerCase(), e); });
    if (!files.has('xl/workbook.xml')) throw Object.assign(new Error('notTable'), { code: 'notTable' });
    wb = { ...(await readXlsxEntries(p => files.has(p.toLowerCase()), async p => dec.decode(await readEntry(files.get(p.toLowerCase()), LIMITS.entryBytes)))), kind: 'xlsx' };
  } else {
    // .xlsx/.xlsm uzantılı ama zip olmayan dosya Excel çalışma kitabı değildir (adı değiştirilmiş metin ya da bozuk dosya).
    // .xls uzantılı metin ise bırakılır: ERP'lerin çoğu sekmeyle ayrılmış metni .xls adıyla verir.
    if (/\.xls[xm]$/i.test(name) || looksBinary(bytes)) throw Object.assign(new Error('notTable'), { code: 'notTable' });
    wb = { ...readCsv(bytes, name.replace(/\.[^.]+$/, '')), kind: 'csv' };
  }
  if (!wb.sheets.length || !filled(wb.sheets)) throw Object.assign(new Error('empty'), { code: 'empty' });
  return wb;
}
