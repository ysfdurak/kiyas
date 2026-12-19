// 19 Aralık 2026 kararı (B): iki anlamlı sayı sütunu ("1,250", "2,000") öbür dosyadaki aynı sütunun yazımıyla okunur;
// o da belirsizse kullanıcıya sorulur (ekran: iki düğme, MCP: sayi_yazimi parametresi). Yanlış toplam yerine soru.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { compare, settingsOf } from '../web/js/core.js';
import { makeT, resultNotes, noteText } from '../web/js/i18n.js';

const AMB = [['Kod', 'Tutar'], ['1', '1,250'], ['2', '2,000'], ['3', '3,500']];          // iki anlamlı
const EN = [['Kod', 'Tutar'], ['1', '1,250.00'], ['2', '2,000.00'], ['3', '3,600.50']];  // tek anlamlı İngilizce
const TR = [['Kod', 'Tutar'], ['1', '1.250,00'], ['2', '2.000,00'], ['3', '3.600,50']];  // tek anlamlı Türkçe

test('öbür dosya tek anlamlı İngilizce: belirsiz sütun İngilizce okunur (1,250 = 1250), soru yok', () => {
  for (const [a, b, side] of [[AMB, EN, 'A'], [EN, AMB, 'B']]) {
    const r = compare(a, b), c = r[side].columns[1];
    assert.equal(c.style, 'en', side); assert.equal(c.ambiguous.by, 'other');
    assert.deepEqual(r.styleAsk, []);
    assert.equal(r.bridge.delta, side === 'A' ? 100.5 : -100.5, 'yalnız 3. satır değişti: 3.500 → 3.600,50');
    assert.equal(r.diff.changed.length, 1);
    const n = resultNotes(makeT('tr'), r).find(x => x.code === 'numStyleOther');
    assert.ok(n && n.level === 'info', 'not: öbür dosyanın yazımıyla okundu');
    assert.match(noteText(makeT('tr'), n.code, n.args).text, /öbür dosya/);
  }
});

test('öbür dosya tek anlamlı Türkçe: belirsiz sütun Türkçe okunur (1,250 = 1,25)', () => {
  const r = compare(AMB, TR);
  assert.equal(r.A.columns[1].style, 'tr'); assert.equal(r.A.columns[1].ambiguous.by, 'other');
  assert.deepEqual(r.styleAsk, []);
});

test('ikisi de belirsiz: kullanıcıya sorulur; seçince o yazımla okunur ve ayara yazılır', () => {
  const B = [['Kod', 'Tutar'], ['1', '1.250'], ['2', '2.000'], ['3', '3.500']];
  const r = compare(AMB, B);
  assert.equal(r.styleAsk.length, 1); assert.equal(r.styleAsk[0].col, 'Tutar');
  for (const lang of ['tr', 'en']) {
    const t = makeT(lang), n = resultNotes(t, r).filter(x => x.code === 'numStyleAsk');
    assert.equal(n.length, 1, 'tek soru (iki dosya için ayrı değil)'); assert.equal(n[0].level, 'err'); assert.equal(n[0].action, 'numStyle');
    const x = noteText(t, n[0].code, n[0].args); assert.ok(x.title && !/n\.numStyleAsk/.test(x.title) && /Tutar/.test(x.text), x.text);
  }
  const en = compare(AMB, B, { styles: { Tutar: 'en' } });
  assert.deepEqual(en.styleAsk, []); assert.equal(en.A.columns[1].style, 'en'); assert.equal(en.B.columns[1].style, 'en');
  assert.equal(en.A.rows.length, 3); assert.equal(en.bridge.oldTotal, 6750, 'A: 1250 + 2000 + 3500');
  assert.equal(en.B.columns[1].ambiguous.by, 'user');
  assert.deepEqual(settingsOf(en, { styles: { Tutar: 'en' } }).styles, { Tutar: 'en' });
  const tr = compare(AMB, B, { styles: { tutar: 'tr' } });
  assert.equal(tr.A.columns[1].style, 'tr'); assert.equal(tr.B.columns[1].style, 'tr'); assert.deepEqual(tr.styleAsk, []);
});

test('MCP: soru yanıtta, sayi_yazimi ile yanıtlanır', async () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const req = createRequire(path.join(here, '../mcp/package.json'));
  const { Client } = await import(pathToFileURL(req.resolve('@modelcontextprotocol/client')).href);
  const { StdioClientTransport } = await import(pathToFileURL(req.resolve('@modelcontextprotocol/client/stdio')).href);
  const dir = await mkdtemp(path.join(os.tmpdir(), 'kiyas-yazim-'));
  await writeFile(path.join(dir, 'a.csv'), 'Kod;Tutar\n1;1,250\n2;2,000\n3;3,500\n'); await writeFile(path.join(dir, 'b.csv'), 'Kod;Tutar\n1;1.250\n2;2.000\n3;3.500\n');
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(here, '../mcp/server.mjs'), dir] }));
  try {
    const call = async a => (await client.callTool({ name: 'kiyasla', arguments: { eski: path.join(dir, 'a.csv'), yeni: path.join(dir, 'b.csv'), ...a } })).content[0].text;
    const once = await call({});
    assert.match(once, /sayi_yazimi/); assert.match(once, /Tutar/);
    const sonra = await call({ sayi_yazimi: { Tutar: 'en' } });
    assert.doesNotMatch(sonra, /sayi_yazimi/);
  } finally { await client.close(); }
});
