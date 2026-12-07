'use strict';
/* The app:// address may only ever reach files inside the bundled web app. Run: npm test */
const path = require('path');
const { resolveAppPath } = require('../src/paths');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const root = path.resolve('/x/app');
const at = (p) => resolveAppPath(root, p);

ok(at('/index.html') === path.join(root, 'index.html'), 'index.html resolves');
ok(at('/') === path.join(root, 'index.html'), 'a bare slash gives index.html');
ok(at('/habits/') === path.join(root, 'habits', 'index.html'), 'a folder gives its index.html');
ok(at('/css/shell.css?v=3') === path.join(root, 'css', 'shell.css'), 'query strings are ignored');
ok(at('/index.html#habits') === path.join(root, 'index.html'), 'hashes are ignored');
ok(at('/a%20b.png') === path.join(root, 'a b.png'), 'percent-escapes are decoded');
for (const bad of ['/../secret.txt', '/..%2Fsecret.txt', '/%2e%2e/secret.txt', '/a/../../b', '/..\\x', '/a\\..\\..\\b', '/ok%00.png', '/%E0%A4%A']) {
  ok(at(bad) === null, 'refused: ' + bad);
}
ok(at('/a/../index.html') === path.join(root, 'index.html'), 'a harmless .. inside the app is fine');
ok(at('') === path.join(root, 'index.html') && at(undefined) === path.join(root, 'index.html'), 'empty input is index.html');
console.log('paths: ' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
