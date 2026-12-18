# Çalışma takibi (Windows)

Çalışma takibi uygulamasını kendi penceresinde açan küçük Windows programı. Üstte medya çubuğu var: şu an çalanın kapağı ve adı, önceki/oynat/sonraki düğmeleri ve sürüklenebilir ses çubuğu. Altında Claude'daki Çalışma takibi sayfası açılır.

- `app/main.js`: yükleyici. İndirilmiş daha yeni bir çekirdek varsa onu, yoksa programla gelen çekirdeği çalıştırır.
- `app/core/`: programın kendisi (pencere, medya çubuğu, Windows medya betiği).
- `update/latest.json`: güncel sürüm. Program açılışta ve 3 saatte bir buna bakar. Yeni sürüm varsa `update/bundle-<sürüm>.json` dosyasını indirir, SHA-256 ile doğrular ve "Güncelle" düğmesini gösterir.
- `tools/make-bundle.js`: `app/core/version.json`'daki sürümle güncelleme paketini üretir.

Güncelleme yayınlamak için: `app/core` dosyalarını değiştir, `version.json`'daki sürümü yükselt, `node tools/make-bundle.js "not"` çalıştır, commit ve push.
