const PonyvilleCottages = (function () {
  'use strict';

  const { normalizeSeason, makeCanvas, PixelBuf, drawShadow, drawPumpkin } = PonyvilleSpriteTools;
  const {
    SHINGLE_PALS, THATCH_PALS, WOOD_PLANK_PALS,
    paintScallopedShingles, paintThatchRoof, paintWoodPlankWall, paintThatchDormer,
    paintPlasterWall, paintFieldstone, paintFlagstoneStoop, paintBeamV, paintBeamH,
    paintBeamDiag, paintArchedDoor, paintCottageWindow, paintChimney,
    paintEyebrowDormer, paintAwning, paintVines, paintHangingLantern, paintTopiary
  } = PonyvilleFacades;

  // -------------------------------------------------------------------------
  // COTTAGE #1: `tudor_cream` — Butter-cream half-timbered Ponyville cottage,
  // thick golden-honey thatch roof with upturned curved eaves, peaked thatched
  // gable dormer, X-braced oak timbering, arched oak door + stone stoop! (~152×144)
  // -------------------------------------------------------------------------
  function buildCottageTudorCream(winter) {
    const w = 152, h = 144;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 76, groundY = 132;
    drawShadow(ctx, cx, groundY + 2, 62, 11, 0.23);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#9e6a40', mid: '#784c2b', sh: '#543219' };

    const wallL = 22, wallR = 130, wallTop = 68;
    const smoke = paintChimney(pb, 102, 14, 52, 13, 'brick', winter);

    // Butter-cream plaster + cobblestone foundation + crisscrossed X-braced oak timbering
    paintPlasterWall(pb, wallL, wallR, wallTop, groundY - 9, { hi: '#fff7db', mid: '#fbf1cf', sh: '#dfd1a4', eave: '#e8dbb2' }, 6, 11);
    paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 12, true);
    paintBeamV(pb, wallL, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, wallR - 3, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, cx - 18, wallTop, groundY - 10, 3, beam);
    paintBeamV(pb, cx + 16, wallTop, groundY - 10, 3, beam);
    paintBeamH(pb, wallL, wallR, wallTop + 31, 3, beam);
    // Signature X-bracing on left & right lower bays!
    paintBeamDiag(pb, wallL + 4, wallTop + 34, cx - 18, groundY - 11, 2, beam);
    paintBeamDiag(pb, cx - 18, wallTop + 34, wallL + 4, groundY - 11, 2, beam);
    paintBeamDiag(pb, cx + 19, wallTop + 34, wallR - 4, groundY - 11, 2, beam);
    paintBeamDiag(pb, wallR - 4, wallTop + 34, cx + 19, groundY - 11, 2, beam);

    // Semicircular flagstone stoop + arched oak door + blooming windows
    paintFlagstoneStoop(pb, cx, groundY, 18, 5, winter);
    paintArchedDoor(pb, cx, groundY - 35, groundY - 1, 11, { trimCol: '#e3d0a8', trimHi: '#fff6de', trimSh: '#b39d74' }, winter);
    paintCottageWindow(pb, wallL + 18, wallTop + 11, 7, 16, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi, flowerbox: true, bloomCols: ['#ff7eb8', '#ffe459', '#7ad8ff']
    }, winter);
    paintCottageWindow(pb, wallR - 18, wallTop + 11, 7, 16, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi, flowerbox: true, bloomCols: ['#ff94c9', '#ffe159', '#99e0ff']
    }, winter);

    // Thick Pillowy Golden-Honey Thatch Roof with softly upturned curved eaves!
    const roofTop = 18, roofBot = wallTop + 6;
    paintThatchRoof(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(28 + Math.sin(f * Math.PI * 0.56) * 38 + f * 5);
      return { xL: cx - half, xR: cx + half };
    }, { seed: 21, winter, tiers: 4, tone: 'honey', upturn: true, upturnPx: 3 });

    // Canon Ponyville Peaked Thatched Roof Dormer emerging smoothly from the golden thatch!
    paintThatchDormer(pb, cx, 28, 66, 17, '#fbf1cf', beam, {
      tone: 'honey', style: 'gable', seed: 23, winHW: 6, winH: 14,
      flowerbox: true, bloomCols: ['#ff85c2', '#ffe459']
    }, winter);

    pb.outline('#3d281a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: wallL + 18, y: wallTop + 16, r: 22 },
        { x: wallR - 18, y: wallTop + 16, r: 22 },
        { x: cx, y: 52, r: 18 }
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #2: `tudor_peach` — Warm parchment half-timber & honey-pine wood
  // plank cottage, golden-wheat thatch roof + thatched front porch canopy &
  // hanging lantern, climbing roses, cobble chimney! (~154×146)
  // -------------------------------------------------------------------------
  function buildCottageTudorPeach(winter) {
    const w = 154, h = 146;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 77, groundY = 134;
    drawShadow(ctx, cx, groundY + 2, 62, 11, 0.23);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#9c663d', mid: '#754827', sh: '#4f2e17' };

    const wallL = 22, wallR = 132, wallTop = 66;
    const smoke = paintChimney(pb, 34, 15, 52, 13, 'cobble', winter);

    // Warm parchment-cream upper plaster + honey-pine horizontal wood-plank lower wainscoting!
    paintPlasterWall(pb, wallL, wallR, wallTop, wallTop + 28, { hi: '#fff6e3', mid: '#faebd2', sh: '#dec9a6', eave: '#e8d4b2' }, 6, 22);
    paintWoodPlankWall(pb, wallL, wallR, wallTop + 28, groundY - 9, 'pine', { orient: 'horizontal', plankSize: 6, eaveShH: 3, seed: 24 });
    paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 23, true);
    paintBeamV(pb, wallL, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, wallR - 3, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, 86, wallTop, groundY - 10, 3, beam);
    paintBeamH(pb, wallL, wallR, wallTop + 26, 3, beam);
    // Crisscrossed half-timber knee braces in upper wall bays
    paintBeamDiag(pb, wallL + 4, wallTop + 26, wallL + 16, wallTop + 5, 2, beam);
    paintBeamDiag(pb, wallR - 4, wallTop + 26, wallR - 16, wallTop + 5, 2, beam);

    // Front Porch Entry (left-center, doorCx = 56 -> dx = -21) + Arched Door + Stone Stoop
    const doorCx = 56;
    paintFlagstoneStoop(pb, doorCx, groundY, 19, 5, winter);
    paintArchedDoor(pb, doorCx, groundY - 36, groundY - 1, 11, {
      trimCol: '#f5ead6', trimHi: '#fff9eb', trimSh: '#c4b193', doorHi: '#9e6243', doorMid: '#824c32', doorSh: '#613520'
    }, winter);

    // Wide cozy right leaded window with sage-green wooden shutters & rose flowerbox
    paintCottageWindow(pb, 110, wallTop + 14, 9, 22, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      shutterCol: '#5d8a63', shutterHi: '#80b084', shutterDk: '#38593d',
      flowerbox: true, bloomCols: ['#ff70a6', '#ffd670', '#fff0f5']
    }, winter);

    // Classic Warm Golden-Wheat Thatch Roof with softly upturned curved eaves!
    const roofTop = 18, roofBot = wallTop + 7;
    paintThatchRoof(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(28 + Math.pow(f, 0.85) * 41);
      return { xL: cx - half, xR: cx + half };
    }, { seed: 29, winter, tiers: 4, tone: 'wheat', upturn: true, upturnPx: 3 });

    // Wooden Front Porch Canopy with matching golden-wheat thatch roof over Left-Center Doorway!
    paintThatchRoof(pb, 79, 95, (y) => {
      const f = (y - 79) / 16;
      const half = Math.round(18 + f * 6);
      return { xL: doorCx - half, xR: doorCx + half };
    }, { seed: 33, tiers: 2, tone: 'wheat', ridge: false, winter, snowFrac: 0.55, icicles: false, upturn: true, upturnPx: 2 });
    paintBeamH(pb, doorCx - 24, doorCx + 24, 96, 3, beam);
    // Porch support posts & diagonal knee brackets
    paintBeamV(pb, doorCx - 22, 98, groundY - 1, 3, beam);
    paintBeamV(pb, doorCx + 20, 98, groundY - 1, 3, beam);
    paintBeamDiag(pb, doorCx - 19, 106, doorCx - 12, 99, 2, beam);
    paintBeamDiag(pb, doorCx + 19, 106, doorCx + 12, 99, 2, beam);
    // Glowing hanging porch lantern!
    const lanternGlow = paintHangingLantern(pb, doorCx + 18, 100, -1);

    // Climbing Ivy & Pink Roses winding up the left corner timber & onto the thatch eave!
    paintVines(pb, [
      [wallL + 2, groundY - 4, wallL + 5, wallTop + 26, wallL + 10, wallTop + 2],
      [wallL + 6, wallTop + 14, wallL + 18, wallTop + 6, wallL + 28, wallTop + 4],
      [wallR - 2, groundY - 8, wallR - 5, wallTop + 34, wallR - 8, wallTop + 10]
    ], 41, winter, ['#ff6ea6', '#ff9ec4', '#ffe885']);

    pb.outline('#3d2618');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: 110, y: wallTop + 25, r: 24 },
        lanternGlow
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #3: `tudor_blue` — Iconic Narrow 2-Story Jettied Ponyville
  // Timber-Framed Townhouse! Warm oak plank 1st floor, overhanging 2nd story
  // with crisscrossed oak beams on corbels, steep golden-honey thatch roof! (~144×164)
  // -------------------------------------------------------------------------
  function buildCottageTudorBlue(winter) {
    const w = 144, h = 164;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 72, groundY = 152;
    drawShadow(ctx, cx, groundY + 2, 52, 10, 0.23);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#9c683d', mid: '#784c29', sh: '#523018' };
    const wallPal = { hi: '#fff9e6', mid: '#f7edd2', sh: '#d9caa5', eave: '#e6d8b5' };

    const lowL = 30, lowR = 114, midY = 102;
    const upL = 22, upR = 122, upTop = 64;
    const smoke = paintChimney(pb, 96, 12, 50, 12, 'brick', winter);

    // 1st Floor: Warm Horizontal Oak Wood-Plank Siding + Fieldstone Footing!
    paintWoodPlankWall(pb, lowL, lowR, midY, groundY - 9, 'oak', { orient: 'horizontal', plankSize: 6, eaveShH: 7, seed: 31 });
    paintFieldstone(pb, lowL, lowR, groundY - 10, groundY, 32, true);
    paintBeamV(pb, lowL, midY, groundY - 10, 4, beam);
    paintBeamV(pb, lowR - 3, midY, groundY - 10, 4, beam);
    paintBeamV(pb, cx - 2, midY, groundY - 10, 3, beam);

    // Offset arched door on left-lower (doorCx = 51 -> dx = -21) + glowing parlor window
    const doorCx = 51;
    paintFlagstoneStoop(pb, doorCx, groundY, 16, 5, winter);
    paintArchedDoor(pb, doorCx, groundY - 34, groundY - 1, 10, {
      trimCol: '#f5ead4', trimHi: '#fff9eb', trimSh: '#c2b293'
    }, winter);
    paintCottageWindow(pb, 93, midY + 12, 8, 18, {
      shape: 'rect', frameCol: beam.sh, frameHi: beam.hi,
      shutterCol: '#8c5332', shutterHi: '#b37149', shutterDk: '#522c17',
      flowerbox: true, bloomCols: ['#ffe459', '#ff85a2', '#ffffff']
    }, winter);

    // 2nd Floor: JETTIED Overhanging Cream Half-Timbered Story on Carved Oak Corbel Brackets!
    paintPlasterWall(pb, upL, upR, upTop, midY - 1, wallPal, 5, 33);
    paintBeamH(pb, upL - 1, upR + 1, midY - 2, 4, beam);
    // Carved Oak Corbel Brackets supporting the jettied 2nd floor overhang!
    for (const bx of [upL + 2, upL + 10, upR - 13, upR - 5]) {
      pb.rect(bx, midY + 2, 4, 6, beam.mid);
      pb.rect(bx, midY + 2, 1, 6, beam.hi);
      pb.rect(bx + 1, midY + 8, 2, 3, beam.sh);
    }
    paintBeamV(pb, upL, upTop, midY - 2, 4, beam);
    paintBeamV(pb, upR - 3, upTop, midY - 2, 4, beam);
    paintBeamV(pb, cx - 1, upTop, midY - 2, 3, beam);
    paintBeamH(pb, upL, upR, upTop + 19, 2, beam);
    // Authentic Ponyville crisscrossed diagonal timber bracing on 2nd story flanks!
    paintBeamDiag(pb, upL + 4, midY - 3, upL + 14, upTop + 21, 2, beam);
    paintBeamDiag(pb, upL + 14, midY - 3, upL + 4, upTop + 21, 2, beam);
    paintBeamDiag(pb, upR - 4, midY - 3, upR - 14, upTop + 21, 2, beam);
    paintBeamDiag(pb, upR - 14, midY - 3, upR - 4, upTop + 21, 2, beam);

    // Twin Upper Shuttered Windows with overflowing flowerboxes!
    paintCottageWindow(pb, cx - 23, upTop + 12, 7, 16, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      shutterCol: '#598261', shutterHi: '#7aa881', shutterDk: '#34523a',
      flowerbox: true, bloomCols: ['#ffe459', '#ff7eb8', '#ffffff']
    }, winter);
    paintCottageWindow(pb, cx + 23, upTop + 12, 7, 16, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      shutterCol: '#598261', shutterHi: '#7aa881', shutterDk: '#34523a',
      flowerbox: true, bloomCols: ['#ff94c9', '#ffe159', '#a6e3ff']
    }, winter);

    // Steep Canon Golden-Honey Thatch Roof with upturned gable eaves!
    const roofTop = 14, roofBot = upTop + 5;
    paintThatchRoof(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(16 + Math.pow(f, 0.88) * 45);
      return { xL: cx - half, xR: cx + half };
    }, { seed: 37, winter, tiers: 4, tone: 'honey', upturn: true, upturnPx: 3 });

    // Little carved wooden roof-crest finial
    pb.rect(cx - 1, roofTop - 5, 2, 5, '#e8d8be');
    pb.ellipse(cx, roofTop - 6, 2, 2, '#f5c73d');

    pb.outline('#3d2515');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: 93, y: midY + 21, r: 22 },
        { x: cx - 23, y: upTop + 18, r: 20 },
        { x: cx + 23, y: upTop + 18, r: 20 }
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #4: `tudor_lavender` — Warm ivory-cream half-timbered cottage with
  // CYLINDRICAL LEFT TURRET crowned by a pointed golden-amber thatched cone,
  // arched oak door + brass knocker, thatched wing dormer! (~162×158)
  // -------------------------------------------------------------------------
  function buildCottageTudorLavender(winter) {
    const w = 162, h = 158;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 81, groundY = 146;
    drawShadow(ctx, cx, groundY + 2, 66, 12, 0.23);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#94613b', mid: '#6e4426', sh: '#4a2b15' };
    const wallPal = { hi: '#fffaf0', mid: '#f5ebd6', sh: '#d6c8ad', eave: '#e3d6bc' };

    const mainL = 52, mainR = 142, wallTop = 76;
    const smoke = paintChimney(pb, 114, 24, 60, 12, 'cobble', winter);

    // Main Right Cottage Wing: Cream plaster + crisscrossed oak half-timbering + cedar plank base strip
    paintPlasterWall(pb, mainL, mainR, wallTop, groundY - 9, wallPal, 6, 41);
    paintWoodPlankWall(pb, mainL, mainR, wallTop + 28, groundY - 10, 'cream', { orient: 'vertical', plankSize: 6, eaveShH: 2, seed: 43, nails: false });
    paintFieldstone(pb, mainL, mainR, groundY - 10, groundY, 42, true);
    paintBeamV(pb, mainR - 3, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, 108, wallTop, groundY - 10, 3, beam);
    paintBeamH(pb, mainL, mainR, wallTop + 26, 3, beam);
    paintBeamDiag(pb, 111, wallTop + 26, mainR - 4, wallTop + 4, 2, beam);

    // Arched Oak Door (doorCx = 82 -> dx = +1) + Brass Ring Knocker + Stone Stoop
    const doorCx = 82;
    paintFlagstoneStoop(pb, doorCx, groundY, 17, 5, winter);
    paintArchedDoor(pb, doorCx, groundY - 36, groundY - 1, 11, {
      trimCol: '#f5ead6', trimHi: '#ffffff', trimSh: '#c4b497', knocker: true, peepWindow: false
    }, winter);
    paintCottageWindow(pb, 124, wallTop + 12, 8, 20, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      flowerbox: true, bloomCols: ['#ff85c8', '#ffe459', '#99e0ff']
    }, winter);

    // Main Wing Aged Golden-Amber Thatch Roof with upturned eaves!
    const mainRoofTop = 32, mainRoofBot = wallTop + 6;
    paintThatchRoof(pb, mainRoofTop, mainRoofBot, (y) => {
      const f = (y - mainRoofTop) / (mainRoofBot - mainRoofTop);
      return { xL: Math.round(52 - f * 8), xR: Math.round(126 + f * 24) };
    }, { seed: 44, winter, tiers: 3, tone: 'amber', upturn: true, upturnPx: 3 });

    // CYLINDRICAL LEFT SIDE TURRET! (x: 21..61, warm cream timbered cylinder!)
    const turCx = 41, turHW = 20, turTop = 62;
    for (let y = turTop; y <= groundY - 9; y++) {
      for (let x = turCx - turHW; x <= turCx + turHW; x++) {
        const u = (x - turCx) / turHW;
        const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 3);
        const py = y + sag;
        if (py > groundY - 9) continue;
        let col = wallPal.mid;
        if (y < turTop + 6) col = wallPal.eave;
        else if (u < -0.45) col = wallPal.hi;
        else if (u > 0.42) col = wallPal.sh;
        pb.set(x, py, col);
      }
    }
    paintFieldstone(pb, turCx - turHW, turCx + turHW, groundY - 10, groundY + 1, 45, true);
    // Curved horizontal timber belt + vertical corner timbers on turret
    for (let x = turCx - turHW; x <= turCx + turHW; x++) {
      const u = (x - turCx) / turHW;
      const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 3);
      pb.rect(x, 102 + sag, 1, 3, u > 0.35 ? beam.sh : beam.mid);
    }
    paintBeamV(pb, turCx - turHW + 2, turTop + 2, groundY - 10, 3, beam);
    paintBeamV(pb, turCx + turHW - 4, turTop + 2, groundY - 10, 3, beam);
    // Tall slender turret arched window + flowerbox
    paintCottageWindow(pb, turCx, 74, 7, 21, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      flowerbox: true, bloomCols: ['#ff94d4', '#fff5b8', '#c799ff']
    }, winter);

    // Tall Pointed Golden-Amber Conical Thatched Turret Roof + Golden Finial!
    const spireTop = 12, spireBot = turTop + 6;
    paintThatchRoof(pb, spireTop, spireBot, (y) => {
      const f = (y - spireTop) / (spireBot - spireTop);
      const half = Math.round(3 + Math.pow(f, 0.90) * 25);
      return { xL: turCx - half, xR: turCx + half };
    }, { seed: 47, tiers: 4, tone: 'amber', ridge: false, winter, snowFrac: 0.56, upturn: true, upturnPx: 2 });
    // Gleaming golden turret spire finial
    pb.rect(turCx - 1, 5, 2, 8, '#f5c73d');
    pb.ellipse(turCx, 7, 2.5, 2.5, '#ffe678');
    pb.set(turCx - 1, 6, '#ffffff');

    pb.outline('#3d2515');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: turCx, y: 85, r: 22 },
        { x: 124, y: wallTop + 22, r: 22 }
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #5: `tudor_mint` — Cream-washed vertical wood-plank walls with
  // honey-oak timbering, pillowy golden-wheat thatch roof, sage-cream striped
  // window awning, climbing pink roses, brick chimney! (~152×142)
  // -------------------------------------------------------------------------
  function buildCottageTudorMint(winter) {
    const w = 152, h = 142;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 76, groundY = 130;
    drawShadow(ctx, cx, groundY + 2, 62, 11, 0.23);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#a37146', mid: '#805330', sh: '#59361d' };

    const wallL = 22, wallR = 130, wallTop = 66;
    const smoke = paintChimney(pb, 28, 16, 52, 12, 'brick', winter);

    paintWoodPlankWall(pb, wallL, wallR, wallTop, groundY - 9, 'cream', { orient: 'vertical', plankSize: 6, eaveShH: 6, seed: 51 });
    paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 52, true);
    paintBeamV(pb, wallL, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, wallR - 3, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, 82, wallTop, groundY - 10, 3, beam);
    paintBeamH(pb, wallL, wallR, wallTop + 24, 3, beam);

    // Wide Leaded Parlor Window on Left + Soft Sage-and-Cream Striped Awning!
    paintCottageWindow(pb, 52, wallTop + 20, 13, 19, {
      shape: 'rect', leaded: true, frameCol: beam.sh, frameHi: beam.hi,
      flowerbox: true, bloomCols: ['#ff85c2', '#fff0a6', '#ffffff']
    }, winter);
    paintAwning(pb, 34, 70, wallTop + 9, 10, '#6bb37c', '#fffdf8', winter);

    // Arched Door on Right-Center (doorCx = 106 -> dx = +30) + Semicircular Stone Stoop
    const doorCx = 106;
    paintFlagstoneStoop(pb, doorCx, groundY, 17, 5, winter);
    paintArchedDoor(pb, doorCx, groundY - 35, groundY - 1, 10, {
      trimCol: '#f5eedc', trimHi: '#ffffff', trimSh: '#c7bda6'
    }, winter);

    // Soft Curved Golden-Wheat Thatch Roof with softly upturned eaves!
    const roofTop = 20, roofBot = wallTop + 7;
    paintThatchRoof(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(32 + Math.pow(f, 0.62) * 37);
      return { xL: cx - half, xR: cx + half };
    }, { seed: 55, winter, tiers: 4, tone: 'wheat', upturn: true, upturnPx: 3 });

    // Climbing Pink Cherry-Rose Blossoms trailing up right timber & arching over doorway!
    paintVines(pb, [
      [wallR - 2, groundY - 6, wallR - 4, wallTop + 28, wallR - 10, wallTop + 6],
      [wallR - 8, wallTop + 18, doorCx, groundY - 40, doorCx - 14, groundY - 30],
      [wallL + 3, groundY - 8, wallL + 5, wallTop + 34, wallL + 8, wallTop + 12]
    ], 58, winter, ['#ff7eb8', '#ffa8d2', '#ffeef6']);

    pb.outline('#382618');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: 52, y: wallTop + 26, r: 26 },
        { x: doorCx, y: groundY - 24, r: 16 }
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #6: `cottage_bakery_brown` — Loving homage to Pony Town bakery ref
  // (`media_1796236869234_ea29cec6.jpg`!): warm cream-apricot walls, rich
  // chocolate-brown scalloped shingle roof with TWIN curved eyebrow dormers,
  // stone chimney, warm arched doorway + semicircular stone steps! (~168×148)
  // -------------------------------------------------------------------------
  function buildCottageBakeryBrown(winter) {
    const w = 168, h = 148;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 84, groundY = 136;
    drawShadow(ctx, cx, groundY + 2, 70, 12, 0.24);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#a86b42', mid: '#824d2c', sh: '#573119' };

    const wallL = 20, wallR = 148, wallTop = 74;
    const smoke = paintChimney(pb, 114, 14, 54, 14, 'cobble', winter);

    // Warm cream-apricot vertical plank/plaster cottage walls + cobblestone base!
    paintPlasterWall(pb, wallL, wallR, wallTop, groundY - 9, { hi: '#fff1db', mid: '#fae0be', sh: '#d9b791', eave: '#e6c8a5' }, 6, 61);
    paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 62, true);
    for (const px of [wallL, 76, wallR - 3]) paintBeamV(pb, px, wallTop, groundY - 10, 4, beam);
    paintBeamH(pb, wallL, wallR, wallTop + 2, 3, beam);

    // Wide Warm Glowing Display Window on Right + Visible Golden Artisan Bread Loaves & Apricot-Cream Awning!
    paintCottageWindow(pb, 114, wallTop + 19, 16, 19, {
      shape: 'rect', leaded: true, frameCol: '#704224', frameHi: '#ad7247',
      flowerbox: true, bloomCols: ['#ffaa33', '#ffe459', '#ff7052']
    }, winter);
    // Warm golden bakery loaves & buns peeking inside display window sill!
    pb.ellipse(106, wallTop + 34, 4, 2.2, '#c97b32'); pb.set(105, wallTop + 33, '#f7c86a');
    pb.ellipse(115, wallTop + 34, 3.5, 2.2, '#d98a38'); pb.set(114, wallTop + 33, '#ffe08a');
    pb.ellipse(123, wallTop + 34, 3, 2, '#e69945'); pb.set(122, wallTop + 33, '#fff0b8');
    paintAwning(pb, 91, 137, wallTop + 9, 10, '#f29446', '#fffaf0', winter);

    // Rich Chocolate-Brown Scalloped Shingle Roof (rounded pony-town bakery silhouette!)
    const roofTop = 24, roofBot = wallTop + 6;
    paintScallopedShingles(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const xL = Math.round(28 - Math.pow(f, 0.78) * 16);
      const xR = Math.round(138 + Math.pow(f, 0.78) * 18);
      return { xL, xR };
    }, SHINGLE_PALS.brown, { seed: 64, winter, cx });

    // TWIN CURVED EYEBROW DORMERS (left arched entry gable + right domed attic window!)
    // 1. Left Taller Arched Entry Gable Dormer curving straight into the warm arched doorway!
    const doorCx = 49;
    paintEyebrowDormer(pb, doorCx, 38, 86, 21, SHINGLE_PALS.brown, '#e89566', '#f7efe2', 66, winter, { window: false });
    // Cute round bakery emblem plaque with crisp golden croissant icon inside left gable arch!
    pb.ellipse(doorCx, 68, 6.5, 6.5, '#f7efe2');
    pb.ellipse(doorCx, 68, 5, 5, '#d98845');
    pb.ellipse(doorCx, 68, 3.2, 2.2, '#ffe082');
    pb.set(doorCx, 69, '#b8682c');
    pb.set(doorCx - 2, 68, '#b8682c'); pb.set(doorCx + 2, 68, '#b8682c');

    // Warm Arched Doorway + Semicircular Flagstone Steps!
    paintFlagstoneStoop(pb, doorCx, groundY, 20, 6, winter);
    paintArchedDoor(pb, doorCx, groundY - 37, groundY - 1, 11, {
      trimCol: '#f5ece0', trimHi: '#ffffff', trimSh: '#c7b8a5',
      doorHi: '#7d5034', doorMid: '#613c24', doorSh: '#472a18', peepWindow: false
    }, winter);

    // 2. Right Curved Eyebrow Attic Window Dormer with blooming golden flowerbox!
    paintEyebrowDormer(pb, 112, 42, 74, 17, SHINGLE_PALS.brown, '#fae0be', '#f7efe2', 68, winter, {
      window: true, flowerbox: true, bloomCols: ['#ffcf40', '#ff8c38', '#fff5b8']
    });

    // Subtle trailing vine peeking along roof corner like reference!
    paintVines(pb, [
      [wallL + 1, wallTop + 22, wallL + 4, wallTop + 6, wallL + 11, wallTop - 4]
    ], 69, winter, ['#ff7a45', '#ffd15c']);
    // Cute Wooden A-Frame Bakery Sidewalk Chalkboard Sign beside the Front Right Corner!
    pb.line(136, groundY, 139, groundY - 17, '#6b3e1f', 2);
    pb.line(146, groundY, 143, groundY - 17, '#6b3e1f', 2);
    pb.rect(136, groundY - 16, 11, 12, '#824d2c');
    pb.rect(137, groundY - 15, 9, 10, '#2b3836');
    pb.ellipse(141, groundY - 11, 3, 1.8, '#f5c259'); // tiny golden bread loaf sketch
    pb.rect(138, groundY - 7, 7, 1, '#fff5db');
    if (normalizeSeason(winter) === 'autumn') {
      drawPumpkin(pb, wallL + 10, groundY - 3, 4);
    }

    pb.outline('#331f16');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: 114, y: wallTop + 25, r: 28 },
        { x: 112, y: 64, r: 20 }
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #7: `cottage_rose_gable` — Wide butter-cream Ponyville family
  // farmhouse with TWO asymmetrical steep golden-honey thatched front gables,
  // crisscrossed oak half-timbering, honey-pine plank lower wainscot! (~172×152)
  // -------------------------------------------------------------------------
  function buildCottageRoseGable(winter) {
    const w = 172, h = 152;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 86, groundY = 140;
    drawShadow(ctx, cx, groundY + 2, 72, 12, 0.24);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#9c6840', mid: '#784c2b', sh: '#523018' };
    const wallPal = { hi: '#fff9e0', mid: '#f7ecc8', sh: '#d9cb9e', eave: '#e6d8ad' };

    const wallL = 20, wallR = 152, wallTop = 76;
    const smoke = paintChimney(pb, 84, 18, 56, 12, 'cobble', winter);

    // Wide butter-cream upper plaster + honey-pine plank lower wainscoting + cobblestone base
    paintPlasterWall(pb, wallL, wallR, wallTop, wallTop + 28, wallPal, 5, 71);
    paintWoodPlankWall(pb, wallL, wallR, wallTop + 27, groundY - 9, 'pine', { orient: 'horizontal', plankSize: 6, eaveShH: 3, seed: 74 });
    paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 72, true);
    for (const px of [wallL, 74, 102, wallR - 3]) paintBeamV(pb, px, wallTop, groundY - 10, 4, beam);
    paintBeamH(pb, wallL, wallR, wallTop + 26, 3, beam);
    // Crisscrossed diagonal half-timbering in flanking bays
    paintBeamDiag(pb, wallL + 4, wallTop + 26, wallL + 18, wallTop + 4, 2, beam);
    paintBeamDiag(pb, wallR - 4, wallTop + 26, wallR - 18, wallTop + 4, 2, beam);
    paintBeamDiag(pb, wallL + 4, groundY - 11, wallL + 18, wallTop + 29, 2, beam);
    paintBeamDiag(pb, wallR - 4, groundY - 11, wallR - 18, wallTop + 29, 2, beam);

    // Connecting Golden-Honey Thatch Saddle Roof behind the twin front gables!
    paintThatchRoof(pb, 30, wallTop + 5, (y) => {
      const f = (y - 30) / (wallTop - 25);
      return { xL: Math.round(38 - f * 20), xR: Math.round(134 + f * 20) };
    }, { seed: 73, winter, tiers: 3, tone: 'honey', upturn: true, upturnPx: 3 });

    // TWO ASYMMETRICAL STEEP GOLDEN-HONEY THATCHED FRONT GABLES! (Canon wide Ponyville homestead!)
    const drawFrontGable = (gcx, gTop, gBot, halfW, winY) => {
      // Thick golden-honey thatch gable hood with softly upturned verges
      paintThatchRoof(pb, gTop - 4, gBot + 2, (y) => {
        const f = (y - (gTop - 4)) / Math.max(1, gBot + 6 - gTop);
        const hW = Math.round(4 + f * (halfW + 6));
        return { xL: gcx - hW, xR: gcx + hW };
      }, { seed: 75 + gcx, tiers: 3, tone: 'honey', ridge: false, icicles: false, winter, snowFrac: 0.58, upturn: true, upturnPx: 2 });

      // Inner triangular warm-parchment gable wall with dense Ponyville half-timbering!
      for (let y = gTop + 6; y <= gBot; y++) {
        const f = (y - (gTop + 6)) / Math.max(1, gBot - (gTop + 6));
        const hW = Math.round(2 + f * (halfW - 2));
        for (let x = gcx - hW; x <= gcx + hW; x++) {
          const isBarge = Math.abs(x - gcx) >= hW - 3;
          pb.set(x, y, isBarge ? beam.mid : (y < gTop + 14 ? wallPal.eave : wallPal.mid));
        }
      }
      // Diagonal chevron & vertical stud half-timbering inside gable!
      paintBeamH(pb, gcx - halfW + 2, gcx + halfW - 2, gBot - 1, 3, beam);
      paintBeamV(pb, gcx - 1, gTop + 9, gBot - 2, 2, beam);
      paintBeamDiag(pb, gcx, gTop + 10, gcx - Math.floor(halfW * 0.65), gBot - 2, 2, beam);
      paintBeamDiag(pb, gcx, gTop + 10, gcx + Math.floor(halfW * 0.65), gBot - 2, 2, beam);
      // Glowing attic gable window
      paintCottageWindow(pb, gcx, winY, 6, 13, {
        shape: 'arch', frameCol: beam.sh, frameHi: beam.hi, sill: true
      }, winter);
    };

    drawFrontGable(50, 18, wallTop + 2, 29, 46);   // Tall grand left gable!
    drawFrontGable(126, 30, wallTop + 2, 25, 52);  // Cozy slightly lower right gable!

    // Center Arched Oak Door (doorCx = 89 -> dx = +3) tucked between twin gables + Stone Stoop
    const doorCx = 89;
    paintFlagstoneStoop(pb, doorCx, groundY, 17, 5, winter);
    paintArchedDoor(pb, doorCx, groundY - 35, groundY - 1, 10, {
      trimCol: '#f7edd4', trimHi: '#ffffff', trimSh: '#c9b893'
    }, winter);

    // Shuttered Ground Windows with Warm Woodland-Sage Shutters & Blooming Rose Windowboxes!
    paintCottageWindow(pb, 49, wallTop + 15, 8, 20, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      shutterCol: '#568560', shutterHi: '#78ab81', shutterDk: '#34573b',
      flowerbox: true, bloomCols: ['#ff598f', '#ff99bd', '#fff5b8']
    }, winter);
    paintCottageWindow(pb, 126, wallTop + 15, 8, 20, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      shutterCol: '#568560', shutterHi: '#78ab81', shutterDk: '#34573b',
      flowerbox: true, bloomCols: ['#ff598f', '#ffa3c7', '#ffe459']
    }, winter);

    pb.outline('#3d2515');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: 49, y: wallTop + 25, r: 24 },
        { x: 126, y: wallTop + 25, r: 24 },
        { x: 50, y: 53, r: 18 },
        { x: 126, y: 58, r: 18 }
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #8: `cottage_teal_bell` — Cream-washed wood-plank & oak-timbered
  // cottage with gracefully CONCAVE FLARING golden-wheat thatched bell roof,
  // thatched bay window & cute round thatched attic dormer! (~156×156)
  // -------------------------------------------------------------------------
  function buildCottageTealBell(winter) {
    const w = 156, h = 156;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 78, groundY = 144;
    drawShadow(ctx, cx, groundY + 2, 64, 11, 0.23);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#8c5d3b', mid: '#694227', sh: '#452815' };

    const wallL = 26, wallR = 130, wallTop = 80;
    const smoke = paintChimney(pb, 112, 26, 68, 12, 'cobble', winter);

    // Cream-washed vertical wood-plank walls + oak half-timbering + warm stone footing!
    paintWoodPlankWall(pb, wallL, wallR, wallTop, groundY - 9, 'cream', { orient: 'vertical', plankSize: 6, eaveShH: 7, seed: 81 });
    paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 82, true);
    paintBeamV(pb, wallL, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, wallR - 3, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, 74, wallTop, groundY - 10, 3, beam);
    paintBeamH(pb, wallL, wallR, wallTop + 22, 3, beam);
    paintBeamDiag(pb, wallL + 4, wallTop + 22, wallL + 16, wallTop + 4, 2, beam);

    // Arched Warm Oak Door on Left (doorCx = 50 -> dx = -28) + Semicircular Stone Steps
    const doorCx = 50;
    paintFlagstoneStoop(pb, doorCx, groundY, 17, 5, winter);
    paintArchedDoor(pb, doorCx, groundY - 36, groundY - 1, 10, {
      trimCol: '#f5ead4', trimHi: '#ffffff', trimSh: '#c4b393',
      doorHi: '#a66b3d', doorMid: '#87512a', doorSh: '#613619'
    }, winter);

    // Prominent Arched Bay Window projecting on Right with Leaded Panes & Thatched Hood!
    const bayCx = 104, bayTop = 94, bayBot = 130;
    pb.rect(bayCx - 18, bayBot, 37, 5, '#d4c8aa');
    pb.rect(bayCx - 16, bayBot + 5, 33, 3, '#b5a88b');
    pb.rect(bayCx - 19, bayTop, 39, bayBot - bayTop, '#fffaf0');
    pb.rect(bayCx + 15, bayTop, 5, bayBot - bayTop, '#dbd0b4');
    // Triple leaded glowing bay panes
    paintCottageWindow(pb, bayCx, bayTop + 4, 8, 24, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi, sill: false
    }, winter);
    paintCottageWindow(pb, bayCx - 13, bayTop + 8, 3, 20, {
      shape: 'rect', frameCol: beam.sh, frameHi: beam.hi, sill: false
    }, winter);
    paintCottageWindow(pb, bayCx + 13, bayTop + 8, 3, 20, {
      shape: 'rect', frameCol: beam.sh, frameHi: beam.hi, sill: false
    }, winter);
    // Curved golden-wheat thatched bay window rooflet!
    paintThatchRoof(pb, bayTop - 10, bayTop + 1, (y) => {
      const f = (y - (bayTop - 10)) / 11;
      const hw = Math.round(11 + f * 12);
      return { xL: bayCx - hw, xR: bayCx + hw };
    }, { seed: 85, tiers: 2, tone: 'wheat', ridge: false, icicles: false, winter, snowFrac: 0.55, upturn: true, upturnPx: 2 });

    // GRACEFULLY CONCAVE FLARING GOLDEN-WHEAT THATCHED BELL ROOF! (distinct sweeping Ponyville silhouette!)
    const roofTop = 14, roofBot = wallTop + 6;
    paintThatchRoof(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(12 + Math.pow(f, 1.48) * 56);
      return { xL: cx - half, xR: cx + half };
    }, { seed: 87, winter, tiers: 4, tone: 'wheat', upturn: true, upturnPx: 2 });

    // Carved wooden finial crowning the flared thatch peak!
    pb.rect(cx - 1, roofTop - 9, 2, 8, '#f5c73d');
    pb.ellipse(cx, roofTop - 9, 2.5, 2.5, '#ffe878');

    // Cozy Round Attic Dormer peeking from upper golden-wheat thatch slope!
    paintThatchDormer(pb, cx, 36, 62, 13, '#f5ead0', beam, {
      tone: 'wheat', style: 'eyebrow', windowShape: 'round', winHW: 6, winH: 12,
      flowerbox: false, seed: 89
    }, winter);

    pb.outline('#3d2515');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: bayCx, y: bayTop + 17, r: 28 },
        { x: cx, y: 53, r: 18 }
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #9: `cottage_amber_loft` — Warm CEDAR wood-plank farmhouse with a
  // broad golden-amber THATCHED GAMBREL roof, crisscrossed cream loft gable,
  // cozy wooden side loft balcony with flower pots, cobble chimney! (~164×154)
  // -------------------------------------------------------------------------
  function buildCottageAmberLoft(winter) {
    const w = 164, h = 154;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 82, groundY = 142;
    drawShadow(ctx, cx, groundY + 2, 66, 12, 0.23);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#a36b3f', mid: '#7d4d2a', sh: '#543017' };
    const wallPal = { hi: '#fff6de', mid: '#f5e7c6', sh: '#d6c49c', eave: '#e3d3ad' };

    const wallL = 26, wallR = 132, wallTop = 76;
    const smoke = paintChimney(pb, 24, 16, 64, 14, 'cobble', winter);

    // Lower Warm Cedar Horizontal Wood-Plank Siding + Fieldstone Base + Timber Corner Posts!
    paintWoodPlankWall(pb, wallL, wallR, wallTop, groundY - 9, 'cedar', { orient: 'horizontal', plankSize: 6, eaveShH: 6, seed: 91 });
    paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 92, true);
    paintBeamV(pb, wallL, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, wallR - 3, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, 80, wallTop, groundY - 10, 3, beam);
    paintBeamH(pb, wallL, wallR, wallTop + 26, 3, beam);

    // Arched Oak Door (doorCx = 56 -> dx = -26) + Curved Stone Stoop + Wide Paned Parlor Window
    const doorCx = 56;
    paintFlagstoneStoop(pb, doorCx, groundY, 17, 5, winter);
    paintArchedDoor(pb, doorCx, groundY - 36, groundY - 1, 10, {
      trimCol: '#f5ead4', trimHi: '#ffffff', trimSh: '#c7b89c'
    }, winter);
    paintCottageWindow(pb, 102, wallTop + 14, 10, 21, {
      shape: 'rect', leaded: true, frameCol: '#543017', frameHi: '#f5ead4',
      flowerbox: true, bloomCols: ['#ff7854', '#ffe14d', '#ffffff']
    }, winter);

    // BROAD AGED GOLDEN-AMBER THATCHED GAMBREL ROOF (distinct broken barn-cottage silhouette!)
    const roofTop = 18, roofBreak = 40, roofBot = wallTop + 6;
    const gCx = 79;
    paintThatchRoof(pb, roofTop, roofBot, (y) => {
      let half;
      if (y <= roofBreak) {
        const f = (y - roofTop) / (roofBreak - roofTop);
        half = Math.round(16 + f * 36); // gentle upper gambrel slope
      } else {
        const f = (y - roofBreak) / (roofBot - roofBreak);
        half = Math.round(52 + f * 14); // steep lower gambrel flank!
      }
      return { xL: gCx - half, xR: gCx + half };
    }, { seed: 95, winter, tiers: 4, tone: 'amber', upturn: true, upturnPx: 3 });

    // Front Gambrel Loft Half-Timbered Cream Gable Face (tucked cleanly inside the thatch outline!)
    for (let y = 30; y <= wallTop + 1; y++) {
      let half;
      if (y <= roofBreak + 4) {
        const f = (y - 30) / (roofBreak - 26);
        half = Math.round(3 + f * 26);
      } else {
        const f = (y - (roofBreak + 4)) / (wallTop + 1 - (roofBreak + 4));
        half = Math.round(29 + f * 12);
      }
      for (let x = gCx - half; x <= gCx + half; x++) {
        const edge = Math.abs(x - gCx) >= half - 2;
        pb.set(x, y, edge ? beam.mid : wallPal.mid);
      }
    }
    paintBeamH(pb, gCx - 40, gCx + 40, wallTop - 1, 3, beam);
    paintBeamDiag(pb, gCx - 24, roofBreak + 6, gCx - 38, wallTop - 2, 2, beam);
    paintBeamDiag(pb, gCx + 24, roofBreak + 6, gCx + 38, wallTop - 2, 2, beam);
    paintCottageWindow(pb, gCx, 46, 8, 19, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      flowerbox: true, bloomCols: ['#ff8552', '#ffe459']
    }, winter);

    // COZY WOODEN SIDE BALCONY PROTRUDING ON RIGHT LOFT WITH FLOWER POTS!
    const balX0 = wallR - 14, balX1 = 152, balY = 98;
    paintCottageWindow(pb, wallR - 7, balY - 20, 5, 18, { shape: 'arch', frameCol: beam.sh, frameHi: '#f5ead4', sill: false }, winter);
    paintBeamDiag(pb, wallR - 1, balY + 14, balX1 - 5, balY + 3, 3, beam);
    pb.rect(balX0, balY, balX1 - balX0 + 1, 5, beam.mid);
    pb.rect(balX0, balY, balX1 - balX0 + 1, 2, beam.hi);
    pb.rect(balX0, balY - 11, balX1 - balX0 + 1, 2, '#f5ead4');
    pb.rect(balX0, balY - 11, 2, 12, beam.mid);
    pb.rect(balX1 - 2, balY - 11, 3, 13, beam.mid);
    for (let bx = balX0 + 4; bx < balX1 - 2; bx += 5) pb.rect(bx, balY - 9, 2, 9, '#e6d8be');
    const sAmb = normalizeSeason(winter);
    if (sAmb === 'winter') pb.rect(balX0 + 1, balY - 13, balX1 - balX0 - 1, 2, '#ffffff');
    for (const px of [balX0 + 16, balX1 - 6]) {
      pb.rect(px - 2, balY - 5, 5, 5, '#c76842');
      pb.ellipse(px, balY - 7, 3, 2.5, sAmb === 'winter' ? '#4b7d65' : (sAmb === 'autumn' ? '#9e6b28' : '#459e40'));
      pb.set(px, balY - 8, sAmb === 'winter' ? '#ffffff' : (sAmb === 'autumn' ? '#f0be42' : '#ff7eb8'));
    }
    if (sAmb === 'autumn') drawPumpkin(pb, wallR - 14, groundY - 3, 4);

    pb.outline('#3d2412');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: 102, y: wallTop + 24, r: 24 },
        { x: gCx, y: 55, r: 22 },
        { x: wallR - 2, y: balY - 12, r: 16 }
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #10: `cottage_lilac_bay` — Warm parchment half-timbered & cedar
  // plank cottage featuring a PROTRUDING LEADED BAY WINDOW, golden-wheat
  // thatch roof + thatch dormer, crooked cobble chimney, peaked thatch hood! (~158×148)
  // -------------------------------------------------------------------------
  function buildCottageLilacBay(winter) {
    const w = 158, h = 148;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 79, groundY = 136;
    drawShadow(ctx, cx, groundY + 2, 65, 11, 0.23);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#94613b', mid: '#6e4426', sh: '#4a2b15' };
    const wallPal = { hi: '#fff9eb', mid: '#f7ecd6', sh: '#d9caa9', eave: '#e6d8ba' };

    const wallL = 22, wallR = 136, wallTop = 68;
    const smoke = paintChimney(pb, 112, 12, 54, 13, 'crooked', winter);

    // Warm parchment plaster upper + honey-pine horizontal plank wainscoting lower + stone base
    paintPlasterWall(pb, wallL, wallR, wallTop, wallTop + 28, wallPal, 6, 101);
    paintWoodPlankWall(pb, wallL, wallR, wallTop + 27, groundY - 9, 'pine', { orient: 'horizontal', plankSize: 6, eaveShH: 3, seed: 103 });
    paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 102, true);
    paintBeamV(pb, wallL, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, wallR - 3, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, 84, wallTop, groundY - 10, 3, beam);
    paintBeamH(pb, wallL, wallR, wallTop + 26, 3, beam);
    paintBeamDiag(pb, 87, wallTop + 26, wallR - 4, wallTop + 6, 2, beam);

    // Sweeping Golden-Wheat Thatch Roof with softly upturned curved eaves!
    const roofTop = 18, roofBot = wallTop + 6;
    paintThatchRoof(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const xL = Math.round(48 - Math.pow(f, 0.88) * 34);
      const xR = Math.round(108 + Math.pow(f, 0.92) * 36);
      return { xL, xR };
    }, { seed: 105, winter, tiers: 4, tone: 'wheat', upturn: true, upturnPx: 3 });

    // Cute Peaked Thatched Dormer overlooking the roof center-left!
    paintThatchDormer(pb, 74, 29, 64, 15, '#f7ecd6', beam, {
      tone: 'wheat', style: 'gable', seed: 107, winHW: 5, winH: 13,
      flowerbox: true, bloomCols: ['#ffe459', '#ff85c8']
    }, winter);

    // PROTRUDING 3-SIDED LEADED-GLASS BAY WINDOW on Left (x: 31..75)!
    const bayCx = 53, bayTop = 86, bayBot = 124;
    pb.fillPoly([[bayCx - 22, bayBot], [bayCx + 22, bayBot], [bayCx + 18, bayBot + 8], [bayCx - 18, bayBot + 8]], '#d6c4a0');
    pb.rect(bayCx - 22, bayBot, 45, 2, '#fff9eb');
    pb.rect(bayCx - 22, bayTop, 45, bayBot - bayTop, '#faf2df');
    pb.rect(bayCx - 22, bayTop, 5, bayBot - bayTop, '#fff9eb');
    pb.rect(bayCx + 18, bayTop, 5, bayBot - bayTop, '#d6c7a8');
    paintCottageWindow(pb, bayCx, bayTop + 4, 9, 26, { shape: 'rect', leaded: true, frameCol: beam.sh, frameHi: beam.hi, sill: false }, winter);
    paintCottageWindow(pb, bayCx - 15, bayTop + 6, 4, 24, { shape: 'rect', frameCol: beam.sh, frameHi: beam.hi, sill: false }, winter);
    paintCottageWindow(pb, bayCx + 15, bayTop + 6, 4, 24, { shape: 'rect', frameCol: beam.sh, frameHi: beam.hi, sill: false }, winter);
    const sLilac = normalizeSeason(winter);
    pb.rect(bayCx - 12, bayBot - 2, 25, 5, '#7a4b29');
    for (let fx = bayCx - 10; fx <= bayCx + 10; fx += 4) {
      pb.ellipse(fx, bayBot - 4, 2.5, 2, sLilac === 'winter' ? '#4b7a63' : (sLilac === 'autumn' ? '#966828' : '#40943d'));
      const fc = sLilac === 'winter' ? '#ffffff' : (sLilac === 'autumn' ? (fx % 8 === 0 ? '#f0be42' : '#d64b2e') : (fx % 8 === 0 ? '#ffe459' : '#ff85c8'));
      pb.rect(fx - 1, bayBot - 6, 2, 2, fc);
    }
    // Golden-wheat thatched mini hipped roof crowning the protruding bay window!
    paintThatchRoof(pb, bayTop - 11, bayTop + 1, (y) => {
      const f = (y - (bayTop - 11)) / 12;
      const hw = Math.round(12 + f * 13);
      return { xL: bayCx - hw, xR: bayCx + hw };
    }, { seed: 108, tiers: 2, tone: 'wheat', ridge: false, icicles: false, winter, snowFrac: 0.55, upturn: true, upturnPx: 2 });

    // Arched Door on Right (doorCx = 110 -> dx = +31) + Semicircular Stone Stoop + Peaked Thatch Door Hood!
    const doorCx = 110;
    paintFlagstoneStoop(pb, doorCx, groundY, 17, 5, winter);
    paintArchedDoor(pb, doorCx, groundY - 35, groundY - 1, 10, {
      trimCol: '#f5ead4', trimHi: '#ffffff', trimSh: '#c7b899'
    }, winter);
    paintThatchRoof(pb, groundY - 47, groundY - 36, (y) => {
      const f = (y - (groundY - 47)) / 11;
      const hw = Math.round(3 + f * 16);
      return { xL: doorCx - hw, xR: doorCx + hw };
    }, { seed: 109, tiers: 2, tone: 'wheat', ridge: false, icicles: false, winter, snowFrac: 0.55, upturn: true, upturnPx: 1 });
    pb.line(doorCx, groundY - 47, doorCx - 18, groundY - 36, beam.hi, 2);
    pb.line(doorCx, groundY - 47, doorCx + 18, groundY - 36, beam.sh, 2);

    pb.outline('#3d2515');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: bayCx, y: bayTop + 17, r: 30 },
        { x: doorCx, y: groundY - 24, r: 16 },
        { x: 74, y: 50, r: 16 }
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #11: `cottage_sage_vine` — Cozy woodland cottage with warm OAK
  // wood-plank & parchment walls, AGED GOLDEN-AMBER THATCHED ROOF draped with
  // lush flowering vines, central thatched gable dormer & round porthole! (~154×148)
  // -------------------------------------------------------------------------
  function buildCottageSageVine(winter) {
    const w = 154, h = 148;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 77, groundY = 136;
    drawShadow(ctx, cx, groundY + 2, 62, 11, 0.23);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#8c623d', mid: '#694629', sh: '#472e19' };

    const wallL = 24, wallR = 130, wallTop = 70;
    const smoke = paintChimney(pb, 102, 16, 56, 13, 'cobble', winter);

    // Warm cream-parchment upper + warm oak horizontal wood-plank lower + high cobblestone footing!
    paintPlasterWall(pb, wallL, wallR, wallTop, wallTop + 26, { hi: '#faf7e6', mid: '#f0ebd1', sh: '#d1caa8', eave: '#ded8b8' }, 6, 111);
    paintWoodPlankWall(pb, wallL, wallR, wallTop + 26, groundY - 11, 'oak', { orient: 'horizontal', plankSize: 6, eaveShH: 3, seed: 113 });
    paintFieldstone(pb, wallL, wallR, groundY - 12, groundY, 112, true);
    paintBeamV(pb, wallL, wallTop, groundY - 12, 4, beam);
    paintBeamV(pb, wallR - 3, wallTop, groundY - 12, 4, beam);
    paintBeamV(pb, cx - 17, wallTop, groundY - 12, 3, beam);
    paintBeamV(pb, cx + 15, wallTop, groundY - 12, 3, beam);
    paintBeamH(pb, wallL, wallR, wallTop + 26, 3, beam);

    paintFlagstoneStoop(pb, cx, groundY, 18, 5, winter);
    paintArchedDoor(pb, cx, groundY - 36, groundY - 1, 11, {
      trimCol: '#ebe4cb', trimHi: '#faf7e6', trimSh: '#bdb599'
    }, winter);

    paintCottageWindow(pb, wallL + 17, wallTop + 13, 7, 17, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      flowerbox: true, bloomCols: ['#ffe459', '#ff94c9', '#ffffff']
    }, winter);
    paintCottageWindow(pb, wallR - 17, wallTop + 13, 7, 17, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      flowerbox: true, bloomCols: ['#ff8cc6', '#ffe878', '#b8e8ff']
    }, winter);

    // Rich Aged Golden-Amber Thatch Roof with softly upturned eaves!
    const roofTop = 18, roofBot = wallTop + 5;
    paintThatchRoof(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(20 + Math.pow(f, 0.88) * 46);
      return { xL: cx - half, xR: cx + half };
    }, { seed: 114, winter, tiers: 4, tone: 'amber', upturn: true, upturnPx: 3 });

    // Central Peaked Thatched Dormer with Glowing Round Attic Porthole Window!
    paintThatchDormer(pb, cx, 29, 68, 18, '#f0ebd1', beam, {
      tone: 'amber', style: 'gable', windowShape: 'round', winHW: 7, winH: 14,
      flowerbox: false, seed: 117
    }, winter);

    // LUSH FLOWERING VINES CASCADING RIGHT OVER THE GOLDEN THATCH & FRAMING THE ARCHED DOOR!
    paintVines(pb, [
      [cx - 24, 32, cx - 34, 52, cx - 46, 78],
      [cx - 44, 62, cx - 50, 82, cx - 44, 108],
      [cx + 22, 34, cx + 36, 56, cx + 48, 84],
      [cx - 15, groundY - 4, cx - 16, groundY - 28, cx, groundY - 40],
      [cx + 15, groundY - 4, cx + 16, groundY - 28, cx, groundY - 40]
    ], 119, winter, ['#ff85c2', '#ffe459', '#ffffff', '#d499ff']);

    pb.outline('#382414');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: wallL + 17, y: wallTop + 18, r: 22 },
        { x: wallR - 17, y: wallTop + 18, r: 22 },
        { x: cx, y: 52, r: 20 }
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #12: `cottage_sun_stucco` — Tall 2-story Ponyville timber-framed
  // jettied house! Honey-pine wood-plank 1st floor, crisscrossed cream-parchment
  // overhanging 2nd floor + French balcony, golden-honey thatched roof! (~154×166)
  // -------------------------------------------------------------------------
  function buildCottageSunStucco(winter) {
    const w = 154, h = 166;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 77, groundY = 154;
    drawShadow(ctx, cx, groundY + 2, 62, 11, 0.23);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#9e683d', mid: '#784a27', sh: '#4f2e15' };
    const wallPal = { hi: '#fff9e0', mid: '#faf0cc', sh: '#dbd0a2', eave: '#e8dcaf' };

    const lowL = 27, lowR = 127, upL = 22, upR = 132, wallTop = 60, midY = 106;
    const smoke = paintChimney(pb, 108, 12, 42, 12, 'brick', winter);

    // 1st Floor: Warm Honey-Pine Horizontal Wood-Plank Walls + Fieldstone Plinth!
    paintWoodPlankWall(pb, lowL, lowR, midY, groundY - 9, 'pine', { orient: 'horizontal', plankSize: 6, eaveShH: 6, seed: 121 });
    paintFieldstone(pb, lowL, lowR, groundY - 10, groundY, 122, true);
    paintBeamV(pb, lowL, midY, groundY - 10, 4, beam);
    paintBeamV(pb, lowR - 3, midY, groundY - 10, 4, beam);

    // 2nd Floor: Overhanging Jettied Cream-Parchment Half-Timbered Story on Oak Brackets!
    paintPlasterWall(pb, upL, upR, wallTop, midY - 1, wallPal, 6, 123);
    paintBeamH(pb, upL - 1, upR + 1, midY - 2, 4, beam);
    for (const bx of [upL + 2, upL + 10, upR - 13, upR - 5]) {
      pb.rect(bx, midY + 2, 4, 5, beam.mid);
      pb.rect(bx, midY + 2, 1, 5, beam.hi);
      pb.rect(bx + 1, midY + 7, 2, 3, beam.sh);
    }
    paintBeamV(pb, upL, wallTop, midY - 2, 4, beam);
    paintBeamV(pb, upR - 3, wallTop, midY - 2, 4, beam);
    paintBeamV(pb, cx - 16, wallTop, midY - 2, 3, beam);
    paintBeamV(pb, cx + 14, wallTop, midY - 2, 3, beam);
    // Crisscrossed diagonal Ponyville oak timber braces on 2nd floor side bays
    paintBeamDiag(pb, upL + 4, midY - 3, cx - 16, wallTop + 6, 2, beam);
    paintBeamDiag(pb, upR - 4, midY - 3, cx + 17, wallTop + 6, 2, beam);

    // Ground Floor Arched Door (doorCx = cx = 77 -> dx = 0) + Semicircular Stone Stoop + Shuttered Windows
    paintFlagstoneStoop(pb, cx, groundY, 18, 5, winter);
    paintArchedDoor(pb, cx, groundY - 35, groundY - 1, 10, {
      trimCol: '#faf0d4', trimHi: '#ffffff', trimSh: '#c9bc99',
      doorHi: '#9e6238', doorMid: '#804c28', doorSh: '#5c3318'
    }, winter);
    paintCottageWindow(pb, lowL + 17, midY + 11, 7, 19, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      shutterCol: '#568560', shutterHi: '#78ab81', shutterDk: '#34573b',
      flowerbox: true, bloomCols: ['#ff5964', '#ffe459', '#ffffff']
    }, winter);
    paintCottageWindow(pb, lowR - 17, midY + 11, 7, 19, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      shutterCol: '#568560', shutterHi: '#78ab81', shutterDk: '#34573b',
      flowerbox: true, bloomCols: ['#ff5964', '#ff9f43', '#ffffff']
    }, winter);

    // 2nd Floor: Flanking Shuttered Windows + Central Arched French Balcony Door + Wrought-Iron Railing!
    paintCottageWindow(pb, upL + 19, wallTop + 12, 6, 17, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      shutterCol: '#568560', shutterHi: '#78ab81', shutterDk: '#34573b', sill: true
    }, winter);
    paintCottageWindow(pb, upR - 19, wallTop + 12, 6, 17, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      shutterCol: '#568560', shutterHi: '#78ab81', shutterDk: '#34573b', sill: true
    }, winter);
    paintCottageWindow(pb, cx, wallTop + 10, 10, 32, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi, sill: false
    }, winter);
    pb.rect(cx - 1, wallTop + 14, 2, 26, beam.sh);
    // Carved timber-and-stone balcony ledge + wrought-iron railing!
    pb.rect(cx - 18, midY - 2, 37, 4, '#ede4ce');
    pb.rect(cx - 17, midY + 2, 35, 2, '#b8ae99');
    pb.rect(cx - 17, midY - 13, 35, 2, '#323540');
    for (let bx = cx - 16; bx <= cx + 16; bx += 4) {
      pb.rect(bx, midY - 11, 1, 9, '#323540');
      if (bx < cx + 14 && ((bx - cx) % 8 === 0)) {
        pb.set(bx + 2, midY - 7, '#4c5163');
      }
    }
    if (normalizeSeason(winter) === 'winter') pb.rect(cx - 16, midY - 14, 33, 2, '#ffffff');

    // Lush Golden-Honey Thatch Roof with thick upturned curved eaves!
    const roofTop = 18, roofBot = wallTop + 5;
    paintThatchRoof(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(30 + Math.sin(f * Math.PI * 0.54) * 38 + f * 3);
      return { xL: cx - half, xR: cx + half };
    }, { seed: 126, winter, tiers: 4, tone: 'honey', upturn: true, upturnPx: 3 });

    pb.outline('#3d2515');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: lowL + 17, y: midY + 20, r: 22 },
        { x: lowR - 17, y: midY + 20, r: 22 },
        { x: cx, y: wallTop + 26, r: 26 },
        { x: upL + 19, y: wallTop + 20, r: 18 },
        { x: upR - 19, y: wallTop + 20, r: 18 }
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #13: `cottage_cobble_mill` — Textured warm river-fieldstone 1st
  // floor + half-timber cream 2nd floor, steep russet-brown shingled roof,
  // arched heavy oak doorway + hanging iron lantern! (~160×160)
  // -------------------------------------------------------------------------
  function buildCottageCobbleMill(winter) {
    const w = 160, h = 160;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 80, groundY = 148;
    drawShadow(ctx, cx, groundY + 2, 66, 12, 0.24);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#945d39', mid: '#6e4226', sh: '#4a2915' };

    const wallL = 22, wallR = 138, midY = 104, upTop = 68;
    const smoke = paintChimney(pb, 24, 14, 58, 14, 'cobble', winter);

    // ENTIRE 1ST FLOOR: Rich Textured Warm River-Fieldstone Masonry!
    paintFieldstone(pb, wallL, wallR, midY, groundY, 131, true);
    // Cast shadow right underneath the 2nd-floor timber sill
    pb.rect(wallL, midY, wallR - wallL + 1, 3, '#6e6457');

    // Arched Heavy Oak Doorway with Stone Voussoir Arch + Semicircular Stone Steps + Hanging Lantern!
    const doorCx = 56;
    paintFlagstoneStoop(pb, doorCx, groundY, 18, 5, winter);
    paintArchedDoor(pb, doorCx, groundY - 36, groundY - 1, 11, {
      stoneArch: true, trimW: 4, doorHi: '#855332', doorMid: '#6b4024', doorSh: '#4d2c17'
    }, winter);
    const lanternGlow = paintHangingLantern(pb, doorCx + 15, groundY - 30, 1);

    // Ground stone-framed cozy leaded window on right
    paintCottageWindow(pb, 112, midY + 12, 9, 18, {
      shape: 'arch', frameCol: '#5c544b', frameHi: '#cfc5b4',
      flowerbox: true, bloomCols: ['#ff9f43', '#ffe459', '#ff708d']
    }, winter);

    // 2ND FLOOR: Half-Timbered Warm Cream Plaster + X-Bracing + Twin Glowing Windows!
    paintPlasterWall(pb, wallL + 2, wallR - 2, upTop, midY - 1, { hi: '#fff9e6', mid: '#f5ebd1', sh: '#d6caa8', eave: '#e3d8b8' }, 6, 133);
    paintBeamH(pb, wallL - 1, wallR + 1, midY - 3, 4, beam);
    for (const px of [wallL + 2, cx - 1, wallR - 5]) paintBeamV(pb, px, upTop, midY - 3, 4, beam);
    paintBeamDiag(pb, wallL + 6, midY - 4, wallL + 18, upTop + 6, 2, beam);
    paintBeamDiag(pb, wallR - 6, midY - 4, wallR - 18, upTop + 6, 2, beam);

    paintCottageWindow(pb, 52, upTop + 12, 8, 16, {
      shape: 'rect', leaded: true, frameCol: beam.sh, frameHi: beam.hi,
      flowerbox: true, bloomCols: ['#ff7854', '#ffe459', '#ffffff']
    }, winter);
    paintCottageWindow(pb, 108, upTop + 12, 8, 16, {
      shape: 'rect', leaded: true, frameCol: beam.sh, frameHi: beam.hi,
      flowerbox: true, bloomCols: ['#ffe159', '#ff85a2', '#ffffff']
    }, winter);

    // Steep Russet-Brown Scalloped Shingle Roof (distinct jerkinhead/clipped-peak hipped silhouette!)
    const roofTop = 14, roofBot = upTop + 4;
    paintScallopedShingles(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      // Clipped hipped upper shoulder widening steeply down to generous eaves!
      const half = f < 0.25
        ? Math.round(24 + (f / 0.25) * 20)
        : Math.round(44 + ((f - 0.25) / 0.75) * 26);
      return { xL: cx - half, xR: cx + half };
    }, SHINGLE_PALS.russet, { seed: 136, winter, cx });

    pb.outline('#3b2217');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: 112, y: midY + 21, r: 22 },
        { x: 52, y: upTop + 18, r: 22 },
        { x: 108, y: upTop + 18, r: 22 },
        lanternGlow
      ],
      smokePoints: [smoke]
    };
  }

  // -------------------------------------------------------------------------
  // COTTAGE #14: `cottage_periwinkle_arch` — Warm cream-washed horizontal plank
  // & oak-timbered storybook cottage, lush golden-honey thatched roof with curved
  // eyebrow thatch attic dormer, ornate arched oak doorway + twin topiaries &
  // TWIN red-brick chimneys! (~162×150)
  // -------------------------------------------------------------------------
  function buildCottagePeriwinkleArch(winter) {
    const w = 162, h = 150;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 81, groundY = 138;
    drawShadow(ctx, cx, groundY + 2, 68, 12, 0.23);
    const pb = new PixelBuf(w, h);
    const beam = { hi: '#9c6840', mid: '#784c2b', sh: '#523018' };

    const wallL = 22, wallR = 140, wallTop = 72;
    // TWIN Warm Red-Brick Chimneys flanking the ridge!
    const smokeL = paintChimney(pb, 36, 14, 52, 12, 'brick', winter);
    const smokeR = paintChimney(pb, 114, 14, 52, 12, 'brick', winter);

    paintWoodPlankWall(pb, wallL, wallR, wallTop, groundY - 9, 'cream', { orient: 'horizontal', plankSize: 6, eaveShH: 6, seed: 141 });
    paintFieldstone(pb, wallL, wallR, groundY - 10, groundY, 142, true);
    // Warm oak half-timber corner pilasters & mid-wall sill beam
    paintBeamV(pb, wallL, wallTop, groundY - 10, 4, beam);
    paintBeamV(pb, wallR - 3, wallTop, groundY - 10, 4, beam);
    paintBeamH(pb, wallL, wallR, wallTop + 28, 3, beam);

    // Ornate Cream-Trimmed Arched Doorway (doorCx = cx = 81 -> dx = 0) + Semicircular Stone Stoop
    paintFlagstoneStoop(pb, cx, groundY, 19, 5, winter);
    paintArchedDoor(pb, cx, groundY - 38, groundY - 1, 11, {
      trimW: 4, trimCol: '#f5efe0', trimHi: '#ffffff', trimSh: '#c7beab',
      doorHi: '#a66b3d', doorMid: '#855029', doorSh: '#5e3518', knocker: true
    }, winter);
    // Cream keystone accent at top of arched doorway!
    pb.rect(cx - 2, groundY - 43, 5, 4, '#ffffff');
    pb.rect(cx - 2, groundY - 39, 5, 1, '#c7beab');

    // Twin Potted Manicured Boxwood Topiaries flanking the ornate arched doorway!
    paintTopiary(pb, cx - 22, groundY, winter);
    paintTopiary(pb, cx + 22, groundY, winter);

    // Glowing Arched Side Windows with Warm Honey-Oak Shutters & Blooming Flowerboxes!
    paintCottageWindow(pb, wallL + 19, wallTop + 12, 7, 19, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      shutterCol: '#b87d48', shutterHi: '#d99e66', shutterDk: '#734924',
      flowerbox: true, bloomCols: ['#ff8cc6', '#ffe459', '#94d9ff']
    }, winter);
    paintCottageWindow(pb, wallR - 19, wallTop + 12, 7, 19, {
      shape: 'arch', frameCol: beam.sh, frameHi: beam.hi,
      shutterCol: '#b87d48', shutterHi: '#d99e66', shutterDk: '#734924',
      flowerbox: true, bloomCols: ['#ffe459', '#ff8cc6', '#ffffff']
    }, winter);

    // Lush Golden-Honey Thatched Roof curving smoothly across width with upturned eaves!
    const roofTop = 20, roofBot = wallTop + 7;
    paintThatchRoof(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(32 + Math.sin(f * Math.PI * 0.55) * 38 + f * 4);
      return { xL: cx - half, xR: cx + half };
    }, { seed: 145, winter, tiers: 4, tone: 'honey', upturn: true, upturnPx: 3 });

    // Curved Eyebrow Thatch Attic Dormer arched right in the center of the golden straw roof!
    paintThatchDormer(pb, cx, 32, 66, 20, '#f5ead0', beam, {
      tone: 'honey', style: 'eyebrow', seed: 148, winHW: 7, winH: 15,
      trimCol: '#fffdf7', flowerbox: true, bloomCols: ['#ff8cc6', '#ffe459']
    }, winter);

    pb.outline('#3d2515');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: wallL + 19, y: wallTop + 21, r: 22 },
        { x: wallR - 19, y: wallTop + 21, r: 22 },
        { x: cx, y: 56, r: 20 }
      ],
      smokePoints: [smokeL, smokeR]
    };
  }

  return {
    buildCottageTudorCream,
    buildCottageTudorPeach,
    buildCottageTudorBlue,
    buildCottageTudorLavender,
    buildCottageTudorMint,
    buildCottageBakeryBrown,
    buildCottageRoseGable,
    buildCottageTealBell,
    buildCottageAmberLoft,
    buildCottageLilacBay,
    buildCottageSageVine,
    buildCottageSunStucco,
    buildCottageCobbleMill,
    buildCottagePeriwinkleArch
  };
})();
