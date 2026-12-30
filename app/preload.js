const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('daftarakDesktop', {
  savePdf: (html, filename) => ipcRenderer.invoke('daftarak:save-pdf', html, filename),
  saveFile: (content, filename) => ipcRenderer.invoke('daftarak:save-file', content, filename)
});
