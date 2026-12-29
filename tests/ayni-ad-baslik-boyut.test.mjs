// 28 Aralık 2026, sürüm denemesi 10: (1) sicil no'su değişen kişi "kalktı + eklendi" görünüyor, Kıyas söylemiyordu; (2) gün sütunları "1 … 30" olan puantajda bir personel satırı
// başlık sanılıyordu; (3) başında "Sıra" olan bütçe tablosunda (Masraf Yeri × Masraf Çeşidi × Dönem) satırlar yanlış eşleniyordu. Beklenen sayılar tablonun kurgusundan gelir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, toTable, tableFor, missingNames, settingsOf, swapSettings } from '../web/js/core.js';
import { makeT, keyLine, resultNotes } from '../web/js/i18n.js';
import { diffSheets } from '../web/js/export.js';
import { seriesOf, findJumps } from '../web/js/sicrama.js';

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
  assert.equal(l.same, `1 kayıt hem Kalkanlar'da hem Eklenenler'de (ör. ${B[20][1]}); "Sicil No" sütunu değişmiş olabilir.`); assert.equal(e.same, `1 record is in both Removed and Added (e.g. ${B[20][1]}); the "Sicil No" column may have changed.`);
  assert.deepEqual(adlar(r, r.sameName.better), ['Ad Soyad', 'İşe Giriş'], 'adaş yüzünden ad yetmez, işe girişle birlikte'); assert.equal(l.useSame, 'Ad Soyad + İşe Giriş ile eşleştir'); assert.equal(e.useSame, 'Match by Ad Soyad + İşe Giriş');
  for (const [T, d, x] of [[tr, 'tr', l.same], [en, 'en', e.same]]) assert.ok(JSON.stringify(diffSheets(T, d, r, { fileA: 'a', fileB: 'b', date: '2026-12-28' })).includes(JSON.stringify(x).slice(1, -1)));
  const g = compare([H, ...A], [H, ...B], { ...settingsOf(r), key: adlar(r, r.sameName.better), source: 'manual' }); assert.deepEqual(sayi(g).slice(1), [1, 1]); assert.equal(g.sameName, null);
});
test('düzelten anahtar başka satırları bozacaksa düğme çıkmaz, cümle çıkar; boş kalan sicil de söylenir', () => {
  const A = bordro(), B = ay(A); for (const i of [5, 18, 33]) B[i][0] = 88000 + i; for (const i of [2, 12, 25, 50]) B[i][1] = B[i][1].toLocaleUpperCase('tr');
  const r = compare([H, ...A], [H, ...B]); assert.deepEqual(adlar(r, r.key.cols), ['Sicil No']); assert.equal(r.sameName.n, 3); assert.equal(r.sameName.better, null); assert.match(keyLine(tr, r).same, /^3 kayıt .* "Sicil No" sütunu değişmiş olabilir\.$/); assert.equal(keyLine(tr, r).useSame, '');
  const C = ay(A); C[20][0] = null; const b = compare([H, ...A], [H, ...C]); assert.equal(b.sameName.n, 1); assert.match(keyLine(tr, b).same, /"Sicil No" sütunu boş kalmış ya da değişmiş olabilir\.$/);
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

/* ---------- Sürüm denemesi 11 ---------- */
test('ilk kişi düşmez: her hücresi P, S ya da M olan satır gün adı satırı değildir; elle seçilen başlıkta da', () => {
  for (const harf of ['P', 'S', 'M', 'T', 'C']) for (const [bas, ne] of [[d => d, 'sayı'], [d => 'Day ' + d, 'Day 1'], [d => '2026-09-' + iki(d), 'Excel tarihi']]) for (const s of [{}, { headerA: 0, headerB: 0 }]) {
    const h = ['Name', ...g30(bas)], A = Array.from({ length: 12 }, (_, i) => ['Emp ' + i, ...g30(() => harf)]), B = kopya(A); B[0][5] = 'A'; B[7][9] = 'A'; const r = compare([h, ...A], [h, ...B], s), no = `${harf} ${ne}`;
    assert.equal(r.A.rows.length, 12, no); assert.deepEqual(sayi(r), [2, 0, 0], no); assert.deepEqual(r.A.headMore, [], no);
  }
});
test('başlığın devamı sayılan satır hep söylenir: ekran, Excel ve MCP aynı notu kullanır (TR/EN)', () => {
  const [A, B] = puantaj(q => q.c(['X', 'HT'])), h = ['Sicil No', 'Ad Soyad', 'Bölüm', ...g30(d => d), 'Toplam'], wk = [null, null, null, ...g30(d => GUN[d % 7]), null], r = compare([h, wk, ...A], [h, wk, ...B]);
  assert.deepEqual(r.A.headMore, [{ no: 2, text: 'Sal · Çar · Per · Cum' }]);
  for (const [T, d, x] of [[tr, 'tr', 'Eski sürümde 1., yeni sürümde 1. satır başlık olarak alındı. 2. satır (Sal · Çar · Per · Cum) veri sayılmadı.'], [en, 'en', 'Row 1 of the old version and row 1 of the new version were used as headers. Not counted as data: row 2 (Sal · Çar · Per · Cum).']]) {
    assert.equal(T('n.header2', resultNotes(T, r).find(n => n.code === 'header2').args).split('|')[1], x); assert.ok(JSON.stringify(diffSheets(T, d, r, { fileA: 'a', fileB: 'b', date: '' })).includes(x));
  }
});
test('günün altında Giriş | Çıkış, Mesai | FM; araya giren hafta toplamı; ay 31 günden 30 güne düşse de', () => {
  const ad = ['Sicil No', 'Ad Soyad', 'Birim'], saat = (q, a) => iki(q.n(a, a + 2)) + ':' + iki(q.n(0, 59));
  for (const f of [d => d, d => iki(d) + '.09']) for (const [e1, e2, sayili] of [['Giriş', 'Çıkış', false], ['Mesai', 'FM', true], ['In', 'Out', false]]) for (const n of [8, 14, 60]) for (const [D1, D2] of [[30, 30], [31, 30]]) {
    const q = rng(n + D1), h = D => [[...ad, ...Array.from({ length: D }, (_, i) => [f(i + 1), null]).flat()], [null, null, null, ...Array.from({ length: D }, () => [e1, e2]).flat()]], kisi = Array.from({ length: n }, (_, i) => [1000 + i * 3, 'Kişi ' + i, 'Depo']), gun = D => Array.from({ length: D }, () => (sayili ? [q.n(6, 9), q.n(0, 3)] : [saat(q, 7), saat(q, 16)])).flat();
    const A = kisi.map(k => [...k, ...gun(D1)]), B = (D1 === D2 ? kopya(A) : kisi.map(k => [...k, ...gun(D2)])).filter((x, i) => i !== 3), r = compare([...h(D1), ...A], [...h(D2), ...B]), no = `${f(1)} ${e1} ${n} ${D1}`;
    assert.deepEqual(r.A.columns.slice(0, 5).map(c => c.name), [...ad, `${f(1)} ${e1}`, `${f(1)} ${e2}`], no); assert.equal(r.A.rows.length, n, no); assert.deepEqual(adlar(r, r.key.cols), ['Sicil No'], no); assert.deepEqual([r.diff.added.length, r.diff.removed.length], [0, 1], no); if (D1 === D2) assert.equal(r.diff.changed.length, 0, no);
  }
  const [A, B] = puantaj(q => q.c(['X', 'X', 'HT', 'İ'])), ekle = (l, v) => l.flatMap((x, i) => (i > 3 && (i - 2) % 7 === 0 && i < 33 ? [x, v((i - 2) / 7)] : [x])), h = ekle([...ad, ...g30(d => d), 'Toplam'], w => `${w}. Hafta Top.`), r = compare([h, ...A.map(x => ekle(x, () => 5))], [h, ...B.map(x => ekle(x, () => 5))]);
  assert.equal(r.A.headerRow, 0); assert.equal(r.A.rows.length, 40); assert.ok(r.A.columns.some(c => c.name === '1. Hafta Top.')); assert.deepEqual(sayi(r), [3, 0, 0]);
});
test('asıl başlığın altındaki ya da üstündeki 1, 2, 3 başlık sanılmaz', () => {
  const v = [['Ali', 'Depo', 11, 71, 52, 72, 7], ['Ece', 'Depo', 1, 2, 3, 4, 5], ['Can', 'Depo', 63, 97, 67, 73, 65], ['Nil', 'Depo', 4, 17, 6, 3, 5]];
  assert.equal(toTable([['Ad', 'Bölüm', 'Puan', null, null, null, null], ...v]).headerRow, 0); const w = toTable([['Personel', ...GUN], ['Ali', 1, 2, 3, 4, 5, 6, 7], ['Ece', 6, 8, 5, 5, 3, 5, 0], ['Can', 6, 6, 0, 3, 0, 7, 6]]); assert.deepEqual([w.headerRow, w.rows.length], [0, 3]);
  assert.equal(toTable([['Öncelik ölçeği', 1, 2, 3, 4, 5], ['İş', 'Sahip', 'A', 'B', 'C', 'D'], ['İş 1', 'Ali', 'x', 'y', 'x', 'x'], ['İş 2', 'Ece', 'y', 'y', 'x', 'y'], ['İş 3', 'Can', 'x', 'x', 'y', 'x']]).headerRow, 1);
});
test('bütçe: dönem "09.2026", "9/2026", 9 yazılı; aynı aylar ve 9-11 ile 10-12; "Sıra"lı ve "Sıra"sız', () => {
  for (const [ne, y] of [['9', a => a], ['09.2026', a => iki(a) + '.2026'], ['9.2026', a => a + '.2026'], ['9/2026', a => a + '/2026']]) for (const kay of [0, 1]) for (const sira of [0, 1]) for (const s of [1, 2, 3, 4]) {
    const q = rng(s * 7), h = [...(sira ? ['Sıra'] : []), 'Masraf Yeri', 'Masraf Çeşidi', 'Dönem', 'Bütçe', 'Fiili'], A = [], B = []; let deg = 0;
    for (let m = 0; m < q.n(8, 30); m++) for (let c = 0; c < 6; c++) { if (q.p(0.15)) continue; const x = [1000 + m * 10, 770100 + c * 10], w = {}; for (const a of [9, 10, 11, 12]) w[a] = [q.n(1, 900) * 1000, q.n(1e4, 9e7) / 100]; for (const a of [9, 10, 11]) A.push([...x, y(a), ...w[a]]); for (const a of kay ? [10, 11, 12] : [9, 10, 11]) { const z = [...w[a]]; if (q.p(0.4)) { z[1] = Math.round(z[1] * 100 + 100) / 100; if (a < 12) deg++; } B.push([...x, y(a), ...z]); } }
    const no = L => [h, ...L.map((r, i) => (sira ? [i + 1, ...r] : r))], r = compare(no(A), no(B)), e = kay ? A.length / 3 : 0; assert.deepEqual(sayi(r), [deg, e, e], `${ne} kay ${kay} sıra ${sira} ${s}: ${adlar(r, r.key.cols)}`);
  }
});
test('ayar başka rapora taşınmaz: dokunulmayan eşleştirme kullanılmaz, uymayan ayar bırakılıp söylenir, yarım anahtar kurulmaz', () => {
  const S = [['Kod', 'Ad', 'Tutar'], ['A1', 'Kira', 10], ['A2', 'Enerji', 20], ['A3', 'Bakım', 30]], P = [['Personel', 'Bölüm', 'Saat'], ['Ali', 'Depo', 8], ['Ece', 'Ofis', 7], ['Can', 'Depo', 6]], P2 = kopya(P); P2[2][2] = 5;
  const ayar = { ...settingsOf(compare(S, S)), measure: 'Tutar' };
  for (const s of [{ ...ayar, source: 'manual', keyAuto: true, pairsAuto: true, measureAuto: true, tol: 0.5 }, { ...ayar, source: 'manual' }, { ...ayar, source: 'file', keyFrom: 'file' }]) { const r = compare(P, P2, s); assert.deepEqual(sayi(r), [1, 0, 0]); assert.deepEqual(adlar(r, r.key.cols), ['Personel']); assert.equal(r.setDrop, s.pairsAuto ? null : 'all'); assert.equal(resultNotes(tr, r).some(n => n.code === 'setDrop'), !s.pairsAuto); }
  const Q = [['Sipariş No', 'Kalem', 'Miktar'], ['S1', 10, 5], ['S1', 20, 6], ['S2', 10, 7]], Z = Q.map(r => [r[0], r[2]]), y = compare(Z, Z, { pairs: Z[0].map(x => [x, x]), key: ['Sipariş No', 'Kalem'], source: 'manual' }); assert.equal(y.setDrop, 'key');
});
test('elle başlıklı ayar, başlığı başka satırda olan dosyada da bulunur; sütun adları hiç yoksa eksik söylenir', () => {
  const v = Array.from({ length: 12 }, (_, i) => ['SK' + i, 'Ürün ' + i, i * 3 + 1, i * 12.5 + 9]), h = ['Stok Kodu', 'Stok Adı', 'Miktar', 'Tutar'], A = [['Rapor', 'x', 'y', 'z'], ['kod', 'ad', 'miktar', 'tutar'], h, ...v], s = { pairs: h.map(x => [x, x]), key: ['Stok Kodu'], headerA: 2, headerB: 2, source: 'file' }, C = [['a', 'b', 'c', 'd'], ['e', 'f', 'g', 'h'], ['ı', 'j', 'k', 'l'], ...A];
  assert.deepEqual([tableFor(A, s, 0).headerRow, tableFor(C, s, 1).headerRow], [2, 5]); assert.deepEqual(missingNames(tableFor(A, s, 0), tableFor(C, s, 1), s), []); assert.deepEqual(sayi(compare(A, C, s)), [0, 0, 0]);
  const D = [['x', 'y'], [1, 2], [3, 4]]; assert.equal(missingNames(tableFor(D, s, 0), tableFor(D, s, 1), s).length, 4);
});
test('uyarının örneği kaydın adıdır; numarası süren listede yeni kayıt ve giriş tarihi başka adaş söylenmez', () => {
  const q = rng(12), M = Array.from({ length: 60 }, (_, i) => 'Makine ' + i), T = ['Fatma', 'Emre', 'Cem', 'Banu', 'Ahmet', 'Deniz'], h = ['Demirbaş No', 'Makine Adı', 'Sorumlu', 'Alış', 'Bedel'], A = M.map((m, i) => ['D' + (100 + i * 7), m, q.c(T) + ' ' + i, `${q.n(10, 28)}.${q.n(10, 12)}.20${q.n(10, 25)}`, q.n(1, 900) * 100]), B = kopya(A); B[9][0] = 'D9000'; B[30][1] += ' (rev)'; B[31][1] += ' (rev)'; B[32][1] += ' (rev)'; B[40][2] = 'Başka';
  const r = compare([h, ...A], [h, ...B], { key: ['Demirbaş No'], source: 'manual' }); assert.equal(r.sameName.n, 1); assert.equal(r.sameName.ex, 'Makine 9');
  for (let s = 0; s < 30; s++) {
    const q = rng(500 + s), S = [['Sipariş No', 'Kalem', 'Müşteri', 'Stok Kodu', 'Stok Adı', 'Miktar']]; let no = 5e4; while (S.length < 200) { no++; const m = 'Müşteri ' + q.n(1, 30); for (let k = 1; k <= q.n(1, 4); k++) { const u = q.n(1, 80); S.push([no, k * 10, m, 'SK' + u, 'Ürün ' + u, q.n(1, 200)]); } }
    const biten = new Set([5e4 + 3, 5e4 + 9, 5e4 + 20]), S2 = S.filter(r => !biten.has(r[0])).map(r => r.slice()); let y = no; for (const b of biten) { y++; S.filter(r => r[0] === b).forEach(r => S2.push([y, ...r.slice(1)])); } assert.equal(compare(S, S2).sameName, null, 'aynen yinelenen sipariş ' + s);
    const K = bordro(80, q), L = ay(K, q); L[L.length - 1][1] = K[7][1]; L[L.length - 1][2] = K[7][2]; assert.equal(compare([H, ...K], [H, ...L]).sameName, null, 'adaş ' + s);
  }
});

/* ---------- Sürüm denemesi 12 ---------- */
const kart = (ad, f, g, n = 30) => { const A = Array.from({ length: n }, (_, i) => ['K-' + (100 + i), 'Ürün ' + i, f(i), i * 3 + 1]), B = kopya(A); g(B); const h = ['Kod', 'Ad', ad, 'Adet']; return compare([h, ...A], [h, ...B]); };
test('1,2 ay değildir: Kalınlık, Çap, Katsayı, Parite sayı kalır, tek değişen satır tek görünür', () => {
  for (const ad of ['Kalınlık', 'Çap', 'Katsayı', 'Parite', 'Puan', 'Süre', 'Net', 'Period']) for (const [ne, f] of [['hep 1,2', () => 1.2], ['x,2', i => i % 12 + 1.2], ['parite', i => +(1.2015 + i % 10 / 1e4).toFixed(4)], ['metin', i => '1.20' + (15 + i % 10)]]) {
    if (ad === 'Period' && (ne === 'parite' || ne === 'metin')) continue; const r = kart(ad, f, B => { B[4][2] = 1.5; }); assert.deepEqual(sayi(r), [1, 0, 0], `${ad} ${ne}`); assert.deepEqual([r.A.columns[2].type, r.B.columns[2].type, r.months.length], ['number', 'number', 0], `${ad} ${ne}`);
  }
});
test('dönem kararı iki dosya için birlikte: tek aykırı hücre bütün satırları değiştirmez; yazım farkı değişiklik değildir', () => {
  for (const ad of ['SKT', 'Dönem']) for (const f of [i => (i % 12 + 1) + '.2026', i => +((i % 12 + 1) + '.2026'), i => iki(i % 12 + 1) + '.2027', i => (i % 12 + 1) + '/2026']) for (const o of ['-', 'Süresiz', '2027', '12.2099', '00.2026', '15.03.2027', null]) assert.deepEqual(sayi(kart(ad, f, B => { B[6][2] = o; })), [1, 0, 0], `${ad} ${f(0)} ${o}`);
  for (const n of [4, 12]) assert.deepEqual(sayi(kart('Dönem', i => (i % 12 + 1) + '.2026', B => { for (let i = 0; i < n; i++) B[i][2] = '-'; })), [n, 0, 0], n + ' aykırı');
  const y = kart('Dönem', i => (i % 12 + 1) + '.2026', B => B.forEach(r => { r[2] = iki(+r[2].split('.')[0]) + '.2026'; })); assert.deepEqual(sayi(y), [0, 0, 0]); assert.equal(y.A.rows[0][2], '01.2026');
  assert.equal(kart('Dönem', () => 9.202, B => { B[1][2] = 9.5; }).A.columns[2].type, 'number', '9,202 (2020 mi?) belirsiz: sayı kalır');
});
test('Aylar: dönem bir dosyada tutmuyorsa hiçbirinde çevrilmez, kalemler bölünmez', () => {
  const ay = t => ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs'][t] + ' 2026', kur = bozuk => Array.from({ length: 5 }, (_, t) => ({ name: ay(t), pct: [], rows: [['Masraf Yeri', 'Dönem', 'Tutar'], ...Array.from({ length: 36 }, (_, i) => ['MY' + (i / 3 | 0), [9, 10, 11][i % 3] + '.2026', 1000 + i * 10 + t]), ...(t === bozuk ? Array.from({ length: 9 }, (_, i) => ['X' + i, 'yok', 5]) : [])] }));
  for (const b of [-1, 0, 1, 2, 3, 4]) { const S = seriesOf(kur(b)); assert.ok(S.ok, b); const M = S.items.filter(it => it.label.startsWith('MY')); assert.ok(b < 0 ? M.length === 36 : [12, 36].includes(M.length), `bozuk dosya ${b}: ${M.length}`); assert.ok(M.every(it => it.v.every(v => v != null)), `bozuk dosya ${b}: kalem bölünmedi`); }
});
test('birkaç sütunluk listede ilk kayıt düşmez; elle "alttaki satır da kayıttır" denebilir', () => {
  for (const ilk of [['Pzt', 'Sal', 'Çar'], ['C', 'C', 'P'], ['S', 'S', 'M']]) for (const h of [['Ad', '1. Ziyaret', '2. Ziyaret', '3. Ziyaret'], ['Ad', 1, 2, 3]]) { const T = toTable([h, ['Ali', ...ilk], ['Ece', 'Sal', 'Per', 'Cum'], ['Can', 'P', 'S', 'S']]); assert.deepEqual([T.rows.length, T.headMore.length], [3, 0], ilk.join()); }
  const s5 = toTable([['Ad', 1, 2, 3, 4, 5], ...['Ali', 'Ece', 'Can', 'Nil'].map(x => [x, ...GUN.slice(0, 5)])]); assert.equal(s5.rows.length, 4, 'gün adı satırının altında yine gün adları varsa hepsi kayıttır');
  const h = ['Ad', ...g30(d => d)], wk = ['Ali', ...g30(d => GUN[d % 7])], v = Array.from({ length: 9 }, (_, i) => ['K' + i, ...g30(() => 'X')]), a = [h, wk, ...v]; assert.equal(toTable(a).rows.length, 9);
  for (const s of [{ subData: true }, { subData: true, headerA: 0, headerB: 0 }]) { const r = compare(a, a, s); assert.deepEqual([r.A.rows.length, r.A.headMore.length, r.A.headerRow], [10, 0, 0]); } const k = settingsOf(compare(a, a), { subData: true }); assert.equal(compare(a, a, { ...k, source: 'file' }).A.rows.length, 10);
});

/* ---------- Sürüm denemesi 13 ---------- */
test('Aylar: dönemi başka yazan tek dosya kalemi bölmez, gerçek sıçrama kaçmaz', () => {
  const Y = { '09.2026': m => iki(m) + '.2026', '9.2026': m => m + '.2026', sayı: m => +(m + '.2026'), '09/2026': m => iki(m) + '/2026', '9/2026': m => m + '/2026', 9: m => m, '2026-09': m => '2026-' + iki(m), 'Eylül 2026': m => ['Eylül', 'Ekim', 'Kasım'][m - 9] + ' 2026' };
  const kur = (a, b, bozuk) => ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs'].map((x, t) => ({ name: x + ' 2026', pct: [], rows: [['Masraf Yeri', 'Kod', 'Dönem', 'Tutar'], ...Array.from({ length: 14 }, (_, i) => [9, 10, 11].map(m => ['Yer ' + i, 'MY' + (100 + i), Y[t === bozuk ? b : a](m), (1000 + i * 50 + m) * (1 + t / 100) * (i === 4 && t === 4 ? 1.74 : 1)])).flat()] }));
  for (const [a, b] of [['09.2026', '9/2026'], ['09.2026', '09/2026'], ['9.2026', '9/2026'], ['sayı', '9/2026'], ['09/2026', '09.2026'], ['9/2026', '9.2026'], ['9', '09.2026'], ['9', 'sayı'], ['9', '9/2026'], ['9', '2026-09'], ['9', 'Eylül 2026'], ['09.2026', '9'], ['9/2026', '9']]) for (let z = 0; z < 5; z++) {
    const S = seriesOf(kur(a, b, z)), F = findJumps(S), ne = `${a} içinde ${b}, dosya ${z}`; if (!S.keyNames.includes('Dönem') || S.items.length !== 42) assert.equal(S.items.length, 14, ne);
    assert.ok(S.items.every(i => i.v.every(v => v != null)), ne + ': kalem bölünmedi'); assert.ok(F.jumps.length > 0 && F.jumps.every(j => /MY104/.test(j.it.label) || /Yer 4/.test(j.it.label)), ne + ': sıçrama bulundu');
  }
});
test('10.2030 metin, 10,203 Excel sayısı aynı dönemdir; katsayının 1.5000 ile 1,5 yazımı değişiklik değildir', () => {
  const yaz = (ad, f, g, h) => { const s = i => ['K-' + (100 + i), 'Ürün ' + i, i * 3 + 1], b = ['Kod', 'Ad', 'Adet', ad], X = u => [b, ...Array.from({ length: 60 }, (_, i) => [...s(i), u(f(i))])]; return compare(X(g), X(h)); };
  const skt = i => (i % 12 + 1) + '.' + (i % 20 === 9 ? 2030 : 2026 + i % 4), say_ = v => +v, metin = v => String(+v);
  for (const ad of ['SKT', 'Dönem']) for (const [g, h] of [[v => v, say_], [say_, v => v], [v => v.padStart(7, '0'), say_], [v => v, metin]]) { const r = yaz(ad, skt, g, h); assert.deepEqual([r.months, sayi(r)], [[ad], [0, 0, 0]], ad); assert.equal(r.B.rows[9][3], '10.2030'); }
  for (const ad of ['Dönem Katsayısı', 'Gün', 'SKT Katsayısı']) for (const f of [i => 9.2015 + i % 20 / 1e4, i => (i % 20 === 3 ? 1.5 : 1.2015 + i % 15 / 1e4), i => (i % 20 === 3 ? 2 : 1.2015 + i % 15 / 1e4), i => (i % 20 === 3 ? 1234.5 : 1.2015 + i % 15 / 1e4)]) for (const [g, h] of [[v => v.toFixed(4), v => +v.toFixed(4)], [v => +v.toFixed(4), v => v.toFixed(4)], [v => v.toFixed(4), v => String(+v.toFixed(4))], [v => String(+v.toFixed(4)), v => +v.toFixed(4)]]) assert.deepEqual(sayi(yaz(ad, f, g, h)), [0, 0, 0], ad);
  const k = kart('SKT', i => (i % 12 + 1) + '.' + (2026 + i % 3), B => { B[4][2] = 1.5; }); assert.equal(k.B.rows[4][2], '1.5', '1,5 ay yapılmaz (5000 yılı)'); assert.deepEqual(sayi(k), [1, 0, 0]);
});
