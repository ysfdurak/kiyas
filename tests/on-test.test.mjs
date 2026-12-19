// Ön test (18 Aralık 2026): iki dosyanın sayı yazımı farklıyken (biri 1,250.50, öbürü 1.250,50) satır listesi
// B'nin değerini A'nın yazımıyla okuyup değişmeyen satırları "değişti" sayıyordu; köprü ise "fark yok" diyordu.
// İki anlamlı yazımın ("1,250" hem 1,25 hem 1.250 olabilir) nasıl okunduğu da söylenmiyordu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare } from '../web/js/core.js';
import { makeT, resultNotes, noteText } from '../web/js/i18n.js';

const EN = [['Kod', 'Tutar'], ['1', '1,250.50'], ['2', '2,000.00'], ['3', '999.10']];
const TR = [['Kod', 'Tutar'], ['1', '1.250,50'], ['2', '2.000,00'], ['3', '999,10']];

test('Farklı sayı yazımlı iki dosya: aynı değerler değişmiş sayılmaz; liste ile köprü aynı şeyi söyler', () => {
  for (const [a, b] of [[EN, TR], [TR, EN]]) {
    const r = compare(a, b);
    assert.equal(r.diff.changed.length, 0, 'değişen satır yok');
    assert.equal(r.bridge.counts.changed, r.diff.changed.length);
    assert.equal(r.bridge.delta, 0);
  }
  const r = compare(EN, [['Kod', 'Tutar'], ['1', '1.250,50'], ['2', '2.100,00'], ['3', '999,10']]);
  assert.equal(r.diff.changed.length, 1); assert.equal(r.bridge.counts.changed, 1); assert.equal(r.bridge.delta, 100);
});

// 19 Aralık 2026 kararı: iki dosyada da iki anlamlıysa not değil soru (numStyleAsk); ayrıntı tests/sayi-yazimi.test.mjs
test('İki anlamlı sayı yazımı ("1,250" / "2,000") kullanıcıya sorulur (TR ve EN)', () => {
  const r = compare([['Kod', 'Tutar'], ['1', '1,250'], ['2', '2,000'], ['3', '3,500']], [['Kod', 'Tutar'], ['1', '1.250'], ['2', '2.000'], ['3', '3.500']]);
  for (const lang of ['tr', 'en']) {
    const t = makeT(lang), n = resultNotes(t, r).find(x => x.code === 'numStyleAsk');
    assert.ok(n, lang + ': numStyleAsk sorusu');
    const x = noteText(t, n.code, n.args);
    assert.ok(x.title && !/n\.numStyle/.test(x.title) && /Tutar/.test(x.text) && /1,250/.test(x.text), lang + ': ' + x.text);
  }
  const tek = compare(TR, [['Kod', 'Tutar'], ['1', '1.250,50'], ['2', '2.000,00'], ['3', '999,10']]);
  assert.ok(!resultNotes(makeT('tr'), tek).some(x => x.code.startsWith('numStyle')), 'virgüllü ondalık tek anlamlıdır, not çıkmaz');
});

test('200.000 satırlık dosya çökmez; bilinen farklar bağımsız hesapla aynı', () => {
  const N = 200000, a = [['Kod', 'Tutar']], b = [['Kod', 'Tutar']]; let delta = 0;
  for (let i = 0; i < N; i++) { const v = ((i * 37) % 99991) / 100 + 0.01; a.push([String(i), String(v).replace('.', ',')]); if (i % 2000 === 0) { b.push([String(i), String(v + 1).replace('.', ',')]); delta += 1; } else if (i % 7000 === 3) { delta -= v; } else b.push([String(i), String(v).replace('.', ',')]); }
  const r = compare(a, b);
  assert.equal(r.diff.changed.length, 100); assert.equal(r.diff.removed.length, Math.ceil((N - 3) / 7000)); assert.equal(r.diff.added.length, 0);
  assert.ok(Math.abs(r.bridge.delta - delta) < 1e-6, `${r.bridge.delta} ≠ ${delta}`);
});
