(function (global) {
  'use strict';

  const WORLD_W = 1280;
  const WORLD_H = 920;

  // Terrain codes
  const T_SNOW = 0;
  const T_PATH = 1;
  const T_ICE = 2;
  const T_CLIFF_WALL = 3;
  const T_CLIFF_TOP = 4;
  const T_DOCK = 5;

  function hash2(x, y, seed) {
    let n = (x * 374761393 + y * 668265263 + (seed || 0) * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // Smooth value noise for organic Pony Town scalloped path/snow edges
  function smoothNoise(x, y, scale, seed) {
    const sx = x / scale, sy = y / scale;
    const x0 = Math.floor(sx), y0 = Math.floor(sy);
    const fx = sx - x0, fy = sy - y0;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = hash2(x0, y0, seed);
    const b = hash2(x0 + 1, y0, seed);
    const c = hash2(x0, y0 + 1, seed);
    const d = hash2(x0 + 1, y0 + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  function distSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    let t = l2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * dx, cy = y1 + t * dy;
    return Math.hypot(px - cx, py - cy);
  }

  function hexToRgbArr(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  const COL = {
    snow1: hexToRgbArr('#e7f3fc'),
    snow2: hexToRgbArr('#dcebf7'),
    snow3: hexToRgbArr('#cfe2f2'),
    snowHi: hexToRgbArr('#f8fcff'),
    snowTuft: hexToRgbArr('#b8d2e8'),
    snowEdge: hexToRgbArr('#96b5d1'),
    snowRim: hexToRgbArr('#7c9bb8'),

    path1: hexToRgbArr('#e3d7c1'),
    path2: hexToRgbArr('#d9cbb3'),
    path3: hexToRgbArr('#cec0a5'),
    pathHi: hexToRgbArr('#efe6d5'),
    pathPebble: hexToRgbArr('#b8a88e'),
    pathFrost: hexToRgbArr('#d9e9f5'),

    ice1: hexToRgbArr('#9ad6f0'),
    ice2: hexToRgbArr('#88c9e8'),
    iceHi: hexToRgbArr('#d4f2ff'),
    iceWhite: hexToRgbArr('#eefaff'),
    iceRim: hexToRgbArr('#639ec2'),
    iceBank: hexToRgbArr('#c4dff2'),

    cliffTop1: hexToRgbArr('#edf6fd'),
    cliffTop2: hexToRgbArr('#d6e8f6'),
    cliffWall1: hexToRgbArr('#7d8b9e'),
    cliffWall2: hexToRgbArr('#69778a'),
    cliffWall3: hexToRgbArr('#556275'),
    cliffSeam: hexToRgbArr('#455061'),

    dock1: hexToRgbArr('#a86c48'),
    dock2: hexToRgbArr('#945c3b'),
    dockHi: hexToRgbArr('#c4865e'),
    dockLine: hexToRgbArr('#57331f'),
    dockSnow: hexToRgbArr('#edf7ff')
  };

  // Organic terrain query
  function classifyTerrain(x, y) {
    // 1. Western snowy rock cliffs (homage to Pony Town screenshots!)
    const cliffNoise = Math.sin(y * 0.011) * 28 + Math.cos(y * 0.025) * 14;
    const cliffEdgeX = 115 + cliffNoise + (y > 600 ? (y - 600) * 0.16 : 0);
    if (x < cliffEdgeX - 30) return T_CLIFF_TOP;
    if (x < cliffEdgeX) return T_CLIFF_WALL;

    // 2. Wooden pier / dock jutting onto the frozen pond
    if (x >= 878 && x <= 948 && y >= 542 && y <= 582) {
      return T_DOCK;
    }

    // Organic noise wobble for smooth scalloped Pony Town terrain borders!
    const wobble =
      (smoothNoise(x, y, 22, 101) - 0.5) * 24 +
      (smoothNoise(x, y, 7, 202) - 0.5) * 8;

    // 3. Eastern Frozen Mirror Pond
    const p1 = Math.hypot((x - 1045) / 145, (y - 565) / 118);
    const p2 = Math.hypot((x - 995) / 98, (y - 620) / 86);
    const p3 = Math.hypot((x - 1100) / 90, (y - 505) / 84);
    const pondD = Math.min(p1, p2, p3) + wobble * 0.0055;
    if (pondD < 1.0) return T_ICE;

    // 4. Central Ponyville Snow-Rimmed Plaza & Winding Frosted Paths!
    // Main central clearing (wide oval right around player spawn, like Screenshot 1!)
    const plazaD = Math.hypot((x - 600) / 168, (y - 475) / 96);
    const eastPlazaD = Math.hypot((x - 815) / 92, (y - 475) / 76);

    // Winding paths radiating out:
    // - North to Cottage Porch
    const dNorth = distSeg(x, y, 625, 420, 625, 228);
    // - East-North past Notice Board
    const dEastN = distSeg(x, y, 815, 470, 865, 260);
    // - East to Frozen Pond Dock
    const dDock = distSeg(x, y, 800, 495, 895, 562);
    // - West to Campfire & Winter Apple Orchard
    const dWest = distSeg(x, y, 475, 485, 295, 520);
    const dOrchard = distSeg(x, y, 295, 520, 265, 325);
    // - South to Pine Grove Clearing
    const dSouth = distSeg(x, y, 605, 540, 635, 775);
    const dSouthW = distSeg(x, y, 635, 775, 430, 760);

    const pathMetric = Math.min(
      (plazaD - 1.0) * 90,
      (eastPlazaD - 1.0) * 75,
      dNorth - 38,
      dEastN - 32,
      dDock - 30,
      dWest - 32,
      dOrchard - 26,
      dSouth - 34,
      dSouthW - 28
    );

    if (pathMetric + wobble * 0.82 < 0) return T_PATH;
    return T_SNOW;
  }

  class WinterWorldMap {
    constructor(sprites) {
      this.w = WORLD_W;
      this.h = WORLD_H;
      this.sprites = sprites;
      this.terrain = new Uint8Array(WORLD_W * WORLD_H);
      this.terrainCanvas = document.createElement('canvas');
      this.terrainCanvas.width = WORLD_W;
      this.terrainCanvas.height = WORLD_H;

      this.props = [];
      this.colliders = [];
      this.seats = [];
      this.lights = [];
      this.chimneys = [];
      this.landmarks = [];

      this._bakeTerrain();
      this._populateWorld();
      this.minimapCanvas = this._bakeMinimap();
    }

    getTerrain(x, y) {
      const ix = Math.max(0, Math.min(this.w - 1, Math.round(x)));
      const iy = Math.max(0, Math.min(this.h - 1, Math.round(y)));
      return this.terrain[iy * this.w + ix];
    }

    isIce(x, y) {
      return this.getTerrain(x, y) === T_ICE;
    }

    isSnow(x, y) {
      return this.getTerrain(x, y) === T_SNOW;
    }

    _bakeTerrain() {
      const w = this.w, h = this.h;
      const t = this.terrain;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          t[y * w + x] = classifyTerrain(x, y);
        }
      }

      const ctx = this.terrainCanvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const img = ctx.createImageData(w, h);
      const data = img.data;

      const setPx = (x, y, rgb) => {
        const idx = (y * w + x) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
      };

      const at = (x, y) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return T_SNOW;
        return t[y * w + x];
      };

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const code = t[y * w + x];
          const r = hash2(x, y, 7);

          if (code === T_SNOW) {
            // Check scalloped border overhanging path or ice!
            const below1 = at(x, y + 1);
            const below2 = at(x, y + 2);
            const left1 = at(x - 1, y);
            const right1 = at(x + 1, y);
            const up1 = at(x, y - 1);

            const touchesLower =
              (below1 === T_PATH || below1 === T_ICE ||
               left1 === T_PATH || left1 === T_ICE ||
               right1 === T_PATH || right1 === T_ICE ||
               up1 === T_PATH || up1 === T_ICE);

            if (below1 === T_PATH || below1 === T_ICE) {
              setPx(x, y, COL.snowRim);
              continue;
            }
            if (below2 === T_PATH || below2 === T_ICE || touchesLower) {
              setPx(x, y, (x + y) % 3 === 0 ? COL.snowHi : COL.snowEdge);
              continue;
            }

            // Soft snowdrift variation
            const drift = smoothNoise(x, y, 36, 55);
            let col = drift > 0.62 ? COL.snow1 : (drift < 0.34 ? COL.snow3 : COL.snow2);
            if (r > 0.965) col = COL.snowHi; // subtle twinkling snow crystal
            setPx(x, y, col);

          } else if (code === T_PATH) {
            // Subtle shadow right below overhanging snow edge!
            const up1 = at(x, y - 1);
            const up2 = at(x, y - 2);
            if (up1 === T_SNOW || up2 === T_SNOW) {
              setPx(x, y, up1 === T_SNOW ? COL.pathPebble : COL.path3);
              continue;
            }
            const patch = smoothNoise(x, y, 26, 88);
            let col = patch > 0.62 ? COL.path1 : (patch < 0.34 ? COL.path3 : COL.path2);
            // Tiny frosted snow dust flecks near path edges
            if (r > 0.978) col = COL.pathFrost;
            else if (r < 0.014) col = COL.pathPebble;
            setPx(x, y, col);

          } else if (code === T_ICE) {
            // Shimmering Frozen Mirror Pond!
            const up1 = at(x, y - 1), up2 = at(x, y - 2), up3 = at(x, y - 3);
            const dn1 = at(x, y + 1), l1 = at(x - 1, y), r1 = at(x + 1, y);
            if (up1 === T_SNOW || l1 === T_SNOW || r1 === T_SNOW || dn1 === T_SNOW) {
              setPx(x, y, COL.iceRim);
              continue;
            }
            if (up2 === T_SNOW || up3 === T_SNOW) {
              setPx(x, y, COL.iceBank);
              continue;
            }
            // Diagonal glossy ice reflections!
            const diag = ((x + y * 1.45) % 68 + 68) % 68;
            let col = ((x >> 4) + (y >> 4)) % 2 === 0 ? COL.ice1 : COL.ice2;
            if (diag < 6 || (diag > 12 && diag < 15)) {
              col = COL.iceHi;
            } else if (diag >= 6 && diag < 8 && r > 0.4) {
              col = COL.iceWhite;
            }
            // Subtle pixel frost sparkles on ice
            if (r > 0.992) col = COL.iceWhite;
            setPx(x, y, col);

          } else if (code === T_CLIFF_TOP) {
            const dn = at(x, y + 1);
            const rt = at(x + 1, y);
            if (rt === T_CLIFF_WALL || dn === T_CLIFF_WALL) {
              setPx(x, y, COL.snowRim);
            } else {
              const drift = smoothNoise(x, y, 28, 33);
              setPx(x, y, drift > 0.5 ? COL.cliffTop1 : COL.cliffTop2);
            }

          } else if (code === T_CLIFF_WALL) {
            // Layered Pony Town grey stone cliff strata!
            const l1 = at(x - 1, y), l2 = at(x - 2, y), l3 = at(x - 3, y);
            const r1 = at(x + 1, y);
            if (l1 === T_CLIFF_TOP || l2 === T_CLIFF_TOP) {
              // Overhanging snow lip at top of cliff!
              setPx(x, y, l1 === T_CLIFF_TOP ? COL.snowHi : COL.snow3);
            } else if (l3 === T_CLIFF_TOP || r1 === T_SNOW) {
              setPx(x, y, COL.cliffSeam);
            } else {
              const band = Math.floor((y + Math.sin(x * 0.14) * 3) / 7);
              const isSeam = Math.floor(y + Math.sin(x * 0.14) * 3) % 7 === 0;
              const vCrack = ((x + band * 13) % 19 === 0);
              if (isSeam || vCrack) setPx(x, y, COL.cliffSeam);
              else if (band % 3 === 0) setPx(x, y, COL.cliffWall1);
              else if (band % 3 === 1) setPx(x, y, COL.cliffWall2);
              else setPx(x, y, COL.cliffWall3);
            }

          } else if (code === T_DOCK) {
            // Warm wooden plank pier over the pond edge!
            const isBorder = (y === 542 || y === 582 || x === 878 || x === 948);
            const isPlankGap = (x % 6 === 0);
            if (isBorder) {
              setPx(x, y, COL.dockLine);
            } else if (y === 543 || y === 544) {
              setPx(x, y, (x % 9 < 5) ? COL.dockSnow : COL.dockHi); // snow dusted top edge
            } else if (isPlankGap) {
              setPx(x, y, COL.dockLine);
            } else {
              setPx(x, y, (x % 12 < 6) ? COL.dock1 : COL.dock2);
            }
          }
        }
      }

      ctx.putImageData(img, 0, 0);

      // Stamp charming Pony Town-style subtle pixel snow tufts, tiny footprints & cobbles onto the terrain!
      for (let gy = 16; gy < h - 16; gy += 16) {
        for (let gx = 16; gx < w - 16; gx += 16) {
          const jx = gx + Math.floor((hash2(gx, gy, 301) - 0.5) * 10);
          const jy = gy + Math.floor((hash2(gx, gy, 302) - 0.5) * 10);
          const code = at(jx, jy);
          const rr = hash2(gx, gy, 303);

          if (code === T_SNOW && rr < 0.42) {
            // Subtle crisp 3-pixel snow tuft / frost grass blade (like Pony Town's iconic meadow texture!)
            if (at(jx, jy + 3) === T_SNOW && at(jx + 4, jy) === T_SNOW) {
              ctx.fillStyle = '#c5dcf0';
              ctx.fillRect(jx, jy + 1, 5, 1);
              ctx.fillStyle = '#f7fcff';
              ctx.fillRect(jx + 1, jy, 3, 1);
              ctx.fillStyle = '#b4cee6';
              ctx.fillRect(jx + 2, jy + 2, 2, 1);
            }
          } else if (code === T_PATH && rr < 0.24) {
            // Subtle warm pebble / cobble mark (exact Pony Town dirt-path texture!)
            if (at(jx + 4, jy + 2) === T_PATH) {
              ctx.fillStyle = '#c4b49a';
              ctx.fillRect(jx, jy + 1, 4, 1);
              ctx.fillStyle = '#ebe2d1';
              ctx.fillRect(jx + 1, jy, 2, 1);
            }
          }
        }
      }

      // Draw tiny decorative icicle snowbanks on the dock posts
      const dockPosts = [[882, 543], [912, 543], [944, 543], [882, 581], [912, 581], [944, 581]];
      for (const [px, py] of dockPosts) {
        ctx.fillStyle = '#472817';
        ctx.fillRect(px - 2, py - 3, 5, 5);
        ctx.fillStyle = '#8c5534';
        ctx.fillRect(px - 1, py - 2, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 1, py - 3, 3, 1);
      }
    }

    _addProp(type, x, y, opts) {
      const sp = this.sprites[type];
      if (!sp) return;
      const o = opts || {};
      const prop = {
        type,
        x,
        y,
        sprite: sp,
        animated: type === 'campfire',
        interactive: o.interactive || null,
        label: o.label || ''
      };
      this.props.push(prop);

      if (o.col) {
        this.colliders.push({
          x: x + o.col.ox,
          y: y + o.col.oy,
          w: o.col.w,
          h: o.col.h
        });
      }
      if (o.seat) {
        this.seats.push({
          x: x + (o.seat.ox || 0),
          y: y + (o.seat.oy || 0),
          dir: o.seat.dir || 0,
          label: o.seat.label || '长椅'
        });
      }
      if (o.light) {
        this.lights.push({
          x: x + (o.light.ox || 0),
          y: y + (o.light.oy || 0),
          r: o.light.r || 65,
          color: o.light.color || '255, 205, 110',
          flicker: !!o.light.flicker
        });
      }
      return prop;
    }

    _populateWorld() {
      // =====================================================================
      // 1. NORTH: COZY PONYVILLE WINTER COTTAGE
      // =====================================================================
      const cottageX = 625, cottageY = 205;
      this._addProp('cottage', cottageX, cottageY, {
        col: { ox: -54, oy: -46, w: 108, h: 48 },
        label: '小马谷冬日小屋'
      });
      // Chimney smoke emitter + warm window lights
      const cSp = this.sprites.cottage;
      this.chimneys.push({
        x: cottageX - cSp.anchorX + cSp.chimneyPos.x,
        y: cottageY - cSp.anchorY + cSp.chimneyPos.y
      });
      for (const gp of cSp.glowPoints) {
        this.lights.push({
          x: cottageX - cSp.anchorX + gp.x,
          y: cottageY - cSp.anchorY + gp.y,
          r: gp.r * 2.1,
          color: '255, 206, 112',
          flicker: false
        });
      }
      // Porch lantern & holly bushes framing cottage
      this._addProp('lantern', 575, 222, { light: { ox: 0, oy: -8, r: 62, flicker: true } });
      this._addProp('lantern', 675, 222, { light: { ox: 0, oy: -8, r: 62, flicker: true } });
      this._addProp('bushLarge', 540, 212, { col: { ox: -12, oy: -8, w: 24, h: 10 } });
      this._addProp('bushLarge', 710, 212, { col: { ox: -12, oy: -8, w: 24, h: 10 } });
      this._addProp('pineLarge', 475, 190, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('pineLarge2', 775, 195, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('pineSmall', 525, 155, { col: { ox: -8, oy: -8, w: 16, h: 10 } });
      this._addProp('pineSmall', 735, 155, { col: { ox: -8, oy: -8, w: 16, h: 10 } });

      // Stone low walls framing cottage lane (homage to Screenshot 2!)
      this._addProp('stoneWallH', 545, 290, { col: { ox: -24, oy: -10, w: 48, h: 12 } });
      this._addProp('stoneWallH', 715, 290, { col: { ox: -24, oy: -10, w: 48, h: 12 } });
      this._addProp('stoneWallH', 805, 310, { col: { ox: -24, oy: -10, w: 48, h: 12 } });
      this._addProp('bushSmall', 772, 314);
      this._addProp('bushSmall', 515, 295);

      // =====================================================================
      // 2. CENTRAL PONYVILLE SNOW SQUARE (Direct homage to Screenshots 1 & 2!)
      // =====================================================================
      // Grand Hearth's Warming Festive Tree!
      this._addProp('festiveTree', 485, 338, {
        col: { ox: -14, oy: -12, w: 28, h: 14 },
        light: { ox: 0, oy: -48, r: 95, color: '255, 220, 120', flicker: true },
        label: '暖炉夜圣诞松'
      });
      this._addProp('bushSmall', 442, 344);
      this._addProp('bushSmall', 528, 346);

      // Iconic Double Wooden Benches + Ground Lanterns on north-east rim of plaza!
      this._addProp('bench', 698, 378, {
        col: { ox: -24, oy: -12, w: 48, h: 10 },
        seat: { ox: 0, oy: 1, label: '广场长椅' }
      });
      this._addProp('bench', 768, 378, {
        col: { ox: -24, oy: -12, w: 48, h: 10 },
        seat: { ox: 0, oy: 1, label: '广场长椅' }
      });
      this._addProp('lantern', 662, 386, { light: { ox: 0, oy: -8, r: 68, flicker: true } });
      this._addProp('lantern', 674, 396, { light: { ox: 0, oy: -8, r: 58, flicker: true } });

      // South-east plaza bench (like Screenshot 1 bottom-right!)
      this._addProp('bench', 742, 588, {
        col: { ox: -24, oy: -12, w: 48, h: 10 },
        seat: { ox: 0, oy: 1, label: '南侧长椅' }
      });
      this._addProp('lantern', 779, 594, { light: { ox: 0, oy: -8, r: 62, flicker: true } });

      // Adorable Ponyville Snowman in the snow near the plaza!
      this._addProp('snowman', 436, 442, {
        col: { ox: -11, oy: -9, w: 22, h: 11 },
        label: '小马雪人'
      });

      // Crossroads Wooden Signpost & Notice Board (exact homage to Screenshot 2!)
      this._addProp('signpost', 835, 535, {
        col: { ox: -5, oy: -5, w: 10, h: 7 },
        label: '小马谷路标'
      });
      this._addProp('noticeBoard', 918, 412, {
        col: { ox: -21, oy: -8, w: 42, h: 10 },
        label: '冬日公告板'
      });
      this._addProp('lampPost', 878, 424, {
        col: { ox: -4, oy: -5, w: 8, h: 7 },
        light: { ox: 0, oy: -44, r: 88, flicker: true }
      });
      this._addProp('lampPost', 562, 378, {
        col: { ox: -4, oy: -5, w: 8, h: 7 },
        light: { ox: 0, oy: -44, r: 88, flicker: true }
      });

      // Little wooden path posts scattered like Screenshot 1 & 2
      this._addProp('pathPost', 462, 558);
      this._addProp('pathPost', 540, 580);
      this._addProp('pathPost', 838, 392);
      this._addProp('pathPost', 385, 456);

      // =====================================================================
      // 3. WEST: SWEET APPLE WINTER ORCHARD & COZY CAMPFIRE
      // =====================================================================
      // Crackling Campfire where ponies gather to stay warm!
      this._addProp('campfire', 298, 520, {
        col: { ox: -11, oy: -8, w: 22, h: 10 },
        light: { ox: 0, oy: -10, r: 105, color: '255, 165, 78', flicker: true },
        label: '暖冬篝火'
      });
      this._addProp('bench', 240, 476, {
        col: { ox: -24, oy: -12, w: 48, h: 10 },
        seat: { ox: 0, oy: 1, label: '篝火长椅' }
      });
      this._addProp('hayBale', 210, 560, { col: { ox: -13, oy: -8, w: 26, h: 10 } });
      this._addProp('hayBale', 244, 574, { col: { ox: -13, oy: -8, w: 26, h: 10 } });

      // Frosted Winter Apple Trees!
      this._addProp('appleTree', 228, 305, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('appleTree2', 352, 285, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('appleTree', 260, 405, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('appleTree2', 368, 392, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('appleTree', 225, 650, { col: { ox: -12, oy: -10, w: 24, h: 12 } });

      // Orchard fences
      this._addProp('fenceH', 216, 228, { col: { ox: -20, oy: -6, w: 40, h: 8 } });
      this._addProp('fenceH', 268, 228, { col: { ox: -20, oy: -6, w: 40, h: 8 } });
      this._addProp('fenceH', 320, 228, { col: { ox: -20, oy: -6, w: 40, h: 8 } });
      this._addProp('fenceH', 372, 228, { col: { ox: -20, oy: -6, w: 40, h: 8 } });

      // Pines perched on top of the western snow cliff!
      this._addProp('pineLarge', 52, 180);
      this._addProp('pineSmall', 72, 275);
      this._addProp('pineLarge2', 46, 400);
      this._addProp('pineSmall', 64, 530);
      this._addProp('pineLarge', 62, 680);
      this._addProp('pineSmall', 94, 790);

      // =====================================================================
      // 4. EAST: FROZEN MIRROR POND SHORELINE & PINE FRAMING
      // =====================================================================
      this._addProp('lampPost', 874, 542, {
        col: { ox: -4, oy: -5, w: 8, h: 7 },
        light: { ox: 0, oy: -44, r: 88, flicker: true }
      });
      this._addProp('cattails', 918, 496);
      this._addProp('cattails', 936, 480);
      this._addProp('cattails', 908, 636);
      this._addProp('cattails', 942, 688);
      this._addProp('cattails', 1178, 520);
      this._addProp('cattails', 1168, 638);
      this._addProp('pineLarge', 1020, 392, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('pineLarge2', 1152, 398, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('pineSmall', 1084, 370, { col: { ox: -8, oy: -8, w: 16, h: 10 } });
      this._addProp('pineLarge', 1220, 490, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('pineLarge2', 1205, 690, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('pineSmall', 1110, 748, { col: { ox: -8, oy: -8, w: 16, h: 10 } });
      this._addProp('bushLarge', 972, 418);
      this._addProp('bushSmall', 1158, 434);
      this._addProp('snowman', 980, 725, { col: { ox: -11, oy: -9, w: 22, h: 11 }, label: '湖畔雪人' });

      // North-east pine woods & cottage approach
      this._addProp('pineLarge', 945, 225, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('pineLarge2', 1070, 240, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('appleTree', 1175, 275, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('bushLarge', 882, 268);
      this._addProp('fenceH', 990, 305, { col: { ox: -20, oy: -6, w: 40, h: 8 } });
      this._addProp('fenceH', 1042, 305, { col: { ox: -20, oy: -6, w: 40, h: 8 } });

      // =====================================================================
      // 5. SOUTH: EVERGREEN PINE GROVE & COZY MEADOW
      // =====================================================================
      this._addProp('pineLarge', 330, 710, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('pineSmall', 410, 675, { col: { ox: -8, oy: -8, w: 16, h: 10 } });
      this._addProp('appleTree', 525, 680, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('pineLarge2', 745, 728, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('pineLarge', 862, 765, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('pineSmall', 505, 830, { col: { ox: -8, oy: -8, w: 16, h: 10 } });
      this._addProp('pineLarge2', 645, 868, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('pineLarge', 260, 825, { col: { ox: -12, oy: -10, w: 24, h: 12 } });
      this._addProp('bench', 462, 742, {
        col: { ox: -24, oy: -12, w: 48, h: 10 },
        seat: { ox: 0, oy: 1, label: '松林长椅' }
      });
      this._addProp('lantern', 425, 750, { light: { ox: 0, oy: -8, r: 62, flicker: true } });
      this._addProp('lampPost', 682, 758, {
        col: { ox: -4, oy: -5, w: 8, h: 7 },
        light: { ox: 0, oy: -44, r: 85, flicker: true }
      });

      // Decorative winter mushrooms & snowy holly bushes across meadows
      const bushes = [
        [372, 628], [492, 616], [835, 650], [685, 645],
        [406, 206], [826, 224], [316, 466], [190, 445], [768, 825]
      ];
      bushes.forEach(([bx, by], i) => {
        this._addProp(i % 2 === 0 ? 'bushSmall' : 'bushLarge', bx, by);
      });

      const mushrooms = [
        [395, 360], [412, 372], [538, 632], [790, 680],
        [248, 365], [960, 442], [692, 265], [350, 745]
      ];
      for (const [mx, my] of mushrooms) {
        this._addProp('mushroom', mx, my);
      }

      // Landmarks for location HUD badge
      this.landmarks = [
        { name: '冬日小马谷广场', x: 610, y: 475, r: 210 },
        { name: '暖炉夜冬日小屋', x: 625, y: 230, r: 150 },
        { name: '冰封镜湖', x: 1040, y: 565, r: 195 },
        { name: '甜苹果冬日果园', x: 280, y: 430, r: 190 },
        { name: '常青雪松林', x: 580, y: 775, r: 180 }
      ];
    }

    getZoneName(x, y) {
      let best = '冬日小马谷';
      let bestD = Infinity;
      for (const lm of this.landmarks) {
        const d = Math.hypot(x - lm.x, y - lm.y);
        if (d < lm.r && d < bestD) {
          bestD = d;
          best = lm.name;
        }
      }
      return best;
    }

    isBlocked(x, y, radius) {
      const r = radius || 8;
      // Keep inside walkable borders
      if (x < 138 || x > this.w - 32 || y < 110 || y > this.h - 24) return true;
      // Block walking onto cliff wall or cliff top
      const t = this.getTerrain(x, y);
      if (t === T_CLIFF_WALL || t === T_CLIFF_TOP) return true;
      const tL = this.getTerrain(x - r, y);
      if (tL === T_CLIFF_WALL || tL === T_CLIFF_TOP) return true;

      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        if (x + r > c.x && x - r < c.x + c.w && y + r * 0.6 > c.y && y - r * 0.6 < c.y + c.h) {
          return true;
        }
      }
      return false;
    }

    findNearbySeat(x, y, maxDist) {
      let best = null, bestD = maxDist || 36;
      for (const s of this.seats) {
        const d = Math.hypot(x - s.x, y - s.y);
        if (d < bestD) {
          bestD = d;
          best = s;
        }
      }
      return best;
    }

    _bakeMinimap() {
      const mw = 128, mh = 92;
      const c = document.createElement('canvas');
      c.width = mw;
      c.height = mh;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.terrainCanvas, 0, 0, this.w, this.h, 0, 0, mw, mh);

      // Stamp tiny pixel markers for cottage, festive tree, campfire, and trees
      const sx = mw / this.w, sy = mh / this.h;
      for (const p of this.props) {
        const mx = Math.round(p.x * sx), my = Math.round(p.y * sy);
        if (p.type === 'cottage') {
          ctx.fillStyle = '#c4834b';
          ctx.fillRect(mx - 6, my - 5, 12, 8);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(mx - 7, my - 7, 14, 3);
        } else if (p.type === 'festiveTree') {
          ctx.fillStyle = '#ffd24c';
          ctx.fillRect(mx - 2, my - 3, 4, 4);
        } else if (p.type === 'campfire') {
          ctx.fillStyle = '#ff7b29';
          ctx.fillRect(mx - 1, my - 1, 3, 3);
        } else if (p.type.startsWith('pine') || p.type.startsWith('apple')) {
          ctx.fillStyle = '#2d6b5e';
          ctx.fillRect(mx - 1, my - 1, 3, 2);
        }
      }
      return c;
    }
  }

  global.WinterWorldMap = WinterWorldMap;
  global.WORLD_W = WORLD_W;
  global.WORLD_H = WORLD_H;
})(window);
