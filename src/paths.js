'use strict';
/* Which file inside the bundled web app a request for app://waypoint/<path> should get.
   Kept free of Electron so it can be tested on its own. Anything that would leave the app folder gets null. */
const path = require('path');

/** @returns {string|null} absolute file path inside root, or null if the request is not allowed */
function resolveAppPath(root, urlPath) {
  let p;
  try { p = decodeURIComponent(String(urlPath || '/').split('?')[0].split('#')[0]); } catch (e) { return null; }
  if (p.includes('\0') || p.includes('\\')) return null;
  if (p.endsWith('/')) p += 'index.html';
  if (p === '' ) p = '/index.html';
  const full = path.normalize(path.join(root, p));
  const base = path.resolve(root);
  if (full !== base && !full.startsWith(base + path.sep)) return null;
  return full;
}

module.exports = { resolveAppPath };
