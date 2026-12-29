// Kıyas · arayüz ve sonuç metinleri (TR/EN). Web ve MCP aynı cümleleri kullanır.
import { parseNumber, isPctPair, errName } from './core.js';
import { kodMetni, uyariMetni } from './ice-aktarma.js';

export const LANGS = ['tr', 'en'];
const D = {
  tr: {
    'doc.title': 'Kıyas · Aynı raporun iki sürümünü karşılaştırın', 'doc.desc': 'İki Excel ya da CSV dosyasını satırları anahtara göre eşleştirerek karşılaştırın; toplam farkının hangi satırlardan geldiğini görün. Ücretsiz, kurulumsuz; dosyanız tarayıcınızdan çıkmaz.',
    'brand.lead': 'Aynı raporun iki sürümünü satırları anahtara göre eşleştirerek karşılaştırır ve "toplam neden tutmuyor?" sorusunu tek cümleyle cevaplar. Dosyaların bu sayfadan çıkmaz; karşılaştırma tarayıcında yapılır.',
    'lang.switch': 'English', 'lang.title': 'Switch to English', 'foot.source': 'Kaynak kod', 'foot.mcp': 'Claude ile kullan (MCP)', 'foot.links': 'Bağlantılar',
    'side.a': 'Eski sürüm', 'side.b': 'Yeni sürüm', 'side.aSub': 'ör. geçen ay', 'side.bSub': 'ör. bu ay', 'sample.tag': 'örnek',
    'drop.hint': 'Excel (xlsx, xls) ya da CSV dosyasını bırak veya seç, en çok 200 MB', 'drop.pick': 'Dosya seç', 'drop.busy': 'Okunuyor…', 'drop.sheet': 'Sayfa',
    'sample.badge': 'Örnek: {a} ve {b} (sentetik veri)', 'sample.reset': 'Örneğe dön',
    'sum.title': 'Özet',
    'sum.delta': '{m} toplamı {o} → {n} ({d}, {p}).', 'sum.same': '{m} toplamı değişmedi: {o}.', 'sum.other': '{n} satırda başka sütunlar değişti.',
    'sum.parts': 'Farkın kaynakları: {parts}.', 'sum.added': '{n} yeni satır {v}', 'sum.up': '{n} satırda {m} arttı {v}', 'sum.down': '{n} satırda {m} azaldı {v}', 'sum.downAlso': '{n} satırda azaldı {v}', 'sum.removed': '{n} satır kalktı {v}',
    'sum.within': '{n} satırda tolerans altı fark {v}', 'sum.noCommon': 'Bu iki dosyada ortak sütun yok; karşılaştırılamaz. Aynı raporun iki sürümüyse sütunları "Karşılaştırma ayarları"ndan elle eşleştir.',
    'sum.noChangeCols': 'Ortak sütunlarda satır farkı yok, ancak sütunlar aynı değil: {cols}.', 'sum.colsGone': 'yeni sürümde olmayan {names}', 'sum.colsNew': 'yalnız yeni sürümde olan {names}',
    'sum.noMeasure': '{c} satır değişti, {a} satır eklendi, {r} satır kalktı.',
    'pv.text': 'Değişen satırlardaki {t} farkın {p} kadarı fiyattan ({u}), {v} kadarı miktardan ({q}).', 'pv.other': ' Kalan {o}, tutarın miktar × fiyata tam eşit olmamasından.', 'ex.k.pv': 'Fiyattan', 'ex.k.vol': 'Miktardan', 'ex.k.pvo': 'Diğer',
    'n.fxLost': 'Formül yerine sayı yazılmış|{n} hücrede eski sürümde formül, yeni sürümde elle yazılmış sayı var: {list}. Bilerek yapılmadıysa bu hücreler artık kendiliğinden güncellenmez.', 'n.fxAll': 'Formüller değere çevrilmiş|Yeni sürümde formüllerin yerinde yalnız sonuçları var ({n} hücre). Dosya değer olarak kaydedilmiş olabilir.', 'fx.cell': 'satır {r} {c}',
    'calc.text': '{n} satır karşılaştırılıyor…', 'calc.cancel': 'Vazgeç', 'calc.back': 'Vazgeçildi; önceki ayar ve sonuç duruyor.', 'calc.again': 'Karşılaştır', 'n.stopped': 'Karşılaştırma durduruldu|Dosyaların duruyor. Yeniden başlatabilir ya da başka dosya seçebilirsin.',
    'sh.btn': 'Bütün sayfaları karşılaştır', 'sh.title': 'Bütün sayfalar', 'sh.sheet': 'Sayfa', 'sh.delta': 'Toplam farkı', 'sh.no': 'Karşılaştırılamadı (tablo ya da ortak sütun yok)', 'sh.onlyA': 'Yalnız eski sürümde: {names}.', 'sh.onlyB': 'Yalnız yeni sürümde: {names}.', 'sh.more': 'İlk {n} sayfa karşılaştırıldı.', 'sh.open': '{s} sayfasını aç', 'sh.same': 'Aynı', 'sh.busy': 'Sayfalar karşılaştırılıyor… {i} / {n}',
    'mode.label': 'Ne karşılaştırılsın', 'mode.two': 'İki sürüm', 'mode.months': 'Aylar: ne sıçradı?',
    'fl.title': 'Filtre', 'fl.off': 'Belirli bir değerin üstünü ya da altını göster', 'fl.field': 'Neye göre', 'fl.diff': 'Fark', 'fl.old': 'Eski değer', 'fl.new': 'Yeni değer', 'fl.min': 'En az', 'fl.max': 'En çok', 'fl.pct': 'Değişim en az (%)', 'fl.pctRule': 'değişim en az %{v}', 'fl.dir': 'Yön', 'fl.all': 'Artan ve azalan', 'fl.up': 'Yalnız artan', 'fl.down': 'Yalnız azalan', 'fl.clear': 'Filtreyi kaldır',
    'fl.shown': '{t} farktan {n} tanesi gösteriliyor.', 'fl.share': '{t} farktan {n} tanesi gösteriliyor; {m} sütunundaki toplam hareketin {p} kadarı bunlarda.', 'fl.note': 'Özet ve grafik tüm dosyayı anlatır; filtre yalnız listeyi daraltır.', 'fl.pts': 'Yüzde sütununda sınırlar puandır.', 'fl.bad': 'Sayı yaz (ör. 5.000 ya da 2,5); bu kutu uygulanmadı.', 'fl.range': '"En az", "en çok"tan büyük; hiçbir satır uymaz.', 'fl.none': 'Bu sekmede filtreye uyan satır yok.', 'ex.pass': 'Filtreye uyuyor', 'ex.yes': 'evet',
    'sum.unit': '{m} {u} satırda arttı, {d} satırda azaldı; ortanca değişim {p}.', 'sum.unitUp': '{m} {u} satırda arttı; ortanca artış {p}.', 'sum.unitDown': '{m} {d} satırda azaldı; ortanca değişim {p}.', 'sum.unitSame': '{m} hiçbir satırda değişmedi.',
    'set.kind': 'Bu sütun', 'kind.sum': 'Toplanır (tutar, adet)', 'kind.unit': 'Toplanmaz (birim fiyat, oran)', 'un.title': 'Değişimin dağılımı', 'un.rows': '{n} satır', 'un.lt': '{b} altı', 'un.gt': '{a} üstü', 'un.to': '{a} … {b}',
    'kind.sum.product': 'Toplanıyor: {ex}.', 'kind.unit.product': '"{m}" toplanmadı, çünkü {ex}. Yanlışsa ayardan değiştir.', 'kind.sum.total': 'Toplanıyor: dosyadaki toplam satırı da bu sütunu topluyor.',
    'kind.sum.name': 'Sütun adından anlaşıldı.', 'kind.unit.name': '"{m}" adına göre birim fiyat ya da oran sayıldı, toplanmadı. Yanlışsa ayardan değiştir.', 'kind.sum.user': 'Senin seçimin.', 'kind.unit.user': '"{m}" senin seçiminle toplanmadı.', 'kind.sum.picked': 'Türü anlaşılamadı, toplandı. Birim fiyat ya da oransa değiştir.',
    'n.askKind': 'Bu sütun toplanır mı?|"{col}" bir tutar mı, birim fiyat mı anlaşılamadı; bu yüzden toplamı yazılmadı.',
    'sum.rows': '{o} satır → {n} satır', 'sum.noChange': 'İki sürüm aynı: anahtara göre eklenen, kalkan ya da değişen satır yok.',
    'chip.added': 'Eklenen', 'chip.removed': 'Kalkan', 'chip.changed': 'Değişen', 'chip.moved': 'Yalnız yeri değişen', 'chip.same': 'Aynı',
    'key.by': 'Satırlar {cols} ile eşleştirildi.', 'key.byNone': 'Satırlar anahtarsız, sırasıyla eşleştirildi.', 'key.change': 'Değiştir', 'key.only': 'Yalnız {cols}', 'key.rival': '{cols} ile bakılırsa {n} satır başka satırla eşleşir.', 'key.better': '{b} sütunu değişen satırlar "kalktı + eklendi" görünüyor olabilir ({r} / {a}); {cols} ile {r2} / {a2} olur.', 'key.betterSwap': 'Bazı satırlar yanlış eşleşmiş olabilir: {cols} ile {n} satır başka satırla eşleşir.', 'key.useBetter': 'Öneriye geç', 'key.same': '{n} kayıt hem Kalkanlar\'da hem Eklenenler\'de (ör. {ex}); {cols} sütunu değişmiş olabilir.', 'key.sameBlank': '{n} kayıt hem Kalkanlar\'da hem Eklenenler\'de (ör. {ex}); {cols} sütunu boş kalmış ya da değişmiş olabilir.', 'key.useSame': '{cols} ile eşleştir', 'key.remembered': 'Bu başlıktaki raporlar için geçen seçimin.',
    'key.title': 'Anahtar', 'key.lead': 'Satırları eşleştiren sütun(lar). Önerilen: {cols}.',
    'key.single': '"{cols}" iki dosyada da her satır için benzersiz.', 'key.combo': '{cols} birlikte her satırı benzersiz kılıyor.',
    'sum.moved': '{n} satırın yeri değişti ({cols}).', 'sum.movedAlso': '{n} satırın yeri değişti ({cols}); bunların {k} tanesinde başka bilgi de değişti.',
    'key.raf': '{b} anahtarda olduğu için taşınan mal "kalktı + eklendi" görünüyor ({r} / {a}); {cols} ile {r2} / {a2} olur, {n} satır "yeri değişti" diye sayılır.',
    'key.near': 'Kalem numaraları yeniden verilmiş ya da satırlar kaymış görünüyor. "{cols}" aynı satırı daha iyi buluyor ama birkaç satırda yineleniyor (eski dosyada {a}, yeni dosyada {b}); bunlar içeriğine göre eşlendi.',
    'key.notUnique': 'Hiçbir sütun kombinasyonu satırları benzersiz kılmıyor; "{cols}" ile eşleştirildi. Eski dosyada {a}, yeni dosyada {b} yinelenen anahtar var; bunlar içeriğine ve sırasına göre eşlendi.',
    'key.none': 'Anahtar olabilecek sütun bulunamadı. Ayardan seç.', 'key.saved': 'Ayar dosyasından.', 'key.manual': 'Elle seçildi.', 'key.noneChosen': 'Anahtar seçilmedi.',
    'key.lowOverlap': 'Dikkat: iki dosyada ortak olan anahtar değeri oranı %{p}. Yanlış anahtar seçilmiş olabilir.',
    'set.title': 'Karşılaştırma ayarları', 'set.header': 'Başlık satırı', 'set.headerA': 'Başlık satırı (eski)', 'set.headerB': 'Başlık satırı (yeni)', 'set.subData': 'Başlığın altındaki satır da kayıttır', 'set.headerAuto': 'Otomatik ({n}. satır)', 'set.headerAutoNo': 'Otomatik (başlık yok)', 'set.headerAuto0': 'Otomatik', 'set.headerRow': '{n}. satır: {ex}', 'n.headerBtn': 'Başka satır seç', 'set.pairs': 'Sütun eşleştirme', 'set.colA': 'Eski sürümde', 'set.colB': 'Yeni sürümde', 'set.none': '— eşleşmesin —',
    'set.how.name': 'aynı ad', 'set.how.period': 'aynı ad, dönemi farklı', 'set.how.similar': 'benzer (%{s})', 'set.how.saved': 'ayardan', 'set.how.manual': 'elle',
    'set.onlyA': 'Yalnız eski sürümde olan sütunlar: {names}', 'set.onlyB': 'Yalnız yeni sürümde olan sütunlar: {names}',
    'set.mapLabel': '"{c}" sütununun yeni sürümdeki karşılığı', 'set.unmapped': '"{b}" artık "{a}" ile eşli; "{old}" eşleşmesiz kaldı.',
    'set.reset': 'Otomatik ayara dön', 'set.mismatch': 'Bu ayar bu dosyalara uymuyor; şu sütunlar yok: {names}. Önceki ayar korundu.', 'set.mismatchHead': 'Bu ayar bu dosyalara uymuyor: sütun adlarını taşıyan başlık satırı bulunamadı (aranan: {names}). Önceki ayar korundu.', 'set.tolBad': 'Tolerans 0 ya da pozitif bir sayı olmalı (ör. 0,5).',
    'set.measure': 'İzlenecek sütun', 'set.dim': 'Farkı şu sütuna göre dağıt', 'set.dimNone': '— dağıtma —', 'set.tol': 'Sayısal tolerans', 'set.tolHint': 'Bu kadarlık fark yok sayılır (yuvarlama). Yüzde sütunlarında puan olarak: 0,5 yazılırsa 0,5 puanlık fark yok sayılır.',
    'set.ci': 'Metinde büyük/küçük harfi yok say', 'set.zeros': 'Anahtarda baştaki sıfırları yok say', 'set.zerosHint': '"00123" ile 123 aynı anahtar olur. "001" ile "1" iki ayrı kayıtsa kapalı bırak.',
    'set.unlike': '"{a}" ile "{b}" pek benzemiyor: toplamları {sa} ve {sb}, aralarında 10 kattan fazla fark var. Doğru sütunsa bu uyarıyı geç.', 'set.save': 'Ayarı kaydet (.json)', 'set.load': 'Ayar yükle', 'set.loaded': 'Ayar uygulandı: {name}', 'set.bad': 'Bu dosya bir Kıyas ayarı değil.',
    'br.title': 'Toplam köprüsü', 'br.old': 'Eski toplam', 'br.added': 'Yeni satırlar', 'br.changed': 'Değişen satırlar', 'br.removed': 'Kalkan satırlar', 'br.new': 'Yeni toplam',
    'br.askFirst': 'Köprü, yukarıdaki soru cevaplanınca çizilir.', 'br.pickMeasure': 'Köprü için toplamı izlenecek sütun seçilmedi: sayısal sütunlar ({cols}) birim fiyat ya da oran gibi görünüyor, toplamları anlamlı değil. Gerekirse "Karşılaştırma ayarları"ndan seç.', 'br.noNumeric': 'İki dosyada eşleşen sayısal sütun yok; köprü çizilmez.',
    'br.within': 'Tolerans altı', 'br.rows': '{n} satır', 'br.ariaSplit': 'Değişen satırlarda artış {u}, azalış {d}.', 'unit.pts': '{v} puan', 'br.rowsIn': '{n} satırda {m}', 'br.axis': 'Eksen sıfırdan değil {v} değerinden başlar; toplam çubuklarının boyu toplamla orantılı değildir (kırık işareti).',
    'br.aria': '{m} toplam köprüsü: eski toplam {o}; yeni satırlar {a}; değişen satırlar {c}; kalkan satırlar {r}; yeni toplam {n}.',
    'br.dimTitle': 'Farkın en çok geldiği {dim} değerleri', 'br.net': 'Net fark', 'br.blank': '(boş)', 'br.scroll': 'Grafiğin tamamı için yana kaydır →',
    'tab.changed': 'Değişenler', 'tab.moved': 'Yalnız yeri değişenler', 'tbl.moved': 'yeri değişti', 'ex.moved': 'Yeri değişti', 'tab.added': 'Eklenenler', 'tab.removed': 'Kalkanlar', 'tab.same': 'Değişmeyenler', 'tabs.label': 'Fark türü',
    'tbl.search': 'Ara', 'tbl.more': '{n} satır daha göster', 'tbl.empty': 'Bu türde satır yok.', 'tbl.cols': 'Değişen sütunlar',
    'tbl.row': 'Satır (eski → yeni)', 'tbl.noHit': '"{q}" için bu sekmede sonuç yok.', 'tbl.old': 'eski değer', 'tbl.new': 'yeni değer',
    'tbl.sort': 'Sıralama', 'tbl.sortFile': 'Dosyadaki sıra', 'tbl.sortImpact': 'Büyük fark önce ({m})', 'tbl.sortPct': 'En çok değişen önce ({m})', 'tbl.days': '{n} gün', 'tbl.dupAt': '{n}. tekrar · satır {a} → {b}', 'tbl.at': 'satır {a} → {b}', 'tbl.atOne': 'satır {n}', 'ex.rowOld': 'Satır (eski)', 'ex.rowNew': 'Satır (yeni)', 'ex.row': 'Satır', 'swap': 'Eski ve yeni dosyanın yerini değiştir',
    'net.part': 'Bu bölüm yüklenemedi. İnternet bağlantını denetle, sonra sekmeye yeniden bas; yine olmazsa sayfayı yenile.', 'net.export': 'Excel dosyası hazırlanamadı. İnternet bağlantını denetleyip yeniden dene.',
    'ex.btn': 'Farkları indir (Excel)', 'ex.done': 'İndirildi: {name}', 'ex.sheet.summary': 'Özet', 'ex.old': 'eski', 'ex.new': 'yeni', 'ex.diff': 'fark',
    'ex.k.file': 'Dosya', 'ex.k.key': 'Anahtar', 'ex.k.rows': 'Satır', 'ex.k.measure': 'İzlenen sütun', 'ex.k.date': 'Tarih',
    'ex.k.sheet': 'Sayfa', 'ex.k.tol': 'Sayısal tolerans', 'ex.k.ci': 'Büyük/küçük harf', 'ex.k.zeros': 'Anahtarda baştaki sıfır', 'ex.ci.on': 'yok sayıldı', 'ex.ci.off': 'dikkate alındı', 'ex.k.cols': 'Sütun farkı', 'ex.k.within': 'Tolerans altı fark', 'ex.k.up': 'Değişen satırlar: artış', 'ex.k.down': 'Değişen satırlar: azalış', 'ex.k.nup': 'Artan satır', 'ex.k.ndown': 'Azalan satır', 'ex.k.median': 'Ortanca değişim', 'ex.pts': 'puan', 'ex.note': 'Kıyas ile üretildi (kiyas.ysfdurak.com). Değişen hücreler sarı, yeni satırlar mavi, kalkan satırlar turuncu.',
    'n.tooLarge': 'Dosya çok büyük|{name} sınırı aşıyor (200 MB ya da 8 milyon dolu hücre).', 'n.xls': 'Eski Excel biçimi|{name} eski .xls biçiminde. Excel\'de Dosya › Farklı Kaydet › Excel Çalışma Kitabı (.xlsx) ile kaydedip tekrar dene.',
    'n.protected': 'Dosya şifreli ya da korumalı|{name} açılamadı. Korumayı kaldırıp tekrar dene.', 'n.notTable': 'Tablo bulunamadı|{name} bir Excel ya da CSV dosyası gibi görünmüyor.',
    'n.seq': 'Sıra numarası karşılaştırılmadı|{names} yalnız satırları sayıyor; araya satır girince kaydığı için değişiklik sayılmadı.', 'n.otherSheets': 'Başka sayfalar da değişmiş|Bu iki kitapta {names} de farklı. Aşağıdaki düğme hepsini birden karşılaştırır.', 'n.pageHeads': 'Yinelenen başlıklar atlandı|Sayfa başlarında tekrarlanan {n} başlık satırı karşılaştırmaya alınmadı.', 'n.totals': 'Toplam satırı ayrıldı|{n} toplam satırı karşılaştırmaya alınmadı: {labels}.', 'n.empty': 'Dosya boş|{name} içinde dolu hücre yok.',
    'n.noRowsA': 'Veri satırı yok|Eski sürümde başlıktan sonra veri satırı yok; yeni sürümün bütün satırları "eklendi" sayıldı.', 'n.noRowsB': 'Veri satırı yok|Yeni sürümde başlıktan sonra veri satırı yok; eski sürümün bütün satırları "kalktı" sayıldı.',
    'n.period': 'Dönemi değişen sütunlar|Adındaki yıl ya da ay dışında aynı olan sütunlar eşleştirildi: {text}.',
    'n.cols': 'Sütun farkı|{text}', 'n.noKey': 'Anahtar yok|Satırlar içeriğine ve dosyadaki sırasına göre eşlendi. Satırların sırası değiştiyse sonuç yanlış olabilir; ayardan bir anahtar seç.',
    'n.sheets': 'Farklı sayfalar|Eski sürümde "{a}", yeni sürümde "{b}" sayfası karşılaştırılıyor. Doğru sayfaları seçtiğinden emin ol.',
    'n.keyNorm': 'Anahtar yazımı farklı, aynı sayıldı|{n} eşleşen satırın anahtarı iki dosyada farklı yazılmış: {ex}. Aynı sayılan farklar: baştaki ve sondaki boşluk, sayı yazımı (123 ile 123,0), tarih yazımı; ayarda açıksa büyük/küçük harf ve baştaki sıfır. Üslü yazım ("1E3") ve işaret hiçbir zaman eşlenmez. Bunlar ayrı kalemlerse dosyada yazımı ayır ya da anahtara ikinci bir sütun ekle.',
    'n.keyWide': 'Anahtar kendiliğinden genişledi|"{col}" tek başına satırları ayırmıyor ({ex}); bu yüzden anahtar {cols} oldu. Yanlışsa "Karşılaştırma ayarları"ndan anahtarı kendin seç.', 'n.keyWideNoEx': 'Anahtar kendiliğinden genişledi|"{col}" tek başına satırları ayırmıyor; bu yüzden anahtar {cols} oldu. Yanlışsa "Karşılaştırma ayarları"ndan anahtarı kendin seç.',
    'n.dateText': 'Tarih olarak tanınmadı|{file}, "{col}" sütunu tarih olarak tanınmadı, metin olarak karşılaştırıldı (örnek: "{ex}"; öbür dosyada "{other}"). Bu sütundaki "değişti" sonuçları yalnız yazım farkı olabilir. Desteklenen tarih yazımları README\'de listelenir.',
    'n.numBad': 'Okunamayan sayı|{file}, "{col}" sütununda {n} hücre sayı olarak okunamadı (örnek: "{ex}"); toplama katılmadı, metin olarak karşılaştırıldı.',
    'n.dateBad': 'Okunamayan tarih|{file}, "{col}" sütununda {n} hücre tarih olarak tanınmadı, metin olarak karşılaştırıldı (örnek: "{ex}").',
    'n.dateMixed': 'Gün-ay sırası karışık|{file}, "{col}" sütununda hem gün-ay hem ay-gün sırasıyla yazılmış tarihler var. Sütun {order} okundu; bu sıraya uymayan {n} hücre tarih olarak tanınmadı, metin olarak karşılaştırıldı (örnek: "{ex}"). 12 ve altındaki günlerde sıra değerden anlaşılmaz: dosyada yazımı tekleştir.', 'date.dmy': 'gün-ay-yıl', 'date.mdy': 'ay-gün-yıl',
    'n.dateSerial': 'Excel seri numarası tarihe çevrildi|{file}, "{col}" sütunu sayı olarak duruyordu ({ex}); öbür dosyada tarih olduğu için Excel tarihi sayıldı: {ex} = {as}.',
    'n.okuma': 'Dosya okunamadı|{name}: {neden}{satirNot}', 'n.okumaSatir': ' Satır {n}.', 'n.okumaUyari': 'Dosya okunurken|{file}: {metin}',
    'n.alanAtla': 'Okunamayan satır, toplamlar eksik|{file}: {n} satırın alan sayısı başlıkla tutmuyor (başlıkta {g} alan), sütunlar kaymasın diye alınmadı (satır {satirlar}). Okunan + alınmayan: {okunan} + {n} = {veri}. {ikiz}Çoğunlukla nedeni tırnaksız yazılmış ayraç; dosyayı Excel\'den .xlsx olarak almak çözer.',
    'n.alanIkiz': 'Öbür dosyada karşılığı bulunan {k} satır da kıyasa alınmadı; "kalkan" ya da "eklenen" sayılmadı. ',
    'n.alanKisa2': 'Sonu eksik satırlar|İki dosyada {n} satırda sondaki alanlar yazılmamış, boş hücre sayıldı (eskide {a}, ilki satır {ilkA}; yenide {b}, ilki satır {ilkB}).',
    'n.bozukHarf': 'Harfler bozuk|{file}: {n} yerde Türkçe harfler bozulmuş ("{ex}", doğrusu "{as}" olmalı). Dosya kaydedilirken harf kodlaması iki kez çevrilmiş; bu hücreler "değişti" görünebilir. Dosyayı kaynağından UTF-8 olarak yeniden alın.',
    'n.alanKisa': 'Sonu eksik satırlar|{file}: {n} satırda sondaki alanlar yazılmamış, boş hücre sayıldı (başlıkta {g} alan; ilk örnek: satır {ilk}). Bu satırlarda boş görünen hücreler dosyada eksik olabilir.',
    'n.spellKeys': 'Anahtar yalnız yazımda ayrışıyor|{n} eklenen satırın anahtarı, kalkan bir satırınkinden yalnız yazımıyla ayrılıyor ({ex}). Ayrı kod sayıldı. Aynı kalemse dosyalardan birinde kodun yazımı değişmiştir; yazımı düzeltip yeniden seç.',
    'n.zeroKeys': 'Baştaki sıfır|{n} eklenen satırın anahtarı, kalkan bir satırınkinden yalnız baştaki sıfırlarla ayrılıyor ({ex}). Aynı kalemse dosyalardan birinde kod biçimi değişmiş olabilir.', 'n.zerosBtn': 'Bu ayarı aç: baştaki sıfırları yok say', 'n.zerosOn': 'Baştaki sıfır yok sayıldı|Anahtarda yalnız rakamdan oluşan değerlerin baştaki sıfırları atıldı ("00123" ile 123 aynı satır). "001" ile "1" iki ayrı kayıtsa ayarı "Karşılaştırma ayarları"ndan kapat.',
    'n.webPage': 'Dosya tablo olarak okunamadı|{name} Excel dosyası değil, web sayfası ya da XML. Excel\'de açıp "Farklı kaydet" ile .xlsx yap, sonra yeniden seç.',
    'n.noHeader': 'Başlık satırı yok|{file}: ilk satır da veriye benziyor, kıyasa girdi. Sütunlar #1, #2 diye adlandırıldı.',
    'n.errCells': 'Hata veren hücreler var|{file}: {n} hücrede sayı yerine hata var ({list}). Bu hücreler toplama girmedi; toplam farkı bu yüzden yanlış olabilir.',
    'n.merged': 'Birleştirilmiş hücreler|Yazı, altındaki {n} hücreye de yazıldı; yoksa o satırların grubu boş kalırdı.', 'err.cell': '{r}. satır {c}: {code}',
    'sum.unsure': 'Kesin değil: {why}.', 'sum.unsureErr': '{n} hücre hata veriyor', 'sum.unsureKey': 'satırlar tek tek tanınamadı',
    'n.noValue': 'Formülün değeri yok|{name}: {n} formül hücresinin hesaplanmış değeri dosyada yok; bu hücreler boş sayıldı. Dosyayı Excel\'de açıp kaydedersen değerler yazılır.',
    'n.waitB': 'Yeni sürümü seç|{name} okundu ({n} dolu satır). Karşılaştırma için yeni sürümü de seç.', 'n.waitA': 'Eski sürümü seç|{name} okundu ({n} dolu satır). Karşılaştırma için eski sürümü de seç.', 'n.numStyleOther': 'Sayı yazımı öbür dosyadan|{file}, "{col}" sütunu iki anlamlıydı; öbür dosyadaki aynı sütun gibi {style} okundu: "{ex}" = {as}.', 'n.numStyleUser': 'Sayı yazımı senin seçiminle|{file}, "{col}" sütunu {style} okundu: "{ex}" = {as}. Seçim ayar dosyasına da yazılır.', 'n.numStyleAsk': 'Sayı yazımını seç|"{col}" sütunu iki dosyada da iki anlamlı: "{ex}" Türkçe yazımla {tr}, İngilizce yazımla {en}. Seçene kadar Türkçe okundu; toplamlar ve farklar yanlış olabilir.', 'n.numStyleTr': 'Türkçe (1.250,50)', 'n.numStyleEn': 'İngilizce (1,250.50)', 'style.tr': 'Türkçe yazımla (1.250,50)', 'style.en': 'İngilizce yazımla (1,250.50)', 'n.header2': 'Başlık satırları|Eski sürümde {a}., yeni sürümde {b}. satır başlık olarak alındı. {x} veri sayılmadı.', 'n.headMore': '{no}. satır ({text})', 'n.setDrop': 'Önceki ayar bu dosyalara uymadı|Ayardaki sütunların çoğu bu dosyalarda yok; sütunlar ve anahtar yeniden bulundu. Tolerans ve harf ayarı duruyor.', 'n.setDropKey': 'Anahtar yeniden bulundu|Ayardaki anahtar sütunlarından biri bu dosyalarda yok.',  'n.header': 'Başlık satırı|Eski sürümde {a}. satır, yeni sürümde {b}. satır başlık olarak alındı.',
    'n.dupKeys': 'Yinelenen anahtar|Aynı anahtarlı satırlar içeriğine ve sırasına göre eşlendi: {list}. Değişenler tablosunda bu satırların kaynak satır numarası yazar. Sıra değiştiyse sonuç yanlış olur; ayardan ikinci bir anahtar sütunu ekle.', 'n.dupNear': 'Yinelenen anahtar|Aynı anahtarlı satırlar içeriğine göre eşlendi: {list}. Değişenler tablosunda bu satırların kaynak satır numarası yazar; önemliyse oradan bak.', 'n.dupItem': '{k} (eski {a}, yeni {b} satır)',
    'foot.privacy': 'Gizlilik: dosyaların ve sonuçlar hiçbir yere gönderilmez; çerez, analitik ve dış yazı tipi yok. Tarayıcında yalnızca dil seçimin saklanır.',
    'foot.text': 'Kıyas · Yusuf Durak · Apache-2.0 lisanslı açık kaynak'
  },
  en: {
    'doc.title': 'Kıyas · Compare two versions of the same report', 'doc.desc': 'Compare two Excel or CSV files by matching rows on a key, and see which rows the change in the total comes from. Free, no install; your files never leave your browser.',
    'brand.lead': 'Compares two versions of the same report by matching rows on a key, and answers "why doesn\'t the total match?" in one sentence. Your files stay on this page; the comparison runs in your browser.',
    'lang.switch': 'Türkçe', 'lang.title': 'Türkçeye geç', 'foot.source': 'Source code', 'foot.mcp': 'Use with Claude (MCP)', 'foot.links': 'Links',
    'side.a': 'Old version', 'side.b': 'New version', 'side.aSub': 'e.g. last month', 'side.bSub': 'e.g. this month', 'sample.tag': 'sample',
    'drop.hint': 'Drop or pick an Excel (xlsx, xls) or CSV file, up to 200 MB', 'drop.pick': 'Choose file', 'drop.busy': 'Reading…', 'drop.sheet': 'Sheet',
    'sample.badge': 'Sample: {a} and {b} (synthetic data)', 'sample.reset': 'Back to sample',
    'sum.title': 'Summary',
    'sum.delta': '{m} total {o} → {n} ({d}, {p}).', 'sum.same': '{m} total unchanged: {o}.', 'sum.other': 'Other columns changed in {n} rows.', 'sum.other.one': 'Other columns changed in 1 row.',
    'sum.parts': 'Where the change comes from: {parts}.', 'sum.added': '{n} new rows {v}', 'sum.added.one': '1 new row {v}', 'sum.up': '{m} rose in {n} rows {v}', 'sum.up.one': '{m} rose in 1 row {v}', 'sum.down': '{m} fell in {n} rows {v}', 'sum.down.one': '{m} fell in 1 row {v}', 'sum.downAlso': 'fell in {n} rows {v}', 'sum.downAlso.one': 'fell in 1 row {v}',
    'sum.removed': '{n} rows removed {v}', 'sum.removed.one': '1 row removed {v}', 'sum.within': '{n} rows within tolerance {v}', 'sum.within.one': '1 row within tolerance {v}',
    'sum.noCommon': 'These two files have no column in common, so they cannot be compared. If they are two versions of the same report, match the columns by hand in "Comparison settings".',
    'sum.noChangeCols': 'No row differences in the shared columns, but the columns are not the same: {cols}.', 'sum.colsGone': 'not in the new version: {names}', 'sum.colsNew': 'only in the new version: {names}',
    'sum.noMeasure': 'Rows changed: {c} · added: {a} · removed: {r}.',
    'pv.text': 'Of the {t} change in changed rows, {p} comes from price ({u}) and {v} from quantity ({q}).', 'pv.other': ' The remaining {o} is where the amount does not equal quantity × price exactly.', 'ex.k.pv': 'From price', 'ex.k.vol': 'From quantity', 'ex.k.pvo': 'Other',
    'n.fxLost': 'Formula replaced by a typed number|{n} cells had a formula in the old version and a typed number in the new one: {list}. Unless this was intended, these cells no longer update by themselves.', 'n.fxAll': 'Formulas turned into values|The new version holds only the results where the formulas were ({n} cells). The file may have been saved as values.', 'fx.cell': 'row {r} {c}',
    'calc.text': 'Comparing {n} rows…', 'calc.cancel': 'Cancel', 'calc.back': 'Cancelled; the previous settings and result are kept.', 'calc.again': 'Compare', 'n.stopped': 'Comparison stopped|Your files are still here. Start again or pick another file.',
    'sh.btn': 'Compare all sheets', 'sh.title': 'All sheets', 'sh.sheet': 'Sheet', 'sh.delta': 'Total change', 'sh.no': 'Could not be compared (no table or no shared column)', 'sh.onlyA': 'Only in the old version: {names}.', 'sh.onlyB': 'Only in the new version: {names}.', 'sh.more': 'The first {n} sheets were compared.', 'sh.open': 'Open sheet {s}', 'sh.same': 'Same', 'sh.busy': 'Comparing sheets… {i} / {n}',
    'mode.label': 'What to compare', 'mode.two': 'Two versions', 'mode.months': 'Months: what jumped?',
    'fl.title': 'Filter', 'fl.off': 'Show rows above or below a value', 'fl.field': 'Based on', 'fl.diff': 'Difference', 'fl.old': 'Old value', 'fl.new': 'New value', 'fl.min': 'At least', 'fl.max': 'At most', 'fl.pct': 'Change at least (%)', 'fl.pctRule': 'change at least {v}%', 'fl.dir': 'Direction', 'fl.all': 'Rises and falls', 'fl.up': 'Rises only', 'fl.down': 'Falls only', 'fl.clear': 'Clear filter',
    'fl.shown': 'Showing {n} of {t} differences.', 'fl.share': 'Showing {n} of {t} differences; they hold {p} of all movement in {m}.', 'fl.note': 'The summary and chart describe the whole file; the filter only narrows the list.', 'fl.pts': 'In a percentage column the limits are in points.', 'fl.bad': 'Enter a number (e.g. 5,000 or 2.5); this box was not applied.', 'fl.range': '"At least" is larger than "at most"; no row can match.', 'fl.none': 'No row in this tab matches the filter.', 'ex.pass': 'Matches filter', 'ex.yes': 'yes',
    'sum.unit': '{m} rose in {u} rows and fell in {d}; median change {p}.', 'sum.unitUp': '{m} rose in {u} rows; median rise {p}.', 'sum.unitDown': '{m} fell in {d} rows; median change {p}.', 'sum.unitSame': '{m} did not change in any row.',
    'set.kind': 'This column', 'kind.sum': 'Can be summed (amount, quantity)', 'kind.unit': 'Cannot be summed (unit price, rate)', 'un.title': 'Spread of the change', 'un.rows': '{n} rows', 'un.rows.one': '1 row', 'un.lt': 'below {b}', 'un.gt': 'above {a}', 'un.to': '{a} … {b}',
    'kind.sum.product': 'Summed: {ex}.', 'kind.unit.product': '"{m}" was not summed, because {ex}. Change it in the settings if this is wrong.', 'kind.sum.total': 'Summed: the total row in the file also sums this column.',
    'kind.sum.name': 'Recognised by the column name.', 'kind.unit.name': '"{m}" looks like a unit price or rate by its name, so it was not summed. Change it in the settings if this is wrong.', 'kind.sum.user': 'Your choice.', 'kind.unit.user': '"{m}" was not summed, as you chose.', 'kind.sum.picked': 'The type is unclear, so it was summed. Change it if it is a unit price or rate.',
    'n.askKind': 'Can this column be summed?|It is unclear whether "{col}" is an amount or a unit price, so its total is not shown.',
    'sum.rows': 'Rows: {o} → {n}', 'sum.noChange': 'The two versions are the same: no rows added, removed or changed by key.',
    'chip.added': 'Added', 'chip.removed': 'Removed', 'chip.changed': 'Changed', 'chip.moved': 'Moved only', 'chip.same': 'Same',
    'key.by': 'Rows were matched by {cols}.', 'key.byNone': 'Rows were matched in order, without a key.', 'key.change': 'Change', 'key.only': '{cols} alone', 'key.rival': 'Matched by {cols}, {n} rows would pair with a different row.', 'key.rival.one': 'Matched by {cols}, 1 row would pair with a different row.', 'key.better': 'Rows whose {b} changed may be showing as "removed + added" ({r} / {a}); with {cols} that becomes {r2} / {a2}.', 'key.betterSwap': 'Some rows may be paired wrongly: with {cols}, {n} rows would pair with a different row.', 'key.betterSwap.one': 'Some rows may be paired wrongly: with {cols}, 1 row would pair with a different row.', 'key.useBetter': 'Use the suggestion', 'key.same': '{n} records are in both Removed and Added (e.g. {ex}); the {cols} column may have changed.', 'key.same.one': '1 record is in both Removed and Added (e.g. {ex}); the {cols} column may have changed.', 'key.sameBlank': '{n} records are in both Removed and Added (e.g. {ex}); the {cols} column may be blank or changed.', 'key.sameBlank.one': '1 record is in both Removed and Added (e.g. {ex}); the {cols} column may be blank or changed.', 'key.useSame': 'Match by {cols}', 'key.remembered': 'Your last choice for reports with these columns.',
    'key.title': 'Key', 'key.lead': 'The column(s) that match rows. Suggested: {cols}.',
    'key.single': '"{cols}" is unique for every row in both files.', 'key.combo': '{cols} together make every row unique.',
    'sum.moved': '{n} rows moved ({cols}).', 'sum.moved.one': '1 row moved ({cols}).', 'sum.movedAlso': '{n} rows moved ({cols}); in {k} of them other values changed too.', 'sum.movedAlso.one': '1 row moved ({cols}); in {k} of them other values changed too.',
    'key.raf': 'Because {b} is part of the key, moved goods show as "removed + added" ({r} / {a}); with {cols} that becomes {r2} / {a2} and {n} rows are counted as moved.', 'key.raf.one': 'Because {b} is part of the key, moved goods show as "removed + added" ({r} / {a}); with {cols} that becomes {r2} / {a2} and 1 row is counted as moved.',
    'key.near': 'Line numbers seem to have been reissued or rows have shifted. "{cols}" finds the same row more reliably but repeats in a few rows ({a} in the old file, {b} in the new file); those were matched by content.',
    'key.notUnique': 'No column combination makes rows unique; matched on "{cols}". Duplicate keys: {a} in the old file, {b} in the new file; they were matched by content and order.',
    'key.none': 'No column looks like a key. Choose one in the settings.', 'key.saved': 'From the settings file.', 'key.manual': 'Chosen by hand.', 'key.noneChosen': 'No key chosen.',
    'key.lowOverlap': 'Warning: only {p}% of key values appear in both files. The key may be wrong.',
    'set.title': 'Comparison settings', 'set.header': 'Header row', 'set.headerA': 'Header row (old)', 'set.headerB': 'Header row (new)', 'set.subData': 'The line under the header is a record too', 'set.headerAuto': 'Automatic (row {n})', 'set.headerAutoNo': 'Automatic (no header)', 'set.headerAuto0': 'Automatic', 'set.headerRow': 'Row {n}: {ex}', 'n.headerBtn': 'Pick another row', 'set.pairs': 'Column matching', 'set.colA': 'In the old version', 'set.colB': 'In the new version', 'set.none': '— no match —',
    'set.how.name': 'same name', 'set.how.period': 'same name, different period', 'set.how.similar': 'similar ({s})', 'set.how.saved': 'from settings', 'set.how.manual': 'manual',
    'set.onlyA': 'Columns only in the old version: {names}', 'set.onlyB': 'Columns only in the new version: {names}',
    'set.mapLabel': 'New-version column for "{c}"', 'set.unmapped': '"{b}" is now matched to "{a}"; "{old}" has no match any more.',
    'set.reset': 'Back to automatic settings', 'set.mismatch': 'These settings do not fit these files; missing columns: {names}. The previous settings were kept.', 'set.mismatchHead': 'These settings do not fit these files: no header row with the column names was found (looked for: {names}). The previous settings were kept.', 'set.tolBad': 'Tolerance must be 0 or a positive number (e.g. 0.5).',
    'set.measure': 'Column to track', 'set.dim': 'Break the change down by', 'set.dimNone': '— no breakdown —', 'set.tol': 'Numeric tolerance', 'set.tolHint': 'Differences up to this are ignored (rounding). In percentage columns it is in points: 0.5 ignores a change of 0.5 pts.',
    'set.ci': 'Ignore upper/lower case in text', 'set.zeros': 'Ignore leading zeros in the key', 'set.zerosHint': '"00123" and 123 become the same key. Leave it off if "001" and "1" are two different records.',
    'set.unlike': '"{a}" and "{b}" do not look alike: their totals are {sa} and {sb}, more than 10 times apart. If this is the right column, ignore this warning.', 'set.save': 'Save settings (.json)', 'set.load': 'Load settings', 'set.loaded': 'Settings applied: {name}', 'set.bad': 'This file is not a Kıyas settings file.',
    'br.title': 'Total bridge', 'br.old': 'Old total', 'br.added': 'New rows', 'br.changed': 'Changed rows', 'br.removed': 'Removed rows', 'br.new': 'New total',
    'br.askFirst': 'The bridge is drawn once the question above is answered.', 'br.pickMeasure': 'No column was chosen for the bridge: the numeric columns ({cols}) look like unit prices or rates, whose totals mean nothing. Choose one in "Comparison settings" if needed.', 'br.noNumeric': 'There is no matched numeric column, so no bridge is drawn.',
    'br.within': 'Within tolerance', 'br.rows': '{n} rows', 'br.ariaSplit': 'Changed rows: increases {u}, decreases {d}.', 'unit.pts': '{v} pts', 'unit.pts.one': '{v} pt', 'br.rows.one': '1 row', 'br.rowsIn': '{m}: {n} rows', 'br.rowsIn.one': '{m}: 1 row', 'br.axis': 'The axis starts at {v}, not at zero; total bars are not drawn to scale (break mark).',
    'br.aria': '{m} total bridge: old total {o}; new rows {a}; changed rows {c}; removed rows {r}; new total {n}.',
    'br.dimTitle': '{dim} values driving the change', 'br.net': 'Net change', 'br.blank': '(blank)', 'br.scroll': 'Scroll sideways to see the whole chart →',
    'tab.changed': 'Changed', 'tab.moved': 'Moved only', 'tbl.moved': 'moved', 'ex.moved': 'Moved', 'tab.added': 'Added', 'tab.removed': 'Removed', 'tab.same': 'Unchanged', 'tabs.label': 'Change type',
    'tbl.search': 'Search', 'tbl.more': 'Show {n} more rows', 'tbl.more.one': 'Show 1 more row', 'tbl.empty': 'No rows of this type.', 'tbl.cols': 'Changed columns',
    'tbl.row': 'Row (old → new)', 'tbl.noHit': 'No results for "{q}" on this tab.', 'tbl.old': 'old value', 'tbl.new': 'new value',
    'tbl.sort': 'Sort', 'tbl.sortFile': 'File order', 'tbl.sortImpact': 'Largest change first ({m})', 'tbl.sortPct': 'Most changed first ({m})', 'tbl.days': '{n} days', 'tbl.days.one': '1 day', 'tbl.dupAt': 'occurrence {n} · row {a} → {b}', 'tbl.at': 'row {a} → {b}', 'tbl.atOne': 'row {n}', 'ex.rowOld': 'Row (old)', 'ex.rowNew': 'Row (new)', 'ex.row': 'Row', 'swap': 'Swap the old and new file',
    'net.part': 'This section could not be loaded. Check your internet connection, then press the tab again; if that does not help, refresh the page.', 'net.export': 'The Excel file could not be prepared. Check your internet connection and try again.',
    'ex.btn': 'Download the differences (Excel)', 'ex.done': 'Downloaded: {name}', 'ex.sheet.summary': 'Summary', 'ex.old': 'old', 'ex.new': 'new', 'ex.diff': 'change',
    'ex.k.file': 'File', 'ex.k.key': 'Key', 'ex.k.rows': 'Rows', 'ex.k.measure': 'Tracked column', 'ex.k.date': 'Date',
    'ex.k.sheet': 'Sheet', 'ex.k.tol': 'Numeric tolerance', 'ex.k.ci': 'Upper/lower case', 'ex.k.zeros': 'Leading zeros in the key', 'ex.ci.on': 'ignored', 'ex.ci.off': 'compared', 'ex.k.cols': 'Column changes', 'ex.k.within': 'Within tolerance', 'ex.k.up': 'Changed rows: increases', 'ex.k.down': 'Changed rows: decreases', 'ex.k.nup': 'Rows that rose', 'ex.k.ndown': 'Rows that fell', 'ex.k.median': 'Median change', 'ex.pts': 'pts', 'ex.note': 'Generated with Kıyas (kiyas.ysfdurak.com). Changed cells are yellow, new rows blue, removed rows orange.',
    'n.tooLarge': 'File too large|{name} exceeds the limit (200 MB or 8 million filled cells).', 'n.xls': 'Old Excel format|{name} is an old .xls file. In Excel use File › Save As › Excel Workbook (.xlsx) and try again.',
    'n.protected': 'File is encrypted or protected|{name} could not be opened. Remove the protection and try again.', 'n.notTable': 'No table found|{name} does not look like an Excel or CSV file.',
    'n.seq': 'Row numbering not compared|{names} only numbers the rows; it shifts when a row is inserted, so it is not counted as a change.', 'n.otherSheets': 'Other sheets changed too|In these workbooks {names} also differ. The button below compares them all.', 'n.pageHeads': 'Repeated headers skipped|{n} header rows repeated on each page were not compared.', 'n.pageHeads.one': 'Repeated header skipped|1 header row repeated on a page was not compared.', 'n.totals': 'Total rows set aside|{n} total rows were not compared: {labels}.', 'n.totals.one': 'Total row set aside|1 total row was not compared: {labels}.', 'n.empty': 'Empty file|{name} has no filled cells.',
    'n.noRowsA': 'No data rows|The old version has no data rows below the header; every row of the new version counts as added.', 'n.noRowsB': 'No data rows|The new version has no data rows below the header; every row of the old version counts as removed.',
    'n.period': 'Columns with a new period|Columns whose names differ only by year or month were matched: {text}.',
    'n.cols': 'Column changes|{text}', 'n.noKey': 'No key|Rows were matched by content and file order. If the rows were reordered, the result may be wrong; choose a key in the settings.',
    'n.sheets': 'Different sheets|The old version uses sheet "{a}" and the new version sheet "{b}". Make sure these are the right sheets.',
    'n.keyNorm': 'Keys written differently, treated as the same|{n} matched rows have a key that is written differently in the two files: {ex}. Differences treated as the same: leading and trailing spaces, number format (123 and 123.0), date format; and, if turned on in the settings, letter case and leading zeros. Exponent notation ("1E3") and signs are never matched. If these are separate items, make the spelling distinct in the file or add a second key column.',
    'n.keyNorm.one': 'Keys written differently, treated as the same|1 matched row has a key that is written differently in the two files: {ex}. Differences treated as the same: leading and trailing spaces, number format (123 and 123.0), date format; and, if turned on in the settings, letter case and leading zeros. Exponent notation ("1E3") and signs are never matched. If these are separate items, make the spelling distinct in the file or add a second key column.',
    'n.keyWide': 'The key was widened automatically|"{col}" alone does not tell rows apart ({ex}), so the key became {cols}. If that is wrong, choose the key yourself in "Comparison settings".', 'n.keyWideNoEx': 'The key was widened automatically|"{col}" alone does not tell rows apart, so the key became {cols}. If that is wrong, choose the key yourself in "Comparison settings".',
    'n.dateText': 'Not recognised as a date|{file}, column "{col}" was not recognised as a date and was compared as text (example: "{ex}"; the other file has "{other}"). "Changed" results in this column may be spelling differences only. Supported date formats are listed in the README.',
    'n.numBad': 'Unreadable numbers|{file}, column "{col}": {n} cells could not be read as numbers (example: "{ex}"); they are not in the total and were compared as text.',
    'n.numBad.one': 'Unreadable numbers|{file}, column "{col}": 1 cell could not be read as a number (example: "{ex}"); it is not in the total and was compared as text.',
    'n.dateBad': 'Unreadable dates|{file}, column "{col}": {n} cells were not recognised as dates and were compared as text (example: "{ex}").',
    'n.dateBad.one': 'Unreadable dates|{file}, column "{col}": 1 cell was not recognised as a date and was compared as text (example: "{ex}").',
    'n.dateMixed': 'Mixed day and month order|{file}, column "{col}" has dates written both day first and month first. The column was read as {order}; {n} cells that do not fit were not recognised as dates and were compared as text (example: "{ex}"). For days up to 12 the order cannot be told from the value: make the spelling consistent in the file.', 'date.dmy': 'day-month-year', 'date.mdy': 'month-day-year',
    'n.dateSerial': 'Excel serial number read as a date|{file}, column "{col}" held plain numbers ({ex}); because the other file has dates there, they were read as Excel dates: {ex} = {as}.',
    'n.okuma': 'The file could not be read|{name}: {neden}{satirNot}', 'n.okumaSatir': ' Row {n}.', 'n.okumaUyari': 'While reading the file|{file}: {metin}',
    'n.alanAtla': 'Unreadable rows, totals are incomplete|{file}: {n} rows do not have the same number of fields as the header ({g} fields) and were left out so that columns do not shift (rows {satirlar}). Read + left out: {okunan} + {n} = {veri}. {ikiz}The usual cause is an unquoted delimiter; exporting the file as .xlsx fixes it.',
    'n.alanAtla.one': 'Unreadable row, totals are incomplete|{file}: 1 row does not have the same number of fields as the header ({g} fields) and was left out so that columns do not shift (row {satirlar}). Read + left out: {okunan} + {n} = {veri}. {ikiz}The usual cause is an unquoted delimiter; exporting the file as .xlsx fixes it.',
    'n.alanIkiz': 'Their counterparts in the other file ({k}) were left out too and are not counted as "removed" or "added". ',
    'n.alanKisa2': 'Rows with missing last fields|In the two files, the last fields are not written in {n} rows and were read as empty cells (old: {a}, first one row {ilkA}; new: {b}, first one row {ilkB}).',
    'n.bozukHarf': 'Garbled letters|{file}: letters are garbled in {n} places ("{ex}" should be "{as}"). The text encoding was converted twice when the file was saved; these cells may look "changed". Export the file from its source again as UTF-8.',
    'n.bozukHarf.one': 'Garbled letters|{file}: letters are garbled in 1 place ("{ex}" should be "{as}"). The text encoding was converted twice when the file was saved; this cell may look "changed". Export the file from its source again as UTF-8.',
    'n.alanKisa': 'Rows with missing last fields|{file}: the last fields are not written in {n} rows and were read as empty cells (the header has {g} fields; first one: row {ilk}). Cells that look empty in these rows may be missing from the file.',
    'n.alanKisa.one': 'Row with missing last fields|{file}: the last fields are not written in 1 row and were read as empty cells (the header has {g} fields; row {ilk}). Cells that look empty in this row may be missing from the file.',
    'n.spellKeys': 'Keys differ only in how they are written|{n} added rows have a key that differs from a removed row\'s key only in how it is written ({ex}). They were treated as different codes. If it is the same item, the way the code is written changed in one of the files; correct it and choose the file again.',
    'n.spellKeys.one': 'Keys differ only in how they are written|1 added row has a key that differs from a removed row\'s key only in how it is written ({ex}). They were treated as different codes. If it is the same item, the way the code is written changed in one of the files; correct it and choose the file again.',
    'n.zeroKeys': 'Leading zeros|{n} added rows have a key that differs from a removed row\'s key only by leading zeros ({ex}). If it is the same item, the code format changed in one of the files.',
    'n.zeroKeys.one': 'Leading zeros|1 added row has a key that differs from a removed row\'s key only by leading zeros ({ex}). If it is the same item, the code format changed in one of the files.', 'n.zerosBtn': 'Turn on: ignore leading zeros', 'n.zerosOn': 'Leading zeros ignored|Leading zeros were dropped from all-digit key values ("00123" and 123 are the same row). If "001" and "1" are two different records, turn this off in "Comparison settings".',
    'n.webPage': 'The file could not be read as a table|{name} is a web page or XML, not an Excel file. Open it in Excel, save it as .xlsx and choose it again.',
    'n.noHeader': 'No header row|{file}: the first row looks like data, so it was compared too. Columns are named #1, #2.',
    'n.errCells': 'Cells with errors|{file}: {n} cells hold an error instead of a number ({list}). They were left out of the total, so the difference may be wrong.',
    'n.errCells.one': 'Cell with an error|{file}: 1 cell holds an error instead of a number ({list}). It was left out of the total, so the difference may be wrong.',
    'n.merged': 'Merged cells|The text was also written to the {n} cells below; otherwise those rows would have no group.', 'n.merged.one': 'Merged cell|The text was also written to the cell below; otherwise that row would have no group.', 'err.cell': 'row {r} {c}: {code}',
    'sum.unsure': 'Not certain: {why}.', 'sum.unsureErr': '{n} cells have errors', 'sum.unsureErr.one': '1 cell has an error', 'sum.unsureKey': 'rows could not be told apart',
    'n.noValue': 'Formula without a value|{name}: {n} formula cells have no calculated value in the file; they were read as blank. Open and save the file in Excel to store the values.',
    'n.waitB': 'Choose the new version|{name} was read ({n} filled rows). Choose the new version as well to compare.', 'n.waitA': 'Choose the old version|{name} was read ({n} filled rows). Choose the old version as well to compare.', 'n.numStyleOther': 'Number format from the other file|{file}, column "{col}" was ambiguous; it was read {style}, like the same column in the other file: "{ex}" = {as}.', 'n.numStyleUser': 'Number format you chose|{file}, column "{col}" was read {style}: "{ex}" = {as}. Your choice is also saved in the settings file.', 'n.numStyleAsk': 'Choose the number format|Column "{col}" is ambiguous in both files: "{ex}" is {tr} in Turkish format and {en} in English format. Until you choose, it is read in Turkish format; totals and differences may be wrong.', 'n.numStyleTr': 'Turkish (1.250,50)', 'n.numStyleEn': 'English (1,250.50)', 'style.tr': 'in Turkish format (1.250,50)', 'style.en': 'in English format (1,250.50)', 'n.header2': 'Header rows|Row {a} of the old version and row {b} of the new version were used as headers. Not counted as data: {x}.', 'n.headMore': 'row {no} ({text})', 'n.setDrop': 'The previous settings did not fit these files|Most of the columns in the settings are not in these files, so the columns and the key were found again. The tolerance and upper/lower case settings are kept.', 'n.setDropKey': 'The key was found again|One of the key columns in the settings is not in these files.', 'n.header': 'Header row|Row {a} of the old version and row {b} of the new version were used as headers.',
    'n.dupKeys': 'Duplicate keys|Rows with the same key were matched by content and order: {list}. The Changed table shows the source row numbers of these rows. If the order changed, the result is wrong; add a second key column in the settings.', 'n.dupNear': 'Duplicate keys|Rows with the same key were matched by content: {list}. The Changed table shows the source row numbers of these rows; check them there if they matter.', 'n.dupItem': '{k} (old {a}, new {b} rows)',
    'foot.privacy': 'Privacy: your files and results are never sent anywhere; no cookies, analytics or external fonts. Only your language choice is stored in your browser.',
    'foot.text': 'Kıyas · Yusuf Durak · open source under the Apache-2.0 licence'
  }
};
export function makeT(lang) {
  const d = D[lang] || D.tr;
  // Tekil biçim: p.n === 1 ise varsa "<anahtar>.one" kullanılır (Türkçede gerekmez, İngilizcede "1 row").
  const f = (k, p) => { let s = (p && String(p.n) === '1' && d[k + '.one']) || d[k] || D.tr[k] || k; return p ? s.replace(/\{(\w+)\}/g, (m, x) => (p[x] == null ? m : String(p[x]))) : s; };
  f.lang = D[lang] ? lang : 'tr'; return f;
}
export const DICT = D;

/** Sayı biçimi: TR 1.234.567,89 · EN 1,234,567.89; en fazla 2 ondalık (digits ile daha çok). */
export function fmt(lang, x, signed = false, digits = 2) {
  if (x == null || !Number.isFinite(x)) return '';
  const s = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'tr-TR', { maximumFractionDigits: digits }).format(Math.abs(x));
  return (x < 0 ? '−' : signed && x > 0 ? '+' : '') + s;
}
/** Sabit ondalıklı sayı (K30): toplam ve köprü değerleri ölçü sütununun ondalığıyla, hep aynı sayıda ondalıkla yazılır. */
export function fmtFixed(lang, x, signed = false, dp = 0) {
  if (x == null || !Number.isFinite(x)) return '';
  const s = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'tr-TR', { minimumFractionDigits: dp, maximumFractionDigits: dp }).format(Math.abs(x));
  return (x < 0 && s.replace(/[^1-9]/g, '') ? '−' : signed && x > 0 && s.replace(/[^1-9]/g, '') ? '+' : '') + s;
}
/** Ölçü sütununun gösterim ondalığı: iki sürümdeki en büyük (en çok 2). */
export const measureDigits = res => { const b = res.bridge; if (!b) return 0; const p = res.map.pairs[b.measure]; return Math.max(res.A.columns[p.a].decimals || 0, res.B.columns[p.b].decimals || 0); };
/** Eşlenen sütunun sonuçta görünen adı (K42): yeni sürümdeki ad. Sütun adı değiştiyse ("Tutar" → "Tutar (TL)") her sekmede ve Excel'de aynı ad. */
export const pairName = (res, k) => res.B.columns[res.map.pairs[k].b].name;
/** Tarih değeri (ISO "2026-02-01" ya da "2026-02-01 08:30") arayüz dilinde: TR 01.02.2026, EN ISO kalır (K32). */
export function fmtDate(lang, v) {
  const m = typeof v === 'string' && /^(\d{4})-(\d{2})-(\d{2})( \d{2}:\d{2})?$/.exec(v);
  return m && lang === 'tr' ? `${m[3]}.${m[2]}.${m[1]}${m[4] || ''}` : v;
}
/** İki ISO tarih arasındaki gün farkı (saatsiz); tarih değilse null. */
export function dayDiff(a, b) {
  const d = x => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? Date.UTC(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8, 10)) : null);
  const x = d(a), y = d(b); return x == null || y == null ? null : Math.round((y - x) / 864e5);
}
/**
 * Eski ve yeni değeri yan yana yazmak için ondalık sayısı: 2 ondalıkta aynı görünen iki farklı değer
 * ("3.666,69 → 3.666,69 +0") ayırt edilene kadar ondalık artar (en çok 10).
 */
export function digitsFor(lang, a, b) {
  let k = 2; while (k < 10 && a !== b && (fmt(lang, a, false, k) === fmt(lang, b, false, k) || fmt(lang, b - a, false, k) === '0')) k++;
  return k;
}
const pct = (lang, x) => {
  if (x == null || !Number.isFinite(x)) return '';
  const v = Math.abs(x * 100), n = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'tr-TR', v < 0.1 && v > 0 ? { maximumSignificantDigits: 1 } : { maximumFractionDigits: 1 }).format(v), sign = x > 0 ? '+' : x < 0 ? '−' : '';
  return lang === 'en' ? `${sign}${n}%` : `${sign}%${n}`;   // Türkçede yüzde işareti önce: +%9,9
};

/** Yüzde sütunundaki değer (oran: 0,15) arayüz dilinde (K58): TR %15, EN 15%. digits: en çok ondalık (yüzde değerinin). */
export function fmtPct(lang, x, digits = 2) {
  if (x == null || !Number.isFinite(x)) return '';
  const s = fmt(lang, x * 100, false, digits), neg = s.startsWith('−'), body = neg ? s.slice(1) : s;
  return (neg ? '−' : '') + (lang === 'en' ? `${body}%` : `%${body}`);
}
/** Yüzde sütununda fark puan olarak (K58): 0,12 → 0,15 için "+3 puan" (EN "+3 pts"). Yüzde değişim (%25) değil, puan farkıdır. */
export function fmtPts(t, lang, d, digits = 2) {
  if (d == null || !Number.isFinite(d)) return '';
  const x = d * 100; return t('unit.pts', { v: fmt(lang, x, true, digits), n: fmt(lang, Math.abs(x), false, digits) });
}
/** Eşlenen sütun k yüzde sütunu mu (iki sürümden biri)? */
export const pctCol = (res, k) => isPctPair(res.A, res.B, res.map.pairs[k]);
/**
 * Değişen hücrenin eski/yeni değeri ve farkı, ekranda ve MCP'de aynı biçimde: sayı binlik ayraçlı (iki ondalıkta aynı görünen
 * değerler ayırt edilene kadar ondalık artar), yüzde sütununda %15 ve "+3 puan", tarihte arayüz dilinde ve gün farkı.
 * Dönüş: { ot, nt, delta } (delta boş olabilir).
 */
export function cellChange(t, lang, res, k, ov, nv) {
  const { A, B, map } = res, p = map.pairs[k], ca = A.columns[p.a], cb = B.columns[p.b], pc = pctCol(res, k);
  const on = ca.type === 'number' ? parseNumber(ov, ca.style) : null, nn = ca.type === 'number' ? parseNumber(nv, cb.style) : null;
  const num = on != null && nn != null, dg = num ? (pc ? digitsFor(lang, on * 100, nn * 100) : digitsFor(lang, on, nn)) : 2;
  const one = (v, x, col) => (v == null ? t('br.blank') : pc && x != null ? fmtPct(lang, x, dg) : typeof v === 'number' ? fmt(lang, v, false, num ? dg : 2)
    : col.type === 'date' ? fmtDate(lang, String(v)) : String(v).replace(/\s+/g, ' '));
  const days = ca.type === 'date' ? dayDiff(ov, nv) : null;
  const delta = num ? (pc ? fmtPts(t, lang, nn - on, dg) : fmt(lang, nn - on, true, dg)) : days ? (days > 0 ? '+' : '−') + t('tbl.days', { n: fmt(lang, Math.abs(days)) }) : '';
  return { ot: one(ov, on, ca), nt: one(nv, nn, cb), delta };
}
/** Satır listesindeki (Eklenenler, Kalkanlar, Değişmeyenler) tek hücre: yüzde sütununda %15, tarih arayüz dilinde, sayı binlik ayraçlı. */
export function cellText(lang, v, col, pc) {
  if (v == null) return '';
  const x = pc && col.type === 'number' ? parseNumber(v, col.style) : null;
  return x != null ? fmtPct(lang, x) : typeof v === 'number' ? fmt(lang, v) : col && col.type === 'date' ? fmtDate(lang, String(v)) : String(v);
}

/** Yalnız bir dosyada olan sütunlar, okunur tek parça metin ("yeni sürümde olmayan Adet · yalnız yeni sürümde olan Fiyat"). */
export function colsText(t, res) {
  const { A, B, map } = res, parts = [];
  if (map.removed.length) parts.push(t('sum.colsGone', { names: map.removed.map(i => A.columns[i].name).join(', ') }));
  if (map.added.length) parts.push(t('sum.colsNew', { names: map.added.map(j => B.columns[j].name).join(', ') }));
  return parts.join(' · ');
}

/** Sonucun tek cümlelik özeti (web başlığı, Excel Özet sayfası ve MCP aynı cümleyi kullanır). */
/** Sonucun kesin olmadığı durumda özetin başına konur: hata hücresi izlenen sütunda ya da satırlar tek tek tanınamadıysa. */
function unsureText(t, res) {
  if (res.blocked) return '';
  const p = res.bridge ? res.map.pairs[res.bridge.measure] : null, e = p ? res.A.errs.filter(x => x.c === p.a).length + res.B.errs.filter(x => x.c === p.b).length : 0;
  const why = [e ? t('sum.unsureErr', { n: e }) : '', res.diff.dupKeys && (res.diff.changed.length || res.diff.moved.length || res.diff.added.length || res.diff.removed.length) ? t('sum.unsureKey') : ''].filter(Boolean);
  return why.length ? t('sum.unsure', { why: why.join(', ') }) + ' ' : '';
}
export const summaryText = (t, lang, res) => unsureText(t, res) + plainSummary(t, lang, res) + movedText(t, lang, res);
/** Yeri değişen mal: "3 satırın yeri değişti (Raf); bunların 1 tanesinde başka bilgi de değişti." Yoksa boş. */
const movedText = (t, lang, res) => { const v = !res.blocked && res.moves; return v ? ' ' + t(v.also ? 'sum.movedAlso' : 'sum.moved', { n: fmt(lang, v.n), k: fmt(lang, v.also), cols: v.cols.map(k => pairName(res, k)).join(', ') }) : ''; };
function plainSummary(t, lang, res) {
  const { diff: d, bridge: b } = res;
  if (res.blocked === 'noCommon') return t('sum.noCommon');
  if (!d.changed.length && !d.moved.length && !d.added.length && !d.removed.length) {
    // Satırlar aynı ama sütun kalkmış ya da eklenmişse "iki sürüm aynı" denmez (ölçü sütunu kalkmış olabilir).
    const cols = colsText(t, res);
    return cols ? t('sum.noChangeCols', { cols }) : t('sum.noChange');
  }
  if (!b) {
    const head = t('sum.noMeasure', { c: fmt(lang, d.changed.length), a: fmt(lang, d.added.length), r: fmt(lang, d.removed.length) }), u = res.unit; if (!u) return head;
    const m = pairName(res, u.measure); if (!u.up && !u.down) return `${head} ${t('sum.unitSame', { m })}`;
    return `${head} ${t(u.up && u.down ? 'sum.unit' : u.up ? 'sum.unitUp' : 'sum.unitDown', { m, u: fmt(lang, u.up), d: fmt(lang, u.down), p: unitChange(t, lang, u, u.median) })}`;
  }
  const m = pairName(res, b.measure), dp = measureDigits(res), v = (x, s) => fmtFixed(lang, x, s, dp);
  const head = Math.abs(b.delta) < 1e-9 ? t('sum.same', { m, o: v(b.oldTotal) })
    : t('sum.delta', { m, o: v(b.oldTotal), n: v(b.newTotal), d: v(b.delta, true), p: b.oldTotal ? pct(lang, b.delta / Math.abs(b.oldTotal)) : '—' });
  const parts = [], n = x => fmt(lang, x);
  if (b.counts.added) parts.push(t('sum.added', { n: n(b.counts.added), v: v(b.added, true) }));
  // "Değişen" çipi herhangi bir sütunu değişen satırı sayar; buradaki sayı yalnız izlenen sütunu değişenlerdir, bu yüzden sütun adı yazılır.
  // Artış ve azalış iki parça (K61): "8 satırda Tutar arttı +120.900 · 4 satırda azaldı −25.990"; birbirini götüren hareket görünür.
  if (b.counts.up) parts.push(t('sum.up', { n: n(b.counts.up), m, v: v(b.up, true) }));
  if (b.counts.down) parts.push(t(b.counts.up ? 'sum.downAlso' : 'sum.down', { n: n(b.counts.down), m, v: v(b.down, true) }));
  if (b.counts.within) parts.push(t('sum.within', { n: n(b.counts.within), v: v(b.within, true) }));
  if (b.counts.removed) parts.push(t('sum.removed', { n: n(b.counts.removed), v: v(-b.removed, true) }));
  // İzlenen toplam aynı ama başka sütunlar değiştiyse söylenir: yalnız "değişmedi" demek yanıltır
  const only = !b.counts.up && !b.counts.down && !b.counts.within && d.changed.length ? ' ' + t('sum.other', { n: n(d.changed.length) }) : '';
  return (parts.length ? `${head} ${t('sum.parts', { parts: parts.join(' · ') })}` : head) + only;
}
/** Birim fiyat değişimi "+%30,5"; yüzde sütununda "+3 puan" */
export const unitChange = (t, lang, u, x) => (x == null ? '—' : u.pts ? fmtPts(t, lang, x, digitsFor(lang, 0, x * 100)) : pct(lang, x) || '%0');
/** İzlenen sütunun neden toplandığı ya da toplanmadığı (ayar panelinde ve grafiğin altında) */
export const kindText = (t, res) => { const k = res.track; return k ? t(`kind.${k.kind}.${k.why}`, { ex: k.ex || '', m: pairName(res, k.k) }) : ''; };
/** "Değişen satırlardaki +94.910 farkın +60.000 kadarı fiyattan, +34.910 kadarı miktardan" (yoksa '') */
export function pvText(t, lang, res) {
  const x = res.pv; if (!x) return ''; const dp = measureDigits(res), v = y => fmtFixed(lang, y, true, dp), sum = x.price + x.volume + x.other;
  return t('pv.text', { t: v(sum), p: v(x.price), v: v(x.volume), u: pairName(res, x.u), q: pairName(res, x.q) }) + (Math.abs(x.other) >= Math.max(1, Math.abs(sum) * 0.001) ? t('pv.other', { o: v(x.other) }) : '');
}
/** Filtrenin özeti: kaç fark gösteriliyor, toplam hareketin ne kadarı bunlarda (F: rowFilter sonucu) */
export const filterText = (t, lang, res, F) => (!F.active ? '' : t(F.share == null ? 'fl.shown' : 'fl.share', { n: fmt(lang, F.shown), t: fmt(lang, F.total), m: pairName(res, res.track.k), p: (F.share > 0 ? pct(lang, F.share).replace('+', '') : lang === 'en' ? '0%' : '%0') }));
/** Ölçütün kendisi: "Fark: en az 5.000 · Değişim en az % 10 · Yalnız artan" */
export const filterRule = (t, lang, f) => [f.min != null || f.max != null ? `${t('fl.' + f.field)}: ${[f.min != null ? `${t('fl.min').toLocaleLowerCase(lang)} ${fmt(lang, f.min, false, 10)}` : '', f.max != null ? `${t('fl.max').toLocaleLowerCase(lang)} ${fmt(lang, f.max, false, 10)}` : ''].filter(Boolean).join(', ')}` : '', f.pct != null ? t('fl.pctRule', { v: fmt(lang, f.pct, false, 10) }) : '', f.dir !== 'all' ? t('fl.' + f.dir) : ''].filter(Boolean).join(' · ');
export function keyText(t, res) {
  const { key } = res, cols = key.cols.map(k => pairName(res, k)).join(' + ');
  const s = key.reason === 'none' ? t('key.none') : (key.reason === 'saved' || key.reason === 'manual' || key.reason === 'remembered') ? (key.cols.length ? t('key.' + key.reason) : t('key.noneChosen')) : t('key.' + key.reason, { cols, a: key.dupA, b: key.dupB });
  return key.reason !== 'none' && key.cols.length && key.overlap < 0.3 ? `${s} ${t('key.lowOverlap', { p: Math.round(key.overlap * 100) })}` : s;
}
/**
 * Sonucun üstündeki tek satır (ekran, MCP ve Excel aynı metni kullanır): hangi sütunlarla eşleştirildi; ikinci en iyi aday başka sonuç veriyorsa
 * kaç satırın başka satırla eşleşeceği. Anahtar tahmindir, kesin olamaz: farklı sonuç veren seçim sessiz kalmaz. rival boşsa fark yoktur.
 * same: aynı satır hem kalkan hem eklenende görünüyorsa o cümle (sameRows); düzelten bir anahtar varsa useSame düğme yazısıdır.
 * better: ayar dosyasının anahtarından belirgin iyi bir öneri varsa o cümle (keyBetter); öteki sözlerin yerine geçer, satır tek kalır.
 */
export function keyLine(t, res) {
  const { key } = res, names = ks => ks.map(k => pairName(res, k)).join(' + '), v = res.keyRival;
  const by = key.cols.length ? t('key.by', { cols: names(key.cols) }) : t('key.byNone');
  // Benzersizlik olağandır, söylenmez; söylenmesi gerekenler: benzersiz olmayan, elle ya da ayardan gelen, ortak değeri az olan anahtar
  const low = key.cols.length && key.overlap < 0.3, more = ['single', 'combo'].includes(key.reason) ? (low ? t('key.lowOverlap', { p: Math.round(key.overlap * 100) }) : '') : keyText(t, res);
  const q = res.keyBetter, f = x => fmt(t.lang, x);
  if (q) return { by: by.replace(/\.\.$/, '.'), more: '', rival: '', better: q.raf ? t('key.raf', { b: q.bozan.map(k => `"${pairName(res, k)}"`).join(', '), cols: names(q.cols), r: f(q.eski[0]), a: f(q.eski[1]), r2: f(q.yeni[0]), a2: f(q.yeni[1]), n: q.n }) : q.bozan.length && q.yeni[0] + q.yeni[1] < q.eski[0] + q.eski[1] ? t('key.better', { b: q.bozan.map(k => `"${pairName(res, k)}"`).join(', '), cols: names(q.cols), r: f(q.eski[0]), a: f(q.eski[1]), r2: f(q.yeni[0]), a2: f(q.yeni[1]) }) : t('key.betterSwap', { cols: names(q.cols), n: q.n }) };
  // Aynı satır hem kalkan hem eklenende: rakip anahtar ve ortak değer uyarısı aynı nedenden gelir, üst üste yazılmaz
  const w = res.sameName;
  if (w) return { by: by.replace(/\.\.$/, '.'), more: '', rival: '', better: '', same: t(w.blank ? 'key.sameBlank' : 'key.same', { n: f(w.n), ex: w.ex.length > 40 ? w.ex.slice(0, 39) + '…' : w.ex, cols: w.cols.map(k => `"${pairName(res, k)}"`).join(', ') }), useSame: w.better ? t('key.useSame', { cols: names(w.better) }) : '' };
  const cols = v ? names(v.cols) : '', only = v && v.cols.length < key.cols.length && v.cols.every(k => key.cols.includes(k));
  return { by: by.replace(/\.\.$/, '.'), more, rival: v ? t('key.rival', { cols: only ? t('key.only', { cols }) : cols, n: v.n }) : '' };
}
export function noteText(t, code, args = {}) {
  // Okuma hatasının nedeni ortak paketin cümlesidir; dil değişince yeniden kurulur
  if (args.neden) args = { ...args, neden: kodMetni(args.neden, t.lang), satirNot: args.satir ? t('n.okumaSatir', { n: args.satir }) : '' };
  if (args.uyari) args = { ...args, metin: uyariMetni(args.uyari, t.lang) };
  // Başlık ile metni yalnız ilk "|" ayırır: metnin içinde de olabilir (ayraç notu, kullanıcının değeri)
  const s = t('n.' + code, args), i = s.indexOf('|'); return i < 0 ? { title: s, text: '' } : { title: s.slice(0, i), text: s.slice(i + 1) };
}

/**
 * Sonuçtan çıkan notlar (web kartları ve MCP aynı listeyi kullanır). level: 'info' bilgi, 'err' sonuç yanlış olabilir, boş: dikkat.
 * Dosya düzeyindeki notlar (okunamadı, sayfa farkı, formül değeri) çağıran tarafta eklenir.
 */
export function resultNotes(t, res) {
  const { A, B, diff: d } = res, out = [], kisa = [], harf = [];
  [[A, 'a'], [B, 'b']].forEach(([T, f]) => { if (T.noHeader) out.push({ code: 'noHeader', action: 'pickHeader', args: { file: t('side.' + f) } }); });
  // CSV okuyucusunun söyledikleri (K4): alınmayan satır her zaman sayısıyla yazılır, öbür dosyadaki karşılığı ayrı sayılır (K5)
  if (res.okuma) [['a', A, res.okuma.twinB], ['b', B, res.okuma.twinA]].forEach(([f, T, ikiz]) => {
    const o = res.okuma[f]; if (!o) return; const file = t('side.' + f), l = o.atlananlar, dolu = o.uyarilar.find(u => u.kod === 'alan-dolduruldu');
    if (l.length) { const u = o.uyarilar.find(x => x.kod === 'alan-sayisi'); out.push({ code: 'alanAtla', level: 'err', args: { file, n: l.length, g: u.beklenen, veri: u.veri, okunan: u.veri - l.length, satirlar: l.slice(0, 10).map(x => x.satir).join(', ') + (l.length > 10 ? ', …' : ''), ikiz: ikiz ? t('n.alanIkiz', { k: ikiz }) : '' } }); }
    if (dolu) kisa.push({ file, n: dolu.sayi, g: dolu.beklenen, ilk: dolu.ilk });
    if (o.bozukHarf) harf.push({ file, ...o.bozukHarf });
    o.uyarilar.filter(u => !/^(alan-|onay-)/.test(u.kod)).forEach(u => out.push({ code: 'okumaUyari', level: u.kod === 'ters-bolu-kacis' ? 'info' : 'err', args: { file, uyari: u } }));
  });
  // Sondaki boş alanları yazmayan program bunu iki dosyada da yapar: dosya başına ayrı uyarı değil, sayılarıyla tek satır
  if (kisa.length > 1) out.push({ code: 'alanKisa2', args: { n: kisa[0].n + kisa[1].n, a: kisa[0].n, b: kisa[1].n, ilkA: kisa[0].ilk, ilkB: kisa[1].ilk } }); else if (kisa.length) out.push({ code: 'alanKisa', args: kisa[0] });
  if (harf.length) out.push({ code: 'bozukHarf', level: 'err', args: { file: harf.map(x => x.file).join(' + '), n: harf.reduce((k, x) => k + x.n, 0), ex: harf[0].ex, as: harf[0].as } });
  if (res.blocked) return out;
  [[A, 'a'], [B, 'b']].forEach(([T, f]) => { if (T.errs.length) out.push({ code: 'errCells', level: 'err', args: { file: t('side.' + f), n: T.errs.length, list: T.errs.slice(0, 3).map(e => t('err.cell', { r: e.row, c: T.columns[e.c].name, code: errName(e.code, t.lang) })).join(', ') + (T.errs.length > 3 ? ', …' : '') } }); });
  if (A.merged + B.merged) out.push({ code: 'merged', level: 'info', args: { n: A.merged + B.merged } });
  // Başlığın devamı sayılan satır (gün adları, Giriş | Çıkış) hiçbir zaman sessizce atlanmaz
  const alt = [[A, 'a'], [B, 'b']].flatMap(([T, f]) => T.headMore.map(m => ({ f, s: t('n.headMore', { no: m.no, text: m.text }) })));
  if (alt.length) out.push({ code: 'header2', level: 'info', action: 'pickHeader', args: { a: A.headerRow + 1, b: B.headerRow + 1, x: [...new Set(alt.map(m => m.s))].slice(0, 4).join(', ') } });
  else if (A.headerRow > 0 || B.headerRow > 0) out.push({ code: 'header', level: 'info', action: 'pickHeader', args: { a: A.headerRow + 1, b: B.headerRow + 1 } });
  if (res.setDrop) out.push({ code: res.setDrop === 'all' ? 'setDrop' : 'setDropKey', args: {} });
  if (res.askKind != null) out.push({ code: 'askKind', action: 'askKind', args: { col: pairName(res, res.askKind), name: A.columns[res.map.pairs[res.askKind].a].name } });
  if (res.fxLoss) { const x = res.fxLoss; out.push(x.all ? { code: 'fxAll', level: 'info', args: { n: x.n } } : { code: 'fxLost', args: { n: x.n, list: x.cells.slice(0, 5).map(c => t('fx.cell', { r: c.row, c: pairName(res, c.k) })).join(', ') + (x.n > 5 ? ', …' : '') } }); }
  if (d.skipped && d.skipped.length) out.push({ code: 'seq', level: 'info', args: { names: d.skipped.map(k => `"${pairName(res, k)}"`).join(', ') } });
  if (A.pageHeads + B.pageHeads) out.push({ code: 'pageHeads', level: 'info', args: { n: A.pageHeads + B.pageHeads } });
  const tot = A.skippedTotals + B.skippedTotals;
  if (tot) {
    const labels = [...new Set([...A.totals, ...B.totals].map(x => `"${x.label}"`))];
    out.push({ code: 'totals', level: 'info', args: { n: tot, labels: labels.slice(0, 4).join(', ') + (labels.length > 4 ? ', …' : '') } });
  }
  const per = res.map.pairs.filter(p => p.how === 'period'); if (per.length) out.push({ code: 'period', args: { text: per.slice(0, 6).map(p => `"${res.A.columns[p.a].name}" → "${res.B.columns[p.b].name}"`).join(' · ') + (per.length > 6 ? ' …' : '') } });
  if (res.map.removed.length || res.map.added.length) out.push({ code: 'cols', args: { text: colsText(t, res) } });
  if (!A.rows.length || !B.rows.length) out.push({ code: A.rows.length ? 'noRowsB' : 'noRowsA', level: 'err' });
  else if (d.positional) out.push({ code: 'noKey', level: 'err' });
  if (d.dupKeys) {
    const ds = d.dups || [], list = ds.slice(0, 5).map(x => t('n.dupItem', { k: x.label || '—', a: x.a, b: x.b })).join(', ') + (ds.length > 5 ? `, … (${ds.length})` : '');
    out.push({ code: res.key.reason === 'near' ? 'dupNear' : 'dupKeys', level: 'err', args: { list } });
  }
  // İki anlamlı sayı yazımı: hangi sütunun hangi yazımla okunduğu söylenir (defter: iki anlamlı girdi gösterilir)
  // 19 Aralık 2026 kararı: belirsiz sütun öbür dosyanın yazımıyla okunur; o da belirsizse soru (karar verilmeden sayılar yanlış olabilir)
  res.map.pairs.forEach(p => [[A, p.a, 'a'], [B, p.b, 'b']].forEach(([T, i, f]) => {
    const c = T.columns[i]; if (!c || !c.ambiguous || !c.ambiguous.by) return;
    out.push({ code: c.ambiguous.by === 'user' ? 'numStyleUser' : 'numStyleOther', level: 'info', args: { col: c.name, file: t('side.' + f), ex: c.ambiguous.ex, as: fmt(t.lang || 'tr', c.ambiguous.as, false, 3), style: t('style.' + c.style) } });
  }));
  (res.styleAsk || []).forEach(q => out.push({ code: 'numStyleAsk', level: 'err', action: 'numStyle', args: { col: q.col, ex: q.ex, tr: fmt(t.lang || 'tr', q.tr, false, 3), en: fmt(t.lang || 'tr', q.en, false, 3) } }));
  // K3: tarih yazımı tanınmadıysa, sıra karışıksa ya da seri numarası çevrildiyse söylenir
  (res.dates || []).forEach(x => out.push({ code: x.code, level: x.level, args: { file: t('side.' + x.side), col: x.col, n: x.n, ex: x.ex, other: x.other, as: x.as, order: x.order ? t('date.' + x.order) : '' } }));
  // K3: anahtardaki bilinçli eşleştirme ve kendiliğinden genişleyen anahtar gizli kalmaz
  const ks = res.keyShown || {}, q = v => `"${v}"`;
  if (ks.norm) out.push({ code: 'keyNorm', level: 'info', args: { n: ks.norm.n, ex: ks.norm.ex.map(([a, b]) => `${q(a)} ↔ ${q(b)}`).join(', ') } });
  if (ks.wide) out.push({ code: ks.wide.ex.length ? 'keyWide' : 'keyWideNoEx', level: 'info', args: { col: pairName(res, ks.wide.col), cols: res.key.cols.map(k => pairName(res, k)).join(' + '), ex: ks.wide.ex.map(q).join(', ') } });
  if (res.opts && res.opts.zeros) out.push({ code: 'zerosOn', level: 'info' });
  if (res.spellKeys && res.spellKeys.length) out.push({ code: 'spellKeys', level: 'err', args: { n: res.spellKeys.length, ex: res.spellKeys.slice(0, 3).map(([a, b]) => `${q(a)} ↔ ${q(b)}`).join(', ') } });
  if (res.zeroKeys && res.zeroKeys.length) out.push({ code: 'zeroKeys', action: 'zerosOn', args: { n: res.zeroKeys.length, ex: res.zeroKeys.slice(0, 3).map(([a, b]) => `${a} ↔ ${b}`).join(', ') } });
  return out;
}
