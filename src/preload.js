'use strict';
/* The only door between the web pages and the computer: three functions for pictures. Pages cannot read other files. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('waypointDesktop', {
  /** Opens the system's file chooser. Resolves to the names of the pictures that were copied into the app (max 1 by default). */
  pickImages: (max) => ipcRenderer.invoke('images:pick', Number(max) || 1),
  /** Stores picture bytes (from a drop or a paste). Resolves to the stored name; rejects if it is not a picture. */
  addImage: (bytes) => ipcRenderer.invoke('images:add', bytes),
  /** Deletes stored pictures by name (the Reference board does this when a board is deleted and nothing else uses them). Resolves to how many were removed. */
  removeImages: (names) => ipcRenderer.invoke('images:remove', names),
});
