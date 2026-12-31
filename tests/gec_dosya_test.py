"""Büyük dosya okunurken aynı tarafa başka dosya ya da örnek gelirse geç biten eski dosya ekrana yazılmaz.
Çalıştırma: python3 tests/gec_dosya_test.py"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=os.path.join(KOK, 'web')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
sonuc = []
def ok(ad, kosul, ek=''): sonuc.append(bool(kosul)); print(('✓' if kosul else '✗'), ad, '' if kosul else ek)
# Adı "buyuk" ile başlayan dosyanın okunması 900 ms sürer: gerçek büyük dosyanın yaptığı, her makinede aynı
GECIK = "const o = Blob.prototype.arrayBuffer; Blob.prototype.arrayBuffer = async function () { const b = await o.call(this); if (/^buyuk/.test(this.name || '')) await new Promise(r => setTimeout(r, 900)); return b; }"
d = lambda ad, tutar: {'name': ad, 'mimeType': 'text/csv', 'buffer': ('Kod;Tutar\n' + ''.join(f'K{i};{tutar + i}\n' for i in range(5))).encode()}
with sync_playwright() as p:
    b = p.chromium.launch(); url = f'http://127.0.0.1:{srv.server_address[1]}/'
    def ac(ek=''):
        s = b.new_page(locale='tr-TR'); s.on('pageerror', lambda e: ok('sayfa hatası yok', False, str(e))); s.add_init_script(GECIK); s.goto(url + ek); s.wait_for_timeout(1200); return s
    ad = lambda s, t: s.inner_text('#file' + t)
    s = ac(); s.set_input_files('#inputA', d('buyuk.csv', 100)); s.wait_for_timeout(100); s.set_input_files('#inputA', d('kucuk.csv', 200)); s.wait_for_timeout(1800)
    ok('aynı tarafa iki dosya: son seçilen kalır', ad(s, 'A') == 'kucuk.csv', ad(s, 'A'))
    s = ac(); s.set_input_files('#inputA', d('buyuk.csv', 100)); s.wait_for_timeout(100); s.set_input_files('#inputB', d('kucuk.csv', 200)); s.wait_for_timeout(1800)
    ok('iki ayrı taraf: ikisi de yüklenir', (ad(s, 'A'), ad(s, 'B')) == ('buyuk.csv', 'kucuk.csv'), (ad(s, 'A'), ad(s, 'B')))
    s = ac()
    s.evaluate("""() => { const t = new DataTransfer(), v = 'Kod;Tutar\\nA;1\\nB;2\\n'; t.items.add(new File([v], 'buyuk-eski.csv', { lastModified: 1 })); t.items.add(new File([v], 'eski-b.csv', { lastModified: 2 }));
      document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: t, bubbles: true, cancelable: true })); }""")
    s.wait_for_timeout(100); s.set_input_files('#inputB', d('yeni-b.csv', 200)); s.wait_for_timeout(1800)
    ok('iki dosya bırakılıp B değiştirilince yeni B kalır', (ad(s, 'A'), ad(s, 'B')) == ('buyuk-eski.csv', 'yeni-b.csv'), (ad(s, 'A'), ad(s, 'B')))
    s = ac('#aylar')
    s.wait_for_selector('#moInput', state='attached') if s.query_selector('#moInput') else s.click('[data-mode="months"]'); s.wait_for_timeout(500)
    s.set_input_files('#moInput', d('buyuk 2026-01.csv', 100)); s.wait_for_timeout(100); s.set_input_files('#moInput', d('rapor 2026-02.csv', 200)); s.wait_for_timeout(1800)
    ok('Aylar: üst üste iki seçimin ikisi de listede', s.locator('.periods li').count() == 2, s.locator('.periods').inner_text())
    b.close()
print(f'{sum(sonuc)}/{len(sonuc)} geçti'); sys.exit(0 if all(sonuc) else 1)
