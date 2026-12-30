// Tablet uygulamasının dosyalarını hazırlar: app/core -> android/assets
// Kullanım: node tools/make-android.js   (sonra: android/build.sh)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), core = path.join(root, 'app', 'core'), out = path.join(root, 'android', 'assets');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
for (const n of ['local.html', 'icon.png', 'version.json', 'snd-cafe.mp3', 'snd-fire.mp3', 'snd-night.mp3', 'snd-rain.mp3', 'snd-stream.mp3']) fs.copyFileSync(path.join(core, n), path.join(out, n));
// Claude'un üst çubuğunu gizleyen betik Windows programıyla aynı
const m = /const CLEAN = `([\s\S]*?)`;/.exec(fs.readFileSync(path.join(core, 'main.js'), 'utf8'));
if (!m) throw new Error('CLEAN bulunamadı');
fs.writeFileSync(path.join(out, 'clean.js'), new Function('return `' + m[1] + '`')());
let s = fs.readFileSync(path.join(core, 'choose.html'), 'utf8');
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error('metin bulunamadı: ' + a); s = s.replace(a, b); };
rep('        <li class="y"><b>✓</b>Üstteki müzik çubuğu</li>\n', '');
rep('Verilerin yalnızca bu bilgisayarda kalır', 'Verilerin yalnızca bu cihazda kalır');
rep('Yalnızca bu bilgisayarda açılır', 'Bilgisayarındaki kayıtlarla birleşmez');
rep('Telefonda ve tarayıcıda da açılır', 'Bilgisayardaki kayıtların burada da görünür');
rep('Sonradan değiştirmek için üstteki müzik çubuğuna sağ tıkla.', 'Sonradan değiştirmek için geri hareketi yap, açılan menüden seç.');
fs.writeFileSync(path.join(out, 'choose.html'), s);
console.log('android/assets hazır:', fs.readdirSync(out).join(', '));
