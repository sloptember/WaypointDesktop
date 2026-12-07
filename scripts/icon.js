'use strict';
/* The app icon is kept as text (build/icon.b64, a 256x256 PNG) so the repository holds no binary files.
   This turns it into build/icon.png (used by the window) and build/icon.ico (used by the installer and shortcuts). */
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'build');

/** A Windows .ico holding one 256x256 PNG image (the format Windows Vista and later read). */
function icoFromPng(png) {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);      // reserved, type = icon, one image
  head[6] = 0; head[7] = 0;                                                            // 0 means 256 wide and 256 high
  head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12);                               // planes, bits per pixel
  head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);                      // size of the image, where it starts
  return Buffer.concat([head, png]);
}

function writeIcons() {
  const png = Buffer.from(fs.readFileSync(path.join(dir, 'icon.b64'), 'utf8').trim(), 'base64');
  if (png.readUInt32BE(0) !== 0x89504e47 || png.readUInt32BE(16) !== 256 || png.readUInt32BE(20) !== 256) throw new Error('build/icon.b64 is not a 256x256 PNG');
  fs.writeFileSync(path.join(dir, 'icon.png'), png);
  fs.writeFileSync(path.join(dir, 'icon.ico'), icoFromPng(png));
}

module.exports = { icoFromPng, writeIcons };
if (require.main === module) writeIcons();
