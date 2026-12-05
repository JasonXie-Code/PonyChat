const PonyvilleGardenSprites = (function () {
  'use strict';

  const {
    normalizeSeason, makeCanvas, hash2, PixelBuf, drawShadow, fillPainterlyCanopy, drawPumpkin
  } = PonyvilleSpriteTools;

  function buildTreeVariant(kind, seasonArg, seed, sizeTier, fruitCount) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const tier = sizeTier || 'md';

    let w = 78, h = 92, cx = 39, groundY = 84;
    if (tier === 'sm') { w = 56; h = 68; cx = 28; groundY = 62; }
    else if (tier === 'lg') { w = 94; h = 110; cx = 47; groundY = 100; }

    const { c, ctx } = makeCanvas(w, h);

    // Wider Soft Multi-Layered Dappled Canopy Ground Shade!
    if (tier === 'sm') {
      drawShadow(ctx, cx, groundY + 1, 25, 8, 0.10);
      drawShadow(ctx, cx, groundY + 1, 20, 6.5, 0.16);
      drawShadow(ctx, cx, groundY + 1, 10, 3.5, 0.12);
    } else if (tier === 'lg') {
      drawShadow(ctx, cx, groundY + 1, 46, 14.5, 0.10);
      drawShadow(ctx, cx, groundY + 1, 38, 11.5, 0.16);
      drawShadow(ctx, cx, groundY + 1, 21, 6.5, 0.13);
    } else {
      drawShadow(ctx, cx, groundY + 1, 33, 10, 0.11);
      drawShadow(ctx, cx, groundY + 1, 27, 8.5, 0.16);
      drawShadow(ctx, cx, groundY + 1, 14, 4.5, 0.12);
    }

    const trunk = new PixelBuf(w, h);
    const trunkTop = tier === 'sm' ? 32 : (tier === 'lg' ? 52 : 46);
    const baseHalf = tier === 'sm' ? 3 : (tier === 'lg' ? 5.5 : 4);
    const flareH   = tier === 'sm' ? 6 : (tier === 'lg' ? 12 : 8);
    const flareW   = tier === 'sm' ? 2.6 : (tier === 'lg' ? 5.5 : 3.5);
    for (let y = trunkTop; y <= groundY; y++) {
      const half = Math.round(baseHalf + (y > groundY - flareH ? Math.pow((y - (groundY - flareH)) / flareH, 1.4) * flareW : 0));
      for (let x = cx - half; x <= cx + half; x++) {
        const ridge = Math.sin(x * 0.75 + y * 0.14);
        let col;
        if (kind === 'everfree') {
          col = x < cx - 1 ? '#574969' : (x > cx + 1 ? '#251e30' : (ridge > 0.35 ? '#483b59' : '#362d42'));
          if (y < trunkTop + 8) col = '#221a2e';
        } else {
          col = x < cx - 1 ? (ridge > -0.2 ? '#a6724b' : '#8f5e3b') : (x > cx + 1 ? '#54321c' : (ridge > 0.4 ? '#875736' : '#73482b'));
          if (y < trunkTop + 8) col = '#4f2f1a';
        }
        trunk.set(x, y, col);
      }
    }
    // Mature mother tree gets sturdy branching upper forks & gentle root knuckles!
    if (tier === 'lg') {
      const bColL = kind === 'everfree' ? '#483b59' : '#8f5e3b';
      const bColR = kind === 'everfree' ? '#251e30' : '#54321c';
      trunk.line(cx - 2, trunkTop + 10, cx - 14, trunkTop - 2, bColL, 4);
      trunk.line(cx + 2, trunkTop + 10, cx + 14, trunkTop - 2, bColR, 4);
    }
    trunk.outline(kind === 'everfree' ? '#171221' : '#361f12');

    const canopy = new PixelBuf(w, h);
    let puffs;
    let canopyBounds;
    if (tier === 'sm') {
      puffs = [
        { x: cx - 11, y: 31, rx: 11, ry: 9.5, z: 0, lobes: 6 },
        { x: cx + 11, y: 31, rx: 11, ry: 9.5, z: 0, lobes: 6 },
        { x: cx,      y: 33, rx: 13, ry: 9.5, z: 1, lobes: 6 },
        { x: cx - 7,  y: 21, rx: 11, ry: 9.5, z: 1, lobes: 6 },
        { x: cx + 7,  y: 21, rx: 11, ry: 9.5, z: 1, lobes: 6 },
        { x: cx,      y: 16, rx: 12, ry: 9,   z: 2, lobes: 6 }
      ];
      canopyBounds = { x0: 3, x1: w - 4, y0: 4, y1: 46 };
    } else if (tier === 'lg') {
      puffs = [
        { x: cx - 23, y: 52, rx: 18, ry: 15, z: 0, lobes: 6 },
        { x: cx + 23, y: 52, rx: 18, ry: 15, z: 0, lobes: 6 },
        { x: cx - 10, y: 56, rx: 18, ry: 14, z: 1, lobes: 7 },
        { x: cx + 10, y: 56, rx: 18, ry: 14, z: 1, lobes: 7 },
        { x: cx - 18, y: 36, rx: 19, ry: 16, z: 1, lobes: 7 },
        { x: cx + 18, y: 36, rx: 19, ry: 16, z: 1, lobes: 7 },
        { x: cx,      y: 41, rx: 21, ry: 15, z: 2, lobes: 7 },
        { x: cx - 10, y: 24, rx: 17, ry: 14, z: 2, lobes: 7 },
        { x: cx + 10, y: 24, rx: 17, ry: 14, z: 2, lobes: 7 },
        { x: cx,      y: 19, rx: 19, ry: 14, z: 3, lobes: 8 }
      ];
      canopyBounds = { x0: 3, x1: w - 4, y0: 3, y1: 74 };
    } else {
      puffs = [
        { x: cx - 16, y: 41, rx: 16, ry: 13, z: 0, lobes: 6 },
        { x: cx + 16, y: 41, rx: 16, ry: 13, z: 0, lobes: 6 },
        { x: cx,      y: 44, rx: 18, ry: 13, z: 1, lobes: 7 },
        { x: cx - 10, y: 28, rx: 15, ry: 13, z: 1, lobes: 6 },
        { x: cx + 10, y: 28, rx: 15, ry: 13, z: 1, lobes: 6 },
        { x: cx,      y: 21, rx: 17, ry: 13, z: 2, lobes: 7 }
      ];
      canopyBounds = { x0: 3, x1: w - 4, y0: 4, y1: 62 };
    }

    let pal;
    let outCol = winter ? '#3c5a73' : '#1f4522';

    if (kind === 'everfree') {
      if (spring) pal = { hi: '#4ca68a', hi2: '#398774', mid: '#286961', sh: '#1d4f4f', deep: '#13363b', wMid: '#6891a6', wSh: '#29575c', wDeep: '#193840' };
      else if (autumn) pal = { hi: '#8f6b58', hi2: '#6e4e4a', mid: '#4d3a47', sh: '#362a3b', deep: '#221a29', wMid: '#6891a6', wSh: '#29575c', wDeep: '#193840' };
      else pal = { hi: '#397d72', hi2: '#2c665f', mid: '#225252', sh: '#1a3f45', deep: '#122b33', wMid: '#6891a6', wSh: '#29575c', wDeep: '#193840' };
      outCol = '#171f2b';
    } else if (kind === 'whitetail') {
      if (spring) {
        pal = { hi: '#e8fa84', hi2: '#b8eb67', mid: '#80cc4e', sh: '#53993b', deep: '#326629', wMid: '#d99a59', wSh: '#b85c30', wDeep: '#7d331d' };
        outCol = '#244a1f';
      } else if (autumn) {
        pal = { hi: '#ffe254', hi2: '#f79c2d', mid: '#de4c26', sh: '#b0271d', deep: '#751516', wMid: '#d99a59', wSh: '#b85c30', wDeep: '#7d331d' };
        outCol = '#4a1010';
      } else {
        pal = { hi: '#ffd059', hi2: '#f2a93b', mid: '#db6e30', sh: '#bf4b26', deep: '#8f301b', wMid: '#d99a59', wSh: '#b85c30', wDeep: '#7d331d' };
        outCol = winter ? '#3c5a73' : '#572214';
      }
    } else if (kind === 'blossom') {
      if (spring) {
        pal = { hi: '#fff2f8', hi2: '#ffcce5', mid: '#ff96c8', sh: '#de629c', deep: '#a83c72', wMid: '#8fbcd9', wSh: '#3d7355', wDeep: '#244d38' };
        outCol = '#5c2142';
      } else if (autumn) {
        pal = { hi: '#ff8a52', hi2: '#ed5632', mid: '#d63b29', sh: '#a12320', deep: '#691418', wMid: '#8fbcd9', wSh: '#3d7355', wDeep: '#244d38' };
        outCol = '#450e12';
      } else {
        pal = { hi: '#8ae05e', hi2: '#6bc44a', mid: '#4b9e3c', sh: '#337a2e', deep: '#215423', wMid: '#8fbcd9', wSh: '#3d7355', wDeep: '#244d38' };
        outCol = winter ? '#3c5a73' : '#1f4522';
      }
    } else if (kind === 'blossom_white') {
      if (spring) {
        pal = { hi: '#ffffff', hi2: '#fff2f7', mid: '#ffd6e8', sh: '#e6a3c4', deep: '#b56e94', wMid: '#8fbcd9', wSh: '#3d7355', wDeep: '#244d38' };
        outCol = '#5e344d';
      } else if (autumn) {
        pal = { hi: '#fff482', hi2: '#f7cf45', mid: '#e3a229', sh: '#b8741a', deep: '#804910', wMid: '#8fbcd9', wSh: '#3d7355', wDeep: '#244d38' };
        outCol = '#4d2b0b';
      } else {
        pal = { hi: '#78d65e', hi2: '#5aba4a', mid: '#3f963c', sh: '#2c702f', deep: '#1d4d24', wMid: '#8fbcd9', wSh: '#3d7355', wDeep: '#244d38' };
        outCol = winter ? '#3c5a73' : '#1d4222';
      }
    } else if (kind === 'apple') {
      if (spring) {
        pal = { hi: '#b5f56e', hi2: '#8ae056', mid: '#5cc244', sh: '#3d9134', deep: '#266126', wMid: '#8fbcd9', wSh: '#427858', wDeep: '#27523c' };
        outCol = '#1c4720';
      } else if (autumn) {
        pal = { hi: '#f7c94a', hi2: '#e68c2e', mid: '#c95c24', sh: '#993a1a', deep: '#662312', wMid: '#8fbcd9', wSh: '#427858', wDeep: '#27523c' };
        outCol = '#45160c';
      } else {
        pal = { hi: '#8be060', hi2: '#6ec74c', mid: '#4ca13d', sh: '#367d30', deep: '#245924', wMid: '#8fbcd9', wSh: '#427858', wDeep: '#27523c' };
        outCol = winter ? '#3c5a73' : '#1f4522';
      }
    } else {
      if (spring) {
        pal = { hi: '#baf772', hi2: '#91e359', mid: '#5fc447', sh: '#3f9638', deep: '#27662a', wMid: '#8fbcd9', wSh: '#3d7355', wDeep: '#244d38' };
        outCol = '#1c4720';
      } else if (autumn) {
        pal = { hi: '#ffbe4a', hi2: '#f0902e', mid: '#d65f24', sh: '#a83d1c', deep: '#702414', wMid: '#8fbcd9', wSh: '#3d7355', wDeep: '#244d38' };
        outCol = '#45150c';
      } else {
        pal = { hi: '#7fd656', hi2: '#62ba45', mid: '#45993b', sh: '#30752d', deep: '#205222', wMid: '#8fbcd9', wSh: '#3d7355', wDeep: '#244d38' };
        outCol = winter ? '#3c5a73' : '#1f4522';
      }
    }
    fillPainterlyCanopy(canopy, puffs, pal, seed, season, canopyBounds);

    // Helper to scale medium coordinates proportionally for 'sm' / 'md' / 'lg'!
    const scX = tier === 'sm' ? 0.68 : (tier === 'lg' ? 1.24 : 1.0);
    const scY = tier === 'sm' ? 0.72 : (tier === 'lg' ? 1.18 : 1.0);
    const mapPt = (dx, my) => [Math.round(cx + dx * scX), Math.round(my * scY)];

    // Seasonal canopy details (blossom petals, apples, fallen petals/leaves at roots!)
    if (kind === 'apple') {
      if (spring) {
        for (const [dx, my, pCol] of [
          [-17, 38, '#ffd4e8'], [-8, 25, '#fff0f7'], [4, 18, '#ffc4e1'],
          [14, 27, '#fff0f7'], [16, 40, '#ffd4e8'], [4, 46, '#ffc4e1'],
          [-9, 46, '#fff0f7'], [-2, 34, '#ffd4e8'], [-15, 29, '#ffc4e1'],
          [9, 36, '#fff0f7'], [-4, 16, '#ffffff']
        ]) {
          const [ax, ay] = mapPt(dx, my);
          const rx = tier === 'sm' ? 2.6 : 3.8;
          const ry = tier === 'sm' ? 2.0 : 2.8;
          canopy.ellipse(ax, ay, rx, ry, pCol);
          canopy.ellipse(ax - 1, ay - 1, Math.max(1.2, rx * 0.5), Math.max(1, ry * 0.5), '#ffffff');
          canopy.set(ax, ay, '#ff8cc8');
        }
        trunk.rect(cx - Math.round(11 * scX), groundY - 1, 2, 1, '#ffb8dc');
        trunk.rect(cx + Math.round(9 * scX), groundY, 2, 1, '#fff0f7');
      } else if (!winter) {
        // Varied organic apple count (3..12 apples matched to tree size & seed — never identical clones!)
        const pool = tier === 'lg'
          ? [
              [-20, 40], [-11, 26], [3, 20], [16, 33], [15, 47], [-4, 46],
              [-16, 51], [21, 49], [-2, 34], [11, 24], [-18, 29], [6, 51]
            ]
          : (tier === 'sm'
            ? [[-12, 37], [3, 27], [11, 38], [-5, 45], [5, 45], [-1, 35]]
            : [
                [-15, 37], [-5, 25], [10, 34], [4, 46], [-9, 46],
                [14, 42], [-14, 28], [2, 34], [11, 24], [-2, 20]
              ]);
        const defaultCount = tier === 'sm' ? 4 : (tier === 'lg' ? 10 : 7);
        const targetN = Math.max(3, Math.min(pool.length, fruitCount || defaultCount));
        // Deterministic Fisher-Yates pick per tree seed so each variant places apples organically
        const idxs = pool.map((_, i) => i);
        for (let i = idxs.length - 1; i > 0; i--) {
          const j = Math.floor(hash2(i, seed || 23, 811) * (i + 1));
          const tmp = idxs[i]; idxs[i] = idxs[j]; idxs[j] = tmp;
        }
        for (let k = 0; k < targetN; k++) {
          const [dx, my] = pool[idxs[k]];
          const [ax, ay] = mapPt(dx, my);
          canopy.rect(ax, ay, 3, 3, autumn ? '#c41e2f' : '#e63946');
          canopy.set(ax, ay, '#ff9aa4');
        }
      }
    } else if (spring && (kind === 'blossom' || kind === 'blossom_white')) {
      const bPts = tier === 'lg'
        ? [[-18, 36], [-6, 19], [10, 24], [18, 40], [-10, 46], [4, 34], [-22, 48], [20, 48]]
        : [[-14, 34], [-3, 19], [10, 26], [14, 40], [-6, 44], [2, 34]];
      for (const [dx, my] of bPts) {
        const [px, py] = mapPt(dx, my);
        canopy.rect(px, py, 2, 2, '#ffffff');
      }
      trunk.rect(cx - Math.round(12 * scX), groundY - 1, 3, 1, '#ffb8dc');
      trunk.rect(cx + Math.round(9 * scX), groundY, 3, 1, '#ffe4f2');
      trunk.rect(cx - Math.round(6 * scX), groundY + 1, 2, 1, '#ff94c8');
    } else if (spring && (kind === 'green' || kind === 'whitetail')) {
      for (const [dx, my] of [[-13, 33], [8, 26], [-2, 18], [12, 41], [-8, 45], [3, 36]]) {
        const [bx, by] = mapPt(dx, my);
        canopy.ellipse(bx, by, tier === 'sm' ? 1.8 : 2.5, tier === 'sm' ? 1.5 : 2, kind === 'whitetail' ? '#ffd4e6' : '#ffe4f2');
        canopy.set(bx - 1, by - 1, '#ffffff');
      }
    } else if (autumn && kind !== 'everfree') {
      trunk.rect(cx - Math.round(13 * scX), groundY - 1, 2, 1, '#d64b2e');
      trunk.rect(cx + Math.round(10 * scX), groundY, 2, 1, '#f0be42');
      trunk.rect(cx - Math.round(7 * scX), groundY + 1, 2, 1, '#e67e28');
      if (tier === 'lg') {
        trunk.rect(cx + Math.round(15 * scX), groundY - 1, 2, 1, '#d64b2e');
      }
    }

    canopy.outline(outCol);
    ctx.drawImage(trunk.toCanvas(), 0, 0);
    ctx.drawImage(canopy.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  const SHRUB_PALETTES = {
    spring: { hi: '#8aba70', hi2: '#70a05c', mid: '#4d804b', sh: '#345e37', deep: '#234631', outline: '#183828' },
    summer: { hi: '#609765', hi2: '#4b8057', mid: '#38694d', sh: '#2a503e', deep: '#1d3c31', outline: '#152d27' },
    autumn: { hi: '#bd8b55', hi2: '#a57149', mid: '#85563b', sh: '#684437', deep: '#4b332b', outline: '#382720' },
    winter: { wMid: '#57826e', wSh: '#3e6355', wDeep: '#293f3c', outline: '#203a3d' }
  };

  function buildWoodlandBush(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const w = 32, h = 22;
    const anchorX = 16, anchorY = 18;
    const { c, ctx } = makeCanvas(w, h);
    drawShadow(ctx, anchorX, anchorY + 1, 13, 3, 0.22);

    const foliage = new PixelBuf(w, h);
    const clusters = [
      { x: 10, y: 13, rx: 7.2, ry: 5.3, z: 1, lobes: 5 },
      { x: 22, y: 13, rx: 7, ry: 5.6, z: 0, lobes: 6 },
      { x: 14, y: 9, rx: 7.5, ry: 5.5, z: 2, lobes: 6 },
      { x: 17, y: 16, rx: 8.4, ry: 3, z: 0, lobes: 5 }
    ];
    const palette = SHRUB_PALETTES[season];
    fillPainterlyCanopy(foliage, clusters, palette, 67, season, { x0: 2, x1: 29, y0: 3, y1: 19 });
    foliage.outline(palette.outline);
    ctx.drawImage(foliage.toCanvas(), 0, 0);
    return { canvas: c, anchorX, anchorY };
  }

  function buildForestShrub(seasonArg, thicket) {
    const season = normalizeSeason(seasonArg);
    const w = thicket ? 62 : 46, h = thicket ? 39 : 30;
    const anchorX = w >> 1, anchorY = h - 6;
    const { c, ctx } = makeCanvas(w, h);
    drawShadow(ctx, anchorX, anchorY + 1, anchorX - 5, 4, 0.24);

    const foliage = new PixelBuf(w, h);
    const lobes = thicket
      ? [[13, 27, 10, 6, 0], [20, 17, 13, 10, 3], [32, 23, 11, 8, 1],
        [44, 15, 9, 9, 2], [51, 24, 8, 7, 1], [44, 28, 12, 7, 0], [26, 30, 12, 5, 0]]
      : [[10, 20, 7, 5, 1], [16, 15, 8, 7, 2], [25, 18, 9, 6, 0],
        [33, 12, 8, 7, 3], [36, 20, 7, 5, 1], [23, 23, 10, 4, 0]];
    const palette = !thicket && season === 'summer'
      ? { hi: '#568e76', hi2: '#447763', mid: '#326856', sh: '#265043', deep: '#1b3c35', outline: '#142d29' }
      : SHRUB_PALETTES[season];
    const branch = season === 'winter' ? '#53635e' : '#433d31';
    foliage.line(anchorX, anchorY, 3, anchorY - 5, branch);
    foliage.line(anchorX, anchorY, w - 4, anchorY - 9, branch);
    foliage.line(anchorX - 4, anchorY - 1, 10, anchorY - 16, branch);
    fillPainterlyCanopy(foliage, lobes.map(([x, y, rx, ry, z]) => ({ x, y, rx, ry, z, lobes: 6 })),
      palette, thicket ? 53 : 97, season);
    if (!thicket) {
      const berry = season === 'autumn' ? '#bb674a' : '#957bb3';
      for (const [x, y] of [[14, 16], [16, 17], [31, 12], [33, 13], [35, 17]]) foliage.set(x, y, berry);
    }
    foliage.outline(palette.outline);
    ctx.drawImage(foliage.toCanvas(), 0, 0);
    return { canvas: c, anchorX, anchorY };
  }

  function buildForestFern(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const { c, ctx } = makeCanvas(31, 23);
    const foliage = new PixelBuf(31, 23);
    const palette = SHRUB_PALETTES[season];
    const shade = palette.sh || palette.wSh;
    const tip = palette.hi2 || '#9ab6b9';
    const stem = [15, 18];
    for (const [endX, endY] of [[3, 13], [8, 6], [13, 3], [21, 5], [27, 10], [27, 15]]) {
      foliage.line(...stem, endX, endY, shade);
      for (let step = 1; step <= 4; step++) {
        const t = step / 5;
        const x = Math.round(stem[0] + (endX - stem[0]) * t);
        const y = Math.round(stem[1] + (endY - stem[1]) * t);
        const leaf = step < 3 ? 3 : 2;
        foliage.line(x, y, x - leaf, y - 2, shade);
        foliage.line(x, y, x + leaf, y - 2, tip);
      }
    }
    foliage.outline(palette.outline);
    ctx.drawImage(foliage.toCanvas(), 0, 0);
    return { canvas: c, anchorX: stem[0], anchorY: stem[1] };
  }

  // 2. FLUTTERSHY'S CHICKEN COOP & BUNNY HUTCH (~96×84, 8-Frame Animated Hens & Angel Bunny!)
  function buildFluttershyCoop(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 96, h = 84;
    const cx = 48, groundY = 74;

    // Pre-bake static coop, hutch shell, back fence & yard straw once!
    const { c: baseC, ctx: baseCtx } = makeCanvas(w, h);
    drawShadow(baseCtx, cx, groundY + 2, 42, 9, 0.23);

    const basePb = new PixelBuf(w, h);

    // 1. Cozy Pitched-Roof Wooden Chicken Coop (left side, x: 8..48, y: 12..68)
    for (let y = 32; y <= 66; y++) {
      for (let x = 10; x <= 44; x++) {
        let col = (x % 5 === 0) ? '#8f5a34' : '#bd8251';
        if (x > 39) col = '#9c663d';
        basePb.set(x, y, col);
      }
    }
    basePb.rect(10, 32, 35, 3, '#784826');
    basePb.rect(11, 66, 4, 7, '#6e4222');
    basePb.rect(39, 66, 4, 7, '#6e4222');

    // Arched dark hen doorway + cleated wooden chicken ramp!
    for (let y = 46; y <= 64; y++) {
      for (let x = 22; x <= 32; x++) {
        if (y < 51 && Math.hypot((x - 27) / 5, (y - 51) / 5) > 1.0) continue;
        basePb.set(x, y, '#382012');
      }
    }
    basePb.rect(20, 44, 15, 2, '#f5e4c3');
    for (let i = 0; i < 14; i++) {
      const rx = 24 + Math.round(i * 0.7);
      const ry = 63 + Math.round(i * 0.75);
      basePb.rect(rx, ry, 7, 2, i % 3 === 0 ? '#8c5a32' : '#d6a46b');
    }

    // Pitched rustic shingled coop roof (y: 12..34)
    for (let y = 12; y <= 34; y++) {
      const f = (y - 12) / 22;
      const half = Math.round(4 + f * 20);
      for (let x = 27 - half; x <= 27 + half; x++) {
        const sh = ((x >> 2) + (y >> 2)) % 2 === 0;
        const col = winter && y < 29 ? (y < 22 ? '#ffffff' : '#d6eaf8') : (sh ? '#a84e42' : '#8a3930');
        basePb.set(x, y, col);
      }
    }
    basePb.rect(26, 24, 3, 3, '#ffe082'); // tiny heart cutout

    // 2. Wooden Bunny Hutch Exterior Shell (Angel Bunny + wire mesh composited per frame!)
    basePb.rect(58, 52, 3, 18, '#7a4b2a');
    basePb.rect(82, 52, 3, 18, '#7a4b2a');
    basePb.rect(56, 32, 30, 22, '#cfa06b');
    basePb.rect(58, 35, 26, 17, '#5c3c24');
    basePb.rect(54, 28, 34, 5, winter ? '#f5fbff' : '#8f5934');
    if (winter) basePb.rect(55, 27, 32, 2, '#ffffff');

    // 3. Back Fence Rail, Scattered Golden Straw & Tiny Carrot!
    basePb.rect(44, 58, 44, 2, '#b88554');
    basePb.rect(44, 64, 44, 2, '#9e6d42');
    for (const fx of [46, 62, 76, 87]) basePb.rect(fx, 54, 3, 18, '#8a5a32');
    for (const [sx, sy] of [[42, 72], [52, 74], [64, 73], [74, 75], [58, 70]]) {
      basePb.rect(sx, sy, 4, 1, '#ebd071');
    }
    basePb.rect(78, 72, 5, 2, '#ff8526');
    basePb.rect(83, 71, 2, 2, '#4eb854');

    if (spring) {
      basePb.dustPetals(12, 34, 457, 10);
      basePb.set(60, 29, '#ffb8dc'); basePb.set(78, 29, '#ffe4f2');
    } else if (autumn) {
      basePb.dustAutumnLeaves(12, 34, 461, 9);
      basePb.rect(62, 29, 2, 1, '#f0be42'); basePb.rect(76, 29, 2, 1, '#d64b2e');
      drawPumpkin(basePb, 81, 69, 4);
    }

    basePb.outline('#3d2414');
    baseCtx.drawImage(basePb.toCanvas(), 0, 0);

    // Helper: draw a white hen in 'idle' | 'bob' | 'peck' pose!
    const drawHenPose = (pb, hx, hy, flip, pose) => {
      const dir = flip ? -1 : 1;
      if (pose === 'peck') {
        // Leaning forward pecking ground straw!
        pb.ellipse(hx + dir, hy + 1, 4.5, 3, '#ffffff');
        pb.ellipse(hx, hy + 2, 3.2, 1.8, '#e3ebf2');
        pb.rect(hx - dir * 4, hy - 2, 2, 2, '#ffffff'); // lifted little tail
        pb.rect(hx + dir * 4, hy, 3, 3, '#ffffff');     // dipped head
        pb.rect(hx + dir * 4, hy - 1, 2, 1, '#e63946'); // red comb
        pb.set(hx + dir * 6, hy + 2, '#ffbd2e');        // beak tapping ground
        pb.set(hx + dir * 5, hy + 1, '#232936');        // dot eye
      } else {
        const bobY = pose === 'bob' ? -1 : 0;
        pb.ellipse(hx, hy, 4.5, 3.2, '#ffffff');
        pb.ellipse(hx - dir, hy + 1, 3.5, 2, '#e3ebf2');
        pb.rect(hx + dir * 3, hy - 4 + bobY, 3, 4, '#ffffff'); // neck/head
        pb.rect(hx + dir * 3, hy - 5 + bobY, 2, 1, '#e63946'); // red comb
        pb.set(hx + dir * 6, hy - 3 + bobY, '#ffbd2e');        // yellow beak
        pb.set(hx + dir * 4, hy - 3 + bobY, '#232936');        // dot eye
      }
      pb.set(hx - 1, hy + 3, '#d98c2b');
      pb.set(hx + 1, hy + 3, '#d98c2b');
    };

    // Bake 8 lively frames: 3 hens taking turns pecking & bobbing + Angel Bunny wiggling ears inside hutch!
    const frames = [];
    for (let f = 0; f < 8; f++) {
      const { c: fc, ctx: fctx } = makeCanvas(w, h);
      fctx.drawImage(baseC, 0, 0);

      // Animated Angel Bunny inside hutch (behind wire mesh!)
      const bpb = new PixelBuf(w, h);
      const earLdx = (f === 3 || f === 6) ? -1 : 0;
      const earRdx = (f === 2 || f === 3 || f === 7) ? 1 : 0;
      const headBob = (f === 2 || f === 6) ? -1 : 0;
      const blink = (f === 5);
      bpb.ellipse(69, 46, 5, 4, '#ffffff');
      bpb.ellipse(69, 41 + headBob, 4, 3.5, '#ffffff');
      // Left & right wiggling bunny ears!
      bpb.rect(66 + earLdx, 35 + headBob, 2, 5, '#ffffff');
      bpb.set(66 + earLdx, 37 + headBob, '#ffb8d0');
      if (earLdx !== 0) bpb.set(67, 39 + headBob, '#ffffff');
      bpb.rect(70 + earRdx, 35 + headBob, 2, 5, '#ffffff');
      bpb.set(70 + earRdx, 37 + headBob, '#ffb8d0');
      if (earRdx !== 0) bpb.set(70, 39 + headBob, '#ffffff');
      // Eyes & twitching pink bunny nose
      if (blink) {
        bpb.set(68, 41 + headBob, '#7d6b78');
        bpb.set(71, 41 + headBob, '#7d6b78');
      } else {
        bpb.set(68, 41 + headBob, '#26202b');
        bpb.set(71, 41 + headBob, '#26202b');
      }
      bpb.set(69, 42 + headBob, (f % 2 === 0) ? '#ff8eb8' : '#ff66a3');
      // Wire-mesh lattice bars drawn neatly OVER Angel Bunny!
      for (let wx = 60; wx <= 82; wx += 4) bpb.rect(wx, 35, 1, 17, '#8c96a6');
      bpb.rect(58, 43, 26, 1, '#8c96a6');
      fctx.drawImage(bpb.toCanvas(), 0, 0);

      // Animated 3 White Hens taking turns pecking & bobbing!
      const hpb = new PixelBuf(w, h);
      const h1Pose = (f === 1 || f === 2) ? 'peck' : (f === 3 || f === 6 ? 'bob' : 'idle');
      const h2Pose = (f === 4 || f === 5) ? 'peck' : (f === 0 || f === 6 ? 'bob' : 'idle');
      const h3Pose = (f === 6 || f === 7) ? 'peck' : (f === 0 || f === 3 ? 'bob' : 'idle');
      drawHenPose(hpb, 50, 68, false, h1Pose);
      drawHenPose(hpb, 66, 71, true,  h2Pose);
      drawHenPose(hpb, 36, 71, false, h3Pose);
      // Front low fence rail overlapping chicken run foreground
      hpb.rect(45, 74, 43, 2, '#a87648');
      hpb.rect(45, 70, 3, 6, '#7a4d2a');
      hpb.rect(86, 70, 3, 6, '#7a4d2a');
      hpb.outline('#3d2414');
      fctx.drawImage(hpb.toCanvas(), 0, 0);

      frames.push(fc);
    }

    return {
      canvas: frames[0],
      frames,
      fps: 5,
      desync: true,
      anchorX: cx,
      anchorY: groundY
    };
  }

  // 4. FOUR-SEASON GROUND LEAF PILE / BLOSSOM DRIFT / FERN PATCH / HOLLY TUFT (38×22, flat!)
  function buildLeafPile(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 38, h = 22;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 19, anchorY = 13;

    drawShadow(ctx, cx, anchorY + 2, 15, 5, 0.16);
    const pb = new PixelBuf(w, h);

    if (autumn) {
      // Colorful piled crimson, burnt-orange & golden maple leaf cluster!
      const leaves = [
        [10, 12, '#c93a24', '#e85b35'], [17, 14, '#e67e28', '#ffad42'],
        [25, 13, '#d64b2e', '#f27244'], [30, 11, '#f0be42', '#ffe678'],
        [13, 9,  '#e67e28', '#ffd059'], [21, 9,  '#d63a29', '#ff704d'],
        [27, 9,  '#d98b24', '#f7cf52'], [18, 7,  '#f0be42', '#fff099'],
        [14, 15, '#9e2e1b', '#cf4b2b'], [23, 15, '#bf5a1d', '#e68832']
      ];
      for (const [lx, ly, c1, c2] of leaves) {
        pb.ellipse(lx, ly, 3.2, 2.1, c1);
        pb.rect(lx - 1, ly - 1, 2, 1, c2);
        pb.set(lx + 2, ly + 1, '#7a2c14'); // tiny leaf stem
      }
      pb.outline('#4a1f12');
    } else if (spring) {
      // Delicate pink cherry-blossom petal drift swirl with tiny spring sprouts!
      const petals = [
        [8, 13, '#ffa3d0'], [12, 10, '#ffd4ea'], [16, 14, '#ff85c2'],
        [20, 11, '#fff0f7'], [24, 14, '#ffb3d9'], [29, 12, '#ffe0f0'],
        [15, 8,  '#ffb8dc'], [23, 8,  '#ff94c8'], [27, 10, '#ffffff'],
        [11, 15, '#ffe4f2'], [19, 15, '#ff99cc'], [31, 14, '#ffb8dc']
      ];
      for (const [px, py, col] of petals) {
        pb.ellipse(px, py, 2.4, 1.5, col);
        pb.set(px - 1, py - 1, '#ffffff');
      }
      // Subtle fresh green spring clover sprout peeking between petals
      pb.rect(17, 12, 2, 2, '#5cc94c');
      pb.rect(25, 12, 2, 1, '#7ce364');
      pb.outline('#7a415e');
    } else if (winter) {
      // Snow-dusted evergreen pine twig & bright crimson holly berry tuft!
      // Evergreen pine & holly sprays radiating from center
      pb.line(9, 13, 28, 11, '#265744', 3);
      pb.line(12, 9, 25, 15, '#2f6b53', 3);
      pb.line(13, 15, 26, 8, '#3f8266', 2);
      // Soft sparkling snow drifts resting on pine needles
      pb.ellipse(14, 10, 4, 2, '#e6f5ff');
      pb.ellipse(23, 10, 4.5, 2, '#ffffff');
      pb.ellipse(19, 13, 3.5, 1.8, '#d4eaf8');
      // Bright glossy crimson holly berries!
      for (const [bx, by] of [[18, 11], [20, 12], [19, 9], [12, 13]]) {
        pb.rect(bx, by, 2, 2, '#e63946');
        pb.set(bx, by, '#ff9aa4');
      }
      pb.outline('#23424d');
    } else {
      // Summer: lush mossy woodland fern fronds & three-leaf clover patch!
      pb.ellipse(19, 13, 12, 5, '#2f7832');
      pb.ellipse(16, 12, 8, 3.5, '#47a340');
      pb.ellipse(23, 13, 7, 3, '#3c8f38');
      // Crisp fanned fern fronds & sunlit clover leaves
      for (const [fx, fy] of [[10, 12], [15, 9], [21, 9], [27, 11], [14, 15], [22, 15]]) {
        pb.ellipse(fx, fy, 3, 2, '#62c44d');
        pb.set(fx - 1, fy - 1, '#9cf070');
      }
      // Two tiny sunlit white woodland clover blossoms
      pb.rect(13, 11, 2, 2, '#ffffff'); pb.set(14, 12, '#ffe866');
      pb.rect(24, 12, 2, 2, '#ffffff'); pb.set(25, 12, '#ffe866');
      pb.outline('#1c4720');
    }

    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY, flat: true };
  }

  // 3. CLOUD MEADOW PICNIC (Ground Blanket + Basket and a Standing Mailbox)
  function buildCloudMeadowPicnic(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 124, h = 82;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 62, anchorY = 50;
    const mailboxX = 102, mailboxY = 58;

    // Soft flat ground shadow under blanket & mailbox
    drawShadow(ctx, 49, 53, 41, 21, 0.14);
    drawShadow(ctx, mailboxX, mailboxY, 10, 4, 0.24);

    const pb = new PixelBuf(w, h);

    // 1. Red-and-White Checkered Gingham Picnic Blanket laid flat as a crisp rectangle (no perspective skew!)
    // Exact 9x5 grid of 8x8px gingham squares inside 1px hem border: x = 12..85, y = 30..71
    const bxL = 12, bxR = 85, byT = 30, byB = 71;
    for (let y = byT; y <= byB; y++) {
      for (let x = bxL; x <= bxR; x++) {
        let col;
        if (y === byT || y === byB || x === bxL || x === bxR) {
          col = '#c72c3b';
        } else {
          const gx = Math.floor((x - (bxL + 1)) / 8);
          const gy = Math.floor((y - (byT + 1)) / 8);
          const checkX = gx % 2 === 0;
          const checkY = gy % 2 === 0;
          if (checkX && checkY) col = '#e63946';       // rich crimson check
          else if (checkX || checkY) col = '#ff8a96';  // soft woven pink-red cross
          else col = '#fff9f2';                        // crisp cream-white check
        }
        pb.set(x, y, col);
      }
      // Subtle cloth tassels on straight left & right edges
      if (y > byT + 1 && y < byB - 1 && (y - byT) % 4 === 2) {
        pb.set(bxL - 1, y, '#fff3e6');
        pb.set(bxR + 1, y, '#fff3e6');
      }
    }

    // 2. Woven Wicker Picnic Basket sitting near upper-left corner of blanket!
    // Basket arched handle
    for (let a = 0; a <= 180; a += 8) {
      const rad = (a * Math.PI) / 180;
      const hx = Math.round(33 + Math.cos(rad) * 10);
      const hy = Math.round(28 - Math.sin(rad) * 10);
      pb.rect(hx, hy, 2, 2, '#8c562b');
    }
    // Basket body with woven wicker crosshatch
    for (let y = 26; y <= 44; y++) {
      for (let x = 21; x <= 45; x++) {
        const weave = ((x >> 1) + (y >> 1)) % 2 === 0;
        let col = weave ? '#d49a55' : '#b57b3b';
        if (y < 30) col = '#e8b674'; // lid
        if (x > 41) col = '#8f5d28';
        pb.set(x, y, col);
      }
    }
    // Red napkin peeking out from under basket lid!
    pb.rect(24, 30, 18, 2, '#e63946');
    pb.rect(36, 31, 4, 4, '#ff6b78');
    if (winter) pb.rect(22, 25, 22, 2, '#ffffff');

    // Cute white porcelain picnic plate + red apple + cider mug on blanket!
    pb.ellipse(62, 48, 8, 5, '#e8eef5');
    pb.ellipse(62, 47, 6, 3.5, '#ffffff');
    pb.ellipse(61, 46, 2.5, 2.5, '#e63946');
    pb.set(61, 43, '#52b768');
    // Cider cup
    pb.rect(48, 52, 6, 6, '#f5d793');
    pb.rect(49, 51, 4, 2, '#d9882b');

    // The mailbox is sorted by its post foot while its shadow stays on the ground.
    const mailbox = new PixelBuf(w, h);
    mailbox.rect(100, 32, 5, 27, '#8c5832');
    mailbox.rect(101, 32, 2, 27, '#b57b4e');
    // Curved sky-blue mailbox housing
    for (let y = 18; y <= 33; y++) {
      for (let x = 92; x <= 114; x++) {
        if (y < 23 && Math.hypot((x - 103) / 11, (y - 23) / 5) > 1.0) continue;
        let col = y < 24 ? '#7cd8ff' : (x > 108 ? '#3d99d6' : '#55b8f2');
        mailbox.set(x, y, col);
      }
    }
    // Front mailbox door + white peeking letter!
    mailbox.rect(92, 22, 7, 11, '#3b8bc4');
    mailbox.rect(91, 25, 5, 4, '#ffffff');
    mailbox.set(93, 27, '#ff6b78'); // red heart seal on letter
    // Tiny yellow lightning-bolt emblem painted on mailbox side!
    mailbox.set(104, 24, '#ffe44d'); mailbox.set(103, 25, '#ffe44d');
    mailbox.set(104, 26, '#ffe44d'); mailbox.set(105, 26, '#ffe44d');
    mailbox.set(104, 27, '#ff5263');
    // Raised red mail flag!
    mailbox.rect(108, 12, 2, 12, '#e63946');
    mailbox.rect(108, 12, 6, 4, '#ff5263');
    if (winter) mailbox.rect(94, 17, 18, 3, '#ffffff');
    else if (spring) {
      mailbox.rect(98, 19, 2, 1, '#ffb8dc');
      pb.rect(30, 56, 2, 1, '#ffb8dc'); pb.set(74, 38, '#ffe4f2');
    } else if (autumn) {
      mailbox.rect(98, 19, 2, 2, '#f0be42');
      pb.rect(30, 56, 2, 2, '#d64b2e'); pb.rect(74, 38, 2, 1, '#e67e28');
    }

    pb.outline('#472c2a');
    mailbox.outline('#472c2a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY, flat: true,
      mailbox: { canvas: mailbox.toCanvas(), anchorX: mailboxX, anchorY: mailboxY, noOcclusionFade: true }
    };
  }

  return { buildTreeVariant, buildWoodlandBush, buildForestShrub, buildForestFern,
    buildFluttershyCoop, buildCloudMeadowPicnic, buildLeafPile };
})();
