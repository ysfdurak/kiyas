// Tur 2 (19 Aralık 2026): 15 haneden uzun tam sayılar (sipariş, kart, uzun barkod) sayıya çevrilince son haneleri
// kayboluyordu; farklı iki değer "aynı", farklı iki sipariş aynı anahtar sayılıyordu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare } from '../web/js/core.js';

test('16+ haneli değerin son hanesi değişince "değişti" sayılır', () => {
  const r = compare([['Kod', 'Kart'], ['A', '1234567890123456789'], ['B', '2']], [['Kod', 'Kart'], ['A', '1234567890123456788'], ['B', '2']]);
  assert.equal(r.diff.changed.length, 1);
  assert.equal(r.diff.unchanged.length, 1);
});
test('16+ haneli sipariş numarası anahtar olunca iki sipariş birbirine karışmaz', () => {
  const A = [['SiparisNo', 'Tutar'], ['9123456789012345671', '5'], ['9123456789012345672', '6'], ['9123456789012345673', '7']];
  const B = [['SiparisNo', 'Tutar'], ['9123456789012345671', '5'], ['9123456789012345672', '9'], ['9123456789012345673', '7']];
  const r = compare(A, B, { key: ['SiparisNo'], keyAuto: false });
  assert.equal(r.diff.dupKeys, false, 'yinelenen anahtar yok');
  assert.equal(r.diff.changed.length, 1);
  assert.equal(r.diff.unchanged.length, 2);
  assert.equal(r.B.rows[r.diff.changed[0].b][0], '9123456789012345672');
});
test('kısa sayılar eskisi gibi değeriyle karşılaştırılır (1.250,00 = 1250)', () => {
  const r = compare([['Kod', 'T'], ['A', '1250'], ['B', '7']], [['Kod', 'T'], ['A', '1.250,00'], ['B', '7']]);
  assert.equal(r.diff.changed.length, 0);
});
