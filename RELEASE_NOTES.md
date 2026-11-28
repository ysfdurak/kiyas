# Sürüm notları

## 0.1.1 · Kasım 2026

- Farklar Excel'inde sayılar binlik ayraçla görünür (Türkçe Excel'de 1.250.000; ayraç Excel'in dil ayarından gelir). Ondalıklı sayılar en fazla 4 basamak gösterilir; değer değişmez. Anahtar sütunları (kod, yıl gibi) biçimlenmez. Windows testindeki bulgu.

## 0.1.0 · Kasım 2026 (ilk sürüm)

- İki Excel (xlsx) ya da CSV dosyasını satırları anahtara göre eşleştirerek karşılaştırma; anahtar, sütun eşleştirmesi ve başlık satırı otomatik.
- Kapanan toplam köprüsü (yeni / değişen / kalkan satırlar) ve boyuta göre dağılım; tek cümle özet.
- Farklar Excel'i, karşılaştırma ayarını kaydet/yükle, TR/EN arayüz, Web Worker.
- MCP: `kiyasla`, `farklari_listele`, `farklari_kaydet`.
- Güvenlik: bağımlılıksız okuyucu ve yazıcı, formül enjeksiyonu yok, boyut sınırları, sıkı CSP.
