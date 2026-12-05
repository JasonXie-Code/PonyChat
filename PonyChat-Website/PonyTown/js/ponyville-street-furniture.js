const PonyvilleStreetFurniture = (function () {
  'use strict';

  const {
    normalizeSeason, makeCanvas, hash2, PixelBuf, drawShadow, fillPainterlyCanopy,
    drawSparkle, drawPumpkin
  } = PonyvilleSpriteTools;
  const { SHINGLE_PALS, paintScallopedShingles } = PonyvilleFacades;

  // 4. SUGARCUBE CORNER PASTEL CAFÉ UMBRELLA TABLE (~52×52)
  function buildCafeUmbrellaTable(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 52, h = 52;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 26, groundY = 46;
    drawShadow(ctx, cx, groundY + 1, 18, 5, 0.23);

    const pb = new PixelBuf(w, h);

    // Wrought-iron café pedestal legs
    pb.rect(cx - 1, 34, 3, 12, '#5c4d66');
    pb.line(cx - 8, 46, cx, 42, '#5c4d66', 2);
    pb.line(cx + 8, 46, cx, 42, '#5c4d66', 2);

    // Round pastel café table with draped cream-white scalloped tablecloth!
    pb.ellipse(cx, 35, 16, 7, '#e6d8eb');
    pb.ellipse(cx, 32, 16, 7, '#fff9fc');
    pb.ellipse(cx, 31, 14, 5, '#ffffff');
    // Pink trim lace along tablecloth rim
    for (let x = cx - 15; x <= cx + 15; x += 4) pb.rect(x, 38, 2, 2, '#ff99cc');

    // Tiny frosted pink cupcake + cherry & teacup on tabletop!
    pb.rect(cx + 5, 29, 5, 3, '#e8b36b');
    pb.rect(cx + 5, 27, 5, 2, '#ff69b4');
    pb.set(cx + 7, 26, '#e63946');
    pb.rect(cx - 10, 29, 4, 3, '#7ce0f5');
    pb.set(cx - 8, 29, '#ffffff');

    // Tall central wooden umbrella pole
    pb.rect(cx - 1, 14, 2, 18, '#9e683e');

    // Wide Pink & Cyan Striped Scalloped Patio Umbrella! (y: 5..21)
    for (let y = 6; y <= 20; y++) {
      const f = (y - 6) / 14;
      const half = Math.round(3 + Math.pow(f, 0.72) * 21);
      for (let x = cx - half; x <= cx + half; x++) {
        const ang = (x - cx) / Math.max(1, half);
        const stripe = Math.floor((ang + 1.0) * 3.0) % 2 === 0;
        let col;
        if (stripe) col = ang > 0.35 ? '#de5f9c' : (ang < -0.3 ? '#ffa3d2' : '#ff7ec0');
        else col = ang > 0.35 ? '#52bdd9' : (ang < -0.3 ? '#a3f0ff' : '#7ae0f7');
        if (y >= 19) {
          const sc = (Math.abs(x - cx) % 6 < 3) ? 1 : 0;
          if (y === 20 && !sc) continue;
          col = '#ffffff';
        }
        pb.set(x, y, col);
      }
    }
    if (winter) pb.dustSnow(5, 13, 2);
    else if (spring) { pb.rect(18, 11, 2, 1, '#fff0f7'); pb.rect(32, 13, 2, 1, '#ffb8dc'); }
    else if (autumn) { pb.rect(17, 11, 2, 2, '#f0be42'); pb.rect(32, 13, 2, 2, '#d64b2e'); }
    // Golden umbrella finial tip
    pb.rect(cx - 1, 3, 2, 3, '#ffd859');

    pb.outline('#4a2645');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 6-frame delicate translucent white teacup steam wisps + subtle 1px breeze ripple along umbrella scallop rim!
    const steamFrames = [];
    const stX = cx - 12, stY = 20, stW = 8, stH = 10;
    for (let f = 0; f < 6; f++) {
      const { c: sc, ctx: sctx } = makeCanvas(stW, stH);
      // Two gently ascending 1px curling translucent steam wisps rising from teacup (local x = 3..4, y = 8 -> 1)
      const w1y = 8 - f;
      const w1x = 3 + ((f === 1 || f === 2) ? 1 : (f === 4 ? -1 : 0));
      const a1 = f < 4 ? 0.72 : 0.40;
      sctx.fillStyle = `rgba(255, 255, 255, ${a1})`;
      sctx.fillRect(w1x, w1y, 1, 1);
      if (w1y + 1 <= 8) {
        sctx.fillStyle = 'rgba(235, 248, 255, 0.45)';
        sctx.fillRect(w1x - ((f & 1) ? 1 : 0), w1y + 1, 1, 1);
      }

      const f2 = (f + 3) % 6;
      const w2y = 8 - f2;
      const w2x = 4 + ((f2 === 2 || f2 === 3) ? -1 : (f2 === 5 ? 1 : 0));
      const a2 = f2 < 4 ? 0.65 : 0.34;
      sctx.fillStyle = `rgba(255, 255, 255, ${a2})`;
      sctx.fillRect(w2x, w2y, 1, 1);
      steamFrames.push(sc);
    }

    const rimFrames = [];
    const rmX = 2, rmY = 19, rmW = 48, rmH = 4;
    for (let f = 0; f < 6; f++) {
      const rpb = new PixelBuf(rmW, rmH);
      // Gentle breeze ripple gliding across the white scalloped umbrella trim!
      for (let x = 4; x <= 48; x++) {
        const sc = (Math.abs(x - cx) % 6);
        if (sc < 3) {
          const wave = Math.sin((x - 4) * 0.28 - (f / 6) * Math.PI * 2);
          if (wave > 0.55) {
            rpb.set(x - rmX, 1, '#ffffff');
            rpb.set(x - rmX, 2, '#f7e6f0');
            rpb.set(x - rmX, 3, '#4a2645');
          } else if (wave < -0.65) {
            rpb.set(x - rmX, 0, '#ffe8f5');
          }
        }
      }
      rimFrames.push(rpb.toCanvas());
    }

    return {
      canvas: c,
      anchorX: cx,
      anchorY: groundY,
      animPatches: [
        { x: stX, y: stY, frames: steamFrames, fps: 5, desync: true },
        { x: rmX, y: rmY, frames: rimFrames, fps: 5, desync: true }
      ]
    };
  }

  function buildCafeStool() {
    const { c, ctx } = makeCanvas(20, 16);
    const pb = new PixelBuf(20, 16);
    drawShadow(ctx, 10, 12, 8, 3, 0.20);
    pb.line(6, 7, 4, 12, '#684353', 2);
    pb.line(13, 7, 15, 12, '#684353', 2);
    pb.rect(8, 8, 4, 3, '#a76d54');
    pb.ellipse(10, 6, 7, 3, '#9f5473');
    pb.ellipse(10, 4, 7, 3, '#d488a6');
    pb.rect(7, 3, 7, 1, '#f7bdca');
    pb.outline('#4a3241');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 10, anchorY: 12, sortOffset: -10 };
  }

  // 5. SWEET APPLE ACRES APPLE CART (~64×46)
  function buildAppleCart(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 64, h = 46;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 32, groundY = 41;
    drawShadow(ctx, cx + 2, groundY + 1, 26, 5, 0.24);

    const pb = new PixelBuf(w, h);

    // Far peeking wheel (subtle 3/4 depth)
    pb.ellipse(26, 36, 7, 7, '#5c361a');
    pb.ellipse(26, 36, 4, 4, '#8c5832');

    // Front pulling hitch shafts pointing left
    pb.line(4, 24, 18, 29, '#8c5832', 2);
    pb.line(6, 28, 18, 32, '#734522', 2);

    // Generous mound of gleaming Sweet Apple Acres bright red apples!
    const apples = [
      [25, 19], [31, 18], [37, 17], [43, 18], [49, 19],
      [28, 14], [34, 13], [40, 13], [46, 15],
      [33, 9], [39, 9], [44, 11], [36, 7]
    ];
    for (const [ax, ay] of apples) {
      pb.ellipse(ax, ay, 4, 3.5, '#cc2332');
      pb.ellipse(ax - 1, ay - 1, 2.5, 2, '#f03e4d');
      pb.set(ax - 1, ay - 1, '#ff9aa4');
    }
    // Seasonal orchard garnish tucked in apples (blossoms in spring, harvest pumpkin in autumn, snow in winter!)
    if (spring) {
      pb.rect(34, 5, 3, 2, '#62c952'); pb.rect(34, 4, 2, 2, '#ffb8dc'); pb.set(35, 4, '#ffffff');
      pb.rect(46, 13, 3, 2, '#62c952'); pb.rect(47, 12, 2, 2, '#ffe4f2');
    } else if (autumn) {
      drawPumpkin(pb, 41, 11, 5);
      pb.rect(26, 13, 2, 2, '#f0be42');
      pb.rect(32, 6, 2, 2, '#d64b2e');
    } else {
      pb.rect(35, 5, 3, 2, '#52b768');
      pb.rect(47, 13, 3, 2, '#52b768');
      if (winter) {
        pb.rect(31, 6, 12, 2, '#ffffff');
        pb.rect(25, 13, 6, 2, '#e8f6ff');
      }
    }

    // Slatted wooden cart bed (x: 16..58, y: 18..34)
    for (let y = 18; y <= 34; y++) {
      for (let x = 16; x <= 58; x++) {
        const plank = (y - 18) % 5 === 0;
        let col = plank ? '#6e4020' : (y < 23 ? '#bf8550' : '#a66d3c');
        if (x > 54) col = '#7a4a26';
        pb.set(x, y, col);
      }
    }
    // Vertical oak side braces & iron corner brackets
    for (const bx of [16, 36, 55]) pb.rect(bx, 18, 3, 16, '#824f2a');
    pb.rect(16, 18, 43, 2, '#d49c66');
    pb.rect(16, 31, 43, 3, '#574f5c'); // dark iron chassis rim

    // Near spoked wooden wagon wheel (prominent right-center wheel)
    pb.ellipse(42, 35, 9, 9, '#4f4954'); // iron tire
    pb.ellipse(42, 35, 7, 7, '#a66d3c'); // wooden rim
    pb.ellipse(42, 35, 5, 5, '#5e371b'); // dark interior
    // Wheel spokes
    pb.line(42, 28, 42, 42, '#cfa06b', 1);
    pb.line(35, 35, 49, 35, '#cfa06b', 1);
    pb.line(37, 30, 47, 40, '#b5804a', 1);
    pb.line(47, 30, 37, 40, '#b5804a', 1);
    pb.ellipse(42, 35, 2, 2, '#ffd859'); // brass hub cap

    pb.outline('#3b2010');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // 6. GOLDEN-STRAW RECTANGULAR HAY BALE (~40×30)
  function buildHayBale(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 40, h = 30;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 20, groundY = 25;
    drawShadow(ctx, cx, groundY + 1, 16, 4, 0.23);

    const pb = new PixelBuf(w, h);
    // Crisp solid 3/4 rectangular hay bale:
    // - Sunlit top face (y: 7..13, skewing right from x=8..33 at top to x=5..30 at front lip)
    // - Front golden straw face (y: 14..24, x: 5..30)
    // - Complete solid shaded right 3D end face (x: 31..33, sloping smoothly up-right matching top skew!)
    for (let y = 7; y <= 24; y++) {
      for (let x = 5; x <= 34; x++) {
        const r = hash2(x, y, 421);
        let col = null;
        if (y < 14) {
          const topSkew = Math.round((14 - y) * 0.45);
          if (x >= 5 + topSkew && x <= 30 + topSkew) {
            if (winter) col = y < 11 ? '#ffffff' : '#dceef9';
            else col = r > 0.65 ? '#fce079' : (r < 0.25 ? '#d4a13b' : '#edd064');
          } else if (x > 30 + topSkew && x <= 34) {
            // Upper portion of the shaded right 3D end face
            const dx = x - 30;
            const sideTop = Math.round(14 - dx * 2.1);
            const sideBot = Math.round(24 - dx * 1.9);
            if (y >= sideTop && y <= sideBot) {
              col = r > 0.55 ? '#b8842a' : (r < 0.25 ? '#855917' : '#9c6c1f');
            }
          }
        } else if (x <= 30) {
          // Front golden straw face
          col = r > 0.68 ? '#f2ce63' : (r < 0.24 ? '#ba862b' : '#dba840');
          if (y === 14) col = '#e8be52';
          else if (y > 21) col = '#a67420';
        } else {
          // Lower portion of the shaded right 3D end face (fills the entire prism cleanly!)
          const dx = x - 30;
          const sideBot = Math.round(24 - dx * 1.9);
          if (y <= sideBot) {
            col = r > 0.55 ? '#b8842a' : (r < 0.25 ? '#855917' : '#9c6c1f');
            if (y >= sideBot - 1) col = '#7a5114';
          }
        }
        if (col) pb.set(x, y, col);
      }
    }
    // Subtle corner highlight along front-right vertical edge & front-top lip
    for (let y = 14; y <= 23; y++) pb.set(30, y, '#c48f2d');
    // Crisp loose wispy straw stalks sticking slightly off edges
    pb.set(4, 16, '#edd064'); pb.set(4, 21, '#dba840');
    pb.set(35, 11, '#d4a13b'); pb.set(34, 17, '#b8842a');

    // Two snug brown twine cords wrapping top & front!
    for (const tx of [12, 23]) {
      pb.line(tx + 3, 7, tx, 14, '#6e421c', 1);
      pb.rect(tx, 14, 2, 11, '#6e421c');
    }
    if (spring) {
      pb.rect(17, 9, 2, 1, '#ffb8dc'); pb.set(27, 11, '#ffe4f2');
    } else if (autumn) {
      // Adorable mini harvest pumpkin perched atop the golden hay bale + maple leaf!
      drawPumpkin(pb, 20, 8, 4);
      pb.rect(9, 11, 2, 1, '#d64b2e');
    }

    pb.outline('#4f3112');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // 7. SWEET APPLE ACRES OAK CIDER BARREL (~28×34)
  function buildCiderBarrel(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 28, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 14, groundY = 29;
    drawShadow(ctx, cx, groundY + 1, 10, 3.5, 0.24);

    const pb = new PixelBuf(w, h);
    // Bulging oak barrel staves (y: 7..29)
    for (let y = 7; y <= 29; y++) {
      const f = (y - 18) / 11;
      const half = Math.round(9.5 - f * f * 2.2);
      for (let x = cx - half; x <= cx + half; x++) {
        const rel = (x - cx) / Math.max(1, half);
        const staveGap = Math.abs(x - cx) === 4;
        let col = rel < -0.35 ? '#c78c52' : (rel > 0.42 ? '#784622' : '#a36838');
        if (staveGap) col = '#63381a';
        pb.set(x, y, col);
      }
    }
    // Recessed oval wooden barrel lid on top
    pb.ellipse(cx, 8, 7.5, 3, '#d9a46c');
    pb.ellipse(cx, 8, 5.5, 2, winter ? '#ffffff' : '#9c6336');
    if (winter) pb.ellipse(cx, 7, 6.5, 2.2, '#f5fbff');
    else if (spring) pb.rect(cx - 2, 7, 2, 1, '#ffb8dc');
    else if (autumn) { pb.rect(cx - 2, 7, 2, 2, '#d64b2e'); pb.set(cx + 2, 8, '#f0be42'); }

    // Twin riveted dark wrought-iron hoops!
    for (const hy of [12, 23]) {
      pb.rect(cx - 9, hy, 19, 3, '#444854');
      pb.rect(cx - 8, hy, 7, 1, '#788094'); // metallic shine
      pb.set(cx - 5, hy + 1, '#9ea7bd');
      pb.set(cx + 5, hy + 1, '#2a2d36');
    }

    // Cute crisp red apple emblem painted right on the front!
    pb.ellipse(cx, 18, 3, 2.5, '#e63946');
    pb.set(cx - 1, 17, '#ff9aa4');
    pb.set(cx, 15, '#52b768');

    pb.outline('#381f10');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // 8A. WHITE PICKET / SPLIT-RAIL FENCE (Horizontal, ~64×28)
  function buildPicketFenceH(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 64, h = 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 32, groundY = 24;
    drawShadow(ctx, cx, groundY + 1, 29, 3, 0.19);

    const pb = new PixelBuf(w, h);
    // Horizontal cross-rails behind pickets
    pb.rect(4, 10, 56, 3, '#dce4ed');
    pb.rect(4, 10, 56, 1, '#ffffff');
    pb.rect(4, 18, 56, 3, '#c8d3e0');
    pb.rect(4, 18, 56, 1, '#eef4fa');

    // Neat pointed white vertical pickets
    for (let px = 11; px <= 51; px += 8) {
      pb.rect(px, 8, 4, 16, '#f5f8fc');
      pb.rect(px, 8, 1, 16, '#ffffff');
      pb.rect(px + 3, 8, 1, 16, '#c8d3e0');
      pb.rect(px + 1, 6, 2, 2, '#ffffff'); // pointed picket tip
    }

    // Sturdy bevel-capped end & center posts
    for (const px of [3, 56]) {
      pb.rect(px, 5, 5, 19, '#edf3fa');
      pb.rect(px, 5, 2, 19, '#ffffff');
      pb.rect(px + 4, 5, 1, 19, '#b8c5d6');
      pb.rect(px - 1, 4, 7, 2, '#ffffff'); // post cap
      if (winter) pb.rect(px - 1, 2, 7, 3, '#ffffff');
    }
    if (winter) {
      pb.rect(10, 5, 44, 2, '#ffffff');
      pb.rect(10, 7, 44, 1, '#dceef9');
    } else if (spring) {
      pb.rect(18, 10, 2, 1, '#ffb8dc'); pb.set(44, 10, '#ffe4f2');
    } else if (autumn) {
      pb.rect(18, 10, 2, 2, '#d64b2e'); pb.rect(44, 10, 2, 1, '#f0be42');
    }

    pb.outline('#586578');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // 8B. WHITE PICKET / SPLIT-RAIL FENCE (Vertical, ~18×52)
  function buildPicketFenceV(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 18, h = 52;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 9, groundY = 46;
    drawShadow(ctx, cx, groundY + 1, 5, 3, 0.20);

    const pb = new PixelBuf(w, h);
    // North fence post (far)
    pb.rect(6, 5, 6, 16, '#e8f0f7');
    pb.rect(6, 5, 2, 16, '#ffffff');
    pb.rect(11, 5, 1, 16, '#b3c2d4');
    pb.rect(5, 4, 8, 2, '#ffffff');
    if (winter) pb.rect(5, 2, 8, 3, '#ffffff');

    // Connecting vertical side-profile white fence rails (upper & lower beam running N-S)
    pb.rect(7, 15, 4, 24, '#cad6e6');
    pb.rect(8, 15, 2, 24, '#ffffff');
    // Staggered intermediate vertical pickets in 3/4 perspective with crisp shadow seams!
    for (const py of [19, 25, 31]) {
      pb.rect(6, py, 6, 5, '#f2f7fc');
      pb.rect(6, py, 2, 5, '#ffffff');
      pb.rect(7, py - 1, 4, 1, '#ffffff');
      pb.rect(6, py + 4, 6, 1, '#8fa0b5'); // clear picket separation shadow
    }

    // South fence post (near, tallest & closest to camera!)
    pb.rect(5, 33, 8, 14, '#edf3fa');
    pb.rect(5, 33, 3, 14, '#ffffff');
    pb.rect(11, 33, 2, 14, '#b3c2d4');
    pb.rect(4, 32, 10, 2, '#ffffff');
    if (winter) pb.rect(4, 30, 10, 3, '#ffffff');
    else if (spring) pb.rect(7, 32, 2, 1, '#ffb8dc');
    else if (autumn) pb.rect(7, 32, 2, 2, '#e67e28');

    pb.outline('#586578');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // 11. AUTHENTIC 1:1 PONY TOWN REDWOOD WOODEN BENCH (~66×34)
  function buildBenchClassic(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 66, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 33, groundY = 29;
    drawShadow(ctx, cx, groundY + 1, 28, 4, 0.25);

    const pb = new PixelBuf(w, h);
    // Warm redwood-cedar backrest slats (wide enough for 2 ponies side-by-side!)
    pb.rect(5, 6, 56, 5, '#ab694d');
    pb.rect(5, 6, 56, 1, '#cc8768');
    pb.rect(5, 10, 56, 1, '#7a4430');

    pb.rect(5, 12, 56, 4, '#9e5e44');
    pb.rect(5, 12, 56, 1, '#bd7a5b');
    pb.rect(5, 15, 56, 1, '#6e3c29');

    // Wide beveled seat plank
    pb.rect(4, 18, 58, 6, '#b57154');
    pb.rect(4, 18, 58, 1, '#d69272');
    pb.rect(4, 22, 58, 2, '#7d4732');

    // Subtle wood-grain accents across planks
    for (const gx of [18, 36, 48]) {
      pb.rect(gx, 8, 5, 1, '#8c5138');
      pb.rect(gx - 3, 20, 6, 1, '#96593f');
    }

    // Center support bracket underneath seat
    pb.rect(cx - 1, 24, 3, 4, '#593324');

    // Sturdy outer posts, armrests & legs
    for (const lx of [9, 53]) {
      pb.rect(lx, 5, 4, 24, '#6b3d2b');
      pb.rect(lx + 1, 6, 1, 22, '#8c543d');
      pb.rect(lx - 1, 15, 6, 2, '#7a4531'); // little side armrest lip
    }
    // Cast-iron bolts / rivets
    for (const lx of [10, 54]) {
      pb.set(lx, 8, '#38292e');
      pb.set(lx, 13, '#38292e');
      pb.set(lx, 20, '#38292e');
    }

    // Optional delicate winter snow dusting / spring cherry petals / autumn maple leaves on backrest!
    if (winter) {
      for (let x = 6; x <= 59; x++) {
        if (x > 25 && x < 40) continue; // brushed clean in middle for ponies to sit!
        const hSnow = (x % 7 < 4) ? 2 : 1;
        pb.set(x, 5, '#ffffff');
        if (hSnow === 2) pb.set(x, 6, '#e0f1fc');
      }
    } else if (spring) {
      pb.rect(14, 6, 2, 1, '#ffb8dc'); pb.rect(47, 7, 2, 1, '#ffe4f2'); pb.set(22, 19, '#ff94c8');
    } else if (autumn) {
      pb.rect(14, 6, 2, 2, '#d64b2e'); pb.rect(46, 6, 2, 2, '#f0be42'); pb.rect(20, 19, 2, 1, '#e67e28');
    }

    pb.outline('#3d2219');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY, sortOffset: -14 };
  }

  // 12. PONYVILLE WROUGHT-IRON STREET LAMP (~24×62, 4-Frame Flame Flicker & Ribbon Breeze + Multi-Color Tint!)
  function buildStreetLamp(seasonArg, lampTint) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const tint = lampTint || 'warm';
    const TINTS = {
      warm:    { outer: '#ffcf5c', mid: '#fff3b0', core: '#ffffff', edge: '#f09f32', glow: '255, 222, 145' },
      cyan:    { outer: '#3cbce8', mid: '#a8f2ff', core: '#ffffff', edge: '#1e8fc4', glow: '104, 228, 255' },
      emerald: { outer: '#3ed483', mid: '#b0ffd6', core: '#ffffff', edge: '#22a360', glow: '112, 245, 168' },
      coral:   { outer: '#f25e72', mid: '#ffbac4', core: '#fff5f7', edge: '#c9384e', glow: '255, 134, 146' }
    };
    const tp = TINTS[tint] || TINTS.warm;
    const w = 24, h = 62;
    const cx = 12, groundY = 57;

    const frames = [];
    for (let f = 0; f < 4; f++) {
      const { c, ctx } = makeCanvas(w, h);
      drawShadow(ctx, cx, groundY + 1, 8, 3, 0.25);
      const pb = new PixelBuf(w, h);

      // Fluted cast-iron base pedestal
      pb.rect(7, 52, 10, 5, '#3b4654');
      pb.rect(8, 49, 8, 4, '#526073');
      pb.rect(9, 46, 6, 4, '#445163');
      // Slender wrought-iron lamp pole
      pb.rect(11, 19, 2, 28, '#3b4654');
      pb.rect(11, 20, 1, 26, '#62738a');
      // Decorative wrought-iron crossbar + subtly breeze-fluttering seasonal ribbon tails!
      pb.rect(7, 23, 10, 2, '#445163');
      const rShift = (f === 1) ? 1 : (f === 3 ? -1 : 0);
      if (winter) {
        pb.rect(9, 25, 6, 2, '#db3d52');
        pb.set(10 + rShift, 27, '#b52b3e'); pb.set(13 + rShift, 27, '#b52b3e');
        pb.set(10 + rShift, 28, '#db3d52');
      } else if (spring) {
        pb.rect(9, 25, 6, 2, '#ff85c2');
        pb.set(11, 25, '#ffe859');
        pb.set(10 + rShift, 27, '#75d65c'); pb.set(13 + rShift, 27, '#75d65c');
        pb.set(13 + rShift, 28, '#ff9ed0');
      } else if (autumn) {
        pb.rect(9, 25, 6, 2, '#e67e28');
        pb.set(10 + rShift, 27, '#d64b2e'); pb.set(13 + rShift, 27, '#f0be42');
        pb.set(10 + rShift, 28, '#f0be42');
      } else {
        pb.set(7, 25, '#526073'); pb.set(16, 25, '#526073');
        pb.set(8 + (f === 1 ? 1 : 0), 25, '#ffd859');
      }

      // Glowing Tinted Lantern Chamber with 4-Frame Internal Flame Flicker!
      pb.rect(7, 8, 10, 11, '#3b4654');
      pb.rect(8, 9, 8, 9, tp.outer);
      // Warm/tinted lower candle glow rim
      pb.rect(8, 16, 8, 2, tp.edge);
      const flameDx = (f === 2) ? 1 : (f === 3 ? -1 : 0);
      const flameTall = (f === 1) ? 1 : 0;
      const midW = (f === 1 || f === 2) ? 6 : 5;
      const midX = (f === 3) ? 9 : (cx - (midW >> 1));
      pb.rect(midX, 10 - flameTall, midW, 6 + flameTall, tp.mid);
      pb.rect(11 + (f === 2 ? 1 : 0), 11 - flameTall, 2, 4 + flameTall, tp.core);
      if (f === 1) pb.set(11 + flameDx, 9, tp.core);

      // Peaked wrought-iron lantern cap & finial
      pb.rect(6, 7, 12, 2, '#3b4654');
      pb.rect(8, 5, 8, 2, winter ? '#ffffff' : '#526073');
      pb.rect(10, 3, 4, 2, winter ? '#e6f4fc' : '#3b4654');
      pb.rect(11, 2, 2, 2, '#ffd859');

      pb.outline('#202630');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      frames.push(c);
    }

    return {
      canvas: frames[0],
      frames,
      fps: 6,
      desync: true,
      anchorX: cx,
      anchorY: groundY,
      glowPoints: [{ x: cx, y: 13, r: 58, color: tp.glow }]
    };
  }

  // 13. COZY GROUND IRON LANTERN (~16×22, 4-Frame Cozy Candle Flicker!)
  function buildGroundLantern(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const w = 16, h = 22;
    const cx = 8, groundY = 18;

    const frames = [];
    for (let f = 0; f < 4; f++) {
      const { c, ctx } = makeCanvas(w, h);
      drawShadow(ctx, cx, groundY + 1, 5, 2, 0.25);
      const pb = new PixelBuf(w, h);

      // Iron handle loop
      pb.rect(6, 2, 4, 2, '#4a5568');
      // Peaked cap
      pb.rect(4, 4, 8, 2, '#4a5568');
      if (winter) pb.rect(5, 3, 6, 1, '#ffffff');
      else if (season === 'spring') { pb.rect(6, 3, 4, 1, '#68768c'); pb.set(9, 4, '#ffb8dc'); }
      else if (season === 'autumn') { pb.rect(6, 3, 4, 1, '#68768c'); pb.rect(9, 4, 2, 1, '#f0be42'); }
      else pb.rect(6, 3, 4, 1, '#68768c');

      // Warm glowing amber lantern glass + 4-frame flickering candle core!
      pb.rect(5, 6, 6, 8, f === 3 ? '#f5b841' : '#ffcf5c');
      const tall = (f === 1) ? 1 : 0;
      const sway = (f === 2) ? 1 : 0;
      pb.rect(6, 7 - tall, 4, 6 + tall, '#fff3b0');
      pb.rect(7 + sway, 8 - tall, 2 - (f === 3 ? 1 : 0), 4 + tall, '#ffffff');
      pb.rect(5, 13, 6, 1, '#e8962e'); // cozy candle wax glow base

      // Iron corner struts & stepped base
      pb.rect(4, 6, 1, 8, '#3b4252');
      pb.rect(11, 6, 1, 8, '#3b4252');
      pb.rect(4, 14, 8, 3, '#4a5568');
      pb.rect(3, 16, 10, 2, '#3b4252');

      pb.outline('#232936');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      frames.push(c);
    }

    return {
      canvas: frames[0],
      frames,
      fps: 6,
      desync: true,
      anchorX: cx,
      anchorY: groundY,
      glowPoints: [{ x: cx, y: 10, r: 38, color: '255, 212, 128' }]
    };
  }

  // 14. WOODEN 4-WAY PONYVILLE DIRECTIONAL SIGNPOST (~32×48)
  function buildSignpost(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 32, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 16, groundY = 43;
    drawShadow(ctx, cx, groundY + 1, 10, 3, 0.24);

    const pb = new PixelBuf(w, h);
    // Sturdy central timber post
    pb.rect(14, 6, 4, 37, '#7a4d30');
    pb.rect(14, 7, 1, 35, '#a36c46');
    // Little seasonal grass/leaf/snow tuft at post base
    pb.rect(12, 41, 8, 2, winter ? '#e6f5ff' : (autumn ? '#b58632' : (spring ? '#62cc50' : '#4fa844')));
    if (spring) pb.set(13, 40, '#ff8cc8');
    else if (autumn) pb.rect(13, 40, 2, 1, '#d64b2e');

    // Plank 1 (Top, pointing RIGHT — cream-wood + red apple dot)
    pb.rect(10, 9, 16, 6, '#cfa06b');
    pb.rect(26, 10, 2, 4, '#cfa06b');
    pb.rect(28, 11, 1, 2, '#cfa06b');
    pb.rect(12, 11, 10, 1, '#6e4326');
    pb.rect(23, 11, 2, 2, '#e63946');

    // Plank 2 (Upper-Mid, pointing LEFT — warm cedar + lavender diamond dot)
    pb.rect(6, 17, 16, 6, '#b88252');
    pb.rect(4, 18, 2, 4, '#b88252');
    pb.rect(3, 19, 1, 2, '#b88252');
    pb.rect(10, 19, 10, 1, '#5e361c');
    pb.rect(7, 19, 2, 2, '#7ce0f5');

    // Plank 3 (Lower-Mid, pointing RIGHT — honey oak + pink dot)
    pb.rect(11, 25, 14, 5, '#c99661');
    pb.rect(25, 26, 2, 3, '#c99661');
    pb.rect(13, 27, 9, 1, '#6e4326');
    pb.rect(23, 27, 2, 1, '#ff7ec0');

    // Plank 4 (Bottom, pointing LEFT — rustic oak + green dot)
    pb.rect(7, 32, 13, 5, '#a66e42');
    pb.rect(5, 33, 2, 3, '#a66e42');
    pb.rect(10, 34, 8, 1, '#59331a');
    pb.rect(7, 34, 2, 1, '#62c752');

    if (winter) {
      pb.rect(13, 4, 6, 2, '#ffffff');
      pb.rect(10, 8, 16, 2, '#ffffff');
      pb.rect(6, 16, 15, 1, '#e8f5ff');
    } else if (spring) {
      pb.rect(15, 8, 2, 1, '#ffb8dc');
    } else if (autumn) {
      pb.rect(15, 8, 2, 2, '#f0be42');
      pb.set(8, 17, '#d64b2e');
    }

    pb.outline('#3b2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // 15. COLORFUL PIXEL WILDFLOWER / SPRING TULIP / AUTUMN MUM CLUSTER (~40×24, 4-Frame Wind Wave!)
  function buildFlowerPatch(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 40, h = 24;
    const cx = 20, anchorY = 18;

    const tufts = [
      [10, 14], [18, 16], [28, 15], [14, 10], [24, 10], [31, 11], [8, 11]
    ];
    const blooms = winter
      ? [
          [10, 11, '#ffffff', '#b8e4ff'],
          [18, 13, '#e8f6ff', '#9cd4f5'],
          [28, 12, '#ffffff', '#cdeaff'],
          [14, 7,  '#d6efff', '#ffffff'],
          [24, 7,  '#ffffff', '#ffe885'],
          [32, 9,  '#e6f5ff', '#b8e4ff']
        ]
      : (spring
        ? [
            [10, 11, '#ff70b4', '#fff0a6'],
            [18, 13, '#ffe84d', '#ff9f1c'],
            [28, 12, '#c78cff', '#ffffff'],
            [14, 7,  '#ffffff', '#ffe84d'],
            [24, 7,  '#ff94cc', '#ffffff'],
            [32, 9,  '#ffe84d', '#ff8c2e'],
            [7,  9,  '#ffa6d6', '#fff5cc'],
            [21, 9,  '#94e0ff', '#ffffff']
          ]
        : (autumn
          ? [
              [10, 11, '#d64b2e', '#ffe066'],
              [18, 13, '#f0be42', '#b85c18'],
              [28, 12, '#e67e28', '#ffe885'],
              [14, 7,  '#f2a638', '#fff0a6'],
              [24, 7,  '#c9382b', '#f5c742'],
              [32, 9,  '#e67e28', '#fff0a6'],
              [7,  9,  '#f0be42', '#d64b2e']
            ]
          : [
              [10, 11, '#ff7eb8', '#ffe459'],
              [18, 13, '#ffe159', '#ff9f1c'],
              [28, 12, '#7ad4ff', '#ffffff'],
              [14, 7,  '#ffffff', '#ffe159'],
              [24, 7,  '#ff8cc6', '#fff5b8'],
              [32, 9,  '#ffe459', '#ff8526'],
              [7,  9,  '#9ae0ff', '#ffffff']
            ]));

    const darkL = winter ? '#537d75' : (autumn ? '#8a6226' : (spring ? '#44ab3e' : '#358734'));
    const litL  = winter ? '#8db8b0' : (autumn ? '#bf8e38' : (spring ? '#82e35c' : '#65c44d'));
    const outC  = winter ? '#446673' : (autumn ? '#4f2c14' : '#245224');

    const frames = [];
    for (let f = 0; f < 4; f++) {
      const { c, ctx } = makeCanvas(w, h);
      const pb = new PixelBuf(w, h);

      // Anchored lush meadow leaf rosettes
      for (const [tx, ty] of tufts) {
        const band = tx < 15 ? 0 : (tx < 25 ? 1 : 2);
        const lSway = ((f + band) % 4 === 1 || (f + band) % 4 === 2) ? 1 : 0;
        pb.ellipse(tx, ty + 2, 4, 2.5, darkL);
        pb.rect(tx - 2 + lSway, ty, 2, 2, litL);
        pb.rect(tx + 1 + lSway, ty - 1, 2, 2, litL);
      }
      // Traveling gentle breeze wave swaying flower heads 1px right & smoothly back!
      for (const [fx0, fy, petal, center] of blooms) {
        const band = fx0 < 15 ? 0 : (fx0 < 25 ? 1 : 2);
        const phase = (f - band + 4) % 4;
        const dx = (phase === 1 || phase === 2) ? 1 : 0;
        const fx = fx0 + dx;
        pb.set(fx, fy - 1, petal);
        pb.set(fx, fy + 1, petal);
        pb.set(fx - 1, fy, petal);
        pb.set(fx + 1, fy, petal);
        pb.set(fx, fy, center);
      }

      pb.outline(outC);
      ctx.drawImage(pb.toCanvas(), 0, 0);
      frames.push(c);
    }

    return { canvas: frames[0], frames, fps: 4, desync: true, anchorX: cx, anchorY, flat: true };
  }

  // 16. TRIMMED BOXWOOD HEDGE (~48×34)
  function buildBushHedge(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 48, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 24, groundY = 29;
    drawShadow(ctx, cx, groundY + 1, 21, 4, 0.24);

    const pb = new PixelBuf(w, h);
    // Crisp 4-band Pony Town clustered leafy boxwood hedge silhouette (organic scalloped volume!)
    const hPal = spring
      ? { hi: '#aef770', hi2: '#84de54', mid: '#56bf45', sh: '#388f34', deep: '#225924', wMid: '#4c876a', wSh: '#336652', wDeep: '#1e4238' }
      : (autumn
        ? { hi: '#f7c548', hi2: '#e88d2c', mid: '#c95c24', sh: '#91341a', deep: '#591c12', wMid: '#4c876a', wSh: '#336652', wDeep: '#1e4238' }
        : { hi: '#8ee35f', hi2: '#6bc44a', mid: '#489e3c', sh: '#30752d', deep: '#1e4d22', wMid: '#4c876a', wSh: '#336652', wDeep: '#1e4238' });
    fillPainterlyCanopy(pb, [
      { x: 12, y: 21, rx: 8.5, ry: 8.5, z: 0, lobes: 5 },
      { x: 36, y: 21, rx: 8.5, ry: 8.5, z: 0, lobes: 5 },
      { x: 18, y: 17, rx: 9.5, ry: 9.5, z: 1, lobes: 6 },
      { x: 30, y: 17, rx: 9.5, ry: 9.5, z: 1, lobes: 6 },
      { x: 24, y: 19, rx: 11, ry: 9.5, z: 2, lobes: 6 }
    ], hPal, 613, season, { x0: 3, x1: 44, y0: 6, y1: 29 });
    // Trim flat grounded bottom edge neatly onto turf shadow
    for (let x = 5; x <= 42; x++) pb.set(x, 30, null);
    // Delicate floral / berry / blossom accents tucked into trimmed boxwood!
    const acc = spring
      ? [[11, 16], [19, 13], [27, 15], [36, 17], [15, 22], [24, 21], [33, 23]]
      : [[13, 18], [24, 15], [35, 19], [19, 23], [31, 23]];
    for (let i = 0; i < acc.length; i++) {
      const [ax, ay] = acc[i];
      if (winter) {
        pb.set(ax, ay, '#e63946'); pb.set(ax + 1, ay, '#ff7380');
      } else if (spring) {
        const sc = i % 3 === 0 ? '#ff85c2' : (i % 3 === 1 ? '#ffe859' : '#fff0f7');
        pb.rect(ax, ay, 2, 2, sc);
      } else if (autumn) {
        pb.set(ax, ay, i % 2 === 0 ? '#ffe059' : '#d6362b');
        pb.set(ax + 1, ay, '#f0be42');
      } else {
        pb.set(ax, ay, i % 2 === 0 ? '#ff99cc' : '#fff5c2');
      }
    }

    pb.outline(winter ? '#24474a' : (autumn ? '#3d160e' : '#183d1d'));
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // 17. GIANT SPOTTED MUSHROOM CAFÉ TABLE + HAY-BALE STOOLS (~46×40)
  function buildMushroomTable(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const w = 46, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 23, groundY = 35;
    drawShadow(ctx, cx, groundY + 1, 19, 4.5, 0.24);

    const pb = new PixelBuf(w, h);

    // 1. Two Compact Golden Hay-Bale Stools flanking the mushroom table!
    for (const sx of [7, 39]) {
      pb.ellipse(sx, 32, 6, 4, '#d9a63e');
      pb.ellipse(sx, 29, 6, 3, winter ? '#f5fbff' : '#f2ce63');
      pb.rect(sx - 2, 29, 1, 6, '#75461e');
      pb.rect(sx + 2, 29, 1, 6, '#75461e');
    }

    // 2. Thick Cream-Ivory Mushroom Stem & Under-Cap Gills!
    for (let y = 18; y <= 35; y++) {
      const flare = y > 30 ? Math.round((y - 30) * 0.6) : 0;
      const half = 5 + flare;
      for (let x = cx - half; x <= cx + half; x++) {
        const rel = (x - cx) / Math.max(1, half);
        let col = rel < -0.3 ? '#fffbf0' : (rel > 0.35 ? '#d9cbb2' : '#f2e6cf');
        if (y < 22) col = '#c7b599'; // under-cap shadow
        pb.set(x, y, col);
      }
    }
    // Delicate under-cap mushroom gill rim
    pb.ellipse(cx, 19, 15, 5, '#e8d8bc');
    for (let gx = cx - 12; gx <= cx + 12; gx += 3) pb.rect(gx, 18, 1, 4, '#bfa988');

    // 3. Giant Red/Rose-Pink White-Spotted Mushroom Cap Tabletop!
    pb.ellipse(cx, 14, 17, 9, '#d93d5c');
    pb.ellipse(cx - 2, 12, 14, 7, '#f25777');
    pb.ellipse(cx - 4, 10, 8, 4, '#ff7896');
    // Crisp ivory-white mushroom spots
    pb.ellipse(cx - 10, 13, 3, 2, '#fff9eb');
    pb.ellipse(cx + 9, 14, 3, 2, '#fff9eb');
    pb.ellipse(cx - 2, 8, 2.5, 1.5, '#fff9eb');
    pb.ellipse(cx + 5, 9, 2, 1.5, '#fff9eb');
    pb.ellipse(cx - 6, 17, 2, 1.5, '#f2e6cf');

    if (winter) pb.dustSnow(4, 11, 2);
    else if (season === 'spring') { pb.rect(15, 9, 2, 1, '#ffb8dc'); pb.set(30, 11, '#ffe4f2'); }
    else if (season === 'autumn') { pb.rect(14, 9, 2, 2, '#f0be42'); pb.rect(30, 11, 2, 1, '#e67e28'); }

    // Cute miniature porcelain teacup & saucer sitting on mushroom table!
    pb.ellipse(cx + 1, 13, 4, 1.5, '#ffffff');
    pb.rect(cx - 1, 10, 4, 3, '#7ce0f5');
    pb.set(cx + 3, 11, '#7ce0f5');

    pb.outline('#4a1f2c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // 18. STORYBOOK PONYVILLE COBBLED WISHING WELL (~52×64)
  function buildWellStone(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 52, h = 64;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 26, groundY = 57;
    drawShadow(ctx, cx, groundY + 1, 20, 5.5, 0.24);

    const pb = new PixelBuf(w, h);

    // 1. Circular Cobblestone Well Base Cylinder (y: 35..57)
    for (let y = 37; y <= groundY; y++) {
      const half = 16;
      for (let x = cx - half; x <= cx + half; x++) {
        // Slightly curved oval bottom edge
        if (y > groundY - 4 && Math.hypot((x - cx) / 16, (y - (groundY - 4)) / 4) > 1.0) continue;
        const row = Math.floor((y - 37) / 5);
        const seamY = (y - 37) % 5 === 0;
        const seamX = (x + (row % 2) * 4) % 8 === 0;
        const rel = (x - cx) / 16;
        let col = rel < -0.35 ? '#c4cdd9' : (rel > 0.4 ? '#838e9e' : '#a4aebd');
        if (seamX || seamY) col = '#656f80';
        pb.set(x, y, col);
      }
    }
    // Top stone coping ring + dark shimmering well water inside!
    pb.ellipse(cx, 37, 17, 6, '#d6dde8');
    pb.ellipse(cx, 37, 12, 4, '#2a5875');
    pb.ellipse(cx - 2, 37, 7, 2, '#5cc2eb');
    pb.set(cx - 4, 36, '#d6f7ff');

    // 2. Twin Notched Oak Roof Support Posts + Windlass Crank & Rope Bucket!
    pb.rect(12, 18, 4, 20, '#784826');
    pb.rect(13, 18, 1, 19, '#a66e42');
    pb.rect(36, 18, 4, 20, '#784826');
    pb.rect(37, 18, 1, 19, '#a66e42');
    // Windlass axle, rope & iron crank handle
    pb.rect(15, 25, 22, 3, '#a67042');
    pb.rect(23, 24, 6, 5, '#e0c080'); // coiled hemp rope
    pb.rect(40, 26, 4, 2, '#4a4e5c');
    pb.rect(43, 23, 2, 5, '#4a4e5c'); // crank handle
    pb.rect(26, 28, 1, 5, '#d4b375'); // vertical rope
    // Cute tiny wooden hanging water bucket!
    pb.rect(23, 32, 7, 6, '#9c6336');
    pb.rect(23, 34, 7, 1, '#4a4e5c');
    pb.rect(24, 32, 5, 1, '#67cbf0');

    // 3. Storybook Pitched Scalloped Shingle Well Roof (matching Pony Town cottage roofs!) (y: 5..23)
    paintScallopedShingles(pb, 6, 22, (y) => {
      const f = (y - 6) / 16;
      const half = Math.round(4 + f * 20);
      return { xL: cx - half, xR: cx + half };
    }, SHINGLE_PALS.terra, { seed: 479, tileW: 6, pitchY: 4, cx, season, snowFrac: 0.62 });

    // Little grass/flower/pumpkin accent at base of well stones
    const baseGrass = winter ? '#e6f5ff' : (autumn ? '#b58632' : (spring ? '#62cc50' : '#4fa844'));
    pb.rect(9, groundY - 2, 4, 3, baseGrass);
    pb.rect(39, groundY - 2, 4, 3, baseGrass);
    if (spring) {
      pb.set(10, groundY - 3, '#ff8cc6'); pb.set(40, groundY - 3, '#ffe859');
    } else if (autumn) {
      drawPumpkin(pb, 41, groundY - 2, 4);
      pb.rect(9, groundY - 3, 2, 1, '#d64b2e');
    } else if (!winter) {
      pb.set(10, groundY - 3, '#ff8cc6');
    }

    pb.outline('#382b2e');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Compact 6-frame twinkling water shimmer glints inside the recessed stone well!
    const shX = 16, shY = 35, shW = 20, shH = 6;
    const shFrames = [];
    for (let f = 0; f < 6; f++) {
      const spb = new PixelBuf(shW, shH);
      // Left recessed water surface (local x: 0..5 -> world 16..21, avoiding hanging bucket at 23..29)
      if (f === 0 || f === 1) {
        spb.rect(2, 2, 3, 1, '#9be8ff');
        spb.set(3, 2, '#ffffff');
      } else if (f === 2) {
        spb.rect(1, 3, 2, 1, '#75d4f5');
      } else if (f === 4) {
        spb.set(4, 1, '#d6f7ff');
      }
      // Right recessed water surface (local x: 15..19 -> world 31..35)
      if (f === 2 || f === 3) {
        spb.rect(15, 2, 3, 1, '#9be8ff');
        spb.set(16, 2, '#ffffff');
      } else if (f === 4 || f === 5) {
        spb.rect(16, 3, 2, 1, '#75d4f5');
      } else if (f === 0) {
        spb.set(17, 1, '#d6f7ff');
      }
      shFrames.push(spb.toCanvas());
    }

    return {
      canvas: c,
      anchorX: cx,
      anchorY: groundY,
      animPatches: [{ x: shX, y: shY, frames: shFrames, fps: 5, desync: true }]
    };
  }

  // 19. OCTAGONAL WALK-IN TOWN GAZEBO PAVILION (148×148, Base Deck + Overhead Cupola Roof!)
  function buildTownGazebo(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 148, h = 148;
    const cx = 74, anchorY = 128;

    // Octagonal terrace geometry centered at (74, 123), open entrances on all 4 cardinal sides!
    const octPts = [
      [50, 105], [98, 105], [131, 117], [131, 129],
      [98, 141], [50, 141], [17, 129], [17, 117]
    ];

    const drawTurnedColumn = (buf, colX, topY, botY) => {
      // Ornate carved stone/wood pedestal foot
      buf.rect(colX - 3, botY - 4, 7, 5, '#d6cfc4');
      buf.rect(colX - 3, botY - 4, 7, 1, '#f2ede4');
      buf.rect(colX - 2, botY - 6, 5, 2, '#c2b9ac');
      // Slender turned ivory-cream shaft with 3D cylindrical shading
      for (let y = topY + 4; y < botY - 6; y++) {
        buf.set(colX - 2, y, '#fffdf7');
        buf.set(colX - 1, y, '#f5eee4');
        buf.set(colX,     y, '#e3d8c8');
        buf.set(colX + 1, y, '#bfb3a1');
        buf.set(colX + 2, y, '#998d7c');
      }
      // Sculpted decorative middle turn-ring & gilded capital!
      const midY = Math.round((topY + botY) * 0.52);
      buf.rect(colX - 3, midY, 7, 2, '#ede3d5');
      buf.rect(colX - 3, topY + 2, 7, 3, '#f7f0e6');
      buf.rect(colX - 4, topY, 9, 2, '#f2c744');
      buf.rect(colX - 3, topY, 4, 1, '#fff6b8');
    };

    const drawBalustrade = (buf, x0, y0, x1, y1, railH) => {
      // Handrail + bottom curb + turned vertical balusters along diagonal corner bay!
      buf.line(x0, y0, x1, y1, '#c9c1b4', 3);
      buf.line(x0, y0 - railH, x1, y1 - railH, '#f5efe6', 3);
      buf.line(x0, y0 - railH - 1, x1, y1 - railH - 1, '#ffffff', 1);
      const steps = 5;
      for (let i = 1; i < steps; i++) {
        const f = i / steps;
        const bx = Math.round(x0 + (x1 - x0) * f);
        const by = Math.round(y0 + (y1 - y0) * f);
        buf.rect(bx - 1, by - railH + 1, 2, railH - 1, '#ebe3d5');
        buf.set(bx - 1, by - railH + 2, '#ffffff');
        buf.set(bx + 1, by - railH + 2, '#a89d8e');
      }
    };

    // =======================================================================
    // BASE CANVAS: Raised Octagonal Warm-Wood & Carved-Stone Terrace + Rear/Mid Columns
    // =======================================================================
    const { c, ctx } = makeCanvas(w, h);
    drawShadow(ctx, cx, 130, 64, 21, 0.24);
    const pb = new PixelBuf(w, h);

    // 1. Raised Carved-Stone Octagonal Plinth Base Drop (south-facing lower wall thickness)
    const plinthPts = [
      [17, 129], [50, 141], [98, 141], [131, 129],
      [131, 134], [98, 146], [50, 146], [17, 134]
    ];
    pb.fillPoly(plinthPts, (x, y) => {
      const seam = ((x % 11) === 0);
      if (seam) return '#78736c';
      return x < cx ? '#b8b2a7' : '#969086';
    });

    // 2. Carved Stone Border Coping & Warm Honey-Wood Planked Terrace Floor!
    pb.fillPoly(octPts, (x, y) => {
      const dx = Math.abs(x - cx), dy = Math.abs(y - 123);
      // Outer stone coping rim (~3-4px border)
      const onRim = dy >= 15 || dx >= 52 || (dx / 57 + dy / 18) > 1.24;
      if (onRim) {
        if (winter && y < 110) return '#ffffff';
        return ((x + y) % 9 === 0) ? '#bdb6aa' : (y < 123 ? '#ebe6dc' : '#d6d0c5');
      }
      // Warm radial/planked honey-oak gazebo terrace floorboards!
      const plankSeam = ((y - 105) % 4 === 0);
      const boardJoin = (((x + ((y >> 2) * 19)) % 24) === 0);
      if (plankSeam) return '#8f5e36';
      if (boardJoin) return '#9c683d';
      const tone = ((y >> 2) % 3);
      return tone === 0 ? '#d6a56e' : (tone === 1 ? '#c7935c' : '#bd8750');
    });

    // Decorative carved stone & gold compass medallion inlaid cleanly in center floor!
    pb.ellipse(cx, 123, 12, 4.5, '#e8e2d5');
    pb.ellipse(cx, 123, 9, 3.2, '#b8824e');
    pb.ellipse(cx, 123, 5, 1.8, '#f2c744');
    pb.set(cx, 123, '#fff7bd');

    // Carved stone entry steps at the South, East & West open cardinal entrances!
    pb.rect(59, 141, 30, 3, '#ded9ce');
    pb.rect(59, 141, 30, 1, '#f5f1e8');
    pb.rect(61, 144, 26, 3, '#c7c1b6');
    pb.rect(61, 144, 26, 1, '#e6e1d6');
    pb.rect(13, 119, 4, 9, '#d6d0c5'); pb.rect(13, 119, 2, 9, '#ebe6dc');
    pb.rect(131, 119, 4, 9, '#b8b2a7'); pb.rect(131, 119, 2, 9, '#d6d0c5');

    // 3. Rear Corner Carved Balustrades (NW & NE bays; N, S, E, W entrances wide open!)
    drawBalustrade(pb, 20, 117, 48, 106, 9);
    drawBalustrade(pb, 100, 106, 128, 117, 9);

    // 4. Four Rear & Side Slender Turned Columns (center completely open & walkable!)
    drawTurnedColumn(pb, 48, 66, 106);
    drawTurnedColumn(pb, 100, 66, 106);
    drawTurnedColumn(pb, 19, 68, 117);
    drawTurnedColumn(pb, 129, 68, 117);

    // Pedestal bases for the 2 front-most columns (shafts rise on `overhead` so ponies walk behind them!)
    for (const fx of [48, 100]) {
      pb.rect(fx - 3, 136, 7, 5, '#d6cfc4');
      pb.rect(fx - 3, 136, 7, 1, '#f5f0e8');
    }

    if (winter) {
      pb.rect(52, 104, 44, 2, '#f2f9ff');
      pb.rect(22, 113, 8, 2, '#ffffff');
      pb.rect(118, 113, 8, 2, '#ffffff');
    } else if (spring) {
      pb.rect(56, 109, 2, 1, '#ffb8dc'); pb.set(92, 112, '#ffe4f2'); pb.rect(34, 122, 2, 1, '#ffb8dc');
    } else if (autumn) {
      pb.rect(56, 109, 2, 2, '#d64b2e'); pb.rect(92, 112, 2, 1, '#f0be42'); pb.rect(34, 122, 2, 2, '#e67e28');
    }

    pb.outline('#3d3230');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // =======================================================================
    // OVERHEAD SUB-SPRITE: Front Columns, Front Corner Balustrades,
    // Grand Octagonal Scalloped Cupola Roof, Gilded Finial, Hanging Lantern & Fairy Lights!
    // =======================================================================
    const { c: ovC, ctx: ovCtx } = makeCanvas(w, h);
    const ovPb = new PixelBuf(w, h);

    // Front corner low carved balustrades (SW & SE bays) + front pair of slender turned columns!
    drawBalustrade(ovPb, 20, 129, 47, 140, 8);
    drawBalustrade(ovPb, 101, 140, 128, 129, 8);
    drawTurnedColumn(ovPb, 48, 70, 139);
    drawTurnedColumn(ovPb, 100, 70, 139);

    // Ornate Carved Ivory-Cream Cornice Valance & Decorative Arch Spandrels under Eaves!
    ovPb.fillPoly([[12, 65], [136, 65], [132, 71], [102, 74], [46, 74], [16, 71]], (x, y) => {
      if (y <= 66) return '#9c8f80'; // under-eave shadow
      if (y === 73 || (y === 70 && (x < 44 || x > 104))) return '#e36f99'; // rose decorative trim!
      return ((x % 6) === 0) ? '#d9cec0' : '#f7f1e8';
    });
    // Delicate arched corner fretwork brackets framing the front central archway!
    ovPb.line(50, 79, 57, 73, '#f5eee4', 2);
    ovPb.line(98, 79, 91, 73, '#f5eee4', 2);
    ovPb.line(21, 76, 27, 71, '#f5eee4', 2);
    ovPb.line(127, 76, 121, 71, '#f5eee4', 2);

    // Warm Central Hanging Lantern suspended cleanly under inner arch! (x = 74, y = 73..84)
    ovPb.rect(cx, 72, 1, 4, '#363d4a');
    ovPb.rect(cx - 3, 75, 7, 2, '#3b4454');
    ovPb.rect(cx - 2, 77, 5, 6, '#ffcf5c');
    ovPb.rect(cx - 1, 78, 3, 4, '#fff4b5');
    ovPb.rect(cx, 79, 1, 2, '#ffffff');
    ovPb.rect(cx - 3, 77, 1, 6, '#363d4a');
    ovPb.rect(cx + 3, 77, 1, 6, '#363d4a');
    ovPb.rect(cx - 3, 83, 7, 2, '#3b4454');
    ovPb.set(cx, 85, '#f2c744');

    // Grand Octagonal Scalloped Slate-Teal Pavilion Roof (y: 30..67)
    const roofTop = 30, roofBot = 67;
    paintScallopedShingles(ovPb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      // Graceful pagoda-bell curved flare toward wide octagonal eaves!
      const half = Math.round(14 + Math.pow(f, 0.78) * 52);
      return { xL: cx - half, xR: cx + half };
    }, SHINGLE_PALS.teal, { seed: 809, tileW: 7, pitchY: 5, cx, season, snowFrac: 0.56 });

    // Faceted Octagonal Roof Ridge Ribs radiating from cupola crown down to eave corners!
    for (const [tx, ty] of [[12, 66], [48, 69], [100, 69], [136, 66]]) {
      ovPb.line(cx + (tx < cx ? -8 : 8), 32, tx, ty, '#e8d7ca', 2);
      ovPb.line(cx + (tx < cx ? -8 : 8), 31, tx, ty - 1, '#fff8f0', 1);
      // Tiny gilded corner eave finials
      ovPb.rect(tx - 1, ty - 1, 3, 2, '#f2c744');
    }
    // Scalloped Rose-and-Cream Eave Trim along front roof rim!
    for (let x = 14; x <= 134; x++) {
      const drop = (x >= 46 && x <= 102) ? 68 : Math.round(66 + (1 - Math.min(1, Math.abs(x - cx) / 60)) * 2);
      const sc = ((x % 6) < 3);
      ovPb.set(x, drop, sc ? '#e878a1' : '#fff8f2');
      if (sc) ovPb.set(x, drop + 1, '#c94f7c');
    }

    // Raised Octagonal Pavilion Cupola Lantern Crown (y: 15..32) + Rose Scalloped Cupola Cap!
    ovPb.rect(cx - 14, 22, 29, 10, '#f7f1e8');
    ovPb.rect(cx - 14, 22, 4, 10, '#ffffff');
    ovPb.rect(cx + 11, 22, 4, 10, '#d6cab8');
    for (const vx of [cx - 9, cx - 2, cx + 5]) {
      ovPb.rect(vx, 24, 5, 7, '#634d59');
      ovPb.rect(vx + 1, 25, 3, 5, '#ffe885'); // warm glowing cupola clerestory!
      ovPb.set(vx + 2, 26, '#ffffff');
    }
    paintScallopedShingles(ovPb, 12, 23, (y) => {
      const f = (y - 12) / 11;
      const half = Math.round(2 + Math.pow(f, 0.72) * 16);
      return { xL: cx - half, xR: cx + half };
    }, SHINGLE_PALS.rose, { seed: 821, tileW: 6, pitchY: 4, cx, season, snowFrac: 0.65, icicles: false });

    // Sculpted Gilded Golden Finial Spire crowning the cupola! (y: 3..13)
    ovPb.rect(cx - 2, 11, 5, 2, '#d49d2a');
    ovPb.ellipse(cx, 9, 3, 2.5, '#f2c744');
    ovPb.set(cx - 1, 8, '#fff8c7');
    ovPb.rect(cx, 3, 1, 5, '#f2c744');
    ovPb.set(cx, 3, '#ffffff');

    // Delicate dark festoon fairy-light cord draped across the 3 front bays!
    const drawCord = (x0, y0, x1, y1, sag) => {
      const len = Math.max(1, x1 - x0);
      for (let x = x0; x <= x1; x++) {
        const u = ((x - x0) / len) * 2 - 1;
        const y = Math.round(y0 + (y1 - y0) * ((x - x0) / len) + (1 - u * u) * sag);
        ovPb.set(x, y, '#4a3d4f');
      }
    };
    drawCord(20, 71, 47, 74, 3);
    drawCord(49, 74, 99, 74, 4);
    drawCord(101, 74, 128, 71, 3);

    ovPb.outline('#2a2838');
    ovCtx.drawImage(ovPb.toCanvas(), 0, 0);

    // 6-frame twinkling multicolored fairy string lights under eaves + lantern sparkle!
    const fX = 18, fY = 69, fW = 112, fH = 18;
    const fairyLights = [
      // Left bay
      [25, 73, '#78e8ff'], [31, 75, '#ffe875'], [37, 76, '#ff94d4'], [43, 76, '#78e8ff'],
      // Center bay
      [54, 76, '#ff94d4'], [60, 78, '#ffe875'], [66, 79, '#78e8ff'],
      [82, 79, '#ff94d4'], [88, 78, '#ffe875'], [94, 76, '#78e8ff'],
      // Right bay
      [105, 76, '#ff94d4'], [111, 76, '#ffe875'], [117, 75, '#78e8ff'], [123, 73, '#ff94d4']
    ];
    const fairyFrames = [];
    for (let f = 0; f < 6; f++) {
      const fpb = new PixelBuf(fW, fH);
      for (let i = 0; i < fairyLights.length; i++) {
        const [bx, by, col] = fairyLights[i];
        const stage = (f + i * 2) % 6;
        const lx = bx - fX, ly = by - fY;
        if (stage === 0) {
          fpb.set(lx, ly, '#ffffff');
          fpb.set(lx, ly + 1, col);
        } else if (stage === 1 || stage === 2) {
          fpb.set(lx, ly, col);
          if (stage === 1) fpb.set(lx, ly - 1, '#ffffff');
        } else if (stage === 3) {
          fpb.set(lx, ly, col);
        } else {
          fpb.set(lx, ly, '#82738c');
        }
      }
      // Gentle warm flicker inside the central hanging lantern (world 74, 79 -> local 56, 10)
      const lcx = cx - fX, lcy = 79 - fY;
      fpb.rect(lcx - 1, lcy - 1, 3, 4, (f % 2 === 0) ? '#fff5b8' : '#ffd866');
      fpb.rect(lcx, lcy - (f % 3 === 1 ? 1 : 0), 1, 2 + (f % 3 === 1 ? 1 : 0), '#ffffff');
      fairyFrames.push(fpb.toCanvas());
    }

    return {
      canvas: c,
      anchorX: cx,
      anchorY,
      overhead: {
        canvas: ovC,
        anchorX: cx,
        anchorY,
        animPatches: [{ x: fX, y: fY, frames: fairyFrames, fps: 6, desync: true }]
      },
      overheadSortOffset: 24,
      glowPoints: [
        { x: cx, y: 79, r: 64, color: '255, 224, 142' },
        { x: 34, y: 72, r: 38, color: '112, 228, 255' },
        { x: 114, y: 72, r: 38, color: '255, 160, 212' }
      ]
    };
  }

  // 20. PLUMP COZY PONY TOWN ROUND FLOOR CUSHION (22×16, flat!)
  function buildRoundCushion(colorHex, hiHex, shHex) {
    const w = 22, h = 16;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 11, anchorY = 10;
    drawShadow(ctx, cx, anchorY + 1, 9, 4.2, 0.22);

    const pb = new PixelBuf(w, h);
    // Lower plush shaded base
    pb.ellipse(cx, 9, 8.5, 5, shHex || '#8f2c4e');
    // Main plump cushion pillow body
    pb.ellipse(cx, 7.5, 8.2, 4.6, colorHex || '#e65c8a');
    // Sunlit upper-left plush highlight dome
    pb.ellipse(cx - 2, 6, 5, 2.6, hiHex || '#ff9ec0');
    pb.set(cx - 4, 5, '#ffffff');
    // Subtle stitched fabric pleat creases radiating from center button
    pb.set(cx - 3, 8, shHex || '#8f2c4e');
    pb.set(cx + 3, 8, shHex || '#8f2c4e');
    pb.set(cx, 10, shHex || '#8f2c4e');
    // Recessed center stitched button tuft + tiny bright glint!
    pb.rect(cx - 1, 7, 2, 2, shHex || '#8f2c4e');
    pb.set(cx, 7, hiHex || '#ff9ec0');
    // Tiny golden corner tassels on left & right!
    pb.rect(2, 8, 2, 2, '#f2c744'); pb.set(2, 8, '#fff5b8');
    pb.rect(18, 8, 2, 2, '#f2c744'); pb.set(19, 8, '#fff5b8');

    pb.outline('#3b2229');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY, flat: true };
  }

  // 21A. HORIZONTAL WEATHERED TIMBER WATERFRONT PIER (88×46, flat!)
  function buildWoodPierH(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 88, h = 46;
    const { c, ctx } = makeCanvas(w, h);
    const pb = new PixelBuf(w, h);

    // 1. Timber Water Pilings extending underneath deck into subtle water foam rings!
    for (const px of [12, 34, 56, 76]) {
      pb.rect(px, 34, 6, 8, '#5c3c24');
      pb.rect(px + 1, 34, 2, 7, '#7d5434');
      pb.rect(px + 5, 34, 1, 7, '#3d2616');
      // Subtle waterline foam shimmer collar at piling base
      pb.rect(px - 2, 41, 10, 1, '#9be8ff');
      pb.rect(px - 1, 42, 8, 1, '#e6faff');
    }

    // 2. Side Timber Apron Beam along South Deck Edge
    pb.rect(6, 31, 76, 4, '#6e4629');
    pb.rect(6, 31, 76, 1, '#8c5c38');

    // 3. Weathered Cedar Deck Planks (x: 6..81, y: 9..31)
    for (let x = 6; x <= 81; x++) {
      const gap = ((x - 6) % 6 === 0);
      const pIdx = Math.floor((x - 6) / 6);
      const tone = pIdx % 3;
      for (let y = 9; y <= 31; y++) {
        if (gap) { pb.set(x, y, '#59371e'); continue; }
        const grain = hash2(x, y >> 1, 701);
        let col = tone === 0 ? '#bd8d5e' : (tone === 1 ? '#ad7e52' : '#9e7248');
        if (y === 9) col = '#d9ac7c';
        else if (y === 31) col = '#7a502f';
        else if (grain > 0.84) col = '#cfa070';
        else if (grain < 0.14) col = '#8c603a';
        pb.set(x, y, col);
      }
      // Tiny iron deck nail heads along top & bottom stringer rails
      if ((x - 6) % 6 === 3) {
        pb.set(x, 11, '#4a3121');
        pb.set(x, 29, '#4a3121');
      }
    }
    // Subtle north edge curb rail
    pb.rect(6, 7, 76, 3, '#8f5e38');
    pb.rect(6, 7, 76, 1, '#bf8d5e');

    // 4. Sturdy Corner Mooring Bollards & Coiled Hemp Rope!
    for (const [bx, by] of [[9, 6], [76, 6], [9, 27], [76, 27]]) {
      pb.rect(bx, by, 6, 7, '#754929');
      pb.rect(bx + 1, by, 2, 6, '#a36e44');
      pb.rect(bx - 1, by - 1, 8, 2, winter ? '#ffffff' : '#c79665');
    }
    // Coiled mooring rope resting neatly on outer pier corner (x: 65..74, y: 17..24)
    pb.ellipse(69, 21, 4.5, 3, '#a8844c');
    pb.ellipse(69, 20, 4, 2.5, '#e0c282');
    pb.ellipse(69, 20, 2, 1.2, '#8c6b3b');
    pb.line(73, 20, 77, 13, '#d9ba7a', 1);

    // 5. Four-Season Pier Dressings!
    if (winter) {
      pb.rect(16, 7, 58, 2, '#ffffff');
      pb.rect(20, 9, 24, 2, '#e6f5ff');
      pb.rect(52, 9, 18, 2, '#e6f5ff');
    } else if (spring) {
      pb.rect(24, 15, 2, 1, '#ffb8dc'); pb.set(46, 24, '#ffe4f2'); pb.rect(60, 13, 2, 1, '#ff94c8');
    } else if (autumn) {
      pb.rect(24, 15, 2, 2, '#d64b2e'); pb.rect(45, 24, 2, 1, '#f0be42'); pb.rect(59, 13, 2, 2, '#e67e28');
    }

    pb.outline('#382315');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 14, anchorY: 23, flat: true };
  }

  // 21B. VERTICAL WEATHERED TIMBER WATERFRONT PIER (46×76, flat!)
  function buildWoodPierV(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 46, h = 76;
    const { c, ctx } = makeCanvas(w, h);
    const pb = new PixelBuf(w, h);

    // 1. Timber Water Pilings visible along south end & side edges dipping into water foam!
    for (const px of [10, 30]) {
      pb.rect(px, 64, 6, 8, '#5c3c24');
      pb.rect(px + 1, 64, 2, 7, '#7d5434');
      pb.rect(px - 2, 71, 10, 1, '#9be8ff');
      pb.rect(px - 1, 72, 8, 1, '#e6faff');
    }
    for (const py of [30, 52]) {
      pb.rect(5, py, 3, 5, '#5c3c24'); pb.rect(4, py + 4, 4, 1, '#9be8ff');
      pb.rect(38, py, 3, 5, '#5c3c24'); pb.rect(38, py + 4, 4, 1, '#9be8ff');
    }

    // 2. Horizontal Weathered Timber Planks running down the vertical dock (x: 8..37, y: 6..65)
    for (let y = 6; y <= 65; y++) {
      const gap = ((y - 6) % 5 === 0);
      const pIdx = Math.floor((y - 6) / 5);
      const tone = pIdx % 3;
      for (let x = 8; x <= 37; x++) {
        if (gap) { pb.set(x, y, '#59371e'); continue; }
        const grain = hash2(x >> 1, y, 719);
        let col = tone === 0 ? '#bd8d5e' : (tone === 1 ? '#ad7e52' : '#9e7248');
        if (x < 11) col = '#cfa070';
        else if (x > 34) col = '#8c603a';
        else if (grain > 0.85) col = '#d9ac7c';
        pb.set(x, y, col);
      }
      if ((y - 6) % 5 === 2) {
        pb.set(11, y, '#4a3121');
        pb.set(34, y, '#4a3121');
      }
    }
    // Side curb beams & front apron drop
    pb.rect(7, 6, 2, 60, '#a6764a');
    pb.rect(37, 6, 2, 60, '#784e2d');
    pb.rect(7, 64, 32, 3, '#6e4629');

    // 3. Corner Mooring Bollards & Coiled Hemp Rope!
    for (const [bx, by] of [[8, 8], [32, 8], [8, 57], [32, 57]]) {
      pb.rect(bx, by, 6, 7, '#754929');
      pb.rect(bx + 1, by, 2, 6, '#a36e44');
      pb.rect(bx - 1, by - 1, 8, 2, winter ? '#ffffff' : '#c79665');
    }
    pb.ellipse(23, 55, 4.5, 3, '#a8844c');
    pb.ellipse(23, 54, 4, 2.5, '#e0c282');
    pb.ellipse(23, 54, 2, 1.2, '#8c6b3b');
    pb.line(27, 55, 32, 59, '#d9ba7a', 1);

    // 4. Four-Season Dressings
    if (winter) {
      pb.rect(10, 16, 12, 3, '#ffffff');
      pb.rect(24, 34, 11, 3, '#e6f5ff');
      pb.rect(12, 46, 10, 2, '#ffffff');
    } else if (spring) {
      pb.rect(16, 22, 2, 1, '#ffb8dc'); pb.set(28, 38, '#ffe4f2'); pb.rect(15, 48, 2, 1, '#ff94c8');
    } else if (autumn) {
      pb.rect(16, 22, 2, 2, '#d64b2e'); pb.rect(27, 38, 2, 1, '#f0be42'); pb.rect(15, 48, 2, 2, '#e67e28');
    }

    pb.outline('#382315');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 23, anchorY: 12, flat: true };
  }

  // 22. GENTLY BOBBING MOORED WOODEN ROWBOAT (44×30, 4-Frame Bob + Water Ripples!)
  function buildWoodRowboat(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 44, h = 30;
    const cx = 22, anchorY = 18;
    const frames = [];

    for (let f = 0; f < 4; f++) {
      const { c, ctx } = makeCanvas(w, h);
      const bob = (f === 1 || f === 2) ? 1 : 0;

      // Subtle animated cyan/white water ripple ring around boat hull (drawn directly so crisp & light!)
      const ripExp = (f === 2 || f === 3) ? 1 : 0;
      ctx.fillStyle = 'rgba(130, 232, 255, 0.72)';
      ctx.fillRect(6 - ripExp, 23 + bob, 10, 1);
      ctx.fillRect(26 + ripExp, 23 + bob, 11, 1);
      ctx.fillRect(13, 25 + bob + (f === 2 ? 1 : 0), 17, 1);
      ctx.fillStyle = 'rgba(235, 252, 255, 0.85)';
      if (f === 0 || f === 1) {
        ctx.fillRect(9, 24 + bob, 6, 1);
        ctx.fillRect(29, 24 + bob, 5, 1);
      } else {
        ctx.fillRect(15, 24 + bob, 8, 1);
        ctx.fillRect(4, 18 + bob, 2, 1);
        ctx.fillRect(38, 18 + bob, 2, 1);
      }

      const pb = new PixelBuf(w, h);
      // Curved clinker-built wooden rowboat hull (bow pointing right, flat stern left!)
      for (let y = 9 + bob; y <= 22 + bob; y++) {
        const ny = (y - (15.5 + bob)) / 6.8;
        if (Math.abs(ny) > 1.0) continue;
        const xL = Math.round(6 + ny * ny * 3);
        const xR = Math.round(37 - ny * ny * 8);
        for (let x = xL; x <= xR; x++) {
          const isRim = (y <= 11 + bob || y >= 20 + bob || x <= xL + 1 || x >= xR - 2);
          let col;
          if (y >= 19 + bob) {
            // Curved lower outer hull planks
            col = (y === 21 + bob) ? '#6e4020' : '#965c32';
          } else if (isRim) {
            col = y < 14 + bob ? '#deb078' : '#b8804a'; // sunlit gunwale trim
          } else {
            // Recessed shaded wooden boat interior & floorboards
            col = ((y - bob) % 3 === 0) ? '#59361d' : '#734727';
          }
          pb.set(x, y, col);
        }
      }
      // Two horizontal wooden bench seat planks across boat interior!
      for (const sx of [13, 24]) {
        pb.rect(sx, 11 + bob, 4, 8, '#c79058');
        pb.rect(sx, 11 + bob, 1, 8, '#e6b880');
        pb.rect(sx + 3, 11 + bob, 1, 8, '#8a5830');
      }
      // Resting wooden oars tucked neatly along the gunwale with flat pale-oak blades!
      pb.line(9, 10 + bob, 27, 13 + bob, '#e8c48c', 1);
      pb.rect(27, 12 + bob, 5, 2, '#f2d49e');
      pb.line(10, 19 + bob, 27, 17 + bob, '#cfa46b', 1);
      pb.rect(27, 16 + bob, 5, 2, '#e3be84');

      // Tied hemp mooring rope extending off the bow!
      pb.rect(36, 15 + bob, 2, 2, '#5c3d26'); // bow cleat
      pb.line(37, 15 + bob, 42, 13 + (bob ? 0 : 1), '#e0c282', 1);

      if (winter) {
        pb.rect(13, 11 + bob, 4, 2, '#ffffff');
        pb.rect(24, 11 + bob, 4, 2, '#f0f8ff');
      } else if (spring) {
        pb.set(15, 13 + bob, '#ffb8dc'); pb.set(25, 14 + bob, '#ffe4f2');
      } else if (autumn) {
        pb.rect(14, 13 + bob, 2, 1, '#d64b2e'); pb.set(25, 14 + bob, '#f0be42');
      }

      pb.outline('#382012');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      frames.push(c);
    }

    return { canvas: frames[0], frames, fps: 3, desync: true, anchorX: cx, anchorY };
  }

  // 23A. 3-STEP CARVED STONE STAIR RISER DECAL (68×26, flat!)
  function buildStoneStepsH(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 68, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const pb = new PixelBuf(w, h);

    // 3 Crisp Beveled Carved Warm Sandstone Stair Steps (x: 8..59, y: 4..23)
    const steps = [
      { yTop: 4,  yRiser: 8,  yBot: 10 },
      { yTop: 10, yRiser: 14, yBot: 16 },
      { yTop: 16, yRiser: 20, yBot: 22 }
    ];
    for (let si = 0; si < steps.length; si++) {
      const st = steps[si];
      for (let y = st.yTop; y <= st.yBot; y++) {
        for (let x = 8; x <= 59; x++) {
          const joint = ((x + si * 7) % 13 === 0);
          let col;
          if (y === st.yTop) col = winter ? '#ffffff' : '#f5eee0';
          else if (y < st.yRiser) col = joint ? '#a3927d' : (y === st.yTop + 1 ? '#e8dcc9' : '#d8cab5');
          else if (y === st.yRiser) col = '#b09e88';
          else col = joint ? '#756454' : '#91806d';
          pb.set(x, y, col);
        }
      }
    }

    // Flanking Low Carved Warm Sandstone Cheek Curbs framing both sides of the steps!
    for (const cx0 of [3, 60]) {
      pb.rect(cx0, 3, 5, 20, '#cebfa9');
      pb.rect(cx0, 3, 2, 20, '#f0e5d4');
      pb.rect(cx0 + 4, 3, 1, 20, '#968470');
      pb.rect(cx0, 3, 5, 2, winter ? '#ffffff' : '#f7f0e2');
      pb.rect(cx0, 10, 5, 1, '#968470');
      pb.rect(cx0, 16, 5, 1, '#968470');
    }

    // Subtle seasonal moss, petals, autumn leaves or winter snow tucked along cheek curbs
    const moss = winter ? '#ffffff' : (autumn ? '#b58632' : (spring ? '#62cc50' : '#4ea344'));
    pb.rect(8, 9, 4, 2, moss);
    pb.rect(55, 15, 4, 2, moss);
    if (spring) { pb.set(10, 12, '#ffb8dc'); pb.set(52, 6, '#ffe4f2'); }
    else if (autumn) { pb.rect(11, 12, 2, 1, '#d64b2e'); pb.rect(51, 6, 2, 1, '#f0be42'); }

    pb.outline('#5a4940');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: 34, anchorY: 14, flat: true };
  }

  // 23B. CARVED LOW WARM SANDSTONE COURTYARD BOLLARD / PILLAR (22×30)
  function buildStonePillarLow(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 22, h = 30;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 11, groundY = 25;
    drawShadow(ctx, cx, groundY + 1, 8, 3, 0.24);

    const pb = new PixelBuf(w, h);
    // Wide beveled sandstone plinth base
    pb.rect(4, 21, 14, 5, '#b5a38d');
    pb.rect(4, 21, 14, 1, '#e6dac6');
    pb.rect(15, 21, 3, 5, '#8c7a66');
    // Carved ashlar sandstone shaft with crisp 3D bevels & mortar courses
    pb.rect(6, 9, 10, 12, '#ccbba4');
    pb.rect(6, 9, 3, 12, '#ebe0ce');
    pb.rect(13, 9, 3, 12, '#9e8c76');
    pb.rect(6, 14, 10, 1, '#85735f');
    pb.rect(6, 18, 10, 1, '#85735f');
    // Overhanging beveled sandstone cap & pyramid finial top
    pb.rect(4, 6, 14, 3, '#e6dac6');
    pb.rect(4, 6, 14, 1, '#f7f0e2');
    pb.rect(6, 4, 10, 2, winter ? '#ffffff' : '#f2e9da');
    pb.rect(8, 3, 6, 1, '#ffffff');

    // Mossy stone crevices & seasonal garnish!
    if (winter) {
      pb.rect(5, 4, 12, 2, '#ffffff');
      pb.rect(4, 6, 14, 1, '#e6f5ff');
    } else if (spring) {
      pb.rect(6, 19, 3, 2, '#5cc248'); pb.set(8, 5, '#ffb8dc'); pb.set(13, 6, '#ffe4f2');
    } else if (autumn) {
      pb.rect(6, 19, 3, 2, '#a67b32'); pb.rect(9, 5, 2, 1, '#d64b2e'); pb.set(13, 6, '#f0be42');
    } else {
      pb.rect(6, 19, 3, 2, '#4ea344');
      pb.rect(12, 14, 2, 2, '#62ba4c');
    }

    pb.outline('#5a4940');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // 24. COZY RIVER-STONE CAMPFIRE (42×38, Lit 6-Frame Roaring Flames + Unlit Charred Logs!)
  function buildCampfire(lit, seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const w = 42, h = 38;
    const cx = 21, groundY = 30;

    // Shared ring of 9 rounded river cobblestones surrounding ash pit!
    const drawStoneRing = (pb, isLit) => {
      // Center ash pit bed
      pb.ellipse(cx, 28, 13, 6, isLit ? '#3b241d' : '#4a464a');
      pb.ellipse(cx, 28, 9, 4, isLit ? '#59291a' : '#635e63');
      // Back stones (drawn behind logs)
      const backStones = [
        [10, 24, 4.2, 3], [16, 22, 4.5, 2.8], [22, 22, 4.5, 2.8], [28, 23, 4.2, 3], [33, 25, 4, 3]
      ];
      for (const [sx, sy, rx, ry] of backStones) {
        pb.ellipse(sx, sy, rx, ry, '#757c8a');
        pb.ellipse(sx - 0.5, sy - 0.8, rx * 0.72, ry * 0.65, '#a6aebd');
        pb.set(sx - 1, sy - 1, winter && !isLit ? '#ffffff' : '#d2d9e6');
        if (isLit) pb.set(sx, sy + 1, '#d97e4a'); // warm firelight rim on inner stone face!
      }
    };

    const drawFrontStones = (pb, isLit) => {
      const frontStones = [
        [9, 29, 4.4, 3.2], [15, 32, 4.6, 3.2], [22, 33, 4.8, 3.2], [29, 32, 4.6, 3.2], [34, 29, 4.2, 3.2]
      ];
      for (const [sx, sy, rx, ry] of frontStones) {
        pb.ellipse(sx, sy, rx, ry, '#69707d');
        pb.ellipse(sx - 0.5, sy - 0.8, rx * 0.75, ry * 0.68, '#9aa2b0');
        pb.set(sx - 1, sy - 1, winter && !isLit ? '#ffffff' : (isLit ? '#ffcf8a' : '#ccd3e0'));
        if (isLit) pb.rect(sx - 1, sy - 2, 2, 1, '#e88b48');
      }
    };

    if (!lit) {
      const { c, ctx } = makeCanvas(w, h);
      drawShadow(ctx, cx, groundY + 1, 17, 6, 0.25);
      const pb = new PixelBuf(w, h);
      drawStoneRing(pb, false);
      // Crossed charred dark oak logs over grey ash bed with faint warm residual embers!
      pb.line(12, 29, 29, 24, '#362b28', 3);
      pb.line(13, 28, 28, 24, '#4f403b', 1);
      pb.line(13, 24, 30, 29, '#2b2220', 3);
      pb.line(14, 24, 29, 28, '#473935', 1);
      pb.line(17, 29, 24, 23, '#3b2f2c', 2);
      // Faint warm ash specks nestled among charred embers
      pb.set(19, 27, '#b54d35');
      pb.set(22, 28, '#cf6b36');
      pb.set(24, 26, '#8c3b2b');
      pb.set(17, 26, '#7a7378');
      drawFrontStones(pb, false);
      if (winter) {
        pb.rect(14, 21, 5, 2, '#f2f9ff');
        pb.rect(25, 22, 4, 1, '#ffffff');
      }
      pb.outline('#26232b');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return { canvas: c, anchorX: cx, anchorY: groundY };
    }

    // LIT CAMPFIRE: 6-frame roaring multi-layered pixel flames (#ff5a24 -> #ff9f2e -> #ffe859 -> #ffffff)!
    const frames = [];
    for (let f = 0; f < 6; f++) {
      const { c, ctx } = makeCanvas(w, h);
      drawShadow(ctx, cx, groundY + 1, 17, 6, 0.25);
      const pb = new PixelBuf(w, h);
      drawStoneRing(pb, true);

      // Crossed split oak logs glowing along their inner hearth edges!
      pb.line(12, 29, 29, 24, '#6e4020', 3);
      pb.line(13, 28, 28, 24, '#9c6236', 1);
      pb.line(13, 24, 30, 29, '#5e351a', 3);
      pb.line(14, 24, 29, 28, '#8c562c', 1);
      // Glowing pulsing hot coals between logs
      pb.ellipse(cx, 27, 6, 2.5, '#d93829');
      pb.rect(cx - 4 + (f % 2), 26, 3, 2, '#ff6b26');
      pb.rect(cx + 1, 27, 3, 1, '#ffb838');

      // Roaring multi-tongued pixel flames dancing smoothly across 6 frames!
      const sway1 = [0, 1, 2, 1, -1, -2][f];
      const sway2 = [-1, 0, 1, 0, -1, -1][f];
      const h1 = [13, 15, 14, 16, 14, 12][f];
      const h2 = [9, 8, 10, 9, 11, 10][f];
      const h3 = [8, 10, 9, 8, 9, 11][f];

      // Layer 1: Deep blazing orange-red outer flame body (#ff5a24)
      pb.ellipse(cx, 23, 7, 5, '#ff5a24');
      pb.fillPoly([[cx - 6, 23], [cx + sway1, 24 - h1], [cx + 5, 23]], '#ff5a24');
      pb.fillPoly([[cx - 8, 24], [cx - 5 + sway2, 24 - h2], [cx - 1, 24]], '#ff5a24');
      pb.fillPoly([[cx + 1, 24], [cx + 5 - sway2, 24 - h3], [cx + 8, 24]], '#ff5a24');

      // Layer 2: Bright amber-gold mid flames (#ff9f2e)
      pb.ellipse(cx, 24, 5.5, 4, '#ff9f2e');
      pb.fillPoly([[cx - 4, 24], [cx + sway1, 26 - h1], [cx + 4, 24]], '#ff9f2e');
      pb.fillPoly([[cx - 6, 25], [cx - 4 + sway2, 26 - h2], [cx - 1, 25]], '#ff9f2e');
      pb.fillPoly([[cx + 1, 25], [cx + 4 - sway2, 26 - h3], [cx + 6, 25]], '#ff9f2e');

      // Layer 3: Luminous lemon-yellow inner flames (#ffe859)
      pb.ellipse(cx, 25, 3.8, 3, '#ffe859');
      pb.fillPoly([[cx - 2, 25], [cx + Math.round(sway1 * 0.5), 29 - h1], [cx + 2, 25]], '#ffe859');

      // Layer 4: White-hot hearth core (#ffffff)
      pb.ellipse(cx, 26, 2, 1.8, '#ffffff');
      pb.set(cx + (f % 2 === 0 ? 0 : 1), 24, '#ffffff');

      // Detached rising 1px dancing flame spark pixels!
      pb.set(cx + sway1 + 1, 22 - h1, '#ffe859');
      pb.set(cx - 4 + (f % 3), 21 - h2, '#ff9f2e');
      if (f % 2 === 1) pb.set(cx + 4 - (f % 2), 20 - h3, '#ffe859');

      drawFrontStones(pb, true);
      pb.outline('#381d18');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      frames.push(c);
    }

    return {
      canvas: frames[0],
      frames,
      fps: 9,
      desync: true,
      anchorX: cx,
      anchorY: groundY,
      smokePoints: [{ x: 21, y: 12, color: '#e6edf5' }],
      emberPoints: [{ x: 21, y: 18 }]
    };
  }

  return {
    buildCafeUmbrellaTable,
    buildCafeStool,
    buildAppleCart,
    buildHayBale,
    buildCiderBarrel,
    buildPicketFenceH,
    buildPicketFenceV,
    buildBenchClassic,
    buildStreetLamp,
    buildGroundLantern,
    buildSignpost,
    buildFlowerPatch,
    buildBushHedge,
    buildMushroomTable,
    buildWellStone,
    buildTownGazebo,
    buildRoundCushion,
    buildWoodPierH,
    buildWoodPierV,
    buildWoodRowboat,
    buildStoneStepsH,
    buildStonePillarLow,
    buildCampfire
  };
})();
