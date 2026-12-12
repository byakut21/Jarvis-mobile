/** Teknik hataları kullanıcıya anlaşılır Türkçe mesajlara çevirir. */
export function describeError(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e ?? '');
  const msg = raw.toLowerCase();
  if (/network request failed|failed to fetch|unable to resolve host|timed out|offline/.test(msg)) {
    return 'İnternet bağlantısı yok. Model indirmek için internet gerekir; indirilen modeller çevrimdışı çalışır.';
  }
  if (/out of memory|oom|failed to allocate|bad_alloc|cannot allocate|memory/.test(msg)) {
    return 'Bellek yetersiz. Diğer uygulamaları kapatın veya daha küçük bir model seçin.';
  }
  if (/no space|enospc|disk full/.test(msg)) {
    return 'Depolama alanı yetersiz. Biraz yer açıp yeniden deneyin.';
  }
  if (/permission|denied|not authorized/.test(msg)) {
    return 'Gerekli izin verilmedi. Ayarlar > Uygulamalar > JARVIS bölümünden izni açabilirsiniz.';
  }
  if (/failed to load model|unknown model architecture|invalid magic|gguf/.test(msg)) {
    return 'Model dosyası yüklenemedi. Dosya bozuk olabilir veya bu cihazla uyumsuz olabilir. Modeli silip yeniden indirin ya da daha küçük bir model deneyin.';
  }
  if (/could not find|cannot find native module|turbomodule|not linked|jsi/.test(msg)) {
    return 'Bu özellik için gerekli yerel modül bulunamadı. Uygulamanın Expo Go yerine JARVIS kurulum dosyasıyla (APK/IPA) açıldığından emin olun.';
  }
  return raw || 'Beklenmeyen bir hata oluştu.';
}
