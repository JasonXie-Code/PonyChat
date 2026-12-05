(function (global) {
  'use strict';

  const STATE = {
    pose: 'idle',        // 'idle' | 'trot' | 'sit' | 'happy' | 'blink'
    scaleMode: 'match',  // 'match' (same visual height) | 'pixel4x' (exact 4x pixel scale) | 'macro'
    alicorn: true,       // Twilight: Unicorn vs Alicorn
    scarf: false,        // Winter scarf toggle
    bgMode: 'snow',      // 'snow' | 'dusk' | 'grid'
    selectedStyle: 'pt_exact',
    leadChar: 'twilight' // 'twilight' | 'pinkie' in sandbox
  };

  class StyleGalleryApp {
    constructor() {
      this.styles = global.FourPonyStyles.STYLES;
      this.cardCanvases = new Map();
      this.time = 0;
      this.lastNow = performance.now();

      // Snowflakes for card & sandbox stages
      this.cardFlakes = [];
      for (let i = 0; i < 36; i++) {
        this.cardFlakes.push({
          x: Math.random(),
          y: Math.random(),
          vy: 0.14 + Math.random() * 0.2,
          vx: -0.04 - Math.random() * 0.05,
          phase: Math.random() * Math.PI * 2,
          size: Math.random() > 0.75 ? 2 : 1
        });
      }

      // Interactive mini winter sandbox state (Twilight & Pinkie together!)
      // Rendered onto a unified 1:1 logical pixel buffer then blitted at uniform integer zoom (ZERO mixels!)
      this.sb = {
        w: 380,
        h: 112,
        scale: 3,
        keys: new Set(),
        lead: { x: 155, y: 82, vx: 0, vy: 0, z: 0, vz: 0, right: true, sit: false, boop: 0, target: null },
        buddy: { x: 225, y: 82, vx: 0, vy: 0, z: 0, vz: 0, right: false, sit: false, boop: 0, speech: null },
        hearts: [],
        hoofprints: []
      };
      this.sbBuf = document.createElement('canvas');
      this.sbBuf.width = this.sb.w;
      this.sbBuf.height = this.sb.h;
      this.sbBufCtx = this.sbBuf.getContext('2d');
      this.sbBufCtx.imageSmoothingEnabled = false;

      this.worldSprites = global.WorldSprites.createWorldSprites();
      this._buildCards();
      this._bindControls();
      this._bindSandbox();

      requestAnimationFrame(this._loop.bind(this));
    }

    _buildCards() {
      const grid = document.getElementById('styles-grid');
      grid.innerHTML = '';

      this.styles.forEach(st => {
        const card = document.createElement('article');
        card.className = 'style-card' + (st.id === STATE.selectedStyle ? ' selected' : '');
        card.dataset.styleId = st.id;

        card.innerHTML = `
          <div class="card-top">
            <div class="card-title-wrap">
              <span class="style-letter">${st.code}</span>
              <h2>${st.name}</h2>
            </div>
            <span class="res-badge">${st.badge}</span>
          </div>
          <div class="stage-wrap" title="点击选中此风格">
            <canvas class="stage-canvas" width="540" height="214"></canvas>
            <div class="char-labels">
              <span class="char-pill twi">紫悦 Twilight</span>
              <span class="char-pill pinkie">碧琪 Pinkie Pie</span>
            </div>
          </div>
          <div class="card-footer">
            <p class="style-desc">${st.summary}</p>
            <div class="card-bottom-row">
              <div class="tag-list">
                ${st.tags.map(t => `<span class="style-tag">${t}</span>`).join('')}
              </div>
              <button class="pick-btn" data-pick="${st.id}">
                ${st.id === STATE.selectedStyle ? '⭐ 当前已选' : '选择并试走'}
              </button>
            </div>
          </div>
        `;

        const stageCanvas = card.querySelector('.stage-canvas');
        this.cardCanvases.set(st.id, stageCanvas);

        const selectThis = () => this.selectStyle(st.id, true);
        card.querySelector('.stage-wrap').addEventListener('click', selectThis);
        card.querySelector('.pick-btn').addEventListener('click', selectThis);

        grid.appendChild(card);
      });
    }

    selectStyle(styleId, scrollToSandbox) {
      STATE.selectedStyle = styleId;
      const st = this.styles.find(s => s.id === styleId);
      document.querySelectorAll('.style-card').forEach(card => {
        const active = card.dataset.styleId === styleId;
        card.classList.toggle('selected', active);
        const btn = card.querySelector('.pick-btn');
        if (btn) btn.textContent = active ? '⭐ 当前已选' : '选择并试走';
      });
      const pill = document.getElementById('sandbox-style-pill');
      if (pill && st) pill.textContent = `风格 ${st.code} · ${st.name}`;
      if (scrollToSandbox) {
        const sec = document.getElementById('sandbox-section');
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    _bindControls() {
      document.querySelectorAll('.pose-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          STATE.pose = btn.dataset.pose;
          document.querySelectorAll('.pose-btn').forEach(b => b.classList.toggle('active', b === btn));
        });
      });
      document.querySelectorAll('.scale-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          STATE.scaleMode = btn.dataset.scale;
          document.querySelectorAll('.scale-btn').forEach(b => b.classList.toggle('active', b === btn));
        });
      });
      document.querySelectorAll('.bg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          STATE.bgMode = btn.dataset.bg;
          document.querySelectorAll('.bg-btn').forEach(b => b.classList.toggle('active', b === btn));
        });
      });

      const alicornBtn = document.getElementById('btn-toggle-alicorn');
      alicornBtn.addEventListener('click', () => {
        STATE.alicorn = !STATE.alicorn;
        alicornBtn.classList.toggle('active', STATE.alicorn);
        alicornBtn.textContent = STATE.alicorn ? '🪽 紫悦：天角兽' : '🦄 紫悦：独角兽';
      });

      const scarfBtn = document.getElementById('btn-toggle-scarf');
      scarfBtn.addEventListener('click', () => {
        STATE.scarf = !STATE.scarf;
        scarfBtn.classList.toggle('active', STATE.scarf);
      });
    }

    _bindSandbox() {
      const canvas = document.getElementById('sandbox-canvas');
      this.sbCanvas = canvas;
      this.sbCtx = canvas.getContext('2d');

      window.addEventListener('keydown', (e) => {
        const code = e.code;
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          // Only hijack arrows/space if user isn't focused on a button
          if (document.activeElement === document.body || document.activeElement === canvas) {
            e.preventDefault();
          }
        }
        this.sb.keys.add(code);
        if (e.repeat) return;
        if (code === 'Space') this._sbHop();
        if (code === 'KeyC') this._sbToggleSit();
        if (code === 'KeyB') this._sbBoop();
      });

      window.addEventListener('keyup', (e) => this.sb.keys.delete(e.code));
      window.addEventListener('blur', () => this.sb.keys.clear());

      canvas.addEventListener('pointerdown', (e) => {
        const rect = canvas.getBoundingClientRect();
        const tx = ((e.clientX - rect.left) / rect.width) * this.sb.w;
        const ty = ((e.clientY - rect.top) / rect.height) * this.sb.h;
        this.sb.lead.target = { x: Math.max(24, Math.min(this.sb.w - 24, tx)), y: Math.max(62, Math.min(this.sb.h - 10, ty)) };
        this.sb.lead.sit = false;
      });

      document.getElementById('btn-sb-swap').addEventListener('click', () => {
        STATE.leadChar = STATE.leadChar === 'twilight' ? 'pinkie' : 'twilight';
        document.getElementById('btn-sb-swap').textContent =
          STATE.leadChar === 'twilight' ? '🔁 切换领队（当前：紫悦）' : '🔁 切换领队（当前：碧琪）';
      });
      document.getElementById('btn-sb-sit').addEventListener('click', () => this._sbToggleSit());
      document.getElementById('btn-sb-hop').addEventListener('click', () => this._sbHop());
      document.getElementById('btn-sb-boop').addEventListener('click', () => this._sbBoop());
    }

    _sbHop() {
      if (this.sb.lead.z <= 0.5) {
        this.sb.lead.sit = false;
        this.sb.lead.vz = 95;
        this.sb.lead.z = 0.5;
      }
    }

    _sbToggleSit() {
      this.sb.lead.sit = !this.sb.lead.sit;
      this.sb.lead.target = null;
      this.sb.buddy.sit = this.sb.lead.sit;
    }

    _sbBoop() {
      this.sb.lead.boop = 0.65;
      this.sb.buddy.boop = 0.9;
      this.sb.buddy.right = this.sb.lead.x > this.sb.buddy.x;
      this.sb.hearts.push({ x: (this.sb.lead.x + this.sb.buddy.x) / 2, y: Math.min(this.sb.lead.y, this.sb.buddy.y) - 26, life: 1.2 });
      const lines = STATE.leadChar === 'twilight'
        ? ['呀！紫悦贴贴！下雪天最开心啦 💖', 'Boop!! 来一起烤小马饼干呀 ❄️']
        : ['碧琪别蹭啦哈哈，好痒呀 ✨', '冬日小马谷有你真热闹 💜'];
      this.sb.buddy.speech = { text: lines[Math.floor(Math.random() * lines.length)], timer: 3.4 };
    }

    _updateSandbox(dt) {
      const sb = this.sb;
      let dx = 0, dy = 0;
      if (sb.keys.has('KeyA') || sb.keys.has('ArrowLeft')) dx -= 1;
      if (sb.keys.has('KeyD') || sb.keys.has('ArrowRight')) dx += 1;
      if (sb.keys.has('KeyW') || sb.keys.has('ArrowUp')) dy -= 1;
      if (sb.keys.has('KeyS') || sb.keys.has('ArrowDown')) dy += 1;

      if (dx !== 0 || dy !== 0) {
        const l = Math.hypot(dx, dy);
        dx /= l; dy /= l;
        sb.lead.target = null;
        sb.lead.sit = false;
      } else if (sb.lead.target) {
        const tx = sb.lead.target.x - sb.lead.x;
        const ty = sb.lead.target.y - sb.lead.y;
        const d = Math.hypot(tx, ty);
        if (d < 4) sb.lead.target = null;
        else { dx = tx / d; dy = ty / d; }
      }

      const spd = 76;
      sb.lead.vx += (dx * spd - sb.lead.vx) * Math.min(1, 12 * dt);
      sb.lead.vy += (dy * spd * 0.72 - sb.lead.vy) * Math.min(1, 12 * dt);
      if (Math.abs(dx) > 0.1) sb.lead.right = dx > 0;
      sb.lead.x = Math.max(24, Math.min(sb.w - 24, sb.lead.x + sb.lead.vx * dt));
      sb.lead.y = Math.max(62, Math.min(sb.h - 10, sb.lead.y + sb.lead.vy * dt));

      if (sb.lead.z > 0 || sb.lead.vz !== 0) {
        sb.lead.z += sb.lead.vz * dt;
        sb.lead.vz -= 360 * dt;
        if (sb.lead.z <= 0) { sb.lead.z = 0; sb.lead.vz = 0; }
      }
      if (sb.lead.boop > 0) sb.lead.boop = Math.max(0, sb.lead.boop - dt);

      // Companion pony smoothly follows behind!
      const desiredX = sb.lead.x + (sb.lead.right ? -48 : 48);
      const desiredY = sb.lead.y + 2;
      const bdx = desiredX - sb.buddy.x;
      const bdy = desiredY - sb.buddy.y;
      const bdist = Math.hypot(bdx, bdy);
      if (bdist > 10 && !sb.lead.sit) {
        sb.buddy.sit = false;
        const bspd = Math.min(72, bdist * 2.1);
        sb.buddy.vx += ((bdx / bdist) * bspd - sb.buddy.vx) * Math.min(1, 9 * dt);
        sb.buddy.vy += ((bdy / bdist) * bspd * 0.8 - sb.buddy.vy) * Math.min(1, 9 * dt);
        if (Math.abs(sb.buddy.vx) > 4) sb.buddy.right = sb.buddy.vx > 0;
      } else {
        sb.buddy.vx *= Math.max(0, 1 - 10 * dt);
        sb.buddy.vy *= Math.max(0, 1 - 10 * dt);
        sb.buddy.right = sb.lead.x > sb.buddy.x;
      }
      sb.buddy.x = Math.max(24, Math.min(sb.w - 24, sb.buddy.x + sb.buddy.vx * dt));
      sb.buddy.y = Math.max(62, Math.min(sb.h - 10, sb.buddy.y + sb.buddy.vy * dt));
      if (sb.buddy.boop > 0) sb.buddy.boop = Math.max(0, sb.buddy.boop - dt);
      if (sb.buddy.speech) {
        sb.buddy.speech.timer -= dt;
        if (sb.buddy.speech.timer <= 0) sb.buddy.speech = null;
      }

      // Hoofprints
      if (Math.hypot(sb.lead.vx, sb.lead.vy) > 15 && Math.random() < dt * 8) {
        sb.hoofprints.push({ x: sb.lead.x, y: sb.lead.y, life: 2.5 });
      }
      if (Math.hypot(sb.buddy.vx, sb.buddy.vy) > 15 && Math.random() < dt * 7) {
        sb.hoofprints.push({ x: sb.buddy.x, y: sb.buddy.y, life: 2.5 });
      }
      for (let i = sb.hoofprints.length - 1; i >= 0; i--) {
        sb.hoofprints[i].life -= dt;
        if (sb.hoofprints[i].life <= 0) sb.hoofprints.splice(i, 1);
      }

      for (let i = sb.hearts.length - 1; i >= 0; i--) {
        sb.hearts[i].life -= dt;
        sb.hearts[i].y -= 16 * dt;
        if (sb.hearts[i].life <= 0) sb.hearts.splice(i, 1);
      }
    }

    _drawStageBg(ctx, w, h) {
      if (STATE.bgMode === 'grid') {
        ctx.fillStyle = '#edf3f8';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#dde7f0';
        const step = 16;
        for (let y = 0; y < h; y += step) {
          for (let x = 0; x < w; x += step) {
            if (((x / step) + (y / step)) % 2 === 0) ctx.fillRect(x, y, step, step);
          }
        }
        ctx.fillStyle = 'rgba(85, 118, 158, 0.25)';
        ctx.fillRect(0, h - 42, w, 2);
        return;
      }

      const isDusk = STATE.bgMode === 'dusk';
      // Sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.55);
      if (isDusk) {
        skyGrad.addColorStop(0, '#1e2b52');
        skyGrad.addColorStop(1, '#4c4b85');
      } else {
        skyGrad.addColorStop(0, '#b5dcf5');
        skyGrad.addColorStop(1, '#dceefa');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Distant snowy hills
      ctx.fillStyle = isDusk ? '#4a5a82' : '#cde4f5';
      for (let x = 0; x < w; x += 4) {
        const hy = Math.round(h * 0.44 + Math.sin(x * 0.015) * 10);
        ctx.fillRect(x, hy, 4, h - hy);
      }

      // Ponyville snowy ground + subtle frosted central path band
      const groundTop = Math.round(h * 0.52);
      ctx.fillStyle = isDusk ? '#7990b8' : '#e6f3fc';
      ctx.fillRect(0, groundTop, w, h - groundTop);

      // Warm frosted path strip right where ponies stand!
      ctx.fillStyle = isDusk ? '#7d7a8f' : '#dfd4be';
      ctx.fillRect(0, h - 58, w, 34);
      ctx.fillStyle = isDusk ? '#586a8c' : '#b2cce2';
      ctx.fillRect(0, h - 60, w, 3);
      ctx.fillRect(0, h - 25, w, 3);

      // Warm twilight lantern glow bloom
      if (isDusk) {
        const g = ctx.createRadialGradient(w * 0.5, h * 0.48, 8, w * 0.5, h * 0.52, 165);
        g.addColorStop(0, 'rgba(255, 208, 115, 0.32)');
        g.addColorStop(1, 'rgba(255, 208, 115, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    }

    _renderCards() {
      const fps = STATE.pose === 'trot' ? 9 : 1.8;
      const frame = Math.floor(this.time * fps);
      const magicFrame = Math.floor(this.time * 7.5) % 8;

      this.styles.forEach(st => {
        const canvas = this.cardCanvases.get(st.id);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        const w = canvas.width, h = canvas.height;

        this._drawStageBg(ctx, w, h);

        // Compute integer display scale!
        let scale;
        if (STATE.scaleMode === 'pixel4x') {
          scale = 3; // Uniform 3x pixel zoom across all 4 styles so resolution difference is crystal clear!
        } else if (STATE.scaleMode === 'macro') {
          scale = Math.max(3, Math.round(st.visualScale * 1.32));
        } else {
          // Matched visual height (~144px tall on screen) for apples-to-apples aesthetics comparison!
          scale = Math.max(2, Math.round(st.visualScale));
        }

        const drawW = st.size * scale;
        const srcH = st.height || st.size;
        const drawH = srcH * scale;
        const groundScreenY = h - 34;
        const drawY = Math.round(groundScreenY - st.groundY * scale);

        // Twilight Sparkle on LEFT (facing right toward Pinkie!)
        const is6Frame = st.id === 'ponytown' || st.id === 'pt_exact';
        const twiFrame = STATE.pose === 'trot' ? (frame % (is6Frame ? 6 : 4)) : (frame % 2);
        const twiImg = global.FourPonyStyles.getStyledPonySprite(st.id, 'twilight', {
          pose: STATE.pose,
          frame: twiFrame,
          alicorn: STATE.alicorn,
          scarf: STATE.scarf,
          facingRight: true,
          magicFrame
        });
        const twiX = Math.round(w * 0.30 - drawW / 2);
        ctx.drawImage(twiImg, 0, 0, st.size, srcH, twiX, drawY, drawW, drawH);

        // Pinkie Pie on RIGHT (facing left toward Twilight!)
        const pinkFrame = STATE.pose === 'trot' ? ((frame + 2) % (is6Frame ? 6 : 4)) : ((frame + 1) % 2);
        const pinkImg = global.FourPonyStyles.getStyledPonySprite(st.id, 'pinkie', {
          pose: STATE.pose,
          frame: pinkFrame,
          alicorn: false,
          scarf: STATE.scarf,
          facingRight: false
        });
        const pinkX = Math.round(w * 0.70 - drawW / 2);
        ctx.drawImage(pinkImg, 0, 0, st.size, srcH, pinkX, drawY, drawW, drawH);

        // Cute floating pixel heart between them when in Happy/Boop pose!
        if (STATE.pose === 'happy') {
          const hy = Math.round(h * 0.32 + Math.sin(this.time * 5) * 5);
          const hx = Math.round(w * 0.5);
          ctx.fillStyle = '#ff5e92';
          const s = 4;
          ctx.fillRect(hx - 2 * s, hy - s, 2 * s, 2 * s);
          ctx.fillRect(hx + s, hy - s, 2 * s, 2 * s);
          ctx.fillRect(hx - 2 * s, hy, 5 * s, 2 * s);
          ctx.fillRect(hx - s, hy + 2 * s, 3 * s, s);
          ctx.fillRect(hx, hy + 3 * s, s, s);
        }

        // Gentle falling snowflakes (except grid mode)
        if (STATE.bgMode !== 'grid') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
          for (const fl of this.cardFlakes) {
            const fx = Math.round(((fl.x + this.time * fl.vx + Math.sin(this.time * 1.5 + fl.phase) * 0.015) % 1 + 1) % 1 * w);
            const fy = Math.round(((fl.y + this.time * fl.vy) % 1) * h);
            ctx.fillRect(fx, fy, fl.size * 2, fl.size * 2);
          }
        }
      });
    }

    _renderSandbox() {
      const canvas = this.sbCanvas;
      const ctx = this.sbCtx;
      if (!canvas) return;
      ctx.imageSmoothingEnabled = false;
      const sb = this.sb;
      const st = this.styles.find(s => s.id === STATE.selectedStyle) || this.styles[0];

      // Render ENTIRE sandbox onto 1:1 logical pixel buffer (sb.w x sb.h) so environment & ponies share IDENTICAL pixel density!
      const bctx = this.sbBufCtx;
      bctx.imageSmoothingEnabled = false;
      const lw = sb.w, lh = sb.h;
      const isDusk = STATE.bgMode === 'dusk';

      // 1:1 Pony Town snowy meadow + scalloped sandy path
      bctx.fillStyle = STATE.bgMode === 'grid' ? '#edf3f8' : (isDusk ? '#6b82ab' : '#ddeefa');
      bctx.fillRect(0, 0, lw, lh);
      if (STATE.bgMode === 'grid') {
        bctx.fillStyle = '#dde7f0';
        for (let y = 0; y < lh; y += 8) {
          for (let x = 0; x < lw; x += 8) {
            if (((x >> 3) + (y >> 3)) % 2 === 0) bctx.fillRect(x, y, 8, 8);
          }
        }
      } else {
        for (let x = 0; x < lw; x++) {
          const topY = 62 + Math.round(Math.sin(x * 0.16) * 2.1);
          const botY = 98 + Math.round(Math.sin(x * 0.14 + 1.3) * 1.8);
          bctx.fillStyle = isDusk ? '#7e798f' : '#e2d4b5';
          bctx.fillRect(x, topY, 1, botY - topY);
          bctx.fillStyle = isDusk ? '#69657a' : '#c8b796';
          bctx.fillRect(x, topY, 1, 2);
          bctx.fillStyle = isDusk ? '#526587' : '#a4c0d8';
          bctx.fillRect(x, topY - 1, 1, 1);
          bctx.fillRect(x, botY, 1, 1);
        }
        for (let i = 0; i < 24; i++) {
          const px = (i * 47 + 13) % (lw - 10) + 5;
          const py = 67 + ((i * 19) % 26);
          bctx.fillStyle = isDusk ? '#6b677c' : '#c8b693';
          bctx.fillRect(px, py, 3, 2);
        }
      }

      // 1:1 Logical pixel hoofprints
      for (const hp of sb.hoofprints) {
        bctx.fillStyle = `rgba(125, 160, 194, ${(Math.min(1, hp.life) * 0.5).toFixed(2)})`;
        bctx.fillRect(Math.round(hp.x) - 1, Math.round(hp.y), 2, 1);
      }

      // Depth-sorted 1:1 props + ponies (ZERO mixels!)
      const leadChar = STATE.leadChar;
      const buddyChar = leadChar === 'twilight' ? 'pinkie' : 'twilight';
      const actors = [
        { actor: sb.lead, charId: leadChar, label: leadChar === 'twilight' ? '紫悦 (你)' : '碧琪 (你)' },
        { actor: sb.buddy, charId: buddyChar, label: buddyChar === 'twilight' ? '紫悦' : '碧琪' }
      ];
      const drawList = [
        { y: 56, draw: () => { const sp = this.worldSprites.pineSmall; bctx.drawImage(sp.canvas, Math.round(48 - sp.anchorX), Math.round(56 - sp.anchorY)); } },
        { y: 55, draw: () => { const sp = this.worldSprites.bench; bctx.drawImage(sp.canvas, Math.round(190 - sp.anchorX), Math.round(55 - sp.anchorY)); } },
        { y: 58, draw: () => { const sp = this.worldSprites.lantern; bctx.drawImage(sp.canvas, Math.round(148 - sp.anchorX), Math.round(58 - sp.anchorY)); } },
        { y: 59, draw: () => { const sp = this.worldSprites.snowman; bctx.drawImage(sp.canvas, Math.round(326 - sp.anchorX), Math.round(59 - sp.anchorY)); } }
      ];

      const srcH = st.height || st.size;
      const is6Frame = st.id === 'ponytown' || st.id === 'pt_exact';
      const labelQueue = [];

      for (const item of actors) {
        drawList.push({
          y: item.actor.y,
          draw: () => {
            const a = item.actor;
            const speed = Math.hypot(a.vx, a.vy);
            let pose = 'idle';
            let frame = Math.floor(this.time * 1.8) % 2;
            if (a.boop > 0) pose = 'happy';
            else if (speed > 10) { pose = 'trot'; frame = Math.floor(this.time * 10) % (is6Frame ? 6 : 4); }
            else if (a.sit) pose = 'sit';
            const img = global.FourPonyStyles.getStyledPonySprite(st.id, item.charId, {
              pose, frame, alicorn: STATE.alicorn, scarf: STATE.scarf,
              facingRight: a.right, magicFrame: Math.floor(this.time * 7.5) % 8
            });
            const px = Math.round(a.x - st.size / 2);
            const py = Math.round(a.y - st.groundY - a.z * 0.7);
            bctx.drawImage(img, px, py);
            labelQueue.push({ item, topY: py });
          }
        });
      }
      drawList.sort((a, b) => a.y - b.y);
      for (const entry of drawList) entry.draw();

      // 1:1 Logical pixel floating hearts
      for (const ht of sb.hearts) {
        const hx = Math.round(ht.x), hy = Math.round(ht.y);
        bctx.fillStyle = '#ff5c92';
        bctx.fillRect(hx - 2, hy - 1, 2, 2); bctx.fillRect(hx + 1, hy - 1, 2, 2);
        bctx.fillRect(hx - 2, hy, 5, 2); bctx.fillRect(hx - 1, hy + 2, 3, 1);
      }

      // 1:1 Logical pixel snowflakes
      if (STATE.bgMode !== 'grid') {
        bctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        for (const fl of this.cardFlakes) {
          const fx = Math.floor(((fl.x + this.time * fl.vx) % 1 + 1) % 1 * lw);
          const fy = Math.floor(((fl.y + this.time * fl.vy) % 1) * lh);
          bctx.fillRect(fx, fy, fl.size, fl.size);
        }
      }

      // Uniform crisp integer blit to display canvas!
      const cw = canvas.width, ch = canvas.height;
      const sx = cw / lw, sy = ch / lh;
      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(this.sbBuf, 0, 0, lw, lh, 0, 0, cw, ch);

      // Crisp UI labels (above head) & speech bubbles on top
      for (const { item, topY } of labelQueue) {
        const a = item.actor;
        const nameY = Math.max(14, Math.round(topY * sy) + 6);
        ctx.font = '600 12px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(18, 26, 40, 0.78)';
        ctx.fillText(item.label, Math.round(a.x * sx) + 1, nameY + 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(item.label, Math.round(a.x * sx), nameY);
        if (a.speech) {
          ctx.font = '500 12px "Microsoft YaHei", sans-serif';
          const tw = ctx.measureText(a.speech.text).width + 18;
          const bx = Math.round(a.x * sx - tw / 2);
          const by = Math.max(4, nameY - 36);
          ctx.fillStyle = 'rgba(22, 28, 42, 0.86)';
          ctx.fillRect(bx, by, tw, 24);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(a.speech.text, Math.round(a.x * sx), by + 16);
        }
      }
    }

    _loop(now) {
      const dt = Math.max(0, Math.min(0.05, (now - this.lastNow) / 1000));
      this.lastNow = now;
      this.time += dt;

      this._updateSandbox(dt);
      this._renderCards();
      this._renderSandbox();

      requestAnimationFrame(this._loop.bind(this));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.styleGalleryApp = new StyleGalleryApp();
  });
})(window);
