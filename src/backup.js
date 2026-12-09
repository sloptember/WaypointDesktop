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

module.exports = { safeName, backupDir, readText, MAX_BYTES };
