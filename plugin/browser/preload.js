// The one thing the screen may ask of Backstage's own window: to be paired. main.js checks who is asking.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('backstageWindow', { pair: () => ipcRenderer.invoke('pair') });
