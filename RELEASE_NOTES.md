# Sürüm notları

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
