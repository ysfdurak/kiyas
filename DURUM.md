# Durum

Bu tablo projenin şu anki gerçek durumudur; ayrıntı `docs/` altındaki proje rehberindedir.
Her sürümde ya da doğrulamada güncellenir; `tools/durum-kontrol.mjs` CI'da tutarlılığını denetler (şablon: ysfdurak.com/sablonlar/durum).

| Alan | Değer |
|---|---|
| **Sürüm** | 0.6.2 |
| **Son doğrulama** | 2026-12-24 · Büyük dosyada hesap sürerken eski sonuç görünmez, Vazgeç çalışır (`tests/arayuz_test.py`, KIY-06 bölümü; 300.000 satırlık iki CSV ile de denendi); hızlanan sütun profili eskisiyle 200.000 değerde ve 3.000 rastgele dosya çiftinde aynı sonucu verdi; `npm test` 155 · önceki: 2026-12-23 · Aylar: yerleştirilen sıçramaların 825/826'si bulundu, 6 aylık gerçek emtia fiyatı. ABD tarihli CSV ile Excel kıyası düzeldi; İngilizce arayüz ve Excel çıktısı 25 gerçek dosya çiftiyle tarandı. Fiyat/miktar ayrımı 120 dosyada ayrı hesapla aynı. Sütun toplanır mı (tests/sutun-turu.test.mjs, 284 gerçek iş kitabı). Büyük sürüm değişimi: 4 gerçek çift ve 216 ağır değişim (`docs/GERCEK_DOSYA_TESTLERI.md`). 0.3.0: 11 gerçek dosya çifti, beşi bağımsız hesapla aynı (`docs/GERCEK_DOSYA_TESTLERI.md`). Satır numarası, yer değiştirme ve dosya sınırı (tests/yer-degistir.test.mjs, arayuz_test.py). 2026-12-19 · Kullanıcı kararları: iki anlamlı sayı sütunu öbür dosyadaki aynı sütunun yazımıyla okunur, o da belirsizse sorulur (ekran düğmesi, ayar dosyası `styles`, MCP `sayi_yazimi`); ortak ekran testi (`tests/ekran/ekran.json`) CI'da, 10 denetim 0 bulgu, bozuk sürümde (çip sayısı +1) kırmızı; `npm test` 72, arayüz testi temiz · önceki: 2026-12-19 · Tur 2: 15 haneden uzun tam sayılar (sipariş, kart no) haneleriyle karşılaştırılır; son hanesi farklı iki değer artık "aynı" sayılmıyor, uzun numaralı anahtarlar karışmıyor (`tests/tur2.test.mjs`); TR/EN, 1280/390 px, dosya adında HTML denendi · önceki: 2026-12-18 · Ön test: iki dosyanın sayı yazımı farklıyken (1,250.50 ↔ 1.250,50) değişmeyen satır "değişti" sayılmıyor; iki anlamlı yazım ("1,250") nasıl okunduğu notla söyleniyor (ekran, Excel, MCP); 200.000 satırlık dosya artık çökmüyor (bağımsız hesapla 200 değişen, 40 kalkan, 1 eklenen, fark −200.115,62 birebir); `npm test` 65 test, `arayuz_test.py` temiz · önceki: 2026-12-14 · kullanıcı kararları 2. tur: K58 ("15%" = 0,15, yüzde sütununda fark puan, tolerans puan), K61 (köprüde artış/azalış ayrı yazılır); `npm test` 65 test, `tests/arayuz_test.py` gerçek Chromium (390 px telefon dahil) · önceki: 2026-12-14 kalan maddeler (K24, K30, K32, K42, K43, K51, K60, K72) |
| **Test** | `npm test` (sınır durumlar, tarama bulguları, i18n kataloğu) · `python3 tests/arayuz_test.py` (Playwright, CI'da) · `tests/ekran/ekran_testleri.py --ayar tests/ekran/ekran.json` (ortak ekran testi, CI'da) |
| **Demo** | https://kiyas.ysfdurak.com/ |
| **Yayın** | Cloudflare Workers (statik varlık, `cf-derleme.yml`) |
| **Bilinen sınır** | Tarayıcıda çalışır; çok büyük dosyalarda bellek sınırı. |
| **Sonraki adım** | Kullanıcı kararı bekleyen madde yok. |

Commit bilgisi bilerek bu tabloda yok: belge kendi commit'ini yazamaz; doğrulanan commit, CI çalıştırmasının özetinde görünür.
