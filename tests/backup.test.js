'use strict';
/* Board backups on the PC: safe file names, the Documents folder, and reading a chosen file. Run: npm test */
const fs = require('fs'), path = require('path'), os = require('os');
const { safeName, backupDir, readText, MAX_BYTES, safeFile, exportDir, decodeBase64, MAX_FILE } = require('../src/backup');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
ok(safeName('reference-backup-2026-12-09.json') === 'reference-backup-2026-12-09.json', 'a normal name is kept');
ok(safeName('../../evil') === '_.._evil.json' || !/[\\/]/.test(safeName('../../evil')), 'a path cannot get into the name');
ok(safeName('a<b>:c?.json') === 'a_b__c_.json' && safeName('') === 'backup.json' && safeName(null) === 'backup.json' && safeName('.hidden').startsWith('hidden'), 'odd characters and empty names are made safe');
ok(safeName('x'.repeat(500)).length <= 85 && safeName('x'.repeat(500)).endsWith('.json'), 'long names are cut');
const docs = fs.mkdtempSync(path.join(os.tmpdir(), 'wpdocs-'));
const dir = backupDir(docs);
ok(dir === path.join(docs, 'Waypoint backups') && fs.statSync(dir).isDirectory(), 'backups start in a "Waypoint backups" folder inside Documents, which is created');
ok(backupDir(docs) === dir, '...and asking again is fine');
const f = path.join(dir, 'b.json'); fs.writeFileSync(f, '{"app":"x"}');
ok(readText(f) === '{"app":"x"}', 'a chosen file is read as text');
let threw = ''; try { readText(dir); } catch (e) { threw = e.message; }
ok(/Not a file/.test(threw), 'a folder is refused');
ok(MAX_BYTES === 20 * 1024 * 1024, 'there is a size limit');
// files made by a page (PDF and scripts)
ok(safeFile('The Lake - script.pdf').name === 'The Lake - script.pdf' && safeFile('The Lake - script.pdf').ext === 'pdf', 'a PDF name is kept');
ok(safeFile('a.FOUNTAIN').ext === 'fountain' && safeFile('x.txt').ext === 'txt' && safeFile('b.json').ext === 'json', 'script, text and backup names are allowed');
ok(safeFile('virus.exe').name === 'virus.pdf' && safeFile('virus.exe').ext === 'pdf', 'other kinds of file become a PDF name');
ok(safeFile('').name === 'file.pdf' && safeFile(null).ext === 'pdf' && !/[\\/]/.test(safeFile('../../x.pdf').name), 'empty names and paths are made safe');
const ex = exportDir(docs);
ok(ex === path.join(docs, 'Waypoint exports') && fs.statSync(ex).isDirectory(), 'exports start in a "Waypoint exports" folder inside Documents');
ok(decodeBase64('SGVsbG8=').toString() === 'Hello' && decodeBase64('AAAA').length === 3, 'base64 is decoded');
for (const bad of ['', 'abc', 'not base64!', '====', 12, null, 'AA=A']) { let t = false; try { decodeBase64(bad); } catch (e) { t = /Not a file/.test(e.message); } ok(t, 'refuses ' + JSON.stringify(bad)); }
ok(MAX_FILE === 80 * 1024 * 1024, 'there is a size limit for files');
fs.rmSync(docs, { recursive: true, force: true });
console.log('backup: ' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
