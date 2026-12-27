# Sürüm notları

## Sıradaki sürüm (yayımlanmadı)

- **Kod sütununda "1E3" artık 1000 sayılmıyor.** Çoğu rakam olan anahtar sütununda "1E3" ile "1000" (ya da "5E2" ile "500") aynı satır sanılıyor, iki ayrı ürün tek satıra iniyordu. Anahtar ve adı kod/no/id olan sütunlar metin olarak karşılaştırılır; üslü yazım ve işaret hiçbir zaman eşlenmez.
- **Anahtarda aynı sayılan yazım farkı gösterilir.** Baştaki ve sondaki boşluk, 123 ile 123,0 gibi farklarla eşlenen satırların sayısı ve örnekleri notta yazar. Anahtar kendiliğinden birden çok sütuna genişlediyse hangi sütunun neden yetmediği söylenir.
- **Daha çok tarih yazımı.** `01.01.26`, `11-01-2026`, `2026/01/11`, `1 Ocak 2026`, `11 Oca 2026`, `11-Jan-26` ve Excel seri numarası artık tarih olarak okunur; eskiden bütün satırlar "değişti" çıkıyordu. Tam liste ve iki haneli yıl kuralı (00-69 → 20xx, 70-99 → 19xx) README'de.
- **Tanınmayan tarih sessiz kalmaz.** Bir dosyada tarih olup öbüründe tanınmayan sütun "tarih olarak tanınmadı, metin olarak karşılaştırıldı" diye bildirilir; aynı sütunda gün-ay ve ay-gün sırası karışıksa (13.01.2026 ile 01.13.2026) tahmin edilmez, söylenir.
- **Raf adresi, sürüm, lot no tarih sanılmaz.** `05-03-02` gibi kod da olabilen yazım yalnız sütunun adı tarih diyorsa ya da öbür dosyada aynı sütun kesin tarihse tarih sayılır; kuşkuda metin kalır ve her değişiklik görünür. Takvimde olmayan gün (`30.02.2026`) tarih değildir.
- **Yalnız yazımda ayrışan kod söylenir.** `1 013` ile `1013` eşleşir ve notta yazar; `1.013E3`, `+1013`, `1013 TL` ayrı kod sayılır, ama farkın yalnız yazımda olduğu bildirilir.
- **Bozuk CSV satırı sessizce okunmaz.** Alan sayısı başlıkla tutmayan satır alınmaz; sayısı, satır numarası ve toplamların eksik olduğu yazar, öbür dosyadaki karşılığı "kalkan" sayılmaz. Kapanmayan tırnakta "tablo bulunamadı" yerine gerçek neden ve satır numarası görünür.
- **Kalemli siparişte doğru anahtar.** "Sipariş No + Kalem" (Satır, Sıra, Poz, Line) kendiliğinden bulunur; önceden "Sipariş No + Durum" seçilebiliyor, durumu değişen satır "kalktı ve eklendi" görünüyordu. Birden çok birleşim satırları ayırıyorsa değeri iki dosyada aynı kalan seçilir. Elle seçilen anahtar değişmez. "Satınalma blg.", "Teslimat", "SAS" gibi adında "no" geçmeyen belge sütunları da tanınır; durum, son hareket ve zaman damgası başka ayırıcı varken anahtar olmaz; dört sütunlu anahtar (Depo + Lokasyon + SKU + Lot) bulunur.
- **Anahtar seçimi sessiz değil.** Sonucun üstünde satırların hangi sütunlarla eşleştirildiği ve "Değiştir" düğmesi var; ikinci bir belge/kod birleşimi satırları başka eşliyorsa kaç satır olduğu aynı satırda yazar (ekran, Excel, MCP). Elle seçilen anahtar aynı başlıklı raporlar için hatırlanır.
- **Belge + kalem birlikte anahtardır**, belge o ay tek başına benzersiz olsa bile (Teslimat + Klm.). Satır başına yeniden verilen belge no solda dursa da anahtar olmaz. SAP çizgili listedeki "-----" satırları kayıt sayılmaz.
- **Sürüm numarası ve sondaki eksi.** Sürüm sütununda 1.1 ile 1.10 ayrı değerdir. SAP'nin `1.234,56-` yazımı ve Unicode eksi negatif okunur.
- **Adı tarih demeyen sütun.** `27.01.26` ile `2026/01/27` aynı günlerse tarih sayılır; değilse metin kaldığı söylenir.
- **Bozuk harfli dosya söylenir** ("AÄŸrÄ±", doğrusu "Ağrı"). "Sonu eksik satırlar" iki dosyada da varsa tek satırda, sayılarıyla yazar.
- **English.** Key and code columns are compared as text, so "1E3" no longer equals "1000"; key spellings that are treated as equal and automatically widened keys are shown in a note. More date formats are read (two-digit years with dots, dashes, month names, Excel serial numbers), and a column that is a date in one file but not recognised in the other is reported instead of silently showing every row as changed. Shelf addresses, versions and lot numbers such as 05-03-02 are no longer read as dates. CSV rows whose number of fields does not match the header are left out and reported, and an unreadable file shows the real reason. Order lines are matched by "Order No + Line" instead of a status column that can change. Version 1.1 and 1.10 differ, a trailing minus (1,234.56-) is read as negative, and garbled letters are reported.

## 0.6.2 · 24 Aralık 2026

- **Büyük dosyada bekleme belli.** Yeni dosya karşılaştırılırken önceki dosyaların sonucu ekranda durmaz; yerine "599.942 satır karşılaştırılıyor…" yazısı ve **Vazgeç** düğmesi gelir. Ayar değişikliğinden vazgeçersen önceki sonuç ve ayar geri gelir; yeni dosyadan vazgeçersen "Karşılaştır" ile yeniden başlatırsın.
- **Yarıda kalan hesap ortaya çıkmaz.** Hesap sürerken seçilen dosya okunamazsa eski hesabın sonucu sonradan ekrana gelmez.
- **Daha hızlı.** 300.000 satırlık iki dosyada harcanan işlemci süresi yaklaşık %40 azaldı: sütunlar bir kez gezilir, aynı değer yeniden okunmaz.
- **English.** While large files are being compared, the previous result is hidden and Kıyas shows how many rows it is comparing, with a Cancel button. Comparing two 300,000-row files takes about 40% less processor time.

## 0.6.1 · 23 Aralık 2026

- **Başlıksız liste.** İlk satır başlık sanılıp kıyas dışı kalıyordu; tek fark oradaysa "iki sürüm aynı" yazıyordu. Artık ilk satır da kıyasa girer ve başlık olmadığı söylenir.
- **#YOK ve #BAŞV! hücreleri.** Boş sayılıp "Tutar azaldı" deniyordu. Artık özet "Kesin değil" diye başlar ve hangi satırlarda hata olduğu yazar.
- **Depo-gün tablosu.** Gün, ay, yıl, hafta ve vardiya sütunu satırı tanımak için kullanılır; anahtar satırları ayıramıyorsa özet bunu baştan söyler.
- **.xls adlı web sayfası.** ERP programlarının verdiği bu dosyalar artık tablo olarak okunur. Tablo yoksa ne yapılacağı yazılır.
- **Birleştirilmiş hücre.** Depo adı yalnız ilk satırda duran raporda ad alttaki satırlara da yazılır; depoya göre dağılım çalışır.
- **English.** Lists without a header keep their first row, error cells are reported instead of read as blank, day and month columns can identify rows, HTML files named .xls are read, and vertically merged cells are filled down.

## 0.6.0 · 23 Aralık 2026

- **Aylar: ne sıçradı?** Aynı raporun 4 ve daha çok ayını ekle; Kıyas her kalemi kendi geçmişiyle karşılaştırır ve seyrinden kopanları gösterir. Her ay %3 artan kalem listeye girmez, birden %25 artan girer; her ay zaten %20 oynayan kalem de girmez.
  - Son ayda sıçrayan, sıçrayıp orada kalan ve geri dönen ayrı yazılır. 10 ya da 100 katlık fark virgül hatası olabilir diye uyarılır.
  - Zam ayında herkes birlikte artar: ortak artış bir cümleyle söylenir, listede ondan fazla sıçrayanlar kalır.
  - Dosyalar adındaki aya göre sıralanır; ay sayfaları olan tek kitap da olur. Claude ile kullanımda `sicramalari_bul`.
- **English.** A new "Months: what jumped?" view takes four or more months of the same report, measures each item against its own history and lists the ones that broke away, setting aside rises shared by most items and flagging 10x changes as possible decimal errors.

## 0.5.0 · 22 Aralık 2026

- **Fark fiyattan mı, miktardan mı?** Tutar = miktar × birim fiyat olan raporda değişen satırlardaki farkı ikiye böler: "+92.625 farkın +62.467 kadarı fiyattan, +30.158 kadarı miktardan". Excel'de ve Claude ile kullanımda da vardır.
- **Bütün sayfalar birden.** Çok sayfalı kitapta tek düğmeyle her sayfanın kaç satırının değiştiği ve toplam farkı listelenir; satıra basınca o sayfa açılır. "Şubat 2026" ile "Mart 2026" gibi dönemi değişen sayfa adları eşlenir.
- **Formül yerine yazılmış sayı.** Eski sürümde formül olan hücreye yeni sürümde elle sayı yazılmışsa, değer aynı olsa bile satırıyla söylenir. Yalnız `.xlsx`; eski `.xls` dosyasında formül okunmaz.
- **English.** Kıyas splits the change in changed rows into price and quantity, compares all sheets of a workbook with one button, and warns when a formula was replaced by a typed number (.xlsx only).

## 0.4.0 · 22 Aralık 2026

- **Birim fiyat mı, tutar mı?** Kıyas artık yalnız sütun adına bakmaz. Önce hesaba (Miktar × Birim Fiyat = Tutar), sonra dosyanın kendi toplam satırına, en son ada bakar. Anlayamazsa toplam yazmaz, tek tıkla sorar; cevap ayar dosyasına girer.
- **Fiyat listesi özeti.** "Birim Fiyatı 786 satırda arttı; ortanca artış +%38,4" yazar, değişimin dağılımını çizer, listeyi en çok değişene göre sıralar. İndirilen Excel'de de vardır.
- **Filtre.** Fark, eski ya da yeni değer için en az/en çok sınırı, en az % değişim ve yön. Özet ve grafik tüm dosyayı anlatmaya devam eder; listede "4.934 farktan 262 tanesi, hareketin %95,6'sı bunlarda" yazar. Excel'de satır atılmaz, uyanlar işaretlenir. Ayar dosyasına girer.
- **Daha hızlı açılış.** Yalnız indirmede gereken kod açılışta yüklenmez; örnek özet baştan sayfadadır.
- **Tarafsız renkler.** Artış mavi, azalış turuncu: gider artınca yeşil görünmez. Program artışın iyi mi kötü mü olduğuna karar vermez.
- **Claude ile kullanım:** `olcu_turu` (toplanir / toplanmaz) ve filtre seçenekleri (`en_az`, `en_cok`, `en_az_yuzde`, `yon`, `suzgec_alani`).
- **CSV okuma ortak pakette.** Tek sütunda "1,5" iki sütuna bölünmez; Excel'in `sep=;` satırı veri sayılmaz.
- **English.** Kıyas now checks whether a column can be summed by looking at the arithmetic (Quantity × Unit Price = Amount), the file's own total row and the name, in that order, and asks when unsure. Price lists get "rose in 786 rows; median rise +38.4%". A filter narrows the list by difference, old or new value, percentage and direction, and says how much of all movement the shown rows hold. Increases are blue and decreases orange, with no good/bad meaning.

## 0.3.1 · 22 Aralık 2026

- **Yeni yılın dosyası.** Başlıktaki yıl ya da ay değişince ("2025 Yılı Birim Fiyatı" → "2026 Yılı Birim Fiyatı") sütunlar doğru eşleşir; önceden iki fiyat sütunu yer değiştirebiliyordu. Eşleştirilen adlar notta yazılır.
- **Gizlenen değişiklik kalmaz.** "2026-03-10 (revize)" ve yalnız saniyesi değişen saat artık değişiklik sayılır.
- **"1,184" doğru okunur.** Öbür dosyada aynı sütun gerçek sayıysa (1184) yazım büyüklükten anlaşılır.
- **İki satırlı başlık**, altındaki sayılar metin olarak yazılmış olsa da birleşir. "Leeds Subtotal" gibi satırlar toplama girmez.
- **Sıra No** sütununa tek tük yazı karışsa da anahtar seçilmez; 0/1 işaret sütunu özet ölçüsü olmaz.
- **English.** Columns that differ only by year or month are matched ("FY2025 Price" → "FY2026 Price"), changes after a date or in seconds are no longer hidden, "1,184" is read by comparing with the other file, two-row headers work with text numbers, and "Leeds Subtotal" rows are left out.

## 0.3.0 · 22 Aralık 2026

- **Satır numarası her yerde.** Değişen, eklenen, kalkan ve aynı kalan her satırın dosyadaki numarası anahtarın altında yazar ("satır 8 → 9"); Excel'de o satıra doğrudan gidilir. İndirilen Excel'de numaralar en sağdaki sütunlardadır, öbür sütunların yeri değişmez.
- **Yer değiştirme düğmesi.** Eski ve yeni dosya ters seçildiyse yeniden seçmek gerekmez; elle yapılan sütun eşleştirmesi ve anahtar da birlikte döner.
- **Gerçek dosyalarla denendi.** 11 gerçek rapor çiftinde (kamu fiyat cetveli, istatistik yayını, satın alma kitabı…) çıkan hatalar düzeltildi: içindekiler sayfasından sonraki başlık, sayfa başı tekrarları, "Sıra No" yerine "Poz No", "101.1" ile "101.10" ayrımı, İngilizce ondalıklar, `20260315` tarihleri, toplanan kod sütunları, anahtarsız tabloda silinen satır. Ayrıca 300 gerçek iş kitabında cevabı bilinen değişikliklerle denendi. Ayrıntı: `docs/GERCEK_DOSYA_TESTLERI.md`.
- **Eski `.xls` dosyaları açılır.**
- **Öteki sayfalar:** aynı kitapta karşılaştırmadığın bir sayfa da değiştiyse adı yazılır.
- **Dosya sınırı baştan yazılı** (200 MB); önceden yalnız aşılınca görünüyordu.
- **Araya giren satır listeyi bozmaz.** Anahtarı olmayan ya da yinelenen dosyalarda satırlar içeriğine göre hizalanır; tek satır eklenince altındakiler "değişti" görünmez.
- **Toplam iki kez sayılmaz.** "Totals" satırı ve altındaki illerin toplamı olan bölge satırları kıyasa girmez, notta yazılır.
- **Yıl başlıkları** ("Kalem | 2022 | 2023") başlık olarak tanınır.
- **English.** Every row now shows its row number in both files (also in the downloaded workbook), a swap button exchanges the old and new file together with your column matching, and the 200 MB limit is stated up front. Tested on 11 pairs of real published files: headers after a contents page, page-break headers, row numbers used as keys, dotted codes, English decimals and compact dates are now read correctly, and old `.xls` files open. Rows without a unique key are aligned by content; "Totals" and region rows that sum the rows below them are left out; year headings are recognised.

## 0.2.2 · 22 Aralık 2026 (kurum paketi)

- **Kurum paketi: nginx örneği düzeldi.** Örnek ayarla kurulunca tarayıcı uygulamayı açmak yerine dosyayı indiriyordu. Önceki paketi nginx'e kuranlar `types {` satırının üstüne `include /etc/nginx/mime.types;` ekleyerek de düzeltebilir.

## 0.2.1 · 20 Aralık 2026

- **MCP: her parametrenin açıklaması ve araçlar arası yönlendirme.** Açıklamasız kalan ortak parametreler açıklandı; her araç ne zaman, hangisinden önce ya da yerine kullanılacağını söylüyor. Yapay zekâ doğru aracı daha az denemeyle seçer.
- **Düzeltme: büyük/küçük harf ayarı her araçta.** `farklari_listele` ve `farklari_kaydet` bu ayarı almıyordu; `kiyasla` ile harf farkını yok sayan karşılaştırmanın satırları listede ve Excel raporunda farklı çıkabiliyordu.
- **English.** Every MCP parameter now has a description, and each tool says when to use it and which tool comes before or instead of it.

## 0.2.0 · 19 Aralık 2026

- **MCP araç açıklamaları İngilizce.** Yapay zekâ aracı açıklamaya bakarak seçer; dizinlerde (Glama) İngilizce kullanan da ne yaptığını görür. Araç adları ve yanıt dili (`dil`) değişmedi.
- **English.** MCP tool and parameter descriptions are now in English; tool names and the answer language are unchanged.

- **İki anlamlı sayı yazımı.** Yalnız `1,250`, `2,000` gibi değerler taşıyan sayı sütunu artık öbür dosyadaki aynı sütunun yazımıyla okunuyor (ör. `12.345,6` → Türkçe). O da belirsizse Kıyas soruyor: uyarı kartında "Türkçe (1.250,50)" / "İngilizce (1,250.50)" düğmeleri; seçim ayar dosyasına (`styles`) yazılır. MCP'de `sayi_yazimi` parametresi; araç soru varsa bunu yanıtında söyler. Excel Özet sayfası hangi yazımın kullanıldığını yazar.
- **Ortak ekran testi** (`tests/ekran/ekran.json`, CI'da): köprü = liste = çip = sekme, TR/EN sayılar, geçersiz tolerans, telefon ve bilgisayar düzeni, indirilen Excel, tohumlu rastgele kullanım.
- **English.** An ambiguous number column now takes the format of the same column in the other file; if that is ambiguous too, Kıyas asks (two buttons; saved in the settings file; `sayi_yazimi` in MCP). Shared screen test added to CI.

## 0.1.2 · 8 Aralık 2026 (ortak arayüz)

- **Claude ile kullan (MCP).** MCP sunucusu vardı ama başlıkta bağlantısı yoktu; artık kardeş araçlarla aynı yerde.
- **Kaynak kod.** Depo bağlantısı bütün portföyde aynı adla (ysfdurak.com `docs/ORTAK_ARAYUZ.md`).
- **Klavye.** Telefonda yana kayan köprü grafiği klavyeyle odaklanıp kaydırılabiliyor (axe: scrollable-region-focusable).
- **Dokunma alanı.** Başlık bağlantıları telefonda 44 px.

## Yayınlanmamış · Aralık 2026

Çok gözlü kullanıcı incelemesi (14 Aralık 2026) bulguları; her biri `tests/tarama-bulgulari.test.mjs` ve `tests/arayuz_test.py` ile korunur.

- **Yanlış "aynı" sonucu kalktı.** Ortak sütunu olmayan iki dosya karşılaştırılmaz ("ortak sütun yok"); okunamayan (adı değiştirilmiş, resim) ya da boş dosya hata verir, "0 satır" sayılmaz; sütun kalkınca "iki sürüm aynı" denmez, sütun farkı sonuçta not olarak yazılır.
- **Ara toplam.** "Ara Toplam", "Alt Toplam", "Subtotal" ve Excel'in "<değer> Toplam" satırları toplama ikinci kez girmez; not hangi satırların ayrıldığını adıyla yazar.
- **Tek sayım kuralı.** Tolerans özet cümlesinde, köprüde, listede ve Excel'de aynı uygulanır; tolerans içindeki farkın tutarı köprüde ayrı adımdır ("Tolerans altı"). Özet, değişen satır sayısını izlenen sütunla yazar ("12 satırda Tutar değişti"). 1e12'lik tutarda +1 artık listede de görünür.
- **Okunur fark.** Metin olarak saklanmış sayıda (CSV, "₺2.000,00") fark yazılır; iki ondalıkta aynı görünen farklı değerler yeterli ondalıkla gösterilir ("+0,004"); boş eski değer "(boş)".
- **Ayar.** Bu dosyalarda olmayan sütunlu ayar reddedilir; "Otomatik ayara dön" düğmesi; elle değişiklik "kaydedilmiş ayardan" yazmaz; bir eşleşme başka sütuna geçince söylenir; tolerans "3,5" Türkçe ondalık kabul eder, geçersiz değer uyarı verir.
- **Anahtarsız eşleme.** Anahtar yokken "yinelenen anahtar" değil "satırlar sırayla eşlendi" uyarısı; değişen satırlar kaynak satır numarasıyla tanınır (ekran ve Excel).
- **Bağlam.** Değişenler tablosunda ve Excel sayfasında Depo, Kategori, Kalem gibi açıklayıcı sütunlar; arama bütün sütunlarda ve Türkçe harf duyarsız; farklı sayfalar ve hesaplanmış değeri olmayan formül uyarılır; iki satırlı (birleştirilmiş) başlık birleşir.
- **Köprü.** Kesik eksenin başlangıç değeri ve kırık işareti; negatif toplamda sıfır çizgisi; ekran okuyucu için değerler.
- **Excel Özet sayfası** kullanılan ayarı (tolerans, büyük/küçük harf, sayfa, sütun farkı) yazar; kayan nokta gürültüsü yazılmaz.
- **Baştaki sıfır uyarısı:** yalnız baştaki sıfırla ayrılan eklenen/kalkan anahtar çiftleri ("00123 ↔ 123") not olarak gösterilir (eşleştirme kuralı değişmedi, GH-019).
- Küçükler: TR yüzde "%77", İngilizce tekil ("1 row"), çiplerde binlik ayraç, eşleştirme seçimlerinin erişilebilir adı, 20 px onay kutuları, ilk dolu sekmenin açılması.

Kullanıcı kararları (14 Aralık 2026):

- **Baştaki sıfır ayarı (K14).** "Anahtarda baştaki sıfırları yok say" ayarı; varsayılan kapalı, böylece "001" ≠ "1" kuralı (GH-019) korunur. "Baştaki sıfır" uyarı kartında "Bu ayarı aç" düğmesi; açıkken yalnız rakamdan oluşan anahtar değerlerinin baştaki sıfırları atılır ("A001" değişmez), bilgi notu çıkar, aynı dosyada "001" ve "1" varsa yinelenen anahtar olarak uyarılır. Ayar `.kiyas.json`'a yazılır, Excel Özet'te görünür; MCP'de `bastaki_sifir_yok`.
- **Benzemeyen elle eşleme (K19).** Elle eşlenen iki sayısal sütunun toplamları 10 kattan fazla ayrılıyorsa ("Tutar" ↔ "Adet") uyarı; eşleşme yine yapılır.
- **Telefonda bağlam (K38).** 640 px altında Değişenler tablosunda ilk açıklayıcı sütun (ör. Depo) görünür, diğerleri Excel'de; 390 px'te yatay taşma yok.
- K07 (tolerans altı tutar köprüde ayrı adım) ve K22 (etiketli kırık eksen) olduğu gibi kaldı.
- Görünüm: ayar tablosunun durum sütunu telefonda kırpılmaz (K26); "önce/sonra" yerine "ör. geçen ay / ör. bu ay" (K53); örnek dosya adında "örnek" etiketi (K70); tablo başlığı ve `scope` (K68); eski/yeni değer ekran okuyucuya metinle (K49); sekmelerde ok tuşları ve sekme paneli (K65); Escape ayar panelini kapatır (K48); sıfır köprü adımında "0 satır" (K71); farklar Excel'inin veri sayfalarında otomatik filtre (K63).

Kalan maddeler (14 Aralık 2026, ikinci tur):

- **Tek ad (K42).** Adı değişen sütun ("Tutar" → "Tutar (TL)") özet, köprü, bütün sekmeler, farklar Excel'i ve MCP'de yeni sürümdeki adıyla görünür; eski ad sekme başlığının ipucunda.
- **Sabit ondalık (K30).** Toplamlar ve köprü, ölçü sütununun kaynaktaki ondalığıyla yazılır ("1.131.547,65 → 1.100.559,70"); tam sayı sütun ondalıksız.
- **Türkçe tarih (K32).** Tarihler arayüzde 01.02.2026 biçiminde, değişen tarihin yanında gün farkı ("+2 gün"); İngilizcede ISO kalır. Excel çıktısı değişmedi.
- **Yinelenen anahtar (K51).** Not hangi anahtarların yinelendiğini yazar ("X1 (eski 2, yeni 2 satır)"); Değişenler tablosunda kaçıncı tekrar ve kaynak satır numarası.
- **Değişmeyenler (K43).** "Aynı" çipi artık düğme; dördüncü sekme değişmeyen satırları listeler (Excel'e eklenmedi).
- **Sıralama (K60).** Liste "Dosyadaki sıra" (varsayılan) ya da "Büyük fark önce" sıralanabilir.
- **Telefon (K24).** Köprü yana kayıyorsa sağ kenarda gölge ve "Grafiğin tamamı için yana kaydır" ipucu.
- **Sayfadan çıkış (K52).** Kendi dosyanız yüklüyken sayfa yenilenir ya da kapanırsa tarayıcı sorar (dosyalar hiçbir yere kaydedilmez).
- **Anahtar (K72).** Kısmen boş bir sütun, dolu bir sütunla birlikte satırları benzersiz kılıyorsa bileşik anahtara girer.
- **Ad ve etiket (K33, K34).** Ürün adı İngilizcede de "Kıyas"; "Karşılaştırma ayarları" (iki dilde çoğul); indirme düğmesi "Farkları indir (Excel)".

Kullanıcı kararları (14 Aralık 2026, 2. tur):

- **Yüzde metni (K58 → C).** "15%" ve "%15" 0,15 okunur; Excel'de %15 biçimli hücreyle (0,15) eşit sayılır, CSV ile Excel karışık dosyada yanlış "değişti" kalktı. Yüzde sütununda (hücrelerin çoğu yüzde metni ya da Excel yüzde biçimi) değerler %12 → %15, fark "+3 puan" (EN "+3 pts"); ekranda, farklar Excel'inde (değer yüzde biçimli, fark puan biçimli sayı) ve MCP'de aynı. Tolerans yüzde sütununda puan olarak uygulanır (0,5 = 0,5 puan); yüzde sütunu köprünün varsayılan ölçüsü olmaz. Tolerans kutusuna yazılan "5%" 5 okunur.
- **Artış ve azalış (K61 → B).** Köprüde "Değişen satırlar" tek çubuk (net) kalır; altında artış ve azalış ayrı yazılır (+120.900 / −25.990). Özet cümlesi iki parça: "8 satırda Tutar arttı +120.900 · 4 satırda azaldı −25.990". Excel Özet'te "Değişen satırlar: artış" ve "Değişen satırlar: azalış" iki satır (toplamları net tutar, köprü yine kapanır). Ekran okuyucu etiketi de iki parçayı söyler.
- MCP `farklari_listele` artık ekranla aynı biçimi kullanır (yüzde, tarih gün farkı); eklenen/kalkan listesinde sayıların ondalığı sütun sırasına göre değişiyordu, düzeldi.

- **Düzeltme (denetim GH-019):** Baştaki sıfırlı kodlar ("001", "0042") artık metin sayılır; önceden sayıya çevrildiği için "001" ile "1" aynı anahtar oluyor ve iki farklı sicil birbirine eşleniyordu.
- **Düzeltme:** "Büyük/küçük harf duyarsız" seçeneği anahtar sütununa da uygulanır, Türkçe kuralla (İSTANBUL = istanbul, IĞDIR = ığdır). Önceden yalnız değer sütunlarında geçerliydi.
- Sınır durumu testleri: boş anahtar, boşluk, yinelenen anahtar raporu, 50.000 satırlık dosya 10 saniye bütçesi (`tests/sinir-durumlari.test.mjs`).

## 0.1.1 · Kasım 2026

- Farklar Excel'inde sayılar binlik ayraçla görünür (Türkçe Excel'de 1.250.000; ayraç Excel'in dil ayarından gelir). Ondalıklı sayılar en fazla 4 basamak gösterilir; değer değişmez. Anahtar sütunları (kod, yıl gibi) biçimlenmez. Windows testindeki bulgu.

## 0.1.0 · Kasım 2026 (ilk sürüm)

- İki Excel (xlsx) ya da CSV dosyasını satırları anahtara göre eşleştirerek karşılaştırma; anahtar, sütun eşleştirmesi ve başlık satırı otomatik.
- Kapanan toplam köprüsü (yeni / değişen / kalkan satırlar) ve boyuta göre dağılım; tek cümle özet.
- Farklar Excel'i, karşılaştırma ayarını kaydet/yükle, TR/EN arayüz, Web Worker.
- MCP: `kiyasla`, `farklari_listele`, `farklari_kaydet`.
- Güvenlik: bağımlılıksız okuyucu ve yazıcı, formül enjeksiyonu yok, boyut sınırları, sıkı CSP.
