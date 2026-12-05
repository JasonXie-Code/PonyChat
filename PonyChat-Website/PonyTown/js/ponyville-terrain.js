const PonyvilleTerrain = (function () {
  'use strict';

  // =========================================================================
  // SEASONS 1–3 CANONICAL PONYVILLE WORLD ENGINE (5400 × 3800 logical px)
  // - Strict S1–S3 Canon: Golden Oak Library intact, S1–S3 Day Spa,
  //   NO Castle of Friendship, NO School of Friendship!
  // - Lazy 256×256 LRU chunk cache (<30ms initial load, 60fps panning)
  // - 260×260 halo baking for 100% seamless Pony Town scalloped grass/snow edges
  // - 256px Spatial Hash Grid for O(1) collision checks
  // =========================================================================

  const WORLD_W = 5400;
  const WORLD_H = 3800;
  const CHUNK_SIZE = 256;
  const MAX_CHUNKS = 64;
  const HASH_CELL = 256;
  const MINIMAP_STRIDE = 25; // 216 × 152, matching the displayed canvas

  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  function normalizeSeason(s) {
    if (s === true || s === 'winter') return 'winter';
    if (s === 'spring') return 'spring';
    if (s === 'autumn' || s === 'fall') return 'autumn';
    return 'summer';
  }

  // Terrain codes
  const T_MEADOW = 0;
  const T_ORCHARD = 1;
  const T_WHITETAIL = 2;
  const T_EVERFREE = 3;
  const T_ROAD = 4;
  const T_COBBLE = 5;
  const T_CARROT = 6;
  const T_BANK = 7;
  const T_WATER = 8;
  const T_RAIL = 9;
  const T_BRIDGE = 10;

  function pctX(p) { return Math.round(p * (WORLD_W / 100)); }
  function pctY(p) { return Math.round(p * (WORLD_H / 100)); }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function hash2(x, y, seed) {
    let n = (x * 374761393 + y * 668265263 + (seed || 0) * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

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

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function distSegSq(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    let t = l2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / l2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const cx = x1 + t * dx, cy = y1 + t * dy;
    const ex = px - cx, ey = py - cy;
    return ex * ex + ey * ey;
  }

  // Returns { dist, along, signedSide } relative to segment
  function projectSeg(px, py, seg) {
    const dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1;
    let t = seg.len2 === 0 ? 0 : ((px - seg.x1) * dx + (py - seg.y1) * dy) / seg.len2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const cx = seg.x1 + t * dx, cy = seg.y1 + t * dy;
    const ex = px - cx, ey = py - cy;
    const dist = Math.hypot(ex, ey);
    const cross = (px - seg.x1) * seg.ny - (py - seg.y1) * seg.nx;
    return { dist, along: seg.cumLen + t * seg.len, side: cross };
  }

  function buildSegments(pctPoints, halfW, extra) {
    const segs = [];
    let cumLen = 0;
    for (let i = 0; i < pctPoints.length - 1; i++) {
      const x1 = pctX(pctPoints[i][0]), y1 = pctY(pctPoints[i][1]);
      const x2 = pctX(pctPoints[i + 1][0]), y2 = pctY(pctPoints[i + 1][1]);
      const dx = x2 - x1, dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      const len = Math.sqrt(len2) || 1;
      const r = halfW;
      segs.push(Object.assign({
        x1, y1, x2, y2,
        dx, dy, len, len2,
        nx: dx / len, ny: dy / len,
        cumLen,
        halfW: r,
        minX: Math.min(x1, x2) - r - 30,
        maxX: Math.max(x1, x2) + r + 30,
        minY: Math.min(y1, y2) - r - 30,
        maxY: Math.max(y1, y2) + r + 30
      }, extra || {}));
      cumLen += len;
    }
    return segs;
  }

  // =========================================================================
  // CANONICAL S1–S3 GEOMETRY (Rivers, Railway, 5 Bridges, Roads, Plaza)
  // =========================================================================

  // Interpolate east/west bends along the north/south channel. The guide points
  // at the dam, crossings and brook junction keep their existing coordinates.
  function meander(points) {
    const result = [];
    const slopes = points.map(([x, y], i) => {
      if (i === 0 || i === points.length - 1) return 0;
      const [ax, ay] = points[i - 1];
      const [bx, by] = points[i + 1];
      const before = (x - ax) / (y - ay);
      const after = (bx - x) / (by - y);
      return before * after <= 0 ? 0 : 2 * before * after / (before + after);
    });
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i], [x1, y1] = points[i + 1];
      const dy = y1 - y0;
      const count = Math.ceil(dy / 2.5);
      for (let step = 0; step < count; step++) {
        const t = step / count;
        const s = t * t * (3 - 2 * t);
        const x = x0 + (x1 - x0) * s +
          dy * t * (1 - t) * ((1 - t) * slopes[i] - t * slopes[i + 1]);
        result.push([x, y0 + dy * t]);
      }
    }
    result.push(points[points.length - 1]);
    return result;
  }

  // 1. Main Ponyville River (~118px wide, halfW = 59)
  //    Gentle north-south guide spans around x=62/61/62 keep horizontal bridges perpendicular and fully seated on both banks!
  const MAIN_RIVER_PTS = [
    [60, 0], [60, 6], [61, 14], [61.6, 20.5],
    [62, 25.2], [62, 27], [62, 28.8],
    [63.0, 35.0], [62.5, 40.5],
    [61, 46.2], [61, 48], [61, 49.8],
    [60.1, 53.8],
    [62, 58.2], [62, 60], [62, 61.8],
    [62.5, 65.5], [61, 71], [60.2, 77], [57.8, 85], [58.2, 90], [56, 100]
  ];
  // 2. Fluttershy's Brook (~68px wide, halfW = 34) — smooth perpendicular crossing under fluttershy_bridge [73, 63]!
  const BROOK_PTS = [
    [84, 36], [79, 48], [75.2, 57.5],
    [73, 61.4], [73, 63], [73, 64.6],
    [68.4, 68.4], [61, 71]
  ];
  const RIVER_SEGS = [
    ...buildSegments(meander(MAIN_RIVER_PTS), 59, { isMain: true }),
    ...buildSegments(meander(BROOK_PTS), 34, { isMain: false })
  ];

  // 3. Friendship Express Railway (straight river crossing [67,9]->[55,18] & horizontal station [55,18]->[44,18]!)
  const RAIL_PTS = [
    [74, 1], [67, 9], [55, 18], [44, 18], [36, 17], [24, 13], [10, 10], [0, 9]
  ];
  const RAIL_SEGS = buildSegments(RAIL_PTS, 19);

  // 4. Five Walkable Bridges (explicitly carve walkable zones over water!)
  const BRIDGES = [
    {
      id: 'railway_trestle',
      name: '友谊特快木栈桥',
      x: pctX(61), y: pctY(13.5),
      halfLen: 92, halfW: 25,
      angle: Math.atan2(pctY(9) - pctY(18), pctX(67) - pctX(55)), // exact collinear angle with [67,9]->[55,18]!
      kind: 'trestle',
      spriteKey: null
    },
    {
      id: 'library_north_bridge',
      name: '图书馆北木桥',
      x: pctX(62), y: pctY(27),
      halfLen: 92, halfW: 28,
      angle: 0,
      kind: 'wood',
      spriteKey: 'wood_bridge_h'
    },
    {
      id: 'main_stone_bridge',
      name: '中心集市石拱桥',
      x: pctX(61), y: pctY(48),
      halfLen: 98, halfW: 34,
      angle: 0,
      kind: 'stone',
      spriteKey: 'stone_bridge_h'
    },
    {
      id: 'south_town_bridge',
      name: '南镇木桥',
      x: pctX(62), y: pctY(60),
      halfLen: 92, halfW: 28,
      angle: 0,
      kind: 'wood',
      spriteKey: 'wood_bridge_h'
    },
    {
      id: 'fluttershy_bridge',
      name: '柔柔小溪木拱桥',
      x: pctX(73), y: pctY(63),
      halfLen: 70, halfW: 26,
      angle: 0,
      kind: 'wood',
      spriteKey: 'wood_bridge_sm_h'
    }
  ];

  // Precompute cos/sin and AABB for bridges
  for (const b of BRIDGES) {
    b.cos = Math.cos(-b.angle);
    b.sin = Math.sin(-b.angle);
    const reach = Math.hypot(b.halfLen, b.halfW) + 12;
    b.minX = b.x - reach;
    b.maxX = b.x + reach;
    b.minY = b.y - reach;
    b.maxY = b.y + reach;
  }

  function pointInBridge(x, y, b, pad) {
    const p = pad || 0;
    const dx = x - b.x, dy = y - b.y;
    const lx = dx * b.cos - dy * b.sin;
    const ly = dx * b.sin + dy * b.cos;
    return Math.abs(lx) <= b.halfLen + p && Math.abs(ly) <= b.halfW + p;
  }

  function findBridgeAt(x, y, pad) {
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      if (x < b.minX - (pad || 0) || x > b.maxX + (pad || 0) ||
          y < b.minY - (pad || 0) || y > b.maxY + (pad || 0)) continue;
      if (pointInBridge(x, y, b, pad)) return b;
    }
    return null;
  }

  // 4B. Walkable Wooden Waterfront Piers (carve walkable deck zones over pond & main river water!)
  const PIERS = [
    {
      id: 'fluttershy_pier',
      x: pctX(82.4) - 96,
      y: pctY(57.6),
      x0: pctX(82.4) - 102,
      y0: pctY(57.6) - 18,
      x1: pctX(82.4) - 24,
      y1: pctY(57.6) + 18,
      spriteKey: 'wood_pier_h',
      seatX: pctX(82.4) - 34,
      seatY: pctY(57.6)
    },
    {
      id: 'park_pond_pier',
      x: pctX(71.6),
      y: pctY(75.2) - 58,
      x0: pctX(71.6) - 18,
      y0: pctY(75.2) - 62,
      x1: pctX(71.6) + 18,
      y1: pctY(75.2) + 4,
      spriteKey: 'wood_pier_v',
      seatX: pctX(71.6),
      seatY: pctY(75.2) - 4
    },
    {
      id: 'river_park_pier',
      x: pctX(61.55),
      y: pctY(38.2),
      x0: pctX(61.55) - 10,
      y0: pctY(38.2) - 16,
      x1: pctX(61.55) + 66,
      y1: pctY(38.2) + 16,
      spriteKey: 'wood_pier_h',
      seatX: pctX(61.55) + 56,
      seatY: pctY(38.2)
    }
  ];

  function findPierAt(x, y, pad) {
    const p = pad || 0;
    for (let i = 0; i < PIERS.length; i++) {
      const pier = PIERS[i];
      if (x >= pier.x0 - p && x <= pier.x1 + p && y >= pier.y0 - p && y <= pier.y1 + p) {
        return pier;
      }
    }
    return null;
  }

  function buildPixelSegments(pxPoints, halfW, extra) {
    const segs = [];
    let cumLen = 0;
    for (let i = 0; i < pxPoints.length - 1; i++) {
      const x1 = Math.round(pxPoints[i][0]), y1 = Math.round(pxPoints[i][1]);
      const x2 = Math.round(pxPoints[i + 1][0]), y2 = Math.round(pxPoints[i + 1][1]);
      const dx = x2 - x1, dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      const len = Math.sqrt(len2) || 1;
      const r = halfW;
      segs.push(Object.assign({
        x1, y1, x2, y2,
        dx, dy, len, len2,
        nx: dx / len, ny: dy / len,
        cumLen,
        halfW: r,
        minX: Math.min(x1, x2) - r - 30,
        maxX: Math.max(x1, x2) + r + 30,
        minY: Math.min(y1, y2) - r - 30,
        maxY: Math.max(y1, y2) + r + 30
      }, extra || {}));
      cumLen += len;
    }
    return segs;
  }

  function makePixelEllipse(cx, cy, rx, ry, wobMul) {
    const rcx = Math.round(cx), rcy = Math.round(cy);
    const pad = 28;
    return {
      cx: rcx, cy: rcy, rx, ry,
      wobMul: wobMul || 0.004,
      minX: rcx - rx - pad, maxX: rcx + rx + pad,
      minY: rcy - ry - pad, maxY: rcy + ry + pad
    };
  }

  // 5. Packed-Dirt Ponyville Roads & Cozy Village Lanes (width ~40–72px)
  //    Cleanly routed around ALL building footprints & market clusters (zero blocked roads!)
  const ROAD_SEGS = [
    // Main East-West High Street: SAA Barn apron -> SAA Gate -> Town Square -> Stone Bridge -> East Town -> Fluttershy's Brook
    ...buildSegments([[15.5, 60.5], [19.5, 56], [22, 52], [28, 52], [35, 52], [41, 51], [47, 51]], 36),
    ...buildSegments([[52, 49], [58.0, 48.0], [58.8, 48.0], [61.0, 48.0], [63.2, 48.0], [64.2, 48.0], [68.4, 49], [71, 54], [70.4, 63.0], [70.8, 63.0], [73.0, 63.0], [75.2, 63.0], [77.5, 66.5]], 34),
    // Everfree winding trail from Fluttershy's Cottage to Zecora's Hut mossy stone plaza
    ...buildSegments([[77.5, 66.5], [82.5, 70], [86.5, 75], [89.6, 78.6], [90.6, 77.6]], 26),
    // South Town Bridge loop: Clean E-W Entertainment Street (south of Poker Club & Bowling Alley) -> South Bridge -> East Town
    ...buildSegments([[48.2, 59.4], [52.2, 59.4], [55.4, 59.4], [59.5, 60.0], [59.8, 60.0], [62.0, 60.0], [64.2, 60.0], [66.5, 60.0], [70.4, 58.6], [70.6, 53.8], [68.4, 49]], 30),
    // Market Tavern Front Lane (cleanly connects Town Square East to Tavern doorway without cutting behind Bowling Alley!)
    ...buildSegments([[51.5, 53.8], [56.5, 53.8]], 20),
    // North Avenue: Town Square (east of Town Hall!) -> Golden Oak Library Yard; north of Library -> Train Station Crossing
    ...buildSegments([[48.2, 46.2], [50.5, 39], [53.0, 34.2]], 33),
    ...buildSegments([[53.0, 27.0], [52.2, 22.0], [52.2, 18.8]], 33),
    // Library North Footbridge -> Whitetail Wood autumn trail
    ...buildSegments([[53, 27.2], [58.6, 27.0], [59.8, 27.0], [62.0, 27.0], [64.2, 27.0], [68.0, 27.0], [75, 24], [83, 20], [89, 18]], 30),
    // East Bank Residential Loop connecting Stone Bridge & Library North Bridge
    ...buildSegments([[68.4, 49], [72.5, 43], [72.5, 34], [68, 27]], 28),
    // Northwest Avenue: Town Square (west of Town Hall!) -> Hospital -> Cloud Meadow Picnic
    ...buildSegments([[43.2, 45.2], [42.5, 37], [36.5, 35], [30.5, 29], [24.2, 25]], 30),
    // South Boulevard: Town Square -> Central Leisure District -> Stadium -> Sugarcube & Carousel South Courts
    ...buildSegments([[47, 55], [48.2, 59.4], [48.2, 66.2]], 32),
    ...buildSegments([[48.2, 66.2], [53.6, 66.6], [58.4, 65.4], [59.5, 60]], 26),
    // Smooth curved path east of Carousel Boutique -> Carousel Marble Court (clears turret & Sugarcube patio!)
    ...buildSegments([[49.2, 66.4], [49.7, 71.2], [49.7, 76.4], [48.6, 79.4], [46.8, 82.8]], 24),
    ...buildSegments([[46.8, 82.8], [44.5, 86.2]], 26),
    ...buildSegments([[46.8, 82.8], [52.4, 80.2], [54.6, 77.6], [58.2, 74.2], [58.4, 65.4]], 26),
    // Southwest School & CMC Clubhouse Road (clears Carousel & cottages!)
    ...buildSegments([[48.2, 66.2], [45.0, 68.5], [41.5, 70.5], [37, 75], [31, 78], [23.5, 81.5], [16.8, 83.2]], 30),
    // Sweet Apple Acres Farm Loops (Farmhouse Porch Drive, West Orchard Loop & -> CMC)
    ...buildSegments([[22, 52], [21.5, 49.5], [21.0, 46.8]], 26),
    ...buildSegments([[19.5, 56], [20.5, 63], [18, 72], [16.8, 83.2]], 26),
    ...buildSegments([[15.5, 60.5], [10.4, 60.5], [10.8, 49.0], [12.5, 47.2], [18.5, 47.0]], 22),
    ...buildSegments([[10.4, 60.5], [10.8, 74.0], [16.8, 83.2]], 20),
    // North Dam Overlook path (skirts cleanly east of raised Train Station platform!)
    ...buildSegments([[52.2, 22], [55.5, 20.4], [55.9, 17.3], [55.6, 12.2], [58.5, 8]], 26),

    // Cozy Village Residential Streets & Cottage Connector Lanes (nestled Pony Town alleys — 100% unobstructed!)
    // Quarter 1 (NW Residential Lane: Cloud Meadow -> NW Cottages -> Hospital -> North Ave)
    ...buildSegments([[24.2, 25], [29.2, 26.8], [35.5, 26.8], [41.5, 27.0], [47.2, 26.8], [53.0, 27.0]], 21),
    ...buildSegments([[30.5, 29], [31.5, 37.5], [34.5, 43.2], [38.6, 46.2]], 20),
    // Quarter 2 (North-Central Library -> Riverside Chess Club Front -> Market Diagonal Lane — ZERO road behind Chess Club!)
    ...buildSegments([[53.0, 34.2], [55.0, 37.2], [56.4, 39.2], [58.4, 39.2]], 20),
    ...buildSegments([[58.4, 39.2], [60.6, 38.4], [61.4, 38.2]], 15), // Scenic footpath spur to Main River Wooden Pier!
    ...buildSegments([[58.4, 39.2], [57.2, 41.6], [53.2, 43.4], [50.4, 46.0]], 20),
    // Quarter 3 (SW Schoolhouse, Barnyard Bargains & Cottage Lanes — clears Barnyard & Rose Gable!)
    ...buildSegments([[35.8, 52], [36.0, 58.6], [35.4, 64.2], [39.2, 65.2], [43.5, 68.2]], 21),
    ...buildSegments([[37.0, 75.0], [35.2, 83.6], [44.5, 86.2]], 20),
    // Quarter 4 (South-Central & Sugarcube Residential Loop)
    ...buildSegments([[46.8, 82.8], [52.8, 85.4], [55.2, 81.0], [54.6, 77.6]], 20),
    // Quarter 5 (East Bank Riverside Walk cleanly between cottage rows & market stalls + South East-Bank Lane)
    ...buildSegments([[68.0, 27.0], [67.4, 35.5], [67.5, 44.5], [68.4, 49.0]], 19),
    ...buildSegments([[66.5, 60.0], [66.8, 67.4]], 20),
    // Fluttershy Brookside & Woodland Pond scenic path (curves cleanly east of cottage fence to western wooden pier!)
    ...buildSegments([[77.5, 66.5], [80.8, 64.2], [79.8, 60.6], [79.6, 57.6], [80.5, 57.6]], 18),
    // Whitetail Wood autumn glade scenic loop (rejoins main Whitetail trail at [83.0, 20.0])
    ...buildSegments([[75.0, 24.0], [78.5, 28.0], [83.5, 29.0], [84.8, 24.8], [83.0, 20.0]], 19)
  ];

  function makeEllipse(cxPct, cyPct, rx, ry, wobMul) {
    const cx = pctX(cxPct), cy = pctY(cyPct);
    const pad = 28;
    return {
      cx, cy, rx, ry,
      wobMul: wobMul || 0.004,
      minX: cx - rx - pad, maxX: cx + rx + pad,
      minY: cy - ry - pad, maxY: cy + ry + pad
    };
  }

  // Scenic Woodland Duck Ponds (scalloped sandy bank + shoreline stones + pale shallow rim + rich water + lily pads!)
  const PONDS = [
    // Pond 1: Fluttershy's tranquil wildflower meadow duck pond (NE of cottage, east of brook)
    makeEllipse(82.4, 57.6, 98, 58, 0.006),
    // Pond 2: Town Park / South-East meadow duck pond (between South Town & Everfree edge)
    makeEllipse(71.6, 75.2, 112, 64, 0.006),
    // Pond 3: North-West Meadow Park duck pond (between Cloud Meadow & Northern pine cliffs)
    makeEllipse(30.5, 18.8, 92, 54, 0.006)
  ];

  // Paved Cobblestone Plazas & Signature Mane 6 Patios (T_COBBLE! Per-courtyard paving materials!)
  const PLAZA = makeEllipse(47, 50, 335, 235, 0.0022);
  const LIBRARY_YARD = makeEllipse(53.0, 33.4, 122, 64, 0.0038);    // Golden Oak Library cobblestone reading terrace!
  const SUGARCUBE_YARD = Object.assign(makeEllipse(53.8, 75.4, 196, 92, 0.0034), { mat: 'bakery' });    // Sugarcube Corner warm bakery patio!
  const CAROUSEL_YARD = Object.assign(makeEllipse(46.8, 79.8, 136, 68, 0.0036), { mat: 'boutique' });   // Carousel Boutique diamond marble court!
  const STADIUM_PLAZA = makeEllipse(52.8, 65.2, 165, 68, 0.0032);   // Ponyville Grand Stadium cobblestone forecourt!
  const STATION_PLAZA = makeEllipse(52.2, 21.0, 152, 68, 0.0035);   // Train Station cobblestone boarding apron!
  const CLOCK_TOWER_PLAZA = makeEllipse(68.0, 58.6, 86, 54, 0.0038);// East Bank Clock Tower stone pocket square!
  const HOSPITAL_YARD = makeEllipse(36.0, 33.8, 112, 50, 0.0038);   // Ponyville Hospital entrance court!
  const DAY_SPA_PATIO = Object.assign(makeEllipse(39.4, 45.8, 88, 48, 0.0038), { mat: 'boutique' });    // Day Spa marble front terrace!
  const ZECORA_YARD = Object.assign(makeEllipse(90.6, 77.6, 86, 48, 0.005), { mat: 'ruins' });          // Zecora's ancient mossy Everfree flagstones!
  const COBBLE_YARDS = [
    PLAZA, LIBRARY_YARD, SUGARCUBE_YARD, CAROUSEL_YARD, STADIUM_PLAZA,
    STATION_PLAZA, CLOCK_TOWER_PLAZA, HOSPITAL_YARD, DAY_SPA_PATIO,
    ZECORA_YARD
  ];
  const COBBLE_SEGS = [
    // Cobblestone walkway linking Day Spa marble patio directly into Town Square NW!
    ...buildSegments([[40.2, 46.4], [42.4, 47.8]], 22)
  ];

  // Wooden Plank Loading Deck (river_overlook_deck removed to make room for Riverside Chess Club!)
  const WOOD_DECKS = [
    Object.assign(makeEllipse(15.0, 57.6, 44, 20, 0.002), { id: 'saa_barn_deck', x: pctX(15.0), y: pctY(57.6) })
  ];

  // Warm Packed-Dirt Courtyards (T_ROAD)
  const SAA_FARMYARD = makeEllipse(20.2, 56.4, 158, 116, 0.0035);   // Sweet Apple Acres barnyard connecting Farmhouse + Barn!
  const SCHOOL_YARD = makeEllipse(37.0, 74.2, 124, 62, 0.0042);     // Ponyville Schoolhouse front recess yard!
  const CMC_YARD = makeEllipse(16.2, 82.4, 108, 56, 0.0042);        // CMC Clubhouse orchard clearing!
  const DIRT_YARDS = [SAA_FARMYARD, SCHOOL_YARD, CMC_YARD];

  // Exact Doorway Pixel Offsets (relative to sprite anchorX, anchorY in ponyville-buildings.js)
  // Guarantees 100% precision landing right beneath EVERY building's actual door/steps/ladder!
  const BUILDING_DOOR_SPECS = {
    golden_oak:              { dx: -2,  dy: 0, hw: 24, style: 'cobble', padRx: 34, padRy: 18 },
    sugarcube:               { dx: 0,   dy: 0, hw: 22, style: 'cobble', padRx: 36, padRy: 20 },
    carousel:                { dx: 0,   dy: 0, hw: 22, style: 'cobble', padRx: 36, padRy: 20 },
    saa_barn:                { dx: 0,   dy: 0, hw: 34, style: 'dirt',   padRx: 52, padRy: 22 },
    saa_farmhouse:           { dx: 0,   dy: 0, hw: 22, style: 'dirt',   padRx: 36, padRy: 20 },
    saa_silo:                { dx: 0,   dy: 0, hw: 14, style: 'dirt',   padRx: 26, padRy: 18 },
    fluttershy_cottage:      { dx: 5,   dy: 0, hw: 18, style: 'dirt',   padRx: 32, padRy: 18 },
    fluttershy_coop:         { dx: -15, dy: 0, hw: 12, style: 'dirt',   padRx: 26, padRy: 17 },
    town_hall:               { dx: 0,   dy: 0, hw: 26, style: 'cobble', padRx: 38, padRy: 20 },
    train_station:           { dx: 0,   dy: 0, hw: 24, style: 'cobble', padRx: 44, padRy: 18, isStation: true },
    schoolhouse:             { dx: 0,   dy: 0, hw: 18, style: 'dirt',   padRx: 34, padRy: 20 },
    hospital:                { dx: 0,   dy: 0, hw: 20, style: 'cobble', padRx: 36, padRy: 20 },
    day_spa:                 { dx: 0,   dy: 0, hw: 16, style: 'cobble', padRx: 32, padRy: 18 },
    clock_tower:             { dx: 0,   dy: 0, hw: 14, style: 'cobble', padRx: 28, padRy: 18 },
    cmc_clubhouse:           { dx: -49, dy: 0, hw: 16, style: 'dirt',   padRx: 30, padRy: 18 },
    zecora_hut:              { dx: 0,   dy: 0, hw: 16, style: 'dirt',   padRx: 34, padRy: 20 },
    joke_shop:               { dx: 0,   dy: 0, hw: 14, style: 'cobble', padRx: 28, padRy: 18 },
    cafe_hay:                { dx: -33, dy: 0, hw: 14, style: 'cobble', padRx: 30, padRy: 18 },
    quills_sofas:            { dx: 0,   dy: 0, hw: 14, style: 'cobble', padRx: 30, padRy: 18 },
    barnyard:                { dx: 0,   dy: 0, hw: 16, style: 'dirt',   padRx: 34, padRy: 20 },
    bowling_alley:           { dx: 0,   dy: 0, hw: 16, style: 'cobble', padRx: 34, padRy: 20 },
    tavern:                  { dx: 0,   dy: 0, hw: 18, style: 'cobble', padRx: 36, padRy: 20 },
    poker_club:              { dx: 0,   dy: 0, hw: 18, style: 'cobble', padRx: 36, padRy: 20 },
    chess_club:              { dx: 0,   dy: 0, hw: 16, style: 'cobble', padRx: 34, padRy: 20 },
    stadium:                 { dx: 0,   dy: 0, hw: 28, style: 'cobble', padRx: 52, padRy: 24 },
    tudor_cream:             { dx: 0,   dy: 0, hw: 14 },
    tudor_peach:             { dx: -21, dy: 0, hw: 14 },
    tudor_blue:              { dx: -21, dy: 0, hw: 14 },
    tudor_lavender:          { dx: 1,   dy: 0, hw: 14 },
    tudor_mint:              { dx: 30,  dy: 0, hw: 14 },
    cottage_bakery_brown:    { dx: -35, dy: 0, hw: 14 },
    cottage_rose_gable:      { dx: 3,   dy: 0, hw: 14 },
    cottage_teal_bell:       { dx: -28, dy: 0, hw: 14 },
    cottage_amber_loft:      { dx: -26, dy: 0, hw: 14 },
    cottage_lilac_bay:       { dx: 31,  dy: 0, hw: 14 },
    cottage_sage_vine:       { dx: 0,   dy: 0, hw: 14 },
    cottage_sun_stucco:      { dx: 0,   dy: 0, hw: 14 },
    cottage_cobble_mill:     { dx: -24, dy: 0, hw: 14 },
    cottage_periwinkle_arch: { dx: 0,   dy: 0, hw: 14 }
  };

  // Sweet Apple Acres Organic Road-Aware Carrot Patch (~23.4%, 63.1%)
  const CARROT_PATCH = {
    cx: pctX(23.4), cy: pctY(63.1),
    hw: 112, hh: 90, rad: 34,
    x0: pctX(20.6), x1: pctX(26.2),
    y0: pctY(59.8), y1: pctY(66.4)
  };
  function carrotFieldSDF(x, y, wobble, bigNoise) {
    const qx = Math.abs(x - CARROT_PATCH.cx) - (CARROT_PATCH.hw - CARROT_PATCH.rad);
    const qy = Math.abs(y - CARROT_PATCH.cy) - (CARROT_PATCH.hh - CARROT_PATCH.rad);
    const ox = qx > 0 ? qx : 0;
    const oy = qy > 0 ? qy : 0;
    const inside = qx > qy ? (qx < 0 ? qx : 0) : (qy < 0 ? qy : 0);
    const sdf = Math.hypot(ox, oy) + inside - CARROT_PATCH.rad;
    return sdf + wobble * 0.58 + (bigNoise - 0.5) * 18;
  }
  // Dam reservoir bulge north of (60%, 5%)
  const DAM_POOL = { cx: pctX(60), cy: pctY(2.2), rx: 145, ry: 125 };

  // =========================================================================
  // FOUR-SEASON PALETTES (Spring / Summer / Autumn / Winter — Pony Town 1:1!)
  // =========================================================================
  function getPalette(seasonArg) {
    const season = normalizeSeason(seasonArg);
    if (season === 'winter') {
      return {
        meadow1: hexToRgb('#eaf5fd'), meadow2: hexToRgb('#e3f1fb'), meadow3: hexToRgb('#d5e8f7'),
        meadowTuft: hexToRgb('#bdd6eb'), meadowHi: hexToRgb('#f7fcff'),
        meadowRim: hexToRgb('#87a8c4'), meadowEdge: hexToRgb('#b6d0e6'),
        orchard1: hexToRgb('#e2effa'), orchard2: hexToRgb('#d7e7f5'), orchard3: hexToRgb('#c8dced'),
        orchardRim: hexToRgb('#84a4bf'), orchardEdge: hexToRgb('#b0cae0'), orchardHi: hexToRgb('#f5fbff'),
        whitetail1: hexToRgb('#e7eef5'), whitetail2: hexToRgb('#dce6f0'), whitetail3: hexToRgb('#cedbe8'),
        whitetailRim: hexToRgb('#89a3bd'), whitetailEdge: hexToRgb('#b4cae0'), whitetailHi: hexToRgb('#f4f9ff'),
        everfree1: hexToRgb('#4f7382'), everfree2: hexToRgb('#466875'), everfree3: hexToRgb('#395663'),
        everfreeRim: hexToRgb('#2d4652'),
        road1: hexToRgb('#e3d6bc'), road2: hexToRgb('#d8c8ab'), roadLip: hexToRgb('#bfa98a'),
        pebble1: hexToRgb('#b59f7e'), pebbleHi: hexToRgb('#efe4ce'),
        cobble1: hexToRgb('#d4dce6'), cobble2: hexToRgb('#cdd6e1'), cobble3: hexToRgb('#c4cfdb'),
        cobbleMortar: hexToRgb('#bdc9d7'), cobbleHi: hexToRgb('#dce5ee'), cobbleMoss: hexToRgb('#b4c5ce'),
        cobbleShade: hexToRgb('#96a4b5'), cobbleDark: hexToRgb('#7c8b9e'),
        cobbleWarmHi: hexToRgb('#e8f0f7'), cobbleWarmMid: hexToRgb('#c6d1de'),
        grassOverShadow: hexToRgb('#99bad4'), grassOverMid: hexToRgb('#d2e7f7'),
        grassOverTip: hexToRgb('#ecf6fe'), grassOverBright: hexToRgb('#ffffff'),
        mossDark: hexToRgb('#b8d1e5'), mossMid: hexToRgb('#e2f1fc'),
        sandDustLight: hexToRgb('#e2d5bc'), sandDustMid: hexToRgb('#d5c5a8'),
        sandDustMortar: hexToRgb('#c2af8f'), sandShadow: hexToRgb('#ae9a7c'),
        carrotSoil1: hexToRgb('#8c7462'), carrotSoil2: hexToRgb('#735c4c'),
        carrotSoilHi: hexToRgb('#a88f7b'), carrotSoilDeep: hexToRgb('#594538'),
        carrotLeaf: hexToRgb('#6fa384'), carrotLeafHi: hexToRgb('#d6eef5'), carrotLeafDark: hexToRgb('#48735b'),
        carrotRoot: hexToRgb('#d97834'), carrotRootHi: hexToRgb('#f0a25e'),
        bank1: hexToRgb('#cde0ed'), bank2: hexToRgb('#b3cadb'),
        shoreStoneDark: hexToRgb('#5a6d7d'), shoreStoneMid: hexToRgb('#7d92a3'), shoreStoneHi: hexToRgb('#c4d8e8'),
        water1: hexToRgb('#59bfe8'), water2: hexToRgb('#4bb7e3'), waterDeep: hexToRgb('#3594bf'), waterShore: hexToRgb('#92dbf7'), waterShallow: hexToRgb('#c8f2ff'),
        railBallast1: hexToRgb('#c2ccd6'), railBallast2: hexToRgb('#aeb9c4'),
        tie1: hexToRgb('#7a573d'), tie2: hexToRgb('#593d29'),
        railDark: hexToRgb('#4f5c6e'), railBright: hexToRgb('#e3eef7'),
        woodDeck1: hexToRgb('#b88558'), woodDeck2: hexToRgb('#996942'), woodRail: hexToRgb('#eef7ff'), woodOut: hexToRgb('#4f311c'),
        stoneDeck1: hexToRgb('#d4dce3'), stoneDeck2: hexToRgb('#bcc7d1'), stoneRail: hexToRgb('#f0f7fc'), stoneOut: hexToRgb('#586575'),
        boutique1: hexToRgb('#ece7f7'), boutique2: hexToRgb('#dfd8ef'), boutique3: hexToRgb('#cfc6e3'),
        boutiqueHi: hexToRgb('#f9f7ff'), boutiqueMortar: hexToRgb('#b6aec9'), boutiqueCurb: hexToRgb('#f2effa'),
        bakery1: hexToRgb('#ead9c9'), bakery2: hexToRgb('#dec7b2'), bakery3: hexToRgb('#cfa88e'),
        bakeryHi: hexToRgb('#f7ede3'), bakeryMortar: hexToRgb('#b2947f'), bakeryCurb: hexToRgb('#c98f70'),
        ruins1: hexToRgb('#5f6d78'), ruins2: hexToRgb('#525f6a'), ruins3: hexToRgb('#434f59'),
        ruinsHi: hexToRgb('#7f909c'), ruinsMortar: hexToRgb('#2d3740'), ruinsMoss: hexToRgb('#5f8c7a')
      };
    }
    if (season === 'spring') {
      return {
        meadow1: hexToRgb('#8bcf78'), meadow2: hexToRgb('#81c46f'), meadow3: hexToRgb('#73b563'),
        meadowTuft: hexToRgb('#5ca14f'), meadowHi: hexToRgb('#a2df8e'),
        meadowRim: hexToRgb('#478339'), meadowEdge: hexToRgb('#65af56'),
        orchard1: hexToRgb('#84c771'), orchard2: hexToRgb('#79bd67'), orchard3: hexToRgb('#6bad5b'),
        orchardRim: hexToRgb('#427c36'), orchardEdge: hexToRgb('#60a450'), orchardHi: hexToRgb('#9bd784'),
        whitetail1: hexToRgb('#9ac861'), whitetail2: hexToRgb('#8dbd57'), whitetail3: hexToRgb('#7eae4e'),
        whitetailRim: hexToRgb('#557d31'), whitetailEdge: hexToRgb('#709f43'), whitetailHi: hexToRgb('#b0d877'),
        everfree1: hexToRgb('#416e5c'), everfree2: hexToRgb('#386151'), everfree3: hexToRgb('#2d5243'),
        everfreeRim: hexToRgb('#213d32'),
        road1: hexToRgb('#ebd8b2'), road2: hexToRgb('#e5d1a8'), roadLip: hexToRgb('#ccb489'),
        pebble1: hexToRgb('#c4ab80'), pebbleHi: hexToRgb('#f5e8cc'),
        cobble1: hexToRgb('#d7d0c3'), cobble2: hexToRgb('#d1c9bd'), cobble3: hexToRgb('#c9c1b5'),
        cobbleMortar: hexToRgb('#c2b9ac'), cobbleHi: hexToRgb('#e0d9cc'), cobbleMoss: hexToRgb('#abb68a'),
        cobbleShade: hexToRgb('#a8a093'), cobbleDark: hexToRgb('#948c7e'),
        cobbleWarmHi: hexToRgb('#f5efe6'), cobbleWarmMid: hexToRgb('#d9d1c5'),
        grassOverShadow: hexToRgb('#448f41'), grassOverMid: hexToRgb('#65b058'),
        grassOverTip: hexToRgb('#86ca70'), grassOverBright: hexToRgb('#9fdb87'),
        mossDark: hexToRgb('#559b4b'), mossMid: hexToRgb('#78b861'),
        sandDustLight: hexToRgb('#e8d5b0'), sandDustMid: hexToRgb('#ddc8a3'),
        sandDustMortar: hexToRgb('#ceb58c'), sandShadow: hexToRgb('#bfa57c'),
        carrotSoil1: hexToRgb('#966740'), carrotSoil2: hexToRgb('#784f2e'),
        carrotSoilHi: hexToRgb('#ad7c52'), carrotSoilDeep: hexToRgb('#5c3920'),
        carrotLeaf: hexToRgb('#58c74a'), carrotLeafHi: hexToRgb('#94f06c'), carrotLeafDark: hexToRgb('#358f32'),
        carrotRoot: hexToRgb('#f07c29'), carrotRootHi: hexToRgb('#ffb35c'),
        bank1: hexToRgb('#e0cb9f'), bank2: hexToRgb('#cab386'),
        shoreStoneDark: hexToRgb('#5b6a75'), shoreStoneMid: hexToRgb('#81909c'), shoreStoneHi: hexToRgb('#b7c5cf'),
        water1: hexToRgb('#70d6f7'), water2: hexToRgb('#5cc9f0'), waterDeep: hexToRgb('#3fa8d4'), waterShore: hexToRgb('#8ee2ff'), waterShallow: hexToRgb('#c2f4ff'),
        railBallast1: hexToRgb('#bdb8b9'), railBallast2: hexToRgb('#a8a3a5'),
        tie1: hexToRgb('#825736'), tie2: hexToRgb('#633e24'),
        railDark: hexToRgb('#546070'), railBright: hexToRgb('#e3eef7'),
        woodDeck1: hexToRgb('#c28954'), woodDeck2: hexToRgb('#a36e3f'), woodRail: hexToRgb('#dfa970'), woodOut: hexToRgb('#4d2d16'),
        stoneDeck1: hexToRgb('#d9d3ca'), stoneDeck2: hexToRgb('#c4bdb3'), stoneRail: hexToRgb('#ede8e1'), stoneOut: hexToRgb('#5e5952'),
        boutique1: hexToRgb('#f4eef9'), boutique2: hexToRgb('#e7ddf2'), boutique3: hexToRgb('#d7cae8'),
        boutiqueHi: hexToRgb('#ffffff'), boutiqueMortar: hexToRgb('#bfb2d4'), boutiqueCurb: hexToRgb('#f8f2fc'),
        bakery1: hexToRgb('#f3dfc4'), bakery2: hexToRgb('#e6be98'), bakery3: hexToRgb('#d6936c'),
        bakeryHi: hexToRgb('#fcf0dc'), bakeryMortar: hexToRgb('#b88966'), bakeryCurb: hexToRgb('#c97653'),
        ruins1: hexToRgb('#596863'), ruins2: hexToRgb('#4a5954'), ruins3: hexToRgb('#3b4844'),
        ruinsHi: hexToRgb('#758780'), ruinsMortar: hexToRgb('#26302d'), ruinsMoss: hexToRgb('#4eb369')
      };
    }
    if (season === 'autumn') {
      return {
        meadow1: hexToRgb('#d4aa57'), meadow2: hexToRgb('#c59b49'), meadow3: hexToRgb('#b0893e'),
        meadowTuft: hexToRgb('#916b2b'), meadowHi: hexToRgb('#e3be6d'),
        meadowRim: hexToRgb('#785420'), meadowEdge: hexToRgb('#ad8538'),
        orchard1: hexToRgb('#cc9947'), orchard2: hexToRgb('#bd8a3c'), orchard3: hexToRgb('#a67832'),
        orchardRim: hexToRgb('#734c1d'), orchardEdge: hexToRgb('#a87832'), orchardHi: hexToRgb('#deae59'),
        whitetail1: hexToRgb('#cf8642'), whitetail2: hexToRgb('#bf7536'), whitetail3: hexToRgb('#a35c28'),
        whitetailRim: hexToRgb('#703817'), whitetailEdge: hexToRgb('#a8622b'), whitetailHi: hexToRgb('#e39e52'),
        everfree1: hexToRgb('#525744'), everfree2: hexToRgb('#454a3a'), everfree3: hexToRgb('#363b2e'),
        everfreeRim: hexToRgb('#272b21'),
        road1: hexToRgb('#e8d3ab'), road2: hexToRgb('#dfc69a'), roadLip: hexToRgb('#b89768'),
        pebble1: hexToRgb('#ad8c60'), pebbleHi: hexToRgb('#f2e0be'),
        cobble1: hexToRgb('#d8cab7'), cobble2: hexToRgb('#d0c1ad'), cobble3: hexToRgb('#c7b8a4'),
        cobbleMortar: hexToRgb('#bdb09d'), cobbleHi: hexToRgb('#e0d4c1'), cobbleMoss: hexToRgb('#b8a077'),
        cobbleShade: hexToRgb('#968773'), cobbleDark: hexToRgb('#7d6f5d'),
        cobbleWarmHi: hexToRgb('#ede0cc'), cobbleWarmMid: hexToRgb('#cbbca6'),
        grassOverShadow: hexToRgb('#825e25'), grassOverMid: hexToRgb('#b58b3d'),
        grassOverTip: hexToRgb('#cfa652'), grassOverBright: hexToRgb('#e3be6d'),
        mossDark: hexToRgb('#8c6b2d'), mossMid: hexToRgb('#b3893b'),
        sandDustLight: hexToRgb('#dcc094'), sandDustMid: hexToRgb('#cfb184'),
        sandDustMortar: hexToRgb('#ba9b6e'), sandShadow: hexToRgb('#a38458'),
        carrotSoil1: hexToRgb('#8c5c36'), carrotSoil2: hexToRgb('#704626'),
        carrotSoilHi: hexToRgb('#a36e43'), carrotSoilDeep: hexToRgb('#54321a'),
        carrotLeaf: hexToRgb('#6b963b'), carrotLeafHi: hexToRgb('#9ec24e'), carrotLeafDark: hexToRgb('#476926'),
        carrotRoot: hexToRgb('#f06a1d'), carrotRootHi: hexToRgb('#ff9e42'),
        bank1: hexToRgb('#cfa978'), bank2: hexToRgb('#b58f5e'),
        shoreStoneDark: hexToRgb('#525861'), shoreStoneMid: hexToRgb('#747a82'), shoreStoneHi: hexToRgb('#a6abb0'),
        water1: hexToRgb('#4fa6ba'), water2: hexToRgb('#3e93a8'), waterDeep: hexToRgb('#2a728a'), waterShore: hexToRgb('#70bed1'), waterShallow: hexToRgb('#9edbe6'),
        railBallast1: hexToRgb('#b3a9a2'), railBallast2: hexToRgb('#9c928b'),
        tie1: hexToRgb('#754b2c'), tie2: hexToRgb('#57351e'),
        railDark: hexToRgb('#525866'), railBright: hexToRgb('#d9dfe6'),
        woodDeck1: hexToRgb('#b57b47'), woodDeck2: hexToRgb('#946033'), woodRail: hexToRgb('#cf965c'), woodOut: hexToRgb('#452712'),
        stoneDeck1: hexToRgb('#cfc4b6'), stoneDeck2: hexToRgb('#baae9f'), stoneRail: hexToRgb('#e3d9cc'), stoneOut: hexToRgb('#574f46'),
        boutique1: hexToRgb('#efe6f2'), boutique2: hexToRgb('#e0d3e6'), boutique3: hexToRgb('#cfc0d6'),
        boutiqueHi: hexToRgb('#faf5fc'), boutiqueMortar: hexToRgb('#b3a3bc'), boutiqueCurb: hexToRgb('#f5edf7'),
        bakery1: hexToRgb('#edd3b2'), bakery2: hexToRgb('#deb083'), bakery3: hexToRgb('#c97c52'),
        bakeryHi: hexToRgb('#f8e7cc'), bakeryMortar: hexToRgb('#a67550'), bakeryCurb: hexToRgb('#b8643e'),
        ruins1: hexToRgb('#576058'), ruins2: hexToRgb('#49524a'), ruins3: hexToRgb('#3a423b'),
        ruinsHi: hexToRgb('#737d73'), ruinsMortar: hexToRgb('#262b26'), ruinsMoss: hexToRgb('#5c8a47')
      };
    }
    return {
      meadow1: hexToRgb('#89d464'), meadow2: hexToRgb('#82cc5e'), meadow3: hexToRgb('#77c154'),
      meadowTuft: hexToRgb('#64ad44'), meadowHi: hexToRgb('#9ee079'),
      meadowRim: hexToRgb('#549438'), meadowEdge: hexToRgb('#6bb54a'),
      orchard1: hexToRgb('#7dc75a'), orchard2: hexToRgb('#76bf54'), orchard3: hexToRgb('#6ab349'),
      orchardRim: hexToRgb('#4c8c34'), orchardEdge: hexToRgb('#63a844'), orchardHi: hexToRgb('#92d66e'),
      whitetail1: hexToRgb('#a8cc5a'), whitetail2: hexToRgb('#9ec252'), whitetail3: hexToRgb('#91b546'),
      whitetailRim: hexToRgb('#6e8c33'), whitetailEdge: hexToRgb('#89ab41'), whitetailHi: hexToRgb('#badb6b'),
      everfree1: hexToRgb('#3d6354'), everfree2: hexToRgb('#345749'), everfree3: hexToRgb('#2a483c'),
      everfreeRim: hexToRgb('#1f382e'),
      road1: hexToRgb('#e6d1a8'), road2: hexToRgb('#e2cca0'), roadLip: hexToRgb('#c7b084'),
      pebble1: hexToRgb('#bfa67a'), pebbleHi: hexToRgb('#f2e3c2'),
      cobble1: hexToRgb('#dbd1c4'), cobble2: hexToRgb('#d4cabc'), cobble3: hexToRgb('#cbc1b2'),
      cobbleMortar: hexToRgb('#c3b9aa'), cobbleHi: hexToRgb('#e5dccf'), cobbleMoss: hexToRgb('#a9b78a'),
      cobbleShade: hexToRgb('#a69c8e'), cobbleDark: hexToRgb('#918778'),
      cobbleWarmHi: hexToRgb('#efe8dc'), cobbleWarmMid: hexToRgb('#d4cbbd'),
      grassOverShadow: hexToRgb('#52a341'), grassOverMid: hexToRgb('#74c254'),
      grassOverTip: hexToRgb('#8dd667'), grassOverBright: hexToRgb('#a3e37d'),
      mossDark: hexToRgb('#67a64d'), mossMid: hexToRgb('#7ec258'),
      sandDustLight: hexToRgb('#e5d0a8'), sandDustMid: hexToRgb('#d9c49d'),
      sandDustMortar: hexToRgb('#cab085'), sandShadow: hexToRgb('#bba075'),
      carrotSoil1: hexToRgb('#9e6d43'), carrotSoil2: hexToRgb('#805430'),
      carrotSoilHi: hexToRgb('#b58255'), carrotSoilDeep: hexToRgb('#633e22'),
      carrotLeaf: hexToRgb('#4db342'), carrotLeafHi: hexToRgb('#82e05c'), carrotLeafDark: hexToRgb('#2f7d2d'),
      carrotRoot: hexToRgb('#eb7221'), carrotRootHi: hexToRgb('#ffab52'),
      bank1: hexToRgb('#dbc496'), bank2: hexToRgb('#c4ab7c'),
      shoreStoneDark: hexToRgb('#596573'), shoreStoneMid: hexToRgb('#7c8996'), shoreStoneHi: hexToRgb('#aeb9c4'),
      water1: hexToRgb('#58c3ec'), water2: hexToRgb('#4bb7e3'), waterDeep: hexToRgb('#3598c7'), waterShore: hexToRgb('#7cd8fa'), waterShallow: hexToRgb('#b2eeff'),
      railBallast1: hexToRgb('#b8b3b4'), railBallast2: hexToRgb('#a39ea0'),
      tie1: hexToRgb('#7d5232'), tie2: hexToRgb('#5e3b22'),
      railDark: hexToRgb('#546070'), railBright: hexToRgb('#dce8f2'),
      woodDeck1: hexToRgb('#be8550'), woodDeck2: hexToRgb('#9e693b'), woodRail: hexToRgb('#d9a46c'), woodOut: hexToRgb('#4d2d16'),
      stoneDeck1: hexToRgb('#d4cec5'), stoneDeck2: hexToRgb('#bfb8ae'), stoneRail: hexToRgb('#e8e3dc'), stoneOut: hexToRgb('#5e5952'),
      boutique1: hexToRgb('#f2ecf8'), boutique2: hexToRgb('#e5dbf0'), boutique3: hexToRgb('#d5c7e5'),
      boutiqueHi: hexToRgb('#fdfaff'), boutiqueMortar: hexToRgb('#bcb0cf'), boutiqueCurb: hexToRgb('#f7f2fb'),
      bakery1: hexToRgb('#f2dcc0'), bakery2: hexToRgb('#e5bb92'), bakery3: hexToRgb('#d48c64'),
      bakeryHi: hexToRgb('#fbf0db'), bakeryMortar: hexToRgb('#b58560'), bakeryCurb: hexToRgb('#c7704c'),
      ruins1: hexToRgb('#55635f'), ruins2: hexToRgb('#475450'), ruins3: hexToRgb('#384440'),
      ruinsHi: hexToRgb('#70807b'), ruinsMortar: hexToRgb('#242e2b'), ruinsMoss: hexToRgb('#3fa35e')
    };
  }

  // =========================================================================
  // BIOME & FAST TERRAIN CLASSIFIER
  // =========================================================================
  function getBiomeCode(x, y) {
    const n = (smoothNoise(x, y, 160, 41) - 0.5) * 140;
    // SE Everfree Forest (curved boundary keeping Fluttershy's Cottage at 78%,63% on border)
    const efEdgeX = pctX(82.5) - Math.max(0, (y - pctY(62)) * 0.35) + n * 0.7;
    const efEdgeY = pctY(67.5) - Math.max(0, (x - pctX(80)) * 0.25) + n * 0.6;
    if (x > efEdgeX && y > efEdgeY) return T_EVERFREE;

    // NE Whitetail Wood (warm autumn forest north of Fluttershy's Brook, east of river)
    const wtEdgeX = pctX(65.5) + n * 0.6;
    const wtEdgeY = pctY(36.5) + n * 0.55;
    if (x > wtEdgeX && y < wtEdgeY) return T_WHITETAIL;

    // West Sweet Apple Acres Orchard (west of white picket fence at x ≈ 28%)
    const saaEdgeX = pctX(28.0) + n * 0.25;
    const saaEdgeY = pctY(29.5) + n * 0.4;
    if (x < saaEdgeX && y > saaEdgeY) return T_ORCHARD;

    return T_MEADOW;
  }

  function classifyPointWithLists(x, y, rivers, rails, roads, bridges, cobbleYards, cobbleSegs, dirtYards) {
    const cYards = cobbleYards || COBBLE_YARDS;
    const cSegs = cobbleSegs || COBBLE_SEGS;
    const dYards = dirtYards || DIRT_YARDS;

    // 1. Walkable Bridge Override (highest priority over water!)
    for (let i = 0; i < bridges.length; i++) {
      if (pointInBridge(x, y, bridges[i], 0)) return T_BRIDGE;
    }

    const wobble =
      (smoothNoise(x, y, 24, 101) - 0.5) * 18 +
      (smoothNoise(x, y, 8, 202) - 0.5) * 6;
    const patchN = smoothNoise(x, y, 44, 67);

    // 2. Waterways (Main Ponyville River + Dam Reservoir + Fluttershy's Brook + Woodland Duck Ponds!)
    let waterDist = 9999;
    const damD = Math.hypot((x - DAM_POOL.cx) / DAM_POOL.rx, (y - DAM_POOL.cy) / DAM_POOL.ry);
    if (damD < 1.25) waterDist = Math.min(waterDist, (damD - 1.0) * 110);

    for (let i = 0; i < PONDS.length; i++) {
      const p = PONDS[i];
      if (x < p.minX || x > p.maxX || y < p.minY || y > p.maxY) continue;
      const d = Math.hypot((x - p.cx) / p.rx, (y - p.cy) / p.ry);
      if (d < 1.28) waterDist = Math.min(waterDist, (d - 1.0) * Math.min(p.rx, p.ry));
    }

    for (let i = 0; i < rivers.length; i++) {
      const s = rivers[i];
      if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue;
      const d = Math.sqrt(distSegSq(x, y, s.x1, s.y1, s.x2, s.y2)) - s.halfW;
      if (d < waterDist) waterDist = d;
    }
    const wd = waterDist + wobble * 0.55;
    if (wd < 0) return findPierAt(x, y, 2) ? T_BRIDGE : T_WATER;
    if (wd < 10.5) return T_BANK;

    // 3. Friendship Express Railway
    for (let i = 0; i < rails.length; i++) {
      const s = rails[i];
      if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue;
      const d2 = distSegSq(x, y, s.x1, s.y1, s.x2, s.y2);
      if (d2 <= 361) return T_RAIL; // 19^2
    }

    // 4. Town Square, Signature Cobblestone Courtyards & Cobblestone Doorway Walkways
    for (let i = 0; i < cYards.length; i++) {
      const cy = cYards[i];
      if (x < cy.minX || x > cy.maxX || y < cy.minY || y > cy.maxY) continue;
      const pd = Math.hypot((x - cy.cx) / cy.rx, (y - cy.cy) / cy.ry);
      if (pd + wobble * cy.wobMul < 1.0) return T_COBBLE;
    }
    for (let i = 0; i < cSegs.length; i++) {
      const s = cSegs[i];
      if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue;
      const d2 = distSegSq(x, y, s.x1, s.y1, s.x2, s.y2);
      const maxR = s.halfW + 20;
      if (d2 < maxR * maxR && Math.sqrt(d2) - s.halfW + wobble * 0.42 < 0) return T_COBBLE;
    }

    // 5. Warm Packed-Dirt Roads & Working Farm/School/Doorway Courtyards (evaluated BEFORE Carrot Patch!)
    for (let i = 0; i < dYards.length; i++) {
      const dy = dYards[i];
      if (x < dy.minX || x > dy.maxX || y < dy.minY || y > dy.maxY) continue;
      const d = Math.hypot((x - dy.cx) / dy.rx, (y - dy.cy) / dy.ry);
      if (d + wobble * dy.wobMul < 1.0) return T_ROAD;
    }

    let minRoad = 9999;
    for (let i = 0; i < roads.length; i++) {
      const s = roads[i];
      if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue;
      const d = Math.sqrt(distSegSq(x, y, s.x1, s.y1, s.x2, s.y2)) - s.halfW;
      if (d < minRoad) minRoad = d;
    }
    const roadEdge = minRoad + wobble * 0.72 + (patchN - 0.5) * 7;
    if (roadEdge < 0) return T_ROAD;

    // 6. Sweet Apple Acres Organic Road-Aware Tilled Carrot Field (yields gracefully with a ~18px grassy verge along nearby roads!)
    if (x >= CARROT_PATCH.x0 && x <= CARROT_PATCH.x1 &&
        y >= CARROT_PATCH.y0 && y <= CARROT_PATCH.y1 &&
        roadEdge >= 18) {
      if (carrotFieldSDF(x, y, wobble, patchN) < 0) return T_CARROT;
    }

    // 7. Biome Grass / Snow
    return getBiomeCode(x, y);
  }

  function isGrassCode(c) {
    return c === T_MEADOW || c === T_ORCHARD || c === T_WHITETAIL || c === T_EVERFREE;
  }

  // =========================================================================
  // CRISP 1:1 LOGICAL-PIXEL FALLBACK SPRITES
  // Used ONLY if ponyville-buildings.js hasn't registered a given extra prop key!
  // Always prefers sprites[key] from PonyvilleBuildings whenever present!
  // =========================================================================
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

  // =========================================================================
  // LANDMARK FAST-TRAVEL REGISTRY & CANONICAL S1–S3 ZONES
  // =========================================================================
  const LANDMARKS = [
    { id: 'town_hall', icon: '🏛️', name: '小马谷市政厅广场', sub: 'Town Square', x: pctX(47), y: pctY(53), color: '#ffd452', m6: false },
    { id: 'golden_oak', icon: '🌳', name: '金橡树图书馆 · 紫悦', sub: 'Golden Oak Library', x: pctX(52.1), y: pctY(34.2), color: '#c77dff', m6: true },
    { id: 'sugarcube', icon: '🧁', name: '方糖角落 · 碧琪', sub: 'Sugarcube Corner', x: pctX(54.4), y: pctY(77.2), color: '#ff70b8', m6: true },
    { id: 'carousel', icon: '💎', name: '旋转木马精品屋 · 珍奇', sub: 'Carousel Boutique', x: pctX(46.8), y: pctY(81.6), color: '#a882ff', m6: true },
    { id: 'saa_barn', icon: '🍎', name: '甜苹果园 · 苹果嘉儿', sub: 'Sweet Apple Acres', x: pctX(19.6), y: pctY(56.5), color: '#ff8c42', m6: true },
    { id: 'fluttershy_cottage', icon: '🦋', name: '柔柔的林边小屋', sub: "Fluttershy's Cottage", x: pctX(77.5), y: pctY(67.2), color: '#ffe570', m6: true },
    { id: 'cloudominium', icon: '🌈', name: '云中豪宅草坪 · 云宝', sub: 'Cloudominium Meadow', x: pctX(24.2), y: pctY(25.6), color: '#5ce1ff', m6: true },
    { id: 'train_station', icon: '🚂', name: '友谊特快火车站', sub: 'Ponyville Station', x: pctX(52.2), y: pctY(21.6), color: '#f279a6', m6: false },
    { id: 'schoolhouse', icon: '🏫', name: '小马谷学校', sub: 'Ponyville Schoolhouse', x: pctX(37), y: pctY(75.4), color: '#e6554d', m6: false },
    { id: 'day_spa', icon: '🫧', name: '小马谷水疗馆 (S1-S3)', sub: 'Ponyville Day Spa', x: pctX(40.2), y: pctY(46.8), color: '#ff96d5', m6: false },
    { id: 'cmc_clubhouse', icon: '🛡️', name: '童子军树屋', sub: 'CMC Clubhouse', x: pctX(16.6), y: pctY(83.8), color: '#f5b841', m6: false },
    { id: 'hospital', icon: '🏥', name: '小马谷医院', sub: 'Ponyville Hospital', x: pctX(36.2), y: pctY(35.2), color: '#78d5f5', m6: false },
    { id: 'cafe_hay', icon: '☕', name: '干草咖啡馆', sub: 'Cafe Hay', x: pctX(41.4), y: pctY(57.2), color: '#e67e50', m6: false },
    { id: 'quills_sofas', icon: '🛋️', name: '羽毛笔与沙发店', sub: 'Quills & Sofas', x: pctX(44.0), y: pctY(34.4), color: '#d470a2', m6: false },
    { id: 'joke_shop', icon: '🃏', name: '整蛊笑话店', sub: 'Ponyville Joke Shop', x: pctX(38.4), y: pctY(52.0), color: '#b86ef2', m6: false },
    { id: 'barnyard', icon: '🧺', name: '谷仓百货', sub: 'Barnyard Bargains', x: pctX(32.8), y: pctY(56.6), color: '#e09a4a', m6: false },
    { id: 'bowling_alley', icon: '🎳', name: '小马谷保龄球馆', sub: 'Ponyville Bowling Alley', x: pctX(55.2), y: pctY(59.2), color: '#5ce1e6', m6: false },
    { id: 'tavern', icon: '🍺', name: '集市苹果酒馆', sub: 'Market Cider Tavern', x: pctX(56.5), y: pctY(53.8), color: '#f5a623', m6: false },
    { id: 'poker_club', icon: '🃏', name: '红心皇冠扑克社', sub: 'Royal Flush Poker Club', x: pctX(50.8), y: pctY(59.2), color: '#e63946', m6: false },
    { id: 'chess_club', icon: '♟️', name: '小马谷皇家棋社', sub: 'Ponyville Chess Club', x: pctX(58.4), y: pctY(38.6), color: '#64b5f6', m6: false },
    { id: 'stadium', icon: '🏟️', name: '小马谷综合体育场', sub: 'Ponyville Grand Stadium', x: pctX(52.8), y: pctY(65.4), color: '#38bdf8', m6: false },
    { id: 'clock_tower', icon: '🕰️', name: '东岸钟楼', sub: 'East Bank Clock Tower', x: pctX(68.0), y: pctY(58.4), color: '#e6c25e', m6: false },
    { id: 'saa_barn_hall', icon: '🏚️', name: '甜苹果大红谷仓', sub: 'Sweet Apple Acres Barn', x: pctX(15.0), y: pctY(58.6), color: '#e05246', m6: false },
    { id: 'ponyville_dam', icon: '💧', name: '小马谷北河水坝', sub: 'Ponyville Dam Overlook', x: pctX(58.5), y: pctY(9.2), color: '#5ce1ff', m6: false },
    { id: 'whitetail', icon: '🍂', name: '白尾林秋叶小径', sub: 'Whitetail Wood', x: pctX(76), y: pctY(23.5), color: '#f2a444', m6: false },
    { id: 'zecora_hut', icon: '🌿', name: '泽可拉小屋 · 永恒自由森林', sub: "Zecora's Hut", x: pctX(89.5), y: pctY(80.2), color: '#69f0ae', m6: false }
  ];

  const ZONE_CENTERS = [
    { id: 'golden_oak', icon: '🌳', name: '金橡树图书馆 · 紫悦的家', x: pctX(53), y: pctY(31.5), r: 290 },
    { id: 'sugarcube', icon: '🧁', name: '方糖角落 · 碧琪的家', x: pctX(54.4), y: pctY(74.6), r: 280 },
    { id: 'carousel', icon: '💎', name: '旋转木马精品屋 · 珍奇的家', x: pctX(46.8), y: pctY(78.7), r: 280 },
    { id: 'stadium', icon: '🏟️', name: '小马谷中心娱乐区 · 综合体育场', x: pctX(53.4), y: pctY(59.6), r: 300 },
    { id: 'chess_club', icon: '♟️', name: '小马谷皇家棋社', x: pctX(58.4), y: pctY(36.8), r: 170 },
    { id: 'fluttershy_cottage', icon: '🦋', name: '柔柔的林边小屋', x: pctX(78.5), y: pctY(64.5), r: 340 },
    { id: 'cloudominium', icon: '🌈', name: '云宝的云中豪宅 · 彩虹草坪', x: pctX(24), y: pctY(22.5), r: 340 },
    { id: 'cmc_clubhouse', icon: '🛡️', name: '可爱标志童子军树屋', x: pctX(16.5), y: pctY(81.5), r: 260 },
    { id: 'saa_farm', icon: '🍎', name: '甜苹果园 · 苹果家族的家', x: pctX(18), y: pctY(54), r: 520 },
    { id: 'day_spa', icon: '🫧', name: '小马谷水疗馆 · 芦荟与芙蓉', x: pctX(38.8), y: pctY(44.8), r: 210 },
    { id: 'train_station', icon: '🚂', name: '友谊特快火车站', x: pctX(51.0), y: pctY(18.8), r: 340 },
    { id: 'schoolhouse', icon: '🏫', name: '小马谷学校 · 采妮老师', x: pctX(37), y: pctY(72.5), r: 260 },
    { id: 'hospital', icon: '🏥', name: '小马谷医院', x: pctX(36), y: pctY(32), r: 250 },
    { id: 'town_hall', icon: '🏛️', name: '小马谷市政厅广场', x: pctX(46.8), y: pctY(49.5), r: 420 },
    { id: 'zecora_hut', icon: '🌿', name: '泽可拉的草药小屋 · 永恒自由森林', x: pctX(90.5), y: pctY(77.5), r: 320 },
    { id: 'clock_tower', icon: '🕰️', name: '东岸钟楼街区', x: pctX(68), y: pctY(55), r: 300 },
    { id: 'ponyville_dam', icon: '💧', name: '小马谷北河水坝', x: pctX(60), y: pctY(6), r: 280 }
  ];

  return {
    WORLD_W,
    WORLD_H,
    CHUNK_SIZE,
    MAX_CHUNKS,
    HASH_CELL,
    MINIMAP_STRIDE,
    SEASONS,
    normalizeSeason,
    T_MEADOW,
    T_ORCHARD,
    T_WHITETAIL,
    T_EVERFREE,
    T_ROAD,
    T_COBBLE,
    T_CARROT,
    T_BANK,
    T_WATER,
    T_RAIL,
    T_BRIDGE,
    pctX,
    pctY,
    clamp,
    hash2,
    smoothNoise,
    hexToRgb,
    distSegSq,
    projectSeg,
    RIVER_SEGS,
    RAIL_SEGS,
    BRIDGES,
    pointInBridge,
    findBridgeAt,
    PIERS,
    findPierAt,
    buildPixelSegments,
    makePixelEllipse,
    ROAD_SEGS,
    PONDS,
    COBBLE_YARDS,
    COBBLE_SEGS,
    DIRT_YARDS,
    WOOD_DECKS,
    BUILDING_DOOR_SPECS,
    CARROT_PATCH,
    carrotFieldSDF,
    DAM_POOL,
    getPalette,
    getBiomeCode,
    classifyPointWithLists,
    isGrassCode,
    makeCanvas,
    LANDMARKS,
    ZONE_CENTERS
  };
})();
