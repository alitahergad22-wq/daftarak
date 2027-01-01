const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('daftarakDesktop', {
  storeRead: (key) => ipcRenderer.sendSync('daftarak:store-read', key),
  storeWrite: (key, value) => ipcRenderer.sendSync('daftarak:store-write', key, value),
  savePdf: (html, filename) => ipcRenderer.invoke('daftarak:save-pdf', html, filename),
  saveFile: (content, filename) => ipcRenderer.invoke('daftarak:save-file', content, filename)
});
