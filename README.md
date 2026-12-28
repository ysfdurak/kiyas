# Kıyas

**Why doesn't the total match?** Compare two versions of the same Excel or CSV report, matched on a key instead of row position, and get one sentence that explains the difference: how much comes from new rows, removed rows and changed values. Runs in your browser; files never leave your computer.

[![Live demo](https://img.shields.io/badge/live%20demo-try%20it-0f766e)](https://kiyas.ysfdurak.com/?lang=en)
[![MCP server](https://img.shields.io/badge/MCP-server-6b46c1)](docs/MCP.md)
[![Tests](https://github.com/ysfdurak/kiyas/actions/workflows/test.yml/badge.svg)](https://github.com/ysfdurak/kiyas/actions/workflows/test.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

[![Kıyas MCP server – quality and maintenance score on Glama](https://glama.ai/mcp/servers/ysfdurak/kiyas/badges/card.svg)](https://glama.ai/mcp/servers/ysfdurak/kiyas)

![Kıyas: two monthly cost reports compared, total bridge and changed rows](docs/media/demo.webp)

| Total bridge: where the change comes from | Every changed value, old → new |
|---|---|
| ![Summary and total bridge](docs/media/summary.webp) | ![Changed rows](docs/media/changes.webp) |

**Key suggestion** · renamed columns · title and "Total" rows handled · Turkish and English number formats · differences workbook · reusable settings · MCP

**→ [Full description in English](#english)** · Türkçe açıklama aşağıda.

---


Aynı raporun iki sürümünü (Excel ya da CSV) satırları **anahtara göre** eşleştirerek karşılaştırır ve "toplam neden tutmuyor?" sorusunu tek cümleyle cevaplar: farkın ne kadarı yeni satırlardan, ne kadarı kalkan satırlardan, ne kadarı değişen değerlerden geliyor.

**Canlı:** https://kiyas.ysfdurak.com · [English](#english)

- **Dosyaların bilgisayarından çıkmaz.** Karşılaştırma tarayıcıda yapılır, sunucu yoktur.
- **Satır sırası önemli değil.** Hücre hücre değil, anahtara göre eşleşir; araya bir satır girince altındaki her şey "değişti" görünmez.
- **Anahtarı kendisi önerir:** iki dosyada da satırı benzersiz kılan en kısa sütun kombinasyonu (en çok 4). Tutar gibi değer sütunları anahtara girmez. Birden çok birleşim satırları ayırıyorsa değeri iki dosyada aynı kalan seçilir: kalemli siparişte "Sipariş No + Durum" değil "Sipariş No + Kalem". SAP, Logo ve WMS başlıkları (Satınalma blg., Teslimat, SAS, Sip. Ref, Lot) tanınır; durum, son hareket, termin ve saatli zaman damgası ancak başka ayırıcı yoksa anahtara girer. Belge ve kalem sütunu birlikte varsa (Teslimat + Klm.) ikisi birden anahtardır. İki birleşim aynı satırı başka satırlarla eşliyorsa satırın geri kalan hücrelerine bakılır: kalem no'su her ay yeniden verilen listede numara değil içerik kazanır ("Sipariş No + Durum" özeti, kalemi silinip yeniden numaralanan sipariş).
- **Anahtar bir tahmindir, sessiz kalmaz:** sonucun üstünde "Satırlar Teslimat + Klm. ile eşleştirildi. [Değiştir]" yazar; ikinci en iyi aday başka sonuç veriyorsa aynı satırda "Yalnız Teslimat ile bakılırsa 12 satır başka satırla eşleşir" der. Excel çıktısında ve MCP yanıtında da aynı cümle var. Elle seçtiğin anahtar aynı başlıklı raporlarda kendiliğinden kullanılır; yalnız sütun adları, yalnız bu tarayıcıda saklanır, "Otomatik ayara dön" ile unutulur. Yinelenen anahtar varsa açıkça söyler.
- **Yeniden adlandırılmış sütunu bulur** ("Tutar" → "Tutar (TL)") ad ve değer benzerliğiyle.
- **Toplam köprüsü:** eski toplam + yeni satırlar ± değişen satırlar − kalkan satırlar = yeni toplam. Her zaman kapanır; istersen bir sütuna (depo, kategori) göre dağıtır. "Değişen satırlar" çubuğu net tutarı gösterir; altında ve özet cümlesinde artış ve azalış ayrı yazılır ("8 satırda Tutar arttı +120.900 · 4 satırda azaldı −25.990"), birbirini götüren büyük hareketler gizli kalmaz. Excel Özet'te iki satırdır.
- **Gerçek rapor dosyalarını okur:** üstteki rapor başlığını ve boş satırları atlar, "Genel Toplam" satırını ayırır, Türkçe sayı (1.234,56) ve tarih biçimlerini, Excel tarihlerini anlar. İki anlamlı sayıda ("1,250") öbür dosyadaki aynı sütunun yazımını kullanır; o da belirsizse hangi yazım olduğunu sorar, seçim ayar dosyasına yazılır.
- **Tarih yazımları:** aşağıdaki yazımlar aynı gün sayılır, iki dosyada farklı yazılmış olsa da "değişti" çıkmaz.
  - Yıl başta: `2026-01-11`, `2026/01/11`, `2026.01.11`, saatli `2026-01-11 14:30`, bitişik `20260111`.
  - Gün başta: `11.01.2026`, `1.1.2026`, `11/01/2026`, `11-01-2026`; iki haneli yılla `11.01.26`, `11/01/26`, `11-01-26` (noktalı ve tireli yazımda ay iki haneli olmalı).
  - Ay adıyla (Türkçe ve İngilizce, tam ya da üç harf, büyük küçük harf fark etmez): `1 Ocak 2026`, `11 Oca 2026`, `11-Jan-26`, `11 January 2026`, `January 11, 2026`.
  - Excel tarih hücresi ve Excel seri numarası (`46033`): seri numarası yalnız öbür dosyada aynı sütun tarihse tarihe çevrilir ve bu notla söylenir (1950-2099 arası, 1900 tarih sistemi).
  - İki haneli yıl: 00-69 → 2000-2069, 70-99 → 1970-1999.
  - `01.02.2026` gibi iki türlü okunabilen tarihte gün öndedir (1 Şubat); eğik çizgili ve tireli yazımda sıra sütundaki değerlerden (13'ten büyük gün) ve öbür dosyadan anlaşılır. Aynı sütunda iki sıra karışıksa (`13.01.2026` ile `01.13.2026`) tahmin edilmez, notla söylenir.
  - Kod gibi de okunabilen yazımlar (`05-03-02`, `05.03.02`, `10-04-2010`, `2026.04.11`, `2026/11/27`): raf adresi, sürüm, lot ve belge no aynı kalıptadır. Böyle bir sütun yalnız adı tarih diyorsa (Tarih, Vade, Termin, Date) ya da öbür dosyadaki karşılığı kesin tarihse tarih sayılır; kuşkuda metin kalır ve her değişiklik gösterilir.
  - İki dosyada da böyle ama farklı yazılmışsa (`27.01.26` ve `2026/01/27`) ve günlerin en az yarısı ortaksa sütun tarihtir; ortak değilse metin kalır ve notla söylenir.
  - Takvimde olmayan gün (`30.02.2026`) tarih değildir. Yıl başta iki haneli yazım (`26-01-13`) sütundan anlaşılırsa tarih sayılmaz, notla söylenir.
  - Listede olmayan yazım (ör. `2026 Ocak 11`, `Q1 2026`) tarih sayılmaz: sütun "tarih olarak tanınmadı, metin olarak karşılaştırıldı" notuyla bildirilir.
- **Sayı yazımları:** sondaki eksi (SAP: `1.234,56-`), parantez (`(1.234,56)`) ve Unicode eksi negatif okunur. Adı sürüm, versiyon ya da revizyon ile biten sütunda `1.1` ile `1.10` iki ayrı sürümdür.
- **Bozuk harf söylenir:** harf kodlaması iki kez çevrilmiş CSV'de ("Ağrı" yerine "AÄŸrÄ±") kaç yerde bozulduğu ve bir örnek yazar.
- **Anahtar ve kod sütunu metindir:** `1E3` ile `1000`, `+123` ile `123` ayrı kodlardır; üslü yazım ve işaret hiçbir zaman eşlenmez (adı kod, no, id olan değer sütununda da). Anahtarda aynı sayılan yazım farkları (baştaki ve sondaki boşluk, `123` ile `123,0`, `1013` ile `1.013` ve `1 013` (hangi Unicode boşluğuyla yazılırsa yazılsın), tarih yazımı; ayarla büyük/küçük harf ve baştaki sıfır) kaç satırda geçtiği ve örnekleriyle gösterilir. Anahtar kendiliğinden birden çok sütuna genişlerse hangi sütunun neden yetmediği yazar.
- **Yalnız yazımda ayrışan anahtar söylenir:** `1.013E3`, `+1013`, `1013 TL`, `1,013` ile `1013` eşlenmez ama kaç satırda ve hangi örneklerle ayrıştığı not olarak çıkar.
- **Kodu değişen satır söylenir:** aynı kişi, müşteri ya da ürün hem Kalkanlar'da hem Eklenenler'deyse (sicil no'su değişmiş ya da boş kalmış) sonucun üstünde sayısı, bir örnek ve değişen sütun yazar; başka satırı bozmadan düzelten bir anahtar varsa düğmesi çıkar. Bu bir ipucudur, kesin değildir: adı, bölümü ve görevi aynı iki ayrı kişi başka bilgi yoksa ayırt edilemez. Kodu ve adı birlikte değişen satır yazılmaz.
- **Başlık satırı kendiliğinden bulunur, elle de seçilir:** üstteki rapor adı atlanır; gün sütunları `1 … 30` ya da `01.09` olan puantaj, altındaki gün adı ve "Giriş | Çıkış" satırıyla tanınır; başlığın devamı sayılan satır notta yazar. Yanlışsa "Karşılaştırma ayarları"ndan iki dosya için ayrı ayrı seçilir.
- **Bozuk CSV satırı sessizce okunmaz:** alan sayısı başlıkla tutmayan satır sütunları kaydırmasın diye alınmaz; kaç satır olduğu, satır numaraları ve toplamların eksik olduğu yazar. Öbür dosyadaki karşılığı "kalkan" ya da "eklenen" sayılmaz, o da kıyasın dışında kalır. Kapanmayan tırnak ve başlıkla uyuşmayan dosya nedeni yazılarak geri çevrilir.
- **Farklar Excel'i:** Özet, Değişenler (eski/yeni/fark, değişen hücre sarı), Eklenenler, Kalkanlar. Metinler metin hücresi olarak yazılır; `=` ile başlayan bir değer formül olarak çalışmaz.
- **Yüzde sütunları:** "15%" ve "%15" metni 0,15 okunur; Excel'de %15 biçimli hücre (değeri 0,15) ile aynı sayılır, CSV ile Excel karışık olsa da yanlış "değişti" çıkmaz. Hücrelerin yarıdan çoğu yüzde metni ya da Excel yüzde biçimiyse sütun yüzde sütunudur: değerler %12 → %15, fark **puan** olarak ("+3 puan") yazılır; ekranda, farklar Excel'inde (puan biçimli sayı) ve MCP'de aynı. Yüzde sütunu köprünün varsayılan ölçüsü olmaz.
- **Tolerans** ekranda görünen birimdedir: tutar sütununda 0,5 → 0,5 TL; **yüzde sütununda puan** olarak uygulanır (0,5 → %12,3 ile %12,7 arası fark yok sayılır, %12 → %13 sayılır). Oran olarak (0,5 = 50 puan) okunmaz.
- **Baştaki sıfır:** "00123" ile 123 varsayılan olarak farklı anahtardır ("001" ile "1" iki ayrı sicil olabilir). Yalnız baştaki sıfırla ayrılan anahtarlar uyarılır; uyarıdaki "Bu ayarı aç" düğmesi ya da ayardaki "Anahtarda baştaki sıfırları yok say" kutusu bunları eşler.
- **Tekrar:** karşılaştırma ayarı (anahtar, sütun eşleştirmesi, seçtiysen başlık satırı, tolerans, büyük/küçük harf, baştaki sıfır) `.json` olarak kaydedilir; gelecek ay aynı ayarla iki dosya bırakılır. Elle eşlenen iki sayısal sütunun toplamları 10 kattan fazla ayrılıyorsa ("Tutar" ↔ "Adet") uyarılır.
- Aynı çekirdek bir MCP sunucusu olarak da çalışır: Claude'a "Şubat ve Mart maliyet raporlarını karşılaştır, toplam neden arttı?" diye sorabilirsin ([MCP.md](docs/MCP.md)).

## Excel'de de yapılmaz mı?

Kısmen. XLOOKUP ve koşullu biçimle ya da Power Query birleştirmesiyle kurulabilir, ama her rapor için elle ve her ay yeniden. Microsoft'un Spreadsheet Compare aracı hücre hücre (konuma göre) karşılaştırır ve yalnız Microsoft 365 Apps for enterprise ile gelir. Kıyas'ın farkı üç şey: anahtar tahmini, kapanan toplam köprüsü ve kaydedilip tekrar kullanılan ayar.

## Dosya türleri

| Dosya | Durum |
|---|---|
| xlsx, xlsm | Okunur (değerler; formül ve biçim değil). Gizli sayfalar listelenir, varsayılan olarak seçilmez |
| csv, txt | Okunur. Ayırıcı (`;` `,` sekme `|`) ve kodlama (UTF-8, Türkçe Windows-1254) kendiliğinden bulunur |
| xls (eski biçim) | Okunur, en çok 60 MB (kamu kurumları hâlâ bu biçimi yayımlıyor). Okuyucu yalnız .xls seçilince yüklenir |
| Şifreli dosya | Okunmaz; uygulama bunu söyler |

## Klasör yapısı

```
web/              Tarayıcı sürümü (Cloudflare'de kiyas.ysfdurak.com)
  js/read.js      Okuyucu: bağımlılıksız xlsx (JSZip ile), CSV ve eski xls (SheetJS ile)
  js/core.js      Çekirdek: başlık bulma, sayı/tarih, sütun eşleştirme, anahtar tahmini, fark, toplam köprüsü
  js/export.js    Farklar Excel'i (bağımlılıksız OOXML yazıcı)
  js/i18n.js      TR/EN metinler ve özet cümlesi; web ve MCP aynı cümleleri kullanır
  js/worker.js    Karşılaştırma Web Worker'da (büyük dosyada sayfa donmaz)
  js/sample.js    Örnek veri: Yıldız Ev & Yaşam depo maliyet raporu (sentetik)
  js/app.js       Arayüz
mcp/              MCP sunucusu (Node, stdio)
tests/            Otomatik testler
docs/             Proje dokümanı (PROJE.md), gerçek dosya testleri, MCP kurulumu
```

## Geliştirme

```bash
cd mcp && npm install && npm test     # çekirdek, okuyucu, Excel çıktısı, MCP
npm run web                           # http://localhost:8090
python3 tests/arayuz_test.py          # gerçek tarayıcıda arayüz testi (pip install playwright)
```

## Güvenlik ve gizlilik

- Sayfa dışarıya hiçbir istek atmaz: sıkı içerik güvenlik politikası (`web/_headers`), yazı tipleri depoda, ölçüm ya da analitik yok.
- Dosyadan gelen her değer ekrana kaçışlanarak yazılır. Dosya boyutu ve hücre sayısı sınırlıdır; zip girdileri açılırken sayılır.
- MCP sunucusu yalnız başlatırken verilen klasörlerin altını okur; tek yazan araç yeni bir `.xlsx` yazar, var olan dosyanın üzerine yazmaz.

## Lisans

Bu proje [Apache License 2.0](LICENSE) ile yayınlanır: açık kaynaktır.

- **Serbest:** Kişiler, okullar ve şirketler ücretsiz kullanabilir, değiştirebilir, dağıtabilir ve kendi ürünlerinde kullanabilir. İzin almak gerekmez.
- **Şartlar:** Dağıtılan kopyalarda lisans metni ve [NOTICE](NOTICE) dosyası korunur; değiştirilen dosyalarda değişiklik belirtilir. Lisans "Kıyas" adını ve logosunu kullanma hakkı vermez.
- **Garanti yok:** Yazılım olduğu gibi sunulur. Bağlayıcı olan İngilizce lisans metnidir.
- 14 Aralık 2026'dan önce yayımlanan kod ve paketler PolyForm Shield 1.0.0 ile yayınlanmıştı ve o lisansla kalır; bu tarihten itibaren yayımlanan her şey Apache-2.0'dır.
- Üçüncü taraf bileşenler kendi lisanslarına tabidir: JSZip (MIT), SheetJS (Apache-2.0). Bkz. `web/vendor/README.md`.

**Kurum içinde kullanım:** Tarayıcı sürümü sunucu gerektirmez; `web/` klasörünü kurumunuzun iç ağındaki herhangi bir web sunucusunda (IIS, nginx, Apache) yayınlamanız yeterlidir. Dosyalar kullanıcının tarayıcısında kalır. MCP sunucusu her kullanıcının kendi bilgisayarında çalışır ve ağa çıkmaz.

Kurumunuzda kullanıyorsanız haber verirseniz sevinirim: kurulumda yardımcı olabilir, kurumunuza özel ihtiyaçları birlikte değerlendirebiliriz. İletişim: iletisim@ysfdurak.com

Kullanıyorsanız iki dakikalık [kullanım notu](https://github.com/ysfdurak/kiyas/issues/new?template=1-kullanim.yml) bırakmanız neyin geliştirileceğini belirliyor.

---

## English

Kıyas compares two versions of the same report (Excel or CSV) by matching rows **on a key**, and answers "why doesn't the total match?" in one sentence: how much of the change comes from new rows, removed rows and changed values.

**Live:** https://kiyas.ysfdurak.com/?lang=en

- Your files never leave your computer; the comparison runs in the browser.
- Row order does not matter: rows are matched on a key, not by position.
- Suggests the key itself (the shortest column combination that is unique in both files), finds renamed columns, and flags duplicate keys.
- **Total bridge:** old total + new rows ± changed rows − removed rows = new total; it always closes, and can be broken down by a column such as warehouse or category. The "Changed rows" bar shows the net amount; increases and decreases are written below it and in the summary ("Amount rose in 8 rows +120,900 · fell in 4 rows −25,990"), and as two rows in the Summary sheet.
- Percentages: "15%" and "%15" are read as 0.15, equal to an Excel cell formatted as 15%. In a percentage column the change is shown in points ("+3 pts") on screen, in the workbook and in MCP; the tolerance is applied in points too (0.5 = 0.5 pts).
- Reads real report files: skips title rows above the header, sets aside "Total" rows, understands Turkish and English number formats and Excel dates. For an ambiguous number such as "1,250" it uses the format of the same column in the other file; if that is ambiguous too, it asks you and saves the choice in the settings file.
- **Date formats:** the spellings below count as the same day, even when the two files write them differently.
  - Year first: `2026-01-11`, `2026/01/11`, `2026.01.11`, with time `2026-01-11 14:30`, compact `20260111`.
  - Day first: `11.01.2026`, `1.1.2026`, `11/01/2026`, `11-01-2026`; with a two-digit year `11.01.26`, `11/01/26`, `11-01-26` (with dots or dashes the month must have two digits).
  - Month names (Turkish and English, full or three letters, any letter case): `1 Ocak 2026`, `11 Oca 2026`, `11-Jan-26`, `11 January 2026`, `January 11, 2026`.
  - Excel date cells and Excel serial numbers (`46033`): a serial number is read as a date only when the same column holds dates in the other file, and a note says so (1950 to 2099, 1900 date system).
  - Two-digit years: 00-69 → 2000-2069, 70-99 → 1970-1999.
  - A date that can be read both ways, such as `01.02.2026`, is read day first (1 February); with slashes and dashes the order is taken from the values in the column (a day above 12) and from the other file. If one column mixes both orders (`13.01.2026` and `01.13.2026`), Kıyas does not guess and tells you.
  - Any other spelling (for example `2026 Ocak 11`, `Q1 2026`) is not a date: the column is reported as "not recognised as a date and compared as text".
- **Key and code columns are text:** `1E3` and `1000`, `+123` and `123` are different codes; exponent notation and signs are never matched (also in value columns named code, no or id). Spelling differences that are treated as the same key (leading and trailing spaces, `123` and `123.0`, date format; letter case and leading zeros if turned on) are shown with the number of rows and examples. When the key is widened to several columns automatically, a note names the column that was not enough and why.
- **Differences workbook** (Summary, Changed, Added, Removed); text is written as text cells, so a value starting with `=` never runs as a formula.
- Leading zeros: "00123" and 123 are different keys by default ("001" and "1" can be two records); such pairs are flagged, and "Ignore leading zeros in the key" (one click from the warning) matches them.
- Save the comparison settings as `.json` and reuse them next month.
- The same core runs as a local MCP server for Claude.

### Licence

Released under the [Apache License 2.0](LICENSE): open source.

- **Free:** individuals, schools and companies may use it, change it, redistribute it and build it into their own products. No permission needed.
- **Conditions:** keep the licence text and the [NOTICE](NOTICE) file in copies you distribute and mark files you change. The licence does not grant use of the "Kıyas" name or logo.
- **No warranty:** provided as is.
- Code and packages published before 14 December 2026 were released under PolyForm Shield 1.0.0 and stay under that licence; everything published from that date on is Apache-2.0.

**Running it inside your organisation:** the browser version needs no server; publish the `web/` folder on any internal web server (IIS, nginx, Apache). Files stay in the user's browser. The MCP server runs on each user's own computer and makes no network calls.

If your organisation uses it, I would be glad to hear from you: I can help with setup and discuss your needs. Contact: contact@ysfdurak.com

Using it? A two-minute [usage note](https://github.com/ysfdurak/kiyas/issues/new?template=1-kullanim.yml) decides what gets improved next.

## Kurumda kurulum

Tarayıcıda çalışır; kurum ağındaki herhangi bir web sunucusuna (IIS, nginx) kopyalanması yeter, sunucu programı ya da
veritabanı gerekmez. Kurum paketinde kullanım ölçümü yoktur. Adımlar ve BT için "veri nerede, dışarıya ne gider"
tablosu: [KURULUM.md](KURULUM.md) · paketler: [Sürümler](https://github.com/ysfdurak/kiyas/releases).
Kurumunuzda kullanıyorsanız haber verirseniz sevinirim: iletisim@ysfdurak.com

**Organisation install:** runs in the browser; copy the release package to any internal web server. See
[KURULUM.md](KURULUM.md) (English summary at the end).
