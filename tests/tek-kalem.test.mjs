// Tek kalemli dosya: sütunda tek değer var diye "kalemleri tanıyan sütun yok" denmez (1 Ocak 2027).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare } from '../web/js/core.js';
import { seriesOf } from '../web/js/sicrama.js';

const H = ['Kalem No', 'Ad', 'Tutar'], ay = (name, ...satir) => ({ name, rows: [H, ...satir] });
const kiyas = (a, b) => { const r = compare([H, ...a], [H, ...b]); return { anahtar: r.key.cols.map(k => H[r.map.pairs[k].a]), degisen: r.diff.changed.length, yeni: r.diff.added.length, kalkan: r.diff.removed.length, sirayla: r.diff.positional }; };

test('Aylar: tek kalemli dört dosyada kalem izlenir', () => {
  const S = seriesOf([['Ocak 2026', '100,5'], ['Şubat 2026', '110,5'], ['Mart 2026', '105'], ['Nisan 2026', '990']].map(([n, x]) => ay(n, ['Z-1', 'Boru', x])));
  assert.equal(S.ok, true); assert.deepEqual(S.keyNames, ['Kalem No']); assert.deepEqual(S.items.map(i => [i.label, i.v]), [['Z-1', [100.5, 110.5, 105, 990]]]);
});
test('Aylar: önceki ay tek kalem, son ay iki kalem', () => {
  const S = seriesOf([ay('Ocak 2026', ['Z-1', 'Boru', 10]), ay('Şubat 2026', ['Z-1', 'Boru', 11]), ay('Mart 2026', ['Z-2', 'Kablo', 7], ['Z-1', 'Boru', 12])]);
  assert.deepEqual(S.items.map(i => [i.label, i.v]).sort(), [['Z-1', [10, 11, 12]], ['Z-2', [null, null, 7]]]);
});
test('iki sürüm: tek satırda anahtar kalem numarasıdır', () => {
  assert.deepEqual(kiyas([['Z-1', 'Boru', 100]], [['Z-1', 'Boru', 120]]), { anahtar: ['Kalem No'], degisen: 1, yeni: 0, kalkan: 0, sirayla: false });
  assert.deepEqual(kiyas([['Z-1', 'Boru', 100]], [['Z-2', 'Kablo', 5], ['Z-1', 'Boru', 120]]), { anahtar: ['Kalem No'], degisen: 1, yeni: 1, kalkan: 0, sirayla: false });
});
test('tek satırın değeri ötekinde yoksa ya da yineleniyorsa anahtar uydurulmaz', () => {
  assert.equal(kiyas([['Z-1', 'Boru', 100]], [['Z-9', 'Kablo', 100]]).sirayla, true);
  assert.notDeepEqual(kiyas([['Z-1', 'Boru', 100]], [['Z-1', 'Boru', 100], ['Z-1', 'Boru', 50]]).anahtar, ['Kalem No']);
  const S = seriesOf([['Ocak', 3], ['Şubat', 4], ['Mart', 5]].map(([n, x]) => ({ name: n, rows: [['Tutar', 'Adet'], [x * 1.5, x]] })));
  assert.equal(S.ok, false); assert.equal(S.blocked, 'noKey');
});
test('kalem numarası tutmuyorsa ortak para birimi ya da depo anahtar olmaz', () => {
  const k = (H, a, b) => { const r = compare([H, ...a], [H, ...b]); return [r.key.cols.map(q => H[r.map.pairs[q].a]), r.diff.changed.length, r.diff.added.length, r.diff.removed.length]; };
  const D = ['Kalem No', 'Ad', 'Depo', 'Tutar'], P = ['Kalem No', 'Para Birimi', 'Tutar'], K = ['Depo Kodu', 'Kalem No', 'Tutar'];
  // Boru kalktı, Kablo ve Vida geldi: "Boru, Kablo'ya dönüştü" denmez (ana dalın sonucu)
  assert.deepEqual(k(D, [['Z-1', 'Boru', 'Tuzla', 100]], [['Z-9', 'Kablo', 'Tuzla', 7], ['Z-8', 'Vida', 'İzmir', 3]]).slice(1), [0, 2, 1]);
  assert.ok(!k(P, [['Z-1', 'TL', 100]], [['Z-9', 'TL', 7]])[0].includes('Para Birimi')); assert.ok(!k(K, [['D1', 'Z-1', 100]], [['D1', 'Z-9', 7]])[0].includes('Depo Kodu'));
  const S = seriesOf([['Ocak 2026', 'Z-1', 100], ['Şubat 2026', 'Z-2', 7], ['Mart 2026', 'Z-3', 50]].map(([n, z, x]) => ({ name: n, rows: [P, [z, 'TL', x]] })));
  assert.deepEqual([S.ok, S.blocked], [false, 'noKey']);
});
test('kod ortak ama kalem başkaysa (Şirket Kodu) tek kalem sayılmaz', () => {
  const ayl = (H, ...l) => { const S = seriesOf(l.map((r, i) => ({ name: ['Ocak 2026', 'Şubat 2026', 'Mart 2026', 'Nisan 2026'][i], rows: [H, r] }))); return S.ok ? S.items.map(x => x.v) : S.blocked; };
  const H = ['Şirket Kodu', 'Ad', 'Tutar'];
  assert.equal(ayl(H, ['100', 'Boru', 100], ['100', 'Kablo', 7], ['100', 'Vida', 50]), 'noKey');
  assert.equal(ayl(H, ['100', 'Boru', 100], ['100', 'Vida', 7], ['100', 'Vida', 50]), 'noKey', 'yalnız önceki ayda başka kalem');
  assert.equal(ayl(['Şirket Kodu', 'Malzeme', 'Tutar'], ['100', 40011, 100], ['100', 40012, 7], ['100', 40013, 50]), 'noKey', 'adı kod demeyen sayı');
  assert.deepEqual(ayl(H, ['100', 'Boru', 100], ['100', 'BORU ', 7], ['100', 'Boru', 50]), [[100, 7, 50]]);
  const r = compare([H, ['100', 'Boru', 100]], [H, ['100', 'Kablo', 7], ['200', 'Vida', 3]]); assert.deepEqual([r.diff.changed.length, r.diff.added.length, r.diff.removed.length], [0, 2, 1]);
});
