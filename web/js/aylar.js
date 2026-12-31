// Kıyas · aylar kipi ekranı. Hesap sicrama.js'te (Worker'da çalışır), metinler aylar-metin.js'te.
import { makeT, fmt, noteText } from './i18n.js';
import { sortPeriods, periodSheets, periodOf } from './sicrama.js';
import { jumpText, usualText, periodLabel } from './aylar-metin.js';
import { sampleRows } from './sample.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), PAGE = 50, MAX = 36;
const TAGS = ['new', 'stay', 'back', 'normal', 'fresh', 'gone', 'unread'];

/** Örnek: 6 aylık depo maliyeti. Yerleştirilen olaylar: 2 yeni sıçrama, 1 virgül hatası, 1 geri dönen, 1 yerinde kalan; Ocak'ta ortak artış. */
export function sampleMonths(lang) {
  const [h, ...rows] = sampleRows(lang).a.slice(sampleRows(lang).a.findIndex(r => /^(Kalem No|Item No)$/.test(String(r && r[0])))).filter(r => r && r.length > 3 && r[0]);
  let s = 41; const rd = () => (s = (s * 16807) % 2147483647) / 2147483647, M = lang === 'en' ? ['October 2025', 'November 2025', 'December 2025', 'January 2026', 'February 2026', 'March 2026'] : ['Ekim 2025', 'Kasım 2025', 'Aralık 2025', 'Ocak 2026', 'Şubat 2026', 'Mart 2026'];
  const base = rows.filter(r => typeof r[5] === 'number' && /^K-/.test(r[0])), ev = { 7: { 5: 1.46 }, 23: { 5: 0.62 }, 31: { 5: 10 }, 12: { 3: 1.7, 4: 1 / 1.7 }, 44: { 2: 1.38 } };
  const v = base.map((r, i) => { let x = r[5]; return M.map((_, t) => { if (t) x *= (1 + 0.012 + (rd() - 0.5) * 0.04) * (t === 3 ? 1.12 : 1) * ((ev[i] || {})[t] || 1); return Math.round(x); }); });
  return M.map((name, t) => ({ name, rows: [h, ...base.map((r, i) => [r[0], r[1], r[2], r[3], r[4], v[i][t]])], pct: [] }));
}

export function start({ box, lang, read, zip, download, compute }) {
  const st = { sample: true, list: [], sorted: true, gaps: false, res: null, busy: false, tag: null, limit: PAGE, fails: [], measure: null, run: 0, sampleLang: null };
  const t = (k, p) => makeT(lang())(k, p), lb = i => periodLabel(lang(), st.res.S.periods[i]);
  function order(l) { const o = sortPeriods(l); st.list = o.list; st.sorted = o.sorted; st.gaps = o.gaps; st.wrap = !!o.wrap; st.calendar = !!o.calendar; st.manual = false; }
  // Sırayı kullanıcı düzelttiyse dosya eklemek ya da çıkarmak onu bozmaz; adlardan kesin sıra çıkıyorsa o kullanılır
  function reorder(l) { const o = sortPeriods(l); if (st.manual && (!o.sorted || o.wrap)) st.list = l; else order(l); }
  const byUser = () => { st.manual = true; st.sorted = false; st.wrap = st.calendar = st.gaps = false; }, yearless = () => !st.sample && (st.wrap || st.calendar);
  async function run() {
    const my = ++st.run; st.res = null; st.limit = PAGE; if (st.list.length < 2) { st.busy = false; draw(); return; } st.busy = true; draw();
    let r = null; try { r = await compute(st.list.map(x => ({ name: x.name, rows: x.rows, pct: x.pct })), { measure: st.measure || undefined }); } catch (e) { r = { S: { ok: false, blocked: 'noMeasure' }, F: null }; }
    if (my !== st.run) return; st.busy = false; st.res = r; const F = r.F; st.tag = F ? (F.ready ? TAGS.find(k => groups()[k].length) || 'normal' : 'normal') : null; draw();
  }
  function groups() { const F = st.res.F, g = Object.fromEntries(TAGS.map(k => [k, []])); F.jumps.forEach(j => g[j.tag].push(j)); ['normal', 'fresh', 'gone', 'unread'].forEach(k => { g[k] = F[k].map(x => x.it || x).map(it => ({ it })); }); return g; }
  async function add(files) {
    const first = st.sample; const got = []; st.fails = []; st.busy = true; draw();
    for (const f of [...files].slice(0, MAX)) { try { const wb = await read(f), ps = files.length === 1 && first ? periodSheets(wb) : null; if (ps) ps.forEach(s => got.push({ name: s.name, rows: s.rows, pct: s.pct })); else { const vis = wb.sheets.filter(s => !s.hidden), n = s => s.rows.filter(r => r && r.some(v => v != null)).length, s = (vis.length ? vis : wb.sheets).reduce((a, b) => (n(b) > n(a) ? b : a)); got.push({ name: f.name, rows: s.rows, pct: s.pct }); } } catch (e) { st.fails.push({ name: f.name, neden: e && e.neden, satir: e && e.satir }); } }
    if (!got.length) { st.busy = false; draw(); return; }
    if (st.sample) { st.sample = false; st.list = []; st.measure = null; }   // okuma başlarken değil biterken bakılır: iki seçim üst üste gelince ikincisi siliniyordu
    got.forEach(x => { st.list = st.list.filter(y => y.name !== x.name); st.list.push(x); });   // aynı adlı dosya yenisiyle değişir
    reorder(st.list.slice(0, MAX)); run();
  }
  function spark(v, j) {
    const has = v.map((x, i) => [i, x]).filter(p => p[1] != null), lo = Math.min(...has.map(p => p[1])), hi = Math.max(...has.map(p => p[1])), X = i => 4 + i * 142 / Math.max(1, v.length - 1), Y = x => 38 - (hi > lo ? (x - lo) / (hi - lo) : 0.5) * 32;
    return `<svg viewBox="0 0 150 44" class="${j.change < 0 ? 'down' : 'up'}" aria-hidden="true"><polyline points="${has.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')}"/>${j.t != null ? `<circle cx="${X(j.t).toFixed(1)}" cy="${Y(v[j.t]).toFixed(1)}" r="4.5"/>` : ''}</svg>`;
  }
  function draw() {
    const L = lang(), R = st.res, S = R && R.S, F = R && R.F;
    let h = `<p>${esc(t('mo.lead'))}</p><div class="btns"><button class="btn primary" type="button" data-mo="pick">${esc(t(st.sample ? 'mo.pick' : 'mo.add'))}</button>${st.sample ? `<span class="muted fs13">${esc(t('mo.sample'))}</span>` : `<button class="btn" type="button" data-mo="reset">${esc(t('mo.reset'))}</button>`}</div><input type="file" id="moInput" multiple hidden accept=".xlsx,.xlsm,.csv,.txt,.xls">`;
    h += `<ol class="periods">${st.list.map((x, i) => { const n = periodLabel(L, x.name); return `<li><span title="${esc(x.name)}">${esc(n)}</span>${!st.sample && (!st.sorted || st.wrap) && i ? `<button type="button" data-mo="up" data-i="${i}" aria-label="${esc(t('mo.up', { p: n }))}">←</button>` : ''}${st.sample ? '<span></span>' : `<button type="button" data-mo="del" data-i="${i}" aria-label="${esc(t('mo.del', { p: n }))}">×</button>`}</li>`; }).join('')}</ol>`;
    const note = (x, c = '') => `<div class="notice${c}"><span>${esc(x)}</span></div>`;
    st.fails.forEach(x => { const n = x.neden && noteText(t, 'okuma', x); h += note(n ? n.text : t('mo.fail', { name: x.name }), ' err'); }); st.list.forEach(m => { const k = m.rows.okuma && m.rows.okuma.atlananlar.length; if (k) h += note(t('mo.skip', { name: m.name, n: k, r: m.rows.okuma.atlananlar[0].satir }), ' err'); }); if (st.calendar) h += note(t('mo.calendar', { p: periodLabel(L, st.list[0].name) })); else if (!st.sorted && st.list.length > 1) h += note(t('mo.order')); if (st.wrap) h += note(t('mo.wrap'), ' info');
    if (yearless()) h += `<label class="fs13">${esc(t('mo.first'))} <select id="moFirst" class="sort">${st.list.map((x, i) => [periodOf(x.name).m, `<option value="${i}"${i ? '' : ' selected'}>${esc(periodLabel(L, x.name))}</option>`]).sort((a, b) => a[0] - b[0]).map(x => x[1]).join('')}</select></label>`; if (st.gaps) h += note(t('mo.gaps'), ' info');
    if (st.busy) h += `<p role="status">${esc(t('mo.busy'))}</p>`;
    if (st.list.length < 4 && !st.busy) h += note(t('mo.few', { n: st.list.length }));
    if (S && !S.ok) h += note(t('mo.bad.' + S.blocked), ' err');
    if (S && S.ok && F) {
      const g = groups(), last = S.periods.length - 1, nn = g.new.length;
      if (F.ready) h += `<h2>${esc(t(nn ? 'mo.head' : 'mo.head0', { p: lb(last), n: fmt(L, nn) }))}</h2>`;
      h += `<p class="keyline">${esc(t('mo.sub', { m: S.measure, k: S.keyNames.join(' + '), n: fmt(L, S.items.length), a: S.periods.length }))}</p>`;
      if (S.options.length > 1) h += `<label class="fs13">${esc(t('mo.measure'))} <select id="moMeasure" class="sort">${S.options.map(o => `<option${o === S.measure ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
      S.badNums.forEach(x => { h += note(t('mo.numBad', { ...x, col: S.measure }), ' err'); });
      S.heads.forEach(x => { h += note(t('mo.headMore', x), ' info'); });
      if (S.missing.length) h += note(t('mo.missing', { names: S.missing.join(', ') }));
      F.common.forEach(c => { h += note(t(c.change > 0 ? 'mo.commonUp' : 'mo.commonDown', { p: lb(c.t), v: fmt(L, Math.abs(c.change) * 100, false, 1) }), ' info'); });
      const tags = F.ready ? TAGS.filter(k => g[k].length || k === 'new') : ['normal'];
      if (F.ready) h += `<div class="chips">${tags.map(k => `<button class="chip" type="button" data-mo="tag" data-k="${k}" aria-pressed="${st.tag === k}"><b>${fmt(L, g[k].length)}</b> ${esc(t('mo.tag.' + k))}</button>`).join('')}</div>`;
      const list = g[st.tag] || [], why = F.ready && ['normal', 'fresh', 'gone', 'unread'].includes(st.tag) ? `<p class="muted fs13">${esc(t('mo.why.' + st.tag))}</p>` : '', vals = v => v.map((x, i) => t('mo.chart', { k: lb(i), v: x == null ? '—' : fmt(L, x) })).join(' · ');
      h += why + (list.length ? `<ul class="jumps">${list.slice(0, st.limit).map(j => `<li><div><b>${esc(j.it.label)}</b>${j.it.ctx ? ` <span class="muted">${esc(j.it.ctx.length > 110 ? j.it.ctx.slice(0, 109) + '…' : j.it.ctx)}</span>` : ''}<p${j.factor ? ' class="err"' : ''}>${esc(j.t != null ? jumpText(t, L, S, j) : vals(j.it.v))}</p></div>${spark(j.it.v, j)}</li>`).join('')}</ul>` : `<p class="muted">${esc(t('mo.none'))}</p>`);
      if (list.length > st.limit) h += `<button class="btn morebtn" type="button" data-mo="more">${esc(t('mo.more', { n: fmt(L, list.length - st.limit) }))}</button>`;
      if (F.ready) h += `<div class="btns"><button class="btn" type="button" data-mo="export">${esc(t('mo.export'))}</button><span id="moMsg" class="muted fs13" role="status"></span></div>`;
    }
    box.innerHTML = h;
  }
  async function save() {
    const L = lang(), { S, F } = st.res, { buildXlsx } = await import('./export.js'), H = k => ({ v: t(k), s: 1 }), P = S.periods.map((_, i) => ({ v: lb(i), s: 1 })), tagOf = new Map(F.jumps.map(j => [j.it, j]));
    ['normal', 'fresh', 'gone', 'unread'].forEach(k => F[k].forEach(x => tagOf.set(x.it || x, { tag: k })));
    const bytes = await buildXlsx(await zip(), {
      [t('mo.x.sheet1')]: { rows: [[H('mo.x.item'), H('mo.x.name'), H('mo.x.state'), H('mo.x.when'), H('mo.x.change'), H('mo.x.usual'), ...P], ...F.jumps.map(j => [{ v: j.it.label, raw: true }, j.it.ctx, t('mo.tag.' + j.tag) + (j.factor ? ' · ' + t('mo.factor', { f: j.factor }) : ''), lb(j.t), { v: j.change * 100, pct: true }, usualText(t, L, j), ...j.it.v.map((x, i) => ({ v: x, s: i === j.t ? 2 : 0 }))])], widths: [18, 40, 28, 16, 12, 24, ...P.map(() => 14)], filter: true },
      [t('mo.x.sheet2')]: { rows: [[H('mo.x.item'), H('mo.x.name'), H('mo.x.state'), ...P], ...S.items.map(it => [{ v: it.label, raw: true }, it.ctx, t('mo.tag.' + (tagOf.get(it) || { tag: 'unread' }).tag), ...it.v])], widths: [18, 40, 22, ...P.map(() => 14)], filter: true }
    }, { pts: t('ex.pts') });
    await download(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), t('mo.x.file'));
  }
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-mo]'); if (!b) return; const a = b.dataset.mo, i = +b.dataset.i, again = s => { const x = box.querySelector(s); if (x) x.focus(); };
    if (a === 'pick') box.querySelector('#moInput').click();
    else if (a === 'reset') { st.sample = true; st.sampleLang = null; st.measure = null; st.fails = []; render(); }
    else if (a === 'up') { [st.list[i - 1], st.list[i]] = [st.list[i], st.list[i - 1]]; byUser(); run(); }
    else if (a === 'del') { reorder(st.list.filter((_, k) => k !== i)); run(); }
    else if (a === 'tag') { st.tag = b.dataset.k; st.limit = PAGE; draw(); again(`[data-k="${st.tag}"]`); }
    else if (a === 'more') { st.limit += 200; draw(); again('[data-mo=more]'); }
    else if (a === 'export') save().catch(() => { const m = box.querySelector('#moMsg'); if (m) m.textContent = t('net.export'); });
  });
  box.addEventListener('change', e => { if (e.target.id === 'moFirst') { const i = +e.target.value; st.list = [...st.list.slice(i), ...st.list.slice(0, i)]; byUser(); run(); }
    else if (e.target.id === 'moInput') { const f = [...e.target.files]; if (f.length) add(f); } else if (e.target.id === 'moMeasure') { st.measure = e.target.value; run(); } });
  /** Kip açılınca ve dil değişince: örnek o dilde kurulur, kullanıcı dosyası varsa yalnız metin yenilenir */
  function render() { if (st.sample && st.sampleLang !== lang()) { st.sampleLang = lang(); order(sampleMonths(lang())); run(); } else draw(); }
  return { render, add, dirty: () => !st.sample && st.list.length > 0, state: st };
}
