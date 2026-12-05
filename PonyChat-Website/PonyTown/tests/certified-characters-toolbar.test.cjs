const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const htmlPath = path.join(__dirname, '../certified-characters.html');
const html = fs.readFileSync(htmlPath, 'utf8');

function extractInlineScript(source) {
  const matches = [...source.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)];
  assert.ok(matches.length >= 1, 'expected inline script in certified-characters.html');
  return matches[matches.length - 1][1];
}

function makeClassList(initial = []) {
  const set = new Set(initial);
  return {
    add(...names) { names.forEach(n => set.add(n)); },
    remove(...names) { names.forEach(n => set.delete(n)); },
    contains(name) { return set.has(name); },
    toggle(name, force) {
      if (force === undefined) {
        if (set.has(name)) { set.delete(name); return false; }
        set.add(name); return true;
      }
      if (force) { set.add(name); return true; }
      set.delete(name); return false;
    },
    toArray() { return [...set]; },
  };
}

function makeEl(tag, opts = {}) {
  const listeners = new Map();
  const attrs = new Map(Object.entries(opts.attrs || {}));
  const children = [];
  const el = {
    tagName: tag.toUpperCase(),
    id: opts.id || '',
    dataset: Object.assign({}, opts.dataset || {}),
    classList: makeClassList(opts.classes || []),
    textContent: opts.textContent || '',
    value: opts.value || '',
    disabled: !!opts.disabled,
    children,
    parent: null,
    offsetTop: opts.offsetTop || 0,
    offsetHeight: opts.offsetHeight || 80,
    _rect: opts.rect || { top: 0, bottom: 80, left: 0, right: 390, width: 390, height: 80 },
    _focused: false,
    _selected: false,
    _innerHTML: '',
    get innerHTML() { return this._innerHTML; },
    set innerHTML(val) {
      this._innerHTML = String(val);
      this.children.length = 0;
    },
    appendChild(child) {
      child.parent = this;
      this.children.push(child);
      return child;
    },
    contains(node) {
      let cur = node;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parent;
      }
      return false;
    },
    getBoundingClientRect() { return Object.assign({}, this._rect); },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event = {}) {
      const ev = Object.assign({
        type,
        target: this,
        currentTarget: this,
        preventDefault() {},
      }, event);
      const list = listeners.get(type) || [];
      for (const fn of list) fn(ev);
      return ev;
    },
    click() { return this.dispatch('click'); },
    focus() {
      this._focused = true;
      if (el._doc) el._doc.activeElement = this;
    },
    blur() {
      this._focused = false;
      if (el._doc && el._doc.activeElement === this) el._doc.activeElement = null;
    },
    select() { this._selected = true; },
    querySelector(sel) {
      if (sel === '.act-play' || sel === '.act-del' || sel === '.char-stage' || sel === '.char-canvas' || sel === '.speech-bubble' || sel === '.cards-grid' || sel === '#custom-cards-grid') {
        if (!this._qCache) this._qCache = new Map();
        if (!this._qCache.has(sel)) {
          const stub = makeEl('div', { classes: sel.startsWith('.') ? [sel.slice(1)] : [] });
          if (sel === '.char-canvas') {
            stub.getContext = () => ({ imageSmoothingEnabled: false, clearRect() {}, drawImage() {}, save() {}, restore() {}, fillRect() {} });
          }
          this._qCache.set(sel, stub);
        }
        return this._qCache.get(sel);
      }
      return null;
    },
  };
  return el;
}

function setupGallery({ mobile = true } = {}) {
  const byId = new Map();
  const bySelector = new Map();
  const docListeners = new Map();
  const winListeners = new Map();
  const scrollCalls = [];

  const doc = {
    activeElement: null,
    body: makeEl('body'),
    getElementById(id) { return byId.get(id) || null; },
    querySelector(sel) {
      const list = bySelector.get(sel);
      return list && list.length ? list[0] : null;
    },
    querySelectorAll(sel) { return bySelector.get(sel) || []; },
    createElement(tag) {
      const el = makeEl(tag);
      el._doc = doc;
      return el;
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    dispatch(type, ev = {}) {
      for (const fn of (docListeners.get(type) || [])) fn(ev);
    },
  };

  function register(el, selectors = []) {
    el._doc = doc;
    if (el.id) byId.set(el.id, el);
    for (const sel of selectors) {
      if (!bySelector.has(sel)) bySelector.set(sel, []);
      bySelector.get(sel).push(el);
    }
    return el;
  }

  const topbar = register(makeEl('header', { classes: ['topbar'], rect: { top: 10, bottom: 94 }, offsetTop: 10, offsetHeight: 84 }), ['.topbar']);
  const controlsBar = register(makeEl('section', { id: 'controls-bar', classes: ['controls-bar'], dataset: { mobileTab: 'pose' } }), ['#controls-bar', '.controls-bar']);
  const mobileToggle = register(makeEl('button', { id: 'ctrl-mobile-toggle', attrs: { 'aria-expanded': 'false' } }));
  const mobileExpand = register(makeEl('button', { id: 'ctrl-mobile-expand-btn', attrs: { 'aria-expanded': 'false' } }));
  const mobileExpandText = register(makeEl('span', { id: 'ctrl-expand-text', textContent: '展开' }));
  const mobileSearchBtn = register(makeEl('button', { id: 'ctrl-mobile-search-btn' }));
  const mobileSummary = register(makeEl('span', { id: 'ctrl-mobile-summary', textContent: '全部 27 位 · 站立 · 微笑' }));
  const mobileBadge = register(makeEl('span', { id: 'ctrl-mobile-badge', classes: ['hidden'] }));
  const mobileReset = register(makeEl('button', { id: 'ctrl-mobile-reset', disabled: true }));
  const mobileResetText = register(makeEl('span', { id: 'ctrl-reset-text', textContent: '恢复默认' }));
  const mobileCollapse = register(makeEl('button', { id: 'ctrl-mobile-collapse' }));
  const mobileFoot = register(makeEl('div', { id: 'ctrl-mobile-foot' }));
  const swipeHandle = register(makeEl('div', { id: 'ctrl-swipe-handle' }));
  const backTop = register(makeEl('button', { id: 'btn-back-top' }));

  const searchInput = register(makeEl('input', { id: 'search-input' }));
  const searchClear = register(makeEl('button', { id: 'search-clear' }));
  const btnMagic = register(makeEl('button', { id: 'btn-magic' }));
  const btnHeadturn = register(makeEl('button', { id: 'btn-headturn' }));
  const btnFlip = register(makeEl('button', { id: 'btn-flip' }));
  const customSection = register(makeEl('section', { id: 'custom-section' }));
  const rosterRoot = register(makeEl('main', { id: 'roster-root' }));
  const outsideNode = makeEl('div', { classes: ['char-card'] });

  [mobileToggle, mobileExpand, mobileSearchBtn, mobileReset, mobileCollapse, mobileFoot, swipeHandle, searchInput, searchClear, btnMagic, btnHeadturn, btnFlip]
    .forEach(node => controlsBar.appendChild(node));

  const tabBtns = ['filter', 'pose', 'expr', 'stage'].map(t => {
    const b = register(makeEl('button', { classes: t === 'pose' ? ['ctrl-tab-btn', 'active'] : ['ctrl-tab-btn'], dataset: { tab: t } }), ['.ctrl-tab-btn']);
    controlsBar.appendChild(b);
    return b;
  });

  const grpBtns = ['all', '1', '2', '3'].map(g => {
    const b = register(makeEl('button', { classes: g === 'all' ? ['grp-btn', 'active'] : ['grp-btn'], dataset: { group: g } }), ['.grp-btn']);
    controlsBar.appendChild(b);
    return b;
  });

  const poseBtns = ['idle', 'walk', 'trot', 'fly', 'hop', 'sit', 'lie', 'boop', 'kiss', 'dance', 'dance_party', 'applause'].map(p => {
    const b = register(makeEl('button', { classes: p === 'idle' ? ['pose-btn', 'active'] : ['pose-btn'], dataset: { pose: p } }), ['.pose-btn']);
    controlsBar.appendChild(b);
    return b;
  });

  const exprBtns = ['normal', 'happy', 'laugh', 'sleep', 'angry', 'sad', 'surprised', 'sneeze', 'yawn', 'wink', 'silly_wink', 'chew'].map(e => {
    const b = register(makeEl('button', { classes: e === 'normal' ? ['expr-btn', 'active'] : ['expr-btn'], dataset: { expr: e } }), ['.expr-btn']);
    controlsBar.appendChild(b);
    return b;
  });

  const ovBtns = ['blush', 'tears', 'cry', 'hearts', 'sleepZzz'].map(o => {
    const b = register(makeEl('button', { classes: ['ov-btn'], dataset: { overlay: o } }), ['.ov-btn']);
    controlsBar.appendChild(b);
    return b;
  });

  const bgBtns = ['white', 'meadow'].map(bg => {
    const b = register(makeEl('button', { classes: bg === 'white' ? ['bg-btn', 'active'] : ['bg-btn'], dataset: { bg } }), ['.bg-btn']);
    controlsBar.appendChild(b);
    return b;
  });

  const mq = { matches: mobile };
  let now = 1000;
  const win = {
    scrollY: 0,
    matchMedia: () => mq,
    scrollTo(opts) {
      scrollCalls.push(opts);
      if (typeof opts === 'object' && opts && typeof opts.top === 'number') {
        win.scrollY = opts.top;
      }
    },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    dispatch(type, ev = {}) {
      for (const fn of (winListeners.get(type) || [])) fn(ev);
    },
    PonyTownExact: {
      PonyTownExactBank: class {
        constructor(cfg) { this.config = cfg; }
        getFrame() { return {}; }
      },
      OFFICIAL_ACTION_META: {},
      ANIM_EXPR_META: {},
    },
    CertifiedPonies: {
      CustomStore: { list: () => [], setActive() {}, remove() {} },
      ROSTER: [
        { id: 'twilight', zhName: '紫悦', enName: 'Twilight Sparkle', group: 1, groupLabel: '核心主角团', tagline: '友谊公主', config: { species: 'alicorn' } },
        { id: 'rainbow', zhName: '云宝', enName: 'Rainbow Dash', group: 1, groupLabel: '核心主角团', tagline: '彩虹音爆', config: { species: 'pegasus' } },
        { id: 'celestia', zhName: '宇宙公主', enName: 'Princess Celestia', group: 2, groupLabel: '皇家与镇民', tagline: '太阳守护者', config: { bodyArchetype: 'tall_alicorn', species: 'alicorn' } },
      ],
    },
  };

  const sandbox = {
    window: win,
    document: doc,
    performance: { now: () => now },
    requestAnimationFrame: (fn) => {
      if (!sandbox._rafs) sandbox._rafs = [];
      sandbox._rafs.push(fn);
      return sandbox._rafs.length;
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
  };
  win.document = doc;

  const script = extractInlineScript(html);
  vm.runInNewContext(script, sandbox);

  return {
    win,
    doc,
    mq,
    topbar,
    controlsBar,
    mobileToggle,
    mobileExpand,
    mobileExpandText,
    mobileSearchBtn,
    mobileSummary,
    mobileBadge,
    mobileReset,
    mobileResetText,
    mobileCollapse,
    mobileFoot,
    backTop,
    searchInput,
    searchClear,
    btnMagic,
    btnHeadturn,
    btnFlip,
    customSection,
    rosterRoot,
    outsideNode,
    tabBtns,
    grpBtns,
    poseBtns,
    exprBtns,
    ovBtns,
    bgBtns,
    scrollCalls,
    flushRafs() {
      const q = (sandbox._rafs || []).splice(0);
      q.forEach(fn => { if (typeof fn === 'function') fn(now); });
    },
    advanceTime(ms) { now += ms; },
  };
}

test('certified-characters.html defines mobile floating collapsible toolbar CSS and markup', () => {
  assert.match(html, /@media \(max-width: 768px\)/);
  assert.match(html, /\.controls-bar\s*\{[\s\S]*position:\s*sticky;/);
  assert.match(html, /\.ctrl-drawer\s*\{[\s\S]*position:\s*absolute;/);
  assert.match(html, /id="ctrl-mobile-toggle"/);
  assert.match(html, /id="ctrl-mobile-expand-btn"/);
  assert.match(html, /id="ctrl-mobile-search-btn"/);
  assert.match(html, /id="ctrl-mobile-reset"/);
  assert.match(html, /id="btn-back-top"/);
  assert.match(html, /font-size:\s*16px;/, 'mobile search input should stay >=16px to prevent iOS auto-zoom');
});

test('mobile toolbar starts collapsed, expands/collapses smoothly, and quick-search jumps to filter tab', () => {
  const ctx = setupGallery({ mobile: true });

  assert.equal(ctx.controlsBar.classList.contains('is-expanded'), false);
  assert.equal(ctx.mobileExpandText.textContent, '展开');
  assert.equal(ctx.mobileSummary.textContent, '全部 27 位 · 站立 · 微笑');
  assert.equal(ctx.mobileReset.disabled, true);
  assert.equal(ctx.mobileBadge.classList.contains('hidden'), true);

  // Expand via main toggle button
  ctx.mobileToggle.click();
  assert.equal(ctx.controlsBar.classList.contains('is-expanded'), true);
  assert.equal(ctx.mobileToggle.getAttribute('aria-expanded'), 'true');
  assert.equal(ctx.mobileExpandText.textContent, '收起');

  // Collapse via footer collapse button
  ctx.mobileCollapse.click();
  assert.equal(ctx.controlsBar.classList.contains('is-expanded'), false);
  assert.equal(ctx.mobileExpandText.textContent, '展开');

  // Quick search opens Filter tab and focuses search input
  ctx.mobileSearchBtn.click();
  ctx.flushRafs();
  assert.equal(ctx.controlsBar.classList.contains('is-expanded'), true);
  assert.equal(ctx.controlsBar.dataset.mobileTab, 'filter');
  assert.equal(ctx.doc.activeElement, ctx.searchInput);

  // Typing & pressing Enter collapses drawer and blurs input
  ctx.searchInput.value = '云宝';
  ctx.searchInput.dispatch('input');
  assert.match(ctx.mobileSummary.textContent, /搜「云宝」/);
  assert.equal(ctx.mobileSearchBtn.classList.contains('active'), true);

  ctx.searchInput.dispatch('keydown', { key: 'Enter' });
  assert.equal(ctx.controlsBar.classList.contains('is-expanded'), false);
  assert.equal(ctx.doc.activeElement, null);
});

test('live summary, tab active dots, and one-tap reset stay in sync with all controls', () => {
  const ctx = setupGallery({ mobile: true });

  ctx.grpBtns.find(b => b.dataset.group === '1').click();
  ctx.poseBtns.find(b => b.dataset.pose === 'fly').click();
  ctx.exprBtns.find(b => b.dataset.expr === 'happy').click();
  ctx.ovBtns.find(b => b.dataset.overlay === 'blush').click();
  ctx.ovBtns.find(b => b.dataset.overlay === 'hearts').click();
  ctx.bgBtns.find(b => b.dataset.bg === 'meadow').click();
  ctx.btnMagic.click();
  ctx.btnHeadturn.click();
  ctx.btnFlip.click();

  assert.equal(ctx.mobileSummary.textContent, '主角团 · 飞翔 · 开心 · +2特效 · 草地 · 施法 · 回头 · 翻转');
  assert.equal(ctx.mobileBadge.classList.contains('hidden'), false);
  assert.equal(ctx.mobileBadge.textContent, '已调 9');
  assert.equal(ctx.mobileReset.disabled, false);
  assert.equal(ctx.mobileResetText.textContent, '恢复默认 (9)');

  for (const tabBtn of ctx.tabBtns) {
    assert.equal(tabBtn.classList.contains('has-active'), true, `tab ${tabBtn.dataset.tab} should show active dot`);
  }

  // One-tap reset restores everything
  ctx.mobileReset.click();
  assert.equal(ctx.mobileSummary.textContent, '全部 27 位 · 站立 · 微笑');
  assert.equal(ctx.mobileBadge.classList.contains('hidden'), true);
  assert.equal(ctx.mobileReset.disabled, true);
  assert.equal(ctx.mobileResetText.textContent, '恢复默认');
  assert.equal(ctx.btnMagic.classList.contains('active'), false);
  assert.equal(ctx.btnHeadturn.classList.contains('active'), false);
  assert.equal(ctx.btnFlip.classList.contains('active'), false);
  for (const tabBtn of ctx.tabBtns) {
    assert.equal(tabBtn.classList.contains('has-active'), false, `tab ${tabBtn.dataset.tab} active dot should clear`);
  }
});

test('floating state, outside tap, swipe-up handle, scroll auto-collapse, and desktop resize behave ergonomically', () => {
  const ctx = setupGallery({ mobile: true });

  // Scroll past topbar -> floating elevation & back-to-top visible
  ctx.topbar._rect = { top: -120, bottom: -36 };
  ctx.win.scrollY = 500;
  ctx.win.dispatch('scroll');
  assert.equal(ctx.controlsBar.classList.contains('is-floating'), true);
  assert.equal(ctx.backTop.classList.contains('visible'), true);

  // Back-to-top scrolls smoothly to 0
  ctx.backTop.click();
  assert.deepEqual(Object.assign({}, ctx.scrollCalls.at(-1)), { top: 0, behavior: 'smooth' });

  // Outside drag (>10px) does NOT collapse; short outside tap (<10px) DOES collapse
  ctx.mobileExpand.click();
  assert.equal(ctx.controlsBar.classList.contains('is-expanded'), true);
  ctx.doc.dispatch('pointerdown', { target: ctx.outsideNode, clientX: 100, clientY: 450 });
  ctx.doc.dispatch('pointerup', { target: ctx.outsideNode, clientX: 100, clientY: 500 });
  assert.equal(ctx.controlsBar.classList.contains('is-expanded'), true);

  ctx.doc.dispatch('pointerdown', { target: ctx.outsideNode, clientX: 100, clientY: 450 });
  ctx.doc.dispatch('pointerup', { target: ctx.outsideNode, clientX: 103, clientY: 452 });
  assert.equal(ctx.controlsBar.classList.contains('is-expanded'), false);

  // Swipe-up on drawer footer collapses
  ctx.mobileExpand.click();
  ctx.mobileFoot.dispatch('touchstart', { touches: [{ clientY: 320 }] });
  ctx.mobileFoot.dispatch('touchend', { changedTouches: [{ clientY: 280 }] });
  assert.equal(ctx.controlsBar.classList.contains('is-expanded'), false);

  // Sustained scroll (>72px) auto-collapses when search isn't focused, but preserves open state while typing in search
  ctx.win.scrollY = 200;
  ctx.mobileExpand.click();
  ctx.searchInput.focus();
  ctx.win.scrollY = 340;
  ctx.win.dispatch('scroll');
  assert.equal(ctx.controlsBar.classList.contains('is-expanded'), true, 'soft-keyboard scroll must not close search');

  ctx.searchInput.blur();
  ctx.win.scrollY = 460;
  ctx.win.dispatch('scroll');
  assert.equal(ctx.controlsBar.classList.contains('is-expanded'), false, 'browsing scroll should fold floating toolbar');

  // Resizing back to desktop clears expanded & floating mobile state
  ctx.mobileExpand.click();
  ctx.mq.matches = false;
  ctx.win.dispatch('resize');
  assert.equal(ctx.controlsBar.classList.contains('is-expanded'), false);
  assert.equal(ctx.controlsBar.classList.contains('is-floating'), false);
});
