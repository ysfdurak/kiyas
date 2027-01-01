# Kıyas · Proje dokümanı

Bu belge projeyi kendi cümlelerinle anlatabilmen için yazıldı. Kod bilmeden okunur; kod parçaları "bu iş nerede yapılıyor?" sorusuna cevap verir. Kod değişince belge de aynı değişiklikte güncellenir. GitHub, Cloudflare ve güvenlik temeli gibi ortak konular ysfdurak.com deposundaki el kitaplarındadır.

**Nasıl okunur:** 15 dakikan varsa 1, 2 ve 9. bölümü oku. Bir saatin varsa 3–6'yı da ekle. Mülakattan önce 10. ve 11. bölümü kapalı kitap dene.

## 1. Bir bakışta

| | |
|---|---|
| Ne | Aynı raporun iki sürümünü satır satır eşleştirip toplam farkının nereden geldiğini söyleyen tarayıcı aracı. İkinci ekranı "Aylar: ne sıçradı?" dört ve daha çok ayı birlikte inceler |
| Kimin için | Her ay aynı raporu kontrol eden analist, kontrolör, operasyon yöneticisi |
| Canlı | https://kiyas.ysfdurak.com (Türkçe ve İngilizce) |
| Depo | github.com/ysfdurak/kiyas · lisans Apache-2.0 |
| Durum | 0.8.2 (1 Ocak 2027); güncel durum her zaman `DURUM.md`'de |
| Sunucu | Yok. Dosya tarayıcıda okunur, hiçbir yere gönderilmez |
| Claude ile | Aynı hesap, bilgisayarda çalışan bir MCP sunucusu olarak da kullanılır (5 araç) |

## 2. Sorun ve kararlar

"Toplam neden geçen aydan farklı?" sorusu her ay elle cevaplanır. Excel'de XLOOKUP ya da Power Query ile yapılabilir ama her rapor için yeniden kurulur. Microsoft'un Spreadsheet Compare aracı hücreleri konumuna göre karşılaştırır ve yalnız kurumsal Microsoft 365 ile gelir.

| Karar | Neden | Elenen yol ve bedeli |
|---|---|---|
| Satırlar konuma değil anahtara göre eşleşir | Araya bir satır girince konuma bakan araç altındaki her şeyi "değişti" gösterir | Hücre hücre fark. Bedel: anahtar bulmak gerekir |
| Anahtarı araç önerir, kullanıcı düzeltir | Kullanıcı hangi sütunun tek olduğunu çoğu zaman bilmez | Anahtarı sormak: ilk ekranda soru, terk ettirir |
| Tutar sütunu anahtara girmez | Tutarı değişen satır "kalktı ve eklendi" görünürdü; bunu bir test buldu | Yalnız "tek mi?" diye bakmak |
| Birden çok anahtar adayı varsa değeri iki dosyada aynı kalan seçilir (27 Aralık 2026) | "Sipariş No + Durum" da satırları ayırabilir, ama durum değişince satır "kalktı ve eklendi" görünür | İlk bulunan birleşimi almak. Bedel: her aday için dosya bir kez daha gezilir (en çok 5.000 satır örneklenir) |
| Sütun toplanır mı, önce kanıta bakılır (0.4.0) | Birim fiyatların toplamı anlamsızdır. Sıra: hesap (miktar × fiyat = tutar), dosyanın toplam satırı, sütun adı. Kanıt yoksa sorulur | İlk sayısal sütunu toplamak |
| Artışa "iyi" ya da "kötü" denmez | Aynı artış satın almacı için kötü, satıcı için iyidir. Renkler mavi ve turuncu | Kırmızı ve yeşil |
| Köprüde artış ve azalış ayrı yazılır (kullanıcı kararı, K61, 14 Aralık 2026) | Bir depoda +50.000, ötekinde −50.000 olunca net 0 görünür, hareket gizlenir | Yalnız net tutar |
| "001" ile "1" ayrı kayıttır; tek tıkla eşlenir (kullanıcı kararı, 14 Aralık 2026) | Sicil ve ürün kodunda sıfır anlam taşır; ERP dökümü ise sıfırı kaybedebilir | Hep eşlemek siciller karışır |
| "1,250" iki anlamlıysa öbür dosyadaki sütuna bakılır, o da belirsizse sorulur (kullanıcı kararı, 19 Aralık 2026) | 1,25 mi 1.250 mi olduğunu tahmin etmek sessiz bir bin kat hatası demektir | Türkçe varsaymak |
| Anahtar ve kod sütunu metindir; "1E3" ile "1000" ayrı koddur (ortak kural K3, 27 Aralık 2026) | Çoğu rakam olan kod sütunu sayı sanılınca iki ayrı ürün tek satıra iniyordu. Aynı sayılan yazım farkları (boşluk, 123 ile 123,0) notla gösterilir | Sayıya çevirip karşılaştırmak |
| Tarih yazımı listeyle sınırlıdır, tanınmayan söylenir (K3, 27 Aralık 2026) | Bir dosyada tarih, öbüründe metin kalan sütun bütün satırları "değişti" gösteriyordu. Liste README'de; iki haneli yıl 00-69 → 20xx, 70-99 → 19xx; karışık gün-ay sırası tahmin edilmez | Her yazımı tahmin etmeye çalışmak |
| Filtre yalnız listeyi daraltır | Süzülmüş toplam gerçek toplam sanılmasın | Özeti de süzmek |
| Büyük dosyada eski sonuç gizlenir (0.6.2) | Yeni dosya adının altında yarım dakika eski sayı duruyordu | Yalnız soluklaştırmak |

**Bilerek yapılmayanlar:** hesap ve sunucu yok, rapor saklanmaz, hücre biçimi (renk, kalın yazı) karşılaştırılmaz.

## 3. Mimari ve veri akışı

```mermaid
flowchart LR
  D[İki dosya<br/>xlsx, xls, csv] --> R[read.js<br/>dosyayı satırlara çevirir]
  R --> W[worker.js<br/>arka planda çalışır]
  W --> C[core.js<br/>tablo, eşleme, anahtar, fark, köprü]
  C --> I[i18n.js<br/>özet cümlesi TR/EN]
  I --> U[app.js<br/>ekran]
  I --> X[export.js<br/>farklar Excel'i]
  C --> S[sicrama.js<br/>aylar]
  C --> M[mcp/server.mjs<br/>Claude]
```

**Kavram: Web Worker.** Sayfanın kendi işini yapan tek bir çalışanı vardır; hem düğmelere cevap verir hem hesap yaparsa ekran donar. Worker ikinci çalışandır: hesabı arkada yapar, bitince sonucu verir. Depoda rampadaki kişiyi sayıma göndermeyip ikinci bir kişi çağırmak gibi.

**Bir karşılaştırmanın yolculuğu:** Mart dosyasını bırakırsın → `load()` dosyayı okur → `run()` iki tablonun satırlarını Worker'a yollar → `compare()` sırayla tabloyu, sütun eşini, anahtarı, farkı ve köprüyü çıkarır → sonuç ekrana gelir → `render()` özet cümlesini, çipleri, grafiği ve listeyi çizer.

## 4. Veri modeli

Veritabanı yoktur; her şey sayfanın belleğindedir ve sayfa kapanınca silinir. Hesabın sonucu tek bir nesnedir:

| Parça | İçinde ne var | Örnek |
|---|---|---|
| `A`, `B` | Eski ve yeni tablo: sütunlar (tür, sayı yazımı, tek mi), satırlar, dosyadaki satır numarası, ayrılan toplam satırları | "Tutar": sayı, Türkçe yazım, 2 ondalık |
| `map` | Hangi eski sütun hangi yeni sütun, nedeni ve puanı | "Tutar" → "Tutar (TL)", benzer |
| `key` | Satırı tanıtan sütunlar ve neden seçildikleri | Kalem No |
| `diff` | Değişen, eklenen, kalkan ve aynı kalan satırlar | 12 değişen, 3 yeni, 2 kalkan |
| `bridge` | Eski toplam, eklenen, artan, azalan, kalkan, yeni toplam | 6.183.810 → 6.793.120 |
| `track` | İzlenen sütun toplanır mı, kanıtı ne | toplanır, dosyanın toplam satırı |

Kalıcı olan iki şey var: tarayıcıda dil seçimin ve istersen indirdiğin `.kiyas.json` ayar dosyası (anahtar, eşleştirme, tolerans, filtre). Gelecek ay aynı ayarla iki dosya bırakmak yeter.

## 5. Teknoloji seçimleri

| Seçim | Neden | Alternatif ve neden elendi |
|---|---|---|
| Düz JavaScript, çatı yok | Tek ekranlık araç; derleme adımı yok, depodaki dosya yayındaki dosyadır | React: bu boyutta yük ve bağımlılık |
| Cloudflare'de statik dosya | Sunucu yok, bakım yok; 1.000 kişi aynı anda girse de hesabı kendi bilgisayarları yapar | VPS: kalıcı veri olmadığı için gereksiz |
| Kendi .xlsx okuyucumuz + JSZip | npm'deki SheetJS (0.18.5) bilinen açık taşıyordu; yalnız değer okumak gerekiyordu | Her dosyada SheetJS |
| .xls için SheetJS 0.20.3 | Eski biçim ikilidir, elle yazılmaz. 950 KB'lık dosya yalnız .xls seçilince iner | .xls'i reddetmek: kamu kurumları hâlâ yayımlıyor |
| CSV okuma ortak pakette | Ayraç ve kodlama hatası bir yerde düzelince bütün projelerde düzelsin | Her projede ayrı okuyucu |
| Excel çıktısını elle yazma | Renkli hücre ve metin güvenliği; `=` ile başlayan değer formül olarak çalışmaz | ExcelJS: ağır |
| MCP yerelde (stdio) | Dosyalar kullanıcının bilgisayarında; ağa çıkmaz, yalnız verilen klasörü görür | Uzak MCP: dosyayı sunucuya göndermek gerekirdi |

## 6. Kod turu

| Dosya | Görevi |
|---|---|
| `web/js/read.js`, `ice-aktarma.js` | Dosya → satırlar. ERP'lerin `.xls` adıyla verdiği web sayfasını da okur |
| `web/js/core.js` | Bütün karar mantığı. Ekrana dokunmaz; web, Worker ve MCP aynı dosyayı kullanır |
| `web/js/sicrama.js`, `aylar.js` | Aylar hesabı ve ekranı; ekran seçilince yüklenir |
| `web/js/i18n.js`, `aylar-metin.js` | Türkçe ve İngilizce cümleler; MCP de bunları kullanır |
| `web/js/app.js` | Ekran, olaylar, bekleme ve vazgeçme |
| `web/js/export.js` | Farklar Excel'i: Özet, Değişenler, Eklenenler, Kalkanlar |
| `mcp/server.mjs` | Beş araç: `kiyasla`, `sayfalari_karsilastir`, `sicramalari_bul`, `farklari_listele`, `farklari_kaydet` |

### 6.1 Köprü neden hep kapanır?

**Neden var:** Kapanmayan bir fark tablosuna kimse güvenmez. **İçeride:** `core.js` içindeki `bridge()` eşleşen bütün satırları gezer, yalnız "değişti" denenleri değil:

```js
matched.forEach(m => {
  const x = vb(B.rows[m.b]), y = va(A.rows[m.a]); if (x === y) return;
  if (numSame(x, y, tol)) { within += x - y; withinRows++; … }
  else { changedSum += x - y; changedRows++; if (x > y) { up += x - y; upRows++; } else { down += x - y; downRows++; } }
});
```

`y` eski, `x` yeni değerdir. Fark toleransın altındaysa `within` kovasına, üstündeyse artış ya da azalış kovasına gider. Hiçbir kuruş dışarıda kalmadığı için eski + eklenen + değişen − kalkan = yeni eşitliği tanım gereği doğrudur. **Yanlış yol:** yalnız "değişti" satırlarını toplamak. Toleransı 5 TL yapınca küçük farklar kaybolur, köprü açık verirdi.

### 6.2 Anahtar nasıl bulunur?

**Kavram:** Anahtar, satırın sicil numarasıdır; iki dosyada aynı kalemi bulmaya yarar. `guessKey()` önce sıra numarası sütunlarını (1, 2, 3…) kenara koyar, çünkü araya satır girince hepsi kayar. Onsuz satırlar ayrılmıyorsa sayı yazılmış kod ve boyut sütunları denenir; sıra numarasına ancak hiçbiri yetmezse dönülür:

```js
const e = guessWith(A, B, map, [...cost, ...l], [], false);
if (tam(e) && fixedDims(A, B, map, e.cols, l)) return e;
```

**Sayı ne zaman boyuttur?** "Dönem 9, 10, 11" ile "Puan 9, 10, 11" aynı görünür; ada güvenilmez. `dimColumn` değerleri yinelenen ve iki dosyada hemen hemen aynı kalan tam sayıyı aday yapar, `fixedDims` sınar: puan değişince aynı grupta eski değer kalkar, yerine yenisi gelir; dönemde bu olmaz. Tabloyu gerçekten bölmeyen (iki üç yinelenen satırı rastlantıyla ayıran) ve her belgede baştan sayılan numara elenir. Dosyadan bütünüyle kalkan ay ile yeni gelen ay (9-11 ile 10-12) değişiklik sayılmaz. `09.2026` ondalık sayı değil aydır (`monthPairs`). Kararın iki kuralı var: iki dosya için birlikte verilir ve kuşkuda sütun sayı kalır. İlk hâli dosya başına karar verip 1,2'yi "1.2000" diye Ocak 2000 okumuştu; tek satırı değişen Kalınlık sütununda bir dosya ay, öteki sayı oldu ve bütün satırlar "değişti" çıktı. **Ders:** iki dosyayı karşılaştıran programda tür tahmini tek dosyaya bakarak verilmez.

Satırları ayıran bütün makul adaylar `contest` içinde yarışır: her adayla eşlenen satırlarda aynı kalan hücrelerin payı toplanır (`keepScore`), en yükseği anahtar olur. Belge + kalem birleşimi ve adı kod/no olan tek sütun korunur; yerini ancak eşsiz kalan satırlarının en az yarısını (ve en az ikisini) bulan adaya bırakır. **Tahmin hiç kesin olmaz:** kural eklemek yanlış anahtarı azalttı ama bitirmedi, bu yüzden karar gösterilir. `keyRival` ikinci en iyi adayla kaç satırın sonucunun değişeceğini sayar, `keyLine` bunu ekran, Excel ve MCP için tek cümleye çevirir; fark yoksa söz yoktur. Yalnız belge/kod no, kalem ya da depo, lokasyon, lot üzerinde ayrışan aday söylenir; tarih, raf ya da (yeni eşleşme bulmuyorsa) malzeme ekleyen aday susar. Elle seçilen anahtar uygulanınca (panel kapanınca, sonuç indirilince ya da sıradaki dosya seçilince) başlık imzasıyla (`headSig`) tarayıcıda saklanır; satırları ayırmayan yarım seçim saklanmaz. `volatileColumn` durum, son hareket, termin ve saatli damga sütunlarını ilk aramada dışarıda bırakır; onlar yalnız satırlar başka türlü ayrılmıyorsa girer (ölçüm günlüğündeki "Zaman" gibi). `docColumn` "Teslimat", "Satınalma blg." gibi belge ve yer adlarını adın son sözcüğünden tanır; sayı sütununda değer de belge numarası gibi olmalıdır, "Sipariş" adet sütunu belge sayılmaz. **Bilinen sınır:** küçük tabloda rastlantıyla benzersiz olan bir kod ("Müdür No") ile gerçek anahtar arasında tek satırlık fark varsa kod kalır; bir satır kanıt sayılmaz.

Kazanan belli olunca `byContent` bir kez daha sorar: başka bir aday aynı satırı başka satırla eşliyorsa hangisinin eşlerinde geri kalan hücreler tutuyor? Satır numarası her ay yeniden verilen listede numara başka satırı gösterir, adet ve tutar tutmaz; içeriği tutan aday ("Sipariş No + Durum" özeti gibi) seçilir. Aynı fonksiyon, eşlenen satırda parti ya da başka bir kod farklıysa o sütunu anahtara ekler (Depo + Göz + SKU + Parti). Rafı değişen parti aynı parti sayılır.

**Satırların hepsini ayırmayan anahtar da yarışır.** Tek siparişte aynı ürün iki kez geçince "Sipariş No + Malzeme" satırları tam ayırmaz; eskiden bu yüzden elenir, geriye kalem numarası kalırdı. Şimdi `reissued` önce numaranın yeniden verilip verilmediğine bakar: satırı silinen siparişte numaralar yine 10, 20, 30 ise yeniden verilmiştir, 10, 30 kalmışsa sabittir ve kalem anahtarda kalır. Yeniden verilmişse neredeyse benzersiz birleşimler de denenir (`nearScore`), yinelenen satırlar içerikle eşlenir ve notta yazılır. Kanıt yetmezse anahtar değişmez ama "… ile bakılırsa n satır başka satırla eşleşir" cümlesi çıkar.

**Birden çok aday kazananı geçerse son sözü yine içerik söyler (`duel`).** "Sipariş + Kod" ile "Sipariş + Ad" yarışınca sabit bir öncelik işe yaramaz: kod öncelikliyken kodu düzeltilen ürün, ad öncelikliyken adı değişen ürün "kalktı + eklendi" çıkıyordu. Yalnız birinin eşlediği satır çiftleri tartılır (kayıt eşleme, Fellegi-Sunter): tutan hücre, o sütunda rastgele tutma payı ne kadar küçükse o kadar kanıttır; tutmayan hücre, sütun ne kadar az değişiyorsa o kadar karşı kanıttır. Kodun belirlediği ad, belgenin belirlediği müşteri ikinci kez sayılmaz. Eşitlikte satırları ayıran, sonra kod olan aday seçilir. Aday bazı satırları ayıramıyorsa `widen` onları ayıran bir ya da iki metin sütununu ekler (beden; renk + beden); eklenince eşi kopan satırların geri kalanı aynıysa o sütun durum bilgisidir, eklenmez. Sütun adına bakan liste yoktur.

**Aynı terazi üç yerde daha kullanılır (`torn`: sütun anahtara girince eşi kopan satırların ağırlığı).** Lot anahtarına malzeme kodu ancak kopan satırların geri kalanı da tutmuyorsa eklenir; tutuyorsa kodu düzeltilmiş aynı partidir. Anahtardaki adsız sütun onsuz birebir eşlenen satırları koparıyorsa değişen bilgidir: `guessWith` onsuz yeniden arar, satırlar yine ayrılmazsa hane sayısı sabit sayı sütununu belge no gibi dener ("İş Emri" 72170). Yeniden numaralanan siparişte de aday, kazananın bulamadığı en az bir satırı bulmuyorsa öne geçemez: numara aslında yerindedir, reçetede 40. pozisyonun bileşeni değişmiştir.

**Sınırı:** iki satırı ayıran bilgi hiçbir sütunda yoksa (beden yalnız adda, ad da raporda yok) hangisinin silindiği bilinemez, satırlar notta yazar.

**Aynı satır hem kalkan hem eklenendeyse söylenir (`sameRows`).** Sicili değişen kişide anahtar doğrudur ama satır "kalktı + eklendi" çıkar. Aynı ad kanıt sayılmaz, terazi yine odur (`duel`'deki ağırlık): seyrek değerin tutması kanıt, az değişen sütunun tutmaması karşı kanıttır. Yersiz uyarıyı kesen kapılar:

| Kapı | Neyi eler |
|---|---|
| Eski kod yeni dosyada, yeni kod eski dosyada geçmemeli (`yeniKod`) | Öteden beri var olan başka kayıt |
| Çok satırlı kod bir bütün olarak değişmeli | Siparişin tek satırındaki rastlantı |
| Tutan sütunlar bir satırı tanıtmalı (`tavan`) | Aynı ürünün iki lotu |
| Aynı ad çok numarada geçiyor ve numara kaldığı yerden sürüyorsa yeni kayıttır (`olayli`, `devam`) | Aynen yinelenen sipariş, yeni arıza |
| Hiç değişmeyen, satırdan satıra ayrışan bilgi tutmalı (`sabit`) | Giriş tarihi başka adaş |

Düğme, önerilen anahtar bugün eşlenen hiçbir satırı oynatmıyorsa çıkar. Anahtarın üstünde tek söz durur: ayar dosyası önerisi varsa o, yoksa bu, yoksa rakip anahtar. **Yanlış yol:** satırları kendiliğinden eşlemek. **Sınırı:** başka bilgisi olmayan adaş ayırt edilemez, cümle bu yüzden "olabilir" der; düğmeye basılırsa iki kişi birleşir. Kodu ve adı birlikte değişen satır bulunmaz, raf değişikliği burada söylenmez.

### 6.2.1 Başlık satırı nasıl bulunur?

`findHeader()` çoğu yazı olan ilk geniş satırı seçer. Puantajda bu ters döner: başlık sayıdır (1 … 30), veri yazıdır (X, HT). `headerInfo()` bu yüzden yazılı başlığın üstünde gün dizisi arar (`dayRun`). Altındaki satırlardan ikisi başlığın devamı olabilir: gün adları (`weekdayRow`) ve her günün altında yinelenen etiketler (`subDayRow`: "1 Giriş", "1 Çıkış"). Gün sütunları anahtara girmez.

**Hata ve dersi:** ilk hâli, hücreleri `P` olan ilk kişiyi gün adı satırı sanıp sessizce atıyordu; `P` hem Pazartesi'nin hem "Present"in kısaltmasıdır. Harfe değil sıraya bakılmalı: gün adları ancak takvim sırasıyla ilerliyorsa gün adıdır. İkinci ders: veri sayılmayan her satır söylenmeli (`headMore` → notta, Excel'de, MCP'de); sessiz atlama hatayı da gizler.

Doğru bulunan başlık değişmesin diye arama yalnız onun üstünde yapılır. Yine de yanlışsa kullanıcı satırı seçer: ayarda `headerA` ve `headerB` (0'dan sayılır, Excel'deki 5. satır 4'tür), MCP'de `baslik_satiri_eski` ve `baslik_satiri_yeni` (1'den). Başlığın devamı sanılan satır kayıtsa `subData` (MCP: `alt_satir_kayit`) onu geri alır. Başlık başka ayın dosyasında başka satırdaysa `tableFor` ayardaki sütun adlarını en çok taşıyan satırı bulur.

### 6.2.2 Ayar neden başka rapora taşınmaz?

Ekranda tek bir ayara dokununca o anki bütün durum (eşleştirme, anahtar, ölçü) ayara yazılıyordu. Başka rapor açılınca eski sütun adları aranıyor, hiçbiri bulunmuyor ve "satır farkı yok" deniyordu. Şimdi kullanıcının dokunmadığı kısım işaretlidir (`pairsAuto`, `keyAuto`, `measureAuto`) ve hesaba katılmaz. Dokunduğu kısım yeni dosyalara uymuyorsa `fitSettings` bırakır ve notta söyler; anahtarın bir sütunu eksikse kalan yarısıyla eşleme yapılmaz. MCP'de aynı hatanın türdeşi vardı: olmayan sütun adı sessizce atlanıyordu, artık hata döner.

**Yeri değişen mal ayrı sınıftır (28 Aralık 2026 kararı).** Raf, göz, adres ve lokasyon malın kimliği değil o anki yeridir: ürün + lot (gerekirse depo) satırları ayırıyorsa raf anahtara girmez. Eşlenen satırda yalnız yer farkı varsa `splitMoved` onu `diff.moved`'a ayırır; başka bilgisi de değişen satır Değişenler'de kalır ve "yeri değişti" yazar. Aynı lot bir raporda birden çok rafta duruyorsa raf anahtarda kalır. Bedeli: biten malın aynı lotu başka göze yeni girerse taşınmış görünür. Raf anahtarda olsaydı raf raf sayımda hangi gözün boşaldığı görünürdü, ama taşınırken eksilen miktar gizlenirdi.

`pickKey` tek sütunla başlar, yetmezse ikili ve üçlü birleşimlere bakar ("Depo + Gün" gibi). Tek anahtar hiç yoksa satırlar içeriğe göre hizalanır (`alignRows`): araya giren tek satır, altındakileri "değişti" göstermez. **Sonucu:** 287 gerçek iş kitabında silinen satır ve değişen hücre doğru bulundu (`GERCEK_DOSYA_TESTLERI.md`).

### 6.3 Hesap sürerken ne olur? (0.6.2)

**Neden var:** 300.000 satırlık iki dosyada hesap yaklaşık yarım dakika sürüyor. Eskiden bu sürede önceki dosyaların sonucu soluk hâlde yeni dosya adlarının altında duruyordu. Denemede ekranda yeni dosya adıyla eski dosyanın 180'lik toplamı görünüyordu.

```js
if (!b) show(false); else if (rows > BIG_ROWS) show(true); else busyTimer = setTimeout(() => show(true), 400);
```

20.000 satırı geçen işte sonuç hemen gizlenir ve "599.942 satır karşılaştırılıyor…" yazar. Küçük işte 0,4 saniye beklenir; yoksa her ayar değişikliğinde ekran yanıp sönerdi. **Vazgeç:** Worker hesabın ortasında kimseyi dinlemez. Bu yüzden durdurmak için kapatılıp yenisi açılır (`dropRun`). Sırada bekleyen başka iş varsa yeniden gönderilir. Aynı dosyalarda yalnız ayar değiştiyse eski sonuç ve ayar geri gelir; dosya yeniyse "Karşılaştır" düğmesi çıkar.

### 6.4 Aylar: neden sabit eşik yok?

Her ay %20 oynayan kalemin %25 artması olağandır; her ay %3 artanınki değildir. `findJumps()` kalemi kendi geçmişiyle ölçer: önce o ay herkesin yaptığı ortak hareketi çıkarır (zam ayı), sonra kalemin öteki aylardaki ortancasına ve yayılımına bakar. Sapma yayılımın 4 katını ve %10'u geçerse ve kalem bunu daha önce hiç görmemişse listeye girer. Ortalama yerine ortanca kullanılır, çünkü tek bir sıçrama ortalamayı kendine çeker ve kendini gizler. En az dört ay ister: üç ayda iki değişim olur, birine bakıp öbürüne "olağan dışı" denemez.

**Sıfır ayrıca aranır.** Sıfırın oranı hesaplanamaz, adım atlanır; bu yüzden sıfıra düşen kalem eskiden "Seyrinde" görünüyordu. `sifirOlayi()` son sıfır dönemini bulur. Kalem ayrı ayrı üç kez sıfır görmüşse kesikli satan kalemdir ve listeye girmez: bir kez istisna olabilir, "olağanı bu" demek için bu olaydan başka en az iki örnek aranır. Eski düzeyine dönen kalem "geri döndü", başka düzeye dönen kalem döndüğü ayda sıçramış sayılır.

**Ay sırası addan gelir.** Yıl varsa (`2026`, `Kasım 26`, `11.26`) sıra yıldandır. Yıl yoksa Kasım, Aralık, Ocak gibi tek kesintisiz dizi yıl sonunu geçmiş sayılır. Arada yalnız bir iki ay eksikse ya da 12 ayın hepsi varsa mali yıl mı takvim yılı mı bilinemez: takvim sırası kullanılır, not çıkar, ilk ay seçilir. Ay sonu günü (`Ocak 31`) yıl sanılmasın diye iki haneli yıl gelecek yılı geçemez.

Dönem sütunu iki sürüm kıyasında satırı tanıtır, Aylar'da `09.2026` ya da `9` yazılmışsa tanıtmaz (`compare`'e `series` geçilir); kalem dosyadaki dönemlerin toplamıyla izlenir. Tanıtsaydı her dosyası kayan "son 3 ay"ı taşıyan raporda her kalem × dönem birkaç dosyada görünür, sıçrama kaçardı. `9/2026` ve `2026-09` metin olduğu için anahtara girer; bu bilinen sınırdır.

### 6.5 Fiyat mı, miktar mı?

Dosyada miktar × birim fiyat = tutar ise fark ikiye bölünür. Miktar etkisi = (yeni − eski miktar) × eski fiyat; fiyat etkisi = (yeni − eski fiyat) × yeni miktar. İkisinin toplamı tam olarak farkı verir. İkisi birden değişince doğan ortak pay fiyata yazılır; bu bir seçimdir, sorulursa söyle.

## 7. Şunu değiştirmek istersem

| İstek | Dokunulacak yer (sırayla) |
|---|---|
| Yeni bir "toplam" sözcüğü tanınsın | `core.js` → `TOTAL_RE`, sonra `tests/core.test.mjs` |
| Ekrandaki bir cümle değişsin | `web/js/i18n.js` (iki dilde), sonra `tests/i18n.test.mjs` |
| Sıçrama eşiği | `sicrama.js` → `CUT` (%10) ve `K` (4 kat), sonra `tests/sicrama.test.mjs` |
| "Büyük dosya" sınırı | `app.js` → `BIG_ROWS` |
| Dosya boyutu sınırı | `read.js` → `LIMITS` (200 MB, .xls için 60 MB) ve `drop.hint` metni |
| Farklar Excel'ine sayfa | `export.js` → `diffSheets`, metinler `i18n.js` |
| Yeni sürüm | `mcp/package.json`, `package-lock.json`, `server.mjs`, `RELEASE_NOTES.md`, `DURUM.md` aynı sayı; `node tools/durum-kontrol.mjs` denetler |

## 8. Yayın

`main` dalına giren değişikliği Cloudflare kendisi yayımlar (`wrangler.jsonc`; statik dosyalar, sunucu kodu yok). `web/_headers` güvenlik başlıklarını verir: sayfa yalnız kendi adresinden dosya yükleyebilir. `/js/*` her açılışta tazelik sorar; yayından sonra eski kodla yeni sayfa karışmaz. `DURUM.md`'deki sürüm artınca kurum paketi GitHub'da kendiliğinden oluşur ([KURULUM.md](../KURULUM.md)).

## 9. Testler ve ölçülmüş sayılar

| Kontrol | Neyi yakalar | Komut |
|---|---|---|
| 208 birim testi (20 dosya) | Yanlış eşleme, kapanmayan köprü (1.000 rastgele çift), sayı ve tarih okuma, MCP | `cd mcp && npm test` |
| Arayüz testi | Gerçek tarayıcıda ayar, telefon görünümü, İngilizce, hesap sürerken bekleme ve vazgeçme | `python3 tests/arayuz_test.py` |
| Ortak ekran testi | Çip, liste ve köprü aynı sayıyı söylüyor mu; rastgele kullanım | CI'da, `tests/ekran/` |
| Hoyrat testi | Saçma yazı, bozuk ve dev dosya, art arda basma | haftada bir, `hoyrat.yml` |

**Ölçülenler**

| Ne | Sonuç |
|---|---|
| Gerçek dosya | 11 kamu ve kurum dosya çifti; 5'inin sonucu ayrı bir hesapla (pandas) aynı |
| Gerçek iş kitabı | 287 dosyada çökme yok, bilinen değişiklik hepsinde bulundu |
| Aylar | Yerleştirilen 826 sıçramanın 825'i bulundu |
| 300.000 satır × 7 sütun, iki CSV (24 Aralık 2026) | İşlemci süresi önce 14,0 ve 16,7 sn, sonra 8,8 ve 9,6 sn (ikişer ölçüm, aynı makine). Duvar saati makinenin doluluğuna göre 16–35 sn |
| 70 MB, 225 sütun, iki dosya | Yaklaşık 2 dakika (22 Aralık 2026) |

Hızlanma sonucu değiştirmesin diye eski ve yeni kod yan yana çalıştırıldı: 200.000 değer ve 3.000 rastgele dosya çiftinde çıktı aynı.

**Şöyle daha iyi olur:** Hesabın yalnız satır sayısı yazılıyor, yüzdesi yazmıyor. Worker adım adım haber verirse ("sütunlar okundu, satırlar eşleniyor") uzun beklemede daha rahat olur.

## 10. Sorun giderme

| Belirti | Olası neden | Ne yap |
|---|---|---|
| "Ortak sütun yok" | Sütun adları tamamen farklı ya da yanlış sayfa seçili | Sayfayı değiştir ya da ayardan elle eşle |
| Her satır "kalktı ve eklendi" | Anahtar iki dosyada farklı yazılmış ("001" ve "1") | Uyarıdaki "Bu ayarı aç" |
| Ayar dosyasıyla çok sayıda "kalkan" ve "eklenen" çıkıyor | Eski sürümün yazdığı anahtarda değişen bir sütun var (Durum, Raf) | Durum, tarih ya da raf gibi sütunda sonucun üstünde uyarı ve "Öneriye geç" çıkar. Belge no'su yenilenen listede çıkmaz: "Değiştir" ile bak |
| Toplam yazmıyor, soru soruyor | Sütunun tutar mı fiyat mı olduğu anlaşılamadı | Düğmeyle söyle; ayar dosyasına girer |
| Özet "Kesin değil" diye başlıyor | Dosyada #YOK ya da #BAŞV! var | Kaynak dosyada o hücreleri düzelt |
| Uzun süre "karşılaştırılıyor" | Yüz binlerce satır ya da yüzlerce sütun | Bekle ya da Vazgeç; gereksiz sütunları sil |
| `npm test` "Cannot find package" | Bağımlılık kurulmamış | `cd mcp && npm ci` |

**Ya şöyle olsaydı?** *1.000 kişi aynı anda:* herkes hesabı kendi bilgisayarında yapar; Cloudflare yalnız dosya sunar. *Veri 10 kat:* 8 milyon hücre sınırında durur ve söyler. *Hesap eklenseydi:* sunucu, veritabanı ve rapor verisini saklama sorumluluğu gelirdi; "dosyan çıkmaz" sözü biterdi.

## 11. Bilinen sınırlar

- Hücre biçimi karşılaştırılmaz. Formül yerine elle yazılmış sayı uyarılır ama formülün kendisi karşılaştırılmaz.
- Şifreli dosya açılmaz.
- İki sürümde kod yazımı değişmişse ("1.1.1" → "V1.1.1") satırlar kendiliğinden eşleşmez.
- Serbest biçimli, tablo olmayan sayfada başlık yanlış bulunabilir; "Karşılaştırma ayarları"ndan elle seçilir.
- Kodu değişen satır kendiliğinden eşlenmez, söylenir. Adı da değişmişse söylenmez.
- Çok büyük dosyada sınır tarayıcının belleğidir.

## 12. Mülakat soruları

**"Neden hücre hücre karşılaştırmadın?"** Raporda satır sırası değişir. Konuma bakınca araya giren tek satır, altındaki her şeyi "değişti" yapar. Anahtara bakınca yalnız gerçekten değişen çıkar.

**"Köprünün doğru olduğundan nasıl eminsin?"** Eşleşen bütün satırların farkını topluyorum, yalnız "değişti" denenleri değil; eşitlik bu yüzden cebirsel olarak doğru. 1.000 rastgele çiftle test ediliyor, 5 gerçek çiftin sonucu da ayrı bir programla aynı çıktı.

**"Kodu yapay zekâ yazdıysa sen ne yaptın?"** Aracın neyi cevaplayacağını ve hangi davranışın kabul edilebilir olduğunu belirledim. Artış ve azalışın ayrı yazılması, baştaki sıfırın varsayılan olarak ayrı sayılması, belirsiz sayıda tahmin yerine soru sorulması benim kararım; hepsi tarihiyle kayıtlı. Kod değil, davranış benim sorumluluğum: kararı ve gerekçesini savunabilirim.

**"En çok zorlandığın hata?"** Kendi ürettiğimiz verilerle 76 test yeşildi; ilk 11 gerçek dosya çiftinin sekizi yanlış ya da anlamsız çıktı. Ders: test verisini kodu yazan üretirse aynı yanlış varsayımı iki kez yaparsın.

**"Zayıf yanı ne?"** Tarayıcının belleği sınır. 300.000 satırda yarım dakikaya varan bekleme var; artık ne yapıldığı yazıyor ve durdurulabiliyor ama yüzde göstermiyor.

**"Bugün baştan yapsan?"** Gerçek kamu dosyalarını ilk gün indirirdim. Başlık bulma, sıra numarası ve sayı yazımı kuralları o dosyalardan çıktı.

## 13. Kendini test et

<details><summary>1. "Kod + Tutar" iki dosyada da tek. Neden anahtar olmamalı?</summary>Tutar değişince anahtar değişir; satır "kalktı ve eklendi" görünür.</details>

<details><summary>2. Yüzde sütununda tolerans 0,5 ne demek?</summary>0,5 puan. Değer içeride 0,15 diye durur ama ekranda %15 görünür; kullanıcı gördüğü birimde yazar.</details>

<details><summary>3. Hesap sürerken Vazgeç'e basınca neden Worker kapatılıyor?</summary>Hesabın ortasındaki Worker mesaj dinlemez; durdurmanın yolu kapatıp yenisini açmaktır.</details>

<details><summary>4. Zam ayında bütün fiyatlar %30 arttı. Neden 500 kalem listeye girmiyor?</summary>Ortak hareket (ortanca) önce çıkarılır; listede ondan fazla sıçrayanlar kalır, ortak artış tek cümleyle söylenir.</details>

<details><summary>5. "1,250" Türkçe mi İngilizce mi?</summary>Sütunun bütün değerlerine, sonra öbür dosyadaki sütuna bakılır; ikisi de belirsizse sorulur.</details>

**Elle alıştırma:** `core.js` içindeki `TOTAL_RE`'ye "Dip Toplam" ekle, `tests/core.test.mjs`'e bir satırlık test yaz, `npm test` çalıştır.
**Bozarak öğren (yerel kopyada):** `bridge()` içinde `changedSum += x - y` satırını `changedSum += x` yap; köprü testinin kızardığını gör, geri al.
**5 dakikalık demo:** Örnekle aç → özet cümlesini oku → grafikte yeni satırların payını göster → ayardan depoya göre dağıt → farklar Excel'ini indir → "Aylar" ekranına geç.

## 14. Kavram sözlüğü

| Terim | Sade anlamı |
|---|---|
| Anahtar | Satırı tanıtan sütun; kalemin sicil numarası |
| Köprü (şelale) | Eski toplamdan yeni toplama adım adım giden grafik |
| Tolerans | Fark sayılmayacak kadar küçük oynama |
| Ortanca | Sıraya dizince ortada kalan değer; tek uç değerden etkilenmez |
| Worker | Hesabı arka planda yapan ikinci çalışan |
| MCP | Claude'un bu aracı kullanmasını sağlayan ortak bağlantı biçimi |
| CI | Her değişiklikte testleri GitHub'da çalıştıran düzen |
| CSP | Sayfanın hangi adreslerden dosya alabileceğini sınırlayan kural |

## 15. Değişiklik günlüğü

- **29 Aralık 2026 · 0.8.0:** Kodu değişen satır için cümle ve düğme; aylık puantajda başlık, başlık satırını elle seçme; sayı yazılmış boyutlar (dönem, masraf çeşidi) anahtara girer; ayar başka rapora taşınmaz. Dersler: yeni düğme, uygulandığında hangi satırların oynayacağı hesaplanmadan gösterilmemeli; sütunun türüne dosya başına değil, karşılaştırılan bütün dosyalar için birlikte karar verilmeli (1,2 ay sanılmıştı).
- **28 Aralık 2026 · 0.7.0:** Kod ve anahtar sütunu metin; tarih yazımları genişledi, tanınmayan söylenir; kalemli siparişte doğru anahtar ve anahtarın ekranda yazması; bozuk CSV satırı bildirilir; sondaki eksi.
- **24 Aralık 2026 · 0.6.2:** Hesap sürerken eski sonuç gizlenir, satır sayısı ve Vazgeç çıkar; sütun profili tek geçişte. Belge `PROJE_REHBERI.md` adından `PROJE.md`'ye geçti, bugünkü koda göre yeniden yazıldı.
- **23 Aralık 2026 · 0.6.0, 0.6.1:** Aylar ekranı; başlıksız liste, hata hücresi, depo-gün anahtarı, `.xls` adlı web sayfası, birleşik hücre.
- **22 Aralık 2026 · 0.3.0–0.5.0:** Gerçek dosyalarla sınama, `.xls`, satır numarası, sütun toplanır mı, filtre, fiyat/miktar ayrımı, bütün sayfalar. CSV okuma ortak pakete geçti.
- **19 Aralık 2026 · 0.2.0:** İki anlamlı sayıda soru; MCP klasör verilmeden dosya okumaz.
- **14 Aralık 2026:** Çok gözlü inceleme ve kullanıcı kararları (K14, K19, K58, K61). Ders: aynı sayı dört yerde ayrı hesaplanıyordu; köprü ve liste artık aynı kuralı (`numSame`) kullanır. Lisans Apache-2.0 oldu.
- **28 Kasım 2026 · 0.1.1:** Farklar Excel'inde binlik ayraç (Windows Excel denemesinin bulgusu).
- **26 Kasım 2026 · 0.1.0:** İlk sürüm.
