# Sürüm notları

## Yayınlanmadı

- **10E4 gibi kodlar sayı sanılmaz.** Raf ya da ürün kodu 10E4'ten 1E5'e değişince ikisi de 100000 okunuyor, fark görünmüyordu. 1,5E+06 gibi bilimsel gösterim ve adı tutar diyen sütun sayı okunmaya devam eder. Öbür dosyada ondalıklı ya da eksi sayı taşıyan sütunda 1E5 de sayıdır.
- **Tek kalemli dosyada kalem izlenir.** Aylar ekranı, içinde Kalem No sütunu olan tek satırlı dosyalara "kalemleri tanıyan bir sütun bulunamadı" diyordu. Yalnız adı numara, kod ya da id olan sütuna bakılır; numara ya da satırın adı tutmuyorsa kalem eşlenmez ve "anahtar yok" yazar.
- **Çok fazla hücreli dosyada ne olduğu yazılır.** 8 milyon dolu hücreyi aşan dosyada cümle yerine hata kodu görünüyordu. MCP de okunamayan dosyada artık kod değil nedeni söyler.
- **English.** Codes such as 10E4 and 1E5 are no longer read as the same number, so a changed code is reported.
- **English.** Files with a single item are tracked; the "no column identifies the items" message no longer appears when there is an item number.
- **English.** A file with more than 8 million filled cells now shows an explanation instead of an error code, and the MCP server explains why a file could not be read.

## 0.8.2 · 1 Ocak 2027

- **Eksik aylı dosyalar doğru sıralanır.** 0.8.1'de "Ocak 26, Şubat 26, Kasım 26, Aralık 26" dosyaları Kasım'dan başlıyordu. Artık "Kasım 26", "Kas'26" ve "11.26" yılına göre okunur; eksik ay ya da Temmuz-Haziran mali yılı sırayı bozmaz.
- **Sıra kesin değilse söylenir.** Not çıkar; ilk ayı seçebilir, dosyaları oklarla taşıyabilirsin. Yılsız 12 ay Ocak'tan başlatılır.
- **Arada bir ay sıfıra düşen kalem de söylenir.** "Sıçradı, geri döndü"ye geçer. Üç ayrı kez sıfır görülen kalem için sıfır olağandır, listeye girmez.

**Eski dosyalarında ne değişir?** İki sürüm kıyası aynı. Aylar ekranında yalnız yukarıdaki durumlarda sonuç değişir. Eksik aylı dosyaları 0.8.1 ile açtıysan yeniden aç.

- **English.** Months screen: two-digit years ("Nov 26", "11.26") are read, so a missing month no longer breaks the order (a bug in 0.8.1). When the order is unclear you can choose the first month. An item that drops to zero for one month is reported, unless it is often zero.

## 0.8.1 · 1 Ocak 2027

- **Aylar, yılsız dosya adları.** Kasım, Aralık, Ocak, Şubat, Mart dosyaları doğru sırada okunur. Eskiden Ocak başa geliyor, Mart'taki artış yanlış yerde görünüyordu. Sıra anlaşılmıyorsa sana bırakılır.
- **Sıfıra düşen kalem söylenir.** Hep satan kalem son ayda sıfıra düşünce "seyrinde" sayılıyordu; artık sıçrayanlarda.
- **Son seçtiğin dosya kalır.** Büyük dosya okunurken başkasını seçince eskisi geri gelmez.

**Eski dosyalarında ne değişir?** İki sürüm kıyası aynı. Aylar ekranında yalnız yukarıdaki iki durumda sonuç değişir.

- **English.** Months screen: file names without a year are ordered correctly across the year end, and an item that drops to zero is now reported. Choosing another file while a large one is loading no longer brings the old one back.

## 0.8.0 · 29 Aralık 2026

- **Başka rapor açınca eski sütun eşleştirmesi taşınmıyor.** Toleransı ya da başka bir ayarı değiştirip bambaşka bir rapor açınca Kıyas eski raporun sütunlarını arıyor, bulamayınca "satır farkı yok" diyordu. Artık dokunmadığın eşleştirme, anahtar ve ölçü her raporda yeniden bulunur. Ayar dosyan ya da elle kurduğun eşleştirme yeni dosyalara uymuyorsa bırakılır ve bu yazar.
- **Kodu değişen satır söylenir.** Sicil no'su değişen ya da boş kalan kişi, cari kodu değişen müşteri "kalktı + eklendi" sayılır ama artık sonucun üstünde yazar: "3 kayıt hem Kalkanlar'da hem Eklenenler'de (ör. Ferit Kurt); "Sicil No" sütunu değişmiş olabilir." Başka satırı oynatmadan düzelten bir anahtar varsa "Ad Soyad ile eşleştir" düğmesi çıkar; seçimin yalnız o iki dosya içindir. İndirilen Excel'de ve Claude ile kullanımda da vardır.
  - Kesin değildir. Adı, bölümü ve görevi aynı olan iki ayrı kişi (biri çıkmış, biri girmiş) başka bilgi yoksa ayırt edilemez ve yazılır; işe giriş tarihi gibi değişmeyen bir bilgi farklıysa yazılmaz. Seyrek de olsa yeni bir kaydı eskisi sanabilir.
  - Kodu ve adı birlikte değişen satır yazılmaz. Aynı müşterinin aynen yinelenen siparişi, numara kaldığı yerden sürüyorsa yeni sipariş sayılır.
- **Aylık puantaj okunur.** Gün sütunları `1 … 30`, `01.09` ya da `21 … 20` olan listede bir personel satırı başlık sanılıyordu. Üstteki ünvan ve ay satırı, gün adı satırı (Pzt, Sal), her günün altında "Giriş | Çıkış" ve araya giren hafta toplamı da tanınır. Başlığın devamı sayılan satır notta yazar; aslında kayıtsa ayarlardan "Başlığın altındaki satır da kayıttır" ile geri alınır.
- **Başlık satırı elle seçilebilir.** "Karşılaştırma ayarları"nın başında iki dosya için ayrı ayrı. Ayar dosyasına yazılır; sonraki ay başlık başka satırdaysa sütun adlarından bulunur. Eski ayar dosyaların aynen açılır.
- **Masraf yeri × masraf çeşidi × dönem tablosu (iki sürüm kıyası).** Dönem `9`, `09.2026` ya da `9/2026` yazılmışsa satırı tanıtır (yalnız iki dosyada da öyleyse; emin olunmayan sütun sayı kalır); bir dosyada `09.2026`, ötekinde `9/2026` aynı dönemdir, başındaki "Sıra" numarası tanıtmaz. İki dosyada farklı aylar varsa (9-11 ile 10-12) ortak aylar eşlenir.
- **Claude ile kullanım:** `anahtar`, `olcu` ya da `boyut`ta dosyada olmayan bir sütun, `olcu`ya sayı olmayan bir sütun yazılırsa hata döner.

**Kalan sınırlar**

- Aynı dönem bir dosyada `09.2026`, ötekinde `2026-09` ya da tam tarih yazılmışsa iki sürüm kıyasında satırlar "değişti" çıkar; iki raporu aynı biçimde indir.
- Aylar ekranının dönem okuması 0.7.0'daki gibidir: dosyalardan biri dönemi `9/2026`, ötekiler `09.2026` yazıyorsa ya da her dosya kayan "son 3 ay"ı `9/2026` veya `2026-09` yazımıyla taşıyorsa kalem bölünür, sıçrama kaçabilir. Bütün aylarda `09.2026` yazımını kullan.
- `20260315` gibi sayı yazılmış tarih sütununda dosyalardan yalnız birinde bozuk hücre varsa bütün satırlar "değişti" çıkabilir; notta yazar.
- Beş ve daha çok gün sütunlu listede ilk kişinin satırı baştan sona sırayla gün adıysa başlık sanılabilir; üç-altı günlük listede gerçek gün adı satırı da kayıt sayılabilir. İlki notta yazar, ayarlardan geri alınır.
- Yalnız ad taşıyan listede adın yazımı değişirse satır "kalktı + eklendi" olur ve bu söylenmeyebilir.

0.7.0 notundaki iki sınır daraldı: sicili değişen kişi artık çoğunlukla söylenir; "Sıra" sütunlu bütçe tablosunda anahtarı elle seçmen gerekmez.

- **English.** Changing a setting and then opening a different report no longer carries over the old column matching, which could wrongly say there were no row differences; settings that do not fit the new files are dropped and you are told. If a row's code changed, it still counts as removed and added, but Kıyas now says so: "3 records are in both Removed and Added (e.g. Ferit Kurt); the "Employee No" column may have changed." When another key fixes it without moving other rows, a "Match by …" button appears, for these two files only. This is a hint, not a certainty: two different people with the same name, department and role cannot be told apart unless another fixed detail, such as the hire date, differs. If the code and the name both changed, the row is not reported. Monthly attendance sheets are read with the right header row, including a title above, weekday names, In | Out under each day and weekly total columns; lines counted as part of the header are named in a note, and you can turn them back into records in the settings. You can pick the header row yourself for each file, and it is stored in the settings file. When comparing two versions of a cost centre × cost type × period table, periods written as `9`, `09.2026` or `9/2026` identify rows (`09.2026` and `9/2026` are the same period) and a leading running number does not, also when the two files cover different months. In the MCP tools, a column name that is not in the files, or a measure that is not numeric, returns an error. Known limits: if one file writes the period as `09.2026` and the other as `2026-09` or a full date, the rows show as changed; Months reads periods as 0.7.0 did, so when one file writes `9/2026` and the others `09.2026`, or every file holds a rolling "last 3 months" written as `9/2026` or `2026-09`, items are split and a jump can be missed: use `09.2026` in every month; one broken cell in a date column stored as numbers (`20260315`) in only one file can make every row show as changed, and a note says so; in lists with five or more day columns, a first person whose cells are weekday names in order can be taken for a header line, which is noted and can be undone in the settings, and in lists of three to six days a real weekday line can be counted as a record; in lists that only have names, a respelled name shows as removed and added, possibly without a hint.

## 0.7.0 · 28 Aralık 2026

- **Kodlar metin olarak karşılaştırılır.** `1E3` ile `1000` artık aynı satır sayılmaz. Yalnız yazımda ayrışan kodlar (`1 013` / `1013`, `+1013`) notta örneğiyle yazar.
- **Daha çok tarih yazımı okunur:** `01.01.26`, `2026/01/11`, `1 Ocak 2026`, `11-Jan-26`, Excel seri numarası. Eskiden bütün satırlar "değişti" çıkıyordu. Tanınmayan ya da gün-ay sırası karışık sütun söylenir; `05-03-02` gibi raf adresi ve sürüm no tarih sanılmaz.
- **Kalemli siparişte satırlar "Sipariş No + Kalem" ile eşleşir.** Önceden "Sipariş No + Durum" seçilebiliyordu. Sonucun üstünde hangi sütunların kullanıldığı ve "Değiştir" düğmesi var; elle seçtiğin anahtar aynı başlıklı raporlarda hatırlanır.
- **Yeniden numaralanan listede satır, numarasıyla değil içeriğiyle aranır.** Kalem numarası her ay baştan veriliyorsa (sipariş × durum özeti, kalemi silinen sipariş) satırlar geri kalan hücreleri tutan eşe göre bulunur. Ürünün adı ya da kodu değişmişse satır, aynı kalan öteki bilgiyle bulunur. Aynı kodun bedeni, rengi, vardiyası ya da bölünmüş termini ayrı satırsa o sütun da anahtara girer. Partili stokta malzeme kodu düzeltilen satır aynı parti olarak bulunur. Durum ve bitiş tarihi gibi değişen bilgi, sütunun adı tanınmasa da anahtara alınmaz (15-35 satırlık listede kesin değildir). Sınırı: iki satırı ayıran bilgi hiçbir sütunda yoksa hangisinin silindiği kesin bilinemez; Kıyas bu satırları notta yazar, kısa ve çok yinelenen listede bakmanı öneririz. Hem kodu hem adı değişen ürün "kalktı + eklendi" görünür. Bordro ve izin listesinde sicil numarası değişen ya da boş olan kişi de öyledir ve Kıyas bunu söylemez: aynı ad hem Kalkan hem Eklenen'deyse aynı kişidir, "Değiştir" ile ada göre eşleştir. Başında "Sıra" sütunu olan masraf yeri × masraf çeşidi × dönem tablosunda satırlar yanlış eşlenebilir; anahtarı "Değiştir" ile bu üç sütun yap. Küçük fişte parça kodu belge no sanılmaz; aynı gözde başka parti ayrı satırdır.
- **Taşınan mal "yeri değişti" görünür.** Aynı ürün ve lot başka rafa, göze ya da lokasyona geçtiyse artık "kalktı + eklendi" değil. Yalnız yeri değişen satırlar ayrı sayılır, ayrı sekmede ve Excel sayfasında durur; miktarı da değiştiyse iki bilgi birlikte yazar (124 → 50, yeri değişti). Aynı lot bir raporda birden çok rafta duruyorsa satırlar raf raf eşleşir. Sınırı: biten malın aynı lotu başka göze yeni girerse o da taşınmış görünür.
- **Bozuk CSV satırı sessizce okunmaz.** Alan sayısı başlıkla tutmayan satır alınmaz; sayısı, satır numarası ve toplamların eksik olduğu yazar. Bozuk harfli dosya da söylenir.
- **SAP'nin `1.234,56-` yazımı eksi okunur.** Sürüm sütununda 1.1 ile 1.10 ayrı değerdir.

**Eski dosyalarında ne değişir?** Kıyas sonuç saklamaz; aynı iki raporu yeniden karşılaştırınca yukarıdaki durumlarda sayılar farklı çıkabilir, yenisi doğrudur. Kaydettiğin ayar dosyası (`.json`) açılır ve içindeki anahtarı aynen kullanır. Eski sürüm "Durum" sütununu yazmış olabilir: belirgin iyi bir anahtar bulunursa sonucun üstünde yazar, "Öneriye geç" ile değişir; indirilen Excel'de de yazar. Her yanlış anahtar anlaşılamaz: satır çıkmadıysa anahtar doğrudur denemez, kalkan ve eklenen satır beklediğinden çoksa "Değiştir" ile bak. Söylenmediğini bildiğimiz örnek: belge no'su her ay yenilenen liste (teklif no gibi). Eski sürüm stok raporunda anahtara "Raf"ı yazmış olabilir; ayarın korunur, taşınan malın bu yüzden "kalktı + eklendi" göründüğü ve hangi anahtarın önerildiği yazar.

- **English.** Codes are compared as text (`1E3` is not `1000`). More date formats are read, and a column that cannot be read as a date is reported. Order lines are matched by order number and line, and the key in use is shown above the result with a Change button. When line numbers are reissued every month, rows are looked up by their content instead of the line number; if an item's name or code changed, the row is found by the one that stayed the same, and a size, colour, shift or split delivery date column joins the key when it is what tells two rows apart. In batch stock, a row whose item code was corrected is still found by its batch. Columns that carry changing information, such as status or finish date, are not used as a key even if their name is not recognised (not certain in lists of 15 to 35 rows). If no column tells two rows of an order apart, Kıyas cannot be certain which one was removed and names those rows. An item whose code and name both changed shows as removed and added. So does a person whose employee number changed or is blank in a payroll or leave list, and Kıyas does not say so: if the same name is under both Removed and Added, use Change to match by name. In a cost centre × cost type × period table that starts with a running number, rows can be matched wrongly; set those three columns as the key with Change. CSV rows that do not fit the header are left out and reported. A trailing minus is read as negative. Comparing the same two reports again can give different, corrected numbers. Saved settings files still open and keep the key stored in them; if a clearly better key is found, it is shown above the result with a "Use the suggestion" button and in the Excel download. Not every wrong key can be detected, so if more rows are removed and added than you expect, check the key with Change. One case we know is not shown: lists whose document number is reissued every month. Goods that moved to another shelf, bin or location (same item and lot) are now counted as "moved" instead of removed and added, in their own tab and Excel sheet; if the quantity changed too, both are shown. If the same lot is on several shelves in one report, rows are matched shelf by shelf. If a lot ran out and the same lot was received into another bin, it also shows as moved. If a saved key contains the shelf, it is kept and Kıyas tells you that moved goods show as removed and added because of it.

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
