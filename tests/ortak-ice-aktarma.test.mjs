// Ortak içe aktarma paketine geçiş (ysfdurak.com/sablonlar/ice-aktarma, paket 1). Her örnek eski okuyucuda yanlış okunuyordu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readWorkbook } from '../web/js/read.js';

const enc = s => new TextEncoder().encode(s);
const oku = async (metin, ad = 'rapor.csv') => (await readWorkbook(enc(metin), ad, null)).sheets[0].rows.filter(r => r.some(v => v != null));

test('tek sütunda ondalık virgül ayraç sayılmaz', async () => {
  assert.deepEqual(await oku('tutar\n1,5\n2,5\n'), [['tutar'], ['1,5'], ['2,5']]);
});
test('yalnız \\r ile biten satırlar (eski Mac kaydı) ayrı satırdır', async () => {
  assert.deepEqual(await oku('kod;ad\rA;1\rB;2'), [['kod', 'ad'], ['A', '1'], ['B', '2']]);
});
test('Excel ayraç bildirimi "sep=;" veri satırı sayılmaz', async () => {
  assert.deepEqual(await oku('sep=;\nkod;ad\nA;1\n'), [['kod', 'ad'], ['A', '1']]);
});
test('yıl başlıkları ve inç işareti (geçişte bozulmasın)', async () => {
  assert.deepEqual(await oku('2024,2025\n10,20\n'), [['2024', '2025'], ['10', '20']]);
  assert.deepEqual(await oku('ad;boy\n12" boru;5\n3" vana;6\n'), [['ad', 'boy'], ['12" boru', '5'], ['3" vana', '6']]);
});
test('metin olmayan ve boş dosya hata kodu verir', async () => {
  await assert.rejects(readWorkbook(new Uint8Array([65, 0, 66, 0]), 'a.csv', null), { code: 'notTable' });
  await assert.rejects(readWorkbook(enc(''), 'a.csv', null), { code: 'empty' });
});
