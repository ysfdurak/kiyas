// Kıyas · farklar Excel'i (xlsx yazıcı)
// Dış kütüphane yok: OOXML parçaları elle üretilir, JSZip ile paketlenir. Web ve MCP aynı dosyayı kullanır.
// Güvenlik: metinler satır içi metin (inlineStr) olarak yazılır; "=" ile başlayan değer Excel'de formül olarak ÇALIŞMAZ.
// XML'de geçersiz denetim karakterleri atılır, tüm metin kaçışlanır.

import { parseNumber } from './core.js';
import { summaryText, keyText, colsText, resultNotes, noteText, pairName } from './i18n.js';

const xesc = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const colName = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
// Stiller: 0 normal, 1 başlık, 2 değişen hücre (sarı), 3 yeni satır (yeşil), 4 kalkan satır (kırmızı), 5 kalın, 6 soluk not.
// 7-13 aynı stiller + tam sayı binlik biçimi (#,##0 → Türkçe Excel'de 1.250.000); 14-20 aynı stiller + ondalıklı (#,##0.0###).
// Biçim yerel ayara uyar: Excel ayraçları kendi dil ayarından alır. Anahtar sütunlar (kod, yıl) biçimlenmez (raw).
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.0###"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF526771"/><name val="Calibri"/></font></fonts>
<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFDCE8EC"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF1B8"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFDDF2E3"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFBE0DA"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="21"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="5" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/><xf numFmtId="3" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/><xf numFmtId="3" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/><xf numFmtId="3" fontId="0" fillId="5" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/><xf numFmtId="3" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/><xf numFmtId="3" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="5" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/><xf numFmtId="164" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function sheetXml(rows, widths, filter) {
  const body = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((c, ci) => {
    if (c == null) return '';
    const cell = typeof c === 'object' ? c : { v: c }, ref = colName(ci) + (ri + 1), s = cell.s ? ` s="${cell.s}"` : '';
    if (cell.v == null || cell.v === '') return cell.s ? `<c r="${ref}"${s}/>` : '';
    if (typeof cell.v === 'number' && Number.isFinite(cell.v)) {
      const ns = cell.raw ? s : ` s="${(cell.s || 0) + (Number.isInteger(cell.v) ? 7 : 14)}"`;
      return `<c r="${ref}"${ns}><v>${cell.v}</v></c>`;
    }
    return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xesc(cell.v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  const cols = widths && widths.length ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
  // Otomatik filtre (K63): başlık satırında süzme okları; OOXML sırasında sheetData'dan sonra gelir
  const width = rows.length ? rows[0].length : 0, af = filter && rows.length > 1 && width ? `<autoFilter ref="A1:${colName(width - 1)}${rows.length}"/>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${body}</sheetData>${af}</worksheet>`;
}

/** Hücre değeri: sayısal sütunda sayı olarak, aksi hâlde metin. */
const val = (T, i, v) => { if (v == null) return null; const c = T.columns[i]; if (c.type === 'number') { const n = parseNumber(v, c.style); return n == null ? String(v) : n; } return typeof v === 'number' ? v : String(v); };

// Kayan nokta gürültüsü (0,004000000000019) Excel'e yazılmaz: 15 anlamlı basamağa yuvarlanır.
// Fark, işlenen sayıların büyüklüğüne göre yuvarlanır (1000,004 − 1000 → 0,004; tek başına 0,0040000000000191 değil).
const clean = (x, mag = x) => {
  if (typeof x !== 'number' || !Number.isFinite(x) || !x) return x;
  const m = Math.max(Math.abs(mag), Math.abs(x)), dec = Math.min(15, Math.max(0, 14 - Math.floor(Math.log10(m))));
  return +x.toFixed(dec);
};

/** Sayfa içeriklerini üretir (testte de kullanılır). meta: { fileA, fileB, sheetA, sheetB, date } */
export function diffSheets(t, lang, res, meta) {
  const { A, B, map, diff: d, bridge: b, key } = res;
  const keyCols = key.cols, valueCols = d.valueCols, pairs = map.pairs;
  const hdr = s => ({ v: s, s: 1 });
  // Anahtar yoksa (satırlar sırayla eşlendi) tanıtıcı satır numarasıdır
  // Eşlenen sütun her sayfada yeni sürümdeki adıyla (K42): "Tutar" → "Tutar (TL)" olduysa Eklenenler ve Kalkanlar aynı başlığı taşır
  const keyHead = keyCols.length ? keyCols.map(k => hdr(pairName(res, k))) : [hdr(t('tbl.row'))];
  const headOf = (side, ci) => { const k = pairs.findIndex(p => p[side] === ci); return k < 0 ? (side === 'a' ? A : B).columns[ci].name : pairName(res, k); };
  const keyVals = (T, side, r, m) => (keyCols.length ? keyCols.map(k => ({ v: val(T, pairs[k][side], r[pairs[k][side]]), raw: true })) : [`${A.rowNo[m.a]} → ${B.rowNo[m.b]}`]);
  // Değişenler: anahtar + her değer sütunu için eski / yeni (/ fark)
  const changedHead = [...keyHead]; const numCol = c => A.columns[pairs[c].a].type === 'number';
  // Yalnız en az bir satırda değişen sütunlar (hiç değişmeyen sütun sayfayı kalabalıklaştırır)
  const hitCols = new Set(); d.changed.forEach(m => m.cells.forEach(c => hitCols.add(c)));
  const shownCols = valueCols.filter(c => hitCols.has(c));
  // Değişmeyen açıklayıcı metin sütunları (Depo, Kategori, Kalem) anahtarın yanına: hangi kalem olduğu okunur
  const ctxCols = valueCols.filter(c => !hitCols.has(c) && !numCol(c));
  ctxCols.forEach(c => changedHead.push(hdr(B.columns[pairs[c].b].name)));
  shownCols.forEach(c => { const n = pairName(res, c); changedHead.push(hdr(`${n} (${t('ex.old')})`), hdr(`${n} (${t('ex.new')})`)); if (numCol(c)) changedHead.push(hdr(`${n} (${t('ex.diff')})`)); });
  const changedRows = [changedHead, ...d.changed.map(m => {
    const ra = A.rows[m.a], rb = B.rows[m.b], out = keyVals(A, 'a', ra, m), hit = new Set(m.cells);
    ctxCols.forEach(c => { const p = pairs[c]; out.push(val(B, p.b, rb[p.b] ?? ra[p.a] ?? null) ?? ra[p.a] ?? null); });
    shownCols.forEach(c => {
      const p = pairs[c], s = hit.has(c) ? 2 : 0, ov = val(A, p.a, ra[p.a]), nv = val(B, p.b, rb[p.b]);
      out.push({ v: ov, s }, { v: nv, s });
      if (numCol(c)) out.push({ v: typeof ov === 'number' || typeof nv === 'number' ? clean((typeof nv === 'number' ? nv : 0) - (typeof ov === 'number' ? ov : 0), Math.max(Math.abs(typeof nv === 'number' ? nv : 0), Math.abs(typeof ov === 'number' ? ov : 0))) : null, s });
    });
    return out;
  })];
  const full = (T, side, rows, style) => { const keyIdx = new Set(keyCols.map(k => pairs[k][side])); return [T.columns.map((c, ci) => hdr(headOf(side, ci))), ...rows.map(i => T.columns.map((c, ci) => ({ v: val(T, ci, T.rows[i][ci]), s: style, raw: keyIdx.has(ci) })))]; };
  const summary = [[{ v: 'Kıyas', s: 5 }], [summaryText(t, lang, res)], [],
    [{ v: t('ex.k.file'), s: 5 }, `${meta.fileA} → ${meta.fileB}`], ...(meta.sheetA || meta.sheetB ? [[{ v: t('ex.k.sheet'), s: 5 }, `${meta.sheetA || '—'} → ${meta.sheetB || '—'}`]] : []), [{ v: t('ex.k.date'), s: 5 }, meta.date],
    [{ v: t('ex.k.key'), s: 5 }, keyCols.map(k => pairName(res, k)).join(' + ')], ['', keyText(t, res)],
    [{ v: t('ex.k.rows'), s: 5 }, A.rows.length, B.rows.length],
    // Kullanılan ayar: aynı dosyalarla aynı sonucu yeniden üretmek ve sayıları denetlemek için
    [{ v: t('ex.k.tol'), s: 5 }, (res.opts && res.opts.tol) || 0], [{ v: t('ex.k.ci'), s: 5 }, t(res.opts && res.opts.ci ? 'ex.ci.on' : 'ex.ci.off')], [{ v: t('ex.k.zeros'), s: 5 }, t(res.opts && res.opts.zeros ? 'ex.ci.on' : 'ex.ci.off')],
    ...(colsText(t, res) ? [[{ v: t('ex.k.cols'), s: 5 }, colsText(t, res)]] : []),
    ...resultNotes(t, res).filter(n => n.level === 'err' || n.code === 'totals' || n.code === 'zeroKeys').map(n => { const x = noteText(t, n.code, n.args); return [{ v: x.title, s: 5 }, x.text]; }),
    [{ v: t('chip.changed'), s: 5 }, d.changed.length], [{ v: t('chip.added'), s: 5 }, d.added.length], [{ v: t('chip.removed'), s: 5 }, d.removed.length], [{ v: t('chip.same'), s: 5 }, d.unchanged.length], []];
  if (b) {
    summary.push([{ v: t('br.title'), s: 1 }, { v: pairName(res, b.measure), s: 1 }],
      [t('br.old'), clean(b.oldTotal)], [t('br.added'), clean(b.added)], [t('br.changed'), clean(b.changed, b.oldTotal)], ...(b.counts.within ? [[t('ex.k.within'), clean(b.within, b.oldTotal)]] : []), [t('br.removed'), clean(-b.removed)], [{ v: t('br.new'), s: 5 }, clean(b.newTotal)], []);
    if (b.byDim && b.dim != null) {
      const dn = pairName(res, b.dim);
      summary.push([{ v: t('br.dimTitle', { dim: dn }), s: 1 }, { v: t('br.added'), s: 1 }, { v: t('br.changed'), s: 1 }, { v: t('br.removed'), s: 1 }, { v: t('br.net'), s: 1 }]);
      b.byDim.slice(0, 20).forEach(x => summary.push([x.label == null ? t('br.blank') : x.label, clean(x.added), clean(x.changed), clean(-x.removed), clean(x.net)]));
      summary.push([]);
    }
  }
  summary.push([{ v: t('ex.note'), s: 6 }]);
  return {
    [t('ex.sheet.summary')]: { rows: summary, widths: [30, 60, 16, 16, 16] },
    [t('tab.changed')]: { rows: changedRows, widths: changedHead.map(() => 16), filter: true },
    [t('tab.added')]: { rows: full(B, 'b', d.added, 3), widths: B.columns.map(() => 16), filter: true },
    [t('tab.removed')]: { rows: full(A, 'a', d.removed, 4), widths: A.columns.map(() => 16), filter: true }
  };
}

/** Çalışma kitabı baytları (Uint8Array). */
export async function buildXlsx(JSZip, sheets) {
  const z = new JSZip(), names = Object.keys(sheets);
  const safe = n => n.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
  z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${names.map((n, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  z.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${xesc(safe(n))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${names.map((n, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${names.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/styles.xml', STYLES);
  names.forEach((n, i) => z.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheets[n].rows, sheets[n].widths, sheets[n].filter)));
  return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
