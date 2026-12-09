'use strict';
/* Pictures that come from this computer. They are copied into the app's own data folder under a name made from their
   content, so adding the same picture twice stores it once, moving or deleting the original does no harm, and a name can
   never contain a folder path. Kept free of Electron so it can be tested on its own. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const MAX_BYTES = 25 * 1024 * 1024;
const NAME = /^[a-f0-9]{24}\.(png|jpg|gif|webp|bmp)$/;

/** What kind of picture these bytes are, judged by their first bytes (not by the file's name). null if not one we accept. */
function detect(b) {
  if (!b || b.length < 26) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  const head = b.toString('latin1', 0, 6);
  if (head === 'GIF87a' || head === 'GIF89a') return 'gif';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (b[0] === 0x42 && b[1] === 0x4d && [12, 40, 52, 56, 108, 124].includes(b.readUInt32LE(14))) return 'bmp';
  return null;
}

/** Stores the picture and returns its name, e.g. "3fa9…c1.png". Throws a readable Error if it is not an acceptable picture. */
function saveImage(dir, data) {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
  if (buf.length > MAX_BYTES) throw new Error('That picture is larger than 25 MB.');
  const ext = detect(buf);
  if (!ext) throw new Error('That file is not a PNG, JPEG, GIF, WebP or BMP picture.');
  const name = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 24) + '.' + ext;
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) fs.writeFileSync(file, buf);
  return name;
}

/** Copies a file from this computer in. */
function importFile(dir, file) {
  const st = fs.statSync(file);
  if (!st.isFile()) throw new Error('Not a file.');
  if (st.size > MAX_BYTES) throw new Error('That picture is larger than 25 MB.');
  return saveImage(dir, fs.readFileSync(file));
}

/** The stored file a request for /_user/images/<name> should get, or null for anything else. */
function imagePath(dir, urlPath) {
  const m = /^\/_user\/images\/([^/?#]+)/.exec(String(urlPath || ''));
  if (!m || !NAME.test(m[1])) return null;
  return path.join(dir, m[1]);
}

/** Deletes stored pictures by name and returns how many files were removed. Only names of the stored form are touched
    (so a path can never get out of the images folder), and a name that is not there is simply skipped. The page decides
    WHICH pictures are no longer used by anything; this only does the deleting. */
function removeImages(dir, names) {
  let n = 0;
  for (const name of Array.isArray(names) ? names.slice(0, 5000) : []) {
    if (typeof name !== 'string' || !NAME.test(name)) continue;
    try { fs.unlinkSync(path.join(dir, name)); n++; } catch (e) { /* already gone */ }
  }
  return n;
}

module.exports = { detect, saveImage, importFile, imagePath, removeImages, MAX_BYTES, NAME };
