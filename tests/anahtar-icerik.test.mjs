// 28 Aralık 2026, dördüncü yarış ve sürüm denemesi: anahtar yalnız adına ve benzersizliğine bakılarak seçilince eskinin doğru bildiği tablolar yanlış çıkıyordu.
// İki aday aynı satırı başka satırlarla eşliyorsa satırların geri kalan hücreleri karar verir. Beklenen sayılar tabloların kurgusundan gelir (hangi satır hangisidir bilinir).
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, parseNumber } from '../web/js/core.js';

const adlar = r => r.key.cols.map(k => r.A.columns[r.map.pairs[k].a].name).sort();
const ozet = r => [r.diff.added.length, r.diff.removed.length, r.diff.changed.length];
const uret = s => () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 8) / 16777216; };
/** A, B: [kimlik, satır]. Sonuç kurgudaki kimlikle birebir aynı mı? */
const yanlis = (h, A, B, ayar = {}) => {
  const r = compare([h, ...A.map(x => x[1].map(String))], [h, ...B.map(x => x[1].map(String))], ayar), es = new Map([...r.diff.changed, ...r.diff.unchanged].map(x => [x.a, x.b])), bi = new Map(B.map((x, i) => [x[0], i]));
  return { r, n: A.filter((x, i) => (es.get(i) ?? -1) !== (bi.get(x[0]) ?? -1)).length };
};
const DU = ['Açık', 'Onaylandı', 'Hazırlanıyor', 'Toplandı', 'Sevk edildi', 'Kapandı'];

test('parça kodu "no" ile bitse de belge değildir: küçük fişte Fiş Numarası + Satır seçilir', () => {
  for (const [bas, sat, prc] of [['Fiş Numarası', 'Satır', 'Part No'], ['İrsaliye No', 'Kalem', 'Ürün No'], ['Belge No', 'Sıra', 'Malzeme No'], ['Order No', 'Line', 'Item No']]) {
    const a = [[bas, sat, prc, 'Miktar', 'Şoför'], ['180001', '1', 'E-101', '40', 'Kurt'], ['180001', '2', 'E-205', '12', 'Kurt'], ['180001', '3', 'E-330', '7', 'Kurt'], ['180002', '1', 'E-412', '90', 'Şen'], ['180002', '2', 'E-518', '33', 'Şen'], ['180003', '1', 'E-600', '21', 'Ünal'], ['180003', '2', 'E-731', '64', 'Ünal'], ['180003', '3', 'E-845', '58', 'Ünal'], ['180003', '4', 'E-902', '15', 'Ünal']];
    // 180002 / 2 kalktı; aynı parça yeni bir fişle (180417 / 2) geldi
    const b = a.map(r => r.slice()); b[5] = ['180417', '2', 'E-518', '33', 'Şen']; b[1][3] = '45';
    const r = compare(a, b); assert.deepEqual(adlar(r), [bas, sat].sort()); assert.deepEqual(ozet(r), [1, 1, 1]);
  }
});
test('dört sütunlu göz stoğu: aynı gözde aynı ürünün başka partisi ayrı kayıttır', () => {
  const h = ['Depo Kodu', 'Göz', 'SKU', 'Ürün', 'Parti No', 'Eldeki', 'Rezerve', 'Statü'], a = [h];
  for (let i = 0; i < 60; i++) a.push([['100', '200', '310'][i % 3], `${'ABCD'[i % 4]}-${10 + (i % 20)}-${1 + (i % 5)}`, 'E-' + (300 + i % 25), 'Ürün ' + (i % 25), 'L26' + (100 + (i * 7) % 31), String(20 + i * 3), String(i % 9), i % 5 ? 'Serbest' : 'Bloke']);
  const b = a.map(r => r.slice()); b[11][4] = 'L26900'; b[11][5] = '512'; b[30][5] = '777';
  const r = compare(a, b); assert.ok(adlar(r).includes('Parti No')); assert.deepEqual(ozet(r), [1, 1, 1]);
});
test('aynı adı taşıyan iki stok kodu tek satır sayılmaz: anahtara ad değil kod girer', () => {
  const h = ['Raf', 'Stok Kodu', 'Ürün', 'Lot No', 'Miktar'], a = [h]; for (let i = 0; i < 80; i++) a.push([`A-${10 + i % 16}`, 'P-' + (100 + i % 40), 'Ürün ' + i % 20, 'L' + (300 + (i / 16 | 0)), String(30 + i * 7)]);
  const b = a.map(r => r.slice()); b[7][1] = 'P-126'; b[7][4] = '4';   // P-106 kalktı, aynı adlı P-126 aynı rafa aynı lotla geldi
  const r = compare(a, b); assert.ok(adlar(r).includes('Stok Kodu') && !adlar(r).includes('Ürün'), adlar(r).join()); assert.deepEqual(ozet(r), [1, 1, 0]);
});
test('aynı gözde aynı partinin başka ürünü ayrı kayıttır; gözün ürünü değişen tabloda göz satırı aynı kalır', () => {
  const h = ['Depo Kodu', 'Göz', 'SKU', 'Lot No', 'Eldeki', 'Rezerve'], a = [h]; for (let i = 0; i < 48; i++) a.push([['100', '200'][i % 2], `C-${10 + i % 12}-1`, 'E-' + (300 + (i / 24 | 0)), 'L26' + (100 + (i / 12 | 0) + i % 3), String(20 + i * 3), String(i % 11)]);
  const b = a.map(r => r.slice()); b[9][2] = 'E-777'; b[9][4] = '640'; const r = compare(a, b); assert.ok(adlar(r).includes('SKU') && adlar(r).includes('Lot No'), adlar(r).join()); assert.deepEqual(ozet(r), [1, 1, 0]);
  const g = ['Depo', 'Göz', 'Malzeme Kodu', 'Adet'], c = [g]; for (let i = 0; i < 40; i++) c.push(['D' + (1 + i % 2), 'R' + (10 + (i >> 1)), 'MZ-' + (100 + i % 31), String(5 + i * 7)]);
  const e = c.map((r, i) => (i % 5 === 2 ? [r[0], r[1], 'MZ-9' + i, String(900 + i)] : r.slice())), q = compare(c, e); assert.deepEqual(adlar(q), ['Depo', 'Göz']); assert.deepEqual(ozet(q), [0, 0, 8]);
});
test('depo + stok tablosunda son lot bilgidir: lotu değişen satır değişmiş görünür', () => {
  const h = ['Depo', 'Stok Kodu', 'Stok Adı', 'Son Lot', 'Miktar'], a = [h]; for (let i = 0; i < 60; i++) a.push([['Gebze', 'Aydın', 'İzmit'][i % 3], 'ST-' + (100 + (i / 3 | 0)), 'Ürün ' + (i / 3 | 0), 'L' + (500 + (i * 11) % 37), String(40 + i)]);
  const b = a.map((r, i) => (i && i % 9 === 0 ? [r[0], r[1], r[2], 'L9' + i, r[4]] : r.slice())); const r = compare(a, b);
  assert.deepEqual(adlar(r), ['Depo', 'Stok Kodu']); assert.deepEqual(ozet(r), [0, 0, 6]);
});
test('sipariş × durum özeti: satır numarası yeniden verilmişse anahtar Sipariş + Durum olur (40 tablo)', () => {
  for (let t = 1; t <= 40; t++) {
    const x = uret(t * 991), R = n => Math.floor(x() * n), A = [], B = [], no = ['Sıra', 'Kalem', 'Satır No'][t % 3], n = 30 + R(80);
    for (let i = 0; i < n; i++) { let j = 0, k = 0; const ilk = R(6), adet = 1 + R(4); for (let q = 0; q < adet; q++) { const d = DU[(ilk + q * 5) % 6], v = [1 + R(400), R(9000)]; A.push([i + d, [7000 + i, ++j, d, ...v]]); if (x() > 0.15) B.push([i + d, [7000 + i, ++k, d, ...(x() < 0.4 ? [1 + R(400), R(9000)] : v)]]); } }
    const { r, n: y } = yanlis(['Sipariş No', no, 'Durum', 'Adet', 'Tutar'], A, B); assert.equal(y, 0, `tablo ${t}: ${adlar(r)}`); assert.equal(r.keyRival, null);
  }
});
test('durumu ilerleyen sipariş kalemlerinde anahtar Sipariş + Kalem kalır (40 tablo)', () => {
  for (let t = 1; t <= 40; t++) {
    const x = uret(t * 577), R = n => Math.floor(x() * n), A = [], B = [], n = [4, 8, 20, 60][t % 4];
    for (let i = 0; i < n; i++) { const adet = 1 + R(3), ilk = R(2); for (let q = 0; q < adet; q++) { const s = ilk + q, r = [4500 + i, 10 * (q + 1), 'MZ-' + R(300), DU[s], 1 + R(300)], b = r.slice(); if (x() < 0.7) b[3] = DU[s + 1]; if (x() < 0.2) b[4] = 1 + R(300); A.push([i + '/' + q, r]); B.push([i + '/' + q, b]); } }
    const { r, n: y } = yanlis(['Sipariş No', 'Kalem', 'Malzeme Kodu', 'Durum', 'Miktar'], A, B); assert.equal(y, 0, `tablo ${t}: ${adlar(r)}`);
  }
});
test('kalem silinince yeniden numaralanan siparişte satır malzemeyle eşlenir; malzemesi düzeltilen kalem yine aynı kalemdir', () => {
  const h = ['Sipariş No', 'Kalem', 'Malzeme Kodu', 'Miktar', 'Birim Fiyat'], A = []; for (let i = 0; i < 50; i++) for (let q = 0; q < 3; q++) A.push([i + '/' + q, [4500 + i, 10 * (q + 1), 'MZ-' + (100 + (i * 3 + q) % 140), 5 + (i * 7 + q * 31) % 97, 11 + (i * 5 + q * 17) % 83]]);
  const B = A.filter((x, i) => i % 15 !== 3).map(x => [x[0], x[1].slice()]), say = {}; B.forEach(x => { say[x[1][0]] = (say[x[1][0]] || 0) + 10; x[1][1] = say[x[1][0]]; });
  const s = yanlis(h, A, B); assert.equal(s.n, 0); assert.deepEqual(adlar(s.r), ['Malzeme Kodu', 'Sipariş No']); assert.deepEqual([s.r.diff.added.length, s.r.diff.removed.length], [0, 10]);
  const C = A.map((x, i) => [x[0], i % 15 === 3 ? [x[1][0], x[1][1], 'MZ-9' + i, x[1][3], x[1][4]] : x[1]]), d = yanlis(h, A, C); assert.equal(d.n, 0); assert.deepEqual(adlar(d.r), ['Kalem', 'Sipariş No']); assert.deepEqual(ozet(d.r), [0, 0, 10]);
});
test('bütünüyle yeniden numaralanan teklif listesinde numara değil içerik eşlenir', () => {
  const h = ['Teklif No', 'Müşteri', 'Ürün Kodu', 'Temsilci', 'Miktar'], A = []; for (let i = 0; i < 80; i++) A.push(['k' + i, ['TK-' + (3000 + i), 'Müşteri ' + (i % 20), 'U-' + (100 + (i / 20 | 0) * 10 + i % 7), ['Selin', 'Tolga', 'Umay'][i % 20 % 3], 3 + (i * 13) % 71]]);
  const B = A.filter((x, i) => i % 11 !== 4).map((x, i) => [x[0], ['TK-' + (3000 + i), ...x[1].slice(1)]]); const s = yanlis(h, A, B); assert.equal(s.n, 0); assert.ok(!adlar(s.r).includes('Teklif No'));
});
test('rafı değişen lot: ayarsız aynı lottur; eski ayar dosyasındaki raflı anahtar olduğu gibi çalışır, raf söylenir', () => {
  const h = ['Depo', 'Raf', 'Stok Kodu', 'Stok Adı', 'Lot No', 'Miktar', 'Birim Fiyat'], a = [h]; for (let i = 0; i < 300; i++) a.push([i % 2 ? 'Gebze' : 'Aydın', `B-${10 + (i * 7) % 30}-${1 + i % 4}`, 'ST-' + (1000 + (i >> 1) % 50), 'Ürün ' + (i >> 1) % 50, 'L' + (200 + (i / 100 | 0) * 3), String(10 + (i * 37) % 400), String(5 + ((i >> 1) % 50) * 3)]);
  const b = a.map((r, i) => (i && i % 8 === 0 ? [r[0], 'C-' + (10 + i % 30) + '-1', ...r.slice(2)] : r.slice())); for (const i of [3, 53, 103]) b[i][5] = '999';
  const r = compare(a, b); assert.deepEqual(adlar(r), ['Depo', 'Lot No', 'Stok Kodu']); assert.deepEqual([...ozet(r), r.diff.moved.length], [0, 0, 3, 37]);
  const e = compare(a, b, { version: 1, pairs: h.map(x => [x, x]), key: ['Depo', 'Raf', 'Stok Kodu', 'Lot No'], source: 'file', keyFrom: 'file' }); assert.deepEqual(ozet(e), [37, 37, 3]); assert.deepEqual([e.keyBetter.raf, e.keyBetter.n, ...e.keyBetter.yeni], [true, 37, 0, 0]);
});
test('sayı yazılı masraf yeri, satırlar başka türlü ayrılmıyorsa kod sayılır', () => {
  const h = ['Masraf Yeri', 'Hesap Kodu', 'Ay', 'Proje Kodu', 'Sorumlu', 'Tutar'], a = [h]; for (let m = 0; m < 4; m++) for (let k = 0; k < 3; k++) for (let y = 1; y <= 3; y++) for (let p = 0; p < 2; p++) a.push([String(1000 + m * 10), '77010' + k, String(y), 'PRJ-' + (10 + p), ['Selin', 'Umay'][m % 2], String(100 + a.length * 17)]);
  const b = a.map((r, i) => (i % 10 === 5 ? [...r.slice(0, 5), '5'] : r.slice())), r = compare(a, b); assert.equal(r.key.unique, true); assert.deepEqual(adlar(r), ['Ay', 'Hesap Kodu', 'Masraf Yeri', 'Proje Kodu']); assert.deepEqual(ozet(r), [0, 0, 7]);
});
test('yalnız rakamdan oluşan sayı her yazımda aynı okunur; yazımı bilinmeyen sütunda kesin okuma yine istemez', () => {
  for (const s of ['tr', 'en']) { assert.equal(parseNumber('0094', s), 94); assert.equal(parseNumber('4500001234', s, true), 4500001234); }
  assert.equal(parseNumber('268376', undefined), 268376); assert.equal(parseNumber('268376', undefined, true), null); assert.equal(parseNumber('9'.repeat(400), 'tr'), null);
});
// 28 Aralık 2026, altıncı deneme: tek siparişte aynı ürünün iki kez geçmesi "Sipariş No + Malzeme"yi yarıştan çıkarıyor, yeniden numaralanan kalemle başka ürünler eşleniyordu
const numaralı = (tohum, { sabit = false, tekrar = 1, n = 60, katalog = 300 } = {}) => {
  const x = uret(tohum * 733 + 5), R = k => Math.floor(x() * k), A = []; let id = 0;
  for (let i = 0; i < n; i++) { const adet = 2 + R(5), sku = []; while (sku.length < adet) { const k = R(katalog); if (!sku.includes(k)) sku.push(k); } if (i < tekrar) sku[adet - 1] = sku[0]; sku.forEach((k, q) => { const m = 1 + R(80); A.push([id++, ['S' + (300000 + i), 10 * (q + 1), 'U' + (1000 + k), m, m * (k + 3), DU[R(3)]]]); }); }
  const say = {}, B = A.filter(() => x() > 0.05).map(([k, r]) => { const y = r.slice(); say[y[0]] = (say[y[0]] || 0) + 10; if (!sabit) y[1] = say[y[0]]; if (x() < 0.35) y[5] = DU[R(3)]; if (x() < 0.1) { y[3] = 1 + R(80); y[4] = y[3] * (+y[2].slice(1) - 997); } return [k, y]; });
  return [['Sipariş No', 'Kalem', 'Malzeme Kodu', 'Miktar', 'Tutar', 'Durum'], A, B];
};
test('yeniden numaralanan siparişte aynı ürün bir siparişte iki kez geçse de satır malzemeyle eşlenir (40 tablo)', () => {
  let kusur = 0; for (let t = 1; t <= 40; t++) { const [h, A, B] = numaralı(t, { tekrar: 1 + t % 5 }), { r, n } = yanlis(h, A, B); assert.deepEqual(adlar(r), ['Malzeme Kodu', 'Sipariş No'], `tablo ${t}`); assert.equal(r.key.reason, 'near'); assert.ok(r.diff.dupKeys); if (n) kusur++; }
  assert.ok(kusur <= 2, `${kusur} tablo`);   // yalnız yinelenen iki satırın hangisinin silindiği belirsiz kalabilir; o satırlar notta yazar
});
test('numarası sabit kalan siparişte aynı ürün iki kez geçse de anahtar Sipariş + Kalem kalır (40 tablo)', () => {
  for (let t = 1; t <= 40; t++) { const [h, A, B] = numaralı(t, { sabit: true, tekrar: t % 20, katalog: t % 2 ? 300 : 12 }), { r, n } = yanlis(h, A, B); assert.equal(n, 0, `tablo ${t}: ${adlar(r)}`); assert.deepEqual(adlar(r), ['Kalem', 'Sipariş No']); assert.equal(r.keyRival, null); }
});
test('kısa belgede çok yinelenen ürün: yanlış eşleşme sessiz kalmaz (60 tablo)', () => {
  let sessiz = 0; for (let t = 1; t <= 60; t++) { const [h, A, B] = numaralı(t + 500, { n: 6, katalog: 9, tekrar: 3 }), { r, n } = yanlis(h, A, B); if (n && !r.diff.dupKeys && !r.keyRival) sessiz++; } assert.equal(sessiz, 0);
});
test('sayı yazılı "Sicil", "PERNR", "TCKN" kişiyi tanıtır; toplanmaz', () => {
  for (const ad of ['Sicil', 'PERNR', 'Sicili', 'TCKN']) {
    const h = [ad, 'Ad Soyad', 'Ünvan', 'Ücret'], A = Array.from({ length: 40 }, (_, i) => [i, [900 + i * 7, 'Kişi ' + i % 38, ['Uzman', 'Operatör'][i % 2], 30000 + i * 10]]);
    const B = A.filter(x => x[0] !== 1).map(([i, r]) => [i, i === 39 ? [r[0], r[1], 'Uzman', r[3]] : r]), { r, n } = yanlis(h, A, B); assert.deepEqual(adlar(r), [ad]); assert.equal(n, 0);
  }
});
// Yedinci deneme: ad da satırları tam ayırınca "kod varsa ad yerine kod" kuralı atlanıyor, adı değişen ürün "kalktı + eklendi" çıkıyordu
test('yeniden numaralanan siparişte ürün adı değişse de satır adla değil kodla eşlenir (30 tablo)', () => {
  for (let t = 1; t <= 30; t++) {
    const [h, A, B] = numaralı(t + 900, { tekrar: 0, n: 50, katalog: 150 }), x = uret(t * 97 + 3), ad = r => 'Ürün ' + r[2].slice(1);
    const [r, n] = (o => [o.r, o.n])(yanlis([...h, 'Malzeme Adı'], A.map(([k, r]) => [k, [...r, ad(r)]]), B.map(([k, r]) => [k, [...r, ad(r) + (x() < 0.15 ? ' (yeni model)' : '')]])));
    assert.deepEqual(adlar(r), ['Malzeme Kodu', 'Sipariş No'], `tablo ${t}`); assert.ok(n <= 2, `tablo ${t}: ${n} satır`);
  }
});
test('adı tanınmayan durum sütunu (Onay, Safha, GBSTA) yeniden numaralanan siparişte anahtara girmez (30 tablo)', () => {
  for (let t = 1; t <= 30; t++) {
    const [h, A, B] = numaralı(t + 1500, { tekrar: 1 + t % 3, n: 50 }); h[5] = ['Onay', 'Safha', 'GBSTA'][t % 3]; const { r } = yanlis(h, A, B); assert.deepEqual(adlar(r), ['Malzeme Kodu', 'Sipariş No'], `tablo ${t}: ${h[5]}`);
  }
});
// Sekizinci deneme: kodla kurulan birleşim az satır eşlese de adla kurulanı geçiyordu; kodu değişen ya da düzeltilen ürün "kalktı + eklendi" çıkıyordu
test('yeniden numaralanan siparişte ürünün kodu değişse, düzeltilse ya da boşken doldurulsa da adı aynıysa satır aynı kalır (45 tablo)', () => {
  for (let t = 1; t <= 45; t++) {
    const [h, A, B] = numaralı(t + 2500, { tekrar: 0, n: 40, katalog: 150 }), x = uret(t * 61 + 9), ad = r => 'Ürün ' + r[2].slice(1), yeni = new Map(), pay = [0.02, 0.06, 0.12][(t / 3 | 0) % 3], kodu = k => { if (!yeni.has(k)) yeni.set(k, x() < pay ? 'YN' + k.slice(1) : k); return yeni.get(k); };
    const eski = A.map(([k, r]) => [k, [...r, ad(r)]]), son = B.map(([k, r]) => [k, [...r, ad(r)]]);
    if (t % 3 === 0) son.forEach(q => { q[1][2] = kodu(q[1][2]); }); else eski.forEach(q => { if (x() < pay) q[1][2] = t % 3 === 1 ? '' : 'U' + (5000 + q[0]); });
    const { r, n } = yanlis([...h, 'Malzeme Adı'], eski, son); assert.equal(n, 0, `tablo ${t}: ${n} satır, ${adlar(r)}`);
  }
});
// Aynı kodun iki bedeni "Sipariş No + Malzeme" ile ayrılmaz; ayıran sütun anahtara girmeyince iki beden birbirinin yerine eşleniyordu
test('küçük siparişte aynı kodun varyantlarını ayıran sütunlar anahtara girer: beden, renk + beden, varyant, vardiya (120 tablo)', () => {
  const RENK = ['Siyah', 'Beyaz', 'Lacivert', 'Haki'], BED = ['S', 'M', 'L', 'XL'], tür = [[['Beden'], c => [BED[c % 4]]], [['Renk', 'Beden'], c => [RENK[c >> 2], BED[c % 4]]], [['Varyant Açıklaması'], c => [RENK[c >> 2] + ' ' + BED[c % 4]]], [['Vardiya'], c => [['Sabah', 'Akşam', 'Gece'][c % 3]]]];
  let kusur = 0; for (let t = 1; t <= 120; t++) {
    const x = uret(t * 419 + 7), R = k => Math.floor(x() * k), [ek, hucre] = tür[t % 4], A = [], n = 5 + R(9); let id = 0;
    for (let i = 0; i < n; i++) { const g = new Set(), adet = 2 + R(5); let kod = R(40); for (let q = 0; q < adet * 3 && g.size < adet; q++) { if (x() < 0.5) kod = R(40); const v = hucre(R(16)), a = kod + '|' + v; if (g.has(a)) continue; g.add(a); A.push([id++, ['S' + (300000 + i), 10 * g.size, 'U' + (1000 + kod), ...v, 1 + R(80), DU[R(4)]]]); } }
    const say = {}, sil = [0.05, 0.15, 0.3][t % 3], B = A.filter(() => x() > sil).map(([k, r]) => { const y = r.slice(); say[y[0]] = (say[y[0]] || 0) + 10; y[1] = say[y[0]]; if (x() < 0.6) y[y.length - 1] = DU[R(4)]; if (x() < 0.4) y[y.length - 2] = 1 + R(80); return [k, y]; });
    if ((t >> 2) % 2) for (let i = B.length - 1; i > 0; i--) { const j = R(i + 1); [B[i], B[j]] = [B[j], B[i]]; }   // rapor başka sırayla inmiş
    const { r, n: y } = yanlis(['Sipariş No', 'Kalem', 'Malzeme Kodu', ...ek, 'Miktar', 'Durum'], A, B); if (y) kusur++;
  }
  assert.equal(kusur, 0);
});
test('rakamdan oluşan "Item Code" kalem numarası sanılmaz: yeniden numaralanan siparişte satır yine kodla eşlenir (30 tablo)', () => {
  for (let t = 1; t <= 30; t++) {
    const [h, A, B] = numaralı(t + 3300, { tekrar: 1 + t % 3, n: 50 }), kod = L => L.map(([k, r]) => [k, [r[0], r[1], r[2].slice(1), ...r.slice(3)]]); h.splice(0, 3, 'Order No', 'Item', 'Item Code');
    assert.deepEqual(adlar(yanlis(h, kod(A), kod(B)).r), ['Item Code', 'Order No'], `tablo ${t}`);
  }
});
// Dokuzuncu deneme: "aynı lot başka üründe de olabilir" kuralı satırın geri kalanına bakmıyordu; tek satırın kodu düzeltilince kod anahtara giriyor, satır "kalktı + eklendi" oluyordu
test('partili stokta malzeme kodu düzeltilse de aynı parti aynı satırdır; no\'su yinelenen parti başka üründe ayrı satırdır (40 tablo)', () => {
  const h = ['Depo', 'Raf', 'SKU', 'Ürün Adı', 'Parti No', 'SKT', 'Miktar'];
  for (let t = 1; t <= 40; t++) {
    const x = uret(t * 613 + 1), R = k => Math.floor(x() * k), stok = (i, p) => [i, ['D' + (1 + R(2)), 'A-' + (10 + R(40)), 'SK' + (100 + i % 40), 'Ürün ' + i % 40, 'P' + p, `${10 + R(18)}.0${1 + R(9)}.2027`, 1 + R(900)]];
    const A = Array.from({ length: 90 }, (_, i) => stok(i, 70000 + i * 13)), B = A.map(([k, r]) => { const y = r.slice(); if (k % 30 === t % 30) y[2] = 'SK9' + (100 + k); if (x() < 0.2) y[6] = 1 + R(900); return [k, y]; });
    if (t % 2) { const { r, n } = yanlis(h, A, B); assert.equal(n, 0, `tablo ${t}: ${adlar(r)}`); assert.deepEqual([r.diff.added.length, r.diff.removed.length], [0, 0]); continue; }
    const [k, p] = [t % 60, A[t % 60][1][4].slice(1)], C = A.map(q => (q[0] === k ? stok(901, p) : q)), { r, n } = yanlis(h, A, C); assert.equal(n, 0, `tablo ${t}: ${adlar(r)}`); assert.deepEqual([r.diff.added.length, r.diff.removed.length], [1, 1]);
  }
});
// Belge no tanınmayınca dört sütunlu arama durum ve bitiş tarihini anahtara alıyor, durumu değişen satır uyarısız kopuyordu
test('değişen bilgi taşıyan sütun adı tanınmasa da anahtar olmaz: "İş Emri" sayı, durum sütunu "Drm" (40 tablo)', () => {
  const OP = ['Kesim', 'Dikim', 'Ütü', 'Paket', 'Kontrol'];
  for (let t = 1; t <= 40; t++) {
    const x = uret(t * 271 + 3), R = k => Math.floor(x() * k), A = []; let no = 70000 + R(500), id = 0; const h = t % 2 ? ['İş Emri', 'Op', 'İşlem', 'Mamul', 'Plan', 'Drm', 'Bitiş'] : ['Alan1', 'Alan2', 'Alan3', 'Alan4', 'Alan5', 'Alan6', 'Alan7'];
    for (let i = 0; i < 30; i++) { no += 1 + R(3); const m = 'M' + (100 + R(25)), n = 2 + R(4); for (let q = 0; q < n; q++) A.push([id++, [no, 10 * (q + 1), OP[q], m, 10 + R(400), DU[R(4)], `${10 + R(18)}.${10 + R(3)}.2026`]]); }
    const B = A.filter(() => x() > 0.04).map(([k, r]) => { const y = r.slice(); if (x() < 0.4) y[5] = DU[R(4)]; if (x() < 0.2) y[4] = 10 + R(400); return [k, y]; }), { r, n } = yanlis(h, A, B); assert.equal(n, 0, `tablo ${t}: ${n} satır, ${adlar(r)}`); assert.ok(!adlar(r).includes(h[5]), `tablo ${t}: ${adlar(r)}`);
  }
});
test('pozisyonu sabit reçetede kodu ve adı birlikte değişen bileşen aynı pozisyondur (40 tablo)', () => {
  const h = ['Mamul Kodu', 'Mamul Adı', 'Pozisyon', 'Bileşen Kodu', 'Bileşen Adı', 'Birim Miktar', 'Ölçü Birimi'];
  for (let t = 1; t <= 40; t++) {
    const x = uret(t * 887 + 5), R = k => Math.floor(x() * k), A = [], B = []; let id = 0;
    for (let i = 0; i < 12; i++) { const g = new Set(), n = 3 + R(5); while (g.size < n) g.add(R(80)); const l = [...g].map((c, q) => [id++, ['MM' + (100 + i), 'Mamul ' + i, 10 * (q + 1), 'B' + (1000 + c), 'Bileşen ' + c, 1 + R(20), ['ad', 'kg', 'm'][c % 3]]]); A.push(...l);
      const y = l.map(([k, r]) => [k, x() < 0.06 ? [...r.slice(0, 3), 'B' + (2000 + k), 'Yeni bileşen ' + k, r[5], r[6]] : r]); if (i % 4 === 1) y.pop(); if (i % 4 === 2) y.push(['+' + i, [...l[0][1].slice(0, 2), 10 * (n + 1), 'B' + (3000 + i), 'Ek ' + i, 4, 'ad']]); B.push(...y); }
    const { r, n } = yanlis(h, A, B); assert.equal(n, 0, `tablo ${t}: ${n} satır, ${adlar(r)}`);
  }
});
test('sütunların hiçbiri satırları ayırmıyorsa hane sayısı sabit sayı sütunu belge no gibi denenir: büyük iş emri listesi', () => {
  const x = uret(77), R = k => Math.floor(x() * k), A = [], gun = () => `${10 + R(18)}.${10 + R(3)}.2026`; let no = 1000000, id = 0;
  while (A.length < 6000) { no++; const m = 'M' + R(200), n = 2 + R(5); for (let q = 1; q <= n; q++) A.push([id++, [no, 10 * q, 'İş ' + q, m, 1 + R(500), DU[R(4)], gun()]]); }
  const B = A.filter(() => x() > 0.04).map(([k, r]) => { const y = r.slice(); if (x() < 0.4) y[5] = DU[R(4)]; if (x() < 0.1) y[6] = gun(); return [k, y]; }), { r, n } = yanlis(['İş Emri', 'Op', 'İşlem', 'Mamul', 'Plan', 'Drm', 'Bitiş'], A, B);
  assert.equal(n, 0, `${n} satır, ${adlar(r)}`); assert.deepEqual(adlar(r), ['İş Emri', 'İşlem']);
});
