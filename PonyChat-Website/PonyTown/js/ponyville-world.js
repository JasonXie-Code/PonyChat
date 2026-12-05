(function (global) {
  'use strict';

  const {
    WORLD_W, WORLD_H, CHUNK_SIZE, MAX_CHUNKS, HASH_CELL, MINIMAP_STRIDE, SEASONS,
    normalizeSeason, T_MEADOW, T_ORCHARD, T_WHITETAIL, T_EVERFREE, T_ROAD, T_COBBLE,
    T_CARROT, T_BANK, T_WATER, T_RAIL, T_BRIDGE, pctX, pctY, clamp, smoothNoise,
    distSegSq, RIVER_SEGS, RAIL_SEGS, BRIDGES, findBridgeAt, PIERS, findPierAt,
    ROAD_SEGS, PONDS, COBBLE_YARDS, COBBLE_SEGS, DIRT_YARDS, DAM_POOL, getPalette,
    getBiomeCode, classifyPointWithLists, makeCanvas, LANDMARKS, ZONE_CENTERS
  } = PonyvilleTerrain;
  const { makeFallbackSprites } = PonyvilleFallbackSprites;
  const { CHUNK_HS, CHUNK_CS4, bakeGroundChunk } = PonyvilleGroundChunks;
  const { populateWorld } = PonyvillePopulation;

  // =========================================================================
  // PONYVILLE WORLD CLASS
  // =========================================================================
  class PonyvilleWorld {
    constructor(seasonArg) {
      this.w = WORLD_W;
      this.h = WORLD_H;
      this.season = normalizeSeason(seasonArg);
      this.winter = (this.season === 'winter');
      this.pal = getPalette(this.season);

      this.chunkCache = new Map();
      this._haloBuf = new Uint8Array(CHUNK_HS * CHUNK_HS);
      // Pre-allocated 75×75 coarse (4px-step) noise & O(N) chamfer distance buffers (zero GC per chunk!)
      this._coarseWobble = new Float32Array(CHUNK_CS4 * CHUNK_CS4);
      this._coarsePatch = new Float32Array(CHUNK_CS4 * CHUNK_CS4);
      this._coarseEdge = new Float32Array(CHUNK_CS4 * CHUNK_CS4);
      this._coarseBiome = new Uint8Array(CHUNK_CS4 * CHUNK_CS4);
      this._distGrass = new Uint8Array(CHUNK_HS * CHUNK_HS);
      this._distRoad = new Uint8Array(CHUNK_HS * CHUNK_HS);
      this._distCobble = new Uint8Array(CHUNK_HS * CHUNK_HS);
      this._brickTbl = new Uint8Array(40 * 50);

      this.sprites = {};
      this.fallbacks = {};

      this.props = [];
      this.decals = [];
      this.skyProps = [];
      this.colliders = [];
      this.colliderGrid = new Map();
      this.seats = [];
      this.lights = [];
      this.campfires = [];
      this.propPlacementConflicts = [];
      this.landmarks = LANDMARKS;
      this.bridges = BRIDGES;
      this.piers = PIERS;
      this.minimapCanvas = null;

      // Dynamic terrain lists (base static roads/plazas + per-building doorway pads & curved walkways)
      this._allRoads = ROAD_SEGS.slice();
      this._allCobbleYards = COBBLE_YARDS.slice();
      this._allCobbleSegs = COBBLE_SEGS.slice();
      this._allDirtYards = DIRT_YARDS.slice();

      this._rebuildSprites();
      this._populateWorld();
      this._bakeMinimap();
    }

    _rebuildSprites() {
      this.sprites = (global.PonyvilleBuildings && global.PonyvilleBuildings.createPonyvilleBuildings)
        ? global.PonyvilleBuildings.createPonyvilleBuildings(this.season)
        : {};
      this.fallbacks = makeFallbackSprites(this.season);
    }

    getSprite(key) {
      if (!key) return null;
      if (this.sprites[key]) return this.sprites[key];
      if (key.endsWith('_south_rail')) {
        const baseKey = key.slice(0, -11);
        const base = this.sprites[baseKey] || this.fallbacks[baseKey];
        if (base && base.southRail) return base.southRail;
      }
      if (this.fallbacks[key]) return this.fallbacks[key];
      if (key.startsWith('cottage_')) {
        return this.sprites.tudor_cream || this.fallbacks.tudor_cream || null;
      }
      if (key.startsWith('street_lamp_')) {
        return this.sprites.street_lamp || this.fallbacks.street_lamp || null;
      }
      if (key.startsWith('tree_') && (key.endsWith('_sm') || key.endsWith('_lg'))) {
        const base = key.slice(0, -3);
        return this.sprites[base] || this.fallbacks[base] || null;
      }
      return null;
    }

    setSeason(seasonArg) {
      const next = normalizeSeason(seasonArg);
      if (next === this.season) return;
      this.season = next;
      this.winter = (next === 'winter');
      this.pal = getPalette(this.season);
      this.chunkCache.clear();
      this._rebuildSprites();
      // Sync campfire prop keys with live lit state before refreshing sprites!
      if (this.campfires) {
        for (const cf of this.campfires) {
          if (cf && cf.prop) cf.prop.key = cf.lit ? 'campfire_lit' : 'campfire_unlit';
        }
      }
      // Refresh sprite references on all placed objects!
      for (const p of this.props) p.sprite = this.getSprite(p.key);
      for (const d of this.decals) d.sprite = this.getSprite(d.key);
      for (const s of this.skyProps) s.sprite = this.getSprite(s.key);
      this._bakeMinimap();
    }

    // -----------------------------------------------------------------------
    // LAZY 256×256 LRU CHUNK CACHE
    // -----------------------------------------------------------------------
    getChunk(cx, cy) {
      const key = (cy << 8) | cx;
      const existing = this.chunkCache.get(key);
      if (existing) {
        // Refresh MRU order
        this.chunkCache.delete(key);
        this.chunkCache.set(key, existing);
        return existing;
      }
      const canvas = this._bakeChunk(cx, cy);
      this.chunkCache.set(key, canvas);
      if (this.chunkCache.size > MAX_CHUNKS) {
        const oldestKey = this.chunkCache.keys().next().value;
        this.chunkCache.delete(oldestKey);
      }
      return canvas;
    }

    _bakeChunk(cx, cy) {
      return bakeGroundChunk.call(this, cx, cy);
    }

    // -----------------------------------------------------------------------
    // POPULATE CANONICAL S1–S3 LANDMARKS, M6 SIGNATURE YARDS, COTTAGES & GROVES
    // -----------------------------------------------------------------------
    _populateWorld() {
      populateWorld.call(this);
    }

    // -----------------------------------------------------------------------
    // O(1) SPATIAL HASH COLLISION & WALKABILITY
    // -----------------------------------------------------------------------
    isWater(x, y) {
      if (findBridgeAt(x, y, 4) || findPierAt(x, y, 3)) return false;
      const damD = Math.hypot((x - DAM_POOL.cx) / DAM_POOL.rx, (y - DAM_POOL.cy) / DAM_POOL.ry);
      if (damD < 0.98) return true;
      for (let i = 0; i < PONDS.length; i++) {
        const p = PONDS[i];
        if (x < p.minX || x > p.maxX || y < p.minY || y > p.maxY) continue;
        const d = Math.hypot((x - p.cx) / p.rx, (y - p.cy) / p.ry);
        if (d < 0.96) return true;
      }
      for (let i = 0; i < RIVER_SEGS.length; i++) {
        const s = RIVER_SEGS[i];
        if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue;
        const d2 = distSegSq(x, y, s.x1, s.y1, s.x2, s.y2);
        const lim = s.halfW - 3;
        if (d2 < lim * lim) return true;
      }
      return false;
    }

    getWaterSignedDist(x, y) {
      let waterDist = 9999;
      const damD = Math.hypot((x - DAM_POOL.cx) / DAM_POOL.rx, (y - DAM_POOL.cy) / DAM_POOL.ry);
      if (damD < 1.25) waterDist = Math.min(waterDist, (damD - 1.0) * 110);

      for (let i = 0; i < PONDS.length; i++) {
        const p = PONDS[i];
        if (x < p.minX || x > p.maxX || y < p.minY || y > p.maxY) continue;
        const d = Math.hypot((x - p.cx) / p.rx, (y - p.cy) / p.ry);
        if (d < 1.28) waterDist = Math.min(waterDist, (d - 1.0) * Math.min(p.rx, p.ry));
      }

      for (let i = 0; i < RIVER_SEGS.length; i++) {
        const s = RIVER_SEGS[i];
        if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue;
        const d = Math.sqrt(distSegSq(x, y, s.x1, s.y1, s.x2, s.y2)) - s.halfW;
        if (d < waterDist) waterDist = d;
      }

      if (waterDist > 60) return waterDist;
      const wobble =
        (smoothNoise(x, y, 24, 101) - 0.5) * 18 +
        (smoothNoise(x, y, 8, 202) - 0.5) * 6;
      return waterDist + wobble * 0.55;
    }

    isShallowWater(x, y) {
      // Entire river, brook & pond surface (outside bridges/piers) is fordable shallow wading water!
      return this.isWater(x, y);
    }

    isDeepWater() {
      // Ponies can wade directly across Ponyville's rivers & brooks!
      return false;
    }

    getTerrainCode(x, y) {
      return classifyPointWithLists(
        x, y, RIVER_SEGS, RAIL_SEGS, this._allRoads, BRIDGES,
        this._allCobbleYards, this._allCobbleSegs, this._allDirtYards
      );
    }

    isBlocked(x, y, radius, allowShallow) {
      const r = radius || 10;
      if (x < 32 || x > WORLD_W - 32 || y < 48 || y > WORLD_H - 28) return true;
      if (allowShallow ? this.isDeepWater(x, y) : this.isWater(x, y)) return true;

      const cx0 = Math.floor((x - r) / HASH_CELL);
      const cx1 = Math.floor((x + r) / HASH_CELL);
      const cy0 = Math.floor((y - r) / HASH_CELL);
      const cy1 = Math.floor((y + r) / HASH_CELL);

      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const bucket = this.colliderGrid.get((cy << 10) | cx);
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const b = bucket[i];
            if (x + r > b.x && x - r < b.x + b.w && y + r * 0.65 > b.y && y - r * 0.65 < b.y + b.h) {
              return true;
            }
          }
        }
      }
      return false;
    }

    resolveMove(oldX, oldY, newX, newY, radius, allowShallow) {
      const r = radius || 10;
      if (!this.isBlocked(newX, newY, r, allowShallow)) return { x: newX, y: newY, blocked: false };
      if (!this.isBlocked(newX, oldY, r, allowShallow)) return { x: newX, y: oldY, blocked: true };
      if (!this.isBlocked(oldX, newY, r, allowShallow)) return { x: oldX, y: newY, blocked: true };
      return { x: oldX, y: oldY, blocked: true };
    }

    // Finds closest walkable coordinate around (tx, ty) — used by minimap jump & safe spawn!
    findNearestWalkable(tx, ty, allowShallow) {
      const x0 = clamp(Math.round(tx), 48, WORLD_W - 48);
      const y0 = clamp(Math.round(ty), 64, WORLD_H - 48);
      if (!this.isBlocked(x0, y0, 10, !!allowShallow)) return { x: x0, y: y0 };
      for (let rad = 16; rad <= 320; rad += 16) {
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          const nx = clamp(Math.round(x0 + Math.cos(ang) * rad), 48, WORLD_W - 48);
          const ny = clamp(Math.round(y0 + Math.sin(ang) * rad), 64, WORLD_H - 48);
          if (!this.isBlocked(nx, ny, 10, !!allowShallow)) return { x: nx, y: ny };
        }
      }
      return { x: pctX(47), y: pctY(53) };
    }

    findNearestSeat(x, y, maxDist, canUse) {
      const lim = maxDist || 34;
      let best = null, bestD = lim;
      for (let i = 0; i < this.seats.length; i++) {
        const s = this.seats[i];
        const d = Math.hypot(x - s.x, y - s.y);
        if (d < bestD && (!canUse || canUse(s))) { bestD = d; best = s; }
      }
      return best;
    }

    // Compatibility alias
    findNearbySeat(x, y, maxDist) {
      return this.findNearestSeat(x, y, maxDist);
    }

    // -----------------------------------------------------------------------
    // LIVE ZONE DETECTOR
    // -----------------------------------------------------------------------
    getZoneAt(x, y) {
      for (let i = 0; i < ZONE_CENTERS.length; i++) {
        const z = ZONE_CENTERS[i];
        if (Math.hypot(x - z.x, y - z.y) <= z.r) {
          return { id: z.id, icon: z.icon, name: z.name };
        }
      }
      const b = getBiomeCode(x, y);
      if (b === T_EVERFREE) return { id: 'everfree', icon: '🌲', name: '永恒自由森林 · 迷雾深处' };
      if (b === T_WHITETAIL) return { id: 'whitetail', icon: '🍂', name: '白尾林 · 秋叶小径' };
      if (b === T_ORCHARD) return { id: 'orchard', icon: '🍎', name: '甜苹果园 · 苹果树林' };
      if (x > pctX(63)) return { id: 'east_town', icon: '🏡', name: '小马谷东岸街区' };
      return { id: 'ponyville', icon: '🌸', name: '小马谷镇区街道' };
    }

    // Compatibility alias
    getZoneInfo(x, y) {
      return this.getZoneAt(x, y);
    }

    // -----------------------------------------------------------------------
    // PRE-BAKED CRISP FULL-MAP MINIMAP (216 × 152, stride 25)
    // -----------------------------------------------------------------------
    _bakeMinimap() {
      const mw = Math.floor(WORLD_W / MINIMAP_STRIDE);
      const mh = Math.floor(WORLD_H / MINIMAP_STRIDE);
      const { c, ctx } = makeCanvas(mw, mh);
      const img = ctx.createImageData(mw, mh);
      const data = img.data;
      const P = this.pal;

      for (let my = 0; my < mh; my++) {
        const wy = (my + 0.5) * MINIMAP_STRIDE;
        for (let mx = 0; mx < mw; mx++) {
          const wx = (mx + 0.5) * MINIMAP_STRIDE;
          const code = this.getTerrainCode(wx, wy);
          let rgb;
          if (code === T_WATER) rgb = P.water2;
          else if (code === T_BANK) rgb = P.bank1;
          else if (code === T_BRIDGE) rgb = P.woodDeck1;
          else if (code === T_RAIL) rgb = P.railDark;
          else if (code === T_COBBLE) rgb = P.cobble1;
          else if (code === T_ROAD) rgb = P.road1;
          else if (code === T_CARROT) rgb = P.carrotSoil1;
          else if (code === T_ORCHARD) rgb = P.orchard2;
          else if (code === T_WHITETAIL) rgb = P.whitetail2;
          else if (code === T_EVERFREE) rgb = P.everfree2;
          else rgb = P.meadow2;

          const idx = (my * mw + mx) * 4;
          data[idx] = rgb[0];
          data[idx + 1] = rgb[1];
          data[idx + 2] = rgb[2];
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);

      // Subtle seasonal tree grove canopy & cliff ridge shading on minimap (just like official Pony Town!)
      const mmSeason = this.season;
      for (let i = 0; i < this.props.length; i++) {
        const pr = this.props[i];
        const k = pr.key;
        const rx = Math.round(pr.x / MINIMAP_STRIDE);
        const ry = Math.round(pr.y / MINIMAP_STRIDE);
        const isLgTree = k.endsWith('_lg');
        const isSmTree = k.endsWith('_sm');
        const tSz = isLgTree ? 4 : (isSmTree ? 2 : 3);
        const tOx = isLgTree ? -2 : -1;
        const tOy = isLgTree ? -3 : (isSmTree ? -1 : -2);
        if (k === 'tree_pine' || k === 'tree_pine_sm' || k === 'tree_pine_lg') {
          ctx.fillStyle = mmSeason === 'winter' ? 'rgba(92, 134, 152, 0.62)' : (mmSeason === 'autumn' ? 'rgba(38, 86, 58, 0.68)' : 'rgba(34, 92, 56, 0.68)');
          ctx.fillRect(rx + tOx, ry + tOy, tSz, tSz);
        } else if (k === 'tree_whitetail' || k === 'tree_whitetail_sm' || k === 'tree_whitetail_lg') {
          ctx.fillStyle = mmSeason === 'winter' ? 'rgba(186, 148, 114, 0.58)'
            : (mmSeason === 'spring' ? 'rgba(132, 204, 78, 0.66)'
              : (mmSeason === 'autumn' ? 'rgba(218, 76, 38, 0.78)' : 'rgba(218, 122, 46, 0.72)'));
          ctx.fillRect(rx + tOx, ry + tOy, tSz, tSz);
        } else if (k === 'tree_everfree' || k === 'tree_everfree_sm' || k === 'tree_everfree_lg') {
          ctx.fillStyle = mmSeason === 'autumn' ? 'rgba(68, 54, 58, 0.78)' : 'rgba(22, 56, 60, 0.78)';
          ctx.fillRect(rx + tOx, ry + tOy, tSz, tSz);
        } else if (k === 'tree_blossom_white' || k === 'tree_blossom_white_sm' || k === 'tree_blossom_white_lg') {
          ctx.fillStyle = mmSeason === 'winter' ? 'rgba(130, 168, 196, 0.50)'
            : (mmSeason === 'spring' ? 'rgba(255, 224, 238, 0.72)'
              : (mmSeason === 'autumn' ? 'rgba(238, 180, 44, 0.74)' : 'rgba(54, 130, 52, 0.58)'));
          ctx.fillRect(rx + tOx, ry + tOy, tSz, tSz);
        } else if (k === 'tree_blossom' || k === 'tree_blossom_sm' || k === 'tree_blossom_lg') {
          ctx.fillStyle = mmSeason === 'winter' ? 'rgba(130, 168, 196, 0.50)'
            : (mmSeason === 'spring' ? 'rgba(255, 142, 198, 0.76)'
              : (mmSeason === 'autumn' ? 'rgba(214, 62, 42, 0.76)' : 'rgba(54, 130, 52, 0.58)'));
          ctx.fillRect(rx + tOx, ry + tOy, tSz, tSz);
        } else if (k === 'tree_green' || k === 'tree_green_sm' || k === 'tree_green_lg' ||
                   k.startsWith('tree_apple')) {
          ctx.fillStyle = mmSeason === 'winter' ? 'rgba(130, 168, 196, 0.50)'
            : (mmSeason === 'spring' ? 'rgba(72, 178, 64, 0.62)'
              : (mmSeason === 'autumn' ? 'rgba(224, 118, 38, 0.72)' : 'rgba(54, 130, 52, 0.58)'));
          ctx.fillRect(rx + tOx, ry + tOy, tSz, tSz);
        } else if (k === 'cliff_ledge_h' || k === 'cliff_ledge_diag_l' || k === 'cliff_ledge_diag_r') {
          ctx.fillStyle = 'rgba(96, 100, 112, 0.78)';
          ctx.fillRect(rx - 2, ry - 1, 5, 2);
        }
      }

      // Subtle building footprints on minimap
      ctx.fillStyle = 'rgba(72, 48, 42, 0.62)';
      for (let i = 0; i < this.colliders.length; i++) {
        const col = this.colliders[i];
        if (col.w < 44 || col.tag.startsWith('cliff_') || col.tag.startsWith('picket_') || col.tag.startsWith('wood_fence') || col.tag.startsWith('stone_wall')) continue;
        const rx = Math.round(col.x / MINIMAP_STRIDE);
        const ry = Math.round(col.y / MINIMAP_STRIDE);
        const rw = Math.max(2, Math.round(col.w / MINIMAP_STRIDE));
        const rh = Math.max(2, Math.round(col.h / MINIMAP_STRIDE));
        ctx.fillRect(rx, ry, rw, rh);
      }

      // Bright Landmark Dots (Mane 6 homes larger + dark rim!)
      for (const lm of LANDMARKS) {
        const lx = Math.round(lm.x / MINIMAP_STRIDE);
        const ly = Math.round(lm.y / MINIMAP_STRIDE);
        const sz = lm.m6 || lm.id === 'town_hall' ? 4 : 3;
        ctx.fillStyle = '#1d2230';
        ctx.fillRect(lx - 1, ly - 1, sz + 2, sz + 2);
        ctx.fillStyle = lm.color || '#ffe169';
        ctx.fillRect(lx, ly, sz, sz);
      }

      this.minimapCanvas = c;
    }
  }

  global.PonyvilleWorld = {
    WORLD_W,
    WORLD_H,
    CHUNK_SIZE,
    MINIMAP_STRIDE,
    SEASONS,
    normalizeSeason,
    T_MEADOW, T_ORCHARD, T_WHITETAIL, T_EVERFREE,
    T_ROAD, T_COBBLE, T_CARROT, T_BANK, T_WATER, T_RAIL, T_BRIDGE,
    pctX,
    pctY,
    LANDMARKS,
    BRIDGES,
    PIERS,
    PonyvilleWorld
  };
})(window);
