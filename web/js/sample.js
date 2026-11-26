// Kıyas · örnek veri: Yıldız Ev & Yaşam depo maliyet raporu, Şubat ve Mart 2026 (sentetik)
// Gerçek bir raporda karşılaşılan durumların hepsi bilerek var: üstte rapor başlığı, altta genel toplam satırı,
// Mart'ta satır sırası karışık, "Tutar" sütununun adı "Tutar (TL)" olmuş, 3 yeni kalem, 2 kalkan kalem, 12 tutar değişikliği.
// Rastgelelik sabit tohumla üretilir: örnek her açılışta aynıdır, testler de bu örneği kullanır.

const NAMES = {
  tr: { title: 'Yıldız Ev & Yaşam · Depo Maliyet Raporu', febP: 'Dönem: Şubat 2026', marP: 'Dönem: Mart 2026', total: 'Genel Toplam',
    cols: ['Kalem No', 'Depo', 'Kategori', 'Kalem', 'Adet', 'Tutar'], amountNew: 'Tutar (TL)', fileA: 'Depo maliyet Şubat 2026.xlsx', fileB: 'Depo maliyet Mart 2026.xlsx',
    depots: ['Gebze', 'Tuzla', 'Hadımköy'],
    cats: { 'Personel': ['Vardiya ek mesai', 'Geçici işçi', 'Yemek', 'Servis', 'Eğitim'], 'Ekipman': ['Forklift kira', 'Forklift bakım', 'Akü değişimi', 'Transpalet onarım', 'El terminali'],
      'Enerji': ['Elektrik', 'Doğalgaz', 'Su'], 'Ambalaj': ['Streç film', 'Koli', 'Palet', 'Etiket', 'Bant'], 'Bina': ['Temizlik', 'Güvenlik', 'Kira', 'Sigorta', 'Haşere kontrolü'] } },
  en: { title: 'Yildiz Home & Living · Warehouse Cost Report', febP: 'Period: February 2026', marP: 'Period: March 2026', total: 'Grand Total',
    cols: ['Item No', 'Warehouse', 'Category', 'Item', 'Qty', 'Amount'], amountNew: 'Amount (TRY)', fileA: 'Warehouse cost Feb 2026.xlsx', fileB: 'Warehouse cost Mar 2026.xlsx',
    depots: ['Gebze', 'Tuzla', 'Hadimkoy'],
    cats: { 'Staff': ['Shift overtime', 'Temporary workers', 'Meals', 'Shuttle', 'Training'], 'Equipment': ['Forklift lease', 'Forklift service', 'Battery replacement', 'Pallet jack repair', 'Handheld terminal'],
      'Energy': ['Electricity', 'Natural gas', 'Water'], 'Packaging': ['Stretch film', 'Cartons', 'Pallets', 'Labels', 'Tape'], 'Building': ['Cleaning', 'Security', 'Rent', 'Insurance', 'Pest control'] } }
};

/** Sabit tohumlu sözde rastgele sayı (mulberry32). */
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function sampleNames(lang) { const N = NAMES[lang] || NAMES.tr; return { a: N.fileA, b: N.fileB }; }

/** İki dosyanın ham satırları (okuyucudan çıkmış gibi). */
export function sampleRows(lang = 'tr') {
  const N = NAMES[lang] || NAMES.tr, r = rng(2026);
  const items = []; let no = 1001;
  N.depots.forEach(dp => Object.entries(N.cats).forEach(([cat, list]) => list.forEach(it => {
    const qty = Math.round(5 + r() * 120), amount = Math.round((8000 + r() * 160000) / 10) * 10;
    items.push([`K-${no++}`, dp, cat, it, qty, amount]);
  })));
  const feb = items.map(x => [...x]);
  // Mart: 12 değişiklik, 2 kalkan, 3 yeni, sıra karışık
  const mar = items.map(x => [...x]);
  const pick = n => { const out = new Set(); while (out.size < n) out.add(Math.floor(r() * mar.length)); return [...out]; };
  pick(12).forEach(i => { mar[i][5] = Math.round(mar[i][5] * (0.8 + r() * 0.6) / 10) * 10; if (r() < 0.4) mar[i][4] = Math.round(mar[i][4] * (0.9 + r() * 0.3)); });
  const gone = pick(2).sort((a, b) => b - a); gone.forEach(i => mar.splice(i, 1));
  const ek = lang === 'en' ? ['Cold room service', 'Dock leveller repair', 'Seasonal staff'] : ['Soğuk oda bakım', 'Rampa köprüsü onarım', 'Sezonluk personel'];
  const extraCat = lang === 'en' ? ['Equipment', 'Equipment', 'Staff'] : ['Ekipman', 'Ekipman', 'Personel'];
  ek.forEach((it, k) => mar.push([`K-${no++}`, N.depots[k % N.depots.length], extraCat[k], it, Math.round(10 + r() * 40), Math.round((120000 + r() * 260000) / 10) * 10]));
  for (let i = mar.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [mar[i], mar[j]] = [mar[j], mar[i]]; }
  const sum = rows => rows.reduce((s, x) => s + x[5], 0);
  const head = (period, amountName) => [[N.title], [period], [], [...N.cols.slice(0, 5), amountName]];
  return {
    a: [...head(N.febP, N.cols[5]), ...feb, [N.total, null, null, null, null, sum(feb)]],
    b: [...head(N.marP, N.amountNew), ...mar, [N.total, null, null, null, null, sum(mar)]],
    names: { a: N.fileA, b: N.fileB }
  };
}
