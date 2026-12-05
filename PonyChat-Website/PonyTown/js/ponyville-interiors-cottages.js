// =============================================================================
// PONYVILLE 42 VILLAGER COTTAGE INTERIORS (15 TUDOR + 27 COTTAGES)
// Strict 1:1 Logical Pixel Art — 4 Bespoke Parameterized Architectural Shell
// Templates -> 42 100% UNIQUE Named, Paletted & Furnished Villager Homes!
//
// Templates:
//   A. tudor_townhouse   (520x440) — 2-level half-timbered townhouse + NW loft
//   B. loft_cottage      (500x420) — Vaulted cottage hall + East craft nook
//   C. bay_hearth_cottage(500x420) — Sunlit hall + Rounded North bay window
//   D. l_garden_cottage  (520x420) — L-shaped cottage + East vine sunroom wing
//
// Registers all 42 interiors & 42 exterior portals into window.PonyvilleInteriors.
// =============================================================================
(function (global) {
  'use strict';

  const PI = global.PonyvilleInteriors;
  if (!PI || !PI.registerInterior || !PI.registerExteriorPortal || !PI._helpers) {
    throw new Error('ponyville-interiors-cottages.js requires PonyvilleInteriors');
  }

  const H = PI._helpers;
  const {
    hash2,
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
    fillSagePlankWall,
    drawWainscot,
    drawArchedWindow,
    drawBalustradeSpan,
    drawDoorOpening,
    drawWallVine,
    drawOakFoliageCluster,
    paintMultiplyRect,
    paintMultiplyEllipseWallArc
  } = H;

  // ---------------------------------------------------------------------------
  // SHARED 1:1 PIXEL BACKDROP HELPERS FOR THE 4 COTTAGE SHELL TEMPLATES
  // ---------------------------------------------------------------------------

  const WOOD_FLOORS = {
    honey:     { p1: '#dfb070', p2: '#d4a05e', p3: '#c79250', hi: '#f0ca8e', sh: '#a87439', seam: '#7d5022', grain: '#b88344', peg: '#5c3816' },
    maple:     { p1: '#ebd5a9', p2: '#e0c796', p3: '#d4b885', hi: '#f7e9c8', sh: '#b89c6c', seam: '#8f744a', grain: '#c9ad7c', peg: '#6e5633' },
    walnut:    { p1: '#9c7150', p2: '#8c6142', p3: '#7d5437', hi: '#b58965', sh: '#634028', seam: '#452a19', grain: '#704a30', peg: '#301c10' },
    cedar:     { p1: '#cf8f61', p2: '#bf7f52', p3: '#b07146', hi: '#e3a97b', sh: '#8c5532', seam: '#63381e', grain: '#9e623b', peg: '#472512' },
    birch:     { p1: '#e6dcc5', p2: '#dbd0b6', p3: '#cfc3a7', hi: '#f5efe0', sh: '#b3a588', seam: '#8a7c62', grain: '#c2b599', peg: '#695d47' },
    driftwood: { p1: '#c7bfb3', p2: '#bab1a4', p3: '#ada396', hi: '#ded8ce', sh: '#8f8679', seam: '#696157', grain: '#9e9588', peg: '#4d463e' },
    plum_oak:  { p1: '#a88799', p2: '#99778a', p3: '#8a687b', hi: '#bfa0b0', sh: '#6e4e60', seam: '#4d3342', grain: '#7d5b6e', peg: '#38222f' },
    pine:      { p1: '#e8c484', p2: '#dbb472', p3: '#cfa563', hi: '#f5d9a2', sh: '#b08546', seam: '#855f2b', grain: '#c29755', peg: '#63441c' },
    ash:       { p1: '#d1c2a5', p2: '#c4b495', p3: '#b8a686', hi: '#e3d7be', sh: '#998769', seam: '#73634a', grain: '#a89778', peg: '#544734' },
    mahogany:  { p1: '#b36b54', p2: '#a35d47', p3: '#944f3b', hi: '#cc846c', sh: '#753928', seam: '#522418', grain: '#854432', peg: '#3b180f' }
  };

  function fillPlasterWall(pb, x0, y0, x1, y1, colA, colB, seed, maskFn) {
    const sd = seed || 31;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const n = hash2(x >> 2, y >> 2, sd);
        let col = n > 0.55 ? colA : colB;
        if (((x * 7 + y * 13) % 31) === 0) col = colA;
        pb.set(x, y, col);
      }
    }
  }

  function fillWallRegion(pb, x0, y0, x1, y1, pal, seed, maskFn) {
    if (pal.wallStyle === 'striped') {
      fillStripedWall(pb, x0, y0, x1, y1, pal.stripeW || 12, pal.wallA, pal.wallB, maskFn);
    } else if (pal.wallStyle === 'sage') {
      if (maskFn) {
        fillPlasterWall(pb, x0, y0, x1, y1, pal.wallA, pal.wallB, seed, maskFn);
      } else {
        fillSagePlankWall(pb, x0, y0, x1, y1);
      }
    } else if (pal.wallStyle === 'vertical_plank') {
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          if (maskFn && !maskFn(x, y)) continue;
          const lx = (x - x0) % 10;
          let col = lx === 0 ? pal.wallSeam : (lx === 1 ? pal.wallA : pal.wallB);
          pb.set(x, y, col);
        }
      }
    } else {
      fillPlasterWall(pb, x0, y0, x1, y1, pal.wallA, pal.wallB, seed, maskFn);
    }
  }

  function fillAccentFloor(pb, x0, y0, x1, y1, kind, pal, seed, maskFn) {
    // Wrap pb when a maskFn is passed to helpers that do not natively support maskFn
    const targetPb = maskFn ? {
      set(x, y, col) { if (maskFn(x, y)) pb.set(x, y, col); },
      rect(rx, ry, rw, rh, col) {
        for (let py = ry; py < ry + rh; py++) {
          for (let px = rx; px < rx + rw; px++) {
            if (maskFn(px, py)) pb.set(px, py, col);
          }
        }
      }
    } : pb;

    if (kind === 'moss_flagstone') {
      fillConservatoryMossFlagstone(targetPb, x0, y0, x1, y1, seed || 131);
    } else if (kind === 'stone_strip') {
      fillStoneStrip(targetPb, x0, y0, x1, y1, seed || 89);
    } else if (kind === 'bakery_tile') {
      fillBakeryTile(
        pb, x0, y0, x1, y1, 14,
        pal.tileA || '#fff7ea', pal.tileB || '#e8d9c5',
        pal.tileGrout || '#b8a28c', pal.tileHiA || '#ffffff', pal.tileHiB || '#f5ebdc',
        maskFn
      );
    } else if (kind === 'terracotta') {
      fillTerracottaBrickFloor(targetPb, x0, y0, x1, y1, {
        b1: '#c47552', b2: '#b36646', b3: '#a3583a',
        hi: '#db8f6b', sh: '#7a3d27', grout: '#5c2c1b'
      }, seed || 53);
    } else if (kind === 'diamond_marble') {
      fillDiamondMarble(
        pb, x0, y0, x1, y1, 16,
        pal.tileA || '#f7f0fc', pal.tileB || '#e3d4f2',
        pal.tileGrout || '#c5b0db', '#ffffff', '#efe5fa', pal.tileGold || '#f0c854',
        maskFn
      );
    } else if (kind === 'velvet_carpet') {
      fillVelvetCarpet(
        targetPb, x0, y0, x1, y1,
        pal.carpetBase || '#6b4f8c', pal.carpetHi || '#7f62a3', pal.carpetSh || '#523a6e',
        pal.carpetTrim || '#e6b83e', pal.carpetOut || '#382452'
      );
    } else {
      const fPal = WOOD_FLOORS[pal.accentFloorWood || pal.floorWood || 'honey'] || WOOD_FLOORS.honey;
      fillWoodPlanks(pb, x0, y0, x1, y1, fPal, 9, seed || 47, maskFn);
    }
  }

  function drawShingleRow(pb, x0, x1, yTop, h, shHi, shMid, shSh, outlineCol) {
    pb.rect(x0, yTop - 1, x1 - x0, 1, outlineCol || '#2b1a14');
    for (let x = x0; x < x1; x += 12) {
      const w = Math.min(12, x1 - x);
      bevelBox(pb, x, yTop, w, h, shHi, shMid, shSh);
    }
    pb.rect(x0, yTop + h, x1 - x0, 2, '#f2e4cc');
    pb.rect(x0, yTop + h + 2, x1 - x0, 1, outlineCol || '#2b1a14');
  }

  function drawHalfTimberAt(pb, xs, yTop, yBot, timberHi, timberMid, timberSh, withDiag) {
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i];
      bevelBox(pb, x, yTop, 6, yBot - yTop, timberHi, timberMid, timberSh);
      if (withDiag) {
        if (i < xs.length - 1) pb.line(x + 6, yTop + 10, x + 13, yTop + 2, timberMid, 2);
        if (i > 0) pb.line(x - 1, yTop + 10, x - 8, yTop + 2, timberSh, 2);
      }
    }
  }

  function makeWainscotPal(pal) {
    return {
      railHi: pal.wainHi || '#d4a36e',
      railSh: pal.wainOut || '#3d2415',
      hi: pal.wainLight || '#b88550',
      mid: pal.wainMid || '#8f5f34',
      sh: pal.wainSh || '#5c391c',
      baseHi: pal.wainHi || '#d4a36e'
    };
  }

  function makeFramePal(pal) {
    return {
      hi: pal.trimHi || '#e0b37a',
      mid: pal.trimMid || '#a36e3d',
      sh: pal.trimSh || '#633c1b',
      out: pal.trimOut || '#331c0d'
    };
  }

  // ---------------------------------------------------------------------------
  // TEMPLATE A: TUDOR TOWNHOUSE (520 x 440)
  // Cozy 2-level half-timbered townhouse with NW bedroom mezzanine & East bay!
  // ---------------------------------------------------------------------------
  function buildTudorBackdrop(pal, seed) {
    return function (pb, ctx, layout, windowRects) {
      const W = layout.w, Hh = layout.h;
      const wood = WOOD_FLOORS[pal.floorWood || 'honey'] || WOOD_FLOORS.honey;
      const loftWood = WOOD_FLOORS[pal.loftWood || pal.floorWood || 'maple'] || wood;
      const framePal = makeFramePal(pal);
      const wainPal = makeWainscotPal(pal);
      const tHi = pal.timberHi || '#8c5c38', tMid = pal.timberMid || '#5c3920', tSh = pal.timberSh || '#331d0e';

      pb.rect(0, 0, W, Hh, pal.voidBg || '#1e1620');

      // Roof shingle caps over 2F Loft & East 1F Bay Wing & West 1F Shoulder
      drawShingleRow(pb, 48, 340, 26, 12, pal.roofHi, pal.roofMid, pal.roofSh, tSh);
      drawShingleRow(pb, 336, 490, 130, 12, pal.roofHi, pal.roofMid, pal.roofSh, tSh);
      drawShingleRow(pb, 30, 56, 146, 12, pal.roofHi, pal.roofMid, pal.roofSh, tSh);

      // 2F NW Bedroom Mezzanine (x: 56..332, y: 40..160)
      bevelBox(pb, 48, 38, 8, 124, tHi, tMid, tSh);
      bevelBox(pb, 332, 38, 8, 124, tHi, tMid, tSh);
      fillWallRegion(pb, 56, 40, 332, 86, pal, seed + 1);
      drawHalfTimberAt(pb, [56, 190, 326], 40, 86, tHi, tMid, tSh, true);
      drawWainscot(pb, 56, 70, 332, 86, wainPal);
      drawArchedWindow(pb, 124, 44, 14, 30, framePal, pal.winStyle || 'clear', windowRects, 94);
      drawArchedWindow(pb, 260, 44, 14, 30, framePal, pal.winStyle || 'clear', windowRects, 94);

      if (pal.loftFloorKind === 'velvet_carpet') {
        fillAccentFloor(pb, 56, 86, 332, 160, 'velvet_carpet', pal, seed + 2);
      } else {
        fillWoodPlanks(pb, 56, 86, 332, 160, loftWood, 8, seed + 2);
      }

      // 1F West Shoulder Back Wall (x: 38..56, y: 160..208)
      fillWallRegion(pb, 38, 160, 56, 208, pal, seed + 3);
      drawWainscot(pb, 38, 190, 56, 208, wainPal);

      // 1F East Bay Window Wall (x: 332..482, y: 144..208)
      fillWallRegion(pb, 332, 144, 482, 208, pal, seed + 4);
      drawHalfTimberAt(pb, [332, 476], 144, 208, tHi, tMid, tSh, true);
      drawWainscot(pb, 332, 190, 482, 208, wainPal);
      drawArchedWindow(pb, 408, 150, 19, 44, framePal, pal.winStyle || 'clear', windowRects, 218);
      if (pal.wallVines) {
        drawWallVine(pb, 348, 146, 42, 1.8, seed + 11);
        drawWallVine(pb, 466, 146, 38, 1.8, seed + 17);
      }

      // 2F -> 1F Balustrade & Stair Opening (x: 56..332, y: 160..208, stairX=120)
      drawBalustradeSpan(pb, 56, 332, 160, 208, 120, {
        railOut: tSh, railHi: framePal.hi, railMid: framePal.mid, railSh: framePal.sh,
        balBg: tSh, balHi: framePal.hi, balMid: framePal.mid, balSh: framePal.sh,
        beamHi: tHi, beamMid: tMid, beamSh: tSh,
        wallStyle: pal.wallStyle === 'striped' ? 'striped' : 'solid',
        wallA: pal.wallA, wallB: pal.wallB,
        wainscot: wainPal,
        postHi: framePal.hi, postMid: framePal.mid, postSh: framePal.sh,
        finial: pal.finial || '#ffd966',
        stairWellBg: tSh
      });
      // Half-timber vertical posts below balustrade
      for (const bx of [162, 242, 324]) {
        bevelBox(pb, bx, 177, 6, 31, tHi, tMid, tSh);
      }

      // 1F Main Hall Floor (x: 38..482, y: 208..396)
      if (pal.mainFloorKind && pal.mainFloorKind !== 'wood') {
        fillAccentFloor(pb, 38, 208, 482, 396, pal.mainFloorKind, pal, seed + 5);
      } else {
        fillWoodPlanks(pb, 38, 208, 482, 396, wood, 9, seed + 5);
      }

      // Optional East Bay Floor Accent Strip or Center Hearth Apron
      if (pal.eastStripKind) {
        fillAccentFloor(pb, 352, 208, 482, 304, pal.eastStripKind, pal, seed + 6);
        pb.rect(351, 208, 2, 96, framePal.sh);
        pb.rect(351, 303, 131, 2, framePal.sh);
      } else if (pal.hearthApron) {
        fillTerracottaBrickFloor(pb, 208, 210, 296, 250, {
          b1: '#b8684b', b2: '#a65a40', b3: '#944d35',
          hi: '#d18264', sh: '#6e3422', grout: '#542618'
        }, seed + 7);
      }

      // Outer Cutaway Side Walls & Front Wall + South Doorway (doorX = 264)
      bevelBox(pb, 30, 160, 8, 254, framePal.hi, framePal.mid, framePal.sh);
      bevelBox(pb, 482, 144, 8, 270, framePal.hi, framePal.mid, framePal.sh);
      for (const [fx0, fx1] of [[30, 238], [290, 490]]) {
        pb.rect(fx0, 396, fx1 - fx0, 18, framePal.mid);
        pb.rect(fx0, 396, fx1 - fx0, 2, framePal.hi);
        pb.rect(fx0, 398, fx1 - fx0, 1, tSh);
        pb.rect(fx0, 412, fx1 - fx0, 2, framePal.sh);
        pb.rect(fx0, 414, fx1 - fx0, 1, tSh);
      }
      drawDoorOpening(pb, 264, 396, 416, {
        frameOut: tSh, frameHi: framePal.hi, frameMid: framePal.mid, frameSh: framePal.sh,
        threshHi: '#fff0cc', threshMid: framePal.hi, stepOut: '#d9c5a3', finial: pal.finial || '#ffd966'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);

      // True Multiply (正片叠底) crisp depth shadows
      const shCol1 = pal.shadowCol1 || 'rgba(72, 42, 28, 0.22)';
      const shCol2 = pal.shadowCol2 || 'rgba(72, 42, 28, 0.10)';
      paintMultiplyRect(ctx, 56, 86, 276, 5, shCol1, shCol2);
      paintMultiplyRect(ctx, 38, 208, 444, 6, shCol1, shCol2);
      paintMultiplyRect(ctx, 38, 208, 5, 188, shCol2);
    };
  }

  // ---------------------------------------------------------------------------
  // TEMPLATE B: LOFT COTTAGE (500 x 420)
  // Vaulted timber-rafter main hall + protruding East craft/reading nook alcove!
  // ---------------------------------------------------------------------------
  function buildLoftCottageBackdrop(pal, seed) {
    return function (pb, ctx, layout, windowRects) {
      const W = layout.w, Hh = layout.h;
      const wood = WOOD_FLOORS[pal.floorWood || 'honey'] || WOOD_FLOORS.honey;
      const framePal = makeFramePal(pal);
      const wainPal = makeWainscotPal(pal);
      const tHi = pal.timberHi || '#96633c', tMid = pal.timberMid || '#633d22', tSh = pal.timberSh || '#382010';

      pb.rect(0, 0, W, Hh, pal.voidBg || '#1f1612');

      // Pitched shingle roof caps for Main Vaulted Hall & East Nook Wing
      drawShingleRow(pb, 30, 356, 28, 12, pal.roofHi, pal.roofMid, pal.roofSh, tSh);
      drawShingleRow(pb, 350, 474, 108, 12, pal.roofHi, pal.roofMid, pal.roofSh, tSh);

      // Main Hall Back Wall (x: 38..348, y: 42..104) with vaulted timber rafters!
      fillWallRegion(pb, 38, 42, 348, 104, pal, seed + 1);
      // Vaulted ceiling cross-beam header
      bevelBox(pb, 38, 42, 310, 6, tHi, tMid, tSh);
      drawHalfTimberAt(pb, [38, 190, 342], 48, 104, tHi, tMid, tSh, true);
      drawWainscot(pb, 38, 86, 348, 104, wainPal);
      drawArchedWindow(pb, 114, 50, 15, 34, framePal, pal.winStyle || 'clear', windowRects, 112);
      drawArchedWindow(pb, 268, 50, 15, 34, framePal, pal.winStyle || 'clear', windowRects, 112);

      // Main Hall Floor (x: 38..348, y: 104..376)
      if (pal.mainFloorKind && pal.mainFloorKind !== 'wood') {
        fillAccentFloor(pb, 38, 104, 348, 376, pal.mainFloorKind, pal, seed + 2);
      } else {
        fillWoodPlanks(pb, 38, 104, 348, 376, wood, 9, seed + 2);
      }
      if (pal.hearthApron) {
        fillStoneStrip(pb, 152, 106, 234, 148, seed + 9);
      }

      // East Craft/Reading Nook Wing (x: 348..466, y: 122..334)
      fillWallRegion(pb, 348, 122, 466, 176, pal, seed + 3);
      bevelBox(pb, 348, 122, 118, 5, tHi, tMid, tSh);
      drawHalfTimberAt(pb, [354, 460], 127, 176, tHi, tMid, tSh, false);
      drawWainscot(pb, 348, 160, 466, 176, wainPal);
      drawArchedWindow(pb, 408, 130, 16, 34, framePal, pal.winStyle || 'clear', windowRects, 184);

      // East Nook Floor (distinct floor material!)
      fillAccentFloor(pb, 348, 176, 466, 334, pal.alcoveFloorKind || 'stone_strip', pal, seed + 4);

      // Timber Partition Archway separating Main Hall & East Nook (x: 340..354, open y: 184..316!)
      for (const [py0, py1] of [[104, 184], [316, 376]]) {
        bevelBox(pb, 342, py0, 12, py1 - py0, tHi, tMid, tSh);
      }
      // Open archway threshold planks + timber archway corbel caps
      fillWoodPlanks(pb, 342, 184, 354, 316, wood, 8, seed + 5);
      for (const ay of [178, 314]) {
        bevelBox(pb, 339, ay, 18, 8, framePal.hi, framePal.mid, framePal.sh);
        pb.rect(346, ay + 2, 4, 3, pal.finial || '#ffd966');
      }

      // Outer Cutaway Walls & Off-Center South Doorway (doorX = 192)
      bevelBox(pb, 30, 42, 8, 352, framePal.hi, framePal.mid, framePal.sh);
      bevelBox(pb, 466, 122, 8, 224, framePal.hi, framePal.mid, framePal.sh);
      bevelBox(pb, 342, 334, 132, 12, framePal.hi, framePal.mid, framePal.sh);
      for (const [fx0, fx1] of [[30, 166], [218, 354]]) {
        pb.rect(fx0, 376, fx1 - fx0, 18, framePal.mid);
        pb.rect(fx0, 376, fx1 - fx0, 2, framePal.hi);
        pb.rect(fx0, 378, fx1 - fx0, 1, tSh);
        pb.rect(fx0, 392, fx1 - fx0, 2, framePal.sh);
        pb.rect(fx0, 394, fx1 - fx0, 1, tSh);
      }
      drawDoorOpening(pb, 192, 376, 396, {
        frameOut: tSh, frameHi: framePal.hi, frameMid: framePal.mid, frameSh: framePal.sh,
        threshHi: '#fff0cc', threshMid: framePal.hi, stepOut: '#d9c5a3', finial: pal.finial || '#ffd966'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);

      const shCol1 = pal.shadowCol1 || 'rgba(72, 42, 24, 0.22)';
      const shCol2 = pal.shadowCol2 || 'rgba(72, 42, 24, 0.10)';
      paintMultiplyRect(ctx, 38, 104, 304, 6, shCol1, shCol2);
      paintMultiplyRect(ctx, 354, 176, 112, 6, shCol1, shCol2);
      paintMultiplyRect(ctx, 354, 176, 5, 156, shCol2);
    };
  }

  // ---------------------------------------------------------------------------
  // TEMPLATE C: BAY HEARTH COTTAGE (500 x 420)
  // Wide sunlit cottage with Rounded Elliptical North Bay-Window Projection!
  // ---------------------------------------------------------------------------
  function buildBayHearthBackdrop(pal, seed) {
    return function (pb, ctx, layout, windowRects) {
      const W = layout.w, Hh = layout.h;
      const BCX = 250, BCY = 136, BRX = 110, BRY = 54;
      const wood = WOOD_FLOORS[pal.floorWood || 'maple'] || WOOD_FLOORS.maple;
      const framePal = makeFramePal(pal);
      const wainPal = makeWainscotPal(pal);
      const tHi = pal.timberHi || '#8a688f', tMid = pal.timberMid || '#5d4269', tSh = pal.timberSh || '#32203b';

      pb.rect(0, 0, W, Hh, pal.voidBg || '#1b1526');

      // Curved Outer Bay Dome Roof Rim projecting north (centered at BCX=250, y: 20..136)
      for (let y = 18; y <= 136; y++) {
        for (let x = 122; x <= 378; x++) {
          const dx = (x - BCX) / (BRX + 16);
          const dy = (y - (BCY - 14)) / (BRY + 48);
          const d = Math.hypot(dx, dy);
          if (d <= 1.0 && y <= 136) {
            let col = pal.roofMid;
            if (d > 0.96) col = tSh;
            else if (d > 0.88) col = pal.roofSh;
            else if (d > 0.78) col = pal.roofHi;
            pb.set(x, y, col);
          }
        }
      }

      // Flanking NW & NE roof shingle eaves
      drawShingleRow(pb, 28, 148, 66, 12, pal.roofHi, pal.roofMid, pal.roofSh, tSh);
      drawShingleRow(pb, 352, 472, 66, 12, pal.roofHi, pal.roofMid, pal.roofSh, tSh);

      // Curved Inner North Bay Wall (ellipse shell above bay floor)
      const inBayWall = (x, y) => {
        if (y > 136) return false;
        if (inEllipse(x, y, BCX, BCY, BRX, BRY)) return false;
        return inEllipse(x, y, BCX, BCY - 18, BRX + 5, BRY + 34);
      };
      fillWallRegion(pb, 134, 30, 366, 136, pal, seed + 1, inBayWall);
      // Curved wainscoting band inside bay
      drawWainscot(pb, 136, 76, 364, 136, wainPal, (x, y) =>
        inBayWall(x, y) && inEllipse(x, y, BCX, BCY - 6, BRX + 4, BRY + 12)
      );

      // Panoramic Triple Arched Bay Windows!
      drawArchedWindow(pb, 196, 46, 13, 30, framePal, pal.winStyle || 'clear', windowRects, 96);
      drawArchedWindow(pb, 250, 38, 15, 34, framePal, pal.winStyle || 'clear', windowRects, 92);
      drawArchedWindow(pb, 304, 46, 13, 30, framePal, pal.winStyle || 'clear', windowRects, 96);

      // Flanking NW & NE Main Hall Walls (x: 36..144 & x: 356..464, y: 80..136)
      fillWallRegion(pb, 36, 80, 146, 136, pal, seed + 2);
      fillWallRegion(pb, 354, 80, 464, 136, pal, seed + 3);
      // Decorative stone/timber corner pilasters framing the bay opening
      bevelBox(pb, 138, 76, 8, 62, framePal.hi, framePal.mid, framePal.sh);
      bevelBox(pb, 354, 76, 8, 62, framePal.hi, framePal.mid, framePal.sh);
      drawWainscot(pb, 36, 118, 138, 136, wainPal);
      drawWainscot(pb, 362, 118, 464, 136, wainPal);

      // Main Hall Floor (x: 36..464, y: 136..376) + Curved North Bay Floor!
      const inFullFloor = (x, y) =>
        (x >= 36 && x < 464 && y >= 136 && y < 376) ||
        inEllipse(x, y, BCX, BCY, BRX, BRY);

      if (pal.mainFloorKind && pal.mainFloorKind !== 'wood') {
        fillAccentFloor(pb, 36, 82, 464, 376, pal.mainFloorKind, pal, seed + 4, inFullFloor);
      } else {
        fillWoodPlanks(pb, 36, 82, 464, 376, wood, 9, seed + 4, inFullFloor);
      }

      // Optional distinct Bay Window Crescent Inlay Floor!
      if (pal.bayFloorKind) {
        fillAccentFloor(pb, 140, 82, 360, 148, pal.bayFloorKind, pal, seed + 5, (x, y) =>
          inEllipse(x, y, BCX, BCY, BRX - 3, BRY - 3) && y < 146
        );
      }
      // Subtle stone hearth apron on NW or NE corner
      if (pal.hearthSide === 'west') {
        fillStoneStrip(pb, 44, 138, 132, 178, seed + 6);
      } else if (pal.hearthSide === 'east') {
        fillStoneStrip(pb, 368, 138, 456, 178, seed + 6);
      }

      // Outer Cutaway Side Walls & Centered Front Doorway (doorX = 250)
      bevelBox(pb, 28, 80, 8, 314, framePal.hi, framePal.mid, framePal.sh);
      bevelBox(pb, 464, 80, 8, 314, framePal.hi, framePal.mid, framePal.sh);
      for (const [fx0, fx1] of [[28, 224], [276, 472]]) {
        pb.rect(fx0, 376, fx1 - fx0, 18, framePal.mid);
        pb.rect(fx0, 376, fx1 - fx0, 2, framePal.hi);
        pb.rect(fx0, 378, fx1 - fx0, 1, tSh);
        pb.rect(fx0, 392, fx1 - fx0, 2, framePal.sh);
        pb.rect(fx0, 394, fx1 - fx0, 1, tSh);
      }
      drawDoorOpening(pb, 250, 376, 396, {
        frameOut: tSh, frameHi: framePal.hi, frameMid: framePal.mid, frameSh: framePal.sh,
        threshHi: '#fff0cc', threshMid: framePal.hi, stepOut: '#d9c5a3', finial: pal.finial || '#ffd966'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);

      const shCol1 = pal.shadowCol1 || 'rgba(58, 36, 84, 0.22)';
      const shCol2 = pal.shadowCol2 || 'rgba(58, 36, 84, 0.10)';
      paintMultiplyRect(ctx, 36, 136, 108, 6, shCol1, shCol2);
      paintMultiplyRect(ctx, 356, 136, 108, 6, shCol1, shCol2);
      paintMultiplyEllipseWallArc(ctx, BCX, BCY, BRX, BRY, shCol1, shCol2);
    };
  }

  // ---------------------------------------------------------------------------
  // TEMPLATE D: L-GARDEN COTTAGE (520 x 420)
  // Charming L-shaped country cottage + sunlit East Indoor Garden/Sunroom Wing!
  // ---------------------------------------------------------------------------
  function buildLGardenBackdrop(pal, seed) {
    return function (pb, ctx, layout, windowRects) {
      const W = layout.w, Hh = layout.h;
      const wood = WOOD_FLOORS[pal.floorWood || 'maple'] || WOOD_FLOORS.maple;
      const framePal = makeFramePal(pal);
      const wainPal = makeWainscotPal(pal);
      const tHi = pal.timberHi || '#8a623c', tMid = pal.timberMid || '#5c3f24', tSh = pal.timberSh || '#2f2012';

      pb.rect(0, 0, W, Hh, pal.voidBg || '#182419');

      // West Main Cottage Gable Shingle Roof + Leafy Sunroom Roof Crown!
      drawShingleRow(pb, 26, 334, 28, 12, pal.roofHi, pal.roofMid, pal.roofSh, tSh);
      drawShingleRow(pb, 336, 494, 106, 12, pal.sunRoofHi || '#88c96b', pal.sunRoofMid || '#5da147', pal.sunRoofSh || '#386b2b', '#1f3b19');
      // Lush leafy foliage puffs crowning the East indoor garden roof!
      drawOakFoliageCluster(pb, 368, 104, 28, 11, seed + 31);
      drawOakFoliageCluster(pb, 418, 100, 32, 12, seed + 37);
      drawOakFoliageCluster(pb, 466, 105, 26, 11, seed + 41);

      // West Main Wing Back Wall (x: 34..326, y: 42..102)
      fillWallRegion(pb, 34, 42, 326, 102, pal, seed + 1);
      drawHalfTimberAt(pb, [34, 176, 320], 42, 102, tHi, tMid, tSh, false);
      drawWainscot(pb, 34, 84, 326, 102, wainPal);
      drawArchedWindow(pb, 104, 48, 15, 34, framePal, pal.winStyle || 'gingham', windowRects, 110);
      drawArchedWindow(pb, 248, 48, 15, 34, framePal, pal.winStyle || 'gingham', windowRects, 110);

      // West Main Floor (x: 34..326, y: 102..376)
      if (pal.mainFloorKind && pal.mainFloorKind !== 'wood') {
        fillAccentFloor(pb, 34, 102, 326, 376, pal.mainFloorKind, pal, seed + 2);
      } else {
        fillWoodPlanks(pb, 34, 102, 326, 376, wood, 9, seed + 2);
      }

      // East Sunlit Garden / Sunroom Wing (x: 336..486, y: 120..332)
      fillPlasterWall(pb, 336, 120, 486, 178, pal.sunWallA || '#faf5de', pal.sunWallB || '#efe8cb', seed + 3);
      for (let x = 336; x <= 480; x += 48) {
        bevelBox(pb, x, 120, 5, 58, '#b38a59', '#825f38', '#4f381f');
      }
      drawWainscot(pb, 336, 162, 486, 178, {
        railHi: '#b8e08d', railSh: '#3d6131', hi: '#c9e0a6', mid: '#97bd75', sh: '#64854a'
      });
      // Twin tall conservatory windows + cascading flowering vines!
      drawArchedWindow(pb, 380, 126, 15, 38, framePal, 'conservatory', windowRects, 186);
      drawArchedWindow(pb, 444, 126, 15, 38, framePal, 'conservatory', windowRects, 186);
      drawWallVine(pb, 348, 122, 44, 2.0, seed + 51);
      drawWallVine(pb, 412, 122, 48, 2.2, seed + 57);
      drawWallVine(pb, 474, 122, 42, 1.9, seed + 63);

      // Sunroom Floor (mossy flagstone, bright tile, stone strip or terracotta!)
      fillAccentFloor(pb, 336, 178, 486, 332, pal.sunroomFloorKind || 'moss_flagstone', pal, seed + 4);

      // Vine-Draped Timber Partition Archway (x: 324..338, wide open arch y: 182..314!)
      for (const [py0, py1] of [[102, 182], [314, 376]]) {
        bevelBox(pb, 324, py0, 14, py1 - py0, tHi, tMid, tSh);
      }
      fillWoodPlanks(pb, 324, 182, 338, 314, wood, 8, seed + 5);
      for (const ay of [176, 312]) {
        bevelBox(pb, 321, ay, 20, 8, framePal.hi, framePal.mid, framePal.sh);
        pb.rect(329, ay + 2, 4, 3, '#75cf54');
      }
      drawWallVine(pb, 330, 108, 66, 1.8, seed + 71);

      // Outer Cutaway Frame & South Doorway (doorX = 180)
      bevelBox(pb, 26, 42, 8, 352, framePal.hi, framePal.mid, framePal.sh);
      bevelBox(pb, 486, 120, 8, 224, '#9ad171', '#649449', '#304f22');
      bevelBox(pb, 324, 332, 170, 12, '#9ad171', '#649449', '#304f22');
      for (const [fx0, fx1] of [[26, 154], [206, 338]]) {
        pb.rect(fx0, 376, fx1 - fx0, 18, framePal.mid);
        pb.rect(fx0, 376, fx1 - fx0, 2, framePal.hi);
        pb.rect(fx0, 378, fx1 - fx0, 1, tSh);
        pb.rect(fx0, 392, fx1 - fx0, 2, framePal.sh);
        pb.rect(fx0, 394, fx1 - fx0, 1, tSh);
      }
      drawDoorOpening(pb, 180, 376, 396, {
        frameOut: tSh, frameHi: framePal.hi, frameMid: framePal.mid, frameSh: framePal.sh,
        threshHi: '#fff0cc', threshMid: framePal.hi, stepOut: '#d9c5a3', finial: pal.finial || '#ffd966'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);

      const shCol1 = pal.shadowCol1 || 'rgba(46, 68, 38, 0.21)';
      const shCol2 = pal.shadowCol2 || 'rgba(46, 68, 38, 0.10)';
      paintMultiplyRect(ctx, 34, 102, 290, 6, shCol1, shCol2);
      paintMultiplyRect(ctx, 338, 178, 148, 6, shCol1, shCol2);
      paintMultiplyRect(ctx, 338, 178, 5, 152, shCol2);
    };
  }

  // ---------------------------------------------------------------------------
  // TEMPLATE LAYOUT SHELLS (WALKSHAPES, SPAWN, EXITZONE, MINIMAPLINKS)
  // ---------------------------------------------------------------------------
  function makeTemplateShell(template, zhName, zoneNames) {
    if (template === 'tudor_townhouse') {
      return {
        w: 520,
        h: 440,
        stairX: 120,
        spawn: { x: 264, y: 356 },
        exitZone: { x: 264, y: 400, r: 28 },
        walkShapes: [
          { kind: 'rect', x0: 60, y0: 88, x1: 328, y1: 158 },
          { kind: 'rect', x0: 90, y0: 144, x1: 150, y1: 220 },
          { kind: 'rect', x0: 42, y0: 210, x1: 478, y1: 394 },
          { kind: 'rect', x0: 234, y0: 384, x1: 294, y1: 412 }
        ],
        minimapLinks: [{ x: 98, y: 156, w: 44, h: 52 }],
        resolveZone(x, y) {
          if (y <= 162) return { id: 'loft', icon: '🌙', name: `${zhName} · ${zoneNames.loft || '二楼阁楼卧室'}` };
          if (y < 206) return { id: 'stairs', icon: '🪜', name: `${zhName} · 橡木阁楼阶梯` };
          if (x >= 340) return { id: 'east', icon: zoneNames.eastIcon || '✨', name: `${zhName} · ${zoneNames.east || '东侧拱窗角'}` };
          return { id: 'main', icon: zoneNames.mainIcon || '🏠', name: `${zhName} · ${zoneNames.main || '一楼起居厅'}` };
        }
      };
    }
    if (template === 'loft_cottage') {
      return {
        w: 500,
        h: 420,
        spawn: { x: 192, y: 338 },
        exitZone: { x: 192, y: 382, r: 28 },
        walkShapes: [
          { kind: 'rect', x0: 42, y0: 106, x1: 346, y1: 374 },
          { kind: 'rect', x0: 332, y0: 178, x1: 462, y1: 330 },
          { kind: 'rect', x0: 162, y0: 364, x1: 222, y1: 392 }
        ],
        minimapLinks: [{ x: 338, y: 192, w: 16, h: 120 }],
        resolveZone(x, y) {
          if (x >= 346) return { id: 'alcove', icon: zoneNames.eastIcon || '📖', name: `${zhName} · ${zoneNames.east || '东翼手作书阁'}` };
          if (y <= 180) return { id: 'north', icon: zoneNames.loftIcon || '🔥', name: `${zhName} · ${zoneNames.loft || '北侧暖炉卧区'}` };
          return { id: 'main', icon: zoneNames.mainIcon || '🏡', name: `${zhName} · ${zoneNames.main || '挑高木梁主厅'}` };
        }
      };
    }
    if (template === 'bay_hearth_cottage') {
      return {
        w: 500,
        h: 420,
        spawn: { x: 250, y: 338 },
        exitZone: { x: 250, y: 382, r: 28 },
        walkShapes: [
          { kind: 'ellipse', cx: 250, cy: 136, rx: 108, ry: 50 },
          { kind: 'rect', x0: 40, y0: 138, x1: 460, y1: 374 },
          { kind: 'rect', x0: 220, y0: 364, x1: 280, y1: 392 }
        ],
        minimapLinks: [],
        resolveZone(x, y) {
          if (y <= 148 && x >= 152 && x <= 348) return { id: 'bay', icon: zoneNames.loftIcon || '🪟', name: `${zhName} · ${zoneNames.loft || '北向弧形采光湾窗'}` };
          if (x >= 332) return { id: 'east', icon: zoneNames.eastIcon || '✨', name: `${zhName} · ${zoneNames.east || '东侧休憩雅座'}` };
          return { id: 'main', icon: zoneNames.mainIcon || '🏡', name: `${zhName} · ${zoneNames.main || '阳光壁炉客厅'}` };
        }
      };
    }
    // l_garden_cottage (520 x 420)
    return {
      w: 520,
      h: 420,
      spawn: { x: 180, y: 338 },
      exitZone: { x: 180, y: 382, r: 28 },
      walkShapes: [
        { kind: 'rect', x0: 38, y0: 104, x1: 324, y1: 374 },
        { kind: 'rect', x0: 316, y0: 180, x1: 482, y1: 328 },
        { kind: 'rect', x0: 150, y0: 364, x1: 210, y1: 392 }
      ],
      minimapLinks: [{ x: 322, y: 192, w: 18, h: 118 }],
      resolveZone(x, y) {
        if (x >= 330) return { id: 'sunroom', icon: zoneNames.eastIcon || '🌿', name: `${zhName} · ${zoneNames.east || '东翼青藤阳光花房'}` };
        if (y <= 184) return { id: 'north', icon: zoneNames.loftIcon || '🛏️', name: `${zhName} · ${zoneNames.loft || '北侧乡野卧阁'}` };
        return { id: 'main', icon: zoneNames.mainIcon || '🏡', name: `${zhName} · ${zoneNames.main || '乡村起居主厅'}` };
      }
    };
  }

  // ===========================================================================
  // ALL 42 UNIQUELY FURNISHED & NAMED VILLAGER COTTAGES
  // Every single one matches its exact ponyville-residents.js inhabitants &
  // inventory_buildings.js door coordinates with 100% unique decor signature!
  // ===========================================================================
  const COTTAGES = [
    // =========================================================================
    // GROUP A: 15 TUDOR TOWNHOUSES (tudor_townhouse, 520 x 440)
    // =========================================================================

    // 1. house_tudor_01 — C04 蓝顶书香小屋 (麦芽暖炉|晴雨气象员)
    {
      id: 'house_tudor_01',
      buildingKey: 'tudor_blue',
      x: 2203, y: 950, doorX: 2182, doorY: 958,
      template: 'tudor_townhouse',
      paletteName: 'cerulean_study',
      palette: {
        voidBg: '#141d2b',
        roofHi: '#6ca0d9', roofMid: '#4674b0', roofSh: '#294978',
        wallStyle: 'striped', wallA: '#dcebfa', wallB: '#c8def2', stripeW: 14,
        timberHi: '#856549', timberMid: '#59402b', timberSh: '#2e1f14',
        trimHi: '#d4b383', trimMid: '#947047', trimSh: '#573d22',
        wainHi: '#789ec9', wainLight: '#5a7ea8', wainMid: '#41618a', wainSh: '#2a4161', wainOut: '#1c2b42',
        floorWood: 'honey', loftWood: 'birch', winStyle: 'clear', finial: '#ffd966', hearthApron: true
      },
      meta: {
        zhName: '蓝顶晴雨书香小屋',
        enName: 'Sky-Blue Weather & Book Townhouse',
        icon: '🌦️', color: '#6cb8ff',
        subtitle: '麦芽暖炉的气象星图阁楼、望远镜观测窗与藏书壁炉厅'
      },
      zones: { loft: '二楼气象藏书阁', east: '东窗天文观测台', eastIcon: '🔭', main: '晴雨暖炉书房', mainIcon: '📚' },
      decals: [
        { key: 'stairs_wood_up', x: 120, y: 208 },
        { key: 'cot_rug_oval_blue', x: 264, y: 300 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        // 2F Loft
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_blue', x: 208, y: 118, label: '晴空拼布气象单人床' },
        { key: 'cot_wardrobe', x: 288, y: 110, label: '风衣与气压计衣橱' },
        // 1F Parlor
        { key: 'cot_fireplace_stone', x: 252, y: 230, label: '麦芽暖炉石砌壁炉' },
        { key: 'lib_bookshelf_tall', x: 344, y: 228, label: '小马谷气象年鉴高架' },
        { key: 'lib_telescope', x: 432, y: 232, label: '东窗晴雨观云望远镜' },
        { key: 'lib_globe_table', x: 102, y: 312, label: '气压航线地球仪桌' },
        { key: 'aj_rocking_chair', x: 168, y: 316, label: '窗边观测木摇椅' },
        { key: 'cot_cottage_chair', x: 374, y: 314, label: '蓝白绘漆阅读椅' },
        { key: 'lib_book_stack', x: 434, y: 316, label: '云层手绘观测手札' },
        { key: 'potted_fern', x: 64, y: 374 },
        { key: 'lamp_floor_warm', x: 454, y: 374 }
      ],
      roomLights: [
        { x: 252, y: 248, r: 96, color: '255, 206, 145', strength: 0.72, flicker: false },
        { x: 214, y: 122, r: 84, color: '200, 224, 255', strength: 0.58, flicker: false }
      ],
      interactables: [
        { id: 't01_tele', x: 432, y: 240, r: 44, label: '观云望远镜', icon: '🔭', bubble: '透过麦芽暖炉的黄铜望远镜看去，明天小马谷是个云朵排得整整齐齐的大晴天！☀️🔭', fxKind: 'sparkle', fxColor: '#75d4ff' },
        { id: 't01_globe', x: 102, y: 318, r: 46, label: '气象地球仪桌', icon: '🌍', bubble: '桌上摊开着《小马谷四季降雨与风向记录》，每一页都贴着小太阳贴纸！📖✨', fxKind: 'sparkle', fxColor: '#ffd966', pickupItem: 'book' },
        { id: 't01_hearth', x: 252, y: 236, r: 46, label: '石砌壁炉', icon: '🔥', bubble: '雨天值班回来，在劈啪作响的暖炉前烘烘马蹄最舒服啦！🔥', fxKind: 'heart', fxColor: '#ffad66' }
      ],
      residents: []
    },

    // 2. house_tudor_02 — C05 西北果园暖桃小屋 (胡萝卜顶, 焦糖, 苹果馅饼 + 巴布斯做客!)
    {
      id: 'house_tudor_02',
      buildingKey: 'tudor_peach',
      x: 1685, y: 1573, doorX: 1664, doorY: 1581,
      template: 'tudor_townhouse',
      paletteName: 'peach_harvest',
      palette: {
        voidBg: '#261710',
        roofHi: '#e88b61', roofMid: '#c4623d', roofSh: '#80381e',
        wallStyle: 'plaster', wallA: '#fae3cf', wallB: '#f2d3ba',
        timberHi: '#9e683e', timberMid: '#6b4223', timberSh: '#3d2210',
        trimHi: '#e3ad74', trimMid: '#ab723f', trimSh: '#6b401d',
        wainHi: '#d49059', wainLight: '#b5703d', wainMid: '#8c5127', wainSh: '#5c3214', wainOut: '#381d0a',
        floorWood: 'pine', loftWood: 'honey', winStyle: 'gingham', finial: '#ff6b4a', eastStripKind: 'terracotta'
      },
      meta: {
        zhName: '胡萝卜顶与焦糖的果园暖桃屋',
        enName: "Carrot Top & Caramel's Harvest House",
        icon: '🥕', color: '#ff9652',
        subtitle: '胡萝卜农艺箱、焦糖的马蹄铁木工台、苹果馅饼的暖灶与巴布斯的小聚'
      },
      zones: { loft: '二楼丰收被褥阁楼', east: '东侧农艺烘焙角', eastIcon: '🥧', main: '果园暖桃起居厅', mainIcon: '🥕' },
      decals: [
        { key: 'stairs_wood_up', x: 120, y: 208 },
        { key: 'rug_patchwork_apple', x: 264, y: 304 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        { key: 'potted_fern', x: 74, y: 108 },
        { key: 'cot_bed_amber', x: 208, y: 118, label: '向日葵菱格丰收床' },
        { key: 'aj_pantry_shelf', x: 290, y: 110, label: '胡萝卜干与果酱贮藏柜' },
        { key: 'by_produce_bin', x: 242, y: 230, label: '胡萝卜顶的新鲜蔬果箱' },
        { key: 'aj_kitchen_stove', x: 396, y: 232, label: '苹果馅饼的铸铁烘焙灶' },
        { key: 'aj_cider_barrels', x: 450, y: 288, label: '甜苹果汁橡木桶' },
        { key: 'barn_workbench', x: 100, y: 298, label: '焦糖的马蹄铁修补木工台' },
        { key: 'aj_wood_chair', x: 220, y: 308, label: '橡木高背农家椅' },
        { key: 'cot_dining_table', x: 264, y: 308, label: '胡萝卜蛋糕分享圆桌' },
        { key: 'cot_cottage_chair', x: 308, y: 308, label: '彩绘农舍木椅' },
        { key: 'lamp_floor_warm', x: 64, y: 374 },
        { key: 'potted_fern', x: 454, y: 374 }
      ],
      roomLights: [
        { x: 396, y: 248, r: 92, color: '255, 198, 130', strength: 0.74, flicker: false },
        { x: 264, y: 308, r: 96, color: '255, 224, 168', strength: 0.62, flicker: false }
      ],
      interactables: [
        { id: 't02_bin', x: 242, y: 236, r: 46, label: '新鲜胡萝卜蔬果箱', icon: '🥕', bubble: '胡萝卜顶刚从菜畦拔回来的金黄甜胡萝卜和脆红苹果，香气扑鼻！🥕🍎', fxKind: 'sparkle', fxColor: '#ff9642', pickupItem: 'apple' },
        { id: 't02_bench', x: 100, y: 304, r: 46, label: '焦糖的木工台', icon: '🔨', bubble: '焦糖把刚打磨好的马蹄铁整齐排在木工台上——顺便检查了今天没把草籽弄丢！🔧✨', fxKind: 'sparkle', fxColor: '#ffd966' },
        { id: 't02_stove', x: 396, y: 238, r: 46, label: '铸铁烘焙灶', icon: '🥧', bubble: '苹果馅饼刚烤好一盘肉桂苹果派，巴布斯从马哈顿来探亲时赞不绝口！🥧💛', fxKind: 'heart', fxColor: '#ff8a5b' }
      ],
      residents: [
        { charId: 'babs_seed', x: 344, y: 342, facingRight: false, homeZoneName: '胡萝卜顶与焦糖的果园暖桃屋' }
      ]
    },

    // 3. house_tudor_03 — C06 果园奶油木屋 (桂花青叶|果酱手作人, 奶霜花茶|爱看绘本的小马)
    {
      id: 'house_tudor_03',
      buildingKey: 'tudor_cream',
      x: 1863, y: 1532, doorX: 1863, doorY: 1540,
      template: 'tudor_townhouse',
      paletteName: 'vanilla_jam',
      palette: {
        voidBg: '#241a1d',
        roofHi: '#e8c48e', roofMid: '#c49962', roofSh: '#856035',
        wallStyle: 'plaster', wallA: '#fff8eb', wallB: '#f5ead6',
        timberHi: '#b38964', timberMid: '#805b3d', timberSh: '#4a311e',
        trimHi: '#ebcfa7', trimMid: '#bd9a6d', trimSh: '#7d603d',
        wainHi: '#ebafc4', wainLight: '#d991aa', wainMid: '#b86e89', wainSh: '#82465c', wainOut: '#4f2636',
        floorWood: 'maple', loftWood: 'birch', winStyle: 'bakery', finial: '#ff9ec2', eastStripKind: 'bakery_tile',
        tileA: '#fff9f2', tileB: '#f7dce6', tileGrout: '#d9b4c2'
      },
      meta: {
        zhName: '奶油绘本与果酱花茶屋',
        enName: 'Cream Jam & Storybook House',
        icon: '🍓', color: '#ff9ec2',
        subtitle: '桂花青叶的手工熬制花果酱角与奶霜花茶的童话绘本茶座'
      },
      zones: { loft: '二楼蕾丝绘本卧阁', east: '东侧果酱料理台', eastIcon: '🍓', main: '奶油花茶绘本厅', mainIcon: '📖' },
      decals: [
        { key: 'stairs_pink_up', x: 120, y: 208 },
        { key: 'cot_rug_oval_rose', x: 264, y: 304 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_rose', x: 208, y: 118, label: '玫瑰蕾丝奶油卧床' },
        { key: 'cot_wardrobe', x: 288, y: 110, label: '碎花围裙松木衣橱' },
        { key: 'sch_bookshelf', x: 244, y: 228, label: '童话绘本与插画藏书架' },
        { key: 'cot_kitchen_sink', x: 382, y: 228, label: '鲜果清洗农舍陶瓷槽' },
        { key: 'sc_kitchen_shelf', x: 448, y: 230, label: '桂花蜜与草莓果酱架' },
        { key: 'fs_floral_armchair', x: 96, y: 298, label: '绘本碎花阅读扶手椅' },
        { key: 'fs_tea_table', x: 162, y: 304, label: '洋甘菊奶油花茶桌' },
        { key: 'cot_cottage_chair', x: 218, y: 306, label: '爱心彩绘茶座椅' },
        { key: 'potted_fern', x: 448, y: 320 },
        { key: 'lamp_floor_warm', x: 64, y: 374 },
        { key: 'potted_fern', x: 454, y: 374 }
      ],
      roomLights: [
        { x: 264, y: 296, r: 100, color: '255, 226, 232', strength: 0.68, flicker: false },
        { x: 408, y: 246, r: 86, color: '255, 236, 204', strength: 0.62, flicker: false }
      ],
      interactables: [
        { id: 't03_jam', x: 448, y: 236, r: 46, label: '手工花果酱架', icon: '🍓', bubble: '一罐罐贴着手绘标签的桂花梨膏、覆盆子果酱与青苹果蜜在阳光下晶莹剔透！🍓✨', fxKind: 'sparkle', fxColor: '#ff9ec2' },
        { id: 't03_books', x: 244, y: 234, r: 46, label: '童话绘本架', icon: '📖', bubble: '奶霜花茶最爱的《小马谷四季绘本》正摊开在书架顶层，配一杯花茶刚刚好！📖🌸', fxKind: 'heart', fxColor: '#ffd4e8', pickupItem: 'book' },
        { id: 't03_tea', x: 162, y: 310, r: 44, label: '花茶圆桌', icon: '🫖', bubble: '清甜的洋甘菊与鲜奶油香气在桌边袅袅升起，欢迎坐下歇歇蹄！🫖💛', fxKind: 'sparkle', fxColor: '#ffe885' }
      ],
      residents: []
    },

    // 4. house_tudor_04 — C11 北站薰衣草小屋 (紫水晶之星, 丁奇 + 认证小呆 muffins!!)
    {
      id: 'house_tudor_04',
      buildingKey: 'tudor_lavender',
      x: 2527, y: 904, doorX: 2528, doorY: 912,
      template: 'tudor_townhouse',
      paletteName: 'lavender_muffin',
      palette: {
        voidBg: '#1e1629',
        roofHi: '#b592db', roofMid: '#8a66b5', roofSh: '#573a7d',
        wallStyle: 'striped', wallA: '#efe3fa', wallB: '#e1cef2', stripeW: 12,
        timberHi: '#9c785c', timberMid: '#6b4e38', timberSh: '#3d2a1c',
        trimHi: '#ebd09b', trimMid: '#b8945c', trimSh: '#785a31',
        wainHi: '#f2d185', wainLight: '#d9b062', wainMid: '#b38940', wainSh: '#7d5b24', wainOut: '#4a3412',
        floorWood: 'honey', loftWood: 'maple', winStyle: 'bakery', finial: '#ffe066', eastStripKind: 'bakery_tile',
        tileA: '#fff8e6', tileB: '#e8d8f5', tileGrout: '#bda6cf'
      },
      meta: {
        zhName: '小呆与丁奇的玛芬邮差小屋',
        enName: "Derpy & Dinky's Muffin Post House",
        icon: '🧁', color: '#ffd466',
        subtitle: '小呆的蓝莓玛芬与邮差信袋、砖烤炉和丁奇的薰衣草双床阁楼'
      },
      zones: { loft: '二楼小呆与丁奇卧室', east: '东侧玛芬烘焙角', eastIcon: '🧁', main: '玛芬与邮差起居厅', mainIcon: '✉️' },
      decals: [
        { key: 'stairs_violet_up', x: 120, y: 208 },
        { key: 'cot_rug_oval_gold', x: 264, y: 304 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        // 2F Loft (Derpy + Dinky twin beds!)
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_blue', x: 204, y: 118, label: '小呆的蓝白气泡拼布床' },
        { key: 'aj_ab_bed', x: 288, y: 116, label: '丁奇的蝴蝶结小床' },
        // 1F Parlor
        { key: 'sch_coat_rack', x: 196, y: 228, label: '小呆的邮差帽与信袋衣帽架' },
        { key: 'sc_oven_brick', x: 288, y: 232, label: '新鲜玛芬砖砌烤炉' },
        { key: 'cot_kitchen_sink', x: 408, y: 230, label: '蓝格帘农舍洗碗槽' },
        { key: 'qs_sofa_teal', x: 104, y: 300, label: '青绿纽扣客厅双人沙发' },
        { key: 'cot_muffin_table', x: 264, y: 304, label: '小呆的蓝莓玛芬与邮包桌' },
        { key: 'cot_cottage_chair', x: 326, y: 306, label: '玛芬试吃彩绘木椅' },
        { key: 'sc_cake_rack', x: 432, y: 314, label: '刚出炉玛芬冷却架' },
        { key: 'potted_fern', x: 64, y: 374 },
        { key: 'lamp_floor_warm', x: 454, y: 374 }
      ],
      roomLights: [
        { x: 264, y: 304, r: 106, color: '255, 224, 152', strength: 0.72, flicker: false },
        { x: 288, y: 244, r: 94, color: '255, 196, 128', strength: 0.74, flicker: false }
      ],
      interactables: [
        { id: 't04_muffins', x: 264, y: 310, r: 48, label: '小呆的玛芬与邮包桌', icon: '🧁', bubble: 'Muffins! 🧁 桌上堆着热腾腾的蓝莓和巧克力碎玛芬，旁边邮差包里还露出一封没贴邮票的信！✉️💛', fxKind: 'sparkle', fxColor: '#ffd466', pickupItem: 'cupcake' },
        { id: 't04_oven', x: 288, y: 238, r: 46, label: '玛芬砖烤炉', icon: '🔥', bubble: '叮咚！紫水晶之星和丁奇正守在烤炉前，等待今天第三炉金黄蓝莓玛芬出炉！🔥🧁', fxKind: 'heart', fxColor: '#c99cff' },
        { id: 't04_rack', x: 196, y: 234, r: 44, label: '邮差帽与信袋架', icon: '📮', bubble: '挂着小马谷邮政局的徽章挎包和丁奇的手绘贺卡——偶尔也会不小心寄错云中城哦！🫧', fxKind: 'sparkle', fxColor: '#8cd9ff' }
      ],
      residents: [
        { charId: 'muffins', x: 214, y: 344, facingRight: true, homeZoneName: '小呆与丁奇的玛芬邮差小屋' }
      ]
    },

    // 5. house_tudor_05 — C15 橡树西侧暖桃屋 (铃兰清风|果园运货员)
    {
      id: 'house_tudor_05',
      buildingKey: 'tudor_peach',
      x: 2603, y: 1300, doorX: 2582, doorY: 1308,
      template: 'tudor_townhouse',
      paletteName: 'apricot_freight',
      palette: {
        voidBg: '#241812',
        roofHi: '#e69b6c', roofMid: '#bf7043', roofSh: '#7d4121',
        wallStyle: 'vertical_plank', wallA: '#f5dac2', wallB: '#ebd0b7', wallSeam: '#c9a687',
        timberHi: '#96613a', timberMid: '#633c20', timberSh: '#381f0e',
        trimHi: '#d9a468', trimMid: '#9e6938', trimSh: '#613c1b',
        wainHi: '#c48f5a', wainLight: '#a67242', wainMid: '#7d5029', wainSh: '#523217', wainOut: '#331d0c',
        floorWood: 'cedar', loftWood: 'pine', winStyle: 'oak', finial: '#f5b842', hearthApron: true
      },
      meta: {
        zhName: '橡树西街果园驿站暖屋',
        enName: 'West Oak Orchard Freight House',
        icon: '🌾', color: '#f0a663',
        subtitle: '铃兰清风的燕麦谷袋、果园工具墙、暖石壁炉与旅途歇脚茶座'
      },
      zones: { loft: '二楼驿站暖被阁楼', east: '东侧谷物与工具角', eastIcon: '🌾', main: '暖炉运货起居厅', mainIcon: '🪵' },
      decals: [
        { key: 'stairs_wood_up', x: 120, y: 208 },
        { key: 'cot_rug_oval_gold', x: 252, y: 306 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_amber', x: 208, y: 118, label: '暖阳格纹驿站床' },
        { key: 'cot_wardrobe', x: 288, y: 110, label: '雨披与绳索松木橱' },
        { key: 'cot_fireplace_stone', x: 252, y: 230, label: '鹅卵石乡野壁炉' },
        { key: 'barn_tool_rack', x: 356, y: 230, label: '果园套索与农具架' },
        { key: 'barn_grain_sacks', x: 432, y: 232, label: '丰收燕麦与大麦麻袋' },
        { key: 'aj_cider_barrels', x: 96, y: 294, label: '橡木苹果酒补给桶' },
        { key: 'aj_rocking_chair', x: 170, y: 308, label: '炉边橡木摇椅' },
        { key: 'cot_dining_table', x: 258, y: 308, label: '热派与果茶圆桌' },
        { key: 'aj_wood_chair', x: 314, y: 308, label: '实木梯背椅' },
        { key: 'barn_hay_bale', x: 422, y: 324, label: '金黄捆扎草垛座' },
        { key: 'lamp_floor_warm', x: 64, y: 374 }
      ],
      roomLights: [
        { x: 252, y: 248, r: 98, color: '255, 198, 132', strength: 0.75, flicker: false },
        { x: 408, y: 242, r: 80, color: '255, 224, 168', strength: 0.56, flicker: false }
      ],
      interactables: [
        { id: 't05_sacks', x: 432, y: 238, r: 46, label: '燕麦大麦麻袋', icon: '🌾', bubble: '铃兰清风清晨刚从甜苹果园运回镇区的金黄燕麦和大麦，满满都是阳光谷香！🌾✨', fxKind: 'sparkle', fxColor: '#ffd966' },
        { id: 't05_tools', x: 356, y: 236, r: 44, label: '农具与套索架', icon: '🪢', bubble: '麻绳、木轭和铁铲擦拭得一尘不染，随时准备出发帮邻里搬运货物！🪵', fxKind: 'sparkle', fxColor: '#e6b87a' },
        { id: 't05_cider', x: 96, y: 300, r: 46, label: '苹果酒补给桶', icon: '🍎', bubble: '运完一趟货，从橡木桶里倒出一杯冒着细密泡沫的冰爽苹果汁吧！🍎💛', fxKind: 'heart', fxColor: '#ff8a5b', pickupItem: 'apple' }
      ],
      residents: []
    },

    // 6. house_tudor_06 — C18 镇南薄荷小屋 (莱拉·心弦 Lyra Heartstrings, 邦邦 Bon Bon!)
    {
      id: 'house_tudor_06',
      buildingKey: 'tudor_mint',
      x: 2063, y: 2348, doorX: 2093, doorY: 2356,
      template: 'tudor_townhouse',
      paletteName: 'mint_lyre',
      palette: {
        voidBg: '#152420',
        roofHi: '#7ad4ba', roofMid: '#4ca68f', roofSh: '#2b6b5c',
        wallStyle: 'striped', wallA: '#e3faf3', wallB: '#cef0e6', stripeW: 12,
        timberHi: '#a68763', timberMid: '#73583c', timberSh: '#42301e',
        trimHi: '#f0d8a3', trimMid: '#c4a162', trimSh: '#826534',
        wainHi: '#fff0b8', wainLight: '#e6c97a', wainMid: '#bf9d4d', wainSh: '#876a29', wainOut: '#523e14',
        floorWood: 'maple', loftWood: 'birch', winStyle: 'velvet', finial: '#ffd859', eastStripKind: 'bakery_tile',
        tileA: '#fff9eb', tileB: '#d9f2ea', tileGrout: '#9ec4b8'
      },
      meta: {
        zhName: '莱拉与邦邦的竖琴糖果屋',
        enName: "Lyra & Bon Bon's Harp & Candy House",
        icon: '🎵', color: '#6ee6c2',
        subtitle: '莱拉的鎏金音乐竖琴沙龙、邦邦的手工太妃糖烘焙台与秘密纸条'
      },
      zones: { loft: '二楼薄荷双栖卧阁', east: '邦邦的手工糖果厨房', eastIcon: '🍬', main: '莱拉的金色竖琴沙龙', mainIcon: '🎵' },
      decals: [
        { key: 'stairs_wood_up', x: 120, y: 208 },
        { key: 'cot_rug_oval_sage', x: 214, y: 306 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_sage', x: 206, y: 118, label: '薄荷叶语双人床' },
        { key: 'cot_wardrobe', x: 288, y: 110, label: '演出礼服与围裙衣橱' },
        // 1F Left/Center: Lyra's Harp & Sofa Salon!
        { key: 'cot_harp', x: 210, y: 234, label: '莱拉的鎏金音乐会竖琴' },
        { key: 'cot_fireplace_stone', x: 284, y: 230, label: '薄荷小屋暖石壁炉' },
        { key: 'qs_sofa_teal', x: 106, y: 304, label: '莱拉的标志坐姿青绿沙发' },
        { key: 'cot_dining_table', x: 214, y: 310, label: '手工太妃糖与花茶圆桌' },
        { key: 'cot_cottage_chair', x: 162, y: 312, label: '薄荷彩绘伴奏椅' },
        // 1F East: Bon Bon's Candy Making Counter!
        { key: 'sc_baking_table', x: 408, y: 234, label: '邦邦的手工糖果揉制台' },
        { key: 'sc_mixer_counter', x: 418, y: 312, label: '太妃糖与奶油搅拌台' },
        { key: 'potted_fern', x: 64, y: 374 },
        { key: 'lamp_floor_warm', x: 456, y: 374 }
      ],
      roomLights: [
        { x: 214, y: 290, r: 104, color: '220, 255, 240', strength: 0.70, flicker: false },
        { x: 412, y: 264, r: 92, color: '255, 232, 186', strength: 0.68, flicker: false }
      ],
      interactables: [
        { id: 't06_harp', x: 210, y: 240, r: 44, label: '莱拉的金色竖琴', icon: '🎵', bubble: '轻轻拨动琴弦，清澈如溪水的竖琴乐声流淌开来——谱架上还夹着莱拉画的「长着五根手指的奇妙生物」草图！🎵✨', fxKind: 'sparkle', fxColor: '#6ee6c2' },
        { id: 't06_candy', x: 408, y: 240, r: 48, label: '邦邦的手工糖果台', icon: '🍬', bubble: '邦邦刚拉好的薄荷太妃糖和草莓夹心糖甜而不腻——台面抽屉深处似乎藏着一枚“甜心糖滴特工”徽章！🤫🍬', fxKind: 'heart', fxColor: '#ff96cc', pickupItem: 'cupcake' },
        { id: 't06_sofa', x: 106, y: 310, r: 46, label: '青绿双人沙发', icon: '🛋️', bubble: '沙发一侧被压出了个特别的凹痕——莱拉总喜欢像双足生物一样直挺挺坐在这里发呆！🛋️💚', fxKind: 'sparkle', fxColor: '#ffd966' }
      ],
      residents: []
    },

    // 7. house_tudor_07 — C19 学园街蓝顶小屋 (麻花 Twist, 按键 Button Mash, 羽量 Featherweight!)
    {
      id: 'house_tudor_07',
      buildingKey: 'tudor_blue',
      x: 1879, y: 2516, doorX: 1858, doorY: 2524,
      template: 'tudor_townhouse',
      paletteName: 'cobalt_arcade',
      palette: {
        voidBg: '#161b2e',
        roofHi: '#6b8ce0', roofMid: '#4564b8', roofSh: '#283d7d',
        wallStyle: 'plaster', wallA: '#e3ecfc', wallB: '#d2e0f7',
        timberHi: '#a36e52', timberMid: '#704731', timberSh: '#3d2416',
        trimHi: '#f0828b', trimMid: '#c44b57', trimSh: '#802630',
        wainHi: '#85a6e6', wainLight: '#6386cc', wainMid: '#4667ab', wainSh: '#2d457a', wainOut: '#1c2b4f',
        floorWood: 'birch', loftWood: 'pine', winStyle: 'clear', finial: '#ff667a'
      },
      meta: {
        zhName: '学园街糖果街机与暗房小屋',
        enName: "Twist, Button Mash & Featherweight's Loft",
        icon: '🕹️', color: '#6b9eff',
        subtitle: '按键的复古点唱机与豆袋、麻花的拐杖糖茶桌和羽量的校园时报摄影角'
      },
      zones: { loft: '二楼学园双床阁楼', east: '东侧街机与时报角', eastIcon: '🕹️', main: '学园糖果游乐厅', mainIcon: '🍭' },
      decals: [
        { key: 'stairs_wood_up', x: 120, y: 208 },
        { key: 'rug_pastel_check', x: 264, y: 304 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_blue', x: 204, y: 118, label: '蓝格冒险单人床' },
        { key: 'aj_ab_bed', x: 288, y: 116, label: '糖果蝴蝶结小床' },
        { key: 'sch_bookshelf', x: 214, y: 228, label: '校园小马时报归档架' },
        { key: 'cmc_toy_chest', x: 294, y: 230, label: '按键的游戏卡带百宝箱' },
        { key: 'bowl_jukebox', x: 382, y: 232, label: '复古霓虹音乐街机点唱机' },
        { key: 'cmc_scooter', x: 444, y: 234, label: '校园记者速递滑板车' },
        { key: 'cmc_beanbag_red', x: 96, y: 296, label: '红色游戏豆袋懒人座' },
        { key: 'cmc_beanbag_purple', x: 146, y: 296, label: '紫色星光豆袋懒人座' },
        { key: 'sc_cafe_chair', x: 218, y: 308, label: '薄荷粉甜品椅' },
        { key: 'sc_cafe_table', x: 264, y: 308, label: '麻花的薄荷拐杖糖圆桌' },
        { key: 'sc_cafe_chair', x: 310, y: 308, label: '薄荷粉甜品椅' },
        { key: 'potted_fern', x: 448, y: 374 },
        { key: 'lamp_floor_warm', x: 64, y: 374 }
      ],
      roomLights: [
        { x: 382, y: 244, r: 96, color: '140, 212, 255', strength: 0.72, flicker: false },
        { x: 264, y: 304, r: 94, color: '255, 222, 236', strength: 0.62, flicker: false }
      ],
      interactables: [
        { id: 't07_juke', x: 382, y: 238, r: 46, label: '复古霓虹点唱机', icon: '🕹️', bubble: '按键刚在这台机子上刷新了《喜悦冒险》最高纪录，8-bit 电子芯片旋律欢快响起！🕹️🎶', fxKind: 'confetti', fxColor: '#6b9eff' },
        { id: 't07_candy', x: 264, y: 314, r: 46, label: '麻花的拐杖糖桌', icon: '🍭', bubble: '麻花亲手拧出的红白薄荷拐杖糖清凉又酥脆，顺手尝了一块小点心！🍬✨', fxKind: 'sparkle', fxColor: '#ff8cc8', pickupItem: 'cupcake' },
        { id: 't07_press', x: 214, y: 234, r: 46, label: '小马时报档案架', icon: '📷', bubble: '羽量整理着《小马谷校园时报》的头条照片——这次可全是温暖正能量的好新闻！📸📰', fxKind: 'sparkle', fxColor: '#ffd966' }
      ],
      residents: []
    },

    // 8. house_tudor_08 — C22 东市薄荷小筑 (风铃画笔|果酱手作人, 银铃星灯|手工织布师)
    {
      id: 'house_tudor_08',
      buildingKey: 'tudor_mint',
      x: 3092, y: 2603, doorX: 3122, doorY: 2611,
      template: 'tudor_townhouse',
      paletteName: 'sage_textile',
      palette: {
        voidBg: '#17241e',
        roofHi: '#85c49e', roofMid: '#599672', roofSh: '#346348',
        wallStyle: 'sage', wallA: '#d4ebdc', wallB: '#c2e0cd',
        timberHi: '#9e724d', timberMid: '#6b492e', timberSh: '#3d2817',
        trimHi: '#d9b584', trimMid: '#a37c4d', trimSh: '#664a28',
        wainHi: '#8ab8a8', wainLight: '#699988', wainMid: '#4c7869', wainSh: '#315448', wainOut: '#1e362e',
        floorWood: 'cedar', loftWood: 'maple', winStyle: 'velvet', finial: '#9ef0c8', wallVines: true
      },
      meta: {
        zhName: '东市织布缝纫与果香小筑',
        enName: 'East Market Loom & Stitch House',
        icon: '🧵', color: '#78d9ad',
        subtitle: '银铃星灯的手工织布缝纫工坊、彩色丝绸布匹柜与风铃茶窗'
      },
      zones: { loft: '二楼织布绣品卧阁', east: '东窗缝纫与试衣角', eastIcon: '🧵', main: '织艺与丝绸起居厅', mainIcon: '🪡' },
      decals: [
        { key: 'stairs_wood_up', x: 120, y: 208 },
        { key: 'rug_floral_meadow', x: 264, y: 304 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_sage', x: 208, y: 118, label: '森系刺绣单人床' },
        { key: 'cot_wardrobe', x: 288, y: 110, label: '手工亚麻成衣橱' },
        { key: 'cb_fabric_shelf', x: 244, y: 228, label: '彩线与手工织布匹架' },
        { key: 'cb_sewing_desk', x: 382, y: 234, label: '银铃星灯的木制缝纫工作台' },
        { key: 'cb_mannequin_violet', x: 448, y: 234, label: '手工披风裁剪人台' },
        { key: 'qs_armchair_plush', x: 96, y: 298, label: '织花绒布靠背椅' },
        { key: 'cot_dining_table', x: 264, y: 308, label: '风铃茶点与针线圆桌' },
        { key: 'cot_cottage_chair', x: 320, y: 308, label: '彩绘织布匠木椅' },
        { key: 'potted_fern', x: 64, y: 374 },
        { key: 'lamp_floor_warm', x: 454, y: 374 }
      ],
      roomLights: [
        { x: 382, y: 244, r: 92, color: '255, 236, 194', strength: 0.68, flicker: false },
        { x: 264, y: 308, r: 92, color: '220, 250, 224', strength: 0.60, flicker: false }
      ],
      interactables: [
        { id: 't08_sew', x: 382, y: 240, r: 48, label: '手工缝纫工作台', icon: '🧵', bubble: '银铃星灯在细密地缝制东市秋日围巾，彩线轴和银色顶针整齐排成一列！🧵✨', fxKind: 'sparkle', fxColor: '#78d9ad' },
        { id: 't08_fabric', x: 244, y: 234, r: 46, label: '织布与丝绸架', icon: '🧶', bubble: '薄荷绿亚麻、琥珀棉布与手染花纹锦缎层层叠叠，触感柔软得像云朵！🧶💛', fxKind: 'heart', fxColor: '#b5f5d4' }
      ],
      residents: []
    },

    // 9. house_tudor_09 — C25 精品街薰衣草音乐屋 (黑胶音符 Vinyl Scratch, 奥克塔维娅 Octavia Melody!!)
    {
      id: 'house_tudor_09',
      buildingKey: 'tudor_lavender',
      x: 2279, y: 3086, doorX: 2280, doorY: 3094,
      template: 'tudor_townhouse',
      paletteName: 'violet_duet',
      palette: {
        voidBg: '#171224',
        roofHi: '#9b7ec9', roofMid: '#6e529e', roofSh: '#422c69',
        wallStyle: 'striped', wallA: '#ebe2f5', wallB: '#d8c9eb', stripeW: 10,
        timberHi: '#756680', timberMid: '#4c3f57', timberSh: '#281f30',
        trimHi: '#d4b8e8', trimMid: '#8a6ba3', trimSh: '#4f3866',
        wainHi: '#596a8c', wainLight: '#3f4f70', wainMid: '#2c3954', wainSh: '#1c2538', wainOut: '#121724',
        floorWood: 'walnut', loftWood: 'plum_oak', loftFloorKind: 'velvet_carpet',
        carpetBase: '#5d3f7a', carpetHi: '#6f4e8f', carpetSh: '#462d5e', carpetTrim: '#ffd859', carpetOut: '#2b193d',
        winStyle: 'stained', finial: '#4de6ff', eastStripKind: 'diamond_marble',
        tileA: '#262e42', tileB: '#35415e', tileGrout: '#4de6ff', tileGold: '#ff59b8'
      },
      meta: {
        zhName: '奥克塔维娅与黑胶的古典电音双拼寓所',
        enName: "Octavia & Vinyl's Classical-EDM Flat",
        icon: '🎻', color: '#75d8ff',
        subtitle: '左半厅古典大提琴沙龙、右半厅霓虹电音 DJ 打碟台——两种音乐的奇妙合鸣'
      },
      zones: { loft: '二楼古典与电音双卧阁', east: '黑胶的霓虹 DJ 混音区', eastIcon: '🎧', main: '奥克塔维娅古典琴厅', mainIcon: '🎻' },
      decals: [
        { key: 'stairs_violet_up', x: 120, y: 208 },
        { key: 'rug_velvet_royal', x: 214, y: 310 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        // 2F Loft: Octavia's rose bed + Vinyl's electric-blue bed!
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_rose', x: 204, y: 118, label: '奥克塔维娅的优雅丝绒床' },
        { key: 'cot_bed_blue', x: 288, y: 118, label: '黑胶音符的电音蓝卧床' },
        // 1F Left/Center: Octavia's Classical Corner!
        { key: 'cot_cello_stand', x: 214, y: 234, label: '奥克塔维娅的红木大提琴与谱架' },
        { key: 'qs_sofa_royal', x: 108, y: 306, label: '酒红丝绒古典听音沙发' },
        { key: 'cot_cottage_chair', x: 186, y: 310, label: '古典演奏伴奏椅' },
        { key: 'cot_dining_table', x: 242, y: 310, label: '下午茶与黑胶唱片圆桌' },
        // 1F East: Vinyl Scratch's Neon EDM Booth!
        { key: 'cot_dj_booth', x: 408, y: 236, label: '黑胶音符的霓虹双碟 DJ 台' },
        { key: 'bowl_jukebox', x: 438, y: 316, label: '低音炮霓虹点唱机' },
        { key: 'potted_fern', x: 64, y: 374 },
        { key: 'lamp_floor_warm', x: 368, y: 374 }
      ],
      roomLights: [
        { x: 408, y: 254, r: 106, color: '85, 220, 255', strength: 0.80, flicker: true },
        { x: 210, y: 294, r: 98, color: '255, 214, 178', strength: 0.68, flicker: false }
      ],
      interactables: [
        { id: 't09_cello', x: 214, y: 240, r: 46, label: '红木大提琴与乐谱架', icon: '🎻', bubble: '醇厚优雅的巴洛克大提琴旋律在左半厅回荡——乐谱边缘还写着奥克塔维娅的便签：「黑胶，音量请调小两格！」🎻✨', fxKind: 'sparkle', fxColor: '#ffd485' },
        { id: 't09_dj', x: 408, y: 242, r: 50, label: '霓虹双碟 DJ 打碟台', icon: '🎧', bubble: 'WUB-WUB-WUB!! 🎧⚡ 黑胶音符把古典大提琴采样混进了电音节拍里，全场瞬间燃炸！', fxKind: 'confetti', fxColor: '#4de6ff' },
        { id: 't09_sofa', x: 108, y: 312, r: 46, label: '古典丝绒沙发', icon: '🎶', bubble: '大提琴的低音与合成器的电光交织——第100集同居合奏的灵感就是在这里诞生的！🎶💖', fxKind: 'heart', fxColor: '#ff70c8' }
      ],
      residents: []
    },

    // 10. house_tudor_10 — C27 学园南薰衣草屋 (+ 认证特丽克西 trixie!!)
    {
      id: 'house_tudor_10',
      buildingKey: 'tudor_lavender',
      x: 2009, y: 3120, doorX: 2010, doorY: 3128,
      template: 'tudor_townhouse',
      paletteName: 'starlight_magic',
      palette: {
        voidBg: '#150d26',
        roofHi: '#9b64e0', roofMid: '#6d3ab5', roofSh: '#3f1b75',
        wallStyle: 'striped', wallA: '#dcd0f7', wallB: '#c5b0f0', stripeW: 14,
        timberHi: '#8a66b3', timberMid: '#583880', timberSh: '#2e1a4a',
        trimHi: '#ffe078', trimMid: '#d4a332', trimSh: '#8a6316',
        wainHi: '#ffe680', wainLight: '#a675db', wainMid: '#7647ad', wainSh: '#4a2678', wainOut: '#2a124a',
        floorWood: 'plum_oak', loftFloorKind: 'velvet_carpet',
        carpetBase: '#623799', carpetHi: '#7848b5', carpetSh: '#472473', carpetTrim: '#ffd859', carpetOut: '#2b134a',
        winStyle: 'stained', finial: '#ffe875', eastStripKind: 'diamond_marble',
        tileA: '#f2e8ff', tileB: '#d1b8f5', tileGrout: '#9670cc', tileGold: '#ffd859'
      },
      meta: {
        zhName: '特丽克西的星月魔术寓所',
        enName: "Trixie's Great & Powerful Magic Townhouse",
        icon: '🎩', color: '#c482ff',
        subtitle: '伟大而全能的特丽克西的星月魔术箱、戏法魔镜、烟花礼帽与贵妃榻'
      },
      zones: { loft: '二楼星光梳妆卧阁', east: '东侧魔术排练舞台', eastIcon: '✨', main: '伟大而全能的魔术厅', mainIcon: '🎩' },
      decals: [
        { key: 'stairs_violet_up', x: 120, y: 208 },
        { key: 'rug_star_purple', x: 264, y: 304 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_rose', x: 204, y: 118, label: '星月丝绒华丽床' },
        { key: 'cb_gem_vanity', x: 288, y: 114, label: '鎏金魔术师梳妆台' },
        { key: 'joke_magic_mirror', x: 214, y: 230, label: '戏法哈哈魔镜' },
        { key: 'joke_jack_box', x: 288, y: 232, label: '惊喜小丑烟花盒' },
        { key: 'cot_magic_trunk', x: 408, y: 234, label: '特丽克西的星月魔术大箱与斗篷架' },
        { key: 'cb_fainting_couch', x: 108, y: 306, label: '戏剧性登场紫绒贵妃榻' },
        { key: 'lib_star_cushion', x: 214, y: 312, label: '星月观众紫坐垫' },
        { key: 'lib_star_cushion_pink', x: 318, y: 312, label: '星光粉丝粉坐垫' },
        { key: 'lib_podium', x: 422, y: 316, label: '魔术剧本讲台' },
        { key: 'lamp_floor_warm', x: 64, y: 374 },
        { key: 'lamp_floor_warm', x: 454, y: 374 }
      ],
      roomLights: [
        { x: 408, y: 244, r: 102, color: '215, 145, 255', strength: 0.78, flicker: true },
        { x: 264, y: 304, r: 96, color: '240, 200, 255', strength: 0.68, flicker: false }
      ],
      interactables: [
        { id: 't10_trunk', x: 408, y: 240, r: 50, label: '特丽克西的星月魔术箱', icon: '🎩', bubble: '砰——！一团闪耀着星光的紫烟腾空而起，特丽克西的尖顶星月帽里蹦出一束烟花彩带！🎩✨', fxKind: 'confetti', fxColor: '#c482ff' },
        { id: 't10_mirror', x: 214, y: 236, r: 44, label: '戏法魔镜', icon: '🪞', bubble: '镜子里映出披风猎猎作响的帅气身影——每天出门前都要对着镜子练习三次霸气亮相！✨', fxKind: 'sparkle', fxColor: '#8cd9ff' },
        { id: 't10_couch', x: 108, y: 312, r: 48, label: '紫绒贵妃榻', icon: '🌙', bubble: '伟大而全能的特丽克西每次巡演归来，都会优雅地仰靠在贵妃榻上构思下一场压轴戏法！🌙💜', fxKind: 'heart', fxColor: '#e085ff' }
      ],
      residents: [
        { charId: 'trixie', x: 332, y: 274, facingRight: false, homeZoneName: '特丽克西的星月魔术寓所' }
      ]
    },

    // 11. house_tudor_11 — C32 镇南香料美食暖屋 (藏红花马萨拉 Saffron Masala, 芫荽孜然 Coriander Cumin!)
    {
      id: 'house_tudor_11',
      buildingKey: 'tudor_peach',
      x: 2581, y: 3177, doorX: 2560, doorY: 3185,
      template: 'tudor_townhouse',
      paletteName: 'saffron_spice',
      palette: {
        voidBg: '#261410',
        roofHi: '#f09c48', roofMid: '#c96c24', roofSh: '#803d0e',
        wallStyle: 'plaster', wallA: '#fce6bd', wallB: '#f2d49d',
        timberHi: '#ad5e3b', timberMid: '#7a3920', timberSh: '#471d0e',
        trimHi: '#f0c46c', trimMid: '#bf8834', trimSh: '#7a5018',
        wainHi: '#e06652', wainLight: '#bd4535', wainMid: '#942e23', wainSh: '#611913', wainOut: '#3d0e0a',
        floorWood: 'mahogany', loftWood: 'cedar', winStyle: 'velvet', finial: '#ffd859', eastStripKind: 'terracotta'
      },
      meta: {
        zhName: '藏红花与芫荽的香料美食暖屋',
        enName: "Saffron & Coriander's Tasty Treat House",
        icon: '🍛', color: '#ffab47',
        subtitle: '藏红花马萨拉的异域香料研磨桌、香料瓶墙与红砖暖灶美食客厅'
      },
      zones: { loft: '二楼藏红花丝绸卧阁', east: '东侧异域香料厨房', eastIcon: '🌶️', main: '美味香料品尝厅', mainIcon: '🍛' },
      decals: [
        { key: 'stairs_wood_up', x: 120, y: 208 },
        { key: 'zec_tribal_rug', x: 252, y: 306 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_amber', x: 208, y: 118, label: '藏红花金纹暖被床' },
        { key: 'cot_wardrobe', x: 288, y: 110, label: '异域绸缎围裙衣橱' },
        { key: 'zec_potion_shelf', x: 220, y: 228, label: '百味干香料与咖喱罐架' },
        { key: 'cot_kitchen_sink', x: 300, y: 228, label: '香料备菜铜壶水槽' },
        { key: 'aj_kitchen_stove', x: 408, y: 232, label: '慢炖香料咖喱铁炉' },
        { key: 'zec_mortar_table', x: 104, y: 298, label: '石臼手磨藏红花香辛桌' },
        { key: 'zec_herb_cushion', x: 162, y: 310, label: '藏红花编织坐垫' },
        { key: 'cafe_bistro_table', x: 252, y: 308, label: '香料馕饼品尝桌' },
        { key: 'cafe_booth_bench', x: 416, y: 312, label: '绯红绒面品膳卡座' },
        { key: 'lamp_floor_warm', x: 64, y: 374 },
        { key: 'potted_fern', x: 454, y: 374 }
      ],
      roomLights: [
        { x: 408, y: 244, r: 96, color: '255, 186, 108', strength: 0.78, flicker: true },
        { x: 252, y: 306, r: 94, color: '255, 214, 145', strength: 0.66, flicker: false }
      ],
      interactables: [
        { id: 't11_mortar', x: 104, y: 304, r: 46, label: '石臼香料研磨桌', icon: '🌶️', bubble: '藏红花、豆蔻、孜然与丁香在石臼里磨出令人垂涎的浓郁辛香，连路过的小马都忍不住停下脚步！🍛✨', fxKind: 'sparkle', fxColor: '#ffab47' },
        { id: 't11_shelf', x: 220, y: 234, r: 46, label: '百味香料罐架', icon: '🫙', bubble: '芫荽孜然自豪地珍藏着从坎特洛特美食街带回来的三十二种秘制香料！✨💛', fxKind: 'heart', fxColor: '#ffd966' },
        { id: 't11_stove', x: 408, y: 238, r: 48, label: '慢炖香料铁炉', icon: '🔥', bubble: '锅里咕嘟咕嘟炖着香气扑鼻的莲花烤饼与甜辣豆泥，这就是幸福的味道！🔥🍲', fxKind: 'sparkle', fxColor: '#ff7043' }
      ],
      residents: []
    },

    // 12. house_tudor_12 — C35 白尾林奶油木屋 (微风绒球|马车修缮师, 琉璃小舟|镇区邮差, 海盐书签|果酱手作人...)
    {
      id: 'house_tudor_12',
      buildingKey: 'tudor_cream',
      x: 4093, y: 1273, doorX: 4093, doorY: 1281,
      template: 'tudor_townhouse',
      paletteName: 'birch_autumn',
      palette: {
        voidBg: '#241a12',
        roofHi: '#d98a4a', roofMid: '#ad6128', roofSh: '#6e3914',
        wallStyle: 'plaster', wallA: '#fcf3e1', wallB: '#f0e2c9',
        timberHi: '#a66e3c', timberMid: '#734722', timberSh: '#40240e',
        trimHi: '#e6b87a', trimMid: '#b58046', trimSh: '#734b22',
        wainHi: '#d4864a', wainLight: '#b56a33', wainMid: '#8c4d20', wainSh: '#5c2f10', wainOut: '#381b08',
        floorWood: 'honey', loftWood: 'pine', winStyle: 'oak', finial: '#f5a642', hearthApron: true
      },
      meta: {
        zhName: '白尾林邮驿与木艺奶油屋',
        enName: 'Whitetail Carriage & Post House',
        icon: '🍂', color: '#eb9d54',
        subtitle: '白尾林边的马车木工修缮台、行囊手推车、暖石壁炉与果香茶桌'
      },
      zones: { loft: '二楼秋叶桦木卧阁', east: '东侧马车木工角', eastIcon: '🪵', main: '白尾林暖炉驿厅', mainIcon: '🍂' },
      decals: [
        { key: 'stairs_wood_up', x: 120, y: 208 },
        { key: 'cot_rug_oval_gold', x: 256, y: 306 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_amber', x: 208, y: 118, label: '秋日暖阳绗缝床' },
        { key: 'sch_coat_rack', x: 288, y: 110, label: '邮差披风与围巾架' },
        { key: 'cot_fireplace_stone', x: 252, y: 230, label: '白尾林石砌暖炉' },
        { key: 'barn_workbench', x: 406, y: 234, label: '微风绒球的马车修缮木工台' },
        { key: 'trn_luggage_cart', x: 102, y: 298, label: '琉璃小舟的黄铜邮包推车' },
        { key: 'aj_wood_chair', x: 214, y: 308, label: '桦木乡野椅' },
        { key: 'cot_dining_table', x: 258, y: 308, label: '海盐书签的果酱点心桌' },
        { key: 'cot_cottage_chair', x: 304, y: 308, label: '彩绘茶座椅' },
        { key: 'potted_fern', x: 444, y: 324 },
        { key: 'lamp_floor_warm', x: 64, y: 374 },
        { key: 'lamp_floor_warm', x: 454, y: 374 }
      ],
      roomLights: [
        { x: 252, y: 248, r: 96, color: '255, 204, 138', strength: 0.74, flicker: false },
        { x: 406, y: 246, r: 86, color: '255, 224, 174', strength: 0.58, flicker: false }
      ],
      interactables: [
        { id: 't12_cart', x: 102, y: 304, r: 46, label: '黄铜邮包推车', icon: '🧳', bubble: '推车里码着发往白尾林落叶径各家的包裹和信件，明天一早就要出发派送！✉️🍂', fxKind: 'sparkle', fxColor: '#ffd966' },
        { id: 't12_work', x: 406, y: 240, r: 48, label: '马车修缮木工台', icon: '🔨', bubble: '刨花卷曲如金色缎带，刚修好的车轮辐条结实又顺滑，能跑遍整个小马谷！🪵✨', fxKind: 'sparkle', fxColor: '#eb9d54' }
      ],
      residents: []
    },

    // 13. house_tudor_13 — C38 东岸晴雨云翼小屋 (雨滴 Raindrops, 踢云 Cloud Kicker, 花开 Blossomforth!)
    {
      id: 'house_tudor_13',
      buildingKey: 'tudor_cream',
      x: 3521, y: 1642, doorX: 3521, doorY: 1650,
      template: 'tudor_townhouse',
      paletteName: 'cloud_pastel',
      palette: {
        voidBg: '#172230',
        roofHi: '#9ad6f7', roofMid: '#68b0de', roofSh: '#3d79a8',
        wallStyle: 'striped', wallA: '#f5fbff', wallB: '#e3f3fc', stripeW: 14,
        timberHi: '#c4a682', timberMid: '#947654', timberSh: '#5c462e',
        trimHi: '#fff3c4', trimMid: '#d9be78', trimSh: '#947a3f',
        wainHi: '#a6e0f5', wainLight: '#7cc5e3', wainMid: '#56a2c4', wainSh: '#367594', wainOut: '#204b61',
        floorWood: 'birch', loftWood: 'maple', winStyle: 'clear', finial: '#75e8ff'
      },
      meta: {
        zhName: '雨滴与花开的晴雨云翼小屋',
        enName: "Raindrops & Blossomforth's Sky Loft",
        icon: '⛅', color: '#75d4ff',
        subtitle: '降雨调度飞马的云朵沙袋、蓬松云端软榻、花开的花艺架与晴空奖杯柜'
      },
      zones: { loft: '二楼晴空云朵卧阁', east: '东窗赏花品茶角', eastIcon: '🌸', main: '云翼飞马起居厅', mainIcon: '⛅' },
      decals: [
        { key: 'stairs_cloud_up', x: 120, y: 208 },
        { key: 'rug_cloud_rainbow', x: 264, y: 304 },
        { key: 'rd_wonderbolts_poster', x: 252, y: 184 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_blue', x: 208, y: 118, label: '晴空云朵蓝拼布床' },
        { key: 'rd_trophy_shelf', x: 288, y: 110, label: '飞马天气调度荣誉架' },
        { key: 'rd_weather_bag', x: 224, y: 234, label: '雨滴的雷云沙袋与护目镜架' },
        { key: 'fs_flower_shelf', x: 376, y: 230, label: '花开的四季鲜花木架' },
        { key: 'potted_fern', x: 444, y: 232 },
        { key: 'rd_cloud_lounger', x: 108, y: 304, label: '踢云的蓬松云朵软榻' },
        { key: 'fs_tea_table', x: 264, y: 306, label: '雨后清茶小圆桌' },
        { key: 'cot_cottage_chair', x: 320, y: 308, label: '天蓝绘漆木椅' },
        { key: 'fs_birdhouse_stand', x: 432, y: 316, label: '林间歌鸟木屋架' },
        { key: 'lamp_floor_warm', x: 64, y: 374 },
        { key: 'potted_fern', x: 454, y: 374 }
      ],
      roomLights: [
        { x: 264, y: 294, r: 106, color: '214, 240, 255', strength: 0.72, flicker: false },
        { x: 404, y: 250, r: 88, color: '255, 242, 206', strength: 0.62, flicker: false }
      ],
      interactables: [
        { id: 't13_bag', x: 224, y: 240, r: 44, label: '雷云训练沙袋', icon: '⚡', bubble: '嘭嘭两记凌空飞踢！雨滴和踢云每天出门前都会拿云朵沙袋热身，确保下午三点的阵雨分秒不差！⛅⚡', fxKind: 'sparkle', fxColor: '#75e8ff' },
        { id: 't13_flowers', x: 376, y: 236, r: 46, label: '花开的鲜花架', icon: '🌸', bubble: '花开在窗边摆满刚采下的樱瓣与雏菊，每逢细雨过后屋里都飘着青草与花香！🌸✨', fxKind: 'heart', fxColor: '#ffb3d6', pickupItem: 'flower' }
      ],
      residents: []
    },

    // 14. house_tudor_14 — C40 东岸青碧水岸屋 (云迹 Vapor Trail, 天刺 Sky Stinger!)
    {
      id: 'house_tudor_14',
      buildingKey: 'tudor_mint',
      x: 3537, y: 2496, doorX: 3567, doorY: 2504,
      template: 'tudor_townhouse',
      paletteName: 'aqua_aviator',
      palette: {
        voidBg: '#122229',
        roofHi: '#6bc4d4', roofMid: '#3d94a8', roofSh: '#215c6e',
        wallStyle: 'plaster', wallA: '#daf5f7', wallB: '#c5ebef',
        timberHi: '#6b8599', timberMid: '#465e73', timberSh: '#253545',
        trimHi: '#bfe8f0', trimMid: '#7cb5c2', trimSh: '#467482',
        wainHi: '#75bcc9', wainLight: '#549aa8', wainMid: '#3a7885', wainSh: '#24525c', wainOut: '#15333b',
        floorWood: 'driftwood', loftWood: 'birch', winStyle: 'clear', finial: '#ffd859'
      },
      meta: {
        zhName: '云迹与天刺的飞马特训水岸屋',
        enName: "Vapor Trail & Sky Stinger's Flight House",
        icon: '🪽', color: '#5ce1e6',
        subtitle: '奇迹闪电新锐搭档的飞行奖杯架、无畏天马书架与青碧双人阁楼'
      },
      zones: { loft: '二楼青碧双翼卧阁', east: '东侧特训荣誉墙', eastIcon: '🏆', main: '水岸飞行员客厅', mainIcon: '🪽' },
      decals: [
        { key: 'stairs_cloud_up', x: 120, y: 208 },
        { key: 'cot_rug_oval_blue', x: 258, y: 306 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_blue', x: 204, y: 118, label: '天刺的疾速碧蓝卧床' },
        { key: 'cot_bed_sage', x: 288, y: 118, label: '云迹的轻盈青碧卧床' },
        { key: 'rd_daring_do_shelf', x: 214, y: 228, label: '飞行战术与冒险小说架' },
        { key: 'rd_trophy_shelf', x: 294, y: 228, label: '奇迹闪电学院荣誉奖杯柜' },
        { key: 'rd_weather_bag', x: 408, y: 234, label: '疾速俯冲云袋与风镜架' },
        { key: 'qs_sofa_teal', x: 106, y: 304, label: '青碧水岸休息沙发' },
        { key: 'bowl_diner_table', x: 258, y: 308, label: '航线复盘与能量餐桌' },
        { key: 'cot_cottage_chair', x: 316, y: 308, label: '水岸轻木椅' },
        { key: 'lib_telescope', x: 438, y: 316, label: '河岸风向观测镜' },
        { key: 'potted_fern', x: 64, y: 374 },
        { key: 'lamp_floor_warm', x: 454, y: 374 }
      ],
      roomLights: [
        { x: 264, y: 292, r: 100, color: '198, 245, 255', strength: 0.68, flicker: false },
        { x: 408, y: 244, r: 86, color: '255, 236, 186', strength: 0.60, flicker: false }
      ],
      interactables: [
        { id: 't14_trophy', x: 294, y: 234, r: 46, label: '学院荣誉奖杯柜', icon: '🏆', bubble: '陈列着云迹和天刺在奇迹闪电学院并肩赢得的双人编队银翼奖章——彼此信任才能飞得更高！🪽✨', fxKind: 'sparkle', fxColor: '#ffd859' },
        { id: 't14_bag', x: 408, y: 240, r: 44, label: '特训沙袋与风镜', icon: '🥽', bubble: '天刺的护目镜和云迹的气流笔记就挂在这里，今天也在练习完美尾流编队！💨', fxKind: 'sparkle', fxColor: '#5ce1e6' }
      ],
      residents: []
    },

    // 15. house_tudor_15 — C42 柔柔林边奶油屋 (榛果月影|石桥泥瓦匠)
    {
      id: 'house_tudor_15',
      buildingKey: 'tudor_cream',
      x: 4072, y: 1972, doorX: 4072, doorY: 1980,
      template: 'tudor_townhouse',
      paletteName: 'terracotta_kiln',
      palette: {
        voidBg: '#241914',
        roofHi: '#d4825d', roofMid: '#a85a38', roofSh: '#6b331b',
        wallStyle: 'plaster', wallA: '#f7eee0', wallB: '#ebdec8',
        timberHi: '#9e704c', timberMid: '#6e4a2f', timberSh: '#3d2616',
        trimHi: '#deb385', trimMid: '#ad7d50', trimSh: '#6e4b2c',
        wainHi: '#d98a64', wainLight: '#ba6c49', wainMid: '#944f32', wainSh: '#63301c', wainOut: '#3d1b0e',
        floorWood: 'ash', loftWood: 'honey', winStyle: 'oak', finial: '#e68c54', hearthApron: true, wallVines: true
      },
      meta: {
        zhName: '林边陶艺拉坯与石匠小筑',
        enName: "Woodland Potter & Mason's Townhouse",
        icon: '🏺', color: '#e68c5c',
        subtitle: '榛果月影的旋转陶艺拉坯盘、釉面陶罐、暖石壁炉与林边歌鸟架'
      },
      zones: { loft: '二楼陶艺草图卧阁', east: '东窗拉坯陶艺坊', eastIcon: '🏺', main: '石匠暖炉起居厅', mainIcon: '🪨' },
      decals: [
        { key: 'stairs_wood_up', x: 120, y: 208 },
        { key: 'cot_rug_oval_sage', x: 256, y: 306 },
        { key: 'door_mat_exit', x: 264, y: 400 }
      ],
      props: [
        { key: 'lamp_floor_warm', x: 74, y: 106 },
        { key: 'cot_bed_amber', x: 208, y: 118, label: '陶土暖阳绗缝床' },
        { key: 'cot_wardrobe', x: 288, y: 110, label: '石匠工具与工装橱' },
        { key: 'cot_fireplace_stone', x: 252, y: 230, label: '手工砌筑鹅卵石壁炉' },
        { key: 'cot_potter_wheel', x: 406, y: 236, label: '脚踏旋转陶艺拉坯机与彩陶罐' },
        { key: 'fs_birdhouse_stand', x: 96, y: 292, label: '林边歌鸟木屋架' },
        { key: 'aj_rocking_chair', x: 168, y: 310, label: '暖炉旁实木摇椅' },
        { key: 'cot_dining_table', x: 258, y: 308, label: '陶杯与苹果派圆桌' },
        { key: 'aj_wood_chair', x: 314, y: 308, label: '原木梯背椅' },
        { key: 'cot_rock_cabinet', x: 426, y: 314, label: '桥石样本与釉料陈列柜' },
        { key: 'potted_fern', x: 64, y: 374 },
        { key: 'lamp_floor_warm', x: 454, y: 374 }
      ],
      roomLights: [
        { x: 252, y: 248, r: 96, color: '255, 198, 134', strength: 0.74, flicker: false },
        { x: 406, y: 246, r: 86, color: '255, 226, 184', strength: 0.60, flicker: false }
      ],
      interactables: [
        { id: 't15_wheel', x: 406, y: 242, r: 46, label: '脚踏陶艺拉坯机', icon: '🏺', bubble: '脚踏石轮平稳旋转，湿润的红黏土在掌心缓缓塑成一只优雅的湖蓝釉花瓶！🏺✨', fxKind: 'sparkle', fxColor: '#5ce1e6' },
        { id: 't15_hearth', x: 252, y: 236, r: 46, label: '鹅卵石壁炉', icon: '🔥', bubble: '这座严丝合缝的河石壁炉，是石桥泥瓦匠榛果月影亲手一砖一石垒出来的得意之作！🪨🔥', fxKind: 'heart', fxColor: '#ffad66' },
        { id: 't15_birds', x: 96, y: 298, r: 44, label: '林边歌鸟木屋', icon: '🐦', bubble: '紧邻柔柔的林边草地，每天清晨都有知更鸟飞来窗台轻声报晓！🐦🌿', fxKind: 'heart', fxColor: '#8ce880' }
      ],
      residents: []
    },

    // =========================================================================
    // GROUP B: 8 LOFT COTTAGES (loft_cottage, 500 x 420)
    // =========================================================================

    // 16. house_cot_01 — C01 西北琥珀阁楼 (云杉茶盏|果酱手作人, 海盐云羽|书店装帧师, 鸢尾茶盏|乐谱抄写员)
    {
      id: 'house_cot_01',
      buildingKey: 'cottage_amber_loft',
      x: 1674, y: 874, doorX: 1648, doorY: 882,
      template: 'loft_cottage',
      paletteName: 'amber_parchment',
      palette: {
        voidBg: '#22170e',
        roofHi: '#ebae54', roofMid: '#c4832c', roofSh: '#7d4e14',
        wallStyle: 'plaster', wallA: '#fcf0d2', wallB: '#f2e0ba',
        timberHi: '#a6703d', timberMid: '#704722', timberSh: '#3d240f',
        trimHi: '#e6bc78', trimMid: '#b58643', trimSh: '#735021',
        wainHi: '#a3b376', wainLight: '#829459', wainMid: '#63753f', wainSh: '#425228', wainOut: '#283316',
        floorWood: 'walnut', alcoveFloorKind: 'velvet_carpet',
        carpetBase: '#7d5b34', carpetHi: '#946e42', carpetSh: '#614424', carpetTrim: '#f0c854', carpetOut: '#3d2812',
        winStyle: 'oak', finial: '#ffd859'
      },
      meta: {
        zhName: '琥珀装帧与乐谱抄写阁楼',
        enName: 'Amber Bookbinding & Score Loft',
        icon: '✒️', color: '#f2b857',
        subtitle: '海盐云羽的古籍装帧墨水柜、鸢尾茶盏的乐谱抄写讲台与琥珀东厢书阁'
      },
      zones: { loft: '北侧装帧卧区', east: '东翼鹅毛笔抄写阁', eastIcon: '✒️', main: '琥珀羊皮纸主厅', mainIcon: '📜' },
      decals: [
        { key: 'cot_rug_oval_gold', x: 192, y: 248 },
        { key: 'door_mat_exit', x: 192, y: 382 }
      ],
      props: [
        { key: 'cot_bed_amber', x: 96, y: 146, label: '琥珀暖阳单人床' },
        { key: 'lib_bookshelf_short', x: 192, y: 132, label: '古籍装帧与丝线样本架' },
        { key: 'qs_quill_barrels', x: 288, y: 136, label: '彩色鹅毛笔木桶架' },
        { key: 'qs_ink_counter', x: 108, y: 246, label: '装帧裁纸与墨水工作台' },
        { key: 'qs_armchair_plush', x: 214, y: 252, label: '绒面高背阅览扶手椅' },
        { key: 'cot_cottage_chair', x: 292, y: 254, label: '抄写员彩绘木椅' },
        // East Reading/Craft Alcove (x: 356..456, y: 184..326)
        { key: 'lib_podium', x: 408, y: 210, label: '鸢尾茶盏的乐谱手抄台' },
        { key: 'lib_book_stack', x: 438, y: 286, label: '待装帧乐谱书稿堆' },
        { key: 'lamp_floor_warm', x: 64, y: 354 },
        { key: 'potted_fern', x: 318, y: 354 }
      ],
      roomLights: [
        { x: 192, y: 246, r: 102, color: '255, 220, 150', strength: 0.72, flicker: false },
        { x: 408, y: 236, r: 84, color: '255, 232, 178', strength: 0.66, flicker: false }
      ],
      interactables: [
        { id: 'c01_ink', x: 108, y: 252, r: 48, label: '装帧裁纸与墨水台', icon: '✒️', bubble: '海盐云羽刚用金箔压好一本新诗集的封面，羊皮纸和松烟墨香交织在一起！📖✨', fxKind: 'sparkle', fxColor: '#ffd966', pickupItem: 'book' },
        { id: 'c01_podium', x: 408, y: 216, r: 46, label: '乐谱手抄讲台', icon: '🎼', bubble: '鸢尾茶盏蘸着青金石蓝墨水，将小马谷夏日音乐会的弦乐总谱一笔一画工整誊抄！🎼💛', fxKind: 'sparkle', fxColor: '#8cd9ff' }
      ],
      residents: []
    },

    // 17. house_cot_03 — C03 西北石磨坊屋 (+ 认证派氏三姐妹 maud_pie, marble_pie, limestone_pie!!)
    {
      id: 'house_cot_03',
      buildingKey: 'cottage_cobble_mill',
      x: 2025, y: 931, doorX: 2001, doorY: 939,
      template: 'loft_cottage',
      paletteName: 'slate_geology',
      palette: {
        voidBg: '#191a21',
        roofHi: '#9ea8b8', roofMid: '#727c8c', roofSh: '#474f5c',
        wallStyle: 'plaster', wallA: '#e3e4eb', wallB: '#d2d4de',
        timberHi: '#8a828f', timberMid: '#5e5663', timberSh: '#36303b',
        trimHi: '#c4bec9', trimMid: '#8f8794', trimSh: '#57505c',
        wainHi: '#b091b8', wainLight: '#8f7096', wainMid: '#6e5275', wainSh: '#4a354f', wainOut: '#2d1f30',
        floorWood: 'driftwood', alcoveFloorKind: 'stone_strip',
        winStyle: 'clear', finial: '#b875ff', hearthApron: true
      },
      meta: {
        zhName: '派氏姐妹的石磨矿石地质小屋',
        enName: "Pie Sisters' Geology & Rock Mill",
        icon: '🪨', color: '#a89ec9',
        subtitle: '莫德·派的巨石“博尔德”矿物标本柜、紫水晶簇、玛布尔的安静书角与莱姆的石炉'
      },
      zones: { loft: '北侧岩石壁炉与床榻', east: '莫德的东翼矿物地质间', eastIcon: '💎', main: '石磨矿石起居厅', mainIcon: '🪨' },
      decals: [
        { key: 'cot_rug_oval_blue', x: 192, y: 248 },
        { key: 'door_mat_exit', x: 192, y: 382 }
      ],
      props: [
        { key: 'cot_bed_sage', x: 96, y: 146, label: '青灰岩纹乡村卧床' },
        { key: 'cot_fireplace_stone', x: 192, y: 132, label: '花岗岩鹅卵石暖炉' },
        { key: 'lib_bookshelf_short', x: 288, y: 132, label: '地质学博士论文与岩石诗集架' },
        { key: 'zec_mortar_table', x: 96, y: 248, label: '矿石切片与晶簇鉴定桌' },
        { key: 'cot_dining_table', x: 192, y: 250, label: '岩汤与烤面包木圆桌' },
        { key: 'aj_wood_chair', x: 250, y: 252, label: '硬朗橡木餐椅' },
        // East Geology Wing: Maud Pie's Boulder & Crystal Cabinet!
        { key: 'cot_rock_cabinet', x: 408, y: 210, label: '莫德的“博尔德”与紫水晶地质柜' },
        { key: 'lib_book_stack', x: 374, y: 294, label: '沉积岩图鉴与诗稿堆' },
        { key: 'cot_cottage_chair', x: 432, y: 296, label: '玛布尔的安静观石木椅' },
        { key: 'lamp_floor_warm', x: 64, y: 354 },
        { key: 'potted_fern', x: 318, y: 354 }
      ],
      roomLights: [
        { x: 192, y: 148, r: 96, color: '255, 204, 148', strength: 0.72, flicker: false },
        { x: 408, y: 224, r: 88, color: '214, 188, 255', strength: 0.68, flicker: false }
      ],
      interactables: [
        { id: 'c03_boulder', x: 408, y: 216, r: 48, label: '博尔德与紫水晶标本柜', icon: '🪨', bubble: '丝绒软垫上安稳坐着莫德最珍爱的宠物石“博尔德”，下层闪烁着紫水晶、海蓝宝与玫瑰石英的光芒！💎🪨', fxKind: 'sparkle', fxColor: '#b875ff' },
        { id: 'c03_poem', x: 288, y: 138, r: 46, label: '岩石诗集书架', icon: '📖', bubble: '翻开莫德的诗集：「岩石，你是灰色的。像岩石一样。谢谢你，岩石。」——令人肃然起敬的深情！📖✨', fxKind: 'heart', fxColor: '#b5bcc7', pickupItem: 'book' },
        { id: 'c03_mortar', x: 98, y: 254, r: 46, label: '矿石鉴定桌', icon: '🔬', bubble: '莱姆强调不要乱碰她挑选的石英原石，玛布尔在旁边轻轻“嗯哼”点头赞同！✨', fxKind: 'sparkle', fxColor: '#75e8ff' }
      ],
      residents: [
        { charId: 'maud_pie', x: 368, y: 264, facingRight: true, homeZoneName: '派氏姐妹的石磨矿石地质小屋' },
        { charId: 'marble_pie', x: 150, y: 294, facingRight: true, homeZoneName: '派氏姐妹的石磨矿石地质小屋' },
        { charId: 'limestone_pie', x: 268, y: 294, facingRight: false, homeZoneName: '派氏姐妹的石磨矿石地质小屋' }
      ]
    },

    // 18. house_cot_04 — C07 焦糖麦香烘屋 (暖阳松饼, 金盏果酱, 暖阳暖炉|甜点试吃员...)
    {
      id: 'house_cot_04',
      buildingKey: 'cottage_bakery_brown',
      x: 2225, y: 1110, doorX: 2190, doorY: 1118,
      template: 'loft_cottage',
      paletteName: 'caramel_crust',
      palette: {
        voidBg: '#26160e',
        roofHi: '#d48650', roofMid: '#a35d2e', roofSh: '#633315',
        wallStyle: 'striped', wallA: '#fcf0db', wallB: '#f2dfc0', stripeW: 12,
        timberHi: '#a66d3f', timberMid: '#734522', timberSh: '#40220d',
        trimHi: '#e6b87c', trimMid: '#b58046', trimSh: '#734c22',
        wainHi: '#c4834b', wainLight: '#a36431', wainMid: '#7d491e', wainSh: '#522c0e', wainOut: '#331906',
        floorWood: 'honey', alcoveFloorKind: 'bakery_tile',
        tileA: '#fff9eb', tileB: '#f2d9b8', tileGrout: '#c4a27c',
        winStyle: 'bakery', finial: '#ffad52'
      },
      meta: {
        zhName: '焦糖麦香烘焙试吃屋',
        enName: 'Caramel Wheat Tasting Bakery',
        icon: '🥐', color: '#eb9d4d',
        subtitle: '砖烤炉麦香四溢的甜点试吃间、三层冷却架与面粉糖袋烘焙东厢'
      },
      zones: { loft: '北侧烤炉与休憩角', east: '东翼揉面与冷却间', eastIcon: '🥖', main: '焦糖麦香试吃厅', mainIcon: '🥐' },
      decals: [
        { key: 'rug_pastel_check', x: 192, y: 252 },
        { key: 'door_mat_exit', x: 192, y: 382 }
      ],
      props: [
        { key: 'cot_bed_amber', x: 96, y: 146, label: '焦糖麦穗卧床' },
        { key: 'sc_oven_brick', x: 196, y: 134, label: '焦糖麦香砖砌烤炉' },
        { key: 'sc_flour_sacks', x: 288, y: 136, label: '小麦粉与红糖麻袋' },
        { key: 'sc_cafe_chair', x: 142, y: 252, label: '试吃小马甜品椅' },
        { key: 'sc_cafe_table', x: 192, y: 252, label: '金盏果酱与松饼试吃桌' },
        { key: 'sc_cafe_chair', x: 242, y: 252, label: '试吃小马甜品椅' },
        // East Baking Prep Alcove!
        { key: 'sc_baking_table', x: 408, y: 212, label: '撒满面粉的烘焙揉面台' },
        { key: 'sc_cake_rack', x: 416, y: 298, label: '三层焦糖面包冷却架' },
        { key: 'lamp_floor_warm', x: 64, y: 354 },
        { key: 'potted_fern', x: 318, y: 354 }
      ],
      roomLights: [
        { x: 196, y: 148, r: 100, color: '255, 194, 126', strength: 0.78, flicker: true },
        { x: 408, y: 236, r: 88, color: '255, 228, 174', strength: 0.64, flicker: false }
      ],
      interactables: [
        { id: 'c04_oven', x: 196, y: 140, r: 48, label: '麦香砖烤炉', icon: '🔥', bubble: '炉火烘出焦糖核桃卷和蜂蜜松饼的馥郁香气，路过镇北街就能闻见！🥐🔥', fxKind: 'sparkle', fxColor: '#ffad52', pickupItem: 'cupcake' },
        { id: 'c04_rack', x: 416, y: 304, r: 46, label: '三层冷却架', icon: '🍰', bubble: '甜点试吃员暖阳暖炉正给今天的新品焦糖司康打分——满分五颗星！⭐🍰', fxKind: 'heart', fxColor: '#ffd478' }
      ],
      residents: []
    },

    // 19. house_cot_05 — C08 北街琥珀高阁 (莓果书签|草药采摘手, 青苹果糖霜|园艺花匠)
    {
      id: 'house_cot_05',
      buildingKey: 'cottage_amber_loft',
      x: 2457, y: 1083, doorX: 2431, doorY: 1091,
      template: 'loft_cottage',
      paletteName: 'honey_herb',
      palette: {
        voidBg: '#1c1f14',
        roofHi: '#d9a84e', roofMid: '#ab7c29', roofSh: '#6b4912',
        wallStyle: 'plaster', wallA: '#f7efd4', wallB: '#ebe0be',
        timberHi: '#8a6b43', timberMid: '#5c4427', timberSh: '#332413',
        trimHi: '#d4b278', trimMid: '#9e7a46', trimSh: '#614824',
        wainHi: '#9ec47c', wainLight: '#7da65d', wainMid: '#5c8241', wainSh: '#3b5927', wainOut: '#243816',
        floorWood: 'ash', alcoveFloorKind: 'moss_flagstone',
        winStyle: 'conservatory', finial: '#8ce880'
      },
      meta: {
        zhName: '北街干花草药与莓果高阁',
        enName: 'North Street Herbal & Berry Loft',
        icon: '🌿', color: '#8ad46e',
        subtitle: '莓果书签的草药晾晒瓶架、青苹果糖霜的花艺架与青苔花茶东厢'
      },
      zones: { loft: '北侧森系卧阁与水槽', east: '东翼青苔草药花间', eastIcon: '🪴', main: '莓果草药茶客厅', mainIcon: '🌿' },
      decals: [
        { key: 'cot_rug_oval_sage', x: 192, y: 248 },
        { key: 'door_mat_exit', x: 192, y: 382 }
      ],
      props: [
        { key: 'cot_bed_sage', x: 96, y: 146, label: '草木印花乡村床' },
        { key: 'zec_potion_shelf', x: 196, y: 132, label: '干花香草与草药瓶柜' },
        { key: 'cot_kitchen_sink', x: 288, y: 134, label: '草药冲洗农舍水槽' },
        { key: 'fs_floral_armchair', x: 112, y: 250, label: '碎花赏草扶手椅' },
        { key: 'spa_tea_cart', x: 196, y: 252, label: '莓果草药花茶推车' },
        { key: 'cot_cottage_chair', x: 266, y: 252, label: '花园彩绘木椅' },
        // East Mossy Herb Alcove!
        { key: 'fs_flower_shelf', x: 408, y: 210, label: '青苹果糖霜的盆栽花艺架' },
        { key: 'potted_fern', x: 422, y: 298, label: '常青森林蕨盆栽' },
        { key: 'lamp_floor_warm', x: 64, y: 354 },
        { key: 'potted_fern', x: 318, y: 354 }
      ],
      roomLights: [
        { x: 196, y: 246, r: 96, color: '234, 250, 200', strength: 0.66, flicker: false },
        { x: 408, y: 236, r: 86, color: '215, 255, 198', strength: 0.64, flicker: false }
      ],
      interactables: [
        { id: 'c05_herb', x: 196, y: 138, r: 46, label: '草药与干花瓶柜', icon: '🌿', bubble: '莓果书签采自林边的薄荷叶、薰衣草籽和甘菊花干按功效标得清清楚楚！🌿✨', fxKind: 'sparkle', fxColor: '#8ad46e', pickupItem: 'flower' },
        { id: 'c05_tea', x: 196, y: 258, r: 46, label: '草药花茶推车', icon: '🫖', bubble: '温热清甜的青苹果莓果草本茶，喝一口浑身都充满森系活力！🫖💚', fxKind: 'heart', fxColor: '#a6e885' }
      ],
      residents: []
    },

    // 20. house_cot_06 — C09 水疗街石磨屋 (桂花绒球, 山茶果酱, 琥珀织梭)
    {
      id: 'house_cot_06',
      buildingKey: 'cottage_cobble_mill',
      x: 2171, y: 1490, doorX: 2147, doorY: 1498,
      template: 'loft_cottage',
      paletteName: 'pebble_camellia',
      palette: {
        voidBg: '#221821',
        roofHi: '#c9a6b8', roofMid: '#967285', roofSh: '#5c404f',
        wallStyle: 'striped', wallA: '#faf0f4', wallB: '#f0dfe7', stripeW: 14,
        timberHi: '#a68b94', timberMid: '#735a63', timberSh: '#402e35',
        trimHi: '#f0cfd9', trimMid: '#ba929f', trimSh: '#785662',
        wainHi: '#a6ccb8', wainLight: '#82ad97', wainMid: '#5e8a74', wainSh: '#3d614f', wainOut: '#243d30',
        floorWood: 'birch', alcoveFloorKind: 'diamond_marble',
        tileA: '#fff7fa', tileB: '#e8f5ee', tileGrout: '#c2d4ca', tileGold: '#ff9ec2',
        winStyle: 'velvet', finial: '#ff9ec2'
      },
      meta: {
        zhName: '水疗街香薰绒球与暖浴石磨屋',
        enName: 'Spa Lane Aroma & Plush Mill',
        icon: '🪷', color: '#f29ec2',
        subtitle: '紧邻小马谷水疗馆的香薰毛巾架、大理石温热躺椅与山茶花甜点桌'
      },
      zones: { loft: '北侧山茶香氛卧阁', east: '东翼居家水疗休憩角', eastIcon: '🧖', main: '水疗街香薰起居厅', mainIcon: '🪷' },
      decals: [
        { key: 'cot_rug_oval_rose', x: 192, y: 248 },
        { key: 'door_mat_exit', x: 192, y: 382 }
      ],
      props: [
        { key: 'cot_bed_rose', x: 96, y: 146, label: '山茶粉蕾丝卧床' },
        { key: 'spa_towel_shelf', x: 192, y: 132, label: '香薰精油与松软浴巾架' },
        { key: 'cot_wardrobe', x: 288, y: 132, label: '丝绸浴袍与围裙衣橱' },
        { key: 'cot_dining_table', x: 162, y: 250, label: '山茶果酱下午茶圆桌' },
        { key: 'cot_cottage_chair', x: 222, y: 252, label: '粉心彩绘木椅' },
        { key: 'spa_tea_cart', x: 286, y: 252, label: '桂花香薰茶烛推车' },
        // East Spa Relaxation Alcove!
        { key: 'spa_heated_lounger', x: 408, y: 216, label: '居家温热大理石休憩躺椅' },
        { key: 'spa_bamboo_pot', x: 432, y: 298, label: '莲韵翠竹香氛盆栽' },
        { key: 'lamp_floor_warm', x: 64, y: 354 },
        { key: 'potted_fern', x: 318, y: 354 }
      ],
      roomLights: [
        { x: 192, y: 246, r: 96, color: '255, 224, 238', strength: 0.68, flicker: false },
        { x: 408, y: 236, r: 88, color: '220, 250, 240', strength: 0.66, flicker: false }
      ],
      interactables: [
        { id: 'c06_towel', x: 192, y: 138, r: 46, label: '香薰精油浴巾架', icon: '🪷', bubble: '沾染着隔壁水疗馆同款玫瑰与桂花精油的暖烘烘毛巾，闻着就让人瞬间放松！🪷✨', fxKind: 'heart', fxColor: '#ff9ec2' },
        { id: 'c06_lounger', x: 408, y: 222, r: 46, label: '温热大理石躺椅', icon: '🧖', bubble: '桂花绒球巡完天气回到家，最爱在这张暖融融的石头躺椅上敷一片黄瓜片小憩！🥒💚', fxKind: 'sparkle', fxColor: '#8ce8c4' }
      ],
      residents: []
    },

    // 21. house_cot_10 — C14 镇北烘焙小筑 (薄荷花环|茶馆品茶师, 松果茶盏|木工家具匠, 桃胶溪石|镇区邮差)
    {
      id: 'house_cot_10',
      buildingKey: 'cottage_bakery_brown',
      x: 2927, y: 1577, doorX: 2892, doorY: 1585,
      template: 'loft_cottage',
      paletteName: 'chestnut_tea',
      palette: {
        voidBg: '#1d1812',
        roofHi: '#b57b4c', roofMid: '#85532c', roofSh: '#4f2e15',
        wallStyle: 'vertical_plank', wallA: '#f2e6cf', wallB: '#e6d7bd', wallSeam: '#bda888',
        timberHi: '#8a5d3b', timberMid: '#5c3b22', timberSh: '#331e0f',
        trimHi: '#d4a66e', trimMid: '#996e3c', trimSh: '#5c3e1d',
        wainHi: '#78b099', wainLight: '#5a8f7a', wainMid: '#406e5c', wainSh: '#294a3d', wainOut: '#182e25',
        floorWood: 'walnut', alcoveFloorKind: 'stone_strip',
        winStyle: 'oak', finial: '#9ee8c4', hearthApron: true
      },
      meta: {
        zhName: '镇北茗茶静室与木作小筑',
        enName: 'North Town Tea & Woodcraft Cottage',
        icon: '🍵', color: '#78c9a8',
        subtitle: '薄荷花环的禅意竹影品茶角、手工咖啡茶吧与松果茶盏的暖石壁炉'
      },
      zones: { loft: '北侧暖炉茗茶卧区', east: '东翼翠竹茶艺静室', eastIcon: '🍵', main: '栗木香茶主厅', mainIcon: '🫖' },
      decals: [
        { key: 'cot_rug_oval_gold', x: 192, y: 248 },
        { key: 'door_mat_exit', x: 192, y: 382 }
      ],
      props: [
        { key: 'cot_bed_amber', x: 96, y: 146, label: '栗木暖绒单人床' },
        { key: 'cot_fireplace_stone', x: 192, y: 132, label: '煮茶暖石壁炉' },
        { key: 'spa_bamboo_pot', x: 296, y: 132, label: '禅意翠竹莲盆' },
        { key: 'cafe_espresso_bar', x: 118, y: 250, label: '薄荷花环的铜壶手冲茶咖吧' },
        { key: 'aj_rocking_chair', x: 224, y: 252, label: '松果茶盏亲手打磨的橡木摇椅' },
        { key: 'cot_cottage_chair', x: 286, y: 254, label: '手工榫卯茶椅' },
        // East Zen Tea Room Alcove!
        { key: 'fs_tea_table', x: 408, y: 220, label: '东厢品茶静室圆桌' },
        { key: 'zec_herb_cushion', x: 408, y: 294, label: '手工编织品茶蒲团' },
        { key: 'lamp_floor_warm', x: 64, y: 354 },
        { key: 'potted_fern', x: 318, y: 354 }
      ],
      roomLights: [
        { x: 192, y: 152, r: 96, color: '255, 206, 140', strength: 0.72, flicker: false },
        { x: 408, y: 236, r: 86, color: '220, 250, 224', strength: 0.62, flicker: false }
      ],
      interactables: [
        { id: 'c10_bar', x: 118, y: 256, r: 48, label: '铜壶手冲茶咖吧', icon: '🍵', bubble: '薄荷花环用刚烧开的山泉水冲泡了一壶白茶，清雅茶香混着木刨花的气息十分治愈！🍵✨', fxKind: 'sparkle', fxColor: '#78c9a8' },
        { id: 'c10_rock', x: 224, y: 258, r: 44, label: '手工榫卯摇椅', icon: '🪑', bubble: '松果茶盏没用一颗铁钉就把这把摇椅做得严丝合缝，轻轻一晃嘎吱都不响！🪵💛', fxKind: 'heart', fxColor: '#ffd966' }
      ],
      residents: []
    },

    // 22. house_cot_24 — C36 东岸琥珀飞马高阁 (雷霆道 Thunderlane, 隆隆 Rumble, 追云 Cloudchaser, 翩翩 Flitter!)
    {
      id: 'house_cot_24',
      buildingKey: 'cottage_amber_loft',
      x: 3532, y: 1452, doorX: 3506, doorY: 1460,
      template: 'loft_cottage',
      paletteName: 'storm_amber',
      palette: {
        voidBg: '#171d29',
        roofHi: '#e6b450', roofMid: '#ba882c', roofSh: '#785314',
        wallStyle: 'striped', wallA: '#ebf2fa', wallB: '#d9e6f5', stripeW: 14,
        timberHi: '#8a6b48', timberMid: '#5c442a', timberSh: '#332414',
        trimHi: '#f0cf7d', trimMid: '#bd9644', trimSh: '#7a5d22',
        wainHi: '#6b91c9', wainLight: '#4e73ab', wainMid: '#36568a', wainSh: '#223961', wainOut: '#142440',
        floorWood: 'pine', alcoveFloorKind: 'velvet_carpet',
        carpetBase: '#3d6399', carpetHi: '#4f78b3', carpetSh: '#2c4b78', carpetTrim: '#ffd859', carpetOut: '#1c3254',
        winStyle: 'clear', finial: '#ffd859'
      },
      meta: {
        zhName: '雷霆道与隆隆的飞马气象高阁',
        enName: "Thunderlane & Rumble's Weather Loft",
        icon: '⚡', color: '#ffd452',
        subtitle: '天气巡逻队长的气象沙袋、隆隆的滑板车与双色豆袋，以及追云姐妹的云端书角'
      },
      zones: { loft: '北侧巡逻队卧区', east: '隆隆的东翼冒险角', eastIcon: '🛴', main: '东岸气象高阁主厅', mainIcon: '⚡' },
      decals: [
        { key: 'rug_cloud_rainbow', x: 192, y: 250 },
        { key: 'rd_wonderbolts_poster', x: 192, y: 68 },
        { key: 'door_mat_exit', x: 192, y: 382 }
      ],
      props: [
        { key: 'cot_bed_blue', x: 96, y: 146, label: '雷霆道的蓝云巡逻床' },
        { key: 'rd_daring_do_shelf', x: 192, y: 132, label: '无畏天马与飞行日志书架' },
        { key: 'cot_wardrobe', x: 288, y: 132, label: '天气队风镜与马甲橱' },
        { key: 'rd_weather_bag', x: 92, y: 248, label: '雷霆道的雷云热身沙袋' },
        { key: 'cot_dining_table', x: 192, y: 252, label: '飞马兄弟能量早餐桌' },
        { key: 'cot_cottage_chair', x: 254, y: 252, label: '追云的晴蓝木椅' },
        // East Rumble Play & Flight Alcove!
        { key: 'cmc_scooter', x: 408, y: 214, label: '隆隆的炫酷特技滑板车' },
        { key: 'cmc_beanbag_red', x: 382, y: 294, label: '隆隆的红色豆袋座' },
        { key: 'cmc_beanbag_purple', x: 432, y: 294, label: '翩翩的紫色星光豆袋' },
        { key: 'lamp_floor_warm', x: 64, y: 354 },
        { key: 'potted_fern', x: 318, y: 354 }
      ],
      roomLights: [
        { x: 192, y: 248, r: 102, color: '214, 236, 255', strength: 0.70, flicker: false },
        { x: 408, y: 240, r: 84, color: '255, 228, 166', strength: 0.64, flicker: false }
      ],
      interactables: [
        { id: 'c24_bag', x: 92, y: 254, r: 44, label: '天气巡逻沙袋', icon: '⚡', bubble: '雷霆道刚打完十组踢云练习——“今天不会犯羽毛流感，准时上岗！”⚡☁️', fxKind: 'sparkle', fxColor: '#ffd452' },
        { id: 'c24_scooter', x: 408, y: 220, r: 46, label: '隆隆的滑板车', icon: '🛴', bubble: '隆隆在滑板车上贴满奇迹闪电贴纸，梦想有一天和哥哥一起守护小马谷的天空！🪽✨', fxKind: 'confetti', fxColor: '#75d4ff' }
      ],
      residents: []
    },

    // 23. house_cot_26 — C39 东岸石磨水车屋 (薄荷小舟|图书修补匠, 海盐清风|果酱手作人, 桃胶露珠|果酱手作人)
    {
      id: 'house_cot_26',
      buildingKey: 'cottage_cobble_mill',
      x: 4061, y: 1778, doorX: 4037, doorY: 1786,
      template: 'loft_cottage',
      paletteName: 'millstone_oat',
      palette: {
        voidBg: '#1c1b18',
        roofHi: '#b5aa98', roofMid: '#877d6d', roofSh: '#544d42',
        wallStyle: 'plaster', wallA: '#f2ece1', wallB: '#e3dbc9',
        timberHi: '#947558', timberMid: '#634c37', timberSh: '#382a1d',
        trimHi: '#d9c4a3', trimMid: '#a38d6d', trimSh: '#66563f',
        wainHi: '#859eb3', wainLight: '#658096', wainMid: '#496378', wainSh: '#2f4354', wainOut: '#1c2a36',
        floorWood: 'honey', alcoveFloorKind: 'terracotta',
        winStyle: 'oak', finial: '#e6c266'
      },
      meta: {
        zhName: '东岸石磨谷仓与古籍修补屋',
        enName: 'East Mill Book-Mending & Cider House',
        icon: '📜', color: '#c4b08b',
        subtitle: '薄荷小舟的古籍修补书桌、水车燕麦麻袋与海盐果酱苹果酒桶'
      },
      zones: { loft: '北侧谷仓木梁卧区', east: '东翼古籍修补书案', eastIcon: '📚', main: '水车石磨起居主厅', mainIcon: '⚙️' },
      decals: [
        { key: 'rug_patchwork_apple', x: 192, y: 248 },
        { key: 'door_mat_exit', x: 192, y: 382 }
      ],
      props: [
        { key: 'cot_bed_sage', x: 96, y: 146, label: '青苔亚麻水车卧床' },
        { key: 'barn_grain_sacks', x: 192, y: 134, label: '石磨新磨燕麦麻袋' },
        { key: 'aj_cider_barrels', x: 288, y: 136, label: '海盐清风的果酱酿酒桶' },
        { key: 'lib_bookshelf_short', x: 96, y: 246, label: '待修补线装古籍柜' },
        { key: 'aj_rocking_chair', x: 192, y: 252, label: '听水车声的橡木摇椅' },
        { key: 'cot_cottage_chair', x: 266, y: 252, label: '修书匠彩绘木椅' },
        // East Book-Mending Alcove!
        { key: 'th_archive_desk', x: 408, y: 214, label: '薄荷小舟的古籍修复与火漆台' },
        { key: 'lib_book_stack', x: 416, y: 294, label: '修复完毕的精装典籍堆' },
        { key: 'lamp_floor_warm', x: 64, y: 354 },
        { key: 'potted_fern', x: 318, y: 354 }
      ],
      roomLights: [
        { x: 408, y: 220, r: 94, color: '255, 232, 166', strength: 0.74, flicker: false },
        { x: 192, y: 250, r: 94, color: '255, 218, 164', strength: 0.62, flicker: false }
      ],
      interactables: [
        { id: 'c26_desk', x: 408, y: 220, r: 48, label: '古籍修复台', icon: '📜', bubble: '绿罩台灯下，薄荷小舟正用精细亚麻线把一本百年前的小马谷建镇志重新装订如新！📖✨', fxKind: 'sparkle', fxColor: '#ffd966', pickupItem: 'book' },
        { id: 'c26_sacks', x: 192, y: 140, r: 46, label: '新磨燕麦麻袋', icon: '🌾', bubble: '窗外河畔水车缓缓转动，屋里刚磨好的燕麦粉散发着朴实温暖的麦香！🌾💛', fxKind: 'heart', fxColor: '#f0cb78' }
      ],
      residents: []
    },

    // =========================================================================
    // GROUP C: 9 BAY-HEARTH COTTAGES (bay_hearth_cottage, 500 x 420)
    // =========================================================================

    // 24. house_cot_08 — C12 图书馆北岸紫蓝拱屋 (米纽特 Minuette, 星闪 Twinkleshine, 柠檬心 Lemon Hearts, 月舞 Moondancer!)
    {
      id: 'house_cot_08',
      buildingKey: 'cottage_periwinkle_arch',
      x: 3067, y: 866, doorX: 3067, doorY: 874,
      template: 'bay_hearth_cottage',
      paletteName: 'periwinkle_canon',
      palette: {
        voidBg: '#17172b',
        roofHi: '#8ea0eb', roofMid: '#6276c7', roofSh: '#3a4a8c',
        wallStyle: 'striped', wallA: '#e8ebfc', wallB: '#d6dcf7', stripeW: 12,
        timberHi: '#7d75a8', timberMid: '#524b7d', timberSh: '#2c264d',
        trimHi: '#f0d992', trimMid: '#bf9e50', trimSh: '#7d6229',
        wainHi: '#9b82cc', wainLight: '#7a61ab', wainMid: '#5a4387', wainSh: '#3c2961', wainOut: '#241640',
        floorWood: 'maple', bayFloorKind: 'diamond_marble',
        tileA: '#f5f2ff', tileB: '#dcd6fa', tileGrout: '#b3a8e0', tileGold: '#ffd859',
        winStyle: 'stained', finial: '#ffd859'
      },
      meta: {
        zhName: '月舞与坎特洛特挚友的紫蓝书斋',
        enName: "Moondancer & Friends' Periwinkle Study",
        icon: '🌙', color: '#8f9eff',
        subtitle: '月舞的整墙藏书与观星湾窗、米纽特的沙漏书桌与挚友茶会金绒沙发'
      },
      zones: { loft: '月舞的弧形观星湾窗', east: '东侧挚友休憩卧角', eastIcon: '✨', main: '紫蓝典籍与沙漏客厅', mainIcon: '📚' },
      decals: [
        { key: 'rug_star_purple', x: 250, y: 258 },
        { key: 'door_mat_exit', x: 250, y: 382 }
      ],
      props: [
        // Curved North Bay Window Showcase (cx=250, y=106..136)
        { key: 'lib_telescope', x: 214, y: 120, label: '月舞的弧窗黄铜望远镜' },
        { key: 'lib_book_stack', x: 286, y: 122, label: '坎特洛特学术论文堆' },
        // NW & NE Flanking Walls
        { key: 'lib_bookshelf_tall', x: 90, y: 162, label: '月舞的典藏学术高书架' },
        { key: 'cot_bed_blue', x: 410, y: 170, label: '星夜蓝拼布卧床' },
        // Main Sunlit Parlor (y: 230..310)
        { key: 'cot_hourglass_desk', x: 108, y: 254, label: '米纽特的沙漏与牙科笔记桌' },
        { key: 'qs_sofa_gold', x: 266, y: 256, label: '挚友重聚奶油金绒沙发' },
        { key: 'cot_cottage_chair', x: 404, y: 262, label: '柠檬心的派对策划椅' },
        { key: 'lamp_floor_warm', x: 64, y: 352 },
        { key: 'potted_fern', x: 436, y: 352 }
      ],
      roomLights: [
        { x: 250, y: 146, r: 96, color: '214, 218, 255', strength: 0.68, flicker: false },
        { x: 250, y: 260, r: 100, color: '255, 232, 184', strength: 0.68, flicker: false }
      ],
      interactables: [
        { id: 'c08_books', x: 90, y: 168, r: 48, label: '月舞的学术高书架', icon: '📚', bubble: '书架最显眼的位置摆着紫悦亲手送来的友谊精装相册——月舞嘴角扬起了久违的温柔笑意！📖💜', fxKind: 'heart', fxColor: '#b59eff', pickupItem: 'book' },
        { id: 'c08_desk', x: 108, y: 260, r: 48, label: '米纽特的沙漏桌', icon: '⏳', bubble: '桌上的金色沙漏沙沙流淌，米纽特总是笑眯眯地提醒大家：别忘了早晚刷牙，也别错过挚友聚会！⏳✨', fxKind: 'sparkle', fxColor: '#75e8ff' },
        { id: 'c08_sofa', x: 266, y: 262, r: 48, label: '挚友金绒沙发', icon: '🎉', bubble: '星闪和柠檬心刚在这里办了一场迷你甜品茶会，空气里飘着柠檬挞的清香！🍋💛', fxKind: 'confetti', fxColor: '#ffe066' }
      ],
      residents: []
    },

    // 25. house_cot_09 — C13 图书馆东邻青铃屋 (星光熠熠 Starlight Glimmer, 日光耀耀 Sunburst!)
    {
      id: 'house_cot_09',
      buildingKey: 'cottage_teal_bell',
      x: 3089, y: 1242, doorX: 3061, doorY: 1250,
      template: 'bay_hearth_cottage',
      paletteName: 'teal_arcane',
      palette: {
        voidBg: '#122226',
        roofHi: '#6bc4bd', roofMid: '#3d948e', roofSh: '#215c58',
        wallStyle: 'plaster', wallA: '#dcf2f0', wallB: '#c7e6e3',
        timberHi: '#a67b4d', timberMid: '#734f2c', timberSh: '#402914',
        trimHi: '#f0cf78', trimMid: '#bf9840', trimSh: '#7d5f1e',
        wainHi: '#e6bd63', wainLight: '#c49941', wainMid: '#997229', wainSh: '#664815', wainOut: '#3d290a',
        floorWood: 'walnut', bayFloorKind: 'velvet_carpet',
        carpetBase: '#336b6e', carpetHi: '#428285', carpetSh: '#224d4f', carpetTrim: '#ffd859', carpetOut: '#153336',
        winStyle: 'stained', finial: '#ffd859', hearthSide: 'west'
      },
      meta: {
        zhName: '星光熠熠与日光耀耀的魔法书房',
        enName: "Starlight & Sunburst's Arcane Study",
        icon: '✨', color: '#5cd6cc',
        subtitle: '友谊辅导暖炉、星象地球仪、古籍高架与北向湾窗魔法研讨讲台'
      },
      zones: { loft: '北向湾窗古咒研习台', east: '日光耀耀的星图卧角', eastIcon: '☀️', main: '星光友谊辅导厅', mainIcon: '✨' },
      decals: [
        { key: 'cot_rug_oval_blue', x: 250, y: 256 },
        { key: 'door_mat_exit', x: 250, y: 382 }
      ],
      props: [
        // North Bay Window
        { key: 'lib_podium', x: 250, y: 122, label: '古老晶化魔咒研习讲台' },
        // NW & NE
        { key: 'cot_fireplace_stone', x: 92, y: 162, label: '青铃暖石壁炉' },
        { key: 'lib_bookshelf_tall', x: 408, y: 162, label: '日光耀耀的魔法历史高架' },
        // Main Hall
        { key: 'lib_globe_table', x: 112, y: 256, label: '小马利亚晶化星象地球仪桌' },
        { key: 'qs_sofa_teal', x: 258, y: 256, label: '星光熠熠的友谊谈心沙发' },
        { key: 'lib_star_cushion', x: 344, y: 262, label: '冥想星辰软坐垫' },
        { key: 'cot_bed_sage', x: 416, y: 264, label: '青翠书香单人床' },
        { key: 'lamp_floor_warm', x: 64, y: 352 },
        { key: 'potted_fern', x: 436, y: 352 }
      ],
      roomLights: [
        { x: 92, y: 176, r: 94, color: '255, 198, 134', strength: 0.74, flicker: true },
        { x: 250, y: 136, r: 92, color: '188, 245, 240', strength: 0.66, flicker: false }
      ],
      interactables: [
        { id: 'c09_podium', x: 250, y: 128, r: 46, label: '古老魔咒讲台', icon: '📜', bubble: '日光耀耀把星旋大法师的手抄本摊在讲台上，旁边放着三副备用圆框眼镜！👓✨', fxKind: 'sparkle', fxColor: '#ffd859', pickupItem: 'book' },
        { id: 'c09_sofa', x: 258, y: 262, r: 48, label: '友谊谈心沙发', icon: '💜', bubble: '星光熠熠为来访的每位小马都备好了热茶与倾听——“有什么烦恼都可以坐下来聊聊哦！”💜✨', fxKind: 'heart', fxColor: '#c98cff' },
        { id: 'c09_globe', x: 112, y: 262, r: 48, label: '星象地球仪桌', icon: '🌍', bubble: '地球仪上用紫光和金线标出了从水晶帝国到小马谷的友情地图路线！🗺️', fxKind: 'sparkle', fxColor: '#5cd6cc' }
      ],
      residents: []
    },

    // 26. house_cot_11 — C16 西市紫丁香湾屋 (丹枫蜜糖|草药采摘手, 蓝莓曲奇|园艺花匠, 霜糖风铃|甜点试吃员)
    {
      id: 'house_cot_11',
      buildingKey: 'cottage_lilac_bay',
      x: 1674, y: 2318, doorX: 1705, doorY: 2326,
      template: 'bay_hearth_cottage',
      paletteName: 'lilac_berry',
      palette: {
        voidBg: '#221626',
        roofHi: '#c48fd9', roofMid: '#9660ad', roofSh: '#5e3473',
        wallStyle: 'plaster', wallA: '#f5e8fa', wallB: '#ebd6f5',
        timberHi: '#a67b99', timberMid: '#734f69', timberSh: '#42283b',
        trimHi: '#f0cee3', trimMid: '#bd92ad', trimSh: '#7d566f',
        wainHi: '#b56e9e', wainLight: '#944f7e', wainMid: '#73365f', wainSh: '#4d1f3e', wainOut: '#2e1024',
        floorWood: 'maple', bayFloorKind: 'bakery_tile',
        tileA: '#fff8fc', tileB: '#ebd9f5', tileGrout: '#c4a8d4',
        winStyle: 'bakery', finial: '#ff96cc'
      },
      meta: {
        zhName: '西市紫丁香甜莓果酱湾屋',
        enName: 'Lilac Berry Jam & Garden Bay',
        icon: '🫐', color: '#cf85eb',
        subtitle: '蓝莓曲奇的鲜花插花吧、霜糖搅拌甜点台与紫丁香弧窗花茶雅座'
      },
      zones: { loft: '北向紫丁香鲜花湾窗', east: '东侧蕾丝衣橱卧角', eastIcon: '🌸', main: '蓝莓曲奇甜点客厅', mainIcon: '🫐' },
      decals: [
        { key: 'cot_rug_oval_rose', x: 250, y: 256 },
        { key: 'door_mat_exit', x: 250, y: 382 }
      ],
      props: [
        { key: 'cot_flower_bar', x: 250, y: 122, label: '北窗紫丁香与莓果插花台' },
        { key: 'sc_mixer_counter', x: 92, y: 162, label: '霜糖风铃的蓝莓奶油搅拌台' },
        { key: 'cot_wardrobe', x: 408, y: 162, label: '园艺花帽与茶裙衣橱' },
        { key: 'fs_floral_armchair', x: 92, y: 258, label: '紫丁香碎花阅读椅' },
        { key: 'sc_cafe_chair', x: 194, y: 256, label: '薄荷粉甜品椅' },
        { key: 'sc_cafe_table', x: 250, y: 256, label: '蓝莓曲奇与花蜜圆桌' },
        { key: 'sc_cafe_chair', x: 306, y: 256, label: '薄荷粉甜品椅' },
        { key: 'cot_bed_rose', x: 412, y: 264, label: '丁香玫瑰蕾丝卧床' },
        { key: 'lamp_floor_warm', x: 64, y: 352 },
        { key: 'potted_fern', x: 436, y: 352 }
      ],
      roomLights: [
        { x: 250, y: 136, r: 94, color: '245, 214, 255', strength: 0.66, flicker: false },
        { x: 250, y: 256, r: 98, color: '255, 224, 238', strength: 0.68, flicker: false }
      ],
      interactables: [
        { id: 'c11_flowers', x: 250, y: 128, r: 48, label: '紫丁香鲜花台', icon: '💐', bubble: '窗边水桶里盛开着带露水的紫丁香、粉玫瑰与蓝绣球，整间屋子都香甜柔和！💐✨', fxKind: 'sparkle', fxColor: '#cf85eb', pickupItem: 'flower' },
        { id: 'c11_mixer', x: 92, y: 168, r: 46, label: '蓝莓奶油搅拌台', icon: '🧁', bubble: '蓝莓曲奇和霜糖风铃正在打发紫莓霜糖酱，刚出炉的小饼干酥脆掉渣！🍪💜', fxKind: 'heart', fxColor: '#ff96cc', pickupItem: 'cupcake' }
      ],
      residents: []
    },

    // 27. house_cot_13 — C20 集市南巷紫丁香小屋 (健硕飞马 Bulk Biceps!!)
    {
      id: 'house_cot_13',
      buildingKey: 'cottage_lilac_bay',
      x: 2295, y: 2451, doorX: 2326, doorY: 2459,
      template: 'bay_hearth_cottage',
      paletteName: 'plum_iron',
      palette: {
        voidBg: '#1d1624',
        roofHi: '#a68bc4', roofMid: '#785e96', roofSh: '#47335e',
        wallStyle: 'vertical_plank', wallA: '#ede8f2', wallB: '#ded7e6', wallSeam: '#b8aec4',
        timberHi: '#8a6b52', timberMid: '#5c4432', timberSh: '#332418',
        trimHi: '#d4a374', trimMid: '#9c6e44', trimSh: '#5e3f22',
        wainHi: '#b85c6b', wainLight: '#963f4e', wainMid: '#732936', wainSh: '#4d1721', wainOut: '#2e0c12',
        floorWood: 'cedar', bayFloorKind: 'stone_strip',
        winStyle: 'clear', finial: '#ffd859'
      },
      meta: {
        zhName: '健硕飞马的力量与桑拿紫丁香屋',
        enName: 'Bulk Biceps\' "YEAH!" Wellness Cottage',
        icon: '💪', color: '#ff7888',
        subtitle: 'YEAH!! 健美达人兼水疗按摩师的云袋训练角、热石桑拿炉与理疗按摩床'
      },
      zones: { loft: '北向热石桑拿湾窗', east: '东侧力量卧阁', eastIcon: '💪', main: 'YEAH! 理疗与训练厅', mainIcon: '🔥' },
      decals: [
        { key: 'cot_rug_oval_gold', x: 250, y: 256 },
        { key: 'door_mat_exit', x: 250, y: 382 }
      ],
      props: [
        // North Bay: Home Sauna & Hot Stone Stove!
        { key: 'spa_sauna_stove', x: 204, y: 120, label: '居家热石雪松桑拿炉' },
        { key: 'spa_sauna_bench', x: 288, y: 122, label: '暖木条桑拿长凳' },
        // NW & NE
        { key: 'rd_weather_bag', x: 92, y: 162, label: '健硕飞马的“YEAH!”特训沙袋' },
        { key: 'spa_towel_shelf', x: 408, y: 162, label: '按摩精油与雪松毛巾架' },
        // Main Hall
        { key: 'spa_massage_bed', x: 120, y: 258, label: '温柔专业的水疗按摩床' },
        { key: 'rd_trophy_shelf', x: 254, y: 250, label: '彩虹瀑布健美与飞行奖杯架' },
        { key: 'cot_bed_blue', x: 412, y: 264, label: '蓝格大号飞马卧床' },
        { key: 'lamp_floor_warm', x: 64, y: 352 },
        { key: 'potted_fern', x: 436, y: 352 }
      ],
      roomLights: [
        { x: 204, y: 126, r: 92, color: '255, 178, 108', strength: 0.78, flicker: true },
        { x: 250, y: 256, r: 96, color: '255, 224, 186', strength: 0.64, flicker: false }
      ],
      interactables: [
        { id: 'c13_bag', x: 92, y: 168, r: 44, label: '特训沙袋', icon: '💪', bubble: 'YEAH!! 💪🔥 每天清晨一百组挥翼与沙袋训练，小翅膀也能迸发大能量！', fxKind: 'confetti', fxColor: '#ff7888' },
        { id: 'c13_massage', x: 120, y: 264, r: 48, label: '水疗按摩床', icon: '🪷', bubble: '别看健硕飞马嗓门洪亮，他给客人做肩背推拿时手法可是全小马谷最轻柔细腻的！✨💛', fxKind: 'heart', fxColor: '#ffd485' }
      ],
      residents: []
    },

    // 28. house_cot_16 — C24 学园北青铃屋 (云莓蜜糖|水彩画师, 碧溪小舟|捉蝴蝶小能手)
    {
      id: 'house_cot_16',
      buildingKey: 'cottage_teal_bell',
      x: 1701, y: 2565, doorX: 1673, doorY: 2573,
      template: 'bay_hearth_cottage',
      paletteName: 'verdigris_atelier',
      palette: {
        voidBg: '#162422',
        roofHi: '#7ad4c4', roofMid: '#4ca394', roofSh: '#29665c',
        wallStyle: 'plaster', wallA: '#e8faf6', wallB: '#d6f2ec',
        timberHi: '#b59469', timberMid: '#826542', timberSh: '#4d3922',
        trimHi: '#fff3d6', trimMid: '#d9c6a3', trimSh: '#948162',
        wainHi: '#a6dbd0', wainLight: '#7ebdb0', wainMid: '#59998c', wainSh: '#3a6e63', wainOut: '#22453e',
        floorWood: 'pine', bayFloorKind: 'moss_flagstone',
        winStyle: 'conservatory', finial: '#ffd859'
      },
      meta: {
        zhName: '青铃水彩风景画师画室',
        enName: "Teal Bell Watercolor Painter's Studio",
        icon: '🎨', color: '#63d9c3',
        subtitle: '云莓蜜糖的北向采光弧窗水彩画架、颜料桌与碧溪小舟的林间歌鸟木屋'
      },
      zones: { loft: '北向采光水彩写生湾', east: '东侧衣橱与画师卧榻', eastIcon: '🖌️', main: '青铃艺术画室主厅', mainIcon: '🎨' },
      decals: [
        { key: 'rug_floral_meadow', x: 250, y: 258 },
        { key: 'door_mat_exit', x: 250, y: 382 }
      ],
      props: [
        // North Bay: Natural Light Painting Atelier!
        { key: 'cot_painter_easel', x: 224, y: 122, label: '云莓蜜糖的小马谷风景画架' },
        { key: 'fs_birdhouse_stand', x: 288, y: 124, label: '碧溪小舟的歌鸟与蝶屋架' },
        // NW & NE
        { key: 'cot_wardrobe', x: 90, y: 162, label: '画框与水彩纸松木柜' },
        { key: 'cot_bed_sage', x: 410, y: 170, label: '森系植物印花床' },
        // Main Studio
        { key: 'qs_sofa_gold', x: 112, y: 256, label: '奶油金纹写生模特沙发' },
        { key: 'cot_dining_table', x: 252, y: 256, label: '调色盘与花茶圆桌' },
        { key: 'cot_cottage_chair', x: 316, y: 258, label: '画师彩绘木椅' },
        { key: 'potted_fern', x: 418, y: 266 },
        { key: 'lamp_floor_warm', x: 64, y: 352 },
        { key: 'potted_fern', x: 436, y: 352 }
      ],
      roomLights: [
        { x: 250, y: 136, r: 102, color: '240, 255, 245', strength: 0.72, flicker: false },
        { x: 250, y: 256, r: 96, color: '255, 236, 198', strength: 0.64, flicker: false }
      ],
      interactables: [
        { id: 'c16_easel', x: 224, y: 128, r: 46, label: '小马谷风景画架', icon: '🎨', bubble: '画布上用清透水彩描绘着阳光下的青翠山丘与红顶小屋，颜料盘里点缀着彩虹般的色彩！🎨✨', fxKind: 'sparkle', fxColor: '#63d9c3' },
        { id: 'c16_bird', x: 288, y: 130, r: 44, label: '歌鸟与蝶屋架', icon: '🦋', bubble: '碧溪小舟在花盆旁画下了七种小马谷蝴蝶的翅膀花纹，真是最好的写生灵感！🦋💛', fxKind: 'heart', fxColor: '#ffe066', pickupItem: 'flower' }
      ],
      residents: []
    },

    // 29. house_cot_17 — C26 西学园紫蓝拱屋 (晚霞书签|茶馆品茶师, 柳絮铃铛|烘焙学徒, 奶霜谷粒|集市小帮手)
    {
      id: 'house_cot_17',
      buildingKey: 'cottage_periwinkle_arch',
      x: 1685, y: 2782, doorX: 1685, doorY: 2790,
      template: 'bay_hearth_cottage',
      paletteName: 'sunset_periwinkle',
      palette: {
        voidBg: '#241826',
        roofHi: '#b091e0', roofMid: '#8062b5', roofSh: '#4d357a',
        wallStyle: 'plaster', wallA: '#fae8ed', wallB: '#f2d9e4',
        timberHi: '#9e758c', timberMid: '#6e4a5e', timberSh: '#3d2433',
        trimHi: '#f0cfa6', trimMid: '#bd966a', trimSh: '#7d5c38',
        wainHi: '#d496b5', wainLight: '#b37294', wainMid: '#8c5170', wainSh: '#5e324a', wainOut: '#381b2b',
        floorWood: 'honey', bayFloorKind: 'bakery_tile',
        tileA: '#fff8f2', tileB: '#f5dfe8', tileGrout: '#cfaebb',
        winStyle: 'bakery', finial: '#ffb3c6', hearthSide: 'west'
      },
      meta: {
        zhName: '晚霞花茶与小饼干拱窗屋',
        enName: 'Sunset Tea & Biscuit Archway Cottage',
        icon: '🍪', color: '#f29eb8',
        subtitle: '晚霞书签的暖石花茶壁炉、柳絮铃铛的曲奇冷却架与绯红卡座茶角'
      },
      zones: { loft: '北向晚霞点心湾窗', east: '东侧花茶卧阁', eastIcon: '🫖', main: '晚霞饼干卡座厅', mainIcon: '🍪' },
      decals: [
        { key: 'rug_pastel_check', x: 250, y: 258 },
        { key: 'door_mat_exit', x: 250, y: 382 }
      ],
      props: [
        { key: 'sc_cake_rack', x: 214, y: 122, label: '柳絮铃铛的曲奇饼干冷却架' },
        { key: 'cot_kitchen_sink', x: 288, y: 122, label: '茶具洗净陶瓷水槽' },
        { key: 'cot_fireplace_stone', x: 92, y: 162, label: '晚霞暖石壁炉' },
        { key: 'cot_bed_rose', x: 410, y: 170, label: '晚霞玫瑰蕾丝床' },
        { key: 'cafe_booth_bench', x: 112, y: 254, label: '绯红皮垫茶话卡座' },
        { key: 'cafe_bistro_table', x: 250, y: 256, label: '晚霞花茶与黄油曲奇桌' },
        { key: 'cot_cottage_chair', x: 312, y: 258, label: '糖霜彩绘木椅' },
        { key: 'lamp_floor_warm', x: 64, y: 352 },
        { key: 'potted_fern', x: 436, y: 352 }
      ],
      roomLights: [
        { x: 92, y: 176, r: 94, color: '255, 194, 148', strength: 0.74, flicker: true },
        { x: 250, y: 256, r: 96, color: '255, 224, 214', strength: 0.66, flicker: false }
      ],
      interactables: [
        { id: 'c17_rack', x: 214, y: 128, r: 46, label: '曲奇饼干冷却架', icon: '🍪', bubble: '柳絮铃铛刚出炉的晚霞柑橘曲奇和莓果酥还带着温热甜香，一口一个停不下来！🍪✨', fxKind: 'sparkle', fxColor: '#ffb3c6', pickupItem: 'cupcake' },
        { id: 'c17_tea', x: 250, y: 262, r: 46, label: '晚霞花茶圆桌', icon: '🫖', bubble: '晚霞书签泡好了一壶玫瑰红茶，配上奶霜谷粒从集市买来的鲜奶，午后时光慢悠悠！🫖💖', fxKind: 'heart', fxColor: '#ffd4a6' }
      ],
      residents: []
    },

    // 30. house_cot_18 — C28 学园南青铃之家 (皮普 Pipsqueak!, 矢车书签|水彩画师, 清泉清风|果园运货员)
    {
      id: 'house_cot_18',
      buildingKey: 'cottage_teal_bell',
      x: 1809, y: 3162, doorX: 1781, doorY: 3170,
      template: 'bay_hearth_cottage',
      paletteName: 'nautical_teal',
      palette: {
        voidBg: '#121d29',
        roofHi: '#5cb3c4', roofMid: '#368294', roofSh: '#1d505e',
        wallStyle: 'striped', wallA: '#e3f4f7', wallB: '#cde9f0', stripeW: 12,
        timberHi: '#8a623d', timberMid: '#5c3d22', timberSh: '#331f0e',
        trimHi: '#ffd86b', trimMid: '#c99b36', trimSh: '#826018',
        wainHi: '#5c82ad', wainLight: '#41638c', wainMid: '#2c486b', wainSh: '#1a2e47', wainOut: '#0f1c2e',
        floorWood: 'honey', bayFloorKind: 'stone_strip',
        winStyle: 'clear', finial: '#ffd859'
      },
      meta: {
        zhName: '小海盗皮普的航海宝藏青铃屋',
        enName: "Pipsqueak's Little Pirate & Art Cottage",
        icon: '🏴‍☠️', color: '#5cc4db',
        subtitle: '学生会主席兼小海盗皮普的藏宝箱、航海地球仪、计划黑板与水彩画架'
      },
      zones: { loft: '北向“船长瞭望”湾窗', east: '东侧海盗船长卧铺', eastIcon: '⚓', main: '皮普的藏宝规划厅', mainIcon: '🏴‍☠️' },
      decals: [
        { key: 'cot_rug_oval_blue', x: 250, y: 258 },
        { key: 'door_mat_exit', x: 250, y: 382 }
      ],
      props: [
        // North Bay: Captain's Chart & Toy Treasure!
        { key: 'sch_globe_stand', x: 214, y: 120, label: '皮普的七海寻宝地球仪' },
        { key: 'cmc_toy_chest', x: 284, y: 122, label: '小海盗的糖果与金币藏宝箱' },
        // NW & NE
        { key: 'cmc_chalkboard', x: 92, y: 162, label: '学生会操场翻新计划黑板' },
        { key: 'aj_ab_bed', x: 408, y: 168, label: '小海盗船长单人小床' },
        // Main Hall
        { key: 'cot_painter_easel', x: 102, y: 256, label: '矢车书签的海景水彩画架' },
        { key: 'cmc_beanbag_red', x: 216, y: 260, label: '海盗红豆袋座' },
        { key: 'cot_cottage_chair', x: 292, y: 260, label: '学生会主席彩绘椅' },
        { key: 'barn_grain_sacks', x: 410, y: 262, label: '清泉清风的补给物资麻袋' },
        { key: 'lamp_floor_warm', x: 64, y: 352 },
        { key: 'potted_fern', x: 436, y: 352 }
      ],
      roomLights: [
        { x: 250, y: 136, r: 94, color: '198, 240, 255', strength: 0.68, flicker: false },
        { x: 250, y: 258, r: 96, color: '255, 228, 174', strength: 0.66, flicker: false }
      ],
      interactables: [
        { id: 'c18_chest', x: 284, y: 128, r: 46, label: '小海盗藏宝箱', icon: '🏴‍☠️', bubble: 'Ahoy! 🏴‍☠️ 宝箱里塞满了噩梦之夜讨来的巧克力金币、纸折海盗船和露娜公主的签名卡片！🌙✨', fxKind: 'confetti', fxColor: '#ffd859' },
        { id: 'c18_board', x: 92, y: 168, r: 46, label: '学生会计划黑板', icon: '📋', bubble: '皮普认真画着小马谷学校操场的新秋千与滑梯设计图——多称职的小主席呀！✏️✨', fxKind: 'sparkle', fxColor: '#5cc4db' }
      ],
      residents: []
    },

    // 31. house_cot_19 — C29 镇南紫蓝拱廊屋 (溪流月影|手工织布师, 紫藤星灯|集市蔬果商, 初雪木笛|马车修缮师)
    {
      id: 'house_cot_19',
      buildingKey: 'cottage_periwinkle_arch',
      x: 3024, y: 2918, doorX: 3024, doorY: 2926,
      template: 'bay_hearth_cottage',
      paletteName: 'wisteria_arch',
      palette: {
        voidBg: '#1b1629',
        roofHi: '#9d85d9', roofMid: '#725ab0', roofSh: '#463478',
        wallStyle: 'plaster', wallA: '#efeafa', wallB: '#dfd6f2',
        timberHi: '#8a7ea6', timberMid: '#5c5178', timberSh: '#332b47',
        trimHi: '#e6d4f5', trimMid: '#a892bd', trimSh: '#6b5780',
        wainHi: '#7566a6', wainLight: '#5a4c8a', wainMid: '#42366b', wainSh: '#2b224a', wainOut: '#19132e',
        floorWood: 'birch', bayFloorKind: 'velvet_carpet',
        carpetBase: '#5c4b8c', carpetHi: '#6f5ca3', carpetSh: '#45366e', carpetTrim: '#ffd859', carpetOut: '#2b204a',
        winStyle: 'velvet', finial: '#d4b8ff'
      },
      meta: {
        zhName: '镇南紫藤织艺与竖琴拱廊屋',
        enName: 'Wisteria Loom & Melody Arch Cottage',
        icon: '🪻', color: '#a88cff',
        subtitle: '溪流月影的手工丝绸缝纫坊、窗边悠扬竖琴与紫藤星灯的新鲜蔬果篮'
      },
      zones: { loft: '北向紫藤竖琴湾窗', east: '东侧丝绸卧阁', eastIcon: '🪡', main: '紫藤织艺起居厅', mainIcon: '🪻' },
      decals: [
        { key: 'rug_velvet_royal', x: 250, y: 258 },
        { key: 'door_mat_exit', x: 250, y: 382 }
      ],
      props: [
        { key: 'cot_harp', x: 250, y: 122, label: '北窗紫藤旋律小竖琴' },
        { key: 'cb_fabric_shelf', x: 92, y: 162, label: '溪流月影的手染丝绸柜' },
        { key: 'by_produce_bin', x: 406, y: 162, label: '紫藤星灯的新鲜集市蔬果箱' },
        { key: 'cb_sewing_desk', x: 112, y: 256, label: '手工织布与绣花缝纫桌' },
        { key: 'qs_armchair_plush', x: 252, y: 258, label: '紫绒听琴高背扶手椅' },
        { key: 'cot_cottage_chair', x: 322, y: 260, label: '雕花彩绘伴坐椅' },
        { key: 'cot_bed_rose', x: 412, y: 264, label: '紫藤蕾丝舒适床' },
        { key: 'lamp_floor_warm', x: 64, y: 352 },
        { key: 'potted_fern', x: 436, y: 352 }
      ],
      roomLights: [
        { x: 250, y: 136, r: 94, color: '220, 200, 255', strength: 0.68, flicker: false },
        { x: 250, y: 258, r: 96, color: '245, 224, 255', strength: 0.64, flicker: false }
      ],
      interactables: [
        { id: 'c19_harp', x: 250, y: 128, r: 44, label: '紫藤小竖琴', icon: '🎵', bubble: '初雪木笛与室友合奏时的伴奏竖琴，在紫藤花影婆娑的窗边显得格外梦幻！🎵💜', fxKind: 'sparkle', fxColor: '#b59eff' },
        { id: 'c19_sew', x: 112, y: 262, r: 48, label: '手工绣花缝纫桌', icon: '🧵', bubble: '溪流月影正把紫藤花纹一针一线绣在丝绸桌布上，细腻雅致！🪡✨', fxKind: 'heart', fxColor: '#e0b8ff' }
      ],
      residents: []
    },

    // 32. house_cot_21 — C31 南郊紫丁香小筑 (雪松诗笺|图书修补匠, 花蜜蜜糖|晴雨气象员)
    {
      id: 'house_cot_21',
      buildingKey: 'cottage_lilac_bay',
      x: 3011, y: 3143, doorX: 3042, doorY: 3151,
      template: 'bay_hearth_cottage',
      paletteName: 'cedar_lilac',
      palette: {
        voidBg: '#211824',
        roofHi: '#ba92c4', roofMid: '#8a6294', roofSh: '#54375c',
        wallStyle: 'plaster', wallA: '#f2e8f0', wallB: '#e6d8e3',
        timberHi: '#a6724c', timberMid: '#734a2e', timberSh: '#402615',
        trimHi: '#e6be8a', trimMid: '#b58a54', trimSh: '#73532c',
        wainHi: '#ba8c5e', wainLight: '#996d42', wainMid: '#754f2b', wainSh: '#4d3117', wainOut: '#2e1c0b',
        floorWood: 'cedar', bayFloorKind: 'diamond_marble',
        tileA: '#fcf7f0', tileB: '#ebdff0', tileGrout: '#c4b3cc', tileGold: '#e6b83e',
        winStyle: 'oak', finial: '#ffd859', hearthSide: 'west'
      },
      meta: {
        zhName: '雪松诗笺与羽毛笔书房',
        enName: 'Cedar Verse & Quill Study Bay',
        icon: '🪶', color: '#d49ce0',
        subtitle: '雪松诗笺的羽毛笔墨水桶、火漆诗稿书桌、暖石壁炉与贵妃阅读榻'
      },
      zones: { loft: '北向雪松诗稿湾窗', east: '东侧静谧卧阁', eastIcon: '📜', main: '羽毛笔书信壁炉厅', mainIcon: '🪶' },
      decals: [
        { key: 'cot_rug_oval_sage', x: 250, y: 258 },
        { key: 'door_mat_exit', x: 250, y: 382 }
      ],
      props: [
        { key: 'th_archive_desk', x: 250, y: 122, label: '雪松诗笺的火漆书信书桌' },
        { key: 'cot_fireplace_stone', x: 92, y: 162, label: '雪松暖石壁炉' },
        { key: 'qs_quill_barrels', x: 406, y: 162, label: '各色鹅毛笔精选桶' },
        { key: 'lib_bookshelf_short', x: 92, y: 254, label: '装帧诗集与花蜜日记柜' },
        { key: 'cb_fainting_couch', x: 250, y: 258, label: '紫绒读诗贵妃软榻' },
        { key: 'cot_bed_amber', x: 412, y: 264, label: '琥珀菱格书香床' },
        { key: 'lamp_floor_warm', x: 64, y: 352 },
        { key: 'potted_fern', x: 436, y: 352 }
      ],
      roomLights: [
        { x: 92, y: 176, r: 94, color: '255, 204, 140', strength: 0.74, flicker: true },
        { x: 250, y: 126, r: 88, color: '255, 232, 168', strength: 0.70, flicker: false }
      ],
      interactables: [
        { id: 'c21_desk', x: 250, y: 128, r: 48, label: '火漆书信书桌', icon: '🪶', bubble: '绿灯下铺着雪松诗笺刚写完的十四行诗，火漆印章刻着一枚精致的小松果！📜✨', fxKind: 'sparkle', fxColor: '#ffd859', pickupItem: 'book' },
        { id: 'c21_quills', x: 406, y: 168, r: 46, label: '鹅毛笔精选桶', icon: '✍️', bubble: '满满一桶从羽毛笔与沙发店挑回来的彩羽鹅毛笔，蘸墨顺滑极了！🪶💜', fxKind: 'heart', fxColor: '#d49ce0' }
      ],
      residents: []
    },

    // =========================================================================
    // GROUP D: 10 L-GARDEN COTTAGES (l_garden_cottage, 520 x 420)
    // =========================================================================

    // 33. house_cot_02 — C02 晨光果园小屋 (松果花环|集市蔬果商, 星屑清风|甜点试吃员)
    {
      id: 'house_cot_02',
      buildingKey: 'cottage_sun_stucco',
      x: 1847, y: 893, doorX: 1847, doorY: 901,
      template: 'l_garden_cottage',
      paletteName: 'sunlit_butter',
      palette: {
        voidBg: '#211c11',
        roofHi: '#f0cc66', roofMid: '#c9a038', roofSh: '#856418',
        wallStyle: 'plaster', wallA: '#fff8db', wallB: '#f7ecc4',
        timberHi: '#a67b4b', timberMid: '#73502c', timberSh: '#402914',
        trimHi: '#f0cf85', trimMid: '#bf994c', trimSh: '#7d6028',
        wainHi: '#e6b85c', wainLight: '#c4963d', wainMid: '#997126', wainSh: '#664812', wainOut: '#3d2908',
        floorWood: 'pine', sunroomFloorKind: 'bakery_tile',
        tileA: '#fffcf0', tileB: '#f5e8c4', tileGrout: '#c9b589',
        winStyle: 'gingham', finial: '#ffe047'
      },
      meta: {
        zhName: '晨光蔬果与阳光甜品花房',
        enName: 'Morning Sun Produce & Pastry Sunroom',
        icon: '🌻', color: '#ffd447',
        subtitle: '松果花环的新鲜蔬果木箱、农舍水槽与星屑清风的玻璃阳光甜品间'
      },
      zones: { loft: '北侧晨光蔬果卧区', east: '东翼阳光甜品花房', eastIcon: '🧁', main: '晨光灰泥主厅', mainIcon: '🌻' },
      decals: [
        { key: 'cot_rug_oval_gold', x: 180, y: 248 },
        { key: 'door_mat_exit', x: 180, y: 382 }
      ],
      props: [
        { key: 'cot_bed_amber', x: 90, y: 144, label: '晨光向日葵卧床' },
        { key: 'by_produce_bin', x: 188, y: 132, label: '松果花环的晨采蔬果箱' },
        { key: 'cot_kitchen_sink', x: 278, y: 132, label: '鲜果清洗陶瓷水槽' },
        { key: 'cot_dining_table', x: 158, y: 250, label: '苹果派与晨茶圆桌' },
        { key: 'cot_cottage_chair', x: 220, y: 252, label: '阳光彩绘餐椅' },
        // East Sunroom Wing (x: 342..478, y: 184..324)
        { key: 'sc_cafe_chair', x: 374, y: 250, label: '花房薄荷甜品椅' },
        { key: 'sc_cafe_table', x: 422, y: 250, label: '星屑清风的阳光甜点桌' },
        { key: 'potted_fern', x: 454, y: 204 },
        { key: 'lamp_floor_warm', x: 60, y: 352 },
        { key: 'potted_fern', x: 298, y: 352 }
      ],
      roomLights: [
        { x: 180, y: 248, r: 98, color: '255, 236, 178', strength: 0.70, flicker: false },
        { x: 412, y: 246, r: 92, color: '255, 248, 198', strength: 0.72, flicker: false }
      ],
      interactables: [
        { id: 'c02_prod', x: 188, y: 138, r: 46, label: '晨采蔬果木箱', icon: '🍎', bubble: '松果花环清早从集市挑回来的脆苹果、甜玉米和胡萝卜水灵灵的！🍎🥕', fxKind: 'sparkle', fxColor: '#ffd447', pickupItem: 'apple' },
        { id: 'c02_sun', x: 422, y: 256, r: 46, label: '阳光花房甜点桌', icon: '🧁', bubble: '在青藤满窗的东翼花房里晒着太阳品尝奶油松糕，一天的好心情从这里开始！☀️🧁', fxKind: 'heart', fxColor: '#ff9ec2', pickupItem: 'cupcake' }
      ],
      residents: []
    },

    // 34. house_cot_07 — C10 镇北晨光小屋 (余晖烁烁 Sunset Shimmer, 歌莺小夜曲 Songbird Serenade!)
    {
      id: 'house_cot_07',
      buildingKey: 'cottage_sun_stucco',
      x: 2387, y: 927, doorX: 2387, doorY: 935,
      template: 'l_garden_cottage',
      paletteName: 'amber_stage',
      palette: {
        voidBg: '#26141a',
        roofHi: '#f08c54', roofMid: '#c45b2b', roofSh: '#7d2f12',
        wallStyle: 'striped', wallA: '#fff0d9', wallB: '#fae0be', stripeW: 12,
        timberHi: '#a65e46', timberMid: '#733827', timberSh: '#401a10',
        trimHi: '#ffd86b', trimMid: '#c99b36', trimSh: '#805c16',
        wainHi: '#e66e6e', wainLight: '#c44b50', wainMid: '#992e36', wainSh: '#63181f', wainOut: '#3b0b10',
        floorWood: 'mahogany', sunroomFloorKind: 'diamond_marble',
        tileA: '#fff5fa', tileB: '#f5dce8', tileGrout: '#cfa8ba', tileGold: '#ffd859',
        sunRoofHi: '#f09ec2', sunRoofMid: '#c46690', sunRoofSh: '#7d3456',
        winStyle: 'stained', finial: '#ffd859'
      },
      meta: {
        zhName: '余晖与歌莺的星光音乐晨光屋',
        enName: "Sunset & Songbird's Acoustic Sunroom",
        icon: '🎤', color: '#ff8a5c',
        subtitle: '余晖烁烁的跨界魔镜书房与流行天后歌莺小夜曲的东翼阳光声乐舞台'
      },
      zones: { loft: '余晖的跨界书房卧区', east: '歌莺的阳光声乐排练房', eastIcon: '🎤', main: '炽焰与星光会客厅', mainIcon: '🌟' },
      decals: [
        { key: 'rug_star_purple', x: 180, y: 250 },
        { key: 'door_mat_exit', x: 180, y: 382 }
      ],
      props: [
        { key: 'cot_bed_rose', x: 90, y: 144, label: '绯红星光卧床' },
        { key: 'lib_bookshelf_short', x: 184, y: 130, label: '余晖烁烁的跨界日记书架' },
        { key: 'joke_magic_mirror', x: 274, y: 132, label: '微光跨界穿衣魔镜' },
        { key: 'qs_sofa_royal', x: 136, y: 252, label: '酒红绒面贵宾听歌沙发' },
        { key: 'cot_cottage_chair', x: 244, y: 254, label: '歌迷沙龙木椅' },
        // East Acoustic Sunroom Stage!
        { key: 'cmc_stage_mic', x: 388, y: 222, label: '歌莺小夜曲的闪耀舞台麦' },
        { key: 'cot_cello_stand', x: 446, y: 230, label: '不插电伴奏大提琴与谱架' },
        { key: 'potted_fern', x: 448, y: 306 },
        { key: 'lamp_floor_warm', x: 60, y: 352 },
        { key: 'potted_fern', x: 298, y: 352 }
      ],
      roomLights: [
        { x: 412, y: 236, r: 98, color: '255, 206, 232', strength: 0.76, flicker: false },
        { x: 180, y: 250, r: 96, color: '255, 212, 160', strength: 0.68, flicker: false }
      ],
      interactables: [
        { id: 'c07_mic', x: 388, y: 228, r: 46, label: '歌莺的闪耀舞台麦', icon: '🎤', bubble: '“We can see a rainbow~ 🌈🎤” 歌莺小夜曲在洒满阳光的东翼玻璃房里轻哼着新歌旋律！✨', fxKind: 'confetti', fxColor: '#ff96cc' },
        { id: 'c07_mirror', x: 274, y: 138, r: 46, label: '微光穿衣魔镜', icon: '🪞', bubble: '镜面泛起暖金微光——余晖烁烁的皮革笔记里记满了与另一个世界挚友通信的日常！🔥📖', fxKind: 'sparkle', fxColor: '#ff8a5c', pickupItem: 'book' }
      ],
      residents: []
    },

    // 35. house_cot_12 — C17 集市玫瑰山墙花坊 (玫瑰露 Roseluck, 雏菊 Daisy, 铃兰 Lily Valley!!)
    {
      id: 'house_cot_12',
      buildingKey: 'cottage_rose_gable',
      x: 1847, y: 2299, doorX: 1850, doorY: 2307,
      template: 'l_garden_cottage',
      paletteName: 'rose_botanical',
      palette: {
        voidBg: '#24171e',
        roofHi: '#eb85a8', roofMid: '#c2577c', roofSh: '#7d2c4a',
        wallStyle: 'striped', wallA: '#fff0f5', wallB: '#fae0ea', stripeW: 12,
        timberHi: '#a67b87', timberMid: '#734f5a', timberSh: '#422831',
        trimHi: '#ffe0eb', trimMid: '#d99cb2', trimSh: '#945d71',
        wainHi: '#a6d492', wainLight: '#82b56e', wainMid: '#5e8f4c', wainSh: '#3d6330', wainOut: '#243d1b',
        floorWood: 'maple', sunroomFloorKind: 'moss_flagstone',
        sunWallA: '#fff7fa', sunWallB: '#f7e6ee',
        winStyle: 'bakery', finial: '#ff70a6'
      },
      meta: {
        zhName: '玫瑰露、雏菊与铃兰的花艺温室屋',
        enName: "Roseluck, Daisy & Lily's Florist House",
        icon: '🌹', color: '#ff75a8',
        subtitle: '小马谷花艺三姐妹的鲜花插花吧、青苔玻璃温室花房与玫瑰花茶座'
      },
      zones: { loft: '北侧玫瑰蕾丝卧阁', east: '东翼鲜花温室插花房', eastIcon: '💐', main: '花艺三姐妹花茶厅', mainIcon: '🌹' },
      decals: [
        { key: 'cot_rug_oval_rose', x: 180, y: 250 },
        { key: 'door_mat_exit', x: 180, y: 382 }
      ],
      props: [
        { key: 'cot_bed_rose', x: 90, y: 144, label: '玫瑰花蕾丝卧床' },
        { key: 'fs_flower_shelf', x: 186, y: 130, label: '雏菊与铃兰的藤蔓花艺架' },
        { key: 'fs_birdhouse_stand', x: 274, y: 132, label: '花坊窗边歌鸟木架' },
        { key: 'fs_floral_armchair', x: 102, y: 252, label: '碎花赏花扶手椅' },
        { key: 'fs_tea_table', x: 182, y: 252, label: '玫瑰花露下午茶圆桌' },
        { key: 'cot_cottage_chair', x: 248, y: 254, label: '粉心彩绘木椅' },
        // East Mossy Florist Sunroom: Tiered Flower Bar!
        { key: 'cot_flower_bar', x: 412, y: 222, label: '玫瑰露的层叠鲜花插花操作台' },
        { key: 'potted_fern', x: 374, y: 304, label: '温室常春蕨盆栽' },
        { key: 'potted_fern', x: 452, y: 304, label: '温室铃兰绿植盆' },
        { key: 'lamp_floor_warm', x: 60, y: 352 },
        { key: 'potted_fern', x: 298, y: 352 }
      ],
      roomLights: [
        { x: 412, y: 236, r: 98, color: '255, 226, 240', strength: 0.74, flicker: false },
        { x: 182, y: 250, r: 96, color: '255, 232, 224', strength: 0.68, flicker: false }
      ],
      interactables: [
        { id: 'c12_bar', x: 412, y: 228, r: 50, label: '层叠鲜花插花台', icon: '🌹', bubble: '玫瑰露、雏菊和铃兰正在为集市捆扎鲜花束——送你一枝带露水的小马谷红玫瑰！🌹✨', fxKind: 'sparkle', fxColor: '#ff75a8', pickupItem: 'flower' },
        { id: 'c12_shelf', x: 186, y: 136, r: 46, label: '藤蔓花艺架', icon: '🌼', bubble: '“哦，天哪！这盆金盏花开得太美了！”三姐妹总能用花束把小马谷点缀得生机勃勃！🌼💐', fxKind: 'heart', fxColor: '#ffe066' },
        { id: 'c12_tea', x: 182, y: 258, r: 44, label: '玫瑰花露茶桌', icon: '🫖', bubble: '茶壶里泡着淡粉色的干玫瑰花瓣与蜂蜜，每一口都是春天的香气！🫖💖', fxKind: 'heart', fxColor: '#ffb3d6' }
      ],
      residents: []
    },

    // 36. house_cot_14 — C21 集市南街玫瑰屋 (碧溪青叶|茶馆品茶师, 星屑诗笺|香薰调香师, 晴空铃铛|园艺花匠...)
    {
      id: 'house_cot_14',
      buildingKey: 'cottage_rose_gable',
      x: 2851, y: 2554, doorX: 2854, doorY: 2562,
      template: 'l_garden_cottage',
      paletteName: 'blush_aroma',
      palette: {
        voidBg: '#241820',
        roofHi: '#e08ba3', roofMid: '#b55d77', roofSh: '#733146',
        wallStyle: 'plaster', wallA: '#fcf0f2', wallB: '#f2dfe3',
        timberHi: '#a67b78', timberMid: '#734f4d', timberSh: '#402726',
        trimHi: '#f5d4d0', trimMid: '#c49692', trimSh: '#805955',
        wainHi: '#d496a6', wainLight: '#b37283', wainMid: '#8c5161', wainSh: '#5e323e', wainOut: '#381a22',
        floorWood: 'birch', sunroomFloorKind: 'stone_strip',
        winStyle: 'velvet', finial: '#ff8cb3'
      },
      meta: {
        zhName: '玫瑰调香与竹影花茶屋',
        enName: 'Rose Perfumer & Herbal Tea Cottage',
        icon: '🫧', color: '#f28cb0',
        subtitle: '星屑诗笺的花瓣精油研磨台、莲花大理石喷泉花房与碧溪花茶静室'
      },
      zones: { loft: '北侧香薰调香卧区', east: '东翼莲泉竹影调香房', eastIcon: '🪷', main: '玫瑰精油花茶厅', mainIcon: '🫧' },
      decals: [
        { key: 'rug_floral_meadow', x: 180, y: 250 },
        { key: 'door_mat_exit', x: 180, y: 382 }
      ],
      props: [
        { key: 'cot_bed_rose', x: 90, y: 144, label: '玫瑰丝绸香氛床' },
        { key: 'zec_mortar_table', x: 186, y: 132, label: '星屑诗笺的花瓣精油研磨桌' },
        { key: 'spa_tea_cart', x: 274, y: 134, label: '碧溪青叶的竹韵花茶推车' },
        { key: 'qs_armchair_plush', x: 112, y: 252, label: '梅红高背品香扶手椅' },
        { key: 'cot_dining_table', x: 196, y: 252, label: '香水试香瓶与花茶桌' },
        { key: 'cot_cottage_chair', x: 258, y: 254, label: '花匠彩绘木椅' },
        // East Lotus Fountain Aromatherapy Sunroom!
        { key: 'spa_lotus_fountain', x: 410, y: 224, label: '粉莲大理石香氛小喷泉' },
        { key: 'spa_bamboo_pot', x: 444, y: 304, label: '清韵翠竹香草盆' },
        { key: 'lamp_floor_warm', x: 60, y: 352 },
        { key: 'potted_fern', x: 298, y: 352 }
      ],
      roomLights: [
        { x: 410, y: 236, r: 94, color: '255, 214, 236', strength: 0.72, flicker: false },
        { x: 186, y: 250, r: 96, color: '255, 228, 224', strength: 0.66, flicker: false }
      ],
      interactables: [
        { id: 'c14_mortar', x: 186, y: 138, r: 46, label: '花瓣精油研磨桌', icon: '🫧', bubble: '星屑诗笺把晒干的蔷薇花瓣与柑橘皮仔细碾粹，调配出清爽甘甜的小马谷限定香薰！🫧✨', fxKind: 'sparkle', fxColor: '#f28cb0', pickupItem: 'flower' },
        { id: 'c14_fountain', x: 410, y: 230, r: 48, label: '粉莲大理石喷泉', icon: '🪷', bubble: '东翼花房里泉水叮咚，莲花池上漂着淡淡的白茶与玫瑰幽香！🪷💧', fxKind: 'heart', fxColor: '#ffb3d6' }
      ],
      residents: []
    },

    // 37. house_cot_15 — C23 南岸向阳灰泥屋 (星屑曲奇|乐谱抄写员, 青苹果银叶|果酱手作人, 蜜桃溪石|茶馆品茶师)
    {
      id: 'house_cot_15',
      buildingKey: 'cottage_sun_stucco',
      x: 3121, y: 2744, doorX: 3121, doorY: 2752,
      template: 'l_garden_cottage',
      paletteName: 'ochre_sunroom',
      palette: {
        voidBg: '#241b12',
        roofHi: '#e6b25c', roofMid: '#ba8232', roofSh: '#784e17',
        wallStyle: 'plaster', wallA: '#fcf1d7', wallB: '#f2e2be',
        timberHi: '#a66e3d', timberMid: '#734722', timberSh: '#40240e',
        trimHi: '#f0c67d', trimMid: '#bd8f48', trimSh: '#7a5824',
        wainHi: '#d48d59', wainLight: '#b36e3d', wainMid: '#8c5027', wainSh: '#5c3114', wainOut: '#381c0a',
        floorWood: 'honey', sunroomFloorKind: 'terracotta',
        winStyle: 'gingham', finial: '#ffd859'
      },
      meta: {
        zhName: '南岸向阳竖琴与咖啡灰泥屋',
        enName: 'Sunny Bank Harp & Espresso Cottage',
        icon: '☕', color: '#f0b359',
        subtitle: '蜜桃溪石的手冲咖啡吧、青苹果果酱柜与星屑曲奇的向阳竖琴阳光房'
      },
      zones: { loft: '北侧果酱储藏卧区', east: '东翼向阳竖琴乐阁', eastIcon: '🎵', main: '南岸手冲咖啡厅', mainIcon: '☕' },
      decals: [
        { key: 'cot_rug_oval_gold', x: 180, y: 250 },
        { key: 'door_mat_exit', x: 180, y: 382 }
      ],
      props: [
        { key: 'cot_bed_amber', x: 90, y: 144, label: '暖阳格纹乡村床' },
        { key: 'aj_pantry_shelf', x: 188, y: 130, label: '青苹果果酱与蜂蜜柜' },
        { key: 'cafe_espresso_bar', x: 120, y: 250, label: '蜜桃溪石的铜制手冲咖啡吧' },
        { key: 'cafe_bar_stool', x: 196, y: 254, label: '吧台红皮高脚凳' },
        { key: 'cafe_bistro_table', x: 256, y: 252, label: '曲奇与拿铁小圆桌' },
        // East Terracotta Harp Sunroom!
        { key: 'cot_harp', x: 404, y: 222, label: '星屑曲奇的向阳金色竖琴' },
        { key: 'cot_cottage_chair', x: 446, y: 258, label: '听琴彩绘木椅' },
        { key: 'potted_fern', x: 374, y: 304 },
        { key: 'lamp_floor_warm', x: 60, y: 352 },
        { key: 'potted_fern', x: 298, y: 352 }
      ],
      roomLights: [
        { x: 120, y: 250, r: 96, color: '255, 214, 152', strength: 0.72, flicker: false },
        { x: 412, y: 236, r: 92, color: '255, 240, 186', strength: 0.68, flicker: false }
      ],
      interactables: [
        { id: 'c15_espresso', x: 120, y: 256, r: 48, label: '手冲咖啡吧', icon: '☕', bubble: '铜制咖啡壶冒着细腻蒸汽，烤燕麦拿铁的醇香配上一勺青苹果果酱吐司简直绝配！☕✨', fxKind: 'sparkle', fxColor: '#f0b359' },
        { id: 'c15_harp', x: 404, y: 228, r: 46, label: '向阳金色竖琴', icon: '🎵', bubble: '星屑曲奇边抄乐谱边试弹，金色琴弦在陶砖花房的日光下泛着柔光！🎵💛', fxKind: 'heart', fxColor: '#ffe066' }
      ],
      residents: []
    },

    // 38. house_cot_20 — C30 南郊玫瑰山墙屋 (月桂微风|水彩画师, 雏菊星灯|香薰调香师, 桃胶绒球|果园运货员)
    {
      id: 'house_cot_20',
      buildingKey: 'cottage_rose_gable',
      x: 2781, y: 3146, doorX: 2784, doorY: 3154,
      template: 'l_garden_cottage',
      paletteName: 'coral_studio',
      palette: {
        voidBg: '#241819',
        roofHi: '#eb8d82', roofMid: '#c26057', roofSh: '#7d332d',
        wallStyle: 'plaster', wallA: '#fff0ea', wallB: '#f7dfd6',
        timberHi: '#a6765c', timberMid: '#734b38', timberSh: '#40261a',
        trimHi: '#f5ccb8', trimMid: '#c4927a', trimSh: '#805743',
        wainHi: '#f09e8c', wainLight: '#cf7c6b', wainMid: '#a85a4a', wainSh: '#73382c', wainOut: '#471e16',
        floorWood: 'pine', sunroomFloorKind: 'moss_flagstone',
        winStyle: 'bakery', finial: '#ff9685'
      },
      meta: {
        zhName: '南郊玫瑰写生与玩偶手作屋',
        enName: 'South Rose Sketch & Craft Cottage',
        icon: '🖌️', color: '#ff9685',
        subtitle: '月桂微风的东翼写生水彩画架、手作木工创意台与桃胶绒球的金绒沙发'
      },
      zones: { loft: '北侧手作卧阁', east: '东翼花房水彩写生间', eastIcon: '🎨', main: '珊瑚玫瑰手作主厅', mainIcon: '🖌️' },
      decals: [
        { key: 'cot_rug_oval_rose', x: 180, y: 250 },
        { key: 'door_mat_exit', x: 180, y: 382 }
      ],
      props: [
        { key: 'cot_bed_rose', x: 90, y: 144, label: '珊瑚粉蕾丝卧床' },
        { key: 'cmc_craft_bench', x: 196, y: 132, label: '绒球玩偶与木艺手作工作台' },
        { key: 'qs_sofa_gold', x: 138, y: 252, label: '金纹绒布手作歇脚沙发' },
        { key: 'cot_cottage_chair', x: 244, y: 254, label: '画室彩绘木椅' },
        // East Mossy Sketch Sunroom!
        { key: 'cot_painter_easel', x: 388, y: 222, label: '月桂微风的南郊风景画架' },
        { key: 'fs_flower_shelf', x: 446, y: 226, label: '雏菊星灯的干花香草架' },
        { key: 'potted_fern', x: 416, y: 304 },
        { key: 'lamp_floor_warm', x: 60, y: 352 },
        { key: 'potted_fern', x: 298, y: 352 }
      ],
      roomLights: [
        { x: 412, y: 236, r: 96, color: '255, 232, 214', strength: 0.72, flicker: false },
        { x: 180, y: 250, r: 96, color: '255, 224, 214', strength: 0.66, flicker: false }
      ],
      interactables: [
        { id: 'c20_craft', x: 196, y: 138, r: 48, label: '手作创意工作台', icon: '🧸', bubble: '工作台上摆满毛绒线团、彩纸和微型木屋模型，刚缝好一只圆滚滚的小马绒球玩偶！🧸✨', fxKind: 'heart', fxColor: '#ff9685' },
        { id: 'c20_easel', x: 388, y: 228, r: 46, label: '南郊水彩画架', icon: '🎨', bubble: '月桂微风正把东翼花房里盛开的雏菊与阳光一起收进画纸里！🎨🌼', fxKind: 'sparkle', fxColor: '#ffd966' }
      ],
      residents: []
    },

    // 39. house_cot_22 — C33 东岸飞马北苑 (火流星 Spitfire, 翔云 Soarin, 闪耀卫兵 Flash Sentry!!)
    {
      id: 'house_cot_22',
      buildingKey: 'cottage_sage_vine',
      x: 3537, y: 1235, doorX: 3537, doorY: 1243,
      template: 'l_garden_cottage',
      paletteName: 'sage_wonderbolt',
      palette: {
        voidBg: '#16211c',
        roofHi: '#7db882', roofMid: '#528a58', roofSh: '#2e5733',
        wallStyle: 'sage', wallA: '#d9ebd4', wallB: '#c7dec2',
        timberHi: '#8a6b48', timberMid: '#5c442a', timberSh: '#332414',
        trimHi: '#ffd86b', trimMid: '#c99b36', trimSh: '#805c16',
        wainHi: '#6b91c9', wainLight: '#4e73ab', wainMid: '#36568a', wainSh: '#223961', wainOut: '#142440',
        floorWood: 'honey', sunroomFloorKind: 'stone_strip',
        winStyle: 'clear', finial: '#ffd859'
      },
      meta: {
        zhName: '火流星、翔云与闪耀卫兵的飞马北苑',
        enName: "Spitfire, Soarin & Flash's Northern Villa",
        icon: '⚡', color: '#ffd447',
        subtitle: '奇迹闪电队长的奖杯柜、翔云的苹果派圆桌、闪耀卫兵的点唱机与阳光云榻'
      },
      zones: { loft: '奇迹闪电荣誉卧区', east: '东翼石砌云榻休整间', eastIcon: '☁️', main: '飞马北苑战术与音乐厅', mainIcon: '⚡' },
      decals: [
        { key: 'rug_cloud_rainbow', x: 180, y: 250 },
        { key: 'rd_wonderbolts_poster', x: 180, y: 68 },
        { key: 'door_mat_exit', x: 180, y: 382 }
      ],
      props: [
        { key: 'cot_bed_blue', x: 90, y: 144, label: '奇迹闪电蓝金卧床' },
        { key: 'rd_trophy_shelf', x: 188, y: 130, label: '火流星的飞行竞赛金杯架' },
        { key: 'aj_cider_barrels', x: 274, y: 132, label: '翔云私藏的苹果汁橡木桶' },
        { key: 'cot_dining_table', x: 144, y: 252, label: '翔云最爱的苹果派分享圆桌' },
        { key: 'cot_cottage_chair', x: 204, y: 254, label: '奇迹闪电蓝木椅' },
        { key: 'bowl_jukebox', x: 272, y: 250, label: '闪耀卫兵的摇滚吉他点唱机' },
        // East Stone Patio Sunroom: Cloud Lounger!
        { key: 'rd_cloud_lounger', x: 412, y: 228, label: '飞行特训后云朵大软榻' },
        { key: 'potted_fern', x: 448, y: 304 },
        { key: 'lamp_floor_warm', x: 60, y: 352 },
        { key: 'potted_fern', x: 298, y: 352 }
      ],
      roomLights: [
        { x: 180, y: 248, r: 102, color: '255, 236, 174', strength: 0.72, flicker: false },
        { x: 412, y: 236, r: 92, color: '204, 240, 255', strength: 0.68, flicker: false }
      ],
      interactables: [
        { id: 'c22_pie', x: 144, y: 258, r: 46, label: '翔云的苹果派圆桌', icon: '🥧', bubble: '翔云小心翼翼护着桌上的金黄格纹苹果派：“这次绝对不会掉到地上了！”🥧💛', fxKind: 'heart', fxColor: '#ffd447', pickupItem: 'apple' },
        { id: 'c22_trophy', x: 188, y: 136, r: 46, label: '飞行竞赛金杯架', icon: '🏆', bubble: '火流星擦得锃亮的奇迹闪电特技飞行冠军奖杯，旁边挂着训练哨和战术编队图！⚡🏆', fxKind: 'sparkle', fxColor: '#ffd859' },
        { id: 'c22_juke', x: 272, y: 256, r: 46, label: '摇滚吉他点唱机', icon: '🎸', bubble: '闪耀卫兵刚录好一段明快的电吉他独奏，节奏轻快得让翅膀都忍不住打拍子！🎸✨', fxKind: 'confetti', fxColor: '#75d4ff' }
      ],
      residents: []
    },

    // 40. house_cot_23 — C34 白尾林秋叶藤屋 (秋焰 Autumn Blaze, 雾鬃 Mistmane!!)
    {
      id: 'house_cot_23',
      buildingKey: 'cottage_sage_vine',
      x: 4072, y: 1132, doorX: 4072, doorY: 1140,
      template: 'l_garden_cottage',
      paletteName: 'autumn_kirin',
      palette: {
        voidBg: '#1c1f14',
        roofHi: '#d97a4a', roofMid: '#ad5328', roofSh: '#6b2d12',
        wallStyle: 'plaster', wallA: '#f7ebd4', wallB: '#ebdab9',
        timberHi: '#9e6840', timberMid: '#6b4224', timberSh: '#3b210f',
        trimHi: '#f0be78', trimMid: '#bd8742', trimSh: '#78501f',
        wainHi: '#85b878', wainLight: '#649658', wainMid: '#48733e', wainSh: '#2e4d27', wainOut: '#1b3016',
        floorWood: 'cedar', sunroomFloorKind: 'moss_flagstone',
        sunRoofHi: '#f09454', sunRoofMid: '#c4642b', sunRoofSh: '#7d3812',
        winStyle: 'conservatory', finial: '#ff9e59'
      },
      meta: {
        zhName: '秋焰与雾鬃的白尾林花木藤屋',
        enName: "Autumn Blaze & Mistmane's Botanical Cottage",
        icon: '🍁', color: '#ff9152',
        subtitle: '麒麟秋焰的暖石壁炉与即兴歌唱麦、远古美之柱雾鬃的奇花莲泉温室'
      },
      zones: { loft: '秋焰的暖炉故事角', east: '雾鬃的奇花莲泉花房', eastIcon: '🪷', main: '白尾林麒麟花木厅', mainIcon: '🍁' },
      decals: [
        { key: 'cot_rug_oval_sage', x: 180, y: 250 },
        { key: 'door_mat_exit', x: 180, y: 382 }
      ],
      props: [
        { key: 'cot_bed_sage', x: 90, y: 144, label: '森林叶语青藤床' },
        { key: 'cot_fireplace_stone', x: 188, y: 132, label: '秋焰的暖火闲聊石炉' },
        { key: 'cmc_stage_mic', x: 274, y: 134, label: '秋焰的即兴吟游麦架' },
        { key: 'fs_floral_armchair', x: 102, y: 252, label: '白尾林花纹扶手椅' },
        { key: 'fs_critter_nook', x: 196, y: 252, label: '林间小松鼠与小鸟软窝' },
        { key: 'spa_bamboo_pot', x: 282, y: 254, label: '东方古韵翠竹莲盆' },
        // East Mistmane Botanical Conservatory!
        { key: 'cot_flower_bar', x: 412, y: 214, label: '雾鬃的奇花异草培育台' },
        { key: 'spa_lotus_fountain', x: 412, y: 294, label: '美之柱清泉粉莲池' },
        { key: 'lamp_floor_warm', x: 60, y: 352 },
        { key: 'potted_fern', x: 298, y: 352 }
      ],
      roomLights: [
        { x: 188, y: 146, r: 96, color: '255, 192, 126', strength: 0.76, flicker: true },
        { x: 412, y: 248, r: 96, color: '214, 255, 210', strength: 0.72, flicker: false }
      ],
      interactables: [
        { id: 'c23_mic', x: 274, y: 140, r: 46, label: '秋焰的即兴吟游麦', icon: '🎤', bubble: '“哇哦你来啦！快坐快坐，我刚写了十七段关于小马谷落叶的歌，要不要听我一口气唱完？！”🍁🎶', fxKind: 'confetti', fxColor: '#ff9152' },
        { id: 'c23_fountain', x: 412, y: 300, r: 48, label: '美之柱粉莲池', icon: '🪷', bubble: '雾鬃用温柔的远古花木魔法悉心呵护着温室里的每一株奇花，连空气都闪耀着宁静之美！🪷✨', fxKind: 'sparkle', fxColor: '#8ce885', pickupItem: 'flower' }
      ],
      residents: []
    },

    // 41. house_cot_25 — C37 东林青藤花屋 (榛果松饼|陶瓷彩绘师, 金盏糖霜|甜点试吃员, 焦糖谷粒|陶瓷彩绘师)
    {
      id: 'house_cot_25',
      buildingKey: 'cottage_sage_vine',
      x: 4082, y: 1539, doorX: 4082, doorY: 1547,
      template: 'l_garden_cottage',
      paletteName: 'moss_ceramic',
      palette: {
        voidBg: '#192119',
        roofHi: '#85b87a', roofMid: '#598a50', roofSh: '#33572d',
        wallStyle: 'plaster', wallA: '#eef5e6', wallB: '#dde8d3',
        timberHi: '#9e704c', timberMid: '#6e492d', timberSh: '#3d2616',
        trimHi: '#e3b888', trimMid: '#b08252', trimSh: '#6e4d2c',
        wainHi: '#c98259', wainLight: '#a8643e', wainMid: '#824929', wainSh: '#542c16', wainOut: '#33180a',
        floorWood: 'walnut', sunroomFloorKind: 'stone_strip',
        winStyle: 'oak', finial: '#63d9c3'
      },
      meta: {
        zhName: '东林青藤彩陶拉坯工坊',
        enName: 'East Woods Ceramic & Pottery Studio',
        icon: '🏺', color: '#8ad47e',
        subtitle: '榛果松饼与焦糖谷粒的彩陶拉坯转盘、暖砖烤窑与金盏松饼茶桌'
      },
      zones: { loft: '北侧陶窑与卧阁', east: '东翼拉坯晒陶阳光房', eastIcon: '🏺', main: '青藤彩陶手作主厅', mainIcon: '🎨' },
      decals: [
        { key: 'rug_patchwork_apple', x: 180, y: 250 },
        { key: 'door_mat_exit', x: 180, y: 382 }
      ],
      props: [
        { key: 'cot_bed_amber', x: 90, y: 144, label: '焦糖格纹乡村床' },
        { key: 'sc_oven_brick', x: 192, y: 132, label: '双用暖砖陶艺烤窑' },
        { key: 'cot_wardrobe', x: 278, y: 132, label: '釉料罐与彩绘围裙柜' },
        { key: 'aj_rocking_chair', x: 98, y: 252, label: '釉色构思实木摇椅' },
        { key: 'cot_muffin_table', x: 186, y: 252, label: '金盏糖霜的榛果松饼茶桌' },
        { key: 'cot_cottage_chair', x: 252, y: 254, label: '陶艺师彩绘木椅' },
        // East Stone-Flagged Pottery Sunroom!
        { key: 'cot_potter_wheel', x: 410, y: 224, label: '脚踏旋转拉坯转盘与彩陶群' },
        { key: 'potted_fern', x: 374, y: 304, label: '自制手绘青釉花盆' },
        { key: 'potted_fern', x: 452, y: 304, label: '自制赤陶盆栽' },
        { key: 'lamp_floor_warm', x: 60, y: 352 },
        { key: 'potted_fern', x: 298, y: 352 }
      ],
      roomLights: [
        { x: 192, y: 146, r: 96, color: '255, 194, 128', strength: 0.76, flicker: true },
        { x: 410, y: 236, r: 92, color: '220, 250, 232', strength: 0.68, flicker: false }
      ],
      interactables: [
        { id: 'c25_wheel', x: 410, y: 230, r: 48, label: '彩陶拉坯转盘', icon: '🏺', bubble: '榛果松饼与焦糖谷粒刚拉出一对优雅的湖蓝釉花瓶，放在石砖花房里迎着清风阴干！🏺✨', fxKind: 'sparkle', fxColor: '#63d9c3' },
        { id: 'c25_muffin', x: 186, y: 258, r: 46, label: '榛果松饼茶桌', icon: '🧁', bubble: '拉坯间隙来一块金盏糖霜烤的榛果松饼，沾着一点泥巴的笑脸特别可爱！🧁💛', fxKind: 'heart', fxColor: '#ffd466', pickupItem: 'cupcake' }
      ],
      residents: []
    },

    // 42. house_cot_27 — C41 钟楼东青藤小屋 (紧邻东岸钟楼 -> 神秘博士的齿轮沙漏工坊分室!)
    {
      id: 'house_cot_27',
      buildingKey: 'cottage_sage_vine',
      x: 3690, y: 2440, doorX: 3690, doorY: 2448,
      template: 'l_garden_cottage',
      paletteName: 'brass_temporal',
      palette: {
        voidBg: '#121d21',
        roofHi: '#6eb8a3', roofMid: '#438775', roofSh: '#235246',
        wallStyle: 'striped', wallA: '#dceee8', wallB: '#c9e0d8', stripeW: 14,
        timberHi: '#9e7544', timberMid: '#6b4b26', timberSh: '#382510',
        trimHi: '#ffe073', trimMid: '#c99c36', trimSh: '#805e16',
        wainHi: '#d4a64a', wainLight: '#b38632', wainMid: '#8c641f', wainSh: '#5c3f10', wainOut: '#382406',
        floorWood: 'honey', sunroomFloorKind: 'stone_strip',
        sunWallA: '#e8f5f0', sunWallB: '#d6eae3',
        winStyle: 'clear', finial: '#4de6ff'
      },
      meta: {
        zhName: '钟楼东侧沙漏与时空蓝图工坊',
        enName: "Doctor Whooves' Hourglass & Gear Annex",
        icon: '⏳', color: '#4de6ff',
        subtitle: '紧邻东岸钟楼的神秘博士蓝图沙漏书桌、黄铜巨齿、摆钟柜与观星花房'
      },
      zones: { loft: '北侧摆钟与休息卧区', east: '东翼黄铜齿轮机械房', eastIcon: '⚙️', main: '时空蓝图与沙漏工坊', mainIcon: '⏳' },
      decals: [
        { key: 'cot_rug_oval_blue', x: 168, y: 252 },
        { key: 'door_mat_exit', x: 180, y: 382 }
      ],
      props: [
        { key: 'cot_bed_blue', x: 90, y: 144, label: '时空深蓝拼布床' },
        { key: 'clk_pendulum_case', x: 188, y: 132, label: '精密黄铜大摆钟柜' },
        { key: 'lib_telescope', x: 274, y: 132, label: '星时校准黄铜望远镜' },
        { key: 'cot_hourglass_desk', x: 122, y: 252, label: '神秘博士的沙漏与时空蓝图桌' },
        { key: 'qs_armchair_plush', x: 214, y: 254, label: '领结绅士思考扶手椅' },
        { key: 'cot_cottage_chair', x: 278, y: 254, label: '助手彩绘木椅' },
        // East Stone Clockwork Sunroom!
        { key: 'clk_giant_gear', x: 412, y: 218, label: '咬合运转的巨型钟表黄铜齿轮' },
        { key: 'clk_horology_bench', x: 412, y: 304, label: '钟表精密校时工作台' },
        { key: 'lamp_floor_warm', x: 60, y: 352 },
        { key: 'potted_fern', x: 298, y: 352 }
      ],
      roomLights: [
        { x: 118, y: 244, r: 98, color: '115, 235, 255', strength: 0.78, flicker: true },
        { x: 412, y: 236, r: 92, color: '255, 224, 152', strength: 0.70, flicker: false }
      ],
      interactables: [
        { id: 'c27_desk', x: 118, y: 258, r: 48, label: '沙漏与时空蓝图桌', icon: '⏳', bubble: '“Allons-y!” ⏳✨ 蓝色图纸上画满了令人眼花缭乱的齿轮公式，青色时空水晶灯正微微嗡鸣！', fxKind: 'sparkle', fxColor: '#4de6ff' },
        { id: 'c27_gear', x: 412, y: 230, r: 48, label: '巨型钟表黄铜齿轮', icon: '⚙️', bubble: '咔哒、咔哒——东岸钟楼的备用巨型黄铜齿轮就在这里校准保养，连栗子木笛路过都要看呆！⚙️💛', fxKind: 'sparkle', fxColor: '#ffd859' },
        { id: 'c27_pendulum', x: 188, y: 138, r: 44, label: '精密黄铜大摆钟', icon: '🕰️', bubble: '“时间可不是单纯的直线，它更像一团摇摇晃晃的时空毛线球！”🕰️🌀', fxKind: 'heart', fxColor: '#8cd9ff' }
      ],
      residents: []
    }
  ];

  // ===========================================================================
  // REGISTER ALL 42 COTTAGE INTERIORS + ALL 42 EXTERIOR PORTALS
  // ===========================================================================
  for (let i = 0; i < COTTAGES.length; i++) {
    const c = COTTAGES[i];
    const seed = (i + 1) * 37 + 19;
    const shell = makeTemplateShell(c.template, c.meta.zhName, c.zones || {});

    const layout = {
      id: c.id,
      w: shell.w,
      h: shell.h,
      stairX: shell.stairX,
      voidBg: c.palette.voidBg || '#1e1824',
      templateName: c.template,
      paletteName: c.paletteName,
      spawn: shell.spawn,
      exitZone: shell.exitZone,
      walkShapes: shell.walkShapes,
      minimapLinks: shell.minimapLinks,
      resolveZone: shell.resolveZone,
      decals: c.decals,
      props: c.props,
      roomLights: c.roomLights || [],
      interactables: c.interactables || [],
      residents: c.residents || []
    };

    let backdropFn;
    if (c.template === 'tudor_townhouse') {
      backdropFn = buildTudorBackdrop(c.palette, seed);
    } else if (c.template === 'loft_cottage') {
      backdropFn = buildLoftCottageBackdrop(c.palette, seed);
    } else if (c.template === 'bay_hearth_cottage') {
      backdropFn = buildBayHearthBackdrop(c.palette, seed);
    } else {
      backdropFn = buildLGardenBackdrop(c.palette, seed);
    }

    PI.registerInterior(c.id, Object.assign({
      ownerId: null,
      allowFly: false,
      cloudWalkSpell: false,
      ambientDim: 0.45
    }, c.meta), layout, backdropFn);

    PI.registerExteriorPortal({
      id: 'portal_' + c.id,
      targetId: c.id,
      label: c.meta.zhName + '正门',
      prompt: '按 E 或点击进入 ' + c.meta.zhName + ' ' + c.meta.icon,
      x: c.doorX,
      y: c.doorY + 2,
      r: 34,
      returnX: c.doorX,
      returnY: c.doorY + 26
    });
  }

  global.PonyvilleCottageInteriors = {
    COUNT: COTTAGES.length,
    IDS: COTTAGES.map(c => c.id),
    COTTAGES
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = global.PonyvilleCottageInteriors;
  }
})(typeof window !== 'undefined' ? window : globalThis);
