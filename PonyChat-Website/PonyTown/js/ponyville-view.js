const PonyvilleRendering = (function (global) {
  'use strict';

  const TIME_MODES = [
    { id: 'day',   icon: '☀️', label: '晴昼', tint: null, lightAlpha: 0.14 },
    { id: 'dusk',  icon: '🌇', label: '黄昏', tint: 'rgba(54, 34, 82, 0.34)', lightAlpha: 0.72 },
    { id: 'night', icon: '🌙', label: '星夜', tint: 'rgba(14, 22, 58, 0.56)', lightAlpha: 0.98 }
  ];

  // Real-time 30-minute day/night cycle synchronized across all players (:00-:30 & :30-:00):
  //   0:00 -  3:00 ( 3 min) : Dawn  (黎明)  \
  //   3:00 - 17:00 (14 min) : Day   (晴昼)   } 20 min Daytime
  //  17:00 - 20:00 ( 3 min) : Dusk  (黄昏)  /
  //  20:00 - 30:00 (10 min) : Night (星夜)   } 10 min Nighttime
  const WORLD_CYCLE_SEC = 1800;
  const DAWN_END_SEC    = 180;
  const DAY_END_SEC     = 1020;
  const DUSK_END_SEC    = 1200;

  function smoothstep(t) {
    const c = t <= 0 ? 0 : (t >= 1 ? 1 : t);
    return c * c * (3 - 2 * c);
  }

  function lerpRgba(a, b, t) {
    const s = smoothstep(t);
    const r = Math.round(a[0] + (b[0] - a[0]) * s);
    const g = Math.round(a[1] + (b[1] - a[1]) * s);
    const bl = Math.round(a[2] + (b[2] - a[2]) * s);
    const al = a[3] + (b[3] - a[3]) * s;
    return al < 0.008 ? null : `rgba(${r}, ${g}, ${bl}, ${al.toFixed(3)})`;
  }

  function computeWorldClock(nowMsInput) {
    const nowMs = (typeof nowMsInput === 'number' && Number.isFinite(nowMsInput)) ? nowMsInput : Date.now();
    const cycleMs = WORLD_CYCLE_SEC * 1000;
    const cycleIndex = Math.floor(nowMs / cycleMs);
    const cycleSec = (((nowMs % cycleMs) + cycleMs) % cycleMs) / 1000;

    let phase, phaseProgress, phaseRemainingSec, nextPhaseLabel, label, iconName, timeIdx, bgmTimeIdx;
    let extTint, intTint, lightAlpha, cloudAlpha, fireflyAlpha, gameMinutesFloat;

    const EXT_NIGHT = [14, 22, 58, 0.56];
    const EXT_DAWN  = [118, 60, 82, 0.27];
    const EXT_DUSK  = [64, 34, 82, 0.34];
    const INT_NIGHT = [18, 16, 44, 0.36];
    const INT_DAWN  = [76, 42, 64, 0.16];
    const INT_DUSK  = [48, 28, 66, 0.20];

    if (cycleSec < DAWN_END_SEC) {
      phase = 'dawn';
      phaseProgress = cycleSec / DAWN_END_SEC;
      phaseRemainingSec = DAWN_END_SEC - cycleSec;
      nextPhaseLabel = '晴昼';
      label = '黎明';
      iconName = 'sunset';
      timeIdx = phaseProgress < 0.72 ? 1 : 0;
      bgmTimeIdx = 0; // Morning sunrise BGM
      if (phaseProgress < 0.5) {
        const u = phaseProgress * 2;
        extTint = lerpRgba(EXT_NIGHT, EXT_DAWN, u);
        intTint = lerpRgba(INT_NIGHT, INT_DAWN, u);
        lightAlpha = 0.98 + (0.54 - 0.98) * smoothstep(u);
        cloudAlpha = 0;
        fireflyAlpha = 1 - smoothstep(u);
      } else {
        const u = (phaseProgress - 0.5) * 2;
        extTint = lerpRgba(EXT_DAWN, [EXT_DAWN[0], EXT_DAWN[1], EXT_DAWN[2], 0], u);
        intTint = lerpRgba(INT_DAWN, [INT_DAWN[0], INT_DAWN[1], INT_DAWN[2], 0], u);
        lightAlpha = 0.54 + (0.14 - 0.54) * smoothstep(u);
        cloudAlpha = smoothstep(u);
        fireflyAlpha = 0;
      }
      // 05:00 -> 07:00
      gameMinutesFloat = 300 + phaseProgress * 120;
    } else if (cycleSec < DAY_END_SEC) {
      phase = 'day';
      phaseProgress = (cycleSec - DAWN_END_SEC) / (DAY_END_SEC - DAWN_END_SEC);
      phaseRemainingSec = DAY_END_SEC - cycleSec;
      nextPhaseLabel = '黄昏';
      label = '晴昼';
      iconName = 'sun';
      timeIdx = 0;
      bgmTimeIdx = 0;
      extTint = null;
      intTint = null;
      lightAlpha = 0.14;
      cloudAlpha = 1.0;
      fireflyAlpha = 0;
      // 07:00 -> 17:30
      gameMinutesFloat = 420 + phaseProgress * 630;
    } else if (cycleSec < DUSK_END_SEC) {
      phase = 'dusk';
      phaseProgress = (cycleSec - DAY_END_SEC) / (DUSK_END_SEC - DAY_END_SEC);
      phaseRemainingSec = DUSK_END_SEC - cycleSec;
      nextPhaseLabel = '星夜';
      label = '黄昏';
      iconName = 'sunset';
      timeIdx = 1;
      bgmTimeIdx = 1;
      if (phaseProgress < 0.5) {
        const u = phaseProgress * 2;
        extTint = lerpRgba([EXT_DUSK[0], EXT_DUSK[1], EXT_DUSK[2], 0], EXT_DUSK, u);
        intTint = lerpRgba([INT_DUSK[0], INT_DUSK[1], INT_DUSK[2], 0], INT_DUSK, u);
        lightAlpha = 0.14 + (0.72 - 0.14) * smoothstep(u);
        cloudAlpha = 1 - smoothstep(u);
        fireflyAlpha = 0;
      } else {
        const u = (phaseProgress - 0.5) * 2;
        extTint = lerpRgba(EXT_DUSK, EXT_NIGHT, u);
        intTint = lerpRgba(INT_DUSK, INT_NIGHT, u);
        lightAlpha = 0.72 + (0.98 - 0.72) * smoothstep(u);
        cloudAlpha = 0;
        fireflyAlpha = smoothstep(u);
      }
      // 17:30 -> 19:30
      gameMinutesFloat = 1050 + phaseProgress * 120;
    } else {
      phase = 'night';
      phaseProgress = (cycleSec - DUSK_END_SEC) / (WORLD_CYCLE_SEC - DUSK_END_SEC);
      phaseRemainingSec = WORLD_CYCLE_SEC - cycleSec;
      nextPhaseLabel = '黎明';
      label = '星夜';
      iconName = 'moon';
      timeIdx = 2;
      bgmTimeIdx = 2;
      extTint = 'rgba(14, 22, 58, 0.56)';
      intTint = 'rgba(18, 16, 44, 0.36)';
      lightAlpha = 0.98;
      cloudAlpha = 0;
      fireflyAlpha = 1.0;
      // 19:30 -> 05:00 (+9.5h = 570 min wrapping midnight)
      gameMinutesFloat = (1170 + phaseProgress * 570) % 1440;
    }

    const totalMins = Math.floor(gameMinutesFloat) % 1440;
    const gameHours = Math.floor(totalMins / 60);
    const gameMinutes = totalMins % 60;
    const gameTimeText = `${gameHours < 10 ? '0' : ''}${gameHours}:${gameMinutes < 10 ? '0' : ''}${gameMinutes}`;

    return {
      nowMs,
      cycleIndex,
      cycleSec,
      phase,
      phaseProgress,
      phaseRemainingSec,
      nextPhaseLabel,
      label,
      iconName,
      timeIdx,
      bgmTimeIdx,
      gameHours,
      gameMinutes,
      gameTimeText,
      lightingExt: { tint: extTint, lightAlpha, cloudAlpha, fireflyAlpha },
      lightingInt: { tint: intTint, lightAlpha }
    };
  }

  function residentHouseNightRoll(houseId, nightSeed) {
    let h = ((nightSeed | 0) * 1442695041 + 2166136261) | 0;
    for (let i = 0; i < houseId.length; i++) {
      h ^= houseId.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function isResidentHouseLightOff(houseId, clock) {
    if (!houseId || !clock) return false;
    const phase = clock.phase;
    // Lights turn back on at dusk and stay on through early evening
    if (phase !== 'night' && phase !== 'dawn') return false;
    const nightSeed = phase === 'dawn' ? ((clock.cycleIndex | 0) - 1) : (clock.cycleIndex | 0);
    const roll = residentHouseNightRoll(houseId, nightSeed);
    // ~78% of resident cottages turn off randomly during the second half of the night (23:30..02:00)
    // and stay off through dawn until the next day's dusk!
    const SLEEP_RATIO = 0.78;
    if (roll >= SLEEP_RATIO) return false;
    if (phase === 'dawn') return true;
    const offAt = 0.42 + (roll / SLEEP_RATIO) * 0.26;
    return (clock.phaseProgress || 0) >= offAt;
  }

  function hexToRgbCsv(hex, fallback) {
    if (!hex || typeof hex !== 'string') return fallback || '255, 212, 128';
    let s = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    if (s.length !== 6) return fallback || '255, 212, 128';
    const n = parseInt(s, 16);
    if (Number.isNaN(n)) return fallback || '255, 212, 128';
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }

  function plotPixelLine(pctx, x0, y0, x1, y1, col, thick) {
    pctx.fillStyle = col;
    let ix0 = Math.round(x0), iy0 = Math.round(y0);
    const ix1 = Math.round(x1), iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0), dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    const t = thick || 1;
    for (;;) {
      pctx.fillRect(ix0, iy0, t, t);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; ix0 += sx; }
      if (e2 < dx) { err += dx; iy0 += sy; }
    }
  }

  // Deterministic cloud cluster layout for gentle daytime drifting cloud shadows
  const CLOUD_BANDS = [
    { ox: 120,  oy: 180,  rx: 155, ry: 68, sp: 14, puffs: [[0, 0, 1, 1], [-82, 14, 0.62, 0.65], [76, -12, 0.66, 0.62], [18, -32, 0.54, 0.52]] },
    { ox: 640,  oy: 520,  rx: 190, ry: 82, sp: 11, puffs: [[0, 0, 1, 1], [-98, -8, 0.60, 0.64], [92, 16, 0.65, 0.60], [-24, 34, 0.52, 0.48]] },
    { ox: 1080, oy: 890,  rx: 140, ry: 60, sp: 16, puffs: [[0, 0, 1, 1], [-66, 10, 0.64, 0.60], [64, -8, 0.58, 0.58]] }
  ];

  class PonyvilleView {
    _drawClockPatch(pctx, patch, ox, oy, nowDate) {
      const cx = Math.round(ox + patch.cx);
      const cy = Math.round(oy + patch.cy);
      const h = nowDate.getHours() % 12;
      const m = nowDate.getMinutes();
      const s = nowDate.getSeconds();
      const hAng = ((h + m / 60) / 12) * Math.PI * 2 - Math.PI / 2;
      const mAng = ((m + s / 60) / 60) * Math.PI * 2 - Math.PI / 2;

      plotPixelLine(pctx, cx, cy, cx + Math.cos(hAng) * patch.hourLen, cy + Math.sin(hAng) * patch.hourLen, patch.handCol, 2);
      plotPixelLine(pctx, cx, cy, cx + Math.cos(mAng) * patch.minLen, cy + Math.sin(mAng) * patch.minLen, patch.handCol, 1);
      if (patch.secLen) {
        const sAng = (s / 60) * Math.PI * 2 - Math.PI / 2;
        plotPixelLine(pctx, cx, cy, cx + Math.cos(sAng) * patch.secLen, cy + Math.sin(sAng) * patch.secLen, patch.secCol || '#c73e3a', 1);
      }
      pctx.fillStyle = patch.bossCol || '#f2c744';
      pctx.fillRect(cx - 1, cy - 1, 3, 3);
      pctx.fillStyle = patch.bossHi || '#fff8c7';
      pctx.fillRect(cx, cy - 1, 1, 1);
    }

    _getShadowTint() {
      if (this.world && this.world.isInterior) {
        if (this.world.meta && this.world.meta.shadowTint) return this.world.meta.shadowTint;
        const id = this.world.id;
        if (id === 'sugarcube') return 'rgba(116, 26, 82, 0.28)';
        if (id === 'carousel') return 'rgba(58, 22, 118, 0.30)';
        if (id === 'cloudominium') return 'rgba(26, 92, 196, 0.28)';
        return 'rgba(78, 26, 10, 0.32)';
      }
      if (this.season === 'winter') return 'rgba(32, 82, 168, 0.26)';
      if (this.season === 'autumn') return 'rgba(84, 34, 12, 0.31)';
      return 'rgba(42, 46, 82, 0.29)';
    }

    _drawSprite(pctx, sp, dx, dy, t, phaseSeed, alpha, nowDate, shadowTint) {
      if (!sp) return;
      const fps = sp.fps || 8;
      const spCanvas = (sp.frames && sp.frames.length)
        ? sp.frames[Math.floor((t + (sp.desync ? phaseSeed : 0)) * fps) % sp.frames.length]
        : sp.canvas;
      const ST = (typeof PonyvilleSpriteTools !== 'undefined') ? PonyvilleSpriteTools : global.PonyvilleSpriteTools;
      if (spCanvas && ST && ST.drawDeferredShadows) {
        ST.drawDeferredShadows(pctx, spCanvas, dx, dy, shadowTint, alpha);
      }
      const hasAlpha = alpha < 0.995;
      if (hasAlpha) pctx.globalAlpha = alpha;
      if (spCanvas) pctx.drawImage(spCanvas, dx, dy);

      if (sp.animPatches && sp.animPatches.length) {
        for (let pi = 0; pi < sp.animPatches.length; pi++) {
          const patch = sp.animPatches[pi];
          if (patch.kind === 'clock') {
            this._drawClockPatch(pctx, patch, dx, dy, nowDate);
          } else if (patch.frames && patch.frames.length) {
            const pFps = patch.fps || 8;
            const pOff = (patch.phase || 0) + (patch.desync ? phaseSeed : 0);
            const fIdx = Math.floor((t + pOff) * pFps) % patch.frames.length;
            pctx.drawImage(patch.frames[fIdx], dx + patch.x, dy + patch.y);
          }
        }
      }
      if (hasAlpha) pctx.globalAlpha = 1;
    }

    _drawCloudShadows(pctx, camLeft, camTop, vw, vh, t) {
      const clock = this.worldClock;
      const cloudMul = clock && clock.lightingExt ? clock.lightingExt.cloudAlpha : (this.timeIdx === 0 ? 1 : 0);
      if (cloudMul <= 0.02) return; // Daytime sunlight clouds only
      const alpha = (this.winter ? 0.06 : 0.10) * cloudMul;
      const tileW = 1480, tileH = 1080;
      pctx.save();
      pctx.globalCompositeOperation = 'multiply';
      pctx.fillStyle = this.winter ? `rgba(48, 108, 198, ${alpha})` : `rgba(46, 72, 128, ${alpha})`;
      for (let bi = 0; bi < CLOUD_BANDS.length; bi++) {
        const b = CLOUD_BANDS[bi];
        const driftX = (t * b.sp) % tileW;
        const driftY = (t * b.sp * 0.16) % tileH;
        const gx0 = Math.floor((camLeft - 240 - driftX) / tileW);
        const gx1 = Math.ceil((camLeft + vw + 240 - driftX) / tileW);
        const gy0 = Math.floor((camTop - 160 - driftY) / tileH);
        const gy1 = Math.ceil((camTop + vh + 160 - driftY) / tileH);
        for (let gy = gy0; gy <= gy1; gy++) {
          for (let gx = gx0; gx <= gx1; gx++) {
            const wx = gx * tileW + b.ox + driftX + ((gy & 1) ? 320 : 0);
            const wy = gy * tileH + b.oy + driftY;
            const sx = Math.round(wx - camLeft);
            const sy = Math.round(wy - camTop);
            if (sx < -260 || sx > vw + 260 || sy < -160 || sy > vh + 160) continue;
            pctx.beginPath();
            for (let pi = 0; pi < b.puffs.length; pi++) {
              const pf = b.puffs[pi];
              const px = sx + pf[0];
              const py = sy + pf[1];
              const rx = Math.round(b.rx * pf[2]);
              const ry = Math.round(b.ry * pf[3]);
              pctx.moveTo(px + rx, py);
              pctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
            }
            pctx.fill();
          }
        }
      }
      pctx.restore();
    }

    _render() {
      const pctx = this.pctx;
      const vw = this.viewW, vh = this.viewH;
      const camLeft = Math.round(this.camX - vw * 0.5);
      const camTop = Math.round(this.camY - vh * 0.5);
      const t = this.globalTime;
      const magicFrame = Math.floor(t * 7.5) % 8;
      const nowDate = new Date();

      const isInt = !!this.world.isInterior;
      const bowling = this.world.id === 'bowling_alley' ? this.bowling : null;
      const bowlingRender = global.PonyvilleBowlingRender;
      const mode = TIME_MODES[this.timeIdx];
      const clock = this.worldClock;
      const lighting = clock
        ? (isInt ? clock.lightingInt : clock.lightingExt)
        : {
            tint: isInt
              ? (this.timeIdx === 2 ? 'rgba(18, 16, 44, 0.36)' : (this.timeIdx === 1 ? 'rgba(48, 28, 66, 0.20)' : null))
              : mode.tint,
            lightAlpha: mode.lightAlpha
          };
      const marketClosed = this.marketClosed;
      const frameLights = [];
      const shadowTint = this._getShadowTint();
      pctx.imageSmoothingEnabled = false;
      if (isInt && this.world.drawBackground) {
        this.world.drawBackground(pctx, camLeft, camTop, vw, vh, t, this.timeIdx);
      } else {
        const SEASON_BG = { spring: '#7bc966', summer: '#82cc5e', autumn: '#c59b49', winter: '#d5e8f7' };
        pctx.fillStyle = SEASON_BG[this.season] || '#82cc5e';
        pctx.fillRect(0, 0, vw, vh);

        // 1. Lazy 256×256 Terrain Chunks (1:1 logical pixels!)
        const CS = global.PonyvilleWorld.CHUNK_SIZE;
        const cx0 = Math.max(0, Math.floor(camLeft / CS));
        const cy0 = Math.max(0, Math.floor(camTop / CS));
        const cx1 = Math.min(Math.ceil(this.world.w / CS) - 1, Math.floor((camLeft + vw) / CS));
        const cy1 = Math.min(Math.ceil(this.world.h / CS) - 1, Math.floor((camTop + vh) / CS));
        for (let cy = cy0; cy <= cy1; cy++) {
          for (let cx = cx0; cx <= cx1; cx++) {
            const ch = this.world.getChunk(cx, cy);
            pctx.drawImage(ch, cx * CS - camLeft, cy * CS - camTop);
          }
        }

        // 2. Animated 1:1 Pixel Water Sparkles & Flowing Current Streaks on River, Brook & Ponds!
        const spStep = 26;
        const sx0 = Math.floor(camLeft / spStep) * spStep;
        const sy0 = Math.floor(camTop / spStep) * spStep;
        const driftY = Math.floor(t * 15) % spStep;
        for (let wy = sy0; wy < camTop + vh + spStep; wy += spStep) {
          for (let wx = sx0; wx < camLeft + vw + spStep; wx += spStep) {
            const py = wy + driftY;
            if (!this.world.isWater(wx, py)) continue;
            const phase = Math.sin(t * 3.8 + wx * 0.13 + wy * 0.17);
            const dx = wx - camLeft;
            const dy = py - camTop;
            if (phase > 0.32) {
              pctx.fillStyle = phase > 0.78 ? '#ffffff' : '#b8f2ff';
              pctx.fillRect(dx, dy, phase > 0.68 ? 4 : 2, 1);
            } else if (phase < -0.58) {
              // Subtle darker flowing current ripple
              pctx.fillStyle = 'rgba(26, 98, 148, 0.32)';
              pctx.fillRect(dx, dy, 5, 1);
            }
          }
        }

        // 2B. Ambient Water Wildlife (Pond Ducks, V-Wakes & Jumping River Fish!)
        if (this.ambient) {
          this.ambient.drawWater(pctx, camLeft, camTop, vw, vh, t);
        }
      }

      // 3. Ground Decals (Bridges, Piers, Flower Patches, Rugs, Stairs, Exit Mats & Wall Props!)
      for (let i = 0; i < this.world.decals.length; i++) {
        const d = this.world.decals[i];
        const sp = d.sprite;
        if (!sp) continue;
        const dx = d.x - sp.anchorX - camLeft;
        const dy = d.y - sp.anchorY - camTop;
        if (dx + sp.canvas.width < -16 || dx > vw + 16 || dy + sp.canvas.height < -16 || dy > vh + 16) continue;
        const seed = ((d.x * 31 + d.y * 17) & 255) * 0.037;
        this._drawSprite(pctx, sp, dx, dy, t, seed, 1.0, nowDate, shadowTint);
      }

      // 3A. Subtle Threshold Portal Shimmer (Exterior Doors / Cloud Pad, Indoor Exit Mat & Sub-Room Portals!)
      if (isInt && this.world.exitZone) {
        const ez = this.world.exitZone;
        const ex = Math.round(ez.x - camLeft);
        const ey = Math.round(ez.y - camTop);
        const pulse = 0.28 + 0.20 * Math.sin(t * 4.5);
        pctx.fillStyle = `rgba(255, 232, 148, ${pulse.toFixed(2)})`;
        pctx.fillRect(ex - 16, ey - 1, 32, 2);
      }
      if (isInt && this.world.interiorPortals && this.world.interiorPortals.length) {
        const iPortals = this.world.interiorPortals;
        for (let i = 0; i < iPortals.length; i++) {
          const pt = iPortals[i];
          const sx = Math.round(pt.x - camLeft);
          const sy = Math.round(pt.y - camTop);
          if (sx < -36 || sx > vw + 36 || sy < -36 || sy > vh + 36) continue;
          const pulse = 0.42 + 0.28 * Math.sin(t * 4.6 + i * 1.3);
          const rgb = hexToRgbCsv(pt.color, '255, 216, 89');
          // Crisp 1:1 pixel glowing doorway mat + bevel border + pulsing shimmer bar
          pctx.fillStyle = `rgba(20, 16, 30, 0.55)`;
          pctx.fillRect(sx - 18, sy - 7, 36, 14);
          pctx.fillStyle = `rgba(${rgb}, ${(pulse * 0.45).toFixed(2)})`;
          pctx.fillRect(sx - 16, sy - 5, 32, 10);
          pctx.fillStyle = `rgba(${rgb}, ${Math.min(0.95, pulse + 0.22).toFixed(2)})`;
          pctx.fillRect(sx - 16, sy - 6, 32, 1);
          pctx.fillRect(sx - 16, sy + 5, 32, 1);
          pctx.fillRect(sx - 17, sy - 5, 1, 10);
          pctx.fillRect(sx + 16, sy - 5, 1, 10);
          // Tiny animated arrow / sparkle chevrons
          const bob = Math.round(Math.sin(t * 5.2 + i) * 1.2);
          pctx.fillStyle = `rgba(255, 255, 240, ${(0.55 + 0.35 * Math.sin(t * 6 + i)).toFixed(2)})`;
          pctx.fillRect(sx - 1, sy - 2 + bob, 2, 2);
          pctx.fillRect(sx - 3, sy + bob, 2, 1);
          pctx.fillRect(sx + 1, sy + bob, 2, 1);
        }
      } else if (!isInt && global.PonyvilleInteriors && global.PonyvilleInteriors.EXTERIOR_PORTALS) {
        const portals = global.PonyvilleInteriors.EXTERIOR_PORTALS;
        for (let i = 0; i < portals.length; i++) {
          const pt = portals[i];
          if (pt.requireFly && !(this.player.flying && this.player.canFly())) continue;
          const dist = Math.hypot(this.player.x - pt.x, this.player.y - pt.y);
          if (dist > 150) continue;
          const sx = Math.round(pt.x - camLeft);
          const sy = Math.round(pt.y - camTop);
          const a = (0.22 + 0.18 * Math.sin(t * 4.8 + i)) * Math.max(0.25, 1 - dist / 150);
          pctx.fillStyle = pt.cloudWalk ? `rgba(196, 154, 255, ${a.toFixed(2)})` : `rgba(255, 224, 130, ${a.toFixed(2)})`;
          pctx.fillRect(sx - 12, sy - 2, 24, 3);
        }
      }

      if (!isInt) {
        // Translucent Floating Cloud Shadow cast onto Cloud Meadow directly beneath Cloudominium (Multiply!)
        const cmX = global.PonyvilleWorld.pctX(24) - camLeft;
        const cmY = global.PonyvilleWorld.pctY(23.5) - camTop;
        if (cmX > -160 && cmX < vw + 160 && cmY > -80 && cmY < vh + 80) {
          pctx.save();
          pctx.globalCompositeOperation = 'multiply';
          pctx.fillStyle = this.winter ? 'rgba(42, 92, 182, 0.20)' : 'rgba(44, 62, 112, 0.22)';
          pctx.beginPath();
          pctx.ellipse(cmX, cmY, 108, 34, 0, 0, Math.PI * 2);
          pctx.fill();
          pctx.restore();
        }

        // 3B. Wind-Swaying Meadow Grass Blades & Tiny Blooming Tufts!
        if (this.ambient) {
          this.ambient.drawGround(pctx, camLeft, camTop, vw, vh, t);
        }
      }

      // 3C. S1E16 Cloud-Walking Spell Hoof Aura inside Cloudominium for Non-Flyers (incl. Grounded Scootaloo!)
      if (isInt && this.world.cloudWalkSpell && !this.player.canFly()) {
        const ax = Math.round(this.player.x - camLeft);
        const ay = Math.round(this.player.y - camTop);
        const cols = ['#d69bff', '#9ee8ff', '#ffe985'];
        for (let k = 0; k < 6; k++) {
          const ang = t * 2.6 + (k * Math.PI * 2) / 6;
          const px = Math.round(ax + Math.cos(ang) * 14);
          const py = Math.round(ay + Math.sin(ang) * 4.5);
          pctx.fillStyle = cols[k % cols.length];
          pctx.fillRect(px, py, 2, 1);
        }
      }

      // 4. Hoofprints, Water Wading Ripples, Walk Route & 1:1 Pixel Destination Marker
      this.fx.drawGround(pctx, camLeft, camTop);
      if (!this.photoMode) {
        if (bowling) bowlingRender.drawFloor(pctx, bowling, camLeft, camTop, t);
        this._renderRoute(pctx, camLeft, camTop, 1);
        if (this.player.clickTarget) {
          const tx = Math.round(this.player.clickTarget.x - camLeft);
          const ty = Math.round(this.player.clickTarget.y - camTop);
          const r = 4 + Math.round(Math.sin(t * 7) * 1.5);
          pctx.strokeStyle = 'rgba(255, 245, 165, 0.85)';
          pctx.lineWidth = 1;
          pctx.strokeRect(tx - r, ty - Math.round(r * 0.6), r * 2, Math.round(r * 1.2));
        }
      }

      // 5. Y-Sorted World Layer (Buildings, Walk-In Booths & Gazebo Canopies, Trees, Campfires, Birds, NPCs, Player!)
      const renderList = [];
      const padX = 280, padY = 320;
      for (let i = 0; i < this.world.props.length; i++) {
        const pr = this.world.props[i];
        if (!pr.sprite) continue;
        if (pr.x < camLeft - padX || pr.x > camLeft + vw + padX ||
            pr.y < camTop - padY || pr.y > camTop + vh + padY) continue;
        const isClosedProp = this.isMarketPropClosed ? this.isMarketPropClosed(pr) : marketClosed;
        const sprite = bowling ? bowlingRender.spriteForProp(pr, bowling)
          : (isClosedProp && pr.sprite.closed) || pr.sprite;
        renderList.push({ sortY: pr.sortY !== undefined ? pr.sortY : pr.y, kind: 0, obj: pr, sprite });
        if (sprite.overhead) {
          renderList.push({
            sortY: pr.y + (sprite.overheadSortOffset !== undefined ? sprite.overheadSortOffset : 22),
            kind: 2,
            obj: pr,
            sprite: sprite.overhead
          });
        }
        if (lighting.tint && sprite.marketGlowPoints) {
          for (const light of sprite.marketGlowPoints) {
            const lx = pr.x - sprite.anchorX + light.x - camLeft;
            const ly = pr.y - sprite.anchorY + light.y - camTop;
            if (lx < -light.r || ly < -light.r || lx > vw + light.r || ly > vh + light.r) continue;
            frameLights.push({ lx, ly, r: light.r, color: light.color, strength: light.strength || 1.0 });
          }
        }
      }
      const actorSortY = (a) => {
        if (a && a.seat && a.seat.prop) {
          const ps = a.seat.prop.sortY !== undefined ? a.seat.prop.sortY : a.seat.prop.y;
          return a.seat.behindProp ? Math.min(a.y, ps - 0.5) : Math.max(a.y, ps + 0.5);
        }
        return a.y;
      };
      renderList.push({ sortY: actorSortY(this.player), kind: 1, obj: this.player });
      const visibleActors = [this.player];
      const remotes = (this.multiplayer && this.multiplayer.getRemoteActors)
        ? this.multiplayer.getRemoteActors()
        : [];
      for (let i = 0; i < remotes.length; i++) {
        const rp = remotes[i];
        if (rp.x < camLeft - 120 || rp.x > camLeft + vw + 120 ||
            rp.y < camTop - 120 || rp.y > camTop + vh + 120) continue;
        renderList.push({ sortY: actorSortY(rp), kind: 1, obj: rp });
        visibleActors.push(rp);
      }
      for (let i = 0; i < this.npcs.length; i++) {
        const npc = this.npcs[i];
        if (npc.x < camLeft - 80 || npc.x > camLeft + vw + 80 ||
            npc.y < camTop - 80 || npc.y > camTop + vh + 80) continue;
        renderList.push({ sortY: actorSortY(npc), kind: 1, obj: npc });
        visibleActors.push(npc);
      }
      if (!isInt && this.ambient) {
        this.ambient.collectSorted(renderList, camLeft, camTop, vw, vh);
      }
      if (bowling) bowlingRender.collectSorted(renderList, bowling);

      renderList.sort((a, b) => a.sortY - b.sortY);
      for (let i = 0; i < renderList.length; i++) {
        const it = renderList[i];
        if (it.kind === 0) {
          const pr = it.obj;
          const sp = it.sprite;
          const alpha = pr._alpha !== undefined ? pr._alpha : 1.0;
          const seed = ((pr.x * 29 + pr.y * 13) & 255) * 0.041;
          this._drawSprite(pctx, sp, pr.x - sp.anchorX - camLeft, pr.y - sp.anchorY - camTop, t, seed, alpha, nowDate, shadowTint);
        } else if (it.kind === 2) {
          const pr = it.obj;
          const ov = it.sprite;
          const alpha = pr._ovAlpha !== undefined ? pr._ovAlpha : 1.0;
          const seed = ((pr.x * 29 + pr.y * 13) & 255) * 0.041;
          this._drawSprite(pctx, ov, pr.x - ov.anchorX - camLeft, pr.y - ov.anchorY - camTop, t, seed, alpha, nowDate, shadowTint);
        } else if (it.kind === 3) {
          this.ambient.drawSortedItem(pctx, it.obj, camLeft, camTop, t);
        } else if (it.kind === 4) {
          bowlingRender.drawSorted(pctx, it, camLeft, camTop);
        } else {
          it.obj.draw(pctx, camLeft, camTop, magicFrame, t, shadowTint);
        }
      }

      // 6. HIGH FLOATING SKY LAYER (Rainbow Dash's Cloudominium + High-Flying Songbird Flocks!)
      for (let i = 0; i < this.world.skyProps.length; i++) {
        const sk = this.world.skyProps[i];
        const sp = sk.sprite;
        if (!sp) continue;
        const bob = Math.round(Math.sin(t * sk.bobSpeed) * sk.bobAmp);
        const dx = sk.x - sp.anchorX - camLeft;
        const dy = sk.y - sp.anchorY + bob - camTop;
        if (dx + sp.canvas.width < -20 || dx > vw + 20 || dy + sp.canvas.height < -20 || dy > vh + 20) continue;
        const alpha = sk._alpha !== undefined ? sk._alpha : 1.0;
        this._drawSprite(pctx, sp, dx, dy, t, i * 0.7, alpha, nowDate, shadowTint);
      }

      if (!isInt) {
        // 6B. Daytime Slowly Drifting Cloud Shadows over the Whole Valley!
        this._drawCloudShadows(pctx, camLeft, camTop, vw, vh, t);

        // 7. Subtle Creeping Purple Ground Mist in Everfree Forest (SE corner)
        const efStartX = global.PonyvilleWorld.pctX(78);
        const efStartY = global.PonyvilleWorld.pctY(64);
        if (camLeft + vw > efStartX && camTop + vh > efStartY) {
          pctx.fillStyle = 'rgba(138, 92, 186, 0.14)';
          for (let i = 0; i < 18; i++) {
            const mx = efStartX + ((i * 97 + Math.floor(t * 9)) % 1150) - camLeft;
            const my = efStartY + ((i * 73) % 1300) - camTop;
            if (mx < -40 || mx > vw + 40 || my < -20 || my > vh + 20) continue;
            pctx.fillRect(Math.round(mx), Math.round(my), 26 + (i % 3) * 10, 4);
            pctx.fillRect(Math.round(mx + 6), Math.round(my - 2), 16, 2);
          }
        }
      }

      // 8. 1:1 Floating Pixel Hearts, Embers, Smoke, World Ambient Butterflies/Birds/Petals/Wisps & Weather!
      this.fx.drawOverlay(pctx, camLeft, camTop);
      if (!isInt) {
        if (this.ambient) {
          this.ambient.drawSky(pctx, camLeft, camTop, vw, vh, t, this.timeIdx);
        }
        // World-locked 1:1 weather particles (snowflakes, dandelion fluff, petals, autumn leaves, fireflies):
        // anchored in map coordinates so they drift naturally past the pony as you move across Ponyville!
        for (let i = 0; i < this.weather.length; i++) {
          const wp = this.weather[i];
          const sx = Math.round(wp.x - camLeft);
          const sy = Math.round(wp.y - camTop);
          if (sx < -4 || sx > vw + 4 || sy < -4 || sy > vh + 4) continue;
          pctx.fillStyle = wp.col;
          if (this.timeIdx === 2 && !this.winter) {
            pctx.globalAlpha = 0.4 + 0.55 * Math.abs(Math.sin(wp.phase));
          } else {
            pctx.globalAlpha = this.winter ? 0.85 : 0.68;
          }
          pctx.fillRect(sx, sy, wp.size, wp.h || wp.size);
        }
        pctx.globalAlpha = 1;
      }

      // 9. Continuous Real-Time Dawn / Day / Dusk / Night Multi-Color Mood Lighting Pass!
      const activeTint = lighting.tint;
      if (activeTint) {
        // Collect all visible lights (static world lights + dynamic active campfires + magic casters + held lanterns + fireflies!)
        for (let i = 0; i < this.world.lights.length; i++) {
          const lt = this.world.lights[i];
          if (!isInt && lt.residentHouseId && isResidentHouseLightOff(lt.residentHouseId, clock)) continue;
          const lx = lt.x - camLeft, ly = lt.y - camTop;
          if (lx < -lt.r || ly < -lt.r || lx > vw + lt.r || ly > vh + lt.r) continue;
          frameLights.push({
            lx, ly,
            r: lt.r + (lt.flicker ? Math.sin(t * 7 + lt.x) * 2.5 : 0),
            color: lt.color || '255, 212, 128',
            strength: lt.strength || 1.0
          });
        }
        // Active lit campfires!
        if (this.world.campfires) {
          for (let i = 0; i < this.world.campfires.length; i++) {
            const cf = this.world.campfires[i];
            if (!cf.lit) continue;
            const lx = cf.x - camLeft, ly = cf.y - 8 - camTop;
            const rad = 82 + Math.sin(t * 11 + cf.x) * 4.5 + Math.cos(t * 7.3) * 2.5;
            if (lx < -rad || ly < -rad || lx > vw + rad || ly > vh + rad) continue;
            frameLights.push({ lx, ly, r: rad, color: '255, 138, 64', strength: 1.25 });
          }
        }
        // Dynamic unicorn/alicorn magic glow + held mouth lantern glow for ALL visible ponies!
        for (let i = 0; i < visibleActors.length; i++) {
          const a = visibleActors[i];
          const lift = Math.round(a.z * 0.78) + Math.round(a.seatLift || 0);
          if (a.hasHorn() && (a.magicActive || a.magicTimer > 0)) {
            const m = a.getMuzzleWorldPos();
            const lx = Math.round(m.x - camLeft);
            const ly = Math.round(m.y - 6 - camTop);
            const rad = 52 + Math.sin(t * 9 + i) * 3.5;
            const col = hexToRgbCsv(a.config && a.config.magicColor, '255, 132, 232');
            frameLights.push({ lx, ly, r: rad, color: col, strength: 1.15 });
          }
          if (a.heldItem === 'lantern') {
            const m = a.getMuzzleWorldPos();
            const lx = Math.round(m.x + (m.lookRight ? 4 : -4) - camLeft);
            const ly = Math.round(m.y + 4 - camTop);
            const rad = 58 + Math.sin(t * 8 + i * 2) * 2.2;
            frameLights.push({ lx, ly, r: rad, color: '255, 206, 114', strength: 1.1 });
          } else if (a.isPlayer && lift > 0 && a.magicActive) {
            // already handled above
          }
        }
        // Night firefly soft glow halos!
        if (!isInt && this.ambient) {
          this.ambient.collectNightLights(frameLights, camLeft, camTop, vw, vh, t);
        }

        const lctx = this.lctx;
        lctx.clearRect(0, 0, vw, vh);
        lctx.fillStyle = activeTint;
        lctx.fillRect(0, 0, vw, vh);

        lctx.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < frameLights.length; i++) {
          const lt = frameLights[i];
          const g = lctx.createRadialGradient(lt.lx, lt.ly, 3, lt.lx, lt.ly, lt.r);
          g.addColorStop(0, `rgba(0,0,0,${Math.min(0.95, 0.88 * lt.strength).toFixed(2)})`);
          g.addColorStop(0.55, `rgba(0,0,0,${Math.min(0.60, 0.44 * lt.strength).toFixed(2)})`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          lctx.fillStyle = g;
          lctx.beginPath();
          lctx.arc(lt.lx, lt.ly, lt.r, 0, Math.PI * 2);
          lctx.fill();
        }
        lctx.globalCompositeOperation = 'source-over';
        pctx.drawImage(this.lightBuf, 0, 0);

        // Multi-colored vibrant fairy/lantern/magic bloom!
        pctx.save();
        pctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < frameLights.length; i++) {
          const lt = frameLights[i];
          const a = Math.min(0.42, lighting.lightAlpha * 0.27 * lt.strength);
          const rad = lt.r * 0.74;
          const g = pctx.createRadialGradient(lt.lx, lt.ly, 1, lt.lx, lt.ly, rad);
          g.addColorStop(0, `rgba(${lt.color}, ${a.toFixed(3)})`);
          g.addColorStop(0.55, `rgba(${lt.color}, ${(a * 0.35).toFixed(3)})`);
          g.addColorStop(1, `rgba(${lt.color}, 0)`);
          pctx.fillStyle = g;
          pctx.beginPath();
          pctx.arc(lt.lx, lt.ly, rad, 0, Math.PI * 2);
          pctx.fill();
        }
        pctx.restore();
      }

      // 10. Scale the logical pixel buffer in one draw, without smoothing.
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, this.cssW, this.cssH);
      ctx.drawImage(this.pixelBuf, 0, 0, vw, vh, 0, 0, vw * this.zoom, vh * this.zoom);

      // 11. Crisp Native-Resolution Interior Portal Badges, Nameplates & Pony Town Speech Bubbles!
      if (!this.photoMode) {
        if (isInt && this.world.interiorPortals && this.world.interiorPortals.length) {
          this._drawInteriorPortalBadges(ctx, camLeft, camTop, t);
        }
        this._drawNameplatesAndBubbles(ctx, visibleActors, camLeft, camTop);
      }
      if (this.sceneFadeAlpha && this.sceneFadeAlpha > 0.005) {
        ctx.fillStyle = `rgba(12, 16, 28, ${Math.min(1, this.sceneFadeAlpha).toFixed(3)})`;
        ctx.fillRect(0, 0, this.cssW, this.cssH);
      }
      ctx.restore();

      // 12. Live Interactive Minimap
      if (!this.photoMode) {
        this._renderMinimap(camLeft, camTop);
      }
    }

    _getActorHeadTop(p) {
      const arch = (p.config && (p.config.bodyArchetype || p.config.archetype)) || 'mare';
      let headTop = 46;
      if (arch === 'draconequus') headTop = 56;
      else if (arch === 'tall_alicorn') headTop = 52;
      else if (arch === 'filly') headTop = 38;
      else if (arch === 'baby_dragon') headTop = 40;
      else if (p.config && (p.config.hatStyle || p.config.hat) && p.config.hat !== 'none') headTop = 49;
      const eff = p.getEffectivePose ? p.getEffectivePose() : p.posture;
      if (eff === 'sit_mid') headTop -= 3;
      else if (eff === 'sit') headTop -= 6;
      else if (eff === 'lie_mid') headTop -= 9;
      else if (eff === 'lie') headTop -= 11;
      return headTop;
    }

    _hitTestActor(wx, wy) {
      let best = null;
      let bestY = -Infinity;
      const remotes = (this.multiplayer && this.multiplayer.getRemoteActors)
        ? this.multiplayer.getRemoteActors()
        : [];
      const all = [this.player, ...remotes, ...this.npcs];
      for (let i = 0; i < all.length; i++) {
        const a = all[i];
        const lift = Math.round(a.z * 0.78) + Math.round(a.seatLift || 0);
        const ay = a.y - lift;
        const headTop = this._getActorHeadTop(a);
        const halfW = (a.config && a.config.archetype === 'draconequus') ? 24 : 20;
        if (Math.abs(wx - a.x) <= halfW && wy >= (ay - headTop - 6) && wy <= (ay + 6)) {
          if (a.y >= bestY) {
            bestY = a.y;
            best = a;
          }
        }
      }
      return best;
    }

    _drawInteriorPortalBadges(ctx, camLeft, camTop, t) {
      const portals = this.world && this.world.interiorPortals;
      if (!portals || !portals.length) return;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 11px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
      for (let i = 0; i < portals.length; i++) {
        const pt = portals[i];
        const sx = (Math.round(pt.x) - camLeft) * this.zoom;
        const sy = (Math.round(pt.y - 16) - camTop) * this.zoom + Math.sin(t * 3.4 + i) * 2;
        if (sx < -120 || sx > this.cssW + 120 || sy < -40 || sy > this.cssH + 40) continue;
        const dist = Math.hypot(this.player.x - pt.x, this.player.y - pt.y);
        const near = dist <= (pt.r || 30) + 32;
        const text = `${pt.icon ? pt.icon + ' ' : ''}${pt.label}`;
        const tw = ctx.measureText(text).width;
        const pw = Math.ceil(tw) + 14;
        const ph = 20;
        const bx = Math.round(sx - pw * 0.5);
        const by = Math.round(sy - ph * 0.5);
        const rgb = hexToRgbCsv(pt.color, '255, 216, 89');

        ctx.globalAlpha = near ? 0.96 : 0.80;
        ctx.fillStyle = near ? 'rgba(20, 18, 34, 0.90)' : 'rgba(20, 18, 34, 0.72)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, pw, ph, 10);
        else ctx.rect(bx, by, pw, ph);
        ctx.fill();
        ctx.strokeStyle = `rgba(${rgb}, ${near ? 0.95 : 0.65})`;
        ctx.lineWidth = near ? 1.5 : 1;
        ctx.stroke();

        ctx.fillStyle = near ? '#fffbe6' : '#f0f4ff';
        ctx.fillText(text, sx, sy + 0.5);
      }
      ctx.restore();
    }

    _drawNameplatesAndBubbles(ctx, actors, camLeft, camTop) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Draw AI NPCs first, then remote real players on top of AI, then local player topmost
      const ordered = actors.slice().sort((a, b) => {
        const ra = a.isPlayer ? 2 : (a.isRemotePlayer ? 1 : 0);
        const rb = b.isPlayer ? 2 : (b.isRemotePlayer ? 1 : 0);
        return ra - rb;
      });

      for (let i = 0; i < ordered.length; i++) {
        const p = ordered[i];
        const sx = (Math.round(p.x) - camLeft) * this.zoom;
        const sy = (Math.round(p.y) - camTop - Math.round(p.z * 0.78) - Math.round(p.seatLift)) * this.zoom;
        if (sx < -140 || sx > this.cssW + 140 || sy < -120 || sy > this.cssH + 120) continue;

        const headTop = this._getActorHeadTop(p);
        const headScreenY = Math.round(sy - headTop * this.zoom);
        const ny = headScreenY - 9;

        // Show nameplate above head when hovered/clicked, OR always for remote multiplayer players!
        const isHovered = (p.id === this.hoveredActorId);
        const isSelected = (p.id === this.selectedActorId && this.selectedNameTimer > 0);
        const isRemote = !!p.isRemotePlayer;
        const authSess = this.auth && this.auth.session;
        const isMultiBoxSelf = !!(p.isPlayer && authSess && authSess.mode === 'account' && authSess.sessionCount > 1 && authSess.displayName);
        const showName = isHovered || isSelected || isRemote || isMultiBoxSelf;
        const showHome = !p.isPlayer && p.homeLabel && (isHovered || isSelected);
        if (showName && ny > -16 && ny < this.cssH + 16) {
          const nameAlpha = (isHovered || isRemote || isMultiBoxSelf) ? 1 : Math.min(1, this.selectedNameTimer / 0.55);
          ctx.save();
          ctx.globalAlpha = nameAlpha;
          ctx.font = '600 12px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
          const nm = p.isPlayer
            ? (isMultiBoxSelf ? `★ ${authSess.displayName}` : `★ ${p.name}`)
            : (isRemote ? (p.accountType === 'guest' ? `🌿 ${p.name}` : `🌐 ${p.name}`) : p.name);
          ctx.fillStyle = 'rgba(18, 24, 36, 0.84)';
          ctx.fillText(nm, sx + 1, ny + 1);
          ctx.fillText(nm, sx - 1, ny);
          ctx.fillText(nm, sx + 1, ny);
          ctx.fillText(nm, sx, ny - 1);
          ctx.fillStyle = p.isPlayer
            ? '#ffe985'
            : (isRemote ? (p.accountType === 'guest' ? '#ffdca0' : '#9ff5ff') : '#f4f8ff');
          ctx.fillText(nm, sx, ny);
          if (showHome) {
            const hy = ny - 14;
            ctx.font = '500 10px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
            const hTxt = isRemote ? `✨ ${p.homeLabel}` : `🏠 ${p.homeLabel}`;
            ctx.fillStyle = 'rgba(18, 24, 36, 0.84)';
            ctx.fillText(hTxt, sx + 1, hy + 1);
            ctx.fillText(hTxt, sx - 1, hy);
            ctx.fillStyle = isRemote ? '#b8f0ff' : '#ffd996';
            ctx.fillText(hTxt, sx, hy);
          }
          ctx.restore();
        }

        // Translucent Pony Town speech bubble cleanly above nameplate (or head when hidden)
        if (p.speech) {
          ctx.font = '500 12.5px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
          const lines = this._wrapText(ctx, p.speech.text, 210);
          let boxW = 0;
          for (const l of lines) boxW = Math.max(boxW, ctx.measureText(l).width);
          boxW = Math.ceil(boxW) + 20;
          const lineH = 17;
          const boxH = lines.length * lineH + 12;
          const bx = Math.round(sx - boxW * 0.5);
          const anchorY = showName ? (ny - (showHome ? 26 : 14)) : (headScreenY - 12);
          const by = Math.max(8, Math.round(anchorY - boxH));

          ctx.save();
          ctx.globalAlpha = Math.min(1, p.speech.timer * 2.4);
          ctx.fillStyle = isRemote ? 'rgba(26, 28, 42, 0.92)' : 'rgba(24, 28, 40, 0.88)';
          this._roundRect(ctx, bx, by, boxW, boxH, 7);
          ctx.fill();
          ctx.strokeStyle = isRemote ? 'rgba(255, 216, 102, 0.84)' : 'rgba(218, 234, 255, 0.28)';
          ctx.lineWidth = isRemote ? 1.4 : 1;
          ctx.stroke();

          ctx.fillStyle = isRemote ? 'rgba(26, 28, 42, 0.92)' : 'rgba(24, 28, 40, 0.88)';
          ctx.beginPath();
          ctx.moveTo(sx - 5, by + boxH);
          ctx.lineTo(sx + 5, by + boxH);
          ctx.lineTo(sx, by + boxH + 6);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          for (let li = 0; li < lines.length; li++) {
            ctx.fillText(lines[li], sx, by + 6 + lineH * (li + 0.5));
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

    _renderRoute(ctx, left, top, stride) {
      const target = this.player.clickTarget;
      if (!target || !target.route) return;
      const pixel = stride === 1;
      ctx.save();
      ctx.setLineDash(pixel ? [4, 5] : [2, 2]);
      ctx.beginPath();
      ctx.moveTo(Math.round((this.player.x - left) / stride) + 0.5, Math.round((this.player.y - top) / stride) + 0.5);
      for (let i = target.index; i < target.route.length; i++) {
        const p = target.route[i];
        ctx.lineTo(Math.round((p.x - left) / stride) + 0.5, Math.round((p.y - top) / stride) + 0.5);
      }
      ctx.strokeStyle = 'rgba(51, 40, 39, 0.7)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = '#fff0b2';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    _renderMinimap(camLeft, camTop) {
      if (!this.mctx || !this.world.minimapCanvas) return;
      const mctx = this.mctx;
      const mw = this.world.minimapCanvas.width || 216;
      const mh = this.world.minimapCanvas.height || 152;
      const strideX = this.world.w / mw;
      const strideY = this.world.h / mh;
      mctx.imageSmoothingEnabled = false;
      mctx.drawImage(this.world.minimapCanvas, 0, 0);
      if (!this.world.isInterior) this._renderRoute(mctx, 0, 0, strideX);

      // Living Town Resident & Certified NPC dots! (Residents subtle underneath, Certified 27 crisp on top)
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < this.npcs.length; i++) {
          const n = this.npcs[i];
          if ((pass === 0) !== !!n.isResident) continue;
          const nx = Math.round(n.x / strideX);
          const ny = Math.round(n.y / strideY);
          if (pass === 0) {
            mctx.fillStyle = 'rgba(18, 22, 34, 0.52)';
            mctx.fillRect(nx - 1, ny - 1, 2, 2);
            mctx.fillStyle = n.config.coat || '#f4f0e0';
            mctx.fillRect(nx, ny, 1, 1);
          } else {
            mctx.fillStyle = 'rgba(18, 22, 34, 0.82)';
            mctx.fillRect(nx - 1, ny - 1, 3, 3);
            mctx.fillStyle = n.config.coat || '#ffffff';
            mctx.fillRect(nx, ny, 2, 2);
          }
        }
      }

      // Remote real players on minimap (distinct bright cyan markers)
      const remotes = (this.multiplayer && this.multiplayer.getRemoteActors)
        ? this.multiplayer.getRemoteActors()
        : [];
      for (let i = 0; i < remotes.length; i++) {
        const rp = remotes[i];
        const rx = Math.round(rp.x / strideX);
        const ry = Math.round(rp.y / strideY);
        mctx.fillStyle = '#102436';
        mctx.fillRect(rx - 2, ry - 2, 5, 5);
        mctx.fillStyle = rp.accountType === 'guest' ? '#ffd978' : '#52f0ff';
        mctx.fillRect(rx - 1, ry - 1, 3, 3);
      }

      // Click target beacon on minimap
      if (this.player.clickTarget) {
        const tx = Math.round(this.player.clickTarget.x / strideX);
        const ty = Math.round(this.player.clickTarget.y / strideY);
        mctx.fillStyle = '#fff085';
        mctx.fillRect(tx - 1, ty - 1, 3, 3);
      }

      // Current viewport frame
      const vx = Math.max(0, Math.round(camLeft / strideX));
      const vy = Math.max(0, Math.round(camTop / strideY));
      const vw = Math.min(mw - vx, Math.max(4, Math.round(this.viewW / strideX)));
      const vh = Math.min(mh - vy, Math.max(4, Math.round(this.viewH / strideY)));
      mctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      mctx.lineWidth = 1;
      mctx.strokeRect(vx + 0.5, vy + 0.5, vw, vh);

      // Pulsing Player Dot
      const px = Math.round(this.player.x / strideX);
      const py = Math.round(this.player.y / strideY);
      const pulse = Math.sin(this.globalTime * 6) > 0;
      mctx.fillStyle = '#181d2b';
      mctx.fillRect(px - 3, py - 3, 7, 7);
      mctx.fillStyle = pulse ? '#ffe966' : '#ff6eb4';
      mctx.fillRect(px - 2, py - 2, 5, 5);
      mctx.fillStyle = '#ffffff';
      mctx.fillRect(px, py, 1, 1);
    }
  }

  return {
    TIME_MODES,
    WORLD_CYCLE_SEC,
    DAWN_END_SEC,
    DAY_END_SEC,
    DUSK_END_SEC,
    computeWorldClock,
    PonyvilleView
  };
})(window);
