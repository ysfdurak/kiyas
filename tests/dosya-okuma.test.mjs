// Portföy denetimi, C paketi (23 Aralık 2026): dosya okunurken sessizce kaybolan bilgi. KIY-01 … KIY-05.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { compare, toTable } from '../web/js/core.js';
import { readCsv, readWorkbook, readHtml, isHtml, readXlsxEntries } from '../web/js/read.js';
import { makeT, summaryText, resultNotes } from '../web/js/i18n.js';

const tr = makeT('tr'), en = makeT('en'), enc = s => new TextEncoder().encode(s), kod = R => resultNotes(tr, R).map(n => n.code);
const sayim = R => [R.diff.changed.length, R.diff.added.length, R.diff.removed.length];
const adlar = R => R.key.cols.map(k => R.A.columns[R.map.pairs[k].a].name);
const kopya = r => r.map(x => [...x]);

test('KIY-01 başlıksız liste: ilk satır da kıyasa girer ve başlık olmadığı söylenir', () => {
  const a = Array.from({ length: 59 }, (_, i) => [`K${i + 1}`, ['Hadımköy', 'Gebze', 'Çorlu'][i % 3], 700 + i * 13]), b = kopya(a); b[0][2] += 5000;
  const R = compare(a, b); assert.deepEqual(sayim(R), [1, 0, 0]); assert.equal(R.A.rows.length, 59); assert.ok(kod(R).includes('noHeader'));
  const csv = x => readCsv(enc(x.map(r => r.join(';')).join('\n'))).sheets[0].rows;
  assert.deepEqual(sayim(compare(csv(a), csv(b))), [1, 0, 0]);
});
test('KIY-01 başlıklı tablolar başlıklı kalır (yıl, gün, metin, tarih başlıkları)', () => {
  const veri = f => Array.from({ length: 6 }, (_, i) => f(i));
  for (const [ad, r] of Object.entries({
    metin: [['Kod', 'Depo', 'Tutar'], ...veri(i => [`K${i}`, 'Gebze', i * 7])], yil: [['Kalem', 2024, 2025, 2026], ...veri(i => [`Kalem ${i}`, i * 9, i, i * 3])],
    tekYil: [['Kalem', 2026], ...veri(i => [`Kalem ${i}`, i * 900])], gun: [['Depo', 1, 2, 3, 4], ...veri(i => [`Depo ${i}`, i, i * 2, 5, 9])],
    metinTablo: [['Ad', 'Şehir'], ...veri(i => [`Kişi ${i}`, 'Ankara'])], kodluBaslik: [['Kod1', 'Kod2'], ...veri(i => [`A-${i}`, `B-${i}`])], tarih: [['Depo', '2026-01-01', '2026-02-01'], ...veri(i => [`D${i}`, i, i * 4])]
  })) assert.equal(toTable(r).noHeader, false, ad);
});
test('KIY-02 #YOK ve #BAŞV!: boş sayılmaz, özet "kesin değil" der; CSV ve İngilizce de', () => {
  const a = [['Kod', 'Tutar'], ...Array.from({ length: 20 }, (_, i) => [`K${i + 1}`, 1000 + i])], b = kopya(a); b[5][1] = '#N/A'; b[10][1] = '#BAŞV!';
  const R = compare(a, b); assert.match(summaryText(tr, 'tr', R), /^Kesin değil: 2 hücre hata veriyor\./); assert.match(summaryText(en, 'en', R), /^Not certain: 2 cells have errors\./);
  assert.deepEqual(R.B.errs.map(e => [e.row, e.code]), [[6, '#N/A'], [11, '#REF!']]); assert.equal(R.B.columns[1].type, 'number');
  assert.equal(compare(a, kopya(a)).B.errs.length, 0); assert.ok(!/Kesin/.test(summaryText(tr, 'tr', compare(a, kopya(a)))));
  // İki sürümde aynı hata: değişiklik değildir, yine söylenir
  assert.deepEqual(sayim(compare(b, kopya(b))), [0, 0, 0]); assert.ok(kod(compare(b, kopya(b))).includes('errCells'));
});
test('KIY-02 xlsx hata hücresi okunur', async () => {
  const x = { 'xl/workbook.xml': '<workbook><sheets><sheet name="S" r:id="r1"/></sheets></workbook>', 'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="r1" Target="worksheets/s.xml"/></Relationships>',
    'xl/worksheets/s.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="e"><v>#N/A</v></c></row></sheetData></worksheet>' };
  assert.deepEqual((await readXlsxEntries(p => p in x, async p => x[p])).sheets[0].rows[0], ['#N/A']);
});
test('KIY-03 depo-gün tablosu: Gün anahtara girer; 93 satırın hepsi arttı', () => {
  const t = f => [['Depo', 'Gün', 'Adet'], ...['Gebze', 'Tuzla', 'Çorlu'].flatMap((d, k) => Array.from({ length: 31 }, (_, g) => [d, g + 1, 300 + k * 90 + ((g * 37) % 60) + f]))];
  const R = compare(t(0), t(7)); assert.deepEqual(adlar(R).sort(), ['Depo', 'Gün']); assert.deepEqual(sayim(R), [93, 0, 0]); assert.equal(R.bridge.delta, 651); assert.ok(!kod(R).includes('seq'));
});
test('KIY-03 anahtar benzersiz değilse özet kesin konuşmaz', () => {
  const a = [['Depo', 'Tutar'], ['Gebze', 5], ['Gebze', 9], ['Tuzla', 4], ['Tuzla', 6]], b = kopya(a); b[1][1] = 50;
  assert.match(summaryText(tr, 'tr', compare(a, b)), /^Kesin değil: satırlar tek tek tanınamadı/);
});
test('KIY-04 .xls adlı web sayfası tablo olarak okunur (Türkçe harf, rowspan, x:num)', async () => {
  const JSZip = createRequire(new URL('../mcp/package.json', import.meta.url))('jszip');
  const h = z => `<html><head><style>td{x:1}</style></head><body><table><tr><td>Baslik</td></tr></table><table border=1><tr><th>Kod</th><th>Depo</th><th>Tutar</th></tr>${Array.from({ length: 10 }, (_, i) => `<tr><td>K${i}</td>${i % 5 ? '' : `<td rowspan="5">${i ? '&Ccedil;orlu' : 'Had&#305;mk&ouml;y'}</td>`}<td x:num="${1000.5 + i + z}">1.000,50</td></tr>`).join('')}</table></body></html>`;
  const oku = async z => (await readWorkbook(enc(h(z)), 'rapor.xls', JSZip)).sheets[0].rows, R = compare(await oku(0), await oku(500));
  assert.deepEqual(sayim(R), [10, 0, 0]); assert.equal(R.bridge.delta, 5000); assert.equal(R.A.rows[9][1], 'Çorlu'); assert.equal(R.A.rows[1][1], 'Hadımköy');
  await assert.rejects(readWorkbook(enc('<html><body>Oturum süresi doldu</body></html>'), 'rapor.xls', JSZip), e => e.code === 'webPage');
  await assert.rejects(readWorkbook(enc('<?xml version="1.0"?><Workbook xmlns="urn:x"></Workbook>'), 'rapor.xls', JSZip), e => e.code === 'webPage');
  assert.equal(isHtml('Kod;Not\nA;<b>kalın</b>'), false); assert.equal(readHtml('<table><tr><td>a<td>b<tr><td>c<td>d</table>').sheets[0].rows.length, 2);
});
test('KIY-04 büyük HTML (50.000 satır) 10 saniyenin altında okunur', () => {
  const s = '<table><tr><td>Kod</td><td>Tutar</td></tr>' + Array.from({ length: 50000 }, (_, i) => `<tr><td>K${i}</td><td>${i}</td></tr>`).join('') + '</table>', t = Date.now();
  assert.equal(readHtml(s).sheets[0].rows.length, 50001); assert.ok(Date.now() - t < 10000);
});
test('KIY-05 dikey birleşik hücre alttaki satırlara yazılır; kaynak ve iki satırlı başlık bozulmaz', () => {
  const a = [['Depo', 'Kalem', 'Tutar'], ...['Gebze', 'Çorlu'].flatMap((d, k) => [[d, 'Personel', 100 + k], [null, 'Enerji', 50 + k], [null, 'Kira', 70 + k]])]; a.merges = [{ r1: 1, r2: 3, c: 0 }, { r1: 4, r2: 6, c: 0 }];
  const b = kopya(a); b.merges = a.merges; b[4][2] += 777;
  const R = compare(a, b); assert.deepEqual(adlar(R).sort(), ['Depo', 'Kalem']); assert.equal(R.A.merged, 4); assert.ok(kod(R).includes('merged')); assert.equal(a[2][0], null);
  const D = compare(a, b, { dim: 'Depo' }).bridge.byDim.find(x => x.label === 'Çorlu'); assert.equal(D.net, 777);
  const iki = [['Depo', 'Tutar', null], [null, 'Plan', 'Gerçek'], ['Gebze', 5, 6], ['Tuzla', 7, 8]]; iki.merges = [{ r1: 0, r2: 1, c: 0 }];
  assert.deepEqual(toTable(iki).columns.map(c => c.name), ['Depo', 'Tutar Plan', 'Tutar Gerçek']);
});
