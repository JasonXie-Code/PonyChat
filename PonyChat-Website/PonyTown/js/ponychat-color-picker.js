(function (global) {
  'use strict';

  const RECENT_KEY = 'ponychat_creator_recent_colors_v1';
  const MAX_RECENT = 20;

  const BASIC_COLORS = [
    '#14161c', '#ffffff', '#f5e8dc', '#f5d2a4', '#ffe761', '#f7be4f', '#f29538', '#ea6336', '#d93d32', '#9e2b34',
    '#d9e64c', '#98d64b', '#4eb360', '#388e58', '#68d4f2', '#4d97bf', '#3f6db5', '#5a4eb8', '#9656c7', '#e868a8'
  ];

  const DEFAULT_RECENT = [
    '#8fd3ff', '#4a55b8', '#ff6eb4', '#ffe585', '#f7f3e8', '#b894f6', '#7ee0b8', '#ff9b73', '#4b2d8f', '#2b5570'
  ];

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return { r: 143, g: 211, b: 255 };
    const n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    const toHex = (x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0');
    return '#' + toHex(r) + toHex(g) + toHex(b);
  }

  function rgbToHsv(r, g, b) {
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;
    let h = 0;
    if (d > 0) {
      if (max === rn) h = 60 * (((gn - bn) / d) % 6);
      else if (max === gn) h = 60 * (((bn - rn) / d) + 2);
      else h = 60 * (((rn - gn) / d) + 4);
    }
    if (h < 0) h += 360;
    const s = max === 0 ? 0 : (d / max) * 100;
    const v = max * 100;
    return { h, s, v };
  }

  function hsvToRgb(h, s, v) {
    const hn = ((h % 360) + 360) % 360;
    const sn = clamp(s, 0, 100) / 100;
    const vn = clamp(v, 0, 100) / 100;
    const c = vn * sn;
    const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
    const m = vn - c;
    let r = 0, g = 0, b = 0;
    if (hn < 60) { r = c; g = x; }
    else if (hn < 120) { r = x; g = c; }
    else if (hn < 180) { g = c; b = x; }
    else if (hn < 240) { g = x; b = c; }
    else if (hn < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
  }

  function hsvToHex(h, s, v) {
    const { r, g, b } = hsvToRgb(h, s, v);
    return rgbToHex(r, g, b);
  }

  function loadRecent() {
    try {
      const raw = global.localStorage.getItem(RECENT_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.filter(x => /^#[0-9a-f]{6}$/i.test(x)).slice(0, MAX_RECENT);
      }
    } catch (_) {}
    return DEFAULT_RECENT.slice();
  }

  function saveRecent(arr) {
    try {
      global.localStorage.setItem(RECENT_KEY, JSON.stringify(arr.slice(0, MAX_RECENT)));
    } catch (_) {}
  }

  function createColorPicker() {
    const ico = (name) => (global.PonyChatIcons ? global.PonyChatIcons.svg(name) : '');

    const backdrop = document.createElement('div');
    backdrop.className = 'pc-cp-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');

    const sheet = document.createElement('section');
    sheet.id = 'pc-color-picker';
    sheet.className = 'pc-cp-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', '颜色调色盘');
    sheet.innerHTML = `
      <div class="pc-cp-handle" aria-hidden="true"></div>
      <div class="pc-cp-head">
        <div class="pc-cp-title-wrap">
          <span class="pc-cp-title" id="pc-cp-title">颜色</span>
        </div>
        <div class="pc-cp-head-right">
          <div class="pc-cp-compare" title="点按左侧恢复原色">
            <button type="button" id="pc-cp-prev" class="pc-cp-prev-btn" aria-label="恢复原色"></button>
            <span id="pc-cp-cur" class="pc-cp-cur-swatch"></span>
          </div>
          <input id="pc-cp-hex" class="pc-cp-hex" type="text" maxlength="7" aria-label="十六进制色值">
          <button type="button" id="pc-cp-close" class="pc-cp-close" aria-label="关闭调色盘">${ico('x')}</button>
        </div>
      </div>

      <div class="pc-cp-wheel-wrap">
        <canvas id="pc-cp-canvas" class="pc-cp-wheel-canvas"></canvas>
        <div class="pc-cp-wheel-tools">
          <button type="button" id="pc-cp-random" class="pc-cp-tool-btn" title="随机柔和色">${ico('shuffle')}</button>
          <button type="button" id="pc-cp-pin" class="pc-cp-tool-btn" title="保存到记忆色">${ico('plus')}</button>
        </div>
      </div>

      <div class="pc-cp-sliders">
        <div class="pc-cp-slider-row">
          <span class="pc-cp-slider-lbl">H</span>
          <input id="pc-cp-h" class="pc-cp-range" type="range" min="0" max="360" step="1" aria-label="色相">
          <span id="pc-cp-h-val" class="pc-cp-slider-val">204</span>
        </div>
        <div class="pc-cp-slider-row">
          <span class="pc-cp-slider-lbl">S</span>
          <input id="pc-cp-s" class="pc-cp-range" type="range" min="0" max="100" step="1" aria-label="饱和度">
          <span id="pc-cp-s-val" class="pc-cp-slider-val">44</span>
        </div>
        <div class="pc-cp-slider-row">
          <span class="pc-cp-slider-lbl">V</span>
          <input id="pc-cp-v" class="pc-cp-range" type="range" min="0" max="100" step="1" aria-label="明度">
          <span id="pc-cp-v-val" class="pc-cp-slider-val">100</span>
        </div>
      </div>

      <div class="pc-cp-palette-block">
        <div class="pc-cp-palette-head">
          <span class="pc-cp-palette-lbl">记忆色</span>
          <button type="button" id="pc-cp-clear-recent" class="pc-cp-clear-btn">清除</button>
        </div>
        <div id="pc-cp-recent-grid" class="pc-cp-grid"></div>
      </div>

      <div class="pc-cp-palette-block">
        <div class="pc-cp-palette-head">
          <span class="pc-cp-palette-lbl">基本色</span>
        </div>
        <div id="pc-cp-basic-grid" class="pc-cp-grid"></div>
      </div>
    `;

    document.body.appendChild(backdrop);
    document.body.appendChild(sheet);

    const titleEl = sheet.querySelector('#pc-cp-title');
    const prevBtn = sheet.querySelector('#pc-cp-prev');
    const curSwatch = sheet.querySelector('#pc-cp-cur');
    const hexInput = sheet.querySelector('#pc-cp-hex');
    const closeBtn = sheet.querySelector('#pc-cp-close');
    const canvas = sheet.querySelector('#pc-cp-canvas');
    const ctx = canvas.getContext('2d');
    const hSlider = sheet.querySelector('#pc-cp-h');
    const sSlider = sheet.querySelector('#pc-cp-s');
    const vSlider = sheet.querySelector('#pc-cp-v');
    const hValEl = sheet.querySelector('#pc-cp-h-val');
    const sValEl = sheet.querySelector('#pc-cp-s-val');
    const vValEl = sheet.querySelector('#pc-cp-v-val');
    const recentGrid = sheet.querySelector('#pc-cp-recent-grid');
    const basicGrid = sheet.querySelector('#pc-cp-basic-grid');
    const clearRecentBtn = sheet.querySelector('#pc-cp-clear-recent');
    const pinBtn = sheet.querySelector('#pc-cp-pin');
    const randomBtn = sheet.querySelector('#pc-cp-random');

    let activeInput = null;
    let initialHex = '#8fd3ff';
    let hsv = { h: 204, s: 44, v: 100 };
    let recentColors = loadRecent();
    let dragMode = null; // 'ring' | 'square' | null
    let ringCache = null;
    let ringCacheSize = 0;

    function getGeom() {
      const rect = canvas.getBoundingClientRect();
      const size = Math.max(140, Math.round(rect.width || 196));
      const cx = size / 2;
      const cy = size / 2;
      const outerR = size * 0.48;
      const innerR = size * 0.36;
      const sqHalf = Math.floor(innerR * 0.67);
      return { size, cx, cy, outerR, innerR, sqX: cx - sqHalf, sqY: cy - sqHalf, sqSize: sqHalf * 2 };
    }

    function ensureRingCache(size, outerR, innerR) {
      if (ringCache && ringCacheSize === size) return ringCache;
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const off = document.createElement('canvas');
      off.width = Math.round(size * dpr);
      off.height = Math.round(size * dpr);
      const octx = off.getContext('2d');
      octx.scale(dpr, dpr);
      const cx = size / 2;
      const cy = size / 2;
      const midR = (outerR + innerR) / 2;
      const thickness = outerR - innerR;
      // Draw crisp 360-segment hue ring
      for (let deg = 0; deg < 360; deg++) {
        const a0 = ((deg - 0.8) * Math.PI) / 180;
        const a1 = ((deg + 1.2) * Math.PI) / 180;
        octx.beginPath();
        octx.arc(cx, cy, midR, a0, a1);
        octx.strokeStyle = `hsl(${deg}, 100%, 50%)`;
        octx.lineWidth = thickness;
        octx.stroke();
      }
      ringCache = off;
      ringCacheSize = size;
      return off;
    }

    function drawWheel() {
      const g = getGeom();
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const pxSize = Math.round(g.size * dpr);
      if (canvas.width !== pxSize || canvas.height !== pxSize) {
        canvas.width = pxSize;
        canvas.height = pxSize;
      }
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, g.size, g.size);

      // 1. Hue Ring
      const ring = ensureRingCache(g.size, g.outerR, g.innerR);
      ctx.drawImage(ring, 0, 0, g.size, g.size);

      // 2. Inner Saturation/Value Square (rounded)
      const r = 8;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(g.sqX, g.sqY, g.sqSize, g.sqSize, r);
      ctx.clip();

      const pureHue = hsvToHex(hsv.h, 100, 100);
      ctx.fillStyle = pureHue;
      ctx.fillRect(g.sqX, g.sqY, g.sqSize, g.sqSize);

      const whiteGrad = ctx.createLinearGradient(g.sqX, g.sqY, g.sqX + g.sqSize, g.sqY);
      whiteGrad.addColorStop(0, '#ffffff');
      whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = whiteGrad;
      ctx.fillRect(g.sqX, g.sqY, g.sqSize, g.sqSize);

      const blackGrad = ctx.createLinearGradient(g.sqX, g.sqY, g.sqX, g.sqY + g.sqSize);
      blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
      blackGrad.addColorStop(1, '#000000');
      ctx.fillStyle = blackGrad;
      ctx.fillRect(g.sqX, g.sqY, g.sqSize, g.sqSize);
      ctx.restore();

      // Subtle border on inner square
      ctx.beginPath();
      ctx.roundRect(g.sqX, g.sqY, g.sqSize, g.sqSize, r);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 3. Hue Ring Handle
      const angle = (hsv.h * Math.PI) / 180;
      const midR = (g.outerR + g.innerR) / 2;
      const hx = g.cx + Math.cos(angle) * midR;
      const hy = g.cy + Math.sin(angle) * midR;
      ctx.beginPath();
      ctx.arc(hx, hy, (g.outerR - g.innerR) * 0.48, 0, Math.PI * 2);
      ctx.fillStyle = pureHue;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // 4. SV Square Handle
      const sx = g.sqX + (hsv.s / 100) * g.sqSize;
      const sy = g.sqY + (1 - hsv.v / 100) * g.sqSize;
      ctx.beginPath();
      ctx.arc(sx, sy, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = hsvToHex(hsv.h, hsv.s, hsv.v);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx, sy, 10, 0, Math.PI * 2);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(15,23,42,0.55)';
      ctx.stroke();

      ctx.restore();
    }

    function syncUI(emitInput) {
      const hex = hsvToHex(hsv.h, hsv.s, hsv.v);
      const pureHue = hsvToHex(hsv.h, 100, 100);
      curSwatch.style.background = hex;
      if (document.activeElement !== hexInput) hexInput.value = hex;

      hSlider.value = String(Math.round(hsv.h));
      sSlider.value = String(Math.round(hsv.s));
      vSlider.value = String(Math.round(hsv.v));
      hValEl.textContent = String(Math.round(hsv.h));
      sValEl.textContent = String(Math.round(hsv.s));
      vValEl.textContent = String(Math.round(hsv.v));

      hSlider.style.background = 'linear-gradient(90deg, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)';
      hSlider.style.setProperty('--thumb-color', pureHue);

      const sLow = hsvToHex(hsv.h, 0, hsv.v);
      const sHigh = hsvToHex(hsv.h, 100, hsv.v);
      sSlider.style.background = `linear-gradient(90deg, ${sLow}, ${sHigh})`;
      sSlider.style.setProperty('--thumb-color', hex);

      const vHigh = hsvToHex(hsv.h, hsv.s, 100);
      vSlider.style.background = `linear-gradient(90deg, #000000, ${vHigh})`;
      vSlider.style.setProperty('--thumb-color', hex);

      drawWheel();
      highlightSwatches(hex);

      if (emitInput && activeInput) {
        if (activeInput.value.toLowerCase() !== hex.toLowerCase()) {
          activeInput.value = hex;
          activeInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
    }

    function commitChange() {
      if (!activeInput) return;
      const hex = hsvToHex(hsv.h, hsv.s, hsv.v);
      activeInput.value = hex;
      activeInput.dispatchEvent(new Event('change', { bubbles: true }));
      pushRecent(hex);
    }

    function pushRecent(hex) {
      const norm = hex.toLowerCase();
      recentColors = [norm, ...recentColors.filter(c => c.toLowerCase() !== norm)].slice(0, MAX_RECENT);
      saveRecent(recentColors);
      renderRecent();
    }

    function highlightSwatches(hex) {
      const norm = hex.toLowerCase();
      sheet.querySelectorAll('.pc-cp-cell[data-hex]').forEach(el => {
        el.classList.toggle('active', el.dataset.hex === norm);
      });
    }

    function renderGrid(container, list, totalSlots) {
      container.innerHTML = '';
      for (let i = 0; i < totalSlots; i++) {
        const hex = list[i];
        const btn = document.createElement('button');
        btn.type = 'button';
        if (hex) {
          btn.className = 'pc-cp-cell';
          btn.dataset.hex = hex.toLowerCase();
          btn.style.background = hex;
          btn.title = hex;
          btn.setAttribute('aria-label', hex);
          btn.addEventListener('click', () => {
            const { r, g, b } = hexToRgb(hex);
            hsv = rgbToHsv(r, g, b);
            syncUI(true);
            commitChange();
          });
        } else {
          btn.className = 'pc-cp-cell empty';
          btn.disabled = true;
          btn.tabIndex = -1;
        }
        container.appendChild(btn);
      }
      highlightSwatches(hsvToHex(hsv.h, hsv.s, hsv.v));
    }

    function renderRecent() {
      renderGrid(recentGrid, recentColors, MAX_RECENT);
    }

    renderGrid(basicGrid, BASIC_COLORS, BASIC_COLORS.length);
    renderRecent();

    // Pointer drag on Canvas (Hue Ring or SV Square)
    function handlePointer(e, start) {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const g = getGeom();

      if (start) {
        const dx = x - g.cx;
        const dy = y - g.cy;
        const dist = Math.hypot(dx, dy);
        if (x >= g.sqX - 6 && x <= g.sqX + g.sqSize + 6 && y >= g.sqY - 6 && y <= g.sqY + g.sqSize + 6) {
          dragMode = 'square';
        } else if (dist >= g.innerR - 10 && dist <= g.outerR + 12) {
          dragMode = 'ring';
        } else {
          dragMode = null;
          return;
        }
      }

      if (dragMode === 'ring') {
        let deg = (Math.atan2(y - g.cy, x - g.cx) * 180) / Math.PI;
        if (deg < 0) deg += 360;
        hsv.h = deg;
        syncUI(true);
      } else if (dragMode === 'square') {
        hsv.s = clamp(((x - g.sqX) / g.sqSize) * 100, 0, 100);
        hsv.v = clamp((1 - (y - g.sqY) / g.sqSize) * 100, 0, 100);
        syncUI(true);
      }
    }

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handlePointer(e, true);
      if (dragMode) {
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragMode) return;
      e.preventDefault();
      handlePointer(e, false);
    });
    const endDrag = () => {
      if (!dragMode) return;
      dragMode = null;
      commitChange();
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    // Sliders
    hSlider.addEventListener('input', () => { hsv.h = Number(hSlider.value); syncUI(true); });
    sSlider.addEventListener('input', () => { hsv.s = Number(sSlider.value); syncUI(true); });
    vSlider.addEventListener('input', () => { hsv.v = Number(vSlider.value); syncUI(true); });
    hSlider.addEventListener('change', commitChange);
    sSlider.addEventListener('change', commitChange);
    vSlider.addEventListener('change', commitChange);

    // Hex input
    hexInput.addEventListener('input', () => {
      const v = hexInput.value.trim();
      if (/^#[0-9a-f]{6}$/i.test(v)) {
        const { r, g, b } = hexToRgb(v);
        hsv = rgbToHsv(r, g, b);
        syncUI(true);
      }
    });
    hexInput.addEventListener('change', () => {
      const v = hexInput.value.trim();
      if (/^#[0-9a-f]{6}$/i.test(v)) commitChange();
      else hexInput.value = hsvToHex(hsv.h, hsv.s, hsv.v);
    });

    // Previous color revert
    prevBtn.addEventListener('click', () => {
      const { r, g, b } = hexToRgb(initialHex);
      hsv = rgbToHsv(r, g, b);
      syncUI(true);
      commitChange();
    });

    pinBtn.addEventListener('click', () => {
      pushRecent(hsvToHex(hsv.h, hsv.s, hsv.v));
    });

    randomBtn.addEventListener('click', () => {
      hsv = {
        h: Math.floor(Math.random() * 360),
        s: 32 + Math.floor(Math.random() * 52),
        v: 68 + Math.floor(Math.random() * 30)
      };
      syncUI(true);
      commitChange();
    });

    clearRecentBtn.addEventListener('click', () => {
      recentColors = [];
      saveRecent(recentColors);
      renderRecent();
    });

    // Ensure floating pony preview is visible on mobile while picking color!
    let forcedFloat = false;
    function openForInput(input) {
      activeInput = input;
      initialHex = /^#[0-9a-f]{6}$/i.test(input.value) ? input.value : '#8fd3ff';
      const { r, g, b } = hexToRgb(initialHex);
      hsv = rgbToHsv(r, g, b);

      const labelEl = input.id ? document.querySelector(`label[for="${input.id}"]`) : null;
      titleEl.textContent = (labelEl && labelEl.textContent.trim()) || '颜色选择';
      prevBtn.style.background = initialHex;

      backdrop.classList.add('open');
      sheet.classList.add('open');
      document.body.classList.add('pc-color-picker-open');

      const floatDock = document.getElementById('floating-preview-dock');
      if (floatDock && global.innerWidth <= 1020) {
        if (!floatDock.classList.contains('visible')) {
          floatDock.classList.add('visible');
          forcedFloat = true;
        }
        floatDock.classList.remove('collapsed');
        const expBtn = document.getElementById('btn-float-expand');
        if (expBtn) expBtn.hidden = true;
      }

      requestAnimationFrame(() => syncUI(false));
    }

    function close() {
      if (!sheet.classList.contains('open')) return;
      if (activeInput) {
        const curHex = hsvToHex(hsv.h, hsv.s, hsv.v);
        if (curHex.toLowerCase() !== initialHex.toLowerCase()) {
          pushRecent(curHex);
        }
      }
      backdrop.classList.remove('open');
      sheet.classList.remove('open');
      document.body.classList.remove('pc-color-picker-open');
      if (forcedFloat) {
        forcedFloat = false;
        const mainStage = document.getElementById('preview-stage');
        const floatDock = document.getElementById('floating-preview-dock');
        if (mainStage && floatDock) {
          const rect = mainStage.getBoundingClientRect();
          if (rect.bottom > 40) floatDock.classList.remove('visible');
        }
      }
      activeInput = null;
    }

    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', close);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sheet.classList.contains('open')) close();
    });

    // Upgrade every <input type="color"> (outside G4 dialog) with a reliable custom swatch button
    const triggers = [];
    const syncAllTriggers = () => {
      for (let i = 0; i < triggers.length; i++) {
        const { input, btn } = triggers[i];
        const col = input.value || '#8fd3ff';
        if (btn.style.backgroundColor !== col) btn.style.background = col;
        btn.disabled = !!input.disabled;
      }
    };

    const enhanceInputs = () => {
      const inputs = document.querySelectorAll('input[type="color"]:not(.pc-cp-native-hidden)');
      inputs.forEach((input) => {
        if (input.closest('.g4-parts-dialog')) return;
        input.classList.add('pc-cp-native-hidden');
        input.tabIndex = -1;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pc-cp-trigger';
        btn.style.background = input.value || '#8fd3ff';
        const labelEl = input.id ? document.querySelector(`label[for="${input.id}"]`) : null;
        const lblText = (labelEl && labelEl.textContent.trim()) || '选择颜色';
        btn.title = `${lblText}（点按打开色环调色盘）`;
        btn.setAttribute('aria-label', `${lblText} 色环调色盘`);
        btn.dataset.forInput = input.id || '';

        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!input.disabled) openForInput(input);
        });
        if (labelEl) {
          labelEl.addEventListener('click', (e) => {
            e.preventDefault();
            if (!input.disabled) openForInput(input);
          });
        }
        input.addEventListener('input', syncAllTriggers);
        input.addEventListener('change', syncAllTriggers);
        input.insertAdjacentElement('afterend', btn);
        triggers.push({ input, btn });
      });
      syncAllTriggers();
    };

    enhanceInputs();
    // Keep trigger swatches synced when preset buttons / random / load OC change input.value programmatically
    document.addEventListener('click', () => setTimeout(syncAllTriggers, 0));
    document.addEventListener('input', () => setTimeout(syncAllTriggers, 0));

    global.PonyChatColorPicker = { openForInput, close, syncAllTriggers };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createColorPicker);
  } else {
    createColorPicker();
  }
})(window);
