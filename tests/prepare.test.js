'use strict';
/* scripts/prepare.js copies only what the site needs, and refuses a folder that is not the web app. Run: npm test */
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wp-'));
const w = (f, t) => { const p = path.join(tmp, 'web', f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t || 'x'); };
w('index.html', '<nav><!--desktop:tabs--></nav><main><!--desktop:views--></main><nav class="bottombar"><!--desktop:bottom--></nav>');
for (const f of ['habits/index.html', 'roadmaps/index.html', 'shared/store.js', 'css/shell.css', 'js/shell.js', 'README.md', 'package.json', 'tests/a.test.js', 'tools/serve.js', '.github/workflows/p.yml', 'node_modules/m/i.js', 'docs/D.md', 'LICENSE']) w(f);
const run = (dir) => spawnSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'prepare.js'), dir], { encoding: 'utf8' });
const app = path.join(__dirname, '..', 'app');

let r = run(path.join(tmp, 'web'));
ok(r.status === 0 && /Copied/.test(r.stdout), 'copies a valid web app');
ok(fs.existsSync(path.join(app, 'index.html')) && fs.existsSync(path.join(app, 'habits', 'index.html')) && fs.existsSync(path.join(app, 'shared', 'store.js')), 'the pages are copied');
ok(fs.existsSync(path.join(app, 'LICENSE')), 'the licence travels with it');
for (const skip of ['README.md', 'package.json', 'tests', 'tools', '.github', 'node_modules', 'docs']) ok(!fs.existsSync(path.join(app, skip)), skip + ' is left out');
const idx = fs.readFileSync(path.join(app, 'index.html'), 'utf8');
ok(/data-tab="reference"/.test(idx) && /id="view-reference"/.test(idx) && idx.split('data-tab="reference"').length === 3, 'the Reference tab, its frame and its phone-bar button are slotted in');
ok(!/desktop:(tabs|views|bottom)/.test(idx), 'the slot markers are gone');
ok(fs.existsSync(path.join(app, 'reference', 'index.html')) && fs.existsSync(path.join(app, 'reference', 'reference.js')), 'the Reference board page is copied in');
// a newer web app that already has the Reference board: its own is used and nothing is slotted in
w('index.html', '<nav><button data-tab="reference">Reference</button></nav><iframe id="view-reference"></iframe>');
w('reference/index.html', '<p>web board</p>'); w('reference/reference.js', 'web');
r = run(path.join(tmp, 'web'));
ok(r.status === 0 && /using its own/.test(r.stdout), 'a web app that carries the Reference board is used as it is');
ok(fs.readFileSync(path.join(app, 'reference', 'index.html'), 'utf8') === '<p>web board</p>' && !fs.existsSync(path.join(app, 'reference', 'board.js')), '...with its own board page, not the copy kept here');
w('index.html', '<nav></nav>');
r = run(path.join(tmp, 'web'));
ok(r.status !== 0 && /marker/.test(r.stderr), 'a web app without the slots is refused with a reason');
r = run(path.join(tmp, 'nothing-here'));
ok(r.status !== 0 && /index.html/.test(r.stderr), 'a folder without the web app is refused with a reason');
fs.rmSync(app, { recursive: true, force: true }); fs.rmSync(tmp, { recursive: true, force: true });
console.log('prepare: ' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
