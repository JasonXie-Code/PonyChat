const PonyvilleEffects = (function () {
  'use strict';

  // =========================================================================
  // 1:1 LOGICAL PIXEL EFFECTS (Hoofprints, Water Ripples, Embers, Leaves,
  //                            Hearts, Sparkles, Smoke, Sleep Zzz!)
  // =========================================================================
  const LEAF_PALETTES = {
    spring: ['#ffb8dc', '#ffe4f2'],
    summer: ['#7fd656', '#a6f070'],
    autumn: ['#d64b2e', '#f0be42', '#e67e28'],
    winter: ['#ffffff', '#d6eefb']
  };

  function normalizeLeafSeason(season) {
    if (season === true || season === 'winter') return 'winter';
    if (season === 'spring') return 'spring';
    if (season === 'autumn' || season === 'fall') return 'autumn';
    return 'summer';
  }

  // Crisp 1:1 integer pixel ellipse outline (zero anti-aliasing, zero duplicate pixels)
  function plotPixelEllipse(pctx, cx, cy, rx, ry) {
    if (rx <= 0 && ry <= 0) {
      pctx.fillRect(cx, cy, 1, 1);
      return;
    }
    if (ry <= 0) {
      pctx.fillRect(cx - rx, cy, rx * 2 + 1, 1);
      return;
    }
    if (rx <= 0) {
      pctx.fillRect(cx, cy - ry, 1, ry * 2 + 1);
      return;
    }
    const rx2 = rx * rx;
    const ry2 = ry * ry;
    const twoRx2 = 2 * rx2;
    const twoRy2 = 2 * ry2;
    let x = 0;
    let y = ry;
    let px = 0;
    let py = twoRx2 * y;

    const plot4 = (ix, iy) => {
      pctx.fillRect(cx + ix, cy + iy, 1, 1);
      if (ix > 0) pctx.fillRect(cx - ix, cy + iy, 1, 1);
      if (iy > 0) pctx.fillRect(cx + ix, cy - iy, 1, 1);
      if (ix > 0 && iy > 0) pctx.fillRect(cx - ix, cy - iy, 1, 1);
    };

    // Region 1
    let p = Math.round(ry2 - rx2 * ry + 0.25 * rx2);
    while (px < py) {
      plot4(x, y);
      x++;
      px += twoRy2;
      if (p < 0) {
        p += ry2 + px;
      } else {
        y--;
        py -= twoRx2;
        p += ry2 + px - py;
      }
    }

    // Region 2
    p = Math.round(ry2 * (x + 0.5) * (x + 0.5) + rx2 * (y - 1) * (y - 1) - rx2 * ry2);
    while (y >= 0) {
      plot4(x, y);
      y--;
      py -= twoRx2;
      if (p > 0) {
        p += rx2 - py;
      } else {
        x++;
        px += twoRy2;
        p += rx2 - py + px;
      }
    }
  }

  class PixelEffects {
    constructor() {
      this.hoofprints = [];
      this.waterRipples = [];
      this.hearts = [];
      this.sparkles = [];
      this.smokes = [];
      this.sleepZs = [];
      this.embers = [];
      this.leafRustles = [];
    }

    addSleepZ(x, y, lookRight) {
      const dir = lookRight ? 1 : -1;
      this.sleepZs.push({
        x,
        y,
        vx: dir * (3.2 + Math.random() * 1.8),
        vy: -8.5 - Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
        life: 2.1,
        maxLife: 2.1
      });
      if (this.sleepZs.length > 48) this.sleepZs.shift();
    }

    addSmoke(x, y, col) {
      this.smokes.push({
        x: x + (Math.random() - 0.5) * 2,
        y,
        vx: 4.5 + Math.random() * 4.5,
        vy: -9.5 - Math.random() * 4.5,
        phase: Math.random() * Math.PI * 2,
        life: 2.3 + Math.random() * 0.9,
        maxLife: 3.2,
        col: col || '#f4f7fb'
      });
      if (this.smokes.length > 90) this.smokes.shift();
    }

    // Official Pony Town Pegasus/Alicorn takeoff cloud puff under hooves!
    addTakeoffPuff(x, y) {
      const offsets = [
        [-10, -2, -14, -8], [-5, -4, -7, -14], [0, -5, 0, -16],
        [5, -4, 7, -14], [10, -2, 14, -8], [-7, 0, -10, -4], [7, 0, 10, -4]
      ];
      for (const [ox, oy, vx, vy] of offsets) {
        this.smokes.push({
          x: x + ox, y: y + oy,
          vx, vy,
          phase: Math.random() * Math.PI * 2,
          life: 0.45 + Math.random() * 0.16,
          maxLife: 0.60,
          col: '#f2f6fb'
        });
      }
      if (this.smokes.length > 100) this.smokes.splice(0, this.smokes.length - 100);
    }

    addHoofprint(x, y, winter) {
      this.hoofprints.push({ x: Math.round(x), y: Math.round(y), life: 3.4, maxLife: 3.4, winter });
      if (this.hoofprints.length > 90) this.hoofprints.shift();
    }

    addHeart(x, y, col) {
      this.hearts.push({
        x, y,
        vx: (Math.random() - 0.5) * 10,
        vy: -16 - Math.random() * 8,
        life: 1.35, maxLife: 1.35,
        col: col || '#ff5c93'
      });
    }

    addSparkles(x, y, col, count) {
      const n = count || 8;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + Math.random() * 0.5;
        const spd = 16 + Math.random() * 26;
        this.sparkles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 8,
          life: 0.45 + Math.random() * 0.4,
          col: i % 2 === 0 ? (col || '#ffe875') : '#ffffff'
        });
      }
    }

    // Expanding 1:1 pixel cyan-white oval water ring (shallow wading & fish splashes)
    addWaterRipple(x, y) {
      this.waterRipples.push({
        x: Math.round(x),
        y: Math.round(y),
        life: 0.65,
        maxLife: 0.65
      });
      if (this.waterRipples.length > 60) this.waterRipples.shift();
    }

    // Warm rising glowing orange-gold campfire ember spark
    addEmber(x, y) {
      const life = 0.9 + Math.random() * 0.6;
      this.embers.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 2,
        vx: (Math.random() - 0.5) * 4.5,
        vy: -14 - Math.random() * 8,
        phase: Math.random() * Math.PI * 2,
        freq: 3.4 + Math.random() * 2.4,
        amp: 3.8 + Math.random() * 4.2,
        life,
        maxLife: life,
        wide: Math.random() < 0.36
      });
      if (this.embers.length > 60) this.embers.shift();
    }

    // 3 tiny crisp 1:1 pixel rustling leaf / petal / snow particles from bushes & flowers
    addLeafRustle(x, y, season) {
      const s = normalizeLeafSeason(season);
      const pal = LEAF_PALETTES[s] || LEAF_PALETTES.summer;
      const isWinter = s === 'winter';
      for (let i = 0; i < 3; i++) {
        const dir = i === 0 ? -1 : (i === 1 ? 1 : (Math.random() < 0.5 ? -1 : 1));
        const life = 0.75 + Math.random() * 0.35;
        this.leafRustles.push({
          x: x + (Math.random() - 0.5) * 6,
          y: y - 2 - Math.random() * 4,
          vx: dir * (7 + Math.random() * 10) + (Math.random() - 0.5) * 4,
          vy: -12 - Math.random() * 11,
          gravity: 24 + Math.random() * 8,
          maxFall: 10 + Math.random() * 6,
          phase: Math.random() * Math.PI * 2,
          life,
          maxLife: life,
          col: pal[Math.floor(Math.random() * pal.length)],
          winter: isWinter
        });
      }
      if (this.leafRustles.length > 80) {
        this.leafRustles.splice(0, this.leafRustles.length - 80);
      }
    }

    update(dt) {
      for (let i = this.hoofprints.length - 1; i >= 0; i--) {
        this.hoofprints[i].life -= dt;
        if (this.hoofprints[i].life <= 0) this.hoofprints.splice(i, 1);
      }
      for (let i = this.waterRipples.length - 1; i >= 0; i--) {
        this.waterRipples[i].life -= dt;
        if (this.waterRipples[i].life <= 0) this.waterRipples.splice(i, 1);
      }
      for (let i = this.hearts.length - 1; i >= 0; i--) {
        const h = this.hearts[i];
        h.life -= dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        if (h.life <= 0) this.hearts.splice(i, 1);
      }
      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const s = this.sparkles[i];
        s.life -= dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.max(0, 1 - 3 * dt);
        s.vy *= Math.max(0, 1 - 3 * dt);
        if (s.life <= 0) this.sparkles.splice(i, 1);
      }
      for (let i = this.smokes.length - 1; i >= 0; i--) {
        const sm = this.smokes[i];
        sm.phase += dt * 2.4;
        sm.x += (sm.vx + Math.sin(sm.phase) * 3.2) * dt;
        sm.y += sm.vy * dt;
        sm.vy *= Math.max(0.85, 1 - 0.18 * dt);
        sm.life -= dt;
        if (sm.life <= 0) this.smokes.splice(i, 1);
      }
      for (let i = this.sleepZs.length - 1; i >= 0; i--) {
        const z = this.sleepZs[i];
        z.phase += dt * 3.2;
        z.x += (z.vx + Math.sin(z.phase) * 2.2) * dt;
        z.y += z.vy * dt;
        z.life -= dt;
        if (z.life <= 0) this.sleepZs.splice(i, 1);
      }
      for (let i = this.embers.length - 1; i >= 0; i--) {
        const e = this.embers[i];
        e.phase += dt * e.freq;
        e.x += (e.vx + Math.sin(e.phase) * e.amp) * dt;
        e.y += e.vy * dt;
        e.vy *= Math.max(0.88, 1 - 0.22 * dt);
        e.life -= dt;
        if (e.life <= 0) this.embers.splice(i, 1);
      }
      for (let i = this.leafRustles.length - 1; i >= 0; i--) {
        const lf = this.leafRustles[i];
        lf.phase += dt * 6.4;
        lf.vx *= Math.max(0.7, 1 - 2.6 * dt);
        lf.vy = Math.min(lf.maxFall, lf.vy + lf.gravity * dt);
        lf.x += (lf.vx + Math.sin(lf.phase) * 7.2) * dt;
        lf.y += lf.vy * dt;
        lf.life -= dt;
        if (lf.life <= 0) this.leafRustles.splice(i, 1);
      }
    }

    drawGround(pctx, camLeft, camTop) {
      const cw = pctx.canvas ? pctx.canvas.width : 9999;
      const ch = pctx.canvas ? pctx.canvas.height : 9999;

      for (let i = 0; i < this.hoofprints.length; i++) {
        const hp = this.hoofprints[i];
        const a = Math.min(0.45, (hp.life / hp.maxLife) * 0.5);
        pctx.fillStyle = hp.winter ? `rgba(130, 162, 194, ${a.toFixed(2)})` : `rgba(150, 126, 92, ${a.toFixed(2)})`;
        pctx.fillRect(hp.x - camLeft, hp.y - camTop, 2, 1);
      }

      // Expanding 1:1 pixel cyan-white oval water rings
      for (let i = 0; i < this.waterRipples.length; i++) {
        const r = this.waterRipples[i];
        const sx = Math.round(r.x - camLeft);
        const sy = Math.round(r.y - camTop);
        if (sx < -14 || sy < -10 || sx > cw + 14 || sy > ch + 10) continue;
        const age = 1 - Math.max(0, Math.min(1, r.life / r.maxLife));
        const rx = Math.round(2 + age * 7);
        const ry = Math.round(1 + age * 3);
        const alpha = Math.min(0.92, (1 - age) * 1.05);
        if (alpha <= 0.04) continue;
        pctx.globalAlpha = alpha;
        pctx.fillStyle = age < 0.28 ? '#ffffff' : (age < 0.64 ? '#b8f2ff' : '#6ed2f4');
        plotPixelEllipse(pctx, sx, sy, rx, ry);
      }
      pctx.globalAlpha = 1;
    }

    drawOverlay(pctx, camLeft, camTop) {
      const cw = pctx.canvas ? pctx.canvas.width : 9999;
      const ch = pctx.canvas ? pctx.canvas.height : 9999;

      // Crisp 1:1 5×5 Pixel Hearts!
      // Rising & smoothly dissipating 1:1 pixel chimney / train smoke puffs!
      for (let i = 0; i < this.smokes.length; i++) {
        const sm = this.smokes[i];
        const age = 1 - Math.max(0, Math.min(1, sm.life / sm.maxLife)); // 0 fresh -> 1 dissipated
        const sx = Math.round(sm.x - camLeft);
        const sy = Math.round(sm.y - camTop);
        const alpha = age < 0.15 ? (age / 0.15) * 0.78 : (1 - age) * 0.78;
        if (alpha <= 0.03) continue;
        pctx.globalAlpha = alpha;
        pctx.fillStyle = sm.col;
        if (age < 0.30) {
          // Crisp compact puff right above chimney
          pctx.fillRect(sx - 1, sy - 1, 3, 3);
          pctx.fillRect(sx - 2, sy, 5, 1);
        } else if (age < 0.65) {
          // Expanding soft billowing pixel puff
          pctx.fillRect(sx - 2, sy - 2, 5, 4);
          pctx.fillRect(sx - 3, sy - 1, 7, 2);
          pctx.fillStyle = '#d7e2f0';
          pctx.fillRect(sx - 1, sy + 1, 4, 1);
        } else {
          // Breaking apart & fading wisps as smoke dissipates!
          pctx.fillRect(sx - 3, sy - 1, 3, 2);
          pctx.fillRect(sx + 2, sy - 2, 2, 2);
          pctx.fillRect(sx, sy + 1, 2, 1);
        }
      }
      pctx.globalAlpha = 1;

      // Warm rising glowing 1:1 campfire embers
      for (let i = 0; i < this.embers.length; i++) {
        const e = this.embers[i];
        const sx = Math.round(e.x - camLeft);
        const sy = Math.round(e.y - camTop);
        if (sx < -4 || sy < -4 || sx > cw + 4 || sy > ch + 4) continue;
        const age = 1 - Math.max(0, Math.min(1, e.life / e.maxLife));
        const flicker = 0.80 + 0.20 * Math.sin(e.phase * 2.2);
        const alpha = (age > 0.70 ? (1 - (age - 0.70) / 0.30) : 1) * flicker;
        if (alpha <= 0.04) continue;
        pctx.globalAlpha = alpha;
        pctx.fillStyle = age < 0.30 ? '#fff4a6' : (age < 0.68 ? '#ff9f2e' : '#e6492e');
        const w = (e.wide && age < 0.55) ? 2 : 1;
        pctx.fillRect(sx, sy, w, 1);
      }
      pctx.globalAlpha = 1;

      // Crisp 1:1 rustling leaf / petal / snow particles from bushes & flowers
      for (let i = 0; i < this.leafRustles.length; i++) {
        const lf = this.leafRustles[i];
        const sx = Math.round(lf.x - camLeft);
        const sy = Math.round(lf.y - camTop);
        if (sx < -4 || sy < -4 || sx > cw + 4 || sy > ch + 4) continue;
        const age = 1 - Math.max(0, Math.min(1, lf.life / lf.maxLife));
        const alpha = age > 0.70 ? (1 - (age - 0.70) / 0.30) : 0.95;
        if (alpha <= 0.04) continue;
        pctx.globalAlpha = alpha;
        pctx.fillStyle = lf.col;
        if (lf.winter) {
          pctx.fillRect(sx, sy, 1, 1);
        } else if (Math.sin(lf.phase) > 0) {
          pctx.fillRect(sx, sy, 2, 1);
        } else {
          pctx.fillRect(sx, sy, 1, 1);
          pctx.fillRect(sx + 1, sy + 1, 1, 1);
        }
      }
      pctx.globalAlpha = 1;

      for (let i = 0; i < this.hearts.length; i++) {
        const h = this.hearts[i];
        const hx = Math.round(h.x - camLeft);
        const hy = Math.round(h.y - camTop);
        pctx.globalAlpha = Math.min(1, h.life * 2);
        pctx.fillStyle = h.col;
        pctx.fillRect(hx - 2, hy - 1, 2, 2);
        pctx.fillRect(hx + 1, hy - 1, 2, 2);
        pctx.fillRect(hx - 2, hy, 5, 2);
        pctx.fillRect(hx - 1, hy + 2, 3, 1);
        pctx.fillRect(hx, hy + 3, 1, 1);
        pctx.fillStyle = '#ffffff';
        pctx.fillRect(hx - 1, hy - 1, 1, 1);
      }
      pctx.globalAlpha = 1;

      // 1:1 Pixel Magic / Teleport Sparkles!
      for (let i = 0; i < this.sparkles.length; i++) {
        const s = this.sparkles[i];
        const sx = Math.round(s.x - camLeft);
        const sy = Math.round(s.y - camTop);
        pctx.fillStyle = s.col;
        if (s.life > 0.25) {
          pctx.fillRect(sx - 1, sy, 3, 1);
          pctx.fillRect(sx, sy - 1, 1, 3);
        } else {
          pctx.fillRect(sx, sy, 1, 1);
        }
      }

      // Exact Ref 6 1:1 Pixel Floating Sleep Z / z Particles (1x1 dot -> 3x3 z -> 4x4 Z!)
      for (let i = 0; i < this.sleepZs.length; i++) {
        const z = this.sleepZs[i];
        const age = 1 - Math.max(0, Math.min(1, z.life / z.maxLife));
        const zx = Math.round(z.x - camLeft);
        const zy = Math.round(z.y - camTop);
        const alpha = age > 0.72 ? (1 - (age - 0.72) / 0.28) : 1;
        if (alpha <= 0.04) continue;
        pctx.globalAlpha = alpha;
        pctx.fillStyle = '#000000';
        if (age < 0.22) {
          // Exact Ref 6 tiny 1x1 pixel dot emerging from muzzle!
          pctx.fillRect(zx, zy, 1, 1);
        } else if (age < 0.52) {
          // Crisp 3x3 lowercase pixel 'z'
          pctx.fillRect(zx - 1, zy - 1, 3, 1);
          pctx.fillRect(zx, zy, 1, 1);
          pctx.fillRect(zx - 1, zy + 1, 3, 1);
        } else {
          // Exact Ref 6 4x4 pixel 'Z' (BBBB / ..B. / .B.. / BBBB)
          pctx.fillRect(zx - 2, zy - 2, 4, 1);
          pctx.fillRect(zx, zy - 1, 1, 1);
          pctx.fillRect(zx - 1, zy, 1, 1);
          pctx.fillRect(zx - 2, zy + 1, 4, 1);
        }
      }
      pctx.globalAlpha = 1;
    }
  }

  return {
    PixelEffects
  };
})();
