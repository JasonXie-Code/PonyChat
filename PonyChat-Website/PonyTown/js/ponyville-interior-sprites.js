// =============================================================================
// PONYVILLE INTERIOR SPRITE LIBRARY — Strict 1:1 Logical Pixel Art (ZERO Mixels)
// Handcrafted Mane 6 S1-S3 Canon Home Furniture, Architecture, Rugs & Pets!
// Scale reference: Standing Pony = 39x46 logical px (seated ~36px, shadow ~28x10)
// Exports: window.PonyvilleInteriorSprites = { createInteriorSprites, get, KEYS }
// =============================================================================
const PonyvilleInteriorSprites = (function () {
  'use strict';

  const {
    makeCanvas, hash2, PixelBuf, drawShadow, drawSparkle,
    buildFlamePatch, buildSparklePatch
  } = PonyvilleSpriteTools;

  // ---------------------------------------------------------------------------
  // SHARED 1:1 PIXEL-ART PRIMITIVES & SHADING HELPERS
  // ---------------------------------------------------------------------------

  // Crisp 3-step beveled rectangle (upper-left lit highlight, midtone, lower-right shade)
  function bevelRect(pb, x, y, w, h, hi, mid, sh) {
    if (w <= 0 || h <= 0) return;
    pb.rect(x, y, w, h, mid);
    if (w >= 2 && h >= 2) {
      pb.rect(x, y, w, 1, hi);
      pb.rect(x, y, 1, h, hi);
      pb.rect(x + w - 1, y + 1, 1, h - 1, sh);
      pb.rect(x + 1, y + h - 1, w - 1, 1, sh);
    }
  }

  // Coherent wood-plank fill (horizontal or vertical seams, zero noisy TV static)
  function fillWood(pb, x, y, w, h, pal, vertical) {
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        const seam = vertical ? ((px - x) % 5 === 0) : ((py - y) % 4 === 0);
        const grain = ((px * 3 + py * 7) % 13 === 0);
        let col = pal.mid;
        if (seam && px > x && py > y) col = pal.seam || pal.sh;
        else if (py === y || (!vertical && (py - y) % 4 === 1 && px < x + w - 2)) col = pal.hi;
        else if (px >= x + w - 2 || py >= y + h - 1) col = pal.sh;
        else if (grain) col = pal.grain || pal.sh;
        pb.set(px, py, col);
      }
    }
  }

  // Soft 3-step rounded cushion / pillow
  function drawPillow(pb, x, y, w, h, hi, mid, sh, innerEdge) {
    const cx = x + (w - 1) * 0.5;
    const cy = y + (h - 1) * 0.5;
    const rx = Math.max(2, w * 0.52);
    const ry = Math.max(1.5, h * 0.52);
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        const dx = (px - cx) / rx;
        const dy = (py - cy) / ry;
        const d2 = dx * dx + dy * dy;
        if (d2 > 1.08) continue;
        let col = mid;
        if (dy < -0.25 && dx < 0.35) col = hi;
        else if (dy > 0.35 || dx > 0.45) col = sh;
        if (innerEdge && d2 > 0.86) col = innerEdge;
        pb.set(px, py, col);
      }
    }
  }

  // Crisp 1:1 row of colorful leather-bound books inside a shelf cavity
  const BOOK_COLS = [
    ['#c94060', '#a32c48', '#ffe07d'], // ruby + gold band
    ['#4f74c9', '#35549e', '#dceeff'], // sapphire
    ['#4ca66b', '#337d4c', '#ffe48a'], // emerald
    ['#985ec9', '#733fa3', '#f5d4ff'], // twilight purple
    ['#d9873b', '#ad6221', '#fff0b3'], // amber leather
    ['#3da3b5', '#277a8a', '#d9fbff'], // teal
    ['#c95792', '#9c386c', '#ffd9ec'], // rose
    ['#876449', '#61432d', '#e6c38c']  // antique brown
  ];

  function drawBookRow(pb, x0, yBottom, spanW, maxH, seed, leanEnd) {
    let x = x0;
    let idx = 0;
    const endX = x0 + spanW;
    while (x < endX - 2) {
      const h1 = hash2(x, yBottom, seed + idx * 13);
      const bw = h1 > 0.65 ? 4 : 3;
      if (x + bw > endX) break;
      // Optional small gap
      if (h1 < 0.08 && x > x0 + 4) { x += 2; idx++; continue; }
      const bh = Math.max(6, maxH - Math.floor(hash2(x + 3, yBottom, seed + 7) * 3.2));
      const pal = BOOK_COLS[Math.floor(hash2(x, idx, seed + 29) * BOOK_COLS.length) % BOOK_COLS.length];
      const topY = yBottom - bh + 1;
      for (let py = topY; py <= yBottom; py++) {
        for (let px = x; px < x + bw; px++) {
          let c = px === x + bw - 1 ? pal[1] : pal[0];
          if (py === topY + 2 || py === yBottom - 2) c = pal[2];
          if (py === topY) c = '#f5ecd7'; // crisp page-top glimpse
          pb.set(px, py, c);
        }
      }
      x += bw;
      idx++;
    }
    // Optional cute leaning book on the right edge if space remains
    if (leanEnd && x + 4 <= endX) {
      const pal = BOOK_COLS[(seed + 2) % BOOK_COLS.length];
      for (let i = 0; i < maxH - 2; i++) {
        const lx = x + Math.floor(i * 0.32);
        const ly = yBottom - i;
        if (lx + 1 < endX) {
          pb.set(lx, ly, pal[0]);
          pb.set(lx + 1, ly, pal[1]);
        }
      }
    }
  }

  // Adorable 6x7 Pony Town cupcake (cx = center, by = wrapper bottom)
  function drawCupcake(pb, cx, by, fHi, fMid, fSh, wrapCol, cherryCol) {
    // Fluted paper wrapper
    pb.rect(cx - 2, by - 2, 5, 3, wrapCol || '#e8b974');
    pb.set(cx - 2, by, '#c9934c');
    pb.set(cx + 2, by, '#c9934c');
    pb.set(cx, by - 1, '#fff0d1');
    // Swirled frosting mound
    pb.rect(cx - 3, by - 4, 7, 2, fMid);
    pb.rect(cx - 2, by - 5, 5, 1, fHi);
    pb.rect(cx - 1, by - 6, 3, 1, fHi);
    pb.set(cx + 2, by - 3, fSh);
    pb.set(cx + 3, by - 4, fSh);
    // Cherry or candy pearl on top
    if (cherryCol) pb.set(cx, by - 7, cherryCol);
  }

  // Crisp pixel 6-pointed Twilight Star emblem
  function drawSixPointStar(pb, cx, cy, rx, ry, outerCol, innerCol, coreCol) {
    // Vertical & diagonal diamond rays
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        const manh1 = Math.abs(dx) * 1.45 + Math.abs(dy);
        const manh2 = Math.abs(dx) * 0.85 + Math.abs(dy * 1.45);
        const d = Math.min(manh1, manh2);
        if (d <= 0.96) {
          pb.set(x, y, d < 0.36 ? coreCol : (d < 0.68 ? innerCol : outerCol));
        }
      }
    }
  }

  // Fluffy 3-step shaded cloud cluster (for Cloudominium furniture!)
  function drawCloudShape(pb, puffs, outlineCol) {
    let minX = pb.w, minY = pb.h, maxX = 0, maxY = 0;
    for (const p of puffs) {
      if (p.x - p.rx - 1 < minX) minX = Math.floor(p.x - p.rx - 1);
      if (p.y - p.ry - 1 < minY) minY = Math.floor(p.y - p.ry - 1);
      if (p.x + p.rx + 1 > maxX) maxX = Math.ceil(p.x + p.rx + 1);
      if (p.y + p.ry + 1 > maxY) maxY = Math.ceil(p.y + p.ry + 1);
    }
    minX = Math.max(1, minX); minY = Math.max(1, minY);
    maxX = Math.min(pb.w - 2, maxX); maxY = Math.min(pb.h - 2, maxY);
    const spanY = Math.max(1, maxY - minY);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        let best = null, bestD2 = 2;
        for (const p of puffs) {
          const dx = (x - p.x) / p.rx;
          const dy = (y - p.y) / p.ry;
          const d2 = dx * dx + dy * dy;
          if (d2 <= 1.0 && d2 < bestD2) { bestD2 = d2; best = p; }
        }
        if (!best) continue;
        const ny = (y - best.y) / best.ry;
        const nx = (x - best.x) / best.rx;
        const relY = (y - minY) / spanY;
        const light = (-ny * 0.65 - nx * 0.25) + (0.45 - relY) * 0.55;
        let col = '#ffffff';
        if (light < -0.35) col = '#9bc6eb';
        else if (light < -0.05) col = '#c5e2fa';
        else if (light < 0.28) col = '#e8f5ff';
        pb.set(x, y, col);
      }
    }
    if (outlineCol) pb.outline(outlineCol);
  }

  // Helper to create an animated blinking-eye patch over a sprite
  function buildBlinkPatch(opts) {
    const { x, y, w, h, openFn, blinkFn, fps, holdFrames } = opts;
    const hold = holdFrames || 12;
    const frames = [];
    for (let f = 0; f < hold + 2; f++) {
      const pb = new PixelBuf(w, h);
      if (f === hold || f === hold + 1) blinkFn(pb, f === hold ? 0 : 1);
      else if (openFn) openFn(pb, f);
      frames.push(pb.toCanvas());
    }
    return { x, y, frames, fps: fps || 5, desync: true };
  }

  // ===========================================================================
  // SECTION A: SHARED ARCHITECTURAL & COZY ESSENTIALS (14 SPRITES)
  // ===========================================================================

  // A1. door_mat_exit (38x16, decal)
  function buildDoorMatExit() {
    const w = 38, h = 16;
    const { c, ctx } = makeCanvas(w, h);
    const pb = new PixelBuf(w, h);
    // Warm woven coir mat with rounded corners & stitched border
    pb.rect(3, 2, 32, 12, '#b8834d');
    pb.rect(2, 3, 34, 10, '#b8834d');
    // Subtle woven texture stripes
    for (let y = 3; y <= 12; y++) {
      for (let x = 3; x <= 34; x++) {
        const wv = ((x + y * 2) % 4 === 0);
        let col = wv ? '#c9945d' : '#b57e48';
        if (y === 3) col = '#d9a773';
        if (y === 12) col = '#8c5d30';
        pb.set(x, y, col);
      }
    }
    // Inner cream/crimson braided decorative border
    pb.rect(5, 4, 28, 1, '#f2d9b1');
    pb.rect(5, 11, 28, 1, '#7a4826');
    pb.rect(5, 4, 1, 8, '#f2d9b1');
    pb.rect(32, 4, 1, 8, '#7a4826');
    // Subtle woven downward exit chevron cue in center
    pb.rect(17, 6, 4, 1, '#6b3a1e');
    pb.rect(16, 7, 6, 1, '#f7e5c3');
    pb.rect(17, 8, 4, 1, '#f7e5c3');
    pb.rect(18, 9, 2, 1, '#f7e5c3');
    pb.set(18, 10, '#6b3a1e'); pb.set(19, 10, '#6b3a1e');
    // Tiny woven side diamonds
    pb.set(9, 7, '#d95757'); pb.set(9, 8, '#f5d9a6');
    pb.set(28, 7, '#d95757'); pb.set(28, 8, '#f5d9a6');
    // Outer soft fringe nibs
    for (let y = 4; y <= 11; y += 2) {
      pb.set(1, y, '#c9945d');
      pb.set(36, y, '#9c6a38');
    }
    pb.outline('#4a2d18');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: 19, anchorY: 8,
      colW: 0, colH: 0, decal: true, label: 'Welcome Exit Mat'
    };
  }

  // Shared staircase builder (44x66, decal)
  function buildStaircaseStyled(pal, style, label) {
    const w = 44, h = 66;
    const { c, ctx } = makeCanvas(w, h);
    const pb = new PixelBuf(w, h);
    const steps = 8;
    const stepH = 7;
    const topY = 6;

    // Top landing bar
    bevelRect(pb, 6, 2, 32, 6, pal.treadHi, pal.treadMid, pal.riser);

    // Ascending steps (bottom is wider slightly? No, straight architectural clarity!)
    for (let i = 0; i < steps; i++) {
      const sy = topY + i * stepH;
      // Step tread (top surface, 4px)
      pb.rect(7, sy, 30, 4, pal.treadMid);
      pb.rect(7, sy, 30, 1, pal.treadHi);
      // Subtle grain / cloud tuft on tread
      if (style === 'cloud') {
        for (let px = 9; px <= 34; px += 5) {
          pb.ellipse(px, sy + 2, 3, 2, '#ffffff');
          pb.set(px, sy + 3, '#c9e6fc');
        }
      } else {
        for (let px = 10; px <= 33; px += 7) pb.set(px, sy + 2, pal.treadGrain);
      }
      // Step riser (vertical lip, 3px)
      pb.rect(7, sy + 4, 30, 3, pal.riser);
      pb.rect(7, sy + 6, 30, 1, pal.riserDark);

      // Plush center carpet runner if configured
      if (pal.runnerMid) {
        pb.rect(14, sy, 16, 4, pal.runnerMid);
        pb.rect(14, sy, 16, 1, pal.runnerHi);
        pb.rect(14, sy + 4, 16, 3, pal.runnerSh);
        // Gold / pastel trim rails along runner
        pb.rect(15, sy, 1, 7, pal.trim);
        pb.rect(28, sy, 1, 7, pal.trim);
        // Brass stair rod at step crease!
        pb.rect(14, sy + 3, 16, 1, pal.rod || pal.trim);
      }
    }

    // Left & right carved side stringers + handrails + balusters
    for (const side of [0, 1]) {
      const sx = side === 0 ? 3 : 37;
      // Outer stringer rail
      pb.rect(sx, 4, 4, 58, pal.railMid);
      pb.rect(sx, 4, 1, 58, pal.railHi);
      pb.rect(sx + 3, 4, 1, 58, pal.railSh);
      // Baluster accents every step
      for (let by = 9; by <= 54; by += 7) {
        pb.rect(sx + 1, by, 2, 2, pal.baluster);
        pb.set(sx + 1, by, pal.balusterHi);
      }
      // Top & bottom ornate newel posts
      for (const py of [2, 57]) {
        const nx = side === 0 ? 2 : 36;
        bevelRect(pb, nx, py, 6, 6, pal.postHi, pal.postMid, pal.postSh);
        pb.rect(nx + 1, py - 1, 4, 2, pal.finial);
        pb.set(nx + 2, py - 1, '#ffffff');
      }
    }

    // Subtle upward golden arrow motif at very bottom step for clarity
    if (style === 'cloud') {
      pb.ellipse(5, 62, 4, 2.5, '#e8f5ff');
      pb.ellipse(38, 62, 4, 2.5, '#e8f5ff');
    }

    pb.outline(pal.outline);
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: 22, anchorY: 63,
      colW: 0, colH: 0, decal: true, label
    };
  }

  // A2. stairs_wood_up (44x66)
  function buildStairsWoodUp() {
    return buildStaircaseStyled({
      treadHi: '#e0b179', treadMid: '#c48f56', treadGrain: '#a6723d',
      riser: '#8c5a30', riserDark: '#6b401e',
      runnerMid: '#8a529e', runnerHi: '#a66bbd', runnerSh: '#633575',
      trim: '#f2cb57', rod: '#ffd966',
      railHi: '#c78f56', railMid: '#966134', railSh: '#693f1d',
      baluster: '#7a4a24', balusterHi: '#cfa06b',
      postHi: '#d9a468', postMid: '#a36b3b', postSh: '#6b401e',
      finial: '#ffd859', outline: '#3d2415'
    }, 'wood', 'Oak Wooden Staircase');
  }

  // A3. stairs_pink_up (44x66)
  function buildStairsPinkUp() {
    return buildStaircaseStyled({
      treadHi: '#fff5fa', treadMid: '#ffd9eb', treadGrain: '#f2b8d4',
      riser: '#e69cc0', riserDark: '#c7759e',
      runnerMid: '#7ce0d6', runnerHi: '#b5f7f0', runnerSh: '#4db8ae',
      trim: '#ff70b8', rod: '#fff0f7',
      railHi: '#ffa6d2', railMid: '#f073b0', railSh: '#c44d87',
      baluster: '#fff2f8', balusterHi: '#ffffff',
      postHi: '#ffb3d9', postMid: '#f279b4', postSh: '#bd4a84',
      finial: '#ffe36e', outline: '#4d253d'
    }, 'pink', 'Sugarcube Bakery Staircase');
  }

  // A4. stairs_violet_up (44x66)
  function buildStairsVioletUp() {
    return buildStaircaseStyled({
      treadHi: '#f5ebff', treadMid: '#dec9f5', treadGrain: '#c4a6e3',
      riser: '#9e7cc4', riserDark: '#78559e',
      runnerMid: '#b5317f', runnerHi: '#de52a4', runnerSh: '#7d1c56',
      trim: '#ffd859', rod: '#fff099',
      railHi: '#fff0a6', railMid: '#e6b83e', railSh: '#a87d1c',
      baluster: '#824da6', balusterHi: '#b882db',
      postHi: '#ffe885', postMid: '#d9a632', postSh: '#946b14',
      finial: '#75e6ff', outline: '#3b1c4a'
    }, 'violet', 'Boutique Velvet Staircase');
  }

  // A5. stairs_cloud_up (44x66)
  function buildStairsCloudUp() {
    return buildStaircaseStyled({
      treadHi: '#ffffff', treadMid: '#e6f4ff', treadGrain: '#c2e2fc',
      riser: '#a6d2f5', riserDark: '#7bb0de',
      runnerMid: '#59baff', runnerHi: '#96d7ff', runnerSh: '#3a8fd6',
      trim: '#ffd954', rod: '#fff29e',
      railHi: '#fff3a6', railMid: '#e6be45', railSh: '#a68221',
      baluster: '#e8f5ff', balusterHi: '#ffffff',
      postHi: '#fff099', postMid: '#deb238', postSh: '#9c781a',
      finial: '#ffffff', outline: '#2c4669'
    }, 'cloud', 'Cloudominium Staircase');
  }

  // A6. lamp_floor_warm (20x48, glowPoints)
  function buildLampFloorWarm() {
    const w = 20, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 10, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 7, 2.5, 0.24);
    const pb = new PixelBuf(w, h);

    // Stepped turned brass base
    pb.ellipse(cx, 43, 6, 2.2, '#9c7424');
    pb.ellipse(cx, 42, 5, 1.8, '#d9ab3f');
    pb.rect(cx - 2, 39, 4, 3, '#b88b2c');
    pb.rect(cx - 1, 39, 1, 3, '#ffe47a');

    // Slender turned brass stand pole with decorative rings
    pb.rect(cx - 1, 18, 2, 22, '#b88b2c');
    pb.rect(cx - 1, 18, 1, 22, '#f2cc5c');
    pb.rect(cx - 2, 28, 4, 2, '#d9ab3f');
    pb.set(cx - 1, 28, '#fff2a6');
    pb.rect(cx - 2, 19, 4, 2, '#9c7424');

    // Warm pleated amber-cream lampshade (trapezoid y: 6..18)
    for (let y = 6; y <= 18; y++) {
      const f = (y - 6) / 12;
      const hw = Math.round(4 + f * 4.2);
      for (let x = cx - hw; x <= cx + hw; x++) {
        const pleat = ((x - cx) % 3 === 0);
        let col = y < 10 ? '#fff2ba' : (y < 15 ? '#ffd670' : '#f2b046');
        if (pleat) col = y < 12 ? '#ffe38c' : '#d9902e';
        if (x < cx - hw + 2) col = '#fff8d4';
        if (x > cx + hw - 2) col = '#cc8229';
        if (y === 18) col = '#9c581c'; // lower scalloped trim
        if (y === 6) col = '#d9a43b';  // top brass rim
        pb.set(x, y, col);
      }
    }
    // Warm glow spilling out underside of shade
    pb.rect(cx - 3, 19, 6, 1, '#fff3b8');
    // Brass pull-chain tassel
    pb.rect(cx + 3, 19, 1, 4, '#e6b83e');
    pb.set(cx + 3, 23, '#fff099');
    // Golden finial tip
    pb.rect(cx - 1, 3, 2, 3, '#e6b83e');
    pb.set(cx - 1, 3, '#fff8c4');

    pb.outline('#422a16');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 12, colH: 8,
      glowPoints: [{ x: cx, y: 14, r: 58, color: '255, 214, 130', strength: 1.0, flicker: true }],
      label: 'Warm Brass Floor Lamp'
    };
  }

  // A7. fireplace_hearth (60x62, animated fire + glowPoints)
  function buildFireplaceHearth() {
    const w = 60, h = 62;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 30, groundY = 58;
    drawShadow(ctx, cx, groundY + 1, 27, 4, 0.25);
    const pb = new PixelBuf(w, h);

    // Chimney breast above mantel (x: 13..46, y: 4..18)
    for (let y = 4; y <= 18; y++) {
      for (let x = 13; x <= 46; x++) {
        const row = Math.floor((y - 4) / 4);
        const mortar = ((y - 4) % 4 === 0) || ((x + (row & 1) * 4) % 8 === 0);
        const h1 = hash2(x >> 3, row, 17);
        let col = mortar ? '#7a736e' : (h1 > 0.65 ? '#b8afa4' : (h1 > 0.3 ? '#a1988e' : '#8c8379'));
        if (x < 16 && !mortar) col = '#c7beb2';
        if (x > 43 && !mortar) col = '#756d65';
        pb.set(x, y, col);
      }
    }

    // Main hearth stone surround (x: 7..52, y: 21..53)
    for (let y = 21; y <= 53; y++) {
      for (let x = 7; x <= 52; x++) {
        const row = Math.floor((y - 21) / 5);
        const mortar = ((y - 21) % 5 === 0) || ((x + (row & 1) * 5) % 10 === 0);
        const h1 = hash2(x >> 3, row, 41);
        let col = mortar ? '#6b635d' : (h1 > 0.62 ? '#b5aba0' : (h1 > 0.28 ? '#9c9288' : '#877d74'));
        if (x < 10 && !mortar) col = '#c4bab0';
        if (x > 49 && !mortar) col = '#736a62';
        pb.set(x, y, col);
      }
    }

    // Thick carved oak mantelpiece (x: 4..55, y: 17..22)
    bevelRect(pb, 4, 17, 52, 5, '#cf985f', '#9c6638', '#6b401e');
    pb.rect(6, 22, 48, 2, '#693f1d');
    // Decorative corbels under mantel
    pb.rect(8, 22, 5, 4, '#875329'); pb.rect(8, 22, 1, 4, '#b87d48');
    pb.rect(47, 22, 5, 4, '#875329'); pb.rect(51, 22, 1, 4, '#593317');

    // Cozy mantel trinkets: vintage brass clock + two tiny candlesticks + framed photo
    // Center mantle clock
    bevelRect(pb, 26, 9, 8, 8, '#cf985f', '#8c562b', '#593317');
    pb.ellipse(30, 13, 2.6, 2.6, '#fff6d6');
    pb.set(30, 13, '#3b2416'); pb.set(30, 12, '#3b2416'); pb.set(31, 13, '#3b2416');
    // Left brass candlestick
    pb.rect(12, 14, 4, 3, '#d9a632'); pb.rect(13, 11, 2, 3, '#fff5db'); pb.set(13, 10, '#ffd447');
    // Right small framed picture & potted ivy sprig
    bevelRect(pb, 42, 11, 6, 6, '#ffd859', '#c9972c', '#8c6416');
    pb.rect(43, 12, 4, 4, '#8ecae6'); pb.rect(43, 14, 4, 2, '#5ca857');

    // Stepped stone hearth slab at floor base (x: 3..56, y: 52..58)
    bevelRect(pb, 3, 52, 54, 6, '#cfc7bc', '#a69d92', '#736b62');
    for (let x = 12; x < 54; x += 12) pb.rect(x, 53, 1, 4, '#7d756c');

    // Deep arched soot-darkened firebox cavity (x: 17..42, y: 30..51)
    for (let y = 30; y <= 51; y++) {
      for (let x = 17; x <= 42; x++) {
        if (y < 36) {
          const dx = (x - cx) / 13, dy = (y - 36) / 6;
          if (dx * dx + dy * dy > 1.0) continue;
        }
        const isArch = y < 37 && Math.hypot((x - cx) / 13, (y - 36) / 6) > 0.80;
        if (isArch || x === 17 || x === 42) {
          pb.set(x, y, '#8f432b'); // warm brick arch ring
        } else {
          // Warm firebrick back wall glow gradient
          const d = Math.hypot((x - cx) / 14, (y - 47) / 14);
          pb.set(x, y, d < 0.55 ? '#59231a' : (d < 0.85 ? '#3d1b18' : '#261314'));
        }
      }
    }

    // Iron andirons + stacked burning oak logs + hot embers
    pb.rect(21, 47, 18, 4, '#6e3d20');
    pb.rect(22, 46, 16, 2, '#8c522c');
    pb.rect(23, 49, 14, 2, '#d93829'); // glowing red coals underneath
    pb.rect(25, 49, 10, 1, '#ff7b24');
    // Iron grate bars
    pb.rect(20, 46, 2, 6, '#383d47');
    pb.rect(38, 46, 2, 6, '#383d47');
    pb.rect(21, 50, 18, 1, '#4b525e');

    pb.outline('#38241d');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Animated roaring multi-tongue hearth flames using buildFlamePatch!
    const flameMain = buildFlamePatch({
      cx: 30, baseY: 48, rx: 4.6, ry: 6.4, frames: 6, fps: 9,
      outerCol: '#ff5c24', midCol: '#ffb838', coreCol: '#fff8c4', desync: true
    });
    const flameLeft = buildFlamePatch({
      cx: 24, baseY: 48, rx: 2.8, ry: 4.2, frames: 6, fps: 8, phase: 0.3,
      outerCol: '#ff6d24', midCol: '#ffd84d', coreCol: '#ffffff', desync: true
    });
    const flameRight = buildFlamePatch({
      cx: 36, baseY: 48, rx: 2.8, ry: 4.0, frames: 6, fps: 8, phase: 0.6,
      outerCol: '#ff6d24', midCol: '#ffd84d', coreCol: '#ffffff', desync: true
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 54, colH: 18,
      animPatches: [flameLeft, flameRight, flameMain],
      glowPoints: [{ x: cx, y: 44, r: 86, color: '255, 178, 92', strength: 1.15, flicker: true }],
      label: 'Cozy Stone Hearth Fireplace'
    };
  }

  // A8. potted_fern (24x34)
  function buildPottedFern() {
    const w = 24, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 12, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 7, 2.5, 0.22);
    const pb = new PixelBuf(w, h);

    // Glazed terracotta pot (y: 19..30)
    for (let y = 21; y <= 30; y++) {
      const f = (y - 21) / 9;
      const hw = Math.round(5.5 - f * 1.6);
      for (let x = cx - hw; x <= cx + hw; x++) {
        let col = x < cx - hw + 2 ? '#de8652' : (x > cx + hw - 2 ? '#9c4c26' : '#c2683a');
        pb.set(x, y, col);
      }
    }
    // Thick rolled pot rim + dark potting soil
    bevelRect(pb, 5, 18, 14, 3, '#eba06c', '#cc7141', '#944722');
    pb.rect(7, 18, 10, 1, '#543826');

    // Lush arching fern fronds (6 graceful sprays!)
    const fronds = [
      [12, 18, 5, 11, 2, 13],
      [12, 18, 19, 11, 22, 13],
      [12, 18, 6, 7, 4, 5],
      [12, 18, 18, 7, 20, 5],
      [12, 18, 10, 6, 9, 2],
      [12, 18, 14, 7, 16, 3]
    ];
    for (let i = 0; i < fronds.length; i++) {
      const [x0, y0, qx, qy, x1, y1] = fronds[i];
      pb.bezierBranch(x0, y0, qx, qy, x1, y1, 2.1, 1.0, (x, y, t, side) => {
        if (side > 0.35 || t > 0.72) return '#8ee05e';
        if (side > -0.2) return '#58b349';
        return '#367a38';
      });
    }
    // Central bright baby fern crown tufts
    pb.ellipse(cx, 15, 4, 3, '#58b349');
    pb.ellipse(cx - 1, 14, 2.5, 2, '#99eb68');
    pb.set(cx + 2, 16, '#367a38');

    pb.outline('#2a3b24');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 14, colH: 10, label: 'Potted Woodland Fern'
    };
  }

  // A9. rug_star_purple (116x64, decal) — Twilight Sparkle
  function buildRugStarPurple() {
    const w = 116, h = 64;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 58, cy = 32;
    const pb = new PixelBuf(w, h);

    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const dx = (x - cx) / 54;
        const dy = (y - cy) / 28;
        const d = Math.hypot(dx, dy);
        if (d > 1.0) continue;
        let col;
        if (d > 0.93) col = '#f0c654'; // rich golden braided outer border
        else if (d > 0.85) col = '#5c3082'; // deep plum ring
        else if (d > 0.80) col = '#ffd86b'; // inner gold piping
        else {
          // Subtle woven lavender-amethyst plush field
          const weave = ((x + y) % 4 === 0);
          col = d < 0.45 ? (weave ? '#8c52b8' : '#7f47ab') : (weave ? '#7841a3' : '#6c3896');
        }
        pb.set(x, y, col);
      }
    }
    // Gold fringe tassels along left/right curved edges
    for (let a = -0.65; a <= 0.65; a += 0.16) {
      for (const s of [-1, 1]) {
        const fx = Math.round(cx + s * Math.cos(a) * 55.5);
        const fy = Math.round(cy + Math.sin(a) * 28.5);
        pb.rect(fx - (s > 0 ? 0 : 1), fy, 2, 1, '#ffd86b');
      }
    }
    // Twilight's iconic central 6-pointed magenta star + 5 tiny white-gold sparkle stars!
    drawSixPointStar(pb, cx, cy, 17, 13, '#d93d96', '#ff6ec0', '#ffe3f5');
    const miniStars = [[cx - 24, cy - 8], [cx + 24, cy - 8], [cx - 24, cy + 8], [cx + 24, cy + 8], [cx, cy - 17], [cx, cy + 17]];
    for (const [sx, sy] of miniStars) drawSparkle(pb, sx, sy, '#ffe580', false);

    pb.outline('#3c1e54');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: cy, colW: 0, colH: 0, decal: true, label: 'Star-Embroidered Library Rug' };
  }

  // A10. rug_pastel_check (104x58, decal) — Pinkie Pie
  function buildRugPastelCheck() {
    const w = 104, h = 58;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 52, cy = 29;
    const pb = new PixelBuf(w, h);

    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const ang = Math.atan2((y - cy) / 25, (x - cx) / 48);
        const scallop = 1.0 + 0.045 * Math.sin(ang * 20);
        const d = Math.hypot((x - cx) / (48 * scallop), (y - cy) / (25 * scallop));
        if (d > 1.0) continue;
        let col;
        if (d > 0.89) col = '#fff7fb'; // creamy frosting scalloped lace
        else if (d > 0.83) col = '#ff78bd'; // bubblegum piping
        else {
          const chk = (Math.floor((x - 10) / 8) + Math.floor((y - 6) / 6)) % 2 === 0;
          col = chk ? '#ffbfd9' : '#c7f7eb';
          if ((x % 8 === 0) || (y % 6 === 0)) col = chk ? '#f2a5c6' : '#a8ebd9';
        }
        pb.set(x, y, col);
      }
    }
    // Cute pastel candy sprinkles around the frosting rim
    const spCols = ['#ff5ca8', '#52d1f7', '#ffe054', '#75e080'];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const sx = Math.round(cx + Math.cos(a) * 44.5);
      const sy = Math.round(cy + Math.sin(a) * 23);
      pb.rect(sx, sy, 2, 1, spCols[i % spCols.length]);
    }
    // Center cute 3-balloon cutie-mark emblem!
    pb.ellipse(cx - 5, cy + 1, 3.2, 3.8, '#5cd6ff'); pb.set(cx - 6, cy - 1, '#d4f7ff');
    pb.ellipse(cx + 5, cy + 1, 3.2, 3.8, '#5cd6ff'); pb.set(cx + 4, cy - 1, '#d4f7ff');
    pb.ellipse(cx, cy - 2, 3.4, 4.0, '#ffe354'); pb.set(cx - 1, cy - 4, '#fffbe0');

    pb.outline('#6e3654');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: cy, colW: 0, colH: 0, decal: true, label: 'Pastel Check Bakery Rug' };
  }

  // A11. rug_velvet_royal (120x66, decal) — Rarity
  function buildRugVelvetRoyal() {
    const w = 120, h = 66;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 60, cy = 33;
    const pb = new PixelBuf(w, h);

    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const d = Math.hypot((x - cx) / 56, (y - cy) / 29);
        if (d > 1.0) continue;
        let col;
        if (d > 0.92) col = '#f5ca4c'; // lush gold fringe border
        else if (d > 0.84) col = '#691b4c'; // deep burgundy-plum frame
        else if (d > 0.78) col = '#ffe073'; // ornate gold scroll ring
        else if (d > 0.42) {
          const sheen = ((x + y) % 5 === 0);
          col = sheen ? '#bd3383' : '#a82872'; // royal magenta velvet
        } else if (d > 0.36) col = '#ffd859';
        else {
          col = ((x - cx) + (y - cy)) % 4 === 0 ? '#8c2060' : '#781951'; // center medallion
        }
        pb.set(x, y, col);
      }
    }
    // Gold fringe all around oval
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const fx = Math.round(cx + Math.cos(a) * 57);
      const fy = Math.round(cy + Math.sin(a) * 30);
      pb.set(fx, fy, '#ffe378');
    }
    // Rarity's 3 sparkling blue diamonds in the center medallion!
    const gems = [[cx, cy - 4], [cx - 8, cy + 2], [cx + 8, cy + 2]];
    for (const [gx, gy] of gems) {
      pb.fillPoly([[gx, gy - 4], [gx + 3, gy], [gx, gy + 4], [gx - 3, gy]], '#59d2ff');
      pb.set(gx - 1, gy - 1, '#e0faff');
      pb.set(gx, gy - 2, '#ffffff');
    }
    // Gold filigree dots along outer border
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const gx = Math.round(cx + Math.cos(a) * 49);
      const gy = Math.round(cy + Math.sin(a) * 25);
      pb.rect(gx, gy, 2, 1, '#ffe580');
    }

    pb.outline('#3d1433');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: cy, colW: 0, colH: 0, decal: true, label: 'Royal Velvet Boutique Rug' };
  }

  // A12. rug_patchwork_apple (112x62, decal) — Applejack
  function buildRugPatchworkApple() {
    const w = 112, h = 62;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 56, cy = 31;
    const pb = new PixelBuf(w, h);
    const patches = ['#c94038', '#4d6fa6', '#e0a943', '#6b944d', '#d9783b', '#f2dec2'];

    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const d = Math.hypot((x - cx) / 53, (y - cy) / 28);
        if (d > 1.0) continue;
        let col;
        if (d > 0.90) {
          // Country braided wool border (alternating warm earth bands)
          const b = Math.floor((x + y) / 3) % 3;
          col = b === 0 ? '#a84232' : (b === 1 ? '#e8c484' : '#577341');
        } else if (d > 0.85) {
          col = '#6e4324';
        } else {
          // Stitched patchwork quilt squares!
          const px = Math.floor((x - 8) / 12);
          const py = Math.floor((y - 6) / 9);
          const isStitch = ((x - 8) % 12 === 0 || (y - 6) % 9 === 0);
          if (isStitch) {
            col = ((x + y) % 2 === 0) ? '#f7ead0' : '#7a4b29';
          } else {
            col = patches[(px * 3 + py * 5 + 12) % patches.length];
            // Gingham subtle crossweave
            if (((x % 3 === 0) || (y % 3 === 0)) && col === '#c94038') col = '#b0322b';
          }
        }
        pb.set(x, y, col);
      }
    }
    // Center cream oval medallion with stitched red apple emblem
    pb.ellipse(cx, cy, 13, 8, '#f5e6cc');
    pb.ellipse(cx, cy + 1, 5, 4, '#d92b3a');
    pb.ellipse(cx - 1, cy, 2.5, 2, '#f55663');
    pb.set(cx - 2, cy - 1, '#ffb8bf');
    pb.rect(cx, cy - 4, 1, 2, '#6e4020');
    pb.rect(cx + 1, cy - 4, 3, 2, '#5ca847');

    pb.outline('#472a18');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: cy, colW: 0, colH: 0, decal: true, label: 'Country Apple Patchwork Rug' };
  }

  // A13. rug_floral_meadow (108x60, decal) — Fluttershy
  function buildRugFloralMeadow() {
    const w = 108, h = 60;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 54, cy = 30;
    const pb = new PixelBuf(w, h);

    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const d = Math.hypot((x - cx) / 51, (y - cy) / 27);
        if (d > 1.0) continue;
        let col;
        if (d > 0.90) col = ((x + y) % 3 === 0) ? '#b8d99c' : '#8fba73'; // braided sage rim
        else if (d > 0.83) col = '#fff2b3'; // buttercup inner band
        else if (d > 0.45) col = ((x + y) % 4 === 0) ? '#b3d996' : '#a1cc82'; // soft meadow sage
        else if (d > 0.39) col = '#ffb8d6'; // rose petal inner ring
        else col = ((x + y) % 3 === 0) ? '#fff7cf' : '#fceba9'; // warm butter-cream center
        pb.set(x, y, col);
      }
    }
    // Embroidered white daisies & pink meadow blossoms circling the rug
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const fx = Math.round(cx + Math.cos(a) * 35);
      const fy = Math.round(cy + Math.sin(a) * 18);
      const petal = i % 2 === 0 ? '#ffffff' : '#ff9ec8';
      pb.set(fx - 1, fy, petal); pb.set(fx + 1, fy, petal);
      pb.set(fx, fy - 1, petal); pb.set(fx, fy + 1, petal);
      pb.set(fx, fy, '#ffd84d');
    }
    // Cute woven pink butterfly in center!
    pb.ellipse(cx - 4, cy - 1, 3, 2.5, '#ff8cc2');
    pb.ellipse(cx + 4, cy - 1, 3, 2.5, '#ff8cc2');
    pb.ellipse(cx - 3, cy + 2, 2, 1.8, '#ffb3d6');
    pb.ellipse(cx + 3, cy + 2, 2, 1.8, '#ffb3d6');
    pb.rect(cx, cy - 2, 1, 5, '#59d6d6');

    pb.outline('#3d5434');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: cy, colW: 0, colH: 0, decal: true, label: 'Meadow Daisy Cottage Rug' };
  }

  // A14. rug_cloud_rainbow (116x62, decal) — Rainbow Dash
  function buildRugCloudRainbow() {
    const w = 116, h = 62;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 58, cy = 31;
    const pb = new PixelBuf(w, h);

    // Sculpted scalloped cloud-oval silhouette
    const puffs = [
      { x: cx, y: cy, rx: 46, ry: 22 },
      { x: cx - 34, y: cy - 6, rx: 20, ry: 13 },
      { x: cx + 34, y: cy - 6, rx: 20, ry: 13 },
      { x: cx - 30, y: cy + 8, rx: 22, ry: 14 },
      { x: cx + 30, y: cy + 8, rx: 22, ry: 14 },
      { x: cx, y: cy - 12, rx: 26, ry: 14 },
      { x: cx, y: cy + 12, rx: 28, ry: 14 }
    ];
    drawCloudShape(pb, puffs, null);

    // Vibrant 6-color inlaid rainbow ribbon sweeping smoothly across the cloud mat!
    const rCols = ['#ff4d5a', '#ff9638', '#ffe347', '#59d96b', '#47b8ff', '#a866ff'];
    for (let x = 16; x <= w - 17; x++) {
      const wave = Math.round(Math.sin((x - cx) * 0.065) * 3);
      for (let bi = 0; bi < 6; bi++) {
        const y0 = cy - 9 + bi * 3 + wave;
        for (let dy = 0; dy < 3; dy++) {
          if (pb.get(x, y0 + dy) !== null) pb.set(x, y0 + dy, rCols[bi]);
        }
      }
    }
    // Crisp golden lightning-bolt inlay in dead center
    pb.fillPoly([[cx + 2, cy - 8], [cx - 5, cy + 1], [cx, cy + 1], [cx - 2, cy + 8], [cx + 5, cy - 1], [cx, cy - 1]], '#ffe854');
    pb.set(cx + 1, cy - 5, '#ffffff');

    pb.outline('#355682');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: cy, colW: 0, colH: 0, decal: true, label: 'Rainbow Cloud Mat' };
  }

  // ===========================================================================
  // SECTION B: 1. GOLDEN OAK LIBRARY — TWILIGHT SPARKLE (10 SPRITES)
  // ===========================================================================

  // B1. lib_bookshelf_tall (58x68)
  function buildLibBookshelfTall() {
    const w = 58, h = 68;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 29, groundY = 64;
    drawShadow(ctx, cx, groundY + 1, 26, 4, 0.25);
    const pb = new PixelBuf(w, h);
    const oak = { hi: '#c78c52', mid: '#9c6335', sh: '#6e401d', seam: '#593215', grain: '#875329' };

    // Living oak arched crown top (organic Golden Oak carved wood arch!)
    pb.ellipse(cx, 12, 26, 9, '#9c6335');
    pb.ellipse(cx, 10, 24, 7, '#b87d46');
    pb.rect(3, 12, 52, 52, '#9c6335');
    fillWood(pb, 4, 12, 50, 51, oak, false);

    // Carved decorative leaf-arch molding & Twilight star crest at top
    pb.rect(5, 11, 48, 3, '#c78c52');
    pb.rect(6, 13, 46, 1, '#6e401d');
    pb.ellipse(cx, 7, 5, 3, '#d9a468');
    drawSparkle(pb, cx, 7, '#ffd859', false);

    // 4 deep recessed book cavities (y shelves: 15..25, 28..38, 41..51, 54..61)
    const shelves = [
      { y: 15, h: 10, seed: 11, lean: true },
      { y: 28, h: 10, seed: 23, lean: false },
      { y: 41, h: 10, seed: 37, lean: true },
      { y: 54, h: 7,  seed: 51, lean: false }
    ];
    for (let si = 0; si < shelves.length; si++) {
      const sh = shelves[si];
      // Recessed warm dark oak back panel
      pb.rect(8, sh.y, 42, sh.h, '#4a2b17');
      pb.rect(8, sh.y, 42, 2, '#381f10');
      // Shelf plank edge below
      bevelRect(pb, 7, sh.y + sh.h, 44, 3, '#cf975d', '#a36b3b', '#663a19');
      // Pack colorful books!
      if (si === 2) {
        // Middle shelf has books + rolled parchment scrolls + glowing potion vial
        drawBookRow(pb, 9, sh.y + sh.h - 1, 24, sh.h - 1, sh.seed, false);
        // Rolled scrolls tied with purple ribbon
        pb.rect(35, sh.y + 6, 8, 3, '#f2e4c4'); pb.rect(38, sh.y + 6, 2, 3, '#985ec9');
        pb.rect(36, sh.y + 4, 7, 2, '#fff5db'); pb.set(39, sh.y + 4, '#985ec9');
        // Tiny glowing cyan elixir bottle
        pb.rect(45, sh.y + 5, 4, 5, '#59d6ff'); pb.set(46, sh.y + 6, '#e0faff');
        pb.rect(46, sh.y + 3, 2, 2, '#c99359');
      } else {
        drawBookRow(pb, 9, sh.y + sh.h - 1, 40, sh.h - 1, sh.seed, sh.lean);
      }
    }

    // Thick carved oak side pilasters + rooted floor base feet
    bevelRect(pb, 4, 12, 4, 52, '#c99057', '#996234', '#633818');
    bevelRect(pb, 50, 12, 4, 52, '#b87d46', '#8a552b', '#593114');
    bevelRect(pb, 3, 61, 52, 3, '#b87d46', '#855128', '#542d13');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 52, colH: 16, label: 'Golden Oak Tall Bookshelf'
    };
  }

  // B2. lib_bookshelf_short (44x52, glowPoints)
  function buildLibBookshelfShort() {
    const w = 44, h = 52;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 48;
    drawShadow(ctx, cx, groundY + 1, 19, 3.5, 0.24);
    const pb = new PixelBuf(w, h);
    const oak = { hi: '#c78c52', mid: '#9c6335', sh: '#6e401d', seam: '#593215', grain: '#875329' };

    // Curved oak bookcase body (y: 16..48)
    fillWood(pb, 4, 16, 36, 32, oak, false);
    bevelRect(pb, 3, 14, 38, 4, '#d9a36a', '#a86e3e', '#6e401d');

    // 2 book shelves
    for (const [sy, sh, sd] of [[19, 11, 71], [33, 11, 89]]) {
      pb.rect(7, sy, 30, sh, '#472814');
      pb.rect(7, sy, 30, 2, '#361d0e');
      drawBookRow(pb, 8, sy + sh - 1, 28, sh - 1, sd, sy === 19);
      bevelRect(pb, 6, sy + sh, 32, 3, '#cf975d', '#9e6637', '#663a19');
    }
    bevelRect(pb, 4, 17, 3, 31, '#c99057', '#945d31', '#613718');
    bevelRect(pb, 37, 17, 3, 31, '#b57b45', '#875229', '#573014');

    // Top tabletop props: rolled parchment scrolls (left) + glowing crystal lantern (right)!
    // Rolled parchment stack
    pb.rect(7, 11, 12, 3, '#f0e0be'); pb.rect(7, 11, 12, 1, '#fff7e3');
    pb.rect(12, 11, 2, 3, '#c94060');
    pb.rect(9, 9, 10, 2, '#fff5db'); pb.set(13, 9, '#985ec9');
    // Glowing brass-and-crystal tabletop lantern (x: 26..36, y: 4..14)
    pb.rect(28, 12, 6, 2, '#b8882c');
    pb.rect(28, 6, 6, 6, '#ffe578');
    pb.rect(29, 7, 4, 4, '#fff8c7');
    pb.rect(30, 8, 2, 2, '#ffffff');
    pb.rect(27, 6, 1, 6, '#6e4d1c'); pb.rect(34, 6, 1, 6, '#6e4d1c');
    pb.rect(27, 5, 8, 1, '#b8882c');
    pb.rect(29, 3, 4, 2, '#d9ab3f');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 38, colH: 14,
      glowPoints: [{ x: 31, y: 9, r: 44, color: '255, 220, 138', strength: 0.95, flicker: true }],
      label: 'Oak Side Bookcase & Lantern'
    };
  }

  // B3. lib_globe_table (64x46) — Iconic central wooden study table with celestial globe!
  function buildLibGlobeTable() {
    const w = 64, h = 46;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 32, groundY = 42;
    drawShadow(ctx, cx, groundY + 1, 27, 5, 0.25);
    const pb = new PixelBuf(w, h);

    // Turned carved oak table legs + cross stretcher
    pb.rect(11, 28, 4, 14, '#7d4b26'); pb.rect(11, 28, 1, 14, '#a86e3e');
    pb.rect(49, 28, 4, 14, '#6b3e1d'); pb.rect(49, 28, 1, 14, '#966033');
    pb.rect(15, 36, 34, 3, '#6e401d');
    pb.rect(29, 29, 6, 11, '#7d4b26'); // center pedestal pillar
    pb.rect(25, 39, 14, 3, '#6b3e1d');

    // Thick oval oak tabletop (y: 17..30)
    pb.ellipse(cx, 25, 28, 9, '#6e401d');
    pb.ellipse(cx, 23, 28, 9, '#b57b45');
    pb.ellipse(cx, 22, 26, 7.5, '#cf965d');
    // Subtle inlaid lavender runner strip
    pb.ellipse(cx, 22, 17, 4.5, '#8c55b0');
    pb.ellipse(cx, 22, 15, 3.5, '#a16ac4');

    // Iconic Brass Celestial Globe / Astrolabe (left-center: x=22, y=13)
    pb.rect(19, 19, 6, 2, '#a67a21'); // brass pedestal foot
    pb.rect(21, 16, 2, 3, '#d9ab3f');
    // Brass meridian outer ring
    pb.ellipse(22, 11, 7.2, 7.2, '#e6b83e');
    pb.ellipse(22, 11, 5.8, 5.8, '#284a85'); // deep starry celestial blue sphere
    pb.ellipse(21, 10, 4.2, 4.2, '#3d6bb5');
    // Golden ecliptic band + constellations on globe!
    pb.line(17, 13, 27, 9, '#ffd859', 1);
    pb.set(20, 8, '#fff8c4'); pb.set(24, 13, '#fff8c4'); pb.set(19, 12, '#a8e6ff');
    pb.set(20, 9, '#73b3ff'); // specular sheen
    // Brass polar finial
    pb.set(22, 3, '#ffe478');

    // Open Illuminated Spellbook (right-center: x=34..49, y=16..24)
    pb.rect(34, 18, 15, 7, '#6b3382'); // purple cover rim
    pb.rect(35, 17, 6, 7, '#fff7e0');  // left parchment page
    pb.rect(42, 17, 6, 7, '#f2e3c2');  // right parchment page
    pb.rect(41, 18, 1, 6, '#9c8663');  // spine crease
    // Tiny arcane text lines & golden diagram
    pb.rect(36, 19, 4, 1, '#785a46'); pb.rect(36, 21, 4, 1, '#785a46');
    pb.rect(43, 19, 4, 1, '#985ec9'); pb.rect(43, 21, 3, 1, '#785a46');
    // Inkwell + snowy white feather quill!
    pb.rect(51, 20, 3, 3, '#2d2940'); pb.set(52, 19, '#625c85');
    pb.line(52, 19, 56, 12, '#ffffff', 1);
    pb.set(55, 13, '#dceeff'); pb.set(56, 11, '#ffffff');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 56, colH: 22, label: 'Celestial Globe Study Table'
    };
  }

  // B4. lib_podium (30x42, animated sparkle + glowPoints)
  function buildLibPodium() {
    const w = 30, h = 42;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 15, groundY = 38;
    drawShadow(ctx, cx, groundY + 1, 11, 3.5, 0.24);
    const pb = new PixelBuf(w, h);

    // Living-oak flared root pedestal base (canon Golden Oak Library!)
    pb.ellipse(cx, 36, 10, 3.2, '#633818');
    pb.ellipse(cx, 35, 9, 2.8, '#945d31');
    pb.bezierBranch(13, 30, 10, 34, 5, 37, 2.2, 1.3, (x, y, t, side) => side > 0 ? '#c78c52' : '#633818');
    pb.bezierBranch(17, 30, 20, 34, 25, 37, 2.2, 1.3, (x, y, t, side) => side > 0 ? '#c78c52' : '#633818');
    // Fluted carved central wooden pedestal
    bevelRect(pb, 11, 19, 8, 16, '#c78c52', '#945d31', '#633818');
    pb.rect(14, 21, 2, 11, '#734420'); // recessed flute
    // Decorative star inlay on podium front
    pb.set(15, 25, '#ffd859');

    // Angled oak lectern desk top (x: 4..25, y: 12..21)
    pb.fillPoly([[5, 13], [25, 13], [27, 20], [3, 20]], '#a36a3a');
    pb.rect(5, 13, 20, 2, '#d49c61');
    pb.rect(3, 19, 24, 2, '#6e401d'); // lip holding the book

    // Glowing Open Element-of-Harmony Ancient Tome!
    pb.rect(6, 11, 18, 8, '#7a359e'); // royal purple gilded cover
    pb.rect(7, 10, 7, 7, '#fff9e6');  // left page
    pb.rect(16, 10, 7, 7, '#f7eccb'); // right page
    pb.rect(14, 11, 2, 6, '#bda573'); // spine
    // Golden Element star illumination on open pages
    pb.rect(9, 12, 3, 3, '#ff6ec0'); pb.set(10, 13, '#fff8c4');
    pb.rect(18, 12, 3, 1, '#985ec9'); pb.rect(18, 14, 4, 1, '#d9a43b');
    // Ribbon bookmark dangling over podium edge
    pb.rect(14, 18, 2, 5, '#d93d80');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const sparkle = buildSparklePatch({
      points: [
        { x: 10, y: 8, col: '#ff8cd4', big: false, offset: 0 },
        { x: 20, y: 7, col: '#ffe875', big: true,  offset: 4 },
        { x: 15, y: 5, col: '#c78cff', big: false, offset: 8 }
      ],
      frames: 12, fps: 5, desync: true
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 22, colH: 14,
      animPatches: [sparkle],
      glowPoints: [{ x: cx, y: 13, r: 38, color: '235, 170, 255', strength: 0.75, flicker: false }],
      label: 'Element of Harmony Reading Podium'
    };
  }

  // B5. lib_telescope (32x48)
  function buildLibTelescope() {
    const w = 32, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 16, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 11, 3.5, 0.23);
    const pb = new PixelBuf(w, h);

    // 3 sturdy polished oak tripod legs with brass feet
    pb.line(16, 22, 7, 43, '#7d4a26', 2);
    pb.line(16, 22, 16, 44, '#5e351a', 2);
    pb.line(16, 22, 25, 43, '#8f5930', 2);
    // Brass tripod collar & leg tips
    pb.rect(14, 21, 4, 4, '#d9a834');
    pb.rect(6, 42, 2, 2, '#e6b83e');
    pb.rect(15, 43, 2, 2, '#d9a834');
    pb.rect(24, 42, 2, 2, '#e6b83e');
    // Equatorial brass mount fork
    pb.rect(15, 17, 2, 5, '#ffd454');

    // Classic long gleaming brass refractor tube tilted toward upper-right!
    pb.bezierBranch(5, 22, 15, 15, 26, 7, 1.8, 3.5, (x, y, t, side) => {
      // Brass reinforcement bands along tube
      if (Math.abs(t - 0.25) < 0.05 || Math.abs(t - 0.68) < 0.05) return '#8f6518';
      if (t > 0.88) return side > 0 ? '#a8e8ff' : '#4a9cd6'; // sky-blue objective glass lens!
      if (side > 0.35) return '#fff099';
      if (side > -0.15) return '#e6b83e';
      return '#a6791e';
    });
    // Eyepiece barrel on lower-left + small finder scope on top
    pb.line(3, 23, 6, 21, '#6e4c14', 2);
    pb.line(13, 12, 20, 7, '#d9ab3f', 1);
    pb.set(26, 6, '#ffffff'); // bright lens glint

    pb.outline('#3b2414');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 20, colH: 12, label: 'Brass Astronomical Telescope'
    };
  }

  // B6. lib_twilight_bed (62x48, seats)
  function buildLibTwilightBed() {
    const w = 62, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 31, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 28, 4.5, 0.24);
    const pb = new PixelBuf(w, h);

    // Back oak headboard + back corner posts (y: 4..26)
    bevelRect(pb, 6, 10, 50, 14, '#c78c52', '#945d31', '#633818');
    // Carved Twilight star crest in headboard center
    pb.ellipse(cx, 13, 7, 4, '#b57b45');
    drawSparkle(pb, cx, 13, '#ffd859', false);
    // 4 carved four-poster pillars (back left/right)
    bevelRect(pb, 4, 4, 4, 39, '#cf965d', '#9c6335', '#633818');
    bevelRect(pb, 54, 4, 4, 39, '#cf965d', '#9c6335', '#633818');
    pb.ellipse(6, 4, 2.2, 2.2, '#ffd859');
    pb.ellipse(56, 4, 2.2, 2.2, '#ffd859');

    // Crisp cream mattress base
    bevelRect(pb, 8, 22, 46, 18, '#ffffff', '#efe6f7', '#cbbde0');
    // Plush violet-magenta pillows against headboard
    drawPillow(pb, 11, 17, 19, 9, '#f2c9ff', '#c98be8', '#9957bd', '#7a3d9c');
    drawPillow(pb, 32, 17, 19, 9, '#f2c9ff', '#c98be8', '#9957bd', '#7a3d9c');

    // Lavender star-embroidered folded quilt (y: 25..40)
    bevelRect(pb, 8, 25, 46, 15, '#b87be0', '#8c4eb8', '#612d8a');
    // Cream folded sheet cuff along top of blanket
    pb.rect(8, 25, 46, 3, '#fff7ff');
    pb.rect(8, 27, 46, 1, '#d9c4eb');
    // Embroidered magenta & gold stars across quilt!
    drawSixPointStar(pb, cx, 33, 6, 4.5, '#d93d96', '#ff70c0', '#ffe3f5');
    drawSparkle(pb, 18, 32, '#ffe57a', false);
    drawSparkle(pb, 44, 32, '#ffe57a', false);
    pb.set(22, 36, '#ffd859'); pb.set(40, 36, '#ffd859');

    // Front oak footboard & lower rail
    bevelRect(pb, 6, 37, 50, 5, '#c78c52', '#945d31', '#633818');
    // Front low footboard posts
    bevelRect(pb, 4, 30, 4, 14, '#d49c61', '#a36b3b', '#693e1d');
    bevelRect(pb, 54, 30, 4, 14, '#d49c61', '#a36b3b', '#693e1d');
    pb.rect(5, 29, 2, 2, '#ffd859'); pb.rect(55, 29, 2, 2, '#ffd859');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 54, colH: 28,
      seats: [{ dx: 0, dy: -10, lift: 7 }],
      label: "Twilight's Four-Poster Star Bed"
    };
  }

  // B7. lib_spike_basket (34x26, seats)
  function buildLibSpikeBasket() {
    const w = 34, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 17, groundY = 22;
    drawShadow(ctx, cx, groundY + 1, 14, 3.5, 0.23);
    const pb = new PixelBuf(w, h);

    // Woven oval wicker basket rim & body (back wall + interior + front lip)
    pb.ellipse(cx, 15, 14, 8, '#8f5a2b');
    pb.ellipse(cx, 13, 14, 7.5, '#c98e4d');
    // Wicker cross-weave texture on outer wall
    for (let y = 13; y <= 21; y++) {
      for (let x = 4; x <= 30; x++) {
        if (Math.hypot((x - cx) / 14, (y - 15) / 8) > 1.0) continue;
        if (y > 14 && Math.hypot((x - cx) / 11.5, (y - 12) / 5.5) > 0.9) {
          const wv = ((x >> 1) + (y >> 1)) % 2 === 0;
          pb.set(x, y, wv ? '#b57b3c' : '#8c5827');
        }
      }
    }
    // Cozy Spike lime-green fleece blanket nestled inside!
    pb.ellipse(cx, 12, 11, 5.2, '#4ba852');
    pb.ellipse(cx, 11, 10, 4.2, '#73d46e');
    // Cute small purple pillow on left inside basket
    drawPillow(pb, 8, 8, 8, 5, '#d499ff', '#9c5ed4', '#7039a3');
    // Sparkling crimson ruby & emerald snack gems tucked in the blanket!
    pb.fillPoly([[21, 9], [24, 11], [21, 14], [18, 11]], '#e62e53');
    pb.set(20, 10, '#ff9eb2'); pb.set(21, 10, '#ffffff');
    pb.fillPoly([[25, 12], [27, 13], [25, 15], [23, 13]], '#45e080');
    pb.set(25, 12, '#d4ffe4');
    // Braided front rim dip (classic pet basket cutout)
    for (let x = 6; x <= 28; x++) {
      const dip = Math.abs(x - cx) < 6 ? 1 : 0;
      pb.set(x, 16 + dip, '#e0ab6c');
      pb.set(x, 17 + dip, '#ad7236');
    }

    pb.outline('#472a14');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 26, colH: 16,
      seats: [{ dx: 0, dy: -6, lift: 3 }],
      label: "Spike's Gem-Tucked Wicker Basket"
    };
  }

  // B8. lib_trapdoor (36x24, decal, glowPoints) — S1E15 Pinkie-Sense Lab Easter Egg!
  function buildLibTrapdoor() {
    const w = 36, h = 24;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 18, cy = 12;
    const pb = new PixelBuf(w, h);

    // Subtle electric-cyan basement lab glow seeping around outer frame seam!
    pb.rect(2, 2, 32, 20, '#38d9ff');
    pb.rect(3, 3, 30, 18, '#8cf2ff');

    // Heavy oak trapdoor frame & 4 thick planks with glowing cyan cracks between them
    bevelRect(pb, 4, 4, 28, 16, '#b87d46', '#8a5429', '#593215');
    for (let py = 8; py <= 16; py += 4) {
      pb.rect(5, py, 26, 1, '#4df0ff'); // glowing lab light crack!
      pb.rect(5, py + 1, 26, 1, '#5e3618');
    }
    // Diagonal wooden cross-brace hints
    pb.rect(5, 5, 26, 1, '#cf965d');
    // Forged dark-iron hinges on top edge
    pb.rect(8, 3, 4, 4, '#474f5c'); pb.set(9, 4, '#7d8a9e');
    pb.rect(24, 3, 4, 4, '#474f5c'); pb.set(25, 4, '#7d8a9e');
    // Recessed brass pull-ring on bottom edge
    pb.rect(16, 14, 4, 4, '#593317');
    pb.rect(16, 15, 4, 3, '#e6b83e');
    pb.rect(17, 16, 2, 1, '#593317');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: cy,
      colW: 0, colH: 0, decal: true,
      glowPoints: [{ x: cx, y: cy, r: 30, color: '84, 236, 255', strength: 0.65, flicker: true }],
      label: 'Basement Lab Trapdoor'
    };
  }

  // B9. lib_book_stack (24x28)
  function buildLibBookStack() {
    const w = 24, h = 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 12, groundY = 24;
    drawShadow(ctx, cx, groundY + 1, 9, 3, 0.22);
    const pb = new PixelBuf(w, h);

    // 5 neat slightly-staggered leather-bound tomes stacked bottom-to-top
    const books = [
      { x: 4, y: 20, w: 16, h: 4, top: '#597fd4', side: '#3a58a3', page: '#f7eccb', band: '#ffd859' },
      { x: 5, y: 16, w: 15, h: 4, top: '#cf486a', side: '#9e2b4a', page: '#fff5db', band: '#ffd859' },
      { x: 3, y: 12, w: 16, h: 4, top: '#52b071', side: '#35804f', page: '#f2e4c4', band: '#ffe580' },
      { x: 5, y: 8,  w: 14, h: 4, top: '#9c60cf', side: '#703ba1', page: '#fff8e6', band: '#ffd859' },
      { x: 6, y: 4,  w: 12, h: 4, top: '#e09040', side: '#ad6621', page: '#fff5db', band: '#fff0a6' }
    ];
    for (const b of books) {
      // Front spine + page side edge
      pb.rect(b.x, b.y, b.w, b.h, b.side);
      pb.rect(b.x, b.y, b.w, 1, b.top);
      // Exposed cream pages on right-hand side of stack
      pb.rect(b.x + b.w - 4, b.y + 1, 3, b.h - 2, b.page);
      // Gilded spine bands
      pb.rect(b.x + 2, b.y + 1, 1, b.h - 1, b.band);
      pb.rect(b.x + b.w - 7, b.y + 1, 1, b.h - 1, b.band);
    }
    // Top book cover sheen + red silk bookmark ribbon peeking out!
    pb.rect(7, 3, 10, 2, '#f2a855');
    pb.rect(10, 4, 4, 1, '#ffd859');
    pb.rect(18, 10, 2, 4, '#e63956');
    pb.set(19, 14, '#c22340');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12, label: 'Stack of Spellbooks'
    };
  }

  // B10. pet_owlowiscious (26x44, animated blinking eyes!)
  function buildPetOwlowiscious() {
    const w = 26, h = 44;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 13, groundY = 40;
    drawShadow(ctx, cx, groundY + 1, 8, 2.5, 0.22);
    const pb = new PixelBuf(w, h);

    // Turned wooden perch stand (y: 20..40)
    pb.ellipse(cx, 39, 7, 2.5, '#6e401d');
    pb.ellipse(cx, 38, 6, 2, '#a36a3a');
    pb.rect(cx - 1, 21, 3, 18, '#8c562c');
    pb.rect(cx - 1, 21, 1, 17, '#c28850');
    // Horizontal wooden T-perch crossbar
    bevelRect(pb, 4, 19, 18, 3, '#d49c61', '#9c6335', '#633818');

    // Adorable Owlowiscious barn owl perched on bar (y: 4..21)!
    // Tail feathers hanging slightly behind perch
    pb.rect(10, 21, 6, 4, '#7a4b29');
    pb.rect(11, 22, 4, 3, '#5e361a');
    // Plump tawny-brown speckled owl body & folded wings
    pb.ellipse(cx, 14, 6.2, 6.2, '#9c6638');
    pb.ellipse(cx - 5, 14, 2.5, 5, '#7d4c26'); // left wing
    pb.ellipse(cx + 5, 14, 2.5, 5, '#7d4c26'); // right wing
    // Soft speckled cream belly
    pb.ellipse(cx, 15, 4, 4.5, '#f2dfb8');
    pb.set(11, 14, '#ad7847'); pb.set(15, 15, '#ad7847'); pb.set(13, 17, '#ad7847');
    // Round owl head + iconic heart-shaped cream facial disc!
    pb.ellipse(cx, 8, 5.5, 4.8, '#a66d3e');
    pb.ellipse(cx - 2, 8, 2.8, 2.6, '#fff4db');
    pb.ellipse(cx + 2, 8, 2.8, 2.6, '#fff4db');
    pb.rect(11, 9, 4, 2, '#fff4db');
    // Cute little ear feather tufts
    pb.set(8, 4, '#875329'); pb.set(18, 4, '#875329');
    // Tiny golden beak
    pb.rect(12, 9, 2, 2, '#e6a532'); pb.set(13, 10, '#c4801a');
    // Big bright amber owl eyes (base open state)
    pb.rect(10, 7, 2, 2, '#2b1b12'); pb.set(10, 7, '#ffd447');
    pb.rect(14, 7, 2, 2, '#2b1b12'); pb.set(14, 7, '#ffd447');
    // Tiny golden talons gripping the perch bar
    pb.rect(10, 19, 2, 2, '#e6a532');
    pb.rect(14, 19, 2, 2, '#e6a532');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Animated natural blinking eyes!
    const blinkPatch = buildBlinkPatch({
      x: 9, y: 6, w: 8, h: 4, fps: 5, holdFrames: 14,
      openFn: (epb) => {
        epb.rect(1, 1, 2, 2, '#2b1b12'); epb.set(1, 1, '#ffd447');
        epb.rect(5, 1, 2, 2, '#2b1b12'); epb.set(5, 1, '#ffd447');
      },
      blinkFn: (epb, step) => {
        // Closed eyelid cream + warm brown lash line
        epb.rect(1, 1, 2, 2, '#fff4db');
        epb.rect(5, 1, 2, 2, '#fff4db');
        epb.rect(1, step === 0 ? 2 : 1, 2, 1, '#6e401d');
        epb.rect(5, step === 0 ? 2 : 1, 2, 1, '#6e401d');
      }
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12,
      animPatches: [blinkPatch],
      label: 'Owlowiscious on Perch'
    };
  }

  // B11 & B12. lib_star_cushion / lib_star_cushion_pink (28x20, sittable + lie-able stargazing cushion!)
  function buildLibStarCushion(variant) {
    const isPink = variant === 'pink';
    const w = 28, h = 20, cx = 14, groundY = 16;
    const { c, ctx } = makeCanvas(w, h);
    drawShadow(ctx, cx, groundY, 12, 4.5, 0.22);
    const pb = new PixelBuf(w, h);

    const hi = isPink ? '#ff9ad0' : '#b882f0';
    const mid = isPink ? '#e35ca6' : '#8d52cc';
    const sh = isPink ? '#a82f73' : '#5e2c94';
    const rim = isPink ? '#781d52' : '#3d1966';
    const starCol = isPink ? '#fff5a6' : '#ffe469';

    for (const [tx, ty] of [[3, 13], [24, 13], [5, 7], [22, 7]]) {
      pb.rect(tx, ty, 2, 2, '#e6b02e');
      pb.set(tx, ty, '#fff099');
    }
    for (let y = 5; y <= 15; y++) {
      for (let x = 4; x <= 23; x++) {
        const dx = (x - 13.5) / 10.2;
        const dy = (y - 10.0) / 5.4;
        const d2 = dx * dx + dy * dy;
        if (d2 > 1.05) continue;
        let col = mid;
        if (d2 > 0.84) col = rim;
        else if (y >= 13) col = sh;
        else if (y <= 8 && x <= 17) col = hi;
        else if (x >= 20) col = sh;
        pb.set(x, y, col);
      }
    }
    for (let x = 5; x <= 22; x++) {
      const dx = (x - 13.5) / 10.0;
      const sy = Math.round(12.2 + (1 - dx * dx) * 0.8);
      if (pb.get(x, sy)) pb.set(x, sy, '#f2c84b');
    }
    pb.rect(13, 8, 2, 4, starCol);
    pb.rect(11, 9, 6, 2, starCol);
    pb.set(13, 9, '#ffffff');
    pb.set(14, 10, '#ffffff');
    pb.set(12, 8, '#f5c73d'); pb.set(15, 8, '#f5c73d');
    pb.set(12, 11, '#f5c73d'); pb.set(15, 11, '#f5c73d');

    pb.outline('#3b1847');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 20, colH: 12,
      seats: [{ dx: 0, dy: -3, lift: 3 }],
      label: isPink ? 'Magenta Star Stargazing Cushion' : 'Twilight Star Stargazing Cushion'
    };
  }

  // C11. sc_kitchen_shelf (46x52) — Pastel Mint & Cream Pantry Shelf packed with jars, pans & sprinkles!
  function buildScKitchenShelf() {
    const w = 46, h = 52, cx = 23, groundY = 48;
    const { c, ctx } = makeCanvas(w, h);
    drawShadow(ctx, cx, groundY + 1, 20, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Cream & mint wooden cabinet frame
    bevelRect(pb, 4, 4, 38, 44, '#fff8fc', '#f5e6ef', '#c9a6ba');
    // Scalloped strawberry crown cornice
    pb.rect(3, 3, 40, 4, '#ff8ec8');
    pb.rect(3, 3, 40, 1, '#ffd4ea');
    for (let x = 5; x <= 39; x += 6) pb.ellipse(x + 2, 7, 3, 1.8, '#ff8ec8');
    // Three recessed mint pantry shelves (top jars, mid baking tins & mix, bottom drawers)
    for (const sy of [10, 22]) {
      pb.rect(7, sy, 32, 10, '#59424f');
      pb.rect(7, sy + 9, 32, 2, '#a8e6dc');
      pb.rect(7, sy + 9, 32, 1, '#e0fff9');
    }
    // Top shelf: colorful strawberry, blueberry, lemon & honey jam jars!
    const jars = [
      [9, '#ff5c8a', '#ffa8c4'], [15, '#59a6ff', '#b5dcff'],
      [21, '#ffd447', '#fff3a8'], [27, '#75d66b', '#c6f7be'], [33, '#d478ff', '#f0ccff']
    ];
    for (const [jx, jc, jh] of jars) {
      pb.rect(jx, 12, 4, 7, jc);
      pb.rect(jx, 12, 1, 6, jh);
      pb.rect(jx, 11, 4, 1, '#fff5e0');
      pb.rect(jx + 1, 10, 2, 1, '#d9a441');
    }
    // Middle shelf: stacked copper cake pans, pink cookbook & sugar canister
    pb.rect(9, 27, 10, 4, '#d98a45'); pb.rect(9, 27, 10, 1, '#ffcf94');
    pb.rect(10, 24, 8, 3, '#c77734'); pb.rect(10, 24, 8, 1, '#f5ba78');
    pb.rect(21, 23, 6, 8, '#fff7eb'); pb.rect(21, 22, 6, 1, '#ff7ab8'); pb.set(23, 26, '#ff66aa');
    pb.rect(29, 24, 8, 7, '#a8e6dc'); pb.rect(29, 23, 8, 1, '#ffffff'); pb.set(32, 27, '#ff7ab8');
    // Lower double pantry cupboard doors with mint beadboard & brass knobs
    bevelRect(pb, 7, 34, 15, 12, '#d9faf4', '#9ee0d5', '#5ea69a');
    bevelRect(pb, 24, 34, 15, 12, '#d9faf4', '#9ee0d5', '#5ea69a');
    pb.rect(19, 39, 2, 2, '#ffd859');
    pb.rect(25, 39, 2, 2, '#ffd859');

    pb.outline('#4a2238');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 40, colH: 16,
      label: 'Sugarcube Pantry Cupboard'
    };
  }

  // C12. sc_cake_rack (40x44) — 3-Tier Pastel Cooling Rack overflowing with freshly-baked cakes & cupcakes!
  function buildScCakeRack() {
    const w = 40, h = 44, cx = 20, groundY = 40;
    const { c, ctx } = makeCanvas(w, h);
    drawShadow(ctx, cx, groundY + 1, 17, 4, 0.23);
    const pb = new PixelBuf(w, h);

    // Mint enameled bakery rack side posts & tiny caster wheels
    pb.rect(5, 5, 3, 35, '#72c9be'); pb.rect(5, 5, 1, 34, '#c7faf2');
    pb.rect(32, 5, 3, 35, '#72c9be'); pb.rect(34, 5, 1, 34, '#468c83');
    pb.rect(5, 4, 30, 2, '#ff99cc'); pb.rect(5, 4, 30, 1, '#ffe0f0');
    pb.rect(5, 39, 3, 2, '#3b2c36'); pb.rect(32, 39, 3, 2, '#3b2c36');

    // 3 wire cooling trays (y=15, 25, 35)
    for (const ty of [15, 25, 35]) {
      pb.rect(6, ty, 28, 2, '#c8d6e0');
      pb.rect(6, ty, 28, 1, '#ffffff');
      pb.rect(6, ty + 2, 28, 1, '#7c8f9e');
    }
    // Top tray: 2-tier strawberry frosted cake + golden star topper!
    pb.rect(11, 10, 18, 5, '#ffe8f2'); pb.rect(11, 10, 18, 2, '#ff7eb8');
    pb.rect(14, 7, 12, 3, '#fff7eb'); pb.rect(14, 7, 12, 1, '#8ce8de');
    pb.set(19, 6, '#ffe04d'); pb.set(20, 6, '#ffffff');
    // Middle tray: 3 colorful cupcakes fresh out of the oven!
    drawCupcake(pb, 11, 24, '#ffb3de', '#ff6bb5', '#c93882', '#e8b974', '#ff3b5c');
    drawCupcake(pb, 20, 24, '#b8f7ed', '#59d6c5', '#34998c', '#e8b974', '#ffe04d');
    drawCupcake(pb, 29, 24, '#fff29e', '#ffd447', '#c9971c', '#e8b974', '#ff66a8');
    // Bottom tray: warm golden berry pies & cinnamon rolls!
    pb.ellipse(13, 32, 5.5, 3, '#d98a3b'); pb.ellipse(13, 31, 4, 2, '#f5c06b');
    pb.set(12, 31, '#e63e5c'); pb.set(14, 31, '#e63e5c');
    pb.ellipse(26, 32, 5.5, 3, '#cc7c32'); pb.ellipse(26, 31, 4, 2, '#f2b863');
    pb.rect(24, 31, 4, 1, '#fff5e0');

    pb.outline('#3d1f32');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 34, colH: 16,
      label: 'Fresh Pastry Cooling Rack'
    };
  }

  // C13. sc_mixer_counter (54x36) — Butcher-Block Prep Counter with Pink Stand Mixer, Eggs & Sprinkles!
  function buildScMixerCounter() {
    const w = 54, h = 36, cx = 27, groundY = 32;
    const { c, ctx } = makeCanvas(w, h);
    drawShadow(ctx, cx, groundY + 1, 25, 4.5, 0.24);
    const pb = new PixelBuf(w, h);

    // Mint wooden base cabinet with drawers
    bevelRect(pb, 4, 16, 46, 16, '#c7faf2', '#8ce0d4', '#4e9c91');
    bevelRect(pb, 7, 19, 18, 5, '#fff5fa', '#ffd4e8', '#c988a8');
    bevelRect(pb, 29, 19, 18, 5, '#fff5fa', '#ffd4e8', '#c988a8');
    pb.rect(15, 21, 2, 1, '#e6b235'); pb.rect(37, 21, 2, 1, '#e6b235');
    pb.rect(7, 26, 40, 4, '#59414d'); // lower utensil shelf
    pb.rect(10, 27, 14, 2, '#e89b4c'); pb.rect(28, 27, 14, 2, '#ff8ec8');
    // Thick warm butcher-block wood countertop
    bevelRect(pb, 2, 11, 50, 6, '#f2c894', '#d9a166', '#966134');
    for (let x = 8; x < 50; x += 8) pb.rect(x, 12, 1, 4, '#b87f48');

    // Vintage Pink Stand Mixer (left-center) with shiny silver mixing bowl & whipped cream!
    pb.rect(7, 11, 14, 2, '#ff66ad');
    pb.rect(7, 4, 4, 8, '#ff7ec0'); pb.rect(7, 4, 2, 7, '#ffc2e2');
    pb.rect(9, 3, 12, 4, '#ff7ec0'); pb.rect(10, 3, 10, 1, '#ffd6ec');
    pb.rect(17, 7, 2, 3, '#c9d6e0'); // silver whisk shaft
    pb.ellipse(17, 10, 4.5, 2.5, '#b8c8d4'); pb.ellipse(17, 9, 3.5, 1.5, '#ffffff');
    pb.set(17, 9, '#fff2b8'); // creamy batter peak!

    // Woven basket of fresh eggs (center-right)
    pb.ellipse(32, 11, 5, 2.5, '#bd8042');
    pb.ellipse(30, 9, 1.5, 2, '#fff9eb');
    pb.ellipse(33, 9, 1.5, 2, '#ffe8c2');
    pb.ellipse(35, 10, 1.5, 2, '#fff9eb');

    // Colorful sprinkle jars & piping bag (far right)
    pb.rect(40, 6, 4, 6, '#ff82bf'); pb.rect(40, 5, 4, 1, '#fff5e0');
    pb.rect(45, 7, 4, 5, '#66d9ff'); pb.rect(45, 6, 4, 1, '#fff5e0');
    pb.set(41, 8, '#ffe859'); pb.set(46, 9, '#ff66b2');

    pb.outline('#452035');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 48, colH: 18,
      label: 'Bakery Stand-Mixer Counter'
    };
  }

  // C14. sc_flour_sacks (38x30) — Stacked Burlap Flour & Sugar Sacks + Milk Jug + Flour Dust!
  function buildScFlourSacks() {
    const w = 38, h = 30, cx = 19, groundY = 26;
    const { c, ctx } = makeCanvas(w, h);
    drawShadow(ctx, cx, groundY + 1, 16, 4, 0.23);
    const pb = new PixelBuf(w, h);

    // Tall rear flour sack (warm cream linen tied with pink ribbon!)
    pb.ellipse(14, 18, 9, 8, '#e8d4b3');
    pb.ellipse(13, 16, 7, 6, '#f7ebd4');
    pb.rect(11, 8, 6, 4, '#f0dec0');
    pb.rect(11, 11, 6, 2, '#ff73b5'); // cute pink tie!
    pb.rect(12, 16, 4, 3, '#c99352'); // flour emblem
    // Front plump sugar sack leaning right (pale sky-white with pastel ribbon)
    pb.ellipse(24, 20, 8, 6.5, '#d9e3eb');
    pb.ellipse(23, 18, 6.5, 5, '#ffffff');
    pb.rect(21, 12, 5, 3, '#e8f0f7');
    pb.rect(21, 14, 5, 1, '#5cd6cc');
    pb.rect(22, 19, 3, 2, '#ff85c0'); // sugar cube icon
    // Little ceramic cream milk pitcher on left!
    pb.rect(5, 19, 5, 7, '#fff7f0'); pb.rect(6, 18, 3, 2, '#80dfff');
    pb.rect(4, 21, 1, 3, '#c7d4e0');
    // Subtle spilled white flour puff at base
    pb.ellipse(18, 25, 5, 1.5, '#ffffff');

    pb.outline('#4a2c24');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 32, colH: 14,
      label: 'Flour & Sugar Sacks'
    };
  }

  // C15. sc_kitchen_stool (20x20, sittable + lie-able frosted bakery stool!)
  function buildScKitchenStool() {
    const w = 20, h = 20, cx = 10, groundY = 17;
    const { c, ctx } = makeCanvas(w, h);
    drawShadow(ctx, cx, groundY, 7, 3, 0.22);
    const pb = new PixelBuf(w, h);

    pb.line(6, 10, 4, 16, '#8c5432', 2);
    pb.line(13, 10, 15, 16, '#8c5432', 2);
    pb.rect(6, 13, 8, 2, '#b87a4b');
    pb.ellipse(10, 8, 7, 3.5, '#ff6bb5');
    pb.ellipse(10, 6.5, 6.5, 3, '#ff9ed0');
    pb.ellipse(10, 6, 4, 1.5, '#ffd9ec');
    pb.set(9, 6, '#ffffff');

    pb.outline('#4a2238');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12,
      seats: [{ dx: 0, dy: -4, lift: 6 }],
      label: 'Bakery Kitchen Stool'
    };
  }

  // C16. sc_kitchen_mat (70x30, flat decal — warm gingham anti-fatigue kitchen rug!)
  function buildScKitchenMat() {
    const w = 70, h = 30, cx = 35, cy = 15;
    const { c, ctx } = makeCanvas(w, h);
    const pb = new PixelBuf(w, h);
    for (let y = 3; y <= 26; y++) {
      for (let x = 4; x <= 65; x++) {
        const isRim = x <= 6 || x >= 63 || y <= 5 || y >= 24;
        if (isRim) {
          pb.set(x, y, ((x + y) & 1) ? '#ff85bf' : '#ffb8db');
        } else {
          const cx4 = (x >> 2) & 1, cy4 = (y >> 2) & 1;
          pb.set(x, y, (cx4 && cy4) ? '#ff99cc' : (cx4 || cy4 ? '#ffe0ef' : '#fffaf2'));
        }
      }
    }
    // Cute tasseled fringe on left & right ends
    for (let y = 4; y <= 25; y += 3) {
      pb.rect(2, y, 2, 1, '#fff5e6');
      pb.rect(66, y, 2, 1, '#fff5e6');
    }
    pb.outline('#6e3252');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: cy, colW: 0, colH: 0, decal: true, label: 'Gingham Kitchen Mat' };
  }

  // C17. sc_hanging_pots (44x20, wall decal — copper whisk, skillet & pink oven mitts!)
  function buildScHangingPots() {
    const w = 44, h = 20, cx = 22, cy = 10;
    const { c, ctx } = makeCanvas(w, h);
    const pb = new PixelBuf(w, h);
    // Wrought-iron rail bar
    pb.rect(3, 3, 38, 2, '#5c4654'); pb.rect(3, 3, 38, 1, '#8c7282');
    // Hanging copper pan (left)
    pb.rect(9, 5, 2, 4, '#5c4654');
    pb.ellipse(10, 12, 4.5, 4, '#c77332'); pb.ellipse(9, 11, 2.5, 2.5, '#f2aa66');
    // Hanging silver whisk (center-left)
    pb.rect(19, 5, 2, 5, '#ff85c0');
    pb.ellipse(20, 13, 2.5, 3.5, '#c4d4e0'); pb.set(20, 13, '#ffffff');
    // Hanging rolling pin (center-right)
    pb.rect(27, 5, 2, 11, '#d99e62'); pb.rect(27, 5, 1, 10, '#f5c790');
    pb.set(27, 4, '#ff73b5'); pb.set(27, 16, '#ff73b5');
    // Hanging pink polka-dot oven mitt (right)
    pb.rect(34, 6, 5, 9, '#ff6bb5'); pb.rect(33, 9, 2, 3, '#ff6bb5');
    pb.set(36, 8, '#ffffff'); pb.set(35, 12, '#ffffff'); pb.set(37, 11, '#ffffff');
    pb.outline('#3d1f32');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: cy, colW: 0, colH: 0, decal: true, wallProp: true, label: 'Hanging Bakery Utensils' };
  }

  // ===========================================================================
  // SECTION C: 2. SUGARCUBE CORNER — PINKIE PIE (10 SPRITES)
  // ===========================================================================

  // C1. sc_display_case (88x46) — Glass-fronted pastry counter packed with goodies!
  function buildScDisplayCase() {
    const w = 88, h = 46;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 44, groundY = 42;
    drawShadow(ctx, cx, groundY + 1, 41, 4.5, 0.24);
    const pb = new PixelBuf(w, h);

    // Pastel pink & cream wood base cabinet (y: 26..42)
    bevelRect(pb, 4, 26, 80, 16, '#ffb8da', '#f285bc', '#bf528c');
    // 3 decorative recessed mint-cream wainscoting panels on base front
    for (let i = 0; i < 3; i++) {
      const px = 8 + i * 25;
      bevelRect(pb, px, 29, 22, 10, '#fff7fb', '#ffe6f2', '#d998b8');
      pb.rect(px + 2, 31, 18, 6, '#bdf5eb'); // sweet mint panel inset
      pb.set(px + 10, 33, '#ff70b8'); pb.set(px + 11, 33, '#ff70b8'); // tiny candy dot
    }
    // Lower kickplate
    pb.rect(4, 40, 80, 2, '#a33e73');

    // Glass display showcase back & two shelves (y: 6..26)
    pb.rect(6, 7, 76, 19, '#e3f9ff'); // bright clean interior glass back
    pb.rect(6, 7, 76, 3, '#c7effc');  // upper curved hood shadow
    // Middle glass shelf
    pb.rect(7, 16, 74, 2, '#ffffff');
    pb.rect(7, 17, 74, 1, '#9be0f5');
    // Bottom white pastry tray deck
    pb.rect(6, 24, 76, 2, '#fff7fa');

    // === BAKED TREATS INSIDE CASE! ===
    // 1. Center-left 3-tier celebration cake (x: 10..26, y: 10..24)
    pb.rect(11, 20, 14, 4, '#ff8ac4'); pb.rect(11, 20, 14, 1, '#fff5fa'); // bottom tier + icing
    pb.rect(13, 16, 10, 4, '#fff2b3'); pb.rect(13, 16, 10, 1, '#ff70b8'); // mid tier
    pb.rect(15, 13, 6, 3, '#9beeff');  pb.rect(15, 13, 6, 1, '#ffffff');  // top tier
    pb.set(17, 11, '#e63956'); pb.set(18, 12, '#e63956'); // cherry topper!

    // 2. Top-shelf assorted frosted cupcakes (x: 30..64)
    drawCupcake(pb, 33, 15, '#ff9ed0', '#ff63b3', '#cc3b86', '#e8b974', '#e62e4d');
    drawCupcake(pb, 42, 15, '#9ef2ff', '#54d4f5', '#2ca4c9', '#e8b974', '#ff70b8');
    drawCupcake(pb, 51, 15, '#fff08a', '#ffd447', '#d9a426', '#e8b974', '#75d65c');
    drawCupcake(pb, 60, 15, '#e0a8ff', '#b86ef2', '#8742bf', '#e8b974', '#e62e4d');

    // 3. Bottom-shelf golden lattice apple/berry pies + macaron stack!
    // Golden pie #1
    pb.ellipse(36, 23, 7, 2.5, '#d9913b');
    pb.ellipse(36, 22, 6, 2, '#f2b85c');
    pb.set(34, 21, '#b86b24'); pb.set(37, 21, '#b86b24'); pb.set(39, 22, '#b86b24');
    // Berry tart #2
    pb.ellipse(52, 23, 6, 2.5, '#d9913b');
    pb.ellipse(52, 22, 5, 1.8, '#9e3278');
    pb.set(50, 21, '#ff70c0'); pb.set(53, 21, '#ffe073');
    // Pastel macaron pyramid on right (x: 68..79)
    for (let mi = 0; mi < 3; mi++) {
      const mx = 69 + mi * 4;
      pb.rect(mx, 21, 3, 3, mi === 0 ? '#ff7ab8' : (mi === 1 ? '#75e8c8' : '#ffe066'));
      pb.rect(mx, 22, 3, 1, '#ffffff');
    }
    pb.rect(71, 18, 3, 3, '#c78cff'); pb.rect(71, 19, 3, 1, '#ffffff');
    pb.rect(75, 18, 3, 3, '#ff9466'); pb.rect(75, 19, 3, 1, '#ffffff');
    // Top-right frosted donuts!
    pb.ellipse(72, 13, 3, 2, '#ff85c2'); pb.set(72, 13, '#e3f9ff');
    pb.ellipse(78, 13, 3, 2, '#7d4a26'); pb.set(78, 13, '#e3f9ff');

    // Crisp diagonal glass reflection streaks (1px white sheen, zero alpha blur!)
    for (let i = 0; i < 14; i++) {
      pb.set(16 + i, 21 - i, '#ffffff');
      if (i < 11) pb.set(58 + i, 20 - i, '#ffffff');
    }
    // White/gold showcase frame posts & rounded countertop rim
    pb.rect(5, 6, 2, 20, '#fff7fb');
    pb.rect(81, 6, 2, 20, '#ffd4ea');
    pb.rect(43, 6, 1, 20, '#bfefff');
    bevelRect(pb, 4, 5, 80, 3, '#ffffff', '#ffd9eb', '#d994b8');
    bevelRect(pb, 3, 25, 82, 3, '#fff7fb', '#ffc4e1', '#c76e9c');

    pb.outline('#4d253d');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 82, colH: 22, label: 'Sugarcube Glass Pastry Display Case'
    };
  }

  // C2. sc_register_counter (64x48)
  function buildScRegisterCounter() {
    const w = 64, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 32, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 29, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Candy-striped pink/white awning base counter (y: 24..44)
    for (let y = 26; y <= 43; y++) {
      for (let x = 4; x <= 59; x++) {
        const stripe = Math.floor((x - 4) / 6) % 2 === 0;
        let col = stripe ? '#ff99cc' : '#fff5fa';
        if (y > 40) col = stripe ? '#cc5c94' : '#d9bdd0';
        if (x > 55) col = stripe ? '#d96ba3' : '#e6d3de';
        pb.set(x, y, col);
      }
    }
    // Scalloped mint-and-white counter apron trim along top
    bevelRect(pb, 3, 22, 58, 4, '#ffffff', '#b8f5eb', '#75cfc2');
    for (let x = 5; x <= 57; x += 6) {
      pb.rect(x, 26, 4, 2, '#ffffff');
      pb.rect(x + 1, 28, 2, 1, '#ffd4ea');
    }

    // Left: Antique gleaming brass Cash Register (x: 8..26, y: 9..22)
    bevelRect(pb, 8, 17, 18, 5, '#ffe078', '#d9a42e', '#8f6514'); // cash drawer
    pb.rect(15, 19, 4, 2, '#fff5bf'); // drawer handle
    bevelRect(pb, 10, 11, 14, 7, '#ffe885', '#e0ad34', '#9c6e18'); // register body
    // Key buttons
    for (let kx = 12; kx <= 21; kx += 2) {
      pb.set(kx, 15, '#ffffff');
      pb.set(kx, 13, '#fff0b3');
    }
    // Top price-flag pop-up sign ("BIT!")
    pb.rect(13, 6, 8, 5, '#b88524');
    pb.rect(14, 7, 6, 3, '#fff9e0');
    pb.set(16, 8, '#3b2416'); pb.set(18, 8, '#e63956');

    // Center: Glass Cupcake Dome Cloche on pedestal (x: 30..44, y: 11..22)
    pb.rect(34, 20, 6, 2, '#d9a4c4');
    pb.rect(31, 19, 12, 1, '#ffffff');
    pb.ellipse(37, 15, 5.5, 4.5, '#d9f7ff');
    drawCupcake(pb, 37, 19, '#ff8cc8', '#f257a6', '#bf3279', '#e8b974', '#e62e4d');
    pb.set(34, 13, '#ffffff'); pb.set(35, 12, '#ffffff'); // glass dome glint
    pb.rect(36, 10, 2, 1, '#ffffff'); // knob

    // Right: Striped candy jar bursting with lollipops (x: 47..56, y: 10..22)
    pb.rect(48, 15, 7, 7, '#d9f7ff');
    pb.rect(49, 17, 5, 4, '#ff9ec8');
    pb.rect(49, 18, 5, 1, '#ffe866');
    // Lollipops poking out!
    pb.line(50, 15, 48, 10, '#ffffff', 1); pb.ellipse(48, 9, 2.2, 2.2, '#ff549c'); pb.set(48, 9, '#ffffff');
    pb.line(53, 15, 55, 11, '#ffffff', 1); pb.ellipse(55, 10, 2.2, 2.2, '#59d6ff'); pb.set(55, 10, '#ffe866');

    pb.outline('#4d253d');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 58, colH: 20, label: 'Candy-Striped Register Counter'
    };
  }

  // C3. sc_cafe_table (44x36)
  function buildScCafeTable() {
    const w = 44, h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 32;
    drawShadow(ctx, cx, groundY + 1, 15, 4, 0.22);
    const pb = new PixelBuf(w, h);

    // Cream wrought-iron pedestal base
    pb.rect(cx - 1, 21, 3, 11, '#8c6980');
    pb.line(13, 32, cx, 28, '#8c6980', 2);
    pb.line(31, 32, cx, 28, '#8c6980', 2);
    pb.set(cx - 1, 23, '#d4b8cb');

    // Draped pastel pink scalloped tablecloth over round café tabletop
    pb.ellipse(cx, 20, 17, 7.5, '#b3427a');
    pb.ellipse(cx, 18, 17, 7.5, '#de6aa3');
    pb.ellipse(cx, 15, 16.5, 7, '#ff9ed0');
    pb.ellipse(cx, 14, 14.5, 5.5, '#ffcce8');
    // White lace scallops along lower cloth rim
    for (let x = 6; x <= 37; x += 4) {
      pb.rect(x, 22, 3, 2, '#fff7fb');
      pb.set(x + 1, 24, '#f2b8d6');
    }

    // Porcelain plates, pink cupcake & tall strawberry milkshake (with crisp tabletop shadows!)
    pb.ellipse(15, 16, 4.5, 2.2, '#b85c8c');
    pb.ellipse(15, 15, 4.2, 2.0, '#ffffff');
    drawCupcake(pb, 15, 15, '#9ef2ff', '#45cbf0', '#1f8cb3', '#d9a45b', '#e62e4d');
    // Tall strawberry milkshake + curly straw
    pb.rect(25, 15, 7, 2, '#b85c8c');
    pb.rect(26, 9, 5, 7, '#ff85bf');
    pb.rect(27, 10, 1, 5, '#ffffff');
    pb.rect(30, 10, 1, 5, '#cc4789');
    pb.ellipse(28, 9, 2.8, 1.6, '#ffffff'); // whipped cream
    pb.set(28, 7, '#e62e4d');
    pb.line(29, 8, 32, 5, '#47c8f5', 1); // straw
    // Mint porcelain saucer + chocolate chip cookie
    pb.ellipse(22, 18, 3.8, 1.8, '#87e3d4');
    pb.rect(20, 16, 4, 2, '#c98542'); pb.set(21, 16, '#6e3d1c'); pb.set(23, 17, '#6e3d1c');

    pb.outline('#4d253d');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 34, colH: 18, label: 'Pastel Bakery Café Table'
    };
  }

  // C4. sc_cafe_chair (22x28, seats)
  function buildScCafeChair() {
    const w = 22, h = 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 11, groundY = 24;
    drawShadow(ctx, cx, groundY + 1, 7, 2.5, 0.21);
    const pb = new PixelBuf(w, h);

    // Mint wooden legs
    pb.rect(5, 17, 2, 7, '#5eb8ac');
    pb.rect(15, 17, 2, 7, '#47948a');
    pb.rect(7, 19, 2, 5, '#47948a');
    pb.rect(13, 19, 2, 5, '#3b7d75');
    // Mint curved heart-motif backrest (y: 4..15)
    pb.rect(5, 5, 2, 12, '#7ce0d2');
    pb.rect(15, 5, 2, 12, '#5eb8ac');
    bevelRect(pb, 5, 4, 12, 4, '#c7fff7', '#8ae8db', '#52aba0');
    pb.rect(7, 8, 8, 6, '#7ce0d2');
    // Cute pink heart cutout / inlay in backrest center
    pb.set(9, 9, '#ff70b8'); pb.set(12, 9, '#ff70b8');
    pb.rect(9, 10, 4, 1, '#ff70b8');
    pb.rect(10, 11, 2, 1, '#ff70b8');
    // Plush pink cushioned seat (y: 14..18)
    bevelRect(pb, 4, 14, 14, 4, '#ffc2e2', '#ff82c1', '#c74c8c');

    pb.outline('#4d253d');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12,
      seats: [{ dx: 0, dy: -6, lift: 5 }],
      label: 'Mint & Pink Bakery Chair'
    };
  }

  // C5. sc_oven_brick (58x62, animated flame + glowPoints)
  function buildScOvenBrick() {
    const w = 58, h = 62;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 29, groundY = 58;
    drawShadow(ctx, cx, groundY + 1, 26, 4, 0.25);
    const pb = new PixelBuf(w, h);

    // Tapered pastel-terracotta bakery chimney hood (y: 4..18)
    for (let y = 4; y <= 18; y++) {
      const f = (y - 4) / 14;
      const hw = Math.round(9 + f * 15);
      for (let x = cx - hw; x <= cx + hw; x++) {
        const mortar = (y % 4 === 0) || ((x + (y >> 2) * 4) % 8 === 0);
        let col = mortar ? '#f2d8d0' : (x < cx - hw + 4 ? '#f29e8c' : (x > cx + hw - 4 ? '#b85c52' : '#db7b6e'));
        pb.set(x, y, col);
      }
    }
    // Decorative scalloped cream-icing hood trim!
    bevelRect(pb, 4, 17, 50, 4, '#ffffff', '#ffe8f2', '#d4a5bc');

    // Main arched brick bakery oven body (y: 21..58)
    for (let y = 21; y <= 57; y++) {
      for (let x = 6; x <= 51; x++) {
        const row = Math.floor((y - 21) / 4);
        const mortar = ((y - 21) % 4 === 0) || ((x + (row & 1) * 4) % 8 === 0);
        let col = mortar ? '#f0d8d0' : (x < 10 ? '#f09988' : (x > 47 ? '#b3574d' : '#d67467'));
        pb.set(x, y, col);
      }
    }
    // Oven hearth counter ledge + lower firewood bay (y: 41..57)
    bevelRect(pb, 4, 41, 50, 4, '#fff7fa', '#e6c5d4', '#b0869a');
    // Lower firewood recess
    pb.rect(15, 46, 28, 10, '#3d221c');
    for (let lx = 18; lx <= 38; lx += 5) {
      pb.ellipse(lx, 53, 2.2, 2.2, '#b87d46');
      pb.set(lx, 53, '#f0c48a');
      pb.ellipse(lx + 2, 49, 2, 2, '#9c6335');
      pb.set(lx + 2, 49, '#d9a468');
    }

    // Arched glowing baking chamber (x: 16..41, y: 24..40)
    for (let y = 24; y <= 40; y++) {
      for (let x = 16; x <= 41; x++) {
        if (y < 32) {
          if (Math.hypot((x - cx) / 13, (y - 32) / 8) > 1.0) continue;
        }
        const rim = (y < 32 && Math.hypot((x - cx) / 13, (y - 32) / 8) > 0.80) || x === 16 || x === 41;
        if (rim) pb.set(x, y, '#544a57'); // dark cast-iron arch rim
        else {
          const d = Math.hypot((x - cx) / 13, (y - 38) / 12);
          pb.set(x, y, d < 0.6 ? '#7a291a' : '#401815');
        }
      }
    }
    // Glowing baking brick floor + tiny rising golden bread loaf!
    pb.rect(18, 39, 22, 2, '#ff852e');
    pb.ellipse(34, 37, 4, 2.2, '#e69c40');
    pb.ellipse(34, 36, 3, 1.4, '#ffd478');

    // Top shelf cooling pie rack on left & right of hood ledge!
    pb.ellipse(12, 16, 5, 2, '#d9913b'); pb.ellipse(12, 15, 4, 1.4, '#f5c26b');
    pb.ellipse(46, 16, 5, 2, '#d9913b'); pb.ellipse(46, 15, 4, 1.4, '#ff78b8');

    pb.outline('#4a242b');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const ovenFlame = buildFlamePatch({
      cx: 25, baseY: 39, rx: 3.6, ry: 4.8, frames: 6, fps: 9,
      outerCol: '#ff6624', midCol: '#ffd047', coreCol: '#ffffff', desync: true
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 52, colH: 20,
      animPatches: [ovenFlame],
      glowPoints: [{ x: cx, y: 35, r: 74, color: '255, 174, 100', strength: 1.05, flicker: true }],
      label: 'Sugarcube Brick Bakery Oven'
    };
  }

  // C6. sc_baking_table (62x40)
  function buildScBakingTable() {
    const w = 62, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 31, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 28, 4, 0.23);
    const pb = new PixelBuf(w, h);

    // Pale maple butcher-block legs & lower storage shelf
    pb.rect(6, 22, 4, 14, '#c79763'); pb.rect(6, 22, 1, 14, '#e6bd8a');
    pb.rect(52, 22, 4, 14, '#a67546');
    bevelRect(pb, 8, 30, 46, 3, '#e6bd8a', '#c79763', '#8f5e34');
    // Flour sack & pastel batter tins on lower shelf
    pb.ellipse(17, 28, 5, 3, '#f7f0e6'); pb.rect(15, 25, 4, 2, '#d9cbb8');
    pb.rect(38, 26, 10, 4, '#ff9ec8'); pb.rect(38, 26, 10, 1, '#fff2f8');

    // Butcher-block pale wooden tabletop (y: 12..23)
    bevelRect(pb, 4, 12, 54, 11, '#f7deb5', '#e0ba84', '#ad7f49');
    // Dusted white flour patches across worktop!
    pb.ellipse(27, 17, 8, 3.2, '#ffffff');
    pb.ellipse(30, 18, 5, 2.2, '#fff7f0');
    pb.set(18, 19, '#ffffff'); pb.set(37, 16, '#ffffff');

    // Rolled pale-gold pie dough + wooden rolling pin!
    pb.ellipse(27, 17, 5.5, 2.4, '#f2d088');
    pb.rect(22, 14, 10, 2, '#b8763e'); pb.rect(22, 14, 10, 1, '#deb078');
    pb.rect(20, 14, 2, 2, '#ff70b8'); pb.rect(32, 14, 2, 2, '#ff70b8'); // pink handles

    // Left: Big ceramic mint mixing bowl brimming with pink frosting batter + whisk!
    pb.ellipse(13, 15, 5.5, 4, '#7ce0d2');
    pb.ellipse(13, 13, 5, 2.2, '#ff85c2');
    pb.ellipse(12, 12, 3, 1.2, '#ffc2e2');
    pb.line(15, 12, 19, 7, '#a8b8c7', 1); // whisk handle

    // Right: Frosted piping bags (pink & cyan) + stack of cookie cutters
    pb.fillPoly([[43, 18], [52, 14], [54, 17]], '#ff85c2');
    pb.set(42, 18, '#b8c4d4'); // metal piping tip
    pb.fillPoly([[46, 14], [54, 10], [55, 13]], '#7ce0f5');
    pb.set(45, 14, '#b8c4d4');
    // Tiny bowl of rainbow sprinkles
    pb.rect(38, 11, 5, 3, '#ffffff');
    pb.set(39, 11, '#ff549c'); pb.set(40, 11, '#ffe054'); pb.set(41, 11, '#54d4f5');

    pb.outline('#4d2c1e');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 56, colH: 20, label: 'Flour-Dusted Baking Prep Table'
    };
  }

  // C7. sc_pinkie_bed (62x54, seats)
  function buildScPinkieBed() {
    const w = 62, h = 54;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 31, groundY = 50;
    drawShadow(ctx, cx, groundY + 1, 28, 4.5, 0.24);
    const pb = new PixelBuf(w, h);

    // Tall candy-striped pink/white canopy corner posts (y: 8..49)
    for (const px of [5, 53]) {
      for (let y = 8; y <= 49; y++) {
        const st = ((y >> 1) % 2 === 0);
        pb.rect(px, y, 4, 1, st ? '#ff94c8' : '#fff5fa');
        pb.set(px + 3, y, st ? '#c7528c' : '#d9bdd0');
      }
    }

    // Sculpted arched cupcake-frosting canopy valance across top! (y: 2..13)
    pb.ellipse(cx, 8, 27, 5, '#ff80c0');
    pb.ellipse(cx, 7, 25, 4, '#ffb3da');
    pb.rect(5, 7, 52, 4, '#ff80c0');
    // Scalloped mint-and-white frosting frills along canopy hem
    for (let x = 5; x <= 53; x += 6) {
      pb.ellipse(x + 2, 11, 3, 2, '#fff7fb');
      pb.set(x + 2, 11, '#7ce0f5');
    }
    // Cute big sunny-yellow ribbon bow crest at canopy peak!
    pb.fillPoly([[cx - 2, 5], [cx - 7, 3], [cx - 7, 7]], '#ffe354');
    pb.fillPoly([[cx + 2, 5], [cx + 7, 3], [cx + 7, 7]], '#ffe354');
    pb.rect(cx - 2, 4, 4, 3, '#ff63b3'); pb.set(cx - 1, 4, '#ffffff');

    // Gathered pastel side drapes tapering into mint tie-backs + curved pink headboard!
    pb.fillPoly([[9, 12], [15, 12], [12, 22], [15, 31], [9, 31]], '#ffe0f0');
    pb.fillPoly([[53, 12], [47, 12], [50, 22], [47, 31], [53, 31]], '#f2c7de');
    pb.rect(9, 21, 4, 2, '#59d6c8');  // tie-back ribbon
    pb.rect(49, 21, 4, 2, '#59d6c8');
    // Curved scalloped headboard
    pb.ellipse(cx, 20, 17, 5, '#ff94c8');
    bevelRect(pb, 13, 19, 36, 11, '#ffc2e2', '#f279b4', '#b8427d');

    // Polka-dot mint & sunny-yellow pillows!
    drawPillow(pb, 13, 22, 16, 8, '#c7fff7', '#7ce0d2', '#4db8aa', '#388f84');
    pb.set(17, 25, '#ffffff'); pb.set(22, 24, '#ffffff'); pb.set(25, 27, '#ffffff');
    drawPillow(pb, 33, 22, 16, 8, '#fff7b3', '#ffe054', '#d9b226', '#ad8714');
    pb.set(37, 25, '#ff70b8'); pb.set(42, 24, '#ff70b8'); pb.set(45, 27, '#ff70b8');

    // Ruffled berry-pink comforter with quilted fold shading, polka dots & lacy skirt! (y: 29..48)
    bevelRect(pb, 9, 29, 44, 16, '#ff94cc', '#eb4d9c', '#b3286e');
    pb.rect(9, 29, 44, 3, '#fff7fb'); // crisp folded sheet cuff
    pb.rect(9, 32, 44, 1, '#c93c82'); // crisp fold crease shadow
    // Cheerful pastel dots on comforter
    const dots = [[16, 35, '#ffe354'], [24, 38, '#7ce0f5'], [31, 34, '#ffffff'], [38, 39, '#ffe354'], [45, 35, '#7ce0f5']];
    for (const [dx, dy, dc] of dots) pb.rect(dx, dy, 2, 2, dc);
    // Ruffled white bedskirt along bottom
    for (let x = 8; x <= 52; x += 4) {
      pb.rect(x, 45, 3, 4, '#fff7fb');
      pb.rect(x + 3, 45, 1, 4, '#d9a5c0');
    }

    pb.outline('#4d253d');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 54, colH: 28,
      seats: [{ dx: 0, dy: -12, lift: 7 }],
      label: "Pinkie's Frilly Canopy Loft Bed"
    };
  }

  // C8. sc_party_cannon (44x36) — Iconic Party Cannon!
  function buildScPartyCannon() {
    const w = 44, h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 32;
    drawShadow(ctx, cx, groundY + 1, 17, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Far carriage wheel peeking behind
    pb.ellipse(18, 25, 7, 7, '#6e401d');
    pb.ellipse(18, 25, 4, 4, '#a66d3c');

    // Slanted candy-red & gold-banded cylindrical cannon barrel aiming upper-right!
    pb.bezierBranch(9, 22, 20, 16, 33, 10, 5.2, 6.4, (x, y, t, side) => {
      // Ornate gold brass reinforcement rings
      if (Math.abs(t - 0.16) < 0.06 || Math.abs(t - 0.55) < 0.06 || t > 0.90) {
        return side > 0.25 ? '#fff099' : (side > -0.25 ? '#f2c138' : '#a87c18');
      }
      // Diagonal candy-stripe sheen on crimson barrel!
      const stripe = ((Math.floor(x + y) >> 2) % 2 === 0);
      if (side > 0.35) return stripe ? '#ff7088' : '#ff4d6a';
      if (side > -0.25) return stripe ? '#e63250' : '#cc2340';
      return '#8f172e';
    });
    // Rounded golden rear cascabel knob
    pb.ellipse(6, 23, 2.5, 2.5, '#ffd859');
    pb.set(5, 22, '#ffffff');
    // Dark hollow muzzle mouth + colorful confetti & streamers peeking out!
    pb.ellipse(34, 10, 3.2, 5.2, '#3d1626');
    pb.set(35, 7, '#59d6ff'); pb.set(37, 6, '#ffe354');
    pb.set(38, 9, '#ff70b8'); pb.set(36, 12, '#75e880');
    pb.rect(35, 9, 2, 2, '#ffe354');
    pb.line(36, 8, 40, 5, '#ff70b8', 1);
    pb.line(36, 11, 41, 12, '#59d6ff', 1);
    // Cute balloon emblem painted on barrel flank!
    pb.ellipse(21, 15, 2, 2.4, '#ffe354');
    pb.set(20, 14, '#ffffff');

    // Sturdy oak gun carriage & front spoked wheel!
    pb.fillPoly([[11, 25], [27, 21], [29, 27], [9, 30]], '#a86e3c');
    pb.line(10, 29, 28, 25, '#6e401d', 1);
    // Front wooden spoked carriage wheel (cx=23, cy=25)
    pb.ellipse(23, 25, 7.2, 7.2, '#7d4b26');
    pb.ellipse(23, 25, 5.4, 5.4, '#c78c52');
    pb.ellipse(23, 25, 4.2, 4.2, '#4a2815');
    // Spokes + golden hub
    pb.line(18, 25, 28, 25, '#c78c52', 1);
    pb.line(23, 20, 23, 30, '#c78c52', 1);
    pb.line(20, 22, 26, 28, '#a66d3c', 1);
    pb.line(20, 28, 26, 22, '#a66d3c', 1);
    pb.ellipse(23, 25, 2, 2, '#ffd859');
    pb.set(22, 24, '#ffffff');

    pb.outline('#421d2b');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 34, colH: 18, label: "Pinkie Pie's Party Cannon"
    };
  }

  // C9. sc_balloon_cluster (30x56, animated gentle bobbing!)
  function buildScBalloonCluster() {
    const w = 30, h = 56;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 15, groundY = 52;
    drawShadow(ctx, cx, groundY + 1, 6, 2, 0.20);
    const pb = new PixelBuf(w, h);

    // Cute star-shaped gold/pink floor balloon weight at bottom! (strings animated cleanly in animPatches!)
    pb.ellipse(cx, 50, 5, 3, '#e6b83e');
    pb.ellipse(cx, 49, 4, 2.2, '#ffe36e');
    pb.set(cx - 1, 48, '#ffffff');
    pb.rect(cx - 1, 46, 2, 2, '#ff70b8');

    pb.outline('#4d253d');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 8-frame gently bobbing cluster of 3 glossy pastel balloons + full seamless strings straight to weight!
    const bobFrames = [];
    const bw = 30, bh = 47;
    const bDefs = [
      { bx: 9,  by: 17, hi: '#ffc2e2', mid: '#ff70b8', sh: '#c73e82', ph: 0 },
      { bx: 21, by: 16, hi: '#bdf2ff', mid: '#59cfff', sh: '#2d96cc', ph: 2 },
      { bx: 15, by: 10, hi: '#fff9b3', mid: '#ffe04d', sh: '#cc9f1f', ph: 4 }
    ];
    for (let f = 0; f < 8; f++) {
      const bpb = new PixelBuf(bw, bh);
      // Full seamless strings straight from each balloon knot to the floor weight collar (15, 45)
      for (const b of bDefs) {
        const dy = Math.round(Math.sin(((f + b.ph) / 8) * Math.PI * 2) * 1.4);
        const knotY = b.by + 6 + dy;
        bpb.line(b.bx, knotY, 15, 45, '#f2e4f0', 1);
      }
      // Glossy shaded balloons
      for (const b of bDefs) {
        const dy = Math.round(Math.sin(((f + b.ph) / 8) * Math.PI * 2) * 1.4);
        const cy = b.by + dy;
        bpb.ellipse(b.bx, cy, 5.2, 6.2, b.mid);
        bpb.ellipse(b.bx + 1, cy + 1, 4.2, 5.0, b.sh);
        bpb.ellipse(b.bx - 0.5, cy - 0.5, 4.4, 5.2, b.mid);
        bpb.ellipse(b.bx - 2, cy - 2, 1.8, 2.5, b.hi);
        bpb.set(b.bx - 2, cy - 3, '#ffffff');
        // Tiny tied balloon knot
        bpb.rect(b.bx - 1, cy + 6, 2, 1, b.sh);
      }
      bpb.outline('#4d253d');
      // Trim bottom-most outline pixel at weight collar so string enters weight smoothly
      bpb.set(15, 46, null);
      bobFrames.push(bpb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 14, colH: 10,
      animPatches: [{ x: 0, y: 0, frames: bobFrames, fps: 6, desync: true }],
      label: 'Floating Pastel Balloon Cluster'
    };
  }

  // C10. pet_gummy (26x24, animated blink & bubble!)
  function buildPetGummy() {
    const w = 26, h = 24;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 13, groundY = 20;
    drawShadow(ctx, cx, groundY + 1, 10, 3, 0.22);
    const pb = new PixelBuf(w, h);

    // Mini pink clawfoot porcelain bubble tub! (y: 11..20)
    pb.rect(6, 19, 2, 2, '#ffd859'); // gold claw feet
    pb.rect(18, 19, 2, 2, '#ffd859');
    pb.ellipse(cx, 16, 9.5, 4.5, '#d96ba3');
    pb.ellipse(cx, 15, 9.5, 4, '#ff99cc');
    pb.ellipse(cx, 13, 10, 3.2, '#ffcce6'); // rolled tub rim
    pb.ellipse(cx, 13, 8, 2.2, '#b8f2ff');  // bubbly bathwater

    // Adorable toothless wide-eyed baby green alligator Gummy poking out!
    // Little lime tail curling over left rim
    pb.rect(4, 11, 3, 2, '#5cc969');
    pb.set(3, 10, '#85e88b');
    // Plump mint-green body + yellow belly stripes
    pb.ellipse(cx, 12, 4.5, 3, '#5cc969');
    pb.rect(11, 12, 4, 2, '#ffe878');
    // Big blocky adorable alligator snout & head!
    pb.ellipse(13, 8, 4.8, 3.4, '#6bd975');
    pb.rect(14, 7, 7, 3, '#6bd975'); // iconic flat toothless snout pointing right!
    pb.rect(14, 6, 6, 1, '#9ef5a3');
    pb.set(19, 7, '#347d40'); // tiny nostril dot
    pb.rect(14, 10, 6, 1, '#3d8f4a'); // cute toothless smile line!
    // Iconic big wide-eyed vacant purple Gummy eyes! (base open)
    pb.rect(10, 4, 3, 3, '#c77dff'); pb.set(11, 5, '#2b1440'); pb.set(10, 4, '#ffffff');
    pb.rect(14, 4, 3, 3, '#c77dff'); pb.set(15, 5, '#2b1440'); pb.set(14, 4, '#ffffff');
    // Fluffy white soap suds around tub rim
    pb.ellipse(7, 13, 2, 1.5, '#ffffff');
    pb.ellipse(19, 13, 2, 1.5, '#ffffff');
    pb.set(10, 14, '#e8faff');

    pb.outline('#3b283d');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Animated vacant Gummy blink + gently floating iridescent bath bubble!
    const frames = [];
    for (let f = 0; f < 14; f++) {
      const apb = new PixelBuf(15, 10);
      // Eyes at local (1..7, 3..5) -> world (10..16, 4..6)
      if (f === 12 || f === 13) {
        apb.rect(1, 3, 3, 3, '#6bd975');
        apb.rect(5, 3, 3, 3, '#6bd975');
        apb.rect(1, 4, 3, 1, '#347d40');
        apb.rect(5, 4, 3, 1, '#347d40');
      } else {
        apb.rect(1, 3, 3, 3, '#c77dff'); apb.set(2, 4, '#2b1440'); apb.set(1, 3, '#ffffff');
        apb.rect(5, 3, 3, 3, '#c77dff'); apb.set(6, 4, '#2b1440'); apb.set(5, 3, '#ffffff');
      }
      // Tiny rising soap bubble on right!
      const by = 4 - Math.floor((f % 7) * 0.65);
      const bx = 12 + ((f % 4 === 1 || f % 4 === 2) ? 1 : 0);
      if (by >= 0 && by <= 5) {
        apb.rect(bx, by, 2, 2, '#b8f2ff');
        apb.set(bx, by, '#ffffff');
      }
      frames.push(apb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 18, colH: 12,
      animPatches: [{ x: 9, y: 1, frames, fps: 5, desync: true }],
      label: 'Gummy in Pink Bubble Tub'
    };
  }

  // ===========================================================================
  // SECTION D: 3. CAROUSEL BOUTIQUE — RARITY (10 SPRITES)
  // ===========================================================================

  // D1. cb_fitting_dais (78x44, decal/noCollide) — Iconic circular red-velvet & gold fitting pedestal!
  function buildCbFittingDais() {
    const w = 78, h = 44;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 39, cy = 22;
    drawShadow(ctx, cx, 26, 37, 16, 0.18);
    const pb = new PixelBuf(w, h);

    // Lower wide gilded circular step (ry=16, rx=36)
    pb.ellipse(cx, 25, 36, 15, '#9c7118');   // gold riser side
    pb.ellipse(cx, 22, 36, 15, '#f0c446');   // golden rim top
    pb.ellipse(cx, 22, 33, 13, '#8f1d53');   // deep crimson lower step velvet
    pb.ellipse(cx, 21, 32, 12, '#b32869');   // bright lower velvet top

    // Upper elevated royal velvet fitting stage (rx=27, ry=11)
    pb.ellipse(cx, 21, 27, 11, '#a6791b');   // upper gold step riser
    pb.ellipse(cx, 17, 27, 11, '#ffe073');   // bright gold trim ring
    pb.ellipse(cx, 17, 24.5, 9.5, '#c93078');// plush crimson-magenta stage velvet
    pb.ellipse(cx, 16, 22, 8, '#de408c');    // spotlight velvet sheen!

    // Gold decorative fringe tassels along step edge
    for (let x = 14; x <= 64; x += 4) {
      const a = (x - cx) / 26;
      if (Math.abs(a) <= 0.96) {
        const yEdge = Math.round(17 + Math.sqrt(1 - a * a) * 11);
        pb.rect(x, yEdge, 2, 2, '#ffd859');
      }
    }
    // Inlaid golden sparkle diamond crest in exact center of dais
    pb.fillPoly([[cx, 13], [cx + 4, 16], [cx, 19], [cx - 4, 16]], '#ffd859');
    pb.fillPoly([[cx, 14], [cx + 2, 16], [cx, 18], [cx - 2, 16]], '#75e6ff');
    pb.set(cx, 15, '#ffffff');

    pb.outline('#3d1433');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: cy,
      colW: 0, colH: 0, decal: true, label: 'Velvet Boutique Fitting Dais'
    };
  }

  // D2. cb_triptych_mirror (66x64, shimmering pastel reflection!)
  function buildCbTriptychMirror() {
    const w = 66, h = 64;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 33, groundY = 60;
    drawShadow(ctx, cx, groundY + 1, 29, 4, 0.23);
    const pb = new PixelBuf(w, h);

    // Helper to draw a tall gilded mirror panel with pastel lavender-sky shimmer glass
    function paintMirrorPanel(x, y, pw, ph, arched) {
      // Ornate gold outer molding frame
      for (let py = y; py < y + ph; py++) {
        for (let px = x; px < x + pw; px++) {
          if (arched && py < y + 7) {
            const dx = (px - (x + (pw - 1) * 0.5)) / (pw * 0.52);
            const dy = (py - (y + 7)) / 7.2;
            if (dx * dx + dy * dy > 1.0) continue;
          }
          const isFrame = px < x + 3 || px >= x + pw - 3 || py >= y + ph - 3 ||
            (arched ? (py < y + 8 && Math.hypot((px - (x + (pw - 1) * 0.5)) / (pw * 0.52), (py - (y + 7)) / 7.2) > 0.72) : py < y + 3);
          if (isFrame) {
            const hi = px === x || py === y || (px === x + 1 && py < y + ph - 4);
            const sh = px >= x + pw - 2 || py >= y + ph - 2;
            pb.set(px, py, hi ? '#fff099' : (sh ? '#a6791b' : '#e6b83e'));
          } else {
            // Shimmering pastel lavender-blue mirror glass with crisp diagonal sheen stripes!
            const diag = (px - x) + (py - y);
            let gc = '#d9edff';
            if ((diag >= 12 && diag <= 16) || (diag >= 24 && diag <= 26)) gc = '#ffffff';
            else if (py > y + ph * 0.65) gc = '#e3d4fa';
            else if (py < y + ph * 0.30) gc = '#edf7ff';
            pb.set(px, py, gc);
          }
        }
      }
      // Subtle gilded bottom feet
      pb.rect(x + 1, y + ph, 3, 2, '#c99728');
      pb.rect(x + pw - 4, y + ph, 3, 2, '#9c7118');
    }

    // Left angled wing panel, Right angled wing panel, Tall arched Center panel!
    paintMirrorPanel(4, 12, 16, 46, false);
    paintMirrorPanel(46, 12, 16, 46, false);
    paintMirrorPanel(20, 7, 26, 51, true);

    // Ornate golden rococo crown crest & sapphire gem atop center arch!
    pb.ellipse(cx, 6, 7, 3.2, '#f0c446');
    pb.ellipse(cx, 5, 5, 2, '#fff099');
    pb.fillPoly([[cx, 3], [cx + 2, 5], [cx, 7], [cx - 2, 5]], '#59d6ff');
    pb.set(cx, 4, '#ffffff');
    // Brass panel hinges
    pb.rect(19, 22, 2, 3, '#b88524'); pb.rect(19, 44, 2, 3, '#b88524');
    pb.rect(45, 22, 2, 3, '#b88524'); pb.rect(45, 44, 2, 3, '#b88524');

    pb.outline('#47254a');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const shimmer = buildSparklePatch({
      points: [
        { x: 28, y: 18, col: '#ffffff', big: true,  offset: 0 },
        { x: 11, y: 26, col: '#b8e8ff', big: false, offset: 4 },
        { x: 54, y: 30, col: '#f2c9ff', big: false, offset: 8 }
      ],
      frames: 12, fps: 4, desync: true
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 58, colH: 14,
      animPatches: [shimmer],
      label: 'Gilded Triptych Dressmaker Mirror'
    };
  }

  // Shared mannequin base helper (28x52)
  function buildBoutiqueMannequin(opts) {
    const w = 28, h = 52;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 14, groundY = 48;
    drawShadow(ctx, cx, groundY + 1, 9, 3, 0.22);
    const pb = new PixelBuf(w, h);

    // Turned carved oak tripod dress-form stand (y: 34..48)
    pb.rect(cx - 1, 34, 2, 12, '#8c5a30');
    pb.rect(cx - 1, 34, 1, 12, '#c28850');
    pb.line(cx, 44, 7, 48, '#734522', 2);
    pb.line(cx, 44, 21, 48, '#5e361a', 2);
    pb.rect(cx - 1, 45, 2, 4, '#6e401d');

    // Cream linen mannequin neck & golden crown finial on top!
    pb.rect(cx - 2, 9, 4, 4, '#f0e2c9');
    pb.rect(cx - 2, 7, 4, 2, '#e6b83e');
    pb.rect(cx - 1, 5, 2, 2, '#fff099');

    // Sculpted mannequin bodice & sweeping flared ballgown skirt (y: 12..40)
    // Upper fitted bodice
    pb.ellipse(cx, 16, 5.2, 4.5, opts.mid);
    pb.ellipse(cx - 1, 15, 3.2, 3, opts.hi);
    // Cinched gold waist sash
    pb.rect(cx - 4, 20, 8, 2, opts.trim);
    pb.rect(cx - 3, 20, 6, 1, '#fff3a6');
    // Flowing bell ballgown skirt (y: 22..40)
    for (let y = 22; y <= 40; y++) {
      const f = (y - 22) / 18;
      const hw = Math.round(4.5 + Math.pow(f, 0.78) * 6.5);
      for (let x = cx - hw; x <= cx + hw; x++) {
        const fold = Math.sin((x - cx) * 0.95);
        let col = fold > 0.35 ? opts.hi : (fold < -0.4 ? opts.sh : opts.mid);
        if (x > cx + hw - 2) col = opts.sh;
        if (y >= 38) col = opts.trim; // gleaming gold/lace hem border!
        if (y === 37 && ((x - cx) % 3 === 0)) col = opts.accent;
        pb.set(x, y, col);
      }
    }
    // Optional royal velvet cape & gem brooch!
    if (opts.cape) {
      pb.fillPoly([[cx - 5, 13], [cx - 10, 34], [cx - 5, 35]], opts.cape);
      pb.fillPoly([[cx + 5, 13], [cx + 10, 34], [cx + 5, 35]], opts.capeSh);
    }
    // Sparkling brooch at neckline
    pb.rect(cx - 1, 14, 2, 2, opts.accent);
    pb.set(cx - 1, 14, '#ffffff');

    pb.outline('#3b1c47');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const res = {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12, label: opts.label
    };
    if (opts.sparkle) {
      res.animPatches = [buildSparklePatch({
        points: [
          { x: cx - 3, y: 26, col: '#9ef7ff', big: false, offset: 0 },
          { x: cx + 4, y: 32, col: '#ffe875', big: false, offset: 5 }
        ],
        frames: 12, fps: 4, desync: true
      })];
    }
    return res;
  }

  // D3. cb_mannequin_gala (28x52) — Grand Galloping Gala Teal & Gold Gown!
  function buildCbMannequinGala() {
    return buildBoutiqueMannequin({
      hi: '#8cf2e8', mid: '#38c7bd', sh: '#1f8a85',
      trim: '#f5cc4c', accent: '#ff70c0', sparkle: true,
      label: 'Grand Galloping Gala Gown Mannequin'
    });
  }

  // D4. cb_mannequin_violet (28x52) — Violet & Ruby Velvet Cape Gown!
  function buildCbMannequinViolet() {
    return buildBoutiqueMannequin({
      hi: '#c48cf0', mid: '#8c47c9', sh: '#5c268f',
      trim: '#ffd859', accent: '#75e6ff',
      cape: '#c92e68', capeSh: '#8c1b45',
      label: 'Violet & Ruby Cape Gown Mannequin'
    });
  }

  // D5. cb_sewing_desk (60x44)
  function buildCbSewingDesk() {
    const w = 60, h = 44;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 30, groundY = 40;
    drawShadow(ctx, cx, groundY + 1, 27, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Ornate ivory & gold cabriole legs + scrolled drawer apron (y: 20..40)
    pb.rect(7, 25, 4, 15, '#e8d8eb'); pb.rect(7, 25, 1, 15, '#ffffff');
    pb.rect(49, 25, 4, 15, '#c7b0cc');
    pb.rect(7, 38, 4, 2, '#e6b83e'); pb.rect(49, 38, 4, 2, '#c99728'); // gold claw feet
    bevelRect(pb, 6, 22, 48, 7, '#ffffff', '#f2e6f5', '#c4adc9');
    // Two gold-handled drawers
    bevelRect(pb, 10, 24, 17, 4, '#fff7ff', '#e6d5eb', '#b89ec0');
    pb.rect(17, 25, 3, 2, '#ffd859');
    bevelRect(pb, 33, 24, 17, 4, '#fff7ff', '#e6d5eb', '#b89ec0');
    pb.rect(40, 25, 3, 2, '#ffd859');

    // Ivory tabletop with gold trim edge (y: 14..22)
    bevelRect(pb, 4, 15, 52, 8, '#ffffff', '#f5ebf7', '#d4bed9');
    pb.rect(4, 22, 52, 1, '#e6b83e');

    // Flowing turquoise silk fabric being sewn, draping over left front edge!
    pb.fillPoly([[11, 17], [25, 17], [23, 29], [9, 27]], '#45d4c8');
    pb.fillPoly([[12, 17], [18, 17], [16, 26], [11, 25]], '#8cf7ed');
    pb.line(23, 18, 22, 28, '#23948c', 1);

    // Vintage Gleaming Golden Sewing Machine with crisp bronze inner definition! (center-left: x=17..35, y=6..19)
    pb.rect(16, 15, 19, 5, '#7a5216'); // crisp shadow/rim under bed plate
    bevelRect(pb, 17, 16, 17, 3, '#fff099', '#e6b83e', '#9c7118'); // bed plate
    pb.rect(27, 6, 7, 11, '#7a5216');
    bevelRect(pb, 28, 7, 5, 10, '#fff099', '#d9a42e', '#8f6514');  // vertical column
    pb.rect(18, 6, 15, 6, '#7a5216');
    bevelRect(pb, 19, 7, 13, 4, '#fff5b8', '#e6b83e', '#a6791b');  // horizontal arm
    pb.rect(19, 11, 3, 4, '#c99728'); // needle head
    pb.rect(20, 15, 1, 2, '#75d6ff'); // shiny steel needle!
    pb.ellipse(34, 10, 2.5, 2.5, '#8f6514'); pb.ellipse(34, 10, 1.6, 1.6, '#fff099'); // hand wheel
    // Spool of magenta thread atop machine
    pb.rect(26, 4, 3, 3, '#e63e9c'); pb.set(27, 4, '#ff94d2');

    // Right: Tomato red pincushion with shiny pearl pins + yellow measuring tape!
    pb.ellipse(41, 17, 3.2, 2.5, '#e63956');
    pb.set(40, 16, '#ff94a6');
    pb.set(39, 14, '#ffffff'); pb.set(42, 13, '#75e6ff'); pb.set(43, 15, '#ffe354');
    // Curled golden tailor's measuring tape draping off right edge
    pb.bezierBranch(45, 18, 52, 19, 53, 28, 1.1, 1.0, (x, y, t) => ((Math.floor(t * 14) % 2 === 0) ? '#ffe354' : '#cfa021'));

    pb.outline('#3d1c47');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 54, colH: 20, label: 'Gilded Boutique Sewing Desk'
    };
  }

  // D6. cb_fabric_shelf (54x64)
  function buildCbFabricShelf() {
    const w = 54, h = 64;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 27, groundY = 60;
    drawShadow(ctx, cx, groundY + 1, 24, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Tall ivory & gold-molded boutique armoire cabinet (y: 6..60)
    bevelRect(pb, 4, 8, 46, 52, '#ffffff', '#efe3f5', '#c2abc9');
    // Ornate curved gold crown pediment at top!
    bevelRect(pb, 3, 5, 48, 4, '#fff099', '#e6b83e', '#9c7118');
    pb.ellipse(cx, 5, 8, 3, '#ffe073');
    pb.set(cx, 4, '#75e6ff');

    // 3 shelves packed with colorful rolled silk fabric bolts + sparkling gem trays!
    const boltPals = [
      ['#75e8dc', '#38bfb3', '#218c84'], // turquoise silk
      ['#ff8cc8', '#e6479c', '#a8226b'], // magenta silk
      ['#c994ff', '#9454db', '#632aa3'], // royal violet
      ['#ffe880', '#e6b83e', '#a6791b'], // gold brocade
      ['#ff9980', '#e65c47', '#a83324'], // coral satin
      ['#99d9ff', '#4da6e6', '#2870b0']  // sky chiffon
    ];
    // Shelf 1 (y: 11..23): standing & stacked silk bolts
    pb.rect(8, 11, 38, 12, '#694a78');
    for (let i = 0; i < 6; i++) {
      const p = boltPals[i];
      const bx = 10 + i * 6;
      pb.rect(bx, 13, 5, 10, p[1]);
      pb.rect(bx, 13, 1, 10, p[0]);
      pb.rect(bx + 4, 13, 1, 10, p[2]);
      pb.ellipse(bx + 2, 13, 2, 1, p[0]); // rolled bolt top
      pb.set(bx + 2, 13, '#ffffff');
    }
    bevelRect(pb, 7, 23, 40, 3, '#fff099', '#e6b83e', '#a6791b');

    // Shelf 2 (y: 26..38): horizontal stacked bolts + ribbon spools
    pb.rect(8, 26, 38, 12, '#694a78');
    pb.rect(10, 34, 18, 4, '#e6479c'); pb.rect(10, 34, 18, 1, '#ff99d0'); pb.ellipse(27, 36, 1.5, 2, '#ffd4ec');
    pb.rect(11, 30, 16, 4, '#4da6e6'); pb.rect(11, 30, 16, 1, '#a8deff'); pb.ellipse(26, 32, 1.5, 2, '#e0f7ff');
    pb.rect(12, 27, 14, 3, '#e6b83e'); pb.rect(12, 27, 14, 1, '#fff29e');
    // Colorful ribbon spools on right
    pb.rect(32, 32, 5, 6, '#38bfb3'); pb.rect(31, 32, 7, 1, '#ffd859'); pb.rect(31, 37, 7, 1, '#ffd859');
    pb.rect(39, 33, 5, 5, '#9454db'); pb.rect(38, 33, 7, 1, '#ffd859'); pb.rect(38, 37, 7, 1, '#ffd859');
    bevelRect(pb, 7, 38, 40, 3, '#fff099', '#e6b83e', '#a6791b');

    // Shelf 3 (y: 41..52): plush velvet trays of sparkling blue diamonds & rubies!
    pb.rect(8, 41, 38, 11, '#694a78');
    // Left velvet gem tray
    bevelRect(pb, 10, 46, 16, 6, '#b83278', '#8c1d57', '#590f36');
    pb.fillPoly([[14, 45], [16, 47], [14, 49], [12, 47]], '#59d6ff'); pb.set(14, 46, '#ffffff');
    pb.fillPoly([[21, 45], [23, 47], [21, 49], [19, 47]], '#59d6ff'); pb.set(21, 46, '#ffffff');
    // Right velvet ruby/emerald tray
    bevelRect(pb, 29, 46, 15, 6, '#b83278', '#8c1d57', '#590f36');
    pb.fillPoly([[33, 45], [35, 47], [33, 49], [31, 47]], '#ff4d80'); pb.set(33, 46, '#ffffff');
    pb.fillPoly([[40, 45], [42, 47], [40, 49], [38, 47]], '#59e88c'); pb.set(40, 46, '#ffffff');
    bevelRect(pb, 7, 52, 40, 3, '#fff099', '#e6b83e', '#a6791b');

    // Lower closed ivory plinth base with gold scroll
    bevelRect(pb, 4, 55, 46, 5, '#ffffff', '#e6d5eb', '#b096ba');
    pb.rect(14, 57, 26, 1, '#e6b83e');

    pb.outline('#3d1c47');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 48, colH: 16, label: 'Silk Fabric & Gem Cabinet'
    };
  }

  // D7. cb_fainting_couch (70x38, 2 seats!) — Iconic Rarity Fainting Couch (Divan)!
  function buildCbFaintingCouch() {
    const w = 70, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 35, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 31, 4.5, 0.25);
    const pb = new PixelBuf(w, h);

    // 4 curved gilded cabriole sofa feet
    pb.rect(9, 30, 4, 4, '#d9a42e'); pb.rect(9, 30, 1, 4, '#fff099');
    pb.rect(57, 30, 4, 4, '#c48f21');
    pb.rect(20, 31, 3, 3, '#9c7118');
    pb.rect(47, 31, 3, 3, '#9c7118');

    // Iconic asymmetrical swooping gilded wooden backrest! (high scroll on LEFT, sloping down to RIGHT!)
    for (let x = 6; x <= 60; x++) {
      const u = (x - 6) / 54;
      // Classic Victorian chaise longue S-curve: high at left (y=5), gently swooping down to right (y=19)
      const topY = Math.round(6 + Math.pow(u, 1.35) * 14 - Math.sin(u * Math.PI) * 3.5);
      for (let y = topY; y <= 25; y++) {
        let col = '#b32874'; // lush magenta velvet
        if (y <= topY + 2) col = y === topY ? '#fff099' : '#e6b83e'; // ornate gold crest rail!
        else if (y < topY + 5) col = '#de479c';
        else if (y > 22) col = '#7d164e';
        pb.set(x, y, col);
      }
    }
    // Deep diamond button-tufting along velvet backrest!
    for (let tx = 14; tx <= 46; tx += 8) {
      const ty = Math.round(13 + (tx - 14) * 0.16);
      pb.set(tx, ty, '#691242');
      pb.set(tx, ty - 1, '#ff78c4');
    }

    // Rolled dramatic scrolled left bolster arm (x: 4..14, y: 12..28)
    pb.ellipse(9, 17, 5, 5, '#d93d91');
    pb.ellipse(8, 16, 3.2, 3.2, '#ff78c4');
    pb.ellipse(9, 17, 2, 2, '#f0c446'); // gold spiral button hub!
    // Low rolled right foot scroll (x: 57..65, y: 18..28)
    pb.ellipse(61, 21, 4.5, 4.2, '#b32874');
    pb.ellipse(60, 20, 2.8, 2.5, '#de479c');
    pb.set(61, 21, '#ffd859');

    // Plush long tufted velvet divan seat cushion + crisp backrest crease! (x: 11..59, y: 20..28)
    pb.rect(12, 19, 46, 1, '#6b1242'); // crisp seat-back shadow seam!
    bevelRect(pb, 11, 20, 48, 8, '#f063b0', '#c73282', '#871b55');
    // Plush lilac-violet silk throw pillow resting against the high left bolster!
    drawPillow(pb, 12, 14, 11, 8, '#e8c4ff', '#b578eb', '#7c42b3', '#52227a');
    pb.set(17, 17, '#ffd859'); // gold tassel button

    // Carved gilded lower apron frame with center scallop medallion
    bevelRect(pb, 7, 27, 56, 4, '#fff099', '#e6b83e', '#9c7118');
    pb.ellipse(cx, 30, 5, 2.2, '#ffd859');
    pb.set(cx, 30, '#75e6ff');

    pb.outline('#3d1433');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 62, colH: 20,
      seats: [
        { dx: -12, dy: -8, lift: 6 },
        { dx: 12,  dy: -8, lift: 6 }
      ],
      label: "Rarity's Fainting Couch (Divan)"
    };
  }

  // D8. cb_rarity_bed (66x54, seats)
  function buildCbRarityBed() {
    const w = 66, h = 54;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 33, groundY = 50;
    drawShadow(ctx, cx, groundY + 1, 30, 4.5, 0.25);
    const pb = new PixelBuf(w, h);

    // Lavish Golden Crown Canopy at very top! (y: 2..13)
    bevelRect(pb, 18, 4, 30, 5, '#fff099', '#e6b83e', '#9c7118');
    // Crown spikes + blue diamonds!
    for (const sx of [21, 27, 33, 39, 45]) {
      pb.rect(sx - 1, 2, 2, 3, '#ffe073');
      pb.set(sx, 2, '#ffffff');
    }
    pb.set(cx, 6, '#59d6ff'); pb.set(24, 6, '#ff6ec0'); pb.set(42, 6, '#59d6ff');

    // Graceful curved sheer lavender silk canopy swags cascading down left & right sides!
    pb.bezierBranch(21, 8, 10, 12, 8, 28, 3.0, 3.4, (x, y, t, side) => side > 0 ? '#f2e3ff' : '#c9a6ed');
    pb.bezierBranch(8, 28, 7, 37, 9, 45, 2.6, 3.8, (x, y, t, side) => side > 0 ? '#ebdaff' : '#b88ee3');
    pb.bezierBranch(45, 8, 56, 12, 58, 28, 3.0, 3.4, (x, y, t, side) => side > 0 ? '#e3ccfa' : '#b082de');
    pb.bezierBranch(58, 28, 59, 37, 57, 45, 2.6, 3.8, (x, y, t, side) => side > 0 ? '#d9bef5' : '#9e6ed1');
    // Golden curtain tie-backs
    pb.rect(5, 27, 7, 2, '#ffd859');
    pb.rect(54, 27, 7, 2, '#ffd859');

    // Tall diamond-tufted royal violet velvet headboard (x: 13..53, y: 14..29)
    bevelRect(pb, 13, 15, 40, 14, '#fff099', '#e6b83e', '#9c7118'); // gold outer frame
    bevelRect(pb, 15, 17, 36, 11, '#b06be0', '#8742bd', '#5b248a'); // violet velvet
    for (let tx = 20; tx <= 46; tx += 6) {
      pb.set(tx, 21, '#501e78'); pb.set(tx, 20, '#d9b3ff');
    }

    // Plump ivory satin pillows with gold trim
    drawPillow(pb, 15, 22, 16, 8, '#ffffff', '#f5ebf7', '#cbb8d9');
    drawPillow(pb, 35, 22, 16, 8, '#ffffff', '#f5ebf7', '#cbb8d9');

    // Opulent royal violet & magenta satin duvet with gold border (y: 29..47)
    bevelRect(pb, 10, 29, 46, 17, '#c773e8', '#943ec2', '#61218c');
    pb.rect(10, 29, 46, 3, '#fff7ff'); // silk sheet fold
    // Diagonal diamond quilt stitch + 3 blue diamond emblem!
    pb.rect(12, 42, 42, 2, '#ffd859');
    pb.fillPoly([[cx, 34], [cx + 3, 37], [cx, 40], [cx - 3, 37]], '#59d6ff');
    pb.set(cx, 35, '#ffffff');
    pb.fillPoly([[cx - 9, 36], [cx - 7, 38], [cx - 9, 40], [cx - 11, 38]], '#75e6ff');
    pb.fillPoly([[cx + 9, 36], [cx + 11, 38], [cx + 9, 40], [cx + 7, 38]], '#75e6ff');

    // Gilded front footboard rail & posts
    bevelRect(pb, 8, 45, 50, 4, '#fff099', '#e6b83e', '#9c7118');
    pb.rect(8, 47, 4, 3, '#9c7118'); pb.rect(54, 47, 4, 3, '#9c7118');

    pb.outline('#3b1847');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 58, colH: 28,
      seats: [{ dx: 0, dy: -12, lift: 7 }],
      label: "Rarity's Royal Crown Canopy Bed"
    };
  }

  // D9. cb_gem_vanity (50x52, glowPoints + sparkle)
  function buildCbGemVanity() {
    const w = 50, h = 52;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 25, groundY = 48;
    drawShadow(ctx, cx, groundY + 1, 22, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Tall ornate gilded oval vanity mirror (y: 4..29)
    pb.ellipse(cx, 17, 13, 12, '#e6b83e');
    pb.ellipse(cx - 1, 16, 12, 11, '#fff099');
    pb.ellipse(cx, 17, 10, 9.5, '#dcf2ff');
    // Diagonal glassy shimmer & warm side vanity sconces!
    pb.line(18, 22, 29, 11, '#ffffff', 2);
    pb.line(22, 24, 32, 14, '#edf8ff', 1);
    // Warm glowing vanity light bulbs left & right of mirror!
    for (const lx of [10, 40]) {
      pb.rect(lx - 1, 17, 2, 4, '#d9a42e');
      pb.ellipse(lx, 15, 2.5, 2.5, '#ffe878');
      pb.set(lx, 14, '#ffffff');
    }
    // Crown finial on top of oval mirror
    pb.ellipse(cx, 4, 4, 2, '#ffd859');
    pb.set(cx, 4, '#59d6ff');

    // Ivory vanity desk body & cabriole legs (y: 28..48)
    pb.rect(7, 36, 4, 12, '#ebe0f0'); pb.rect(7, 36, 1, 12, '#ffffff');
    pb.rect(39, 36, 4, 12, '#c4b0cc');
    bevelRect(pb, 5, 29, 40, 8, '#ffffff', '#f2e6f5', '#c2abc9');
    // 3 scalloped drawers with gold pulls
    bevelRect(pb, 8, 32, 10, 4, '#fff7ff', '#e3d1e8', '#b096ba'); pb.rect(12, 33, 2, 1, '#ffd859');
    bevelRect(pb, 20, 32, 10, 4, '#fff7ff', '#e3d1e8', '#b096ba'); pb.rect(24, 33, 2, 1, '#ffd859');
    bevelRect(pb, 32, 32, 10, 4, '#fff7ff', '#e3d1e8', '#b096ba'); pb.rect(36, 33, 2, 1, '#ffd859');

    // Tabletop treasures: perfume atomizer, powder puff & sparkling gems!
    // Pink crystal perfume bottle + squeeze bulb
    pb.rect(9, 25, 4, 4, '#ff85c2'); pb.set(10, 26, '#ffffff');
    pb.rect(10, 23, 2, 2, '#ffd859'); pb.set(13, 24, '#e63e9c');
    // Fluffy pink powder puff jar
    pb.ellipse(18, 27, 3, 2, '#ffc2e2'); pb.set(17, 26, '#ffffff');
    // Sparkling cyan & magenta gems on right!
    pb.fillPoly([[33, 25], [36, 27], [33, 29], [30, 27]], '#59d6ff'); pb.set(33, 26, '#ffffff');
    pb.fillPoly([[39, 26], [41, 27], [39, 29], [37, 27]], '#ff54a8'); pb.set(39, 26, '#ffffff');

    pb.outline('#3d1c47');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const sparkle = buildSparklePatch({
      points: [
        { x: 33, y: 25, col: '#9ef2ff', big: false, offset: 0 },
        { x: 25, y: 12, col: '#ffffff', big: false, offset: 4 },
        { x: 39, y: 25, col: '#ff9ed4', big: false, offset: 8 }
      ],
      frames: 12, fps: 4, desync: true
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 44, colH: 18,
      animPatches: [sparkle],
      glowPoints: [
        { x: 10, y: 15, r: 34, color: '255, 226, 156', strength: 0.75, flicker: false },
        { x: 40, y: 15, r: 34, color: '255, 226, 156', strength: 0.75, flicker: false }
      ],
      label: 'Gilded Gem Vanity Table'
    };
  }

  // D10. pet_opalescence (28x26, animated tail flick & grumpy blink!)
  function buildPetOpalescence() {
    const w = 28, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 14, groundY = 22;
    drawShadow(ctx, cx, groundY + 1, 12, 3.5, 0.23);
    const pb = new PixelBuf(w, h);

    // Plush tufted plum-magenta velvet cat pillow with gold corner tassels!
    pb.ellipse(cx, 18, 11.5, 4.5, '#781b52');
    pb.ellipse(cx, 16, 11.5, 4.2, '#b32d7d');
    pb.ellipse(cx, 15, 9.5, 3, '#d44c9e');
    // 4 little gold corner tassels
    pb.rect(3, 18, 2, 2, '#ffd859');
    pb.rect(23, 18, 2, 2, '#ffd859');

    // Fluffy white Persian cat Opalescence lounging imperiously! (y: 5..17)
    // Voluminous snowy-white fur loaf & fluffy chest ruff
    pb.ellipse(15, 13, 6.2, 4.2, '#e6eef7');
    pb.ellipse(14, 12, 5.5, 3.6, '#ffffff');
    // Round flat-faced Persian head on left-center (cx=11, cy=9)
    pb.ellipse(11, 9, 4.5, 3.8, '#ffffff');
    pb.ellipse(11, 10, 4.2, 2.8, '#f0f5fa');
    // Cute triangular white cat ears with pink insides
    pb.fillPoly([[7, 7], [8, 3], [10, 6]], '#ffffff'); pb.set(8, 5, '#ff99cc');
    pb.fillPoly([[12, 6], [14, 3], [15, 7]], '#ffffff'); pb.set(14, 5, '#ff99cc');
    // Signature pink satin bow between ears!
    pb.rect(9, 4, 5, 2, '#ff63b3');
    pb.set(11, 5, '#ffd4ea');
    // Tiny pink cat nose & grumpy half-lidded icy-cyan eyes!
    pb.set(11, 10, '#ff85b8');
    pb.rect(8, 8, 2, 2, '#73d9cc'); pb.rect(8, 8, 2, 1, '#c9d4e6'); // half-lidded grumpy brow!
    pb.rect(12, 8, 2, 2, '#73d9cc'); pb.rect(12, 8, 2, 1, '#c9d4e6');
    // Cute tucked white front paws
    pb.rect(8, 14, 3, 2, '#ffffff'); pb.rect(12, 14, 3, 2, '#ffffff');

    pb.outline('#3d1c47');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Animated fluffy white Persian tail flicking + grumpy blink (ZERO dark seam over Opal's body or eyes!)
    const tailFrames = [];
    for (let f = 0; f < 10; f++) {
      const tpb = new PixelBuf(11, 13);
      // Local offset x=17, y=3 -> world (17..27, 3..15)
      const flick = (f === 2 || f === 3) ? -2 : ((f === 4) ? -1 : 0);
      tpb.bezierBranch(2, 10, 6, 7 + flick, 7 + (flick < 0 ? 1 : 0), 4 + flick, 2.2, 1.5, (x, y, t, side) => {
        return side > 0 ? '#ffffff' : '#dce6f2';
      });
      tpb.outline('#3d1c47');
      // Blend tail attachment seamlessly into Opal's snowy back (remove inner seam on left edge)
      for (let py = 8; py <= 11; py++) {
        for (let px = 0; px <= 2; px++) {
          if (tpb.get(px, py) === '#3d1c47') tpb.set(px, py, null);
        }
      }
      tpb.ellipse(2, 10, 1.6, 1.4, '#ffffff');
      tailFrames.push(tpb.toCanvas());
    }
    const blinkPatch = buildBlinkPatch({
      x: 7, y: 7, w: 8, h: 4, fps: 5, holdFrames: 10,
      openFn: (epb) => {
        epb.rect(1, 1, 2, 2, '#62cfc2'); epb.rect(1, 1, 2, 1, '#c4cee0');
        epb.rect(5, 1, 2, 2, '#62cfc2'); epb.rect(5, 1, 2, 1, '#c4cee0');
      },
      blinkFn: (epb) => {
        epb.rect(1, 1, 2, 2, '#ffffff'); epb.rect(1, 2, 2, 1, '#8c6996');
        epb.rect(5, 1, 2, 2, '#ffffff'); epb.rect(5, 2, 2, 1, '#8c6996');
      }
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 18, colH: 12,
      animPatches: [
        { x: 17, y: 3, frames: tailFrames, fps: 5, desync: true },
        blinkPatch
      ],
      label: 'Opalescence on Velvet Cushion'
    };
  }

  // ===========================================================================
  // SECTION E: 4. SWEET APPLE ACRES FARMHOUSE — APPLEJACK (10 SPRITES)
  // ===========================================================================

  // E1. aj_dining_table (114x52) — Iconic long country oak Apple Family Dining Table!
  function buildAjDiningTable() {
    const w = 114, h = 52;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 57, groundY = 48;
    drawShadow(ctx, cx, groundY + 1, 53, 5.5, 0.25);
    const pb = new PixelBuf(w, h);
    const oak = { hi: '#d49d63', mid: '#ab703c', sh: '#784922', seam: '#633818', grain: '#945d30' };

    // Heavy trestle farmhouse oak legs & long bottom stretcher beam (y: 32..48)
    bevelRect(pb, 12, 32, 7, 16, '#c78c52', '#8f592c', '#5e3517');
    bevelRect(pb, 95, 32, 7, 16, '#b87d46', '#804d24', '#542e13');
    bevelRect(pb, 18, 41, 78, 4, '#b87d46', '#8a552a', '#593215');
    // Tabletop apron
    bevelRect(pb, 7, 29, 100, 6, '#b87d46', '#875329', '#593215');

    // Expansive country oak plank tabletop (x: 4..109, y: 12..30)
    fillWood(pb, 4, 12, 106, 18, oak, false);
    pb.rect(4, 12, 106, 2, '#e3b278'); // sunlit top bevel
    pb.rect(4, 28, 106, 2, '#6e401d'); // front thick slab lip

    // Cozy red-and-cream gingham table runner down the middle! (x: 10..103, y: 18..25)
    for (let y = 18; y <= 24; y++) {
      for (let x = 10; x <= 103; x++) {
        const chk = ((x >> 1) + (y >> 1)) % 2 === 0;
        pb.set(x, y, chk ? '#d94545' : '#fff2e0');
      }
    }
    pb.rect(10, 18, 94, 1, '#f7e5c8');
    pb.rect(10, 24, 94, 1, '#a32929');

    // === APPLE FAMILY FEAST ON THE TABLE! ===
    // 1. Two steaming golden-crust lattice Apple Pies! (x=24 & x=86)
    for (const px of [24, 86]) {
      pb.ellipse(px, 21, 9, 4.2, '#b86e28');
      pb.ellipse(px, 20, 8, 3.4, '#ebb054');
      // Lattice crust criss-cross lines
      pb.line(px - 5, 19, px + 5, 19, '#c77c2e', 1);
      pb.line(px - 4, 21, px + 4, 21, '#c77c2e', 1);
      pb.rect(px - 2, 18, 1, 4, '#c77c2e'); pb.rect(px + 2, 18, 1, 4, '#c77c2e');
      pb.set(px - 3, 19, '#fff0b3');
    }

    // 2. Centerpiece: Glass Apple-Cider Pitcher + glowing amber cider + 3 wooden mugs!
    pb.rect(54, 10, 7, 11, '#d9f2ff');
    pb.rect(55, 13, 5, 7, '#e68c2e'); // golden cider inside!
    pb.rect(55, 12, 5, 1, '#fff5db'); // frothy cider foam!
    pb.rect(56, 13, 1, 6, '#ffd478'); // glass glint
    pb.rect(61, 12, 2, 5, '#bfe6f7'); // handle
    // Wooden cider mugs flanking the pitcher
    for (const mx of [45, 65, 72]) {
      pb.rect(mx, 16, 4, 5, '#9c6030');
      pb.rect(mx, 16, 4, 1, '#fff2cf'); // frothy foam top
      pb.set(mx + 4, 18, '#7a4720');
    }

    // 3. Big wooden harvest bowl brimming with shiny red apples! (x=37)
    pb.ellipse(37, 22, 6, 3, '#7d4a26');
    const bowlApples = [[34, 19], [37, 18], [40, 19], [36, 20], [39, 20]];
    for (const [ax, ay] of bowlApples) {
      pb.ellipse(ax, ay, 2.2, 2, '#d92638');
      pb.set(ax - 1, ay - 1, '#ff949e');
    }
    pb.set(37, 16, '#5ca847');

    // 4. Porcelain place-setting plates along front & back edges!
    for (const plx of [14, 40, 68, 98]) {
      pb.ellipse(plx, 26, 4.5, 1.8, '#ffffff');
      pb.ellipse(plx, 26, 2.8, 1, '#e6edf5');
    }
    for (const plx of [16, 44, 72, 96]) {
      pb.ellipse(plx, 15, 4.2, 1.6, '#ffffff');
      pb.ellipse(plx, 15, 2.5, 0.9, '#e6edf5');
    }

    pb.outline('#3d2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Subtle rising steam wisps above both warm apple pies!
    const steamFrames = [];
    for (let f = 0; f < 6; f++) {
      const { c: sc, ctx: sctx } = makeCanvas(80, 14);
      for (const lx of [10, 72]) {
        const sy = 10 - f;
        const sx = lx + ((f === 1 || f === 2) ? 1 : (f === 4 ? -1 : 0));
        sctx.fillStyle = f < 4 ? 'rgba(255,250,240,0.68)' : 'rgba(255,250,240,0.34)';
        sctx.fillRect(sx, sy, 1, 2);
        const f2 = (f + 3) % 6;
        sctx.fillStyle = f2 < 4 ? 'rgba(255,250,240,0.55)' : 'rgba(255,250,240,0.28)';
        sctx.fillRect(lx + 3 - ((f2 & 1) ? 1 : 0), 10 - f2, 1, 2);
      }
      steamFrames.push(sc);
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 104, colH: 26,
      animPatches: [{ x: 14, y: 6, frames: steamFrames, fps: 4, desync: true }],
      label: 'Apple Family Oak Dining Table'
    };
  }

  // E2. aj_wood_chair (22x28, seats)
  function buildAjWoodChair() {
    const w = 22, h = 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 11, groundY = 24;
    drawShadow(ctx, cx, groundY + 1, 7, 2.5, 0.22);
    const pb = new PixelBuf(w, h);

    // Sturdy rustic country oak legs + cross rung
    pb.rect(5, 17, 2, 7, '#8c562c');
    pb.rect(15, 17, 2, 7, '#6e401d');
    pb.rect(7, 19, 2, 5, '#6e401d');
    pb.rect(13, 19, 2, 5, '#593114');
    pb.rect(6, 21, 10, 1, '#7a4822');

    // Classic country ladder-back vertical stiles & 2 horizontal slats
    pb.rect(5, 4, 2, 13, '#b57b45'); pb.set(5, 4, '#d9a468');
    pb.rect(15, 4, 2, 13, '#8f592c'); pb.set(15, 4, '#c28850');
    bevelRect(pb, 7, 5, 8, 3, '#d49c61', '#a86e3c', '#734420');
    bevelRect(pb, 7, 10, 8, 3, '#c78c52', '#9c6335', '#693d1c');
    // Thick oak plank seat with subtle warm gingham seat pad
    bevelRect(pb, 4, 14, 14, 4, '#d9a468', '#ab703c', '#6e401d');
    pb.rect(6, 15, 10, 2, '#d94545');
    for (let x = 6; x < 16; x += 2) pb.set(x, 15, '#fff0d6');

    pb.outline('#3d2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12,
      seats: [{ dx: 0, dy: -6, lift: 5 }],
      label: 'Country Ladder-Back Oak Chair'
    };
  }

  // E3. aj_kitchen_stove (54x58, animated fire + steam + glowPoints)
  function buildAjKitchenStove() {
    const w = 54, h = 58;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 27, groundY = 54;
    drawShadow(ctx, cx, groundY + 1, 24, 4, 0.25);
    const pb = new PixelBuf(w, h);

    // Tall vertical matte-black cast-iron stovepipe chimney! (x: 34..42, y: 3..26)
    pb.rect(35, 3, 7, 23, '#3c404a');
    pb.rect(36, 3, 2, 23, '#5c6270');
    pb.rect(41, 3, 1, 23, '#252830');
    pb.rect(34, 12, 9, 2, '#757d8f'); // brass/steel collar band

    // Decorative cast-iron warming backsplash shelf (y: 16..27)
    bevelRect(pb, 7, 17, 29, 4, '#6b7280', '#424752', '#262930');
    pb.rect(9, 21, 2, 6, '#3c404a'); pb.rect(31, 21, 2, 6, '#3c404a');
    // Spice tins & copper ladle on backsplash shelf
    pb.rect(11, 13, 4, 4, '#d94545'); pb.rect(16, 14, 4, 3, '#e6b83e');
    pb.rect(22, 13, 4, 4, '#5ca847');

    // Main Vintage Cast-Iron Woodstove Body (x: 6..47, y: 26..51)
    bevelRect(pb, 5, 25, 44, 4, '#6e7685', '#424752', '#262930'); // heavy iron stovetop plate
    bevelRect(pb, 7, 29, 40, 22, '#525866', '#383c47', '#21242b');
    // Curved cabriole iron stove feet
    pb.rect(7, 50, 4, 4, '#383c47'); pb.rect(43, 50, 4, 4, '#252830');
    pb.rect(8, 50, 1, 3, '#6e7685');

    // Left: Glowing Firebox Window with iron grate bars! (x: 11..25, y: 32..44)
    bevelRect(pb, 10, 31, 16, 14, '#e6b83e', '#b88524', '#785210'); // brass door trim
    pb.rect(12, 33, 12, 10, '#471a15'); // firebox recess
    pb.rect(13, 40, 10, 3, '#ff6a24'); // hot glowing coals
    pb.rect(15, 33, 1, 10, '#2b2e36'); pb.rect(19, 33, 1, 10, '#2b2e36'); // grate bars

    // Right: Cast-iron baking oven door with brass handle & thermometer! (x: 28..44, y: 31..47)
    bevelRect(pb, 29, 32, 15, 15, '#687080', '#444957', '#262930');
    pb.rect(31, 34, 11, 2, '#ffd859'); // brass handle bar
    pb.ellipse(36, 40, 2.5, 2.5, '#e6b83e'); // brass temp dial
    pb.set(36, 40, '#fff7db');

    // Stovetop cookware: Simmering Apple-Butter Copper Pot (left) & Gleaming Copper Kettle (right)!
    // Apple-butter pot (x: 10..22, y: 19..26)
    pb.ellipse(16, 23, 5.5, 3.2, '#b85c2c');
    pb.rect(11, 20, 10, 5, '#d9763b');
    pb.rect(12, 20, 2, 4, '#f5a564');
    pb.ellipse(16, 20, 5, 1.8, '#8f3024'); // rich spiced apple butter bubbling inside!
    pb.set(15, 20, '#d9573b');
    // Copper tea kettle (x: 24..33, y: 19..26)
    pb.ellipse(28, 23, 4, 3, '#cf6e36');
    pb.ellipse(27, 22, 2.2, 1.8, '#f5a86c');
    pb.rect(26, 18, 4, 1, '#544a45'); // handle arch
    pb.line(31, 22, 34, 20, '#cf6e36', 1); // spout

    pb.outline('#1f2026');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const fireboxFlame = buildFlamePatch({
      cx: 18, baseY: 42, rx: 3.4, ry: 3.8, frames: 6, fps: 9,
      outerCol: '#ff5c24', midCol: '#ffd047', coreCol: '#ffffff', desync: true
    });
    // Rising steam from simmering apple-butter pot
    const steamFrames = [];
    for (let f = 0; f < 6; f++) {
      const { c: sc, ctx: sctx } = makeCanvas(12, 10);
      const sy = 8 - f;
      sctx.fillStyle = f < 4 ? 'rgba(255,248,235,0.72)' : 'rgba(255,248,235,0.35)';
      sctx.fillRect(4 + ((f === 1 || f === 2) ? 1 : 0), sy, 1, 2);
      const f2 = (f + 3) % 6;
      sctx.fillRect(7 - ((f2 & 1) ? 1 : 0), 8 - f2, 1, 2);
      steamFrames.push(sc);
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 48, colH: 20,
      animPatches: [fireboxFlame, { x: 11, y: 10, frames: steamFrames, fps: 5, desync: true }],
      glowPoints: [{ x: 18, y: 38, r: 58, color: '255, 165, 84', strength: 0.95, flicker: true }],
      label: 'Cast-Iron Farmhouse Woodstove'
    };
  }

  // E4. aj_pantry_shelf (58x64)
  function buildAjPantryShelf() {
    const w = 58, h = 64;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 29, groundY = 60;
    drawShadow(ctx, cx, groundY + 1, 26, 4, 0.25);
    const pb = new PixelBuf(w, h);
    const oak = { hi: '#d49d63', mid: '#a86d3b', sh: '#734420', seam: '#5e3517', grain: '#915a2d' };

    // Rustic timber kitchen hutch body (y: 6..60)
    fillWood(pb, 5, 8, 48, 52, oak, false);
    // Scalloped farmhouse crown cornice at top!
    bevelRect(pb, 3, 5, 52, 4, '#e0ac70', '#b57b45', '#734420');
    for (let x = 6; x <= 49; x += 6) pb.rect(x, 9, 4, 1, '#9c6335');

    // Shelf 1 (y: 11..23): Red-checkered stoneware plates & amber apple-jam jars!
    pb.rect(8, 11, 42, 12, '#543018');
    // Standing country decorative plates on left
    for (const px of [13, 21]) {
      pb.ellipse(px, 17, 4, 4, '#fff7e8');
      pb.ellipse(px, 17, 2.5, 2.5, '#d94545');
      pb.set(px, 17, '#ffffff');
    }
    // 4 gleaming amber/red apple-jam jars with checkered cloth lids!
    for (let i = 0; i < 4; i++) {
      const jx = 28 + i * 5;
      pb.rect(jx, 16, 4, 7, i % 2 === 0 ? '#e67e28' : '#d93848');
      pb.rect(jx, 17, 1, 4, '#ffd480');
      pb.rect(jx, 15, 4, 2, '#fff0d6'); pb.set(jx + 1, 15, '#d94545');
    }
    bevelRect(pb, 7, 23, 44, 3, '#d9a468', '#a86e3c', '#6e401d');

    // Shelf 2 (y: 26..38): Stoneware apple-cider jugs & flour crocks!
    pb.rect(8, 26, 42, 12, '#543018');
    for (const cx2 of [13, 22]) {
      pb.ellipse(cx2, 34, 3.5, 4, '#d9c29e');
      pb.rect(cx2 - 1, 29, 3, 3, '#b8763e');
      pb.set(cx2 + 3, 31, '#b8763e'); // jug loop handle
      pb.set(cx2 - 1, 33, '#fff7e8');
    }
    // Stacked green & red apple bowls + golden honey jar
    pb.ellipse(34, 35, 5, 3, '#8c562c');
    pb.set(32, 33, '#e63946'); pb.set(34, 32, '#75cf54'); pb.set(36, 33, '#e63946');
    pb.rect(42, 31, 5, 7, '#f2b838'); pb.rect(43, 32, 1, 4, '#fff29e'); pb.rect(42, 30, 5, 1, '#c98847');
    bevelRect(pb, 6, 38, 46, 4, '#e0ac70', '#b57b45', '#6e401d');

    // Lower Pantry Cupboard: 2 doors + open basket bay brimming with red apples! (y: 42..59)
    bevelRect(pb, 8, 43, 18, 15, '#cfa06b', '#9c6335', '#633818');
    pb.rect(23, 49, 2, 2, '#ffd859'); // brass knob
    // Right open wicker apple-basket cubby
    pb.rect(29, 43, 20, 15, '#472814');
    // Wicker bushel basket overflowing with shiny Sweet Apple Acres apples!
    pb.rect(31, 50, 16, 8, '#c98e4d');
    for (let x = 32; x <= 46; x += 3) pb.rect(x, 51, 1, 6, '#8f5a2b');
    const apples = [[33, 49], [37, 48], [41, 48], [44, 49], [35, 46], [39, 46], [42, 47]];
    for (const [ax, ay] of apples) {
      pb.ellipse(ax, ay, 2.2, 2, '#db2839');
      pb.set(ax - 1, ay - 1, '#ff949e');
    }
    pb.set(39, 44, '#5ca847');

    pb.outline('#3d2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 52, colH: 16, label: 'Sweet Apple Pantry Hutch'
    };
  }

  // E5. aj_rocking_chair (34x36, seats) — Granny Smith's Cozy Rocking Chair!
  function buildAjRockingChair() {
    const w = 34, h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 17, groundY = 32;
    drawShadow(ctx, cx, groundY + 1, 14, 3.5, 0.23);
    const pb = new PixelBuf(w, h);

    // Curved wooden rockers along the bottom (y: 28..33)
    pb.bezierBranch(4, 29, 17, 34, 30, 29, 1.4, 1.4, (x, y, t, side) => side > 0 ? '#c78c52' : '#6e401d');

    // Turned legs rising from rockers to seat
    pb.rect(9, 22, 3, 9, '#8c562c'); pb.rect(9, 22, 1, 9, '#b87d46');
    pb.rect(22, 22, 3, 9, '#734420');

    // High curved farmhouse spindle backrest (y: 4..21)
    bevelRect(pb, 8, 4, 18, 4, '#d9a468', '#a86e3c', '#6e401d');
    pb.rect(8, 7, 2, 14, '#b57b45');
    pb.rect(24, 7, 2, 14, '#875329');
    for (const sx of [12, 16, 20]) pb.rect(sx, 8, 2, 12, '#a36b3b');

    // Draped Granny Smith lime-green & golden-orange knit granny-square blanket over backrest!
    pb.rect(14, 5, 11, 13, '#75bd52');
    for (let y = 6; y <= 16; y += 3) {
      for (let x = 15; x <= 23; x += 3) {
        pb.rect(x, y, 2, 2, ((x + y) % 2 === 0) ? '#f2ba42' : '#d95445');
      }
    }
    pb.rect(14, 17, 11, 1, '#fff0c4'); // knit fringe

    // Wide oak chair seat + curved wooden armrests
    bevelRect(pb, 6, 19, 22, 5, '#d9a468', '#a86e3c', '#6e401d');
    bevelRect(pb, 5, 15, 5, 3, '#d49c61', '#9c6335', '#693d1c');
    bevelRect(pb, 24, 15, 5, 3, '#c78c52', '#8f592c', '#5e3517');
    pb.rect(6, 17, 2, 4, '#8c562c'); pb.rect(26, 17, 2, 4, '#734420');

    pb.outline('#3d2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 26, colH: 18,
      seats: [{ dx: 0, dy: -8, lift: 6 }],
      label: "Granny Smith's Rocking Chair"
    };
  }

  // E6. aj_quilt_bed (62x48, seats) — Applejack's Patchwork Quilt Timber Bed!
  function buildAjQuiltBed() {
    const w = 62, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 31, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 28, 4.5, 0.24);
    const pb = new PixelBuf(w, h);

    // Sturdy country timber headboard & posts (y: 7..25)
    bevelRect(pb, 5, 7, 5, 36, '#cf965d', '#9c6335', '#633818');
    bevelRect(pb, 52, 7, 5, 36, '#c28850', '#8c562c', '#593114');
    bevelRect(pb, 9, 10, 44, 13, '#d49c61', '#a36a3a', '#6e401d');
    // Carved apple motif in center of oak headboard!
    pb.ellipse(cx, 15, 3, 2.5, '#d93848'); pb.set(cx, 12, '#5ca847');

    // Cream cotton pillows
    drawPillow(pb, 11, 17, 19, 8, '#ffffff', '#f5ebd8', '#ccb999');
    drawPillow(pb, 32, 17, 19, 8, '#ffffff', '#f5ebd8', '#ccb999');

    // Vibrant Red / Denim-Blue / Golden-Wheat Stitched Apple-Patchwork Quilt! (y: 24..40)
    const qCols = ['#d4423b', '#4d73b0', '#ebb242', '#649e4d'];
    for (let y = 26; y <= 39; y++) {
      for (let x = 9; x <= 52; x++) {
        const px = Math.floor((x - 9) / 11);
        const py = Math.floor((y - 26) / 7);
        const stitch = ((x - 9) % 11 === 0) || ((y - 26) % 7 === 0);
        let col = stitch ? (((x + y) % 2 === 0) ? '#fff5db' : '#734420') : qCols[(px + py * 2) % 4];
        if (y >= 38) col = '#783424';
        pb.set(x, y, col);
      }
    }
    // Crisp folded cream top sheet cuff
    pb.rect(9, 24, 44, 3, '#fff9eb');
    pb.rect(9, 26, 44, 1, '#decba8');
    // Cute stitched red apple icon on quilt center!
    pb.ellipse(cx, 32, 3.2, 2.8, '#e62e3d');
    pb.set(cx - 1, 31, '#ff949e');
    pb.set(cx + 1, 29, '#62c452');

    // Rustic timber footboard rail & low corner posts
    bevelRect(pb, 5, 38, 52, 5, '#cf965d', '#9c6335', '#633818');
    pb.rect(5, 42, 4, 2, '#593114'); pb.rect(53, 42, 4, 2, '#593114');

    pb.outline('#3d2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 54, colH: 28,
      seats: [{ dx: 0, dy: -10, lift: 7 }],
      label: 'Country Apple-Patchwork Quilt Bed'
    };
  }

  // E7. aj_ab_bed (50x42, seats) — Apple Bloom's Cute Smaller Timber Bed + Pink Bow Pillow!
  function buildAjAbBed() {
    const w = 50, h = 42;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 25, groundY = 38;
    drawShadow(ctx, cx, groundY + 1, 22, 4, 0.23);
    const pb = new PixelBuf(w, h);

    // Cute pale-honey country timber bedframe
    bevelRect(pb, 4, 6, 4, 31, '#e6b87a', '#ba8349', '#7d4f24');
    bevelRect(pb, 42, 6, 4, 31, '#d9a468', '#a8723b', '#70451d');
    bevelRect(pb, 8, 9, 34, 11, '#ebb97a', '#bd864c', '#7d4f24');
    pb.ellipse(6, 6, 2, 2, '#f5cc8c'); pb.ellipse(44, 6, 2, 2, '#f5cc8c');

    // Oversized Iconic Apple Bloom Bright Pink Bow Pillow! (y: 14..22)
    drawPillow(pb, 11, 15, 28, 7, '#fff7fa', '#ffe0ec', '#dba6bc');
    // Big cheerful magenta-pink ribbon bow right in the middle!
    pb.fillPoly([[cx - 2, 18], [cx - 8, 15], [cx - 8, 21]], '#ff4d8c');
    pb.fillPoly([[cx + 2, 18], [cx + 8, 15], [cx + 8, 21]], '#ff4d8c');
    pb.set(cx - 6, 17, '#ff9ec2'); pb.set(cx + 6, 17, '#ff9ec2');
    pb.rect(cx - 2, 16, 4, 4, '#d92b6b');
    pb.set(cx - 1, 17, '#ff9ec2');

    // Sunny butter-yellow farmhouse blanket with red gingham trim!
    bevelRect(pb, 8, 22, 34, 13, '#fff08a', '#ffd447', '#c9971c');
    pb.rect(8, 22, 34, 2, '#ffffff');
    // Red-and-white gingham lower cuff
    for (let x = 8; x < 42; x++) {
      pb.set(x, 32, (x % 2 === 0) ? '#e63e4d' : '#fff5f5');
      pb.set(x, 33, (x % 2 === 1) ? '#e63e4d' : '#fff5f5');
    }

    // Timber footboard
    bevelRect(pb, 4, 33, 42, 5, '#e6b87a', '#ba8349', '#7d4f24');

    pb.outline('#422614');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 44, colH: 24,
      seats: [{ dx: 0, dy: -9, lift: 6 }],
      label: "Apple Bloom's Bow-Pillow Bed"
    };
  }

  // E8. aj_family_portrait (44x36, wallProp/decal)
  function buildAjFamilyPortrait() {
    const w = 44, h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 34;
    const pb = new PixelBuf(w, h);

    // Ornate rustic golden-oak picture frame with corner rosettes
    bevelRect(pb, 2, 2, 40, 32, '#fff099', '#d9a42e', '#8c5f14');
    bevelRect(pb, 5, 5, 34, 26, '#8f5e16', '#f2ca52', '#ffe885');
    // Corner gold rosettes
    for (const [rx, ry] of [[3, 3], [39, 3], [3, 31], [39, 31]]) pb.rect(rx, ry, 2, 2, '#fff8c4');

    // Warm sunlit Sweet Apple Acres painted portrait canvas! (x: 7..36, y: 7..28)
    pb.rect(7, 7, 30, 14, '#9ee0ff');  // sunny sky
    pb.rect(7, 21, 30, 8, '#73c456');  // rolling green orchard hill
    // Background red apple tree on right
    pb.rect(31, 14, 3, 8, '#7d4a26');
    pb.ellipse(32, 12, 5, 4, '#4fa343');
    pb.set(30, 11, '#e63946'); pb.set(34, 12, '#e63946'); pb.set(32, 10, '#e63946');

    // Iconic 4 Apple Family silhouettes standing together smiling (with crisp contrast accents)!
    // 1. Big Mac (tall crimson stallion, golden mane + collar yoke, left)
    pb.rect(10, 17, 5, 8, '#c9303b'); pb.ellipse(12, 15, 2.5, 2.5, '#de3b46');
    pb.rect(10, 13, 4, 2, '#f5c242'); pb.rect(10, 18, 5, 1, '#8c562c'); // harness yoke!
    pb.set(13, 15, '#2b1b12');
    // 2. Granny Smith (sage-green mare, silver bun + scarf, mid-left)
    pb.rect(16, 19, 4, 6, '#87c45c'); pb.ellipse(18, 17, 2.2, 2.2, '#9ed973');
    pb.rect(16, 15, 3, 2, '#ffffff'); pb.rect(16, 20, 4, 1, '#e67e28'); // bandana
    pb.set(18, 17, '#2b1b12');
    // 3. Applejack (warm orange mare + iconic Stetson cowboy hat!, mid-right)
    pb.rect(21, 18, 4, 7, '#e88b31'); pb.ellipse(23, 16, 2.2, 2.2, '#ffa245');
    pb.rect(20, 13, 6, 2, '#8c562c'); pb.rect(21, 12, 4, 1, '#c98e4d'); // Stetson hat!
    pb.rect(24, 15, 1, 5, '#ffe354'); pb.set(23, 16, '#2b1b12'); // blonde braid
    // 4. Apple Bloom (tiny butter-yellow filly + red mane & big pink bow!, front)
    pb.rect(26, 21, 3, 4, '#ffe359'); pb.ellipse(27, 20, 1.8, 1.8, '#fff08a');
    pb.rect(26, 18, 3, 1, '#cf3040'); pb.rect(26, 17, 3, 1, '#ff59a6'); // pink bow!
    pb.set(27, 20, '#2b1b12');

    pb.outline('#3d2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 0, colH: 0, decal: true, wallProp: true,
      label: 'Apple Family Wall Portrait'
    };
  }

  // E9. aj_cider_barrels (46x34)
  function buildAjCiderBarrels() {
    const w = 46, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 23, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 20, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Helper: rustic iron-banded oak cider barrel
    function drawBarrel(bx, by, hasTap) {
      for (let y = by - 14; y <= by; y++) {
        const t = (y - (by - 14)) / 14;
        const bulge = Math.sin(t * Math.PI) * 2.2;
        const hw = Math.round(6 + bulge);
        for (let x = bx - hw; x <= bx + hw; x++) {
          const isHoop = (y === by - 11 || y === by - 3);
          const stave = ((x - bx) % 3 === 0);
          let col;
          if (isHoop) col = x < bx - 2 ? '#7d8899' : (x > bx + 2 ? '#363b45' : '#545c6b');
          else col = stave ? '#6e401d' : (x < bx - 2 ? '#c98e52' : (x > bx + 3 ? '#7d4a26' : '#a86e3c'));
          pb.set(x, y, col);
        }
      }
      // Barrel top lid ellipse
      pb.ellipse(bx, by - 14, 6, 2.5, '#734420');
      pb.ellipse(bx, by - 14, 5, 1.8, '#d49c61');
      if (hasTap) {
        pb.rect(bx + 6, by - 6, 4, 2, '#d9a42e');
        pb.rect(bx + 9, by - 5, 1, 2, '#9c7118');
      }
    }

    // Back-left barrel + front-center-left tapped barrel
    drawBarrel(12, 25, false);
    drawBarrel(20, 30, true);

    // Right: Woven bushel basket overflowing with shiny red apples! (x: 28..43, y: 17..30)
    for (let y = 22; y <= 30; y++) {
      const f = (y - 22) / 8;
      const hw = Math.round(7 - f * 1.5);
      for (let x = 35 - hw; x <= 35 + hw; x++) {
        const wv = ((x >> 1) + (y >> 1)) % 2 === 0;
        pb.set(x, y, wv ? '#d49c57' : '#a66e34');
      }
    }
    pb.rect(28, 21, 15, 2, '#e6b873'); // basket rim
    const apples = [[31, 20], [35, 20], [39, 20], [33, 17], [37, 17], [35, 15]];
    for (const [ax, ay] of apples) {
      pb.ellipse(ax, ay, 2.6, 2.3, '#d92638');
      pb.set(ax - 1, ay - 1, '#ff949e');
    }
    pb.rect(35, 12, 3, 2, '#5ca847');

    pb.outline('#3d2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 40, colH: 18, label: 'Oak Cider Barrels & Apple Bushel'
    };
  }

  // E10. pet_winona (30x26, animated wagging tail!)
  function buildPetWinona() {
    const w = 30, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 15, groundY = 22;
    drawShadow(ctx, cx, groundY + 1, 12, 3.5, 0.22);
    const pb = new PixelBuf(w, h);

    // Cozy braided country red & tan oval hearth rug under Winona!
    pb.ellipse(cx, 19, 12.5, 4, '#a83c32');
    pb.ellipse(cx, 18, 10.5, 3, '#e3be86');
    pb.ellipse(cx, 18, 7.5, 2, '#c94c40');

    // Adorable brown-and-white border collie Winona sitting happily! (y: 4..20)
    // Sitting chestnut-brown body & snowy white chest fur ruff
    pb.ellipse(16, 14, 5.2, 4.8, '#a65e30');
    pb.ellipse(15, 13, 4.5, 4, '#c2743e');
    pb.ellipse(12, 15, 3, 3.8, '#ffffff'); // fluffy white chest!
    // Front white paws resting nicely
    pb.rect(9, 17, 3, 3, '#ffffff');
    pb.rect(13, 17, 3, 3, '#f0e8dc');
    // Hind tucked chestnut leg
    pb.ellipse(19, 17, 2.8, 2.5, '#945026');
    pb.rect(19, 18, 2, 2, '#ffffff'); // white paw tip

    // Expressive Border Collie Head (cx=12, cy=8)
    pb.ellipse(12, 8, 4.4, 4, '#b86a38');
    // Iconic white facial blaze & cute snout!
    pb.rect(11, 5, 2, 5, '#ffffff');
    pb.ellipse(9, 10, 2.6, 2, '#ffffff');
    pb.set(7, 9, '#2b1b12'); // shiny black doggy nose!
    // Happy pink panting tongue!
    pb.rect(8, 11, 2, 2, '#ff78a8');
    // Cute floppy brown ears
    pb.fillPoly([[14, 5], [17, 7], [16, 11], [14, 9]], '#874822');
    pb.fillPoly([[9, 5], [7, 7], [8, 9], [10, 7]], '#9c562b');
    // Bright joyful dark dog eyes with catchlight!
    pb.rect(10, 7, 2, 2, '#2b1b12'); pb.set(10, 7, '#ffffff');
    pb.rect(13, 7, 2, 2, '#2b1b12'); pb.set(13, 7, '#ffffff');

    pb.outline('#3d2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Animated enthusiastic wagging bushy brown-and-white border collie tail (seamless attachment!)
    const frames = [];
    for (let f = 0; f < 6; f++) {
      const apb = new PixelBuf(12, 12);
      // Local offset x=17, y=7 -> world (17..28, 7..18), base grows directly from rump (local 2, 9 -> world 19, 16)
      const wagX = [3, 5, 7, 5, 3, 2][f];
      const wagY = [4, 2, 3, 2, 4, 5][f];
      apb.bezierBranch(2, 9, 5, 6, wagX + 2, wagY, 1.9, 1.2, (x, y, t) => {
        if (t > 0.65) return '#ffffff'; // cute white tail tip!
        return '#b86a38';
      });
      apb.outline('#3d2214');
      // Clear inner left outline seam where tail meets Winona's chestnut rump
      for (let py = 7; py <= 11; py++) {
        for (let px = 0; px <= 2; px++) {
          if (apb.get(px, py) === '#3d2214') apb.set(px, py, null);
        }
      }
      apb.ellipse(2, 9, 1.5, 1.4, '#a65e30');
      frames.push(apb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 20, colH: 12,
      animPatches: [{ x: 17, y: 7, frames, fps: 10, desync: true }],
      label: 'Winona on Hearth Rug'
    };
  }

  // ===========================================================================
  // SECTION F: 5. FLUTTERSHY'S COTTAGE — FLUTTERSHY (9 SPRITES)
  // ===========================================================================

  // F1. fs_floral_armchair (38x38, seats)
  function buildFsFloralArmchair() {
    const w = 38, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 19, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 16, 4, 0.23);
    const pb = new PixelBuf(w, h);

    // Warm cottage wooden turned bun feet
    pb.rect(7, 31, 4, 3, '#8c5c34'); pb.rect(27, 31, 4, 3, '#734824');

    // Plush winged butter-yellow chintz cottage armchair backrest (y: 4..23)
    pb.ellipse(cx, 12, 12, 8, '#e3be52');
    pb.ellipse(cx - 1, 11, 10.5, 6.5, '#fff099');
    pb.rect(8, 12, 22, 11, '#f2d06b');
    // Delicate embroidered rosebuds & sage leaves on backrest!
    const roses = [[13, 10], [25, 10], [19, 8], [15, 14], [23, 14]];
    for (const [rx, ry] of roses) {
      pb.set(rx - 1, ry + 1, '#5ca84f'); pb.set(rx + 1, ry + 1, '#5ca84f');
      pb.rect(rx, ry, 2, 2, '#ff7ab3'); pb.set(rx, ry, '#ffd4e8');
    }

    // Crisp recessed interior seat-pocket shadow framing backrest & armrests!
    pb.rect(10, 19, 18, 2, '#9e7526');
    pb.rect(9, 16, 2, 11, '#9e7526');
    pb.rect(27, 16, 2, 11, '#8c661e');

    // Plush seat cushion + cute pink butterfly throw pillow nestled inside the seat pocket!
    bevelRect(pb, 10, 20, 18, 7, '#fff7bf', '#f5d46e', '#b88d2c');
    drawPillow(pb, 14, 14, 10, 7, '#ffcce6', '#ff8cc2', '#bf4582', '#8f2c5e');
    pb.set(18, 17, '#59e0d6'); pb.set(19, 17, '#59e0d6');

    // Distinct overstuffed rolled armrests flanking the seat with wooden scroll trim!
    pb.ellipse(6, 21, 4.2, 5.5, '#cfa23a');
    pb.ellipse(6, 19, 3.8, 3.4, '#fff2a6');
    pb.ellipse(6, 20, 2.0, 2.0, '#b5882a'); // scrolled arm face!
    pb.ellipse(32, 21, 4.2, 5.5, '#b88c2c');
    pb.ellipse(32, 19, 3.8, 3.4, '#ffe880');
    pb.ellipse(32, 20, 2.0, 2.0, '#9c7120');

    // Scalloped pastel-rose pleated cottage skirt along bottom with crisp top piping
    pb.rect(6, 26, 26, 1, '#b85c8a');
    for (let x = 6; x <= 31; x += 4) {
      pb.rect(x, 27, 3, 5, '#ffb8d6');
      pb.rect(x + 3, 27, 1, 5, '#c96f98');
      pb.set(x + 1, 31, '#fff0f7');
    }

    pb.outline('#4a3424');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 30, colH: 20,
      seats: [{ dx: 0, dy: -8, lift: 6 }],
      label: 'Butter-Yellow Floral Armchair'
    };
  }

  // F2. fs_tea_table (46x32)
  function buildFsTeaTable() {
    const w = 46, h = 32;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 23, groundY = 28;
    drawShadow(ctx, cx, groundY + 1, 19, 4.5, 0.22);
    const pb = new PixelBuf(w, h);

    // Rustic carved cottage wooden legs
    pb.rect(9, 19, 3, 9, '#8c5a32'); pb.rect(9, 19, 1, 9, '#b87f4d');
    pb.rect(34, 19, 3, 9, '#734522');
    pb.rect(20, 20, 6, 7, '#7d4d28');

    // Oval pale-warm wood cottage tabletop (y: 9..22)
    pb.ellipse(cx, 17, 19, 8, '#7a4b26');
    pb.ellipse(cx, 15, 19, 8, '#c7925b');
    pb.ellipse(cx, 14, 17, 6.5, '#dfb078');
    // Delicate scalloped white lace doily in center!
    pb.ellipse(cx, 14, 11, 4.5, '#fffaf0');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pb.set(Math.round(cx + Math.cos(a) * 11.5), Math.round(14 + Math.sin(a) * 4.8), '#ffffff');
    }

    // Floral pastel-pink ceramic teapot (center-left: x=17, y=11)
    pb.ellipse(17, 12, 3.8, 3.2, '#ff99cc');
    pb.ellipse(16, 11, 2, 1.8, '#ffcce6');
    pb.rect(16, 8, 2, 2, '#ffe36e'); // lid knob
    pb.line(13, 12, 11, 10, '#ff80bf', 1); // spout
    pb.rect(20, 11, 2, 3, '#d96ba3'); // handle
    // Two dainty porcelain teacups with chamomile tea!
    pb.rect(10, 15, 4, 3, '#ffffff'); pb.rect(11, 15, 2, 1, '#f0c446');
    pb.rect(32, 15, 4, 3, '#ffffff'); pb.rect(33, 15, 2, 1, '#f0c446');
    // Plate of cute triangular cucumber tea sandwiches (center-right)
    pb.ellipse(27, 15, 4.5, 2, '#fff7eb');
    pb.fillPoly([[24, 15], [27, 12], [29, 15]], '#f5e0b8'); pb.rect(25, 14, 3, 1, '#6bc75a');
    pb.fillPoly([[27, 16], [30, 13], [31, 16]], '#f5e0b8'); pb.rect(28, 15, 2, 1, '#6bc75a');
    // Tiny vase with fresh chamomile daisies at back center!
    pb.rect(22, 8, 3, 4, '#9ee0f2');
    pb.set(22, 6, '#ffffff'); pb.set(23, 7, '#ffe04d'); pb.set(24, 6, '#ffffff'); pb.set(23, 5, '#ffffff');

    pb.outline('#472c1c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 38, colH: 18, label: 'Chamomile Cottage Tea Table'
    };
  }

  // F3. fs_flower_shelf (54x62)
  function buildFsFlowerShelf() {
    const w = 54, h = 62;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 27, groundY = 58;
    drawShadow(ctx, cx, groundY + 1, 24, 4, 0.24);
    const pb = new PixelBuf(w, h);
    const wood = { hi: '#d6a46e', mid: '#ab7644', sh: '#784c27', seam: '#633c1c', grain: '#946234' };

    // Warm cottage timber bookcase body (y: 8..58)
    fillWood(pb, 5, 10, 44, 48, wood, false);
    bevelRect(pb, 3, 7, 48, 4, '#e3b680', '#b8824d', '#784c27');

    // 3 open cottage shelves (y: 12..23, 26..37, 40..53)
    // Shelf 1: Potted blooms (pink roses, yellow daffodils, lavender!)
    pb.rect(8, 12, 38, 11, '#54351e');
    for (const [px, fc, fhi] of [[14, '#ff7ab8', '#ffcce6'], [26, '#ffe04d', '#fff8b3'], [38, '#b882eb', '#e8ccff']]) {
      pb.rect(px - 2, 18, 5, 5, '#cf6e42'); pb.rect(px - 3, 17, 7, 2, '#e3875b');
      pb.ellipse(px, 15, 3.5, 2.5, '#59b34d');
      pb.set(px - 1, 14, fc); pb.set(px + 1, 14, fhi); pb.set(px, 13, fc);
    }
    bevelRect(pb, 7, 23, 40, 3, '#dfb078', '#b07b47', '#734722');

    // Shelf 2: Copper watering can + birdseed glass jars!
    pb.rect(8, 26, 38, 11, '#54351e');
    // Cute copper watering can on left (x: 11..22)
    pb.rect(13, 30, 6, 7, '#de7e42'); pb.rect(14, 31, 2, 5, '#f5b078');
    pb.line(19, 34, 23, 30, '#de7e42', 1); pb.rect(23, 29, 2, 2, '#f5b078'); // rose spout
    pb.rect(11, 31, 2, 4, '#b85c28'); // handle
    // Seed jars & herb bundle on right
    pb.rect(28, 30, 5, 7, '#e0f7ff'); pb.rect(29, 32, 3, 4, '#d9b56e'); pb.rect(28, 29, 5, 1, '#a66d3c');
    pb.rect(35, 31, 5, 6, '#e0f7ff'); pb.rect(36, 33, 3, 3, '#75c456'); pb.rect(35, 30, 5, 1, '#a66d3c');
    bevelRect(pb, 7, 37, 40, 3, '#dfb078', '#b07b47', '#734722');

    // Shelf 3: Pastel Critter-Care Field Journals & folded towel!
    pb.rect(8, 40, 38, 13, '#54351e');
    drawBookRow(pb, 10, 52, 22, 11, 103, true);
    // Neat folded sage-green critter care towels
    pb.rect(34, 49, 10, 4, '#8fd47b'); pb.rect(34, 49, 10, 1, '#c4f2b3');
    pb.rect(35, 46, 9, 3, '#ffbfd6'); pb.rect(35, 46, 9, 1, '#ffe8f0');
    bevelRect(pb, 5, 53, 44, 5, '#d6a46e', '#a8723f', '#6e421e');

    // Lush trailing cottage ivy vines draping gracefully over top & left/right edges!
    pb.bezierBranch(6, 7, 25, 4, 48, 8, 2.0, 1.8, (x, y, t, side) => side > 0 ? '#8ae05e' : '#4fa343');
    pb.bezierBranch(6, 8, 4, 19, 6, 32, 1.8, 1.1, (x, y, t, side) => side > 0 ? '#7ed454' : '#3d8736');
    pb.bezierBranch(48, 8, 50, 18, 47, 29, 1.8, 1.1, (x, y, t, side) => side > 0 ? '#7ed454' : '#3d8736');
    // Tiny pink & white blossoms nestled in the ivy vines!
    for (const [bx, by] of [[12, 6], [24, 5], [38, 6], [5, 16], [49, 15], [5, 26]]) {
      pb.rect(bx, by, 2, 2, (bx % 2 === 0) ? '#ff99cc' : '#ffffff');
      pb.set(bx, by, '#ffe354');
    }

    pb.outline('#382919');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 48, colH: 16, label: 'Vine-Draped Cottage Flower Shelf'
    };
  }

  // F4. fs_birdhouse_stand (36x60, animated songbirds!)
  function buildFsBirdhouseStand() {
    const w = 36, h = 60;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 18, groundY = 56;
    drawShadow(ctx, cx, groundY + 1, 11, 3.5, 0.23);
    const pb = new PixelBuf(w, h);

    // Sculpted woodland tree-branch perch trunk & flared roots! (y: 12..56)
    pb.ellipse(cx, 54, 9, 3, '#6e4220');
    pb.ellipse(cx, 53, 8, 2.5, '#9e6838');
    pb.bezierBranch(18, 54, 17, 36, 18, 14, 3.2, 1.8, (x, y, t, side) => side > 0.2 ? '#b87d46' : (side > -0.3 ? '#8c582c' : '#5e3618'));
    // Forked perch limbs extending left & right!
    pb.bezierBranch(18, 34, 11, 31, 5, 29, 2.0, 1.2, (x, y, t, side) => side > 0 ? '#b87d46' : '#734522');
    pb.bezierBranch(18, 25, 25, 22, 31, 20, 2.0, 1.2, (x, y, t, side) => side > 0 ? '#b87d46' : '#734522');
    // Little green ivy leaves sprouting from the branches
    pb.ellipse(13, 38, 2.5, 1.5, '#68c454'); pb.ellipse(23, 30, 2.5, 1.5, '#7de062');
    pb.ellipse(15, 15, 2.5, 1.5, '#68c454');

    // Top Charming Painted Wooden Birdhouse #1 (butter-yellow walls, rose roof!)
    pb.rect(13, 8, 11, 10, '#fff099'); pb.rect(21, 8, 3, 10, '#dec259');
    pb.fillPoly([[11, 9], [18, 2], [26, 9]], '#ff85b8');
    pb.line(12, 8, 18, 3, '#ffc2e0', 1);
    pb.ellipse(18, 12, 2, 2, '#3d2214'); // entry hole
    pb.rect(17, 15, 3, 1, '#7a4b26');    // perch peg

    // Lower-left Mini Mint Birdhouse #2 (hanging on left branch, x: 4..13, y: 31..40)
    pb.rect(8, 29, 1, 3, '#6e4220');
    pb.rect(5, 33, 8, 8, '#a6f0df'); pb.rect(11, 33, 2, 8, '#6bc7b8');
    pb.fillPoly([[4, 34], [9, 29], [14, 34]], '#d98c4a');
    pb.ellipse(9, 36, 1.6, 1.6, '#3d2214');

    pb.outline('#3b2517');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Animated tiny colorful songbirds (sky bluebird on right perch + canary on left perch) hopping/chirping!
    const frames = [];
    for (let f = 0; f < 8; f++) {
      const bpb = new PixelBuf(34, 24);
      // Local offset x=1, y=10 -> world (1..34, 10..33)
      // 1. Bluebird perched on right limb (local x=26, y=8)
      const hop1 = (f === 1 || f === 2) ? -1 : 0;
      const chirp1 = (f === 2 || f === 3);
      bpb.ellipse(26, 8 + hop1, 3, 2.4, '#4db8ff');
      bpb.ellipse(25, 7 + hop1, 1.8, 1.5, '#9ee0ff');
      bpb.rect(28, 9 + hop1, 3, 1, '#2d82cc'); // tail
      bpb.set(24, 7 + hop1, '#241a2b'); // eye
      bpb.set(22, 8 + hop1, '#ff9f2e'); if (chirp1) bpb.set(22, 9 + hop1, '#ff9f2e');
      if (chirp1) bpb.set(21, 5, '#ffe354'); // cute tiny musical chirp sparkle!

      // 2. Sunny yellow canary perched on upper-left twig (local x=7, y=16)
      const hop2 = (f === 5 || f === 6) ? -1 : 0;
      bpb.ellipse(7, 16 + hop2, 2.8, 2.2, '#ffe047');
      bpb.ellipse(8, 15 + hop2, 1.6, 1.4, '#fff7a6');
      bpb.rect(3, 17 + hop2, 3, 1, '#d9a421'); // tail
      bpb.set(9, 15 + hop2, '#241a2b'); // eye
      bpb.set(10, 16 + hop2, '#ff7a2e'); // beak

      bpb.outline('#2e2018');
      frames.push(bpb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 22, colH: 14,
      animPatches: [{ x: 1, y: 10, frames, fps: 5, desync: true }],
      label: 'Indoor Birdhouse Tree & Songbirds'
    };
  }

  // F5. fs_critter_nook (58x36) — Cozy cluster of woven woodland beds with hedgehog, squirrel & otter!
  function buildFsCritterNook() {
    const w = 58, h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 29, groundY = 32;
    drawShadow(ctx, cx, groundY + 1, 26, 4.5, 0.23);
    const pb = new PixelBuf(w, h);

    // Helper: cozy woven willow pet basket
    function drawWillowBed(bx, by, rx, ry, blanketHi, blanketMid) {
      pb.ellipse(bx, by + 2, rx, ry, '#8c5a2c');
      pb.ellipse(bx, by, rx, ry, '#c98e4d');
      pb.ellipse(bx, by - 1, rx - 2.2, ry - 1.8, blanketMid);
      pb.ellipse(bx, by - 2, rx - 3.5, ry - 2.6, blanketHi);
    }

    // Back-center basket: Sleepy curled-up Otter! (bx=29, by=15)
    drawWillowBed(29, 15, 13, 6.5, '#b8f0df', '#6bc4b0');
    pb.ellipse(29, 13, 6.5, 3.8, '#8c5a38'); // otter body
    pb.ellipse(25, 12, 3.2, 2.8, '#a8724d'); // head
    pb.ellipse(24, 13, 2, 1.5, '#e6d0b3');   // pale otter cheeks!
    pb.set(23, 12, '#2b1b12');               // nose
    pb.rect(25, 11, 2, 1, '#472a18');        // sleepy closed eye
    pb.ellipse(34, 14, 3, 1.5, '#734729');   // tucked tail

    // Front-left basket: Cute spiky curled-up Hedgehog! (bx=15, by=24)
    drawWillowBed(15, 24, 11, 6, '#ffcce2', '#f28cb8');
    pb.ellipse(16, 22, 5.2, 3.6, '#7a5238'); // spiky brown quills
    for (let qx = 13; qx <= 20; qx += 2) pb.set(qx, 18, '#b58a65'); // quill tips!
    pb.ellipse(12, 23, 2.8, 2.2, '#e8cfa6'); // tan face
    pb.set(9, 23, '#2b1b12');                // tiny button nose
    pb.set(11, 22, '#2b1b12');               // sleepy eye

    // Front-right basket: Fluffy chestnut Squirrel with big curled tail! (bx=43, by=24)
    drawWillowBed(43, 24, 11, 6, '#fff5ad', '#f0cf59');
    pb.ellipse(42, 22, 4.5, 3.2, '#c96832'); // body
    pb.ellipse(39, 21, 2.8, 2.5, '#de7a3e'); // head
    pb.set(38, 18, '#c96832'); pb.set(40, 18, '#c96832'); // pointy ears
    pb.set(38, 21, '#2b1b12'); // eye
    // Big fluffy curled squirrel tail wrapping around!
    pb.bezierBranch(45, 23, 50, 20, 46, 16, 2.6, 2.2, (x, y, t, side) => side > 0 ? '#eb9454' : '#a84c20');

    pb.outline('#3d2517');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 50, colH: 18, label: 'Woodland Critter Sleeping Nook'
    };
  }

  // F6. fs_honey_corner (44x34, seats) — Harry the Bear's Straw Cushion & Dripping Honey Pots!
  function buildFsHoneyCorner() {
    const w = 44, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 19, 4.5, 0.23);
    const pb = new PixelBuf(w, h);

    // Big plush woven straw & quilted meadow-patch floor cushion for Harry the Bear (left-center: x=17, y=22)
    pb.ellipse(17, 24, 13.5, 6.5, '#9c7834');
    pb.ellipse(17, 21, 13.5, 6.5, '#e3be6b');
    pb.ellipse(17, 20, 11.5, 5, '#f5d98c');
    // Cozy diamond-quilted meadow patch + center button tuft on cushion!
    pb.ellipse(17, 20, 7.5, 3.2, '#7dc96b');
    pb.rect(14, 19, 6, 2, '#ff99c8');
    pb.set(17, 20, '#c7528c');
    // Golden straw wisps peeking out around the cushion rim!
    pb.line(4, 23, 2, 22, '#f5d98c', 1); pb.line(5, 25, 3, 26, '#e3be6b', 1);

    // Pair of chubby glazed ceramic HONEY POTS on the right (dripping glossy golden honey!)
    // Tall chubby terracotta honey pot (x=33, y=19)
    pb.ellipse(33, 20, 6, 6, '#ad6830');
    pb.ellipse(32, 19, 4.5, 4.8, '#d9914c');
    // Cream parchment label band around pot belly
    pb.rect(29, 19, 8, 3, '#fff2d6'); pb.set(32, 20, '#c94c38'); pb.set(34, 20, '#c94c38');
    pb.rect(29, 12, 8, 3, '#945424'); // pot neck
    // Overflowing glossy golden honey dripping down the rim!
    pb.ellipse(33, 13, 4.8, 2.0, '#ffc82e');
    pb.rect(30, 14, 2, 5, '#ffd847'); pb.set(30, 18, '#ffae19');
    pb.rect(35, 14, 2, 4, '#ffc82e'); pb.set(31, 14, '#ffffff');
    // Wooden honey dipper stick poking out!
    pb.line(34, 12, 39, 6, '#9c6335', 2);
    pb.ellipse(39, 6, 2.2, 1.8, '#e0a552');

    // Front little sky-blue glazed honey pot (x=37, y=26)
    pb.ellipse(37, 26, 4.6, 4.2, '#5a99cc');
    pb.ellipse(36, 25, 3.2, 3, '#94cbf7');
    pb.ellipse(37, 22, 3.6, 1.5, '#ffd447'); // honey rim
    pb.rect(36, 23, 2, 3, '#ffbe24'); pb.set(36, 22, '#ffffff');

    pb.outline('#422a18');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 36, colH: 18,
      seats: [{ dx: -4, dy: -8, lift: 4 }],
      label: "Harry's Cushion & Honey Pots"
    };
  }

  // F7. fs_leaf_bed (62x48, seats) — Carved Woodland Leafy-Headboard Cottage Bed!
  function buildFsLeafBed() {
    const w = 62, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 31, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 28, 4.5, 0.24);
    const pb = new PixelBuf(w, h);

    // Organic carved woodland branch headboard with arching leafy vine canopy! (y: 4..24)
    pb.bezierBranch(6, 22, 16, 4, 31, 5, 2.6, 2.2, (x, y, t, side) => side > 0 ? '#bd854b' : '#734522');
    pb.bezierBranch(56, 22, 46, 4, 31, 5, 2.6, 2.2, (x, y, t, side) => side > 0 ? '#bd854b' : '#734522');
    // Carved wood headboard panel
    bevelRect(pb, 8, 11, 46, 12, '#d4a068', '#a6703d', '#6e421e');
    // Lush green woodland leaf clusters & pink blossoms along headboard arch!
    const leafPos = [[10, 10], [18, 7], [26, 6], [36, 6], [44, 7], [52, 10]];
    for (const [lx, ly] of leafPos) {
      pb.ellipse(lx, ly, 4.2, 2.8, '#5ab34d');
      pb.ellipse(lx - 1, ly - 1, 2.5, 1.5, '#8ee068');
    }
    for (const [fx, fy] of [[15, 8], [31, 5], [47, 8]]) {
      pb.rect(fx - 1, fy, 3, 2, '#ff94c8'); pb.set(fx, fy, '#ffe866');
    }

    // Soft sunny-yellow pillows
    drawPillow(pb, 11, 17, 19, 8, '#fffab8', '#ffe873', '#d9b536');
    drawPillow(pb, 32, 17, 19, 8, '#fffab8', '#ffe873', '#d9b536');

    // Pastel-pink butterfly embroidered cottage quilt! (y: 24..40)
    bevelRect(pb, 8, 25, 46, 15, '#ffc2e0', '#ff8cc2', '#cc5490');
    pb.rect(8, 24, 46, 3, '#fffaf0'); // lacy cream sheet fold
    // Meadow-sage lower border trim
    pb.rect(8, 37, 46, 3, '#8fd47b');
    // Embroidered turquoise-and-pink butterflies dancing across the quilt!
    for (const [bx, by] of [[20, 31], [31, 30], [42, 31]]) {
      pb.rect(bx - 2, by, 2, 2, '#75f0e6');
      pb.rect(bx + 1, by, 2, 2, '#75f0e6');
      pb.rect(bx, by, 1, 3, '#ffe354');
    }

    // Organic curved wooden footboard & posts
    bevelRect(pb, 5, 38, 52, 5, '#cf985f', '#9c6638', '#663c1c');
    bevelRect(pb, 4, 30, 4, 14, '#d49c61', '#a36b3b', '#693d1c');
    bevelRect(pb, 54, 30, 4, 14, '#d49c61', '#a36b3b', '#693d1c');
    pb.ellipse(6, 29, 2.5, 2, '#68c454'); pb.ellipse(56, 29, 2.5, 2, '#68c454');

    pb.outline('#382617');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 54, colH: 28,
      seats: [{ dx: 0, dy: -10, lift: 7 }],
      label: "Fluttershy's Leafy Woodland Bed"
    };
  }

  // F8. fs_window_planter (46x48, wallProp/decal, glowPoints)
  function buildFsWindowPlanter() {
    const w = 46, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 23, groundY = 46;
    const pb = new PixelBuf(w, h);

    // Arched sunlit cottage window frame + golden sky-blue sunlit glass! (x: 8..37, y: 5..36)
    const archY = 18;
    for (let y = 5; y <= 36; y++) {
      for (let x = 8; x <= 37; x++) {
        if (y < archY) {
          if (Math.hypot((x - cx) / 15, (y - archY) / 13) > 1.0) continue;
        }
        const isFrame = x <= 10 || x >= 35 || y >= 34 ||
          (y < archY && Math.hypot((x - cx) / 15, (y - archY) / 13) > 0.78);
        if (isFrame) {
          pb.set(x, y, x < 12 ? '#d9a468' : '#9c6638');
        } else {
          // Warm golden-sunlit morning sky glass gradient + soft diagonal sunbeam!
          const beam = ((x - 10) + (y - 6));
          let gc = y < 16 ? '#fff8cc' : (y < 26 ? '#d9f7ff' : '#fff0b3');
          if (beam >= 16 && beam <= 24) gc = '#ffffff';
          else if (beam >= 28 && beam <= 33) gc = '#fff7cc';
          pb.set(x, y, gc);
        }
      }
    }
    // Wooden cross muntins
    pb.rect(cx - 1, 7, 2, 28, '#a66e3c');
    pb.rect(10, 21, 26, 2, '#a66e3c');

    // Draped leafy green ivy curtains framing upper arch + tiny pink flowers!
    pb.bezierBranch(6, 24, 7, 9, 23, 4, 2.4, 2.6, (x, y, t, side) => side > 0 ? '#85db5e' : '#4a9e40');
    pb.bezierBranch(40, 24, 39, 9, 23, 4, 2.4, 2.6, (x, y, t, side) => side > 0 ? '#85db5e' : '#4a9e40');
    for (const [fx, fy] of [[9, 13], [16, 6], [23, 4], [30, 6], [37, 13]]) {
      pb.rect(fx - 1, fy, 3, 2, '#ff94c8'); pb.set(fx, fy, '#ffe354');
    }

    // Wooden cottage window planter box overflowing with daisies & blooms! (y: 35..46)
    bevelRect(pb, 5, 36, 36, 9, '#d49c61', '#a36b3b', '#6e401d');
    pb.rect(5, 35, 36, 2, '#e3b278');
    // Lush flower bed spilling over the sill
    for (let fx = 8; fx <= 38; fx += 4) {
      pb.ellipse(fx, 34, 3, 2.2, '#5ab34d');
      pb.set(fx - 1, 33, '#8ee068');
    }
    const blooms = [[10, 32, '#ff7ab8'], [16, 33, '#ffffff'], [22, 32, '#ffe04d'], [28, 33, '#ff99cc'], [35, 32, '#ffffff']];
    for (const [bx, by, bc] of blooms) {
      pb.rect(bx, by, 2, 2, bc);
      pb.set(bx, by, bc === '#ffe04d' ? '#ffffff' : '#ffe04d');
    }

    pb.outline('#3b2818');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 0, colH: 0, decal: true, wallProp: true,
      glowPoints: [{ x: cx, y: 22, r: 62, color: '255, 242, 184', strength: 0.85, flicker: false }],
      label: 'Sunlit Vine-Curtain Cottage Window'
    };
  }

  // F9. pet_angel (26x26, animated sassy ear twitch!)
  function buildPetAngel() {
    const w = 26, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 13, groundY = 22;
    drawShadow(ctx, cx, groundY + 1, 9, 3, 0.22);
    const pb = new PixelBuf(w, h);

    // Plush orange carrot-shaped cottage floor cushion with leafy green tuft! (y: 15..22)
    pb.ellipse(12, 19, 9, 3.8, '#d9621e');
    pb.ellipse(12, 18, 8.5, 3.2, '#ff8833');
    pb.ellipse(11, 17, 6, 2, '#ffad5c');
    // Carrot ridge lines + green leafy stem tuft on right!
    pb.rect(8, 18, 1, 2, '#c75214'); pb.rect(14, 18, 1, 2, '#c75214');
    pb.ellipse(21, 18, 2.5, 2, '#59b84d');
    pb.set(22, 17, '#8ee068');

    // Sassy Snow-White Rabbit Angel Bunny sitting perched! (y: 8..19)
    // Plump white bunny body + fluffy cottontail peeking left
    pb.ellipse(8, 16, 2.2, 2, '#e8f0f7'); // cottontail!
    pb.ellipse(13, 15, 4.4, 3.8, '#e6eef5');
    pb.ellipse(13, 14, 4, 3.4, '#ffffff');
    // Crossed sassy paws!
    pb.rect(10, 15, 6, 2, '#e0e8f0');
    pb.rect(11, 14, 4, 2, '#ffffff');
    // Round white bunny head (cx=13, cy=10)
    pb.ellipse(13, 10, 4.0, 3.4, '#ffffff');
    // Iconic sassy Angel Bunny eyes + angled grumpy brows + pink bunny nose!
    pb.rect(10, 9, 2, 2, '#241a2b'); pb.set(10, 9, '#ffffff');
    pb.rect(14, 9, 2, 2, '#241a2b'); pb.set(14, 9, '#ffffff');
    pb.set(11, 8, '#8a7a96'); pb.set(14, 8, '#8a7a96'); // sassy angled V-brows!
    pb.set(13, 11, '#ff80b5'); // pink nose!

    pb.outline('#382b3d');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Animated iconic long expressive bunny ears twitching with sass (seamless white forehead join!)
    const frames = [];
    for (let f = 0; f < 10; f++) {
      const epb = new PixelBuf(14, 9);
      // Local offset x=6, y=1 -> world (6..19, 1..9)
      const twitchR = (f === 2 || f === 3) ? 2 : (f === 4 ? 1 : 0);
      const twitchL = (f === 7) ? -1 : 0;
      // Left upright bunny ear
      epb.line(5, 7, 4 + twitchL, 2, '#ffffff', 3);
      epb.line(5, 6, 4 + twitchL, 3, '#ff9ec8', 1);
      // Right bunny ear (tilts/twitches sassily!)
      epb.line(8, 7, 9 + twitchR, 2 + (twitchR > 0 ? 1 : 0), '#ffffff', 3);
      epb.line(8, 6, 9 + twitchR, 3 + (twitchR > 0 ? 1 : 0), '#ff9ec8', 1);
      epb.outline('#382b3d');
      // Blend bottom ear roots smoothly into snow-white head (no dark horizontal forehead seam!)
      for (let px = 3; px <= 10; px++) {
        if (epb.get(px, 8) === '#382b3d') epb.set(px, 8, null);
        if (epb.get(px, 7) === '#382b3d' && px >= 4 && px <= 9) epb.set(px, 7, '#ffffff');
      }
      epb.rect(4, 7, 6, 1, '#ffffff');
      frames.push(epb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12,
      animPatches: [{ x: 6, y: 1, frames, fps: 6, desync: true }],
      label: 'Angel Bunny on Carrot Cushion'
    };
  }

  // ===========================================================================
  // SECTION G: 6. CLOUDOMINIUM — RAINBOW DASH (9 SPRITES)
  // ===========================================================================

  // G1. rd_cloud_column (30x72) — Neoclassical White-Cloud & Gold-Capital Greek Ionic Pillar!
  function buildRdCloudColumn() {
    const w = 30, h = 72;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 15, groundY = 68;
    drawShadow(ctx, cx, groundY + 1, 12, 3.5, 0.22);
    const pb = new PixelBuf(w, h);

    // Fluffy cloud pedestal base at floor! (y: 59..69)
    drawCloudShape(pb, [
      { x: 15, y: 64, rx: 11, ry: 4.5 },
      { x: 8,  y: 65, rx: 5.5, ry: 3.5 },
      { x: 22, y: 65, rx: 5.5, ry: 3.5 }
    ], null);
    // Golden plinth collar
    bevelRect(pb, 7, 57, 16, 4, '#fff099', '#e6b83e', '#9c7118');

    // Tall fluted alabaster-cloud Greek shaft! (x: 9..20, y: 15..57)
    for (let y = 15; y <= 57; y++) {
      for (let x = 9; x <= 20; x++) {
        const flute = ((x - 9) % 3 === 1);
        let col = flute ? '#cfe8fc' : '#ffffff';
        if (x <= 10) col = '#ffffff';
        else if (x >= 19) col = '#a6d0f2';
        else if (x >= 17 && flute) col = '#9bc6eb';
        pb.set(x, y, col);
      }
    }
    // Golden necking ring under capital
    bevelRect(pb, 8, 14, 14, 2, '#fff099', '#e6b83e', '#a6791b');

    // Ornate Scrolled Golden Greek Ionic Capital! (y: 4..14)
    bevelRect(pb, 4, 4, 22, 4, '#fff5b8', '#f0c446', '#a6791b'); // top abacus slab
    bevelRect(pb, 7, 8, 16, 6, '#ffe880', '#d9a42e', '#9c7118');
    // Left & right coiled Ionic volute scrolls!
    for (const vx of [6, 23]) {
      pb.ellipse(vx, 10, 4, 4, '#e6b83e');
      pb.ellipse(vx, 9.5, 2.8, 2.8, '#fff099');
      pb.ellipse(vx, 10, 1.5, 1.5, '#9c7118');
      pb.set(vx, 10, '#ffd859');
    }
    // Tiny cyan wing accent in center of capital
    pb.rect(13, 9, 4, 2, '#75dcff'); pb.set(14, 9, '#ffffff');

    pb.outline('#2c4669');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 22, colH: 14, label: 'Cloudominium Ionic Pillar'
    };
  }

  // G2. rd_rainbow_fountain (86x56, animated shimmering 6-color rainbow cascade + glowPoints!)
  function buildRdRainbowFountain() {
    const w = 86, h = 56;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 43, groundY = 52;
    drawShadow(ctx, cx, groundY + 1, 40, 6, 0.22);
    const pb = new PixelBuf(w, h);

    // Upper sculpted cloud waterfall spring pedestal (back-center, y: 5..26)
    drawCloudShape(pb, [
      { x: cx, y: 16, rx: 22, ry: 10 },
      { x: cx - 18, y: 19, rx: 12, ry: 8 },
      { x: cx + 18, y: 19, rx: 12, ry: 8 },
      { x: cx, y: 9, rx: 14, ry: 6 }
    ], null);
    // Golden Greco waterfall spout arch atop the cloud!
    bevelRect(pb, 31, 6, 24, 5, '#fff099', '#e6b83e', '#9c7118');
    pb.ellipse(32, 9, 3, 2.5, '#ffd859'); pb.ellipse(54, 9, 3, 2.5, '#ffd859');

    // Expansive lower sculpted cloud fountain basin! (y: 26..52)
    drawCloudShape(pb, [
      { x: cx, y: 40, rx: 38, ry: 12 },
      { x: cx - 28, y: 42, rx: 14, ry: 9 },
      { x: cx + 28, y: 42, rx: 14, ry: 9 },
      { x: cx - 14, y: 45, rx: 16, ry: 7 },
      { x: cx + 14, y: 45, rx: 16, ry: 7 }
    ], null);
    // Golden elliptical basin rim
    pb.ellipse(cx, 37, 33, 10, '#e6b83e');
    pb.ellipse(cx, 36, 33, 9.5, '#fff099');

    // Shimmering glowing 6-color rainbow fountain pool water!
    const rCols = ['#ff5468', '#ff9e40', '#ffe854', '#5ee078', '#4dc4ff', '#b370ff'];
    for (let y = 28; y <= 44; y++) {
      for (let x = 12; x <= 74; x++) {
        if (Math.hypot((x - cx) / 31, (y - 36) / 8.2) > 1.0) continue;
        const band = Math.floor(((x - 14) / 10.5)) % 6;
        const wave = ((x + y) % 5 === 0);
        pb.set(x, y, wave ? '#ffffff' : rCols[Math.max(0, band)]);
      }
    }

    // Static base waterfall stream (will be overlaid seamlessly by animated shimmering cascade!)
    for (let bi = 0; bi < 6; bi++) {
      pb.rect(34 + bi * 3, 11, 3, 25, rCols[bi]);
    }
    // Misty white splash foam at waterfall landing
    pb.ellipse(cx, 36, 13, 3.2, '#ffffff');
    pb.ellipse(cx, 37, 10, 2, '#d9f5ff');

    pb.outline('#2c4669');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 6-frame smoothly flowing 6-color Rainbow Waterfall Cascade + mist sparkles!
    const flowFrames = [];
    const fx0 = 28, fy0 = 10, fw = 30, fh = 32;
    for (let f = 0; f < 6; f++) {
      const fpb = new PixelBuf(fw, fh);
      for (let bi = 0; bi < 6; bi++) {
        const bx = 6 + bi * 3;
        for (let py = 1; py <= 25; py++) {
          const shimmer = ((py - f * 2 + bi * 3 + 60) % 7);
          let col = rCols[bi];
          if (shimmer === 0) col = '#ffffff';
          else if (shimmer === 1) col = '#fff8db';
          fpb.rect(bx, py, 3, 1, col);
        }
      }
      // Bubbling white splash foam & drifting rainbow droplets at pool impact (local y=24..29)
      const spW = (f % 2 === 0) ? 12 : 13;
      fpb.ellipse(15, 26, spW, 2.8, '#ffffff');
      fpb.ellipse(15, 27, spW - 3, 1.6, '#d4f5ff');
      // Sparkling spray pixels hopping up!
      fpb.set(4 + (f % 3), 23 - (f % 2), '#ffffff');
      fpb.set(25 - (f % 3), 22 - ((f + 1) % 2), '#fff5ba');
      fpb.set(15 + ((f % 3) - 1) * 4, 21 - (f % 3), '#9ef2ff');
      flowFrames.push(fpb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 78, colH: 28,
      animPatches: [{ x: fx0, y: fy0, frames: flowFrames, fps: 10, desync: true }],
      glowPoints: [{ x: cx, y: 28, r: 78, color: '165, 232, 255', strength: 0.9, flicker: false }],
      label: 'Glowing Rainbow Waterfall Fountain'
    };
  }

  // G3. rd_cloud_lounger (70x38, 2 seats!)
  function buildRdCloudLounger() {
    const w = 70, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 35, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 32, 4.5, 0.22);
    const pb = new PixelBuf(w, h);

    // Super-fluffy sculpted cloud backrest billows! (y: 4..24)
    drawCloudShape(pb, [
      { x: 18, y: 13, rx: 11, ry: 8 },
      { x: 35, y: 11, rx: 13, ry: 8.5 },
      { x: 52, y: 13, rx: 11, ry: 8 },
      { x: 10, y: 22, rx: 8,  ry: 8 },
      { x: 60, y: 22, rx: 8,  ry: 8 },
      { x: 24, y: 26, rx: 15, ry: 7.5 },
      { x: 46, y: 26, rx: 15, ry: 7.5 }
    ], null);

    // Vibrant Rainbow Dash sky-cyan plush recessed seat cushions with crisp cloud crease shadow!
    pb.rect(13, 19, 44, 1, '#3069a6'); // deep recessed backrest crease!
    bevelRect(pb, 13, 20, 44, 7, '#8ae0ff', '#45b5ff', '#237bc4');
    pb.rect(34, 20, 2, 7, '#286eb0'); // twin seat cushion split
    // Fluffy front cloud apron puffs along bottom!
    drawCloudShape(pb, [
      { x: 16, y: 29, rx: 10, ry: 4.5 },
      { x: 35, y: 30, rx: 12, ry: 4.5 },
      { x: 54, y: 29, rx: 10, ry: 4.5 }
    ], null);
    // Golden Wonderbolts lightning-bolt throw pillow nestled on left!
    drawPillow(pb, 14, 14, 11, 7, '#4d7ad9', '#2b4fa3', '#1c3573', '#142654');
    pb.fillPoly([[20, 15], [17, 18], [20, 18], [18, 20], [22, 17], [19, 17]], '#ffe347');
    // Tiny rainbow stripe throw blanket draped over right armrest!
    const rCols = ['#ff4d5a', '#ff9638', '#ffe347', '#59d96b', '#47b8ff', '#a866ff'];
    for (let i = 0; i < 6; i++) pb.rect(52 + i, 17, 1, 9, rCols[i]);

    pb.outline('#2c4669');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 62, colH: 20,
      seats: [
        { dx: -12, dy: -8, lift: 6 },
        { dx: 12,  dy: -8, lift: 6 }
      ],
      label: 'Fluffy Cloud Sofa Lounger'
    };
  }

  // G4. rd_cloud_bed (64x48, seats) — Fluffy Cloud Bed with Wonderbolts Lightning Blanket!
  function buildRdCloudBed() {
    const w = 64, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 32, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 29, 4.5, 0.22);
    const pb = new PixelBuf(w, h);

    // Sculpted billowy cloud headboard & cloud base frame!
    drawCloudShape(pb, [
      { x: 16, y: 12, rx: 10, ry: 7 },
      { x: 32, y: 9,  rx: 13, ry: 7.5 },
      { x: 48, y: 12, rx: 10, ry: 7 },
      { x: 10, y: 36, rx: 8,  ry: 7 },
      { x: 54, y: 36, rx: 8,  ry: 7 },
      { x: 24, y: 39, rx: 14, ry: 6 },
      { x: 40, y: 39, rx: 14, ry: 6 }
    ], null);
    // Golden lightning-wing emblem inlaid in cloud headboard!
    pb.rect(28, 8, 8, 2, '#ffe347'); pb.rect(25, 7, 3, 2, '#fff5a6'); pb.rect(36, 7, 3, 2, '#fff5a6');

    // Sky-cyan & gold-piped fluffy pillows (pop crisply against the snowy white cloud headboard!)
    drawPillow(pb, 11, 16, 20, 8, '#c2f0ff', '#6bc8ff', '#3b9be0', '#2b6da8');
    drawPillow(pb, 33, 16, 20, 8, '#c2f0ff', '#6bc8ff', '#3b9be0', '#2b6da8');
    pb.rect(14, 18, 14, 1, '#fff29e'); pb.rect(36, 18, 14, 1, '#fff29e');

    // Vibrant Wonderbolts Navy-Blue & Gold Lightning-Bolt Blanket! (y: 23..40)
    bevelRect(pb, 9, 24, 46, 15, '#4780eb', '#2653b8', '#173680');
    // Cyan sky-blue folded sheet cuff + yellow racing stripe!
    pb.rect(9, 23, 46, 3, '#75d6ff');
    pb.rect(9, 26, 46, 2, '#ffe347');
    // Bold golden Wonderbolts lightning bolt across blanket center!
    pb.fillPoly([[35, 28], [26, 33], [32, 33], [28, 38], [38, 32], [32, 32]], '#ffe347');
    pb.set(34, 29, '#ffffff'); pb.set(30, 34, '#fff7b3');
    // Flanking sky-blue chevron speed wings
    pb.line(14, 31, 21, 34, '#75d6ff', 2);
    pb.line(50, 31, 43, 34, '#75d6ff', 2);

    // Extra soft white cloud tufts hugging the front footboard edge!
    drawCloudShape(pb, [
      { x: 14, y: 41, rx: 9, ry: 3.8 },
      { x: 32, y: 42, rx: 11, ry: 3.8 },
      { x: 50, y: 41, rx: 9, ry: 3.8 }
    ], null);

    pb.outline('#2c4669');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 56, colH: 28,
      seats: [{ dx: 0, dy: -10, lift: 7 }],
      label: "Rainbow Dash's Wonderbolts Cloud Bed"
    };
  }

  // G5. rd_wonderbolts_poster (46x38, wallProp/decal)
  function buildRdWonderboltsPoster() {
    const w = 46, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 23, groundY = 36;
    const pb = new PixelBuf(w, h);

    // Sleek navy & gold poster border with silver corner star-pins!
    bevelRect(pb, 2, 2, 42, 34, '#fff099', '#e6b83e', '#9c7118');
    // Deep sky-to-navy racing gradient poster backdrop (x: 5..40, y: 5..32)
    for (let y = 5; y <= 32; y++) {
      const col = y < 14 ? '#3d8be6' : (y < 24 ? '#2359b8' : '#183c87');
      pb.rect(5, y, 36, 1, col);
    }
    // Dynamic white & sky-cyan contrail speed streaks!
    pb.line(6, 28, 39, 9, '#75d6ff', 2);
    pb.line(6, 30, 39, 13, '#ffffff', 1);
    pb.line(6, 22, 33, 6, '#59b5ff', 1);

    // Iconic Golden-Winged Wonderbolts Lightning Emblem right in center!
    // Left & right sweeping golden wings
    pb.fillPoly([[cx - 2, 18], [8, 12], [11, 17], [9, 20], [cx - 2, 22]], '#ffd838');
    pb.fillPoly([[cx + 2, 18], [38, 12], [35, 17], [37, 20], [cx + 2, 22]], '#ffd838');
    pb.line(10, 14, cx - 3, 18, '#fff7b3', 1);
    pb.line(36, 14, cx + 3, 18, '#fff7b3', 1);
    // Bold central lightning bolt
    pb.fillPoly([[cx + 3, 7], [cx - 5, 19], [cx + 1, 19], [cx - 3, 30], [cx + 6, 17], [cx, 17]], '#ffe84d');
    pb.line(cx + 2, 9, cx - 2, 17, '#ffffff', 1);
    // Silver corner pins
    for (const [px, py] of [[4, 4], [40, 4], [4, 32], [40, 32]]) pb.rect(px, py, 2, 2, '#e8f5ff');

    pb.outline('#1c2f54');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 0, colH: 0, decal: true, wallProp: true,
      label: 'Wonderbolts Squadron Wall Poster'
    };
  }

  // G6. rd_trophy_shelf (54x54, animated sparkle glint!)
  function buildRdTrophyShelf() {
    const w = 54, h = 54;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 27, groundY = 50;
    drawShadow(ctx, cx, groundY + 1, 24, 4, 0.22);
    const pb = new PixelBuf(w, h);

    // Sculpted cloud pedestal cabinet with golden neoclassical molding (y: 22..50)
    drawCloudShape(pb, [
      { x: 14, y: 45, rx: 10, ry: 5 },
      { x: 27, y: 46, rx: 13, ry: 5 },
      { x: 40, y: 45, rx: 10, ry: 5 }
    ], null);
    bevelRect(pb, 6, 22, 42, 24, '#ffffff', '#e6f4ff', '#adcff0');
    bevelRect(pb, 4, 20, 46, 4, '#fff099', '#e6b83e', '#9c7118');
    // Lower trophy display shelf recess
    pb.rect(10, 27, 34, 15, '#5b8ec7');
    pb.rect(10, 27, 34, 2, '#3d6da6');

    // === HERO TOP: GLEAMING BEST YOUNG FLIER CUP TROPHY! (center: x=20..34, y: 4..20) ===
    bevelRect(pb, 22, 17, 10, 3, '#8c562c', '#593317', '#381e0d'); // mahogany trophy plaque base
    pb.rect(26, 13, 2, 4, '#e6b83e'); // stem
    // Golden chalice cup + winged handles!
    pb.ellipse(cx, 9, 5.5, 4.5, '#f0c138');
    pb.ellipse(cx - 1, 8, 3.5, 3, '#fff099');
    pb.set(cx - 2, 7, '#ffffff');
    pb.rect(22, 5, 10, 2, '#ffe875'); // flared rim
    // Left & right golden wing handles!
    pb.fillPoly([[21, 7], [17, 5], [18, 10], [21, 11]], '#ffd859');
    pb.fillPoly([[33, 7], [37, 5], [36, 10], [33, 11]], '#ffd859');

    // Left top: Silver Racing Cup
    pb.rect(9, 17, 6, 3, '#5c6b80');
    pb.ellipse(12, 13, 3.2, 3, '#d9ebff'); pb.set(11, 12, '#ffffff');
    // Right top: Golden Winged Medal Stand!
    pb.rect(39, 17, 6, 3, '#5c6b80');
    pb.ellipse(42, 13, 3.2, 3.2, '#ffd847'); pb.set(41, 12, '#ffffff');
    pb.rect(41, 10, 2, 2, '#e63956');

    // Lower shelf: Colorful 1st-Place Blue/Red/Gold Racing Ribbons & Bronze Horseshoe!
    const ribbons = [[15, '#3d8be6', '#ffe347'], [24, '#e63956', '#fff099'], [33, '#52c76b', '#ffe347']];
    for (const [rx, rc, rmid] of ribbons) {
      pb.rect(rx - 1, 35, 2, 6, rc); pb.rect(rx + 1, 35, 2, 5, rc); // ribbon tails
      pb.ellipse(rx, 33, 3, 3, rc);
      pb.ellipse(rx, 33, 1.5, 1.5, rmid);
    }
    pb.ellipse(40, 35, 3, 3.5, '#ffd859'); pb.ellipse(40, 34, 1.5, 2, '#5b8ec7'); // golden horseshoe!

    pb.outline('#2c4669');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const glint = buildSparklePatch({
      points: [
        { x: 24, y: 7,  col: '#fff7b3', big: true,  offset: 0 },
        { x: 11, y: 12, col: '#ffffff', big: false, offset: 4 },
        { x: 42, y: 12, col: '#ffe875', big: false, offset: 8 }
      ],
      frames: 12, fps: 5, desync: true
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 46, colH: 16,
      animPatches: [glint],
      label: 'Best Young Flier Trophy Shelf'
    };
  }

  // G7. rd_daring_do_shelf (44x48)
  function buildRdDaringDoShelf() {
    const w = 44, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 19, 3.5, 0.22);
    const pb = new PixelBuf(w, h);

    // Fluffy cloud mini-bookshelf cabinet (y: 13..44)
    drawCloudShape(pb, [
      { x: 10, y: 40, rx: 8, ry: 4.5 },
      { x: 22, y: 41, rx: 11, ry: 4.5 },
      { x: 34, y: 40, rx: 8, ry: 4.5 }
    ], null);
    bevelRect(pb, 5, 15, 34, 26, '#ffffff', '#e3f2ff', '#a8cef0');
    bevelRect(pb, 4, 13, 36, 3, '#ffffff', '#d4ecff', '#8fbce3');

    // 2 shelves brimming with Daring Do adventure novels + rolled treasure map!
    // Shelf 1: Colorful Daring Do Adventure Series! (sapphire, jungle green, gold, crimson!)
    pb.rect(8, 17, 28, 10, '#4f7cb3');
    drawBookRow(pb, 9, 26, 26, 9, 211, true);
    bevelRect(pb, 7, 27, 30, 2, '#ffffff', '#c7e3fa', '#8cb8e0');
    // Shelf 2: More novels + ancient golden sapphire statue & rolled map!
    pb.rect(8, 29, 28, 10, '#4f7cb3');
    drawBookRow(pb, 9, 38, 15, 9, 233, false);
    // Rolled adventure treasure map + tiny golden idol!
    pb.rect(25, 35, 9, 3, '#f5e4bc'); pb.rect(29, 35, 2, 3, '#d94545');
    pb.rect(27, 30, 4, 5, '#ffd847'); pb.set(28, 31, '#59d6ff');

    // TOP HERO PROP: Daring Do's Iconic Khaki Pith Helmet + Adventure Compass!
    // Pith helmet (x: 11..27, y: 5..14)
    pb.ellipse(19, 11, 8, 2.5, '#c9ab73'); // wide oval brim
    pb.ellipse(19, 9, 5.5, 4.2, '#e6cc99'); // domed khaki crown
    pb.ellipse(18, 8, 3.5, 2.5, '#f7e5be');
    pb.rect(14, 10, 10, 2, '#9c6e38'); // brown leather hatband
    pb.set(19, 5, '#c9ab73'); // top button
    // Brass compass on right
    pb.ellipse(32, 11, 3, 2, '#e6b83e');
    pb.ellipse(32, 11, 2, 1.2, '#ffffff');
    pb.set(32, 11, '#e63946');

    pb.outline('#2c4669');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 38, colH: 14, label: 'Daring Do Adventure Bookshelf'
    };
  }

  // G8. rd_weather_bag (34x52) — Cloud-Punching Training Bag & Weather-Patrol Goggles Stand!
  function buildRdWeatherBag() {
    const w = 34, h = 52;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 17, groundY = 48;
    drawShadow(ctx, cx, groundY + 1, 12, 3.5, 0.23);
    const pb = new PixelBuf(w, h);

    // Sturdy golden training gallows stand mounted on a heavy cloud base! (y: 4..48)
    drawCloudShape(pb, [
      { x: 17, y: 45, rx: 11, ry: 4 },
      { x: 9,  y: 46, rx: 5,  ry: 3 },
      { x: 25, y: 46, rx: 5,  ry: 3 }
    ], null);
    // Vertical golden upright pole on left + top cantilevered arm
    bevelRect(pb, 6, 6, 4, 39, '#fff099', '#e6b83e', '#9c7118');
    bevelRect(pb, 6, 4, 19, 4, '#fff099', '#e6b83e', '#9c7118');
    pb.line(9, 13, 14, 7, '#c99728', 2); // diagonal support brace
    // Iron chain suspending the cloud-punching bag!
    pb.rect(20, 8, 2, 5, '#8a99ad'); pb.set(20, 10, '#dceeff');

    // Heavy Thundercloud-Grey Cloud-Punching Training Bag! (x: 15..27, y: 13..37)
    pb.ellipse(21, 25, 6.2, 11.5, '#596b85');
    pb.ellipse(20, 24, 5, 10, '#788ca8');
    pb.ellipse(19, 22, 2.8, 7, '#9db2cf');
    // Scalloped stormcloud ridges + bright yellow lightning-bolt target badge!
    pb.rect(16, 15, 10, 2, '#ffe347');
    pb.rect(16, 33, 10, 2, '#ffe347');
    pb.fillPoly([[22, 20], [18, 25], [21, 25], [19, 30], [24, 24], [21, 24]], '#ffe347');
    pb.set(21, 21, '#ffffff');

    // Hanging Weather-Patrol Cyan/Amber Goggles on left side peg! (x: 2..10, y: 20..28)
    pb.rect(3, 19, 4, 2, '#c99728');
    pb.rect(2, 21, 7, 4, '#3d4f6b');
    pb.rect(3, 22, 2, 2, '#75e6ff'); pb.set(3, 22, '#ffffff');
    pb.rect(6, 22, 2, 2, '#75e6ff'); pb.set(6, 22, '#ffffff');

    pb.outline('#253652');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 20, colH: 14, label: 'Cloud-Punching Bag & Goggles Stand'
    };
  }

  // G9. pet_tank (28x26, animated spinning propeller cap + gentle hover!)
  function buildPetTank() {
    const w = 28, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 14, groundY = 22;
    drawShadow(ctx, cx, groundY + 1, 10, 3, 0.20);
    const pb = new PixelBuf(w, h);

    // Fluffy cloud cushion beneath hovering Tank! (y: 16..22)
    drawCloudShape(pb, [
      { x: cx, y: 19, rx: 10, ry: 3.5 },
      { x: 7,  y: 20, rx: 4.5, ry: 2.5 },
      { x: 21, y: 20, rx: 4.5, ry: 2.5 }
    ], null);
    pb.outline('#355682');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 8-frame hovering adorable green tortoise Tank with spinning golden magical propeller!
    const frames = [];
    for (let f = 0; f < 8; f++) {
      const tpb = new PixelBuf(26, 20);
      // Local offset x=1, y=0 -> world (1..26, 0..19)
      const hoverY = (f >= 2 && f <= 5) ? -1 : 0;
      const by = 12 + hoverY;

      // Little olive-green tortoise legs paddling happily in mid-air!
      const kick = (f % 4 < 2) ? 0 : 1;
      tpb.rect(8, by + 2 + kick, 3, 3, '#629c45');
      tpb.rect(16, by + 3 - kick, 3, 2, '#4d7d34');
      // Domed hexagonal amber-brown patterned tortoise shell!
      tpb.ellipse(13, by, 6.2, 4.5, '#6b4728');
      tpb.ellipse(13, by - 1, 5.2, 3.6, '#9c6e3b');
      tpb.ellipse(12, by - 2, 3.2, 2.2, '#bd8c52');
      // Shell scute pattern lines + yellow plastron belly rim
      tpb.rect(11, by - 3, 1, 4, '#54351c'); tpb.rect(15, by - 3, 1, 4, '#54351c');
      tpb.rect(8, by + 2, 10, 2, '#e8cf7d');
      // Golden magic propeller harness straps wrapping shell!
      tpb.rect(12, by - 4, 2, 7, '#ffd847');
      tpb.rect(11, by - 6, 4, 2, '#e6b83e'); // rotor mast hub

      // Adorable olive-green tortoise head & happy smile poking right!
      tpb.ellipse(20, by + 1, 3.2, 2.6, '#75b552');
      tpb.ellipse(20, by, 2.2, 1.5, '#99db6e');
      tpb.set(21, by, '#241a2b');     // happy eye!
      tpb.set(22, by + 2, '#477330'); // cute smile

      // Outline Tank's tortoise body & harness first (keeps spinning propeller blades light & airy!)
      tpb.outline('#2a3b24');

      // Iconic SPINNING Miniature Golden-Trimmed Propeller Rotor + crisp airy magic blur!
      const spin = f % 4;
      const ry = by - 7;
      tpb.rect(12, ry - 1, 2, 2, '#ffd847'); // golden rotor spinner cap
      if (spin === 0) {
        tpb.rect(5, ry, 16, 1, '#75ebff');
        tpb.rect(7, ry, 12, 1, '#ffffff');
        tpb.rect(11, ry, 4, 1, '#ffe347');
      } else if (spin === 1) {
        tpb.rect(8, ry, 10, 1, '#b8f7ff');
        tpb.rect(10, ry, 6, 1, '#ffd847');
        tpb.set(6, ry - 1, '#75ebff'); tpb.set(19, ry + 1, '#75ebff');
      } else if (spin === 2) {
        tpb.rect(6, ry, 14, 1, '#59d6ff');
        tpb.rect(9, ry, 8, 1, '#ffffff');
        tpb.rect(12, ry, 2, 1, '#ffe347');
      } else {
        tpb.rect(9, ry, 8, 1, '#d4faff');
        tpb.rect(11, ry, 4, 1, '#ffd847');
        tpb.set(19, ry - 1, '#75ebff'); tpb.set(6, ry + 1, '#75ebff');
      }
      // Subtle cyan magic shimmer pixel beneath hovering Tank!
      if (f % 2 === 0) tpb.set(13 + ((f === 2) ? 3 : -3), by + 5, '#9ef2ff');

      frames.push(tpb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 18, colH: 12,
      animPatches: [{ x: 1, y: 0, frames, fps: 12, desync: true }],
      glowPoints: [{ x: cx, y: 6, r: 26, color: '112, 232, 255', strength: 0.65, flicker: false }],
      label: 'Tank with Spinning Propeller Cap'
    };
  }

  // ===========================================================================
  // COMPLETE SPRITE REGISTRY (72 HANDCRAFTED INTERIOR SPRITES!)
  // ===========================================================================
  const BUILDERS = {
    // A. Shared Architectural & Cozy Essentials (14)
    door_mat_exit:         buildDoorMatExit,
    stairs_wood_up:        buildStairsWoodUp,
    stairs_pink_up:        buildStairsPinkUp,
    stairs_violet_up:      buildStairsVioletUp,
    stairs_cloud_up:       buildStairsCloudUp,
    lamp_floor_warm:       buildLampFloorWarm,
    fireplace_hearth:      buildFireplaceHearth,
    potted_fern:           buildPottedFern,
    rug_star_purple:       buildRugStarPurple,
    rug_pastel_check:      buildRugPastelCheck,
    rug_velvet_royal:      buildRugVelvetRoyal,
    rug_patchwork_apple:   buildRugPatchworkApple,
    rug_floral_meadow:     buildRugFloralMeadow,
    rug_cloud_rainbow:     buildRugCloudRainbow,

    // B. 1. Golden Oak Library — Twilight Sparkle (10)
    lib_bookshelf_tall:    buildLibBookshelfTall,
    lib_bookshelf_short:   buildLibBookshelfShort,
    lib_globe_table:       buildLibGlobeTable,
    lib_podium:            buildLibPodium,
    lib_telescope:         buildLibTelescope,
    lib_twilight_bed:      buildLibTwilightBed,
    lib_spike_basket:      buildLibSpikeBasket,
    lib_trapdoor:          buildLibTrapdoor,
    lib_book_stack:        buildLibBookStack,
    pet_owlowiscious:      buildPetOwlowiscious,
    lib_star_cushion:      () => buildLibStarCushion('purple'),
    lib_star_cushion_pink: () => buildLibStarCushion('pink'),

    // C. 2. Sugarcube Corner — Pinkie Pie (17)
    sc_display_case:       buildScDisplayCase,
    sc_register_counter:   buildScRegisterCounter,
    sc_cafe_table:         buildScCafeTable,
    sc_cafe_chair:         buildScCafeChair,
    sc_oven_brick:         buildScOvenBrick,
    sc_baking_table:       buildScBakingTable,
    sc_pinkie_bed:         buildScPinkieBed,
    sc_party_cannon:       buildScPartyCannon,
    sc_balloon_cluster:    buildScBalloonCluster,
    pet_gummy:             buildPetGummy,
    sc_kitchen_shelf:      buildScKitchenShelf,
    sc_cake_rack:          buildScCakeRack,
    sc_mixer_counter:      buildScMixerCounter,
    sc_flour_sacks:        buildScFlourSacks,
    sc_kitchen_stool:      buildScKitchenStool,
    sc_kitchen_mat:        buildScKitchenMat,
    sc_hanging_pots:       buildScHangingPots,

    // D. 3. Carousel Boutique — Rarity (10)
    cb_fitting_dais:       buildCbFittingDais,
    cb_triptych_mirror:    buildCbTriptychMirror,
    cb_mannequin_gala:     buildCbMannequinGala,
    cb_mannequin_violet:   buildCbMannequinViolet,
    cb_sewing_desk:        buildCbSewingDesk,
    cb_fabric_shelf:       buildCbFabricShelf,
    cb_fainting_couch:     buildCbFaintingCouch,
    cb_rarity_bed:         buildCbRarityBed,
    cb_gem_vanity:         buildCbGemVanity,
    pet_opalescence:       buildPetOpalescence,

    // E. 4. Sweet Apple Acres Farmhouse — Applejack (10)
    aj_dining_table:       buildAjDiningTable,
    aj_wood_chair:         buildAjWoodChair,
    aj_kitchen_stove:      buildAjKitchenStove,
    aj_pantry_shelf:       buildAjPantryShelf,
    aj_rocking_chair:      buildAjRockingChair,
    aj_quilt_bed:          buildAjQuiltBed,
    aj_ab_bed:             buildAjAbBed,
    aj_family_portrait:    buildAjFamilyPortrait,
    aj_cider_barrels:      buildAjCiderBarrels,
    pet_winona:            buildPetWinona,

    // F. 5. Fluttershy's Cottage — Fluttershy (9)
    fs_floral_armchair:    buildFsFloralArmchair,
    fs_tea_table:          buildFsTeaTable,
    fs_flower_shelf:       buildFsFlowerShelf,
    fs_birdhouse_stand:    buildFsBirdhouseStand,
    fs_critter_nook:       buildFsCritterNook,
    fs_honey_corner:       buildFsHoneyCorner,
    fs_leaf_bed:           buildFsLeafBed,
    fs_window_planter:     buildFsWindowPlanter,
    pet_angel:             buildPetAngel,

    // G. 6. Cloudominium — Rainbow Dash (9)
    rd_cloud_column:       buildRdCloudColumn,
    rd_rainbow_fountain:   buildRdRainbowFountain,
    rd_cloud_lounger:      buildRdCloudLounger,
    rd_cloud_bed:          buildRdCloudBed,
    rd_wonderbolts_poster: buildRdWonderboltsPoster,
    rd_trophy_shelf:       buildRdTrophyShelf,
    rd_daring_do_shelf:    buildRdDaringDoShelf,
    rd_weather_bag:        buildRdWeatherBag,
    pet_tank:              buildPetTank
  };

  const KEYS = Object.keys(BUILDERS);
  const _cache = Object.create(null);

  function registerSprites(buildersMap) {
    if (!buildersMap) return;
    const keys = Object.keys(buildersMap);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      BUILDERS[k] = buildersMap[k];
      delete _cache[k];
      if (KEYS.indexOf(k) === -1) KEYS.push(k);
    }
  }

  function get(key) {
    if (!Object.prototype.hasOwnProperty.call(BUILDERS, key)) return null;
    if (!_cache[key]) _cache[key] = BUILDERS[key]();
    return _cache[key];
  }

  function createInteriorSprites(forceRebuild) {
    const out = Object.create(null);
    for (let i = 0; i < KEYS.length; i++) {
      const k = KEYS[i];
      if (forceRebuild || !_cache[k]) _cache[k] = BUILDERS[k]();
      out[k] = _cache[k];
    }
    return out;
  }

  const _helpers = {
    bevelRect,
    fillWood,
    drawPillow,
    BOOK_COLS,
    drawBookRow,
    drawCupcake,
    drawSixPointStar,
    drawCloudShape,
    buildBlinkPatch
  };

  return {
    createInteriorSprites,
    get,
    registerSprites,
    KEYS,
    _helpers
  };
})();

if (typeof window !== 'undefined') {
  window.PonyvilleInteriorSprites = PonyvilleInteriorSprites;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = PonyvilleInteriorSprites;
}
