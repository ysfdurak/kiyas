# Kıyas MCP sunucusu

Claude Desktop'a (ya da MCP destekleyen başka bir istemciye) eklendiğinde Claude, bilgisayarındaki iki rapor sürümünü karşılaştırabilir, farkın kaynaklarını söyleyebilir ve farkları Excel'e yazabilir.

- **Yerel.** stdio ile çalışır, ağ portu açmaz, internete çıkmaz. VPS gerekmez.
- **Sınırlı erişim.** Yalnızca başlatırken verdiğin klasörlerin altını okur ve oraya yazar.
- **Aslına dokunmaz.** Tek yazan araç `farklari_kaydet`'tir; yeni bir `.xlsx` yazar, var olan dosyanın üzerine yazmaz.
- **Web ile aynı sonuç.** `web/js/` altındaki çekirdeği doğrudan kullanır.

## Kurulum

Gerekenler: [Node.js](https://nodejs.org) 20 veya üstü.

```bash
git clone https://github.com/ysfdurak/kiyas
cd kiyas/mcp
npm install
npm test        # isteğe bağlı
```

`claude_desktop_config.json` dosyasına ekle (yolları kendine göre değiştir):

```json
{
  "mcpServers": {
    "kiyas": {
      "command": "node",
      "args": ["C:\\Kullanicilar\\yusuf\\kiyas\\mcp\\server.mjs", "C:\\Kullanicilar\\yusuf\\Belgeler\\Raporlar"]
    }
  }
}
```

İlk argümandan sonrakiler **izinli klasörlerdir**. Hiç vermezsen dosya erişimi kapalıdır: dosya okuyan ve yazan araçlar "Dosya erişimi kapalı" hatası verir (19 Aralık 2026; önceden ev klasörünün tamamı izinliydi).

## Araçlar

| Araç | Ne yapar | Yazar mı? |
|---|---|---|
| `kiyasla` | Özet cümlesi, anahtar ve nedeni, eklenen/kalkan/değişen sayıları, sütun eşleştirmesi, isteğe bağlı boyut dağılımı | Hayır |
| `farklari_listele` | Değişen (eski → yeni, fark; yüzde sütununda "%12 → %15 (+3 puan)"), yalnız yeri değişen (aynı ürün ve lot, başka raf), eklenen ya da kalkan satırlar (en çok 200) | Hayır |
| `farklari_kaydet` | Farklar Excel'i (Özet, Değişenler, Eklenenler, Kalkanlar) | Yalnızca yeni `.xlsx` |

`sicramalari_bul`: dört ve daha çok ayın dosyalarında (`dosyalar`) kendi seyrinden kopan kalemleri bulur; `olcu` ve `dil` alır.

`sayfalari_karsilastir`: iki kitabın bütün görünür sayfalarını birden karşılaştırır, sayfa başına bir satır verir (yalnız `eski`, `yeni`, `dil`).

Kodu değişmiş görünen satır (aynı ad hem kalkan hem eklenende) yanıtın başında söylenir; düzelten bir anahtar varsa yeniden çağrılacak `anahtar` da yazar. Bu bir ipucudur, araç satırları kendiliğinden eşlemez. `anahtar`, `olcu` ya da `boyut`ta dosyada olmayan, `olcu`ya sayı olmayan bir sütun yazılırsa hata ve sütun listesi döner.

Ortak seçenekler: `sayfa_eski`, `sayfa_yeni`, `baslik_satiri_eski` ve `baslik_satiri_yeni` (sütun adlarının bulunduğu satır, Excel'deki gibi 1'den; boşsa kendiliğinden bulunur), `alt_satir_kayit` (notta "veri sayılmadı" denen satır aslında kayıtsa `true`), `anahtar` (sütun adları), `olcu`, `olcu_turu` (`toplanir`: tutar, adet; `toplanmaz`: birim fiyat, oran; boşsa araç anlamaya çalışır), `boyut`, filtre için `en_az`, `en_cok`, `en_az_yuzde`, `yon` (`artan`/`azalan`), `suzgec_alani` (`fark`/`eski`/`yeni`; yalnız listeleme ve kaydetmede), `tolerans` (yüzde sütunlarında puan: 0.5 = 0,5 puan), `bastaki_sifir_yok` (anahtarda "00123" = 123; varsayılan kapalı), `sayi_yazimi` (iki anlamlı sayı sütununun yazımı, ör. `{ "Tutar": "en" }`; araç sorarsa kullanıcıya sorulup verilir), `dil` (`tr`/`en`).

## Örnek sorular

- "Raporlar klasöründeki Şubat ve Mart maliyet dosyalarını karşılaştır; toplam neden arttı?"
- "Farkı depoya göre dağıt."
- "Mart'ta eklenen satırları listele."
- "Farkları Raporlar\\farklar-mart.xlsx dosyasına kaydet."

## English (short)

A local stdio MCP server on the same core as the web app. Install with `cd mcp && npm install`, then add `node <repo>/mcp/server.mjs <allowed folder> [...]` to `claude_desktop_config.json`. Tools: `kiyasla` (summary, key, counts, column matching, optional breakdown), `farklari_listele` (changed/added/removed rows) and `farklari_kaydet` (writes a new differences workbook; never overwrites). If the header row is found wrongly, pass `baslik_satiri_eski` / `baslik_satiri_yeni` (row number from 1). Rows whose code seems to have changed are reported, with the key to call again when one fixes them. Pass `dil: "en"` for English output.
