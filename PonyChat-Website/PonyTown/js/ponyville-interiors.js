// =============================================================================
// PONYVILLE S1-S3 CANON INTERIOR ROOM ENGINE (6 BESPOKE MANE 6 HOMES)
// Strict 1:1 Logical Pixel Art — ZERO Shared Box Templates!
// Every home features its own custom dimensions, architectural silhouette,
// non-rectangular geometry (rotundas, wings, partition walls, archways,
// open-air balconies, floating multi-island cloud archipelago), and true
// Multiply (正片叠底) baked depth shadows!
// Powered by PonyvilleInteriorSprites (72 handcrafted 1:1 furniture & pet sprites)
// Exports: window.PonyvilleInteriors = {
//   INTERIOR_IDS, EXTERIOR_PORTALS, getInteriorMeta, createInteriorWorld
// }
// =============================================================================
(function (global) {
  'use strict';

  const WORLD_W = (typeof PonyvilleTerrain !== 'undefined' && PonyvilleTerrain.WORLD_W) ||
    (global.PonyvilleWorld && global.PonyvilleWorld.WORLD_W) || 5400;
  const WORLD_H = (typeof PonyvilleTerrain !== 'undefined' && PonyvilleTerrain.WORLD_H) ||
    (global.PonyvilleWorld && global.PonyvilleWorld.WORLD_H) || 3800;

  const pctX = (typeof PonyvilleTerrain !== 'undefined' && PonyvilleTerrain.pctX) ||
    (global.PonyvilleWorld && global.PonyvilleWorld.pctX) ||
    function (p) { return Math.round(p * (WORLD_W / 100)); };
  const pctY = (typeof PonyvilleTerrain !== 'undefined' && PonyvilleTerrain.pctY) ||
    (global.PonyvilleWorld && global.PonyvilleWorld.pctY) ||
    function (p) { return Math.round(p * (WORLD_H / 100)); };

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  const hash2 = (typeof PonyvilleSpriteTools !== 'undefined' && PonyvilleSpriteTools.hash2) ||
    function (x, y, seed) {
      let n = (x * 374761393 + y * 668265263 + (seed || 0) * 1442695041) | 0;
      n = (n ^ (n >>> 13)) * 1274126177;
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    };

  const makeCanvas = (typeof PonyvilleSpriteTools !== 'undefined' && PonyvilleSpriteTools.makeCanvas) ||
    function (w, h) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      return { c, ctx };
    };

  function getSpriteToolsPixelBuf() {
    if (typeof PonyvilleSpriteTools !== 'undefined' && PonyvilleSpriteTools.PixelBuf) {
      return PonyvilleSpriteTools.PixelBuf;
    }
    return null;
  }

  function getInteriorSpritesLib() {
    if (global.PonyvilleInteriorSprites) return global.PonyvilleInteriorSprites;
    if (typeof PonyvilleInteriorSprites !== 'undefined') return PonyvilleInteriorSprites;
    return null;
  }

  const MINIMAP_W = 216;
  const MINIMAP_H = 152;

  // ===========================================================================
  // 1. INTERIOR METADATA & REGISTRY
  // ===========================================================================
  const INTERIOR_IDS = [
    'golden_oak',
    'sugarcube',
    'carousel',
    'saa_farmhouse',
    'fluttershy_cottage',
    'cloudominium'
  ];

  const INTERIOR_META = {
    golden_oak: {
      id: 'golden_oak',
      zhName: '金橡树图书馆',
      enName: 'Golden Oak Library',
      icon: '🌳',
      ownerId: 'twilight_sparkle',
      color: '#c77dff',
      allowFly: false,
      cloudWalkSpell: false,
      ambientDim: 0.46,
      subtitle: '紫悦与穗龙的中空树洞书海与树枝观星露台 · S1–S3'
    },
    sugarcube: {
      id: 'sugarcube',
      zhName: '方糖角落',
      enName: 'Sugarcube Corner',
      icon: '🧁',
      ownerId: 'pinkie_pie',
      color: '#ff70b8',
      allowFly: false,
      cloudWalkSpell: false,
      ambientDim: 0.44,
      subtitle: '蛋糕夫妇的甜品屋、砖炉烘焙厨房与碧琪派对阁楼'
    },
    carousel: {
      id: 'carousel',
      zhName: '旋转木马精品屋',
      enName: 'Carousel Boutique',
      icon: '💎',
      ownerId: 'rarity',
      color: '#a882ff',
      allowFly: false,
      cloudWalkSpell: false,
      ambientDim: 0.45,
      subtitle: '珍奇的圆形大理石高定沙龙与皇家华盖套房'
    },
    saa_farmhouse: {
      id: 'saa_farmhouse',
      zhName: '甜苹果园农舍',
      enName: 'Sweet Apple Acres Farmhouse',
      icon: '🍎',
      ownerId: 'applejack',
      color: '#ff8c42',
      allowFly: false,
      cloudWalkSpell: false,
      ambientDim: 0.46,
      subtitle: '苹果家族的暖炉起居室、丰收餐桌与木梁阁楼'
    },
    fluttershy_cottage: {
      id: 'fluttershy_cottage',
      zhName: '柔柔的林边小屋',
      enName: "Fluttershy's Cottage",
      icon: '🦋',
      ownerId: 'fluttershy',
      color: '#ffe570',
      allowFly: false,
      cloudWalkSpell: false,
      ambientDim: 0.46,
      subtitle: '弧形林边花茶室、阳光小动物花房与绿叶树冠阁楼'
    },
    cloudominium: {
      id: 'cloudominium',
      zhName: '云中豪宅',
      enName: "Rainbow Dash's Cloudominium",
      icon: '🌈',
      ownerId: 'rainbow_dash',
      color: '#5ce1ff',
      allowFly: true,
      cloudWalkSpell: true,
      ambientDim: 0.72,
      subtitle: '云宝的三岛浮空云端宫殿 · S1E16 云行咒可踏云而行'
    }
  };

  function getInteriorMeta(id) {
    const m = INTERIOR_META[id];
    return m ? Object.assign({}, m) : null;
  }

  // ===========================================================================
  // 2. EXTERIOR DOORWAY & CLOUD-WALK PORTAL TRIGGERS (7 ENTRY POINTS)
  //    Return points placed +24..+26px south of portal center (safely outside
  //    autoR=16 auto-enter trigger!) and verified walkable on PonyvilleWorld.
  // ===========================================================================
  const EXTERIOR_PORTALS = [
    {
      id: 'portal_golden_oak',
      targetId: 'golden_oak',
      label: '金橡树图书馆正门',
      prompt: '按 E 或点击进入 金橡树图书馆 🌳',
      x: pctX(53) - 2,
      y: pctY(30) + 10,
      r: 36,
      returnX: pctX(53) - 2,
      returnY: pctY(30) + 34
    },
    {
      id: 'portal_sugarcube',
      targetId: 'sugarcube',
      label: '方糖角落甜品屋正门',
      prompt: '按 E 或点击进入 方糖角落 🧁',
      x: pctX(54.0),
      y: pctY(72.8) + 10,
      r: 38,
      returnX: pctX(54.0),
      returnY: pctY(72.8) + 36
    },
    {
      id: 'portal_carousel',
      targetId: 'carousel',
      label: '旋转木马精品屋大门',
      prompt: '按 E 或点击进入 旋转木马精品屋 💎',
      x: pctX(46.8),
      y: pctY(77.2) + 10,
      r: 38,
      returnX: pctX(46.8),
      returnY: pctY(77.2) + 36
    },
    {
      id: 'portal_saa_farmhouse',
      targetId: 'saa_farmhouse',
      label: '甜苹果园农舍木门',
      prompt: '按 E 或点击进入 甜苹果园农舍 🍎',
      x: pctX(21),
      y: pctY(46) + 10,
      r: 36,
      returnX: pctX(21),
      returnY: pctY(46) + 34
    },
    {
      id: 'portal_fluttershy_cottage',
      targetId: 'fluttershy_cottage',
      label: '柔柔小屋拱形木门',
      prompt: '按 E 或点击进入 柔柔的林边小屋 🦋',
      x: pctX(78) + 5,
      y: pctY(63) + 10,
      r: 36,
      returnX: pctX(78) + 5,
      returnY: pctY(63) + 34
    },
    {
      id: 'cloud_portal_pad',
      targetId: 'cloudominium',
      label: '云中豪宅 · 云行咒传送阵',
      prompt: '按 E 施展云行咒前往 云中豪宅 🌈',
      x: pctX(24.0),
      y: pctY(23.6),
      r: 36,
      cloudWalk: true,
      returnX: pctX(24.0),
      returnY: pctY(23.6) + 26
    },
    {
      id: 'cloudominium_porch',
      targetId: 'cloudominium',
      label: '云中豪宅空中门廊',
      prompt: '飞抵空中门廊 · 按 E 进入 云中豪宅 ☁️',
      x: pctX(24.0),
      y: pctY(19.0) + 12,
      r: 42,
      requireFly: true,
      returnX: pctX(24.0),
      returnY: pctY(23.6) + 26
    }
  ];

  // ===========================================================================
  // 3. CRISP 1:1 LOGICAL PIXEL ARCHITECTURAL DRAWING PRIMITIVES
  // ===========================================================================
  function bevelBox(pb, x, y, w, h, hi, mid, sh) {
    if (w <= 0 || h <= 0) return;
    pb.rect(x, y, w, h, mid);
    if (w >= 2 && h >= 2) {
      pb.rect(x, y, w, 1, hi);
      pb.rect(x, y, 1, h, hi);
      pb.rect(x + w - 1, y + 1, 1, h - 1, sh);
      pb.rect(x + 1, y + h - 1, w - 1, 1, sh);
    }
  }

  function inEllipse(x, y, cx, cy, rx, ry) {
    const dx = (x - cx) / rx;
    const dy = (y - cy) / ry;
    return dx * dx + dy * dy <= 1.0;
  }

  function fillWoodPlanks(pb, x0, y0, x1, y1, pal, plankH, seed, maskFn) {
    const ph = plankH || 8;
    const sd = seed || 17;
    for (let y = y0; y < y1; y++) {
      const row = Math.floor((y - y0) / ph);
      const localY = (y - y0) % ph;
      const stagger = (row * 29) % 44;
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const boardIdx = Math.floor((x - x0 + stagger) / 44);
        const isVSeam = ((x - x0 + stagger) % 44) === 0;
        const h1 = hash2(boardIdx, row, sd);
        let col = h1 > 0.66 ? pal.p1 : (h1 > 0.33 ? pal.p2 : pal.p3);
        if (localY === 0 || isVSeam) {
          col = pal.seam;
        } else if (localY === 1) {
          col = pal.hi;
        } else if (localY === ph - 1) {
          col = pal.sh;
        } else if (((x * 3 + y * 11 + boardIdx * 7) % 23) === 0) {
          col = pal.grain || pal.sh;
        }
        if (((x - x0 + stagger) % 44 === 2 || (x - x0 + stagger) % 44 === 42) && (localY === 2 || localY === ph - 2)) {
          col = pal.peg || pal.seam;
        }
        pb.set(x, y, col);
      }
    }
  }

  function fillBakeryTile(pb, x0, y0, x1, y1, tileSz, cA, cB, grout, hiA, hiB, maskFn) {
    const ts = tileSz || 14;
    for (let y = y0; y < y1; y++) {
      const ty = Math.floor((y - y0) / ts);
      const ly = (y - y0) % ts;
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const tx = Math.floor((x - x0) / ts);
        const lx = (x - x0) % ts;
        const even = ((tx + ty) & 1) === 0;
        let col = even ? cA : cB;
        if (lx === 0 || ly === 0) col = grout;
        else if (lx === 1 || ly === 1) col = even ? hiA : hiB;
        pb.set(x, y, col);
      }
    }
  }

  function fillTerracottaBrickFloor(pb, x0, y0, x1, y1, pal, seed) {
    const bh = 10, bw = 18;
    const sd = seed || 53;
    for (let y = y0; y < y1; y++) {
      const row = Math.floor((y - y0) / bh);
      const ly = (y - y0) % bh;
      const off = (row & 1) ? 9 : 0;
      for (let x = x0; x < x1; x++) {
        const colIdx = Math.floor((x - x0 + off) / bw);
        const lx = (x - x0 + off) % bw;
        if (ly === 0 || lx === 0) {
          pb.set(x, y, pal.grout);
        } else if (ly === 1 || lx === 1) {
          pb.set(x, y, pal.hi);
        } else if (ly === bh - 1 || lx === bw - 1) {
          pb.set(x, y, pal.sh);
        } else {
          const h = hash2(colIdx, row, sd);
          let c = h > 0.66 ? pal.b1 : (h > 0.33 ? pal.b2 : pal.b3);
          if (hash2(x, y, sd + 7) > 0.90) c = pal.speck || pal.sh;
          pb.set(x, y, c);
        }
      }
    }
  }

  function fillStoneStrip(pb, x0, y0, x1, y1, seed) {
    const sd = seed || 89;
    const bh = 11, bw = 20;
    for (let y = y0; y < y1; y++) {
      const row = Math.floor((y - y0) / bh);
      const ly = (y - y0) % bh;
      const off = (row & 1) ? 10 : 0;
      for (let x = x0; x < x1; x++) {
        const colIdx = Math.floor((x - x0 + off) / bw);
        const lx = (x - x0 + off) % bw;
        if (ly === 0 || lx === 0) pb.set(x, y, '#736558');
        else if (ly === 1) pb.set(x, y, '#d4c8b8');
        else if (ly === bh - 1) pb.set(x, y, '#968779');
        else {
          const h = hash2(colIdx, row, sd);
          pb.set(x, y, h > 0.65 ? '#c4b6a4' : (h > 0.32 ? '#b5a694' : '#a89886'));
        }
      }
    }
  }

  function fillConservatoryMossFlagstone(pb, x0, y0, x1, y1, seed) {
    const sd = seed || 131;
    // Soft mossy woodland meadow base with sunlit clover grass & pale flagstone paving!
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const edgeDist = Math.min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y);
        const n = hash2(x >> 2, y >> 2, sd);
        const n2 = hash2(x, y, sd + 19);
        // Flowerbed / moss border framing the conservatory perimeter
        if (edgeDist < 10) {
          let col = n > 0.5 ? '#6bb553' : '#58a145';
          if (edgeDist < 4) col = n > 0.5 ? '#488c3a' : '#3e7d32';
          if (edgeDist >= 3 && edgeDist <= 8 && n2 > 0.94) {
            col = (x + y) % 3 === 0 ? '#ffe86e' : ((x + y) % 3 === 1 ? '#ffb3d6' : '#ffffff');
          }
          pb.set(x, y, col);
          continue;
        }
        // Irregular warm woodland flagstones separated by mossy clover seams
        const gx = Math.floor((x - x0) / 22);
        const gy = Math.floor((y - y0) / 16);
        const stagger = (gy & 1) * 11;
        const sgx = Math.floor((x - x0 + stagger) / 22);
        const lx = ((x - x0 + stagger) % 22) - 11;
        const ly = ((y - y0) % 16) - 8;
        const d = Math.hypot(lx / 9.4, ly / 6.6);
        const j = (hash2(sgx, gy, sd + 3) - 0.5) * 0.16;
        if (d + j < 0.88) {
          const sh = hash2(sgx, gy, sd + 11);
          let col = sh > 0.65 ? '#e6dec6' : (sh > 0.32 ? '#dbd1b6' : '#cfc4a7');
          if (ly < -4 && d + j < 0.76) col = '#f5efe0';
          else if (ly > 3 && d + j > 0.68) col = '#b8ac8e';
          pb.set(x, y, col);
        } else {
          let moss = n > 0.55 ? '#85c965' : (n > 0.25 ? '#72b856' : '#63a649');
          if (n2 > 0.965) moss = (gx + gy) % 2 === 0 ? '#fff280' : '#ffd1e8';
          pb.set(x, y, moss);
        }
      }
    }
  }

  function fillDiamondMarble(pb, x0, y0, x1, y1, scale, cA, cB, grout, hiA, hiB, gold, maskFn) {
    const s = scale || 18;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const u = (x - x0) + (y - y0);
        const v = (x - x0) - (y - y0) + 1200;
        const tu = Math.floor(u / s);
        const tv = Math.floor(v / s);
        const lu = ((u % s) + s) % s;
        const lv = ((v % s) + s) % s;
        const even = ((tu + tv) & 1) === 0;
        let col = even ? cA : cB;
        if (lu === 0 || lv === 0) col = grout;
        else if (lu === 1 || lv === 1) col = even ? hiA : hiB;
        else if (gold && lu === Math.floor(s / 2) && lv === Math.floor(s / 2) && !even) col = gold;
        pb.set(x, y, col);
      }
    }
  }

  function fillVelvetCarpet(pb, x0, y0, x1, y1, base, hi, sh, trimGold, trimDark) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const dx = Math.min(x - x0, x1 - 1 - x);
        const dy = Math.min(y - y0, y1 - 1 - y);
        const edge = Math.min(dx, dy);
        if (edge <= 1) pb.set(x, y, trimDark);
        else if (edge === 2 || edge === 3) pb.set(x, y, trimGold);
        else if (edge === 4) pb.set(x, y, sh);
        else {
          const weave = ((x + y) % 4 === 0) ? hi : (((x - y + 600) % 7 === 0) ? sh : base);
          pb.set(x, y, weave);
        }
      }
    }
  }

  function fillStripedWall(pb, x0, y0, x1, y1, stripeW, cA, cB, maskFn) {
    const sw = stripeW || 12;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const even = (Math.floor((x - x0) / sw) & 1) === 0;
        pb.set(x, y, even ? cA : cB);
      }
    }
  }

  function fillOakBarkWall(pb, x0, y0, x1, y1, pal, maskFn) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const rib = (x - x0) % 14;
        const wave = Math.round(Math.sin(y * 0.14 + Math.floor((x - x0) / 14) * 1.7));
        const r = (rib + wave + 14) % 14;
        let col = pal.mid;
        if (r === 0 || r === 13) col = pal.sh;
        else if (r === 2 || r === 3) col = pal.hi;
        else if (hash2(x >> 2, y >> 2, 71) > 0.78) col = pal.grain;
        pb.set(x, y, col);
      }
    }
  }

  function drawWainscot(pb, x0, yTop, x1, yBot, pal, maskFn) {
    for (let y = yTop; y < yBot; y++) {
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        let col;
        if (y < yTop + 2) col = pal.railHi;
        else if (y < yTop + 4) col = pal.railSh;
        else if (y === yBot - 4) col = pal.baseHi || pal.railHi;
        else if (y >= yBot - 3 && y < yBot - 1) col = pal.baseMid || pal.mid;
        else if (y === yBot - 1) col = pal.baseSh || pal.sh;
        else {
          const lx = (x - x0) % 16;
          col = pal.mid;
          if (lx === 0 || lx === 15) col = pal.sh;
          else if (lx === 1 || lx === 2) col = pal.hi;
        }
        pb.set(x, y, col);
      }
    }
  }

  function drawArchedWindow(pb, cx, topY, halfW, totalH, framePal, style, windowRects, beamFloorY) {
    const x0 = cx - halfW;
    const x1 = cx + halfW;
    const botY = topY + totalH;
    const archCy = topY + halfW;

    pb.rect(x0 - 3, botY, halfW * 2 + 7, 4, framePal.sh);
    pb.rect(x0 - 3, botY, halfW * 2 + 7, 2, framePal.hi);
    pb.rect(x0 - 2, botY + 2, halfW * 2 + 5, 1, framePal.mid);

    for (let y = topY; y < botY; y++) {
      for (let x = x0; x <= x1; x++) {
        let insideOuter = true;
        let insideGlass = true;
        if (y < archCy) {
          const dx = (x - cx) / halfW;
          const dy = (y - archCy) / halfW;
          const d2 = dx * dx + dy * dy;
          if (d2 > 1.04) insideOuter = false;
          if (d2 > 0.66) insideGlass = false;
        } else {
          if (x < x0 + 3 || x > x1 - 3 || y > botY - 3) insideGlass = false;
        }
        if (!insideOuter) continue;
        if (!insideGlass) {
          const isEdge = (x === x0 || x === x1 || y === botY - 1);
          pb.set(x, y, isEdge ? framePal.out : (x < cx ? framePal.hi : framePal.mid));
        } else {
          const t = (y - topY) / totalH;
          let glassCol = t < 0.45 ? '#9ce3ff' : (t < 0.78 ? '#c7f1ff' : '#e3f9ff');
          if (style === 'stained') {
            if (y < archCy - 2) glassCol = ((x - cx) % 6 === 0) ? '#ffd866' : '#f29be0';
            else if (Math.abs(x - cx) < 4) glassCol = '#a6d8ff';
            else glassCol = t < 0.6 ? '#d4b8ff' : '#f5d4ff';
          } else if (style === 'oak' || style === 'conservatory') {
            if (y < topY + 7 && ((x + y) % 3 === 0)) glassCol = '#7fd463';
            else if (style === 'conservatory' && y > botY - 10 && ((x + y) % 4 === 0)) glassCol = '#9ee878';
          }
          if (Math.abs((x - x0) - (y - topY)) <= 1 && y < botY - 8) glassCol = '#ffffff';
          pb.set(x, y, glassCol);
        }
      }
    }
    const midY = topY + Math.round(totalH * 0.56);
    pb.rect(cx, topY + 3, 2, totalH - 5, framePal.mid);
    pb.rect(x0 + 3, midY, halfW * 2 - 5, 2, framePal.mid);

    if (style === 'gingham' || style === 'bakery' || style === 'velvet') {
      const c1 = style === 'gingham' ? '#d94545' : (style === 'bakery' ? '#ff85c0' : '#b83784');
      const c2 = style === 'gingham' ? '#fff2e6' : (style === 'bakery' ? '#fff0f7' : '#e06bb0');
      const cSh = style === 'gingham' ? '#9e2828' : (style === 'bakery' ? '#c9508c' : '#781d54');
      for (const side of [-1, 1]) {
        for (let y = topY + 5; y < botY - 1; y++) {
          const pinch = Math.sin(((y - topY) / totalH) * Math.PI) * 2.5;
          const cw = Math.max(3, Math.round(6 - pinch * 0.5));
          const sx = side < 0 ? x0 + 2 : x1 - 2 - cw + 1;
          for (let dx = 0; dx < cw; dx++) {
            const px = sx + dx;
            const chk = ((Math.floor(px / 2) + Math.floor(y / 2)) & 1) === 0;
            pb.set(px, y, dx === cw - 1 ? cSh : (chk ? c1 : c2));
          }
        }
      }
      pb.rect(x0 + 2, midY + 1, 5, 2, '#ffd859');
      pb.rect(x1 - 6, midY + 1, 5, 2, '#ffd859');
    }

    if (windowRects) {
      windowRects.push({
        cx, topY: topY + 3,
        x: x0 + 3, y: topY + 3,
        w: halfW * 2 - 5, h: totalH - 5,
        archCy, halfW: halfW - 3,
        style: style || 'clear',
        beamFloorY: beamFloorY !== undefined ? beamFloorY : botY + 8
      });
    }
  }

  // Modular balustrade divider across any [spanL..spanR] with stair opening at stairX!
  function drawBalustradeSpan(pb, spanL, spanR, yTop, yBot, stairX, pal) {
    const gapL = stairX !== null ? stairX - 24 : spanR + 10;
    const gapR = stairX !== null ? stairX + 24 : spanR + 10;
    const wallY0 = yTop + 17;

    const drawSegment = (x0, x1) => {
      if (x1 <= x0) return;
      pb.rect(x0, yTop, x1 - x0, 1, pal.railOut);
      pb.rect(x0, yTop + 1, x1 - x0, 1, pal.railHi);
      pb.rect(x0, yTop + 2, x1 - x0, 2, pal.railMid);
      pb.rect(x0, yTop + 4, x1 - x0, 1, pal.railSh);

      pb.rect(x0, yTop + 5, x1 - x0, 5, pal.balBg);
      for (let x = x0 + 3; x < x1 - 3; x += 7) {
        pb.rect(x, yTop + 5, 3, 5, pal.balMid);
        pb.rect(x, yTop + 5, 1, 5, pal.balHi);
        pb.rect(x + 2, yTop + 5, 1, 5, pal.balSh);
      }

      pb.rect(x0, yTop + 10, x1 - x0, 1, pal.beamHi);
      pb.rect(x0, yTop + 11, x1 - x0, 4, pal.beamMid);
      pb.rect(x0, yTop + 15, x1 - x0, 2, pal.beamSh);
      for (let x = x0 + 6; x < x1 - 6; x += 18) {
        pb.rect(x, yTop + 16, 4, 2, pal.beamSh);
        pb.rect(x, yTop + 16, 2, 1, pal.beamHi);
      }

      if (yBot > wallY0) {
        const wH = yBot - wallY0;
        if (pal.wallStyle === 'oak') {
          fillOakBarkWall(pb, x0, wallY0, x1, yBot, pal.wallPal);
        } else if (pal.wallStyle === 'striped') {
          fillStripedWall(pb, x0, wallY0, x1, yBot, 12, pal.wallA, pal.wallB);
        } else {
          pb.rect(x0, wallY0, x1 - x0, wH, pal.wallA);
        }
        if (pal.wainscot && wH >= 18) {
          drawWainscot(pb, x0, yBot - 18, x1, yBot, pal.wainscot);
        }
      }
    };

    if (stairX !== null && gapL > spanL && gapR < spanR) {
      drawSegment(spanL, gapL);
      drawSegment(gapR, spanR);
      for (const px of [gapL - 5, gapR]) {
        bevelBox(pb, px, yTop - 2, 6, 16, pal.postHi, pal.postMid, pal.postSh);
        pb.rect(px + 1, yTop - 4, 4, 2, pal.finial);
        pb.set(px + 2, yTop - 4, '#ffffff');
      }
      pb.rect(gapL, yTop, gapR - gapL, yBot - yTop, pal.stairWellBg || pal.beamSh);
    } else if (stairX !== null) {
      drawSegment(spanL, Math.min(spanR, gapL));
      drawSegment(Math.max(spanL, gapR), spanR);
      if (gapL >= spanL) {
        bevelBox(pb, gapL - 5, yTop - 2, 6, 16, pal.postHi, pal.postMid, pal.postSh);
        pb.rect(gapL - 4, yTop - 4, 4, 2, pal.finial);
      }
      if (gapR <= spanR) {
        bevelBox(pb, gapR, yTop - 2, 6, 16, pal.postHi, pal.postMid, pal.postSh);
        pb.rect(gapR + 1, yTop - 4, 4, 2, pal.finial);
      }
      pb.rect(Math.max(spanL, gapL), yTop, Math.min(spanR, gapR) - Math.max(spanL, gapL), yBot - yTop, pal.stairWellBg || pal.beamSh);
    } else {
      drawSegment(spanL, spanR);
    }
  }

  function drawDoorOpening(pb, doorX, frontTop, frontBot, pal) {
    const doorL = doorX - 26;
    const doorR = doorX + 26;
    pb.rect(doorL, frontTop, doorR - doorL, 5, pal.threshMid || pal.frameHi);
    pb.rect(doorL, frontTop, doorR - doorL, 1, pal.threshHi || '#fff2d1');
    pb.rect(doorL, frontTop + 5, doorR - doorL, 3, pal.frameSh);
    pb.rect(doorL + 2, frontTop + 8, doorR - doorL - 4, Math.max(6, frontBot - frontTop - 8), pal.stepOut || '#d9c6a3');
    pb.rect(doorL + 2, frontBot - 2, doorR - doorL - 4, 2, pal.frameOut);
    for (const jx of [doorL - 5, doorR]) {
      bevelBox(pb, jx, frontTop - 4, 6, (frontBot - frontTop) + 4, pal.frameHi, pal.frameMid, pal.frameSh);
      pb.rect(jx + 1, frontTop - 6, 4, 2, pal.finial || '#ffd966');
      pb.set(jx + 2, frontTop - 6, '#ffffff');
    }
  }

  function drawWallVine(pb, x0, y0, len, swing, seed) {
    for (let i = 0; i < len; i++) {
      const vx = Math.round(x0 + Math.sin(i * 0.25 + seed) * swing);
      const vy = y0 + i;
      pb.set(vx, vy, '#3c7a3b');
      if (i % 4 === 1) {
        const side = (i % 8 === 1) ? -1 : 1;
        pb.rect(vx + side, vy, 2, 2, '#5db54e');
        pb.set(vx + side * 2, vy, '#92e368');
      }
      if (i % 11 === 5) {
        const fCol = ((seed + i) % 2 === 0) ? '#ffb3d6' : '#ffe86e';
        pb.set(vx + 1, vy + 1, fCol);
        pb.set(vx + 2, vy + 1, '#ffffff');
      }
    }
  }

  function drawOakFoliageCluster(pb, cx, cy, rx, ry, seed) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        const wob = (hash2(x >> 2, y >> 2, seed) - 0.5) * 0.22;
        const d2 = dx * dx + dy * dy + wob;
        if (d2 > 1.0) continue;
        let col = '#4a8f3b';
        if (d2 > 0.78) col = '#2a5926';
        else if (dy < -0.25 && hash2(x >> 1, y >> 1, seed + 5) > 0.4) col = '#79c959';
        else if (dy > 0.3) col = '#387030';
        else if (hash2(x, y, seed + 13) > 0.82) col = '#9ce372';
        pb.set(x, y, col);
      }
    }
  }

  function drawCloudPuff(pb, cx, cy, rx, ry, cSh, cMid, cHi) {
    pb.ellipse(cx, cy, rx, ry, cSh || '#b8dcf7');
    pb.ellipse(cx, cy - 2, Math.max(2, rx - 2), Math.max(2, ry - 2), cMid || '#e6f4ff');
    pb.ellipse(cx - 1, cy - 4, Math.max(2, rx - 5), Math.max(2, ry - 4), cHi || '#ffffff');
  }

  function drawCumulusEdgeRing(pb, cx, cy, rx, ry, stepDeg, puffRx, puffRy, seed) {
    for (let deg = 0; deg < 360; deg += stepDeg) {
      const a = (deg * Math.PI) / 180;
      const j = (hash2(deg, Math.round(cx), seed) - 0.5) * 3;
      const px = Math.round(cx + Math.cos(a) * (rx + j));
      const py = Math.round(cy + Math.sin(a) * (ry + j * 0.7));
      drawCloudPuff(pb, px, py, puffRx, puffRy, '#b8dcf7', '#e6f4ff', '#ffffff');
    }
  }

  function paintMultiplyRect(ctx, x, y, w, h, col1, col2) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = col1;
    ctx.fillRect(x, y, w, h);
    if (col2) {
      ctx.fillStyle = col2;
      ctx.fillRect(x, y + h, w, Math.max(3, Math.round(h * 0.75)));
    }
    ctx.restore();
  }

  function paintMultiplyEllipseWallArc(ctx, cx, cy, rx, ry, col1, col2) {
    // Clips inside the floor ellipse and paints a crisp inner northern shadow crescent!
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalCompositeOperation = 'multiply';
    ctx.strokeStyle = col1;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 3, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    if (col2) {
      ctx.strokeStyle = col2;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // SHOW-ACCURATE MLP:FiM INTERIOR ARCHITECTURAL TEXTURE HELPERS
  // ---------------------------------------------------------------------------
  // 1. Golden Oak: Concentric tree-ringed wood cross-section floor!
  function fillTreeRingFloor(pb, cx, cy, rx, ry, x0, y0, x1, y1, maskFn) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        const ang = Math.atan2(dy, dx);
        const wobble = Math.sin(ang * 5) * 0.018 + Math.cos(ang * 9 + 1.2) * 0.011;
        const rNorm = Math.hypot(dx, dy) + wobble;
        const ringPos = (rNorm * 18.0) % 1.0;
        const ringIdx = Math.floor(rNorm * 18.0);
        const radialGrain = Math.sin(ang * 42 + ringIdx * 1.3);
        let col = (ringIdx & 1) ? '#d9a468' : '#cf9658';
        if (ringPos < 0.13) col = '#8c582b'; // rich dark oak growth-ring seam
        else if (ringPos < 0.26) col = '#ebb980'; // sunlit honey ring highlight
        else if (ringPos > 0.88) col = '#ad753d'; // outer ring bevel
        else if (radialGrain > 0.86) col = '#b87f44'; // radial medullary ray grain
        // Subtle radial wood split joints on outer rings
        if (rNorm > 0.35 && Math.abs(((ang + Math.PI) * 6 / Math.PI) % 1 - 0.5) < 0.015 && (ringIdx % 3 === 0)) {
          col = '#7a4b22';
        }
        pb.set(x, y, col);
      }
    }
  }

  // 1B. Golden Oak: Dark-maroon recessed arched book alcove carved into warm peach/amber bark wall!
  function drawBookAlcove(pb, cx, topY, halfW, totalH) {
    const x0 = cx - halfW, x1 = cx + halfW, botY = topY + totalH;
    const archCy = topY + halfW;
    const bookCols = ['#c94a59', '#5a82c9', '#61a862', '#d99e3b', '#9d66c9', '#d96a4a'];
    for (let y = topY; y < botY; y++) {
      for (let x = x0; x <= x1; x++) {
        let inOut = true, inIn = true;
        if (y < archCy) {
          const dx = (x - cx) / halfW, dy = (y - archCy) / halfW;
          const d2 = dx * dx + dy * dy;
          if (d2 > 1.02) inOut = false;
          if (d2 > 0.68) inIn = false;
        } else {
          if (x < x0 + 2 || x > x1 - 2 || y >= botY - 2) inIn = false;
        }
        if (!inOut) continue;
        if (!inIn) {
          pb.set(x, y, y < archCy ? '#965c34' : '#784624');
        } else {
          const shelfRow = (y - topY) % 8;
          if (shelfRow === 7) pb.set(x, y, '#7d4a28');
          else if (shelfRow >= 2 && shelfRow <= 6 && ((x - x0) % 4 !== 0)) {
            const bIdx = Math.abs((x >> 2) + (y >> 3) * 3) % bookCols.length;
            pb.set(x, y, shelfRow === 2 ? '#59202e' : bookCols[bIdx]);
          } else {
            pb.set(x, y, '#4a1b28'); // deep maroon carved alcove shadow
          }
        }
      }
    }
  }

  // 1C. Tiny pink-heart carved oak trim emblem!
  function drawTinyHeart(pb, cx, cy, col, hi) {
    pb.set(cx - 1, cy, col); pb.set(cx + 1, cy, col);
    pb.rect(cx - 2, cy + 1, 5, 1, col);
    pb.rect(cx - 1, cy + 2, 3, 1, col);
    pb.set(cx, cy + 3, col);
    pb.set(cx - 1, cy + 1, hi || '#ffe0f0');
  }

  // 2A. Sugarcube Corner: Red-and-white spiral candy-cane structural pillar!
  function drawCandyCaneColumn(pb, x0, y0, y1, w) {
    const colW = w || 10;
    for (let y = y0; y < y1; y++) {
      for (let dx = 0; dx < colW; dx++) {
        const px = x0 + dx;
        if (dx === 0 || dx === colW - 1) {
          pb.set(px, y, '#5e2136');
          continue;
        }
        const stripe = ((Math.floor((y + dx * 1.4) / 6)) & 1) === 0;
        let col = stripe ? '#eb4260' : '#fff8fa';
        if (dx === 1 || dx === 2) col = stripe ? '#ff7d96' : '#ffffff';
        else if (dx === colW - 2) col = stripe ? '#b82541' : '#e6ccd6';
        pb.set(px, y, col);
      }
    }
    // Frosting & chocolate capital + base rings
    bevelBox(pb, x0 - 2, y0 - 2, colW + 4, 5, '#ffffff', '#ff99cc', '#a64576');
    bevelBox(pb, x0 - 2, y1 - 4, colW + 4, 5, '#965c42', '#5e3222', '#381b10');
  }

  // 2B. Sugarcube Corner: Round pastel green/mint spiral bakery rug!
  function drawSpiralBakeryRug(pb, cx, cy, rx, ry) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        const r = Math.hypot(dx, dy);
        if (r > 1.0) continue;
        const ang = Math.atan2(dy, dx);
        const sp = Math.sin(r * 16.0 - ang * 2.0);
        let col = sp > 0 ? '#a8eb9e' : '#73cc7a';
        if (r > 0.92) col = '#ff99cc'; // frosted pink scalloped trim
        else if (r > 0.86) col = '#fff5fa';
        else if (r < 0.16) col = '#ffe878';
        pb.set(x, y, col);
      }
    }
  }

  // 3A. Carousel Boutique: Lavender-and-white harlequin diamond wallpaper!
  function fillHarlequinWallpaper(pb, x0, y0, x1, y1, maskFn) {
    const s = 12;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const u = (x - x0) + (y - y0);
        const v = (x - x0) - (y - y0) + 1200;
        const tu = Math.floor(u / s);
        const tv = Math.floor(v / s);
        const lu = ((u % s) + s) % s;
        const lv = ((v % s) + s) % s;
        const even = ((tu + tv) & 1) === 0;
        let col = even ? '#f8f2ff' : '#d8c0f5';
        if (lu === 0 || lv === 0) col = '#e8d9fa';
        else if (lu === 6 && lv === 6 && !even) col = '#f2ca52'; // tiny gold pin-dot
        pb.set(x, y, col);
      }
    }
  }

  // 3B. Carousel Boutique: Rose/plum velvet draped wall curtains!
  function drawDrapedCurtain(pb, x0, y0, w, h, side) {
    for (let y = y0; y < y0 + h; y++) {
      const t = (y - y0) / h;
      const pinch = Math.sin(t * Math.PI) * 3.5;
      const cw = Math.max(4, Math.round(w - pinch * 0.65));
      const sx = side < 0 ? x0 : (x0 + w - cw);
      for (let dx = 0; dx < cw; dx++) {
        const fold = (dx % 4 === 0);
        let col = fold ? '#7d2057' : ((dx % 4 === 1) ? '#d95fa4' : '#b3367e');
        if (dx === cw - 1) col = '#54133a';
        pb.set(sx + dx, y, col);
      }
    }
    // Golden curtain tie-back sash
    const ty = y0 + Math.round(h * 0.58);
    pb.rect(x0, ty, w, 2, '#ffd966');
    pb.rect(x0, ty + 2, w, 1, '#a67b1c');
  }

  // 3C. Carousel Boutique: Pink criss-cross lattice gallery railing & wainscoting!
  function drawPinkLatticeBalustrade(pb, spanL, spanR, yTop, yBot, stairX) {
    const gapL = stairX - 24, gapR = stairX + 24;
    const drawSeg = (x0, x1) => {
      if (x1 <= x0) return;
      // Top gold rail
      pb.rect(x0, yTop, x1 - x0, 1, '#3b184a');
      pb.rect(x0, yTop + 1, x1 - x0, 2, '#fff0a6');
      pb.rect(x0, yTop + 3, x1 - x0, 2, '#d9a432');
      // Pink criss-cross lattice balustrade band (yTop+5 .. yTop+15)
      for (let y = yTop + 5; y < yTop + 16; y++) {
        for (let x = x0; x < x1; x++) {
          const lx = (x - x0) % 8;
          const ly = (y - yTop - 5) % 8;
          const onDiag = (lx === ly) || (lx + ly === 7);
          pb.set(x, y, onDiag ? '#ff9ed4' : '#4a1b54');
          if (onDiag && ((x + y) & 1) === 0) pb.set(x, y, '#ffc9e8');
        }
      }
      // Gilt cornice beam
      pb.rect(x0, yTop + 16, x1 - x0, 1, '#fff3ad');
      pb.rect(x0, yTop + 17, x1 - x0, 3, '#c9aee8');
      pb.rect(x0, yTop + 20, x1 - x0, 1, '#6f4e99');
      // 1F North harlequin wall below + pink lattice wainscoting strip!
      if (yBot > yTop + 21) {
        fillHarlequinWallpaper(pb, x0, yTop + 21, x1, yBot - 14);
        // Pink lattice wainscot band (yBot-14 .. yBot)
        pb.rect(x0, yBot - 15, x1 - x0, 2, '#ffe885');
        for (let y = yBot - 13; y < yBot - 2; y++) {
          for (let x = x0; x < x1; x++) {
            const lx = (x - x0) % 7;
            const ly = (y - (yBot - 13)) % 7;
            const onDiag = (lx === ly) || (lx + ly === 6);
            pb.set(x, y, onDiag ? '#ffaad8' : '#b88ae0');
          }
        }
        pb.rect(x0, yBot - 2, x1 - x0, 2, '#7d50a8');
      }
    };
    drawSeg(spanL, gapL);
    drawSeg(gapR, spanR);
    for (const px of [gapL - 5, gapR]) {
      bevelBox(pb, px, yTop - 2, 6, 20, '#fff099', '#deb038', '#8f691b');
      pb.rect(px + 1, yTop - 4, 4, 2, '#6ee6ff');
      pb.set(px + 2, yTop - 4, '#ffffff');
    }
    pb.rect(gapL, yTop, gapR - gapL, yBot - yTop, '#4c2261');
  }

  // 4A. Sweet Apple Acres: Muted sage-green vertical wood-plank walls!
  function fillSagePlankWall(pb, x0, y0, x1, y1) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const lx = (x - x0) % 10;
        const board = Math.floor((x - x0) / 10);
        const h = hash2(board, 3, 191);
        let col = h > 0.65 ? '#96ad8a' : (h > 0.32 ? '#879e7c' : '#7d9472');
        if (lx === 0) col = '#5a6e52';
        else if (lx === 1) col = '#abc29e';
        else if (lx === 9) col = '#6b8061';
        pb.set(x, y, col);
      }
    }
  }

  // 4B. Sweet Apple Acres: Rust-red & warm orange braided country oval hearth rug!
  function drawBraidedHearthRug(pb, cx, cy, rx, ry) {
    const braidCols = ['#b83b2c', '#d96634', '#e8a24a', '#8c2d23', '#f2cf85'];
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        const r = Math.hypot(dx, dy);
        if (r > 1.0) continue;
        const band = Math.floor(r * 8);
        const stitch = ((x + y) & 1) === 0;
        let col = braidCols[band % braidCols.length];
        if (r > 0.92) col = '#692119';
        else if (stitch && band % 2 === 0) col = '#f0bc68';
        pb.set(x, y, col);
      }
    }
  }

  // 5A. Fluttershy's Cottage: Tiny arched floor-level critter mouse-holes!
  function drawCritterMouseHole(pb, cx, botY) {
    for (let dy = -9; dy <= 0; dy++) {
      for (let dx = -5; dx <= 5; dx++) {
        const py = botY + dy, px = cx + dx;
        const r = (dy < -4) ? Math.hypot(dx / 5, (dy + 4) / 5) : Math.abs(dx) / 5;
        if (r > 1.05) continue;
        if (r > 0.72) pb.set(px, py, '#634326'); // cute wood mouse-hole trim arch
        else pb.set(px, py, dy > -3 ? '#2e1d12' : '#1a1009');
      }
    }
    // Tiny warm glow / cozy straw tuft at threshold
    pb.rect(cx - 2, botY - 1, 4, 1, '#e8c468');
  }

  // 6A. Cloudominium: Pale periwinkle / aqua polished concentric-ring cloud floor!
  function fillPeriwinkleRingCloudDeck(pb, cx, cy, rx, ry, x0, y0, x1, y1, maskFn) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        const r = Math.hypot(dx, dy);
        const ring = (r * 7.0) % 1.0;
        const ringIdx = Math.floor(r * 7.0);
        let col = (ringIdx & 1) ? '#dcf0ff' : '#cee8fc';
        if (ring < 0.14) col = '#9ac8f2'; // polished periwinkle-aqua ring inlay
        else if (ring < 0.28) col = '#f7fcff'; // pearl sheen highlight
        else if (ring > 0.88) col = '#b8dcf7';
        else if (((x + y) % 19) === 0) col = '#ffffff'; // subtle cloud-marble sparkle
        pb.set(x, y, col);
      }
    }
  }

  // 6B. Cloudominium: Black wrought-iron spiral-scrollwork balcony railing!
  function drawWroughtIronScrollRail(pb, x0, x1, yTop) {
    // Top & bottom iron bars with specular slate highlights
    pb.rect(x0, yTop, x1 - x0, 2, '#1c2333');
    pb.rect(x0, yTop, x1 - x0, 1, '#4b5a78');
    pb.rect(x0, yTop + 10, x1 - x0, 2, '#1c2333');
    // Repeating spiral-scrollwork volute curls along the wrought-iron railing!
    for (let x = x0 + 3; x < x1 - 7; x += 10) {
      pb.rect(x, yTop + 2, 1, 8, '#1c2333');
      // S-scroll & volute curl
      pb.set(x + 2, yTop + 3, '#1c2333');
      pb.set(x + 3, yTop + 2, '#4b5a78');
      pb.set(x + 4, yTop + 3, '#1c2333');
      pb.set(x + 4, yTop + 4, '#1c2333');
      pb.set(x + 3, yTop + 5, '#4b5a78');
      pb.set(x + 2, yTop + 6, '#1c2333');
      pb.set(x + 2, yTop + 7, '#1c2333');
      pb.set(x + 3, yTop + 8, '#1c2333');
      pb.set(x + 4, yTop + 8, '#4b5a78');
      pb.set(x + 5, yTop + 7, '#1c2333');
      pb.set(x + 7, yTop + 4, '#1c2333');
      pb.set(x + 7, yTop + 6, '#1c2333');
    }
  }

  // ===========================================================================
  // 4. BESPOKE PER-HOME 1:1 PIXEL BACKDROP BAKER (ZERO SHARED TEMPLATE!)
  // ===========================================================================
  const _backdropCache = Object.create(null);
  const CUSTOM_BACKDROPS = Object.create(null);
  const CUSTOM_EXTRA_DRAWS = Object.create(null);

  function bakeRoomBackdrop(layout) {
    const id = layout.id;
    if (_backdropCache[id]) return _backdropCache[id];

    const W = layout.w;
    const H = layout.h;
    const PB = getSpriteToolsPixelBuf();
    const { c, ctx } = makeCanvas(W, H);
    const pb = PB ? new PB(W, H) : null;
    const windowRects = [];

    if (!pb) {
      ctx.fillStyle = '#3d2a1d';
      ctx.fillRect(0, 0, W, H);
      const fallback = { canvas: c, windowRects };
      _backdropCache[id] = fallback;
      return fallback;
    }

    if (CUSTOM_BACKDROPS[id]) {
      CUSTOM_BACKDROPS[id](pb, ctx, layout, windowRects);
      const bakedCustom = { canvas: c, windowRects };
      _backdropCache[id] = bakedCustom;
      return bakedCustom;
    }

    // -------------------------------------------------------------------------
    // 1. GOLDEN OAK LIBRARY (640x650)
    //    3-Story Hollow Oak: 1F Circular Rotunda + East Reading Branch Balcony +
    //    2F Curved NW Bedroom Loft + 3F Open-Air Tree-Crown Stargazing Rooftop Terrace!
    // -------------------------------------------------------------------------
    if (id === 'golden_oak') {
      const YOFF = 130; // Shift 2F + 1F cleanly down to crown the library with the 3F Rooftop Terrace!
      const RCX = 276, RCY = 330 + YOFF, RRX = 204, RRY = 132;
      const oakFloorPal = {
        p1: '#d9a366', p2: '#cc9356', p3: '#bf8549',
        hi: '#e8ba82', sh: '#a36e38', seam: '#7d4f25', grain: '#b0783f', peg: '#633c1b'
      };
      // Warm peach / honey-amber carved inner oak bark walls (show-accurate Golden Oak palette!)
      const barkPal = { hi: '#d69b69', mid: '#b87c4b', sh: '#87542d', grain: '#9e673b' };
      const outerBark = { hi: '#875631', mid: '#633b1e', sh: '#422512', out: '#26140a' };
      const oakFrame = { hi: '#e6b57c', mid: '#ab7241', sh: '#69401f', out: '#3b2112' };

      // 1A. Organic dark forest-soil & bark cutaway backdrop on lower west/bottom;
      //     leave the ENTIRE 3F Sky Crown (y <= 186) AND East Sky Viewport (x >= 402, y <= 592) TRANSPARENT
      //     so live Day/Dusk/Night Ponyville sky, drifting clouds & stars surround the 3F Rooftop & East Balcony!
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const inRoofSky = (y <= 186);
          const inEastSky = (x >= 402 && y <= 592);
          if (!inRoofSky && !inEastSky) pb.set(x, y, '#1d120c');
        }
      }

      // 1B. Spreading gnarled exterior oak roots curving around South-West, South & South-East base!
      const rootCurves = [
        { x0: 140, y0: 448 + YOFF, x1: 48,  y1: 492 + YOFF, r0: 16, r1: 7 },
        { x0: 204, y0: 462 + YOFF, x1: 146, y1: 506 + YOFF, r0: 14, r1: 6 },
        { x0: 348, y0: 462 + YOFF, x1: 416, y1: 504 + YOFF, r0: 15, r1: 7 },
        { x0: 422, y0: 444 + YOFF, x1: 518, y1: 482 + YOFF, r0: 15, r1: 6 },
        { x0: 76,  y0: 368 + YOFF, x1: 24,  y1: 414 + YOFF, r0: 14, r1: 6 },
        { x0: 78,  y0: 250 + YOFF, x1: 30,  y1: 218 + YOFF, r0: 13, r1: 6 }
      ];
      for (let ri = 0; ri < rootCurves.length; ri++) {
        const rc = rootCurves[ri];
        for (let s = 0; s <= 24; s++) {
          const t = s / 24;
          const rx = Math.round(rc.x0 + (rc.x1 - rc.x0) * t + Math.sin(t * Math.PI) * (ri % 2 ? 8 : -8));
          const ry = Math.round(rc.y0 + (rc.y1 - rc.y0) * t);
          const rad = Math.round(rc.r0 + (rc.r1 - rc.r0) * t);
          pb.ellipse(rx, ry, rad, Math.max(4, Math.round(rad * 0.65)), outerBark.out);
          pb.ellipse(rx, ry - 1, Math.max(2, rad - 2), Math.max(3, Math.round(rad * 0.52)), outerBark.mid);
          pb.ellipse(rx - 1, ry - 2, Math.max(1, rad - 5), Math.max(2, Math.round(rad * 0.34)), outerBark.hi);
        }
      }

      // 1C. Lush green Golden Oak canopy boughs cradling the 3F Rooftop Terrace & East Sky!
      drawOakFoliageCluster(pb, 84,  112, 54, 34, 13);
      drawOakFoliageCluster(pb, 118, 160, 58, 30, 19);
      drawOakFoliageCluster(pb, 496, 108, 56, 36, 23);
      drawOakFoliageCluster(pb, 474, 166, 58, 28, 29);
      drawOakFoliageCluster(pb, 566, 178, 52, 26, 31);
      drawOakFoliageCluster(pb, 616, 224, 24, 42, 37);
      drawOakFoliageCluster(pb, 608, 412 + YOFF, 32, 26, 41);
      drawOakFoliageCluster(pb, 546, 446 + YOFF, 44, 20, 47);

      // 1D. Giant Organic Outer Oak-Trunk Shell enveloping the 1F Rotunda & 2F Loft!
      for (let y = 148 + YOFF; y <= 486 + YOFF; y++) {
        for (let x = 44; x <= 506; x++) {
          const dx = (x - RCX) / (RRX + 22);
          const dy = (y - (RCY - 6)) / (RRY + 24);
          const ang = Math.atan2(dy, dx);
          const gnarl = Math.sin(ang * 11) * 0.025 + Math.cos(ang * 7) * 0.02;
          const d = Math.hypot(dx, dy) + gnarl;
          if (d <= 1.0) {
            let col = outerBark.mid;
            if (d > 0.96) col = outerBark.out;
            else if (d > 0.90) col = outerBark.sh;
            else if (((Math.round(ang * 18) + (y >> 3)) & 3) === 0) col = outerBark.hi;
            pb.set(x, y, col);
          }
        }
      }
      // Thick gnarled oak trunk outer shell hugging the 2F Upper Loft (x: 66..412, y: 150..316)
      for (let y = 20 + YOFF; y <= 186 + YOFF; y++) {
        for (let x = 66; x <= 412; x++) {
          const rx = (x < 120) ? (120 - x) / 54 : (x > 368 ? (x - 368) / 44 : 0);
          const ry = (y < 64 + YOFF) ? (64 + YOFF - y) / 44 : 0;
          if (rx * rx + ry * ry > 1.08) continue;
          const edge = (rx * rx + ry * ry > 0.88) || x <= 71 || x >= 407 || y <= 24 + YOFF;
          const rib = ((x + Math.round(Math.sin(y * 0.16) * 2)) % 11 === 0);
          pb.set(x, y, edge ? outerBark.out : (rib ? outerBark.hi : outerBark.mid));
        }
      }

      // 1E. Protruding East Open-Air Wooden Tree-Branch Reading Balcony (x: 472..614, y: 386..494)!
      for (let s = 0; s <= 28; s++) {
        const t = s / 28;
        const bx = Math.round(466 + t * 136);
        const by = Math.round(396 + YOFF - t * 28 + Math.sin(t * Math.PI) * 7);
        const rad = Math.round(13 - t * 6);
        pb.ellipse(bx, by, rad, Math.max(4, Math.round(rad * 0.7)), outerBark.out);
        pb.ellipse(bx, by - 1, Math.max(2, rad - 2), Math.max(3, Math.round(rad * 0.52)), outerBark.mid);
        pb.ellipse(bx, by - 2, Math.max(1, rad - 4), Math.max(2, Math.round(rad * 0.3)), outerBark.hi);
      }
      for (let y = 258 + YOFF; y < 364 + YOFF; y++) {
        for (let x = 472; x < 610; x++) {
          const colIdx = Math.floor((x - 472) / 9);
          const lx = (x - 472) % 9;
          const h1 = hash2(colIdx, Math.floor(y / 36), 107);
          let col = h1 > 0.65 ? '#c79258' : (h1 > 0.33 ? '#b88249' : '#a8723d');
          if (lx === 0) col = '#663e1c';
          else if (lx === 1) col = '#dba96e';
          else if (lx === 8) col = '#8c5a2b';
          else if (((y + colIdx * 17) % 38) === 0) col = '#6e4420';
          pb.set(x, y, col);
        }
      }
      pb.rect(472, 364 + YOFF, 140, 2, '#3b2112');
      pb.rect(472, 366 + YOFF, 140, 5, '#7a4b25');
      pb.rect(472, 371 + YOFF, 140, 2, '#4a2912');
      // East Balcony railings
      pb.rect(482, 248 + YOFF, 130, 1, '#3b2112');
      pb.rect(482, 249 + YOFF, 130, 2, '#e3b278');
      pb.rect(482, 251 + YOFF, 130, 2, '#a36b38');
      pb.rect(482, 253 + YOFF, 130, 1, '#5c3618');
      for (let x = 492; x < 606; x += 10) {
        bevelBox(pb, x, 254 + YOFF, 4, 8, '#d49d63', '#966134', '#543016');
      }
      for (let y = 252 + YOFF; y <= 360 + YOFF; y += 10) {
        bevelBox(pb, 605, y, 6, 6, '#d9a468', '#996336', '#543016');
      }
      pb.rect(606, 249 + YOFF, 5, 117, '#a36b38');
      pb.rect(606, 249 + YOFF, 1, 117, '#e3b278');
      pb.rect(610, 249 + YOFF, 1, 117, '#3b2112');
      pb.rect(482, 356 + YOFF, 130, 1, '#3b2112');
      pb.rect(482, 357 + YOFF, 130, 2, '#e3b278');
      pb.rect(482, 359 + YOFF, 130, 2, '#a36b38');
      pb.rect(482, 361 + YOFF, 130, 2, '#5c3618');
      for (let x = 492; x < 606; x += 10) {
        pb.rect(x, 361 + YOFF, 3, 4, '#6e421f');
      }
      for (const [px, py] of [[482, 246 + YOFF], [605, 246 + YOFF], [605, 354 + YOFF], [482, 354 + YOFF]]) {
        bevelBox(pb, px, py, 7, 14, '#e6b87d', '#a66d3c', '#573317');
        pb.rect(px + 2, py - 2, 3, 2, '#ffd859');
      }

      // 1F. Curved Inner Hollow-Oak Rotunda Wall (warm peach/amber bark + dark-maroon arched book alcoves!)
      fillOakBarkWall(pb, 64, 168 + YOFF, 492, 340 + YOFF, barkPal, (x, y) => {
        return inEllipse(x, y, RCX, RCY - 12, RRX + 6, RRY + 16) && !inEllipse(x, y, RCX, RCY, RRX, RRY);
      });
      drawBookAlcove(pb, 392, 184 + YOFF, 10, 22);
      drawArchedWindow(pb, 424, 192 + YOFF, 12, 26, oakFrame, 'oak', windowRects, 236 + YOFF);

      // 1G. Main 1F Hollow Oak Rotunda Floor — CONCENTRIC TREE-RING CROSS-SECTION FLOOR!
      const inRotundaFloor = (x, y) =>
        inEllipse(x, y, RCX, RCY, RRX, RRY) ||
        (x >= 106 && x <= 166 && y >= 164 + YOFF && y <= 258 + YOFF) ||
        (x >= 452 && x <= 486 && y >= 278 + YOFF && y <= 352 + YOFF) ||
        (x >= 248 && x <= 304 && y >= 440 + YOFF && y <= 468 + YOFF);
      fillTreeRingFloor(pb, RCX, RCY, RRX, RRY, 68, 186 + YOFF, 488, 470 + YOFF, inRotundaFloor);

      // Carved wooden tree-trunk archway framing the East Balcony passage!
      bevelBox(pb, 472, 260 + YOFF, 11, 20, '#d9a468', '#966134', '#4d2c15');
      bevelBox(pb, 472, 346 + YOFF, 11, 20, '#d9a468', '#966134', '#4d2c15');
      pb.rect(474, 258 + YOFF, 7, 2, '#ffd859');
      pb.rect(474, 344 + YOFF, 7, 2, '#ffd859');

      // 1H. 2F Curved NW Upper Loft Bedroom (x: 84..394, y: 164..298)!
      const inLoftBack = (x, y) => {
        if (x < 84 || x > 394 || y < 34 + YOFF || y > 88 + YOFF) return false;
        const rx = (x < 120) ? (120 - x) / 36 : (x > 362 ? (x - 362) / 32 : 0);
        const ry = (y < 64 + YOFF) ? (64 + YOFF - y) / 30 : 0;
        return rx * rx + ry * ry <= 1.06;
      };
      fillOakBarkWall(pb, 84, 34 + YOFF, 394, 88 + YOFF, barkPal, inLoftBack);
      drawWainscot(pb, 84, 68 + YOFF, 394, 88 + YOFF, {
        railHi: '#e0b07a', railSh: '#6b3e1f', hi: '#b57b4a', mid: '#945f35', sh: '#61391c', baseHi: '#cfa06b'
      }, inLoftBack);
      drawBookAlcove(pb, 188, 46 + YOFF, 11, 24);
      drawBookAlcove(pb, 282, 46 + YOFF, 11, 24);
      drawArchedWindow(pb, 138, 42 + YOFF, 14, 34, oakFrame, 'oak', windowRects, 94 + YOFF);
      drawArchedWindow(pb, 236, 42 + YOFF, 15, 36, oakFrame, 'oak', windowRects, 94 + YOFF);

      // 2F Loft honey-oak floorboards (y: 218..298)
      fillWoodPlanks(pb, 84, 88 + YOFF, 394, 168 + YOFF, oakFloorPal, 8, 11);

      // 1F<->2F Carved Oak Loft Balcony Divider (x: 84..394, y: 298..344, stair opening at x=136!)
      drawBalustradeSpan(pb, 84, 394, 168 + YOFF, 214 + YOFF, 136, {
        railOut: '#3b2112', railHi: '#e6b882', railMid: '#b57b47', railSh: '#734622',
        balBg: '#362015', balHi: '#dea76c', balMid: '#a36b3b', balSh: '#633c1c',
        beamHi: '#d49d63', beamMid: '#966134', beamSh: '#573318',
        wallStyle: 'oak', wallPal: barkPal,
        wainscot: { railHi: '#d9a46c', railSh: '#5e371a', hi: '#ab7344', mid: '#8c5a32', sh: '#593419' },
        postHi: '#e6b882', postMid: '#b07642', postSh: '#6b411f', finial: '#ff96cf',
        stairWellBg: '#4d2c17'
      });
      drawTinyHeart(pb, 109, 173 + YOFF, '#f07eb8', '#ffd9ec');
      drawTinyHeart(pb, 162, 173 + YOFF, '#f07eb8', '#ffd9ec');
      drawTinyHeart(pb, 260, 173 + YOFF, '#f07eb8', '#ffd9ec');
      drawBookAlcove(pb, 186, 186 + YOFF, 10, 22);
      drawBookAlcove(pb, 332, 186 + YOFF, 10, 22);

      // =======================================================================
      // 1J. 3F OPEN-AIR TREE-CROWN STARGAZING ROOFTOP TERRACE (x: 112..468, y: 40..144)
      //     Connected directly from inside 2F via the East 2F->3F Oak Staircase (x=350)!
      // =======================================================================
      // Thick gnarled oak crown boughs supporting the 3F rooftop terrace beneath its deck
      for (const [bx0, by0, bx1, by1] of [[116, 152, 198, 164], [462, 152, 384, 166]]) {
        for (let s = 0; s <= 18; s++) {
          const t = s / 18;
          const bx = Math.round(bx0 + (bx1 - bx0) * t);
          const by = Math.round(by0 + (by1 - by0) * t);
          pb.ellipse(bx, by, 10, 6, outerBark.out);
          pb.ellipse(bx, by - 1, 8, 4, outerBark.mid);
          pb.ellipse(bx, by - 2, 5, 2, outerBark.hi);
        }
      }
      // 3F Weathered Sunlit Rooftop Oak Deck Planks (vertical rustic outdoor planks!)
      for (let y = 44; y < 144; y++) {
        for (let x = 114; x < 466; x++) {
          const colIdx = Math.floor((x - 114) / 10);
          const lx = (x - 114) % 10;
          const h1 = hash2(colIdx, Math.floor(y / 34), 211);
          let col = h1 > 0.66 ? '#d49f64' : (h1 > 0.33 ? '#c79054' : '#b88046');
          if (lx === 0) col = '#6b411e';
          else if (lx === 1) col = '#e6b880';
          else if (lx === 9) col = '#966134';
          else if (((y + colIdx * 19) % 42) === 0) col = '#754822';
          pb.set(x, y, col);
        }
      }
      // Subtle inlaid wooden Twilight Stargazing Compass-Star Medallion on the 3F rooftop deck (center x=254, y=98)!
      for (let y = 76; y <= 120; y++) {
        for (let x = 216; x <= 292; x++) {
          const dx = (x - 254) / 36, dy = (y - 98) / 20;
          const d = Math.hypot(dx, dy);
          if (d >= 0.90 && d <= 1.0) pb.set(x, y, '#8f592c');
          else if (d >= 0.84 && d < 0.90) pb.set(x, y, '#f0cc75');
          else if (d < 0.84) {
            const m1 = Math.abs(dx) * 1.55 + Math.abs(dy);
            const m2 = Math.abs(dx) * 0.85 + Math.abs(dy * 1.55);
            if (Math.min(m1, m2) < 0.62) pb.set(x, y, Math.min(m1, m2) < 0.25 ? '#f5d982' : '#d6a45c');
          }
        }
      }
      // 3F Rooftop North carved oak balustrade (y: 34..48)
      pb.rect(112, 34, 356, 1, '#3b2112');
      pb.rect(112, 35, 356, 2, '#e8bc84');
      pb.rect(112, 37, 356, 2, '#b07642');
      pb.rect(112, 39, 356, 1, '#5e371a');
      for (let x = 122; x < 462; x += 12) {
        bevelBox(pb, x, 40, 4, 8, '#dba56c', '#9c6638', '#543016');
      }
      // 3F Rooftop West & East carved side railings
      for (const rx of [110, 464]) {
        pb.rect(rx, 35, 6, 114, '#a8703f');
        pb.rect(rx, 35, 1, 114, '#3b2112');
        pb.rect(rx + 1, 36, 2, 112, '#e6b87d');
        pb.rect(rx + 5, 35, 1, 114, '#3b2112');
      }
      // 3F Rooftop South railing — OPEN at the 2F->3F Staircase Landing (x: 326..374)!
      for (const [sx0, sx1] of [[112, 326], [374, 468]]) {
        pb.rect(sx0, 141, sx1 - sx0, 1, '#3b2112');
        pb.rect(sx0, 142, sx1 - sx0, 2, '#e8bc84');
        pb.rect(sx0, 144, sx1 - sx0, 2, '#b07642');
        pb.rect(sx0, 146, sx1 - sx0, 2, '#5e371a');
        for (let x = sx0 + 8; x < sx1 - 6; x += 12) {
          pb.rect(x, 148, 3, 4, '#6e421f');
        }
      }
      // Recessed warm oak stairwell opening connecting 2F (y=218) straight up to 3F (y=142) at x=350!
      pb.rect(326, 144, 48, 76, '#4d2c17');
      for (const jx of [321, 374]) {
        bevelBox(pb, jx, 138, 6, 82, '#e6b87d', '#a66d3c', '#573317');
        pb.rect(jx + 1, 136, 4, 2, '#d67aff');
        pb.set(jx + 2, 136, '#ffffff');
      }
      drawTinyHeart(pb, 322, 145, '#f07eb8', '#ffd9ec');
      drawTinyHeart(pb, 375, 145, '#f07eb8', '#ffd9ec');
      // Carved corner posts with gleaming Twilight star-gold finials around the 3F rooftop!
      for (const [px, py] of [[109, 32], [463, 32], [109, 138], [463, 138], [286, 32]]) {
        bevelBox(pb, px, py, 7, 14, '#ebd09a', '#ab7241', '#573317');
        pb.rect(px + 2, py - 2, 3, 2, '#ffd859');
        pb.set(px + 3, py - 2, '#ffffff');
      }
      // Foreground oak leaf tufts softening the outer corners of the 3F rooftop deck!
      drawOakFoliageCluster(pb, 102, 42, 18, 12, 81);
      drawOakFoliageCluster(pb, 476, 44, 18, 12, 87);

      // 1I. Welcoming South Carved Arched Oak Front Doorway (x: 276, y: 588..608)!
      drawDoorOpening(pb, 276, 458 + YOFF, 478 + YOFF, {
        frameOut: '#2b170d', frameHi: '#b57b47', frameMid: '#7d4d27', frameSh: '#4d2b14',
        threshHi: '#ebd09e', threshMid: '#c48d54', stepOut: '#d4c3a7', finial: '#ffd859'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);

      // True Multiply (正片叠底) warm mahogany wall & balcony drop shadows!
      paintMultiplyRect(ctx, 114, 46, 352, 4, 'rgba(104, 54, 24, 0.16)');
      paintMultiplyRect(ctx, 84, 88 + YOFF, 310, 5, 'rgba(110, 52, 22, 0.24)', 'rgba(110, 52, 22, 0.11)');
      paintMultiplyRect(ctx, 160, 214 + YOFF, 234, 6, 'rgba(110, 52, 22, 0.22)', 'rgba(110, 52, 22, 0.10)');
      paintMultiplyEllipseWallArc(ctx, RCX, RCY, RRX, RRY, 'rgba(110, 52, 22, 0.20)', 'rgba(110, 52, 22, 0.09)');
      paintMultiplyRect(ctx, 480, 260 + YOFF, 126, 4, 'rgba(104, 54, 24, 0.16)');

    // -------------------------------------------------------------------------
    // 2. SUGARCUBE CORNER (680x500)
    //    Asymmetrical 3-Wing Gingerbread Bakery: Wide SW Pastel Shop +
    //    Real Gingerbread Partition Wall & Archway + East Hot Terracotta Kitchen +
    //    Overhanging NE Cupcake-Dome Pink Party Attic!
    // -------------------------------------------------------------------------
    } else if (id === 'sugarcube') {
      pb.rect(0, 0, W, H, '#321627');

      // Decorative gingerbread roof eaves capping Wing 1 West roof (x: 28..310, y: 158..178)!
      for (let x = 28; x < 312; x += 14) {
        pb.ellipse(x + 6, 174, 8, 5, '#ffffff');
        pb.rect(x, 166, 14, 8, '#ff99cc');
        pb.rect(x, 164, 14, 2, '#5e2946');
        pb.set(x + 4, 170, '#ffe366');
        pb.set(x + 9, 172, '#69e5ff');
      }
      // Gingerbread eaves over Wing 2 East Kitchen roof (cleanly aligned x: 626..654)
      for (let x = 628; x < 650; x += 11) {
        pb.ellipse(x + 5, 194, 6, 4, '#ffffff');
        pb.rect(x, 188, 11, 6, '#e68a5c');
        pb.rect(x, 186, 11, 2, '#6e321a');
      }

      // 2A. Wing 3 — Overhanging NE Cupcake-Dome Party Attic (x: 312..626, y: 38..168)!
      // Scalloped cupcake-icing roof dome crowning ONLY the NE wing!
      for (let x = 304; x < 634; x += 16) {
        pb.ellipse(x + 8, 38, 11, 7, '#ff85c0');
        pb.ellipse(x + 8, 36, 9, 5, '#ffb8dd');
        pb.ellipse(x + 8, 42, 8, 4, '#ffffff');
        pb.set(x + 5, 36, '#ffe366');
        pb.set(x + 11, 35, '#66e0ff');
      }
      // Attic side frames
      for (const sx of [304, 626]) {
        bevelBox(pb, sx, 38, 8, 134, '#ffa6d2', '#d96ca3', '#7a3056');
      }
      // Attic candy-striped pink & cream back wall (y: 44..94)
      fillStripedWall(pb, 312, 44, 626, 94, 14, '#ffdbe9', '#fff4f8');
      for (let x = 314; x < 622; x += 12) {
        pb.ellipse(x + 4, 48, 6, 4, '#ffffff');
        pb.rect(x, 44, 12, 4, '#fff7fb');
        pb.set(x + 3, 47, '#ff78bd');
        pb.set(x + 8, 46, '#5cd6ff');
      }
      drawWainscot(pb, 312, 74, 626, 94, {
        railHi: '#ffffff', railSh: '#d47ca6', hi: '#ffeef6', mid: '#ffd1e6', sh: '#e398bc', baseHi: '#8ce8de'
      });
      const scFrame = { hi: '#ffffff', mid: '#ff99cc', sh: '#c95d94', out: '#5e2946' };
      drawArchedWindow(pb, 382, 50, 15, 34, scFrame, 'bakery', windowRects, 98);
      drawArchedWindow(pb, 548, 50, 15, 34, scFrame, 'bakery', windowRects, 98);

      // Attic gingerbread-pine floorboards (y: 94..168)
      fillWoodPlanks(pb, 312, 94, 626, 168, {
        p1: '#e0ad77', p2: '#d49d66', p3: '#c78f58',
        hi: '#f0c492', sh: '#b07845', seam: '#8a572c', grain: '#bd834d', peg: '#70431f'
      }, 8, 31);
      // Cute painted wooden eavesdropping floor-hatch detail in SE attic corner!
      bevelBox(pb, 588, 146, 22, 14, '#f0c492', '#ba7e49', '#6e421f');
      pb.rect(591, 149, 16, 8, '#a66d3c');
      pb.rect(598, 152, 4, 2, '#ffd859'); // tiny brass ring

      // 2B. Wing 1 — Front-West Pastel Bakery Shop (x: 36..414, y: 174..456)!
      // Show-accurate Buttercream-Yellow walls topped with bright Pink Scalloped Frosting Frieze
      // and Dark Chocolate carved timber wainscoting!
      pb.rect(36, 174, 276, 50, '#fff0b8');
      fillStripedWall(pb, 36, 174, 312, 204, 16, '#fff2c2', '#ffe8a6');
      for (let x = 38; x < 310; x += 12) {
        pb.ellipse(x + 5, 180, 6, 4, '#ff7ec0');
        pb.rect(x, 174, 12, 5, '#ffa6d4');
        pb.set(x + 4, 177, '#ffffff');
      }
      drawWainscot(pb, 36, 204, 312, 224, {
        railHi: '#b07454', railSh: '#33170d', hi: '#784430', mid: '#5e3222', sh: '#3d1d12', baseHi: '#8c543c'
      });
      drawArchedWindow(pb, 114, 182, 15, 32, scFrame, 'bakery', windowRects, 230);
      drawArchedWindow(pb, 224, 182, 15, 32, scFrame, 'bakery', windowRects, 230);

      // Show-accurate Teal / Mint-Aqua Wood Plank Bakery Shop Floor (x: 36..414, y: 224..456)!
      fillWoodPlanks(pb, 36, 224, 414, 456, {
        p1: '#92e0d6', p2: '#80d4c9', p3: '#72c7bc',
        hi: '#b8f2eb', sh: '#5ca89f', seam: '#478780', grain: '#64b3a9', peg: '#386e68'
      }, 9, 41);
      // Strawberry-pink frosted border frame & show-accurate green spiral bakery floor rug!
      pb.rect(36, 224, 378, 4, '#ff9ec9');
      pb.rect(36, 452, 378, 4, '#ff9ec9');
      pb.rect(36, 224, 4, 232, '#ff9ec9');
      pb.rect(410, 224, 4, 232, '#ff9ec9');
      drawSpiralBakeryRug(pb, 204, 362, 58, 34);

      // 2C. Wing 2 — East Hot Baking Kitchen (x: 432..646, y: 196..432)!
      // Warm cream-and-gingerbread kitchen back wall (y: 196..244)
      pb.rect(432, 196, 214, 48, '#f7e4cf');
      for (let x = 432; x < 646; x += 24) {
        pb.rect(x, 196, 2, 48, '#deb895');
      }
      drawWainscot(pb, 432, 226, 646, 244, {
        railHi: '#fff3e0', railSh: '#a6623a', hi: '#e8a882', mid: '#cf8259', sh: '#944f2c'
      });
      // Kitchen brick-wall spice window on NE back wall!
      const kitFrame = { hi: '#ffe8cc', mid: '#d98a5b', sh: '#8c4c27', out: '#4a2310' };
      drawArchedWindow(pb, 458, 200, 12, 28, kitFrame, 'clear', windowRects, 250);
      drawArchedWindow(pb, 614, 200, 12, 28, kitFrame, 'clear', windowRects, 250);

      // Distinct Terracotta / Gingerbread Brick Tile Kitchen Floor (x: 432..646, y: 244..432)!
      fillTerracottaBrickFloor(pb, 432, 244, 646, 432, {
        b1: '#de8b62', b2: '#cf7b53', b3: '#c26f48',
        hi: '#f0ab86', sh: '#9e5130', grout: '#783c23', speck: '#b5613c'
      }, 61);
      // Warm gingerbread border trim around kitchen floor
      pb.rect(432, 244, 214, 3, '#a65732');
      pb.rect(432, 429, 214, 3, '#a65732');
      pb.rect(643, 244, 3, 188, '#a65732');

      // 2D. NE Party Attic Balustrade Divider (x: 312..626, y: 168..224, pink stairs at x=360!)
      drawBalustradeSpan(pb, 312, 414, 168, 224, 360, {
        railOut: '#471e35', railHi: '#fff5fa', railMid: '#ff85c0', railSh: '#bd4a84',
        balBg: '#4d233a', balHi: '#ffffff', balMid: '#b5f5ec', balSh: '#64c7bc',
        beamHi: '#fff7fb', beamMid: '#f5b5d4', beamSh: '#bd6c96',
        wallStyle: 'striped', wallA: '#fff2c2', wallB: '#ffe8a6',
        wainscot: { railHi: '#b07454', railSh: '#33170d', hi: '#784430', mid: '#5e3222', sh: '#3d1d12' },
        postHi: '#fff0f7', postMid: '#ff82bf', postSh: '#bd4a84', finial: '#ffe366',
        stairWellBg: '#6e3454'
      });
      // Right overhang balcony lip above the East Kitchen back wall (x: 414..626, y: 168..196)
      drawBalustradeSpan(pb, 414, 626, 168, 196, null, {
        railOut: '#471e35', railHi: '#fff5fa', railMid: '#ff85c0', railSh: '#bd4a84',
        balBg: '#4d233a', balHi: '#ffffff', balMid: '#b5f5ec', balSh: '#64c7bc',
        beamHi: '#fff7fb', beamMid: '#f5b5d4', beamSh: '#bd6c96',
        wallStyle: 'solid', wallA: '#f7e4cf',
        postHi: '#fff0f7', postMid: '#ff82bf', postSh: '#bd4a84', finial: '#ffe366'
      });

      // 2E. REAL INTERIOR GINGERBREAD PARTITION WALL (x: 414..432, y: 196..456)
      //     with RED-AND-WHITE SPIRAL CANDY-CANE STRUCTURAL COLUMNS framing the Kitchen Archway (y: 298..384)!
      for (const [py0, py1] of [[196, 298], [384, 456]]) {
        pb.rect(414, py0, 18, py1 - py0, '#5e3222');
        pb.rect(414, py0, 1, py1 - py0, '#33170d');
        pb.rect(431, py0, 1, py1 - py0, '#33170d');
        pb.rect(415, py0, 3, py1 - py0, '#8c543c');
        pb.rect(427, py0, 4, py1 - py0, '#3d1d12');
        for (let y = py0 + 6; y < py1 - 6; y += 14) {
          pb.rect(418, y, 8, 4, '#ff9ec9');
        }
      }
      // Threshold tile & iconic red-and-white spiral candy-cane columns flanking the archway!
      fillBakeryTile(pb, 412, 300, 434, 384, 10, '#ffeef6', '#c4f5ec', '#9ad4cb', '#ffffff', '#e8fffb');
      drawCandyCaneColumn(pb, 418, 260, 302, 10);
      drawCandyCaneColumn(pb, 418, 382, 424, 10);
      // Shop-corner structural candy-cane column accents on back wall!
      drawCandyCaneColumn(pb, 38, 178, 224, 9);
      drawCandyCaneColumn(pb, 298, 178, 224, 9);

      // 2F. Outer Cutaway Frame Shell & OFF-CENTER LEFT Bakery Door (x: 204, y: 456..478)!
      bevelBox(pb, 28, 174, 8, 296, '#ffa6d2', '#d96ca3', '#6e2a4f'); // Shop West outer wall
      bevelBox(pb, 646, 196, 8, 248, '#f0ab86', '#c46a45', '#6e321a'); // Kitchen East outer wall
      // Kitchen South cutaway wall (x: 432..654, y: 432..444)
      bevelBox(pb, 430, 432, 224, 12, '#f0ab86', '#c46a45', '#6e321a');
      // Shop South cutaway wall split around OFF-CENTER LEFT doorway x: 178..230!
      for (const [x0, x1] of [[28, 178], [230, 432]]) {
        pb.rect(x0, 456, x1 - x0, 18, '#d96ca3');
        pb.rect(x0, 456, x1 - x0, 2, '#ffa6d2');
        pb.rect(x0, 458, x1 - x0, 1, '#471e35');
        pb.rect(x0, 471, x1 - x0, 2, '#8f3b67');
        pb.rect(x0, 473, x1 - x0, 1, '#471e35');
      }
      drawDoorOpening(pb, 204, 456, 476, {
        frameOut: '#471e35', frameHi: '#ffa6d2', frameMid: '#d96ca3', frameSh: '#8f3b67',
        threshHi: '#ffffff', threshMid: '#ffd6ea', stepOut: '#f0dac0', finial: '#ffe366'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);

      // True Multiply (正片叠底) berry-rose interior wall depth shadows!
      paintMultiplyRect(ctx, 312, 94, 314, 5, 'rgba(148, 46, 102, 0.22)', 'rgba(148, 46, 102, 0.10)');
      paintMultiplyRect(ctx, 36, 224, 378, 6, 'rgba(148, 46, 102, 0.20)', 'rgba(148, 46, 102, 0.09)');
      paintMultiplyRect(ctx, 432, 244, 214, 6, 'rgba(128, 46, 28, 0.24)', 'rgba(128, 46, 28, 0.11)');
      // Soft partition wall drop shadow onto East Kitchen floor
      paintMultiplyRect(ctx, 432, 244, 6, 54, 'rgba(128, 46, 28, 0.18)');
      paintMultiplyRect(ctx, 432, 384, 6, 48, 'rgba(128, 46, 28, 0.18)');

    // -------------------------------------------------------------------------
    // 3. CAROUSEL BOUTIQUE (640x540)
    //    Grand Symmetrical Circular/Octagonal Couture Pavilion Rotunda +
    //    Compact Centered Raised Royal Vanity Gallery!
    // -------------------------------------------------------------------------
    } else if (id === 'carousel') {
      const RCX = 320, RCY = 356, RRX = 256, RRY = 138;
      pb.rect(0, 0, W, H, '#200f2e');

      // Subtle gilded carousel tent-finial crest crowning the upper Royal Pavilion Suite!
      for (let x = 160; x <= 480; x += 20) {
        pb.ellipse(x, 38, 12, 6, '#9c4084');
        pb.ellipse(x, 36, 10, 4, '#e072b8');
        pb.rect(x - 1, 32, 2, 4, '#ffd966');
      }
      // Crown spire peak at top center x=320!
      for (let i = 0; i < 18; i++) {
        pb.rect(320 - i, 18 + i, i * 2 + 1, 1, i % 4 < 2 ? '#e6b83e' : '#b84292');
      }
      pb.rect(318, 12, 5, 6, '#ffd966');
      pb.set(320, 10, '#78f0ff');

      // 3A. Outer Curved Royal Pavilion Rotunda Shell (x: 48..592, y: 178..516)!
      for (let y = 176; y <= 516; y++) {
        for (let x = 44; x <= 596; x++) {
          const dx = (x - RCX) / (RRX + 18);
          const dy = (y - (RCY - 6)) / (RRY + 20);
          const d = Math.hypot(dx, dy);
          if (d <= 1.0) {
            let col = '#6f429c';
            if (d > 0.965) col = '#2a0f38';
            else if (d > 0.92) col = '#4a236b';
            else if (d > 0.88) col = '#b38ad9';
            pb.set(x, y, col);
          }
        }
      }
      // Curved Lavender-and-White Harlequin Diamond Wallpaper along NW & NE Pavilion Rotunda Walls
      // (includes graceful stepped pearl-lavender shoulder walls framing the curved stained-glass windows!)
      const inCarouselWingWall = (x, y) => {
        if (inEllipse(x, y, RCX, RCY, RRX, RRY)) return false;
        if (inEllipse(x, y, RCX, RCY - 16, RRX + 4, RRY + 16)) return true;
        if (y >= 206 && y <= 268 && ((x >= 96 && x <= 168) || (x >= 472 && x <= 544))) {
          const sx = x < RCX ? 132 : 508;
          const dx = (x - sx) / 40, dy = (y - 252) / 48;
          return dx * dx + dy * dy <= 1.05;
        }
        return false;
      };
      for (let y = 198; y <= 270; y++) {
        for (let x = 88; x <= 552; x++) {
          if (x > 168 && x < 472) continue;
          const sx = x < RCX ? 132 : 508;
          const dx = (x - sx) / 46, dy = (y - 252) / 54;
          if (dx * dx + dy * dy <= 1.05 && !inEllipse(x, y, RCX, RCY, RRX, RRY)) {
            pb.set(x, y, dx * dx + dy * dy > 0.90 ? '#2a0f38' : '#7d50a8');
          }
        }
      }
      fillHarlequinWallpaper(pb, 56, 182, 584, 344, inCarouselWingWall);
      // Stained-glass pavilion windows + Rose/Plum velvet draped curtains nestled 100% inside the shoulder walls!
      const cbFrame = { hi: '#fff0a6', mid: '#deb03a', sh: '#946c19', out: '#3d1c4d' };
      drawArchedWindow(pb, 134, 218, 11, 26, cbFrame, 'stained', windowRects, 272);
      drawArchedWindow(pb, 506, 218, 11, 26, cbFrame, 'stained', windowRects, 272);
      drawDrapedCurtain(pb, 108, 220, 10, 28, -1);
      drawDrapedCurtain(pb, 522, 220, 10, 28, 1);

      // 3B. Main 1F Pale Lavender Polished Circular Showroom Floor with Curved Tonal & Gold Filigree Inlays!
      const inShowroom = (x, y) =>
        inEllipse(x, y, RCX, RCY, RRX, RRY) ||
        (x >= 290 && x <= 350 && y >= 472 && y <= 502) ||
        (x >= 394 && x <= 446 && y >= 216 && y <= 246);
      for (let y = 214; y < 502; y++) {
        for (let x = 60; x < 580; x++) {
          if (!inShowroom(x, y)) continue;
          const dx = (x - RCX) / RRX, dy = (y - RCY) / RRY;
          const r = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          const sector = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 16);
          const ringBand = Math.floor(r * 6);
          const even = ((sector + ringBand) & 1) === 0;
          let col = even ? '#f4ebff' : '#eadbfa';
          // Subtle polished marble diagonal sheen streaks
          if (((x + y * 2) % 37) === 0) col = '#ffffff';
          else if (((x - y + 600) % 43) === 0) col = '#dfccf5';
          pb.set(x, y, col);
        }
      }

      // Inlaid Circular/Elliptical Gilt Gold & Amethyst Filigree Medallion Borders!
      for (let deg = 0; deg < 360; deg += 0.5) {
        const a = (deg * Math.PI) / 180;
        const rings = [
          [0.98, '#916bc2'], [0.968, '#d482bd'], [0.955, '#f2ca52'], [0.945, '#fff0a6'],
          [0.74, '#d9c2f2'], [0.50, '#b894e0'], [0.485, '#f2ca52']
        ];
        for (let r = 0; r < rings.length; r++) {
          const rx = Math.round(RCX + Math.cos(a) * RRX * rings[r][0]);
          const ry = Math.round(RCY + Math.sin(a) * RRY * rings[r][0]);
          if (inShowroom(rx, ry)) pb.set(rx, ry, rings[r][1]);
        }
      }
      // Symmetrical gilded pavilion pilasters framing the rotunda cardinal arcs!
      for (const [px, py] of [[68, 344], [566, 344], [156, 232], [478, 232]]) {
        bevelBox(pb, px, py, 7, 16, '#fff3ad', '#deb038', '#855f16');
      }

      // 3C. Compact Centered Upper Royal Pavilion Suite (x: 168..472, y: 44..170)!
      for (const sx of [160, 472]) {
        bevelBox(pb, sx, 40, 8, 134, '#d1b3f0', '#7d50a8', '#3c1b59');
        pb.rect(sx + 2, 36, 4, 4, '#ffd966');
      }
      pb.rect(160, 38, 320, 6, '#e6b83e');
      pb.rect(160, 38, 320, 1, '#3b184a');
      pb.rect(161, 39, 318, 2, '#fff3ad');
      // Back Lavender-and-White Harlequin Diamond Wallpaper + Rose/Plum Draped Curtains!
      fillHarlequinWallpaper(pb, 168, 44, 472, 94);
      pb.rect(168, 44, 304, 4, '#ebd071');
      pb.rect(168, 48, 304, 1, '#a88128');
      drawWainscot(pb, 168, 76, 472, 94, {
        railHi: '#fff0a6', railSh: '#946e22', hi: '#ffc9e8', mid: '#f29bc9', sh: '#b5568d', baseHi: '#ffd966'
      });
      drawArchedWindow(pb, 228, 50, 14, 36, cbFrame, 'stained', windowRects, 98);
      drawArchedWindow(pb, 320, 48, 16, 38, cbFrame, 'stained', windowRects, 98);
      drawArchedWindow(pb, 412, 50, 14, 36, cbFrame, 'stained', windowRects, 98);
      drawDrapedCurtain(pb, 170, 48, 14, 44, -1);
      drawDrapedCurtain(pb, 456, 48, 14, 44, 1);

      // Upper Suite Plush Royal Amethyst Velvet Carpet with Gold Trim (x: 168..472, y: 94..170)!
      fillVelvetCarpet(pb, 168, 94, 472, 170, '#8a52b3', '#9962c2', '#6e3b94', '#f2ca52', '#522673');

      // 3D. Pink Criss-Cross Lattice Upper Gallery Balustrade & Wainscoting (x: 168..472, y: 170..226, East Stairs at x=420)!
      drawPinkLatticeBalustrade(pb, 168, 472, 170, 226, 420);

      // 3E. South Royal Gold-Trimmed Entrance Arch (x: 320, y: 492..514)!
      drawDoorOpening(pb, 320, 492, 514, {
        frameOut: '#2c1138', frameHi: '#fff0a6', frameMid: '#d9a838', frameSh: '#7a5612',
        threshHi: '#fff3ad', threshMid: '#e6b83e', stepOut: '#ebe2f5', finial: '#6ee6ff'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);

      // True Multiply (正片叠底) royal-violet depth shadows!
      paintMultiplyRect(ctx, 168, 94, 304, 5, 'rgba(74, 34, 138, 0.24)', 'rgba(74, 34, 138, 0.11)');
      paintMultiplyRect(ctx, 168, 224, 304, 6, 'rgba(74, 34, 138, 0.20)', 'rgba(74, 34, 138, 0.09)');
      paintMultiplyEllipseWallArc(ctx, RCX, RCY, RRX, RRY, 'rgba(74, 34, 138, 0.22)', 'rgba(74, 34, 138, 0.10)');

    // -------------------------------------------------------------------------
    // 4. SWEET APPLE ACRES FARMHOUSE (700x480)
    //    Wide Horizontal 3-Room Rustic Country Farmhouse Divided by Real Timber
    //    Partition Wall & Arched Country Doorway + Offset NW Gable Bedroom Wing!
    // -------------------------------------------------------------------------
    } else if (id === 'saa_farmhouse') {
      pb.rect(0, 0, W, H, '#27150d');
      const pinePal = {
        p1: '#dba569', p2: '#cf9659', p3: '#c2884c',
        hi: '#ebc088', sh: '#a36d37', seam: '#7a4b21', grain: '#b37a40', peg: '#593314'
      };
      const ajFrame = { hi: '#e0ad72', mid: '#a86f3d', sh: '#69401d', out: '#3d2110' };

      // Sloped red-barn shingle roof cap over the single-story East Kitchen Wing (x: 444..674, y: 148..166)!
      for (let x = 444; x < 674; x += 12) {
        bevelBox(pb, x, 152, 12, 12, '#e35d54', '#ba3932', '#751f1b');
      }
      pb.rect(444, 150, 230, 2, '#3d1512');
      pb.rect(444, 164, 230, 2, '#f0d6b4');

      // 4A. Room 3 — Offset NW Timber Gable Bedroom Wing (x: 56..436, y: 40..164)!
      // Heavy dark-walnut barn-gable cornice & corner posts
      bevelBox(pb, 48, 36, 396, 8, '#8a5836', '#54331d', '#2e190c');
      for (const sx of [48, 436]) {
        bevelBox(pb, sx, 40, 8, 128, '#8a5836', '#54331d', '#2e190c');
      }
      // Show-accurate Muted Sage-Green vertical wood-plank walls framed by thick dark walnut beams!
      fillSagePlankWall(pb, 56, 44, 436, 94);
      for (let x = 56; x <= 430; x += 62) {
        bevelBox(pb, x, 44, 8, 50, '#855534', '#54331d', '#301a0d');
      }
      drawWainscot(pb, 56, 76, 436, 94, {
        railHi: '#9e6b43', railSh: '#301a0d', hi: '#7d4f2e', mid: '#5e391f', sh: '#382010', baseHi: '#8a5836'
      });
      // Red & white gingham farmhouse windows on 2F!
      drawArchedWindow(pb, 134, 48, 16, 34, ajFrame, 'gingham', windowRects, 98);
      drawArchedWindow(pb, 246, 48, 15, 32, ajFrame, 'gingham', windowRects, 98);
      drawArchedWindow(pb, 358, 48, 16, 34, ajFrame, 'gingham', windowRects, 98);

      // NW Loft wide golden-oak floorboards (y: 94..164)
      fillWoodPlanks(pb, 56, 94, 436, 164, pinePal, 9, 43);
      // Heavy walnut divider beam inlaid on the loft floor separating AJ & Apple Bloom's bedroom nooks!
      pb.rect(244, 94, 6, 30, '#54331d');
      pb.rect(245, 94, 2, 30, '#8a5836');
      bevelBox(pb, 243, 122, 8, 5, '#b07b4c', '#6e4222', '#2e190c');

      // 4B. Room 1 — West Hearth Parlor (x: 34..294, y: 170..436)!
      // West eaves above parlor left protrusion (x: 26..56, y: 156..170)
      for (let x = 26; x < 56; x += 10) {
        bevelBox(pb, x, 158, 10, 12, '#e35d54', '#ba3932', '#751f1b');
      }
      // Parlor back wall x: 34..56 (sage-green plank + walnut trim)
      fillSagePlankWall(pb, 34, 170, 56, 220);
      drawWainscot(pb, 34, 202, 56, 220, {
        railHi: '#9e6b43', railSh: '#301a0d', hi: '#7d4f2e', mid: '#5e391f', sh: '#382010'
      });
      // Parlor floor (wide golden-oak planks, x: 34..294, y: 220..436)
      fillWoodPlanks(pb, 34, 220, 294, 436, pinePal, 10, 57);
      // Cozy brick hearth apron right in front of the NW fireplace (x: 74..138, y: 222..264)!
      fillTerracottaBrickFloor(pb, 74, 222, 138, 264, {
        b1: '#b8684b', b2: '#a85a40', b3: '#994e36',
        hi: '#cf8265', sh: '#703523', grout: '#57281a'
      }, 73);
      // Authentic rust-red & warm orange oval braided country hearth rug in the Parlor!
      drawBraidedHearthRug(pb, 168, 328, 52, 30);

      // 4C. Room 2 — East Country Kitchen & Harvest Dining Hall (x: 314..666, y: 166..436)!
      // Show-accurate Sage-Green plank kitchen wall with heavy dark walnut structural beams!
      fillSagePlankWall(pb, 314, 166, 666, 214);
      for (let x = 314; x < 666; x += 70) {
        bevelBox(pb, x, 166, 8, 48, '#855534', '#54331d', '#301a0d');
      }
      drawWainscot(pb, 314, 196, 666, 214, {
        railHi: '#9e6b43', railSh: '#301a0d', hi: '#7d4f2e', mid: '#5e391f', sh: '#382010'
      });
      drawArchedWindow(pb, 486, 170, 15, 32, ajFrame, 'gingham', windowRects, 222);
      drawArchedWindow(pb, 614, 170, 15, 32, ajFrame, 'gingham', windowRects, 222);

      // Distinct Stone-Tiled Kitchen Hearth Strip along North (x: 314..666, y: 214..274)!
      fillStoneStrip(pb, 314, 214, 666, 274, 89);
      pb.rect(314, 273, 352, 2, '#4a2a14');
      // Wide Golden-Oak Harvest Dining Hall Floor (x: 314..666, y: 275..436)!
      fillWoodPlanks(pb, 314, 275, 666, 436, pinePal, 10, 67);

      // 4D. Loft Balustrade Divider (x: 56..436, y: 164..220, oak stairs at x=244!)
      drawBalustradeSpan(pb, 56, 294, 164, 220, 244, {
        railOut: '#2b160c', railHi: '#c48f5a', railMid: '#8a562d', railSh: '#4d2c15',
        balBg: '#301a0e', balHi: '#ba8450', balMid: '#825029', balSh: '#472812',
        beamHi: '#9e693e', beamMid: '#5e381d', beamSh: '#331c0d',
        wallStyle: 'solid', wallA: '#879e7c',
        wainscot: { railHi: '#9e6b43', railSh: '#301a0d', hi: '#7d4f2e', mid: '#5e391f', sh: '#382010' },
        postHi: '#c48f5a', postMid: '#85522b', postSh: '#4a2a13', finial: '#e63e45',
        stairWellBg: '#3d2211'
      });
      // Vertical sage-plank seams on the 1F parlor back wall beneath loft
      for (let x = 66; x < 220; x += 10) {
        pb.rect(x, 181, 1, 21, '#687d5f');
      }
      // Heavy walnut structural beam posts on 1F Parlor wall
      bevelBox(pb, 56, 181, 7, 39, '#855534', '#54331d', '#301a0d');
      bevelBox(pb, 146, 181, 7, 39, '#855534', '#54331d', '#301a0d');
      // Right segment of loft balustrade overlooking Kitchen back wall (x: 294..436, y: 164..186)
      drawBalustradeSpan(pb, 294, 436, 164, 186, null, {
        railOut: '#2b160c', railHi: '#c48f5a', railMid: '#8a562d', railSh: '#4d2c15',
        balBg: '#301a0e', balHi: '#ba8450', balMid: '#825029', balSh: '#472812',
        beamHi: '#9e693e', beamMid: '#5e381d', beamSh: '#331c0d',
        wallStyle: 'solid', wallA: '#879e7c',
        postHi: '#c48f5a', postMid: '#85522b', postSh: '#4a2a13', finial: '#e63e45'
      });

      // 4E. REAL EXPOSED DARK-WALNUT TIMBER PARTITION WALL (x: 294..314, y: 186..442)
      //     with Heavy Beamed Country Archway (y: 300..388)!
      for (const [py0, py1] of [[186, 300], [388, 446]]) {
        pb.rect(294, py0, 20, py1 - py0, '#5e381e');
        pb.rect(294, py0, 1, py1 - py0, '#241208');
        pb.rect(313, py0, 1, py1 - py0, '#241208');
        pb.rect(295, py0, 3, py1 - py0, '#99643d');
        pb.rect(309, py0, 4, py1 - py0, '#3b200e');
        for (let y = py0 + 10; y < py1 - 8; y += 18) {
          pb.rect(299, y, 9, 3, '#7d4d2c');
          pb.set(300, y + 1, '#2b1508');
          pb.set(306, y + 1, '#2b1508');
        }
      }
      // Heavy walnut arched doorway threshold & timber jamb blocks (y: 300..388)
      fillWoodPlanks(pb, 294, 300, 314, 388, pinePal, 8, 79);
      for (const ay of [290, 388]) {
        bevelBox(pb, 291, ay, 26, 10, '#a66f42', '#61391e', '#2e180b');
        pb.rect(301, ay + 3, 6, 4, '#e63e45'); // red apple keystone accent!
      }

      // 4F. Outer Farmhouse Cutaway Frame & OFF-CENTER SOUTH-LEFT Porch Door (x: 168, y: 436..458)!
      bevelBox(pb, 26, 170, 8, 286, '#c4864f', '#8a5429', '#4a2912');
      bevelBox(pb, 666, 166, 8, 290, '#c4864f', '#8a5429', '#4a2912');
      for (const [x0, x1] of [[26, 142], [194, 674]]) {
        pb.rect(x0, 436, x1 - x0, 20, '#8a5429');
        pb.rect(x0, 436, x1 - x0, 2, '#c4864f');
        pb.rect(x0, 438, x1 - x0, 1, '#2b160c');
        pb.rect(x0, 453, x1 - x0, 2, '#522e14');
        pb.rect(x0, 455, x1 - x0, 1, '#2b160c');
      }
      drawDoorOpening(pb, 168, 436, 458, {
        frameOut: '#2b160c', frameHi: '#c4864f', frameMid: '#8a5429', frameSh: '#522e14',
        threshHi: '#f0d4a8', threshMid: '#c48f56', stepOut: '#d9be98', finial: '#e63e45'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);

      // True Multiply (正片叠底) warm chestnut wall depth shadows!
      paintMultiplyRect(ctx, 56, 94, 380, 5, 'rgba(112, 50, 20, 0.24)', 'rgba(112, 50, 20, 0.11)');
      paintMultiplyRect(ctx, 34, 220, 260, 6, 'rgba(112, 50, 20, 0.22)', 'rgba(112, 50, 20, 0.10)');
      paintMultiplyRect(ctx, 314, 214, 352, 6, 'rgba(104, 52, 24, 0.22)', 'rgba(104, 52, 24, 0.10)');
      paintMultiplyRect(ctx, 314, 214, 6, 86, 'rgba(104, 52, 24, 0.18)');
      paintMultiplyRect(ctx, 314, 388, 6, 48, 'rgba(104, 52, 24, 0.18)');

    // -------------------------------------------------------------------------
    // 5. FLUTTERSHY'S COTTAGE (680x500)
    //    Organic Hobbit-Style Curved Woodland Cottage + Living-Root & Ivy
    //    Archway into a Tall Sunlit East Critter Sanctuary Conservatory +
    //    Intimate NW Leafy Attic Loft!
    // -------------------------------------------------------------------------
    } else if (id === 'fluttershy_cottage') {
      const PCX = 214, PCY = 336, PRX = 168, PRY = 118;
      // Show-accurate pale blonde wide wood planks for Fluttershy's Tea Parlor & Leafy Loft!
      const cottageFloor = {
        p1: '#ead6ac', p2: '#e0c99b', p3: '#d6bd8d',
        hi: '#f7e9c8', sh: '#bfa575', seam: '#967c52', grain: '#ccb282', peg: '#785e3a'
      };
      const fsFrame = { hi: '#d4b27d', mid: '#967146', sh: '#5e4427', out: '#362615' };
      pb.rect(0, 0, W, H, '#1a281b');

      // 5A. Organic Hobbit mossy earth-mound & foliage silhouette around the cottage exterior!
      for (let deg = 0; deg < 360; deg += 18) {
        const a = (deg * Math.PI) / 180;
        const fx = Math.round(PCX + Math.cos(a) * (PRX + 20));
        const fy = Math.round(PCY + Math.sin(a) * (PRY + 18));
        if (fx < 395) drawOakFoliageCluster(pb, fx, fy, 18, 12, 200 + deg);
      }
      // Roof foliage crowning NW Leafy Attic & Sunlit East Conservatory!
      drawOakFoliageCluster(pb, 118, 34, 44, 16, 211);
      drawOakFoliageCluster(pb, 224, 30, 56, 16, 223);
      drawOakFoliageCluster(pb, 330, 36, 46, 16, 229);
      drawOakFoliageCluster(pb, 448, 118, 42, 16, 233);
      drawOakFoliageCluster(pb, 536, 114, 52, 16, 239);
      drawOakFoliageCluster(pb, 616, 120, 40, 16, 241);

      // 5B. Outer Curved Hobbit Cob Wall around West Parlor (wraps smoothly around NE stair vestibule too!)
      const inOuterCob = (x, y) => {
        const dx = (x - PCX) / (PRX + 16);
        const dy = (y - (PCY - 6)) / (PRY + 18);
        if (dx * dx + dy * dy <= 1.0) return true;
        if (x >= 280 && x <= 368 && y >= 200 && y <= 286) {
          const vdx = (x - 318) / 48, vdy = (y - 252) / 46;
          return vdx * vdx + vdy * vdy <= 1.0;
        }
        return false;
      };
      for (let y = 186; y <= 474; y++) {
        for (let x = 28; x <= 400; x++) {
          if (!inOuterCob(x, y)) continue;
          const dx = (x - PCX) / (PRX + 16);
          const dy = (y - (PCY - 6)) / (PRY + 18);
          const d = Math.hypot(dx, dy);
          let col = '#638f4b';
          if (d > 0.95 && x < 310) col = '#23331e';
          else if (d > 0.88) col = '#446b34';
          else if (d > 0.82) col = '#8fc468';
          if (!inOuterCob(x + 1, y) || !inOuterCob(x - 1, y) || !inOuterCob(x, y + 1) || !inOuterCob(x, y - 1)) {
            col = '#23331e';
          }
          pb.set(x, y, col);
        }
      }

      // Curved Buttercream Cob Inner Wall around West Parlor North arc!
      for (let y = 192; y <= 336; y++) {
        for (let x = 40; x <= 390; x++) {
          if (inEllipse(x, y, PCX, PCY - 14, PRX + 4, PRY + 14) && !inEllipse(x, y, PCX, PCY, PRX, PRY)) {
            const beam = ((x - 40) % 58 < 6);
            pb.set(x, y, beam ? '#855f39' : '#f5edd0');
          }
        }
      }
      // Buttercream interior wall framing east side of the NE stair vestibule!
      pb.rect(344, 218, 12, 54, '#f5edd0');
      bevelBox(pb, 354, 218, 6, 54, '#ad8356', '#7d5936', '#4f361f');

      // 5C. Room 1 — Rounded West Woodland Tea Parlor Floor (Mossy-Timber Floorboards)!
      const inParlor = (x, y) =>
        inEllipse(x, y, PCX, PCY, PRX, PRY) ||
        (x >= 186 && x <= 242 && y >= 434 && y <= 462) ||
        (x >= 290 && x <= 346 && y >= 164 && y <= 268) ||
        (x >= 354 && x <= 406 && y >= 288 && y <= 376);
      fillWoodPlanks(pb, 44, 198, 406, 464, cottageFloor, 9, 83, inParlor);
      // Soft mossy green threshold accents hugging the curved cob wall
      for (let deg = 0; deg < 360; deg += 24) {
        const a = (deg * Math.PI) / 180;
        const mx = Math.round(PCX + Math.cos(a) * (PRX - 4));
        const my = Math.round(PCY + Math.sin(a) * (PRY - 4));
        if (inParlor(mx, my)) pb.ellipse(mx, my, 4, 2, '#78b35b');
      }

      // 5D. Room 2 — Tall Sunlit East Critter Sanctuary Conservatory (x: 400..644, y: 126..434)!
      // Conservatory greenhouse-timber outer frame
      bevelBox(pb, 394, 120, 258, 8, '#9ed175', '#68994c', '#335225');
      bevelBox(pb, 644, 124, 8, 322, '#9ed175', '#68994c', '#335225');
      bevelBox(pb, 394, 434, 258, 12, '#9ed175', '#68994c', '#335225');
      // High sunlit buttercream conservatory north wall (y: 128..186) with 3 TALL arched woodland windows!
      pb.rect(400, 128, 244, 58, '#f7f1d7');
      for (let x = 400; x <= 640; x += 62) {
        bevelBox(pb, x, 128, 6, 58, '#ad8356', '#7d5936', '#4f361f');
      }
      drawWainscot(pb, 400, 170, 644, 186, {
        railHi: '#b0de85', railSh: '#446e38', hi: '#c9e0a6', mid: '#9bbd79', sh: '#688a50'
      });
      drawArchedWindow(pb, 452, 132, 16, 42, fsFrame, 'conservatory', windowRects, 194);
      drawArchedWindow(pb, 522, 132, 17, 44, fsFrame, 'conservatory', windowRects, 194);
      drawArchedWindow(pb, 592, 132, 16, 42, fsFrame, 'conservatory', windowRects, 194);
      // Trailing flowering ivy vines cascading between the tall conservatory windows!
      drawWallVine(pb, 418, 128, 38, 2.0, 5);
      drawWallVine(pb, 488, 128, 42, 2.2, 13);
      drawWallVine(pb, 558, 128, 40, 2.1, 21);
      drawWallVine(pb, 628, 128, 36, 1.8, 29);

      // Distinct Indoor-Outdoor Flagstone & Soft Woodland Moss-Grass Floor (x: 400..644, y: 186..434)!
      fillConservatoryMossFlagstone(pb, 400, 186, 644, 434, 131);

      // 5E. Living-Root & Blooming-Ivy Partition Wall & Archway (x: 382..402, y: 186..444, Arch y: 284..376)!
      for (const [py0, py1] of [[186, 284], [376, 444]]) {
        pb.rect(384, py0, 16, py1 - py0, '#785434');
        pb.rect(384, py0, 1, py1 - py0, '#2b1e12');
        pb.rect(399, py0, 1, py1 - py0, '#2b1e12');
        pb.rect(385, py0, 3, py1 - py0, '#b58859');
        pb.rect(396, py0, 3, py1 - py0, '#4f351e');
        drawWallVine(pb, 392, py0 + 2, Math.max(8, py1 - py0 - 6), 2.5, py0);
      }
      // Archway moss-stone threshold & twisted root archway jambs!
      fillWoodPlanks(pb, 380, 286, 404, 376, cottageFloor, 8, 97);
      for (const ay of [276, 376]) {
        bevelBox(pb, 380, ay, 24, 10, '#a6d97e', '#639649', '#345429');
        pb.rect(383, ay + 3, 18, 4, '#8c613b');
        pb.set(386, ay + 2, '#ffb3d6');
        pb.set(396, ay + 2, '#ffe86e');
      }

      // 5F. Room 3 — Intimate NW Leafy Attic Loft (x: 78..368, y: 44..164)!
      bevelBox(pb, 70, 40, 306, 6, '#9ed175', '#68994c', '#335225');
      for (const sx of [70, 368]) {
        bevelBox(pb, sx, 44, 8, 124, '#9ed175', '#639148', '#2e4a22');
      }
      pb.rect(78, 46, 290, 48, '#f7f0d4');
      for (let x = 78; x <= 362; x += 68) {
        bevelBox(pb, x, 46, 6, 48, '#ad8356', '#7d5936', '#4f361f');
      }
      drawWainscot(pb, 78, 74, 368, 94, {
        railHi: '#a6d97e', railSh: '#446e38', hi: '#c9e0a6', mid: '#9bbd79', sh: '#688a50'
      });
      drawArchedWindow(pb, 122, 50, 14, 34, fsFrame, 'oak', windowRects, 98);
      drawArchedWindow(pb, 326, 50, 14, 34, fsFrame, 'oak', windowRects, 98);
      drawWallVine(pb, 94, 46, 30, 2.0, 3);
      drawWallVine(pb, 182, 46, 28, 1.9, 9);
      drawWallVine(pb, 274, 46, 32, 2.1, 15);
      // Loft floor (pale blonde planks + cozy floor-level critter mouse-holes!)
      fillWoodPlanks(pb, 78, 94, 368, 164, cottageFloor, 9, 67);
      drawCritterMouseHole(pb, 206, 94);
      drawCritterMouseHole(pb, 344, 94);

      // Vine-twined Woodland Loft Balustrade (x: 78..368, y: 164..220, rustic stairs at x=318!)
      drawBalustradeSpan(pb, 78, 368, 164, 220, 318, {
        railOut: '#302315', railHi: '#cfb07e', railMid: '#967349', railSh: '#5c4427',
        balBg: '#2b3624', balHi: '#9ad66b', balMid: '#68a64e', balSh: '#3d6e34',
        beamHi: '#bda070', beamMid: '#856640', beamSh: '#4f3a22',
        wallStyle: 'solid', wallA: '#eddcb3',
        wainscot: { railHi: '#b0de85', railSh: '#49733b', hi: '#c9e0a6', mid: '#9bbd79', sh: '#688a50' },
        postHi: '#d4b583', postMid: '#967349', postSh: '#5c4427', finial: '#ffe66e',
        stairWellBg: '#3e4d33'
      });
      drawWallVine(pb, 110, 182, 24, 1.8, 31);
      drawWallVine(pb, 266, 182, 22, 1.7, 37);
      // Tiny arched floor-level critter mouse-holes along Parlor & Conservatory baseboards!
      drawCritterMouseHole(pb, 272, 220);
      drawCritterMouseHole(pb, 496, 186);
      drawCritterMouseHole(pb, 566, 186);

      // 5G. South-West Arched Mossy Cottage Front Doorway (x: 214, y: 454..474)!
      drawDoorOpening(pb, 214, 454, 474, {
        frameOut: '#24301e', frameHi: '#85b863', frameMid: '#558241', frameSh: '#345429',
        threshHi: '#ebd4a6', threshMid: '#b58d5b', stepOut: '#d6c69e', finial: '#ff96c8'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);

      // True Multiply (正片叠底) warm moss-umber depth shadows!
      paintMultiplyRect(ctx, 78, 94, 290, 5, 'rgba(72, 66, 26, 0.22)', 'rgba(72, 66, 26, 0.10)');
      paintMultiplyRect(ctx, 400, 186, 244, 6, 'rgba(56, 74, 30, 0.20)', 'rgba(56, 74, 30, 0.09)');
      paintMultiplyEllipseWallArc(ctx, PCX, PCY, PRX, PRY, 'rgba(78, 62, 26, 0.22)', 'rgba(78, 62, 26, 0.10)');
      paintMultiplyRect(ctx, 400, 186, 6, 98, 'rgba(56, 74, 30, 0.16)');
      paintMultiplyRect(ctx, 400, 376, 6, 58, 'rgba(56, 74, 30, 0.16)');

    // -------------------------------------------------------------------------
    // 6. CLOUDOMINIUM (720x520)
    //    Open-Air Floating Greek-Temple Cloud Archipelago — THREE Sculpted
    //    Cumulus Islands Floating in Live Animated Sky, Linked by a West Cloud
    //    Causeway & an Upward Shimmering Rainbow Sky-Bridge! (ZERO boxy walls!)
    // -------------------------------------------------------------------------
    } else if (id === 'cloudominium') {
      // ALL 4 SIDES TRANSPARENT — live panoramic animated sky renders underneath!
      const rbCols = ['#ff5c6c', '#ffa63b', '#ffe652', '#66e078', '#52c8ff', '#a878ff'];

      const fillCumulusDeck = (x0, y0, x1, y1, seed, maskFn) => {
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            if (maskFn && !maskFn(x, y)) continue;
            const cx = Math.floor(x / 20);
            const cy = Math.floor(y / 14);
            const lx = (x % 20) - 10;
            const ly = (y % 14) - 7;
            const d = Math.hypot(lx / 11, ly / 8);
            const h1 = hash2(cx, cy, seed);
            let col = '#f5fbff';
            if (d < 0.56) col = '#ffffff';
            else if (d > 0.90) col = h1 > 0.5 ? '#d4ebff' : '#e0f2ff';
            else col = h1 > 0.5 ? '#f2f9ff' : '#eaf5ff';
            pb.set(x, y, col);
          }
        }
      };

      // 6A. Shimmering Waterfall Ribbons pouring off the cloud rims into open sky below!
      const drawStaticWaterfall = (x0, y0, w, h) => {
        for (let y = y0; y < y0 + h; y++) {
          const fade = (y - y0) / h;
          if (fade > 0.85 && ((x0 + y) & 1)) continue;
          for (let dx = 0; dx < w; dx++) {
            const cIdx = Math.min(rbCols.length - 1, Math.floor((dx / w) * rbCols.length));
            pb.set(x0 + dx, y, rbCols[cIdx]);
          }
        }
        // Foamy cloud splash mist at top lip
        for (let dx = -2; dx <= w + 2; dx += 4) {
          pb.ellipse(x0 + dx, y0 + 1, 3, 2, '#ffffff');
        }
      };
      drawStaticWaterfall(236, 444, 18, 54);
      drawStaticWaterfall(484, 444, 18, 54);
      drawStaticWaterfall(94,  416, 14, 48);
      drawStaticWaterfall(606, 172, 16, 56);

      // 6B. ISLAND 2 — West Floating Athletic Training Terrace (cx: 102, cy: 346, rx: 66, ry: 74)!
      // Deep sculpted cumulus underside skirt
      for (let deg = 10; deg <= 170; deg += 16) {
        const a = (deg * Math.PI) / 180;
        drawCloudPuff(pb, Math.round(102 + Math.cos(a) * 64), Math.round(356 + Math.sin(a) * 72), 14, 10, '#9bc9f2', '#c8e4fc', '#e8f5ff');
      }
      drawCumulusEdgeRing(pb, 102, 346, 65, 73, 18, 13, 10, 301);
      // Show-accurate pale periwinkle/aqua polished concentric-ring cloud floor!
      fillPeriwinkleRingCloudDeck(pb, 102, 346, 64, 72, 34, 270, 170, 422, (x, y) => inEllipse(x, y, 102, 346, 64, 72));
      // Golden Greek-key inner ring on West Terrace
      for (let deg = 0; deg < 360; deg += 1.5) {
        const a = (deg * Math.PI) / 180;
        pb.set(Math.round(102 + Math.cos(a) * 58), Math.round(346 + Math.sin(a) * 66), '#ffe066');
        pb.set(Math.round(102 + Math.cos(a) * 56), Math.round(346 + Math.sin(a) * 64), '#d4a32c');
      }

      // 6C. Walkable Fluffy Cloud Causeway linking Island 2 <-> Island 1 (x: 152..202, y: 318..374)!
      for (let x = 152; x <= 202; x += 12) {
        drawCloudPuff(pb, x, 376, 11, 8, '#9bc9f2', '#c8e4fc', '#e8f5ff');
        drawCloudPuff(pb, x, 318, 10, 7, '#b8dcf7', '#e6f4ff', '#ffffff');
        drawCloudPuff(pb, x, 372, 10, 7, '#b8dcf7', '#e6f4ff', '#ffffff');
      }
      fillCumulusDeck(152, 320, 202, 372, 311);
      pb.rect(156, 323, 44, 2, '#ffe066');
      pb.rect(156, 367, 44, 2, '#d4a32c');

      // 6D. ISLAND 1 — Central Columned Cloud Atrium (cx: 368, cy: 346, rx: 186, ry: 118)!
      for (let deg = 10; deg <= 170; deg += 11) {
        const a = (deg * Math.PI) / 180;
        drawCloudPuff(pb, Math.round(368 + Math.cos(a) * 184), Math.round(358 + Math.sin(a) * 116), 16, 11, '#9bc9f2', '#c8e4fc', '#e8f5ff');
      }
      drawCumulusEdgeRing(pb, 368, 346, 185, 117, 10, 15, 11, 313);
      const inAtrium = (x, y) =>
        inEllipse(x, y, 368, 346, 184, 116) ||
        (x >= 340 && x <= 396 && y >= 440 && y <= 466);
      // Show-accurate pale periwinkle/aqua polished concentric-ring cloud floor!
      fillPeriwinkleRingCloudDeck(pb, 368, 346, 184, 116, 180, 226, 556, 468, inAtrium);

      // Golden Greek-key oval rim around Island 1 Atrium
      for (let deg = 0; deg < 360; deg += 0.6) {
        const a = (deg * Math.PI) / 180;
        const rx1 = Math.round(368 + Math.cos(a) * 176);
        const ry1 = Math.round(346 + Math.sin(a) * 109);
        const rx2 = Math.round(368 + Math.cos(a) * 173);
        const ry2 = Math.round(346 + Math.sin(a) * 106);
        if (inAtrium(rx1, ry1)) pb.set(rx1, ry1, '#ffe066');
        if (inAtrium(rx2, ry2)) pb.set(rx2, ry2, '#d4a32c');
      }

      // Inlaid Liquid-Rainbow Water Channels feeding the central fountain (368, 322) + foamy cloud endcaps!
      for (let x = 236; x <= 500; x++) {
        for (let dy = 0; dy < 6; dy++) {
          if (inAtrium(x, 324 + dy)) pb.set(x, 324 + dy, rbCols[dy]);
        }
      }
      for (let y = 272; y <= 392; y++) {
        for (let dx = 0; dx < 6; dx++) {
          if (inAtrium(365 + dx, y)) pb.set(365 + dx, y, rbCols[dx]);
        }
      }
      for (const [fx, fy] of [[236, 327], [500, 327], [368, 272], [368, 392]]) {
        pb.ellipse(fx, fy, 6, 4, '#d9efff');
        pb.ellipse(fx, fy - 1, 4, 2, '#ffffff');
      }

      // 6E. ISLAND 3 — North-East Floating Sky-Suite Bedroom Island (x: 366..672, y: 52..176)!
      for (let x = 374; x <= 664; x += 18) {
        drawCloudPuff(pb, x, 180, 14, 10, '#9bc9f2', '#c8e4fc', '#e8f5ff');
        drawCloudPuff(pb, x, 172, 13, 9, '#b8dcf7', '#e6f4ff', '#ffffff');
      }
      for (let y = 72; y <= 170; y += 16) {
        drawCloudPuff(pb, 368, y, 12, 11, '#b8dcf7', '#e6f4ff', '#ffffff');
        drawCloudPuff(pb, 670, y, 12, 11, '#b8dcf7', '#e6f4ff', '#ffffff');
      }
      // Sculpted Classical Greek Cloud Pediment Arch with TALL UNGLAZED ARCHED SKY OPENINGS
      // flanked by fluted neoclassical columns!
      for (let row = 0; row < 20; row++) {
        const half = Math.round(row * 3.1);
        pb.rect(526 - half, 20 + row, half * 2 + 1, 1, row < 3 ? '#ffe066' : '#f2f9ff');
        pb.set(526 - half, 20 + row, '#d4a32c');
        pb.set(526 + half, 20 + row, '#d4a32c');
      }
      bevelBox(pb, 376, 38, 286, 8, '#ffffff', '#e6f4ff', '#9ec6eb');
      pb.rect(378, 40, 282, 2, '#ffd954');
      pb.rect(378, 44, 282, 1, '#c9982a');
      // Sculpted cloud poster-arch backdrop in center behind Wonderbolts poster (x: 488..564, y: 46..76)
      bevelBox(pb, 488, 46, 76, 30, '#ffffff', '#eaf5ff', '#b2d7f7');
      pb.rect(490, 46, 72, 2, '#ffe066');
      // Fluted classical cloud colonnade piers framing TWO tall unglazed arched sky openings!
      for (const cx of [380, 476, 566, 652]) {
        bevelBox(pb, cx, 46, 10, 30, '#ffffff', '#e3f2ff', '#9ec6eb');
        pb.rect(cx + 3, 47, 1, 28, '#b8dcf7');
        pb.rect(cx + 6, 47, 1, 28, '#b8dcf7');
      }
      // Show-accurate BLACK WROUGHT-IRON SPIRAL-SCROLLWORK RAILINGS along the open sky arches & upper balcony lip!
      drawWroughtIronScrollRail(pb, 390, 476, 62);
      drawWroughtIronScrollRail(pb, 576, 652, 62);

      // Island 3 Pale Periwinkle / Aqua Polished Concentric-Ring Cloud Deck (x: 372..666, y: 74..172)
      fillPeriwinkleRingCloudDeck(pb, 520, 123, 146, 50, 372, 74, 666, 172);
      pb.rect(376, 77, 286, 2, '#ffe066');
      pb.rect(376, 167, 286, 2, '#d4a32c');
      pb.rect(376, 77, 2, 92, '#ffe066');
      pb.rect(660, 77, 2, 92, '#d4a32c');
      // Show-accurate black wrought-iron spiral-scrollwork balcony railing along Island 3's south cliff edge!
      drawWroughtIronScrollRail(pb, 374, 424, 166);
      drawWroughtIronScrollRail(pb, 494, 662, 166);

      // 6F. Walkable Shimmering Rainbow Sky-Bridge & Cloud Steps (x: 428..490, y: 162..258)
      //     crossing directly over open sky between Island 1 and Island 3!
      // Glowing 6-color rainbow bridge underside arch beams!
      for (let y = 166; y <= 254; y++) {
        for (let i = 0; i < rbCols.length; i++) {
          pb.set(428 + i, y, rbCols[i]);
          pb.set(490 - i, y, rbCols[i]);
        }
        // Translucent-look pearlescent rainbow step deck across x: 434..484
        const stepBand = (y - 166) % 9;
        for (let x = 434; x <= 484; x++) {
          let col = '#f5fbff';
          if (stepBand === 0) col = '#a8d0f5';
          else if (stepBand === 1) col = '#ffffff';
          else if (stepBand === 8) col = '#d4ebff';
          else if (x === 434 || x === 484) col = '#ffe066';
          pb.set(x, y, col);
        }
      }
      // Fluffy cumulus balusters flanking the Rainbow Sky-Bridge!
      for (let y = 172; y <= 246; y += 16) {
        drawCloudPuff(pb, 426, y, 7, 6, '#b8dcf7', '#e6f4ff', '#ffffff');
        drawCloudPuff(pb, 492, y, 7, 6, '#b8dcf7', '#e6f4ff', '#ffffff');
      }
      // Golden bridge gate posts at top & bottom of the Sky-Bridge
      for (const [px, py] of [[424, 162], [488, 162], [424, 244], [488, 244]]) {
        bevelBox(pb, px, py, 6, 12, '#fff5b3', '#e6b83e', '#997118');
        pb.rect(px + 1, py - 2, 4, 2, '#ffffff');
      }

      // 6G. South Golden Rainbow Arrival Arch & Exit Threshold (x: 368, y: 452..468)!
      const doorL = 342, doorR = 394;
      for (let i = 0; i < rbCols.length; i++) {
        pb.rect(doorL + 2, 452 + i * 2, doorR - doorL - 4, 2, rbCols[i]);
      }
      for (const jx of [doorL - 5, doorR]) {
        bevelBox(pb, jx, 446, 6, 20, '#fff5b3', '#e6b83e', '#997118');
        pb.rect(jx + 1, 444, 4, 2, '#ffffff');
      }

      ctx.drawImage(pb.toCanvas(), 0, 0);

      // True Multiply (正片叠底) crisp sky-cerulean depth shadows!
      paintMultiplyRect(ctx, 376, 76, 284, 5, 'rgba(48, 112, 204, 0.20)', 'rgba(48, 112, 204, 0.09)');
      paintMultiplyRect(ctx, 434, 168, 50, 4, 'rgba(48, 112, 204, 0.16)');
      paintMultiplyEllipseWallArc(ctx, 368, 346, 184, 116, 'rgba(48, 112, 204, 0.15)');
    }

    const baked = { canvas: c, windowRects };
    _backdropCache[id] = baked;
    return baked;
  }

  // ===========================================================================
  // 5. BESPOKE CANONICAL LAYOUTS FOR ALL 6 MANE 6 S1-S3 HOMES
  //    Each home has unique W x H, unique walkShapes (rects + ellipses),
  //    unique doorway position, unique multi-wing/multi-island zoning,
  //    0 overlapping colliders, 100% seat approachability & A* reachability!
  // ===========================================================================
  const ROOM_LAYOUTS = {
    // -------------------------------------------------------------------------
    // 1. GOLDEN OAK LIBRARY — Twilight Sparkle & Spike (640 x 520)
    //    Hollow Oak Rotunda + Curved NW Loft + Protruding East Sky Balcony
    // -------------------------------------------------------------------------
    golden_oak: {
      id: 'golden_oak',
      w: 640,
      h: 650,
      stairX: 136,
      spawn: { x: 276, y: 542 },
      exitZone: { x: 276, y: 584, r: 28 },
      walkShapes: [
        // 1F: Main Hollow Oak Rotunda
        { kind: 'ellipse', cx: 276, cy: 460, rx: 198, ry: 126 },
        // 1F: South Carved Oak Front Door Alcove
        { kind: 'rect', x0: 248, y0: 568, x1: 304, y1: 596 },
        // 1F -> 2F: West Inner Trunk Oak Stair Passage
        { kind: 'rect', x0: 108, y0: 286, x1: 164, y1: 386 },
        // 2F: Curved NW Bedroom Loft
        { kind: 'rect', x0: 90, y0: 224, x1: 388, y1: 294 },
        // 2F -> 3F: East Crown Rooftop Oak Stair Passage!
        { kind: 'rect', x0: 322, y0: 130, x1: 378, y1: 236 },
        // 3F: Open-Air Tree-Crown Stargazing Rooftop Terrace!
        { kind: 'rect', x0: 120, y0: 54, x1: 460, y1: 138 },
        // 1F -> East Balcony Archway
        { kind: 'rect', x0: 446, y0: 410, x1: 494, y1: 478 },
        // 1F: Protruding East Wooden Tree-Branch Reading Balcony
        { kind: 'rect', x0: 472, y0: 396, x1: 598, y1: 482 }
      ],
      minimapLinks: [
        { x: 114, y: 298, w: 44, h: 64 },
        { x: 328, y: 144, w: 44, h: 74 },
        { x: 468, y: 412, w: 22, h: 64 }
      ],
      resolveZone(x, y) {
        if (y <= 146) return { id: 'golden_oak_rooftop', icon: '🔭', name: '金橡树图书馆 · 三楼树顶观星天台' };
        if (x >= 322 && y < 224) return { id: 'golden_oak_stairs_3f', icon: '🪜', name: '金橡树图书馆 · 通往三楼天台木梯' };
        if (y <= 298) return { id: 'golden_oak_loft', icon: '🌙', name: '金橡树图书馆 · 二楼树冠阁楼卧室' };
        if (x >= 468) return { id: 'golden_oak_balcony', icon: '🌿', name: '金橡树图书馆 · 东侧树枝阅读露台' };
        if (x <= 172 && y < 364) return { id: 'golden_oak_stairs', icon: '🪜', name: '金橡树图书馆 · 一至二楼橡木阶梯' };
        return { id: 'golden_oak_rotunda', icon: '📚', name: '金橡树图书馆 · 一楼圆形树洞大厅' };
      },
      decals: [
        { key: 'stairs_wood_up', x: 136, y: 362 },
        { key: 'stairs_wood_up', x: 350, y: 214 },
        { key: 'rug_star_purple', x: 276, y: 464 },
        { key: 'lib_trapdoor', x: 136, y: 504 },
        { key: 'door_mat_exit', x: 276, y: 584 }
      ],
      props: [
        // 3F Open-Air Tree-Crown Stargazing Rooftop Terrace (望远镜 + 星光坐垫!)
        { key: 'lib_book_stack', x: 152, y: 82, label: '天台星图笔记堆' },
        { key: 'potted_fern', x: 146, y: 126 },
        { key: 'lib_star_cushion', x: 204, y: 106, label: '紫悦的星光观星坐垫' },
        { key: 'lib_star_cushion_pink', x: 248, y: 76, label: '粉紫星辰软坐垫' },
        { key: 'lib_star_cushion', x: 302, y: 118, label: '树顶观星软坐垫' },
        { key: 'lib_telescope', x: 408, y: 84, label: '三楼天台黄铜天文望远镜' },
        { key: 'lamp_floor_warm', x: 444, y: 126 },

        // 2F Curved NW Upper Loft Bedroom
        { key: 'lib_bookshelf_short', x: 116, y: 244, label: '二层魔咒书柜' },
        { key: 'lamp_floor_warm', x: 158, y: 244 },
        { key: 'lib_twilight_bed', x: 208, y: 254, label: '紫悦的星光四柱床' },
        { key: 'lib_spike_basket', x: 270, y: 256, label: '穗龙的宝石竹篮' },
        { key: 'pet_owlowiscious', x: 306, y: 248, label: '猫头鹰奥罗修斯' },

        // Main 1F Hollow Oak Rotunda — Curved Bark Perimeter Bookshelves
        { key: 'lamp_floor_warm', x: 184, y: 374 },
        { key: 'lib_bookshelf_tall', x: 228, y: 364, label: '皇家藏书高架' },
        { key: 'lib_bookshelf_tall', x: 294, y: 358, label: '和谐之元文献架' },
        { key: 'lib_bookshelf_tall', x: 360, y: 364, label: '历史古籍高架' },
        { key: 'lib_bookshelf_short', x: 432, y: 394, label: '东侧星象书柜' },
        { key: 'lib_bookshelf_short', x: 114, y: 444, label: '西侧橡木书柜' },

        // 1F Central Star Rug + Reading Island
        { key: 'lib_globe_table', x: 230, y: 464, label: '小马利亚星象地球仪桌' },
        { key: 'lib_podium', x: 330, y: 464, label: '和谐之元阅读讲台' },
        { key: 'lib_book_stack', x: 188, y: 528, label: '精装魔法书堆' },
        { key: 'lamp_floor_warm', x: 378, y: 540 },
        { key: 'potted_fern', x: 422, y: 516 },

        // Protruding East Open-Air Wooden Tree-Branch Reading Balcony
        { key: 'lib_book_stack', x: 514, y: 416, label: '露台阅读书堆' },
        { key: 'lib_star_cushion_pink', x: 554, y: 446, label: '露台软坐垫' },
        { key: 'potted_fern', x: 576, y: 474 }
      ],
      roomLights: [
        { x: 276, y: 458, r: 108, color: '255, 224, 158', strength: 0.74, flicker: false },
        { x: 232, y: 256, r: 92, color: '245, 206, 255', strength: 0.66, flicker: false },
        { x: 290, y: 98, r: 104, color: '204, 214, 255', strength: 0.62, flicker: false },
        { x: 548, y: 442, r: 74, color: '188, 226, 255', strength: 0.50, flicker: false }
      ],
      interactables: [
        {
          id: 'lib_podium', x: 330, y: 472, r: 44,
          label: '和谐之元讲台', icon: '📖',
          bubble: '翻开讲台上的《和谐之元》，还顺手衔起了一本魔法笔记！📖✨',
          fxKind: 'sparkle', fxColor: '#d08cff', pickupItem: 'book'
        },
        {
          id: 'lib_telescope', x: 408, y: 92, r: 48,
          label: '三楼天台天文望远镜', icon: '🔭',
          bubble: '登上三楼树顶天台，透过黄铜望远镜眺望小马谷星海，清风拂面美得令人屏息！✨🌌',
          fxKind: 'sparkle', fxColor: '#8ce8ff'
        },
        {
          id: 'lib_trapdoor', x: 136, y: 504, r: 40,
          label: '地下实验室活板门', icon: '🔬',
          bubble: '嘘！底下是紫悦研究「碧琪第六感」的秘密地下实验室！（S1E15）⚡',
          fxKind: 'sparkle', fxColor: '#69f0ae'
        },
        {
          id: 'pet_owlowiscious', x: 306, y: 252, r: 40,
          label: '奥罗修斯', icon: '🦉',
          bubble: 'Who? 🦉 奥罗修斯歪着脑袋眨了眨琥珀色的大眼睛！',
          fxKind: 'heart', fxColor: '#ffe082'
        },
        {
          id: 'lib_globe_table', x: 230, y: 472, r: 48,
          label: '小马利亚地球仪', icon: '🌍',
          bubble: '轻轻转动星象地球仪——坎特洛特、云中城和小马谷都标注得清清楚楚！🗺️',
          fxKind: 'sparkle', fxColor: '#ffd966'
        }
      ],
      residents: [
        { charId: 'twilight_sparkle', x: 366, y: 494, facingRight: false, homeZoneName: '金橡树图书馆 · 一楼圆形树洞大厅' },
        { charId: 'spike', x: 184, y: 486, facingRight: true, homeZoneName: '金橡树图书馆 · 一楼圆形树洞大厅' }
      ]
    },

    // -------------------------------------------------------------------------
    // 2. SUGARCUBE CORNER — Pinkie Pie (680 x 500)
    //    Asymmetrical 3-Wing Bakery: SW Shop + Partition Archway +
    //    East Terracotta Baking Kitchen + Overhanging NE Party Attic!
    // -------------------------------------------------------------------------
    sugarcube: {
      id: 'sugarcube',
      w: 680,
      h: 500,
      stairX: 360,
      spawn: { x: 204, y: 406 },
      exitZone: { x: 204, y: 448, r: 28 },
      walkShapes: [
        // Wing 1: Front-West Pastel Bakery Shop
        { kind: 'rect', x0: 42, y0: 228, x1: 408, y1: 452 },
        // Off-Center Left Front Bakery Arch Alcove
        { kind: 'rect', x0: 176, y0: 438, x1: 232, y1: 462 },
        // Frosted Candy-Striped Kitchen Partition Archway
        { kind: 'rect', x0: 398, y0: 304, x1: 446, y1: 378 },
        // Wing 2: East Hot Brick-Oven Baking Kitchen
        { kind: 'rect', x0: 436, y0: 248, x1: 640, y1: 428 },
        // Pinkie's Pink Staircase Passage (x=360, spans nav cols 348 & 372!)
        { kind: 'rect', x0: 332, y0: 156, x1: 388, y1: 238 },
        // Wing 3: Overhanging NE Cupcake-Dome Party Attic
        { kind: 'rect', x0: 318, y0: 98, x1: 620, y1: 164 }
      ],
      minimapLinks: [
        { x: 338, y: 168, w: 44, h: 56 },
        { x: 412, y: 300, w: 22, h: 84 }
      ],
      resolveZone(x, y) {
        if (y <= 170) return { id: 'sugarcube_attic', icon: '🎉', name: '方糖角落 · 东北杯子蛋糕派对阁楼' };
        if (y < 224) return { id: 'sugarcube_stairs', icon: '🪜', name: '方糖角落 · 糖霜旋转楼梯' };
        if (x >= 422) return { id: 'sugarcube_kitchen', icon: '🔥', name: '方糖角落 · 东翼砖炉烘焙厨房' };
        return { id: 'sugarcube_shop', icon: '🧁', name: '方糖角落 · 西翼甜品咖啡屋' };
      },
      decals: [
        { key: 'stairs_pink_up', x: 360, y: 228 },
        { key: 'rug_pastel_check', x: 468, y: 140 },
        { key: 'sc_kitchen_mat', x: 544, y: 306 },
        { key: 'sc_hanging_pots', x: 497, y: 210 },
        { key: 'door_mat_exit', x: 204, y: 448 }
      ],
      props: [
        // Wing 3 — Overhanging NE Pinkie Pie Party Attic
        { key: 'sc_balloon_cluster', x: 334, y: 120, label: '派对气球束' },
        { key: 'sc_pinkie_bed', x: 436, y: 126, label: '碧琪的粉嫩蓬蓬床' },
        { key: 'lamp_floor_warm', x: 486, y: 118 },
        { key: 'sc_party_cannon', x: 526, y: 132, label: '碧琪的派对大炮' },
        { key: 'pet_gummy', x: 584, y: 132, label: '泡澡的小鳄鱼嘎米' },
        { key: 'sc_balloon_cluster', x: 608, y: 114, label: '彩虹气球束' },

        // Wing 1 — Front-West Pastel Bakery Shop (Real Customer Counter Island + Staff Aisle!)
        { key: 'sc_balloon_cluster', x: 64, y: 254, label: '迎宾气球束' },
        { key: 'sc_display_case', x: 154, y: 292, label: '玻璃甜点展示柜' },
        { key: 'sc_register_counter', x: 234, y: 292, label: '糖果条纹收银台' },
        { key: 'potted_fern', x: 64, y: 432 },
        { key: 'potted_fern', x: 386, y: 432 },
        // 2 Cozy Café Tables + 4 Sittable Mint-Pink Café Chairs
        { key: 'sc_cafe_chair', x: 72, y: 370, label: '薄荷粉甜品椅' },
        { key: 'sc_cafe_table', x: 112, y: 368, label: '甜品咖啡圆桌' },
        { key: 'sc_cafe_chair', x: 152, y: 370, label: '薄荷粉甜品椅' },
        { key: 'sc_cafe_chair', x: 274, y: 374, label: '薄荷粉甜品椅' },
        { key: 'sc_cafe_table', x: 314, y: 372, label: '甜品咖啡圆桌' },
        { key: 'sc_cafe_chair', x: 354, y: 374, label: '薄荷粉甜品椅' },

        // Wing 2 — East Hot Brick-Oven Baking Kitchen (Richly Stocked Bakery Prep & Cooling Zone!)
        { key: 'sc_kitchen_shelf', x: 464, y: 274, label: '糖霜果酱原料柜' },
        { key: 'sc_oven_brick', x: 544, y: 272, label: '方糖砖砌烤炉' },
        { key: 'sc_cake_rack', x: 614, y: 274, label: '三层点心冷却架' },
        { key: 'sc_baking_table', x: 522, y: 356, label: '面粉烘焙操作台' },
        { key: 'sc_kitchen_stool', x: 522, y: 396, label: '烘焙厨房软垫高脚凳' },
        { key: 'sc_mixer_counter', x: 606, y: 354, label: '奶油搅拌与裱花台' },
        { key: 'sc_flour_sacks', x: 470, y: 414, label: '面粉与蔗糖麻袋堆' },
        { key: 'lamp_floor_warm', x: 572, y: 416 },
        { key: 'sc_balloon_cluster', x: 624, y: 414, label: '厨房庆典气球' }
      ],
      roomLights: [
        { x: 210, y: 334, r: 112, color: '255, 220, 236', strength: 0.74, flicker: false },
        { x: 544, y: 324, r: 96, color: '255, 198, 138', strength: 0.72, flicker: false },
        { x: 480, y: 128, r: 94, color: '255, 212, 234', strength: 0.68, flicker: false }
      ],
      interactables: [
        {
          id: 'sc_display_case', x: 154, y: 300, r: 52,
          label: '甜品展示柜', icon: '🧁',
          bubble: '哇呀！挑选了一块刚裱好奶油花的新鲜纸杯蛋糕！🧁💖',
          fxKind: 'sparkle', fxColor: '#ff8cc8', pickupItem: 'cupcake'
        },
        {
          id: 'sc_party_cannon', x: 526, y: 136, r: 46,
          label: '派对大炮', icon: '🎉',
          bubble: '砰——！！碧琪的派对大炮轰出了漫天彩纸、气球和惊喜！🎉✨',
          fxKind: 'confetti', fxColor: '#ff66b8'
        },
        {
          id: 'pet_gummy', x: 584, y: 136, r: 40,
          label: '小鳄鱼嘎米', icon: '🐊',
          bubble: '嘎米在粉色泡泡浴缸里呆萌地凝视着虚空……过了三秒轻轻眨了一下眼 🐊🫧',
          fxKind: 'heart', fxColor: '#7be8a8'
        },
        {
          id: 'sc_oven_brick', x: 544, y: 282, r: 48,
          label: '东翼砖砌大烤炉', icon: '🔥',
          bubble: '穿过糖果拱门走进后厨，砖烤炉里飘出香草、肉桂和草莓玛芬的甜蜜香气！🔥🧁',
          fxKind: 'sparkle', fxColor: '#ffad52'
        },
        {
          id: 'sc_cake_rack', x: 614, y: 282, r: 44,
          label: '三层点心冷却架', icon: '🍰',
          bubble: '架子上摆满刚出炉还在冒热气的纸杯蛋糕与草莓派，忍不住顺走一个！🍰✨',
          fxKind: 'sparkle', fxColor: '#ff96cc', pickupItem: 'cupcake'
        },
        {
          id: 'sc_mixer_counter', x: 606, y: 360, r: 46,
          label: '奶油搅拌台', icon: '🥣',
          bubble: '粉色搅拌机正嗡嗡打发着蓬松的香草奶油和彩色糖珠！🥣💖',
          fxKind: 'sparkle', fxColor: '#8ce8de'
        }
      ],
      residents: [
        { charId: 'pinkie_pie', x: 204, y: 326, facingRight: true, homeZoneName: '方糖角落 · 西翼甜品咖啡屋' }
      ]
    },

    // -------------------------------------------------------------------------
    // 3. CAROUSEL BOUTIQUE — Rarity (640 x 540)
    //    Grand Circular Marble Couture Pavilion Rotunda +
    //    Compact Centered Raised Royal Vanity Gallery!
    // -------------------------------------------------------------------------
    carousel: {
      id: 'carousel',
      w: 640,
      h: 540,
      stairX: 420,
      spawn: { x: 320, y: 444 },
      exitZone: { x: 320, y: 486, r: 28 },
      walkShapes: [
        // Main 1F Grand Circular Diamond Marble Showroom
        { kind: 'ellipse', cx: 320, cy: 356, rx: 248, ry: 132 },
        // South Royal Gold-Trimmed Entrance Arch Alcove
        { kind: 'rect', x0: 292, y0: 470, x1: 348, y1: 498 },
        // Ornate East-Side Violet-Gold Staircase (aligned dead-on nav col 420!)
        { kind: 'rect', x0: 392, y0: 158, x1: 448, y1: 246 },
        // Compact Centered Upper Royal Pavilion Suite
        { kind: 'rect', x0: 174, y0: 98, x1: 466, y1: 166 }
      ],
      minimapLinks: [
        { x: 398, y: 170, w: 44, h: 62 }
      ],
      resolveZone(x, y) {
        if (y <= 170) return { id: 'carousel_suite', icon: '👑', name: '旋转木马精品屋 · 皇家华盖贵宾套房' };
        if (y < 226) return { id: 'carousel_stairs', icon: '🪜', name: '旋转木马精品屋 · 鎏金丝绒旋梯' };
        return { id: 'carousel_showroom', icon: '💎', name: '旋转木马精品屋 · 圆形大理石高定沙龙' };
      },
      decals: [
        { key: 'stairs_violet_up', x: 420, y: 232 },
        { key: 'rug_velvet_royal', x: 320, y: 344 },
        { key: 'cb_fitting_dais', x: 320, y: 344 },
        { key: 'door_mat_exit', x: 320, y: 486 }
      ],
      props: [
        // Compact Centered Upper Royal Pavilion Suite
        { key: 'cb_rarity_bed', x: 222, y: 128, label: '珍奇的皇冠华盖床' },
        { key: 'cb_gem_vanity', x: 294, y: 120, label: '鎏金宝石梳妆台' },
        { key: 'cb_fabric_shelf', x: 354, y: 118, label: '二层丝绸与宝石柜' },
        { key: 'lamp_floor_warm', x: 452, y: 120 },

        // Main 1F Center Dramatic Focal Stage (Mirror + Symmetrical Mannequins!)
        { key: 'cb_triptych_mirror', x: 320, y: 266, label: '鎏金三面试衣镜' },
        { key: 'cb_mannequin_gala', x: 234, y: 294, label: '大奔腾舞会礼服人台' },
        { key: 'cb_mannequin_violet', x: 406, y: 294, label: '紫红丝绒披风礼服人台' },

        // Curved West Tailoring Atelier Arc
        { key: 'cb_fabric_shelf', x: 136, y: 316, label: '丝绸布匹与宝石柜' },
        { key: 'lamp_floor_warm', x: 92, y: 348 },
        { key: 'cb_sewing_desk', x: 138, y: 374, label: '鎏金裁缝工作台' },
        { key: 'potted_fern', x: 158, y: 426 },

        // Curved East Salon Arc (Fainting Couch & Opalescence!)
        { key: 'pet_opalescence', x: 526, y: 320, label: '丝绒软垫上的奥帕尔' },
        { key: 'lamp_floor_warm', x: 546, y: 360 },
        { key: 'cb_fainting_couch', x: 484, y: 368, label: '珍奇的戏剧性晕倒贵妃榻' },
        { key: 'potted_fern', x: 484, y: 424 }
      ],
      roomLights: [
        { x: 320, y: 340, r: 120, color: '235, 224, 255', strength: 0.80, flicker: false },
        { x: 320, y: 126, r: 94, color: '245, 212, 255', strength: 0.68, flicker: false }
      ],
      interactables: [
        {
          id: 'cb_fitting_dais', x: 320, y: 344, r: 46,
          label: '圆形丝绒试衣台', icon: '✨',
          bubble: 'Darling, simply fabulous! 站在圆形聚光试衣台中央，全场焦点非你莫属！✨💎',
          fxKind: 'sparkle', fxColor: '#78e6ff'
        },
        {
          id: 'cb_fainting_couch', x: 484, y: 372, r: 48,
          label: '贵妃晕倒榻', icon: '💎',
          bubble: '这是珍奇专属的戏剧性晕倒贵妃榻！每次灵感枯竭都离不开它～ 💎',
          fxKind: 'heart', fxColor: '#e085ff'
        },
        {
          id: 'cb_sewing_desk', x: 136, y: 372, r: 46,
          label: '裁缝工作台', icon: '🧵',
          bubble: '工作台上摆着大奔腾舞会礼服手稿、绸缎与晶莹蓝宝石！🧵✨',
          fxKind: 'sparkle', fxColor: '#ffd966'
        },
        {
          id: 'pet_opalescence', x: 526, y: 324, r: 40,
          label: '猫咪奥帕尔', icon: '🐱',
          bubble: '奥帕尔优雅地甩了甩蓬松白尾巴，傲娇地发出一声「喵呜～」 🐱🎀',
          fxKind: 'heart', fxColor: '#ff9ec8'
        }
      ],
      residents: [
        { charId: 'rarity', x: 256, y: 384, facingRight: true, homeZoneName: '旋转木马精品屋 · 圆形大理石高定沙龙' }
      ]
    },

    // -------------------------------------------------------------------------
    // 4. SWEET APPLE ACRES FARMHOUSE — Applejack, Big Mac & Apple Bloom (700 x 480)
    //    Wide Horizontal 3-Room Rustic Farmhouse + Real Timber Partition Wall
    //    & Arched Doorway + Offset NW Timber Gable Bedroom Wing!
    // -------------------------------------------------------------------------
    saa_farmhouse: {
      id: 'saa_farmhouse',
      w: 700,
      h: 480,
      stairX: 244,
      spawn: { x: 168, y: 384 },
      exitZone: { x: 168, y: 426, r: 28 },
      walkShapes: [
        // Room 1: West Hearth Parlor
        { kind: 'rect', x0: 40, y0: 224, x1: 288, y1: 432 },
        // Off-Center South-Left Front Porch Door Alcove
        { kind: 'rect', x0: 140, y0: 416, x1: 196, y1: 440 },
        // Wide Arched Country Doorway Through Real Timber Partition Wall
        { kind: 'rect', x0: 280, y0: 304, x1: 326, y1: 384 },
        // Room 2: East Country Kitchen & Harvest Dining Hall
        { kind: 'rect', x0: 318, y0: 218, x1: 660, y1: 432 },
        // Central Oak Staircase Passage (x=244, spans nav cols 228 & 252!)
        { kind: 'rect', x0: 214, y0: 156, x1: 274, y1: 234 },
        // Room 3: Offset NW Timber Gable Bedroom Wing (y1=164 gives clean nav grid row 156!)
        { kind: 'rect', x0: 62, y0: 96, x1: 430, y1: 164 }
      ],
      minimapLinks: [
        { x: 222, y: 164, w: 44, h: 58 },
        { x: 292, y: 300, w: 22, h: 88 }
      ],
      resolveZone(x, y) {
        if (y <= 166) return { id: 'saa_loft', icon: '🛏️', name: '甜苹果园农舍 · 西北木梁阁楼卧室' };
        if (y < 220 && x <= 294) return { id: 'saa_stairs', icon: '🪜', name: '甜苹果园农舍 · 农舍橡木楼梯' };
        if (x >= 304) return { id: 'saa_dining', icon: '🍎', name: '甜苹果园农舍 · 东翼乡村厨房与丰收餐桌' };
        return { id: 'saa_parlor', icon: '🔥', name: '甜苹果园农舍 · 西翼暖炉起居室' };
      },
      decals: [
        { key: 'stairs_wood_up', x: 244, y: 224 },
        { key: 'aj_family_portrait', x: 184, y: 218 },
        { key: 'rug_patchwork_apple', x: 492, y: 356 },
        { key: 'door_mat_exit', x: 168, y: 426 }
      ],
      props: [
        // Room 3 — Offset NW Timber Gable Bedroom Wing (AJ West Nook & Apple Bloom East Nook)
        { key: 'lamp_floor_warm', x: 78, y: 118 },
        { key: 'aj_quilt_bed', x: 134, y: 122, label: '苹果嘉儿的拼布被木床' },
        { key: 'aj_ab_bed', x: 358, y: 122, label: '苹果丽丽的蝴蝶结小床' },
        { key: 'potted_fern', x: 412, y: 118 },

        // Room 1 — West Hearth Parlor
        { key: 'fireplace_hearth', x: 106, y: 248, label: '农舍暖心石砌壁炉' },
        { key: 'pet_winona', x: 172, y: 282, label: '壁炉毯上的维诺娜' },
        { key: 'aj_rocking_chair', x: 96, y: 326, label: '史密斯婆婆的摇椅' },
        { key: 'aj_cider_barrels', x: 74, y: 398, label: '橡木苹果酒桶与苹果筐' },
        { key: 'potted_fern', x: 268, y: 412 },

        // Room 2 — East Country Kitchen (North Stone Strip)
        { key: 'aj_pantry_shelf', x: 376, y: 242, label: '甜苹果果酱储物柜' },
        { key: 'aj_kitchen_stove', x: 476, y: 244, label: '农舍铸铁柴火灶' },
        { key: 'aj_cider_barrels', x: 568, y: 248, label: '丰收苹果酒储备桶' },
        { key: 'potted_fern', x: 640, y: 244 },

        // Room 2 — Apple Family Harvest Dining Hall (Long Table + 5 Sittable Oak Chairs!)
        { key: 'aj_wood_chair', x: 462, y: 314, label: '乡村橡木餐椅' },
        { key: 'aj_wood_chair', x: 522, y: 314, label: '乡村橡木餐椅' },
        { key: 'aj_wood_chair', x: 416, y: 354, label: '乡村橡木餐椅' },
        { key: 'aj_dining_table', x: 492, y: 356, label: '苹果家族长木餐桌' },
        { key: 'aj_wood_chair', x: 568, y: 354, label: '乡村橡木餐椅' },
        { key: 'aj_wood_chair', x: 492, y: 392, label: '乡村橡木餐椅' },
        { key: 'lamp_floor_warm', x: 640, y: 410 }
      ],
      roomLights: [
        { x: 146, y: 300, r: 102, color: '255, 208, 136', strength: 0.76, flicker: false },
        { x: 492, y: 334, r: 112, color: '255, 220, 156', strength: 0.72, flicker: false },
        { x: 246, y: 124, r: 92, color: '255, 214, 148', strength: 0.65, flicker: false }
      ],
      interactables: [
        {
          id: 'aj_dining_table', x: 492, y: 362, r: 60,
          label: '苹果家族丰收餐桌', icon: '🍎',
          bubble: '刚出炉的苹果派和苹果酒！顺手叼起一颗最甜的红苹果！🍎🥧',
          fxKind: 'sparkle', fxColor: '#ff6b57', pickupItem: 'apple'
        },
        {
          id: 'fireplace_hearth', x: 106, y: 256, r: 48,
          label: '石砌暖心壁炉', icon: '🔥',
          bubble: '壁炉里的苹果木柴噼啪燃烧，整间农舍都暖洋洋的！🔥',
          fxKind: 'sparkle', fxColor: '#ffaa44'
        },
        {
          id: 'aj_family_portrait', x: 184, y: 236, r: 44,
          label: '苹果家族全家福', icon: '🖼️',
          bubble: '相框里珍藏着苹果家族的温暖笑容——团结与诚实永远是咱家的骄傲！🍎',
          fxKind: 'heart', fxColor: '#ffd966'
        },
        {
          id: 'pet_winona', x: 172, y: 286, r: 40,
          label: '牧羊犬维诺娜', icon: '🐾',
          bubble: '汪汪！维诺娜开心地摇起了尾巴 🐾',
          fxKind: 'heart', fxColor: '#ff9659'
        }
      ],
      residents: [
        { charId: 'applejack', x: 376, y: 326, facingRight: true, homeZoneName: '甜苹果园农舍 · 东翼乡村厨房与丰收餐桌' },
        { charId: 'big_mcintosh', x: 228, y: 338, facingRight: false, homeZoneName: '甜苹果园农舍 · 西翼暖炉起居室' },
        { charId: 'apple_bloom', x: 304, y: 146, facingRight: true, homeZoneName: '甜苹果园农舍 · 西北木梁阁楼卧室' }
      ]
    },

    // -------------------------------------------------------------------------
    // 5. FLUTTERSHY'S COTTAGE — Fluttershy & Angel Bunny (680 x 500)
    //    Rounded Hobbit Woodland Parlor + Living-Root Archway +
    //    Tall Sunlit East Critter Sanctuary Conservatory + Intimate NW Loft!
    // -------------------------------------------------------------------------
    fluttershy_cottage: {
      id: 'fluttershy_cottage',
      w: 680,
      h: 500,
      stairX: 318,
      spawn: { x: 214, y: 404 },
      exitZone: { x: 214, y: 446, r: 28 },
      walkShapes: [
        // Room 1: Rounded West Woodland Hearth & Chamomile Tea Parlor
        { kind: 'ellipse', cx: 214, cy: 336, rx: 164, ry: 114 },
        // South-West Arched Mossy Doorway Alcove
        { kind: 'rect', x0: 186, y0: 434, x1: 242, y1: 460 },
        // Living-Root & Blooming-Ivy Archway into Conservatory
        { kind: 'rect', x0: 356, y0: 292, x1: 422, y1: 372 },
        // Room 2: Tall Sunlit East Critter Sanctuary Conservatory
        { kind: 'rect', x0: 406, y0: 192, x1: 638, y1: 428 },
        // Rustic Wooden Staircase Passage (x=318, spans nav cols 300 & 324!)
        { kind: 'rect', x0: 290, y0: 156, x1: 346, y1: 274 },
        // Room 3: Intimate NW Leafy Attic Loft (y1=164 gives clean nav grid row 156!)
        { kind: 'rect', x0: 84, y0: 96, x1: 362, y1: 164 }
      ],
      minimapLinks: [
        { x: 296, y: 164, w: 44, h: 66 },
        { x: 382, y: 286, w: 22, h: 88 }
      ],
      resolveZone(x, y) {
        if (y <= 166) return { id: 'fluttershy_loft', icon: '🍃', name: '柔柔的林边小屋 · 西北绿叶树冠阁楼' };
        if (x <= 368 && y < 228) return { id: 'fluttershy_stairs', icon: '🪜', name: '柔柔的林边小屋 · 藤蔓橡木阶梯' };
        if (x >= 394) return { id: 'fluttershy_conservatory', icon: '🦋', name: '柔柔的林边小屋 · 阳光小动物花房庇护所' };
        return { id: 'fluttershy_parlor', icon: '🌼', name: '柔柔的林边小屋 · 弧形暖炉洋甘菊茶室' };
      },
      decals: [
        { key: 'stairs_wood_up', x: 318, y: 228 },
        { key: 'fs_window_planter', x: 204, y: 92 },
        { key: 'fs_window_planter', x: 234, y: 224 },
        { key: 'rug_floral_meadow', x: 204, y: 336 },
        { key: 'door_mat_exit', x: 214, y: 446 }
      ],
      props: [
        // Room 3 — Intimate NW Leafy Attic Loft
        { key: 'lamp_floor_warm', x: 102, y: 120 },
        { key: 'fs_leaf_bed', x: 162, y: 122, label: '柔柔的绿叶树冠床' },
        { key: 'fs_flower_shelf', x: 266, y: 118, label: '二层鲜花与草药架' },
        { key: 'potted_fern', x: 348, y: 120 },

        // Room 1 — Rounded West Woodland Hearth & Chamomile Tea Parlor
        { key: 'fireplace_hearth', x: 154, y: 256, label: '林边小屋石壁炉' },
        { key: 'fs_floral_armchair', x: 130, y: 342, label: '鹅黄碎花扶手椅' },
        { key: 'fs_tea_table', x: 204, y: 338, label: '洋甘菊花茶小圆桌' },
        { key: 'fs_floral_armchair', x: 278, y: 342, label: '鹅黄碎花扶手椅' },
        { key: 'potted_fern', x: 96, y: 386 },
        { key: 'lamp_floor_warm', x: 320, y: 396 },

        // Room 2 — Tall Sunlit East Critter Sanctuary Conservatory
        { key: 'fs_flower_shelf', x: 454, y: 222, label: '花藤茶具与草药架' },
        { key: 'potted_fern', x: 534, y: 214 },
        { key: 'fs_birdhouse_stand', x: 598, y: 234, label: '室内鸟屋树与鸣禽' },
        { key: 'pet_angel', x: 462, y: 304, label: '胡萝卜软垫上的天使兔' },
        { key: 'fs_critter_nook', x: 562, y: 312, label: '森林小动物午睡窝' },
        { key: 'potted_fern', x: 436, y: 404 },
        { key: 'lamp_floor_warm', x: 508, y: 408 },
        { key: 'fs_honey_corner', x: 586, y: 394, label: '大熊哈利的蜂蜜软垫角' }
      ],
      roomLights: [
        { x: 204, y: 332, r: 102, color: '255, 234, 172', strength: 0.74, flicker: false },
        { x: 522, y: 298, r: 112, color: '238, 252, 186', strength: 0.70, flicker: false },
        { x: 214, y: 124, r: 88, color: '245, 242, 184', strength: 0.64, flicker: false }
      ],
      interactables: [
        {
          id: 'fs_tea_table', x: 204, y: 344, r: 46,
          label: '洋甘菊茶桌', icon: '🌼',
          bubble: '品了一口清香的洋甘菊花茶，还收到了一束鲜嫩小花！🌼🍵',
          fxKind: 'sparkle', fxColor: '#ffe878', pickupItem: 'flower'
        },
        {
          id: 'pet_angel', x: 462, y: 308, r: 42,
          label: '天使兔', icon: '🥕',
          bubble: '天使兔在阳光花房里双臂抱胸，示意要最脆的胡萝卜 🥕',
          fxKind: 'heart', fxColor: '#ffb3d6'
        },
        {
          id: 'fs_birdhouse_stand', x: 598, y: 242, r: 48,
          label: '花房室内鸟屋树', icon: '🐦',
          bubble: '阳光照进高窗，枝头上的小鸟们合唱起了轻柔动听的森林晨曲！🐦🎶✨',
          fxKind: 'sparkle', fxColor: '#80e5ff'
        },
        {
          id: 'fs_honey_corner', x: 586, y: 396, r: 46,
          label: '蜂蜜罐与软草垫', icon: '🍯',
          bubble: '留给大熊哈利的蜂蜜罐和软草垫 🍯',
          fxKind: 'heart', fxColor: '#ffc94d'
        }
      ],
      residents: [
        { charId: 'fluttershy', x: 498, y: 356, facingRight: false, homeZoneName: '柔柔的林边小屋 · 阳光小动物花房庇护所' }
      ]
    },

    // -------------------------------------------------------------------------
    // 6. CLOUDOMINIUM — Rainbow Dash & Tank (720 x 520)
    //    Open-Air Floating Greek-Temple Cloud Archipelago — THREE Sculpted
    //    Cumulus Islands in Live Sky, Linked by West Cloud Causeway &
    //    Shimmering Upward Rainbow Sky-Bridge!
    // -------------------------------------------------------------------------
    cloudominium: {
      id: 'cloudominium',
      w: 720,
      h: 520,
      stairX: 459,
      spawn: { x: 368, y: 408 },
      exitZone: { x: 368, y: 450, r: 28 },
      walkShapes: [
        // Island 1: Central Columned Cloud Atrium
        { kind: 'ellipse', cx: 368, cy: 346, rx: 178, ry: 110 },
        // South Golden Rainbow Arrival Arch Alcove
        { kind: 'rect', x0: 340, y0: 436, x1: 396, y1: 462 },
        // West Sculpted Cloud Causeway (links Island 1 <-> Island 2 over open sky!)
        { kind: 'rect', x0: 150, y0: 320, x1: 204, y1: 372 },
        // Island 2: West Floating Athletic Training Terrace
        { kind: 'ellipse', cx: 102, cy: 346, rx: 60, ry: 66 },
        // Shimmering Rainbow Sky-Bridge (links Island 1 <-> Island 3 over open sky; encloses nav cols 444 & 468!)
        { kind: 'rect', x0: 426, y0: 156, x1: 492, y1: 274 },
        // Island 3: North-East Floating Sky-Suite Bedroom Island
        { kind: 'rect', x0: 378, y0: 82, x1: 660, y1: 166 }
      ],
      minimapLinks: [
        { x: 154, y: 320, w: 46, h: 52 },
        { x: 432, y: 166, w: 54, h: 86 }
      ],
      resolveZone(x, y) {
        if (y <= 174) return { id: 'cloudominium_suite', icon: '⚡', name: '云中豪宅 · 东北浮空闪电飞马云端套房' };
        if (y < 248 && x >= 418 && x <= 502) return { id: 'cloudominium_bridge', icon: '🌈', name: '云中豪宅 · 流光彩虹天桥' };
        if (x <= 186) return { id: 'cloudominium_terrace', icon: '💨', name: '云中豪宅 · 西侧浮空云端训练台' };
        return { id: 'cloudominium_atrium', icon: '☁️', name: '云中豪宅 · 中央彩虹瀑布云柱中庭' };
      },
      decals: [
        { key: 'stairs_cloud_up', x: 459, y: 238 },
        { key: 'rd_wonderbolts_poster', x: 526, y: 74 },
        { key: 'rug_cloud_rainbow', x: 368, y: 364 },
        { key: 'door_mat_exit', x: 368, y: 450 }
      ],
      props: [
        // Island 3 — North-East Floating Sky-Suite Bedroom Island
        { key: 'rd_cloud_column', x: 392, y: 108, label: '云中城爱奥尼云柱' },
        { key: 'rd_cloud_bed', x: 456, y: 118, label: '云宝的闪电飞马云床' },
        { key: 'lamp_floor_warm', x: 526, y: 122 },
        { key: 'rd_daring_do_shelf', x: 586, y: 110, label: '《无畏天马》秘密书架' },
        { key: 'rd_cloud_column', x: 644, y: 108, label: '云中城爱奥尼云柱' },

        // Island 2 — West Floating Athletic Training Terrace
        { key: 'rd_cloud_column', x: 74, y: 304, label: '西侧飞跃云柱' },
        { key: 'rd_weather_bag', x: 106, y: 342, label: '云朵沙袋与飞行护目镜架' },
        { key: 'lamp_floor_warm', x: 74, y: 386 },

        // Island 1 — Central Columned Cloud Atrium (4 Neoclassical Ionic Columns + Centerpiece Fountain!)
        { key: 'rd_cloud_column', x: 248, y: 290, label: '云中城爱奥尼云柱' },
        { key: 'lamp_floor_warm', x: 296, y: 266 },
        { key: 'rd_trophy_shelf', x: 356, y: 262, label: '最佳年轻飞手奖杯架' },
        { key: 'rd_cloud_column', x: 506, y: 292, label: '云中城爱奥尼云柱' },
        { key: 'rd_rainbow_fountain', x: 368, y: 322, label: '流光彩虹瀑布喷泉' },
        { key: 'pet_tank', x: 280, y: 368, label: '戴螺旋桨帽的小龟坦克' },
        { key: 'rd_cloud_lounger', x: 444, y: 356, label: '蓬松云朵躺椅沙发' },
        { key: 'rd_cloud_column', x: 238, y: 406, label: '云中城爱奥尼云柱' },
        { key: 'rd_cloud_column', x: 502, y: 404, label: '云中城爱奥尼云柱' }
      ],
      roomLights: [
        { x: 368, y: 322, r: 124, color: '140, 232, 255', strength: 0.80, flicker: false },
        { x: 520, y: 120, r: 102, color: '255, 240, 178', strength: 0.72, flicker: false },
        { x: 102, y: 346, r: 76, color: '164, 236, 255', strength: 0.62, flicker: false }
      ],
      interactables: [
        {
          id: 'rd_daring_do_shelf', x: 586, y: 122, r: 46,
          label: '《无畏天马》书架', icon: '📖',
          bubble: '嘘！全套《无畏天马》初版小说，别告诉大家我是书虫！📖⚡',
          fxKind: 'sparkle', fxColor: '#ffe066', pickupItem: 'book'
        },
        {
          id: 'rd_wonderbolts_poster', x: 526, y: 98, r: 48,
          label: '闪电飞马海报', icon: '⚡',
          bubble: '总有一天我一定会加入闪电飞马！⚡',
          fxKind: 'sparkle', fxColor: '#5ce1ff'
        },
        {
          id: 'rd_rainbow_fountain', x: 368, y: 328, r: 58,
          label: '彩虹瀑布喷泉', icon: '🌈',
          bubble: '彩虹瀑布折射出耀眼七彩光晕，整个浮空宫殿瞬间酷了百分之二十！🌈✨',
          fxKind: 'sparkle', fxColor: '#69f0ff'
        },
        {
          id: 'rd_weather_bag', x: 106, y: 346, r: 44,
          label: '浮空训练沙袋', icon: '💨',
          bubble: '站在西侧浮空训练台出拳热身，随时准备俯冲音爆！💨⚡',
          fxKind: 'sparkle', fxColor: '#6be3ff'
        },
        {
          id: 'pet_tank', x: 280, y: 370, r: 40,
          label: '陆龟坦克', icon: '🐢',
          bubble: '坦克戴着螺旋桨小帽慢悠悠地飘了过来 🐢✨',
          fxKind: 'heart', fxColor: '#7be888'
        }
      ],
      residents: [
        { charId: 'rainbow_dash', x: 324, y: 390, facingRight: true, homeZoneName: '云中豪宅 · 中央彩虹瀑布云柱中庭' }
      ]
    }
  };

  // ===========================================================================
  // 6. INTERIOR WORLD CLASS (100% Compatible with PonyvilleWorld / View / Actors)
  // ===========================================================================
  class InteriorWorld {
    constructor(id) {
      const resolvedId = INTERIOR_META[id] ? id : 'golden_oak';
      const layout = ROOM_LAYOUTS[resolvedId];
      this.isInterior = true;
      this.id = resolvedId;
      this.meta = getInteriorMeta(resolvedId);
      this.w = layout.w;
      this.h = layout.h;
      this.season = 'summer';
      this.winter = false;
      this.allowFly = !!this.meta.allowFly;
      this.cloudWalkSpell = !!this.meta.cloudWalkSpell;
      this.ambientDim = this.meta.ambientDim !== undefined ? this.meta.ambientDim : 0.46;

      this._layout = layout;
      this.stairX = layout.stairX;
      this.spawn = { x: layout.spawn.x, y: layout.spawn.y };
      this.exitZone = { x: layout.exitZone.x, y: layout.exitZone.y, r: layout.exitZone.r || 28 };
      this.interiorPortals = (layout.interiorPortals || []).map(p => Object.assign({ r: 30 }, p));

      // Flexible non-rectangular walkability (supports union of rects AND ellipses!)
      this.walkShapes = layout.walkShapes.map(s => Object.assign({}, s));
      this.waterZones = (layout.waterZones || []).map(z => Object.assign({}, z));

      this.props = [];
      this.decals = [];
      this.skyProps = [];
      this.signposts = [];
      this.campfires = [];
      this.bridges = [];
      this.piers = [];
      this.landmarks = [];
      this.colliders = [];
      this.seats = [];
      this.lights = [];
      this.interactables = [];
      this.residents = [];
      this.minimapCanvas = null;

      this._backdrop = bakeRoomBackdrop(layout);
      this._populate();
      this._bakeMinimap();
    }

    getSprite(key) {
      const lib = getInteriorSpritesLib();
      return lib && lib.get ? lib.get(key) : null;
    }

    setSeason(s) {
      const norm = (s === true || s === 'winter') ? 'winter'
        : (s === 'spring' ? 'spring' : ((s === 'autumn' || s === 'fall') ? 'autumn' : 'summer'));
      this.season = norm;
      this.winter = (norm === 'winter');
    }

    _findWaterZone(x, y) {
      const zones = this.waterZones;
      if (!zones || !zones.length) return null;
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        if (z.kind === 'ellipse') {
          const dx = (x - z.cx) / Math.max(1, z.rx);
          const dy = (y - z.cy) / Math.max(1, z.ry);
          if (dx * dx + dy * dy <= 1.0) return z;
        } else if (z.kind === 'roundRect') {
          if (x < z.x0 || x > z.x1 || y < z.y0 || y > z.y1) continue;
          const r = z.r || 12;
          const ix = x < z.x0 + r ? z.x0 + r - x : (x > z.x1 - r ? x - (z.x1 - r) : 0);
          const iy = y < z.y0 + r ? z.y0 + r - y : (y > z.y1 - r ? y - (z.y1 - r) : 0);
          if (ix * ix + iy * iy <= r * r) return z;
        } else {
          if (x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1) return z;
        }
      }
      return null;
    }

    isWater(x, y) { return !!this._findWaterZone(x, y); }
    isShallowWater(x, y) { return !!this._findWaterZone(x, y); }
    getWaterStyle(x, y) {
      const z = this._findWaterZone(x, y);
      return z ? { style: z.style || 'aqua', deep: !!z.deep, level: z.level || (z.deep ? 'deep' : 'shallow') } : null;
    }
    isDeepWater() { return false; }
    getTerrainCode() { return 5; }

    _populate() {
      const layout = this._layout;

      const registerGlow = (sp, x, y) => {
        if (!sp || !sp.glowPoints || !sp.glowPoints.length) return;
        for (let i = 0; i < sp.glowPoints.length; i++) {
          const gp = sp.glowPoints[i];
          this.lights.push({
            x: x - sp.anchorX + gp.x,
            y: y - sp.anchorY + gp.y,
            r: gp.r || 54,
            color: gp.color || '255, 214, 134',
            strength: gp.strength !== undefined ? gp.strength : 1.0,
            flicker: gp.flicker !== undefined ? gp.flicker : true
          });
        }
      };

      // 1. Place Floor & Wall Decals
      for (let i = 0; i < layout.decals.length; i++) {
        const d = layout.decals[i];
        const sp = this.getSprite(d.key);
        if (!sp) continue;
        this.decals.push({ key: d.key, x: d.x, y: d.y, sprite: sp });
        registerGlow(sp, d.x, d.y);
      }

      // 2. Place Y-Sorted Furniture & Pets + Automatic Colliders, Seats & Glow Lights!
      for (let i = 0; i < layout.props.length; i++) {
        const p = layout.props[i];
        const sp = this.getSprite(p.key);
        if (!sp) continue;
        const item = {
          key: p.key,
          x: p.x,
          y: p.y,
          sprite: sp,
          label: p.label || sp.label || ''
        };
        const hasSeats = !!(sp.seats && sp.seats.length);
        const isLowTable = /(?:_table|_desk|_nook|_basket)$/.test(p.key);
        if (p.sortY !== undefined) {
          item.sortY = p.sortY;
        } else if (sp.sortOffset !== undefined) {
          item.sortY = item.y + sp.sortOffset;
        } else if (hasSeats) {
          // 2.5D depth rule: hooves may tuck behind a chair/bench's north edge,
          // but low seating NEVER draws over a standing pony's face when beside it!
          item.sortY = (sp.colW || 0) <= 20
            ? item.y - 12
            : item.y - Math.round((sp.colH || 14) * 0.72);
        } else if (isLowTable) {
          item.sortY = item.y - Math.round((sp.colH || 16) * 0.68);
        }
        this.props.push(item);

        if (hasSeats) {
          for (let si = 0; si < sp.seats.length; si++) {
            const st = sp.seats[si];
            this.seats.push({
              x: item.x + (st.dx || 0),
              y: item.y + (st.dy || 0),
              lift: st.lift !== undefined ? st.lift : 5,
              prop: item
            });
          }
        }

        if (!p.noCollide && sp.colW > 0 && sp.colH > 0) {
          const cw = p.colW !== undefined ? p.colW : sp.colW;
          const ch = p.colH !== undefined ? p.colH : sp.colH;
          const colDy = p.colDy !== undefined ? p.colDy : 0;
          const colX = item.x - Math.round(cw * 0.5);
          const colY = item.y - ch + colDy;
          this.colliders.push({ x: colX, y: colY, w: cw, h: ch, tag: p.key });
        }

        if (sp.waterZone) {
          const wz = sp.waterZone;
          if (wz.kind === 'ellipse') {
            this.waterZones.push({
              kind: 'ellipse',
              cx: item.x + (wz.dx || 0),
              cy: item.y + (wz.dy || 0),
              rx: wz.rx || 18,
              ry: wz.ry || 9,
              style: wz.style || 'aqua',
              deep: !!wz.deep
            });
          } else {
            this.waterZones.push({
              kind: wz.kind || 'rect',
              x0: item.x + (wz.x0 || -18),
              y0: item.y + (wz.y0 || -16),
              x1: item.x + (wz.x1 || 18),
              y1: item.y + (wz.y1 || -2),
              r: wz.r || 8,
              style: wz.style || 'aqua',
              deep: !!wz.deep
            });
          }
        }

        registerGlow(sp, item.x, item.y);
      }

      // 3. Soft Ambient Room Glows & Window Glows
      if (layout.roomLights) {
        for (let i = 0; i < layout.roomLights.length; i++) {
          this.lights.push(Object.assign({}, layout.roomLights[i]));
        }
      }
      const wRects = this._backdrop.windowRects || [];
      for (let i = 0; i < wRects.length; i++) {
        const wr = wRects[i];
        this.lights.push({
          x: wr.cx,
          y: wr.y + Math.round(wr.h * 0.6),
          r: 44,
          color: this.id === 'carousel' ? '210, 198, 255' : '188, 218, 255',
          strength: 0.45,
          flicker: false
        });
      }

      // 4. Interactive Lore Props, Pets & Pickups
      for (let i = 0; i < layout.interactables.length; i++) {
        this.interactables.push(Object.assign({}, layout.interactables[i]));
      }

      // 5. Canonical Indoor Residents
      for (let i = 0; i < layout.residents.length; i++) {
        const r = layout.residents[i];
        const safe = this.findNearestWalkable(r.x, r.y);
        this.residents.push({
          charId: r.charId,
          x: safe.x,
          y: safe.y,
          facingRight: !!r.facingRight,
          posture: r.posture || 'stand',
          homeZoneName: r.homeZoneName || this.meta.zhName
        });
      }
    }

    // -------------------------------------------------------------------------
    // NON-RECTANGULAR WALKABILITY (RECTS + ELLIPSES), COLLISION & SLIDING
    // -------------------------------------------------------------------------
    _pointInWalkShapes(px, py) {
      const shapes = this.walkShapes;
      for (let i = 0; i < shapes.length; i++) {
        const s = shapes[i];
        if (s.kind === 'ellipse') {
          const dx = (px - s.cx) / s.rx;
          const dy = (py - s.cy) / s.ry;
          if (dx * dx + dy * dy <= 1.0) return true;
        } else {
          if (px >= s.x0 && px <= s.x1 && py >= s.y0 && py <= s.y1) return true;
        }
      }
      return false;
    }

    isBlocked(x, y, radius) {
      const r = radius || 10;
      const ry = r * 0.65;

      // 9-point footprint containment inside union of bespoke walkShapes
      if (
        !this._pointInWalkShapes(x, y) ||
        !this._pointInWalkShapes(x - r, y - ry) ||
        !this._pointInWalkShapes(x + r, y - ry) ||
        !this._pointInWalkShapes(x - r, y + ry) ||
        !this._pointInWalkShapes(x + r, y + ry) ||
        !this._pointInWalkShapes(x, y - ry) ||
        !this._pointInWalkShapes(x, y + ry) ||
        !this._pointInWalkShapes(x - r, y) ||
        !this._pointInWalkShapes(x + r, y)
      ) {
        return true;
      }

      const cols = this.colliders;
      for (let i = 0; i < cols.length; i++) {
        const b = cols[i];
        if (x + r > b.x && x - r < b.x + b.w && y + ry > b.y && y - ry < b.y + b.h) {
          return true;
        }
      }
      return false;
    }

    resolveMove(oldX, oldY, newX, newY, radius) {
      const r = radius || 10;
      if (!this.isBlocked(newX, newY, r)) return { x: newX, y: newY, blocked: false };
      if (!this.isBlocked(newX, oldY, r)) return { x: newX, y: oldY, blocked: true };
      if (!this.isBlocked(oldX, newY, r)) return { x: oldX, y: newY, blocked: true };
      return { x: oldX, y: oldY, blocked: true };
    }

    findNearestWalkable(tx, ty) {
      const x0 = clamp(Math.round(tx), 14, this.w - 14);
      const y0 = clamp(Math.round(ty), 14, this.h - 14);
      if (!this.isBlocked(x0, y0, 10)) return { x: x0, y: y0 };
      for (let rad = 8; rad <= 260; rad += 8) {
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          const nx = clamp(Math.round(x0 + Math.cos(ang) * rad), 14, this.w - 14);
          const ny = clamp(Math.round(y0 + Math.sin(ang) * rad), 14, this.h - 14);
          if (!this.isBlocked(nx, ny, 10)) return { x: nx, y: ny };
        }
      }
      return { x: this.spawn.x, y: this.spawn.y };
    }

    findNearestSeat(x, y, maxDist, canUse) {
      const lim = maxDist || 40;
      let best = null;
      let bestD = lim;
      for (let i = 0; i < this.seats.length; i++) {
        const s = this.seats[i];
        const d = Math.hypot(x - s.x, y - s.y);
        if (d < bestD && (!canUse || canUse(s))) {
          bestD = d;
          best = s;
        }
      }
      return best;
    }

    findNearbySeat(x, y, maxDist, canUse) {
      return this.findNearestSeat(x, y, maxDist, canUse);
    }

    findNearbyInteractable(x, y, maxDist) {
      let best = null;
      let bestD = Infinity;
      for (let i = 0; i < this.interactables.length; i++) {
        const it = this.interactables[i];
        const lim = (maxDist !== undefined && maxDist !== null)
          ? Math.min(maxDist, it.r || maxDist)
          : (it.r || 44);
        const d = Math.hypot(x - it.x, y - it.y);
        if (d <= lim && d < bestD) {
          bestD = d;
          best = it;
        }
      }
      return best;
    }

    getZoneAt(x, y) {
      if (this._layout && this._layout.resolveZone) {
        return this._layout.resolveZone(x, y);
      }
      return { id: this.id, icon: this.meta.icon || '🏠', name: this.meta.zhName };
    }

    getZoneInfo(x, y) {
      return this.getZoneAt(x, y);
    }

    // -------------------------------------------------------------------------
    // LIVE ROOM BACKGROUND RENDERER (1:1 Logical Pixels + Animated Sky & Beams!)
    // -------------------------------------------------------------------------
    _drawSkyBackdrop(pctx, rx, ry, rw, rh, camLeft, camTop, t, timeIdx, denseClouds) {
      const skyBands = timeIdx === 2
        ? ['#0f1838', '#172552', '#22366e', '#2d4785']
        : (timeIdx === 1
          ? ['#4b3975', '#87508a', '#d97b7a', '#ffbe7d']
          : ['#4ab2f5', '#6ec8fa', '#9be0ff', '#c9f0ff']);

      const bandH = Math.ceil(rh / skyBands.length);
      for (let bi = 0; bi < skyBands.length; bi++) {
        pctx.fillStyle = skyBands[bi];
        pctx.fillRect(rx, ry + bi * bandH, rw, Math.min(bandH + 1, ry + rh - (ry + bi * bandH)));
      }

      // Twinkling 1:1 pixel stars at Dusk & Night
      if (timeIdx >= 1) {
        const starCount = denseClouds ? 56 : 28;
        for (let i = 0; i < starCount; i++) {
          const sx = rx + Math.floor(hash2(i, 11, 503) * rw);
          const sy = ry + Math.floor(hash2(i, 29, 509) * rh);
          const tw = Math.sin(t * 2.8 + i * 1.9);
          pctx.fillStyle = tw > 0.35 ? '#ffffff' : (timeIdx === 2 ? '#b8d8ff' : 'rgba(255,245,214,0.55)');
          pctx.fillRect(sx, sy, tw > 0.72 ? 2 : 1, 1);
        }
      }

      // Gently drifting distant 1:1 pixel cumulus clouds!
      const cloudColHi = timeIdx === 2 ? '#456099' : (timeIdx === 1 ? '#ffd4c2' : '#ffffff');
      const cloudColSh = timeIdx === 2 ? '#2c4273' : (timeIdx === 1 ? '#c97f9c' : '#cdeaff');
      const cloudDefs = denseClouds
        ? [
            { ox: 40,  y: 44,  sp: 5.5, w: 52, h: 12 },
            { ox: 260, y: 78,  sp: 4.0, w: 62, h: 14 },
            { ox: 520, y: 36,  sp: 6.2, w: 46, h: 11 },
            { ox: 110, y: 204, sp: 4.8, w: 56, h: 13 },
            { ox: 620, y: 274, sp: 4.4, w: 48, h: 12 },
            { ox: 140, y: 472, sp: 7.5, w: 60, h: 13 },
            { ox: 460, y: 482, sp: 5.2, w: 64, h: 13 },
            { ox: 20,  y: 136, sp: 3.6, w: 42, h: 11 }
          ]
        : [
            { ox: 400, y: 112, sp: 4.2, w: 44, h: 10 },
            { ox: 510, y: 186, sp: 5.0, w: 52, h: 12 },
            { ox: 440, y: 406, sp: 3.8, w: 46, h: 11 }
          ];
      for (let i = 0; i < cloudDefs.length; i++) {
        const cl = cloudDefs[i];
        const spanW = denseClouds ? (this.w + 160) : 280;
        const baseX = denseClouds ? -80 : 370;
        const wx = baseX + ((cl.ox - baseX + t * cl.sp) % spanW);
        const dx = Math.round(wx - camLeft);
        const dy = Math.round(cl.y - camTop);
        if (dx + cl.w < rx || dx > rx + rw || dy + cl.h < ry || dy > ry + rh) continue;
        pctx.fillStyle = cloudColSh;
        pctx.fillRect(dx, dy + 4, cl.w, cl.h - 4);
        pctx.fillStyle = cloudColHi;
        pctx.fillRect(dx + 4, dy + 2, cl.w - 8, cl.h - 5);
        pctx.fillRect(dx + 10, dy, Math.max(8, cl.w - 22), 4);
      }
    }

    drawBackground(pctx, camLeft, camTop, vw, vh, t, timeIdx) {
      const modeIdx = timeIdx || 0;
      const nowT = t || 0;
      const ox = -Math.round(camLeft);
      const oy = -Math.round(camTop);

      if (this.id === 'cloudominium' || (this._layout && this._layout.fullSky)) {
        this._drawSkyBackdrop(pctx, 0, 0, vw, vh, camLeft, camTop, nowT, modeIdx, true);
      } else {
        const VOID_BG = {
          golden_oak: '#1d120c',
          sugarcube: '#321627',
          carousel: '#200f2e',
          saa_farmhouse: '#27150d',
          fluttershy_cottage: '#1a281b'
        };
        pctx.fillStyle = (this._layout && this._layout.voidBg) || VOID_BG[this.id] || '#1e1824';
        pctx.fillRect(0, 0, vw, vh);

        // Live Day/Dusk/Night Ponyville sky framing Golden Oak's 3F Tree-Crown Rooftop Terrace & East Balcony!
        if (this.id === 'golden_oak') {
          pctx.save();
          pctx.beginPath();
          pctx.rect(ox, oy, this.w, 188);
          pctx.rect(ox + 400, oy, this.w - 400, 594);
          pctx.clip();
          this._drawSkyBackdrop(pctx, ox, oy, this.w, 594, camLeft, camTop, nowT, modeIdx, false);
          pctx.restore();
        } else if (this._layout && this._layout.skyRects && this._layout.skyRects.length) {
          pctx.save();
          pctx.beginPath();
          for (let si = 0; si < this._layout.skyRects.length; si++) {
            const sr = this._layout.skyRects[si];
            pctx.rect(ox + sr.x, oy + sr.y, sr.w, sr.h);
          }
          pctx.clip();
          this._drawSkyBackdrop(pctx, ox, oy, this.w, this.h, camLeft, camTop, nowT, modeIdx, false);
          pctx.restore();
        }
      }

      // Draw crisp pre-baked 1:1 logical pixel architectural shell!
      pctx.drawImage(this._backdrop.canvas, ox, oy);

      if (CUSTOM_EXTRA_DRAWS[this.id]) {
        CUSTOM_EXTRA_DRAWS[this.id](pctx, ox, oy, nowT, modeIdx, this);
      }

      // Animated rainbow water shimmer inside Cloudominium's channels, sky-bridge & pouring waterfalls!
      if (this.id === 'cloudominium') {
        const phase = Math.floor(nowT * 7);
        pctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        // Horizontal atrium rainbow channel sparkles
        for (let i = 0; i < 6; i++) {
          const sx = 236 + ((i * 44 + phase * 4) % 260);
          pctx.fillRect(ox + sx, oy + 325 + (i % 4), 5, 1);
        }
        // Vertical rainbow sky-bridge shimmer drops
        for (let i = 0; i < 5; i++) {
          const sy = 170 + ((i * 18 + phase * 3) % 78);
          pctx.fillRect(ox + 429 + (i % 4), oy + sy, 2, 2);
          pctx.fillRect(ox + 485 + (i % 4), oy + sy + 4, 2, 2);
        }
        // Pouring sky-waterfall sparkles falling off the floating cloud rims!
        const falls = [
          [238, 446, 14, 48],
          [486, 446, 14, 48],
          [96,  418, 10, 42],
          [608, 174, 12, 50]
        ];
        for (let fi = 0; fi < falls.length; fi++) {
          const f = falls[fi];
          for (let k = 0; k < 3; k++) {
            const fy = f[1] + ((k * 16 + phase * 4 + fi * 7) % f[3]);
            const fx = f[0] + ((k * 5 + fi * 3) % f[2]);
            pctx.fillRect(ox + fx, oy + fy, 2, 3);
          }
        }
      }

      // Dynamic Day / Dusk / Night Window Panes & Cozy Sunbeams!
      const wRects = this._backdrop.windowRects;
      if (wRects && wRects.length) {
        for (let i = 0; i < wRects.length; i++) {
          const wr = wRects[i];
          const wx = ox + wr.x;
          const wy = oy + wr.y;
          if (wx + wr.w < -4 || wx > vw + 4 || wy + wr.h < -4 || wy > vh + 4) continue;

          if (modeIdx === 1) {
            pctx.fillStyle = 'rgba(255, 138, 92, 0.42)';
            pctx.fillRect(wx, wy + 4, wr.w, wr.h - 4);
            pctx.fillStyle = 'rgba(132, 74, 168, 0.28)';
            pctx.fillRect(wx + 2, wy + 1, wr.w - 4, Math.floor(wr.h * 0.45));
          } else if (modeIdx === 2) {
            pctx.fillStyle = 'rgba(18, 28, 72, 0.78)';
            pctx.fillRect(wx, wy + 2, wr.w, wr.h - 2);
            const tw = Math.sin(nowT * 3.2 + i * 2.1) > 0;
            pctx.fillStyle = tw ? '#fff8cc' : '#b8dcff';
            pctx.fillRect(wx + 5, wy + 9, 1, 1);
            pctx.fillRect(wx + wr.w - 7, wy + 14, 1, 1);
            if (wr.h > 28) pctx.fillRect(wx + Math.floor(wr.w * 0.5) + 3, wy + 22, 1, 1);
          } else {
            const beamY = wr.beamFloorY !== undefined ? wr.beamFloorY : (wr.y + wr.h + 6);
            pctx.fillStyle = wr.style === 'stained'
              ? 'rgba(240, 198, 255, 0.14)'
              : (wr.style === 'conservatory' ? 'rgba(255, 252, 196, 0.18)' : 'rgba(255, 248, 204, 0.14)');
            pctx.fillRect(ox + wr.cx - 12, oy + beamY, 24, 12);
            pctx.fillRect(ox + wr.cx - 8, oy + beamY + 12, 24, 10);
          }
        }
      }
    }

    // -------------------------------------------------------------------------
    // PRE-BAKED 216x152 BESPOKE PER-ROOM ARCHITECTURAL MINIMAP
    // -------------------------------------------------------------------------
    _bakeMinimap() {
      const { c, ctx } = makeCanvas(MINIMAP_W, MINIMAP_H);
      const sx = MINIMAP_W / this.w;
      const sy = MINIMAP_H / this.h;

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this._backdrop.canvas, 0, 0, this.w, this.h, 0, 0, MINIMAP_W, MINIMAP_H);

      // Paint bright sky blue behind transparent sky openings (Cloudominium, Golden Oak & sky-open landmarks!)
      if (this.id === 'cloudominium' || this.id === 'golden_oak' ||
          (this._layout && (this._layout.fullSky || (this._layout.skyRects && this._layout.skyRects.length)))) {
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#5ebcf5';
        ctx.fillRect(0, 0, MINIMAP_W, MINIMAP_H);
        ctx.globalCompositeOperation = 'source-over';
      }

      // Crisp furniture silhouettes on minimap
      ctx.fillStyle = 'rgba(42, 28, 36, 0.58)';
      for (let i = 0; i < this.colliders.length; i++) {
        const b = this.colliders[i];
        ctx.fillRect(
          Math.round(b.x * sx),
          Math.round(b.y * sy),
          Math.max(2, Math.round(b.w * sx)),
          Math.max(2, Math.round(b.h * sy))
        );
      }

      // Highlight per-room stairs, archways, causeways & rainbow sky-bridges!
      const links = this._layout.minimapLinks || [];
      ctx.fillStyle = '#ffe57f';
      for (let i = 0; i < links.length; i++) {
        const lk = links[i];
        ctx.fillRect(
          Math.round(lk.x * sx),
          Math.round(lk.y * sy),
          Math.max(4, Math.round(lk.w * sx)),
          Math.max(4, Math.round(lk.h * sy))
        );
      }

      // Highlight bespoke Exit Mat beacon (bright mint-green)
      const ex = Math.round(this.exitZone.x * sx);
      const ey = Math.round(this.exitZone.y * sy);
      ctx.fillStyle = '#18242b';
      ctx.fillRect(ex - 4, ey - 3, 9, 6);
      ctx.fillStyle = '#69f0ae';
      ctx.fillRect(ex - 3, ey - 2, 7, 4);

      // Highlight sub-room interiorPortals (bright amber/gold doorway beacons)
      if (this.interiorPortals && this.interiorPortals.length) {
        for (let i = 0; i < this.interiorPortals.length; i++) {
          const ip = this.interiorPortals[i];
          const px = Math.round(ip.x * sx);
          const py = Math.round(ip.y * sy);
          ctx.fillStyle = '#18242b';
          ctx.fillRect(px - 4, py - 3, 8, 6);
          ctx.fillStyle = ip.color || '#ffd859';
          ctx.fillRect(px - 3, py - 2, 6, 4);
        }
      }

      // Highlight Interactive Lore Markers
      for (let i = 0; i < this.interactables.length; i++) {
        const it = this.interactables[i];
        const ix = Math.round(it.x * sx);
        const iy = Math.round(it.y * sy);
        ctx.fillStyle = '#241a30';
        ctx.fillRect(ix - 2, iy - 2, 4, 4);
        ctx.fillStyle = this.meta.color || '#ffe169';
        ctx.fillRect(ix - 1, iy - 1, 2, 2);
      }

      this.minimapCanvas = c;
    }
  }

  function createInteriorWorld(id) {
    return new InteriorWorld(id);
  }

  function registerInterior(id, meta, layout, backdropFn, extraDrawFn) {
    if (!id || !meta || !layout) return;
    INTERIOR_META[id] = Object.assign({
      id,
      allowFly: false,
      cloudWalkSpell: false,
      ambientDim: 0.46
    }, meta);
    layout.id = id;
    ROOM_LAYOUTS[id] = layout;
    if (typeof backdropFn === 'function') CUSTOM_BACKDROPS[id] = backdropFn;
    if (typeof extraDrawFn === 'function') CUSTOM_EXTRA_DRAWS[id] = extraDrawFn;
    delete _backdropCache[id];
    if (INTERIOR_IDS.indexOf(id) === -1) INTERIOR_IDS.push(id);
  }

  function registerExteriorPortal(portal) {
    if (!portal || !portal.id) return;
    const idx = EXTERIOR_PORTALS.findIndex(p => p.id === portal.id);
    if (idx >= 0) EXTERIOR_PORTALS[idx] = portal;
    else EXTERIOR_PORTALS.push(portal);
  }

  const _helpers = {
    pctX,
    pctY,
    clamp,
    hash2,
    makeCanvas,
    bevelBox,
    inEllipse,
    fillWoodPlanks,
    fillBakeryTile,
    fillTerracottaBrickFloor,
    fillStoneStrip,
    fillConservatoryMossFlagstone,
    fillDiamondMarble,
    fillVelvetCarpet,
    fillStripedWall,
    fillOakBarkWall,
    drawWainscot,
    drawArchedWindow,
    drawBalustradeSpan,
    drawDoorOpening,
    drawWallVine,
    drawOakFoliageCluster,
    drawCloudPuff,
    drawCumulusEdgeRing,
    paintMultiplyRect,
    paintMultiplyEllipseWallArc,
    fillTreeRingFloor,
    drawBookAlcove,
    drawTinyHeart,
    fillSagePlankWall,
    drawWroughtIronScrollRail
  };

  const api = {
    INTERIOR_IDS,
    EXTERIOR_PORTALS,
    getInteriorMeta,
    createInteriorWorld,
    registerInterior,
    registerExteriorPortal,
    _helpers
  };

  global.PonyvilleInteriors = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
