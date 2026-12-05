const PonyvilleNeighborhoodSprites = (function () {
  'use strict';

  const {
    normalizeSeason, makeCanvas, hash2, PixelBuf, drawShadow, oakBarkShade, fillPainterlyCanopy,
    drawSparkle, drawPumpkin, buildWavingFlagPatch
  } = PonyvilleSpriteTools;
  const {
    SHINGLE_PALS, paintScallopedShingles, paintThatchRoof, paintPlasterWall, paintFieldstone,
    paintFlagstoneStoop, paintBeamV, paintBeamH, paintArchedDoor, paintCottageWindow, paintChimney,
    paintEyebrowDormer, paintAwning
  } = PonyvilleFacades;

  // =========================================================================
  // UPGRADED S1–S3 SPECIALTY SHOPS (Same Pony Town Pixel Craft!)
  // =========================================================================
  function buildSpecialtyShop(kind, winter) {
    if (kind === 'joke_shop') {
      const w = 152, h = 148;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 76, groundY = 136;
      drawShadow(ctx, cx, groundY + 2, 62, 11, 0.23);
      const pb = new PixelBuf(w, h);
      const beam = { hi: '#a36b42', mid: '#7d4d2c', sh: '#543018' };
      const wallL = 22, wallR = 130, wallTop = 70;
      const smoke = paintChimney(pb, 106, 16, 54, 12, 'brick', winter);

      paintPlasterWall(pb, wallL, wallR, wallTop, groundY - 9, { hi: '#fff7e8', mid: '#ffeed1', sh: '#e3cba3', eave: '#ebd5b0' }, 6, 151);
      paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 152, true);
      for (const px of [wallL, cx - 18, cx + 15, wallR - 3]) paintBeamV(pb, px, wallTop, groundY - 10, 4, beam);
      paintBeamH(pb, wallL, wallR, wallTop + 28, 3, beam);

      paintFlagstoneStoop(pb, cx, groundY, 18, 5, winter);
      paintArchedDoor(pb, cx, groundY - 36, groundY - 1, 11, {
        trimCol: '#ffe066', trimHi: '#fff5b8', trimSh: '#c99c26',
        doorHi: '#e04f5f', doorMid: '#bd3545', doorSh: '#8f2230'
      }, winter);
      paintCottageWindow(pb, wallL + 18, wallTop + 13, 8, 17, { shape: 'arch', frameCol: beam.sh, frameHi: beam.hi, flowerbox: true, bloomCols: ['#ff4d6d', '#ffe14d', '#4da6ff'] }, winter);
      paintCottageWindow(pb, wallR - 18, wallTop + 13, 8, 17, { shape: 'arch', frameCol: beam.sh, frameHi: beam.hi, flowerbox: true, bloomCols: ['#4da6ff', '#ff4d6d', '#ffe14d'] }, winter);

      // Vibrant Scalloped Jester-Striped Shingle Roof + Curled Golden Jester Bells at Eaves!
      const roofTop = 18, roofBot = wallTop + 5;
      paintScallopedShingles(pb, roofTop, roofBot, (y) => {
        const f = (y - roofTop) / (roofBot - roofTop);
        const half = Math.round(18 + Math.pow(f, 0.90) * 48);
        return { xL: cx - half, xR: cx + half };
      }, SHINGLE_PALS.jesterR, { seed: 155, winter, cx, jester: true });
      // Cute golden jester bells dangling from roof eave corners!
      for (const bx of [cx - 65, cx + 65]) {
        pb.ellipse(bx, roofBot + 3, 3.5, 3.5, '#f5c73d');
        pb.set(bx - 1, roofBot + 2, '#fff8c2');
      }
      // Cute smiling jester-hat shop emblem plaque crowning front gable!
      pb.ellipse(cx, 54, 13, 10, '#fff7e6');
      pb.ellipse(cx, 54, 11, 8, '#3a86ff');
      pb.fillPoly([[cx - 9, 55], [cx - 3, 47], [cx, 55]], '#e63946');
      pb.fillPoly([[cx, 55], [cx + 3, 47], [cx + 9, 55]], '#ffd166');
      pb.ellipse(cx - 3, 46, 2, 2, '#ffe885');
      pb.ellipse(cx + 3, 46, 2, 2, '#ffe885');
      pb.rect(cx - 5, 57, 11, 2, '#fff5b8');

      pb.outline('#3d1c24');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        glowPoints: [{ x: wallL + 18, y: wallTop + 19, r: 22 }, { x: wallR - 18, y: wallTop + 19, r: 22 }],
        smokePoints: [smoke]
      };
    }

    if (kind === 'cafe_hay') {
      const w = 162, h = 148;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 81, groundY = 136;
      drawShadow(ctx, cx, groundY + 2, 66, 12, 0.23);
      const pb = new PixelBuf(w, h);
      const beam = { hi: '#a66e46', mid: '#804f2f', sh: '#57331c' };
      const wallL = 20, wallR = 142, wallTop = 70;
      const smoke = paintChimney(pb, 112, 14, 52, 13, 'brick', winter);

      paintPlasterWall(pb, wallL, wallR, wallTop, groundY - 9, { hi: '#fff0f5', mid: '#fce1ea', sh: '#e0bac7', eave: '#ebc7d3' }, 6, 161);
      paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 162, true);
      for (const px of [wallL, 74, wallR - 3]) paintBeamV(pb, px, wallTop, groundY - 10, 4, beam);
      paintBeamH(pb, wallL, wallR, wallTop + 26, 3, beam);

      // Arched Cafe Door on Left + Semicircular Stone Stoop
      const doorCx = 48;
      paintFlagstoneStoop(pb, doorCx, groundY, 17, 5, winter);
      paintArchedDoor(pb, doorCx, groundY - 36, groundY - 1, 10, { trimCol: '#fff7fa', trimHi: '#ffffff', trimSh: '#d4b8c3' }, winter);

      // Wide Cafe Display Window on Right + Visible Pastries & Pink-and-Cream Striped Awning!
      paintCottageWindow(pb, 108, wallTop + 20, 16, 18, { shape: 'rect', leaded: true, frameCol: beam.sh, frameHi: beam.hi, flowerbox: true, bloomCols: ['#ff7eb8', '#ffe459', '#ffffff'] }, winter);
      // Warm display pastries & hay-cakes behind cafe window
      pb.ellipse(100, wallTop + 34, 3.5, 2, '#d98a38'); pb.set(99, wallTop + 33, '#ffdf78');
      pb.ellipse(108, wallTop + 34, 3, 2, '#ff85c0'); pb.set(108, wallTop + 33, '#ffffff');
      pb.ellipse(116, wallTop + 34, 3.5, 2, '#e69945'); pb.set(115, wallTop + 33, '#fff0b8');
      paintAwning(pb, 86, 132, wallTop + 9, 10, '#f26ea4', '#fffdf8', winter);
      // Cute Wooden A-Frame Sidewalk Cafe Menu Board beside the Right Corner!
      pb.line(129, groundY, 132, groundY - 17, '#6b3e1f', 2);
      pb.line(139, groundY, 136, groundY - 17, '#6b3e1f', 2);
      pb.rect(129, groundY - 16, 11, 12, '#804f2f');
      pb.rect(130, groundY - 15, 9, 10, '#2c383d');
      pb.rect(132, groundY - 13, 5, 3, '#fff5db'); // tiny teacup sketch
      pb.rect(131, groundY - 8, 7, 1, '#ffb8dc');

      // Thick Golden-Straw Thatch Roof + Curved Eyebrow Dormer!
      const roofTop = 18, roofBot = wallTop + 7;
      paintThatchRoof(pb, roofTop, roofBot, (y) => {
        const f = (y - roofTop) / (roofBot - roofTop);
        const half = Math.round(30 + Math.sin(f * Math.PI * 0.56) * 41 + f * 3);
        return { xL: cx - half, xR: cx + half };
      }, { seed: 165, winter, tiers: 4 });
      // Cozy tea-cup emblem dormer in thatch
      const isWinCafe = normalizeSeason(winter) === 'winter';
      for (let y = 34; y <= 66; y++) {
        const ny = (y - 66) / 32;
        const half = Math.round(Math.sqrt(Math.max(0, 1 - ny * ny * 0.9)) * 18);
        for (let x = cx - half; x <= cx + half; x++) {
          const d = Math.hypot((x - cx) / 18, (y - 66) / 32);
          pb.set(x, y, d > 0.78 ? (isWinCafe && y < 52 ? '#f0f8ff' : '#d4a644') : (d > 0.65 ? '#ffffff' : '#fce1ea'));
        }
      }
      paintCottageWindow(pb, cx, 49, 6, 14, { shape: 'arch', frameCol: beam.sh, frameHi: beam.hi, sill: true }, winter);

      pb.outline('#45232e');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        glowPoints: [{ x: 108, y: wallTop + 26, r: 28 }, { x: cx, y: 56, r: 18 }],
        smokePoints: [smoke]
      };
    }

    if (kind === 'quills_sofas') {
      const w = 162, h = 152;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 81, groundY = 140;
      drawShadow(ctx, cx, groundY + 2, 66, 12, 0.23);
      const pb = new PixelBuf(w, h);
      const beam = { hi: '#946244', mid: '#6e452e', sh: '#4a2b1a' };
      const wallL = 20, wallR = 142, wallTop = 72;
      const smoke = paintChimney(pb, 30, 16, 56, 12, 'cobble', winter);

      paintPlasterWall(pb, wallL, wallR, wallTop, groundY - 9, { hi: '#fffbf0', mid: '#faf1da', sh: '#ded2b6', eave: '#e8ddc3' }, 6, 171);
      paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 172, false);
      for (const px of [wallL, cx - 19, cx + 16, wallR - 3]) paintBeamV(pb, px, wallTop, groundY - 10, 4, beam);
      paintBeamH(pb, wallL, wallR, wallTop + 28, 3, beam);

      paintFlagstoneStoop(pb, cx, groundY, 18, 5, winter);
      paintArchedDoor(pb, cx, groundY - 36, groundY - 1, 11, { trimCol: '#ede2fa', trimHi: '#ffffff', trimSh: '#bcaad1' }, winter);
      paintCottageWindow(pb, wallL + 20, wallTop + 13, 9, 19, { shape: 'arch', frameCol: beam.sh, frameHi: beam.hi, flowerbox: true, bloomCols: ['#c77dff', '#ffe459', '#ff99cc'] }, winter);
      paintCottageWindow(pb, wallR - 20, wallTop + 13, 9, 19, { shape: 'arch', frameCol: beam.sh, frameHi: beam.hi, flowerbox: true, bloomCols: ['#ffe459', '#c77dff', '#ffffff'] }, winter);

      // Royal-Purple Scalloped Shingle Roof + Eyebrow Dormer + Golden Feather-Quill Sign!
      const roofTop = 20, roofBot = wallTop + 5;
      paintScallopedShingles(pb, roofTop, roofBot, (y) => {
        const f = (y - roofTop) / (roofBot - roofTop);
        const half = Math.round(24 + Math.pow(f, 0.88) * 48);
        return { xL: cx - half, xR: cx + half };
      }, SHINGLE_PALS.royal, { seed: 175, winter, cx });
      paintEyebrowDormer(pb, cx, 32, 68, 17, SHINGLE_PALS.royal, '#faf1da', '#fffdf7', 177, winter, { window: true, flowerbox: false });
      // Iconic wooden signboard with golden quill & cozy red sofa icon above doorway!
      pb.rect(cx - 14, 72, 29, 13, '#6e452e');
      pb.rect(cx - 12, 74, 25, 9, '#fff7e0');
      pb.line(cx - 9, 80, cx - 2, 75, '#f2b830', 2); // golden feather quill!
      pb.rect(cx + 2, 77, 9, 4, '#d94862');          // tiny crimson plush sofa!
      pb.rect(cx + 3, 75, 7, 2, '#f0627c');

      pb.outline('#321c47');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        glowPoints: [{ x: wallL + 20, y: wallTop + 20, r: 24 }, { x: wallR - 20, y: wallTop + 20, r: 24 }, { x: cx, y: 56, r: 18 }],
        smokePoints: [smoke]
      };
    }

    if (kind === 'barnyard') {
      const w = 184, h = 156;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 92, groundY = 144;
      drawShadow(ctx, cx, groundY + 2, 78, 13, 0.24);
      const pb = new PixelBuf(w, h);
      const beam = { hi: '#9e683d', mid: '#784b29', sh: '#523018' };
      const wallL = 20, wallR = 164, wallTop = 74;
      const smoke = paintChimney(pb, 132, 16, 56, 13, 'cobble', winter);

      paintPlasterWall(pb, wallL, wallR, wallTop, groundY - 9, { hi: '#faebd2', mid: '#edd7b4', sh: '#d1b58a', eave: '#dfc59c' }, 6, 181);
      paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 182, true);
      for (const px of [wallL, 64, 118, wallR - 3]) paintBeamV(pb, px, wallTop, groundY - 10, 4, beam);
      paintBeamH(pb, wallL, wallR, wallTop + 28, 3, beam);

      // Wide Arched Country Double Doors + Stone Stoop + Paned General Store Windows!
      paintFlagstoneStoop(pb, cx, groundY, 22, 6, winter);
      paintArchedDoor(pb, cx, groundY - 38, groundY - 1, 14, { doubleDoor: true, trimCol: '#fff5e0', trimHi: '#ffffff', trimSh: '#cfb995', peepWindow: false }, winter);
      paintCottageWindow(pb, 42, wallTop + 14, 10, 19, { shape: 'rect', leaded: true, frameCol: beam.sh, frameHi: beam.hi, flowerbox: true, bloomCols: ['#ff6b4a', '#ffe459', '#ffffff'] }, winter);
      paintCottageWindow(pb, 142, wallTop + 14, 10, 19, { shape: 'rect', leaded: true, frameCol: beam.sh, frameHi: beam.hi, flowerbox: true, bloomCols: ['#ffe459', '#ff6b4a', '#ffffff'] }, winter);

      // Broad Crimson-Red Scalloped Shingle Gambrel Roof!
      const roofTop = 18, roofBreak = 42, roofBot = wallTop + 5;
      paintScallopedShingles(pb, roofTop, roofBot, (y) => {
        let half;
        if (y <= roofBreak) {
          half = Math.round(30 + ((y - roofTop) / (roofBreak - roofTop)) * 40);
        } else {
          half = Math.round(70 + ((y - roofBreak) / (roofBot - roofBreak)) * 12);
        }
        return { xL: cx - half, xR: cx + half };
      }, SHINGLE_PALS.crimson, { seed: 185, winter, cx, bargeCol: '#fff5e0', bargeHi: '#ffffff', bargeSh: '#d4c3a3', bargeW: 3 });

      // Central Gable Hoist Dormer & Striped General-Store Porch Awning!
      paintEyebrowDormer(pb, cx, 30, 68, 19, SHINGLE_PALS.crimson, '#edd7b4', '#fff5e0', 188, winter, { window: true, flowerbox: true, bloomCols: ['#ffe459', '#ff6b4a'] });
      paintAwning(pb, 64, 120, wallTop + 18, 9, '#c2413a', '#fff7e8', winter);
      if (normalizeSeason(winter) === 'autumn') {
        drawPumpkin(pb, 56, groundY - 4, 5);
        drawPumpkin(pb, 128, groundY - 4, 5);
      }

      pb.outline('#3d1a16');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        glowPoints: [{ x: 42, y: wallTop + 22, r: 24 }, { x: 142, y: wallTop + 22, r: 24 }, { x: cx, y: 56, r: 20 }],
        smokePoints: [smoke]
      };
    }

    if (kind === 'tavern') {
      // `tavern` — 2-Story Overhanging Tudor Cider Inn & Giant Barrel Porch (~194×168)
      const w = 194, h = 168;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 97, groundY = 156;
      drawShadow(ctx, cx, groundY + 2, 82, 13, 0.25);
      const pb = new PixelBuf(w, h);
      const isWin = normalizeSeason(winter) === 'winter';
      const beam = { hi: '#8c5530', mid: '#63381c', sh: '#3d1f0d' };

      // Tall Brick Hearth Chimney rising on the right flank!
      const smoke = paintChimney(pb, 148, 12, 74, 15, 'brick', winter);

      // Ground Floor (Warm Fieldstone & Timber Cellar Base: x 28..164, y 108..groundY)
      paintFieldstone(pb, 28, 164, 108, groundY, 202, true);
      for (const px of [28, 66, 126, 161]) paintBeamV(pb, px, 108, groundY - 2, 4, beam);

      // Overhanging 2nd Floor Jetty (wider than ground floor! x 20..172, y 64..110)
      paintPlasterWall(pb, 20, 172, 64, 110, { hi: '#fff3db', mid: '#f2dcb6', sh: '#d4b584', eave: '#e3c696' }, 6, 201);
      for (const px of [20, 58, 96, 134, 169]) paintBeamV(pb, px, 64, 110, 4, beam);
      paintBeamH(pb, 18, 174, 107, 5, beam); // heavy carved jetty corbel beam!
      paintBeamH(pb, 20, 172, 84, 3, beam);
      // Decorative diagonal Tudor bracing on 2nd floor
      pb.line(24, 106, 56, 86, beam.mid, 2);
      pb.line(168, 106, 136, 86, beam.mid, 2);

      // Steep Left Cross-Gable Dormer Wing (distinct asymmetrical silhouette!)
      const lCx = 56, lTop = 18, lBot = 68;
      paintScallopedShingles(pb, 28, 70, (y) => {
        const f = (y - 28) / 42;
        return { xL: Math.round(72 - f * 18), xR: Math.round(142 + f * 38) };
      }, SHINGLE_PALS.russet, { seed: 205, winter, cx: 118, bargeCol: '#f5d487', bargeHi: '#fff3c4', bargeSh: '#b5843c', bargeW: 3 });
      // Projecting steep triangular gable on the left!
      paintScallopedShingles(pb, lTop, lBot, (y) => {
        const f = (y - lTop) / (lBot - lTop);
        const half = Math.round(4 + f * 44);
        return { xL: lCx - half, xR: lCx + half };
      }, SHINGLE_PALS.terra, { seed: 207, winter, cx: lCx, bargeCol: '#f5d487', bargeHi: '#fff3c4', bargeSh: '#b5843c', bargeW: 3 });
      // Gable plaster triangle & cozy attic window
      for (let y = 34; y <= 66; y++) {
        const half = Math.round(((y - 34) / 32) * 28);
        pb.rect(lCx - half, y, half * 2 + 1, 1, y < 44 ? '#e3c696' : '#f2dcb6');
      }
      paintCottageWindow(pb, lCx, 46, 8, 14, { shape: 'arch', frameCol: beam.sh, frameHi: beam.hi }, winter);

      // 2nd Floor Glowing Pub Windows
      paintCottageWindow(pb, 116, 70, 11, 16, { shape: 'rect', leaded: true, frameCol: beam.sh, frameHi: beam.hi, flowerbox: true, bloomCols: ['#ffae42', '#ff595e', '#ffe66d'] }, winter);
      paintCottageWindow(pb, 152, 70, 9, 16, { shape: 'rect', leaded: true, frameCol: beam.sh, frameHi: beam.hi }, winter);

      // Covered Timber Front Porch Roof + Giant Horizontal Oak Cider Keg mounted on porch roof!
      paintAwning(pb, 36, 156, 108, 9, '#7a3520', '#b85c32', winter);
      // Giant Sculptural Oak Cider Barrel crowning the porch!
      pb.ellipse(128, 102, 16, 10, '#8c5027');
      pb.ellipse(128, 101, 14, 8, '#b56e38');
      pb.rect(118, 93, 3, 18, '#3b4252'); // iron barrel hoops
      pb.rect(135, 93, 3, 18, '#3b4252');
      pb.ellipse(142, 102, 4, 7, '#6b3b1b'); // barrel head
      pb.rect(144, 101, 4, 2, '#ffd166');    // brass cider tap!

      // Arched Oak Tavern Double Doors + Flagstone Stoop + Ground Glowing Windows
      paintFlagstoneStoop(pb, cx, groundY, 24, 6, winter);
      paintArchedDoor(pb, cx, groundY - 38, groundY - 1, 13, {
        doubleDoor: true, trimCol: '#f5d487', trimHi: '#fff3c4', trimSh: '#b8893b',
        doorHi: '#96562e', doorMid: '#733e1e', doorSh: '#4d2610', peepWindow: true
      }, winter);
      paintCottageWindow(pb, 48, 122, 10, 16, { shape: 'rect', leaded: true, frameCol: beam.sh, frameHi: beam.hi }, winter);
      paintCottageWindow(pb, 146, 122, 10, 16, { shape: 'rect', leaded: true, frameCol: beam.sh, frameHi: beam.hi }, winter);

      // Swinging Wrought-Iron Tavern Sign Bracket on Left Corner with Frothy Mug!
      pb.rect(10, 114, 18, 2, '#2d3748');
      pb.rect(12, 116, 14, 15, '#4a2612');
      pb.rect(13, 117, 12, 13, '#f5d487');
      pb.rect(16, 121, 6, 7, '#e09f3e');
      pb.ellipse(19, 120, 4, 2, '#ffffff');

      // Warm Porch Lanterns
      for (const lx of [76, 118]) {
        pb.rect(lx - 1, 117, 2, 4, '#2d3748');
        pb.rect(lx - 2, 121, 5, 6, '#ffd166');
        pb.set(lx, 123, '#fffdf0');
      }

      if (isWin) {
        pb.rect(116, 92, 24, 3, '#f0f8ff');
      }
      pb.outline('#361a0e');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        glowPoints: [
          { x: 48, y: 130, r: 26, color: '255, 204, 112' },
          { x: 146, y: 130, r: 26, color: '255, 204, 112' },
          { x: 116, y: 78, r: 26, color: '255, 210, 124' },
          { x: 76, y: 124, r: 22, color: '255, 218, 132', flicker: true },
          { x: 118, y: 124, r: 22, color: '255, 218, 132', flicker: true }
        ],
        smokePoints: [smoke]
      };
    }

    if (kind === 'poker_club') {
      // `poker_club` — Opulent 2-Story Parisian Mansard Velvet Saloon & Illuminated Marquee (~190×170)
      const w = 190, h = 170;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 95, groundY = 158;
      drawShadow(ctx, cx, groundY + 2, 80, 13, 0.25);
      const pb = new PixelBuf(w, h);
      const isWin = normalizeSeason(winter) === 'winter';

      // Ornate Gilded Iron Roof Cresting Rail atop the Flat Mansard Crown!
      pb.rect(42, 16, 106, 3, '#ffd866');
      for (let rx = 44; rx <= 146; rx += 8) {
        pb.rect(rx, 10, 2, 7, '#ffd866');
        pb.set(rx, 9, '#fff5bd');
      }
      // Sculpted Gold Crown Finial at dead center of roof rail!
      pb.rect(cx - 7, 10, 15, 6, '#ffd866');
      pb.set(cx - 7, 7, '#fff5bd'); pb.set(cx, 6, '#fff5bd'); pb.set(cx + 7, 7, '#fff5bd');
      pb.set(cx, 12, '#e63946');

      // Steep Curved French Mansard Roof (plum/crimson velvet slate!)
      const roofTop = 19, roofBot = 74;
      paintScallopedShingles(pb, roofTop, roofBot, (y) => {
        const f = (y - roofTop) / (roofBot - roofTop);
        const half = Math.round(52 + Math.pow(f, 0.72) * 28);
        return { xL: cx - half, xR: cx + half };
      }, SHINGLE_PALS.berry, { seed: 215, winter, cx, bargeCol: '#ffd866', bargeHi: '#fff5bd', bargeSh: '#b88a28', bargeW: 3 });

      // 3 Ornate Gilded Mansard Dormer Windows set into the curved roof!
      for (const dx of [56, cx, 134]) {
        pb.rect(dx - 11, 34, 23, 28, '#ffd866');
        pb.rect(dx - 9, 36, 19, 24, '#591627');
        pb.ellipse(dx, 35, 11, 5, '#ffd866');
        paintCottageWindow(pb, dx, 40, 7, 16, { shape: 'arch', frameCol: '#45131f', frameHi: '#ffd866' }, winter);
      }

      // Grand 1st-Floor Burgundy & Cream-Gold Classical Facade (x 20..170, y 74..groundY)
      const wallL = 20, wallR = 170, wallTop = 74;
      paintPlasterWall(pb, wallL, wallR, wallTop, groundY - 10, { hi: '#fff9ec', mid: '#f5e8ce', sh: '#d6c3a1', eave: '#e6d5b5' }, 6, 211);
      // Deep Crimson Marble Plinth
      pb.rect(wallL, groundY - 12, wallR - wallL, 12, '#5c1926');
      pb.rect(wallL, groundY - 13, wallR - wallL, 2, '#ffd866');
      // Fluted Burgundy & Gold Pilasters
      for (const px of [20, 62, 124, 166]) {
        pb.rect(px, wallTop, 5, groundY - wallTop - 12, '#7a1f31');
        pb.rect(px, wallTop, 2, groundY - wallTop - 12, '#a33348');
        pb.rect(px - 1, wallTop, 7, 4, '#ffd866');
      }

      // Tall Arched Velvet-Draped Parlor Windows
      paintCottageWindow(pb, 43, wallTop + 16, 11, 30, { shape: 'arch', frameCol: '#45131f', frameHi: '#ffd866', flowerbox: true, bloomCols: ['#e63946', '#ffd166', '#ffffff'] }, winter);
      paintCottageWindow(pb, 147, wallTop + 16, 11, 30, { shape: 'arch', frameCol: '#45131f', frameHi: '#ffd866', flowerbox: true, bloomCols: ['#ffd166', '#e63946', '#ffffff'] }, winter);

      // Grand Projecting Theater-Style Illuminated Entrance Marquee Canopy!
      pb.rect(cx - 32, 92, 65, 16, '#821c2d');
      pb.rect(cx - 30, 94, 61, 12, '#17422d'); // emerald felt marquee face
      pb.rect(cx - 32, 92, 65, 2, '#ffd866');
      pb.rect(cx - 32, 106, 65, 2, '#ffd866');
      // Glowing theater marquee light bulbs along top & bottom rim!
      for (let bx = cx - 28; bx <= cx + 28; bx += 7) {
        pb.rect(bx, 92, 2, 2, '#fffbe0');
        pb.rect(bx, 106, 2, 2, '#fffbe0');
      }
      // Sculptural Fan of 3 Playing Cards rising above the Marquee!
      // Left Heart Card
      pb.rect(cx - 18, 76, 11, 16, '#ffffff');
      pb.rect(cx - 15, 81, 5, 4, '#e63946'); pb.rect(cx - 14, 85, 3, 2, '#e63946');
      // Center Ace of Spades Card (tallest)
      pb.rect(cx - 6, 72, 13, 20, '#ffffff');
      pb.set(cx, 77, '#0f172a'); pb.rect(cx - 2, 78, 5, 3, '#0f172a');
      pb.rect(cx - 3, 81, 7, 3, '#0f172a'); pb.rect(cx, 84, 1, 4, '#0f172a'); pb.rect(cx - 2, 87, 5, 1, '#0f172a');
      // Right Diamond Card
      pb.rect(cx + 8, 76, 11, 16, '#ffffff');
      pb.set(cx + 13, 80, '#e63946'); pb.rect(cx + 12, 81, 3, 2, '#e63946');
      pb.rect(cx + 11, 83, 5, 2, '#e63946'); pb.rect(cx + 12, 85, 3, 2, '#e63946'); pb.set(cx + 13, 87, '#e63946');

      // Marble Steps with Plush Red Carpet Runner + Double Velvet Doors!
      paintFlagstoneStoop(pb, cx, groundY, 26, 7, winter);
      pb.rect(cx - 9, groundY - 2, 19, 8, '#c92a3e');
      pb.rect(cx - 10, groundY - 2, 1, 8, '#ffd866');
      pb.rect(cx + 10, groundY - 2, 1, 8, '#ffd866');
      paintArchedDoor(pb, cx, groundY - 42, groundY - 1, 14, {
        doubleDoor: true, trimCol: '#ffd866', trimHi: '#fff5bd', trimSh: '#c49627',
        doorHi: '#a82a3e', doorMid: '#7d1929', doorSh: '#520d19', peepWindow: false
      }, winter);

      if (isWin) {
        pb.rect(cx - 30, 90, 61, 3, '#f0f8ff');
      }
      pb.outline('#330f18');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        glowPoints: [
          { x: 43, y: wallTop + 30, r: 28, color: '255, 210, 128' },
          { x: 147, y: wallTop + 30, r: 28, color: '255, 210, 128' },
          { x: cx, y: 100, r: 36, color: '255, 228, 148', strength: 0.9 },
          { x: cx, y: 48, r: 20, color: '255, 212, 132' }
        ]
      };
    }

    if (kind === 'chess_club') {
      // `chess_club` — Twin Castle-Rook Turrets & Domed Classical Chess Pavilion (~192×174)
      const w = 192, h = 174;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 96, groundY = 162;
      drawShadow(ctx, cx, groundY + 2, 82, 13, 0.24);
      const pb = new PixelBuf(w, h);
      const isWin = normalizeSeason(winter) === 'winter';

      // Central Slate-Blue Observatory Dome rising between the twin Castle-Rook turrets!
      const domeTop = 26, domeBot = 76;
      paintScallopedShingles(pb, domeTop, domeBot, (y) => {
        const f = (y - domeTop) / (domeBot - domeTop);
        const half = Math.round(Math.sin(Math.pow(f, 0.7) * Math.PI * 0.5) * 44 + 6);
        return { xL: cx - half, xR: cx + half };
      }, SHINGLE_PALS.slate, { seed: 225, winter, cx, bargeCol: '#f8fafc', bargeHi: '#ffffff', bargeSh: '#cbd5e1', bargeW: 2 });

      // Sculpted Golden King Chess Crown Finial atop the Dome!
      pb.rect(cx - 5, 22, 11, 5, '#ffd866');
      pb.rect(cx - 4, 15, 9, 7, '#f5c73d');
      pb.rect(cx - 6, 13, 13, 3, '#ffe88a');
      pb.rect(cx - 1, 7, 3, 6, '#ffd866');
      pb.rect(cx - 3, 9, 7, 2, '#fff5b8');

      // Central Classical Pavilion Body (x 46..146, y 74..groundY)
      paintPlasterWall(pb, 46, 146, 74, groundY - 10, { hi: '#ffffff', mid: '#f3f1eb', sh: '#d6d2c7', eave: '#e3dfd5' }, 6, 221);
      paintFieldstone(pb, 46, 146, groundY - 11, groundY, 222, false);

      // Carved Black-and-White Chessboard Frieze running across the upper facade!
      for (let fx = 48; fx < 144; fx += 6) {
        const idx = (fx - 48) / 6;
        pb.rect(fx, 76, 6, 5, (idx & 1) ? '#1e293b' : '#f8fafc');
        pb.rect(fx, 81, 6, 5, (idx & 1) ? '#f8fafc' : '#1e293b');
      }
      pb.rect(46, 75, 100, 1, '#334155');
      pb.rect(46, 86, 100, 2, '#334155');

      // Twin Crenellated Castle-Rook (车/城堡) Stone Turrets flanking Left & Right!
      for (const tx of [34, w - 34]) {
        const tL = tx - 18, tR = tx + 18, tTop = 48;
        // Rook Tower Shaft (ivory limestone)
        paintPlasterWall(pb, tL, tR, tTop + 14, groundY - 10, { hi: '#f8fafc', mid: '#e2e8f0', sh: '#cbd5e1', eave: '#cbd5e1' }, 5, 223);
        paintFieldstone(pb, tL, tR, groundY - 11, groundY, 224, false);
        // Projecting Crenellated Rook Crown Battlements (3 crisp merlons!)
        pb.rect(tL - 3, tTop + 8, 43, 7, '#cbd5e1');
        pb.rect(tL - 3, tTop + 8, 43, 2, '#ffffff');
        for (const mx of [tL - 3, tx - 5, tR - 6]) {
          pb.rect(mx, tTop, 11, 9, '#f8fafc');
          pb.rect(mx, tTop, 11, 2, isWin ? '#e0f2fe' : '#ffffff');
          pb.rect(mx + 9, tTop, 2, 9, '#94a3b8');
        }
        // Tall Arched Turret Study Windows (upper & lower)
        paintCottageWindow(pb, tx, 74, 7, 18, { shape: 'arch', frameCol: '#1e293b', frameHi: '#94a3b8' }, winter);
        paintCottageWindow(pb, tx, 112, 8, 22, { shape: 'arch', frameCol: '#1e293b', frameHi: '#94a3b8', flowerbox: true, bloomCols: ['#7dd3fc', '#ffffff', '#fde047'] }, winter);
      }

      // Checkered Black-and-White Marble Terrace Steps!
      paintFlagstoneStoop(pb, cx, groundY, 28, 7, winter);
      for (let sy = groundY - 4; sy <= groundY + 3; sy += 4) {
        for (let sx = cx - 20; sx <= cx + 16; sx += 5) {
          const isDark = (((sx - (cx - 20)) / 5) + ((sy - (groundY - 4)) > 0 ? 1 : 0)) & 1;
          pb.rect(sx, sy, 5, 4, isDark ? '#1e293b' : '#f8fafc');
        }
      }

      // Grand Walnut Double Doors + Flanking Arched Study Windows
      paintArchedDoor(pb, cx, groundY - 44, groundY - 1, 15, {
        doubleDoor: true, trimCol: '#f8fafc', trimHi: '#ffffff', trimSh: '#94a3b8',
        doorHi: '#6b4c38', doorMid: '#4f3626', doorSh: '#332116', peepWindow: true
      }, winter);
      paintCottageWindow(pb, 68, 102, 7, 22, { shape: 'arch', frameCol: '#33261d', frameHi: '#94a3b8' }, winter);
      paintCottageWindow(pb, 124, 102, 7, 22, { shape: 'arch', frameCol: '#33261d', frameHi: '#94a3b8' }, winter);

      pb.outline('#1c2a3a');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        glowPoints: [
          { x: 34, y: 122, r: 24, color: '255, 236, 178' },
          { x: w - 34, y: 122, r: 24, color: '255, 236, 178' },
          { x: 68, y: 112, r: 22, color: '255, 236, 178' },
          { x: 124, y: 112, r: 22, color: '255, 236, 178' },
          { x: cx, y: 46, r: 26, color: '186, 230, 255' }
        ]
      };
    }

    if (kind === 'stadium') {
      // `stadium` — 小马谷综合体育场 (~256×182 Grand Multi-Sport Arena!)
      const w = 256, h = 182;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 128, groundY = 168;
      drawShadow(ctx, cx, groundY + 2, 112, 16, 0.25);
      const pb = new PixelBuf(w, h);
      const isWin = normalizeSeason(winter) === 'winter';

      for (const tx of [36, w - 36]) {
        pb.rect(tx - 2, 18, 5, 72, '#94a3b8');
        pb.rect(tx - 1, 18, 2, 72, '#cbd5e1');
        pb.rect(tx - 9, 10, 19, 10, '#334155');
        pb.rect(tx - 8, 11, 17, 8, '#475569');
        for (let lx = tx - 6; lx <= tx + 6; lx += 4) {
          pb.rect(lx, 12, 3, 3, '#fff9c4');
          pb.rect(lx, 16, 3, 2, '#fef08a');
        }
      }

      const wallL = 20, wallR = 236, wallTop = 84;
      paintPlasterWall(pb, wallL, wallR, wallTop, groundY - 12, { hi: '#fffdf7', mid: '#f3ede0', sh: '#d6ccb8', eave: '#e5dcc8' }, 6, 231);
      paintFieldstone(pb, wallL, wallR, groundY - 13, groundY, 232, false);

      for (const px of [20, 56, 94, 158, 196, 232]) {
        pb.rect(px, wallTop, 5, groundY - wallTop - 10, '#e2d8c5');
        pb.rect(px, wallTop, 2, groundY - wallTop - 10, '#fffdf7');
        pb.rect(px + 4, wallTop, 1, groundY - wallTop - 10, '#b8ab96');
        pb.rect(px - 1, wallTop, 7, 4, '#fffdf7');
      }

      for (const ax of [39, 77, 179, 217]) {
        for (let y = wallTop + 18; y <= groundY - 12; y++) {
          const dy = y - (wallTop + 28);
          const half = dy < 0 ? Math.round(Math.sqrt(Math.max(0, 100 - dy * dy)) * 1.15) : 11;
          for (let x = ax - half; x <= ax + half; x++) {
            pb.set(x, y, y > groundY - 24 ? '#4a5568' : '#2d3748');
          }
        }
        pb.rect(ax - 12, wallTop + 28, 2, groundY - wallTop - 40, '#fff8eb');
        pb.rect(ax + 11, wallTop + 28, 2, groundY - wallTop - 40, '#c9bda8');
        const bCol = ax < 60 ? '#ef4444' : (ax < 100 ? '#f59e0b' : (ax < 190 ? '#10b981' : '#3b82f6'));
        pb.rect(ax - 5, wallTop + 26, 11, 18, bCol);
        pb.fillPoly([[ax - 5, wallTop + 44], [ax + 5, wallTop + 44], [ax, wallTop + 50]], bCol);
        pb.rect(ax - 1, wallTop + 31, 3, 8, '#fff7cc');
      }

      paintFlagstoneStoop(pb, cx, groundY, 34, 7, winter);
      paintArchedDoor(pb, cx, groundY - 46, groundY - 1, 20, {
        doubleDoor: true, trimCol: '#ffd866', trimHi: '#fff5c2', trimSh: '#c29224',
        doorHi: '#3b82f6', doorMid: '#2563eb', doorSh: '#1d4ed8', peepWindow: false
      }, winter);
      paintAwning(pb, cx - 28, cx + 28, wallTop + 24, 10, '#e63946', '#fff8e1', winter);

      const roofTop = 34, roofBot = wallTop + 5;
      paintScallopedShingles(pb, roofTop, roofBot, (y) => {
        const f = (y - roofTop) / (roofBot - roofTop);
        const half = Math.round(52 + Math.sin(f * Math.PI * 0.52) * 62 + f * 6);
        return { xL: cx - half, xR: cx + half };
      }, SHINGLE_PALS.slate, { seed: 235, winter, cx, bargeCol: '#fffdf7', bargeHi: '#ffffff', bargeSh: '#cbd5e1', bargeW: 3 });

      for (const rxOff of [-58, -30, 30, 58]) {
        pb.line(cx + Math.round(rxOff * 0.65), roofTop + 4, cx + rxOff, roofBot, isWin ? '#ffffff' : '#e2e8f0', 2);
      }

      pb.rect(cx - 34, 42, 69, 28, '#1e293b');
      pb.rect(cx - 32, 44, 65, 24, '#0f172a');
      pb.rect(cx - 34, 42, 69, 2, '#ffd866');
      pb.rect(cx - 34, 68, 69, 2, '#ffd866');
      pb.ellipse(cx - 18, 56, 6, 6, '#f97316');
      pb.line(cx - 24, 56, cx - 12, 56, '#7c2d12', 1);
      pb.line(cx - 18, 50, cx - 18, 62, '#7c2d12', 1);
      pb.ellipse(cx, 56, 7, 7, '#f8fafc');
      pb.ellipse(cx, 56, 2.5, 2.5, '#1e293b');
      pb.set(cx - 4, 52, '#1e293b'); pb.set(cx + 4, 52, '#1e293b');
      pb.set(cx - 4, 60, '#1e293b'); pb.set(cx + 4, 60, '#1e293b');
      pb.ellipse(cx + 18, 56, 6, 6, '#a3e635');
      pb.line(cx + 14, 52, cx + 22, 60, '#f7fee7', 1);

      const flagSpecs = [
        [cx - 64, 38, '#ef4444'],
        [cx - 36, 30, '#facc15'],
        [cx + 36, 30, '#38bdf8'],
        [cx + 64, 38, '#4ade80']
      ];
      for (const [fx, fy, fcol] of flagSpecs) {
        pb.rect(fx, fy - 14, 2, 16, '#fff8e1');
        pb.fillPoly([[fx + 2, fy - 14], [fx + 14, fy - 10], [fx + 2, fy - 6]], fcol);
      }

      pb.outline('#172536');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        glowPoints: [
          { x: 36, y: 15, r: 44, color: '255, 248, 200', strength: 0.95 },
          { x: w - 36, y: 15, r: 44, color: '255, 248, 200', strength: 0.95 },
          { x: cx, y: 56, r: 34, color: '148, 226, 255', strength: 0.85 },
          { x: cx, y: groundY - 24, r: 30, color: '255, 220, 150', strength: 0.8 }
        ]
      };
    }

    // `bowling_alley` — Retro 1950s Googie Slanted-Roof Bowling Hall + Giant Bowling Pin Tower (~196×164)
    const w = 196, h = 164;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 98, groundY = 152;
    drawShadow(ctx, cx, groundY + 2, 84, 13, 0.24);
    const pb = new PixelBuf(w, h);
    const isWin = normalizeSeason(winter) === 'winter';

    // Retro Googie Slanted Wing Roof (sloping high on right -> lower on left, turquoise & chrome!)
    for (let x = 14; x <= 182; x++) {
      const t = (x - 14) / 168;
      const topY = Math.round(74 - t * 22); // iconic mid-century sweeping upslant!
      const botY = Math.round(86 - t * 14);
      for (let y = topY; y <= botY; y++) {
        let col = '#2ec4b6';
        if (y <= topY + 2) col = isWin ? '#f0f8ff' : '#a8f9ff';
        else if (y >= botY - 2) col = '#157a73';
        else if (((x >> 2) & 1) === 0) col = '#38d9cb';
        pb.set(x, y, col);
      }
      // Sleek chrome fascia edge under roof
      pb.rect(x, botY + 1, 1, 3, '#e2e8f0');
      pb.set(x, botY + 4, '#64748b');
    }

    // Main Retro Bowling Hall Facade (clean pastel-mint & cream mid-century wall, x 24..172, y 84..groundY)
    paintPlasterWall(pb, 24, 172, 84, groundY - 10, { hi: '#ffffff', mid: '#f0fdfa', sh: '#ccfbf1', eave: '#99f6e4' }, 6, 191);
    // Retro Checkered Turquoise & White Tile Plinth!
    for (let ty = groundY - 12; ty < groundY; ty += 4) {
      for (let tx = 24; tx < 172; tx += 6) {
        const dark = (((tx - 24) / 6) + ((ty - (groundY - 12)) / 4)) & 1;
        pb.rect(tx, ty, 6, 4, dark ? '#14b8a6' : '#f8fafc');
      }
    }
    // Coral-Pink Retro Mid-Century Horizontal Racing Stripes!
    pb.rect(24, 94, 148, 4, '#ff5964');
    pb.rect(24, 98, 148, 2, '#ffd166');

    // Wide Panoramic Retro Storefront Glass Windows (left & right of entrance)
    for (const [wx0, wx1] of [[32, 74], [122, 164]]) {
      pb.rect(wx0 - 2, 106, wx1 - wx0 + 4, 30, '#cbd5e1'); // chrome frame
      pb.rect(wx0, 108, wx1 - wx0, 26, '#1e3a5f');         // glowing bowling hall interior
      pb.rect(wx0 + 2, 110, wx1 - wx0 - 4, 22, '#2b5280');
      // Subtle diagonal glass reflections + glowing neon lane chevrons inside!
      pb.line(wx0 + 4, 112, wx0 + 12, 128, '#93c5fd', 2);
      pb.rect(wx0 + 14, 118, 12, 3, '#67e8f9');
      pb.rect(wx0 + 18, 124, 8, 2, '#f472b6');
    }

    // Chrome-Framed Retro Double Glass Entrance Doors + Neon Canopy!
    paintFlagstoneStoop(pb, cx, groundY, 24, 6, winter);
    pb.rect(cx - 22, 100, 45, 8, '#ff5964');
    pb.rect(cx - 22, 106, 45, 2, '#fff5b8');
    paintArchedDoor(pb, cx, groundY - 40, groundY - 1, 14, {
      doubleDoor: true, trimCol: '#e2e8f0', trimHi: '#ffffff', trimSh: '#94a3b8',
      doorHi: '#2ec4b6', doorMid: '#1f9d92', doorSh: '#146b64', peepWindow: true
    }, winter);

    // ICONIC GIANT 3D BOWLING PIN & ROLLING CRIMSON BALL ROOFTOP SIGN TOWER (Right-Center)!
    // Vertical retro turquoise pylon behind the pin
    pb.rect(134, 40, 22, 46, '#0f766e');
    pb.rect(136, 42, 18, 42, '#14b8a6');
    pb.rect(134, 40, 22, 2, '#ffd166');
    // Giant Sculptural White Bowling Pin towering up to y=12!
    const pinX = 145;
    pb.ellipse(pinX, 58, 11, 18, '#f8fafc');    // wide lower belly
    pb.ellipse(pinX - 2, 56, 7, 13, '#ffffff'); // glossy highlight
    pb.rect(pinX - 5, 24, 11, 20, '#f8fafc');   // neck
    pb.ellipse(pinX, 20, 7, 7, '#ffffff');      // pin head
    // Twin Classic Red Neck Stripes!
    pb.rect(pinX - 6, 30, 13, 3, '#e63946');
    pb.rect(pinX - 6, 35, 13, 3, '#e63946');
    // Giant Glossy Crimson Bowling Ball rolling beside the pin on the roof!
    const ballX = 122, ballY = 64;
    pb.ellipse(ballX, ballY, 12, 12, '#dc2626');
    pb.ellipse(ballX - 3, ballY - 3, 6, 5, '#f87171');
    pb.set(ballX - 5, ballY - 5, '#ffffff');
    // 3 classic finger holes
    pb.ellipse(ballX + 3, ballY - 2, 1.5, 1.5, '#450a0a');
    pb.ellipse(ballX + 6, ballY + 1, 1.5, 1.5, '#450a0a');
    pb.ellipse(ballX + 2, ballY + 3, 1.5, 1.5, '#450a0a');

    // Retro Neon Starburst Accent on the Left Roof Edge!
    drawSparkle(pb, 36, 62, '#ffd166', true);
    drawSparkle(pb, 56, 54, '#67e8f9', false);

    pb.outline('#143338');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: 53, y: 120, r: 28, color: '103, 232, 249' },
        { x: 143, y: 120, r: 28, color: '103, 232, 249' },
        { x: pinX, y: 40, r: 34, color: '255, 112, 148', strength: 0.9 },
        { x: cx, y: 104, r: 28, color: '255, 224, 130' }
      ]
    };
  }

  // =========================================================================
  // CMC TREEHOUSE CLUBHOUSE (~184×196 — Sweet Apple Acres Orchard Treehouse!)
  // =========================================================================
  function buildCMCClubhouse(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 184, h = 196;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 92, groundY = 184;
    drawShadow(ctx, cx, groundY + 2, 74, 15, 0.24);

    const appleTreePal = spring
      ? { hi: '#c2f774', hi2: '#94e359', mid: '#5fc246', sh: '#3d9436', deep: '#256128', wMid: '#518c6d', wSh: '#356954', wDeep: '#1f4539' }
      : (autumn
        ? { hi: '#ffe066', hi2: '#f09d32', mid: '#d65b26', sh: '#a6371e', deep: '#6e2015', wMid: '#518c6d', wSh: '#356954', wDeep: '#1f4539' }
        : { hi: '#a3eb63', hi2: '#7ad44e', mid: '#4ea83e', sh: '#347d2f', deep: '#205425', wMid: '#518c6d', wSh: '#356954', wDeep: '#1f4539' });
    const treeOutline = winter ? '#2b4a5e' : (autumn ? '#4a1b14' : '#183d20');

    // LAYER 1: Huge Lush Apple-Dotted / Blossoming Orchard Tree Canopy wrapping behind the clubhouse!
    const treeBg = new PixelBuf(w, h);
    fillPainterlyCanopy(treeBg, [
      { x: cx - 54, y: 86, rx: 32, ry: 26, z: 0, lobes: 7 },
      { x: cx + 56, y: 84, rx: 34, ry: 26, z: 0, lobes: 7 },
      { x: cx - 44, y: 50, rx: 36, ry: 28, z: 1, lobes: 7 },
      { x: cx + 44, y: 50, rx: 36, ry: 28, z: 1, lobes: 7 },
      { x: cx - 18, y: 30, rx: 34, ry: 24, z: 2, lobes: 7 },
      { x: cx + 22, y: 32, rx: 34, ry: 24, z: 2, lobes: 7 },
      { x: cx,      y: 26, rx: 36, ry: 22, z: 3, lobes: 8 }
    ], appleTreePal, 188, season, { x0: 4, x1: w - 4, y0: 2, y1: 128 });
    // Spring pink-and-white apple blossoms OR Summer/Autumn glossy red apples tucked in canopy!
    if (spring) {
      for (const [ax, ay] of [
        [24, 82], [38, 46], [58, 28], [134, 42], [154, 78], [118, 24], [146, 56], [28, 62], [86, 20], [104, 28]
      ]) {
        treeBg.rect(ax - 1, ay, 3, 2, '#ffc4e1');
        treeBg.set(ax, ay - 1, '#ffffff');
        treeBg.set(ax, ay + 1, '#ff8cc8');
      }
    } else if (!winter) {
      for (const [ax, ay] of [
        [24, 82], [38, 46], [58, 28], [134, 42], [154, 78], [118, 24], [146, 56], [28, 62]
      ]) {
        treeBg.ellipse(ax, ay, 3, 2.8, autumn ? '#bf1d2e' : '#d92638');
        treeBg.set(ax - 1, ay - 1, '#ff9aa4');
        treeBg.set(ax, ay - 3, autumn ? '#a6621c' : '#4fa842');
      }
    }
    treeBg.outline(treeOutline);

    // LAYER 2: Massive Leaning Gnarled Orchard Tree Trunk + Spreading Boughs + Crooked Treehouse!
    const pb = new PixelBuf(w, h);

    // Thick leaning gnarled apple-tree trunk + concave flaring orchard roots!
    pb.bezierBranch(cx - 2, 108, cx - 8, 146, cx - 2, 182, 16, 20, oakBarkShade);
    pb.bezierBranch(cx - 12, 164, cx - 20, 182, cx - 44, 185, 10, 4.5, oakBarkShade);
    pb.bezierBranch(cx + 10, 164, cx + 20, 182, cx + 46, 185, 10, 4.5, oakBarkShade);
    // Sprawling supporting orchard boughs CRADLING the wooden deck & reaching out wide!
    pb.bezierBranch(cx - 8, 128, cx - 34, 118, cx - 64, 100, 11, 5, oakBarkShade);
    pb.bezierBranch(cx + 8, 126, cx + 38, 116, cx + 70, 96,  11, 5, oakBarkShade);
    pb.bezierBranch(cx - 16, 112, cx - 42, 86, cx - 60, 62,  8, 3.5, oakBarkShade);
    pb.bezierBranch(cx + 16, 112, cx + 44, 84, cx + 64, 62,  8, 3.5, oakBarkShade);

    // Tire swing is animated via a dedicated 8-frame breeze pendulum animPatch below!

    // Rustic Uneven Treehouse Deck Platform + Tiny Crooked Right Porch Balcony!
    pb.fillPoly([[32, 114], [150, 112], [150, 119], [32, 120]], (x, y) => {
      if (y <= 114) return '#cf9b63';
      return (x % 9 === 0) ? '#6b4020' : '#966136';
    });
    // Angled wooden support struts under platform
    pb.line(cx - 14, 134, 48, 119, '#7a4b28', 3);
    pb.line(cx + 14, 134, 132, 118, '#7a4b28', 3);

    // Crooked Hand-Built Wooden/Rope Ladder hanging down the Left Trunk!
    pb.line(42, 118, 34, 184, '#d4a66a', 3);
    pb.line(58, 118, 52, 184, '#d4a66a', 3);
    for (let i = 0; i < 8; i++) {
      const f = i / 7;
      const lx = Math.round(42 - f * 7);
      const ly = Math.round(124 + f * 55);
      pb.rect(lx, ly, 18, 2, '#e8bc82');
      pb.rect(lx, ly + 2, 18, 1, '#8c5d32');
    }

    // DELIBERATELY CROOKED PATCHWORK-PLANK WOODEN CABIN! (slight charming outward flare!)
    pb.fillPoly([[40, 62], [128, 60], [124, 113], [44, 115]], (x, y) => {
      // Mismatched uneven horizontal patchwork boards!
      const band = Math.floor((y - 60) / 9);
      const isSeam = (y - 60) % 9 === 0 || ((x + band * 17) % 34 === 0);
      if (isSeam) return '#6b3e1d';
      const tones = ['#cf965b', '#b87d44', '#dea96f', '#c2884e', '#ad723b', '#d49d62'];
      return tones[band % tones.length];
    });
    // Diagonal scrap-lumber patchwork board nailed on lower right wall + nail dots!
    pb.fillPoly([[100, 96], [123, 93], [124, 102], [101, 105]], '#e3b278');
    for (const [nx, ny] of [[46, 67], [47, 85], [48, 103], [122, 66], [120, 84], [103, 99], [120, 97]]) {
      pb.set(nx, ny, '#3d2414');
    }

    // Tiny Crooked Right-Side Wooden Porch Balcony & Wonky Railings!
    pb.line(126, 98, 148, 96, '#c78f56', 2);
    pb.line(146, 95, 148, 113, '#8f5a30', 3);
    pb.line(136, 97, 137, 113, '#a66e3d', 2);

    // Crooked Plank Cabin Door + Glowing Round Porthole Window!
    pb.fillPoly([[54, 76], [76, 75], [75, 114], [55, 114]], (x, y) => {
      if (x <= 56 || x >= 74 || y <= 77) return '#63381a';
      return (x % 5 === 0) ? '#734424' : '#965d32';
    });
    pb.rect(70, 95, 2, 3, '#ffe066'); // brass doorknob
    // Glowing Round Wooden Porthole Window on right wall
    pb.ellipse(102, 85, 11, 11, '#5e361a');
    pb.ellipse(102, 85, 9, 9, '#9c6236');
    pb.ellipse(102, 85, 7, 7, '#fff5bd');
    pb.rect(102, 78, 1, 14, '#6b3e1d');
    pb.rect(95, 85, 14, 1, '#6b3e1d');

    // WONKY CROOKED PATCHED SHINGLE GABLE ROOF! (asymmetric leaning fairytale peak!)
    pb.fillPoly([[82, 28], [136, 62], [32, 65]], (x, y) => {
      if (winter && y < 56) return y < 44 ? '#ffffff' : '#dceef9';
      const row = Math.floor(y / 5);
      const sh = ((x >> 2) + row) % 3;
      if (y % 5 === 0) return '#59331a';
      return sh === 0 ? '#a8673b' : (sh === 1 ? '#8c512b' : '#b87646');
    });
    // Crooked ridge cap & gable fascia boards
    pb.line(82, 28, 32, 65, '#6b3d1d', 3);
    pb.line(82, 28, 136, 62, '#6b3d1d', 3);

    // ICONIC HAND-PAINTED CMC CRIMSON & GOLD SHIELD CREST SIGN over the Door!
    for (let sy = 50; sy <= 70; sy++) {
      const hw = sy < 61 ? 9 : Math.max(1, Math.round((70 - sy) * 1.05));
      for (let sx = -hw; sx <= hw; sx++) {
        const edge = Math.abs(sx) >= hw - 1 || sy <= 51;
        pb.set(66 + sx, sy, edge ? '#ffd84d' : '#d92b48');
      }
    }
    // Tiny golden cutie-mark shield star/horse emblem in center
    pb.rect(64, 56, 5, 5, '#ffe885');
    pb.set(66, 55, '#ffffff');
    pb.set(66, 62, '#ffe885');

    // LAYER 3: Foreground Overhanging Leafy Apple-Tree Bough Tufts framing Roof Corners!
    const fgCanopy = new PixelBuf(w, h);
    fillPainterlyCanopy(fgCanopy, [
      { x: 34,  y: 52, rx: 20, ry: 15, z: 1, lobes: 5 },
      { x: 138, y: 54, rx: 22, ry: 16, z: 1, lobes: 5 },
      { x: 158, y: 92, rx: 16, ry: 12, z: 1, lobes: 5 }
    ], appleTreePal, 211, season, { x0: 6, x1: w - 6, y0: 28, y1: 112 });
    if (spring) {
      fgCanopy.rect(31, 53, 3, 2, '#ffc4e1'); fgCanopy.set(32, 52, '#ffffff');
      fgCanopy.rect(141, 55, 3, 2, '#ffc4e1'); fgCanopy.set(142, 54, '#ffffff');
      pb.dustPetals(28, 64, 431, 11);
    } else if (!winter) {
      fgCanopy.ellipse(32, 54, 3, 2.8, '#e63946'); fgCanopy.set(31, 53, '#ff9aa4');
      fgCanopy.ellipse(142, 56, 3, 2.8, '#e63946'); fgCanopy.set(141, 55, '#ff9aa4');
      if (autumn) {
        pb.dustAutumnLeaves(28, 64, 433, 10);
        drawPumpkin(pb, 68, groundY - 4, 5);
      }
    }

    pb.outline('#382010');
    fgCanopy.outline(treeOutline);
    ctx.drawImage(treeBg.toCanvas(), 0, 0);
    ctx.drawImage(pb.toCanvas(), 0, 0);
    ctx.drawImage(fgCanopy.toCanvas(), 0, 0);

    // Smooth 8-frame orchard breeze pendulum animPatch for the hanging rubber tire swing!
    const swingFrames = [];
    const swX = cx + 44, swY = 102, swW = 30, swH = 60;
    const pivX = (cx + 58) - swX; // 14
    const pivY = 1;               // anchored cleanly under right orchard bough (y = 103)
    const swingDx = [0, 2, 3, 2, 0, -2, -3, -2];
    for (let f = 0; f < 8; f++) {
      const dx = swingDx[f];
      const liftY = Math.abs(dx) >= 3 ? -1 : 0;
      const tcx = pivX + 1 + dx;
      const tcy = 44 + liftY;
      const spb = new PixelBuf(swW, swH);
      // Braided hemp rope gently swinging from bough pivot to top of tire!
      spb.line(pivX, pivY, tcx, tcy - 10, '#c79f62', 2);
      spb.line(pivX, pivY + 1, tcx, tcy - 11, '#ebd096', 1);
      // Rope knot tied around top tire tread
      spb.rect(tcx - 1, tcy - 12, 3, 3, '#b88e50');
      spb.set(tcx, tcy - 12, '#f0d8a1');
      // 3D-shaded sculpted rubber tire with hollow transparent center opening!
      spb.ellipse(tcx, tcy, 8, 11, '#2a2d36');
      spb.ellipse(tcx - 1, tcy - 1, 6.5, 9, '#444957');
      spb.ellipse(tcx - 2, tcy - 3, 3.5, 5, '#596073');
      // Tire tread notches along outer sidewall
      for (let ty = tcy - 7; ty <= tcy + 7; ty += 4) {
        spb.set(tcx + 6, ty, '#1d1f26');
        spb.set(tcx - 6, ty, '#363a47');
      }
      // Hollow center donut hole (cleared so orchard turf shows cleanly through!)
      for (let y = tcy - 6; y <= tcy + 6; y++) {
        for (let x = tcx - 4; x <= tcx + 4; x++) {
          const ux = (x - tcx) / 3.4, uy = (y - tcy) / 5.4;
          if (ux * ux + uy * uy <= 1.0) spb.set(x, y, null);
        }
      }
      if (winter) {
        spb.rect(tcx - 4, tcy - 11, 8, 2, '#f2f9ff');
        spb.rect(tcx - 3, tcy - 12, 6, 1, '#ffffff');
      }
      spb.outline('#181a21');
      swingFrames.push(spb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches: [{ x: swX, y: swY, frames: swingFrames, fps: 6, desync: true }],
      glowPoints: [{ x: 102, y: 85, r: 26 }]
    };
  }

  function buildZecoraHut(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 176, h = 196;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 88, groundY = 182;
    drawShadow(ctx, cx, groundY + 2, 74, 16, 0.30);

    // Mystical Everfree Twilight Foliage Palette across all 4 seasons!
    const zPal = spring
      ? { hi: '#6de0b4', hi2: '#46ba96', mid: '#2c8a75', sh: '#1d5e57', deep: '#113a3d', wMid: '#43757d', wSh: '#29505c', wDeep: '#18333f' }
      : (autumn
        ? { hi: '#de8a4e', hi2: '#b85f3b', mid: '#873d3d', sh: '#5c2734', deep: '#381727', wMid: '#43757d', wSh: '#29505c', wDeep: '#18333f' }
        : { hi: '#54ba9c', hi2: '#399681', mid: '#256e65', sh: '#184b4c', deep: '#0f2f36', wMid: '#43757d', wSh: '#29505c', wDeep: '#18333f' });
    const zBackPal = spring
      ? { hi: '#3fa386', hi2: '#2d7d6b', mid: '#1f5c54', sh: '#153f3e', deep: '#0c282b', wMid: '#335c66', wSh: '#203f4a', wDeep: '#122732' }
      : (autumn
        ? { hi: '#a65438', hi2: '#823b38', mid: '#612830', sh: '#421b27', deep: '#29101c', wMid: '#335c66', wSh: '#203f4a', wDeep: '#122732' }
        : { hi: '#328272', hi2: '#24665d', mid: '#194d4c', sh: '#11363a', deep: '#0a2229', wMid: '#335c66', wSh: '#203f4a', wDeep: '#122732' });
    const zOutline = winter ? '#223b4d' : (autumn ? '#33121c' : '#0f262b');

    // Custom gnarled twilight-indigo Everfree baobab bark shader!
    const everfreeBarkShade = (x, y, t, side) => {
      const ridge = Math.sin(x * 0.45 + y * 0.24 + Math.sin(y * 0.14) * 1.1);
      if (side > 0.46) return ridge > -0.1 ? '#705f85' : '#5d4d70';
      if (side > 0.06) return ridge > 0.30 ? '#5c4d70' : '#4a3c5c';
      if (side > -0.36) return ridge < -0.35 ? '#312640' : '#3d304f';
      return ridge < 0.15 ? '#221a2e' : '#2e243d';
    };

    // LAYER 1: Deep Back Everfree Baobab Canopy (creates rich 3D crown volume behind boughs!)
    const backCanopy = new PixelBuf(w, h);
    fillPainterlyCanopy(backCanopy, [
      { x: cx - 50, y: 66, rx: 32, ry: 22, z: 0, lobes: 7 },
      { x: cx + 50, y: 68, rx: 32, ry: 22, z: 0, lobes: 7 },
      { x: cx - 34, y: 42, rx: 34, ry: 24, z: 1, lobes: 7 },
      { x: cx + 36, y: 44, rx: 34, ry: 24, z: 1, lobes: 7 },
      { x: cx,      y: 34, rx: 42, ry: 25, z: 2, lobes: 8 }
    ], zBackPal, 311, season, { x0: 4, x1: w - 4, y0: 4, y1: 98 });
    backCanopy.outline(zOutline);

    // LAYER 2: Gnarled Twilight-Bark Baobab Trunk, Spreading Roots, Tribal Masks & Glowing Cauldron Doorway!
    const pb = new PixelBuf(w, h);

    // Rear curving gnarled baobab roots
    pb.bezierBranch(cx - 28, 152, cx - 42, 174, cx - 64, 180, 10, 4.5, everfreeBarkShade);
    pb.bezierBranch(cx + 28, 152, cx + 44, 174, cx + 66, 180, 10, 4.5, everfreeBarkShade);

    // Massive Gnarled Everfree Baobab Trunk with Flowing Vertical Bark Ridges & Crown Flare! (y: 66..182)
    for (let y = 66; y <= groundY; y++) {
      const f = (y - 66) / (groundY - 66);
      const sway = Math.sin(f * Math.PI * 1.1) * -3;
      const topFlare = f < 0.22 ? Math.pow((0.22 - f) / 0.22, 1.4) * 14 : 0;
      const rootFlare = f > 0.64 ? Math.pow((f - 0.64) / 0.36, 1.6) * 24 : 0;
      const halfL = Math.round(30 + Math.sin(f * Math.PI) * 5 + topFlare + rootFlare);
      const halfR = Math.round(30 + Math.sin(f * Math.PI) * 5 + topFlare * 0.9 + rootFlare * 1.05);
      const cX = cx + sway;
      for (let x = Math.round(cX - halfL); x <= Math.round(cX + halfR); x++) {
        const dx = x - cX;
        if (y > 168 && Math.abs(dx) > 16) {
          const rWave = Math.sin(dx * 0.20 + 0.6) * 4 + Math.cos(dx * 0.11) * 2;
          if (y > 179 + rWave) continue;
        }
        const rel = dx < 0 ? dx / halfL : dx / halfR;
        const flow = dx * 0.32 + Math.sin(y * 0.065) * 2.0;
        const ridge = Math.sin(flow) + Math.sin(flow * 2.0 + y * 0.05) * 0.35;
        let col = '#4a3d5c';
        if (rel < -0.56) col = ridge > -0.15 ? '#705e87' : '#5c4c73';
        else if (rel < -0.18) col = ridge > 0.22 ? '#615178' : '#4f4163';
        else if (rel > 0.56) col = ridge < 0.08 ? '#241c30' : '#312640';
        else if (rel > 0.22) col = ridge < -0.18 ? '#30253f' : '#403352';
        else {
          if (ridge < -0.64) col = '#312640';
          else if (ridge > 0.64) col = '#63537a';
          else col = '#4b3e5e';
        }
        // Deep mystic canopy cast shadow under upper crown
        if (y < 86 && rel > -0.55) col = rel > 0.2 ? '#21192c' : '#352945';
        pb.set(x, y, col);
      }
    }

    // Foreground gnarled buttress roots + thick twisting boughs supporting Zecora's hanging tribal masks!
    pb.bezierBranch(cx - 22, 150, cx - 32, 176, cx - 54, 182, 8.5, 4, everfreeBarkShade);
    pb.bezierBranch(cx + 22, 150, cx + 34, 176, cx + 56, 182, 8.5, 4, everfreeBarkShade);
    // Left & right overhanging boughs holding masks & glowing potion bottles
    pb.bezierBranch(cx - 24, 78, cx - 44, 76, cx - 60, 82, 7.5, 3.5, everfreeBarkShade);
    pb.bezierBranch(cx + 24, 80, cx + 44, 78, cx + 62, 84, 7.5, 3.5, everfreeBarkShade);
    pb.bezierBranch(cx - 12, 74, cx - 28, 52, cx - 44, 38, 8, 3.5, everfreeBarkShade);
    pb.bezierBranch(cx + 12, 74, cx + 30, 52, cx + 46, 40, 8, 3.5, everfreeBarkShade);

    // Carved Mossy Stepping Stones & Luminous Cyan Everfree Night-Mushrooms between Roots!
    paintFlagstoneStoop(pb, cx, groundY + 1, 20, 4, season);
    for (const [mx, my, mc] of [[cx - 38, 176, '#69f0ae'], [cx - 32, 179, '#7df9ff'], [cx + 36, 176, '#c77dff'], [cx + 42, 179, '#69f0ae']]) {
      pb.rect(mx, my, 2, 4, '#d9d0c1');
      pb.ellipse(mx, my - 1, 3.5, 2, mc);
      pb.set(mx - 1, my - 2, '#ffffff');
    }

    // Iconic Glowing Emerald-Turquoise Potion Archway with Carved Tribal Trim & Bubbling Cauldron Silhouette!
    const doorTop = 126, doorHW = 16, archY = doorTop + 14;
    // Carved gnarled driftwood & ivory tribal arch surround
    for (let y = doorTop - 4; y <= groundY; y++) {
      for (let x = cx - doorHW - 4; x <= cx + doorHW + 4; x++) {
        const dx = x - cx, dy = y - archY;
        if (y < archY && Math.hypot(dx / (doorHW + 4), dy / 18) > 1.0) continue;
        const isRim = Math.abs(dx) >= doorHW + 3 || (y < archY && Math.hypot(dx / (doorHW + 4), dy / 18) > 0.88);
        const rune = ((Math.abs(dx) + y) % 6 === 0);
        let col = isRim ? '#241b30' : (rune ? '#d4b88c' : (dx < 0 ? '#785e47' : '#574232'));
        pb.set(x, y, col);
      }
    }
    // Radiant emerald-turquoise interior brew glow + bubbling cauldron silhouette!
    for (let y = doorTop; y <= groundY; y++) {
      for (let x = cx - doorHW; x <= cx + doorHW; x++) {
        const dx = x - cx, dy = y - archY;
        if (y < archY && Math.hypot(dx / doorHW, dy / 14) > 1.0) continue;
        const distC = Math.hypot(dx / doorHW, (y - 160) / 28);
        let col;
        if (y < doorTop + 5 && distC > 0.85) col = '#177559';
        else if (distC < 0.42) col = '#d4ffea';
        else if (distC < 0.72) col = '#69f0ae';
        else if (distC < 0.94) col = '#32c98d';
        else col = '#1b946a';
        pb.set(x, y, col);
      }
    }
    // Dark silhouetted bubbling iron cauldron inside doorway (bubbles & wisps animated via animPatch!)
    pb.ellipse(cx, 174, 8, 6, '#1a292b');
    pb.rect(cx - 7, 168, 15, 2, '#2d4547');
    pb.rect(cx - 5, 167, 11, 1, '#a6ffd4'); // glowing emerald potion rim
    // Hanging braided tribal bead curtain draped across top of doorway arch!
    for (let bx = cx - 12; bx <= cx + 12; bx += 4) {
      const len = 4 + (Math.abs(bx - cx) < 5 ? 2 : 5);
      pb.rect(bx, doorTop + 3, 1, len, '#8c5a32');
      pb.set(bx, doorTop + 3 + len, (bx % 8 === 0) ? '#ffe066' : '#ff7b54');
    }

    // Small High Carved Wooden Medallion Charm on Upper Trunk (cx = 88, y = 92..112)
    pb.ellipse(cx, 102, 8, 10, '#694426');
    pb.ellipse(cx, 102, 6, 8, '#ad7842');
    pb.rect(cx - 4, 98, 9, 1, '#f2e8cf');
    pb.rect(cx - 4, 105, 9, 1, '#f2e8cf');
    pb.ellipse(cx, 102, 2.5, 2.5, '#69f0ae');
    pb.set(cx, 101, '#ffffff');

    // Hanging Left Enchanted Ochre Zebra-Striped Tribal Mask (x: 34..50, y: 84..110)
    pb.rect(42, 79, 1, 7, '#a8895c'); // hanging twine
    pb.fillPoly([[36, 85], [48, 85], [50, 100], [42, 109], [34, 100]], (x, y) => {
      const stripe = ((y - 85) % 4 === 0);
      if (x === 35 || x === 49) return '#593619';
      return stripe ? '#784820' : (x < 42 ? '#e0a653' : '#bd8036');
    });
    pb.rect(38, 87, 9, 2, '#f5ebd4'); // painted tribal brow chevron
    pb.rect(37, 93, 3, 2, '#fff078'); pb.set(38, 93, '#ffffff'); // glowing golden eyes
    pb.rect(45, 93, 3, 2, '#fff078'); pb.set(46, 93, '#ffffff');
    pb.rect(40, 101, 5, 2, '#3d2212'); // carved mask mouth
    for (const bx of [38, 42, 46]) { pb.rect(bx, 109, 1, 4, '#c73e3a'); pb.set(bx, 113, '#69f0ae'); }

    // Hanging Right Horned Terracotta Spirit Mask (x: 126..142, y: 86..112)
    pb.rect(134, 81, 1, 7, '#a8895c');
    // Curved ivory horns crowning right mask
    pb.line(128, 88, 124, 81, '#f0e4cc', 2);
    pb.line(140, 88, 144, 81, '#f0e4cc', 2);
    pb.fillPoly([[128, 87], [140, 87], [142, 102], [134, 111], [126, 102]], (x, y) => {
      if (x === 127 || x === 141) return '#521e1b';
      return x < 134 ? '#cf5b4c' : '#a63e34';
    });
    pb.rect(130, 89, 9, 1, '#fff2d6');
    pb.rect(129, 95, 3, 2, '#7df9ff'); pb.set(130, 95, '#ffffff'); // glowing cyan eyes
    pb.rect(137, 95, 3, 2, '#7df9ff'); pb.set(138, 95, '#ffffff');
    pb.rect(132, 103, 5, 2, '#3d1514');
    for (const bx of [130, 134, 138]) { pb.rect(bx, 111, 1, 4, '#f2c744'); pb.set(bx, 115, '#7df9ff'); }

    // Dangling Glowing Glass Potion Flasks suspended from outer boughs!
    for (const [fx, fy, fc, fhi] of [[28, 92, '#c77dff', '#f0d4ff'], [148, 94, '#54e6b0', '#ccffeb']]) {
      pb.rect(fx, fy - 10, 1, 8, '#a8895c');
      pb.rect(fx - 1, fy - 2, 3, 2, '#9c6e3b');
      pb.ellipse(fx, fy + 3, 3.5, 4, fc);
      pb.set(fx - 1, fy + 1, fhi);
      pb.set(fx - 1, fy + 2, '#ffffff');
    }

    // LAYER 3: Foreground Sculpted Everfree Canopy Clusters + Seasonal Accents!
    const fgCanopy = new PixelBuf(w, h);
    fillPainterlyCanopy(fgCanopy, [
      { x: cx - 44, y: 54, rx: 28, ry: 20, z: 1, lobes: 7 },
      { x: cx + 44, y: 56, rx: 28, ry: 20, z: 1, lobes: 7 },
      { x: cx - 18, y: 34, rx: 32, ry: 22, z: 2, lobes: 7 },
      { x: cx + 22, y: 36, rx: 32, ry: 22, z: 2, lobes: 7 },
      { x: cx,      y: 26, rx: 34, ry: 20, z: 3, lobes: 8 }
    ], zPal, 317, season, { x0: 4, x1: w - 4, y0: 4, y1: 86 });
    if (spring) {
      // Enchanted bioluminescent mint-and-pink Everfree firefly blossoms in canopy!
      for (const [gx, gy] of [[42, 48], [66, 26], [92, 18], [116, 30], [134, 52], [54, 62], [112, 54]]) {
        fgCanopy.rect(gx, gy, 2, 2, '#9efce4');
        fgCanopy.set(gx, gy, '#ffffff');
      }
    } else if (autumn) {
      drawPumpkin(pb, cx - 26, groundY - 4, 5);
      drawPumpkin(pb, cx + 28, groundY - 3, 4);
    } else if (winter) {
      // Soft frost cap atop mask crowns & icicles dangling under boughs!
      pb.rect(36, 84, 12, 2, '#eef8ff');
      pb.rect(128, 86, 12, 2, '#eef8ff');
      for (const [ix, iy] of [[30, 82], [52, 80], [124, 82], [146, 84]]) {
        pb.rect(ix, iy, 1, 4, '#bce8ff');
        pb.set(ix, iy, '#ffffff');
      }
    }

    pb.outline('#1c1429');
    fgCanopy.outline(zOutline);
    ctx.drawImage(backCanopy.toCanvas(), 0, 0);
    ctx.drawImage(pb.toCanvas(), 0, 0);
    ctx.drawImage(fgCanopy.toCanvas(), 0, 0);

    // 6-frame bubbling emerald doorway cauldron + rising luminous wisps animPatch! (cx-12..cx+12, y: 146..176)
    const caulX = cx - 12, caulY = 146, caulW = 25, caulH = 31;
    const caulFrames = [];
    for (let f = 0; f < 6; f++) {
      const cpb = new PixelBuf(caulW, caulH);
      const lcx = 12; // local cx
      // Pulsing glowing emerald brew surface on cauldron rim (local y = 21)
      const rimPulse = (f % 2 === 0);
      cpb.rect(lcx - 5, 21, 11, 1, rimPulse ? '#c9ffe6' : '#78ffbe');
      cpb.rect(lcx - 3, 20, 7, 1, rimPulse ? '#ffffff' : '#a8ffd6');

      // Three staggered bubbling emerald potion bubbles rising & popping!
      const b1Y = 20 - ((f * 3) % 16);
      const b1X = lcx - 3 + Math.round(Math.sin(f * 1.1) * 2);
      if (b1Y > 5) {
        cpb.ellipse(b1X, b1Y, b1Y > 14 ? 2 : 1.5, b1Y > 14 ? 2 : 1.5, '#69f0ae');
        cpb.set(b1X - 1, b1Y - 1, '#ffffff');
      } else {
        // Popping sparkle cross!
        drawSparkle(cpb, b1X, b1Y, '#9efce4', false);
      }

      const b2Stage = (f + 2) % 6;
      const b2Y = 20 - b2Stage * 3;
      const b2X = lcx + 3 + Math.round(Math.cos(b2Stage * 1.2) * 2);
      if (b2Stage < 5) {
        cpb.ellipse(b2X, b2Y, b2Stage < 2 ? 2.2 : 1.5, b2Stage < 2 ? 1.8 : 1.5, '#9efce4');
        cpb.set(b2X, b2Y - 1, '#ffffff');
      } else {
        cpb.set(b2X - 1, b2Y, '#d4ffea'); cpb.set(b2X + 1, b2Y, '#d4ffea');
        cpb.set(b2X, b2Y - 1, '#ffffff');
      }

      const b3Stage = (f + 4) % 6;
      const b3Y = 19 - b3Stage * 2;
      const b3X = lcx + ((b3Stage % 2 === 0) ? -1 : 1);
      cpb.rect(b3X, b3Y, 2, 2, '#baffdf');
      cpb.set(b3X, b3Y, '#ffffff');

      // Rising mystical emerald/cyan potion wisps curving up through doorway glow!
      const wispY = 14 - ((f * 2) % 12);
      const wispX = lcx + Math.round(Math.sin(f * 1.05) * 4);
      cpb.set(wispX, wispY, '#ffffff');
      cpb.set(wispX + 1, wispY + 1, '#8effc8');
      cpb.set(wispX - 1, wispY + 2, '#54e6b0');

      // Subtle warm brew glow bounce on cauldron rim edge
      cpb.set(lcx - 4 + (f % 3) * 3, 22, rimPulse ? '#69f0ae' : '#32c98d');
      caulFrames.push(cpb.toCanvas());
    }

    // 6-frame pulsing magical cyan/gold tribal mask eyes + shimmering potion flasks & medallion!
    const maskX = 24, maskY = 89, maskW = 128, maskH = 18;
    const maskFrames = [];
    for (let f = 0; f < 6; f++) {
      const mpb = new PixelBuf(maskW, maskH);
      const goldBright = (f === 0 || f === 1 || f === 5);
      const cyanBright = (f === 2 || f === 3 || f === 4);

      // Left ochre zebra mask glowing golden eyes (world 37..47, 93..94 -> local x = 13..23, y = 4..5)
      const gMain = goldBright ? '#fff280' : '#f2b830';
      const gCore = goldBright ? '#ffffff' : '#fff5ba';
      mpb.rect(37 - maskX, 93 - maskY, 3, 2, gMain);
      mpb.rect(45 - maskX, 93 - maskY, 3, 2, gMain);
      mpb.set(38 - maskX, 93 - maskY, gCore);
      mpb.set(46 - maskX, 93 - maskY, gCore);
      if (f === 1) {
        mpb.set(38 - maskX, 92 - maskY, '#fff8c2');
        mpb.set(46 - maskX, 92 - maskY, '#fff8c2');
      }

      // Right horned spirit mask glowing cyan eyes (world 129..139, 95..96 -> local x = 105..115, y = 6..7)
      const cMain = cyanBright ? '#9cfaff' : '#3ec7e0';
      const cCore = cyanBright ? '#ffffff' : '#c8f8ff';
      mpb.rect(129 - maskX, 95 - maskY, 3, 2, cMain);
      mpb.rect(137 - maskX, 95 - maskY, 3, 2, cMain);
      mpb.set(130 - maskX, 95 - maskY, cCore);
      mpb.set(138 - maskX, 95 - maskY, cCore);
      if (f === 3) {
        mpb.set(130 - maskX, 94 - maskY, '#c9fbff');
        mpb.set(138 - maskX, 94 - maskY, '#c9fbff');
      }

      // Central trunk medallion emerald gem pulse (world cx=88, 102)
      mpb.ellipse(cx - maskX, 102 - maskY, 2, 2, (f % 3 === 0) ? '#baffdf' : '#54e6b0');
      mpb.set(cx - maskX, 101 - maskY, '#ffffff');

      // Shimmering dangling violet & emerald potion flasks (world 28,95 & 148,97)
      const flL = (f === 0 || f === 3);
      const flR = (f === 1 || f === 4);
      mpb.set(27 - maskX, 93 - maskY, flL ? '#ffffff' : '#f0d4ff');
      mpb.set(29 - maskX, 96 - maskY, flL ? '#f0d4ff' : '#d89eff');
      if (f === 2) drawSparkle(mpb, 27 - maskX, 93 - maskY, '#e6b8ff', false);

      mpb.set(147 - maskX, 95 - maskY, flR ? '#ffffff' : '#ccffeb');
      mpb.set(149 - maskX, 98 - maskY, flR ? '#ccffeb' : '#78ffbe');
      if (f === 5) drawSparkle(mpb, 147 - maskX, 95 - maskY, '#9efce4', false);

      maskFrames.push(mpb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches: [
        { x: caulX, y: caulY, frames: caulFrames, fps: 6, desync: true },
        { x: maskX, y: maskY, frames: maskFrames, fps: 6, desync: true }
      ],
      smokePoints: [{ x: cx, y: 146, color: '#8effc8' }],
      glowPoints: [
        { x: cx, y: 156, r: 48, color: '104, 255, 186' },
        { x: 42, y: 94, r: 18, color: '255, 224, 118' },
        { x: 134, y: 96, r: 18, color: '122, 240, 255' },
        { x: 28, y: 95, r: 16, color: '212, 148, 255' },
        { x: 148, y: 97, r: 16, color: '104, 255, 186' }
      ]
    };
  }

  // =========================================================================
  // CANON PONYVILLE PLAZA, RIVERSIDE & LANDMARK MICRO-SCENE STREETSCAPE PROPS
  // =========================================================================

  // 6. TALL SLENDER PONYVILLE PLAZA BANNER POLES (32×92, Twin Pastel Banners + Lantern + Top Pennant!)
  function buildBannerPole(variant, seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 32, h = 92;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 16, groundY = 84;

    drawShadow(ctx, cx, groundY + 2, 10, 4, 0.24);
    const pb = new PixelBuf(w, h);

    const POLE_THEMES = {
      coral: {
        lHi: '#ff9e8f', lMid: '#f06d5e', lSh: '#bd453a',
        rHi: '#ffb3d4', rMid: '#f278aa', rSh: '#bf4b7d',
        trim: '#ffe066', flag: '#f06d5e', flagHi: '#ffa699', flagSh: '#b33e32',
        glow: '255, 198, 142', outline: '#3b2429'
      },
      blue: {
        lHi: '#96b3ff', lMid: '#5c7cd1', lSh: '#3a549e',
        rHi: '#9ce0ff', rMid: '#59b0e6', rSh: '#347eb3',
        trim: '#ffe878', flag: '#59b0e6', flagHi: '#a6e4ff', flagSh: '#2f72a8',
        glow: '158, 224, 255', outline: '#212b47'
      },
      gold: {
        lHi: '#ffe885', lMid: '#f0b838', lSh: '#ba8316',
        rHi: '#ffb87a', rMid: '#eb7c42', rSh: '#b54e1d',
        trim: '#fff9db', flag: '#f0b838', flagHi: '#fff099', flagSh: '#b07b12',
        glow: '255, 224, 138', outline: '#3d2814'
      }
    };
    const P = POLE_THEMES[variant] || POLE_THEMES.coral;

    // 1. Carved Pastel-Lavender & Cream Stone Base Plinth (y: 75..84)
    pb.rect(cx - 5, 79, 11, 5, '#d6c8e6');
    pb.rect(cx - 5, 79, 4, 5, '#f2ecfa');
    pb.rect(cx + 3, 79, 3, 5, '#a894c2');
    pb.rect(cx - 4, 75, 9, 4, '#e5dcf2');
    pb.rect(cx - 4, 75, 3, 4, '#ffffff');
    pb.rect(cx - 6, 83, 13, 2, '#9c88b8');
    if (winter) pb.rect(cx - 4, 74, 9, 2, '#ffffff');

    // 2. Tall Slender Ponyville Walnut-and-Iron Pole (x: 15..17, y: 12..75)
    pb.rect(cx - 1, 12, 3, 63, '#61463b');
    pb.rect(cx - 1, 12, 1, 63, '#8c695a');
    pb.rect(cx + 1, 12, 1, 63, '#3d2922');
    // Decorative brass pole bands & finial orb at top!
    pb.rect(cx - 2, 23, 5, 2, '#e6b83c');
    pb.rect(cx - 2, 68, 5, 2, '#d9a42e');
    pb.ellipse(cx, 10, 2.4, 2.4, '#f5c73d');
    pb.set(cx - 1, 9, '#ffffff');

    // 3. Horizontal Banner Crossbar + Curved Scroll Brackets (y: 25..27)
    pb.rect(4, 25, 24, 3, '#6e4c3b');
    pb.rect(4, 25, 24, 1, '#a67a60');
    pb.ellipse(4, 26, 2, 2, '#f5c73d');
    pb.ellipse(27, 26, 2, 2, '#f5c73d');
    // Small iron knee brackets
    pb.line(cx - 1, 32, cx - 5, 28, '#4a3d47', 1);
    pb.line(cx + 1, 32, cx + 5, 28, '#4a3d47', 1);
    if (winter) pb.rect(5, 24, 22, 2, '#f2f9ff');

    // 4. Twin Vertical Hanging Pastel Banners with Swallowtail Notches & Gold Hem! (y: 28..62)
    const drawHangingBanner = (bx0, bHi, bMid, bSh) => {
      const bw = 6, bTop = 28, bBot = 62;
      for (let y = bTop; y <= bBot; y++) {
        for (let dx = 0; dx < bw; dx++) {
          // Swallowtail V-notch at bottom 5px
          if (y >= bBot - 4) {
            const notch = (y - (bBot - 4)) * 0.65;
            if (Math.abs(dx - 2.5) < notch) continue;
          }
          let col = dx <= 1 ? bHi : (dx >= bw - 1 ? bSh : bMid);
          if (y === bTop || y === bBot - 5) col = P.trim;
          else if (y === bTop + 1) col = bSh;
          else if (y === 42 && (dx === 2 || dx === 3)) col = '#fff9d6'; // subtle woven star emblem!
          pb.set(bx0 + dx, y, col);
        }
      }
    };
    drawHangingBanner(6,  P.lHi, P.lMid, P.lSh);
    drawHangingBanner(20, P.rHi, P.rMid, P.rSh);

    // 5. Subtle Cozy Hanging Brass Plaza Lantern centered right below crossbar! (y: 29..39)
    pb.rect(cx, 28, 1, 3, '#3d3645');
    pb.rect(cx - 2, 31, 5, 2, '#4a4354');
    pb.rect(cx - 2, 33, 5, 5, '#ffd454');
    pb.rect(cx - 1, 34, 3, 3, '#fff7c4');
    pb.set(cx, 35, '#ffffff');
    pb.rect(cx - 2, 38, 5, 1, '#3d3645');

    if (spring) {
      pb.rect(cx - 5, 82, 2, 1, '#ffb8dc'); pb.set(cx + 4, 83, '#ffe4f2');
    } else if (autumn) {
      pb.rect(cx - 5, 82, 2, 2, '#d64b2e'); pb.rect(cx + 3, 83, 2, 1, '#f0be42');
    }

    pb.outline(P.outline);
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const animPatches = [
      buildWavingFlagPatch({
        anchorX: cx + 1, anchorY: 12, len: 13, height: 5,
        frames: 8, fps: 8, amp: 1.6, freq: 0.42,
        col: P.flag, hiCol: P.flagHi, shCol: P.flagSh,
        outlineCol: P.outline, shape: 'pennant', phase: variant === 'blue' ? 0.35 : (variant === 'gold' ? 0.7 : 0.05)
      })
    ];

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches,
      glowPoints: [{ x: cx, y: 35, r: 30, color: P.glow, strength: 0.85, flicker: true }]
    };
  }

  // 7. COZY WOODEN PONYVILLE TOWN NOTICEBOARD (48×54, Pitched Mini Thatch Hood + Colorful Flyers & Town Map!)
  function buildNoticeBoard(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 48, h = 54;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 24, groundY = 48;

    drawShadow(ctx, cx, groundY + 2, 20, 4.5, 0.23);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#b57c4a', mid: '#87542d', sh: '#593318' };

    // 1. Twin Sturdy Oak Support Posts + Stone Footing Blocks
    for (const px of [9, 36]) {
      paintBeamV(pb, px, 17, groundY - 2, 4, beam);
      pb.rect(px - 1, groundY - 4, 6, 4, '#c4b8d1');
      pb.rect(px - 1, groundY - 4, 6, 1, '#ebe4f5');
    }
    paintBeamH(pb, 9, 39, 41, 2, beam); // lower bracing stretcher

    // 2. Oak Framed Cork Bulletin Board (x: 6..42, y: 16..39)
    pb.rect(6, 16, 36, 23, beam.sh);
    pb.rect(7, 17, 34, 21, beam.mid);
    pb.rect(7, 17, 34, 1, beam.hi);
    // Warm textured corkboard interior (x: 9..39, y: 19..36)
    for (let y = 19; y <= 36; y++) {
      for (let x = 9; x <= 39; x++) {
        const n = hash2(x, y, 409);
        let col = n > 0.65 ? '#c99763' : (n < 0.25 ? '#9c6c40' : '#b58250');
        if (y <= 20) col = '#82552f'; // cast shadow under pitched thatch hood
        pb.set(x, y, col);
      }
    }

    // 3. Pinned Colorful Ponyville Flyers & Mini Town Map!
    // Left: Cream Ponyville Town Map with tiny blue river curve & red tack!
    pb.rect(10, 21, 10, 12, '#fff8e3');
    pb.rect(10, 32, 10, 1, '#d9cca8');
    pb.line(16, 22, 14, 31, '#58c3ec', 1); // Ponyville river on map!
    pb.rect(11, 24, 3, 2, '#82cc5e');      // meadow dot
    pb.set(13, 26, '#e63946');             // Town Hall red pin!
    pb.set(15, 21, '#e63946');             // top red tack

    // Top-Center: Pink Sugarcube Corner Party Flyer!
    pb.rect(22, 21, 7, 8, '#ffe0f0');
    pb.rect(23, 24, 5, 2, '#ff6eb4');
    pb.rect(23, 27, 4, 1, '#a64d79');
    pb.set(25, 21, '#f5c73d');             // gold pin

    // Bottom-Center: Sunny Yellow Cider Season Notice!
    pb.rect(21, 30, 8, 6, '#fff099');
    pb.rect(22, 32, 6, 1, '#c75924');
    pb.rect(22, 34, 5, 1, '#9c682b');
    pb.set(24, 30, '#4da6ff');

    // Right: Sky-Blue Wonderbolts / Town Proclamation Scroll!
    pb.rect(31, 22, 7, 11, '#dff4ff');
    pb.rect(32, 24, 5, 2, '#3a86ff');
    pb.rect(32, 27, 5, 1, '#5c7899');
    pb.rect(32, 29, 4, 1, '#5c7899');
    pb.rect(32, 31, 5, 1, '#5c7899');
    pb.set(34, 22, '#e63946');

    // 4. Cozy Pitched Mini Golden-Honey Thatch Hood Roof! (y: 4..17)
    paintThatchRoof(pb, 4, 16, (y) => {
      const f = (y - 4) / 12;
      const hw = Math.round(13 + f * 9);
      return { xL: cx - hw, xR: cx + hw };
    }, { seed: 419, tiers: 2, tone: 'honey', ridge: true, icicles: true, winter, season, upturn: true, upturnPx: 2 });

    // Little glowing brass reading lamp tucked under right hood corner!
    pb.rect(41, 18, 3, 4, '#ffd452');
    pb.set(42, 19, '#ffffff');
    pb.rect(41, 17, 3, 1, '#3d3745');
    pb.rect(41, 22, 3, 1, '#3d3745');

    if (spring) {
      pb.rect(12, 46, 2, 1, '#ffb8dc'); pb.set(34, 47, '#ffe4f2');
    } else if (autumn) {
      pb.rect(12, 46, 2, 2, '#d64b2e'); pb.rect(33, 46, 2, 2, '#f0be42');
    }

    pb.outline('#3b2314');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [{ x: 42, y: 20, r: 22, color: '255, 222, 138', strength: 0.78, flicker: true }]
    };
  }

  // 8. CLASSIC SWEET APPLE ACRES APPLE CIDER PRESS (56×54, Screw Press, Apple Hopper, Animated Cider Spigot & Oak Mug!)
  function buildCiderPress(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 56, h = 54;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 28, groundY = 48;

    drawShadow(ctx, cx, groundY + 2, 24, 5.5, 0.24);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#b87d48', mid: '#8c582d', sh: '#593317' };

    // 1. Sturdy Oak Timber Press Frame & Legs (x: 11..42, y: 12..48)
    paintBeamV(pb, 12, 13, groundY - 1, 4, beam);
    paintBeamV(pb, 36, 13, groundY - 1, 4, beam);
    paintBeamH(pb, 10, 42, 12, 4, beam); // heavy top crossbeam supporting screw
    paintBeamH(pb, 11, 41, 37, 4, beam); // press catch-bed deck!
    // Wrought-iron corner straps on top beam
    pb.rect(12, 12, 4, 4, '#474c57'); pb.set(13, 13, '#7d8596');
    pb.rect(36, 12, 4, 4, '#474c57'); pb.set(37, 13, '#7d8596');

    // 2. Central Wrought-Iron Screw Press & Top Turn-Handle! (x: 24..28, y: 4..26)
    for (let y = 5; y <= 24; y++) {
      pb.rect(24, y, 4, 1, (y % 2 === 0) ? '#464d59' : '#6e7787');
      pb.set(25, y, '#98a3b5');
    }
    // Horizontal iron turning bar with wooden grip knobs at top!
    pb.rect(16, 6, 20, 2, '#545c6b');
    pb.rect(16, 6, 20, 1, '#98a3b5');
    pb.rect(14, 5, 3, 4, '#b87d48');
    pb.rect(35, 5, 3, 4, '#b87d48');
    // Heavy iron pressing plate descending into stave tub
    pb.rect(18, 22, 16, 3, '#5c6473');
    pb.rect(18, 22, 16, 1, '#98a3b5');

    // 3. Slatted Oak Stave Pressing Basket bound with Twin Iron Hoops! (x: 16..36, y: 24..37)
    for (let y = 24; y <= 36; y++) {
      for (let x = 16; x <= 36; x++) {
        const isHoop = (y === 27 || y === 33);
        const isGap = ((x - 16) % 4 === 0);
        let col;
        if (isHoop) col = x < 23 ? '#768091' : (x > 31 ? '#363c47' : '#525a69');
        else if (isGap) col = '#4a2912';
        else col = x < 22 ? '#d69c63' : (x > 31 ? '#8c5629' : '#b87d46');
        pb.set(x, y, col);
      }
    }

    // 4. Left Tilted Wooden Apple Hopper Chute overflowing with Glossy Red & Golden Apples! (x: 3..16, y: 15..28)
    pb.fillPoly([[3, 18], [16, 20], [16, 29], [5, 26]], (x, y) => {
      if (y === 18 || y === 19) return '#deb078';
      return (x % 5 === 0) ? '#6e401d' : '#a86e3b';
    });
    // Glossy red & golden apples piled inside hopper & peeking under press plate!
    for (const [ax, ay, gold] of [[7, 17, false], [11, 18, true], [9, 15, false], [14, 19, false], [18, 21, false], [33, 21, true]]) {
      pb.ellipse(ax, ay, 2.5, 2.3, gold ? '#f5c73d' : '#e03140');
      pb.set(ax - 1, ay - 1, gold ? '#fff8bd' : '#ff9ca6');
      pb.set(ax, ay - 2, '#4cb545');
    }

    // 5. Brass Cider Spigot + Cozy Little Stool + Frothy Oak Cider Mug on Right! (x: 40..52, y: 36..48)
    pb.rect(40, 38, 6, 2, '#d9a026');
    pb.rect(40, 38, 6, 1, '#ffe478');
    pb.rect(44, 39, 2, 2, '#b8821c');
    // Little wooden catch stool
    pb.rect(40, 46, 12, 2, '#a66d3c');
    pb.rect(41, 47, 2, 2, '#6e4220');
    pb.rect(49, 47, 2, 2, '#6e4220');
    // Oak cider mug with creamy apple-cider froth!
    pb.rect(42, 41, 7, 6, '#9c6334');
    pb.rect(43, 41, 5, 5, '#c4864b');
    pb.rect(49, 42, 2, 4, '#875126'); // mug handle
    pb.rect(42, 43, 7, 1, '#525a69'); // iron mug band
    pb.rect(43, 40, 5, 2, '#fff5cc'); // creamy cider foam!

    if (winter) {
      pb.rect(11, 11, 30, 2, '#ffffff');
      pb.rect(5, 16, 8, 2, '#eef8ff');
    } else if (spring) {
      pb.rect(14, 13, 2, 1, '#ffb8dc'); pb.set(34, 46, '#ffe4f2');
    } else if (autumn) {
      drawPumpkin(pb, 6, groundY - 3, 4);
      pb.rect(15, 13, 2, 1, '#f0be42');
    }

    pb.outline('#3b2212');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 4-frame shimmering golden apple-cider trickle pouring into the frothy oak mug!
    const dripFrames = [];
    for (let f = 0; f < 4; f++) {
      const dpb = new PixelBuf(7, 8);
      // Shimmering cider stream at local x=2 (world x=44..45, y=40..44)
      dpb.rect(2, 1, 2, 4, (f % 2 === 0) ? '#f2b830' : '#ffcf4d');
      dpb.set(2, 1 + (f % 3), '#fff8bd');
      // Bubbling cider foam bounce atop mug!
      dpb.set(1 + (f % 3), 4, '#ffffff');
      dpb.set(4 - (f % 2), 4, '#fff2b3');
      if (f === 1 || f === 3) dpb.set(3, 3, '#ffffff');
      dripFrames.push(dpb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches: [{ x: 42, y: 39, frames: dripFrames, fps: 7, desync: true }]
    };
  }

  // 9. SCOOTALOO'S SCOOTER + MINI WOOD STUNT RAMP (56×38, CMC Clubhouse Yard!)
  function buildCmcScooterRamp(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 56, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 28, groundY = 32;

    drawShadow(ctx, 16, groundY + 2, 11, 3.5, 0.22);
    drawShadow(ctx, 40, groundY + 2, 13, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // 1. Right Side: Hand-Built Wooden Plank Stunt Jump Ramp! (x: 26..53, y: 15..32)
    pb.fillPoly([[26, 32], [52, 15], [52, 32]], (x, y) => {
      const isBoard = (y % 5 === 0);
      if (x >= 50) return '#6e4220'; // right back vertical post
      if (isBoard) return '#6b3e1d';
      return y < 22 ? '#d9a468' : '#bf874c';
    });
    // Sloping top wooden jump plank surface with nail dots & cleats!
    pb.line(25, 31, 51, 14, '#edb97b', 2);
    pb.line(26, 32, 52, 15, '#965d30', 1);
    for (let i = 0; i < 4; i++) {
      const rx = 31 + i * 5;
      const ry = Math.round(28 - i * 3.1);
      pb.set(rx, ry, '#472a15'); // plank nail
    }
    // Hand-painted crimson & gold CMC lightning/star stripe on ramp side!
    pb.line(35, 29, 46, 22, '#e63946', 2);
    pb.set(43, 27, '#ffe066'); pb.set(44, 26, '#ffe066'); pb.set(45, 27, '#ffe066'); pb.set(44, 28, '#ffe066');
    if (winter) pb.line(28, 30, 50, 15, '#f2f9ff', 2);

    // 2. Left Side: Scootaloo's Iconic Orange-and-Purple Scooter! (x: 5..25, y: 10..32)
    // Rear & front rubber wheels with bright cyan/white wheel hubs
    const drawWheel = (wx, wy) => {
      pb.ellipse(wx, wy, 3.2, 3.2, '#282c36');
      pb.ellipse(wx, wy, 1.8, 1.8, '#8ce4ff');
      pb.set(wx, wy, '#ffffff');
    };
    drawWheel(9, 29);
    drawWheel(22, 29);
    // Magenta-purple footboard deck linking the wheels
    pb.rect(9, 26, 13, 3, '#9e479e');
    pb.rect(10, 26, 11, 1, '#d678d6');
    pb.rect(8, 25, 3, 2, '#f59c38'); // orange rear mudguard fender
    // Angled purple steering stem + orange lightning fairing plate + handlebars!
    pb.line(21, 26, 18, 12, '#a84da8', 2);
    pb.line(20, 26, 17, 12, '#db7edb', 1);
    // Orange front fairing shield with golden lightning bolt sticker!
    pb.rect(17, 16, 6, 7, '#f59432');
    pb.rect(18, 17, 4, 5, '#ffb454');
    pb.set(20, 18, '#ffe866'); pb.set(19, 19, '#ffe866'); pb.set(20, 20, '#ffffff');
    // Handlebars with rubber grips
    pb.rect(14, 11, 8, 2, '#594a63');
    pb.rect(13, 11, 2, 2, '#2d2836');
    pb.rect(21, 11, 2, 2, '#2d2836');

    // Cute Crimson & Gold CMC Safety Helmet resting beside scooter! (x: 4..10, y: 21..25)
    pb.ellipse(14, 24, 3.2, 2.5, '#d92b48');
    pb.rect(12, 22, 4, 1, '#ffd84d');
    pb.set(13, 23, '#ff8ca0');

    if (spring) {
      pb.rect(26, 33, 2, 1, '#ffb8dc');
    } else if (autumn) {
      pb.rect(25, 32, 2, 2, '#e67e28'); pb.rect(50, 32, 2, 1, '#f0be42');
    }

    pb.outline('#331c29');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // 10. EVERFREE BLUE POISON JOKE FLOWER PATCH (44×28, S1E09 Luminous Cobalt Petals + Twinkling Magic Spores, flat!)
  function buildPoisonJoke(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const w = 44, h = 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, anchorY = 17;

    drawShadow(ctx, cx, anchorY + 2, 17, 6, 0.22);
    const pb = new PixelBuf(w, h);

    // 1. Deep Mystical Everfree Teal-Indigo Foliage Bed
    const leafDark = winter ? '#1e4254' : '#15383d';
    const leafMid  = winter ? '#2d5e73' : '#225959';
    const leafHi   = winter ? '#7ec4e0' : '#3a8278';
    pb.ellipse(cx, 17, 16, 7, leafDark);
    pb.ellipse(cx - 5, 15, 10, 5, leafMid);
    pb.ellipse(cx + 6, 16, 10, 5, leafMid);
    for (const [lx, ly] of [[9, 16], [15, 12], [24, 12], [32, 15], [14, 20], [28, 20]]) {
      pb.ellipse(lx, ly, 3.2, 2, leafHi);
    }

    // 2. Six Luminous Cobalt-Azure Poison Joke Star-Petaled Flowers!
    const drawBlueBlossom = (bx, by, big) => {
      const r = big ? 3.2 : 2.4;
      const pts = [[0, -r], [r, 0], [0, r], [-r, 0]];
      for (const [dx, dy] of pts) {
        pb.ellipse(bx + dx * 0.7, by + dy * 0.7, big ? 2.1 : 1.6, big ? 1.7 : 1.3, '#225ce8');
        pb.set(Math.round(bx + dx * 0.6), Math.round(by + dy * 0.6), '#5ca6ff');
      }
      pb.ellipse(bx, by, big ? 1.8 : 1.3, big ? 1.5 : 1.1, '#94d2ff');
      pb.set(bx, by, '#ffffff');
    };
    drawBlueBlossom(12, 15, true);
    drawBlueBlossom(21, 13, true);
    drawBlueBlossom(31, 14, true);
    drawBlueBlossom(17, 19, false);
    drawBlueBlossom(27, 19, false);
    drawBlueBlossom(23, 16, false);

    if (winter) {
      pb.set(10, 12, '#e6f7ff'); pb.set(33, 17, '#ffffff');
    }

    pb.outline('#121d38');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 6-frame floating twinkling cobalt-cyan magic spores drifting above Poison Joke blossoms!
    const sporeFrames = [];
    const seeds = [[12, 13, 0], [21, 11, 2], [31, 12, 4], [17, 16, 1], [27, 16, 3]];
    for (let f = 0; f < 6; f++) {
      const spb = new PixelBuf(w, h);
      for (let i = 0; i < seeds.length; i++) {
        const [sx, sy, off] = seeds[i];
        const stage = (f + off) % 6;
        const py = sy - stage;
        const px = sx + Math.round(Math.sin((stage + i) * 1.1) * 1.5);
        if (stage === 0 || stage === 4) {
          spb.set(px, py, '#66b3ff');
        } else if (stage === 1 || stage === 3) {
          spb.set(px, py, '#d4f6ff');
          spb.set(px, py + 1, '#4794ff');
        } else if (stage === 2) {
          drawSparkle(spb, px, py, '#66b8ff', false);
        }
      }
      sporeFrames.push(spb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY, flat: true,
      animPatches: [{ x: 0, y: 0, frames: sporeFrames, fps: 5, desync: true }],
      glowPoints: [{ x: cx, y: 15, r: 28, color: '86, 168, 255', strength: 0.85, flicker: true }]
    };
  }

  // 11. TWILIGHT'S CLOUD-WALKING SPELL RAINBOW CLOUD PAD (56×34, S1E16 Shimmering Magic Rune Portal, flat!)
  function buildCloudPortalPad(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const w = 56, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 28, anchorY = 19;

    drawShadow(ctx, cx, anchorY + 3, 24, 10, 0.16);
    const pb = new PixelBuf(w, h);

    // 1. Plump Sculpted Ring of Fluffy Cumulus Clouds framing the Magic Pad!
    const cloudPuffs = [
      [11, 18, 8, 6], [45, 18, 8, 6], [17, 11, 9, 6], [39, 11, 9, 6],
      [28, 9,  10, 6], [17, 24, 9, 6], [39, 24, 9, 6], [28, 26, 11, 6]
    ];
    for (const [px, py, rx, ry] of cloudPuffs) pb.ellipse(px, py + 1, rx, ry, '#a3c4e8');
    for (const [px, py, rx, ry] of cloudPuffs) pb.ellipse(px, py, rx - 0.5, ry - 0.5, '#dff2ff');
    for (const [px, py, rx, ry] of cloudPuffs) pb.ellipse(px - 1, py - 1, rx - 2, ry - 2, '#ffffff');

    // 2. Smooth Luminous Pastel-Violet Cloud-Walking Spell Circle in Center!
    pb.ellipse(cx, 18, 17, 9, '#b885f0');
    pb.ellipse(cx, 18, 15, 7.8, '#e3c7ff');
    pb.ellipse(cx, 18, 12, 6, '#f7edff');
    // Subtle rainbow inner aura ring
    const ringCols = ['#ff6eb4', '#ffb84d', '#ffe859', '#6ee078', '#5ce1ff', '#b878ff'];
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      const rx = Math.round(cx + Math.cos(ang) * 13.5);
      const ry = Math.round(18 + Math.sin(ang) * 6.8);
      pb.set(rx, ry, ringCols[a % ringCols.length]);
    }
    // Twilight Sparkle's iconic 6-pointed magic star in the heart of the cloud pad!
    pb.ellipse(cx, 18, 3.2, 2.2, '#e655b8');
    pb.rect(cx - 5, 18, 11, 1, '#ff78d4');
    pb.rect(cx, 14, 1, 9, '#ff78d4');
    pb.set(cx - 3, 16, '#ffb8eb'); pb.set(cx + 3, 16, '#ffb8eb');
    pb.set(cx - 3, 20, '#ffb8eb'); pb.set(cx + 3, 20, '#ffb8eb');
    pb.set(cx, 18, '#ffffff');

    pb.outline(season === 'winter' ? '#688cb3' : '#6e7ca8');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 8-frame shimmering rainbow-violet magic rune pulse & rising starlight sparkles!
    const runeFrames = [];
    const runePts = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      runePts.push([Math.round(cx + Math.cos(ang) * 13.5), Math.round(18 + Math.sin(ang) * 6.8)]);
    }
    for (let f = 0; f < 8; f++) {
      const rpb = new PixelBuf(w, h);
      // Rotating shimmering rainbow-violet rune glints around magic ring
      for (let i = 0; i < runePts.length; i++) {
        const [rx, ry] = runePts[i];
        const col = ringCols[(i + f) % ringCols.length];
        const bright = ((i + f) % 4 === 0);
        rpb.set(rx, ry, bright ? '#ffffff' : col);
        if (bright) {
          rpb.set(rx, ry - 1, col);
          rpb.set(rx, ry + 1, col);
        }
      }
      // Pulsing central 6-pointed Twilight magic star + floating rainbow sparkle motes!
      if (f % 2 === 0) drawSparkle(rpb, cx, 18, '#ff94e0', f === 0 || f === 4);
      const m1x = cx - 9 + ((f * 2) % 6), m1y = 13 - (f % 4);
      const m2x = cx + 8 - ((f * 2) % 5), m2y = 14 - ((f + 2) % 4);
      drawSparkle(rpb, m1x, m1y, ringCols[f % ringCols.length], false);
      rpb.set(m2x, m2y, '#ffffff');
      rpb.set(m2x, m2y + 1, ringCols[(f + 3) % ringCols.length]);
      runeFrames.push(rpb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY, flat: true,
      animPatches: [{ x: 0, y: 0, frames: runeFrames, fps: 7 }],
      glowPoints: [{ x: cx, y: 18, r: 42, color: '214, 148, 255', strength: 0.95, flicker: true }]
    };
  }

  return {
    buildSpecialtyShop,
    buildCMCClubhouse,
    buildZecoraHut,
    buildMarketStall: PonyvilleMarketSprites.buildMarketStall,
    buildTreeVariant: PonyvilleGardenSprites.buildTreeVariant,
    buildFluttershyCoop: PonyvilleGardenSprites.buildFluttershyCoop,
    buildCloudMeadowPicnic: PonyvilleGardenSprites.buildCloudMeadowPicnic,
    buildLeafPile: PonyvilleGardenSprites.buildLeafPile,
    buildMarketTent: PonyvilleMarketSprites.buildMarketTent,
    buildBannerPole,
    buildNoticeBoard,
    buildCiderPress,
    buildCmcScooterRamp,
    buildPoisonJoke,
    buildCloudPortalPad
  };
})();
