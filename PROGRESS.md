# İlerleme

_Son güncelleme: 13.12.2026_

## Tamamlandı
- [x] Expo SDK 58 + TypeScript + Expo Router iskeleti; Expo Go yerine bağımsız native derleme (EAS `preview` APK, iOS internal)
- [x] Sabit sürümlü yerel yapay zekâ kütüphaneleri (llama.rn 0.13.0, whisper.rn 0.7.4, sherpa-onnx 0.4.4)
- [x] Donanım analizi (RAM, kullanılabilir bellek tahmini, mimari, depolama, OS, GPU/hızlandırıcı, pil) ve model önerisi (dosya boyutu + KV önbellek + önceki yükleme sonucu)
- [x] Model yönetimi: gerçek bağlantı/boyut/SHA-256 doğrulama, arka planda indirme, duraklat/devam, silme, değiştirme
- [x] llama.rn motoru: akışlı Türkçe yanıt, durdurma, sohbet şablonu (jinja), düşünme çıktısı gizleme, GPU→CPU yedek, bellek uyarısında boşaltma, güç tasarrufunda kısa yanıt
- [x] SQLite hafıza: sohbetler, hafıza kayıtları, notlar, görevler, hatırlatıcılar, ayarlar; ilgili bağlam seçimi
- [x] Whisper bas-konuş ses tanıma (16 kHz PCM, Türkçe)
- [x] Piper Türkçe seslendirme (cümle cümle, durdurulabilir, mikrofonla çakışmaz)
- [x] Doğrulanmış araç çağrıları + onay kartı: not, görev, hatırlatıcı, alarm, zamanlayıcı, takvim, uygulama açma, cihaz durumu, hafızaya kaydet
- [x] 7 ekran ve özgün holografik arayüz (ses seviyesine tepki veren çekirdek, ses dalgası, dikey/yatay)
- [x] README (Türkçe kurulum), test planı

## Bu ortamda yapılan kontroller
- ✅ `tsc --noEmit` hatasız
- ✅ `expo export --platform android` (Metro paketleme) başarılı — tüm importlar çözülüyor
- ✅ `expo prebuild` Android + iOS başarılı: izinler, OpenCL, minSdk 26, arm64, C++20, iOS 16.4, paket görünürlüğü uygulandı
- ✅ `expo-doctor` 18/20 (kalan 2 kontrol Expo sunucusuna erişim gerektirdiği için bu ortamda çalışamadı)
- ✅ Türkçe ses arşivi indirildi, boyut + SHA-256 + lisans doğrulandı

- ✅ GitHub Actions ile Android APK derlemesi başarılı (derleme 1, ~209 MB, arm64) — Releases'te yayınlandı

## Henüz test EDİLMEDİ (gerçek telefon / EAS hesabı gerekir)
- [ ] iOS derlemesi (EAS Build + Apple Developer hesabı gerekiyor)
- [ ] Qwen3.5 GGUF indirme + yükleme + Türkçe sohbet kalitesi
- [ ] Whisper ses tanıma ve Piper seslendirme gerçek cihazda
- [ ] Bildirim, takvim, alarm, uygulama açma izinleri
- [ ] Uçak modu testi
→ Adımlar: `docs/TEST_PLANI.md`

## Sıradaki işler
- [ ] İlk EAS derlemesi ve cihaz testi sonuçlarına göre düzeltmeler
- [ ] Uzun sohbetler için otomatik özetleme (şu an bütçeye sığan son mesajlar + anahtar kelimeyle eski kayıtlar)
- [ ] Hafıza aramasında embedding (anlamsal arama)
- [ ] İsteğe bağlı "Hey JARVIS" uyandırma kelimesi (şimdilik bas-konuş)
- [ ] Uygulama ikonu ve açılış görselinin JARVIS temasına göre yeniden tasarımı
- [ ] Jest birim testleri (araç doğrulama, cümle bölme, model önerisi)
