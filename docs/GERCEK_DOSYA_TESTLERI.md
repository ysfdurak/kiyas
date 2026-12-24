# Gerçek dosya testleri

22 Aralık 2026'da Kıyas ilk kez başkalarının yayımladığı gerçek dosyalarla denendi. O güne kadarki 76 test kendi ürettiğimiz
verilerle yeşildi; 11 gerçek çiftin ilk denemesinde sekizinde ya özet anlamsızdı ya da satırlar yanlış eşleşiyordu.
Dosyalar depoya konmadı (hakları sahiplerinindir); bulunan yapılar küçültülüp yeniden yazılarak `tests/gercek-dosya.test.mjs`e girdi.

## Kaynaklar

| Dosya çifti | Neden seçildi |
|---|---|
| Orman Genel Müdürlüğü ve Çölleşme ve Erozyonla Mücadele Genel Müdürlüğü, 2026 birim fiyat cetvelleri (xlsx) | İki kurumun aynı cetveli; içindekiler, sayfa başlıkları, bölüm satırları, poz numaraları |
| Aynı cetvelin ileri taşınmış hâli (2 yeni poz, 1 kalkan poz, 30 zam) | Gelecek yıl karşılaştırması; cevabı bilinen değişiklik |
| ONS hizmet üretici fiyat endeksi, art arda iki yayın (xlsx) | 161 çok uzun adlı sütun |
| JHU CSSE COVID-19 günlük raporları, 21, 22 ve 23 Mart 2020 (csv) | Sütun adları ve satır düzeyi bir günde değişti |
| CISA KEV kataloğu, iki sürüm (csv) | Uzun metinli, kimliği açık liste |
| ISO 3166 ülke kodları, iki sürüm (csv) | Baştaki sıfırlı kodlar, `\,` kaçışı |
| OWASP ASVS 4.0 ve 4.0.3 (csv) | Bütün sütun adları değişmiş |
| Türkiye COVID-19 günlük tablosu, iki sürüm (csv) | GG/AA/YYYY tarih, boş kuyruk |
| OxCGRT aşı tablosu, iki sürüm (csv, 70 MB, 205 bin satır × 225 sütun) | Uç boyut, `20220524` biçimli tarih |
| Stok ve satın alma kitabı, iki sürüm (xlsx, xlsm) | Çok sayfa, formül, POID |
| Yıllık bütçe planı, iki sürüm (xlsx) | Boş biçimlenmiş 999 satırlık sayfalar |

## Bulunanlar

| Ne oluyordu | Şimdi |
|---|---|
| Tablodan önce içindekiler sayfası olan cetvelde başlık bulunmuyor, sütunlar "#1, #2" oluyordu | Başlık ilk 300 satırda aranır; üstünde veri gibi geniş satır varsa aranmaz |
| Her sayfada yinelenen başlık ve sayfa numarası veri sayılıyordu | Atlanır ve sayısı yazılır |
| "Sıra No" anahtar seçiliyordu; araya giren bir satır altındaki bütün satırları değişti gösterirdi | Sıra numarası ancak başka anahtar yoksa kullanılır; anahtar değilse karşılaştırılmaz |
| "101.1" ile "101.10" aynı sayı okunuyordu | Adı kod/no olan noktalı sütun metin kalır |
| İngilizce ondalıklar (`-14.271`) binlik okunuyordu | "40.7672" gibi değerler yazımın kanıtı sayılır |
| `20220524` toplanıyordu ("Date toplamı 4.143.408.521.643") | Tarihtir, anahtara girebilir |
| Ülke, ilçe, zafiyet kodu sütunlarının toplamı özet cümlesi oluyordu ("FIPS toplamı…") | Kod, yıl, sıra, koordinat sütunları varsayılan ölçü olmaz |
| POID gibi bitişik adlı kimlik anahtar olamıyordu | Olur |
| Benzersiz anahtar yoksa ilk sütun seçiliyor, Hubei Gansu ile eşleşiyordu | İki dosyada bire bir eşleşen satırı en çok yapan sütun ya da çift seçilir |
| Eski `.xls` açılmıyordu | Açılır (kamu kurumları hâlâ bu biçimi yayımlıyor) |
| Toplam aynı, başka sütunlar değişmişse özet yalnız "değişmedi" diyordu | "17 satırda başka sütunlar değişti" eklenir |
| Boş ama biçimli satırı çok olan sayfa seçiliyordu; seçilmeyen sayfadaki değişiklik söylenmiyordu | Dolu satıra bakılır; değişen öteki sayfalar yazılır |
| Telefonda 80 harfli sütun adı sayfayı taşırıyordu | Taşmaz |

## Doğrulama

Beş çiftin sonucu, Kıyas'ın kodunu kullanmayan ayrı bir hesapla (pandas, openpyxl) karşılaştırıldı; değişen, eklenen ve kalkan sayıları aynı çıktı.
Bu karşılaştırma düzeltmelerin kendisinde de bir hata buldu (pozsuz satırlar boş yere "değişti" sayılıyordu).

| Çift | Değişen | Eklenen | Kalkan |
|---|---|---|---|
| COVID 22 → 23 Mart | 3.429 | 23 | 27 |
| CISA KEV | 3 | 95 | 0 |
| ISO 3166 | 117 | 0 | 0 |
| OxCGRT | 22.359 | 0 | 2.192 |
| Fiyat cetveli, ileri taşınmış | 30 | 2 | 1 |

Fiyat cetvelinde pozu olan satırlar karşılaştırıldı; kaynakta iki kez geçen 2201 pozu ayrı hesapta dışarıda bırakıldı.

## Cevabı bilinen değişiklikler: 300 gerçek iş kitabı

Enron yazışmalarından çıkarılıp herkese açılan 20.872 eski `.xls` dosyasından (SheetJS/enron_xls, CC0) rastgele 300'ü alındı. Her birinde dosya kendisiyle,
bir satırı silinmiş ve bir hücresi değişmiş hâliyle karşılaştırıldı. 287'si denenebildi (10 dosya çok küçük, 2'si boş, 1'i tablo değil), çökme olmadı.

| Dosyalar | Silinen satır doğru bulundu | Değişen hücre doğru bulundu |
|---|---|---|
| Benzersiz anahtarı olan 96 dosya | hepsinde | hepsinde |
| Benzersiz anahtarı olmayan 191 dosya, düzeltmeden önce | 133 | 108 (sayısal hücresi olan 109 dosyada) |
| Aynı 191 dosya, düzeltmeden sonra | hepsinde | hepsinde (sayısal hücresi olan 112 dosyada) |

Düzeltme: benzersiz anahtar yoksa satırlar içeriğe göre hizalanır (`alignRows`); yeri değişmiş ama içeriği aynı kalan satır da eşlenir.
Hizalama aynı gün ayrıca 606 `.xlsx` dosyasıyla (1.086 sayfa) sınandı (#35); "Totals" satırı ve bölge toplamı düzeltmeleri oradan geldi.
Açık kalan: satırların sırası karıştırılınca, serbest biçimli 2 dosyada başlık başka satırda bulunuyor. Rapor tablosu olmayan sayfalardır, düzeltilmedi.
Aynı e-postaya eklenmiş 70 çiftten yapısı tutan 36'sı gerçek sürüm çifti olarak karşılaştırıldı; çökme olmadı, ilk 16'sının özeti elle okundu.
Denemede kişisel ad geçen dosyalar vardır; hiçbiri depoya konmadı.

## Büyük sürüm değişimi (0.3.1)

Yayımlanmış yıllık dosyalar; değişen, eklenen ve kalkan sayıları pandas ile ayrı hesaplandı, aynı çıktı.

| Çift | Satır | Değişen | Eklenen | Kalkan |
|---|---|---|---|---|
| ÇEM birim fiyat cetveli 2025 → 2026 (pozlu satırlar) | 1.353 → 1.365 | 885 | 12 | 0 |
| ÇEM 2013 (`.xls`) → 2026 (pozu tek geçen satırlar) | 1.104 → 1.365 | 773 | 311 | 36 |
| HUD Fair Market Rents FY2025 → FY2026 (English) | 4.764 → 4.764 | 4.594 | 170 | 170 |
| ABD gümrük tarifesi, HTS 2026 ilk baskı → 1. revizyon (English) | 35.571 → 35.580 | 19 | 9 | 0 |

Kaynaklar: webdosya.csb.gov.tr (ÇEM), huduser.gov, usitc.gov. Dosyalar depoya konmadı.

Cevabı bilinen ağır değişimler (üreten betik Kıyas'ın kodunu kullanmaz):

| Deneme | Dosya çifti | Düzeltmeden önce doğru | Sonra |
|---|---|---|---|
| 8 gerçek tablo (3 Türkçe, 5 İngilizce): satırların %15–30'u silindi, %20'si eklendi, sayıların %85'i değişti; karışık satır ve sütun sırası, yeni yıl başlığı, metin sayı | 96 | 77 | 96 |
| Uydurma depo raporu (60 Türkçe, 60 İngilizce): iki satırlı birleşik başlık, ara toplam, dipnot, kapak sayfası, iki sütunlu anahtar, tarih ve sayı yazımı değişimi; toplam tutarlar da karşılaştırıldı | 120 | 60 | 120 |

## Sütun toplanır mı? (0.4.0)

284 gerçek iş kitabında (Enron) `measureKinds` çalıştırıldı ve hesapla bulunan sütunlar elle okundu.

- **Hesap kuralı** (A × B = C) 9 birim fiyat ya da çevrim katsayısı buldu, hepsi doğru. İkisinin adı boştu (`#14`), addan anlaşılamazdı.
- **Toplam satırı kuralı** 284 sütunun toplandığını gösterdi; çoğunun adı bir şey söylemiyordu.
- **Çıkarılan kural:** "toplam satırı boş bıraktıysa toplanmaz" denendi; "Cost", "Market Value" gibi tutarları elediği için kaldırıldı.
- Sayısal sütunların çoğunda hiçbir kanıt yok; bunlarda toplam yazılmaz, gerekirse sorulur.

ÇEM 2025 → 2026 birim fiyatında 786 artış ve %38,36 ortanca, pandas hesabıyla aynı çıktı.

## Aylar: sıçrayan kalemler (0.6.0)

**Gerçek veri:** Dünya Bankası aylık emtia fiyatları (1960–2025). Ekim 2021 – Mart 2022 dosyalarında son ayda ayçiçek yağı (+%58), kömür (+%50), nikel (+%41) ve buğday (+%32) sıçrayan çıktı; Ukrayna savaşının başladığı dönemdir.
İlk denemede kendi olağan aralığı içindeki kalemler de listeye giriyordu ("olağanı −%26, bu ay −%25"); değişimin daha önce görülen aralığın dışında olması şartı bu denemeden sonra eklendi.

**Cevabı bilinen deneme:** ÇEM cetvelindeki 795 kalemin gerçek fiyatına aylık seyir ve bir zam ayı verildi, %25–75'lik sıçramalar yerleştirildi (4 tekrar, 4/6/12 ay).

| Ay | Aylık oynama | Bulunan sıçrama | Yanlış alarm |
|---|---|---|---|
| 4 | %0,5 / %3 | 141/141 · 138/139 | %0 · %0,66 |
| 6 | %0,5 / %3 | 147/147 · 138/138 | %0 · %0,25 |
| 12 | %0,5 / %3 | 121/121 · 140/140 | %0 · %0,41 |

Toplam 826 sıçramanın 825'i bulundu, 10 katlık hataların 96'sı da işaretlendi. Bu tablo büyük sıçramalar içindir. Oynaması yüksek kalemde %10–20'lik sıçrama bilerek listeye girmez.

## Bilinen sınırlar

- 70 MB'lık, 225 sütunlu iki dosya yaklaşık 2 dakika sürer (önceki sürümde de böyleydi). Birkaç bin satırlık raporlar bir saniyenin altındadır.
- İki sürümde kod yazımı değişmişse ("1.1.1" → "V1.1.1") satırlar kendiliğinden eşleşmez; anahtar elle seçilir.
- Ay/gün/yıl biçimli ABD tarihleri (`3/22/20`) 22 Aralık 2026'dan beri tarih olarak okunur (`dateOrder`, `tests/abd-tarih.test.mjs`); gün ile ay ayırt edilemiyorsa gün önce sayılır.
