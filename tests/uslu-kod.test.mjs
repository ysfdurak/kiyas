// 10E4 gibi raf ve ürün kodları sayı okunmaz (1 Ocak 2027): 10E4 ile 1E5 aynı 100000 oluyor, kodun değiştiği görünmüyordu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare } from '../web/js/core.js';

const H = ['Raf', 'Adet'], kiyas = (a, b, h = H) => { const r = compare([h, ...a], [h, ...b]); return { tur: r.A.columns[0].type, anahtar: r.key.cols.map(k => h[r.map.pairs[k].a]), degisen: r.diff.changed.length, yeni: r.diff.added.length, kalkan: r.diff.removed.length }; };

test('kod değişikliği gizlenmez: 10E4 gider, 1E5 gelir', () => {
  assert.deepEqual(kiyas([['10E4', 5], ['3E1', 7], ['2E3', 1]], [['1E5', 5], ['3E1', 7], ['2E3', 1]]), { tur: 'text', anahtar: ['Raf'], degisen: 0, yeni: 1, kalkan: 1 });
  assert.deepEqual(kiyas([['10E4', 5], ['1e5', 7], ['1200', 1]], [['10E4', 5], ['1e5', 9], ['1200', 1]]), { tur: 'text', anahtar: ['Raf'], degisen: 1, yeni: 0, kalkan: 0 });
});
test('300 satırda yalnız aynı sayıya düşen kod değişir, tek fark o satırdır', () => {
  const s = Array.from({ length: 300 }, (_, i) => [`${10 + i % 90}E${i % 9}`, i % 7, 'R' + i]), h = ['Raf', 'Adet', 'Ad'], b = s.map(r => r.slice()); s[40][0] = '10E4'; b[40][0] = '1E5';
  const r = kiyas(s, b, h); assert.equal(r.tur, 'text'); assert.equal(r.degisen + r.yeni, 1);
});
test('öbür dosyada ondalıklı ya da eksi sayı taşıyan sütun ölçümdür, 1E5 sayı okunur; yalnız tam sayıysa fark gizlenmez', () => {
  const h = ['Ad', 'Ölçüm'], A = [['A', '1E5'], ['B', '2E3'], ['C', '12']], f = b => { const r = compare([h, ...A], [h, ...b]); return [r.diff.changed.length, r.diff.added.length, r.diff.removed.length]; };
  assert.deepEqual(f([['A', '1E+05'], ['B', '2000'], ['C', '12,5']]), [1, 0, 0]); assert.deepEqual(f([['A', 100000], ['B', 2000], ['C', -12]]), [1, 0, 0]);
  assert.deepEqual(f([['A', '1E+05'], ['B', '2E+03'], ['C', '12']]), [2, 0, 0], 'Excel 1E5 kodunu da böyle yazar');
});
test('gerçek bilimsel gösterim sayı okunur', () => {
  for (const [a, b] of [['1.5E+06', '1500000'], ['1E+05', '100000'], ['2.5e3', '2500']]) assert.deepEqual(kiyas([['A', a], ['B', '1E5'], ['C', '12']], [['A', b], ['B', '1E5'], ['C', '12']], ['Kod', 'Ölçüm']).degisen, 0, a);
  assert.equal(kiyas([['A', '1E3'], ['B', '2E3']], [['A', '1000'], ['B', '2E3']], ['Kod', 'Tutar']).degisen, 0);
});
