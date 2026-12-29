// Kıyas · farklar Excel'i (xlsx yazıcı)
// Dış kütüphane yok: OOXML parçaları elle üretilir, JSZip ile paketlenir. Web ve MCP aynı dosyayı kullanır.
// Güvenlik: metinler satır içi metin (inlineStr) olarak yazılır; "=" ile başlayan değer Excel'de formül olarak ÇALIŞMAZ.
// XML'de geçersiz denetim karakterleri atılır, tüm metin kaçışlanır.

import { parseNumber, rowFilter } from './core.js';
import { summaryText, keyLine, colsText, resultNotes, noteText, pairName, pctCol, unitChange, kindText, filterText, filterRule, pvText } from './i18n.js';

const xesc = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const colName = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
// Stiller: 0 normal, 1 başlık, 2 değişen hücre (sarı), 3 yeni satır (mavi), 4 kalkan satır (turuncu), 5 kalın, 6 soluk not.
// Her temel stil 6 sayı biçimiyle yinelenir (indis = temel + 7 × biçim): 0 biçimsiz, 1 tam sayı binlik (#,##0 → Türkçe Excel'de
// 1.250.000), 2 ondalıklı (#,##0.0###), 3 tam yüzde (0%), 4 ondalıklı yüzde (0.0#%), 5 puan farkı (+3 puan, K58).
// Biçim yerel ayara uyar: Excel ayraçları kendi dil ayarından alır. Anahtar sütunlar (kod, yıl) biçimlenmez (raw).
const BASES = [[0, 0], [1, 2], [0, 3], [0, 4], [0, 5], [1, 0], [2, 0]];   // [yazı tipi, dolgu]
export const FMT = { int: 1, dec: 2, pct: 3, pctDec: 4, pts: 5 };
function styles(pts) {
  // Puan biçimi: sayı puan cinsindendir (3 = 3 puan); "+General" ile işaretli, birim dile göre ("puan" / "pts")
  const unit = String(pts || 'puan').replace(/["\\]/g, '');
  const ptsCode = `+General" ${unit}";-General" ${unit}";0" ${unit}"`;
  const fmts = [0, 3, 164, 9, 165, 166];
  const xfs = fmts.flatMap(f => BASES.map(([font, fill]) => `<xf numFmtId="${f}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0"${font ? ' applyFont="1"' : ''}${fill ? ' applyFill="1"' : ''}${f ? ' applyNumberFormat="1"' : ''}/>`));
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.0###"/><numFmt numFmtId="165" formatCode="0.0#%"/><numFmt numFmtId="166" formatCode="${xesc(ptsCode)}"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF526771"/><name val="Calibri"/></font></fonts>
<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFDCE8EC"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF1B8"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFD9E8F8"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFCE5CF"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

function sheetXml(rows, widths, filter) {
  const body = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((c, ci) => {
    if (c == null) return '';
    const cell = typeof c === 'object' ? c : { v: c }, ref = colName(ci) + (ri + 1), s = cell.s ? ` s="${cell.s}"` : '';
    if (cell.v == null || cell.v === '') return cell.s ? `<c r="${ref}"${s}/>` : '';
    if (typeof cell.v === 'number' && Number.isFinite(cell.v)) {
      // Yüzde hücresi (0,15 → %15) tam yüzdeyse 0%, değilse 0.0#%; puan farkı "+3 puan"; diğer sayılar binlik ayraçlı
      const f = cell.pts ? FMT.pts : cell.pct ? (Number.isInteger(+(cell.v * 100).toFixed(10)) ? FMT.pct : FMT.pctDec) : Number.isInteger(cell.v) ? FMT.int : FMT.dec;
      const ns = cell.raw ? s : ` s="${(cell.s || 0) + 7 * f}"`;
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
  // Yüzde sütunu (K58): değer oran olarak yazılır, Excel'de %15 görünür; fark puan cinsinden (3 → "+3 puan")
  const pc = c => pctCol(res, c);
  // Yalnız en az bir satırda değişen sütunlar (hiç değişmeyen sütun sayfayı kalabalıklaştırır)
  const hitCols = new Set(); [...d.changed, ...d.moved].forEach(m => m.cells.forEach(c => hitCols.add(c)));
  const shownCols = valueCols.filter(c => hitCols.has(c));
  // Değişmeyen açıklayıcı metin sütunları (Depo, Kategori, Kalem) anahtarın yanına: hangi kalem olduğu okunur
  const ctxCols = valueCols.filter(c => !hitCols.has(c) && !numCol(c));
  ctxCols.forEach(c => changedHead.push(hdr(B.columns[pairs[c].b].name)));
  shownCols.forEach(c => { const n = pairName(res, c); changedHead.push(hdr(`${n} (${t('ex.old')})`), hdr(`${n} (${t('ex.new')})`)); if (numCol(c)) changedHead.push(hdr(`${n} (${t('ex.diff')})`)); });
  // Kaynak satır numaraları en sağda: baştaki sütunların yeri değişmez
  changedHead.push(hdr(t('ex.rowOld')), hdr(t('ex.rowNew')));
  // Filtre açıksa hiçbir satır atılmaz, uyanlar en sağda işaretlenir (Excel'in kendi filtresiyle süzülür)
  const F = rowFilter(res, meta.filter), mark = ok => (F.active ? [ok ? t('ex.yes') : null] : []); if (F.active) changedHead.push(hdr(t('ex.pass')));
  const both = !!(res.moves && res.moves.also); if (both) changedHead.push(hdr(t('ex.moved')));   // başka bilgisi de değişen taşınmış mal
  const pairRows = list => [changedHead, ...list.map(m => {
    const ra = A.rows[m.a], rb = B.rows[m.b], out = keyVals(A, 'a', ra, m), hit = new Set(m.cells);
    ctxCols.forEach(c => { const p = pairs[c]; out.push(val(B, p.b, rb[p.b] ?? ra[p.a] ?? null) ?? ra[p.a] ?? null); });
    shownCols.forEach(c => {
      const p = pairs[c], s = hit.has(c) ? 2 : 0, ov = val(A, p.a, ra[p.a]), nv = val(B, p.b, rb[p.b]);
      const pct = pc(c), k = pct ? 100 : 1;
      out.push({ v: ov, s, pct }, { v: nv, s, pct });
      if (numCol(c)) out.push({ v: typeof ov === 'number' || typeof nv === 'number' ? clean(k * ((typeof nv === 'number' ? nv : 0) - (typeof ov === 'number' ? ov : 0)), k * Math.max(Math.abs(typeof nv === 'number' ? nv : 0), Math.abs(typeof ov === 'number' ? ov : 0))) : null, s, pts: pct });
    });
    out.push(A.rowNo[m.a], B.rowNo[m.b], ...mark(F.changed(m)), ...(both ? [m.moved ? t('ex.yes') : null] : []));
    return out;
  })];
  const pcOf = (T, side, ci) => { const k = pairs.findIndex(p => p[side] === ci); return k >= 0 ? pc(k) : !!T.columns[ci].percent; };
  const full = (T, side, rows, style) => { const keyIdx = new Set(keyCols.map(k => pairs[k][side])), pcs = T.columns.map((c, ci) => pcOf(T, side, ci)); return [[...T.columns.map((c, ci) => hdr(headOf(side, ci))), hdr(t('ex.row')), ...(F.active ? [hdr(t('ex.pass'))] : [])], ...rows.map(i => [...T.columns.map((c, ci) => ({ v: val(T, ci, T.rows[i][ci]), s: style, raw: keyIdx.has(ci), pct: pcs[ci] })), T.rowNo[i], ...mark(side === 'a' ? F.removed(i) : F.added(i))])]; };
  const summary = [[{ v: 'Kıyas', s: 5 }], [summaryText(t, lang, res)], [],
    [{ v: t('ex.k.file'), s: 5 }, `${meta.fileA} → ${meta.fileB}`], ...(meta.sheetA || meta.sheetB ? [[{ v: t('ex.k.sheet'), s: 5 }, `${meta.sheetA || '—'} → ${meta.sheetB || '—'}`]] : []), [{ v: t('ex.k.date'), s: 5 }, meta.date],
    [{ v: t('ex.k.key'), s: 5 }, keyCols.map(k => pairName(res, k)).join(' + ')], ...(({ by, better, same, rival, more }) => [['', [by, better, same, rival, more].filter(Boolean).join(' ')]])(keyLine(t, res)),
    [{ v: t('ex.k.rows'), s: 5 }, A.rows.length, B.rows.length],
    // Kullanılan ayar: aynı dosyalarla aynı sonucu yeniden üretmek ve sayıları denetlemek için
    [{ v: t('ex.k.tol'), s: 5 }, (res.opts && res.opts.tol) || 0], [{ v: t('ex.k.ci'), s: 5 }, t(res.opts && res.opts.ci ? 'ex.ci.on' : 'ex.ci.off')], [{ v: t('ex.k.zeros'), s: 5 }, t(res.opts && res.opts.zeros ? 'ex.ci.on' : 'ex.ci.off')],
    ...(colsText(t, res) ? [[{ v: t('ex.k.cols'), s: 5 }, colsText(t, res)]] : []),
    ...resultNotes(t, res).filter(n => n.level === 'err' || n.code === 'totals' || n.code === 'fxLost' || n.code === 'zeroKeys' || n.code === 'header2' || n.code.startsWith('setDrop') || (n.code === 'header' && (A.headerManual || B.headerManual)) || n.code.startsWith('numStyle') || n.code.startsWith('key') || n.code.startsWith('date')).map(n => { const x = noteText(t, n.code, n.args); return [{ v: x.title, s: 5 }, x.text]; }),
    ...(F.active ? [[{ v: t('fl.title'), s: 5 }, filterRule(t, lang, F.filter)], ['', filterText(t, lang, res, F)]] : []),
    [{ v: t('chip.changed'), s: 5 }, d.changed.length], ...(d.moved.length ? [[{ v: t('chip.moved'), s: 5 }, d.moved.length]] : []), [{ v: t('chip.added'), s: 5 }, d.added.length], [{ v: t('chip.removed'), s: 5 }, d.removed.length], [{ v: t('chip.same'), s: 5 }, d.unchanged.length], []];
  if (b) {
    summary.push([{ v: t('br.title'), s: 1 }, { v: pairName(res, b.measure), s: 1 }],
      [t('br.old'), clean(b.oldTotal)], [t('br.added'), clean(b.added)], // Değişen satırlar artış ve azalış olarak iki satır (K61); toplamları köprüdeki net "Değişen satırlar" tutarıdır, köprü yine kapanır
      [t('ex.k.up'), clean(b.up, b.oldTotal)], [t('ex.k.down'), clean(b.down, b.oldTotal)], ...(b.counts.within ? [[t('ex.k.within'), clean(b.within, b.oldTotal)]] : []), [t('br.removed'), clean(-b.removed)], [{ v: t('br.new'), s: 5 }, clean(b.newTotal)], ...(res.pv ? [[t('ex.k.pv'), clean(res.pv.price, b.oldTotal)], [t('ex.k.vol'), clean(res.pv.volume, b.oldTotal)], ...(clean(res.pv.other, b.oldTotal) ? [[t('ex.k.pvo'), clean(res.pv.other, b.oldTotal)]] : []), ['', pvText(t, lang, res)]] : []), []);
    if (b.byDim && b.dim != null) {
      const dn = pairName(res, b.dim);
      summary.push([{ v: t('br.dimTitle', { dim: dn }), s: 1 }, { v: t('br.added'), s: 1 }, { v: t('br.changed'), s: 1 }, { v: t('br.removed'), s: 1 }, { v: t('br.net'), s: 1 }]);
      b.byDim.slice(0, 20).forEach(x => summary.push([x.label == null ? t('br.blank') : x.label, clean(x.added), clean(x.changed), clean(-x.removed), clean(x.net)]));
      summary.push([]);
    }
  }
  if (res.unit) { const u = res.unit; summary.push([{ v: t('ex.k.measure'), s: 1 }, { v: pairName(res, u.measure), s: 1 }], [t('ex.k.nup'), u.up], [t('ex.k.ndown'), u.down], [t('ex.k.median'), unitChange(t, lang, u, u.median)], ['', kindText(t, res)], []); }
  summary.push([{ v: t('ex.note'), s: 6 }]);
  return {
    [t('ex.sheet.summary')]: { rows: summary, widths: [30, 60, 16, 16, 16] },
    [t('tab.changed')]: { rows: pairRows(d.changed), widths: changedHead.map(() => 16), filter: true },
    ...(d.moved.length ? { [t('tab.moved')]: { rows: pairRows(d.moved), widths: changedHead.map(() => 16), filter: true } } : {}),
    [t('tab.added')]: { rows: full(B, 'b', d.added, 3), widths: [...B.columns, 0, ...(F.active ? [0] : [])].map(() => 16), filter: true },
    [t('tab.removed')]: { rows: full(A, 'a', d.removed, 4), widths: [...A.columns, 0, ...(F.active ? [0] : [])].map(() => 16), filter: true }
  };
}

/** Çalışma kitabı baytları (Uint8Array). opts.pts: puan biçiminin birimi (t('ex.pts'): "puan" / "pts"). */
export async function buildXlsx(JSZip, sheets, opts = {}) {
  const z = new JSZip(), names = Object.keys(sheets);
  const safe = n => n.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
  z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${names.map((n, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  z.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${xesc(safe(n))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${names.map((n, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${names.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/styles.xml', styles(opts.pts));
  names.forEach((n, i) => z.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheets[n].rows, sheets[n].widths, sheets[n].filter)));
  return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
