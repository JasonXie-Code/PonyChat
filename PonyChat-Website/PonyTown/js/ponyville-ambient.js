(function (global) {
  'use strict';

  // =========================================================================
  // PONYVILLE LIVING AMBIENT ECOSYSTEM (Strictly 1:1 Logical Pixels, 60fps!)
  // - 26 World-Space Butterflies (wander, perch, startle away from player)
  // - 9 Pond Ducks & Ducklings across all 3 Ponds (mother + 2 ducklings, V-wakes)
  // - 16 Ground Songbirds (bluebird, robin, finch, winter cardinal) + 3 Sky Flocks
  // - Jumping River Fish & Expanding Water Surface Rings
  // - World-Space Tree Shedding (sakura / dandelion / spinning maple) & Breeze Wisps
  // - Wind-Swaying Meadow Grass Blades & Micro-Blossoms (chunk-cached, 0 terrain lag!)
  // - 24 Dusk & Night World Fireflies (with dynamic glow lights!) & Street-Lamp Moths
  // =========================================================================

  const BUTTERFLY_PALS = [
    { main: '#7ae0ff', hi: '#d9f8ff' },
    { main: '#ff94cc', hi: '#ffd9ef' },
    { main: '#ffe459', hi: '#fff8bf' },
    { main: '#ff9f43', hi: '#ffddb3' },
    { main: '#cfa6ff', hi: '#efe0ff' },
    { main: '#88f0b4', hi: '#d6ffea' }
  ];

  const SONGBIRD_SPECIES = {
    bluebird: {
      back: '#52b2f5', hi: '#94dcff', wing: '#3782c4',
      breast: '#fff4dc', head: '#52b2f5', beak: '#f2a83b', crest: null, mask: null
    },
    robin: {
      back: '#5e4c47', hi: '#826c64', wing: '#423532',
      breast: '#eb6b34', head: '#473a36', beak: '#f2c44d', crest: null, mask: null
    },
    finch: {
      back: '#ffe047', hi: '#fff6a6', wing: '#524933',
      breast: '#ffe866', head: '#ffe047', beak: '#e89c3a', crest: null, mask: null
    },
    cardinal: {
      back: '#e02d3c', hi: '#ff5c6a', wing: '#a81d2a',
      breast: '#eb3847', head: '#e02d3c', beak: '#ff9c38', crest: '#ff5c6a', mask: '#2b1820'
    }
  };

  const GRASS_SEASON_PALS = {
    spring: {
      base: '#5ca14f', tip: '#a2df8e',
      blooms: ['#ffd6eb', '#fff5a8', '#ffffff', '#b8ebff']
    },
    summer: {
      base: '#549438', tip: '#9ee079',
      blooms: ['#fff6a1', '#ffffff', '#ffd4e8']
    },
    autumn: {
      base: '#916b2b', tip: '#e3be6d',
      blooms: ['#f0be42', '#e68a38', '#f5dca4']
    }
  };

  const GRASS_CELL = 36;
  const GRASS_CHUNK = 256;
  const MAX_GRASS_CHUNKS = 96;

  function getTerrainModule() {
    if (typeof PonyvilleTerrain !== 'undefined') return PonyvilleTerrain;
    return global.PonyvilleTerrain || {};
  }

  function normalizeSeason(s) {
    const T = getTerrainModule();
    if (T.normalizeSeason) {
      return T.normalizeSeason(s);
    }
    if (s === true || s === 'winter') return 'winter';
    if (s === 'spring') return 'spring';
    if (s === 'autumn' || s === 'fall') return 'autumn';
    return 'summer';
  }

  function hash2(x, y, seed) {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((seed || 0) | 0, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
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

  // Mirrored crisp integer fillRect relative to anchor (ox, oy)
  function fillMirrored(pctx, ox, oy, dir, dx, dy, w, h) {
    const x = dir >= 0 ? (ox + dx) : (ox - dx - w);
    pctx.fillRect(x, oy + dy, w, h);
  }

  class AmbientEcosystem {
    constructor(world) {
      this.world = world;
      this.season = normalizeSeason(world && world.season);
      this.timeIdx = 0;
      this.time = 0;

      const T = getTerrainModule();
      this.worldW = (world && world.w) || T.WORLD_W || 5400;
      this.worldH = (world && world.h) || T.WORLD_H || 3800;
      this._T_MEADOW = T.T_MEADOW !== undefined ? T.T_MEADOW : 0;
      this._T_ORCHARD = T.T_ORCHARD !== undefined ? T.T_ORCHARD : 1;
      this._ponds = T.PONDS || [];
      this._landmarks = T.LANDMARKS || (world && world.landmarks) || [];

      this._landmarkById = Object.create(null);
      for (let i = 0; i < this._landmarks.length; i++) {
        this._landmarkById[this._landmarks[i].id] = this._landmarks[i];
      }

      // Dynamic particle & event lists
      this.waterRings = [];
      this.jumpingFish = [];
      this.fishSplashes = [];
      this.treeParticles = [];
      this.breezeWisps = [];

      // Timers
      this._waterEventTimer = 0.8;
      this._treeShedTimer = 0.35;
      this._wispTimer = 2.4;

      // Lazy 256×256 chunk cache for wind-swaying meadow grass tufts
      this._grassCache = new Map();

      // Index world props & initialize deterministic living creatures
      this._indexWorldProps();
      this._initButterflies();
      this._initPondDucks();
      this._initSongbirds();
      this._initSkyFlocks();
      this._initFireflies();
      this._initLampMoths();
    }

    _lm(id, fallbackPctX, fallbackPctY) {
      const lm = this._landmarkById[id];
      if (lm) return { x: lm.x, y: lm.y };
      return {
        x: Math.round((fallbackPctX / 100) * this.worldW),
        y: Math.round((fallbackPctY / 100) * this.worldH)
      };
    }

    _isSafeLand(x, y) {
      if (x < 64 || x > this.worldW - 64 || y < 64 || y > this.worldH - 64) return false;
      if (this.world && this.world.isWater && this.world.isWater(x, y)) return false;
      return true;
    }

    _indexWorldProps() {
      this._sheddingTrees = [];
      this._flowerAnchors = [];
      this._benchAnchors = [];
      this._lampPositions = [];

      const props = (this.world && this.world.props) || [];
      const decals = (this.world && this.world.decals) || [];

      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        const k = p.key || '';
        if (k.startsWith('tree_blossom') || k.startsWith('tree_whitetail') ||
            k.startsWith('tree_apple') || k.startsWith('tree_green')) {
          const sp = p.sprite;
          const anchorY = sp ? (sp.anchorY || 72) : 72;
          const sprW = (sp && sp.canvas) ? sp.canvas.width : 64;
          this._sheddingTrees.push({
            x: p.x,
            y: p.y,
            key: k,
            canopyY: p.y - Math.round(anchorY * 0.66),
            canopyRx: Math.max(14, Math.round(sprW * 0.34))
          });
        } else if (k === 'bench_classic' || k === 'bench_v_left' || k === 'bench_v_right') {
          this._benchAnchors.push({ x: p.x, y: p.y });
        } else if (k === 'street_lamp') {
          const sp = p.sprite;
          if (sp && sp.glowPoints && sp.glowPoints.length) {
            const gp = sp.glowPoints[0];
            this._lampPositions.push({
              x: p.x - sp.anchorX + gp.x,
              y: p.y - sp.anchorY + gp.y
            });
          } else {
            this._lampPositions.push({ x: p.x, y: p.y - 46 });
          }
        } else if (k === 'flower_patch' || k === 'stone_planter' || k === 'garden_bed') {
          this._flowerAnchors.push({ x: p.x, y: p.y });
        }
      }

      for (let i = 0; i < decals.length; i++) {
        const d = decals[i];
        if (d.key === 'flower_patch') {
          this._flowerAnchors.push({ x: d.x, y: d.y });
        }
      }

      // Fallback lamp discovery from world.lights if no street_lamp props found
      if (!this._lampPositions.length && this.world && this.world.lights) {
        for (let i = 0; i < this.world.lights.length; i++) {
          const lt = this.world.lights[i];
          if (lt.flicker && lt.r >= 50) {
            this._lampPositions.push({ x: lt.x, y: lt.y });
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // 1. WORLD-SPACE BUTTERFLIES (~26)
    // -----------------------------------------------------------------------
    _initButterflies() {
      this.butterflies = [];
      const seeds = [];

      const carousel = this._lm('carousel', 49, 75.4);
      const sugarcube = this._lm('sugarcube', 55.4, 62.4);
      const fluttershy = this._lm('fluttershy_cottage', 77.5, 67.2);
      const townHall = this._lm('town_hall', 47, 53);
      const goldenOak = this._lm('golden_oak', 52.1, 34.2);
      const saa = this._lm('saa_barn', 19.6, 56.5);
      const cloudMeadow = this._lm('cloudominium', 24.2, 25.6);

      // Signature Ponyville garden spots
      const curated = [
        [carousel.x - 42, carousel.y - 42],
        [carousel.x + 48, carousel.y - 34],
        [sugarcube.x - 52, sugarcube.y - 26],
        [sugarcube.x + 56, sugarcube.y - 18],
        [fluttershy.x - 46, fluttershy.y - 52],
        [fluttershy.x + 54, fluttershy.y - 38],
        [fluttershy.x + 18, fluttershy.y - 98],
        [fluttershy.x - 68, fluttershy.y + 24],
        [townHall.x - 62, townHall.y - 48],
        [townHall.x + 68, townHall.y - 42],
        [townHall.x + 12, townHall.y + 32],
        [goldenOak.x - 54, goldenOak.y - 34],
        [goldenOak.x + 62, goldenOak.y - 26],
        [saa.x + 88, saa.y - 42],
        [saa.x + 145, saa.y + 82],
        [saa.x - 72, saa.y - 95],
        [cloudMeadow.x - 42, cloudMeadow.y - 28],
        [cloudMeadow.x + 54, cloudMeadow.y - 20]
      ];
      for (let i = 0; i < curated.length; i++) {
        const [x, y] = curated[i];
        if (this._isSafeLand(x, y)) seeds.push({ x, y });
      }

      // Fill up to 26 using distributed flower patches across the whole map
      const flowers = this._flowerAnchors;
      if (flowers.length) {
        const stride = Math.max(1, Math.floor(flowers.length / 22));
        for (let i = 0; i < flowers.length && seeds.length < 26; i += stride) {
          const f = flowers[i];
          if (!this._isSafeLand(f.x, f.y)) continue;
          let tooClose = false;
          for (let j = 0; j < seeds.length; j++) {
            if (Math.hypot(seeds[j].x - f.x, seeds[j].y - f.y) < 120) {
              tooClose = true;
              break;
            }
          }
          if (!tooClose) seeds.push({ x: f.x, y: f.y });
        }
      }

      for (let i = 0; i < seeds.length; i++) {
        const anchor = seeds[i];
        const pal = BUTTERFLY_PALS[i % BUTTERFLY_PALS.length];
        const r1 = hash2(i, 1, 101);
        const r2 = hash2(i, 2, 107);
        const r3 = hash2(i, 3, 113);
        const phase = r1 * Math.PI * 2;
        const ampX = 22 + r2 * 22;
        const ampY = 14 + r3 * 16;
        const bx = anchor.x + Math.sin(phase) * ampX;
        const by = anchor.y + Math.sin(phase * 2) * ampY * 0.6;
        this.butterflies.push({
          type: 'butterfly',
          homeX: anchor.x,
          homeY: anchor.y,
          x: bx,
          y: by,
          z: 8 + r2 * 5,
          vx: 0,
          vy: 0,
          mainCol: pal.main,
          hiCol: pal.hi,
          seed: r1 * 17 + i * 0.73,
          phase,
          speed: 0.55 + r2 * 0.35,
          ampX,
          ampY,
          state: r3 < 0.25 ? 'perch' : 'wander',
          stateTimer: r3 < 0.25 ? (1.6 + r1 * 1.6) : (3.5 + r1 * 4.5)
        });
      }
    }

    // -----------------------------------------------------------------------
    // 2. POND DUCKS & DUCKLINGS (All 3 Ponds: 1 Mother + 2 Ducklings Each = 9)
    // -----------------------------------------------------------------------
    _initPondDucks() {
      this.duckFamilies = [];
      for (let pi = 0; pi < this._ponds.length; pi++) {
        const pond = this._ponds[pi];
        const dir = (pi % 2 === 0) ? 1 : -1;
        const theta0 = hash2(pi, 5, 211) * Math.PI * 2;
        const rx = pond.rx * 0.55;
        const ry = pond.ry * 0.50;
        const fam = {
          pond,
          rx,
          ry,
          dir,
          omega: dir * (0.27 + pi * 0.03),
          theta: theta0,
          wobPhase: pi * 2.1,
          wakeTimer: 0.15,
          wakeRipples: [],
          birds: []
        };
        for (let bi = 0; bi < 3; bi++) {
          const lag = bi === 0 ? 0 : (bi === 1 ? 0.26 : 0.48);
          const pos = this._pondOrbitPos(fam, theta0 - dir * lag, bi, 0);
          const nextPos = this._pondOrbitPos(fam, theta0 - dir * lag + dir * 0.05, bi, 0);
          fam.birds.push({
            isMother: bi === 0,
            lag,
            idx: bi,
            x: pos.x,
            y: pos.y,
            facingRight: nextPos.x >= pos.x,
            bobTimer: 0,
            nextBob: 3.5 + hash2(pi, bi, 223) * 5.5
          });
        }
        fam._sorted = fam.birds.slice();
        this.duckFamilies.push(fam);
      }
    }

    _pondOrbitPos(fam, angle, birdIdx, time) {
      const wob = 1 + 0.08 * Math.sin(angle * 2 + fam.wobPhase);
      const sway = birdIdx === 0 ? 0 : Math.sin(time * 2.4 + birdIdx * 1.9) * 2.4;
      const x = fam.pond.cx + Math.cos(angle) * fam.rx * wob;
      const y = fam.pond.cy + Math.sin(angle) * fam.ry * wob + sway;
      return { x, y };
    }

    // -----------------------------------------------------------------------
    // 3. GROUND/PARK SONGBIRDS (~16) & HIGH-FLYING FLOCKS (3)
    // -----------------------------------------------------------------------
    _initSongbirds() {
      this.songbirds = [];
      const anchors = [];

      const carousel = this._lm('carousel', 49, 75.4);
      const townHall = this._lm('town_hall', 47, 53);
      const fluttershy = this._lm('fluttershy_cottage', 77.5, 67.2);
      const goldenOak = this._lm('golden_oak', 52.1, 34.2);
      const saa = this._lm('saa_barn', 19.6, 56.5);
      const sugarcube = this._lm('sugarcube', 55.4, 62.4);
      const schoolhouse = this._lm('schoolhouse', 37, 75.4);
      const whitetail = this._lm('whitetail', 76, 23.5);
      const cloudMeadow = this._lm('cloudominium', 24.2, 25.6);

      const curated = [
        [townHall.x - 44, townHall.y + 18],
        [townHall.x + 56, townHall.y - 12],
        [carousel.x + 68, carousel.y - 14],
        [fluttershy.x - 52, fluttershy.y - 34],
        [fluttershy.x + 42, fluttershy.y + 18],
        [goldenOak.x - 42, goldenOak.y + 8],
        [saa.x + 62, saa.y - 68],
        [saa.x - 86, saa.y + 42],
        [sugarcube.x - 46, sugarcube.y + 22],
        [schoolhouse.x - 56, schoolhouse.y - 16],
        [whitetail.x + 18, whitetail.y + 14],
        [cloudMeadow.x + 48, cloudMeadow.y + 12]
      ];
      for (let i = 0; i < curated.length; i++) {
        const [x, y] = curated[i];
        if (this._isSafeLand(x, y)) anchors.push({ x, y });
      }

      // Add bench-side perches to reach 16 songbirds across Ponyville
      const benches = this._benchAnchors;
      if (benches.length) {
        const stride = Math.max(1, Math.floor(benches.length / 8));
        for (let i = 0; i < benches.length && anchors.length < 16; i += stride) {
          const b = benches[i];
          const px = b.x + ((i % 2 === 0) ? 18 : -18);
          const py = b.y + 10;
          if (!this._isSafeLand(px, py)) continue;
          let tooClose = false;
          for (let j = 0; j < anchors.length; j++) {
            if (Math.hypot(anchors[j].x - px, anchors[j].y - py) < 150) {
              tooClose = true;
              break;
            }
          }
          if (!tooClose) anchors.push({ x: px, y: py });
        }
      }

      const speciesOrder = ['bluebird', 'robin', 'finch', 'cardinal'];
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        const r1 = hash2(i, 1, 307);
        const r2 = hash2(i, 2, 311);
        const r3 = hash2(i, 3, 313);
        const baseSpecies = speciesOrder[i % speciesOrder.length];
        this.songbirds.push({
          type: 'songbird',
          homeX: a.x,
          homeY: a.y,
          x: a.x,
          y: a.y,
          z: 0,
          facingRight: r1 > 0.5,
          baseSpecies,
          winterCardinal: (baseSpecies === 'cardinal' || i % 2 === 1),
          seed: r1 * 13 + i * 1.1,
          state: 'idle', // 'idle' | 'hop' | 'fly_away'
          stateTimer: 1.2 + r2 * 2.8,
          peckTimer: 0,
          // Hop params
          hopStartX: a.x,
          hopStartY: a.y,
          hopEndX: a.x,
          hopEndY: a.y,
          hopT: 0,
          hopDur: 0.28,
          hopsLeft: 0,
          // Flight params
          flyStartX: a.x,
          flyStartY: a.y,
          flyEndX: a.x,
          flyEndY: a.y,
          flyT: 0,
          flyDur: 2.2,
          flyApex: 50
        });
      }
    }

    _initSkyFlocks() {
      this.skyFlocks = [];
      for (let i = 0; i < 3; i++) {
        const r1 = hash2(i, 1, 401);
        const r2 = hash2(i, 2, 409);
        const count = (i === 1) ? 3 : 2;
        const members = [];
        for (let m = 0; m < count; m++) {
          members.push({
            ox: m === 0 ? 0 : (m === 1 ? -11 : -13),
            oy: m === 0 ? 0 : (m === 1 ? -6 : 7),
            phase: m * 1.7 + i * 2.3
          });
        }
        const goEast = i !== 2;
        this.skyFlocks.push({
          x: this.worldW * (0.28 + i * 0.22),
          y: this.worldH * (0.26 + r1 * 0.44),
          vx: (goEast ? 1 : -1) * (24 + r2 * 10),
          vy: (i % 2 === 0 ? -1 : 1) * (7 + r1 * 6),
          cooldown: i * 3.5,
          active: i === 0,
          members
        });
      }
    }

    // -----------------------------------------------------------------------
    // 7. DUSK & NIGHT WORLD FIREFLIES (~24) & STREET-LAMP MOTHS
    // -----------------------------------------------------------------------
    _initFireflies() {
      this.fireflies = [];
      const spots = [];

      // Ponds (8 fireflies total across 3 ponds)
      for (let pi = 0; pi < this._ponds.length; pi++) {
        const p = this._ponds[pi];
        const n = pi < 2 ? 3 : 2;
        for (let k = 0; k < n; k++) {
          const ang = (k / n) * Math.PI * 2 + pi * 0.8;
          spots.push({
            x: p.cx + Math.cos(ang) * (p.rx + 18),
            y: p.cy + Math.sin(ang) * (p.ry + 14),
            everfree: false
          });
        }
      }

      const fluttershy = this._lm('fluttershy_cottage', 77.5, 67.2);
      const zecora = this._lm('zecora_hut', 89.5, 80.2);
      const goldenOak = this._lm('golden_oak', 52.1, 34.2);
      const townHall = this._lm('town_hall', 47, 53);
      const cloudMeadow = this._lm('cloudominium', 24.2, 25.6);
      const whitetail = this._lm('whitetail', 76, 23.5);
      const carousel = this._lm('carousel', 49, 75.4);

      // Fluttershy's Cottage & Brookside (4)
      spots.push({ x: fluttershy.x - 56, y: fluttershy.y - 44, everfree: false });
      spots.push({ x: fluttershy.x + 58, y: fluttershy.y - 36, everfree: false });
      spots.push({ x: fluttershy.x - 18, y: fluttershy.y - 96, everfree: false });
      spots.push({ x: fluttershy.x + 42, y: fluttershy.y + 42, everfree: false });

      // Everfree Forest & Zecora's Hut — mystical Everfree cyan! (5)
      spots.push({ x: zecora.x - 58, y: zecora.y - 52, everfree: true });
      spots.push({ x: zecora.x + 48, y: zecora.y - 68, everfree: true });
      spots.push({ x: zecora.x - 108, y: zecora.y - 12, everfree: true });
      spots.push({ x: zecora.x + 16, y: zecora.y + 38, everfree: true });
      spots.push({ x: Math.round(this.worldW * 0.85), y: Math.round(this.worldH * 0.75), everfree: true });

      // Golden Oak Library oak grove (3)
      spots.push({ x: goldenOak.x - 62, y: goldenOak.y - 56, everfree: false });
      spots.push({ x: goldenOak.x + 68, y: goldenOak.y - 48, everfree: false });
      spots.push({ x: goldenOak.x + 22, y: goldenOak.y + 24, everfree: false });

      // Ponyville Parks & Gardens (4) -> 24 total!
      spots.push({ x: cloudMeadow.x - 48, y: cloudMeadow.y - 18, everfree: false });
      spots.push({ x: townHall.x - 76, y: townHall.y - 36, everfree: false });
      spots.push({ x: whitetail.x + 28, y: whitetail.y + 26, everfree: false });
      spots.push({ x: carousel.x - 62, y: carousel.y + 24, everfree: false });

      for (let i = 0; i < spots.length; i++) {
        const s = spots[i];
        const r1 = hash2(i, 1, 503);
        const r2 = hash2(i, 2, 509);
        const r3 = hash2(i, 3, 521);
        this.fireflies.push({
          homeX: s.x,
          homeY: s.y,
          x: s.x,
          y: s.y,
          hex: s.everfree ? '#7effe2' : '#e8ff78',
          rgb: s.everfree ? '126, 255, 226' : '232, 255, 120',
          driftPhase: r1 * Math.PI * 2,
          driftSpeedX: 0.42 + r2 * 0.38,
          driftSpeedY: 0.56 + r3 * 0.42,
          ampX: 16 + r1 * 18,
          ampY: 11 + r2 * 12,
          pulsePhase: r3 * Math.PI * 2,
          pulseSpeed: 1.65 + r1 * 1.15
        });
      }
    }

    _initLampMoths() {
      this.lampMoths = [];
      for (let i = 0; i < this._lampPositions.length; i++) {
        const lp = this._lampPositions[i];
        for (let m = 0; m < 2; m++) {
          const r1 = hash2(i, m, 601);
          const r2 = hash2(i, m + 7, 607);
          const dir = (m === 0) ? 1 : -1;
          this.lampMoths.push({
            lx: lp.x,
            ly: lp.y,
            rx: 5 + r1 * 6,
            ry: 3 + r2 * 3.5,
            speed: dir * (3.2 + r1 * 2.2),
            phase: r2 * Math.PI * 2,
            flutterSeed: r1 * 19 + m * 5.1,
            col: m === 0 ? '#fff0c2' : '#ebd9b0'
          });
        }
      }
    }

    // -----------------------------------------------------------------------
    // PUBLIC API: SEASON SWITCH
    // -----------------------------------------------------------------------
    setSeason(season) {
      const next = normalizeSeason(season);
      if (next === this.season) return;
      this.season = next;
      // Clear out-of-season airborne tree particles cleanly
      this.treeParticles.length = 0;
    }

    // -----------------------------------------------------------------------
    // PUBLIC API: UPDATE (60fps, Lightweight & Camera-Aware)
    // -----------------------------------------------------------------------
    update(dt, camX, camY, viewW, viewH, player, timeIdx) {
      const step = Math.min(0.05, Math.max(0, dt || 0));
      this.time += step;
      this.timeIdx = timeIdx !== undefined ? timeIdx : 0;

      const vw = viewW || 480;
      const vh = viewH || 300;
      const camLeft = camX - vw * 0.5;
      const camTop = camY - vh * 0.5;

      this._updateButterflies(step, player);
      this._updatePondDucks(step);
      this._updateSongbirds(step, player);
      this._updateSkyFlocks(step, camX, camY, vw, vh);
      this._updateWaterLife(step, camLeft, camTop, vw, vh);
      this._updateTreeShedding(step, camLeft, camTop, vw, vh);
      this._updateBreezeWisps(step, camLeft, camTop, vw, vh);
      if (this.timeIdx >= 1) {
        this._updateFireflies();
      }
    }

    _updateButterflies(dt, player) {
      if (this.season === 'winter' || this.timeIdx >= 2) return;
      const hasPlayer = !!(player && player.x !== undefined && player.y !== undefined);
      const px = hasPlayer ? player.x : -99999;
      const py = hasPlayer ? player.y : -99999;

      for (let i = 0; i < this.butterflies.length; i++) {
        const b = this.butterflies[i];

        // Startle gently away if player walks within 32px
        if (hasPlayer && b.state !== 'startle') {
          const dx = b.x - px;
          const dy = b.y - py;
          const d2 = dx * dx + dy * dy;
          if (d2 < 32 * 32) {
            const dist = Math.sqrt(d2) || 1;
            const spd = 40 + (hash2(i, Math.floor(this.time * 10), 701) * 14);
            b.vx = (dx / dist) * spd + (Math.random() - 0.5) * 14;
            b.vy = (dy / dist) * spd + (Math.random() - 0.5) * 14;
            b.state = 'startle';
            b.stateTimer = 1.15 + Math.random() * 0.45;
          }
        }

        b.stateTimer -= dt;

        if (b.state === 'startle') {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vx *= Math.max(0.75, 1 - 1.4 * dt);
          b.vy *= Math.max(0.75, 1 - 1.4 * dt);
          const targetZ = 15 + Math.sin(this.time * 9 + b.seed) * 3;
          b.z += (targetZ - b.z) * Math.min(1, 6 * dt);
          if (b.stateTimer <= 0) {
            b.state = 'wander';
            b.stateTimer = 4.0 + Math.random() * 3.5;
          }
        } else if (b.state === 'perch') {
          b.z += (1.5 - b.z) * Math.min(1, 5 * dt);
          if (b.stateTimer <= 0) {
            b.state = 'wander';
            b.stateTimer = 4.2 + Math.random() * 4.2;
          }
        } else {
          // Smooth figure-8 / curved lazy wandering around home anchor
          b.phase += dt * b.speed;
          const tx = b.homeX + Math.sin(b.phase) * b.ampX;
          const ty = b.homeY + Math.sin(b.phase * 2 + b.seed) * b.ampY * 0.62;
          const lerp = Math.min(1, 2.2 * dt);
          b.x += (tx - b.x) * lerp;
          b.y += (ty - b.y) * lerp;
          const targetZ = 9.5 + Math.sin(this.time * 3.1 + b.seed) * 3.5;
          b.z += (targetZ - b.z) * Math.min(1, 4 * dt);
          if (b.stateTimer <= 0) {
            b.state = 'perch';
            b.stateTimer = 1.6 + Math.random() * 1.6;
          }
        }
      }
    }

    _updatePondDucks(dt) {
      const speedMul = this.timeIdx === 2 ? 0.45 : (this.timeIdx === 1 ? 0.75 : 1.0);
      for (let fi = 0; fi < this.duckFamilies.length; fi++) {
        const fam = this.duckFamilies[fi];
        fam.theta += fam.omega * speedMul * dt;

        for (let bi = 0; bi < fam.birds.length; bi++) {
          const d = fam.birds[bi];
          const prevX = d.x;
          const pos = this._pondOrbitPos(fam, fam.theta - fam.dir * d.lag, bi, this.time);
          d.x = pos.x;
          d.y = pos.y;
          const dx = d.x - prevX;
          if (Math.abs(dx) > 0.015) {
            d.facingRight = dx > 0;
          }
          // Occasional cute bob
          if (d.bobTimer > 0) {
            d.bobTimer = Math.max(0, d.bobTimer - dt);
          } else {
            d.nextBob -= dt;
            if (d.nextBob <= 0) {
              d.bobTimer = 0.72;
              d.nextBob = 5.0 + Math.random() * 5.0;
            }
          }
        }

        // Trailing wake beads behind mother duck
        fam.wakeTimer -= dt;
        if (fam.wakeTimer <= 0) {
          fam.wakeTimer = 0.34;
          const mom = fam.birds[0];
          fam.wakeRipples.push({
            x: mom.x + (mom.facingRight ? -4 : 4),
            y: mom.y + 1,
            dir: mom.facingRight ? 1 : -1,
            life: 1.05,
            maxLife: 1.05
          });
          if (fam.wakeRipples.length > 5) fam.wakeRipples.shift();
        }
        for (let wi = fam.wakeRipples.length - 1; wi >= 0; wi--) {
          fam.wakeRipples[wi].life -= dt;
          if (fam.wakeRipples[wi].life <= 0) fam.wakeRipples.splice(wi, 1);
        }
      }
    }

    _updateSongbirds(dt, player) {
      if (this.timeIdx >= 2) return;
      const hasPlayer = !!(player && player.x !== undefined && player.y !== undefined);
      const px = hasPlayer ? player.x : -99999;
      const py = hasPlayer ? player.y : -99999;

      for (let i = 0; i < this.songbirds.length; i++) {
        const b = this.songbirds[i];

        // Startle if player approaches within 36px of a ground bird!
        if (hasPlayer && b.state !== 'fly_away') {
          const dx = b.x - px;
          const dy = b.y - py;
          const d2 = dx * dx + dy * dy;
          if (d2 < 36 * 36) {
            const dist = Math.sqrt(d2) || 1;
            const baseAng = Math.atan2(dy / dist, dx / dist);
            let targetX = b.homeX;
            let targetY = b.homeY;
            let found = false;
            for (let attempt = 0; attempt < 8; attempt++) {
              const ang = baseAng + (attempt === 0 ? 0 : (attempt % 2 === 0 ? 1 : -1) * attempt * 0.35);
              const flyDist = 145 + Math.random() * 95;
              const cx = clamp(Math.round(b.x + Math.cos(ang) * flyDist), 90, this.worldW - 90);
              const cy = clamp(Math.round(b.y + Math.sin(ang) * flyDist), 90, this.worldH - 90);
              if (this._isSafeLand(cx, cy)) {
                targetX = cx;
                targetY = cy;
                found = true;
                break;
              }
            }
            if (!found) {
              targetX = b.homeX;
              targetY = b.homeY;
            }
            b.state = 'fly_away';
            b.flyStartX = b.x;
            b.flyStartY = b.y;
            b.flyEndX = targetX;
            b.flyEndY = targetY;
            b.flyT = 0;
            const flightLen = Math.hypot(targetX - b.x, targetY - b.y);
            b.flyDur = clamp(flightLen / 82, 1.55, 2.85);
            b.flyApex = 42 + Math.random() * 20;
            b.facingRight = targetX >= b.x;
            b.peckTimer = 0;
            continue;
          }
        }

        if (b.state === 'fly_away') {
          b.flyT += dt / b.flyDur;
          if (b.flyT >= 1) {
            b.x = b.flyEndX;
            b.y = b.flyEndY;
            b.homeX = b.flyEndX;
            b.homeY = b.flyEndY;
            b.z = 0;
            b.state = 'idle';
            b.stateTimer = 2.0 + Math.random() * 2.5;
          } else {
            const u = b.flyT;
            // Smooth ease-in-out horizontal path + graceful sky arc
            const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) * 0.5;
            b.x = b.flyStartX + (b.flyEndX - b.flyStartX) * ease;
            b.y = b.flyStartY + (b.flyEndY - b.flyStartY) * ease;
            b.z = Math.sin(u * Math.PI) * b.flyApex;
          }
        } else if (b.state === 'hop') {
          b.hopT += dt / b.hopDur;
          if (b.hopT >= 1) {
            b.x = b.hopEndX;
            b.y = b.hopEndY;
            b.z = 0;
            b.hopsLeft--;
            if (b.hopsLeft > 0) {
              this._startBirdHop(b);
            } else {
              b.state = 'idle';
              b.stateTimer = 1.6 + Math.random() * 3.0;
              b.peckTimer = Math.random() < 0.65 ? 0.68 : 0;
            }
          } else {
            const u = b.hopT;
            b.x = b.hopStartX + (b.hopEndX - b.hopStartX) * u;
            b.y = b.hopStartY + (b.hopEndY - b.hopStartY) * u;
            b.z = Math.sin(u * Math.PI) * 3.8;
          }
        } else {
          // Idle & occasional cute pecking
          if (b.peckTimer > 0) {
            b.peckTimer = Math.max(0, b.peckTimer - dt);
          }
          b.stateTimer -= dt;
          if (b.stateTimer <= 0) {
            if (Math.random() < 0.35) {
              b.facingRight = !b.facingRight;
              b.peckTimer = 0.65;
              b.stateTimer = 1.2 + Math.random() * 2.0;
            } else {
              b.hopsLeft = 1 + Math.floor(Math.random() * 3);
              this._startBirdHop(b);
            }
          }
        }
      }
    }

    _startBirdHop(b) {
      let tx = b.x;
      let ty = b.y;
      for (let k = 0; k < 5; k++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 6 + Math.random() * 8;
        let nx = b.x + Math.cos(ang) * dist;
        let ny = b.y + Math.sin(ang) * dist * 0.75;
        // Gently pull back toward home perch if wandered > 34px
        if (Math.hypot(nx - b.homeX, ny - b.homeY) > 34) {
          const backAng = Math.atan2(b.homeY - b.y, b.homeX - b.x);
          nx = b.x + Math.cos(backAng) * dist;
          ny = b.y + Math.sin(backAng) * dist;
        }
        if (this._isSafeLand(nx, ny)) {
          tx = nx;
          ty = ny;
          break;
        }
      }
      b.state = 'hop';
      b.hopStartX = b.x;
      b.hopStartY = b.y;
      b.hopEndX = tx;
      b.hopEndY = ty;
      b.hopT = 0;
      b.hopDur = 0.25 + Math.random() * 0.08;
      if (Math.abs(tx - b.x) > 0.5) b.facingRight = tx > b.x;
    }

    _updateSkyFlocks(dt, camX, camY, vw, vh) {
      if (this.timeIdx >= 2) return;
      const boundX = Math.max(vw * 0.68, 280);
      const boundY = Math.max(vh * 0.72, 200);

      for (let i = 0; i < this.skyFlocks.length; i++) {
        const f = this.skyFlocks[i];
        if (!f.active) {
          f.cooldown -= dt;
          if (f.cooldown <= 0) {
            const goEast = Math.random() < 0.68;
            f.vx = (goEast ? 1 : -1) * (24 + Math.random() * 11);
            f.vy = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 7);
            f.x = camX + (goEast ? -boundX : boundX);
            f.y = camY + (Math.random() - 0.5) * vh * 0.72;
            f.active = true;
          }
          continue;
        }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (Math.abs(f.x - camX) > boundX + 70 || Math.abs(f.y - camY) > boundY + 70) {
          f.active = false;
          f.cooldown = 4.5 + Math.random() * 7.5;
        }
      }
    }

    // -----------------------------------------------------------------------
    // 4. JUMPING RIVER FISH & WATER SURFACE RINGS
    // -----------------------------------------------------------------------
    _updateWaterLife(dt, camLeft, camTop, vw, vh) {
      // Spawn new river/pond ring or jumping fish inside camera bounds
      this._waterEventTimer -= dt;
      if (this._waterEventTimer <= 0 && this.world && this.world.isWater) {
        this._waterEventTimer = 0.85 + Math.random() * 1.15;
        for (let attempt = 0; attempt < 8; attempt++) {
          const wx = Math.round(camLeft + 18 + Math.random() * Math.max(10, vw - 36));
          const wy = Math.round(camTop + 18 + Math.random() * Math.max(10, vh - 36));
          if (!this.world.isWater(wx, wy)) continue;
          if (!this.world.isWater(wx + 8, wy) || !this.world.isWater(wx - 8, wy) ||
              !this.world.isWater(wx, wy + 6) || !this.world.isWater(wx, wy - 6)) continue;

          const fishChance = this.season === 'winter' ? 0.16 : 0.36;
          if (Math.random() < fishChance && this.jumpingFish.length < 4) {
            const dir = Math.random() < 0.5 ? 1 : -1;
            const span = 9 + Math.random() * 4;
            this.jumpingFish.push({
              x0: wx,
              y0: wy,
              x1: wx + dir * span,
              y1: wy + (Math.random() - 0.5) * 3,
              dir,
              t: 0,
              dur: 0.50 + Math.random() * 0.10,
              apex: 7
            });
            this._spawnWaterRing(wx, wy, 0.72);
          } else {
            this._spawnWaterRing(wx, wy, 0.90);
          }
          break;
        }
      }

      for (let i = this.waterRings.length - 1; i >= 0; i--) {
        this.waterRings[i].life -= dt;
        if (this.waterRings[i].life <= 0) this.waterRings.splice(i, 1);
      }

      for (let i = this.jumpingFish.length - 1; i >= 0; i--) {
        const f = this.jumpingFish[i];
        f.t += dt / f.dur;
        if (f.t >= 1) {
          // Splash back in with expanding ring + 3 crisp white splash pixels!
          this._spawnWaterRing(f.x1, f.y1, 0.78);
          const splashVel = [[-11, -19], [0, -24], [11, -18]];
          for (let k = 0; k < 3; k++) {
            this.fishSplashes.push({
              x: f.x1,
              y: f.y1,
              vx: splashVel[k][0] + (Math.random() - 0.5) * 3,
              vy: splashVel[k][1] - Math.random() * 4,
              life: 0.32,
              maxLife: 0.32,
              col: k === 1 ? '#ffffff' : '#d6f7ff'
            });
          }
          if (this.fishSplashes.length > 24) {
            this.fishSplashes.splice(0, this.fishSplashes.length - 24);
          }
          this.jumpingFish.splice(i, 1);
        }
      }

      for (let i = this.fishSplashes.length - 1; i >= 0; i--) {
        const sp = this.fishSplashes[i];
        sp.life -= dt;
        sp.vy += 86 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.life <= 0) this.fishSplashes.splice(i, 1);
      }
    }

    _spawnWaterRing(x, y, maxLife) {
      this.waterRings.push({
        x: Math.round(x),
        y: Math.round(y),
        life: maxLife,
        maxLife
      });
      if (this.waterRings.length > 16) this.waterRings.shift();
    }

    // -----------------------------------------------------------------------
    // 5. WORLD-SPACE TREE SHEDDING & GENTLE BREEZE WISPS
    // -----------------------------------------------------------------------
    _updateTreeShedding(dt, camLeft, camTop, vw, vh) {
      // Spawn new seasonal particles from nearby visible trees (spring/summer/autumn)
      if (this.season !== 'winter' && this._sheddingTrees.length) {
        this._treeShedTimer -= dt;
        if (this._treeShedTimer <= 0) {
          this._treeShedTimer = this.season === 'summer' ? (0.42 + Math.random() * 0.30) : (0.24 + Math.random() * 0.22);
          if (this.treeParticles.length < 48) {
            const cL = camLeft - 70;
            const cR = camLeft + vw + 40;
            const cT = camTop - 50;
            const cB = camTop + vh + 70;
            // Reservoir sampling over visible trees (O(N) tiny bounds check, zero array alloc!)
            let chosen = null;
            let visCount = 0;
            const trees = this._sheddingTrees;
            for (let i = 0; i < trees.length; i++) {
              const tr = trees[i];
              if (tr.x < cL || tr.x > cR || tr.y < cT || tr.y > cB) continue;
              // Weight blossom trees higher in spring, whitetail higher in autumn
              const weight = (this.season === 'spring' && tr.key.startsWith('tree_blossom')) ? 3
                : ((this.season === 'autumn' && tr.key === 'tree_whitetail') ? 3 : 1);
              visCount += weight;
              if (Math.random() * visCount < weight) chosen = tr;
            }
            if (chosen) {
              this._spawnTreeParticle(chosen);
            }
          }
        }
      }

      for (let i = this.treeParticles.length - 1; i >= 0; i--) {
        const p = this.treeParticles[i];
        p.life -= dt;
        p.phase += dt * p.flutterFreq;
        const gust = Math.sin(this.time * 1.4 - p.x * 0.012) * 3.5;
        p.x += (p.vx + gust) * dt;
        p.y += (p.vy + Math.sin(p.phase) * p.bobAmp) * dt;
        if (p.life <= 0 || p.y > p.groundY) {
          this.treeParticles.splice(i, 1);
        }
      }
    }

    _spawnTreeParticle(tr) {
      const sx = tr.x + (Math.random() - 0.5) * tr.canopyRx * 1.8;
      const sy = tr.canopyY + (Math.random() - 0.5) * 20;
      let kind = 'petal';
      let col = '#ffb8dc';
      let col2 = '#ffe4f2';
      let vx = 13 + Math.random() * 9;
      let vy = 6 + Math.random() * 4.5;
      let bobAmp = 3.2;
      let flutterFreq = 4.2 + Math.random() * 2.2;
      let life = 3.8 + Math.random() * 2.2;

      if (this.season === 'spring') {
        kind = 'petal';
        const isWhite = tr.key === 'tree_blossom_white';
        const springCols = isWhite
          ? ['#fff5fa', '#ffe4f2', '#ffffff', '#ffd4e8']
          : ['#ffb8dc', '#ff94cc', '#ffe4f2', '#ffd6eb'];
        col = springCols[Math.floor(Math.random() * springCols.length)];
        col2 = '#ffffff';
      } else if (this.season === 'summer') {
        kind = 'dandelion';
        col = '#ffffff';
        col2 = '#fffbe0';
        vx = 10 + Math.random() * 8;
        vy = 2.4 + Math.random() * 2.8;
        bobAmp = 4.5;
        flutterFreq = 2.4 + Math.random() * 1.4;
        life = 4.5 + Math.random() * 2.4;
      } else {
        // Autumn spinning crimson/gold maple leaves
        kind = 'maple';
        const autumnCols = ['#d64b2e', '#f0be42', '#e67e28', '#c43625', '#ffd166'];
        col = autumnCols[Math.floor(Math.random() * autumnCols.length)];
        col2 = '#ffe68c';
        vx = 14 + Math.random() * 10;
        vy = 7.5 + Math.random() * 4.5;
        bobAmp = 4.0;
        flutterFreq = 5.2 + Math.random() * 2.6;
      }

      this.treeParticles.push({
        x: sx,
        y: sy,
        groundY: tr.y + 18 + Math.random() * 34,
        vx,
        vy,
        bobAmp,
        flutterFreq,
        phase: Math.random() * Math.PI * 2,
        life,
        maxLife: life,
        kind,
        col,
        col2
      });
    }

    _updateBreezeWisps(dt, camLeft, camTop, vw, vh) {
      this._wispTimer -= dt;
      if (this._wispTimer <= 0) {
        this._wispTimer = 2.5 + Math.random() * 2.0;
        if (this.breezeWisps.length < 3) {
          const life = 1.45 + Math.random() * 0.55;
          this.breezeWisps.push({
            x: camLeft - 12 + Math.random() * (vw * 0.45),
            y: camTop + 26 + Math.random() * Math.max(24, vh - 52),
            vx: 54 + Math.random() * 22,
            amp: 3.5 + Math.random() * 3.0,
            freq: 0.11 + Math.random() * 0.05,
            phase: Math.random() * Math.PI * 2,
            len: 18 + Math.floor(Math.random() * 9),
            curl: Math.random() < 0.42,
            life,
            maxLife: life
          });
        }
      }

      for (let i = this.breezeWisps.length - 1; i >= 0; i--) {
        const w = this.breezeWisps[i];
        w.life -= dt;
        w.x += w.vx * dt;
        if (w.life <= 0) this.breezeWisps.splice(i, 1);
      }
    }

    _updateFireflies() {
      const t = this.time;
      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        f.x = f.homeX + Math.sin(t * f.driftSpeedX + f.driftPhase) * f.ampX;
        f.y = f.homeY + Math.cos(t * f.driftSpeedY + f.driftPhase * 1.3) * f.ampY;
      }
    }

    _fireflyPulse(f, t) {
      const s = 0.5 + 0.5 * Math.sin(t * f.pulseSpeed + f.pulsePhase);
      return Math.pow(s, 1.35);
    }

    // -----------------------------------------------------------------------
    // 6. LAZY CHUNK CACHE FOR WIND-SWAYING MEADOW GRASS TUFTS
    // -----------------------------------------------------------------------
    _getGrassChunk(cx, cy) {
      const key = (cy << 8) | cx;
      const cached = this._grassCache.get(key);
      if (cached) {
        this._grassCache.delete(key);
        this._grassCache.set(key, cached);
        return cached;
      }

      const tufts = [];
      const xStart = cx * GRASS_CHUNK;
      const yStart = cy * GRASS_CHUNK;
      const gx0 = Math.ceil(xStart / GRASS_CELL);
      const gx1 = Math.floor((xStart + GRASS_CHUNK - 1) / GRASS_CELL);
      const gy0 = Math.ceil(yStart / GRASS_CELL);
      const gy1 = Math.floor((yStart + GRASS_CHUNK - 1) / GRASS_CELL);

      const world = this.world;
      const hasTerrain = !!(world && world.getTerrainCode);
      const tMeadow = this._T_MEADOW;
      const tOrchard = this._T_ORCHARD;

      for (let gy = gy0; gy <= gy1; gy++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          // Sparse organic density (~56% of cells)
          const hExist = hash2(gx, gy, 809);
          if (hExist > 0.56) continue;

          const jx = Math.round((hash2(gx, gy, 811) - 0.5) * 22);
          const jy = Math.round((hash2(gx, gy, 821) - 0.5) * 22);
          const wx = gx * GRASS_CELL + 18 + jx;
          const wy = gy * GRASS_CELL + 18 + jy;
          if (wx < 44 || wx > this.worldW - 44 || wy < 56 || wy > this.worldH - 44) continue;

          if (hasTerrain) {
            const c0 = world.getTerrainCode(wx, wy);
            if (c0 !== tMeadow && c0 !== tOrchard) continue;
            const c1 = world.getTerrainCode(wx, wy - 4);
            if (c1 !== tMeadow && c1 !== tOrchard) continue;
            if (world.isBlocked && world.isBlocked(wx, wy, 4)) continue;
          }

          const hKind = hash2(gx, gy, 827);
          const kind = hKind < 0.44 ? 0 : (hKind < 0.78 ? 1 : 2);
          const bloomIdx = Math.floor(hash2(gx, gy, 829) * 12);
          tufts.push({ x: wx, y: wy, kind, bloomIdx });
        }
      }

      this._grassCache.set(key, tufts);
      if (this._grassCache.size > MAX_GRASS_CHUNKS) {
        const oldest = this._grassCache.keys().next().value;
        this._grassCache.delete(oldest);
      }
      return tufts;
    }

    // -----------------------------------------------------------------------
    // PUBLIC RENDERING: WATER LAYER (Ducks, V-Wakes, Rings & Jumping Fish)
    // -----------------------------------------------------------------------
    drawWater(pctx, camLeft, camTop, vw, vh, t) {
      // 1. Expanding Water Surface Rings
      for (let i = 0; i < this.waterRings.length; i++) {
        const r = this.waterRings[i];
        const sx = Math.round(r.x - camLeft);
        const sy = Math.round(r.y - camTop);
        if (sx < -14 || sy < -10 || sx > vw + 14 || sy > vh + 10) continue;
        const age = 1 - Math.max(0, Math.min(1, r.life / r.maxLife));
        const rx = Math.round(2 + age * 6);
        const ry = Math.round(1 + age * 3);
        const alpha = Math.min(0.85, (1 - age) * 0.95);
        if (alpha <= 0.04) continue;
        pctx.globalAlpha = alpha;
        pctx.fillStyle = age < 0.28 ? '#ffffff' : (age < 0.64 ? '#b8f2ff' : '#6ed2f4');
        plotPixelEllipse(pctx, sx, sy, rx, ry);
      }
      pctx.globalAlpha = 1;

      // 2. Pond Ducks & Ducklings (with crisp 1:1 cyan-white V-wakes!)
      for (let fi = 0; fi < this.duckFamilies.length; fi++) {
        const fam = this.duckFamilies[fi];
        const p = fam.pond;
        if (p.maxX < camLeft - 24 || p.minX > camLeft + vw + 24 ||
            p.maxY < camTop - 24 || p.minY > camTop + vh + 24) continue;

        // Trailing water wake beads behind mother duck
        for (let wi = 0; wi < fam.wakeRipples.length; wi++) {
          const wr = fam.wakeRipples[wi];
          const wx = Math.round(wr.x - camLeft);
          const wy = Math.round(wr.y - camTop);
          const age = 1 - Math.max(0, Math.min(1, wr.life / wr.maxLife));
          const spread = Math.round(1 + age * 3);
          pctx.globalAlpha = (1 - age) * 0.58;
          pctx.fillStyle = age < 0.4 ? '#d6f7ff' : '#8ce0fc';
          pctx.fillRect(wx - wr.dir * Math.round(age * 4), wy - spread, 2, 1);
          pctx.fillRect(wx - wr.dir * Math.round(age * 4), wy + spread, 2, 1);
        }
        pctx.globalAlpha = 1;

        // Sort 3 birds in this pond by Y for crisp overlap (zero per-frame alloc)
        const sorted = fam._sorted;
        sorted.sort((a, b) => a.y - b.y);
        for (let bi = 0; bi < sorted.length; bi++) {
          const d = sorted[bi];
          const sx = Math.round(d.x - camLeft);
          const sy = Math.round(d.y - camTop);
          if (sx < -16 || sy < -16 || sx > vw + 16 || sy > vh + 16) continue;
          const dir = d.facingRight ? 1 : -1;
          const bob = d.bobTimer > 0 ? (Math.sin((d.bobTimer / 0.72) * Math.PI) > 0.35 ? 1 : 0) : 0;

          if (d.isMother) {
            this._drawMotherDuck(pctx, sx, sy, dir, bob, t + fi);
          } else {
            this._drawDuckling(pctx, sx, sy, dir, bob, t + bi);
          }
        }
      }
      pctx.globalAlpha = 1;

      // 3. Jumping Silver-Cyan River Fish & 3-Pixel Splash Droplets
      for (let i = 0; i < this.jumpingFish.length; i++) {
        const f = this.jumpingFish[i];
        const u = clamp(f.t, 0, 1);
        const fx = f.x0 + (f.x1 - f.x0) * u;
        const fy = f.y0 + (f.y1 - f.y0) * u;
        const h = 4 * u * (1 - u) * f.apex;
        const sx = Math.round(fx - camLeft);
        const sy = Math.round(fy - h - camTop);
        if (sx < -10 || sy < -14 || sx > vw + 10 || sy > vh + 10) continue;

        // Subtle dark water shadow directly below jumping fish
        pctx.fillStyle = 'rgba(20, 74, 112, 0.32)';
        pctx.fillRect(sx - 1, Math.round(fy - camTop), 3, 1);

        const dir = f.dir;
        if (u < 0.34) {
          // Ascending fish nose-up
          pctx.fillStyle = '#5cc4e8';
          fillMirrored(pctx, sx, sy, dir, -2, 1, 2, 1); // tail
          pctx.fillStyle = '#9cf0ff';
          fillMirrored(pctx, sx, sy, dir, -1, 0, 2, 1); // mid
          fillMirrored(pctx, sx, sy, dir, 0, -1, 2, 1); // head
          pctx.fillStyle = '#ffffff';
          fillMirrored(pctx, sx, sy, dir, 0, 0, 1, 1);  // belly glint
          pctx.fillStyle = '#1d3557';
          fillMirrored(pctx, sx, sy, dir, 1, -1, 1, 1); // eye
        } else if (u < 0.68) {
          // Horizontal apex leap
          pctx.fillStyle = '#5cc4e8';
          fillMirrored(pctx, sx, sy, dir, -3, 0, 1, 2); // tail fin
          pctx.fillStyle = '#9cf0ff';
          fillMirrored(pctx, sx, sy, dir, -2, 0, 4, 1); // silver-cyan body
          pctx.fillStyle = '#ffffff';
          fillMirrored(pctx, sx, sy, dir, -1, 1, 3, 1); // bright belly
          pctx.fillStyle = '#1d3557';
          fillMirrored(pctx, sx, sy, dir, 1, 0, 1, 1);  // eye
        } else {
          // Diving nose-down into river
          pctx.fillStyle = '#5cc4e8';
          fillMirrored(pctx, sx, sy, dir, -2, -1, 2, 1);
          pctx.fillStyle = '#9cf0ff';
          fillMirrored(pctx, sx, sy, dir, -1, 0, 2, 1);
          fillMirrored(pctx, sx, sy, dir, 0, 1, 2, 1);
          pctx.fillStyle = '#ffffff';
          fillMirrored(pctx, sx, sy, dir, -1, 1, 1, 1);
          pctx.fillStyle = '#1d3557';
          fillMirrored(pctx, sx, sy, dir, 1, 1, 1, 1);
        }
      }

      for (let i = 0; i < this.fishSplashes.length; i++) {
        const sp = this.fishSplashes[i];
        const sx = Math.round(sp.x - camLeft);
        const sy = Math.round(sp.y - camTop);
        if (sx < -4 || sy < -4 || sx > vw + 4 || sy > vh + 4) continue;
        pctx.globalAlpha = Math.max(0.15, sp.life / sp.maxLife);
        pctx.fillStyle = sp.col;
        pctx.fillRect(sx, sy, 1, 1);
      }
      pctx.globalAlpha = 1;
    }

    _drawMotherDuck(pctx, sx, sy, dir, bob, t) {
      const shimmer = (Math.floor(t * 4) & 1);
      // Crisp 1:1 cyan-white V-wake behind mother duck
      pctx.fillStyle = '#ffffff';
      fillMirrored(pctx, sx, sy, dir, -5, 1, 2, 1);
      pctx.fillStyle = '#b8f2ff';
      fillMirrored(pctx, sx, sy, dir, -8 - shimmer, 0, 2, 1);
      fillMirrored(pctx, sx, sy, dir, -8 - shimmer, 2, 2, 1);
      pctx.fillStyle = '#7cd8fa';
      fillMirrored(pctx, sx, sy, dir, -11, -1, 2, 1);
      fillMirrored(pctx, sx, sy, dir, -11, 3, 2, 1);

      // Waterline reflection glint
      pctx.fillStyle = '#b8f2ff';
      fillMirrored(pctx, sx, sy, dir, -4, 1, 8, 1);

      // Soft dark pixel outline beneath & tail contour
      pctx.fillStyle = '#476985';
      fillMirrored(pctx, sx, sy, dir, -4, 0, 7, 1);

      // Snowy white body & upturned tail
      pctx.fillStyle = '#ffffff';
      fillMirrored(pctx, sx, sy, dir, -4, -2, 7, 2);
      fillMirrored(pctx, sx, sy, dir, -5, -3, 2, 2);
      // Wing feather shading
      pctx.fillStyle = '#d4e4f2';
      fillMirrored(pctx, sx, sy, dir, -3, -1, 4, 1);

      // Neck & head (dips 1px on bob)
      pctx.fillStyle = '#ffffff';
      fillMirrored(pctx, sx, sy, dir, 1, -5 + bob, 3, 3);
      // Eye
      pctx.fillStyle = '#1e2430';
      fillMirrored(pctx, sx, sy, dir, 3, -4 + bob, 1, 1);
      // Orange-gold duck bill
      pctx.fillStyle = '#f59b2a';
      fillMirrored(pctx, sx, sy, dir, 4, -4 + bob, 2, 1);
      pctx.fillStyle = '#ffbe55';
      fillMirrored(pctx, sx, sy, dir, 4, -4 + bob, 1, 1);
    }

    _drawDuckling(pctx, sx, sy, dir, bob, t) {
      const shimmer = (Math.floor(t * 5) & 1);
      // Tiny V-wake pixels behind duckling
      pctx.fillStyle = '#b8f2ff';
      fillMirrored(pctx, sx, sy, dir, -4 - shimmer, 0, 1, 1);
      fillMirrored(pctx, sx, sy, dir, -4 - shimmer, 2, 1, 1);
      fillMirrored(pctx, sx, sy, dir, -2, 1, 4, 1);

      // Fluffy yellow duckling body
      pctx.fillStyle = '#ffe34d';
      fillMirrored(pctx, sx, sy, dir, -2, -1, 4, 2);
      pctx.fillStyle = '#e6b022';
      fillMirrored(pctx, sx, sy, dir, -2, 0, 3, 1);

      // Tiny yellow head
      pctx.fillStyle = '#fff078';
      fillMirrored(pctx, sx, sy, dir, 1, -3 + bob, 2, 2);
      // Tiny dark eye
      pctx.fillStyle = '#24202b';
      fillMirrored(pctx, sx, sy, dir, 2, -3 + bob, 1, 1);
      // Tiny orange bill
      pctx.fillStyle = '#f28322';
      fillMirrored(pctx, sx, sy, dir, 3, -2 + bob, 1, 1);
    }

    // -----------------------------------------------------------------------
    // PUBLIC RENDERING: GROUND LAYER (Wind-Swaying Meadow Grass Blades!)
    // -----------------------------------------------------------------------
    drawGround(pctx, camLeft, camTop, vw, vh, t) {
      if (this.season === 'winter') return;
      const pal = GRASS_SEASON_PALS[this.season] || GRASS_SEASON_PALS.summer;
      const blooms = pal.blooms;

      const maxCx = Math.ceil(this.worldW / GRASS_CHUNK) - 1;
      const maxCy = Math.ceil(this.worldH / GRASS_CHUNK) - 1;
      const cx0 = clamp(Math.floor((camLeft - 36) / GRASS_CHUNK), 0, maxCx);
      const cy0 = clamp(Math.floor((camTop - 36) / GRASS_CHUNK), 0, maxCy);
      const cx1 = clamp(Math.floor((camLeft + vw + 36) / GRASS_CHUNK), 0, maxCx);
      const cy1 = clamp(Math.floor((camTop + vh + 36) / GRASS_CHUNK), 0, maxCy);

      const t21 = t * 2.1;
      const t37 = t * 3.7;

      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const tufts = this._getGrassChunk(cx, cy);
          for (let i = 0; i < tufts.length; i++) {
            const g = tufts[i];
            const sx = g.x - camLeft;
            const sy = g.y - camTop;
            if (sx < -4 || sy < -4 || sx > vw + 4 || sy > vh + 4) continue;

            // Traveling eastward gust wave across the Ponyville valley
            const wave = Math.sin(t21 - g.x * 0.016 + g.y * 0.004) +
                         0.45 * Math.sin(t37 - g.x * 0.028);
            const lean = wave > 0.35 ? 1 : (wave < -0.95 ? -1 : 0);

            if (g.kind === 0) {
              // 3px twin-blade grass tuft
              pctx.fillStyle = pal.base;
              pctx.fillRect(sx, sy - 1, 1, 2);
              pctx.fillRect(sx + 2, sy - 1, 1, 2);
              pctx.fillStyle = pal.tip;
              pctx.fillRect(sx + lean, sy - 2, 1, 1);
              pctx.fillRect(sx + 2 + lean, sy - 2, 1, 1);
            } else if (g.kind === 1) {
              // 3px single swaying grass blade + companion root
              pctx.fillStyle = pal.base;
              pctx.fillRect(sx, sy, 2, 1);
              pctx.fillRect(sx + (lean > 0 ? 1 : 0), sy - 1, 1, 1);
              pctx.fillStyle = pal.tip;
              pctx.fillRect(sx + lean, sy - 2, 1, 1);
            } else {
              // 3px swaying micro-blossom stem
              pctx.fillStyle = pal.base;
              pctx.fillRect(sx, sy - 1, 1, 2);
              pctx.fillStyle = blooms[g.bloomIdx % blooms.length];
              pctx.fillRect(sx + lean, sy - 2, 1, 1);
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // PUBLIC RENDERING: Y-SORTED LAYER (Butterflies & Ground Songbirds)
    // -----------------------------------------------------------------------
    collectSorted(renderList, camLeft, camTop, vw, vh) {
      const minX = camLeft - 24;
      const maxX = camLeft + vw + 24;
      const minY = camTop - 32;
      const maxY = camTop + vh + 24;

      // Active Butterflies (Spring/Summer/Autumn, Day & Dusk)
      if (this.season !== 'winter' && this.timeIdx < 2) {
        for (let i = 0; i < this.butterflies.length; i++) {
          const b = this.butterflies[i];
          if (b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) continue;
          renderList.push({ sortY: b.y, kind: 3, obj: b });
        }
      }

      // Ground & Low-Hopping Songbirds (Day & Dusk; high-flying startled birds draw in drawSky)
      if (this.timeIdx < 2) {
        for (let i = 0; i < this.songbirds.length; i++) {
          const s = this.songbirds[i];
          if (s.state === 'fly_away' && s.z > 12) continue;
          if (s.x < minX || s.x > maxX || s.y < minY || s.y > maxY) continue;
          renderList.push({ sortY: s.y, kind: 3, obj: s });
        }
      }
    }

    drawSortedItem(pctx, obj, camLeft, camTop, t) {
      if (!obj) return;
      if (obj.type === 'butterfly') {
        this._drawButterfly(pctx, obj, camLeft, camTop, t);
      } else if (obj.type === 'songbird') {
        this._drawSongbird(pctx, obj, camLeft, camTop, t);
      }
      pctx.globalAlpha = 1;
    }

    _drawButterfly(pctx, b, camLeft, camTop, t) {
      const gx = Math.round(b.x - camLeft);
      const gy = Math.round(b.y - camTop);
      const sy = Math.round(b.y - b.z - camTop);

      // Tiny ground shadow directly beneath butterfly
      pctx.fillStyle = 'rgba(24, 34, 48, 0.20)';
      pctx.fillRect(gx - 1, gy, 2, 1);

      // 2-frame wingbeat (slow pulse on perch, fast flutter when startled)
      let wingsFolded;
      if (b.state === 'perch') {
        wingsFolded = Math.sin(t * 2.4 + b.seed) > 0.42;
      } else {
        const rate = b.state === 'startle' ? 16 : 9;
        wingsFolded = (Math.floor(t * rate + b.seed * 10) & 1) === 1;
      }

      if (!wingsFolded) {
        // Frame 0: crisp 5×4 wings spread!
        pctx.fillStyle = b.mainCol;
        pctx.fillRect(gx - 2, sy - 2, 2, 3); // left wing
        pctx.fillRect(gx + 1, sy - 2, 2, 3); // right wing
        pctx.fillStyle = b.hiCol;
        pctx.fillRect(gx - 2, sy - 2, 1, 1); // bright left tip
        pctx.fillRect(gx + 2, sy - 2, 1, 1); // bright right tip
        pctx.fillStyle = '#2c2238';
        pctx.fillRect(gx, sy - 1, 1, 3);     // dark 1px body
      } else {
        // Frame 1: crisp 3×3 wings raised/folded!
        pctx.fillStyle = b.mainCol;
        pctx.fillRect(gx - 1, sy - 2, 1, 2);
        pctx.fillRect(gx + 1, sy - 2, 1, 2);
        pctx.fillStyle = b.hiCol;
        pctx.fillRect(gx - 1, sy - 2, 1, 1);
        pctx.fillRect(gx + 1, sy - 2, 1, 1);
        pctx.fillStyle = '#2c2238';
        pctx.fillRect(gx, sy - 1, 1, 2);
      }
    }

    _drawSongbird(pctx, b, camLeft, camTop, t) {
      const gx = Math.round(b.x - camLeft);
      const gy = Math.round(b.y - camTop);
      const sy = Math.round(b.y - b.z - camTop);
      const dir = b.facingRight ? 1 : -1;

      const spKey = (this.season === 'winter' && b.winterCardinal) ? 'cardinal' : b.baseSpecies;
      const sp = SONGBIRD_SPECIES[spKey] || SONGBIRD_SPECIES.bluebird;

      // Ground shadow (softens/shrinks as bird rises)
      const shW = b.z > 20 ? 2 : (b.z > 6 ? 3 : 4);
      pctx.fillStyle = b.z > 16 ? 'rgba(20, 32, 46, 0.16)' : 'rgba(20, 32, 46, 0.25)';
      pctx.fillRect(gx - (shW >> 1), gy, shW, 1);

      if (b.state === 'fly_away') {
        // Brisk 2-frame flapping flight
        const up = (Math.floor(t * 15 + b.seed * 7) & 1) === 0;
        pctx.fillStyle = sp.back;
        fillMirrored(pctx, gx, sy, dir, -2, -2, 4, 2);
        pctx.fillStyle = sp.breast;
        fillMirrored(pctx, gx, sy, dir, 0, -1, 2, 1);
        pctx.fillStyle = up ? sp.hi : sp.wing;
        if (up) {
          fillMirrored(pctx, gx, sy, dir, -1, -4, 2, 2);
          fillMirrored(pctx, gx, sy, dir, -2, -3, 1, 1);
        } else {
          fillMirrored(pctx, gx, sy, dir, -2, -1, 3, 1);
          fillMirrored(pctx, gx, sy, dir, -1, 0, 2, 1);
        }
        pctx.fillStyle = sp.head;
        fillMirrored(pctx, gx, sy, dir, 1, -3, 2, 2);
        if (sp.crest) {
          pctx.fillStyle = sp.crest;
          fillMirrored(pctx, gx, sy, dir, 1, -4, 1, 1);
        }
        pctx.fillStyle = '#1a1f2b';
        fillMirrored(pctx, gx, sy, dir, 2, -3, 1, 1);
        pctx.fillStyle = sp.beak;
        fillMirrored(pctx, gx, sy, dir, 3, -2, 1, 1);
        return;
      }

      // Grounded / Hopping / Pecking crisp 1:1 songbird
      const peck = (b.peckTimer > 0 && Math.sin(b.peckTimer * 22) > 0.2) ? 1 : 0;

      // Tiny feet on ground
      if (b.z < 1) {
        pctx.fillStyle = '#3a2d28';
        fillMirrored(pctx, gx, sy, dir, -1, 0, 1, 1);
        fillMirrored(pctx, gx, sy, dir, 1, 0, 1, 1);
      }

      // Tail feather
      pctx.fillStyle = sp.wing;
      fillMirrored(pctx, gx, sy, dir, -3, -2, 2, 1);

      // Plump back & breast
      pctx.fillStyle = sp.back;
      fillMirrored(pctx, gx, sy, dir, -1, -3, 3, 2);
      pctx.fillStyle = sp.breast;
      fillMirrored(pctx, gx, sy, dir, 0, -2, 2, 1);
      pctx.fillStyle = sp.wing;
      fillMirrored(pctx, gx, sy, dir, -1, -2, 1, 1);

      // Head (dips 1px on peck)
      pctx.fillStyle = sp.head;
      fillMirrored(pctx, gx, sy, dir, 1, -4 + peck, 2, 2);
      if (sp.crest) {
        pctx.fillStyle = sp.crest;
        fillMirrored(pctx, gx, sy, dir, 1, -5 + peck, 1, 1);
      }
      if (sp.mask) {
        pctx.fillStyle = sp.mask;
        fillMirrored(pctx, gx, sy, dir, 2, -3 + peck, 1, 1);
      }
      // Eye & beak
      pctx.fillStyle = '#1a1f2b';
      fillMirrored(pctx, gx, sy, dir, 2, -4 + peck, 1, 1);
      pctx.fillStyle = sp.beak;
      fillMirrored(pctx, gx, sy, dir, 3, -3 + peck, 1, 1);
    }

    // -----------------------------------------------------------------------
    // PUBLIC RENDERING: SKY / OVERLAY LAYER
    // (Startled High Songbirds, High Flocks, Tree Shedding, Breeze Wisps,
    //  Dusk/Night Fireflies & Street-Lamp Moths!)
    // -----------------------------------------------------------------------
    drawSky(pctx, camLeft, camTop, vw, vh, t, timeIdx) {
      const modeIdx = timeIdx !== undefined ? timeIdx : this.timeIdx;

      // 1. Startled Songbirds soaring high above roofs/trees
      if (modeIdx < 2) {
        for (let i = 0; i < this.songbirds.length; i++) {
          const s = this.songbirds[i];
          if (s.state !== 'fly_away' || s.z <= 12) continue;
          const sx = Math.round(s.x - camLeft);
          const sy = Math.round(s.y - s.z - camTop);
          if (sx < -16 || sx > vw + 16 || sy < -32 || sy > vh + 80) continue;
          this._drawSongbird(pctx, s, camLeft, camTop, t);
        }

        // 2. High-Flying Small Songbird Flocks (5×3 flapping birds + subtle ground shadow 22px below!)
        const birdCol = this.season === 'winter'
          ? '#b8323e'
          : (modeIdx === 1 ? '#4c3857' : '#3d5673');
        const birdHi = this.season === 'winter'
          ? '#ff7582'
          : (modeIdx === 1 ? '#9e7da8' : '#8ecae6');

        for (let fi = 0; fi < this.skyFlocks.length; fi++) {
          const fl = this.skyFlocks[fi];
          if (!fl.active) continue;
          const fx = Math.round(fl.x - camLeft);
          const fy = Math.round(fl.y - camTop);
          if (fx < -36 || fx > vw + 36 || fy < -36 || fy > vh + 36) continue;
          const dir = fl.vx >= 0 ? 1 : -1;

          for (let m = 0; m < fl.members.length; m++) {
            const mb = fl.members[m];
            const bx = fx + mb.ox * dir;
            const by = fy + mb.oy;
            const flapUp = (Math.floor(t * 7.2 + mb.phase) & 1) === 0;

            // Subtle dark ground shadow 22px below!
            pctx.fillStyle = 'rgba(22, 34, 52, 0.16)';
            pctx.fillRect(bx - 1, by + 22, flapUp ? 3 : 2, 1);

            // Crisp 5×3 pixel flapping bird silhouette
            if (flapUp) {
              pctx.fillStyle = birdCol;
              pctx.fillRect(bx - 2, by - 1, 1, 1);
              pctx.fillRect(bx - 1, by, 3, 1);
              pctx.fillRect(bx + 2, by - 1, 1, 1);
              pctx.fillStyle = birdHi;
              pctx.fillRect(bx, by, 1, 1);
            } else {
              pctx.fillStyle = birdCol;
              pctx.fillRect(bx - 2, by + 1, 1, 1);
              pctx.fillRect(bx - 1, by, 3, 1);
              pctx.fillRect(bx + 2, by + 1, 1, 1);
              pctx.fillStyle = birdHi;
              pctx.fillRect(bx, by, 1, 1);
            }
          }
        }
      }

      // 3. World-Space Tree Shedding (Sakura Petals, Dandelion Fluff, Spinning Maple Leaves)
      for (let i = 0; i < this.treeParticles.length; i++) {
        const p = this.treeParticles[i];
        const sx = Math.round(p.x - camLeft);
        const sy = Math.round(p.y - camTop);
        if (sx < -6 || sy < -6 || sx > vw + 6 || sy > vh + 6) continue;
        const age = 1 - Math.max(0, Math.min(1, p.life / p.maxLife));
        const alpha = age < 0.08 ? (age / 0.08) * 0.92 : (age > 0.78 ? (1 - (age - 0.78) / 0.22) * 0.92 : 0.92);
        if (alpha <= 0.04) continue;
        pctx.globalAlpha = alpha;

        if (p.kind === 'dandelion') {
          pctx.fillStyle = p.col2;
          pctx.fillRect(sx, sy - 1, 1, 1);
          pctx.fillStyle = p.col;
          pctx.fillRect(sx, sy, 1, 1);
        } else if (p.kind === 'maple') {
          const spin = Math.floor(p.phase * 1.4) & 3;
          pctx.fillStyle = p.col;
          if (spin === 0) {
            pctx.fillRect(sx, sy, 2, 1);
            pctx.fillRect(sx + 1, sy - 1, 1, 1);
          } else if (spin === 1) {
            pctx.fillRect(sx, sy - 1, 1, 2);
            pctx.fillRect(sx + 1, sy, 1, 1);
          } else if (spin === 2) {
            pctx.fillRect(sx, sy, 2, 1);
          } else {
            pctx.fillRect(sx, sy, 1, 1);
            pctx.fillRect(sx + 1, sy + 1, 1, 1);
          }
          pctx.fillStyle = p.col2;
          pctx.fillRect(sx, sy, 1, 1);
        } else {
          // Spring sakura petal
          pctx.fillStyle = p.col;
          if (Math.sin(p.phase) > 0) {
            pctx.fillRect(sx, sy, 2, 1);
          } else {
            pctx.fillRect(sx, sy, 1, 1);
            pctx.fillRect(sx + 1, sy + 1, 1, 1);
          }
        }
      }
      pctx.globalAlpha = 1;

      // 4. Translucent 1px Curving Pixel Breeze Ribbon Wisps
      const wispCol = this.season === 'autumn' ? '#fff7e0' : '#f2fbff';
      const maxWispAlpha = modeIdx === 0 ? 0.28 : 0.18;
      pctx.fillStyle = wispCol;
      for (let i = 0; i < this.breezeWisps.length; i++) {
        const w = this.breezeWisps[i];
        const age = 1 - Math.max(0, Math.min(1, w.life / w.maxLife));
        const env = age < 0.22 ? (age / 0.22) : (age > 0.65 ? (1 - (age - 0.65) / 0.35) : 1);
        if (env <= 0.04) continue;
        const hx = Math.round(w.x - camLeft);
        const hy = Math.round(w.y - camTop);
        if (hx < -32 || hx > vw + 32 || hy < -16 || hy > vh + 16) continue;

        for (let k = 0; k < w.len; k++) {
          const frac = 1 - k / w.len; // 1 at head -> 0 at tail
          const segAlpha = env * maxWispAlpha * Math.sin(frac * Math.PI);
          if (segAlpha <= 0.025) continue;
          const px = hx - k;
          let py = hy + Math.round(Math.sin((w.x - k) * w.freq + w.phase) * w.amp);
          // Subtle graceful upward curl near the tail on curled wisps
          if (w.curl && k > w.len - 6) {
            const cu = (k - (w.len - 6)) / 6;
            py -= Math.round(Math.sin(cu * Math.PI) * 2.2);
          }
          pctx.globalAlpha = segAlpha;
          pctx.fillRect(px, py, 1, 1);
        }
      }
      pctx.globalAlpha = 1;

      // 5. Dusk & Night World Fireflies & Street-Lamp Moths
      if (modeIdx >= 1) {
        const duskMul = modeIdx === 1 ? 0.78 : 1.0;

        // World Fireflies
        for (let i = 0; i < this.fireflies.length; i++) {
          const f = this.fireflies[i];
          const sx = Math.round(f.x - camLeft);
          const sy = Math.round(f.y - camTop);
          if (sx < -8 || sy < -8 || sx > vw + 8 || sy > vh + 8) continue;
          const pulse = this._fireflyPulse(f, t) * duskMul;
          if (pulse <= 0.10) continue;

          // Soft 3×3 pixel cross aura
          if (pulse > 0.28) {
            pctx.globalAlpha = pulse * 0.34;
            pctx.fillStyle = f.hex;
            pctx.fillRect(sx - 1, sy, 3, 1);
            pctx.fillRect(sx, sy - 1, 1, 3);
          }
          // Bright crisp 1×1 glowing core
          pctx.globalAlpha = Math.min(1, 0.38 + pulse * 0.62);
          pctx.fillStyle = pulse > 0.72 ? '#ffffff' : f.hex;
          pctx.fillRect(sx, sy, 1, 1);
        }
        pctx.globalAlpha = 1;

        // Tiny Warm Fluttering Street-Lamp Moths (culled to nearby visible lamps!)
        const lMinX = camLeft - 24;
        const lMaxX = camLeft + vw + 24;
        const lMinY = camTop - 24;
        const lMaxY = camTop + vh + 24;
        for (let i = 0; i < this.lampMoths.length; i++) {
          const m = this.lampMoths[i];
          if (m.lx < lMinX || m.lx > lMaxX || m.ly < lMinY || m.ly > lMaxY) continue;
          const ang = t * m.speed + m.phase;
          const mx = Math.round(m.lx + Math.cos(ang) * m.rx + Math.sin(t * 9 + m.flutterSeed) * 1.4 - camLeft);
          const my = Math.round(m.ly + Math.sin(ang) * m.ry + Math.cos(t * 11 + m.flutterSeed) * 1.1 - camTop);
          const wingOpen = (Math.floor(t * 14 + m.flutterSeed) & 1) === 0;
          pctx.globalAlpha = 0.85 * duskMul;
          if (wingOpen) {
            pctx.fillStyle = m.col;
            pctx.fillRect(mx - 1, my, 3, 1);
            pctx.fillStyle = '#4a3b2c';
            pctx.fillRect(mx, my, 1, 1);
          } else {
            pctx.fillStyle = m.col;
            pctx.fillRect(mx, my - 1, 1, 1);
            pctx.fillStyle = '#4a3b2c';
            pctx.fillRect(mx, my, 1, 1);
          }
        }
        pctx.globalAlpha = 1;
      }
    }

    // -----------------------------------------------------------------------
    // PUBLIC RENDERING: NIGHT LIGHT HALOS FOR GLOWING VISIBLE FIREFLIES
    // -----------------------------------------------------------------------
    collectNightLights(frameLights, camLeft, camTop, vw, vh, t) {
      if (this.timeIdx < 1 || !frameLights) return;

      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        const pulse = this._fireflyPulse(f, t);
        if (pulse <= 0.25) continue;
        const lx = Math.round(f.x - camLeft);
        const ly = Math.round(f.y - camTop);
        if (lx < -28 || ly < -28 || lx > vw + 28 || ly > vh + 28) continue;
        const norm = (pulse - 0.25) / 0.75; // 0..1
        frameLights.push({
          lx,
          ly,
          r: 16 + norm * 8,
          color: f.rgb,
          strength: 0.45 + norm * 0.20
        });
      }
    }
  }

  global.PonyvilleAmbient = {
    AmbientEcosystem
  };
})(window);
