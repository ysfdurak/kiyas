// Kıyas · aylar kipinin metinleri (TR/EN). Ayrı dosya: yalnız bu kip açılınca yüklenir. Anahtarlar ortak sözlüğe (i18n.js) eklenir.
import { DICT, fmt } from './i18n.js';
import { periodOf } from './sicrama.js';

export const AYLAR = {
  tr: {
    'mo.lead': 'Aynı raporun her ayını ekle. Kıyas her kalemi kendi geçmişiyle karşılaştırır ve seyrinden kopanları gösterir. En az 4 ay gerekir; ay sayfaları olan tek kitap da olur.',
    'mo.pick': 'Ayların dosyalarını seç', 'mo.add': 'Ay ekle', 'mo.sample': 'Örnek veri: 6 ay (sentetik)', 'mo.reset': 'Örneğe dön', 'mo.up': '{p} bir öne', 'mo.del': '{p} çıkar',
    'mo.order': 'Ay sırası dosya adlarından anlaşılamadı; sıra seçtiğin gibi. Yanlışsa oklarla düzelt.', 'mo.wrap': 'Dosya adlarında yıl yok; aylar yıl sonunu geçiyor sayıldı (Aralık, sonra Ocak). Yanlışsa ilk ayı değiştir ya da ada yılı ekle.', 'mo.calendar': 'Dosya adlarında yıl yok; {p} ilk ay sayıldı. Yanlışsa ilk ayı değiştir ya da ada yılı ekle.', 'mo.first': 'İlk ay', 'mo.gaps': 'Arada eksik ay var; iki dosya arasındaki değişim tek adım sayıldı.', 'mo.busy': 'Hesaplanıyor…',
    'mo.few': 'Sıçrama için en az 4 ay gerekir, şu an {n} var. 3 ayda yalnız iki değişim olur; bir kalemin olağanı buna bakılarak söylenemez.', 'mo.fail': '{name} okunamadı.', 'mo.skip': '{name}: {n} satırın alan sayısı başlıkla tutmuyor, alınmadı (ilk örnek: satır {r}). O dönemde eksik görünen kalemlerin nedeni bu olabilir.', 'mo.headMore': '{name}: {x} satırı başlığın devamı sayıldı, veri olarak alınmadı.', 'mo.numBad': '{name}: "{col}" sütununda {n} hücre sayı olarak okunamadı (örnek: "{ex}"), hesaba girmedi.', 'mo.missing': 'Şu dosyalarda anahtar ya da izlenen sütun bulunamadı, hesaba girmedi: {names}.',
    'mo.bad.noKey': 'Kalemleri tanıyan bir sütun (kod, no, ad) bulunamadı; aylar eşlenemedi.', 'mo.bad.noMeasure': 'İzlenecek sayısal sütun bulunamadı.', 'mo.bad.noCommon': 'Son iki dosyada ortak sütun yok.',
    'mo.head': '{p}: {n} kalem kendi seyrinden koptu.', 'mo.head0': '{p}: seyrinden kopan kalem yok.', 'mo.sub': '{m} · anahtar: {k} · {n} kalem, {a} dönem', 'mo.measure': 'İzlenecek sütun',
    'mo.commonUp': '{p} döneminde kalemlerin çoğu birlikte arttı (ortanca %{v}). Bu ortak artış ayrıldı; listede ondan da fazla sıçrayanlar var.', 'mo.commonDown': '{p} döneminde kalemlerin çoğu birlikte azaldı (ortanca %{v}). Bu ortak azalış ayrıldı; listede ondan farklı davrananlar var.',
    'mo.tag.new': 'Yeni sıçradı', 'mo.tag.stay': 'Sıçradı, orada kaldı', 'mo.tag.back': 'Sıçradı, geri döndü', 'mo.tag.normal': 'Seyrinde', 'mo.tag.fresh': 'Geçmişi kısa', 'mo.tag.gone': 'Son ayda yok', 'mo.tag.unread': 'Ölçülemedi',
    'mo.why.fresh': 'Dörtten az dönemde değeri olan kalemler; olağanı bilinmez.', 'mo.why.gone': 'Önceki dönemlerde olup son dönemde bulunmayan kalemler.', 'mo.why.unread': 'Aynı dönemde yinelenen, eksi ya da çoğu dönemde sıfır olan kalemler.', 'mo.why.normal': 'Değişimi kendi olağanı içinde kalan kalemler; sürekli artanlar ve sık sık sıfır görülenler de buradadır.',
    'mo.jump': 'Olağan değişimi {r}; {p} döneminde {c} ({a} → {b}).', 'mo.range': '{x} ile {y} arası', 'mo.factor': '{f} kat fark: virgül ya da birim hatası olabilir.', 'mo.none': 'Bu grupta kalem yok.', 'mo.more': '{n} kalem daha göster', 'mo.chart': '{k}: {v}',
    'mo.export': 'Listeyi indir (Excel)', 'mo.x.item': 'Kalem', 'mo.x.name': 'Açıklama', 'mo.x.state': 'Durum', 'mo.x.when': 'Dönem', 'mo.x.change': 'Değişim', 'mo.x.usual': 'Olağanı', 'mo.x.sheet1': 'Sıçrayanlar', 'mo.x.sheet2': 'Bütün kalemler', 'mo.x.file': 'kiyas-sicrayanlar.xlsx',
    'mo.rest': 'Seyrinde: {n} · geçmişi kısa: {f} · son ayda yok: {g} · ölçülemedi: {u}.'
  },
  en: {
    'mo.lead': 'Add every month of the same report. Kıyas compares each item with its own history and shows the ones that broke away. At least 4 months are needed; one workbook with a sheet per month also works.',
    'mo.pick': 'Choose the monthly files', 'mo.add': 'Add months', 'mo.sample': 'Sample data: 6 months (synthetic)', 'mo.reset': 'Back to sample', 'mo.up': 'Move {p} earlier', 'mo.del': 'Remove {p}',
    'mo.order': 'The order of the months is not clear from the file names; it is as you chose. Use the arrows if it is wrong.', 'mo.wrap': 'The file names have no year; the months were taken to cross the year end (December, then January). If that is wrong, change the first month or add the year to the names.', 'mo.calendar': 'The file names have no year; {p} was taken as the first month. If that is wrong, change the first month or add the year to the names.', 'mo.first': 'First month', 'mo.gaps': 'Some months are missing; the change between two files counts as one step.', 'mo.busy': 'Calculating…',
    'mo.few': 'At least 4 months are needed to find jumps; there are {n} now. Three months give only two changes, which is not enough to say what is usual for an item.', 'mo.fail': '{name} could not be read.', 'mo.skip': '{name}: {n} rows do not have the same number of fields as the header and were left out (first one: row {r}). Items that look missing in that period may be because of this.', 'mo.skip.one': '{name}: 1 row does not have the same number of fields as the header and was left out (row {r}). An item that looks missing in that period may be because of this.', 'mo.headMore': '{name}: the line {x} was counted as part of the header, not as data.', 'mo.numBad': '{name}: {n} cells in column "{col}" could not be read as numbers (example: "{ex}") and were left out.', 'mo.numBad.one': '{name}: 1 cell in column "{col}" could not be read as a number ("{ex}") and was left out.', 'mo.missing': 'The key or the tracked column was not found in these files, so they were left out: {names}.',
    'mo.bad.noKey': 'No column identifies the items (code, number, name), so the months could not be matched.', 'mo.bad.noMeasure': 'No numeric column to track was found.', 'mo.bad.noCommon': 'The last two files have no column in common.',
    'mo.head': '{p}: {n} items broke away from their usual course.', 'mo.head.one': '{p}: 1 item broke away from its usual course.', 'mo.head0': '{p}: no item broke away from its usual course.', 'mo.sub': '{m} · key: {k} · {n} items, {a} periods', 'mo.measure': 'Column to track',
    'mo.commonUp': 'Most items rose together in {p} (median {v}%). This shared rise was set aside; the list shows items that jumped beyond it.', 'mo.commonDown': 'Most items fell together in {p} (median {v}%). This shared fall was set aside; the list shows items that behaved differently.',
    'mo.tag.new': 'Just jumped', 'mo.tag.stay': 'Jumped and stayed', 'mo.tag.back': 'Jumped and came back', 'mo.tag.normal': 'On course', 'mo.tag.fresh': 'Short history', 'mo.tag.gone': 'Missing in the last month', 'mo.tag.unread': 'Could not be measured',
    'mo.why.fresh': 'Items with a value in fewer than four periods; what is usual for them is unknown.', 'mo.why.gone': 'Items present earlier but not in the last period.', 'mo.why.unread': 'Items repeated within a period, negative, or zero in most periods.', 'mo.why.normal': 'Items whose change stayed within their own usual range; steady risers and items that are often zero are here too.',
    'mo.jump': 'Usual change {r}; {c} in {p} ({a} → {b}).', 'mo.range': 'between {x} and {y}', 'mo.factor': '{f}x difference: this may be a decimal or unit error.', 'mo.none': 'No items in this group.', 'mo.more': 'Show {n} more items', 'mo.more.one': 'Show 1 more item', 'mo.chart': '{k}: {v}',
    'mo.export': 'Download the list (Excel)', 'mo.x.item': 'Item', 'mo.x.name': 'Description', 'mo.x.state': 'Status', 'mo.x.when': 'Period', 'mo.x.change': 'Change', 'mo.x.usual': 'Usual', 'mo.x.sheet1': 'Jumped', 'mo.x.sheet2': 'All items', 'mo.x.file': 'kiyas-jumps.xlsx',
    'mo.rest': 'On course: {n} · short history: {f} · missing in the last month: {g} · could not be measured: {u}.'
  }
};
Object.assign(DICT.tr, AYLAR.tr); Object.assign(DICT.en, AYLAR.en);

export function pctText(lang, x) { const v = Math.abs(x) * 100, s = fmt(lang, v, false, v < 10 ? 1 : 0), g = s === '0' ? '' : x > 0 ? '+' : x < 0 ? '−' : ''; return lang === 'en' ? `${g}${s}%` : `${g}%${s}`; }
/** "Fiyat Şubat 2026.xlsx" → "Şubat 2026"; dönem okunamazsa dosya adı (uzantısız) */
export function periodLabel(lang, name) {
  const p = periodOf(name), bare = String(name).replace(/\.(xlsx|xlsm|xls|csv|txt)$/i, ''); if (!p) return bare;
  const m = p.m ? new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'tr-TR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, p.m - 1, 1))) : ''; return [m, p.y].filter(Boolean).join(' ');
}
export const usualText = (t, lang, j) => { const x = pctText(lang, j.lo), y = pctText(lang, j.hi); return x === y ? x : t('mo.range', { x, y }); };
export function jumpText(t, lang, S, j) {
  const v = x => (S.pct ? pctText(lang, x).replace('+', '') : fmt(lang, x));
  return t('mo.jump', { r: usualText(t, lang, j), p: periodLabel(lang, S.periods[j.t]), c: pctText(lang, j.change), a: v(j.before), b: v(j.value) }) + (j.factor ? ' ' + t('mo.factor', { f: j.factor }) : '');
}
