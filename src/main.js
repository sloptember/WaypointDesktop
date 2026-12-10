'use strict';
/* Waypoint Desktop: opens the bundled Waypoint web app (Habits + Roadmaps) in its own window.

   The web app is served from the app:// address instead of file:// so it behaves like a normal website: its two
   sections can talk to each other and browser storage works. All saved data lives in this app's own user-data folder
   (on Windows: %APPDATA%\Waypoint), apart from the same site opened in a browser. */
const { app, BrowserWindow, Menu, protocol, net, shell, screen, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { resolveAppPath } = require('./paths');
const images = require('./images');
const backup = require('./backup');

const ROOT = path.join(__dirname, '..', 'app');
const ORIGIN = 'app://waypoint';
const imagesDir = () => path.join(app.getPath('userData'), 'images');   // pictures added from this computer

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }
]);

const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    const ok = screen.getAllDisplays().some(d => { const a = d.workArea; return b.x >= a.x - 50 && b.y >= a.y - 50 && b.x < a.x + a.width - 100 && b.y < a.y + a.height - 100; });
    if (ok && b.width >= 360 && b.height >= 480) return b;
  } catch (e) { /* first run or unreadable: use defaults */ }
  return null;
}

function createWindow() {
  const saved = loadBounds();
  const win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 360, minHeight: 480, ...(saved || {}),
    backgroundColor: '#0b0c0f', show: false, autoHideMenuBar: true, title: 'Waypoint',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js') }
  });
  if (saved && saved.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());

  const save = () => {
    try {
      const max = win.isMaximized();
      const b = max ? win.getNormalBounds() : win.getBounds();
      fs.writeFileSync(stateFile(), JSON.stringify({ ...b, maximized: max }));
    } catch (e) { /* not worth interrupting the person */ }
  };
  win.on('close', save);

  // links to other websites open in the normal browser; the app window never leaves its own address
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN + '/')) { e.preventDefault(); if (/^https?:\/\//i.test(url)) shell.openExternal(url); } });

  win.loadURL(ORIGIN + '/index.html#habits');
  return win;
}

function menu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'File', submenu: [{ role: 'quit', label: 'Exit' }] },
    { label: 'View', submenu: [
      { role: 'zoomIn', accelerator: 'CommandOrControl+=' }, { role: 'zoomOut' }, { role: 'resetZoom' },
      { type: 'separator' }, { role: 'togglefullscreen' }
    ] },
    { label: 'Help', submenu: [{ label: 'About Waypoint', click: () => dialog.showMessageBox({
      type: 'info', title: 'About Waypoint', message: 'Waypoint ' + app.getVersion(),
      detail: 'Your habits and roadmaps are saved on this computer, in ' + app.getPath('userData') + '.\nUse Export backup inside each section to keep a copy.'
    }) }] }
  ]));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.whenReady().then(() => {
    // pictures from this computer: only pages of the app may ask, and only for a picture
    const fromApp = (e) => !!(e.senderFrame && e.senderFrame.url.startsWith(ORIGIN + '/'));
    ipcMain.handle('images:pick', async (e, max) => {
      if (!fromApp(e)) throw new Error('Not allowed.');
      const win = BrowserWindow.fromWebContents(e.sender);
      const r = await dialog.showOpenDialog(win, {
        title: 'Choose pictures', defaultPath: app.getPath('pictures'),
        properties: max > 1 ? ['openFile', 'multiSelections'] : ['openFile'],
        filters: [{ name: 'Pictures', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'] }]
      });
      if (r.canceled) return [];
      const names = [];
      for (const f of r.filePaths.slice(0, Math.max(1, Math.min(max, 50)))) { try { names.push(images.importFile(imagesDir(), f)); } catch (err) { /* skip what is not a picture */ } }
      return names;
    });
    ipcMain.handle('images:add', (e, bytes) => {
      if (!fromApp(e)) throw new Error('Not allowed.');
      return images.saveImage(imagesDir(), bytes);
    });
    ipcMain.handle('images:remove', (e, names) => {
      if (!fromApp(e)) throw new Error('Not allowed.');
      return images.removeImages(imagesDir(), names);
    });
    // board backups: the person always picks the file in a system dialog; pages only hand over text or get text back
    ipcMain.handle('backup:save', async (e, text, name) => {
      if (!fromApp(e)) throw new Error('Not allowed.');
      if (typeof text !== 'string' || text.length > backup.MAX_BYTES) throw new Error('Not a backup.');
      const win = BrowserWindow.fromWebContents(e.sender);
      const r = await dialog.showSaveDialog(win, { title: 'Save backup of your boards', defaultPath: path.join(backup.backupDir(app.getPath('documents')), backup.safeName(name)), filters: [{ name: 'Backup', extensions: ['json'] }] });
      if (r.canceled || !r.filePath) return null;
      fs.writeFileSync(r.filePath, text);
      return r.filePath;
    });
    // files made by a page (Folio's PDF and script): bytes in, a system Save dialog decides where they go
    ipcMain.handle('file:save', async (e, b64, name) => {
      if (!fromApp(e)) throw new Error('Not allowed.');
      const bytes = backup.decodeBase64(b64), f = backup.safeFile(name);
      const win = BrowserWindow.fromWebContents(e.sender);
      const r = await dialog.showSaveDialog(win, { title: 'Save', defaultPath: path.join(backup.exportDir(app.getPath('documents')), f.name), filters: [{ name: backup.FILE_TYPES[f.ext], extensions: [f.ext] }] });
      if (r.canceled || !r.filePath) return null;
      fs.writeFileSync(r.filePath, bytes);
      return r.filePath;
    });
    ipcMain.handle('backup:open', async (e) => {
      if (!fromApp(e)) throw new Error('Not allowed.');
      const win = BrowserWindow.fromWebContents(e.sender);
      const r = await dialog.showOpenDialog(win, { title: 'Choose a board backup', defaultPath: backup.backupDir(app.getPath('documents')), properties: ['openFile'], filters: [{ name: 'Backup', extensions: ['json'] }] });
      if (r.canceled || !r.filePaths.length) return null;
      return backup.readText(r.filePaths[0]);
    });
    protocol.handle('app', (req) => {
      const u = new URL(req.url);
      const pic = images.imagePath(imagesDir(), u.pathname);
      if (pic) return fs.existsSync(pic) ? net.fetch(pathToFileURL(pic).toString()) : new Response('Not found', { status: 404 });
      const file = resolveAppPath(ROOT, u.pathname);
      if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) return new Response('Not found', { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    });
    menu();
    createWindow();
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
