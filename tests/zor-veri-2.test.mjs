// Zor veri turu, ikinci tur (27 Aralık 2026). Beklenen değerler elle yazıldı: her çiftte hangi hücrenin değiştiği kuruluştan bellidir.
// kiyas-sentetik-2-02 (boşluklu binlik anahtar), 2-03 ve denetci2-kiyas-01 (tarih sanılan kod sütunları), 2-04 (yıl başta iki haneli yazım),
// denetci2-kiyas-02 (yalnız yazımda ayrışan anahtar), K4 ve K5 (bozuk CSV satırı "kalkan" sayılmaz, okuma hatasının gerçek nedeni).
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, parseDate } from '../web/js/core.js';
import { readWorkbook } from '../web/js/read.js';
import { makeT, resultNotes, noteText, DICT } from '../web/js/i18n.js';

const tr = makeT('tr'), en = makeT('en'), p = n => String(n).padStart(2, '0');
const say = r => [r.diff.changed.length + r.diff.moved.length, r.diff.added.length, r.diff.removed.length], kod = r => resultNotes(tr, r).map(n => n.code);
const metin = (t, r, c) => { const n = resultNotes(t, r).find(x => x.code === c); return n && noteText(t, n.code, n.args).text; };
const oku = async s => (await readWorkbook(new TextEncoder().encode(s), 'rapor.csv', null)).sheets[0].rows;

const no = Array.from({ length: 40 }, (_, i) => 1007 + i * 37), bin = (k, a) => String(k).replace(/\B(?=(\d{3})+$)/g, a);
const cift = f => compare([['Sipariş No', 'Depo', 'Adet'], ...no.map((k, i) => [String(k), 'Gebze', 5 + i])], [['Sipariş No', 'Depo', 'Adet'], ...no.map((k, i) => [f(k), 'Gebze', 5 + i])]);
for (const [ad, a] of [['boşluk', ' '], ['bölünmez boşluk', '\u00a0'], ['dar bölünmez boşluk', '\u202f'], ['ince boşluk', '\u2009'], ['rakam boşluğu', '\u2007'], ['çift boşluk', '  ']]) test(`2-02: binliği ${ad} ile ayrılmış anahtar eşleşir ve söylenir`, () => {
  const r = cift(k => bin(k, a)); assert.deepEqual(say(r), [0, 0, 0]); assert.ok(kod(r).includes('keyNorm'));
});
for (const [ad, f] of [['1.007E3', k => k / 1000 + 'E3'], ['+1007', k => '+' + k], ['1007 TL', k => k + ' TL'], ['1,007', k => bin(k, ',')], ["'1007", k => "'" + k]]) test(`denetci2-02: "${ad}" ayrı koddur ama ayrışmanın yalnız yazımda olduğu söylenir`, () => {
  const r = cift(f); assert.deepEqual(say(r), [0, 40, 40]); assert.match(metin(tr, r, 'spellKeys'), /^40 eklenen satırın/); assert.match(metin(en, r, 'spellKeys'), /^40 added rows/);
});
test('denetci2-02: baştaki sıfır kendi notuyla söylenir, gerçekten yeni kod için not çıkmaz', () => {
  assert.deepEqual(kod(cift(k => '0' + k)), ['zeroKeys']); assert.ok(!kod(cift(k => String(k + 50000))).includes('spellKeys'));
});

// Kod türleri: 60 satır, elle seçilen üç hücre yalnız yazımda değişiyor; üçü de görünmeli
const TUR = { 'Raf Adresi': i => [1 + i % 28, 1 + (i * 5) % 12, 1 + i % 6, '-'], Lokasyon: i => [1 + i % 28, 1 + i % 12, 1 + i % 8, '.'], Sürüm: i => [18 + i % 9, 1 + i % 12, 1 + i % 9, '.'], Hesap: i => [10 + i % 6, 1 + i % 9, 1 + i % 28, '.'], Parti: i => [24 + i % 3, 1 + i % 12, 1 + i % 28, '-'] };
for (const [ad, f] of Object.entries(TUR)) test(`2-03: ${ad} sütunu tarih sayılmaz, yazım değişikliği gizlenmez`, () => {
  const g = Array.from({ length: 60 }, (_, i) => { const [a, b, c, s] = f(i); return ['S' + (100 + i), [p(a), p(b), p(c)].join(s), 5 + i]; }), H = ['Stok Kodu', ad, 'Adet'], B = g.map(r => r.slice());
  const s = f(0)[3], t = s === '-' ? '.' : '-'; B[4][1] = B[4][1].split(s).join(t); B[9][1] = B[9][1].replace(/(\d\d)$/, '20$1'); B[14][1] = '99' + B[14][1].slice(2);
  const r = compare([H, ...g], [H, ...B]); assert.equal(r.A.columns[1].type, 'text'); assert.deepEqual(say(r), [3, 0, 0]); assert.deepEqual(kod(r), []);
});
test('2-03: çizim no, belge no da kod olarak kalır; adı tarih olan ya da karşılığı kesin tarih olan sütun tarihtir', () => {
  const tip = (ad, f, g = f) => { const H = ['Stok Kodu', ad], L = h => [H, ...Array.from({ length: 40 }, (_, i) => ['S' + i, h(1 + i % 28, 1 + i % 12, 2024 + i % 3)])]; const r = compare(L(f), L(g)); return [r.A.columns[1].type, r.B.columns[1].type, r.diff.changed.length]; };
  assert.deepEqual(tip('Çizim', (d, m) => `${p(d)}-${p(m)}-${1000 + d * 90}`), ['text', 'text', 0]); assert.deepEqual(tip('Belge', (d, m, y) => `${y}/${p(m)}/${p(d)}`), ['text', 'text', 0]);
  assert.deepEqual(tip('Sevk Tarihi', (d, m, y) => `${p(d)}-${p(m)}-${y}`, (d, m, y) => `${y}/${p(m)}/${p(d)}`), ['date', 'date', 0]);
  assert.deepEqual(tip('Sevk', (d, m, y) => `${p(d)}.${p(m)}.${y}`, (d, m, y) => `${p(d)}-${p(m)}-${String(y).slice(2)}`), ['date', 'date', 0]);
});
test('denetci2-01: takvimde olmayan gün tarih değildir', () => {
  for (const v of ['30-02-06', '30.02.2026', '31.04.2026', '2026-02-29']) assert.equal(parseDate(v), null, v);
  assert.equal(parseDate('29.02.2024'), '2024-02-29'); assert.equal(parseDate('31.12.9999'), '9999-12-31');
});
test('2-04: "26-01-13" (yıl başta) gün-ay-yıl okunmaz; sütunun tanınmadığı söylenir', () => {
  const L = f => [['İrsaliye', 'Sevk Tarihi'], ...Array.from({ length: 31 }, (_, i) => ['IRS' + i, f(i + 1)])];
  const r = compare(L(d => `${p(d)}.01.2026`), L(d => `26-01-${p(d)}`)); assert.equal(r.B.columns[1].type, 'text'); assert.ok(kod(r).includes('dateText'));
  assert.deepEqual(say(compare(L(d => `26-01-${p(d)}`), L(d => `26-01-${p(d)}`))), [0, 0, 0]);
  // yıl sonu listesi ("31.12.05" … "31.12.30") tarihtir
  assert.equal(compare([['Fiş', 'Tarih'], ...Array.from({ length: 26 }, (_, i) => ['F' + i, `31.12.${p(5 + i)}`])], [['Fiş', 'Tarih'], ['F1', '31.12.06'], ['F2', '31.12.07']]).A.columns[1].type, 'date');
});

const csv = L => 'Sipariş;Müşteri;Adet;Tutar\n' + L.join('\n') + '\n', satir = i => `SP${100 + i};Ak Ltd;${i};${i * 10}`, on = Array.from({ length: 20 }, (_, i) => satir(i));
test('K4, K5: fazla alanlı satır alınmaz, sayısı söylenir; öbür dosyadaki karşılığı "kalkan" sayılmaz', async () => {
  const b = on.slice(); b[3] = 'SP103;Boz; Ltd;3;30'; b[7] = satir(7) + '5'; b.splice(12, 1);   // 1 bozuk, 1 değişen (70 → 705), 1 gerçekten kalkan
  const r = compare(await oku(csv(on)), await oku(csv(b)));
  assert.deepEqual(say(r), [1, 0, 1]); assert.equal(r.okuma.twinA, 1);
  // elle: eski toplam 1900 - 30 (karşılığı okunamayan) = 1870; yeni 1870 - 120 (kalkan) + 635 = 2385
  assert.equal(r.bridge.oldTotal, 1870); assert.equal(r.bridge.newTotal, 2385);
  const m = metin(tr, r, 'alanAtla'); assert.match(m, /1 satırın alan sayısı/); assert.match(m, /satır 5\)/); assert.match(m, /18 \+ 1 = 19/); assert.match(m, /karşılığı bulunan 1 satır/);
  assert.match(metin(en, r, 'alanAtla'), /1 row does not have/);
});
test('K5: okunamayan satırın başka sütunundaki sayı, gerçekten kalkan satırı gizlemez', async () => {
  const L = l => 'Sicil;Ad;Adet\n' + l.join('\n') + '\n', g = Array.from({ length: 20 }, (_, i) => `${i * 7 + 5};Ad ${i};${i * 7 + 6}`);   // Sicil 5, 12, 19 …
  g[4] = '33;"Ad; 4";12'; const b = g.slice(); b[4] = '33;Ad; 4;12'; b.splice(1, 1);   // sicil 33 bozuk (son alanı 12), sicil 12 gerçekten kalktı
  const r = compare(await oku(L(g)), await oku(L(b))); assert.deepEqual(say(r), [0, 0, 1]); assert.equal(r.A.rows[r.diff.removed[0]][0], '12');
});
test('K4: tek bir aşırı uzun satır başlık sanılmaz, yalnız o satır alınmaz', async () => {
  for (const yer of [0, 1, 7]) { const b = on.slice(); b.splice(yer, 0, 'S99;' + Array(11).fill('x').join(';'));
    const r = compare(await oku(csv(on)), await oku(csv(b))); assert.deepEqual(say(r), [0, 0, 0], 'yer ' + yer); assert.equal(r.okuma.b.atlananlar.length, 1); assert.equal(r.okuma.b.atlananlar[0].satir, yer + 2); }
});
test('K4: sondaki alanı yazılmamış satır boş hücreyle alınır ve söylenir; toplam satırı ve dip not denetlenmez', async () => {
  const b = on.slice(); b[5] = 'SP105;Ak Ltd;5'; const r = compare(await oku(csv(on)), await oku(csv(b))); assert.deepEqual(say(r), [1, 0, 0]); assert.match(metin(tr, r, 'alanKisa'), /1 satırda/);
  const c = csv([...on, 'Genel Toplam;1900', '', 'Hazırlayan: planlama']), s = compare(await oku(c), await oku(c)); assert.deepEqual(say(s), [0, 0, 0]); assert.deepEqual(kod(s), ['totals']);
});
test('5-06: kapanmayan tırnak ve uyuşmayan başlık "tablo değil" diye gösterilmez, nedeni yazar', async () => {
  const hata = async s => { try { await oku(s); } catch (e) { return e; } throw new Error('hata beklenirdi'); };
  const e = await hata(csv([satir(1), 'SP2;"Boz Ltd;2;20', satir(3)])); assert.equal(e.code, 'okuma'); assert.equal(e.neden, 'kapanmayan-tirnak'); assert.equal(e.satir, 3);
  assert.match(noteText(tr, e.code, { name: 'a.csv', ...e }).text, /a\.csv: Açılan tırnak .* Satır 3\./); assert.match(noteText(en, e.code, { name: 'a.csv', ...e }).text, /quotation mark .* Row 3\./);
  const u = await hata(csv(on.map(x => x + ';ek'))); assert.equal(u.neden, 'baslik-uyusmuyor'); assert.match(noteText(tr, u.code, { name: 'a.csv', ...u }).text, /Başlık satırı veriyle uyuşmuyor/);
  for (const k of ['n.okuma', 'n.okumaUyari', 'n.alanAtla', 'n.alanKisa', 'n.spellKeys']) assert.ok(DICT.tr[k] && DICT.en[k], k);
});

// Üçüncü tur (27 Aralık 2026, tur 6 denetimi)
test('t6-kiyas-01: yanlış gruplanmış boşluk binlik değildir, ayrı koddur', () => {
  for (const f of [k => String(k).replace(/(\d\d)$/, ' $1'), k => String(k).split('').join(' '), k => String(k).slice(0, 3) + ' ' + String(k).slice(3)]) assert.deepEqual(say(cift(f)), [0, 40, 40]);
});
test('t6-kiyas-02: okunamayan satırın anahtarı başka yazılmışsa da eşi "kalkan" sayılmaz', async () => {
  const L = (f, boz) => 'Sipariş No,Adres,Adet\n' + Array.from({ length: 30 }, (_, i) => `${f(1000 + i)},${boz && i === 9 ? 'Cad 9, Kat 2' : 'Cad ' + i},${i}`).join('\n') + '\n', a = await oku(L(String));
  for (const f of [k => bin(k, '\u00a0'), k => bin(k, '\u2009'), k => k + '.0']) { const r = compare(a, await oku(L(f, true))); assert.deepEqual(say(r), [0, 0, 0]); assert.equal(r.okuma.twinA, 1); }
});
test('t6-kiyas-03: içinde "|" geçen not yarıda kesilmez', () => {
  const u = { kod: 'ayrac-belirsiz', ayrac: '|', diger: ',', adaylar: [] };
  assert.match(noteText(tr, 'okumaUyari', { file: 'Eski sürüm', uyari: u }).text, /^Eski sürüm: Ayraç "\|" seçildi, .*elle seçilmeli\.$/);
  assert.match(noteText(en, 'okumaUyari', { file: 'Old version', uyari: u }).text, /^Old version: The delimiter "\|" was chosen, .*by hand\.$/);
});
test('adı kod, belge, sürüm diyen sütunda "05/03/02" ve "2026-3-17" tarih sayılmaz; adı tarih diyende sayılır', () => {
  const L = (ad, f) => [['Stok Kodu', ad], ...Array.from({ length: 40 }, (_, i) => ['S' + i, f(1 + i % 28, 1 + i % 9)])], tip = (ad, f) => { const g = L(ad, f), b = g.map(r => r.slice()); b[5][1] = String(b[5][1]).replaceAll('/', '.').replaceAll('-', '.'); const r = compare(g, b); return [r.A.columns[1].type, r.diff.changed.length + r.diff.moved.length]; };
  for (const ad of ['Belge', 'Raf Adresi', 'Sürüm']) { assert.deepEqual(tip(ad, (d, m) => `${p(d)}/${p(m)}/02`), ['text', 1], ad); assert.deepEqual(tip(ad, (d, m) => `2026-${m}-${d}`), ['text', 1], ad); }
  assert.deepEqual(tip('Belge Tarihi', (d, m) => `${p(d)}/${p(m)}/26`), ['date', 0]);
});
