const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('limbus', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (partial) => ipcRenderer.invoke('settings:save', partial),
  pickBackground: () => ipcRenderer.invoke('settings:pick-background')
});
