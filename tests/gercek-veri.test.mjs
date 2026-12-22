// Gerçek dosyalarda (SSA raporları, il bazında kredi tablosu, şirket iş kitapları) görülen düzenlerin sentetik karşılıkları.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, toTable, findHeader } from '../web/js/core.js';

test('anahtarsız listede araya giren ve silinen satır ötekileri "değişti" yapmaz', () => {
  const a = [['Hesap', 'Tür', 'Tutar']]; for (let i = 0; i < 200; i++) a.push(['H' + (i % 9), 'T' + (i % 4), (i * 37) % 50]);
  const b = a.map(r => r.slice()); b.splice(20, 1); b[100][2] = 9999; b.splice(150, 0, ['H1', 'T1', 7]);
  const d = compare(a, b).diff;
  assert.deepEqual([d.changed.length, d.added.length, d.removed.length], [1, 1, 1]);
});
test('adı aynı, bütün sayıları değişen satır eklendi/silindi değil değişti sayılır', () => {
  const a = [['Hesap', 'Kâğıt', 'Fiyat', 'Değer', 'Kâr'], [null, 'NAT', 15, 1500, 90], [null, 'ORC', 12, 1200, 40], [null, 'NAT', 15, 300, 5], ['X', 'Nakit', 1, 500, 0]];
  const b = a.map((r, i) => (i ? r.map(v => (typeof v === 'number' ? v + 3 : v)) : r)); b.splice(2, 0, [null, 'YEN', 9, 900, 1]);
  const d = compare(a, b).diff;
  assert.deepEqual([d.changed.length, d.added.length, d.removed.length], [4, 1, 0]);
});
test('"Totals" satırı toplama girmez', () => {
  const r = compare([['Eyalet', 'Adet'], ['AK', 5], ['AL', 7], ['Totals', 12]], [['Eyalet', 'Adet'], ['AK', 6], ['AL', 7], ['Totals', 13]]);
  assert.equal(r.bridge.oldTotal, 12); assert.equal(r.bridge.newTotal, 13);
});
const il = k => [['İller', 'Kredi', 'Mevduat'], ['Merkez', 5000, 900], ['Batı', 430 + k, 115], ['Edirne', 120 + k, 40], ['Tekirdağ', 310, 75], ['Ege', 1285, 567], ['İzmir', 900, 410], ['Aydın', 205, 66], ['Muğla', 180, 91], ['Güney', 970, 395], ['Antalya', 640, 220], ['Mersin', 330, 175]];
test('bölge satırı altındaki illerle birlikte iki kez sayılmaz', () => {
  const r = compare(il(0), il(50));
  assert.equal(r.bridge.oldTotal, 7685); assert.equal(r.bridge.delta, 50); assert.equal(r.diff.changed.length, 1);
  assert.deepEqual(r.A.totals.map(t => t.label), ['Batı', 'Ege', 'Güney']);
});
test('bölge toplamı bir dosyada tutmuyorsa satır kıyasta kalır', () => {
  const b = il(0); b[5] = ['Ege', 999, 567]; b[2] = ['Batı', 1, 115]; b[9] = ['Güney', 2, 395];
  assert.equal(compare(il(0), b).diff.changed.length, 3);
});
test('yıl başlıkları sayı hücresi olsa da başlık bulunur; düz tabloda üst satır aranmaz', () => {
  assert.equal(findHeader([['Tarım sayımı'], [], ['Ürün', 2021, 2022, 2023], ['Buğday', 1, 2, 3], ['Arpa', 4, 5, 6]]), 2);
  assert.equal(toTable([['A', 'B'], ['x', 3], ['y', 1], ['z', 2], ['t', 9], ['u', 4]]).rows.length, 5);
});
