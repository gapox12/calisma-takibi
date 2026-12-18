const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('media', {
  onNow: fn => ipcRenderer.on('now', (e, o) => fn(o)),
  cmd: c => ipcRenderer.send('cmd', c),
  reload: () => ipcRenderer.send('reload'),
  toggleClean: () => ipcRenderer.invoke('toggle-clean'),
  theme: p => ipcRenderer.send('theme', p),
  restart: () => ipcRenderer.send('restart'),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
  onUpdate: fn => ipcRenderer.on('update', (e, u) => fn(u)),
  onVer: fn => ipcRenderer.on('ver', (e, v) => fn(v)),
  onMode: fn => ipcRenderer.on('mode', (e, m) => fn(m)),
  menu: () => ipcRenderer.send('bar-menu'),
  onLol: fn => ipcRenderer.on('lol', (e, s) => fn(s)),
  lolAnswer: ok => ipcRenderer.invoke('lol-answer', !!ok),
  lolHide: () => ipcRenderer.send('lol-hide'),
});
