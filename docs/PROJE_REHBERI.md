# Kıyas · Proje rehberi

Bu belge, projeyi anlatabilmen ve sorulara cevap verebilmen için yazıldı. Kod okumadan da takip edilebilir; kod parçaları yalnızca "nerede" sorusunu yanıtlamak için var. Ortak altyapı (GitHub, Cloudflare, lisans, güvenlik temeli) için ysfdurak.com deposundaki belgelere bak.

## 1. Bir bakışta

| | |
|---|---|
| Ne | Aynı raporun iki sürümünü anahtara göre karşılaştıran, toplam farkını kaynaklarına bölen tarayıcı aracı + yerel MCP sunucusu |
| Kimin için | Her ay aynı raporu kontrol eden analist, kontrolör, operasyon yöneticisi |
| Canlı | kiyas.ysfdurak.com **[depo ve alan adı açılınca]** |
| Depo | ysfdurak/kiyas **[açılacak]** |
| Durum | 0.1.0, yayından önce; 1. aşama projesi (sunucu, API, hesap yok) |

## 2. Sorun ve kararlar

Sorun: "Toplam neden geçen haftaki rapordan farklı?" sorusu her ay elle cevaplanıyor. Excel'de XLOOKUP ya da Power Query ile kurulabilir ama her seferinde yeniden; Microsoft'un Spreadsheet Compare aracı konuma göre karşılaştırır ve yalnız kurumsal Microsoft 365'te var.

| Karar | Neden | Elenen |
|---|---|---|
| Hücre hücre değil anahtara göre | Satır sırası değişince ya da araya satır girince konuma göre karşılaştırma her şeyi "değişti" gösterir | Konuma göre fark |
| Anahtarı araç önerir, kullanıcı düzeltir | Kullanıcı çoğu zaman hangi sütunun benzersiz olduğunu bilmez; öneri nedeniyle birlikte yazılır | Kullanıcıdan anahtar istemek |
| Sayısal sütun anahtara girmez (adı kod/no/id değilse) | "Kod + Tutar" benzersizdir ama tutarı değişen satır "silindi + eklendi" görünür. Bu hatayı test buldu | Yalnız benzersizliğe bakmak |
| Köprü üç parçaya böler ve her zaman kapanır | Yöneticinin sorusu "fark nereden geldi?"; kapanmayan köprüye güvenilmez. 1000 rastgele çiftte özellik testiyle doğrulandı | Yalnız satır listesi |
| Varsayılan ölçü birim fiyat/oran olamaz | Birim maliyetlerin toplamı anlamsız; ilk denemede araç "Birim Maliyet" toplamını izliyordu (alan uzmanı gözüyle bulundu) | İlk sayısal sütun |
| Kendi xlsx okuyucumuz | npm'deki SheetJS (0.18.5) bilinen açıklar taşıyor, düzeltilmiş sürüm npm'de yok; yalnız değer okumak için ~200 satır yetiyor | SheetJS, ExcelJS |
| Kendi xlsx yazıcımız, metin hücresi | Renkli hücre için SheetJS CE yetmiyor, ExcelJS ağır. Metinleri inlineStr yazmak formül enjeksiyonunu kökten engelliyor | Dış kütüphane |
| Karşılaştırma Web Worker'da | 100 bin × 20 hücrede 2,9 sn; ana iş parçacığında sayfa donardı | Ana iş parçacığı |
| Baştaki sıfırlı anahtar varsayılan olarak ayrı ("001" ≠ "1", denetim GH-019); **ayar eklendi (14 Ara 2026):** "Anahtarda baştaki sıfırları yok say", varsayılan kapalı, uyarı kartından tek tıkla açılır | Sicil ve ürün kodlarında "001" ile "1" iki ayrı kayıt olabilir; ERP dökümlerinde ise aynı kalemin kodu sıfırını kaybedebilir. Varsayılan güvenli taraf, ihtiyaç olunca bir tık | Her zaman eşleştirmek (sicil karışır), yalnız uyarı (kaynak dosyayı düzeltmek gerekir) |
| Eski .xls okunmaz | Ayrı bir ikili biçim (BIFF); "xlsx olarak kaydet" uyarısı yeterli | BIFF okuyucu |

## 3. Mimari ve veri akışı

```
dosya (xlsx/csv) ─► read.js ─► ham satırlar ──┐
                                               ▼
                    core.js:  toTable (başlık, toplam satırı, sütun profili)
                              mapColumns (ad + değer benzerliği)
                              guessKey (en kısa benzersiz kombinasyon)
                              diffTables (eklendi / kalktı / değişti)
                              bridge (kapanan köprü, boyuta göre)
                                               │
        ┌──────────────────────────────────────┼─────────────────────────┐
        ▼                                      ▼                         ▼
  worker.js → app.js (web)          export.js (farklar Excel'i)     mcp/server.mjs
```

## 4. Kod turu

- **`read.js`:** xlsx bir zip; içinden `workbook.xml` (sayfalar), `sharedStrings.xml` (metinler), `styles.xml` (hangi stil tarih) ve sayfa XML'i okunur. Hücre türü `t="s"` ise metin paylaşılan listeden gelir; stil tarih biçimiyse sayı Excel seri tarihinden ISO tarihe çevrilir (1900 ve 1904 sistemi). CSV'de ayırıcı, ilk 30 satırda her satırda aynı sayıda geçen adaydan; kodlama geçerli UTF-8 değilse Windows-1254.
- **`core.js` → `toTable`:** Başlık satırı, ilk 30 satırda en geniş satırın en az %60'ı kadar dolu, çoğu metin ve altında veri olan ilk satır. "Toplam/Genel Toplam/Total" ile başlayan satır kıyasa girmez. Her sütunun türü (sayı/tarih/metin), sayı biçimi (TR/EN), boşluk oranı ve benzersizliği çıkarılır.
- **`mapColumns`:** Önce aynı ad; kalanlarda `0,5 × ad benzerliği + 0,5 × değer benzerliği` (metinde ortak değer oranı, sayıda toplam yakınlığı) ≥ 0,6 ise öneri.
- **`guessKey`:** Önce tek başına benzersiz sütunlar (adı kod/no/id olan öne), yoksa en umut verici 12 sütunun ikilileri, yoksa 8'inin üçlüleri. Bulunamazsa en benzersiz sütun seçilir ve "benzersiz değil" uyarısı verilir; yinelenenler (ve anahtar yoksa bütün satırlar) içeriğe ve sıraya göre hizalanır (`alignRows`): araya giren tek satır, altındakileri "değişti" göstermez.
- **Gerçek dosyalardan sonra (0.3.0):** 1, 2, 3 diye giden sıra numarası anahtar olmaz (araya satır girince kayar). Benzersiz anahtar yoksa iki dosyada bire bir eşleşen satırı en çok yapan sütun ya da çift seçilir. Aynı anahtarlı satırlar içerikle hizalanır; yeri değişmiş ama içeriği aynı kalan satır da eşlenir. Neden ve ölçümler: [GERCEK_DOSYA_TESTLERI.md](GERCEK_DOSYA_TESTLERI.md).
- **`measureKinds`:** Sütun toplanır mı? Kanıt sırası: hesap (A × B = C), dosyanın toplam satırı, ad. Hesap ile toplam satırı çelişirse ya da kanıt yoksa tahmin yazılmaz, kullanıcıya sorulur. **Neden "artış kötü" ayarı yok?** Aynı artış satın almacı için kötü, satıcı için iyidir; dosyadan anlaşılamaz. Renkler bu yüzden mavi ve turuncu.
- **`rowFilter`:** Yalnız listeyi daraltır, özet ve köprü hep tüm dosyayı anlatır: süzülmüş sayı gerçek toplam sanılmasın. Tutar ve % birlikte verilir; yalnız % küçük kalemi (2 → 3 lira), yalnız tutar büyük kalemin olağan oynamasını öne çıkarır.
- **`priceVolume`:** Miktar etkisi = (yeni − eski miktar) × eski fiyat; fiyat etkisi = (yeni − eski fiyat) × yeni miktar. Bu seçimle ikisinin toplamı tam olarak yeni − eski çarpımdır; ortak etki fiyata yazılır. Tutar elle düzeltilmişse kalan ayrı söylenir.
- **`sheetPairs`, `sheetRow`:** Bütün sayfalar. Karşılaştırılamayan sayfa "aynı" diye yazılmaz.
- **`formulaLoss`:** Okuyucu formüllü hücrelerin yerini tutar (`fx`). Formüllerin %90'ı gittiyse dosya değer olarak kaydedilmiştir, tek not yazılır.
- **`sicrama.js` (aylar):** Kalem kendi geçmişiyle ölçülür, sabit eşik yoktur. (1) Değişim log oran: +%50 ile −%33 aynı büyüklüktedir. (2) Her ayın ortancası (ortak hareket) çıkarılır: zam ayında herkes artar. (3) Öteki ayların ortancası ve yayılımı kalemin olağanıdır; ortalama değil ortanca, çünkü tek sıçrama ortalamayı kendine çeker ve kendini gizler. (4) Az ayda yayılım güvenilmez, bütün kalemlerin tipik yayılımıyla harmanlanır. (5) Sıçrayıp dönmek tek olaydır. **Neden 4 ay:** 3 ayda iki değişim olur, birine bakıp ötekine "olağan dışı" denemez.
- **`aylar.js`:** Ekranı; ilk açılışta yüklenmez, kip seçilince gelir.
- **`bridge`:** `eklenen = Σ yeni(eklenen satırlar)`, `kalkan = Σ eski(kalkan satırlar)`, `değişen = Σ (yeni − eski)` tüm eşleşen satırlarda. Bu tanımla `eski + eklenen + değişen − kalkan = yeni` cebirsel olarak hep doğrudur.
- **`export.js`:** OOXML parçaları elle üretilir; 7 hücre stili (başlık, sarı değişen, mavi yeni, turuncu kalkan…) ve bunların iki sayı biçimli kopyası (7-13: `#,##0`, 14-20: `#,##0.0###`), toplam 21 stil. Metin her zaman `t="inlineStr"`.
  - **Neden binlik biçim stilde, değerde değil?** Hücreye `1.250.000` metni yazsaydık Excel onu sayı saymaz, toplanamazdı. Değer saf sayı kalır (`<v>1250000</v>`), görünüm stilden gelir. `#,##0` içindeki virgül "binlik ayraç" demektir; gerçek işaret Excel'in dil ayarından gelir (Türkçe Excel'de nokta).
  - **Anahtar sütunlar neden biçimsiz?** Kod ya da yıl sütunu (`2024001`, `2024`) binlik ayraçla `2.024.001` olur ve yanlış okunur. Hücre nesnesindeki `raw: true` bayrağı bunu engeller.

## 5. Testler (örneklem)

| Adım | Beklenen | Gözlenen | Durum |
|---|---|---|---|
| `npm test` | Hepsi geçer | 14/14 | ✓ |
| Satır sırası karışık aynı tablo | Fark yok | Fark yok | ✓ |
| Araya satır | Yalnız o satır eklendi | Öyle | ✓ |
| Köprü (1000 rastgele çift, boyut dağılımı dahil) | Her zaman kapanır | Kapandı | ✓ |
| Gerçekçi Excel çifti (birleştirilmiş başlık, metin olarak TR sayı, tarih, yeniden adlandırılmış sütun, karışık sıra) | Doğru sayfa, başlık, eşleşme, anahtar (Ürün Kodu + Depo), 2 değişiklik | Öyle | ✓ |
| Ayarı kaydet, yeni sayfada yükle | Aynı sonuç | Aynı | ✓ |
| Farklar Excel'i LibreOffice'te | Açılır; `=HYPERLINK`, `+5-3`, `@SUM` metin kalır | Öyle | ✓ |
| 100 bin × 20 | < 5 sn, sayfa donmaz | 2,9 sn, Worker'da | ✓ |
| Telefon 390 px, İngilizce, konsol hatası | Taşma yok, hata yok | Öyle | ✓ |
| Windows'ta gerçek iki Excel ve Excel'de farklar dosyasını açma | Onar uyarısı yok | Açıldı, onar uyarısı yok; sayılar binlik ayraçsızdı → 0.1.1'de düzeltildi | ✓ |
| Binlik biçim testi (`npm test`) | Tutar `#,##0`, kod biçimsiz, geri okunur | Öyle (14/14) | ✓ |
| Canlı adres ve güvenlik başlıkları | — | **[yayından sonra]** | — |

## 6. Kullanıcı gözüyle

- **İlk gelen:** Asıl cevap (özet cümlesi) bilgi kutularının altında kalıyordu; bilgi kutuları özetin altına alındı.
- **Alan uzmanı:** Varsayılan ölçü "Birim Maliyet" toplamıydı; birim fiyat ve oran sütunları varsayılan olamaz hâle getirildi (kullanıcı yine elle seçebilir).
- **Tasarımcı (telefon):** Şelale yazıları 7 piksele düşüyordu; şelale yatay kaydırılır, en küçük genişliği sabit.
- **Henüz açık:** Telefonda özet ilk ekranın altında kalıyor (üstte iki dosya alanı var). Örnekle gelen ziyaretçi için özetin üstte görünmesi düşünülebilir.

## 7. Bilinen sınırlar ve sonraki adımlar

- Formül ve biçim karşılaştırılmaz (değerler karşılaştırılır).
- Eski .xls okunmaz; şifreli dosya açılmaz.
- Üç ve daha fazla sürüm, zaman serisi V2.
- Depo, Cloudflare bağlantısı, site proje sayfası, Rota kaydı ve haftalık güvenlik taramasına ekleme **[depo açılınca]**.

## 8. Mülakat soruları

**"Neden hücre hücre karşılaştırmadın?"** Raporlarda satır sırası değişir, araya satır girer. Konuma göre karşılaştırma o noktadan sonraki her satırı "değişti" gösterir. Anahtara göre eşleştirince yalnız gerçekten değişen satır çıkar.

**"Anahtarı nasıl tahmin ediyorsun?"** Her sütunun iki dosyadaki benzersizlik oranına bakıyorum; tek sütun yetmezse en umut verici ikili ve üçlü kombinasyonları deniyorum. Sayısal değer sütunlarını aday yapmıyorum, çünkü tutar anahtara girerse tutarı değişen satır "silindi ve eklendi" görünür; bunu bir test yakaladı.

**"Köprünün kapandığından nasıl eminsin?"** Değişen kısmı yalnız değişen satırlar üzerinden değil, eşleşen tüm satırlar üzerinden (yeni − eski) hesaplıyorum; böylece eşitlik cebirsel olarak doğru. Bunu 1000 rastgele dosya çiftiyle bir özellik testinde doğruluyorum.

**"Neden kendi xlsx okuyucunu yazdın?"** npm'deki SheetJS sürümü bilinen güvenlik açıkları taşıyor ve düzeltilmiş sürüm npm'de yok. Yalnız değer okumam gerekiyordu; paylaşılan metinler, satır içi metin, tarih stili ve 1904 sistemi için ~200 satır yetti ve testle doğrulandı.

**"Excel'e yazarken formül enjeksiyonunu nasıl önledin?"** Metinleri satır içi metin hücresi olarak yazıyorum; Excel ve LibreOffice bunları formül olarak değerlendirmez. `=HYPERLINK(...)` içeren bir dosyayla LibreOffice'te denedim; değer metin kaldı.

## 9. Kendini test et

<details><summary>1. "Kod + Tutar" iki dosyada da benzersiz. Neden anahtar olmamalı?</summary>Tutar değişirse anahtar değişir; satır eşleşemez ve "kalktı + eklendi" görünür. Değişikliği "değişti" olarak görmek için anahtar değişmeyen sütunlardan oluşmalı.</details>

<details><summary>2. Köprüde "değişen" neden yalnız değişen satırlardan değil, eşleşen tüm satırlardan hesaplanıyor?</summary>Tolerans altındaki küçük farklar "aynı" sayılsa bile toplamı etkiler. Tüm eşleşen satırları alınca köprü kuruşu kuruşuna kapanır.</details>

<details><summary>3. CSV'de "1.234" sayısı Türkçe mi İngilizce mi okunur?</summary>Sütunun tüm değerlerine bakılır: TR kalıbıyla mı EN kalıbıyla mı daha çok değer okunuyorsa o seçilir; eşitlikte TR.</details>

<details><summary>4. Yüzde sütununda tolerans 0,5 neden 0,5 puan, 0,5 (yani 50 puan) değil?</summary>Değerler oran olarak (0,15) saklanır ama ekranda %15 görünür; kullanıcı toleransı gördüğü birimde yazar. Oran olarak uygulansa 0,5 bütün yüzde değişikliklerini yutardı. `colTol` yüzde sütununda toleransı 100'e böler.</details>

<details><summary>5. Köprüde artış ve azalış neden ayrı çubuk değil?</summary>Kullanıcı kararı (K61 → B): grafik sade kalsın, telefonda daha çok kaymasın. Net tutar çubukta, brüt hareket çubuğun altında ve özet cümlesinde; bir depoda +50.000, ötekinde −50.000 olduğunda çubuk 0 gösterse de iki rakam görünür.</details>

## 10. Elle yapılacak alıştırma

1. `web/js/core.js` içinde `toTable` fonksiyonundaki toplam satırı kalıbına (`totalRe`) "Ara Toplam" ekle.
2. `tests/core.test.mjs`'e ilk sütunu "Ara Toplam" olan bir satırın kıyasa girmediğini sınayan bir test yaz.
3. `cd mcp && npm test`.

**5 dakikalık demo:** Örnekle aç → özet cümlesini oku → şelalede yeni satırların payını göster → ayarda "Tutar → Tutar (TL)" eşleşmesini göster → boyut olarak Depo seç → farklar Excel'ini indirip sarı hücreleri göster → ayarı kaydet, "gelecek ay iki dosya bırakmak yeter" de.

## 11. Değişiklik günlüğü

- **22 Aralık 2026 · ortak çatı:** Metin katlama ve tarih ortak çatıdan gelir. İndirilen raporun ve MCP çıktısının tarihi cihazın günüdür (önce UTC günüydü).

- **22 Aralık 2026 · ortak içe aktarma paketi:** CSV okuma (kodlama, ayraç, tırnak) `web/js/ice-aktarma.js`'e geçti (kaynağı `ysfdurak.com/sablonlar/ice-aktarma`; kopya elle değişmez). Düzelen: tek sütunda "1,5" iki sütuna bölünüyordu, `sep=;` satırı veri sayılıyordu. .xlsx okuyucu projede kaldı. `tests/ortak-ice-aktarma.test.mjs`.

- **14 Aralık 2026 · kullanıcı kararları (2. tur):** K58 "15%" = 0,15 (Excel %15 biçimiyle eşit), yüzde sütununda fark "+3 puan" ve tolerans puan olarak; K61 köprüde artış/azalış ayrı yazılır, özet iki parça, Excel Özet iki satır. Ders: aynı değeri iki kaynak (CSV metni, Excel biçimi) farklı ölçekte veriyordu; okuyucu biçim bilgisini (`sheet.pct`) çekirdeğe taşır, gösterim tek fonksiyondan (`cellChange`) ekran ve MCP'ye gider. Koruma: `tests/tarama-bulgulari.test.mjs` (K58, K61), `tests/mcp.test.mjs`, `tests/arayuz_test.py` (390 px dahil).

- **14 Aralık 2026 · çok gözlü inceleme:** İki bağımsız inceleyicinin 72 kümesinden ciddi olanlar düzeltildi (ortak sütun yokken durma, okunamayan/boş dosya, ara toplam, tek tolerans kuralı, ayar doğrulama, anahtarsız eşleme, bağlam sütunları, köprü ekseni). Ders: aynı sayı (değişen satır) dört yerde (çip, cümle, köprü, Excel) ayrı hesaplanıyordu; artık köprü ve liste `numSame` ile aynı kuralı kullanır. Koruma: `tests/tarama-bulgulari.test.mjs`, `tests/i18n.test.mjs`, `tests/arayuz_test.py` (CI).

- **28 Kasım 2026 · 0.1.1:** Farklar Excel'inde binlik ayraç (Windows Excel testindeki bulgu); anahtar sütunlar biçimsiz; yeni test.

- **26 Kasım 2026 · 0.1.0:** Okuyucu, çekirdek, arayüz, farklar Excel'i, ayar kaydet/yükle, Worker, MCP (3 araç), testler; kullanıcı gözüyle ilk düzeltmeler.
