'use strict';
/* Copies the web app into ./app, which is what gets packed into the installer.
   Usage: node scripts/prepare.js [path-to-WaypointWeb]      (default: ../WaypointWeb, or the WAYPOINT_WEB_DIR variable)
   Only the files the site needs to run are copied: no tests, tools, docs, workflows or git data. */
const fs = require('fs'), path = require('path');
require('./icon').writeIcons();                     // build/icon.png and build/icon.ico from the text copy
const src = path.resolve(process.argv[2] || process.env.WAYPOINT_WEB_DIR || path.join(__dirname, '..', '..', 'WaypointWeb'));
const dest = path.join(__dirname, '..', 'app');
const SKIP = new Set(['.git', '.github', 'node_modules', 'tests', 'tools', 'docs', 'supabase', 'package.json', 'package-lock.json', 'README.md', '.gitignore']);

if (!fs.existsSync(path.join(src, 'index.html'))) { console.error('No Waypoint web app (index.html) found in ' + src); process.exit(1); }
fs.rmSync(dest, { recursive: true, force: true });
let n = 0;
(function copy(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (from === src && SKIP.has(e.name)) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copy(a, b); else { fs.copyFileSync(a, b); n++; }
  }
})(src, dest);

// The Reference board. Current web apps carry it themselves (its tab, page and scripts are part of the site, and it adds pictures
// from this computer when it finds the desktop bridge). An older web app (before the board moved into it) has no board: then the
// copy kept here in ./overlay is slotted in at the marked places instead.
let html = fs.readFileSync(path.join(dest, 'index.html'), 'utf8');
if (/data-tab="reference"/.test(html)) {
  console.log('The web app includes the Reference board: using its own.');
} else {
  const overlay = path.join(__dirname, '..', 'overlay');
  const MARKS = { 'desktop:tabs': 'tab.html', 'desktop:views': 'view.html', 'desktop:bottom': 'bottom.html' };
  for (const [mark, file] of Object.entries(MARKS)) {
    const tag = '<!--' + mark + '-->';
    if (!html.includes(tag)) { console.error('index.html has no ' + tag + ' marker: this web app is too old for this desktop app (needs the Reference-board slots).'); process.exit(1); }
    html = html.replace(tag, fs.readFileSync(path.join(overlay, file), 'utf8').trim());
  }
  fs.writeFileSync(path.join(dest, 'index.html'), html);
  (function copy(from, to) {
    fs.mkdirSync(to, { recursive: true });
    for (const e of fs.readdirSync(from, { withFileTypes: true })) {
      const a = path.join(from, e.name), b = path.join(to, e.name);
      if (e.isDirectory()) copy(a, b); else { fs.copyFileSync(a, b); n++; }
    }
  })(path.join(overlay, 'reference'), path.join(dest, 'reference'));
}

for (const must of ['index.html', 'habits/index.html', 'roadmaps/index.html', 'shared/store.js', 'reference/index.html', 'reference/reference.js']) {
  if (!fs.existsSync(path.join(dest, must))) { console.error('Missing ' + must + ' after copying: is this the Waypoint web app?'); process.exit(1); }
}
console.log('Copied ' + n + ' files from ' + src + ' to app/');
