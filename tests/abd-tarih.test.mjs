// ABD'den gelen CSV (ay/gün/yıl) ile aynı verinin Excel'i: tarih sırası sütun için bir kez belirlenir (22 Aralık 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, parseDate, dateOrder } from '../web/js/core.js';

const H = ['Order', 'Date', 'Sales'], iso = (m, d) => `2024-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const kur = (gunler, yaz) => [H, ...gunler.map(([m, d], i) => [`N${i}`, yaz(m, d), 10 + i])];
const degisen = r => r.diff.changed.length;

test('ay/gün/yıl CSV, gerçek tarihli Excel ile aynı görünür', () => {
  const g = [[1, 25], [1, 2], [3, 4], [12, 11]];
  const r = compare(kur(g, (m, d) => `${m}/${d}/2024`), kur(g, iso));
  assert.equal(r.A.columns[1].type, 'date'); assert.equal(degisen(r), 0);
});
test('sıra değerden anlaşılmıyorsa öbür dosya söyler', () => {
  const g = [[1, 2], [3, 4], [5, 6], [7, 9]];
  assert.equal(degisen(compare(kur(g, (m, d) => `${m}/${d}/2024`), kur(g, iso))), 0);
  assert.equal(degisen(compare(kur(g, iso), kur(g, (m, d) => `${m}/${d}/24`))), 0);
  assert.equal(degisen(compare(kur(g, (m, d) => `${d}/${m}/2024`), kur(g, iso))), 0);
});
test('Türkçe tarih yazımı değişmedi', () => {
  assert.equal(parseDate('02.03.2024'), '2024-03-02'); assert.equal(parseDate('2/3/2024'), '2024-03-02');
  assert.equal(dateOrder(['02.03.2024', '05.06.2024']).order, 'dmy');
  assert.equal(parseDate('3/22/2020 5:30 PM', 'mdy'), '2020-03-22 17:30'); assert.equal(parseDate('3/22/20', 'mdy'), '2020-03-22');
});
test('aylık liste (1/1, 2/1, 3/1) ay başta okunur', () => assert.deepEqual(dateOrder(['1/1/2024', '2/1/2024', '3/1/2024']), { order: 'mdy', sure: true }));
test('gerçek bir tarih değişikliği yine bulunur', () => {
  const g = [[1, 25], [1, 2], [3, 4]], b = kur(g, iso); b[2][1] = iso(1, 3);
  assert.equal(degisen(compare(kur(g, (m, d) => `${m}/${d}/2024`), b)), 1);
});
