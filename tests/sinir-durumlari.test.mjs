// Eşleştirme sınır durumları (denetim GH-019): boş anahtar, Türkçe büyük/küçük harf, baştaki sıfır,
// fazladan boşluk, çoklu eşleşme raporu ve büyük dosya süresi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, toTable, mapColumns, guessKey, diffTables } from '../web/js/core.js';

const kiyasla = (a, b, o = {}) => { const A = toTable(a), B = toTable(b), map = mapColumns(A, B); const key = o.key ? { cols: o.key } : guessKey(A, B, map); return { A, B, map, key, d: diffTables(A, B, map, { key: key.cols, ...o }) }; };

test('GH-019 boş anahtarlı satırlar birbirine eşlenmez, sessizce "aynı" sayılmaz', () => {
  const head = ['Kod', 'Tutar'];
  const { d } = kiyasla([head, ['', 10], ['', 20], ['K1', 5]], [head, ['', 99], ['K1', 5]], { key: [0] });
  // İki tarafta da boş anahtar var: bunlar ya yinelenen anahtar olarak işaretlenmeli ya da eşleşmeden ayrı raporlanmalı.
  const sessiz = d.changed.length === 0 && d.added.length === 0 && d.removed.length === 0;
  assert.ok(!sessiz, 'boş anahtarlı farklı satırlar "fark yok" çıkmamalı');
});

test('GH-019 Türkçe büyük/küçük harf: "İSTANBUL" ile "istanbul", "IĞDIR" ile "ığdır" harf duyarsız modda aynı', () => {
  const head = ['Şehir', 'Adet'];
  const a = [head, ['İSTANBUL', 1], ['IĞDIR', 2], ['İZMİR', 3]];
  const b = [head, ['istanbul', 1], ['ığdır', 2], ['izmir', 3]];
  const { d } = kiyasla(a, b, { key: [0], ci: true });
  assert.equal(d.added.length + d.removed.length, 0, 'Türkçe harf eşlemesi (İ→i, I→ı) doğru');
});

test('GH-019 anahtardaki baştaki/sondaki boşluk eşleşmeyi bozmaz', () => {
  const head = ['Kod', 'Tutar'];
  const { d } = kiyasla([head, ['K1 ', 5], [' K2', 6]], [head, ['K1', 5], ['K2', 6]], { key: [0] });
  assert.equal(d.added.length + d.removed.length + d.changed.length, 0);
});

test('GH-019 baştaki sıfır: "001" ile 1 aynı anahtar değildir (sicil/ürün kodu kaybolmasın)', () => {
  const head = ['Sicil', 'Ad'];
  const { d } = kiyasla([head, ['001', 'Ali'], ['1', 'Veli']], [head, ['001', 'Ali'], ['1', 'Veli']], { key: [0] });
  assert.equal(d.changed.length, 0);
  assert.equal(d.added.length + d.removed.length, 0);
  assert.notEqual(d.dupKeys, true, '"001" ve "1" yinelenen anahtar sayılmamalı');
});

test('GH-019 yinelenen anahtar sonuçta işaretlenir (çoklu eşleşme ayrı raporlanır)', () => {
  const r = compare([['Kod', 'Tutar'], ['X', 1], ['X', 2], ['Y', 3]], [['Kod', 'Tutar'], ['X', 1], ['Y', 3]]);
  assert.equal(r.key.unique, false);
  assert.ok(r.diff.dupKeys || r.key.dupA > 0, 'kullanıcı yinelenen anahtarı görür');
});

test('GH-019 büyük dosya: 50.000 satır × 6 sütun 10 saniyede kıyaslanır', () => {
  const head = ['Kod', 'Depo', 'Ürün', 'Adet', 'Tutar', 'Tarih'];
  const satir = (i, k = 0) => [`K${i}`, `D${i % 7}`, `Ürün ${i}`, i % 13, (i * 3.5 + k).toFixed(2), '2026-11-' + String((i % 28) + 1).padStart(2, '0')];
  const a = [head, ...Array.from({ length: 50_000 }, (_, i) => satir(i))];
  const b = [head, ...Array.from({ length: 50_000 }, (_, i) => satir(i, i % 1000 === 0 ? 1 : 0))];
  const t0 = performance.now();
  const r = compare(a, b);
  const sure = performance.now() - t0;
  assert.equal(r.diff.changed.length, 50, '1000\'de bir satır değişti');
  assert.ok(sure < 10_000, `süre ${Math.round(sure)} ms`);
});
