const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const web = path.resolve(__dirname, '..');
const floatSrc = fs.readFileSync(path.join(web, 'js/pony-creator-float.js'), 'utf8');
const creatorHtml = fs.readFileSync(path.join(web, 'pony-creator.html'), 'utf8');

function createClassList(initial) {
  const set = new Set(initial || []);
  return {
    add: (...cls) => cls.forEach(c => set.add(c)),
    remove: (...cls) => cls.forEach(c => set.delete(c)),
    contains: c => set.has(c),
    toggle(c, force) {
      if (force === undefined) {
        if (set.has(c)) { set.delete(c); return false; }
        set.add(c);
        return true;
      }
      if (force) set.add(c);
      else set.delete(c);
      return !!force;
    }
  };
}

function createMockElement(tagName, opts) {
  const listeners = new Map();
  const attrs = new Map();
  const el = {
    tagName: tagName.toUpperCase(),
    id: (opts && opts.id) || '',
    checked: !!(opts && opts.checked),
    disabled: !!(opts && opts.disabled),
    textContent: (opts && opts.textContent) || '',
    innerHTML: '',
    title: '',
    width: (opts && opts.width) || 0,
    height: (opts && opts.height) || 0,
    offsetWidth: (opts && opts.offsetWidth) || 0,
    offsetHeight: (opts && opts.offsetHeight) || 0,
    style: {},
    classList: createClassList(opts && opts.classes),
    clickCount: 0,
    capturedPointers: new Set(),
    releasedPointers: [],
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event) {
      const ev = Object.assign({
        type,
        target: el,
        defaultPrevented: false,
        propagationStopped: false,
        preventDefault() { this.defaultPrevented = true; },
        stopPropagation() { this.propagationStopped = true; }
      }, event || {});
      const list = listeners.get(type) || [];
      for (const fn of list) fn(ev);
      return ev;
    },
    click() {
      el.clickCount++;
      return el.dispatch('click', {});
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k); },
    setPointerCapture(id) { el.capturedPointers.add(id); },
    releasePointerCapture(id) {
      el.capturedPointers.delete(id);
      el.releasedPointers.push(id);
    },
    closest(selector) {
      if (selector === 'button' && el.tagName === 'BUTTON') return el;
      return null;
    },
    getBoundingClientRect() {
      if (opts && typeof opts.getRect === 'function') return opts.getRect();
      const left = parseFloat(el.style.left) || 0;
      const top = parseFloat(el.style.top) || 0;
      const w = el.offsetWidth || 142;
      const h = el.offsetHeight || 196;
      return { left, top, width: w, height: h, right: left + w, bottom: top + h };
    }
  };
  return el;
}

function createHarness(initialOpts) {
  const opts = initialOpts || {};
  const storeMap = new Map(Object.entries(opts.storage || {}));
  const storage = {
    getItem: k => (storeMap.has(k) ? storeMap.get(k) : null),
    setItem: (k, v) => { storeMap.set(k, String(v)); },
    removeItem: k => { storeMap.delete(k); }
  };

  let stageRect = Object.assign({ top: 180, bottom: 400, width: 360, height: 220 }, opts.stageRect || {});
  let nowMs = 1000;
  const toasts = [];
  const winListeners = new Map();
  const docListeners = new Map();

  const dock = createMockElement('div', { id: 'floating-preview-dock', offsetWidth: 146, offsetHeight: 204 });
  const canvas = createMockElement('canvas', { id: 'float-preview-canvas', width: 128, height: 128 });
  const floatStage = createMockElement('div', { id: 'float-stage' });
  const floatName = createMockElement('span', { id: 'float-pony-name', textContent: '星海小马' });
  const floatBgBtn = createMockElement('button', { id: 'btn-float-bg' });
  const floatFlipBtn = createMockElement('button', { id: 'btn-float-flip' });
  const floatUndoBtn = createMockElement('button', { id: 'btn-float-undo', disabled: true });
  const floatSaveBtn = createMockElement('button', { id: 'btn-float-save' });
  const floatSizeBtn = createMockElement('button', { id: 'btn-float-size', textContent: '2x' });
  const floatCloseBtn = createMockElement('button', { id: 'btn-float-close' });
  const floatHintEl = createMockElement('span', { id: 'mobile-float-hint' });
  const mainStage = createMockElement('div', { id: 'preview-stage', getRect: () => stageRect });
  const mainUndoBtn = createMockElement('button', { id: 'btn-undo', disabled: true });
  const mainFlipBtn = createMockElement('button', { id: 'btn-flip' });
  const mainSaveBtn = createMockElement('button', { id: 'btn-save' });
  const mainNameEl = createMockElement('div', { id: 'stage-name-pixel', textContent: '星海小马' });
  const toggleToolbar = createMockElement('input', { id: 'chk-float-preview', checked: true });
  const toggleSticky = createMockElement('input', { id: 'chk-float-preview-sticky', checked: true });
  const bgBtns = {
    white: createMockElement('button', { id: 'bg-white' }),
    meadow: createMockElement('button', { id: 'bg-meadow' }),
    snow: createMockElement('button', { id: 'bg-snow' })
  };

  const byId = {
    'floating-preview-dock': dock,
    'float-preview-canvas': canvas,
    'float-stage': floatStage,
    'float-pony-name': floatName,
    'btn-float-bg': floatBgBtn,
    'btn-float-flip': floatFlipBtn,
    'btn-float-undo': floatUndoBtn,
    'btn-float-save': floatSaveBtn,
    'btn-float-size': floatSizeBtn,
    'btn-float-close': floatCloseBtn,
    'mobile-float-hint': floatHintEl,
    'preview-stage': mainStage,
    'btn-undo': mainUndoBtn,
    'btn-flip': mainFlipBtn,
    'btn-save': mainSaveBtn,
    'stage-name-pixel': mainNameEl,
    'chk-float-preview': toggleToolbar,
    'chk-float-preview-sticky': toggleSticky
  };

  const doc = {
    documentElement: { clientWidth: opts.width || 390, clientHeight: opts.height || 844 },
    getElementById: id => byId[id] || null,
    querySelectorAll: sel => (sel === '[data-float-preview-toggle]' ? [toggleToolbar, toggleSticky] : []),
    querySelector: sel => {
      const m = sel.match(/^\.bg-btn\[data-bg="([a-z]+)"\]$/);
      return m ? bgBtns[m[1]] || null : null;
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    }
  };

  const win = {
    innerWidth: opts.width || 390,
    innerHeight: opts.height || 844,
    document: doc,
    localStorage: storage,
    performance: { now: () => nowMs },
    setTimeout: fn => { fn(); return 1; },
    requestAnimationFrame: fn => { fn(); return 1; },
    getComputedStyle: () => ({
      getPropertyValue: name => (opts.insets && opts.insets[name]) || '0px'
    }),
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    dispatch(type, event) {
      const list = winListeners.get(type) || [];
      for (const fn of list) fn(event || {});
    }
  };

  const sandbox = { window: win, Math, Number, JSON, Array, Object, parseFloat };
  vm.runInNewContext(floatSrc, sandbox);
  const state = Object.assign({ bg: 'white', facingRight: false, zhName: '星海小马' }, opts.state || {});
  const api = win.PonyCreatorFloat.initFloatingPreview({
    win,
    doc,
    storage,
    state,
    showToast: msg => toasts.push(msg)
  });

  // Update mock dock dimensions when size-lg changes
  const origToggle = dock.classList.toggle;
  dock.classList.toggle = (cls, force) => {
    const res = origToggle.call(dock.classList, cls, force);
    if (cls === 'size-lg') {
      dock.offsetWidth = res ? 210 : 146;
      dock.offsetHeight = res ? 268 : 204;
    }
    return res;
  };

  return {
    api,
    mod: win.PonyCreatorFloat,
    win,
    doc,
    storage,
    storeMap,
    state,
    toasts,
    els: {
      dock, canvas, floatStage, floatSizeBtn, floatCloseBtn, floatFlipBtn, floatBgBtn,
      floatUndoBtn, floatSaveBtn, floatHintEl, mainStage, toggleToolbar, toggleSticky
    },
    setStageRect(next) {
      stageRect = Object.assign({}, stageRect, next);
      win.dispatch('scroll');
    },
    setViewport(w, h) {
      win.innerWidth = w;
      win.innerHeight = h;
      doc.documentElement.clientWidth = w;
      doc.documentElement.clientHeight = h;
      win.dispatch('resize');
    },
    advanceTime(ms) { nowMs += ms; }
  };
}

test('defaults to enabled on mobile, appears when stage scrolls away, and stays hidden on desktop / landscape split', () => {
  const h = createHarness({ width: 390, height: 844, stageRect: { top: 160, bottom: 380 } });
  assert.equal(h.api.isEnabled(), true);
  assert.equal(h.els.toggleToolbar.checked, true);
  assert.equal(h.els.toggleSticky.checked, true);
  assert.equal(h.els.dock.classList.contains('visible'), false, 'hidden while main stage is visible');

  // Scroll down past main stage -> floating character appears at default top-right
  h.setStageRect({ top: -260, bottom: -40 });
  assert.equal(h.els.dock.classList.contains('visible'), true);
  assert.equal(h.els.dock.getAttribute('aria-hidden'), 'false');
  const pos = h.api.getPosition();
  assert.equal(pos.x, 390 - 146 - 8, 'defaults neatly to top-right edge');
  assert.equal(pos.y, 58, 'defaults below top bar margin');

  // Desktop viewport (> 1020px) hides floating preview
  h.setViewport(1280, 800);
  assert.equal(h.els.dock.classList.contains('visible'), false);

  // Mobile landscape 2-column split (<= 1020px, landscape, height <= 540) hides floating preview
  h.setViewport(844, 390);
  assert.equal(h.els.dock.classList.contains('visible'), false);

  // Back to mobile portrait -> visible again
  h.setViewport(390, 844);
  assert.equal(h.els.dock.classList.contains('visible'), true);
});

test('toggle switches sync cleanly, persist enabled state, and close button turns floating preview off', () => {
  const h = createHarness({ width: 390, height: 844, stageRect: { top: -240, bottom: -20 } });
  assert.equal(h.els.dock.classList.contains('visible'), true);

  // Turn OFF via toolbar switch
  h.els.toggleToolbar.checked = false;
  h.els.toggleToolbar.dispatch('change');
  assert.equal(h.api.isEnabled(), false);
  assert.equal(h.els.toggleSticky.checked, false);
  assert.equal(h.els.dock.classList.contains('visible'), false);
  assert.equal(h.storeMap.get(h.mod.STORAGE_ENABLED_KEY), '0');

  // Turn ON via sticky editor switch
  h.els.toggleSticky.checked = true;
  h.els.toggleSticky.dispatch('change');
  assert.equal(h.api.isEnabled(), true);
  assert.equal(h.els.toggleToolbar.checked, true);
  assert.equal(h.els.dock.classList.contains('visible'), true);
  assert.equal(h.storeMap.get(h.mod.STORAGE_ENABLED_KEY), '1');

  // Close button on floating card disables switch completely
  h.els.floatCloseBtn.click();
  assert.equal(h.api.isEnabled(), false);
  assert.equal(h.els.toggleToolbar.checked, false);
  assert.equal(h.els.toggleSticky.checked, false);
  assert.equal(h.els.dock.classList.contains('visible'), false);
  assert.equal(h.storeMap.get(h.mod.STORAGE_ENABLED_KEY), '0');

  // Fresh boot respects persisted OFF state
  const reloaded = createHarness({
    width: 390,
    height: 844,
    stageRect: { top: -240, bottom: -20 },
    storage: { [h.mod.STORAGE_ENABLED_KEY]: '0' }
  });
  assert.equal(reloaded.api.isEnabled(), false);
  assert.equal(reloaded.els.toggleToolbar.checked, false);
  assert.equal(reloaded.els.toggleSticky.checked, false);
  assert.equal(reloaded.els.dock.classList.contains('visible'), false);
});

const plainPos = p => (p ? { x: p.x, y: p.y } : null);

test('dragging moves floating character within safe viewport bounds, persists position, and suppresses boop click', () => {
  const h = createHarness({
    width: 390,
    height: 844,
    stageRect: { top: -240, bottom: -20 },
    insets: { '--safe-top': '20px', '--safe-left': '4px', '--safe-right': '4px', '--safe-bottom': '16px' }
  });
  const start = plainPos(h.api.getPosition());
  assert.equal(start.x, 390 - 4 - 146 - 8);

  // Drag on floatStage toward top-left (way past edges to verify clamping)
  h.els.dock.dispatch('pointerdown', { pointerId: 7, pointerType: 'touch', clientX: 300, clientY: 120, target: h.els.floatStage });
  assert.equal(h.els.dock.capturedPointers.has(7), false, 'does not capture pointer before crossing drag threshold');

  h.win.dispatch('pointermove', { pointerId: 7, clientX: 120, clientY: 360, preventDefault() {} });
  assert.equal(h.els.dock.classList.contains('dragging'), true);
  assert.equal(h.els.dock.capturedPointers.has(7), true, 'captures pointer once drag starts');
  assert.deepEqual(plainPos(h.api.getPosition()), { x: start.x - 180, y: start.y + 240 });

  // Drag far beyond left & bottom edges -> clamped inside safe bounds
  h.win.dispatch('pointermove', { pointerId: 7, clientX: -500, clientY: 2000, preventDefault() {} });
  assert.deepEqual(plainPos(h.api.getPosition()), {
    x: 4 + 8,
    y: 844 - 16 - 204 - 8
  });

  h.win.dispatch('pointerup', { pointerId: 7 });
  assert.equal(h.els.dock.classList.contains('dragging'), false);
  assert.deepEqual(plainPos(h.api.getSavedPosition()), { x: 12, y: 616 });
  assert.ok(h.storeMap.has(h.mod.STORAGE_LAYOUT_KEY));

  // Immediate click after drag is suppressed so pony doesn't boop unintentionally
  h.els.floatStage.click();
  assert.equal(h.els.mainStage.clickCount, 0);

  // After short cooldown, a short tap (< 6px) DOES trigger boop!
  h.advanceTime(350);
  h.els.dock.dispatch('pointerdown', { pointerId: 8, pointerType: 'touch', clientX: 50, clientY: 660, target: h.els.floatStage });
  h.win.dispatch('pointermove', { pointerId: 8, clientX: 52, clientY: 661 });
  h.win.dispatch('pointerup', { pointerId: 8 });
  h.els.floatStage.click();
  assert.equal(h.els.mainStage.clickCount, 1);

  // Dragging starting on a button is ignored
  const beforeBtnDrag = plainPos(h.api.getPosition());
  h.els.dock.dispatch('pointerdown', { pointerId: 9, pointerType: 'touch', clientX: 50, clientY: 660, target: h.els.floatCloseBtn });
  h.win.dispatch('pointermove', { pointerId: 9, clientX: 250, clientY: 200 });
  assert.deepEqual(plainPos(h.api.getPosition()), beforeBtnDrag);

  // pointercancel cleans up dragging state gracefully
  h.els.dock.dispatch('pointerdown', { pointerId: 10, pointerType: 'touch', clientX: 50, clientY: 660, target: h.els.floatStage });
  h.win.dispatch('pointermove', { pointerId: 10, clientX: 110, clientY: 600 });
  assert.equal(h.els.dock.classList.contains('dragging'), true);
  h.win.dispatch('pointercancel', { pointerId: 10 });
  assert.equal(h.els.dock.classList.contains('dragging'), false);
});

test('size toggle switches 2x/3x canvas, re-clamps near edge, and temporary viewport shrink preserves saved coords', () => {
  const h = createHarness({ width: 390, height: 844, stageRect: { top: -240, bottom: -20 } });
  // Drag vertically down along right edge (x=236, y=580)
  h.els.dock.dispatch('pointerdown', { pointerId: 1, pointerType: 'touch', clientX: 236, clientY: 58, target: h.els.floatStage });
  h.win.dispatch('pointermove', { pointerId: 1, clientX: 236, clientY: 580 });
  h.win.dispatch('pointerup', { pointerId: 1 });
  assert.deepEqual(plainPos(h.api.getSavedPosition()), { x: 236, y: 580 });

  // Toggle to 3x large size (210x268) -> canvas becomes 192x192 & x/y clamp cleanly inside 390x844
  h.els.floatSizeBtn.click();
  assert.equal(h.api.isLarge(), true);
  assert.equal(h.els.canvas.width, 192);
  assert.equal(h.els.canvas.height, 192);
  assert.equal(h.els.floatSizeBtn.textContent, '3x');
  assert.deepEqual(plainPos(h.api.getPosition()), { x: 390 - 210 - 8, y: 844 - 268 - 8 });

  // Temporary soft keyboard shrinks viewport height to 460 -> clamped without corrupting savedPos
  h.setViewport(390, 460);
  assert.equal(h.api.getPosition().y, 460 - 268 - 8);
  assert.deepEqual(plainPos(h.api.getSavedPosition()), { x: 236, y: 580 });

  // Keyboard closes -> height returns to 844 and floating card restores cleanly
  h.setViewport(390, 844);
  assert.equal(h.api.getPosition().y, 844 - 268 - 8);
});

test('pony-creator.html wires toggle switches (checked by default), draggable dock, and float script', () => {
  assert.match(creatorHtml, /id="chk-float-preview"[^>]*data-float-preview-toggle[^>]*checked/);
  assert.match(creatorHtml, /id="chk-float-preview-sticky"[^>]*data-float-preview-toggle[^>]*checked/);
  assert.match(creatorHtml, /id="floating-preview-dock"/);
  assert.match(creatorHtml, /id="btn-float-size"/);
  assert.match(creatorHtml, /id="btn-float-close"/);
  const floatIdx = creatorHtml.indexOf('js/pony-creator-float.js');
  const mainIdx = creatorHtml.indexOf('js/pony-creator.js');
  assert.ok(floatIdx > 0 && mainIdx > floatIdx, 'pony-creator-float.js must load before pony-creator.js');
});
