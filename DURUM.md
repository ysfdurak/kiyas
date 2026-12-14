# Durum

Bu tablo projenin şu anki gerçek durumudur; ayrıntı `docs/` altındaki proje rehberindedir.
Her sürümde ya da doğrulamada güncellenir; `tools/durum-kontrol.mjs` CI'da tutarlılığını denetler (şablon: ysfdurak.com/sablonlar/durum).

| Alan | Değer |
|---|---|
| **Sürüm** | 0.1.2 |
| **Son doğrulama** | 2026-12-14 · çok gözlü incelemenin kalan maddeleri (K24, K30, K32, K33, K34, K42, K43, K51, K52, K60, K72); `npm test` 54 test, `tests/arayuz_test.py` gerçek Chromium (390 px telefon dahil) · önceki: 2026-12-14 72 küme düzeltmeleri ve kullanıcı kararları |
| **Test** | `npm test` (sınır durumlar, tarama bulguları, i18n kataloğu) · `python3 tests/arayuz_test.py` (Playwright, CI'da) |
| **Demo** | https://kiyas.ysfdurak.com/ |
| **Yayın** | Cloudflare Workers (statik varlık, `cf-derleme.yml`) |
| **Bilinen sınır** | Tarayıcıda çalışır; çok büyük dosyalarda bellek sınırı. |
| **Sonraki adım** | Kullanıcı kararı bekleyen iki madde: K58 ("15%" metni 0,15 mi 15 mi), K61 (köprüde artış/azalış ayrımı). Sonra V1.1 fiyat/miktar etkisi (K55). |

Commit bilgisi bilerek bu tabloda yok: belge kendi commit'ini yazamaz; doğrulanan commit, CI çalıştırmasının özetinde görünür.
