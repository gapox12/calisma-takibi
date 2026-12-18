// Yalnızca programın kendi sayfalarına (seçim ekranı ve "Claude olmadan" sürümü) yerel kayıt erişimi verir; Claude sayfalarında hiçbir şey eklemez.
const { contextBridge, ipcRenderer } = require('electron');
if (location.protocol === 'ct-app:' && location.host === 'app') {
  contextBridge.exposeInMainWorld('ctLocal', {
    load: () => ipcRenderer.sendSync('local-load'),
    save: s => ipcRenderer.send('local-save', String(s)),
    setMode: m => ipcRenderer.send('set-mode', m),
  });
}
