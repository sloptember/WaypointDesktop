# Waypoint Desktop

The [Waypoint](https://github.com/sloptember/WaypointWeb) web app (daily **Habits** and learning **Roadmaps**) as a Windows desktop app, plus **Atlas**, a board for pictures (on this PC it can add pictures straight from your computer), **Coffer**, for money in, money out and recurring items, and **Folio**, for writing scripts and storyboards, **Fuel**, for planning a day of eating on a timeline, **Hunt**, for following job applications, and **Plans**, for planning a year by quarter. The **Apps** button chooses which of them show in the menu. It opens in its own window, with no browser bar, and gets a Start menu and Desktop shortcut.

## Install (Windows)

1. Open the [latest release](../../releases/latest) and download **Waypoint-Setup-x.y.z.exe**.
2. Run it. You can choose the install folder. It adds a **Waypoint** shortcut to the Start menu and the Desktop.
3. Open **Waypoint**.

**"Windows protected your PC" (SmartScreen):** the installer is not code-signed, because a signing certificate costs money every year. Windows therefore warns about apps from a publisher it has not seen. Click **More info**, then **Run anyway**. The whole build is public in this repository (`.github/workflows/release.yml`), so you can see exactly what made the file.

## Where your data lives

Your habits, roadmaps and theme are saved on your PC in `%APPDATA%\Waypoint` (paste that into the File Explorer address bar). This is **separate** from the website: opening the site in a browser starts empty. To move data between them, use **Export backup** in Habits and **Backup** in Roadmaps in one place, and **Import** in the other.

- Pictures you add from your computer are **copied** into `%APPDATA%\Waypoint\images`, so they keep working if you move or delete the originals. A backup file holds your roadmaps' text and which picture each node uses, but **not** the picture files themselves: to move to a new PC, copy that `images` folder too.
- Uninstalling does **not** delete this folder.
- Back up now and then anyway. See the guide in the [web app's README](https://github.com/sloptember/WaypointWeb#6-your-data-where-it-lives-and-how-to-keep-it-safe).

## Using it

It is the same app as the website; the web app's README explains every screen. Desktop extras:

- **Atlas** (third tab): free canvases for pictures, like PureRef. Make as many boards as you like (**New board**, **Rename**, **Delete board**; the list at the left switches between them).
  - **Pictures:** drop them in, paste them (**Ctrl+V**) or use **Add images…**. Scroll to zoom, drag the background to pan, drag a picture to move it, drag the square corner handle to resize it, double-click it to add a caption. **Delete** removes the selected item, **F** fits everything.
  - **Notes** (**+ Note**): text cards you can place anywhere, with an optional colour. Double-click to edit.
  - **Pick several:** hold **Shift** and drag on empty space to draw a selection box (or click **Select** and drag; click it again to pan). **Shift+click** adds or removes one item. Drag any picked item and they all move together.
  - **Compact:** packs the picked items (two or more), or every picture when fewer are picked, as tightly as possible with no overlaps and no size changes. **Ctrl+Z** puts them back.
  - **Frames** (**+ Frame**): a titled box to group pictures. Drag it by its title and everything inside moves with it; the corner handle resizes it; pick one of the eight colours.
  - **Connections:** select any picture, note or frame and drag its round handle onto another one to draw a line with an arrowhead. Double-click the line to give it a label; click it to switch the arrowhead or delete it.
  - **Backup / Import** (right end of the toolbar): **Backup** saves every board as one `.json` file (a Save dialog that starts in *Documents\Waypoint backups*); **Import** adds the boards from such a file next to yours and replaces nothing. Like the other backups it holds the boards and which pictures they use, but not the picture files: copy the `images` folder to move those.
  - **Deleting a board** (or removing a picture, or **Clear board**) also deletes the saved copy of a picture from `images` - but only when nothing else uses it: not another board and not a roadmap node. A picture that is still used elsewhere is kept.
- **Coffer** (fourth tab): sheets of money in and money out, with recurring items that repeat every N weeks, months or years, totals and graphs. On this PC **Backup** and **Import** use the Save and Open windows (starting in Documents\Waypoint backups), like Atlas.
- **Folio** (fifth tab): script writing (screenplay, audio drama, two-column A/V), beat board, storyboard panels with a sketch pad, characters and locations, script stats, saved versions and guided starters. **Export PDF** (script, storyboard, beat board and outline, or the full package) opens a Save window that starts in *Documents\Waypoint exports*; Fountain and text exports use the same window. Backups go to *Documents\Waypoint backups* like the other apps.
- **Fuel** (sixth tab): put meals on a timeline and see energy, carbs, protein and micros for each and for the whole day. On this PC **Export** and **Import** use the Save and Open windows, like the other apps.
- **Hunt** (seventh tab) and **Plans** (eighth tab): job-application tickets with a funnel and map, and a year and quarter planner. Their Export and Import use the Save and Open windows, like the other apps.
- **Pictures on roadmap nodes and tasks**: besides an image link, **Choose from this computer…** copies a picture in. (The website only takes links.)
- **Ctrl +** / **Ctrl -** / **Ctrl 0** zoom, **F11** full screen. The menu is hidden until you press **Alt**.
- The window remembers its size and position.
- Only one copy runs; opening it again brings the existing window forward.
- Links to other websites open in your normal browser.

## How this repo works

This repository is only the wrapper. It does **not** contain a copy of the web app. `webapp.json` names the exact `WaypointWeb` commit to bundle, and the build fetches that:

| File | What it does |
|---|---|
| `src/main.js` | The Electron window. Serves the web app from `app://waypoint` so it behaves like a website, keeps links inside the app, remembers the window. |
| `src/backup.js` | Safe names and folders for the Save windows (backups and Folio exports). |
| `src/paths.js` | Decides which file a request may read; anything outside the app folder is refused. |
| `scripts/prepare.js` | Copies the web app into `app/` (leaving out tests, docs and tools). |
| `webapp.json` | Which web app version is bundled. |
| `build/icon.b64`, `scripts/icon.js` | The icon, kept as text so the repo has no binary files; the script turns it into the `.png` and `.ico` files at build time. |
| `.github/workflows/release.yml` | Builds the installer on Windows and attaches it to a release. |
| `tests/` | `paths`, `prepare`, `icon`, `images`, `board` and `backup` tests (`npm test`), and `smoke.js` that opens the real app. |

### Ship a newer web app

1. In `WaypointWeb`, make and test the change.
2. Put that commit's full hash in `webapp.json` (`ref`) and raise `version` in `package.json`.
3. Publish a release with a new tag (for example `v1.2.0`). The workflow builds and attaches the installer.

### Build it on your own computer

```
git clone https://github.com/sloptember/WaypointWeb ../WaypointWeb    # the web app, next to this folder
npm install
npm start          # copies the web app into app/ and opens it
npm run dist       # builds dist/Waypoint-Setup-x.y.z.exe (needs Windows, or Linux with wine)
npm test
```

## Credits and licence

Waypoint combines the Habit Tracker by **Qasim Tariq** and the Roadmaps app by **Abdul Rauf**, with the help of **Claude** (Anthropic). Free to use under the MIT licence (see `LICENSE`).
