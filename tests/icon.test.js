'use strict';
/* The icon is stored as text and turned into the files Windows and Electron need. Run: npm test */
const fs = require('fs'), path = require('path');
const { icoFromPng, writeIcons } = require('../scripts/icon');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
writeIcons();
const dir = path.join(__dirname, '..', 'build');
const png = fs.readFileSync(path.join(dir, 'icon.png')), ico = fs.readFileSync(path.join(dir, 'icon.ico'));
ok(png.readUInt32BE(0) === 0x89504e47 && png.readUInt32BE(16) === 256 && png.readUInt32BE(20) === 256, 'icon.png is a 256x256 PNG');
ok(ico.readUInt16LE(0) === 0 && ico.readUInt16LE(2) === 1 && ico.readUInt16LE(4) === 1, 'icon.ico header: one icon image');
ok(ico[6] === 0 && ico[7] === 0, 'it is declared 256x256');
ok(ico.readUInt32BE(22) === 0x89504e47 && ico.readUInt32LE(14) === png.length && ico.readUInt32LE(18) === 22, 'the PNG sits where the header says');
ok(ico.length === 22 + png.length, 'no stray bytes');
ok(icoFromPng(Buffer.from([1, 2, 3])).length === 25, 'works for any payload size');
console.log('icon: ' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
