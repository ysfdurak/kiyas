// Zor veri turu (27 Aralık 2026), ortak kural K3: sayı ve tarih yazımı sessizce tahmin edilmez.
// kiyas-sentetik-01, denetci-kiyas-02: anahtar ve kod sütunu metindir ("1E3" ile "1000" ayrı), bilinçli eşleştirme ve genişleyen anahtar söylenir.
// kiyas-sentetik-03, denetci-kiyas-01: desteklenen tarih yazımları; tanınmayan yazım ve karışık gün-ay sırası notla bildirilir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, parseDate, dateOrder, serialIso } from '../web/js/core.js';
import { makeT, resultNotes, noteText, DICT } from '../web/js/i18n.js';

const t = makeT('tr'), say = r => ({ degisen: r.diff.changed.length, eklenen: r.diff.added.length, kalkan: r.diff.removed.length });
const notlar = r => resultNotes(t, r), kod = r => notlar(r).map(n => n.code), anahtar = r => r.key.cols.map(k => r.A.columns[r.map.pairs[k].a].name);
const govde = Array.from({ length: 40 }, (_, i) => [String(2000 + i), 'Gebze', 100 + i]);

test('01: anahtarda "1E3" ile "1000" ve "5E2" ile "500" ayrı satırlardır', () => {
  const H = ['Ürün Kodu', 'Depo', 'Tutar'];
  const r = compare([H, ['1E3', 'Gebze', 10], ['5E2', 'Tuzla', 30], ...govde], [H, ['1000', 'Gebze', 10], ['500', 'Tuzla', 77], ...govde]);
  assert.deepEqual(anahtar(r), ['Ürün Kodu']);
  assert.deepEqual(say(r), { degisen: 0, eklenen: 2, kalkan: 2 });
});
test('01: işaret de eşleştirme nedeni değildir ("+123" ile "123", "(5)" ile "-5")', () => {
  const H = ['Sipariş No', 'Depo', 'Tutar'];
  const r = compare([H, ['+123', 'Gebze', 10], ['(5)', 'Tuzla', 30], ...govde], [H, ['123', 'Gebze', 10], ['-5', 'Tuzla', 30], ...govde]);
  assert.deepEqual(say(r), { degisen: 0, eklenen: 2, kalkan: 2 });
});
test('denetci-02: aynı dosyada "1E3" ve "1000" varsa anahtar genişlemez, yinelenen anahtar da denmez', () => {
  const H = ['Stok Kodu', 'Raf', 'Adet'], g = Array.from({ length: 60 }, (_, i) => [String(3100 + i * 7), 'Raf' + (i % 5), 5 + i]);
  const T = [H, ['1E3', 'R1', 4], ['1000', 'R2', 9], ...g], r = compare(T, T.map(x => x.slice()));
  assert.deepEqual(anahtar(r), ['Stok Kodu']); assert.equal(r.diff.dupKeys, false);
  assert.deepEqual(say(r), { degisen: 0, eklenen: 0, kalkan: 0 }); assert.ok(!kod(r).includes('keyWide'));
});
test('denetci-02: anahtar kendiliğinden genişlerse hangi sütunun neden yetmediği söylenir', () => {
  const H = ['Stok Kodu', 'Raf', 'Adet'], g = Array.from({ length: 30 }, (_, i) => ['S' + (i >> 1), i % 2 ? 'Üst' : 'Alt', 5 + i]);
  const r = compare([H, ...g], [H, ...g.map(x => x.slice())]), n = notlar(r).find(x => x.code === 'keyWide');
  assert.deepEqual(anahtar(r), ['Stok Kodu', 'Raf']); assert.ok(n, 'keyWide notu yok');
  const m = noteText(t, n.code, n.args).text; assert.match(m, /"Stok Kodu" tek başına satırları ayırmıyor/); assert.match(m, /"S0"/); assert.match(m, /Stok Kodu \+ Raf/);
});
test('01: adı kod olan değer sütununda "1E3" → "1000" değişikliktir; tutar sütununda aynı sayıdır', () => {
  const g = Array.from({ length: 30 }, (_, i) => ['S' + i, String(3100 + i), 100 + i]);
  const a = [['Sicil', 'Raf Kodu', 'Tutar'], ...g.map(x => x.slice())], b = [['Sicil', 'Raf Kodu', 'Tutar'], ...g.map(x => x.slice())];
  a[1][1] = '1E3'; b[1][1] = '1000';
  assert.equal(compare(a, b, { key: ['Sicil'] }).diff.changed.length, 1);
  const c = [['Sicil', 'Raf', 'Tutar'], ...g.map(x => [x[0], x[1], String(x[2])])], d = c.map(x => x.slice());
  c[1][2] = '1E3'; d[1][2] = '1000';
  assert.equal(compare(c, d).diff.changed.length, 0);
});
test('01: var olan bilinçli eşleştirmeler korunur ve gösterilir (baştaki ve sondaki boşluk)', () => {
  const H = ['Müşteri No', 'Depo', 'Tutar'];
  const r = compare([H, ['B9', 'Gebze', 10], ['A7  ', 'Tuzla', 30], ...govde], [H, [' B9', 'Gebze', 10], ['A7', 'Tuzla', 30], ...govde]);
  assert.deepEqual(say(r), { degisen: 0, eklenen: 0, kalkan: 0 });
  const n = notlar(r).find(x => x.code === 'keyNorm'); assert.ok(n, 'keyNorm notu yok'); assert.equal(n.args.n, 2);
  assert.match(n.args.ex, /"B9" ↔ " B9"/); assert.match(n.args.ex, /"A7 {2}" ↔ "A7"/);
  // Yazımı aynı anahtarlarda not çıkmaz; sayı hücresi 123 ile metin "123" de aynı yazımdır
  const s = compare([H, [123, 'Gebze', 10], ...govde], [H, ['123', 'Gebze', 11], ...govde]);
  assert.equal(s.diff.changed.length, 1); assert.ok(!kod(s).includes('keyNorm'));
});

const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], KIS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'], EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p = n => String(n).padStart(2, '0'), gun = Array.from({ length: 24 }, (_, i) => { const d = new Date(Date.UTC(2026, 0, 3 + i * 15)); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; });
const seri = ([y, m, d]) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000);
const YAZIM = {
  'GG.AA.YYYY': ([y, m, d]) => `${p(d)}.${p(m)}.${y}`, 'G.A.YYYY': ([y, m, d]) => `${d}.${m}.${y}`, 'GG.AA.YY': ([y, m, d]) => `${p(d)}.${p(m)}.${String(y).slice(2)}`,
  'GG/AA/YYYY': ([y, m, d]) => `${p(d)}/${p(m)}/${y}`, 'GG-AA-YYYY': ([y, m, d]) => `${p(d)}-${p(m)}-${y}`, 'YYYY-AA-GG': ([y, m, d]) => `${y}-${p(m)}-${p(d)}`, 'YYYY/AA/GG': ([y, m, d]) => `${y}/${p(m)}/${p(d)}`,
  'G Ocak YYYY': ([y, m, d]) => `${d} ${AY[m - 1]} ${y}`, 'G Oca YYYY': ([y, m, d]) => `${d} ${KIS[m - 1]} ${y}`, 'G OCAK YYYY': ([y, m, d]) => `${d} ${AY[m - 1].toLocaleUpperCase('tr')} ${y}`, 'GG-Mon-YY': ([y, m, d]) => `${p(d)}-${EN[m - 1]}-${String(y).slice(2)}`,
  'Excel seri numarası': seri, 'Excel seri numarası (metin)': g => String(seri(g))
};
const tablo = f => [['Fiş', 'Tarih', 'Tutar'], ...gun.map((g, i) => ['F' + (500 + i), f(g), 100 + i])];
for (const [ad, f] of Object.entries(YAZIM)) test(`03: ${ad} (${f(gun[1])}) aynı gün sayılır, iki yönde de`, () => {
  const a = compare(tablo(YAZIM['GG.AA.YYYY']), tablo(f)), b = compare(tablo(f), tablo(YAZIM['GG.AA.YYYY']));
  assert.equal(a.diff.changed.length, 0, 'eski noktalı, yeni ' + ad); assert.equal(b.diff.changed.length, 0, 'eski ' + ad);
  assert.equal(kod(a).filter(c => c === 'dateText' || c === 'dateBad' || c === 'dateMixed').length, 0);
  if (ad.startsWith('Excel')) { const n = notlar(a).find(x => x.code === 'dateSerial'); assert.ok(n, 'seri numarası çevrildiği söylenmeli'); assert.equal(n.args.as, '2026-01-03'); }
  // gerçek bir gün değişikliği yine bulunur
  const y = tablo(f); y[3][1] = f([2027, 5, 9]); assert.equal(compare(tablo(YAZIM['GG.AA.YYYY']), y).diff.changed.length, 1);
});
test('03: iki haneli yılda yüzyıl kuralı 00-69 → 20xx, 70-99 → 19xx (her yazımda aynı)', () => {
  for (const [v, y] of [['31.12.69', '2069-12-31'], ['01.01.70', '1970-01-01'], ['31/12/69', '2069-12-31'], ['01/01/70', '1970-01-01'], ['31-12-69', '2069-12-31'], ['01-Jan-70', '1970-01-01'], ['5 Oca 00', '2000-01-05']]) assert.equal(parseDate(v), y, v);
});
test('03: tarih olmayan yazımlar tarih sanılmaz', () => {
  for (const v of ['1.2.10', '2026-03-10 (revize)', '11 Xyz 2026', '32.01.2026', '2026-01/11', '11 Ocak', 'Ocak 2026']) assert.equal(parseDate(v), null, v);
  assert.equal(serialIso(123), null); assert.equal(serialIso(46023), '2026-01-01');
  // kod sütununda iki haneli yıllı noktalı değer hesap kodudur: "1.02.10" ile "01.02.10" tek koda inmez
  const H = ['Hesap Kodu', 'Ad', 'Tutar'], g = Array.from({ length: 20 }, (_, i) => [`${p(1 + (i % 9))}.${p(1 + (i % 12))}.${p(10 + i)}`, 'H' + i, 100 + i]);
  const r = compare([H, ['1.02.10', 'x', 1], ['01.02.10', 'y', 2], ...g.slice(1)], [H, ['1.02.10', 'x', 1], ['01.02.10', 'y', 2], ...g.slice(1)]);
  assert.equal(r.A.columns[0].type, 'text'); assert.deepEqual(anahtar(r), ['Hesap Kodu']); assert.equal(r.diff.dupKeys, false);
});
test('03: tanınmayan tarih yazımı sessiz kalmaz: "tarih olarak tanınmadı, metin olarak karşılaştırıldı"', () => {
  const r = compare(tablo(YAZIM['GG.AA.YYYY']), tablo(([y, m, d]) => `${y} ${AY[m - 1]} ${d}`)), n = notlar(r).find(x => x.code === 'dateText');
  assert.ok(n, 'dateText notu yok'); assert.equal(n.level, 'err');
  const m = noteText(t, n.code, n.args); assert.match(m.text, /Yeni dosya|yeni/i); assert.match(m.text, /"Tarih" sütunu tarih olarak tanınmadı, metin olarak karşılaştırıldı/); assert.match(m.text, /2026 Ocak 3/);
  assert.match(noteText(makeT('en'), n.code, resultNotes(makeT('en'), r).find(x => x.code === 'dateText').args).text, /was not recognised as a date and was compared as text/);
  // tarih sütununda tek tük okunamayan hücre de söylenir
  const b = tablo(YAZIM['GG.AA.YYYY']); b[5][1] = 'bilinmiyor';
  const k = notlar(compare(tablo(YAZIM['GG.AA.YYYY']), b)).find(x => x.code === 'dateBad'); assert.ok(k, 'dateBad notu yok'); assert.equal(k.args.n, 1); assert.equal(k.args.ex, 'bilinmiyor');
});
test('03: gün-ay belirsizse varsayılan gün önce; karışık sütunda (13.01.2026 ile 01.13.2026) sessizce tahmin edilmez', () => {
  assert.equal(parseDate('01.02.2026'), '2026-02-01');
  assert.deepEqual(dateOrder(['13.01.2026', '14.01.2026']), { order: 'dmy', sure: true });
  assert.equal(dateOrder(['13.01.2026', '01.13.2026', '05.06.2026']).mixed, true); assert.equal(dateOrder(['1/13/2026', '13/1/2026']).mixed, true);
  const a = tablo(YAZIM['GG.AA.YYYY']), b = tablo(YAZIM['GG.AA.YYYY']); b[2][1] = '01.18.2026';   // 18 Ocak, ay önce yazılmış
  const r = compare(a, b), n = notlar(r).find(x => x.code === 'dateMixed');
  assert.ok(n, 'dateMixed notu yok'); assert.equal(n.level, 'err'); assert.equal(n.args.n, 1); assert.equal(n.args.ex, '01.18.2026');
  assert.match(noteText(t, n.code, n.args).text, /gün-ay-yıl okundu/);
});
test('K3 notları iki dilde var', () => { for (const k of ['n.keyNorm', 'n.keyWide', 'n.keyWideNoEx', 'n.dateText', 'n.dateBad', 'n.dateMixed', 'n.dateSerial']) { assert.ok(DICT.tr[k] && DICT.en[k], k); assert.notEqual(DICT.tr[k], DICT.en[k]); } });
