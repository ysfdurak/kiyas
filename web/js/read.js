// Kıyas · dosya okuyucu: xlsx, xls ve csv
// DOM'a, ağa ya da dosya sistemine dokunmaz; web ve MCP aynı dosyayı kullanır.
// xlsx için dış kütüphane yok: JSZip ile açılan OOXML parçaları burada okunur (yalnız değerler; biçim ve formül değil).
// Neden kendi okuyucumuz? npm'deki SheetJS (0.18.5) bilinen açıklar taşıyor; düzeltilmiş sürüm npm'de yok.
// Eski .xls (kamu kurumları hâlâ bunu yayımlıyor) ikili biçimdir: yalnız o zaman, düzeltilmiş SheetJS (0.20.3, vendor/) yüklenir.

import { metinCoz, satirlariOku, alanSayisiDenetle, kodlamaSuphesi, IceAktarmaHatasi } from './ice-aktarma.js';
import { headerAt, TOTAL_RE } from './core.js';

export const LIMITS = { fileBytes: 200 * 1024 * 1024, xlsBytes: 60 * 1024 * 1024, entryBytes: 400 * 1024 * 1024, cells: 8_000_000 };

/* ---------------------------------------------------------------- CSV */

/**
 * Kodlama, ayraç, ayrıştırma ve alan sayısı denetimi ortak paketten (ysfdurak.com/sablonlar/ice-aktarma 2.1.0); burada yeniden yazılmaz.
 * Alan sayısı başlıkla tutmayan satır sütunları kaydırmasın diye alınmaz (yerinde boş satır kalır, satır numaraları değişmez) ve
 * rows.okuma = { ayrac, atlananlar, uyarilar } ile karşılaştırmaya taşınır: sayısı söylenir, öbür dosyadaki karşılığı "kalkan" sayılmaz (K4, K5).
 * Hata kodları: empty, notTable (metin değil) ya da okuma (neden: paketin kodu; ayrinti.satir varsa satır numarası).
 */
export function readCsv(bytes, name = 'csv') {
  let t, ok, metin;
  try { metin = metinCoz(bytes).metin; t = satirlariOku(metin); ok = fieldCheck(t); } catch (e) {
    if (!(e instanceof IceAktarmaHatasi)) throw e;
    const code = e.kod === 'bos' ? 'empty' : e.kod === 'metin-degil' ? 'notTable' : 'okuma';
    throw Object.assign(new Error(code), { code, ...(code === 'okuma' ? { neden: e.kod, satir: e.ayrinti.satir || e.ayrinti.dosyaSatiri || null } : {}) });
  }
  const kodlama = kodlamaSuphesi(bytes); if (kodlama) ok.uyarilar.unshift({ kod: 'kodlama-supheli', neden: kodlama });
  const harf = garbled(metin); if (harf) ok.bozukHarf = harf;
  const atla = new Set(ok.atlananlar.map(a => a.satir - 1)), rows = t.satirlar;
  // Yerinde: bütün tablonun ikinci kopyası 100.000 satırda belleği büyütüyordu
  for (let i = 0; i < rows.length; i++) { if (atla.has(i)) { rows[i] = []; continue; } const r = rows[i]; for (let c = 0; c < r.length; c++) if (r[c] === '') r[c] = null; }
  if (ok.atlananlar.length || ok.uyarilar.length || harf) rows.okuma = ok;
  return { sheets: [{ name, rows }], delimiter: t.ayrac };
}
// UTF-8 metin 1252/1254 sanılıp yeniden UTF-8 yazılınca her Türkçe harf iki işarete bölünür: "ı" → "Ä±", "ş" → "ÅŸ", "ü" → "Ã¼".
// İkinci işaret bayttan harfe üç yoldan gelebilir (1252, 1254 ya da ham denetim karakteri); yalnız Türkçe harfe dönen çiftler sayılır.
const GARBLED = (() => {
  const m = new Map(), cp = { 0x9e: ['\u017e', '\u009e'], 0x9f: ['\u0178', '\u009f'], 0x96: ['\u2013', '\u0096'], 0x87: ['\u2021', '\u0087'], 0x9c: ['\u0153', '\u009c'] };
  for (const c of 'ıİşŞğĞüÜöÖçÇ') { const [x, y] = new TextEncoder().encode(c); (cp[y] || [String.fromCharCode(y)]).forEach(k => m.set(String.fromCharCode(x) + k, c)); }
  m.set('\u00c5\u017d', 'Ş');   // 1252'de 0x9E "ž"; büyük harfe çevrilmiş dosyada "Ž"
  return m;
})(), GARBLED_RE = new RegExp([...GARBLED.keys()].join('|'), 'g');
/** Çift kodlanmış (bozuk harfli) metin: { n, ex, as } ya da null. Dosya yine okunur, uyarıyla söylenir. */
function garbled(metin) {
  if (!/[\u00c3-\u00c5][\u0080-\u00bf\u0152-\u2022]/.test(metin)) return null;   // büyük dosyada hızlı yol: bozulmanın ilk işareti yok
  let n = 0, ex = null; GARBLED_RE.lastIndex = 0;
  for (let m; (m = GARBLED_RE.exec(metin));) { if (!n) { let a = m.index, b = a; while (a > 0 && !/[\s;,|"]/.test(metin[a - 1])) a--; while (b < metin.length && !/[\s;,|"]/.test(metin[b])) b++; ex = metin.slice(a, Math.min(b, a + 40)); } n++; }
  return n ? { n, ex, as: ex.replace(GARBLED_RE, x => GARBLED.get(x)) } : null;
}
/** Toplam satırı, sayfa notu gibi tek yazılık satır ve tablonun üstü denetlenmez: onlar öteden beri veri sayılmaz ya da olduğu gibi gösterilir. */
function fieldCheck(t) {
  // Tek bir bozuk uzun satır "en geniş satır" olup başlık sanılmasın: başlık, olağan genişlikten uzun satırlar (ilk tablo satırı dışında) görülmeden aranır
  const say = new Map(); let usual = 0; t.satirlar.slice(0, 500).forEach(r => { if (r.some(v => v.trim())) { const n = (say.get(r.length) || 0) + 1; say.set(r.length, n); if (n > (say.get(usual) || 0) || (n === say.get(usual) && r.length > usual)) usual = r.length; } });
  const ilk = t.satirlar.findIndex(r => r.filter(v => v.trim()).length >= Math.max(1, usual * 0.6));
  const { head, start } = headerAt(t.satirlar.slice(0, 1200).map((r, i) => (r.length > usual && i !== ilk ? [] : r.map(v => (v === '' ? null : v))))), no = [], list = [];
  if (head >= 0) { list.push(t.satirlar[head]); no.push(head); }
  for (let i = start; i < t.satirlar.length; i++) {
    const r = t.satirlar[i], dolu = r.filter(v => v.trim()); if (!dolu.length || TOTAL_RE.test(dolu[0].trim()) || (dolu.length === 1 && !/\d/.test(dolu[0]))) continue;
    list.push(r); no.push(i);
  }
  const d = alanSayisiDenetle(list, head >= 0 ? 0 : -1, t.ayrac), sat = n => no[n - 1] + 1;
  return { ayrac: t.ayrac, atlananlar: d.atlananlar.map(a => ({ satir: sat(a.satir), neden: a.neden, beklenen: a.beklenen, hucreler: a.hucreler })), uyarilar: [...t.uyarilar, ...d.uyarilar.map(u => ({ ...u, ...(u.ilk ? { ilk: sat(u.ilk) } : {}), ...(u.satirlar ? { satirlar: u.satirlar.map(sat) } : {}) }))] };
}

/* ---------------------------------------------------------------- HTML (ERP'lerin .xls adıyla verdiği web sayfası) */

const HTML_ENT = { nbsp: ' ', uuml: 'ü', Uuml: 'Ü', ouml: 'ö', Ouml: 'Ö', ccedil: 'ç', Ccedil: 'Ç', scedil: 'ş', Scedil: 'Ş', inodot: 'ı', imath: 'ı', Idot: 'İ', gbreve: 'ğ', Gbreve: 'Ğ', acirc: 'â', icirc: 'î', ucirc: 'û', euro: '€', pound: '£', ndash: '–', mdash: '—' };
/** a ile b arasını (ikisi dahil) atar; kapanmamışsa sona kadar atar. Düzenli ifade değil: iç içe ve bozuk dosyada da tek geçişte biter. */
function cut(s, a, b) {
  const low = s.toLowerCase(); let out = '', i = 0;
  for (;;) { const j = low.indexOf(a, i); if (j < 0) return out + s.slice(i); out += s.slice(i, j); const k = low.indexOf(b, j + a.length); if (k < 0) return out; i = k + b.length; }
}
const cellText = h => unesc(cut(h.replace(/<br\b/gi, ' <br'), '<', '>').replace(/&(\w+);/g, (m, e) => HTML_ENT[e] || m)).replace(/[\s\u00a0]+/g, ' ').trim();
/** Dosya aslında bir web sayfası mı? (ilk işaretler; "<" ile başlayan CSV hücresi sayılmaz) */
export const isHtml = text => /^(<!doctype html|<html\b|<head\b|<body\b|<table\b|<meta\b|<style\b|<div\b)/i.test(cut(cut(text.slice(0, 20000), '<?xml', '?>'), '<!--', '-->').trimStart());
/** HTML tablolarını sayfalara çevirir; en dolu tablo önce gelir. DOM'suz ortamda (Worker, MCP) da çalışır. rowspan aşağı doldurulur, colspan yer tutar. */
export function readHtml(text) {
  const src = cut(cut(cut(text, '<!--', '-->'), '<script', '</script'), '<style', '</style'), sheets = []; let cells = 0;
  // İç içe tabloda (düzen tablosu) yalnız en içteki okunur
  for (const part of src.split(/<table\b/i).slice(1)) {
    const rows = [], span = []; let n = 0;
    for (const tr of part.split(/<\/table\s*>/i)[0].split(/<tr\b/i).slice(1)) {
      const out = []; let c = 0; const take = () => { while (span[c] && span[c].left > 0) { out[c] = span[c].v; span[c].left--; c++; } };
      for (const m of tr.matchAll(/<t[dh]\b([^>]*)>([\s\S]*?)(?=<\/t[dh]\s*>|<t[dh]\b|<\/tr\s*>|$)/gi)) {
        take();
        const a = m[1], num = /\bx:num="([^"]+)"/i.exec(a), txt = cellText(m[2]), v = num && Number.isFinite(Number(num[1])) ? Number(num[1]) : txt === '' ? null : txt;
        const w = Math.min(500, +(/\bcolspan\s*=\s*["']?(\d+)/i.exec(a) || [])[1] || 1), h = Math.min(100000, +(/\browspan\s*=\s*["']?(\d+)/i.exec(a) || [])[1] || 1);
        for (let k = 0; k < w; k++) { out[c] = k ? null : v; if (h > 1) span[c] = { v: k || typeof v !== 'string' ? null : v, left: h - 1 }; c++; }
        if (v != null) { n++; if (++cells > LIMITS.cells) throw Object.assign(new Error('tooManyCells'), { code: 'tooManyCells' }); }
      }
      take(); for (let k = 0; k < out.length; k++) if (out[k] === undefined) out[k] = null;
      rows.push(out);
    }
    if (n > 1) sheets.push({ rows, n });
  }
  if (!sheets.length) throw Object.assign(new Error('webPage'), { code: 'webPage' });
  return { sheets: sheets.sort((x, y) => y.n - x.n).map((s, i) => ({ name: `Tablo ${i + 1}`, rows: s.rows })) };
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
  const ms = Math.round((days - 25569) * 86400) * 1000;   // saniyeye yuvarlanır: Excel'in kesirli günü milisaniye taşımaz
  const d = new Date(ms); if (isNaN(d)) return null;
  const p = n => String(n).padStart(2, '0');
  const date = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
  const s = d.getUTCSeconds(), t = d.getUTCHours() * 60 + d.getUTCMinutes();
  return t || s ? `${date} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}${s ? ':' + p(s) : ''}` : date;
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
    sheets.push({ name, hidden: state === 'hidden' || state === 'veryHidden', rows, noValue: info.noValue, pct: info.pct, fx: info.fx });
  }
  return { sheets, date1904 };
}

function sheetRows(xml, shared, dateStyle, date1904, info = {}, pctStyle = []) {
  const rows = []; let cells = 0; info.noValue = 0; info.pct = []; info.fx = [];   // fx: satır indisi → formüllü sütunlar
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
      if (/<f[\s>\/]/.test(body)) (info.fx[ri] ||= []).push(ci);
      if (t === 's') v = vm ? (shared[+vm[1]] ?? null) : null;
      else if (t === 'inlineStr') v = textOf(body);
      else if (t === 'str') v = vm ? unesc(vm[1]) : null;
      else if (t === 'b') v = vm ? (vm[1] === '1' ? 'TRUE' : 'FALSE') : null;
      else if (t === 'e') v = vm ? unesc(vm[1]) : null;   // #N/A, #REF!: boş sayılmaz, çekirdek ayrı sayar
      else if (vm && vm[1].trim() !== '') { const num = Number(vm[1]); v = dateStyle[s] ? serialToDate(num, date1904) ?? num : num;   // tarih biçimli ama tarih olamayacak kadar büyük değer kaybolmaz
        if (pctStyle[s] && typeof v === 'number') info.pct[ci] = (info.pct[ci] || 0) + 1; }
      if (v === '') v = null;
      if (v != null) { out[ci] = v; if (++cells > LIMITS.cells) throw Object.assign(new Error('tooManyCells'), { code: 'tooManyCells' }); }
    }
    for (let k = 0; k < out.length; k++) if (out[k] === undefined) out[k] = null;
    rows[ri] = out;
  }
  for (let k = 0; k < rows.length; k++) if (!rows[k]) rows[k] = [];
  // Yalnız dikey birleşme: { r1, r2, c } (0 tabanlı); çekirdek yazıyı alttaki hücrelere yayar
  const mm = /<mergeCells\b[\s\S]*?<\/mergeCells>/.exec(xml), merges = [];
  if (mm) for (const g of mm[0].matchAll(/ref="([A-Z]+)(\d+):[A-Z]+(\d+)"/g)) if (+g[3] > +g[2]) merges.push({ r1: +g[2] - 1, r2: +g[3] - 1, c: colIndex(g[1]) });
  if (merges.length) rows.merges = merges;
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

/** İki kitapta adı aynı olup içeriği farklı olan, karşılaştırmaya seçilmemiş görünür sayfalar (kullanıcı yalnız birini karşılaştırır; ötekindeki değişiklik söylenir). */
export function otherChangedSheets(wa, wb, chosenA, chosenB) {
  const full = r => { let n = r ? r.length : 0; while (n && (r[n - 1] == null || r[n - 1] === '')) n--; return n; };
  const last = s => { let n = s.rows.length; while (n && !full(s.rows[n - 1])) n--; return n; };
  const same = (x, y) => { const n = last(x); if (n !== last(y)) return false; for (let i = 0; i < n; i++) { const a = x.rows[i] || [], b = y.rows[i] || [], w = full(a); if (w !== full(b)) return false; for (let k = 0; k < w; k++) if ((a[k] ?? null) !== (b[k] ?? null)) return false; } return true; };
  return wa.sheets.filter(s => !s.hidden && s !== chosenA).map(s => [s, wb.sheets.find(x => x.name === s.name && !x.hidden && x !== chosenB)]).filter(([s, x]) => x && !same(s, x)).map(([s]) => s.name);
}

const XLS_ERR = { 0: '#NULL!', 7: '#DIV/0!', 15: '#VALUE!', 23: '#REF!', 29: '#NAME?', 36: '#NUM!', 42: '#N/A' };
/** Eski .xls: SheetJS'in hücreleri xlsx okuyucusuyla aynı kurala çevrilir (tarih "YYYY-AA-GG", yüzde sayısı, formülün yalnız değeri). */
export function readXls(bytes, XLSX) {
  let wb;
  try { wb = XLSX.read(bytes, { type: 'array', cellNF: true, cellHTML: false, cellText: false, cellFormula: false, bookVBA: false }); }
  catch (e) { const c = /password|encrypt/i.test(String(e && e.message)) ? 'protected' : 'notTable'; throw Object.assign(new Error(c), { code: c }); }
  const d1904 = !!(wb.Workbook && wb.Workbook.WBProps && wb.Workbook.WBProps.date1904), meta = (wb.Workbook && wb.Workbook.Sheets) || []; let cells = 0;
  const sheets = wb.SheetNames.map((name, si) => {
    const ws = wb.Sheets[name] || {}, rows = [], pct = [];
    for (const ref in ws) {
      if (ref[0] === '!') continue;
      const c = ws[ref], a = XLSX.utils.decode_cell(ref); let v = null;
      if (c.t === 'n') { v = c.z && isDateFormat(c.z) && c.z !== 'General' ? serialToDate(c.v, d1904) : c.v; if (typeof v === 'number' && c.z && isPctFormat(c.z)) pct[a.c] = (pct[a.c] || 0) + 1; }
      else if (c.t === 's') v = c.v; else if (c.t === 'b') v = c.v ? 'TRUE' : 'FALSE'; else if (c.t === 'e') v = XLS_ERR[c.v] || c.w || null;
      if (v == null || v === '') continue;
      if (++cells > LIMITS.cells) throw Object.assign(new Error('tooManyCells'), { code: 'tooManyCells' });
      (rows[a.r] || (rows[a.r] = []))[a.c] = v;
    }
    for (let i = 0; i < rows.length; i++) { if (!rows[i]) rows[i] = []; for (let k = 0; k < rows[i].length; k++) if (rows[i][k] === undefined) rows[i][k] = null; }
    const merges = (ws['!merges'] || []).filter(m => m.e.r > m.s.r).map(m => ({ r1: m.s.r, r2: m.e.r, c: m.s.c })); if (merges.length) rows.merges = merges;
    return { name, hidden: !!(meta[si] && meta[si].Hidden), rows, noValue: 0, pct };
  });
  return { sheets, date1904: d1904 };
}

/**
 * Bir dosyanın baytlarından çalışma kitabı: { sheets: [{ name, hidden, rows }], kind }.
 * JSZip web'de window.JSZip, Node'da paket olarak verilir. Hata kodları: tooLarge, xls, protected, notTable, empty, okuma (neden: ortak paketin hata kodu).
 * Okunamayan dosya sessizce "0 satır" sayılmaz: öbür dosyanın her satırı "eklendi" görünürdü.
 */
export async function readWorkbook(bytes, name, JSZip, loadXls = null) {
  if (bytes.length > LIMITS.fileBytes) throw Object.assign(new Error('tooLarge'), { code: 'tooLarge' });
  const kind = sniff(bytes.subarray(0, 8));
  if (kind === 'ole' && /\.xls$/i.test(name) && loadXls) {
    if (bytes.length > LIMITS.xlsBytes) throw Object.assign(new Error('tooLarge'), { code: 'tooLarge' });
    const XLSX = await loadXls().catch(() => null); if (!XLSX) throw Object.assign(new Error('xls'), { code: 'xls' });
    const wb = { ...readXls(bytes, XLSX), kind: 'xlsx' };
    if (!wb.sheets.length || !filled(wb.sheets)) throw Object.assign(new Error('empty'), { code: 'empty' });
    return wb;
  }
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
    let html = null; try { const m = metinCoz(bytes).metin; if (isHtml(m)) html = m; else if (/^\s*<\?xml\b/.test(m)) throw Object.assign(new Error('webPage'), { code: 'webPage' }); } catch (e) { if (e.code === 'webPage') throw e; }
    wb = html != null ? { ...readHtml(html), kind: 'csv' } : { ...readCsv(bytes, name.replace(/\.[^.]+$/, '')), kind: 'csv' };
  }
  if (!wb.sheets.length || !filled(wb.sheets)) throw Object.assign(new Error('empty'), { code: 'empty' });
  return wb;
}
