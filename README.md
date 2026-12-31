# Çalışma takibi (Windows, Android tablet ve telefon)

## Windows kurulumu

1. Bu sayfada **Kur.bat** dosyasına tıkla, sağ üstteki indirme düğmesiyle (⤓ "Download raw file") indir.
2. İnen **Kur.bat**'a çift tıkla. Windows "Bilgisayarınız korundu" derse **Ek bilgi** → **Yine de çalıştır**.
3. Kurulum program motorunu (yaklaşık 110 MB) ve programı indirir, masaüstüne ve Başlat menüsüne **Calisma Takibi** kısayolunu koyar ve programı açar.

İlk açılışta nasıl kullanacağını sorar:
- **Claude ile:** Claude hesabınla giriş yaparsın; 3B animasyonlar, arkadaşlarının süreleri ve telefondan erişim dahil.
- **Claude olmadan:** hesap gerekmez; sayaç, dersler, kayıtlar, Pomodoro, sesler ve müzik çubuğu çalışır. Veriler yalnızca bu bilgisayarda `%APPDATA%\Calisma Takibi\yerel-veriler.json` dosyasında durur (günlük yedeği yanında). 3B animasyon ve arkadaş görünümü yoktur.

**League of Legends:** LoL istemcisi açıksa program onu kendiliğinden bulur. Maç bulununca öne gelip "Maç bulundu" ekranını gösterir (kabul / ret düğmeleriyle; ✕ yanıt vermeden kapatır). Seçtiğin kostümün resmi (renk seçeneği seçtiysen o kostümün resmi) LoL istemcisinden alınıp arka plan olur. Oyun başlayınca çalışan sayaç molaya geçer, maç bitince "derse dön" bildirimi gelir.

Seçimi sonradan değiştirmek için üstteki müzik çubuğuna sağ tıkla. İki seçeneğin verileri ayrı tutulur. Sağ üstteki oklu düğme güncellemeleri denetler.

Program `%LOCALAPPDATA%\Calisma Takibi` klasörüne kurulur. Yeni sürümler program içinden kendiliğinden gelir: üstte **Güncelle** düğmesi çıkınca basman yeterli. Kur.bat'ı yeniden çalıştırmak da programı en son sürüme kurar; Claude girişin kayıtlı kalır.

## Tablet ve telefon (Android, HarmonyOS 4)

1. Tablette [calisma-takibi.apk](https://github.com/gapox12/calisma-takibi/raw/main/android/calisma-takibi.apk) dosyasını indir.
2. İnen dosyaya dokun. "Bilinmeyen uygulama" uyarısında tarayıcıya izin ver ve **Yükle**'ye bas.
3. İlk açılışta **Claude ile** ya da **Claude olmadan** seç. Claude girişinde Google düğmesi yerine e-posta kutusuna aynı adresi yaz.

Geri hareketi menüyü açar: sayfayı yenile, kullanım şeklini değiştir, ekranın açık kalması, güncelleme. HarmonyOS NEXT (5 ve sonrası) APK çalıştırmaz.

## Nasıl çalışır
Çalışma takibi uygulamasını kendi penceresinde açan küçük Windows programı. Üstte medya çubuğu var: şu an çalanın kapağı ve adı, önceki/oynat/sonraki düğmeleri ve sürüklenebilir ses çubuğu. Altında Claude'daki Çalışma takibi sayfası açılır.

- `app/main.js`: yükleyici. İndirilmiş daha yeni bir çekirdek varsa onu, yoksa programla gelen çekirdeği çalıştırır.
- `app/core/`: programın kendisi (pencere, medya çubuğu, Windows medya betiği).
- `update/latest.json`: güncel sürüm. Program açılışta ve 3 saatte bir buna bakar. Yeni sürüm varsa `update/bundle-<sürüm>.json` dosyasını indirir, SHA-256 ile doğrular ve "Güncelle" düğmesini gösterir.
- `Kur.bat` / `kur.ps1`: kurulum. Electron motorunu GitHub'dan, programın dosyalarını bu depodan indirir.
- `page/index.html`: Claude'daki Çalışma takibi sayfasının kopyası. `node tools/make-local.js` bundan "Claude olmadan" sürümünü (`app/core/local.html`) üretir.
- `app/core/lol.js`: LoL istemcisinin yalnızca bu bilgisayara açık yerel arayüzünü izler; `lol.html` maç bulundu ekranı.
- `tools/make-bundle.js`: `app/core/version.json`'daki sürümle güncelleme paketini üretir.

Güncelleme yayınlamak için: `app/core` dosyalarını değiştir (sayfa değiştiyse `page/index.html`'i yenileyip `node tools/make-local.js` çalıştır), `version.json`'daki sürümü yükselt, `node tools/make-bundle.js "not"` çalıştır, commit ve push.

Tablet uygulaması: `android/` klasörü (tek Java dosyası, Gradle gerekmez). `node tools/make-android.js` sayfaları `android/assets`'e kopyalar, `android/build.sh <kod> <sürüm>` APK'yı derleyip imzalar. Yeni APK çıkınca `update/android.json`'daki `versionCode` ve `versionName` yükseltilir; uygulama bunu görüp indirmeyi önerir. "Claude olmadan" sayfası ise `update/latest.json` ile kendiliğinden güncellenir. İmza anahtarı depoda durmaz.

**Notlar:** kalemle yazı ve çizim. Çizip kalemi kaldırmadan bekleyince şekil düzelir. `=` yazınca elle yazılan işlem okunup sonucu yazılır. sin, cos, tan, cot, log, ln, π ve üs de tanınır (açılar derece, içinde π varsa radyan). PDF eklenip üstüne yazılabilir, sayfa siyah ya da beyaz olur, aşağı kaydırdıkça yeni sayfa açılır. Rakamları tanıyan küçük model cihazda çalışır. Eğitim verisi: *Pen-Based Recognition of Handwritten Digits* (E. Alpaydin, F. Alimoglu, Boğaziçi Üniversitesi) ve *UJI Pen Characters v2* (UCI Machine Learning Repository, CC BY 4.0), işaretler ise üretilmiş çizimlerdir.

## El yazısı tanıma ve lisans

Notlardaki işlem okuyucusunun ağı, Google'ın MathWriting veri kümesiyle eğitildi. Ağ ağırlıkları [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) altındadır: kaynak gösterilir ve ticari amaçla kullanılamaz. Ayrıntılar ve eğitim araçları: [tools/tanima](tools/tanima/README.md).
