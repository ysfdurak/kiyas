// Node tarafı dosya okuma: MCP sunucusu ve testler için. Web ile aynı okuyucuyu (web/js/read.js) kullanır.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import JSZip from 'jszip';
import { readWorkbook, LIMITS } from '../web/js/read.js';
import { adAnahtari } from '../web/js/ortak-metin.js';

/** Eski .xls için web ile aynı SheetJS dosyası; yalnız gerektiğinde yüklenir */
export const loadXls = async () => createRequire(import.meta.url)('../web/vendor/xlsx.full.min.js');

export async function readFile(p) {
  const st = await fs.stat(p);
  if (st.size > LIMITS.fileBytes) throw Object.assign(new Error('tooLarge'), { code: 'tooLarge' });
  const bytes = new Uint8Array(await fs.readFile(p));
  return { name: path.basename(p), ...(await readWorkbook(bytes, path.basename(p), JSZip, loadXls)) };
}
/** Sayfa seçimi: ad verilirse o, yoksa gizli olmayan ve en çok dolu satırı olan sayfa. */
export function pickSheet(wb, sheet) {
  if (sheet) { const s = wb.sheets.find(x => adAnahtari(x.name) === adAnahtari(sheet)); if (s) return s; }
  const vis = wb.sheets.filter(s => !s.hidden), list = vis.length ? vis : wb.sheets;
  return list.reduce((b, s) => (s.rows.filter(r => r.some(v => v != null)).length > b.rows.filter(r => r.some(v => v != null)).length ? s : b), list[0]);
}
