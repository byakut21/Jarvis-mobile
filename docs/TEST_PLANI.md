# Telefonda Test Planı

Aşağıdaki testler gerçek telefon gerektirir. Her adımın sonucunu (✅ / ❌ ve gördüğünüz hata mesajı) not alın; sorun olursa bu listeyi geliştiriciye/Claude'a iletin.

## 1. Kurulum ve ilk açılış
1. APK'yı (Android) veya IPA'yı (iPhone) kurun ve uygulamayı açın.
2. Panelde "İlk kurulum" kartında RAM, boş alan ve hızlandırma bilgisinin göründüğünü kontrol edin.
3. Önerilen modelin telefonunuza uygun olduğunu kontrol edin (ör. 4 GB RAM → 0.8B).

## 2. Model indirme ve yükleme
1. Wi-Fi açıkken **Önerilen kurulumu başlat**'a basın.
2. Modeller ekranında ilerleme çubuğunun ilerlediğini görün.
3. Büyük modelde **Duraklat** → **Devam et** deneyin; indirme kaldığı yerden sürmeli.
4. İndirme bitince durumda "SHA-256 doğrulandı" yazmalı.
5. Panelde **Modeli yükle**'ye basın; durum "Model yükleniyor" → "Hazır" olmalı. Uygulama donmamalı.
6. Sistem ekranında "Aktif model" satırında GPU mu CPU mu kullanıldığına bakın.

## 3. Türkçe sohbet
1. Sohbet sekmesinde "Merhaba, kendini tanıt" yazın. Yanıt kelime kelime akmalı.
2. Uzun bir soru sorup yanıt gelirken **Durdur** (kırmızı kare) düğmesine basın; üretim durmalı.
3. "Adım ne?" → önce Ayarlar'da adınızı girin, sonra tekrar sorun.
4. **Yeni** ile yeni sohbet açın; **Geçmiş**'ten eski sohbete dönün.
5. Yanıtlarda `<think>` gibi tuhaf etiketler görünmemeli.

## 4. Ses tanıma
1. Mikrofon düğmesine basılı tutun; ilk seferde mikrofon izni istenmeli → İzin ver.
2. "Yarın hava nasıl olacak diye bir not al" deyip bırakın. Söylediğiniz metin sohbette görünmeli.
3. İzni reddedip tekrar deneyin → anlaşılır Türkçe uyarı görünmeli.

## 5. Seslendirme
1. Ayarlar → Ses → **Sesi dene**. Türkçe ses duyulmalı.
2. JARVIS konuşurken mikrofona basın; konuşma hemen kesilmeli (çakışma olmamalı).
3. Konuşma hızını 1.3x yapıp tekrar deneyin.

## 6. Hafıza
1. Sohbette "Kahvemi şekersiz içtiğimi hatırla" deyin → onay kartı çıkmalı → **Onayla**.
2. Hafıza sekmesinde kaydı görün, düzenleyin, silin.
3. Yeni sohbette "Kahvemi nasıl içerim?" diye sorun → doğru yanıt vermeli.
4. **Tüm hafızayı ve sohbetleri sil** → her şey temizlenmeli.

## 7. Not, görev, hatırlatıcı
1. "Alışveriş listesi diye not oluştur: süt, ekmek" → Notlar sekmesinde görünmeli.
2. "2 dakika sonra çayı hatırlat" → bildirim izni istenmeli; 2 dakika sonra bildirim gelmeli.
3. "Sabah 7:30'a alarm kur" → onay → Android'de Saat uygulamasında alarm oluşmalı; iPhone'da bildirimli hatırlatıcı önerilmeli.
4. "5 dakikalık zamanlayıcı kur" → Android'de Saat uygulaması, iPhone'da bildirim.
5. "Cuma saat 14'te dişçi randevusunu takvime ekle" → onay → takvimde görünmeli.
6. "WhatsApp'ı aç" → onay → uygulama açılmalı.
7. "Pil durumu nedir?" → pil/depolama bilgisi gelmeli.

## 8. Uçak modu
1. Tüm modeller indikten sonra uçak modunu açın.
2. Uygulamayı kapatıp yeniden açın. Panelde "ÇEVRİMDIŞI KULLANIMA HAZIR" ve "İNTERNET YOK" görünmeli.
3. Yazılı sohbet, sesli komut, seslendirme, not ve hatırlatıcı çalışmaya devam etmeli.

## 9. Zorlama testleri
1. Düşük RAM'li telefonda 4B modeli indirmeyi deneyin → "UYGUN DEĞİL" gösterilmeli; yüklemeye zorlanırsa anlaşılır bellek hatası çıkmalı.
2. Güç tasarrufu modunda yanıtların kısaldığını kontrol edin.
3. Telefonu yatay çevirin; panel yan yana düzene geçmeli.
