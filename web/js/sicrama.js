// Kıyas · üç ve daha çok dönem: kendi seyrinden kopan (sıçrayan) kalemler. DOM'a dokunmaz; web, MCP ve testler ortak kullanır.
// Neden sabit eşik yok: her ay %20 oynayan kalemin %25'i olağandır, her ay %3 artanın %25'i değildir. Kalem kendi geçmişiyle ölçülür.
import { sameRowText, compare, parseNumber, norm, isErr, isDash } from './core.js';

const AY = [['ocak', 'january', 'jan'], ['şubat', 'subat', 'february', 'feb'], ['mart', 'march', 'mar'], ['nisan', 'april', 'apr'], ['mayıs', 'mayis', 'may'], ['haziran', 'june', 'jun'], ['temmuz', 'july', 'jul'], ['ağustos', 'agustos', 'august', 'aug'], ['eylül', 'eylul', 'september', 'sept', 'sep'], ['ekim', 'october', 'oct'], ['kasım', 'kasim', 'november', 'nov'], ['aralık', 'aralik', 'december', 'dec']];
// "Kas", "Oca" gibi kısa adlar yalnız yanında yıl varsa ay sayılır: "ara rapor", "haz" günlük sözcüktür.
const KISA = [['oca'], ['şub', 'sub'], [], ['nis'], [], ['haz'], ['tem'], ['ağu', 'agu'], ['eyl'], ['eki'], ['kas'], ['ara']];
const AYYIL = new RegExp(`(?<!\\p{L})(${AY.flatMap((l, i) => [...l, ...KISA[i]]).sort((a, b) => b.length - a.length).join('|')})(?!\\p{L})[\\s._'’ʼ\`-]{0,3}((?:19|20)\\d{2}|\\d{2})(?!\\d|[-.]\\d)`, 'u');
// İki haneli yıl gelecek yılı geçmez: "Ocak 31", "Nisan 30" ay sonu tarihidir, 2031 değil.
const ikiHane = (x, en) => (+x >= en && 2000 + +x <= new Date().getFullYear() + 1 ? 2000 + +x : null);
/** Dosya ya da sayfa adındaki dönem: { y, m } (biri yoksa null). "Fiyat Şubat 2026.xlsx", "stok_2026-03", "03.2026", "202603", "Kasım 26", "Kas'26", "11.26", "Ocak". Yoksa null. */
export function periodOf(name) { const p = donem(name); return p && { y: p.y, m: p.m }; }
function donem(name) {
  const s = norm(name).replace(/i\u0307/g, 'i').replace(/\.(xlsx|xlsm|xls|csv|txt)$/, ''), w = s.split(/[^\p{L}]+/u), k = AYYIL.exec(s);
  let m = AY.findIndex(l => l.some(x => w.includes(x))); if (m < 0 && k) m = KISA.findIndex(l => l.includes(k[1])); m = m < 0 ? null : m + 1;
  let r = /(?<!\d)((?:19|20)\d{2})[-_. ]?(0[1-9]|1[0-2])(?!\d)/.exec(s); if (r && m == null) return { y: +r[1], m: +r[2] };
  r = /(?<!\d)(0?[1-9]|1[0-2])[-_. ]((?:19|20)\d{2})(?!\d)/.exec(s); if (r && m == null) return { y: +r[2], m: +r[1] };
  r = /(?<!\d)((?:19|20)\d{2})(?!\d)/.exec(s); if (r) return { y: +r[1], m };
  if (m != null) { const y = k && k[2].length === 2 ? ikiHane(k[2], 10) : null; return y ? { y, m, kisa: true } : { y: null, m }; }
  r = /(?<![\p{L}\d])(0[1-9]|1[0-2])[-_.](\d{2})(?![-_.]?\d)/u.exec(s); const y = r ? ikiHane(r[2], 20) : null;   // "11.26"; "26.11" gün.ay olabilir, okunmaz
  return y ? { y, m: +r[1], kisa: true } : null;
}
/**
 * Dönemleri sırala. sorted: sıra adlardan kesin çıktı (ya da wrap: yılsız aylar yıl sonunu geçiyor sayıldı).
 * Kesin değilse sorted false: calendar ise yılsız aylar takvim sırasındadır, değilse verilen sıra durur; ikisinde de kullanıcı düzeltir.
 */
export function sortPeriods(list) {
  const P = list.map(x => donem(x.name)), n = P.length, ay = l => l.map(x => x[0]), delik = l => l.some((x, i) => i && x - l[i - 1] > 1);
  if (P.some(p => !p)) return { list, sorted: false, gaps: false };
  const diz = v => P.map((p, i) => [v(p), list[i]]).sort((a, b) => a[0] - b[0]), tek = v => new Set(P.map(v)).size === n;
  const azalan = p => { const q = [...p].sort((a, b) => a.m - b.m); return q.every((x, i) => !i || (x.m - q[i - 1].m === 1 && x.y === q[i - 1].y - 1)); };
  let yilsiz = P.every(p => p.m != null && p.y == null), emin = true;
  if (P.every(p => p.y != null && p.m != null)) {
    const v = p => p.y * 12 + p.m, o = diz(v), l = ay(o);
    // Yıl iki haneliyse ve dosyalar arasında bir yıldan uzun boşluk çıkıyorsa o sayı yıl değildir ("Ocak 15", "Şubat 12": gün)
    if (P.some(p => p.kisa) && l.some((x, i) => i && x - l[i - 1] > 12)) yilsiz = true;
    // Takvimde art arda aylar ve her ay bir azalan sayı ("Ocak 26, Şubat 25, Mart 24"): yıl değil gün olabilir; ikisi de mümkün, kesin denmez
    else if (n > 2 && P.every(p => p.kisa) && azalan(P)) { yilsiz = true; emin = false; }
    else return tek(v) ? { list: o.map(x => x[1]), sorted: true, gaps: delik(l) } : { list, sorted: false, gaps: false };
  }
  if (!yilsiz) { const v = p => p.y; if (!P.every(p => p.y != null && p.m == null) || !tek(v)) return { list, sorted: false, gaps: false }; const o = diz(v); return { list: o.map(x => x[1]), sorted: true, gaps: delik(ay(o)) }; }
  if (!tek(p => p.m)) return { list, sorted: false, gaps: false };
  const o = diz(p => p.m), l = ay(o), art = P.every((p, i) => !i || (p.m - P[i - 1].m + 12) % 12 === 1);
  if (!delik(l) && n < 12 && emin) return { list: o.map(x => x[1]), sorted: true, gaps: false };
  // Kitaptaki sayfalar gibi zaten art arda ve yıl sonunu geçerek verilmişse sıra odur (Temmuz … Haziran)
  if (art && P[0].m > P[n - 1].m) return { list, sorted: true, gaps: false, wrap: true };
  // Kasım, Aralık, Ocak: takvim sırası ortada en az üç aylık delik bırakıyor, yıl sonunu geçince tek kesintisiz dizi oluyorsa sıra odur.
  // 10-11 ayda delik bir iki aydır; eksik dosya da olabilir, mali yıl da. O zaman tahmin edilmez.
  const i = l.findIndex((x, k) => k && x - l[k - 1] > 1);
  if (i > 0 && l[i] - l[i - 1] > 3 && l[0] === 1 && l[n - 1] === 12 && !delik(l.slice(0, i)) && !delik(l.slice(i))) return { list: [...o.slice(i), ...o.slice(0, i)].map(x => x[1]), sorted: true, gaps: false, wrap: true };
  return { list: o.map(x => x[1]), sorted: false, gaps: delik(l), calendar: true };
}
/** Tek kitapta dönem sayfaları ("Ocak", "Şubat"…): en az üç görünür sayfanın adında dönem varsa o sayfalar, yoksa null. */
export function periodSheets(wb) { const l = wb.sheets.filter(s => !s.hidden && periodOf(s.name)); return l.length >= 3 ? l : null; }

const med = l => { if (!l.length) return 0; const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
const CUT = Math.log(1.1), K = 4;

/**
 * Kalem × dönem tablosu. Anahtar ve izlenen sütun son iki dönemin karşılaştırmasından gelir (settings ile değiştirilebilir).
 * series: "09.2026", 9 gibi sayı okunan dönem burada anahtara girmez, yalnız iki sürüm kıyasında girer. Kayan "son 3 ay" raporunda her kalem × dönem birkaç dosyada görünür, sıçrama kaçardı (sürüm denemesi 14).
 * Dönüş: { ok, periods, key, keyNames, measure, kind, options, items: [{ key, label, v: [değer | null] }], dups, blocked }
 */
export function seriesOf(periods, settings = {}) {
  const n = periods.length, last = periods[n - 1], opt = (a, b) => ({ pctA: a.pct || [], pctB: b.pct || [], series: true });
  const R = compare(periods[n - 2].rows, last.rows, { ...(settings.measure ? { measure: settings.measure } : {}), ...(settings.kind ? { measureKind: settings.kind } : {}) }, opt(periods[n - 2], last));
  if (R.blocked || !R.key.cols.length) return { ok: false, blocked: R.blocked || 'noKey' };
  // Tek satırdan tanınan anahtar son iki dosyaya bakar; önceki aylarda aynı kodun altında başka kalem varsa ("Şirket Kodu" 100: Boru, sonra Vida) kalem tanınmamıştır
  if (R.key.reason === 'single') for (const p of periods.slice(0, n - 2)) {
    const S = compare(p.rows, last.rows, { key: undefined }, opt(p, last)), q = R.key.cols.map(c => S.map.pairs.find(x => x.b === R.map.pairs[c].b)); if (q.some(x => !x)) continue;
    const kod = (r, y) => q.map(x => (r[x[y]] == null ? '' : norm(r[x[y]]))).join('\u0001'), cols = S.map.pairs.filter(x => !q.includes(x)).map(x => [x.a, x.b]);
    if (S.A.rows.some(r => { const e = S.B.rows.find(x => kod(x, 'b') === kod(r, 'a')); return e && !sameRowText(S.A, r, S.B, e, cols); })) return { ok: false, blocked: 'noKey' };
  }
  const nums = R.map.pairs.filter((p, k) => R.B.columns[p.b].type === 'number' && !R.key.cols.includes(k)).map(p => R.B.columns[p.b].name);
  const k = R.track ? R.track.k : R.askKind != null ? R.askKind : null; if (k == null) return { ok: false, blocked: 'noMeasure' };
  const B = R.B, kb = R.key.cols.map(c => R.map.pairs[c].b), mb = R.map.pairs[k].b, sum = R.track && R.track.kind === 'sum' && R.track.why !== 'picked';
  const ctx = B.columns.map((c, i) => i).filter(i => B.columns[i].type === 'text' && B.columns[i].distinct > 1 && !kb.includes(i)).slice(0, 4);   // kalemi tanıtan sütunlar (depo, grup, ad)
  const items = new Map(); let dups = 0; const missing = [], badNums = [], heads = [];
  periods.forEach((p, t) => {
    let T = B, ki = kb, mi = mb, ci = ctx;
    if (t < n - 1) {
      const S = t === n - 2 ? R : compare(p.rows, last.rows, { key: undefined }, opt(p, last)), by = j => { const x = S.map.pairs.find(q => q.b === j); return x ? x.a : -1; };
      T = S.A; ki = kb.map(by); mi = by(mb); ci = ctx.map(by); if (mi < 0 || ki.some(x => x < 0)) { missing.push(p.name); return; }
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
  return { ok: true, periods: periods.map(p => p.name), keyNames: kb.map(i => B.columns[i].name), measure: B.columns[mb].name, kind: R.track ? R.track.kind : 'unit', options: nums, pct: !!B.columns[mb].percent, items: [...items.values()], dups: sum ? 0 : dups, missing, badNums, heads, asked: !settings.measure || [R.A, B].some(X => X.columns.some(c => norm(c.name) === norm(settings.measure))) };
}

/**
 * Sıfıra düşüş: oran hesaplanamadığı için (log 0) adım atlanır, ayrıca aranır. En son sıfır dönemini verir: { t: sıfırın ilk dönemi, once: önceki değer, ret: dönüş ya da null }.
 * Kalem ayrı ayrı üç kez sıfır görmüşse kesikli satan kalemdir, sıfır onun olağanıdır: null. Bir kez istisna olabilir; olağan demek için bu olaydan başka en az iki örnek aranır.
 * Sıfırdan farklı en az üç değer ister; yoksa olağanı bilinmez.
 */
function sifirOlayi(v) {
  const d = v.map((x, t) => [t, x]).filter(p => p[1] != null); if (d.filter(p => p[1] > 0).length < 3) return null;
  const bas = d.map((p, i) => i).filter(i => d[i][1] === 0 && (!i || d[i - 1][1] > 0)); if (!bas.length || bas.length > 2) return null;
  const i = bas[bas.length - 1]; if (!i) return null;   // yalnız baştaki sıfır: kalem sonradan başlamış
  const j = d.findIndex((p, k) => k > i && p[1] > 0); return { t: d[i][0], once: d[i - 1][0], ret: j < 0 ? null : d[j][0] };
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
    const r = raw.get(it), e = r.map((x, t) => (x == null ? null : x - common[t])), z = rep.ready ? sifirOlayi(it.v) : null;
    if (e.filter(x => x != null).length < 3 && !(z && r.some(x => x != null))) { rep.unread.push(it); return; }
    work.push({ it, r, e, z });
  });
  if (!rep.ready) { rep.normal = work.map(w => ({ it: w.it })); return rep; }
  const spread = l => { const c = med(l); return 1.4826 * med(l.map(x => Math.abs(x - c))); };
  function sifirSicramasi(it, r, e, z) {
    const o = r.filter(x => x != null), oe = e.filter(x => x != null), B = it.v[z.once], son = { it, lo: Math.exp(Math.min(...o)) - 1, hi: Math.exp(Math.max(...o)) - 1, factor: null, before: B };
    const dus = { ...son, t: z.t, change: -1, dev: -Math.log(1e6), value: 0 };
    if (z.ret == null) return { ...dus, tag: z.t === n - 1 ? 'new' : 'stay' };
    // Eski düzeyine döndüyse olay sıfırdır; bambaşka bir düzeye döndüyse (710, 0, 7.000) asıl olay odur
    const C = it.v[z.ret], fark = Math.log(C / B) - common.slice(z.once + 1, z.ret + 1).reduce((x, y) => x + y, 0) - med(oe) * (z.ret - z.once);
    if (Math.abs(fark) <= Math.max(CUT, K * Math.max(typical, spread(oe)))) return { ...dus, tag: 'back' };
    return { ...son, t: z.ret, change: C / B - 1, dev: fark, value: C, tag: z.ret === n - 1 ? 'new' : 'stay', factor: [10, 100, 1000].find(f => Math.abs(Math.abs(Math.log(C / B)) - Math.log(f)) < Math.log(1.15)) || null };
  }
  const typical = med(work.map(w => spread(w.e.filter(x => x != null))).filter(x => x > 0)) || 0;
  work.forEach(({ it, r, e, z }) => {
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
    if (z && !(hit && hit.t > (z.ret ?? n))) { rep.jumps.push(sifirSicramasi(it, r, e, z)); return; }   // sıfırdan sonra ayrı bir sıçrama varsa o yazılır
    if (!hit) { rep.normal.push({ it }); return; }
    const { t, dev, o } = hit, before = it.v[t - 1], ratio = it.v[t] / before, end = it.v[n - 1], after = common.slice(t).reduce((x, y) => x + y, 0), drift = Math.log(end / before) - after;
    const ten = [10, 100, 1000].find(f => [Math.log(ratio), dev].some(x => Math.abs(Math.abs(x) - Math.log(f)) < Math.log(1.15))) || null;   // zam ayında ortak artış çıkarılmış hâline de bakılır
    rep.jumps.push({ it, t, change: ratio - 1, dev, lo: Math.exp(Math.min(...o)) - 1, hi: Math.exp(Math.max(...o)) - 1, factor: ten, tag: t === n - 1 ? 'new' : Math.abs(drift) < 0.35 * Math.abs(dev) ? 'back' : 'stay', before, value: it.v[t] });
  });
  const rank = { new: 0, stay: 1, back: 2 };
  rep.jumps.sort((a, b) => rank[a.tag] - rank[b.tag] || Math.abs(b.dev) - Math.abs(a.dev));
  return rep;
}
