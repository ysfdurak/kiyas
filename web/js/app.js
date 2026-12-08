// Kıyas · tarayıcı arayüzü. Dosyaları okur (read.js), karşılaştırmayı Worker'a yaptırır (core.js), sonucu çizer.
// Modelden ya da dosyadan gelen HER değer esc() ile kaçışlanır.
import { readWorkbook } from './read.js';
import { compare, settingsOf } from './core.js';
import { makeT, LANGS, summaryText, keyText, noteText, fmt } from './i18n.js';
import { sampleRows, sampleNames } from './sample.js';
import { diffSheets, buildXlsx } from './export.js';

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* özel pencere */ } } };
const PAGE = 200;

/* ---------- Dil ---------- */
function pickLang() {
  try { const q = new URLSearchParams(location.search).get('lang'); if (LANGS.includes(q)) return q; } catch (e) { /* yok */ }
  const s = store.get('kiyas.lang'); if (LANGS.includes(s)) return s;
  return /^tr\b/i.test(navigator.language || 'tr') ? 'tr' : 'en';
}
let lang = pickLang(), t = makeT(lang);
function applyStatic() {
  document.documentElement.lang = lang; document.title = t('doc.title');
  const md = document.querySelector('meta[name=description]'); if (md) md.content = t('doc.desc');
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-attr]').forEach(el => el.dataset.i18nAttr.split(',').forEach(p => { const [a, k] = p.split(':'); el.setAttribute(a, t(k)); }));
  $('#langSwitch').lang = lang === 'tr' ? 'en' : 'tr';
}

/* ---------- Durum ---------- */
const state = { sample: true, wb: { a: null, b: null }, sheet: { a: 0, b: 0 }, name: { a: '', b: '' }, settings: {}, res: null, tab: 'changed', q: '', limit: PAGE, notes: [], busy: false, run: 0 };

/* ---------- Karşılaştırma (Worker) ---------- */
let worker = null;
try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch (e) { worker = null; }
const pending = new Map(); let seq = 0;
if (worker) worker.onmessage = e => { const p = pending.get(e.data.id); if (p) { pending.delete(e.data.id); e.data.ok ? p.res(e.data.res) : p.rej(new Error(e.data.error)); } };
const runCompare = (a, b, settings) => (worker ? new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); worker.postMessage({ id, a, b, settings }); }) : Promise.resolve(compare(a, b, settings)));

const rowsOf = side => { const wb = state.wb[side]; return wb ? wb.sheets[state.sheet[side]].rows : null; };
async function run() {
  const a = rowsOf('a'), b = rowsOf('b'); if (!a || !b) { render(); return; }
  const my = ++state.run; setBusy(true);
  try { const res = await runCompare(a, b, state.settings); if (my !== state.run) return; state.res = res; state.limit = PAGE; }
  catch (e) { state.notes = [{ code: 'notTable', args: { name: String(e.message || e) } }]; }
  finally { if (my === state.run) setBusy(false); }
  render();
}
function setBusy(b) { state.busy = b; document.body.classList.toggle('busy', b); }

/* ---------- Dosya okuma ---------- */
async function load(side, file) {
  state.notes = state.notes.filter(n => n.side !== side);
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const wb = await readWorkbook(bytes, file.name, window.JSZip);
    if (state.sample) { state.sample = false; state.wb = { a: null, b: null }; state.name = { a: '', b: '' }; }
    state.wb[side] = wb; state.name[side] = file.name;
    const vis = wb.sheets.map((s, i) => ({ s, i })).filter(x => !x.s.hidden);
    const best = (vis.length ? vis : wb.sheets.map((s, i) => ({ s, i }))).reduce((m, x) => (x.s.rows.length > m.s.rows.length ? x : m));
    // Diğer dosyada aynı adlı sayfa varsa onu seç (aynı raporun iki sürümü)
    const other = side === 'a' ? 'b' : 'a', ow = state.wb[other];
    const same = ow ? wb.sheets.findIndex(s => s.name === ow.sheets[state.sheet[other]].name) : -1;
    state.sheet[side] = same >= 0 ? same : best.i;
  } catch (e) { state.notes.push({ side, code: e && e.code ? e.code : 'notTable', args: { name: file.name } }); }
  renderFiles();
  if (state.wb.a && state.wb.b) run(); else { state.res = null; render(); }
}
function loadSample() {
  const S = sampleRows(lang), N = sampleNames(lang);
  state.sample = true; state.settings = {}; state.notes = [];
  state.wb = { a: { sheets: [{ name: 'Rapor', rows: S.a }] }, b: { sheets: [{ name: 'Rapor', rows: S.b }] } };
  state.sheet = { a: 0, b: 0 }; state.name = { a: N.a, b: N.b };
  renderFiles(); run();
}

/* ---------- Çizim ---------- */
function renderFiles() {
  ['a', 'b'].forEach(side => {
    const wb = state.wb[side], box = $('#drop' + side.toUpperCase());
    $('#file' + side.toUpperCase()).textContent = state.name[side] || '';
    const lab = box.querySelector('.sheet'), sel = box.querySelector('select');
    lab.hidden = !wb || wb.sheets.length < 2;
    if (wb) sel.innerHTML = wb.sheets.map((s, i) => `<option value="${i}" ${i === state.sheet[side] ? 'selected' : ''}>${esc(s.name)}${s.hidden ? ' (·)' : ''}</option>`).join('');
  });
  const N = sampleNames(lang);
  $('#sampleBadge').textContent = state.sample ? t('sample.badge', { a: N.a, b: N.b }) : '';
  $('#reset').hidden = state.sample;
}
const colName = (T, i) => T.columns[i].name;
function notesHtml() {
  const R = state.res, list = [...state.notes];
  if (R) {
    if (R.A.headerRow || R.B.headerRow) list.push({ code: 'header', info: true, args: { a: R.A.headerRow + 1, b: R.B.headerRow + 1 } });
    const tot = R.A.skippedTotals + R.B.skippedTotals; if (tot) list.push({ code: 'totals', info: true, args: { n: tot } });
    if (R.diff.dupKeys) list.push({ code: 'dupKeys' });
  }
  return list.map(n => { const x = noteText(t, n.code, n.args); return `<div class="notice${n.info ? ' info' : n.side || n.code === 'dupKeys' ? ' err' : ''}"><b>${esc(x.title)}</b><span>${esc(x.text)}</span></div>`; }).join('');
}
function render() {
  const R = state.res;
  $('#notices').innerHTML = notesHtml();
  $('#result').hidden = !R; document.querySelector('.rows').hidden = !R;
  if (!R) return;
  $('#summary').textContent = summaryText(t, lang, R);
  const d = R.diff, chip = (k, n) => `<button class="chip" type="button" data-tab="${k}" data-k="${k}" aria-pressed="${state.tab === k}"><b>${n}</b> ${esc(t('chip.' + (k === 'changed' ? 'changed' : k === 'added' ? 'added' : 'removed')))}</button>`;
  $('#chips').innerHTML = chip('changed', d.changed.length) + chip('added', d.added.length) + chip('removed', d.removed.length) + `<span class="chip quiet"><b>${d.unchanged.length}</b> ${esc(t('chip.same'))}</span><span class="muted fs13">${esc(t('sum.rows', { o: fmt(lang, R.A.rows.length), n: fmt(lang, R.B.rows.length) }))}</span>`;
  const kc = R.key.cols.map(k => colName(R.A, R.map.pairs[k].a)).join(' + ');
  $('#keyline').innerHTML = `<b>${esc(t('key.title'))}:</b> ${esc(kc || '—')} <span class="muted">· ${esc(keyText(t, R))}</span>`;
  $('#bridge').innerHTML = bridgeSvg(R);
  $('#byDim').innerHTML = byDimHtml(R);
  $('#settingsBody').innerHTML = settingsHtml(R);
  renderTable();
}

/** Şelale: eski toplam → +yeni satırlar → ±değişen → −kalkan → yeni toplam. */
function bridgeSvg(R) {
  const b = R.bridge; if (!b) return `<p class="muted">${esc(t('sum.noMeasure', { c: R.diff.changed.length, a: R.diff.added.length, r: R.diff.removed.length }))}</p>`;
  const steps = [{ k: 'old', v: b.oldTotal, base: 0, total: true }, { k: 'added', v: b.added }, { k: 'changed', v: b.changed }, { k: 'removed', v: -b.removed }, { k: 'new', v: b.newTotal, total: true }];
  let run = 0; steps.forEach(s => { if (s.total) { s.from = 0; s.to = s.v; run = s.v; } else { s.from = run; s.to = run + s.v; run = s.to; } });
  const lo = Math.min(0, ...steps.map(s => Math.min(s.from, s.to))), hi = Math.max(...steps.map(s => Math.max(s.from, s.to)));
  // Toplamlar büyük, adımlar küçükse ölçek tabanı toplamın biraz altından başlar (adımlar görünür kalsın); taban çizgisi bunu belirtir
  const minT = Math.min(b.oldTotal, b.newTotal), cut = minT > 0 && hi - minT < hi * 0.35 ? minT - (hi - minT) * 0.6 : lo;
  const W = 640, H = 230, L = 8, top = 22, bot = 52, bw = 84, gap = (W - L * 2 - bw * 5) / 4;
  const y = v => top + (H - top - bot) * (1 - (v - cut) / (hi - cut || 1));
  const bars = steps.map((s, i) => {
    const x = L + i * (bw + gap), y1 = y(Math.max(s.from, s.to)), y2 = Math.min(H - bot, y(Math.min(s.from, s.to))), h = Math.max(2, y2 - y1);   // kesilen eksende çubuk taban çizgisinde biter
    const cls = s.total ? 'tot' : s.v >= 0 ? 'up' : 'down';
    const lab = s.total ? fmt(lang, s.v) : fmt(lang, s.v, true);
    const link = i < 4 ? `<line class="link" x1="${x + bw}" x2="${x + bw + gap}" y1="${y(s.to)}" y2="${y(s.to)}"/>` : '';
    return `<g class="${cls}"><rect x="${x}" y="${y1}" width="${bw}" height="${h}" rx="3"/><text class="v" x="${x + bw / 2}" y="${y1 - 6}" text-anchor="middle">${esc(lab)}</text><text class="k" x="${x + bw / 2}" y="${H - bot + 18}" text-anchor="middle">${esc(t('br.' + s.k))}</text>${s.k !== 'old' && s.k !== 'new' ? `<text class="k n" x="${x + bw / 2}" y="${H - bot + 34}" text-anchor="middle">${esc(b.counts[s.k] ? b.counts[s.k] + ' ' + (lang === 'tr' ? 'satır' : 'rows') : '')}</text>` : ''}</g>${link}`;
  }).join('');
  const m = colName(R.A, R.map.pairs[b.measure].a);
  return `<div class="bridgewrap" tabindex="0"><svg class="bridge" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('br.title') + ': ' + m)}">${bars}${cut > lo ? `<line class="cut" x1="0" x2="${W}" y1="${H - bot}" y2="${H - bot}"/>` : ''}</svg></div>`;
}
function byDimHtml(R) {
  const b = R.bridge; if (!b || !b.byDim || b.dim == null) return '';
  const dn = colName(R.A, R.map.pairs[b.dim].a);
  return `<h3>${esc(t('br.dimTitle', { dim: dn }))}</h3><div class="tablewrap"><table class="dtable"><thead><tr><th>${esc(dn)}</th><th class="num">${esc(t('br.added'))}</th><th class="num">${esc(t('br.changed'))}</th><th class="num">${esc(t('br.removed'))}</th><th class="num">${esc(t('br.net'))}</th></tr></thead><tbody>${b.byDim.slice(0, 10).map(x => `<tr><td>${esc(x.label == null ? t('br.blank') : x.label)}</td><td class="num">${esc(fmt(lang, x.added, true))}</td><td class="num">${esc(fmt(lang, x.changed, true))}</td><td class="num">${esc(fmt(lang, -x.removed, true))}</td><td class="num"><b>${esc(fmt(lang, x.net, true))}</b></td></tr>`).join('')}</tbody></table></div>`;
}
function settingsHtml(R) {
  const { A, B, map, key } = R, inKey = new Set(key.cols), mBy = new Map(map.pairs.map((p, k) => [p.a, { ...p, k }]));
  const rows = A.columns.map((c, i) => {
    const p = mBy.get(i);
    const how = p ? t('set.how.' + p.how, { s: Math.round(p.score * 100) + '%' }) : '';
    return `<tr><td>${p ? `<input type="checkbox" data-key="${p.k}" ${inKey.has(p.k) ? 'checked' : ''} aria-label="${esc(t('key.title'))}: ${esc(c.name)}">` : ''}</td><td>${esc(c.name)}</td>
      <td><select data-map="${i}"><option value="-1">${esc(t('set.none'))}</option>${B.columns.map((cb, j) => `<option value="${j}" ${p && p.b === j ? 'selected' : ''}>${esc(cb.name)}</option>`).join('')}</select></td><td class="muted fs13">${esc(how)}</td></tr>`;
  }).join('');
  const nums = map.pairs.map((p, k) => k).filter(k => A.columns[map.pairs[k].a].type === 'number' && !inKey.has(k));
  const dims = map.pairs.map((p, k) => k).filter(k => A.columns[map.pairs[k].a].type !== 'number' || inKey.has(k));
  const b = R.bridge, opt = (k, sel) => `<option value="${esc(colName(A, map.pairs[k].a))}" ${sel ? 'selected' : ''}>${esc(colName(A, map.pairs[k].a))}</option>`;
  const onlyB = map.added.map(j => B.columns[j].name), onlyA = map.removed.map(i => A.columns[i].name);
  return `<div class="tablewrap"><table class="dtable maptable"><thead><tr><th>${esc(t('key.title'))}</th><th>${esc(t('set.colA'))}</th><th>${esc(t('set.colB'))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    ${onlyA.length ? `<p class="muted fs13">${esc(t('set.onlyA', { names: onlyA.join(', ') }))}</p>` : ''}${onlyB.length ? `<p class="muted fs13">${esc(t('set.onlyB', { names: onlyB.join(', ') }))}</p>` : ''}
    <div class="formgrid">
      <label>${esc(t('set.measure'))}<select id="setMeasure">${nums.map(k => opt(k, b && b.measure === k)).join('')}</select></label>
      <label>${esc(t('set.dim'))}<select id="setDim"><option value="">${esc(t('set.dimNone'))}</option>${dims.map(k => opt(k, b && b.dim === k)).join('')}</select></label>
      <label>${esc(t('set.tol'))}<input id="setTol" type="number" min="0" step="any" value="${esc(state.settings.tol || 0)}"><small class="muted">${esc(t('set.tolHint'))}</small></label>
      <label class="check"><input id="setCi" type="checkbox" ${state.settings.ci ? 'checked' : ''}> ${esc(t('set.ci'))}</label>
    </div>
    <div class="btns"><button class="btn" type="button" id="saveSettings">${esc(t('set.save'))}</button><button class="btn" type="button" id="loadSettings">${esc(t('set.load'))}</button><span class="copied" id="setMsg" role="status"></span></div>`;
}
function renderTable() {
  const R = state.res, d = R.diff, { A, B, map } = R, pairs = map.pairs, kc = R.key.cols;
  $('#tabs').innerHTML = ['changed', 'added', 'removed'].map(k => `<button class="tab" role="tab" type="button" data-tab="${k}" aria-selected="${state.tab === k}">${esc(t('tab.' + k))}<b>${d[k].length}</b></button>`).join('');
  const q = state.q.trim().toLocaleLowerCase('tr');
  const show = v => (v == null ? '' : typeof v === 'number' ? fmt(lang, v) : String(v));
  let head, body, total;
  if (state.tab === 'changed') {
    head = [...kc.map(k => colName(A, pairs[k].a)), t('tbl.cols')];
    let list = d.changed.map(m => ({ m, key: kc.map(k => A.rows[m.a][pairs[k].a]) }));
    if (q) list = list.filter(x => x.key.some(v => String(v ?? '').toLocaleLowerCase('tr').includes(q)) || x.m.cells.some(c => colName(A, pairs[c].a).toLocaleLowerCase('tr').includes(q)));
    total = list.length;
    body = list.slice(0, state.limit).map(({ m, key }) => `<tr>${key.map(v => `<td>${esc(show(v))}</td>`).join('')}<td class="cells">${m.cells.map(c => {
      const p = pairs[c], ca = A.columns[p.a], ov = A.rows[m.a][p.a], nv = B.rows[m.b][p.b];
      const delta = ca.type === 'number' && typeof ov === 'number' && typeof nv === 'number' ? ` <span class="delta">${esc(fmt(lang, nv - ov, true))}</span>` : '';
      return `<span class="chg"><b>${esc(ca.name)}</b> <s>${esc(show(ov))}</s> → <ins>${esc(show(nv))}</ins>${delta}</span>`;
    }).join('')}</td></tr>`).join('');
  } else {
    const T = state.tab === 'added' ? B : A, idx = d[state.tab];
    head = T.columns.map(c => c.name);
    let list = idx.map(i => T.rows[i]);
    if (q) list = list.filter(r => r.some(v => String(v ?? '').toLocaleLowerCase('tr').includes(q)));
    total = list.length;
    body = list.slice(0, state.limit).map(r => `<tr class="${state.tab}">${T.columns.map((c, i) => `<td${c.type === 'number' ? ' class="num"' : ''}>${esc(show(r[i]))}</td>`).join('')}</tr>`).join('');
  }
  $('#table').innerHTML = total ? `<table class="dtable difftable"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>` : `<p class="muted">${esc(t('tbl.empty'))}</p>`;
  $('#more').innerHTML = total > state.limit ? `<button class="btn morebtn" type="button" id="showMore">${esc(t('tbl.more', { n: fmt(lang, total - state.limit) }))}</button>` : '';
  document.querySelectorAll('#chips [data-k]').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.k === state.tab)));
}

/* ---------- Ayar ---------- */
function currentSettings() {
  const R = state.res; return settingsOf(R, { tol: state.settings.tol || 0, ci: !!state.settings.ci, measure: R.bridge ? colName(R.A, R.map.pairs[R.bridge.measure].a) : null, dim: R.bridge && R.bridge.dim != null ? colName(R.A, R.map.pairs[R.bridge.dim].a) : null });
}
function onSettingsChange(fn) { const s = currentSettings(); fn(s); state.settings = s; run(); }

/* ---------- İndirme ---------- */
async function download(blob, name) {
  let dl = null;
  try { dl = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('downloads') : null; } catch (e) { dl = null; }
  if (dl) { try { await dl.save({ filename: name, data: blob }); } catch (e) { /* vazgeçildi */ } return; }
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const ascii = x => x.replace(/[çÇğĞıİöÖşŞüÜ]/g, ch => ({ ç: 'c', Ç: 'C', ğ: 'g', Ğ: 'G', ı: 'i', İ: 'I', ö: 'o', Ö: 'O', ş: 's', Ş: 'S', ü: 'u', Ü: 'U' }[ch])).normalize('NFKD').replace(/[^\w.\- ]+/g, '').trim();
async function exportXlsx() {
  const R = state.res; if (!R) return;
  const sheets = diffSheets(t, lang, R, { fileA: state.name.a, fileB: state.name.b, date: new Date().toISOString().slice(0, 10) });
  const bytes = await buildXlsx(window.JSZip, sheets), name = (ascii(state.name.b.replace(/\.[^.]+$/, '')) || 'kiyas') + (lang === 'tr' ? '-farklar.xlsx' : '-differences.xlsx');
  await download(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name);
  $('#exMsg').textContent = t('ex.done', { name });
}

/* ---------- Olaylar ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-pick],[data-tab],#showMore,#export,#saveSettings,#loadSettings,#reset,#langSwitch'); if (!el) return;
  if (el.dataset.pick) { $('#input' + el.dataset.pick.toUpperCase()).click(); return; }
  if (el.dataset.tab) { state.tab = el.dataset.tab; state.limit = PAGE; renderTable(); const b = document.querySelector(`#tabs [data-tab="${state.tab}"]`); if (b && el.closest('#tabs')) b.focus(); if (el.closest('#chips')) document.querySelector('.rows').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (el.id === 'showMore') { state.limit += PAGE; renderTable(); return; }
  if (el.id === 'export') { exportXlsx(); return; }
  if (el.id === 'saveSettings') { const s = currentSettings(); download(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }), (ascii(state.name.b.replace(/\.[^.]+$/, '')) || 'kiyas') + '.kiyas.json'); return; }
  if (el.id === 'loadSettings') { $('#settingsInput').click(); return; }
  if (el.id === 'reset') { loadSample(); return; }
  if (el.id === 'langSwitch') {
    lang = lang === 'tr' ? 'en' : 'tr'; t = makeT(lang); store.set('kiyas.lang', lang);
    try { const u = new URL(location.href); if (lang === 'en') u.searchParams.set('lang', 'en'); else u.searchParams.delete('lang'); history.replaceState(null, '', u); } catch (x) { /* çerçeve */ }
    applyStatic(); if (state.sample) loadSample(); else { renderFiles(); render(); }
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'inputA' || el.id === 'inputB') { const f = el.files[0]; if (f) load(el.id === 'inputA' ? 'a' : 'b', f); el.value = ''; return; }
  if (el.dataset.sheet) { state.sheet[el.dataset.sheet] = +el.value; run(); return; }
  if (el.dataset.key != null) { onSettingsChange(s => { const R = state.res, ks = new Set(R.key.cols); el.checked ? ks.add(+el.dataset.key) : ks.delete(+el.dataset.key); s.key = [...ks].map(k => colName(R.A, R.map.pairs[k].a)); }); return; }
  if (el.dataset.map != null) {
    onSettingsChange(s => {
      const R = state.res, a = +el.dataset.map, bj = +el.value, an = colName(R.A, a);
      s.pairs = s.pairs.filter(([na, nb]) => na !== an && (bj < 0 || nb !== colName(R.B, bj)));
      if (bj >= 0) s.pairs.push([an, colName(R.B, bj)]);
      s.key = s.key.filter(k => s.pairs.some(([na]) => na === k));
    }); return;
  }
  if (el.id === 'setMeasure') { onSettingsChange(s => { s.measure = el.value; }); return; }
  if (el.id === 'setDim') { onSettingsChange(s => { s.dim = el.value || null; }); return; }
  if (el.id === 'setTol') { onSettingsChange(s => { s.tol = Math.max(0, Number(el.value) || 0); }); return; }
  if (el.id === 'setCi') { onSettingsChange(s => { s.ci = el.checked; }); return; }
  if (el.id === 'settingsInput') {
    const f = el.files[0]; el.value = ''; if (!f) return;
    f.text().then(txt => {
      let s = null; try { s = JSON.parse(txt); } catch (x) { s = null; }
      const ok = s && s.version === 1 && Array.isArray(s.pairs) && Array.isArray(s.key) && s.pairs.every(p => Array.isArray(p) && p.length === 2 && p.every(v => typeof v === 'string'));
      if (!ok) { $('#setMsg').textContent = t('set.bad'); return; }
      state.settings = { version: 1, pairs: s.pairs, key: s.key.filter(k => typeof k === 'string'), tol: Math.max(0, Number(s.tol) || 0), ci: !!s.ci, measure: typeof s.measure === 'string' ? s.measure : null, dim: typeof s.dim === 'string' ? s.dim : null };
      run().then(() => { const m = $('#setMsg'); if (m) m.textContent = t('set.loaded', { name: f.name }); });
    });
  }
});
$('#search').addEventListener('input', e => { state.q = e.target.value; state.limit = PAGE; renderTable(); });
// Sürükle bırak: bir kutuya bırakılan dosya o tarafa; sayfaya iki dosya birden bırakılırsa eskisi (değiştirilme tarihi) sola
['dragenter', 'dragover'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); const d = e.target.closest && e.target.closest('.drop'); document.querySelectorAll('.drop').forEach(x => x.classList.toggle('over', x === d)); }));
document.addEventListener('dragleave', e => { if (!e.relatedTarget) document.querySelectorAll('.drop').forEach(x => x.classList.remove('over')); });
document.addEventListener('drop', e => {
  e.preventDefault(); document.querySelectorAll('.drop').forEach(x => x.classList.remove('over'));
  const files = [...(e.dataTransfer.files || [])]; if (!files.length) return;
  const box = e.target.closest && e.target.closest('.drop');
  if (files.length >= 2) { const [x, y] = files.slice(0, 2).sort((p, q) => p.lastModified - q.lastModified); load('a', x).then(() => load('b', y)); return; }
  load(box ? box.dataset.side : (!state.sample && state.wb.a && !state.wb.b ? 'b' : 'a'), files[0]);
});

applyStatic();
loadSample();
window.__kiyas = { state };
