// Çalışma takibi masaüstü programı: üstte medya çubuğu, altında ortak Çalışma takibi sayfası.
const { app, BaseWindow, WebContentsView, ipcMain, shell, session, Menu, net, protocol, Notification } = require('electron');
const { pathToFileURL } = require('url');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const crypto = require('crypto');
const VERSION = JSON.parse(fs.readFileSync(path.join(__dirname, 'version.json'), 'utf8')).version;
const REPO = process.env.CT_UPDATE_URL || 'https://raw.githubusercontent.com/gapox12/calisma-takibi/main/';

const TRACKER = 'https://claude.ai/artifact/P1ypESeJPbeoFccmHtFyMP';
const BAR = 76;
const AUMID = 'gapox.CalismaTakibi';
if (process.platform === 'win32') app.setAppUserModelId(AUMID);
// Kaydırma ve animasyonlar ekran kartında çizilsin (bazı dizüstülerde kart kara listede kalıp yazılımla çiziliyordu)
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');

// ---- Kullanım şekli: "claude" (Claude'daki ortak sayfa) ya da "local" (Claude olmadan, veriler bu bilgisayarda) ----
protocol.registerSchemesAsPrivileged([{ scheme: 'ct-app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const LOCAL_URL = 'ct-app://app/local.html', CHOOSE_URL = 'ct-app://app/choose.html';
const modeFile = () => path.join(app.getPath('userData'), 'kullanim.json');
const dataFile = () => path.join(app.getPath('userData'), 'yerel-veriler.json');
let mode = null;
try { const m = JSON.parse(fs.readFileSync(modeFile(), 'utf8')).mode; if (m === 'claude' || m === 'local') mode = m; } catch (e) {}
function saveMode(m) { mode = m; try { fs.writeFileSync(modeFile(), JSON.stringify({ mode: m, at: Date.now() })); } catch (e) { log('kullanım şekli yazılamadı: ' + e.message); } }
const isApp = u => /^ct-app:\/\/app\//.test(u || '');
const fromPage = e => page && e.sender === page.webContents && isApp(e.senderFrame && e.senderFrame.url);
async function start() {
  if (!page || page.webContents.isDestroyed()) return;
  clearTimeout(retryT); retryT = 0;
  if (!mode) {
    // daha önce Claude ile giriş yapmış biri (eski sürümden gelen) soru görmeden devam eder
    let had = false;
    try { had = (await session.fromPartition('persist:claude').cookies.get({ domain: 'claude.ai' })).length > 0; } catch (e) {}
    if (had) saveMode('claude');
  }
  if (bar && !bar.webContents.isDestroyed()) bar.webContents.send('mode', mode || '');
  page.webContents.loadURL(mode === 'claude' ? TRACKER : mode === 'local' ? LOCAL_URL : CHOOSE_URL);
}
ipcMain.on('set-mode', (e, m) => { if (!fromPage(e) || (m !== 'claude' && m !== 'local')) return; saveMode(m); start(); });
ipcMain.on('local-load', e => {
  if (!fromPage(e)) { e.returnValue = '{}'; return; }
  try { e.returnValue = fs.readFileSync(dataFile(), 'utf8'); } catch (x) { e.returnValue = '{}'; }
});
let lastBackup = 0;
ipcMain.on('local-save', (e, txt) => {
  if (!fromPage(e) || typeof txt !== 'string' || txt.length > 30e6) return;
  try { JSON.parse(txt); } catch (x) { return; }
  try {
    const f = dataFile(), tmp = f + '.tmp';
    // günde bir kez önceki halini yedekle
    if (Date.now() - lastBackup > 864e5 && fs.existsSync(f)) {
      const bk = f.replace(/\.json$/, '-yedek.json');
      let old = 0; try { old = fs.statSync(bk).mtimeMs; } catch (x) {}
      if (Date.now() - old > 864e5) fs.copyFileSync(f, bk);
      lastBackup = Date.now();
    }
    fs.writeFileSync(tmp, txt); fs.renameSync(tmp, f);
  } catch (x) { log('yerel kayıt yazılamadı: ' + x.message); }
});
ipcMain.on('bar-menu', e => {
  if (!bar || e.sender !== bar.webContents) return;
  const pick = m => { if (m === mode) return; saveMode(m); start(); };
  Menu.buildFromTemplate([
    { label: 'Claude ile kullan', type: 'radio', checked: mode === 'claude', click: () => pick('claude') },
    { label: 'Claude olmadan kullan', type: 'radio', checked: mode === 'local', click: () => pick('local') },
    { type: 'separator' },
    { label: 'Sayfayı yenile', click: () => start() },
    { label: 'Yerel verilerin klasörünü aç', click: () => shell.openPath(app.getPath('userData')) },
  ]).popup({ window: win });
});
const INSIDE = /^https:\/\/([a-z0-9-]+\.)*(claude\.ai|anthropic\.com|google\.com|googleusercontent\.com|gstatic\.com|apple\.com|claudeusercontent\.com)(\/|$)/i;

let win, bar, page, lolv, lol, ps, psTries = 0, last = null, lolSt = {}, lolHidden = false, lolShown = false;
const covers = new Map();
const BROWSER = /chrome|msedge|edge|firefox|opera|brave|vivaldi/i;

// Kapak gelmezse şarkıyı internette arar: iTunes (TR, US), sonra Deezer. Yalnızca tarayıcı dışı müzik uygulamaları için.
const logFile = () => path.join(app.getPath('userData'), 'medya-kayit.txt');
function log(line) { try { fs.appendFileSync(logFile(), new Date().toISOString() + ' ' + line + '\n'); } catch (e) {} }
async function getImg(u) {
  const ir = await net.fetch(u);
  if (!ir.ok) throw new Error('resim ' + ir.status);
  const buf = Buffer.from(await ir.arrayBuffer());
  if (buf.length < 100 || buf.length > 1500000) throw new Error('resim boyutu ' + buf.length);
  return 'data:' + (ir.headers.get('content-type') || 'image/jpeg').split(';')[0] + ';base64,' + buf.toString('base64');
}
async function findCover(o) {
  const key = (o.a || '') + '|' + o.t;
  if (covers.has(key)) return covers.get(key);
  covers.set(key, null);
  const q = ((o.a || '') + ' ' + o.t).replace(/\s*[\(\[].*?[\)\]]\s*/g, ' ').trim().slice(0, 120);
  const notes = [];
  for (const c of ['TR', 'US']) {
    try {
      const r = await net.fetch('https://itunes.apple.com/search?media=music&entity=song&limit=1&country=' + c + '&term=' + encodeURIComponent(q));
      const j = await r.json(), u = j && j.results && j.results[0] && j.results[0].artworkUrl100;
      if (u && /^https:\/\//.test(u)) { const img = await getImg(u.replace(/100x100bb/, '300x300bb')); covers.set(key, img); o.cw = 'internet: iTunes ' + c; log('kapak bulundu iTunes ' + c + ': ' + q); return img; }
      notes.push('iTunes ' + c + ': bulunamadı');
    } catch (e) { notes.push('iTunes ' + c + ': ' + e.message); }
  }
  try {
    const r = await net.fetch('https://api.deezer.com/search?limit=1&q=' + encodeURIComponent(q));
    const j = await r.json(), d = j && j.data && j.data[0], u = d && d.album && (d.album.cover_medium || d.album.cover);
    if (u && /^https:\/\//.test(u)) { const img = await getImg(u); covers.set(key, img); o.cw = 'internet: Deezer'; log('kapak bulundu Deezer: ' + q); return img; }
    notes.push('Deezer: bulunamadı');
  } catch (e) { notes.push('Deezer: ' + e.message); }
  o.cw = 'internet: ' + notes.join(', ');
  log('kapak yok "' + q + '" | ' + (o.why || '') + ' | ' + notes.join(', '));
  if (notes.some(n => !/bulunamadı/.test(n))) setTimeout(() => covers.delete(key), 60000);  // ağ hatasıysa bir dakika sonra yeniden dene
  return null;
}

function sendBar(o) { if (bar && !bar.webContents.isDestroyed()) bar.webContents.send('now', o); }

// ---- Güncelleme: GitHub deposundaki update/latest.json'a bakar, yeni çekirdeği indirip bir sonraki açılışa hazırlar ----
const cmpV = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
let updateReady = null;
async function checkUpdate() {
  if (updateReady) return 'ready';
  try {
    const root = (global.CT_CORE && global.CT_CORE.root) || path.join(app.getPath('userData'), 'core');
    const r = await net.fetch(REPO + 'update/latest.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return 'error';
    const L = await r.json();
    if (!L || typeof L.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(L.version)) return 'error';
    if (cmpV(L.version, VERSION) <= 0) return 'latest';
    let bad = {}; try { bad = JSON.parse(fs.readFileSync(path.join(root, 'bad.json'), 'utf8')); } catch (e) {}
    if (bad[L.version]) return 'latest';
    if (typeof L.bundle !== 'string' || !/^update\/[A-Za-z0-9._-]+\.json$/.test(L.bundle)) return;
    const b = await net.fetch(REPO + L.bundle + '?t=' + Date.now(), { cache: 'no-store' });
    if (!b.ok) return 'error';
    const txt = await b.text();
    if (crypto.createHash('sha256').update(txt, 'utf8').digest('hex') !== L.sha256) { log('güncelleme: sha uyuşmadı, sonra denenecek'); return 'error'; }
    const B = JSON.parse(txt);
    if (!B || B.version !== L.version || !B.files || !B.files['main.js']) return;
    const dest = path.join(root, 'v' + L.version), tmp = dest + '.tmp';
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    for (const [n, c] of Object.entries(B.files)) {
      if (!/^[A-Za-z0-9._-]+$/.test(n) || typeof c !== 'string') throw new Error('geçersiz dosya adı');
      fs.writeFileSync(path.join(tmp, n), Buffer.from(c, 'base64'));
    }
    fs.rmSync(dest, { recursive: true, force: true }); fs.renameSync(tmp, dest);
    fs.writeFileSync(path.join(root, 'current.json'), JSON.stringify({ version: L.version, at: Date.now() }));
    updateReady = { version: L.version, notes: typeof L.notes === 'string' ? L.notes.slice(0, 200) : '' };
    log('güncelleme hazır: ' + L.version);
    if (bar && !bar.webContents.isDestroyed()) bar.webContents.send('update', updateReady);
    return 'ready';
  } catch (e) { log('güncelleme: ' + e.message); return 'error'; }
}
ipcMain.handle('check-update', async () => ({ state: await checkUpdate(), current: VERSION, next: updateReady && updateReady.version }));
ipcMain.on('restart', () => { app.relaunch(); app.isQuitting = true; app.exit(0); });

// ---- Tema: kapaktan çıkan renkler ve kapak, Çalışma takibi sayfasının arka planına ----
let theme = { p: null, key: '' };
ipcMain.on('theme', (e, p) => {
  const ok = Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(x => /^rgb\(\d{1,3},\d{1,3},\d{1,3}\)$/.test(String(x)));
  theme = { p: ok ? p.slice(0, 3) : null, key: ok ? (lolSt.img && lolSt.champ ? 'lol:' + lolSt.champ.id : ((last && last.t) || '')) + '|' + p.slice(0, 3).join(',') : '' };
  pushTheme();
});
function targets() {
  const out = [];
  for (const f of page.webContents.mainFrame.framesInSubtree) {
    const u = f.url || '';
    if ((/claudeusercontent\.com/.test(u) && !/_warmup/.test(u)) || u.startsWith(LOCAL_URL)) out.push(f);
  }
  return out;
}
function pushTheme() {
  if (!page || page.webContents.isDestroyed()) return;
  const src = lolSt.img || (last && last.img);
  const img = theme.p && typeof src === 'string' && src.startsWith('data:image/') ? src : null;
  for (const f of targets()) {
    f.executeJavaScript('window.__ctThemeKey||""').then(k => {
      if (k === theme.key) return;
      return f.executeJavaScript('typeof window.ctTheme==="function"&&window.ctTheme(' + JSON.stringify(theme.p) + ',' + JSON.stringify(img) + ',' + JSON.stringify(theme.key) + ')');
    }).catch(() => {});
  }
}

// Çalışma takibi sayfasına "şu an çalan"ı iletir; sayaç çalışıyorsa oturuma kaydedilir
function sendPage(o) {
  if (!page || page.webContents.isDestroyed() || !o) return;
  const info = JSON.stringify({ t: o.t || '', a: o.a || '', app: o.app || '', st: o.st || '' });
  for (const f of targets()) {
    f.executeJavaScript('typeof window.ctMedia==="function"&&window.ctMedia(' + info + ')').catch(() => {});
  }
}
// ---- Kendi kendine toparlanma: Claude sayfası yüklenemez ya da yarım kalırsa (ör. açılışta internet bağlantısı değişirken) yeniden dener ----
let retryN = 0, retryT = 0, loadedAt = 0, missingSince = 0, wasOnline = true;
function retryLater() {
  clearTimeout(retryT);
  const wait = Math.min(60000, 3000 * Math.pow(2, Math.min(retryN, 5)));
  retryN++;
  retryT = setTimeout(() => { log('sayfa yeniden yükleniyor (' + retryN + '. deneme)'); start(); }, wait);
}
function appFrameOk() {
  try { return page.webContents.mainFrame.framesInSubtree.some(f => /claudeusercontent\.com/.test(f.url || '') && !/_warmup/.test(f.url || '')); } catch (e) { return false; }
}
setInterval(() => {
  if (mode !== 'claude' || !page || page.webContents.isDestroyed()) return;
  const url = page.webContents.getURL(), online = net.isOnline();
  if (appFrameOk()) { missingSince = 0; retryN = 0; wasOnline = online; return; }
  if (!online) { wasOnline = false; return; }
  // bağlantı geri geldiyse hemen; giriş sayfası değilse ve uygulama 40 sn'dir görünmüyorsa yeniden dene
  if (!wasOnline) { wasOnline = true; log('bağlantı geri geldi, sayfa yenileniyor'); start(); missingSince = 0; return; }
  const onApp = /^https:\/\/claude\.ai\/(.*\/)?artifact\//.test(url) || /^chrome-error:/.test(url) || !url;
  if (!onApp || page.webContents.isLoading()) { missingSince = 0; return; }
  if (!missingSince) { missingSince = Date.now(); return; }
  if (Date.now() - missingSince > 40000 && !retryT) { missingSince = 0; log('uygulama görünmüyor, sayfa yenileniyor'); retryLater(); }
}, 10000);

// ---- League of Legends ----
function sendLolPage() {
  if (!page || page.webContents.isDestroyed()) return;
  const info = JSON.stringify({ phase: lolSt.phase || '', champ: lolSt.champ ? lolSt.champ.name : '' });
  for (const f of targets()) f.executeJavaScript('typeof window.ctLol==="function"&&window.ctLol(' + info + ')').then(r => {
    if (r !== 'hatirlat') return;
    // maç bitti ve sayaç molada: Windows bildirimi ve görev çubuğunda yanıp sönme
    try { if (Notification.isSupported()) new Notification({ title: 'Maç bitti', body: 'Derse dönme zamanı. Sayaç molada bekliyor.', icon: path.join(__dirname, 'icon.png') }).on('click', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } }).show(); } catch (e) {}
    if (win && !win.isFocused()) win.flashFrame(true);
  }).catch(() => {});
}
function showLolv() {
  if (!lolv || !win) return;
  if (!lolShown) { lolShown = true; lolv.setVisible(true); layout(); }
  if (win.isMinimized()) win.restore();
  win.show(); win.setAlwaysOnTop(true); win.focus(); lolv.webContents.focus();
  setTimeout(() => { if (win) win.setAlwaysOnTop(false); }, 1500);
  win.flashFrame(true);
}
function hideLolv() { if (lolv && lolShown) { lolShown = false; lolv.setVisible(false); if (win) win.flashFrame(false); } }
function onLol(s) {
  const phaseChanged = s.phase !== lolSt.phase;
  lolSt = s;
  if (s.phase === 'ReadyCheck' && s.rc) { if (!lolHidden) showLolv(); }
  else { lolHidden = false; hideLolv(); }
  if (lolv && !lolv.webContents.isDestroyed()) lolv.webContents.send('lol', { phase: s.phase, rc: s.rc });
  if (bar && !bar.webContents.isDestroyed()) bar.webContents.send('lol', { phase: s.phase, champ: s.champ, img: s.img });
  if (phaseChanged) sendLolPage();
}
ipcMain.handle('lol-answer', async (e, ok) => (lol && lolv && e.sender === lolv.webContents) ? lol.answer(!!ok) : false);
ipcMain.on('lol-hide', e => { if (lolv && e.sender === lolv.webContents) { lolHidden = true; hideLolv(); } });

setInterval(() => { sendPage(last); pushTheme(); if (lolSt.phase) sendLolPage(); }, 5000);

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

// Masaüstü ve Başlat menüsü kısayollarının simgesini programın logosuna çevirir (logo sabit bir yere kopyalanır, güncellemelerde yolu değişmesin)
function setIcons() {
  if (process.platform !== 'win32') return;
  try {
    const ico = path.join(app.getPath('userData'), 'logo.ico'), src = path.join(__dirname, 'icon.ico');
    const buf = fs.readFileSync(src);
    let same = false; try { same = fs.readFileSync(ico).equals(buf); } catch (e) {}
    if (!same) fs.writeFileSync(ico, buf);
    for (const dir of [app.getPath('desktop'), path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs')]) {
      const lnk = path.join(dir, 'Calisma Takibi.lnk');
      if (!fs.existsSync(lnk)) continue;
      let cur = null; try { cur = shell.readShortcutLink(lnk); } catch (e) { continue; }
      if (cur.icon === ico && same && cur.appUserModelId === AUMID) continue;
      shell.writeShortcutLink(lnk, 'update', { icon: ico, iconIndex: 0, appUserModelId: AUMID });
    }
  } catch (e) { log('simge: ' + e.message); }
}

function layout() {
  if (!win) return;
  const [w, h] = win.getContentSize();
  bar.setBounds({ x: 0, y: 0, width: w, height: BAR });
  if (lolv) lolv.setBounds({ x: 0, y: 0, width: w, height: h });
  page.setBounds({ x: 0, y: BAR, width: w, height: Math.max(0, h - BAR) });
}

function startMedia() {
  if (process.platform !== 'win32') return;
  const file = path.join(app.getPath('userData'), 'media.ps1');
  try { fs.writeFileSync(file, '\ufeff' + fs.readFileSync(path.join(__dirname, 'media.ps1'), 'utf8')); } catch (e) { return; }
  ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { windowsHide: true });
  let buf = '';
  ps.stdout.setEncoding('utf8');
  ps.stdout.on('data', d => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('{')) continue;
      let o; try { o = JSON.parse(line); } catch (e) { continue; }
      const prevKey = last && (last.a + '|' + last.t), key = o.a + '|' + o.t;
      last = o;
      sendBar(o);
      if (key !== prevKey) sendPage(o);
      if (o.t && !o.img && !BROWSER.test(o.app || '')) findCover(o).then(img => { if (last !== o) return; if (img) o.img = img; sendBar(o); });
      else if (o.t && !o.img) log('kapak yok (tarayıcı) "' + o.t + '" | ' + (o.why || ''));
    }
  });
  ps.on('exit', () => {
    ps = null;
    if (!app.isQuitting && psTries++ < 5) setTimeout(startMedia, 3000);
    else if (bar && !bar.webContents.isDestroyed()) bar.webContents.send('now', { ok: false, dead: true });
  });
  ps.on('error', e => log('powershell hata: ' + e.message));
  ps.stderr.setEncoding('utf8');
  ps.stderr.on('data', d => log('powershell: ' + String(d).slice(0, 400)));
}

ipcMain.on('cmd', (e, c) => {
  if (!['play', 'next', 'prev', 'volup', 'voldown', 'mute'].includes(c) && !/^vol (\d|[1-9]\d|100)$/.test(c)) return;
  if (ps && ps.stdin.writable) ps.stdin.write(c + '\n');
});
// Claude'un üst çubuğunu ve sohbet/paylaş kısmını gizler: yalnızca uygulamanın çerçevesi tam pencere kalır.
const CLEAN = `(()=>{if(window.__ct){window.__ct.run();return}
const D='[role=dialog],[role=alertdialog]';const st=document.createElement('style');
st.textContent='iframe[data-ct-full]{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;border:0!important;border-radius:0!important;margin:0!important;z-index:1!important;transform:none!important}[data-ct-anc]{transform:none!important;filter:none!important;contain:none!important;will-change:auto!important;backdrop-filter:none!important;perspective:none!important;container-type:normal!important;content-visibility:visible!important;translate:none!important;scale:none!important;rotate:none!important}html,body{background:#000!important}';
const ct=window.__ct={on:true,run};
function frame(){let best=null,area=0;for(const f of document.querySelectorAll('iframe')){const u=f.src||'';if(!/claudeusercontent\\.com/.test(u)||/_warmup/.test(u))continue;const r=f.getBoundingClientRect(),a=r.width*r.height;if(a>=area){area=a;best=f}}return best}
addEventListener('resize',()=>run());
function show(e){e.style.removeProperty('display');e.removeAttribute('data-ct-hid')}
function run(){const f=frame();
  document.querySelectorAll('[data-ct-hid]').forEach(e=>{if(!ct.on||!f||e.matches(D)||e.querySelector(D))show(e)});
  if(!ct.on||!f){if(f)['top','left','width','height'].forEach(k=>f.style.removeProperty(k));st.remove();document.querySelectorAll('[data-ct-full]').forEach(e=>e.removeAttribute('data-ct-full'));document.querySelectorAll('[data-ct-anc]').forEach(e=>e.removeAttribute('data-ct-anc'));return}
  if(!st.isConnected)document.head.appendChild(st);
  document.querySelectorAll('[data-ct-full]').forEach(e=>{if(e!==f)e.removeAttribute('data-ct-full')});if(!f.hasAttribute('data-ct-full'))f.setAttribute('data-ct-full','');
  let n=f;while(n&&n!==document.documentElement){const p=n.parentElement;if(!p)break;if(!p.hasAttribute('data-ct-anc'))p.setAttribute('data-ct-anc','');
    for(const s of p.children){if(s===n||/^(SCRIPT|STYLE|LINK|META)$/.test(s.tagName)||s.hasAttribute('data-ct-hid'))continue;if(s.matches(D)||s.querySelector(D))continue;s.setAttribute('data-ct-hid','');s.style.setProperty('display','none','important')}
    n=p}
  // kapsayıcı kutu kaydırıyorsa çerçeveyi tam pencereye oturt
  const r=f.getBoundingClientRect(),ot=parseFloat(f.style.top)||0,ol=parseFloat(f.style.left)||0;
  if(Math.abs(r.top)>.5)f.style.setProperty('top',(ot-r.top)+'px','important');
  if(Math.abs(r.left)>.5)f.style.setProperty('left',(ol-r.left)+'px','important');
  if(f.style.width!==innerWidth+'px')f.style.setProperty('width',innerWidth+'px','important');if(f.style.height!==innerHeight+'px')f.style.setProperty('height',innerHeight+'px','important')}
let q=0;new MutationObserver(()=>{if(!q){q=1;setTimeout(()=>{q=0;run()},250)}}).observe(document.body,{childList:true,subtree:true});setInterval(run,4000);run()})()`;
function clean() { if (mode === 'claude' && page && !page.webContents.isDestroyed() && !isApp(page.webContents.getURL())) page.webContents.executeJavaScript(CLEAN).catch(() => {}); }
ipcMain.handle('toggle-clean', async () => {
  try { return await page.webContents.executeJavaScript('window.__ct?(window.__ct.on=!window.__ct.on,window.__ct.run(),window.__ct.on):true'); } catch (e) { return true; }
});
ipcMain.on('reload', () => start());

log('başladı: sürüm ' + VERSION + ', Chromium ' + process.versions.chrome + ', Electron ' + process.versions.electron);
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const ses = session.fromPartition('persist:claude');
  // programın kendi sayfaları (seçim ekranı, "Claude olmadan" sürümü ve sesleri) bu klasörden verilir
  ses.protocol.handle('ct-app', req => {
    let n = '';
    try { const u = new URL(req.url); if (u.host === 'app') n = decodeURIComponent(u.pathname.slice(1)); } catch (e) {}
    if (!/^[A-Za-z0-9._-]+\.(html|mp3|png)$/.test(n) || !fs.existsSync(path.join(__dirname, n))) return new Response('', { status: 404 });
    return net.fetch(pathToFileURL(path.join(__dirname, n)).toString());
  });
  ses.setUserAgent(ses.getUserAgent().replace(/ Electron\/\S+/, '').replace(/ calisma-takibi\/\S+/, ''));

  win = new BaseWindow({
    width: 1150, height: 840, minWidth: 380, minHeight: 500,
    backgroundColor: '#000000', title: 'Çalışma takibi',
    icon: path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png'), autoHideMenuBar: true,
  });

  bar = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true } });
  page = new WebContentsView({ webPreferences: { partition: 'persist:claude', preload: path.join(__dirname, 'page-preload.js'), contextIsolation: true, sandbox: true } });
  bar.setBackgroundColor('#000000');
  page.setBackgroundColor('#000000');
  win.contentView.addChildView(page);
  win.contentView.addChildView(bar);
  lolv = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true } });
  lolv.setBackgroundColor('#00000000');
  lolv.setVisible(false);
  win.contentView.addChildView(lolv);
  lolv.webContents.loadFile(path.join(__dirname, 'lol.html'));
  lol = require('./lol.js')({ net, log, onChange: onLol, dataDir: app.getPath('userData') });
  bar.webContents.loadFile(path.join(__dirname, 'bar.html'));
  start();

  // Claude ve giriş sayfaları program içinde, diğer linkler (YouTube vb.) normal tarayıcıda açılır
  page.webContents.setWindowOpenHandler(({ url }) => {
    if (INSIDE.test(url)) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 720, autoHideMenuBar: true, webPreferences: { partition: 'persist:claude' } } };
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  page.webContents.on('will-navigate', (e, url) => {
    if (!INSIDE.test(url)) { e.preventDefault(); if (/^https?:\/\//i.test(url)) shell.openExternal(url); }
  });
  page.webContents.on('did-finish-load', clean);
  // Tanılama: Claude sayfası açılırken ne olduğunu kayıt dosyasına yazar
  page.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return;
    log('sayfa yüklenemedi: ' + code + ' ' + desc + ' ' + String(url).slice(0, 120));
    retryLater();
  });
  page.webContents.on('did-finish-load', () => { if (!/^chrome-error:/.test(page.webContents.getURL())) loadedAt = Date.now(); });
  page.webContents.on('render-process-gone', (e, d) => { log('sayfa çöktü: ' + (d && d.reason) + ' ' + (d && d.exitCode)); setTimeout(start, 3000); });
  page.webContents.on('unresponsive', () => log('sayfa yanıt vermiyor'));
  let errN = 0;
  page.webContents.on('console-message', (e, a, b) => {
    const lvl = typeof a === 'number' ? a : e.level, msg = String(typeof a === 'number' ? b : e.message || '');
    if ((lvl === 3 || lvl === 'error') && errN < 25 && !isApp(page.webContents.getURL())) { errN++; log('sayfa hatası: ' + msg.replace(/\s+/g, ' ').slice(0, 300)); }
  });
  page.webContents.on('did-finish-load', () => {
    if (mode !== 'claude') return;
    errN = 0;
    setTimeout(() => {
      if (!page || page.webContents.isDestroyed() || isApp(page.webContents.getURL()) || appFrameOk()) return;
      page.webContents.executeJavaScript('JSON.stringify({u:location.href.slice(0,90),t:document.title,f:document.querySelectorAll("iframe").length,x:((document.body&&document.body.innerText)||"").replace(/\\s+/g," ").slice(0,400)})')
        .then(r => log('claude sayfası: ' + r)).catch(e => log('claude sayfası okunamadı: ' + e.message));
    }, 15000);
  });
  page.webContents.on('did-navigate-in-page', clean);
  page.webContents.on('page-title-updated', (e, t) => { win.setTitle(t ? 'Çalışma takibi · ' + t : 'Çalışma takibi'); });

  win.on('resize', layout);
  layout();
  startMedia();
  setIcons();
  setTimeout(checkUpdate, 8000);
  setInterval(checkUpdate, 3 * 3600 * 1000);
  bar.webContents.on('did-finish-load', () => { if (updateReady) bar.webContents.send('update', updateReady); bar.webContents.send('ver', VERSION); bar.webContents.send('mode', mode || ''); });

  win.on('closed', () => { win = null; app.quit(); });
});

app.on('before-quit', () => {
  app.isQuitting = true;
  if (ps) { try { ps.stdin.write('quit\n'); } catch (e) {} setTimeout(() => { try { ps && ps.kill(); } catch (e) {} }, 500); }
});
app.on('window-all-closed', () => app.quit());
