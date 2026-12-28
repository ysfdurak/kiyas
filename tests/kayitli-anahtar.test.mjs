// 28 Aralık 2026, sürüm denemesi: 0.6.2'nin ayar dosyasındaki "Sipariş No + Durum" anahtarı 0.7.0'da uyarısız çalışıyor, durumu değişen kalem "kalktı + eklendi"
// görünüyordu. Anahtar kendiliğinden değişmez; öneri gerçekten daha iyiyse sonucun üstünde söylenir. Beklenen sayılar tablonun kurgusundan gelir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare } from '../web/js/core.js';
import { makeT, keyLine } from '../web/js/i18n.js';
import { diffSheets } from '../web/js/export.js';

const tr = makeT('tr'), en = makeT('en'), DU = ['Hazırlanıyor', 'Toplandı', 'Sevk edildi'], UR = ['Palet', 'Streç', 'Koli', 'Bant', 'Etiket', 'Çember'];
const dosyadan = (a, b, key) => compare(a, b, { version: 1, pairs: a[0].map(h => [h, h]), key, source: 'file', keyFrom: 'file' });
const say = r => [r.diff.added.length, r.diff.removed.length], adlar = (r, ks) => ks.map(k => r.A.columns[r.map.pairs[k].a].name);
/** n sipariş × 2 kalem; kalemlerin durumu farklı olduğundan "Sipariş No + Durum" o ay satırları ayırır */
const siparis = (n = 60, h = ['Sipariş No', 'Kalem', 'Ürün', 'Durum', 'Miktar']) => [h, ...Array.from({ length: 2 * n }, (_, i) => [String(4500100 + (i >> 1)), String(10 * (1 + i % 2)), UR[i % 6] + ' ' + (i % 13), DU[i % 2], String(5 + i)])];
/** İlk k siparişin iki kalemi de bir adım ilerler; 5 satırın miktarı değişir */
const ilerle = (a, k) => a.map((r, i) => { if (!i) return r; const x = r.slice(), s = (i - 1) >> 1; if (s < k) x[3] = DU[DU.indexOf(x[3]) + 1]; if (i > 100 && i <= 105) x[4] = '999'; return x; });

test('eski ayar dosyasının "Sipariş No + Durum" anahtarı söylenir, kendiliğinden değişmez (TR/EN, ekran ve Excel)', () => {
  for (const [T, h] of [[tr, undefined], [en, ['Order No', 'Line', 'Item Name', 'Status', 'Qty']]]) {
    const a = siparis(60, h), b = ilerle(a, 20), r = dosyadan(a, b, [a[0][0], a[0][3]]);
    assert.deepEqual(adlar(r, r.key.cols), [a[0][0], a[0][3]]); assert.deepEqual(say(r), [20, 20]);
    assert.deepEqual(adlar(r, r.keyBetter.cols), [a[0][0], a[0][1]]); assert.equal(r.keyBetter.n, 40);
    const l = keyLine(T, r), beklenen = h ? 'Rows whose "Status" changed may be showing as "removed + added" (20 / 20); with Order No + Line that becomes 0 / 0.' : '"Durum" sütunu değişen satırlar "kalktı + eklendi" görünüyor olabilir (20 / 20); Sipariş No + Kalem ile 0 / 0 olur.';
    assert.equal(l.better, beklenen); assert.equal(l.more + l.rival, '');
    const oz = JSON.stringify(diffSheets(T, h ? 'en' : 'tr', r, { fileA: 'a', fileB: 'b', date: '2026-12-28' })); assert.ok(oz.includes(l.by) && oz.includes(JSON.stringify(beklenen).slice(1, -1)));
    const g = compare(a, b, { version: 1, pairs: a[0].map(x => [x, x]), key: adlar(r, r.keyBetter.cols), source: 'manual' }); assert.deepEqual(say(g), [0, 0]); assert.equal(g.keyBetter, null);
  }
});
test('ayar dosyasıyla açılıp başka ayar değişince de söylenir; elle seçilen ve hatırlanan anahtarda söylenmez', () => {
  const a = siparis(), b = ilerle(a, 20), s = { version: 1, pairs: a[0].map(h => [h, h]), key: ['Sipariş No', 'Durum'] };
  assert.ok(compare(a, b, { ...s, source: 'manual', keyFrom: 'file', tol: 1 }).keyBetter); assert.equal(compare(a, b, { ...s, source: 'manual' }).keyBetter, null);
});
test('bilerek seçilmiş doğru anahtarda satır çıkmaz (16 kurgu)', () => {
  const kur = (h, n, f, g) => { const a = [h, ...Array.from({ length: n }, (_, i) => f(i).map(String))]; return [a, a.map((r, i) => (i ? g(r.slice(), i - 1).map(String) : r))]; };
  const D = ['Tuzla', 'Gebze', 'Bursa'], M = ['Akın', 'Berk', 'Cihan', 'Deren'], sip = ['Sipariş No', 'Müşteri', 'Ürün', 'Durum', 'Miktar'];
  const V = [
    // sonuç zaten aynı: durum değişmedi
    [siparis(), ilerle(siparis(), 0), ['Sipariş No', 'Durum']],
    [siparis(), ilerle(siparis(), 20), ['Sipariş No', 'Kalem']], [siparis(), ilerle(siparis(), 20), ['Sipariş No', 'Ürün']],
    // özet tabloda durum satırın kimliğidir
    [...kur(['Depo', 'Durum', 'Sayı', 'Tutar'], 9, i => [D[i % 3], DU[(i / 3) | 0], 5 + i, 100 * i + 7], (r, i) => [r[0], r[1], 9 + i * 3, 31 * i + 5]), ['Depo', 'Durum']],
    [...kur(['Hat', 'Gün', 'Vardiya', 'Ürün', 'Adet'], 60, i => ['H' + (1 + i % 2), 1 + (i >> 2), i & 2 ? 'Akşam' : 'Sabah', UR[i % 5], 100 + i], (r, i) => (r[4] = 200 - i, i % 3 ? r : [...r.slice(0, 3), UR[(i + 2) % 5], r[4]])), ['Hat', 'Gün', 'Vardiya']],
    // kapanan siparişin yerine aynı müşteri ve ürün için yeni sipariş: numarası değişen satır başka iştir
    ...[['Sipariş No'], ['Sipariş No', 'Müşteri'], ['Sipariş No', 'Ürün']].map(k => [...kur(sip, 48, i => [4500000 + i, M[i % 4], 'U' + (i >> 2), DU[i % 3], 10 + i], (r, i) => (i % 3 ? r : [4600000 + i, r[1], r[2], DU[0], 400 - i])), k]),
    // sırası kayan kalem no'ya karşı malzeme
    [...kur(['Sipariş No', 'Kalem', 'Malzeme', 'Miktar'], 80, i => [4500000 + (i >> 1), 10 * (1 + i % 2), 'M' + i, 5 + i], (r, i) => (i % 4 < 2 ? [r[0], 30 - r[1], r[2], r[3]] : r)), ['Sipariş No', 'Malzeme']],
    [...kur(['Depo', 'Stok Kodu', 'Ürün Adı', 'Raf', 'Miktar'], 60, i => [D[i % 3], 'GD' + (100 + ((i / 3) | 0)), 'Ürün ' + ((i / 3) | 0), 'A-' + i, i], (r, i) => [r[0], r[1], r[2], i % 4 ? r[3] : 'B-' + i, 90 - i]), ['Depo', 'Ürün Adı']],
    ...[['Sicil No'], ['Ad Soyad'], ['Sicil No', 'Ad Soyad']].map(k => [...kur(['Sicil No', 'Ad Soyad', 'Vardiya', 'Saat'], 40, i => [7000 + i * 3, 'Kişi ' + i, i % 2 ? 'Sabah' : 'Akşam', 150 + i], (r, i) => [r[0], r[1], i % 5 ? r[2] : 'Gece', 210 - i]), k]),
    [...kur(['Fatura No', 'Tarih', 'Müşteri', 'Durum', 'Tutar'], 50, i => ['F' + (2000 + i), `${String(1 + i % 28).padStart(2, '0')}.10.2026`, M[i % 4], 'Açık', 100 + i * 7], (r, i) => (i % 2 ? r : [...r.slice(0, 3), 'Ödendi', r[4]])), ['Fatura No', 'Tarih']],
    [...kur(['Proje', 'Görev', 'Sorumlu', 'İlerleme'], 45, i => [D[i % 3], 'Adım ' + ((i / 3) | 0), M[i % 4], i], (r, i) => [r[0], r[1], M[(i * 3 + 1) % 4], 100 - i]), ['Proje', 'Görev']],
    [...kur(['Müşteri', 'Ürün', 'Fiyat', 'Güncelleme'], 48, i => [M[i % 4], 'U' + (i >> 2), 10 + i, `${String(1 + i % 28).padStart(2, '0')}.10.2026`], (r, i) => [r[0], r[1], 90 - i, `${String(1 + (i * 5) % 28).padStart(2, '0')}.11.2026`]), ['Müşteri', 'Ürün']]
  ];
  assert.equal(V.length, 16); V.forEach(([a, b, k]) => { const r = dosyadan(a, b, k); assert.deepEqual(adlar(r, r.key.cols).sort(), k.slice().sort()); assert.equal(r.keyBetter, null, `${a[0]}: ${k}`); assert.equal(keyLine(tr, r).better, undefined); });
});
test('sayılar gerçek veriden: gerçekten kalkan ve eklenen satır öneriyle de kalır', () => {
  const a = siparis(), b = ilerle(a, 20).filter((r, i) => i !== 90 && i !== 95).concat([['4600001', '10', 'Yeni', 'Toplandı', '7']]), r = dosyadan(a, b, ['Sipariş No', 'Durum']);
  assert.equal(keyLine(tr, r).better, '"Durum" sütunu değişen satırlar "kalktı + eklendi" görünüyor olabilir (22 / 21); Sipariş No + Kalem ile 2 / 1 olur.');
});
test('"sipariş × durum" özetinde satır numarası her ay yeniden verilir: doğru anahtar sorgulanmaz (müşterili ve müşterisiz)', () => {
  // Her siparişin ilk durumu ay sonunda kapanmış, yerine sona yeni durum gelmiş: sıra no 1, 2, 3 kayar; ölçüler her ay değişir
  for (const musteri of [false, true]) {
    const h = ['Sipariş No', 'Sıra', 'Durum', ...(musteri ? ['Müşteri'] : []), 'Adet', 'Tutar'], D = ['Bekliyor', 'Hazır', 'Yolda', 'Teslim'];
    const ay = (kay, k) => [h, ...Array.from({ length: 180 }, (_, i) => { const s = (i / 3) | 0, q = i % 3; return [String(80000 + s), String(q + 1), D[q + (s % 2 ? kay : 0)], ...(musteri ? ['M' + (s % 7)] : []), String(3 + (i * k) % 389), String(11 + (i * k * 7) % 8999)]; })];
    const r = dosyadan(ay(0, 5), ay(1, 11), ['Sipariş No', 'Durum']); assert.deepEqual(say(r), [30, 30]); assert.equal(r.keyBetter, null);
  }
});
test('kayıtlı anahtardaki raf korunur ama taşınan malın kalktı + eklendi göründüğü söylenir (TR/EN); numarası yenilenen teklifte uyarı çıkmaz (sürüm notunda yazılı)', () => {
  const stok = [['Depo', 'Raf', 'Stok Kodu', 'Lot No', 'Miktar'], ...Array.from({ length: 90 }, (_, i) => [['Tuzla', 'Gebze'][i % 2], 'A-' + (i % 30), 'GD' + (100 + (i >> 1)), 'L' + (i % 9), String(5 + i)])];
  const b = stok.map((r, i) => (i && i % 8 === 0 ? [r[0], 'B-' + i, ...r.slice(2)] : r)), k = ['Raf', 'Stok Kodu', 'Lot No'], q = dosyadan(stok, b, k);
  assert.deepEqual(adlar(q, q.key.cols), k); assert.deepEqual(say(q), [11, 11]); assert.equal(q.keyBetter.raf, true); assert.equal(q.keyBetter.n, 11); assert.deepEqual(q.keyBetter.yeni, [0, 0]); assert.ok(!adlar(q, q.keyBetter.cols).includes('Raf'));
  assert.match(keyLine(tr, q).better, /^"Raf" anahtarda olduğu için taşınan mal "kalktı \+ eklendi" görünüyor \(11 \/ 11\); .* ile 0 \/ 0 olur, 11 satır "yeri değişti" diye sayılır\.$/); assert.match(keyLine(en, q).better, /^Because "Raf" is part of the key, moved goods show as "removed \+ added" \(11 \/ 11\)/);
  const g = compare(stok, b, { version: 1, pairs: stok[0].map(h => [h, h]), key: adlar(q, q.keyBetter.cols), source: 'manual' }); assert.deepEqual([...say(g), g.diff.moved.length, g.keyBetter], [0, 0, 11, null]);
  assert.equal(dosyadan(stok, stok.map((r, i) => (i % 8 === 1 ? [...r.slice(0, 4), '999'] : r)), k).keyBetter, null, 'hiçbir mal taşınmadıysa söylenmez');
  // aynı ürün ve lot iki rafta: raf olmadan satırlar ayrılmaz, söylenmez
  const iki = [...stok, ['Tuzla', 'C-1', 'GD100', 'L0', '7']]; assert.equal(dosyadan(iki, iki.map((r, i) => (i && i % 8 === 0 ? [r[0], 'B-' + i, ...r.slice(2)] : r)), k).keyBetter, null);
  const tek = [['Teklif No', 'Müşteri', 'Ürün', 'Fiyat'], ...Array.from({ length: 60 }, (_, i) => ['TK-' + (3000 + i), 'M' + (i % 6), 'U' + ((i / 6) | 0), String(10 + i)])];
  assert.equal(dosyadan(tek, tek.map((r, i) => (i ? ['TK-' + (6000 + i), ...r.slice(1)] : r)), ['Teklif No']).keyBetter, null);
});
test('anahtara yazılmış tarih ya da saat satırın öteki bilgileriyle birlikte değişse de söylenir (eğitim listesi, rota)', () => {
  const E = ['İSG', 'Forklift', 'Yangın'], a = [['Sicil No', 'Ad Soyad', 'Eğitim', 'Tarih', 'Durum', 'Puan'], ...Array.from({ length: 60 }, (_, i) => [String(3000 + (i / 3 | 0)), 'Kişi ' + (i / 3 | 0), E[i % 3], `${10 + i % 18}.0${1 + i % 9}.2026`, 'Bekliyor', String(40 + i)])];
  const b = a.map((r, i) => (i && i % 12 === 0 ? [r[0], r[1], r[2], `${10 + i % 18}.11.2026`, 'Tamam', String(99 - i / 12)] : r)), r = dosyadan(a, b, ['Tarih', 'Sicil No']);
  assert.deepEqual(say(r), [5, 5]); assert.deepEqual(adlar(r, r.keyBetter.cols), ['Sicil No', 'Eğitim']); assert.deepEqual(r.keyBetter.yeni, [0, 0]);
  const c = [['Rota', 'Durak Sırası', 'Müşteri Kodu', 'Müşteri', 'Koli', 'Varış Saati']]; for (let i = 0; i < 48; i++) c.push(['R0' + (1 + (i / 8 | 0)), String(1 + i % 8), 'M' + (500 + (i * 5) % 24), 'Müşteri ' + (i * 5) % 24, String(3 + i), `${8 + (i / 8 | 0)}:${['00', '15', '30'][i % 3]}`]);
  const d = c.map((x, i) => (i && i % 9 === 0 ? [...x.slice(0, 4), String(90 - i), '17:45'] : x)), q = dosyadan(c, d, ['Müşteri Kodu', 'Varış Saati']); assert.deepEqual(adlar(q, q.keyBetter.cols), ['Rota', 'Müşteri Kodu']); assert.deepEqual(q.keyBetter.yeni, [0, 0]);
  assert.equal(dosyadan(a, b, ['Sicil No', 'Eğitim']).keyBetter, null); assert.equal(dosyadan(c, d, ['Rota', 'Müşteri Kodu']).keyBetter, null);
});
