'use strict';
/* The only door between the web pages and the computer: two functions for pictures. Pages cannot read other files. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('waypointDesktop', {
  /** Opens the system's file chooser. Resolves to the names of the pictures that were copied into the app (max 1 by default). */
  pickImages: (max) => ipcRenderer.invoke('images:pick', Number(max) || 1),
  /** Stores picture bytes (from a drop or a paste). Resolves to the stored name; rejects if it is not a picture. */
  addImage: (bytes) => ipcRenderer.invoke('images:add', bytes),
});
