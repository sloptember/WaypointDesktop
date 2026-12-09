'use strict';
/* Pictures from this computer: only real pictures are stored, under safe content-based names, and only those names are served. Run: npm test */
const fs = require('fs'), path = require('path'), os = require('os');
const { detect, saveImage, importFile, imagePath, removeImages, NAME } = require('../src/images');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const pad = (b) => Buffer.concat([b, Buffer.alloc(40)]);
const PNG = pad(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
const JPG = pad(Buffer.from([0xff, 0xd8, 0xff, 0xe0]));
const GIF = pad(Buffer.from('GIF89a'));
const WEBP = pad(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]));
const BMP = pad(Buffer.from('BM')); BMP.writeUInt32LE(40, 14);
ok(detect(PNG) === 'png' && detect(JPG) === 'jpg' && detect(GIF) === 'gif' && detect(WEBP) === 'webp' && detect(BMP) === 'bmp', 'each picture type is recognised by its first bytes');
ok(detect(pad(Buffer.from('<svg xmlns='))) === null, 'SVG is refused (it can carry scripts)');
ok(detect(pad(Buffer.from('MZ'))) === null && detect(Buffer.from('hi')) === null && detect(null) === null, 'programs, tiny and empty input are refused');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wpimg-'));
const n1 = saveImage(dir, PNG), n2 = saveImage(dir, PNG);
ok(NAME.test(n1) && n1 === n2 && fs.readdirSync(dir).length === 1, 'the same picture is stored once, under a safe name');
ok(NAME.test(saveImage(dir, JPG)) && fs.readdirSync(dir).length === 2, 'a different picture gets its own file');
let threw = false; try { saveImage(dir, Buffer.from('not a picture at all, just words, long enough to pass the size check')); } catch (e) { threw = /not a PNG/.test(e.message); }
ok(threw, 'a non-picture is refused with a reason and not stored');
ok(fs.readdirSync(dir).length === 2, '...nothing extra was written');
const f = path.join(dir, 'copy-me.png'); fs.writeFileSync(f, PNG);
ok(importFile(dir, f) === n1, 'a file from the computer is copied in by content (original untouched)');
ok(fs.existsSync(f), '...and the original is still there');

ok(imagePath(dir, '/_user/images/' + n1) === path.join(dir, n1), 'a stored name is served from the images folder');
for (const bad of ['/_user/images/../window.json', '/_user/images/..%2Fx.png', '/_user/images/' + n1.replace('.png', '.svg'), '/_user/images/ABCDEF0123456789abcdef01.png', '/_user/images/', '/habits/index.html', '/_user/images/a/b.png'])
  ok(imagePath(dir, bad) === null, 'refused: ' + bad);
// deleting stored pictures: only stored names, only inside the images folder
const outside = path.join(dir, '..', 'wpimg-outside.png'); fs.writeFileSync(outside, 'keep');
const jpgName = saveImage(dir, JPG);
ok(removeImages(dir, [n1, jpgName, n1]) === 2 && !fs.existsSync(path.join(dir, n1)) && !fs.existsSync(path.join(dir, jpgName)), 'stored pictures are deleted (a repeated name counts once)');
ok(removeImages(dir, ['../wpimg-outside.png', '..\\x.png', 'copy-me.png', 5, null, {}]) === 0 && fs.existsSync(outside) && fs.existsSync(f), 'anything that is not a stored name is left alone, including files outside the folder');
ok(removeImages(dir, 'nope') === 0 && removeImages(dir, undefined) === 0, 'a bad argument deletes nothing');
fs.rmSync(outside, { force: true });
fs.rmSync(dir, { recursive: true, force: true });
console.log('images: ' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
