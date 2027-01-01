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
// Eksi yazımları (ortak kural K3 eki): −250 (U+2212) ve sayıya bitişik –250 düz eksi olur; tire yalnız başta ya da sondaysa eksidir ("10-20" değil)
const EKSI_VAR = /[\u2010-\u2013\u2212\ufe63\uff0d]/;
const EKSI_BAS = /^(\(?\s*(?:₺|TL|TRY|\$|€|USD|EUR)?\s*)(?:[\u2010\u2011\u2212\ufe63\uff0d]|[\u2012\u2013](?=\S))/i, EKSI_SON = /(\S)(\s*)(?:[\u2010\u2011\u2212\ufe63\uff0d]|(?<!\s)[\u2012\u2013])$/;
/** Boş yerine tek başına yazılan tire mi ("-", "₺ -"; muhasebe biçiminde sıfır ya da boş): toplama girmez, okunamayan sayı diye söylenmez. */
export const isDash = v => typeof v === 'string' && /^\s*(?:₺|TL|TRY|\$|€|USD|EUR)?\s*[-\u2010-\u2015\u2212]\s*(?:₺|TL|TRY|\$|€|USD|EUR)?\s*$/i.test(v);
/** Yüzde işaretli metin mi? "15%", "%15" (Türkçe yazım), "-%2,5", "(15%)". */
export const isPctText = v => typeof v === 'string' && /^[-+(]?\s*%|%\s*\)?$/.test(v.trim()) && (v.match(/%/g) || []).length === 1;
/**
 * Metin ya da sayıdan sayı; style: 'tr' (1.234,56) ya da 'en' (1,234.56). Okunamazsa null.
 * Yüzde metni oran olarak okunur (K58): "15%" ve "%15" = 0,15. Excel'de %15 biçimli hücre de 0,15 tutar;
 * böylece CSV'den gelen "15%" ile Excel'deki %15 aynı değer sayılır. Bölme ondalık metinde yapılır ("12,34%" → 0,1234 tam).
 */
const DIGITS = /^\d+$/;
export function parseNumber(v, style, strict = false) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  if ((!strict || style === 'tr' || style === 'en') && DIGITS.test(v)) { const x = Number(v); return Number.isFinite(x) ? x : null; }   // yalnız rakam: her yazımda aynı sayı (belge no, kalem, adet)
  // Hızlı yol: yalın sayıda para simgesi, boşluk ve yüzde aranmaz; rakamsız metin hiç denenmez (300 bin satırda sürenin yarısıydı)
  const plain = /^[-+]?\d[\d.,]*$/.test(v); if (!plain && !/\d/.test(v)) return null;
  let s = plain ? v : strip(EKSI_VAR.test(v) ? v.trim().replace(EKSI_BAS, '$1-').replace(EKSI_SON, '$1$2-') : v.trim()); if (!s) return null;
  let neg = false; if (/^\(.*\)$/.test(s)) { neg = true; s = strip(s.slice(1, -1).replace(/^-/, '')); if (s.charCodeAt(0) === 45) return null; }   // (250), (-250), (250 TL): hep eksi
  else if (s.charCodeAt(s.length - 1) === 45) { s = strip(s.slice(0, -1)); if (!/^[\d.,%]+$/.test(s)) return null; neg = true; }   // SAP: 1.234,56- · 250 TL-
  else if (/^-[^\d.,%]/.test(s)) s = '-' + strip(s.slice(1));           // −₺250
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
// İki haneli yıl: 00-69 → 20xx, 70-99 → 19xx (eğik çizgili yazımda öteden beri böyleydi; noktalı, tireli ve ay adlı yazımda da aynı kural).
const yy2 = y => (String(y).length > 2 ? +y : +y + (+y < 70 ? 2000 : 1900));
// Ay adları: Türkçe ve İngilizce, tam ve üç harfli kısaltma; büyük küçük harf ve Türkçe harf (Şub/Sub, Ağu/Agu, AĞUSTOS) fark etmez.
const MONTH_NO = (() => { const m = {}; [['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'], ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']].forEach(l => l.forEach((n, i) => { m[n] = i + 1; m[n.slice(0, 3)] = i + 1; })); m.sept = 9; return m; })();
const monthNo = s => MONTH_NO[s.toLocaleLowerCase('tr').replace(/i\u0307/g, 'i').replace(/[ışğüöç]/g, c => ({ ı: 'i', ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c' }[c]))] || null;
const TIME = '(?:\\s+(\\d{1,2}):(\\d{2})(?::(\\d{2}))?)?';
/**
 * Desteklenen tarih yazımları (README "Tarih yazımları" ile aynı liste; biri değişirse öbürü de değişir):
 * YYYY-AA-GG, YYYY/AA/GG, YYYY.AA.GG (saatli de) · GG.AA.YYYY, G.A.YYYY, GG/AA/YYYY, GG-AA-YYYY (saatli de) · GG/AA/YY, GG.AA.YY, GG-AA-YY
 * · G Ocak YYYY, G Oca YYYY, GG-Mon-YY, 11 January 2026, January 11, 2026 · YYYYAAGG (compactDate) · Excel seri numarası (serialIso).
 */
const DATE_RE = [
  // Sona kadar okunur: "2026-03-10 (revize)" tarih değildir, eki yok sayılırsa değişiklik gizlenir
  [/^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/, m => [m[1], m[3], m[4], m[5], m[6], m[7]]],
  [new RegExp('^(\\d{1,2})[./-](\\d{1,2})[./-](\\d{4})' + TIME + '$'), (m, us) => [m[3], us ? m[1] : m[2], us ? m[2] : m[1], m[4], m[5], m[6]]],   // GG.AA.YYYY (Türkiye); us: AA/GG/YYYY
  [/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])\.?m\.?)?$/i, (m, us) => [yy2(m[3]), us ? m[1] : m[2], us ? m[2] : m[1], m[4] == null ? null : (+m[4] % 12) + (/p/i.test(m[7]) ? 12 : 0), m[5], m[6]]],   // 3/22/20, 3/22/2020 5:30 PM (ABD dışa aktarımları)
  // GG.AA.YY ve GG-AA-YY: ay iki haneli yazılmış olmalı ("1.2.10" bir hesap kodudur, tarih sayılmaz)
  [/^(\d{1,2})([.-])(\d{2})\2(\d{2})$/, (m, us) => [yy2(m[4]), us ? m[1] : m[3], us ? m[3] : m[1], null, null, null]],
  // 1 Ocak 2026, 11 Oca 2026, 11-Jan-26, 11.Oca.2026
  [new RegExp('^(\\d{1,2})[ ./-]\\s*(\\p{L}{3,9})\\.?[ .,/-]\\s*(\\d{4}|\\d{2})' + TIME + '$', 'u'), m => { const mo = monthNo(m[2]); return mo ? [yy2(m[3]), mo, m[1], m[4], m[5], m[6]] : null; }],
  // January 11, 2026 · Oca 11 2026
  [/^(\p{L}{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/u, m => { const mo = monthNo(m[1]); return mo ? [m[3], mo, m[2], null, null, null] : null; }]
];
/** Sütunun gün-ay sırası: 'mdy' | 'dmy'; sure: değerden kesin mi. Karar sütun için bir kez verilir: "1/25/2024" metin kalıp
 *  altındaki "1/2/2024" 1 Şubat sayılınca CSV ile Excel arasında her satır "değişti" görünüyordu (22 Aralık 2026, ABD dosyaları).
 *  mixed: aynı sütunda hem gün-ay (13.01.2026) hem ay-gün (01.13.2026) yazımı var; sıra sessizce tahmin edilmez, notla söylenir (K3). */
export function dateOrder(strs) {
  let a = 0, b = 0, any = 0, us = false, dot = false; const x = new Set(), y = new Set();
  for (const s of strs) {
    const m = /^\s*(\d{1,2})([./-])(\d{1,2})[./-]\d{2,4}(?:\s+(.*))?$/.exec(s); if (!m) continue;
    if (m[2] === '.') dot = true;
    any++; x.add(+m[1]); y.add(+m[3]); if (+m[1] > 12) a++; else if (+m[3] > 12) b++; if (/[ap]\.?m/i.test(m[4] || '')) us = true;
  }
  const out = (order, sure) => (a && b ? { order, sure, mixed: true } : { order, sure });
  if (dot) return out('dmy', true);   // noktalı yazım Türkiye'de hep gün.ay.yıl
  if (!any) return { order: 'dmy', sure: true };
  if (a !== b) return out(b > a ? 'mdy' : 'dmy', true);
  if (x.size >= 3 && y.size === 1) return out('mdy', true);   // 1/1, 2/1 … 12/1: ABD'de aylık liste
  if (y.size >= 3 && x.size === 1) return out('dmy', true);
  return out(us ? 'mdy' : 'dmy', us);
}
export function parseDate(v, order = 'dmy') {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  for (const [re, f] of DATE_RE) {
    const m = re.exec(s); if (!m) continue;
    const l = f(m, order === 'mdy'); if (!l) return null;
    const [y, mo, d, h, mi, sn] = l.map(x => (x == null ? null : +x));
    // Takvimde olmayan gün ("30-02-06") tarih değildir; sayılırsa sütundaki yazım değişikliği gizlenir
    if (mo < 1 || mo > 12 || d < 1 || d > new Date(Date.UTC(y % 400 + 2000, mo, 0)).getUTCDate()) return null;
    const p = n => String(n).padStart(2, '0');
    return `${y}-${p(mo)}-${p(d)}` + (h != null && (h || mi || sn) ? ` ${p(h)}:${p(mi)}` + (sn ? ':' + p(sn) : '') : '');
  }
  return null;
}
/**
 * Kod gibi de okunabilen tarih yazımları: "05-03-02", "05.03.02", "10-04-2010", "2026.04.11", "2026/11/27". Raf adresi, sürüm, lot, belge no
 * ve teknik resim no aynı kalıptadır; 26 kod türünün 19'u tarih sanılıyordu (27 Aralık 2026, ikinci tur). Böyle yazılmış sütun ancak adı
 * tarih diyorsa ya da öbür dosyadaki karşılığı kesin tarihse tarihtir; kuşkuda metin kalır ve değişiklik gösterilir (K3).
 */
const WEAK_DATE = /^\s*(\d{1,2}([.-])\d{2}\2\d{2}|\d{1,2}[./-]\d{1,2}-\d{4}|\d{1,2}-\d{1,2}[./]\d{4}|\d{4}([./])\d{1,2}\3\d{1,2})\s*$/;
const DATE_NAME = /tarih|date|(^|[^\p{L}])(gün|gun|day|vade|termin|dt)($|[^\p{L}])/iu;
// Adı adres, kod, sürüm diyen sütunda "05/03/02" ve "2026-3-17" de kuşkuludur (adında tarih geçmiyorsa)
const CODE_NAME = /(^|[^\p{L}])(raf|adres\p{L}*|lokasyon\p{L}*|konum\p{L}*|location|address|bin|göz\p{L}*|koridor|sürüm\p{L}*|versiyon\p{L}*|version|lot|parti|batch|belge|dosya|çizim|parça|part|hesap|madde|gtip|dahili|ebat|ebad\p{L}*|ölçü\p{L}*|boyut|size)($|[^\p{L}])/iu;
const CODE_FORM = /^\s*(\d{1,2}\/\d{1,2}\/\d{2}|\d{4}-(\d-\d{1,2}|\d{2}-\d))\s*$/;
/** İki haneli yılda yıl başta mı ("26-01-13")? İlk hane hep aynı birkaç yıl, son hane ayın bütün günleriyse sütun gün-ay-yıl okunamaz. */
function yearFirst(strs) {
  const a = [], b = new Set(), c = [];
  for (const s of strs) { const m = /^\s*(\d{2})([./-])(\d{1,2})\2(\d{2})\s*$/.exec(s); if (m) { a.push(+m[1]); b.add(m[3]); c.push(+m[4]); } }
  if (a.length < 5 || a.length < 0.9 * strs.length) return false;
  const lo = l => l.reduce((m, v) => Math.min(m, v)), hi = l => l.reduce((m, v) => Math.max(m, v));
  // Ay hiç değişmiyorsa ("31.12.05", "31.12.06" …: yıl sonu listesi) ilk hane ayın sonu olabilir, karar verilmez
  return (b.size > 1 || hi(a) < 28) && lo(a) >= 13 && hi(a) - lo(a) <= 5 && hi(c) >= 28 && hi(c) <= 31 && hi(c) - lo(c) >= 20;
}
/** Hücre, kuşkulu yazımlar sayılmadan tarih mi? */
const sureDate = (v, order, name = '') => !WEAK_DATE.test(v) && !(CODE_FORM.test(v) && CODE_NAME.test(name) && !DATE_NAME.test(name)) && parseDate(v, order) != null;

/** Excel seri numarası (1950-2099 arası gün: 18264-73050) → ISO tarih; aralık dışıysa null. 1900 tarih sistemi varsayılır. */
export function serialIso(v) {
  if (typeof v !== 'number' || !(v >= 18264 && v < 73051)) return null;
  const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v * 86400) * 1000), p = n => String(n).padStart(2, '0');
  const h = d.getUTCHours(), mi = d.getUTCMinutes(), sn = d.getUTCSeconds();
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}` + (h || mi || sn ? ` ${p(h)}:${p(mi)}` + (sn ? ':' + p(sn) : '') : '');
}
/** Tarih sütunundaki hücrenin ISO karşılığı: tarih metni, seri numarası ya da seri numarası metni ("46023"); okunamazsa null. */
const dateOf = (v, order) => (typeof v === 'number' ? serialIso(v) : typeof v === 'string' ? parseDate(v, order) || (/^\s*\d{5}([.,]\d+)?\s*$/.test(v) ? serialIso(Number(v.trim().replace(',', '.'))) : null) : null);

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
    // "Kalem | 2022 | 2023 | 2024": yıl başlıkları sayı hücresidir
    const years = r.filter(v => typeof v === 'number'), yearHead = years.length >= 2 && years.length + texty === f && years.every((v, k) => Number.isInteger(v) && v >= 1900 && v <= 2100 && (!k || v > years[k - 1]));
    if (texty / f < 0.7 && !yearHead) continue;
    if (!rows.slice(i + 1, i + 6).some(x => filled(x) >= 2)) continue;
    return i;
  }
  return 0;
}

/**
 * Başlık sanılan satır aslında veri mi? Her sütunda satırın hücresi altındakilerle karşılaştırılır:
 * sayı sütununda sayı ya da kod sütununda aynı kalıpta kod ("K001" üstünde "K002") veri olduğunu, sayı ya da tarih
 * sütununda yazı ise başlık olduğunu gösterir. Yıl ve gün başlıkları (2022 | 2023, 1 | 2 | 3) başlık sayılır.
 * Dönüş: verinin başladığı satır ya da null (başlık var). Neden: başlıksız listede ilk satır kıyasa girmiyordu (23 Aralık 2026).
 */
function headless(rows, h) {
  const head = rows[h] || [], body = rows.slice(h + 1, h + 201).filter(r => r && r.some(v => !isBlank(v))); if (body.length < 2) return null;
  const num = v => (typeof v === 'number' ? v : parseNumber(v, 'tr') ?? parseNumber(v, 'en')), shape = v => String(v).trim().replace(/\p{L}+/gu, 'A').replace(/\d+/g, '9');
  const isDate = v => typeof v === 'string' && sureDate(v);
  const nums = head.map(v => (isBlank(v) ? null : num(v))).filter(v => v != null), run = nums.length >= 3 && nums.every((v, k) => Number.isInteger(v) && (!k || v === nums[k - 1] + 1));
  let data = 0;
  for (let c = 0; c < head.length; c++) {
    const v = head[c]; if (isBlank(v) || isErr(v)) continue;
    const col = body.map(r => r[c]).filter(x => !isBlank(x) && !isErr(x)); if (col.length < 2) continue;
    const share = f => col.filter(f).length / col.length, x = num(v);
    if (share(y => num(y) != null) >= 0.9) {
      if (x == null) return null;
      const year = Number.isInteger(x) && x >= 1900 && x <= 2100 && share(y => num(y) >= 1900 && num(y) <= 2100) < 0.5;
      if (year || run) return null;
      data++;
    } else if (share(isDate) >= 0.9) { if (!isDate(v)) return null; data++; }
    else if (/\d/.test(String(v)) && !isDate(v) && share(y => shape(y) === shape(v)) >= 0.8) data++;
  }
  if (!data) return null;
  // Başlık sanılan satırın üstünde aynı genişlikte satırlar varsa onlar da veridir
  const full = r => (r || []).filter(v => !isBlank(v)).length, need = Math.max(2, Math.ceil(full(head) * 0.6)); let s = h;
  while (s > 0 && full(rows[s - 1]) >= need) s--;
  return s;
}

/* Puantaj ve gün takvimi: gün başlıkları sayıdır (1 … 30, 01.09 … 30.09), hücreler ise yazı (X, HT, 08-16). Yazısı çok olan satır başlık sanılınca bir personel satırı başlık oluyordu. */
const WEEKDAY = new Set('pazartesi salı çarşamba perşembe cuma cumartesi pazar pzt pts pt pa p sal sl sa s çar çrş çrs çş ça ç per prş pş pe cum cu cm c cmt cts ct paz pzr pz monday tuesday wednesday thursday friday saturday sunday mon mo m tue tues tu t wed we w thu thur th fri fr f sat sun su'.split(' '));
// Kısaltmanın hangi gün olabileceği (P: Pzt, Per, Paz): satırın gün adı olduğu ancak adlar takvim sırasıyla ilerliyorsa bellidir
const GUNLER = [/^(pazartesi|pzt|pts|pt|p|monday|mon|mo|m)$/, /^(salı|sal|sl|sa|s|tuesday|tues|tue|tu|t)$/, /^(çarşamba|çar|çrş|çrs|çş|ça|ç|wednesday|wed|we|w)$/, /^(perşembe|per|prş|pş|pe|p|thursday|thur|thu|th|t)$/, /^(cuma|cum|cu|cm|c|friday|fri|fr|f)$/, /^(cumartesi|cmt|cts|ct|c|saturday|sat|sa|s)$/, /^(pazar|pzr|paz|pz|pa|p|sunday|sun|su|s)$/];
const gunAdi = v => { if (typeof v !== 'string' || v.length > 12) return []; const x = norm(v).replace(/i\u0307/g, 'i').replace(/\.$/, ''); return GUNLER.map((re, k) => (re.test(x) ? k : -1)).filter(k => k >= 0); };
/** Satırdaki gün dizisi: birbirini izleyen gün (ya da hafta) numaraları. Dönüş: { from, to, at: gün sütunları, pos: gün sırası, n } ya da null. */
function dayRun(r) {
  if (!r) return null; const yalin = [], hepsi = [];
  for (let c = 0; c < r.length; c++) {
    const x = r[c]; if (isBlank(x)) continue;
    const m = /^\s*(\d{1,2})(?:[./-](\d{1,2})(?:[./-]\d{2,4})?)?\.?\s*$/.exec(typeof x === 'number' ? String(x) : typeof x === 'string' ? x : ''); if (m) { const h = [c, +m[1], m[2] == null ? NaN : +m[2]]; yalin.push(h); hepsi.push(h); continue; }
    if (typeof x !== 'string' || parseNumber(x) != null) return null;
    const g = /^\s*\d{4}-(\d{2})-(\d{2})(?:[ T].*)?$/.exec(x), y = !g && /^\s*(?:(\d{1,2})[. ]\s*\p{L}+\.?|\p{L}+\.?\s(\d{1,2}))\s*$/u.exec(x);   // Excel tarihi, "1 Pzt", "1 Eyl", "Gün 1"
    if (g) { const h = [c, +g[2], +g[1]]; yalin.push(h); hepsi.push(h); } else if (y) hepsi.push([c, +(y[1] ?? y[2]), NaN]);
  }
  // Gün atlanabilir (hafta sonu yazılmamış), ay sonunda bir kez başa dönebilir (21 … 30, 1 … 20); kısa dizide adım hep 1'dir
  const ok = l => { let bir = 0, don = 0; for (let i = 0; i < l.length; i++) { if (!(l[i] >= 1 && l[i] <= 53)) return null; if (!i) continue; const f = l[i] - l[i - 1]; if (f === 1) bir++; else if (f < 0 && l[i] <= 4 && l[i - 1] >= 26) { don++; bir++; } else if (f < 1 || f > 4) return null; } return don < 2 && (l.length < 5 ? bir === l.length - 1 : bir >= 0.6 * (l.length - 1)) ? { tam: bir === l.length - 1 } : null; };
  const dene = L => {
    if (L.length < 3) return null; const at = L.map(h => h[0]), from = at[0], to = at[at.length - 1], k = ok(L.map(h => h[1])) ? 1 : 2, d = ok(L.map(h => h[k])); if (!d) return null;
    // Günlerin arasına yazılı sütun (hafta toplamı) girebilir: yalnız hiç gün atlanmamış uzun dizide
    let ara = 0; for (let c = from; c <= to; c++) if (!isBlank(r[c]) && !at.includes(c)) ara++; if (ara && !(d.tam && at.length >= 5 && ara <= at.length / 2)) return null;
    return { from, to, at, pos: L.map(h => h[k]), n: at.length, yalin: L === yalin };
  };
  return dene(yalin) || dene(hepsi);
}
/** Gün adı satırı mı: gün sütunlarında Pzt, Sal … takvim sırasıyla, öteki sütunlar (en çok bir etiket dışında) boş. Hep "P" yazan satır bir kişinin devam satırıdır. */
function weekdayRow(r, g) {
  if (!r || g.n < 5 || (!g.yalin && g.n < 7)) return false;   // birkaç sütunluk listede (1. Ziyaret, 2. Ziyaret) sıralı gelen gün adı rastlantı olabilir
  const gun = new Set(g.at); let n = 0, disi = 0; for (let c = 0; c < r.length; c++) if (!isBlank(r[c]) && !gun.has(c)) { if (c < g.from || c > g.to) { if (++disi > 1) return false; } else if (gunAdi(r[c]).length) return false; }
  let taban = null, once = 0; for (let i = 0; i < g.n; i++) {
    const v = r[g.at[i]]; if (i && g.pos[i] < once) taban = null; once = g.pos[i]; if (isBlank(v)) continue;   // ay dönünce sıra yeniden kurulur (ay 28-31 gün)
    const t = gunAdi(v).map(k => (k - g.pos[i] % 7 + 7) % 7); taban = taban ? taban.filter(x => t.includes(x)) : t; if (!taban.length) return false; n++;
  }
  return n >= 3 && n >= 0.5 * g.n;
}
/** Her günün altında yinelenen alt başlık (Giriş | Çıkış, Mesai | FM): sütun → etiket ya da null. Etiketler harftir, bütün günlerde aynıdır; adı üstte duran sütuna yazı yazan satır kişidir. */
function subDayRow(r, days, g, ad) {
  if (!r) return null; const grup = g.at.map((c, i) => { const l = []; for (let k = c; k < Math.max(r.length, days.length) && (k === c || isBlank(days[k])) && (i < g.n - 1 || k - c < 12); k++) l.push(isBlank(r[k]) ? null : r[k]); while (l.length && l[l.length - 1] == null) l.pop(); return l; });
  const ilk = grup[0], etiket = v => typeof v === 'string' && /\p{L}/u.test(v) && !/\d/.test(v); if (ilk.length < 2 || !ilk.every(etiket) || new Set(ilk.map(norm)).size < ilk.length) return null;
  if (!grup.every(l => l.length === ilk.length && l.every((v, k) => typeof v === 'string' && norm(v) === norm(ilk[k])))) return null;
  for (let c = 0; c < r.length; c++) if ((c < g.from || c > g.to + ilk.length - 1) && !isBlank(r[c]) && ad(c)) return null;
  const m = new Map(); g.at.forEach((c, i) => ilk.forEach((_, k) => m.set(c + k, String(grup[i][k]).trim()))); return m;
}
/**
 * i. satır gün başlığıysa: { h, names, skip, g }. names: birleşik başlık (adlar bir üst satırda: Sicil No | Ad Soyad | Eylül 2026; günün altında Giriş | Çıkış);
 * skip: altındaki gün adı ve alt başlık satırları; onlar veri sayılmaz ve notta söylenir.
 */
function dayHeader(rows, i, wide = 0) {
  const r = rows[i], g = dayRun(r); if (!g) return null;
  const yazi = v => typeof v === 'string' && v.trim() && parseNumber(v) == null, up = rows[i - 1] && weekdayRow(rows[i - 1], g) ? rows[i - 2] : rows[i - 1];
  let skip = 0, sub = null, alt = null; for (; skip < 2; skip++) { const x = rows[i + 1 + skip]; if (weekdayRow(x, g) && !weekdayRow(rows[i + 2 + skip], g)) continue; const m = !sub && subDayRow(x, r, g, c => yazi(r[c]) || (up && yazi(up[c]))); if (!m) break; sub = m; alt = x; }
  if (!sub && r.filter(v => !isBlank(v)).length < wide * 0.5) return null;
  if (!sub) for (let k = 1; k < g.n; k++) for (let c = g.at[k - 1] + 1; c < g.at[k]; c++) if (isBlank(r[c]) && rows.slice(i + 1 + skip, i + 21 + skip).some(x => x && !isBlank(x[c]))) return null;   // günün altında adı okunamayan sütunlar var
  const body = rows.slice(i + 1 + skip, i + 21 + skip).filter(x => x && x.some(v => !isBlank(v))); if (!body.length || body.slice(0, 5).some(dayRun)) return null;
  const son = sub ? Math.max(...sub.keys()) : g.to, width = Math.max(r.length, ...body.map(x => x.length)), dis = []; for (let c = 0; c < width; c++) if ((c < g.from || c > son) && body.filter(x => !isBlank(x[c])).length >= 0.5 * body.length) dis.push(c);
  if (!dis.length) return null; const has = l => dis.filter(c => l && yazi(l[c])).length, cols = sub ? [...sub.keys()] : g.at;
  // Asıl başlığın altındaki 1, 2, 3 … yazan veri satırı: üstündeki satırda da ad sütunları ve günler (ya da ilk gün) dolu. Gün adı satırı yalnız hücreler sayı değilse başlığın parçasıdır
  const ust = rows[i - 1], hucre = body.flatMap(x => cols.map(c => x[c]).filter(v => !isBlank(v))), sayi = hucre.filter(v => typeof v === 'number' || parseNumber(v) != null).length >= 0.8 * hucre.length;
  if (ust && has(r) && has(ust) >= 0.5 * dis.length && ((sayi && yazi(ust[g.from])) || (cols.filter(c => !isBlank(ust[c])).length >= 0.5 * cols.length && (sayi || !weekdayRow(ust, g))))) return null;
  // Hemen altındaki satırın hücreleri öteki satırlarda hiç geçmiyorsa o satır veri değil asıl başlıktır (üstünde 1-5 öncelik ölçeği olan tablo)
  const bicim = v => String(v).trim().toLocaleLowerCase('tr').replace(/\d/g, '9'), ilk = cols.map(c => body[0][c]).filter(v => !isBlank(v)), gorulen = new Set(body.slice(1).flatMap(x => cols.map(c => x[c]).filter(v => !isBlank(v)).map(bicim)));
  if (body.length > 2 && ilk.length >= 3 && ilk.filter(v => gorulen.has(bicim(v))).length < 0.2 * ilk.length) return null;
  const adSatiri = [r, alt, up].find(l => has(l) >= Math.max(1, 0.5 * dis.length)); if (!adSatiri) return null; if (adSatiri === r && !sub) return { h: i, names: null, skip, g, cols: new Set(cols) };
  const names = []; for (let c = 0; c < Math.max(width, r.length); c++) { const gun = g.at.filter(x => x <= c).pop(); names.push(sub && sub.has(c) ? `${String(r[gun]).trim()} ${sub.get(c)}` : !isBlank(r[c]) ? r[c] : c < g.from || c > son ? (adSatiri !== r && !isBlank(adSatiri[c]) ? String(adSatiri[c]).trim() : up && adSatiri === r && yazi(up[c]) ? String(up[c]).trim() : null) : null); }
  return { h: i, names, skip, g, cols: new Set(cols), sub: !!sub };
}
/** Başlık kararı tek yerde: { h, names, skip, first }. first: başlıksız listede verinin başladığı satır, yoksa null. */
function headerInfo(rows) {
  const h = findHeader(rows), full = r => (r || []).filter(v => !isBlank(v)).length, wide = Math.max(1, ...rows.slice(0, 500).map(full));
  // Yazılı başlık bulunduysa yalnız onun üstündeki satırlara (ve başlık sanılan gün adı satırının altına) bakılır: doğru bulunan başlık değişmez
  const son = full(rows[h]) < Math.max(2, Math.ceil(wide * 0.6)) ? 29 : h + ((rows[h] || []).filter(v => gunAdi(v).length).length >= 0.5 * full(rows[h]) ? 1 : 0);
  for (let i = 0; i <= Math.min(son, 29, rows.length - 1); i++) { const g = dayHeader(rows, i, wide); if (g) return { ...g, first: null }; }
  return { h, names: null, skip: 0, first: headless(rows, h) };
}

// Excel hata hücresi: dosyada İngilizce kodla durur, CSV'de Türkçe de yazılabilir. Boş sayılmaz: toplamın eksik olduğu söylenir.
const ERR_TR = { '#YOK': '#N/A', '#BAŞV!': '#REF!', '#DEĞER!': '#VALUE!', '#AD?': '#NAME?', '#SAYI/0!': '#DIV/0!', '#SAYI!': '#NUM!', '#BOŞ!': '#NULL!' }, ERR_EN = new Set(Object.values(ERR_TR));
export const isErr = v => typeof v === 'string' && v.charCodeAt(0) === 35 && ERR_EN.has(v);
export const errName = (code, lang) => (lang === 'en' ? code : Object.keys(ERR_TR).find(k => ERR_TR[k] === code) || code);
const errCells = r => (r.some(v => typeof v === 'string' && v.charCodeAt(0) === 35 && ERR_TR[v.trim()]) ? r.map(v => (typeof v === 'string' && ERR_TR[v.trim()]) || v) : r);

/** CSV'de alan sayısı denetimi için: başlığın satır indisi ve başlıksız listede verinin başladığı satır (toTable ile aynı karar). */
export function headerAt(rows) { const x = headerInfo(rows); return x.first != null ? { head: -1, start: x.first } : { head: x.h, start: x.h + 1 + x.skip }; }

/** Dikey birleştirilmiş hücrenin yazısını altındaki boş hücrelere de yazar (rows.merges okuyucudan gelir). Kaynak satırlar değişmez. */
function fillMerged(rows, start) {
  const list = (rows.merges || []).filter(m => m.r1 >= start && m.r2 > m.r1); if (!list.length) return { rows, n: 0 };
  const out = rows.slice(), own = new Set(); let n = 0;
  for (const m of list) {
    const v = (rows[m.r1] || [])[m.c]; if (typeof v !== 'string' || isBlank(v)) continue;
    for (let r = m.r1 + 1; r <= m.r2 && r < out.length; r++) {
      if (!out[r] || !out[r].some(x => !isBlank(x)) || !isBlank(out[r][m.c])) continue;
      if (!own.has(r)) { out[r] = out[r].slice(); own.add(r); }
      while (out[r].length < m.c) out[r].push(null);
      out[r][m.c] = v; n++;
    }
  }
  return { rows: out, n };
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
    if (!after.some(r => r && typeof r[c] === 'number' || (r && typeof r[c] === 'string' && (parseNumber(r[c], 'tr') != null || parseNumber(r[c], 'en') != null)))) { ok = false; break; }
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
export const TOTAL_RE = /^((genel|ara|alt)\s+)?toplam\b|^((grand|sub)[\s-]*)?totals?\b|^toplamlar\b|\s(toplam|toplamı|(sub[\s-]?)?totals?)$/i;

/** Sayı ya da tarih sanılan sütunun metin profili. */
const asText = (rows, i) => ({ type: 'text', style: 'tr', evidence: false, ambiguous: null, integer: false, decimals: 0, dateSure: true, dateBad: null, dateMixed: false, distinct: new Set(rows.map(r => (r[i] == null ? null : String(r[i]).trim())).filter(v => v != null)).size });
const VERSION_NAME = /(^|[^\p{L}])(sürüm\p{L}{0,2}|surum|versiyon\p{L}{0,2}|version|ver|revizyon\p{L}{0,2}|revision|rev)(\s*(no|nr|kodu|numarası|number)\.?)?$/iu;

/**
 * Ham satırlardan tablo: başlık, benzersiz sütun adları, sütun türü ve sayı biçimi (TR/EN). rowNo: kaynak dosyadaki satır numarası (1'den).
 * opts.pct: ham sütun indisine göre Excel'de yüzde biçimli sayı hücresi sayısı (read.js, sayfanın pct alanı).
 */
export function toTable(rawRows, opts = {}) {
  // opts.headerRow: kullanıcının seçtiği başlık satırı (0'dan). Dosyada öyle dolu bir satır yoksa yok sayılır, başlık yeniden aranır
  const elle = Number.isInteger(opts.headerRow) && (rawRows[opts.headerRow] || []).some(v => !isBlank(v)) ? opts.headerRow : null;
  const info = elle == null ? headerInfo(rawRows) : dayHeader(rawRows, elle) || { h: elle, names: null, skip: 0, first: null }; if (opts.subData && info.skip) Object.assign(info, { skip: 0, names: info.sub ? null : info.names });   // kullanıcı: başlığın altındaki satır da kayıttır
  const noHeader = info.first != null;   // başlıksız liste: ilk satır da veridir
  const h = noHeader ? info.first - 1 : info.h, merged = noHeader || info.names || info.skip || opts.subData ? null : subHeader(rawRows, h);
  const head = noHeader ? [] : merged || info.names || rawRows[h] || [], start = h + (merged ? 2 : 1) + info.skip;
  const fill = fillMerged(rawRows, start); rawRows = fill.rows;
  // Başlığın altında veri sayılmayan satırlar (gün adları, alt başlık): sessizce atlanmaz, notta yazar
  const headMore = rawRows.slice(h + 1, start).map((r, i) => ({ no: h + 2 + i, text: (r || []).filter(v => !isBlank(v)).slice(0, 4).map(v => String(v).trim()).join(' · ') }));
  const body = [];
  // Yazdırma düzenindeki ayırıcı çizgi ("-----", "=====") kayıt değildir
  const ruler = r => { let n = 0; for (const v of r) { if (isBlank(v)) continue; if (typeof v !== 'string' || !/^\s*([-=_])\1{2,}\s*$/.test(v)) return false; n++; } return n > 0; };
  rawRows.slice(start).forEach((r, i) => { if (r && r.some(v => !isBlank(v)) && !ruler(r)) body.push({ r: errCells(r), no: start + i + 1 }); });
  const width = Math.max(head.length, ...body.slice(0, 1000).map(x => x.r.length));
  const seen = new Map(), columns = [];
  for (let c = 0; c < width; c++) {
    let name = isBlank(head[c]) ? null : String(head[c]).trim().replace(/\s+/g, ' ');
    if (name == null) { if (!body.some(x => !isBlank(x.r[c]))) continue; name = `#${c + 1}`; }
    const k = norm(name); const n = (seen.get(k) || 0) + 1; seen.set(k, n);
    columns.push({ name: n > 1 ? `${name} (${n})` : name, src: c, ...(info.g && info.g.n >= 5 && info.cols.has(c) ? { day: true } : {}) });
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
    if (typeof first === 'string' && TOTAL_RE.test(first.trim())) totals.push({ label: first.trim().replace(/\s+/g, ' '), no, at: rows.length, row: columns.map(c => (isBlank(r[c.src]) ? null : r[c.src])) });
    else { rows.push(columns.map(c => (isBlank(r[c.src]) ? null : r[c.src]))); rowNo.push(no); }
  });
  // SAP/ERP dökümündeki "20260315" tarihi: sayı sanılırsa toplanır ve anahtara giremez. Dolu bütün değerler geçerli gün ise tarihe çevrilir.
  columns.forEach((col, i) => {
    const iso = new Map(); let n = 0;
    for (const r of rows) { const v = r[i]; if (v == null) continue; const s = typeof v === 'number' ? String(v) : String(v).trim(); if (!iso.has(s)) { const x = compactDate(s); if (!x) return; iso.set(s, x); } n++; }
    if (!n || (iso.size < 5 && !/tarih|date|dat\b|gün/i.test(col.name))) return;
    rows.forEach(r => { if (r[i] != null) r[i] = iso.get(typeof r[i] === 'number' ? String(r[i]) : r[i].trim()); });
  });
  columns.forEach((col, i) => { col.pctCells = (opts.pct && opts.pct[col.src]) || 0; Object.assign(col, profile(rows.map(r => r[i]), col.pctCells, null, col.name));
    // Noktalı kod ("101.1" ile "101.10" iki ayrı poz, "1.2.10" bir hesap kodu) sayı değildir: adı kod/no olan ve metin olarak ondalık taşıyan sütun metin kalır
    if (col.type === 'number' && !col.integer && !col.percent && KEY_NAME.test(col.name) && rows.some(r => typeof r[i] === 'string')) Object.assign(col, { type: 'text', style: 'tr', evidence: false, ambiguous: null, integer: false, decimals: 0, distinct: new Set(rows.map(r => (r[i] == null ? null : String(r[i]).trim())).filter(v => v != null)).size }, {});
    // Sürüm numarası ondalık sayı değildir: 1.1 ile 1.10 iki ayrı sürümdür (adı sürüm/revizyon ile biten ve noktalı yazılmış sütun)
    if (col.type === 'number' && !col.integer && !col.percent && VERSION_NAME.test(col.name) && rows.some(r => typeof r[i] === 'string') && rows.every(r => typeof r[i] !== 'string' || /^\s*\d{1,3}(\.\d{1,3})*\s*$/.test(r[i]))) Object.assign(col, asText(rows, i));
    // Kod sütununda "01.02.10" hesap kodudur: iki haneli yıllı noktalı/tireli yazım tarih sayılırsa "1.02.10" ile "01.02.10" tek koda iner (K3)
    if (col.type === 'date' && KEY_NAME.test(col.name) && rows.some(r => typeof r[i] === 'string' && /^\d{1,2}([.-])\d{2}\1\d{2}$/.test(r[i].trim()))) Object.assign(col, { type: 'text', style: 'tr', evidence: false, dateSure: true, dateBad: null, dateMixed: false, distinct: new Set(rows.map(r => (r[i] == null ? null : String(r[i]).trim())).filter(v => v != null)).size });
    if (col.type === 'text' && KEY_NAME.test(col.name)) col.unique = col.distinct / Math.max(1, rows.filter(r => r[i] != null).length);
  });
  const errs = []; rows.forEach((r, i) => r.forEach((v, c) => { if (isErr(v)) errs.push({ row: rowNo[i], c, code: v }); }));
  return { headerRow: h, headerRows: noHeader ? 0 : merged ? 2 : 1 + info.skip, headerManual: elle != null, headMore, noHeader, merged: fill.n, errs, columns, rows, rowNo, skippedTotals: totals.length, totals, pageHeads };
}

/**
 * Üst satırlar: "Batı Marmara" satırı, hemen altındaki illerin toplamı. Adında toplam yazmaz; kıyasa girerse fark iki kez sayılır.
 * Bir satır, altındaki en az iki satırın toplamına bütün sayı sütunlarında eşitse adaydır; satırların en az %60'ı böyle grupların
 * içinde değilse hiçbiri sayılmaz (tek tük rastlantı). Otopano'daki findParents ile aynı kural. Dönüş: satır indisleri kümesi ya da null.
 */
export function parentRows(T) {
  const n = T.rows.length; if (n < 5 || n > 20000) return null;
  const cs = T.columns.map((c, i) => i).filter(i => { const c = T.columns[i]; return c.type === 'number' && !c.percent && c.blank <= 0.4 && !KEY_NAME.test(c.name) && T.rows.every(r => r[i] == null || parseNumber(r[i], c.style) != null); }).slice(0, 8);
  if (!cs.length) return null;
  const val = T.rows.map(r => cs.map(i => parseNumber(r[i], T.columns[i].style) || 0)), neg = val.some(v => v[0] < 0), tol = (v, k) => 0.05 + Math.min(k * 0.5, Math.abs(v) * 0.002);
  const up = new Set(); let kids = 0;
  for (let pass = 0; pass < 3; pass++) {
    const L = []; for (let i = 0; i < n; i++) if (!up.has(i)) L.push(i);
    let found = 0;
    for (let a = 0; a < L.length; a++) {
      const v = val[L[a]]; if (Math.abs(v[0]) < (cs.length > 1 ? 2 : 20)) continue;
      const s = cs.map(() => 0); let end = -1;
      for (let b = a + 1, k = 1; b < L.length && k <= 150; b++, k++) {
        const w = val[L[b]]; for (let c = 0; c < s.length; c++) s[c] += w[c];
        if (k >= 2 && s.every((x, c) => Math.abs(x - v[c]) <= tol(v[c], k))) { end = b; break; }
        if (!neg && s[0] > v[0] + tol(v[0], k)) break;
      }
      if (end < 0) continue;
      up.add(L[a]); found++; if (!pass) { kids += end - a; a = end; }
    }
    if (!found) break;
    if (!pass && (found < 2 || (kids + found) / L.length < 0.6)) return null;
  }
  up.cols = cs; return up.size ? up : null;
}
function dropRows(T, set) {
  const text = T.columns.findIndex(c => c.type === 'text'), keep = T.rows.map((r, i) => i).filter(i => !set.has(i));
  set.forEach(i => T.totals.push({ label: String(T.rows[i][text >= 0 ? text : 0] ?? '').trim().replace(/\s+/g, ' '), no: T.rowNo[i], parent: true }));
  T.rows = keep.map(i => T.rows[i]); T.rowNo = keep.map(i => T.rowNo[i]); T.skippedTotals = T.totals.length; T.sumCols = set.cols;   // üst satır bu sütunların toplamı: toplanabildiklerinin kanıtı
}

/**
 * "09.2026" ve "9/2026" ay mı, ondalık sayı mı (9,2026)? Ay sayı sanılırsa toplanır ve satırı tanıtamaz; sayı ay sanılırsa bütün satırlar "değişti" çıkar. İkincisi daha kötüdür:
 * emin olunmayan sütun sayı kalır. Karar iki dosya için birliktedir (monthPairs); dosya başına verilince bir dosyada ay, ötekinde sayı oluyordu (sürüm denemesi 12).
 * Sayı hücresi yalnız dört ondalıkla duruyorsa aydır: 1,2 "1.2000" diye okunmaz, 9,202 (2020 mi, 9,202 mi) belirsizdir. Birkaç aykırı hücre ("-", "Süresiz") kararı bozmaz.
 * Dönüş: { m: değer → ["09", 2026], sifir: başında sıfırı ya da eğik çizgisi olan yazım var, sep: ilk hücrenin ayracı, orta: ortadaki yıl } ya da null.
 */
const MONTH_CELL = /^\s*(0?[1-9]|1[0-2])([./])((?:19|20)\d{2})\s*$/, MONTH_NAME = /(^|[^\p{L}])(dönem\p{L}*|donem\p{L}*|period|periode|perio|monat|skt|expiry|expiration|vade\p{L}*|termin\p{L}*)($|[^\p{L}])/iu;
function monthCells(T, i) {
  const m = new Map(), yil = new Map(); let n = 0, ay = 0, sifir = false, sep = '';
  for (const r of T.rows) { const v = r[i]; if (v == null || isErr(v)) continue; n++; if (m.has(v)) { ay++; continue; } const x = MONTH_CELL.exec(String(v)); if (!x) continue; ay++; m.set(v, [x[1].padStart(2, '0'), +x[3]]); sep ||= x[2]; yil.set(+x[3], 1); if (typeof v === 'string' && (x[1][0] === '0' || x[2] === '/')) sifir = true; }
  if (!ay || n - ay > Math.max(ay >= 3 ? 1 : 0, 0.1 * n)) return null;
  // Dönemler birkaç yıla yayılır; uzak yıl ("12.2099": süresiz) sütunu bozmaz ama yılların çoğu birbirine yakın olmalıdır
  const y = [...yil.keys()].sort((p, q) => p - q), orta = y[y.length >> 1]; return y.filter(q => Math.abs(q - orta) <= 10).length >= 0.5 * y.length ? { m, sifir, sep, orta } : null;
}
/**
 * Ay sayılan sütunun hücresi tek yazıma iner: iki haneli ay, ikinci dosyanın ayracı ("09.2026" ile "9/2026" aynı aydır).
 * Excel sayısı ve ondan kaydedilen CSV sondaki sıfırı yutar (10.2030 → 10,203): sütun ay sayıldıktan sonra böyle hücre dört ondalıkla yeniden okunur, yalnız yıl ötekilere yakınsa ya da o ay öteki dosyada yazılıysa.
 * Yine uymayan sayı ("1.5000" ile 1,5) sayı değeriyle yazılır; yoksa yalnız yazımı farklı satır "değişti" çıkardı.
 */
function monthText(v, x, y) {
  let z = x.m.get(v); if (z) return z[0] + y.sep + z[1]; if (isErr(v)) return v;
  const s = String(v).trim(), n = typeof v === 'number' ? v : /^\d+\.\d+$/.test(s) ? +s : null;
  if (n != null && (z = MONTH_CELL.exec(n.toFixed(4))) && Math.abs(+z[0] - n) < 1e-9 && ([x, y].some(q => Math.abs(z[3] - q.orta) <= 10) || [x, y].some(q => q.m.has(z[0]) || q.m.has('0' + z[0])))) return z[1].padStart(2, '0') + y.sep + z[3];
  return n != null ? String(n) : s;
}
/** İki dosyada da ay olan eşli sütunları metne çevirir (monthText). Dönüş: çevrilen sütunlar (B'deki ad). */
function monthPairs(A, B, map) {
  const out = []; map.pairs.forEach(p => {
    const ca = A.columns[p.a], cb = B.columns[p.b]; if (nameKind(ca.name) || nameKind(cb.name) || ca.pctCells || cb.pctCells) return;
    const x = monthCells(A, p.a), y = x && monthCells(B, p.b); if (!y) return;
    const ad = c => MONTH_NAME.test(c.name) || DATE_NAME.test(c.name) || isPeriodName(c.name); if (!ad(ca) && !ad(cb) && !x.sifir && !y.sifir) return;
    [[A, p.a, x, y], [B, p.b, y, { ...x, sep: y.sep }]].forEach(([T, i, q, o]) => { T.rows.forEach(r => { if (r[i] != null) r[i] = monthText(r[i], q, o); }); Object.assign(T.columns[i], asText(T.rows, i), { month: true, percent: false, flag: false, numBad: null }); const n = T.rows.filter(r => r[i] != null).length; T.columns[i].unique = T.columns[i].distinct / Math.max(1, n); });
    out.push(cb.name);
  }); return out;
}

/**
 * 10E4, 1E5, 2E3: rakam, E, rakam. Raf ve ürün kodu böyle yazılır; sayıya dönünce 10E4 ile 1E5 aynı 100000 oluyor, kodun değiştiği görünmüyordu (1 Ocak 2027).
 * Değerlerin sayı yazımında olanlarının hepsi düz rakam ya da bu biçimdeyse sütun koddur; ondalıklı ya da işaretli tek değer (1.5E+06, 1E+05, -3) sütunu sayı yapar. Adı tutar ya da adet diyen sütun sayıdır.
 */
function expCodes(kinds) {
  let k = false;
  for (const v of kinds) { const s = typeof v === 'number' ? String(v) : v.trim(); if (DIGITS.test(s)) continue; if (/^\d+e\d+$/i.test(s) && typeof v === 'string') k = true; else if (typeof v === 'number' || parseNumber(v, 'tr') != null || parseNumber(v, 'en') != null) return false; }
  return k;
}
/** Sütun profili: tür (number/date/text), sayı biçimi, boşluk oranı, benzersizlik, yüzde sütunu mu. pctCells: Excel yüzde biçimli hücre sayısı.
 *  forced: 'tr' | 'en' verilirse yazım buna göre (öbür dosyadan ya da kullanıcıdan gelen karar). */
function profile(vals, pctCells = 0, forced = null, name = '', anyDate = false) {
  const nonEmpty = vals.filter(v => v != null && !isErr(v)), n = nonEmpty.length || 1;   // #YOK sütunun türünü değiştirmez
  const strs = nonEmpty.filter(v => typeof v === 'string');
  // Sütun bir kez gezilir, sonraki sorular yalnız farklı değerlere sorulur: depo adı ya da tarih 300 bin kez yeniden okunmaz
  const seen = new Map(); for (const v of nonEmpty) seen.set(v, (seen.get(v) || 0) + 1);
  const kinds = [...seen.keys()], ok = (style, strict) => { let k = 0; for (const [v, c] of seen) if (parseNumber(v, style, strict) != null) k += c; return k; };
  let style = 'tr', evidence = false;
  if (strs.length) { const tr = ok('tr', true), en = ok('en', true); style = en > tr ? 'en' : 'tr'; evidence = tr !== en; }
  if (forced) style = forced;
  const numeric = ok(style) / n, ord = strs.length ? dateOrder(strs) : null, share = f => (strs.length ? kinds.reduce((k, v) => (typeof v === 'string' && f(v) ? k + seen.get(v) : k), 0) / n : 0);
  // Kesin yazımlar yetmiyorsa kuşkulu yazımlar da sayılır, ama yalnız sütunun adı (ya da öbür dosya: anyDate) tarih diyorsa
  let dates = share(v => sureDate(v, ord.order, name)); if (dates < 0.9 && (anyDate || DATE_NAME.test(name))) dates = share(v => parseDate(v, ord.order));
  if (dates >= 0.9 && yearFirst(strs)) dates = 0;
  // Baştaki sıfırlı metin ("001", "0042") kod/sicil demektir: sayıya çevrilirse "001" ile "1" aynı anahtar olur (GH-019).
  const leadingZero = strs.some(v => /^\s*0\d+\s*$/.test(v));
  const type = numeric >= 0.9 && !leadingZero && (forced || nameKind(name) || !expCodes(kinds)) ? 'number' : dates >= 0.9 ? 'date' : 'text';
  let dateSure = true;
  if (type === 'date') { style = forced === 'mdy' || forced === 'dmy' ? forced : ord.order; dateSure = ord.sure || style === forced; }
  // Benzersizlik anahtar kuralıyla sayılır: "1E3" ile "1000" iki ayrı değerdir (K3); yoksa kod sütunu benzersiz görünmez ve anahtar genişler
  const uniq = new Set(kinds.map(v => normValue(v, type, style, KEY_OPT))).size;
  // Sayı sütununda okunamayan hücre toplama girmez; sayısı ve bir örneği notla söylenir (K3 eki, K5)
  let numBad = null;
  if (type === 'number' && numeric < 1) { let k = 0, ex = null; for (const [v, c] of seen) if (parseNumber(v, style) == null && !isDash(v)) { k += c; if (ex == null) ex = String(v).trim(); } if (k) numBad = { n: k, ex }; }
  // Tarih sütununda tarih olarak okunamayan hücreler metin olarak karşılaştırılır; sayısı ve bir örneği notla söylenir (K3)
  let dateBad = null;
  if (type === 'date') { let k = 0, ex = null; for (const [v, c] of seen) if (dateOf(v, style) == null) { k += c; if (ex == null) ex = String(v).trim(); } if (k) dateBad = { n: k, ex }; }
  const integer = type === 'number' && kinds.every(v => Number.isInteger(parseNumber(v, style)));
  // Gösterim ondalığı (K30): sütundaki en çok ondalık (en çok 2). Toplamlar hep bu kadar ondalıkla yazılır:
  // "1.131.547,65 → 1.100.559,7" gibi aynı cümlede iki ayrı ondalık görünmez.
  const decimals = type !== 'number' || integer ? 0 : Math.min(2, kinds.reduce((mx, v) => { if (mx >= 2) return mx; const x = parseNumber(v, style); if (x == null) return mx; const m = /\.(\d+)/.exec(String(+x.toPrecision(15))); return Math.max(mx, m ? m[1].length : 0); }, 0)); // reduce: yayma (...) 200.000 satırda yığını taşırıyordu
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
  const flag = integer && nonEmpty.length > 10 && uniq === 2 && kinds.every(v => { const x = parseNumber(v, style); return x === 0 || x === 1; });
  return { type, style, evidence, flag, blank: 1 - nonEmpty.length / (vals.length || 1), unique: uniq / n, distinct: uniq, integer, decimals, percent, ambiguous, numBad, dateSure, dateBad, dateMixed: type === 'date' && !!(ord && ord.mixed) };
}

// Binlik boşluk hangi Unicode boşluğuyla yazılırsa yazılsın aynıdır (00A0, 2007, 2009, 202F …; dışa aktaran programa göre değişir)
const KEY_PLAIN = /^-?(\d[\d.,]*|\d{1,3}([^\S\r\n]+\d{3})+([.,]\d+)?)$/, KEY_OPT = { code: true };
/** Karşılaştırma için tek biçim: sayı → number, tarih → ISO, metin → kırpılmış dize. o.code: anahtar/kod sütunu (sayıya yalnız yalın yazım çevrilir). */
export function normValue(v, type, style, o = {}) {
  if (v == null) return null;
  if (type === 'number') {
    if (typeof v === 'string' && v.length < 16 && DIGITS.test(v)) return Number(v);
    // Anahtar ve kod sütunu metindir (K3): yalın sayı yazımı (123, 123.0, 1.000, 1 000) dışındaki her şey ("1E3", "+123", "(5)") yazıldığı gibi kalır.
    // Üs ve işaret eşleştirme nedeni olmaz: "1E3" ile "1000" iki ayrı koddur.
    if (o.code && typeof v === 'string' && !KEY_PLAIN.test(v.trim())) return o.ci ? norm(v) : v.trim();
    const x = parseNumber(v, style);
    // Tur 2: 15 haneden uzun tam sayı (sipariş no, kart no, uzun barkod) sayıya çevrilince son haneleri kaybolur;
    // 9123456789012345671 ile …672 "aynı" görünüyordu. Böyle değer haneleriyle karşılaştırılır.
    if (x != null && typeof v === 'string') { const m = /^\s*([-+]?)0*(\d{16,})\s*$/.exec(v); if (m) return '#' + (m[1] === '-' ? '-' : '') + m[2]; }
    return x == null ? (o.ci ? norm(v) : String(v).trim()) : x;
  }
  if (type === 'date') return dateOf(v, style === 'mdy' ? 'mdy' : 'dmy') ?? (typeof v === 'string' ? v.trim() : v);
  let s = String(v); if (o.trim !== false) s = s.trim().replace(/\s+/g, ' ');
  if (o.ci) s = s.toLocaleLowerCase('tr');
  return s;
}

/**
 * 10E4 ile 1E5: ikisi de rakam, E, rakam ve yazıları farklıysa kod değişmiştir. Sütun sayı okunsa da (yazım hatası tek bir "12,5" ya da eksi hücre yeter)
 * aynı 100000 sayılıp gizlenmez. 1E5 ile 100000 ya da 1E+05 aynı sayıdır. Adı tutar ya da adet diyen sütunda sayı sayıdır.
 */
const EXP_CODE = /^\s*\d+e\d+\s*$/i;
const codeChanged = (x, y, name) => typeof x === 'string' && typeof y === 'string' && x !== y && EXP_CODE.test(x) && EXP_CODE.test(y) && x.trim() !== y.trim() && !nameKind(name);
/** Eşlenen iki hücre aynı mı? Yazım aynıysa ham değerin aynılığı yeter. */
const sameCell = (A, B, p, x, y) => { const ca = A.columns[p.a], sb = B.columns[p.b].style, v = x[p.a], w = y[p.b]; if (ca.type === 'number' && codeChanged(v, w, ca.name)) return false; return (v === w && (ca.style === sb || ca.type === 'text')) || normValue(v, ca.type, ca.style) === normValue(w, ca.type, sb); };

/* ---------------------------------------------------------------- Sütun eşleştirme */

/** Aynı adlı sütunlar eşleşir; kalanlar için ad + değer benzerliğiyle öneri. Dönüş: [{a, b, how, score}], yeni ve kalkan sütunlar. */
const MONTHS = /(?<!\p{L})(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)(?!\p{L})/gu;
/** Sütun adının yılı ve ayı çıkarılmış hâli; adda dönem yoksa ya da dönemden başka sözcük kalmıyorsa ''. */
export function periodless(name, bare = false) {
  const s = norm(name).replace(/i\u0307/g, 'i'), t = s.replace(/(?<!\d)(19|20)\d{2}(?!\d)/g, '#').replace(/(?<!\p{L})(fy|q|ç)\s?\d{1,2}(?!\d)/gu, '#').replace(MONTHS, '#');
  return t !== s && (bare || /\p{L}{2,}/u.test(t)) ? t.replace(/\s+/g, ' ') : '';   // bare: adı yalnız dönem olan sayfa ("Şubat 2026")
}
export function mapColumns(A, B) {
  const pairs = [], usedA = new Set(), usedB = new Set();
  A.columns.forEach((ca, i) => { const j = B.columns.findIndex((cb, k) => !usedB.has(k) && norm(cb.name) === norm(ca.name)); if (j >= 0) { pairs.push({ a: i, b: j, how: 'name', score: 1 }); usedA.add(i); usedB.add(j); } });
  // "2025 Yılı Birim Fiyatı" ↔ "2026 Yılı Birim Fiyatı", "pop2022" ↔ "pop2023", "Şubat Tutarı" ↔ "Mart Tutarı": dönemi çıkarınca aynı ad.
  // Yalnız iki dosyada da tek sütun o ada iniyorsa; "Tutar 2024 | Tutar 2025" yan yanaysa hangisinin hangisi olduğu bilinemez.
  const count = T => { const m = new Map(); T.columns.forEach(c => { const k = periodless(c.name); if (k) m.set(k, (m.get(k) || 0) + 1); }); return m; };
  const pa = count(A), pb = count(B);
  A.columns.forEach((ca, i) => { const k = !usedA.has(i) && periodless(ca.name); if (!k || pa.get(k) !== 1 || pb.get(k) !== 1) return; const j = B.columns.findIndex((cb, x) => !usedB.has(x) && periodless(cb.name) === k); if (j >= 0) { pairs.push({ a: i, b: j, how: 'period', score: 1 }); usedA.add(i); usedB.add(j); } });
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
  pairs.sort((x, y) => x.a - y.a);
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

const KEY_WORD = /(^|[\s_./-])(kod|kodu|kd|no|nosu|numara|numarası|id|key|sku|barkod|code|number|nr|sicil|sicili|pernr|tckn|vkn)($|[\s_./:-])/i;
// Bitişik yazılan kimlik adları: ItemID, orderId, POID, siparisNo, stokKodu
const KEY_NAME = { test: s => KEY_WORD.test(s) || /[A-Za-zÇĞİÖŞÜçğıöşü](ID|Id|No|Kod|Kodu|Code|Key)$/.test(String(s).trim()) };
// Toplamı anlamsız sütunlar: yıl, ay, sıra, enlem, posta kodu, telefon… (adın bir kelimesi olarak)
const NOT_ADDITIVE = new Set(['yıl', 'yil', 'year', 'ay', 'month', 'hafta', 'week', 'gün', 'day', 'sıra', 'sira', 'enlem', 'boylam', 'lat', 'latitude', 'lon', 'long', 'lng', 'longitude', 'fips', 'cwe', 'zip', 'zipcode', 'postcode', 'posta', 'telefon', 'phone', 'tel', 'sürüm', 'version']);
// Gün, ay, yıl, hafta, vardiya: tam sayı olsa da değer değil, satırı tanıtan sütundur ("Depo + Gün")
const PERIOD_NAME = new Set(['yıl', 'yil', 'year', 'ay', 'month', 'hafta', 'week', 'gün', 'gun', 'day', 'vardiya', 'shift']);
const isPeriodName = name => { const w = norm(name).split(/[^\p{L}\p{N}]+/u).filter(Boolean); return w.length <= 2 && w.some(x => PERIOD_NAME.has(x)) && !w.some(x => /^(sayısı|sayisi|adedi|count|days|toplam|total)$/.test(x)); };
// Belgenin satırını sayan sütun (Kalem, Satır, Sıra, Poz): tek başına anahtar olmaz, bir kod/no sütunuyla birlikte olur (Sipariş No + Kalem)
const LINE_NAME = { test: name => { const w = words(name); return w.length <= 3 && w.some(x => isWord(/^(kalem|kalemi|klm|satır|satırı|satir|sıra|sira|poz|pozisyon|item|itm|line|ln|position|pos|seq|sequence|posnr|ebelp|zeile|buzei|rspos|bnfpo|tapos)$/, x)) && !w.some(x => /^(sayısı|sayisi|adedi|adet|miktar|miktarı|count|qty|quantity|toplam|toplamı|total|tutar|tutarı|amount|fiyat|fiyatı|price)$/.test(x)); } };
// Adı "no/kod" demeyen belge ve yer sütunları (SAP, Logo, Netsis, WMS başlıkları: "Satınalma blg.", "Teslimat", "SAS", "Sip.", "Lot"). Yalnız anahtar seçiminde
// kullanılır; adın SON sözcüğüne bakılır ("Belge Türü", "Sipariş Tarihi" değil) ve sayı sütununda değer de belge numarası gibi olmalıdır (docColumn).
const DOC_WORD = /^(blg|belge|belgesi|bel|teslimat|teslimatı|delivery|irs|irsaliye|irsaliyesi|fat|fatura|faturası|invoice|sip|sipariş|siparis|siparişi|order|sas|sat|sto|po|ref|referans|reference|fiş|fişi|evrak|evrağı|sevkiyat|shipment|iade|makbuz|dekont|document|doc|waybill|vbeln|ebeln|belnr|mblnr|aufnr|banfn|tknum|rsnum|beleg|lieferung|lieferschein|auftrag|bestellung|rechnung)$/;
const PLACE_WORD = /^(depo|deposu|warehouse|wh|ambar|lokasyon|lokasyonu|location|loc|adres|adresi|lot|lotu|parti|partisi|batch|seri|serial|hu|tb|sscc|koli|palet|pallet|malzeme|material|ürün|item|stok|matnr|artikel|article|charg|charge|lenum|exidv)$/;
// Tesis ve şube: kod bir iki haneli sayı da olabilir (Şube 3)
const SITE_WORD = /^(şube|şubesi|sube|işyeri|isyeri|tesis|tesisi|fabrika|mağaza|mağazası|plant|site|branch|store|werk|werks|lagerort|lgort|lgnum|lgtyp|lgpla|lagerplatz)$/, SITE_NAME = /(^|\s)(iş|üretim|is|uretim)\syeri$/;
// Masraf yeri (SAP: Kostenst., KOSTL): adı no/kod demez ama kodudur; sayıysa hane sayısı sabittir (1010, 1020)
const COST_NAME = /(^|\s)((masraf|maliyet|gider|kâr|kar)\s(yeri|merkezi)|cost\s(center|centre)|kostl|kostenstelle)$/;
const siteName = name => isWord(SITE_WORD, lastWord(name)) || SITE_NAME.test(words(name).join(' '));
const HOUSE_WORD = /^(depo|deposu|dp|warehouse|wh|ambar)$/, LOT_WORD = /^(lot|lotu|parti|partisi|batch|charg|charge)$/, TEXT_OF = /^(adı|ad|tanımı|tanım|açıklama|açıklaması|metin|metni|name|description|desc|text)$/;
const SPOT_WORD = /^(depo|deposu|dp|warehouse|wh|ambar|lokasyon|lokasyonu|location|loc|adres|adresi|hücre|göz|raf|lot|lotu|parti|partisi|batch|charg|charge|seri|serial)$/;
// Bitişik kısaltma büyük harften bölünür: "SipKlm" → sip, klm. "Delivery Note" gibi adlarda "note" belgenin kendisidir, sözcük sayılmaz
const words = name => { const w = norm(String(name == null ? '' : name).replace(/(\p{Ll})(?=\p{Lu})/gu, '$1 ')).split(/[^\p{L}\p{N}]+/u).filter(Boolean); if (w.length > 1 && w[w.length - 1] === 'note' && /^(delivery|delıvery|dispatch|dıspatch|shipping|shıppıng|goods|credit|credıt|debit|debıt)$/.test(w[w.length - 2])) w.pop(); return w; };
const lastWord = name => words(name).pop() || '';
// Türkçe küçültme "Item"i "ıtem", "INVOICE"i "ınvoıce" yapar: İngilizce başlık i'li hâliyle de aranır
const isWord = (re, w) => re.test(w) || (w.includes('ı') && re.test(w.replace(/ı/g, 'i')));
// Değeri zamanla değişen sütun: durum, son hareket, güncelleme, termin ve saatli zaman damgası. Başka bir birleşim satırları ayırıyorsa anahtara girmez.
const LAST_EVENT = /^(son|last|latest)\s(?!kullanma|tüketim|kul)|(^|\s)(durum|durumu|statü|statüsü|status|aşama|aşaması|güncelleme|güncellenme|değişiklik|değiştirme|updated|modified|changed|termin|termini|eta)(\s|$)|^(teslim|istenen|planlanan)\s(tarihi|tarih)$/u;
// "Kod açıklaması", "Belge türü", "Kod grubu": adında kod geçse de satırı tanıtmaz
const DESC_WORD = /^(açıklama|açıklaması|adı|ad|tanımı|tanım|türü|tür|tipi|tip|grubu|grup|name|description|desc|type|group|adedi|adet|miktarı|sayısı|count|qty)$/;
const keyName = name => KEY_NAME.test(name) && !isWord(DESC_WORD, lastWord(name));
// Malzeme/parça kodu ("Part No", "Ürün No"): adı no ile bitse de belge değildir; kalemle birleşimi küçük tabloda rastlantıyla benzersiz olur
const stockName = name => /^(malzeme|material|ürün|stok|sku|item|article|artikel|matnr|part|parça)$/.test(words(name).find(w => /^(malzeme|material|materıal|ürün|stok|sku|item|ıtem|article|artıcle|artikel|matnr|part|parça)$/.test(w))?.replace(/ı/g, 'i') || '');
const lotName = name => isWord(LOT_WORD, lastWord(name)) || isWord(LOT_WORD, words(name)[0] || '');
// Depo içindeki yer (Raf, Göz No, Lokasyon Kodu, Adres): malın kimliği değil, o anki yeridir. "Raf Ömrü", "Adres Sayısı" yer değildir
const SHELF_WORD = /^(raf|rafı|göz|gözü|hücre|hücresi|lokasyon|lokasyonu|location|loc|adres|adresi|bin|shelf|slot|lgpla|lagerplatz)$/;
const shelfName = name => { const w = words(name); while (w.length > 1 && isWord(/^(kod|kodu|no|nosu|numarası|id|code|number|nr)$/, w[w.length - 1])) w.pop(); return w.length <= 3 && isWord(SHELF_WORD, w[w.length - 1] || ''); };
const volatileColumn = (T, i) => {
  const c = T.columns[i]; if (isWord(LAST_EVENT, norm(c.name).replace(/[^\p{L}\p{N}]+/gu, ' ').trim())) return true;
  if (c.type !== 'date') return false;
  let n = 0, saat = 0; for (const r of T.rows) { if (r[i] == null) continue; if (/\d:\d\d/.test(String(r[i]))) saat++; if (++n >= 200) break; }
  return n > 0 && saat >= 0.5 * n;
};
/** Tarih, saat (08:30) ya da durum gibi değeri zamanla değişen sütun mu? */
const timed = (T, i) => {
  if (T.columns[i].type === 'date' || volatileColumn(T, i)) return true;
  let n = 0, saat = 0; for (const r of T.rows) { if (r[i] == null) continue; if (/^\s*\d{1,2}[:.]\d\d(:\d\d)?\s*$/.test(String(r[i])) && T.columns[i].type !== 'number') saat++; if (++n >= 200) break; }
  return n > 0 && saat >= 0.9 * n;
};
/** Belge ya da yer sütunu mu? Sayıysa belge numarası gibi: en az 5 haneli ve hane sayısı hemen hemen sabit ("Sipariş" sütunu 3, 12, 40 ise adettir). */
const docColumn = (T, i) => {
  const c = T.columns[i], w = lastWord(c.name), site = siteName(c.name); if (!isWord(DOC_WORD, w) && !isWord(PLACE_WORD, w) && !site) return false;
  if (c.type !== 'number') return c.type === 'text';
  if (!c.integer) return false;
  let lo = 99, hi = 0; for (const r of T.rows) { const x = parseNumber(r[i], c.style); if (x == null) continue; if (x < 0) return false; const k = String(x).length; if (k < lo) lo = k; if (k > hi) hi = k; }
  if (site) return hi <= 5;
  return isWord(DOC_WORD, w) ? lo >= 5 && hi - lo <= 1 : lo >= 3 && hi === lo;
};
const costColumn = (T, i) => {
  const c = T.columns[i]; if (c.type !== 'number' || !c.integer || !isWord(COST_NAME, words(c.name).join(' '))) return false;
  let n = 0; for (const r of T.rows) { const x = parseNumber(r[i], c.style); if (x == null) continue; const k = x < 0 ? 0 : String(x).length; if (k < 3 || (n && k !== n)) return false; n = k; } return n > 0;
};
const notAdditive = name => KEY_NAME.test(name) || norm(name).split(/[^\p{L}\p{N}]+/u).some(w => NOT_ADDITIVE.has(w));
/** Satırın kalemi anlatan hücreleri (metin; adı tutar ya da adet demeyen tam sayı) iki dosyada aynı mı? Tarih ve ölçüler aydan aya değişir, bakılmaz. */
export function sameRowText(T, r, U, q, cols) {
  return cols.every(([i, j]) => {
    const c = T.columns[i], d = U.columns[j], anlatir = x => x.type === 'text' || (x.type === 'number' && x.integer && !x.percent && !nameKind(x.name)); if (c.type === 'date' || d.type === 'date' || !(anlatir(c) || anlatir(d))) return true;
    const x = r[i] == null ? '' : norm(r[i]), y = q[j] == null ? '' : norm(q[j]); return x === y || keyOf(T, r, [i]) === keyOf(U, q, [j]);
  });
}
/**
 * Dosyalardan birinde tek satır varsa: o sütunda tek değer olduğu için hiçbir sütun "ayırt edici" görünmez ve anahtar bulunamadı denirdi. Yalnız adı kimlik diyen
 * (kod, no, id) sütun anahtar olur, o da tek satırdaki bütün kimlikler ötekinde aynı satırda duruyorsa. Ortak "Para Birimi", "Depo" kalemi tanımaz. Satırın adı gibi öteki bilgileri
 * de aynı kalmalıdır: "Şirket Kodu" 100 olan Boru ile Kablo tek kalem değildir. Biri tutmazsa tahmin edilmez, olağan arama sürer.
 */
function singleRowKey(A, B, map) {
  if (!A.rows.length || !B.rows.length || Math.min(A.rows.length, B.rows.length) > 1) return null;
  const [T, U, t, u] = A.rows.length === 1 ? [A, B, 'a', 'b'] : [B, A, 'b', 'a'], ks = map.pairs.map((p, k) => k).filter(k => {
    const i = map.pairs[k][t], c = T.columns[i]; return keyName(A.columns[map.pairs[k].a].name) && T.rows[0][i] != null && c.type !== 'date' && !(c.type === 'number' && !c.integer);
  }), at = x => ks.map(k => map.pairs[k][x]), hepsi = x => map.pairs.map(p => p[x]);
  if (!ks.length || ![[A, 'a'], [B, 'b']].every(([X, x]) => isUniqueKey(X, at(x), hepsi(x)))) return null;
  const aranan = keyOf(T, T.rows[0], at(t)), es = U.rows.find(r => keyOf(U, r, at(u)) === aranan); if (!es || !sameRowText(T, T.rows[0], U, es, map.pairs.filter((p, k) => !ks.includes(k)).map(p => [p[t], p[u]]))) return null;
  return { cols: ks, unique: true, dupA: 0, dupB: 0, overlap: 1, reason: 'single', rivals: [], moving: [], sure: true };
}
/**
 * Her iki dosyada da satırı benzersiz kılan en kısa sütun kombinasyonu (en çok 4).
 * Sayısal sütun (adı kod/no/id değilse) ve çok boş sütun aday olmaz; adı "kod/no/id" olan öne çıkar.
 * series: Aylar ekranı; dönem gibi sayı yazılmış boyutlar aranmaz, kalem dönemlerin toplamıyla izlenir.
 * Dönüş: { cols: [eşleşme indisi], unique, dupA, dupB, overlap, reason }
 */
export function guessKey(A, B, map, series = false) {
  const tek = singleRowKey(A, B, map); if (tek) return tek;
  // Sıra numarası (1, 2, 3 …) satırı tanımaz: önce onsuz, sonra sayı yazılmış kod ve boyut sütunlarıyla aranır; numaraya ancak hiçbiri satırları ayırmıyorsa dönülür
  const seq = sequencePairs(A, B, map), sirali = x => x.cols.some(k => seq.includes(k)), tam = x => x && x.unique && x.cols.length > 0 && !sirali(x), son = seq.length === 0;
  const eskisi = () => { const x = guessWith(A, B, map, []); if (x.sure && x.cols.length) return x; const l = map.pairs.map((p, k) => k).filter(k => costColumn(A, map.pairs[k].a) && costColumn(B, map.pairs[k].b)), c = l.length ? guessWith(A, B, map, l) : null; return c && c.unique && c.cols.length ? c : x; };
  if (series) return eskisi();
  const r = guessWith(A, B, map, [], [], son); if (r.sure && r.cols.length && !sirali(r) && (r.unique || son)) return r;
  // Sayı yazılı masraf yeri kod sayılmadan satırlar ayrılmıyorsa kod sayılır (Masraf Yeri + Hesap + Ay + Proje); ayrılıyorsa sonuç değişmez
  const cost = map.pairs.map((p, k) => k).filter(k => costColumn(A, map.pairs[k].a) && costColumn(B, map.pairs[k].b)), c = cost.length ? guessWith(A, B, map, cost, [], son) : null; if (tam(c)) return c;
  const boyut = map.pairs.map((p, k) => k).filter(k => !cost.includes(k) && !seq.includes(k) && dimColumn(A, B, map.pairs[k]));
  // Önce az değerli boyutlar (Dönem, Masraf Çeşidi), yetmezse ötekiler: çok değerli sütun (Plan) rastlantıyla satırları ayırabilir
  const az = boyut.filter(k => A.columns[map.pairs[k].a].distinct <= 2 * Math.sqrt(A.rows.length));
  for (const l of [az, boyut]) {
    if (!l.length || (l === boyut && az.length === boyut.length)) continue;
    const e = guessWith(A, B, map, [...cost, ...l], [], false); if (tam(e) && fixedDims(A, B, map, e.cols, l)) return e;
  }
  if (son) return r;
  return eskisi();
}
/**
 * Sayı yazılmış boyut sütunu (Dönem 9, 10, 11 · Masraf Çeşidi 770100): eksisiz tam sayı, değerleri dosyada yineleniyor ve iki dosyada hemen hemen aynı; adı da tutar ya da
 * adet demiyor. Adına güvenilmez: değerin satırla birlikte sabit kaldığı fixedDims ile ayrıca denenir.
 */
function dimColumn(A, B, p) {
  const ca = A.columns[p.a], cb = B.columns[p.b]; if (ca.type !== 'number' || cb.type !== 'number' || !ca.integer || !cb.integer || ca.percent || ca.flag || ca.blank >= 0.02 || cb.blank >= 0.02 || nameKind(ca.name)) return false;
  if (ca.distinct < 2 || ca.distinct > A.rows.length / 2 || cb.distinct > B.rows.length / 2) return false;
  if ([[A, p.a, ca], [B, p.b, cb]].some(([T, i, c]) => T.rows.some(r => parseNumber(r[i], c.style) < 0))) return false;
  // Kayan dönemde (9-11 ile 10-12) değerlerin en az yarısı ortaktır
  return columnKeep(A, B, p) >= 0.5 && columnKeep(B, A, { a: p.b, b: p.a }) >= 0.5;
}
/** Anahtardaki sayı yazılı boyutlar satırla birlikte sabit mi? Değişen bir değerse (adet, puan) aynı grupta eski değer kalkar, yerine yenisi gelir; bu olay eşlenen satırların %5'ini aşmaz. */
function fixedDims(A, B, map, cols, boyut) {
  const G = cols.filter(k => !boyut.includes(k)); if (G.length === cols.length) return false;   // boyutsuz da bulunan anahtar buranın işi değil
  // Boyut tabloyu gerçekten bölüyor olmalı (her masraf yerinin birkaç dönemi): iki üç yinelenen satırı rastlantıyla ayıran sayı anahtar değildir
  const boy = new Map(); A.rows.forEach(r => { const k = keyOf(A, r, G.map(k => map.pairs[k].a)); boy.set(k, (boy.get(k) || 0) + 1); }); let cok = 0; boy.forEach(n => { if (n > 1) cok += n; }); if (cok < 0.5 * A.rows.length) return false;
  const at = (l, side) => l.map(k => map.pairs[k][side]), D = cols.filter(k => boyut.includes(k)), ka = at(cols, 'a'), kb = at(cols, 'b'), va = new Set(A.rows.map(r => keyOf(A, r, ka))), vb = new Set(B.rows.map(r => keyOf(B, r, kb)));
  const ea = A.rows.filter(r => !vb.has(keyOf(A, r, ka))), eb = B.rows.filter(r => !va.has(keyOf(B, r, kb))), es = A.rows.length - ea.length; if (!es) return false;
  // Her belgede baştan sayılan numara (koli 1, 2, 3) boyut değildir: satır silinince altındakiler kayar. Yeni ay eklenen dönem ise yalnız uzar, kısalmaz
  const kisalir = l => { const n = (T, side) => { const m = new Map(); T.rows.forEach(r => { const k = keyOf(T, r, at(l, side)); m.set(k, (m.get(k) || 0) + 1); }); return m; }, y = n(B, 'b'); return [...n(A, 'a')].some(([k, v]) => y.get(k) < v); };
  const bastan = d => { let en = Infinity; for (const r of A.rows) { const x = parseNumber(r[map.pairs[d].a], A.columns[map.pairs[d].a].style); if (x != null && x < en) en = x; } return en <= 1 || en === 10; };
  if (D.some(d => { const l = cols.filter(k => k !== d); return bastan(d) && reissued(A, B, l.map(k => map.pairs[k]), map.pairs[d]) === 'yeni' && kisalir(l); })) return false;
  // Dosyadan bütünüyle kalkan ay ile yeni gelen ay değer değişikliği değildir; az değerli sütunda bakılır
  const var_ = (T, i) => { const c = T.columns[i], x = new Set(); for (const r of T.rows) if (r[i] != null) x.add(normValue(r[i], c.type, c.style)); return x; };
  return D.every(d => { const p = map.pairs[d], da = var_(A, p.a), db = var_(B, p.b), az = da.size <= 60 && db.size <= 60, gitti = r => az && !db.has(normValue(r[p.a], A.columns[p.a].type, A.columns[p.a].style)), geldi = r => az && !da.has(normValue(r[p.b], B.columns[p.b].type, B.columns[p.b].style));
    const l = cols.filter(k => k !== d), m = new Map(); ea.forEach(r => { if (gitti(r)) return; const k = keyOf(A, r, at(l, 'a')); m.set(k, (m.get(k) || 0) + 1); }); let yer = 0; eb.forEach(r => { if (geldi(r)) return; const k = keyOf(B, r, at(l, 'b')), n = m.get(k) || 0; if (n) { yer++; m.set(k, n - 1); } }); return yer <= 0.05 * es; });
}
// seqOk: satırlar başka türlü ayrılmıyorsa sıra numarasına dönülür mü
function guessWith(A, B, map, cost, moved = [], seqOk = true) {
  const r = guessCalm(A, B, map, cost, moved, seqOk), oynak = r.moving || []; if ((!oynak.length && (r.sure || moved.length)) || moved.length > 5) return r;
  // Değişen bilgi taşıyan sütun (adı tanınmasa da durum, bitiş tarihi) anahtar olamaz: onsuz yeniden aranır. Satırlar yine ayrılmıyorsa değerleri belge numarası gibi duran
  // sayı sütunu (hane sayısı aynı, yinelenen) kod sayılır; o da yetmezse yinelenen satırlar içerikle eşlenir ve notta yazar
  const skip = [...moved, ...oynak], likeDoc = !seqOk ? [] : map.pairs.map((p, k) => k).filter(k => !cost.includes(k) && digitsLikeDoc(A, map.pairs[k].a) && digitsLikeDoc(B, map.pairs[k].b));
  const c = [...(oynak.length ? [guessWith(A, B, map, cost, skip, seqOk)] : []), ...(likeDoc.length ? [guessWith(A, B, map, [...cost, ...likeDoc], skip, seqOk)] : [])].filter(x => x.cols.length), tut = x => { const k = keepScore(A, B, x.cols.map(z => map.pairs[z]), map.pairs); return k.m ? k.s / k.m * k.mate.reduce((n, j) => n + (j >= 0), 0) : 0; };   // yinelenen anahtarda bir satır bir kez sayılır
  if (!c.length) return r; const s = tut(r); return c.find(x => x.unique && tut(x) > s) || (oynak.length && c.filter(x => !x.unique).sort((x, y) => tut(y) - tut(x))[0]) || r;
}
const digitsLikeDoc = (T, i) => {
  const c = T.columns[i]; if (c.type !== 'number' || !c.integer) return false; let n = 0;
  for (const r of T.rows) { const x = parseNumber(r[i], c.style); if (x == null) continue; const k = x < 0 ? 0 : String(x).length; if (k < 4 || (n && k !== n)) return false; n = k; } return n > 0;
};
function guessCalm(A, B, map, cost, moved, seqOk) {
  // Sıra numarası (1, 2, 3 …) satırı tanımaz: araya satır girince hepsi kayar. Önce onsuz denenir; satırların çoğunu
  // eşleyen başka bir anahtar yoksa sıra numarasına dönülür.
  const seq = [...sequencePairs(A, B, map), ...moved];
  // Önce değeri zamanla değişen sütunlar (durum, son hareket, zaman damgası) olmadan aranır; onlar ancak satırlar başka türlü ayrılmıyorsa ve
  // onlarla kurulan anahtar satırları daha iyi eşliyorsa girer
  const vol = map.pairs.map((p, k) => k).filter(k => volatileColumn(A, map.pairs[k].a) || volatileColumn(B, map.pairs[k].b));
  const kapali = l => { const x = new Set(l); x.kesin = !seqOk; return x; };   // kesin: sıra numarası belge satırı (Kalem) yerine de geçemez
  const calm = vol.length ? pickKey(A, B, map, kapali([...seq, ...vol]), vol.filter(k => !seq.includes(k)), cost) : null;
  if (calm && calm.sure && calm.cols.length) return calm;
  let r = pickKey(A, B, map, kapali(seq), [], cost);
  if (calm && calm.cols.length && r.cols.length && keepScore(A, B, calm.cols.map(k => map.pairs[k]), map.pairs).s > keepScore(A, B, r.cols.map(k => map.pairs[k]), map.pairs).s) r = { ...calm, moving: r.moving };
  if (!seq.length || !seqOk || (r.sure && r.cols.length)) return r;
  const n = (T, side) => T.rows.filter(x => !r.cols.every(k => x[map.pairs[k][side]] == null)).length;
  if (r.cols.length && matchedOnce(A, B, r.cols.map(k => map.pairs[k])) >= 0.8 * Math.min(n(A, 'a'), n(B, 'b'))) return r;
  return pickKey(A, B, map, new Set(moved), [], cost);
}
const sequencePairs = (A, B, map) => map.pairs.map((p, k) => k).filter(k => isSequence(A, map.pairs[k].a) && isSequence(B, map.pairs[k].b));
/** Değerleri 1'den başlayıp birer artan sütun mu? (boşlar ve en çok %5 sapma sayılmaz) */
// Aynı tablo için iki kez sorulur (anahtar, fark): sonuç satır dizisiyle saklanır, satırlar çıkarılınca yeniden hesaplanır
const seqMemo = new WeakMap();
function isSequence(T, i) {
  let m = seqMemo.get(T.rows); if (!m) seqMemo.set(T.rows, m = new Map());
  const id = i + '|' + T.columns[i].style; if (!m.has(id)) m.set(id, sequenceColumn(T, i)); return m.get(id);
}
function sequenceColumn(T, i) {
  const c = T.columns[i]; if (isPeriodName(c.name)) return false;   // depo-gün tablosunda "Gün" 1'den 31'e gider ama satırı tanır
  // Sütuna karışan tek tük yazı (dipnot, bölüm adı) sütunu metin yapar; sıra olduğu yine tanınır. İlk tam sayı 1 değilse ya da yazı payı aşılınca durulur
  let filled = 0, n = 0, ok = 0, last = null; const most = 0.1 * T.rows.length;
  for (const r of T.rows) {
    if (r[i] == null) continue; filled++; const x = parseNumber(r[i], c.style);
    if (!Number.isInteger(x)) { if (filled - n > most) return false; continue; }
    if (!n && x !== 1) return false; if (n && x === last + 1) ok++; last = x; n++;
  }
  return n >= 3 && n >= 0.9 * filled && ok >= 0.95 * (n - 1);
}
/** Sütunun kararlılığı: eski dosyadaki farklı değerlerin yenide de bulunan payı. Satır başına değişen sütun (yeniden verilen belge no) düşük çıkar. */
function columnKeep(A, B, p) {
  const ca = A.columns[p.a], cb = B.columns[p.b], a = new Set(), b = new Set();
  // İki dosyada yazım aynıysa kırpılmış ham değer yeter (100.000 satırda sütun başına iki tam çevirme yerine); eski dosyadan en çok 5.000 satır örneklenir
  const raw = ca.type === cb.type && ca.style === cb.style, f = (v, c) => (raw ? (typeof v === 'string' ? v.trim() : v) : normValue(v, c.type, c.style, KEY_OPT)), step = Math.max(1, Math.floor(A.rows.length / 5000));
  for (let i = 0; i < A.rows.length; i += step) { const v = A.rows[i][p.a]; if (v != null) a.add(f(v, ca)); }
  for (const r of B.rows) { const v = r[p.b]; if (v == null) continue; const x = f(v, cb); if (a.has(x)) b.add(x); }
  return a.size ? b.size / a.size : 0;
}
/** Belgenin satırını sayan sütun: adı Kalem, Klm., Item, Pos, Satır, Sıra (No'lu da) ve değerleri küçük tam sayı (10, 20 ya da 00010). */
const lineColumn = (T, i) => LINE_NAME.test(T.columns[i].name) && T.rows.every(r => r[i] == null || /^\s*0*\d{1,5}(\.0+)?\s*$/.test(String(r[i])));
/**
 * Satırları ayıran bütün makul anahtarlar yarışır; ilk bulunan değil, satırları iki sürümde en iyi eşleyen seçilir (keepScore). Kural:
 * 1) Adsız sütun ya da birleşim, puanı daha yüksek adaya yerini bırakır. Adı kod/no olan tek sütun ancak adayla eşsiz kalan satırlarının en az
 *    yarısı (ve en az ikisi) karşılığını buluyorsa bırakır: gerçekten eklenen ve kalkan satırlar anahtarı değiştirmez.
 *    Belge + kalem birleşimi de aynı ölçüyle korunur.
 * 2) Belge sütunu (Sipariş No, Teslimat) ile kalem sütunu birlikte varsa ikisi birden anahtardır, belge o ay tek başına benzersiz olsa bile;
 *    yalnız "kalemi" değişen satırların geri kalanı hep aynıysa o sütun kalem değil bilgidir.
 * Dönen rivals: farklı sonuç verebilecek öteki adaylar, iyiden kötüye. Hangisinin doğru olduğu kesin bilinemez; sonuç farkı söylenir (keyRival).
 */
function contest(A, B, pairs, found, { cands, lines, docs, skip, isNamed, isId, single, vol }) {
  const big = A.rows.length + B.rows.length > 60000, name = k => A.columns[pairs[k].a].name, eq = (x, y) => x.length === y.length && x.every(k => y.includes(k));
  const memo = new Map(), score = ks => { const id = ks.slice().sort((x, y) => x - y).join(); if (!memo.has(id)) memo.set(id, keepScore(A, B, ks.map(k => pairs[k]), pairs)); return memo.get(id); };
  const base = score(found.ks), share = base.n ? base.m / base.n : 1;
  const keep = new Map([...new Set([...cands, ...lines])].slice(0, big ? 8 : 14).map(k => [k, columnKeep(A, B, pairs[k])]));
  // Eşlediği satır payından düşük kararlılıkta sütun taşıyan aday daha iyi olamaz; rakip olarak gösterilecekler için pay bırakılır
  const P = [...keep.keys()].filter(k => keep.get(k) >= Math.min(share, 0.9) * 0.6).sort((x, y) => (isId([y]) - isId([x])) || keep.get(y) - keep.get(x)).slice(0, big ? 6 : 9);
  const sets = []; const walk = (from, ks) => { if (ks.length && !ks.every(k => lines.includes(k))) sets.push(ks); if (ks.length < 4) for (let i = from; i < P.length; i++) walk(i + 1, [...ks, P[i]]); }; walk(0, []);
  const loss = ks => ks.reduce((t, k) => t + 1 - keep.get(k), 0); sets.sort((x, y) => x.length - y.length || loss(x) - loss(y));
  const list = [found.ks], cap = big ? 5 : 14;
  // Belge + kalem önce denenir; benzersiz bir adayın üst kümesi yeni bilgi vermez
  const line = pairs.map((p, k) => k).filter(k => !skip.has(k) && lineColumn(A, pairs[k].a) && lineColumn(B, pairs[k].b));
  const stock = k => stockName(name(k));
  const heads = pairs.map((p, k) => k).filter(k => !line.includes(k) && cands.includes(k) && (isWord(DOC_WORD, lastWord(name(k))) || /(^|[^\p{L}])(no|nr|nosu|numarası|number)$/u.test(norm(name(k)).replace(/[^\p{L}\p{N}]+$/u, ''))) && isNamed(k)), head = heads.some(k => !stock(k)) ? heads.filter(k => !stock(k)) : heads;
  const withLine = head.flatMap(d => line.map(l => [d, l])).filter(ks => single(ks)); withLine.forEach(ks => { if (!list.some(x => eq(x, ks))) list.push(ks); });
  // Neredeyse benzersiz birleşimler sona kadar gezilir; büyük dosyada en kararlı adaylardan sonra durulur (100.000 satırda 4 saniye sürüyordu)
  const budget = big ? visited + 2 * (A.rows.length + B.rows.length) : Infinity;
  for (const ks of sets) { if (list.length >= cap + withLine.length || visited > budget) break; if (list.some(x => !withLine.includes(x) && x.every(k => ks.includes(k)))) continue; if (!list.some(x => eq(x, ks)) && single(ks)) list.push(ks); }
  const rank = list.map((ks, i) => ({ ks, i, ...score(ks) })).sort((x, y) => (Math.abs(y.s - x.s) > 1e-6 ? y.s - x.s : isId(y.ks) - isId(x.ks) || x.ks.length - y.ks.length || x.i - y.i));
  // Dayanak: belge + kalem varsa onların en iyisi, yoksa adı kod/no olan tek sütun
  const lined = rank.find(x => withLine.some(ks => eq(ks, x.ks))), held = lined || (found.ks.length === 1 && isNamed(found.ks[0]) ? rank.find(x => x.ks === found.ks) : null);
  let win = rank[0]; // Adında no/kod olmayan belge sütunu ("Teslimat", "Fatura") tek başınaysa daha kolay yerini bırakır: çoğu tabloda satır bilgisidir
  const need = held && (held === lined || keyName(name(held.ks[0]))) ? 0.5 : 0.2;
  if (held && win !== held && !(win.s >= held.s + 1.5 && win.m - held.m >= need * (held.n - held.m))) win = held;
  // Belge + kalem: kazanan belgeyi içeriyor ama kalemi içermiyorsa
  const doc = withLine.filter(ks => win.ks.includes(ks[0]) && !win.ks.includes(ks[1])).map(ks => rank.find(x => eq(x.ks, ks))).sort((x, y) => y.s - x.s)[0];
  if (doc && !sameApartFrom(A, B, pairs, win.ks, doc.ks)) win = doc;
  const extra = cands.filter(k => isNamed(k) && !skip.has(k)), told = byContent(A, B, pairs, win, rank, { cands, big, vol, stock, single, score, named: isNamed, line: k => line.includes(k), fixed: k => line.includes(k) || head.includes(k), extra, lot: k => lotName(name(k)), spot: k => isWord(SPOT_WORD, lastWord(name(k))) || siteName(name(k)) }); win = told.win;
  // Aynı ürün ve lot başka rafa geçince aynı maldır, "yeri değişti" denir (kullanıcı kararı, 28 Aralık 2026): ürün + lot satırları rafsız ayırıyorsa raf anahtara girmez.
  // Aynı lot bir raporda birden çok rafta duruyorsa ayırmaz, raf kalır.
  if (!told.dup && win.ks.some(k => shelfName(name(k)))) {
    const id = extra.filter(k => stock(k) || lotName(name(k))), yok = [...new Set([...win.ks.filter(k => !shelfName(name(k))), ...id])], ev = cands.filter(k => !yok.includes(k) && !shelfName(name(k)) && (isWord(HOUSE_WORD, lastWord(name(k))) || siteName(name(k))));
    const ks = id.some(stock) && id.some(k => lotName(name(k))) && [yok, ...ev.map(k => [...yok, k])].find(l => l.length < 5 && single(l));   // aynı lot iki depoda duruyorsa depo ayırır
    if (ks) { const dar = ks.filter(k => !stock(k) || keyName(name(k))), son = dar.some(stock) && single(dar) ? dar : ks; win = { ks: son, ...score(son) }; }
  }
  // Aynı lot numarası başka üründe de olabilir: lotla eşlenen satırda ürün kodu farklıysa başka maldır, ürün kodu anahtara girer (yoksa "yeri değişti" yanlış mala denir)
  if (!told.dup && win.ks.length < 4 && win.ks.some(k => lotName(name(k))) && !win.ks.some(k => stock(k) || shelfName(name(k)) || line.includes(k))) {
    const kod = extra.find(k => stock(k) && keyName(name(k))) ?? extra.find(stock), { mate, step } = score(win.ks);
    if (kod != null && mate.some((j, q) => j >= 0 && !sameCell(A, B, pairs[kod], A.rows[q * step], B.rows[j])) && told.torn(win.ks, [kod]).g < 0.5 && single([...win.ks, kod])) win = { ks: [...win.ks, kod], ...score([...win.ks, kod]) };
  }
  // Stok yerinde anahtar daha geniş olabilir (Lokasyon + SKU + Lot mu, Depo ile birlikte mi): öteki yer sütunu eklenmiş hâli de rakiptir
  const spot = k => (isWord(SPOT_WORD, lastWord(name(k))) || siteName(name(k))) && !skip.has(k) && cands.includes(k), place = win.ks.some(spot) && win.ks.length < 4 ? cands.filter(k => spot(k) && !win.ks.includes(k)).slice(0, 2).map(k => [...win.ks, k]) : [];
  const rivals = [...rank.filter(x => x !== win), ...place.map(ks => ({ ks, ...score(ks) }))].filter(x => x.s >= 0.5 * win.s).sort((x, y) => y.s - x.s).slice(0, big ? 2 : 12).map(x => x.ks);
  // Kod/no ya da belge + kalem anahtarının karşısında, kimlik sütunu olmayan birleşim ancak yeni eşleşme buluyorsa söylenir (ad ile fiyat grubu
  // rastlantıyla satırları ayırabilir; hiçbir satır kazandırmayan aday kanıt değildir)
  const firm = win === lined || (win.ks.length === 1 && keyName(name(win.ks[0]))), near = ks => isId(ks) || ks.every(k => win.ks.includes(k)) || win.ks.every(k => ks.includes(k));
  // Söylenen fark yalnız kimlik üzerine olur: rakibin eklediği her sütun belge/kod no, kalem ya da depo, lokasyon, lot olmalıdır. Tarih, açıklama ve
  // raf ekleyen aday hiç, malzeme ekleyen aday yeni eşleşme bulmuyorsa ve seçilen anahtar zaten kimlik sütunlarındansa söylenmez: böyle aday doğru anahtarı yalnız gereksiz yere böler
  const code = k => !shelfName(name(k)) && A.columns[pairs[k].a].type !== 'date' && (line.includes(k) || isNamed(k) || spot(k));
  rivals.forEach(ks => { const more = ks.filter(k => !win.ks.includes(k)); ks.mute = ks === told.beaten || (told.dup && told.beaten.every(k => ks.includes(k))) || !more.every(code); ks.weak = (firm && !near(ks)) || (more.some(stock) && win.ks.every(k => ks.includes(k) || code(k))); });
  if (told.doubt) { const q = [...told.doubt.ks]; if (!big) q.mate = told.doubt.mate; rivals.unshift(q); }
  // Anahtardaki adı kimlik olmayan sütun değişen bilgi mi taşıyor? Onsuz birebir eşlenen satırlarda o sütun farklı, geri kalanı aynıysa öyledir (guessWith onsuz yeniden arar)
  const moving = told.dup || win.ks.length < 2 ? [] : win.ks.filter(k => !line.includes(k) && (!isNamed(k) || (stock(k) && win.ks.some(z => z !== k && isNamed(z))))).filter(k => told.shifts(win.ks.filter(z => z !== k), k));
  return { moving, found: { ks: win.ks.slice().sort((x, y) => x - y), r: told.dup ? { a: told.dup.a, b: told.dup.b, unique: false } : { a: 0, b: 0, unique: true } }, rivals };
}
/**
 * Kazanan anahtar ile bir aday aynı satırı başka satırlarla eşliyorsa hangisi doğru? İçerik söyler: aynı satırın geri kalan hücreleri çoğunlukla aynı kalır, ilgisiz
 * iki satırınki rastgeledir. Satır numarası her ay yeniden verilen listede ("Sipariş × durum" özeti, kalemi silinip yeniden sayılan sipariş) numara başka satırı
 * gösterir. Ölçü: çatışan eşlemelerde değişmeyen hücre payı; iki anahtarın birlikte eşlediği satırlardakinin yarısı eşik olur. Anahtar sütunları, onların belirlediği
 * sütunlar (kodun adı, belgenin müşterisi) kanıt sayılmaz. Durum gibi değişen sütunla kurulan anahtar da yalnız bu kanıtla seçilir.
 */
function byContent(A, B, pairs, win, rank, { cands, big, vol, stock, single, score, named, line, fixed, extra, lot, spot }) {
  const name = k => A.columns[pairs[k].a].name, dep = new Map(), { step } = score(win.ks);
  const eq = (i, j, k) => sameCell(A, B, pairs[k], A.rows[i], B.rows[j]);
  // p sütununu g belirliyor mu? Yinelenen değer azsa ada bakılır ("Ürün Adı")
  const fixedBy = (g, p) => { const id = g.join() + '>' + p; if (!dep.has(id)) { const m = new Map(), idx = g.map(k => pairs[k].a), ip = [pairs[p].a]; let n = 0, same = 0; for (const r of A.rows.slice(0, 5000)) { const k = keyOf(A, r, idx), v = keyOf(A, r, ip); if (m.has(k)) { n++; if (m.get(k) === v) same++; } else m.set(k, v); } dep.set(id, n >= 3 ? same >= 0.95 * n : isWord(TEXT_OF, lastWord(name(p)))); } return dep.get(id); };
  const rest = (x, y) => { const g = [x.filter(k => y.includes(k)), ...[...x, ...y].filter(k => !(x.includes(k) && y.includes(k))).map(k => [k])].filter(l => l.length); return pairs.map((p, k) => k).filter(k => !x.includes(k) && !y.includes(k) && !g.some(l => fixedBy(l, k))); };
  const share = (L, R) => (L.length ? L.reduce((t, [i, j]) => t + R.filter(k => eq(i, j, k)).length, 0) / L.length / R.length : 0);
  // Kalem numarası (10, 20 …) her belgede geçer, aynı numara aynı satır olduğunu göstermez; malzeme kodu az belgede geçer, tutması kanıttır. 1: başka belgede yok
  const rare = ks => { const say = l => { const m = new Map(); l.forEach(k => m.set(k, (m.get(k) || 0) + 1)); return m; }, T = A.rows.slice(0, 5000), id = g => T.map(r => keyOf(A, r, g.map(k => pairs[k].a))); let t = 0; say(id(ks)).forEach(n => { t += n * (n - 1); }); return 1 - Math.min(1, t / T.length / say(id(belge)).size); };
  const kalem = win.ks.filter(line), belge = win.ks.filter(k => !line(k)), numara = kalem.length === 1 && belge.length ? reissued(A, B, belge.map(k => pairs[k]), pairs[kalem[0]]) : '';
  const near = new Map(), against = x => {
    const R = rest(win.ks, x); if (!R.length) return 0;
    const mh = score(win.ks).mate, mx = (near.get(x) || score(x)).mate, both = [], H = [], X = [], taken = new Set(); let clash = 0;
    mh.forEach((h, q) => { const c = mx[q]; if (c === -2) return; if (h === c) { if (h >= 0) both.push([q * step, h]); return; } if (h >= 0) { H.push([q * step, h]); taken.add(h); } if (c >= 0) X.push([q * step, c]); if (h >= 0 && c >= 0) clash++; });
    for (const [, j] of X) if (taken.has(j)) clash++;
    if (!clash || !X.length || !H.length) return 0;
    const sx = share(X, R), sh = share(H, R), base = both.length ? share(both, R) : Math.max(sx, sh), c = base / 2, n = Math.min(X.length, H.length) * R.length, g = (sx - sh) * n;
    // Numaranın yeniden verildiği belliyse (reissued) küçük kanıt yeter; aynı numaralı satırda malzeme başka, başka numaralıda aynıysa o da kanıttır
    const own = x.filter(k => !win.ks.includes(k));
    if (numara === 'yeni' && win.ks.every(k => x.includes(k) || line(k)) && belge.every(k => x.includes(k))) { const t = g + Math.max(0, rare(own) - rare(kalem)) * H.filter(([i, j]) => !own.every(k => eq(i, j, k))).length; return t > 0.3 ? t : 0; }
    // Değerleri çok değişen tabloda birkaç satır eşiğe varmayabilir: kazananın eşlemelerinde hiçbir hücre tutmuyorsa eşiğin yarısı yeter
    return (sx >= c || (sh === 0 && sx >= c / 2)) && sh < c && g >= 2 ? g : 0;
  };
  const varying = []; for (const k of vol) if (A.columns[pairs[k].a].type === 'text') for (const ks of [...win.ks.map(q => win.ks.filter(z => z !== q)), win.ks]) if (ks.length && ks.length < 4 && ks.some(q => fixed(q) || stock(q) || spot(q))) varying.push([...ks, k]);
  const other = [...rank.filter(x => x !== win).slice(0, big ? 3 : 14).map(x => x.ks), ...varying.filter(ks => single(ks))].filter(ks => !win.ks.every(k => ks.includes(k)) && !ks.every(k => win.ks.includes(k)));
  // Satırların hemen hepsini ayıran birleşim de yarışır: aynı ürünü iki kez taşıyan tek sipariş "Sipariş No + Malzeme"yi eler, geriye yalnız yeniden numaralanan kalem
  // kalırdı. Kazananın eşlediği satırlarda hiç değişmeyen sütun kazananla çatışamaz, büyük dosyada denenmez (doğru anahtarda ek iş çıkmaz); küçük kalemli tabloda
  // denenir, çünkü silinen kalemin yerine aynı ürünün öteki satırı kaymış olabilir. Belge + kalemde yalnız kalem yerini bırakır; numarası sabit listede hiç denenmez.
  if (numara !== 'sabit') {
    const moves = cands.filter(k => !win.ks.includes(k) && !vol.includes(k) && !(kalem.length && fixedBy(belge, k)) && ((!big && kalem.length) || score(win.ks).mate.some((j, q) => j >= 0 && !eq(q * step, j, k)))), swap = [];
    const bases = win.ks.length > 1 ? (kalem.length ? kalem : win.ks).map(q => win.ks.filter(z => z !== q)) : [[]];
    for (const b of bases) moves.forEach((k, i) => { swap.push([...b, k]); if (b.length < 3) for (const l of moves.slice(i + 1)) swap.push([...b, k, l]); });
    for (const ks of swap.sort((x, y) => x.length - y.length || y.filter(named).length - x.filter(named).length).slice(0, big ? 3 : 16)) {
      if (other.some(x => x.length === ks.length && x.every(k => ks.includes(k))) || [...near.keys()].some(x => x.every(k => ks.includes(k)))) continue;
      const R = rest(win.ks, ks), r = nearScore(A, B, ks.map(k => pairs[k]), step, numara === 'yeni' ? (i, j) => R.filter(k => eq(i, j, k)).length : null, score(win.ks).mate); if (r) near.set(ks, r);
    }
  }
  let best = null; for (const ks of [...other, ...near.keys()]) { const t = against(ks) * (near.has(ks) ? 0.8 : 1); if (t > 0 && (!best || t > best.t)) best = { t, ks }; }
  // Kazananı geçen birden çok aday varsa (Sipariş + Kod, Sipariş + Ad, Sipariş + Beden) son sözü yine satırların içeriği söyler. Yalnız birinin eşlediği satır çifti
  // hücre hücre tartılır (kayıt eşleme ağırlığı): tutan hücre, o sütunda rastgele tutma payı ne kadar küçükse o kadar kanıttır; tutmayan, sütun ne kadar az değişiyorsa
  // o kadar karşı kanıttır. Kodu düzeltilen ürün adla, adı değişen kodla bulunur; ilerleyen durumu taşıyan aday aynı kalan satırları yitirir. Yeniden verilen kalem
  // numarası ne kanıt ne karşı kanıttır; yinelenen anahtarda içerikle seçilmiş eş de kendi lehine kanıt sayılmaz. Eşitlikte satırları ayıran, sonra kod/no olan,
  // sonra kısa olan seçilir (iki ürün aynı adı taşıyabilir).
  const of = ks => near.get(ks) || score(ks), dups = ks => (near.has(ks) ? near.get(ks).a + near.get(ks).b : 0);
  // g sütunları tutan rastgele kaç satır çifti olur (kendisi dışında, satır başına)? Tek sütunda rastlantı payı
  const twins = g => { const m = new Map(), T = A.rows.slice(0, 5000), idx = g.map(k => pairs[k].a); T.forEach(r => { const k = keyOf(A, r, idx); m.set(k, (m.get(k) || 0) + 1); }); let t = 0; m.forEach(n => { t += n * (n - 1); }); return t / T.length; };
  const N = Math.min(5000, A.rows.length), luck = new Map(), chance = k => { if (!luck.has(k)) luck.set(k, Math.min(0.9, (twins([k]) + 1) / N)); return luck.get(k); };
  const agree = (o, k) => { let n = 0, t = 0; o.mate.forEach((j, q) => { if (j >= 0) { n++; if (eq(q * step, j, k)) t++; } }); return n ? t / n : 0; };
  const scale = (x, y) => {   // iki adayın çiftlerini tartan ağırlık; ortak sütunlar hep tutar, tabandadır
    const free = k => !(numara === 'yeni' && kalem.includes(k)), com = x.filter(k => y.includes(k)), ox = of(x), oy = of(y), own = [...x, ...y].filter(k => !com.includes(k) && free(k));
    const W = [...own, ...pairs.map((p, k) => k).filter(k => !x.includes(k) && !y.includes(k) && free(k) && !(com.length && fixedBy(com, k)))].map((k, n) => {
      const q = chance(k), p = Math.max(q, Math.min(0.95, n >= own.length ? Math.max(agree(ox, k), agree(oy, k)) : agree(x.includes(k) ? oy : ox, k)));
      return { k, own: n < own.length, tut: Math.log(p / q), yok: Math.log((1 - p) / (1 - q)), by: own.slice(0, n).filter(g => fixedBy([g], k)) };
    });
    const base = -Math.log(Math.max(1 / N, com.length ? twins(com) : 0, com.filter(free).reduce((t, k) => t * chance(k), N)));
    // Tutan sütunun belirlediği sütun (kodun adı) yeni bilgi vermez. Değişen satırda birkaç hücre birlikte değişir (miktar, tutar): karşı kanıt bir kez sayılır
    return (i, j) => { const ok = new Set(); let g = base, no = 0; for (const w of W) { if (eq(i, j, w.k)) { if (!w.by.some(z => ok.has(z))) g += w.tut; ok.add(w.k); } else if (w.own) g += w.yok; else if (!w.by.some(z => ok.has(z))) no = Math.min(no, w.yok); } return [g + no, g]; };
  };
  const duel = (x, y) => {
    const ox = of(x), oy = of(y), w = scale(x, y), X = [], Y = []; let g = 0;
    ox.mate.forEach((h, q) => { const j = oy.mate[q]; if (h === j || h === -2 || j === -2) return; if (h >= 0 && !ox.pick?.[q]) X.push([q, h]); if (j >= 0 && !oy.pick?.[q]) Y.push([q, j]); });
    const ax = new Set(ox.mate), ay = new Set(oy.mate);
    // Öteki adayın iki satırını da boşta bıraktığı, aynı belgedeki çiftte miktarın, tutarın değişmiş olması çifti ayırmaya yetmez; anahtar hücreleri karar verir
    const net = (L, m, all) => L.reduce((t, [q, j]) => { const [v, u] = w(q * step, j); return t + (u > -2 && m[q] < 0 && !all.has(j) && belge.every(k => eq(q * step, j, k)) ? Math.max(v, 0.5) : v); }, 0);
    g = net(X, oy.mate, ay) - net(Y, ox.mate, ax); return Math.abs(g) < 0.4 ? 0 : g;
  };
  // Aday bazı satırları ayıramıyorsa (aynı ürünün iki bedeni) onları ayıran metin sütunlarıyla yarışır: renk ile beden gibi en çok iki sütun birlikte.
  // Eklenince eşi kopan satırların geri kalanı aynıysa o sütun satırın kimliği değil değişen bilgisidir, eklenmez.
  const torn = (b, l) => { const o = of(b), w = scale(b, [...b, ...l]); let n = 0, g = 0; o.mate.forEach((j, q) => { if (j >= 0 && !o.pick?.[q] && !l.every(k => eq(q * step, j, k))) { n++; g += w(q * step, j)[0]; } }); return { n, g }; };
  const shifts = (b, k) => { const known = [...near.keys()].find(x => x.length === b.length && x.every(z => b.includes(z))), r = known ? null : nearScore(A, B, b.map(z => pairs[z]), step, null, null); if (!known && !r) return false; if (r) near.set(b, r); return torn(known || b, [k]).g >= 6; };
  const widen = b => {
    if (!dups(b)) return b; let top = null;
    // Yalnız yinelenen satırlara bakılır: sütunlar onları ayırıyorsa birleşim bütün satırları ayırır
    const twin = near.get(b).twin.map((g, n) => ({ T: n ? B : A, side: n ? 'b' : 'a', g }));
    const apart = (l, all) => { const t = twin.map(({ T, side, g }) => [g, r => keyOf(T, r, l.map(k => pairs[k][side]))]), tek = ([g, f]) => x => new Set(x.map(f)).size === (all ? x.length : 1); return all ? t.every(q => q[0].every(tek(q))) : t.some(q => !q[0].every(tek(q))); };
    const C = [...new Set([...cands, ...vol])].filter(k => !b.includes(k) && !kalem.includes(k) && A.columns[pairs[k].a].type !== 'number' && !fixedBy(b, k) && apart([k], false)).sort((x, y) => vol.includes(x) - vol.includes(y));
    for (const l of [...C.map(k => [k]), ...C.flatMap((k, i) => C.slice(i + 1).map(q => [k, q]))]) {
      if (b.length + l.length > 4 || (top && l.length > top.l.length)) break; if (!apart(l, true)) continue;
      const { n, g } = torn(b, l), ks = [...b, ...l];
      if (g < 0.5 && (!top || n < top.n)) top = { l, ks, n };
    }
    return top ? top.ks : b;
  };
  const tie = (x, y) => (dups(y) > 0) - (dups(x) > 0) || y.filter(k => !named(k)).length - x.filter(k => !named(k)).length || y.length - x.length || dups(y) - dups(x);
  // Belge numarasını bırakan ya da satırları ayıramayan aday tek satırlık rastlantıyla öne geçmesin: iki sütunun karşı kanıtı (2 x ln 20) kadar üstünlük aranır
  const load = ks => (dups(ks) ? 6 : 0) + (numara === 'yeni' && !belge.every(k => ks.includes(k)) ? 6 : 0);
  // Kazananın eşleyemediği hiçbir satırı bulmayan aday öne geçemez: numara gerçekten kaydıysa kod kaymış satırı bulur; bulmuyorsa numara yerindedir, kodu değişen satır aynı satırdır
  const finds = ks => { const o = of(ks), m = score(win.ks).mate, w = scale(ks, win.ks); return o.mate.some((j, q) => { if (j < 0 || j === m[q]) return false; const [v, u] = w(q * step, j); return o.pick?.[q] ? v > 0 : u > -2; }); };
  // Yeniden numaralanan siparişte adaylar kazananla da böyle karşılaştırılır; kalem taşıyan aday yarışmaz. Kazananla aynı eşi bulan aday yalnız ötekileri sınar
  const g0 = new Map(), pool = [...near.keys(), ...other].filter(ks => {
    const kanit = against(ks) > 0; if (numara !== 'yeni') return kanit; if (ks.some(k => kalem.includes(k))) return false;
    const g = duel(ks, win.ks); g0.set(ks, (kanit || g > 0) && finds(ks)); return (kanit && g > -3) || (g >= 0 && belge.every(k => ks.includes(k)));
  });
  if (numara === 'yeni' && !(pool.includes(best?.ks) && g0.get(best.ks))) { const ks = pool.find(x => g0.get(x)); best = ks ? { t: 1, ks } : null; }
  if (best) {
    const first = best.ks; let from = first; best = { t: best.t, ks: widen(first) };
    for (const x of pool) if (x !== first) { const ks = widen(x); if ((duel(ks, best.ks) + load(best.ks) - load(ks) || tie(ks, best.ks)) > 0) { best = { t: against(x), ks }; from = x; } }
    if (numara === 'yeni' && !g0.get(from) && best.ks === from) best = null;
  }
  if (best && near.has(best.ks) && near.get(best.ks).a + near.get(best.ks).b) return { win: { ks: best.ks, ...score(best.ks) }, beaten: win.ks, dup: near.get(best.ks), torn, shifts };
  // Numara yeniden veriliyor, kalem anahtarda kaldı ama aynı numaralı bazı satırlarda malzeme başka: kanıt yetmedi, sonuç yine de kuşkuludur; sessiz kalınmaz (keyRival)
  let doubt = null; if (!best && numara === 'yeni') for (const [ks, r] of near) { const own = ks.filter(k => !win.ks.includes(k)); if (score(win.ks).mate.some((j, q) => j >= 0 && r.mate[q] !== j && r.mate[q] !== -2 && !own.every(k => eq(q * step, j, k)))) { doubt = { ks, mate: r.mate }; break; } }
  const lotsIn = (g, k) => { const m = new Map(), idx = g.map(q => pairs[q].a); return A.rows.some(r => { const id = keyOf(A, r, idx), v = keyOf(A, r, [pairs[k].a]); if (m.has(id) && m.get(id) !== v) return true; m.set(id, v); return false; }); };
  const beaten = best && win.ks; if (best) win = rank.find(x => x.ks === best.ks) || { ks: best.ks, ...score(best.ks) };
  // Aynı adı birkaç stok kodu taşıyorsa anahtara ad değil kod girer: "Ürün + Parti" iki ayrı kodu tek satır sayar
  for (const w of win.ks) if (win.ks.length > 1 && stock(w) && !keyName(name(w))) { const k = pairs.findIndex((p, q) => !win.ks.includes(q) && cands.includes(q) && stock(q) && keyName(name(q)) && fixedBy([q], w) && !fixedBy([w], q)), ks = win.ks.map(q => (q === w ? k : q)); if (k >= 0 && single(ks) && score(ks).m >= 0.9 * score(win.ks).m && (numara !== 'yeni' || !beaten || duel(ks, win.ks) >= 0)) { win = { ks, ...score(ks) }; break; } }
  // Kısa anahtar rastlantıyla benzersiz olabilir (Depo + SKU + Göz; aynı gözde başka parti var). Eşlenen satırda parti ya da başka bir kod farklıysa ve satırın geri
  // kalanı da tutmuyorsa o iki satır ayrı kayıttır: kod sütunu anahtara eklenir. Geri kalanı aynıysa değişen yalnız bilgidir. Belge ve tek sütunlu anahtara, bir de
  // yer sütunlarına (rafı değişen parti aynı partidir) uygulanmaz; malzeme kodu yalnız anahtarda parti varsa eklenir (gözdeki ürün değişebilir).
  if (win.ks.length > 1 && !win.ks.some(k => fixed(k) && !lot(k) && !spot(k))) for (const k of extra) {
    if (win.ks.length > 3 || win.ks.includes(k) || (lot(k) ? !win.ks.some(stock) : stock(k) ? !keyName(name(k)) || !win.ks.some(lot) : spot(k))) continue;
    const R = pairs.map((p, q) => q).filter(q => q !== k && !win.ks.includes(q) && !fixedBy([k], q) && !win.ks.some(w => fixedBy([w], q))), same = [], apart = []; if (!R.length) continue;
    score(win.ks).mate.forEach((j, q) => { if (j >= 0) (eq(q * step, j, k) ? same : apart).push([q * step, j]); });
    if (!apart.length || !same.length) continue; const c = share(same, R) / 2, sa = share(apart, R);
    // Göz + SKU tablosunda aynı ürünün başka gözde başka partisi varsa parti kaydı ayırıyordur: geri kalanın bütünüyle aynı olması aranır, yoksa ayrı kayıttır
    // (parti + göz anahtarında stok kodu da öyle: aynı partinin başka ürünü başka kayıttır)
    const ayri = (stock(k) || (lot(k) && win.ks.some(w => !stock(w) && !isWord(HOUSE_WORD, lastWord(name(w))) && !siteName(name(w)) && lotsIn(win.ks.filter(z => z !== w), k)))) && apart.filter(([i, j]) => R.every(q => eq(i, j, q))).length <= apart.length / 2;
    if ((ayri || (sa < c && (2 * c - sa) * apart.length * R.length >= 1.5)) && single([...win.ks, k])) win = { ks: [...win.ks, k], ...score([...win.ks, k]) };
  }
  return { win, beaten, doubt, torn, shifts };
}
/** wide ile eşlenip narrow'da ayrı düşen satırların geri kalanı (narrow sütunları dışında) çoğunlukla aynı mı? Öyleyse fark, o sütundaki bilgi değişikliğidir. */
function sameApartFrom(A, B, pairs, wide, narrow) {
  const w = wide.map(k => pairs[k]), extra = narrow.filter(k => !wide.includes(k)).map(k => pairs[k]), rest = pairs.filter((p, k) => !wide.includes(k) && !narrow.includes(k)); if (!rest.length) return false;
  const at = new Map(); B.rows.forEach(r => at.set(keyOf(B, r, w.map(p => p.b)), r)); let n = 0, same = 0;
  const eq = (x, y, p) => sameCell(A, B, p, x, y);
  for (const x of A.rows) { const y = at.get(keyOf(A, x, w.map(p => p.a))); if (!y || extra.every(p => eq(x, y, p))) continue; n++; if (rest.filter(p => eq(x, y, p)).length >= 0.75 * rest.length) same++; }
  return n > 0 && same > 0.5 * n;
}
/**
 * Seçilen anahtar yerine ikinci en iyi aday kullanılsa kaç satırın sonucu değişirdi? Farklı sonuç veren ilk rakip döner: { cols, n } ya da null.
 * Bir satırın sonucu: öbür dosyada eşlendiği satır (ya da eşsiz kalması).
 */
function keyRival(A, B, map, d, rivals) {
  if (!rivals || !rivals.length) return null;
  const mate = matesOf(A, d);
  for (const cols of rivals) {
    if (cols.mute) continue;
    const { n, won } = moved(mate, cols.mate ? cols.mate.map((j, i) => (j === -2 ? mate[i] : j)) : matesBy(A, B, map, cols)); if (n && !cols.mute && (!cols.weak || won)) return { cols: [...cols], n };
  }
  return null;
}
/** Eski dosyanın her satırının yenide eşlendiği satır (-1: eşsiz): sonuçtan (matesOf) ya da bir anahtardan (matesBy). */
function matesOf(A, d) { const m = new Int32Array(A.rows.length).fill(-1); d.changed.forEach(x => { m[x.a] = x.b; }); d.unchanged.forEach(x => { m[x.a] = x.b; }); return m; }
function matesBy(A, B, map, cols, o = {}) {
  const ia = cols.map(k => map.pairs[k].a), ib = cols.map(k => map.pairs[k].b), at = new Map(); B.rows.forEach((r, i) => at.set(keyOf(B, r, ib, o), i));
  return Int32Array.from(A.rows, r => at.get(keyOf(A, r, ia, o)) ?? -1);
}
/** İki eşleştirme arasında sonucu değişen satır sayısı (n) ve ikincide karşılık bulan eşsiz satırlar (won) */
function moved(m1, m2) {
  let na = 0, won = 0, nb = 0; const s1 = new Set(), s2 = new Set();
  m1.forEach((j, i) => { if (j >= 0) s1.add(j); if (m2[i] >= 0) { s2.add(m2[i]); if (j < 0) won++; } if (m2[i] !== j) na++; });
  s2.forEach(j => { if (!s1.has(j)) nb++; }); s1.forEach(j => { if (!s2.has(j)) nb++; });
  return { n: Math.max(na, nb), won };
}
/**
 * Ayar dosyasından gelen anahtar bugünkü öneriden farklı ve öneri gerçekten daha iyi mi? null ya da { cols, n, bozan, eski, yeni }. Anahtar kendiliğinden
 * değişmez, yalnız söylenir: eski sürüm "Sipariş No + Durum" yazmış olabilir, durumu değişen satır "kalktı + eklendi" görünür (28 Aralık 2026).
 * n: sonucu değişen satır · bozan: değeri değiştiği için satırı ayıran anahtar sütunları · eski, yeni: [kalkan, eklenen] şimdi ve öneriyle.
 * Kullanıcı anahtarı bilerek seçmiş olabilir; söylenmesi için hepsi gerekir: öneri satırları ayırır, en az eskisi kadar satır eşler, eşlediği satırlarda daha
 * çok hücre aynı kalır, önerinin yeniden eşlediği satırlar gerçekten aynı satıra benzer (benzer) ve kayıtlı anahtarı bozan sütun kod/no, kalem ya da depo,
 * raf değildir. Sipariş no'su değişen satır yeni sipariş, rafı değişen lot ayrı kayıt sayılıyor olabilir; bilinemez, söylenmez.
 */
function keyBetter(A, B, map, d, key, o) {
  if (key.reason !== 'saved' || !key.cols.length) return null;
  const g = guessKey(A, B, map); return betterKey(A, B, map, d, key, o, g) || withoutShelf(A, B, map, d, key, o, g);
}
/** Kayıtlı anahtarda raf var ve raf olmadan da satırlar ayrılıyor: taşınan mal "kalktı + eklendi" görünür. raf: true ile döner, n: yeri değişen satır. */
function withoutShelf(A, B, map, d, key, o, g) {
  const name = k => A.columns[map.pairs[k].a].name, shelf = key.cols.filter(k => shelfName(name(k))); if (!shelf.length) return null;
  const goods = ks => ks.some(k => stockName(name(k)) || lotName(name(k))) && !ks.some(k => shelfName(name(k))), tek = ks => !dupCount(A, ks.map(k => map.pairs[k].a)) && !dupCount(B, ks.map(k => map.pairs[k].b));
  const cols = [g.unique ? g.cols : [], key.cols.filter(k => !shelf.includes(k))].find(ks => ks.length && goods(ks) && tek(ks)); if (!cols) return null;
  const m1 = matesOf(A, d), m2 = matesBy(A, B, map, cols, o), { won } = moved(m1, m2), n = m2.reduce((t, j, i) => t + (j >= 0 && m1[i] < 0 && shelf.some(k => !sameCell(A, B, map.pairs[k], A.rows[i], B.rows[j])) ? 1 : 0), 0);
  let lost = 0; m1.forEach((j, i) => { if (j >= 0 && m2[i] < 0) lost++; }); if (!n || won < lost) return null;
  const kalkan = m2.filter(j => j < 0).length; return { cols, n, raf: true, bozan: shelf, eski: [d.removed.length, d.added.length], yeni: [kalkan, B.rows.length - (A.rows.length - kalkan)] };
}
function betterKey(A, B, map, d, key, o, g) {
  if (!(g.unique || g.reason === 'near') || !g.cols.length || (g.cols.length === key.cols.length && g.cols.every(k => key.cols.includes(k)))) return null;
  const m1 = matesOf(A, d), m2 = g.unique ? matesBy(A, B, map, g.cols, o) : matesOf(A, diffTables(A, B, map, { key: g.cols, ...o })), { n, won } = moved(m1, m2); if (!n) return null;
  const eq = (i, j, p) => sameCell(A, B, p, A.rows[i], B.rows[j]);
  // İki anahtarın aynı eşlediği satır iki toplamda da vardır; yalnız eşi değişen satırların hücreleri sayılır (200.000 satırda bütün hücreler iki kez geziliyordu)
  const kazanc = () => { let s = 0; m2.forEach((j, i) => { const h = m1[i]; if (j === h) return; for (const p of map.pairs) { if (j >= 0 && eq(i, j, p)) s++; if (h >= 0 && eq(i, h, p)) s--; } }); return s; };
  const name = k => A.columns[map.pairs[k].a].name, kimlik = key.cols.filter(k => A.columns[map.pairs[k].a].type !== 'date' && (keyName(name(k)) || LINE_NAME.test(name(k)) || isWord(DOC_WORD, lastWord(name(k))) || isWord(SPOT_WORD, lastWord(name(k))) || siteName(name(k)))).map(k => map.pairs[k]);
  // Anahtara tarih, saat ya da durum yazılmışsa o değer satırın öteki bilgileriyle birlikte değişir ("Tarih + Sicil No" eğitim listesi: yenilenen eğitimin tarihi, durumu ve
  // puanı birlikte değişir), hücre benzerliği aranamaz. Öneri kimseyi başka satırdan almıyor, yalnız açıkta kalan eski ve yeni satırları buluşturuyorsa ve yerine
  // koyduğu sütun numara değil bilgiyse (Eğitim, Rota) bu da kanıttır.
  const zamanBozdu = () => {
    const eski = key.cols.filter(k => !g.cols.includes(k) && m2.some((j, i) => j >= 0 && j !== m1[i] && !eq(i, j, map.pairs[k]))), yeni = g.cols.filter(k => !key.cols.includes(k)), dolu = new Set(m1.filter(j => j >= 0));
    return eski.length > 0 && yeni.length > 0 && eski.every(k => timed(A, map.pairs[k].a)) && !yeni.some(k => LINE_NAME.test(name(k)) || timed(A, map.pairs[k].a)) && !m2.some((j, i) => j >= 0 && j !== m1[i] && (m1[i] >= 0 || dolu.has(j)));
  };
  let lost = 0, fark = 0, no = 0; m1.forEach((j, i) => { if (j >= 0 && m2[i] < 0) lost++; if (m2[i] >= 0 && m2[i] !== j) { fark++; if (!kimlik.every(p => eq(i, m2[i], p))) no++; } });
  if (won < lost || no > 0.1 * fark || !((kazanc() > 0.5 * map.pairs.length && benzer(A, map, key.cols, g.cols, m1, m2, eq)) || zamanBozdu())) return null;
  const say = k => m2.reduce((t, j, i) => t + (j >= 0 && j !== m1[i] && !eq(i, j, map.pairs[k]) ? 1 : 0), 0), kalkan = m2.filter(j => j < 0).length;
  const bozan = key.cols.filter(k => !g.cols.includes(k)).map(k => ({ k, n: say(k) })).filter(x => x.n).sort((x, y) => y.n - x.n).map(x => x.k);
  return { cols: g.cols, n, bozan, eski: [d.removed.length, d.added.length], yeni: [kalkan, B.rows.length - (A.rows.length - kalkan)] };
}
/**
 * Önerinin başka satırla eşlediği satırların geri kalanı da aynı satıra mı benziyor? "Sipariş × durum" özetinde satır numarası her ay yeniden verilir: 2. satır
 * geçen ay "Toplandı", bu ay "Kapandı"dır; numaraya göre eşlemek adet ve tutarı ilgisiz satırları eşler. Ölçü: iki anahtarın aynı eşlediği satırlarda değişmeyen
 * hücre payı; yeniden eşlenenlerde bunun en az yarısı ve en az %10 aranır. Belgenin bütün satırlarında aynı olan sütun (müşteri) kanıt sayılmaz; kanıt yoksa false.
 */
function benzer(A, map, eskiK, yeniK, m1, m2, eq) {
  const ortak = yeniK.filter(k => eskiK.includes(k)).map(k => map.pairs[k].a), grup = new Map(); if (ortak.length) A.rows.forEach((r, i) => { const k = keyOf(A, r, ortak); if (grup.has(k)) grup.get(k).push(i); else grup.set(k, [i]); });
  const cok = [...grup.values()].filter(l => l.length > 1), sabit = p => { let ayri = 0; for (const l of cok) if (!l.every(i => A.rows[i][p.a] === A.rows[l[0]][p.a] || keyOf(A, A.rows[i], [p.a]) === keyOf(A, A.rows[l[0]], [p.a])) && ++ayri > 0.1 * cok.length) return false; return cok.length > 0; };
  const rest = map.pairs.filter((p, k) => !eskiK.includes(k) && !yeniK.includes(k) && !sabit(p)); if (!rest.length) return false;
  let ay = 0, an = 0, by = 0, bn = 0; m2.forEach((j, i) => { if (j < 0) return; const c = rest.filter(p => eq(i, j, p)).length; if (j === m1[i]) { ay += c; an++; } else { by += c; bn++; } });
  return bn > 0 && by / bn >= Math.max(0.1 * rest.length, 0.5 * (an ? ay / an : rest.length));
}
function pickKey(A, B, map, skip, vol, cost) {
  const pairs = map.pairs;
  // Sayısal sütun yalnız adı anahtar belirtiyorsa aday: tutar gibi bir değer sütunu anahtara girerse değişen satır "silindi + eklendi" görünür
  const docs = new Set(pairs.map((p, k) => k).filter(k => cost.includes(k) || (docColumn(A, pairs[k].a) && docColumn(B, pairs[k].b)))), isDocs = k => docs.has(k) && isWord(DOC_WORD, lastWord(A.columns[pairs[k].a].name));
  const gun = p => !!(A.columns[p.a].day && B.columns[p.b].day);   // puantajın gün sütunu satırı tanıtmaz: günü düzeltilen kişi aynı kişidir
  const ok = p => { const k = pairs.indexOf(p), ca = A.columns[p.a], cb = B.columns[p.b]; return !skip.has(k) && !gun(p) && ca.blank < 0.02 && cb.blank < 0.02 && ca.distinct > 1 && (ca.type !== 'number' || (ca.integer && (KEY_NAME.test(ca.name) || isPeriodName(ca.name) || docs.has(k)))); };
  const cands = pairs.map((p, k) => ({ k, p })).filter(x => ok(x.p))
    .map(x => ({ ...x, u: Math.min(A.columns[x.p.a].unique, B.columns[x.p.b].unique), named: keyName(A.columns[x.p.a].name) || isDocs(x.k) ? 1 : 0 }))
    .sort((x, y) => y.u - x.u || y.named - x.named || x.k - y.k);
  const allA = pairs.map(p => p.a), allB = pairs.map(p => p.b);
  const test = ks => { const a = dupCount(A, ks.map(k => pairs[k].a), allA), b = dupCount(B, ks.map(k => pairs[k].b), allB); return { a, b, unique: !a && !b }; };
  // Farklı değer sayılarının çarpımı satır sayısından azsa birleşim benzersiz olamaz: satırlar gezilmeden elenir
  const room = (T, side, ks) => ks.reduce((t, k) => t * (T.columns[pairs[k][side]].distinct + 1), 1) >= T.rows.length * (1 - Math.min(...ks.map(k => T.columns[pairs[k][side]].blank)));
  const single = ks => room(A, 'a', ks) && room(B, 'b', ks) && isUniqueKey(A, ks.map(k => pairs[k].a), allA) && isUniqueKey(B, ks.map(k => pairs[k].b), allB), none = { a: 0, b: 0, unique: true };
  const choose = list => { for (const ks of list) if (single(ks)) return { ks, r: none }; return null; };
  // Kimlik sütunları: adı kod/no olanlar ve belge satırını sayanlar; satır sütunu yalnız bir kod/no ile birlikte girer
  const isNamed = k => keyName(A.columns[pairs[k].a].name) || docs.has(k), solid = k => { const ca = A.columns[pairs[k].a], cb = B.columns[pairs[k].b]; return ca.blank < 0.02 && cb.blank < 0.02 && ca.distinct > 1 && (ca.type !== 'number' || ca.integer) && ca.type !== 'date'; };
  const lines = pairs.map((p, k) => k).filter(k => !isNamed(k) && !(skip.kesin && skip.has(k)) && LINE_NAME.test(A.columns[pairs[k].a].name) && solid(k)), idCols = [...cands.filter(c => c.named).map(c => c.k), ...lines, ...cands.filter(c => !c.named && docs.has(c.k)).map(c => c.k)].slice(0, 8), isId = ks => ks.every(k => idCols.includes(k));
  const idSets = () => { const l = [], m = []; for (let i = 0; i < idCols.length; i++) for (let j = i + 1; j < idCols.length; j++) { if (!isNamed(idCols[i])) continue; l.push([idCols[i], idCols[j]]); for (let k = j + 1; k < idCols.length; k++) m.push([idCols[i], idCols[j], idCols[k]]); } return [...l, ...m]; };
  let found = choose(cands.filter(c => c.u >= 0.999).sort((x, y) => y.named - x.named || A.columns[pairs[x.k].a].type.localeCompare(A.columns[pairs[y.k].a].type) * -1).map(c => [c.k]));
  const top = cands.slice(0, 12).map(c => c.k), duos = [];
  for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) duos.push([top[i], top[j]]);
  if (!found) found = choose(idSets().filter(ks => ks.length === 2)) || choose(duos);
  if (!found) { const t8 = top.slice(0, 8), l = []; for (let i = 0; i < t8.length; i++) for (let j = i + 1; j < t8.length; j++) for (let k = j + 1; k < t8.length; k++) l.push([t8[i], t8[j], t8[k]]); found = choose(l); }
  if (!found) found = choose(idSets());
  // Dört sütunlu iş anahtarı (Depo + Lokasyon + SKU + Lot): yalnız kimlik ve metin sütunlarından
  if (!found) { const t = [...new Set([...idCols, ...top])].slice(0, 7), l = []; for (let a = 0; a < t.length; a++) for (let b = a + 1; b < t.length; b++) for (let c = b + 1; c < t.length; c++) for (let d = c + 1; d < t.length; d++) l.push([t[a], t[b], t[c], t[d]]); found = choose(l); }
  let rivals = [], moving = [];
  if (found) ({ found, rivals, moving } = contest(A, B, pairs, found, { cands: cands.map(c => c.k), lines, docs, skip, isNamed, isId, single, vol }));
  // K72: kısmen boş sütun (ör. bazı satırlarda boş "Alt Kod") tek başına anahtar olamaz, ama dolu bir sütunla birlikte
  // satırları benzersiz kılıyorsa bileşik anahtara girer: "Grup" yinelenirken "Grup + Kod" benzersizse o seçilir.
  if (!found) {
    const part = pairs.map((p, k) => ({ k, p })).filter(x => { const ca = A.columns[x.p.a], cb = B.columns[x.p.b]; return !ok(x.p) && !gun(x.p) && !skip.has(x.k) && ca.blank < 0.5 && cb.blank < 0.5 && ca.distinct > 1 && (ca.type !== 'number' || (ca.integer && (KEY_NAME.test(ca.name) || isPeriodName(ca.name)))); }).map(x => x.k);
    const l = []; top.forEach(f => part.forEach(k => l.push([f, k].sort((x, y) => x - y)))); found = choose(l);
  }
  // Adı kod/no/id olan ama bazı satırlarda boş sütun (bölüm başlığı satırları olan fiyat cetveli): boş satırlar içerikleriyle eşlenir
  const partNamed = pairs.map((p, k) => ({ k, p })).filter(x => { const ca = A.columns[x.p.a], cb = B.columns[x.p.b]; return !ok(x.p) && !skip.has(x.k) && KEY_NAME.test(ca.name) && ca.blank < 0.5 && cb.blank < 0.5 && ca.distinct > 1 && (ca.type !== 'number' || ca.integer); }).map(x => x.k);
  if (!found) found = choose(partNamed.map(k => [k]));
  let ks, unique = true, dupA = 0, dupB = 0, reason;
  if (found) { ks = found.ks; ({ unique, a: dupA, b: dupB } = found.r); reason = !unique ? 'near' : ks.length === 1 ? 'single' : 'combo'; }
  else {
    // Hiçbiri benzersiz değilse: iki dosyada da tek olan ve karşılığını bulan satır sayısı en çok olan seçilir.
    // Tek sütun yerine çift ancak belirgin daha iyiyse (%20) seçilir; değişen bir sütun anahtara girerse karşılık bulamadığı için elenir.
    const big = A.rows.length + B.rows.length > 60000, singles = [...cands.slice(0, 8).map(c => [c.k]), ...partNamed.map(k => [k])], duo = [];
    const part = pairs.map((p, k) => k).filter(k => { const ca = A.columns[pairs[k].a], cb = B.columns[pairs[k].b]; return ca.type === 'text' && !gun(pairs[k]) && ca.blank < 0.9 && cb.blank < 0.97 && ca.distinct > 1 && !cands.some(c => c.k === k); });
    const base = big ? cands.slice(0, 3).map(c => c.k) : top.slice(0, 6), all = [...base, ...part.slice(0, big ? 1 : 4)];
    duo.push(...idSets().filter(ks => ks.length === 2 && ks.some(k => lines.includes(k))));
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) duo.push([all[i], all[j]].sort((x, y) => x - y));
    const score = l => matchedOnce(A, B, l.map(k => pairs[k]), allA, allB), bestOf = L => L.reduce((m, l) => { const s = score(l); return !m || s > m.s ? { l, s } : m; }, null);
    const solo = bestOf(singles), two = bestOf(duo), best = two && (!solo || two.s > solo.s * 1.2) ? two : solo;
    ks = best ? best.l : []; const r = ks.length ? test(ks) : { a: 0, b: 0 }; unique = false; dupA = r.a; dupB = r.b; reason = ks.length ? 'notUnique' : 'none';
  }
  return { cols: ks, unique, dupA, dupB, overlap: ks.length ? overlap(A, B, ks.map(k => pairs[k])) : 0, reason, rivals, moving, sure: unique || !!(found && ks.length) };
}
// o.ci: "büyük/küçük harf duyarsız" seçeneği anahtara da uygulanır (Türkçe kuralla: İ→i, I→ı) (GH-019).
// o.zeros: "anahtarda baştaki sıfırları yok say" ayarı (varsayılan kapalı; GH-019: "001" ile "1" iki ayrı sicil olabilir).
// Açıkken yalnız rakamdan oluşan anahtar değerinde baştaki sıfırlar atılır: "00123" ile 123 aynı anahtar olur, "A001" değişmez.
const dropZeros = s => (/^\d+$/.test(s) ? s.replace(/^0+(?=\d)/, '') : s);
// Anahtarı bütünüyle boş satır (bölüm başlığı, açıklama satırı) içeriğiyle tanınır; all: eşlenen bütün sütunlar
const blankKey = (r, idx) => idx.length > 0 && idx.every(i => r[i] == null);
const keyOf = (T, r, idx, o = {}, all = null) => (all && blankKey(r, idx) ? '\u0000\u0003' + keyOf(T, r, all, o) : keyParts(T, r, idx, o));
const keyParts = (T, r, idx, o) => idx.map(i => { const c = T.columns[i]; const v = normValue(r[i], c.type, c.style, o.ci ? { ci: true, code: true } : KEY_OPT); return v == null ? '\u0000' : o.zeros ? dropZeros(String(v)) : String(v); }).join('\u0001');
/** İki dosyada da bir kez geçen ortak anahtar sayısı */
function matchedOnce(A, B, ps, allA = null, allB = null) {
  const cnt = (T, idx, all) => { const m = new Map(); T.rows.forEach(r => { if (blankKey(r, idx)) return; const k = keyOf(T, r, idx, {}, all); m.set(k, (m.get(k) || 0) + 1); }); return m; };
  const a = cnt(A, ps.map(p => p.a), allA), b = cnt(B, ps.map(p => p.b), allB); let n = 0; a.forEach((c, k) => { if (c === 1 && b.get(k) === 1) n++; }); return n;
}
/** Anahtar bütün satırları ayırıyor mu? İlk yinelenen satırda durur (dupCount sonuna kadar sayar). */
let visited = 0;   // gezilen satır; büyük dosyada aday aramasının bütçesi (contest)
function isUniqueKey(T, idx, all) { const s = new Set(); for (const r of T.rows) { visited++; if (blankKey(r, idx)) continue; const k = keyOf(T, r, idx, {}, all); if (s.has(k)) return false; s.add(k); } return true; }
/** Anahtarın iki sürümdeki kararlılığı (en çok 5.000 satır örneklenir). s: eşlenen satırlarda aynı kalan hücre paylarının toplamı, m: eşlenen, n: örneklenen satır. */
// mate: örneklenen her eski satırın yenideki eşi (-1: yok); byContent satırları yeniden gezmeden bununla karşılaştırır
function keepScore(A, B, ps, all) {
  const step = Math.max(1, Math.floor(A.rows.length / 5000)), want = new Map(), ia = ps.map(p => p.a), ib = ps.map(p => p.b); let s = 0, m = 0; const mate = new Int32Array(Math.ceil(A.rows.length / step)).fill(-1);
  for (let i = 0; i < A.rows.length; i += step) if (!blankKey(A.rows[i], ia)) want.set(keyOf(A, A.rows[i], ia), i);
  for (let j = 0; j < B.rows.length; j++) {
    const r = B.rows[j]; if (blankKey(r, ib)) continue; const i = want.get(keyOf(B, r, ib)); if (i === undefined) continue; const x = A.rows[i]; mate[i / step] = j;
    let n = 0; for (const p of all) if (sameCell(A, B, p, x, r)) n++; s += n / all.length; m++;
  }
  return { s, m, n: want.size, mate, step };
}
/**
 * Kalem numarası belgede her seferinde baştan mı veriliyor? 'yeni': satır sayısı değişen belgelerde numaralar yine boşluksuz (10, 20, 30); 'sabit': silinen kalemin
 * yeri boş kalmış (10, 30) ya da eski dosyada da boşluklar var; '': satır sayısı değişen belge yok, bilinemez.
 */
function reissued(A, B, doc, line) {
  const oku = (T, side) => { const idx = doc.map(p => p[side]), c = T.columns[line[side]], m = new Map(); for (const r of T.rows) { const x = parseNumber(r[line[side]], c.style); if (x == null) continue; const k = keyOf(T, r, idx), l = m.get(k); if (l) l.push(x); else m.set(k, [x]); } m.forEach(l => l.sort((x, y) => x - y)); return m; };
  const a = oku(A, 'a'), b = oku(B, 'b'), adim = new Map(), ilk = new Map(), ekle = (m, v) => m.set(v, (m.get(v) || 0) + 1), en = m => [...m].sort((x, y) => y[1] - x[1])[0]?.[0];
  a.forEach(l => { ekle(ilk, l[0]); for (let i = 1; i < l.length; i++) ekle(adim, l[i] - l[i - 1]); }); const s = en(adim), f = en(ilk); if (!s) return '';
  const dolu = l => l.every((x, i) => x === f + i * s); let n = 0, bos = 0, eskiBos = 0;
  a.forEach((l, k) => { if (!dolu(l)) eskiBos++; const y = b.get(k); if (y && y.length !== l.length) { n++; if (!dolu(y)) bos++; } });
  return eskiBos > 0.1 * a.size || bos > 0.1 * n ? 'sabit' : n ? 'yeni' : '';
}
/**
 * Neredeyse benzersiz birleşimin eşlemeleri (byContent); yinelenen satırlar onda yediden çoksa null. Yinelenen anahtarın satırları en çok hücresi tutan eşe
 * gider (alike), eşitlikte ötekinin eşi (prefer) korunur: kanıt ancak gerçekten daha iyi eş varsa doğar. alike yoksa yinelenenler -2 olur, kanıt sayılmaz.
 */
function nearScore(A, B, ps, step, alike, prefer) {
  const say = (T, idx) => { const m = new Map(); let d = 0; for (let i = 0; i < T.rows.length; i++) { visited++; const r = T.rows[i]; if (blankKey(r, idx)) continue; const k = keyOf(T, r, idx), l = m.get(k); if (l) { l.push(i); if (++d > T.rows.length * 0.7) return null; } else m.set(k, [i]); } return { m, d }; };
  const ia = ps.map(p => p.a), a = say(A, ia), b = a && say(B, ps.map(p => p.b)); if (!b) return null;
  const mate = new Int32Array(Math.ceil(A.rows.length / step)).fill(-1), pick = new Uint8Array(mate.length), put = (i, j) => { if (i % step === 0) mate[i / step] = j; };
  a.m.forEach((la, k) => {
    const lb = b.m.get(k); if (!lb) return; if (la.length === 1 && lb.length === 1) { put(la[0], lb[0]); return; }
    if (!alike || la.length * lb.length > 400) { la.forEach(i => put(i, -2)); return; }
    const c = []; for (const i of la) for (const j of lb) c.push([i, j, alike(i, j) + (i % step === 0 && prefer[i / step] === j ? 0.5 : 0)]);
    const ua = new Set(), ub = new Set(); for (const [i, j] of c.sort((x, y) => y[2] - x[2])) if (!ua.has(i) && !ub.has(j)) { ua.add(i); ub.add(j); put(i, j); if (i % step === 0) pick[i / step] = 1; }
  });
  const twin = [a, b].map(({ m }, n) => { const g = [], R = (n ? B : A).rows; m.forEach(l => { if (l.length > 1) g.push(l.map(i => R[i])); }); return g; });
  return { a: a.d, b: b.d, mate, pick, twin };
}
function dupCount(T, idx, all = null) { const s = new Set(); let d = 0; T.rows.forEach(r => { if (all && blankKey(r, idx)) return; const k = keyOf(T, r, idx); if (s.has(k)) d++; else s.add(k); }); return d; }
function overlap(A, B, ps) {
  const a = new Set(A.rows.map(r => keyOf(A, r, ps.map(p => p.a)))), b = new Set(B.rows.map(r => keyOf(B, r, ps.map(p => p.b))));
  let i = 0; a.forEach(k => { if (b.has(k)) i++; }); return i / Math.max(1, Math.min(a.size, b.size));
}

/* ---------------------------------------------------------------- Satır hizalama */

/**
 * Anahtarın ayıramadığı satırları içerikle hizalar. la, lb: satır sıraları; sig: satırın bütün eşlenen hücreleri tek dize;
 * sim(i, j): 0-1 arası benzerlik (aynı kalan hücrelerin payı). Dönüş: [[ia | null, ib | null]].
 * Neden: araya tek satır eklenince sırayla eşleme bütün listeyi "değişti" gösteriyordu (22 Aralık 2026, gerçek dosya denemesi).
 * Önce içeriği aynı kalan satırlar eşlenir (iki yanda da bir kez geçenler çapa olur, sıra bozulmaz), arada kalanlar benzerliğe göre.
 */
export function alignRows(la, lb, sigA, sigB, sim) {
  const out = [];
  const gap = (a0, a1, b0, b1, depth) => {
    while (a0 < a1 && b0 < b1 && sigA(la[a0]) === sigB(lb[b0])) out.push([la[a0++], lb[b0++]]);
    const tail = [];
    while (a0 < a1 && b0 < b1 && sigA(la[a1 - 1]) === sigB(lb[b1 - 1])) tail.push([la[--a1], lb[--b1]]);
    const n = a1 - a0, m = b1 - b0;
    if (!n || !m) { for (let i = a0; i < a1; i++) out.push([la[i], null]); for (let j = b0; j < b1; j++) out.push([null, lb[j]]); }
    else {
      const cnt = new Map();
      for (let i = a0; i < a1; i++) { const s = sigA(la[i]), c = cnt.get(s); if (c) c.a++; else cnt.set(s, { a: 1, b: 0, i, j: -1 }); }
      for (let j = b0; j < b1; j++) { const c = cnt.get(sigB(lb[j])); if (c) { c.b++; c.j = j; } }
      const uniq = [...cnt.values()].filter(c => c.a === 1 && c.b === 1).sort((x, y) => x.i - y.i);
      // en uzun artan altdizi: sırası bozulan çapalar bırakılır
      const top = [], prev = new Array(uniq.length).fill(-1);
      uniq.forEach((c, k) => { let lo = 0, hi = top.length; while (lo < hi) { const q = (lo + hi) >> 1; if (uniq[top[q]].j < c.j) lo = q + 1; else hi = q; } if (lo) prev[k] = top[lo - 1]; top[lo] = k; });
      const lis = []; for (let k = top.length ? top[top.length - 1] : -1; k >= 0; k = prev[k]) lis.push(uniq[k]); lis.reverse();
      if (lis.length && depth < 60) { let i = a0, j = b0; for (const c of lis) { gap(i, c.i, j, c.j, depth + 1); out.push([la[c.i], lb[c.j]]); i = c.i + 1; j = c.j + 1; } gap(i, a1, j, b1, depth + 1); }
      else if (n * m <= 250000) {
        // küçük boşluk: toplam benzerliği en çok yapan, sırayı bozmayan eşleme; yarısından azı aynı olan satırlar eşlenmez
        const W = m + 1, S = new Float64Array((n + 1) * W), D = new Uint8Array((n + 1) * W);
        for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
          const s = sim(la[a0 + i], lb[b0 + j]), pair = s >= 0.5 ? S[(i + 1) * W + j + 1] + s : -1, down = S[(i + 1) * W + j], right = S[i * W + j + 1];
          if (pair >= down && pair >= right) { S[i * W + j] = pair; D[i * W + j] = 1; } else if (down >= right) { S[i * W + j] = down; D[i * W + j] = 2; } else { S[i * W + j] = right; D[i * W + j] = 3; }
        }
        let i = 0, j = 0;
        while (i < n && j < m) { const d = D[i * W + j]; if (d === 1) out.push([la[a0 + i++], lb[b0 + j++]]); else if (d === 2) out.push([la[a0 + i++], null]); else out.push([null, lb[b0 + j++]]); }
        for (; i < n; i++) out.push([la[a0 + i], null]); for (; j < m; j++) out.push([null, lb[b0 + j]]);
      } else { const k = Math.min(n, m); for (let i = 0; i < k; i++) out.push([la[a0 + i], lb[b0 + i]]); for (let i = k; i < n; i++) out.push([la[a0 + i], null]); for (let j = k; j < m; j++) out.push([null, lb[b0 + j]]); }
    }
    for (let k = tail.length - 1; k >= 0; k--) out.push(tail[k]);
  };
  gap(0, la.length, 0, lb.length, 0);
  return out;
}

/* ---------------------------------------------------------------- Fark */

/**
 * Satır farkı. opts: { key: [eşleşme indisi], tol: sayısal tolerans (mutlak), ci: büyük/küçük harf yok say, zeros: anahtarda baştaki sıfırı yok say, trim }
 * Yinelenen anahtarlar (ve anahtar yoksa bütün satırlar) içeriğe göre hizalanır, sıra korunur (alignRows), yeri değişen aynı satır da bulunur ve sonuçta işaretlenir.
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
  // Adı kod/no/id olan sütun anahtar olmasa da kod sütunudur: "1E3" → "1000" değişikliktir (K3)
  const kopt = new Map(pairs.map(p => [p, KEY_NAME.test(A.columns[p.a].name) ? { ...opts, code: true } : opts]));
  const same = (x, y, ca, ct, cb, o = opts) => {
    if (ca.type === 'number' && codeChanged(x, y, ca.name)) return false;
    const a = normValue(x, ca.type, ca.style, o), b = normValue(y, ca.type, cb.style, o);
    if (a == null && b == null) return true; if (a == null || b == null) return false;
    if (typeof a === 'number' && typeof b === 'number') return numSame(a, b, ct);
    return a === b;
  };
  // Anahtar olmayan sıra numarası karşılaştırılmaz: araya bir satır girince altındaki her satır "değişti" görünürdü
  const skip = new Set(key.length ? (opts.skip || []).filter(k => !key.includes(k)) : []), cmpCols = valueCols.filter(k => !skip.has(k));
  const changed = [], added = [], removed = [], unchanged = [];
  const diffCells = (ia, ib) => cmpCols.filter(c => { const p = pairs[c]; return !same(A.rows[ia][p.a], B.rows[ib][p.b], A.columns[p.a], colTol(A, B, p, tol), B.columns[p.b], kopt.get(p)); });
  // Satırın bütün eşlenen hücreleri, iki dosyanın kendi yazımıyla okunmuş hâliyle (tür A'dan)
  const cellsOf = (T, side, i) => own.map(p => { const ca = A.columns[p.a], c = T.columns[p[side]], h = T.rows[i][p[side]]; if (ca.type === 'number' && typeof h === 'string' && EXP_CODE.test(h) && !nameKind(ca.name)) return h.trim(); const v = normValue(T.rows[i][p[side]], ca.type, c.style, kopt.get(p)); return v == null ? null : typeof v === 'number' ? +v.toPrecision(12) : v; });
  const memo = [new Map(), new Map()], cellsA = i => memo[0].get(i) || (memo[0].set(i, cellsOf(A, 'a', i)), memo[0].get(i)), cellsB = i => memo[1].get(i) || (memo[1].set(i, cellsOf(B, 'b', i)), memo[1].get(i));
  const sgA = new Map(), sgB = new Map(), sigOf = (m, f) => i => { let s = m.get(i); if (s === undefined) { s = JSON.stringify(f(i)); m.set(i, s); } return s; };
  const sigA = sigOf(sgA, cellsA), sigB = sigOf(sgB, cellsB);
  // Yinelenen anahtarda durum gibi değişen sütun, tutan miktar ile tutardan ağır basmaz (4 yerine 1,5: iki sayı durumdan, durum tek sayıdan güçlü)
  const soft = new Set(key.length ? own.map((p, k) => k).filter(k => volatileColumn(A, own[k].a)) : []);
  const sayac = new Set(key.length ? own.map((p, k) => k).filter(k => LINE_NAME.test(A.columns[own[k].a].name)) : []);   // anahtara girmeyen kalem no yeniden verilmiş olabilir: yalnız eşitliği bozar
  const sim = (i, j) => { const x = cellsA(i), y = cellsB(j); let n = 0, s = 0; for (let k = 0; k < x.length; k++) { if (x[k] === null && y[k] === null) continue; const w = soft.has(k) ? 1.5 : sayac.has(k) ? 0.4 : typeof x[k] === 'string' || typeof y[k] === 'string' ? 4 : 1; n += w; if (x[k] === y[k]) s += w; } if (n && !s && x.filter((v, k) => v !== null || y[k] !== null).length === 1 && x.some((v, k) => v !== null && y[k] !== null)) return 0.5; return n ? s / n : 1; };   // ad aynıysa satır aynıdır: fiyatların hepsi değişse de; tek dolu hücreli satırda dolu sütunun aynı olması yeter
  const match = []; IA.g.forEach((la, k) => {
    const lb = IB.g.get(k);
    if (!lb) la.forEach(i => match.push([i, null])); else if (la.length === 1 && lb.length === 1) match.push([la[0], lb[0]]); else {
      const al = alignRows(la, lb, sigA, sigB, sim), free = new Map();
      // Hizalama sırayı korur; yeri değişmiş ama içeriği aynı kalan satır "kalktı + eklendi" görünmesin diye açıkta kalanlar içerikle eşlenir
      al.forEach(x => { if (x[0] == null) { const s = sigB(x[1]); if (free.has(s)) free.get(s).push(x); else free.set(s, [x]); } });
      al.forEach(x => { if (x[1] == null && x[0] != null) { const q = free.get(sigA(x[0])); if (q && q.length) { const y = q.shift(); x[1] = y[1]; y[1] = null; } } });
      for (const x of al) if (x[0] != null || x[1] != null) match.push(x);
    }
  });
  match.forEach(([ia, ib]) => {
    if (ia == null) return;
    if (ib == null) { removed.push(ia); return; }
    const cells = diffCells(ia, ib);
    const m = { a: ia, b: ib, cells }; if (key.length && isDup(baseA(ia))) m.dup = IA.nth.get(ia);
    (cells.length ? changed : unchanged).push(m);
  });
  const usedB = new Set(match.filter(x => x[0] != null && x[1] != null).map(x => x[1]));
  B.rows.forEach((r, i) => { if (!usedB.has(i)) added.push(i); });
  removed.sort((x, y) => x - y); changed.sort((x, y) => x.a - y.a); unchanged.sort((x, y) => x.a - y.a);
  // Anahtarı boş satırlardan içeriği tutmayanlar: hücrelerinin en az yarısı aynıysa dosyadaki sırayla eşlenir (değişmiş başlık satırı)
  if (key.length && key.length < pairs.length) {
    const bl = removed.filter(i => blankKey(A.rows[i], kA)), free = added.filter(i => blankKey(B.rows[i], kB));
    bl.forEach(ia => {
      const j = free.findIndex(ib => sim(ia, ib) >= 0.5);
      if (j < 0) return;
      const ib = free.splice(j, 1)[0], cells = diffCells(ia, ib);
      removed.splice(removed.indexOf(ia), 1); added.splice(added.indexOf(ib), 1); (cells.length ? changed : unchanged).push({ a: ia, b: ib, cells });
    });
    changed.sort((x, y) => x.a - y.a);
  }
  // Anahtar yoksa bütün satırların anahtarı aynıdır ve satırlar içerik ve sırayla hizalanır: bu "yinelenen anahtar" değil, sıra eşlemesidir.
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

/**
 * Sütun toplanır mı (tutar, adet) yoksa toplanmaz mı (birim fiyat, oran)? "Fiyat mı?" diye sorulmaz; toplamı anlamlı mı diye bakılır.
 * Kanıt sırası: hesap (Miktar × Birim Fiyat = Tutar) → dosyanın kendi toplam satırı → sütun adı. Hesap ile toplam satırı çelişirse ya da
 * hiç kanıt yoksa null döner: program tahminini bilgi gibi yazmaz, kullanıcıya sorar.
 * Dönüş: Map(eşleşme indisi → { kind: 'sum' | 'unit' | null, why: 'product' | 'total' | 'name' | null, ex })
 */
const letters = s => norm(s).split(/[^\p{L}%]+/u).filter(Boolean);
const AVG = /^(ortalama|ort|average|avg|mean|oran|oranı|yüzde|yüzdesi|percent|percentage|%|rate|ratio|kur|kuru|marj|margin)$/;
const PRICE = /^(fiyat|fiyatı|fiyatlar|fiyatları|price|prices)$/, UNIT = /^(birim|unit)$/;
const SUM_WORD = /^(tutar|tutarı|bütçe|bütçesi|gider|gideri|giderler|gelir|geliri|gelirler|ciro|cirosu|toplam|toplamı|maliyet|maliyeti|bedel|bedeli|harcama|harcaması|gerçekleşen|ödenek|ödeneği|borç|alacak|bakiye|satış|satışlar|değer|değeri|miktar|miktarı|adet|adedi|sayı|sayısı|stok|stoğu|nüfus|nüfusu|ağırlık|hacim|amount|budget|actual|expense|expenses|spend|income|revenue|sales|total|cost|costs|value|balance|debit|credit|qty|quantity|count|units|stock|onhand|population|pop|weight|volume)$/;
export function nameKind(name) {
  const s = String(name).replace(/([\p{Ll}])(\p{Lu})/gu, '$1 $2'), w = letters(s); if (/%/.test(name) || w.some(x => AVG.test(x))) return 'unit';
  const u = w.findIndex(x => UNIT.test(x)), next = u >= 0 ? w[u + 1] : null;
  if (next && (PRICE.test(next) || /^(maliyet|maliyeti|cost|ücret|ücreti|bedel|bedeli|tutar|tutarı|value|değer|değeri)$/.test(next))) return 'unit';   // "Birim Bütçesi" değil, "Birim Maliyet"
  // Fiyat sözcüğü ancak adın asıl sözcüğüyse: "Fiyat Farkı Tutarı" ve "Total Price" toplanır
  const sum = w.some(x => SUM_WORD.test(x)); if (w.some(x => PRICE.test(x)) && !sum) return 'unit';
  return sum ? 'sum' : null;
}
export function measureKinds(A, B, map) {
  const out = new Map(), nums = map.pairs.map((p, k) => k).filter(k => { const c = A.columns[map.pairs[k].a]; return c.type === 'number' && B.columns[map.pairs[k].b].type === 'number'; });
  const nm = k => A.columns[map.pairs[k].a].name, plain = nums.filter(k => !notAdditive(nm(k)) && !A.columns[map.pairs[k].a].flag && A.columns[map.pairs[k].a].distinct > 1);
  // 1. Hesap: q × u = a. Çarpılan iki sütundan tam sayı olan miktardır; ikisi de aynı türdense yalnız adı fiyat diyen toplanmaz sayılır
  const prod = new Map(), votes = [];
  const near = (x, y) => Math.abs(x - y) <= Math.max(0.011, Math.abs(y) * 0.0005);
  for (const [T, side] of [[A, 'a'], [B, 'b']]) {
    const L = plain.slice(0, 14), step = Math.max(1, Math.floor(T.rows.length / 400)), S = []; for (let i = 0; i < T.rows.length; i += step) S.push(L.map(k => parseNumber(T.rows[i][map.pairs[k][side]], T.columns[map.pairs[k][side]].style)));
    const found = new Set();
    for (let x = 0; x < L.length; x++) for (let y = x + 1; y < L.length; y++) for (let z = 0; z < L.length; z++) {
      if (z === x || z === y) continue; let ok = 0, n = 0;
      for (const r of S) { if (!r[x] || !r[y] || !r[z] || r[x] === 1 || r[y] === 1) continue; n++; if (near(r[x] * r[y], r[z])) ok++; else if (n - ok > 3 + S.length * 0.1) break; }
      if (n >= 5 && ok >= 0.9 * n) found.add([L[x], L[y], L[z]].join());
    }
    votes.push(found);
  }
  votes[0].forEach(v => { if (!votes[1].has(v)) return; const [x, y, z] = v.split(',').map(Number), int = k => A.columns[map.pairs[k].a].integer && B.columns[map.pairs[k].b].integer;
    let u = int(x) !== int(y) ? (int(x) ? y : x) : [x, y].find(k => nameKind(nm(k)) === 'unit'), q = u === x ? y : x; if (u != null && int(x) !== int(y) && nameKind(nm(q)) === 'unit' && nameKind(nm(u)) !== 'unit') [u, q] = [q, u];   // tam sayı yazılmış fiyat, küsuratlı miktar (kg)
    if (u == null) return; const ex = `${nm(q)} × ${nm(u)} = ${nm(z)}`; prod.set(u, { kind: 'unit', ex }); prod.set(q, { kind: 'sum', ex }); (out.products ||= []).push({ q, u, z, ex }); if (!prod.has(z)) prod.set(z, { kind: 'sum', ex }); });
  // 2. Dosyanın kendi toplam satırı: değer, üstündeki satırların toplamına eşitse sütun toplanır. Tersi kanıt değildir: 300 gerçek iş kitabında
  // toplam satırı boş bırakılan sütunların çoğu yine tutardı ("Cost", "Market Value").
  const tot = new Map();
  for (const [T, side] of [[A, 'a'], [B, 'b']]) {
    let from = 0;
    (T.totals || []).filter(x => x.row).forEach(x => {
      plain.forEach(k => { const c = map.pairs[k][side], v = parseNumber(x.row[c], T.columns[c].style), sum = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += parseNumber(T.rows[i][c], T.columns[c].style) || 0; return s; };
        if (v && x.at - from > 1 && [sum(from, x.at), sum(0, x.at), sum(0, T.rows.length)].some(s => Math.abs(s - v) <= 0.05 + Math.abs(v) * 1e-6)) tot.set(k, 'sum'); });
      from = x.at; });
  }
  plain.forEach(k => { if ((A.sumCols || []).includes(map.pairs[k].a)) tot.set(k, 'sum'); });
  nums.forEach(k => {
    const p = prod.get(k), g = tot.get(k), n = pctOrFlag(A, B, map.pairs[k]) ? 'unit' : notAdditive(nm(k)) ? null : nameKind(nm(k));
    out.set(k, p && g && p.kind !== g ? { kind: null, why: 'conflict', ex: p.ex } : p ? { kind: p.kind, why: 'product', ex: p.ex } : g ? { kind: g, why: 'total' } : { kind: n, why: n ? 'name' : null });
  });
  return out;
}
const pctOrFlag = (A, B, p) => !!(A.columns[p.a].percent || B.columns[p.b].percent);

/** Toplanmayan sütunun (birim fiyat, oran) değişimi: kaç satırda arttı/azaldı, ortanca değişim ve dağılım. Yüzde sütununda puan. */
export const UNIT_BINS = [-0.25, -0.1, 0, 0.1, 0.25, 0.5];
export function unitStats(A, B, map, d, k) {
  const p = map.pairs[k], pts = pctOrFlag(A, B, p), l = []; let up = 0, down = 0;
  d.changed.forEach(m => { if (!m.cells.includes(k)) return; const x = parseNumber(A.rows[m.a][p.a], A.columns[p.a].style), y = parseNumber(B.rows[m.b][p.b], B.columns[p.b].style); if (x == null || y == null) return;
    if (y > x) up++; else down++; if (pts) l.push(y - x); else if (x) l.push((y - x) / Math.abs(x)); });
  l.sort((x, y) => x - y); const n = l.length, bins = new Array(UNIT_BINS.length + 1).fill(0); l.forEach(v => { let i = 0; while (i < UNIT_BINS.length && (v > UNIT_BINS[i] || (UNIT_BINS[i] === 0 && v === 0))) i++; bins[i]++; });
  return { measure: k, up, down, pts, median: n ? (n % 2 ? l[n >> 1] : (l[n / 2 - 1] + l[n / 2]) / 2) : null, bins };
}

/** Köprü için varsayılan ölçü: önce tutar/maliyet, sonra miktar/adet. Yalnız toplandığı anlaşılan sütunlar (measureKinds) aday olur. */
export function defaultMeasure(A, map, key, d = null, kinds = null) {
  const nums = map.pairs.map((p, k) => k).filter(k => !key.includes(k) && A.columns[map.pairs[k].a].type === 'number');
  const nm = k => A.columns[map.pairs[k].a].name, kindOf = k => (kinds ? (kinds.get(k) || {}).kind : nameKind(nm(k)));
  const additive = nums.filter(k => kindOf(k) === 'sum' && !notAdditive(nm(k)) && !A.columns[map.pairs[k].a].percent && !A.columns[map.pairs[k].a].flag);   // 0/1 işaret sütunu ölçü değildir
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

// Kod okumasının atacağı yazım süsleri: üs, artı, para simgesi, binlik ayraç, tırnak, kesme, sonda nokta, tam genişlikli rakam
const looseKey = v => {
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : null; if (typeof v !== 'string') return null;
  const s = strip(v.trim().replace(/[\uff10-\uff19]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xff10 + 48))).replace(/^['"]+|['"]+$/g, '').replace(/^\((\d+)\)$/, '$1').replace(/\.$/, '').replace(/^\+/, '');
  if (/^\d{1,3}([.,'’]\d{3})+$/.test(s)) return s.replace(/\D/g, '');
  return /^-?\d+([.,]\d+)?(e[+-]?\d+)?$/i.test(s) && s.length < 16 ? String(Number(s.replace(',', '.'))) : null;
};
/** Eklenen ve kalkan satırlarda yalnız sayı yazımıyla ayrılan anahtarlar ("1.013E3" ↔ "1013", "1013 TL" ↔ 1013). Eşlenmez, söylenir (K3). */
export function spellKeyPairs(A, B, map, d, key) {
  if (key.length !== 1 || !d.added.length || !d.removed.length) return [];
  const p = map.pairs[key[0]], rem = new Map(), out = [];
  d.removed.forEach(i => { const v = A.rows[i][p.a], z = looseKey(v); if (z != null && !rem.has(z)) rem.set(z, v); });
  d.added.forEach(i => { const v = B.rows[i][p.b], z = looseKey(v); if (z == null || !rem.has(z)) return; const o = rem.get(z); if (String(o).trim() !== String(v).trim() && (zeroless(o) == null || zeroless(o) !== zeroless(v))) out.push([o, v]); });
  return out;
}

/**
 * Bir dosyada okunamayan satırın (alan sayısı başlıkla tutmuyor) öbür dosyadaki karşılığı "kalkan" ya da "eklenen" değildir (K5): iki yandan da
 * kıyasa girmez, sayısı söylenir. Karşılık: okunamayan satır, fazla ayraç bir yerde hücre içi sayılarak (ya da eksik alan bir yere boş konarak)
 * onarılınca kıyasın kendi anahtar kuralıyla (1009 = 1 009 = 1009.0) aynı anahtarı veriyor; başka sütundaki rastlantı sayılmaz. Onarım yalnız eşi bulmak içindir, değerleri hesaba girmez. Bir okunamayan
 * satır en çok bir satırın karşılığıdır. Dönüş: T'nin satır indisleri.
 */
function unreadTwins(T, side, O, map, key, list, okuma, opts) {
  if (!list.length || !key.length || !okuma || !okuma.atlananlar.length) return [];
  const o = side === 'a' ? 'b' : 'a', idxT = key.map(k => map.pairs[k][side]), idxO = key.map(k => map.pairs[k][o]), pool = new Map();
  okuma.atlananlar.forEach(x => { const h = x.hucreler, kay = h.length - x.beklenen;
    for (let b = 0; b <= Math.min(x.beklenen, 60); b++) {
      const r = kay > 0 ? [...h.slice(0, b), h.slice(b, b + kay + 1).join(okuma.ayrac), ...h.slice(b + kay + 1)] : [...h.slice(0, b), ...Array(-kay).fill(''), ...h.slice(b)];
      const row = []; idxO.forEach(i => { const v = r[O.columns[i].src]; row[i] = v == null || !String(v).trim() ? null : v; });
      if (idxO.some(i => row[i] == null)) continue; const k = keyParts(O, row, idxO, opts); if (!pool.has(k)) pool.set(k, x);
    } });
  const used = new Set();
  return list.filter(i => { const x = pool.get(keyParts(T, T.rows[i], idxT, opts)); if (!x || used.has(x)) return false; used.add(x); return true; });
}
const cutRows = (T, l) => { const x = new Set(l), keep = T.rows.map((r, i) => i).filter(i => !x.has(i)); T.rows = keep.map(i => T.rows[i]); T.rowNo = keep.map(i => T.rowNo[i]); };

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
/**
 * Adı tarih demeyen, iki dosyada da kuşkulu ama birbirinden farklı yazılmış sütun. Tarih okununca farklı günlerin en az yarısı ortaksa ve
 * metin olarak ortak değer yoksa tarih sayılır; tarih gibi okunuyor ama günler tutmuyorsa metin kalır ve söylenir (T.dateLike, K3).
 */
function dateTwins(A, i, B, j) {
  const uniq = (T, c) => { const s = new Set(); for (const r of T.rows) if (r[c] != null) s.add(String(r[c]).trim()); return s; };
  const first = (T, c) => { const r = T.rows.find(r => r[c] != null); return r ? String(r[c]).trim() : ''; };
  if (!WEAK_DATE.test(first(A, i)) && !WEAK_DATE.test(first(B, j))) return;   // olağan metin sütunu burada biter, gezilmez
  const x = uniq(A, i), y = uniq(B, j), shape = s => new Set([...s].map(v => v.replace(/\d+/g, m => (m.length === 4 ? 'YYYY' : 'N'))));
  if (!x.size || !y.size || [...x].some(v => y.has(v)) || [...shape(x)].some(v => shape(y).has(v))) return;
  const pa = profile(A.rows.map(r => r[i]), 0, null, A.columns[i].name, true), pb = profile(B.rows.map(r => r[j]), 0, null, B.columns[j].name, true);
  if (pa.type !== 'date' || pb.type !== 'date') return;
  const days = (s, st) => new Set([...s].map(v => parseDate(v, st)).filter(Boolean).map(v => v.slice(0, 10))), da = days(x, pa.style), db = days(y, pb.style);
  let n = 0; da.forEach(v => { if (db.has(v)) n++; });
  if (n >= 0.5 * Math.min(da.size, db.size)) { Object.assign(A.columns[i], pa); Object.assign(B.columns[j], pb); }
  else B.columns[j].dateLike = { ex: first(B, j), other: first(A, i) };
}
const median = l => { if (!l.length) return 0; const s = l.map(Math.abs).sort((x, y) => x - y); return s[s.length >> 1]; };
function resolveStyles(A, B, map, styles) {
  const ask = [], user = new Map(Object.entries(styles && typeof styles === 'object' ? styles : {}).filter(([, v]) => v === 'tr' || v === 'en').map(([k, v]) => [norm(k), v]));
  const redo = (T, i, style, by) => { const c = T.columns[i], amb = c.ambiguous; Object.assign(c, profile(T.rows.map(r => r[i]), c.pctCells, style, c.name)); c.ambiguous = { ex: amb.ex, as: parseNumber(amb.ex, style), by }; };
  map.pairs.forEach((p, k) => {
    const ca = A.columns[p.a], cb = B.columns[p.b];
    // Adı tarih demeyen sütunda "14-03-2025": öbür dosyada aynı sütun kesin tarihse (gerçek tarih hücresi, 14.03.2025) bu da tarihtir
    [[A, p.a, cb], [B, p.b, ca]].forEach(([T, i, o]) => {
      const c = T.columns[i]; if (c.type !== 'text' || o.type !== 'date' || CODE_NAME.test(c.name) || KEY_NAME.test(c.name)) return;
      const x = profile(T.rows.map(r => r[i]), c.pctCells, null, c.name, true); if (x.type === 'date') Object.assign(c, x);
    });
    // "1E5" yazan sütun kod sayıldı, ama öbür dosyada aynı sütun ondalıklı ya da eksi sayı taşıyorsa ölçümdür: kod, sayıya dönse de ondalıklı ya da eksi olmaz.
    // Öbür dosya yalnız tam sayıysa (100000, 1E+05) karar verilmez: Excel, 1E5 kodunu açıp kaydedince de böyle yazar; fark gizlenmesin diye gösterilir
    [[A, p.a, B, p.b], [B, p.b, A, p.a]].forEach(([T, i, O, j]) => {
      const c = T.columns[i], o = O.columns[j]; if (c.type !== 'text' || o.type !== 'number' || KEY_NAME.test(c.name) || (CODE_NAME.test(c.name) && !/(^|[^\p{L}])ölçüm/iu.test(c.name))) return;   // "Ölçü" ebat kodudur (10x20), "Ölçüm" değildir
      const v = T.rows.map(r => r[i]); if (!expCodes(new Set(v.filter(x => x != null && !isErr(x))))) return;
      if (!o.integer || O.rows.some(r => parseNumber(r[j], o.style) < 0)) Object.assign(c, profile(v, c.pctCells, o.style, c.name));
    });
    // "27.01.26" ile "2026/01/27": iki yazım da tek başına kuşkulu. İki dosyada yazım farklı ama günler aynıysa sütun tarihtir (dateTwins)
    if (ca.type === 'text' && cb.type === 'text' && !CODE_NAME.test(ca.name) && !KEY_NAME.test(ca.name)) dateTwins(A, p.a, B, p.b);
    // Gün-ay sırası değerden anlaşılmıyorsa öbür dosyadaki aynı sütun söyler: kesin sıra ya da hangi okumada daha çok gün tutuyor
    if (ca.type === 'date' && cb.type === 'date' && !(ca.dateSure && cb.dateSure)) {
      const days = (T, i, o) => new Set(T.rows.map(r => (typeof r[i] === 'string' ? parseDate(r[i], o) : r[i])).filter(v => v != null).map(v => String(v).slice(0, 10)));
      const fix = (T, i, O, j) => { const other = days(O, j, O.columns[j].style), hit = o => { let n = 0; days(T, i, o).forEach(v => { if (other.has(v)) n++; }); return n; }, us = hit('mdy'), tr = hit('dmy');
        if (us !== tr) Object.assign(T.columns[i], profile(T.rows.map(r => r[i]), 0, us > tr ? 'mdy' : 'dmy', T.columns[i].name, true)); };
      if (!ca.dateSure && cb.dateSure) fix(A, p.a, B, p.b); else if (!cb.dateSure && ca.dateSure) fix(B, p.b, A, p.a);
      return;
    }
    if (!(ca.ambiguous || cb.ambiguous)) return;
    const u = user.get(norm(ca.name)) || user.get(norm(cb.name));
    if (u) { if (ca.ambiguous) redo(A, p.a, u, 'user'); if (cb.ambiguous) redo(B, p.b, u, 'user'); return; }
    const sure = c => c.type === 'number' && !c.ambiguous && c.evidence;
    if (ca.ambiguous && sure(cb)) { redo(A, p.a, cb.style, 'other'); return; }
    if (cb.ambiguous && sure(ca)) { redo(B, p.b, ca.style, 'other'); return; }
    // Öbür dosyada aynı sütun gerçek sayı hücresiyse büyüklük söyler: 1184'ün yanındaki "1,184" bin yüz seksen dörttür
    const plain = c => c.type === 'number' && !c.ambiguous;
    const bySize = (T, i, O, j) => { const w = T.rows.map(r => r[i]).filter(v => typeof v === 'string' && /[.,]/.test(v)), o = median(O.rows.map(r => parseNumber(r[j], O.columns[j].style)).filter(x => x)); if (!o) return null;
      const off = s => { const m = median(w.map(v => parseNumber(v, s)).filter(x => x)); return m ? Math.abs(Math.log10(m / o)) : 9; }, x = off('tr'), y = off('en'); return Math.min(x, y) < 1.2 && Math.abs(x - y) > 1.5 ? (x < y ? 'tr' : 'en') : null; };
    if (ca.ambiguous && plain(cb)) { const s = bySize(A, p.a, B, p.b); if (s) { redo(A, p.a, s, 'other'); return; } }
    if (cb.ambiguous && plain(ca)) { const s = bySize(B, p.b, A, p.a); if (s) { redo(B, p.b, s, 'other'); return; } }
    const ex = (ca.ambiguous || cb.ambiguous).ex;
    ask.push({ pair: k, col: ca.name, ex, tr: parseNumber(ex, 'tr'), en: parseNumber(ex, 'en') });
  });
  return ask;
}
/**
 * Tarih sütunlarında sessiz kalan durumlar (K3). Davranış: bir dosyada tarih, öbüründe Excel seri numarası olan sütun tarihe çevrilir
 * (dateSerial, bilgi); bir dosyada tarih olup öbüründe tarih olarak tanınmayan sütun metin olarak karşılaştırılır ve söylenir (dateText);
 * tarih ya da sayı sütununda okunamayan hücreler (dateBad, numBad) ve gün-ay sırası karışık sütun (dateMixed) söylenir. Dönüş: [{ code, side, col, n, ex, as }].
 */
function dateIssues(A, B, map) {
  const out = [], first = (T, i, bad) => { for (const r of T.rows) { const v = r[i]; if (v != null && (!bad || dateOf(v, 'dmy') == null)) return String(v).trim(); } return ''; };
  map.pairs.forEach(p => {
    const sides = [[A, p.a, 'a', B, p.b], [B, p.b, 'b', A, p.a]];
    sides.forEach(([T, i, side, O, j]) => {
      const c = T.columns[i], o = O.columns[j];
      if (c.type === 'number' && o.type === 'date' && !c.percent) {
        const vals = T.rows.map(r => r[i]).filter(v => v != null && !isErr(v));
        if (vals.length && vals.every(v => serialIso(parseNumber(v, c.style)) != null)) {
          const ex = vals[0]; T.rows.forEach(r => { if (typeof r[i] === 'string') { const x = parseNumber(r[i], c.style); if (x != null) r[i] = x; } });
          Object.assign(c, { type: 'date', style: 'dmy', integer: false, decimals: 0, percent: false, ambiguous: null, flag: false, dateSure: true, dateBad: null, dateMixed: false, serial: true });
          out.push({ code: 'dateSerial', level: 'info', side, col: c.name, ex: String(ex).trim(), as: serialIso(parseNumber(ex, 'tr') ?? parseNumber(ex, 'en')) });
        }
      }
    });
    sides.forEach(([T, i, side, O, j]) => {
      const c = T.columns[i], o = O.columns[j];
      if (c.type !== 'date' && o.type === 'date' && T.rows.some(r => r[i] != null)) out.push({ code: 'dateText', level: 'err', side, col: c.name, ex: first(T, i, true) || first(T, i, false), other: first(O, j, false) });
      else if (c.type === 'text' && c.dateLike) out.push({ code: 'dateText', level: 'err', side, col: c.name, ex: c.dateLike.ex, other: c.dateLike.other });
      else if (c.type === 'date' && c.dateMixed) out.push({ code: 'dateMixed', level: 'err', side, col: c.name, n: c.dateBad ? c.dateBad.n : 0, ex: c.dateBad ? c.dateBad.ex : first(T, i, false), order: c.style === 'mdy' ? 'mdy' : 'dmy' });
      else if (c.type === 'number' && c.numBad) out.push({ code: 'numBad', level: 'err', side, col: c.name, n: c.numBad.n, ex: c.numBad.ex });
      else if (c.type === 'date' && c.dateBad) out.push({ code: 'dateBad', level: 'err', side, col: c.name, n: c.dateBad.n, ex: c.dateBad.ex });
    });
  });
  return out;
}
/**
 * Anahtarın kullanıcıya gösterilen iki yanı (K3: bilinçli eşleştirme gizli kalmaz).
 * norm: eşlenen satırlardan anahtarı iki dosyada farklı yazılmış olanlar (sonda boşluk, 123 ↔ 123.0, tarih yazımı, ayarla harf ve baştaki sıfır).
 * wide: anahtar kendiliğinden birden çok sütuna genişlediyse tek başına en ayırt edici sütun ve onda yinelenen değerlerden örnek.
 */
function keyShown(A, B, map, d, key) {
  const out = { norm: null, wide: null }; if (!key.cols.length) return out;
  const ps = key.cols.map(k => map.pairs[k]); let n = 0; const ex = [];
  const each = m => { for (const p of ps) { const x = A.rows[m.a][p.a], y = B.rows[m.b][p.b]; if (x == null || y == null || String(x) === String(y)) continue; n++; if (ex.length < 3 && !ex.some(e => e[0] === String(x) && e[1] === String(y))) ex.push([String(x), String(y)]); return; } };
  d.changed.forEach(each); d.unchanged.forEach(each);
  if (n) out.norm = { n, ex };
  // Yalnız kod/no adlı sütun yetmediyse: "Depo + Gün" tablosunda iki sütunlu anahtar olağandır, not gürültü olur (ikinci tur)
  if (key.reason === 'combo' && ps.some(p => KEY_NAME.test(A.columns[p.a].name))) {
    const k = key.cols.slice().sort((x, y) => Math.min(A.columns[map.pairs[y].a].unique, B.columns[map.pairs[y].b].unique) - Math.min(A.columns[map.pairs[x].a].unique, B.columns[map.pairs[x].b].unique))[0], p = map.pairs[k];
    const dup = (T, i) => { const seen = new Map(), l = []; for (const r of T.rows) { if (r[i] == null) continue; const kk = keyParts(T, r, [i], {}), c = (seen.get(kk) || 0) + 1; seen.set(kk, c); if (c === 2) { l.push(String(r[i]).trim()); if (l.length >= 3) break; } } return l; };
    out.wide = { col: k, ex: [...new Set([...dup(A, p.a), ...dup(B, p.b)])].slice(0, 3) };
  }
  return out;
}
const OWN_NAME = /^(ad|adı|isim|ismi|ünvan|ünvanı|unvan|personel|çalışan|tanım|tanımı|açıklama|açıklaması|konu|başlık|arıza|name|ename|employee|title|description|text|subject)$/;
/**
 * Aynı satır hem kalkanda hem eklenende mi? Sicil no'su değişen kişi, kodu değişen ürün "kalktı + eklendi" görünür; adı ve öteki bilgisi aynıdır. Anahtar değişmez, yalnız söylenir.
 * Aynı ad tek başına kanıt değildir (adaş, iki siparişte aynı ürün). Kalkan ve eklenen satır, kayıt eşleme ağırlığıyla tartılır: tutan hücre, o değer dosyada ne kadar seyrekse o
 * kadar kanıttır; tutmayan hücre, sütun eşlenen satırlarda ne kadar az değişiyorsa o kadar karşı kanıttır. Adın belirlediği sütun (ürünün fiyatı) sayılmaz.
 * Sütun adına bakılmaz. Dönüş: { n, pairs: [[a, b]], by: adı taşıyan sütun, cols: değişmiş anahtar sütunları, blank: değer bir dosyada boş, ex: örnek ad, better: düzelten anahtar | null } ya da null.
 */
function sameRows(A, B, map, d, key, o) {
  const P = map.pairs, K = key.cols; if (!K.length || !d.removed.length || !d.added.length || !A.rows.length) return null;
  const name = k => A.columns[P[k].a].name, col = k => A.columns[P[k].a], val = (T, side, i, k) => { const p = P[k], v = T.rows[i][p[side]]; if (v == null) return null; if (typeof v === 'string' && col(k).type === 'text' && v.length < 200 && v.charCodeAt(0) > 32 && v.charCodeAt(v.length - 1) > 32 && v.charCodeAt(v.length - 1) < 0x2000 && !/\s\s|[^\S ]/.test(v)) return v; return normValue(v, col(k).type, T.columns[p[side]].style); };
  const eq = (i, j, k) => sameCell(A, B, P[k], A.rows[i], B.rows[j]);
  const rest = P.map((p, k) => k).filter(k => !K.includes(k) && !(d.skipped || []).includes(k)), step = Math.max(1, Math.floor(d.changed.length / 2000) || 1);
  // Adı taşıyan sütun: değerleri seyrek yazı ya da numara. Birleşik anahtarın bir parçası da olabilir (Sicil No + Ad Soyad; bazı satırlarda sicil boş)
  const adlar = [...rest, ...(K.length > 1 ? K : [])].filter(k => { const c = col(k), e = B.columns[P[k].b]; return c.type === e.type && (c.type === 'text' || (c.type === 'number' && c.integer && (KEY_NAME.test(c.name) || (!nameKind(c.name) && Math.min(c.unique, e.unique) >= 0.999)))) && !c.day && !timed(A, P[k].a) && !shelfName(name(k)) && c.distinct >= 5 && c.blank < 0.5; }).sort((x, y) => (col(y).type === 'text') - (col(x).type === 'text') || col(y).distinct - col(x).distinct).slice(0, 3);
  if (!adlar.length) return null;
  // Eşlenen satırlarda sütunun aynı kalma payı: olağan ayda çok değişen sütunun (miktar) tutmaması karşı kanıt sayılmaz
  const nes = d.changed.length + d.unchanged.length, kal = new Map(rest.map(k => [k, 0])); let say = 0;
  for (let q = 0; q < d.changed.length; q += step) { say++; for (const c of d.changed[q].cells) if (kal.has(c)) kal.set(c, kal.get(c) + 1); }
  const pay = k => { const deg = say ? kal.get(k) / say * d.changed.length : 0, p = (nes - deg + 4) / (nes + 5); return Math.min(0.95, Math.max(0.05, p)); };
  // Eşlenen hiçbir satırda değişmeyen ve satırdan satıra ayrışan bilgi (işe giriş, seri no) tutmuyorsa, tutan öyle başka bilgi de yoksa iki satır ayrı kayıttır: adaş
  const ayrisan = k => col(k).distinct >= 0.3 * A.rows.length, sabit = k => nes >= 20 && !kal.get(k) && ayrisan(k);
  const freq = new Map(), sik = (k, v) => { if (!freq.has(k)) { // yalnız kalkan ve eklenen satırlarda geçen değerler sayılır: bütün değerlerin sözlüğü 200.000 satırda sürenin yarısıydı
      const f = [new Map(), new Map()], say = new Map(); d.removed.forEach(i => { const x = val(A, 'a', i, k); if (x != null) say.set(x, 0); }); d.added.forEach(j => { const x = val(B, 'b', j, k); if (x != null) say.set(x, 0); });
      [[A, 'a'], [B, 'b']].forEach(([T, s], n) => { const m = f[n]; for (let i = 0; i < T.rows.length; i++) { const x = val(T, s, i, k); if (x != null && say.has(x)) m.set(x, (m.get(x) || 0) + 1); } }); freq.set(k, f); } const f = freq.get(k); return Math.min(0.99, Math.max((f[0].get(v) || 1) / A.rows.length, (f[1].get(v) || 1) / B.rows.length)); };
  // c sütunu k sütununu belirliyor mu (ürün adı → fiyatı, müşteri → şehri)? Yinelenen ad azsa bilinemez, kanıt sayılır
  const bag = new Map(), fixedBy = (c, k) => { const id = c + '>' + k; if (!bag.has(id)) { const m = new Map(); let n = 0, t = 0; for (let i = 0; i < Math.min(5000, A.rows.length); i++) { const x = val(A, 'a', i, c), y = val(A, 'a', i, k); if (x == null) continue; if (m.has(x)) { n++; if (m.get(x) === y) t++; } else m.set(x, y); } bag.set(id, n >= 3 && t >= 0.95 * n && col(k).distinct > 1); } return bag.get(id); };
  // Kod gerçekten değiştiyse eski değer yeni dosyada, yenisi eski dosyada hiç geçmez. Siparişin öbür satırları duruyorsa ya da kod öteden beri varsa satır başka satırdır (kalem no da böyle elenir). Raf hiç söylenmez: aynı ürün birkaç rafta durabilir
  const yeniKod = (k, x, y) => { if (x != null) sik(k, x); else sik(k, y); const f = freq.get(k); return (x == null || !f[1].has(x)) && (y == null || !f[0].has(y)); };
  // Her olayda yeni numara verilen listede (sipariş, lot, arıza) aynı ad birçok numarada geçer ve yeni kayıt numaraya kaldığı yerden devam eder: bu yeni kayıttır, kod değişikliği değil
  const cokNo = new Map(), olayli = (c, k) => { const id = c + '>' + k; if (!cokNo.has(id)) { const m = new Map(); let n = 0, t = 0; const R = A.rows.slice(0, 5000).map((_, i) => [val(A, 'a', i, c), val(A, 'a', i, k)]); R.forEach(([x, y]) => { if (x == null || y == null) return; if (m.has(x)) m.get(x).add(y); else m.set(x, new Set([y])); }); R.forEach(([x, y]) => { if (x == null || y == null) return; n++; if (m.get(x).size > 1) t++; }); cokNo.set(id, t >= 0.3 * n); } return cokNo.get(id); };
  const sonNo = v => { const m = /(\d{1,15})\D*$/.exec(String(v)); return m ? +m[1] : null; }, seri = new Map(), devam = (k, y) => {
    if (y == null) return false; if (!seri.has(k)) { const f = freq.get(k), l = []; for (let i = 0; i < A.rows.length; i++) { const x = sonNo(val(A, 'a', i, k) ?? ''); if (x != null) l.push(x); } let lo = Infinity, hi = -Infinity; for (const x of l) { if (x < lo) lo = x; if (x > hi) hi = x; } let yeni = 0; for (const x of f[1].keys()) if (!f[0].has(x) && sonNo(x) > hi) yeni++; seri.set(k, l.length < 3 ? null : { hi, ust: hi + 2 * Math.max(1, (hi - lo) / l.length) * (yeni + 1) }); }
    const q = seri.get(k), n = sonNo(y); return !!q && n != null && n > q.hi && n <= q.ust; };
  // Tutan sütunlar birlikte bir satırı mı, yoksa onun üstündeki bir şeyi mi tanıtıyor? Aynı ürünün iki lotu varsa ürün kodu, adı ve depo tutar ama satır başkadır: birlikte tutmanın kanıtı,
  // dosyada o sütunları paylaşan satır çiftlerinin sıklığıyla sınırlanır
  const ortak = new Map(), tavan = ks => { const id = ks.join(); if (!ortak.has(id)) { if (ortak.size > 300) return 0; const m = new Map(), R = A.rows.slice(0, 5000), idx = ks.map(k => P[k].a); R.forEach(r => { const k = keyOf(A, r, idx); m.set(k, (m.get(k) || 0) + 1); }); let t = 0; m.forEach(n => { t += n * (n - 1); }); ortak.set(id, Math.log(A.rows.length / ((t + 0.5) / R.length))); } return ortak.get(id); };
  const esik = Math.log(d.added.length) + 3, cift = []; let by = null;
  for (const c of adlar) {
    const g = new Map(); d.added.forEach(j => { const v = val(B, 'b', j, c); if (v != null) { if (g.has(v)) g.get(v).push(j); else g.set(v, [j]); } });
    const kanit = [...rest.filter(k => k !== c && !fixedBy(c, k)), ...K.filter(k => k !== c)], aday = [], yok = new Map();
    for (const i of d.removed) {
      const v = val(A, 'a', i, c), l = v != null && g.get(v); if (!l) continue; const n = yok.get(v) || 0; yok.set(v, n + 1); if (l.length * (n + 1) > 400) continue;
      for (const j of l) {
        let art = Math.log(0.95 / sik(c, v)), s = 0, baska = 0, ozgun = 0, iyi = 0, kotu = 0, fark = 0; const tutan = [c];
        for (const k of kanit) {
          const x = val(A, 'a', i, k), y = val(B, 'b', j, k), a = K.includes(k); if (x == null && y == null) continue;
          if (eq(i, j, k)) { const q = sik(k, x); if (q < 0.9 && !(a && fixedBy(c, k))) { art += Math.max(0, Math.log((a ? 0.95 : pay(k)) / q)); if (a || pay(k) >= 0.6) { iyi++; tutan.push(k); if (!a && ayrisan(k)) ozgun++; } } } else if (a) { if (fark++ || shelfName(name(k)) || !yeniKod(k, x, y) || (olayli(c, k) && devam(k, y))) { iyi = -1; kotu = 9; break; } } else if (x != null && y != null) { if (sabit(k)) baska++; s += Math.min(0, Math.log((1 - pay(k)) / (1 - Math.min(0.9, sik(k, x))))); if (pay(k) >= 0.6) kotu++; }
        }
        if (iyi > kotu && baska <= ozgun && s + art >= esik && (s += Math.min(art, tavan(tutan))) >= esik) aday.push([s, i, j]);
      }
    }
    const ua = new Set(), ub = new Set(), l = []; for (const [, i, j] of aday.sort((x, y) => y[0] - x[0])) if (!ua.has(i) && !ub.has(j)) { ua.add(i); ub.add(j); l.push([i, j]); }
    // Çok satırlı kod (siparişin kalemleri, kişinin izinleri) bir bütün olarak değişir: satırlarının çoğu aynı yeni koda gitmiyorsa rastlantıdır
    const git = new Map(), kod = ([i, j]) => K.filter(k => !eq(i, j, k)).map(k => [k, val(A, 'a', i, k), val(B, 'b', j, k)])[0] || [-1, null, null]; l.forEach(q => { const z = kod(q).join('\u0001'); git.set(z, (git.get(z) || 0) + 1); });
    for (let q = l.length - 1; q >= 0; q--) { const [k, x, y] = kod(l[q]); if (k < 0) { l.splice(q, 1); continue; } if (x == null || y == null) continue; const f = freq.get(k); if (git.get([k, x, y].join('\u0001')) < 0.5 * Math.max(f[0].get(x) || 1, f[1].get(y) || 1)) l.splice(q, 1); }
    if (l.length) { cift.push(...l.sort((x, y) => x[0] - y[0])); by = c; break; }
  }
  if (!cift.length) return null;
  const degisen = K.filter(k => cift.some(([i, j]) => !eq(i, j, k))), adet = k => cift.filter(([i, j]) => !eq(i, j, k)).length, cols = degisen.sort((x, y) => adet(y) - adet(x)).filter((k, n, l) => adet(k) >= 0.2 * adet(l[0])); if (!cols.length) return null;
  const blank = cift.some(([i, j]) => cols.some(k => (val(A, 'a', i, k) == null) !== (val(B, 'b', j, k) == null))), oz = P.map((p, k) => k).filter(k => k !== by && !cols.includes(k) && !col(k).day && col(k).type === 'text' && !timed(A, P[k].a) && !KEY_NAME.test(name(k)) && words(name(k)).some(w => isWord(OWN_NAME, w))),
    // Örnek, kaydın kendi adıyla verilir (Makine Adı, Konu); adları tutturan sütun teknisyen ya da talebi açan olabilir
    etiket = words(name(by)).some(w => isWord(OWN_NAME, w)) ? by : oz.find(k => A.rows[cift[0][0]][P[k].a] != null) ?? by, ex = String(A.rows[cift[0][0]][P[etiket].a]).trim().replace(/\s+/g, ' ');
  // Öneri: değişen anahtar sütunu yerine ad (gerekirse sabit kalan bir sütunla). Yalnız bütün çiftleri eşliyor, bugün eşlenen hiçbir satırı ve başka hiçbir kalkanı, ekleneni oynatmıyorsa söylenir
  const m1 = matesOf(A, d), hedef = m1.slice(); cift.forEach(([i, j]) => { hedef[i] = j; });
  const ozu = [...new Set([...K.filter(k => !cols.includes(k)), by])], ek = rest.filter(k => k !== by && pay(k) >= 0.9 && col(k).blank === 0 && (col(k).type !== 'number' || (col(k).integer && KEY_NAME.test(name(k)))) && !timed(A, P[k].a) || (k !== by && col(k).type === 'date' && !kal.get(k) && col(k).distinct >= 0.3 * A.rows.length)).sort((x, y) => col(y).distinct - col(x).distinct).slice(0, 4);
  const better = [ozu, ...ek.map(k => [...ozu, k])].find(ks => ks.length < 5 && isUniqueKey(A, ks.map(k => P[k].a)) && isUniqueKey(B, ks.map(k => P[k].b)) && matesBy(A, B, map, ks, o).every((j, i) => j === hedef[i])) || null;
  return { n: cift.length, pairs: cift, by, cols, blank, ex, better };
}
/**
 * Ayara göre tablo (side: 0 eski, 1 yeni). Ayardaki başlık satırı başka ayın dosyasında kaymış olabilir (üstte bir satır fazla): ayarın sütun adları kendiliğinden bulunan
 * başlıkta ya da ilk 60 satırdan birinde daha çok tutuyorsa o satır kullanılır.
 */
export function tableFor(raw, settings, side, pct) {
  const h = side ? settings.headerB : settings.headerA, T = toTable(raw, { headerRow: h, pct, subData: settings.subData }), ad = settings.pairsAuto || !settings.pairs ? null : new Set(settings.pairs.map(p => norm(p[side])));
  if (!ad || !ad.size || !(Number.isInteger(h) || settings.source === 'file')) return T; const n = l => l.filter(x => ad.has(norm(x))).length, tut = X => n(X.columns.map(c => c.name)); let en = T, k = tut(T); if (k === ad.size) return T;
  const O = toTable(raw, { pct, subData: settings.subData }); if (tut(O) > k) { en = O; k = tut(O); }
  for (let i = 0; i < Math.min(60, raw.length) && k < ad.size; i++) if (raw[i] && n([...new Set(raw[i].filter(v => !isBlank(v)))]) > k) { const X = toTable(raw, { headerRow: i, pct, subData: settings.subData }); if (tut(X) > k) { en = X; k = tut(X); } }
  return en;
}
/**
 * Ayar bu iki dosyanın mı? Ekranda bir ayara dokunulunca o anki sütun eşleştirmesi de ayara girer; başka rapor açılınca taşınırsa hiçbir sütun eşleşmez ve "fark yok" denirdi.
 * Kullanıcının dokunmadığı eşleştirme, anahtar ve ölçü (pairsAuto, keyAuto, measureAuto) hiç kullanılmaz. Elle ya da ayar dosyasıyla gelen eşleştirmenin çoğu bu dosyalarda yoksa
 * hepsi bırakılır, anahtarın bir sütunu yoksa anahtar yeniden aranır (yarım anahtar yanlış eşler); dropped: 'all' | 'key', notta yazar.
 */
function fitSettings(A, B, s) {
  const o = { ...s, dropped: null }, var_ = (T, n) => T.columns.some(c => norm(c.name) === norm(n)); if (o.pairsAuto) delete o.pairs; if (o.measureAuto) { delete o.measure; delete o.measureKind; }
  if (o.pairs && o.pairs.length && o.pairs.filter(p => var_(A, p[0]) && var_(B, p[1])).length < 0.5 * o.pairs.length) { for (const k of ['pairs', 'key', 'measure', 'measureKind', 'dim', 'filter']) delete o[k]; o.dropped = 'all'; }
  if (o.key && !o.keyAuto && !o.key.every(n => var_(A, n) && (!o.pairs || o.pairs.some(p => norm(p[0]) === norm(n) && var_(B, p[1]))))) { delete o.key; o.dropped = 'key'; }
  if (o.measure != null && !var_(A, o.measure)) { delete o.measure; delete o.measureKind; } if (o.dim != null && !var_(A, o.dim)) delete o.dim;
  return o;
}
export function compare(rawA, rawB, settings = {}, meta = {}) {
  const A = tableFor(rawA, settings, 0, meta.pctA), B = tableFor(rawB, settings, 1, meta.pctB);
  // Bölge satırları iki dosyada da tanınırsa çıkar; yalnız birinde tanınırsa (toplam tutmuyorsa) satır kıyasta kalır ki fark görünsün
  { const pa = parentRows(A), pb = parentRows(B); if (pa && pb) { dropRows(A, pa); dropRows(B, pb); } }
  settings = fitSettings(A, B, settings); const auto = mapColumns(A, B);
  const map = settings.pairs ? applyPairs(A, B, settings.pairs, auto, settings.source) : auto, months = meta.series ? [] : monthPairs(A, B, map);   // meta.series: Aylar ekranı
  const styleAsk = resolveStyles(A, B, map, settings.styles);
  const dates = dateIssues(A, B, map);
  // meta.keys: kullanıcının aynı başlıklı raporlarda elle seçtiği anahtarlar [[başlık imzası, [sütun adları]]]; bütün sütunları eşliyse kullanılır
  const kept = meta.keys && meta.keys.length ? (meta.keys.find(x => x[0] === headSig(A)) || [])[1] : null, last = kept && namesToKey(A, map, kept, 'remembered');
  const key = settings.key && !settings.keyAuto ? namesToKey(A, map, settings.key, settings.keyFrom === 'file' ? 'saved' : settings.source) : last && last.cols.length === kept.length ? last : guessKey(A, B, map, meta.series);
  const tol = settings.tol || 0, ci = !!settings.ci, zeros = !!settings.zeros;
  const farkla = () => diffTables(A, B, map, { key: key.cols, tol, ci, zeros, skip: sequencePairs(A, B, map) }); let d = farkla();
  const ok = [rawA.okuma, rawB.okuma], tA = unreadTwins(A, 'a', B, map, key.cols, d.removed, ok[1], { ci, zeros }), tB = unreadTwins(B, 'b', A, map, key.cols, d.added, ok[0], { ci, zeros });
  if (tA.length || tB.length) { cutRows(A, tA); cutRows(B, tB); d = farkla(); }
  const okuma = { a: ok[0] || null, b: ok[1] || null, twinA: tA.length, twinB: tB.length };
  const kinds = measureKinds(A, B, map), isNum = k => k >= 0 && A.columns[map.pairs[k].a].type === 'number' && kinds.has(k);   // bir dosyada sayı, ötekinde metin olan sütun izlenmez
  let measure = settings.measure != null ? map.pairs.findIndex(p => norm(A.columns[p.a].name) === norm(settings.measure)) : defaultMeasure(A, map, key.cols, d, kinds);
  // Toplanan sütun yoksa değişen birim fiyat/oran izlenir (toplanmadan); türü anlaşılmayan sütun varsa kullanıcıya sorulur
  const movedK = f => map.pairs.map((p, k) => k).find(k => !key.cols.includes(k) && kinds.has(k) && f(kinds.get(k), k) && d.changed.some(m => m.cells.includes(k)));
  const ask = settings.measure == null && measure == null ? movedK((x, k) => x.kind == null && !notAdditive(A.columns[map.pairs[k].a].name) && !A.columns[map.pairs[k].a].flag) : null;
  if (measure == null && settings.measure == null) measure = movedK((x, k) => x.kind === 'unit') ?? null;
  const track = isNum(measure ?? -1) ? { k: measure, ...kinds.get(measure), ...(settings.measureKind === 'sum' || settings.measureKind === 'unit' ? { kind: settings.measureKind, why: 'user' } : {}) } : null;
  if (track && !track.kind) Object.assign(track, { kind: 'sum', why: 'picked' });   // kullanıcı türü belirsiz sütunu kendisi seçtiyse toplamı gösterilir
  const unit = track && track.kind === 'unit' ? unitStats(A, B, map, d, measure) : null;
  const dim = settings.dim != null ? map.pairs.findIndex(p => norm(A.columns[p.a].name) === norm(settings.dim)) : null;
  const br = measure != null && measure >= 0 && !unit ? bridge(A, B, map, d, measure, dim != null && dim >= 0 ? dim : null) : null;
  // Yalnız değer benzerliğiyle tahmin edilmiş eşleşme (ör. "Tutar" ↔ "Maaş") iki dosyayı ilişkili kılmaz.
  // Kullanıcı ayara dokunduysa (eşleştirmeyi elle onayladıysa) durdurulmaz.
  const blocked = !settings.pairs && !map.pairs.some(p => p.how !== 'similar') ? 'noCommon' : null;
  const res = { A, B, map, key, diff: d, bridge: br, track, unit, pv: br && track ? priceVolume(A, B, map, d, kinds, measure) : null, fxLoss: formulaLoss(A, B, map, d, meta.fxA, meta.fxB), askKind: ask ?? null, opts: { tol, ci, zeros }, blocked, styleAsk, zeroKeys: zeros ? [] : zeroKeyPairs(A, B, map, d, key.cols), spellKeys: spellKeyPairs(A, B, map, d, key.cols), okuma, dates, keyShown: keyShown(A, B, map, d, key), keyRival: keyRival(A, B, map, d, key.rivals), keyBetter: blocked ? null : keyBetter(A, B, map, d, key, { ci, zeros }), sameName: null, setDrop: settings.dropped, months };
  // Fark yalnız yazımdaysa (00123 ile 123, 1 013 ile 1013) onun kendi notu ve düğmesi vardır, ikinci kez söylenmez
  if (!blocked && !res.keyBetter) { const x = sameRows(A, B, map, d, key, { ci, zeros }); if (x && res.zeroKeys.length + res.spellKeys.length < x.n / 2) res.sameName = x; }
  res.moves = splitMoved(A, B, map, key.cols, d); return res;
}
/**
 * Yeri değişen mal (kullanıcı kararı, 28 Aralık 2026): anahtar ürün ya da lot taşıyor, rafı taşımıyorsa eşlenen satırda rafın değişmesi taşımadır. Yalnız yeri değişen satırlar
 * d.changed'den d.moved'a ayrılır; başka bilgisi de değişen satır d.changed'de kalır ve moved: true alır. Dönüş: { cols, n: yeri değişen, also: başka bilgisi de değişen } ya da null.
 * Köprü, ölçü ve anahtar hesapları bitince çağrılır: onlar eşlenen bütün satırları görür.
 */
function splitMoved(A, B, map, key, d) {
  d.moved = []; const name = k => A.columns[map.pairs[k].a].name, disi = map.pairs.map((p, k) => k).filter(k => !key.includes(k)), raf = disi.filter(k => shelfName(name(k)));
  const cols = [...disi.filter(k => isWord(HOUSE_WORD, lastWord(name(k)))), ...raf], degisen = new Set();   // başka deponun rafına geçen malda depo da yer bilgisidir
  if (!raf.length || !key.some(k => stockName(name(k)) || lotName(name(k))) || key.some(k => shelfName(name(k)))) return null;
  const kalan = []; let also = 0;
  // Yalnız yazımı değişen adres ("05-03-02" → "05.03.02") taşıma değildir
  const oz = v => String(v).toLocaleUpperCase('tr').replace(/[^\p{L}\p{N}]/gu, ''), tasindi = (m, c) => { const p = map.pairs[c], x = A.rows[m.a][p.a], y = B.rows[m.b][p.b]; return x != null && y != null && oz(x) !== oz(y); };
  for (const m of d.changed) { const yer = m.cells.some(c => cols.includes(c) && tasindi(m, c)); if (!yer) kalan.push(m); else { m.moved = true; m.cells.forEach(c => { if (cols.includes(c)) degisen.add(c); }); if (m.cells.every(c => cols.includes(c))) d.moved.push(m); else { also++; kalan.push(m); } } }
  d.changed = kalan; const n = d.moved.length + also; return n ? { cols: cols.filter(c => degisen.has(c)), n, also } : null;
}
/** Raporun başlık imzası: sütun adları, sırasız; adlardaki ay ve yıl sayılmaz ("Kasım 2026 Tutar" ile "Aralık 2026 Tutar" aynı rapordur). */
export const headSig = T => T.columns.map(c => periodless(c.name) || norm(c.name)).sort().join('|');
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
  return { cols, unique: true, dupA: 0, dupB: 0, overlap: 1, reason: source === 'manual' || source === 'remembered' ? source : 'saved' };
}
/** İki dosya yer değiştirince ayar da döner: eşleştirme ve başlık satırı taraf değiştirir; anahtar, ölçü ve dağılım eski dosyanın adıyla
 *  tutulduğu için eşleşen sütunun öbür dosyadaki adına çevrilir. Eşleştirmesi olmayan ayar (yalnız tolerans gibi) aynı kalır. */
/* ---------------------------------------------------------------- Neden değişti: fiyat mı, miktar mı */

/**
 * İzlenen tutar = miktar × birim fiyat ise değişen satırlardaki farkı ikiye böler (V1.1, K55).
 * Miktar etkisi = (yeni miktar − eski miktar) × eski fiyat; fiyat etkisi = (yeni fiyat − eski fiyat) × yeni miktar. İkisinin toplamı
 * tam olarak yeni − eski çarpımdır; tutardaki yuvarlama ya da elle düzeltme farkı "diğer"de kalır. Yeni ve kalkan satırlar girmez.
 */
export function priceVolume(A, B, map, d, kinds, k) {
  const t = (kinds.products || []).find(x => x.z === k); if (!t) return null;
  const val = (T, side, i, c) => parseNumber(T.rows[i][map.pairs[c][side]], T.columns[map.pairs[c][side]].style);
  let price = 0, volume = 0, other = 0, rows = 0;
  d.changed.forEach(m => {
    const z0 = val(A, 'a', m.a, k) ?? 0, z1 = val(B, 'b', m.b, k) ?? 0; if (numSame(z0, z1, d.tol || 0)) return; rows++;
    const [q0, u0, q1, u1] = [val(A, 'a', m.a, t.q), val(A, 'a', m.a, t.u), val(B, 'b', m.b, t.q), val(B, 'b', m.b, t.u)];
    if ([q0, u0, q1, u1].some(x => x == null)) { other += z1 - z0; return; }
    const v = (q1 - q0) * u0, p = (u1 - u0) * q1; volume += v; price += p; other += z1 - z0 - v - p;
  });
  return rows ? { price, volume, other, rows, q: t.q, u: t.u, ex: t.ex } : null;
}

/* ---------------------------------------------------------------- Formül yerine yazılmış sayı */

/** Eski sürümde formül olan, yeni sürümde elle yazılmış sayı bulunan hücreler. fx: ham satır indisi → formüllü sütun indisleri.
 *  Formüllerin neredeyse hepsi gittiyse dosya "değer olarak" kaydedilmiştir; tek tek hata sayılmaz (all). */
export function formulaLoss(A, B, map, d, fxA, fxB) {
  if (!fxA || !fxB) return null; const cells = []; let had = 0, n = 0;
  const has = (fx, r, c) => { const l = fx[r]; return !!l && l.includes(c); };
  [...d.changed, ...d.unchanged].sort((x, y) => x.b - y.b).forEach(m => map.pairs.forEach((p, k) => {
    if (!has(fxA, A.rowNo[m.a] - 1, A.columns[p.a].src)) return; had++; const v = B.rows[m.b][p.b];
    if (typeof v !== 'number' || has(fxB, B.rowNo[m.b] - 1, B.columns[p.b].src)) return; n++; if (cells.length < 50) cells.push({ row: B.rowNo[m.b], k });
  }));
  return n ? { n, had, cells, all: had >= 5 && n >= 0.9 * had } : null;
}

/* ---------------------------------------------------------------- Bütün sayfalar */

/** İki kitabın sayfa eşleri: önce aynı ad, sonra yılı/ayı farklı aynı ad ("Şubat 2026" ↔ "Mart 2026"). Gizli sayfalar girmez. */
export function sheetPairs(wa, wb) {
  const a = wa.sheets.filter(s => !s.hidden), b = wb.sheets.filter(s => !s.hidden), used = new Set(), pairs = [];
  a.forEach(s => { const x = b.find(y => !used.has(y) && norm(y.name) === norm(s.name)); if (x) { used.add(x); pairs.push([s, x]); } });
  const one = (l, k) => l.filter(s => periodless(s.name.replace(/_/g, ' '), true) === k).length === 1;
  a.forEach(s => { if (pairs.some(p => p[0] === s)) return; const k = periodless(s.name.replace(/_/g, ' '), true); if (!k || !one(a, k) || !one(b, k)) return; const x = b.find(y => !used.has(y) && periodless(y.name.replace(/_/g, ' '), true) === k); if (x) { used.add(x); pairs.push([s, x]); } });
  return { pairs: pairs.sort((x, y) => a.indexOf(x[0]) - a.indexOf(y[0])), onlyA: a.filter(s => !pairs.some(p => p[0] === s)).map(s => s.name), onlyB: b.filter(s => !used.has(s)).map(s => s.name) };
}
/** Bir sayfa eşinin tek satırlık sonucu. Karşılaştırılamayan sayfa (ortak sütun yok, boş) sessizce "aynı" sayılmaz: ok false. */
export function sheetRow(name, nameB, res) {
  if (!res || res.blocked || (!res.A.rows.length && !res.B.rows.length)) return { name, nameB, ok: false };
  const d = res.diff, b = res.bridge;
  return { name, nameB, ok: true, changed: d.changed.length + d.moved.length, added: d.added.length, removed: d.removed.length, measure: b ? res.B.columns[res.map.pairs[b.measure].b].name : null, delta: b ? b.delta : null, oldTotal: b ? b.oldTotal : null, cols: res.map.removed.length + res.map.added.length };
}

/* ---------------------------------------------------------------- Filtre */

/** Ayar dosyasından ya da ekrandan gelen filtre: { field: 'diff'|'old'|'new', min, max, pct, dir: 'all'|'up'|'down' }. Boş filtre null döner. */
export function cleanFilter(f) {
  if (!f || typeof f !== 'object') return null;
  const num = v => (v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v)) ? Number(v) : null), pct = num(f.pct);
  const o = { field: ['old', 'new'].includes(f.field) ? f.field : 'diff', min: num(f.min), max: num(f.max), pct: pct > 0 ? pct : null, dir: ['up', 'down'].includes(f.dir) ? f.dir : 'all' };
  return o.min == null && o.max == null && o.pct == null && o.dir === 'all' ? null : o;
}
/**
 * İzlenen sütuna göre satır filtresi. Özet ve köprü bundan etkilenmez (hep tüm dosya); yalnız liste daralır.
 * Fark işaretsiz büyüklüktür, yönü dir söyler. Yüzde sütununda sınırlar puandır ve % ölçütü uygulanmaz. Eklenen satırın eski, kalkanın yeni
 * değeri yoktur: "eski değer" ölçütü eklenende, "yeni değer" kalkanda tutmaz; % ölçütü ikisinde de aranmaz.
 * share: geçen satırların toplam harekete (artış ve azalışların mutlak toplamı) oranı; toplanmayan sütunda null.
 */
export function rowFilter(res, raw) {
  const f = res.track && !res.blocked ? cleanFilter(raw) : null, d = res.diff, total = d.changed.length + d.moved.length + d.added.length + d.removed.length;
  if (!f) return { active: false, changed: () => true, added: () => true, removed: () => true, shown: total, total, share: null };
  const { A, B, map } = res, p = map.pairs[res.track.k], ca = A.columns[p.a], cb = B.columns[p.b], pts = isPctPair(A, B, p), k = pts ? 100 : 1;
  const va = i => parseNumber(A.rows[i][p.a], ca.style), vb = i => parseNumber(B.rows[i][p.b], cb.style), eps = v => 1e-9 * Math.max(1, Math.abs(v));
  const move = (x, y) => (y ?? 0) - (x ?? 0);
  const pass = (x, y, both) => {
    const m = move(x, y), v = f.field === 'diff' ? Math.abs(m) : f.field === 'old' ? x : y;
    if (f.min != null || f.max != null) { if (v == null) return false; const w = v * k; if (f.min != null && w < f.min - eps(f.min)) return false; if (f.max != null && w > f.max + eps(f.max)) return false; }
    if (f.dir === 'up' && !(m > 0) || f.dir === 'down' && !(m < 0)) return false;
    if (f.pct != null && both && !pts) { if (!m) return false; if (x && Math.abs(m / x) * 100 < f.pct - 1e-9) return false; }   // sıfırdan artışın yüzdesi yoktur: elenmez
    return true;
  };
  const out = { active: true, filter: f, changed: m => pass(va(m.a), vb(m.b), true), added: i => pass(null, vb(i), false), removed: i => pass(va(i), null, false), shown: 0, total, share: null };
  let part = 0, all = 0; const add = (ok, m) => { const w = Math.abs(m); all += w; if (ok) { out.shown++; part += w; } };
  [...d.changed, ...d.moved].forEach(m => add(out.changed(m), move(va(m.a), vb(m.b)))); d.added.forEach(i => add(out.added(i), move(null, vb(i)))); d.removed.forEach(i => add(out.removed(i), move(va(i), null)));
  if (res.track.kind === 'sum' && all) out.share = part / all;
  return out;
}
export function swapSettings(s = {}) {
  const out = { ...s }, to = new Map((s.pairs || []).map(([a, b]) => [norm(a), b])), nb = n => (n != null && to.has(norm(n)) ? to.get(norm(n)) : n);
  if (s.pairs) out.pairs = s.pairs.map(([a, b]) => [b, a]);
  if (s.key) out.key = s.key.map(nb);
  if (s.measure != null) out.measure = nb(s.measure);
  if (s.dim != null) out.dim = nb(s.dim);
  if (s.filter) out.filter = { ...s.filter, field: { old: 'new', new: 'old' }[s.filter.field] || s.filter.field, dir: { up: 'down', down: 'up' }[s.filter.dir] || s.filter.dir };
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
