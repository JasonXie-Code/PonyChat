(function (global) {
  'use strict';

  const STORAGE_ENABLED_KEY = 'ponychat_creator_float_preview_v1';
  const STORAGE_LAYOUT_KEY = 'ponychat_creator_float_layout_v1';
  const DRAG_THRESHOLD_PX = 6;
  const EDGE_MARGIN_PX = 8;
  const DEFAULT_TOP_OFFSET_PX = 50;
  const STAGE_HIDDEN_BOTTOM_PX = 72;
  const SIZE_COMPACT_PX = 128;
  const SIZE_LARGE_PX = 192;

  function clamp(value, min, max) {
    if (max < min) return min;
    return Math.min(max, Math.max(min, value));
  }

  function isStackedMobileViewport(win) {
    const w = win.innerWidth || 0;
    const h = win.innerHeight || 0;
    return w <= 1020 && !(w > h && h <= 540);
  }

  function readCssPx(doc, varName) {
    try {
      const root = doc.documentElement;
      if (!root) return 0;
      const raw = (global.getComputedStyle ? global.getComputedStyle(root).getPropertyValue(varName) : '') || '';
      const n = parseFloat(raw);
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch (e) {
      return 0;
    }
  }

  function readSafeInsets(doc) {
    return {
      top: readCssPx(doc, '--safe-top'),
      right: readCssPx(doc, '--safe-right'),
      bottom: readCssPx(doc, '--safe-bottom'),
      left: readCssPx(doc, '--safe-left')
    };
  }

  function readEnabledPref(storage) {
    try {
      const raw = storage && storage.getItem(STORAGE_ENABLED_KEY);
      if (raw === '0' || raw === 'false') return false;
      return true;
    } catch (e) {
      return true;
    }
  }

  function writeEnabledPref(storage, enabled) {
    try {
      if (storage) storage.setItem(STORAGE_ENABLED_KEY, enabled ? '1' : '0');
    } catch (e) {}
  }

  function readLayoutPref(storage) {
    try {
      const raw = storage && storage.getItem(STORAGE_LAYOUT_KEY);
      if (!raw) return { pos: null, large: false };
      const parsed = JSON.parse(raw);
      const pos = parsed && Number.isFinite(parsed.x) && Number.isFinite(parsed.y)
        ? { x: Math.round(parsed.x), y: Math.round(parsed.y) }
        : null;
      return { pos, large: !!(parsed && parsed.large) };
    } catch (e) {
      return { pos: null, large: false };
    }
  }

  function writeLayoutPref(storage, layout) {
    try {
      if (!storage) return;
      const payload = { large: !!layout.large };
      if (layout.pos && Number.isFinite(layout.pos.x) && Number.isFinite(layout.pos.y)) {
        payload.x = Math.round(layout.pos.x);
        payload.y = Math.round(layout.pos.y);
      }
      storage.setItem(STORAGE_LAYOUT_KEY, JSON.stringify(payload));
    } catch (e) {}
  }

  function computeClampedPosition(pos, dockW, dockH, viewportW, viewportH, insets) {
    const safe = insets || { top: 0, right: 0, bottom: 0, left: 0 };
    const minX = safe.left + EDGE_MARGIN_PX;
    const maxX = Math.max(minX, viewportW - safe.right - dockW - EDGE_MARGIN_PX);
    const minY = safe.top + EDGE_MARGIN_PX;
    const maxY = Math.max(minY, viewportH - safe.bottom - dockH - EDGE_MARGIN_PX);

    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
      return {
        x: maxX,
        y: clamp(minY + DEFAULT_TOP_OFFSET_PX, minY, maxY),
        minX, maxX, minY, maxY
      };
    }

    return {
      x: clamp(pos.x, minX, maxX),
      y: clamp(pos.y, minY, maxY),
      minX, maxX, minY, maxY
    };
  }

  function initFloatingPreview(options) {
    const opts = options || {};
    const win = opts.win || global;
    const doc = opts.doc || win.document;
    const storage = opts.storage !== undefined ? opts.storage : (function () {
      try { return win.localStorage; } catch (e) { return null; }
    })();
    const state = opts.state || {};
    const showToast = typeof opts.showToast === 'function' ? opts.showToast : function () {};

    const floatDock = doc.getElementById('floating-preview-dock');
    const floatCanvas = doc.getElementById('float-preview-canvas');
    const floatStage = doc.getElementById('float-stage');
    const floatName = doc.getElementById('float-pony-name');
    const floatBgBtn = doc.getElementById('btn-float-bg');
    const floatFlipBtn = doc.getElementById('btn-float-flip');
    const floatUndoBtn = doc.getElementById('btn-float-undo');
    const floatSaveBtn = doc.getElementById('btn-float-save');
    const floatSizeBtn = doc.getElementById('btn-float-size');
    const floatCloseBtn = doc.getElementById('btn-float-close');
    const floatHintEl = doc.getElementById('mobile-float-hint');
    const mainStage = doc.getElementById('preview-stage');
    const mainUndoBtn = doc.getElementById('btn-undo');
    const mainNameEl = doc.getElementById('stage-name-pixel');
    const toggleInputs = Array.from(doc.querySelectorAll('[data-float-preview-toggle]'));

    if (!floatDock || !mainStage) {
      return null;
    }

    let enabled = readEnabledPref(storage);
    const savedLayout = readLayoutPref(storage);
    let savedPos = savedLayout.pos;
    let isLarge = savedLayout.large;
    let currentLeft = 0;
    let currentTop = 0;
    let dragState = null;
    let suppressStageClickUntil = 0;
    let scrollRaf = 0;

    const bgOrder = ['white', 'meadow', 'snow'];
    const bgLabels = {
      white: { icon: 'sun', text: '纯白' },
      meadow: { icon: 'leaf', text: '草地' },
      snow: { icon: 'snowflake', text: '雪地' }
    };

    function getViewportSize() {
      const docEl = doc.documentElement;
      const vw = Math.min(
        win.innerWidth || (docEl && docEl.clientWidth) || 390,
        (docEl && docEl.clientWidth) || win.innerWidth || 390
      );
      const vh = win.innerHeight || (docEl && docEl.clientHeight) || 800;
      return { vw, vh };
    }

    function measureDockSize() {
      const ow = floatDock.offsetWidth || 0;
      const oh = floatDock.offsetHeight || 0;
      if (ow > 20 && oh > 20) return { w: ow, h: oh };
      const rect = floatDock.getBoundingClientRect ? floatDock.getBoundingClientRect() : null;
      const fallbackW = isLarge ? 210 : 146;
      const fallbackH = isLarge ? 268 : 204;
      const w = rect && rect.width > 20 ? rect.width : fallbackW;
      const h = rect && rect.height > 20 ? rect.height : fallbackH;
      return { w, h };
    }

    function applySize() {
      floatDock.classList.toggle('size-lg', isLarge);
      const px = isLarge ? SIZE_LARGE_PX : SIZE_COMPACT_PX;
      if (floatCanvas && (floatCanvas.width !== px || floatCanvas.height !== px)) {
        floatCanvas.width = px;
        floatCanvas.height = px;
      }
      if (floatSizeBtn) {
        floatSizeBtn.textContent = isLarge ? '3x' : '2x';
        floatSizeBtn.setAttribute('aria-pressed', String(isLarge));
        floatSizeBtn.title = isLarge ? '切换为紧凑 2x 大小' : '放大为 3x 细节预览';
      }
    }

    function applyPosition(overridePos) {
      const { vw, vh } = getViewportSize();
      const { w, h } = measureDockSize();
      const insets = readSafeInsets(doc);
      const posToUse = overridePos !== undefined ? overridePos : savedPos;
      const clamped = computeClampedPosition(posToUse, w, h, vw, vh, insets);
      currentLeft = Math.round(clamped.x);
      currentTop = Math.round(clamped.y);
      floatDock.style.left = currentLeft + 'px';
      floatDock.style.top = currentTop + 'px';
      return clamped;
    }

    function computeStageOutOfView() {
      if (!mainStage.getBoundingClientRect) return false;
      const rect = mainStage.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return false;
      const { vh } = getViewportSize();
      return rect.bottom < STAGE_HIDDEN_BOTTOM_PX || rect.top > vh;
    }

    function syncToggleControls() {
      toggleInputs.forEach(input => {
        input.checked = enabled;
        input.setAttribute('aria-checked', String(enabled));
      });
      if (floatHintEl) {
        floatHintEl.textContent = enabled ? '开启中 · 可自由拖动位置' : '已关闭';
      }
    }

    function syncMeta() {
      if (floatStage) {
        floatStage.classList.toggle('bg-meadow', state.bg === 'meadow');
        floatStage.classList.toggle('bg-snow', state.bg === 'snow');
      }
      if (floatBgBtn) {
        const meta = bgLabels[state.bg] || { icon: 'layers', text: '背景' };
        const iconHtml = win.PonyChatIcons ? win.PonyChatIcons.svg(meta.icon) : '';
        floatBgBtn.innerHTML = iconHtml || meta.text;
        floatBgBtn.title = '切换预览背景（当前：' + meta.text + '）';
      }
      if (floatFlipBtn) {
        floatFlipBtn.classList.toggle('active', !!state.facingRight);
      }
      if (floatName && mainNameEl) {
        floatName.textContent = mainNameEl.textContent || state.zhName || '原创小马';
      }
      if (floatUndoBtn && mainUndoBtn) {
        floatUndoBtn.disabled = mainUndoBtn.disabled;
      }
    }

    function updateVisibility() {
      const stacked = isStackedMobileViewport(win);
      const stageOut = computeStageOutOfView();
      const show = stacked && enabled && stageOut;
      const wasVisible = floatDock.classList.contains('visible');
      floatDock.classList.toggle('visible', show);
      floatDock.setAttribute('aria-hidden', String(!show));
      if (show) {
        syncMeta();
        if (!wasVisible || !dragState) {
          applyPosition();
        }
      }
      return show;
    }

    function setEnabled(nextEnabled, optsSet) {
      const next = !!nextEnabled;
      const silent = !!(optsSet && optsSet.silent);
      enabled = next;
      writeEnabledPref(storage, enabled);
      syncToggleControls();
      const visibleNow = updateVisibility();
      if (!silent) {
        if (!enabled) {
          showToast('已关闭悬浮预览，可随时通过「悬浮预览」开关重新开启');
        } else if (visibleNow) {
          showToast('已开启悬浮预览，按住小马即可自由拖动位置');
        } else {
          showToast('已开启悬浮预览，向下滚动编辑参数时自动悬浮显示');
        }
      }
      return enabled;
    }

    function toggleSize() {
      isLarge = !isLarge;
      applySize();
      applyPosition();
      writeLayoutPref(storage, { pos: savedPos, large: isLarge });
    }

    function endDrag(commitPosition) {
      if (!dragState) return;
      const st = dragState;
      dragState = null;
      floatDock.classList.remove('dragging');
      if (st.captured && st.captureTarget && typeof st.captureTarget.releasePointerCapture === 'function') {
        try { st.captureTarget.releasePointerCapture(st.pointerId); } catch (e) {}
      }
      if (st.moved) {
        suppressStageClickUntil = (win.performance ? win.performance.now() : Date.now()) + 280;
        if (commitPosition) {
          savedPos = { x: currentLeft, y: currentTop };
          writeLayoutPref(storage, { pos: savedPos, large: isLarge });
        }
      }
    }

    function onPointerDown(e) {
      if (!floatDock.classList.contains('visible')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target && typeof e.target.closest === 'function' && e.target.closest('button')) return;

      const rect = floatDock.getBoundingClientRect ? floatDock.getBoundingClientRect() : null;
      const startLeft = rect ? rect.left : currentLeft;
      const startTop = rect ? rect.top : currentTop;
      const { vw, vh } = getViewportSize();
      const { w, h } = measureDockSize();
      const insets = readSafeInsets(doc);
      const bounds = computeClampedPosition({ x: startLeft, y: startTop }, w, h, vw, vh, insets);

      dragState = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startLeft: bounds.x,
        startTop: bounds.y,
        minX: bounds.minX,
        maxX: bounds.maxX,
        minY: bounds.minY,
        maxY: bounds.maxY,
        moved: false,
        captured: false,
        captureTarget: floatDock
      };
    }

    function onPointerMove(e) {
      if (!dragState || (dragState.pointerId !== undefined && e.pointerId !== dragState.pointerId)) return;
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      if (!dragState.moved) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        dragState.moved = true;
        floatDock.classList.add('dragging');
        if (!dragState.captured && typeof floatDock.setPointerCapture === 'function' && dragState.pointerId !== undefined) {
          try {
            floatDock.setPointerCapture(dragState.pointerId);
            dragState.captured = true;
          } catch (err) {}
        }
      }
      if (typeof e.preventDefault === 'function') e.preventDefault();
      currentLeft = Math.round(clamp(dragState.startLeft + dx, dragState.minX, dragState.maxX));
      currentTop = Math.round(clamp(dragState.startTop + dy, dragState.minY, dragState.maxY));
      floatDock.style.left = currentLeft + 'px';
      floatDock.style.top = currentTop + 'px';
    }

    function onPointerUp(e) {
      if (!dragState || (dragState.pointerId !== undefined && e.pointerId !== dragState.pointerId)) return;
      endDrag(true);
    }

    function onPointerCancel(e) {
      if (!dragState || (dragState.pointerId !== undefined && e.pointerId !== dragState.pointerId)) return;
      endDrag(true);
    }

    // Bind toggle switches
    toggleInputs.forEach(input => {
      input.addEventListener('change', () => {
        setEnabled(input.checked);
      });
    });

    // Bind drag events on floating card (stage + header)
    floatDock.addEventListener('pointerdown', onPointerDown);
    win.addEventListener('pointermove', onPointerMove, { passive: false });
    win.addEventListener('pointerup', onPointerUp);
    win.addEventListener('pointercancel', onPointerCancel);
    floatDock.addEventListener('lostpointercapture', () => endDrag(true));

    // Tap stage to boop (suppressed right after a drag)
    if (floatStage) {
      floatStage.addEventListener('click', (e) => {
        const now = win.performance ? win.performance.now() : Date.now();
        if (now < suppressStageClickUntil) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        mainStage.click();
      });
    }

    if (floatSizeBtn) {
      floatSizeBtn.addEventListener('click', toggleSize);
    }

    if (floatCloseBtn) {
      floatCloseBtn.addEventListener('click', () => {
        setEnabled(false);
      });
    }

    if (floatFlipBtn) {
      floatFlipBtn.addEventListener('click', () => {
        const btn = doc.getElementById('btn-flip');
        if (btn) btn.click();
        syncMeta();
      });
    }

    if (floatBgBtn) {
      floatBgBtn.addEventListener('click', () => {
        const nextBg = bgOrder[(bgOrder.indexOf(state.bg) + 1) % bgOrder.length];
        const targetBtn = doc.querySelector('.bg-btn[data-bg="' + nextBg + '"]');
        if (targetBtn) targetBtn.click();
        syncMeta();
      });
    }

    if (floatUndoBtn) {
      floatUndoBtn.addEventListener('click', () => {
        if (mainUndoBtn && !mainUndoBtn.disabled) mainUndoBtn.click();
        syncMeta();
      });
    }

    if (floatSaveBtn) {
      floatSaveBtn.addEventListener('click', () => {
        const btn = doc.getElementById('btn-save');
        if (btn) btn.click();
      });
    }

    const scheduleVisibilityCheck = () => {
      if (scrollRaf) return;
      const raf = typeof win.requestAnimationFrame === 'function'
        ? win.requestAnimationFrame.bind(win)
        : (fn) => win.setTimeout(fn, 16);
      scrollRaf = raf(() => {
        scrollRaf = 0;
        updateVisibility();
      });
    };

    if (typeof win.IntersectionObserver === 'function') {
      const io = new win.IntersectionObserver(() => {
        updateVisibility();
      }, { threshold: [0, 0.25, 0.5], rootMargin: '-40px 0px 0px 0px' });
      io.observe(mainStage);
    }
    win.addEventListener('scroll', scheduleVisibilityCheck, { passive: true });
    win.addEventListener('resize', () => {
      updateVisibility();
      if (floatDock.classList.contains('visible')) applyPosition();
    });
    if (win.visualViewport && typeof win.visualViewport.addEventListener === 'function') {
      win.visualViewport.addEventListener('resize', () => {
        if (floatDock.classList.contains('visible')) applyPosition();
      });
    }
    win.addEventListener('orientationchange', () => {
      win.setTimeout(() => {
        updateVisibility();
        if (floatDock.classList.contains('visible')) applyPosition();
      }, 120);
    });
    doc.addEventListener('click', () => win.setTimeout(syncMeta, 0));
    doc.addEventListener('input', () => win.setTimeout(syncMeta, 0));

    applySize();
    syncToggleControls();
    syncMeta();
    updateVisibility();

    return {
      isEnabled: () => enabled,
      setEnabled,
      isLarge: () => isLarge,
      toggleSize,
      getPosition: () => ({ x: currentLeft, y: currentTop }),
      getSavedPosition: () => (savedPos ? { x: savedPos.x, y: savedPos.y } : null),
      syncMeta,
      updateVisibility,
      applyPosition
    };
  }

  global.PonyCreatorFloat = {
    STORAGE_ENABLED_KEY,
    STORAGE_LAYOUT_KEY,
    DRAG_THRESHOLD_PX,
    SIZE_COMPACT_PX,
    SIZE_LARGE_PX,
    clamp,
    isStackedMobileViewport,
    readEnabledPref,
    writeEnabledPref,
    readLayoutPref,
    writeLayoutPref,
    computeClampedPosition,
    initFloatingPreview
  };
})(window);
