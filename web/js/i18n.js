// Kıyas · arayüz ve sonuç metinleri (TR/EN). Web ve MCP aynı cümleleri kullanır.

export const LANGS = ['tr', 'en'];
const D = {
  tr: {
    'doc.title': 'Kıyas · Aynı raporun iki sürümünü karşılaştırın', 'doc.desc': 'İki Excel ya da CSV dosyasını satırları anahtara göre eşleştirerek karşılaştırın; toplam farkının hangi satırlardan geldiğini görün. Ücretsiz, kurulumsuz; dosyanız tarayıcınızdan çıkmaz.',
    'brand.lead': 'Aynı raporun iki sürümünü satırları anahtara göre eşleştirerek karşılaştırır ve "toplam neden tutmuyor?" sorusunu tek cümleyle cevaplar. Dosyaların bu sayfadan çıkmaz; karşılaştırma tarayıcında yapılır.',
    'lang.switch': 'English', 'lang.title': 'Switch to English', 'foot.source': 'Kaynak kod', 'foot.mcp': 'Claude ile kullan (MCP)',
    'side.a': 'Eski sürüm', 'side.b': 'Yeni sürüm', 'side.aSub': 'önce', 'side.bSub': 'sonra',
    'drop.hint': 'Excel (xlsx) ya da CSV dosyasını bırak veya seç', 'drop.pick': 'Dosya seç', 'drop.busy': 'Okunuyor…', 'drop.sheet': 'Sayfa',
    'sample.badge': 'Örnek: {a} ve {b} (sentetik veri)', 'sample.reset': 'Örneğe dön',
    'sum.title': 'Özet',
    'sum.delta': '{m} toplamı {o} → {n} ({d}, {p}).', 'sum.same': '{m} toplamı değişmedi: {o}.',
    'sum.parts': 'Farkın kaynakları: {parts}.', 'sum.added': '{n} yeni satır {v}', 'sum.changed': '{n} satırda değişiklik {v}', 'sum.removed': '{n} satır kalktı {v}',
    'sum.noMeasure': '{c} satır değişti, {a} satır eklendi, {r} satır kalktı.',
    'sum.rows': '{o} satır → {n} satır', 'sum.noChange': 'İki sürüm aynı: anahtara göre eklenen, kalkan ya da değişen satır yok.',
    'chip.added': 'Eklenen', 'chip.removed': 'Kalkan', 'chip.changed': 'Değişen', 'chip.same': 'Aynı',
    'key.title': 'Anahtar', 'key.lead': 'Satırları eşleştiren sütun(lar). Önerilen: {cols}.',
    'key.single': '"{cols}" iki dosyada da her satırda farklı.', 'key.combo': '{cols} birlikte her satırı benzersiz kılıyor.',
    'key.notUnique': 'Hiçbir sütun kombinasyonu satırları benzersiz kılmıyor; "{cols}" ile eşleştirildi. Eski dosyada {a}, yeni dosyada {b} yinelenen anahtar var; bunlar sırayla eşlendi.',
    'key.none': 'Anahtar olabilecek sütun bulunamadı. Aşağıdan seç.', 'key.saved': 'Kaydedilmiş ayardan.', 'key.lowOverlap': 'Dikkat: anahtar değerlerinin yalnız %{p}\'i iki dosyada ortak. Yanlış anahtar seçilmiş olabilir.',
    'set.title': 'Karşılaştırma ayarı', 'set.pairs': 'Sütun eşleştirme', 'set.colA': 'Eski sürümde', 'set.colB': 'Yeni sürümde', 'set.none': '— eşleşmesin —',
    'set.how.name': 'aynı ad', 'set.how.similar': 'benzer ({s})', 'set.how.saved': 'ayardan', 'set.how.manual': 'elle',
    'set.onlyA': 'Yalnız eski sürümde olan sütunlar: {names}', 'set.onlyB': 'Yalnız yeni sürümde olan sütunlar: {names}',
    'set.measure': 'Toplamı izlenecek sütun', 'set.dim': 'Farkı şu sütuna göre dağıt', 'set.dimNone': '— dağıtma —', 'set.tol': 'Sayısal tolerans', 'set.tolHint': 'Bu kadarlık fark yok sayılır (yuvarlama).',
    'set.ci': 'Metinde büyük/küçük harfi yok say', 'set.save': 'Ayarı kaydet (.json)', 'set.load': 'Ayar yükle', 'set.loaded': 'Ayar uygulandı: {name}', 'set.bad': 'Bu dosya bir Kıyas ayarı değil.',
    'br.title': 'Toplam köprüsü', 'br.old': 'Eski toplam', 'br.added': 'Yeni satırlar', 'br.changed': 'Değişen satırlar', 'br.removed': 'Kalkan satırlar', 'br.new': 'Yeni toplam',
    'br.dimTitle': 'Farkın en çok geldiği {dim} değerleri', 'br.net': 'Net fark', 'br.blank': '(boş)',
    'tab.changed': 'Değişenler', 'tab.added': 'Eklenenler', 'tab.removed': 'Kalkanlar', 'tabs.label': 'Fark türü',
    'tbl.search': 'Ara', 'tbl.more': '{n} satır daha göster', 'tbl.empty': 'Bu türde satır yok.', 'tbl.cols': 'Değişen sütunlar',
    'ex.btn': 'Farklar Excel\'ini indir', 'ex.done': 'İndirildi: {name}', 'ex.sheet.summary': 'Özet', 'ex.old': 'eski', 'ex.new': 'yeni', 'ex.diff': 'fark',
    'ex.k.file': 'Dosya', 'ex.k.key': 'Anahtar', 'ex.k.rows': 'Satır', 'ex.k.measure': 'İzlenen sütun', 'ex.k.date': 'Tarih', 'ex.note': 'Kıyas ile üretildi (kiyas.ysfdurak.com). Değişen hücreler sarı, yeni satırlar yeşil, kalkan satırlar kırmızı.',
    'n.tooLarge': 'Dosya çok büyük|{name} sınırı aşıyor (200 MB ya da 8 milyon dolu hücre).', 'n.xls': 'Eski Excel biçimi|{name} eski .xls biçiminde. Excel\'de Dosya › Farklı Kaydet › Excel Çalışma Kitabı (.xlsx) ile kaydedip tekrar dene.',
    'n.protected': 'Dosya şifreli ya da korumalı|{name} açılamadı. Korumayı kaldırıp tekrar dene.', 'n.notTable': 'Tablo bulunamadı|{name} bir Excel ya da CSV dosyası gibi görünmüyor.',
    'n.totals': 'Toplam satırı ayrıldı|"Toplam" ile başlayan {n} satır karşılaştırmaya alınmadı.', 'n.header': 'Başlık satırı|Eski sürümde {a}. satır, yeni sürümde {b}. satır başlık olarak alındı.',
    'n.dupKeys': 'Yinelenen anahtar|Aynı anahtarlı satırlar sırayla eşlendi; sonuçları kontrol et.',
    'foot.privacy': 'Gizlilik: dosyaların ve sonuçlar hiçbir yere gönderilmez; çerez, analitik ve dış yazı tipi yok. Tarayıcında yalnızca dil seçimin saklanır.',
    'foot.text': 'Kıyas · Yusuf Durak · PolyForm Shield 1.0.0 lisansı ile ücretsiz'
  },
  en: {
    'doc.title': 'Kiyas · Compare two versions of the same report', 'doc.desc': 'Compare two Excel or CSV files by matching rows on a key, and see which rows the change in the total comes from. Free, no install; your files never leave your browser.',
    'brand.lead': 'Compares two versions of the same report by matching rows on a key, and answers "why doesn\'t the total match?" in one sentence. Your files stay on this page; the comparison runs in your browser.',
    'lang.switch': 'Türkçe', 'lang.title': 'Türkçeye geç', 'foot.source': 'Source code', 'foot.mcp': 'Use with Claude (MCP)',
    'side.a': 'Old version', 'side.b': 'New version', 'side.aSub': 'before', 'side.bSub': 'after',
    'drop.hint': 'Drop or pick an Excel (xlsx) or CSV file', 'drop.pick': 'Choose file', 'drop.busy': 'Reading…', 'drop.sheet': 'Sheet',
    'sample.badge': 'Sample: {a} and {b} (synthetic data)', 'sample.reset': 'Back to sample',
    'sum.title': 'Summary',
    'sum.delta': '{m} total {o} → {n} ({d}, {p}).', 'sum.same': '{m} total unchanged: {o}.',
    'sum.parts': 'Where the change comes from: {parts}.', 'sum.added': '{n} new rows {v}', 'sum.changed': 'changes in {n} rows {v}', 'sum.removed': '{n} rows removed {v}',
    'sum.noMeasure': '{c} rows changed, {a} rows added, {r} rows removed.',
    'sum.rows': '{o} rows → {n} rows', 'sum.noChange': 'The two versions are the same: no rows added, removed or changed by key.',
    'chip.added': 'Added', 'chip.removed': 'Removed', 'chip.changed': 'Changed', 'chip.same': 'Same',
    'key.title': 'Key', 'key.lead': 'The column(s) that match rows. Suggested: {cols}.',
    'key.single': '"{cols}" differs on every row in both files.', 'key.combo': '{cols} together make every row unique.',
    'key.notUnique': 'No column combination makes rows unique; matched on "{cols}". The old file has {a} and the new file {b} duplicate keys; they were matched in order.',
    'key.none': 'No column looks like a key. Choose one below.', 'key.saved': 'From the saved settings.', 'key.lowOverlap': 'Warning: only {p}% of key values appear in both files. The key may be wrong.',
    'set.title': 'Comparison settings', 'set.pairs': 'Column matching', 'set.colA': 'In the old version', 'set.colB': 'In the new version', 'set.none': '— no match —',
    'set.how.name': 'same name', 'set.how.similar': 'similar ({s})', 'set.how.saved': 'from settings', 'set.how.manual': 'manual',
    'set.onlyA': 'Columns only in the old version: {names}', 'set.onlyB': 'Columns only in the new version: {names}',
    'set.measure': 'Column whose total to track', 'set.dim': 'Break the change down by', 'set.dimNone': '— no breakdown —', 'set.tol': 'Numeric tolerance', 'set.tolHint': 'Differences up to this are ignored (rounding).',
    'set.ci': 'Ignore upper/lower case in text', 'set.save': 'Save settings (.json)', 'set.load': 'Load settings', 'set.loaded': 'Settings applied: {name}', 'set.bad': 'This file is not a Kiyas settings file.',
    'br.title': 'Total bridge', 'br.old': 'Old total', 'br.added': 'New rows', 'br.changed': 'Changed rows', 'br.removed': 'Removed rows', 'br.new': 'New total',
    'br.dimTitle': '{dim} values driving the change', 'br.net': 'Net change', 'br.blank': '(blank)',
    'tab.changed': 'Changed', 'tab.added': 'Added', 'tab.removed': 'Removed', 'tabs.label': 'Change type',
    'tbl.search': 'Search', 'tbl.more': 'Show {n} more rows', 'tbl.empty': 'No rows of this type.', 'tbl.cols': 'Changed columns',
    'ex.btn': 'Download the differences (Excel)', 'ex.done': 'Downloaded: {name}', 'ex.sheet.summary': 'Summary', 'ex.old': 'old', 'ex.new': 'new', 'ex.diff': 'change',
    'ex.k.file': 'File', 'ex.k.key': 'Key', 'ex.k.rows': 'Rows', 'ex.k.measure': 'Tracked column', 'ex.k.date': 'Date', 'ex.note': 'Generated with Kiyas (kiyas.ysfdurak.com). Changed cells are yellow, new rows green, removed rows red.',
    'n.tooLarge': 'File too large|{name} exceeds the limit (200 MB or 8 million filled cells).', 'n.xls': 'Old Excel format|{name} is an old .xls file. In Excel use File › Save As › Excel Workbook (.xlsx) and try again.',
    'n.protected': 'File is encrypted or protected|{name} could not be opened. Remove the protection and try again.', 'n.notTable': 'No table found|{name} does not look like an Excel or CSV file.',
    'n.totals': 'Total row set aside|{n} rows starting with "Total" were not compared.', 'n.header': 'Header row|Row {a} of the old version and row {b} of the new version were used as headers.',
    'n.dupKeys': 'Duplicate keys|Rows with the same key were matched in order; check the results.',
    'foot.privacy': 'Privacy: your files and results are never sent anywhere; no cookies, analytics or external fonts. Only your language choice is stored in your browser.',
    'foot.text': 'Kiyas · Yusuf Durak · free under the PolyForm Shield 1.0.0 licence'
  }
};
export function makeT(lang) {
  const d = D[lang] || D.tr;
  return (k, p) => { let s = d[k] ?? D.tr[k] ?? k; return p ? s.replace(/\{(\w+)\}/g, (m, x) => (p[x] == null ? m : String(p[x]))) : s; };
}
export const DICT = D;

/** Sayı biçimi: TR 1.234.567,89 · EN 1,234,567.89; en fazla 2 ondalık. */
export function fmt(lang, x, signed = false) {
  if (x == null || !Number.isFinite(x)) return '';
  const s = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'tr-TR', { maximumFractionDigits: 2 }).format(Math.abs(x));
  return (x < 0 ? '−' : signed && x > 0 ? '+' : '') + s;
}
const pct = (lang, x) => {
  if (x == null || !Number.isFinite(x)) return '';
  const v = Math.abs(x * 100), n = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'tr-TR', v < 0.1 && v > 0 ? { maximumSignificantDigits: 1 } : { maximumFractionDigits: 1 }).format(v), sign = x > 0 ? '+' : x < 0 ? '−' : '';
  return lang === 'en' ? `${sign}${n}%` : `${sign}%${n}`;   // Türkçede yüzde işareti önce: +%9,9
};

/** Sonucun tek cümlelik özeti (web başlığı, Excel Özet sayfası ve MCP aynı cümleyi kullanır). */
export function summaryText(t, lang, res) {
  const { diff: d, bridge: b, A, map } = res;
  if (!d.changed.length && !d.added.length && !d.removed.length) return t('sum.noChange');
  if (!b) return t('sum.noMeasure', { c: d.changed.length, a: d.added.length, r: d.removed.length });
  const m = A.columns[map.pairs[b.measure].a].name;
  const head = Math.abs(b.delta) < 1e-9 ? t('sum.same', { m, o: fmt(lang, b.oldTotal) })
    : t('sum.delta', { m, o: fmt(lang, b.oldTotal), n: fmt(lang, b.newTotal), d: fmt(lang, b.delta, true), p: b.oldTotal ? pct(lang, b.delta / Math.abs(b.oldTotal)) : '—' });
  const parts = [];
  if (b.counts.added) parts.push(t('sum.added', { n: b.counts.added, v: fmt(lang, b.added, true) }));
  if (b.counts.changed) parts.push(t('sum.changed', { n: b.counts.changed, v: fmt(lang, b.changed, true) }));
  if (b.counts.removed) parts.push(t('sum.removed', { n: b.counts.removed, v: fmt(lang, -b.removed, true) }));
  return parts.length ? `${head} ${t('sum.parts', { parts: parts.join(' · ') })}` : head;
}
export function keyText(t, res) {
  const { key, A, map } = res, cols = key.cols.map(k => A.columns[map.pairs[k].a].name).join(' + ');
  const s = key.reason === 'none' ? t('key.none') : key.reason === 'saved' ? t('key.saved') : t('key.' + key.reason, { cols, a: key.dupA, b: key.dupB });
  return key.reason !== 'none' && key.overlap < 0.3 ? `${s} ${t('key.lowOverlap', { p: Math.round(key.overlap * 100) })}` : s;
}
export function noteText(t, code, args = {}) { const [title, text] = t('n.' + code, args).split('|'); return { title, text: text || '' }; }
