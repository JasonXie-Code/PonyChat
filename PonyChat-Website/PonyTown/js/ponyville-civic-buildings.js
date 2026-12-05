const PonyvilleCivicBuildings = (function () {
  'use strict';

  const {
    normalizeSeason, makeCanvas, hash2, PixelBuf, drawShadow, drawArchedWindow,
    drawSparkle, drawPumpkin,
    buildWavingFlagPatch, buildSparklePatch, buildClockPatch
  } = PonyvilleSpriteTools;
  const {
    SHINGLE_PALS, paintScallopedShingles, paintPlasterWall, paintFieldstone,
    paintFlagstoneStoop, paintBeamV, paintBeamH, paintArchedDoor, paintCottageWindow,
    paintChimney, paintEyebrowDormer, paintAwning, paintVines, paintHangingLantern,
    paintTopiary
  } = PonyvilleFacades;

  // =========================================================================
  // GRAND CENTERPIECE: PONYVILLE TOWN HALL (Circular Tiered Magenta Spire!)
  // =========================================================================
  function buildTownHall(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 264, h = 296;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 132, groundY = 278;
    drawShadow(ctx, cx, groundY + 3, 110, 22, 0.26);

    const pb = new PixelBuf(w, h);
    const wallL = 42, wallR = 222, wallTop = 158;
    const beam = { hi: '#b57e4f', mid: '#8c5c36', sh: '#59361c' };
    const roseRoofPal = {
      hi: '#f07eab', mid: '#d6568b', mid2: '#c24378', sh: '#9c2d5d',
      rim: '#611838', ridgeHi: '#fa9ec4', ridgeSh: '#80214a'
    };

    // 1. Circular 2-Story Civic Rotunda Cream Stucco Walls with 3D Cylindrical Shading & Under-Eave Shadow!
    for (let y = wallTop; y <= groundY - 14; y++) {
      for (let x = wallL; x <= wallR; x++) {
        const relX = (x - cx) / ((wallR - wallL) / 2);
        const grain = hash2(x >> 1, y >> 1, 203);
        let col = '#f6ecd2';
        if (y < wallTop + 7) {
          col = y < wallTop + 3 ? '#c4b08b' : '#dbcaa6'; // deep under-eave cast shadow
        } else if (y > 215 && y < 221) {
          col = '#d9c8a5'; // cast shadow under teal cornice belt
        } else if (relX < -0.58) {
          col = grain > 0.25 ? '#fff9e8' : '#faf0d7';
        } else if (relX < -0.18) {
          col = grain > 0.72 ? '#fff8e6' : '#f7edd2';
        } else if (relX > 0.62) {
          col = grain > 0.30 ? '#d9c6a0' : '#cbb68d';
        } else if (relX > 0.30) {
          col = grain > 0.45 ? '#e8d8b7' : '#dfd0ae';
        } else {
          col = grain > 0.82 ? '#fcf4df' : (grain < 0.12 ? '#eadbc0' : '#f5ebd0');
        }
        pb.set(x, y, col);
      }
    }

    // 2. Carved Warm River-Stone Civic Foundation Plinth & Molded Limestone Water-Table!
    paintFieldstone(pb, wallL - 2, wallR + 2, groundY - 13, groundY, 207, true);
    pb.rect(wallL - 3, groundY - 15, wallR - wallL + 7, 3, '#ded4be');
    pb.rect(wallL - 3, groundY - 15, wallR - wallL + 7, 1, '#fff9eb');
    pb.rect(wallL - 2, groundY - 12, wallR - wallL + 5, 1, '#8c806c');

    // 3. Sculpted Teal Civic Cornice Band with Carved Dentil Molding + Upper Timber Eave Beam!
    pb.rect(wallL - 3, 210, wallR - wallL + 7, 7, '#4aa8a2');
    pb.rect(wallL - 3, 210, wallR - wallL + 7, 2, '#86dfd9');
    pb.rect(wallL - 3, 215, wallR - wallL + 7, 2, '#2d7572');
    for (let dx = wallL; dx <= wallR - 2; dx += 7) {
      pb.rect(dx, 217, 3, 2, '#d4c3a1');
      pb.set(dx, 217, '#fff7e6');
    }
    paintBeamH(pb, wallL - 2, wallR + 2, wallTop, 5, beam);

    // 4. Beveled Walnut Timber Pilaster Columns with Carved Stone Capitals & Plinth Bases!
    for (const px of [wallL, 84, 174, wallR - 5]) {
      paintBeamV(pb, px, wallTop + 3, groundY - 15, 6, beam);
      // Carved sandstone capitals under eave & under cornice
      pb.rect(px - 1, wallTop + 5, 8, 3, '#efe4cb');
      pb.rect(px - 1, wallTop + 5, 8, 1, '#ffffff');
      pb.rect(px - 1, 207, 8, 3, '#efe4cb');
      pb.rect(px - 1, 207, 8, 1, '#ffffff');
      // Small diagonal timber knee-braces near eaves
      pb.line(px + 2, wallTop + 14, px + (px < cx ? 9 : -4), wallTop + 5, beam.mid, 2);
    }

    // 5. Tiered Carved Granite Civic Entrance Steps & Semicircular Flagstone Plaza Stoop!
    paintFlagstoneStoop(pb, cx, groundY + 1, 34, 6, season);
    for (let s = 0; s < 3; s++) {
      const sy = groundY - 1 - s * 3;
      const shw = 30 - s * 3;
      pb.rect(cx - shw, sy, shw * 2 + 1, 3, s === 0 ? '#b8b1a4' : (s === 1 ? '#cfc7b8' : '#e3dccb'));
      pb.rect(cx - shw, sy, shw * 2 + 1, 1, '#fffaf0');
      pb.rect(cx - shw, sy + 2, shw * 2 + 1, 1, '#787166');
    }

    // 6. Grand Recessed Arched Oak Civic Double Doors with Carved Stone Voussoirs, Panels & Brass Hardware!
    const doorTop = 224, doorBot = groundY - 5, doorHW = 20;
    const archY = doorTop + 12;
    // Outer carved cream-stone arched portal frame with alternating stone voussoirs
    for (let y = doorTop - 4; y <= doorBot; y++) {
      for (let x = cx - doorHW - 5; x <= cx + doorHW + 5; x++) {
        const dx = x - cx, dy = y - archY;
        if (y < archY && Math.hypot(dx / (doorHW + 5), dy / 16) > 1.0) continue;
        const isEdge = Math.abs(dx) === doorHW + 5 || (y < archY && Math.hypot(dx / (doorHW + 5), dy / 16) > 0.90);
        const ang = y < archY ? Math.atan2(dy, dx) : y * 0.22;
        const blk = Math.floor((ang + 5) * 3.8) % 2 === 0;
        let col = blk ? '#ede4d0' : '#d6c9b0';
        if (dx < -4 && y < archY + 6) col = blk ? '#fff9ed' : '#e6dac3';
        else if (dx > doorHW) col = '#bfb197';
        if (isEdge) col = '#5c4632';
        pb.set(x, y, col);
      }
    }
    // Carved keystone crowning the arch
    pb.rect(cx - 3, doorTop - 6, 7, 6, '#fff8e8');
    pb.rect(cx - 3, doorTop - 1, 7, 1, '#9c8c72');
    // Recessed paneled walnut/oak double doors with deep inner shadow
    for (let y = doorTop; y <= doorBot; y++) {
      for (let x = cx - doorHW; x <= cx + doorHW; x++) {
        const dx = x - cx, dy = y - archY;
        if (y < archY && Math.hypot(dx / doorHW, dy / 12) > 1.0) continue;
        const isRecess = Math.abs(dx) === doorHW || (y < archY && Math.hypot(dx / doorHW, dy / 12) > 0.86) || y === doorTop;
        let col;
        if (isRecess) {
          col = '#381e0f';
        } else if (dx === 0 || dx === -1) {
          col = '#4a2914'; // center astragal seam
        } else {
          const plank = (Math.abs(dx) % 5 === 0);
          col = plank ? '#61381b' : (dx < -6 ? '#a86c3e' : (dx > 8 ? '#7a4925' : '#945c33'));
        }
        pb.set(x, y, col);
      }
    }
    // Carved recessed door molding panels + glowing arched fanlight transom glass at top!
    for (let y = doorTop + 2; y <= archY - 1; y++) {
      for (let x = cx - doorHW + 3; x <= cx + doorHW - 3; x++) {
        const dx = x - cx, dy = y - archY;
        if (Math.hypot(dx / (doorHW - 3), dy / 10) > 1.0) continue;
        const radial = Math.abs(dx) <= 1 || Math.abs(dx * 0.6 + dy) < 1.1 || Math.abs(dx * 0.6 - dy) < 1.1;
        pb.set(x, y, radial ? '#593319' : (y < doorTop + 6 ? '#fff6bf' : '#ffd25c'));
      }
    }
    pb.rect(cx - doorHW + 1, archY, doorHW * 2 - 1, 2, '#543017');
    for (const side of [-1, 1]) {
      const lx = side < 0 ? cx - 16 : cx + 4;
      // Upper & lower recessed oak door panels
      pb.rect(lx, 240, 12, 13, '#6e4020');
      pb.rect(lx + 1, 241, 10, 11, '#8a542d');
      pb.rect(lx + 1, 241, 10, 1, '#b57b4a');
      pb.rect(lx, 256, 12, 13, '#6e4020');
      pb.rect(lx + 1, 257, 10, 11, '#8a542d');
      pb.rect(lx + 1, 257, 10, 1, '#b57b4a');
      // Wrought-iron hinge straps
      pb.rect(side < 0 ? cx - doorHW + 1 : cx + doorHW - 5, 243, 5, 2, '#3d3945');
      pb.rect(side < 0 ? cx - doorHW + 1 : cx + doorHW - 5, 263, 5, 2, '#3d3945');
    }
    // Gleaming brass civic door rings & handles
    pb.rect(cx - 4, 252, 2, 5, '#f2c744'); pb.set(cx - 4, 252, '#fff8c7');
    pb.rect(cx + 2, 252, 2, 5, '#f2c744'); pb.set(cx + 2, 252, '#fff8c7');

    // Twin Warm Wrought-Iron Civic Wall Lanterns flanking Grand Entrance!
    const lLantern = paintHangingLantern(pb, cx - 26, 229, -1);
    const rLantern = paintHangingLantern(pb, cx + 26, 229, 1);

    // 7. Mayor Mare's Sculpted Upper Speaker Balcony + Arched French Balcony Doors + Seasonal Garland!
    // Arched glowing French doors opening onto balcony
    paintArchedDoor(pb, cx, 169, 206, 14, {
      trimCol: '#f2e8d0', trimHi: '#ffffff', trimSh: '#bfb093',
      doorHi: '#9e653a', doorMid: '#82502c', doorSh: '#5e371c',
      doubleDoor: true, peepWindow: false
    }, season);
    // Warm French-door glass panes inside both balcony leaves
    for (const gx of [cx - 10, cx + 3]) {
      pb.rect(gx, 179, 8, 17, '#593319');
      pb.rect(gx + 1, 180, 6, 15, '#ffd461');
      pb.rect(gx + 1, 180, 6, 6, '#fff6c2');
      pb.rect(gx + 1, 187, 6, 1, '#593319');
      pb.set(gx + 2, 181, '#ffffff');
    }
    // Balcony sculpted stone floor slab + carved teal fascia + 5 carved corbel brackets
    pb.rect(cx - 35, 207, 71, 6, '#e8dfc9');
    pb.rect(cx - 35, 207, 71, 2, '#ffffff');
    pb.rect(cx - 35, 211, 71, 3, '#4aa8a2');
    pb.rect(cx - 35, 214, 71, 1, '#2b6b68');
    for (let bx = cx - 30; bx <= cx + 30; bx += 15) {
      pb.rect(bx - 2, 215, 5, 4, '#c7b89c');
      pb.rect(bx - 1, 215, 3, 2, '#efe5cf');
    }
    // Ornate Turned Ivory Balustrade + Corner Newel Posts + Golden Orb Finials!
    for (let bx = cx - 30; bx <= cx + 30; bx += 6) {
      pb.rect(bx - 1, 198, 3, 9, '#d6cab2');
      pb.rect(bx, 198, 1, 9, '#ffffff');
      pb.rect(bx - 1, 201, 3, 2, '#fffaf0'); // turned baluster belly
    }
    pb.rect(cx - 36, 195, 73, 4, '#e6dcc5');
    pb.rect(cx - 36, 195, 73, 2, '#ffffff');
    pb.rect(cx - 36, 198, 73, 1, '#a6977d');
    for (const nx of [cx - 35, cx + 31]) {
      pb.rect(nx, 194, 5, 14, '#e0d4bc');
      pb.rect(nx + 1, 194, 2, 14, '#ffffff');
      pb.ellipse(nx + 2, 192, 3, 3, '#f2c744');
      pb.set(nx + 1, 191, '#fff8c2');
    }
    // Mayor's Carved Walnut Speaker Podium centered on Balcony + Golden Microphone Emblem!
    pb.rect(cx - 7, 191, 15, 16, '#7a4925');
    pb.rect(cx - 6, 192, 13, 14, '#965d34');
    pb.rect(cx - 8, 190, 17, 3, '#b57b4a');
    pb.rect(cx - 8, 190, 17, 1, '#deb07e');
    pb.ellipse(cx, 197, 3, 3, '#f2c744');
    pb.set(cx, 196, '#fff8c2');
    // Festive Seasonal Swag Garland draped gracefully across left & right balcony balustrade!
    const swagLeaf = winter ? '#397358' : (autumn ? '#b85024' : (spring ? '#52b846' : '#3d9940'));
    const swagHi   = winter ? '#84bfa3' : (autumn ? '#eb9c34' : (spring ? '#8ee861' : '#73cf55'));
    const swagBlooms = winter
      ? ['#e63946', '#ffffff', '#ffd166']
      : (spring ? ['#ff85c0', '#ffe859', '#ffffff'] : (autumn ? ['#e63946', '#f2be38', '#eb7a28'] : ['#ff6ea8', '#ffe459', '#ff9ec7']));
    for (const [sx0, sx1] of [[cx - 31, cx - 9], [cx + 9, cx + 31]]) {
      for (let x = sx0; x <= sx1; x++) {
        const u = (x - sx0) / Math.max(1, sx1 - sx0);
        const sy = Math.round(199 + Math.sin(u * Math.PI) * 5);
        pb.ellipse(x, sy, 2, 1.5, swagLeaf);
        if ((x & 1) === 0) pb.set(x, sy - 1, swagHi);
        if (Math.abs(x - (sx0 + sx1) / 2) < 9 && (x % 5 === 0)) {
          pb.rect(x, sy, 2, 2, swagBlooms[Math.abs(x) % swagBlooms.length]);
        }
      }
    }
    if (winter) {
      pb.rect(cx - 35, 194, 27, 2, '#ffffff');
      pb.rect(cx + 9, 194, 27, 2, '#ffffff');
    }

    // 8. Four Tall Recessed Arched Civic Windows with Teal Louvered Shutters, Sills & Blooming Flowerboxes!
    const winOptsUpper = {
      shape: 'arch', frameCol: '#5e381d', frameHi: '#a67042',
      shutterCol: '#52b5ae', shutterHi: '#85dfd8', shutterDk: '#2d7570', shutterW: 5,
      flowerbox: true, bloomCols: ['#ff78b4', '#ffe459', '#85e0ff']
    };
    const winOptsLower = {
      shape: 'arch', frameCol: '#5e381d', frameHi: '#a67042',
      shutterCol: '#52b5ae', shutterHi: '#85dfd8', shutterDk: '#2d7570', shutterW: 5,
      sill: true
    };
    paintCottageWindow(pb, 63, 171, 9, 25, winOptsUpper, season);
    paintCottageWindow(pb, 201, 171, 9, 25, winOptsUpper, season);
    paintCottageWindow(pb, 63, 227, 9, 26, winOptsLower, season);
    paintCottageWindow(pb, 201, 227, 9, 26, winOptsLower, season);

    // 9. Iconic Rose-Magenta Scalloped Conical Civic Roof (Rich Shingles, Eaves Trim & Directional Lighting!)
    const roofTop = 48, roofBot = 162;
    paintScallopedShingles(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(5 + Math.pow(f, 0.87) * 99);
      return { xL: cx - half, xR: cx + half };
    }, roseRoofPal, { seed: 211, tileW: 8, pitchY: 5, cx, ridge: false, scallopEave: true, season, snowFrac: 0.56 });

    // Ornate Cream-and-Gold Molded Eaves Fascia Rim framing bottom of conical roof
    for (let x = cx - 103; x <= cx + 103; x++) {
      const drop = (Math.abs(x - cx) % 8 < 4) ? 1 : 0;
      pb.set(x, roofBot + 1, '#fff7e6');
      pb.set(x, roofBot + 2, '#d9c5a0');
      if (drop) pb.set(x, roofBot + 3, '#7a2548');
    }

    // 10. Sculpted Clock Dormer Hood + Crisp Gilded Ponyville Town Hall Clockface!
    const clkY = 134;
    // Small curved scalloped hood & cream bargeboard sheltering the civic clock
    for (let y = 104; y <= 130; y++) {
      const f = (y - 104) / 26;
      const half = Math.round(4 + Math.pow(f, 0.82) * 21);
      for (let x = cx - half; x <= cx + half; x++) {
        const isTrim = Math.abs(x - cx) >= half - 2 || y <= 106;
        let col = isTrim ? (x < cx ? '#fff8e6' : '#d6c4a3') : (winter && y < 118 ? '#eef8ff' : ((y % 4 === 0) ? '#942956' : '#c9497d'));
        pb.set(x, y, col);
      }
    }
    // Gilded bronze outer clock bezel with subtle 3D shading & golden scrollwork lugs
    pb.ellipse(cx, clkY, 18, 18, '#5e3819');
    pb.ellipse(cx, clkY, 17, 17, '#c78c28');
    pb.ellipse(cx - 1, clkY - 1, 16, 16, '#f5cc4c');
    pb.ellipse(cx, clkY, 15, 15, '#99641b');
    // Recessed ivory clock dial with subtle upper inner rim shadow
    pb.ellipse(cx, clkY, 13.5, 13.5, '#fffdf5');
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2 - Math.PI / 2;
      const isCard = (a % 3 === 0);
      const rIn = isCard ? 9.2 : 10.5;
      const rOut = 12.2;
      pb.line(
        Math.round(cx + Math.cos(ang) * rIn), Math.round(clkY + Math.sin(ang) * rIn),
        Math.round(cx + Math.cos(ang) * rOut), Math.round(clkY + Math.sin(ang) * rOut),
        isCard ? '#4a2e1a' : '#8c6d52', 1
      );
    }
    // Gilded center boss (live real-time clock hands animated via buildClockPatch!)
    pb.ellipse(cx, clkY, 2, 2, '#f2c744');
    pb.set(cx, clkY - 1, '#fff8c7');
    // Subtle decorative teal & gold ribbon bracket beneath clock bezel
    pb.rect(cx - 10, clkY + 17, 21, 3, '#4aa8a2');
    pb.rect(cx - 7, clkY + 18, 15, 2, '#f2c744');

    // 11. Tall Ribbed Magenta-and-Gold Civic Spire & Gleaming Finial Crown! (y: 4..52)
    // Collared turret pedestal crowning roof apex
    pb.rect(cx - 9, 44, 19, 6, '#e6d8bd');
    pb.rect(cx - 9, 44, 19, 2, '#ffffff');
    pb.rect(cx - 10, 48, 21, 3, '#4aa8a2');
    // Tapered shaded spire shaft with golden ring bands
    for (let y = 18; y <= 44; y++) {
      const hw = Math.max(2, Math.round(2 + ((y - 18) / 26) * 4));
      for (let x = cx - hw; x <= cx + hw; x++) {
        let col = x < cx ? '#e36498' : (x > cx + 1 ? '#8a2550' : '#bd3f73');
        if (y === 28 || y === 37) col = x < cx ? '#ffe47a' : '#c99322';
        pb.set(x, y, col);
      }
    }
    // Gleaming 3D-shaded golden orb finial & pointed spire needle (sparkle & pennant animated in animPatches!)
    pb.rect(cx - 1, 4, 2, 11, '#d9a326');
    pb.rect(cx - 1, 4, 1, 10, '#ffea8a');
    pb.ellipse(cx, 15, 5.5, 5.5, '#c78c20');
    pb.ellipse(cx - 1, 14, 4, 4, '#f7cf4d');
    pb.ellipse(cx - 2, 13, 2, 2, '#fff9cc');

    // 12. Seasonal Civic Plaza Accents flanking the Grand Entrance Steps!
    if (spring) {
      for (const px of [cx - 38, cx + 38]) {
        paintTopiary(pb, px, groundY, season);
      }
      pb.rect(cx - 25, groundY, 2, 1, '#ffb8dc');
      pb.rect(cx + 22, groundY + 1, 2, 1, '#ffe4f2');
    } else if (autumn) {
      paintTopiary(pb, cx - 40, groundY, season);
      paintTopiary(pb, cx + 40, groundY, season);
      drawPumpkin(pb, cx - 32, groundY - 3, 6);
      drawPumpkin(pb, cx - 23, groundY - 1, 4);
      drawPumpkin(pb, cx + 32, groundY - 3, 6);
    } else {
      paintTopiary(pb, cx - 38, groundY, season);
      paintTopiary(pb, cx + 38, groundY, season);
    }

    pb.outline('#3d182c');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const animPatches = [
      buildWavingFlagPatch({
        anchorX: cx + 1, anchorY: 5, len: 24, height: 8,
        frames: 8, fps: 8, amp: 2.0, freq: 0.30,
        col: '#d64587', hiCol: '#ff8ec2', shCol: '#992659',
        borderCol: '#f5cc4c', outlineCol: '#3d182c',
        shape: 'swallowtail', phase: 0.12
      }),
      buildClockPatch({
        cx, cy: clkY, hourLen: 6, minLen: 9, secLen: 10,
        handCol: '#2e1d16', secCol: '#c73e3a',
        bossCol: '#f2c744', bossHi: '#fff8c7'
      }),
      buildSparklePatch({
        points: [
          { x: cx - 2, y: 12, col: '#fff3a1', big: false, offset: 0 },
          { x: cx, y: 4, col: '#ffe880', big: false, offset: 6 }
        ],
        frames: 12, fps: 4
      })
    ];

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches,
      glowPoints: [
        { x: 63, y: 184, r: 28, color: '255, 224, 152' },
        { x: 201, y: 184, r: 28, color: '255, 224, 152' },
        { x: 63, y: 240, r: 28, color: '255, 224, 152' },
        { x: 201, y: 240, r: 28, color: '255, 224, 152' },
        { x: cx, y: 188, r: 26, color: '255, 224, 152' },
        { x: cx, y: clkY, r: 34, color: '255, 240, 184' },
        { ...lLantern, color: '255, 224, 152' },
        { ...rLantern, color: '255, 224, 152' }
      ]
    };
  }

  // =========================================================================
  // ADDITIONAL ICONIC S1–S3 PONYVILLE LANDMARKS!
  // =========================================================================
  function buildFountain(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 120, h = 108;
    const cx = 60, groundY = 88;

    // 1. Pre-bake the static grounded carved-stone fountain + marble pony statue once
    const basePb = new PixelBuf(w, h);
    const rimDark = winter ? '#7b8fa8' : (autumn ? '#7d7870' : '#7b8596');
    const rimMid = winter ? '#a6b7cc' : (autumn ? '#a8a298' : '#a8b1bf');
    const rimWall = winter ? '#c0cedf' : (autumn ? '#c4bdb2' : '#c3cbd6');
    const rimTop = winter ? '#eaf2fa' : (autumn ? '#eae3d8' : '#e6ebf2');
    const rimHi = autumn ? '#faf5eb' : '#ffffff';
    const waterDeep = winter ? '#3b9cc8' : (spring ? '#34b5e6' : (autumn ? '#297a94' : '#2d9fd4'));
    const waterMid = winter ? '#64bfe6' : (spring ? '#5cd4fa' : (autumn ? '#419bb5' : '#4ec2ec'));
    const waterLight = winter ? '#9ee2fa' : (spring ? '#a3eeff' : (autumn ? '#7ac3d6' : '#84e0fa'));

    // Stepped stone foundation skirt grounded solidly onto cobblestones (y = 75..88)
    basePb.ellipse(cx, 77, 47.6, 14.4, rimDark);
    basePb.ellipse(cx, 75, 46.6, 13.6, rimMid);

    // Thick vertical curved stone basin outer wall (gives true 3D height — ZERO floating!)
    for (let dy = 7; dy >= 0; dy--) {
      const col = dy >= 5 ? rimDark : (dy >= 2 ? rimMid : rimWall);
      basePb.ellipse(cx, 66 + dy, 44.6, 15.4, col);
    }
    // Subtle carved vertical ashlar stonework joints along front curved basin wall
    for (const dx of [-32, -16, 0, 16, 32]) {
      const yOff = Math.round(Math.sqrt(Math.max(0, 1 - (dx / 45) * (dx / 45))) * 15);
      basePb.line(cx + dx, 67 + yOff, cx + dx, 73 + yOff, '#6b7585', 1);
    }

    // Wide beveled marble top coping rim
    basePb.ellipse(cx, 65, 45, 16, rimTop);
    basePb.ellipse(cx, 64, 44, 15, rimHi);
    basePb.ellipse(cx, 65, 42, 14, rimTop);
    if (winter) {
      // Soft winter snow cap hugging the outer marble rim
      basePb.ellipse(cx - 28, 56, 10, 3, '#f7fcff');
      basePb.ellipse(cx + 26, 56, 10, 3, '#f7fcff');
      basePb.ellipse(cx, 78, 16, 2, '#eef7ff');
    } else if (spring) {
      // Delicate cherry-blossom petals perched on fountain rim
      basePb.rect(cx - 32, 58, 2, 1, '#ffb8dc');
      basePb.rect(cx + 29, 57, 2, 1, '#ff94c8');
      basePb.set(cx + 12, 78, '#ffb8dc');
      basePb.set(cx - 16, 77, '#ffe4f2');
    } else if (autumn) {
      // Crisp fallen maple leaves perched on the carved marble coping
      basePb.rect(cx - 32, 58, 2, 2, '#d64b2e');
      basePb.rect(cx + 28, 57, 2, 2, '#f0be42');
      basePb.rect(cx - 14, 78, 2, 1, '#e67e28');
      basePb.rect(cx + 15, 78, 2, 1, '#d64b2e');
    }

    // Recessed turquoise water pool inside marble rim
    basePb.ellipse(cx, 66, 37, 12, '#6c7a8c'); // inner basin shadow rim
    basePb.ellipse(cx, 67, 36, 11, waterDeep);
    basePb.ellipse(cx, 67, 33, 9.5, waterMid);
    basePb.ellipse(cx - 4, 66, 22, 6, waterLight);

    // Tiered central carved marble pedestal & upper overflow bowl
    basePb.ellipse(cx, 68, 16, 5, rimDark);
    basePb.rect(cx - 14, 62, 28, 6, rimMid);
    basePb.rect(cx - 12, 60, 24, 3, rimTop);
    basePb.rect(cx - 9, 46, 18, 16, rimWall);
    basePb.rect(cx - 7, 47, 5, 14, rimTop);
    basePb.rect(cx + 4, 47, 4, 14, rimMid);
    // Upper sculpted marble bowl (catches top water & spills down!)
    basePb.ellipse(cx, 46, 16, 5, rimDark);
    basePb.ellipse(cx, 45, 16, 5, rimWall);
    basePb.ellipse(cx, 44, 15, 4, rimTop);
    basePb.ellipse(cx, 44, 12, 3, waterMid);

    // Sculpted Rearing Earth Pony Marble Statue (crisp Pony Town silhouette!)
    // Pedestal plinth in upper bowl
    basePb.rect(cx - 7, 40, 14, 4, rimMid);
    // Hind legs & muscular haunches
    basePb.rect(cx + 2, 33, 5, 9, rimWall);
    basePb.rect(cx + 5, 34, 4, 8, rimMid);
    basePb.ellipse(cx + 3, 33, 7, 5, rimTop);
    // Flowing marble tail curving behind
    basePb.ellipse(cx + 10, 34, 4, 5, rimWall);
    basePb.ellipse(cx + 12, 37, 3, 3, rimMid);
    // Reared chest & slender arched neck
    basePb.ellipse(cx - 2, 29, 6, 6, rimTop);
    basePb.rect(cx - 7, 19, 7, 11, rimTop);
    basePb.rect(cx - 1, 20, 2, 9, rimMid);
    // Sculpted marble mane crest
    basePb.ellipse(cx + 1, 19, 4, 5, rimWall);
    basePb.ellipse(cx + 2, 24, 3, 4, rimMid);
    // Rearing front hooves lifted gracefully forward-left!
    basePb.line(cx - 6, 29, cx - 13, 25, rimWall, 3);
    basePb.line(cx - 5, 31, cx - 11, 29, rimMid, 2);
    // Sculpted pony head, muzzle & cute pointed ear
    basePb.ellipse(cx - 6, 17, 5.5, 4.5, rimHi);
    basePb.rect(cx - 13, 17, 5, 4, rimTop);
    basePb.rect(cx - 6, 13, 4, 3, rimTop);
    basePb.rect(cx - 5, 11, 2, 2, rimHi);
    basePb.set(cx - 4, 10, rimHi);
    basePb.set(cx - 9, 17, '#707b8c'); // carved eye recess

    basePb.outline('#465060');
    const baseCanvas = basePb.toCanvas();

    // 2. Bake 8 smooth looping 1:1 animated water frames (flowing arcs, ripples & splashes!)
    const FRAME_COUNT = 8;
    const frames = [];
    const arcs = [
      // Outer wider spouts from lower pedestal lip into basin
      { x0: cx - 10, y0: 49, x1: cx - 27, y1: 68, lift: 5, thick: 2 },
      { x0: cx + 10, y0: 49, x1: cx + 27, y1: 68, lift: 5, thick: 2 },
      // Inner taller waterfall spill from upper marble bowl
      { x0: cx - 13, y0: 45, x1: cx - 19, y1: 66, lift: 2, thick: 1 },
      { x0: cx + 13, y0: 45, x1: cx + 19, y1: 66, lift: 2, thick: 1 }
    ];

    for (let f = 0; f < FRAME_COUNT; f++) {
      const { c, ctx } = makeCanvas(w, h);
      const phase = f / FRAME_COUNT;

      // Grounded tight contact shadow hugging the stepped stone plinth (ZERO floating gap!)
      drawShadow(ctx, cx, 83, 49, 12, 0.22);
      drawShadow(ctx, cx, 81, 47, 11, 0.14);

      // Draw crisp pre-baked carved stone fountain & statue
      ctx.drawImage(baseCanvas, 0, 0);

      // Animated water layer drawn strictly at 1:1 integer pixels
      const wpb = new PixelBuf(w, h);

      // A. Expanding concentric ripples radiating from left & right splash impact zones
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const rp = (phase + rIdx * 0.5) % 1;
        const rx = Math.round(3 + rp * 9);
        const ry = Math.max(1, Math.round(1 + rp * 3.2));
        const rCol = rp < 0.45 ? '#e6fcff' : (rp < 0.78 ? '#9eeeff' : '#6ed2f4');
        for (const sx of [cx - 27, cx + 27]) {
          const sy = 68;
          for (let a = 0; a < 20; a++) {
            const ang = (a / 20) * Math.PI * 2;
            const px = Math.round(sx + Math.cos(ang) * rx);
            const py = Math.round(sy + Math.sin(ang) * ry);
            // Keep ripples strictly inside the recessed water basin ellipse
            const nx = (px - cx) / 34, ny = (py - 67) / 9.5;
            if (nx * nx + ny * ny <= 0.96) {
              wpb.set(px, py, rCol);
            }
          }
        }
      }

      // B. Drifting surface shimmer highlights gliding gently across the pool
      const shimmerOff = Math.round(Math.sin(phase * Math.PI * 2) * 3);
      wpb.rect(cx - 12 + shimmerOff, 72, 6, 1, '#c8f6ff');
      wpb.rect(cx + 6 - shimmerOff, 71, 5, 1, '#ffffff');
      wpb.rect(cx - 4 + Math.round(Math.cos(phase * Math.PI * 2) * 2), 62, 8, 1, '#b8f2ff');
      // Subtle animated water shimmer in upper catch-bowl
      wpb.rect(cx - 8 + (f % 4), 44, 4, 1, '#d8faff');
      wpb.rect(cx + 4 - (f % 4), 44, 4, 1, '#ffffff');
      // Seasonal drifting pink petals (spring) or floating golden/crimson leaves (autumn) on fountain pool!
      if (spring) {
        const drift = Math.round(Math.sin(phase * Math.PI * 2) * 2);
        wpb.rect(cx - 16 + drift, 70, 2, 1, '#ffb8dc');
        wpb.rect(cx + 14 - drift, 64, 2, 1, '#ffe4f2');
        wpb.set(cx - 4 + drift, 73, '#ff94c8');
      } else if (autumn) {
        const drift = Math.round(Math.sin(phase * Math.PI * 2) * 2);
        wpb.rect(cx - 16 + drift, 70, 2, 1, '#f0be42');
        wpb.rect(cx + 14 - drift, 64, 2, 1, '#d64b2e');
        wpb.rect(cx - 4 + drift, 73, 2, 1, '#e67e28');
      }

      // C. Truly flowing parabolic water arcs with continuously descending bright foam beads!
      for (let ai = 0; ai < arcs.length; ai++) {
        const a = arcs[ai];
        const steps = 16;
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const px = Math.round(a.x0 + (a.x1 - a.x0) * u);
          const py = Math.round(a.y0 + (a.y1 - a.y0) * u - Math.sin(u * Math.PI) * a.lift);
          // Continuous translucent cyan-white core stream + scrolling bright foam bands!
          const flowBand = ((u * 3 - phase * 2 + ai * 0.25) % 1 + 1) % 1;
          const col = flowBand < 0.34 ? '#ffffff' : (flowBand < 0.68 ? '#c7f5ff' : '#7adbf8');
          wpb.set(px, py, col);
          if (a.thick >= 2) {
            wpb.set(px + (a.x1 > a.x0 ? -1 : 1), py, flowBand < 0.45 ? '#dffaff' : '#5cccf2');
          }
        }
      }

      // D. Pulsing white splash crowns & popping water droplets at impact points!
      const splashPulse = f % 2;
      for (let side = -1; side <= 1; side += 2) {
        const sx = cx + side * 27, sy = 68;
        const sr = 3 + splashPulse;
        wpb.ellipse(sx, sy, sr, 2, '#d8faff');
        wpb.ellipse(sx, sy, Math.max(2, sr - 1), 1, '#ffffff');
        // Secondary inner spill splash
        const ix = cx + side * 19, iy = 66;
        wpb.ellipse(ix, iy, 2 + (1 - splashPulse), 1, '#ffffff');
        // Airborne popping 1px water droplets jumping up & falling back in!
        const dropPhase = (phase + (side < 0 ? 0 : 0.375)) % 1;
        const dropH = Math.round(Math.sin(dropPhase * Math.PI) * 5);
        const dropDx = Math.round((dropPhase - 0.5) * 6 * side);
        wpb.set(sx + dropDx, sy - 2 - dropH, '#ffffff');
        const drop2Phase = (phase + 0.5 + (side < 0 ? 0.125 : 0)) % 1;
        const drop2H = Math.round(Math.sin(drop2Phase * Math.PI) * 4);
        wpb.set(sx - Math.round((drop2Phase - 0.3) * 5 * side), sy - 2 - drop2H, '#c4f4ff');
      }

      ctx.drawImage(wpb.toCanvas(), 0, 0);
      frames.push(c);
    }

    return { canvas: frames[0], frames, fps: 8, anchorX: cx, anchorY: groundY };
  }

  function buildSchoolhouse(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 204, h = 192;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 102, groundY = 178;
    drawShadow(ctx, cx, groundY + 2, 86, 15, 0.25);

    const pb = new PixelBuf(w, h);
    const wallL = 30, wallR = 174, wallTop = 92;
    const barnRoofPal = {
      hi: '#bd423e', mid: '#9e2e2c', mid2: '#8a2423', sh: '#6b1819',
      rim: '#400c0e', ridgeHi: '#d45853', ridgeSh: '#571214'
    };

    // 1. Painted Barn-Red Horizontal Clapboard Plank Siding (Canon S1-S3 Schoolhouse has NO chimney!)
    for (let y = wallTop; y <= groundY - 12; y++) {
      const plankRow = (y - wallTop) % 5;
      for (let x = wallL; x <= wallR; x++) {
        const relX = (x - cx) / ((wallR - wallL) / 2);
        let col = '#cc433e';
        if (y < wallTop + 6) {
          col = y < wallTop + 2 ? '#7d201d' : '#9c2c28'; // deep under-eave shadow
        } else if (plankRow === 4) {
          col = relX > 0.45 ? '#7a1f1c' : '#962925'; // horizontal clapboard under-lap seam
        } else if (plankRow === 0) {
          col = relX > 0.45 ? '#bd3b36' : '#e05c55'; // sunlit upper clapboard bevel
        } else {
          col = relX < -0.52 ? '#d9504a' : (relX > 0.52 ? '#b03430' : '#cc433e');
        }
        pb.set(x, y, col);
      }
    }

    // 3. Hand-Fitted Cool River-Stone Foundation Plinth + White Corner Trim Boards!
    paintFieldstone(pb, wallL - 1, wallR + 1, groundY - 12, groundY, 241, false);
    pb.rect(wallL - 2, groundY - 13, wallR - wallL + 5, 2, '#eef2f5');
    pb.rect(wallL - 2, groundY - 13, wallR - wallL + 5, 1, '#ffffff');
    // Crisp 3D-beveled cream-white corner pilasters & eave fascia strip
    for (const px of [wallL, wallR - 5]) {
      pb.rect(px, wallTop, 6, groundY - 12 - wallTop, '#f2eee6');
      pb.rect(px, wallTop, 2, groundY - 12 - wallTop, '#ffffff');
      pb.rect(px + 5, wallTop, 1, groundY - 12 - wallTop, '#c7bfb2');
      pb.rect(px - 1, wallTop + 3, 8, 3, '#ffffff');
      pb.rect(px - 1, groundY - 16, 8, 3, '#e3ddd2');
    }
    pb.rect(wallL - 1, wallTop, wallR - wallL + 3, 3, '#f7f4ed');

    // 4. Curved Flagstone Entrance Stoop, Twin White Steps & Ornate Double Schoolhouse Doors!
    paintFlagstoneStoop(pb, cx, groundY + 1, 25, 5, season);
    pb.rect(cx - 20, groundY - 4, 41, 4, '#e6e0d5');
    pb.rect(cx - 20, groundY - 4, 41, 1, '#ffffff');
    pb.rect(cx - 20, groundY - 1, 41, 1, '#a69e92');
    // Sculpted white door surround casing
    pb.rect(cx - 18, 125, 37, 50, '#ede8de');
    pb.rect(cx - 18, 125, 2, 50, '#ffffff');
    pb.rect(cx + 17, 125, 2, 50, '#bdb5a8');
    // Recessed twin paneled red schoolhouse doors with 6-pane glowing upper windows!
    pb.rect(cx - 14, 129, 29, 45, '#4f1816');
    for (const side of [-1, 1]) {
      const dx = side < 0 ? cx - 13 : cx + 1;
      pb.rect(dx, 130, 13, 44, '#ad3530');
      pb.rect(dx, 130, 2, 44, '#c7453f');
      pb.rect(dx + 12, 130, 1, 44, '#7d221f');
      // Glowing 6-pane upper glass door insert
      pb.rect(dx + 2, 133, 9, 15, '#ede8de');
      pb.rect(dx + 3, 134, 7, 13, '#ffd461');
      pb.rect(dx + 3, 134, 7, 5, '#fff6c4');
      pb.set(dx + 4, 135, '#ffffff');
      pb.rect(dx + 6, 134, 1, 13, '#ede8de');
      pb.rect(dx + 3, 140, 7, 1, '#ede8de');
      // Carved lower wooden panel & brass pull handle
      pb.rect(dx + 2, 153, 9, 16, '#872421');
      pb.rect(dx + 3, 154, 7, 14, '#a12f2a');
      pb.rect(dx + 3, 154, 7, 1, '#c94942');
    }
    pb.rect(cx - 3, 151, 2, 4, '#f5c73d'); pb.set(cx - 3, 151, '#fff8c2');
    pb.rect(cx + 2, 151, 2, 4, '#f5c73d'); pb.set(cx + 2, 151, '#fff8c2');

    // Pitched White-Trimmed Porch Pediment Hood & Turned Corner Brackets over Door!
    for (let y = 112; y <= 125; y++) {
      const f = (y - 112) / 13;
      const half = Math.round(2 + f * 22);
      for (let x = cx - half; x <= cx + half; x++) {
        const isTrim = Math.abs(x - cx) >= half - 2 || y >= 123;
        let col = isTrim ? '#f7f4ed' : (winter && y < 120 ? '#eef8ff' : ((y % 3 === 0) ? '#7a1f1d' : '#a8332f'));
        if (y === 125) col = '#c2bab0';
        pb.set(x, y, col);
      }
    }
    // Decorative tiny white school-apple plaque nestled inside porch pediment!
    pb.ellipse(cx, 120, 3, 2.8, '#e63946');
    pb.set(cx - 1, 119, '#ff9aa4');
    pb.set(cx, 117, '#57b847');
    // Small chalk-slate classroom noticeboard left of door + warm hanging porch lantern on right!
    pb.rect(73, 141, 10, 12, '#7d4d2a');
    pb.rect(74, 142, 8, 10, '#2e453b');
    pb.rect(75, 144, 5, 1, '#e8f0eb');
    pb.rect(75, 147, 6, 1, '#c7d9ce');
    pb.rect(75, 150, 4, 1, '#ffe478');
    const schLantern = paintHangingLantern(pb, cx + 19, 132, 1);

    // 5. Large Multi-Pane Shuttered Schoolhouse Windows with Cheerful Flowerboxes!
    const schWinOpts = {
      shape: 'arch', frameCol: '#d9d2c5', frameHi: '#ffffff',
      shutterCol: '#529c60', shutterHi: '#78c484', shutterDk: '#30693c', shutterW: 5,
      flowerbox: true, bloomCols: ['#ffe459', '#ff7aa8', '#ffffff', '#7ad8ff']
    };
    paintCottageWindow(pb, 53, 117, 9, 25, schWinOpts, season);
    paintCottageWindow(pb, 151, 117, 9, 25, schWinOpts, season);

    // 6. Scalloped Barn-Crimson Shingled Gable Roof + White Bargeboard Trim! (y: 40..98)
    const roofTop = 40, roofBot = 97;
    paintScallopedShingles(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(16 + Math.pow(f, 0.90) * 68);
      return { xL: cx - half, xR: cx + half };
    }, barnRoofPal, {
      seed: 247, tileW: 8, pitchY: 5, cx, season, snowFrac: 0.58,
      bargeCol: '#f2eee6', bargeHi: '#ffffff', bargeSh: '#bfb7aa', bargeW: 3
    });

    // 7. Ornate White Wooden Belfry Bell Cupola + Gleaming 3D-Shaded Golden Brass School Bell! (y: 1..45)
    // Shaded white cupola pedestal box seated cleanly atop roof ridge
    pb.rect(cx - 17, 36, 35, 9, '#ebe5da');
    pb.rect(cx - 17, 36, 6, 9, '#ffffff');
    pb.rect(cx + 12, 36, 6, 9, '#cfc7ba');
    pb.rect(cx - 18, 35, 37, 2, '#ffffff');
    pb.rect(cx - 18, 44, 37, 2, '#bfb7aa');
    // Shadowed open arched belfry bell chamber & four turned white corner columns
    pb.rect(cx - 15, 17, 31, 19, '#451818');
    pb.rect(cx - 13, 18, 27, 4, '#2b0d0e');
    for (const bx of [cx - 16, cx - 11, cx + 9, cx + 14]) {
      pb.rect(bx, 17, 3, 19, '#ebe5da');
      pb.rect(bx, 17, 1, 19, '#ffffff');
    }
    // Cross-beam yoke (swaying golden brass school bell animated in animPatches!)
    pb.rect(cx - 10, 20, 21, 2, '#804d28');
    // Mini scalloped crimson pyramid cupola roof + golden spire ball!
    paintScallopedShingles(pb, 4, 17, (y) => {
      const f = (y - 4) / 13;
      const half = Math.round(2 + f * 19);
      return { xL: cx - half, xR: cx + half };
    }, barnRoofPal, { seed: 251, tileW: 6, pitchY: 4, cx, ridge: false, scallopEave: false, icicles: false, season, snowFrac: 0.62 });
    pb.rect(cx - 1, 1, 2, 4, '#f2c138');
    pb.ellipse(cx, 3, 2.2, 2.2, '#ffe066');
    pb.set(cx - 1, 2, '#ffffff');

    // 8. Seasonal Schoolyard Details flanking the Entrance!
    if (autumn) {
      drawPumpkin(pb, cx - 26, groundY - 3, 6);
      drawPumpkin(pb, cx + 26, groundY - 2, 5);
      // Tiny wooden teacher's apple basket by right step
      pb.rect(cx + 31, groundY - 5, 8, 5, '#b87d44');
      pb.set(cx + 33, groundY - 6, '#e63946');
      pb.set(cx + 36, groundY - 6, '#e63946');
    } else if (spring) {
      for (const bx of [cx - 25, cx + 25]) {
        pb.ellipse(bx, groundY - 1, 5, 3, '#52b846');
        pb.rect(bx - 2, groundY - 3, 2, 2, '#ff85c0');
        pb.set(bx + 1, groundY - 3, '#ffe859');
      }
    }

    pb.outline('#3b1517');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 12-frame swaying golden brass school bell in open belfry arch (cx-10..cx+10, y: 20..35)
    const bellFrames = [];
    const swaySeq = [0, 1, 2, 2, 1, 0, 0, -1, -2, -2, -1, 0];
    const clapperSeq = [0, 1, 2, 3, 2, 1, 0, -1, -2, -3, -2, -1];
    for (let f = 0; f < 12; f++) {
      const bpb = new PixelBuf(21, 16);
      const lx = 10;
      const botShift = swaySeq[f];
      const topShift = Math.round(botShift * 0.4);
      const clapShift = clapperSeq[f];
      // Suspension lug under wooden yoke
      bpb.rect(lx - 1, 2, 2, 2, '#693d1c');
      // Bell dome & flared brass skirt
      bpb.ellipse(lx + topShift, 5, 4.5, 3.5, '#e8b02e');
      bpb.fillPoly([
        [lx - 4 + topShift, 4],
        [lx + 4 + topShift, 4],
        [lx + 6 + botShift, 12],
        [lx - 6 + botShift, 12]
      ], (x, y) => {
        if (y === 12) return '#9c6814';
        const cAtY = lx + topShift + ((y - 4) / 8) * (botShift - topShift);
        return x < cAtY - 1 ? '#ffe880' : (x > cAtY + 2 ? '#ba7f1a' : '#f2c138');
      });
      // Bell clapper swinging with gentle lag
      bpb.ellipse(lx + clapShift, 13, 2, 1.4, '#7a4d0e');
      // Moving specular brass gleam
      const gleamX = lx - 2 + Math.round(botShift * 0.55);
      bpb.rect(gleamX, 5, 2, 4, '#fffbe0');
      bpb.set(gleamX, 6, '#ffffff');
      bpb.outline('#3b1517');
      // Clip strictly inside the open arched belfry interior (never stomp white columns/yoke/trim)
      for (let py = 0; py < 16; py++) {
        for (let px = 0; px < 21; px++) {
          if (px < 2 || px > 18 || py < 2 || py > 14) bpb.set(px, py, null);
        }
      }
      bellFrames.push(bpb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches: [{ x: cx - 10, y: 20, frames: bellFrames, fps: 6 }],
      glowPoints: [
        { x: 53, y: 129, r: 26, color: '255, 218, 136' },
        { x: 151, y: 129, r: 26, color: '255, 218, 136' },
        { x: cx, y: 141, r: 22, color: '255, 218, 136' },
        schLantern
      ]
    };
  }

  function buildHospital(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 236, h = 204;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 118, groundY = 190;
    drawShadow(ctx, cx, groundY + 2, 100, 16, 0.25);

    const pb = new PixelBuf(w, h);
    const wallL = 26, wallR = 210, wallTop = 78;

    // 1. Clean 2-Story Porcelain-Ivory Hospital Facade with Directional Shading & Eave Shadow!
    paintPlasterWall(pb, wallL, wallR, wallTop, groundY - 14, {
      hi: '#ffffff', mid: '#f2f7fc', sh: '#cddded', eave: '#d9e7f5', eaveDeep: '#b4cce3'
    }, 7, 261);

    // 2. Cool Granite Ashlar Masonry Foundation Plinth + White Limestone Coping Molding!
    paintFieldstone(pb, wallL - 1, wallR + 1, groundY - 14, groundY, 263, false);
    pb.rect(wallL - 2, groundY - 16, wallR - wallL + 5, 3, '#dce8f2');
    pb.rect(wallL - 2, groundY - 16, wallR - wallL + 5, 1, '#ffffff');
    pb.rect(wallL - 1, groundY - 13, wallR - wallL + 3, 1, '#8ca4bd');

    // 3. Carved Stone Corner Quoins, Sky-Blue Mid-Story Cornice Belt & Entrance Pavilion Pilasters!
    for (let y = wallTop + 6; y < groundY - 16; y += 8) {
      const longQ = ((Math.floor(y / 8) & 1) === 0);
      const qW = longQ ? 9 : 6;
      // Left sunlit stone quoins
      pb.rect(wallL, y, qW, 7, '#e3eef7');
      pb.rect(wallL, y, qW, 1, '#ffffff');
      pb.rect(wallL, y + 6, qW, 1, '#b0c5db');
      // Right shaded stone quoins
      pb.rect(wallR - qW + 1, y, qW, 7, '#c7d9eb');
      pb.rect(wallR - qW + 1, y, qW, 1, '#e1edf7');
      pb.rect(wallR - qW + 1, y + 6, qW, 1, '#98b2cc');
    }
    // Mid-story pale-sky architectural belt course with crisp top highlight & under-shadow
    pb.rect(wallL - 2, 125, wallR - wallL + 5, 6, '#96c4e3');
    pb.rect(wallL - 2, 125, wallR - wallL + 5, 2, '#d6eeff');
    pb.rect(wallL - 2, 130, wallR - wallL + 5, 2, '#6997ba');
    pb.rect(wallL, 132, wallR - wallL + 1, 2, '#d5e4f2'); // cast shadow
    // Central entrance pavilion pilasters framing doorway
    for (const px of [cx - 25, cx + 21]) {
      pb.rect(px, wallTop + 4, 5, groundY - 19 - wallTop, '#e4eef7');
      pb.rect(px, wallTop + 4, 2, groundY - 19 - wallTop, '#ffffff');
      pb.rect(px + 4, wallTop + 4, 1, groundY - 19 - wallTop, '#a9c1d9');
    }

    // 4. Curved Flagstone Entrance Landing, Steps & Recessed Glass Double Hospital Doors!
    paintFlagstoneStoop(pb, cx, groundY + 1, 28, 5, season);
    pb.rect(cx - 22, groundY - 3, 45, 3, '#dce8f2');
    pb.rect(cx - 22, groundY - 3, 45, 1, '#ffffff');
    // Sky-blue framed glass double hospital doors + arched transom light!
    const dTop = 141, dBot = groundY - 3, dHW = 16;
    pb.rect(cx - dHW - 3, dTop - 2, (dHW + 3) * 2 + 1, dBot - dTop + 3, '#7aaed1');
    pb.rect(cx - dHW - 2, dTop - 1, (dHW + 2) * 2 + 1, dBot - dTop + 1, '#b8ddf5');
    pb.rect(cx - dHW, dTop, dHW * 2 + 1, dBot - dTop, '#457699');
    for (const side of [-1, 1]) {
      const lx = side < 0 ? cx - 15 : cx + 1;
      pb.rect(lx, dTop + 1, 14, dBot - dTop - 1, '#68b6de');
      // Bright glass upper door pane with crisp diagonal reflection glint!
      pb.rect(lx + 2, dTop + 3, 10, 22, '#9ce0ff');
      pb.rect(lx + 2, dTop + 3, 10, 8, '#d4f3ff');
      pb.line(lx + 3, dTop + 10, lx + 9, dTop + 4, '#ffffff', 1);
      pb.line(lx + 5, dTop + 14, lx + 11, dTop + 8, '#e8f9ff', 1);
      // Clean white push-bar & lower kickplate
      pb.rect(lx + 2, dTop + 26, 10, 2, '#ffffff');
      pb.rect(lx + 2, dTop + 30, 10, 11, '#529cc4');
      pb.rect(lx + 2, dBot - 4, 10, 3, '#c8dce8');
    }
    // Center meeting stile & brushed brass pull handles
    pb.rect(cx, dTop + 1, 1, dBot - dTop - 1, '#345e7d');
    pb.rect(cx - 3, dTop + 22, 2, 5, '#f2c94c'); pb.set(cx - 3, dTop + 22, '#fff9c4');
    pb.rect(cx + 2, dTop + 22, 2, 5, '#f2c94c'); pb.set(cx + 2, dTop + 22, '#fff9c4');

    // Sleek Teal-and-White Scalloped Entrance Canopy + Flanking Sconce Lanterns!
    paintAwning(pb, cx - 23, cx + 23, 130, 7, '#4aa8c9', '#ffffff', season);
    const lSconce = paintHangingLantern(pb, cx - 24, 144, -1);
    const rSconce = paintHangingLantern(pb, cx + 24, 144, 1);

    // 5. Eight Refined Arched Multi-Pane Hospital Windows (Cool Upper Clinic / Warm Ground Floor)!
    for (const wx of [52, 84, 152, 184]) {
      // Upper clinic windows with carved pale-blue stone arch lintels, clinic glass & crisp sills
      pb.rect(wx - 10, 93, 21, 22, '#c8dceb');
      drawArchedWindow(pb, wx, 95, 9, 20, '#698fad', '#dff5ff', '#9cd8f5', {
        glassLo: '#77bee3', glint: true, sill: '#9ab7cf', sillHi: '#ffffff', season
      });
      // Subtle white curtain edge inside upper corners
      pb.rect(wx - 7, 100, 2, 12, '#f5fbff');
      pb.rect(wx + 6, 100, 2, 12, '#f5fbff');

      // Warm welcoming ground-floor windows (outer pair with cheerful seasonal flowerboxes!)
      const isOuter = (wx === 52 || wx === 184);
      paintCottageWindow(pb, wx, 142, 9, 22, {
        shape: 'arch', frameCol: '#698fad', frameHi: '#b8d7ed',
        flowerbox: isOuter, sill: !isOuter,
        bloomCols: ['#ff7aa8', '#ffe459', '#7ad8ff', '#ffffff']
      }, season);
    }

    // 6. Vibrant Scalloped Crimson-Red Shingled Hip Roof + Crisp White Cornice Fascia! (y: 26..84)
    const roofTop = 26, roofBot = 83;
    paintScallopedShingles(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(48 + Math.pow(f, 0.90) * 56);
      return { xL: cx - half, xR: cx + half };
    }, SHINGLE_PALS.crimson, { seed: 269, tileW: 8, pitchY: 5, cx, season, snowFrac: 0.56 });
    // Crisp molded white cornice gutter along bottom of roof eaves
    pb.rect(cx - 104, roofBot + 1, 209, 2, '#ffffff');
    pb.rect(cx - 103, roofBot + 3, 207, 1, '#a9c1d9');

    // 7. Projecting Sculpted Medical Cross Gable Dormer & 3D-Beveled Ponyville Red Cross Emblem!
    // Pitched red-shingled gable hood with crisp white bargeboards crowning the cross roundel
    for (let y = 42; y <= 72; y++) {
      const f = (y - 42) / 30;
      const half = Math.round(3 + f * 26);
      for (let x = cx - half; x <= cx + half; x++) {
        const isTrim = Math.abs(x - cx) >= half - 2 || y <= 44;
        let col = isTrim ? (x < cx ? '#ffffff' : '#d6e3f0') : (winter && y < 58 ? '#eef8ff' : ((y % 4 === 0) ? '#8f2222' : '#c93c3c'));
        pb.set(x, y, col);
      }
    }
    // Sculpted white limestone medical roundel with recessed inner shadow ring
    pb.ellipse(cx, 70, 19, 19, '#7a96b2');
    pb.ellipse(cx, 70, 18, 18, '#dce8f2');
    pb.ellipse(cx - 1, 69, 16.5, 16.5, '#ffffff');
    pb.ellipse(cx, 70, 15, 15, '#f2f7fc');
    // Bold 3D-shaded Ponyville Red Medical Cross!
    pb.rect(cx - 4, 58, 9, 25, '#a81e2a');
    pb.rect(cx - 12, 66, 25, 9, '#a81e2a');
    pb.rect(cx - 4, 57, 8, 24, '#e63946');
    pb.rect(cx - 12, 65, 24, 8, '#e63946');
    pb.rect(cx - 4, 57, 8, 2, '#ff7885');
    pb.rect(cx - 12, 65, 24, 2, '#ff7885');

    // 8. Manicured Hospital Entrance Topiaries & Seasonal Touches!
    paintTopiary(pb, cx - 30, groundY, season);
    paintTopiary(pb, cx + 30, groundY, season);
    if (autumn) {
      drawPumpkin(pb, cx - 39, groundY - 3, 5);
    }

    pb.outline('#314357');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: 52, y: 152, r: 26, color: '166, 228, 255' },
        { x: 84, y: 152, r: 26, color: '166, 228, 255' },
        { x: 152, y: 152, r: 26, color: '166, 228, 255' },
        { x: 184, y: 152, r: 26, color: '166, 228, 255' },
        { x: cx, y: 70, r: 28, color: '255, 186, 198' },
        lSconce, rSconce
      ]
    };
  }

  // =========================================================================
  // SHOW-ACCURATE GRAND PONYVILLE DAY SPA (244x240 — 3-Spire Pagoda Landmark!)
  // Reference: MLP:FiM S1E09 Bridle Gossip, S1E20 Green Isn't Your Color, S4E14
  // - Wide 3-wing rounded cream/butter-yellow stucco pavilion with tonal filigree
  // - 3 curved concave fuchsia/magenta checkered pagoda spires + gold 3-prong crowns
  // - Draped magenta roof-curtain arch framing the tall GOLD arched double door w/ hearts
  // - 3 semicircular pale blue-grey stone steps + studded purple arched lattice windows
  // - Right roof wing arched dormer + tilted mint-green heart pony-silhouette sign on left!
  // =========================================================================
  function buildDaySpa(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 244, h = 240;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 122, groundY = 224;
    drawShadow(ctx, cx, groundY + 3, 102, 18, 0.25);

    const pb = new PixelBuf(w, h);

    // Helper: Paint a dramatic curved concave fuchsia/magenta pagoda roof spire with subtle
    // diamond-checkered tiling, snow caps in winter, upturned pagoda eaves & 3-prong gold crown!
    const paintPagodaSpire = (scx, yTop, yBot, baseHalf, flareExtra, seed, hasCrown) => {
      const spanH = Math.max(1, yBot - yTop);
      for (let y = yTop; y <= yBot; y++) {
        const f = (y - yTop) / spanH;
        // Concave sweeping pagoda curve (steep slender spire flaring into sweeping upturned eaves!)
        const half = Math.round(1.5 + Math.pow(f, 1.55) * baseHalf + (f > 0.78 ? Math.pow((f - 0.78) / 0.22, 1.7) * flareExtra : 0));
        const xL = scx - half;
        const xR = scx + half;
        for (let x = xL; x <= xR; x++) {
          const nx = (x - scx) / Math.max(1, half);
          // Subtle MLP:FiM checkered diamond shingle pattern across the magenta pagoda roof
          const diagA = Math.floor(((x - scx) + (y - yTop)) / 7);
          const diagB = Math.floor(((x - scx) - (y - yTop) + 400) / 7);
          const chk = ((diagA + diagB) & 1) === 0;
          let col;
          if (winter && f < 0.62 && Math.abs(nx) < 0.85) {
            col = nx < -0.15 ? '#ffffff' : (nx > 0.35 ? '#c6dff2' : '#e8f5ff');
          } else if (nx < -0.32) {
            col = chk ? '#f774be' : '#e655a8'; // sunlit left slope
          } else if (nx < 0.22) {
            col = chk ? '#d93891' : '#c2297f'; // vivid fuchsia midtone
          } else {
            col = chk ? '#a81d6d' : '#8c1459'; // shaded right slope
          }
          // Crisp light-magenta specular rib along spire spine & upturned rim trim
          if (Math.abs(x - scx) <= 1 && f < 0.72 && !winter) col = '#ff9cd3';
          if (y >= yBot - 2) col = nx < 0.2 ? '#ff94cf' : '#7a124f';
          if (y === yBot) col = '#4f0c33';
          pb.set(x, y, col);
        }
      }
      // Upturned pagoda eave tips with golden fleur-de-lis scroll finials!
      for (const side of [-1, 1]) {
        const tipX = scx + side * (baseHalf + flareExtra);
        const tipY = yBot - 2;
        pb.rect(tipX - 1, tipY - 3, 3, 4, side < 0 ? '#f774be' : '#9c1963');
        pb.set(tipX + side, tipY - 4, '#ffe478');
        pb.set(tipX + side * 2, tipY - 5, '#ffd447');
        pb.set(tipX + side * 2, tipY - 6, '#fff8c2');
      }
      // Gleaming gold conical tip & 3-pronged royal spa crown finial!
      if (hasCrown) {
        pb.rect(scx - 2, yTop - 3, 5, 5, '#e6b22e');
        pb.rect(scx - 1, yTop - 6, 3, 5, '#ffe478');
        pb.set(scx, yTop - 8, '#fffbe0');
        pb.set(scx - 3, yTop - 5, '#ffe478');
        pb.set(scx + 3, yTop - 5, '#d49a1e');
        pb.set(scx - 2, yTop - 4, '#fff8c2');
        pb.set(scx + 2, yTop - 4, '#f5c742');
      }
    };

    // Helper: Paint a canonical Day Spa round-arched studded purple-framed lattice window!
    const paintSpaArchedWindow = (wcx, yTop, hw, wh) => {
      const archCy = yTop + hw;
      const yBot = yTop + wh;
      for (let y = yTop - 2; y <= yBot + 2; y++) {
        for (let x = wcx - hw - 3; x <= wcx + hw + 3; x++) {
          let dOut = 0, dIn = 0;
          if (y < archCy) {
            dOut = Math.hypot((x - wcx) / (hw + 3), (y - archCy) / (hw + 3));
            dIn = Math.hypot((x - wcx) / hw, (y - archCy) / hw);
            if (dOut > 1.0) continue;
          } else {
            if (Math.abs(x - wcx) > hw + 3 || y > yBot + 2) continue;
            dIn = (Math.abs(x - wcx) <= hw && y <= yBot) ? 0.5 : 1.5;
          }
          if (dIn > 1.0) {
            // Studded plum-magenta molded frame
            let fCol = (x < wcx) ? '#c24897' : '#852463';
            if (y > yBot) fCol = '#d9b56c'; // golden sill ledge
            pb.set(x, y, fCol);
          } else {
            // Warm glowing cream-aqua interior glass with diagonal diamond lattice mullions!
            const lat = (((x - wcx) + (y - yTop)) % 6 === 0) || (((x - wcx) - (y - yTop) + 100) % 6 === 0);
            const gCol = lat
              ? '#9c3679'
              : (y < yTop + Math.round(wh * 0.42) ? '#fff7d4' : '#d6f5f2');
            pb.set(x, y, gCol);
          }
        }
      }
      // Bright pearl/gold studs around the purple arch!
      for (let a = 0; a <= 6; a++) {
        const ang = Math.PI + (a / 6) * Math.PI;
        const sx = Math.round(wcx + Math.cos(ang) * (hw + 1.5));
        const sy = Math.round(archCy + Math.sin(ang) * (hw + 1.5));
        pb.set(sx, sy, '#ffd4ef');
      }
      // Subtle specular glass glint
      pb.line(wcx - hw + 2, archCy + 2, wcx - 2, archCy - 3, '#ffffff', 1);
    };

    // Helper: Paint warm butter-yellow cream stucco with tonal filigree swirls & dotted swag garland!
    const paintSpaWallBay = (xL, xR, yTop, yBot, seed) => {
      paintPlasterWall(pb, xL, xR, yTop, yBot, {
        hi: '#fff9d6', mid: '#fae69e', sh: '#d9bc68', eave: '#e8cb76', eaveDeep: '#c7a44e'
      }, 8, seed);
      // Warm carved cream-limestone foundation skirt
      paintFieldstone(pb, xL - 1, xR + 1, yBot - 11, yBot, seed + 5, true);
      pb.rect(xL - 2, yBot - 13, xR - xL + 5, 2, '#f5edd6');
      pb.rect(xL - 2, yBot - 13, xR - xL + 5, 1, '#ffffff');
      // Delicate tonal golden-pink filigree swag garlands along upper frieze
      for (let x = xL + 4; x <= xR - 4; x++) {
        const swagY = yTop + 10 + Math.round(Math.abs(Math.sin((x - xL) * 0.16)) * 5);
        pb.set(x, swagY, '#d4a64a');
        if ((x - xL) % 5 === 2) pb.set(x, swagY + 2, '#f29bc9');
      }
      // Subtle decorative filigree curl near lower wall
      for (let x = xL + 8; x <= xR - 8; x += 18) {
        pb.set(x, yBot - 20, '#dec06d');
        pb.set(x + 1, yBot - 21, '#dec06d');
        pb.set(x + 2, yBot - 20, '#dec06d');
        pb.set(x + 1, yBot - 19, '#fff7cc');
      }
    };

    // 1. LEFT ROUNDED CONICAL TURRET WING (x: 32..84, y: 142..222)
    paintSpaWallBay(34, 84, 144, groundY - 2, 221);
    // Decorative lilac-cream vertical corner pilaster
    pb.rect(34, 144, 4, groundY - 15 - 144, '#edd387');
    pb.rect(35, 144, 1, groundY - 15 - 144, '#fffbe0');
    paintSpaArchedWindow(58, 166, 9, 26);

    // 2. RIGHT WIDE ROUNDED PAVILION WING (x: 158..212, y: 136..222)
    paintSpaWallBay(158, 210, 138, groundY - 2, 229);
    pb.rect(206, 138, 4, groundY - 15 - 138, '#c7a44e');
    pb.rect(207, 138, 1, groundY - 15 - 138, '#fae69e');
    paintSpaArchedWindow(185, 162, 10, 28);

    // 3. GRAND CENTRAL ENTRANCE PAVILION (x: 78..166, y: 120..224)
    paintSpaWallBay(78, 166, 122, groundY, 237);
    // Flanked tapered spa columns with lavender-gold trim framing the grand entrance bay
    for (const px of [78, 161]) {
      pb.rect(px, 124, 6, groundY - 14 - 124, '#f5e8c4');
      pb.rect(px + 1, 124, 2, groundY - 14 - 124, '#ffffff');
      pb.rect(px + 5, 124, 1, groundY - 14 - 124, '#bfa36f');
      // Small lavender-gold column capital & base molding
      pb.rect(px - 1, 124, 8, 3, '#d678b5');
      pb.rect(px - 1, groundY - 15, 8, 3, '#d678b5');
    }

    // 4. THREE SEMICIRCULAR PALE BLUE-GREY STONE ENTRANCE STEPS + TALL GOLD ARCHED DOUBLE DOOR WITH HEARTS!
    pb.ellipse(cx, groundY + 3, 32, 7, '#798da6');
    pb.ellipse(cx, groundY + 2, 30, 6, '#b0c2d9');
    pb.ellipse(cx, groundY, 26, 5, '#d6e3f2');
    pb.ellipse(cx, groundY - 2, 21, 4, '#eef5fc');

    // Tall bright gold arched double doors (canonical Ponyville Day Spa heart-adorned gold doors!)
    const dTop = 158, dBot = groundY - 3, dHW = 16;
    const archCy = dTop + dHW;
    // Outer rose-purple & gold molded arch surround
    for (let y = dTop - 4; y <= dBot; y++) {
      for (let x = cx - dHW - 4; x <= cx + dHW + 4; x++) {
        let inOut = true, inGold = true;
        if (y < archCy) {
          const d1 = Math.hypot((x - cx) / (dHW + 4), (y - archCy) / (dHW + 4));
          const d2 = Math.hypot((x - cx) / dHW, (y - archCy) / dHW);
          inOut = d1 <= 1.0;
          inGold = d2 <= 1.0;
        } else {
          inGold = Math.abs(x - cx) <= dHW;
        }
        if (!inOut) continue;
        if (!inGold) {
          pb.set(x, y, x < cx ? '#d95ba4' : '#962768');
        } else {
          const isLeftLeaf = x < cx;
          let col = isLeftLeaf ? '#f7c948' : '#e3ae2b';
          if (Math.abs(x - cx) === 0) col = '#8c5d0f'; // double-door meeting seam
          else if (x === cx - dHW + 1 || x === cx + 1) col = '#ffe985';
          else if (x === cx - 1 || x === cx + dHW - 1) col = '#b88218';
          // Recessed decorative gold door paneling
          if (y >= 180 && y <= 212 && Math.abs(x - cx) >= 3 && Math.abs(x - cx) <= dHW - 3) {
            if (y === 180 || y === 212 || Math.abs(x - cx) === 3 || Math.abs(x - cx) === dHW - 3) {
              col = '#c48d1d';
            }
          }
          pb.set(x, y, col);
        }
      }
    }
    // Upper outlined golden-cream heart emblem across arch top!
    pb.ellipse(cx - 4, 169, 4, 3.5, '#fff6bf');
    pb.ellipse(cx + 4, 169, 4, 3.5, '#fff6bf');
    for (let dy = 0; dy <= 6; dy++) pb.rect(cx - 7 + dy, 170 + dy, 15 - dy * 2, 1, '#fff6bf');
    pb.ellipse(cx - 4, 169, 2.5, 2, '#f2bd38');
    pb.ellipse(cx + 4, 169, 2.5, 2, '#e3ae2b');
    for (let dy = 0; dy <= 4; dy++) pb.rect(cx - 5 + dy, 170 + dy, 11 - dy * 2, 1, '#f2bd38');
    // Lower solid coral-red heart emblem (canonical Day Spa entrance detail!)
    pb.ellipse(cx - 3, 194, 3.2, 2.8, '#e84a5f');
    pb.ellipse(cx + 3, 194, 3.2, 2.8, '#d4354c');
    for (let dy = 0; dy <= 5; dy++) pb.rect(cx - 5 + dy, 195 + dy, 11 - dy * 2, 1, '#e84a5f');
    pb.set(cx - 4, 193, '#ff9aa8');
    // Gleaming pearl-gold double handles
    pb.rect(cx - 3, 186, 2, 5, '#fff9cc');
    pb.rect(cx + 2, 186, 2, 5, '#ffe073');

    // 5. THREE SOARING CONCAVE MAGENTA-FUCHSIA PAGODA ROOFS!
    // 5A. Left Turret Pagoda Spire (scx=58, yTop=60..yBot=146)
    paintPagodaSpire(58, 60, 146, 30, 12, 241, true);
    // 5B. Right Wing Pagoda Spire (scx=184, yTop=44..yBot=142)
    paintPagodaSpire(184, 44, 142, 36, 14, 247, true);
    // Charming Arched Dormer Window set right into the Right Roof Wing (canonical show detail!)
    for (let y = 88; y <= 116; y++) {
      const f = (y - 88) / 28;
      const hw = Math.round(2 + Math.pow(f, 0.85) * 14);
      for (let x = 186 - hw; x <= 186 + hw; x++) {
        pb.set(x, y, Math.abs(x - 186) >= hw - 1 ? '#ff9cd3' : '#a81d6d');
      }
    }
    pb.set(186, 85, '#ffe478'); pb.set(186, 86, '#ffd447'); // dormer gold finial
    paintSpaArchedWindow(186, 104, 7, 17);

    // 5C. Grand Tallest Central Pagoda Spire (scx=122, yTop=14..yBot=132)
    paintPagodaSpire(cx, 14, 132, 48, 18, 253, true);

    // 6. DRAPED MAGENTA/PLUM ROOF-CURTAIN SWAGS FLANKING THE GRAND GOLDEN ENTRANCE!
    for (const side of [-1, 1]) {
      for (let y = 128; y <= 168; y++) {
        const t = (y - 128) / 40;
        const inner = Math.round(14 + Math.pow(t, 0.65) * 28);
        const outer = Math.round(48 - t * 6);
        for (let x = inner; x <= outer; x++) {
          const px = cx + side * x;
          const fold = ((x + Math.floor(y * 0.25)) % 5 === 0);
          let col = side < 0 ? (fold ? '#f26eb8' : '#c92c82') : (fold ? '#b82577' : '#8c1459');
          if (x === inner) col = '#ffe073'; // golden curtain fringe lining!
          if (y >= 166) col = '#ffe073';
          pb.set(px, y, col);
        }
      }
      // Golden curtain tie-back tassel!
      const tx = cx + side * 40;
      pb.rect(tx - 2, 152, 5, 3, '#ffe478');
      pb.rect(tx - 1, 155, 3, 4, '#d49a1e');
    }
    // Small curved scalloped awning valance directly over the central spire-curtain apex
    for (let x = cx - 20; x <= cx + 20; x++) {
      const drop = Math.round(Math.abs(Math.sin((x - cx) * 0.28)) * 3);
      for (let dy = 0; dy <= drop; dy++) {
        pb.set(x, 130 + dy, dy === drop ? '#ffe478' : '#d63b91');
      }
    }

    // 7. SIGNATURE TILTED MINT-GREEN HEART-SHAPED HANGING SIGN ON UPPER LEFT!
    //    (Gold-rimmed mint heart plaque depicting a cream mare with flowing golden mane!)
    const hx = 80, hy = 126;
    // Scrolled golden hanging bracket anchored to roof eave
    pb.rect(hx - 1, 108, 2, 9, '#d49a1e');
    pb.rect(hx, 108, 1, 8, '#fff4b3');
    pb.line(hx - 8, 112, hx + 6, 112, '#e6b22e', 1);
    pb.set(hx - 9, 111, '#fff4b3'); pb.set(hx + 7, 111, '#fff4b3');
    // Plump gold-rimmed mint-green heart plaque (radius ~14px)
    for (let y = hy - 13; y <= hy + 15; y++) {
      for (let x = hx - 14; x <= hx + 14; x++) {
        // Slightly tilted canonical heart equation!
        const rx = (x - hx) * 0.96 + (y - hy) * 0.22;
        const ry = -(x - hx) * 0.22 + (y - hy) * 0.96;
        const nx = rx / 11.5;
        const ny = -ry / 11.5;
        const hEq = Math.pow(nx * nx + ny * ny - 1, 3) - nx * nx * Math.pow(ny, 3);
        if (hEq <= 0.18) {
          let col;
          if (hEq > -0.14) col = (rx < 0) ? '#ffe885' : '#c9911a'; // gleaming gold heart rim
          else col = (ry < 0) ? '#8ff2d8' : '#58d4b7';            // vibrant mint-green plaque face!
          pb.set(x, y, col);
        }
      }
    }
    // Cream-coated spa mare silhouette with flowing golden-yellow mane inside the mint heart!
    pb.ellipse(hx + 1, hy + 2, 4, 3, '#fff5d6');  // mare body
    pb.ellipse(hx - 2, hy - 3, 2.8, 2.8, '#fff5d6'); // mare head
    pb.rect(hx - 2, hy + 4, 2, 4, '#f0deb0');     // front leg
    pb.rect(hx + 3, hy + 4, 2, 4, '#f0deb0');     // hind leg
    // Flowing golden wavy mane & tail!
    pb.ellipse(hx + 1, hy - 5, 4.5, 2.5, '#ffd447');
    pb.ellipse(hx + 5, hy - 1, 3, 2.5, '#f2b824');
    pb.set(hx, hy - 6, '#fff8c2');
    pb.set(hx + 6, hy + 2, '#ffd447');
    // Tiny emerald leaf scroll accents at heart bottom
    pb.set(hx - 5, hy + 6, '#2e9e77'); pb.set(hx + 5, hy + 7, '#2e9e77');

    // 8. LUSH SPA ENTRANCE FLOWERBEDS, MANICURED TOPIARIES & SEASONAL DETAILS!
    paintTopiary(pb, cx - 32, groundY, season);
    paintTopiary(pb, cx + 32, groundY, season);
    paintTopiary(pb, 36, groundY - 1, season);
    paintTopiary(pb, 208, groundY - 1, season);
    // Low blooming spa flowerbeds along left & right stone plinths
    const bloomCols = spring ? ['#ff85c0', '#ffe870', '#ffffff'] : (autumn ? ['#f2994a', '#ffd447', '#d9534f'] : ['#ff7ec0', '#d499ff', '#ffe866']);
    for (const bx0 of [44, 170]) {
      for (let bx = bx0; bx <= bx0 + 30; bx += 2) {
        pb.rect(bx, groundY - 5, 3, 4, winter ? '#d9eefc' : ((bx % 4 === 0) ? '#4ea346' : '#3b8236'));
        if (!winter && bx % 6 === 0) {
          pb.set(bx + 1, groundY - 6, bloomCols[(bx / 6) % bloomCols.length]);
        }
      }
    }

    pb.outline('#471336');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const animPatches = [
      buildSparklePatch({
        points: [
          { x: cx, y: 7, col: '#fff5b8', big: true, offset: 0 },
          { x: 58, y: 54, col: '#ffe880', big: false, offset: 4 },
          { x: 184, y: 38, col: '#ffe880', big: false, offset: 8 },
          { x: hx - 2, y: hy - 6, col: '#ffffff', big: false, offset: 11 }
        ],
        frames: 14, fps: 4
      })
    ];

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches,
      glowPoints: [
        { x: 58, y: 178, r: 28, color: '150, 240, 232' },
        { x: 185, y: 176, r: 28, color: '150, 240, 232' },
        { x: 186, y: 112, r: 22, color: '255, 196, 228' },
        { x: cx, y: 188, r: 34, color: '255, 220, 140' }
      ]
    };
  }

  function buildClockTower(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 112, h = 204;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 56, groundY = 192;
    drawShadow(ctx, cx, groundY + 2, 44, 11, 0.25);

    const pb = new PixelBuf(w, h);
    const wallL = 26, wallR = 86, wallTop = 76;
    const beam = { hi: '#b0784a', mid: '#80502e', sh: '#543018' };

    // 1. Warm Cream Stucco 3-Tier Clock Tower Body with Under-Eave & Cornice Cast Shadows!
    paintPlasterWall(pb, wallL, wallR, wallTop, groundY - 17, {
      hi: '#fff9ea', mid: '#f5e8cc', sh: '#d6bf96', eave: '#e3cfa9', eaveDeep: '#c4ae86'
    }, 7, 289);

    // 2. Hand-Fitted Gray River-Stone Foundation Plinth + Carved Stone Water-Table Cap!
    paintFieldstone(pb, wallL - 2, wallR + 2, groundY - 18, groundY, 293, false);
    pb.rect(wallL - 3, groundY - 20, wallR - wallL + 7, 3, '#dce3ec');
    pb.rect(wallL - 3, groundY - 20, wallR - wallL + 7, 1, '#ffffff');
    pb.rect(wallL - 2, groundY - 17, wallR - wallL + 5, 1, '#8591a1');

    // 3. 3D-Beveled Walnut Corner Beams, Overhanging Mid-Tier Cornice Gallery & Timber Braces!
    paintBeamV(pb, wallL, wallTop, groundY - 20, 5, beam);
    paintBeamV(pb, wallR - 4, wallTop, groundY - 20, 5, beam);
    // Decorative timber knee braces under eaves
    pb.line(wallL + 4, wallTop + 14, wallL + 13, wallTop + 4, beam.mid, 2);
    pb.line(wallR - 4, wallTop + 14, wallR - 13, wallTop + 4, beam.mid, 2);
    // Mid-tier carved timber belt molding & corbel overhang separating doorway from clock chamber!
    pb.rect(wallL - 3, 141, wallR - wallL + 7, 6, '#80502e');
    pb.rect(wallL - 3, 141, wallR - wallL + 7, 2, '#bd8657');
    pb.rect(wallL - 3, 146, wallR - wallL + 7, 2, '#4f2c15');
    for (let bx = wallL; bx <= wallR - 3; bx += 11) {
      pb.rect(bx, 148, 4, 3, '#693e20');
      pb.rect(bx, 148, 2, 2, '#9e683d');
    }
    if (winter) pb.rect(wallL - 2, 139, wallR - wallL + 5, 2, '#f5fbff');

    // Trailing Climbing Ivy & Blossoms hugging the left stonework corner!
    paintVines(pb, [
      [wallL + 1, 149, wallL + 7, 166, wallL + 2, groundY - 5]
    ], 297, season, ['#ff85c0', '#ffe459', '#ffffff']);

    // 4. Curved Flagstone Stoop, Stone Step & Gray-Stone-Framed Recessed Arched Oak Door!
    paintFlagstoneStoop(pb, cx, groundY + 1, 19, 4, season);
    pb.rect(cx - 14, groundY - 3, 29, 3, '#d6dde6');
    pb.rect(cx - 14, groundY - 3, 29, 1, '#ffffff');
    paintArchedDoor(pb, cx, 155, groundY - 3, 10, {
      stoneArch: true, trimW: 3,
      doorHi: '#a66d40', doorMid: '#8a552e', doorSh: '#61381b', doorGap: '#3d210f',
      knocker: true
    }, season);
    const clkLantern = paintHangingLantern(pb, wallR - 6, 156, -1);

    // 5. Grand Sculpted Gilded Brass Clockface Medallion + Small Louvered Belfry Vent!
    const clkY = 107;
    // Decorative gilded corner scrollwork lugs around clock bezel
    for (const [dx, dy] of [[-15, -15], [15, -15], [-15, 15], [15, 15]]) {
      pb.ellipse(cx + dx, clkY + dy, 3, 3, '#d9a026');
      pb.set(cx + dx - 1, clkY + dy - 1, '#fff3a8');
    }
    // Sculpted walnut & gilded brass clock bezel
    pb.ellipse(cx, clkY, 20, 20, '#4f2c15');
    pb.ellipse(cx, clkY, 19, 19, '#c78c28');
    pb.ellipse(cx - 1, clkY - 1, 17.5, 17.5, '#f5cc4c');
    pb.ellipse(cx, clkY, 16.5, 16.5, '#8f5d16');
    // Recessed ivory clock dial with subtle inner top ring shadow
    pb.ellipse(cx, clkY, 15, 15, '#fffdf5');
    for (let x = cx - 12; x <= cx + 12; x++) {
      const topY = clkY - Math.round(Math.sqrt(Math.max(0, 15 * 15 - (x - cx) * (x - cx))));
      pb.set(x, topY + 1, '#e6dcc8');
    }
    // 12 crisp hour markers (bolder cardinal markers at 12, 3, 6, 9)
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2 - Math.PI / 2;
      const isCard = (a % 3 === 0);
      const rIn = isCard ? 10.2 : 11.8;
      const rOut = 13.5;
      pb.line(
        Math.round(cx + Math.cos(ang) * rIn), Math.round(clkY + Math.sin(ang) * rIn),
        Math.round(cx + Math.cos(ang) * rOut), Math.round(clkY + Math.sin(ang) * rOut),
        isCard ? '#3b2418' : '#85674e', 1
      );
    }
    // Golden center boss (live real-time clock hands animated via buildClockPatch!)
    pb.ellipse(cx, clkY, 2.2, 2.2, '#f2c744');
    pb.set(cx - 1, clkY - 1, '#fff9cc');

    // Tiny carved louvered sound-vent arch beneath clockface (y: 129..139)
    pb.rect(cx - 8, 130, 17, 9, '#5e371d');
    pb.rect(cx - 7, 131, 15, 7, '#382114');
    for (let ly = 132; ly <= 136; ly += 2) pb.rect(cx - 6, ly, 13, 1, '#9c683d');
    pb.rect(cx - 9, 138, 19, 2, '#d4c3a3');

    // 6. Steep Scalloped Royal-Plum Shingled Spire Roof + Golden Eave Band & Weathervane Finial!
    const roofTop = 14, roofBot = 79;
    paintScallopedShingles(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(3 + Math.pow(f, 0.88) * 35);
      return { xL: cx - half, xR: cx + half };
    }, SHINGLE_PALS.plum, { seed: 307, tileW: 7, pitchY: 5, cx, ridge: false, scallopEave: true, season, snowFrac: 0.56 });
    // Decorative gilded cream cornice rim along bottom of spire
    pb.rect(cx - 38, roofBot + 1, 77, 2, '#f5e8cc');
    pb.rect(cx - 37, roofBot + 3, 75, 1, '#8c5c36');
    // Gleaming golden finial ball & spire needle (pivoting golden weathervane animated in animPatches!)
    pb.rect(cx - 1, 3, 2, 11, '#d9a326');
    pb.rect(cx - 1, 3, 1, 10, '#ffea8a');
    pb.ellipse(cx, 13, 4, 4, '#c78c20');
    pb.ellipse(cx - 1, 12, 2.5, 2.5, '#ffe478');
    pb.set(cx - 1, 11, '#ffffff');

    // 7. Seasonal Base Accents!
    if (autumn) {
      drawPumpkin(pb, cx - 21, groundY - 3, 5);
      drawPumpkin(pb, cx + 22, groundY - 2, 4);
    } else if (spring) {
      pb.rect(cx - 21, groundY - 2, 3, 2, '#ff85c0');
      pb.set(cx - 20, groundY - 3, '#ffffff');
    }

    pb.outline('#331a2c');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 8-frame pivoting & glinting golden weathervane arrow atop the clock spire
    const vaneFrames = [];
    for (let f = 0; f < 8; f++) {
      const vpb = new PixelBuf(21, 9);
      const lx = 10, ly = 4;
      const ang = Math.sin((f / 8) * Math.PI * 2) * 0.72;
      const span = Math.round(7 * Math.cos(ang));
      const tiltY = Math.round(Math.sin(ang) * 1.1);
      // Pivoting brass weathervane shaft
      vpb.line(lx - span, ly + tiltY, lx + span, ly - tiltY, '#f2c744', 1);
      // Pointed left arrowhead tip & barbs
      vpb.set(lx - span - 1, ly + tiltY, '#fff8c2');
      vpb.set(lx - span + 1, ly + tiltY - 1, '#f2c744');
      vpb.set(lx - span + 1, ly + tiltY + 1, '#d9a326');
      // Right tail fin vane
      vpb.rect(lx + span - 1, ly - tiltY - 1, 3, 3, '#c78c20');
      vpb.set(lx + span, ly - tiltY - 1, '#f2c744');
      // Center pivot collar on spire needle
      vpb.set(lx, ly, '#ffe478');
      vpb.set(lx - 1, ly, '#fff8c2');
      vpb.outline('#331a2c');
      // Pure sunlight glint on arrowhead on alternating breeze peaks
      if (f === 2 || f === 6) {
        vpb.set(lx - span - 1, ly + tiltY, '#ffffff');
      }
      vaneFrames.push(vpb.toCanvas());
    }

    const animPatches = [
      buildClockPatch({
        cx, cy: clkY, hourLen: 7, minLen: 11, secLen: 12,
        handCol: '#241a15', secCol: '#d93b3b',
        bossCol: '#f2c744', bossHi: '#fff9cc'
      }),
      { x: cx - 10, y: 3, frames: vaneFrames, fps: 5 }
    ];

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches,
      glowPoints: [{ x: cx, y: clkY, r: 30 }, clkLantern]
    };
  }

  return {
    buildTownHall,
    buildFountain,
    buildSchoolhouse,
    buildHospital,
    buildDaySpa,
    buildClockTower
  };
})();
