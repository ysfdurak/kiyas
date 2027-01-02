// Okuyucunun fırlattığı her hata kodunun iki dilde cümlesi olmalı; kod kullanıcıya olduğu gibi gitmez (2 Ocak 2027, Sorgu Haritası'ndaki aynı hatadan)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeT, noteText } from '../web/js/i18n.js';
const R = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('okuma hatası kodlarının hepsinin Türkçe ve İngilizce cümlesi var, MCP de cümleyi verir', () => {
  const kodlar = [...new Set([...(R('web/js/read.js') + R('mcp/files.mjs')).matchAll(/code: (?:[^{}]*?\? '(\w+)' : )?'(\w+)'/g)].flatMap(m => m.slice(1).filter(Boolean)))]; assert.ok(kodlar.length >= 5, kodlar.join());
  const mcp = new RegExp(/!\/\^\((.*?)\)\$\/\.test\(e\.code\)/.exec(R('mcp/server.mjs'))[1].split('|').map(x => `^${x}$`).join('|'));
  for (const k of kodlar) { for (const d of ['tr', 'en']) { const n = noteText(makeT(d), k, { name: 'a.xlsx' }); assert.ok(n.text && !n.title.includes('n.' + k), `${k} (${d})`); } assert.match(k, mcp, k + ': MCP'); }
});
