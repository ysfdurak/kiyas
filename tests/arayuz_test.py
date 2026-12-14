#!/usr/bin/env python3
"""Arayüz testi (gerçek Chromium, Playwright): çok gözlü incelemede bulunan ekran hatalarının (K..) geri gelmediğini denetler.

Kullanım:  python3 tests/arayuz_test.py            # web/ klasörünü boş bir portta kendisi sunar
           KIYAS_URL=http://localhost:8113/ python3 tests/arayuz_test.py
Gerekenler: pip install playwright && python3 -m playwright install chromium
Test dosyaları geçici klasörde üretilir (xlsx elle yazılır; openpyxl gerekmez).
"""
import contextlib
import functools
import http.server
import json
import os
import re
import sys
import tempfile
import threading
import zipfile

from playwright.sync_api import sync_playwright

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HATALAR = []


def kontrol(ad, kosul, ayrinti=''):
    print(('  ok  ' if kosul else 'HATA  ') + ad + ('' if kosul else f'  ({ayrinti})'))
    if not kosul:
        HATALAR.append(ad)


def xlsx(yol, sayfalar):
    """sayfalar: {ad: [[hücre, ...], ...]}; hücre sayı, metin, None ya da {'f': formül} (değersiz formül)."""
    adlar = list(sayfalar)
    with zipfile.ZipFile(yol, 'w') as z:
        z.writestr('[Content_Types].xml', '<Types/>')
        z.writestr('xl/workbook.xml', '<workbook><sheets>' + ''.join(
            f'<sheet name="{a}" sheetId="{i + 1}" r:id="rId{i + 1}"/>' for i, a in enumerate(adlar)) + '</sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels', '<Relationships>' + ''.join(
            f'<Relationship Id="rId{i + 1}" Target="worksheets/sheet{i + 1}.xml"/>' for i in range(len(adlar))) + '</Relationships>')
        for i, a in enumerate(adlar):
            satirlar = []
            for ri, r in enumerate(sayfalar[a]):
                hucre = []
                for ci, v in enumerate(r):
                    ref = chr(65 + ci) + str(ri + 1)
                    if v is None:
                        continue
                    if isinstance(v, dict):
                        hucre.append(f'<c r="{ref}"><f>{v["f"]}</f><v></v></c>')
                    elif isinstance(v, (int, float)):
                        hucre.append(f'<c r="{ref}"><v>{v}</v></c>')
                    else:
                        hucre.append(f'<c r="{ref}" t="inlineStr"><is><t>{v}</t></is></c>')
                satirlar.append(f'<row r="{ri + 1}">{"".join(hucre)}</row>')
            z.writestr(f'xl/worksheets/sheet{i + 1}.xml', f'<worksheet><sheetData>{"".join(satirlar)}</sheetData></worksheet>')


def dosyalar(d):
    p = lambda n: os.path.join(d, n)
    stok = [['Depo', 'SKU', 'Ürün', 'Adet', 'Tutar'], ['Gebze', 'S1', 'Kalem', 2, 100], ['Gebze', 'S2', 'Koli', 3, 200], ['Tuzla', 'S3', 'Bant', 1, 50]]
    xlsx(p('stok.xlsx'), {'Rapor': stok})
    xlsx(p('ilgisiz.xlsx'), {'Rapor': [['Personel', 'Maaş'], ['Ali', 150], ['Veli', 150], ['Ayşe', 100]]})
    xlsx(p('olcuyok.xlsx'), {'Rapor': [r[:3] for r in stok]})
    xlsx(p('neg_a.xlsx'), {'R': [['Kod', 'Tutar'], ['A', -400], ['B', -100]]})
    xlsx(p('neg_b.xlsx'), {'R': [['Kod', 'Tutar'], ['A', -200], ['B', -100]]})
    xlsx(p('formul.xlsx'), {'Rapor': [*stok, [{'f': 'HYPERLINK("http://x","N1")'}, 'S9', {'f': '1+1'}, 1, 10]]})
    xlsx(p('iki_sayfa_a.xlsx'), {'Ocak': stok, 'Şubat': stok})
    xlsx(p('iki_sayfa_b.xlsx'), {'Ocak': stok, 'Şubat': stok})
    with open(p('sahte.xlsx'), 'w', encoding='utf-8') as f:
        f.write('Bu bir Excel dosyası değil\nikinci satır\n')
    with open(p('tr_a.csv'), 'w', encoding='utf-8') as f:
        f.write('Kod;Ad;Tutar\nA1;Kalem;1.000,00\nA2;Koli;2.000,00\nA3;Bant;3.666,686\n')
    with open(p('tr_b.csv'), 'w', encoding='utf-8') as f:
        f.write('Kod;Ad;Tutar\nA1;Kalem;1.000,00\nA2;Koli;2.500,00\nA3;Bant;3.666,69\n')
    with open(p('kod_a.csv'), 'w', encoding='utf-8') as f:
        f.write('Kod;Tutar\n00123;10\n00124;20\n')
    with open(p('kod_b.csv'), 'w', encoding='utf-8') as f:
        f.write('Kod;Tutar\n123;10\n124;20\n')
    with open(p('kotu_ayar.json'), 'w', encoding='utf-8') as f:
        json.dump({'version': 1, 'pairs': [['Foo', 'Bar']], 'key': ['Foo'], 'measure': 'Yok'}, f)
    return p


@contextlib.contextmanager
def sunucu():
    if os.environ.get('KIYAS_URL'):
        yield os.environ['KIYAS_URL']
        return
    class Sessiz(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    h = functools.partial(Sessiz, directory=os.path.join(KOK, 'web'))
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    try:
        yield f'http://127.0.0.1:{s.server_address[1]}/'
    finally:
        s.shutdown()


def bekle(page):
    page.wait_for_timeout(150)
    page.wait_for_function("!document.body.classList.contains('busy')")
    page.wait_for_timeout(100)


def yukle(page, a=None, b=None):
    if a:
        page.set_input_files('#inputA', a); bekle(page)
    if b:
        page.set_input_files('#inputB', b); bekle(page)


def metin(page, sec):
    return page.eval_on_selector(sec, 'e => e.innerText') if page.query_selector(sec) else ''


def ayar_ac(page):
    page.evaluate("document.querySelector('#settings').open = true")


def main():
    with tempfile.TemporaryDirectory() as d, sunucu() as url, sync_playwright() as pw:
        p = dosyalar(d)
        br = pw.chromium.launch()
        yeni = lambda **k: br.new_context(locale='tr-TR', viewport={'width': 1366, 'height': 900}, **k).new_page()
        konsol = []

        print('Örnek veri')
        page = yeni(); page.on('pageerror', lambda e: konsol.append(str(e))); page.goto(url); bekle(page)
        ozet = metin(page, '#summary')
        kontrol('K09 özet değişen sayısını sütunla adlandırır', 'satırda Tutar değişti' in ozet, ozet)
        aria = page.get_attribute('svg.bridge', 'aria-label') or ''
        kontrol('K46 köprü değerleri ekran okuyucuya', 'eski toplam' in aria and 'yeni toplam' in aria, aria)
        kontrol('K22 kesik eksenin başlangıç değeri yazılı', 'sıfırdan değil' in metin(page, '#bridge') and page.query_selector('svg.bridge .brk') is not None, metin(page, '#bridge'))
        ayar_ac(page)
        etiket = page.eval_on_selector_all('select[data-map]', 'l => l.map(s => s.getAttribute("aria-label"))')
        kontrol('K66 eşleştirme seçimlerinin erişilebilir adı var', etiket and all(etiket), etiket)
        kontrol('K27 Türkçe yüzde "%77"', re.search(r'benzer \(%\d+\)', metin(page, '#settingsBody')) is not None, metin(page, '#settingsBody')[:300])
        kontrol('K20 benzersiz anahtar dağılım listesinde yok', 'Kalem No' not in page.eval_on_selector('#setDim', 'e => e.innerText'))
        bas = page.eval_on_selector_all('.difftable th', 'l => l.map(x => x.innerText.toLowerCase())')
        kontrol('K38 değişenlerde açıklayıcı sütunlar', 'depo' in ' '.join(bas), bas)
        ws = page.eval_on_selector('.difftable td.key', 'e => getComputedStyle(e).whiteSpace')
        kontrol('K25 anahtar hücresi bölünmez', ws == 'nowrap', ws)

        print('K07 K21 tolerans')
        page.fill('#setTol', '5000'); page.press('#setTol', 'Tab'); bekle(page)
        ozet = metin(page, '#summary'); cip = int(page.eval_on_selector('#chips [data-k=changed] b', 'e => e.innerText'))
        kontrol('K07 tolerans altı fark özette ve köprüde ayrı', 'tolerans altı' in ozet and 'Tolerans altı' in metin(page, '#bridge'), ozet)
        m = re.search(r'(\d+) satırda Tutar değişti', ozet)
        kontrol('K07 özet ve çip aynı tolerans kuralıyla sayar', m is not None and int(m.group(1)) <= cip, f'{ozet} / çip {cip}')
        ayar_ac(page); page.fill('#setTol', '3,5'); page.press('#setTol', 'Tab'); bekle(page)
        tol = page.evaluate('window.__kiyas.state.settings.tol')
        kontrol('K21 "3,5" 3,5 olarak okunur', tol == 3.5, tol)
        ayar_ac(page); page.fill('#setTol', '-5'); page.press('#setTol', 'Tab'); bekle(page)
        kontrol('K21 negatif tolerans uyarı verir, değer korunur', 'Tolerans 0 ya da pozitif' in metin(page, '#setMsg') and page.evaluate('window.__kiyas.state.settings.tol') == 3.5, metin(page, '#setMsg'))

        print('K15 K16 K17 K18 K19 ayar')
        page = yeni(); page.goto(url); bekle(page); ayar_ac(page)
        page.set_input_files('#settingsInput', p('kotu_ayar.json')); page.wait_for_timeout(400); bekle(page)
        kontrol('K15 dosyaya uymayan ayar reddedilir', 'uymuyor' in metin(page, '#setMsg'), metin(page, '#setMsg'))
        kontrol('K15 eşleştirme korunur', page.eval_on_selector_all('select[data-map]', 'l => l.every(s => s.value !== "-1")'))
        ayar_ac(page); page.select_option('#setMeasure', label='Adet'); bekle(page)
        kontrol('K18 ölçü değişince anahtar "ayar dosyasından" denmez', 'Ayar dosyasından' not in metin(page, '#keyline') and 'Kaydedilmiş' not in metin(page, '#keyline'), metin(page, '#keyline'))
        kontrol('K18 eşleşme nedeni korunur', 'aynı ad' in metin(page, '#settingsBody'))
        kontrol('K16 otomatiğe dönüş düğmesi var', page.query_selector('#resetSettings') is not None)
        ayar_ac(page); page.click('input[data-key]'); bekle(page)
        notlar = metin(page, '#notices')
        kontrol('K17 anahtarsız eşleme doğru adla uyarılır', 'Anahtar yok' in notlar and 'Yinelenen anahtar' not in notlar, notlar)
        kontrol('K37 anahtarsız değişenlerde satır numarası', 'SATIR' in metin(page, '.difftable thead').upper(), metin(page, '.difftable thead'))
        ayar_ac(page); page.click('#resetSettings'); bekle(page); ayar_ac(page)
        kontrol('K16 sıfırlayınca anahtar kutuları ve anahtar geri gelir', page.eval_on_selector_all('input[data-key]', 'l => l.length') > 0 and 'Kalem No' in metin(page, '#keyline'), metin(page, '#keyline'))
        sel = page.query_selector_all('select[data-map]')
        tutar = next(i for i, s in enumerate(sel) if 'Tutar' in page.eval_on_selector(f'select[data-map="{i}"]', 'e => e.closest("tr").innerText'))
        page.select_option(f'select[data-map="{tutar}"]', label='Adet'); bekle(page)
        kontrol('K19 başka sütunun eşleşmesi kalkınca söylenir', 'eşleşmesiz kaldı' in metin(page, '#setMsg'), metin(page, '#setMsg'))

        print('K39 K40 K44 arama ve sekme')
        page = yeni(); page.goto(url); bekle(page)
        page.fill('#search', 'hadimkoy'); page.wait_for_timeout(150)
        kontrol('K39 K40 değişenlerde aksansız arama açıklayıcı sütunu bulur', page.eval_on_selector_all('.difftable tbody tr', 'l => l.length') > 0)
        kontrol('K40 sekme süzülen sayıyı gösterir', ' / ' in metin(page, '#tabs'), metin(page, '#tabs'))
        page.fill('#search', 'zzzz'); page.wait_for_timeout(150)
        kontrol('K40 sonuçsuz arama doğru mesaj', '"zzzz" için' in metin(page, '#table'), metin(page, '#table'))

        print('Dosya senaryoları')
        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('stok.xlsx'))
        kontrol('K69 tek dosyada sıradaki adım yazılır', 'Yeni sürümü seç' in metin(page, '#notices'), metin(page, '#notices'))
        yukle(page, None, p('ilgisiz.xlsx'))
        kontrol('K01 ortak sütun yok: karşılaştırılamaz', 'karşılaştırılamaz' in metin(page, '#summary'), metin(page, '#summary'))
        kontrol('K01 sayılar ve liste gösterilmez', not page.is_visible('#chips') and not page.is_visible('.rows') and page.evaluate("document.querySelector('#settings').open"))

        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('sahte.xlsx'), p('stok.xlsx'))
        kontrol('K02 okunamayan dosya hatası görünür, sonuç yok', 'Tablo bulunamadı' in metin(page, '#notices') and not page.is_visible('#summary'), metin(page, '#notices'))

        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('stok.xlsx'), p('olcuyok.xlsx'))
        kontrol('K05 sütun kalkınca "aynı" denmez', 'İki sürüm aynı' not in metin(page, '#summary') and 'Adet' in metin(page, '#summary'), metin(page, '#summary'))
        kontrol('K06 sütun farkı sonuçta not olarak', 'Sütun farkı' in metin(page, '#notices'), metin(page, '#notices'))

        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('tr_a.csv'), p('tr_b.csv'))
        hucre = metin(page, '.difftable tbody')
        kontrol('K12 metin olarak saklanan sayıda fark yazılır', '+500' in hucre, hucre)
        kontrol('K10 iki ondalıkta aynı görünen değerler ayırt edilir', '+0,004' in hucre and '3.666,686' in hucre, hucre)

        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('kod_a.csv'), p('kod_b.csv'))
        kontrol('K14 baştaki sıfır uyarısı', 'Baştaki sıfır' in metin(page, '#notices'), metin(page, '#notices'))
        kontrol('K44 boş "Değişenler" yerine dolu sekme açılır', page.eval_on_selector('#tabs [aria-selected=true]', 'e => e.dataset.tab') != 'changed')

        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('neg_a.xlsx'), p('neg_b.xlsx'))
        kontrol('K23 negatif toplamda sıfır çizgisi', page.query_selector('svg.bridge line.zero') is not None)

        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('stok.xlsx'), p('formul.xlsx'))
        kontrol('K64 değersiz formül bildirilir', 'Formülün değeri yok' in metin(page, '#notices'), metin(page, '#notices'))

        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('iki_sayfa_a.xlsx'), p('iki_sayfa_b.xlsx'))
        kontrol('K45 aynı adlı sayfalarda uyarı yok', 'Farklı sayfalar' not in metin(page, '#notices'), metin(page, '#notices'))
        page.select_option('select[data-sheet="a"]', label='Şubat'); bekle(page)
        page.select_option('select[data-sheet="b"]', label='Ocak'); bekle(page)
        kontrol('K45 farklı sayfalar uyarılır', 'Farklı sayfalar' in metin(page, '#notices'), metin(page, '#notices'))

        page = yeni(); page.goto(url); bekle(page)
        xlsx(p('fiyat_a.xlsx'), {'R': [['Kod', 'Fiyat'], ['F1', '₺2.000,00'], ['F2', '₺3.000,00']]})
        xlsx(p('fiyat_b.xlsx'), {'R': [['Kod', 'Fiyat'], ['F1', '₺2.100,00'], ['F2', '₺3.000,00']]})
        yukle(page, p('fiyat_a.xlsx'), p('fiyat_b.xlsx'))
        kontrol('K13 para birimli metinde fark yazılır', '+100' in metin(page, '.difftable tbody'), metin(page, '.difftable tbody'))
        kontrol('K13 K59 köprü yoksa nedeni yazılır (özet tekrarlanmaz)', 'Fiyat' in metin(page, '#bridge') and 'birim fiyat' in metin(page, '#bridge'), metin(page, '#bridge'))

        print('İngilizce')
        page = br.new_context(locale='en-US', viewport={'width': 1366, 'height': 900}).new_page(); page.goto(url); bekle(page)
        yukle(page, p('kod_a.csv'), p('tr_b.csv'))
        govde = page.evaluate('document.body.innerText')
        kontrol('K29 İngilizcede "1 rows" yok', not re.search(r'\b1 (new )?rows\b', govde), re.findall(r'.{20}\b1 (?:new )?rows.{10}', govde))
        page = br.new_context(locale='en-US', viewport={'width': 1366, 'height': 900}).new_page(); page.goto(url); bekle(page); ayar_ac(page)
        govde = page.evaluate('document.body.innerText').replace('Kıyas', '').replace('Türkçe', '')
        kontrol('İngilizce ekranda Türkçe harf yok', not re.search('[çğıöşüÇĞİÖŞÜ]', govde), re.findall('.{15}[çğıöşüÇĞİÖŞÜ].{15}', govde)[:5])

        kontrol('Sayfa hatası yok', not konsol, konsol)
        br.close()
    if HATALAR:
        print(f'\n{len(HATALAR)} hata: ' + ', '.join(HATALAR))
        sys.exit(1)
    print('\nArayüz testi temiz.')


if __name__ == '__main__':
    main()
