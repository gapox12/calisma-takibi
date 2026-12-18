// Yükleyici: GitHub'dan inmiş daha yeni bir çekirdek varsa onu, yoksa programla gelen çekirdeği çalıştırır.
const { app } = require('electron');
const path = require('path');
const fs = require('fs');

const BUNDLED = path.join(__dirname, 'core');
const cmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
const root = path.join(app.getPath('userData'), 'core');
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };

let dir = BUNDLED;
const bundled = (readJson(path.join(BUNDLED, 'version.json')) || {}).version || '0.0.0';
const cur = readJson(path.join(root, 'current.json'));
const bad = readJson(path.join(root, 'bad.json')) || {};
if (cur && typeof cur.version === 'string' && cmp(cur.version, bundled) > 0 && !bad[cur.version] &&
    fs.existsSync(path.join(root, 'v' + cur.version, 'main.js'))) dir = path.join(root, 'v' + cur.version);

global.CT_CORE = { dir, bundled: BUNDLED, root };
try {
  require(path.join(dir, 'main.js'));
} catch (e) {
  if (dir === BUNDLED) throw e;
  // inen sürüm açılmadıysa bir daha deneme, programla gelen sürümle yeniden başla
  try { fs.mkdirSync(root, { recursive: true }); bad[cur.version] = String(e && e.message || e).slice(0, 300); fs.writeFileSync(path.join(root, 'bad.json'), JSON.stringify(bad)); } catch (x) {}
  app.relaunch(); app.exit(0);
}
