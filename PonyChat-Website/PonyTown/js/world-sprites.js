(function (global) {
  'use strict';

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

  // Deterministic pseudo-random hash for crisp pixel art textures
  function hash2(x, y, seed) {
    let n = (x * 374761393 + y * 668265263 + (seed || 0) * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // Pixel buffer helper: plot on integer grid, apply crisp colored silhouette outline!
  class PixelBuf {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.grid = new Array(w * h).fill(null);
    }

    set(x, y, col) {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      this.grid[y * this.w + x] = col;
    }

    get(x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
      return this.grid[y * this.w + x];
    }

    rect(x, y, w, h, col) {
      for (let py = y; py < y + h; py++) {
        for (let px = x; px < x + w; px++) {
          this.set(px, py, col);
        }
      }
    }

    ellipse(cx, cy, rx, ry, col) {
      const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx);
      const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const dx = (px - cx) / rx;
          const dy = (py - cy) / ry;
          if (dx * dx + dy * dy <= 1.0) this.set(px, py, col);
        }
      }
    }

    // Add a clean 4-connected 1px colored outline around all currently filled pixels
    outline(col, onlyEmpty) {
      const toOutline = [];
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          if (this.get(x, y) !== null) continue;
          if (
            this.get(x - 1, y) !== null ||
            this.get(x + 1, y) !== null ||
            this.get(x, y - 1) !== null ||
            this.get(x, y + 1) !== null
          ) {
            toOutline.push([x, y]);
          }
        }
      }
      for (const [x, y] of toOutline) {
        if (!onlyEmpty || this.get(x, y) === null) this.set(x, y, col);
      }
    }

    toCanvas() {
      const { c, ctx } = makeCanvas(this.w, this.h);
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          const col = this.grid[y * this.w + x];
          if (!col) continue;
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      return c;
    }
  }

  function drawShadowEllipse(ctx, cx, cy, rx, ry, alpha) {
    ctx.fillStyle = `rgba(38, 58, 86, ${alpha || 0.24})`;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1.0) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  // =========================================================================
  // 1. SNOW-LADEN EVERGREEN PINE TREE (Large & Small & Festive)
  // =========================================================================
  function buildPineTree(w, h, festive, seed) {
    const { c, ctx } = makeCanvas(w, h);
    const cx = Math.floor(w / 2);
    const groundY = h - 7;

    // Soft elliptical pixel ground shadow
    drawShadowEllipse(ctx, cx, groundY + 1, w * 0.34, 7, 0.25);

    const pb = new PixelBuf(w, h);

    // Warm dark cedar trunk + root flare
    const trunkW = festive ? 10 : (w > 54 ? 8 : 6);
    const trunkTop = groundY - (festive ? 20 : (w > 54 ? 17 : 12));
    for (let y = trunkTop; y <= groundY; y++) {
      const flare = y > groundY - 4 ? Math.floor((y - (groundY - 4)) * 0.9) : 0;
      const half = Math.floor(trunkW / 2) + flare;
      for (let x = cx - half; x <= cx + half; x++) {
        let col = '#694431';
        if (x < cx - half + 2) col = '#8c5d43';
        else if (x > cx + half - 2) col = '#4a2e21';
        else if ((x + y) % 5 === 0) col = '#573626';
        pb.set(x, y, col);
      }
    }
    // Trunk outline
    pb.outline('#301d15');

    // Tiered evergreen boughs (bottom to top)
    const tiers = festive ? 5 : (w > 54 ? 4 : 3);
    const topY = festive ? 14 : 6;
    const botY = groundY - (festive ? 13 : (w > 54 ? 11 : 8));
    const spanY = botY - topY;

    const foliageBuf = new PixelBuf(w, h);
    for (let t = 0; t < tiers; t++) {
      const frac = t / (tiers - 1 || 1); // 0 = top, 1 = bottom
      const ty0 = Math.round(topY + frac * spanY * 0.68);
      const ty1 = Math.round(ty0 + spanY * (festive ? 0.34 : 0.40));
      const maxHalf = Math.round((w * 0.44) * (0.34 + 0.66 * frac));

      for (let y = ty0; y <= ty1; y++) {
        const localF = (y - ty0) / Math.max(1, ty1 - ty0);
        const half = Math.round(maxHalf * (0.28 + 0.72 * Math.pow(localF, 0.85)));
        for (let x = cx - half; x <= cx + half; x++) {
          // Scalloped natural pine branch edge at bottom of tier
          const wave = Math.sin((x - cx) * 0.62 + t * 2.1) * 2.2;
          if (y > ty1 - 3 && (y - (ty1 - 3)) > (wave + 2.2)) continue;

          const r = hash2(x, y, seed + t * 17);
          const sideLight = (x - cx) / Math.max(1, half); // negative = left sunlit, positive = right shaded
          let col = '#2c685e';
          if (localF > 0.76) col = '#1d4945';
          else if (sideLight > 0.35) col = '#21534d';
          else if (sideLight < -0.25 && localF < 0.6) col = '#3f8776';
          if (r > 0.82 && localF < 0.7) col = '#4b9682';
          if (r < 0.16 && localF > 0.5) col = '#1a3f3d';

          // Fluffy snow pillow resting on upper slopes of each tier!
          const snowDepth = 0.42 + Math.sin((x - cx) * 0.45 + t) * 0.10 - Math.max(0, sideLight) * 0.14;
          if (localF < snowDepth) {
            if (localF < snowDepth * 0.48) col = '#ffffff';
            else if (localF < snowDepth * 0.78) col = '#e4f2fc';
            else col = '#bdd7ec';
          }
          foliageBuf.set(x, y, col);
        }
      }
    }

    // Add Hearth's Warming garlands & ornaments if festive!
    if (festive) {
      const ornaments = ['#ef476f', '#ffd166', '#4cc9f0', '#ff6b6b', '#ffe66d'];
      for (let t = 1; t < tiers; t++) {
        const frac = t / (tiers - 1);
        const gy = Math.round(topY + frac * spanY * 0.68 + spanY * 0.20);
        const half = Math.round((w * 0.36) * (0.38 + 0.62 * frac));
        for (let x = cx - half + 3; x <= cx + half - 3; x++) {
          const sag = Math.round(Math.cos(((x - cx) / half) * Math.PI * 0.5) * 4);
          const py = gy + sag;
          if (foliageBuf.get(x, py)) {
            if (Math.abs(x - cx) % 2 === 0) foliageBuf.set(x, py, '#e8b948');
            if ((x + t * 5) % 7 === 0) {
              const oc = ornaments[(Math.abs(x) + t) % ornaments.length];
              foliageBuf.set(x, py + 1, oc);
              foliageBuf.set(x + 1, py + 1, oc);
              foliageBuf.set(x, py + 2, oc);
              foliageBuf.set(x + 1, py + 2, '#ffffff');
            }
          }
        }
      }
      // Radiant golden Hearth's Warming Star topper!
      const sy = topY - 4;
      const starPts = [
        [0, -5], [0, -4], [-1, -3], [0, -3], [1, -3],
        [-4, -2], [-3, -2], [-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [3, -2], [4, -2],
        [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1],
        [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0],
        [-3, 1], [-2, 1], [2, 1], [3, 1],
        [-3, 2], [3, 2]
      ];
      for (const [dx, dy] of starPts) {
        const isCore = Math.abs(dx) <= 1 && dy >= -3 && dy <= 0;
        foliageBuf.set(cx + dx, sy + dy, isCore ? '#fff8c9' : '#ffd24c');
      }
    }

    foliageBuf.outline('#18363a');

    // Merge trunk first, then foliage cleanly on top
    ctx.drawImage(pb.toCanvas(), 0, 0);
    ctx.drawImage(foliageBuf.toCanvas(), 0, 0);

    // Little tuft of snow around base of trunk
    ctx.fillStyle = '#e5f3fc';
    ctx.fillRect(cx - 5, groundY, 10, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 4, groundY - 1, 7, 2);

    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // =========================================================================
  // 2. WINTER FROSTED APPLE TREE (Sweet Apple Acres style!)
  // =========================================================================
  function buildWinterAppleTree(seed) {
    const w = 74, h = 86;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 37, groundY = 79;

    drawShadowEllipse(ctx, cx, groundY + 1, 26, 8, 0.24);

    // Warm sturdy trunk + forked boughs
    const trunk = new PixelBuf(w, h);
    for (let y = 46; y <= groundY; y++) {
      const flare = y > groundY - 5 ? Math.floor((y - (groundY - 5)) * 1.1) : 0;
      const half = 4 + flare;
      for (let x = cx - half; x <= cx + half; x++) {
        let col = '#7a5238';
        if (x < cx - half + 2) col = '#9c6e4f';
        else if (x > cx + half - 2) col = '#573826';
        else if ((x * 3 + y) % 7 === 0) col = '#68432d';
        trunk.set(x, y, col);
      }
    }
    trunk.outline('#382216');

    // Lush puffy frosted canopy (composed of clustered organic leaf puffs!)
    const canopy = new PixelBuf(w, h);
    const puffs = [
      { x: cx - 15, y: 39, rx: 14, ry: 12 },
      { x: cx + 15, y: 39, rx: 14, ry: 12 },
      { x: cx,      y: 44, rx: 18, ry: 13 },
      { x: cx - 10, y: 27, rx: 15, ry: 13 },
      { x: cx + 10, y: 27, rx: 15, ry: 13 },
      { x: cx,      y: 21, rx: 16, ry: 13 }
    ];

    for (let y = 5; y < 60; y++) {
      for (let x = 4; x < w - 4; x++) {
        let inside = false;
        let topDist = 99;
        for (const p of puffs) {
          const dx = (x - p.x) / p.rx;
          const dy = (y - p.y) / p.ry;
          const d = dx * dx + dy * dy;
          if (d <= 1.0) {
            inside = true;
            topDist = Math.min(topDist, (y - (p.y - p.ry)) / (p.ry * 2));
          }
        }
        if (!inside) continue;

        const r = hash2(x, y, seed);
        const relY = (y - 8) / 48;
        const relX = (x - cx) / 28;
        let col;
        if (relY < 0.34 - relX * 0.10 + (r - 0.5) * 0.1) {
          col = r > 0.35 ? '#ffffff' : '#ebf6ff';
        } else if (relY < 0.54 - relX * 0.08) {
          col = r > 0.5 ? '#d9ecf9' : '#c3dff2';
        } else if (relY < 0.74) {
          col = r > 0.5 ? '#a2c6e0' : '#8db4d4';
        } else {
          col = r > 0.4 ? '#7299bd' : '#5e83a8';
        }
        canopy.set(x, y, col);
      }
    }

    // Cute bright winter red apples tucked among the snow-frosted leaves!
    const apples = [
      [cx - 16, 36], [cx - 6, 44], [cx + 8, 34],
      [cx + 16, 42], [cx - 9, 25], [cx + 4, 46]
    ];
    for (const [ax, ay] of apples) {
      canopy.set(ax, ay, '#e04252');
      canopy.set(ax + 1, ay, '#f05d6c');
      canopy.set(ax, ay + 1, '#c42f40');
      canopy.set(ax + 1, ay + 1, '#e04252');
      canopy.set(ax, ay - 1, '#ff9aa4');
    }

    canopy.outline('#415e7d');

    ctx.drawImage(trunk.toCanvas(), 0, 0);
    ctx.drawImage(canopy.toCanvas(), 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 5, groundY - 1, 9, 2);

    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // =========================================================================
  // 3. COZY PONYVILLE SNOWY THATCHED-ROOF COTTAGE
  // =========================================================================
  function buildPonyvilleCottage() {
    const w = 152, h = 132;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 122;

    // Ground shadow
    drawShadowEllipse(ctx, 76, groundY + 1, 66, 10, 0.25);

    const pb = new PixelBuf(w, h);

    // --- Chimney (right-back of roof) ---
    for (let y = 14; y <= 46; y++) {
      for (let x = 104; x <= 118; x++) {
        const brick = ((y >> 2) + ((x - 104) >> 3)) % 2 === 0;
        let col = brick ? '#a85a50' : '#8f4942';
        if (x === 104 || x === 118) col = '#5e2e2a';
        if (y < 18) col = y < 16 ? '#ffffff' : '#d8eaf8'; // snow cap on chimney rim!
        pb.set(x, y, col);
      }
    }

    // --- Cottage Walls (Cream plaster + cozy Ponyville half-timber framing!) ---
    const wallL = 26, wallR = 126, wallTop = 64, wallBot = groundY;
    for (let y = wallTop; y <= wallBot; y++) {
      for (let x = wallL; x <= wallR; x++) {
        let col = '#f7ebd4';
        if (y > wallBot - 11) {
          // Stone foundation blocks
          const st = ((x >> 3) + (y >> 2)) % 2 === 0;
          col = st ? '#9faec2' : '#8a9ab0';
          if (y === wallBot - 11) col = '#6f7e94';
        } else if (y < wallTop + 5) {
          col = '#d9c7aa'; // under-eave shadow
        } else if (x > wallR - 5) {
          col = '#e3d3b8';
        }
        pb.set(x, y, col);
      }
    }

    // Half-timber wooden beams
    const beamCol = '#754c35';
    const beamHi = '#966549';
    const drawBeamV = (bx) => {
      for (let y = wallTop; y <= wallBot - 11; y++) {
        pb.set(bx, y, beamHi); pb.set(bx + 1, y, beamCol); pb.set(bx + 2, y, beamCol);
      }
    };
    const drawBeamH = (by) => {
      for (let x = wallL; x <= wallR; x++) {
        pb.set(x, by, beamHi); pb.set(x, by + 1, beamCol); pb.set(x, by + 2, beamCol);
      }
    };
    drawBeamV(wallL);
    drawBeamV(wallR - 2);
    drawBeamV(58);
    drawBeamV(92);
    drawBeamH(wallTop);
    drawBeamH(90);
    drawBeamH(wallBot - 13);

    // --- Arched Cozy Wooden Door (center x: 66..86, y: 84..122) ---
    for (let y = 84; y <= wallBot; y++) {
      for (let x = 66; x <= 86; x++) {
        const dx = (x - 76) / 10;
        const dy = (y - 94) / 10;
        if (y < 94 && dx * dx + dy * dy > 1.0) continue;
        let col = (x % 4 === 0) ? '#6e432c' : '#945d3f';
        if (x === 66 || x === 86 || (y < 94 && dx * dx + dy * dy > 0.78)) col = '#4f2f1e';
        pb.set(x, y, col);
      }
    }
    // Golden brass doorknob
    pb.set(82, 106, '#ffd257');
    pb.set(83, 106, '#ffd257');
    pb.set(82, 107, '#c78c28');

    // Festive Hearth's Warming Wreath on the door!
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const wx = Math.round(76 + Math.cos(ang) * 4.2);
      const wy = Math.round(97 + Math.sin(ang) * 4.2);
      pb.set(wx, wy, a % 2 === 0 ? '#2f8255' : '#43a06c');
    }
    // Red ribbon bow on wreath
    pb.set(75, 101, '#e63e52'); pb.set(76, 101, '#ff6173'); pb.set(77, 101, '#e63e52');
    pb.set(75, 102, '#c72b3e'); pb.set(77, 102, '#c72b3e');

    // --- Two Warm Glowing Paned Windows (left & right of door!) ---
    const drawWindow = (wx, wy) => {
      // Wooden shutter frames
      pb.rect(wx - 2, wy - 2, 20, 20, '#5c3826');
      pb.rect(wx - 1, wy - 1, 18, 18, '#8a583d');
      // Warm glowing amber glass
      for (let y = wy; y < wy + 16; y++) {
        for (let x = wx; x < wx + 16; x++) {
          const glow = y < wy + 6 ? '#ffe68a' : (y < wy + 12 ? '#ffcf5c' : '#f2a83d');
          pb.set(x, y, glow);
        }
      }
      // Window muntin crossbars
      pb.rect(wx + 7, wy, 2, 16, '#6e432c');
      pb.rect(wx, wy + 7, 16, 2, '#6e432c');
      // Cozy snow-topped window box!
      pb.rect(wx - 2, wy + 16, 20, 4, '#6e432c');
      pb.rect(wx - 2, wy + 15, 20, 2, '#ffffff');
      pb.rect(wx - 1, wy + 17, 18, 1, '#c8dff2');
      // Tiny winter holly berries on sill
      pb.set(wx + 2, wy + 15, '#2f8255'); pb.set(wx + 3, wy + 15, '#e84356');
      pb.set(wx + 12, wy + 15, '#2f8255'); pb.set(wx + 13, wy + 15, '#e84356');
    };
    drawWindow(34, 84);
    drawWindow(102, 84);

    // --- Thick Snow-Buried Ponyville Thatched Roof! ---
    // Pitched roof from apex y = 16 down to overhanging eaves y = 72
    const roofApexY = 16;
    const roofEaveY = 72;
    for (let y = roofApexY; y <= roofEaveY; y++) {
      const f = (y - roofApexY) / (roofEaveY - roofApexY);
      const half = Math.round(16 + f * 55 + Math.sin(f * Math.PI) * 5);
      for (let x = 76 - half; x <= 76 + half; x++) {
        const edgeDist = half - Math.abs(x - 76);
        const snowWave = Math.sin(x * 0.28) * 3.2 + Math.cos(x * 0.13) * 2.0;
        const snowLine = roofEaveY - 9 + snowWave;
        let col;
        if (y < snowLine) {
          // Creamy plush roof snowdrift!
          const topFrac = (y - roofApexY) / Math.max(1, snowLine - roofApexY);
          if (topFrac < 0.42 && x < 84) col = '#ffffff';
          else if (topFrac < 0.72) col = '#e8f4fc';
          else col = '#c8e0f2';
          if (edgeDist < 3) col = '#b2cee6';
        } else {
          // Warm golden Ponyville thatched straw peeking under the snow!
          const straw = (x + y) % 3 === 0;
          col = straw ? '#d4a14a' : '#b88334';
          if (y === roofEaveY) col = '#7a5220';
        }
        pb.set(x, y, col);
      }
    }

    // Adorable Ponyville gable dormer peak above the front door!
    for (let y = 42; y <= 68; y++) {
      const f = (y - 42) / 26;
      const half = Math.round(3 + f * 19);
      for (let x = 76 - half; x <= 76 + half; x++) {
        const isEdge = Math.abs(x - 76) >= half - 3;
        if (isEdge) {
          pb.set(x, y, y < 60 ? '#ffffff' : '#d6e9f8');
        } else if (y > 49) {
          pb.set(x, y, '#f5e7ce');
        }
      }
    }
    // Round dormer attic window (warm glowing!)
    pb.ellipse(76, 59, 6, 6, '#6e432c');
    pb.ellipse(76, 59, 4.5, 4.5, '#ffe17d');
    pb.rect(76, 55, 1, 9, '#6e432c');
    pb.rect(72, 59, 9, 1, '#6e432c');

    // Cute pixel icicles hanging from the snowy eaves!
    const icicleXs = [24, 31, 41, 52, 98, 109, 119, 127];
    for (let i = 0; i < icicleXs.length; i++) {
      const ix = icicleXs[i];
      const len = 3 + (i % 3) * 2;
      for (let k = 0; k < len; k++) {
        pb.set(ix, roofEaveY + 1 + k, k < 2 ? '#e3f5ff' : '#a8d8f5');
      }
    }

    // Festive Hearth's Warming fairy lights along the eaves!
    const lightCols = ['#ff595e', '#ffca3a', '#8ac926', '#4cc9f0'];
    for (let x = 28; x <= 124; x += 6) {
      const sag = Math.round(Math.abs(Math.sin(x * 0.16)) * 2);
      const lc = lightCols[(x / 6 | 0) % lightCols.length];
      pb.set(x, roofEaveY + 1 + sag, lc);
      pb.set(x + 1, roofEaveY + 1 + sag, '#ffffff');
    }

    // Snowy porch steps in front of the door
    pb.rect(62, groundY - 2, 28, 4, '#a7b6c9');
    pb.rect(63, groundY - 3, 26, 2, '#eef7ff');

    pb.outline('#3b3242');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    return {
      canvas: c,
      anchorX: 76,
      anchorY: groundY,
      chimneyPos: { x: 111, y: 12 }, // relative to sprite top-left for smoke emitter!
      glowPoints: [
        { x: 42, y: 92, r: 34 },
        { x: 110, y: 92, r: 34 },
        { x: 76, y: 59, r: 22 }
      ]
    };
  }

  // =========================================================================
  // 4. SNOW-DUSTED WOODEN BENCH (Iconic Pony Town bench!)
  // =========================================================================
  function buildBench() {
    const w = 58, h = 32;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 27;

    drawShadowEllipse(ctx, 29, groundY + 1, 25, 4, 0.25);

    const pb = new PixelBuf(w, h);
    // Backrest wooden slats (warm redwood-cedar like Pony Town!)
    pb.rect(5, 6, 48, 5, '#a8674c');
    pb.rect(5, 6, 48, 1, '#c78365');
    pb.rect(5, 10, 48, 1, '#7a4531');

    pb.rect(5, 12, 48, 4, '#9c5d44');
    pb.rect(5, 12, 48, 1, '#b87658');
    pb.rect(5, 15, 48, 1, '#6e3d2b');

    // Seat plank
    pb.rect(4, 18, 50, 5, '#b37054');
    pb.rect(4, 18, 50, 1, '#d18e6f');
    pb.rect(4, 21, 50, 2, '#7d4833');

    // Sturdy posts / legs
    for (const lx of [8, 46]) {
      pb.rect(lx, 5, 4, 22, '#693c2a');
      pb.rect(lx + 1, 6, 1, 20, '#87513b');
    }
    // Iron rivets
    for (const lx of [9, 47]) {
      pb.set(lx, 8, '#3d2c30');
      pb.set(lx, 13, '#3d2c30');
      pb.set(lx, 19, '#3d2c30');
    }

    // Delicate winter snow drifts perched on the top backrest rail!
    for (let x = 6; x <= 51; x++) {
      if (x > 21 && x < 34) continue; // brushed clean in the middle for ponies!
      const hSnow = (x % 7 < 4) ? 2 : 1;
      pb.set(x, 5, '#ffffff');
      if (hSnow === 2) pb.set(x, 6, '#e2f1fc');
    }

    pb.outline('#3d2219');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    return { canvas: c, anchorX: 29, anchorY: groundY };
  }

  // =========================================================================
  // 5. WARM IRON LANTERN (Ground lantern like Screenshot 1!) & STREET LAMP
  // =========================================================================
  function buildLantern() {
    const w = 16, h = 22;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 18;
    drawShadowEllipse(ctx, 8, groundY + 1, 5, 2, 0.25);

    const pb = new PixelBuf(w, h);
    // Handle ring
    pb.rect(6, 2, 4, 2, '#4a5568');
    // Cap with tiny snow tuft
    pb.rect(4, 4, 8, 2, '#4a5568');
    pb.rect(5, 3, 6, 1, '#ffffff');
    // Glowing amber glass chamber
    pb.rect(5, 6, 6, 8, '#ffcf5c');
    pb.rect(6, 7, 4, 6, '#fff3b0');
    pb.rect(7, 8, 2, 4, '#ffffff');
    // Side iron struts
    pb.rect(4, 6, 1, 8, '#3b4252');
    pb.rect(11, 6, 1, 8, '#3b4252');
    // Base
    pb.rect(4, 14, 8, 3, '#4a5568');
    pb.rect(3, 16, 10, 2, '#3b4252');
    pb.outline('#232936');

    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 8, anchorY: groundY, glowY: 10 };
  }

  function buildLampPost() {
    const w = 24, h = 62;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 57;
    drawShadowEllipse(ctx, 12, groundY + 1, 8, 3, 0.25);

    const pb = new PixelBuf(w, h);
    // Base pedestal
    pb.rect(8, 51, 8, 6, '#3e4a59');
    pb.rect(9, 49, 6, 3, '#526173');
    // Slender wrought-iron pole
    pb.rect(11, 18, 2, 32, '#3e4a59');
    pb.rect(11, 19, 1, 30, '#5a6a7d');
    // Decorative winter ribbon / holly bow on pole
    pb.rect(9, 25, 6, 2, '#d94156');
    pb.set(10, 27, '#b52d41'); pb.set(13, 27, '#b52d41');
    // Lantern housing
    pb.rect(7, 7, 10, 11, '#3e4a59');
    pb.rect(8, 8, 8, 9, '#ffcf5c');
    pb.rect(9, 9, 6, 7, '#fff2ad');
    pb.rect(11, 10, 2, 5, '#ffffff');
    // Peaked snowy cap
    pb.rect(6, 6, 12, 2, '#3e4a59');
    pb.rect(8, 4, 8, 2, '#ffffff');
    pb.rect(10, 3, 4, 1, '#e4f2fc');
    pb.outline('#202630');

    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 12, anchorY: groundY, glowY: 12 };
  }

  // =========================================================================
  // 6. PONYVILLE SNOWY NOTICE BOARD (Homage to Screenshot 2!)
  // =========================================================================
  function buildNoticeBoard() {
    const w = 54, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 43;
    drawShadowEllipse(ctx, 27, groundY + 1, 22, 4, 0.25);

    const pb = new PixelBuf(w, h);
    // Wooden legs
    pb.rect(9, 32, 4, 11, '#7a4d34');
    pb.rect(41, 32, 4, 11, '#7a4d34');
    // Outer wooden frame
    pb.rect(6, 10, 42, 24, '#8f5b3e');
    pb.rect(7, 11, 40, 22, '#b07552');
    // Corkboard interior
    pb.rect(9, 13, 36, 18, '#d4a36a');
    pb.rect(9, 13, 36, 2, '#b8864f');
    // Colorful winter festival flyers pinned on board!
    // Flyer 1 (Hearth's Warming Poster)
    pb.rect(11, 15, 10, 11, '#fff9eb');
    pb.rect(12, 16, 8, 3, '#e04f5f');
    pb.rect(13, 21, 6, 1, '#7a8a9e');
    pb.rect(13, 23, 5, 1, '#7a8a9e');
    pb.set(16, 15, '#e04f5f'); // red pin
    // Flyer 2 (Snowflake note)
    pb.rect(23, 16, 9, 12, '#e8f6ff');
    pb.rect(25, 19, 5, 1, '#5ca8e6');
    pb.rect(27, 17, 1, 5, '#5ca8e6');
    pb.set(27, 16, '#ffd166');
    // Flyer 3 (Warm Cocoa & Muffins)
    pb.rect(34, 15, 9, 10, '#fff2c2');
    pb.rect(35, 18, 7, 2, '#b86b42');
    pb.rect(36, 21, 5, 2, '#694431');
    pb.set(38, 15, '#3fa65b');
    // Slanted snowy roof over board
    pb.rect(3, 6, 48, 5, '#7a4d34');
    pb.rect(4, 3, 46, 4, '#ffffff');
    pb.rect(5, 6, 44, 2, '#cde2f2');
    pb.outline('#3d2518');

    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 27, anchorY: groundY };
  }

  // =========================================================================
  // 7. WOODEN SIGNPOST (Homage to Screenshot 2!)
  // =========================================================================
  function buildSignpost() {
    const w = 28, h = 42;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 38;
    drawShadowEllipse(ctx, 14, groundY + 1, 9, 3, 0.24);

    const pb = new PixelBuf(w, h);
    // Center pole
    pb.rect(12, 7, 4, 31, '#7a4d34');
    pb.rect(12, 8, 1, 29, '#9c6848');
    // Top arrow pointing RIGHT
    pb.rect(7, 10, 15, 6, '#b87c54');
    pb.rect(22, 11, 2, 4, '#b87c54');
    pb.set(24, 12, '#b87c54'); pb.set(24, 13, '#b87c54');
    pb.rect(9, 12, 11, 1, '#6e432c');
    // Middle arrow pointing LEFT
    pb.rect(6, 18, 15, 6, '#a66d48');
    pb.rect(4, 19, 2, 4, '#a66d48');
    pb.set(3, 20, '#a66d48'); pb.set(3, 21, '#a66d48');
    pb.rect(8, 20, 10, 1, '#6e432c');
    // Lower little board pointing RIGHT
    pb.rect(8, 26, 13, 5, '#b87c54');
    pb.rect(21, 27, 2, 3, '#b87c54');
    // Cute snow caps!
    pb.rect(11, 5, 6, 2, '#ffffff');
    pb.rect(7, 9, 15, 2, '#ffffff');
    pb.rect(6, 17, 14, 1, '#e6f4fc');
    pb.outline('#3d2518');

    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 14, anchorY: groundY };
  }

  // =========================================================================
  // 8. ADORABLE SNOWPONY / PONYVILLE SNOWMAN!
  // =========================================================================
  function buildSnowman() {
    const w = 36, h = 42;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 37;
    drawShadowEllipse(ctx, 18, groundY + 1, 13, 4, 0.25);

    const pb = new PixelBuf(w, h);
    // Twig arms
    for (let i = 0; i < 6; i++) {
      pb.set(5 + i, 21 - Math.floor(i * 0.4), '#6b422a');
      pb.set(30 - i, 21 - Math.floor(i * 0.4), '#6b422a');
    }
    pb.set(4, 19, '#6b422a'); pb.set(31, 19, '#6b422a');

    // Bottom snowball
    pb.ellipse(18, 30, 10, 8, '#dcecf8');
    pb.ellipse(17, 28, 8, 6, '#ffffff');
    // Middle snowball
    pb.ellipse(18, 21, 8, 6, '#dcecf8');
    pb.ellipse(17, 19, 6, 5, '#ffffff');
    // Coal buttons
    pb.set(18, 21, '#2b3242'); pb.set(18, 24, '#2b3242'); pb.set(18, 28, '#2b3242');

    // Cozy red-and-gold striped winter scarf!
    pb.rect(12, 15, 12, 3, '#e04252');
    pb.rect(14, 15, 2, 3, '#ffe066');
    pb.rect(20, 15, 2, 3, '#ffe066');
    pb.rect(21, 18, 3, 5, '#c72e3e');
    pb.rect(21, 20, 3, 1, '#ffe066');

    // Head snowball + adorable little snow-pony ears!
    pb.ellipse(18, 11, 6.5, 5.5, '#dcecf8');
    pb.ellipse(17, 10, 5, 4.5, '#ffffff');
    // Cute snow ears poking up under a little winter pom-pom beanie!
    pb.rect(13, 3, 10, 4, '#4178c9');
    pb.rect(12, 6, 12, 2, '#f7f9fc');
    pb.rect(16, 1, 4, 2, '#ffe066'); // pom-pom!

    // Cute coal eyes + carrot nose + rosy blush!
    pb.set(15, 10, '#232936'); pb.set(20, 10, '#232936');
    pb.set(14, 12, '#ff9eb5'); pb.set(21, 12, '#ff9eb5');
    // Orange carrot nose pointing left-front
    pb.set(17, 11, '#ff7f2a'); pb.set(16, 11, '#ff9944'); pb.set(15, 11, '#e66312');

    pb.outline('#6d89a8');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    return { canvas: c, anchorX: 18, anchorY: groundY };
  }

  // =========================================================================
  // 9. SNOWY BUSH WITH RED HOLLY BERRIES (Large & Small)
  // =========================================================================
  function buildSnowBush(small, seed) {
    const w = small ? 26 : 36;
    const h = small ? 22 : 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = Math.floor(w / 2), groundY = h - 4;

    drawShadowEllipse(ctx, cx, groundY + 1, w * 0.38, 3.5, 0.24);

    const pb = new PixelBuf(w, h);
    const blobs = small
      ? [{ x: cx - 4, y: 12, rx: 7, ry: 6 }, { x: cx + 4, y: 12, rx: 7, ry: 6 }, { x: cx, y: 9, rx: 7, ry: 6 }]
      : [{ x: cx - 7, y: 16, rx: 9, ry: 7 }, { x: cx + 7, y: 16, rx: 9, ry: 7 }, { x: cx, y: 12, rx: 10, ry: 8 }];

    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        let hit = false;
        for (const b of blobs) {
          const dx = (x - b.x) / b.rx, dy = (y - b.y) / b.ry;
          if (dx * dx + dy * dy <= 1.0) { hit = true; break; }
        }
        if (!hit) continue;
        const r = hash2(x, y, seed);
        const topF = (y - 4) / (h - 8);
        let col = topF < 0.35 + (r - 0.5) * 0.14
          ? (topF < 0.20 ? '#ffffff' : '#d6eaf8')
          : (topF < 0.65 ? '#357867' : '#21544a');
        pb.set(x, y, col);
      }
    }
    // Bright holly berries!
    const count = small ? 3 : 5;
    for (let i = 0; i < count; i++) {
      const bx = Math.round(cx - (w * 0.24) + (i / (count - 1 || 1)) * (w * 0.48));
      const by = Math.round(groundY - 5 - (i % 2) * 4);
      pb.set(bx, by, '#e83f52');
      pb.set(bx + 1, by, '#ff6e7e');
    }
    pb.outline('#1a3b36');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // =========================================================================
  // 10. STONE LOW WALL (Horizontal & Vertical, snow-capped like Screenshot 2!)
  // =========================================================================
  function buildStoneWallH() {
    const w = 54, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 22;
    drawShadowEllipse(ctx, 27, groundY + 1, 25, 3, 0.24);

    const pb = new PixelBuf(w, h);
    // Stone courses
    for (let y = 7; y <= 21; y++) {
      for (let x = 4; x <= 49; x++) {
        const row = Math.floor((y - 7) / 5);
        const offset = (row % 2) * 5;
        const seamX = (x + offset) % 10 === 0;
        const seamY = (y - 7) % 5 === 0;
        let col = ((x + row * 7) % 11 < 5) ? '#a6b3c2' : '#909fb0';
        if (y > 17) col = '#7a899c';
        if (seamX || seamY) col = '#657387';
        pb.set(x, y, col);
      }
    }
    // End pillar caps
    pb.rect(3, 5, 7, 17, '#adbac9');
    pb.rect(44, 5, 7, 17, '#adbac9');
    // Fluffy snow pillow along top!
    for (let x = 3; x <= 50; x++) {
      const wave = (x % 9 < 5) ? 1 : 0;
      pb.set(x, 4, '#ffffff');
      pb.set(x, 5, '#ffffff');
      pb.set(x, 6 + wave, '#d3e7f7');
    }
    pb.outline('#465266');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 27, anchorY: groundY };
  }

  // =========================================================================
  // 11. WOODEN ORCHARD FENCE & SNOWY HAY BALE
  // =========================================================================
  function buildFenceH() {
    const w = 48, h = 24;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 20;
    drawShadowEllipse(ctx, 24, groundY + 1, 22, 2.5, 0.20);

    const pb = new PixelBuf(w, h);
    // Rails
    pb.rect(3, 8, 42, 3, '#b57b52');
    pb.rect(3, 8, 42, 1, '#d1976b');
    pb.rect(3, 14, 42, 3, '#a36b44');
    // Posts
    for (const px of [5, 22, 39]) {
      pb.rect(px, 5, 4, 15, '#8c5938');
      pb.rect(px, 4, 4, 2, '#ffffff'); // little snow cap on each post!
    }
    pb.outline('#422818');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 24, anchorY: groundY };
  }

  function buildHayBale() {
    const w = 34, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 22;
    drawShadowEllipse(ctx, 17, groundY + 1, 14, 3.5, 0.22);

    const pb = new PixelBuf(w, h);
    pb.ellipse(17, 15, 12, 7, '#d9a848');
    for (let y = 9; y <= 21; y++) {
      for (let x = 6; x <= 28; x++) {
        if (!pb.get(x, y)) continue;
        const r = hash2(x, y, 42);
        let col = r > 0.6 ? '#e8bc5a' : (r < 0.25 ? '#b8862e' : '#d4a142');
        if (y > 18) col = '#a67624';
        if (y < 12) col = y < 11 ? '#ffffff' : '#dcecf8'; // snow blanket on top!
        pb.set(x, y, col);
      }
    }
    // Twine bands
    pb.rect(11, 12, 1, 9, '#7a4d22');
    pb.rect(22, 12, 1, 9, '#7a4d22');
    pb.outline('#593b18');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 17, anchorY: groundY };
  }

  // =========================================================================
  // 12. CRACKLING COZY CAMPFIRE / HEARTH BRAZIER (3 Animated Frames!)
  // =========================================================================
  function buildCampfireFrames() {
    const frames = [];
    for (let f = 0; f < 3; f++) {
      const w = 32, h = 30;
      const { c, ctx } = makeCanvas(w, h);
      const groundY = 24;
      drawShadowEllipse(ctx, 16, groundY + 1, 13, 4.5, 0.25);

      const pb = new PixelBuf(w, h);
      // Ring of river stones
      const stones = [
        [8, 22], [12, 24], [16, 25], [20, 24], [24, 22],
        [7, 19], [25, 19], [10, 17], [22, 17], [16, 16]
      ];
      for (const [sx, sy] of stones) {
        pb.ellipse(sx, sy, 2.5, 2, '#8a98ab');
        pb.set(sx, sy - 1, '#bcc9d9');
      }
      // Crossed logs
      pb.rect(10, 19, 12, 3, '#6e4228');
      pb.rect(12, 18, 8, 4, '#54301c');
      // Glowing embers
      pb.rect(12, 20, 8, 2, '#ff6b2b');

      // Animated flickering flames!
      const sway = f === 0 ? 0 : (f === 1 ? -1 : 1);
      const tall = f === 1 ? 1 : 0;
      pb.ellipse(16, 17, 5, 4, '#ff6624');
      pb.ellipse(16 + sway, 14 - tall, 3.8, 4.5, '#ff9d2e');
      pb.ellipse(16, 16, 2.8, 3, '#ffe45e');
      pb.set(16 + sway, 9 - tall, '#ff9d2e');
      pb.set(16 + sway, 10 - tall, '#ffe45e');
      pb.set(15, 15, '#ffffff'); pb.set(16, 15, '#ffffff');
      // Rising spark pixels
      pb.set(13 + f * 2, 6 - f, '#ffe45e');
      pb.set(20 - f, 8 - (f % 2) * 2, '#ff9d2e');

      pb.outline('#3b2824');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      frames.push(c);
    }
    return { frames, anchorX: 16, anchorY: 24 };
  }

  // =========================================================================
  // 13. LITTLE WOODEN POST (Like Pony Town path posts!) & WINTER MUSHROOMS
  // =========================================================================
  function buildPathPost() {
    const w = 12, h = 22;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 19;
    drawShadowEllipse(ctx, 6, groundY + 1, 4, 1.5, 0.24);
    const pb = new PixelBuf(w, h);
    pb.rect(4, 6, 4, 13, '#8a593c');
    pb.rect(4, 6, 1, 13, '#ab7350');
    pb.rect(4, 4, 4, 2, '#ffffff');
    pb.outline('#3d2518');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 6, anchorY: groundY };
  }

  function buildWinterMushroom() {
    const w = 14, h = 14;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 11;
    drawShadowEllipse(ctx, 7, groundY + 1, 4, 1.5, 0.22);
    const pb = new PixelBuf(w, h);
    pb.rect(6, 8, 2, 3, '#f2e8d5');
    pb.ellipse(7, 6, 4, 3, '#d94152');
    pb.set(5, 5, '#ffffff'); pb.set(8, 6, '#ffffff'); pb.set(7, 4, '#ffffff');
    pb.outline('#4d232b');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 7, anchorY: groundY };
  }

  function buildCattails() {
    const w = 16, h = 24;
    const { c, ctx } = makeCanvas(w, h);
    const groundY = 21;
    const pb = new PixelBuf(w, h);
    // Frosted reed stalks
    for (let y = 8; y <= 21; y++) {
      pb.set(5, y, '#698f82');
      if (y > 10) pb.set(10, y, '#587d71');
    }
    pb.set(3, 16, '#87ada0'); pb.set(4, 18, '#87ada0');
    pb.set(12, 15, '#87ada0'); pb.set(11, 17, '#87ada0');
    // Brown reed tops dusted with frost
    pb.rect(4, 6, 3, 5, '#784830');
    pb.rect(4, 6, 3, 1, '#ffffff');
    pb.rect(9, 9, 3, 4, '#784830');
    pb.rect(9, 9, 3, 1, '#e6f5ff');
    pb.outline('#2c403c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 8, anchorY: groundY };
  }

  function createWorldSprites() {
    return {
      pineLarge: buildPineTree(68, 92, false, 11),
      pineLarge2: buildPineTree(68, 92, false, 29),
      pineSmall: buildPineTree(46, 62, false, 7),
      festiveTree: buildPineTree(84, 112, true, 99),
      appleTree: buildWinterAppleTree(17),
      appleTree2: buildWinterAppleTree(53),
      cottage: buildPonyvilleCottage(),
      bench: buildBench(),
      lantern: buildLantern(),
      lampPost: buildLampPost(),
      noticeBoard: buildNoticeBoard(),
      signpost: buildSignpost(),
      snowman: buildSnowman(),
      bushLarge: buildSnowBush(false, 5),
      bushSmall: buildSnowBush(true, 13),
      stoneWallH: buildStoneWallH(),
      fenceH: buildFenceH(),
      hayBale: buildHayBale(),
      campfire: buildCampfireFrames(),
      pathPost: buildPathPost(),
      mushroom: buildWinterMushroom(),
      cattails: buildCattails()
    };
  }

  global.WorldSprites = {
    createWorldSprites,
    hash2,
    drawShadowEllipse
  };
})(window);
