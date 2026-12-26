const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('fieldbookUpdates', {
  getState: () => ipcRenderer.invoke('updater:get-state'),
  check: () => ipcRenderer.invoke('updater:check'),
  install: () => ipcRenderer.invoke('updater:install'),
  onState: callback => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('updater:state', listener);
    return () => ipcRenderer.removeListener('updater:state', listener);
  }
});
contextBridge.exposeInMainWorld('fieldbookCrosshair', {
  getState: () => ipcRenderer.invoke('crosshair:get-state'),
  getDisplays: () => ipcRenderer.invoke('crosshair:get-displays'),
  setState: state => ipcRenderer.invoke('crosshair:set-state', state),
  onState: callback => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('crosshair:state', listener);
    return () => ipcRenderer.removeListener('crosshair:state', listener);
  }
});
