// MCP protokol testi (sunucuyu gerçekten başlatır) ve farklar Excel'inin geri okunması.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { sampleRows } from '../web/js/sample.js';
import { compare } from '../web/js/core.js';
import { makeT } from '../web/js/i18n.js';
import { diffSheets, buildXlsx } from '../web/js/export.js';
import { readWorkbook } from '../web/js/read.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(path.join(here, '../mcp/package.json'));
const { Client } = await import(pathToFileURL(req.resolve('@modelcontextprotocol/client')).href);
const { StdioClientTransport } = await import(pathToFileURL(req.resolve('@modelcontextprotocol/client/stdio')).href);
const JSZip = req('jszip');
const csv = rows => rows.map(r => r.map(v => (v == null ? '' : /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))).join(';')).join('\r\n');

test('farklar Excel\'i: sayfalar, renkli değişen hücre, formül enjeksiyonu yok, kendi okuyucumuzla geri okunur', async () => {
  const a = [['Kod', 'Not', 'Tutar'], ['A', 'ilk', 10], ['B', 'x', 20]], b = [['Kod', 'Not', 'Tutar'], ['A', '=HYPERLINK("http://x","tıkla")', 11], ['C', '@SUM(1,2)', 5]];
  const t = makeT('tr'), res = compare(a, b);
  const bytes = await buildXlsx(JSZip, diffSheets(t, 'tr', res, { fileA: 'a', fileB: 'b', date: '2026-11-26' }));
  const wb = await readWorkbook(bytes, 'f.xlsx', JSZip);
  assert.deepEqual(wb.sheets.map(s => s.name), ['Özet', 'Değişenler', 'Eklenenler', 'Kalkanlar']);
  assert.equal(wb.sheets[1].rows[1][0], 'A');
  assert.ok(wb.sheets[1].rows[1].includes('=HYPERLINK("http://x","tıkla")'), 'değer metin olarak korunur');
  const z = await JSZip.loadAsync(bytes), x = await z.file('xl/worksheets/sheet2.xml').async('string');
  assert.ok(!/<f>/.test(x), 'hiç formül hücresi yok');
  assert.match(x, /t="inlineStr"><is><t xml:space="preserve">=HYPERLINK/);
  assert.match(x, / s="2"/, 'değişen hücre stili (sarı)');
});

test('farklar Excel\'i: sayılar binlik biçimli, anahtar sütun biçimsiz, ondalık korunur', async () => {
  const a = [['Kod', 'Tutar', 'Oran'], [2024001, 1250000, 0.125], [2024002, 20, 1]], b = [['Kod', 'Tutar', 'Oran'], [2024001, 1300000, 0.25], [2024003, 7, 2]];
  const t = makeT('tr'), res = compare(a, b);
  const bytes = await buildXlsx(JSZip, diffSheets(t, 'tr', res, { fileA: 'a', fileB: 'b', date: '2026-11-28' }));
  const z = await JSZip.loadAsync(bytes), st = await z.file('xl/styles.xml').async('string'), x = await z.file('xl/worksheets/sheet2.xml').async('string');
  const xfs = [...st.match(/<cellXfs[^>]*>(.*)<\/cellXfs>/s)[1].matchAll(/<xf [^>]*numFmtId="(\d+)"/g)].map(m => +m[1]);
  const fmt = (xml, ref) => { const m = xml.match(new RegExp(`<c r="${ref}"(?: s="(\\d+)")?`)); return xfs[+(m[1] || 0)]; };
  assert.equal(fmt(x, 'A2'), 0, 'anahtar (kod) binlik ayraç almaz');
  assert.equal(fmt(x, 'B2'), 3, 'tam sayı tutar #,##0');
  assert.match(st, /numFmtId="164" formatCode="#,##0\.0###"/);
  const added = await z.file('xl/worksheets/sheet3.xml').async('string');
  assert.equal(fmt(added, 'A2'), 0, 'eklenenler sayfasında da anahtar biçimsiz');
  assert.equal(fmt(added, 'B2'), 3);
  const wb = await readWorkbook(bytes, 'f.xlsx', JSZip);
  assert.equal(wb.sheets[1].rows[1][0], 2024001, 'biçim değeri değiştirmez, tarih sanılmaz');
});

test('MCP: kiyasla, farklari_listele, farklari_kaydet; izinli klasör ve üzerine yazma korumaları', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'kiyas-')), S = sampleRows('tr');
  const fa = path.join(dir, 'Şubat.csv'), fb = path.join(dir, 'Mart.csv');
  await writeFile(fa, '﻿' + csv(S.a)); await writeFile(fb, '﻿' + csv(S.b));
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(here, '../mcp/server.mjs'), dir] }));
  try {
    assert.deepEqual((await client.listTools()).tools.map(x => x.name).sort(), ['farklari_kaydet', 'farklari_listele', 'kiyasla', 'sayfalari_karsilastir', 'sicramalari_bul']);
    assert.match((await client.callTool({ name: 'sicramalari_bul', arguments: { dosyalar: [fa, fb] } })).content[0].text, /en az 4 ay/);
    // Adında yıl olmayan, sırası belirsiz aylar: yanıt hangi ayın ilk sayıldığını söyler (1 Ocak 2027)
    const aylar = []; for (const [i, ad] of ['Mart', 'Haziran', 'Eylül', 'Aralık'].entries()) { const f = path.join(dir, `stok ${ad}.csv`); await writeFile(f, 'Kod;Ad;Tutar\n' + Array.from({ length: 10 }, (_, k) => `K${k};Kalem ${k};${(100 + k) * (k === 2 && i === 3 ? 0 : 1)}`).join('\n')); aylar.push(f); }
    const yanit = async dil => (await client.callTool({ name: 'sicramalari_bul', arguments: { dosyalar: aylar, dil } })).content[0].text; assert.match(await yanit('tr'), /yıl yok; Mart ilk ay sayıldı/); assert.match(await yanit('en'), /March was taken as the first month/);
    // Yeri değişen mal: özet, sayım ve listeler (28 Aralık 2026)
    const st = Array.from({ length: 12 }, (_, i) => ['A-' + i, 'SK-' + (i % 5), 'L' + i, String(100 + i)]), H = ['Raf', 'Stok Kodu', 'Lot No', 'Miktar'], ra = path.join(dir, 'stok1.csv'), rb = path.join(dir, 'stok2.csv');
    await writeFile(ra, csv([H, ...st])); await writeFile(rb, csv([H, ...st.map((r, i) => (i === 3 ? ['C-1', ...r.slice(1)] : i === 7 ? ['C-2', r[1], r[2], '50'] : r))]));
    const cagir = async (name, e = {}) => (await client.callTool({ name, arguments: { eski: ra, yeni: rb, ...e } })).content[0].text;
    const yk = await cagir('kiyasla'); assert.match(yk, /2 satırın yeri değişti \(Raf\); bunların 1 tanesinde/); assert.match(yk, /Değişen: 1 · Yalnız yeri değişen: 1 · Eklenen: 0 · Kalkan: 0/); assert.match(await cagir('kiyasla', { dil: 'en' }), /Changed: 1 · Moved only: 1 · Added: 0 · Removed: 0/);
    assert.match(await cagir('farklari_listele', { tur: 'yeri_degisen' }), /^- L3: Raf A-3 → C-1$/); assert.match(await cagir('farklari_listele', { tur: 'degisen' }), /Miktar 107 → 50 \(−57\); yeri değişti$/);
    assert.match(await cagir('kiyasla', { anahtar: ['Raf', 'Stok Kodu', 'Lot No'] }), /Eklenen: 2 · Kalkan: 2/);
    const hep = (await client.callTool({ name: 'sayfalari_karsilastir', arguments: { eski: fa, yeni: fb } })).content[0].text; assert.match(hep, /Değişen \d+/);
    const k = (await client.callTool({ name: 'kiyasla', arguments: { eski: fa, yeni: fb, boyut: 'Depo' } })).content[0].text;
    assert.match(k, /Tutar \(TL\) toplamı 6\.183\.810 → 6\.793\.120/); assert.match(k, /Satırlar Kalem No ile eşleştirildi\./); assert.match(k, /Tutar → Tutar \(TL\)/); assert.match(k, /Depo değerleri/);
    // Verilen anahtardan belirgin iyi öneri varsa yanıtta söylenir (28 Aralık 2026)
    const DU = ['Hazır', 'Yolda', 'Teslim'], h = ['Sipariş No', 'Kalem', 'Ürün', 'Durum', 'Miktar'], s1 = Array.from({ length: 80 }, (_, i) => [4500100 + (i >> 1), 10 * (1 + i % 2), 'Ürün ' + i % 13, DU[i % 2], 5 + i]), s2 = s1.map((r, i) => (i < 30 ? [r[0], r[1], r[2], DU[DU.indexOf(r[3]) + 1], r[4]] : r));
    const ka = path.join(path.dirname(fa), 'sip-a.csv'), kb = path.join(path.dirname(fa), 'sip-b.csv'); await writeFile(ka, csv([h, ...s1])); await writeFile(kb, csv([h, ...s2]));
    const sor = async (anahtar, dil) => (await client.callTool({ name: 'kiyasla', arguments: { eski: ka, yeni: kb, anahtar, dil } })).content[0].text;
    assert.match(await sor(['Sipariş No', 'Durum']), /"Durum" sütunu değişen satırlar .*\(15 \/ 15\); Sipariş No \+ Kalem ile 0 \/ 0 olur\. .*anahtar: \["Sipariş No","Kalem"\]/); assert.match(await sor(['Sipariş No', 'Durum'], 'en'), /Rows whose "Durum" changed .*call again with anahtar/); assert.doesNotMatch(await sor(['Sipariş No', 'Kalem']), /kalktı \+ eklendi/);
    // Satır listesi ve kaydedilen dosya da uyarısız gitmez; listede satır olmasa bile
    for (const [name, x] of [['farklari_listele', { tur: 'eklenen' }], ['farklari_listele', { tur: 'degisen' }], ['farklari_kaydet', { hedef: path.join(path.dirname(fa), 'uyari.xlsx') }]]) for (const [dil, soz] of [['tr', /! "Durum" sütunu değişen .*anahtar: \[/], ['en', /! Rows whose "Durum" changed .*anahtar: \[/]]) {
      const c = async k => (await client.callTool({ name, arguments: { eski: ka, yeni: kb, anahtar: k, dil, ...x, ...(x.hedef ? { hedef: x.hedef.replace('.xlsx', `-${dil}-${k.length}${k[1]}.xlsx`) } : {}) } })).content[0].text;
      assert.match(await c(['Sipariş No', 'Durum']), soz, name); assert.doesNotMatch(await c(['Sipariş No', 'Kalem']), /^! /m, name);
    }
    const l = (await client.callTool({ name: 'farklari_listele', arguments: { eski: fa, yeni: fb, tur: 'eklenen' } })).content[0].text;
    assert.equal(l.trim().split('\n').length, 4, 'başlık + 3 eklenen satır');
    const hedef = path.join(dir, 'farklar.xlsx');
    const s = (await client.callTool({ name: 'farklari_kaydet', arguments: { eski: fa, yeni: fb, hedef } })).content[0].text;
    assert.match(s, /Kaydedildi/);
    const wb = await readWorkbook(new Uint8Array(await readFile(hedef)), 'farklar.xlsx', JSZip);
    assert.equal(wb.sheets[1].rows.length, 13, 'Değişenler: başlık + 12');
    const again = await client.callTool({ name: 'farklari_kaydet', arguments: { eski: fa, yeni: fb, hedef } });
    assert.ok(again.isError || /üzerine yazılmaz/.test(again.content[0].text));
    const out = await client.callTool({ name: 'kiyasla', arguments: { eski: path.join(os.tmpdir(), '..', 'etc', 'hosts'), yeni: fb } });
    assert.ok(out.isError || /dışında|not found|bulunamadı/.test(out.content[0].text));
  } finally { await client.close(); }
});

test('MCP: yüzde sütunu (K58) ve artış/azalış (K61) ekranla aynı biçimde', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'kiyas-')), fa = path.join(dir, 'a.csv'), fb = path.join(dir, 'b.csv');
  await writeFile(fa, 'Kod;Oran;Tutar\nA;12%;100\nB;%40;200\n'); await writeFile(fb, 'Kod;Oran;Tutar\nA;15%;150\nB;%40;180\n');
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(here, '../mcp/server.mjs'), dir] }));
  try {
    const l = (await client.callTool({ name: 'farklari_listele', arguments: { eski: fa, yeni: fb, tur: 'degisen' } })).content[0].text;
    assert.match(l, /Oran %12 → %15 \(\+3 puan\)/);
    const le = (await client.callTool({ name: 'farklari_listele', arguments: { eski: fa, yeni: fb, tur: 'degisen', dil: 'en' } })).content[0].text;
    assert.match(le, /Oran 12% → 15% \(\+3 pts\)/);
    const k = (await client.callTool({ name: 'kiyasla', arguments: { eski: fa, yeni: fb } })).content[0].text;
    assert.match(k, /1 satırda Tutar arttı \+50 · 1 satırda azaldı −20/);
    const hedef = path.join(dir, 'f.xlsx');
    await client.callTool({ name: 'farklari_kaydet', arguments: { eski: fa, yeni: fb, hedef } });
    const z = await JSZip.loadAsync(await readFile(hedef));
    assert.match(await z.file('xl/styles.xml').async('string'), /General&quot; puan&quot;/);
  } finally { await client.close(); }
});

test('MCP turu 4c: izinli klasördeki sarkan sembolik bağ üzerinden dışarıya yazılmaz', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'kiyas-')), disari = await mkdtemp(path.join(os.tmpdir(), 'kiyas-disari-'));
  const fa = path.join(dir, 'a.csv'), fb = path.join(dir, 'b.csv');
  await writeFile(fa, 'Kod;Tutar\nA;10\n'); await writeFile(fb, 'Kod;Tutar\nA;11\n');
  const { symlink, access } = await import('node:fs/promises');
  const kacak = path.join(disari, 'kacak.xlsx'), tuzak = path.join(dir, 'tuzak.xlsx');
  await symlink(kacak, tuzak);
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(here, '../mcp/server.mjs'), dir] }));
  try {
    const r = await client.callTool({ name: 'farklari_kaydet', arguments: { eski: fa, yeni: fb, hedef: tuzak } });
    assert.ok(r.isError, 'hata olarak döner');
    await assert.rejects(access(kacak), 'izinli klasör dışında dosya oluşmaz');
  } finally { await client.close(); }
});

// Yanlış yazılan alan sessizce yok sayılırsa araç başka bir işi yapıp başarılı görünür (MCP turu, 24 Aralık 2026).
test('MCP: her araç tanınmayan alanı reddeder ve geçerli alanları söyler', async () => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(here, '../mcp/server.mjs'), os.tmpdir()] }));
  try {
    for (const { name } of (await client.listTools()).tools) {
      const r = await client.callTool({ name, arguments: { boyle_bir_alan_yok: 1 } });
      assert.ok(r.isError && /boyle_bir_alan_yok/.test(r.content[0].text) && /Geçerli alanlar/.test(r.content[0].text), name + ': ' + r.content[0].text.slice(0, 200));
    }
  } finally { await client.close(); }
});

test('MCP: kodu değişen satır söylenir, düzelten anahtar verilir; başlık satırı seçilir (28 Aralık 2026)', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'kiyas-')), yol = n => path.join(dir, n), csv = l => l.map(r => r.join(';')).join('\n') + '\n', h = ['Sicil No', 'Ad Soyad', 'Giriş', 'Ücret'];
  const AD = ['Alp', 'Beril', 'Ceyda', 'Doruk', 'Ebru', 'Ferit', 'Gizem', 'Hakan'], SO = ['Akın', 'Bulut', 'Demirci', 'Ergin', 'Kurt', 'Polat', 'Sezer', 'Turan'], a = Array.from({ length: 64 }, (_, i) => [1000 + i * 3, `${AD[i % 8]} ${SO[i >> 3]}`, `${10 + i % 19}.${10 + i % 3}.20${10 + i % 15}`, 33000 + i * 170]);
  a[40][1] = a[11][1]; const b = a.map(r => r.slice()); b[20][0] = 7777; b[5][3] += 900; b.splice(50, 1); b.push([8001, 'Yeni Gelen', '14.09.2026', 41000]);
  await writeFile(yol('a.csv'), csv([h, ...a])); await writeFile(yol('b.csv'), csv([h, ...b])); await writeFile(yol('c.csv'), csv([['Rapor', 'x', 'y', 'z'], ['no', 'ad', 'giriş', 'ücret'], h, ...a])); await writeFile(yol('d.csv'), csv([['Rapor', 'x', 'y', 'z'], h, ...b]));
  const client = new Client({ name: 'test', version: '1.0.0' }); await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(here, '../mcp/server.mjs'), dir] }));
  try {
    const sor = async (name, x) => client.callTool({ name, arguments: { eski: yol('a.csv'), yeni: yol('b.csv'), ...x } }), yaz = async (n, x) => (await sor(n, x)).content[0].text;
    assert.match(await yaz('kiyasla', {}), /^! 1 kayıt hem Kalkanlar'da hem Eklenenler'de \(ör\. Ebru Demirci\); "Sicil No" sütunu değişmiş olabilir\. .*anahtar: \["Ad Soyad","Giriş"\]$/m); assert.match(await yaz('farklari_listele', { tur: 'kalkan', dil: 'en' }), /^! 1 record is in both Removed and Added \(e\.g\. Ebru Demirci\); the "Sicil No" column may have changed\./m);
    assert.match(await yaz('farklari_kaydet', { hedef: yol('f.xlsx') }), /hem Kalkanlar'da hem Eklenenler'de/); assert.doesNotMatch(await yaz('kiyasla', { anahtar: ['Ad Soyad', 'Giriş'] }), /hem Kalkanlar'da hem Eklenenler'de/);
    const x = { eski: yol('c.csv'), yeni: yol('d.csv'), baslik_satiri_eski: 3, baslik_satiri_yeni: 2 }; assert.match(await yaz('kiyasla', x), /Satırlar Sicil No ile eşleştirildi/);
    for (const [ad, z] of [['farklari_listele', { tur: 'eklenen', anahtar: ['Sicil No', 'Yok Böyle'] }], ['kiyasla', { olcu: 'Yok Böyle' }], ['kiyasla', { boyut: 'Yok Böyle' }]]) { const e = await sor(ad, z); assert.ok(e.isError && /Yok Böyle.*Sicil No, Ad Soyad/.test(e.content[0].text), JSON.stringify(z)); }
    for (const ad of ['Ad Soyad', 'Giriş']) { const e = await sor('kiyasla', { olcu: ad }); assert.ok(e.isError && /sayı sütunu değil.*Ücret/.test(e.content[0].text), ad); }
    const bos = await sor('kiyasla', { ...x, baslik_satiri_eski: 900 }); assert.ok(bos.isError && /Başlık satırı boş ya da yok/.test(bos.content[0].text));
  } finally { await client.close(); }
});
