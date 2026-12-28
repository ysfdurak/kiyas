// Yarış sonrası güçlendirme (27 Aralık 2026): kalemli sipariş anahtarı, sürüm numarası, sondaki eksi, kuşkulu tarih, bozuk harf, tek satırlık uyarı.
// Beklenen sayılar tablonun kurgusundan gelir (hangi satıra ne yapıldığı bilinir), programın çıktısından değil.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readCsv } from '../web/js/read.js';
import { compare, parseNumber } from '../web/js/core.js';
import { makeT, resultNotes, noteText } from '../web/js/i18n.js';

const tr = makeT('tr'), en = makeT('en');
const oku = satirlar => readCsv(new TextEncoder().encode(satirlar.map(r => r.join(';')).join('\r\n'))).sheets[0].rows;
const kiyas = (bas, a, b, ayar = {}) => compare(oku([bas, ...a]), oku([bas, ...b]), ayar);
const say = r => [r.diff.added.length, r.diff.removed.length, r.diff.changed.length];
const anahtar = r => r.key.cols.map(k => r.A.columns[r.map.pairs[k].a].name);
const notlar = r => resultNotes(tr, r).filter(n => n.level !== 'info').map(n => n.code);

const DURUM = ['Açık', 'Hazır', 'Kapalı'];
/** 40 belge, her birinde 1-3 satır; durum belge içinde farklı olduğundan "No + Durum" da benzersizdir. */
const kalemli = (adim = 10, yaz = String) => Array.from({ length: 40 }, (_, i) => Array.from({ length: 1 + i % 3 }, (_, q) => [String(4500000 + i), yaz((q + 1) * adim), `Ürün ${(i * 7 + q) % 23}`, DURUM[(i + q) % 3], String(5 + i)])).flat();

test('kalemli sipariş: anahtar "No + Kalem"; durumu değişen satır "silindi + eklendi" görünmez', () => {
  for (const [no, kalem, adim, yaz] of [['Sipariş No', 'Kalem', 10, String], ['Fatura No', 'Satır', 1, String], ['PO Number', 'Line', 1, String], ['Belge No', 'Poz', 10, v => String(v).padStart(5, '0')], ['İş Emri No', 'Sıra', 1, String]]) {
    const a = kalemli(adim, yaz), b = a.map(r => r.slice());
    [5, 20, 41].forEach(i => { b[i][3] = 'İptal'; }); b.splice(60, 1); b.push(['4999999', yaz(adim), 'Ürün 1', 'Açık', '3']);   // 3 durum değişti, 1 satır kalktı, 1 eklendi
    const r = kiyas([no, kalem, 'Ürün', 'Durum', 'Miktar'], a, b);
    assert.deepEqual(anahtar(r), [no, kalem]); assert.deepEqual(say(r), [1, 1, 3], no); assert.deepEqual(notlar(r), []);
  }
});
test('elle seçilen anahtar değişmez', () => {
  const a = kalemli(), r = kiyas(['Sipariş No', 'Kalem', 'Ürün', 'Durum', 'Miktar'], a, a.map(x => x.slice()), { key: ['Sipariş No', 'Durum'], source: 'manual' });
  assert.deepEqual(anahtar(r), ['Sipariş No', 'Durum']); assert.equal(r.key.reason, 'manual');
});
test('stok + depo listesi: rastlantıyla benzersiz raf kodu anahtar olmaz, rafı değişen satır "yeri değişti" görünür', () => {
  const a = Array.from({ length: 30 }, (_, i) => ['Bursa', 'Mersin'].map((d, k) => [`M${100 + i}`, d, `K${500 + i * 2 + k}`, String(i + k)])).flat(), b = a.map(r => r.slice());
  [3, 17, 40].forEach(i => { b[i][2] = 'Z' + i; });
  const r = kiyas(['Stok Kodu', 'Depo', 'Raf Kodu', 'Miktar'], a, b); assert.deepEqual(anahtar(r), ['Stok Kodu', 'Depo']); assert.deepEqual([...say(r), r.diff.moved.length], [0, 0, 0, 3]);
});
test('ilk sütundaki benzersiz kod anahtar kalır; "Kalem Sayısı" satır numarası sanılmaz; metin "Kalem" + "Ay" bozulmaz', () => {
  const a = Array.from({ length: 30 }, (_, i) => [`U${i + 10}`, String(1 + i % 4), DURUM[i % 3]]), b = a.map((r, i) => (i === 4 ? ['U99', r[1], r[2]] : [r[0], i === 9 ? '7' : r[1], r[2]]));
  const r = kiyas(['Ürün Kodu', 'Kalem Sayısı', 'Durum'], a, b); assert.deepEqual(anahtar(r), ['Ürün Kodu']); assert.deepEqual(say(r), [1, 1, 1]);
  const g = ['Kira', 'Su', 'Yakıt'].flatMap(k => Array.from({ length: 12 }, (_, m) => [k, String(m + 1), String(100 + m)])), h = g.map(x => x.slice()); h[7][2] = '999';
  const q = kiyas(['Kalem', 'Ay', 'Tutar'], g, h); assert.deepEqual(anahtar(q).sort(), ['Ay', 'Kalem']); assert.deepEqual(say(q), [0, 0, 1]);
});

const liste = (f, n = 24) => Array.from({ length: n }, (_, i) => [`K${100 + i}`, f(i), String(i % 5)]);
test('sürüm numarası sayı değildir: 1.1 → 1.10 değişikliktir; fiyatta 1.1 ile 1.10 aynıdır', () => {
  const a = liste(i => `${1 + i % 3}.${[1, 2, 10][i % 3]}`), b = a.map(r => r.slice()); b[0][1] = '1.10'; b[3][1] = '1.10';   // ikisi de 1.1'di
  for (const ad of ['Sürüm', 'Versiyon', 'Revizyon No']) assert.deepEqual(say(kiyas(['Kod', ad, 'Adet'], a, b)), [0, 0, 2], ad);
  for (const ad of ['Fiyat', 'Revizyon Tutarı']) assert.deepEqual(say(kiyas(['Kod', ad, 'Adet'], a, b)), [0, 0, 0], ad);
});
test('sondaki eksi (SAP) ve Unicode eksi okunur; kod sütununda "15-" yazıldığı gibi kalır', () => {
  assert.equal(parseNumber('1.234,56-', 'tr'), -1234.56); assert.equal(parseNumber('1,234.56-', 'en'), -1234.56); assert.equal(parseNumber('\u22121.234,56', 'tr'), -1234.56); assert.equal(parseNumber('12-34', 'tr'), null); assert.equal(parseNumber('-5-', 'tr'), null);
  const a = liste(i => (i % 3 ? `${i}.250,75` : `-${i + 1}.250,75`)), b = a.map(r => [r[0], r[1].startsWith('-') ? r[1].slice(1) + '-' : r[1], r[2]]); b[1][1] = '1.250,75-';   // bir satırın işareti değişti
  assert.deepEqual(say(kiyas(['Hesap Kodu', 'Bakiye', 'Şube'], a, b)), [0, 0, 1]);
  const c = liste(i => `${i + 10}-`), d = c.map(r => r.slice()); d[2][1] = '-12'; assert.deepEqual(say(kiyas(['Kod', 'Lot No', 'Adet'], c, d)), [0, 0, 1]);
});
test('adı tarih demeyen sütun: "27.01.26" ile "2026/01/27" aynı gündür; günler tutmuyorsa metin kalır ve söylenir', () => {
  const p = n => String(n).padStart(2, '0'), a = liste(i => `${p(1 + i)}.${p(1 + i % 12)}.26`), b = liste(i => `2026/${p(1 + i % 12)}/${p(1 + i)}`); b[6][1] = '2026/03/30';
  const r = kiyas(['Kod', 'Geçerlilik', 'Adet'], a, b); assert.deepEqual(say(r), [0, 0, 1]); assert.deepEqual(notlar(r), []);
  const q = kiyas(['Kod', 'Özellik', 'Adet'], a, liste(i => `2071/${p(1 + i % 12)}/${p(1 + i)}`)); assert.deepEqual(say(q), [0, 0, 24]); assert.deepEqual(notlar(q), ['dateText']);
  assert.deepEqual(notlar(kiyas(['Kod', 'Raf', 'Adet'], a, b)), [], 'raf adresi tarih sayılmaz');
});
test('çift kodlanmış dosya: sayısı ve örneğiyle uyarı; sağlam yabancı harf uyarı getirmez', () => {
  const a = liste(i => ['Ağrı', 'Şişli', 'Ordu'][i % 3]), b = a.map(r => [r[0], r[1].replace('ğ', 'ÄŸ').replace('ı', 'Ä±').replace('Ş', 'Å\u017e').replace('ş', 'ÅŸ'), r[2]]);
  const r = kiyas(['Kod', 'Şehir', 'Adet'], a, b), n = resultNotes(tr, r).find(x => x.code === 'bozukHarf');
  assert.equal(n.args.n, 32); assert.match(noteText(tr, n.code, n.args).text, /32 yerde .*"AÄŸrÄ±", doğrusu "Ağrı"/); assert.match(noteText(en, n.code, n.args).text, /32 places/);   // 8 Ağrı × 2 harf + 8 Şişli × 2 harf
  const s = liste(i => ['São Tomé', 'Åland', 'Ärzte', 'ÅÄÖ'][i % 4]); assert.deepEqual(notlar(kiyas(['Kod', 'Yer', 'Adet'], s, s)), []);
});
test('sonu eksik satırlar iki dosyada da varsa tek satırda, sayılarıyla', () => {
  const x = liste(i => 'a' + i).map((r, i) => [...r, i % 4 ? 'not' : '']).map(r => (r[3] ? r : r.slice(0, 3))), bas = ['Kod', 'Ad', 'Adet', 'Açıklama'];   // 24 satırın 6'sı kısa
  const n = resultNotes(tr, kiyas(bas, x, x)).filter(z => z.code.startsWith('alanKisa')); assert.equal(n.length, 1);
  assert.match(noteText(tr, n[0].code, n[0].args).text, /İki dosyada 12 satırda .*eskide 6, ilki satır 2; yenide 6, ilki satır 2/);
});

// Rövanş (27 Aralık 2026): SAP/Logo/WMS başlıkları, zaman damgası, dört sütunlu anahtar. Beklenen: satıra ne yapıldığı bilinir.
test('adı "no" demeyen belge sütunu (Satınalma blg., Teslimat, SAS, Sip. Ref) kalemle birlikte anahtar olur', () => {
  for (const [no, kalem] of [['Satınalma blg.', 'Kalem'], ['Teslimat', 'Satır'], ['SAS', 'Poz.'], ['Sip. Ref', 'Sıra'], ['Mlz.Bel.', 'Satır No'], ['Fat. Nr', 'Line']]) {
    const a = kalemli(1), b = a.map(r => r.slice()); [5, 20, 41, 50].forEach(i => { b[i][3] = 'İptal'; }); b.push(['4999999', '1', 'Ürün 1', 'Açık', '3']);
    const r = kiyas([no, kalem, 'Malzeme Tanımı', 'Durum', 'Miktar'], a, b); assert.deepEqual(anahtar(r), [no, kalem]); assert.deepEqual(say(r), [1, 0, 4], no);
  }
});
const damga = i => `${String(1 + i % 28).padStart(2, '0')}.03.2026 ${String(i % 24).padStart(2, '0')}:${String(i * 7 % 60).padStart(2, '0')}:${String(i * 11 % 60).padStart(2, '0')}`;
test('zaman damgası ve durum anahtar olmaz: hepsi değişse de satırlar "değişti" görünür; dört sütunlu anahtar bulunur', () => {
  const a = []; for (const d of ['1010', '2020']) for (const l of ['A-01', 'A-02', 'B-01']) for (const m of ['M10', 'M11', 'M12']) for (const p of ['L1', 'L2']) a.push([d, l, m, p, String(a.length), damga(a.length), DURUM[a.length % 3]]);
  const b = a.map((r, i) => [...r.slice(0, 5), damga(i + 300), r[6]]), r = kiyas(['Depo', 'Lokasyon', 'SKU', 'Lot', 'Eldeki', 'Son Hareket', 'Durum'], a, b);   // 36 satır, 36 damga değişti
  assert.deepEqual(anahtar(r).sort(), ['Depo', 'Lokasyon', 'Lot', 'SKU']); assert.deepEqual(say(r), [0, 0, 36]);
});
test('damga ya da durum tek ayırıcıysa anahtar olarak kalır; adet sütunu "Sipariş" belge no sanılmaz', () => {
  const g = Array.from({ length: 30 }, (_, i) => [damga(i), ['S1', 'S2'][i % 2], String(20 + i % 4)]), h = g.map(x => x.slice()); h[3][2] = '99';
  const r = kiyas(['Zaman', 'Sensör', 'Sıcaklık'], g, h); assert.deepEqual(anahtar(r), ['Zaman']); assert.deepEqual(say(r), [0, 0, 1]);
  const o = ['Bursa', 'Ordu'].flatMap(x => DURUM.map((d, k) => [x, d, String(k + 5)])), q = o.map(x => x.slice()); q[1][2] = '70';
  const y = kiyas(['Şehir', 'Durum', 'Adet'], o, q); assert.deepEqual(anahtar(y).sort(), ['Durum', 'Şehir']); assert.deepEqual(say(y), [0, 0, 1]);
  const c = Array.from({ length: 24 }, (_, i) => [`0${1 + i % 9}.0${1 + Math.floor(i / 9)}.2026`, String(3 + i * 5 % 40), String(100 + i)]), e = c.map(x => x.slice()); e[2][1] = '77';
  const z = kiyas(['Tarih', 'Sipariş', 'Ciro'], c, e); assert.deepEqual(anahtar(z), ['Tarih']); assert.deepEqual(say(z), [0, 0, 1]);
});
