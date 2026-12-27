// Eksi yazımları (ortak kural K3 eki, 27 Aralık 2026): "−250" ve "250-" toplamda 0 sayılıyor, okunamayan hücre söylenmiyordu.
// Beklenenler elle; iade-raporu.json toplamları pandas ile, metne çevrilmeden önceki doğru tutarlardan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compare, parseNumber } from '../web/js/core.js';
import { makeT, resultNotes, noteText } from '../web/js/i18n.js';
import { seriesOf } from '../web/js/sicrama.js';

const oku = ad => JSON.parse(readFileSync(new URL(ad, import.meta.url), 'utf8'));
const Y = oku('./eksi-yazimlari.json'), I = oku('./iade-raporu.json');
const rapor = f => [['Kod', 'Ürün', 'Tutar'], ...I.satirlar.map(([k, u, m], i) => [k, u, f(m, i)])];
const yuv = x => Math.round(x * 100) / 100;

test('eksi yazımları aynı değeri verir', () => { for (const [y, d] of Y.eksi) assert.equal(parseNumber(y, 'tr') + 0, d + 0, y); });
test('İngilizce yazım', () => { for (const y of ['1,250.50-', '(-1,250.50)', '−1,250.50', '(1,250.50)']) assert.equal(parseNumber(y, 'en'), -1250.5, y); });
test('kod, telefon, aralık ve tarih eksi sayı değildir', () => { for (const y of Y.degil) for (const s of ['tr', 'en']) assert.equal(parseNumber(y, s), null, y); });
test('iade raporu: toplam pandas ile aynı, fark yok, ürün kırılımında KIL ile KİL ayrı', () => {
  const r = compare(rapor(m => m), rapor(m => m), { dim: 'Ürün' });
  assert.equal(yuv(r.bridge.oldTotal), I.toplam); assert.equal(yuv(r.bridge.newTotal), I.toplam); assert.equal(r.diff.changed.length, 0);
  const s = compare([['Kod', 'Ürün', 'Tutar']].concat(I.satirlar.map(([k, u]) => [k, u, 0])), rapor(m => m), { dim: 'Ürün' });
  const d = Object.fromEntries((s.bridge.byDim || []).map(x => [x.label, yuv(x.net)])); if (s.bridge.byDim) assert.deepEqual(d, I.urun);
});
test('okunamayan sayı söylenir (web ve MCP aynı not), toplama girmez', () => {
  const r = compare(rapor(m => m), rapor((m, i) => (i === 5 ? '10-20' : i === 9 ? 'yok' : m)));
  for (const dil of ['tr', 'en']) { const n = resultNotes(makeT(dil), r).filter(x => x.code === 'numBad'); assert.equal(n.length, 1); assert.equal(n[0].args.n, 2); assert.match(noteText(makeT(dil), 'numBad', n[0].args).text, /10-20/); }
  assert.equal(resultNotes(makeT('tr'), compare(rapor(m => m), rapor(m => m))).filter(x => x.code === 'numBad').length, 0);
});
test('boş yerine tek tire uyarı çıkarmaz (web, Aylar)', () => {
  for (const c of Y.bos) {
    const r = compare(rapor((m, i) => (i % 40 === 3 ? c : m)), rapor((m, i) => (i % 40 === 3 ? c : m)));
    assert.equal(r.B.columns[2].type, 'number', c); assert.equal(resultNotes(makeT('tr'), r).filter(x => x.code === 'numBad').length, 0, c);
  }
  const S = seriesOf([1, 2, 3, 4].map(a => ({ name: `2026-0${a}.csv`, rows: rapor((m, i) => (i === 7 ? '-' : m)) })), { measure: 'Tutar' });
  assert.deepEqual(S.badNums, []);
});
test('Aylar: okunamayan sayı döneme göre sayılır', () => {
  const S = seriesOf([1, 2, 3, 4].map(a => ({ name: `2026-0${a}.csv`, rows: rapor((m, i) => (a === 2 && i === 7 ? '3-5' : m)) })), { measure: 'Tutar' });
  assert.equal(S.ok, true); assert.deepEqual(S.badNums, [{ name: '2026-02.csv', n: 1, ex: '3-5' }]);
});
