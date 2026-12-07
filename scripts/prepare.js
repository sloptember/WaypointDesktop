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
for (const must of ['index.html', 'habits/index.html', 'roadmaps/index.html', 'shared/store.js']) {
  if (!fs.existsSync(path.join(dest, must))) { console.error('Missing ' + must + ' after copying: is this the Waypoint web app?'); process.exit(1); }
}
console.log('Copied ' + n + ' files from ' + src + ' to app/');
