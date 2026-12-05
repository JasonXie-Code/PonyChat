const PonyvilleLandmarkHomes = (function () {
  'use strict';

  const {
    normalizeSeason, makeCanvas, PixelBuf, drawShadow, drawArchedWindow,
    oakBarkShade, fillPainterlyCanopy, drawSparkle, drawPumpkin,
    buildWavingFlagPatch, buildSparklePatch, buildFlamePatch
  } = PonyvilleSpriteTools;

  // =========================================================================
  // M6 HOME #1: GOLDEN OAK LIBRARY (Twilight Sparkle — S1–S3 ONLY!)
  // Faithfully hand-crafted MLP:FiM S1–S3 exterior:
  // - Organic curved gnarled oak trunk + sprawling asymmetric buttress roots
  // - Raised grassy mound + curved wooden porch steps + cozy porch lantern
  // - Recessed pale-trimmed arched oak door with carved golden candlestick
  // - Organic storybook arched windows with warm bookshelves visible inside
  // - Left curved bough holding swinging open-book sign & golden beehive
  // - Right curved bough holding wooden balcony + brass stargazing telescope
  // - Sculpted painterly multi-layered Golden Oak canopy with visible interior
  //   twisting oak boughs, upper canopy attic window + tiny balcony & spire!
  // =========================================================================
  function buildGoldenOakLibrary(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 308, h = 324;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 154, groundY = 304;
    drawShadow(ctx, cx, groundY + 2, 124, 22, 0.25);

    const oakPal = spring
      ? { hi: '#c6fa7a', hi2: '#96e65c', mid: '#63c449', sh: '#3f9638', deep: '#26632a', wMid: '#4f8c6c', wSh: '#346954', wDeep: '#1f4539' }
      : (autumn
        ? { hi: '#ffe56b', hi2: '#f5b83b', mid: '#e67e28', sh: '#c24722', deep: '#802617', wMid: '#4f8c6c', wSh: '#346954', wDeep: '#1f4539' }
        : { hi: '#a6eb67', hi2: '#7fd453', mid: '#54b044', sh: '#368236', deep: '#21572b', wMid: '#4f8c6c', wSh: '#346954', wDeep: '#1f4539' });
    const oakBackPal = spring
      ? { hi: '#78cf52', hi2: '#5bb543', mid: '#3f9137', sh: '#2b6e2d', deep: '#1c4d23', wMid: '#3f735b', wSh: '#2b5747', wDeep: '#1b3b32' }
      : (autumn
        ? { hi: '#e39030', hi2: '#c96224', mid: '#a33c1e', sh: '#7a2518', deep: '#521612', wMid: '#3f735b', wSh: '#2b5747', wDeep: '#1b3b32' }
        : { hi: '#64b848', hi2: '#4ea13c', mid: '#388234', sh: '#28632b', deep: '#1b4722', wMid: '#3f735b', wSh: '#2b5747', wDeep: '#1b3b32' });
    const oakOutline = winter ? '#2b4a5e' : (autumn ? '#4a1a12' : '#183d20');

    // LAYER 1: Deep Back Foliage (creates true 3D canopy volume behind twisting boughs!)
    const backCanopy = new PixelBuf(w, h);
    const backClusters = [
      { x: cx - 96, y: 128, rx: 38, ry: 30, z: 0, lobes: 7 },
      { x: cx + 96, y: 126, rx: 38, ry: 30, z: 0, lobes: 7 },
      { x: cx - 56, y: 138, rx: 46, ry: 30, z: 0, lobes: 8 },
      { x: cx + 56, y: 138, rx: 46, ry: 30, z: 0, lobes: 8 },
      { x: cx,      y: 132, rx: 58, ry: 34, z: 0, lobes: 9 },
      { x: cx - 78, y: 84,  rx: 42, ry: 32, z: 1, lobes: 7 },
      { x: cx + 80, y: 86,  rx: 42, ry: 32, z: 1, lobes: 7 }
    ];
    fillPainterlyCanopy(backCanopy, backClusters, oakBackPal, 31, season, { x0: 6, x1: w - 6, y0: 28, y1: 184 });
    backCanopy.outline(oakOutline);

    // LAYER 2: Organic Curved Gnarled Oak Trunk, Buttress Roots, Twisting Boughs & Details!
    const pb = new PixelBuf(w, h);

    // Layer 2 starts directly with the gnarled roots & curved wooden steps (no baked flat grass slab — blends naturally onto the map ground & footpath!)

    // Thick gnarled rear roots curving gracefully concave down into the grassy mound!
    pb.bezierBranch(cx - 40, 266, cx - 56, 290, cx - 96, 296, 14, 6, oakBarkShade);
    pb.bezierBranch(cx + 40, 266, cx + 58, 290, cx + 98, 296, 14, 6, oakBarkShade);

    // Main curved organic Golden Oak trunk (y: 112..294) — leans gracefully like the MLP cartoon!
    for (let y = 112; y <= 294; y++) {
      const f = (y - 112) / 182; // 0 = upper crown fork, 1 = root base
      // Gentle living S-sway (slight lean left near middle, grounded broad base)
      const sway = Math.sin(f * Math.PI * 1.15) * -6 + (1 - f) * -3;
      // Waist around f=0.45, graceful flare up into crown limbs AND dramatic root flare at bottom!
      const topFlare = f < 0.25 ? Math.pow((0.25 - f) / 0.25, 1.5) * 18 : 0;
      const rootFlare = f > 0.62 ? Math.pow((f - 0.62) / 0.38, 1.65) * 32 : 0;
      const halfL = Math.round(44 + f * 11 + topFlare + rootFlare);
      const halfR = Math.round(42 + f * 13 + topFlare * 0.85 + rootFlare * 1.06);
      const cX = cx + sway;
      for (let x = Math.round(cX - halfL); x <= Math.round(cX + halfR); x++) {
        const dx = x - cX;
        // Organic scalloped root-arches meeting grass at bottom
        if (y > 276 && Math.abs(dx) > 22) {
          const rWave = Math.sin(dx * 0.16 + 0.5) * 6 + Math.cos(dx * 0.08) * 3;
          if (y > 290 + rWave) continue;
        }
        const rel = dx < 0 ? dx / halfL : dx / halfR;
        // Flowing curved bark ridges following trunk contours!
        const flow = dx * 0.28 + Math.sin(y * 0.055) * 2.2;
        const ridge = Math.sin(flow) + Math.sin(flow * 2.1 + y * 0.04) * 0.35;
        let col = '#84542f';
        if (rel < -0.58) col = ridge > -0.15 ? '#b37e50' : '#99663c';
        else if (rel < -0.22) col = ridge > 0.2 ? '#a16e42' : '#8a5933';
        else if (rel > 0.56) col = ridge < 0.05 ? '#4a2a13' : '#5e371b';
        else if (rel > 0.24) col = ridge < -0.2 ? '#5c361a' : '#734625';
        else {
          if (ridge < -0.68) col = '#5e381c';
          else if (ridge > 0.65) col = '#9c6a40';
          else col = '#82522e';
        }
        // Dark under-canopy cast shadow across upper trunk
        if (y < 146 && rel > -0.55) {
          col = rel > 0.25 ? '#472812' : '#633b1d';
        }
        pb.set(x, y, col);
      }
    }

    // Prominent foreground gnarled buttress roots curving CONCAVE downward & curling smoothly into earth!
    pb.bezierBranch(cx - 32, 260, cx - 44, 291, cx - 80, 298, 12, 5.5, oakBarkShade);
    pb.bezierBranch(cx + 34, 262, cx + 46, 292, cx + 82, 298, 12, 5.5, oakBarkShade);
    pb.bezierBranch(cx - 50, 278, cx - 68, 295, cx - 104, 298, 8.5, 4, oakBarkShade);
    pb.bezierBranch(cx + 50, 278, cx + 70, 295, cx + 106, 298, 8.5, 4, oakBarkShade);

    // Massive visible twisting oak boughs branching out left, right, and UP into the canopy!
    // Left lower limb (supports the hanging open-book sign!)
    pb.bezierBranch(cx - 40, 204, cx - 76, 198, cx - 104, 188, 11, 5, oakBarkShade);
    // Left upper-mid limb (supports the golden beehive!)
    pb.bezierBranch(cx - 38, 152, cx - 78, 144, cx - 112, 128, 13, 6, oakBarkShade);
    // Right curving balcony limb (supports Twilight's wooden balcony!)
    pb.bezierBranch(cx + 36, 194, cx + 76, 188, cx + 108, 174, 12, 6, oakBarkShade);
    // Twisting upper canopy interior limbs (visibly peek through gaps in the foliage!)
    pb.bezierBranch(cx - 28, 136, cx - 64, 108, cx - 92, 86, 14, 5, oakBarkShade);
    pb.bezierBranch(cx + 26, 136, cx + 62, 106, cx + 92, 84, 14, 5, oakBarkShade);
    pb.bezierBranch(cx - 8,  128, cx - 22, 88,  cx - 38, 56, 12, 4, oakBarkShade);
    pb.bezierBranch(cx + 12, 128, cx + 26, 92,  cx + 42, 62, 11, 4, oakBarkShade);

    // Mossy tufts / snow drifts / autumn leaves & tiny wildflowers nestled between roots
    for (const [rx, ry] of [[cx - 72, 294], [cx - 44, 297], [cx + 46, 297], [cx + 74, 294]]) {
      const rDark = winter ? '#e3f3fc' : (autumn ? '#a67b32' : (spring ? '#56b847' : '#4a9e3e'));
      const rLit  = winter ? '#ffffff' : (autumn ? '#d9aa4c' : (spring ? '#96e868' : '#7fd453'));
      pb.ellipse(rx, ry, 9, 4, rDark);
      pb.ellipse(rx - 1, ry - 1, 6, 2.5, rLit);
      if (spring) {
        pb.rect(rx - 4, ry - 2, 2, 2, '#ff8cc8');
        pb.rect(rx + 2, ry - 2, 2, 2, '#ffe859');
        pb.set(rx, ry - 3, '#fff0f7');
      } else if (autumn) {
        pb.rect(rx - 4, ry - 1, 2, 1, '#d64b2e');
        pb.rect(rx + 2, ry - 2, 2, 1, '#f0be42');
        pb.set(rx, ry, '#e67e28');
      } else if (!winter) {
        pb.set(rx - 3, ry - 2, '#ffe459');
        pb.set(rx + 3, ry - 1, '#ff94c9');
      }
    }

    // Curved Storybook Wooden Porch Steps (3 organically curved oak tiers)
    const doorCx = cx - 2;
    for (let s = 0; s < 3; s++) {
      const sy = 294 - s * 4;
      const shw = 27 - s * 3;
      for (let x = doorCx - shw; x <= doorCx + shw; x++) {
        const u = (x - doorCx) / shw;
        const sag = Math.round((1 - u * u) * 3);
        pb.rect(x, sy + sag, 1, 4, s === 0 ? '#8c5d36' : (s === 1 ? '#a37146' : '#b88456'));
        pb.set(x, sy + sag, s === 0 ? '#bd8b5c' : '#d6a878');
        if (x === doorCx - shw || x === doorCx + shw) pb.rect(x, sy + sag, 1, 4, '#543218');
      }
    }
    if (winter) {
      pb.rect(doorCx - 25, 293, 9, 2, '#ffffff');
      pb.rect(doorCx + 16, 293, 9, 2, '#ffffff');
    } else if (autumn) {
      // Cozy harvest pumpkin sitting by Twilight's library porch steps + fallen golden leaves!
      drawPumpkin(pb, doorCx - 31, 294, 5);
      pb.rect(doorCx + 18, 293, 2, 1, '#d64b2e');
      pb.rect(doorCx + 22, 295, 2, 1, '#f0be42');
    } else if (spring) {
      pb.set(doorCx - 22, 293, '#ff99cc'); pb.set(doorCx - 21, 293, '#ffe4f2');
      pb.set(doorCx + 19, 293, '#ffb8dc');
    }

    // Recessed Arched Oak Front Door with Pale Carved Wood Frame + Iconic Golden Candlestick!
    for (let y = 230; y <= 286; y++) {
      for (let x = doorCx - 20; x <= doorCx + 20; x++) {
        const dx = x - doorCx, dy = y - 250;
        const dArch = Math.hypot(dx / 20, dy / 20);
        if (y < 250 && dArch > 1.0) continue;
        // Outer pale carved storybook wood casing (signature MLP Golden Oak contrast!)
        const isOuterTrim = Math.abs(dx) >= 16 || (y < 250 && dArch > 0.80);
        const isDarkRecess = !isOuterTrim && (Math.abs(dx) === 15 || (y < 250 && dArch > 0.74));
        let col;
        if (isOuterTrim) {
          col = dx < -4 ? '#dec092' : (dx > 10 ? '#a87d4f' : '#cca472');
          if (Math.abs(dx) === 20 || (y < 250 && dArch > 0.94)) col = '#543118';
        } else if (isDarkRecess) {
          col = '#3d200e';
        } else {
          // Warm dark-oak vertical door planks
          const plank = (dx + 20) % 5 === 0;
          col = plank ? '#61371a' : (dx < -4 ? '#965e33' : (dx > 8 ? '#704220' : '#85512b'));
        }
        pb.set(x, y, col);
      }
    }
    // Wrought-iron strap hinges & gleaming brass doorknob
    pb.rect(doorCx - 14, 256, 7, 2, '#3d373d');
    pb.rect(doorCx - 14, 273, 7, 2, '#3d373d');
    pb.rect(doorCx + 9, 266, 3, 4, '#f5c73d');
    pb.set(doorCx + 10, 266, '#fff7c2');
    // ICONIC Carved Golden Candlestick & Lit Flame Emblem right on the front door!
    pb.ellipse(doorCx, 261, 8, 12, '#734320'); // subtle carved medallion niche
    pb.rect(doorCx - 1, 254, 3, 13, '#fff0ad');  // wax taper
    pb.rect(doorCx + 1, 255, 1, 12, '#e3b034');  // taper shade
    pb.rect(doorCx - 6, 267, 13, 2, '#f5c73d');  // golden saucer plate
    pb.rect(doorCx - 4, 269, 9, 2, '#bf8519');   // saucer foot
    pb.rect(doorCx + 6, 263, 2, 5, '#f5c73d');   // curved finger handle
    pb.set(doorCx, 253, '#3d200e');              // dark candle wick (flame animated in animPatches!)

    // Cozy Hanging Warm Porch Lantern beside the Doorframe (right of arch!)
    pb.rect(doorCx + 20, 244, 7, 2, '#3a353d');
    pb.rect(doorCx + 25, 246, 1, 3, '#3a353d');
    pb.rect(doorCx + 22, 249, 7, 2, '#4a434d');
    pb.rect(doorCx + 23, 251, 5, 7, '#ffcf54');
    pb.rect(doorCx + 24, 252, 3, 5, '#fff7bd');
    pb.set(doorCx + 25, 254, '#ffffff');
    pb.rect(doorCx + 22, 258, 7, 2, '#3a353d');

    // Organic Carved Storybook Arched Windows (pale carved cream-tan wood trim + miniature colorful book spines!)
    const drawOakWindow = (wcx, topY, hw, wh, hasBooks) => {
      const archY = topY + hw;
      // Chunky outer pale-wood carved frame (+3px thick)
      for (let y = topY - 3; y <= topY + wh + 2; y++) {
        for (let x = wcx - hw - 3; x <= wcx + hw + 3; x++) {
          if (y < archY) {
            const d = Math.hypot((x - wcx) / (hw + 3), (y - archY) / (hw + 3));
            if (d > 1.0) continue;
          }
          const isOuterRim = Math.abs(x - wcx) >= hw + 2 || y === topY + wh + 2 ||
            (y < archY && Math.hypot((x - wcx) / (hw + 3), (y - archY) / (hw + 3)) > 0.88);
          pb.set(x, y, isOuterRim ? '#573318' : (x < wcx ? '#dec090' : '#bd9462'));
        }
      }
      // Inner glowing amber pane
      for (let y = topY; y < topY + wh; y++) {
        for (let x = wcx - hw; x <= wcx + hw; x++) {
          if (y < archY && Math.hypot((x - wcx) / hw, (y - archY) / hw) > 1.0) continue;
          const isInnerBorder = Math.abs(x - wcx) === hw || y === topY + wh - 1 ||
            (y < archY && Math.hypot((x - wcx) / hw, (y - archY) / hw) > 0.85);
          if (isInnerBorder) {
            pb.set(x, y, '#593318');
          } else {
            const relY = (y - topY) / Math.max(1, wh);
            let gc = relY < 0.42 ? '#fff6c2' : (relY < 0.74 ? '#ffd361' : '#f0a63a');
            if ((x - wcx) + (y - topY) === -2 && relY < 0.5) gc = '#ffffff';
            pb.set(x, y, gc);
          }
        }
      }
      // Miniature colorful library book spines glowing inside bottom shelf!
      if (hasBooks) {
        const bCols = ['#c94048', '#4287c7', '#56a856', '#a352b8', '#e68a2e', '#40a8b8'];
        let bi = 0;
        for (let bx = wcx - hw + 2; bx <= wcx + hw - 3; bx += 3) {
          const bh = 4 + (bi % 3);
          pb.rect(bx, topY + wh - 1 - bh, 2, bh, bCols[bi % bCols.length]);
          pb.set(bx, topY + wh - 1 - bh, '#fff0c4');
          bi++;
        }
      }
      // Curved wooden mullions
      pb.rect(wcx, topY + 1, 1, wh - 2, '#693d1d');
      pb.rect(wcx - hw + 1, topY + Math.floor(wh * 0.52), hw * 2 - 1, 1, '#693d1d');
      // Carved curved windowsill
      pb.rect(wcx - hw - 4, topY + wh + 1, hw * 2 + 9, 4, '#a67647');
      pb.rect(wcx - hw - 4, topY + wh + 1, hw * 2 + 9, 1, '#e3c496');
      if (winter) pb.rect(wcx - hw - 3, topY + wh - 1, hw * 2 + 7, 2, '#f5fbff');
    };

    drawOakWindow(cx - 42, 218, 10, 24, true);
    drawOakWindow(cx + 38, 222, 10, 24, true);
    drawOakWindow(cx - 8,  170, 12, 27, true);

    // Swinging Carved Wooden Open-Book Library Sign hanging from the Left Curving Bough!
    const signX = cx - 96, signY = 200;
    // Iron chains dropping from curved left oak limb
    pb.rect(signX + 5, 191, 1, 10, '#3a3640');
    pb.rect(signX + 20, 193, 1, 8, '#3a3640');
    pb.set(signX + 5, 194, '#6b6473'); pb.set(signX + 20, 196, '#6b6473');
    // Sculpted Open-Book Wooden Sign (rich leather cover + curved open parchment pages!)
    pb.rect(signX, signY + 3, 26, 17, '#7d2d2b');
    pb.rect(signX + 1, signY + 2, 24, 16, '#9c3a37');
    // Curved bent left & right pages
    for (let px = 0; px < 11; px++) {
      const lift = Math.round(Math.sin((px / 11) * Math.PI) * 2);
      pb.rect(signX + 2 + px, signY + 2 - lift, 1, 14, px < 8 ? '#fff7e0' : '#ebd8b2');
      pb.rect(signX + 13 + px, signY + 2 - lift, 1, 14, px < 3 ? '#dfd0a8' : '#f7e9c8');
    }
    pb.rect(signX + 12, signY + 3, 2, 14, '#8c623d'); // spine crease
    for (let ly = signY + 5; ly <= signY + 11; ly += 3) {
      pb.rect(signX + 4, ly, 6, 1, '#7a5838');
      pb.rect(signX + 15, ly, 6, 1, '#7a5838');
    }

    // Golden Honey Beehive dangling cleanly from the Upper-Left Curving Bough (+ animated bees!)
    const hiveX = cx - 103, hiveY = 164;
    pb.rect(hiveX - 1, 134, 3, 18, '#593318'); // branch twig stem
    pb.ellipse(hiveX, hiveY + 6, 11, 7, '#d49415');
    pb.ellipse(hiveX, hiveY, 13, 8, '#ebb224');
    pb.ellipse(hiveX, hiveY - 6, 10, 6, '#f5c73d');
    pb.ellipse(hiveX, hiveY - 11, 6, 4, '#ffe169');
    // Sunlit honey sheen + dark horizontal hive coil grooves
    pb.ellipse(hiveX - 4, hiveY - 4, 4, 8, '#ffe67d');
    pb.rect(hiveX - 10, hiveY - 7, 20, 1, '#a66d0c');
    pb.rect(hiveX - 12, hiveY - 1, 24, 2, '#a66d0c');
    pb.rect(hiveX - 10, hiveY + 5, 20, 2, '#a66d0c');
    pb.ellipse(hiveX + 1, hiveY + 2, 3.5, 4, '#3d2105'); // dark hive entrance
    if (winter) {
      pb.ellipse(hiveX, hiveY - 12, 8, 3, '#ffffff');
    }

    // Right Open-Air Wooden Observation Balcony + Twilight's Brass Stargazing Telescope!
    // Arched glowing balcony doorway carved into right trunk
    for (let y = 158; y <= 186; y++) {
      for (let x = cx + 38; x <= cx + 54; x++) {
        const dA = Math.hypot((x - (cx + 46)) / 8, (y - 166) / 8);
        if (y < 166 && dA > 1.0) continue;
        const rim = Math.abs(x - (cx + 46)) >= 7 || (y < 166 && dA > 0.78);
        pb.set(x, y, rim ? '#d6b280' : (y < 176 ? '#fff3b8' : '#ffd059'));
      }
    }
    // Curved balcony platform & heavy timber knee braces resting on right oak limb
    pb.line(cx + 48, 204, cx + 76, 190, '#593318', 4);
    pb.line(cx + 76, 198, cx + 96, 189, '#593318', 3);
    pb.rect(cx + 38, 185, 64, 6, '#704220');
    pb.rect(cx + 38, 185, 64, 2, '#b37a4c');
    // Balcony railings & carved balusters
    pb.rect(cx + 38, 173, 64, 2, '#c78f5c');
    pb.rect(cx + 38, 175, 64, 1, '#6e4120');
    if (winter) pb.rect(cx + 39, 171, 62, 2, '#f5fbff');
    for (let bx = cx + 40; bx <= cx + 100; bx += 7) {
      pb.rect(bx, 176, 2, 9, '#8c5830');
      pb.set(bx, 176, '#b88052');
    }
    // Twilight's Gleaming Brass Stargazing Telescope on a Wooden Tripod!
    pb.line(cx + 76, 172, cx + 68, 184, '#543016', 2);
    pb.line(cx + 76, 172, cx + 84, 184, '#543016', 2);
    pb.line(cx + 76, 172, cx + 76, 184, '#784826', 1);
    pb.ellipse(cx + 76, 172, 3, 2, '#b87d1a'); // brass pivot mount
    pb.line(cx + 64, 172, cx + 95, 152, '#b87b16', 6); // dark brass casing
    pb.line(cx + 64, 171, cx + 94, 151, '#f5ca42', 4); // polished brass tube
    pb.line(cx + 65, 170, cx + 93, 151, '#fff8c2', 1); // bright specular gleam
    pb.rect(cx + 92, 148, 6, 7, '#d99c24');            // flared objective hood
    pb.rect(cx + 97, 149, 2, 5, '#8ee8ff');            // sky-blue glass lens!
    pb.set(cx + 97, 150, '#ffffff');
    pb.rect(cx + 61, 171, 4, 3, '#8c5a12');            // eyepiece

    // LAYER 3: Sculpted Painterly Asymmetrical Golden Oak Canopy (22 layered leaf clusters!)
    // Deliberately leaves natural pockets so twisting brown oak limbs peek through!
    const canopy = new PixelBuf(w, h);
    const frontClusters = [
      // Outer overhanging leafy boughs (asymmetrical natural silhouette!)
      { x: cx - 108, y: 112, rx: 32, ry: 24, z: 1, lobes: 7 },
      { x: cx + 106, y: 114, rx: 34, ry: 25, z: 1, lobes: 7 },
      { x: cx - 82,  y: 130, rx: 34, ry: 22, z: 2, lobes: 6 },
      { x: cx + 82,  y: 128, rx: 34, ry: 22, z: 2, lobes: 6 },
      // Mid-lower billowing oak foliage collars (with natural bough peep-gaps around cx±36, y=120!)
      { x: cx - 44,  y: 136, rx: 28, ry: 20, z: 3, lobes: 6 },
      { x: cx + 44,  y: 136, rx: 28, ry: 20, z: 3, lobes: 6 },
      { x: cx,       y: 138, rx: 36, ry: 22, z: 3, lobes: 7 },
      // Main mid-crown sculpted puffs
      { x: cx - 84,  y: 78,  rx: 38, ry: 28, z: 3, lobes: 7 },
      { x: cx + 84,  y: 80,  rx: 38, ry: 28, z: 3, lobes: 7 },
      { x: cx - 50,  y: 96,  rx: 36, ry: 26, z: 4, lobes: 7 },
      { x: cx + 52,  y: 98,  rx: 36, ry: 26, z: 4, lobes: 7 },
      { x: cx - 6,   y: 102, rx: 40, ry: 28, z: 4, lobes: 8 },
      // Upper sunlit billowing crown domes (slight organic asymmetry!)
      { x: cx - 58,  y: 54,  rx: 38, ry: 26, z: 5, lobes: 7 },
      { x: cx + 54,  y: 56,  rx: 36, ry: 25, z: 5, lobes: 7 },
      { x: cx - 22,  y: 66,  rx: 38, ry: 27, z: 5, lobes: 7 },
      { x: cx + 26,  y: 68,  rx: 36, ry: 26, z: 5, lobes: 7 },
      // High sunlit storybook oak peak puffs
      { x: cx - 28,  y: 38,  rx: 34, ry: 24, z: 6, lobes: 7 },
      { x: cx + 24,  y: 42,  rx: 32, ry: 23, z: 6, lobes: 7 },
      { x: cx - 4,   y: 32,  rx: 36, ry: 24, z: 7, lobes: 8 }
    ];
    fillPainterlyCanopy(canopy, frontClusters, oakPal, 99, season, { x0: 8, x1: w - 8, y0: 4, y1: 168 });

    // Seasonal canopy accents: lush pink-and-white spring blossoms on sunlit crown OR fiery crimson-gold maple tufts in autumn!
    if (spring) {
      const oakBlooms = [
        [cx - 88, 76], [cx - 60, 52], [cx - 26, 34], [cx + 18, 38], [cx + 56, 54],
        [cx + 88, 78], [cx - 104, 108], [cx + 104, 112], [cx - 48, 94], [cx + 50, 96],
        [cx - 4, 24], [cx + 34, 68], [cx - 66, 126], [cx + 72, 126], [cx - 28, 66],
        [cx - 74, 96], [cx + 74, 98], [cx - 40, 42], [cx + 38, 44], [cx + 12, 82],
        [cx - 82, 118], [cx + 84, 120], [cx - 14, 52], [cx + 62, 76]
      ];
      for (let i = 0; i < oakBlooms.length; i++) {
        const [bx, by] = oakBlooms[i];
        const pCol = i % 3 === 0 ? '#ffc4e1' : (i % 3 === 1 ? '#ff94cc' : '#ffe8f4');
        const hiCol = i % 3 === 2 ? '#ffffff' : '#fff0f7';
        canopy.ellipse(bx, by, 4, 3, pCol);
        canopy.ellipse(bx - 1, by - 1, 2.2, 1.8, hiCol);
        canopy.set(bx, by, i % 4 === 0 ? '#ffe859' : '#ff7ab8');
      }
      // Subtle falling sakura petals around Golden Oak boughs & grass steps
      for (const [px, py] of [[cx - 90, 152], [cx + 96, 148], [cx - 56, 178], [cx + 68, 224], [cx - 68, 268]]) {
        pb.rect(px, py, 2, 1, '#ffb8dc');
        pb.set(px + 1, py + 1, '#ffeef6');
      }
    } else if (autumn) {
      const mapleHighlights = [
        [cx - 84, 72], [cx - 56, 48], [cx - 22, 32], [cx + 22, 38], [cx + 58, 54],
        [cx + 86, 78], [cx - 100, 106], [cx + 102, 110], [cx - 46, 94], [cx + 52, 96],
        [cx - 4, 22], [cx + 36, 66], [cx - 72, 126], [cx + 76, 124]
      ];
      for (let i = 0; i < mapleHighlights.length; i++) {
        const [lx, ly] = mapleHighlights[i];
        canopy.ellipse(lx, ly, 4.5, 3, i % 2 === 0 ? '#d64b2e' : '#ffe45c');
        canopy.set(lx - 1, ly - 1, i % 2 === 0 ? '#ff7c4d' : '#fff5a6');
      }
    }

    // Cozy 2F Carved Wooden Attic Window nestled inside the mid-canopy!
    const ax = cx - 8, ay = 94;
    // Recessed pale-wood framed arched attic window + flower box sill
    for (let y = ay - 2; y <= ay + 22; y++) {
      for (let x = ax - 13; x <= ax + 13; x++) {
        const dA = Math.hypot((x - ax) / 13, (y - (ay + 10)) / 12);
        if (y < ay + 10 && dA > 1.0) continue;
        const rim = Math.abs(x - ax) >= 10 || y >= ay + 20 || (y < ay + 10 && dA > 0.76);
        if (rim) {
          canopy.set(x, y, (Math.abs(x - ax) === 13 || (y < ay + 10 && dA > 0.92)) ? '#543016' : (x < ax ? '#dec090' : '#b88c5a'));
        } else {
          canopy.set(x, y, y < ay + 10 ? '#fff6c4' : '#ffd15e');
        }
      }
    }
    canopy.rect(ax, ay + 1, 1, 19, '#693d1d');
    canopy.rect(ax - 9, ay + 11, 19, 1, '#693d1d');
    canopy.rect(ax - 15, ay + 20, 30, 4, '#8c5a30');
    canopy.rect(ax - 15, ay + 20, 30, 1, '#d9a972');
    if (winter) canopy.rect(ax - 14, ay + 19, 28, 2, '#ffffff');

    // =========================================================================
    // 3F OPEN-AIR TREE-CROWN STARGAZING ROOFTOP TERRACE (三楼树顶露天观星天台!)
    // Perched atop the Golden Oak crown with arched stairwell door, wooden
    // railing, purple/magenta stargazing cushions, lantern & brass telescope!
    // =========================================================================
    const roof = new PixelBuf(w, h);
    const rx0 = cx - 44, rx1 = cx + 44, deckY = 54;
    // Heavy gnarled oak knee brackets anchoring the 3F rooftop deck into the crown!
    roof.line(rx0 + 6, deckY + 6, rx0 + 18, deckY + 14, '#593318', 3);
    roof.line(rx1 - 6, deckY + 6, rx1 - 18, deckY + 14, '#593318', 3);
    roof.line(cx, deckY + 5, cx, deckY + 13, '#593318', 3);

    // Arched tree-crown rooftop doorway (2F->3F stairwell exit on left-back of terrace!)
    const rdx = cx - 26;
    for (let y = 30; y <= deckY; y++) {
      for (let x = rdx - 10; x <= rdx + 10; x++) {
        const dA = Math.hypot((x - rdx) / 10, (y - 40) / 10);
        if (y < 40 && dA > 1.0) continue;
        const isTrim = Math.abs(x - rdx) >= 7 || (y < 40 && dA > 0.72);
        if (isTrim) {
          roof.set(x, y, (Math.abs(x - rdx) === 10 || (y < 40 && dA > 0.90)) ? '#4a2812' : (x < rdx ? '#e3c391' : '#ba8d5c'));
        } else {
          roof.set(x, y, y < 44 ? '#fff6c4' : '#ffcf59');
        }
      }
    }
    roof.rect(rdx, 33, 1, 18, '#734420');
    roof.rect(rdx - 6, 43, 13, 1, '#734420');

    // Cozy Purple & Magenta Stargazing Floor Cushions (坐垫) on the 3F rooftop deck!
    // Left purple star cushion
    roof.ellipse(cx - 5, deckY - 3, 7, 3.2, '#7c43b8');
    roof.ellipse(cx - 5, deckY - 4, 6, 2.2, '#a869e3');
    roof.set(cx - 5, deckY - 4, '#ffe878'); // tiny gold star!
    roof.set(cx - 11, deckY - 2, '#f5c73d'); // gold tassel
    roof.set(cx + 1, deckY - 2, '#f5c73d');
    // Right magenta-rose star cushion
    roof.ellipse(cx + 9, deckY - 3, 6.5, 3, '#c9428c');
    roof.ellipse(cx + 9, deckY - 4, 5.5, 2, '#f072b8');
    roof.set(cx + 9, deckY - 4, '#fff29e');
    roof.set(cx + 15, deckY - 2, '#f5c73d');

    // Twilight's Grand Brass Astronomical Telescope on the 3F Rooftop Terrace (right side)!
    const tx = cx + 26;
    roof.line(tx, deckY - 12, tx - 6, deckY - 1, '#543016', 2);
    roof.line(tx, deckY - 12, tx + 6, deckY - 1, '#543016', 2);
    roof.line(tx, deckY - 12, tx, deckY - 1, '#784826', 1);
    roof.ellipse(tx, deckY - 12, 3, 2, '#b87d1a');
    roof.line(tx - 10, deckY - 12, tx + 16, deckY - 30, '#b57714', 5);
    roof.line(tx - 10, deckY - 13, tx + 15, deckY - 31, '#f7cd45', 3);
    roof.line(tx - 9, deckY - 14, tx + 14, deckY - 31, '#fff9c7', 1);
    roof.rect(tx + 13, deckY - 33, 5, 6, '#db9e24');
    roof.rect(tx + 17, deckY - 32, 2, 4, '#8ef0ff');
    roof.set(tx + 17, deckY - 31, '#ffffff');
    roof.rect(tx - 12, deckY - 13, 3, 3, '#8c5a12');

    // Warm Hanging Rooftop Stargazing Lantern on the West corner post!
    roof.rect(rx0 + 1, deckY - 17, 3, 17, '#7d4c26');
    roof.rect(rx0 + 2, deckY - 17, 1, 17, '#cfa06b');
    roof.rect(rx0 + 3, deckY - 16, 4, 1, '#3a353d');
    roof.rect(rx0 + 4, deckY - 15, 5, 6, '#ffcf54');
    roof.rect(rx0 + 5, deckY - 14, 3, 4, '#fff7bd');
    roof.set(rx0 + 6, deckY - 13, '#ffffff');

    // 3F Rooftop Carved Wooden Deck Rim & Post-and-Rail Balustrade!
    roof.rect(rx0, deckY, rx1 - rx0 + 1, 6, '#704220');
    roof.rect(rx0, deckY, rx1 - rx0 + 1, 2, '#cf9863');
    roof.rect(rx0, deckY + 5, rx1 - rx0 + 1, 1, '#4a2912');
    // Top handrail + carved balusters
    roof.rect(rx0, deckY - 10, rx1 - rx0 + 1, 2, '#dca66e');
    roof.rect(rx0, deckY - 8, rx1 - rx0 + 1, 1, '#6e4120');
    for (let bx = rx0 + 2; bx <= rx1 - 2; bx += 7) {
      roof.rect(bx, deckY - 7, 2, 7, '#8f5a30');
      roof.set(bx, deckY - 7, '#c28c59');
    }
    // Corner star-gold railing finials
    for (const fx of [rx0, rx1 - 2]) {
      roof.rect(fx, deckY - 13, 3, 4, '#b87d46');
      roof.rect(fx, deckY - 15, 3, 2, '#ffe066');
      roof.set(fx + 1, deckY - 15, '#ffffff');
    }
    if (winter) {
      roof.rect(rx0 + 3, deckY - 12, rx1 - rx0 - 5, 2, '#f5fbff');
    } else if (spring) {
      roof.rect(rx0 + 8, deckY - 11, 2, 1, '#ff99cc');
      roof.set(rx1 - 12, deckY - 11, '#ffe4f2');
    } else if (autumn) {
      roof.rect(rx0 + 10, deckY - 11, 2, 1, '#d64b2e');
      roof.set(rx1 - 10, deckY - 11, '#f0be42');
    }

    // Golden Magic Weathervane Finial perched cleanly beside the 3F rooftop on the left oak crown!
    canopy.rect(cx - 56, 12, 2, 12, '#e6b835');
    canopy.set(cx - 56, 13, '#fff7c2');
    canopy.rect(cx - 61, 16, 12, 1, '#f5ca42');
    drawSparkle(canopy, cx - 55, 12, '#ffe469', false);

    // Extra foreground sunlit leaf tufts softly overlapping left/right upper bark & rooftop corners
    const fgLeaves = new PixelBuf(w, h);
    fillPainterlyCanopy(fgLeaves, [
      { x: cx - 72, y: 138, rx: 16, ry: 11, z: 1, lobes: 5 },
      { x: cx + 74, y: 140, rx: 15, ry: 10, z: 1, lobes: 5 },
      { x: cx - 50, y: 58,  rx: 12, ry: 9,  z: 2, lobes: 5 },
      { x: cx + 50, y: 58,  rx: 12, ry: 9,  z: 2, lobes: 5 }
    ], oakPal, 141, season, { x0: cx - 96, x1: cx + 96, y0: 44, y1: 158 });

    pb.outline('#381d0e');
    canopy.outline(oakOutline);
    roof.outline('#381d0e');
    fgLeaves.outline(oakOutline);

    ctx.drawImage(backCanopy.toCanvas(), 0, 0);
    ctx.drawImage(pb.toCanvas(), 0, 0);
    ctx.drawImage(canopy.toCanvas(), 0, 0);
    ctx.drawImage(roof.toCanvas(), 0, 0);
    ctx.drawImage(fgLeaves.toCanvas(), 0, 0);

    const animPatches = [];

    // 1. Orbiting pixel honeybees with flickering white wings around the golden beehive (non-winter!)
    if (!winter) {
      const beeOx = hiveX - 28, beeOy = hiveY - 22;
      const beeW = 56, beeH = 46;
      const lcx = 28, lcy = 22;
      const beeFrames = [];
      for (let f = 0; f < 8; f++) {
        const bpb = new PixelBuf(beeW, beeH);
        const ang = (f / 8) * Math.PI * 2;
        const bees = [
          {
            x: lcx - 17 + Math.round(Math.cos(ang) * 4),
            y: lcy - 2 + Math.round(Math.sin(ang) * 3),
            dir: -Math.sin(ang) >= 0 ? 1 : -1
          },
          {
            x: lcx + 17 + Math.round(Math.cos(-ang + 2.1) * 4),
            y: lcy + 5 + Math.round(Math.sin(-ang + 2.1) * 3.5),
            dir: Math.sin(-ang + 2.1) >= 0 ? 1 : -1
          },
          {
            x: lcx - 10 + Math.round(Math.cos(ang + 1.2) * 6),
            y: lcy + 14 + Math.round(Math.sin((ang + 1.2) * 2) * 2.5),
            dir: -Math.sin(ang + 1.2) >= 0 ? 1 : -1
          },
          {
            x: lcx + 10 + Math.round(Math.cos(ang + 4.3) * 5),
            y: lcy - 11 + Math.round(Math.sin(ang + 4.3) * 2.5),
            dir: -Math.sin(ang + 4.3) >= 0 ? 1 : -1
          }
        ];
        for (let bi = 0; bi < bees.length; bi++) {
          const b = bees[bi];
          const wingUp = ((f + bi) & 1) === 0;
          if (b.dir > 0) {
            bpb.set(b.x, b.y, '#291e14');
            bpb.set(b.x + 1, b.y, '#ffe147');
          } else {
            bpb.set(b.x, b.y, '#ffe147');
            bpb.set(b.x + 1, b.y, '#291e14');
          }
          if (wingUp) {
            bpb.set(b.x, b.y - 1, '#ffffff');
            bpb.set(b.x + 1, b.y - 1, '#d6f4ff');
          } else {
            bpb.set(b.x + (b.dir > 0 ? 0 : 1), b.y - 1, '#e8f8ff');
          }
        }
        beeFrames.push(bpb.toCanvas());
      }
      animPatches.push({ x: beeOx, y: beeOy, frames: beeFrames, fps: 10 });
    }

    // 2. Gently swaying crimson bookmark ribbon & subtle parchment glint on open-book sign!
    {
      const signPatchX = signX + 2, signPatchY = signY;
      const signFrames = [];
      const midSway = [0, 1, 1, 0, -1, -1];
      const tipSway = [0, 1, 2, 0, -1, -2];
      for (let f = 0; f < 6; f++) {
        const spb = new PixelBuf(22, 25);
        const ms = midSway[f], ts = tipSway[f];
        // Crimson bookmark ribbon hanging from spine crease (local x=10..11, y=16..22)
        spb.set(10, 16, '#ff6b78'); spb.set(11, 16, '#e63946');
        spb.set(10, 17, '#ff6b78'); spb.set(11, 17, '#d42c39');
        spb.set(10 + ms, 18, ms <= 0 ? '#ff6b78' : '#e63946');
        spb.set(11 + ms, 18, '#c92633');
        spb.set(10 + ms, 19, '#e63946');
        spb.set(11 + ms, 19, '#b5202c');
        spb.set(10 + ts, 20, '#e63946');
        spb.set(11 + ts, 20, '#a61b26');
        spb.set(10 + ts, 21, '#c92633');
        spb.set(10 + ts, 22, '#991822');
        spb.outline('#381d0e');
        // Keep top seam open where ribbon emerges seamlessly from book spine
        spb.set(10, 15, null);
        spb.set(11, 15, null);
        // Subtle open-book page glint (drawn after outline!)
        if (f === 1 || f === 3) {
          spb.set(4, 4, '#ffffff');
        } else if (f === 2) {
          drawSparkle(spb, 4, 4, '#fff4b8', false);
        } else if (f === 5) {
          spb.set(16, 6, '#ffffff');
        }
        signFrames.push(spb.toCanvas());
      }
      animPatches.push({ x: signPatchX, y: signPatchY, frames: signFrames, fps: 5 });
    }

    // 3. Small flickering flame on the carved front door golden candlestick!
    animPatches.push(buildFlamePatch({
      cx: doorCx, baseY: 253, rx: 1.6, ry: 2.5,
      frames: 6, fps: 7,
      outerCol: '#ff9f2e', midCol: '#ffe859', coreCol: '#ffffff',
      outlineCol: null, phase: 0.15
    }));

    // 4. Subtle glint on Twilight's brass stargazing telescopes (2F branch balcony + 3F rooftop terrace!)
    animPatches.push(buildSparklePatch({
      points: [
        { x: cx + 97, y: 150, col: '#9ef0ff', big: false, offset: 0 },
        { x: cx + 87, y: 155, col: '#fff5ba', big: false, offset: 7 },
        { x: cx + 43, y: 23,  col: '#9ef0ff', big: false, offset: 4 },
        { x: cx + 33, y: 29,  col: '#fff5ba', big: false, offset: 10 }
      ],
      frames: 14, fps: 5
    }));

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches,
      glowPoints: [
        { x: cx - 8, y: 184, r: 48, color: '255, 214, 132' },
        { x: cx - 42, y: 230, r: 34, color: '255, 214, 132' },
        { x: cx + 38, y: 234, r: 34, color: '255, 214, 132' },
        { x: doorCx + 25, y: 254, r: 28, color: '210, 178, 255' },
        { x: ax, y: ay + 10, r: 28, color: '210, 178, 255' },
        { x: cx - 26, y: 42, r: 34, color: '255, 224, 152' },
        { x: cx - 38, y: 42, r: 24, color: '220, 184, 255' }
      ]
    };
  }

  // =========================================================================
  // M6 HOME #2: SUGARCUBE CORNER (Pinkie Pie & The Cakes!)
  // Faithfully hand-crafted MLP:FiM 3-Story Gingerbread & Stacked Cupcake Bakery:
  // - Curved golden gingerbread storefront + swirled candy-cane pillars +
  //   thick dripping whipped-cream frosting eaves + curved bay bakery windows
  //   with pink-white scalloped awnings & frosted cakes + hanging cupcake sign
  // - Sweeping CONCAVE flaring sky-blue & pink striped icing 2nd-floor roof
  //   adorned with giant colorful gumdrops, peppermint swirls & piped icing!
  // - 3rd-floor giant pleated yellow cupcake dome with Pinkie's pink-trimmed
  //   attic windows & mini balcony, voluminous 3D swirling pink frosting with
  //   pastel-blue icing ribbons, sprinkles, glossy cherry, striped glowing
  //   birthday candles, and asymmetrically tilted purple rock-candy chimneys!
  // =========================================================================
  function buildSugarcubeCorner(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 296, h = 320;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 148, groundY = 302;
    drawShadow(ctx, cx, groundY + 2, 114, 20, 0.25);

    const pb = new PixelBuf(w, h);

    // 1. TWO PLAYFULLY ASYMMETRICALLY ANGLED PURPLE ROCK-CANDY CRYSTAL CHIMNEYS!
    // Left leaning rock-candy crystal shaft (tilts proudly out to the left!)
    pb.fillPoly([[cx - 66, 144], [cx - 46, 144], [cx - 66, 68], [cx - 84, 74]], (x, y) => {
      const mid = cx - 64 - (144 - y) * 0.24;
      const facet = ((x >> 2) + (y >> 2)) % 2 === 0;
      if (x < mid - 3) return facet ? '#d4b5ff' : '#b88cff';
      if (x > mid + 4) return '#6736ad';
      return facet ? '#9c66e6' : '#854fd4';
    });
    // Chunky crystal cluster tips on left chimney
    pb.fillPoly([[cx - 84, 74], [cx - 78, 58], [cx - 66, 68]], '#e6d6ff');
    pb.fillPoly([[cx - 74, 76], [cx - 64, 62], [cx - 57, 78]], '#bd94ff');
    pb.fillPoly([[cx - 90, 94], [cx - 86, 78], [cx - 75, 88]], '#caa6ff');

    // Right taller leaning rock-candy crystal cluster (tilts playfully right!)
    pb.fillPoly([[cx + 46, 142], [cx + 68, 142], [cx + 88, 60], [cx + 66, 56]], (x, y) => {
      const mid = cx + 57 + (142 - y) * 0.25;
      const facet = ((x >> 2) + (y >> 2)) % 2 === 0;
      if (x < mid - 3) return facet ? '#d9bdff' : '#be94ff';
      if (x > mid + 4) return '#6533ab';
      return facet ? '#9c66e6' : '#864fd4';
    });
    pb.fillPoly([[cx + 66, 56], [cx + 78, 42], [cx + 88, 60]], '#eadbff');
    pb.fillPoly([[cx + 80, 70], [cx + 94, 58], [cx + 94, 86], [cx + 78, 92]], '#a875f2');
    pb.fillPoly([[cx + 80, 70], [cx + 89, 60], [cx + 87, 74]], '#dfccff');
    drawSparkle(pb, cx + 78, 46, '#ffffff', false);
    drawSparkle(pb, cx - 78, 62, '#ffffff', false);
    if (winter) {
      pb.rect(cx + 74, 46, 9, 3, '#ffffff');
      pb.rect(cx - 80, 62, 8, 3, '#ffffff');
    }

    // 2. 1ST FLOOR: CURVED GOLDEN GINGERBREAD STOREFRONT (y: 192..300)
    const wallHalf = 98;
    const wallSag = 8; // true 3/4 fairytale curvature!
    for (let x = cx - wallHalf; x <= cx + wallHalf; x++) {
      const u = (x - cx) / wallHalf;
      const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * wallSag);
      // Gently curved gingerbread walls (slightly wider toward cozy base!)
      const topY = 192 + Math.round(sag * 0.55);
      const botY = groundY - 8 + sag;
      for (let y = topY; y <= botY; y++) {
        let col = '#f5d29c';
        if (y > botY - 11) {
          // Caramel-wafer foundation stones piped with white frosting top rim
          const blk = ((x >> 3) + (y >> 2)) % 2 === 0;
          col = blk ? '#c9905d' : '#b37a49';
          if (y === botY - 11) col = '#ffffff';
          else if (y === botY - 10) col = '#ffe0f0';
        } else if (y < topY + 14) {
          col = '#dead72'; // soft shadow beneath frosting eaves & awnings
        } else if (u > 0.62) {
          col = '#d9ac72';
        } else if (u > 0.32) {
          col = '#e8bf84';
        } else if (u < -0.52) {
          col = '#fce2b6';
        }
        pb.set(x, y, col);
      }
    }

    // Four Cylindrical Swirled Candy-Cane Corner & Entrance Pillars!
    for (const [px, cA, cB] of [
      [cx - 98, '#ff5c8a', '#ffffff'],
      [cx - 28, '#6de3cc', '#ff85c2'],
      [cx + 21, '#6de3cc', '#ff85c2'],
      [cx + 91, '#ff5c8a', '#ffffff']
    ]) {
      const u = (px + 3 - cx) / wallHalf;
      const sag = Math.round(Math.sqrt(Math.max(0, 1 - Math.min(1, u * u))) * wallSag);
      const yTop = 194 + Math.round(sag * 0.5);
      const yBot = groundY - 8 + sag;
      for (let py = yTop; py <= yBot; py++) {
        for (let dx = 0; dx < 8; dx++) {
          const band = Math.floor((py + dx * 1.4) / 5) % 2 === 0;
          let col = band ? cA : cB;
          if (dx === 1 || dx === 2) col = band ? (cA === '#ff5c8a' ? '#ff94b3' : '#a8fff0') : '#ffffff';
          else if (dx >= 6) col = band ? (cA === '#ff5c8a' ? '#c93460' : '#45b39d') : '#d9c5d2';
          pb.set(px + dx, py, col);
        }
      }
      // Whipped-cream pillar caps & bases
      pb.ellipse(px + 4, yTop, 6, 3, '#ffffff');
      pb.rect(px - 1, yBot - 3, 10, 4, '#fff4fa');
    }

    // Two Wide Curved Bakery Display Bay Windows + Scalloped Pink-White Awnings + Mini Cakes!
    for (const [wx, side] of [[cx - 62, -1], [cx + 62, 1]]) {
      const wTop = 222, wH = 42, hw = 21;
      // Pastel sky-blue & white frosted cookie window casing
      for (let y = wTop - 3; y <= wTop + wH + 2; y++) {
        for (let x = wx - hw - 3; x <= wx + hw + 3; x++) {
          if (y < wTop + 10 && Math.hypot((x - wx) / (hw + 3), (y - (wTop + 10)) / 13) > 1.0) continue;
          const rim = Math.abs(x - wx) >= hw + 2 || y === wTop + wH + 2;
          pb.set(x, y, rim ? '#61c4db' : '#ffffff');
        }
      }
      // Warm glowing bakery glass interior
      for (let y = wTop; y < wTop + wH; y++) {
        for (let x = wx - hw; x <= wx + hw; x++) {
          if (y < wTop + 10 && Math.hypot((x - wx) / hw, (y - (wTop + 10)) / 10) > 1.0) continue;
          const relY = (y - wTop) / wH;
          let gc = relY < 0.45 ? '#fff8cc' : (relY < 0.78 ? '#ffda73' : '#f2b852');
          if ((x - wx) + (y - wTop) === -4 && relY < 0.5) gc = '#ffffff';
          pb.set(x, y, gc);
        }
      }
      // Display shelf with Frosted Layer Cake + Miniature Cupcakes inside!
      pb.rect(wx - hw + 2, wTop + wH - 7, hw * 2 - 4, 2, '#b87642');
      // Center 2-tier frosted celebration cake!
      pb.rect(wx - 7, wTop + wH - 14, 14, 7, '#ff85c2');
      pb.rect(wx - 7, wTop + wH - 15, 14, 2, '#ffffff');
      pb.rect(wx - 4, wTop + wH - 20, 8, 5, '#7fe3f5');
      pb.rect(wx - 4, wTop + wH - 21, 8, 2, '#ffffff');
      pb.set(wx, wTop + wH - 22, '#e63946');
      // Flanking mini cupcakes
      for (const [dxC, ic] of [[-14, '#ffe159'], [10, '#c77dff']]) {
        pb.rect(wx + dxC, wTop + wH - 11, 5, 4, '#d69452');
        pb.rect(wx + dxC, wTop + wH - 14, 5, 3, ic);
        pb.set(wx + dxC + 2, wTop + wH - 15, '#e63946');
      }
      // Window cross mullions & frosting sill
      pb.rect(wx, wTop + 1, 1, wH - 2, '#ffffff');
      pb.rect(wx - hw + 1, wTop + 17, hw * 2 - 1, 1, '#ffffff');
      pb.rect(wx - hw - 5, wTop + wH + 1, hw * 2 + 11, 4, '#7be0f5');
      pb.rect(wx - hw - 5, wTop + wH + 1, hw * 2 + 11, 1, '#ffffff');
      if (winter) pb.rect(wx - hw - 4, wTop + wH - 1, hw * 2 + 9, 2, '#ffffff');

      // Voluminous Curved Pink-and-White Striped Scalloped Bakery Awning right above each bay window!
      for (let x = wx - hw - 6; x <= wx + hw + 6; x++) {
        const stripe = Math.floor((x - (wx - hw - 6)) / 6) % 2 === 0;
        const sc = Math.round(Math.abs(Math.sin(((x - (wx - hw - 6)) / 6) * Math.PI)) * 3);
        const hA = 14 + sc;
        for (let dy = 0; dy < hA; dy++) {
          let ac = stripe ? '#ff6cb5' : '#fff8fc';
          if (dy < 3) ac = stripe ? '#ffa3d2' : '#ffffff';
          else if (dy > hA - 4) ac = stripe ? '#d6458d' : '#ebd4e2';
          pb.set(x, 211 + dy, ac);
        }
        if (winter) pb.rect(x, 209, 1, 3, '#ffffff');
      }
    }

    // Center Arched Gingerbread-and-Frosting Double Bakery Door + Curved Wafer Steps!
    for (let s = 0; s < 2; s++) {
      const sy = groundY - 2 - s * 4;
      const shw = 24 - s * 3;
      for (let x = cx - shw; x <= cx + shw; x++) {
        const u = (x - cx) / shw;
        const sag = Math.round((1 - u * u) * 3);
        pb.rect(x, sy + sag, 1, 4, s === 0 ? '#d9a875' : '#edd0a6');
        pb.set(x, sy + sag, '#fff2de');
      }
    }
    for (let y = 224; y <= groundY - 4; y++) {
      for (let x = cx - 20; x <= cx + 20; x++) {
        const dx = x - cx, dy = y - 244;
        const dA = Math.hypot(dx / 20, dy / 20);
        if (y < 244 && dA > 1.0) continue;
        const outerIcing = Math.abs(dx) >= 17 || (y < 244 && dA > 0.84);
        const pinkTrim = !outerIcing && (Math.abs(dx) >= 15 || (y < 244 && dA > 0.75));
        let col = '#b36b3b'; // warm gingerbread wood doors
        if (outerIcing) col = '#ffffff';
        else if (pinkTrim) col = '#ff85c2';
        else if (Math.abs(dx) <= 1) col = '#663418';
        else if (dx < -4) col = '#c97e49';
        pb.set(x, y, col);
      }
    }
    // Glowing arched panes inside bakery doors + brass handles + pink heart plaque above!
    pb.rect(cx - 12, 244, 9, 20, '#fff5c2');
    pb.rect(cx + 3, 244, 9, 20, '#fff5c2');
    pb.rect(cx - 12, 253, 9, 1, '#ff85c2');
    pb.rect(cx + 3, 253, 9, 1, '#ff85c2');
    pb.rect(cx - 4, 270, 2, 3, '#ffe066');
    pb.rect(cx + 2, 270, 2, 3, '#ffe066');
    // Cute frosted pink heart emblem crowning the bakery doorway!
    pb.ellipse(cx - 3, 214, 4, 3.5, '#ff69b4');
    pb.ellipse(cx + 3, 214, 4, 3.5, '#ff69b4');
    pb.fillPoly([[cx - 7, 215], [cx + 7, 215], [cx, 223]], '#ff69b4');
    pb.set(cx - 3, 213, '#ffcce6');

    // Ornate Hanging Cupcake Signboard Bracket on Right Corner (swaying plaque animated via animPatches below!)
    pb.rect(cx + 98, 210, 26, 3, '#52344f');
    pb.bezierBranch(cx + 99, 224, cx + 108, 218, cx + 114, 211, 1.5, 1.2, () => '#52344f');

    // 3. 2ND FLOOR: SWEEPING CONCAVE FLARING STRIPED ICING ROOF! (y: 124..196 — ZERO scanline gaps!)
    for (let y = 124; y <= 194; y++) {
      const f = (y - 124) / 70;
      const half = Math.round(52 + Math.pow(f, 1.54) * 74);
      for (let x = cx - half; x <= cx + half; x++) {
        const u = (x - cx) / Math.max(1, half);
        const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 8 * f);
        const py = y + sag;
        const stripe = Math.floor((u + 1.0) * 5.0) % 2 === 0;
        let col;
        if (stripe) {
          col = u > 0.45 ? '#52bdd9' : (u < -0.35 ? '#a3f0ff' : '#7ae0f7');
        } else {
          col = u > 0.45 ? '#db6ca6' : (u < -0.35 ? '#ffbadc' : '#ff91c6');
        }
        if (u > -0.58 && u < -0.22 && f > 0.2 && f < 0.72) {
          col = stripe ? '#c2f6ff' : '#ffd1e8';
        }
        if (winter && f < 0.42 + Math.sin(x * 0.18) * 0.06) {
          col = f < 0.24 ? '#ffffff' : '#e0f2fc';
        }
        pb.set(x, py, col);
        pb.set(x, py + 1, col); // closes any +2 sag row step cleanly!
      }
    }

    // Thick Wavy Dripping White Whipped-Cream Frosting piping ALL ALONG the flaring 2nd-floor eaves!
    for (let x = cx - 127; x <= cx + 127; x++) {
      const u = (x - cx) / 127;
      const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 8);
      const baseEaveY = 193 + sag;
      const wave = Math.round(Math.abs(Math.sin(x * 0.24)) * 5);
      for (let dy = -5; dy <= wave + 3; dy++) {
        let fc = '#ffffff';
        if (dy > wave) fc = '#d9ebf7';
        else if (dy > wave - 2) fc = '#f0f7fc';
        pb.set(x, baseEaveY + dy, fc);
      }
    }

    // Giant Colorful Glossy Gumdrops & Peppermint Swirl Candies lining the flaring eaves!
    const gumCols = [
      ['#ff4d6d', '#ff9eb0'], ['#ffe14d', '#fff6b3'], ['#5ce6a0', '#b8ffda'],
      ['#c77dff', '#ebd4ff'], ['#ff9b3d', '#ffd4a3']
    ];
    for (let i = -5; i <= 5; i++) {
      const gx = cx + i * 21;
      const u = (gx - cx) / 126;
      const gy = 190 + Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 8);
      if (Math.abs(i) % 2 === 1) {
        pb.ellipse(gx, gy, 6, 6, '#ffffff');
        pb.line(gx - 4, gy - 2, gx + 4, gy + 2, '#ff4d6d', 2);
        pb.line(gx - 2, gy + 4, gx + 2, gy - 4, '#ff4d6d', 2);
        pb.ellipse(gx, gy, 2, 2, '#ff4d6d');
        pb.set(gx - 1, gy - 2, '#ffffff');
      } else {
        const [gc, gh] = gumCols[(i + 5) % gumCols.length];
        pb.ellipse(gx, gy - 1, 6, 5.5, gc);
        pb.ellipse(gx - 2, gy - 3, 2.5, 2, gh);
        pb.set(gx - 2, gy - 3, '#ffffff');
      }
    }
    // 3D Candy Sprinkles across the middle striped roof
    const sprCols = ['#ff4d6d', '#ffe159', '#5ce1e6', '#80ed99', '#c77dff', '#ff9f1c'];
    for (let i = 0; i < 24; i++) {
      const ang = -0.82 + (i / 23) * 1.64;
      const f = 0.25 + ((i * 37) % 55) / 100;
      const half = 52 + Math.pow(f, 1.54) * 70;
      const sx = Math.round(cx + ang * half);
      const sy = Math.round(124 + f * 66 + Math.sqrt(Math.max(0, 1 - ang * ang)) * 7 * f);
      const sc = sprCols[i % sprCols.length];
      pb.rect(sx, sy + 1, 4, 1, '#85466d');
      pb.rect(sx, sy, 4, 2, sc);
      pb.set(sx, sy, '#ffffff');
    }

    // 4. 3RD FLOOR: GIANT PLEATED CUPCAKE DOME (PINKIE PIE'S BEDROOM!)
    // Flared pleated golden-cream cupcake paper wrapper (y: 84..134)
    for (let y = 84; y <= 134; y++) {
      const f = (y - 84) / 50; // 0 top wide rim .. 1 narrower base
      const half = Math.round(62 - f * 12);
      for (let x = cx - half; x <= cx + half; x++) {
        const u = (x - cx) / Math.max(1, half);
        const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 6);
        // Perspective-converging vertical cupcake paper pleats!
        const pleat = Math.floor((u + 1.0) * 11.0) % 2 === 0;
        let col = pleat ? '#ffef9c' : '#f0c859';
        if (u > 0.48) col = pleat ? '#deb245' : '#c49329';
        else if (u < -0.45 && pleat) col = '#fff8c9';
        pb.set(x, y + sag, col);
      }
    }

    // Pinkie Pie's TWO Adorable Pink-Trimmed Curved Attic Windows + Tiny Curved Balcony!
    // Main left-center attic balcony window
    drawArchedWindow(pb, cx - 14, 96, 11, 24, '#e04f96', '#fff7cc', '#ffd461', {
      glint: true, sill: '#ffffff', sillHi: '#ffd9ec', winter
    });
    // Pinkie's cute little frosted railing balcony beneath attic window
    pb.rect(cx - 28, 121, 29, 4, '#ff8cc6');
    pb.rect(cx - 28, 121, 29, 1, '#ffffff');
    pb.rect(cx - 28, 113, 29, 2, '#ffffff');
    for (let bx = cx - 26; bx <= cx - 2; bx += 6) pb.rect(bx, 115, 2, 6, '#ffb8dc');
    // Cute secondary round pink-trimmed attic porthole window on the right!
    pb.ellipse(cx + 28, 110, 10, 10, '#ffffff');
    pb.ellipse(cx + 28, 110, 8, 8, '#e04f96');
    pb.ellipse(cx + 28, 110, 6.5, 6.5, '#fff5bd');
    pb.rect(cx + 28, 104, 1, 13, '#e04f96');
    pb.rect(cx + 22, 110, 13, 1, '#e04f96');

    // VOLUMINOUS 3D SWIRLING BRIGHT-PINK FROSTING DOME + PASTEL-BLUE RIBBONS! (y: 26..96)
    // Drawn as 3 sculpted spiraling soft-serve frosting coils + thick dripping bottom scallops!
    const drawFrostingCoil = (cy, rx, ry, twistShift) => {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx + twistShift - rx); x <= Math.ceil(cx + twistShift + rx); x++) {
          const nx = (x - (cx + twistShift)) / rx;
          const ny = (y - cy) / ry;
          if (nx * nx + ny * ny > 1.0) continue;
          // Sculpted soft-serve spiral ridge lighting (upper-left bright glossy highlight, deep berry crease below)
          const spiral = Math.sin(nx * 2.8 - ny * 1.4) * 0.18;
          const L = -nx * 0.38 - ny * 0.72 + spiral;
          let col = '#ff6cb5';
          if (L > 0.56) col = '#ffd4eb';
          else if (L > 0.30) col = '#ffa3d2';
          else if (L > 0.02) col = '#ff73b8';
          else if (L > -0.34) col = '#e84d9a';
          else col = '#c7367e';
          pb.set(x, y, col);
        }
      }
    };
    drawFrostingCoil(80, 68, 22, 0);   // Wide lower frosting swirl base
    drawFrostingCoil(60, 52, 20, -2);  // Middle spiraling frosting coil
    drawFrostingCoil(42, 33, 17, 2);   // Upper whipped frosting crown!
    // Curled whipped-cream swirl tip curving playfully up-right
    pb.bezierBranch(cx - 2, 34, cx + 8, 22, cx + 18, 26, 11, 3, (x, y, t, side) => {
      return side > 0.3 ? '#ffc2e2' : (side < -0.2 ? '#de4993' : '#ff78bc');
    });

    // Pastel sky-blue piped icing ribbon swirling between frosting tiers!
    pb.bezierBranch(cx - 62, 74, cx, 86, cx + 62, 72, 3.2, 3.2, (x, y, t, side) => {
      return side > 0.25 ? '#c7f7ff' : (side < -0.3 ? '#4bb8d9' : '#7ae3f7');
    });
    pb.bezierBranch(cx - 46, 56, cx, 66, cx + 46, 54, 2.8, 2.8, (x, y, t, side) => {
      return side > 0.25 ? '#c7f7ff' : (side < -0.3 ? '#4bb8d9' : '#7ae3f7');
    });

    // Fat glossy pink frosting drips oozing playfully down over the yellow cupcake liner!
    const drips = [
      [-58, 86, 6, 10], [-44, 89, 7, 13], [-28, 91, 6, 9], [-12, 91, 7, 11],
      [6, 91, 6, 14], [22, 90, 7, 10], [38, 89, 6, 13], [54, 86, 6, 9]
    ];
    for (const [dx, dy, rx, ry] of drips) {
      pb.ellipse(cx + dx, dy, rx, ry, '#e84d9a');
      pb.ellipse(cx + dx - 1, dy - 2, rx - 1.5, ry - 3, '#ff73b8');
      pb.ellipse(cx + dx - 2, dy - 4, 2, 3, '#ffc7e5');
    }

    // 3D Colorful Sprinkles studded across the pink cupcake dome!
    for (const [dx, dy, ci] of [
      [-42, 68, 1], [-22, 62, 2], [4, 72, 3], [28, 66, 0], [46, 70, 1],
      [-28, 46, 2], [14, 48, 1], [-8, 52, 4], [32, 50, 3], [-14, 36, 1]
    ]) {
      pb.rect(cx + dx, dy + 1, 4, 1, '#a82c6b');
      pb.rect(cx + dx, dy, 4, 2, sprCols[ci]);
      pb.set(cx + dx, dy, '#ffffff');
    }

    if (winter) {
      // Plush winter snow pillows tucked on top frosting coils without hiding the pink cupcake!
      pb.ellipse(cx - 2, 34, 24, 8, '#ffffff');
      pb.ellipse(cx - 28, 50, 18, 6, '#ebf7ff');
      pb.ellipse(cx + 28, 50, 18, 6, '#e0f2fc');
    }

    // Giant Glossy Maraschino Cherry + Three Glowing Striped Birthday Candles!
    pb.bezierBranch(cx + 1, 18, cx + 6, 9, cx + 14, 7, 1.5, 1.0, () => '#4fa342');
    pb.ellipse(cx, 26, 11, 10, '#c72233');
    pb.ellipse(cx - 1, 24, 8.5, 7.5, '#f03e4f');
    pb.ellipse(cx - 4, 21, 3.5, 2.5, '#ffb3bc');
    pb.set(cx - 5, 20, '#ffffff');

    const animPatches = [];
    for (const [bx, byTop, stripeC, phase] of [
      [cx - 34, 20, '#52c4f5', 0],
      [cx + 34, 20, '#62e0b4', 0.33],
      [cx - 52, 42, '#ffcf47', 0.66]
    ]) {
      pb.rect(bx - 3, byTop, 7, 25, '#fffaf0');
      pb.rect(bx + 2, byTop, 2, 25, '#e8d8c0');
      for (let cy = byTop + 3; cy <= byTop + 21; cy += 6) {
        pb.rect(bx - 3, cy, 7, 3, stripeC);
      }
      pb.set(bx, byTop - 1, '#3b241c');
      animPatches.push(buildFlamePatch({
        cx: bx, baseY: byTop - 2, rx: 3.2, ry: 4.8,
        frames: 6, fps: 8,
        outerCol: '#ff9f2e', midCol: '#ffe859', coreCol: '#ffffff',
        outlineCol: '#4a1d3d', phase
      }));
    }

    // Gently Breeze-Swaying Hanging Cupcake Signboard (4-frame pendulum swing matching Golden Oak's craft!)
    {
      const sw = 34, sh = 34;
      const sx0 = cx + 97, sy0 = 212;
      const swayFrames = [];
      const shifts = [0, 1, 0, -1];
      for (let f = 0; f < 4; f++) {
        const dx = shifts[f];
        const spb = new PixelBuf(sw, sh);
        // Hanging iron chains pivoting gently from the static bracket hooks (local x=10 & 23, y=1)
        spb.line(10, 1, 10 + dx, 7, '#52344f', 1);
        spb.line(23, 1, 23 + dx, 7, '#52344f', 1);
        const pcx = 17 + dx, pcy = 17;
        // Golden-rimmed circular bakery plaque + sculpted cupcake & glossy cherry!
        spb.ellipse(pcx, pcy, 13, 12, '#f5c73d');
        spb.ellipse(pcx, pcy, 11, 10, '#fff7e8');
        spb.rect(pcx - 6, pcy + 2, 12, 6, '#e8b048');
        spb.ellipse(pcx, pcy - 1, 8, 5.5, '#ff6eb5');
        spb.ellipse(pcx - 1, pcy - 3, 5, 3, '#ffb3da');
        spb.ellipse(pcx, pcy - 7, 2.5, 2.5, '#e63946');
        spb.outline('#4a1d3d');
        // Subtle cherry & gold-rim specular glint on sway peaks
        spb.set(pcx - 1, pcy - 8, '#ffffff');
        if (f === 1) spb.set(pcx - 9, pcy - 6, '#fff8c4');
        else if (f === 3) spb.set(pcx + 8, pcy - 6, '#fff8c4');
        swayFrames.push(spb.toCanvas());
      }
      animPatches.push({ x: sx0, y: sy0, frames: swayFrames, fps: 3 });
    }

    // Cute Pastel-Trimmed Wooden A-Frame Sidewalk Cupcake Menu Board beside Sugarcube Entrance!
    const ax0 = cx - 54, ay0 = groundY - 22;
    pb.line(ax0 + 2, ay0 + 21, ax0 + 6, ay0 + 2, '#b86888', 2);
    pb.line(ax0 + 14, ay0 + 21, ax0 + 10, ay0 + 2, '#b86888', 2);
    pb.rect(ax0 + 2, ay0 + 4, 13, 15, '#ff8fc4');
    pb.rect(ax0 + 3, ay0 + 5, 11, 13, '#fff9eb');
    // Miniature pastel cupcake sketch on sidewalk A-frame board
    pb.rect(ax0 + 6, ay0 + 12, 5, 4, '#f2b866');
    pb.ellipse(ax0 + 8, ay0 + 11, 3.2, 2.2, '#ff6ea8');
    pb.set(ax0 + 8, ay0 + 8, '#e63946');
    pb.rect(ax0 + 5, ay0 + 16, 7, 1, '#9c6e85');

    if (spring) {
      pb.dustPetals(124, 218, 211, 14);
    } else if (autumn) {
      pb.dustAutumnLeaves(124, 218, 223, 13);
      drawPumpkin(pb, cx - 34, groundY - 4, 5);
      drawPumpkin(pb, cx + 33, groundY - 3, 4);
    }

    pb.outline('#4a1d3d');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches,
      glowPoints: [
        { x: cx - 62, y: 242, r: 44, color: '255, 194, 150' },
        { x: cx + 62, y: 242, r: 44, color: '255, 194, 150' },
        { x: cx - 14, y: 108, r: 30, color: '255, 198, 154' },
        { x: cx - 34, y: 14, r: 22, color: '255, 174, 96' },
        { x: cx + 34, y: 14, r: 22, color: '255, 174, 96' },
        { x: cx - 52, y: 36, r: 20, color: '255, 174, 96' }
      ],
      smokePoints: [
        { x: cx - 78, y: 57, color: '#ffe6f4' },
        { x: cx + 78, y: 41, color: '#ffe6f4' }
      ]
    };
  }

  // =========================================================================
  // M6 HOME #3: CAROUSEL BOUTIQUE (Rarity!)
  // Faithfully hand-crafted MLP:FiM Parisian/Victorian Circular Carousel Pavilion:
  // - True 3/4 cylindrical curved alabaster rotunda + matching right turret
  // - Fluted lavender-white carousel columns with gilded capitals
  // - Tall arched sky-blue boutique display windows with purple velvet drapes
  //   and detailed princess ballgown / gala dress mannequins!
  // - Ornate arched double doors + sparkling sky-blue 3-diamond crest
  // - Curved gilded gold-and-white scalloped carousel crown fascia adorned with
  //   miniature golden carousel-pony medallions & draped magenta/gold swags!
  // - Sweeping CONCAVE royal-purple & orchid-magenta striped tent roofs topped
  //   with gleaming golden finial orbs, spires & fluttering split-tail pennant!
  // =========================================================================
  function buildCarouselBoutique(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 308, h = 324;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 154, groundY = 304;
    drawShadow(ctx, cx, groundY + 2, 122, 22, 0.24);

    const pb = new PixelBuf(w, h);

    // 1. MATCHING RIGHT-HAND CYLINDRICAL CAROUSEL TURRET (x: 204..274, y: 118..296)
    const turCx = 238, turHalf = 34, turSag = 5;
    for (let x = turCx - turHalf; x <= turCx + turHalf; x++) {
      const u = (x - turCx) / turHalf;
      const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * turSag);
      const yTop = 190 + sag, yBot = groundY - 12 + sag;
      for (let y = yTop; y <= yBot; y++) {
        let col = '#f6efff';
        if (y > yBot - 11) col = u > 0.4 ? '#b090db' : '#cbaef0';
        else if (y < yTop + 8) col = '#d5c2ed';
        else if (u < -0.4) col = '#ffffff';
        else if (u > 0.55) col = '#d4c3eb';
        else if (u > 0.25) col = '#e6dbf7';
        pb.set(x, y, col);
      }
    }
    // Turret pilasters & gilded cornice
    for (const tx of [turCx - 31, turCx + 26]) {
      pb.rect(tx, 193, 5, 96, '#dcc7f7');
      pb.rect(tx + 1, 193, 2, 96, '#f8f2ff');
      pb.rect(tx - 1, 192, 7, 3, '#f2c94c');
    }
    // Turret arched balcony window + tiny ornate wrought-iron Juliet balcony!
    drawArchedWindow(pb, turCx, 212, 11, 32, '#7846a6', '#c2f7ff', '#70d4ed', {
      glassLo: '#4ab6d9', glint: true, winter
    });
    // Purple curtain drape inside turret window
    pb.rect(turCx - 9, 218, 3, 18, '#8c3fa8');
    pb.rect(turCx + 7, 218, 3, 18, '#8c3fa8');
    // Miniature curved gilded Juliet balcony
    pb.rect(turCx - 16, 244, 32, 4, '#d9c2f2');
    pb.rect(turCx - 16, 244, 32, 1, '#ffffff');
    pb.rect(turCx - 16, 236, 32, 2, '#f2c94c');
    for (let bx = turCx - 14; bx <= turCx + 14; bx += 5) pb.rect(bx, 238, 1, 6, '#e6b835');

    // Turret Sweeping CONCAVE Striped Purple/Magenta Tent Roof! (y: 122..196 — ZERO scanline gaps!)
    for (let y = 122; y <= 190; y++) {
      const f = (y - 122) / 68;
      const half = Math.round(2 + Math.pow(f, 1.55) * 39);
      for (let x = turCx - half; x <= turCx + half; x++) {
        const u = (x - turCx) / Math.max(1, half);
        const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 6 * f);
        const st = Math.floor((u + 1.0) * 3.5) % 2 === 0;
        let col;
        if (st) col = u > 0.45 ? '#54237a' : (u < -0.35 ? '#914ec4' : '#6f389c');
        else col = u > 0.45 ? '#9e2e8b' : (u < -0.35 ? '#e66acc' : '#cb52b8');
        if (winter && f < 0.48 && Math.abs(u) < 0.85) col = f < 0.28 ? '#ffffff' : '#dceef9';
        pb.set(x, y + sag, col);
        pb.set(x, y + sag + 1, col);
      }
    }
    // Turret curved gilded scalloped carousel trim
    for (let x = turCx - 41; x <= turCx + 41; x++) {
      const u = (x - turCx) / 41;
      const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 6);
      const sc = Math.round(Math.abs(Math.sin((x - turCx) * 0.36)) * 3);
      pb.rect(x, 188 + sag, 1, 3, '#f2c94c');
      pb.rect(x, 191 + sag, 1, 3 + sc, sc > 1 ? '#ffffff' : '#ebd9f7');
      pb.set(x, 194 + sag + sc, '#e6b835');
    }
    // Turret golden spire + finial orb (mini pennant animated in animPatches!)
    pb.rect(turCx - 1, 98, 3, 25, '#e6b835');
    pb.set(turCx - 1, 102, '#fff5b8');
    pb.ellipse(turCx, 108, 4, 4, '#f2c94c');
    pb.set(turCx - 1, 107, '#ffffff');

    // 2. MAIN CIRCULAR ALABASTER CAROUSEL PAVILION ROTUNDA (roofCx: 136, half: 88, sag: 11px!)
    const roofCx = 136, rotHalf = 88, rotSag = 11;
    for (let x = roofCx - rotHalf; x <= roofCx + rotHalf; x++) {
      const u = (x - roofCx) / rotHalf;
      const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * rotSag);
      const yTop = 172 + sag;
      const yBot = groundY - 12 + sag;
      for (let y = yTop; y <= yBot; y++) {
        let col = '#f9f5ff';
        if (y > yBot - 13) {
          // Curved lavender marble plinth with gilded trim line
          col = u > 0.45 ? '#b394de' : (u < -0.45 ? '#e0cff7' : '#cbb2ed');
          if (y === yBot - 13) col = '#f2c94c';
          else if (y === yBot - 12) col = '#ffffff';
        } else if (y < yTop + 10) {
          col = '#d7c5f0'; // soft shadow cast beneath scalloped carousel eaves
        } else if (u < -0.52) {
          col = '#ffffff';
        } else if (u > 0.58) {
          col = '#d8c8f0';
        } else if (u > 0.30) {
          col = '#eae0fa';
        }
        pb.set(x, y, col);
      }
    }

    // Fluted Lavender-White Carousel Columns with Ornate Gilded Capitals & Plinths!
    const colOffsets = [-82, -37, 30, 75];
    for (const ox of colOffsets) {
      const colX = roofCx + ox;
      const u = (colX + 4 - roofCx) / rotHalf;
      const sag = Math.round(Math.sqrt(Math.max(0, 1 - Math.min(1, u * u))) * rotSag);
      const yTop = 176 + sag;
      const yBot = groundY - 12 + sag;
      const colH = yBot - yTop;
      pb.rect(colX, yTop, 9, colH, '#decbf7');
      pb.rect(colX + 1, yTop, 2, colH, '#ffffff');     // bright left flute
      pb.rect(colX + 4, yTop, 1, colH, '#c4a6eb');     // center flute groove
      pb.rect(colX + 7, yTop, 2, colH, '#a682d6');     // shaded right edge
      // Ornate gilded capital
      pb.rect(colX - 2, yTop - 2, 13, 5, '#f2c94c');
      pb.rect(colX - 2, yTop - 2, 13, 1, '#fff5ba');
      pb.ellipse(colX - 1, yTop + 3, 2, 2, '#e6b835');
      pb.ellipse(colX + 9, yTop + 3, 2, 2, '#c9981e');
      // Stepped lavender plinth base
      pb.rect(colX - 2, yBot - 6, 13, 7, '#c7a8ed');
      pb.rect(colX - 2, yBot - 6, 13, 1, '#f5edff');
    }

    // Tall Arched Sky-Blue Boutique Display Windows with Purple Velvet Curtains & Gala Dress Mannequins!
    const drawBoutiqueWindow = (wx, dressKind) => {
      const u = (wx - roofCx) / rotHalf;
      const sag = Math.round(Math.sqrt(Math.max(0, 1 - Math.min(1, u * u))) * rotSag);
      const wTop = 198 + sag, hw = 16, wh = 58;
      // Ornate gold & royal-purple arched casing
      for (let y = wTop - 3; y <= wTop + wh + 2; y++) {
        for (let x = wx - hw - 3; x <= wx + hw + 3; x++) {
          if (y < wTop + hw && Math.hypot((x - wx) / (hw + 3), (y - (wTop + hw)) / (hw + 3)) > 1.0) continue;
          const outer = Math.abs(x - wx) >= hw + 2 || (y < wTop + hw && Math.hypot((x - wx) / (hw + 3), (y - (wTop + hw)) / (hw + 3)) > 0.88);
          pb.set(x, y, outer ? '#7a42a8' : '#f2c94c');
        }
      }
      // Luminous sky-blue glass interior
      for (let y = wTop; y < wTop + wh; y++) {
        for (let x = wx - hw; x <= wx + hw; x++) {
          if (y < wTop + hw && Math.hypot((x - wx) / hw, (y - (wTop + hw)) / hw) > 1.0) continue;
          const relY = (y - wTop) / wh;
          let gc = relY < 0.38 ? '#c7f7ff' : (relY < 0.74 ? '#7bdcf2' : '#52bce0');
          if ((x - wx) + (y - wTop) === -4 && relY < 0.52) gc = '#ffffff';
          pb.set(x, y, gc);
        }
      }
      // Royal-purple velvet curtains draped gracefully along upper window sides!
      for (let dy = 0; dy < 34; dy++) {
        const cw = Math.max(2, Math.round(6 - dy * 0.14 + Math.sin(dy * 0.25) * 1.2));
        if (wTop + dy >= wTop + hw - 4) {
          pb.rect(wx - hw + 1, wTop + dy, cw, 1, dy % 4 === 0 ? '#6e2e8f' : '#9c4ec2');
          pb.rect(wx + hw - cw, wTop + dy, cw, 1, dy % 4 === 0 ? '#6e2e8f' : '#9c4ec2');
        }
      }
      // Golden curtain tie-backs
      pb.rect(wx - hw + 1, wTop + 26, 4, 2, '#f5ca42');
      pb.rect(wx + hw - 4, wTop + 26, 4, 2, '#f5ca42');

      // Detailed Sculpted Gala Dress Mannequin on gleaming golden stand!
      pb.rect(wx - 1, wTop + 18, 3, 36, '#e6b835'); // golden stand rod
      pb.rect(wx - 6, wTop + 53, 13, 3, '#f2c94c'); // stand base
      pb.ellipse(wx, wTop + 19, 3, 3, '#fff0c2');   // sculpted mannequin finial head
      if (dressKind === 'pink') {
        // Rose-pink Grand Galloping Gala Princess Ballgown!
        pb.fillPoly([[wx - 5, wTop + 24], [wx + 5, wTop + 24], [wx + 3, wTop + 34], [wx - 3, wTop + 34]], '#ff61ad');
        pb.fillPoly([[wx - 4, wTop + 34], [wx + 4, wTop + 34], [wx + 10, wTop + 50], [wx - 10, wTop + 50]], (x, y) => {
          const fold = Math.abs(x - wx) % 4 === 0;
          if (y > wTop + 47) return '#ffffff'; // lace hem!
          return fold ? '#e34995' : (x < wx ? '#ffa8d6' : '#ff7ec0');
        });
        pb.rect(wx - 5, wTop + 33, 11, 2, '#ffffff'); // pearl waist sash
        pb.set(wx, wTop + 33, '#7ae4ff');             // diamond brooch!
      } else {
        // Golden & Turquoise Royal Couture Evening Gown!
        pb.fillPoly([[wx - 5, wTop + 24], [wx + 5, wTop + 24], [wx + 3, wTop + 34], [wx - 3, wTop + 34]], '#3bc7d9');
        pb.fillPoly([[wx - 4, wTop + 34], [wx + 4, wTop + 34], [wx + 10, wTop + 50], [wx - 10, wTop + 50]], (x, y) => {
          const fold = Math.abs(x - wx) % 4 === 0;
          if (y > wTop + 47) return '#fff5b8';
          return fold ? '#d6a429' : (x < wx ? '#ffe885' : '#f2c94c');
        });
        pb.rect(wx - 5, wTop + 33, 11, 2, '#4ce0f5'); // turquoise ribbon sash
        pb.set(wx, wTop + 33, '#ff6eb5');             // ruby brooch!
      }
      // Window cross-mullion & curved alabaster sill
      pb.rect(wx - hw + 1, wTop + 20, hw * 2 - 1, 1, '#7a42a8');
      pb.rect(wx - hw - 4, wTop + wh + 1, hw * 2 + 9, 4, '#c7aceb');
      pb.rect(wx - hw - 4, wTop + wh + 1, hw * 2 + 9, 1, '#ffffff');
      if (winter) pb.rect(wx - hw - 3, wTop + wh - 1, hw * 2 + 7, 2, '#ffffff');
    };

    drawBoutiqueWindow(roofCx - 59, 'pink');
    drawBoutiqueWindow(roofCx + 53, 'gold');

    // Ornate Arched Boutique Double Door + Curved Cobblestone/Marble Porch Steps!
    for (let s = 0; s < 3; s++) {
      const sy = groundY - 2 - s * 4;
      const shw = 29 - s * 3;
      for (let x = roofCx - shw; x <= roofCx + shw; x++) {
        const u = (x - roofCx) / shw;
        const sag = Math.round((1 - u * u) * 3);
        pb.rect(x, sy + sag, 1, 4, s === 0 ? '#c9bce0' : (s === 1 ? '#e2d7f5' : '#f5efff'));
        pb.set(x, sy + sag, '#ffffff');
      }
    }
    for (let y = 216; y <= groundY - 7; y++) {
      for (let x = roofCx - 20; x <= roofCx + 20; x++) {
        const dx = x - roofCx, dy = y - 236;
        const dA = Math.hypot(dx / 20, dy / 20);
        if (y < 236 && dA > 1.0) continue;
        const goldOuter = Math.abs(dx) >= 17 || (y < 236 && dA > 0.85);
        const rimDark = !goldOuter && (Math.abs(dx) === 16 || (y < 236 && dA > 0.78));
        let col = '#b27ae6';
        if (goldOuter) col = dx < 0 ? '#ffe680' : '#e6b835';
        else if (rimDark) col = '#683696';
        else if (Math.abs(dx) <= 1) col = '#572882';
        else if (dx < -4) col = '#c796f5';
        pb.set(x, y, col);
      }
    }
    // Arched door sky-blue glass panes & gilded filigree handles
    pb.rect(roofCx - 13, 234, 10, 22, '#b8f4ff');
    pb.rect(roofCx + 3, 234, 10, 22, '#b8f4ff');
    pb.rect(roofCx - 13, 244, 10, 1, '#f2c94c');
    pb.rect(roofCx + 3, 244, 10, 1, '#f2c94c');
    // Lower raised lilac panels
    pb.rect(roofCx - 13, 264, 10, 22, '#965ec9');
    pb.rect(roofCx + 3, 264, 10, 22, '#965ec9');
    pb.rect(roofCx - 4, 260, 2, 4, '#ffe680');
    pb.rect(roofCx + 2, 260, 2, 4, '#ffe680');

    // RARITY'S SPARKLING SKY-BLUE 3-DIAMOND CREST Medallion crowning the main entrance!
    pb.ellipse(roofCx, 200, 21, 13, '#f2c94c');
    pb.ellipse(roofCx, 200, 19, 11, '#5e2c8a'); // royal violet velvet backing so diamonds gleam!
    const drawDiamond = (dx, dy, r) => {
      for (let oy = -r; oy <= r; oy++) {
        const hw = Math.max(0, Math.round((1 - Math.abs(oy) / r) * (r * 0.72)));
        for (let ox = -hw; ox <= hw; ox++) {
          pb.set(dx + ox, dy + oy, ox < 0 ? '#c2f9ff' : '#4ec4e8');
        }
      }
      pb.set(dx - 1, dy - Math.floor(r * 0.35), '#ffffff');
    };
    drawDiamond(roofCx, 198, 7);
    drawDiamond(roofCx - 11, 202, 5);
    drawDiamond(roofCx + 11, 202, 5);

    // 3. SWEEPING CONCAVE STRIPED PURPLE & MAGENTA CAROUSEL TENT ROOF! (y: 44..172 — ZERO scanline gaps!)
    for (let y = 44; y <= 168; y++) {
      const f = (y - 44) / 124; // 0 spire .. 1 flaring eaves
      const half = Math.round(4 + Math.pow(f, 1.56) * 102);
      for (let x = roofCx - half; x <= roofCx + half; x++) {
        const u = (x - roofCx) / Math.max(1, half);
        const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 13 * f);
        const py = y + sag;
        // 10 crisp sweeping canopy stripes converging smoothly into pinnacle!
        const sPos = (u + 1.0) * 5.0;
        const stripe = Math.floor(sPos) % 2 === 0;
        const isRib = Math.abs(sPos - Math.round(sPos)) < 0.045 && f > 0.16;
        let col;
        if (isRib) {
          col = u > 0.4 ? '#421863' : '#572282';
        } else if (stripe) {
          col = u > 0.45 ? '#52227a' : (u < -0.35 ? '#9654cc' : '#6f389c');
        } else {
          col = u > 0.45 ? '#9c2d89' : (u < -0.35 ? '#eb73d3' : '#cb52b8');
        }
        // Subtle sunlit satin sheen along left concave face
        if (!isRib && u > -0.62 && u < -0.24 && f > 0.18 && f < 0.85) {
          col = stripe ? '#ab6be0' : '#f599e3';
        }
        if (winter && f < 0.44 + Math.sin(u * 12) * 0.04) {
          col = f < 0.25 ? '#ffffff' : '#dceef9';
        }
        pb.set(x, py, col);
        pb.set(x, py + 1, col);
      }
    }

    // 4. ICONIC CURVED GILDED GOLD-AND-WHITE SCALLOPED CAROUSEL FASCIA + GOLDEN PONY MEDALLIONS!
    for (let x = roofCx - 107; x <= roofCx + 107; x++) {
      const u = (x - roofCx) / 107;
      const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 13);
      const y0 = 164 + sag;
      // Upper gilded crown band
      pb.rect(x, y0, 1, 3, '#f2c94c');
      pb.set(x, y0, '#fff7c2');
      // Ivory-white decorative carousel canopy fascia band (height 12px)
      pb.rect(x, y0 + 3, 1, 11, u > 0.5 ? '#dcd0ed' : '#fffaff');
      // Draped orchid-magenta swag curve repeating across fascia!
      const swagPhase = ((x - (roofCx - 107)) % 24) / 24;
      const swagY = Math.round(Math.sin(swagPhase * Math.PI) * 5);
      pb.rect(x, y0 + 4 + swagY, 1, 2, '#d94fa6');
      // Scalloped lower gold-edged carousel bunting!
      const sc = Math.round(Math.abs(Math.sin(swagPhase * Math.PI)) * 4);
      pb.rect(x, y0 + 14, 1, 2 + sc, '#fff5ff');
      pb.rect(x, y0 + 15 + sc, 1, 2, '#e6b835');
    }
    // Miniature Sculpted Golden Carousel-Pony Medallions along the Curved Fascia!
    for (let i = -3; i <= 3; i++) {
      const mx = roofCx + i * 28;
      const u = (mx - roofCx) / 107;
      const sag = Math.round(Math.sqrt(Math.max(0, 1 - Math.min(1, u * u))) * 13);
      const my = 172 + sag;
      pb.ellipse(mx, my, 7, 5.5, '#f2c94c');
      pb.ellipse(mx, my, 5.5, 4, '#6f389c');
      // Tiny gleaming golden prancing carousel-pony silhouette inside medallion!
      pb.rect(mx - 3, my, 6, 2, '#ffe885');
      pb.rect(mx + 1, my - 3, 2, 3, '#ffe885');
      pb.set(mx + 3, my - 2, '#fff8cc');
      pb.set(mx - 3, my + 2, '#f2c94c'); pb.set(mx + 2, my + 2, '#f2c94c');
    }

    // 5. GLEAMING GOLDEN FINIAL ORB & TALL SPIRE (Fluttering pennants & sparkles animated in animPatches!)
    pb.ellipse(roofCx, 45, 9, 4, '#e6b835');
    pb.ellipse(roofCx, 43, 7, 3, '#ffe885');
    pb.rect(roofCx - 2, 12, 4, 32, '#e6b835');
    pb.rect(roofCx - 1, 12, 1, 32, '#fff7c2');
    pb.ellipse(roofCx, 22, 6, 6, '#f2c94c');
    pb.ellipse(roofCx - 2, 20, 3, 2.5, '#fff9d6');
    pb.rect(roofCx - 1, 5, 2, 9, '#ffe885');

    if (spring) {
      pb.dustPetals(48, 174, 241, 15);
    } else if (autumn) {
      pb.dustAutumnLeaves(48, 174, 251, 14);
      pb.rect(roofCx - 24, groundY - 3, 2, 1, '#f0be42');
      pb.rect(roofCx + 22, groundY - 4, 2, 1, '#d64b2e');
    }

    pb.outline('#3b1a54');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const animPatches = [
      buildWavingFlagPatch({
        anchorX: roofCx + 2, anchorY: 12, len: 28, height: 9,
        frames: 8, fps: 8, amp: 2.4, freq: 0.28,
        col: '#d63e94', hiCol: '#ff85d0', shCol: '#9e266d',
        borderCol: '#f5ca42', outlineCol: '#3b1a54',
        shape: 'swallowtail', phase: 0
      }),
      buildWavingFlagPatch({
        anchorX: turCx + 2, anchorY: 100, len: 15, height: 6,
        frames: 8, fps: 8, amp: 1.8, freq: 0.36,
        col: '#e64ca3', hiCol: '#ff8fd2', shCol: '#a62873',
        borderCol: '#f5ca42', outlineCol: '#3b1a54',
        shape: 'taper', phase: 0.37
      }),
      buildSparklePatch({
        points: [{ x: roofCx, y: 6, col: '#fff7c2', big: true, offset: 0 }],
        frames: 12, fps: 5
      }),
      buildSparklePatch({
        points: [
          { x: roofCx, y: 195, col: '#b8f7ff', big: true, offset: 1 },
          { x: roofCx - 11, y: 201, col: '#9eeeff', big: false, offset: 5 },
          { x: roofCx + 11, y: 201, col: '#9eeeff', big: false, offset: 9 },
          { x: roofCx - 59, y: 239, col: '#9ef2ff', big: false, offset: 3 },
          { x: roofCx + 53, y: 240, col: '#ffb8e0', big: false, offset: 7 }
        ],
        frames: 12, fps: 5
      })
    ];

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches,
      glowPoints: [
        { x: roofCx - 59, y: 230, r: 42, color: '164, 228, 255' },
        { x: roofCx + 53, y: 230, r: 42, color: '164, 228, 255' },
        { x: turCx, y: 228, r: 30, color: '204, 168, 255' },
        { x: roofCx, y: 200, r: 24, color: '204, 168, 255' }
      ]
    };
  }

  return {
    buildGoldenOakLibrary,
    buildSugarcubeCorner,
    buildCarouselBoutique
  };
})();
