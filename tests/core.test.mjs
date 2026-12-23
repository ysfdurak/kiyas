// Çekirdek ve okuyucu testleri: node --test tests/   (mcp klasöründe: npm test)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { compare, toTable, mapColumns, guessKey, diffTables, bridge, parseNumber, parseDate, findHeader } from '../web/js/core.js';
import { readWorkbook, readCsv, serialToDate, isDateFormat } from '../web/js/read.js';
import { sampleRows } from '../web/js/sample.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const JSZip = createRequire(path.join(here, '../mcp/package.json'))('jszip');
const name = (T, k, map) => T.columns[map.pairs[k].a].name;

test('örnek: başlık, toplam satırı, yeniden adlandırılmış sütun, anahtar, fark ve köprü', () => {
  for (const lang of ['tr', 'en']) {
    const S = sampleRows(lang), r = compare(S.a, S.b);
    assert.equal(r.A.headerRow, 3, 'üstteki rapor başlığı atlanır');
    assert.equal(r.A.skippedTotals, 1, 'genel toplam satırı kıyasa girmez');
    const amount = r.map.pairs.find(p => r.B.columns[p.b].name === (lang === 'tr' ? 'Tutar (TL)' : 'Amount (TRY)'));
    assert.ok(amount && amount.how === 'similar', 'yeniden adlandırılan sütun eşleşir');
    assert.deepEqual(r.key.cols.map(k => name(r.A, k, r.map)), [lang === 'tr' ? 'Kalem No' : 'Item No']);
    assert.equal(r.diff.changed.length, 12); assert.equal(r.diff.added.length, 3); assert.equal(r.diff.removed.length, 2);
    const b = r.bridge;
    assert.equal(b.oldTotal + b.added + b.changed - b.removed, b.newTotal, 'köprü kapanır');
  }
});

test('satır sırası karışık aynı tablo: fark yok (hücre hücre karşılaştırmanın yanıldığı durum)', () => {
  const head = [['Kod', 'Ad', 'Tutar']], rows = Array.from({ length: 50 }, (_, i) => [`A${i}`, `Ürün ${i}`, i * 10]);
  const shuffled = [...rows].reverse();
  const r = compare([...head, ...rows], [...head, ...shuffled]);
  assert.equal(r.diff.changed.length + r.diff.added.length + r.diff.removed.length, 0);
});

test('araya satır eklenince yalnız o satır "eklendi"', () => {
  const head = [['Kod', 'Ad', 'Tutar']], rows = Array.from({ length: 20 }, (_, i) => [`A${i}`, `Ürün ${i}`, i * 10]);
  const b = [...rows.slice(0, 5), ['YENİ', 'Yeni ürün', 999], ...rows.slice(5)];
  const r = compare([...head, ...rows], [...head, ...b]);
  assert.equal(r.diff.added.length, 1); assert.equal(r.diff.changed.length, 0); assert.equal(r.diff.removed.length, 0);
  assert.equal(r.B.rows[r.diff.added[0]][0], 'YENİ');
});

test('anahtar: tek sütun benzersiz değilse en kısa benzersiz kombinasyon', () => {
  const head = [['Depo', 'Ay', 'Tutar']], a = [], b = [];
  ['Gebze', 'Tuzla'].forEach(d => ['Ocak', 'Şubat', 'Mart'].forEach((m, i) => { a.push([d, m, 100 + i]); b.push([d, m, 100 + i + (d === 'Tuzla' && m === 'Mart' ? 50 : 0)]); }));
  const r = compare([...head, ...a], [...head, ...b]);
  assert.deepEqual(r.key.cols.map(k => name(r.A, k, r.map)).sort(), ['Ay', 'Depo']);
  assert.equal(r.key.reason, 'combo');
  assert.equal(r.diff.changed.length, 1);
});

test('yinelenen anahtar sessizce yutulmaz', () => {
  const head = [['Kod', 'Tutar']];
  const A = toTable([...head, ['X', 1], ['X', 2], ['Y', 3]]), B = toTable([...head, ['X', 1], ['X', 5], ['Y', 3]]);
  const map = mapColumns(A, B), key = guessKey(A, B, map);
  assert.equal(key.unique, false); assert.equal(key.dupA, 1);
  const d = diffTables(A, B, map, { key: key.cols });
  assert.equal(d.dupKeys, true); assert.equal(d.changed.length, 1, 'sırayla eşlenir: 2. X değişti');
});

test('tolerans ve büyük/küçük harf seçenekleri', () => {
  const A = toTable([['Kod', 'Ad', 'Tutar'], ['a', 'Kalem', 10.004], ['b', 'Koli', 5]]), B = toTable([['Kod', 'Ad', 'Tutar'], ['a', 'KALEM ', 10.001], ['b', 'Koli', 5]]);
  const map = mapColumns(A, B), key = guessKey(A, B, map);
  assert.equal(diffTables(A, B, map, { key: key.cols }).changed.length, 1);
  assert.equal(diffTables(A, B, map, { key: key.cols, tol: 0.01, ci: true }).changed.length, 0);
});

test('sayı ve tarih biçimleri', () => {
  assert.equal(parseNumber('1.234,56', 'tr'), 1234.56);
  assert.equal(parseNumber('1,234.56', 'en'), 1234.56);
  assert.equal(parseNumber('(1.500) TL', 'tr'), -1500);
  assert.equal(parseNumber('₺ 12.000', 'tr'), 12000);
  assert.equal(parseNumber('abc', 'tr'), null);
  assert.equal(parseDate('05.03.2026'), '2026-03-05');
  assert.equal(parseDate('2026-03-05 14:30'), '2026-03-05 14:30');
  assert.equal(parseDate('32.01.2026'), null);
  const T = toTable([['Kod', 'Tutar'], ['a', '1.234,50'], ['b', '2.000,00'], ['c', '15,25']]);
  assert.equal(T.columns[1].type, 'number'); assert.equal(T.columns[1].style, 'tr');
});

test('başlık bulma: rapor başlığı ve boş satırlar atlanır; tek satırlık tablo başlığı ilk satır', () => {
  assert.equal(findHeader([['Rapor'], ['Dönem: Mart'], [], ['Kod', 'Ad', 'Tutar'], ['a', 'b', 1], ['c', 'd', 2]]), 3);
  assert.equal(findHeader([['Kod', 'Ad'], ['a', 'b']]), 0);
});

test('köprü her zaman kapanır: rastgele 1000 çift (özellik testi)', () => {
  let seed = 7; const r = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let t = 0; t < 1000; t++) {
    const n = 1 + Math.floor(r() * 40), head = [['Kod', 'Grup', 'Tutar']];
    const a = Array.from({ length: n }, (_, i) => [`K${i}`, `G${Math.floor(r() * 4)}`, r() < 0.1 ? null : Math.round(r() * 1e6) / 100]);
    const b = a.filter(() => r() > 0.15).map(x => (r() < 0.3 ? [x[0], x[1], Math.round(r() * 1e6) / 100] : [...x]));
    for (let k = 0; k < Math.floor(r() * 5); k++) b.push([`N${t}-${k}`, `G${Math.floor(r() * 4)}`, Math.round(r() * 1e6) / 100]);
    const A = toTable([...head, ...a]), B = toTable([...head, ...b]), map = mapColumns(A, B);
    const kk = map.pairs.findIndex(p => A.columns[p.a].name === 'Kod'), mm = map.pairs.findIndex(p => A.columns[p.a].name === 'Tutar'), gg = map.pairs.findIndex(p => A.columns[p.a].name === 'Grup');
    if (mm < 0) continue; // tüm değerler boşsa sütun sayısal değil
    const d = diffTables(A, B, map, { key: [kk] }), br = bridge(A, B, map, d, mm, gg);
    const close = br.oldTotal + br.added + br.changed - br.removed;
    assert.ok(Math.abs(close - br.newTotal) < 1e-6 * Math.max(1, Math.abs(br.newTotal)), `çift ${t}: ${close} ≠ ${br.newTotal}`);
    const net = br.byDim.reduce((s, x) => s + x.net, 0);
    assert.ok(Math.abs(net - br.delta) < 1e-6 * Math.max(1, Math.abs(br.delta)), `çift ${t}: boyut toplamı farka eşit`);
  }
});

test('CSV: noktalı virgül, Türkçe sayı, Windows-1254 kodlama, tırnak içinde satır sonu', () => {
  const text = 'Kod;Açıklama;Tutar\r\nA1;"Şişe; 1 lt";1.250,50\r\nA2;"İki\nsatır";300\r\n';
  const win = new Uint8Array([...text].map(ch => ({ 'Ş': 0xDE, 'ş': 0xFE, 'İ': 0xDD, 'ı': 0xFD, 'Ç': 0xC7, 'ç': 0xE7 }[ch] ?? ch.charCodeAt(0))));
  const wb = readCsv(win, 'x');
  assert.equal(wb.delimiter, ';');
  assert.equal(wb.sheets[0].rows[0][1], 'Açıklama');
  assert.equal(wb.sheets[0].rows[1][1], 'Şişe; 1 lt');
  assert.equal(wb.sheets[0].rows[2][1], 'İki\nsatır');
  const T = toTable(wb.sheets[0].rows); assert.equal(T.columns[2].type, 'number');
});

test('xlsx okuyucu: paylaşılan ve satır içi metin, tarih biçimi, boş hücre, 1904 sistemi, gizli sayfa', async () => {
  const z = new JSZip();
  z.file('[Content_Types].xml', '<Types/>');
  z.file('xl/workbook.xml', '<workbook><workbookPr date1904="0"/><sheets><sheet name="Gizli" sheetId="2" state="hidden" r:id="rId2"/><sheet name="Veri &amp; Özet" sheetId="1" r:id="rId1"/></sheets></workbook>');
  z.file('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>');
  z.file('xl/sharedStrings.xml', '<sst><si><t>Kod</t></si><si><r><t>Tari</t></r><r><t>h</t></r></si><si><t xml:space="preserve">A &amp; B </t></si></sst>');
  z.file('xl/styles.xml', '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00 &quot;TL&quot;"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="164"/><xf numFmtId="165"/><xf numFmtId="14"/></cellXfs></styleSheet>');
  z.file('xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="3"><c r="A3" t="s"><v>2</v></c><c r="B3" t="inlineStr"><is><t>satır içi</t></is></c><c r="C3" s="1"><v>46086</v></c><c r="D3" s="2"><v>1234.5</v></c><c r="E3" t="b"><v>1</v></c><c r="F3" t="e"><v>#N/A</v></c></row></sheetData></worksheet>');
  z.file('xl/worksheets/sheet2.xml', '<worksheet><sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>');
  const bytes = new Uint8Array(await z.generateAsync({ type: 'uint8array' }));
  const wb = await readWorkbook(bytes, 'x.xlsx', JSZip);
  assert.deepEqual(wb.sheets.map(s => [s.name, s.hidden]), [['Gizli', true], ['Veri & Özet', false]]);
  const rows = wb.sheets[1].rows;
  assert.deepEqual(rows[0], ['Kod', null, 'Tarih']);
  assert.deepEqual(rows[1], [], 'boş satır korunur (satır numarası kaymaz)');
  assert.deepEqual(rows[2], ['A & B ', 'satır içi', '2026-03-05', 1234.5, 'TRUE', '#N/A'], 'hata hücresi boş sayılmaz (KIY-02)');
  assert.equal(isDateFormat('#,##0.00 "TL"'), false); assert.equal(isDateFormat('[$-41F]dd mmmm yyyy'), true);
  assert.equal(serialToDate(0, true), '1904-01-01');
  await assert.rejects(readWorkbook(new Uint8Array([0xD0, 0xCF, 0x11, 0xE0, 0, 0, 0, 0]), 'eski.xls', JSZip), e => e.code === 'xls');
});
