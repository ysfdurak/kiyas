// Çok gözlü kullanıcı incelemesi (Aralık 2026) bulguları: her küme (K..) için düzeltmeyi koruyan test.
// Arayüzde görünen kısımlar ayrıca tests/arayuz_test.py ile gerçek tarayıcıda denetlenir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { compare, toTable, parseNumber, missingNames, numSame, unlikePair, settingsOf } from '../web/js/core.js';
import { readWorkbook } from '../web/js/read.js';
import { makeT, summaryText, keyText, resultNotes, noteText, digitsFor, fmt, fmtFixed, fmtDate, dayDiff, pairName, DICT } from '../web/js/i18n.js';
import { diffSheets, buildXlsx } from '../web/js/export.js';
import { sampleRows } from '../web/js/sample.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const JSZip = createRequire(path.join(here, '../mcp/package.json'))('jszip');
const tr = makeT('tr'), en = makeT('en');
const notes = (r, t = tr) => resultNotes(t, r).map(n => n.code);
const enc = s => new TextEncoder().encode(s);

/** En küçük xlsx: sayfa adı → satırlar (sayı ya da metin); hücre { f, v } formül demektir. */
async function xlsx(sheets) {
  const z = new JSZip(), names = Object.keys(sheets), col = i => String.fromCharCode(65 + i);
  z.file('xl/workbook.xml', `<workbook><sheets>${names.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels', `<Relationships>${names.map((n, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`);
  names.forEach((n, i) => z.file(`xl/worksheets/sheet${i + 1}.xml`, `<worksheet><sheetData>${sheets[n].map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
    const ref = col(ci) + (ri + 1);
    if (v == null) return '';
    if (typeof v === 'object') return `<c r="${ref}"><f>${v.f}</f><v>${v.v ?? ''}</v></c>`;
    return typeof v === 'number' ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t>${v}</t></is></c>`;
  }).join('')}</row>`).join('')}</sheetData></worksheet>`));
  return new Uint8Array(await z.generateAsync({ type: 'uint8array' }));
}

const stok = [['Depo', 'SKU', 'Ürün', 'Adet', 'Tutar'], ['Gebze', 'S1', 'Kalem', 2, 100], ['Gebze', 'S2', 'Koli', 3, 200], ['Tuzla', 'S3', 'Bant', 1, 50]];

test('K01 ortak sütunu olmayan iki dosya karşılaştırılmaz, "Aynı" satır sayılmaz', () => {
  const r = compare(stok, [['Personel', 'Maaş'], ['Ali', 150], ['Veli', 150], ['Ayşe', 100]]);
  assert.equal(r.blocked, 'noCommon');
  assert.match(summaryText(tr, 'tr', r), /ortak sütun yok; karşılaştırılamaz/);
  assert.match(summaryText(en, 'en', r), /no column in common/);
  assert.deepEqual(notes(r), [], 'bloklu sonuçta sayım notu (yinelenen anahtar vb.) yok');
  // Kullanıcı ayardan elle eşleştirirse (ayar verildi) karşılaştırma yapılır
  const r2 = compare(stok, [['Personel', 'Maaş'], ['Ali', 150]], { pairs: [['Tutar', 'Maaş']], key: [] });
  assert.equal(r2.blocked, null);
});

test('K02 okunamayan ya da boş dosya hata verir, 0 satır sayılmaz', async () => {
  const png = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  await assert.rejects(readWorkbook(png, 'resim.xlsx', JSZip), e => e.code === 'notTable');
  await assert.rejects(readWorkbook(png, 'resim.csv', JSZip), e => e.code === 'notTable', 'ikili içerik CSV sayılmaz');
  await assert.rejects(readWorkbook(enc('Kod;Tutar\nA;1\n'), 'adi-degismis.xlsx', JSZip), e => e.code === 'notTable', 'zip olmayan .xlsx');
  await assert.rejects(readWorkbook(await xlsx({ Sayfa1: [] }), 'bos.xlsx', JSZip), e => e.code === 'empty');
  await assert.rejects(readWorkbook(enc('\r\n\r\n'), 'bos.csv', JSZip), e => e.code === 'empty');
  const wb = await readWorkbook(enc('Kod\tTutar\nA\t1\n'), 'erp.xls', JSZip);
  assert.equal(wb.kind, 'csv', '.xls adlı metin (ERP dökümü) okunmaya devam eder');
  assert.equal(noteText(tr, 'empty', { name: 'bos.xlsx' }).title, 'Dosya boş');
});

test('K02 yalnız başlıklı dosya: "veri satırı yok" uyarısı, "anahtar yok" değil', () => {
  const r = compare([stok[0]], stok);
  assert.deepEqual(notes(r).filter(c => c.startsWith('no')), ['noRowsA']);
});

test('K03 K04 ara toplam ve Excel alt toplam satırları kıyasa girmez; not hangi satırların ayrıldığını yazar', () => {
  const a = [['Kod', 'Grup', 'Tutar'], ['A', 'G1', 100], ['B', 'G1', 200], ['Ara Toplam', null, 300], ['C', 'G2', 50], ['G2 Toplam', null, 50], ['Genel Toplam', null, 350]];
  const b = [['Kod', 'Grup', 'Tutar'], ['A', 'G1', 100], ['B', 'G1', 260], ['Ara Toplam', null, 360], ['C', 'G2', 50], ['G2 Toplam', null, 50], ['GENEL TOPLAM', null, 410]];
  const r = compare(a, b);
  assert.equal(r.bridge.oldTotal, 350); assert.equal(r.bridge.newTotal, 410);
  assert.equal(r.diff.changed.length, 1, 'yalnız B satırı değişti; ara toplam değişen satır sayılmaz');
  const n = resultNotes(tr, r).find(x => x.code === 'totals'), txt = noteText(tr, n.code, n.args).text;
  assert.match(txt, /"Ara Toplam"/); assert.match(txt, /"Genel Toplam"/); assert.match(txt, /"G2 Toplam"/);
  assert.doesNotMatch(txt, /ile başlayan/, 'kuralı değil ayrılan satırları adlandırır');
  assert.equal(toTable([['Kod', 'Tutar'], ['Toplama makinesi', 5]]).rows.length, 1, '"Toplama…" veri satırıdır');
});

test('K05 K06 sütun kalkınca "iki sürüm aynı" denmez; sütun farkı sonuç notunda', () => {
  const r = compare([['Kod', 'Ad', 'Adet', 'Tutar'], ['A', 'x', 1, 10], ['B', 'y', 2, 20]], [['Kod', 'Ad'], ['A', 'x'], ['B', 'y']]);
  const s = summaryText(tr, 'tr', r);
  assert.doesNotMatch(s, /aynı:/); assert.match(s, /Adet, Tutar/);
  assert.ok(notes(r).includes('cols'));
  const r2 = compare([['Kod', 'Adet', 'Tutar'], ['A', 1, 10]], [['Kod', 'Fiyat', 'Tutar'], ['A', 3, 12]]);
  const n = resultNotes(tr, r2).find(x => x.code === 'cols');
  assert.match(n.args.text, /Adet/); assert.match(n.args.text, /Fiyat/);
});

test('K07 tolerans başlıkta, köprüde ve listede aynı; tolerans altı fark ayrı ve köprü kapanır', () => {
  const S = sampleRows('tr'), r = compare(S.a, S.b, { tol: 5000 }), b = r.bridge;
  const tutarChanged = r.diff.changed.filter(m => m.cells.includes(b.measure)).length;
  assert.equal(b.counts.changed, tutarChanged, 'köprüdeki değişen satır = listede Tutar\'ı değişen satır');
  assert.ok(b.counts.within > 0);
  assert.ok(Math.abs(b.oldTotal + b.added + b.changed + b.within - b.removed - b.newTotal) < 1e-6, 'köprü kapanır');
  assert.match(summaryText(tr, 'tr', r), new RegExp(`${b.counts.within} satırda tolerans altı fark`));
  const big = compare(S.a, S.b, { tol: 1e9 });
  assert.equal(big.bridge.counts.changed, 0); assert.doesNotMatch(summaryText(tr, 'tr', big), /Tutar değişti/);
});

test('K08 farklar Excel\'inin Özet sayfası kullanılan ayarı yazar ve sayılar birbirini tutar', async () => {
  const S = sampleRows('tr'), r = compare(S.a, S.b, { tol: 5000, ci: true });
  const sh = diffSheets(tr, 'tr', r, { fileA: 'a.xlsx', fileB: 'b.xlsx', sheetA: 'Rapor', sheetB: 'Rapor', date: '2026-12-14' });
  const rows = sh['Özet'].rows.map(x => x.map(c => (c && typeof c === 'object' ? c.v : c)));
  const get = k => rows.find(x => x[0] === k);
  assert.deepEqual(get('Sayısal tolerans').slice(0, 2), ['Sayısal tolerans', 5000]);
  assert.equal(get('Büyük/küçük harf')[1], 'yok sayıldı');
  assert.equal(get('Sayfa')[1], 'Rapor → Rapor');
  assert.ok(get('Tolerans altı fark'), 'tolerans altı tutar köprüde ayrı satır');
  const bytes = await buildXlsx(JSZip, sh); assert.ok(bytes.length > 0);
});

test('K09 özet cümlesi değişen sayısını izlenen sütunla adlandırır (çip her sütunu sayar)', () => {
  const r = compare([['Kod', 'Ad', 'Tutar'], ['A', 'x', 10], ['B', 'y', 20], ['C', 'z', 30]], [['Kod', 'Ad', 'Tutar'], ['A', 'x', 11], ['B', 'Y2', 20], ['C', 'z', 31]]);
  assert.equal(r.diff.changed.length, 3); assert.equal(r.bridge.counts.changed, 2);
  assert.match(summaryText(tr, 'tr', r), /2 satırda Tutar değişti/);
  assert.match(summaryText(en, 'en', r), /Tutar changed in 2 rows/);
});

test('K10 iki ondalıkta aynı görünen farklı değerler ayırt edilecek kadar ondalıkla yazılır', () => {
  const dg = digitsFor('tr', 3666.686, 3666.69);
  assert.notEqual(fmt('tr', 3666.686, false, dg), fmt('tr', 3666.69, false, dg));
  assert.equal(fmt('tr', 3666.69 - 3666.686, true, dg), '+0,004');
  assert.equal(digitsFor('tr', 10, 12), 2, 'normal farkta ondalık artmaz');
});

test('K11 büyük tutarda gerçek değişiklik (1e12 → 1e12+1) listede de değişen sayılır', () => {
  const r = compare([['Kod', 'Tutar'], ['A', 0.1], ['B', 1e12], ['C', -100]], [['Kod', 'Tutar'], ['A', 0.2], ['B', 1e12 + 1], ['C', -99.8]]);
  assert.equal(r.diff.changed.length, 3); assert.equal(r.bridge.counts.changed, 3);
  assert.ok(numSame(0.1 + 0.2, 0.3), 'kayan nokta gürültüsü fark sayılmaz');
});

test('K12 K13 metin olarak saklanmış sayı ve para birimli değer sayı olarak okunur (fark yazılabilir)', () => {
  const T = toTable([['Kod', 'Fiyat'], ['F1', '₺2.000,00'], ['F2', '₺3.000,00']]);
  assert.equal(T.columns[1].type, 'number');
  assert.equal(parseNumber('₺2.100,00', T.columns[1].style) - parseNumber('₺2.000,00', T.columns[1].style), 100);
  assert.equal(parseNumber('2,500.00', 'en'), 2500);
});

test('K14 yalnız baştaki sıfırla ayrılan anahtarlar uyarılır (davranış değişmez)', () => {
  const r = compare([['Kod', 'Tutar'], ['00123', 10], ['00124', 20]], [['Kod', 'Tutar'], [123, 10], [124, 25]]);
  const n = resultNotes(tr, r).find(x => x.code === 'zeroKeys');
  assert.ok(n); assert.equal(n.args.n, 2); assert.match(n.args.ex, /00123 ↔ 123/);
  assert.equal(r.diff.added.length, 2, '"001" ≠ "1" kuralı (GH-019) korunur');
});

test('K14 "baştaki sıfırları yok say" ayarı (varsayılan kapalı): açıkken "00123" ile 123 aynı anahtar', async () => {
  const a = [['Kod', 'Tutar'], ['00123', 10], ['00124', 20], ['A001', 5]], b = [['Kod', 'Tutar'], [123, 10], [124, 25], ['A1', 5]];
  const off = compare(a, b);
  assert.equal(off.opts.zeros, false); assert.equal(off.diff.added.length, 3, 'varsayılan: GH-019 kuralı ("001" ≠ "1")');
  assert.equal(resultNotes(tr, off).find(n => n.code === 'zeroKeys').action, 'zerosOn', 'uyarı kartında "Bu ayarı aç" düğmesi');
  const on = compare(a, b, { zeros: true });
  assert.equal(on.diff.changed.length, 1, '00124 ↔ 124 tutarı değişti'); assert.equal(on.diff.unchanged.length, 1);
  assert.deepEqual([on.diff.added.length, on.diff.removed.length], [1, 1], 'yalnız rakamdan oluşan değer: "A001" ile "A1" ayrı kalır');
  assert.deepEqual(notes(on).filter(c => c === 'zeroKeys' || c === 'zerosOn'), ['zerosOn'], 'açıkken uyarı değil bilgi notu');
  assert.equal(settingsOf(on, { zeros: true }).zeros, true, '.kiyas.json ayarı taşır');
  // Aynı dosyada "001" ve "1" varsa ayar açıkken yinelenen anahtar olarak görünür (sessizce birleşmez)
  assert.equal(compare([['Kod', 'T'], ['001', 1], ['1', 2]], [['Kod', 'T'], ['001', 1], ['1', 2]], { zeros: true }).diff.dupKeys, true);
  const sum = sh => diffSheets(tr, 'tr', sh, { fileA: 'a', fileB: 'b', date: 'x' })['Özet'].rows.find(r => r[0] && r[0].v === 'Anahtarda baştaki sıfır');
  assert.equal(sum(on)[1], 'yok sayıldı', 'Excel Özet ayarı gösterir'); assert.equal(sum(off)[1], 'dikkate alındı');
});

test('K19 elle eşlemede toplamları 10 kattan fazla ayrılan sütun uyarılır, eşleşme engellenmez', () => {
  const S = sampleRows('tr'), r = compare(S.a, S.b);
  const col = (T, n) => T.columns.findIndex(c => c.name === n);
  const off = unlikePair(r.A, r.B, col(r.A, 'Tutar'), col(r.B, 'Adet'));
  assert.ok(off && Math.abs(off.a) / Math.abs(off.b) > 10, 'Tutar ↔ Adet');
  assert.equal(unlikePair(r.A, r.B, col(r.A, 'Tutar'), col(r.B, 'Tutar (TL)')), null, 'Tutar ↔ Tutar (TL) benzer');
  assert.equal(unlikePair(r.A, r.B, col(r.A, 'Depo'), col(r.B, 'Depo')), null, 'metin sütununda uyarı yok');
  assert.match(tr('set.unlike', { a: 'Tutar', b: 'Adet', sa: '1', sb: '2' }), /pek benzemiyor/);
  const m = compare(S.a, S.b, { pairs: [['Kalem No', 'Kalem No'], ['Tutar', 'Adet']], key: ['Kalem No'], source: 'manual' });
  assert.ok(m.map.pairs.some(p => r.A.columns[p.a].name === 'Tutar' && r.B.columns[p.b].name === 'Adet'), 'eşleşme yapılır');
});

test('K63 Excel veri sayfalarında otomatik filtre var, Özet\'te yok', async () => {
  const r = compare([['Kod', 'Tutar'], ['A', 1], ['B', 2]], [['Kod', 'Tutar'], ['A', 3], ['C', 2]]);
  const z = await JSZip.loadAsync(await buildXlsx(JSZip, diffSheets(tr, 'tr', r, { fileA: 'a', fileB: 'b', date: 'x' })));
  const x = async i => z.file(`xl/worksheets/sheet${i}.xml`).async('string');
  assert.doesNotMatch(await x(1), /autoFilter/);
  assert.match(await x(2), /<\/sheetData><autoFilter ref="A1:[A-Z]+2"\/>/);
  assert.match(await x(3), /<autoFilter ref="A1:B2"\/>/);
});

test('K15 bu dosyalarda olmayan sütunlu ayar reddedilir', () => {
  const S = sampleRows('tr'), r = compare(S.a, S.b);
  assert.deepEqual(missingNames(r.A, r.B, { pairs: [['Foo', 'Bar']], key: ['Foo'], measure: 'Yok' }).sort(), ['Bar', 'Foo', 'Yok']);
  assert.deepEqual(missingNames(r.A, r.B, { pairs: [['Kalem No', 'Kalem No'], ['Tutar', 'Tutar (TL)']], key: ['Kalem No'], measure: 'Tutar' }), []);
  assert.match(tr('set.mismatch', { names: '"Foo"' }), /Önceki ayar korundu/);
});

test('K17 K36 anahtar yokken: "yinelenen anahtar" değil sıra eşlemesi uyarısı', () => {
  const S = sampleRows('tr'), auto = compare(S.a, S.b);
  const pairs = auto.map.pairs.map(p => [auto.A.columns[p.a].name, auto.B.columns[p.b].name]);
  const r = compare(S.a, S.b, { pairs, key: [], source: 'manual' });
  assert.equal(r.diff.positional, true); assert.equal(r.diff.dupKeys, false);
  assert.deepEqual(notes(r).filter(c => c === 'noKey' || c === 'dupKeys'), ['noKey']);
  assert.equal(keyText(tr, r), 'Anahtar seçilmedi.');
});

test('K18 elle değişiklik "kaydedilmiş ayardan" yazmaz; otomatik eşleşmenin nedeni korunur', () => {
  const S = sampleRows('tr'), auto = compare(S.a, S.b);
  const pairs = auto.map.pairs.map(p => [auto.A.columns[p.a].name, auto.B.columns[p.b].name]);
  const r = compare(S.a, S.b, { pairs, key: ['Kalem No'], keyAuto: true, measure: 'Adet', source: 'manual' });
  assert.notEqual(keyText(tr, r), 'Ayar dosyasından.');
  assert.ok(r.map.pairs.some(p => p.how === 'similar') && r.map.pairs.some(p => p.how === 'name'));
  const m = compare(S.a, S.b, { pairs, key: ['Kalem No'], source: 'manual' });
  assert.equal(keyText(tr, m), 'Elle seçildi.');
  assert.equal(tr('set.how.similar', { s: 77 }), 'benzer (%77)', 'K27 Türkçe yüzde');
});

test('K37 anahtar yokken değişen satırlar kaynak satır numarasıyla tanınır (ekran ve Excel)', () => {
  const a = [['Rapor'], [], ['Ad', 'Tutar'], ['x', 1], ['x', 6]], b = [['Ad', 'Tutar'], ['x', 9], ['x', 7]];
  const A = toTable(a); assert.deepEqual(A.rowNo, [4, 5], 'boş satır ve başlık atlansa da numara dosyadaki satırdır');
  const auto = compare(a, b), r = compare(a, b, { pairs: auto.map.pairs.map(p => [auto.A.columns[p.a].name, auto.B.columns[p.b].name]), key: [] });
  const sh = diffSheets(tr, 'tr', r, { fileA: 'a', fileB: 'b', date: 'x' })['Değişenler'].rows;
  assert.equal(sh[0][0].v, 'Satır (eski → yeni)'); assert.equal(sh[1][0], '4 → 2');
});

test('K38 Değişenler sayfasında açıklayıcı sütunlar (Depo, Ürün) da var', () => {
  const r = compare(stok, [stok[0], ['Gebze', 'S1', 'Kalem', 2, 120], ...stok.slice(2)]);
  const head = diffSheets(tr, 'tr', r, { fileA: 'a', fileB: 'b', date: 'x' })['Değişenler'].rows[0].map(c => c.v);
  assert.deepEqual(head.slice(0, 3), ['SKU', 'Depo', 'Ürün']);
});

test('K57 iki satırlı (birleştirilmiş) başlık tek başlıkta birleşir; tutar sütunu anahtar olmaz', () => {
  const a = [['Kod', 'Tutar', null], [null, 'Plan', 'Gerçek'], ['K1', 100, 90], ['K2', 200, 180]];
  const b = [['Kod', 'Tutar', null], [null, 'Plan', 'Gerçek'], ['K1', 100, 95], ['K2', 200, 180]];
  const r = compare(a, b);
  assert.deepEqual(r.A.columns.map(c => c.name), ['Kod', 'Tutar Plan', 'Tutar Gerçek']);
  assert.equal(r.A.rows.length, 2, 'alt başlık veri satırı sayılmaz');
  assert.deepEqual(r.key.cols.map(k => r.A.columns[r.map.pairs[k].a].name), ['Kod']);
  // Metin verisi alt başlık sanılmaz
  assert.equal(toTable([['Kod', 'Ad', null], ['A1', 'Ali', 'x'], ['A2', 'Veli', 'y']]).rows.length, 2);
});

test('K62 Excel\'e kayan nokta gürültüsü yazılmaz', () => {
  const r = compare([['Kod', 'Tutar'], ['A', 1000], ['B', 5]], [['Kod', 'Tutar'], ['A', 1000.004], ['B', 5]]);
  const sh = diffSheets(tr, 'tr', r, { fileA: 'a', fileB: 'b', date: 'x' })['Değişenler'].rows;
  assert.equal(sh[1][3].v, 0.004);
});

test('K64 hesaplanmış değeri olmayan formül 0 okunmaz, sayılıp bildirilir', async () => {
  const wb = await readWorkbook(await xlsx({ S: [['Kod', 'Ad', 'Tutar'], [{ f: 'HYPERLINK("http://x","N1")' }, { f: '1+1' }, 10], ['K2', { f: '2*3', v: 6 }, 5]] }), 'f.xlsx', JSZip);
  assert.deepEqual(wb.sheets[0].rows[1], [null, null, 10]);
  assert.equal(wb.sheets[0].rows[2][1], 6, 'değeri olan formül okunur');
  assert.equal(wb.sheets[0].noValue, 2);
});

test('K29 İngilizcede tekil: "1 new row", "1 row removed"', () => {
  const r = compare([['Kod', 'Tutar'], ['A', 1], ['B', 2]], [['Kod', 'Tutar'], ['A', 1], ['C', 5]]);
  const s = summaryText(en, 'en', r);
  assert.match(s, /1 new row \+5/); assert.match(s, /1 row removed/); assert.doesNotMatch(s, /1 (new )?rows/);
});

/* ---------- Kalan maddeler (14 Aralık 2026, ikinci tur) ---------- */

test('K30 toplamlar ölçü sütununun ondalığıyla, hep aynı sayıda ondalık', () => {
  const a = [['Kod', 'Tutar'], ['A', 1000.65], ['B', 500.25]], b = [['Kod', 'Tutar'], ['A', 1000.7], ['B', 500.25]];
  const r = compare(a, b), s = summaryText(tr, 'tr', r);
  assert.match(s, /1\.500,90 → 1\.500,95 \(\+0,05/, s);
  assert.doesNotMatch(s, /1\.500,9 /, 'tek ondalıklı toplam yok');
  // Tam sayı sütunda ondalık yazılmaz
  const ri = compare([['Kod', 'Adet'], ['A', 10], ['B', 5]], [['Kod', 'Adet'], ['A', 12], ['B', 5]]);
  assert.match(summaryText(tr, 'tr', ri), /15 → 17 \(\+2,/);
  assert.equal(fmtFixed('tr', -0.001, true, 2), '0,00', 'sıfıra yuvarlanan değerde işaret yok');
});

test('K32 tarih TR arayüzde GG.AA.YYYY, fark gün olarak', () => {
  assert.equal(fmtDate('tr', '2026-02-01'), '01.02.2026');
  assert.equal(fmtDate('tr', '2026-02-01 08:30'), '01.02.2026 08:30');
  assert.equal(fmtDate('en', '2026-02-01'), '2026-02-01', 'İngilizcede ISO kalır (gün/ay karışmaz)');
  assert.equal(fmtDate('tr', 'K-1001'), 'K-1001');
  assert.equal(dayDiff('2026-02-01', '2026-02-03'), 2);
  assert.equal(dayDiff('2026-03-01', '2026-02-27'), -2);
  assert.equal(dayDiff('2026-02-01', 'yok'), null);
  assert.equal(tr('tbl.days', { n: 2 }), '2 gün'); assert.equal(en('tbl.days', { n: 1 }), '1 day');
});

test('K33 K34 ürün adı her dilde "Kıyas"; ayar paneli iki dilde çoğul', () => {
  ['doc.title', 'foot.text', 'ex.note', 'set.bad'].forEach(k => { assert.doesNotMatch(DICT.en[k], /Kiyas/, k); });
  assert.match(DICT.en['doc.title'], /^Kıyas/);
  assert.equal(DICT.tr['set.title'], 'Karşılaştırma ayarları');
  Object.entries(DICT.tr).forEach(([k, v]) => assert.doesNotMatch(v, /"Karşılaştırma ayarı"/, `${k} eski ad`));
  assert.match(DICT.tr['ex.btn'], /\(Excel\)$/); assert.match(DICT.en['ex.btn'], /\(Excel\)$/);
});

test('K42 adı değişen sütun her yerde yeni sürümdeki adıyla (özet, Excel sayfaları)', () => {
  const S = sampleRows('tr'), r = compare(S.a, S.b);
  assert.match(summaryText(tr, 'tr', r), /^Tutar \(TL\) toplamı/);
  const k = r.map.pairs.findIndex(p => r.A.columns[p.a].name === 'Tutar');
  assert.equal(pairName(r, k), 'Tutar (TL)');
  const sh = diffSheets(tr, 'tr', r, { fileA: 'a.xlsx', fileB: 'b.xlsx', date: '2026-12-14' });
  const heads = n => sh[n].rows[0].map(c => (typeof c === 'object' ? c.v : c));
  assert.ok(heads('Eklenenler').includes('Tutar (TL)') && heads('Kalkanlar').includes('Tutar (TL)'), 'iki sayfa aynı başlık');
  assert.ok(!heads('Kalkanlar').includes('Tutar'));
  assert.ok(heads('Değişenler').includes('Tutar (TL) (eski)'));
});

test('K51 yinelenen anahtarlar adıyla listelenir, eşlenen satırda kaçıncı tekrar olduğu yazılır', () => {
  const r = compare([['Kod', 'Tutar'], ['X1', 50], ['X1', 60], ['X2', 10]], [['Kod', 'Tutar'], ['X1', 70], ['X1', 60], ['X2', 10]]);
  assert.deepEqual(r.diff.dups, [{ label: 'X1', a: 2, b: 2 }]);
  assert.equal(r.diff.changed[0].dup, 1, 'değişen X1 birinci tekrar');
  assert.equal(r.diff.unchanged.find(m => m.a === 1).dup, 2);
  assert.equal(r.diff.unchanged.find(m => m.a === 2).dup, undefined, 'tekil anahtarda işaret yok');
  const n = resultNotes(tr, r).find(x => x.code === 'dupKeys');
  assert.match(noteText(tr, n.code, n.args).text, /X1 \(eski 2, yeni 2 satır\)/);
  assert.match(noteText(en, 'dupKeys', resultNotes(en, r).find(x => x.code === 'dupKeys').args).text, /X1 \(old 2, new 2 rows\)/);
});

test('K72 yinelenen "Grup" yerine benzersiz anahtar; kısmen boş sütun bileşik anahtara girer', () => {
  // İncelemedeki dosya: "Ara Toplam" satırı artık veri sayılmadığı için Kod tek başına benzersiz
  const sa = [['Grup', 'Kod', 'Tutar'], ['G1', 'A', 100], ['G1', 'B', 200], ['Ara Toplam', null, 300], ['G2', 'C', 50]];
  const sb = [['Grup', 'Kod', 'Tutar'], ['G1', 'A', 120], ['G1', 'B', 240], ['Ara Toplam', null, 360], ['G2', 'C', 50]];
  const r = compare(sa, sb);
  assert.equal(keyText(tr, r), '"Kod" iki dosyada da her satır için benzersiz.');
  // Gerçek veri satırında boş Kod: tek başına anahtar olamaz ama Grup + Kod satırları benzersiz kılar
  const a = [['Grup', 'Kod', 'Tutar'], ['G1', 'A', 1], ['G1', null, 2], ['G2', 'C', 3], ['G2', 'D', 4]];
  const b = [['Grup', 'Kod', 'Tutar'], ['G1', 'A', 1], ['G1', null, 5], ['G2', 'C', 3], ['G2', 'D', 4]];
  const r2 = compare(a, b);
  assert.equal(r2.key.reason, 'combo'); assert.equal(r2.diff.dupKeys, false);
  assert.equal(r2.diff.changed.length, 1); assert.equal(r2.diff.added.length + r2.diff.removed.length, 0);
});
