// Güncelleme paketi üretir: app/core içindeki dosyaları tek bir JSON'a koyar ve update/latest.json'u yazar.
// Kullanım: node tools/make-bundle.js "kısa sürüm notu"   (sürüm app/core/version.json'dan okunur)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), core = path.join(root, 'app', 'core');
const version = JSON.parse(fs.readFileSync(path.join(core, 'version.json'), 'utf8')).version;
const files = {};
for (const n of fs.readdirSync(core).sort()) if (fs.statSync(path.join(core, n)).isFile()) files[n] = fs.readFileSync(path.join(core, n)).toString('base64');
const txt = JSON.stringify({ version, files });
const name = 'update/bundle-' + version + '.json';
fs.writeFileSync(path.join(root, name), txt);
const sha256 = crypto.createHash('sha256').update(txt, 'utf8').digest('hex');
fs.writeFileSync(path.join(root, 'update', 'latest.json'), JSON.stringify({ version, bundle: name, sha256, notes: process.argv[2] || '' }, null, 2) + '\n');
console.log('paket', name, sha256.slice(0, 12));
