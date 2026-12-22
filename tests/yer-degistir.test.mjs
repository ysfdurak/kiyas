// İki dosyanın yerini değiştirme ve satır numaraları (22 Aralık 2026)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, settingsOf, swapSettings } from '../web/js/core.js';
import { diffSheets } from '../web/js/export.js';
import { makeT } from '../web/js/i18n.js';

const A = [['Şubat raporu'], [], ['Kod', 'Depo', 'Tutar'], ['X1', 'Gebze', 100], ['X2', 'Tuzla', 200], ['X3', 'Tuzla', 50]];
const B = [['Kod', 'Depo adı', 'Tutar (TL)'], ['X2', 'Tuzla', 260], ['X1', 'Gebze', 100], ['X4', 'Gebze', 70]];
const elle = { pairs: [['Kod', 'Kod'], ['Depo', 'Depo adı'], ['Tutar', 'Tutar (TL)']], key: ['Kod'], measure: 'Tutar', dim: 'Depo', tol: 0.5, source: 'manual' };

test('ters çevrilen ayar ters dosyalarda aynı farkı ters işaretle verir', () => {
  const r = compare(A, B, elle), t = compare(B, A, swapSettings(elle));
  assert.equal(t.diff.added.length, r.diff.removed.length); assert.equal(t.diff.removed.length, r.diff.added.length); assert.equal(t.diff.changed.length, r.diff.changed.length);
  assert.equal(t.bridge.oldTotal, r.bridge.newTotal); assert.equal(t.bridge.newTotal, r.bridge.oldTotal);
  assert.equal(t.map.pairs.length, 3, 'yeniden adlandırılmış sütunların eşleştirmesi kaybolmaz');
  assert.ok(t.bridge.dim != null, 'dağılım sütunu yeni adıyla bulunur');
});
test('iki kez çevrilen ayar aynı ayardır; boş ve yalnız toleranslı ayar bozulmaz', () => {
  const s = settingsOf(compare(A, B, elle), { measure: 'Tutar', headerA: 3 });
  assert.deepEqual(JSON.parse(JSON.stringify(swapSettings(swapSettings(s)))), JSON.parse(JSON.stringify(s)));
  assert.deepEqual(swapSettings({}), {}); assert.deepEqual(swapSettings({ tol: 2 }), { tol: 2 });
});
test('indirilen Excel kaynak satır numaralarını taşır', () => {
  const t = makeT('tr'), sh = diffSheets(t, 'tr', compare(A, B, elle), { fileA: 'a', fileB: 'b', date: 'x' });
  const son = (ad, n) => sh[ad].rows.map(r => r.slice(-n).map(c => (c && typeof c === 'object' ? c.v : c)));
  assert.deepEqual(son('Değişenler', 2), [['Satır (eski)', 'Satır (yeni)'], [5, 2]]);
  assert.deepEqual(son('Eklenenler', 1), [['Satır'], [4]]); assert.deepEqual(son('Kalkanlar', 1), [['Satır'], [6]]);
});
