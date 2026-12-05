(function (global) {
  'use strict';

  const LIGHTING_MODES = [
    { id: 'day', label: '冬日晴昼', icon: '☀️', tint: null, lightAlpha: 0.22 },
    { id: 'dusk', label: '暖冬黄昏', icon: '🌇', tint: 'rgba(42, 46, 98, 0.34)', lightAlpha: 0.65 },
    { id: 'night', label: '雪夜星光', icon: '🌙', tint: 'rgba(14, 24, 58, 0.56)', lightAlpha: 0.92 }
  ];

  const SNOW_LEVELS = [
    { id: 'gentle', label: '轻雪飘落', count: 95 },
    { id: 'heavy', label: '鹅毛大雪', count: 210 },
    { id: 'off', label: '雪过天晴', count: 0 }
  ];

  const EXPRESSIONS = [
    { id: 'normal', label: '正常' },
    { id: 'happy', label: '开心' },
    { id: 'sleepy', label: '困倦' },
    { id: 'wink', label: '眨眼' }
  ];

  class WinterPonyTownApp {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.minimapCanvas = document.getElementById('minimap-canvas');
      this.minimapCtx = this.minimapCanvas.getContext('2d');

      // Pixel-grid offscreen buffer for razor-sharp uniform pixel art!
      this.pixelBuf = document.createElement('canvas');
      this.pctx = this.pixelBuf.getContext('2d');

      // Soft light-map offscreen buffer for cozy warm lanterns & cottage windows
      this.lightBuf = document.createElement('canvas');
      this.lctx = this.lightBuf.getContext('2d');

      this.zoom = window.innerWidth >= 1400 ? 4 : 3;
      this.lightingIdx = 0; // Default crisp bright winter day (like Pony Town screenshots!)
      this.snowIdx = 0;
      this.showNames = true;

      // Build sprites, winter world, and entities
      this.worldSprites = global.WorldSprites.createWorldSprites();
      this.map = new global.WinterWorldMap(this.worldSprites);
      this.fx = new global.EffectsManager();

      const defaultPreset = global.PonyPalette.PONY_PRESETS[0]; // Screenshot-inspired Cyan Pony!
      this.player = new global.PonyEntity({
        id: 'player',
        isPlayer: true,
        name: defaultPreset.name,
        x: 610,
        y: 486,
        facingRight: false,
        config: Object.assign({}, defaultPreset)
      });

      this.npcs = global.createWinterNPCs();
      this.allPonies = [this.player, ...this.npcs];

      // Camera in logical world coordinates
      this.camX = this.player.x;
      this.camY = this.player.y;

      // Input state
      this.keys = new Set();
      this.pointerDown = false;
      this.pointerPos = { x: 0, y: 0 };

      // Ambient snowfall particles (in screen logical pixel coords)
      this.snowflakes = [];
      this._initSnowflakes();

      // Chimney smoke & campfire ember timers
      this.smokeTimer = 0;
      this.emberTimer = 0;
      this.globalTime = 0;
      this.lastZone = '';
      this.lastFrameTime = performance.now();

      this._resize();
      this._bindEvents();
      this._initUI();

      // Welcome system message + initial friendly greeting
      this.addChatLog('系统', '欢迎来到冬日小马谷！使用 WASD / 方向键 或点击雪地移动，去冰封镜湖试试滑冰吧 ❄️', true);
      setTimeout(() => {
        this.player.say('冬日小马谷的雪真好看呀 ❄️', 4.5);
      }, 900);

      requestAnimationFrame(this._loop.bind(this));
    }

    _resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.cssW = window.innerWidth;
      this.cssH = window.innerHeight;
      this.dpr = dpr;

      this.canvas.width = Math.round(this.cssW * dpr);
      this.canvas.height = Math.round(this.cssH * dpr);
      this.canvas.style.width = this.cssW + 'px';
      this.canvas.style.height = this.cssH + 'px';

      this.viewW = Math.ceil(this.cssW / this.zoom) + 2;
      this.viewH = Math.ceil(this.cssH / this.zoom) + 2;
      this.pixelBuf.width = this.viewW;
      this.pixelBuf.height = this.viewH;
      this.pctx.imageSmoothingEnabled = false;

      this.lightBuf.width = this.viewW;
      this.lightBuf.height = this.viewH;

      this._initSnowflakes();
    }

    setZoom(newZoom) {
      const z = Math.max(2, Math.min(5, Math.round(newZoom)));
      if (z === this.zoom) return;
      this.zoom = z;
      this._resize();
      const label = document.getElementById('zoom-indicator');
      if (label) label.textContent = z + 'x';
    }

    _initSnowflakes() {
      const target = SNOW_LEVELS[this.snowIdx].count;
      const vw = this.viewW || 420;
      const vh = this.viewH || 260;
      this.snowflakes = [];
      for (let i = 0; i < target; i++) {
        const layer = Math.random(); // 0 = far/small, 1 = close/bright
        this.snowflakes.push({
          x: Math.random() * vw,
          y: Math.random() * vh,
          vx: -6 - layer * 10,
          vy: 14 + layer * 22,
          phase: Math.random() * Math.PI * 2,
          size: layer > 0.78 ? 2 : 1,
          alpha: 0.45 + layer * 0.5
        });
      }
    }

    _bindEvents() {
      window.addEventListener('resize', () => this._resize());

      window.addEventListener('keydown', (e) => {
        const active = document.activeElement;
        const typing = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT');

        if (e.key === 'Enter') {
          const input = document.getElementById('chat-input');
          if (typing && active === input) {
            this._sendChatFromInput();
            input.blur();
            e.preventDefault();
          } else if (!typing) {
            const box = document.getElementById('chat-panel');
            if (box.classList.contains('collapsed')) box.classList.remove('collapsed');
            input.focus();
            e.preventDefault();
          }
          return;
        }

        if (e.key === 'Escape') {
          if (typing) active.blur();
          this._closePanels();
          return;
        }

        if (typing) return;

        const code = e.code;
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          e.preventDefault();
        }
        this.keys.add(code);

        if (e.repeat) return;

        if (code === 'Space') {
          this.player.triggerHop(this.fx);
        } else if (code === 'KeyC') {
          this.player.triggerSit(this.map);
          this._syncActionButtons();
        } else if (code === 'KeyX') {
          this.player.triggerLie();
          this._syncActionButtons();
        } else if (code === 'KeyB') {
          const target = this.player.triggerBoop(this.fx, this.npcs);
          if (target) {
            this.addChatLog(target.name, target.speech ? target.speech.text : '贴贴！');
          }
        } else if (code === 'KeyE') {
          this._cycleExpression();
        } else if (code === 'KeyV') {
          this._toggleScarf();
        } else if (code === 'KeyH') {
          this.fx.addFloatingHeart(this.player.x, this.player.y - 34, '#ff5c8a');
          this.player.happyTimer = 1.4;
        } else if (code === 'KeyP') {
          this._toggleCustomizer();
        } else if (code === 'Equal' || code === 'NumpadAdd') {
          this.setZoom(this.zoom + 1);
        } else if (code === 'Minus' || code === 'NumpadSubtract') {
          this.setZoom(this.zoom - 1);
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
        this.pointerDown = false;
      });

      // Mouse & Touch Click-to-Move on Canvas
      const screenToWorld = (clientX, clientY) => {
        const rect = this.canvas.getBoundingClientRect();
        const lx = (clientX - rect.left) / this.zoom;
        const ly = (clientY - rect.top) / this.zoom;
        const camLeft = this.camX - this.viewW / 2;
        const camTop = this.camY - this.viewH / 2;
        return { x: camLeft + lx, y: camTop + ly };
      };

      this.canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        const active = document.activeElement;
        if (active && active.tagName === 'INPUT') active.blur();

        this.pointerDown = true;
        this.pointerPos = { x: e.clientX, y: e.clientY };
        const wp = screenToWorld(e.clientX, e.clientY);

        // Check if user clicked directly on an NPC to greet/boop if close, else walk to them!
        for (const npc of this.npcs) {
          if (Math.hypot(wp.x - npc.x, wp.y - (npc.y - 16)) < 20) {
            if (Math.hypot(this.player.x - npc.x, this.player.y - npc.y) < 52) {
              this.player.facingRight = npc.x > this.player.x;
              const hit = this.player.triggerBoop(this.fx, [npc]);
              if (hit && hit.speech) this.addChatLog(hit.name, hit.speech.text);
              return;
            }
          }
        }

        // Check if user clicked directly on an open bench seat while nearby!
        const seat = this.map.findNearbySeat(wp.x, wp.y, 24);
        if (seat && Math.hypot(this.player.x - seat.x, this.player.y - seat.y) < 38) {
          this.player.triggerSit(this.map);
          this._syncActionButtons();
          return;
        }

        this.player.target = { x: wp.x, y: wp.y };
        this.fx.setClickMarker(wp.x, wp.y);
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.pointerDown) return;
        this.pointerPos = { x: e.clientX, y: e.clientY };
        const wp = screenToWorld(e.clientX, e.clientY);
        this.player.target = { x: wp.x, y: wp.y };
      });

      window.addEventListener('pointerup', () => {
        this.pointerDown = false;
      });

      this.canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.setZoom(this.zoom + (e.deltaY < 0 ? 1 : -1));
      }, { passive: false });
    }

    _getKeyboardVector() {
      let x = 0, y = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
      const len = Math.hypot(x, y);
      if (len > 0) { x /= len; y /= len; }
      return { x, y };
    }

    _cycleExpression() {
      const idx = EXPRESSIONS.findIndex(e => e.id === this.player.expression);
      const next = EXPRESSIONS[(idx + 1) % EXPRESSIONS.length];
      this.player.expression = next.id;
      const btn = document.getElementById('btn-expr');
      if (btn) btn.querySelector('.btn-sub').textContent = next.label;
    }

    _toggleScarf() {
      const cfg = Object.assign({}, this.player.config, { scarf: !this.player.config.scarf });
      this.player.setConfig(cfg);
      this._syncActionButtons();
      this._refreshCustomizerInputs();
    }

    _closePanels() {
      document.getElementById('customizer-drawer').classList.add('hidden');
      document.getElementById('help-modal').classList.add('hidden');
    }

    _toggleCustomizer() {
      const drawer = document.getElementById('customizer-drawer');
      drawer.classList.toggle('hidden');
      if (!drawer.classList.contains('hidden')) {
        document.getElementById('help-modal').classList.add('hidden');
        this._refreshCustomizerInputs();
        this._renderPreviewPony();
      }
    }

    _sendChatFromInput() {
      const input = document.getElementById('chat-input');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      this.player.say(text, 5.2);
      this.addChatLog(this.player.name, text);

      // Nearby NPCs politely react to player chat!
      let closest = null, bestD = 120;
      for (const npc of this.npcs) {
        const d = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
        if (d < bestD) { bestD = d; closest = npc; }
      }
      if (closest) {
        setTimeout(() => {
          closest.facingRight = this.player.x > closest.x;
          closest.happyTimer = 2.0;
          const reply = closest.ai && closest.ai.boopLines
            ? closest.ai.boopLines[Math.floor(Math.random() * closest.ai.boopLines.length)]
            : '暖炉夜快乐呀！❄️';
          closest.say(reply, 4.6);
          this.addChatLog(closest.name, reply);
        }, 750);
      }
    }

    addChatLog(sender, text, isSystem) {
      const list = document.getElementById('chat-messages');
      if (!list) return;
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const row = document.createElement('div');
      row.className = 'chat-line' + (isSystem ? ' system' : '');
      row.innerHTML = `<span class="chat-time">${hh}:${mm}</span> <span class="chat-sender">[${this._escapeHtml(sender)}]</span> <span class="chat-text">${this._escapeHtml(text)}</span>`;
      list.appendChild(row);
      while (list.children.length > 40) list.removeChild(list.firstChild);
      list.scrollTop = list.scrollHeight;
    }

    _escapeHtml(str) {
      return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    _syncActionButtons() {
      const sitBtn = document.getElementById('btn-sit');
      const lieBtn = document.getElementById('btn-lie');
      const gaitBtn = document.getElementById('btn-gait');
      const scarfBtn = document.getElementById('btn-scarf');
      if (sitBtn) sitBtn.classList.toggle('active', this.player.posture === 'sit');
      if (lieBtn) lieBtn.classList.toggle('active', this.player.posture === 'lie');
      if (gaitBtn) {
        gaitBtn.classList.toggle('active', this.player.walkMode);
        gaitBtn.querySelector('.btn-sub').textContent = this.player.walkMode ? '漫步' : '小跑';
      }
      if (scarfBtn) scarfBtn.classList.toggle('active', !!this.player.config.scarf);
    }

    _initUI() {
      // Zoom controls
      document.getElementById('btn-zoom-in').addEventListener('click', () => this.setZoom(this.zoom + 1));
      document.getElementById('btn-zoom-out').addEventListener('click', () => this.setZoom(this.zoom - 1));
      document.getElementById('zoom-indicator').textContent = this.zoom + 'x';

      // Top-right HUD toggles
      const lightBtn = document.getElementById('btn-lighting');
      const updateLightBtn = () => {
        const m = LIGHTING_MODES[this.lightingIdx];
        lightBtn.textContent = m.icon;
        lightBtn.title = `时段光照：${m.label}（点击切换）`;
      };
      updateLightBtn();
      lightBtn.addEventListener('click', () => {
        this.lightingIdx = (this.lightingIdx + 1) % LIGHTING_MODES.length;
        updateLightBtn();
        const m = LIGHTING_MODES[this.lightingIdx];
        this.addChatLog('环境', `已切换至「${m.label}」`, true);
      });

      const snowBtn = document.getElementById('btn-snow');
      const updateSnowBtn = () => {
        const s = SNOW_LEVELS[this.snowIdx];
        snowBtn.title = `天气降雪：${s.label}（点击切换）`;
        snowBtn.classList.toggle('active', s.count > 0);
      };
      updateSnowBtn();
      snowBtn.addEventListener('click', () => {
        this.snowIdx = (this.snowIdx + 1) % SNOW_LEVELS.length;
        this._initSnowflakes();
        updateSnowBtn();
      });

      document.getElementById('btn-customizer').addEventListener('click', () => this._toggleCustomizer());
      document.getElementById('btn-close-customizer').addEventListener('click', () => this._closePanels());

      document.getElementById('btn-help').addEventListener('click', () => {
        document.getElementById('customizer-drawer').classList.add('hidden');
        document.getElementById('help-modal').classList.toggle('hidden');
      });
      document.getElementById('btn-close-help').addEventListener('click', () => {
        document.getElementById('help-modal').classList.add('hidden');
      });

      // Minimap click-to-teleport / walk
      this.minimapCanvas.addEventListener('click', (e) => {
        const rect = this.minimapCanvas.getBoundingClientRect();
        const rx = (e.clientX - rect.left) / rect.width;
        const ry = (e.clientY - rect.top) / rect.height;
        const wx = rx * this.map.w;
        const wy = ry * this.map.h;
        this.player.target = { x: wx, y: wy };
        this.fx.setClickMarker(wx, wy);
      });

      // Chat UI
      document.getElementById('btn-chat-toggle').addEventListener('click', () => {
        document.getElementById('chat-panel').classList.toggle('collapsed');
      });
      document.getElementById('btn-chat-send').addEventListener('click', () => this._sendChatFromInput());

      // Quick winter phrases
      document.querySelectorAll('.quick-phrase').forEach(btn => {
        btn.addEventListener('click', () => {
          const msg = btn.dataset.msg;
          this.player.say(msg, 4.8);
          this.addChatLog(this.player.name, msg);
        });
      });

      // Bottom Action Bar
      document.getElementById('btn-sit').addEventListener('click', () => {
        this.player.triggerSit(this.map);
        this._syncActionButtons();
      });
      document.getElementById('btn-lie').addEventListener('click', () => {
        this.player.triggerLie();
        this._syncActionButtons();
      });
      document.getElementById('btn-gait').addEventListener('click', () => {
        this.player.walkMode = !this.player.walkMode;
        this._syncActionButtons();
      });
      document.getElementById('btn-hop').addEventListener('click', () => {
        this.player.triggerHop(this.fx);
      });
      document.getElementById('btn-boop').addEventListener('click', () => {
        const hit = this.player.triggerBoop(this.fx, this.npcs);
        if (hit && hit.speech) this.addChatLog(hit.name, hit.speech.text);
      });
      document.getElementById('btn-scarf').addEventListener('click', () => this._toggleScarf());
      document.getElementById('btn-expr').addEventListener('click', () => this._cycleExpression());
      document.getElementById('btn-heart').addEventListener('click', () => {
        this.fx.addFloatingHeart(this.player.x, this.player.y - 34, '#ff5c8a');
        this.player.happyTimer = 1.4;
      });
      document.getElementById('btn-open-editor').addEventListener('click', () => this._toggleCustomizer());

      // Populate Quick Preset Pony Strip on Bottom Action Bar + Customizer!
      this._buildPresetBar();
      this._buildCustomizerControls();
      this._syncActionButtons();
    }

    _buildPresetBar() {
      const strip = document.getElementById('preset-strip');
      strip.innerHTML = '';
      global.PonyPalette.PONY_PRESETS.forEach(preset => {
        const btn = document.createElement('button');
        btn.className = 'preset-chip' + (preset.id === this.player.config.id ? ' active' : '');
        btn.title = `切换预设：${preset.name}`;
        btn.dataset.presetId = preset.id;

        // Render an authentic mini pixel portrait of the pony!
        const useExact = global.PonyTownExact && global.USE_EXACT_PONYTOWN !== false;
        const thumb = document.createElement('canvas');
        thumb.width = 24;
        thumb.height = 24;
        const tctx = thumb.getContext('2d');
        tctx.imageSmoothingEnabled = false;
        if (useExact) {
          const thumbBank = new global.PonyTownExact.PonyTownExactBank(preset);
          const frame = thumbBank.getFrame('idle', 0, 'open', false, false, false);
          tctx.drawImage(frame, 14, 7, 28, 28, 0, 0, 24, 24);
        } else {
          const thumbBank = new global.PonySprites.PonySpriteBank(preset);
          const frame = thumbBank.getFrame('idle', 0, 'open', false, 0, false, false);
          tctx.drawImage(frame, 6, 4, 24, 24, 0, 0, 24, 24);
        }
        btn.appendChild(thumb);

        btn.addEventListener('click', () => {
          this.player.setConfig(Object.assign({}, preset));
          this.fx.addSparkles(this.player.x, this.player.y - 22, preset.coat, 8);
          this._syncActionButtons();
          this._refreshCustomizerInputs();
          this._renderPreviewPony();
          strip.querySelectorAll('.preset-chip').forEach(c => {
            c.classList.toggle('active', c.dataset.presetId === preset.id);
          });
        });

        strip.appendChild(btn);
      });
    }

    _buildCustomizerControls() {
      const P = global.PonyPalette;
      const S = global.PonySprites;

      // Populate select dropdowns
      const fillSelect = (id, items) => {
        const el = document.getElementById(id);
        el.innerHTML = '';
        items.forEach(it => {
          const opt = document.createElement('option');
          opt.value = it.id;
          opt.textContent = it.label;
          el.appendChild(opt);
        });
      };
      fillSelect('cust-mane-style', S.MANE_STYLES);
      fillSelect('cust-tail-style', S.TAIL_STYLES);
      fillSelect('cust-cutie-mark', S.CUTIE_MARK_LIST);

      const updateCfg = (patch) => {
        const next = Object.assign({}, this.player.config, patch, { id: 'custom' });
        this.player.setConfig(next);
        this._syncActionButtons();
        this._renderPreviewPony();
      };

      // Name
      document.getElementById('cust-name').addEventListener('input', (e) => {
        const val = e.target.value.trim() || '小马';
        this.player.name = val;
        this.player.config.name = val;
      });

      // Species buttons
      document.querySelectorAll('.species-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          updateCfg({ species: btn.dataset.species });
          this._refreshCustomizerInputs();
        });
      });

      // Swatches builders
      const makeSwatches = (containerId, colors, field, inputId) => {
        const box = document.getElementById(containerId);
        box.innerHTML = '';
        colors.forEach(hex => {
          const sw = document.createElement('button');
          sw.className = 'swatch';
          sw.style.background = hex;
          sw.title = hex;
          sw.addEventListener('click', () => {
            document.getElementById(inputId).value = hex;
            updateCfg({ [field]: hex });
          });
          box.appendChild(sw);
        });
      };
      makeSwatches('swatches-coat', P.COAT_SWATCHES, 'coat', 'cust-coat');
      makeSwatches('swatches-mane', P.MANE_SWATCHES, 'mane', 'cust-mane');
      makeSwatches('swatches-eye', P.EYE_SWATCHES, 'eye', 'cust-eye');

      // Color inputs
      document.getElementById('cust-coat').addEventListener('input', e => updateCfg({ coat: e.target.value }));
      document.getElementById('cust-mane').addEventListener('input', e => updateCfg({ mane: e.target.value }));
      document.getElementById('cust-mane2').addEventListener('input', e => updateCfg({ mane2: e.target.value }));
      document.getElementById('cust-eye').addEventListener('input', e => updateCfg({ eye: e.target.value }));

      // Style selects
      document.getElementById('cust-mane-style').addEventListener('change', e => updateCfg({ maneStyle: e.target.value }));
      document.getElementById('cust-tail-style').addEventListener('change', e => updateCfg({ tailStyle: e.target.value }));
      document.getElementById('cust-cutie-mark').addEventListener('change', e => updateCfg({ cutieMark: e.target.value }));

      // Scarf controls
      document.getElementById('cust-scarf').addEventListener('change', e => updateCfg({ scarf: e.target.checked }));
      const scarfBox = document.getElementById('swatches-scarf');
      scarfBox.innerHTML = '';
      P.SCARF_SWATCHES.forEach(item => {
        const sw = document.createElement('button');
        sw.className = 'swatch';
        sw.style.background = `linear-gradient(135deg, ${item.c} 55%, ${item.s} 55%)`;
        sw.title = item.name;
        sw.addEventListener('click', () => updateCfg({ scarf: true, scarfColor: item.c, scarfStripe: item.s }));
        scarfBox.appendChild(sw);
      });

      this._refreshCustomizerInputs();
    }

    _refreshCustomizerInputs() {
      const cfg = this.player.config;
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      setVal('cust-name', this.player.name);
      setVal('cust-coat', cfg.coat);
      setVal('cust-mane', cfg.mane);
      setVal('cust-mane2', cfg.mane2 || cfg.mane);
      setVal('cust-eye', cfg.eye);
      setVal('cust-mane-style', cfg.maneStyle);
      setVal('cust-tail-style', cfg.tailStyle);
      setVal('cust-cutie-mark', cfg.cutieMark);
      const sc = document.getElementById('cust-scarf');
      if (sc) sc.checked = !!cfg.scarf;

      document.querySelectorAll('.species-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.species === cfg.species);
      });
    }

    _renderPreviewPony() {
      const pc = document.getElementById('preview-canvas');
      if (!pc) return;
      const ctx = pc.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, pc.width, pc.height);

      // Cute winter snow backdrop inside preview box
      ctx.fillStyle = '#d7eaf7';
      ctx.fillRect(0, 0, pc.width, pc.height);
      ctx.fillStyle = '#eef7ff';
      ctx.fillRect(0, 118, pc.width, 42);

      if (this.player.exactBank && global.USE_EXACT_PONYTOWN !== false) {
        const frame = this.player.exactBank.getFrame('idle', 0, 'open', false, false, true);
        ctx.drawImage(frame, 0, 0, 64, 64, 12, 4, 144, 144);
      } else {
        const frame = this.player.bank.getFrame('idle', 0, 'open', false, 0, false, false);
        ctx.drawImage(frame, 0, 0, 48, 48, 12, 8, 144, 144);
      }
    }

    _update(dt) {
      this.globalTime += dt;

      // Temporary Shift hold toggles Walk while pressed (or keep toggle state)
      const kb = this._getKeyboardVector();
      const holdingShift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const savedWalk = this.player.walkMode;
      if (holdingShift) this.player.walkMode = !savedWalk;

      const prevPosture = this.player.posture;
      this.player.update(dt, this.map, this.fx, kb, this.allPonies);
      if (holdingShift) this.player.walkMode = savedWalk;
      if (this.player.posture !== prevPosture) this._syncActionButtons();

      for (const npc of this.npcs) {
        npc.update(dt, this.map, this.fx, null, this.allPonies);
      }

      // Smooth camera follow clamped cleanly inside world bounds
      const followRate = Math.min(1, 8.5 * dt);
      this.camX += (this.player.x - this.camX) * followRate;
      this.camY += (this.player.y - 12 - this.camY) * followRate;

      const halfW = this.viewW / 2;
      const halfH = this.viewH / 2;
      this.camX = Math.max(halfW, Math.min(this.map.w - halfW, this.camX));
      this.camY = Math.max(halfH, Math.min(this.map.h - halfH, this.camY));
      if (this.viewW >= this.map.w) this.camX = this.map.w / 2;
      if (this.viewH >= this.map.h) this.camY = this.map.h / 2;

      // Ambient chimney smoke & campfire embers
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.45;
        for (const ch of this.map.chimneys) {
          this.fx.addChimneySmoke(ch.x, ch.y);
        }
      }
      this.emberTimer -= dt;
      if (this.emberTimer <= 0) {
        this.emberTimer = 0.28;
        this.fx.addEmber(298, 512);
      }

      this.fx.update(dt);

      // Update pixel snowflakes
      const vw = this.viewW, vh = this.viewH;
      for (let i = 0; i < this.snowflakes.length; i++) {
        const s = this.snowflakes[i];
        s.phase += dt * 1.8;
        s.x += (s.vx + Math.sin(s.phase) * 7) * dt;
        s.y += s.vy * dt;
        if (s.y > vh + 2) { s.y = -2; s.x = Math.random() * vw; }
        if (s.x < -2) s.x = vw + 2;
        if (s.x > vw + 2) s.x = -2;
      }

      // Update zone name badge if changed
      const zone = this.map.getZoneName(this.player.x, this.player.y);
      const iceHint = this.map.isIce(this.player.x, this.player.y) ? ' · 滑冰中 ⛸️' : '';
      const fullZone = zone + iceHint;
      if (fullZone !== this.lastZone) {
        this.lastZone = fullZone;
        const badge = document.getElementById('zone-name');
        if (badge) badge.textContent = fullZone;
      }
    }

    _render() {
      const pctx = this.pctx;
      const camLeft = Math.round(this.camX - this.viewW / 2);
      const camTop = Math.round(this.camY - this.viewH / 2);

      // 1. Crisp terrain slice!
      pctx.fillStyle = '#c8dff2';
      pctx.fillRect(0, 0, this.viewW, this.viewH);
      pctx.drawImage(this.map.terrainCanvas, -camLeft, -camTop);

      // 2. Ground hoofprints & click marker
      this.fx.drawGroundEffects(pctx, camLeft, camTop);

      // 3. Y-sorted entities & world props!
      const renderList = [];
      const pad = 160;
      const fireFrame = ((Math.floor(this.globalTime * 7) % 3) + 3) % 3;

      for (let i = 0; i < this.map.props.length; i++) {
        const prop = this.map.props[i];
        if (prop.x < camLeft - pad || prop.x > camLeft + this.viewW + pad ||
            prop.y < camTop - pad || prop.y > camTop + this.viewH + pad) continue;
        renderList.push({ sortY: prop.y, kind: 'prop', obj: prop });
      }
      for (let i = 0; i < this.allPonies.length; i++) {
        const pony = this.allPonies[i];
        renderList.push({ sortY: pony.y, kind: 'pony', obj: pony });
      }
      renderList.sort((a, b) => a.sortY - b.sortY);

      for (let i = 0; i < renderList.length; i++) {
        const item = renderList[i];
        if (item.kind === 'prop') {
          const p = item.obj;
          const sp = p.sprite;
          const img = p.animated ? sp.frames[fireFrame] : sp.canvas;
          const dx = Math.round(p.x - sp.anchorX - camLeft);
          const dy = Math.round(p.y - sp.anchorY - camTop);
          pctx.drawImage(img, dx, dy);

          // Twinkling festive star & fairy lights shimmer on the Hearth's Warming tree!
          if (p.type === 'festiveTree') {
            const pulse = Math.floor(this.globalTime * 4) % 2;
            pctx.fillStyle = pulse === 0 ? 'rgba(255, 245, 175, 0.9)' : 'rgba(255, 220, 100, 0.6)';
            pctx.fillRect(dx + sp.anchorX - 1, dy + 4, 2, 2);
            pctx.fillRect(dx + sp.anchorX - 16, dy + 44 + pulse * 2, 2, 2);
            pctx.fillRect(dx + sp.anchorX + 12, dy + 56 - pulse * 2, 2, 2);
            pctx.fillRect(dx + sp.anchorX - 8, dy + 68, 2, 2);
          }
        } else {
          item.obj.draw(pctx, camLeft, camTop);
        }
      }

      // 4. Particles (chimney smoke, embers, snow kicks, hearts, sparkles)
      this.fx.drawParticles(pctx, camLeft, camTop);

      // 5. Pixel-grid snowfall!
      for (let i = 0; i < this.snowflakes.length; i++) {
        const s = this.snowflakes[i];
        pctx.fillStyle = `rgba(255, 255, 255, ${s.alpha.toFixed(2)})`;
        pctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
      }

      // 6. Cozy Lantern & Twilight / Snowy Night Lighting!
      const mode = LIGHTING_MODES[this.lightingIdx];
      if (mode.tint) {
        const lctx = this.lctx;
        lctx.clearRect(0, 0, this.viewW, this.viewH);
        lctx.fillStyle = mode.tint;
        lctx.fillRect(0, 0, this.viewW, this.viewH);

        // Punch warm glowing holes through the twilight/night shadow around every lantern, campfire & cottage window!
        lctx.globalCompositeOperation = 'destination-out';
        for (const lt of this.map.lights) {
          const lx = lt.x - camLeft;
          const ly = lt.y - camTop;
          if (lx < -lt.r || ly < -lt.r || lx > this.viewW + lt.r || ly > this.viewH + lt.r) continue;
          const flick = lt.flicker ? (Math.sin(this.globalTime * 7.5 + lt.x) * 3) : 0;
          const rad = lt.r + flick;
          const grad = lctx.createRadialGradient(lx, ly, 4, lx, ly, rad);
          grad.addColorStop(0, 'rgba(0,0,0,0.92)');
          grad.addColorStop(0.55, 'rgba(0,0,0,0.45)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          lctx.fillStyle = grad;
          lctx.beginPath();
          lctx.arc(lx, ly, rad, 0, Math.PI * 2);
          lctx.fill();
        }
        lctx.globalCompositeOperation = 'source-over';
        pctx.drawImage(this.lightBuf, 0, 0);
      }

      // Subtle warm golden glow additive bloom around lanterns/campfire in all lighting modes!
      pctx.save();
      pctx.globalCompositeOperation = 'lighter';
      for (const lt of this.map.lights) {
        const lx = lt.x - camLeft;
        const ly = lt.y - camTop;
        if (lx < -lt.r || ly < -lt.r || lx > this.viewW + lt.r || ly > this.viewH + lt.r) continue;
        const flick = lt.flicker ? (Math.sin(this.globalTime * 8 + lt.x * 0.3) * 0.04) : 0;
        const a = Math.max(0.05, mode.lightAlpha * 0.28 + flick);
        const rad = lt.r * 0.72;
        const grad = pctx.createRadialGradient(lx, ly, 1, lx, ly, rad);
        grad.addColorStop(0, `rgba(${lt.color}, ${a.toFixed(3)})`);
        grad.addColorStop(1, `rgba(${lt.color}, 0)`);
        pctx.fillStyle = grad;
        pctx.beginPath();
        pctx.arc(lx, ly, rad, 0, Math.PI * 2);
        pctx.fill();
      }
      pctx.restore();

      // 7. Blit pixel-grid buffer cleanly onto full-screen canvas with integer scaling!
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, this.cssW, this.cssH);
      ctx.drawImage(
        this.pixelBuf,
        0, 0, this.viewW, this.viewH,
        0, 0, this.viewW * this.zoom, this.viewH * this.zoom
      );

      // 8. Crisp Native-Resolution Nameplates & Pony Town Speech Bubbles!
      this._drawOverlays(ctx, camLeft, camTop);
      ctx.restore();

      // 9. Update live minimap
      this._drawMinimap(camLeft, camTop);
    }

    _drawOverlays(ctx, camLeft, camTop) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const pony of this.allPonies) {
        const sx = (pony.x - camLeft) * this.zoom;
        const sy = (pony.y - camTop - pony.z - (pony.seatLift || 0)) * this.zoom;
        if (sx < -120 || sx > this.cssW + 120 || sy < -100 || sy > this.cssH + 100) continue;

        const exactOn = global.PonyTownExact && global.USE_EXACT_PONYTOWN !== false;
        const headHeight = exactOn
          ? (pony.posture === 'lie' ? 36 : (pony.posture === 'sit' ? 42 : 47))
          : (pony.posture === 'lie' ? 28 : 37);
        const headTopY = sy - headHeight * this.zoom;
        const nameY = Math.round(headTopY - 9);

        // Subtle crisp Pony Town name label right above head
        if (this.showNames && nameY > -16 && nameY < this.cssH + 16) {
          ctx.font = '600 12px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
          ctx.fillStyle = 'rgba(18, 26, 40, 0.76)';
          ctx.fillText(pony.name, sx + 1, nameY + 1);
          ctx.fillText(pony.name, sx - 1, nameY);
          ctx.fillText(pony.name, sx + 1, nameY);
          ctx.fillText(pony.name, sx, nameY - 1);
          ctx.fillStyle = pony.isPlayer ? '#fff7c2' : '#f2f7ff';
          ctx.fillText(pony.name, sx, nameY);
        }

        // Authentic Pony Town dark translucent speech bubble above nameplate!
        if (pony.speech) {
          const text = pony.speech.text;
          ctx.font = '500 13px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
          const padX = 10, padY = 6;
          const maxW = 210;
          const lines = this._wrapText(ctx, text, maxW);
          let boxW = 0;
          for (const l of lines) boxW = Math.max(boxW, ctx.measureText(l).width);
          boxW = Math.ceil(boxW) + padX * 2;
          const lineH = 17;
          const boxH = lines.length * lineH + padY * 2;

          const bx = Math.round(sx - boxW / 2);
          const by = Math.max(8, Math.round((this.showNames ? nameY - 4 : headTopY) - boxH - 10));

          const fade = Math.min(1, pony.speech.timer * 2.5);
          ctx.save();
          ctx.globalAlpha = fade;

          // Rounded dark translucent bubble (matching Screenshot 2!)
          ctx.fillStyle = 'rgba(26, 30, 42, 0.86)';
          this._roundRect(ctx, bx, by, boxW, boxH, 7);
          ctx.fill();
          ctx.strokeStyle = 'rgba(215, 232, 250, 0.25)';
          ctx.lineWidth = 1;
          ctx.stroke();

          // Little downward pointer triangle
          ctx.fillStyle = 'rgba(26, 30, 42, 0.86)';
          ctx.beginPath();
          ctx.moveTo(sx - 5, by + boxH);
          ctx.lineTo(sx + 5, by + boxH);
          ctx.lineTo(sx, by + boxH + 6);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#f8fbff';
          for (let li = 0; li < lines.length; li++) {
            ctx.fillText(lines[li], sx, by + padY + lineH * (li + 0.5));
          }
          ctx.restore();
        }
      }
    }

    _wrapText(ctx, text, maxW) {
      const lines = [];
      let cur = '';
      for (const ch of text) {
        if (ctx.measureText(cur + ch).width > maxW && cur.length > 0) {
          lines.push(cur);
          cur = ch;
        } else {
          cur += ch;
        }
      }
      if (cur) lines.push(cur);
      return lines;
    }

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    _drawMinimap(camLeft, camTop) {
      const mctx = this.minimapCtx;
      const mw = this.minimapCanvas.width;
      const mh = this.minimapCanvas.height;
      mctx.imageSmoothingEnabled = false;
      mctx.drawImage(this.map.minimapCanvas, 0, 0, mw, mh);

      const sx = mw / this.map.w;
      const sy = mh / this.map.h;

      // Viewport rectangle
      mctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      mctx.lineWidth = 1;
      mctx.strokeRect(
        Math.round(camLeft * sx) + 0.5,
        Math.round(camTop * sy) + 0.5,
        Math.round(this.viewW * sx),
        Math.round(this.viewH * sy)
      );

      // NPC dots
      for (const npc of this.npcs) {
        mctx.fillStyle = '#243045';
        mctx.fillRect(Math.round(npc.x * sx) - 2, Math.round(npc.y * sy) - 2, 5, 5);
        mctx.fillStyle = npc.config.coat;
        mctx.fillRect(Math.round(npc.x * sx) - 1, Math.round(npc.y * sy) - 1, 3, 3);
      }

      // Player marker (bright golden Pony Town indicator!)
      const px = Math.round(this.player.x * sx);
      const py = Math.round(this.player.y * sy);
      mctx.fillStyle = '#1d2433';
      mctx.fillRect(px - 3, py - 3, 7, 7);
      mctx.fillStyle = '#ffe052';
      mctx.fillRect(px - 2, py - 2, 5, 5);
      mctx.fillStyle = '#ffffff';
      mctx.fillRect(px - 1, py - 1, 2, 2);
    }

    _loop(now) {
      const dt = Math.max(0, Math.min(0.05, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this._update(dt);
      this._render();
      requestAnimationFrame(this._loop.bind(this));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.ponyTownApp = new WinterPonyTownApp();
  });
})(window);
