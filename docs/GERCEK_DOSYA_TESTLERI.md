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

## Bilinen sınırlar

- 70 MB'lık, 225 sütunlu iki dosya yaklaşık 2 dakika sürer (önceki sürümde de böyleydi). Birkaç bin satırlık raporlar bir saniyenin altındadır.
- İki sürümde kod yazımı değişmişse ("1.1.1" → "V1.1.1") satırlar kendiliğinden eşleşmez; anahtar elle seçilir.
- Ay/gün/yıl biçimli ABD tarihleri (`3/22/20`) metin olarak karşılaştırılır.
