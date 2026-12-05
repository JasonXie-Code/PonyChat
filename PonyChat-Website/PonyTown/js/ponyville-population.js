const PonyvillePopulation = (function (global) {
  'use strict';

  const {
    WORLD_W, WORLD_H, HASH_CELL, T_EVERFREE, T_ROAD, T_COBBLE,
    T_CARROT, T_BANK, T_WATER, T_RAIL, T_BRIDGE, pctX, pctY, clamp, hash2,
    RIVER_SEGS, RAIL_SEGS, BRIDGES, findBridgeAt, PIERS, findPierAt,
    buildPixelSegments, makePixelEllipse, ROAD_SEGS, PONDS, COBBLE_YARDS,
    COBBLE_SEGS, DIRT_YARDS, BUILDING_DOOR_SPECS,
    classifyPointWithLists, isGrassCode, LANDMARKS
  } = PonyvilleTerrain;
  const { placeLandmarkYards } = PonyvilleLandmarkYards;
  const { placeGroves, placeUnderstory, placeForestUnderstory } = PonyvilleVegetation;

  function populateWorld() {
    this.props = [];
    this.decals = [];
    this.skyProps = [];
    this.signposts = [];
    this.colliders = [];
    this.colliderGrid.clear();
    this.seats = [];
    this.lights = [];
    this.campfires = [];
    this.propPlacementConflicts.length = 0;
    this._allRoads = ROAD_SEGS.slice();
    this._allCobbleYards = COBBLE_YARDS.slice();
    this._allCobbleSegs = COBBLE_SEGS.slice();
    this._allDirtYards = DIRT_YARDS.slice();

    // Collect ALL protected spawn points:
    // Player spawn + 14 Landmark fast-travel destinations + ALL 27 Certified Pony spawns + SAA Gate!
    const protectedPts = [
      { x: pctX(47), y: pctY(53), r: 68 },   // Player default spawn (2538, 2014)
      { x: pctX(28), y: pctY(52), r: 62 }    // SAA Archway Gate center passage
    ];
    for (const lm of LANDMARKS) protectedPts.push({ x: lm.x, y: lm.y, r: 58 });

    // Canonical fallback list of all 27 certified NPC spawns (ensures 0/27 blocked regardless of load order!)
    const fallbackSpawns = [
      [53.2, 33.4], [54.2, 76.4], [24.4, 25.4], [77.5, 66.2], [46.8, 80.8],
      [18.8, 56.5], [49.5, 49.5], [44.2, 48.2], [46.2, 48.2], [50.8, 21.8],
      [57.0, 75.3], [56.2, 77.4], [58.0, 76.3], [39.6, 45.6], [40.9, 46.2],
      [89.6, 79.4], [43.0, 52.8], [22.8, 50.2], [37.0, 74.6], [15.2, 83.2],
      [16.8, 83.6], [18.2, 83.0], [26.8, 54.4], [35.2, 75.8], [38.8, 75.8],
      [54.6, 34.4], [75.4, 67.2]
    ];
    for (const [sx, sy] of fallbackSpawns) {
      protectedPts.push({ x: pctX(sx), y: pctY(sy), r: 54 });
    }
    if (global.CertifiedPonies && global.CertifiedPonies.ROSTER) {
      for (const ch of global.CertifiedPonies.ROSTER) {
        if (ch.spawn) protectedPts.push({ x: pctX(ch.spawn.xPct), y: pctY(ch.spawn.yPct), r: 54 });
      }
    }

    const placedBoxes = [];

    const boxHitsProtected = (bx, by, bw, bh, margin) => {
      const m = margin || 14;
      for (let i = 0; i < protectedPts.length; i++) {
        const p = protectedPts[i];
        const cx = clamp(p.x, bx, bx + bw);
        const cy = clamp(p.y, by, by + bh);
        if (Math.hypot(p.x - cx, p.y - cy) < m) return true;
      }
      // Protect ALL 5 bridges & 2 wooden duck-pond piers and their approaches!
      const mx = bx + bw * 0.5, my = by + bh * 0.5;
      if (findBridgeAt(mx, my, 24) || findBridgeAt(bx, by, 14) || findBridgeAt(bx + bw, by + bh, 14)) {
        return true;
      }
      if (findPierAt(mx, my, 18) || findPierAt(bx, by, 10) || findPierAt(bx + bw, by + bh, 10)) {
        return true;
      }
      return false;
    };

    const addCollider = (x, y, w, h, tag) => {
      const box = { x, y, w, h, tag: tag || 'solid' };
      this.colliders.push(box);
      const cx0 = Math.floor(x / HASH_CELL), cx1 = Math.floor((x + w) / HASH_CELL);
      const cy0 = Math.floor(y / HASH_CELL), cy1 = Math.floor((y + h) / HASH_CELL);
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const k = (cy << 10) | cx;
          let bucket = this.colliderGrid.get(k);
          if (!bucket) { bucket = []; this.colliderGrid.set(k, bucket); }
          bucket.push(box);
        }
      }
    };

    const registerGlow = (sp, x, y, key) => {
      if (!sp) return;
      // Campfire glow is driven dynamically by this.campfires[i].lit in ponyville-view.js!
      if (key === 'campfire_lit' || key === 'campfire_unlit') return;
      // Picnic tables should never emit a night-glow halo
      if (key === 'picnic_table_cloth' || key === 'picnic_table_v' || key === 'picnic_table_v_cloth' || key === 'picnic_table') return;
      const isLampKey = key === 'street_lamp' || key.startsWith('street_lamp_');
      const defaultColor = key === 'zecora_hut' ? '120, 255, 190'
        : (key === 'street_lamp_cyan' ? '104, 222, 255'
        : (key === 'street_lamp_emerald' ? '116, 240, 152'
        : (key === 'street_lamp_coral' ? '255, 134, 168' : '255, 212, 128')));
      const defaultFlicker = isLampKey || key === 'ground_lantern' || key === 'zecora_hut' ||
        key === 'bunting_arch';
      const isResidentHouse = key.startsWith('tudor_') || key.startsWith('cottage_');
      const residentHouseId = isResidentHouse ? `${key}@${Math.round(x)},${Math.round(y)}` : null;
      if (sp.glowPoints && sp.glowPoints.length) {
        for (const gp of sp.glowPoints) {
          this.lights.push({
            x: x - sp.anchorX + gp.x,
            y: y - sp.anchorY + gp.y,
            r: gp.r || 42,
            color: gp.color || defaultColor,
            strength: gp.strength !== undefined ? gp.strength : 1.0,
            flicker: gp.flicker !== undefined ? gp.flicker : defaultFlicker,
            residentHouseId
          });
        }
      } else if (isLampKey) {
        this.lights.push({
          x, y: y - 46, r: 58,
          color: key === 'street_lamp' ? '255, 222, 145' : defaultColor,
          strength: 1.0,
          flicker: true
        });
      } else if (key === 'ground_lantern') {
        this.lights.push({ x, y: y - 10, r: 44, color: '255, 206, 118', strength: 1.0, flicker: true });
      }
    };

    const spriteBoundsOverlap = (a, b) => {
      const ax = a.x - a.sprite.anchorX, ay = a.y - a.sprite.anchorY;
      const bx = b.x - b.sprite.anchorX, by = b.y - b.sprite.anchorY;
      return ax < bx + b.sprite.canvas.width && bx < ax + a.sprite.canvas.width &&
        ay < by + b.sprite.canvas.height && by < ay + a.sprite.canvas.height;
    };

    const placeProp = (key, x, y, opts) => {
      const sp = this.getSprite(key);
      if (!sp) return null;
      const o = opts || {};
      let rx = Math.round(x), ry = Math.round(y);

      // Never place water wells within 300px of any river bank!
      if (key === 'well_stone') {
        for (let ri = 0; ri < RIVER_SEGS.length; ri++) {
          const s = RIVER_SEGS[ri];
          const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
          const l2 = dx * dx + dy * dy;
          let t = l2 === 0 ? 0 : ((rx - s.x1) * dx + (ry - s.y1) * dy) / l2;
          if (t < 0) t = 0; else if (t > 1) t = 1;
          const dist = Math.hypot(rx - (s.x1 + t * dx), ry - (s.y1 + t * dy)) - (s.halfW || 0);
          if (dist < 300) return null;
        }
      }

      // Map-wide guard: street lamps, ground lanterns, bushes, and benches must NEVER sit on dirt roads (T_ROAD), bridges, rails, or water!
      const isBench = key === 'bench_classic' || key === 'bench_v_left' || key === 'bench_v_right';
      const isLampOrBush = key === 'street_lamp' || key.startsWith('street_lamp_') ||
        key === 'ground_lantern' || key === 'bush_hedge' || key === 'bush_berry' || isBench;
      if (isLampOrBush && !o.decal && !o.sky) {
        const halfCheck = key === 'bench_classic' ? 24 : (key === 'bush_hedge' ? 16 : (isBench ? 12 : (key === 'bush_berry' ? 10 : 8)));
        const isOffRoadGrass = (px, py, allowCobble) => {
          const pts = [[px, py], [px - halfCheck, py], [px + halfCheck, py], [px, py - 6], [px, py + 4]];
          for (let pi = 0; pi < pts.length; pi++) {
            const tc = classifyPointWithLists(
              pts[pi][0], pts[pi][1], RIVER_SEGS, RAIL_SEGS, this._allRoads, BRIDGES,
              this._allCobbleYards, this._allCobbleSegs, this._allDirtYards
            );
            if (tc === T_ROAD || tc === T_WATER || tc === T_BANK || tc === T_BRIDGE || tc === T_RAIL) return false;
            if (!allowCobble && tc === T_COBBLE) return false;
          }
          return true;
        };
        const allowCobbleInitially = key === 'street_lamp' || key.startsWith('street_lamp_') || key === 'ground_lantern' || isBench;
        if (!isOffRoadGrass(rx, ry, allowCobbleInitially)) {
          let moved = false;
          for (const rad of [14, 24, 36, 50, 66]) {
            for (let a = 0; a < 16; a++) {
              const ang = (a / 16) * Math.PI * 2;
              const nx = Math.round(rx + Math.cos(ang) * rad);
              const ny = Math.round(ry + Math.sin(ang) * rad);
              if (!isOffRoadGrass(nx, ny, false)) continue;
              if (boxHitsProtected(nx - halfCheck, ny - 10, halfCheck * 2, 14, 16)) continue;
              let hitsBox = false;
              for (let bi = 0; bi < placedBoxes.length; bi++) {
                const b = placedBoxes[bi];
                if (nx + halfCheck > b.x && nx - halfCheck < b.x + b.w && ny + 4 > b.y && ny - 10 < b.y + b.h) {
                  hitsBox = true;
                  break;
                }
              }
              if (!hitsBox) {
                rx = nx;
                ry = ny;
                moved = true;
                break;
              }
            }
            if (moved) break;
          }
          if (!moved) return null;
        }
      }

      const item = { key, x: rx, y: ry, sprite: sp, label: o.label || '' };
      if (o.sortY !== undefined && (!o.onlyIfOverhead || sp.overhead)) {
        item.sortY = o.sortY;
      } else if (sp.sortOffset !== undefined) {
        item.sortY = ry + sp.sortOffset;
      }
      // Use full sprite bounds for hand-placed fixtures that must read separately.
      // Ground collision alone doesn't catch an umbrella clipping a high arch.
      const overlap = o.clearOf && this.props.find(prop =>
        o.clearOf.includes(prop.key) && spriteBoundsOverlap(item, prop));
      if (overlap) {
        this.propPlacementConflicts.push({ key, x: rx, y: ry, blockedBy: overlap.key });
        return null;
      }

      // Optional safety guard for decorative yard props so they NEVER block any spawn or bridge!
      if (o.safeGuard && !o.noCollide && !o.decal && !o.sky) {
        const cw = o.colW !== undefined ? o.colW : Math.round(sp.canvas.width * 0.64);
        const ch = o.colH !== undefined ? o.colH : Math.max(14, Math.round(sp.canvas.height * 0.24));
        const colX = rx - Math.round(cw / 2) + (o.colDx || 0);
        const colY = ry - ch + (o.colDy || 2);
        if (boxHitsProtected(colX, colY, cw, ch, 18)) return null;
      }

      if (o.decal) {
        this.decals.push(item);
      } else if (o.sky) {
        item.bobAmp = o.bobAmp || 3;
        item.bobSpeed = o.bobSpeed || 1.4;
        this.skyProps.push(item);
      } else {
        this.props.push(item);
      }

      // Add base footprint collider (~30–35% of sprite height so ponies walk behind roofs/canopies!)
      if (!o.noCollide && !o.decal && !o.sky) {
        const cw = o.colW !== undefined ? o.colW : Math.round(sp.canvas.width * 0.64);
        const ch = o.colH !== undefined ? o.colH : Math.max(14, Math.round(sp.canvas.height * 0.24));
        const colX = item.x - Math.round(cw / 2) + (o.colDx || 0);
        const colY = item.y - ch + (o.colDy || 2);
        addCollider(colX, colY, cw, ch, key);
        const padB = o.tightBox ? 6 : 18;
        placedBoxes.push({ x: colX - padB, y: colY - (o.tightBox ? 14 : 38), w: cw + padB * 2, h: ch + (o.tightBox ? 20 : 52) });
      }
      if (o.reserveBox) {
        placedBoxes.push(o.reserveBox);
      }
      registerGlow(sp, item.x, item.y, key);
      return item;
    };

    // Walkable archway helper (ONLY outer pillars collide; wide center opening 100% walkable!)
    const placeArchway = (key, x, y, opts) => {
      const sp = this.getSprite(key);
      if (!sp) return null;
      const o = opts || {};
      const item = placeProp(key, x, y, Object.assign({}, o, { noCollide: true }));
      if (!item) return null;
      const halfSpan = o.pillarSpan || Math.max(30, Math.round(sp.canvas.width * 0.42));
      const pw = o.pillarW || 12;
      const ph = o.pillarH || 12;
      if (!o.ghostPosts) {
        const lx = item.x - halfSpan - (pw >> 1), ly = item.y - ph;
        const rx = item.x + halfSpan - (pw >> 1), ry = item.y - ph;
        if (!boxHitsProtected(lx, ly, pw, ph, 16)) addCollider(lx, ly, pw, ph, key + '_l');
        if (!boxHitsProtected(rx, ry, pw, ph, 16)) addCollider(rx, ry, pw, ph, key + '_r');
      }
      placedBoxes.push({ x: item.x - halfSpan - 12, y: item.y - 36, w: halfSpan * 2 + 24, h: 48 });
      return item;
    };

    const placeCafeUmbrellaTable = (x, y) => {
      const table = placeProp('cafe_umbrella_table', x, y, {
        colW: 24, colH: 12, safeGuard: true, tightBox: true, clearOf: ['stone_arch', 'ground_lantern']
      });
      if (!table) return null;
      for (const dx of [-27, 27]) {
        const stool = placeProp('cafe_stool', table.x + dx, table.y + 7, { colW: 16, colH: 12, colDy: 0, tightBox: true });
        if (stool) this.seats.push({ x: stool.x, y: stool.y, lift: 7, prop: stool });
      }
      return table;
    };

    const placeBench = (x, y) => {
      const b = placeProp('bench_classic', x, y, { colW: 54, colH: 16, colDy: 0, safeGuard: true, tightBox: true });
      if (b) {
        this.seats.push({ x: b.x - 14, y: b.y - 1, lift: 7, prop: b });
        this.seats.push({ x: b.x + 14, y: b.y - 1, lift: 7, prop: b });
      }
      return b;
    };

    // Vertical Pony Town redwood bench: facing='right' -> bench_v_left (faces East), facing='left' -> bench_v_right (faces West)
    const placeBenchV = (x, y, facing) => {
      const faceLeft = facing === 'left' || facing === 'west';
      const key = faceLeft ? 'bench_v_right' : 'bench_v_left';
      const b = placeProp(key, x, y, { colW: 22, colH: 48, colDy: 0, safeGuard: true, tightBox: true });
      if (b) {
        const sx = b.x + (faceLeft ? -3 : 3);
        this.seats.push({ x: sx, y: b.y - 31, lift: 5, prop: b });
        this.seats.push({ x: sx, y: b.y - 13, lift: 5, prop: b });
      }
      return b;
    };

    // Supports both horizontal ('h', 'cloth') and vertical ('v', 'v_cloth') Pony Town picnic tables!
    const placePicnicTable = (x, y, variant) => {
      const v = variant || 'h';
      if (v === 'v' || v === 'v_cloth') {
        const key = v === 'v_cloth' ? 'picnic_table_v_cloth' : 'picnic_table_v';
        const t = placeProp(key, x, y, { colW: 58, colH: 46, colDy: -1, safeGuard: true, tightBox: true });
        if (t) {
          this.seats.push({ x: t.x - 21, y: t.y - 32, lift: 5, prop: t });
          this.seats.push({ x: t.x - 21, y: t.y - 14, lift: 5, prop: t });
          this.seats.push({ x: t.x + 21, y: t.y - 32, lift: 5, prop: t });
          this.seats.push({ x: t.x + 21, y: t.y - 14, lift: 5, prop: t });
        }
        return t;
      }
      if (v === 'cloth') {
        const t = placeProp('picnic_table_cloth', x, y, { colW: 56, colH: 44, colDy: 0, safeGuard: true, tightBox: true });
        if (t) {
          this.seats.push({ x: t.x - 14, y: t.y - 37, lift: 4, prop: t });
          this.seats.push({ x: t.x + 14, y: t.y - 37, lift: 4, prop: t });
          this.seats.push({ x: t.x - 14, y: t.y - 2, lift: 4, prop: t });
          this.seats.push({ x: t.x + 14, y: t.y - 2, lift: 4, prop: t });
        }
        return t;
      }
      const t = placeProp('picnic_table', x, y, { colW: 52, colH: 24, colDy: 0, safeGuard: true, tightBox: true });
      if (t) {
        this.seats.push({ x: t.x - 12, y: t.y - 1, lift: 4, prop: t });
        this.seats.push({ x: t.x + 12, y: t.y - 1, lift: 4, prop: t });
      }
      return t;
    };

    const placeStump = (x, y) => {
      const s = placeProp('stump_seat', x, y, { colW: 18, colH: 14, colDy: 0, safeGuard: true, tightBox: true });
      if (s) this.seats.push({ x: s.x, y: s.y, lift: 9, prop: s });
      return s;
    };

    const placeReadingCushion = (x, y) => {
      const c = placeProp('book_cushion_pile', x, y, { decal: true, noCollide: true });
      if (c) this.seats.push({ x: c.x - 14, y: c.y + 2, lift: 2 });
      return c;
    };

    const placeRoundCushion = (key, x, y) => {
      const c = placeProp(key, x, y, { decal: true, noCollide: true });
      if (c) this.seats.push({ x: c.x, y: c.y + 1, lift: 1 });
      return c;
    };

    const placeCampfire = (x, y, startLit) => {
      const lit = startLit !== false;
      const key = lit ? 'campfire_lit' : 'campfire_unlit';
      const rx = Math.round(x), ry = Math.round(y);
      const prop = placeProp(key, rx, ry, {
        colW: 24, colH: 14, colDy: -1, safeGuard: true, tightBox: true,
        reserveBox: { x: rx - 54, y: ry - 44, w: 108, h: 88 }
      });
      if (!prop) return null;
      const cf = { x: prop.x, y: prop.y, prop, lit };
      this.campfires.push(cf);
      const stumpOffsets = [[-36, 4], [36, 4], [-22, -24], [22, -24], [0, 26]];
      let placedStumps = 0;
      for (const [dx, dy] of stumpOffsets) {
        if (placedStumps >= 4) break;
        const sx = prop.x + dx, sy = prop.y + dy;
        const tc = classifyPointWithLists(
          sx, sy, RIVER_SEGS, RAIL_SEGS, this._allRoads, BRIDGES,
          this._allCobbleYards, this._allCobbleSegs, this._allDirtYards
        );
        if (tc <= T_EVERFREE && placeStump(sx, sy)) placedStumps++;
      }
      return cf;
    };

    placeLandmarkYards(this.signposts, {
      placedBoxes, addCollider, placeProp, placeArchway, placeCafeUmbrellaTable,
      placeBench, placeBenchV, placePicnicTable, placeReadingCushion,
      placeRoundCushion, placeCampfire
    });

    // ---------------------------------------------------------------------
    // Helper to verify cottage/tree/cliff spots never collide with roads/rivers/spawns/buildings
    // ---------------------------------------------------------------------
    const isSpotClear = (x, y, halfW, halfH, allowRoadNear) => {
      if (x < 70 || x > WORLD_W - 70 || y < 80 || y > WORLD_H - 60) return false;

      // Check protected spawns (player, 14 landmarks, all 27 certified NPCs & SAA gate!)
      for (let i = 0; i < protectedPts.length; i++) {
        const p = protectedPts[i];
        if (Math.hypot(x - p.x, y - p.y) < p.r + Math.max(halfW, halfH) * 0.55) return false;
      }
      // Protect ALL 5 bridges & 2 wooden duck-pond piers and their approaches
      if (findBridgeAt(x, y, 28 + Math.max(halfW, halfH) * 0.4)) return false;
      if (findPierAt(x, y, 22 + Math.max(halfW, halfH) * 0.4)) return false;

      // Full 3×3 grid sample over footprint against terrain (prevents narrow roads cutting through footprints!)
      const mhW = halfW * 0.5, mhH = halfH * 0.5;
      const samples = [
        [x, y], [x - halfW, y], [x + halfW, y], [x - mhW, y], [x + mhW, y],
        [x, y - mhH], [x - halfW, y - mhH], [x + halfW, y - mhH],
        [x, y - halfH], [x - halfW, y - halfH], [x + halfW, y - halfH], [x - mhW, y - halfH], [x + mhW, y - halfH]
      ];
      for (const [sx, sy] of samples) {
        const t = classifyPointWithLists(
          sx, sy, RIVER_SEGS, RAIL_SEGS, this._allRoads, BRIDGES,
          this._allCobbleYards, this._allCobbleSegs, this._allDirtYards
        );
        if (t === T_WATER || t === T_BANK || t === T_RAIL || t === T_BRIDGE || t === T_CARROT || t === T_COBBLE) {
          return false;
        }
        if (!allowRoadNear && t === T_ROAD) return false;
      }

      // Check existing placed building footprints
      const bx0 = x - halfW, by0 = y - halfH, bx1 = x + halfW, by1 = y + 8;
      for (let i = 0; i < placedBoxes.length; i++) {
        const b = placedBoxes[i];
        if (bx0 < b.x + b.w && bx1 > b.x && by0 < b.y + b.h && by1 > b.y) return false;
      }
      return true;
    };

    // Protect grand hero building roof silhouettes so NO random tree pokes behind their signature roofs!
    const heroRoofZones = [
      { x0: pctX(54.0) - 165, x1: pctX(54.0) + 165, y0: pctY(72.8) - 305, y1: pctY(72.8) + 15 },     // Sugarcube Corner 296×320
      { x0: pctX(53) - 160, x1: pctX(53) + 160, y0: pctY(30) - 295, y1: pctY(30) + 15 },             // Golden Oak Library 308×324
      { x0: pctX(46.8) - 160, x1: pctX(46.8) + 160, y0: pctY(77.2) - 300, y1: pctY(77.2) + 15 },     // Carousel Boutique 308×324
      { x0: pctX(52.8) - 140, x1: pctX(52.8) + 140, y0: pctY(63.2) - 185, y1: pctY(63.2) + 15 },     // Ponyville Grand Stadium 256×182
      { x0: pctX(46) - 140, x1: pctX(46) + 140, y0: pctY(45) - 280, y1: pctY(45) + 15 },             // Town Hall 264×296
      { x0: pctX(52.2) - 142, x1: pctX(52.2) + 142, y0: pctY(18) - 200, y1: pctY(18) - 4 },          // Raised Train Station 248×182
      { x0: pctX(47.0) - 134, x1: pctX(47.0) + 134, y0: pctY(18) - 102, y1: pctY(18) + 64 }          // Friendship Express 230×84 (clear front & back!)
    ];

    const placeTreeSafe = (key, x, y, spacing) => {
      const isSm = key.endsWith('_sm');
      const isLg = key.endsWith('_lg');
      const sp = spacing || (isSm ? 16 : (isLg ? 28 : 24));
      for (let i = 0; i < heroRoofZones.length; i++) {
        const z = heroRoofZones[i];
        if (x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1) return false;
      }
      if (findPierAt(x, y, 42)) return false;
      if (!isSpotClear(x, y, Math.max(sp, 28), 22, false)) return false;
      const cw = isLg ? 20 : (isSm ? 12 : 16);
      const ch = isLg ? 12 : (isSm ? 8 : 10);
      const t = placeProp(key, x, y, { colW: cw, colH: ch, colDy: -1, tightBox: true });
      if (t) {
        const bw = isSm ? 30 : (isLg ? 48 : 44);
        const bh = isSm ? 22 : (isLg ? 32 : 30);
        placedBoxes.push({ x: x - (bw >> 1), y: y - bh + 6, w: bw, h: bh });
      }
      return !!t;
    };

    // ---------------------------------------------------------------------
    // 3. SEAMLESS CONTINUOUS TERRACED STONE CLIFF RIDGES (Northern Foothills, Dam Gorge & Bluffs!)
    //    Pixel-locked consecutive segments (zero gaps, zero dark vertical seams, shared baseline Y!)
    // ---------------------------------------------------------------------
    const placeCliffRidge = (startXPct, yPct, midCount, hasLeftCap, hasRightCap, ridgeSeed) => {
      const cy = pctY(yPct);
      const segs = [];
      let curX = pctX(startXPct);
      if (hasLeftCap) {
        segs.push({ kind: 'cliff_ledge_diag_l', x: curX, y: cy, colW: 80 });
        curX += 90; // 44 (diag_l right half) + 48 (h left half) - 2px seamless overlap
      }
      for (let i = 0; i < midCount; i++) {
        segs.push({ kind: 'cliff_ledge_h', x: curX, y: cy, colW: 92 });
        curX += (i === midCount - 1 && hasRightCap) ? 90 : 94; // 96 - 2px seamless overlap
      }
      if (hasRightCap) {
        segs.push({ kind: 'cliff_ledge_diag_r', x: curX, y: cy, colW: 80 });
      }
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        placeProp(s.kind, s.x, s.y, { colW: s.colW, colH: 18, colDy: -2, safeGuard: false, tightBox: true });
        if ((i + ridgeSeed) % 3 === 1 && isSpotClear(s.x + 14, s.y + 18, 16, 10, false)) {
          placeProp((i + ridgeSeed) % 2 === 0 ? 'rock_cluster' : 'bush_berry', s.x + 14, s.y + 18, { colW: 18, colH: 10, safeGuard: true, tightBox: true });
        }
      }
    };
    // NW Cloud Meadow Northern Ridge (West & East terraced sections overlooking Cloud Meadow!)
    placeCliffRidge(5.5,  6.9, 4, true,  true, 1);
    placeCliffRidge(17.5, 7.2, 5, true,  true, 2);
    // North-Central Foothill Cliff Wall (north of Hospital & Train Station!)
    placeCliffRidge(33.4, 7.7, 6, true,  true, 3);
    // Ponyville Dam Gorge Flanking Rocky Cliffs (West & East Abutments — well clear of NE railway!)
    placeCliffRidge(51.4, 5.8, 3, true,  true, 4);
    placeCliffRidge(63.4, 5.8, 1, true,  true, 5);
    // NE Whitetail Autumn Foothill Terrace
    placeCliffRidge(76.2, 7.9, 8, true,  true, 6);
    // South Meadow Scenic Low Bluff Terrace
    placeCliffRidge(30.2, 92.1, 2, true, true, 7);

    // ---------------------------------------------------------------------
    // 4. SCENIC WOODLAND DUCK PONDS & WATERFRONT PIERS (Walkable Piers, Lily Pads, Benches & Groves!)
    // ---------------------------------------------------------------------
    for (let i = 0; i < PIERS.length; i++) {
      const pier = PIERS[i];
      placeProp(pier.spriteKey, pier.x, pier.y, { decal: true, noCollide: true });
      this.seats.push({ x: pier.seatX, y: pier.seatY, lift: 0 });
    }

    for (let pi = 0; pi < PONDS.length; pi++) {
      const p = PONDS[pi];
      // Floating 1:1 lily pads with pink water-lily blooms scattered organically across the pond!
      const lilyOffsets = [
        [-0.44, -0.22], [0.32, -0.26], [-0.18, 0.28], [0.40, 0.18],
        [0.02, -0.06], [-0.52, 0.12], [0.16, 0.34], [-0.12, -0.34]
      ];
      for (const [ox, oy] of lilyOffsets) {
        const lx = p.cx + p.rx * ox, ly = p.cy + p.ry * oy;
        if (findPierAt(lx, ly, 14)) continue;
        placeProp('lily_pad', lx, ly, { decal: true, noCollide: true });
      }
      // Scenic pondside benches (both horizontal & vertical overlooking water!), boulders, wildflowers & pines!
      const bx = p.cx - p.rx * 0.55, by = p.cy + p.ry + 28;
      if (isSpotClear(bx, by, 30, 14, false)) placeBench(bx, by);
      const vbx = p.cx + p.rx + 26, vby = p.cy + 14;
      if (isSpotClear(vbx, vby, 16, 26, false)) placeBenchV(vbx, vby, 'left');
      const shoreProps = [
        ['rock_cluster', -1.06, -0.35], ['rock_cluster', 1.08, 0.25],
        ['bush_berry', -0.95, 0.55], ['bush_berry', 0.92, -0.58],
        ['flower_patch', -0.55, -1.16], ['flower_patch', 0.45, 1.18],
        ['flower_patch', 1.16, -0.10], ['mushroom_cluster', -1.16, 0.12]
      ];
      for (const [k, ox, oy] of shoreProps) {
        const sx = p.cx + p.rx * ox, sy = p.cy + p.ry * oy;
        if (findPierAt(sx, sy, 22)) continue;
        if (k === 'flower_patch' || k === 'mushroom_cluster') {
          placeProp(k, sx, sy, { decal: true, noCollide: true });
        } else if (isSpotClear(sx, sy, 20, 14, false)) {
          placeProp(k, sx, sy, { colW: 20, colH: 10, safeGuard: true, tightBox: true });
        }
      }
      const pondTrees = [
        ['tree_pine', -1.28, -0.68], ['tree_pine_sm', -1.15, -1.05],
        ['tree_blossom_lg', 1.24, -0.78], ['tree_blossom_sm', 1.38, -0.42],
        ['tree_pine', 1.32, 0.52], ['tree_blossom_white', 0.55, -1.35],
        ['tree_green_sm', -0.92, 1.25]
      ];
      for (const [tk, ox, oy] of pondTrees) {
        placeTreeSafe(tk, p.cx + p.rx * ox, p.cy + p.ry * oy, 20);
      }
    }

    // ---------------------------------------------------------------------
    // 5. 44+ DISTINCT ARCHITECTURAL PONYVILLE COTTAGES ACROSS 5 NEIGHBORHOODS!
    //    All 14 unique cottage styles distributed by district theme with
    //    ZERO neighboring duplicates within 220px & road-safe footprint boxes!
    // ---------------------------------------------------------------------
    const ALL_COTTAGE_KEYS = [
      'tudor_cream', 'tudor_peach', 'tudor_blue', 'tudor_lavender', 'tudor_mint',
      'cottage_bakery_brown', 'cottage_rose_gable', 'cottage_teal_bell',
      'cottage_amber_loft', 'cottage_lilac_bay', 'cottage_sage_vine',
      'cottage_sun_stucco', 'cottage_cobble_mill', 'cottage_periwinkle_arch'
    ];
    // District-favored cottage palettes (gives each quarter subtle architectural cohesion + lively variety!)
    const DISTRICT_COTTAGES = {
      // Quarter 1: NW Orchard Gate & Hospital Quarter
      nw_orchard: [
        'cottage_amber_loft', 'cottage_cobble_mill', 'tudor_cream',
        'cottage_bakery_brown', 'cottage_sun_stucco', 'tudor_blue', 'tudor_peach'
      ],
      // Quarter 2: North Station & Library Quarter
      north_station: [
        'cottage_periwinkle_arch', 'tudor_peach', 'cottage_teal_bell',
        'tudor_lavender', 'cottage_bakery_brown', 'tudor_cream', 'cottage_sun_stucco'
      ],
      // Quarter 3: Central-South Market & Stirrup Quarter
      market_south: [
        'tudor_blue', 'cottage_rose_gable', 'tudor_mint',
        'cottage_lilac_bay', 'cottage_sun_stucco', 'cottage_bakery_brown'
      ],
      // Quarter 4: Boutique & Schoolhouse South Quarter
      boutique_school: [
        'tudor_lavender', 'cottage_lilac_bay', 'cottage_rose_gable',
        'tudor_peach', 'cottage_teal_bell', 'cottage_periwinkle_arch', 'tudor_mint'
      ],
      // Quarter 5: East Riverbank & Clock Tower Hamlet (approaching Fluttershy's meadow)
      east_riverbank: [
        'cottage_sage_vine', 'cottage_cobble_mill', 'cottage_amber_loft',
        'tudor_cream', 'tudor_mint', 'cottage_periwinkle_arch'
      ]
    };
    // Clean road-safe base collision footprints calibrated to actual 144–172px sprite widths!
    const COTTAGE_FOOTPRINT = {
      tudor_cream:             { colW: 88, colH: 32 },
      tudor_peach:             { colW: 90, colH: 34 },
      tudor_blue:              { colW: 84, colH: 32 },
      tudor_lavender:          { colW: 94, colH: 34 },
      tudor_mint:              { colW: 88, colH: 32 },
      cottage_bakery_brown:    { colW: 98, colH: 34 },
      cottage_rose_gable:      { colW: 98, colH: 34 },
      cottage_teal_bell:       { colW: 92, colH: 34 },
      cottage_amber_loft:      { colW: 96, colH: 34 },
      cottage_lilac_bay:       { colW: 92, colH: 34 },
      cottage_sage_vine:       { colW: 90, colH: 34 },
      cottage_sun_stucco:      { colW: 90, colH: 34 },
      cottage_cobble_mill:     { colW: 94, colH: 34 },
      cottage_periwinkle_arch: { colW: 94, colH: 34 }
    };

    const cottageSpecs = [
      // Quarter 1: NW Orchard Gate & Hospital Quarter (11 cottages)
      [31.0, 23.0, 'nw_orchard'], [34.2, 23.5, 'nw_orchard'], [37.5, 24.5, 'nw_orchard'], [40.8, 25.0, 'nw_orchard'],
      [31.5, 34.5, 'nw_orchard'], [31.2, 40.5, 'nw_orchard'], [34.5, 41.2, 'nw_orchard'], [41.2, 29.2, 'nw_orchard'],
      [45.5, 28.5, 'nw_orchard'], [40.2, 39.2, 'nw_orchard'], [44.2, 24.4, 'nw_orchard'],
      // Quarter 2: North Station & Library Quarter (5 cottages — cleared Chess Club spot!)
      [46.8, 23.8, 'north_station'], [56.8, 22.8, 'north_station'], [57.2, 31.8, 'north_station'],
      [54.2, 41.5, 'north_station'], [48.2, 34.2, 'north_station'],
      // Quarter 3: Central-South Market & Stirrup Quarter (5 cottages — cleared behind moved Sugarcube Corner!)
      [31.0, 61.0, 'market_south'], [34.2, 60.5, 'market_south'], [38.2, 61.8, 'market_south'], [34.8, 66.2, 'market_south'],
      [42.5, 64.5, 'market_south'],
      // Quarter 4: Boutique & Schoolhouse South Quarter (8 cottages — cleared Sugarcube patio!)
      [31.5, 67.5, 'boutique_school'], [42.2, 81.2, 'boutique_school', 'tudor_lavender'], [31.2, 73.2, 'boutique_school'], [37.2, 81.2, 'boutique_school'],
      [33.5, 83.2, 'boutique_school'],
      [51.5, 82.8, 'boutique_school'], [55.2, 83.5, 'boutique_school'], [47.8, 84.5, 'boutique_school'],
      // Quarter 5: East Riverbank & Clock Tower Hamlet (keeps East Bank Gazebo Park at 69.8%, 36.2% wide open!)
      [65.5, 32.5, 'east_riverbank'], [75.4, 29.2, 'east_riverbank'], [75.8, 34.6, 'east_riverbank'], [65.4, 37.6, 'east_riverbank'],
      [75.2, 59.2, 'east_riverbank'], [75.6, 40.5, 'east_riverbank'], [65.2, 43.8, 'east_riverbank'], [75.2, 46.2, 'east_riverbank'],
      [65.5, 64.8, 'east_riverbank'], [69.0, 64.2, 'east_riverbank'], [65.2, 70.5, 'east_riverbank'], [75.4, 53.0, 'east_riverbank']
    ];

    const cottageCounts = Object.create(null);
    for (const k of ALL_COTTAGE_KEYS) cottageCounts[k] = 0;
    const placedCottages = [];

    const pickDistrictCottage = (district, x, y, idx) => {
      const favored = DISTRICT_COTTAGES[district] || ALL_COTTAGE_KEYS;
      const hasNearbyDup = (k, minDist) => {
        for (let j = 0; j < placedCottages.length; j++) {
          const c = placedCottages[j];
          if (c.key === k && Math.hypot(x - c.x, y - c.y) < minDist) return true;
        }
        return false;
      };
      const chooseBest = (pool, minDist) => {
        const valid = pool.filter(k => !hasNearbyDup(k, minDist));
        if (!valid.length) return null;
        let bestKey = valid[0];
        let bestScore = Infinity;
        for (let p = 0; p < valid.length; p++) {
          const k = valid[p];
          // Favor globally least-used cottage types (with gentle district-exclusive priority for cottage_sage_vine!)
          const rarityBias = k === 'cottage_sage_vine' ? -0.45 : 0;
          const tieBreak = ((p + idx * 3) % valid.length) * 0.01;
          const score = cottageCounts[k] + rarityBias + tieBreak;
          if (score < bestScore) {
            bestScore = score;
            bestKey = k;
          }
        }
        return bestKey;
      };
      return (
        chooseBest(favored, 270) ||
        chooseBest(favored, 225) ||
        chooseBest(ALL_COTTAGE_KEYS, 225) ||
        favored[idx % favored.length]
      );
    };

    let tudorPlaced = 0;
    const cottageNudges = [
      [0, 0], [0, -34], [0, 34], [-36, 0], [36, 0], [-30, -30], [30, -30],
      [0, -64], [0, 64], [-54, 0], [54, 0], [-48, -36], [48, -36], [-48, 36], [48, 36]
    ];
    for (let i = 0; i < cottageSpecs.length; i++) {
      const [cxPct, cyPct, district, forcedKey] = cottageSpecs[i];
      const bx = pctX(cxPct), by = pctY(cyPct);
      let placedX = -1, placedY = -1;
      const gazeboX = pctX(69.8), gazeboY = pctY(36.2);
      for (let ni = 0; ni < cottageNudges.length; ni++) {
        const tx = bx + cottageNudges[ni][0];
        const ty = by + cottageNudges[ni][1];
        if (Math.abs(tx - gazeboX) < 155 && Math.abs(ty - gazeboY) < 145) continue;
        let inHeroRoof = false;
        for (let hi = 0; hi < heroRoofZones.length; hi++) {
          const z = heroRoofZones[hi];
          if (tx > z.x0 - 24 && tx < z.x1 + 24 && ty > z.y0 - 16 && ty < z.y1 + 24) { inHeroRoof = true; break; }
        }
        if (inHeroRoof) continue;
        if (isSpotClear(tx, ty, 52, 38, false)) {
          placedX = tx; placedY = ty;
          break;
        }
      }
      if (placedX >= 0) {
        const x = placedX, y = placedY;
        const key = forcedKey || pickDistrictCottage(district, x, y, i);
        const fp = COTTAGE_FOOTPRINT[key] || { colW: 90, colH: 34 };
        const colX = Math.round(x) - Math.round(fp.colW / 2);
        const colY = Math.round(y) - fp.colH - 2;
        if (boxHitsProtected(colX, colY, fp.colW, fp.colH, 16)) continue;

        placeProp(key, x, y, { colW: fp.colW, colH: fp.colH, colDy: -2 });
        cottageCounts[key] = (cottageCounts[key] || 0) + 1;
        placedCottages.push({ x, y, key, district, fp, idx: i });
        tudorPlaced++;
      }
    }
    this.tudorCount = tudorPlaced;
    this.cottageCounts = cottageCounts;

    // ---------------------------------------------------------------------
    // 5B. BESPOKE DOORWAY PADS & CURVED GARDEN WALKWAYS FOR 100% OF BUILDINGS!
    //     Every building (Mane 6 homes, civic landmarks, shops & all 44+ cottages)
    //     gets a cobblestone (town-center/civic/upscale) or warm packed-dirt
    //     (countryside/farm/woodland) doorstep landing + collision-aware path
    //     connecting smoothly into the Ponyville road & plaza network!
    // ---------------------------------------------------------------------
    const cottageDistrictByCoord = new Map();
    for (const c of placedCottages) {
      cottageDistrictByCoord.set(`${c.x},${c.y}`, c.district);
    }

    // ALL solid obstacle boxes that NO doorway walkway may cut through (buildings, stalls, benches, fences, hedges, lamps, tables!)
    const buildingBoxes = [];
    for (let i = 0; i < this.colliders.length; i++) {
      buildingBoxes.push(this.colliders[i]);
    }

    const classifyBase = (px, py) =>
      classifyPointWithLists(px, py, RIVER_SEGS, RAIL_SEGS, ROAD_SEGS, BRIDGES, COBBLE_YARDS, COBBLE_SEGS, DIRT_YARDS);

    const isCobbleDoorway = (prop, spec) => {
      if (spec.style) return spec.style === 'cobble';
      const dist = cottageDistrictByCoord.get(`${prop.x},${prop.y}`) || '';
      if (dist === 'north_station') return true;
      if (dist === 'nw_orchard') return prop.x >= pctX(36.5);
      if (dist === 'market_south') return prop.x >= pctX(38.0);
      if (dist === 'boutique_school') return prop.x >= pctX(43.0);
      if (dist === 'east_riverbank') {
        return prop.x <= pctX(70.5) && prop.y >= pctY(36.0) && prop.y <= pctY(67.5);
      }
      return false;
    };

    const routeIsClear = (pts, ownProp, ownBox, allowRail) => {
      for (let s = 0; s < pts.length - 1; s++) {
        const x1 = pts[s][0], y1 = pts[s][1];
        const x2 = pts[s + 1][0], y2 = pts[s + 1][1];
        const len = Math.hypot(x2 - x1, y2 - y1);
        const steps = Math.max(2, Math.ceil(len / 8));
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const px = x1 + (x2 - x1) * t;
          const py = y1 + (y2 - y1) * t;
          if (px < 48 || px > WORLD_W - 48 || py < 64 || py > WORLD_H - 48) return false;
          const tc = classifyBase(px, py);
          if (tc === T_WATER || tc === T_BANK || tc === T_CARROT) return false;
          if (!allowRail && tc === T_RAIL) return false;
          // Skip own-building check only on the very start of segment 0 (right at doorstep threshold)
          const skipOwn = (s === 0 && k * 8 < 18);
          for (let bi = 0; bi < buildingBoxes.length; bi++) {
            const bb = buildingBoxes[bi];
            const isOwn = (bb === ownBox);
            if (isOwn && skipOwn) continue;
            const padB = isOwn ? 6 : 12;
            const roofPad = (!isOwn && BUILDING_DOOR_SPECS[bb.tag]) ? 58 : padB;
            if (px >= bb.x - padB && px <= bb.x + bb.w + padB &&
                py >= bb.y - roofPad && py <= bb.y + bb.h + padB) {
              return false;
            }
          }
        }
      }
      return true;
    };

    const polyLen = (pts) => {
      let total = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      }
      return total;
    };

    const addCobblePad = (cx, cy, rx, ry, wob) => {
      this._allCobbleYards.push(makePixelEllipse(cx, cy, rx, ry, wob || 0.0038));
    };
    const addDirtPad = (cx, cy, rx, ry, wob) => {
      this._allDirtYards.push(makePixelEllipse(cx, cy, rx, ry, wob || 0.0036));
    };
    const addCobbleWalkway = (pts, halfW) => {
      const segs = buildPixelSegments(pts, halfW || 16);
      for (let i = 0; i < segs.length; i++) this._allCobbleSegs.push(segs[i]);
    };
    const addDirtWalkway = (pts, halfW) => {
      const segs = buildPixelSegments(pts, halfW || 18);
      for (let i = 0; i < segs.length; i++) this._allRoads.push(segs[i]);
    };

    // Special Hero Train Station cobblestone boarding platform apron (north + south of horizontal rails!)
    addCobblePad(pctX(52.2), pctY(18) - 20, 112, 16, 0.003);
    addCobbleWalkway([[pctX(52.2), pctY(18) - 18], [pctX(52.2), pctY(20.6)]], 22);

    // Build exact doorstep pad + smooth connecting walkway for EVERY placed building with a door!
    for (let i = 0; i < this.props.length; i++) {
      const b = this.props[i];
      const spec = BUILDING_DOOR_SPECS[b.key];
      if (!spec || spec.isStation) continue;

      const useCobble = isCobbleDoorway(b, spec);
      const doorX = b.x + spec.dx;
      const doorY = b.y + spec.dy;

      // Locate this building's own collider box (closest matching tag)
      let ownBox = null, ownDist = 9999;
      for (let bi = 0; bi < buildingBoxes.length; bi++) {
        const bb = buildingBoxes[bi];
        if (bb.tag !== b.key) continue;
        const d = Math.hypot((bb.x + bb.w * 0.5) - b.x, (bb.y + bb.h) - b.y);
        if (d < ownDist) { ownDist = d; ownBox = bb; }
      }
      const ownHalfW = ownBox ? Math.round(ownBox.w * 0.5) : 48;

      // 1. Always lay a generous doorstep pad right beneath the door!
      //    Cobble stoops tuck cleanly under stone plinths (doorY + 13); dirt landings begin flush at threshold (doorY + 18)
      //    so ZERO building wall colliders ever overlap T_ROAD!
      if (useCobble) {
        addCobblePad(doorX, doorY + 13, spec.padRx || 27, spec.padRy || 17, 0.0036);
      } else {
        addDirtPad(doorX, doorY + 18, spec.padRx || 29, spec.padRy || 19, 0.0034);
      }

      // 2. Check if the doorstep pad already merges directly into the base road/plaza network
      const tDirect = classifyBase(doorX, doorY + 28);
      const alreadyMerged = (tDirect === T_ROAD || tDirect === T_COBBLE) &&
        (classifyBase(doorX - 8, doorY + 26) === tDirect && classifyBase(doorX + 8, doorY + 26) === tDirect);
      if (alreadyMerged && (b.key === 'town_hall' || b.key === 'clock_tower' || b.key === 'cmc_clubhouse')) {
        continue;
      }

      // 3. Hand-tuned graceful hero walkways for signature landmarks, plus collision-aware curved router for all cottages & shops!
      const startY = useCobble ? (doorY + 14) : (doorY + 22);
      if (b.key === 'golden_oak') {
        addCobbleWalkway([[doorX, doorY + 10], [doorX, pctY(33.4)]], 22);
        continue;
      }
      if (b.key === 'sugarcube') {
        addCobbleWalkway([[doorX, doorY + 10], [doorX, pctY(60.6)]], 24);
        continue;
      }
      if (b.key === 'carousel') {
        addCobbleWalkway([[doorX, doorY + 10], [doorX, pctY(76.8)]], 22);
        continue;
      }
      if (b.key === 'hospital') {
        addCobbleWalkway([[doorX, doorY + 10], [doorX, pctY(33.8)]], 22);
        continue;
      }
      if (b.key === 'day_spa') {
        addCobbleWalkway([[doorX, doorY + 10], [doorX + 20, doorY + 34], [pctX(39.4), pctY(45.8)]], 20);
        continue;
      }
      if (b.key === 'schoolhouse') {
        addDirtWalkway([[doorX, doorY + 22], [doorX, pctY(74.2)]], 22);
        continue;
      }
      if (b.key === 'saa_barn') {
        addDirtWalkway([[doorX, doorY + 22], [pctX(15.5), pctY(60.5)]], 26);
        continue;
      }
      if (b.key === 'saa_farmhouse') {
        addDirtWalkway([[doorX, doorY + 22], [pctX(21.4), pctY(49.5)]], 22);
        continue;
      }
      if (b.key === 'saa_silo') {
        addDirtWalkway([[doorX, doorY + 22], [pctX(10.6), pctY(56.0)]], 18);
        continue;
      }
      if (b.key === 'cmc_clubhouse') {
        addDirtWalkway([[doorX, doorY + 20], [pctX(16.2), pctY(82.4)]], 19);
        continue;
      }
      if (b.key === 'fluttershy_cottage') {
        addDirtWalkway([[doorX, doorY + 22], [doorX - 10, doorY + 62], [pctX(77.5), pctY(66.5)]], 20);
        continue;
      }
      if (b.key === 'fluttershy_coop') {
        addDirtWalkway([[doorX, doorY + 20], [doorX - 24, doorY + 52], [pctX(80.6), pctY(68.8)]], 17);
        continue;
      }
      if (b.key === 'zecora_hut') {
        addDirtWalkway([[doorX, doorY + 22], [pctX(90.6), pctY(78.2)]], 20);
        continue;
      }
      if (b.key === 'barnyard') {
        addDirtWalkway([[doorX, doorY + 22], [doorX + 36, doorY + 52], [pctX(36.0), pctY(57.2)]], 20);
        continue;
      }
      if (b.key === 'cafe_hay') {
        addCobbleWalkway([[doorX, doorY + 14], [doorX + 18, doorY + 34], [pctX(43.2), pctY(54.4)]], 17);
        continue;
      }
      if (b.key === 'joke_shop') {
        addCobbleWalkway([[doorX, doorY + 14], [doorX + 16, pctY(51.0)]], 18);
        continue;
      }
      if (b.key === 'quills_sofas') {
        addCobbleWalkway([[doorX, doorY + 14], [doorX - 12, doorY + 58], [pctX(42.5), pctY(37.0)]], 18);
        continue;
      }
      if (b.key === 'bowling_alley') {
        addCobbleWalkway([[doorX, doorY + 14], [doorX + 18, doorY + 66], [pctX(44.5), pctY(83.0)]], 19);
        continue;
      }

      // 4. Smart Collision-Aware & South-Exiting Curved Router for ALL 44+ Residential Cottages!
      let bestRoute = null;
      let bestScore = Infinity;
      for (let rad = 28; rad <= 380; rad += 14) {
        if (bestRoute && rad > bestScore + 60) break;
        for (let a = 0; a < 36; a++) {
          const ang = (a / 36) * Math.PI * 2;
          const tx = Math.round(doorX + Math.cos(ang) * rad);
          const ty = Math.round(doorY + 26 + Math.sin(ang) * rad);
          if (tx < 60 || tx > WORLD_W - 60 || ty < 70 || ty > WORLD_H - 60) continue;
          const tt = classifyBase(tx, ty);
          if (tt !== T_ROAD && tt !== T_COBBLE) continue;

          // Extend endpoint 12px deeper into the target road/plaza along direction so join is seamless
          const candidates = [];
          if (ty >= doorY + 16) {
            // Natural south-exiting curved garden walkway!
            const dropY = Math.round(Math.min(ty, startY + Math.max(16, Math.min(46, (ty - startY) * 0.42))));
            const midX1 = doorX;
            const midX2 = Math.round(doorX * 0.68 + tx * 0.32);
            const ex = tx - midX1, ey = ty - dropY;
            const el = Math.hypot(ex, ey) || 1;
            const endX = Math.round(tx + (ex / el) * 12);
            const endY = Math.round(ty + (ey / el) * 12);
            candidates.push([[doorX, startY], [midX1, dropY], [endX, endY]]);
            candidates.push([[doorX, startY], [midX2, dropY], [endX, endY]]);
          } else {
            // Road lies behind/north of cottage: exit SOUTH first, then curve gracefully around left or right side!
            const clearY = doorY + 28;
            const leftX = b.x - ownHalfW - 30;
            const rightX = b.x + ownHalfW + 30;
            const topY = Math.min(ty, (ownBox ? ownBox.y : doorY - 34) - 18);
            candidates.push([[doorX, startY], [doorX, clearY], [leftX, clearY], [leftX, topY], [tx, ty]]);
            candidates.push([[doorX, startY], [doorX, clearY], [rightX, clearY], [rightX, topY], [tx, ty]]);
          }

          for (let ci = 0; ci < candidates.length; ci++) {
            const pts = candidates[ci];
            if (!routeIsClear(pts, b, ownBox, false)) continue;
            const len = polyLen(pts);
            const northPen = ty < doorY + 16 ? 55 : 0;
            const sidePen = Math.abs(tx - doorX) * 0.14;
            const cobbleMatchBonus = (useCobble && tt === T_COBBLE) ? -22 : 0;
            const score = len + northPen + sidePen + cobbleMatchBonus;
            if (score < bestScore) {
              bestScore = score;
              bestRoute = pts;
            }
          }
        }
      }

      if (bestRoute) {
        if (useCobble) addCobbleWalkway(bestRoute, 16);
        else addDirtWalkway(bestRoute, 18);
      } else {
        // Fallback: guaranteed straight south spur to closest point on road/plaza
        let fbX = doorX, fbY = doorY + 90, fbD = 9999;
        for (let rad = 24; rad <= 420; rad += 16) {
          for (let a = 0; a < 24; a++) {
            const ang = (a / 24) * Math.PI * 2;
            const nx = Math.round(doorX + Math.cos(ang) * rad);
            const ny = Math.round(doorY + 26 + Math.sin(ang) * rad);
            const tt = classifyBase(nx, ny);
            if ((tt === T_ROAD || tt === T_COBBLE) && rad < fbD) {
              fbD = rad; fbX = nx; fbY = ny;
            }
          }
          if (fbD < 9999) break;
        }
        const fbPts = [[doorX, startY], [doorX, doorY + 30], [fbX, fbY]];
        if (useCobble) addCobbleWalkway(fbPts, 16);
        else addDirtWalkway(fbPts, 18);
      }
    }

    // ---------------------------------------------------------------------
    // 5B-2. ORGANIC TRAMPLED WITHERED-GRASS & SOIL MARKET FOOTFALL WEAR!
    //       Rendered softly as mottled withered grass + dappled soil (NOT stark
    //       main-road dirt!), clearly distinguishing busy shopper areas from roads!
    // ---------------------------------------------------------------------
    this._allWornPads = [];
    this._allWornSegs = [];
    {
      const addWornPad = (cx, cy, rx, ry, strength) => {
        const ix = Math.round(cx), iy = Math.round(cy);
        const irx = Math.round(rx), iry = Math.round(ry);
        this._allWornPads.push({
          cx: ix, cy: iy, rx: irx, ry: iry,
          minX: ix - irx - 16, maxX: ix + irx + 16,
          minY: iy - iry - 16, maxY: iy + iry + 16,
          strength: strength || 0.92
        });
      };
      const addWornTrail = (pts, halfW) => {
        const segs = buildPixelSegments(pts, halfW || 15);
        for (let i = 0; i < segs.length; i++) this._allWornSegs.push(segs[i]);
      };
      const marketNodes = [];
      for (let i = 0; i < this.props.length; i++) {
        const pr = this.props[i];
        const isStall = pr.key && pr.key.startsWith('stall_');
        const isTent = pr.key && pr.key.startsWith('tent_');
        if (!isStall && !isTent) continue;
        // Stalls already standing on Town Square cobblestones stay on stone!
        if (classifyBase(pr.x, pr.y) === T_COBBLE && classifyBase(pr.x, pr.y + 18) === T_COBBLE) continue;
        const padY = pr.y + 13;
        if (isStall) {
          addWornPad(pr.x, padY, 44, 24, 0.96);
          addWornPad(pr.x + ((i & 1) ? 16 : -16), padY + 10, 28, 18, 0.80);
        } else {
          addWornPad(pr.x, padY, 34, 20, 0.92);
          addWornPad(pr.x, padY + 11, 22, 14, 0.76);
        }
        marketNodes.push({ x: pr.x, y: padY + 4, isStall, isTent });
      }
      // Hand-tuned graceful Upper NE Market Fair trampled shopper loop + south connectors!
      // Smoothly connects Town Square cobbles -> inner upper aisle in front of back-row tents ->
      // east flank down to Stone Bridge road, plus 3 direct south shopper tracks from front stalls!
      addWornTrail([
        [pctX(52.2), pctY(47.7)],
        [pctX(53.4), pctY(47.2)],
        [pctX(53.9), pctY(46.2)],
        [pctX(54.2), pctY(45.1)],
        [pctX(55.4), pctY(44.8)],
        [pctX(57.2), pctY(44.7)],
        [pctX(58.4), pctY(44.9)],
        [pctX(59.4), pctY(45.8)],
        [pctX(59.5), pctY(47.1)],
        [pctX(59.3), pctY(48.3)]
      ], 17);
      // Direct front-stall shopper drop paths down to Stone Bridge main road
      addWornTrail([[pctX(54.9), pctY(46.8)], [pctX(54.9), pctY(47.6)], [pctX(54.7), pctY(48.4)]], 15);
      addWornTrail([[pctX(56.8), pctY(46.2)], [pctX(56.8), pctY(47.4)], [pctX(56.7), pctY(48.4)]], 15);
      addWornTrail([[pctX(58.5), pctY(46.8)], [pctX(58.5), pctY(47.6)], [pctX(58.6), pctY(48.4)]], 15);

      const isDryPath = (x0, y0, x1, y1) => {
        for (let s = 1; s <= 6; s++) {
          const t = s / 6;
          const tc = classifyBase(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
          if (tc === T_WATER || tc === T_BANK) return false;
        }
        return true;
      };
      for (let mi = 0; mi < marketNodes.length; mi++) {
        const m = marketNodes[mi];
        // 1. Subtle trampled grass-earth trail to nearest main road / cobble edge within 108px
        let bestRd = null, bestRdD = 112;
        for (let rad = 22; rad <= 106; rad += 14) {
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            const nx = Math.round(m.x + Math.cos(ang) * rad);
            const ny = Math.round(m.y + Math.sin(ang) * rad);
            const tt = classifyBase(nx, ny);
            if ((tt === T_ROAD || tt === T_COBBLE) && isDryPath(m.x, m.y, nx, ny)) {
              const pen = ny < m.y - 16 ? 26 : 0;
              if (rad + pen < bestRdD) { bestRdD = rad + pen; bestRd = [nx, ny]; }
            }
          }
        }
        if (bestRd) {
          const midX = Math.round((m.x + bestRd[0]) * 0.5 + ((mi & 1) ? 7 : -7));
          const midY = Math.round((m.y + bestRd[1]) * 0.5 + 4);
          addWornTrail([[m.x, m.y], [midX, midY], bestRd], m.isStall ? 18 : 14);
        }
        // 2. Subtle trampled footpath weaving between neighboring market stalls/tents
        for (let mj = mi + 1; mj < marketNodes.length; mj++) {
          const n = marketNodes[mj];
          const d = Math.hypot(m.x - n.x, m.y - n.y);
          if (d > 40 && d <= 142 && isDryPath(m.x, m.y, n.x, n.y)) {
            const mx = Math.round((m.x + n.x) * 0.5);
            const my = Math.round((m.y + n.y) * 0.5 + (((mi + mj) & 1) ? 6 : -4));
            addWornTrail([[m.x, m.y], [mx, my], [n.x, n.y]], 15);
          }
        }
      }
    }

    // ---------------------------------------------------------------------
    // 5C. PURPOSE-CLUSTERED COTTAGE MICRO-YARD ACCENTS (100% aware of doorway paths!)
    //     Flowers, doorstep lanterns, hedges, garden beds, fences, benches & shade trees
    //     nestled cleanly to the SIDE of each cottage doorway — NEVER blocking doors or paths!
    // ---------------------------------------------------------------------
    for (let ci = 0; ci < placedCottages.length; ci++) {
      const c = placedCottages[ci];
      const x = c.x, y = c.y, i = c.idx, fp = c.fp;
      const spec = BUILDING_DOOR_SPECS[c.key] || { dx: 0 };
      // Favor placing doorstep accents on the flank opposite an off-center door so doorways stay airy!
      const sideSign = spec.dx > 8 ? -1 : (spec.dx < -8 ? 1 : (i % 2 === 0 ? -1 : 1));
      const sideOut = Math.round(fp.colW * 0.5) + 18;

      const flx = x + sideSign * (sideOut - 8), fly = y + 6;
      if (this.getTerrainCode(flx, fly) <= T_EVERFREE) {
        placeProp('flower_patch', flx, fly, { decal: true, noCollide: true });
      }
      if (i % 3 === 0) {
        const lx = x + sideSign * sideOut, ly = y + 2;
        if (isSpotClear(lx, ly, 10, 8, false)) {
          placeProp('ground_lantern', lx, ly, { colW: 8, colH: 6, safeGuard: true, tightBox: true });
        }
      }
      if (i % 4 === 0 && isSpotClear(x + sideSign * (sideOut + 8), y - 6, 20, 12, false)) {
        placeProp('bush_hedge', x + sideSign * (sideOut + 8), y - 6, { colW: 32, colH: 12, safeGuard: true, tightBox: true });
      } else if (i % 4 === 1 && isSpotClear(x - sideSign * (sideOut + 10), y - 4, 24, 14, false)) {
        placeProp('garden_bed', x - sideSign * (sideOut + 10), y - 4, { colW: 42, colH: 14, safeGuard: true, tightBox: true });
      } else if (i % 4 === 2 && isSpotClear(x + sideSign * (sideOut + 10), y + 4, 24, 12, false)) {
        placeProp('wood_fence_h', x + sideSign * (sideOut + 10), y + 4, { colW: 48, colH: 10, safeGuard: true, tightBox: true });
      } else if (i % 4 === 3) {
        if (i % 8 === 7 && isSpotClear(x - sideSign * (sideOut + 6), y + 4, 16, 24, false)) {
          placeBenchV(x - sideSign * (sideOut + 6), y + 4, sideSign > 0 ? 'left' : 'right');
        } else if (isSpotClear(x - sideSign * (sideOut + 6), y + 6, 24, 12, false)) {
          placeBench(x - sideSign * (sideOut + 6), y + 8);
        }
      }
      // Tuck a cozy seasonal shade / blossom / maple tree snugly beside/behind every other cottage!
      if (i % 2 === 0) {
        const tx = x + (i % 4 === 0 ? -(sideOut + 14) : (sideOut + 14));
        const ty = y - 34;
        const cTreeKey = i % 8 === 0 ? 'tree_blossom' : (i % 8 === 2 ? 'tree_green' : (i % 8 === 4 ? 'tree_blossom_white' : 'tree_pine_sm'));
        placeTreeSafe(cTreeKey, tx, ty, 20);
      }
    }

    // ---------------------------------------------------------------------
    // 5D. THREE SCENIC INTERACTIVE CAMPFIRE CAMPS (Ringed by Sittable Stumps!)
    // ---------------------------------------------------------------------
    const campfireTargets = [
      { x: pctX(80.2), y: pctY(27.8), lit: true }, // Whitetail Wood Picnic Glade
      { x: pctX(24.0), y: pctY(26.8), lit: true }, // Rainbow Dash's Cloud Meadow
      { x: pctX(85.2), y: pctY(72.6), lit: true }  // Everfree Forest Border Clearing
    ];
    for (let ci = 0; ci < campfireTargets.length; ci++) {
      const ct = campfireTargets[ci];
      const isCampClear = (tx, ty) => isSpotClear(tx, ty + 24, 42, 54, false);
      let fx = ct.x, fy = ct.y, found = isCampClear(fx, fy);
      if (!found) {
        for (let rad = 16; rad <= 160 && !found; rad += 16) {
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            const tx = Math.round(ct.x + Math.cos(ang) * rad);
            const ty = Math.round(ct.y + Math.sin(ang) * rad);
            if (isCampClear(tx, ty)) {
              fx = tx; fy = ty; found = true;
              break;
            }
          }
        }
      }
      if (found) placeCampfire(fx, fy, ct.lit);
    }

    // ---------------------------------------------------------------------
    // 6. COZY NEIGHBORHOOD MICRO-SCENES (Horizontal + Vertical Picnic Tables, Gardens & Barrel Yards!)
    // ---------------------------------------------------------------------
    const microPicnics = [
      // West Town Park clearing (between Day Spa, Barnyard & NW cottages)
      { x: 35.6, y: 46.8, blanket: true, table: 'v', benchV: 'right', fence: true },
      // South-West Meadow Park (between SAA picket fence & Schoolhouse)
      { x: 29.8, y: 69.2, blanket: false, table: 'v_cloth', table2: 'cloth', fence: true },
      // Far North-West Sunny Pasture Clearing (north of SAA, west of Cloud Meadow)
      { x: 12.6, y: 19.6, blanket: true, table: 'cloth', table2: 'v', fence: true },
      // Whitetail Wood Autumn Picnic Glade (classic Pony Town horizontal + vertical pair!)
      { x: 80.2, y: 26.0, blanket: false, table: 'h', table2: 'v_cloth', fence: true },
      // Southern Meadow Park (south of Bowling Alley & Carousel Quarter)
      { x: 45.8, y: 89.2, blanket: true, table: 'v', table2: 'cloth', fence: false },
      // South-East Woodland Park Clearing (near Town Park Duck Pond)
      { x: 67.6, y: 78.6, blanket: true, table: 'v_cloth', benchV: 'left', fence: true },
      // North-Central Meadow Overlook (between Railway & Northern Cliffs)
      { x: 41.2, y: 13.9, blanket: false, table: 'h', table2: 'v', fence: false },
      // East Bank Riverside Meadow Garden (north of Fluttershy's Brook)
      { x: 76.2, y: 49.4, blanket: false, table: 'v', table2: 'cloth', fence: true }
    ];
    for (let mi = 0; mi < microPicnics.length; mi++) {
      const m = microPicnics[mi];
      const mx = pctX(m.x), my = pctY(m.y);
      if (m.blanket && isSpotClear(mx, my, 36, 26, false)) {
        placeProp('picnic_blanket_park', mx, my, {
          decal: true, noCollide: true,
          reserveBox: { x: mx - 52, y: my - 34, w: 104, h: 136 }
        });
        this.seats.push({ x: mx - 10, y: my + 2, lift: 1 });
      }
      if (m.table) {
        const tx = mx + (m.blanket ? 84 : 0);
        if (isSpotClear(tx, my, 34, 28, false)) {
          placePicnicTable(tx, my, m.table);
        }
      }
      if (m.table2) {
        const t2x = mx + (m.blanket ? -88 : 92);
        const t2y = my + 18;
        if (isSpotClear(t2x, t2y, 34, 28, false)) {
          placePicnicTable(t2x, t2y, m.table2);
        }
      }
      if (m.benchV) {
        const bvx = mx + (m.benchV === 'right' ? -62 : 62);
        if (isSpotClear(bvx, my + 8, 16, 26, false)) {
          placeBenchV(bvx, my + 8, m.benchV);
        }
      }
      if (m.fence) {
        if (isSpotClear(mx - 42, my - 46, 28, 12, false)) {
          placeProp('wood_fence_h', mx - 42, my - 46, { colW: 52, colH: 10, safeGuard: true, tightBox: true });
        }
        if (isSpotClear(mx + 22, my - 46, 28, 12, false)) {
          placeProp('wood_fence_h', mx + 22, my - 46, { colW: 52, colH: 10, safeGuard: true, tightBox: true });
        }
      }
      placeProp('flower_patch', mx - 38, my + 26, { decal: true, noCollide: true });
      placeProp('flower_patch', mx + 44, my + 24, { decal: true, noCollide: true });
      if (isSpotClear(mx - 54, my + 4, 14, 10, false)) {
        placeProp('ground_lantern', mx - 54, my + 4, { colW: 8, colH: 6, safeGuard: true, tightBox: true });
      }
      if (isSpotClear(mx + 56, my - 22, 18, 12, false)) {
        placeStump(mx + 56, my - 22);
      }
    }

    // Cozy Fenced Community Gardens & Merchant Barrel Nooks tucked into village edges!
    const gardenPlots = [
      [45.8, 39.2], [58.2, 41.2], [38.6, 56.6], [62.8, 66.8], [73.4, 37.8], [15.4, 24.8]
    ];
    for (const [gx, gy] of gardenPlots) {
      const x = pctX(gx), y = pctY(gy);
      if (!isSpotClear(x, y, 42, 28, false)) continue;
      placeProp('garden_bed', x - 26, y, { colW: 44, colH: 14, safeGuard: true, tightBox: true });
      placeProp('garden_bed', x + 28, y, { colW: 44, colH: 14, safeGuard: true, tightBox: true });
      placeProp('wood_fence_h', x, y - 24, { colW: 52, colH: 10, safeGuard: true, tightBox: true });
      placeProp('flower_patch', x, y + 20, { decal: true, noCollide: true });
    }

    // Rustic Crate & Barrel Crossroads Yards (like Pony Town's top-right barrel yard!)
    const barrelYards = [[57.6, 17.8], [64.6, 21.8], [29.6, 46.2], [72.6, 58.6]];
    for (const [bx, by] of barrelYards) {
      const x = pctX(bx), y = pctY(by);
      if (!isSpotClear(x, y, 38, 28, false)) continue;
      placeProp('cider_barrel', x - 18, y - 6, { colW: 16, colH: 10, safeGuard: true, tightBox: true });
      placeProp('cider_barrel', x - 4, y + 4, { colW: 16, colH: 10, safeGuard: true, tightBox: true });
      placeProp('wood_crate', x + 18, y - 4, { colW: 22, colH: 12, safeGuard: true, tightBox: true });
      placeProp('wood_fence_h', x, y - 24, { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    }

    // ---------------------------------------------------------------------
    // 6B. TOWN DISTRICT STONE WELL COVERAGE (~every 300px across all of Ponyville!)
    //     Scans the entire Town District (x: 31%..76%, y: 20%..84%) in staggered 280px cells
    //     and tucks a charming stone well into every neighborhood pocket lacking one nearby!
    // ---------------------------------------------------------------------
    {
      const existingWells = [];
      for (let i = 0; i < this.props.length; i++) {
        const pr = this.props[i];
        if (pr.key === 'well_stone' || pr.key === 'town_fountain') {
          existingWells.push({ x: pr.x, y: pr.y });
        }
      }
      const hasWellNear = (tx, ty, minD) => {
        for (let i = 0; i < existingWells.length; i++) {
          if (Math.hypot(tx - existingWells[i].x, ty - existingWells[i].y) < minD) return true;
        }
        return false;
      };
      const cellStep = 560;
      const xMin = pctX(31.5), xMax = pctX(75.5);
      const yMin = pctY(21.0), yMax = pctY(83.5);
      let rowIdx = 0;
      for (let wy = yMin; wy <= yMax; wy += cellStep, rowIdx++) {
        const rowOff = (rowIdx & 1) ? 260 : 0;
        for (let wx = xMin + rowOff; wx <= xMax; wx += cellStep) {
          if (hasWellNear(wx, wy, 560)) continue;
          let placed = null;
          for (let rad = 0; rad <= 135 && !placed; rad += 22) {
            const steps = rad === 0 ? 1 : 12;
            for (let a = 0; a < steps; a++) {
              const ang = (a / steps) * Math.PI * 2 + rowIdx * 0.4;
              const cx = Math.round(wx + Math.cos(ang) * rad);
              const cy = Math.round(wy + Math.sin(ang) * rad);
              if (cx < xMin - 40 || cx > xMax + 40 || cy < yMin - 40 || cy > yMax + 40) continue;
              // Keep Market Fair & Central Entertainment Quarter free of random village wells!
              if (cx >= pctX(48) && cx <= pctX(61) && cy >= pctY(39) && cy <= pctY(68)) continue;
              if (hasWellNear(cx, cy, 540)) continue;
              let inHeroRoof = false;
              for (let hi = 0; hi < heroRoofZones.length; hi++) {
                const hz = heroRoofZones[hi];
                if (cx > hz.x0 && cx < hz.x1 && cy > hz.y0 && cy < hz.y1) { inHeroRoof = true; break; }
              }
              if (inHeroRoof) continue;
              // Skip any candidate well tucked behind/within 110px above any cottage or placed building box!
              let behindBuilding = false;
              for (let ci = 0; ci < placedCottages.length; ci++) {
                const c = placedCottages[ci];
                const halfW = (c.fp ? c.fp.colW * 0.5 : 48) + 28;
                if (cx >= c.x - halfW && cx <= c.x + halfW && cy <= c.y && cy >= c.y - 110) {
                  behindBuilding = true;
                  break;
                }
              }
              if (behindBuilding) continue;
              for (let bi = 0; bi < placedBoxes.length; bi++) {
                const b = placedBoxes[bi];
                if (cx >= b.x - 12 && cx <= b.x + b.w + 12 && cy <= b.y + b.h && cy >= b.y - 110) {
                  behindBuilding = true;
                  break;
                }
              }
              if (behindBuilding) continue;
              if (!isSpotClear(cx, cy, 24, 18, false)) continue;
              placed = placeProp('well_stone', cx, cy, { colW: 28, colH: 16, safeGuard: true, tightBox: true });
              if (placed) {
                existingWells.push({ x: placed.x, y: placed.y });
                if (isSpotClear(placed.x + 22, placed.y + 4, 12, 10, false)) {
                  placeProp('flower_patch', placed.x + 22, placed.y + 4, { decal: true, noCollide: true });
                }
                break;
              }
            }
          }
        }
      }
    }

    const getTerrainCode = this.getTerrainCode.bind(this);
    placeGroves({ getTerrainCode, isSpotClear, placeProp, placeStump, placeTreeSafe });

    // Wait for all paved entrances and paths before resolving flower ground cover.
    const findFlowerSpot = (x, y, accepts) => {
      if (accepts(x, y)) return { x, y };
      for (let distance = 8; distance <= 48; distance += 8) {
        for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const px = x + dx * distance, py = y + dy * distance;
          if (accepts(px, py)) return { x: px, y: py };
        }
      }
      return null;
    };
    const flowersOnGrass = (x, y) => {
      for (const dx of [-16, -8, 0, 8, 16]) {
        for (const dy of [-8, -2, 4]) {
          if (!isGrassCode(this.getTerrainCode(x + dx, y + dy))) return false;
        }
      }
      return true;
    };
    const planterOnPaving = (x, y) =>
      !this.isBlocked(x, y, 16) && !boxHitsProtected(x - 12, y - 6, 24, 8, 18) &&
      [-12, 0, 12].every(dx => this.getTerrainCode(x + dx, y) === T_COBBLE);

    this.decals = this.decals.filter(flower => {
      if (flower.key !== 'flower_patch' || flowersOnGrass(flower.x, flower.y)) return true;
      if (this.getTerrainCode(flower.x, flower.y) === T_COBBLE) {
        const paved = findFlowerSpot(flower.x, flower.y, planterOnPaving);
        if (paved && placeProp('stone_planter', paved.x, paved.y, { colW: 24, colH: 8, tightBox: true })) return false;
      }
      const grassy = findFlowerSpot(flower.x, flower.y, (x, y) =>
        flowersOnGrass(x, y) && !this.isBlocked(x, y, 13));
      if (!grassy) return false;
      flower.x = grassy.x;
      flower.y = grassy.y;
      return true;
    });

    const zecoraHut = this.props.find(prop => prop.key === 'zecora_hut');
    placeUnderstory(zecoraHut, { decals: this.decals, isSpotClear, placeProp });
    placeForestUnderstory(zecoraHut, { props: this.props, decals: this.decals, getTerrainCode, boxHitsProtected, placeProp });

    // Sort static decals once for crisp layering
    this.decals.sort((a, b) => a.y - b.y);
  }

  return {
    populateWorld
  };
})(window);
