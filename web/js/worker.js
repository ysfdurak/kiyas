// Kıyas · karşılaştırma Worker'ı: 100 bin satırlık dosyada hesap birkaç saniye sürer; sayfa donmasın diye burada çalışır.
import { compare } from './core.js';

self.onmessage = e => {
  const { id, a, b, settings, meta } = e.data;
  try { self.postMessage({ id, ok: true, res: compare(a, b, settings, meta) }); }
  catch (err) { self.postMessage({ id, ok: false, error: String((err && err.message) || err) }); }
};
