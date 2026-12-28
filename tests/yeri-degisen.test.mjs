// 28 Aralık 2026, kullanıcı kararı: aynı ürün ve lot başka rafa geçtiyse "yeri değişti" denir. Raf kendiliğinden anahtara girmez; aynı lot bir raporda birden çok rafta
// duruyorsa girer (yoksa satırlar ayrılmaz). Beklenen sayılar tablonun kurgusundan gelir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, rowFilter } from '../web/js/core.js';
import { makeT, summaryText, keyLine } from '../web/js/i18n.js';
import { diffSheets } from '../web/js/export.js';

const tr = makeT('tr'), en = makeT('en'), adlar = r => r.key.cols.map(k => r.A.columns[r.map.pairs[k].a].name);
const say = r => [r.diff.changed.length, r.diff.moved.length, r.diff.added.length, r.diff.removed.length];
/** 20 lot: iki lot yalnız taşındı, biri taşınırken 124'ten 50'ye indi, bir lotun yalnız miktarı azaldı */
const lotlar = (h = ['Depo', 'Raf', 'Stok Kodu', 'Lot No', 'Miktar', 'Tutar']) => {
  const a = [h], b = [h]; for (let i = 0; i < 20; i++) { const r = ['D01', 'A-' + (10 + i), 'SK-' + (100 + i % 7), 'L' + (500 + i), String(100 + i * 3), String((100 + i * 3) * 10)], y = r.slice(); if (i === 2) y[1] = 'C-40'; if (i === 5) y[1] = 'C-41'; if (i === 8) { y[1] = 'C-42'; y[4] = '50'; y[5] = '500'; } if (i === 11) { y[4] = '90'; y[5] = '900'; } a.push(r); b.push(y); }
  return [a, b];
};

test('taşınan lot kalktı + eklendi değil, yeri değişti sayılır; miktarı da değişen iki bilgiyi birlikte taşır', () => {
  for (const yer of ['Raf', 'Göz', 'Lokasyon Kodu', 'Adres', 'Bin', 'LGPLA', 'Raf No', 'Location']) {
    const [a, b] = lotlar(['Depo', yer, 'Stok Kodu', 'Lot No', 'Miktar', 'Tutar']), r = compare(a, b); assert.ok(!adlar(r).includes(yer), yer); assert.deepEqual(say(r), [2, 2, 0, 0], yer);
    assert.deepEqual([r.moves.n, r.moves.also], [3, 1]); assert.deepEqual(r.diff.changed.map(m => !!m.moved), [true, false]); assert.equal(keyLine(tr, r).rival, '', 'rafla bakılırsa cümlesi çıkmaz');
    assert.equal(r.bridge.delta, -1170 - 0 + 0, 'taşıma toplamı değiştirmez');
  }
  const [a, b] = lotlar(), r = compare(a, b); assert.match(summaryText(tr, 'tr', r), /3 satırın yeri değişti \(Raf\); bunların 1 tanesinde başka bilgi de değişti\.$/); assert.match(summaryText(en, 'en', r), /3 rows moved \(Raf\); in 1 of them other values changed too\.$/);
});
test('yalnız yer değiştiyse "iki sürüm aynı" denmez', () => {
  const [a] = lotlar(), b = a.map((r, i) => (i === 4 ? [r[0], 'Z-1', ...r.slice(2)] : r)), r = compare(a, b); assert.deepEqual(say(r), [0, 1, 0, 0]);
  assert.match(summaryText(tr, 'tr', r), /1 satırın yeri değişti \(Raf\)\.$/); assert.doesNotMatch(summaryText(tr, 'tr', r), /aynı: /); assert.match(summaryText(en, 'en', r), /1 row moved \(Raf\)\.$/);
});
test('aynı ürün ve lot bir raporda iki rafta duruyorsa raf anahtarda kalır; iki depoda duruyorsa depo ayırır', () => {
  const [a, b] = lotlar(); const iki = [...a, ['D01', 'B-1', 'SK-100', 'L500', '7', '70']], y = [...b, ['D01', 'B-1', 'SK-100', 'L500', '7', '70']], r = compare(iki, y); assert.ok(adlar(r).includes('Raf')); assert.equal(r.diff.moved.length, 0); assert.equal(r.diff.dupKeys, false); assert.equal(r.moves, null);
  const d = [...a, ['D02', 'B-1', 'SK-100', 'L500', '7', '70']], e = [...b, ['D02', 'B-9', 'SK-100', 'L500', '7', '70']], q = compare(d, e); assert.ok(!adlar(q).includes('Raf') && adlar(q).includes('Depo')); assert.deepEqual(say(q), [2, 3, 0, 0]);
});
test('aynı lot numarasını taşıyan başka ürün taşınmış sayılmaz; başka deponun rafına geçen aynı mal sayılır', () => {
  const [a] = lotlar(), b = a.map((r, i) => (i === 7 ? ['D01', 'K-9', 'SK-999', r[3], '77', '770'] : r)), r = compare(a, b); assert.ok(adlar(r).includes('Stok Kodu'), adlar(r).join()); assert.deepEqual(say(r), [0, 0, 1, 1]);
  const c = a.map((r, i) => (i === 7 ? ['D02', 'K-9', ...r.slice(2)] : r)), q = compare(a, c); assert.deepEqual(say(q), [0, 1, 0, 0]); assert.match(summaryText(tr, 'tr', q), /1 satırın yeri değişti \(Depo, Raf\)\.$/);
});
test('yazımı değişen adres, müşteri adresi ve raf ömrü taşıma sayılmaz', () => {
  const [a] = lotlar(), b = a.map((r, i) => (i === 4 ? [r[0], r[1].replace('-', '.'), ...r.slice(2)] : r)); assert.deepEqual(say(compare(a, b)), [1, 0, 0, 0]);
  for (const [k, yer] of [['Cari Kod', 'Adres'], ['Sicil No', 'Lokasyon'], ['Stok Kodu', 'Raf Ömrü']]) { const g = [[k, 'Ad', yer, 'Borç'], ...Array.from({ length: 30 }, (_, i) => ['K' + i, 'Ad ' + i, 'Y ' + i, String(5 + i)])], h = g.map((r, i) => (i === 7 ? [r[0], r[1], 'Yeni yer', r[3]] : r)); assert.deepEqual(say(compare(g, h)), [1, 0, 0, 0], yer); }
});
test('biten malın aynı lotu başka göze yeni girerse de taşındı görünür (bilinen sınır, sürüm notunda)', () => {
  const [a] = lotlar(), b = a.map((r, i) => (i === 6 ? [r[0], 'Y-77', r[2], r[3], '640', '6400'] : r)), r = compare(a, b); assert.deepEqual(say(r), [1, 0, 0, 0]); assert.equal(r.diff.changed[0].moved, true);
});
test('Excel: yalnız yeri değişenler ayrı sayfada, miktarı da değişen işaretli (TR/EN); taşıma yoksa sayfa da yok', () => {
  const [a, b] = lotlar(), r = compare(a, b), meta = { fileA: 'a', fileB: 'b', date: '2026-12-28' }, deger = x => (x && typeof x === 'object' ? x.v : x);
  for (const [t, dil, sayfa, deg, kolon, evet] of [[tr, 'tr', 'Yalnız yeri değişenler', 'Değişenler', 'Yeri değişti', 'evet'], [en, 'en', 'Moved only', 'Changed', 'Moved', 'yes']]) {
    const s = diffSheets(t, dil, r, meta); assert.equal(s[sayfa].rows.length, 3); assert.ok(sayfa.length <= 31); const [h, ...L] = s[deg].rows.map(x => x.map(deger)); assert.equal(h.at(-1), kolon); assert.deepEqual(L.map(x => x.at(-1)), [evet, null]); assert.ok(JSON.stringify(s).includes('C-42'));
    const o = diffSheets(t, dil, compare(a, a), meta); assert.equal(o[sayfa], undefined); assert.ok(!o[deg].rows[0].map(deger).includes(kolon));
  }
});
test('filtre yeri değişenleri de sayar; toplam bütün farkları kapsar', () => {
  const [a, b] = lotlar(), F = rowFilter(compare(a, b), { min: 100 }); assert.equal(F.total, 4); assert.equal(F.shown, 2);
});
