# Sürüm notları

## 0.1.2 · 8 Aralık 2026 (ortak arayüz)

- **Claude ile kullan (MCP).** MCP sunucusu vardı ama başlıkta bağlantısı yoktu; artık kardeş araçlarla aynı yerde.
- **Kaynak kod.** Depo bağlantısı bütün portföyde aynı adla (ysfdurak.com `docs/ORTAK_ARAYUZ.md`).
- **Klavye.** Telefonda yana kayan köprü grafiği klavyeyle odaklanıp kaydırılabiliyor (axe: scrollable-region-focusable).
- **Dokunma alanı.** Başlık bağlantıları telefonda 44 px.

## Yayınlanmamış · Aralık 2026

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
