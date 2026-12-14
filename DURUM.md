# Durum

Bu tablo projenin şu anki gerçek durumudur; ayrıntı `docs/` altındaki proje rehberindedir.
Her sürümde ya da doğrulamada güncellenir; `tools/durum-kontrol.mjs` CI'da tutarlılığını denetler (şablon: ysfdurak.com/sablonlar/durum).

| Alan | Değer |
|---|---|
| **Sürüm** | 0.1.2 |
| **Son doğrulama** | 2026-12-14 · çok gözlü kullanıcı incelemesi (72 küme) düzeltmeleri ve kullanıcı kararları (K14 baştaki sıfır ayarı, K19, K38 telefon); `npm test` 48 test, `tests/arayuz_test.py` gerçek Chromium 58 kontrol (390 px telefon dahil) · önceki: 2026-12-08 ortak ajan 0 bulgu |
| **Test** | `npm test` (sınır durumlar, tarama bulguları, i18n kataloğu) · `python3 tests/arayuz_test.py` (Playwright, CI'da) |
| **Demo** | https://kiyas.ysfdurak.com/ |
| **Yayın** | Cloudflare Workers (statik varlık, `cf-derleme.yml`) |
| **Bilinen sınır** | Tarayıcıda çalışır; çok büyük dosyalarda bellek sınırı. |
| **Sonraki adım** | Ürün kararı bekleyen görünüm maddeleri (K24 dikey köprü, K30 para ondalığı, K32 TR tarih biçimi, K33/K34 adlandırma, K60 sıralama…); haftalık güncellik taramasında gözden geçirilir. |

Commit bilgisi bilerek bu tabloda yok: belge kendi commit'ini yazamaz; doğrulanan commit, CI çalıştırmasının özetinde görünür.
