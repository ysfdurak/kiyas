// Kıyas · karşılaştırma çekirdeği
// DOM'a, ağa ya da dosya sistemine dokunmaz; web arayüzü, Worker ve MCP aynı dosyayı kullanır.
// Akış: ham satırlar → toTable() → mapColumns() → guessKey() → diffTables() → bridge() → summary
// Metin üretmez; sonuçları kodlarla döndürür (i18n.js metne çevirir).

/* ---------------------------------------------------------------- Yardımcılar */

export const norm = s => String(s == null ? '' : s).trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
const isBlank = v => v == null || (typeof v === 'string' && !v.trim());

/** İki dize arasında 0–1 benzerlik (Levenshtein'e dayalı). */
export function similarity(a, b) {
  a = norm(a); b = norm(b); if (a === b) return 1; if (!a || !b) return 0;
  if (a.includes(b) || b.includes(a)) return Math.min(a.length, b.length) / Math.max(a.length, b.length) * 0.5 + 0.5;
  const m = a.length, n = b.length; let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return 1 - prev[n] / Math.max(m, n);
}

/* ---------------------------------------------------------------- Sayı ve tarih */

const TR_NUM = /^[-+]?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/;      // 1.234,56 · 1234,5 · 1.234
const EN_NUM = /^[-+]?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/;      // 1,234.56 · 1234.5 · 1,234
const strip = s => s.replace(/[\s  ]/g, '').replace(/^(₺|TL|TRY|\$|€|USD|EUR)|(₺|TL|TRY|\$|€|USD|EUR)$/gi, '');
/** Yüzde işaretli metin mi? "15%", "%15" (Türkçe yazım), "-%2,5", "(15%)". */
export const isPctText = v => typeof v === 'string' && /^[-+(]?\s*%|%\s*\)?$/.test(v.trim()) && (v.match(/%/g) || []).length === 1;
/**
 * Metin ya da sayıdan sayı; style: 'tr' (1.234,56) ya da 'en' (1,234.56). Okunamazsa null.
 * Yüzde metni oran olarak okunur (K58): "15%" ve "%15" = 0,15. Excel'de %15 biçimli hücre de 0,15 tutar;
 * böylece CSV'den gelen "15%" ile Excel'deki %15 aynı değer sayılır. Bölme ondalık metinde yapılır ("12,34%" → 0,1234 tam).
 */
export function parseNumber(v, style, strict = false) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  let s = strip(v.trim()); if (!s) return null;
  let neg = false; if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  let pct = false;
  const lead = /^([-+]?)%(.+)$/.exec(s);
  if (lead) { s = lead[1] + lead[2]; pct = true; } else if (/.%$/.test(s)) { s = s.slice(0, -1); pct = true; }
  if (s.includes('%')) return null;
  let t = null;
  if (style === 'tr' && TR_NUM.test(s)) t = s.replace(/\./g, '').replace(',', '.');
  else if (style === 'en' && EN_NUM.test(s)) t = s.replace(/,/g, '');
  // strict: yalnız o yazımın kendisi sayılır; "40.7672" Türkçe yazım değildir, İngilizce yazımın kanıtıdır
  else if ((strict ? /^[-+]?\d+(\.\d+)?[eE][-+]?\d+$/ : /^[-+]?\d+(\.\d+)?([eE][-+]?\d+)?$/).test(s)) t = s;
  if (t == null) return null;
  const out = pct ? (/e/i.test(t) ? Number(t) / 100 : Number(t + 'e-2')) : Number(t);
  return !Number.isFinite(out) ? null : (neg ? -out : out);
}
const DATE_RE = [
  [/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/, m => [m[1], m[2], m[3], m[4], m[5]]],
  [/^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/, m => [m[3], m[2], m[1], m[4], m[5]]]   // GG.AA.YYYY (Türkiye)
];
export function parseDate(v) {
  if (typeof v !== 'string') return null;
  for (const [re, f] of DATE_RE) {
    const m = re.exec(v.trim()); if (!m) continue;
    const [y, mo, d, h, mi] = f(m).map(x => (x == null ? null : +x));
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const p = n => String(n).padStart(2, '0');
    return `${y}-${p(mo)}-${p(d)}` + (h != null && (h || mi) ? ` ${p(h)}:${p(mi)}` : '');
  }
  return null;
}

/** "20260315" → "2026-03-15"; geçerli bir gün değilse (1950–2099) null */
function compactDate(s) {
  const m = /^(19[5-9]\d|20\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/.exec(s); if (!m) return null;
  return +m[3] <= new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate() ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

/* ---------------------------------------------------------------- Tablo */

/**
 * Başlık satırını bulur: ilk 30 satırda, dolu hücre sayısı en geniş satırın en az %60'ı olan,
 * çoğu metin olan ve altında veri bulunan ilk satır. Üstteki rapor başlıkları ve boş satırlar atlanır.
 * Bulunamazsa ilk 300 satıra bakılır (tablodan önce içindekiler ya da açıklama sayfası olan cetveller), ama yalnız üstünde
 * veri gibi geniş satır yoksa: başlıksız bir tablonun ortasındaki metin satırı başlık sanılmaz.
 */
export function findHeader(rows) {
  const look = rows.slice(0, 300), filled = r => (r || []).filter(v => !isBlank(v)).length;
  const widest = Math.max(1, ...rows.slice(0, 500).map(filled));
  let wideAbove = 0;
  for (let i = 0; i < look.length; i++) {
    const r = look[i] || [], f = filled(r);
    if (f < Math.max(2, Math.ceil(widest * 0.6))) continue;
    if (i >= 30 && wideAbove) return 0;
    wideAbove++;
    const texty = r.filter(v => typeof v === 'string' && v.trim() && parseNumber(v) == null).length;
    if (texty / f < 0.7) continue;
    if (!rows.slice(i + 1, i + 6).some(x => filled(x) >= 2)) continue;
    return i;
  }
  return 0;
}

/**
 * İki satırlı başlık (birleştirilmiş üst hücre + alt başlık: "Tutar" üstünde "Plan | Gerçek"):
 * başlıkta boş olup altındaki satırda metin bulunan sütun varsa ve alt satırdaki o metinlerin altında sayı geliyorsa
 * iki satır tek başlıkta birleşir ("Tutar Plan", "Tutar Gerçek"). Alt satır veri sayılmaz.
 */
function subHeader(rawRows, h) {
  const head = rawRows[h] || [], sub = rawRows[h + 1] || [], after = rawRows.slice(h + 2, h + 8);
  const width = Math.max(head.length, sub.length);
  const textCell = v => typeof v === 'string' && v.trim() && parseNumber(v) == null;
  let gap = false, ok = true, used = 0;
  for (let c = 0; c < width; c++) {
    if (isBlank(sub[c])) continue;
    if (!textCell(sub[c])) { ok = false; break; }
    used++;
    if (isBlank(head[c])) gap = true;
    // alt başlığın altında sayı gelmeli; yoksa bu satır başlık değil, metin verisidir
    if (!after.some(r => r && typeof r[c] === 'number' || (r && typeof r[c] === 'string' && parseNumber(r[c]) != null))) { ok = false; break; }
  }
  if (!ok || !gap || used < 2) return null;
  const names = []; let top = null;
  for (let c = 0; c < width; c++) {
    if (!isBlank(head[c])) top = String(head[c]).trim(); else if (isBlank(sub[c])) top = null;
    const s = isBlank(sub[c]) ? null : String(sub[c]).trim();
    names.push(s ? (top ? `${top} ${s}` : s) : (isBlank(head[c]) ? null : String(head[c]).trim()));
  }
  return names;
}

// Toplam satırı (ilk dolu hücrede): "Toplam", "Genel Toplam", "Ara Toplam", "Alt Toplam", "Total", "Grand Total", "Subtotal"
// ve Excel'in Alt Toplam komutunun yazdığı "<değer> Toplam" / "<value> Total". Kıyasa girmez, etiketiyle bildirilir.
export const TOTAL_RE = /^((genel|ara|alt)\s+)?toplam\b|^((grand|sub)[\s-]*)?total\b|\s(toplam|total)$/i;

/**
 * Ham satırlardan tablo: başlık, benzersiz sütun adları, sütun türü ve sayı biçimi (TR/EN). rowNo: kaynak dosyadaki satır numarası (1'den).
 * opts.pct: ham sütun indisine göre Excel'de yüzde biçimli sayı hücresi sayısı (read.js, sayfanın pct alanı).
 */
export function toTable(rawRows, opts = {}) {
  const h = opts.headerRow != null ? opts.headerRow : findHeader(rawRows);
  const merged = opts.headerRow != null ? null : subHeader(rawRows, h);
  const head = merged || rawRows[h] || [], start = h + (merged ? 2 : 1);
  const body = [];
  rawRows.slice(start).forEach((r, i) => { if (r && r.some(v => !isBlank(v))) body.push({ r, no: start + i + 1 }); });
  const width = Math.max(head.length, ...body.slice(0, 1000).map(x => x.r.length));
  const seen = new Map(), columns = [];
  for (let c = 0; c < width; c++) {
    let name = isBlank(head[c]) ? null : String(head[c]).trim().replace(/\s+/g, ' ');
    if (name == null) { if (!body.some(x => !isBlank(x.r[c]))) continue; name = `#${c + 1}`; }
    const k = norm(name); const n = (seen.get(k) || 0) + 1; seen.set(k, n);
    columns.push({ name: n > 1 ? `${name} (${n})` : name, src: c });
  }
  const totals = [], rows = [], rowNo = [];
  // Sayfa başlarında yinelenen başlık (yazdırılmak için hazırlanmış cetvel) veri değildir; hemen üstündeki tek hücrelik sayfa numarası da
  const headKey = columns.map(c => (isBlank(head[c.src]) ? null : norm(head[c.src]))), isHead = r => { let n = 0; for (let i = 0; i < columns.length; i++) { const v = r[columns[i].src]; if (isBlank(v)) continue; if (norm(v) !== headKey[i]) return false; n++; } return n >= 2; };
  let pageHeads = 0;
  body.forEach(({ r, no }) => {
    if (isHead(r)) {
      pageHeads++; const last = rows[rows.length - 1], f = last && last.filter(v => v != null);
      if (f && f.length === 1 && /^\s*\d{1,4}\s*$/.test(String(f[0]))) { rows.pop(); rowNo.pop(); }
      return;
    }
    const first = columns.map(c => r[c.src]).find(v => !isBlank(v));
    if (typeof first === 'string' && TOTAL_RE.test(first.trim())) totals.push({ label: first.trim().replace(/\s+/g, ' '), no });
    else { rows.push(columns.map(c => (isBlank(r[c.src]) ? null : r[c.src]))); rowNo.push(no); }
  });
  // SAP/ERP dökümündeki "20260315" tarihi: sayı sanılırsa toplanır ve anahtara giremez. Dolu bütün değerler geçerli gün ise tarihe çevrilir.
  columns.forEach((col, i) => {
    const iso = new Map(); let n = 0;
    for (const r of rows) { const v = r[i]; if (v == null) continue; const s = typeof v === 'number' ? String(v) : String(v).trim(); if (!iso.has(s)) { const x = compactDate(s); if (!x) return; iso.set(s, x); } n++; }
    if (!n || (iso.size < 5 && !/tarih|date|dat\b|gün/i.test(col.name))) return;
    rows.forEach(r => { if (r[i] != null) r[i] = iso.get(typeof r[i] === 'number' ? String(r[i]) : r[i].trim()); });
  });
  columns.forEach((col, i) => { col.pctCells = (opts.pct && opts.pct[col.src]) || 0; Object.assign(col, profile(rows.map(r => r[i]), col.pctCells));
    // Noktalı kod ("101.1" ile "101.10" iki ayrı poz, "1.2.10" bir hesap kodu) sayı değildir: adı kod/no olan ve metin olarak ondalık taşıyan sütun metin kalır
    if (col.type === 'number' && !col.integer && !col.percent && KEY_NAME.test(col.name) && rows.some(r => typeof r[i] === 'string')) Object.assign(col, { type: 'text', style: 'tr', evidence: false, ambiguous: null, integer: false, decimals: 0, distinct: new Set(rows.map(r => (r[i] == null ? null : String(r[i]).trim())).filter(v => v != null)).size }, {});
    if (col.type === 'text' && KEY_NAME.test(col.name)) col.unique = col.distinct / Math.max(1, rows.filter(r => r[i] != null).length);
  });
  return { headerRow: h, headerRows: merged ? 2 : 1, columns, rows, rowNo, skippedTotals: totals.length, totals, pageHeads };
}

/** Sütun profili: tür (number/date/text), sayı biçimi, boşluk oranı, benzersizlik, yüzde sütunu mu. pctCells: Excel yüzde biçimli hücre sayısı.
 *  forced: 'tr' | 'en' verilirse yazım buna göre (öbür dosyadan ya da kullanıcıdan gelen karar). */
function profile(vals, pctCells = 0, forced = null) {
  const nonEmpty = vals.filter(v => v != null), n = nonEmpty.length || 1;
  const strs = nonEmpty.filter(v => typeof v === 'string');
  const ok = (style, strict) => nonEmpty.filter(v => parseNumber(v, style, strict) != null).length;
  let style = 'tr', evidence = false;
  if (strs.length) { const tr = ok('tr', true), en = ok('en', true); style = en > tr ? 'en' : 'tr'; evidence = tr !== en; }
  if (forced) style = forced;
  const numeric = ok(style) / n, dates = strs.filter(v => parseDate(v)).length / n;
  // Baştaki sıfırlı metin ("001", "0042") kod/sicil demektir: sayıya çevrilirse "001" ile "1" aynı anahtar olur (GH-019).
  const leadingZero = strs.some(v => /^\s*0\d+\s*$/.test(v));
  const type = numeric >= 0.9 && !leadingZero ? 'number' : dates >= 0.9 ? 'date' : 'text';
  const uniq = new Set(nonEmpty.map(v => normValue(v, type, style))).size;
  const integer = type === 'number' && nonEmpty.every(v => Number.isInteger(parseNumber(v, style)));
  // Gösterim ondalığı (K30): sütundaki en çok ondalık (en çok 2). Toplamlar hep bu kadar ondalıkla yazılır:
  // "1.131.547,65 → 1.100.559,7" gibi aynı cümlede iki ayrı ondalık görünmez.
  const decimals = type !== 'number' || integer ? 0 : Math.min(2, nonEmpty.reduce((mx, v) => { if (mx >= 2) return mx; const x = parseNumber(v, style); if (x == null) return mx; const m = /\.(\d+)/.exec(String(+x.toPrecision(15))); return Math.max(mx, m ? m[1].length : 0); }, 0)); // reduce: yayma (...) 200.000 satırda yığını taşırıyordu
  // Yüzde sütunu (K58): dolu hücrelerin yarıdan çoğu yüzde metni ("15%", "%15") ya da Excel'de yüzde biçimli sayı.
  // Değerler oran olarak (0,15) karşılaştırılır; ekranda, Excel'de ve MCP'de yüzde, fark "puan" olarak yazılır.
  const percent = type === 'number' && nonEmpty.length > 0 && (strs.filter(v => isPctText(v) && parseNumber(v, style) != null).length + pctCells) / nonEmpty.length > 0.5;
  // İki anlamlı yazım: metin değerlerin hepsi iki yazımla da okunuyor ve en az biri farklı sayı veriyor ("1,250" = 1,25 ya da 1.250).
  // Seçilen yazım (eşitlikte Türkçe) ve bir örnek saklanır; sonuç notu nasıl okunduğunu söyler.
  let ambiguous = null;
  if (type === 'number' && strs.length) {
    const both = strs.filter(v => parseNumber(v, 'tr', true) != null && parseNumber(v, 'en', true) != null);
    const diff = both.find(v => parseNumber(v, 'tr') !== parseNumber(v, 'en'));
    if (diff && both.length === strs.length) { ambiguous = { ex: diff.trim(), as: parseNumber(diff, style) }; evidence = false; }
  }
  return { type, style, evidence, blank: 1 - nonEmpty.length / (vals.length || 1), unique: uniq / n, distinct: uniq, integer, decimals, percent, ambiguous };
}

/** Karşılaştırma için tek biçim: sayı → number, tarih → ISO, metin → kırpılmış dize. */
export function normValue(v, type, style, o = {}) {
  if (v == null) return null;
  if (type === 'number') {
    const x = parseNumber(v, style);
    // Tur 2: 15 haneden uzun tam sayı (sipariş no, kart no, uzun barkod) sayıya çevrilince son haneleri kaybolur;
    // 9123456789012345671 ile …672 "aynı" görünüyordu. Böyle değer haneleriyle karşılaştırılır.
    if (x != null && typeof v === 'string') { const m = /^\s*([-+]?)0*(\d{16,})\s*$/.exec(v); if (m) return '#' + (m[1] === '-' ? '-' : '') + m[2]; }
    return x == null ? (o.ci ? norm(v) : String(v).trim()) : x;
  }
  if (type === 'date') return typeof v === 'string' ? (parseDate(v) || v.trim()) : v;
  let s = String(v); if (o.trim !== false) s = s.trim().replace(/\s+/g, ' ');
  if (o.ci) s = s.toLocaleLowerCase('tr');
  return s;
}

/* ---------------------------------------------------------------- Sütun eşleştirme */

/** Aynı adlı sütunlar eşleşir; kalanlar için ad + değer benzerliğiyle öneri. Dönüş: [{a, b, how, score}], yeni ve kalkan sütunlar. */
export function mapColumns(A, B) {
  const pairs = [], usedA = new Set(), usedB = new Set();
  A.columns.forEach((ca, i) => { const j = B.columns.findIndex((cb, k) => !usedB.has(k) && norm(cb.name) === norm(ca.name)); if (j >= 0) { pairs.push({ a: i, b: j, how: 'name', score: 1 }); usedA.add(i); usedB.add(j); } });
  const sample = (T, i) => new Set(T.rows.slice(0, 3000).map(r => normValue(r[i], T.columns[i].type, T.columns[i].style, { ci: true })).filter(v => v != null));
  const cand = [];
  A.columns.forEach((ca, i) => { if (usedA.has(i)) return; B.columns.forEach((cb, j) => {
    if (usedB.has(j) || ca.type !== cb.type) return;
    const ns = similarity(ca.name, cb.name);
    let vs = 0;
    if (ca.type === 'number' && !ca.integer) {
      const sa = A.rows.reduce((s, r) => s + (parseNumber(r[i], ca.style) || 0), 0), sb = B.rows.reduce((s, r) => s + (parseNumber(r[j], cb.style) || 0), 0);
      vs = sa || sb ? 1 - Math.min(1, Math.abs(sa - sb) / Math.max(Math.abs(sa), Math.abs(sb))) : 0;
    } else { const x = sample(A, i), y = sample(B, j); let inter = 0; x.forEach(v => { if (y.has(v)) inter++; }); vs = inter / Math.max(1, Math.min(x.size, y.size)); }
    const score = 0.5 * ns + 0.5 * vs;
    if (score >= 0.6) cand.push({ a: i, b: j, how: 'similar', score });
  }); });
  cand.sort((x, y) => y.score - x.score).forEach(c => { if (!usedA.has(c.a) && !usedB.has(c.b)) { pairs.push(c); usedA.add(c.a); usedB.add(c.b); } });
  return { pairs, removed: A.columns.map((c, i) => i).filter(i => !usedA.has(i)), added: B.columns.map((c, j) => j).filter(j => !usedB.has(j)) };
}

/**
 * Elle eşlenen iki sayısal sütunun değer toplamları birbirinden 10 kattan fazla mı ayrılıyor? ("Tutar" ↔ "Adet")
 * Dönüş: { a, b } toplamlar ya da null (benzer, sayısal değil ya da ikisi de 0). Uyarı içindir, eşleşmeyi engellemez.
 */
export const UNLIKE_RATIO = 10;
export function unlikePair(A, B, i, j) {
  const ca = A.columns[i], cb = B.columns[j];
  if (!ca || !cb || ca.type !== 'number' || cb.type !== 'number') return null;
  const sa = A.rows.reduce((s, r) => s + (parseNumber(r[i], ca.style) || 0), 0), sb = B.rows.reduce((s, r) => s + (parseNumber(r[j], cb.style) || 0), 0);
  const x = Math.abs(sa), y = Math.abs(sb), lo = Math.min(x, y), hi = Math.max(x, y);
  if (!hi) return null;
  return !lo || hi / lo > UNLIKE_RATIO ? { a: sa, b: sb } : null;
}

/* ---------------------------------------------------------------- Anahtar */

const KEY_WORD = /(^|[\s_-])(kod|kodu|no|numara|numarası|id|key|sku|barkod|code|number|nr)($|[\s_-])/i;
// Bitişik yazılan kimlik adları: ItemID, orderId, POID, siparisNo, stokKodu
const KEY_NAME = { test: s => KEY_WORD.test(s) || /[A-Za-zÇĞİÖŞÜçğıöşü](ID|Id|No|Kod|Kodu|Code|Key)$/.test(String(s).trim()) };
// Toplamı anlamsız sütunlar: yıl, ay, sıra, enlem, posta kodu, telefon… (adın bir kelimesi olarak)
const NOT_ADDITIVE = new Set(['yıl', 'yil', 'year', 'ay', 'month', 'hafta', 'week', 'gün', 'day', 'sıra', 'sira', 'enlem', 'boylam', 'lat', 'latitude', 'lon', 'long', 'lng', 'longitude', 'fips', 'cwe', 'zip', 'zipcode', 'postcode', 'posta', 'telefon', 'phone', 'tel', 'sürüm', 'version']);
const notAdditive = name => KEY_NAME.test(name) || norm(name).split(/[^\p{L}\p{N}]+/u).some(w => NOT_ADDITIVE.has(w));
/**
 * Her iki dosyada da satırı benzersiz kılan en kısa sütun kombinasyonu (en çok 3).
 * Sayısal sütun (adı kod/no/id değilse) ve çok boş sütun aday olmaz; adı "kod/no/id" olan öne çıkar.
 * Dönüş: { cols: [eşleşme indisi], unique, dupA, dupB, overlap, reason }
 */
export function guessKey(A, B, map) {
  // Sıra numarası (1, 2, 3 …) satırı tanımaz: araya satır girince hepsi kayar. Önce onsuz denenir; satırların çoğunu
  // eşleyen başka bir anahtar yoksa sıra numarasına dönülür.
  const seq = sequencePairs(A, B, map);
  const r = pickKey(A, B, map, new Set(seq));
  if (!seq.length || (r.unique && r.cols.length)) return r;
  const n = (T, side) => T.rows.filter(x => !r.cols.every(k => x[map.pairs[k][side]] == null)).length;
  if (r.cols.length && matchedOnce(A, B, r.cols.map(k => map.pairs[k])) >= 0.8 * Math.min(n(A, 'a'), n(B, 'b'))) return r;
  return pickKey(A, B, map, new Set());
}
const sequencePairs = (A, B, map) => map.pairs.map((p, k) => k).filter(k => isSequence(A, map.pairs[k].a) && isSequence(B, map.pairs[k].b));
/** Değerleri 1'den başlayıp birer artan sütun mu? (boşlar ve en çok %5 sapma sayılmaz) */
function isSequence(T, i) {
  const c = T.columns[i]; if (c.type !== 'number' || !c.integer) return false;
  const v = T.rows.map(r => parseNumber(r[i], c.style)).filter(x => x != null); if (v.length < 3 || v[0] !== 1) return false;
  let ok = 0; for (let k = 1; k < v.length; k++) if (v[k] === v[k - 1] + 1) ok++;
  return ok >= 0.95 * (v.length - 1);
}
function pickKey(A, B, map, skip) {
  const pairs = map.pairs;
  // Sayısal sütun yalnız adı anahtar belirtiyorsa aday: tutar gibi bir değer sütunu anahtara girerse değişen satır "silindi + eklendi" görünür
  const ok = p => { const ca = A.columns[p.a], cb = B.columns[p.b]; return !skip.has(pairs.indexOf(p)) && ca.blank < 0.02 && cb.blank < 0.02 && ca.distinct > 1 && (ca.type !== 'number' || (ca.integer && KEY_NAME.test(ca.name))); };
  const cands = pairs.map((p, k) => ({ k, p })).filter(x => ok(x.p))
    .map(x => ({ ...x, u: Math.min(A.columns[x.p.a].unique, B.columns[x.p.b].unique), named: KEY_NAME.test(A.columns[x.p.a].name) ? 1 : 0 }))
    .sort((x, y) => y.u - x.u || y.named - x.named || x.k - y.k);
  const allA = pairs.map(p => p.a), allB = pairs.map(p => p.b);
  const test = ks => { const a = dupCount(A, ks.map(k => pairs[k].a), allA), b = dupCount(B, ks.map(k => pairs[k].b), allB); return { a, b, unique: !a && !b }; };
  const choose = list => { for (const ks of list) { const r = test(ks); if (r.unique) return { ks, r }; } return null; };
  let found = choose(cands.filter(c => c.u >= 0.999).sort((x, y) => y.named - x.named || A.columns[pairs[x.k].a].type.localeCompare(A.columns[pairs[y.k].a].type) * -1).map(c => [c.k]));
  const top = cands.slice(0, 12).map(c => c.k);
  if (!found) { const l = []; for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) l.push([top[i], top[j]]); found = choose(l); }
  if (!found) { const t8 = top.slice(0, 8), l = []; for (let i = 0; i < t8.length; i++) for (let j = i + 1; j < t8.length; j++) for (let k = j + 1; k < t8.length; k++) l.push([t8[i], t8[j], t8[k]]); found = choose(l); }
  // K72: kısmen boş sütun (ör. bazı satırlarda boş "Alt Kod") tek başına anahtar olamaz, ama dolu bir sütunla birlikte
  // satırları benzersiz kılıyorsa bileşik anahtara girer: "Grup" yinelenirken "Grup + Kod" benzersizse o seçilir.
  if (!found) {
    const part = pairs.map((p, k) => ({ k, p })).filter(x => { const ca = A.columns[x.p.a], cb = B.columns[x.p.b]; return !ok(x.p) && !skip.has(x.k) && ca.blank < 0.5 && cb.blank < 0.5 && ca.distinct > 1 && (ca.type !== 'number' || (ca.integer && KEY_NAME.test(ca.name))); }).map(x => x.k);
    const l = []; top.forEach(f => part.forEach(k => l.push([f, k].sort((x, y) => x - y)))); found = choose(l);
  }
  // Adı kod/no/id olan ama bazı satırlarda boş sütun (bölüm başlığı satırları olan fiyat cetveli): boş satırlar içerikleriyle eşlenir
  const partNamed = pairs.map((p, k) => ({ k, p })).filter(x => { const ca = A.columns[x.p.a], cb = B.columns[x.p.b]; return !ok(x.p) && !skip.has(x.k) && KEY_NAME.test(ca.name) && ca.blank < 0.5 && cb.blank < 0.5 && ca.distinct > 1 && (ca.type !== 'number' || ca.integer); }).map(x => x.k);
  if (!found) found = choose(partNamed.map(k => [k]));
  let ks, unique = true, dupA = 0, dupB = 0, reason;
  if (found) { ks = found.ks; reason = ks.length === 1 ? 'single' : 'combo'; }
  else {
    // Hiçbiri benzersiz değilse: iki dosyada da tek olan ve karşılığını bulan satır sayısı en çok olan seçilir.
    // Tek sütun yerine çift ancak belirgin daha iyiyse (%20) seçilir; değişen bir sütun anahtara girerse karşılık bulamadığı için elenir.
    const big = A.rows.length + B.rows.length > 60000, singles = [...cands.slice(0, 8).map(c => [c.k]), ...partNamed.map(k => [k])], duo = [];
    const part = pairs.map((p, k) => k).filter(k => { const ca = A.columns[pairs[k].a], cb = B.columns[pairs[k].b]; return ca.type === 'text' && ca.blank < 0.9 && cb.blank < 0.97 && ca.distinct > 1 && !cands.some(c => c.k === k); });
    const base = big ? cands.slice(0, 3).map(c => c.k) : top.slice(0, 6), all = [...base, ...part.slice(0, big ? 1 : 4)];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) duo.push([all[i], all[j]].sort((x, y) => x - y));
    const score = l => matchedOnce(A, B, l.map(k => pairs[k]), allA, allB), bestOf = L => L.reduce((m, l) => { const s = score(l); return !m || s > m.s ? { l, s } : m; }, null);
    const one = bestOf(singles), two = bestOf(duo), best = two && (!one || two.s > one.s * 1.2) ? two : one;
    ks = best ? best.l : []; const r = ks.length ? test(ks) : { a: 0, b: 0 }; unique = false; dupA = r.a; dupB = r.b; reason = ks.length ? 'notUnique' : 'none';
  }
  return { cols: ks, unique, dupA, dupB, overlap: ks.length ? overlap(A, B, ks.map(k => pairs[k])) : 0, reason };
}
// o.ci: "büyük/küçük harf duyarsız" seçeneği anahtara da uygulanır (Türkçe kuralla: İ→i, I→ı) (GH-019).
// o.zeros: "anahtarda baştaki sıfırları yok say" ayarı (varsayılan kapalı; GH-019: "001" ile "1" iki ayrı sicil olabilir).
// Açıkken yalnız rakamdan oluşan anahtar değerinde baştaki sıfırlar atılır: "00123" ile 123 aynı anahtar olur, "A001" değişmez.
const dropZeros = s => (/^\d+$/.test(s) ? s.replace(/^0+(?=\d)/, '') : s);
// Anahtarı bütünüyle boş satır (bölüm başlığı, açıklama satırı) içeriğiyle tanınır; all: eşlenen bütün sütunlar
const blankKey = (r, idx) => idx.length > 0 && idx.every(i => r[i] == null);
const keyOf = (T, r, idx, o = {}, all = null) => (all && blankKey(r, idx) ? '\u0000\u0003' + keyOf(T, r, all, o) : keyParts(T, r, idx, o));
const keyParts = (T, r, idx, o) => idx.map(i => { const c = T.columns[i]; const v = normValue(r[i], c.type, c.style, o.ci ? { ci: true } : {}); return v == null ? '\u0000' : o.zeros ? dropZeros(String(v)) : String(v); }).join('\u0001');
/** İki dosyada da bir kez geçen ortak anahtar sayısı */
function matchedOnce(A, B, ps, allA = null, allB = null) {
  const cnt = (T, idx, all) => { const m = new Map(); T.rows.forEach(r => { if (blankKey(r, idx)) return; const k = keyOf(T, r, idx, {}, all); m.set(k, (m.get(k) || 0) + 1); }); return m; };
  const a = cnt(A, ps.map(p => p.a), allA), b = cnt(B, ps.map(p => p.b), allB); let n = 0; a.forEach((c, k) => { if (c === 1 && b.get(k) === 1) n++; }); return n;
}
function dupCount(T, idx, all = null) { const s = new Set(); let d = 0; T.rows.forEach(r => { if (all && blankKey(r, idx)) return; const k = keyOf(T, r, idx); if (s.has(k)) d++; else s.add(k); }); return d; }
function overlap(A, B, ps) {
  const a = new Set(A.rows.map(r => keyOf(A, r, ps.map(p => p.a)))), b = new Set(B.rows.map(r => keyOf(B, r, ps.map(p => p.b))));
  let i = 0; a.forEach(k => { if (b.has(k)) i++; }); return i / Math.max(1, Math.min(a.size, b.size));
}

/* ---------------------------------------------------------------- Fark */

/**
 * Satır farkı. opts: { key: [eşleşme indisi], tol: sayısal tolerans (mutlak), ci: büyük/küçük harf yok say, zeros: anahtarda baştaki sıfırı yok say, trim }
 * Yinelenen anahtarlarda önce içeriği aynı satırlar, sonra kalanlar sırayla eşlenir ve sonuçta işaretlenir.
 */
/**
 * İki sayının farkı tolerans içinde mi? Tolerans mutlaktır; üstüne yalnız kayan nokta gürültüsü kadar (≈1e-15 göreli) pay eklenir.
 * Eskiden 1e-9 göreli pay vardı: 1e12'lik tutarda +1'lik gerçek değişikliği yutuyordu (köprü sayıyor, liste saymıyordu).
 * Köprü ve satır listesi bu fonksiyonu ortak kullanır.
 */
/** Eşlenen sütun yüzde sütunu mu (iki sürümden biri yüzde metni ya da Excel yüzde biçimiyse)? */
export const isPctPair = (A, B, p) => !!(A.columns[p.a].percent || B.columns[p.b].percent);
/**
 * Bir sütuna uygulanan tolerans (K58): tolerans ekranda görünen birimdedir. Yüzde sütununda puan olarak okunur:
 * tolerans 0,5 ise %12,3 → %12,7 (0,4 puan) yok sayılır, %12 → %13 (1 puan) sayılır. Oran olarak (0,5 = 50 puan) okunmaz.
 */
export const colTol = (A, B, p, tol) => (tol && isPctPair(A, B, p) ? tol / 100 : tol);
export const numSame = (a, b, tol = 0) => Math.abs(a - b) <= tol + 8 * Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b));

export function diffTables(A, B, map, opts = {}) {
  const pairs = map.pairs, key = opts.key || [], tol = opts.tol || 0;
  const kA = key.map(k => pairs[k].a), kB = key.map(k => pairs[k].b);
  const own = pairs.filter((p, k) => !(key.length && (opts.skip || []).includes(k)));   // sıra numarası satırın içeriği sayılmaz
  const allA = own.map(p => p.a), allB = own.map(p => p.b), all = T => (T === A ? allA : allB);
  const index = (T, idx) => { const g = new Map(), occ = new Map(), nth = new Map(); T.rows.forEach((r, i) => { const base = keyOf(T, r, idx, opts, all(T)), n = (occ.get(base) || 0) + 1; occ.set(base, n); nth.set(i, n); if (n > 1) g.get(base).push(i); else g.set(base, [i]); }); return { g, occ, nth }; };
  const IA = index(A, kA), IB = index(B, kB);
  // Yinelenen anahtar (K51): hangi anahtar kaç kez geçiyor; eşlenen satırda kaçıncı tekrar olduğu (m.dup) yazılır
  const baseA = i => keyOf(A, A.rows[i], kA, opts, allA), isDup = base => !base.startsWith('\u0000\u0003') && ((IA.occ.get(base) || 0) > 1 || (IB.occ.get(base) || 0) > 1);
  const valueCols = pairs.map((p, k) => k).filter(k => !key.includes(k));
  // Her dosyanın değeri kendi sayı yazımıyla okunur (biri 1,250.50, öbürü 1.250,50 olabilir); tür A'dan gelir (köprüyle aynı kural)
  const same = (x, y, ca, ct, cb) => {
    const a = normValue(x, ca.type, ca.style, opts), b = normValue(y, ca.type, cb.style, opts);
    if (a == null && b == null) return true; if (a == null || b == null) return false;
    if (typeof a === 'number' && typeof b === 'number') return numSame(a, b, ct);
    return a === b;
  };
  // Anahtar olmayan sıra numarası karşılaştırılmaz: araya bir satır girince altındaki her satır "değişti" görünürdü
  const skip = new Set(key.length ? (opts.skip || []).filter(k => !key.includes(k)) : []), cmpCols = valueCols.filter(k => !skip.has(k));
  const changed = [], added = [], removed = [], unchanged = [];
  const cellsOf = (ia, ib) => cmpCols.filter(c => { const p = pairs[c]; return !same(A.rows[ia][p.a], B.rows[ib][p.b], A.columns[p.a], colTol(A, B, p, tol), B.columns[p.b]); });
  const alike = (ia, ib) => { let eq = 0, n = 0, both = 0; cmpCols.forEach(c => { const p = pairs[c], x = A.rows[ia][p.a], y = B.rows[ib][p.b]; if (x == null && y == null) return; n++; if (same(x, y, A.columns[p.a], colTol(A, B, p, tol), B.columns[p.b])) eq++; else if (x != null && y != null) both++; }); return !n ? 1 : n === 1 && both ? 0.5 : eq / n; };   // tek dolu hücreli satır: aynı sütun doluysa aynı satırdır
  const pair = (ia, ib) => { const cells = cellsOf(ia, ib), m = { a: ia, b: ib, cells }; if (key.length && isDup(baseA(ia))) m.dup = IA.nth.get(ia); (cells.length ? changed : unchanged).push(m); };
  // Aynı anahtarlı (ya da anahtarsız) satırlarda önce içeriği birebir aynı olanlar eşlenir: ortadan bir satır silinince altındakiler
  // "değişti" görünmez. Kalanlar dosyadaki sırayla; anahtar hiç yoksa yalnız hücrelerinin yarısı aynı olan yakın satırla eşlenir.
  const content = (r, side) => cmpCols.map(c => { const p = pairs[c], v = normValue(r[p[side]], A.columns[p.a].type, side === 'a' ? A.columns[p.a].style : B.columns[p.b].style, opts); return v == null ? '\u0000' : String(v); }).join('\u0001');
  const group = (la, lb) => {
    const at = new Map(); lb.forEach(ib => { const k = content(B.rows[ib], 'b'); at.has(k) ? at.get(k).push(ib) : at.set(k, [ib]); });
    const used = new Set(), ra = []; at.forEach(q => { q.i = 0; });
    la.forEach(ia => { const q = at.get(content(A.rows[ia], 'a')); if (q && q.i < q.length) { const ib = q[q.i++]; used.add(ib); unchanged.push({ a: ia, b: ib, cells: [], ...(key.length ? { dup: IA.nth.get(ia) } : {}) }); } else ra.push(ia); });
    const rb = lb.filter(ib => !used.has(ib));
    if (key.length) { ra.forEach((ia, i) => { if (i < rb.length) pair(ia, rb[i]); else removed.push(ia); }); rb.slice(ra.length).forEach(ib => added.push(ib)); return; }
    ra.forEach(ia => { let best = -1, bs = 0.5; for (let j = 0; j < Math.min(rb.length, 40); j++) { const x = alike(ia, rb[j]); if (x > bs || (x === bs && best < 0)) { bs = x; best = j; } } if (best < 0) removed.push(ia); else pair(ia, rb.splice(best, 1)[0]); });
    rb.forEach(ib => added.push(ib));
  };
  IA.g.forEach((la, base) => { const lb = IB.g.get(base); if (!lb) la.forEach(ia => removed.push(ia)); else if (la.length === 1 && lb.length === 1) pair(la[0], lb[0]); else group(la, lb); });
  IB.g.forEach((lb, base) => { if (!IA.g.has(base)) lb.forEach(ib => added.push(ib)); });
  [changed, unchanged].forEach(l => l.sort((x, y) => x.a - y.a)); removed.sort((x, y) => x - y); added.sort((x, y) => x - y);
  // Anahtarı boş satırlardan içeriği tutmayanlar: hücrelerinin en az yarısı aynıysa dosyadaki sırayla eşlenir (değişmiş başlık satırı)
  if (key.length && key.length < pairs.length) {
    const bl = removed.filter(i => blankKey(A.rows[i], kA)), free = added.filter(i => blankKey(B.rows[i], kB));
    bl.forEach(ia => {
      const j = free.findIndex(ib => alike(ia, ib) >= 0.5);
      if (j < 0) return;
      const ib = free.splice(j, 1)[0], cells = cellsOf(ia, ib);
      removed.splice(removed.indexOf(ia), 1); added.splice(added.indexOf(ib), 1); (cells.length ? changed : unchanged).push({ a: ia, b: ib, cells });
    });
    changed.sort((x, y) => x.a - y.a);
  }
  // Anahtar yoksa bütün satırların anahtarı aynıdır ve satırlar dosyadaki sırayla eşlenir: bu "yinelenen anahtar" değil, sıra eşlemesidir.
  const positional = !key.length;
  const dupKeys = !positional && [IA.occ, IB.occ].some(o => { for (const [k, n] of o) if (n > 1 && !k.startsWith('\u0000\u0003')) return true; return false; });
  const dups = [];
  if (dupKeys) {
    const label = (T, r, idx) => idx.map(i => (r[i] == null ? '' : String(r[i]).trim())).join(' + ');
    const first = new Map(); A.rows.forEach(r => { if (blankKey(r, kA)) return; const b = keyOf(A, r, kA, opts); if (!first.has(b)) first.set(b, label(A, r, kA)); }); B.rows.forEach(r => { if (blankKey(r, kB)) return; const b = keyOf(B, r, kB, opts); if (!first.has(b)) first.set(b, label(B, r, kB)); });
    first.forEach((lab, b) => { const a = IA.occ.get(b) || 0, n = IB.occ.get(b) || 0; if (a > 1 || n > 1) dups.push({ label: lab, a, b: n }); });
  }
  return { key, valueCols, changed, added, removed, unchanged, dupKeys, dups, positional, tol, skipped: [...skip] };
}

/* ---------------------------------------------------------------- Toplam köprüsü */

/**
 * Seçilen sayısal sütunun toplam farkını kaynaklarına böler. Her zaman kapanır:
 * eski + eklenen + değişen − silinen = yeni (boş değer 0 sayılır).
 * dim verilirse (eşleşme indisi) aynı köprü o boyutun değerlerine dağıtılır.
 */
export function bridge(A, B, map, d, measure, dim) {
  const p = map.pairs[measure], ca = A.columns[p.a], cb = B.columns[p.b], tol = colTol(A, B, p, d.tol || 0);
  const va = r => parseNumber(r[p.a], ca.style) || 0, vb = r => parseNumber(r[p.b], cb.style) || 0;
  const oldTotal = A.rows.reduce((s, r) => s + va(r), 0), newTotal = B.rows.reduce((s, r) => s + vb(r), 0);
  const addedSum = d.added.reduce((s, i) => s + vb(B.rows[i]), 0), removedSum = d.removed.reduce((s, i) => s + va(A.rows[i]), 0);
  const matched = [...d.changed, ...d.unchanged];
  // Değişen satır = ölçüsü tolerans dışında değişen satır (satır listesiyle aynı kural, numSame).
  // Tolerans içindeki farkların toplamı ayrı tutulur ("tolerans altı"), köprü yine kapanır. Tolerans 0 ise bu pay yalnız
  // kayan nokta gürültüsüdür ve değişen tutara katılır.
  // Artış ve azalış ayrı da tutulur (K61): köprüde "Değişen satırlar" tek çubuktur (net), altında ve özette
  // "+120.900 / −25.990" ayrı yazılır; birbirini götüren büyük hareketler (bir depoda +50.000, ötekinde −50.000) gizli kalmaz.
  let changedSum = 0, within = 0, changedRows = 0, withinRows = 0, up = 0, down = 0, upRows = 0, downRows = 0, withinUp = 0, withinDown = 0;
  matched.forEach(m => {
    const x = vb(B.rows[m.b]), y = va(A.rows[m.a]); if (x === y) return;
    if (numSame(x, y, tol)) { within += x - y; withinRows++; if (x > y) withinUp += x - y; else withinDown += x - y; }
    else { changedSum += x - y; changedRows++; if (x > y) { up += x - y; upRows++; } else { down += x - y; downRows++; } }
  });
  if (!tol) { changedSum += within; up += withinUp; down += withinDown; within = 0; withinRows = 0; }
  const out = { measure, dim: dim == null ? null : dim, oldTotal, newTotal, delta: newTotal - oldTotal, added: addedSum, removed: removedSum, changed: changedSum, within,
    up, down, counts: { added: d.added.length, removed: d.removed.length, changed: changedRows, up: upRows, down: downRows, within: withinRows, oldRows: A.rows.length, newRows: B.rows.length } };
  if (dim != null) {
    const dp = map.pairs[dim], g = new Map();
    const bump = (label, k, x) => { const key = label == null ? '' : String(normValue(label, A.columns[dp.a].type, A.columns[dp.a].style)); if (!g.has(key)) g.set(key, { label: label == null ? null : String(label).trim(), added: 0, removed: 0, changed: 0 }); g.get(key)[k] += x; };
    d.added.forEach(i => bump(B.rows[i][dp.b], 'added', vb(B.rows[i])));
    d.removed.forEach(i => bump(A.rows[i][dp.a], 'removed', va(A.rows[i])));
    matched.forEach(m => { const x = vb(B.rows[m.b]) - va(A.rows[m.a]); if (x) bump(B.rows[m.b][dp.b], 'changed', x); });
    out.byDim = [...g.values()].map(x => ({ ...x, net: x.added + x.changed - x.removed })).filter(x => x.net || x.added || x.removed).sort((x, y) => Math.abs(y.net) - Math.abs(x.net));
  }
  return out;
}

/** Köprü için varsayılan ölçü: önce tutar/maliyet, sonra miktar/adet; birim fiyat ve oran sütunları hiç seçilmez (kullanıcı elle seçebilir). */
export function defaultMeasure(A, map, key, d = null) {
  const nums = map.pairs.map((p, k) => k).filter(k => !key.includes(k) && A.columns[map.pairs[k].a].type === 'number');
  // Toplamı anlamsız sütunlar (birim fiyat, oran, yüzde) varsayılan olamaz: birim maliyetlerin toplamı hiçbir şey söylemez
  const nm = k => A.columns[map.pairs[k].a].name, perUnit = k => /(birim|unit|fiyat|price|oran|rate|yüzde|percent|%|ortalama|average|avg)/i.test(nm(k));
  const additive = nums.filter(k => !perUnit(k) && !notAdditive(nm(k)) && !A.columns[map.pairs[k].a].percent);
  const money = additive.find(k => /(tutar|maliyet|ciro|değer|toplam|gider|gelir|amount|cost|value|total|sales|revenue|expense)/i.test(nm(k)));
  const qty = additive.find(k => /(miktar|adet|sayı|qty|quantity|count|units)/i.test(nm(k)));
  // Adından anlaşılmıyorsa: eşleşen satırlarda değeri değişen ilk sütun (kod gibi sabit kalan bir sayı değil)
  const moved = d && additive.find(k => d.changed.some(m => m.cells.includes(k)));
  return money ?? qty ?? moved ?? additive[0] ?? null;
}

/** Anahtar değerinin baştaki sıfırsız biçimi ("00123" → "123"); sayı değilse null. */
const zeroless = v => { const s = typeof v === 'number' ? (Number.isInteger(v) ? String(v) : null) : typeof v === 'string' && /^\s*\d+\s*$/.test(v) ? String(Number(v.trim())) : null; return s; };
/** Eklenen ve kalkan satırlarda yalnız baştaki sıfırla ayrılan anahtar çiftleri ("00123" ↔ 123). Davranışı değiştirmez, uyarı içindir. */
export function zeroKeyPairs(A, B, map, d, key) {
  if (key.length !== 1 || !d.added.length || !d.removed.length) return [];
  const p = map.pairs[key[0]], rem = new Map();
  d.removed.forEach(i => { const v = A.rows[i][p.a], z = zeroless(v); if (z != null && !rem.has(z)) rem.set(z, v); });
  const out = [];
  d.added.forEach(i => { const v = B.rows[i][p.b], z = zeroless(v); if (z != null && rem.has(z) && String(rem.get(z)).trim() !== String(v).trim()) out.push([rem.get(z), v]); });
  return out;
}

/**
 * Tek çağrıda tüm akış; ayar (settings) verilirse anahtar ve eşleştirme ondan alınır.
 * settings.keyAuto: eşleştirme ayardan gelse de anahtar yeniden önerilir (kullanıcı anahtara dokunmadıysa).
 * settings.source: 'file' (ayar dosyası) ya da 'manual' (ekranda elle); yalnız açıklama metnini değiştirir.
 * blocked: 'noCommon' → iki dosyada adı ya da ayarı tutan tek sütun yok; sonuç sayılmaz, kullanıcıya söylenir.
 * meta: { pctA, pctB } dosya okuyucunun Excel yüzde biçimi bilgisi (sayfanın pct alanı); ayar değildir, ayar dosyasına yazılmaz.
 */
/**
 * İki anlamlı sayı yazımı (19 Aralık 2026 kararı B): eşlenen sütunlardan biri iki anlamlıysa ("1,250") öbür dosyadaki
 * aynı sütunun tek anlamlı yazımı kullanılır; ikisi de belirsizse kullanıcının seçimi (styles: { "A'daki ad": 'tr'|'en' })
 * uygulanır, seçim yoksa soru listesi döner. Sütun profili seçilen yazımla yeniden çıkarılır (ondalık, tam sayı, benzersizlik).
 */
function resolveStyles(A, B, map, styles) {
  const ask = [], user = new Map(Object.entries(styles && typeof styles === 'object' ? styles : {}).filter(([, v]) => v === 'tr' || v === 'en').map(([k, v]) => [norm(k), v]));
  const redo = (T, i, style, by) => { const c = T.columns[i], amb = c.ambiguous; Object.assign(c, profile(T.rows.map(r => r[i]), c.pctCells, style)); c.ambiguous = { ex: amb.ex, as: parseNumber(amb.ex, style), by }; };
  map.pairs.forEach((p, k) => {
    const ca = A.columns[p.a], cb = B.columns[p.b];
    if (!(ca.ambiguous || cb.ambiguous)) return;
    const u = user.get(norm(ca.name)) || user.get(norm(cb.name));
    if (u) { if (ca.ambiguous) redo(A, p.a, u, 'user'); if (cb.ambiguous) redo(B, p.b, u, 'user'); return; }
    const sure = c => c.type === 'number' && !c.ambiguous && c.evidence;
    if (ca.ambiguous && sure(cb)) { redo(A, p.a, cb.style, 'other'); return; }
    if (cb.ambiguous && sure(ca)) { redo(B, p.b, ca.style, 'other'); return; }
    const ex = (ca.ambiguous || cb.ambiguous).ex;
    ask.push({ pair: k, col: ca.name, ex, tr: parseNumber(ex, 'tr'), en: parseNumber(ex, 'en') });
  });
  return ask;
}
export function compare(rawA, rawB, settings = {}, meta = {}) {
  const A = toTable(rawA, { headerRow: settings.headerA, pct: meta.pctA }), B = toTable(rawB, { headerRow: settings.headerB, pct: meta.pctB });
  const auto = mapColumns(A, B);
  const map = settings.pairs ? applyPairs(A, B, settings.pairs, auto, settings.source) : auto;
  const styleAsk = resolveStyles(A, B, map, settings.styles);
  const key = settings.key && !settings.keyAuto ? namesToKey(A, map, settings.key, settings.source) : guessKey(A, B, map);
  const tol = settings.tol || 0, ci = !!settings.ci, zeros = !!settings.zeros;
  const d = diffTables(A, B, map, { key: key.cols, tol, ci, zeros, skip: sequencePairs(A, B, map) });
  const measure = settings.measure != null ? map.pairs.findIndex(p => norm(A.columns[p.a].name) === norm(settings.measure)) : defaultMeasure(A, map, key.cols, d);
  const dim = settings.dim != null ? map.pairs.findIndex(p => norm(A.columns[p.a].name) === norm(settings.dim)) : null;
  const br = measure != null && measure >= 0 ? bridge(A, B, map, d, measure, dim != null && dim >= 0 ? dim : null) : null;
  // Yalnız değer benzerliğiyle tahmin edilmiş eşleşme (ör. "Tutar" ↔ "Maaş") iki dosyayı ilişkili kılmaz.
  // Kullanıcı ayara dokunduysa (eşleştirmeyi elle onayladıysa) durdurulmaz.
  const blocked = !settings.pairs && !map.pairs.some(p => p.how !== 'similar') ? 'noCommon' : null;
  return { A, B, map, key, diff: d, bridge: br, opts: { tol, ci, zeros }, blocked, styleAsk, zeroKeys: zeros ? [] : zeroKeyPairs(A, B, map, d, key.cols) };
}
/** Kaydedilmiş ayar: sütun adlarıyla eşleştirme ve anahtar (bir sonraki ayın dosyalarına uygulanır).
 *  auto verilirse, otomatik eşleştirmeyle aynı olan çiftler kendi nedenini ("aynı ad", "benzer") korur. */
export function applyPairs(A, B, named, auto, source) {
  const pairs = []; named.forEach(([na, nb]) => {
    const a = A.columns.findIndex(c => norm(c.name) === norm(na)), b = B.columns.findIndex(c => norm(c.name) === norm(nb));
    if (a < 0 || b < 0) return;
    const same = auto && auto.pairs.find(p => p.a === a && p.b === b);
    pairs.push(same ? { ...same } : { a, b, how: source === 'manual' ? 'manual' : 'saved', score: 1 });
  });
  const ua = new Set(pairs.map(p => p.a)), ub = new Set(pairs.map(p => p.b));
  return { pairs, removed: A.columns.map((c, i) => i).filter(i => !ua.has(i)), added: B.columns.map((c, j) => j).filter(j => !ub.has(j)) };
}
function namesToKey(A, map, names, source) {
  const cols = names.map(n => map.pairs.findIndex(p => norm(A.columns[p.a].name) === norm(n))).filter(k => k >= 0);
  return { cols, unique: true, dupA: 0, dupB: 0, overlap: 1, reason: source === 'manual' ? 'manual' : 'saved' };
}
/** İki dosya yer değiştirince ayar da döner: eşleştirme ve başlık satırı taraf değiştirir; anahtar, ölçü ve dağılım eski dosyanın adıyla
 *  tutulduğu için eşleşen sütunun öbür dosyadaki adına çevrilir. Eşleştirmesi olmayan ayar (yalnız tolerans gibi) aynı kalır. */
export function swapSettings(s = {}) {
  const out = { ...s }, to = new Map((s.pairs || []).map(([a, b]) => [norm(a), b])), nb = n => (n != null && to.has(norm(n)) ? to.get(norm(n)) : n);
  if (s.pairs) out.pairs = s.pairs.map(([a, b]) => [b, a]);
  if (s.key) out.key = s.key.map(nb);
  if (s.measure != null) out.measure = nb(s.measure);
  if (s.dim != null) out.dim = nb(s.dim);
  if ('headerA' in s || 'headerB' in s) { out.headerA = s.headerB; out.headerB = s.headerA; }
  return out;
}
/** Ayar dosyasındaki adlar bu dosyalarda var mı? Eksik adların listesi (boşsa ayar uyar). */
export function missingNames(A, B, s) {
  const inA = n => A.columns.some(c => norm(c.name) === norm(n)), inB = n => B.columns.some(c => norm(c.name) === norm(n)), miss = new Set();
  (s.pairs || []).forEach(([na, nb]) => { if (!inA(na)) miss.add(na); if (!inB(nb)) miss.add(nb); });
  [...(s.key || []), ...(s.measure ? [s.measure] : []), ...(s.dim ? [s.dim] : [])].forEach(n => { if (!inA(n)) miss.add(n); });
  return [...miss];
}
export function settingsOf(res, extra = {}) {
  const { A, B, map, key } = res;
  const out = { version: 1, pairs: map.pairs.map(p => [A.columns[p.a].name, B.columns[p.b].name]), key: key.cols.map(k => A.columns[map.pairs[k].a].name), ...extra };
  if (!out.styles || !Object.keys(out.styles).length) delete out.styles;   // kullanıcının seçtiği sayı yazımı (varsa) ayarla taşınır
  return out;
}
