'use strict';
/* The rules of the Reference board, kept apart from the screen code so they can be tested on their own (tests/board.test.js).
   A saved board is plain data:
     { id, name, view: {x, y, z}, items: [...], links: [...], nextId, nextZ }
   An item is a picture ('img'), a note card ('note') or a group frame ('frame'); all have a box (x, y, w, h) on the canvas.
   A link joins two items. Several boards live in one saved object: { v: 2, cur, boards: [...] }. */
(function (root) {
  const NAME = /^[a-f0-9]{24}\.(png|jpg|gif|webp|bmp)$/;
  const COLORS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'];   // the same eight as the roadmap labels
  const MIN_Z = 0.05, MAX_Z = 8, START = 320;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const num = (v, d) => (Number.isFinite(v) ? v : d);
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const color = (v) => (COLORS.includes(v) ? v : '');

  function blank(id, name) { return { id, name: name || 'Untitled', view: { x: 0, y: 0, z: 1 }, items: [], links: [], nextId: 1, nextZ: 1 }; }

  /** Checks one saved board and returns a safe copy. Anything unreadable is dropped rather than trusted. */
  function cleanBoard(raw, id, fallbackName) {
    const out = blank(id, str(raw && raw.name, 60).trim() || fallbackName || 'Untitled');
    if (!raw || typeof raw !== 'object') return out;
    if (raw.view && typeof raw.view === 'object') out.view = { x: num(raw.view.x, 0), y: num(raw.view.y, 0), z: clamp(num(raw.view.z, 1), MIN_Z, MAX_Z) };
    const seen = new Set();
    for (const it of Array.isArray(raw.items) ? raw.items : []) {
      if (!it || typeof it !== 'object') continue;
      const k = it.k === 'note' || it.k === 'frame' ? it.k : 'img';          // boards from version 1.1 have no "k": all pictures
      if (k === 'img' && !(typeof it.img === 'string' && NAME.test(it.img))) continue;
      let iid = Number.isInteger(it.id) && it.id > 0 && !seen.has(it.id) ? it.id : 0;
      if (!iid) { iid = 1; while (seen.has(iid)) iid++; }
      seen.add(iid);
      const w = clamp(num(it.w, k === 'img' ? START : k === 'note' ? 220 : 480), 8, 20000), h = clamp(num(it.h, k === 'img' ? START : k === 'note' ? 120 : 320), 8, 20000);
      const o = { id: iid, k, x: num(it.x, 0), y: num(it.y, 0), w, h, z: Number.isInteger(it.z) && it.z > 0 ? it.z : 0 };
      if (k === 'img') { o.img = it.img; o.cap = str(it.cap, 200); }
      if (k === 'note') { o.text = str(it.text, 5000); o.c = color(it.c); }
      if (k === 'frame') { o.title = str(it.title, 120); o.c = color(it.c); }
      out.items.push(o);
    }
    out.items.sort((a, b) => a.z - b.z || a.id - b.id);
    out.items.forEach((it, i) => { it.z = i + 1; });
    out.nextZ = out.items.length + 1;
    out.nextId = out.items.reduce((m, it) => Math.max(m, it.id), 0) + 1;
    const have = new Set(out.items.map((i) => i.id)), pairs = new Set();
    for (const l of Array.isArray(raw.links) ? raw.links : []) {
      if (!l || !have.has(l.a) || !have.has(l.b) || l.a === l.b) continue;
      const key = Math.min(l.a, l.b) + '-' + Math.max(l.a, l.b);
      if (pairs.has(key)) continue;                                           // one line between two items
      pairs.add(key);
      out.links.push({ id: out.links.reduce((m, x) => Math.max(m, x.id), 0) + 1, a: l.a, b: l.b, label: str(l.label, 120), arrow: l.arrow !== false });
    }
    return out;
  }

  /** Reads what was saved. `raw` is the new format (many boards); `legacy` is the version 1.1 format (one board), used once
      so nobody loses their board when updating. Nothing saved at all means no boards: the person names the first one. */
  function load(raw, legacy) {
    let d = null;
    try { d = JSON.parse(raw); } catch (e) { /* nothing saved yet */ }
    if (d && Array.isArray(d.boards)) {
      const boards = [], ids = new Set();
      for (const b of d.boards.slice(0, 200)) {
        let id = Number.isInteger(b && b.id) && b.id > 0 && !ids.has(b.id) ? b.id : 0;
        if (!id) { id = 1; while (ids.has(id)) id++; }
        ids.add(id);
        boards.push(cleanBoard(b, id, 'Untitled'));
      }
      const cur = ids.has(d.cur) ? d.cur : boards.length ? boards[0].id : null;
      return { v: 2, cur, boards, nextBoard: boards.reduce((m, b) => Math.max(m, b.id), 0) + 1 };
    }
    let old = null;
    try { old = JSON.parse(legacy); } catch (e) { /* none */ }
    if (!old || typeof old !== 'object') return { v: 2, cur: null, boards: [], nextBoard: 1 };
    return { v: 2, cur: 1, boards: [cleanBoard({ ...old, name: 'My board' }, 1, 'My board')], nextBoard: 2 };
  }

  function serialize(data) {
    return JSON.stringify({
      v: 2, cur: data.cur,
      boards: data.boards.map((b) => ({ id: b.id, name: b.name, view: b.view, items: b.items.map(({ id, k, img, cap, text, title, c, x, y, w, h, z }) => ({ id, k, img, cap, text, title, c, x, y, w, h, z })), links: b.links })),
    });
  }

  /** Every picture name that appears in `text` (the saved roadmaps, for instance: nodes keep "local:<name>"). */
  function namesIn(text) {
    const out = new Set();
    const re = /[a-f0-9]{24}\.(?:png|jpg|gif|webp|bmp)/g;
    let m;
    while ((m = re.exec(String(text || '')))) out.add(m[0]);
    return out;
  }

  /** Of the `candidates`, the picture files nothing uses any more: not on any of `boards`, not in the roadmaps text.
      Call it AFTER the board change, with the boards that remain. Pictures are stored once per content, so the same file
      may be on two boards or on a roadmap node; those must stay. */
  function orphans(candidates, boards, roadmapsText) {
    const used = namesIn(roadmapsText);
    for (const b of boards) for (const it of b.items) if (it.img) used.add(it.img);
    return [...new Set(candidates)].filter((n) => NAME.test(n) && !used.has(n));
  }

  /** Where the line between two boxes starts and ends: from each box's edge, along the line between their centres. */
  function clip(r, tx, ty) {
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2, dx = tx - cx, dy = ty - cy;
    if (!dx && !dy) return { x: cx, y: cy };
    const s = Math.min(dx ? r.w / 2 / Math.abs(dx) : Infinity, dy ? r.h / 2 / Math.abs(dy) : Infinity);
    return { x: cx + dx * s, y: cy + dy * s };
  }
  function linkEnds(a, b) {
    return { p: clip(a, b.x + b.w / 2, b.y + b.h / 2), q: clip(b, a.x + a.w / 2, a.y + a.h / 2) };
  }

  /** The items that travel with a frame when it is moved: those whose centre is inside it (other frames only if smaller). */
  function members(frame, items) {
    return items.filter((it) => {
      if (it === frame || it.id === frame.id) return false;
      if (it.k === 'frame' && it.w * it.h >= frame.w * frame.h) return false;
      const cx = it.x + it.w / 2, cy = it.y + it.h / 2;
      return cx >= frame.x && cx <= frame.x + frame.w && cy >= frame.y && cy <= frame.y + frame.h;
    });
  }

  const api = { NAME, COLORS, MIN_Z, MAX_Z, START, clamp, blank, cleanBoard, load, serialize, namesIn, orphans, clip, linkEnds, members };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ReferenceBoard = api;
})(typeof window !== 'undefined' ? window : globalThis);
