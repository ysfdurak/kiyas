// Sütun toplanır mı (tutar, adet) toplanmaz mı (birim fiyat, oran)? Kanıt sırası: hesap, dosyanın toplam satırı, ad (22 Aralık 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, nameKind, settingsOf, swapSettings } from '../web/js/core.js';
import { makeT, summaryText, resultNotes, noteText, kindText } from '../web/js/i18n.js';
import { diffSheets } from '../web/js/export.js';
const tr = makeT('tr'), en = makeT('en'), ad = (R, k) => (k == null ? null : R.A.columns[R.map.pairs[k].a].name);
const liste = (h, f, n = 12) => [['Kod', ...h], ...Array.from({ length: n }, (_, i) => ['K' + i, ...f(i)])];

test('ad: "Birim Bütçesi" ve "Fiyat Farkı Tutarı" toplanır, "Birim Fiyat" ve "Corporate Budget" karışmaz', () => {
  for (const x of ['Birim Bütçesi', 'Fiyat Farkı Tutarı', 'Total Price', 'Corporate Budget', 'Gerçekleşen (TL)', 'Miktar', 'Toplam Birim Sayısı', 'Quantity']) assert.equal(nameKind(x), 'sum', x);
  for (const x of ['Birim Fiyat', 'BİRİM FİYATI (TL)', '2026 Yılı İhaleli Birim Fiyatı (TL)', 'Unit Price', 'UnitCost', 'Birim Maliyet', 'Ortalama Tutar', 'KDV Oranı', 'Exchange Rate', 'Marj %', 'Liste Fiyatı']) assert.equal(nameKind(x), 'unit', x);
  for (const x of ['fmr_0', 'Ocak', 'X']) assert.equal(nameKind(x), null, x);
});
test('hesap en güçlü kanıt: A × B = C ise adı bir şey söylemeyen birim fiyat toplanmaz, sonuç sütunu toplanır', () => {
  const f = z => i => { const q = 3 + i * 2, u = +(12.35 + i * 1.7 * z).toFixed(2); return [q, u, +(q * u).toFixed(2)]; };
  const R = compare(liste(['Say', 'Bir', 'Sonuç'], f(1)), liste(['Say', 'Bir', 'Sonuç'], f(1.1)), { measure: 'Bir' });
  assert.equal(R.track.kind, 'unit'); assert.equal(R.track.ex, 'Say × Bir = Sonuç'); assert.equal(R.bridge, null);
  const O = compare(liste(['Say', 'Bir', 'Sonuç'], f(1)), liste(['Say', 'Bir', 'Sonuç'], f(1.1))); assert.equal(ad(O, O.track.k), 'Sonuç'); assert.ok(O.bridge);
});
test('küsuratlı miktar (kg) × tam sayı fiyat: ad yönü düzeltir', () => {
  const f = z => i => { const q = +(1.25 + i * 0.4).toFixed(2), u = 10 + i * z; return [q, u, +(q * u).toFixed(2)]; }, h = ['Miktar', 'Fiyat', 'Tutar'];
  assert.equal(compare(liste(h, f(3)), liste(h, f(4)), { measure: 'Fiyat' }).track.kind, 'unit'); assert.equal(compare(liste(h, f(3)), liste(h, f(4)), { measure: 'Miktar' }).track.kind, 'sum');
});
test('dosyanın toplam satırı: topladığı sütun toplanır; boş bıraktığı sütun için hüküm verilmez', () => {
  const g = z => { const l = liste(['Ocak', 'Deger X'], i => [100 + i * z, 30 + i / 10]); return [...l, ['Genel Toplam', l.slice(1).reduce((s, r) => s + r[1], 0), null]]; };
  const R = compare(g(3), g(4)); assert.equal(ad(R, R.track.k), 'Ocak'); assert.equal(R.track.why, 'total'); assert.ok(R.bridge);
  assert.equal(compare(g(3), g(4), { measure: 'Deger X' }).track.why, 'picked');
});
test('hesap ile toplam satırı çelişirse tahmin yazılmaz, sorulur', () => {
  const g = z => { const l = liste(['Say', 'Bir', 'Sonuç'], i => { const q = 3 + i, u = +(2.5 + i * z).toFixed(2); return [q, u, +(q * u).toFixed(2)]; }); return [...l, ['Toplam', ...[1, 2, 3].map(c => +l.slice(1).reduce((s, r) => s + r[c], 0).toFixed(2))]]; };
  const R = compare(g(1.1), g(1.3), { pairs: [['Kod', 'Kod'], ['Say', 'Say'], ['Bir', 'Bir'], ['Sonuç', 'Sonuç']], key: ['Kod'], measure: 'Bir' }); assert.equal(R.track.why, 'picked');
});
test('fiyat listesi: özet satır sayısını, yönü ve ortancayı söyler; iyi/kötü demez; Excel de aynı', () => {
  const g = z => liste(['Ürün', 'Birim Fiyat'], i => ['Ü' + i, +(100 * (i < 10 ? z : i < 11 ? 2 - z : 1)).toFixed(2)]), R = compare(g(1), g(1.3));
  assert.equal(summaryText(tr, 'tr', R), '11 satır değişti, 0 satır eklendi, 0 satır kalktı. Birim Fiyat 10 satırda arttı, 1 satırda azaldı; ortanca değişim +%30.');
  assert.match(summaryText(en, 'en', R), /rose in 10 rows/); assert.equal(R.unit.bins.reduce((x, y) => x + y), R.unit.up + R.unit.down);
  assert.ok(JSON.stringify(diffSheets(tr, 'tr', R, { fileA: 'a', fileB: 'b', date: '' })).includes('Ortanca değişim'));
});
test('yüzde sütununda ortanca değişim puandır', () => {
  const g = z => liste(['Fire Oranı'], i => [`${5 + (i % 4) + z}%`]), R = compare(g(0), g(3)); assert.equal(R.unit.pts, true); assert.match(summaryText(tr, 'tr', R), /\+3 puan/);
});
test('kanıt yoksa toplam yazılmaz, sorulur; seçim ayara girer ve dosyalar yer değişince korunur', () => {
  const g = z => liste(['Ocak'], i => [100 + i * z]), R = compare(g(1), g(2)); assert.equal(R.bridge, null); assert.equal(R.unit, null); assert.equal(ad(R, R.askKind), 'Ocak');
  const n = resultNotes(tr, R).find(x => x.code === 'askKind'); assert.equal(n.action, 'askKind'); assert.match(noteText(tr, n.code, n.args).text, /Ocak/); assert.doesNotMatch(summaryText(tr, 'tr', R), /toplamı/);
  const s = { ...settingsOf(R), measure: 'Ocak', measureKind: 'unit' }, U = compare(g(1), g(2), s); assert.equal(U.track.why, 'user'); assert.ok(U.unit); assert.equal(U.askKind, null); assert.equal(swapSettings(s).measureKind, 'unit');
  assert.ok(compare(g(1), g(2), { ...s, measureKind: 'sum' }).bridge); assert.ok(kindText(tr, U).includes('Ocak'));
});
test('bir dosyada sayı, ötekinde metin olan sütun izlenmez ve çökme olmaz', () => {
  const a = liste(['Tutar', 'Adet'], i => [10 + i, 5 + i]), b = liste(['Tutar', 'Adet'], i => ['bekliyor ' + i, 6 + i]);
  const R = compare(a, b); assert.equal(ad(R, R.track.k), 'Adet'); assert.equal(R.bridge.delta, 12); assert.equal(compare(a, b, { measure: 'Tutar' }).track, null);
});
