const PonyvilleGroundChunks = (function () {
  'use strict';

  const {
    CHUNK_SIZE, T_MEADOW, T_ORCHARD, T_WHITETAIL, T_EVERFREE, T_ROAD, T_COBBLE,
    T_CARROT, T_BANK, T_WATER, T_RAIL, T_BRIDGE, pctX, pctY, hash2, smoothNoise, distSegSq,
    projectSeg, RIVER_SEGS, RAIL_SEGS, BRIDGES, pointInBridge, PONDS, WOOD_DECKS,
    CARROT_PATCH, carrotFieldSDF, DAM_POOL, getBiomeCode, makeCanvas
  } = PonyvilleTerrain;

  // World-space focal centers for perspective-unified (2.6:1) flat paving inlays (seam-invariant!)
  const FOUNTAIN_CX = pctX(47), FOUNTAIN_CY = pctY(51) - 12;
  const SOUTH_THRESH_CX = pctX(47.2), SOUTH_THRESH_CY = pctY(55.1);
  const SUGARCUBE_INLAY_CX = pctX(53.8), SUGARCUBE_INLAY_CY = pctY(75.4);
  const CAROUSEL_INLAY_CX = pctX(46.8), CAROUSEL_INLAY_CY = pctY(79.8);

  const CHUNK_HALO = 28;
  const CHUNK_HS = CHUNK_SIZE + CHUNK_HALO * 2; // 312×312 padded chunk grid for 100% seam-invariant 2-stage organic edges!
  const CHUNK_CS4 = (CHUNK_HS >> 2) + 1;        // 79×79 world-aligned 4px coarse noise grid

  // Fill each course with varied slabs while keeping their joints fixed across chunks.
  const COBBLE_PATTERNS = [
    [8, 12, 16], [8, 16, 12], [12, 8, 16],
    [12, 16, 8], [16, 8, 12], [16, 12, 8]
  ];

  function makeCobbleCourses(x0, y0, size) {
    const row0 = Math.floor(y0 / 8) - 1;
    const rowCount = Math.floor((y0 + size - 1) / 8) + 2 - row0;
    const group0 = Math.floor(x0 / 36) - 1;
    const groupEnd = Math.floor((x0 + size + 12) / 36) + 2;
    const columns = (groupEnd - group0) * 3;
    const left = new Int16Array(columns * rowCount);
    const width = new Uint8Array(left.length);
    const tileAt = new Uint16Array(size * rowCount);

    for (let row = 0; row < rowCount; row++) {
      const worldRow = row0 + row;
      // Each row's seams begin at a different offset in world coordinates.
      const stagger = Math.round(hash2(17, worldRow, 119) * 12);
      let index = row * columns;
      for (let group = group0; group < groupEnd; group++) {
        const pattern = COBBLE_PATTERNS[Math.floor(hash2(group, worldRow, 101) * COBBLE_PATTERNS.length)];
        let x = group * 36 - stagger;
        for (const span of pattern) {
          left[index] = x;
          width[index] = span;
          const start = Math.max(0, x - x0), end = Math.min(size, x + span - x0);
          if (end > start) tileAt.fill(index, row * size + start, row * size + end);
          x += span;
          index++;
        }
      }
    }
    return { row0, rowCount, col0: group0 * 3, columns, left, width, tileAt };
  }

  // Fast two-pass (5, 7) chamfer distance transform for stone, turf and sand.
  function chamfer57(arr, size) {
    for (let y = 1; y < size; y++) {
      const row = y * size;
      const up = row - size;
      for (let x = 1; x < size - 1; x++) {
        const i = row + x;
        const v = arr[i];
        if (v > 0) {
          let m = arr[i - 1] + 5;
          let t = arr[up + x] + 5; if (t < m) m = t;
          t = arr[up + x - 1] + 7; if (t < m) m = t;
          t = arr[up + x + 1] + 7; if (t < m) m = t;
          if (m < v) arr[i] = m;
        }
      }
    }
    for (let y = size - 2; y >= 0; y--) {
      const row = y * size;
      const dn = row + size;
      for (let x = size - 2; x >= 1; x--) {
        const i = row + x;
        const v = arr[i];
        if (v > 0) {
          let m = arr[i + 1] + 5;
          let t = arr[dn + x] + 5; if (t < m) m = t;
          t = arr[dn + x + 1] + 7; if (t < m) m = t;
          t = arr[dn + x - 1] + 7; if (t < m) m = t;
          if (m < v) arr[i] = m;
        }
      }
    }
  }

  function bakeGroundChunk(cx, cy) {
    const wx0 = cx * CHUNK_SIZE;
    const wy0 = cy * CHUNK_SIZE;
    const wx1 = wx0 + CHUNK_SIZE;
    const wy1 = wy0 + CHUNK_SIZE;

    const HALO = CHUNK_HALO;
    const HS = CHUNK_HS;
    const CS4 = CHUNK_CS4;

    // 1. Filter geometry segments & ellipses overlapping this chunk + 28px halo ONCE!
    const pad = 64;
    const lRivers = [];
    for (let i = 0; i < RIVER_SEGS.length; i++) {
      const s = RIVER_SEGS[i];
      if (s.maxX >= wx0 - pad && s.minX <= wx1 + pad && s.maxY >= wy0 - pad && s.minY <= wy1 + pad) lRivers.push(s);
    }
    const lRails = [];
    for (let i = 0; i < RAIL_SEGS.length; i++) {
      const s = RAIL_SEGS[i];
      if (s.maxX >= wx0 - pad && s.minX <= wx1 + pad && s.maxY >= wy0 - pad && s.minY <= wy1 + pad) lRails.push(s);
    }
    const allRoads = this._allRoads;
    const allCobbleYards = this._allCobbleYards;
    const allCobbleSegs = this._allCobbleSegs;
    const allDirtYards = this._allDirtYards;

    const lRoads = [];
    for (let i = 0; i < allRoads.length; i++) {
      const s = allRoads[i];
      if (s.maxX >= wx0 - pad && s.minX <= wx1 + pad && s.maxY >= wy0 - pad && s.minY <= wy1 + pad) lRoads.push(s);
    }
    const lCobbleSegs = [];
    for (let i = 0; i < allCobbleSegs.length; i++) {
      const s = allCobbleSegs[i];
      if (s.maxX >= wx0 - pad && s.minX <= wx1 + pad && s.maxY >= wy0 - pad && s.minY <= wy1 + pad) lCobbleSegs.push(s);
    }
    const lBridges = [];
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      if (b.maxX >= wx0 - pad && b.minX <= wx1 + pad && b.maxY >= wy0 - pad && b.minY <= wy1 + pad) lBridges.push(b);
    }

    const ovEll = (e, extra) =>
      wx1 + (extra || 52) >= e.cx - e.rx && wx0 - (extra || 52) <= e.cx + e.rx &&
      wy1 + (extra || 52) >= e.cy - e.ry && wy0 - (extra || 52) <= e.cy + e.ry;

    const lPonds = [];
    for (let i = 0; i < PONDS.length; i++) {
      if (ovEll(PONDS[i], 60)) lPonds.push(PONDS[i]);
    }
    const lCobbles = [];
    const lMatCobbles = [];
    for (let i = 0; i < allCobbleYards.length; i++) {
      const cyrd = allCobbleYards[i];
      if (ovEll(cyrd, 58)) {
        lCobbles.push(cyrd);
        if (cyrd.mat) lMatCobbles.push(cyrd);
      }
    }
    const lDecks = [];
    if (WOOD_DECKS) {
      for (let i = 0; i < WOOD_DECKS.length; i++) {
        if (ovEll(WOOD_DECKS[i], 32)) lDecks.push(WOOD_DECKS[i]);
      }
    }
    const lDirtYards = [];
    for (let i = 0; i < allDirtYards.length; i++) {
      if (ovEll(allDirtYards[i], 58)) lDirtYards.push(allDirtYards[i]);
    }
    const allWornPads = this._allWornPads || [];
    const allWornSegs = this._allWornSegs || [];
    const lWornPads = [];
    for (let i = 0; i < allWornPads.length; i++) {
      if (ovEll(allWornPads[i], 28)) lWornPads.push(allWornPads[i]);
    }
    const lWornSegs = [];
    for (let i = 0; i < allWornSegs.length; i++) {
      const s = allWornSegs[i];
      if (s.maxX >= wx0 - 32 && s.minX <= wx1 + 32 && s.maxY >= wy0 - 32 && s.minY <= wy1 + 32) lWornSegs.push(s);
    }
    const wornPadLen = lWornPads.length;
    const wornSegLen = lWornSegs.length;
    const hasWorn = wornPadLen > 0 || wornSegLen > 0;

    const hasDam = ovEll(DAM_POOL, 70);
    const hasFountainMedallion =
      wx1 >= FOUNTAIN_CX - 100 && wx0 <= FOUNTAIN_CX + 100 &&
      wy1 >= FOUNTAIN_CY - 44 && wy0 <= FOUNTAIN_CY + 44;
    const hasSouthThreshold =
      wx1 >= SOUTH_THRESH_CX - 36 && wx0 <= SOUTH_THRESH_CX + 36 &&
      wy1 >= SOUTH_THRESH_CY - 8 && wy0 <= SOUTH_THRESH_CY + 8;
    const hasCarrot =
      wx1 + HALO >= CARROT_PATCH.x0 && wx0 - HALO <= CARROT_PATCH.x1 &&
      wy1 + HALO >= CARROT_PATCH.y0 && wy0 - HALO <= CARROT_PATCH.y1;

    const pndLen = lPonds.length;
    const cobLen = lCobbles.length;
    const matCobLen = lMatCobbles.length;
    const deckLen = lDecks.length;
    const cobSegLen = lCobbleSegs.length;
    const dyLen = lDirtYards.length;
    const hasRivers = lRivers.length > 0 || hasDam || pndLen > 0;
    const hasRails = lRails.length > 0;
    const hasCobbles = cobLen > 0 || cobSegLen > 0;
    const hasRoads = lRoads.length > 0 || dyLen > 0;
    const hasBridges = lBridges.length > 0;
    const needWobble = hasRivers || hasCobbles || hasRoads || hasCarrot;
    const needEdge = hasCobbles || hasRoads || hasRivers;

    // 2. Sample world-aligned coarse (4px-step) organic noise & biome grids!
    //    wx0 - HALO = cx*256 - 28 is always a multiple of 4 => 100% identical samples across chunk seams!
    //    Non-cobble chunks only need a 2px halo (skipping outer 26px halo ring => ~30% faster!)
    const cWob = this._coarseWobble;
    const cPatch = this._coarsePatch;
    const cEdge = this._coarseEdge;
    const cBiome = this._coarseBiome;
    const g4Start = hasCobbles ? 0 : ((HALO - 8) >> 2);
    const g4End = hasCobbles ? CS4 : (((HALO + CHUNK_SIZE + 8) >> 2) + 1);
    for (let gy4 = g4Start; gy4 < g4End; gy4++) {
      const wy = wy0 - HALO + gy4 * 4;
      const row4 = gy4 * CS4;
      for (let gx4 = g4Start; gx4 < g4End; gx4++) {
        const wx = wx0 - HALO + gx4 * 4;
        const i4 = row4 + gx4;
        if (needWobble) {
          cWob[i4] =
            (smoothNoise(wx, wy, 24, 101) - 0.5) * 18 +
            (smoothNoise(wx, wy, 8, 202) - 0.5) * 6;
        }
        cPatch[i4] = smoothNoise(wx, wy, 44, 67);
        if (needEdge) {
          cEdge[i4] = smoothNoise(wx, wy, 14, 419);
        }
        cBiome[i4] = getBiomeCode(wx, wy);
      }
    }

    // 3. Classify grid (full 312×312 halo on cobble chunks; compact 272×272 on non-cobble chunks!)
    const grid = this._haloBuf;
    const rLen = lRivers.length;
    const rlLen = lRails.length;
    const rdLen = lRoads.length;
    const brLen = lBridges.length;
    let cobbleCount = 0;
    const lStart = hasCobbles ? 0 : (HALO - 8);
    const lEnd = hasCobbles ? HS : (HALO + CHUNK_SIZE + 8);

    for (let ly = lStart; ly < lEnd; ly++) {
      const wy = wy0 + ly - HALO;
      const rowOff = ly * HS;
      const iy4 = ly >> 2;
      const fy4 = (ly & 3) * 0.25;
      const r4a = iy4 * CS4;
      const r4b = (iy4 + 1) * CS4;

      for (let lx = lStart; lx < lEnd; lx++) {
        const wx = wx0 + lx - HALO;
        const ix4 = lx >> 2;
        const fx4 = (lx & 3) * 0.25;
        const ix4b = ix4 + 1;

        let code = cBiome[r4a + ix4];

        // A. Railway trestle bridge deck (non-sprite bridges) & Earth bridgeheads for sprite bridges!
        let bridgeHandled = false;
        if (hasBridges) {
          for (let i = 0; i < brLen; i++) {
            const b = lBridges[i];
            if (!b.spriteKey && pointInBridge(wx, wy, b, 0)) {
              code = T_BRIDGE;
              bridgeHandled = true;
              break;
            }
          }
        }
        if (bridgeHandled) { grid[rowOff + lx] = code; continue; }

        // Interpolated organic scalloped wobble (only when needed!)
        let wobble = 0;
        if (needWobble) {
          const w00 = cWob[r4a + ix4], w10 = cWob[r4a + ix4b];
          const w01 = cWob[r4b + ix4], w11 = cWob[r4b + ix4b];
          wobble = (w00 + (w10 - w00) * fx4) * (1 - fy4) + (w01 + (w11 - w01) * fx4) * fy4;
        }

        // B. Waterways (Rivers, Dam Pool & Woodland Duck Ponds!)
        if (hasRivers) {
          let isAbutment = false;
          if (hasBridges) {
            for (let i = 0; i < brLen; i++) {
              const b = lBridges[i];
              if (!b.spriteKey) continue;
              const sp = this.getSprite(b.spriteKey);
              const endOff = sp ? Math.floor(sp.canvas.width * 0.5) - 6 : 56;
              const dy = wy - b.y;
              if (Math.abs(dy) < 28) {
                const dxL = wx - (b.x - endOff - 14);
                const dxR = wx - (b.x + endOff + 14);
                if ((dxL * dxL + dy * dy < 720) || (dxR * dxR + dy * dy < 720)) {
                  isAbutment = true;
                  break;
                }
              }
            }
          }
          if (!isAbutment) {
            let waterDist = 9999;
            if (hasDam) {
              const dx = (wx - DAM_POOL.cx) / DAM_POOL.rx;
              const dy = (wy - DAM_POOL.cy) / DAM_POOL.ry;
              const d2 = dx * dx + dy * dy;
              if (d2 < 1.56) waterDist = (Math.sqrt(d2) - 1.0) * 110;
            }
            for (let i = 0; i < pndLen; i++) {
              const p = lPonds[i];
              if (wx < p.minX || wx > p.maxX || wy < p.minY || wy > p.maxY) continue;
              const dx = (wx - p.cx) / p.rx;
              const dy = (wy - p.cy) / p.ry;
              const d2 = dx * dx + dy * dy;
              if (d2 < 1.64) {
                const d = (Math.sqrt(d2) - 1.0) * (p.rx < p.ry ? p.rx : p.ry);
                if (d < waterDist) waterDist = d;
              }
            }
            for (let i = 0; i < rLen; i++) {
              const s = lRivers[i];
              if (wx < s.minX || wx > s.maxX || wy < s.minY || wy > s.maxY) continue;
              const d2 = distSegSq(wx, wy, s.x1, s.y1, s.x2, s.y2);
              const maxR = s.halfW + 24;
              if (d2 < maxR * maxR) {
                const d = Math.sqrt(d2) - s.halfW;
                if (d < waterDist) waterDist = d;
              }
            }
            const wd = waterDist + wobble * 0.55;
            if (wd < 0) { grid[rowOff + lx] = T_WATER; continue; }
            if (wd < 10.5) { grid[rowOff + lx] = T_BANK; continue; }
          }
        }

        // C. Friendship Express Railway
        if (hasRails) {
          let onRail = false;
          for (let i = 0; i < rlLen; i++) {
            const s = lRails[i];
            if (wx < s.minX || wx > s.maxX || wy < s.minY || wy > s.maxY) continue;
            if (distSegSq(wx, wy, s.x1, s.y1, s.x2, s.y2) <= 361) { onRail = true; break; }
          }
          if (onRail) { grid[rowOff + lx] = T_RAIL; continue; }
        }

        // D. Town Square, Signature Cobblestone Patios & Cobblestone Doorway Walkways!
        if (hasCobbles) {
          let onCob = false;
          for (let i = 0; i < cobLen; i++) {
            const e = lCobbles[i];
            if (wx < e.minX || wx > e.maxX || wy < e.minY || wy > e.maxY) continue;
            const dx = (wx - e.cx) / e.rx;
            const dy = (wy - e.cy) / e.ry;
            const d2 = dx * dx + dy * dy;
            if (d2 < 1.22 && Math.sqrt(d2) + wobble * e.wobMul < 1.0) { onCob = true; break; }
          }
          if (!onCob && cobSegLen > 0) {
            for (let i = 0; i < cobSegLen; i++) {
              const s = lCobbleSegs[i];
              if (wx < s.minX || wx > s.maxX || wy < s.minY || wy > s.maxY) continue;
              const d2 = distSegSq(wx, wy, s.x1, s.y1, s.x2, s.y2);
              const maxR = s.halfW + 20;
              if (d2 < maxR * maxR && Math.sqrt(d2) - s.halfW + wobble * 0.42 < 0) { onCob = true; break; }
            }
          }
          if (onCob) { grid[rowOff + lx] = T_COBBLE; cobbleCount++; continue; }
        }

        // E. Packed-Dirt Ponyville Roads & Farm/School Courtyards (evaluated BEFORE Carrot Field so field curves around roads!)
        let roadEdge = 9999;
        if (hasRoads) {
          let onRoad = false;
          for (let i = 0; i < dyLen; i++) {
            const e = lDirtYards[i];
            if (wx < e.minX || wx > e.maxX || wy < e.minY || wy > e.maxY) continue;
            const dx = (wx - e.cx) / e.rx;
            const dy = (wy - e.cy) / e.ry;
            const d2 = dx * dx + dy * dy;
            if (d2 < 1.24 && Math.sqrt(d2) + wobble * e.wobMul < 1.0) { onRoad = true; break; }
          }
          if (!onRoad) {
            let minRoad = 9999;
            for (let i = 0; i < rdLen; i++) {
              const s = lRoads[i];
              if (wx < s.minX || wx > s.maxX || wy < s.minY || wy > s.maxY) continue;
              const d2 = distSegSq(wx, wy, s.x1, s.y1, s.x2, s.y2);
              const maxR = s.halfW + 36;
              if (d2 < maxR * maxR) {
                const d = Math.sqrt(d2) - s.halfW;
                if (d < minRoad) minRoad = d;
              }
            }
            roadEdge = minRoad + wobble * 0.72 + (cPatch[r4a + ix4] - 0.5) * 7;
            if (roadEdge < 0) onRoad = true;
          }
          if (onRoad) { grid[rowOff + lx] = T_ROAD; continue; }
        }

        // F. Sweet Apple Acres Organic Road-Aware Tilled Carrot Patch (curved scalloped plot yielding to nearby roads!)
        if (hasCarrot && wx >= CARROT_PATCH.x0 && wx <= CARROT_PATCH.x1 &&
            wy >= CARROT_PATCH.y0 && wy <= CARROT_PATCH.y1 && roadEdge >= 18) {
          if (carrotFieldSDF(wx, wy, wobble, cPatch[r4a + ix4]) < 0) {
            grid[rowOff + lx] = T_CARROT;
            continue;
          }
        }

        grid[rowOff + lx] = code;
      }
    }

    // 3B. Precompute 2-Stage Brick-Aware O(N) Chamfer Distance Fields ONLY for chunks containing cobblestone!
    //     Stage 1: raw terrain chamfer -> precompute compact ~1,200-brick survival table (zero sliced half-bricks!).
    //     Stage 2: effective visual-stone chamfer -> EXACT pixel distance to ACTUAL stepped grass, sand & stone
    //     along ALL 360° of every plaza & patio (zero bare patches, zero chunk seams, ~2x faster pixel loop!).
    const hasActualCobbles = cobbleCount > 0;
    const distG = this._distGrass;
    const distR = this._distRoad;
    const distC = this._distCobble;
    const brickTbl = this._brickTbl;
    const cobbles = hasActualCobbles ? makeCobbleCourses(wx0 - HALO, wy0 - HALO, HS) : null;

    if (hasActualCobbles) {
      const MAX_D = 85; // 17.0px in (5, 7) chamfer units
      for (let i = 0, n = HS * HS; i < n; i++) {
        const tc = grid[i];
        distG[i] = tc <= 3 ? 0 : MAX_D;
        distR[i] = tc === T_ROAD ? 0 : MAX_D;
        distC[i] = tc === T_COBBLE ? 0 : MAX_D;
      }
      chamfer57(distG, HS);
      chamfer57(distR, HS);
      chamfer57(distC, HS);

      // Test whole slabs once before drawing the stepped stone silhouette.
      for (let row = 0; row < cobbles.rowCount; row++) {
        const bRow = row + cobbles.row0;
        const rowOffB = row * cobbles.columns;
        const bcy = bRow * 8 + 4;
        const bgy = bcy - wy0 + HALO;
        for (let col = 0; col < cobbles.columns; col++) {
          const bCol = col + cobbles.col0;
          const tile = rowOffB + col;
          const bcx = cobbles.left[tile] + (cobbles.width[tile] >> 1);
          const bgx = bcx - wx0 + HALO;
          let k = 0;
          if (bgx >= 2 && bgx < HS - 2 && bgy >= 2 && bgy < HS - 2) {
            const bIdx = bgy * HS + bgx;
            const bc = grid[bIdx];
            if (bc <= T_COBBLE) {
              if (bc === T_COBBLE) {
                const bDG = distG[bIdx];
                const bDR = distR[bIdx];
                const bMin = bDG < bDR ? bDG : bDR;
                if (bMin >= 34) {
                  k = 1;
                } else {
                  const h2 = hash2(bCol, bRow, 137);
                  const bw = cEdge[(bgy >> 2) * CS4 + (bgx >> 2)];
                  if (bDR < bDG) {
                    // Road-facing outer cobble courses step organically in & out into windblown sand!
                    k = (bDR >= 32 || (h2 * 0.56 + bw * 0.44) > (32 - bDR) * 0.025) ? 1 : 0;
                  } else {
                    // Grass-facing outer cobble courses step organically into scalloped turf!
                    k = (bDG >= 28 || (h2 * 0.58 + bw * 0.42) > (28 - bDG) * 0.024) ? 1 : 0;
                  }
                }
              } else {
                const bDC = distC[bIdx];
                if (bc === T_ROAD && bDC <= 22) {
                  const h2 = hash2(bCol, bRow, 137);
                  const bw = cEdge[(bgy >> 2) * CS4 + (bgx >> 2)];
                  k = (h2 * 0.64 + bw * 0.36) > (0.57 + bDC * 0.012) ? 1 : 0;
                } else if (bc <= 3 && bDC <= 18) {
                  const h2 = hash2(bCol, bRow, 137);
                  const bw = cEdge[(bgy >> 2) * CS4 + (bgx >> 2)];
                  k = (h2 * 0.68 + bw * 0.32) > (0.61 + bDC * 0.014) ? 1 : 0;
                }
              }
            }
          }
          brickTbl[tile] = k;
        }
      }

      // Stage 2: Build TRUE visual stone/grass/road chamfer fields from the stepped brick silhouette!
      //   After this pass: distC[i]===0 => visual stone/interior mortar; distG[i]===0 => visual grass;
      //   distR[i]===0 => visual road. Every exposed stone edge on ALL 360° sits at exact distance 1px!
      for (let ly = 0; ly < HS; ly++) {
        const wy = wy0 + ly - HALO;
        const rowOff = ly * HS;
        const rowIdx = Math.floor(wy / 8);
        const sy = wy - rowIdx * 8;
        const course = (rowIdx - cobbles.row0) * HS;

        for (let lx = 0; lx < HS; lx++) {
          const i = rowOff + lx;
          const tc = grid[i];
          const rawC = distC[i];
          if (tc <= T_COBBLE && rawC <= 34) {
            const rawG = distG[i];
            const rawR = distR[i];
            const wx = wx0 + lx - HALO;
            const tile = cobbles.tileAt[course + lx];
            const sx = wx - cobbles.left[tile];
            const kept = brickTbl[tile];
            let visStone = 0;

            if (sy === 0) {
              if (kept) {
                const upTile = cobbles.tileAt[course - HS + lx];
                if (brickTbl[upTile] || (wx === cobbles.left[upTile] && brickTbl[upTile - 1])) {
                  visStone = 1;
                }
              }
            } else if (sx === 0) {
              if (kept && brickTbl[tile - 1]) visStone = 1;
            } else if (kept) {
              if ((sx === 1 || sx === cobbles.width[tile] - 1) && (sy === 1 || sy === 7) && (rawG < 38 || rawR < 38)) {
                const sideOpen = !brickTbl[sx === 1 ? tile - 1 : tile + 1];
                const vTile = cobbles.tileAt[course + (sy === 1 ? -HS : HS) + lx];
                const vOpen = !brickTbl[vTile];
                visStone = (sideOpen || vOpen) ? 0 : 1;
              } else {
                visStone = 1;
              }
            }

            if (visStone) {
              distC[i] = 0; distG[i] = MAX_D; distR[i] = MAX_D;
            } else {
              const isRoadVis = tc === T_ROAD || (tc === T_COBBLE && rawR < rawG);
              distC[i] = MAX_D;
              distG[i] = isRoadVis ? MAX_D : 0;
              distR[i] = isRoadVis ? 0 : MAX_D;
            }
          } else {
            distG[i] = tc <= 3 ? 0 : MAX_D;
            distR[i] = tc === T_ROAD ? 0 : MAX_D;
            distC[i] = tc === T_COBBLE ? 0 : MAX_D;
          }
        }
      }
      chamfer57(distG, HS);
      chamfer57(distR, HS);
      chamfer57(distC, HS);
    }

    // 4. Render exact 1:1 logical pixels into 256×256 ImageData (zero mixels, organic Pony Town edges!)
    const { c, ctx } = makeCanvas(CHUNK_SIZE, CHUNK_SIZE);
    const img = ctx.createImageData(CHUNK_SIZE, CHUNK_SIZE);
    const data = img.data;
    const P = this.pal;
    const season = this.season;
    const isWinter = season === 'winter';
    const isSpring = season === 'spring';
    const isAutumn = season === 'autumn';
    let idx = 0;

    const biomeBase = (bCode, patch, wx, wy) => {
      if (bCode === T_MEADOW) {
        if (isWinter && hash2(wx, wy, 19) > 0.968) return P.meadowHi;
        return patch > 0.62 ? P.meadow1 : (patch < 0.36 ? P.meadow3 : P.meadow2);
      }
      if (bCode === T_ORCHARD) return patch > 0.60 ? P.orchard1 : (patch < 0.38 ? P.orchard3 : P.orchard2);
      if (bCode === T_WHITETAIL) return patch > 0.60 ? P.whitetail1 : (patch < 0.38 ? P.whitetail3 : P.whitetail2);
      return patch > 0.62 ? P.everfree1 : (patch < 0.35 ? P.everfree3 : P.everfree2);
    };

    const getCobbleMat = (wx, wy) => {
      for (let i = 0; i < matCobLen; i++) {
        const e = lMatCobbles[i];
        if (wx < e.minX || wx > e.maxX || wy < e.minY || wy > e.maxY) continue;
        const dx = (wx - e.cx) / e.rx;
        const dy = (wy - e.cy) / e.ry;
        if (dx * dx + dy * dy < 1.28) return e.mat;
      }
      return 'default';
    };

    const renderMatCobble = (mat, wx, wy, dG, dR) => {
      if (mat === 'boutique') {
        if (dG <= 10 || dR <= 10) {
          if (((wx + wy) & 7) === 0) return P.boutiqueMortar;
          return (dG <= 5 || dR <= 5) ? P.boutiqueCurb : P.boutiqueHi;
        }
        // Subtle 2.6:1 perspective-matched oval royal marble border centering Carousel Boutique's court!
        const bdx = wx - CAROUSEL_INLAY_CX;
        const bdy = (wy - CAROUSEL_INLAY_CY) * 2.6;
        const br = Math.hypot(bdx, bdy);
        if (br >= 48 && br <= 56) {
          if (br < 49.4 || br > 54.6) return P.boutiqueMortar;
          const bAng = Math.floor(((Math.atan2(bdy, bdx) + Math.PI) / (Math.PI * 2)) * 20);
          return (bAng & 1) === 0 ? P.boutiqueHi : P.boutique3;
        }
        const uRaw = wx + wy;
        const vRaw = wx - wy + 9000;
        const uCell = Math.floor(uRaw / 10);
        const vCell = Math.floor(vRaw / 10);
        const uMod = ((uRaw % 10) + 10) % 10;
        const vMod = ((vRaw % 10) + 10) % 10;
        if (uMod === 0 || vMod === 0) return P.boutiqueMortar;
        const chk = (uCell + vCell) & 1;
        const th = hash2(uCell, vCell, 409);
        if (uMod === 1 && vMod > 1 && vMod < 9 && chk === 0) return P.boutiqueHi;
        if (chk === 0) return th > 0.72 ? P.boutiqueHi : P.boutique1;
        return th < 0.32 ? P.boutique3 : P.boutique2;
      }
      if (mat === 'bakery') {
        if (dG <= 10 || dR <= 10) {
          if (((wx + wy) & 7) === 0) return P.bakeryMortar;
          return (dG <= 5 || dR <= 5) ? P.bakeryCurb : P.bakery3;
        }
        // Welcoming 2.6:1 perspective-matched warm cream & bisque oval inlay centering Sugarcube's patio!
        const sdx = wx - SUGARCUBE_INLAY_CX;
        const sdy = (wy - SUGARCUBE_INLAY_CY) * 2.6;
        const sr = Math.hypot(sdx, sdy);
        if (sr >= 54 && sr <= 63) {
          if (sr < 55.4 || sr > 61.6) return P.bakeryMortar;
          const sAng = Math.floor(((Math.atan2(sdy, sdx) + Math.PI) / (Math.PI * 2)) * 24);
          return (sAng & 1) === 0 ? P.bakeryHi : P.bakery1;
        }
        if (Math.abs(sdx) + Math.abs(sdy) <= 18) {
          const md = Math.abs(sdx) + Math.abs(sdy);
          if (md >= 16.5) return P.bakeryMortar;
          return md <= 8 ? P.bakeryHi : P.bakery1;
        }
        const bx = ((wx % 16) + 16) % 16;
        const by = ((wy % 16) + 16) % 16;
        const isHoriz = (((bx >> 3) + (by >> 3)) & 1) === 0;
        if (isHoriz) {
          const lx = bx & 7, ly = by & 3;
          if (lx === 0 || ly === 0) return P.bakeryMortar;
          const th = hash2(Math.floor(wx / 8), Math.floor(wy / 4), 433);
          if (ly === 1 && th > 0.45) return P.bakeryHi;
          return th > 0.65 ? P.bakery1 : (th < 0.30 ? P.bakery3 : P.bakery2);
        }
        const lx = bx & 3, ly = by & 7;
        if (lx === 0 || ly === 0) return P.bakeryMortar;
        const th = hash2(Math.floor(wx / 4), Math.floor(wy / 8), 439);
        if ((ly === 1 || lx === 1) && th > 0.55) return P.bakeryHi;
        return th > 0.55 ? P.bakery2 : (th < 0.25 ? P.bakery1 : P.bakery3);
      }
      // 'ruins': Ancient 16×12 weathered dark-slate flagstones with organic cracks & emerald moss pockets!
      const fRow = Math.floor(wy / 12);
      const fy = ((wy % 12) + 12) % 12;
      const sxRaw = wx + ((fRow & 1) ? 8 : 0);
      const fCol = Math.floor(sxRaw / 16);
      const fx = ((sxRaw % 16) + 16) % 16;
      const fh = hash2(fCol, fRow, 743);
      const fCorner = (fx === 1 || fx === 15) && (fy === 1 || fy === 11);
      if (fx === 0 || fy === 0 || fCorner) {
        const mN = hash2(wx >> 1, wy >> 1, 751);
        const mossBias = fCorner ? 0.26 : (dG < 38 ? 0.28 : 0.08);
        return (mN + mossBias > (isWinter ? 0.78 : 0.50)) ? P.ruinsMoss : P.ruinsMortar;
      }
      if ((fx <= 2 || fx >= 14 || fy <= 2 || fy >= 10) && hash2(wx >> 1, wy >> 1, 769) > (dG < 30 ? 0.54 : 0.78)) {
        return P.ruinsMoss;
      }
      if (fh > 0.54) {
        const cx0 = 4 + Math.floor(hash2(fCol, fRow, 757) * 7);
        const cy0 = 3 + Math.floor(hash2(fCol, fRow, 761) * 4);
        if ((fy === cy0 && fx >= cx0 && fx <= cx0 + 2) ||
            (fy === cy0 + 1 && (fx === cx0 + 2 || fx === cx0 + 3)) ||
            (fy === cy0 + 2 && fx === cx0 + 3)) {
          return (fh > 0.78 && !isWinter) ? P.ruinsMoss : P.ruinsMortar;
        }
      }
      if (fy === 1 && fh > 0.35) return P.ruinsHi;
      if (fy === 11) return P.ruins3;
      return fh > 0.68 ? P.ruins1 : (fh < 0.32 ? P.ruins3 : P.ruins2);
    };

    const renderFountainMedallion = (wx, wy) => {
      const dx = wx - FOUNTAIN_CX;
      const dy = (wy - FOUNTAIN_CY) * 2.6;
      const r = Math.hypot(dx, dy);
      if (r < 48 || r > 94) return null;
      const angNorm = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2); // 0..1
      // Outer soft cream-limestone inlaid ring (r: 82..94, flush low-contrast mortar!)
      if (r >= 82 && r <= 94) {
        if (r < 83.4 || r > 92.6) return P.cobbleMortar;
        const seg = angNorm * 24;
        if ((seg - Math.floor(seg)) < 0.08) return P.cobbleMortar;
        return (Math.floor(seg) & 1) === 0 ? P.cobbleWarmHi : P.cobbleWarmMid;
      }
      // Mid fan-coursed promenade ring blending softly into plaza cobble (r: 56..82)
      if (r >= 56 && r < 82) {
        const ringBand = r < 69 ? 0 : 1;
        if (Math.abs(r - 69) < 1.1) return P.cobbleMortar;
        const spokeCount = ringBand === 0 ? 16 : 24;
        const seg = angNorm * spokeCount + ringBand * 0.5;
        if ((seg - Math.floor(seg)) < 0.06) return P.cobbleMortar;
        const alt = (Math.floor(seg) + ringBand) & 1;
        return alt === 0 ? P.cobbleHi : P.cobble1;
      }
      // Inner soft stone apron hugging the fountain foundation skirt (r: 48..56)
      if (r > 54.8 || r < 49.2) return P.cobbleMortar;
      const seg = angNorm * 16;
      if ((seg - Math.floor(seg)) < 0.08) return P.cobbleMortar;
      return (Math.floor(seg) & 1) === 0 ? P.cobbleWarmHi : P.cobbleWarmMid;
    };

    const renderSouthThreshold = (wx, wy) => {
      const dx = wx - SOUTH_THRESH_CX;
      const dy = wy - SOUTH_THRESH_CY;
      if (dx < -33 || dx > 33 || dy < -6 || dy > 6) return null;
      // Completely flat, flush-laid 2-course warm limestone plaza threshold strip!
      if (dy === -6 || dy === 0 || dy === 6 || dx === -33 || dx === 33) return P.cobbleMortar;
      const row = dy > 0 ? 1 : 0;
      const localX = dx + 33 + row * 5;
      if ((localX % 11) === 0) return P.cobbleMortar;
      const blk = Math.floor(localX / 11);
      if (dy === -5 || dy === 1) return P.cobbleWarmHi;
      return ((blk + row) & 1) === 0 ? P.cobbleWarmHi : P.cobbleWarmMid;
    };

    const pointInWoodDeck = (wx, wy) => {
      for (let i = 0; i < deckLen; i++) {
        const d = lDecks[i];
        if (wx < d.minX || wx > d.maxX || wy < d.minY || wy > d.maxY) continue;
        const dx = (wx - d.cx) / d.rx;
        const dy = (wy - d.cy) / d.ry;
        if (dx * dx + dy * dy <= 1.0) return true;
      }
      return false;
    };

    for (let py = 0; py < CHUNK_SIZE; py++) {
      const gy = py + HALO;
      const wy = wy0 + py;
      const row = gy * HS;
      const rowUp1 = (gy - 1) * HS;
      const rowUp2 = (gy - 2) * HS;
      const rowDn1 = (gy + 1) * HS;
      const rowDn2 = (gy + 2) * HS;
      const iy4 = gy >> 2;
      const fy4 = (gy & 3) * 0.25;
      const r4a = iy4 * CS4;
      const r4b = (iy4 + 1) * CS4;

      const rowIdx = wy >> 3;
      const sy = wy & 7;
      const course = cobbles ? (rowIdx - cobbles.row0) * HS : 0;
      const courseStart = cobbles ? (rowIdx - cobbles.row0) * cobbles.columns : 0;

      for (let px = 0; px < CHUNK_SIZE; px++) {
        const gx = px + HALO;
        const wx = wx0 + px;
        const gIdx = row + gx;
        const code = grid[gIdx];
        const ix4 = gx >> 2;
        const fx4 = (gx & 3) * 0.25;
        const ix4b = ix4 + 1;

        // Smooth bilinear 1:1 patch noise (eliminates 4×4 chunky mixel steps in grass & road!)
        const p00 = cPatch[r4a + ix4], p10 = cPatch[r4a + ix4b];
        const p01 = cPatch[r4b + ix4], p11 = cPatch[r4b + ix4b];
        const patch = (p00 + (p10 - p00) * fx4) * (1 - fy4) + (p01 + (p11 - p01) * fx4) * fy4;
        let rgb;

        // Fast path for deep interior cobblestone (far from any visual grass or road edge!)
        if (hasActualCobbles && distC[gIdx] === 0 && distG[gIdx] >= 75 && distR[gIdx] >= 75) {
          const mat = matCobLen > 0 ? getCobbleMat(wx, wy) : 'default';
          if (mat !== 'default') {
            rgb = renderMatCobble(mat, wx, wy, 85, 85);
          } else {
            const medRgb = (hasFountainMedallion ? renderFountainMedallion(wx, wy) : null) ||
              (hasSouthThreshold ? renderSouthThreshold(wx, wy) : null);
            if (medRgb) {
              rgb = medRgb;
            } else {
              const tile = cobbles.tileAt[course + gx];
              const colIdx = tile - courseStart + cobbles.col0;
              const sx = wx - cobbles.left[tile];
              const corner = (sx === 1 || sx === cobbles.width[tile] - 1) && (sy === 1 || sy === 7);
              const tileH = hash2(colIdx, rowIdx, 33);
              if (sx === 0 || sy === 0 || corner) {
                rgb = (!isWinter && tileH > 0.95 && ((wx + wy) & 3) === 0) ? P.cobbleMoss : P.cobbleMortar;
              } else if (sy === 1 && tileH > 0.40) {
                rgb = tileH < 0.25 ? P.cobble1 : P.cobbleHi;
              } else {
                rgb = tileH > 0.66 ? P.cobble1 : (tileH < 0.32 ? P.cobble3 : P.cobble2);
              }
            }
          }

        // Organic Cobblestone <-> Grass & Cobblestone <-> Road Perimeter Zone!
        } else if (hasActualCobbles && (code === T_COBBLE || (code <= T_ROAD && distC[gIdx] <= 24))) {
          const dG = distG[gIdx];
          const dR = distR[gIdx];
          const dC = distC[gIdx];
          const e00 = cEdge[r4a + ix4], e10 = cEdge[r4a + ix4b];
          const e01 = cEdge[r4b + ix4], e11 = cEdge[r4b + ix4b];
          const edgeN = (e00 + (e10 - e00) * fx4) * (1 - fy4) + (e01 + (e11 - e01) * fx4) * fy4;
          const bCode = code <= 3 ? code : cBiome[r4a + ix4];

          if (dC === 0) {
            const mat = matCobLen > 0 ? getCobbleMat(wx, wy) : 'default';
            if (mat === 'boutique' || mat === 'bakery') {
              // Signature paved courtyard with crisp 2px carved curb border!
              rgb = renderMatCobble(mat, wx, wy, dG, dR);
            } else if (mat === 'ruins') {
              // Ancient mossy flagstones with organic forest turf encroaching along outer edge!
              let covered = false;
              if (dG < 22 && dG <= dR + 6) {
                const clumpH = hash2(wx >> 2, wy >> 3, 541);
                const ovG = 3.2 + edgeN * 7.2 + clumpH * 3.8;
                if (dG < ovG) {
                  covered = true;
                  const depth = (ovG - dG) * 0.2;
                  rgb = depth < 0.9 ? P.everfree1 : (depth < 1.9 ? P.everfree2 : P.everfree3);
                }
              }
              if (!covered) rgb = renderMatCobble('ruins', wx, wy, dG, dR);
            } else {
            const threshRgb = hasSouthThreshold ? renderSouthThreshold(wx, wy) : null;
            if (threshRgb) {
              rgb = threshRgb;
            } else {
            // Visual stone or interior mortar between intact bricks!
            const tile = cobbles.tileAt[course + gx];
            const colIdx = tile - courseStart + cobbles.col0;
            const sx = wx - cobbles.left[tile];
            const sw = cobbles.width[tile];
            const corner = (sx === 1 || sx === sw - 1) && (sy === 1 || sy === 7);
            const tileH = hash2(colIdx, rowIdx, 33);

            if (sx === 0 || sy === 0 || corner) {
              // Mortar seams between intact bricks: organic moss pockets near corners/T-junctions, or windblown road sand!
              if (dG < 74 && dG <= dR + 6) {
                const mossFrac = 1 - dG / 74;
                const cornerBias = sy === 0 ? ((sx <= 3 || sx >= sw - 3) ? 0.24 : -0.14) : 0.14;
                const clumpM = hash2(wx >> 1, wy, 259);
                const pocket = edgeN * 0.45 + tileH * 0.25 + clumpM * 0.30 + cornerBias;
                if (pocket + mossFrac * 0.72 > 0.98) {
                  const sprig = (dG < 34) && ((sx <= 1 && sy === 0) || (sx === 0 && sy <= 1)) && hash2(wx, wy, 251) > 0.44;
                  if (sprig) rgb = P.grassOverTip;
                  else rgb = (dG < 32 && clumpM > 0.52) ? P.mossMid : P.mossDark;
                } else {
                  rgb = P.cobbleMortar;
                }
              } else if (dR < 68 && dR < dG + 4) {
                const sandFrac = 1 - dR / 68;
                const clumpS = hash2(wx >> 1, wy, 269);
                const pocket = edgeN * 0.48 + tileH * 0.27 + clumpS * 0.25;
                if (dR < 24 || (pocket + sandFrac * 0.72 > 0.88)) {
                  rgb = (dR < 26 && clumpS > 0.46) ? P.sandDustMid : P.sandDustMortar;
                } else {
                  rgb = P.cobbleMortar;
                }
              } else {
                rgb = (!isWinter && tileH > 0.95 && ((wx + wy) & 3) === 0) ? P.cobbleMoss : P.cobbleMortar;
              }
            } else {
              // Solid intact cobble face!
              let covered = false;

              // 1. Overhanging Scalloped Grass Blades / Winter Snowdrifts draping over outer cobble rims!
              if (dG < 26 && dG <= dR + 6) {
                const clumpId = wx >> 2;
                const inClump = wx & 3;
                const clumpH = hash2(clumpId, wy >> 3, 541);
                const blade = (inClump === 1 || inClump === 2)
                  ? (3.2 + clumpH * 4.5)
                  : (clumpH * 2.2);
                // Keep isolated jutting stepping stones nicely rounded & readable (don't squeeze from both sides!)
                const narrowProtrusion = distG[row + gx - 4] === 0 && distG[row + gx + 4] === 0;
                const rimBonus = (sx <= 2 || sx >= sw - 2 || sy === 1 || sy === 7) ? (narrowProtrusion ? 0.6 : 2.0) : 0;
                const ovG = (narrowProtrusion ? 2.8 : 4.5) + edgeN * (narrowProtrusion ? 6.0 : 9.8) + blade + rimBonus;
                if (dG < ovG) {
                  covered = true;
                  const gSouth = distG[rowDn2 + gx] < distG[rowUp2 + gx];
                  const depth = (ovG - dG) * 0.2;
                  if (bCode === T_EVERFREE) {
                    rgb = depth < 0.9 ? P.everfree1 : (depth < 1.9 ? P.everfree2 : P.everfree3);
                  } else if (depth < 0.95) {
                    rgb = gSouth
                      ? (inClump === 1 && clumpH > 0.42 ? P.grassOverBright : P.grassOverTip)
                      : P.grassOverShadow;
                  } else if (depth < 2.0) {
                    rgb = (inClump === 2 && clumpH > 0.52) ? P.grassOverTip : P.grassOverMid;
                  } else {
                    rgb = biomeBase(bCode, patch, wx, wy);
                  }
                }
              }

              // 2. Windblown Road Sand drifting smoothly over outer cobbles & corners near dirt paths!
              if (!covered && dR < 34 && dR < dG + 4) {
                const narrowProtrusion = distR[row + gx - 4] === 0 && distR[row + gx + 4] === 0;
                const rimBonus = (sx <= 2 || sx >= sw - 2 || sy === 1 || sy === 7) ? (narrowProtrusion ? 2.0 : 5.0) : 0;
                const bayer = (((wx & 1) << 1) | (wy & 1)) * 1.15;
                const ovR = (narrowProtrusion ? 3.5 : 6.8) + edgeN * (narrowProtrusion ? 8.0 : 14.5) + rimBonus - bayer;
                if (dR < ovR) {
                  covered = true;
                  const depth = (ovR - dR) * 0.2;
                  rgb = depth > 1.8 ? (patch > 0.54 ? P.road1 : P.road2)
                    : (depth > 0.8 ? P.sandDustLight : P.sandDustMid);
                }
              }

              // 3. Exposed Intact Cobblestone Face (top-left bevel highlight + weathered bottom edge bevel!)
              if (!covered) {
                const exposedBottom = sy === 7 && (dG < 38 || dR < 38) && !brickTbl[cobbles.tileAt[course + HS + gx]];
                if (exposedBottom) {
                  rgb = P.cobbleShade;
                } else if (sy === 1 && tileH > 0.40) {
                  rgb = tileH < 0.25 ? P.cobble1 : P.cobbleHi;
                } else if (dR < 26 && dR < dG && hash2(wx, wy, 223) > 0.84) {
                  rgb = P.sandDustMid;
                } else {
                  rgb = tileH > 0.66 ? P.cobble1 : (tileH < 0.32 ? P.cobble3 : P.cobble2);
                }
              }
            }
            }
            }

          } else if (dG === 0) {
            // Effective visual grass surrounding the stepped edge pavers (including eroded coves!)
            const stoneAbove = distC[rowUp1 + gx] === 0;
            if (stoneAbove) {
              rgb = bCode === T_EVERFREE ? P.everfreeRim : P.grassOverShadow;
            } else {
              const dn1 = distR[rowDn1 + gx] === 0;
              const up1 = distR[rowUp1 + gx] === 0;
              const lf1 = distR[row + gx - 1] === 0;
              const rt1 = distR[row + gx + 1] === 0;
              if (dn1) {
                rgb = bCode === T_EVERFREE ? P.everfreeRim : (hash2(wx, wy, 71) > 0.74 ? P.meadowEdge : P.meadowRim);
              } else if (up1 || lf1 || rt1) {
                const eh = hash2(wx, wy, 73);
                rgb = bCode === T_EVERFREE ? P.everfree3
                  : (eh < 0.36 ? P.meadowHi : (eh < 0.74 ? P.meadowEdge : biomeBase(bCode, patch, wx, wy)));
              } else {
                rgb = biomeBase(bCode, patch, wx, wy);
              }
            }

          } else {
            // Effective visual dirt road flowing smoothly up to the stepped edge cobbles!
            const stoneAbove = distC[rowUp1 + gx] === 0;
            const gUp = distG[rowUp1 + gx] === 0;
            const gDn = distG[rowDn1 + gx] === 0;
            const gLf = distG[row + gx - 1] === 0;
            const gRt = distG[row + gx + 1] === 0;
            if (stoneAbove) {
              rgb = P.sandShadow;
            } else if (gUp || gDn || gLf || gRt) {
              const gTrig = edgeN * 0.62 + hash2(wx, wy, 193) * 0.38;
              if (gTrig > 0.66) {
                rgb = gUp ? P.grassOverShadow : (gDn ? P.grassOverTip : P.grassOverMid);
              } else if (gUp) {
                rgb = P.roadLip;
              } else {
                rgb = patch > 0.54 ? P.road1 : P.road2;
              }
            } else if (dC <= 14 && hash2(wx, wy, 239) > 0.86) {
              rgb = P.sandDustMid;
            } else {
              rgb = patch > 0.54 ? P.road1 : P.road2;
            }
          }

        } else if (code <= 3) {
          // Grass / Snow Biome with crisp organic Pony Town scalloped edges!
          const dn1 = grid[rowDn1 + gx];
          const dn2 = grid[rowDn2 + gx];
          const up1 = grid[rowUp1 + gx];
          const lf1 = grid[row + gx - 1];
          const rt1 = grid[row + gx + 1];
          const dnEdge = dn1 === T_ROAD || (dn1 >= T_CARROT && dn1 <= T_WATER);
          const nearEdge = dn2 === T_ROAD || (dn2 >= T_CARROT && dn2 <= T_WATER) ||
            lf1 === T_ROAD || (lf1 >= T_CARROT && lf1 <= T_WATER) ||
            rt1 === T_ROAD || (rt1 >= T_CARROT && rt1 <= T_WATER) ||
            up1 === T_ROAD || (up1 >= T_CARROT && up1 <= T_WATER);

          if (dnEdge) {
            if (code === T_EVERFREE) rgb = P.everfreeRim;
            else if (code === T_WHITETAIL) rgb = hash2(wx, wy, 71) > 0.74 ? P.whitetailEdge : P.whitetailRim;
            else if (code === T_ORCHARD) rgb = hash2(wx, wy, 71) > 0.74 ? P.orchardEdge : P.orchardRim;
            else rgb = hash2(wx, wy, 71) > 0.74 ? P.meadowEdge : P.meadowRim;
          } else if (nearEdge) {
            const eh = hash2(wx, wy, 73);
            if (code === T_EVERFREE) rgb = eh < 0.35 ? P.everfree2 : P.everfree3;
            else if (code === T_WHITETAIL) rgb = eh < 0.34 ? P.whitetailHi : (eh < 0.74 ? P.whitetailEdge : biomeBase(code, patch, wx, wy));
            else if (code === T_ORCHARD) rgb = eh < 0.34 ? P.orchardHi : (eh < 0.74 ? P.orchardEdge : biomeBase(code, patch, wx, wy));
            else rgb = eh < 0.36 ? P.meadowHi : (eh < 0.74 ? P.meadowEdge : biomeBase(code, patch, wx, wy));
          } else {
            if (code === T_MEADOW) {
              rgb = (isWinter && hash2(wx, wy, 19) > 0.968) ? P.meadowHi
                : (patch > 0.62 ? P.meadow1 : (patch < 0.36 ? P.meadow3 : P.meadow2));
            } else if (code === T_ORCHARD) {
              rgb = patch > 0.60 ? P.orchard1 : (patch < 0.38 ? P.orchard3 : P.orchard2);
            } else if (code === T_WHITETAIL) {
              rgb = patch > 0.60 ? P.whitetail1 : (patch < 0.38 ? P.whitetail3 : P.whitetail2);
            } else {
              rgb = patch > 0.62 ? P.everfree1 : (patch < 0.35 ? P.everfree3 : P.everfree2);
            }
          }

        } else if (code === T_ROAD) {
          const up1 = grid[rowUp1 + gx];
          const up2 = grid[rowUp2 + gx];
          const dn1 = grid[rowDn1 + gx];
          const lf1 = grid[row + gx - 1];
          const rt1 = grid[row + gx + 1];
          if (up1 <= 3 || dn1 <= 3 || lf1 <= 3 || rt1 <= 3) {
            const e00 = cEdge[r4a + ix4], e10 = cEdge[r4a + ix4b];
            const e01 = cEdge[r4b + ix4], e11 = cEdge[r4b + ix4b];
            const edgeN = (e00 + (e10 - e00) * fx4) * (1 - fy4) + (e01 + (e11 - e01) * fx4) * fy4;
            const adjGrass = up1 <= 3 ? up1 : (dn1 <= 3 ? dn1 : (lf1 <= 3 ? lf1 : rt1));
            const gTrig = edgeN * 0.62 + hash2(wx, wy, 193) * 0.38;
            if (gTrig > 0.66) {
              if (adjGrass === T_EVERFREE) rgb = up1 <= 3 ? P.everfreeRim : P.everfree2;
              else if (adjGrass === T_WHITETAIL) rgb = up1 <= 3 ? P.whitetailRim : (dn1 <= 3 ? P.whitetailHi : P.whitetailEdge);
              else rgb = up1 <= 3 ? P.grassOverShadow : (dn1 <= 3 ? P.grassOverTip : P.grassOverMid);
            } else if (up1 <= 3) {
              rgb = P.roadLip;
            } else if ((lf1 <= 3 || rt1 <= 3) && hash2(wx, wy, 197) > 0.62) {
              rgb = P.roadLip;
            } else {
              rgb = patch > 0.54 ? P.road1 : P.road2;
            }
          } else if (up2 <= 3) {
            rgb = P.road2;
          } else {
            rgb = patch > 0.54 ? P.road1 : P.road2;
          }

        } else if (code === T_CARROT) {
          // Hand-plowed wavy furrows + organic staggered carrot sprouts + peeking orange carrot shoulders!
          if (grid[rowUp1 + gx] <= 3) {
            rgb = P.carrotSoilDeep; // soft cast shadow under overhanging scalloped grass lip!
          } else {
            const furrowWave = Math.sin(wx * 0.042) * 1.9 + Math.sin(wx * 0.017 + 1.3) * 1.4;
            const fy = wy - CARROT_PATCH.y0 + furrowWave;
            const rowIdx = Math.floor(fy / 14);
            const rowY = ((Math.floor(fy) % 14) + 14) % 14;
            // Stagger plant cells organically per furrow so sprouts NEVER line up in rigid columns!
            const colOff = ((rowIdx * 7) % 13) + Math.floor(hash2(rowIdx, 3, 443) * 5);
            const colIdx = Math.floor((wx + colOff) / 14);
            const cellX = (((wx + colOff) % 14) + 14) % 14;
            const pHash = hash2(colIdx, rowIdx, 457);

            let plantRgb = null;
            // ~20% naturally harvested/empty tilled spots; remaining 80% have varied organic carrot plants!
            if (pHash > 0.20) {
              const jx = Math.round((hash2(colIdx, rowIdx, 461) - 0.5) * 4);
              const jy = Math.round((hash2(colIdx, rowIdx, 463) - 0.5) * 3);
              const dx = cellX - (7 + jx);
              const dy = rowY - (6 + jy);

              if (pHash > 0.48 && dy === 1 && dx >= -1 && dx <= 1) {
                // Bright orange carrot shoulder peeking straight out of the rich loamy soil!
                plantRgb = dx === -1 ? P.carrotRootHi : P.carrotRoot;
              } else if (pHash > 0.62 && dy === 2 && dx === 0) {
                plantRgb = P.carrotRoot;
              } else if (pHash < 0.36) {
                // Young delicate 3-pixel V-sprout
                if ((dx === 0 && dy === 0) || (dy === -1 && (dx === -1 || dx === 1))) {
                  plantRgb = dy === -1 ? P.carrotLeafHi : P.carrotLeaf;
                }
              } else if (pHash < 0.70) {
                // Medium organic feathery carrot crown
                if (dy === 0 && dx >= -1 && dx <= 1) plantRgb = dx === 0 ? P.carrotLeafDark : P.carrotLeaf;
                else if (dy === -1 && (dx === -2 || dx === 0 || dx === 1)) plantRgb = P.carrotLeaf;
                else if (dy === -2 && (dx === -1 || dx === 1)) plantRgb = P.carrotLeafHi;
              } else {
                // Lush bushy mature carrot top!
                if (dy === 0 && dx >= -2 && dx <= 1) plantRgb = dx === 0 ? P.carrotLeafDark : P.carrotLeaf;
                else if (dy === -1 && dx >= -2 && dx <= 2) plantRgb = (dx === -2 || dx === 2) ? P.carrotLeafHi : P.carrotLeaf;
                else if (dy === -2 && (dx === -1 || dx === 0 || dx === 2)) plantRgb = P.carrotLeafHi;
              }
            }

            if (plantRgb) {
              rgb = plantRgb;
            } else {
              const clod = hash2(wx, wy, 19);
              const ridgeN = hash2(wx >> 1, wy >> 1, 79);
              if (rowY < 2 || rowY > 11) {
                rgb = clod > 0.42 ? P.carrotSoilDeep : P.carrotSoil2;
              } else if (rowY === 2 || rowY === 11) {
                rgb = P.carrotSoil2;
              } else if (clod > 0.84 && ridgeN > 0.5) {
                rgb = P.carrotSoilHi;
              } else if (clod < 0.24) {
                rgb = P.carrotSoil2;
              } else {
                rgb = P.carrotSoil1;
              }
            }
          }

        } else if (code === T_BANK) {
          // 4-Layer Pony Town Pond/River Shoreline:
          // Layer 1 (outer): warm sandy bank with soft grass lip shadow
          // Layer 2 (waterline 1..3px): dark gray wet shoreline stones & rounded river pebbles!
          const w1 =
            grid[rowUp1 + gx] === T_WATER || grid[rowDn1 + gx] === T_WATER ||
            grid[row + gx - 1] === T_WATER || grid[row + gx + 1] === T_WATER;
          const w2 = !w1 && (
            grid[rowUp2 + gx] === T_WATER || grid[rowDn2 + gx] === T_WATER ||
            grid[row + gx - 2] === T_WATER || grid[row + gx + 2] === T_WATER ||
            grid[rowUp1 + gx - 1] === T_WATER || grid[rowUp1 + gx + 1] === T_WATER ||
            grid[rowDn1 + gx - 1] === T_WATER || grid[rowDn1 + gx + 1] === T_WATER
          );
          const w3 = !w1 && !w2 && (
            grid[(gy - 3) * HS + gx] === T_WATER || grid[(gy + 3) * HS + gx] === T_WATER ||
            grid[row + gx - 3] === T_WATER || grid[row + gx + 3] === T_WATER
          );
          const stH = hash2(wx >> 1, wy >> 1, 809);
          const stFine = hash2(wx, wy, 821);
          if (w1) {
            // Crisp dark-gray wet shoreline rock band right along waterline
            rgb = (stH > 0.72 && stFine > 0.45) ? P.shoreStoneMid : P.shoreStoneDark;
          } else if (w2 && stH > 0.24) {
            // Rounded gray shoreline stones with subtle top-left sunlit facet!
            rgb = (stH > 0.74 && ((wx & 1) === 0) && ((wy & 1) === 0)) ? P.shoreStoneHi
              : (stH > 0.44 ? P.shoreStoneMid : P.shoreStoneDark);
          } else if (w3 && stH > 0.62) {
            // Scattered outer river pebbles transitioning smoothly into warm sand bank
            rgb = stFine > 0.65 ? P.shoreStoneHi : P.shoreStoneMid;
          } else if (grid[rowUp1 + gx] <= 3) {
            rgb = P.bank2; // soft cast shadow under overhanging turf lip
          } else if (stFine > 0.90) {
            rgb = P.pebbleHi; // warm sunlit sand highlight grain
          } else {
            rgb = hash2(wx, wy, 19) > 0.52 ? P.bank1 : P.bank2;
          }

        } else if (code === T_WATER) {
          // Layer 3 (1..2px): pale sky-blue shallow water rim!
          // Layer 3B (3..4px): translucent aqua-sky shallows!
          // Layer 4 (deep): rich Pony Town blue water with sunlit wave sparkles!
          const s1 =
            grid[rowUp1 + gx] !== T_WATER || grid[rowDn1 + gx] !== T_WATER ||
            grid[row + gx - 1] !== T_WATER || grid[row + gx + 1] !== T_WATER ||
            grid[rowUp2 + gx] !== T_WATER || grid[rowDn2 + gx] !== T_WATER ||
            grid[row + gx - 2] !== T_WATER || grid[row + gx + 2] !== T_WATER;
          if (s1) {
            rgb = P.waterShallow;
          } else {
            const s2 =
              grid[(gy - 3) * HS + gx] !== T_WATER || grid[(gy + 3) * HS + gx] !== T_WATER ||
              grid[row + gx - 3] !== T_WATER || grid[row + gx + 3] !== T_WATER ||
              grid[(gy - 4) * HS + gx] !== T_WATER || grid[(gy + 4) * HS + gx] !== T_WATER ||
              grid[row + gx - 4] !== T_WATER || grid[row + gx + 4] !== T_WATER ||
              grid[rowUp2 + gx - 2] !== T_WATER || grid[rowUp2 + gx + 2] !== T_WATER ||
              grid[rowDn2 + gx - 2] !== T_WATER || grid[rowDn2 + gx + 2] !== T_WATER;
            if (s2) {
              rgb = P.waterShore;
            } else {
              const wave = Math.sin(wy * 0.14 + Math.sin(wx * 0.05) * 1.4);
              if (wave > 0.86 && ((wx >> 2) % 3 === 0)) rgb = P.water1;
              else if (wave < -0.42) rgb = P.waterDeep;
              else rgb = P.water2;
            }
          }

        } else if (code === T_RAIL) {
          let best = null;
          for (let i = 0; i < rlLen; i++) {
            const pr = projectSeg(wx, wy, lRails[i]);
            if (!best || pr.dist < best.dist) best = pr;
          }
          if (best) {
            const absSide = Math.abs(best.side);
            if (absSide >= 6.2 && absSide <= 8.4) {
              rgb = absSide < 7.3 ? P.railBright : P.railDark;
            } else if (absSide <= 12.2 && (((Math.floor(best.along) % 9) + 9) % 9) < 3) {
              const tPhase = ((Math.floor(best.along) % 9) + 9) % 9;
              rgb = tPhase === 0 ? P.tie1 : P.tie2;
            } else {
              rgb = hash2(wx, wy, 19) > 0.5 ? P.railBallast1 : P.railBallast2;
            }
          } else {
            rgb = P.railBallast1;
          }

        } else {
          // T_BRIDGE (Railway Timber Trestle Deck + Exact Rail-Aligned Twin Iron Rails!)
          let br = null;
          for (let i = 0; i < brLen; i++) {
            if (!lBridges[i].spriteKey && pointInBridge(wx, wy, lBridges[i], 0)) { br = lBridges[i]; break; }
          }
          if (br) {
            const dx = wx - br.x, dy = wy - br.y;
            const lx = dx * br.cos - dy * br.sin;
            const ly = dx * br.sin + dy * br.cos;
            const absY = Math.abs(ly);
            // Project onto exact RAIL_SEGS so bridge iron rails join bank rails with 0px offset!
            let bestRail = null;
            for (let ri = 0; ri < rlLen; ri++) {
              const pr = projectSeg(wx, wy, lRails[ri]);
              if (!bestRail || pr.dist < bestRail.dist) bestRail = pr;
            }
            const railSide = bestRail ? Math.abs(bestRail.side) : absY;
            if (absY >= br.halfW - 3) rgb = P.woodOut;
            else if (railSide >= 6.2 && railSide <= 8.4) rgb = railSide < 7.3 ? P.railBright : P.railDark;
            else {
              const plank = ((Math.floor(lx) % 7) + 7) % 7;
              rgb = plank === 0 ? P.woodOut : (plank < 4 ? P.woodDeck1 : P.woodDeck2);
            }
          } else {
            rgb = P.woodDeck1;
          }
        }

        // Soft Organic Trampled Market Withered-Grass & Soil Blend (clearly distinct from crisp main dirt roads!)
        if (hasWorn && code <= T_EVERFREE) {
          let wAmt = 0;
          for (let wi = 0; wi < wornPadLen; wi++) {
            const wp = lWornPads[wi];
            if (wx < wp.minX || wx > wp.maxX || wy < wp.minY || wy > wp.maxY) continue;
            const ddx = (wx - wp.cx) / wp.rx;
            const ddy = (wy - wp.cy) / wp.ry;
            const d2 = ddx * ddx + ddy * ddy;
            if (d2 < 1.25) {
              const v = (1 - d2 / 1.25) * wp.strength;
              if (v > wAmt) wAmt = v;
            }
          }
          for (let wi = 0; wi < wornSegLen; wi++) {
            const ws = lWornSegs[wi];
            if (wx < ws.minX - 10 || wx > ws.maxX + 10 || wy < ws.minY - 10 || wy > ws.maxY + 10) continue;
            const hw = ws.halfW || 15;
            const rCore = hw * 0.42;
            const rMax = hw + 7;
            const d2 = distSegSq(wx, wy, ws.x1, ws.y1, ws.x2, ws.y2);
            if (d2 < rMax * rMax) {
              const d = Math.sqrt(d2);
              const t = d <= rCore ? 0 : (d - rCore) / (rMax - rCore);
              const v = (1 - t) * 0.88;
              if (v > wAmt) wAmt = v;
            }
          }
          if (wAmt > 0.08) {
            // Coherent organic turf-clump noise breaks smooth paths into authentic continuous withered-grass & soil trails!
            const nMacro = smoothNoise(wx, wy, 14, 709);
            const nClump = smoothNoise(wx, wy, 6, 719);
            const nGrain = hash2(wx, wy, 727);
            const eff = wAmt * 0.90 + (nMacro - 0.5) * 0.34 + (nClump - 0.5) * 0.24;
            if (eff > 0.22) {
              if (isWinter) {
                // Winter: packed snowy-slush footprints & muted thawed-earth speckles
                const wSlush = [184, 198, 210];
                const wMud = [156, 146, 132];
                const wRim = [200, 216, 228];
                if (eff > 0.62) rgb = nGrain > 0.42 ? wMud : wSlush;
                else if (eff > 0.42) rgb = nClump > 0.52 ? wSlush : wRim;
                else if (nGrain > 0.48) rgb = wRim;
              } else {
                // Spring/Summer/Autumn: mottled withered olive-yellow grass + earthy loam soil flecks!
                const soilDark  = [178, 144, 102]; // deep trampled soil patch
                const soilMid   = [194, 162, 114]; // exposed warm earth
                const witherDry = [174, 162, 92];  // dry straw-olive withered turf
                const witherMid = [154, 174, 86];  // faded trampled yellow-green grass
                const witherRim = [138, 184, 86];  // subtle worn lawn edge feathering into fresh grass
                if (eff > 0.66) {
                  // Heaviest footfall right at stall front: dappled bare earth with sparse dry straw tufts
                  rgb = nClump > 0.68 ? witherDry : (nGrain > 0.56 ? soilDark : soilMid);
                } else if (eff > 0.46) {
                  // Mid-wear aisle: mottled mix of withered straw-grass & small soil pockets!
                  if (nClump > 0.58) rgb = nGrain > 0.5 ? soilMid : soilDark;
                  else if (nClump > 0.30) rgb = witherDry;
                  else rgb = witherMid;
                } else if (eff > 0.31) {
                  // Outer trampled turf: faded yellow-olive grass with occasional tiny dirt specks
                  rgb = nGrain > 0.84 ? soilMid : (nClump > 0.48 ? witherDry : witherMid);
                } else if (nClump > 0.44) {
                  // Feathered wispy grass transition (ZERO hard road border!)
                  rgb = witherRim;
                }
              }
            }
          }
        }

        // Optional Wooden Plank Loading & Waterfront Overlook Decks (never override water, cobble, rail or bridge!)
        if (deckLen > 0 && code !== T_WATER && code !== T_COBBLE && code !== T_RAIL && code !== T_BRIDGE &&
            !(hasActualCobbles && distC[gIdx] === 0)) {
          for (let di = 0; di < deckLen; di++) {
            const dk = lDecks[di];
            if (wx < dk.minX || wx > dk.maxX || wy < dk.minY || wy > dk.maxY) continue;
            const ddx = (wx - dk.cx) / dk.rx;
            const ddy = (wy - dk.cy) / dk.ry;
            const dd2 = ddx * ddx + ddy * ddy;
            if (dd2 <= 1.0) {
              if (dd2 > 0.90) {
                rgb = P.woodOut;
              } else if (ddy < 0 && dd2 > 0.82) {
                rgb = P.woodRail;
              } else {
                const pRow = Math.floor(wy / 5);
                const pyMod = ((wy % 5) + 5) % 5;
                const pShift = (pRow & 1) ? 14 : 0;
                const jointX = (((wx + pShift) % 28) + 28) % 28;
                const pHash = hash2(Math.floor((wx + pShift) / 28), pRow, 673);
                if (pyMod === 0 || jointX === 0) rgb = P.woodOut;
                else if ((jointX === 2 || jointX === 26) && pyMod === 2) rgb = P.woodOut;
                else if (pyMod === 1) rgb = (isWinter && pHash > 0.72) ? P.meadowHi : P.woodRail;
                else rgb = pHash > 0.5 ? P.woodDeck1 : P.woodDeck2;
              }
              break;
            }
          }
        }

        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
        idx += 4;
      }
    }

    // 5. Seamless Bounds-Clipped 1:1 Ground Micro-Details + Organic Cobble Edge Pavers & Turf Sprigs!
    //    All stamps iterate in world-space cells and clip pixel-by-pixel to [0..255] => ZERO chunk seam clips!
    const putPx = (x, y, r, g, b) => {
      if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_SIZE) return;
      const o = (y * CHUNK_SIZE + x) * 4;
      data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255;
    };
    const putRgb = (x, y, rgb) => {
      if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_SIZE) return;
      const o = (y * CHUNK_SIZE + x) * 4;
      data[o] = rgb[0]; data[o + 1] = rgb[1]; data[o + 2] = rgb[2]; data[o + 3] = 255;
    };
    const putRect = (x, y, w, h, r, g, b) => {
      for (let dy = 0; dy < h; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= CHUNK_SIZE) continue;
        for (let dx = 0; dx < w; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= CHUNK_SIZE) continue;
          const o = (yy * CHUNK_SIZE + xx) * 4;
          data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255;
        }
      }
    };

    // 5A. Scattered Weathered Edge Pavers, Half-Buried Road Cobbles & Overhanging Mortar Grass Sprigs!
    //     Uses exact Stage-2 visual distances (distC, distG, distR) so pavers nestle uniformly around EVERY edge & cove!
    if (hasActualCobbles) {
      const pCell = 9;
      const pgx0 = Math.floor((wx0 - 12) / pCell), pgx1 = Math.ceil((wx1 + 12) / pCell);
      const pgy0 = Math.floor((wy0 - 12) / pCell), pgy1 = Math.ceil((wy1 + 12) / pCell);

      const putSafePaver = (sx, sy, rgb) => {
        if (sx < 0 || sx >= CHUNK_SIZE || sy < 0 || sy >= CHUNK_SIZE) return;
        const gc = grid[(sy + HALO) * HS + (sx + HALO)];
        if (gc > T_COBBLE) return; // Never bleed onto carrot/bank/water/rail/bridge!
        const o = (sy * CHUNK_SIZE + sx) * 4;
        data[o] = rgb[0]; data[o + 1] = rgb[1]; data[o + 2] = rgb[2]; data[o + 3] = 255;
      };

      for (let ty = pgy0; ty <= pgy1; ty++) {
        for (let tx = pgx0; tx <= pgx1; tx++) {
          const wx = tx * pCell + Math.floor(hash2(tx, ty, 617) * (pCell - 3)) + 1;
          const wy = ty * pCell + Math.floor(hash2(tx, ty, 619) * (pCell - 3)) + 1;
          const px = wx - wx0, py = wy - wy0;
          const gx = px + HALO, gy = py + HALO;
          if (gx < 5 || gy < 5 || gx >= HS - 6 || gy >= HS - 6) continue;
          const gIdx = gy * HS + gx;
          const code = grid[gIdx];
          if (code > T_COBBLE) continue;

          const dC = distC[gIdx];
          const dG = distG[gIdx];
          const dR = distR[gIdx];
          const h = hash2(tx, ty, 601);
          const h2 = hash2(tx, ty, 613);

          // (i) Scattered weathered stepping pavers & pebbles extending 1.2..11.6px into Visual Grass!
          if (dG === 0 && dC >= 6 && dC <= 58) {
            const pMat = matCobLen > 0 ? getCobbleMat(wx, wy) : 'default';
            if (pMat === 'boutique' || pMat === 'bakery') continue;
            if (grid[(gy - 3) * HS + gx] > T_COBBLE || grid[(gy + 4) * HS + gx] > T_COBBLE ||
                grid[gy * HS + gx - 3] > T_COBBLE || grid[gy * HS + gx + 4] > T_COBBLE) continue;
            // Keep minimal clearance from solid bricks while letting stones nestle naturally along ALL curves!
            if (distC[gy * HS + gx + 2] === 0 || distC[(gy + 1) * HS + gx] === 0) continue;
            const prob = dC < 26 ? 0.60 : (dC < 44 ? 0.38 : 0.22);
            if (h > prob) continue;

            const hi = pMat === 'ruins' ? P.ruinsHi : (h2 > 0.45 ? P.cobbleHi : P.cobbleWarmHi);
            const body = pMat === 'ruins'
              ? (h2 > 0.66 ? P.ruins1 : (h2 < 0.32 ? P.ruins3 : P.ruins2))
              : (h2 > 0.66 ? P.cobble1 : (h2 < 0.32 ? P.cobble3 : P.cobble2));
            const shade = pMat === 'ruins' ? P.ruinsMortar : P.cobbleShade;
            const rim = code === T_EVERFREE ? P.everfreeRim : P.grassOverShadow;
            const tip = code === T_EVERFREE ? P.everfree1 : P.grassOverTip;

            if (dC < 30 && h2 > 0.40) {
              // 6×4 rounded weathered stepping paver nestled in grass!
              putSafePaver(px + 1, py, hi); putSafePaver(px + 2, py, hi); putSafePaver(px + 3, py, hi); putSafePaver(px + 4, py, body);
              putSafePaver(px, py + 1, hi); putSafePaver(px + 1, py + 1, body); putSafePaver(px + 2, py + 1, body); putSafePaver(px + 3, py + 1, body); putSafePaver(px + 4, py + 1, body); putSafePaver(px + 5, py + 1, shade);
              putSafePaver(px, py + 2, body); putSafePaver(px + 1, py + 2, body); putSafePaver(px + 2, py + 2, body); putSafePaver(px + 3, py + 2, shade); putSafePaver(px + 4, py + 2, shade);
              putSafePaver(px + 1, py + 3, rim); putSafePaver(px + 2, py + 3, rim); putSafePaver(px + 3, py + 3, rim); putSafePaver(px + 4, py + 3, rim);
              if (h2 > 0.60) { putSafePaver(px, py + 2, tip); putSafePaver(px, py + 3, rim); }
            } else if (dC < 44 && h2 > 0.26) {
              // 5×3 weathered edge cobble stone!
              putSafePaver(px + 1, py, hi); putSafePaver(px + 2, py, hi); putSafePaver(px + 3, py, body);
              putSafePaver(px, py + 1, hi); putSafePaver(px + 1, py + 1, body); putSafePaver(px + 2, py + 1, body); putSafePaver(px + 3, py + 1, shade); putSafePaver(px + 4, py + 1, shade);
              putSafePaver(px + 1, py + 2, rim); putSafePaver(px + 2, py + 2, rim); putSafePaver(px + 3, py + 2, rim);
              if (h2 > 0.62) putSafePaver(px + 4, py + 2, tip);
            } else if (h2 > 0.22) {
              // 4×3 cozy rounded cobble!
              putSafePaver(px + 1, py, hi); putSafePaver(px + 2, py, body);
              putSafePaver(px, py + 1, hi); putSafePaver(px + 1, py + 1, body); putSafePaver(px + 2, py + 1, shade); putSafePaver(px + 3, py + 1, shade);
              putSafePaver(px + 1, py + 2, rim); putSafePaver(px + 2, py + 2, rim);
            } else {
              // 3×2 delicate stepping pebble!
              putSafePaver(px, py, hi); putSafePaver(px + 1, py, body);
              putSafePaver(px, py + 1, shade); putSafePaver(px + 1, py + 1, rim); putSafePaver(px + 2, py + 1, rim);
            }

          // (ii) Half-buried stepping bricks & loose weathered cobbles trailing 1.2..13.2px onto Visual Dirt Road!
          } else if (dR === 0 && dC >= 6 && dC <= 66) {
            const pMat = matCobLen > 0 ? getCobbleMat(wx, wy) : 'default';
            if (pMat === 'boutique' || pMat === 'bakery') continue;
            if (grid[(gy - 2) * HS + gx] > T_COBBLE || grid[(gy + 3) * HS + gx] > T_COBBLE) continue;
            if (distC[gy * HS + gx + 2] === 0 || distC[(gy + 1) * HS + gx] === 0) continue;
            const prob = dC < 30 ? 0.64 : (dC < 50 ? 0.42 : 0.22);
            if (h > prob) continue;

            const hi = pMat === 'ruins' ? P.ruinsHi : (h2 > 0.45 ? P.cobbleHi : P.cobbleWarmHi);
            const body = pMat === 'ruins'
              ? (h2 > 0.64 ? P.ruins1 : (h2 < 0.34 ? P.ruins3 : P.ruins2))
              : (h2 > 0.64 ? P.cobble1 : (h2 < 0.34 ? P.cobble3 : P.cobble2));
            const shade = pMat === 'ruins' ? P.ruinsMortar : P.cobbleShade;
            const sand = P.sandDustMid;
            const rim = P.sandShadow;

            if (dC < 36 && h2 > 0.36) {
              // 6×4 half-buried weathered stepping brick on the dirt path!
              putSafePaver(px + 1, py, hi); putSafePaver(px + 2, py, hi); putSafePaver(px + 3, py, hi); putSafePaver(px + 4, py, sand);
              putSafePaver(px, py + 1, hi); putSafePaver(px + 1, py + 1, body); putSafePaver(px + 2, py + 1, body); putSafePaver(px + 3, py + 1, body); putSafePaver(px + 4, py + 1, body); putSafePaver(px + 5, py + 1, sand);
              putSafePaver(px, py + 2, body); putSafePaver(px + 1, py + 2, body); putSafePaver(px + 2, py + 2, shade); putSafePaver(px + 3, py + 2, shade); putSafePaver(px + 4, py + 2, shade);
              putSafePaver(px + 1, py + 3, rim); putSafePaver(px + 2, py + 3, rim); putSafePaver(px + 3, py + 3, rim); putSafePaver(px + 4, py + 3, rim);
            } else if (dC < 52 && h2 > 0.26) {
              // 5×3 half-buried cobble!
              putSafePaver(px + 1, py, hi); putSafePaver(px + 2, py, hi); putSafePaver(px + 3, py, body);
              putSafePaver(px, py + 1, sand); putSafePaver(px + 1, py + 1, body); putSafePaver(px + 2, py + 1, body); putSafePaver(px + 3, py + 1, shade); putSafePaver(px + 4, py + 1, rim);
              putSafePaver(px + 1, py + 2, rim); putSafePaver(px + 2, py + 2, rim); putSafePaver(px + 3, py + 2, rim);
            } else if (h2 > 0.22) {
              // 4×3 loose trail stone!
              putSafePaver(px + 1, py, hi); putSafePaver(px + 2, py, body);
              putSafePaver(px, py + 1, body); putSafePaver(px + 1, py + 1, body); putSafePaver(px + 2, py + 1, shade); putSafePaver(px + 3, py + 1, sand);
              putSafePaver(px + 1, py + 2, rim); putSafePaver(px + 2, py + 2, rim);
            } else {
              // 3×2 weathered cobble chip!
              putSafePaver(px, py, hi); putSafePaver(px + 1, py, body);
              putSafePaver(px, py + 1, shade); putSafePaver(px + 1, py + 1, rim); putSafePaver(px + 2, py + 1, rim);
            }

          // (iii) Crisp 1:1 overhanging grass blade sprigs / winter snow tufts / spring blossoms / autumn fallen leaves along outer cobbles!
          } else if (dC === 0 && dG >= 5 && dG <= 34 && dG < dR) {
            const pMat = matCobLen > 0 ? getCobbleMat(wx, wy) : 'default';
            if (pMat === 'boutique' || pMat === 'bakery') continue;
            const prob = dG < 18 ? 0.44 : 0.24;
            if (h > prob) continue;
            const gShadow = P.grassOverShadow;
            const gMid = P.grassOverMid;
            const gTip = P.grassOverTip;
            const gHi = P.grassOverBright;
            if (h2 < 0.55) {
              // Delicate 3×2 mortar grass V-sprig (or winter frost tuft)
              putRgb(px, py + 1, gShadow); putRgb(px + 1, py + 1, gMid); putRgb(px + 2, py + 1, gShadow);
              putRgb(px, py, gTip); putRgb(px + 2, py, gHi);
              if (isSpring && h2 > 0.26) {
                putPx(px + 1, py, 255, 148, 204);
              } else if (isAutumn && h2 > 0.20) {
                if (h2 > 0.38) { putPx(px + 1, py, 214, 75, 46); putPx(px + 2, py, 230, 126, 40); }
                else { putPx(px + 1, py, 240, 190, 66); putPx(px, py, 230, 126, 40); }
              }
            } else {
              // Lush 4×3 creeping edge grass tuft!
              putRgb(px + 1, py + 2, gShadow); putRgb(px + 2, py + 2, gShadow);
              putRgb(px, py + 1, gMid); putRgb(px + 1, py + 1, gMid); putRgb(px + 2, py + 1, gMid); putRgb(px + 3, py + 1, gMid);
              putRgb(px, py, gTip); putRgb(px + 2, py, gHi); putRgb(px + 3, py, gTip);
              if (isSpring && h2 > 0.72) {
                putPx(px + 1, py, 255, 232, 89); putPx(px + 2, py - 1, 255, 168, 216);
              } else if (isAutumn && h2 > 0.68) {
                putPx(px + 1, py, 214, 75, 46); putPx(px + 2, py, 240, 190, 66);
              }
            }
          } else if ((isSpring || isAutumn) && dC === 0 && dG < 56 && h > 0.72) {
            // Scattered pink cherry petals (Spring) or crispy maple leaves (Autumn) nestled in outer cobble mortar!
            if (isSpring) {
              if (h2 < 0.5) { putPx(px, py, 255, 184, 220); putPx(px + 1, py, 255, 232, 244); }
              else { putPx(px, py, 255, 148, 200); putPx(px + 1, py + 1, 255, 204, 230); }
            } else {
              let lr = 214, lg = 75, lb = 46;
              if (h2 < 0.34) { lr = 214; lg = 75; lb = 46; }
              else if (h2 < 0.68) { lr = 230; lg = 126; lb = 40; }
              else { lr = 240; lg = 190; lb = 66; }
              putRect(px, py, 2, 1, lr, lg, lb);
              putPx(px + 1, py + 1, lr, lg, lb);
            }
          }
        }
      }
    }

    // 5B. Rich Multi-Scale 1:1 Official Pony Town Ground Micro-Details (seamless across chunk boundaries!):
    //     Spring cherry petals & blooming wildflowers | Summer grass tufts & clover |
    //     Autumn golden grass & crisp fallen maple leaves | Winter snow tufts & glints!
    const cell = 18;
    const gx0 = Math.floor((wx0 - 8) / cell), gx1 = Math.ceil((wx1 + 8) / cell);
    const gy0 = Math.floor((wy0 - 8) / cell), gy1 = Math.ceil((wy1 + 8) / cell);
    for (let ty = gy0; ty <= gy1; ty++) {
      for (let tx = gx0; tx <= gx1; tx++) {
        const h = hash2(tx, ty, 313);
        if (h > (isSpring || isAutumn ? 0.82 : 0.74)) continue;
        const wx = tx * cell + Math.floor(hash2(tx, ty, 317) * (cell - 6)) + 3;
        const wy = ty * cell + Math.floor(hash2(tx, ty, 331) * (cell - 6)) + 3;
        const px = wx - wx0, py = wy - wy0;
        if (px < -6 || py < -6 || px >= CHUNK_SIZE + 6 || py >= CHUNK_SIZE + 6) continue;
        const gx = px + HALO, gy = py + HALO;
        const gIdx = gy * HS + gx;
        const code = grid[gIdx];
        const h2 = hash2(tx, ty, 359);

        // Interior cobblestone plazas get sparse drifting cherry petals (Spring) or crisp fallen autumn leaves (Autumn)!
        if (code === T_COBBLE) {
          if (hasActualCobbles && distC[gIdx] === 0 && distG[gIdx] >= 25 && distR[gIdx] >= 25) {
            if (isSpring && h < 0.24) {
              putPx(px, py, 255, 184, 220);
              putPx(px + 1, py, h2 > 0.5 ? 255 : 255, h2 > 0.5 ? 232 : 156, h2 > 0.5 ? 244 : 206);
            } else if (isAutumn && h < 0.34) {
              let lr, lg, lb;
              if (h2 < 0.34) { lr = 214; lg = 75; lb = 46; }
              else if (h2 < 0.68) { lr = 230; lg = 126; lb = 40; }
              else { lr = 240; lg = 190; lb = 66; }
              putRect(px, py, 2, 1, lr, lg, lb);
              putPx(px + 1, py + 1, lr, lg, lb);
            }
          }
          continue;
        }

        // Don't paint meadow wildflowers or pebbles right on top of cobble edge stepping stones or wooden decks!
        if (hasActualCobbles && distC[gIdx] < 36) continue;
        if (deckLen > 0 && pointInWoodDeck(wx, wy)) continue;

        if (code === T_BANK) {
          if (h < 0.56) {
            // Crisp 1:1 rounded Pony Town shoreline river pebbles on the sandy bank!
            const putBank = (sx, sy, rgb) => {
              if (sx < 0 || sx >= CHUNK_SIZE || sy < 0 || sy >= CHUNK_SIZE) return;
              if (grid[(sy + HALO) * HS + (sx + HALO)] !== T_BANK) return;
              putRgb(sx, sy, rgb);
            };
            if (h2 > 0.52) {
              // 4×2 rounded river stone with top-left glint & dark wet rim
              putBank(px + 1, py, P.shoreStoneHi); putBank(px + 2, py, P.shoreStoneMid);
              putBank(px, py + 1, P.shoreStoneMid); putBank(px + 1, py + 1, P.shoreStoneMid);
              putBank(px + 2, py + 1, P.shoreStoneDark); putBank(px + 3, py + 1, P.shoreStoneDark);
            } else {
              // 3×2 cozy shoreline pebble
              putBank(px, py, P.shoreStoneHi); putBank(px + 1, py, P.shoreStoneMid);
              putBank(px, py + 1, P.shoreStoneDark); putBank(px + 1, py + 1, P.shoreStoneDark); putBank(px + 2, py + 1, P.shoreStoneDark);
            }
          }
        } else if (code === T_ROAD) {
          if (h < 0.26) {
            // 3×2 rounded Pony Town path pebble!
            if (isWinter) {
              putRect(px, py, 3, 2, 181, 159, 126);
              putRect(px, py, 2, 1, 239, 228, 206);
            } else if (isAutumn) {
              putRect(px, py, 3, 2, 166, 134, 91);
              putRect(px, py, 2, 1, 237, 214, 178);
            } else {
              putRect(px, py, 3, 2, 191, 166, 122);
              putRect(px, py, 2, 1, 242, 227, 194);
            }
          } else if (isAutumn && h < 0.46) {
            // Fallen autumn maple leaves scattered across dirt roads!
            let lr, lg, lb;
            if (h2 < 0.34) { lr = 214; lg = 75; lb = 46; }
            else if (h2 < 0.68) { lr = 230; lg = 126; lb = 40; }
            else { lr = 240; lg = 190; lb = 66; }
            putRect(px, py, 2, 1, lr, lg, lb);
            putPx(px + 1, py + 1, lr, lg, lb);
          } else if (isSpring && h < 0.42) {
            // Delicate drifting cherry petals on sunny spring dirt paths!
            putPx(px, py, 255, 178, 218); putPx(px + 1, py, 255, 230, 242);
          } else if (h < 0.40) {
            if (isWinter) putRect(px, py, 2, 1, 212, 195, 165);
            else putRect(px, py, 2, 1, 207, 168, 122);
          }
        } else if (code === T_MEADOW || code === T_ORCHARD) {
          if (isWinter) {
            if (h < 0.26) {
              putRect(px, py + 1, 3, 1, 179, 207, 230);
              putPx(px, py, 247, 252, 255); putPx(px + 2, py, 247, 252, 255);
            } else if (h < 0.44) {
              putRect(px + 1, py + 2, 3, 1, 168, 198, 222);
              putPx(px, py + 1, 220, 238, 250); putPx(px + 2, py, 255, 255, 255); putPx(px + 4, py + 1, 220, 238, 250);
              putPx(px + 2, py + 1, 235, 246, 255);
            } else if (h < 0.60) {
              putRect(px, py, 2, 1, 255, 255, 255);
            }
          } else if (isSpring) {
            if (h < 0.22) {
              // Fresh bright spring 3×2 grass tuft
              putRect(px, py + 1, 3, 1, 78, 164, 62);
              putPx(px, py, 166, 242, 134); putPx(px + 2, py, 166, 242, 134);
            } else if (h < 0.36) {
              // Lush 5×3 bright spring 3-blade meadow V-tuft
              putRect(px + 1, py + 2, 3, 1, 68, 150, 56);
              putPx(px, py + 1, 98, 190, 76); putPx(px + 2, py + 1, 98, 190, 76); putPx(px + 4, py + 1, 98, 190, 76);
              putPx(px, py, 164, 238, 130); putPx(px + 2, py - 1, 184, 248, 150); putPx(px + 4, py, 164, 238, 130);
            } else if (h < 0.62) {
              // Abundant scattered pink cherry-blossom petals drifting across sunlit spring meadows!
              const rP = 255;
              const gP = h2 < 0.36 ? 156 : (h2 < 0.72 ? 196 : 132);
              const bP = h2 < 0.36 ? 208 : (h2 < 0.72 ? 228 : 192);
              putRect(px, py, 2, 1, rP, gP, bP);
              putPx(px + 1, py + 1, 255, 224, 240);
              if (h2 > 0.42) putRect(px + 3, py - 1, 2, 1, 255, 174, 218);
              if (h2 > 0.72) putPx(px - 1, py + 1, 255, 240, 248);
            } else if (h < 0.82) {
              // Abundant vibrant spring wildflower clusters (pink tulips, yellow daffodils, lavender & daisies!)
              putRect(px, py + 1, 4, 1, 68, 158, 56);
              let fr, fg, fb;
              if (h2 < 0.30) { fr = 255; fg = 116; fb = 186; }
              else if (h2 < 0.56) { fr = 255; fg = 232; fb = 72; }
              else if (h2 < 0.74) { fr = 255; fg = 255; fb = 255; }
              else if (h2 < 0.90) { fr = 204; fg = 144; fb = 255; }
              else { fr = 132; fg = 224; fb = 255; }
              putRect(px, py, 2, 1, fr, fg, fb);
              putPx(px + 1, py - 1, fr, fg, fb);
              putPx(px + 2, py, h2 > 0.5 ? 255 : fr, h2 > 0.5 ? 242 : fg, h2 > 0.5 ? 148 : fb);
              if (h2 > 0.45) putPx(px + 3, py - 1, 255, 172, 216);
            }
          } else if (isAutumn) {
            if (h < 0.22) {
              // Warm golden-ochre 3×2 autumn grass tuft
              putRect(px, py + 1, 3, 1, 132, 96, 39);
              putPx(px, py, 224, 186, 102); putPx(px + 2, py, 224, 186, 102);
            } else if (h < 0.36) {
              // Warm russet-amber 5×3 autumn 3-blade V-tuft
              putRect(px + 1, py + 2, 3, 1, 122, 86, 34);
              putPx(px, py + 1, 166, 126, 52); putPx(px + 2, py + 1, 166, 126, 52); putPx(px + 4, py + 1, 166, 126, 52);
              putPx(px, py, 219, 178, 92); putPx(px + 2, py - 1, 232, 196, 112); putPx(px + 4, py, 219, 178, 92);
            } else if (h < 0.72) {
              // Crisp scattered pixel fallen autumn leaves (crimson, burnt orange, harvest gold!)
              let lr, lg, lb;
              if (h2 < 0.30) { lr = 214; lg = 75; lb = 46; }
              else if (h2 < 0.62) { lr = 230; lg = 126; lb = 40; }
              else if (h2 < 0.88) { lr = 240; lg = 190; lb = 66; }
              else { lr = 186; lg = 56; lb = 36; }
              putRect(px, py, 2, 1, lr, lg, lb);
              putRect(px + 1, py + 1, 2, 1, lr, lg, lb);
              if (h2 > 0.64) putPx(px, py, 255, 222, 102);
              if (h2 < 0.28) putRect(px + 3, py - 1, 2, 1, 240, 190, 66);
            } else if (h < 0.80) {
              // Occasional warm autumn marigold / golden aster or meadow pebble
              if (h2 < 0.72) {
                putRect(px, py + 1, 3, 1, 128, 92, 36);
                putRect(px, py, 2, 1, h2 < 0.36 ? 242 : 214, h2 < 0.36 ? 190 : 75, h2 < 0.36 ? 56 : 46);
                putPx(px + 1, py - 1, 255, 228, 120);
              } else {
                putRect(px, py, 3, 2, 138, 124, 102); putRect(px, py, 2, 1, 184, 168, 140);
              }
            }
          } else {
            // Classic Summer Pony Town grass tufts, clover & pastel wildflowers (exact preserved!)
            if (h < 0.26) {
              putRect(px, py + 1, 3, 1, 88, 163, 62);
              putPx(px, py, 161, 227, 123); putPx(px + 2, py, 161, 227, 123);
            } else if (h < 0.44) {
              putRect(px + 1, py + 2, 3, 1, 78, 148, 55);
              putPx(px, py + 1, 102, 181, 72); putPx(px + 2, py + 1, 102, 181, 72); putPx(px + 4, py + 1, 102, 181, 72);
              putPx(px, py, 158, 224, 118); putPx(px + 2, py - 1, 168, 232, 128); putPx(px + 4, py, 158, 224, 118);
            } else if (h < 0.52) {
              if (h2 < 0.72) {
                putPx(px + 1, py + 1, 76, 148, 56); putPx(px + 2, py + 1, 76, 148, 56);
                putPx(px, py, 116, 196, 84); putPx(px + 2, py, 116, 196, 84); putPx(px + 1, py - 1, 154, 222, 114);
              } else {
                putRect(px, py, 3, 2, 134, 143, 136); putRect(px, py, 2, 1, 174, 182, 172);
              }
            } else if (h < 0.65) {
              putRect(px, py + 1, 3, 1, 76, 148, 56);
              let fr, fg, fb;
              if (h2 < 0.26) { fr = 255; fg = 232; fb = 102; }
              else if (h2 < 0.50) { fr = 255; fg = 148; fb = 200; }
              else if (h2 < 0.70) { fr = 255; fg = 255; fb = 255; }
              else if (h2 < 0.86) { fr = 154; fg = 224; fb = 255; }
              else { fr = 224; fg = 179; fb = 255; }
              putRect(px, py, 2, 1, fr, fg, fb);
              putPx(px + (h2 > 0.5 ? 1 : 0), py - 1, fr, fg, fb);
              if (h2 > 0.62) putPx(px + 2, py, 255, 245, 180);
            }
          }
        } else if (code === T_WHITETAIL) {
          if (isSpring) {
            if (h < 0.40) {
              putRect(px, py + 1, 3, 1, 106, 178, 66);
              putPx(px, py, 194, 240, 122); putPx(px + 2, py, 194, 240, 122);
            } else if (h < 0.66) {
              putRect(px, py, 2, 1, h2 < 0.5 ? 255 : 255, h2 < 0.5 ? 194 : 240, h2 < 0.5 ? 222 : 168);
              putPx(px + 1, py + 1, 255, 250, 245);
            }
          } else if (h < (isAutumn ? 0.68 : 0.52)) {
            // Rich warm fallen autumn leaves (crimson, orange, golden amber!)
            let lr, lg, lb;
            if (h2 < 0.34) { lr = 214; lg = 75; lb = 46; }
            else if (h2 < 0.68) { lr = 230; lg = 126; lb = 40; }
            else { lr = 240; lg = 190; lb = 66; }
            putRect(px, py, 2, 1, lr, lg, lb);
            putRect(px + 1, py + 1, 2, 1, lr, lg, lb);
          } else if (h < 0.72) {
            if (isWinter) {
              putRect(px, py + 1, 3, 1, 189, 214, 235);
              putPx(px, py, 247, 252, 255); putPx(px + 2, py, 247, 252, 255);
            } else if (isAutumn) {
              putRect(px, py + 1, 3, 1, 134, 80, 36);
              putPx(px, py, 219, 152, 74); putPx(px + 2, py, 219, 152, 74);
            } else {
              putRect(px, py + 1, 3, 1, 126, 161, 64);
              putPx(px, py, 186, 217, 104); putPx(px + 2, py, 186, 217, 104);
            }
          }
        } else if (code === T_EVERFREE) {
          if (h < 0.42) {
            if (h2 < 0.32) putRect(px, py, 2, 2, isAutumn ? 156 : 124, isAutumn ? 94 : 92, isAutumn ? 72 : 160);
            else if (h2 < 0.64) putRect(px, py, 2, 2, isAutumn ? 124 : 77, isAutumn ? 116 : 140, isAutumn ? 74 : 116);
            else { putRect(px, py + 1, 3, 1, 32, 56, 47); putPx(px + 1, py, 60, 102, 84); }
          }
        }
      }
    }

    ctx.putImageData(img, 0, 0);
    return c;
  }

  return {
    CHUNK_HS,
    CHUNK_CS4,
    bakeGroundChunk
  };
})();
