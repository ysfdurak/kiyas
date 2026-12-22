// Gerçek dosya denemesi (22 Aralık 2026): başkalarının yayımladığı dosyalarda çıkan hatalar. Veriler küçültülmüş ve yeniden yazılmıştır; yapı gerçektir.
// Kaynaklar ve tam sonuçlar: docs/GERCEK_DOSYA_TESTLERI.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { compare, toTable } from '../web/js/core.js';
import { readCsv, readWorkbook, otherChangedSheets } from '../web/js/read.js';
import { makeT, summaryText, resultNotes } from '../web/js/i18n.js';
import { loadXls } from '../mcp/files.mjs';

const tr = makeT('tr'), enc = s => new TextEncoder().encode(s), csv = s => readCsv(enc(s)).sheets[0].rows;
const adlar = R => R.key.cols.map(k => R.A.columns[R.map.pairs[k].a].name), kod = R => resultNotes(tr, R).map(n => n.code);
const sayim = R => [R.diff.changed.length, R.diff.added.length, R.diff.removed.length];

// Kamu birim fiyat cetveli: önce içindekiler ve açıklama sayfası, her sayfada yinelenen başlık + sayfa numarası, pozsuz bölüm satırları, "101.10" kodu
function cetvel({ ek = false, zam = 1 } = {}) {
  const r = [[], [null, null, 'İÇİNDEKİLER'], ...Array.from({ length: 50 }, (_, i) => [null, `  ${i + 1}00 Bölüm adı`]), []], bas = ['Sıra No', 'Poz No', 'İŞİN ÇEŞİDİ', 'Birimi', 'Birim Fiyatı\n (TL)'];
  let n = 0; r.push(bas);
  for (let b = 1; b <= 4; b++) {
    if (b > 1) { r.push([null, null, b]); r.push([...bas]); }
    r.push([null, null, `${b} - BÖLÜM ÇALIŞMALARI`]); r.push([null, b * 100, 'Ortak açıklama']);
    for (let i = 1; i <= 12; i++) { r.push([++n, `${b}01.${i}`, `İş ${b}/${i}`, 'Ha', b * 1000 + i * (b === 2 && i === 3 ? zam : 1)]); if (ek && b === 1 && i === 2) r.push([++n, 'YENİ.1', 'Yeni iş', 'Ha', 999]); }
    r.push([++n, null, 'Pozu olmayan ama sıra numarası alan satır', 'Adet', null]);
  }
  return r;
}
test('cetvel: başlık içindekilerden sonra bulunur, sayfa başlıkları ve numaraları veri sayılmaz', () => {
  const T = toTable(cetvel()); assert.equal(T.columns[1].name, 'Poz No'); assert.equal(T.pageHeads, 3);
  assert.ok(!T.rows.some(r => r.filter(v => v != null).length === 1 && /^\d+$/.test(String(r.find(v => v != null)))));
});
test('cetvel: sıra numarası değil Poz No anahtardır; araya giren iş altındaki satırları "değişti" göstermez', () => {
  const R = compare(cetvel(), cetvel({ ek: true, zam: 2 }));
  assert.deepEqual(adlar(R), ['Poz No']); assert.deepEqual(sayim(R), [1, 1, 0]);
  assert.ok(R.diff.changed.every(m => m.cells.length), 'değişen satırın değişen hücresi vardır'); assert.ok(kod(R).includes('seq'));
});
test('kod sütunundaki "101.1" ile "101.10" iki ayrı pozdur', () => {
  const R = compare(cetvel(), cetvel()); assert.equal(R.key.unique, true); assert.deepEqual(sayim(R), [0, 0, 0]);
});
test('başka anahtar yoksa sıra numarası yine kullanılır', () => {
  const a = [['No', 'Depo', 'Tutar'], [1, 'Gebze', 5], [2, 'Gebze', 7], [3, 'Tuzla', 9], [4, 'Tuzla', 9]];
  assert.deepEqual(adlar(compare(a, a.map(r => [...r]))), ['No']);
});
test('İngilizce ondalık (değişken basamaklı) Türkçe binlik sanılmaz', () => {
  const t = 'Yer,Olcum\nA,40.7672726\nB,-14.271\nC,30.295064\n', R = compare(csv(t), csv(t.replace('30.295064', '30.5')));
  assert.equal(R.styleAsk.length, 0); assert.ok(Math.abs(R.bridge.oldTotal - 56.7913366) < 1e-9);
});
test('"20260315" tarihtir: toplanmaz, ikinci anahtar olabilir', () => {
  const g = f => csv('Tarih,Depo,Adet\n' + ['20260314', '20260315', '20260316', '20260317', '20260318'].flatMap(d => ['GBZ', 'TZL'].map(x => `${d},${x},${f(d, x)}`)).join('\n'));
  const R = compare(g(() => 5), g((d, x) => (d === '20260316' && x === 'TZL' ? 8 : 5)));
  assert.equal(R.A.columns[0].type, 'date'); assert.deepEqual(adlar(R).sort(), ['Depo', 'Tarih']); assert.deepEqual(sayim(R), [1, 0, 0]); assert.equal(R.bridge.delta, 3);
  assert.equal(toTable([['Belge', 'Adet'], ['20261350', 1], ['20260101', 2]]).columns[0].type, 'number', 'geçersiz gün varsa tarih değildir');
});
test('bitişik yazılan kimlik (POID, ItemID) anahtardır; kod sütunu toplanmaz', () => {
  const a = [['POID', 'FIPS', 'Supplier', 'Cases'], ...Array.from({ length: 6 }, (_, i) => [6001 + i, 36000 + i, i % 2 ? 'X' : 'Y', 10 * i])], b = a.map(r => [...r]); b[3][3] = 99;
  const R = compare(a, b); assert.deepEqual(adlar(R), ['POID']); assert.equal(R.A.columns[R.map.pairs[R.bridge.measure].a].name, 'Cases');
});
test('hiçbir anahtar benzersiz değilse en çok satırı bire bir eşleyen seçilir', () => {
  const h = 'Bolge,Ulke,Vaka\n', a = csv(h + 'Hubei,Çin,100\nGansu,Çin,5\n,İtalya,50\n,İspanya,20\nX,ABD,1\n'), b = csv(h + ',İtalya,60\nGansu,Çin,5\nHubei,Çin,101\nX,ABD,1\nX,ABD,2\n,İspanya,25\n');
  const R = compare(a, b); assert.equal(R.diff.changed.length, 3); assert.equal(R.diff.added.length, 1);
  const c = R.diff.changed.map(m => [R.A.rows[m.a][2], R.B.rows[m.b][2]].map(Number)); assert.ok(c.every(([x, y]) => Math.abs(x - y) <= 10), JSON.stringify(c));
});
test('toplam aynı ama başka sütun değiştiyse özet bunu söyler', () => {
  const a = [['Kod', 'Ay', 'Tutar'], ['A', 'Sep', 5], ['B', 'Oct', 6]]; assert.match(summaryText(tr, 'tr', compare(a, [a[0], ['A', 'Eyl', 5], a[2]])), /1 satırda başka sütunlar değişti/);
});
test('ters bölüyle kaçırılmış ayırıcı ("Tanzanya\\, Birleşik") sütun kaydırmaz; C:\\ ile biten hücre bozulmaz', () => {
  assert.deepEqual(csv('ad,kod\nTanzanya\\, Birleşik,TZ\nPeru,PE\n')[1], ['Tanzanya, Birleşik', 'TZ']);
  assert.deepEqual(csv('yol,kod\nC:\\Rapor\\,TZ\nD:\\,PE\n')[1], ['C:\\Rapor\\', 'TZ']);
});
test('eski .xls xlsx ile aynı değerleri verir (tarih, yüzde, metin sayı)', async () => {
  const X = await loadXls(), JSZip = createRequire(new URL('../mcp/package.json', import.meta.url))('jszip');
  const ws = X.utils.aoa_to_sheet([['Kod', 'Tarih', 'Oran', 'Tutar'], ['001', null, 0.15, 12.5], ['002', null, 0.2, 7]]);
  ws.B2 = { t: 'n', v: 46096, z: 'dd.mm.yyyy' }; ws.B3 = { t: 'n', v: 46097, z: 'dd.mm.yyyy' }; ws.C2.z = '0%'; ws.C3.z = '0%';
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Rapor'); const oku = async t => (await readWorkbook(new Uint8Array(X.write(wb, { type: 'array', bookType: t })), 'r.' + t, JSZip, loadXls)).sheets[0];
  const a = await oku('biff8').catch(() => null) || await readWorkbook(new Uint8Array(X.write(wb, { type: 'array', bookType: 'biff8' })), 'r.xls', JSZip, loadXls).then(w => w.sheets[0]), b = await oku('xlsx');
  assert.deepEqual(a.rows, b.rows); assert.deepEqual(a.rows[1], ['001', '2026-03-15', 0.15, 12.5]); assert.equal(a.pct[2], 2);
});
test('seçilmeyen sayfadaki değişiklik söylenir; boş biçimli satırlar fark sayılmaz', () => {
  const s = (name, rows, hidden) => ({ name, rows, hidden: !!hidden }), a = { sheets: [s('Özet', [[1]]), s('Ocak', [[1], []]), s('Şubat', [[1, 2]]), s('Gizli', [[1]], true)] }, b = { sheets: [s('Özet', [[2]]), s('Ocak', [[1, null]]), s('Şubat', [[1, 3]]), s('Gizli', [[9]], true)] };
  assert.deepEqual(otherChangedSheets(a, b, a.sheets[0], b.sheets[0]), ['Şubat']);
});
test('anahtarı olmayan ya da yinelenen tabloda silinen satır altındakileri "değişti" göstermez; tek hücreli satır da izlenir', () => {
  const v = [5, 5, 7, 9, 9, 4], a = [['Miktar', 'Oran'], ...v.map((x, i) => [x, x / 4 + i])], b = a.filter((r, i) => i !== 2).map(r => [...r]);
  const R = compare(a, b); assert.equal(R.diff.positional, true); assert.deepEqual(sayim(R), [0, 0, 1]); assert.equal(R.A.rowNo[R.diff.removed[0]], 3);
  const h = [['Depo', 'Adet'], ['Gebze', 1], ['Gebze', 2], ['Gebze', 3], ['Tuzla', 4], ['Tuzla', 5]], g = h.filter((r, i) => i !== 1); assert.deepEqual(sayim(compare(h, g)), [0, 0, 1]);
  const t = [['Miktar', 'Not'], [5, 1], [null, 40], [6, 2]], u = t.map(r => [...r]); u[2][1] = 41; assert.deepEqual(sayim(compare(t, u)), [1, 0, 0]);
});
test('anahtarsız listede yeri değişen ama içeriği aynı kalan satır kalktı/eklendi görünmez', () => {
  const a = [['Ad', 'Adet'], ...[3, 7, 7, 9, 12, 5, 5, 8].map((x, i) => ['D' + (i % 3), x])], b = [a[0], a[8], ...a.slice(1, 8)];
  a.push([...a[1]]); b.push([...a[1]]);
  assert.deepEqual(sayim(compare(a, b)), [0, 0, 0]);
});
