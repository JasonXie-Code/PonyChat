(function () {
  'use strict';

  const PT = window.PonyTownExact;
  const CP = window.CertifiedPonies;
  if (!PT || !PT.CATALOG || !CP) {
    alert('角色渲染引擎加载失败，请确保 js/ponytown-exact.js、js/ponytown-parts.js 与 js/certified-ponies.js 存在。');
    return;
  }

  const CAT = PT.CATALOG;
  const Store = CP.CustomStore;

  // Curated authentic Pony Town swatch palettes
  const {
    COAT_SWATCHES, MANE_SWATCHES, EYE_SWATCHES, MAGIC_SWATCHES, ACCESSORY_SWATCHES,
    normalizeHex, mixWithWhite, cloneObj, resolveEffectiveHorn, resolveEffectiveWing,
    resolveHatColor, resolveOutfitColor, resolveAccentColor, syncSpeciesFromParts,
    prepareEditableConfig, buildPoseTransitionSteps
  } = window.PonyCreatorConfig;

  // Editor State
  const state = {
    id: '',
    zhName: '星海小马',
    enName: 'Starlight OC',
    config: {},
    autoCoatOutline: true,
    lockHornToCoat: true,
    lockWingToCoat: true,
    lockManeSub: false,
    overlays: { blush: false, tears: false, cry: false, hearts: false, sleepZzz: false },
    savedInStore: false,
    dirty: false,
    activeTab: 'body',
    pose: 'idle',
    expr: 'normal',
    magicPreview: false,
    headTurn: false,
    visualHeadTurn: false,
    headTurnAnimTimer: 0,
    poseQueue: [],
    poseTransTimer: 0,
    zoom: 4,
    bg: 'white',
    facingRight: false,
    boopTimer: 0,
    earFlickFrame: 0,
    earFlickTimer: 0,
    actionStartT: 0,
    clickAction: null
  };

  function triggerPreviewEarFlick() {
    const meta = (PT && PT.EAR_FLICK_META) || { frames: 5, dur: 105 };
    state.earFlickFrame = 1;
    state.earFlickTimer = (meta.dur || 105) / 1000;
  }

  function queuePreviewPoseSteps(steps) {
    state.poseQueue = (steps || []).map(s => Object.assign({}, s));
    state.poseTransTimer = state.poseQueue.length ? state.poseQueue[0].duration : 0;
  }

  const history = [];
  let historyIdx = -1;
  let bank = null;
  let toastTimer = null;
  let colorHistoryTimer = null;

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
  }

  function makeSnapshot() {
    return {
      id: state.id,
      zhName: state.zhName,
      enName: state.enName,
      config: cloneObj(state.config),
      autoCoatOutline: state.autoCoatOutline,
      lockHornToCoat: state.lockHornToCoat,
      lockWingToCoat: state.lockWingToCoat,
      lockManeSub: state.lockManeSub
    };
  }

  function pushHistory() {
    const snap = makeSnapshot();
    if (historyIdx < history.length - 1) {
      history.splice(historyIdx + 1);
    }
    history.push(snap);
    if (history.length > 45) history.shift();
    historyIdx = history.length - 1;
    updateHistoryButtons();
  }

  function restoreSnapshot(snap) {
    state.id = snap.id;
    state.zhName = snap.zhName;
    state.enName = snap.enName;
    state.config = cloneObj(snap.config);
    state.autoCoatOutline = snap.autoCoatOutline;
    state.lockHornToCoat = snap.lockHornToCoat;
    state.lockWingToCoat = snap.lockWingToCoat;
    state.lockManeSub = snap.lockManeSub;
    state.dirty = true;
    rebuildBank();
    syncAllControls();
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    document.getElementById('btn-undo').disabled = historyIdx <= 0;
    document.getElementById('btn-redo').disabled = historyIdx >= history.length - 1;
  }

  function rebuildBank() {
    bank = new PT.PonyTownExactBank(state.config);
  }

  function markDirty(recordHistory) {
    state.dirty = true;
    rebuildBank();
    updateStatusPill();
    updateJsonBox();
    refreshVisibleThumbnails();
    if (recordHistory) {
      clearTimeout(colorHistoryTimer);
      pushHistory();
    }
  }

  function markDirtyDebouncedHistory() {
    state.dirty = true;
    rebuildBank();
    updateStatusPill();
    updateJsonBox();
    refreshVisibleThumbnails();
    clearTimeout(colorHistoryTimer);
    colorHistoryTimer = setTimeout(() => pushHistory(), 280);
  }

  function updateStatusPill() {
    const pill = document.getElementById('save-status');
    if (state.savedInStore && !state.dirty) {
      pill.textContent = '✓ 已保存';
      pill.className = 'status-pill saved';
    } else if (state.dirty) {
      pill.textContent = '● 待保存';
      pill.className = 'status-pill dirty';
    } else {
      pill.textContent = '原创 OC';
      pill.className = 'status-pill';
    }
  }

  function updateJsonBox() {
    const box = document.getElementById('json-box');
    if (document.activeElement === box) return;
    box.value = JSON.stringify({
      zhName: state.zhName,
      enName: state.enName,
      config: state.config
    }, null, 2);
  }

  // Draw a crisp thumbnail tile using PonyTownExact.renderPartThumb
  function renderThumbIntoBox(box, kind, id, isMark) {
    box.innerHTML = '';
    if (!id || id === 'none') {
      const x = document.createElement('span');
      x.className = 'thumb-none-x';
      x.textContent = '×';
      box.appendChild(x);
      return;
    }
    const src = PT.renderPartThumb(kind, id, state.config);
    const cv = document.createElement('canvas');
    if (isMark) {
      // Cutie marks are 5x5..7x7 centered inside 34x34 -> crop 10x10 center at crisp 5x integer zoom!
      cv.width = 50;
      cv.height = 50;
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(src, 12, 12, 10, 10, 0, 0, 50, 50);
    } else {
      const dstSize = (kind === 'mane' || kind === 'tail') ? 68 : 56;
      cv.width = dstSize;
      cv.height = dstSize;
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, dstSize, dstSize);
    }
    box.appendChild(cv);
  }

  // Build static & dynamic grids
  function buildThumbGrid(containerId, items, kind, getActiveId, onPick, isMark) {
    const wrap = document.getElementById(containerId);
    wrap.innerHTML = '';
    items.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'thumb-tile' + (getActiveId() === item.id ? ' active' : '');
      btn.dataset.val = item.id;
      btn.title = item.label;

      const box = document.createElement('div');
      box.className = 'thumb-box';
      renderThumbIntoBox(box, kind, item.id, isMark);

      const lbl = document.createElement('span');
      lbl.className = 'thumb-label';
      lbl.textContent = item.label;

      btn.appendChild(box);
      btn.appendChild(lbl);
      btn.addEventListener('click', () => {
        onPick(item.id);
      });
      wrap.appendChild(btn);
    });
  }

  function refreshThumbGrid(containerId, kind, activeVal, isMark) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.querySelectorAll('.thumb-tile').forEach(tile => {
      const val = tile.dataset.val;
      tile.classList.toggle('active', val === activeVal);
      renderThumbIntoBox(tile.querySelector('.thumb-box'), kind, val, isMark);
    });
  }

  function buildEyeAndMouthGrids() {
    const eyeWrap = document.getElementById('eye-grid');
    eyeWrap.innerHTML = '';
    CAT.eyes.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'face-tile' + (state.config.eyeStyle === item.id ? ' active' : '');
      btn.dataset.val = item.id;
      btn.innerHTML = `<div class="face-preview-box"><canvas width="84" height="36"></canvas></div><span class="thumb-label">${item.label}</span>`;
      btn.addEventListener('click', () => {
        state.config.eyeStyle = item.id;
        state.config.eyelash = (item.id !== 'classic' && item.id !== 'stallion_calm');
        document.getElementById('chk-eyelash').checked = state.config.eyelash;
        markDirty(true);
        refreshFacePreviews();
      });
      eyeWrap.appendChild(btn);
    });

    const mouthWrap = document.getElementById('mouth-grid');
    mouthWrap.innerHTML = '';
    CAT.mouths.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'face-tile' + (state.config.mouthStyle === item.id ? ' active' : '');
      btn.dataset.val = item.id;
      btn.innerHTML = `<div class="face-preview-box"><canvas width="72" height="36"></canvas></div><span class="thumb-label">${item.label}</span>`;
      btn.addEventListener('click', () => {
        state.config.mouthStyle = item.id;
        state.config.openSmile = (item.id === 'open');
        markDirty(true);
        refreshFacePreviews();
      });
      mouthWrap.appendChild(btn);
    });
  }

  function refreshFacePreviews() {
    const baseCfg = Object.assign({}, state.config, {
      bodyArchetype: 'mare',
      maneStyle: 'none',
      hatStyle: '',
      glassesStyle: '',
      hornStyle: 'none',
      wingStyle: 'none'
    });

    document.querySelectorAll('#eye-grid .face-tile').forEach(tile => {
      const id = tile.dataset.val;
      tile.classList.toggle('active', state.config.eyeStyle === id);
      const cv = tile.querySelector('canvas');
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const tempBank = new PT.PonyTownExactBank(Object.assign({}, baseCfg, {
        eyeStyle: id,
        eyelash: (id !== 'classic' && id !== 'stallion_calm')
      }));
      const fr = tempBank.getFrame('idle', 0, 'open', false, false, false, 0);
      // Eyes live at x=19..35, y=20..28 -> 16x8 cropped and drawn at 4x (64x32)!
      ctx.drawImage(fr, 19, 20, 16, 8, 10, 2, 64, 32);
    });

    document.querySelectorAll('#mouth-grid .face-tile').forEach(tile => {
      const id = tile.dataset.val;
      tile.classList.toggle('active', state.config.mouthStyle === id);
      const cv = tile.querySelector('canvas');
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const tempBank = new PT.PonyTownExactBank(Object.assign({}, baseCfg, {
        mouthStyle: id,
        openSmile: id === 'open'
      }));
      const fr = tempBank.getFrame('idle', 0, 'open', false, false, false, 0);
      // Muzzle + mouth live at x=19..33, y=25..33 -> 14x8 cropped and drawn at 4x (56x32)!
      ctx.drawImage(fr, 19, 25, 14, 8, 8, 2, 56, 32);
    });
  }

  function refreshTailPaletteBar() {
    const bar = document.getElementById('tail-palette-bar');
    const c = state.config;
    const swatches = [
      { lbl: '主色 1', hex: c.mane },
      { lbl: '挑染 2', hex: c.mane2 || c.mane },
      { lbl: '挑染 3', hex: c.mane3 || c.mane2 || c.mane }
    ];
    if (c.tailStyle === 'rainbow_spiky' || c.tailStyle === 'royal_celestia') {
      swatches.push(
        { lbl: '色带 4', hex: c.mane4 || '#4bd200' },
        { lbl: '色带 5', hex: c.mane5 || '#2e92c7' },
        { lbl: '色带 6', hex: c.mane6 || '#630b91' }
      );
    }
    bar.innerHTML = swatches.map(s => `
      <div class="color-field" style="pointer-events:none;">
        <span style="display:inline-block;width:18px;height:18px;border-radius:4px;background:${s.hex};border:1px solid rgba(255,255,255,0.4);"></span>
        <label>${s.lbl}</label>
        <span style="font-family:Consolas,monospace;font-size:11.5px;color:#aeb8c7;">${s.hex}</span>
      </div>
    `).join('');
  }

  function refreshVisibleThumbnails() {
    const tab = state.activeTab;
    if (tab === 'body') {
      refreshThumbGrid('horn-grid', 'horn', resolveEffectiveHorn(state.config), false);
      refreshThumbGrid('wing-grid', 'wing', resolveEffectiveWing(state.config), false);
    } else if (tab === 'mane') {
      refreshThumbGrid('mane-grid', 'mane', state.config.maneStyle, false);
    } else if (tab === 'tail') {
      refreshThumbGrid('tail-grid', 'tail', state.config.tailStyle, false);
      refreshTailPaletteBar();
    } else if (tab === 'face') {
      refreshFacePreviews();
    } else if (tab === 'items') {
      refreshThumbGrid('hat-grid', 'hat', state.config.hatStyle || '', false);
    } else if (tab === 'extra') {
      refreshThumbGrid('mark-grid', 'mark', state.config.cutieMark || 'none', true);
    }
  }

  function buildSwatches(containerId, colors, label, onPick) {
    const wrap = document.getElementById(containerId);
    wrap.innerHTML = `<span class="swatch-lbl">${label}</span>`;
    colors.forEach(hex => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-chip';
      btn.style.background = hex;
      btn.title = hex;
      btn.addEventListener('click', () => onPick(hex));
      wrap.appendChild(btn);
    });
  }

  // Bind paired color input + hex text input
  function bindColorPair(colId, hexId, onColorChange) {
    const colEl = document.getElementById(colId);
    const hexEl = document.getElementById(hexId);
    colEl.addEventListener('input', () => {
      const h = colEl.value.toLowerCase();
      hexEl.value = h;
      onColorChange(h, false);
    });
    colEl.addEventListener('change', () => {
      const h = colEl.value.toLowerCase();
      hexEl.value = h;
      onColorChange(h, true);
    });
    hexEl.addEventListener('change', () => {
      const h = normalizeHex(hexEl.value, colEl.value);
      colEl.value = h;
      hexEl.value = h;
      onColorChange(h, true);
    });
  }

  function setColorPair(colId, hexId, val) {
    const h = normalizeHex(val, '#ffffff');
    document.getElementById(colId).value = h;
    document.getElementById(hexId).value = h;
  }

  // Build static UI structures
  function buildAllStaticControls() {
    // 1. Archetypes
    const archGrid = document.getElementById('arch-grid');
    CAT.archetypes.forEach(a => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'arch-card';
      btn.dataset.val = a.id;
      btn.innerHTML = `<div class="arch-card-name">${a.label}</div><div class="arch-card-desc">${a.desc}</div>`;
      btn.addEventListener('click', () => {
        state.config.bodyArchetype = a.id;
        if (a.id === 'tall_alicorn') {
          state.config.species = 'alicorn';
          state.config.hornStyle = 'royal';
          state.config.wingStyle = 'royal';
        } else if (a.id === 'stallion' && state.config.eyeStyle === 'mare') {
          state.config.eyeStyle = 'classic';
          state.config.eyelash = false;
        }
        markDirty(true);
        syncAllControls();
      });
      archGrid.appendChild(btn);
    });

    // 2. Species Presets
    const spRow = document.getElementById('species-row');
    CAT.species.forEach(sp => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pill-btn';
      btn.dataset.val = sp.id;
      btn.textContent = sp.label;
      btn.addEventListener('click', () => {
        const arch = state.config.bodyArchetype;
        state.config.species = sp.id;
        if (sp.id === 'earth') {
          state.config.hornStyle = 'none';
          state.config.wingStyle = 'none';
        } else if (sp.id === 'pegasus') {
          state.config.hornStyle = 'none';
          state.config.wingStyle = arch === 'filly' ? 'tiny' : (arch === 'tall_alicorn' ? 'royal' : 'feathered');
        } else if (sp.id === 'unicorn') {
          state.config.hornStyle = arch === 'filly' ? 'tiny' : (arch === 'tall_alicorn' ? 'royal' : 'plain');
          state.config.wingStyle = 'none';
        } else if (sp.id === 'alicorn') {
          state.config.hornStyle = arch === 'tall_alicorn' ? 'royal' : 'plain';
          state.config.wingStyle = arch === 'tall_alicorn' ? 'royal' : 'feathered';
        }
        markDirty(true);
        syncAllControls();
      });
      spRow.appendChild(btn);
    });

    // 3. Thumb grids: Horns, Wings, Manes, Tails, Hats, Cutie Marks
    buildThumbGrid('horn-grid', CAT.horns, 'horn', () => resolveEffectiveHorn(state.config), (id) => {
      state.config.hornStyle = id;
      syncSpeciesFromParts(state.config);
      markDirty(true);
      syncAllControls();
    }, false);

    buildThumbGrid('wing-grid', CAT.wings, 'wing', () => resolveEffectiveWing(state.config), (id) => {
      state.config.wingStyle = id;
      syncSpeciesFromParts(state.config);
      markDirty(true);
      syncAllControls();
    }, false);

    buildThumbGrid('mane-grid', CAT.manes, 'mane', () => state.config.maneStyle, (id) => {
      state.config.maneStyle = id;
      if (id === 'rainbow_spiky' && !state.config.mane4) {
        state.config.mane4 = '#4bd200';
        state.config.mane5 = '#2e92c7';
        state.config.mane6 = '#630b91';
      }
      markDirty(true);
      syncAllControls();
    }, false);

    buildThumbGrid('tail-grid', CAT.tails, 'tail', () => state.config.tailStyle, (id) => {
      state.config.tailStyle = id;
      if (id === 'rainbow_spiky' && !state.config.mane4) {
        state.config.mane4 = '#4bd200';
        state.config.mane5 = '#2e92c7';
        state.config.mane6 = '#630b91';
      }
      markDirty(true);
      syncAllControls();
    }, false);

    buildThumbGrid('hat-grid', CAT.hats, 'hat', () => state.config.hatStyle || '', (id) => {
      state.config.hatStyle = id;
      markDirty(true);
      syncAllControls();
    }, false);

    buildThumbGrid('mark-grid', CAT.cutieMarks, 'mark', () => state.config.cutieMark || 'none', (id) => {
      state.config.cutieMark = id;
      markDirty(true);
      syncAllControls();
    }, true);

    // 4. Glasses, Necks, Outfits pill rows
    const glassesRow = document.getElementById('glasses-row');
    CAT.glasses.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pill-btn';
      btn.dataset.val = item.id;
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        state.config.glassesStyle = item.id;
        if (item.id) {
          state.config.glassesFrame = normalizeHex(document.getElementById('col-glasses').value, '#15b0df');
        } else {
          delete state.config.glassesFrame;
        }
        markDirty(true);
        syncAllControls();
      });
      glassesRow.appendChild(btn);
    });

    const neckRow = document.getElementById('neck-row');
    CAT.necks.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pill-btn';
      btn.dataset.val = item.id;
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        state.config.neckStyle = item.id;
        state.config.scarf = (item.id === 'scarf');
        markDirty(true);
        syncAllControls();
      });
      neckRow.appendChild(btn);
    });

    const outfitRow = document.getElementById('outfit-row');
    CAT.outfits.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pill-btn';
      btn.dataset.val = item.id;
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        state.config.outfitStyle = item.id;
        markDirty(true);
        syncAllControls();
      });
      outfitRow.appendChild(btn);
    });

    // 5. Face grids
    buildEyeAndMouthGrids();

    // 6. Swatches
    buildSwatches('swatches-coat', COAT_SWATCHES, '推荐毛色:', (hex) => applyCoatColor(hex, true));
    buildSwatches('swatches-magic', MAGIC_SWATCHES, '魔法光色:', (hex) => applyMagicColor(hex, true));
    buildSwatches('swatches-mane', MANE_SWATCHES, '推荐主发色:', (hex) => applyManeColor(1, hex, true));
    buildSwatches('swatches-eye', EYE_SWATCHES, '推荐瞳色:', (hex) => {
      state.config.eye = hex;
      setColorPair('col-eye', 'hex-eye', hex);
      markDirty(true);
      refreshFacePreviews();
    });
    buildSwatches('swatches-hat', ACCESSORY_SWATCHES, '常用:', (hex) => applyHatColor(hex, true));
    buildSwatches('swatches-outfit', ACCESSORY_SWATCHES, '常用:', (hex) => applyOutfitColor(hex, true));

    // 7. Certified 27 Template Dropdown
    const sel = document.getElementById('select-template');
    const groups = [
      { num: 1, title: '核心主角团 (8 位)' },
      { num: 2, title: '皇家与镇民 (11 位)' },
      { num: 3, title: '小马驹与伙伴 (8 位)' }
    ];
    groups.forEach(g => {
      const og = document.createElement('optgroup');
      og.label = g.title;
      CP.ROSTER.filter(r => r.group === g.num).forEach(r => {
        const opt = document.createElement('option');
        opt.value = r.id;
        opt.textContent = `${r.zhName} (${r.enName}) — ${r.tagline}`;
        og.appendChild(opt);
      });
      sel.appendChild(og);
    });
  }

  // Color Appliers (handling auto outline/shade & locks cleanly!)
  function applyCoatColor(hex, commit) {
    state.config.coat = hex;
    if (state.autoCoatOutline) {
      delete state.config.coatShade;
      delete state.config.coatOutline;
      delete state.config.coatFarOutline;
    }
    if (state.lockHornToCoat) {
      delete state.config.horn;
      setColorPair('col-horn', 'hex-horn', hex);
    }
    if (state.lockWingToCoat) {
      delete state.config.wingColor;
      setColorPair('col-wing', 'hex-wing', hex);
    }
    setColorPair('col-coat', 'hex-coat', hex);
    if (commit) markDirty(true);
    else markDirtyDebouncedHistory();
  }

  function applyMagicColor(hex, commit) {
    state.config.magicColor = hex;
    state.config.magicLight = mixWithWhite(hex, 0.50);
    setColorPair('col-magic', 'hex-magic', hex);
    if (commit) markDirty(true);
    else markDirtyDebouncedHistory();
  }

  function applyManeColor(slot, hex, commit) {
    if (slot === 1) {
      state.config.mane = hex;
      delete state.config.maneShade;
      delete state.config.maneOutline;
      setColorPair('col-mane', 'hex-mane', hex);
      if (state.lockManeSub) {
        state.config.mane2 = hex;
        state.config.mane3 = hex;
        delete state.config.mane2Shade; delete state.config.mane2Outline;
        delete state.config.mane3Shade; delete state.config.mane3Outline;
        setColorPair('col-mane2', 'hex-mane2', hex);
        setColorPair('col-mane3', 'hex-mane3', hex);
      }
    } else if (slot === 2) {
      state.config.mane2 = hex;
      delete state.config.mane2Shade;
      delete state.config.mane2Outline;
      setColorPair('col-mane2', 'hex-mane2', hex);
    } else if (slot === 3) {
      state.config.mane3 = hex;
      delete state.config.mane3Shade;
      delete state.config.mane3Outline;
      setColorPair('col-mane3', 'hex-mane3', hex);
    } else if (slot === 4) {
      state.config.mane4 = hex;
      delete state.config.mane4Shade; delete state.config.mane4Outline;
      setColorPair('col-mane4', 'hex-mane4', hex);
    } else if (slot === 5) {
      state.config.mane5 = hex;
      delete state.config.mane5Shade; delete state.config.mane5Outline;
      setColorPair('col-mane5', 'hex-mane5', hex);
    } else if (slot === 6) {
      state.config.mane6 = hex;
      delete state.config.mane6Shade; delete state.config.mane6Outline;
      setColorPair('col-mane6', 'hex-mane6', hex);
    }
    if (commit) markDirty(true);
    else markDirtyDebouncedHistory();
  }

  function applyHatColor(hex, commit) {
    state.config.hatColor = hex;
    ['hatShade', 'bowShade', 'tiaraShade', 'regaliaShade', 'hatOutline', 'bowOutline', 'tiaraOutline', 'regaliaOutline', 'headbandOutline'].forEach(k => delete state.config[k]);
    setColorPair('col-hat', 'hex-hat', hex);
    if (commit) markDirty(true);
    else markDirtyDebouncedHistory();
  }

  function applyOutfitColor(hex, commit) {
    state.config.outfitColor = hex;
    ['outfitShade', 'cloakShade', 'dressShade', 'yokeShade', 'regaliaShade', 'jewelryShade', 'outfitOutline', 'cloakOutline', 'dressOutline', 'yokeOutline', 'regaliaOutline', 'jewelryOutline'].forEach(k => delete state.config[k]);
    setColorPair('col-outfit', 'hex-outfit', hex);
    if (commit) markDirty(true);
    else markDirtyDebouncedHistory();
  }

  // Sync all DOM controls from current state
  function syncAllControls() {
    const c = state.config;
    document.getElementById('input-zh-name').value = state.zhName;
    document.getElementById('input-en-name').value = state.enName;
    document.getElementById('stage-name-pixel').textContent = state.zhName || state.enName || '无名小马';

    // Archetypes & Species
    document.querySelectorAll('#arch-grid .arch-card').forEach(el => {
      el.classList.toggle('active', el.dataset.val === (c.bodyArchetype || 'mare'));
    });
    const isSpecialArch = c.bodyArchetype === 'baby_dragon' || c.bodyArchetype === 'draconequus';
    document.getElementById('special-arch-note').classList.toggle('hidden', !isSpecialArch);
    document.getElementById('row-stallion-extra').classList.toggle('hidden', c.bodyArchetype !== 'stallion');
    document.getElementById('row-zebra-extra').classList.toggle('hidden', isSpecialArch);
    document.getElementById('chk-zebra-stripes').checked = !!c.zebraStripes;
    document.getElementById('wrap-stripes-col').classList.toggle('hidden', !c.zebraStripes);
    document.getElementById('chk-fetlocks').checked = !!c.fetlocks;
    document.getElementById('wrap-fetlocks-col').classList.toggle('hidden', !c.fetlocks);
    setColorPair('col-fetlocks', 'hex-fetlocks', c.fetlocks || '#fff8ac');
    setColorPair('col-stripes', 'hex-stripes', c.stripes || '#6b6978');

    document.querySelectorAll('#species-row .pill-btn').forEach(el => {
      el.classList.toggle('active', el.dataset.val === (c.species || 'earth'));
    });

    // Coat & outline
    const pal = PT.buildPTPalette(c);
    setColorPair('col-coat', 'hex-coat', c.coat);
    setColorPair('col-coat-shade', 'hex-coat-shade', c.coatShade || pal.s);
    setColorPair('col-coat-outline', 'hex-coat-outline', c.coatOutline || pal.o);
    document.getElementById('chk-auto-coat-outline').checked = state.autoCoatOutline;
    document.getElementById('wrap-coat-shade').classList.toggle('hidden', state.autoCoatOutline);
    document.getElementById('wrap-coat-outline').classList.toggle('hidden', state.autoCoatOutline);

    // Horn & Wing locks/colors + on-demand magic preview toggle
    const hasHorn = !isSpecialArch && resolveEffectiveHorn(c) !== 'none';
    if (!hasHorn) state.magicPreview = false;
    document.getElementById('chk-lock-horn').checked = state.lockHornToCoat;
    document.getElementById('wrap-horn-col').classList.toggle('disabled', state.lockHornToCoat);
    setColorPair('col-horn', 'hex-horn', state.lockHornToCoat ? c.coat : (c.horn || c.coat));

    const magicPrevBtn = document.getElementById('btn-magic-preview');
    if (magicPrevBtn) {
      magicPrevBtn.disabled = !hasHorn;
      magicPrevBtn.classList.toggle('active', !!(state.magicPreview && hasHorn));
      magicPrevBtn.style.opacity = hasHorn ? '1' : '0.45';
    }
    document.getElementById('chk-horn-glow').checked = !!(state.magicPreview && hasHorn);
    document.getElementById('wrap-magic-col').classList.toggle('disabled', !hasHorn);
    setColorPair('col-magic', 'hex-magic', c.magicColor || '#7dd1f5');

    document.getElementById('chk-lock-wing').checked = state.lockWingToCoat;
    document.getElementById('wrap-wing-col').classList.toggle('disabled', state.lockWingToCoat);
    setColorPair('col-wing', 'hex-wing', state.lockWingToCoat ? c.coat : (c.wingColor || c.coat));

    // Mane & Tail colors
    document.getElementById('chk-lock-mane').checked = state.lockManeSub;
    document.getElementById('wrap-mane2').classList.toggle('disabled', state.lockManeSub);
    document.getElementById('wrap-mane3').classList.toggle('disabled', state.lockManeSub);
    setColorPair('col-mane', 'hex-mane', c.mane);
    setColorPair('col-mane2', 'hex-mane2', c.mane2 || c.mane);
    setColorPair('col-mane3', 'hex-mane3', c.mane3 || c.mane2 || c.mane);
    setColorPair('col-mane4', 'hex-mane4', c.mane4 || '#4bd200');
    setColorPair('col-mane5', 'hex-mane5', c.mane5 || '#2e92c7');
    setColorPair('col-mane6', 'hex-mane6', c.mane6 || '#630b91');

    // Template style notices if current mane/tail is a special certified-only style
    const maneInCat = CAT.manes.some(m => m.id === c.maneStyle);
    const maneNote = document.getElementById('mane-template-note');
    maneNote.classList.toggle('hidden', maneInCat);
    if (!maneInCat) {
      document.getElementById('mane-template-text').textContent = `✨ 当前保留了认证角色专属发型「${c.maneStyle}」，你也可以点击下方任意 15 款精选发型进行替换！`;
    }
    const tailInCat = CAT.tails.some(t => t.id === c.tailStyle);
    const tailNote = document.getElementById('tail-template-note');
    tailNote.classList.toggle('hidden', tailInCat);
    if (!tailInCat) {
      document.getElementById('tail-template-text').textContent = `✨ 当前保留了认证角色专属尾巴「${c.tailStyle}」，你也可以点击下方任意 15 款精选尾巴进行替换！`;
    }

    // Ethereal sparkle
    document.querySelectorAll('#ethereal-row .pill-btn').forEach(el => {
      el.classList.toggle('active', el.dataset.ethereal === (c.etherealMane || ''));
    });

    // Face
    document.getElementById('chk-eyelash').checked = !!c.eyelash;
    setColorPair('col-eye', 'hex-eye', c.eye);
    setColorPair('col-eyeshadow', 'hex-eyeshadow', c.eyeshadow || '#b8e1f0');
    const earSt = (c.earState === 'down' || c.earState === 'half') ? c.earState : 'up';
    document.querySelectorAll('.ear-btn, #ear-state-row .pill-btn').forEach(el => {
      el.classList.toggle('active', el.dataset.ear === earSt);
    });
    document.getElementById('chk-freckles').checked = !!c.freckles;
    document.getElementById('wrap-freckles-col').classList.toggle('disabled', !c.freckles);
    setColorPair('col-freckles', 'hex-freckles', c.freckles || '#ffffff');

    // Items
    setColorPair('col-hat', 'hex-hat', resolveHatColor(c));
    setColorPair('col-glasses', 'hex-glasses', c.glassesFrame || '#15b0df');
    setColorPair('col-scarf', 'hex-scarf', c.scarfColor || '#e0485c');
    setColorPair('col-scarf-stripe', 'hex-scarf-stripe', c.scarfStripe || '#ffe384');
    setColorPair('col-accent', 'hex-accent', resolveAccentColor(c));
    setColorPair('col-outfit', 'hex-outfit', resolveOutfitColor(c));

    document.querySelectorAll('#glasses-row .pill-btn').forEach(el => {
      el.classList.toggle('active', el.dataset.val === (c.glassesStyle || ''));
    });
    document.querySelectorAll('#neck-row .pill-btn').forEach(el => {
      el.classList.toggle('active', el.dataset.val === (c.neckStyle || ''));
    });
    document.querySelectorAll('#outfit-row .pill-btn').forEach(el => {
      el.classList.toggle('active', el.dataset.val === (c.outfitStyle || ''));
    });

    // Cutie Mark Colors
    setColorPair('col-mark1', 'hex-mark1', c.markColor1 || '#ff6eb4');
    setColorPair('col-mark2', 'hex-mark2', c.markColor2 || '#ffffff');
    setColorPair('col-mark3', 'hex-mark3', c.markColor3 || '#ffe585');

    updateStatusPill();
    updateJsonBox();
    refreshVisibleThumbnails();
    renderSavedOCStrip();
  }

  // Render My Saved Custom OCs strip
  function renderSavedOCStrip() {
    const list = Store.list();
    document.getElementById('oc-count').textContent = String(list.length);
    const strip = document.getElementById('oc-strip');
    strip.innerHTML = '';

    if (!list.length) {
      strip.innerHTML = '<div class="oc-empty">还没有已保存的原创小马，点击上方「💾 保存角色」就会出现在这里！</div>';
      return;
    }

    list.forEach(item => {
      const chip = document.createElement('div');
      chip.className = 'oc-chip' + (item.id === state.id && state.savedInStore ? ' active' : '');
      chip.title = `${item.zhName} (${item.enName || 'Custom OC'}) — 点击载入编辑`;

      const cv = document.createElement('canvas');
      cv.width = 64;
      cv.height = 64;
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const miniBank = new PT.PonyTownExactBank(item.config || {});
      ctx.drawImage(miniBank.getFrame('idle', 0, 'open', false, false, true, 0), 0, 0);

      const nm = document.createElement('div');
      nm.className = 'oc-chip-name';
      nm.textContent = item.zhName || '原创小马';

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'oc-chip-del';
      del.title = '删除此原创小马';
      del.textContent = '×';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!confirm(`确定要删除原创小马「${item.zhName}」吗？`)) return;
        Store.remove(item.id);
        if (state.id === item.id) {
          state.savedInStore = false;
          state.dirty = true;
          updateStatusPill();
        }
        renderSavedOCStrip();
        showToast(`已删除「${item.zhName}」`);
      });

      chip.appendChild(cv);
      chip.appendChild(nm);
      chip.appendChild(del);

      chip.addEventListener('click', () => {
        loadEntryIntoEditor(item, true);
        showToast(`已载入原创小马「${item.zhName}」`);
      });

      strip.appendChild(chip);
    });
  }

  function loadEntryIntoEditor(entry, isExistingCustom, appendRemixSuffix) {
    const id = isExistingCustom ? entry.id : ('oc_' + Date.now().toString(36));
    const cfg = prepareEditableConfig(entry.config, id);
    state.id = id;
    const baseZh = entry.zhName || '原创小马';
    state.zhName = appendRemixSuffix ? (baseZh + ' · 改') : baseZh;
    state.enName = entry.enName || 'Custom OC';
    state.config = cfg;
    state.autoCoatOutline = !cfg.coatOutline && !cfg.coatShade;
    state.lockHornToCoat = !cfg.horn || cfg.horn === cfg.coat;
    state.lockWingToCoat = !cfg.wingColor || cfg.wingColor === cfg.coat;
    state.lockManeSub = (cfg.mane2 === cfg.mane && cfg.mane3 === cfg.mane);
    state.savedInStore = !!isExistingCustom;
    state.dirty = !isExistingCustom && !!appendRemixSuffix;
    rebuildBank();
    pushHistory();
    syncAllControls();
  }

  function saveCurrentOC() {
    const zh = (state.zhName || '').trim() || '我的原创小马';
    const en = (state.enName || '').trim() || 'Custom Pony';
    state.zhName = zh;
    state.enName = en;
    const cfgCopy = cloneObj(state.config);
    cfgCopy.hornGlow = false;
    cfgCopy.name = `${zh} ${en}`.trim();
    const saved = Store.save({
      id: state.id || ('oc_' + Date.now().toString(36)),
      zhName: zh,
      enName: en,
      config: cfgCopy
    });
    state.id = saved.id;
    state.config.id = saved.id;
    state.savedInStore = true;
    state.dirty = false;
    Store.setActive(saved.id);
    updateStatusPill();
    renderSavedOCStrip();
    return saved;
  }

  // Wire all event listeners
  function bindEvents() {
    // Tab switcher
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + state.activeTab));
        refreshVisibleThumbnails();
      });
    });

    // Name inputs
    document.getElementById('input-zh-name').addEventListener('input', (e) => {
      state.zhName = e.target.value;
      document.getElementById('stage-name-pixel').textContent = state.zhName || state.enName || '无名小马';
      state.dirty = true;
      updateStatusPill();
      updateJsonBox();
    });
    document.getElementById('input-en-name').addEventListener('input', (e) => {
      state.enName = e.target.value;
      if (!state.zhName) {
        document.getElementById('stage-name-pixel').textContent = state.enName || '无名小马';
      }
      state.dirty = true;
      updateStatusPill();
      updateJsonBox();
    });

    // Preview studio controls
    document.querySelectorAll('.pose-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextPose = btn.dataset.pose;
        const prevPose = state.pose;
        state.pose = nextPose;
        state.boopTimer = 0;
        state.clickAction = null;
        state.actionStartT = performance.now() / 1000;
        const steps = buildPoseTransitionSteps(prevPose, nextPose);
        queuePreviewPoseSteps(steps);
        document.querySelectorAll('.pose-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    document.querySelectorAll('.expr-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.expr = btn.dataset.expr || 'normal';
        state.exprStartT = performance.now() / 1000;
        document.querySelectorAll('.expr-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    document.querySelectorAll('.ov-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.overlay;
        state.overlays[k] = !state.overlays[k];
        if (k === 'cry' && state.overlays.cry) state.overlays.tears = false;
        if (k === 'tears' && state.overlays.tears) state.overlays.cry = false;
        document.querySelectorAll('.ov-btn').forEach(b => b.classList.toggle('active', !!state.overlays[b.dataset.overlay]));
      });
    });

    const setEarStateUI = (nextEar) => {
      state.config.earState = (nextEar === 'down' || nextEar === 'half') ? nextEar : 'up';
      markDirty(true);
      syncAllControls();
    };
    document.querySelectorAll('.ear-btn, #ear-state-row .pill-btn').forEach(btn => {
      btn.addEventListener('click', () => setEarStateUI(btn.dataset.ear));
    });
    const onEarFlickClick = () => {
      triggerPreviewEarFlick();
    };
    document.getElementById('btn-ear-flick').addEventListener('click', onEarFlickClick);
    document.getElementById('btn-ear-flick-face').addEventListener('click', onEarFlickClick);

    document.getElementById('btn-magic-preview').addEventListener('click', () => {
      const isSpecial = state.config.bodyArchetype === 'baby_dragon' || state.config.bodyArchetype === 'draconequus';
      if (isSpecial || resolveEffectiveHorn(state.config) === 'none') return;
      state.magicPreview = !state.magicPreview;
      syncAllControls();
    });

    document.getElementById('btn-headturn').addEventListener('click', (e) => {
      state.headTurn = !state.headTurn;
      state.headTurnAnimTimer = 0.11;
      e.currentTarget.classList.toggle('active', state.headTurn);
    });

    document.querySelectorAll('.zoom-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.zoom = Number(btn.dataset.zoom);
        const cv = document.getElementById('preview-canvas');
        cv.width = 64 * state.zoom;
        cv.height = 64 * state.zoom;
        document.querySelectorAll('.zoom-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    document.querySelectorAll('.bg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.bg = btn.dataset.bg;
        const st = document.getElementById('preview-stage');
        st.classList.toggle('bg-meadow', state.bg === 'meadow');
        st.classList.toggle('bg-snow', state.bg === 'snow');
        document.querySelectorAll('.bg-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    document.getElementById('btn-flip').addEventListener('click', (e) => {
      state.facingRight = !state.facingRight;
      e.currentTarget.classList.toggle('active', state.facingRight);
    });

    document.getElementById('preview-stage').addEventListener('click', () => {
      // Silky-smooth context-aware official 击蹄 (boop) starting cleanly from frame 1 (ZERO stutter / ZERO mid-cycle jump!)
      const meta = PT.OFFICIAL_ACTION_META;
      const base = state.pose;
      const boopPose = (base === 'sit') ? 'boop_sit'
        : (base === 'lie') ? 'boop_lie'
        : (base === 'fly') ? 'boop_fly'
        : 'boop';
      const m = meta && (meta[boopPose] || meta.boop);
      state.poseQueue = [];
      state.poseTransTimer = 0;
      state.boopTimer = 0;
      if (m) {
        state.clickAction = {
          pose: boopPose,
          startT: performance.now() / 1000,
          stepDur: (m.dur || 40) / 1000,
          total: m.activeLen || m.total || 18
        };
      } else {
        state.boopTimer = 0.65;
      }
    });

    // Undo / Redo / Random / New / Save / Save & Play
    document.getElementById('btn-undo').addEventListener('click', () => {
      if (historyIdx > 0) {
        historyIdx--;
        restoreSnapshot(history[historyIdx]);
      }
    });
    document.getElementById('btn-redo').addEventListener('click', () => {
      if (historyIdx < history.length - 1) {
        historyIdx++;
        restoreSnapshot(history[historyIdx]);
      }
    });

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          if (historyIdx < history.length - 1) { historyIdx++; restoreSnapshot(history[historyIdx]); }
        } else {
          if (historyIdx > 0) { historyIdx--; restoreSnapshot(history[historyIdx]); }
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        if (historyIdx < history.length - 1) { historyIdx++; restoreSnapshot(history[historyIdx]); }
      }
    });

    document.getElementById('btn-random').addEventListener('click', () => {
      const rnd = Store.createRandomCustom();
      const id = state.savedInStore ? ('oc_' + Date.now().toString(36)) : (state.id || rnd.id);
      const cfg = prepareEditableConfig(rnd.config, id);
      state.id = id;
      state.zhName = rnd.zhName;
      state.enName = rnd.enName;
      state.config = cfg;
      state.autoCoatOutline = true;
      state.lockHornToCoat = true;
      state.lockWingToCoat = true;
      state.lockManeSub = false;
      state.savedInStore = false;
      state.dirty = true;
      rebuildBank();
      pushHistory();
      syncAllControls();
      showToast(`🎲 随机生成了「${state.zhName}」！`);
    });

    document.getElementById('btn-new').addEventListener('click', () => {
      const blank = Store.createBlankCustom();
      loadEntryIntoEditor(blank, false, false);
      showToast('✨ 已新建空白原创小马');
    });

    document.getElementById('btn-save').addEventListener('click', () => {
      const saved = saveCurrentOC();
      showToast(`💾 已保存「${saved.zhName}」到本地角色库！`);
    });

    document.getElementById('btn-save-play').addEventListener('click', () => {
      const saved = saveCurrentOC();
      window.location.href = 'ponyville-map.html?char=' + encodeURIComponent(saved.id);
    });

    // Body Tab color & toggle listeners
    bindColorPair('col-coat', 'hex-coat', applyCoatColor);
    bindColorPair('col-coat-shade', 'hex-coat-shade', (hex, commit) => {
      state.config.coatShade = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });
    bindColorPair('col-coat-outline', 'hex-coat-outline', (hex, commit) => {
      state.config.coatOutline = hex;
      delete state.config.coatFarOutline;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });

    document.getElementById('chk-auto-coat-outline').addEventListener('change', (e) => {
      state.autoCoatOutline = e.target.checked;
      if (state.autoCoatOutline) {
        delete state.config.coatShade;
        delete state.config.coatOutline;
        delete state.config.coatFarOutline;
      } else {
        const pal = PT.buildPTPalette(state.config);
        state.config.coatShade = pal.s;
        state.config.coatOutline = pal.o;
      }
      markDirty(true);
      syncAllControls();
    });

    document.getElementById('chk-fetlocks').addEventListener('change', (e) => {
      if (e.target.checked) {
        state.config.fetlocks = document.getElementById('col-fetlocks').value || '#fff8ac';
      } else {
        delete state.config.fetlocks;
        delete state.config.fetlocksShade;
        delete state.config.fetlocksOutline;
      }
      markDirty(true);
      syncAllControls();
    });
    bindColorPair('col-fetlocks', 'hex-fetlocks', (hex, commit) => {
      state.config.fetlocks = hex;
      delete state.config.fetlocksShade;
      delete state.config.fetlocksOutline;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });
    document.getElementById('chk-zebra-stripes').addEventListener('change', (e) => {
      state.config.zebraStripes = e.target.checked;
      if (e.target.checked && !state.config.stripes) {
        state.config.stripes = document.getElementById('col-stripes').value || '#6b6978';
      }
      markDirty(true);
      syncAllControls();
    });
    bindColorPair('col-stripes', 'hex-stripes', (hex, commit) => {
      state.config.stripes = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });

    document.getElementById('chk-lock-horn').addEventListener('change', (e) => {
      state.lockHornToCoat = e.target.checked;
      if (state.lockHornToCoat) {
        delete state.config.horn;
      } else {
        state.config.horn = document.getElementById('col-horn').value || state.config.coat;
      }
      markDirty(true);
      syncAllControls();
    });
    bindColorPair('col-horn', 'hex-horn', (hex, commit) => {
      state.lockHornToCoat = false;
      state.config.horn = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });

    document.getElementById('chk-horn-glow').addEventListener('change', (e) => {
      state.magicPreview = e.target.checked;
      if (e.target.checked && resolveEffectiveHorn(state.config) === 'none') {
        state.config.hornStyle = state.config.bodyArchetype === 'filly' ? 'tiny' : (state.config.bodyArchetype === 'tall_alicorn' ? 'royal' : 'plain');
        syncSpeciesFromParts(state.config);
        markDirty(true);
      }
      syncAllControls();
    });
    bindColorPair('col-magic', 'hex-magic', applyMagicColor);

    document.getElementById('chk-lock-wing').addEventListener('change', (e) => {
      state.lockWingToCoat = e.target.checked;
      if (state.lockWingToCoat) {
        delete state.config.wingColor;
      } else {
        state.config.wingColor = document.getElementById('col-wing').value || state.config.coat;
      }
      markDirty(true);
      syncAllControls();
    });
    bindColorPair('col-wing', 'hex-wing', (hex, commit) => {
      state.lockWingToCoat = false;
      state.config.wingColor = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });

    // Mane Tab listeners
    document.getElementById('chk-lock-mane').addEventListener('change', (e) => {
      state.lockManeSub = e.target.checked;
      if (state.lockManeSub) {
        applyManeColor(1, state.config.mane, true);
      }
      syncAllControls();
    });
    bindColorPair('col-mane', 'hex-mane', (h, c) => applyManeColor(1, h, c));
    bindColorPair('col-mane2', 'hex-mane2', (h, c) => applyManeColor(2, h, c));
    bindColorPair('col-mane3', 'hex-mane3', (h, c) => applyManeColor(3, h, c));
    bindColorPair('col-mane4', 'hex-mane4', (h, c) => applyManeColor(4, h, c));
    bindColorPair('col-mane5', 'hex-mane5', (h, c) => applyManeColor(5, h, c));
    bindColorPair('col-mane6', 'hex-mane6', (h, c) => applyManeColor(6, h, c));

    document.getElementById('btn-apply-rainbow').addEventListener('click', () => {
      state.lockManeSub = false;
      state.config.mane = '#ff4a3b';
      state.config.mane2 = '#ff7700';
      state.config.mane3 = '#fffb9b';
      state.config.mane4 = '#4bd200';
      state.config.mane5 = '#2e92c7';
      state.config.mane6 = '#630b91';
      ['maneShade','maneOutline','mane2Shade','mane2Outline','mane3Shade','mane3Outline','mane4Shade','mane4Outline','mane5Shade','mane5Outline','mane6Shade','mane6Outline'].forEach(k => delete state.config[k]);
      markDirty(true);
      syncAllControls();
      showToast('🌈 已应用经典彩虹 6 色鬃毛配色！');
    });

    document.querySelectorAll('#ethereal-row .pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.config.etherealMane = btn.dataset.ethereal;
        markDirty(true);
        syncAllControls();
      });
    });

    // Tail Tab quick sync buttons
    document.getElementById('btn-tail-sync-solid').addEventListener('click', () => {
      state.lockManeSub = true;
      applyManeColor(1, state.config.mane, true);
      syncAllControls();
      showToast('🎨 已将鬃毛与尾巴统一为纯主色');
    });
    document.getElementById('btn-tail-match-mane').addEventListener('click', () => {
      const tailToMane = (CAT && CAT.tailToMane) || {
        breezy: 'breezy', sleek: 'bangs', poofy: 'poofy', rainbow_spiky: 'rainbow_spiky',
        long_sweep: 'fluttershy', spiral_curl: 'rarity', tied: 'applejack', messy: 'messy',
        royal_luna: 'royal_luna', royal_celestia: 'royal_celestia', straight: 'maud',
        jagged: 'limestone', zebra_tuft: 'mohawk', braided: 'spa_bun', stubby: 'messy', none: 'none'
      };
      const mapped = tailToMane[state.config.tailStyle];
      if (mapped) {
        state.config.maneStyle = mapped;
        markDirty(true);
        syncAllControls();
        showToast('🔗 已自动搭配同系列发型！');
      }
    });

    // Face Tab listeners
    document.getElementById('chk-eyelash').addEventListener('change', (e) => {
      state.config.eyelash = e.target.checked;
      if (!e.target.checked && state.config.eyeStyle === 'mare') {
        state.config.eyeStyle = 'classic';
      } else if (e.target.checked && (state.config.eyeStyle === 'classic' || state.config.eyeStyle === 'stallion_calm')) {
        state.config.eyeStyle = 'mare';
      }
      markDirty(true);
      syncAllControls();
    });
    bindColorPair('col-eye', 'hex-eye', (hex, commit) => {
      state.config.eye = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });
    bindColorPair('col-eyeshadow', 'hex-eyeshadow', (hex, commit) => {
      state.config.eyeshadow = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });
    document.getElementById('chk-freckles').addEventListener('change', (e) => {
      state.config.freckles = e.target.checked ? (document.getElementById('col-freckles').value || '#ffffff') : '';
      markDirty(true);
      syncAllControls();
    });
    bindColorPair('col-freckles', 'hex-freckles', (hex, commit) => {
      state.config.freckles = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });

    // Items Tab color listeners
    bindColorPair('col-hat', 'hex-hat', applyHatColor);
    bindColorPair('col-glasses', 'hex-glasses', (hex, commit) => {
      if (state.config.glassesStyle) {
        state.config.glassesFrame = hex;
      }
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });
    bindColorPair('col-scarf', 'hex-scarf', (hex, commit) => {
      state.config.scarfColor = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });
    bindColorPair('col-scarf-stripe', 'hex-scarf-stripe', (hex, commit) => {
      state.config.scarfStripe = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });
    bindColorPair('col-accent', 'hex-accent', (hex, commit) => {
      state.config.accentColor = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });
    bindColorPair('col-outfit', 'hex-outfit', applyOutfitColor);

    // Extra Tab listeners
    bindColorPair('col-mark1', 'hex-mark1', (hex, commit) => {
      state.config.markColor1 = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });
    bindColorPair('col-mark2', 'hex-mark2', (hex, commit) => {
      state.config.markColor2 = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });
    bindColorPair('col-mark3', 'hex-mark3', (hex, commit) => {
      state.config.markColor3 = hex;
      if (commit) markDirty(true); else markDirtyDebouncedHistory();
    });
    document.getElementById('btn-mark-from-mane').addEventListener('click', () => {
      state.config.markColor1 = state.config.mane;
      state.config.markColor2 = '#ffffff';
      state.config.markColor3 = state.config.mane2 || state.config.mane;
      markDirty(true);
      syncAllControls();
      showToast('🎨 已将可爱标志配色同步为当前鬃毛色');
    });

    document.getElementById('btn-load-template').addEventListener('click', () => {
      const id = document.getElementById('select-template').value;
      const found = CP.getById(id);
      if (!found) return;
      loadEntryIntoEditor(found, false, true);
      showToast(`🌟 已载入认证角色「${found.zhName}」作为修改模板！`);
    });

    document.getElementById('btn-copy-json').addEventListener('click', () => {
      const box = document.getElementById('json-box');
      const txt = box.value;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => showToast('📋 已复制角色 JSON 配方！')).catch(() => {
          box.select();
          document.execCommand('copy');
          showToast('📋 已复制角色 JSON 配方！');
        });
      } else {
        box.select();
        document.execCommand('copy');
        showToast('📋 已复制角色 JSON 配方！');
      }
    });

    document.getElementById('btn-import-json').addEventListener('click', () => {
      const raw = document.getElementById('json-box').value.trim();
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        const rawCfg = parsed.config && typeof parsed.config === 'object' ? parsed.config : parsed;
        if (!rawCfg || typeof rawCfg !== 'object') throw new Error('格式不正确');
        const newId = state.id || ('oc_' + Date.now().toString(36));
        state.zhName = parsed.zhName || rawCfg.name || state.zhName;
        state.enName = parsed.enName || state.enName;
        state.config = prepareEditableConfig(rawCfg, newId);
        state.autoCoatOutline = !state.config.coatOutline && !state.config.coatShade;
        state.lockHornToCoat = !state.config.horn || state.config.horn === state.config.coat;
        state.lockWingToCoat = !state.config.wingColor || state.config.wingColor === state.config.coat;
        state.dirty = true;
        rebuildBank();
        pushHistory();
        syncAllControls();
        showToast('📥 JSON 导入成功！');
      } catch (err) {
        showToast('⚠️ JSON 格式解析失败，请检查括号与引号');
      }
    });

    document.getElementById('btn-export-png').addEventListener('click', () => {
      const out = document.createElement('canvas');
      out.width = 256;
      out.height = 256;
      const octx = out.getContext('2d');
      octx.imageSmoothingEnabled = false;
      const opts = (state.expr !== 'normal' || state.headTurn)
        ? { expr: state.expr, headTurn: state.headTurn }
        : undefined;
      const img = bank.getFrame(state.pose, 0, 'open', false, state.facingRight, true, 0, opts);
      octx.drawImage(img, 0, 0, 64, 64, 0, 0, 256, 256);
      const dataUrl = out.toDataURL('image/png');
      const native = window.PonyChatAndroid;
      if (native && typeof native.saveBase64Image === 'function') {
        const asciiName = String(state.enName || state.zhName || 'pony')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 40) || 'pony';
        native.saveBase64Image(`${asciiName}-transparent-4x.png`, dataUrl);
        showToast('🖼️ 正在保存 256×256 透明像素 PNG…');
        return;
      }
      const link = document.createElement('a');
      link.download = (state.zhName || 'my-pony').replace(/[\\/:*?"<>|]/g, '_') + '_4x.png';
      link.href = dataUrl;
      link.click();
      showToast('🖼️ 已导出 256×256 透明像素 PNG！');
    });

    // Mobile Draggable Floating Live Preview & Responsive Pose Drawer
    const poseDrawer = document.getElementById('pose-drawer');
    if (poseDrawer && (window.innerWidth <= 768 || (window.innerWidth <= 1020 && window.innerHeight <= 540))) {
      poseDrawer.open = false;
    }

    if (window.PonyCreatorFloat && typeof window.PonyCreatorFloat.initFloatingPreview === 'function') {
      window.PonyCreatorFloat.initFloatingPreview({
        state,
        showToast
      });
    }
  }

  const { animate, captureAnimation } = window.createPonyCreatorPreview(PT, state, () => bank, resolveEffectiveHorn);
  window.bindPonyCreatorExport(state, captureAnimation);

  // Initial Boot (supports ?from=<charId>)
  function init() {
    buildAllStaticControls();
    bindEvents();

    let fromId = '';
    try {
      const params = new URLSearchParams(window.location.search);
      fromId = params.get('from') || '';
    } catch (e) {}

    if (fromId) {
      const hit = CP.getById(fromId);
      if (hit) {
        const isExistingCustom = !!hit.isCustom;
        loadEntryIntoEditor(hit, isExistingCustom, !isExistingCustom);
        if (!isExistingCustom) {
          document.getElementById('select-template').value = hit.id;
          showToast(`🌟 已基于「${hit.zhName}」打开工坊！`);
        } else {
          showToast(`🐴 已载入你的原创小马「${hit.zhName}」`);
        }
        requestAnimationFrame(animate);
        return;
      }
    }

    const blank = Store.createBlankCustom();
    loadEntryIntoEditor(blank, false, false);
    requestAnimationFrame(animate);
  }

  if (window.PonyChatAndroid) {
    document.body.classList.add('android-app');
    const backBtn = document.getElementById('btn-android-back');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        if (typeof window.PonyChatAndroid.close === 'function') window.PonyChatAndroid.close();
      });
    }
  }
  init();
})();
