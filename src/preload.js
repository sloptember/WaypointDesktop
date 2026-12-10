'use strict';
/* The only door between the web pages and the computer: a few functions for pictures and board backups. Pages cannot read other files. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('waypointDesktop', {
  /** Opens the system's file chooser. Resolves to the names of the pictures that were copied into the app (max 1 by default). */
  pickImages: (max) => ipcRenderer.invoke('images:pick', Number(max) || 1),
  /** Stores picture bytes (from a drop or a paste). Resolves to the stored name; rejects if it is not a picture. */
  addImage: (bytes) => ipcRenderer.invoke('images:add', bytes),
  /** Deletes stored pictures by name (the Reference board does this when a board is deleted and nothing else uses them). Resolves to how many were removed. */
  removeImages: (names) => ipcRenderer.invoke('images:remove', names),
  /** Board backups: opens a Save dialog (starting in Documents) and writes the text. Resolves to the saved path, or null if cancelled. */
  saveBackup: (text, name) => ipcRenderer.invoke('backup:save', String(text), String(name || '')),
  /** Opens a file chooser for a backup and resolves to its text, or null if cancelled. */
  openBackup: () => ipcRenderer.invoke('backup:open'),
  /** Saves a file a page made (Folio's PDF or script): opens a Save dialog starting in Documents. `base64` is the file's bytes. Resolves to the saved path, or null if cancelled. */
  saveFile: (base64, name) => ipcRenderer.invoke('file:save', String(base64), String(name || '')),
});
