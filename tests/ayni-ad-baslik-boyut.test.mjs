// 28 Aralık 2026, sürüm denemesi 10: (1) sicil no'su değişen kişi "kalktı + eklendi" görünüyor, Kıyas söylemiyordu; (2) gün sütunları "1 … 30" olan puantajda bir personel satırı
// başlık sanılıyordu; (3) başında "Sıra" olan bütçe tablosunda (Masraf Yeri × Masraf Çeşidi × Dönem) satırlar yanlış eşleniyordu. Beklenen sayılar tablonun kurgusundan gelir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, toTable, settingsOf, swapSettings } from '../web/js/core.js';
import { makeT, keyLine, resultNotes } from '../web/js/i18n.js';
import { diffSheets } from '../web/js/export.js';

const tr = makeT('tr'), en = makeT('en');
const rng = s => { let a = s * 2654435761 >>> 0; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; r(); return { p: x => r() < x, n: (x, y) => x + Math.floor(r() * (y - x + 1)), c: l => l[Math.floor(r() * l.length)] }; };
const AD = ['Alp', 'Beril', 'Ceyda', 'Doruk', 'Ebru', 'Ferit', 'Gizem', 'Hakan', 'İpek', 'Kerem', 'Leyla', 'Murat'], SOY = ['Akın', 'Bulut', 'Demirci', 'Ergin', 'Kurt', 'Polat', 'Sezer', 'Turan', 'Ünal', 'Yaman'];
const kopya = a => a.map(r => r.slice()), adlar = (r, ks) => ks.map(k => r.A.columns[r.map.pairs[k].a].name), sayi = r => [r.diff.changed.length, r.diff.added.length, r.diff.removed.length];
const H = ['Sicil No', 'Ad Soyad', 'Bölüm', 'İşe Giriş', 'Gün', 'Brüt Ücret'];
/** n kişilik bordro; adlar tek, yalnız 40. kişi 11. kişinin adaşı ve aynı bölümde */
const bordro = (n = 90, q = rng(3)) => { const L = Array.from({ length: n }, (_, i) => [10200 + i * 3, AD[i % 12] + ' ' + SOY[(i / 12 | 0) % 10], q.c(['Sevkiyat', 'Mal Kabul', 'Bakım']), `${q.n(10, 28)}.${q.n(10, 12)}.20${q.n(10, 24)}`, 30, q.n(330, 900) * 100]); L[40][1] = L[11][1]; L[40][2] = L[11][2]; return L; };
/** Olağan ay: gün sayısı değişir, bir kişi ayrılır, bir kişi girer */
const ay = (A, q = rng(5)) => { const B = kopya(A).filter((r, i) => i !== 7); B.forEach(r => { if (q.p(0.4)) r[4] = q.n(20, 29); }); B.push([99001, 'Yeni Gelen', 'Bakım', '14.09.2026', 17, 41000]); return B; };

test('sicil no\'su değişen kişi söylenir: sayı, örnek, sütun ve düzelten düğme (TR/EN, Excel)', () => {
  const A = bordro(), B = ay(A); B[20][0] = 88123; const r = compare([H, ...A], [H, ...B]);
  assert.deepEqual(adlar(r, r.key.cols), ['Sicil No']); assert.equal(r.sameName.n, 1); assert.deepEqual(adlar(r, r.sameName.cols), ['Sicil No']);
  assert.deepEqual([r.A.rows[r.sameName.pairs[0][0]][1], r.B.rows[r.sameName.pairs[0][1]][0]], [B[20][1], 88123]);
  const l = keyLine(tr, r), e = keyLine(en, r); assert.equal(l.rival + l.more + l.better, '');
  assert.equal(l.same, `1 satır hem kalktı hem eklendi görünüyor (ör. ${B[20][1]}): Sicil No değişmiş olabilir.`); assert.equal(e.same, `1 row shows as both removed and added (e.g. ${B[20][1]}): Sicil No may have changed.`);
  assert.deepEqual(adlar(r, r.sameName.better), ['Ad Soyad', 'İşe Giriş'], 'adaş yüzünden ad yetmez, işe girişle birlikte'); assert.equal(l.useSame, 'Ad Soyad + İşe Giriş ile eşleştir'); assert.equal(e.useSame, 'Match by Ad Soyad + İşe Giriş');
  for (const [T, d, x] of [[tr, 'tr', l.same], [en, 'en', e.same]]) assert.ok(JSON.stringify(diffSheets(T, d, r, { fileA: 'a', fileB: 'b', date: '2026-12-28' })).includes(x));
  const g = compare([H, ...A], [H, ...B], { ...settingsOf(r), key: adlar(r, r.sameName.better), source: 'manual' }); assert.deepEqual(sayi(g).slice(1), [1, 1]); assert.equal(g.sameName, null);
});
test('düzelten anahtar başka satırları bozacaksa düğme çıkmaz, cümle çıkar; boş kalan sicil de söylenir', () => {
  const A = bordro(), B = ay(A); for (const i of [5, 18, 33]) B[i][0] = 88000 + i; for (const i of [2, 12, 25, 50]) B[i][1] = B[i][1].toLocaleUpperCase('tr');
  const r = compare([H, ...A], [H, ...B]); assert.deepEqual(adlar(r, r.key.cols), ['Sicil No']); assert.equal(r.sameName.n, 3); assert.equal(r.sameName.better, null); assert.match(keyLine(tr, r).same, /^3 satır .* Sicil No değişmiş olabilir\.$/); assert.equal(keyLine(tr, r).useSame, '');
  const C = ay(A); C[20][0] = null; const b = compare([H, ...A], [H, ...C]); assert.equal(b.sameName.n, 1); assert.match(keyLine(tr, b).same, /Sicil No boş kalmış ya da değişmiş olabilir\.$/);
  // Birkaç sicil boşsa anahtar "Sicil No + Ad Soyad" olur; ad anahtarın içindeyken de görülür
  const D = kopya(A); for (const i of [20, 31, 44, 60]) D[i][0] = null; const k = compare([H, ...D], [H, ...ay(A)], { key: ['Sicil No', 'Ad Soyad'], source: 'manual' }); assert.equal(k.sameName.n, 4); assert.deepEqual(adlar(k, k.sameName.cols), ['Sicil No']);
});
test('kişi dışında da çalışır: cari kodu değişen müşteri; bütün satırlarıyla sicili değişen kişi (kişi × izin türü)', () => {
  const q = rng(9), C = [['Cari Kodu', 'Firma', 'İl', 'Limit', 'Risk'], ...Array.from({ length: 80 }, (_, i) => ['120.' + (1000 + i * 2), SOY[i % 10] + ' ' + AD[i / 10 | 0] + ' Ltd', q.c(['Bursa', 'İzmir', 'Ankara']), q.n(5, 90) * 5000, q.n(1, 9e6) / 100])];
  const D = kopya(C); D.slice(1).forEach(r => { if (q.p(0.6)) r[4] = q.n(1, 9e6) / 100; }); D[9][0] = '120.7777'; D.splice(30, 1);
  for (const i of [3, 14, 40]) D[i][1] += ' Şti.';   // ad da oynuyor: anahtar kodda kalır
  const r = compare(C, D); assert.deepEqual(adlar(r, r.key.cols), ['Cari Kodu']); assert.equal(r.sameName.n, 1); assert.deepEqual(adlar(r, r.sameName.cols), ['Cari Kodu']); assert.equal(r.sameName.ex, C[9][1]);
  const I = [['Personel No', 'Personel', 'Departman', 'İzin Türü', 'Hak', 'Kullanılan']]; for (let i = 0; i < 50; i++) for (const [t, h] of [['Yıllık', 14 + i % 3 * 6], ['Mazeret', 5]]) I.push([5000 + i * 2, AD[i % 12] + ' ' + SOY[i % 10] + (i > 40 ? ' 2' : ''), q.c(['Satış', 'Finans', 'Lojistik']), t, h, q.n(0, 9)]);
  const J = kopya(I); J.slice(1).forEach(r => { if (q.p(0.3)) r[5] += 2; }); J.forEach(r => { if (r[0] === 5030) r[0] = 7411; }); for (const i of [3, 4, 60]) J[i][1] += ' (rev)'; J.splice(80, 2);
  const z = compare(I, J); assert.deepEqual(adlar(z, z.key.cols), ['Personel No', 'İzin Türü']); assert.equal(z.sameName.n, 2); assert.deepEqual(adlar(z, z.sameName.cols), ['Personel No']);
});
test('yersiz uyarı çıkmaz: adaş, iki siparişte aynı ürün, sık yinelenen ad, aynı ürünün başka lotu (240 tablo)', () => {
  let n = 0; for (let s = 0; s < 60; s++) {
    const q = rng(100 + s), A = bordro(q.n(40, 110), q), B = ay(A, q); B[B.length - 1][1] = A[7][1];   // ayrılan ile giren adaş: giriş tarihi ve ücret başka
    const L = [[H, ...A], [H, ...B]];
    // Her siparişte bir iki kalem; ürün adı ve fiyatı siparişten siparişe yinelenir
    const U = Array.from({ length: 25 }, (_, i) => ['Koli ' + i, q.n(10, 900)]), S = [['Sipariş', 'Ürün', 'Fiyat', 'Adet', 'Müşteri', 'Tarih']]; for (let i = 0; i < 60; i++) { const u = q.c(U); S.push([4500 + i, u[0], u[1], q.n(1, 90), q.c(SOY), `${q.n(10, 28)}.09.2026`]); }
    const S2 = kopya(S).filter((r, i) => !i || i > 8); for (let i = 0; i < 8; i++) { const u = q.c(U); S2.push([4600 + i, u[0], u[1], q.n(1, 90), q.c(SOY), `${q.n(10, 28)}.10.2026`]); }
    // Kayıt no + az çeşitli ad
    const K = [['Kayıt No', 'Arıza', 'Hat', 'Süre']]; for (let i = 0; i < 70; i++) K.push(['K' + (100 + i), q.c(['Sensör', 'Kayış', 'Motor', 'Yağ', 'Elektrik', 'Fren']), q.c(['A', 'B', 'C']), q.n(5, 300)]); const K2 = kopya(K).filter((r, i) => !i || i > 6); for (let i = 0; i < 6; i++) K2.push(['K' + (300 + i), q.c(['Sensör', 'Kayış', 'Motor']), 'A', q.n(5, 300)]);
    // Biten lot ile yeni gelen lot: ürün aynı, lot, SKT ve miktar başka
    const Z = [['Lot No', 'Stok Kodu', 'Stok Adı', 'SKT', 'Miktar']]; for (let i = 0; i < 80; i++) { const u = q.n(0, 29); Z.push(['L' + (7000 + i), 'SK' + u, 'Ürün ' + u, `${q.n(10, 28)}.${q.n(10, 12)}.2027`, q.n(1, 900)]); } const Z2 = kopya(Z).filter((r, i) => !i || i > 7); for (let i = 0; i < 7; i++) { const u = q.n(0, 29); Z2.push(['L' + (9000 + i), 'SK' + u, 'Ürün ' + u, `${q.n(10, 28)}.${q.n(10, 12)}.2028`, q.n(1, 900)]); }
    for (const [a, b] of [L, [S, S2], [K, K2], [Z, Z2]]) { const r = compare(a, b); if (r.sameName) { n++; assert.fail(`${s}: ${keyLine(tr, r).same}`); } }
  }
  assert.equal(n, 0);
});

/* ---------- Başlık satırı ---------- */
const GUN = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'], g30 = f => Array.from({ length: 30 }, (_, i) => f(i + 1)), iki = n => String(n).padStart(2, '0');
const puantaj = (hucre, n = 40) => { const q = rng(8), A = Array.from({ length: n }, (_, i) => [2001 + i * 3, AD[i % 12] + ' ' + SOY[i % 10] + ' ' + i, i % 2 ? 'Depo' : 'Üretim', ...g30(() => hucre(q)), 22]), B = kopya(A); for (const i of [4, 9, 30]) B[i][3 + i % 30] = 'Rp'; return [A, B]; };
test('aylık puantaj: gün başlığı sayı, tarih ya da gün.ay; hücre X/HT/İ, vardiya ya da saat; üstte ünvan ve ay, altta gün adları', () => {
  const ad = ['Sicil No', 'Ad Soyad', 'Bölüm'], wk = [null, null, null, ...g30(d => GUN[d % 7]), null], tek = g => [...ad, ...g, 'Toplam'];
  for (const [neBas, f] of [['1', d => String(d)], ['1 sayı', d => d], ['01.09', d => iki(d) + '.09'], ['1.09 sayı', d => +(d + '.09')], ['21-20', d => (d <= 10 ? 20 + d : d - 10)], ['Excel tarihi', d => '2026-09-' + iki(d)]])
    for (const [ne, h] of [['X/HT', q => q.c(['X', 'X', 'X', 'HT', 'İ', 'R'])], ['vardiya', q => q.c(['08-16', '16-24', 'HT'])], ['saat', q => q.c([8, 8, 0, 4])], ['harf', q => q.c(['S', 'A', 'G'])]])
      for (const [yer, ust] of [['sade', [tek(g30(f))]], ['ünvanlı', [['YILDIZ EV'], ['PUANTAJ', null, null, 'Eylül 2026'], [], tek(g30(f)), wk]], ['iki satır', [['PUANTAJ'], [...ad, 'EYLÜL 2026', ...Array(29).fill(null), 'Toplam'], [null, null, null, ...g30(f), null], wk]], ['gün adı üstte', [wk, tek(g30(f))]]]) {
        const [A, B] = puantaj(h), r = compare([...ust, ...A], [...ust, ...B]), no = `${neBas} · ${ne} · ${yer}`;
        assert.equal(r.A.rows.length, 40, no); assert.equal(r.A.noHeader, false, no); assert.deepEqual([...r.A.columns.slice(0, 3), r.A.columns[33]].map(c => c.name), [...ad, 'Toplam'], no); assert.deepEqual(sayi(r), [3, 0, 0], no); assert.deepEqual(adlar(r, r.key.cols), ['Sicil No'], no);
      }
});
test('doğru bulunan başlık değişmez: sütun numarası satırı, Pzt başlıklı çizelge, başlıksız liste, yıl başlığı', () => {
  const v = [['K1', 'Kira', 5, 9], ['K2', 'Enerji', 6, 7], ['K3', 'Bakım', 7, 1]], t = rows => { const T = toTable(rows); return [T.headerRow, T.noHeader, T.rows.length]; };
  assert.deepEqual(t([['Kod', 'Ad', 'Plan', 'Fiili'], [1, 2, 3, 4], ...v]), [0, false, 4]);
  assert.deepEqual(t([['Ad', 1, 2, 3, 4, 5, 6, 7], ['Personel', ...GUN], ['Alp', 'X', 'X', 'X', 'X', 'HT', 'HT', 'X'], ['Ece', 'X', 'İ', 'X', 'X', 'HT', 'HT', 'X']]).slice(1), [false, 2]);
  assert.deepEqual(t([['Kod', 'Ad', 2024, 2025], ...v]), [0, false, 3]); assert.equal(t(v)[1], true);
});
test('başlık satırı elle seçilir: iki dosya ayrı, ayar dosyasında kalır, yer değiştirince döner, başka ayda kaymışsa yok sayılır', () => {
  const v = Array.from({ length: 12 }, (_, i) => ['SK' + i, 'Ürün ' + i, i * 3 + 1, i * 12.5 + 9]), h = ['Stok Kodu', 'Stok Adı', 'Miktar', 'Tutar'], A = [['Rapor', 'x', 'y', 'z'], ['kod', 'ad', 'miktar', 'tutar'], h, ...v], B = [['ek', 'a', 'b', 'c'], ...kopya(A)]; B[9][2] = 99;
  const s = { headerA: 2, headerB: 3 }, r = compare(A, B, s); assert.deepEqual([r.A.headerRow, r.B.headerRow, r.A.headerManual], [2, 3, true]); assert.deepEqual(r.A.columns.map(c => c.name), h); assert.deepEqual(sayi(r), [1, 0, 0]);
  assert.ok(resultNotes(tr, r).some(n => n.code === 'header' && n.args.a === 3 && n.args.b === 4)); assert.ok(JSON.stringify(diffSheets(tr, 'tr', r, { fileA: 'a', fileB: 'b', date: '' })).includes('Eski sürümde 3. satır, yeni sürümde 4. satır başlık olarak alındı.'));
  const k = JSON.parse(JSON.stringify(settingsOf(r, s))); assert.deepEqual([k.headerA, k.headerB], [2, 3]); assert.deepEqual(sayi(compare(A, B, { ...k, source: 'file' })), [1, 0, 0]); assert.deepEqual(sayi(compare(B, A, swapSettings(k))), [1, 0, 0]);
  const C = [h, ...v]; assert.equal(compare(C, C, { ...k, source: 'file' }).A.headerRow, 0, 'ayarın sütunları kendiliğinden bulunan başlıkta'); assert.equal(compare(C, C, { headerA: 500 }).A.headerRow, 0, 'dosyada olmayan satır yok sayılır');
  const eski = compare(C, C, { version: 1, pairs: h.map(x => [x, x]), key: ['Stok Kodu'], source: 'file' }); assert.deepEqual([eski.A.headerRow, eski.A.headerManual], [0, false]);
});

/* ---------- Sıra sütunlu bütçe ---------- */
test('masraf yeri × masraf çeşidi × dönem: sayı yazılı boyutlar anahtar olur, "Sıra" olmaz; satır eklenip silinse de (60 tablo)', () => {
  for (let s = 0; s < 60; s++) {
    const q = rng(900 + s), sira = s % 2 === 0, ingil = s % 3 === 0, h = [...(sira ? ['Sıra'] : []), ...(ingil ? ['Cost Center', 'Cost Element', 'Element Name', 'Period', 'Budget', 'Actual'] : ['Masraf Yeri', 'Masraf Çeşidi', 'Masraf Çeşidi Adı', 'Dönem', 'Plan', 'Fiili'])], R = [];
    for (let m = 4100; m < 4100 + 10 * q.n(6, 30); m += 10) [770100, 770200, 770300, 760100].forEach((c, i) => { if (q.p(0.85)) for (const d of [9, 10, 11]) R.push([m, c, ['Kira', 'Enerji', 'Bakım', 'Reklam'][i], d, q.n(10, 900) * 100, q.n(1000, 9e6) / 100]); });
    const id = r => r.slice(0, 4).join(), no = L => L.map((r, i) => (sira ? [i + 1, ...r] : r.slice())), A = R.filter((r, i) => i % 17 !== 3), B = kopya(R).filter((r, i) => i % 23 !== 5); let deg = 0; const eski = new Set(A.map(id));
    B.forEach(r => { if (q.p(0.5)) { r[5] = Math.round(r[5] * 100 + q.n(1, 9e5)) / 100; if (eski.has(id(r))) deg++; } }); const yeni = new Set(B.map(id));
    const r = compare([h, ...no(A)], [h, ...no(B)]); assert.deepEqual(sayi(r), [deg, B.filter(x => !eski.has(id(x))).length, A.filter(x => !yeni.has(id(x))).length], `${s}: ${adlar(r, r.key.cols)}`); assert.ok(!adlar(r, r.key.cols).includes('Sıra') && r.key.unique, `${s}: ${adlar(r, r.key.cols)}`);
  }
});
test('değişen sayı boyut sanılmaz: puanı değişen satır değişmiş kalır, baştan sayılan koli no anahtara girmez', () => {
  const q = rng(4), A = [], K = ['Forklift', 'Yangın', 'İSG', '5S']; for (let i = 0; i < 60; i++) for (const e of K) if (q.p(0.7)) A.push([AD[i % 12] + ' ' + SOY[i % 10], e, q.n(1, 5), q.c(['Depo', 'Üretim'])]);
  const h = ['Çalışan', 'Eğitim', 'Seviye', 'Yer'], B = kopya(A); B.forEach((r, i) => { if (i % 4 === 0) r[2] = r[2] % 5 + 1; }); const r = compare([h, ...A], [h, ...B]); assert.ok(!adlar(r, r.key.cols).includes('Seviye')); assert.equal(sayi(r)[1], 0);
});
