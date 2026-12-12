# JARVIS Mobile

Telefonun kendi donanımında, **internet olmadan** çalışan Türkçe kişisel yapay zekâ asistanı.

- 🧠 **Yerel yapay zekâ:** Qwen3.5 (0.8B / 2B / 4B, Q4_K_M) — llama.rn ile telefonda çalışır
- 🎙️ **Türkçe ses tanıma:** Whisper (çok dilli) — whisper.rn ile cihazda
- 🔊 **Türkçe seslendirme:** Piper (VITS) Türkçe ses — sherpa-onnx ile cihazda
- 💾 **Kalıcı hafıza:** SQLite, tüm veriler yalnızca telefonda
- 📱 **Telefon işlemleri:** not, görev, hatırlatıcı/bildirim, alarm, zamanlayıcı, takvim, uygulama açma, pil/depolama bilgisi

İnternet yalnızca modelleri **ilk kez indirmek** için gerekir.

---

## Kurulum (kodlama bilmeden)

Bu uygulama Expo Go ile **çalışmaz**, çünkü yapay zekâ kütüphaneleri telefona özel derleme ister. Derlemeyi Expo'nun bulut sunucusu (EAS) yapar; bilgisayarınıza Android Studio veya Xcode kurmanız gerekmez.

### 1. Gerekenler (bir kez)

1. **Node.js** kurun: https://nodejs.org adresinden "LTS" sürümünü indirip kurun.
2. **Ücretsiz Expo hesabı** açın: https://expo.dev/signup
3. Bu projeyi bilgisayarınıza indirin: GitHub sayfasında yeşil **Code** düğmesi → **Download ZIP** → ZIP'i açın.
   (Git biliyorsanız: `git clone https://github.com/byakut21/Jarvis-mobile.git`)

### 2. Android için APK oluşturma

Bilgisayarda proje klasörünü açın, klasörün içinde bir **Terminal / Komut İstemi** açın ve sırayla yazın:

```bash
npm install
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build -p android --profile preview
```

- `login` komutu Expo kullanıcı adınızı ve şifrenizi **kendi bilgisayarınızda** sorar. Şifrenizi kimseyle (sohbet dahil) paylaşmayın.
- `init` komutu projeyi hesabınıza bağlar; "Would you like to create a project?" sorusuna **Y** deyin.
- Derleme sırasında "Generate a new Android Keystore?" sorusu gelirse **Y** deyin (Expo imza anahtarını sizin için güvenle saklar).
- Derleme 20–40 dakika sürebilir. Bitince terminalde ve https://expo.dev hesabınızda bir **indirme bağlantısı / QR kod** çıkar.
- Telefonda bu bağlantıyı açıp APK'yı indirin ve kurun. Telefon "bilinmeyen kaynaklardan yükleme" izni isterse verin.

Kurulan uygulama bilgisayara bağlı kalmadan tek başına açılır.

### 3. iPhone için kurulum

Apple, uygulamaları App Store dışında kurmak için **ücretli Apple Developer hesabı** (yıllık 99 $) ister.

```bash
npx eas-cli@latest device:create
npx eas-cli@latest build -p ios --profile preview
```

1. `device:create` bir bağlantı/QR kod verir. iPhone'da açıp profili yükleyin (Ayarlar → Profil İndirildi → Yükle). Bu, telefonunuzu kurulum listesine ekler.
2. `build` komutu Apple hesabınıza giriş yapmanızı ister; giriş ve iki adımlı doğrulama **kendi bilgisayarınızda** yapılır. EAS sertifika ve provisioning profilini otomatik oluşturur.
3. Derleme bitince çıkan bağlantıyı iPhone'da açıp uygulamayı kurun.
4. iOS 16 ve üzeri için: Ayarlar → Gizlilik ve Güvenlik → **Geliştirici Modu**'nu açın (telefon yeniden başlar).

> Not: JARVIS, iPhone'da büyük modelleri çalıştırabilmek için Apple'ın "Increased Memory Limit" yetkisini kullanır. EAS bu yetkiyi Apple hesabınızdaki uygulama kimliğinde otomatik açar; sorun çıkarsa https://developer.apple.com → Identifiers → `com.byakut21.jarvismobile` → **Increased Memory Limit** ve **Extended Virtual Addressing** kutularını işaretleyin.

### 4. İlk açılış

1. Uygulama açılınca **Panel** ekranında telefonunuzun donanımı analiz edilir ve uygun model önerilir.
2. **"Önerilen kurulumu başlat"** düğmesine basın (Wi-Fi önerilir). Yapay zekâ modeli, ses tanıma ve Türkçe ses modeli indirilir, boyutları ve SHA-256 değerleri doğrulanır.
3. İndirme bitince **"Modeli yükle"**ye basın. Durum **Hazır** olunca konuşmaya başlayabilirsiniz.
4. Mikrofon düğmesine **basılı tutarak** konuşun, bırakınca JARVIS dinlediğini metne çevirip yanıt verir.

---

## Hangi model hangi telefona?

| Model | İndirme | Tahmini bellek (4096 bağlam) | Önerilen RAM |
|---|---|---|---|
| Qwen3.5 0.8B Q4_K_M | ~533 MB | ~0.9 GB | 3–4 GB |
| Qwen3.5 2B Q4_K_M | ~1.3 GB | ~1.6 GB | 6 GB+ |
| Qwen3.5 4B Q4_K_M | ~3.0 GB | ~3.4 GB | 8 GB+ |
| Whisper Base Q5_1 | ~60 MB | — | her cihaz |
| Whisper Small Q5_1 | ~190 MB | — | 6 GB+ |
| Piper Türkçe dfki | ~67 MB | — | her cihaz |

Uygulama yalnızca toplam RAM'e bakmaz: kullanılabilir bellek tahmini, gerçek dosya boyutu, KV önbelleği (bağlam uzunluğu) ve **o cihazdaki önceki yükleme sonuçları** birlikte değerlendirilir. Bir model yüklenemezse "YÜKLENEMEDİ" olarak işaretlenir ve daha küçük model önerilir.

## Model kaynakları

| Model | Kaynak | Lisans |
|---|---|---|
| Qwen3.5 0.8B / 2B | `huggingface.co/unsloth/Qwen3.5-0.8B-GGUF`, `unsloth/Qwen3.5-2B-GGUF` | Apache-2.0 |
| Qwen3.5 4B | `huggingface.co/bartowski/Qwen_Qwen3.5-4B-GGUF` | Apache-2.0 |
| Whisper | `huggingface.co/ggerganov/whisper.cpp` (`ggml-base-q5_1.bin`, `ggml-small-q5_1.bin`) | MIT |
| Piper Türkçe | `github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models` → `vits-piper-tr_TR-dfki-medium.tar.bz2` | CC BY-NC-SA 4.0 |

- Hugging Face dosyalarının **gerçek boyutu ve SHA-256 değeri** indirmeden hemen önce Hugging Face API'sinden okunur, indirme sonrası doğrulanır.
- Türkçe ses arşivi 13.12.2026'da indirilip doğrulandı: 67.201.221 bayt, SHA-256 `b63babae…5b3bbf` (kodda sabit).
- **Ses lisansı:** dfki sesi CC BY-NC-SA 4.0 lisanslı veri setiyle eğitilmiştir; **yalnızca ticari olmayan kullanım** içindir. Uygulamayı satmak veya ticari dağıtmak isterseniz farklı bir ses modeli gerekir. Rhasspy'deki "fahrettin" ve "fettah" Türkçe sesleri sahiplerinin isteğiyle kaldırıldığı için kullanılmamıştır. Hiçbir kişinin veya karakterin sesi klonlanmamıştır.

## Teknik altyapı (sabitlenmiş sürümler)

| Bileşen | Sürüm |
|---|---|
| Expo SDK | 58 (`expo ~58.1.3`), React Native 0.88.2, React 19.3 |
| Yerel LLM | `llama.rn 0.13.0` (Metal / OpenCL+Hexagon, CPU yedek) |
| Ses tanıma | `whisper.rn 0.7.4` |
| Seslendirme | `react-native-sherpa-onnx 0.4.4` (Piper/VITS) |
| Mikrofon (PCM akışı) | `expo-audio` `useAudioStream` (16 kHz, mono, int16) |
| Veritabanı | `expo-sqlite` |
| Model indirme | `@kesha-antonov/react-native-background-downloader 4.8.0` (duraklat/devam, arka plan) |
| Dosya / SHA-256 | `@dr.pogodin/react-native-fs 2.41.0` |

**Belgelenmiş değişiklikler:**
- Mikrofon için `@fugood/react-native-audio-pcm-stream` yerine Expo SDK 58'in kendi `useAudioStream` özelliği kullanıldı (aynı işlev, ek native modül yok).
- `react-native-sherpa-onnx`, indirme yöneticisinin 4.x sürümünü istediği için `background-downloader` 4.8.0'a sabitlendi.
- Expo Router'ın web bağımlılığındaki küçük bir sürüm çakışması nedeniyle `.npmrc` içinde `legacy-peer-deps=true` var.
- Android derlemesi yalnızca `arm64-v8a` (64-bit) içindir; 32-bit telefonlar desteklenmez.

## Proje yapısı

```
src/app/            Ekranlar (Expo Router)
  (tabs)/index.tsx  Ana kontrol paneli
  (tabs)/chat.tsx   Yazılı ve sesli sohbet
  (tabs)/notes.tsx  Notlar, görevler, hatırlatıcılar
  (tabs)/memory.tsx Kalıcı hafıza
  (tabs)/settings.tsx Ayarlar
  models.tsx        Model yönetimi
  system.tsx        Sistem bilgileri
  history.tsx       Konuşma geçmişi
src/lib/            Motor: llm, stt, tts, db, downloads, hardware, tools, context, chat
src/components/     JARVIS çekirdeği, ses dalgası, mikrofon, arayüz parçaları
plugins/            Expo config eklentisi (Android uygulama açma izinleri)
docs/TEST_PLANI.md  Telefonda yapılacak test adımları
PROGRESS.md         Tamamlanan / kalan işler
```

## Güvenlik ve gizlilik

- Yapay zekâ modeli telefonda **komut çalıştıramaz**. Yalnızca önceden tanımlı araçları (not, hatırlatıcı, takvim vb.) önerebilir. Her öneri doğrulanır, bilinmeyen veya belirsiz istekler reddedilir.
- Takvime ekleme, alarm, uygulama açma ve hafızaya kaydetme gibi işlemler **onayınız olmadan yapılmaz**.
- iOS, uygulamaların Saat uygulamasına alarm kurmasına izin vermez; JARVIS bunu açıkça söyler ve bildirimli hatırlatıcı önerir.
- Sohbetler, hafıza, notlar yalnızca telefondaki SQLite veritabanında durur.

## Geliştiriciler için

```bash
npm install
npx tsc --noEmit                 # tip kontrolü
npx expo prebuild --clean        # native projeleri üret (gerekirse)
npx eas-cli@latest build -p android --profile development   # geliştirme derlemesi
npx expo start --dev-client      # geliştirme sunucusu
```
