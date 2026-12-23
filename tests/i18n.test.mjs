// Çeviri kataloğu denetimi: Türkçe ve İngilizce anahtarlar aynı, yer tutucular aynı, İngilizcede Türkçe harf yok.
// Eksik İngilizce anahtar sessizce Türkçe metne düşerdi (makeT yedek olarak Türkçeyi kullanır).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DICT } from '../web/js/i18n.js';
import '../web/js/aylar-metin.js';   // aylar kipinin metinleri ortak sözlüğe eklenir, aynı kurallarla denetlenir

const base = k => k.replace(/\.one$/, '');
const holders = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');

test('i18n: TR ve EN aynı anahtarları taşır (".one" yalnız İngilizce tekil biçimi)', () => {
  const tr = Object.keys(DICT.tr), en = Object.keys(DICT.en).filter(k => !k.endsWith('.one'));
  assert.deepEqual(en.filter(k => !(k in DICT.tr)), [], 'İngilizcede fazladan anahtar');
  assert.deepEqual(tr.filter(k => !(k in DICT.en)), [], 'İngilizcede eksik anahtar');
  Object.keys(DICT.en).filter(k => k.endsWith('.one')).forEach(k => assert.ok(base(k) in DICT.en, `${k} için temel anahtar yok`));
});

test('i18n: yer tutucular iki dilde aynı', () => {
  Object.keys(DICT.tr).forEach(k => assert.equal(holders(DICT.en[k]), holders(DICT.tr[k]), k));
  // Tekil biçim {n} yerine "1" yazabilir; geri kalan yer tutucular aynı kalmalı
  Object.keys(DICT.en).filter(k => k.endsWith('.one')).forEach(k => {
    const a = holders(DICT.en[k]).split(',').filter(x => x && x !== 'n'), b = holders(DICT.en[base(k)]).split(',').filter(x => x && x !== 'n');
    assert.deepEqual(a, b, k);
  });
});

test('i18n: İngilizce metinde Türkçe harf yok', () => {
  const allow = /T[üu]rk[çc]e(ye)?|Türkçeye geç|Kıyas/g;   // dil düğmesi Türkçe yazılır; ürün adı her dilde "Kıyas" (K33, portföyde "Duruş" gibi)
  Object.entries(DICT.en).forEach(([k, v]) => { if (k.startsWith('lang.')) return; assert.doesNotMatch(v.replace(allow, ''), /[çğıöşüÇĞİÖŞÜ]/, `${k}: ${v}`); });
});

test('i18n: kullanıcı kararları (14 Ara) metinleri iki dilde (K14 ayar ve düğme, K19 uyarı, K49 ekran okuyucu)', () => {
  ['set.zeros', 'set.zerosHint', 'n.zerosBtn', 'n.zerosOn', 'ex.k.zeros', 'set.unlike', 'tbl.old', 'tbl.new', 'sample.tag'].forEach(k => {
    assert.ok(DICT.tr[k] && DICT.en[k], k); assert.notEqual(DICT.en[k], DICT.tr[k], `${k} çevrilmemiş`);
  });
});

test('i18n: kullanıcı kararları (14 Ara, 2. tur) metinleri iki dilde (K58 puan, K61 artış/azalış)', () => {
  ['sum.up', 'sum.down', 'sum.downAlso', 'unit.pts', 'ex.pts', 'ex.k.up', 'ex.k.down', 'br.ariaSplit', 'set.tolHint'].forEach(k => {
    assert.ok(DICT.tr[k] && DICT.en[k], k); assert.notEqual(DICT.en[k], DICT.tr[k], `${k} çevrilmemiş`);
  });
  assert.ok(!('sum.changed' in DICT.tr), 'eski tek parça "değişti" metni kalktı');
});
