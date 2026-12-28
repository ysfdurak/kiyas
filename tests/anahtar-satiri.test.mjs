// Anahtar tahmindir (27 Aralık 2026 kararı): farklı sonuç veren ikinci aday sessiz kalmaz, elle seçilen anahtar hatırlanır.
// Beklenen sayılar tablonun kurgusundan gelir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, headSig } from '../web/js/core.js';
import { makeT, keyLine } from '../web/js/i18n.js';

const tr = makeT('tr'), en = makeT('en'), anahtar = r => r.key.cols.map(k => r.A.columns[r.map.pairs[k].a].name), say = r => [r.diff.added.length, r.diff.removed.length, r.diff.changed.length];
const UR = ['Vida', 'Conta', 'Rulman', 'Filtre', 'Kayış', 'Somun', 'Yay'];
/** 40 teslimat, ay içinde her biri tek satır; kalem numarası 10, 20 ya da 30. */
const tekSatir = (kalem = 'Klm.') => [['Teslimat', kalem, 'Malzeme', 'Miktar', 'Durum'], ...Array.from({ length: 40 }, (_, i) => [String(80000100 + i * 3), String(10 * (1 + i % 3)), UR[i % 7] + ' ' + i, String(5 + i * 3), ['Açık', 'Kapalı'][i % 2]])];

test('belge o ay tek başına benzersiz olsa bile anahtar belge + kalemdir; fark varsa satır sayısı söylenir', () => {
  for (const kalem of ['Klm.', 'Item', 'Pos', 'Satır', 'Sıra', 'Kalem No']) {
    const a = tekSatir(kalem), b = a.map(r => r.slice());
    // 4 teslimatta eski kalem kalktı, aynı belgeye başka kalem girdi: 4 kalkan + 4 eklenen; 1 satırda yalnız miktar değişti
    [3, 11, 20, 33].forEach(i => { b[i] = [b[i][0], '40', 'Yeni ürün ' + i, '999', 'Hazır']; }); b[25][3] = '1';
    const r = compare(a, b); assert.deepEqual(anahtar(r), ['Teslimat', kalem]); assert.deepEqual(say(r), [4, 4, 1], kalem);
    const l = keyLine(tr, r); assert.equal(l.by, `Satırlar Teslimat + ${kalem} ile eşleştirildi.`); assert.equal(l.rival, 'Yalnız Teslimat ile bakılırsa 4 satır başka satırla eşleşir.');
    assert.equal(keyLine(en, r).rival, 'Matched by Teslimat alone, 4 rows would pair with a different row.');
  }
});
test('aday anahtarlar aynı sonucu veriyorsa ek söz yok', () => {
  const a = tekSatir(), b = a.map(r => r.slice()); b[4][3] = '7'; b.splice(9, 1);
  const r = compare(a, b); assert.deepEqual(say(r), [0, 1, 1]); assert.equal(r.keyRival, null); assert.equal(keyLine(tr, r).rival, ''); assert.equal(keyLine(tr, r).more, '');
});
test('solda duran, satır başına yeniden verilen belge no anahtar olmaz (stok listesinde Teslimat, fiyat listesinde Sipariş)', () => {
  const a = [['Teslimat', 'Depo', 'Stok Kodu', 'Miktar']]; for (let i = 0; i < 30; i++) for (const d of ['TR01', 'TR02']) a.push([String(80000000 + a.length * 17), d, 'GD' + (100 + i), String(a.length)]);
  const b = a.map((r, i) => (i && i % 4 === 0 ? ['9' + r[0].slice(1), ...r.slice(1)] : r.slice()));   // 60 satırın 15'inde belge no yenilendi
  const r = compare(a, b); assert.deepEqual(anahtar(r), ['Depo', 'Stok Kodu']); assert.deepEqual(say(r), [0, 0, 15]); assert.equal(r.keyRival.n, 15);
});
test('elle seçilen anahtar aynı başlıklı rapor için hatırlanır; sütun eksikse ya da başlık başkaysa kullanılmaz', () => {
  const a = tekSatir(), b = a.map(r => r.slice()); b[3] = [b[3][0], '40', 'Yeni', '1', 'Açık'];
  const keys = [[headSig(compare(a, b).A), ['Teslimat']]], r = compare(a, b, {}, { keys });
  assert.deepEqual(anahtar(r), ['Teslimat']); assert.equal(r.key.reason, 'remembered'); assert.deepEqual(say(r), [0, 0, 1]); assert.match(keyLine(tr, r).more, /geçen seçimin/);
  const c = [['Belge', ...a[0].slice(1)], ...a.slice(1)]; assert.notEqual(compare(c, c, {}, { keys }).key.reason, 'remembered');
  assert.deepEqual(anahtar(compare(a, b, { key: ['Teslimat', 'Klm.'], source: 'manual' }, { keys })), ['Teslimat', 'Klm.'], 'o anki seçim önce gelir');
});
test('SAP çizgili listede ayırıcı çizgi satırı kayıt sayılmaz', () => {
  const a = tekSatir(), cizgi = a[0].map(() => '--------'); const x = [...a.slice(0, 1), cizgi, ...a.slice(1), cizgi]; const r = compare(x, a); assert.deepEqual(say(r), [0, 0, 0]);
});
test('SAP ve şube başlıkları: VBELN + POSNR, Delivery Note + SipKlm, Şube + Malzeme, WERKS + MATNR', () => {
  for (const [no, kalem] of [['VBELN', 'POSNR'], ['EBELN', 'EBELP'], ['Delivery Note', 'SipKlm']]) { const a = tekSatir(kalem); a[0][0] = no; const b = a.map(r => r.slice()); [3, 11].forEach(i => { b[i] = [b[i][0], '40', 'Yeni', '9', 'Hazır']; }); assert.deepEqual(anahtar(compare(a, b)), [no, kalem]); }
  for (const [yer, mal] of [['Şube', 'Malzeme'], ['İşyeri', 'Malzeme'], ['WERKS', 'MATNR']]) {
    const a = [[yer, mal, 'Raf', 'Miktar']]; for (let i = 0; i < 8; i++) for (const s of ['1', '2', '7']) a.push([s, 'M' + (100 + i), 'K' + (200 + a.length), String(a.length * 3)]);
    const b = a.map(r => r.slice()); [2, 9, 15].forEach(i => { b[i][2] = 'Z' + i; }); const r = compare(a, b); assert.deepEqual(anahtar(r), [yer, mal]); assert.deepEqual([...say(r), r.diff.moved.length], [0, 0, 0, 3]);   // rafı değişen mal: yeri değişti
    assert.equal(keyLine(tr, r).rival, '', 'raf ekleyen aday söylenmez');
  }
});
test('tarih ya da malzeme ekleyen aday söylenmez', () => {
  const a = [['Sipariş No', 'Kalem', 'Malzeme', 'Termin', 'Miktar']]; for (let i = 0; i < 20; i++) for (let q = 1; q < 4; q++) a.push([String(4500000 + i), String(q * 10), 'M' + (100 + a.length), `${String(1 + a.length % 28).padStart(2, '0')}.0${q}.2026`, String(a.length)]);
  const b = a.map(r => r.slice()); [4, 9, 30].forEach(i => { b[i][2] = 'X' + i; b[i][3] = '05.09.2026'; }); const r = compare(a, b); assert.deepEqual(anahtar(r), ['Sipariş No', 'Kalem']); assert.equal(keyLine(tr, r).rival, '');
});
