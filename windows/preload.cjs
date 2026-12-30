const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('IVWIN', { login: o => ipcRenderer.invoke('login', { clientId: String(o.clientId), nonce: String(o.nonce) }) });
