// Kıyas · üç ve daha çok dönem: kendi seyrinden kopan (sıçrayan) kalemler. DOM'a dokunmaz; web, MCP ve testler ortak kullanır.
// Neden sabit eşik yok: her ay %20 oynayan kalemin %25'i olağandır, her ay %3 artanın %25'i değildir. Kalem kendi geçmişiyle ölçülür.
import { compare, parseNumber, norm, isErr, isDash } from './core.js';

const AY = [['ocak', 'january', 'jan'], ['şubat', 'subat', 'february', 'feb'], ['mart', 'march', 'mar'], ['nisan', 'april', 'apr'], ['mayıs', 'mayis', 'may'], ['haziran', 'june', 'jun'], ['temmuz', 'july', 'jul'], ['ağustos', 'agustos', 'august', 'aug'], ['eylül', 'eylul', 'september', 'sept', 'sep'], ['ekim', 'october', 'oct'], ['kasım', 'kasim', 'november', 'nov'], ['aralık', 'aralik', 'december', 'dec']];
/** Dosya ya da sayfa adındaki dönem: { y, m } (biri yoksa null). "Fiyat Şubat 2026.xlsx", "stok_2026-03", "03.2026", "202603", "Ocak". Yoksa null. */
export function periodOf(name) {
  const s = norm(name).replace(/i\u0307/g, 'i').replace(/\.(xlsx|xlsm|xls|csv|txt)$/, ''), w = s.split(/[^\p{L}]+/u);
  let m = AY.findIndex(l => l.some(x => w.includes(x))); m = m < 0 ? null : m + 1;
  let r = /(?<!\d)((?:19|20)\d{2})[-_. ]?(0[1-9]|1[0-2])(?!\d)/.exec(s); if (r && m == null) return { y: +r[1], m: +r[2] };
  r = /(?<!\d)(0?[1-9]|1[0-2])[-_. ]((?:19|20)\d{2})(?!\d)/.exec(s); if (r && m == null) return { y: +r[2], m: +r[1] };
  r = /(?<!\d)((?:19|20)\d{2})(?!\d)/.exec(s); const y = r ? +r[1] : null;
  return y == null && m == null ? null : { y, m };
}
/** Dönemleri sırala. Hepsinin dönemi okunabiliyor ve birbirinden farklıysa ona göre; değilse verilen sıra korunur (sorted: false, kullanıcı düzeltir). */
export function sortPeriods(list) {
  const P = list.map(x => periodOf(x.name)), full = P.every(p => p && p.y != null && p.m != null), onlyM = P.every(p => p && p.m != null && p.y == null), onlyY = P.every(p => p && p.y != null && p.m == null);
  const v = p => (full ? p.y * 12 + p.m : onlyM ? p.m : p.y); if (!(full || onlyM || onlyY) || new Set(P.map(v)).size !== P.length) return { list, sorted: false, gaps: false };
  const o = list.map((x, i) => [v(P[i]), x]).sort((a, b) => a[0] - b[0]);
  return { list: o.map(x => x[1]), sorted: true, gaps: o.some((x, i) => i && x[0] - o[i - 1][0] > 1) };
}
/** Tek kitapta dönem sayfaları ("Ocak", "Şubat"…): en az üç görünür sayfanın adında dönem varsa o sayfalar, yoksa null. */
export function periodSheets(wb) { const l = wb.sheets.filter(s => !s.hidden && periodOf(s.name)); return l.length >= 3 ? l : null; }

const med = l => { if (!l.length) return 0; const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
const CUT = Math.log(1.1), K = 4;

/** Sütun dönemi nasıl yazıyor: 'ay' (9), 'yılay' (09.2026), 'öteki' (2026-09, Eylül 2026, tarih); dönem değilse null. En çok 300 satıra bakılır. */
function periodForm(T, i) {
  const l = T.rows.slice(0, 300).map(r => r[i]).filter(v => v != null && String(v).trim()).map(v => String(v).trim()), pay = f => l.length > 0 && l.filter(f).length >= 0.8 * l.length;
  return pay(v => /^(0?[1-9]|1[0-2])$/.test(v)) ? 'ay' : pay(v => /^(0?[1-9]|1[0-2])[./](19|20)\d{2}$/.test(v)) ? 'yılay' : pay(v => { const p = periodOf(v); return p && (p.y != null || p.m != null); }) ? 'öteki' : null;
}
/**
 * Kalem × dönem tablosu. Anahtar ve izlenen sütun son iki dönemin karşılaştırmasından gelir (settings ile değiştirilebilir).
 * Dönüş: { ok, periods, key, keyNames, measure, kind, options, items: [{ key, label, v: [değer | null] }], dups, blocked }
 */
export function seriesOf(periods, settings = {}, noMonth = [], keyCols = null) {
  const n = periods.length, last = periods[n - 1], opt = (a, b) => ({ pctA: a.pct || [], pctB: b.pct || [], noMonth });
  const R = compare(periods[n - 2].rows, last.rows, { ...(settings.measure ? { measure: settings.measure } : {}), ...(settings.kind ? { measureKind: settings.kind } : {}), ...(keyCols ? { key: keyCols } : {}) }, opt(periods[n - 2], last));
  if (R.blocked || !R.key.cols.length) return { ok: false, blocked: R.blocked || 'noKey' };
  const nums = R.map.pairs.filter((p, k) => R.B.columns[p.b].type === 'number' && !R.key.cols.includes(k)).map(p => R.B.columns[p.b].name);
  const k = R.track ? R.track.k : R.askKind != null ? R.askKind : null; if (k == null) return { ok: false, blocked: 'noMeasure' };
  const B = R.B, kb = R.key.cols.map(c => R.map.pairs[c].b), mb = R.map.pairs[k].b, sum = R.track && R.track.kind === 'sum' && R.track.why !== 'picked';
  const ctx = B.columns.map((c, i) => i).filter(i => B.columns[i].type === 'text' && B.columns[i].distinct > 1 && !kb.includes(i)).slice(0, 4);   // kalemi tanıtan sütunlar (depo, grup, ad)
  const items = new Map(); let dups = 0; const missing = [], badNums = [], heads = [], tekrar = [], ayri = new Set();
  periods.forEach((p, t) => {
    let T = B, ki = kb, mi = mb, ci = ctx;
    if (t < n - 1) {
      const S = t === n - 2 ? R : compare(p.rows, last.rows, { key: undefined }, opt(p, last)), by = j => { const x = S.map.pairs.find(q => q.b === j); return x ? x.a : -1; };
      // "09.2026" bir ayda dönem, ötekinde sayı okunmaz: bütün dosyalarda tutmuyorsa hiçbirinde çevrilmez
      const fark = B.columns.map((c, i) => i).filter(i => by(i) >= 0 && R.map.pairs.some(q => q.b === i) && R.months.includes(B.columns[i].name) !== S.months.includes(B.columns[i].name)).map(i => B.columns[i].name); if (fark.length) { tekrar.push(...fark); return; }
      T = S.A; ki = kb.map(by); mi = by(mb); ci = ctx.map(by); if (mi < 0 || ki.some(x => x < 0)) { missing.push(p.name); return; }
      // Dönem bir dosyada 9, ötekinde 09.2026: kalem tanınmaz, ikiye bölünür ve sıçrama kaçar. Yazımlar çevrilemiyorsa dönem anahtardan çıkar, kalem dönemlerin toplamıyla izlenir
      kb.forEach((j, c) => { const f = periodForm(B, j), g = periodForm(T, ki[c]); if (!f || !g || f === g || ayri.size + 1 >= kb.length) return; const var_ = new Set(B.rows.map(r => norm(r[j]))); if (!T.rows.some(r => r[ki[c]] != null && var_.has(norm(r[ki[c]])))) ayri.add(j); });
    }
    if (T.headMore.length) heads.push({ name: p.name, x: T.headMore.map(m => m.text).join(' / ') });
    const seen = new Set(), bad = [];
    T.rows.forEach(r => {
      if (ki.every(i => r[i] == null)) return; const key = ki.map(i => norm(r[i])).join('\u0001'), x = parseNumber(r[mi], T.columns[mi].style); if (x == null) { if (r[mi] != null && String(r[mi]).trim() && !isErr(r[mi]) && !isDash(r[mi])) bad.push(String(r[mi]).trim()); return; }
      let it = items.get(key); if (!it) items.set(key, it = { key, label: ki.map(i => (r[i] == null ? '' : String(r[i]).trim())).join(' · '), ctx: '', v: new Array(n).fill(null), dup: false });
      const cx = ci.filter(i => i >= 0 && r[i] != null).map(i => String(r[i]).trim()).join(' · '); if (cx) it.ctx = cx;   // en yeni ad kalır
      if (seen.has(key)) { if (sum) it.v[t] += x; else it.dup = true; dups++; } else { it.v[t] = x; seen.add(key); }
    });
    if (bad.length) badNums.push({ name: p.name, n: bad.length, ex: bad[0] });
  });
  if (tekrar.length) return seriesOf(periods, settings, [...noMonth, ...tekrar], keyCols);
  if (ayri.size) return seriesOf(periods, settings, noMonth, R.key.cols.map(c => R.map.pairs[c]).filter(q => !ayri.has(q.b)).map(q => R.A.columns[q.a].name));
  return { ok: true, periods: periods.map(p => p.name), keyNames: kb.map(i => B.columns[i].name), measure: B.columns[mb].name, kind: R.track ? R.track.kind : 'unit', options: nums, pct: !!B.columns[mb].percent, items: [...items.values()], dups: sum ? 0 : dups, missing, badNums, heads, asked: !settings.measure || [R.A, B].some(X => X.columns.some(c => norm(c.name) === norm(settings.measure))) };
}

/**
 * Sıçrayanlar. En az 4 dönem gerekir (3 değişim); azında ready: false döner, etiket yazılmaz.
 *  1. Değişim oran olarak ölçülür (log). Her dönemin ortak hareketi (kalemlerin ortancası, en az 8 kalem) çıkarılır: zam ayında herkes artar.
 *  2. Kalemin öteki dönemleri "olağan"ıdır: ortanca ve yayılım. Az dönemde yayılım güvenilmez, bütün kalemlerin tipik yayılımıyla harmanlanır.
 *  3. Olağandan sapma yayılımın 4 katını ve %10'u geçer, kalem daha önce böyle bir değişim görmemişse sıçramadır. Hemen ardından geri dönüş, olağan hesabına katılmaz.
 * Etiket: new (son dönemde), back (geri döndü), stay (yeni seviyede kaldı). factor: 10/100/1000 kat, büyük olasılıkla virgül hatası.
 */
export function findJumps(S) {
  const n = S.periods.length, all = S.items, common = new Array(n).fill(0), rep = { ready: n >= 4, jumps: [], normal: [], fresh: [], gone: [], unread: [], common: [] };
  const step = (v, t) => (v[t] != null && v[t - 1] != null && v[t] > 0 && v[t - 1] > 0 ? Math.log(v[t] / v[t - 1]) : null);
  const raw = new Map(all.map(it => [it, Array.from({ length: n }, (_, t) => (t ? step(it.v, t) : null))]));
  for (let t = 1; t < n; t++) { const l = all.filter(it => !it.dup).map(it => raw.get(it)[t]).filter(x => x != null); if (l.length >= 8) common[t] = med(l); }
  for (let t = 1; t < n; t++) { const o = common.filter((x, i) => i && i !== t), base = med(o); if (Math.abs(common[t]) >= Math.log(1.05) && Math.abs(common[t] - base) > 3 * Math.max(0.01, med(o.map(x => Math.abs(x - base))))) rep.common.push({ t, change: Math.exp(common[t]) - 1 }); }
  const work = [];
  all.forEach(it => {
    const have = it.v.filter(x => x != null).length;
    if (it.dup || it.v.some(x => x != null && x < 0)) { rep.unread.push(it); return; }
    if (it.v[n - 1] == null) { rep.gone.push(it); return; }
    if (have < Math.min(n, 4)) { rep.fresh.push(it); return; }
    const r = raw.get(it), e = r.map((x, t) => (x == null ? null : x - common[t])); if (e.filter(x => x != null).length < 3) { rep.unread.push(it); return; }
    work.push({ it, r, e });
  });
  if (!rep.ready) { rep.normal = work.map(w => ({ it: w.it })); return rep; }
  const spread = l => { const c = med(l); return 1.4826 * med(l.map(x => Math.abs(x - c))); };
  const typical = med(work.map(w => spread(w.e.filter(x => x != null))).filter(x => x > 0)) || 0;
  work.forEach(({ it, r, e }) => {
    let hit = null;
    for (let t = n - 1; t >= 1; t--) {
      if (e[t] == null) continue;
      // geri dönüş çifti: +%50 ardından −%33 aynı olaydır; ne öteki adımın olağanı ne de ayrı bir sıçrama
      const pair = [t - 1, t + 1].filter(q => e[q] != null && e[q] * e[t] < 0 && Math.abs(e[q] + e[t]) < 0.35 * Math.abs(e[t]));
      const o = e.filter((x, q) => q && q !== t && x != null && !pair.includes(q)); if (o.length < 1) continue;
      const c = med(o), s = spread(o), df = o.length, sp = Math.sqrt((df * s * s + 3 * typical * typical) / (df + 3)), dev = e[t] - c;
      if (Math.abs(dev) <= Math.max(CUT, K * sp)) continue;
      // Değişimin kendisi de %10'u geçmeli ve kalemin daha önce gördüğü aralığın dışında olmalı: "olağanı −%26, bu ay −%25" sıçrama değildir
      const seen = r.filter((x, q) => q && q !== t && x != null && !pair.includes(q)); if (Math.abs(r[t]) < CUT || (r[t] > 0 ? r[t] <= Math.max(...seen) : r[t] >= Math.min(...seen))) continue;
      if (hit && pair.includes(hit.t)) { hit = { t, dev, o: r.filter((x, q) => q && x != null && q !== t && q !== hit.t) }; continue; }   // asıl olay ilk adımdır
      if (!hit) hit = { t, dev, o: r.filter((x, q) => q && x != null && q !== t && !pair.includes(q)) };
    }
    if (!hit) { rep.normal.push({ it }); return; }
    const { t, dev, o } = hit, before = it.v[t - 1], ratio = it.v[t] / before, end = it.v[n - 1], after = common.slice(t).reduce((x, y) => x + y, 0), drift = Math.log(end / before) - after;
    const ten = [10, 100, 1000].find(f => [Math.log(ratio), dev].some(x => Math.abs(Math.abs(x) - Math.log(f)) < Math.log(1.15))) || null;   // zam ayında ortak artış çıkarılmış hâline de bakılır
    rep.jumps.push({ it, t, change: ratio - 1, dev, lo: Math.exp(Math.min(...o)) - 1, hi: Math.exp(Math.max(...o)) - 1, factor: ten, tag: t === n - 1 ? 'new' : Math.abs(drift) < 0.35 * Math.abs(dev) ? 'back' : 'stay', before, value: it.v[t] });
  });
  const rank = { new: 0, stay: 1, back: 2 };
  rep.jumps.sort((a, b) => rank[a.tag] - rank[b.tag] || Math.abs(b.dev) - Math.abs(a.dev));
  return rep;
}
