// Kıyas · tarayıcı arayüzü. Dosyaları okur (read.js), karşılaştırmayı Worker'a yaptırır (core.js), sonucu çizer.
// Modelden ya da dosyadan gelen HER değer esc() ile kaçışlanır.
import { readWorkbook, otherChangedSheets } from './read.js';
import { headSig, compare, tableFor, settingsOf, swapSettings, missingNames, parseNumber, norm, unlikePair, UNIT_BINS, rowFilter, cleanFilter, sheetPairs, sheetRow } from './core.js';
import { makeT, LANGS, summaryText, keyLine, noteText, fmt, fmtFixed, measureDigits, pairName, fmtDate, resultNotes, cellChange, cellText, pctCol, unitChange, kindText, filterText, filterRule, pvText } from './i18n.js';
import { sampleRows, sampleNames } from './sample.js';
import { katla } from './ortak-metin.js';
import { yerelGun } from './ortak-zaman.js';

const $ = s => document.querySelector(s);
/** Sonradan yüklenen parça. Yeni Chrome, bir kez yüklenemeyen adresi sayfa kapanana kadar yeniden denemez; ikinci deneme bu yüzden başka adresle istenir. */
const denemeler = {}, yukle = yol => import(yol + (denemeler[yol] ? '?deneme=' + denemeler[yol] : '')).catch(e => { denemeler[yol] = (denemeler[yol] || 0) + 1; throw e; });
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
const state = { sample: true, wb: { a: null, b: null }, sheet: { a: 0, b: 0 }, name: { a: '', b: '' }, settings: {}, res: null, tab: 'changed', q: '', sort: 'file', limit: PAGE, notes: [], busy: false, run: 0, setMsg: '', all: null };

/* ---------- Karşılaştırma (Worker) ---------- */
let worker = null;
const pending = new Map(); let seq = 0;
function startWorker() {
  try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch (e) { worker = null; return; }
  worker.onmessage = e => { const p = pending.get(e.data.id); if (p) { pending.delete(e.data.id); e.data.ok ? p.res(e.data.res) : p.rej(new Error(e.data.error)); } };
}
startWorker();
const ask = (msg, main) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej, msg: { id, ...msg }, main }); worker.postMessage({ id, ...msg }); });
const runCompare = (a, b, settings, meta, main = false) => (worker ? ask({ a, b, settings, meta }, main) : Promise.resolve(compare(a, b, settings, meta)));
/** Süren ana karşılaştırmayı bırakır: Worker hesabın ortasında dinlemez, kapatılıp yeniden açılır. Sıradaki öbür işler (sayfalar, aylar) yeniden gönderilir. */
function dropRun() {
  if (!worker || ![...pending.values()].some(p => p.main)) return;
  worker.terminate(); [...pending].forEach(([id, p]) => { if (p.main) pending.delete(id); });
  startWorker(); if (worker) pending.forEach(p => worker.postMessage(p.msg));
}

const rowsOf = side => { const wb = state.wb[side]; return wb ? wb.sheets[state.sheet[side]].rows : null; };
// Excel'de yüzde biçimli hücre sayısı (K58): "15%" metniyle %15 biçimli 0,15 aynı yüzde sütunu sayılır
const pctOf = side => { const wb = state.wb[side]; return wb ? wb.sheets[state.sheet[side]].pct || [] : []; };
const fxOf = side => { const wb = state.wb[side]; return wb ? wb.sheets[state.sheet[side]].fx || null : null; };
/* Elle seçilen anahtar, sütun başlıkları aynı olan sonraki raporlarda kendiliğinden kullanılır. Yalnız sütun adları, yalnız bu tarayıcıda saklanır. */
const KEYS = 'kiyas.keys', KEYS_MAX = 40;
function readKeys() { try { const l = JSON.parse(store.get(KEYS) || '[]'); return Array.isArray(l) ? l.filter(x => Array.isArray(x) && typeof x[0] === 'string' && Array.isArray(x[1])) : []; } catch (e) { return []; } }
/* Her tıklama değil, uygulanan seçim hatırlanır: sonuç indirilince, ayar paneli kapanınca ya da sıradaki dosya seçilince. İndirme dışında
   satırları ayırmayan (yarım kalmış) seçim saklanmaz; önceki kayıt da silinmez. */
function commitKey(used = false) {
  const R = state.res; if (!state.keyPick || state.sample || !R || R.key.reason !== 'manual' || !R.key.cols.length || (!used && R.diff.dupKeys)) return false;
  rememberKey(R.A, R.key.cols.map(k => colName(R.A, R.map.pairs[k].a))); state.keyPick = false; return true;
}
function rememberKey(T, names) { const sig = headSig(T), l = readKeys().filter(x => x[0] !== sig); if (names && names.length) l.unshift([sig, names]); store.set(KEYS, JSON.stringify(l.slice(0, KEYS_MAX))); }
async function run() {
  const a = rowsOf('a'), b = rowsOf('b'); if (!a || !b) { render(); return; }
  const my = ++state.run; dropRun(); state.notes = state.notes.filter(n => n.side); setBusy(true, a.length + b.length);
  try {
    // Örnek küçük: ana iş parçacığında hesaplanır, açılıştaki sonuç Worker'ın inip açılmasını beklemez (LCP)
    const meta = { pctA: pctOf('a'), pctB: pctOf('b'), fxA: fxOf('a'), fxB: fxOf('b'), keys: state.sample ? null : readKeys() };
    const res = await (state.sample ? Promise.resolve(compare(a, b, state.settings, meta)) : runCompare(a, b, state.settings, meta, true)); if (my !== state.run) return;
    const fresh = !state.res || state.res.A.rows.length !== res.A.rows.length || state.res.B.rows.length !== res.B.rows.length;
    // Dosyalar tek tek değişir: eski sürüm yenilenince bırakılan ayarın notu, yeni sürüm de seçilince silinmesin
    const birakildi = res.setDrop; if (birakildi) state.dropped = { k: res.setDrop, sides: state.dropped ? state.dropped.sides : [state.lastSide] }; else if (state.dropped) res.setDrop = state.dropped.k;
    if (birakildi) { const x = { ...state.settings }; for (const k of res.setDrop === 'all' ? ['pairs', 'key', 'keyFrom', 'measure', 'measureKind', 'dim', 'filter'] : ['key', 'keyFrom']) delete x[k]; if (res.setDrop === 'all') delete x.pairsAuto; else x.keyAuto = true; state.settings = x; state.keyPick = false; state.sameKey = null; }
    // Filtre eşiği izlenen sütunun birimindedir; başka rapor açılıp izlenen sütun değişince taşınmaz
    const iz = R => { const p = R.track && R.map.pairs[R.track.k]; return p ? [norm(colName(R.A, p.a)), norm(colName(R.B, p.b))] : []; }; if (state.settings.filter && state.res && !iz(res).some(x => iz(state.res).includes(x))) { state.settings = { ...state.settings }; delete state.settings.filter; }
    state.res = res; state.limit = PAGE; state.done = { a, b, settings: state.settings };
    // Yeni sonuç boş "Değişenler" sekmesinde açılmaz: satırı olan ilk sekme seçilir
    if (fresh && !(state.tab === 'same' ? res.diff.unchanged : res.diff[state.tab]).length) state.tab = ['changed', 'moved', 'added', 'removed'].find(k => res.diff[k].length) || 'changed';
  }
  catch (e) { state.notes = [{ code: 'notTable', args: { name: String(e.message || e) } }]; }
  finally { if (my === state.run) setBusy(false); }
  render();
}
/* JSZip (98 KB) ilk Excel okunurken ya da indirilirken yüklenir: açılışta örnek sonucun çizimiyle bant genişliği yarışmasın (LCP) */
let zipYukleniyor = null;
function zip() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  zipYukleniyor ||= new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'vendor/jszip.min.js';
    s.onload = () => res(window.JSZip); s.onerror = () => { zipYukleniyor = null; rej(new Error('vendor/jszip.min.js yüklenemedi')); };
    document.head.appendChild(s);
  });
  return zipYukleniyor;
}
/* Eski .xls okuyucusu (950 KB) yalnız .xls seçilince yüklenir */
let xlsYukleniyor = null;
function xls() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  xlsYukleniyor ||= new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'vendor/xlsx.full.min.js';
    s.onload = () => res(window.XLSX); s.onerror = () => { xlsYukleniyor = null; rej(new Error('vendor/xlsx.full.min.js yüklenemedi')); };
    document.head.appendChild(s);
  });
  return xlsYukleniyor;
}
/* Hesap sürerken önceki sonuç yeni dosyalarınmış gibi durmaz (KIY-06): büyük dosyada hemen, küçükte 0,4 sn geçerse
   sonuç gizlenir, yerine kaç satırın karşılaştırıldığı ve Vazgeç düğmesi gelir. Küçük dosyada ekran boşuna yanıp sönmez. */
const BIG_ROWS = 20000; let busyTimer = 0;
function setBusy(b, rows = 0) {
  state.busy = b; document.body.classList.toggle('busy', b); clearTimeout(busyTimer);
  const show = on => { document.body.classList.toggle('calc', on); $('#calc').hidden = !on; $('#calcText').textContent = on ? t('calc.text', { n: fmt(lang, rows) }) : ''; };
  if (!b) show(false); else if (rows > BIG_ROWS) show(true); else busyTimer = setTimeout(() => show(true), 400);
}
/** Vazgeç: aynı dosyalarda ayar değiştiyse önceki sonuca ve ayara dönülür; dosya yeniyse sonuç yoktur, yeniden başlatma düğmesi çıkar. */
function cancelRun() {
  state.run++; dropRun(); setBusy(false); const d = state.done;
  if (d && state.res && d.a === rowsOf('a') && d.b === rowsOf('b')) { state.settings = d.settings; state.setMsg = t('calc.back'); }
  else { state.res = null; state.notes.push({ code: 'stopped', args: {} }); }
  render(); const el = $('#runAgain') || $('#settings summary'); if (el) el.focus();
}

/* ---------- Dosya okuma ---------- */
const okuma = { a: 0, b: 0 };   // süren okumanın sırası: okuma bitmeden o tarafa başka dosya ya da örnek gelirse geç biten eski dosya yazılmaz
async function load(side, file) {
  const benim = ++okuma[side];
  // Yarım kalan anahtar seçimi sıradaki dosyaya taşınmaz, anahtar yeniden önerilir
  if (state.keyPick && !commitKey()) state.settings = { ...state.settings, keyAuto: true };
  if (state.sameKey) state.settings = state.sameKey;   // kodu değişen satır için bir kez ada göre eşleştirildi; sonraki dosyada önceki ayara dönülür, anahtar yeniden önerilir
  state.keyPick = false; state.sameKey = null; dropHeader(side); state.lastSide = side; if (state.dropped) { if (state.dropped.sides.includes(side)) state.dropped = null; else state.dropped.sides.push(side); }
  state.notes = state.notes.filter(n => n.side !== side); state.setMsg = '';
  $('#file' + side.toUpperCase()).textContent = t('drop.busy');
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const wb = await readWorkbook(bytes, file.name, await zip().catch(() => undefined), xls);   // CSV JSZip istemez
    if (benim !== okuma[side]) return;
    if (state.sample) { state.sample = false; state.wb = { a: null, b: null }; state.name = { a: '', b: '' }; }
    state.wb[side] = wb; state.name[side] = file.name;
    const vis = wb.sheets.map((s, i) => ({ s, i })).filter(x => !x.s.hidden);
    const best = (vis.length ? vis : wb.sheets.map((s, i) => ({ s, i }))).reduce((m, x) => (filledRows(x.s) > filledRows(m.s) ? x : m));   // biçimlenmiş boş satırlar sayılmaz
    // Diğer dosyada aynı adlı sayfa varsa onu seç (aynı raporun iki sürümü)
    const other = side === 'a' ? 'b' : 'a', ow = state.wb[other];
    const same = ow ? wb.sheets.findIndex(s => s.name === ow.sheets[state.sheet[other]].name) : -1;
    state.sheet[side] = same >= 0 ? same : best.i;
  } catch (e) {
    if (benim !== okuma[side]) return;
    // Okunamayan dosya o tarafı boşaltır: eski dosyanın (ya da örneğin) sonucu yeni dosyanınmış gibi görünmesin
    if (state.sample) { state.sample = false; state.wb = { a: null, b: null }; state.name = { a: '', b: '' }; }
    state.wb[side] = null; state.name[side] = '';
    state.notes.push({ side, code: e && e.code ? e.code : 'notTable', args: { name: file.name, neden: e && e.neden, satir: e && e.satir } });
  }
  state.all = null; renderFiles();
  if (state.wb.a && state.wb.b) run(); else { state.run++; dropRun(); setBusy(false); state.res = null; render(); }   // süren hesabın sonucu artık başka dosyaya aittir
}
function loadSample() {
  okuma.a++; okuma.b++;
  const S = sampleRows(lang), N = sampleNames(lang);
  state.sample = true; state.all = null; state.sameKey = null; state.dropped = null; state.settings = {}; state.notes = []; state.setMsg = '';
  state.wb = { a: { sheets: [{ name: 'Rapor', rows: S.a }] }, b: { sheets: [{ name: 'Rapor', rows: S.b }] } };
  state.sheet = { a: 0, b: 0 }; state.name = { a: N.a, b: N.b };
  renderFiles(); run();
}

/** Eski ve yeni dosya ters seçildiyse yeniden seçtirmeden yer değiştirir */
function swapSides() {
  for (const k of ['wb', 'sheet', 'name']) state[k] = { a: state[k].b, b: state[k].a };
  state.notes = state.notes.map(n => (n.side ? { ...n, side: n.side === 'a' ? 'b' : 'a' } : n));
  state.settings = swapSettings(state.settings); if (state.sameKey) state.sameKey = swapSettings(state.sameKey); state.setMsg = ''; state.all = null;
  renderFiles(); if (state.wb.a && state.wb.b) run(); else render();
}

/* ---------- Çizim ---------- */
function renderFiles() {
  ['a', 'b'].forEach(side => {
    const wb = state.wb[side], box = $('#drop' + side.toUpperCase());
    // Örnek dosya adı yüklenmiş dosya sanılmasın (K70)
    $('#file' + side.toUpperCase()).innerHTML = state.name[side] ? esc(state.name[side]) + (state.sample ? ` <span class="tag">${esc(t('sample.tag'))}</span>` : '') : '';
    const lab = box.querySelector('.sheet'), sel = box.querySelector('select');
    lab.hidden = !wb || wb.sheets.length < 2;
    if (wb) sel.innerHTML = wb.sheets.map((s, i) => `<option value="${i}" ${i === state.sheet[side] ? 'selected' : ''}>${esc(s.name)}${s.hidden ? ' (·)' : ''}</option>`).join('');
  });
  const N = sampleNames(lang);
  $('#sampleBadge').textContent = state.sample ? t('sample.badge', { a: N.a, b: N.b }) : '';
  $('#reset').hidden = state.sample;
  $('#swap').disabled = !state.wb.a && !state.wb.b;
}
const colName = (T, i) => T.columns[i].name;
const filledRows = sheet => sheet.rows.filter(r => r && r.some(v => v != null && String(v).trim() !== '')).length;
function notesHtml() {
  const R = state.res, list = state.notes.map(n => ({ ...n, level: 'err' }));
  if (!R) {
    // Tek dosya seçildiyse sayfa boş kalmaz: ne okunduğu ve sıradaki adım yazılır
    const one = !state.sample && (state.wb.a ? !state.wb.b : !!state.wb.b);
    if (one) { const side = state.wb.a ? 'a' : 'b', sh = state.wb[side].sheets[state.sheet[side]]; list.push({ code: side === 'a' ? 'waitB' : 'waitA', level: 'info', args: { name: state.name[side], n: fmt(lang, filledRows(sh)) } }); }
  } else if (!R.blocked) {
    list.push(...resultNotes(t, R));
    const wa = state.wb.a, wb = state.wb.b;
    if (wa && wb) {
      const sa = wa.sheets[state.sheet.a], sb = wb.sheets[state.sheet.b];
      if (wa.kind === 'xlsx' && wb.kind === 'xlsx' && (wa.sheets.length > 1 || wb.sheets.length > 1) && norm(sa.name) !== norm(sb.name)) list.push({ code: 'sheets', args: { a: sa.name, b: sb.name } });
      const others = wa.sheets.length > 1 && wb.sheets.length > 1 ? otherChangedSheets(wa, wb, sa, sb) : [];
      if (others.length) list.push({ code: 'otherSheets', args: { names: others.slice(0, 5).map(n => `"${n}"`).join(', ') + (others.length > 5 ? `, … (${others.length})` : '') } });
      [['a', sa], ['b', sb]].forEach(([side, sh]) => { if (sh.noValue) list.push({ code: 'noValue', args: { name: state.name[side], n: fmt(lang, sh.noValue) } }); });
    }
  }
  // Bazı notlar tek tıkla çözülebilir (ör. baştaki sıfır → "Bu ayarı aç"); düğme yalnız web arayüzünde
  const act = n => (n.action === 'zerosOn' ? `<span><button class="btn" type="button" id="zerosOn">${esc(t('n.zerosBtn'))}</button></span>`
    : n.action === 'numStyle' ? `<span class="btns">${['tr', 'en'].map(st => `<button class="btn" type="button" data-numstyle="${st}" data-col="${esc(n.args.col)}">${esc(t(st === 'tr' ? 'n.numStyleTr' : 'n.numStyleEn'))}</button>`).join('')}</span>`
    : n.action === 'pickHeader' ? `<span><button class="btn" type="button" data-pick-header>${esc(t('n.headerBtn'))}</button></span>`
    : n.code === 'stopped' ? `<span><button class="btn" type="button" id="runAgain">${esc(t('calc.again'))}</button></span>`
    : n.code === 'otherSheets' ? `<span><button class="btn" type="button" id="allSheets">${esc(t('sh.btn'))}</button></span>`
    : n.action === 'askKind' ? `<span class="btns">${['sum', 'unit'].map(x => `<button class="btn" type="button" data-kind="${x}" data-col="${esc(n.args.name)}">${esc(t('kind.' + x))}</button>`).join('')}</span>` : '');
  return list.map(n => { const x = noteText(t, n.code, n.args); return `<div class="notice${n.level ? ' ' + n.level : ''}"><b>${esc(x.title)}</b><span>${esc(x.text)}</span>${act(n)}</div>`; }).join('');
}
function render() {
  const R = state.res, notes = notesHtml(), res = $('#result');
  res.classList.remove('acilis');   // açılışta ayrılan yer (index.html) ilk çizimde bırakılır
  $('#notices').innerHTML = notes;
  // Sonuç yoksa yalnız notlar görünür (okunamayan dosya, ikinci dosya bekleniyor); ortak sütun yoksa sayılar gösterilmez
  res.hidden = !R && !notes; res.classList.toggle('only-notes', !R); res.classList.toggle('blocked', !!(R && R.blocked));
  document.querySelector('.rows').hidden = !R || !!R.blocked;
  $('#exMsg').textContent = '';
  if (!R) return;
  $('#summary').textContent = summaryText(t, lang, R);
  const kl = keyLine(t, R);
  $('#keyline').innerHTML = `${esc(kl.by)} <button class="link" type="button" id="changeKey">${esc(t('key.change'))}</button>${kl.better ? ` <span class="better">${esc(kl.better)}</span> <button class="link" type="button" id="useBetter">${esc(t('key.useBetter'))}</button>` : ''}${kl.same ? ` <span class="better">${esc(kl.same)}</span>${kl.useSame ? ` <button class="link" type="button" id="useSame">${esc(kl.useSame)}</button>` : ''}` : ''}${kl.rival ? ' ' + esc(kl.rival) : ''}${kl.more ? ` <span class="muted">${esc(kl.more)}</span>` : ''}`;
  $('#settingsBody').innerHTML = settingsHtml(R);
  if (R.blocked) { $('#settings').open = true; $('#chips').innerHTML = ''; $('#bridge').innerHTML = ''; $('#byDim').innerHTML = ''; return; }
  const d = R.diff, chip = (k, n) => `<button class="chip" type="button" data-tab="${k}" data-k="${k}" aria-pressed="${state.tab === k}"><b>${esc(fmt(lang, n))}</b> ${esc(t('chip.' + k))}</button>`;
  $('#chips').innerHTML = chip('changed', d.changed.length) + (d.moved.length ? chip('moved', d.moved.length) : '') + chip('added', d.added.length) + chip('removed', d.removed.length) + chip('same', d.unchanged.length) + `<span class="muted fs13">${esc(t('sum.rows', { o: fmt(lang, R.A.rows.length), n: fmt(lang, R.B.rows.length) }))}</span>`;
  $('#bridgeTitle').textContent = t(R.unit ? 'un.title' : 'br.title');
  $('#bridge').innerHTML = R.unit ? spreadHtml(R) : bridgeSvg(R);
  $('#byDim').innerHTML = byDimHtml(R);
  $('#pv').textContent = pvText(t, lang, R);
  renderAll();
  scrollCue();
  renderFilter();
  renderTable();
}
/** Telefonda köprü yana kayıyorsa bunu söyle (K24): kesik görünen grafik "bitti" sanılmasın. */
function scrollCue() {
  const w = document.querySelector('#bridge .bridgewrap'), h = $('#bridgeScroll'); if (!h) return;
  const over = !!w && w.scrollWidth > w.clientWidth + 1;
  h.hidden = !over; if (w) w.classList.toggle('scrolls', over);
}
addEventListener('resize', scrollCue);
$('#settings').addEventListener('toggle', e => { if (!e.target.open) commitKey(); });

/**
 * Şelale: eski toplam → +yeni satırlar → ±değişen (→ ±tolerans altı) → −kalkan → yeni toplam.
 * Toplamlar adımlara göre çok büyükse eksen sıfırdan değil, toplamın biraz altından başlar; bu durumda
 * taban çizgisinin değeri yazılır ve toplam çubuklarında kırık işareti çizilir (çubuk boyu toplamla orantılı değildir).
 * Negatif değerler için sıfır çizgisi çizilir; negatif toplam sıfırdan aşağı iner, artış her zaman yukarı adımdır.
 */
function spreadHtml(R) {
  const u = R.unit, why = `<p class="muted fs13 axisnote">${esc(kindText(t, R))}</p>`; if (!u.up && !u.down) return why;
  const mx = Math.max(...u.bins), v = x => unitChange(t, lang, u, x), E = UNIT_BINS;
  // Yüzde sütununda aralıklar da puandır (0,25 = 25 puan)
  const lab = i => (i === 0 ? t('un.lt', { b: v(E[0]) }) : i === E.length ? t('un.gt', { a: v(E[i - 1]) }) : t('un.to', { a: v(E[i - 1]), b: v(E[i]) }));
  return `<ul class="spread">${u.bins.map((n, i) => (n ? `<li class="${i < 3 ? 'down' : 'up'}"><span>${esc(lab(i))}</span><svg viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true"><rect width="${Math.max(1, n / mx * 100)}" height="14"/></svg><b>${esc(t('un.rows', { n: fmt(lang, n) }))}</b></li>` : '')).join('')}</ul>${why}`;
}
function bridgeSvg(R) {
  const b = R.bridge;
  if (!b) {
    // Özet cümlesini tekrar etme; neden köprü olmadığını söyle (birim fiyat/oran sütunu varsayılan ölçü olmaz)
    const nums = R.map.pairs.filter((p, k) => R.A.columns[p.a].type === 'number' && !R.key.cols.includes(k)).map(p => R.A.columns[p.a].name);
    return `<p class="muted">${esc(R.askKind != null ? t('br.askFirst') : nums.length ? t('br.pickMeasure', { cols: nums.join(', ') }) : t('br.noNumeric'))}</p>`;
  }
  const m = pairName(R, b.measure), dp = measureDigits(R), num = (x, sg) => fmtFixed(lang, x, sg, dp);
  const steps = [{ k: 'old', v: b.oldTotal, total: true }, { k: 'added', v: b.added }, { k: 'changed', v: b.changed }, ...(b.counts.within ? [{ k: 'within', v: b.within }] : []), { k: 'removed', v: -b.removed }, { k: 'new', v: b.newTotal, total: true }];
  let run = 0; steps.forEach(s => { if (s.total) { s.from = 0; s.to = s.v; run = s.v; } else { s.from = run; s.to = run + s.v; run = s.to; } });
  const lo = Math.min(0, ...steps.map(s => Math.min(s.from, s.to))), hi = Math.max(0, ...steps.map(s => Math.max(s.from, s.to)));
  const minT = Math.min(b.oldTotal, b.newTotal), cut = minT > 0 && hi - minT < hi * 0.35 ? minT - (hi - minT) * 0.6 : lo;
  // Artış ve azalış ayrıysa (K61) "Değişen satırlar" çubuğunun altına iki satır daha yazılır: +artış ve −azalış
  const split = b.counts.up > 0 && b.counts.down > 0;
  const n = steps.length, W = 640, H = split ? 262 : 230, L = 8, top = 22, bot = split ? 84 : 52, bw = n > 5 ? 72 : 84, gap = (W - L * 2 - bw * n) / (n - 1);
  const y = v => top + (H - top - bot) * (1 - (v - cut) / (hi - cut || 1));
  // Sıfır adımda da satır sayısı yazılır ("0 satır"): boş etiket "hesaplanmadı" sanılmasın (K71)
  const rows = (k, c) => (c ? (k === 'changed' ? t('br.rowsIn', { n: fmt(lang, c), m: m.length > 14 ? m.slice(0, 13) + '…' : m }) : t('br.rows', { n: fmt(lang, c) })) : t('br.rows', { n: fmt(lang, 0) }));
  const bars = steps.map((s, i) => {
    const x = L + i * (bw + gap), y1 = y(Math.max(s.from, s.to)), y2 = Math.min(H - bot, y(Math.min(s.from, s.to))), h = Math.max(2, y2 - y1);   // kesilen eksende çubuk taban çizgisinde biter
    const cls = s.total ? 'tot' : s.v >= 0 ? 'up' : 'down';
    const lab = s.total ? num(s.v) : num(s.v, true);
    const link = i < n - 1 ? `<line class="link" x1="${x + bw}" x2="${x + bw + gap}" y1="${y(s.to)}" y2="${y(s.to)}"/>` : '';
    const brk = s.total && cut > lo ? `<path class="brk" d="M${x - 2} ${H - bot - 9} l${bw / 2 + 2} -6 l${bw / 2 + 2} 6"/>` : '';
    return `<g class="${cls}"><rect x="${x}" y="${y1}" width="${bw}" height="${h}" rx="3"/>${brk}<text class="v" x="${x + bw / 2}" y="${y1 - 6}" text-anchor="middle">${esc(lab)}</text><text class="k" x="${x + bw / 2}" y="${H - bot + 18}" text-anchor="middle">${esc(t('br.' + s.k))}</text>${s.total ? '' : `<text class="k n" x="${x + bw / 2}" y="${H - bot + 34}" text-anchor="middle">${esc(rows(s.k, b.counts[s.k]))}</text>`}${s.k === 'changed' && split ? `<text class="k n split up" x="${x + bw / 2}" y="${H - bot + 52}" text-anchor="middle">${esc(num(b.up, true))}</text><text class="k n split down" x="${x + bw / 2}" y="${H - bot + 68}" text-anchor="middle">${esc(num(b.down, true))}</text>` : ''}</g>${link}`;
  }).join('');
  const zero = lo < 0 ? `<line class="zero" x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}"/>` : '';
  const axis = cut > lo ? `<line class="cut" x1="0" x2="${W}" y1="${H - bot}" y2="${H - bot}"/>` : '';
  const axisNote = cut > lo ? `<p class="muted fs13 axisnote">${esc(t('br.axis', { v: fmt(lang, cut, false, 0) }))}</p>` : '';
  const aria = t('br.aria', { m, o: num(b.oldTotal), a: num(b.added, true), c: num(b.changed + b.within, true), r: num(-b.removed, true), n: num(b.newTotal) }) + (split ? ' ' + t('br.ariaSplit', { u: num(b.up, true), d: num(b.down, true) }) : '');
  return `<div class="bridgewrap" tabindex="0"><svg class="bridge" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}">${zero}${bars}${axis}</svg></div><p class="muted fs13 scrollcue" id="bridgeScroll" hidden>${esc(t('br.scroll'))}</p>${axisNote}`;
}
function byDimHtml(R) {
  const b = R.bridge; if (!b || !b.byDim || b.dim == null) return '';
  const dn = pairName(R, b.dim), dp = measureDigits(R), v = (x, sg) => fmtFixed(lang, x, sg, dp);
  return `<h3>${esc(t('br.dimTitle', { dim: dn }))}</h3><div class="tablewrap"><table class="dtable"><caption class="sr">${esc(t('br.dimTitle', { dim: dn }))}</caption><thead><tr><th scope="col">${esc(dn)}</th><th scope="col" class="num">${esc(t('br.added'))}</th><th scope="col" class="num">${esc(t('br.changed'))}</th><th scope="col" class="num">${esc(t('br.removed'))}</th><th scope="col" class="num">${esc(t('br.net'))}</th></tr></thead><tbody>${b.byDim.slice(0, 10).map(x => `<tr><td>${esc(x.label == null ? t('br.blank') : x.label)}</td><td class="num">${esc(v(x.added, true))}</td><td class="num">${esc(v(x.changed, true))}</td><td class="num">${esc(v(-x.removed, true))}</td><td class="num"><b>${esc(v(x.net, true))}</b></td></tr>`).join('')}</tbody></table></div>`;
}
/** Başlık satırı seçimi: otomatik bulunan satır ve dosyanın ilk dolu satırları. Örnekte de durur, seçilmedikçe hiçbir şey değişmez. */
function headerPick(R, side) {
  const T = side === 'a' ? R.A : R.B, rows = rowsOf(side) || [], S = side.toUpperCase(), sel = T.headerManual ? T.headerRow : null, list = [];
  for (let i = 0; i < rows.length && (list.length < 25 || i <= sel); i++) { const c = (rows[i] || []).filter(v => v != null && String(v).trim()); if (c.length && (list.length < 25 || i === sel)) { const x = c.slice(0, 6).map(v => String(v).trim().replace(/\s+/g, ' ')).join(' · '); list.push([i, x.length > 60 ? x.slice(0, 59) + '…' : c.length > 6 ? x + ' …' : x]); } }
  const oto = sel != null ? t('set.headerAuto0') : T.noHeader ? t('set.headerAutoNo') : t('set.headerAuto', { n: T.headerRow + 1 });
  return `<label>${esc(t('set.header' + S))}<select id="setHeader${S}" data-header="${side}"><option value="">${esc(oto)}</option>${list.map(([i, x]) => `<option value="${i}"${i === sel ? ' selected' : ''}>${esc(t('set.headerRow', { n: i + 1, ex: x }))}</option>`).join('')}</select></label>`;
}
/** Başlık satırı değişince sütun adları da değişir: eşleştirme, anahtar ve ölçü yeniden bulunur; tolerans ve yazım seçimleri kalır. */
function setHeader(side, v) {
  const s = state.settings, k = 'header' + side.toUpperCase(), next = { tol: s.tol || 0, ci: !!s.ci, zeros: !!s.zeros };
  for (const x of ['headerA', 'headerB']) if (Number.isInteger(s[x])) next[x] = s[x];
  if (side === 'sub' ? v : s.subData) next.subData = true;
  if (side !== 'sub') { if (v == null) delete next[k]; else next[k] = v; }
  state.keyPick = false; state.sameKey = null; state.dropped = null; state.settings = next; state.setMsg = ''; return run();
}
/** Başka dosya ya da sayfa gelince o tarafta elle seçilen başlık satırı düşer; ayar dosyasından gelen kalır. */
function dropHeader(side) { const s = state.settings, k = 'header' + side.toUpperCase(); if ((Number.isInteger(s[k]) || s.subData) && s.headerFrom !== 'file') { const n = { ...s }; delete n[k]; delete n.subData; state.settings = n; } }
function settingsHtml(R) {
  const { A, B, map, key } = R, inKey = new Set(key.cols), mBy = new Map(map.pairs.map((p, k) => [p.a, { ...p, k }]));
  const rows = A.columns.map((c, i) => {
    const p = mBy.get(i);
    const how = p ? t('set.how.' + p.how, { s: Math.round(p.score * 100) }) : '';
    return `<tr><td>${p ? `<input type="checkbox" data-key="${p.k}" ${inKey.has(p.k) ? 'checked' : ''} aria-label="${esc(t('key.title'))}: ${esc(c.name)}">` : ''}</td><td>${esc(c.name)}</td>
      <td><select data-map="${i}" aria-label="${esc(t('set.mapLabel', { c: c.name }))}"><option value="-1">${esc(t('set.none'))}</option>${B.columns.map((cb, j) => `<option value="${j}" ${p && p.b === j ? 'selected' : ''}>${esc(cb.name)}</option>`).join('')}</select></td><td class="muted fs13">${esc(how)}</td></tr>`;
  }).join('');
  const nums = map.pairs.map((p, k) => k).filter(k => A.columns[map.pairs[k].a].type === 'number' && !inKey.has(k));
  // Her satırda tek olan sütun (ör. Kalem No) dağılım için anlamsız: satır listesinin aynısını verir
  const dims = map.pairs.map((p, k) => k).filter(k => { const c = A.columns[map.pairs[k].a]; return (c.type !== 'number' || inKey.has(k)) && !(c.unique >= 0.999 && c.distinct > 1); });
  const b = R.bridge, opt = (k, sel) => `<option value="${esc(colName(A, map.pairs[k].a))}" ${sel ? 'selected' : ''}>${esc(colName(A, map.pairs[k].a))}</option>`;
  const onlyB = map.added.map(j => B.columns[j].name), onlyA = map.removed.map(i => A.columns[i].name);
  return `<div class="formgrid">${['a', 'b'].map(side => headerPick(R, side)).join('')}${R.A.headMore.length || R.B.headMore.length || state.settings.subData ? `<label class="check"><input id="setSub" type="checkbox" ${state.settings.subData ? 'checked' : ''}> ${esc(t('set.subData'))}</label>` : ''}</div><div class="tablewrap"><table class="dtable maptable"><caption class="sr">${esc(t('set.pairs'))}</caption><thead><tr><th scope="col">${esc(t('key.title'))}</th><th scope="col">${esc(t('set.colA'))}</th><th scope="col">${esc(t('set.colB'))}</th><td></td></tr></thead><tbody>${rows}</tbody></table></div>
    ${onlyA.length ? `<p class="muted fs13">${esc(t('set.onlyA', { names: onlyA.join(', ') }))}</p>` : ''}${onlyB.length ? `<p class="muted fs13">${esc(t('set.onlyB', { names: onlyB.join(', ') }))}</p>` : ''}
    <div class="formgrid">
      <label>${esc(t('set.measure'))}<select id="setMeasure">${(R.track ? '' : `<option value="" selected>—</option>`) + nums.map(k => opt(k, R.track && R.track.k === k)).join('')}</select></label>
      ${R.track ? `<label>${esc(t('set.kind'))}<select id="setKind">${['sum', 'unit'].map(x => `<option value="${x}"${R.track.kind === x ? ' selected' : ''}>${esc(t('kind.' + x))}</option>`).join('')}</select><small class="muted">${esc(kindText(t, R))}</small></label>` : ''}
      <label${R.unit ? ' hidden' : ''}>${esc(t('set.dim'))}<select id="setDim"><option value="">${esc(t('set.dimNone'))}</option>${dims.map(k => opt(k, b && b.dim === k)).join('')}</select></label>
      <label>${esc(t('set.tol'))}<input id="setTol" type="text" inputmode="decimal" autocomplete="off" value="${esc(fmt(lang, state.settings.tol || 0, false, 10))}"><small class="muted">${esc(t('set.tolHint'))}</small></label>
      <label class="check"><input id="setCi" type="checkbox" ${state.settings.ci ? 'checked' : ''}> ${esc(t('set.ci'))}</label>
      <label class="check"><input id="setZeros" type="checkbox" aria-describedby="zerosHint" ${state.settings.zeros ? 'checked' : ''}> ${esc(t('set.zeros'))}</label>
      <small class="muted zhint" id="zerosHint">${esc(t('set.zerosHint'))}</small>
    </div>
    <div class="btns"><button class="btn" type="button" id="saveSettings">${esc(t('set.save'))}</button><button class="btn" type="button" id="loadSettings">${esc(t('set.load'))}</button>${state.settings.pairs || key.reason === 'remembered' || R.A.headerManual || R.B.headerManual || state.settings.subData ? `<button class="btn" type="button" id="resetSettings">${esc(t('set.reset'))}</button>` : ''}<span class="copied" id="setMsg" role="status">${esc(state.setMsg)}</span></div>`;
}
/** Arama için Türkçe harfleri katlar: "hadimkoy" "Hadımköy"ü bulur. */
const fold = katla;
/* Bütün sayfalar: her sayfa eşi kendi anahtarıyla Worker'da sırayla karşılaştırılır; satıra basınca o sayfa açılır */
const MAX_SHEETS = 40;
async function compareAll() {
  const { a: wa, b: wb } = state.wb; if (!wa || !wb || (state.all && state.all.busy)) return;
  const P = sheetPairs(wa, wb), L = P.pairs.slice(0, MAX_SHEETS), all = state.all = { ...P, rows: [], n: L.length, busy: true }; renderAll();
  for (const [x, y] of L) {
    let res = null; try { res = await runCompare(x.rows, y.rows, {}, { pctA: x.pct || [], pctB: y.pct || [] }); } catch (e) { res = null; }
    if (state.all !== all) return;   // bu arada dosya değişti
    all.rows.push({ ...sheetRow(x.name, y.name, res), ia: wa.sheets.indexOf(x), ib: wb.sheets.indexOf(y) }); renderAll();
  }
  all.busy = false; renderAll();
}
function renderAll() {
  const A = state.all, box = $('#allBox'); box.hidden = !A; if (!A) { box.innerHTML = ''; return; }
  const n = x => fmt(lang, x), rows = A.rows.map(r => `<tr><td><button class="link" type="button" data-sheet-open="${r.ia},${r.ib}" aria-label="${esc(t('sh.open', { s: r.nameB }))}">${esc(r.name === r.nameB ? r.name : `${r.name} → ${r.nameB}`)}</button></td>${!r.ok ? `<td colspan="4" class="muted">${esc(t('sh.no'))}</td>`
    : !r.changed && !r.added && !r.removed && !r.cols ? `<td colspan="4" class="muted">${esc(t('sh.same'))}</td>` : `<td class="num">${n(r.changed)}</td><td class="num">${n(r.added)}</td><td class="num">${n(r.removed)}</td><td class="num">${r.delta == null ? '—' : `${esc(fmt(lang, r.delta, true))} <small class="muted">${esc(r.measure)}</small>`}</td>`}</tr>`).join('');
  box.innerHTML = `<h3>${esc(t('sh.title'))}</h3>${A.busy ? `<p class="muted fs13" role="status">${esc(t('sh.busy', { i: A.rows.length, n: A.n }))}</p>` : ''}<div class="tablewrap"><table class="dtable"><caption class="sr">${esc(t('sh.title'))}</caption><thead><tr><th scope="col">${esc(t('sh.sheet'))}</th>${['changed', 'added', 'removed'].map(k => `<th scope="col" class="num">${esc(t('chip.' + k))}</th>`).join('')}<th scope="col" class="num">${esc(t('sh.delta'))}</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${[A.pairs.length > MAX_SHEETS ? t('sh.more', { n: MAX_SHEETS }) : '', A.onlyA.length ? t('sh.onlyA', { names: A.onlyA.join(', ') }) : '', A.onlyB.length ? t('sh.onlyB', { names: A.onlyB.join(', ') }) : ''].filter(Boolean).map(x => `<p class="muted fs13">${esc(x)}</p>`).join('')}`;
}
/* Filtre: ölçütler ayarda (state.settings.filter) durur, özet ve köprüyü etkilemez; değişince yalnız liste yeniden çizilir */
function renderFilter() {
  const R = state.res, box = $('#filter'), f = cleanFilter(state.settings.filter) || { field: 'diff', min: null, max: null, pct: null, dir: 'all' };
  box.hidden = !R.track; if (!R.track) return;
  const pts = pctCol(R, R.track.k), v = x => (x == null ? '' : esc(fmt(lang, x, false, 10))), sel = (id, keys, cur) => `<select id="${id}" data-filter>${keys.map(k => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(t('fl.' + k))}</option>`).join('')}</select>`;
  const inp = (id, x) => `<input id="${id}" data-filter type="text" inputmode="decimal" autocomplete="off" value="${v(x)}">`;
  $('#filterBody').innerHTML = `<p class="muted fs13">${esc(pairName(R, R.track.k))} · ${esc(t('fl.note'))}${pts ? ' ' + esc(t('fl.pts')) : ''}</p><div class="formgrid">
    <label>${esc(t('fl.field'))}${sel('flField', ['diff', 'old', 'new'], f.field)}</label><label>${esc(t('fl.min'))}${inp('flMin', f.min)}</label><label>${esc(t('fl.max'))}${inp('flMax', f.max)}</label>
    ${pts ? '' : `<label>${esc(t('fl.pct'))}${inp('flPct', f.pct)}</label>`}<label>${esc(t('fl.dir'))}${sel('flDir', ['all', 'up', 'down'], f.dir)}</label></div>
    <div class="btns"><button class="btn" type="button" id="flClear">${esc(t('fl.clear'))}</button><small class="err" id="flMsg" role="alert"></small></div>`;
}
function readFilter() {
  let bad = false; const n = id => { const el = $('#' + id); if (!el) return null; const s = el.value.trim().replace(/%/g, ''), x = s === '' ? null : parseNumber(s, lang === 'tr' ? 'tr' : 'en'); const er = s !== '' && x == null; el.toggleAttribute('aria-invalid', er); if (er) { el.setAttribute('aria-invalid', 'true'); bad = true; } return x; };
  const f = { field: $('#flField').value, min: n('flMin'), max: n('flMax'), pct: n('flPct'), dir: $('#flDir').value };
  $('#flMsg').textContent = bad ? t('fl.bad') : f.min != null && f.max != null && f.min > f.max ? t('fl.range') : '';
  const c = cleanFilter(f); if (c) state.settings.filter = c; else delete state.settings.filter;
  state.limit = PAGE; renderTable();
}
function renderTable() {
  const R = state.res, d = R.diff, { A, B, map } = R, pairs = map.pairs, kc = R.key.cols;
  const q = fold(state.q.trim());
  // Tarih sütunu arayüz dilinde (TR 01.02.2026), sayı binlik ayraçlı (K32)
  const show = (v, digits, col) => (v == null ? '' : typeof v === 'number' ? fmt(lang, v, false, digits) : col && col.type === 'date' ? fmtDate(lang, String(v)) : String(v));
  // Yüzde sütunu (K58) iki sürümden birinde yüzdeyse liste hücresi %15 biçiminde yazılır
  const pcOf = (side, ci) => { const k = pairs.findIndex(p => p[side] === ci); return k >= 0 ? pctCol(R, k) : !!(side === 'a' ? A : B).columns[ci].percent; };
  // Arama satırın bütün değerlerinde (iki sürüm, ham ve ekranda görünen biçim) yapılır
  const hay = (T, r) => r.map((v, i) => (typeof v === 'number' ? `${v} ${fmt(lang, v)}${T.columns[i].percent ? ' ' + cellText(lang, v, T.columns[i], true) : ''}` : `${v ?? ''} ${T.columns[i].type === 'date' && v != null ? fmtDate(lang, String(v)) : ''}`)).join(' ');
  const hit = text => !q || fold(text).includes(q);
  const F = rowFilter(R, state.settings.filter);
  if (state.tab === 'moved' && !d.moved.length) state.tab = 'changed';   // yeri değişen satır kalmadıysa sekmesi de yoktur
  const esli = state.tab === 'changed' || state.tab === 'moved';   // eski → yeni gösteren sekmeler
  $('#filterState').textContent = F.active ? '· ' + filterRule(t, lang, F.filter) : '· ' + t('fl.off');
  $('#filterLine').textContent = filterText(t, lang, R, F);
  const cift = m => F.changed(m) && hit(hay(A, A.rows[m.a]) + ' ' + hay(B, B.rows[m.b]) + ' ' + m.cells.map(c => pairName(R, c)).join(' ') + (m.moved ? ' ' + t('tbl.moved') : ''));
  const lists = {
    changed: d.changed.filter(cift), moved: d.moved.filter(cift),
    added: d.added.filter(i => F.added(i) && hit(hay(B, B.rows[i]))),
    removed: d.removed.filter(i => F.removed(i) && hit(hay(A, A.rows[i]))),
    same: d.unchanged.filter(m => hit(hay(B, B.rows[m.b])))
  };
  // Sıralama (K60): dosyadaki sıra (varsayılan) ya da izlenen sütundaki farkın büyüklüğü; eşitlerde dosya sırası korunur
  const b = R.bridge, u = R.unit, sortable = (!!b && state.tab !== 'same' && state.tab !== 'moved') || (!!u && state.tab === 'changed');
  if (sortable && state.sort === 'impact') {
    const p = pairs[(b || u).measure], va = i => parseNumber(A.rows[i][p.a], A.columns[p.a].style) || 0, vb = i => parseNumber(B.rows[i][p.b], B.columns[p.b].style) || 0;
    const size = { changed: m => Math.abs(vb(m.b) - va(m.a)) / (u && !u.pts ? Math.abs(va(m.a)) || Infinity : 1), added: i => Math.abs(vb(i)), removed: i => Math.abs(va(i)) }[state.tab];
    lists[state.tab] = lists[state.tab].map((x, i) => [x, size(x), i]).sort((x, y) => y[1] - x[1] || x[2] - y[2]).map(x => x[0]);
  }
  const tabs = ['changed', ...(d.moved.length ? ['moved'] : []), 'added', 'removed', 'same'];
  // ARIA sekme deseni (K65): seçili sekme sekme sırasında, diğerleri ok tuşuyla; panel #table
  $('#tabs').innerHTML = tabs.map(k => { const all = k === 'same' ? d.unchanged.length : d[k].length; return `<button class="tab" role="tab" type="button" id="tab-${k}" aria-controls="table" tabindex="${state.tab === k ? 0 : -1}" data-tab="${k}" aria-selected="${state.tab === k}">${esc(t('tab.' + k))} <b>${esc(q || (F.active && k !== 'same') ? `${fmt(lang, lists[k].length)} / ${fmt(lang, all)}` : fmt(lang, all))}</b></button>`; }).join('');
  const sel = $('#sort');
  if (sel) {
    sel.hidden = !sortable;
    if (sortable) sel.innerHTML = `<option value="file"${state.sort === 'file' ? ' selected' : ''}>${esc(t('tbl.sortFile'))}</option><option value="impact"${state.sort === 'impact' ? ' selected' : ''}>${esc(t(u ? 'tbl.sortPct' : 'tbl.sortImpact', { m: pairName(R, (b || u).measure) }))}</option>`;
  }
  // Eşlenen sütunun başlığı her sekmede yeni sürümdeki adıdır (K42); eski adı farklıysa başlığın ipucunda yazar
  const headOf = (side, ci) => { const k = pairs.findIndex(p => p[side] === ci), T = side === 'a' ? A : B; if (k < 0) return { name: T.columns[ci].name }; const nb = pairName(R, k), na = A.columns[pairs[k].a].name; return { name: nb, old: na !== nb ? na : null }; };
  let head, body, total;
  if (esli) {
    // Anahtar yoksa satır numarası tanıtıcıdır; anahtarın yanında açıklayıcı metin sütunları (Depo, Kalem…) en çok 3 tane
    const ctx = pairs.map((p, k) => k).filter(k => !kc.includes(k) && A.columns[pairs[k].a].type !== 'number').slice(0, 3);
    head = [...(kc.length ? kc.map(k => ({ name: pairName(R, k) })) : [{ name: t('tbl.row') }]), ...ctx.map(k => ({ name: pairName(R, k) })), { name: t('tbl.cols') }];
    const list = lists[state.tab]; total = list.length;
    body = list.slice(0, state.limit).map(m => {
      // Kaynak satır numaraları her değişiklikte yazılır: kullanıcı Excel'de o satıra gider. Yinelenen anahtarda kaçıncı tekrar olduğu da (K51)
      const dup = `<small class="muted dupat">${esc(t(m.dup ? 'tbl.dupAt' : 'tbl.at', { n: m.dup, a: A.rowNo[m.a], b: B.rowNo[m.b] }))}</small>`;
      const ids = kc.length ? kc.map((k, i) => `<td class="key">${esc(show(A.rows[m.a][pairs[k].a], 2, A.columns[pairs[k].a]))}${i === kc.length - 1 ? dup : ''}</td>`).join('') : `<td class="key">${esc(`${A.rowNo[m.a]} → ${B.rowNo[m.b]}`)}</td>`;
      const ctxs = ctx.map((k, ci) => `<td class="ctx${ci ? '' : ' ctx1'}">${esc(show(B.rows[m.b][pairs[k].b] ?? A.rows[m.a][pairs[k].a], 2, B.columns[pairs[k].b]))}</td>`).join('');
      return `<tr>${ids}${ctxs}<td class="cells">${m.cells.map(c => {
        const p = pairs[c], ov = A.rows[m.a][p.a], nv = B.rows[m.b][p.b];
        // Metin olarak saklanmış sayıda da (CSV, "₺2.000,00") fark yazılır; iki taraf aynı görünüyorsa ondalık artar.
        // Yüzde sütununda %12 → %15 ve fark "+3 puan" (K58); tarihte fark gün ("+2 gün"). MCP aynı fonksiyonu kullanır.
        const ch = cellChange(t, lang, R, c, ov, nv), ot = ch.ot, nt = ch.nt;
        const delta = ch.delta ? ` <span class="delta">${esc(ch.delta)}</span>` : '';
        // Eski/yeni yalnız üstü çizili ve okla ayrılmasın: ekran okuyucuya metinle söylenir (K49)
        return `<span class="chg"><b>${esc(pairName(R, c))}</b> <s${ov == null ? ' class="blank"' : ''}><span class="sr">${esc(t('tbl.old'))}: </span>${esc(ot)}</s> → <ins${nv == null ? ' class="blank"' : ''}><span class="sr">${esc(t('tbl.new'))}: </span>${esc(nt)}</ins>${delta}</span>`;
      }).join('')}${m.moved && state.tab === 'changed' ? `<span class="chg yer">${esc(t('tbl.moved'))}</span>` : ''}</td></tr>`;
    }).join('');
  } else {
    // Değişmeyenler yeni sürümdeki satırlarıyla listelenir (K43)
    const side = state.tab === 'removed' ? 'a' : 'b', T = side === 'a' ? A : B, list = lists[state.tab], rowOf = x => (state.tab === 'same' ? x.b : x);
    head = T.columns.map((c, ci) => headOf(side, ci));
    total = list.length;
    const keyIdx = new Set(kc.map(k => pairs[k][side]));
    const pcs = T.columns.map((c, ci) => pcOf(side, ci));
    const atCol = keyIdx.size ? Math.max(...keyIdx) : 0;   // satır numarası anahtarın altında durur
    body = list.slice(0, state.limit).map(x => { const i = rowOf(x); return `<tr class="${state.tab}">${T.columns.map((c, ci) => `<td class="${keyIdx.has(ci) ? 'key' : c.type === 'number' ? 'num' : ''}">${esc(keyIdx.has(ci) ? show(T.rows[i][ci], 2, c) : cellText(lang, T.rows[i][ci], c, pcs[ci]))}${ci === atCol ? `<small class="muted dupat">${esc(t('tbl.atOne', { n: T.rowNo[i] }))}</small>` : ''}</td>`).join('')}</tr>`; }).join('');
  }
  const nId = esli ? Math.max(1, kc.length) : 0, nCtx = esli ? head.length - nId - 1 : 0;
  $('#table').setAttribute('role', 'tabpanel'); $('#table').setAttribute('aria-labelledby', 'tab-' + state.tab);
  const all = state.tab === 'same' ? d.unchanged.length : d[state.tab].length;
  $('#table').innerHTML = total ? `<table class="dtable difftable"><caption class="sr">${esc(t('tab.' + state.tab))}</caption><thead><tr>${head.map((h, i) => `<th scope="col"${i >= nId && i < nId + nCtx ? ` class="ctx${i === nId ? ' ctx1' : ''}"` : ''}${h.old ? ` title="${esc(t('set.colA'))}: ${esc(h.old)}"` : ''}>${esc(h.name)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>` : `<p class="muted">${esc(F.active && all && state.tab !== 'same' && !q ? t('fl.none') : q && all ? t('tbl.noHit', { q: state.q.trim() }) : t('tbl.empty'))}</p>`;
  $('#more').innerHTML = total > state.limit ? `<button class="btn morebtn" type="button" id="showMore">${esc(t('tbl.more', { n: fmt(lang, total - state.limit) }))}</button>` : '';
  document.querySelectorAll('#chips [data-k]').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.k === state.tab)));
}

/* ---------- Ayar ---------- */
function currentSettings() {
  const R = state.res, auto = !['saved', 'manual'].includes(R.key.reason);
  // Anahtara dokunulmadıysa (otomatik önerildiyse) ölçü ya da tolerans değişince anahtar "elle seçildi" sayılmaz, yeniden önerilir
  return settingsOf(R, { tol: state.settings.tol || 0, ci: !!state.settings.ci, zeros: !!state.settings.zeros, measure: R.track ? colName(R.A, R.map.pairs[R.track.k].a) : null, ...(state.settings.measureKind ? { measureKind: state.settings.measureKind } : {}), ...(state.settings.filter ? { filter: state.settings.filter } : {}), dim: R.bridge && R.bridge.dim != null ? colName(R.A, R.map.pairs[R.bridge.dim].a) : null, source: 'manual', ...(state.settings.keyFrom ? { keyFrom: state.settings.keyFrom } : {}), ...(state.settings.styles ? { styles: state.settings.styles } : {}), ...(Number.isInteger(state.settings.headerA) ? { headerA: state.settings.headerA } : {}), ...(Number.isInteger(state.settings.headerB) ? { headerB: state.settings.headerB } : {}), ...(state.settings.subData ? { subData: true } : {}), ...(state.settings.headerFrom ? { headerFrom: state.settings.headerFrom } : {}), ...(auto ? { keyAuto: true } : {}), ...(!state.settings.pairs || state.settings.pairsAuto ? { pairsAuto: true } : {}), ...(state.settings.measure == null || state.settings.measureAuto ? { measureAuto: true } : {}) });
}
function onSettingsChange(fn, msg = '') { state.dropped = null; const s = currentSettings(); fn(s); state.settings = s; state.setMsg = msg; return run(); }

/* ---------- İndirme ---------- */
async function download(blob, name) {
  let dl = null;
  try { dl = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('downloads') : null; } catch (e) { dl = null; }
  if (dl) { try { await dl.save({ filename: name, data: blob }); } catch (e) { /* vazgeçildi */ } return; }
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const ascii = x => x.replace(/[çÇğĞıİöÖşŞüÜ]/g, ch => ({ ç: 'c', Ç: 'C', ğ: 'g', Ğ: 'G', ı: 'i', İ: 'I', ö: 'o', Ö: 'O', ş: 's', Ş: 'S', ü: 'u', Ü: 'U' }[ch])).normalize('NFKD').replace(/[^\w.\- ]+/g, '').trim();
async function exportXlsx() {
  const R = state.res; if (!R || R.blocked) return; commitKey(true);
  const sh = side => (state.wb[side] && state.wb[side].kind === 'xlsx' ? state.wb[side].sheets[state.sheet[side]].name : '');
  const { diffSheets, buildXlsx } = await yukle('./export.js');   // yalnız indirmede gerekir; açılışta yüklenmez
  const sheets = diffSheets(t, lang, R, { fileA: state.name.a, fileB: state.name.b, sheetA: sh('a'), sheetB: sh('b'), filter: state.settings.filter, date: yerelGun() });
  const bytes = await buildXlsx(await zip(), sheets, { pts: t('ex.pts') }), name = (ascii(state.name.b.replace(/\.[^.]+$/, '')) || 'kiyas') + (lang === 'tr' ? '-farklar.xlsx' : '-differences.xlsx');
  await download(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name);
  $('#exMsg').textContent = t('ex.done', { name });
}

/* ---------- Olaylar ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-pick],[data-tab],#showMore,#export,#saveSettings,#loadSettings,#resetSettings,#reset,#swap,#langSwitch,#zerosOn,#flClear,#allSheets,#cancelRun,#runAgain,#changeKey,#useBetter,#useSame,[data-pick-header],[data-sheet-open],[data-numstyle],[data-kind]'); if (!el) return;
  if (el.id === 'allSheets') { compareAll().catch(() => { /* satırlar tek tek yakalanır */ }); return; }
  if (el.id === 'cancelRun') { cancelRun(); return; }
  if (el.id === 'runAgain') { run(); return; }
  if (el.id === 'changeKey') { $('#settings').open = true; const c = document.querySelector('#settingsBody input[data-key]:checked') || document.querySelector('#settingsBody input[data-key]'); if (c) { c.scrollIntoView({ block: 'center' }); c.focus({ preventScroll: true }); } return; }
  if (el.id === 'useBetter') { const R = state.res; onSettingsChange(s => { s.key = R.keyBetter.cols.map(k => colName(R.A, R.map.pairs[k].a)); delete s.keyFrom; state.keyPick = true; }).then(() => $('#changeKey').focus()); return; }   // elle seçimle aynı yol: sonraki aylarda da hatırlanır
  if (el.id === 'useSame') { const R = state.res, once = state.settings; onSettingsChange(s => { s.key = R.sameName.better.map(k => colName(R.A, R.map.pairs[k].a)); delete s.keyFrom; delete s.keyAuto; state.keyPick = false; state.sameKey = once; }).then(() => $('#changeKey').focus()); return; }
  if (el.dataset.pickHeader != null) { $('#settings').open = true; const R = state.res, c = $(R && !R.A.noHeader && (R.B.noHeader || !R.A.headerRow) ? '#setHeaderB' : '#setHeaderA'); if (c) { c.scrollIntoView({ block: 'center' }); c.focus({ preventScroll: true }); } return; }
  if (el.dataset.sheetOpen) { const [ia, ib] = el.dataset.sheetOpen.split(',').map(Number); state.sheet = { a: ia, b: ib }; state.sameKey = null; state.settings = {}; state.setMsg = ''; renderFiles(); run(); $('#summary').scrollIntoView({ block: 'center' }); return; }
  if (el.id === 'flClear') { delete state.settings.filter; state.limit = PAGE; renderFilter(); renderTable(); $('#flClear').focus(); return; }
  if (el.dataset.kind) { onSettingsChange(s => { delete s.measureAuto; s.measure = el.dataset.col; s.measureKind = el.dataset.kind; }); return; }
  if (el.id === 'zerosOn') { onSettingsChange(s => { s.zeros = true; }); return; }
  if (el.dataset.numstyle) { const st = el.dataset.numstyle, col = el.dataset.col; onSettingsChange(s => { s.styles = { ...(s.styles || {}), [col]: st }; }); return; }
  if (el.dataset.pick) { $('#input' + el.dataset.pick.toUpperCase()).click(); return; }
  if (el.dataset.tab) { state.tab = el.dataset.tab; state.limit = PAGE; renderTable(); const b = document.querySelector(`#tabs [data-tab="${state.tab}"]`); if (b && el.closest('#tabs')) b.focus(); if (el.closest('#chips')) document.querySelector('.rows').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (el.id === 'showMore') { state.limit += PAGE; renderTable(); return; }
  if (el.id === 'export') { exportXlsx().catch(() => { $('#exMsg').textContent = t('net.export'); }); return; }
  if (el.id === 'saveSettings') { const s = currentSettings(); delete s.keyAuto; delete s.source; delete s.keyFrom; delete s.headerFrom; delete s.pairsAuto; delete s.measureAuto; download(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }), (ascii(state.name.b.replace(/\.[^.]+$/, '')) || 'kiyas') + '.kiyas.json'); return; }
  if (el.id === 'loadSettings') { $('#settingsInput').click(); return; }
  if (el.id === 'resetSettings') { if (state.res && !state.sample) rememberKey(state.res.A, null); state.keyPick = false; state.sameKey = null; state.dropped = null; state.settings = {}; state.setMsg = ''; run(); return; }
  if (el.id === 'reset') { loadSample(); return; }
  if (el.id === 'swap') { swapSides(); return; }
  if (el.id === 'langSwitch') {
    lang = lang === 'tr' ? 'en' : 'tr'; t = makeT(lang); store.set('kiyas.lang', lang);
    try { const u = new URL(location.href); if (lang === 'en') u.searchParams.set('lang', 'en'); else u.searchParams.delete('lang'); history.replaceState(null, '', u); } catch (x) { /* çerçeve */ }
    applyStatic(); if (state.sample) loadSample(); else { renderFiles(); render(); }
    if (aylar && document.body.classList.contains('months-on')) aylar.render();
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'inputA' || el.id === 'inputB') { const f = el.files[0]; if (f) load(el.id === 'inputA' ? 'a' : 'b', f); el.value = ''; return; }
  if (el.dataset.sheet) { state.sheet[el.dataset.sheet] = +el.value; dropHeader(el.dataset.sheet); run(); return; }
  if (el.dataset.header) { const id = el.id; setHeader(el.dataset.header, el.value === '' ? null : +el.value).then(() => { const x = $('#' + id); if (x) x.focus({ preventScroll: true }); }); return; }
  if (el.dataset.key != null) { onSettingsChange(s => { const R = state.res, ks = new Set(R.key.cols); el.checked ? ks.add(+el.dataset.key) : ks.delete(+el.dataset.key); s.key = [...ks].map(k => colName(R.A, R.map.pairs[k].a)); delete s.keyAuto; delete s.keyFrom; state.sameKey = null; if (!state.sample) state.keyPick = true; }); return; }
  if (el.dataset.map != null) {
    const R = state.res, a = +el.dataset.map, bj = +el.value, an = colName(R.A, a), bn = bj >= 0 ? colName(R.B, bj) : null;
    // Yeni sütun başka bir eski sütuna eşliyse o eşleşme kalkar: bunu sessizce yapma, söyle
    const prev = bn != null ? currentSettings().pairs.find(([na, nb]) => nb === bn && na !== an) : null;
    // Toplamları 10 kattan fazla ayrılan sayısal sütunlar ("Tutar" ↔ "Adet") uyarılır; eşleşme yine yapılır (K19)
    const off = bn != null ? unlikePair(R.A, R.B, a, bj) : null;
    const msg = [prev ? t('set.unmapped', { b: bn, a: an, old: prev[0] }) : '', off ? t('set.unlike', { a: an, b: bn, sa: fmt(lang, off.a), sb: fmt(lang, off.b) }) : ''].filter(Boolean).join(' ');
    onSettingsChange(s => {
      delete s.pairsAuto; s.pairs = s.pairs.filter(([na, nb]) => na !== an && (bn == null || nb !== bn));
      if (bn != null) s.pairs.push([an, bn]);
      s.key = s.key.filter(k => s.pairs.some(([na]) => na === k));
    }, msg); return;
  }
  if (el.dataset.filter != null) { readFilter(); return; }
  if (el.id === 'setMeasure') { onSettingsChange(s => { delete s.measureAuto; s.measure = el.value || null; delete s.measureKind; delete s.filter; }); return; }   // eşik eski sütunun birimindeydi
  if (el.id === 'setKind') { onSettingsChange(s => { delete s.measureAuto; s.measureKind = el.value; }); return; }
  if (el.id === 'setDim') { onSettingsChange(s => { s.dim = el.value || null; }); return; }
  if (el.id === 'setTol') {
    // "3,5" Türkçe ondalık: 35 değil 3,5. Negatif ya da sayı olmayan değer sessizce 0 yapılmaz; uyarılır, önceki değer kalır
    // Toleransta yüzde işareti oran demek değildir: "5%" ve "%5" 5 okunur (yüzde sütununda 5 puan, K58)
    const raw = el.value.trim().replace(/%/g, ''), v = raw === '' ? 0 : parseNumber(raw, lang === 'tr' ? 'tr' : 'en');
    if (v == null || v < 0) { el.value = fmt(lang, state.settings.tol || 0, false, 10); const m = $('#setMsg'); state.setMsg = t('set.tolBad'); if (m) m.textContent = state.setMsg; return; }
    onSettingsChange(s => { s.tol = v; }); return;
  }
  if (el.id === 'setSub') { setHeader('sub', el.checked).then(() => { const x = $('#setSub') || $('#setHeaderA'); if (x) x.focus({ preventScroll: true }); }); return; }
  if (el.id === 'setCi') { onSettingsChange(s => { s.ci = el.checked; }); return; }
  if (el.id === 'setZeros') { onSettingsChange(s => { s.zeros = el.checked; }); return; }
  if (el.id === 'settingsInput') {
    const f = el.files[0]; el.value = ''; if (!f) return;
    f.text().then(txt => {
      let s = null; try { s = JSON.parse(txt); } catch (x) { s = null; }
      const ok = s && s.version === 1 && Array.isArray(s.pairs) && Array.isArray(s.key) && s.pairs.every(p => Array.isArray(p) && p.length === 2 && p.every(v => typeof v === 'string'));
      if (!ok) { state.setMsg = t('set.bad'); $('#setMsg').textContent = state.setMsg; return; }
      const next = { version: 1, pairs: s.pairs, key: s.key.filter(k => typeof k === 'string'), tol: Math.max(0, Number(s.tol) || 0), ci: !!s.ci, zeros: s.zeros === true, measure: typeof s.measure === 'string' ? s.measure : null, dim: typeof s.dim === 'string' ? s.dim : null, source: 'file', keyFrom: 'file' };
      if (next.measure && (s.measureKind === 'sum' || s.measureKind === 'unit')) next.measureKind = s.measureKind;
      const fl = cleanFilter(s.filter); if (fl) next.filter = fl;
      // Sayı yazımı seçimi (19 Aralık 2026): yalnız 'tr' / 'en' değerleri alınır
      if (s.styles && typeof s.styles === 'object' && !Array.isArray(s.styles)) { const st = Object.fromEntries(Object.entries(s.styles).filter(([k, v]) => typeof k === 'string' && (v === 'tr' || v === 'en')).slice(0, 200)); if (Object.keys(st).length) next.styles = st; }
      // Elle seçilmiş başlık satırı (0'dan sayılır); eski ayar dosyasında yoktur, başlık o zaman kendiliğinden bulunur
      for (const k of ['headerA', 'headerB']) if (Number.isInteger(s[k]) && s[k] >= 0 && s[k] < 100000) { next[k] = s[k]; next.headerFrom = 'file'; }
      if (s.subData === true) { next.subData = true; next.headerFrom = 'file'; }
      // Ayardaki sütunlar bu dosyalarda yoksa uygulanmaz: eskiden "Ayar uygulandı" deyip bütün eşleştirmeyi kaldırıyordu
      const miss = state.res ? missingNames(tableFor(rowsOf('a'), next, 0), tableFor(rowsOf('b'), next, 1), next) : [];
      if (miss.length) { state.setMsg = t(Number.isInteger(next.headerA) || Number.isInteger(next.headerB) ? 'set.mismatchHead' : 'set.mismatch', { names: miss.map(n => `"${n}"`).join(', ') }); $('#setMsg').textContent = state.setMsg; return; }
      state.sameKey = null; state.dropped = null; state.settings = next; state.setMsg = t('set.loaded', { name: f.name });
      run();
    });
  }
});
document.addEventListener('keydown', e => {
  // Sekmelerde ok tuşları, Home/End (K65)
  const tab = e.target.closest && e.target.closest('#tabs [role=tab]');
  if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
    const all = [...document.querySelectorAll('#tabs [role=tab]')], i = all.indexOf(tab);
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
    e.preventDefault(); state.tab = all[j].dataset.tab; state.limit = PAGE; renderTable(); document.querySelector(`#tabs [data-tab="${state.tab}"]`).focus(); return;
  }
  // Escape ayar panelini kapatır, odak başlığa döner (K48)
  const set = $('#settings');
  if (e.key === 'Escape' && set.open && set.contains(e.target) && !(e.target.tagName === 'SELECT')) { set.open = false; set.querySelector('summary').focus(); }
});
$('#search').addEventListener('input', e => { state.q = e.target.value; state.limit = PAGE; renderTable(); });
$('#sort').addEventListener('change', e => { state.sort = e.target.value; state.limit = PAGE; renderTable(); });
// Kullanıcı dosyası yüklüyken sayfa yenilenir ya da kapanırsa tarayıcı sorar (K52): dosyalar hiçbir yere kaydedilmez, yenileyince kaybolur
addEventListener('beforeunload', e => { if ((!state.sample && (state.wb.a || state.wb.b)) || (aylar && aylar.dirty())) { e.preventDefault(); e.returnValue = ''; } });
// Sürükle bırak: bir kutuya bırakılan dosya o tarafa; sayfaya iki dosya birden bırakılırsa eskisi (değiştirilme tarihi) sola
['dragenter', 'dragover'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); const d = e.target.closest && e.target.closest('.drop'); document.querySelectorAll('.drop').forEach(x => x.classList.toggle('over', x === d)); }));
document.addEventListener('dragleave', e => { if (!e.relatedTarget) document.querySelectorAll('.drop').forEach(x => x.classList.remove('over')); });
document.addEventListener('drop', e => {
  e.preventDefault(); document.querySelectorAll('.drop').forEach(x => x.classList.remove('over'));
  const files = [...(e.dataTransfer.files || [])]; if (!files.length) return;
  if (aylar && document.body.classList.contains('months-on')) { aylar.add(files); return; }
  const box = e.target.closest && e.target.closest('.drop');
  if (files.length >= 2) { const [x, y] = files.slice(0, 2).sort((p, q) => p.lastModified - q.lastModified); const sira = okuma.b; load('a', x).then(() => { if (sira === okuma.b) load('b', y); }); return; }
  load(box ? box.dataset.side : (!state.sample && state.wb.a && !state.wb.b ? 'b' : 'a'), files[0]);
});

/* Aylar kipi: kodu ilk açılışta değil, seçilince yüklenir */
let aylar = null;
async function setMode(mode) {
  const on = mode === 'months'; document.body.classList.toggle('months-on', on); $('#months').hidden = !on;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  if (!on) { if (location.hash === '#aylar') history.replaceState(null, '', location.pathname + location.search); render(); return; }
  if (location.hash !== '#aylar') history.replaceState(null, '', '#aylar');
  let parca; if (!aylar) try { parca = await yukle('./aylar.js'); } catch (e) {   // ağ yokken sekmeye basan boş ekran görüyordu
    if (document.body.classList.contains('months-on')) $('#months').innerHTML = `<div class="notice err" role="alert"><span>${esc(t('net.part'))}</span></div>`; return;
  }
  aylar ||= parca.start({ box: $('#months'), lang: () => lang, read: async f => readWorkbook(new Uint8Array(await f.arrayBuffer()), f.name, await zip().catch(() => undefined), xls), zip, download,
    compute: (months, settings) => (worker ? ask({ months, settings }) : import('./sicrama.js').then(m => { const S = m.seriesOf(months, settings); return { S, F: S.ok ? m.findJumps(S) : null }; })) });
  aylar.render();
}
document.querySelector('.modes').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); });

applyStatic();
loadSample();
if (location.hash === '#aylar') setMode('months');
window.__kiyas = { state };
