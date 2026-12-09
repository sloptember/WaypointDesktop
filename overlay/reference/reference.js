'use strict';
/* Reference boards (desktop app only): free canvases for pictures from this computer, in the spirit of PureRef.
   You can have many boards. On a board: pictures (with captions), note cards, titled frames that group things, and lines
   that connect any two of them. Pictures are copied into the app's own folder by the desktop bridge
   (window.top.waypointDesktop); the boards themselves (where everything sits, zoom and pan) are saved in this page's own
   storage. The rules that need testing live in board.js. */
(function () {
  const B = window.ReferenceBoard;
  const db = window.Store.app('reference');
  const KEY = 'boards', LEGACY = 'data';       // 'data' is the single board of version 1.1; it is read once and moved into a board called "My board"

  const $ = (id) => document.getElementById(id);
  const view = $('view'), world = $('world'), svg = $('links'), empty = $('empty'), msgEl = $('msg'), zoomEl = $('zoom'), editor = $('editor');
  const removeBtn = $('remove'), clearBtn = $('clear'), delBoardBtn = $('deleteBoard'), selBox = $('sel'), swBox = $('swatches'), arrowBtn = $('arrow'), boardSel = $('boards');
  const D = () => { try { return (window.top && window.top.waypointDesktop) || null; } catch (e) { return null; } };
  const src = (name) => new URL('/_user/images/' + name, location.href).href;
  const clamp = B.clamp;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ----------------------------------------------------------------- data
  let data = B.load(db.get(KEY), db.get(LEGACY));
  const none = () => data.boards.length === 0;
  // the board on screen; with no boards at all it is an empty stand-in that is never saved and cannot be added to
  let state = data.boards.find((b) => b.id === data.cur) || B.blank(0, '');
  let timer = 0;
  const save = () => { clearTimeout(timer); timer = setTimeout(flush, 300); };
  function flush() {
    clearTimeout(timer);
    try { data.cur = none() ? null : state.id; db.set(KEY, B.serialize(data)); }
    catch (e) { say("Couldn't save the boards: " + e.message, true); }
  }
  window.addEventListener('pagehide', flush);
  let say = (t, err) => { msgEl.textContent = t || ''; msgEl.className = 'dim' + (err ? ' err' : ''); if (t) { clearTimeout(say.t); say.t = setTimeout(() => (msgEl.textContent = ''), err ? 6000 : 3500); } };

  // --------------------------------------------------------------- drawing
  const els = new Map();
  let selected = null, selLink = null;
  const byId = (id) => state.items.find((i) => i.id === id);

  function applyView() {
    const v = state.view;
    world.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.z})`;
    world.style.setProperty('--z', v.z);
    const g = 24 * v.z;
    view.style.backgroundSize = `${g}px ${g}px`;
    view.style.backgroundPosition = `${v.x}px ${v.y}px`;
    zoomEl.textContent = Math.round(v.z * 100) + '%';
    drawLinks();
  }
  const zOf = (it) => (it.k === 'frame' ? it.z : 1000000 + it.z);
  function build(it) {
    const e = document.createElement('div');
    e.className = 'item ' + it.k; e.dataset.id = it.id;
    if (it.k === 'img') { const i = document.createElement('img'); i.alt = ''; i.draggable = false; i.decoding = 'async'; i.src = src(it.img); const c = document.createElement('div'); c.className = 'cap'; e.append(i, c); }
    else if (it.k === 'note') { const t = document.createElement('div'); t.className = 'txt'; e.append(t); }
    else { const t = document.createElement('div'); t.className = 'ftitle'; e.append(t); }
    for (const k of ['lk', 'rs']) { const h = document.createElement('i'); h.className = 'hnd ' + k; h.dataset.h = k; e.append(h); }
    world.append(e); els.set(it.id, e);
    return e;
  }
  function place(it) {
    const e = els.get(it.id) || build(it);
    e.style.left = it.x + 'px'; e.style.top = it.y + 'px'; e.style.width = it.w + 'px'; e.style.height = it.h + 'px'; e.style.zIndex = zOf(it);
    e.classList.toggle('sel', it.id === selected);
    if (it.c) e.dataset.c = it.c; else delete e.dataset.c;
    if (it.k === 'img') e.querySelector('.cap').textContent = it.cap || '';
    else if (it.k === 'note') e.querySelector('.txt').textContent = it.text || '';
    else { const t = e.querySelector('.ftitle'); t.textContent = it.title || 'Untitled frame'; t.classList.toggle('ph', !it.title); }
  }
  function drawLinks() {
    const z = state.view.z, ah = 13 / z;
    let h = '';
    for (const l of state.links) {
      const a = byId(l.a), b = byId(l.b);
      if (!a || !b) continue;
      const { p, q } = B.linkEnds(a, b);
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      if (len < 1) continue;
      const ux = (q.x - p.x) / len, uy = (q.y - p.y) / len, arrow = l.arrow && len > ah * 1.5;
      const ex = arrow ? q.x - ux * ah * 0.8 : q.x, ey = arrow ? q.y - uy * ah * 0.8 : q.y;     // the line stops at the arrowhead
      const d = `M${p.x} ${p.y}L${ex} ${ey}`;
      let head = '';
      if (arrow) head = `<path class="ah" d="M${q.x} ${q.y}L${q.x - ux * ah + uy * ah * 0.42} ${q.y - uy * ah - ux * ah * 0.42}L${q.x - ux * ah - uy * ah * 0.42} ${q.y - uy * ah + ux * ah * 0.42}Z"/>`;
      const label = l.label ? `<text x="${(p.x + q.x) / 2}" y="${(p.y + q.y) / 2 - 7 / z}">${esc(l.label)}</text>` : '';
      h += `<g class="lk${l.id === selLink ? ' sel' : ''}" data-link="${l.id}"><path class="hit" d="${d}"/><path class="ln" d="${d}"/>${head}${label}</g>`;
    }
    svg.innerHTML = h;
  }
  function render() {
    const alive = new Set(state.items.map((i) => i.id));
    for (const [id, e] of els) if (!alive.has(id)) { e.remove(); els.delete(id); }
    state.items.forEach(place);
    empty.hidden = none() || state.items.length > 0;
    $('noBoards').hidden = !none();
    for (const id of ['add', 'addNote', 'addFrame', 'fit', 'reset', 'renameBoard', 'deleteBoard', 'clear']) $(id).disabled = none();
    removeBtn.disabled = none() || (selected == null && selLink == null);
    const it = selected != null ? byId(selected) : null, lk = selLink != null ? state.links.find((l) => l.id === selLink) : null;
    const colourable = !!it && it.k !== 'img';
    selBox.hidden = !(colourable || lk);
    swBox.hidden = !colourable;
    arrowBtn.hidden = !lk;
    if (colourable) for (const b of swBox.children) b.classList.toggle('on', (b.dataset.c || '') === (it.c || ''));
    applyView();
  }
  const select = (id) => {
    selected = id; selLink = null;
    if (id != null) { const it = byId(id); if (it) it.z = state.nextZ++; }
    render();
  };
  const selectLink = (id) => { selected = null; selLink = id; render(); };
  const deselect = () => { if (selected != null || selLink != null) { selected = null; selLink = null; render(); } };

  // colour swatches (for notes and frames): none + the eight
  for (const c of [''].concat(B.COLORS)) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sw' + (c ? '' : ' none'); b.title = c ? c[0].toUpperCase() + c.slice(1) : 'No colour'; b.dataset.c = c;
    b.addEventListener('click', () => { const it = byId(selected); if (!it || it.k === 'img') return; it.c = c; render(); save(); });
    swBox.append(b);
  }

  // ------------------------------------------------------------ coordinates
  const toWorld = (cx, cy) => { const r = view.getBoundingClientRect(), v = state.view; return { x: (cx - r.left - v.x) / v.z, y: (cy - r.top - v.y) / v.z }; };
  const toScreen = (wx, wy) => { const v = state.view; return { x: v.x + wx * v.z, y: v.y + wy * v.z }; };
  const centre = () => { const r = view.getBoundingClientRect(); return toWorld(r.left + r.width / 2, r.top + r.height / 2); };
  /** The item under a point of the board: pictures and notes first (newest on top), frames last. */
  function hitItem(wx, wy, exceptId) {
    const hit = (i) => i.id !== exceptId && wx >= i.x && wx <= i.x + i.w && wy >= i.y && wy <= i.y + i.h;
    const top = state.items.filter((i) => i.k !== 'frame' && hit(i)).sort((a, b) => b.z - a.z)[0];
    return top || state.items.filter((i) => i.k === 'frame' && hit(i)).sort((a, b) => b.z - a.z)[0] || null;
  }

  // ----------------------------------------------------------- text editing
  let editing = null;
  /** One small box for every kind of text: a caption, a note, a frame title, a line label, a board name. */
  function openEditor(rect, value, multiline, done) {
    closeEditor(true);
    editor.hidden = false;
    editor.style.left = rect.x + 'px'; editor.style.top = rect.y + 'px'; editor.style.width = Math.max(120, rect.w) + 'px'; editor.style.height = Math.max(32, rect.h) + 'px';
    editor.style.fontSize = clamp(14 * (rect.scale || 1), 12, 28) + 'px';
    editor.value = value || '';
    editing = { done, multiline };
    editor.focus(); editor.select();
  }
  function closeEditor(commit) {
    if (!editing) return;
    const e = editing; editing = null;
    editor.hidden = true; editor.placeholder = '';
    if (commit) e.done(editor.value);
    view.focus({ preventScroll: true });
  }
  editor.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); closeEditor(false); }
    else if (e.key === 'Enter' && (!editing || !editing.multiline || e.ctrlKey)) { e.preventDefault(); closeEditor(true); }
  });
  editor.addEventListener('blur', () => closeEditor(true));
  editor.addEventListener('pointerdown', (e) => e.stopPropagation());

  const vrect = (wx, wy, w, h) => { const s = toScreen(wx, wy), z = state.view.z; return { x: s.x, y: s.y, w: w * z, h: h * z, scale: z }; };
  function editItem(it) {
    if (it.k === 'img') openEditor(vrect(it.x, it.y + it.h, it.w, 26), it.cap, false, (v) => { it.cap = v.trim().slice(0, 200); render(); save(); });
    else if (it.k === 'note') openEditor(vrect(it.x, it.y, it.w, it.h), it.text, true, (v) => { it.text = v.slice(0, 5000); render(); save(); });
    else openEditor(vrect(it.x, it.y, it.w, 30), it.title, false, (v) => { it.title = v.trim().slice(0, 120); render(); save(); });
  }
  function editLink(l) {
    const a = byId(l.a), b = byId(l.b);
    if (!a || !b) return;
    const { p, q } = B.linkEnds(a, b), s = toScreen((p.x + q.x) / 2, (p.y + q.y) / 2);
    openEditor({ x: s.x - 100, y: s.y - 16, w: 200, h: 32, scale: 1 }, l.label, false, (v) => { l.label = v.trim().slice(0, 120); drawLinks(); save(); });
  }

  // ----------------------------------------------------------- adding things
  function size(name) {
    return new Promise((res) => {
      const i = new Image();
      i.onload = () => res({ w: i.naturalWidth || B.START, h: i.naturalHeight || B.START });
      i.onerror = () => res(null);
      i.src = src(name);
    });
  }
  const add = (o) => { const it = { id: state.nextId++, z: state.nextZ++, ...o }; state.items.push(it); return it; };
  /** Puts stored pictures on the board, in a tidy row (several rows if there are many), centred on `at`. */
  async function put(names, at) {
    if (none()) return say('Create a board first.', true);
    const sized = [];
    for (const n of names) { const s = await size(n); if (s) sized.push({ n, ...s }); }
    if (!sized.length) return say("Those pictures couldn't be shown.", true);
    const per = Math.min(sized.length, 4), gap = 24, S = B.START;
    let last = null;
    sized.forEach((p, i) => {
      const k = Math.min(1, S / Math.max(p.w, p.h)), w = Math.round(p.w * k), h = Math.round(p.h * k);
      const col = i % per, row = Math.floor(i / per);
      last = add({ k: 'img', img: p.n, cap: '', x: Math.round(at.x - (per * (S + gap)) / 2 + col * (S + gap) + (S - w) / 2), y: Math.round(at.y - S / 2 + row * (S + gap) + (S - h) / 2), w, h });
    });
    selected = last.id; selLink = null;
    render(); save();
    say(sized.length === 1 ? 'Added 1 picture' : `Added ${sized.length} pictures`);
  }
  async function addFiles(files, at) {
    if (none()) return say('Create a board first, then add pictures to it.', true);
    const d = D();
    if (!d) return say('Adding pictures only works in the Waypoint desktop app.', true);
    const names = [];
    let bad = 0;
    for (const f of files) {
      if (!/^image\//.test(f.type)) { bad++; continue; }
      try { names.push(await d.addImage(await f.arrayBuffer())); } catch (e) { bad++; }
    }
    if (names.length) await put(names, at);
    if (bad) say(`${bad} file${bad > 1 ? 's' : ''} could not be added (pictures only: PNG, JPEG, GIF, WebP, BMP; up to 25 MB).`, true);
  }
  function addNote(at, text) {
    if (none()) return null;
    const it = add({ k: 'note', text: text || '', c: '', x: Math.round(at.x - 110), y: Math.round(at.y - 60), w: 220, h: 120 });
    select(it.id); save();
    return it;
  }
  function addFrame(at, title) {
    if (none()) return null;
    const it = add({ k: 'frame', title: title || '', c: '', x: Math.round(at.x - 240), y: Math.round(at.y - 160), w: 480, h: 320 });
    select(it.id); save();
    return it;
  }
  function connect(aId, bId) {
    if (aId === bId || !byId(aId) || !byId(bId)) return null;
    const had = state.links.find((l) => (l.a === aId && l.b === bId) || (l.a === bId && l.b === aId));
    if (had) { say('Those two are already connected.'); return had; }
    const l = { id: state.links.reduce((m, x) => Math.max(m, x.id), 0) + 1, a: aId, b: bId, label: '', arrow: true };
    state.links.push(l); save();
    return l;
  }

  $('add').addEventListener('click', async () => {
    const d = D();
    if (!d) return say('Adding pictures only works in the Waypoint desktop app.', true);
    try { const names = await d.pickImages(50); if (names && names.length) await put(names, centre()); } catch (e) { say("Couldn't add those pictures.", true); }
  });
  $('addNote').addEventListener('click', () => { const it = addNote(centre()); if (it) editItem(it); });
  $('addFrame').addEventListener('click', () => { const it = addFrame(centre()); if (it) editItem(it); });
  arrowBtn.addEventListener('click', () => { const l = state.links.find((x) => x.id === selLink); if (l) { l.arrow = !l.arrow; drawLinks(); save(); } });

  view.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); view.classList.add('drop'); } });
  view.addEventListener('dragleave', (e) => { if (e.target === view) view.classList.remove('drop'); });
  view.addEventListener('drop', (e) => { e.preventDefault(); view.classList.remove('drop'); addFiles([...e.dataTransfer.files], toWorld(e.clientX, e.clientY)); });
  document.addEventListener('paste', (e) => {
    if (editing) return;
    const files = [...(e.clipboardData ? e.clipboardData.items : [])].filter((i) => i.kind === 'file' && /^image\//.test(i.type)).map((i) => i.getAsFile()).filter(Boolean);
    if (files.length) { e.preventDefault(); addFiles(files, centre()); }
  });

  // ------------------------------------------- moving, resizing, linking, panning
  let drag = null, lastDown = { t: 0, key: '', x: 0, y: 0 };
  view.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    closeEditor(true);
    view.focus({ preventScroll: true });
    const t = e.target.closest ? e.target : null;
    const hnd = t && t.closest('.hnd'), itEl = t && t.closest('.item'), lkEl = t && t.closest('.lk');
    const it = itEl && e.button === 0 ? byId(Number(itEl.dataset.id)) : null;
    // a double click, recognised here (not from the browser's own event) because pointerdown is cancelled below
    const key = it ? 'i' + it.id : lkEl ? 'l' + lkEl.dataset.link : '';
    const now = Date.now(), twice = key && lastDown.key === key && now - lastDown.t < 400 && Math.hypot(e.clientX - lastDown.x, e.clientY - lastDown.y) < 6;
    lastDown = { t: twice ? 0 : now, key, x: e.clientX, y: e.clientY };
    if (twice && e.button === 0 && !hnd) {
      e.preventDefault();
      if (it) { select(it.id); editItem(it); } else { const l = state.links.find((x) => x.id === Number(lkEl.dataset.link)); if (l) editLink(l); }
      return;
    }
    if (hnd && it) {
      if (selected !== it.id) select(it.id);
      if (hnd.dataset.h === 'rs') drag = { kind: 'resize', it, sx: e.clientX, sy: e.clientY, ow: it.w, oh: it.h };
      else { drag = { kind: 'link', it, tx: it.x + it.w, ty: it.y + it.h / 2 }; view.classList.add('linking'); }
    } else if (it) {
      select(it.id);
      const kids = it.k === 'frame' ? B.members(it, state.items).map((m) => ({ m, ox: m.x, oy: m.y })) : [];
      drag = { kind: 'item', it, sx: e.clientX, sy: e.clientY, ox: it.x, oy: it.y, kids };
    } else if (lkEl && e.button === 0) {
      selectLink(Number(lkEl.dataset.link));
      drag = null;
      e.preventDefault();
      return;
    } else {
      drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, ox: state.view.x, oy: state.view.y, moved: false };
      view.classList.add('panning');
    }
    try { view.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone: the drag still works without capture */ }
    e.preventDefault();
  });
  const tmpLine = (it, x, y) => {
    const s = B.clip(it, x, y);
    drawLinks();
    svg.insertAdjacentHTML('beforeend', `<path class="tmp" d="M${s.x} ${s.y}L${x} ${y}"/>`);
  };
  view.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy, z = state.view.z;
    if (drag.kind === 'item') {
      drag.it.x = Math.round(drag.ox + dx / z); drag.it.y = Math.round(drag.oy + dy / z); place(drag.it);
      for (const k of drag.kids) { k.m.x = k.ox + (drag.it.x - drag.ox); k.m.y = k.oy + (drag.it.y - drag.oy); place(k.m); }
      drawLinks();
    } else if (drag.kind === 'resize') {
      const it = drag.it;
      if (it.k === 'img') { it.w = clamp(Math.round(drag.ow + dx / z), 24, 20000); it.h = Math.max(8, Math.round(it.w * drag.oh / drag.ow)); }
      else { it.w = clamp(Math.round(drag.ow + dx / z), it.k === 'frame' ? 120 : 60, 20000); it.h = clamp(Math.round(drag.oh + dy / z), it.k === 'frame' ? 80 : 40, 20000); }
      place(it); drawLinks();
    } else if (drag.kind === 'link') {
      const p = toWorld(e.clientX, e.clientY);
      tmpLine(drag.it, p.x, p.y);
    } else { if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; state.view.x = drag.ox + dx; state.view.y = drag.oy + dy; applyView(); }
  });
  const end = (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    view.classList.remove('panning', 'linking');
    if (d.kind === 'link') {
      const p = toWorld(e.clientX, e.clientY), other = hitItem(p.x, p.y, d.it.id);
      if (other) { const l = connect(d.it.id, other.id); if (l) { selectLink(l.id); return; } }
      drawLinks();
    } else if (d.kind === 'pan' && !d.moved) deselect();
    save();
  };
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', end);

  function zoomAt(cx, cy, factor) {
    const r = view.getBoundingClientRect(), v = state.view, z = clamp(v.z * factor, B.MIN_Z, B.MAX_Z), k = z / v.z;
    const px = cx - r.left, py = cy - r.top;
    v.x = px - (px - v.x) * k; v.y = py - (py - v.y) * k; v.z = z;
    applyView(); save();
  }
  view.addEventListener('wheel', (e) => { e.preventDefault(); closeEditor(true); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))); }, { passive: false });

  function fit() {
    if (!state.items.length) { state.view = { x: view.clientWidth / 2, y: view.clientHeight / 2, z: 1 }; applyView(); save(); return; }
    const x0 = Math.min(...state.items.map((i) => i.x)), y0 = Math.min(...state.items.map((i) => i.y));
    const x1 = Math.max(...state.items.map((i) => i.x + i.w)), y1 = Math.max(...state.items.map((i) => i.y + i.h + (i.k === 'img' && i.cap ? 30 : 0)));
    const pad = 40, z = clamp(Math.min((view.clientWidth - pad * 2) / (x1 - x0), (view.clientHeight - pad * 2) / (y1 - y0)), B.MIN_Z, 1.5);
    state.view = { z, x: (view.clientWidth - (x1 - x0) * z) / 2 - x0 * z, y: (view.clientHeight - (y1 - y0) * z) / 2 - y0 * z };
    applyView(); save();
  }
  $('fit').addEventListener('click', fit);
  $('reset').addEventListener('click', () => { const r = view.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / state.view.z); });

  // ------------------------------------------------- removing, and picture files
  const roadmapsText = () => {
    try { if (!window.Store.available()) return null; const t = window.Store.peek('roadmaps').get('data'); return t == null ? '' : t; } catch (e) { return null; }
  };
  /** Deletes the stored copies of these pictures if nothing else uses them: not another board, not a roadmap node.
      If the roadmaps can't be read, nothing is deleted (better a leftover file than a broken picture). Returns how many files went. */
  async function release(names) {
    const d = D(), text = roadmapsText();
    if (!d || !d.removeImages || text == null) return 0;
    const gone = B.orphans(names, data.boards, text);
    if (!gone.length) return 0;
    try { return await d.removeImages(gone); } catch (e) { return 0; }
  }
  const files = (n) => (n ? ` and ${n} picture file${n > 1 ? 's' : ''}` : '');
  async function removeSelected() {
    if (selLink != null) { state.links = state.links.filter((l) => l.id !== selLink); selLink = null; render(); save(); return; }
    if (selected == null) return;
    const it = byId(selected);
    state.items = state.items.filter((i) => i.id !== selected);
    state.links = state.links.filter((l) => l.a !== selected && l.b !== selected);
    selected = null; render(); save();
    if (it && it.img) { const n = await release([it.img]); if (n) say('Removed the picture and its saved copy'); }
    else if (it && it.k === 'frame') say('Frame removed; what was inside stays on the board');
  }
  removeBtn.addEventListener('click', removeSelected);

  function arm(btn, label, ask, action) {
    if (btn._t) { clearTimeout(btn._t); btn._t = 0; btn.textContent = label; action(); return; }
    btn.textContent = ask;
    btn._t = setTimeout(() => { btn._t = 0; btn.textContent = label; }, 3500);
  }
  clearBtn.addEventListener('click', () => {
    if (!state.items.length) return;
    arm(clearBtn, 'Clear board', 'Click again to clear', async () => {
      const names = state.items.filter((i) => i.img).map((i) => i.img);
      state.items = []; state.links = []; selected = selLink = null; render(); save();
      const n = await release(names);
      say(n ? `Cleared the board and deleted ${n} picture file${n > 1 ? 's' : ''}` : 'Cleared the board');
    });
  });

  // ---------------------------------------------------------------- boards
  function renderBoards() {
    boardSel.innerHTML = none() ? '<option value="">No boards</option>' : data.boards.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('');
    boardSel.disabled = none();
    if (!none()) boardSel.value = String(state.id);
  }
  function showBoard(b) {
    closeEditor(false); flush();
    for (const e of els.values()) e.remove();
    els.clear(); selected = selLink = null; drag = null;
    state = b; data.cur = b.id;
    if (!b.items.length && b.view.x === 0 && b.view.y === 0) b.view = { x: view.clientWidth / 2 || 400, y: view.clientHeight / 2 || 250, z: 1 };
    renderBoards(); render(); flush();
  }
  /** Makes a board with the given name (a board always has a name the person chose; an empty name makes nothing). */
  function newBoard(name) {
    name = String(name || '').trim().slice(0, 60);
    if (!name) return null;
    const b = B.blank(data.nextBoard++, name);
    data.boards.push(b); showBoard(b);
    return b;
  }
  /** Asks for the name in a small box at the top of the board; Enter creates it, Esc or an empty name cancels. */
  function askNewBoard() {
    editor.placeholder = 'Name your board, then press Enter';
    openEditor({ x: 14, y: 14, w: 300, h: 34, scale: 1.1 }, '', false, (v) => {
      editor.placeholder = '';
      const b = newBoard(v);
      if (b) say(`Created “${b.name}”`);
    });
  }
  boardSel.addEventListener('change', () => { const b = data.boards.find((x) => x.id === Number(boardSel.value)); if (b && b !== state) showBoard(b); });
  $('newBoard').addEventListener('click', askNewBoard);
  $('createFirst').addEventListener('click', askNewBoard);
  $('renameBoard').addEventListener('click', () => {
    if (none()) return;
    openEditor({ x: 14, y: 14, w: 280, h: 34, scale: 1.1 }, state.name, false, (v) => { state.name = v.trim().slice(0, 60) || state.name; renderBoards(); save(); });
  });
  /** Deletes a board and, for pictures only it used, their saved copies. Returns how many files were deleted. */
  async function deleteBoard(id) {
    const b = data.boards.find((x) => x.id === id);
    if (!b) return 0;
    const names = b.items.filter((i) => i.img).map((i) => i.img);
    data.boards = data.boards.filter((x) => x !== b);
    if (state === b) {
      if (data.boards.length) showBoard(data.boards[0]);
      else { closeEditor(false); for (const e of els.values()) e.remove(); els.clear(); selected = selLink = null; drag = null; state = B.blank(0, ''); data.cur = null; renderBoards(); render(); }
    } else renderBoards();
    flush();
    return release(names);
  }
  delBoardBtn.addEventListener('click', () => {
    if (none()) return;
    arm(delBoardBtn, 'Delete board', 'Click again to delete', async () => {
      const name = state.name, n = await deleteBoard(state.id);
      say(`Deleted “${name}”${files(n)}`);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSelected(); }
    else if (e.key === 'Escape') deselect();
    else if (e.key === 'f' || e.key === 'F') fit();
    else if (e.key === '0') $('reset').click();
  });

  window.addEventListener('resize', applyView);
  window.Theme.watch(() => window.Theme.apply({ accent: false }));
  if (!state.items.length && state.view.x === 0 && state.view.y === 0) state.view = { x: view.clientWidth / 2 || 400, y: view.clientHeight / 2 || 250, z: 1 };
  renderBoards(); render();
  if (!db.get(KEY) && !none()) flush();       // first run after updating from 1.1: write the new format right away
  // handles for the automatic checks (tests/smoke.js)
  window.__reference = { state: () => state, data: () => data, put, fit, addNote, addFrame, connect, newBoard, deleteBoard, showBoard, release, select };
})();
