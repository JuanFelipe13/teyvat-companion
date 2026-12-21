const { contextBridge, ipcRenderer } = require('electron');
const on = (ch) => (cb) => {
  const f = (_e, data) => cb(data);
  ipcRenderer.on(ch, f);
  return () => ipcRenderer.off(ch, f);
};
contextBridge.exposeInMainWorld('teyvat', {
  fetchUid: (uid) => ipcRenderer.invoke('uid', uid),
  readImage: (bytes) => ipcRenderer.invoke('read-image', bytes),
  fetchTeam: (db) => ipcRenderer.invoke('team', db),
  simulate: (config) => ipcRenderer.invoke('simulate', config),
  capture: () => ipcRenderer.invoke('capture'),
  setHotkey: (key, enabled) => ipcRenderer.invoke('hotkey', key, enabled),
  showOverlay: (result) => ipcRenderer.send('overlay', result),
  checkUpdate: () => ipcRenderer.invoke('update-check'),
  installUpdate: () => ipcRenderer.invoke('update-install'),
  onUpdateProgress: on('update-progress'),
  onCapture: on('capture'),
  onOverlay: on('overlay'),
  onGame: on('game')
});
