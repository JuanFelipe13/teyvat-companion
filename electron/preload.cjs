const { contextBridge, ipcRenderer } = require('electron');
const on = (ch) => (cb) => {
  const f = (_e, data) => cb(data);
  ipcRenderer.on(ch, f);
  return () => ipcRenderer.off(ch, f);
};
contextBridge.exposeInMainWorld('teyvat', {
  fetchUid: (uid) => ipcRenderer.invoke('uid', uid),
  wiki: (kind, id) => ipcRenderer.invoke('wiki', kind, id),
  readAgain: (half) => ipcRenderer.invoke('read-again', half),
  readImage: (bytes) => ipcRenderer.invoke('read-image', bytes),
  capture: () => ipcRenderer.invoke('capture'),
  setHotkey: (key, enabled) => ipcRenderer.invoke('hotkey', key, enabled),
  showOverlay: (result) => ipcRenderer.send('overlay', result),
  checkUpdate: () => ipcRenderer.invoke('update-check'),
  installUpdate: () => ipcRenderer.invoke('update-install'),
  importWishes: (since) => ipcRenderer.invoke('wishes-import', since),
  onWishesProgress: on('wishes-progress'),
  fetchBanners: () => ipcRenderer.invoke('banners'),
  onUpdateProgress: on('update-progress'),
  onCapture: on('capture'),
  onOverlay: on('overlay'),
  onGame: on('game')
});
