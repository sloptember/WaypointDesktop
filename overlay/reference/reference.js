'use strict';
/* Reference board (desktop app only): a free canvas for pictures from this computer, in the spirit of PureRef.
   Pictures are copied into the app's own folder by the desktop bridge (window.top.waypointDesktop); the board itself
   (where each picture sits, the zoom and pan) is saved in this page's own storage, so it is still there next time. */
(function () {
  const db = window.Store.app('reference');
  const KEY = 'data';
  const NAME = /^[a-f0-9]{24}\.(png|jpg|gif|webp|bmp)$/;
  const MIN_Z = 0.05, MAX_Z = 8, START = 320;

  const $ = (id) => document.getElementById(id);
  const view = $('view'), world = $('world'), empty = $('empty'), msgEl = $('msg'), zoomEl = $('zoom'), removeBtn = $('remove'), clearBtn = $('clear');
  const D = () => { try { return (window.top && window.top.waypointDesktop) || null; } catch (e) { return null; } };
  const src = (name) => new URL('/_user/images/' + name, location.href).href;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // ----------------------------------------------------------------- data
  const clean = (raw) => {
    const out = { items: [], view: { x: 0, y: 0, z: 1 }, nextId: 1, nextZ: 1 };
    let d = null;
    try { d = JSON.parse(raw); } catch (e) { /* first run or unreadable: start empty */ }
    if (!d || typeof d !== 'object') return out;
    const num = (v, dflt) => (Number.isFinite(v) ? v : dflt);
    if (d.view && typeof d.view === 'object') out.view = { x: num(d.view.x, 0), y: num(d.view.y, 0), z: clamp(num(d.view.z, 1), MIN_Z, MAX_Z) };
    for (const it of Array.isArray(d.items) ? d.items : []) {
      if (!it || typeof it.img !== 'string' || !NAME.test(it.img)) continue;
      const w = clamp(num(it.w, START), 8, 20000), h = clamp(num(it.h, START), 8, 20000);
      out.items.push({ id: out.nextId++, img: it.img, x: num(it.x, 0), y: num(it.y, 0), w, h, z: out.nextZ++ });
    }
    return out;
  };
  let state = clean(db.get(KEY));
  let timer = 0;
  const save = () => {
    clearTimeout(timer);
    timer = setTimeout(flush, 300);
  };
  function flush() {
    clearTimeout(timer);
    try { db.set(KEY, JSON.stringify({ v: 1, view: state.view, items: state.items.map(({ img, x, y, w, h }) => ({ img, x, y, w, h })) })); }
    catch (e) { say("Couldn't save the board: " + e.message, true); }
  }
  window.addEventListener('pagehide', flush);

  let say = (t, err) => { msgEl.textContent = t || ''; msgEl.className = 'dim' + (err ? ' err' : ''); if (t) { clearTimeout(say.t); say.t = setTimeout(() => (msgEl.textContent = ''), err ? 6000 : 3000); } };

  // --------------------------------------------------------------- drawing
  const els = new Map();
  let selected = null;

  function applyView() {
    const v = state.view;
    world.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.z})`;
    world.style.setProperty('--z', v.z);
    const g = 24 * v.z;
    view.style.backgroundSize = `${g}px ${g}px`;
    view.style.backgroundPosition = `${v.x}px ${v.y}px`;
    zoomEl.textContent = Math.round(v.z * 100) + '%';
  }
  function place(it) {
    let e = els.get(it.id);
    if (!e) {
      e = document.createElement('img');
      e.className = 'item'; e.alt = ''; e.draggable = false; e.dataset.id = it.id; e.decoding = 'async'; e.src = src(it.img);
      world.append(e); els.set(it.id, e);
    }
    e.style.left = it.x + 'px'; e.style.top = it.y + 'px'; e.style.width = it.w + 'px'; e.style.height = it.h + 'px'; e.style.zIndex = it.z;
    e.classList.toggle('sel', it.id === selected);
  }
  function render() {
    const alive = new Set(state.items.map((i) => i.id));
    for (const [id, e] of els) if (!alive.has(id)) { e.remove(); els.delete(id); }
    state.items.forEach(place);
    empty.hidden = state.items.length > 0;
    removeBtn.disabled = selected == null;
    applyView();
  }
  const select = (id) => {
    selected = id;
    if (id != null) { const it = state.items.find((i) => i.id === id); if (it) it.z = state.nextZ++; }
    render();
  };

  // ------------------------------------------------------------ coordinates
  const toWorld = (cx, cy) => { const r = view.getBoundingClientRect(), v = state.view; return { x: (cx - r.left - v.x) / v.z, y: (cy - r.top - v.y) / v.z }; };
  const centre = () => { const r = view.getBoundingClientRect(); return toWorld(r.left + r.width / 2, r.top + r.height / 2); };

  // ----------------------------------------------------------- adding pictures
  function size(name) {
    return new Promise((res) => {
      const i = new Image();
      i.onload = () => res({ w: i.naturalWidth || START, h: i.naturalHeight || START });
      i.onerror = () => res(null);
      i.src = src(name);
    });
  }
  /** Puts stored pictures on the board, in a tidy row (several rows if there are many), centred on `at`. */
  async function put(names, at) {
    const sized = [];
    for (const n of names) { const s = await size(n); if (s) sized.push({ n, ...s }); }
    if (!sized.length) return say("Those pictures couldn't be shown.", true);
    const per = Math.min(sized.length, 4), gap = 24;
    sized.forEach((p, i) => {
      const k = Math.min(1, START / Math.max(p.w, p.h)), w = Math.round(p.w * k), h = Math.round(p.h * k);
      const col = i % per, row = Math.floor(i / per);
      state.items.push({ id: state.nextId++, img: p.n, x: Math.round(at.x - (per * (START + gap)) / 2 + col * (START + gap) + (START - w) / 2), y: Math.round(at.y - START / 2 + row * (START + gap) + (START - h) / 2), w, h, z: state.nextZ++ });
    });
    selected = state.items[state.items.length - 1].id;
    render(); save();
    say(sized.length === 1 ? 'Added 1 picture' : `Added ${sized.length} pictures`);
  }
  async function addFiles(files, at) {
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

  $('add').addEventListener('click', async () => {
    const d = D();
    if (!d) return say('Adding pictures only works in the Waypoint desktop app.', true);
    try { const names = await d.pickImages(50); if (names && names.length) await put(names, centre()); } catch (e) { say("Couldn't add those pictures.", true); }
  });

  view.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); view.classList.add('drop'); } });
  view.addEventListener('dragleave', (e) => { if (e.target === view) view.classList.remove('drop'); });
  view.addEventListener('drop', (e) => { e.preventDefault(); view.classList.remove('drop'); addFiles([...e.dataTransfer.files], toWorld(e.clientX, e.clientY)); });
  document.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData ? e.clipboardData.items : [])].filter((i) => i.kind === 'file' && /^image\//.test(i.type)).map((i) => i.getAsFile()).filter(Boolean);
    if (files.length) { e.preventDefault(); addFiles(files, centre()); }
  });

  // ------------------------------------------------------- moving and zooming
  let drag = null;
  view.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    view.focus({ preventScroll: true });
    const t = e.target.closest && e.target.closest('.item');
    const it = t && e.button === 0 ? state.items.find((i) => i.id === Number(t.dataset.id)) : null;
    if (it) { select(it.id); drag = { kind: 'item', it, sx: e.clientX, sy: e.clientY, ox: it.x, oy: it.y }; }
    else { drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, ox: state.view.x, oy: state.view.y, moved: false }; view.classList.add('panning'); }
    view.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  view.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (drag.kind === 'item') { drag.it.x = Math.round(drag.ox + dx / state.view.z); drag.it.y = Math.round(drag.oy + dy / state.view.z); place(drag.it); }
    else { if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; state.view.x = drag.ox + dx; state.view.y = drag.oy + dy; applyView(); }
  });
  const end = () => {
    if (!drag) return;
    if (drag.kind === 'pan' && !drag.moved && selected != null) { selected = null; render(); }
    drag = null; view.classList.remove('panning'); save();
  };
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', end);

  function zoomAt(cx, cy, factor) {
    const r = view.getBoundingClientRect(), v = state.view, z = clamp(v.z * factor, MIN_Z, MAX_Z), k = z / v.z;
    const px = cx - r.left, py = cy - r.top;
    v.x = px - (px - v.x) * k; v.y = py - (py - v.y) * k; v.z = z;
    applyView(); save();
  }
  view.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))); }, { passive: false });

  function fit() {
    if (!state.items.length) { state.view = { x: view.clientWidth / 2, y: view.clientHeight / 2, z: 1 }; applyView(); save(); return; }
    const x0 = Math.min(...state.items.map((i) => i.x)), y0 = Math.min(...state.items.map((i) => i.y));
    const x1 = Math.max(...state.items.map((i) => i.x + i.w)), y1 = Math.max(...state.items.map((i) => i.y + i.h));
    const pad = 40, z = clamp(Math.min((view.clientWidth - pad * 2) / (x1 - x0), (view.clientHeight - pad * 2) / (y1 - y0)), MIN_Z, 1.5);
    state.view = { z, x: (view.clientWidth - (x1 - x0) * z) / 2 - x0 * z, y: (view.clientHeight - (y1 - y0) * z) / 2 - y0 * z };
    applyView(); save();
  }
  $('fit').addEventListener('click', fit);
  $('reset').addEventListener('click', () => { const r = view.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / state.view.z); });

  // ---------------------------------------------------------------- removing
  function removeSelected() {
    if (selected == null) return;
    state.items = state.items.filter((i) => i.id !== selected); selected = null; render(); save();
  }
  removeBtn.addEventListener('click', removeSelected);
  let armed = 0;
  clearBtn.addEventListener('click', () => {
    if (!state.items.length) return;
    if (!armed) { clearBtn.textContent = 'Click again to clear'; armed = setTimeout(() => { armed = 0; clearBtn.textContent = 'Clear board'; }, 3000); return; }
    clearTimeout(armed); armed = 0; clearBtn.textContent = 'Clear board';
    state.items = []; selected = null; render(); save();
  });
  document.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSelected(); }
    else if (e.key === 'Escape' && selected != null) { selected = null; render(); }
    else if (e.key === 'f' || e.key === 'F') fit();
    else if (e.key === '0') $('reset').click();
  });

  // the shell tells a section when it has just become visible
  window.addEventListener('resize', applyView);
  window.Theme.watch(() => window.Theme.apply({ accent: false }));
  if (!state.items.length && state.view.x === 0 && state.view.y === 0) state.view = { x: view.clientWidth / 2 || 400, y: view.clientHeight / 2 || 250, z: 1 };
  render();
  window.__reference = { state: () => state, put, fit };
})();
