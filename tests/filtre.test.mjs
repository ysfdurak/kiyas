// Filtre: belirli bir değerin üstü/altı. Özet değişmez, yalnız liste daralır (22 Aralık 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, rowFilter, cleanFilter, swapSettings } from '../web/js/core.js';
import { makeT, filterText, filterRule, summaryText } from '../web/js/i18n.js';
import { diffSheets } from '../web/js/export.js';
const tr = makeT('tr'), en = makeT('en');
const a = [['Kod', 'Tutar'], ['A', 2], ['B', 100000], ['C', 50000], ['D', 1000], ['E', 0], ['F', 7000], ['G', 5]], b = [['Kod', 'Tutar'], ['A', 3], ['B', 103000], ['C', 40000], ['D', 1000], ['E', 6000], ['G', 5], ['H', 9000]];
const R = compare(a, b), adlar = f => { const F = rowFilter(R, f), k = (T, i) => T.rows[i][0]; return [...R.diff.changed.filter(F.changed).map(m => k(R.A, m.a)), ...R.diff.added.filter(F.added).map(i => '+' + k(R.B, i)), ...R.diff.removed.filter(F.removed).map(i => '-' + k(R.A, i))].join(' '); };

test('en az, en çok, aralık; sınır değer dahildir', () => {
  assert.equal(adlar(null), 'A B C E +H -F'); assert.equal(adlar({ min: 6000 }), 'C E +H -F'); assert.equal(adlar({ max: 3000 }), 'A B'); assert.equal(adlar({ min: 3000, max: 7000 }), 'B E -F');
});
test('yüzde ve tutar birlikte: küçük kalem ve olağan oynama elenir; sıfırdan artış ve eklenen satır yüzdeyle elenmez', () => {
  assert.equal(adlar({ pct: 10 }), 'A C E +H -F'); assert.equal(adlar({ pct: 10, min: 5000 }), 'C E +H -F'); assert.equal(adlar({ pct: 20 }), 'A C E +H -F'); assert.equal(adlar({ pct: 20.1 }), 'A E +H -F');
});
test('eski/yeni değere göre; eklenenin eski, kalkanın yeni değeri yoktur', () => {
  assert.equal(adlar({ field: 'old', min: 50000 }), 'B C'); assert.equal(adlar({ field: 'old', max: 10 }), 'A E'); assert.equal(adlar({ field: 'new', min: 6000 }), 'B C E +H');
});
test('yön: eklenen artış, kalkan azalıştır', () => { assert.equal(adlar({ dir: 'up' }), 'A B E +H'); assert.equal(adlar({ dir: 'down' }), 'C -F'); });
test('pay: gösterilen satırların toplam harekete oranı; özet aynı kalır', () => {
  const F = rowFilter(R, { min: 6000 }), hepsi = 1 + 3000 + 10000 + 6000 + 9000 + 7000; assert.equal(F.shown, 4); assert.equal(F.total, 6); assert.ok(Math.abs(F.share - 32000 / hepsi) < 1e-12);
  assert.match(filterText(tr, 'tr', R, F), /6 farktan 4 tanesi/); assert.match(filterText(en, 'en', R, F), /4 of 6 differences/); assert.equal(summaryText(tr, 'tr', R), summaryText(tr, 'tr', compare(a, b, { filter: { min: 6000 } })));
  assert.equal(filterRule(tr, 'tr', { field: 'diff', min: 5000, max: null, pct: 10, dir: 'up' }), 'Fark: en az 5.000 · değişim en az %10 · Yalnız artan');
});
test('yüzde sütununda sınır puandır; birim fiyatta pay yazılmaz', () => {
  const g = l => [['Kod', 'Fire Oranı'], ...l.map((x, i) => ['K' + i, x])], P = compare(g(['5%', '6%', '7%']), g(['5,5%', '9%', '7%'])), F = rowFilter(P, { min: 1, pct: 500 });
  assert.equal(P.diff.changed.filter(F.changed).length, 1); assert.equal(F.share, null); assert.doesNotMatch(filterText(tr, 'tr', P, F), /hareket/);
});
test('bozuk ayar filtreyi açmaz; dosyalar yer değişince eski/yeni ve yön de döner', () => {
  for (const x of [null, 5, {}, { min: 'abc' }, { pct: -3 }, { dir: 'yan' }, { min: '' }, { min: true }]) assert.equal(cleanFilter(x), null, JSON.stringify(x));
  assert.deepEqual(swapSettings({ filter: { field: 'old', min: 1, dir: 'up' } }).filter, { field: 'new', min: 1, dir: 'down' });
});
test('Excel: satır atılmaz, uyanlar işaretlenir; filtre yoksa sütun da yok', () => {
  const m = { fileA: 'a', fileB: 'b', date: '' }, S = diffSheets(tr, 'tr', R, { ...m, filter: { min: 6000 } }), D = S[tr('tab.changed')].rows; assert.equal(D.length, 5); assert.equal(D[0].at(-1).v, 'Filtreye uyuyor'); assert.deepEqual(D.slice(1).map(r => r.at(-1)), [null, null, 'evet', 'evet']);
  assert.equal(S[tr('tab.added')].rows[1].at(-1), 'evet'); assert.ok(!JSON.stringify(diffSheets(tr, 'tr', R, m)).includes('Filtreye'));
});
test('açılış: sayfadaki örnek özeti hesaplananla aynıdır; indirme kodu açılışta yüklenmez', async () => {
  const { readFileSync } = await import('node:fs'), { sampleRows } = await import('../web/js/sample.js'), html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8'), S = sampleRows('tr');
  assert.equal(/<h2 id="summary">([^<]*)<\/h2>/.exec(html)[1], summaryText(tr, 'tr', compare(S.a, S.b))); assert.ok(!html.includes('js/export.js'));
});
