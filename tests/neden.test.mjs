// Neden değişti (fiyat/miktar), formül yerine sayı, bütün sayfalar (22 Aralık 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { compare, sheetPairs, sheetRow } from '../web/js/core.js';
import { readWorkbook } from '../web/js/read.js';
import { makeT, pvText, resultNotes, noteText } from '../web/js/i18n.js';
import { buildXlsx, diffSheets } from '../web/js/export.js';
const JSZip = createRequire(new URL('../mcp/package.json', import.meta.url))('jszip'), tr = makeT('tr'), en = makeT('en');
const H = ['Kod', 'Miktar', 'Birim Fiyat', 'Tutar'], tablo = l => [H, ...l.map(([k, q, u, z]) => [k, q, u, z ?? +(q * u).toFixed(2)])], yakin = (x, y) => assert.ok(Math.abs(x - y) < 0.006, `${x} ≠ ${y}`);
const eski = [['A', 10, 5.5], ['B', 20, 2.25], ['C', 7, 9.1], ['D', 30, 1.75], ['E', 12, 4.4], ['F', 9, 3.3]], yeni = [['A', 10, 6.5], ['B', 25, 2.25], ['C', 8, 10.1], ['D', 30, 1.75], ['E', 12, 4.4], ['G', 5, 8.8]];

test('fiyat ve miktar etkisi: yalnız fiyat, yalnız miktar, ikisi birden; toplamı değişen satırların farkıdır', () => {
  const R = compare(tablo(eski), tablo(yeni)); yakin(R.pv.price, 10 + 8 * 1); yakin(R.pv.volume, 5 * 2.25 + 1 * 9.1); yakin(R.pv.other, 0); yakin(R.pv.price + R.pv.volume + R.pv.other, R.bridge.changed);
  assert.match(pvText(tr, 'tr', R), /\+18,00 kadarı fiyattan \(Birim Fiyat\), \+20,35 kadarı miktardan \(Miktar\)\.$/); assert.match(pvText(en, 'en', R), /from price/);
  assert.ok(JSON.stringify(diffSheets(tr, 'tr', R, { fileA: 'a', fileB: 'b', date: '' })).includes('Fiyattan'));
});
test('rastgele 200 tablo: fiyat + miktar + diğer = değişen satırların farkı', () => {
  let s = 7; const rd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 200; i++) { const a = Array.from({ length: 8 }, (_, k) => ['K' + k, 2 + Math.floor(rd() * 90), +(1.5 + rd() * 80).toFixed(2)]), b = a.map(r => [r[0], rd() < 0.5 ? r[1] : 2 + Math.floor(rd() * 90), rd() < 0.5 ? r[2] : +(1.5 + rd() * 80).toFixed(2)]);
    const R = compare(tablo(a), tablo(b)); if (R.pv) yakin(R.pv.price + R.pv.volume + R.pv.other, R.bridge.changed); }
});
test('elle düzeltilmiş tutar "diğer"de görünür; hesap yoksa cümle de yok', () => {
  const y = yeni.map(r => [...r]); y[3][3] = 152.5; const R = compare(tablo(Array.from({ length: 30 }, (_, i) => ['Z' + i, 3 + i, 1.5 + i / 4]).concat(eski)), tablo(Array.from({ length: 30 }, (_, i) => ['Z' + i, 3 + i, 1.5 + i / 4]).concat(y))); yakin(R.pv.other, 100); assert.match(pvText(tr, 'tr', R), /Kalan \+100/);
  assert.equal(compare([['Kod', 'Tutar'], ['A', 1], ['B', 2]], [['Kod', 'Tutar'], ['A', 4], ['B', 2]]).pv, null);
});
const kitap = async (sayfalar) => { const z = await JSZip.loadAsync(await buildXlsx(JSZip, Object.fromEntries(Object.entries(sayfalar).map(([k, r]) => [k, { rows: r.map(x => x.map(v => (v && v.f ? v.v : v))) }]))));
  let i = 0; for (const r of Object.values(sayfalar)) { const p = `xl/worksheets/sheet${++i}.xml`; let x = await z.file(p).async('string'); r.forEach((row, ri) => row.forEach((v, ci) => { if (v && v.f) { const ref = String.fromCharCode(65 + ci) + (ri + 1); x = x.replace(new RegExp(`(<c r="${ref}"[^>]*>)<v>`), `$1<f>${v.f}</f><v>`); } })); z.file(p, x); }
  return readWorkbook(await z.generateAsync({ type: 'uint8array' }), 'x.xlsx', JSZip); };
const F = (q, u, f = true) => (f ? { f: 'B2*C2', v: q * u } : q * u), fl = (sil, n = 10) => [H, ...Array.from({ length: n }, (_, i) => ['K' + i, 2 + i, 1.5 + i, F(2 + i, 1.5 + i, !sil(i))])];
const kiyas = async (a, b) => { const x = (await kitap({ S: a })).sheets[0], y = (await kitap({ S: b })).sheets[0]; return compare(x.rows, y.rows, {}, { fxA: x.fx, fxB: y.fx }); };
test('formül yerine yazılmış sayı, değeri aynı olsa da söylenir; satırı ve sütunu yazılır', async () => {
  const R = await kiyas(fl(() => false), fl(i => i === 3)); assert.equal(R.fxLoss.n, 1); assert.equal(R.fxLoss.all, false); const n = resultNotes(tr, R).find(x => x.code === 'fxLost'); assert.match(noteText(tr, n.code, n.args).text, /satır 5 Tutar/);
});
test('bütün formüller gittiyse tek bilgi notu; formüller duruyorsa not yok', async () => {
  const R = await kiyas(fl(() => false), fl(() => true)); assert.equal(R.fxLoss.all, true); assert.ok(resultNotes(tr, R).some(n => n.code === 'fxAll')); assert.equal((await kiyas(fl(() => false), fl(() => false))).fxLoss, null);
});
test('bütün sayfalar: ada, sonra dönemsiz ada göre eşlenir; tek kalanlar yazılır; karşılaştırılamayan "aynı" sayılmaz', () => {
  const s = (name, rows, hidden) => ({ name, rows, hidden }), T = tablo(eski), U = tablo(yeni);
  const P = sheetPairs({ sheets: [s('Özet', T), s('Şubat 2026', T), s('FY25_Data', T), s('Eski', T), s('Gizli', T, true)] }, { sheets: [s('FY26_Data', U), s('özet', T), s('Mart 2026', U), s('Yeni', T)] });
  assert.deepEqual(P.pairs.map(([a, b]) => [a.name, b.name]), [['Özet', 'özet'], ['Şubat 2026', 'Mart 2026'], ['FY25_Data', 'FY26_Data']]); assert.deepEqual(P.onlyA, ['Eski']); assert.deepEqual(P.onlyB, ['Yeni']);
  const r = sheetRow('a', 'b', compare(T, U)); assert.deepEqual([r.changed, r.added, r.removed, r.measure], [3, 1, 1, 'Tutar']); assert.equal(sheetRow('a', 'b', compare([['X', 'Y'], ['a', 1]], [['P', 'Q'], ['z', 'w']])).ok, false);
});
