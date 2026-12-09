'use strict';
/* Opens the real app in Electron and checks that it runs. Needs a display (on Linux: xvfb-run).
   Run:  npx electron --no-sandbox tests/smoke.js        (after: npm run prepare-app) */
const { app, BrowserWindow, net } = require('electron');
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
  const r = await net.fetch('app://waypoint/..%2Fpackage.json').then(x => x.status, () => 0);
  ok(r === 404 || r === 0, 'cannot read files outside the app (' + r + ')');
  // desktop-only parts: the bridge, pictures from this computer, and the Reference board
  ok(await js('typeof waypointDesktop === "object" && typeof waypointDesktop.addImage === "function"'), 'the picture bridge is there');
  ok(await js('!!document.getElementById("tab-reference")'), 'the Reference tab exists');
  await js('location.hash = "reference"'); await wait(1500);
  const frame = (s) => js('(() => { const w = document.getElementById("view-reference").contentWindow; return Promise.resolve(' + s + '); })()');
  ok(await frame('!!w.document.getElementById("view") && !!w.__reference'), 'the Reference board loads');
  const png = (await win.webContents.capturePage({ x: 0, y: 0, width: 160, height: 100 })).toPNG().toString('base64');
  const name = await frame('(async () => { const b = Uint8Array.from(atob("' + png + '"), c => c.charCodeAt(0)); return w.top.waypointDesktop.addImage(b.buffer); })()');
  ok(/^[a-f0-9]{24}\.png$/.test(name), 'a picture from a page is stored: ' + name);
  ok((await net.fetch('app://waypoint/_user/images/' + name).then(x => x.status, () => 0)) === 200, 'and served back over app://');
  ok((await net.fetch('app://waypoint/_user/images/0123456789abcdef01234567.png').then(x => x.status, () => 0)) === 404, 'an unknown picture is a 404');
  ok((await frame('w.top.waypointDesktop.addImage(new Uint8Array(60).buffer).then(() => "stored", e => "refused")')) === 'refused', 'a non-picture is refused');
  const before = await frame('w.__reference.state().items.length');
  await frame('w.__reference.put(["' + name + '"], { x: 0, y: 0 })'); await wait(600);
  ok((await frame('w.__reference.state().items.length')) === before + 1, 'the picture is on the board');
  ok(await frame('(() => { const i = w.document.querySelector(".item"); return !!i && i.naturalWidth > 0; })()'), 'and it displays');
  await frame('w.document.getElementById("view").dispatchEvent(new WheelEvent("wheel", { deltaY: -300, clientX: 300, clientY: 300, cancelable: true }))');
  ok((await frame('w.__reference.state().view.z')) > 1, 'scrolling zooms');
  if (process.env.SMOKE_SHOT2) { const img = await win.webContents.capturePage(); require('fs').writeFileSync(process.env.SMOKE_SHOT2, img.toPNG()); }
  if (out) { const img = await win.webContents.capturePage(); require('fs').writeFileSync(out, img.toPNG()); }
  console.log(bad ? 'SMOKE FAILED' : 'SMOKE OK'); app.exit(bad ? 1 : 0);
});
