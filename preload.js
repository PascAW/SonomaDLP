'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sonomaDLP', {
  snapshot: () => ipcRenderer.invoke('plugin:snapshot'),
  fetch: (url) => ipcRenderer.invoke('plugin:fetch', url),
  search: (query) => ipcRenderer.invoke('plugin:search', query),
  enqueue: (payload) => ipcRenderer.invoke('plugin:enqueue', payload),
  cancel: (id) => ipcRenderer.invoke('plugin:cancel', id),
  retry: (id) => ipcRenderer.invoke('plugin:retry', id),
  clearFinished: () => ipcRenderer.invoke('plugin:clearFinished'),
  updateSettings: (patch) => ipcRenderer.invoke('plugin:updateSettings', patch),
  checkBinaries: () => ipcRenderer.invoke('plugin:checkBinaries'),
  addPlaylist: (url) => ipcRenderer.invoke('plugin:addPlaylist', url),
  removePlaylist: (id) => ipcRenderer.invoke('plugin:removePlaylist', id),
  pollPlaylists: () => ipcRenderer.invoke('plugin:pollPlaylists'),
  browseDirectory: () => ipcRenderer.invoke('plugin:browseDirectory'),
  browseBinary: (kind) => ipcRenderer.invoke('plugin:browseBinary', kind),
  chooseLogo: () => ipcRenderer.invoke('plugin:chooseLogo'),
  resetLogo: () => ipcRenderer.invoke('plugin:resetLogo'),
  setAlwaysOnTop: (enabled) => ipcRenderer.invoke('plugin:setAlwaysOnTop', enabled),
  importFile: (filePath) => ipcRenderer.invoke('plugin:importFile', filePath),
  startDrag: (filePath) => ipcRenderer.send('plugin:startDrag', filePath),
  copyLogs: () => ipcRenderer.invoke('plugin:copyLogs'),
  openPath: (targetPath) => ipcRenderer.invoke('plugin:openPath', targetPath),
  revealPath: (targetPath) => ipcRenderer.invoke('plugin:revealPath', targetPath),
  checkUpdates: () => ipcRenderer.invoke('plugin:checkUpdates'),
  downloadUpdate: () => ipcRenderer.invoke('plugin:downloadUpdate'),
  applyUpdate: () => ipcRenderer.invoke('plugin:applyUpdate'),
  openExternal: (url) => ipcRenderer.invoke('plugin:openExternal', url),
  updateYtDlp: () => ipcRenderer.invoke('plugin:updateYtDlp'),
  about: () => ipcRenderer.invoke('plugin:about'),
  onEvent: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('plugin:event', listener);
    return () => ipcRenderer.removeListener('plugin:event', listener);
  },
});
