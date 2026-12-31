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
  ok(await js('typeof waypointDesktop.saveBackup === "function" && typeof waypointDesktop.openBackup === "function"'), 'the backup dialogs are on the bridge');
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
  ok(await frame('!w.document.getElementById("noBoards").hidden && w.document.getElementById("add").disabled && w.document.getElementById("boards").options[0].textContent === "No boards"'), 'with no boards the page says "No boards" and offers to create one');
  ok((await frame('w.__reference.newBoard("   ")')) === null && (await frame('w.__reference.data().boards.length')) === 0, 'a board cannot be created without a name');
  await frame('w.__reference.newBoard("First")'); await wait(200);
  ok(await frame('w.document.getElementById("noBoards").hidden && !w.document.getElementById("add").disabled && w.__reference.state().name === "First"'), 'creating a board with a name shows it and enables the buttons');
  const before = await frame('w.__reference.state().items.length');
  await frame('w.__reference.put(["' + name + '"], { x: 0, y: 0 })'); await wait(600);
  ok((await frame('w.__reference.state().items.length')) === before + 1, 'the picture is on the board');
  ok(await frame('(() => { const i = w.document.querySelector(".item img"); return !!i && i.naturalWidth > 0; })()'), 'and it displays');
  await frame('w.document.getElementById("view").dispatchEvent(new WheelEvent("wheel", { deltaY: -300, clientX: 300, clientY: 300, cancelable: true }))');
  ok((await frame('w.__reference.state().view.z')) > 1, 'scrolling zooms');

  // --- many boards, notes, frames, lines; deleting a board deletes only the picture copies nothing else uses
  const num = (s) => frame(s);
  const shot = async (x, y, w, h) => (await win.webContents.capturePage({ x, y, width: w, height: h })).toPNG().toString('base64');
  const store = async (b64) => frame('(async () => { const b = Uint8Array.from(atob("' + b64 + '"), c => c.charCodeAt(0)); return w.top.waypointDesktop.addImage(b.buffer); })()');
  const status = (n) => net.fetch('app://waypoint/_user/images/' + n).then(x => x.status, () => 0);
  const nameB = await store(await shot(5, 5, 150, 90)), nameC = await store(await shot(8, 8, 140, 80));
  ok(nameB !== name && nameC !== nameB, 'three different pictures are stored');
  const firstBoard = await frame('w.__reference.state().id');
  ok((await frame('w.document.getElementById("boards").options.length')) === 1, 'there is a board list with one board');
  await frame('w.__reference.newBoard("Second")'); await wait(200);
  ok((await frame('w.document.getElementById("boards").options.length')) === 2 && (await frame('w.__reference.state().name')) === 'Second' && (await frame('w.__reference.state().items.length')) === 0, 'a new board starts empty and is shown');
  await frame('w.__reference.put(["' + nameB + '", "' + name + '"], { x: 0, y: 0 })'); await wait(600);
  const ids = await frame('(() => { const r = w.__reference; const n = r.addNote({ x: 700, y: 0 }, "why this works"); const f = r.addFrame({ x: 0, y: 0 }, "Group A"); const imgs = r.state().items.filter(i => i.k === "img").map(i => i.id); const l = r.connect(imgs[0], n.id); r.select(n.id); return { n: n.id, f: f.id, imgs, l: l.id }; })()');
  ok(await frame('w.document.querySelectorAll(".item").length === 4 && !!w.document.querySelector(".note") && !!w.document.querySelector(".frame")'), 'pictures, a note and a frame are on the board');
  ok(await frame('w.document.querySelectorAll("#links .lk").length === 1 && !!w.document.querySelector("#links .ah")'), 'the line between a picture and a note is drawn with an arrow');
  const move = async (kind, id, dx, dy) => frame('(() => { const v = w.document.getElementById("view"), el = w.document.querySelector(\'.item[data-id="' + id + '"] ' + kind + '\'), r = el.getBoundingClientRect(); const ev = (t, x, y, tg) => tg.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1 })); ev("pointerdown", r.left + 20, r.top + 8, el); ev("pointermove", r.left + 20 + ' + dx + ', r.top + 8 + ' + dy + ', v); ev("pointerup", r.left + 20 + ' + dx + ', r.top + 8 + ' + dy + ', v); return true; })()');
  const pos = (id) => frame('(() => { const i = w.__reference.state().items.find(i => i.id === ' + id + '); return [i.x, i.y]; })()');
  const before2 = await pos(ids.imgs[0]), fb = await pos(ids.f);
  await move('.ftitle', ids.f, 120, 60); await wait(100);
  const after2 = await pos(ids.imgs[0]), fa = await pos(ids.f);
  ok(fa[0] !== fb[0] && after2[0] - before2[0] === fa[0] - fb[0] && after2[1] - before2[1] === fa[1] - fb[1], 'dragging a frame moves the pictures inside it by the same amount');
  const noteBefore = await pos(ids.n); await move('', ids.n, 30, 10); await wait(100);
  ok((await pos(ids.n))[0] !== noteBefore[0] && (await pos(ids.f))[0] === fa[0], 'dragging a note moves only the note');
  const w0 = await frame('w.__reference.state().items.find(i => i.id === ' + ids.imgs[0] + ').w');
  await move('.hnd.rs', ids.imgs[0], 40, 0); await wait(100);
  ok((await frame('w.__reference.state().items.find(i => i.id === ' + ids.imgs[0] + ').w')) > w0, 'the corner handle resizes a picture');
  await frame('(() => { const v = w.document.getElementById("view"), el = w.document.querySelector(\'.item[data-id="' + ids.n + '"] .txt\'); })()');
  // double click on the note opens the editor; typing and clicking away saves the text
  await frame('(() => { const v = w.document.getElementById("view"), el = w.document.querySelector(\'.item[data-id="' + ids.n + '"]\'), r = el.getBoundingClientRect(); const ev = (t) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: r.left + 30, clientY: r.top + 30, button: 0, pointerId: 1 })); ev("pointerdown"); ev("pointerup"); ev("pointerdown"); ev("pointerup"); })()');
  ok(await frame('!w.document.getElementById("editor").hidden'), 'double-clicking a note opens the text box');
  await frame('(() => { const e = w.document.getElementById("editor"); e.value = "edited text"; e.blur(); })()'); await wait(100);
  ok((await frame('w.__reference.state().items.find(i => i.id === ' + ids.n + ').text')) === 'edited text' && (await frame('w.document.querySelector(\'.item[data-id="' + ids.n + '"] .txt\').textContent')) === 'edited text', 'the text is saved and shown');
  // the board list and survival across a reload of the page
  await frame('w.__reference.showBoard(w.__reference.data().boards.find(b => b.id === ' + firstBoard + '))'); await wait(100);
  ok((await frame('w.__reference.state().items.length')) >= 1 && (await frame('w.__reference.state().name')) === 'First', 'switching back shows the first board exactly as it was');
  await frame('w.__reference.showBoard(w.__reference.data().boards[1])'); await wait(100);
  await frame('w.location.reload()'); await wait(1500);
  ok((await frame('w.__reference.data().boards.length')) === 2 && (await frame('w.__reference.state().items.length')) === 4 && (await frame('w.__reference.state().links.length')) === 1, 'boards, items and lines are still there after reloading');
  // deleting: nameB is only on "Second"; name is also on the first board; nameC is on a third board and in a roadmap node
  const third = await frame('(() => { const b = w.__reference.newBoard("Third"); return b.id; })()'); await wait(100);
  await frame('w.__reference.put(["' + nameC + '"], { x: 0, y: 0 })'); await wait(500);
  const oldRoad = await js('Store.app("roadmaps").get("data")');
  await js('Store.app("roadmaps").set("data", JSON.stringify({ nodes: [{ image: "local:' + nameC + '" }] }))');
  const secondId = await frame('w.__reference.data().boards[1].id');
  const n1 = await frame('w.__reference.deleteBoard(' + secondId + ')');
  ok(n1 === 1 && (await status(nameB)) === 404, 'deleting a board removes the copy of a picture only it used');
  ok((await status(name)) === 200, '...but keeps a picture that is also on another board');
  const n2 = await frame('w.__reference.deleteBoard(' + third + ')');
  ok(n2 === 0 && (await status(nameC)) === 200, '...and keeps a picture a roadmap node uses');
  await js('Store.app("roadmaps").set("data", ' + JSON.stringify('{"nodes":[]}') + ')');
  ok((await frame('w.__reference.release(["' + nameC + '"])')) === 1 && (await status(nameC)) === 404, 'once nothing uses a picture, its copy is deleted');
  if (oldRoad == null) await js('Store.app("roadmaps").remove("data")'); else await js('Store.app("roadmaps").set("data", ' + JSON.stringify(oldRoad) + ')');
  await frame('w.__reference.release(["' + name + '"])');
  ok((await frame('w.__reference.data().boards.length')) === 1 && (await frame('w.document.getElementById("boards").options.length')) === 1, 'the board list shrinks as boards are deleted');
  // backup and import: the desktop keeps its pictures as files, so a backup of them can come back in as it was
  await frame('w.__reference.newBoard("Backed up")'); await wait(100);
  await frame('w.__reference.put(["' + nameB + '"], { x: 0, y: 0 })'); await wait(500);
  const bk = await frame('w.__reference.backupText()');
  ok(JSON.parse(bk).boards.some((b) => b.name === 'Backed up') && bk.includes(nameB), 'a backup holds the boards and their pictures');
  const imp = await frame('w.__reference.importText(' + JSON.stringify(bk) + ').length');
  ok(imp === 2 && (await frame('w.__reference.data().boards.filter(b => /imported/.test(b.name)).length')) >= 1, 'importing adds the boards next to the existing ones, marked "(imported)"');
  ok((await frame('w.__reference.importText("not a backup")')) === null && (await frame('w.document.getElementById("msg").className')).includes('err'), 'a bad file is refused with a message');
  await frame('w.__reference.data().boards.slice().forEach(b => w.__reference.deleteBoard(b.id))'); await wait(300);
  await frame('w.__reference.newBoard("Last")'); await wait(100);
  const lastId = await frame('w.__reference.data().boards[0].id');
  const n3 = await frame('w.__reference.deleteBoard(' + lastId + ')'); await wait(200);
  ok(n3 === 0 && (await status(name)) === 404 && (await status(nameB)) === 404, 'deleting every board deleted the picture copies nothing uses any more');
  ok((await frame('w.__reference.data().boards.length')) === 0 && await frame('!w.document.getElementById("noBoards").hidden && w.document.querySelectorAll(".item").length === 0'), 'deleting the last board leaves no boards, and the page says so');
  await frame('w.location.reload()'); await wait(1500);
  ok(await frame('w.__reference.data().boards.length === 0 && !w.document.getElementById("noBoards").hidden'), '...and it stays that way after reloading');
  // Coffer (the money tab): loads, makes a sheet and entries, the totals add up, and the backup bridge is what it uses
  ok(await js('!!document.getElementById("tab-coffer")'), 'the Coffer tab exists');
  await js('location.hash = "coffer"'); await wait(1500);
  const cf = (x) => js('(() => { const w = document.getElementById("view-coffer").contentWindow; return Promise.resolve(' + x + '); })()');
  ok(await cf('!!w.__coffer && !!w.Ledger'), 'Coffer loads');
  await cf('(() => { const d = w.__coffer.data, L = w.Ledger; const s = L.addSheet(d, "Smoke", "PKR", 100000); L.addEntry(s, { d: "2026-01-05", k: "in", a: 500000, n: "x", c: "" }); L.addEntry(s, { d: "2026-01-06", k: "out", a: 120000, n: "y", c: "" }); w.__coffer.render(); })()'); await wait(300);
  ok((await cf('w.Ledger.balance(w.__coffer.data.sheets[0])')) === 480000, 'Coffer: opening balance plus in minus out');
  ok(await cf('!w.document.getElementById("app").hidden && w.document.querySelectorAll("#chart svg, #chart .none-here").length === 1'), 'Coffer: the page and a graph are drawn');
  await cf('(() => { w.__coffer.data.sheets.length = 0; w.__coffer.data.cur = null; w.__coffer.render(); })()');
  // Fuel (the meal planner tab): loads, and its Export/Import use the same backup bridge as the other apps
  ok(await js('!!document.getElementById("tab-fuel")'), 'the Fuel tab exists');
  await js('location.hash = "fuel"'); await wait(1500);
  const fu = (x) => js('(() => { const w = document.getElementById("view-fuel").contentWindow; return Promise.resolve(' + x + '); })()');
  ok(await fu('!!w.Nutrition && !!w.document.querySelector("header.bar") && typeof w.top.waypointDesktop.saveBackup === "function"'), 'Fuel loads and can reach the backup bridge');
  // Hunt (job applications) and Plans (year planner): both load and reach the backup bridge
  for (const [tab, pro] of [['hunt', 'Hunt'], ['plans', 'Plans']]) {
    ok(await js('!!document.getElementById("tab-' + tab + '")'), 'the ' + pro + ' tab exists');
    await js('location.hash = "' + tab + '"'); await wait(1500);
    ok(await js('(() => { const w = document.getElementById("view-' + tab + '").contentWindow; return !!w.document.querySelector("header.bar") && typeof w.top.waypointDesktop.saveBackup === "function"; })()'), pro + ' loads and can reach the backup bridge');
  }
  // Folio (the script tab): loads, starts a project from a starter, makes a PDF in the page, and the Save-file bridge is there
  ok(await js('!!document.getElementById("tab-folio")'), 'the Folio tab exists');
  await js('location.hash = "folio"'); await wait(1500);
  const fo = (x) => js('(() => { const w = document.getElementById("view-folio").contentWindow; return Promise.resolve(' + x + '); })()');
  ok(await fo('!!w.Folio && !!w.Script && !!w.Model && !!w.ExportPDF'), 'Folio loads');
  ok(await fo('typeof w.top.waypointDesktop.saveFile === "function"'), 'Folio can reach the Save-file bridge');
  await fo('(() => { const F = w.Folio; w.Model.create(F.data, "short", { name: "Smoke film" }); F.save(true); F.render(); })()'); await wait(400);
  ok(await fo('w.document.querySelectorAll("#page .blk").length > 5 && !w.document.getElementById("app").hidden'), 'Folio: a starter project fills the script page');
  ok(await fo('w.Folio.makePdf("full", { paper: "a4", titlePage: true }).then((r) => r.bytes.length > 1500 && String.fromCharCode.apply(null, r.bytes.subarray(0, 5)) === "%PDF-" && /full package\\.pdf$/.test(r.name))'), 'Folio: the full package PDF is made');
  await fo('(() => { const F = w.Folio; F.data.projects.length = 0; F.data.cur = 0; F.save(true); F.render(); })()');
  if (process.env.SMOKE_SHOT2) { const img = await win.webContents.capturePage(); require('fs').writeFileSync(process.env.SMOKE_SHOT2, img.toPNG()); }
  if (out) { const img = await win.webContents.capturePage(); require('fs').writeFileSync(out, img.toPNG()); }
  console.log(bad ? 'SMOKE FAILED' : 'SMOKE OK'); app.exit(bad ? 1 : 0);
});
