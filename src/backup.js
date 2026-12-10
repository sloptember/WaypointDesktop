'use strict';
/* Board backups on the PC: where the Save/Open dialogs start, and a safe way to read the chosen file. Kept free of Electron so it can be tested on its own. */
const fs = require('fs'), path = require('path');

const MAX_BYTES = 20 * 1024 * 1024;

/** A file name that cannot carry a folder path or odd characters. */
function safeName(name) {
  const n = String(name || '').replace(/[^\w.\- ]/g, '_').replace(/^\.+/, '').slice(0, 80);
  return /\.json$/i.test(n) ? n : (n || 'backup') + '.json';
}
/** The folder the dialogs open in (made if missing): "Waypoint backups" inside Documents, so backups do not pile up in Downloads. */
function backupDir(documents) {
  const dir = path.join(documents, 'Waypoint backups');
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { return documents; }
  return dir;
}
/** The text of a backup file the person chose. Throws a readable Error if it is not a reasonable file. */
function readText(file) {
  const st = fs.statSync(file);
  if (!st.isFile()) throw new Error('Not a file.');
  if (st.size > MAX_BYTES) throw new Error('That file is too big to be a board backup.');
  return fs.readFileSync(file, 'utf8');
}

// Files a page may ask to save (Folio's PDF and plain text scripts). Only these kinds, and only through a Save dialog.
const FILE_TYPES = { pdf: 'PDF', fountain: 'Fountain script', txt: 'Text', json: 'Backup' };
const MAX_FILE = 80 * 1024 * 1024;
/** A safe file name that ends in one of the allowed kinds (default .pdf), and the kind it ended up with. */
function safeFile(name) {
  let n = String(name || '').replace(/[^\w.\- ]/g, '_').replace(/^\.+/, '').slice(0, 100);
  const m = /\.([A-Za-z0-9]+)$/.exec(n), ext = m ? m[1].toLowerCase() : '';
  if (!FILE_TYPES[ext]) { n = (n.replace(/\.[A-Za-z0-9]*$/, '') || 'file') + '.pdf'; return { name: n, ext: 'pdf' }; }
  return { name: n, ext };
}
/** The folder where exported files are offered first: "Waypoint exports" inside Documents (made if missing). */
function exportDir(documents) {
  const dir = path.join(documents, 'Waypoint exports');
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { return documents; }
  return dir;
}
/** Bytes from base64 text, refusing anything that is not base64 or is too big. */
function decodeBase64(b64) {
  if (typeof b64 !== 'string' || !b64.length || b64.length > Math.ceil(MAX_FILE * 4 / 3) + 8 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64) || b64.length % 4) throw new Error('Not a file.');
  return Buffer.from(b64, 'base64');
}

module.exports = { safeName, backupDir, readText, MAX_BYTES, FILE_TYPES, MAX_FILE, safeFile, exportDir, decodeBase64 };
