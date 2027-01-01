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
    """sayfalar: {ad: [[hücre, ...], ...]}; hücre sayı, metin, None, {'f': formül} (değersiz formül) ya da {'pct': 0.15} (Excel'de %15 biçimli sayı)."""
    adlar = list(sayfalar)
    with zipfile.ZipFile(yol, 'w') as z:
        z.writestr('[Content_Types].xml', '<Types/>')
        z.writestr('xl/styles.xml', '<styleSheet><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="9"/></cellXfs></styleSheet>')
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
                    if isinstance(v, dict) and 'pct' in v:
                        hucre.append(f'<c r="{ref}" s="1"><v>{v["pct"]}</v></c>')
                    elif isinstance(v, dict):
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
    xlsx(p('tarih_a.xlsx'), {'R': [['Kod', 'Termin', 'Tutar'], ['T1', '2026-02-01', 10], ['T2', '2026-03-01', 20]]})
    xlsx(p('tarih_b.xlsx'), {'R': [['Kod', 'Termin', 'Tutar'], ['T1', '2026-02-03', 10], ['T2', '2026-03-01', 20]]})
    xlsx(p('dup_a.xlsx'), {'R': [['Kod', 'Tutar'], ['X1', 50], ['X1', 60], ['X2', 10]]})
    xlsx(p('dup_b.xlsx'), {'R': [['Kod', 'Tutar'], ['X1', 70], ['X1', 60], ['X2', 10]]})
    # K58: eski dosya Excel (%15 biçimli 0,15), yeni dosya CSV ("15%" metni)
    xlsx(p('oran_a.xlsx'), {'R': [['Kod', 'Oran', 'Tutar'], ['A', {'pct': 0.15}, 100], ['B', {'pct': 0.12}, 200]]})
    with open(p('oran_b.csv'), 'w', encoding='utf-8') as f:
        f.write('Kod;Oran;Tutar\nA;15%;100\nB;15%;200\n')
    # 19 Aralık 2026 kararı: iki anlamlı sayı yazımı (ikisi de belirsiz → soru; biri tek anlamlı → onun yazımı)
    for ad, icerik in (('yazim_a.csv', 'Kod;Tutar\n1;1,250\n2;2,000\n3;3,500\n'), ('yazim_b.csv', 'Kod;Tutar\n1;1.250\n2;2.000\n3;3.500\n'),
                       ('yazim_en.csv', 'Kod;Tutar\n1;1,250.00\n2;2,000.00\n3;3,600.50\n')):
        with open(p(ad), 'w', encoding='utf-8') as f:
            f.write(icerik)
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


def kapat_sor(page):
    """Sayfayı beforeunload çalıştırarak kapatır; soru çıkarsa sayfa açık kalır (dialog dinleyicisi reddeder)."""
    page.close(run_before_unload=True)
    with contextlib.suppress(Exception):
        page.wait_for_timeout(400)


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
        kontrol('K09 özet değişen sayısını sütunla adlandırır', 'satırda Tutar (TL) arttı' in ozet, ozet)
        kontrol('K61 özette artış ve azalış iki parça', re.search(r'\d+ satırda Tutar \(TL\) arttı \+[\d.]+ · \d+ satırda azaldı −[\d.]+', ozet) is not None, ozet)
        ayri = page.eval_on_selector_all('svg.bridge text.split', 'l => l.map(x => x.textContent)')
        kontrol('K61 köprüde "Değişen satırlar" tek çubuk, altında +artış ve −azalış', len(page.query_selector_all('svg.bridge rect')) == 5 and len(ayri) == 2 and ayri[0].startswith('+') and ayri[1].startswith('−') and ayri[0] in ozet and ayri[1] in ozet, ayri)
        aria = page.get_attribute('svg.bridge', 'aria-label') or ''
        kontrol('K46 köprü değerleri ekran okuyucuya', 'eski toplam' in aria and 'yeni toplam' in aria, aria)
        kontrol('K61 artış ve azalış ekran okuyucuya', 'artış +' in aria and 'azalış −' in aria, aria)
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
        kontrol('K70 örnek dosya adında "örnek" etiketi', metin(page, '#fileA .tag') == 'örnek', metin(page, '#fileA'))
        kontrol('K68 tablo başlıkları scope="col"', page.eval_on_selector_all('.difftable th', 'l => l.every(x => x.scope === "col")') and page.query_selector('.difftable caption') is not None)
        # 22 Aralık 2026: muadil karşılaştırmasından gelen üç ek (satır numarası, yer değiştirme, baştan yazılan sınır)
        at = page.eval_on_selector_all('.difftable td.key .dupat', 'l => l.map(x => x.innerText)')
        kontrol('Her değişiklikte iki dosyadaki satır numarası', len(at) == page.eval_on_selector_all('.difftable tbody tr', 'l => l.length') and re.fullmatch(r'satır \d+ → \d+', at[0]) is not None, at[:3])
        kayan = page.eval_on_selector_all('.difftable tbody tr', 'l => l.filter(r => new Set([...r.cells].filter(c => c.offsetParent).map(c => Math.round(c.getBoundingClientRect().bottom))).size > 1).length')
        kontrol('Satırın bütün hücreleri aynı çizgide biter', kayan == 0, kayan)
        kontrol('Dosya sınırı seçmeden önce yazılı', '200 MB' in metin(page, '#hint'), metin(page, '#hint'))
        ozet = lambda: page.evaluate("({ad: document.querySelector('#fileA').innerText, ekle: document.querySelector('#tab-added b').innerText, kalk: document.querySelector('#tab-removed b').innerText})")
        o1 = ozet(); page.click('#swap'); bekle(page); o2 = ozet()
        kontrol('Yer değiştirince eklenen ile kalkan ve dosya adları döner', o1['ekle'] == o2['kalk'] and o1['kalk'] == o2['ekle'] and o1['ad'] != o2['ad'], (o1, o2))
        page.click('#swap'); bekle(page); kontrol('İkinci kez basınca ilk hâline döner', ozet() == o1, (o1, ozet()))
        page.focus('#tabs [aria-selected=true]'); once = page.eval_on_selector('#tabs [aria-selected=true]', 'e => e.dataset.tab'); page.keyboard.press('ArrowRight')
        sonra = page.evaluate('document.activeElement.dataset.tab + "|" + document.activeElement.getAttribute("aria-selected") + "|" + document.querySelector("#table").getAttribute("aria-labelledby")')
        kontrol('K65 sekmelerde ok tuşu bir sonraki sekmeyi seçer, panel ona bağlı', sonra.split('|')[1] == 'true' and sonra.split('|')[0] != once and sonra.split('|')[2] == 'tab-' + sonra.split('|')[0], sonra)
        page.keyboard.press('ArrowLeft')
        ayar_ac(page); page.focus('#setTol'); page.keyboard.press('Escape')
        kontrol('K48 Escape ayar panelini kapatır', not page.evaluate("document.querySelector('#settings').open"))
        ayar_ac(page)
        kontrol('K34 ayar paneli "Karşılaştırma ayarları"', metin(page, '#settings summary') == 'Karşılaştırma ayarları', metin(page, '#settings summary'))

        print('K42 K43 K60 sekmeler, adlar, sıralama')
        page.click('#chips [data-k=same]'); page.wait_for_timeout(100)
        kontrol('K43 "Aynı" çipi değişmeyen satırları listeler', page.eval_on_selector('#tabs [aria-selected=true]', 'e => e.dataset.tab') == 'same' and page.eval_on_selector_all('.difftable tbody tr', 'l => l.length') > 0, metin(page, '#tabs'))
        page.click('#tabs [data-tab=removed]'); page.wait_for_timeout(100)
        bas = page.eval_on_selector_all('.difftable th', 'l => l.map(x => [x.innerText.trim(), x.title])')
        kontrol('K42 Kalkanlar sekmesinde ölçü yeni adıyla, eski adı ipucunda', any(b[0].lower() == 'tutar (tl)' and 'Tutar' in b[1] for b in bas) and not any(b[0].lower() == 'tutar' for b in bas), bas)
        page.click('#tabs [data-tab=changed]'); page.wait_for_timeout(100)
        kontrol('K60 sıralama seçimi görünür, varsayılan dosya sırası', page.is_visible('#sort') and page.eval_on_selector('#sort', 'e => e.value') == 'file')
        page.select_option('#sort', 'impact'); page.wait_for_timeout(100)
        farklar = page.evaluate('''[...document.querySelectorAll(".difftable tbody tr")].map(tr => { const c = [...tr.querySelectorAll(".chg")].find(x => x.querySelector("b").innerText === "Tutar (TL)");
          return c ? Math.abs(+c.querySelector(".delta").innerText.replace(/[^0-9,]/g, "").replace(",", ".")) : 0; })''')
        kontrol('K60 "Büyük fark önce" en büyük Tutar farkını başa alır', farklar and farklar[0] == max(farklar) and farklar == sorted(farklar, reverse=True), farklar[:5])
        page.select_option('#sort', 'file'); page.wait_for_timeout(100)

        print('K07 K21 tolerans')
        page.fill('#setTol', '5000'); page.press('#setTol', 'Tab'); bekle(page)
        ozet = metin(page, '#summary'); cip = int(page.eval_on_selector('#chips [data-k=changed] b', 'e => e.innerText'))
        kontrol('K07 tolerans altı fark özette ve köprüde ayrı', 'tolerans altı' in ozet and 'Tolerans altı' in metin(page, '#bridge'), ozet)
        say = sum(int(x) for x in re.findall(r'(\d+) satırda (?:Tutar \(TL\) )?(?:arttı|azaldı)', ozet))
        kontrol('K07 özet ve çip aynı tolerans kuralıyla sayar', 0 < say <= cip, f'{ozet} / çip {cip}')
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
        # Satırın ikinci hücresi (eski sürümdeki sütun adı) tam "Tutar" olmalı: satır metninde seçeneklerin adları da var
        tutar = next(i for i, s in enumerate(sel) if s.evaluate('e => e.closest("tr").cells[1].innerText.trim()') == 'Tutar')
        page.select_option(f'select[data-map="{tutar}"]', label='Adet'); bekle(page)
        kontrol('K19 başka sütunun eşleşmesi kalkınca söylenir', 'eşleşmesiz kaldı' in metin(page, '#setMsg'), metin(page, '#setMsg'))
        kontrol('K19 toplamları 10 kattan fazla ayrılan sütun uyarılır (engellemez)', 'pek benzemiyor' in metin(page, '#setMsg') and 'Adet' in page.eval_on_selector(f'select[data-map="{tutar}"]', 'e => e.selectedOptions[0].text'), metin(page, '#setMsg'))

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
        kontrol('K14 uyarı kartında "Bu ayarı aç" düğmesi', page.query_selector('#notices #zerosOn') is not None, metin(page, '#notices'))
        ayar_ac(page)
        kontrol('K14 ayar varsayılan kapalı (GH-019)', not page.is_checked('#setZeros'))
        page.click('#zerosOn'); bekle(page)
        kontrol('K14 düğmeyle açılınca anahtarlar eşlenir, bilgi notu görünür', 'İki sürüm aynı' in metin(page, '#summary') and 'yok sayıldı' in metin(page, '#notices') and page.query_selector('#zerosOn') is None, metin(page, '#summary') + ' / ' + metin(page, '#notices'))
        ayar_ac(page)
        kontrol('K14 ayar panelinde kutu işaretli', page.is_checked('#setZeros'))
        with page.expect_download() as dl:
            page.click('#saveSettings')
        with open(dl.value.path(), encoding='utf-8') as f:
            kaydedilen = json.load(f)
        kontrol('K14 ayar .kiyas.json\'a yazılır', kaydedilen.get('zeros') is True, kaydedilen)
        with page.expect_download() as dl:
            page.click('#export')
        with zipfile.ZipFile(dl.value.path()) as z:
            ozet_xml = z.read('xl/worksheets/sheet1.xml').decode('utf-8')
        kontrol('K14 Excel Özet\'te ayar görünür', 'Anahtarda baştaki sıfır' in ozet_xml and 'yok sayıldı' in ozet_xml)
        ayar_ac(page); page.uncheck('#setZeros'); bekle(page)
        kontrol('K14 ayar kapatılınca uyarı geri gelir', page.query_selector('#notices #zerosOn') is not None, metin(page, '#notices'))

        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('yazim_a.csv'), p('yazim_b.csv'))
        kontrol('Karar: iki dosyada da iki anlamlı sayı → seçim düğmeleri', page.query_selector('#notices [data-numstyle="en"]') is not None and 'Sayı yazımını seç' in metin(page, '#notices'), metin(page, '#notices'))
        page.click('#notices [data-numstyle="en"]'); bekle(page)
        kontrol('Karar: İngilizce seçilince soru kalkar, seçim notu çıkar', page.query_selector('#notices [data-numstyle]') is None and 'senin seçiminle' in metin(page, '#notices'), metin(page, '#notices'))
        ayar_ac(page)
        with page.expect_download() as dl:
            page.click('#saveSettings')
        with open(dl.value.path(), encoding='utf-8') as f:
            kaydedilen = json.load(f)
        kontrol('Karar: seçilen yazım ayar dosyasına yazılır', kaydedilen.get('styles') == {'Tutar': 'en'}, kaydedilen)
        print('Ayar dosyasındaki eski anahtar (28 Aralık 2026)')
        DUR = ['Hazır', 'Yolda', 'Teslim']
        eskiS = [[4500100 + i // 2, 10 * (1 + i % 2), f'Ürün {i % 13}', DUR[i % 2], 5 + i] for i in range(80)]
        yeniS = [[r[0], r[1], r[2], DUR[DUR.index(r[3]) + 1] if i < 30 else r[3], r[4]] for i, r in enumerate(eskiS)]
        for ad, s in (('sip_a.csv', eskiS), ('sip_b.csv', yeniS)):
            with open(p(ad), 'w', encoding='utf-8') as f:
                f.write('\n'.join(';'.join(map(str, r)) for r in [['Sipariş No', 'Kalem', 'Ürün', 'Durum', 'Miktar']] + s))
        with open(p('eski_anahtar.json'), 'w', encoding='utf-8') as f:
            json.dump({'version': 1, 'pairs': [[h, h] for h in ('Sipariş No', 'Kalem', 'Ürün', 'Durum', 'Miktar')], 'key': ['Sipariş No', 'Durum']}, f)
        page = yeni(); page.goto(url); bekle(page); yukle(page, p('sip_a.csv'), p('sip_b.csv')); ayar_ac(page)
        page.set_input_files('#settingsInput', p('eski_anahtar.json')); page.wait_for_timeout(400); bekle(page)
        satir = metin(page, '#keyline')
        kontrol('ayardan gelen anahtar yerinde, öneri tek satırda', 'Sipariş No + Durum ile eşleştirildi' in satir and '"Durum" sütunu değişen satırlar' in satir and '(15 / 15); Sipariş No + Kalem ile 0 / 0 olur' in satir and metin(page, '#chips [data-k=added] b') == '15', satir)
        ayar_ac(page); page.fill('#setTol', '1'); page.press('#setTol', 'Tab'); bekle(page)
        kontrol('başka ayar değişince öneri kaybolmaz', page.query_selector('#useBetter') is not None, metin(page, '#keyline'))
        page.click('#useBetter'); bekle(page)
        kontrol('tek tıkla öneriye geçer, öteki ayar kalır', 'Sipariş No + Kalem ile eşleştirildi' in metin(page, '#keyline') and page.query_selector('#useBetter') is None and metin(page, '#chips [data-k=added] b') == '0' and page.evaluate('window.__kiyas.state.settings.tol') == 1, metin(page, '#keyline'))
        print('Yeri değişen mal (28 Aralık 2026)')
        lotA = [[f'A-{10 + i}', f'SK-{100 + i % 7}', f'L{500 + i}', 100 + i * 3] for i in range(20)]
        lotB = [[{2: 'C-40', 5: 'C-41', 8: 'C-42'}.get(i, r[0]), r[1], r[2], {8: 50, 11: 90}.get(i, r[3])] for i, r in enumerate(lotA)]
        for ad, s in (('lot_a.csv', lotA), ('lot_b.csv', lotB)):
            with open(p(ad), 'w', encoding='utf-8') as f:
                f.write('\n'.join(';'.join(map(str, r)) for r in [['Raf', 'Stok Kodu', 'Lot No', 'Miktar']] + s))
        with open(p('raf_anahtar.json'), 'w', encoding='utf-8') as f:
            json.dump({'version': 1, 'pairs': [[h, h] for h in ('Raf', 'Stok Kodu', 'Lot No', 'Miktar')], 'key': ['Raf', 'Stok Kodu', 'Lot No']}, f)
        page = yeni(); page.goto(url); bekle(page); yukle(page, p('lot_a.csv'), p('lot_b.csv'))
        cip = lambda k: metin(page, f'#chips [data-k={k}] b')
        kontrol('taşınan lot ayrı sayılır, kalktı + eklendi olmaz', [cip(k) for k in ('changed', 'moved', 'added', 'removed')] == ['2', '2', '0', '0'] and '3 satırın yeri değişti (Raf)' in metin(page, '#summary'), metin(page, '#chips') + ' / ' + metin(page, '#summary'))
        page.click('#tabs [data-tab=changed]'); page.wait_for_timeout(100)
        kontrol('miktarı da değişen lotta iki bilgi birlikte', '124' in metin(page, '#table') and '50' in metin(page, '#table') and metin(page, '#table').count('yeri değişti') == 1, metin(page, '#table'))
        page.click('#tabs [data-tab=moved]'); page.wait_for_timeout(100)
        kontrol('yeri değişenler sekmesi eski → yeni rafı gösterir', page.locator('#table tbody tr').count() == 2 and 'C-40' in metin(page, '#table') and 'A-12' in metin(page, '#table'), metin(page, '#table'))
        ayar_ac(page); page.set_input_files('#settingsInput', p('raf_anahtar.json')); page.wait_for_timeout(400); bekle(page)
        kontrol('raflı eski ayar korunur, nedeni ve önerisi yazar; olmayan sekmede kalınmaz', 'anahtarda olduğu için taşınan mal' in metin(page, '#keyline') and cip('added') == '3' and page.query_selector('#tabs [data-tab=moved]') is None and page.get_attribute('#tab-changed', 'aria-selected') == 'true', metin(page, '#keyline'))
        page.click('#useBetter'); bekle(page); kontrol('öneriye geçince taşınan yine ayrı sayılır', cip('moved') == '2' and cip('added') == '0', metin(page, '#chips'))
        print('Kodu değişen satır ve başlık satırı (28 Aralık 2026)')
        ADL = ['Alp', 'Beril', 'Ceyda', 'Doruk', 'Ebru', 'Ferit', 'Gizem', 'Hakan']; SOY = ['Akın', 'Bulut', 'Demirci', 'Ergin', 'Kurt', 'Polat', 'Sezer', 'Turan']
        kA = [[1000 + i * 3, f'{ADL[i % 8]} {SOY[i // 8]}', f'{10 + i % 19}.{10 + i % 3}.20{10 + i % 15}', 33000 + i * 170] for i in range(64)]; kA[40][1] = kA[11][1]
        kB = [list(r) for r in kA]; kB[20][0] = 7777; kB[5][3] += 900; kB.pop(50); kB.append([8001, 'Yeni Gelen', '14.09.2026', 41000])
        kH = ['Sicil No', 'Ad Soyad', 'Giriş', 'Ücret']; ust = ['Rapor', 'x', 'y', 'z']
        for ad, s in (('kod_a.csv', [kH] + kA), ('kod_b.csv', [kH] + kB), ('ust_a.csv', [ust, ['no', 'ad', 'giriş', 'ücret'], kH] + kA), ('ust_b.csv', [ust, kH] + kB)):
            with open(p(ad), 'w', encoding='utf-8') as f:
                f.write('\n'.join(';'.join(map(str, r)) for r in s))
        for g in (1366, 360):
            page = yeni(); page.set_viewport_size({'width': g, 'height': 900}); page.goto(url); bekle(page); yukle(page, p('kod_a.csv'), p('kod_b.csv'))
            satir = metin(page, '#keyline')
            kontrol(f'{g}px: kodu değişen satır tek cümleyle ve düğmesiyle söylenir', '1 kayıt hem Kalkanlar\'da hem Eklenenler\'de (ör. Ebru Demirci); "Sicil No" sütunu değişmiş olabilir.' in satir and 'bakılırsa' not in satir and metin(page, '#useSame') == 'Ad Soyad + Giriş ile eşleştir', satir)
            kontrol(f'{g}px: yana taşma yok', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
            page.click('#useSame'); bekle(page)
            kontrol(f'{g}px: düğme eşleştirir, seçim hatırlanmaz', cip('added') == '1' and cip('removed') == '1' and page.query_selector('#useSame') is None and page.evaluate("localStorage.getItem('kiyas.keys')") is None, metin(page, '#keyline') + metin(page, '#chips'))
        yukle(page, p('ust_a.csv'), p('ust_b.csv'))
        kontrol('sonraki dosyada tek seferlik anahtar taşınmaz', page.evaluate('window.__kiyas.state.settings.key') is None, page.evaluate('JSON.stringify(window.__kiyas.state.settings)'))
        ayar_ac(page); page.select_option('#setHeaderA', '2'); bekle(page); page.select_option('#setHeaderB', '1'); bekle(page)
        kontrol('başlık satırı iki dosya için ayrı seçilir', 'Sicil No ile eşleştirildi' in metin(page, '#keyline') and cip('added') == '2' and page.evaluate('document.activeElement.id') == 'setHeaderB', metin(page, '#keyline') + metin(page, '#chips'))
        with page.expect_download() as dl:
            page.click('#saveSettings')
        with open(dl.value.path(), encoding='utf-8') as f:
            kaydedilen = json.load(f)
        kontrol('başlık satırı ayar dosyasına yazılır', (kaydedilen.get('headerA'), kaydedilen.get('headerB')) == (2, 1) and 'headerFrom' not in kaydedilen, kaydedilen)
        with open(p('baslik.json'), 'w', encoding='utf-8') as f:
            json.dump(kaydedilen, f)
        page.click('#resetSettings'); bekle(page); kontrol('otomatik ayara dönülür', page.evaluate('window.__kiyas.state.res.A.headerManual') is False)
        ayar_ac(page); page.set_input_files('#settingsInput', p('baslik.json')); page.wait_for_timeout(400); bekle(page)
        kontrol('ayar dosyasındaki başlık satırı uygulanır', page.evaluate('[window.__kiyas.state.res.A.headerRow, window.__kiyas.state.res.B.headerRow]') == [2, 1] and 'Sicil No ile eşleştirildi' in metin(page, '#keyline'), metin(page, '#keyline') + metin(page, '#setMsg'))
        page.click('#swap'); bekle(page); kontrol('yer değiştirince başlık satırı da değişir', page.evaluate('[window.__kiyas.state.res.A.headerRow, window.__kiyas.state.res.B.headerRow]') == [1, 2])
        yukle(page, p('kod_a.csv'), p('kod_b.csv')); kontrol('ayardaki satır yeni dosyada kaymışsa başlık yeniden bulunur', page.evaluate('[window.__kiyas.state.res.A.headerRow, window.__kiyas.state.res.B.headerRow]') == [0, 0])
        print('Ayar başka rapora taşınmaz (sürüm denemesi 11)')
        pH = ['Personel', 'Bölüm'] + [str(d) for d in range(1, 31)]; pA = [[f'Emp {i}', 'Depo'] + ['P'] * 30 for i in range(9)]; pB = [list(r) for r in pA]; pB[0][5] = 'A'; pB[6][9] = 'A'
        pW = ['', ''] + [['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'][d % 7] for d in range(30)]
        for ad, s in (('pu_a.csv', [pH] + pA), ('pu_b.csv', [pH] + pB), ('puw_a.csv', [pH, pW] + pA), ('puw_b.csv', [pH, pW] + pB), ('ust3_a.csv', [ust, ust, ust] + [kH] + kA), ('ust3_b.csv', [ust, kH] + kB)):
            with open(p(ad), 'w', encoding='utf-8') as f:
                f.write('\n'.join(';'.join(map(str, r)) for r in s))
        for ad, yap in (('tolerans', lambda: (page.fill('#setTol', '1'), page.press('#setTol', 'Tab'))), ('harf kutusu', lambda: page.check('#setCi')), ('izlenecek sütun', lambda: page.select_option('#setMeasure', 'Ücret')), ('sütun eşleştirme', lambda: page.select_option('[data-map="2"]', '-1')), ('ayar dosyası', lambda: page.set_input_files('#settingsInput', p('kayitli.json')))):
            page = yeni(); page.goto(url); bekle(page); yukle(page, p('kod_a.csv'), p('kod_b.csv')); ayar_ac(page)
            if ad == 'tolerans':
                with page.expect_download() as dl:
                    page.click('#saveSettings')
                dl.value.save_as(p('kayitli.json'))
                with open(p('kayitli.json'), encoding='utf-8') as f:
                    kaydedilen = json.load(f)
                kontrol('ayar dosyasına iç işaret yazılmaz', not {'pairsAuto', 'measureAuto', 'keyAuto', 'source'} & set(kaydedilen) and kaydedilen['key'] == ['Sicil No'], kaydedilen)
            yap(); page.wait_for_timeout(300); bekle(page); yukle(page, p('pu_a.csv'), p('pu_b.csv'))
            kontrol(f'{ad} değişip başka rapor açılınca sonuç doğru', [cip(k) for k in ('changed', 'added', 'removed', 'same')] == ['2', '0', '0', '7'] and 'Personel ile eşleştirildi' in metin(page, '#keyline'), metin(page, '#summary') + metin(page, '#keyline') + metin(page, '#chips'))
            kontrol(f'{ad}: uymayan ayar söylenir', ('uymadı' in metin(page, '#notices')) == (ad in ('sütun eşleştirme', 'ayar dosyası')), metin(page, '#notices'))
        yukle(page, p('puw_a.csv'), p('puw_b.csv')); kontrol('başlığın devamı sayılan satır söylenir', '2. satır (Pzt · Sal · Çar · Per) veri sayılmadı' in metin(page, '#notices') and cip('same') == '7', metin(page, '#notices'))
        ayar_ac(page); page.check('#setSub'); bekle(page); kontrol('"alttaki satır da kayıttır" seçilince satır geri gelir', cip('same') == '8' and 'veri sayılmadı' not in metin(page, '#notices') and page.is_checked('#setSub'), metin(page, '#chips'))
        with page.expect_download() as dl:
            page.click('#saveSettings')
        with open(dl.value.path(), encoding='utf-8') as f:
            kontrol('seçim ayar dosyasına yazılır', json.load(f).get('subData') is True)
        page.uncheck('#setSub'); bekle(page); kontrol('geri alınır', cip('same') == '7')
        page = yeni(); page.goto(url); bekle(page); yukle(page, p('ust3_a.csv'), p('ust3_b.csv')); ayar_ac(page); page.set_input_files('#settingsInput', p('baslik.json')); page.wait_for_timeout(400); bekle(page)
        kontrol('ayarın başlığı başka satırdaysa sütun adlarıyla bulunur', page.evaluate('[window.__kiyas.state.res.A.headerRow, window.__kiyas.state.res.B.headerRow]') == [3, 1] and 'Ayar uygulandı' in metin(page, '#setMsg') and cip('added') == '2', metin(page, '#setMsg') + metin(page, '#chips'))
        page = yeni(); page.goto(url); bekle(page); yukle(page, p('pu_a.csv'), p('pu_b.csv')); ayar_ac(page); page.set_input_files('#settingsInput', p('baslik.json')); page.wait_for_timeout(400); bekle(page)
        kontrol('uymayan başlıklı ayar doğru nedenle geri çevrilir', 'başlık satırı bulunamadı' in metin(page, '#setMsg') and 'şu sütunlar yok' not in metin(page, '#setMsg'), metin(page, '#setMsg'))
        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('yazim_a.csv'), p('yazim_en.csv'))
        kontrol('Karar: öbür dosya tek anlamlıysa soru yok, onun yazımıyla okunur', page.query_selector('#notices [data-numstyle]') is None and 'öbür dosya' in metin(page, '#notices') and '100,5' in metin(page, '#summary'), metin(page, '#summary') + ' / ' + metin(page, '#notices'))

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

        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('oran_a.xlsx'), p('oran_b.csv'))
        hucre = metin(page, '.difftable tbody')
        kontrol('K58 Excel %15 ile CSV "15%" aynı: yalnız B değişti', metin(page, '#chips [data-k=changed] b') == '1' and metin(page, '#chips [data-k=same] b') == '1', metin(page, '#chips'))
        kontrol('K58 yüzde sütununda fark puan olarak', '%12' in hucre and '%15' in hucre and '+3 puan' in hucre and '0,15' not in hucre, hucre)
        page.click('#tabs [data-tab=same]'); page.wait_for_timeout(100)
        kontrol('K58 değişmeyenlerde yüzde biçimi', '%15' in metin(page, '.difftable tbody'), metin(page, '.difftable tbody'))
        ayar_ac(page)
        kontrol('K58 tolerans ipucu yüzde sütununu anlatır', 'puan' in metin(page, '#settingsBody'), metin(page, '#settingsBody')[-300:])
        with page.expect_download() as dl:
            page.click('#export')
        with zipfile.ZipFile(dl.value.path()) as z:
            stil = z.read('xl/styles.xml').decode('utf-8')
        kontrol('K58 Excel\'de fark puan biçimli', 'General&quot; puan&quot;' in stil and 'numFmtId="9"' in stil)

        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('tarih_a.xlsx'), p('tarih_b.xlsx'))
        hucre = metin(page, '.difftable tbody')
        kontrol('K32 tarih Türkçe biçimde, fark gün olarak', '01.02.2026' in hucre and '03.02.2026' in hucre and '+2 gün' in hucre and '2026-02' not in hucre, hucre)

        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('dup_a.xlsx'), p('dup_b.xlsx'))
        kontrol('K51 yinelenen anahtar notu anahtarı adıyla yazar', 'X1 (eski 2, yeni 2 satır)' in metin(page, '#notices'), metin(page, '#notices'))
        kontrol('K51 değişen satırda kaçıncı tekrar ve kaynak satır', '1. tekrar · satır 2 → 2' in metin(page, '.difftable tbody'), metin(page, '.difftable tbody'))
        page.click('#tabs [data-tab=changed]')   # tarayıcı beforeunload'ı yalnız kullanıcı etkileşiminden sonra sorar
        sorular = []
        page.on('dialog', lambda dl: (sorular.append(dl.type), dl.dismiss()))
        kapat_sor(page)
        kontrol('K52 kullanıcı dosyası yüklüyken sayfadan çıkış sorulur', 'beforeunload' in sorular, sorular)
        page = yeni(); page.goto(url); bekle(page); page.click('#tabs [data-tab=changed]')
        sorular2 = []
        page.on('dialog', lambda dl: (sorular2.append(dl.type), dl.dismiss()))
        kapat_sor(page)
        kontrol('K52 örnekte çıkış sorulmaz', not sorular2, sorular2)

        print('Büyük dosya: hesap sürerken (KIY-06)')
        page = yeni(); page.goto(url); bekle(page)
        yukle(page, p('tr_a.csv'), p('tr_b.csv')); eski = metin(page, '#summary')
        for ad, ek in (('buyuk_a.csv', 0), ('buyuk_b.csv', 1)):
            with open(p(ad), 'w', encoding='utf-8') as f:
                f.write('Kod;Depo;Tutar\n' + ''.join(f'K{i:06d};D{i % 9};{i % 700 + (ek if i % 500 == 0 else 0)},25\n' for i in range(60000)))
        page.set_input_files('#inputA', p('buyuk_a.csv')); page.wait_for_selector('#calc:not([hidden])')
        kontrol('Hesap sürerken eski sonuç görünmez', not page.is_visible('#summary') and not page.is_visible('.rows'), eski)
        kontrol('Kaç satırın karşılaştırıldığı yazar', '60.00' in metin(page, '#calcText') and 'karşılaştırılıyor' in metin(page, '#calcText'), metin(page, '#calcText'))
        page.click('#cancelRun')
        kontrol('Vazgeçince eski sonuç yeni dosyanınmış gibi dönmez', not page.is_visible('#summary') and 'durduruldu' in metin(page, '#notices'), metin(page, '#notices'))
        page.wait_for_timeout(1500); kontrol('Vazgeçilen hesabın sonucu sonradan gelmez', not page.is_visible('#summary'))
        page.click('#runAgain'); bekle(page); kontrol('Yeniden başlatılır', page.is_visible('#summary'), metin(page, '#notices'))
        page.set_input_files('#inputB', p('buyuk_b.csv'))
        with contextlib.suppress(Exception):   # okuma sürerken 'busy' henüz yoktur: beklenen cümle beklenir
            page.wait_for_function("!document.body.classList.contains('busy') && /120 satırda/.test(document.querySelector('#summary').textContent)", timeout=60000)
        once = metin(page, '#summary')
        kontrol('Büyük çiftte sonuç doğru', '120 satırda' in once and '+120' in once, once)
        ayar_ac(page); page.check('#setCi'); page.wait_for_selector('#calc:not([hidden])'); page.click('#cancelRun')
        kontrol('Ayar değişikliğinden vazgeçince önceki sonuç ve ayar durur', metin(page, '#summary') == once and not page.is_checked('#setCi'), metin(page, '#summary'))
        page.set_input_files('#inputA', p('buyuk_b.csv')); page.wait_for_selector('#calc:not([hidden])'); page.set_input_files('#inputB', p('sahte.xlsx')); page.wait_for_timeout(2500)
        kontrol('Hesap sürerken dosya okunamazsa eski hesabın sonucu gelmez', not page.is_visible('#summary') and not page.is_visible('#calc'), metin(page, '#notices'))

        print('Telefon (390 px)')
        page = br.new_context(locale='tr-TR', viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True).new_page(); page.goto(url); bekle(page)
        kontrol('K24 telefonda köprü yana kayıyorsa ipucu görünür', page.is_visible('#bridgeScroll') and page.query_selector('.bridgewrap.scrolls') is not None, metin(page, '#bridge'))
        # K61: artış/azalış satırları grafiğin içinde, okunur boyutta ve birbirinin üstüne binmiyor
        kutu = page.evaluate('''(() => { const s = document.querySelector("svg.bridge").getBoundingClientRect();
          const l = [...document.querySelectorAll("svg.bridge text.split")].map(e => e.getBoundingClientRect());
          return { n: l.length, ic: l.every(r => r.left >= s.left - 1 && r.right <= s.right + 1 && r.bottom <= s.bottom + 1), ust: l.length === 2 && l[0].bottom <= l[1].top + 1, h: Math.min(...l.map(r => r.height)) }; })()''')
        kontrol('K61 telefonda artış/azalış köprünün içinde, üst üste binmiyor', kutu['n'] == 2 and kutu['ic'] and kutu['ust'] and kutu['h'] >= 10, kutu)
        page.click('#tabs [data-tab=changed]'); page.wait_for_timeout(100)
        ctx = page.eval_on_selector_all('.difftable th.ctx', 'l => l.filter(x => getComputedStyle(x).display !== "none").map(x => x.innerText)')
        kontrol('K38 telefonda yalnız ilk açıklayıcı sütun görünür', len(ctx) == 1 and ctx[0].lower() == 'depo', ctx)
        # Sayfa, tablo kutusu ve değişen hücrelerin içeriği (flex satırı hücreden taşabilir) ekran içinde kalmalı
        tasma = page.evaluate('''(() => { const w = document.querySelector(".rows .tablewrap"), r = w.getBoundingClientRect().right;
          return [document.documentElement.scrollWidth, innerWidth, w.scrollWidth - w.clientWidth, Math.max(0, ...[...document.querySelectorAll(".difftable .chg, .difftable .delta")].map(e => e.getBoundingClientRect().right - r))]; })()''')
        kontrol('K38 telefonda yatay taşma yok (sayfa ve Değişenler tablosu)', tasma[0] <= tasma[1] and tasma[2] <= 1 and tasma[3] <= 1, tasma)
        ayar_ac(page)
        kirp = page.evaluate('[...document.querySelectorAll(".maptable td:last-child")].some(td => td.scrollWidth > td.clientWidth + 1) || (w => w.scrollWidth > w.clientWidth + 1)(document.querySelector("#settingsBody .tablewrap"))')
        kontrol('K26 telefonda ayar tablosunun durum sütunu kırpılmaz', not kirp)

        uzun = 'SPPI INDEX OUTPUT DOMESTIC Hizmet üretici fiyat endeksi yurt içi, ulaştırma ve depolama hizmetleri, 2015=100 toplam tutar'
        for ad, zam in (('u_a.csv', 0), ('u_b.csv', 5)):
            with open(p(ad), 'w', encoding='utf-8') as f:
                f.write(f'Yer Kodu,{uzun},Güncelleme\n' + ''.join(f'"Çok Uzun Bir Yer Adı {i} Bölge Müdürlüğü, Türkiye",{100 + i + zam},2026-03-{10 + zam} 23:19:34\n' for i in range(1, 6)))
        yukle(page, p('u_a.csv'), p('u_b.csv'))
        page.wait_for_timeout(200); gen = [page.evaluate('document.documentElement.scrollWidth'), page.viewport_size['width']]
        kontrol('Telefonda çok uzun sütun adı ve anahtar sayfayı genişletmez', gen[0] <= gen[1], gen)

        # Filtre: liste daralır, özet aynı kalır; hatalı sayı söylenir; ayar değişince ve dosyalar yer değişince korunur
        page = br.new_context(locale='tr-TR', viewport={'width': 390, 'height': 850}).new_page(); page.goto(url); bekle(page)
        ozet = page.inner_text('#summary'); page.click('#filter summary'); page.fill('#flMin', '10.000'); page.press('#flMin', 'Tab'); page.wait_for_timeout(100)
        sek = page.inner_text('#tabs [data-tab=changed] b'); say = page.locator('#table tbody tr').count()
        kontrol('Filtre listeyi daraltır, özet değişmez', '/' in sek and 0 < say < 12 and page.inner_text('#summary') == ozet, [sek, say])
        kontrol('Filtre payı yazılır', 'farktan' in page.inner_text('#filterLine') and '%' in page.inner_text('#filterLine'), page.inner_text('#filterLine'))
        page.fill('#flPct', 'abc'); page.press('#flPct', 'Tab'); kontrol('Filtrede sayı olmayan değer söylenir', page.inner_text('#flMsg') != '' and page.get_attribute('#flPct', 'aria-invalid') == 'true')
        page.fill('#flPct', ''); page.press('#flPct', 'Tab'); page.click('#settings summary'); page.check('#setCi'); page.wait_for_timeout(400)
        kontrol('Filtre başka ayar değişince kalır', page.input_value('#flMin') == '10.000' and '/' in page.inner_text('#tabs [data-tab=changed] b'))
        page.click('#swap'); page.wait_for_timeout(500); kontrol('Filtre dosyalar yer değişince kalır', page.input_value('#flMin') == '10.000')
        kontrol('Filtre telefonda taşmaz', page.evaluate('document.documentElement.scrollWidth') <= 390)
        page.click('#flClear'); kontrol('Filtre kaldırılır', page.inner_text('#filterLine') == '' and '/' not in page.inner_text('#tabs [data-tab=changed] b'))

        # Bütün sayfalar: tek düğme, satırdan sayfa açılır; fiyat/miktar cümlesi
        import openpyxl
        for ad, z in (('s1.xlsx', 0), ('s2.xlsx', 1)):
            w = openpyxl.Workbook(); w.active.title = 'Gebze'
            for sh, k in ((w['Gebze'], 1), (w.create_sheet('Tuzla'), 2)):
                sh.append(['Kod', 'Miktar', 'Birim Fiyat', 'Tutar'])
                for i in range(12):
                    q, u = 3 + i + z * k, 2.5 + i + z * 0.5; sh.append([f'K{i}', q, u, round(q * u, 2)])
            w.save(p(ad))
        page = br.new_context(locale='tr-TR', viewport={'width': 390, 'height': 850}).new_page(); page.goto(url); bekle(page); yukle(page, p('s1.xlsx'), p('s2.xlsx')); page.wait_for_timeout(300)
        kontrol('Fiyat/miktar cümlesi yazılır', 'fiyattan (Birim Fiyat)' in page.inner_text('#pv') and 'miktardan (Miktar)' in page.inner_text('#pv'), page.inner_text('#pv'))
        page.click('#allSheets'); page.wait_for_function("document.querySelectorAll('#allBox tbody tr').length === 2 && !document.querySelector('#allBox [role=status]')")
        page.click('#allBox tbody tr:nth-child(2) button'); page.wait_for_timeout(500)
        kontrol('Sayfa listesinden sayfa açılır', page.eval_on_selector('select[data-sheet=b]', 'e => e.selectedOptions[0].text') == 'Tuzla' and page.is_visible('#allBox'))
        kontrol('Bütün sayfalar telefonda taşmaz', page.evaluate('document.documentElement.scrollWidth') <= 390, page.evaluate('document.documentElement.scrollWidth'))

        # Ağ yokken Aylar sekmesi ve Excel indirme: sessiz kalmaz, bağlantı gelince çalışır (hoyrat testi, 29 Aralık 2026)
        agsiz = br.new_context(viewport={'width': 390, 'height': 844}, locale='tr-TR'); g = agsiz.new_page(); yakalanmayan = []
        g.on('pageerror', lambda e: yakalanmayan.append(str(e))); g.goto(url); g.wait_for_selector('#export'); agsiz.set_offline(True)
        g.click('[data-mode=months]'); g.wait_for_timeout(600)
        kontrol('Ağ yokken Aylar: neden yazılır', 'yüklenemedi' in g.inner_text('#months'), g.inner_text('#months')[:80])
        g.click('[data-mode=two]'); g.click('#export'); g.wait_for_timeout(600)
        kontrol('Ağ yokken Excel: neden yazılır', 'hazırlanamadı' in g.inner_text('#exMsg'), g.inner_text('#exMsg'))
        agsiz.set_offline(False); g.click('[data-mode=months]'); g.wait_for_timeout(1500)
        kontrol('Ağ gelince Aylar açılır', '3 kalem' in g.inner_text('#months'), g.inner_text('#months')[:80])
        kontrol('Ağ yokken yakalanmamış hata yok', not yakalanmayan, yakalanmayan); agsiz.close()
        # Aylar kipi: örnek, dört dosya, üç dosyada etiket yok, geri dönüş, dil değişimi
        for ay in range(1, 6):
            w = openpyxl.Workbook(); sh = w.active; sh.append(['Kod', 'Ad', 'Birim Fiyat'])
            for i in range(20):
                sh.append([f'M{i}', f'Malzeme {i}', round((50 + i) * (1.02 ** ay) * (1.5 if i == 3 and ay == 5 else 1), 2)])
            w.save(p(f'fiyat 2026-0{ay}.xlsx'))
        page = br.new_context(locale='tr-TR', viewport={'width': 390, 'height': 850}).new_page(); page.on('pageerror', lambda e: konsol.append(str(e))); page.goto(url); bekle(page)
        page.click('[data-mode=months]'); page.wait_for_selector('.jumps li')
        kontrol('Aylar: örnekte sıçrayan 3 kalem', page.inner_text('#months h2').startswith('Mart 2026: 3 kalem'), page.inner_text('#months h2'))
        kontrol('Aylar: iki sürüm ekranı gizli', not page.is_visible('#summary') and not page.is_visible('#table'))
        page.set_input_files('#moInput', [p(f'fiyat 2026-0{x}.xlsx') for x in (3, 1, 2)]); page.wait_for_function("document.querySelectorAll('.periods li').length === 3 && !document.querySelector('#months [role=status]')")
        kontrol('Aylar: 3 ayda sıçrama yazılmaz', 'en az 4 ay' in page.inner_text('#months') and page.locator('#months h2').count() == 0)
        page.set_input_files('#moInput', [p(f'fiyat 2026-0{x}.xlsx') for x in (5, 4)]); page.wait_for_function("document.querySelectorAll('.periods li').length === 5 && document.querySelector('#months h2')")
        kontrol('Aylar: dosyalar aya göre sıralanır', page.inner_text('.periods').split('\n')[0].startswith('Ocak 2026') and 'Mayıs 2026: 1 kalem' in page.inner_text('#months h2'), page.inner_text('.periods'))
        kontrol('Aylar: sıçrayan kalem ve cümlesi', 'M3' in page.inner_text('.jumps li') and '+%53' in page.inner_text('.jumps li') and page.locator('.jumps li').count() == 1, page.inner_text('.jumps'))
        kontrol('Aylar telefonda taşmaz', page.evaluate('document.documentElement.scrollWidth') <= 390, page.evaluate('document.documentElement.scrollWidth'))
        page.click('#langSwitch'); page.wait_for_timeout(300); kontrol('Aylar İngilizceye döner', '1 item broke away' in page.inner_text('#months h2') and 'May 2026' in page.inner_text('.periods'), page.inner_text('#months h2'))
        with page.expect_download() as ind:
            page.click('[data-mo=export]')
        ind.value.save_as(p('inen.xlsx')); w = openpyxl.load_workbook(p('inen.xlsx')); kontrol('Aylar: Excel iner', w.sheetnames == ['Jumped', 'All items'] and w['Jumped'].max_row == 2 and w['All items'].max_row == 21, w.sheetnames)
        # Dosya adında yıl yok, 12 ay: takvim sırası yazılır, ilk ay seçilir, seçilen sıra dosya çıkarınca bozulmaz (1 Ocak 2027)
        page.click('[data-mo=reset]'); page.wait_for_timeout(300); page.click('#langSwitch'); page.wait_for_timeout(300)
        TA = 'Temmuz Ağustos Eylül Ekim Kasım Aralık Ocak Şubat Mart Nisan Mayıs Haziran'.split()
        def ayDosya(ad, i): return {'name': ad + '.csv', 'mimeType': 'text/csv', 'buffer': ('Kod;Ad;Tutar\n' + ''.join(f"M{k};Kalem {k};{round((100 + k) * 1.01 ** i * (1.8 if k == 4 and i == 11 else 1), 2):.2f}\n" for k in range(12)).replace('.', ',')).encode()}
        ayBekle = lambda n: page.wait_for_function(f"document.querySelectorAll('.periods li').length === {n} && document.querySelector('#months h2') && !document.querySelector('#months [role=status]:not(#moMsg)')")
        page.set_input_files('#moInput', sorted([ayDosya(a, i) for i, a in enumerate(TA)], key=lambda f: f['name'])); ayBekle(12)
        kontrol('Aylar: yılsız 12 ayda ilk ay söylenir', 'Ocak ilk ay sayıldı' in page.inner_text('#months') and page.locator('[data-mo=up]').count() == 11, page.locator('#months .notice').all_inner_texts())
        if page.locator('#moFirst').count():
            page.select_option('#moFirst', label='Temmuz'); page.wait_for_timeout(600); ayBekle(12)
        kontrol('Aylar: ilk ay seçilince sıra döner, son aydaki sıçrama yazılır', page.inner_text('.periods').startswith('Temmuz') and page.inner_text('#months h2').startswith('Haziran: 1 kalem'), page.inner_text('#months h2'))
        page.click('.periods li:nth-child(2) [data-mo=del]'); page.wait_for_timeout(600); ayBekle(11)
        kontrol('Aylar: dosya çıkarınca düzeltilen sıra kalır', page.inner_text('.periods').startswith('Temmuz') and page.inner_text('#months h2').startswith('Haziran: 1 kalem'), page.inner_text('#months h2'))
        kontrol('Aylar: ilk ay seçimi telefonda taşmaz', page.evaluate('document.documentElement.scrollWidth') <= page.viewport_size['width'])
        page.click('[data-mo=reset]'); page.wait_for_timeout(300)
        page.set_input_files('#moInput', sorted([ayDosya(f"{a} {26 if i < 6 else 27}", i) for i, a in enumerate(TA)], key=lambda f: f['name'])); ayBekle(12)
        kontrol('Aylar: iki haneli yılla mali yıl kendiliğinden sıralanır', page.inner_text('.periods').startswith('Temmuz 2026') and page.inner_text('#months h2').startswith('Haziran 2027: 1 kalem') and page.locator('[data-mo=up]').count() == 0, page.inner_text('#months h2'))
        page.click('[data-mode=two]'); page.wait_for_timeout(200); kontrol('Aylar: iki sürüme dönülür', page.is_visible('#summary') and not page.is_visible('#months'))

        # Betik çalışmadan önceki sayfa ile sonraki aynı yükseklikte: sonradan gelen "Örnek: …" yazısı ya da dil değişimi altını itmez
        boy = "() => ['.sides', '#hint'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.y), s === '#hint' ? Math.round(r.height) : 0]; })"
        for dil in ('tr-TR', 'en-US'):
            for en in (390, 412):
                olc = []
                for betik in (False, True):
                    c = br.new_context(locale=dil, viewport={'width': en, 'height': 850}, service_workers='block'); s2 = c.new_page()
                    if not betik:
                        s2.route('**/js/*.js', lambda r: r.abort())
                    s2.goto(url); s2.evaluate('document.fonts.ready')
                    if betik:
                        bekle(s2)
                    olc.append(s2.evaluate(boy)); c.close()
                kontrol(f'Açılışta kayma yok ({dil}, {en} px)', olc[0] == olc[1], olc)

        print('Anahtar seçimi hatırlanır, yarım kalan hatırlanmaz')
        page = yeni(); page.goto(url); bekle(page)
        bas = 'Teslimat;Klm.;Malzeme;Miktar'; satir = [f'{80000100 + i * 3};{10 * (1 + i % 3)};Ürün {i};{5 + i}' for i in range(30)]
        for ad, l in (('ah_a.csv', satir), ('ah_b.csv', satir[1:]), ('ah_c.csv', satir[2:])):
            with open(p(ad), 'w', encoding='utf-8') as f: f.write('\r\n'.join([bas, *l]))
        kayit = lambda: page.evaluate("localStorage.getItem('kiyas.keys')")
        kutu = lambda i: (page.locator('#settingsBody input[data-key]').nth(i).click(), bekle(page))
        yukle(page, p('ah_a.csv'), p('ah_b.csv')); page.click('#changeKey'); kutu(0)   # yalnız Klm. kaldı: satırları ayırmıyor
        page.click('#settings summary'); page.wait_for_timeout(200)
        kontrol('Yarım kalan anahtar saklanmaz', kayit() is None, kayit())
        yukle(page, p('ah_b.csv'), p('ah_c.csv')); kontrol('Yarım kalan anahtar sıradaki dosyaya taşınmaz', 'Teslimat + Klm.' in metin(page, '#keyline'), metin(page, '#keyline'))
        page.click('#changeKey'); kutu(1); kontrol('Panel açıkken saklanmaz', kayit() is None, kayit())
        page.click('#settings summary'); page.wait_for_timeout(200)
        page.reload(); bekle(page); yukle(page, p('ah_a.csv'), p('ah_b.csv')); kontrol('Uygulanan anahtar aynı başlıklı raporda kullanılır', 'geçen seçimin' in metin(page, '#keyline'), metin(page, '#keyline'))

        print('İngilizce')
        page = br.new_context(locale='en-US', viewport={'width': 1366, 'height': 900}).new_page(); page.goto(url); bekle(page)
        yukle(page, p('kod_a.csv'), p('tr_b.csv'))
        govde = page.evaluate('document.body.innerText')
        kontrol('K29 İngilizcede "1 rows" yok', not re.search(r'\b1 (new )?rows\b', govde), re.findall(r'.{20}\b1 (?:new )?rows.{10}', govde))
        page = br.new_context(locale='en-US', viewport={'width': 1366, 'height': 900}).new_page(); page.goto(url); bekle(page); ayar_ac(page)
        kontrol('K33 İngilizcede de ürün adı "Kıyas"', page.title().startswith('Kıyas') and 'Kiyas' not in page.evaluate('document.body.innerText'), page.title())
        kontrol('K24 masaüstünde kaydırma ipucu yok', not page.is_visible('#bridgeScroll'))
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
