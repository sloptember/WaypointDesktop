'use strict';
/* Opens the real app in Electron and checks that it runs. Needs a display (on Linux: xvfb-run).
   Run:  npx electron --no-sandbox tests/smoke.js        (after: npm run prepare-app) */
const { app, BrowserWindow } = require('electron');
require('../src/main.js');
const out = process.env.SMOKE_SHOT || '';
const wait = (ms) => new Promise(r => setTimeout(r, ms));
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
app.whenReady().then(async () => {
  await wait(2500);
  const win = BrowserWindow.getAllWindows()[0];
  const js = (s) => win.webContents.executeJavaScript(s);
  ok(!!win, 'a window opened');
  ok((await js('location.origin')) === 'app://waypoint', 'served from app://waypoint');
  ok((await js('document.title')).includes('Waypoint'), 'title: ' + (await js('document.title')));
  ok(await js('typeof Store === "object" && Store.available()'), 'browser storage works');
  await wait(1200);
  ok(await js('!!document.getElementById("view-habits").contentDocument.querySelector(".wrap")'), 'Habits loaded in its frame');
  await js('location.hash = "roadmaps"'); await wait(1800);
  ok(await js('!!document.getElementById("view-roadmaps").contentDocument.body.children.length'), 'Roadmaps loads from the Roadmaps tab');
  const same = await js('(() => { try { return document.getElementById("view-habits").contentWindow.location.origin === location.origin; } catch (e) { return false; } })()');
  ok(same, 'the two sections share one origin');
  await js('Store.site.set("smoke", "1")');
  ok((await js('Store.site.get("smoke")')) === '1', 'data can be saved');
  const r = await fetch('app://waypoint/..%2Fpackage.json').then(x => x.status, () => 0);
  ok(r === 404 || r === 0, 'cannot read files outside the app (' + r + ')');
  if (out) { const img = await win.webContents.capturePage(); require('fs').writeFileSync(out, img.toPNG()); }
  console.log(bad ? 'SMOKE FAILED' : 'SMOKE OK'); app.exit(bad ? 1 : 0);
});
