// Aylar: kendi seyrinden kopan kalemler (22 Aralık 2026). Kural kullanıcının: sürekli artan zaten bilinir, aranan birden sıçrayandır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { periodOf, sortPeriods, periodSheets, seriesOf, findJumps } from '../web/js/sicrama.js';
import { jumpText, periodLabel } from '../web/js/aylar-metin.js';
import { sampleMonths } from '../web/js/aylar.js';
import { makeT } from '../web/js/i18n.js';
const ay = (t, satir, h = ['Kod', 'Ad', 'Birim Fiyat']) => ({ name: `fiyat 2026-0${t + 1}.xlsx`, rows: [h, ...satir] });
// n kalem; f(i, t) fiyat
const kur = (N, n, f) => { const S = seriesOf(Array.from({ length: N }, (_, t) => ay(t, Array.from({ length: n }, (_, i) => ['K' + i, 'Ad ' + i, f(i, t)]).filter(r => r[2] != null)))); return [S, findJumps(S)]; };
const ol = (i, t) => +((100 + i) * 1.02 ** t).toFixed(2), kim = l => l.map(j => (j.it || j).label), say = F => Object.fromEntries(F.jumps.map(j => [j.it.label, j.tag]));

test('dönem adı: Türkçe, İngilizce, sayısal; kod ya da miktar dönem sanılmaz', () => {
  for (const [a, y, m] of [['Fiyat Şubat 2026.xlsx', 2026, 2], ['stok_2026-03.csv', 2026, 3], ['rapor 03.2026', 2026, 3], ['r202611', 2026, 11], ['Price list Sept 2025', 2025, 9], ['Ocak', null, 1], ['MART', null, 3], ['2024', 2024, null], ['İkinci liste Ağustos 2026', 2026, 8]]) assert.deepEqual(periodOf(a), { y, m }, a);
  for (const a of ['liste', 'depo 12', 'ürün 202699x', 'martı', 'rapor (1).xlsx']) assert.equal(periodOf(a), null, a);
  assert.deepEqual(sortPeriods([{ name: 'Mart 2026' }, { name: 'Aralık 2025' }, { name: 'Ocak 2026' }]), { list: [{ name: 'Aralık 2025' }, { name: 'Ocak 2026' }, { name: 'Mart 2026' }], sorted: true, gaps: true });
  assert.equal(sortPeriods([{ name: 'b' }, { name: 'a' }]).list[0].name, 'b'); assert.equal(sortPeriods([{ name: 'Mart' }, { name: 'mart (2)' }]).sorted, false);
  assert.equal(periodSheets({ sheets: [{ name: 'Özet' }, { name: 'Ocak' }, { name: 'Şubat' }, { name: 'Mart' }] }).length, 3); assert.equal(periodLabel('en', 'stok_2026-03.csv'), 'March 2026');
});
test('sürekli artan listeye girmez; birden sıçrayan girer', () => {
  const [, F] = kur(6, 20, (i, t) => (i === 4 ? 100 * 1.15 ** t : i === 7 && t === 5 ? ol(i, t) * 1.3 : ol(i, t))); assert.deepEqual(say(F), { K7: 'new' }); assert.ok(kim(F.normal).includes('K4'));
});
test('her ay çok oynayan kalemin aynı büyüklükteki değişimi sıçrama değildir', () => {
  const oyn = [1, 1.2, 0.97, 1.21, 0.96, 1.19]; const [, F] = kur(6, 20, (i, t) => (i === 2 ? 100 * oyn[t] : i === 3 ? ol(i, t) * (t === 5 ? 1.22 : 1) : ol(i, t))); assert.deepEqual(say(F), { K3: 'new' });
});
test('geri dönen, yerinde kalan ve düşen ayrı etiketlenir', () => {
  const [S, F] = kur(6, 20, (i, t) => ol(i, t) * (i === 1 && t === 2 ? 1.6 : i === 5 && t >= 3 ? 1.4 : i === 9 && t === 5 ? 0.6 : 1)); assert.deepEqual(say(F), { K9: 'new', K5: 'stay', K1: 'back' }); assert.equal(F.jumps[0].it.label, 'K9'); assert.equal(F.jumps.find(j => j.it.label === 'K1').t, 2);
  assert.match(jumpText(makeT('tr'), 'tr', S, F.jumps[0]), /^Olağan değişimi \+%2; Haziran 2026 döneminde −%39/);
});
test('zam ayı: ortak artış bir kez söylenir, ondan fazla sıçrayan yine bulunur', () => {
  const [, F] = kur(6, 30, (i, t) => ol(i, t) * (t >= 4 ? 1.25 : 1) * (i === 6 && t >= 4 ? 1.4 : 1)); assert.deepEqual(say(F), { K6: 'stay' }); assert.equal(F.common.length, 1); assert.equal(F.common[0].t, 4); assert.ok(Math.abs(F.common[0].change - 0.275) < 0.001);
});
test('10 ve 100 kat: virgül hatası uyarısı', () => {
  const [S, F] = kur(5, 20, (i, t) => ol(i, t) * (i === 3 && t === 4 ? 10 : i === 8 && t === 4 ? 0.01 : 1)); assert.deepEqual(F.jumps.map(j => [j.it.label, j.factor]).sort(), [['K3', 10], ['K8', 100]]); assert.match(jumpText(makeT('en'), 'en', S, F.jumps[0]), /decimal/);
});
test('4 dönemden azında etiket yok; geçmişi kısa, kalkan, yinelenen ve eksi kalem ayrı sayılır', () => {
  assert.equal(kur(3, 20, (i, t) => ol(i, t) * (i === 1 && t === 2 ? 3 : 1))[1].ready, false);
  const [, F] = kur(5, 20, (i, t) => (i === 0 ? (t >= 3 ? 50 : null) : i === 1 ? (t === 4 ? null : 60) : i === 2 ? (t === 2 ? -5 : 70) : ol(i, t))); assert.deepEqual([kim(F.fresh), kim(F.gone), kim(F.unread), F.jumps.length], [['K0'], ['K1'], ['K2'], 0]);
});
test('sütun sırası ve başlıktaki ay değişse de seri kurulur; anahtarı olmayan dosya söylenir', () => {
  const p = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs'].map((m, t) => ({ name: m + ' 2026', rows: [t % 2 ? [`${m} Fiyatı`, 'Kod', 'Ad'] : ['Kod', 'Ad', `${m} Fiyatı`], ...Array.from({ length: 12 }, (_, i) => { const v = ol(i, t) * (i === 2 && t === 4 ? 1.5 : 1); return t % 2 ? [v, 'K' + i, 'Ad ' + i] : ['K' + i, 'Ad ' + i, v]; })] }));
  const S = seriesOf(p); assert.equal(S.ok, true); assert.deepEqual(S.missing, []); assert.deepEqual(say(findJumps(S)), { K2: 'new' });
  p[1] = { name: 'Şubat 2026', rows: [['X', 'Y'], ['a', 1], ['b', 2]] }; assert.deepEqual(seriesOf(p).missing, ['Şubat 2026']);
});
test('örnek veri iki dilde aynı sonucu verir: 3 yeni (biri 10 kat), 1 kalan, 1 dönen, ocakta ortak artış', () => {
  for (const L of ['tr', 'en']) { const F = findJumps(seriesOf(sampleMonths(L))); assert.deepEqual(F.jumps.map(j => j.tag), ['new', 'new', 'new', 'stay', 'back'], L); assert.equal(F.jumps.filter(j => j.factor).length, 1); assert.deepEqual(F.common.map(c => c.t), [3]); }
});

test('yılsız adlar yıl sonunu geçer; sırası belirsizse kullanıcıya bırakılır (1 Ocak 2027)', () => {
  const sira = l => { const o = sortPeriods(l.map(name => ({ name }))); return [o.list.map(x => x.name).join(' '), o.sorted, !!o.wrap]; };
  assert.deepEqual(sira(['Ocak', 'Şubat', 'Mart', 'Kasım', 'Aralık']), ['Kasım Aralık Ocak Şubat Mart', true, true]);
  assert.deepEqual(sira(['Mart', 'Ocak', 'Şubat']), ['Ocak Şubat Mart', true, false]);
  assert.deepEqual(sira(['Aralık', 'Mart', 'Haziran', 'Eylül']), ['Mart Haziran Eylül Aralık', true, false]);
  assert.equal(sira(['Kasım', 'Aralık', 'Şubat', 'Mart'])[1], false);
});
test('hep satan kalem sıfıra düşünce sıçrama sayılır; ara sıra sıfır olan sayılmaz', () => {
  const [, F] = kur(6, 12, (i, t) => (i === 3 && t === 5) || (i === 5 && t >= 4) || (i === 7 && t % 2) ? 0 : ol(i, t)), g = say(F);
  assert.deepEqual([g.K3, g.K5, g.K7], ['new', 'stay', undefined]);
  assert.deepEqual(F.jumps.filter(j => ['K3', 'K5'].includes(j.it.label)).map(j => [j.change, j.value]), [[-1, 0], [-1, 0]]);
});
