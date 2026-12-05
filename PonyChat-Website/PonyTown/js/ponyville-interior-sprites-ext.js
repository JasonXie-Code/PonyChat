// =============================================================================
// PONYVILLE INTERIOR SPRITE EXTENSION LIBRARY — Strict 1:1 Logical Pixel Art
// Civic Halls, Barn, CMC, Coop, Train Station, School, Hospital, Day Spa,
// Ponyville Shops, Bowling Alley, Clock Tower, Zecora's Hut & Cottage Furniture
// Scale reference: Standing Pony = 39x46 logical px (seated ~36px, shadow ~28x10)
// Registers into PonyvilleInteriorSprites via registerSprites(EXT_BUILDERS).
// =============================================================================
(function (global) {
  'use strict';

  const ST = global.PonyvilleSpriteTools;
  const IS = global.PonyvilleInteriorSprites;
  if (!ST || !IS || !IS._helpers) {
    throw new Error('ponyville-interior-sprites-ext.js requires PonyvilleSpriteTools and PonyvilleInteriorSprites');
  }

  const {
    makeCanvas, hash2, PixelBuf, drawShadow, drawSparkle,
    buildFlamePatch, buildSparklePatch, buildClockPatch
  } = ST;

  const {
    bevelRect, fillWood, drawPillow, BOOK_COLS, drawBookRow,
    drawCupcake, drawSixPointStar, drawCloudShape, buildBlinkPatch
  } = IS._helpers;

  // ---------------------------------------------------------------------------
  // SHARED EXTENSION PIXEL-ART HELPERS (STRICT 1:1 LOGICAL PIXELS)
  // ---------------------------------------------------------------------------

  const OAK = { hi: '#d49d63', mid: '#a36b3b', sh: '#6e401d', seam: '#593215', grain: '#8c572c' };
  const MAHOGANY = { hi: '#b56348', mid: '#873d2b', sh: '#572217', seam: '#451910', grain: '#703020' };
  const PINE = { hi: '#ebc384', mid: '#cc9a58', sh: '#946530', seam: '#7a5022', grain: '#b58445' };
  const CEDAR = { hi: '#e3a168', mid: '#bd7542', sh: '#874c25', seam: '#6e3b1b', grain: '#a36034' };
  const DARKWOOD = { hi: '#8c6143', mid: '#634029', sh: '#3d2415', seam: '#2e1a0f', grain: '#523320' };

  function buildSteamPatch(x, y, w, h, rgb, wisps) {
    const col = rgb || '255, 250, 245';
    const pts = wisps || [Math.floor(w * 0.3), Math.floor(w * 0.65)];
    const frameCount = 8;
    const frames = [];
    for (let f = 0; f < frameCount; f++) {
      const { c, ctx } = makeCanvas(w, h);
      for (let wi = 0; wi < pts.length; wi++) {
        const bx = pts[wi];
        const phase = (f + wi * 3) % frameCount;
        const progress = phase / frameCount;
        const py = Math.round(h - 2 - progress * (h - 3));
        const sway = (phase === 2 || phase === 3) ? 1 : (phase === 6 ? -1 : 0);
        const alpha = progress < 0.25 ? 0.55 : (progress < 0.72 ? 0.72 : 0.34);
        ctx.fillStyle = `rgba(${col}, ${alpha})`;
        ctx.fillRect(bx + sway, py, 1, 2);
        if (progress > 0.2 && progress < 0.85) {
          ctx.fillStyle = `rgba(${col}, ${(alpha * 0.65).toFixed(2)})`;
          ctx.fillRect(bx + sway + (wi % 2 === 0 ? 1 : -1), py - 1, 1, 1);
        }
      }
      frames.push(c);
    }
    return { x, y, frames, fps: 5, desync: true };
  }

  function drawApple(pb, cx, cy, body, hi, leaf) {
    pb.ellipse(cx, cy, 2.2, 2.0, body || '#db2839');
    pb.set(cx - 1, cy - 1, hi || '#ff949e');
    pb.set(cx, cy - 2, leaf || '#59b347');
  }

  function drawBottle(pb, x, y, h, col, hi, cork) {
    const bh = Math.max(4, h || 6);
    pb.rect(x, y + 2, 4, bh - 2, col);
    pb.rect(x, y + 3, 1, Math.max(1, bh - 4), hi);
    pb.rect(x + 1, y + 1, 2, 1, col);
    pb.rect(x + 1, y, 2, 1, cork || '#c99359');
  }

  function drawDeskLamp(pb, cx, baseY, shadeHi, shadeMid, shadeSh) {
    pb.rect(cx - 3, baseY - 1, 6, 2, '#b8882c');
    pb.rect(cx - 2, baseY - 2, 4, 1, '#e6b83e');
    pb.rect(cx - 1, baseY - 7, 2, 5, '#d9ab3f');
    pb.set(cx - 1, baseY - 6, '#fff099');
    pb.rect(cx - 4, baseY - 10, 8, 3, shadeMid);
    pb.rect(cx - 3, baseY - 11, 6, 1, shadeHi);
    pb.rect(cx - 4, baseY - 8, 8, 1, shadeSh);
    pb.rect(cx - 2, baseY - 7, 4, 1, '#fff5b8');
  }

  function drawTowelRoll(pb, x, y, len, hi, mid, sh) {
    pb.rect(x, y, len, 4, mid);
    pb.rect(x, y, len, 1, hi);
    pb.rect(x, y + 3, len, 1, sh);
    // Spiral end-cap on left
    pb.rect(x, y + 1, 2, 2, hi);
    pb.set(x + 1, y + 2, sh);
  }

  function drawLotus(pb, cx, cy, hi, mid, sh, core) {
    pb.ellipse(cx, cy + 1, 4.2, 2.0, sh);
    pb.ellipse(cx - 2, cy, 2.4, 1.8, mid);
    pb.ellipse(cx + 2, cy, 2.4, 1.8, mid);
    pb.ellipse(cx, cy - 1, 2.2, 2.4, hi);
    pb.set(cx, cy, core || '#ffe866');
  }

  function drawGearWheel(pb, cx, cy, r, teeth, angle, hi, mid, sh, holeR) {
    const rOuter = r + 2.3;
    const rInner = Math.max(2, holeR || Math.round(r * 0.34));
    const x0 = Math.floor(cx - rOuter - 1), x1 = Math.ceil(cx + rOuter + 1);
    const y0 = Math.floor(cy - rOuter - 1), y1 = Math.ceil(cy + rOuter + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx, dy = y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > rOuter || dist < rInner) continue;
        const a = Math.atan2(dy, dx) + angle;
        const toothWave = Math.cos(a * teeth);
        const edgeR = toothWave > 0.15 ? rOuter : r;
        if (dist > edgeR) continue;
        // Cut 4 spokes inside wheel body if large enough
        if (r >= 9 && dist > rInner + 2 && dist < r - 2.6) {
          const spoke = Math.abs(Math.sin((a + Math.PI * 0.25) * 2));
          if (spoke > 0.36) continue;
        }
        const light = (-dx - dy) / Math.max(1, rOuter);
        let col = mid;
        if (dist <= rInner + 1.4 || light > 0.35) col = hi;
        else if (light < -0.35 || dist > r + 0.5) col = sh;
        pb.set(x, y, col);
      }
    }
    // Center axle pin
    pb.ellipse(cx, cy, Math.max(1.2, rInner * 0.55), Math.max(1.2, rInner * 0.55), sh);
    pb.set(cx - 1, cy - 1, hi);
  }

  function drawSimpleClockFace(pb, cx, cy, r) {
    pb.ellipse(cx, cy, r + 1.5, r + 1.5, '#d9ab3f');
    pb.ellipse(cx - 0.5, cy - 0.5, r + 1, r + 1, '#fff099');
    pb.ellipse(cx, cy, r, r, '#fff9e6');
    pb.ellipse(cx + 0.5, cy + 0.5, r - 1, r - 1, '#f2e6c9');
    pb.ellipse(cx - 0.5, cy - 0.5, r - 1.5, r - 1.5, '#fffcf2');
    // Cardinal 12/3/6/9 ticks
    pb.set(cx, cy - Math.round(r - 1.5), '#47301c');
    pb.set(cx, cy + Math.round(r - 1.5), '#47301c');
    pb.set(cx - Math.round(r - 1.5), cy, '#47301c');
    pb.set(cx + Math.round(r - 1.5), cy, '#47301c');
  }

  // ===========================================================================
  // SECTION 1: TOWN HALL (th_*, 6 SPRITES)
  // ===========================================================================

  // 1.1 th_podium (38x38, col 34x16)
  function buildThPodium() {
    const w = 38, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 19, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 16, 3.8, 0.25);
    const pb = new PixelBuf(w, h);

    // Stepped carved oak podium plinth
    bevelRect(pb, 5, 30, 28, 4, '#d9a468', '#a36b3b', '#633818');
    // Main fluted civic oak body
    fillWood(pb, 7, 13, 24, 18, OAK, true);
    bevelRect(pb, 9, 15, 20, 14, '#c78c52', '#945d31', '#613718');
    // Gold molding frame on front panel
    pb.rect(10, 16, 18, 1, '#ffd859');
    pb.rect(10, 27, 18, 1, '#b88524');
    pb.rect(10, 16, 1, 12, '#ffe47a');
    pb.rect(27, 16, 1, 12, '#9c6e18');
    // Ponyville Golden Sun Crest emblem in center
    pb.ellipse(cx, 22, 3.6, 3.6, '#e6b83e');
    pb.ellipse(cx, 22, 2.4, 2.4, '#fff099');
    for (const [dx, dy] of [[0, -5], [0, 5], [-5, 0], [5, 0], [-3, -3], [3, -3], [-3, 3], [3, 3]]) {
      pb.set(cx + dx, 22 + dy, '#ffd859');
    }
    // Sloped speaker lectern top with burgundy velvet mat & speech parchment
    pb.fillPoly([[4, 9], [34, 9], [36, 14], [2, 14]], '#b57b45');
    pb.rect(4, 9, 30, 2, '#e0ac70');
    pb.rect(2, 13, 34, 2, '#693d1c');
    pb.rect(10, 10, 18, 3, '#b82e45'); // velvet mat
    pb.rect(14, 9, 10, 3, '#fff7e3'); // speech notes
    pb.rect(15, 10, 7, 1, '#785a46');
    // Curved chrome gooseneck microphone on right!
    pb.bezierBranch(28, 10, 30, 5, 24, 4, 0.9, 0.9, (x, y, t, side) => side > 0 ? '#d8e4f0' : '#6b7685');
    pb.ellipse(23, 4, 1.8, 1.5, '#596370');
    pb.set(22, 3, '#ffffff');
    // Tiny gavel on left side of lectern
    pb.rect(7, 10, 4, 2, '#6e3d1e');
    pb.rect(9, 11, 3, 1, '#d9a468');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 34, colH: 16, label: 'Town Hall Civic Podium'
    };
  }

  // 1.2 th_council_bench (68x28, col 64x14, 2 seats)
  function buildThCouncilBench() {
    const w = 68, h = 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 34, groundY = 24;
    drawShadow(ctx, cx, groundY + 1, 31, 3.8, 0.25);
    const pb = new PixelBuf(w, h);

    // Carved mahogany bench legs & under-stretcher
    for (const lx of [6, 32, 58]) {
      bevelRect(pb, lx, 18, 4, 6, '#b56348', '#803726', '#4d1d12');
    }
    pb.rect(10, 20, 48, 2, '#5c2418');
    // Paneled mahogany high backrest (y: 3..14)
    bevelRect(pb, 5, 3, 58, 11, '#b56348', '#873d2b', '#522014');
    pb.rect(6, 3, 56, 2, '#e6b83e'); // gold top molding rail
    pb.rect(6, 3, 56, 1, '#fff099');
    // Crimson velvet backrest padding with tufted gold buttons
    bevelRect(pb, 8, 6, 52, 7, '#d93855', '#a8223d', '#6e1125');
    for (let tx = 14; tx <= 54; tx += 8) {
      pb.set(tx, 9, '#ffd859');
      pb.set(tx, 8, '#7a1529');
    }
    // Scrolled mahogany armrests
    bevelRect(pb, 3, 9, 5, 11, '#bd6c50', '#873d2b', '#4d1d12');
    bevelRect(pb, 60, 9, 5, 11, '#bd6c50', '#873d2b', '#4d1d12');
    // Plush crimson velvet bench seat cushion (y: 13..19)
    pb.rect(8, 13, 52, 1, '#5e1020');
    bevelRect(pb, 7, 14, 54, 5, '#eb4664', '#ba2743', '#7a1428');
    // Gold upholstery tacks along front skirt
    bevelRect(pb, 6, 18, 56, 3, '#a8573e', '#7d3424', '#4d1d12');
    for (let gx = 9; gx <= 59; gx += 5) pb.set(gx, 19, '#ffd859');

    pb.outline('#381512');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 64, colH: 14,
      seats: [
        { dx: -15, dy: -6, lift: 5 },
        { dx: 15,  dy: -6, lift: 5 }
      ],
      label: 'Town Hall Council Bench'
    };
  }

  // 1.3 th_pillar_marble (24x56, col 18x14)
  function buildThPillarMarble() {
    const w = 24, h = 56;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 12, groundY = 52;
    drawShadow(ctx, cx, groundY + 1, 9, 3.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Stepped marble plinth base
    bevelRect(pb, 3, 47, 18, 5, '#fffcf2', '#e8dfc8', '#b8ab92');
    bevelRect(pb, 5, 44, 14, 3, '#fff9eb', '#dfd3b8', '#aba088');
    pb.rect(5, 44, 14, 1, '#e6b83e'); // gold ring
    // Fluted cream marble shaft (x: 6..17, y: 12..44)
    for (let y = 12; y <= 44; y++) {
      for (let x = 6; x <= 17; x++) {
        const flute = ((x - 6) % 3 === 1);
        let col = flute ? '#dcd0b4' : '#f7f0dc';
        if (x <= 7) col = '#ffffff';
        else if (x >= 16) col = '#b8aa90';
        else if (x >= 14 && flute) col = '#aba086';
        // Subtle marble veining
        if (((x * 5 + y * 3) % 29 === 0) && x > 7 && x < 16) col = '#cfc2a5';
        pb.set(x, y, col);
      }
    }
    // Ornate Ionic/Corinthian gilded gold capital (y: 3..12)
    bevelRect(pb, 5, 11, 14, 2, '#fff099', '#e6b83e', '#9c7118');
    bevelRect(pb, 4, 6, 16, 5, '#ffe478', '#d9a42e', '#8f6514');
    // Ionic volute scrolls left & right
    pb.ellipse(5, 8, 2.6, 2.4, '#e6b83e'); pb.set(5, 8, '#fff7bd');
    pb.ellipse(18, 8, 2.6, 2.4, '#c99324'); pb.set(18, 8, '#fff099');
    // Center acanthus crest + abacus cap
    pb.rect(10, 7, 4, 3, '#fff3a6'); pb.set(11, 8, '#c99324');
    bevelRect(pb, 3, 3, 18, 3, '#ffffff', '#f0e7d0', '#bfb297');

    pb.outline('#473b2c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 18, colH: 14, label: 'Fluted Marble Hall Column'
    };
  }

  // 1.4 th_banner_stand (26x48, col 18x12)
  function buildThBannerStand() {
    const w = 26, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 13, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 8, 3, 0.24);
    const pb = new PixelBuf(w, h);

    // Ornate turned brass tripod pedestal & pole
    pb.ellipse(cx, 43, 7, 2.5, '#9c7118');
    pb.ellipse(cx, 42, 6, 2, '#d9ab3f');
    pb.rect(cx - 2, 39, 4, 3, '#b8882c');
    pb.rect(cx - 1, 5, 2, 35, '#d9ab3f');
    pb.rect(cx - 1, 5, 1, 35, '#fff099');
    // Horizontal golden crossbar & finial spear
    bevelRect(pb, 4, 8, 18, 2, '#fff099', '#e6b83e', '#9c7118');
    pb.ellipse(4, 9, 1.5, 1.5, '#ffd859');
    pb.ellipse(21, 9, 1.5, 1.5, '#ffd859');
    pb.fillPoly([[cx, 2], [cx + 2, 6], [cx - 2, 6]], '#ffd859');
    pb.set(cx, 3, '#ffffff');
    // Ceremonial royal-blue & gold swallowtail hanging banner (x: 6..19, y: 10..37)
    for (let y = 10; y <= 37; y++) {
      const notch = y > 31 ? (y - 31) : 0;
      for (let x = 6; x <= 19; x++) {
        if (notch > 0 && Math.abs(x - 12.5) < notch * 0.9) continue;
        const isTrim = (x === 6 || x === 19 || y === 10 || y === 37 || (notch > 0 && Math.abs(Math.abs(x - 12.5) - notch * 0.9) < 1.1));
        const fold = Math.sin((x - 6) * 0.65);
        let col = isTrim ? '#ffd859' : (fold > 0.3 ? '#4674c9' : (fold < -0.35 ? '#26478c' : '#355eb0'));
        pb.set(x, y, col);
      }
    }
    // Embroidered Ponyville golden horseshoe & sun emblem in center!
    pb.ellipse(cx, 20, 4, 4, '#ffd859');
    pb.ellipse(cx, 20, 2.2, 2.2, '#355eb0');
    pb.rect(cx - 2, 16, 5, 2, '#355eb0'); // open top of horseshoe
    pb.ellipse(cx, 19, 1.6, 1.6, '#fff3a6'); // rising sun center!
    // Gold tassels dangling at bottom tips
    pb.rect(7, 38, 2, 2, '#e6b83e');
    pb.rect(17, 38, 2, 2, '#e6b83e');

    pb.outline('#2e2038');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 18, colH: 12, label: 'Ponyville Ceremonial Banner Stand'
    };
  }

  // 1.5 th_archive_desk (56x38, col 52x18, glowPoint)
  function buildThArchiveDesk() {
    const w = 56, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 28, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 25, 4, 0.25);
    const pb = new PixelBuf(w, h);

    // Executive mahogany desk pedestal sides & modesty panel
    fillWood(pb, 5, 18, 46, 16, MAHOGANY, false);
    // Left & right drawer banks with brass pulls
    bevelRect(pb, 7, 20, 12, 6, '#a8573e', '#7d3424', '#4d1d12');
    bevelRect(pb, 7, 27, 12, 6, '#a8573e', '#7d3424', '#4d1d12');
    pb.rect(11, 22, 4, 1, '#ffd859'); pb.rect(11, 29, 4, 1, '#ffd859');
    bevelRect(pb, 37, 20, 12, 6, '#a8573e', '#7d3424', '#4d1d12');
    bevelRect(pb, 37, 27, 12, 6, '#a8573e', '#7d3424', '#4d1d12');
    pb.rect(41, 22, 4, 1, '#ffd859'); pb.rect(41, 29, 4, 1, '#ffd859');
    // Center recessed knee panel with civic crest plaque
    pb.rect(20, 20, 16, 13, '#471b12');
    bevelRect(pb, 22, 22, 12, 9, '#91422e', '#6e2c1d', '#45180f');
    pb.rect(26, 25, 4, 3, '#e6b83e');
    // Thick green-leather inlaid mahogany desktop (y: 12..19)
    bevelRect(pb, 3, 12, 50, 7, '#bd6b50', '#873d2b', '#522014');
    pb.rect(8, 13, 40, 4, '#2f6e52'); // forest green leather desk blotter
    pb.rect(9, 13, 38, 1, '#448f6c');
    // Unrolled Mayor's official decree scroll with red wax seal!
    pb.rect(19, 11, 14, 7, '#fff7e0');
    pb.rect(19, 11, 14, 1, '#e6d3ad');
    pb.rect(18, 11, 2, 7, '#d9c296');
    pb.rect(32, 11, 2, 7, '#d9c296');
    pb.rect(21, 13, 9, 1, '#785a46');
    pb.rect(21, 15, 7, 1, '#785a46');
    pb.ellipse(30, 16, 1.8, 1.8, '#d92b3a'); // crimson wax seal!
    pb.set(29, 15, '#ff808b');
    // Stacked charter scrolls on left
    pb.rect(7, 11, 9, 3, '#f5e6c4'); pb.rect(10, 11, 2, 3, '#355eb0');
    pb.rect(8, 9, 8, 2, '#fff7e0'); pb.set(11, 9, '#d92b3a');
    // Brass banker's desk lamp on right (cx=44, baseY=15)
    drawDeskLamp(pb, 44, 15, '#9ef0a8', '#3ba864', '#1d6b3c');

    pb.outline('#361510');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 52, colH: 18,
      glowPoints: [{ x: 44, y: 8, r: 44, color: '255, 232, 160', strength: 0.9, flicker: false }],
      label: "Mayor's Civic Archive Desk"
    };
  }

  // 1.6 th_velvet_rope (42x24, col 38x10)
  function buildThVelvetRope() {
    const w = 42, h = 24;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 21, groundY = 20;
    drawShadow(ctx, cx, groundY + 1, 18, 2.8, 0.22);
    const pb = new PixelBuf(w, h);

    // Left & right gleaming brass stanchion posts
    for (const sx of [6, 35]) {
      pb.ellipse(sx, 20, 4, 1.6, '#9c7118');
      pb.ellipse(sx, 19, 3.4, 1.3, '#e6b83e');
      pb.rect(sx - 1, 7, 2, 12, '#d9ab3f');
      pb.rect(sx - 1, 7, 1, 12, '#fff099');
      // Brass ball finial
      pb.ellipse(sx, 5, 2.2, 2.2, '#e6b83e');
      pb.set(sx - 1, 4, '#ffffff');
    }
    // Draped catenary crimson velvet rope with gold clasps!
    pb.bezierBranch(8, 9, 21, 19, 33, 9, 1.6, 1.6, (x, y, t, side) => {
      if (t < 0.08 || t > 0.92) return '#ffd859';
      return side > 0.2 ? '#eb4260' : (side > -0.25 ? '#ba223f' : '#781024');
    });

    pb.outline('#3b181c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 38, colH: 10, label: 'Velvet Crowd Rope Stanchion'
    };
  }

  // ===========================================================================
  // SECTION 2: SWEET APPLE ACRES BARN & SILO (barn_*, 8 SPRITES)
  // ===========================================================================

  function drawHayBaleBlock(pb, x, y, w, h, seed) {
    // 3D golden square hay bale with straw strands & baling twine
    const topH = Math.max(4, Math.floor(h * 0.36));
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        const isTop = py < y + topH;
        const r = hash2(px >> 1, py, seed || 17);
        const strand = ((px * 3 + py * 5) % 7 === 0);
        let col;
        if (isTop) col = strand ? '#fff2a6' : (r > 0.45 ? '#f5d25d' : '#e6bc47');
        else if (py >= y + h - 2 || px >= x + w - 2) col = '#a67621';
        else col = strand ? '#f0c84f' : (r > 0.5 ? '#d9a632' : '#bf8d24');
        pb.set(px, py, col);
      }
    }
    // Crisp top bevel crease
    pb.rect(x, y + topH, w, 1, '#b88421');
    // Twine bindings wrapping bale
    const t1 = x + Math.round(w * 0.28);
    const t2 = x + Math.round(w * 0.72);
    pb.rect(t1, y, 2, h, '#8c5326'); pb.rect(t1, y, 1, topH, '#ba7841');
    pb.rect(t2, y, 2, h, '#8c5326'); pb.rect(t2, y, 1, topH, '#ba7841');
    // Cute straw wisps poking from sides!
    pb.set(x - 1, y + 3, '#f5d25d'); pb.set(x - 1, y + h - 4, '#d9a632');
    pb.set(x + w, y + 4, '#e6bc47'); pb.set(x + w, y + h - 3, '#bf8d24');
  }

  // 2.1 barn_hay_bale (32x24, col 28x14, 1 seat)
  function buildBarnHayBale() {
    const w = 32, h = 24;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 16, groundY = 20;
    drawShadow(ctx, cx, groundY + 1, 13, 3.2, 0.24);
    const pb = new PixelBuf(w, h);

    drawHayBaleBlock(pb, 4, 6, 24, 14, 11);

    pb.outline('#472e12');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 28, colH: 14,
      seats: [{ dx: 0, dy: -5, lift: 5 }],
      label: 'Golden Tied Hay Bale'
    };
  }

  // 2.2 barn_hay_stack (44x36, col 40x18)
  function buildBarnHayStack() {
    const w = 44, h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 32;
    drawShadow(ctx, cx, groundY + 1, 19, 4, 0.25);
    const pb = new PixelBuf(w, h);

    // Bottom pair of hay bales side by side
    drawHayBaleBlock(pb, 3, 18, 19, 14, 23);
    drawHayBaleBlock(pb, 22, 18, 19, 14, 37);
    // Upper stacked hay bale resting slightly askew on top!
    drawHayBaleBlock(pb, 10, 6, 23, 13, 51);
    // Loose golden hay wisps resting on floor edge
    pb.rect(5, 32, 4, 1, '#f0c84f');
    pb.rect(34, 32, 5, 1, '#d9a632');

    pb.outline('#472e12');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 40, colH: 18, label: 'Stacked Barn Hay Bales'
    };
  }

  // 2.3 barn_apple_wagon (68x42, col 62x20)
  function buildBarnAppleWagon() {
    const w = 68, h = 42;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 34, groundY = 38;
    drawShadow(ctx, cx, groundY + 1, 29, 4.5, 0.25);
    const pb = new PixelBuf(w, h);

    // Pulling shafts sticking out to the right
    pb.line(54, 24, 65, 22, '#9c6335', 2);
    pb.line(54, 27, 65, 25, '#734420', 2);
    // Wooden slat harvest bed (x: 10..55, y: 15..31)
    fillWood(pb, 11, 17, 44, 13, OAK, false);
    // Mound of gleaming red & crisp green Sweet Apple Acres apples piled high!
    pb.ellipse(33, 16, 20, 7, '#a81e2c');
    const applePts = [
      [17, 15, 0], [22, 13, 1], [27, 12, 0], [33, 11, 0], [39, 12, 1], [44, 13, 0], [49, 15, 0],
      [20, 16, 0], [25, 15, 0], [30, 14, 1], [36, 14, 0], [41, 15, 0], [46, 16, 1],
      [29, 10, 0], [35, 10, 1], [32, 8, 0]
    ];
    for (const [ax, ay, grn] of applePts) {
      drawApple(pb, ax, ay, grn ? '#66c24a' : '#e02b3c', grn ? '#c2f79c' : '#ff949e', '#4c8f38');
    }
    // Front wooden wagon rail slats over apples
    bevelRect(pb, 10, 16, 46, 3, '#d9a468', '#a86e3c', '#6b3e1d');
    bevelRect(pb, 10, 22, 46, 3, '#cf975d', '#9c6335', '#633818');
    bevelRect(pb, 10, 28, 46, 4, '#bd834a', '#8c562c', '#593114');
    // Vertical wagon side ribs with iron rivets
    for (const rx of [12, 24, 38, 50]) {
      pb.rect(rx, 16, 3, 16, '#875229');
      pb.rect(rx, 16, 1, 16, '#c78c52');
      pb.set(rx + 1, 17, '#424752'); pb.set(rx + 1, 29, '#424752');
    }
    // Two large iron-rimmed spoked wooden wagon wheels!
    for (const wx of [19, 46]) {
      const wy = 31;
      pb.ellipse(wx, wy, 7, 7, '#454b57'); // iron tire rim
      pb.ellipse(wx, wy, 5.6, 5.6, '#9c6335'); // wooden felloe
      pb.ellipse(wx, wy, 4.2, 4.2, '#472a15'); // inner hollow shadow
      // 4 crisp cross spokes
      pb.rect(wx - 5, wy, 11, 1, '#c78c52');
      pb.rect(wx, wy - 5, 1, 11, '#c78c52');
      pb.line(wx - 4, wy - 4, wx + 4, wy + 4, '#a86e3c', 1);
      pb.line(wx + 4, wy - 4, wx - 4, wy + 4, '#a86e3c', 1);
      pb.ellipse(wx, wy, 2.0, 2.0, '#6e7685');
      pb.set(wx - 1, wy - 1, '#dce6f2');
    }

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 62, colH: 20, label: 'Apple Harvest Wagon'
    };
  }

  // 2.4 barn_cider_vat (44x44, col 38x20)
  function buildBarnCiderVat() {
    const w = 44, h = 44;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 40;
    drawShadow(ctx, cx, groundY + 1, 18, 4.2, 0.25);
    const pb = new PixelBuf(w, h);

    // Timber cradle stand under vat
    bevelRect(pb, 6, 34, 32, 6, '#b87d46', '#875229', '#542d13');
    // Huge swollen oak cider cask (y: 6..36)
    for (let y = 7; y <= 35; y++) {
      const t = (y - 21) / 14;
      const hw = Math.round(15.5 - t * t * 3.5);
      for (let x = cx - hw; x <= cx + hw; x++) {
        const stave = ((x - cx) % 4 === 0);
        let col = stave ? '#6e3f1c' : '#a86e3c';
        if (x < cx - hw + 5 && !stave) col = '#d49d63';
        else if (x > cx + hw - 5 && !stave) col = '#7a4923';
        pb.set(x, y, col);
      }
    }
    // Oval oak lid top with golden frothy cider bung
    pb.ellipse(cx, 8, 12, 3.6, '#d9a468');
    pb.ellipse(cx, 8, 10, 2.4, '#b87e46');
    pb.ellipse(cx, 8, 3, 1.3, '#f2c144'); // apple emblem bung
    // 3 heavy wrought-iron barrel hoops with rivets
    for (const hy of [12, 22, 31]) {
      const t = (hy - 21) / 14;
      const hw = Math.round(15.5 - t * t * 3.5);
      pb.rect(cx - hw, hy, hw * 2 + 1, 2, '#4a515e');
      pb.rect(cx - hw + 1, hy, hw * 2 - 2, 1, '#757f91');
    }
    // Painted Sweet Apple crest on front of vat
    drawApple(pb, cx, 17, '#e02b3c', '#ff949e', '#62c452');
    // Gleaming brass tap spigot + foaming wooden cider mug underneath!
    pb.rect(cx - 2, 27, 4, 3, '#e6b83e');
    pb.rect(cx - 1, 25, 2, 2, '#fff099'); // tap valve handle
    pb.rect(cx - 1, 30, 2, 3, '#f5c842'); // golden cider trickle!
    // Foaming oak mug sitting on cradle step
    bevelRect(pb, cx - 3, 33, 6, 6, '#e0ac70', '#b57b45', '#6e401d');
    pb.rect(cx + 3, 34, 2, 4, '#9c6335'); // mug handle
    pb.rect(cx - 3, 32, 6, 2, '#fff8e0'); // cider foam head!

    pb.outline('#361e10');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 38, colH: 20, label: 'Oak Sweet Apple Cider Vat'
    };
  }

  // 2.5 barn_tool_rack (42x46, col 36x14)
  function buildBarnToolRack() {
    const w = 42, h = 46;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 21, groundY = 42;
    drawShadow(ctx, cx, groundY + 1, 17, 3.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Timber A-frame tool rack posts & crossbars
    bevelRect(pb, 5, 6, 4, 36, '#cf965d', '#9c6335', '#633818');
    bevelRect(pb, 33, 6, 4, 36, '#bd834a', '#8c562c', '#593114');
    bevelRect(pb, 4, 9, 34, 4, '#d9a468', '#a36b3b', '#693d1c');
    bevelRect(pb, 4, 28, 34, 3, '#cf965d', '#945d31', '#5e3517');
    bevelRect(pb, 3, 39, 36, 3, '#b87d46', '#875229', '#542d13');
    // Pitchfork leaning left (x: 11..15)
    pb.rect(12, 13, 2, 27, '#d9a468');
    pb.rect(10, 8, 6, 2, '#7d8799');
    pb.rect(10, 4, 1, 5, '#b8c4d6'); pb.rect(12, 4, 2, 5, '#d4dfed'); pb.rect(15, 4, 1, 5, '#8c97ab');
    // Shovel center-left (x: 19..24)
    pb.rect(20, 7, 2, 25, '#c78c52');
    pb.rect(19, 5, 4, 2, '#8c562c'); // D-handle
    pb.fillPoly([[18, 30], [24, 30], [23, 39], [21, 41], [19, 39]], '#6f788a');
    pb.rect(19, 31, 2, 6, '#aeb9cc');
    // Coiled golden hemp lasso hanging on right peg! (cx=29, cy=18)
    pb.ellipse(29, 19, 4.5, 5.5, '#d9a64c');
    pb.ellipse(29, 19, 2.4, 3.2, '#5e3517');
    pb.set(27, 15, '#fff0a6'); pb.set(31, 22, '#a67628');
    // Carved leather & oak apple-cart yoke hung lower right
    pb.bezierBranch(25, 31, 29, 36, 33, 31, 1.5, 1.5, (x, y, t, side) => side > 0 ? '#a85a32' : '#5e2c14');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 36, colH: 14, label: 'Barn Farm Tool & Rope Rack'
    };
  }

  // 2.6 barn_grain_sacks (36x28, col 32x16)
  function buildBarnGrainSacks() {
    const w = 36, h = 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 18, groundY = 24;
    drawShadow(ctx, cx, groundY + 1, 15, 3.8, 0.24);
    const pb = new PixelBuf(w, h);

    function drawSack(sx, sy, rx, ry, hi, mid, sh, tieCol) {
      pb.ellipse(sx, sy, rx, ry, sh);
      pb.ellipse(sx - 0.5, sy - 0.8, rx - 0.8, ry - 0.8, mid);
      pb.ellipse(sx - 1.8, sy - 2, rx * 0.55, ry * 0.5, hi);
      // Gathered tied sack neck on top!
      pb.rect(sx - 2, sy - ry - 1, 5, 2, tieCol || '#8c5326');
      pb.fillPoly([[sx - 3, sy - ry - 4], [sx + 3, sy - ry - 4], [sx + 2, sy - ry - 1], [sx - 2, sy - ry - 1]], hi);
      pb.set(sx, sy - ry - 3, sh);
    }

    // Back-left tall oat sack
    drawSack(12, 16, 7.5, 7.5, '#e8cda0', '#c9a46c', '#8f6c3d', '#9e3a2e');
    // Back-right plump barley sack
    drawSack(24, 15, 7.5, 8.0, '#edd4a8', '#cfa86e', '#946e3c', '#4d7a3b');
    // Front leaning sack spilled open with golden oats!
    drawSack(18, 20, 8.2, 5.2, '#f2dbb0', '#d4ae72', '#99733e', '#8c5326');
    pb.ellipse(18, 20, 3, 1.5, '#f2cf57'); // stenciled wheat badge

    pb.outline('#452c16');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 32, colH: 16, label: 'Burlap Oat & Barley Sacks'
    };
  }

  // 2.7 barn_grain_chute (46x52, col 40x20)
  function buildBarnGrainChute() {
    const w = 46, h = 52;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 23, groundY = 48;
    drawShadow(ctx, cx, groundY + 1, 19, 4.2, 0.25);
    const pb = new PixelBuf(w, h);

    // Heavy silo timber frame legs
    bevelRect(pb, 6, 18, 5, 30, '#cf965d', '#945d31', '#5c3315');
    bevelRect(pb, 35, 18, 5, 30, '#bd834a', '#855027', '#522c12');
    pb.rect(10, 32, 26, 3, '#734420');
    // Tapered wooden grain hopper funnel at top (y: 4..26)
    pb.fillPoly([[5, 5], [41, 5], [32, 24], [14, 24]], '#a86e3c');
    pb.fillPoly([[7, 6], [26, 6], [22, 23], [15, 23]], '#cf965d');
    pb.rect(5, 4, 36, 3, '#e0ac70');
    // Iron reinforcement bands across hopper
    pb.rect(8, 12, 30, 2, '#4f5766');
    pb.rect(12, 20, 22, 2, '#4f5766');
    // Angled iron chute spout (y: 24..34)
    bevelRect(pb, 17, 23, 12, 10, '#8d98ab', '#5d6678', '#383e4a');
    // Cast-iron hand crank wheel on right side of chute!
    pb.ellipse(34, 27, 4.5, 4.5, '#596273');
    pb.ellipse(34, 27, 2.5, 2.5, '#2b2f38');
    pb.rect(31, 27, 7, 1, '#a6b2c7');
    pb.rect(34, 24, 1, 7, '#a6b2c7');
    pb.set(38, 26, '#d94545'); // red crank handle grip
    // Golden pouring grain stream into wooden bushel catch-box!
    pb.rect(20, 32, 6, 10, '#f5d25d');
    pb.rect(21, 32, 2, 10, '#fff4a6');
    pb.rect(24, 33, 2, 8, '#d9a632');
    // Wooden catch bin brimming with golden grain mound (y: 38..48)
    pb.ellipse(cx, 39, 10, 4, '#f5d25d');
    pb.ellipse(cx - 1, 38, 6, 2.4, '#fff4a6');
    bevelRect(pb, 11, 39, 24, 9, '#d49d63', '#a36b3b', '#633818');

    pb.outline('#361e10');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 40, colH: 20, label: 'Silo Grain Hopper Chute'
    };
  }

  // 2.8 barn_workbench (56x36, col 52x18)
  function buildBarnWorkbench() {
    const w = 56, h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 28, groundY = 32;
    drawShadow(ctx, cx, groundY + 1, 25, 4, 0.25);
    const pb = new PixelBuf(w, h);

    // Sturdy sawhorse workbench legs + lower tool shelf
    bevelRect(pb, 6, 18, 5, 14, '#c78c52', '#945d31', '#5c3315');
    bevelRect(pb, 45, 18, 5, 14, '#b87d46', '#855027', '#522c12');
    bevelRect(pb, 9, 26, 38, 3, '#b87d46', '#8c562c', '#593114');
    // Stacked spare lumber planks on lower shelf
    pb.rect(13, 23, 22, 3, '#e0b379'); pb.rect(15, 22, 18, 2, '#f0cb92');
    // Thick butcher-block timber workbench top (y: 12..19)
    fillWood(pb, 4, 12, 48, 7, OAK, false);
    bevelRect(pb, 4, 12, 48, 2, '#ebbf84', '#d49d63', '#a86e3c');
    // Iron bench vise clamped to left edge
    bevelRect(pb, 2, 14, 5, 5, '#7d8799', '#4f5766', '#2e333d');
    pb.rect(1, 16, 2, 4, '#b8c4d6');
    // Props on benchtop: gleaming iron horseshoes, wooden mallet, nails tin & hand saw!
    // Pair of iron horseshoes (x: 11..21)
    pb.ellipse(14, 13, 3, 2.5, '#6b7485'); pb.ellipse(14, 13, 1.5, 1.2, '#b87e46');
    pb.rect(13, 11, 2, 2, '#c78c52'); pb.set(12, 12, '#dce6f2');
    // Carpentry wooden mallet (center: x=24..34)
    pb.line(25, 15, 31, 10, '#e6b87a', 2);
    bevelRect(pb, 29, 7, 7, 4, '#c78c52', '#8c562c', '#593114');
    // Metal nail tin + scattered nails
    bevelRect(pb, 39, 9, 6, 5, '#a6b2c7', '#758094', '#4a5261');
    pb.rect(40, 8, 4, 2, '#dce6f2');
    // Hand saw handle & steel blade on right
    pb.rect(46, 11, 4, 3, '#d94545');
    pb.line(46, 13, 37, 15, '#b8c4d6', 1);

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 52, colH: 18, label: 'Barn Carpentry Workbench'
    };
  }

  // ===========================================================================
  // SECTION 3: CMC CLUBHOUSE (cmc_*, 8 SPRITES)
  // ===========================================================================

  // 3.1 cmc_chalkboard (48x44, col 44x14)
  function buildCmcChalkboard() {
    const w = 48, h = 44;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 24, groundY = 40;
    drawShadow(ctx, cx, groundY + 1, 20, 3.5, 0.24);
    const pb = new PixelBuf(w, h);

    // Rustic clubhouse wooden A-frame easel legs
    pb.line(10, 8, 6, 40, '#a36b3b', 3);
    pb.line(38, 8, 42, 40, '#8c562c', 3);
    pb.rect(8, 34, 32, 2, '#734420');
    // Framed green-slate planning chalkboard (x: 6..41, y: 5..31)
    bevelRect(pb, 6, 5, 36, 26, '#e0ac70', '#b57b45', '#6e401d');
    pb.rect(9, 8, 30, 20, '#2a473b');
    pb.rect(9, 8, 30, 2, '#20382e');
    // Chalk scribbles: "CMC", shield sketch, star, bolt, arrow, "?" cutie marks!
    // Little shield outline in chalk (left)
    pb.rect(12, 11, 6, 6, '#e8f5e9'); pb.rect(13, 12, 4, 4, '#2a473b');
    pb.set(15, 14, '#ff9ec2'); // pink heart dot
    // Scribbled star & lightning bolt (center)
    pb.set(23, 12, '#fff5a6'); pb.set(22, 13, '#fff5a6'); pb.set(24, 13, '#fff5a6'); pb.set(23, 14, '#fff5a6');
    pb.line(21, 19, 25, 22, '#99e6ff', 1);
    // Question mark "?" & checklist lines (right)
    pb.rect(30, 11, 4, 1, '#ffffff'); pb.rect(33, 12, 1, 2, '#ffffff'); pb.set(31, 14, '#ffffff'); pb.set(31, 16, '#ffffff');
    pb.rect(12, 22, 10, 1, '#d4e8dc'); pb.rect(12, 25, 14, 1, '#d4e8dc');
    pb.rect(28, 22, 8, 1, '#ffd480'); pb.rect(28, 25, 6, 1, '#ff9ec2');
    // Chalk tray with colorful chalk sticks & felt eraser
    bevelRect(pb, 7, 29, 34, 3, '#ebbd82', '#bd844b', '#734420');
    pb.rect(11, 28, 4, 1, '#ffffff');
    pb.rect(17, 28, 3, 1, '#ff9ec2');
    pb.rect(22, 28, 3, 1, '#ffe875');
    pb.rect(31, 27, 6, 2, '#594236'); pb.rect(31, 27, 6, 1, '#d97a47');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 44, colH: 14, label: 'CMC Cutie-Mark Planning Chalkboard'
    };
  }

  // 3.2 cmc_scooter (34x32, col 26x14)
  function buildCmcScooter() {
    const w = 34, h = 32;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 17, groundY = 28;
    drawShadow(ctx, cx, groundY + 1, 12, 3, 0.24);
    const pb = new PixelBuf(w, h);

    // Scootaloo's iconic purple-and-orange wooden kick scooter!
    // Back & front rubber wheels
    for (const wx of [9, 25]) {
      pb.ellipse(wx, 25, 3.6, 3.6, '#363b47');
      pb.ellipse(wx, 25, 1.8, 1.8, '#ff9436');
      pb.set(wx, 25, '#fff0b3');
    }
    // Scooter deck board with purple racing stripe
    bevelRect(pb, 8, 21, 18, 4, '#ffb54d', '#f08224', '#ad4c10');
    pb.rect(11, 22, 12, 2, '#9e3fc4');
    // Front purple-and-chrome steering column + handlebars
    pb.line(25, 22, 22, 8, '#b54ee0', 2);
    pb.line(24, 21, 21, 8, '#dfa1ff', 1);
    // Handlebars with orange grips
    bevelRect(pb, 17, 6, 10, 3, '#ffd066', '#ff8c29', '#b84c14');
    pb.rect(19, 7, 6, 1, '#c8d4e6');
    // Scootaloo's purple-and-magenta safety helmet resting on handlebars!
    pb.ellipse(11, 16, 4.6, 4.0, '#9e3fc4');
    pb.ellipse(10, 15, 3.2, 2.5, '#d475ff');
    pb.rect(7, 17, 8, 2, '#ff4d94'); // helmet stripe
    pb.rect(9, 19, 2, 2, '#4a3d59'); // chin strap

    pb.outline('#381c45');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 26, colH: 14, label: "Scootaloo's Kick Scooter & Helmet"
    };
  }

  // 3.3 cmc_stage_mic (24x40, col 16x12)
  function buildCmcStageMic() {
    const w = 24, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 12, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 7.5, 2.6, 0.23);
    const pb = new PixelBuf(w, h);

    // Weighted round chrome mic base + slender stand pole
    pb.ellipse(cx, 35, 6, 2.2, '#4f596b');
    pb.ellipse(cx, 34, 5, 1.8, '#9aa8bd');
    pb.rect(cx - 1, 13, 2, 22, '#8b99b0');
    pb.rect(cx - 1, 13, 1, 22, '#e8f1fa');
    // Vintage ribbed chrome Elvis/Sweetie Belle singing microphone head!
    pb.ellipse(cx, 9, 3.6, 4.4, '#8b99b0');
    pb.ellipse(cx - 0.5, 8.5, 2.8, 3.6, '#d8e6f5');
    pb.rect(cx - 3, 8, 6, 1, '#5d687a');
    pb.rect(cx - 3, 10, 6, 1, '#5d687a');
    pb.set(cx - 1, 7, '#ffffff');
    // Cute pink star sticker & attached sheet-music songbook stand!
    pb.rect(cx + 1, 21, 6, 2, '#7d889c');
    bevelRect(pb, 13, 16, 9, 8, '#ff9ec8', '#e65594', '#a32c60');
    pb.rect(14, 17, 7, 6, '#fffaf0');
    pb.rect(15, 18, 5, 1, '#594263'); // musical staff lines
    pb.rect(15, 20, 4, 1, '#594263');
    pb.set(17, 19, '#e65594'); // eighth note!

    pb.outline('#2e253b');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12, label: "Sweetie Belle's Stage Microphone"
    };
  }

  // 3.4 cmc_craft_bench (56x36, col 52x18)
  function buildCmcCraftBench() {
    const w = 56, h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 28, groundY = 32;
    drawShadow(ctx, cx, groundY + 1, 25, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Warm pine clubhouse craft table legs & cross rail
    bevelRect(pb, 6, 18, 4, 14, '#e6b87a', '#ba8349', '#7d4f24');
    bevelRect(pb, 46, 18, 4, 14, '#d9a468', '#a8723b', '#70451d');
    pb.rect(10, 26, 36, 2, '#9c6634');
    // Pine tabletop with paint splatters
    fillWood(pb, 4, 12, 48, 7, PINE, false);
    pb.set(15, 14, '#ff66a3'); pb.set(32, 16, '#59c7ff'); pb.set(41, 13, '#ffe052');
    // Apple Bloom's bright red metal toolbox on left!
    bevelRect(pb, 6, 7, 13, 7, '#ff6e7a', '#db2e3f', '#8f1723');
    pb.rect(9, 5, 7, 2, '#596373'); // handle
    pb.rect(11, 10, 3, 2, '#ffd859'); // brass clasp
    // Draped crimson & gold CMC Crusaders Cape being stitched in center!
    pb.fillPoly([[22, 12], [36, 12], [38, 25], [20, 24]], '#d92e42');
    pb.fillPoly([[23, 12], [31, 12], [32, 22], [22, 21]], '#f04a5d');
    pb.rect(20, 23, 18, 2, '#ffd859'); // gold cape trim
    pb.ellipse(29, 17, 2.5, 2.5, '#ffd859'); // tiny stitched CMC crest!
    // Paint jars, brush & wooden ruler on right
    pb.rect(40, 9, 4, 5, '#59c7ff'); pb.rect(41, 8, 2, 1, '#fff0d6');
    pb.rect(45, 10, 4, 4, '#ff66a3'); pb.line(47, 10, 50, 5, '#c78c52', 1);
    pb.set(50, 5, '#ffe052');

    pb.outline('#3d2415');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 52, colH: 18, label: "Apple Bloom's CMC Craft Bench"
    };
  }

  // 3.5 & 3.6 cmc_beanbag_red / cmc_beanbag_purple (24x20, col 20x12, 1 seat)
  function buildCmcBeanbag(opts) {
    const w = 24, h = 20;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 12, groundY = 17;
    drawShadow(ctx, cx, groundY + 1, 9.5, 3, 0.23);
    const pb = new PixelBuf(w, h);

    // Squishy plump pear-shaped floor beanbag cushion
    pb.ellipse(cx, 12, 9.2, 5.8, opts.sh);
    pb.ellipse(cx, 11, 8.8, 5.4, opts.mid);
    pb.ellipse(cx - 1.5, 9, 6.2, 3.6, opts.hi);
    // Raised backrest puff at top-back
    pb.ellipse(cx, 7, 6.2, 3.6, opts.mid);
    pb.ellipse(cx - 1, 6, 4.4, 2.4, opts.hi);
    // Decorative pattern (patchwork square or star!)
    if (opts.star) {
      drawSparkle(pb, cx, 11, '#ffe875', true);
      pb.set(cx - 5, 12, '#fff5ba'); pb.set(cx + 5, 10, '#fff5ba');
    } else {
      // Cozy red patchwork stitched diamond & gold buttons
      pb.rect(cx - 3, 9, 6, 4, '#ffd454');
      pb.rect(cx - 2, 10, 4, 2, '#f07838');
      pb.set(cx, 11, '#fff8c4');
      pb.rect(cx - 7, 11, 3, 2, '#4d82c9');
      pb.rect(cx + 4, 11, 3, 2, '#62ba5b');
    }

    pb.outline(opts.outline);
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 20, colH: 12,
      seats: [{ dx: 0, dy: -5, lift: 4 }],
      label: opts.label
    };
  }
  function buildCmcBeanbagRed() {
    return buildCmcBeanbag({
      hi: '#ff707d', mid: '#db3248', sh: '#94182b', outline: '#45121d',
      star: false, label: 'Red Patchwork CMC Beanbag'
    });
  }
  function buildCmcBeanbagPurple() {
    return buildCmcBeanbag({
      hi: '#d9a6ff', mid: '#a362db', sh: '#683499', outline: '#361a52',
      star: true, label: 'Lavender Star CMC Beanbag'
    });
  }

  // 3.7 cmc_banner_decal (54x32, col 0x0, decal)
  function buildCmcBannerDecal() {
    const w = 54, h = 32;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 27, cy = 16;
    const pb = new PixelBuf(w, h);

    // Wooden clubhouse hanging rod & twine
    pb.line(cx, 2, 10, 6, '#c99e63', 1);
    pb.line(cx, 2, 44, 6, '#c99e63', 1);
    bevelRect(pb, 4, 5, 46, 3, '#e0ac70', '#a86e3c', '#693d1c');
    // Sweeping red-and-gold Cutie Mark Crusaders pennant banner (x: 7..46, y: 8..27)
    for (let y = 8; y <= 27; y++) {
      const taper = y > 19 ? Math.round((y - 19) * 1.4) : 0;
      for (let x = 7 + taper; x <= 46 - taper; x++) {
        const isBorder = (x <= 8 + taper || x >= 45 - taper || y === 8 || y === 27);
        const fold = Math.sin((x - 7) * 0.45);
        let col = isBorder ? '#ffd859' : (fold > 0.35 ? '#eb4458' : (fold < -0.35 ? '#a31b2e' : '#cc293e'));
        pb.set(x, y, col);
      }
    }
    // Iconic golden CMC Shield Crest in center! (cx=27, cy=16)
    pb.fillPoly([[21, 11], [33, 11], [32, 19], [27, 23], [22, 19]], '#ffd859');
    pb.fillPoly([[22, 12], [32, 12], [31, 18], [27, 21], [23, 18]], '#f03e56');
    // Mini 3-part CMC crest icons (pink star, apple-red dot, orange wing)
    pb.set(27, 14, '#fff5a6');
    pb.rect(24, 16, 2, 2, '#ff8cc8');
    pb.rect(28, 16, 2, 2, '#ffb347');
    pb.set(27, 18, '#ffffff');
    // Decorative gold stars flanking shield
    drawSparkle(pb, 14, 16, '#ffe875', false);
    drawSparkle(pb, 40, 16, '#ffe875', false);

    pb.outline('#45151a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: cy,
      colW: 0, colH: 0, decal: true, label: 'Cutie Mark Crusaders Wall Banner'
    };
  }

  // 3.8 cmc_toy_chest (38x28, col 34x16)
  function buildCmcToyChest() {
    const w = 38, h = 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 19, groundY = 24;
    drawShadow(ctx, cx, groundY + 1, 16, 3.6, 0.24);
    const pb = new PixelBuf(w, h);

    // Colorful painted wooden clubhouse trunk body
    fillWood(pb, 4, 12, 30, 12, PINE, false);
    // Bright painted CMC stripes & brass corner brackets
    pb.rect(4, 15, 30, 2, '#e63e54');
    pb.rect(4, 19, 30, 2, '#8f4fd9');
    for (const bx of [4, 31]) {
      pb.rect(bx, 12, 3, 12, '#e6b83e');
      pb.rect(bx, 12, 1, 12, '#fff099');
    }
    // Slightly popped-open curved chest lid with colorful cape & confetti peeking out!
    bevelRect(pb, 3, 6, 32, 6, '#f2cc8c', '#cf9655', '#875526');
    pb.rect(3, 11, 32, 1, '#542f14');
    // Red crusader cape corner & golden trophy poking out of lid gap!
    pb.fillPoly([[8, 10], [16, 10], [14, 16], [7, 15]], '#e6394c');
    pb.set(10, 14, '#ffd859');
    pb.rect(25, 4, 4, 3, '#ffd859'); pb.set(26, 4, '#ffffff');
    // Brass padlock clasp in front center
    bevelRect(pb, 17, 10, 4, 5, '#fff099', '#e6b83e', '#9c7118');
    pb.set(18, 13, '#452b12');

    pb.outline('#3d2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 34, colH: 16, label: 'CMC Gear & Cape Toy Chest'
    };
  }

  // ===========================================================================
  // SECTION 4: FLUTTERSHY'S CHICKEN COOP (coop_*, 5 SPRITES)
  // ===========================================================================

  // 4.1 coop_nest_row (62x34, col 58x16)
  function buildCoopNestRow() {
    const w = 62, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 31, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 28, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Timber 3-bay chicken nesting box frame + sloped shed roof
    bevelRect(pb, 3, 5, 56, 5, '#e0ac70', '#b57b45', '#6e401d');
    fillWood(pb, 4, 10, 54, 20, OAK, false);
    // 3 dark cozy nesting bays (x: 7..21, 24..38, 41..55)
    const bays = [7, 24, 41];
    for (let bi = 0; bi < 3; bi++) {
      const bx = bays[bi];
      pb.rect(bx, 11, 14, 14, '#472814');
      pb.rect(bx, 11, 14, 2, '#331b0c');
      // Golden straw nest cushion at bottom of bay
      pb.ellipse(bx + 7, 23, 6.5, 3, '#f0c84f');
      pb.ellipse(bx + 7, 22, 5.5, 2, '#fff099');
      // Bay 0: Cute plump cream-brown peeking hen!
      if (bi === 0) {
        pb.ellipse(bx + 7, 19, 4.6, 3.6, '#d98a47');
        pb.ellipse(bx + 6, 15, 3.0, 2.6, '#eb9f5b');
        pb.rect(bx + 5, 12, 2, 2, '#e63946'); // red comb
        pb.set(bx + 4, 15, '#2b1b12'); // eye
        pb.set(bx + 2, 16, '#ffd047'); // beak
      }
      // Bay 1: 3 cozy speckled cream & pastel eggs nestled in straw!
      if (bi === 1) {
        pb.ellipse(bx + 4, 21, 2.0, 2.5, '#fff7e6'); pb.set(bx + 4, 20, '#d9b589');
        pb.ellipse(bx + 7, 20, 2.1, 2.6, '#e6f5ff'); pb.set(bx + 7, 19, '#ffffff');
        pb.ellipse(bx + 10, 21, 2.0, 2.5, '#ffe8d6'); pb.set(bx + 10, 20, '#ffffff');
      }
      // Bay 2: Cute snowy-white peeking hen!
      if (bi === 2) {
        pb.ellipse(bx + 7, 19, 4.6, 3.6, '#f2edf5');
        pb.ellipse(bx + 8, 15, 3.0, 2.6, '#ffffff');
        pb.rect(bx + 7, 12, 2, 2, '#e63946'); // red comb
        pb.set(bx + 9, 15, '#2b1b12'); // eye
        pb.set(bx + 11, 16, '#ffb838'); // beak
      }
      // Front retaining wooden lip + perch bar
      bevelRect(pb, bx - 1, 24, 16, 3, '#d9a468', '#a36b3b', '#693d1c');
    }
    // Continuous front wooden roost rail
    bevelRect(pb, 4, 27, 54, 3, '#cf965d', '#945d31', '#5e3517');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 58, colH: 16, label: 'Three-Bay Chicken Nesting Boxes'
    };
  }

  // 4.2 coop_elizabeak (24x28, col 18x12, blink animPatch!)
  function buildCoopElizabeak() {
    const w = 24, h = 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 12, groundY = 24;
    drawShadow(ctx, cx, groundY + 1, 8.5, 2.8, 0.23);
    const pb = new PixelBuf(w, h);

    // Cozy straw nest perch ring at bottom (y: 18..25)
    pb.ellipse(cx, 22, 8.5, 3.2, '#b88424');
    pb.ellipse(cx, 21, 8.0, 2.8, '#ebbf49');
    pb.ellipse(cx, 20, 6.5, 2.0, '#fff099');
    // Plump adorable Elizabeak hen (creamy-white body with warm ginger-orange wing & tail!)
    // Fluffy fanned tail feathers on right
    pb.fillPoly([[15, 16], [21, 11], [21, 17], [16, 19]], '#eb8a38');
    pb.line(16, 15, 20, 12, '#ffd073', 1);
    // Round plump hen body
    pb.ellipse(12, 16, 6.0, 4.6, '#e8dfd1');
    pb.ellipse(11, 15, 5.2, 4.0, '#fffcf2');
    // Warm orange-ginger folded wing patch!
    pb.ellipse(13, 16, 3.4, 2.4, '#e68432');
    pb.ellipse(12, 15, 2.2, 1.5, '#ffb45c');
    // Round head (cx=9, cy=10)
    pb.ellipse(9, 10, 3.8, 3.4, '#fffcf2');
    // Bright scalloped crimson comb on top of head + cute wattle!
    pb.rect(7, 5, 4, 3, '#e63244');
    pb.set(7, 4, '#ff6e7a'); pb.set(9, 4, '#ff6e7a'); pb.set(11, 5, '#e63244');
    pb.set(6, 12, '#e63244'); // wattle
    // Pointy golden beak on left
    pb.rect(4, 10, 2, 2, '#ffb82e');
    pb.set(3, 11, '#ff9819');
    // Expressive eyes
    pb.rect(7, 9, 2, 2, '#241a14'); pb.set(7, 9, '#ffffff');

    pb.outline('#422618');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const blinkPatch = buildBlinkPatch({
      x: 6, y: 8, w: 5, h: 4, fps: 5, holdFrames: 12,
      openFn: (epb) => {
        epb.rect(1, 1, 2, 2, '#241a14'); epb.set(1, 1, '#ffffff');
      },
      blinkFn: (epb) => {
        epb.rect(1, 1, 2, 2, '#fffcf2');
        epb.rect(1, 2, 2, 1, '#8c5c3b');
      }
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 18, colH: 12,
      animPatches: [blinkPatch],
      label: 'Elizabeak the Hen'
    };
  }

  // 4.3 coop_roost_ladder (42x36, col 36x14)
  function buildCoopRoostLadder() {
    const w = 42, h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 21, groundY = 32;
    drawShadow(ctx, cx, groundY + 1, 17, 3.5, 0.24);
    const pb = new PixelBuf(w, h);

    // Back slanted roost support posts
    pb.line(9, 6, 6, 32, '#875229', 3);
    pb.line(33, 6, 36, 32, '#734420', 3);
    // Front ladder rails angling up
    pb.line(6, 32, 12, 6, '#c78c52', 3);
    pb.line(36, 32, 30, 6, '#b57b45', 3);
    // 4 sturdy horizontal round wooden roost bars
    for (const [ry, x0, x1] of [[9, 10, 32], [16, 9, 33], [23, 7, 35], [29, 6, 36]]) {
      bevelRect(pb, x0, ry, x1 - x0, 3, '#e0b379', '#b57b45', '#6e401d');
    }
    // Cute tiny speckled feather & stray straw tuft on top bar
    pb.rect(15, 7, 4, 2, '#fff7e6'); pb.set(18, 7, '#e68a38');
    pb.rect(25, 14, 3, 2, '#f5d25d');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 36, colH: 14, label: 'Wooden Chicken Roost Ladder'
    };
  }

  // 4.4 coop_feed_trough (44x24, col 40x14)
  function buildCoopFeedTrough() {
    const w = 44, h = 24;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 20;
    drawShadow(ctx, cx, groundY + 1, 19, 3.2, 0.23);
    const pb = new PixelBuf(w, h);

    // Wooden V-shaped grain feeder trough (left: x=4..29, y=9..20)
    bevelRect(pb, 4, 10, 4, 10, '#cf965d', '#945d31', '#5e3517');
    bevelRect(pb, 26, 10, 4, 10, '#bd834a', '#855027', '#542d13');
    // Heaped golden corn & grain feed inside trough
    pb.ellipse(17, 11, 10, 3.2, '#f5d25d');
    for (let gx = 9; gx <= 25; gx += 2) {
      pb.set(gx, 10 + (gx % 3 === 0 ? 1 : 0), gx % 4 === 0 ? '#ff9f2e' : '#fff5a6');
    }
    // Front wooden trough wall & spinner bar above
    bevelRect(pb, 6, 12, 22, 7, '#d9a468', '#a86e3c', '#693d1c');
    pb.rect(5, 7, 24, 2, '#b57b45'); // anti-perch top dowel
    // Galvanized tin water bowl on right (cx=36, cy=16)
    pb.ellipse(36, 18, 5.5, 2.8, '#6b7585');
    pb.rect(31, 14, 11, 4, '#9aa6b8');
    pb.rect(32, 14, 3, 3, '#d8e4f2');
    pb.ellipse(36, 14, 5.2, 2.2, '#59baff'); // sparkling fresh water!
    pb.ellipse(35, 13.5, 3, 1.2, '#a8e6ff');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 40, colH: 14, label: 'Coop Feed Trough & Water Bowl'
    };
  }

  // 4.5 coop_egg_basket (22x22, col 18x12)
  function buildCoopEggBasket() {
    const w = 22, h = 22;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 11, groundY = 18;
    drawShadow(ctx, cx, groundY + 1, 7.5, 2.6, 0.23);
    const pb = new PixelBuf(w, h);

    // Arched woven wicker basket handle
    pb.bezierBranch(4, 11, 11, 2, 18, 11, 1.1, 1.1, (x, y, t, side) => side > 0 ? '#e6b873' : '#8f5a2b');
    // Bed of soft golden straw + cluster of speckled eggs!
    pb.ellipse(cx, 11, 6.5, 2.8, '#f0c84f');
    const eggs = [[7, 10, '#fff7e6'], [11, 9, '#e6f7ff'], [15, 10, '#ffe8d6'], [9, 11, '#fff0c4'], [13, 11, '#fffcf2']];
    for (const [ex, ey, ec] of eggs) {
      pb.ellipse(ex, ey, 2.0, 2.4, ec);
      pb.set(ex - 1, ey - 1, '#ffffff');
    }
    // Woven wicker basket bowl (y: 11..18)
    for (let y = 11; y <= 18; y++) {
      const f = (y - 11) / 7;
      const hw = Math.round(7.2 - f * 2.0);
      for (let x = cx - hw; x <= cx + hw; x++) {
        const weave = ((x + y) % 3 === 0);
        let col = weave ? '#9c6330' : '#d49a52';
        if (y === 11) col = '#ebb973';
        else if (x > cx + hw - 2) col = '#7a4820';
        pb.set(x, y, col);
      }
    }

    pb.outline('#3d2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 18, colH: 12, label: 'Wicker Speckled Egg Basket'
    };
  }

  // ===========================================================================
  // SECTION 5: PONYVILLE TRAIN STATION (trn_*, 6 SPRITES)
  // ===========================================================================

  // 5.1 trn_ticket_booth (78x50, col 74x22, glowPoint)
  function buildTrnTicketBooth() {
    const w = 78, h = 50;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 39, groundY = 46;
    drawShadow(ctx, cx, groundY + 1, 36, 4.5, 0.25);
    const pb = new PixelBuf(w, h);

    // Rich mahogany ticket counter base with recessed carved panels (y: 25..46)
    fillWood(pb, 4, 25, 70, 21, MAHOGANY, false);
    for (const px of [8, 29, 50]) {
      bevelRect(pb, px, 29, 18, 13, '#a8573e', '#752f20', '#47180f');
      pb.rect(px + 2, 31, 14, 9, '#662619');
    }
    // Thick marble-inlaid mahogany counter ledge (y: 22..26)
    bevelRect(pb, 3, 22, 72, 4, '#fff7e6', '#e6d8c0', '#ad9c80');
    pb.rect(3, 25, 72, 1, '#5c2418');
    // Upper arched mahogany & brass-grille ticket window superstructure (y: 4..23)
    bevelRect(pb, 6, 4, 66, 4, '#c77052', '#8f3f2b', '#522014'); // crown cornice
    pb.rect(24, 4, 30, 3, '#263847'); // dark navy "TICKETS" fascia sign
    pb.rect(26, 5, 26, 1, '#ffd859'); // gilded lettering shimmer
    // Left & right mahogany pillars + brass grille bay
    bevelRect(pb, 8, 8, 6, 14, '#b56348', '#873d2b', '#4d1d12');
    bevelRect(pb, 64, 8, 6, 14, '#b56348', '#873d2b', '#4d1d12');
    // Warm sunlit ticket office interior backdrop behind brass bars
    pb.rect(14, 8, 50, 14, '#5e3c28');
    pb.rect(16, 10, 46, 11, '#7a5238');
    // Green-shaded brass banker's lamp glowing inside ticket window! (cx=23, baseY=21)
    drawDeskLamp(pb, 23, 21, '#8cf5a8', '#2ea85d', '#196938');
    // Brass ticket-slot pass-through arch & vertical gleaming brass grille bars!
    for (let gx = 17; gx <= 61; gx += 4) {
      if (gx >= 34 && gx <= 44) continue; // open pass-through arch
      pb.rect(gx, 8, 1, 14, '#e6b83e');
      if (gx % 8 === 1) pb.rect(gx, 8, 1, 5, '#fff099');
    }
    // Arched brass surround around pass-through slot (cx=39, y: 12..22)
    pb.rect(33, 12, 12, 1, '#ffd859');
    pb.rect(33, 12, 1, 10, '#e6b83e');
    pb.rect(44, 12, 1, 10, '#e6b83e');
    // Tiny stack of pink/gold Friendship Express train tickets on counter ledge!
    pb.rect(49, 20, 7, 3, '#ffd859'); pb.rect(50, 19, 5, 2, '#ff85b3');
    // Brass service bell next to window
    pb.ellipse(30, 21, 2.2, 1.8, '#e6b83e'); pb.set(30, 19, '#ffffff');

    pb.outline('#33140e');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 74, colH: 22,
      glowPoints: [{ x: 23, y: 14, r: 52, color: '185, 255, 195', strength: 0.85, flicker: false }],
      label: 'Friendship Express Ticket Booth'
    };
  }

  // 5.2 trn_departure_board (66x40, col 62x12)
  function buildTrnDepartureBoard() {
    const w = 66, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 33, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 29, 3.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Ornate cast-iron & mahogany standing frame legs
    bevelRect(pb, 6, 30, 5, 6, '#596273', '#383e4a', '#21252e');
    bevelRect(pb, 55, 30, 5, 6, '#596273', '#383e4a', '#21252e');
    pb.rect(4, 34, 9, 2, '#454c59'); pb.rect(53, 34, 9, 2, '#454c59');
    // Mahogany & gold-trimmed outer frame (x: 4..61, y: 5..32)
    bevelRect(pb, 4, 5, 58, 27, '#b56348', '#873d2b', '#4d1d12');
    // Gold filigree corner brackets & top arched crest
    pb.ellipse(cx, 5, 10, 3, '#e6b83e');
    pb.ellipse(cx, 5, 7, 1.8, '#fff099');
    pb.rect(6, 7, 54, 23, '#e6b83e'); // gold inner bezel
    // Deep charcoal-slate departure timetable field
    pb.rect(7, 8, 52, 21, '#232833');
    pb.rect(7, 8, 52, 4, '#2d3b52'); // header bar
    // Gold header text "DEPARTURES" + timetable rows (Canterlot, Appleloosa, Crystal Empire, Manehattan)
    pb.rect(18, 9, 30, 2, '#ffd859');
    const rowCols = ['#75e8a6', '#ffe36e', '#75d4ff', '#ff94c8'];
    for (let r = 0; r < 4; r++) {
      const ry = 14 + r * 4;
      pb.rect(9, ry, 2, 2, rowCols[r]); // platform badge dot
      pb.rect(13, ry, 18 + (r % 2) * 4, 1, '#f2e8d5'); // destination name
      pb.rect(13, ry + 1, 12, 1, '#9ca8ba');
      pb.rect(39, ry, 8, 2, '#ffd859'); // departure time
      pb.rect(50, ry, 7, 2, r === 1 ? '#ff7070' : '#6be088'); // ON TIME / BOARDING status!
    }

    pb.outline('#261412');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 62, colH: 12, label: 'Train Station Departure Board'
    };
  }

  // 5.3 trn_waiting_bench (60x28, col 56x14, 2 seats)
  function buildTrnWaitingBench() {
    const w = 60, h = 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 30, groundY = 24;
    drawShadow(ctx, cx, groundY + 1, 27, 3.6, 0.24);
    const pb = new PixelBuf(w, h);

    // Ornate scrolled cast-iron bench side frames & legs
    for (const sx of [5, 51]) {
      pb.rect(sx, 14, 4, 10, '#3d4452');
      pb.rect(sx, 14, 1, 10, '#707b91');
      pb.ellipse(sx + 2, 12, 2.8, 2.2, '#4a5263'); // scrolled cast-iron armrest
      pb.set(sx + 1, 11, '#8c97ab');
    }
    pb.rect(28, 17, 4, 7, '#323845'); // center iron support
    // Slatted varnished oak backrest (3 crisp horizontal slats)
    for (const sy of [4, 8, 12]) {
      bevelRect(pb, 7, sy, 46, 3, '#e0ac70', '#b57b45', '#6e401d');
      pb.set(11, sy + 1, '#3d4452'); pb.set(48, sy + 1, '#3d4452'); // iron bolt rivets
    }
    // Vertical iron back straps
    pb.rect(10, 4, 2, 12, '#3d4452'); pb.rect(48, 4, 2, 12, '#3d4452');
    // Slatted oak curved seat (y: 15..20)
    bevelRect(pb, 6, 15, 48, 3, '#ebbd82', '#bd844b', '#734420');
    bevelRect(pb, 6, 18, 48, 3, '#d49d63', '#9c6335', '#5e3517');

    pb.outline('#291c18');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 56, colH: 14,
      seats: [
        { dx: -14, dy: -6, lift: 5 },
        { dx: 14,  dy: -6, lift: 5 }
      ],
      label: 'Station Slatted Waiting Bench'
    };
  }

  // 5.4 trn_luggage_cart (44x40, col 38x18)
  function buildTrnLuggageCart() {
    const w = 44, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 18, 4, 0.25);
    const pb = new PixelBuf(w, h);

    // Tall gleaming brass birdcage luggage trolley arch! (y: 4..34)
    pb.bezierBranch(8, 29, 8, 5, 22, 4, 1.4, 1.4, (x, y, t, side) => side > 0 ? '#fff099' : '#c99324');
    pb.bezierBranch(36, 29, 36, 5, 22, 4, 1.4, 1.4, (x, y, t, side) => side > 0 ? '#fff099' : '#b8821d');
    pb.ellipse(cx, 3, 2.2, 2.0, '#ffd859'); pb.set(cx - 1, 2, '#ffffff');
    // Red velvet carpeted trolley deck + 4 brass/rubber caster wheels
    bevelRect(pb, 5, 29, 34, 4, '#eb425b', '#ba223c', '#751223');
    bevelRect(pb, 4, 32, 36, 2, '#fff099', '#d9a42e', '#8f6514');
    for (const wx of [9, 35]) {
      pb.ellipse(wx, 35, 3, 3, '#383d47');
      pb.ellipse(wx, 35, 1.4, 1.4, '#e6b83e');
    }
    // Vintage stacked travel luggage (Rarity-worthy trunks & hatbox!)
    // Bottom large chestnut leather steamer trunk with brass corners & travel stickers
    bevelRect(pb, 9, 20, 26, 10, '#c77c48', '#94522a', '#592e14');
    pb.rect(14, 20, 2, 10, '#e6b83e'); pb.rect(28, 20, 2, 10, '#e6b83e'); // leather straps
    pb.rect(18, 23, 5, 3, '#59baff'); // Canterlot sticker!
    pb.rect(24, 24, 3, 3, '#ff78b0'); // Ponyville sticker!
    // Middle lavender hard-shell suitcase
    bevelRect(pb, 11, 13, 18, 7, '#c994ff', '#9454db', '#5c2894');
    pb.rect(18, 11, 4, 2, '#e6b83e'); // brass handle
    pb.rect(13, 13, 1, 7, '#ffd859'); pb.rect(26, 13, 1, 7, '#ffd859');
    // Round striped pink & cream vintage hatbox on top-right!
    bevelRect(pb, 26, 11, 9, 9, '#ffb8dc', '#f078b4', '#b33e7a');
    pb.rect(28, 12, 2, 8, '#fff7fa'); pb.rect(32, 12, 2, 8, '#fff7fa');
    bevelRect(pb, 25, 10, 11, 2, '#ffd859', '#e6b83e', '#9c7118');

    pb.outline('#382018');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 38, colH: 18, label: 'Brass Station Luggage Trolley'
    };
  }

  // 5.5 trn_station_lamp (20x48, col 14x12, glowPoint)
  function buildTrnStationLamp() {
    const w = 20, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 10, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 7, 2.6, 0.24);
    const pb = new PixelBuf(w, h);

    // Ornate Victorian wrought-iron fluted base & column
    pb.ellipse(cx, 43, 6, 2.2, '#2a303b');
    bevelRect(pb, 6, 37, 8, 6, '#5c6678', '#38404d', '#21262e');
    pb.rect(8, 17, 4, 21, '#38404d');
    pb.rect(8, 17, 1, 21, '#6f7b91');
    // Decorative wrought-iron scrollwork brackets under lantern collar
    pb.rect(6, 18, 8, 2, '#4f596b');
    pb.set(5, 20, '#38404d'); pb.set(14, 20, '#38404d');
    // Warm glowing frosted-glass Victorian globe lantern! (cx=10, cy=11)
    pb.ellipse(cx, 11, 5.4, 5.6, '#ffe073');
    pb.ellipse(cx - 0.5, 10.5, 4.2, 4.4, '#fff7bd');
    pb.ellipse(cx - 1.2, 9.5, 2.4, 2.5, '#ffffff');
    // Wrought-iron lantern cap & brass spire finial
    pb.ellipse(cx, 6, 5.2, 1.8, '#38404d');
    pb.rect(cx - 2, 3, 4, 3, '#4f596b');
    pb.rect(cx - 1, 2, 2, 2, '#e6b83e');

    pb.outline('#1c2029');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 14, colH: 12,
      glowPoints: [{ x: cx, y: 11, r: 62, color: '255, 224, 145', strength: 1.05, flicker: true }],
      label: 'Wrought-Iron Station Globe Lamp'
    };
  }

  // 5.6 trn_clock_stand (24x54, col 16x12, live clock animPatch!)
  function buildTrnClockStand() {
    const w = 24, h = 54;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 12, groundY = 50;
    drawShadow(ctx, cx, groundY + 1, 8, 2.8, 0.24);
    const pb = new PixelBuf(w, h);

    // Cast-iron & brass station pillar base + tall fluted post
    bevelRect(pb, 5, 45, 14, 5, '#687387', '#3f4757', '#242933');
    bevelRect(pb, 7, 41, 10, 4, '#596375', '#38404f', '#21252e');
    pb.rect(10, 21, 4, 21, '#3f4757');
    pb.rect(10, 21, 1, 21, '#758299');
    pb.rect(8, 23, 8, 2, '#d9ab3f'); // brass neck collar
    // Large round brass-rimmed station pillar clock housing (cx=12, cy=13)
    pb.ellipse(cx, 13, 8.8, 8.8, '#38404f');
    drawSimpleClockFace(pb, cx, 13, 6.8);
    // Decorative brass crown finial on top!
    pb.rect(cx - 2, 3, 4, 2, '#e6b83e');
    pb.set(cx, 2, '#fff099');

    pb.outline('#1e222b');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const clockPatch = buildClockPatch({
      cx, cy: 13, hourLen: 3.6, minLen: 5.2, secLen: 5.5,
      handCol: '#241c1a', secCol: '#d93848', bossCol: '#e6b83e', bossHi: '#fff8c4'
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12,
      animPatches: [clockPatch],
      label: 'Freestanding Station Pillar Clock'
    };
  }

  // ===========================================================================
  // SECTION 6: PONYVILLE SCHOOLHOUSE (sch_*, 7 SPRITES)
  // ===========================================================================

  // 6.1 sch_chalkboard (108x48, col 102x12)
  function buildSchChalkboard() {
    const w = 108, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 54, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 51, 3.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Wide sturdy schoolhouse pine wall-stand frame & foot blocks
    bevelRect(pb, 6, 38, 6, 6, '#d9a468', '#a36b3b', '#693d1c');
    bevelRect(pb, 96, 38, 6, 6, '#cf965d', '#945d31', '#5e3517');
    // Crisp ABC alphabet banner strip mounted right above chalkboard! (y: 3..10)
    bevelRect(pb, 8, 3, 92, 7, '#fffcf2', '#f2e8d0', '#c7b897');
    const abcCols = ['#e63946', '#4d82c9', '#59b347', '#f08c2e', '#985ec9'];
    for (let i = 0; i < 14; i++) {
      const ax = 12 + i * 6;
      const col = abcCols[i % abcCols.length];
      pb.rect(ax, 5, 3, 3, col);
      pb.set(ax + 1, 6, '#fffcf2');
    }
    // Wide oak chalkboard molding frame (x: 4..103, y: 10..40)
    bevelRect(pb, 4, 10, 100, 30, '#e0ac70', '#b57b45', '#6e401d');
    // Deep forest-green classroom slate surface
    pb.rect(8, 13, 92, 23, '#254d3b');
    pb.rect(8, 13, 92, 2, '#1c3d2e');
    // Subtle chalk dust smudge clouds & Cheerilee's neat classroom lessons!
    // Left section: "2+2=4" & geometry triangle
    pb.rect(13, 17, 14, 1, '#e6f5ec'); pb.rect(13, 21, 18, 1, '#e6f5ec');
    pb.line(15, 31, 21, 25, '#ffe875', 1); pb.line(21, 25, 27, 31, '#ffe875', 1); pb.rect(15, 31, 13, 1, '#ffe875');
    // Center section: Cheerilee's Cutie Mark lesson diagram!
    pb.ellipse(54, 24, 9, 6, '#2f5e48');
    drawSparkle(pb, 46, 22, '#ff9ec2', false);
    drawSparkle(pb, 54, 24, '#ffe875', true);
    drawSparkle(pb, 62, 22, '#99e6ff', false);
    pb.rect(41, 17, 26, 1, '#ffffff');
    pb.rect(43, 31, 22, 1, '#d4e8dc');
    // Right section: Equestria pony history cursive lines & sun doodle
    pb.rect(74, 17, 20, 1, '#e6f5ec');
    pb.rect(74, 21, 16, 1, '#e6f5ec');
    pb.rect(74, 25, 19, 1, '#e6f5ec');
    pb.ellipse(89, 30, 3, 2.5, '#ffe875');
    // Full-width chalk ledge tray with chalk sticks & wooden felt eraser!
    bevelRect(pb, 4, 37, 100, 4, '#ebbf84', '#bd844b', '#734420');
    pb.rect(16, 36, 5, 1, '#ffffff');
    pb.rect(24, 36, 4, 1, '#ffe875');
    pb.rect(31, 36, 4, 1, '#ff9ec2');
    bevelRect(pb, 64, 34, 10, 3, '#cf965d', '#9c6335', '#47362b'); // felt chalkboard eraser!
    pb.rect(64, 36, 10, 1, '#474c57');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 102, colH: 12, label: 'Schoolhouse Classroom Chalkboard'
    };
  }

  // 6.2 sch_teacher_desk (58x38, col 54x18)
  function buildSchTeacherDesk() {
    const w = 58, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 29, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 26, 4, 0.25);
    const pb = new PixelBuf(w, h);

    // Classic warm oak teacher's desk body with left & right drawer pedestals
    fillWood(pb, 5, 17, 48, 17, OAK, false);
    bevelRect(pb, 7, 19, 12, 6, '#d49d63', '#9c6335', '#633818');
    bevelRect(pb, 7, 26, 12, 6, '#d49d63', '#9c6335', '#633818');
    pb.rect(11, 21, 4, 1, '#ffd859'); pb.rect(11, 28, 4, 1, '#ffd859');
    bevelRect(pb, 39, 19, 12, 6, '#d49d63', '#9c6335', '#633818');
    bevelRect(pb, 39, 26, 12, 6, '#d49d63', '#9c6335', '#633818');
    pb.rect(43, 21, 4, 1, '#ffd859'); pb.rect(43, 28, 4, 1, '#ffd859');
    // Center recessed panel with Cheerilee's pink flower nameplate
    pb.rect(20, 19, 18, 13, '#613718');
    bevelRect(pb, 22, 21, 14, 9, '#b87d46', '#8c562c', '#593114');
    pb.rect(24, 24, 10, 3, '#fff5eb'); pb.set(29, 25, '#ff78b0');
    // Thick beveled oak desktop (y: 12..18)
    bevelRect(pb, 3, 12, 52, 6, '#e6b87a', '#bd844b', '#734420');
    // Cheerilee's props: Bright shiny red apple (left), brass handbell, stacked scrolls & lesson book!
    drawApple(pb, 11, 12, '#e62e3d', '#ff949e', '#59b347');
    // Brass teacher desk handbell (x: 17..22)
    pb.ellipse(19, 13, 2.5, 2.2, '#e6b83e');
    pb.rect(18, 9, 2, 3, '#6e3d1c'); // wooden bell handle
    pb.set(18, 12, '#fff8c4');
    // Open green gradebook + quill
    pb.rect(24, 12, 13, 5, '#4ca66b');
    pb.rect(25, 11, 5, 5, '#fff9eb'); pb.rect(31, 11, 5, 5, '#f2e6c9');
    pb.rect(26, 13, 3, 1, '#785a46'); pb.rect(32, 13, 3, 1, '#d93848');
    // Stack of rolled homework scrolls tied with pink ribbon on right!
    pb.rect(40, 11, 11, 3, '#f5e6c4'); pb.rect(45, 11, 2, 3, '#ff66a3');
    pb.rect(41, 9, 9, 2, '#fff9eb'); pb.set(45, 9, '#ff66a3');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 54, colH: 18, label: "Cheerilee's Teacher Desk"
    };
  }

  // 6.3 sch_student_desk (36x30, col 32x16)
  function buildSchStudentDesk() {
    const w = 36, h = 30;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 18, groundY = 26;
    drawShadow(ctx, cx, groundY + 1, 15, 3.4, 0.24);
    const pb = new PixelBuf(w, h);

    // Classic wrought-iron & oak student desk legs + under-desk book cubby
    bevelRect(pb, 6, 17, 3, 9, '#596273', '#383e4a', '#21252e');
    bevelRect(pb, 27, 17, 3, 9, '#596273', '#383e4a', '#21252e');
    pb.rect(5, 25, 6, 1, '#383e4a'); pb.rect(25, 25, 6, 1, '#383e4a');
    // Under-desk wooden book box with peeking blue notebook
    bevelRect(pb, 7, 15, 22, 6, '#cf965d', '#9c6335', '#633818');
    pb.rect(9, 17, 18, 3, '#542f14');
    pb.rect(11, 18, 9, 2, '#5994e6'); // stowed workbook
    // Slanted solid oak desktop (y: 8..16)
    bevelRect(pb, 4, 9, 28, 7, '#ebbd82', '#c48b50', '#7a4a22');
    pb.rect(6, 9, 24, 1, '#945d31'); // pencil groove
    // Open cream workbook & tiny glass inkwell + feather quill!
    pb.rect(8, 10, 13, 5, '#4f74c9');
    pb.rect(9, 9, 5, 5, '#fffaf0'); pb.rect(15, 9, 5, 5, '#f2e6c9');
    pb.rect(10, 11, 3, 1, '#7a6354'); pb.rect(16, 11, 3, 1, '#7a6354');
    // Inkwell & white quill on right
    pb.rect(25, 11, 3, 3, '#2b2f45'); pb.set(26, 10, '#626b94');
    pb.line(26, 10, 29, 5, '#ffffff', 1); pb.set(29, 4, '#dceeff');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 32, colH: 16, label: 'Classroom Student Desk'
    };
  }

  // 6.4 sch_student_chair (20x26, col 16x12, 1 seat)
  function buildSchStudentChair() {
    const w = 20, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 10, groundY = 22;
    drawShadow(ctx, cx, groundY + 1, 7, 2.5, 0.23);
    const pb = new PixelBuf(w, h);

    // Compact sturdy oak classroom chair legs
    pb.rect(5, 15, 2, 7, '#8c562c'); pb.rect(5, 15, 1, 7, '#c78c52');
    pb.rect(13, 15, 2, 7, '#734420');
    pb.rect(6, 19, 8, 1, '#6e401d');
    // Curved slatted backrest (y: 4..14)
    pb.rect(5, 5, 2, 10, '#bd834a');
    pb.rect(13, 5, 2, 10, '#945d31');
    bevelRect(pb, 5, 4, 10, 4, '#e0ac70', '#b57b45', '#6e401d');
    bevelRect(pb, 6, 9, 8, 2, '#d49d63', '#a36b3b', '#693d1c');
    // Solid beveled wooden seat
    bevelRect(pb, 4, 13, 12, 4, '#ebbd82', '#bd844b', '#734420');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12,
      seats: [{ dx: 0, dy: -5, lift: 5 }],
      label: 'Oak Classroom Student Chair'
    };
  }

  // 6.5 sch_globe_stand (24x38, col 18x12)
  function buildSchGlobeStand() {
    const w = 24, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 12, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 7.5, 2.8, 0.23);
    const pb = new PixelBuf(w, h);

    // Turned brass & mahogany tripod pedestal (y: 19..34)
    pb.line(cx, 27, 6, 34, '#8c562c', 2);
    pb.line(cx, 27, 18, 34, '#6e401d', 2);
    pb.rect(cx - 1, 20, 2, 14, '#d9ab3f');
    pb.rect(cx - 1, 20, 1, 14, '#fff099');
    pb.rect(cx - 3, 27, 6, 2, '#b88524');
    // Brass meridian cradle ring around Equestria classroom globe! (cx=12, cy=12)
    pb.ellipse(cx, 12, 8.2, 8.2, '#e6b83e');
    pb.ellipse(cx, 12, 6.8, 6.8, '#3b94d9'); // crisp cerulean ocean
    pb.ellipse(cx - 1.5, 10.5, 4.8, 4.8, '#5eb5f5');
    // Sculpted emerald & parchment Equestria continents!
    pb.ellipse(10, 10, 3.2, 2.4, '#68bf54');
    pb.ellipse(15, 13, 2.8, 2.6, '#82d468');
    pb.rect(12, 7, 3, 2, '#fff5d6'); // Crystal north cap!
    pb.set(9, 9, '#b5f08c'); pb.set(8, 8, '#ffffff'); // glossy specular sheen
    // Brass polar knobs
    pb.set(cx + 3, 4, '#ffd859'); pb.set(cx - 3, 20, '#b88524');

    pb.outline('#2e221a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 18, colH: 12, label: 'Classroom Equestria Globe Stand'
    };
  }

  // 6.6 sch_coat_rack (42x42, col 36x14)
  function buildSchCoatRack() {
    const w = 42, h = 42;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 21, groundY = 38;
    drawShadow(ctx, cx, groundY + 1, 17, 3.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Schoolhouse vestibule wooden peg rack frame + lower boot cubby bench!
    bevelRect(pb, 5, 5, 4, 33, '#d49d63', '#9c6335', '#633818');
    bevelRect(pb, 33, 5, 4, 33, '#c78c52', '#8c562c', '#593114');
    bevelRect(pb, 4, 6, 34, 5, '#e6b87a', '#b57b45', '#6e401d'); // top peg rail
    bevelRect(pb, 4, 30, 34, 4, '#d9a468', '#a36b3b', '#633818'); // lower shoe bench
    pb.rect(8, 11, 26, 19, '#7a4d29'); // slatted wainscot back
    for (let sx = 12; sx <= 30; sx += 4) pb.rect(sx, 11, 1, 19, '#5e3517');
    // Brass coat pegs along rail
    for (const px of [12, 21, 30]) { pb.rect(px, 8, 2, 2, '#ffd859'); }
    // Left: Bright yellow raincoat hanging on peg 1!
    pb.fillPoly([[9, 10], [15, 10], [16, 26], [8, 26]], '#ffd447');
    pb.rect(10, 11, 2, 14, '#fff29e'); pb.rect(12, 11, 1, 14, '#c9971c');
    // Center: Pink-and-cream filly saddlebag hanging on peg 2!
    pb.line(21, 10, 21, 16, '#8c5326', 1);
    bevelRect(pb, 18, 16, 7, 8, '#ff9ec8', '#e65c9c', '#a32c64');
    pb.rect(19, 18, 5, 2, '#ffd859'); // flap clasp
    // Right: Teal knit scarf & red cap on peg 3!
    pb.rect(28, 10, 5, 13, '#4dc4bd');
    pb.rect(28, 13, 5, 2, '#ffffff'); pb.rect(28, 18, 5, 2, '#ffffff');
    pb.ellipse(30, 9, 3, 2, '#e63e4d');
    // Little pairs of school rainboots neatly lined on bench!
    pb.rect(10, 26, 3, 4, '#e63e4d'); pb.rect(14, 26, 3, 4, '#e63e4d');
    pb.rect(26, 26, 3, 4, '#4f74c9'); pb.rect(30, 26, 3, 4, '#4f74c9');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 36, colH: 14, label: 'Schoolhouse Coat & Saddlebag Rack'
    };
  }

  // 6.7 sch_bookshelf (46x46, col 42x16)
  function buildSchBookshelf() {
    const w = 46, h = 46;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 23, groundY = 42;
    drawShadow(ctx, cx, groundY + 1, 20, 3.6, 0.24);
    const pb = new PixelBuf(w, h);

    // Warm pine classroom storybook & art supply shelf (y: 5..42)
    fillWood(pb, 4, 7, 38, 35, PINE, false);
    bevelRect(pb, 3, 4, 40, 4, '#f5d498', '#cf9a58', '#8c5c28');
    // Shelf 1: Colorful picture storybooks
    pb.rect(7, 9, 32, 10, '#59361a');
    drawBookRow(pb, 8, 18, 30, 9, 31, true);
    bevelRect(pb, 6, 19, 34, 3, '#ebc384', '#bd8848', '#7a5022');
    // Shelf 2: Art supplies — paint jars, pastel paper stacks & paintbrush cup!
    pb.rect(7, 22, 32, 9, '#59361a');
    pb.rect(9, 25, 11, 6, '#fff7e8'); pb.rect(9, 27, 11, 2, '#ff9ec8'); pb.rect(9, 29, 11, 2, '#99e0ff'); // construction paper
    pb.rect(22, 26, 4, 5, '#ffd447'); pb.rect(27, 26, 4, 5, '#59c76b'); // paint jars
    pb.rect(33, 25, 4, 6, '#e67847'); pb.line(34, 25, 33, 22, '#fff0b3', 1); pb.line(36, 25, 37, 22, '#75d4ff', 1); // brushes
    bevelRect(pb, 6, 31, 34, 3, '#ebc384', '#bd8848', '#7a5022');
    // Shelf 3: Toy building blocks & globe storybook bin
    pb.rect(7, 34, 32, 7, '#59361a');
    bevelRect(pb, 9, 35, 12, 6, '#5994e6', '#3d6bb5', '#234278');
    bevelRect(pb, 24, 35, 13, 6, '#f06384', '#c93e60', '#871f39');

    pb.outline('#3d2415');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 42, colH: 16, label: 'Schoolhouse Storybook & Art Shelf'
    };
  }

  // ===========================================================================
  // SECTION 7: PONYVILLE HOSPITAL (hosp_*, 8 SPRITES)
  // ===========================================================================

  // 7.1 & 7.2 hosp_bed / hosp_bed_rd (44x50, col 40x28, 1 seat)
  function buildHospBed(hasDaringDo) {
    const w = 44, h = 50;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 46;
    drawShadow(ctx, cx, groundY + 1, 19, 4.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Classic white enameled wrought-iron hospital headboard (y: 4..20)
    bevelRect(pb, 5, 5, 3, 39, '#ffffff', '#dce8f0', '#9ab0bf');
    bevelRect(pb, 36, 5, 3, 39, '#f0f7fc', '#c7d8e3', '#8ba0b0');
    bevelRect(pb, 7, 6, 30, 3, '#ffffff', '#dce8f0', '#9ab0bf');
    for (const bx of [12, 18, 25, 31]) {
      pb.rect(bx, 9, 2, 9, '#dce8f0'); pb.set(bx, 9, '#ffffff');
    }
    // Cute silver-chrome corner finials + hanging patient clipboard on headboard
    pb.ellipse(6, 4, 2, 2, '#b8cad6'); pb.set(5, 3, '#ffffff');
    pb.ellipse(37, 4, 2, 2, '#b8cad6'); pb.set(36, 3, '#ffffff');
    // Crisp white hospital mattress & plump sanitary pillow
    bevelRect(pb, 8, 16, 28, 25, '#ffffff', '#ebf5f7', '#bdd1d6');
    drawPillow(pb, 11, 12, 22, 8, '#ffffff', '#e6f5f7', '#b5cfd4', '#94b3ba');
    // Pale-aqua hospital wool blanket with crisp folded white sheet cuff (y: 21..40)
    bevelRect(pb, 8, 22, 28, 18, '#a6ede6', '#69cfc6', '#3d9c94');
    pb.rect(8, 21, 28, 3, '#ffffff');
    pb.rect(8, 23, 28, 1, '#c9e0e3');
    // Subtle woven blanket horizontal stripes
    pb.rect(9, 28, 26, 1, '#85ded6');
    pb.rect(9, 34, 26, 1, '#4db3aa');
    // Canon Easter Egg for hosp_bed_rd: Rainbow Dash's golden Daring Do adventure book!
    if (hasDaringDo) {
      bevelRect(pb, 16, 26, 12, 9, '#ffe875', '#e6b032', '#9c6812');
      pb.rect(17, 27, 10, 7, '#d98a26');
      pb.rect(18, 28, 8, 2, '#fff5ba'); // "DARING DO" gold title!
      pb.rect(20, 31, 4, 2, '#62ba5b'); // jungle pith-helmet icon!
      pb.rect(27, 27, 1, 7, '#fff7e0'); // crisp page edges!
    }
    // White tubular iron footboard + small rubber caster wheels
    bevelRect(pb, 5, 37, 34, 5, '#ffffff', '#dce8f0', '#9ab0bf');
    pb.rect(8, 41, 28, 2, '#b5c8d4');
    for (const wx of [6, 37]) {
      pb.ellipse(wx, 45, 2.0, 2.0, '#4a545e');
      pb.set(wx, 44, '#9ab0bf');
    }

    pb.outline('#364957');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 40, colH: 28,
      seats: [{ dx: 0, dy: -10, lift: 6 }],
      label: hasDaringDo ? 'Hospital Bed (with Daring Do Book)' : 'Ponyville Hospital Bed'
    };
  }
  function buildHospBedStd() { return buildHospBed(false); }
  function buildHospBedRd() { return buildHospBed(true); }

  // 7.3 hosp_iv_stand (24x44, col 18x14, glowPoint)
  function buildHospIvStand() {
    const w = 24, h = 44;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 12, groundY = 40;
    drawShadow(ctx, cx, groundY + 1, 8.5, 2.8, 0.23);
    const pb = new PixelBuf(w, h);

    // Tall chrome IV drip pole on left (x: 6..10, y: 4..39)
    pb.rect(7, 5, 2, 34, '#a6b8c7');
    pb.rect(7, 5, 1, 34, '#ffffff');
    pb.rect(4, 38, 8, 2, '#7d8fa1'); // star caster base
    pb.rect(4, 5, 8, 1, '#dce8f2'); // top crossbar hook
    // Translucent aqua saline IV bag + drip tube!
    bevelRect(pb, 3, 7, 5, 8, '#d9fbff', '#8ce3f5', '#4da6bd');
    pb.rect(4, 9, 3, 4, '#c2f7ff');
    pb.line(5, 15, 10, 22, '#c9e0e8', 1);
    // Compact bedside vital-signs monitor rolling cart on right (x: 10..21, y: 17..40)
    bevelRect(pb, 11, 27, 10, 11, '#ffffff', '#dce8f0', '#9ab0bf');
    pb.rect(12, 30, 8, 4, '#c2e6e3'); // storage drawer
    pb.set(12, 39, '#454e59'); pb.set(19, 39, '#454e59'); // wheels
    // Glowing heart-monitor screen!
    bevelRect(pb, 10, 17, 12, 10, '#f0f7fc', '#bfd4e0', '#7e98a8');
    pb.rect(12, 19, 8, 6, '#14332d'); // dark CRT screen
    // Crisp glowing mint ECG heartbeat wave!
    pb.rect(12, 22, 2, 1, '#4dffb8');
    pb.set(14, 21, '#75ffd0'); pb.set(15, 20, '#ffffff');
    pb.set(16, 23, '#4dffb8'); pb.rect(17, 22, 3, 1, '#4dffb8');
    pb.set(19, 19, '#ff5970'); // red pulse indicator LED

    pb.outline('#314452');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 18, colH: 14,
      glowPoints: [{ x: 16, y: 22, r: 30, color: '115, 255, 205', strength: 0.72, flicker: false }],
      label: 'IV Pole & Bedside Vitals Monitor'
    };
  }

  // 7.4 hosp_reception (74x40, col 70x20)
  function buildHospReception() {
    const w = 74, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 37, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 34, 4.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Clean curved white-and-mint Ponyville Hospital reception desk (y: 15..36)
    bevelRect(pb, 4, 17, 66, 19, '#ffffff', '#e6f5f2', '#aac7c4');
    // Soft mint-teal architectural base trim & vertical paneling
    pb.rect(4, 32, 66, 4, '#69c9be');
    pb.rect(4, 35, 66, 1, '#429990');
    bevelRect(pb, 8, 21, 19, 9, '#f2fcfb', '#d4ebe8', '#9ebdb9');
    bevelRect(pb, 47, 21, 19, 9, '#f2fcfb', '#d4ebe8', '#9ebdb9');
    // Iconic Hospital Red Cross emblem medallion right in center front! (cx=37, cy=25)
    pb.ellipse(cx, 25, 6.2, 6.2, '#ffffff');
    pb.ellipse(cx, 25, 5.2, 5.2, '#e6f7f5');
    pb.rect(cx - 1, 21, 3, 9, '#e63946');
    pb.rect(cx - 4, 24, 9, 3, '#e63946');
    pb.set(cx, 22, '#ff858f');
    // Curved pale-mint marble countertop (y: 12..18)
    bevelRect(pb, 3, 12, 68, 6, '#d9fcf7', '#8ce0d6', '#4ca69d');
    pb.rect(4, 12, 66, 2, '#f2fffd');
    // Nurse Redheart's reception props: stacked patient clipboards, rosebud vase, check-in bell & pen cup!
    // Left clipboard stack
    bevelRect(pb, 9, 9, 9, 6, '#d49d63', '#a36b3b', '#693d1c');
    pb.rect(10, 10, 7, 4, '#ffffff'); pb.rect(11, 11, 5, 1, '#75b8c9');
    // Center check-in sign & bell
    pb.ellipse(27, 13, 2.2, 1.8, '#e6b83e'); pb.set(27, 11, '#ffffff');
    // Open reception ledger
    pb.rect(34, 11, 13, 5, '#59b5ad');
    pb.rect(35, 10, 5, 5, '#ffffff'); pb.rect(41, 10, 5, 5, '#edf7f7');
    // Small ceramic vase with pink carnation & blue pen cup on right
    pb.ellipse(57, 12, 2.5, 3, '#ffffff'); pb.rect(56, 7, 2, 3, '#59b347');
    pb.ellipse(57, 6, 2.2, 2, '#ff78b0'); pb.set(57, 6, '#ffe0ed');
    pb.rect(63, 10, 4, 4, '#69c9be'); pb.set(64, 9, '#e63946'); pb.set(66, 9, '#4d82c9');

    pb.outline('#314d4c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 70, colH: 20, label: 'Hospital Clinic Reception Desk'
    };
  }

  // 7.5 hosp_medicine_cab (44x50, col 40x16)
  function buildHospMedicineCab() {
    const w = 44, h = 50;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 46;
    drawShadow(ctx, cx, groundY + 1, 19, 3.6, 0.24);
    const pb = new PixelBuf(w, h);

    // Tall white-enameled glass-front apothecary/pharmacy cabinet (y: 4..46)
    bevelRect(pb, 4, 6, 36, 40, '#ffffff', '#e6f5f2', '#aac7c4');
    bevelRect(pb, 3, 4, 38, 3, '#ffffff', '#c2e8e3', '#7eb5ae');
    // Upper glass display bay (y: 9..31) with 2 stocked medical shelves
    pb.rect(7, 9, 30, 22, '#c9f0eb'); // pale glass interior backdrop
    pb.rect(7, 9, 30, 2, '#9ed1ca');
    // Shelf 1 (y: 10..19): colorful healing tonic bottles!
    drawBottle(pb, 9, 12, 7, '#ff6680', '#ffc2cc', '#e0b87a');
    drawBottle(pb, 15, 13, 6, '#59c7ff', '#c2f0ff', '#e0b87a');
    drawBottle(pb, 21, 11, 8, '#6be088', '#d4ffde', '#e0b87a');
    drawBottle(pb, 27, 13, 6, '#b875ff', '#ebd4ff', '#e0b87a');
    pb.rect(32, 14, 4, 5, '#ffd454'); pb.set(33, 13, '#ffffff');
    pb.rect(7, 19, 30, 2, '#ffffff');
    // Shelf 2 (y: 21..30): rolled gauze bandages, ointment jars & first-aid box!
    bevelRect(pb, 9, 24, 9, 6, '#ffffff', '#e6f2f5', '#b5cbd4'); // first-aid kit
    pb.rect(13, 25, 1, 4, '#e63946'); pb.rect(12, 26, 3, 2, '#e63946');
    pb.ellipse(23, 27, 2.5, 2.5, '#ffffff'); pb.set(23, 27, '#c7d8e0'); // rolled bandage
    pb.ellipse(29, 27, 2.5, 2.5, '#ffffff'); pb.set(29, 27, '#c7d8e0');
    pb.rect(33, 25, 3, 5, '#59b5ad');
    // Crisp diagonal glass pane glint & center mullion
    pb.rect(21, 9, 2, 22, '#e6f5f2');
    pb.line(9, 13, 14, 10, '#ffffff', 1);
    pb.line(25, 25, 30, 21, '#ffffff', 1);
    // Lower double pharmacy cupboard doors (y: 33..44)
    bevelRect(pb, 7, 33, 14, 11, '#f7fffe', '#d9f0ed', '#9bc2bd');
    bevelRect(pb, 23, 33, 14, 11, '#f7fffe', '#d9f0ed', '#9bc2bd');
    pb.rect(18, 37, 2, 3, '#759eb0'); pb.rect(24, 37, 2, 3, '#759eb0');

    pb.outline('#314d4c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 40, colH: 16, label: 'Glass Pharmacy Medicine Cabinet'
    };
  }

  // 7.6 hosp_exam_table (54x34, col 50x18, 1 seat)
  function buildHospExamTable() {
    const w = 54, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 27, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 24, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Clean white clinic cabinet base with pull-out step & drawers (y: 17..30)
    bevelRect(pb, 7, 17, 40, 13, '#ffffff', '#e3f0f2', '#a8c2c7');
    bevelRect(pb, 10, 19, 14, 5, '#f5fcfc', '#d1e6e8', '#98b8bd');
    bevelRect(pb, 26, 19, 14, 5, '#f5fcfc', '#d1e6e8', '#98b8bd');
    pb.rect(15, 21, 4, 1, '#5ca8a3'); pb.rect(31, 21, 4, 1, '#5ca8a3');
    // Built-in foot step on bottom right
    bevelRect(pb, 36, 26, 12, 4, '#9ab8bf', '#698e96', '#456169');
    // Plush mint-teal cushioned exam mattress top (y: 10..18)
    bevelRect(pb, 4, 11, 46, 7, '#a6f0e6', '#5cc9bc', '#368f86');
    // Angled headrest pillow & sanitary white crinkle paper roll on left!
    bevelRect(pb, 5, 8, 11, 4, '#b8f7ee', '#6dd4c7', '#3f9c92');
    pb.ellipse(5, 11, 2.2, 2.8, '#ffffff'); pb.set(5, 11, '#c7d8de');
    pb.rect(15, 11, 28, 5, '#ffffff'); // clean white exam paper strip!
    pb.rect(15, 15, 28, 1, '#d4e8eb');
    // Cute silver & teal stethoscope curled neatly on right side!
    pb.bezierBranch(36, 12, 42, 16, 46, 12, 0.9, 0.9, () => '#384654');
    pb.ellipse(45, 13, 1.8, 1.8, '#b8cad6'); pb.set(45, 12, '#ffffff');

    pb.outline('#2e474a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 50, colH: 18,
      seats: [{ dx: 0, dy: -8, lift: 6 }],
      label: 'Clinic Examination Table'
    };
  }

  // 7.7 hosp_waiting_chair (22x28, col 18x14, 1 seat)
  function buildHospWaitingChair() {
    const w = 22, h = 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 11, groundY = 24;
    drawShadow(ctx, cx, groundY + 1, 8, 2.8, 0.23);
    const pb = new PixelBuf(w, h);

    // Sleek chrome tubular legs & armrests
    pb.rect(5, 17, 2, 7, '#9cb0bf'); pb.rect(5, 17, 1, 7, '#ffffff');
    pb.rect(15, 17, 2, 7, '#7d92a3');
    pb.rect(4, 12, 2, 6, '#b8cad6'); pb.rect(16, 12, 2, 6, '#9cb0bf');
    // Pastel-teal cushioned backrest & plush seat pad
    bevelRect(pb, 5, 4, 12, 9, '#9ef0e8', '#59c4ba', '#358c84');
    pb.rect(6, 13, 10, 1, '#2b6e68');
    bevelRect(pb, 4, 14, 14, 4, '#b5f7f0', '#69cfc6', '#3d9991');

    pb.outline('#2d474a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 18, colH: 14,
      seats: [{ dx: 0, dy: -5, lift: 5 }],
      label: 'Hospital Waiting Room Chair'
    };
  }

  // 7.8 hosp_privacy_screen (46x44, col 42x12)
  function buildHospPrivacyScreen() {
    const w = 46, h = 44;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 23, groundY = 40;
    drawShadow(ctx, cx, groundY + 1, 20, 3.2, 0.23);
    const pb = new PixelBuf(w, h);

    // 3 folded white-enameled frames with soft mint-and-cream pleated medical curtains!
    const panels = [
      { x: 3,  y: 6, h: 32, shade: 0 },
      { x: 16, y: 4, h: 34, shade: 1 },
      { x: 29, y: 6, h: 32, shade: 2 }
    ];
    for (const p of panels) {
      // Chrome caster legs at bottom
      pb.rect(p.x + 1, p.y + p.h, 2, 3, '#8fa6b5');
      pb.rect(p.x + 11, p.y + p.h, 2, 3, '#8fa6b5');
      // White metal frame
      bevelRect(pb, p.x, p.y, 14, p.h, '#ffffff', '#dce8f0', '#9ab0bf');
      // Pleated mint-cream fabric curtain inside panel
      for (let py = p.y + 3; py < p.y + p.h - 2; py++) {
        for (let px = p.x + 2; px < p.x + 12; px++) {
          const pleat = ((px - p.x) % 3 === 0);
          const band = py < p.y + 10 || py > p.y + p.h - 8;
          let col;
          if (band) col = pleat ? '#d9edea' : '#fffcf5';
          else col = pleat ? (p.shade === 2 ? '#6bbfb6' : '#7dd4cb') : (p.shade === 0 ? '#a8ede6' : '#94e3da');
          pb.set(px, py, col);
        }
      }
      // Subtle small medical cross watermark in center panel
      if (p.shade === 1) {
        pb.rect(p.x + 6, p.y + 15, 2, 6, '#e65a66');
        pb.rect(p.x + 4, p.y + 17, 6, 2, '#e65a66');
      }
    }

    pb.outline('#314d4c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 42, colH: 12, label: 'Trifold Clinic Privacy Screen'
    };
  }

  // ===========================================================================
  // SECTION 8: PONYVILLE DAY SPA (spa_*, 13 SPRITES — PUBLIC & PRIVATE VIP!)
  // ===========================================================================

  // 8.1 spa_reception (76x40, col 72x20, glowPoint)
  function buildSpaReception() {
    const w = 76, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 38, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 35, 4.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Rose-quartz marble & lotus-pink spa reception front (y: 16..36)
    bevelRect(pb, 4, 16, 68, 20, '#ffe3f0', '#f7b2d4', '#c26b99');
    // Gold architectural trim base & recessed fluted spa panels
    pb.rect(4, 33, 68, 3, '#e6b83e'); pb.rect(4, 33, 68, 1, '#fff099');
    bevelRect(pb, 8, 20, 19, 10, '#fff0f7', '#f0a3c9', '#ba6692');
    bevelRect(pb, 49, 20, 19, 10, '#fff0f7', '#f0a3c9', '#ba6692');
    // Central carved pink lotus medallion framed in gold! (cx=38, cy=25)
    pb.ellipse(cx, 25, 7, 6, '#fff099');
    pb.ellipse(cx, 25, 5.8, 4.8, '#e65594');
    drawLotus(pb, cx, 25, '#ffd4e8', '#ff85bf', '#c9387d', '#fff099');
    // Pale rose-quartz polished stone countertop (y: 12..17)
    bevelRect(pb, 3, 12, 70, 5, '#ffffff', '#ffe8f3', '#d9a3bf');
    pb.rect(3, 16, 70, 1, '#e6b83e');
    // Left: Potted pink Phalaenopsis orchid in ceramic dish!
    pb.ellipse(12, 13, 4, 2.2, '#8ce3d6');
    pb.bezierBranch(12, 12, 9, 7, 13, 3, 0.9, 0.8, () => '#4da659');
    pb.ellipse(10, 6, 2.2, 1.8, '#ff78bf'); pb.set(10, 6, '#ffe875');
    pb.ellipse(14, 4, 2.2, 1.8, '#ff9cd0'); pb.set(14, 4, '#ffe875');
    // Center: Open guest reservation book + gleaming brass concierge bell
    pb.rect(28, 11, 13, 5, '#c94f8f');
    pb.rect(29, 10, 5, 5, '#fffcf7'); pb.rect(35, 10, 5, 5, '#f7ebf0');
    pb.ellipse(47, 13, 2.4, 1.8, '#ffd859'); pb.set(47, 11, '#ffffff');
    // Right: Scented pillar candles glowing warmly + rolled towel!
    pb.rect(56, 8, 4, 6, '#fff5e0'); pb.set(57, 6, '#ffcf47'); pb.set(57, 7, '#ffffff');
    pb.rect(61, 10, 3, 4, '#ffc2e0'); pb.set(62, 8, '#ffcf47');
    drawTowelRoll(pb, 65, 10, 6, '#d9fff8', '#8ce3d6', '#4fa89c');

    pb.outline('#4d213d');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 72, colH: 20,
      glowPoints: [{ x: 59, y: 8, r: 42, color: '255, 212, 175', strength: 0.85, flicker: true }],
      label: 'Rose-Quartz Lotus Spa Reception'
    };
  }

  // 8.2 spa_lotus_fountain (48x46, walk-in layered soaking basin + 2 rim seats + waterZone!)
  function buildSpaLotusFountain() {
    const w = 48, h = 46;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 24, groundY = 42;
    drawShadow(ctx, cx, groundY + 1, 21, 5.2, 0.24);
    const pb = new PixelBuf(w, h);

    // LAYER A (Back rim, full aqua soaking water basin & center lotus pedestal — sorts behind soaking ponies!)
    pb.ellipse(cx, 32, 21, 8.2, '#f5e1eb');
    pb.ellipse(cx, 31, 19.5, 7.2, '#fff5fa');
    // Shimmering aqua hot-spring water pool inside basin!
    pb.ellipse(cx, 31, 17.4, 5.9, '#45c2cf');
    pb.ellipse(cx, 30.5, 14.8, 4.5, '#7de8f2');
    // Floating pink lotus petals on water surface
    pb.rect(11, 31, 3, 2, '#ff8cc8'); pb.set(12, 31, '#ffe875');
    pb.rect(34, 32, 3, 2, '#ff8cc8'); pb.set(35, 32, '#ffe875');
    // Carved marble center pedestal rising from pool
    bevelRect(pb, 20, 18, 8, 13, '#ffffff', '#f0d9e6', '#ba94aa');
    // Middle sculpted pink-lotus tier bowl (y: 16..24)
    pb.ellipse(cx, 20, 11.5, 4.2, '#d98ab5');
    pb.ellipse(cx, 18, 11, 3.8, '#ffc2e0');
    pb.ellipse(cx, 18, 8.8, 2.5, '#7de8f2');
    // Cascading aqua water ribbons spilling from upper tier into lower basin!
    for (const wx of [15, 24, 33]) {
      pb.rect(wx - 1, 20, 2, 10, '#a8f7ff');
      pb.rect(wx, 21, 1, 9, '#ffffff');
    }
    // Crown blooming sculpted Pink Lotus Flower spout at very top! (cx=24, cy=11)
    pb.ellipse(cx, 13, 6.5, 3.2, '#e65594');
    pb.ellipse(cx - 3, 11, 3.4, 3.0, '#ff8cc8');
    pb.ellipse(cx + 3, 11, 3.4, 3.0, '#ff8cc8');
    pb.ellipse(cx, 10, 3.2, 3.8, '#ffc2e0');
    pb.ellipse(cx, 9, 1.8, 2.0, '#ffe875');
    // Sparkling water jet arcing out of top lotus!
    pb.bezierBranch(cx, 8, cx - 5, 2, cx - 8, 17, 0.9, 0.8, () => '#bffaff');
    pb.bezierBranch(cx, 8, cx + 5, 2, cx + 8, 17, 0.9, 0.8, () => '#bffaff');

    pb.outline('#4d2b45');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // LAYER B (Front curved rose-marble lower basin rim & outer wall — wraps in front of soaking ponies!)
    const { c: ovC, ctx: ovCtx } = makeCanvas(w, h);
    const ovPb = new PixelBuf(w, h);
    for (let y = 32; y <= 43; y++) {
      for (let x = 2; x <= 45; x++) {
        const dx = x - cx;
        const inOuterWall = ((dx * dx) / (21 * 21) + ((y - 35) * (y - 35)) / (8.2 * 8.2)) <= 1;
        const inRim = ((dx * dx) / (21 * 21) + ((y - 32) * (y - 32)) / (8.2 * 8.2)) <= 1;
        const inWater = ((dx * dx) / (17.2 * 17.2) + ((y - 31) * (y - 31)) / (5.8 * 5.8)) <= 1;
        if (inWater && y < 35) continue;
        if (inRim && !inWater) {
          const inInner = ((dx * dx) / (19.5 * 19.5) + ((y - 31) * (y - 31)) / (7.2 * 7.2)) <= 1;
          ovPb.set(x, y, inInner ? '#fff5fa' : '#f5e1eb');
        } else if (inOuterWall && !inRim) {
          ovPb.set(x, y, x < 16 ? '#d4b3c7' : (x > 33 ? '#9e788f' : '#b894a8'));
        }
      }
    }
    // Delicate aqua water shimmer lapping along front inner basin edge
    ovPb.rect(14, 35, 5, 1, '#a8f7ff');
    ovPb.rect(28, 35, 6, 1, '#7de8f2');
    ovPb.outline('#4d2b45');
    ovCtx.drawImage(ovPb.toCanvas(), 0, 0);

    const waterSparkle = buildSparklePatch({
      points: [
        { x: 24, y: 5,  col: '#a8f7ff', big: true,  offset: 0 },
        { x: 15, y: 28, col: '#ffffff', big: false, offset: 3 },
        { x: 33, y: 28, col: '#a8f7ff', big: false, offset: 6 },
        { x: 24, y: 34, col: '#fff5ba', big: false, offset: 9 }
      ],
      frames: 12, fps: 6, desync: true
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 0, colH: 0,
      sortOffset: -15,
      overhead: { canvas: ovC, anchorX: cx, anchorY: groundY, animPatches: [waterSparkle] },
      overheadSortOffset: 0,
      overheadNoFade: true,
      seats: [{ dx: -10, dy: -7, lift: -1 }, { dx: 10, dy: -7, lift: -1 }],
      waterZone: { kind: 'ellipse', dx: 0, dy: -10, rx: 19, ry: 9, style: 'aqua', deep: true },
      label: 'Pink-Lotus Marble Spa Fountain'
    };
  }

  // 8.3 spa_mud_tub (46x34, walk-in layered jade-mud soaking tub + front rim overhead + waterZone!)
  function buildSpaMudTub() {
    const w = 46, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 23, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 20, 4.8, 0.24);
    const pb = new PixelBuf(w, h);

    // LAYER A: Back blush-pink rim, gold faucet, cucumber slice & full bubbling jade-mint mud surface!
    pb.ellipse(cx, 15, 20, 7.6, '#ffe0f0');
    pb.ellipse(cx, 15.5, 19, 6.8, '#f7a6cf');
    // Thick, lush, bubbling jade-mint mineral spa mud filling tub!
    pb.ellipse(cx, 15.5, 16.8, 5.5, '#4aa37e');
    pb.ellipse(cx, 15, 15.4, 4.7, '#62bf98');
    pb.ellipse(cx - 2, 14, 10, 2.8, '#85dbb5');
    // Cute mud bubbles & floating cucumber slice on back rim!
    pb.ellipse(15, 15, 2.0, 1.4, '#a6f2d0'); pb.set(14, 14, '#ffffff');
    pb.ellipse(29, 16, 2.4, 1.6, '#a6f2d0'); pb.set(28, 15, '#ffffff');
    pb.ellipse(38, 12, 2.2, 1.6, '#75cf54'); pb.set(38, 12, '#d4ffba'); // cucumber slice on rim
    // Gold curved faucet spout on back-left rim
    pb.rect(8, 7, 3, 5, '#e6b83e'); pb.rect(9, 7, 3, 2, '#fff099');
    pb.outline('#4a223b');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // LAYER B (OVERHEAD): Front porcelain-pink curved rim lip, outer belly & gold claw feet!
    // Wraps cleanly IN FRONT OF any soaking pony so they sit/wade chest-deep INSIDE the mud bath!
    const { c: ovC, ctx: ovCtx } = makeCanvas(w, h);
    const ovPb = new PixelBuf(w, h);
    for (let y = 16; y <= 31; y++) {
      for (let x = 2; x <= 43; x++) {
        const dx = x - cx;
        const inWater = ((dx * dx) / (16.5 * 16.5) + ((y - 15.5) * (y - 15.5)) / (5.4 * 5.4)) <= 1;
        const inRimOuter = ((dx * dx) / (20 * 20) + ((y - 15) * (y - 15)) / (7.6 * 7.6)) <= 1;
        const inRimInner = ((dx * dx) / (19 * 19) + ((y - 15.5) * (y - 15.5)) / (6.8 * 6.8)) <= 1;
        const inBellyBot = ((dx * dx) / (19.5 * 19.5) + ((y - 22) * (y - 22)) / (8.5 * 8.5)) <= 1;
        const inBellyMid = ((dx * dx) / (19.5 * 19.5) + ((y - 19) * (y - 19)) / (8.5 * 8.5)) <= 1;
        const inRectSide = (x >= 4 && x <= 41 && y >= 16 && y <= 22);
        if (inWater) continue;
        if (inRimOuter && y >= 16) {
          ovPb.set(x, y, inRimInner ? '#f7a6cf' : '#ffe0f0');
        } else if (inBellyMid || inRectSide) {
          let col = '#eb88ba';
          if (x >= 6 && x <= 15 && y <= 22) col = '#ffb5db';
          else if (x >= 34 && x <= 40 && y <= 22) col = '#c76598';
          ovPb.set(x, y, col);
        } else if (inBellyBot) {
          ovPb.set(x, y, '#ba5b8e');
        }
      }
    }
    // Ornate golden claw feet under front tub belly
    ovPb.rect(8, 28, 4, 3, '#e6b83e'); ovPb.rect(34, 28, 4, 3, '#c99324');
    // Subtle front jade-mud lip bubbles lapping against soaking pony
    ovPb.rect(16, 19, 3, 1, '#85dbb5'); ovPb.set(17, 19, '#d6ffea');
    ovPb.rect(27, 19, 4, 1, '#62bf98'); ovPb.set(28, 19, '#a6f2d0');
    ovPb.outline('#4a223b');
    ovCtx.drawImage(ovPb.toCanvas(), 0, 0);

    const steam = buildSteamPatch(8, 1, 30, 13, '220, 255, 238', [6, 15, 24]);

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 0, colH: 0,
      sortOffset: -15,
      overhead: { canvas: ovC, anchorX: cx, anchorY: groundY, animPatches: [steam] },
      overheadSortOffset: 0,
      overheadNoFade: true,
      seats: [{ dx: 0, dy: -7, lift: -2 }],
      waterZone: { kind: 'ellipse', dx: 0, dy: -11, rx: 18, ry: 9, style: 'mud', deep: true },
      label: 'Steaming Jade-Mud Soaking Tub'
    };
  }

  // 8.4 spa_rose_tub (48x36, walk-in layered rose-milk soaking tub + front rim overhead + waterZone!)
  function buildSpaRoseTub() {
    const w = 48, h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 24, groundY = 32;
    drawShadow(ctx, cx, groundY + 1, 21, 5, 0.24);
    const pb = new PixelBuf(w, h);

    // LAYER A: Back gilded marble rim, candle, swan-neck faucet & full creamy rose-petal milk bath!
    pb.ellipse(cx, 16, 21, 7.8, '#ffffff');
    pb.ellipse(cx, 16.5, 19.8, 7.0, '#ffe8f3');
    // Warm creamy rose-milk bath water!
    pb.ellipse(cx, 16.5, 17.8, 5.7, '#ffdae8');
    pb.ellipse(cx, 16, 15.8, 4.6, '#fff0f7');
    // Floating crimson & blush rose petals scattered on warm milk bath!
    const petals = [[13, 16, '#e6396b'], [19, 14, '#ff6699'], [25, 17, '#e6396b'], [31, 15, '#ff80aa'], [22, 18, '#ff9ec2'], [35, 17, '#e6396b']];
    for (const [px, py, pc] of petals) {
      pb.rect(px, py, 2, 2, pc); pb.set(px, py, '#ffc2d9');
    }
    // Ornate swan-neck golden faucet on right rim + glowing rose candle on left rim!
    pb.bezierBranch(40, 14, 41, 6, 36, 10, 1.1, 0.9, (x, y, t, side) => side > 0 ? '#fff099' : '#c99324');
    pb.rect(7, 10, 3, 4, '#ff85b3'); pb.set(8, 8, '#ffe066');
    pb.outline('#4a263e');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // LAYER B (OVERHEAD): Front gilded cream-marble rim, belly, gold scroll frieze & lion-claw feet!
    const { c: ovC, ctx: ovCtx } = makeCanvas(w, h);
    const ovPb = new PixelBuf(w, h);
    for (let y = 17; y <= 33; y++) {
      for (let x = 2; x <= 45; x++) {
        const dx = x - cx;
        const inWater = ((dx * dx) / (17.5 * 17.5) + ((y - 16.5) * (y - 16.5)) / (5.6 * 5.6)) <= 1;
        const inRimOuter = ((dx * dx) / (21 * 21) + ((y - 16) * (y - 16)) / (7.8 * 7.8)) <= 1;
        const inRimInner = ((dx * dx) / (19.8 * 19.8) + ((y - 16.5) * (y - 16.5)) / (7.0 * 7.0)) <= 1;
        const inBellyBot = ((dx * dx) / (20.5 * 20.5) + ((y - 24) * (y - 24)) / (8.8 * 8.8)) <= 1;
        const inBellyMid = ((dx * dx) / (20.5 * 20.5) + ((y - 21) * (y - 21)) / (8.8 * 8.8)) <= 1;
        const inRectSide = (x >= 4 && x <= 43 && y >= 17 && y <= 24);
        if (inWater) continue;
        if (inRimOuter && y >= 17) {
          ovPb.set(x, y, inRimInner ? '#ffe8f3' : '#ffffff');
        } else if (inBellyMid || inRectSide) {
          let col = '#f5e8ef';
          if (x >= 6 && x <= 17 && y <= 23) col = '#ffffff';
          else if (x >= 35 && x <= 42 && y <= 23) col = '#d4bfcc';
          ovPb.set(x, y, col);
        } else if (inBellyBot) {
          ovPb.set(x, y, '#bfa8b8');
        }
      }
    }
    // Gold scroll frieze & lion-claw feet
    ovPb.rect(6, 23, 36, 2, '#e6b83e');
    ovPb.rect(8, 29, 4, 3, '#ffd859'); ovPb.rect(36, 29, 4, 3, '#c99324');
    // Delicate rose petals & milk highlight along front rim
    ovPb.rect(18, 20, 2, 1, '#ff80aa');
    ovPb.rect(28, 20, 2, 1, '#e6396b');
    ovPb.outline('#4a263e');
    ovCtx.drawImage(ovPb.toCanvas(), 0, 0);

    const steam = buildSteamPatch(9, 1, 30, 13, '255, 240, 248', [7, 16, 23]);

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 0, colH: 0,
      sortOffset: -15,
      overhead: { canvas: ovC, anchorX: cx, anchorY: groundY, animPatches: [steam] },
      overheadSortOffset: 0,
      overheadNoFade: true,
      seats: [{ dx: 0, dy: -7, lift: -2 }],
      waterZone: { kind: 'ellipse', dx: 0, dy: -11, rx: 19, ry: 9, style: 'milk', deep: true },
      label: 'Luxury Rose-Petal & Milk Soaking Tub'
    };
  }

  // 8.5 spa_massage_bed (52x34, col 48x20, 1 seat)
  function buildSpaMassageBed() {
    const w = 52, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 26, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 23, 4.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Warm spa cedar wood massage table frame + lower towel shelf (y: 17..30)
    bevelRect(pb, 6, 18, 4, 12, '#e3a168', '#bd7542', '#7d4620');
    bevelRect(pb, 42, 18, 4, 12, '#d49059', '#a86536', '#703d1a');
    bevelRect(pb, 9, 25, 34, 3, '#d9955d', '#ad6939', '#73401c');
    // Neatly rolled mint & pink towels stacked on lower shelf!
    drawTowelRoll(pb, 13, 22, 11, '#d9fff8', '#8ce3d6', '#4fa89c');
    drawTowelRoll(pb, 28, 22, 11, '#ffe3f0', '#ff99cc', '#c95792');
    // Plush padded lotus-pink massage table mattress (y: 10..19)
    bevelRect(pb, 4, 11, 44, 8, '#ffc2e0', '#f07cb4', '#ba457f');
    pb.rect(5, 11, 42, 2, '#ffe3f2');
    // Soft mint-silk rolled neck bolster pillow on left!
    drawPillow(pb, 5, 8, 10, 6, '#d9fff8', '#8ce3d6', '#4ca69c');
    // Draped crisp white spa towel runner + tiny tray with cucumber slices & essential oil!
    pb.rect(18, 11, 14, 8, '#fffcf7'); pb.rect(18, 17, 14, 2, '#e6d5df');
    bevelRect(pb, 35, 11, 10, 5, '#e6b83e', '#c99728', '#8c6416'); // brass tray
    pb.ellipse(38, 13, 2, 1.5, '#68c454'); pb.set(38, 13, '#d4ffba');
    pb.rect(41, 10, 3, 4, '#b875ff'); pb.set(42, 9, '#ffd859'); // lavender oil bottle

    pb.outline('#4a223b');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 48, colH: 20,
      seats: [{ dx: 0, dy: -8, lift: 6 }],
      label: 'Lotus-Pink Spa Massage Bed'
    };
  }

  // 8.6 spa_heated_lounger (48x30, col 44x18, 1 seat)
  function buildSpaHeatedLounger() {
    const w = 48, h = 30;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 24, groundY = 26;
    drawShadow(ctx, cx, groundY + 1, 21, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Ergonomic sculpted S-curve heated cream-marble poolside chaise base!
    for (let x = 5; x <= 42; x++) {
      const u = (x - 5) / 37;
      // High reclining headrest on left (y=7), dipping at waist (y=16), rising gently at knees (y=13), dipping to foot (y=17)
      const topY = Math.round(7 + u * 8 + Math.sin(u * Math.PI * 2.1) * 3.2);
      for (let y = topY; y <= 25; y++) {
        let col;
        if (y <= topY + 3) {
          // Plush rose-velvet heated lounger pad on top!
          col = y === topY ? '#ffb5d9' : (y === topY + 3 ? '#b53876' : '#eb63a4');
        } else if (y === topY + 4) {
          col = '#ffd859'; // gold inlay trim
        } else {
          // Sculpted veined marble plinth base
          col = x < 14 ? '#ffffff' : (x > 36 ? '#cbbac7' : '#f2e4ed');
          if (y >= 24) col = '#a892a3';
        }
        pb.set(x, y, col);
      }
    }
    // Soft plush white neck cushion resting at headrest
    drawPillow(pb, 6, 6, 9, 5, '#ffffff', '#ffe8f3', '#cfa8be');

    pb.outline('#4a263e');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 44, colH: 18,
      seats: [{ dx: 0, dy: -8, lift: 5 }],
      label: 'Heated Marble Spa Chaise Lounger'
    };
  }

  // 8.7 spa_salon_chair (28x38, col 22x16, 1 seat)
  function buildSpaSalonChair() {
    const w = 28, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 14, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 10, 3.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Chrome hydraulic salon pedestal base & footrest bar
    pb.ellipse(cx, 33, 7.5, 2.5, '#7a8a9c');
    pb.ellipse(cx, 32, 6.5, 2.0, '#d8e6f2');
    pb.rect(cx - 2, 26, 4, 7, '#a8b8c7'); pb.rect(cx - 1, 26, 1, 7, '#ffffff');
    pb.rect(8, 29, 12, 2, '#c7d8e6'); // footrest
    // Iconic retro chrome arm holding overhead pastel-pink dome hair dryer! (y: 3..14)
    pb.rect(cx - 1, 11, 2, 10, '#c7d8e6');
    pb.ellipse(cx, 8, 7.5, 5.2, '#f078b4');
    pb.ellipse(cx - 1, 7, 5.5, 3.6, '#ffc2e0');
    pb.ellipse(cx, 12, 6.5, 2.2, '#e6f5ff'); // clear acrylic visor rim!
    pb.rect(cx - 4, 11, 8, 1, '#ffffff');
    // Padded pastel-mint/pink salon chair backrest, seat & chrome armrests!
    bevelRect(pb, 6, 15, 16, 8, '#ffc2e0', '#f07cb4', '#ba457f');
    bevelRect(pb, 5, 22, 18, 5, '#ffd4e8', '#f58ec0', '#c24e88');
    // Armrests with tiny manicure soaking dish on right arm!
    bevelRect(pb, 3, 19, 4, 6, '#e8f5ff', '#b8cad6', '#7d92a3');
    bevelRect(pb, 21, 19, 4, 6, '#e8f5ff', '#b8cad6', '#7d92a3');
    pb.ellipse(23, 18, 2.4, 1.5, '#8ce3d6'); // manicure bowl

    pb.outline('#45213a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 22, colH: 16,
      seats: [{ dx: 0, dy: -6, lift: 5 }],
      label: 'Vintage Dome Hair-Dryer Salon Chair'
    };
  }

  // 8.8 spa_towel_shelf (42x46, col 38x16)
  function buildSpaTowelShelf() {
    const w = 42, h = 46;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 21, groundY = 42;
    drawShadow(ctx, cx, groundY + 1, 18, 3.5, 0.24);
    const pb = new PixelBuf(w, h);

    // Warm aromatic cedar spa open shelf cabinet (y: 5..42)
    fillWood(pb, 4, 6, 34, 36, CEDAR, false);
    bevelRect(pb, 3, 4, 36, 3, '#f0b884', '#c97f49', '#874c25');
    // Shelf 1 (y: 8..18): Pyramid of fluffy rolled pink & mint towels!
    pb.rect(7, 8, 28, 10, '#69391b');
    drawTowelRoll(pb, 9, 14, 11, '#ffe3f0', '#ff99cc', '#c95792');
    drawTowelRoll(pb, 22, 14, 11, '#d9fff8', '#8ce3d6', '#4fa89c');
    drawTowelRoll(pb, 15, 10, 12, '#ffffff', '#ffe8f3', '#cfa3b8');
    bevelRect(pb, 6, 18, 30, 3, '#e3a168', '#bd7542', '#7d4620');
    // Shelf 2 (y: 21..30): Aromatherapy essential oils, bath salts & lotus soap!
    pb.rect(7, 21, 28, 9, '#69391b');
    drawBottle(pb, 9, 23, 7, '#ff78b0', '#ffd4e8', '#ffd859');
    drawBottle(pb, 15, 24, 6, '#75e8dc', '#d4fffa', '#ffd859');
    drawBottle(pb, 21, 23, 7, '#c78cff', '#f0dbff', '#ffd859');
    pb.ellipse(29, 27, 4, 2.5, '#ffe8f3'); pb.set(29, 26, '#ff66a3'); // lotus soap bar
    bevelRect(pb, 6, 30, 30, 3, '#e3a168', '#bd7542', '#7d4620');
    // Shelf 3 (y: 33..40): Folded plush pastel spa bathrobes!
    pb.rect(7, 33, 28, 7, '#69391b');
    bevelRect(pb, 9, 34, 12, 6, '#ffe0f0', '#f7a6cf', '#c26b99');
    bevelRect(pb, 22, 34, 11, 6, '#d9fff8', '#8ce3d6', '#4fa89c');

    pb.outline('#452514');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 38, colH: 16, label: 'Cedar Spa Towel & Aromatherapy Shelf'
    };
  }

  // 8.9 spa_sauna_stove (30x34, col 26x16, glowPoint, steam animPatch!)
  function buildSpaSaunaStove() {
    const w = 30, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 15, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 12, 3.4, 0.24);
    const pb = new PixelBuf(w, h);

    // Protective cedar wooden safety rail & stone hearth pad at base
    bevelRect(pb, 4, 26, 22, 4, '#b8b0a8', '#8c847d', '#5c554f');
    // Dark brushed-steel & cedar-slatted sauna heater drum (x: 7..22, y: 13..27)
    bevelRect(pb, 7, 14, 16, 13, '#697280', '#424854', '#262a33');
    // Glowing ember heat-vent grille slots on front of stove!
    for (const gy of [18, 21, 24]) {
      pb.rect(10, gy, 10, 2, '#ff6a24');
      pb.rect(12, gy, 6, 1, '#ffd454');
    }
    // Protective cedar guard slats flanking heater
    bevelRect(pb, 4, 15, 3, 12, '#e3a168', '#bd7542', '#7d4620');
    bevelRect(pb, 23, 15, 3, 12, '#e3a168', '#bd7542', '#7d4620');
    // Mound of glowing hot basalt sauna stones piled on top! (y: 8..15)
    pb.ellipse(cx, 13, 7.2, 2.4, '#ff6a24'); // hot ember bed under stones!
    const stones = [[10, 13], [15, 13], [20, 13], [12, 11], [17, 11], [15, 9]];
    for (const [sx, sy] of stones) {
      pb.ellipse(sx, sy, 2.8, 2.0, '#4f4c54');
      pb.set(sx - 1, sy - 1, '#9c97a6');
      pb.set(sx, sy - 1, '#736f7a');
      pb.set(sx, sy + 1, '#ff9436'); // hot orange underglow between stones!
    }
    pb.set(13, 12, '#ffe066'); pb.set(17, 12, '#ffe066');
    // Tiny cedar sauna bucket & ladle resting right beside base!
    pb.rect(24, 24, 4, 5, '#cf884e'); pb.set(25, 24, '#75e8f2');

    pb.outline('#2e1c16');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const steam = buildSteamPatch(6, 0, 18, 12, '255, 245, 238', [4, 9, 14]);

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 26, colH: 16,
      animPatches: [steam],
      glowPoints: [{ x: cx, y: 18, r: 52, color: '255, 150, 80', strength: 0.92, flicker: true }],
      label: 'Hot-Stone Cedar Sauna Stove'
    };
  }

  // 8.10 spa_sauna_bench (58x26, col 54x14, 2 seats)
  function buildSpaSaunaBench() {
    const w = 58, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 29, groundY = 22;
    drawShadow(ctx, cx, groundY + 1, 26, 3.5, 0.23);
    const pb = new PixelBuf(w, h);

    // Warm slatted cedar sauna legs & lower footstep rail
    bevelRect(pb, 5, 14, 4, 8, '#e3a168', '#bd7542', '#7d4620');
    bevelRect(pb, 49, 14, 4, 8, '#d49059', '#a86536', '#703d1a');
    bevelRect(pb, 8, 17, 42, 3, '#d9955d', '#a86536', '#6e3b1b');
    // Smooth warm slatted cedar seating deck (3 crisp slats with subtle gaps)
    bevelRect(pb, 3, 7, 52, 3, '#f2ba85', '#cf864e', '#8c4f26');
    bevelRect(pb, 3, 10, 52, 3, '#eba970', '#c47a44', '#854921');
    bevelRect(pb, 3, 13, 52, 3, '#df975d', '#b56d3a', '#78401c');
    // Cute folded pink spa towel resting casually on right end
    bevelRect(pb, 42, 5, 9, 4, '#ffe3f0', '#ff99cc', '#c95792');

    pb.outline('#452514');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 54, colH: 14,
      seats: [
        { dx: -14, dy: -5, lift: 5 },
        { dx: 14,  dy: -5, lift: 5 }
      ],
      label: 'Warm Cedar Slat Sauna Bench'
    };
  }

  // 8.11 spa_privacy_screen (48x46, col 44x12)
  function buildSpaPrivacyScreen() {
    const w = 48, h = 46;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 24, groundY = 42;
    drawShadow(ctx, cx, groundY + 1, 21, 3.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Ornate 3-panel gold-framed pink silk lotus-blossom VIP room divider!
    const panels = [
      { x: 3,  y: 6, h: 35, tint: '#ffc2e0' },
      { x: 17, y: 4, h: 37, tint: '#ffd4e8' },
      { x: 31, y: 6, h: 35, tint: '#f7add2' }
    ];
    for (let i = 0; i < 3; i++) {
      const p = panels[i];
      // Carved golden wood frame & short scroll feet
      pb.rect(p.x + 1, p.y + p.h, 2, 2, '#c99324');
      pb.rect(p.x + 11, p.y + p.h, 2, 2, '#c99324');
      bevelRect(pb, p.x, p.y, 14, p.h, '#fff099', '#e6b83e', '#9c7118');
      // Shimmering blush-pink silk inset
      pb.rect(p.x + 2, p.y + 2, 10, p.h - 4, p.tint);
      pb.rect(p.x + 2, p.y + 2, 10, 2, '#fff0f7');
      // Delicate gold lotus-blossom & vine motif painted across silk panels!
      pb.line(p.x + 4, p.y + p.h - 5, p.x + 9, p.y + 12, '#62b368', 1);
      drawLotus(pb, p.x + 7, p.y + 13 + (i === 1 ? -2 : 2), '#ffffff', '#ff66aa', '#c9387d', '#ffe875');
      // Lower gilded fretwork border
      pb.rect(p.x + 2, p.y + p.h - 6, 10, 1, '#e6b83e');
    }

    pb.outline('#4a223b');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 44, colH: 12, label: 'Pink Silk & Gold Lotus Privacy Screen'
    };
  }

  // 8.12 spa_tea_cart (36x32, col 32x16, glowPoint)
  function buildSpaTeaCart() {
    const w = 36, h = 32;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 18, groundY = 28;
    drawShadow(ctx, cx, groundY + 1, 15, 3.5, 0.24);
    const pb = new PixelBuf(w, h);

    // Graceful bamboo 2-tier rolling spa tea trolley with push-handle & wheels!
    pb.rect(5, 8, 2, 18, '#d9b562'); pb.rect(5, 8, 1, 18, '#fff0a6');
    pb.rect(29, 10, 2, 16, '#c49e4b');
    pb.rect(3, 8, 4, 2, '#e6c26e'); // push handle
    // 2 rolling wheels
    for (const wx of [7, 29]) {
      pb.ellipse(wx, 27, 2.5, 2.5, '#59422b');
      pb.set(wx, 27, '#ffd859');
    }
    // Lower bamboo tray with rolled towels & lotus vase
    bevelRect(pb, 6, 22, 24, 3, '#f0ce7d', '#c9a24f', '#8c6928');
    drawTowelRoll(pb, 9, 19, 9, '#ffe3f0', '#ff99cc', '#c95792');
    pb.rect(22, 18, 5, 4, '#8ce3d6');
    // Upper bamboo serving tray (y: 12..16)
    bevelRect(pb, 5, 13, 26, 3, '#f5d78c', '#d4ad59', '#8f6c2b');
    // Glass cucumber-infused water pitcher (left)
    pb.rect(8, 7, 6, 6, '#c2f7ff'); pb.rect(9, 8, 4, 4, '#7de8f2');
    pb.set(10, 10, '#62c452'); pb.set(12, 9, '#62c452'); // cucumber slices inside!
    pb.rect(8, 6, 6, 1, '#ffffff');
    // Pink porcelain herbal teapot & teacup (center)
    pb.ellipse(19, 11, 3.2, 2.6, '#ff8cc8'); pb.set(18, 10, '#ffe3f2');
    pb.set(19, 8, '#ffd859'); pb.set(22, 10, '#ff8cc8'); // spout
    // Glowing scented lavender pillar candle (right)
    pb.rect(25, 9, 3, 4, '#d9a6ff'); pb.set(26, 7, '#ffcf47'); pb.set(26, 8, '#ffffff');

    pb.outline('#452c16');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 32, colH: 16,
      glowPoints: [{ x: 26, y: 8, r: 34, color: '255, 215, 165', strength: 0.78, flicker: true }],
      label: 'Bamboo Herbal Tea & Candle Cart'
    };
  }

  // 8.13 spa_bamboo_pot (24x44, col 18x12)
  function buildSpaBambooPot() {
    const w = 24, h = 44;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 12, groundY = 40;
    drawShadow(ctx, cx, groundY + 1, 7.5, 2.8, 0.23);
    const pb = new PixelBuf(w, h);

    // Sculpted pink ceramic lotus planter pot with gold rim (y: 28..40)
    for (let y = 30; y <= 40; y++) {
      const f = (y - 30) / 10;
      const hw = Math.round(6.2 - f * 1.8);
      for (let x = cx - hw; x <= cx + hw; x++) {
        let col = x < cx - hw + 2 ? '#ffcce6' : (x > cx + hw - 2 ? '#ba598e' : '#f28ec2');
        pb.set(x, y, col);
      }
    }
    bevelRect(pb, 5, 27, 14, 3, '#fff099', '#e6b83e', '#9c7118');
    // Smooth zen river pebbles in pot top
    pb.ellipse(9, 27, 2.2, 1.3, '#c7c2c9'); pb.ellipse(14, 27, 2.4, 1.3, '#a8a2ab');
    // 3 tall segmented zen lucky bamboo stalks! (y: 5..27)
    const stalks = [[8, 10, 27], [12, 5, 27], [16, 12, 27]];
    for (const [sx, topY, botY] of stalks) {
      for (let y = topY; y <= botY; y++) {
        const node = ((y - topY) % 6 === 0);
        pb.set(sx, y, node ? '#d4ff9e' : '#7ed65c');
        pb.set(sx + 1, y, node ? '#a6e068' : '#4a9e42');
      }
      // Graceful arching bamboo leaves!
      pb.line(sx, topY + 2, sx - 4, topY, '#7ed65c', 1);
      pb.line(sx + 1, topY + 1, sx + 5, topY - 1, '#9ef075', 1);
      pb.line(sx, topY + 8, sx - 4, topY + 6, '#5cb84d', 1);
      pb.line(sx + 1, topY + 7, sx + 4, topY + 5, '#7ed65c', 1);
    }

    pb.outline('#2a3b26');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 18, colH: 12, label: 'Zen Lucky Bamboo Lotus Pot'
    };
  }

  // ===========================================================================
  // SECTION 9: JOKE SHOP (joke_*, 5 SPRITES)
  // ===========================================================================

  // 9.1 joke_counter (72x42, col 68x20)
  function buildJokeCounter() {
    const w = 72, h = 42;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 36, groundY = 38;
    drawShadow(ctx, cx, groundY + 1, 33, 4.2, 0.25);
    const pb = new PixelBuf(w, h);

    // Vibrant purple-and-gold harlequin diamond trick-shop counter front (y: 17..38)
    for (let y = 18; y <= 37; y++) {
      for (let x = 5; x <= 66; x++) {
        const dx = ((x - 5) % 10) - 5;
        const dy = ((y - 18) % 10) - 5;
        const diamond = (Math.abs(dx) + Math.abs(dy)) < 5;
        let col = diamond ? '#ffd447' : '#7e3bb8';
        if (diamond && dy < 0) col = '#fff08a';
        if (!diamond && y > 33) col = '#562287';
        pb.set(x, y, col);
      }
    }
    // Gold molding frame & festive jester-bell scallop trim
    pb.rect(4, 35, 64, 3, '#e6b83e');
    pb.rect(4, 17, 64, 2, '#d92e54');
    // Glossy royal-purple countertop (y: 13..18)
    bevelRect(pb, 3, 13, 66, 5, '#c78cff', '#9147d9', '#5c2494');
    // Trick-shop props on top:
    // 1. Classic squeaky yellow Rubber Chicken on left! (x: 9..19)
    pb.ellipse(14, 13, 3.6, 2.2, '#ffe047');
    pb.line(16, 12, 18, 6, '#ffd038', 2);
    pb.ellipse(18, 6, 2.0, 2.0, '#ffe866'); pb.set(19, 5, '#e63946'); pb.set(20, 6, '#ff8c29');
    // 2. Giant squirting daisy lapel flower in vase (x: 26..33)
    pb.rect(28, 10, 4, 4, '#4dc4bd');
    pb.rect(29, 7, 2, 3, '#59b347');
    pb.ellipse(30, 6, 3.2, 3.0, '#ffffff'); pb.ellipse(30, 6, 1.5, 1.5, '#ffd447');
    pb.set(33, 4, '#75e8ff'); pb.set(35, 5, '#75e8ff'); // water squirt drops!
    // 3. Oversized Groucho fake mustache & nose glasses display stand! (x: 41..52)
    bevelRect(pb, 41, 8, 11, 6, '#ff70a6', '#e63e7d', '#9e1c4d');
    pb.rect(43, 9, 3, 2, '#241c2e'); pb.rect(47, 9, 3, 2, '#241c2e'); // specs
    pb.rect(45, 11, 3, 2, '#ff9480'); // clown nose
    pb.rect(43, 12, 7, 2, '#3d281c'); // bushy mustache!
    // 4. Striped prank gift box with tiny spring popping out (right: x=56..64)
    bevelRect(pb, 56, 9, 9, 6, '#59d6ff', '#2ea3db', '#1b6b99');
    pb.rect(60, 9, 2, 6, '#ff4d80');
    pb.rect(58, 6, 5, 2, '#ff4d80');

    pb.outline('#33144a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 68, colH: 20, label: 'Harlequin Joke Shop Counter'
    };
  }

  // 9.2 joke_jack_box (36x46, col 30x18)
  function buildJokeJackBox() {
    const w = 36, h = 46;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 18, groundY = 42;
    drawShadow(ctx, cx, groundY + 1, 14, 3.8, 0.25);
    const pb = new PixelBuf(w, h);

    // Colorful striped carnival Jack-in-the-Box cube base (x: 7..28, y: 24..42)
    bevelRect(pb, 7, 24, 22, 18, '#ff708a', '#e63256', '#991834');
    // Bright teal & gold star stripe band + brass hand crank on right side!
    pb.rect(7, 30, 22, 6, '#45c7d4');
    drawSparkle(pb, 13, 33, '#ffe875', false);
    drawSparkle(pb, 23, 33, '#ffe875', false);
    pb.rect(29, 31, 4, 2, '#e6b83e'); pb.rect(32, 28, 2, 5, '#ffd859'); // crank handle!
    // Hinged popped-open box lid tilted left
    pb.fillPoly([[3, 18], [9, 24], [11, 22], [5, 16]], '#ffd447');
    // Coiled shiny steel spring boinging up! (y: 16..24)
    for (let sy = 16; sy <= 23; sy += 2) {
      pb.rect(14, sy, 8, 1, '#c7d8e6');
      pb.set(14 + ((sy % 4 === 0) ? 0 : 7), sy + 1, '#7d8fa1');
    }
    // Cheerful Jester Puppet head + two-toned jester cap with golden bells! (y: 4..17)
    // Ruffled jester collar
    pb.ellipse(cx, 16, 6.5, 2.5, '#ff4d8c');
    pb.ellipse(cx, 15, 5.5, 1.8, '#ffe066');
    // Smiling painted wooden clown face
    pb.ellipse(cx, 11, 4.8, 4.4, '#fff7e8');
    pb.set(16, 10, '#241a2b'); pb.set(20, 10, '#241a2b'); // eyes
    pb.ellipse(cx, 11.5, 1.5, 1.4, '#ff3850'); // bright red clown nose!
    pb.rect(16, 13, 4, 1, '#d92b48'); // big grin
    // Purple & emerald drooping jester hat horns with golden bells!
    pb.bezierBranch(16, 7, 10, 3, 7, 9, 2.2, 1.2, (x, y, t, side) => side > 0 ? '#b86bff' : '#7833b8');
    pb.bezierBranch(20, 7, 26, 3, 29, 9, 2.2, 1.2, (x, y, t, side) => side > 0 ? '#5ce08e' : '#2a9c5a');
    pb.ellipse(7, 10, 1.8, 1.8, '#ffd859'); pb.ellipse(29, 10, 1.8, 1.8, '#ffd859');

    pb.outline('#381433');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 30, colH: 18, label: 'Giant Jester Jack-in-the-Box'
    };
  }

  // 9.3 joke_novelty_shelf (48x48, col 44x16)
  function buildJokeNoveltyShelf() {
    const w = 48, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 24, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 21, 3.6, 0.24);
    const pb = new PixelBuf(w, h);

    // Rainbow-painted whimsical prank shop display cabinet (y: 5..44)
    bevelRect(pb, 4, 7, 40, 37, '#b575f0', '#8742c9', '#522087');
    // Scalloped carnival awning top cornice (red & gold stripes!)
    for (let x = 3; x <= 44; x++) {
      const stripe = (Math.floor((x - 3) / 6) % 2 === 0);
      pb.rect(x, 4, 1, 4, stripe ? '#ff4d6d' : '#ffd859');
    }
    // 3 dark showcase bays packed with colorful novelties
    // Shelf 1: Gag nose-glasses & spring eyeballs
    pb.rect(7, 10, 34, 9, '#3d1c5e');
    for (const gx of [10, 20, 30]) {
      pb.rect(gx, 13, 3, 3, '#ffffff'); pb.rect(gx + 4, 13, 3, 3, '#ffffff');
      pb.set(gx + 1, 14, '#241a2b'); pb.set(gx + 5, 14, '#241a2b');
      pb.rect(gx + 3, 15, 2, 2, '#ff4d6d'); // red nose
    }
    bevelRect(pb, 6, 19, 36, 2, '#ffd859', '#e6b83e', '#9c7118');
    // Shelf 2: Joy buzzers, confetti poppers & magic wands!
    pb.rect(7, 21, 34, 9, '#3d1c5e');
    pb.ellipse(12, 26, 3, 3, '#ffd447'); pb.set(12, 26, '#e63946'); // joy buzzer
    pb.fillPoly([[19, 29], [23, 22], [26, 29]], '#ff66a3'); // party popper cone
    pb.set(22, 21, '#75f0ff'); pb.set(25, 21, '#ffe866');
    pb.ellipse(34, 26, 4, 3, '#5ce08e'); pb.set(34, 26, '#ffffff'); // sneezing powder tin
    bevelRect(pb, 6, 30, 36, 2, '#ffd859', '#e6b83e', '#9c7118');
    // Shelf 3: Pinkie-style colorful gag gift boxes & whoopee cushions!
    pb.rect(7, 32, 34, 10, '#3d1c5e');
    bevelRect(pb, 9, 34, 9, 8, '#59c7ff', '#2e94d9', '#195c8f'); pb.rect(13, 34, 2, 8, '#ffe052');
    bevelRect(pb, 20, 35, 9, 7, '#ff78b0', '#db3e80', '#8f1c4d'); pb.rect(24, 35, 2, 7, '#75f0e6');
    bevelRect(pb, 31, 34, 8, 8, '#75de68', '#42ab38', '#236e1e'); pb.rect(34, 34, 2, 8, '#ff4d6d');

    pb.outline('#33144a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 44, colH: 16, label: 'Rainbow Joke Novelty Shelf'
    };
  }

  // 9.4 joke_whoopee_stool (22x26, col 16x12, 1 seat)
  function buildJokeWhoopeeStool() {
    const w = 22, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 11, groundY = 22;
    drawShadow(ctx, cx, groundY + 1, 7.5, 2.6, 0.23);
    const pb = new PixelBuf(w, h);

    // Fun bright-blue & yellow polka-dot wooden stool legs!
    pb.line(7, 13, 5, 22, '#3d78d9', 2);
    pb.line(15, 13, 17, 22, '#2a56a3', 2);
    pb.rect(10, 14, 2, 8, '#3064bd');
    pb.rect(6, 18, 10, 2, '#ffd447'); // yellow foot ring
    // Round polka-dot stool top
    pb.ellipse(cx, 13, 7.2, 3.2, '#2a56a3');
    pb.ellipse(cx, 12, 7.2, 3.0, '#4f8ef2');
    pb.set(6, 12, '#ffe866'); pb.set(15, 12, '#ffe866'); pb.set(11, 14, '#ffe866');
    // Iconic cheeky pink inflatable WHOOPEE CUSHION sitting right on top!
    pb.ellipse(cx, 10, 5.2, 2.8, '#e63e7d');
    pb.ellipse(cx - 0.5, 9.5, 4.2, 2.0, '#ff80b5');
    pb.set(cx - 2, 9, '#ffd4e8');
    // Flappy rubber tail nozzle poking out on right!
    pb.rect(16, 10, 3, 2, '#ff66a3');
    pb.set(18, 10, '#e63e7d');

    pb.outline('#33144a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12,
      seats: [{ dx: 0, dy: -5, lift: 5 }],
      label: 'Polka-Dot Whoopee Cushion Stool'
    };
  }

  // 9.5 joke_magic_mirror (34x48, col 28x14)
  function buildJokeMagicMirror() {
    const w = 34, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 17, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 13, 3.4, 0.24);
    const pb = new PixelBuf(w, h);

    // Carnival red-and-gold pedestal stand
    bevelRect(pb, 6, 40, 22, 4, '#ffd859', '#e6b83e', '#9c7118');
    bevelRect(pb, 9, 37, 16, 3, '#ff5978', '#d92b4c', '#8c152d');
    // Wavy hourglass carnival funhouse mirror silhouette! (y: 5..38)
    for (let y = 5; y <= 37; y++) {
      const f = (y - 5) / 32;
      const wave = Math.sin(f * Math.PI * 2.5) * 3.0;
      const hw = Math.round(10.5 + wave);
      for (let x = cx - hw; x <= cx + hw; x++) {
        const isFrame = (x <= cx - hw + 2 || x >= cx + hw - 2 || y <= 7 || y >= 35);
        if (isFrame) {
          const bulb = ((y % 6 === 0) && (x === cx - hw + 1 || x === cx + hw - 1));
          pb.set(x, y, bulb ? '#fff8c4' : (x < cx ? '#ff5978' : '#cc2244'));
        } else {
          // Swirly iridescent funhouse glass reflection!
          const band = Math.sin((x - cx) * 0.45 + Math.sin(y * 0.25) * 2.2);
          let gCol = band > 0.45 ? '#ffffff' : (band > 0.05 ? '#c4f5ff' : (band > -0.45 ? '#85d6f5' : '#66b5e6'));
          pb.set(x, y, gCol);
        }
      }
    }
    // Starburst carnival crest on top
    drawSparkle(pb, cx, 4, '#ffe875', true);

    pb.outline('#3d142c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 28, colH: 14, label: 'Wavy Carnival Funhouse Mirror'
    };
  }

  // ===========================================================================
  // SECTION 10: CAFE HAY (cafe_*, 5 SPRITES)
  // ===========================================================================

  // 10.1 cafe_espresso_bar (82x44, col 78x20, glowPoint)
  function buildCafeEspressoBar() {
    const w = 82, h = 44;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 41, groundY = 40;
    drawShadow(ctx, cx, groundY + 1, 38, 4.5, 0.25);
    const pb = new PixelBuf(w, h);

    // Rich mahogany & brass cafe espresso bar counter front (y: 19..40)
    fillWood(pb, 4, 19, 74, 21, MAHOGANY, false);
    for (const px of [8, 32, 56]) {
      bevelRect(pb, px, 22, 18, 13, '#a8573e', '#752f20', '#47180f');
    }
    // Gleaming brass footrail along bottom
    pb.rect(5, 37, 72, 2, '#e6b83e'); pb.rect(5, 37, 72, 1, '#fff099');
    // Polished cream-marble espresso bar countertop (y: 15..20)
    bevelRect(pb, 3, 15, 76, 5, '#ffffff', '#f2e8d8', '#bfb099');
    // 1. Gleaming Vintage Copper & Brass Espresso Machine on left! (x: 8..29, y: 4..17)
    bevelRect(pb, 9, 7, 19, 10, '#f09c59', '#c96b34', '#7d3a16');
    pb.rect(11, 9, 15, 5, '#472517'); // brew bay
    pb.rect(13, 9, 3, 3, '#ffd859'); pb.rect(21, 9, 3, 3, '#ffd859'); // brass group heads
    pb.rect(13, 13, 3, 3, '#ffffff'); pb.rect(21, 13, 3, 3, '#ffffff'); // espresso cups!
    // Domed copper boiler & eagle finial on top
    pb.ellipse(18, 7, 7, 3.2, '#e68342'); pb.ellipse(17, 6, 4.5, 2, '#ffb875');
    pb.rect(17, 3, 3, 2, '#ffd859');
    // 2. Sizzling Hayburger Griddle & Stacked Golden Hayburgers in center! (x: 34..54)
    bevelRect(pb, 34, 12, 20, 5, '#8c97ab', '#525b6b', '#2e333d');
    pb.rect(36, 13, 16, 3, '#383e4a'); // hot griddle plate
    // Two sizzling hayburgers with golden sesame buns & hay wisps!
    for (const bx of [40, 48]) {
      pb.ellipse(bx, 13, 3.2, 1.5, '#e8a84a'); // bottom bun
      pb.rect(bx - 3, 11, 6, 2, '#8c4c24'); // patty
      pb.rect(bx - 3, 10, 6, 1, '#f5d25d'); // crispy hay tuft!
      pb.ellipse(bx, 9.5, 3.2, 1.6, '#f2b859'); // sesame top bun
      pb.set(bx - 1, 9, '#fff5cc');
    }
    // 3. Glass Pastry & Hay-Fries Dome Display + Brass Cafe Lamp on right! (x: 58..75)
    pb.ellipse(64, 13, 5.5, 5.0, '#d9f5ff');
    pb.ellipse(64, 14, 4.5, 3.2, '#e6b873'); // golden muffins inside dome!
    pb.set(62, 10, '#ffffff');
    drawDeskLamp(pb, 73, 17, '#ffe880', '#f0a638', '#a65c14');

    pb.outline('#33140e');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 78, colH: 20,
      glowPoints: [{ x: 73, y: 10, r: 44, color: '255, 214, 130', strength: 0.9, flicker: true }],
      label: 'Copper Espresso & Hayburger Bar'
    };
  }

  // 10.2 cafe_bistro_table (42x36, col 34x18, glowPoint)
  function buildCafeBistroTable() {
    const w = 42, h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 21, groundY = 32;
    drawShadow(ctx, cx, groundY + 1, 16, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Wrought-iron bistro pedestal foot & column (y: 22..32)
    pb.ellipse(cx, 31, 8, 2.5, '#323742');
    pb.rect(cx - 2, 22, 4, 10, '#474f5e'); pb.rect(cx - 1, 22, 1, 10, '#7d889c');
    // Round red-and-white checkered gingham draped bistro tablecloth! (y: 11..25)
    for (let y = 11; y <= 24; y++) {
      for (let x = 5; x <= 36; x++) {
        const isTop = y <= 19;
        if (isTop) {
          const dx = (x - cx) / 15.5, dy = (y - 15) / 5.2;
          if (dx * dx + dy * dy > 1.0) continue;
        } else {
          const dx = Math.abs(x - cx);
          const wave = Math.sin((x - 5) * 0.55) * 1.4;
          if (dx > 15 || y > 23 + wave) continue;
        }
        const gx = Math.floor(x / 3), gy = Math.floor(y / 3);
        const isRed = ((gx + gy) % 2 === 0);
        let col;
        if (isTop) col = isRed ? '#e63e4d' : '#fff9f2';
        else col = isRed ? '#b82433' : '#e0d3c5';
        pb.set(x, y, col);
      }
    }
    // Cozy tabletop feast: Hayburger on white plate (left), glowing candle (center), steaming coffee mug (right)!
    // Hayburger plate
    pb.ellipse(13, 15, 4.5, 2.2, '#ffffff');
    pb.ellipse(13, 14, 3.2, 1.5, '#8c4c24');
    pb.rect(10, 12, 6, 1, '#f5d25d'); // hay!
    pb.ellipse(13, 11.5, 3.2, 1.5, '#f2b859');
    // Romantic bistro taper candle in brass holder
    pb.rect(20, 12, 3, 2, '#e6b83e');
    pb.rect(20, 7, 2, 5, '#fff5e0');
    pb.set(21, 5, '#ffcf47'); pb.set(21, 6, '#ffffff');
    // Steaming latte mug
    bevelRect(pb, 27, 11, 5, 4, '#ffffff', '#e8d8c5', '#b59f88');
    pb.rect(28, 11, 3, 1, '#9c6335'); // coffee surface
    pb.set(29, 8, '#fff7eb'); pb.set(30, 6, '#f2e8dc'); // steam curl

    pb.outline('#3d1c1e');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 34, colH: 18,
      glowPoints: [{ x: 21, y: 6, r: 36, color: '255, 212, 130', strength: 0.82, flicker: true }],
      label: 'Gingham Bistro Hayburger Table'
    };
  }

  // 10.3 cafe_booth_bench (54x28, col 50x14, 2 seats)
  function buildCafeBoothBench() {
    const w = 54, h = 28;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 27, groundY = 24;
    drawShadow(ctx, cx, groundY + 1, 24, 3.6, 0.25);
    const pb = new PixelBuf(w, h);

    // Dark mahogany booth plinth base
    bevelRect(pb, 4, 19, 46, 5, '#9e4e38', '#6e2c1d', '#42160d');
    // Channel-tufted plush crimson-leather banquette backrest! (y: 4..15)
    bevelRect(pb, 4, 4, 46, 11, '#eb465c', '#ba2239', '#781122');
    // Vertical ribbed leather channel seams + cream piping top edge
    pb.rect(4, 4, 46, 2, '#fff0d6');
    for (let sx = 10; sx <= 44; sx += 6) {
      pb.rect(sx, 6, 1, 9, '#7a1223');
      pb.rect(sx + 1, 6, 1, 8, '#ff6e82');
    }
    // Deep plush crimson banquette bench seat cushion (y: 14..20)
    pb.rect(5, 14, 44, 1, '#5e0e1b');
    bevelRect(pb, 3, 15, 48, 5, '#ff5970', '#cf2b44', '#851527');
    pb.rect(4, 15, 46, 1, '#fff0d6'); // cream piping trim

    pb.outline('#381218');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 50, colH: 14,
      seats: [
        { dx: -13, dy: -6, lift: 5 },
        { dx: 13,  dy: -6, lift: 5 }
      ],
      label: 'Crimson Leather Bistro Booth Bench'
    };
  }

  // 10.4 cafe_bar_stool (20x26, col 16x12, 1 seat)
  function buildCafeBarStool() {
    const w = 20, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 10, groundY = 22;
    drawShadow(ctx, cx, groundY + 1, 7, 2.5, 0.23);
    const pb = new PixelBuf(w, h);

    // Classic shiny chrome diner counter stool pedestal & foot ring
    pb.ellipse(cx, 21, 6, 2.0, '#707d91');
    pb.ellipse(cx, 20, 5, 1.5, '#d8e4f2');
    pb.rect(cx - 1, 11, 2, 10, '#a6b5c9'); pb.rect(cx - 1, 11, 1, 10, '#ffffff');
    pb.ellipse(cx, 17, 5.5, 1.6, '#b8c7db'); pb.ellipse(cx, 17, 3.8, 0.9, '#69768a');
    // Plump round crimson-leather swivel cushion with chrome trim band!
    pb.ellipse(cx, 10, 6.8, 3.4, '#b8c7db');
    pb.ellipse(cx, 9, 6.8, 3.2, '#d42c45');
    pb.ellipse(cx - 1, 8, 5.0, 2.0, '#ff667d');
    pb.set(cx - 2, 7, '#ffc2cc');

    pb.outline('#36141a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12,
      seats: [{ dx: 0, dy: -5, lift: 5 }],
      label: 'Chrome & Crimson Cafe Stool'
    };
  }

  // 10.5 cafe_menu_board (34x42, col 28x12)
  function buildCafeMenuBoard() {
    const w = 34, h = 42;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 17, groundY = 38;
    drawShadow(ctx, cx, groundY + 1, 13, 3.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Mahogany sidewalk A-frame cafe menu stand legs
    pb.line(8, 6, 5, 38, '#873d2b', 3);
    pb.line(26, 6, 29, 38, '#6e2c1d', 3);
    pb.rect(7, 33, 20, 2, '#5c2418');
    // Framed dark slate menu chalkboard (x: 5..28, y: 5..32)
    bevelRect(pb, 5, 5, 24, 27, '#bd6b50', '#873d2b', '#4d1d12');
    pb.rect(8, 8, 18, 21, '#262b33');
    // Chalk-drawn "HAY" header + little hayburger & steaming coffee icon!
    pb.rect(10, 10, 14, 2, '#ffd859');
    // Mini chalk hayburger drawing (left)
    pb.ellipse(12, 16, 2.8, 1.5, '#f2b859');
    pb.rect(10, 17, 5, 1, '#8c4c24');
    pb.rect(10, 18, 5, 1, '#f2b859');
    // Mini steaming coffee cup drawing (right)
    pb.rect(20, 15, 4, 4, '#fff7e8'); pb.set(24, 16, '#fff7e8');
    pb.set(21, 13, '#a8e6ff'); pb.set(22, 12, '#a8e6ff');
    // Chalk menu price lines
    pb.rect(10, 22, 9, 1, '#e8e0d5'); pb.rect(21, 22, 3, 1, '#ffd859');
    pb.rect(10, 25, 10, 1, '#e8e0d5'); pb.rect(22, 25, 2, 1, '#ffd859');

    pb.outline('#33140e');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 28, colH: 12, label: 'Cafe Hay Chalkboard Menu Stand'
    };
  }

  // ===========================================================================
  // SECTION 11: QUILLS & SOFAS (qs_*, 6 SPRITES)
  // ===========================================================================

  // 11.1 qs_sofa_royal (64x34, col 60x18, 2 seats)
  function buildQsSofaRoyal() {
    const w = 64, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 32, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 29, 4.2, 0.25);
    const pb = new PixelBuf(w, h);

    // Carved mahogany bun feet
    for (const lx of [7, 53]) bevelRect(pb, lx, 26, 4, 4, '#b56348', '#7d3424', '#45180f');
    // Curved camelback burgundy-velvet backrest with gold wood crest rail! (y: 4..18)
    for (let x = 8; x <= 55; x++) {
      const u = (x - 31.5) / 24;
      const archY = Math.round(5 + u * u * 4);
      for (let y = archY; y <= 19; y++) {
        let col = '#9c2240';
        if (y <= archY + 1) col = y === archY ? '#fff099' : '#e6b83e';
        else if (y < archY + 5) col = '#c9385a';
        else if (y > 16) col = '#691227';
        pb.set(x, y, col);
      }
    }
    // Diamond button tufting across burgundy velvet backrest
    for (let tx = 14; tx <= 50; tx += 9) {
      pb.set(tx, 12, '#540d1f'); pb.set(tx, 11, '#eb6382');
    }
    // Rolled plush velvet armrests left & right
    for (const ax of [7, 56]) {
      pb.ellipse(ax, 17, 4.5, 5.5, '#ba2b4e');
      pb.ellipse(ax - 0.5, 16, 3.0, 3.8, '#e04f72');
      pb.rect(ax - 3, 18, 7, 9, '#8c1c38');
    }
    // 3 plump velvet seat cushions with gold-trimmed lower skirt! (y: 17..26)
    pb.rect(11, 17, 42, 1, '#540d1f');
    for (const sx of [11, 25, 39]) {
      bevelRect(pb, sx, 18, 14, 7, '#e64c70', '#b52849', '#75142b');
    }
    bevelRect(pb, 6, 24, 52, 4, '#941e3a', '#6e1229', '#470a19');
    pb.rect(7, 25, 50, 1, '#ffd859'); // gold braided trim cord

    pb.outline('#38101c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 60, colH: 18,
      seats: [
        { dx: -14, dy: -6, lift: 5 },
        { dx: 14,  dy: -6, lift: 5 }
      ],
      label: 'Tufted Burgundy Velvet Royal Sofa'
    };
  }

  // 11.2 qs_sofa_teal (56x32, col 52x18, 2 seats)
  function buildQsSofaTeal() {
    const w = 56, h = 32;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 28, groundY = 28;
    drawShadow(ctx, cx, groundY + 1, 25, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Mid-century splayed tapered walnut legs!
    pb.line(9, 23, 6, 28, '#8c562c', 2);
    pb.line(47, 23, 50, 28, '#734420', 2);
    // Clean geometric mid-century teal button-tufted loveseat backrest (y: 5..17)
    bevelRect(pb, 6, 5, 44, 12, '#62cfc7', '#35a39c', '#1e6e6a');
    for (const bx of [13, 21, 28, 35, 43]) {
      pb.set(bx, 11, '#185452'); pb.set(bx, 10, '#a6f2ec');
    }
    // Sleek angled mid-century side arms
    bevelRect(pb, 4, 10, 5, 13, '#52bfb7', '#2b8c86', '#195c58');
    bevelRect(pb, 47, 10, 5, 13, '#52bfb7', '#2b8c86', '#195c58');
    // 2 crisp plush seat cushions + mustard accent throw pillow!
    pb.rect(9, 16, 38, 1, '#185452');
    bevelRect(pb, 9, 17, 19, 6, '#7ce0d8', '#3fb3ab', '#247570');
    bevelRect(pb, 28, 17, 19, 6, '#7ce0d8', '#3fb3ab', '#247570');
    drawPillow(pb, 10, 12, 8, 6, '#fff08a', '#f0c43e', '#b8851c');
    // Walnut lower frame beam
    bevelRect(pb, 5, 22, 46, 3, '#c78c52', '#945d31', '#5e3517');

    pb.outline('#1c383d');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 52, colH: 18,
      seats: [
        { dx: -12, dy: -6, lift: 5 },
        { dx: 12,  dy: -6, lift: 5 }
      ],
      label: 'Mid-Century Teal Button Loveseat'
    };
  }

  // 11.3 qs_sofa_gold (64x34, col 60x18, 2 seats)
  function buildQsSofaGold() {
    const w = 64, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 32, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 29, 4.2, 0.25);
    const pb = new PixelBuf(w, h);

    // Gilded carved ball-and-claw Chesterfield feet
    for (const lx of [7, 53]) bevelRect(pb, lx, 26, 4, 4, '#fff099', '#e6b83e', '#9c7118');
    // Deep-tufted cream & gold damask Chesterfield backrest (y: 5..18)
    bevelRect(pb, 7, 5, 50, 13, '#fffcf0', '#f0e2c2', '#bfa87c');
    // Damask gold brocade diamond accents + tufted buttons
    for (let tx = 13; tx <= 51; tx += 8) {
      pb.set(tx, 9, '#d9a42e'); pb.set(tx, 13, '#a67b24');
      pb.set(tx - 4, 11, '#ffe073');
    }
    // Signature level rolled Chesterfield arms!
    for (const ax of [7, 56]) {
      pb.ellipse(ax, 12, 4.8, 5.2, '#f5e8cc');
      pb.ellipse(ax - 0.5, 11, 3.2, 3.6, '#ffffff');
      pb.set(ax, 12, '#e6b83e');
      pb.rect(ax - 3, 14, 7, 13, '#e3d0a8');
    }
    // Plush cream damask 3-cushion seat + gilded filigree base rail
    pb.rect(11, 17, 42, 1, '#ab9367');
    for (const sx of [11, 25, 39]) {
      bevelRect(pb, sx, 18, 14, 7, '#ffffff', '#f5e9cf', '#c4af84');
    }
    bevelRect(pb, 6, 24, 52, 4, '#fff099', '#e6b83e', '#9c7118');

    pb.outline('#4a371e');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 60, colH: 18,
      seats: [
        { dx: -14, dy: -6, lift: 5 },
        { dx: 14,  dy: -6, lift: 5 }
      ],
      label: 'Cream & Gold Damask Chesterfield Sofa'
    };
  }

  // 11.4 qs_armchair_plush (32x34, col 28x18, 1 seat)
  function buildQsArmchairPlush() {
    const w = 32, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 16, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 13, 3.8, 0.24);
    const pb = new PixelBuf(w, h);

    // Turned dark walnut legs
    pb.rect(6, 26, 3, 4, '#593218'); pb.rect(23, 26, 3, 4, '#472612');
    // High flared overstuffed plum-velvet wingback backrest! (y: 4..18)
    bevelRect(pb, 5, 4, 22, 14, '#b86be0', '#873bb3', '#521d75');
    // Wingback side ears flaring outward
    bevelRect(pb, 4, 6, 4, 10, '#a859d4', '#7a30a6', '#4a176b');
    bevelRect(pb, 24, 6, 4, 10, '#a859d4', '#7a30a6', '#4a176b');
    // Tufted velvet buttons
    pb.set(12, 10, '#471669'); pb.set(20, 10, '#471669'); pb.set(16, 13, '#471669');
    // Rolled arms + deep overstuffed seat cushion
    pb.ellipse(6, 19, 3.5, 4.2, '#994bc7'); pb.ellipse(26, 19, 3.5, 4.2, '#873bb3');
    pb.rect(8, 17, 16, 1, '#471669');
    bevelRect(pb, 8, 18, 16, 7, '#cc85f2', '#9c4fc9', '#612587');
    bevelRect(pb, 5, 24, 22, 3, '#7a30a6', '#541e78', '#381052');
    pb.rect(6, 25, 20, 1, '#ffd859'); // gold piping

    pb.outline('#331245');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 28, colH: 18,
      seats: [{ dx: 0, dy: -6, lift: 5 }],
      label: 'Overstuffed Plum Wingback Armchair'
    };
  }

  // 11.5 qs_quill_barrels (54x40, col 48x18)
  function buildQsQuillBarrels() {
    const w = 54, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 27, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 23, 4.2, 0.25);
    const pb = new PixelBuf(w, h);

    // Helper: showroom wooden barrel brimming with towering colorful feather quills!
    function drawQuillBarrel(bx, by, rw, rh, featherCols) {
      // Fan of bright feather quills poking up out of barrel!
      for (let i = 0; i < featherCols.length; i++) {
        const fx = bx - rw + 3 + i * 3;
        const lean = (i - Math.floor(featherCols.length / 2)) * 1.6;
        const topY = by - rh - 7 - (i % 2) * 3;
        pb.line(fx, by - rh + 2, fx + lean, topY, '#fff7e0', 1); // quill shaft
        pb.ellipse(fx + lean, topY + 3, 2.0, 4.2, featherCols[i]);
        pb.set(fx + lean - 1, topY + 1, '#ffffff');
      }
      // Barrel oak body & brass hoops
      for (let y = by - rh; y <= by; y++) {
        const t = ((y - (by - rh * 0.5)) / (rh * 0.5));
        const hw = Math.round(rw - t * t * 1.8);
        for (let x = bx - hw; x <= bx + hw; x++) {
          const stave = ((x - bx) % 3 === 0);
          let col = stave ? '#6e3f1c' : '#b57b45';
          if (x < bx - hw + 3 && !stave) col = '#d9a468';
          else if (x > bx + hw - 3 && !stave) col = '#855027';
          pb.set(x, y, col);
        }
      }
      pb.ellipse(bx, by - rh, rw - 1, 2.2, '#472814'); // dark interior opening
      pb.rect(bx - rw + 1, by - rh + 4, rw * 2 - 1, 2, '#e6b83e');
      pb.rect(bx - rw + 1, by - 4, rw * 2 - 1, 2, '#d9a42e');
    }

    // 3 showroom quill display barrels (white/gold, peacock-teal/magenta, crimson/violet!)
    drawQuillBarrel(13, 35, 8, 17, ['#ffffff', '#ffe875', '#d9f5ff', '#ffffff', '#ffd480']);
    drawQuillBarrel(27, 36, 9, 19, ['#ff66a3', '#59e0d4', '#ffd447', '#b875ff', '#ff708a']);
    drawQuillBarrel(41, 35, 8, 17, ['#59baff', '#ff707d', '#82e068', '#ffd859', '#c98cff']);

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 48, colH: 18, label: 'Showroom Colorful Quill Barrels'
    };
  }

  // 11.6 qs_ink_counter (68x40, col 64x20)
  function buildQsInkCounter() {
    const w = 68, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 34, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 31, 4.2, 0.25);
    const pb = new PixelBuf(w, h);

    // Polished mahogany Quills & Sofas shop counter (y: 17..36)
    fillWood(pb, 4, 17, 60, 19, MAHOGANY, false);
    for (const px of [8, 27, 46]) {
      bevelRect(pb, px, 20, 15, 13, '#a8573e', '#752f20', '#47180f');
    }
    bevelRect(pb, 3, 13, 62, 5, '#d48263', '#9e4b34', '#5e2316');
    // Countertop props:
    // Left: Glass inkwells (black, blue, magenta) + quill pot!
    pb.rect(8, 11, 4, 4, '#242940'); pb.set(9, 10, '#626c94');
    pb.rect(14, 11, 4, 4, '#2e5eb8'); pb.set(15, 10, '#85b8ff');
    pb.rect(20, 11, 4, 4, '#b82e78'); pb.set(21, 10, '#ff85c2');
    // Center: Rolled ivory parchment sheets + leather sample swatch book!
    pb.rect(28, 11, 12, 4, '#fff7e0'); pb.rect(32, 11, 2, 4, '#d93848');
    pb.rect(30, 9, 9, 2, '#f5e6c4');
    // Right: Iconic red "OUT OF QUILLS!" / "OUT!" easel sign on Davenport's counter!
    bevelRect(pb, 44, 6, 17, 9, '#ffd859', '#e63244', '#8f1422');
    pb.rect(46, 8, 13, 5, '#ffffff');
    // Crisp tiny red pixel "OUT!" letters
    pb.rect(47, 9, 2, 3, '#d92638'); // O
    pb.rect(50, 9, 2, 3, '#d92638'); // U
    pb.rect(53, 9, 3, 1, '#d92638'); pb.rect(54, 9, 1, 3, '#d92638'); // T
    pb.rect(57, 9, 1, 2, '#d92638'); pb.set(57, 12, '#d92638'); // !

    pb.outline('#33140e');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 64, colH: 20, label: 'Quills & Sofas Ink Counter'
    };
  }

  // ===========================================================================
  // SECTION 12: BARNYARD BARGAINS (by_*, 4 SPRITES)
  // ===========================================================================

  // 12.1 by_produce_bin (58x38, col 54x18)
  function buildByProduceBin() {
    const w = 58, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 29, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 26, 4.2, 0.25);
    const pb = new PixelBuf(w, h);

    // Tiered rustic farm-stand wooden produce bin (y: 10..34)
    fillWood(pb, 4, 15, 50, 19, OAK, false);
    // Upper tier compartments (y: 6..18): Apples (left), Carrots (center), Golden Corn (right)
    bevelRect(pb, 5, 11, 48, 8, '#cf965d', '#9c6335', '#633818');
    // Bay 1: Shiny red apples
    for (const [ax, ay] of [[9, 11], [13, 10], [17, 11], [11, 9], [15, 9]]) drawApple(pb, ax, ay);
    // Bay 2: Bright orange garden carrots with green tops!
    for (let cx2 = 23; cx2 <= 34; cx2 += 3) {
      pb.rect(cx2, 10, 2, 5, '#ff7d24'); pb.set(cx2, 10, '#ffb866');
      pb.rect(cx2, 8, 2, 2, '#59b847');
    }
    // Bay 3: Golden sweet corn cobs with green husks!
    for (let cx2 = 40; cx2 <= 49; cx2 += 3) {
      pb.rect(cx2, 9, 2, 5, '#ffe047'); pb.set(cx2 + 1, 10, '#fff5a6');
      pb.rect(cx2 - 1, 12, 3, 2, '#62b34d');
    }
    // Lower front sloped produce crate brimming with orange pumpkins & leafy greens!
    bevelRect(pb, 4, 22, 50, 12, '#d9a468', '#a36b3b', '#633818');
    // Plump mini harvest pumpkins peeking over front slat!
    for (const px of [12, 22, 34, 45]) {
      pb.ellipse(px, 21, 4.2, 3.2, '#e66c1f');
      pb.ellipse(px - 1, 20, 2.4, 2.2, '#ff9c3b');
      pb.set(px, 17, '#4d8a38');
    }
    // Cute hand-painted chalkboard price sign on front slat!
    bevelRect(pb, 22, 26, 14, 6, '#e0ac70', '#2b3038', '#1a1e24');
    pb.rect(24, 28, 10, 2, '#ffe875');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 54, colH: 18, label: 'Tiered Farm Produce Crate Bin'
    };
  }

  // 12.2 by_dry_goods_shelf (52x50, col 48x16)
  function buildByDryGoodsShelf() {
    const w = 52, h = 50;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 26, groundY = 46;
    drawShadow(ctx, cx, groundY + 1, 23, 3.8, 0.25);
    const pb = new PixelBuf(w, h);

    // Tall general country store shelf (y: 5..46)
    fillWood(pb, 4, 7, 44, 39, OAK, false);
    bevelRect(pb, 3, 4, 46, 4, '#e0ac70', '#b57b45', '#6e401d');
    // Shelf 1 (y: 9..19): Brass oil lanterns & golden honey jars!
    pb.rect(7, 9, 38, 10, '#4f2d16');
    for (const lx of [10, 18]) {
      pb.rect(lx, 12, 5, 7, '#e6b83e'); pb.rect(lx + 1, 13, 3, 4, '#fff29e');
      pb.rect(lx + 1, 10, 3, 2, '#9c7118');
    }
    for (let jx = 27; jx <= 39; jx += 6) {
      pb.rect(jx, 13, 5, 6, '#f2b838'); pb.rect(jx + 1, 14, 1, 3, '#fff5a6');
      pb.rect(jx, 12, 5, 1, '#fff0d6');
    }
    bevelRect(pb, 6, 19, 40, 3, '#d9a468', '#a36b3b', '#633818');
    // Shelf 2 (y: 22..32): Rolled calico cloth bolts & spice tins!
    pb.rect(7, 22, 38, 10, '#4f2d16');
    const bolts = [['#e64758', '#ff8c99'], ['#4d82c9', '#8cbaff'], ['#62ba5b', '#a6eb9c'], ['#f2b838', '#fff08a']];
    for (let i = 0; i < 4; i++) {
      const bx = 9 + i * 6;
      pb.rect(bx, 23, 5, 9, bolts[i][0]); pb.rect(bx + 1, 23, 1, 9, bolts[i][1]);
    }
    pb.rect(35, 25, 8, 7, '#d94545'); pb.rect(37, 27, 4, 2, '#fff5d6'); // tea tin
    bevelRect(pb, 6, 32, 40, 3, '#d9a468', '#a36b3b', '#633818');
    // Shelf 3 (y: 35..44): Plump white flour & sugar sacks!
    pb.rect(7, 35, 38, 9, '#4f2d16');
    for (const sx of [13, 25, 37]) {
      pb.ellipse(sx, 41, 5, 4, '#f2e8d5'); pb.ellipse(sx - 1, 40, 3, 2.5, '#ffffff');
      pb.rect(sx - 2, 36, 4, 2, '#c99359');
    }

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 48, colH: 16, label: 'Country Store Dry Goods Shelf'
    };
  }

  // 12.3 by_checkout_counter (68x40, col 64x20)
  function buildByCheckoutCounter() {
    const w = 68, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 34, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 31, 4.2, 0.25);
    const pb = new PixelBuf(w, h);

    // Rustic planked country store checkout counter (y: 17..36)
    fillWood(pb, 4, 17, 60, 19, OAK, true);
    bevelRect(pb, 3, 13, 62, 5, '#e6b87a', '#bd844b', '#734420');
    // Left: Brass apothecary balance scale with apples in pan! (cx=16)
    pb.rect(13, 13, 6, 2, '#b88524');
    pb.rect(15, 6, 2, 7, '#e6b83e');
    pb.rect(9, 7, 14, 1, '#ffd859'); // balance beam
    pb.line(10, 8, 9, 11, '#c99728', 1); pb.rect(7, 11, 5, 2, '#e6b83e'); pb.set(9, 10, '#e62e3d');
    pb.line(22, 8, 23, 11, '#c99728', 1); pb.rect(20, 11, 5, 2, '#e6b83e');
    // Center: Vintage Ornate Brass Cash Register! (x: 31..46, y: 5..15)
    bevelRect(pb, 31, 11, 15, 4, '#fff099', '#d9a42e', '#8f6514'); // cash drawer
    bevelRect(pb, 33, 6, 11, 6, '#ffe478', '#c99324', '#7d5610'); // curved body
    pb.rect(35, 8, 7, 2, '#ffffff'); // number keys!
    pb.rect(36, 4, 5, 2, '#242933'); pb.rect(37, 4, 3, 1, '#ffd859'); // popped-up "2¢" flag!
    // Right: Brown paper grocery sack + glass penny-candy jar!
    bevelRect(pb, 50, 9, 7, 6, '#d9ad73', '#b5844a', '#7a5228');
    pb.set(52, 8, '#59b347'); pb.set(54, 8, '#ff7d24'); // carrot peeking out!
    pb.rect(59, 9, 5, 6, '#d9f5ff'); pb.set(60, 12, '#ff5978'); pb.set(62, 13, '#ffe047'); pb.set(61, 11, '#6be088');
    pb.rect(59, 8, 5, 1, '#e6b83e');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 64, colH: 20, label: 'Barnyard Bargains Checkout Counter'
    };
  }

  // 12.4 by_pickle_barrels (38x30, col 34x16)
  function buildByPickleBarrels() {
    const w = 38, h = 30;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 19, groundY = 26;
    drawShadow(ctx, cx, groundY + 1, 16, 3.8, 0.24);
    const pb = new PixelBuf(w, h);

    function drawMiniBarrel(bx, by, openTop) {
      for (let y = by - 17; y <= by; y++) {
        const t = (y - (by - 8.5)) / 8.5;
        const hw = Math.round(7.8 - t * t * 1.5);
        for (let x = bx - hw; x <= bx + hw; x++) {
          const stave = ((x - bx) % 3 === 0);
          let col = stave ? '#6e3f1c' : '#b57b45';
          if (x < bx - hw + 3 && !stave) col = '#d9a468';
          else if (x > bx + hw - 3 && !stave) col = '#824d24';
          pb.set(x, y, col);
        }
      }
      pb.rect(bx - 7, by - 13, 15, 2, '#4a515e');
      pb.rect(bx - 7, by - 5, 15, 2, '#4a515e');
      if (openTop) {
        pb.ellipse(bx, by - 17, 6.2, 2.4, '#365e2e'); // brine!
        pb.ellipse(bx - 2, by - 17, 2.2, 1.2, '#62ba4a'); // crisp pickles!
        pb.ellipse(bx + 2, by - 16.5, 2.2, 1.2, '#78cf5c');
      } else {
        pb.ellipse(bx, by - 17, 6.4, 2.4, '#d9a468');
        pb.rect(bx - 3, by - 18, 6, 2, '#fff5db'); // cracker lid & scoop
      }
    }

    drawMiniBarrel(11, 25, true);
    drawMiniBarrel(27, 26, false);

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 34, colH: 16, label: 'Pickle & Cracker Wooden Barrels'
    };
  }

  // ===========================================================================
  // SECTION 13: BOWLING ALLEY (bowl_*, 6 SPRITES)
  // ===========================================================================

  // 13.1 bowl_ball_return (28x40, col 24x20)
  function buildBowlBallReturn() {
    const w = 28, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 14, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 11, 3.8, 0.25);
    const pb = new PixelBuf(w, h);

    // Retro 1950s turquoise & chrome curved bowling ball return hood (top) + twin steel rails!
    // Steel track rack (y: 16..35)
    bevelRect(pb, 6, 17, 16, 18, '#596373', '#38404d', '#21252e');
    pb.rect(8, 18, 2, 17, '#c7d8e6'); // left chrome rail
    pb.rect(18, 18, 2, 17, '#c7d8e6'); // right chrome rail
    pb.rect(7, 33, 14, 3, '#47c9c2'); // front turquoise bumper
    // Retro atomic-age turquoise & chrome domed ball-return dispenser hood (y: 4..18)
    pb.ellipse(cx, 11, 9.5, 7.2, '#2a9c96');
    pb.ellipse(cx - 0.5, 10, 8.2, 5.8, '#52dbd4');
    pb.rect(8, 6, 12, 2, '#ffffff'); // chrome racing stripe!
    pb.ellipse(cx, 15, 6.5, 3.5, '#1f242e'); // dark ball-exit chute opening
    // 3 glossy colorful bowling balls lined up neatly on chrome rack!
    const balls = [
      [14, 17, '#e63956', '#ff94a6'], // ruby swirl
      [14, 24, '#7e42db', '#cfa6ff'], // cosmic purple
      [14, 31, '#f2b82e', '#fff099']  // golden strike ball
    ];
    for (const [bx, by, bCol, bHi] of balls) {
      pb.ellipse(bx, by, 4.2, 3.8, bCol);
      pb.set(bx - 2, by - 1, bHi); pb.set(bx - 1, by - 2, '#ffffff');
      pb.set(bx + 1, by, '#211c29'); pb.set(bx + 2, by + 1, '#211c29'); // finger holes!
    }

    pb.outline('#1c2e38');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 24, colH: 20, label: 'Retro Bowling Ball Return Rack'
    };
  }

  // 13.2 bowl_pin_rack (56x40, col 52x16, glowPoint)
  function buildBowlPinRack() {
    const w = 56, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 28, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 25, 3.8, 0.25);
    const pb = new PixelBuf(w, h);

    // Retro neon-lit pinsetter hood & dark pin-pit backdrop! (y: 4..35)
    bevelRect(pb, 4, 4, 48, 12, '#ff5994', '#cc2968', '#7d143d'); // atomic pink masking hood
    pb.rect(6, 6, 44, 2, '#75f7ff'); // glowing cyan neon accent bar!
    pb.rect(14, 10, 28, 3, '#fff08a'); // glowing marquee bar ("STRIKE!")
    // Dark recessed pinsetter pit wall behind pins
    pb.rect(6, 16, 44, 18, '#212636');
    pb.rect(6, 30, 44, 5, '#d9a468'); // maple lane pin deck floor
    pb.rect(6, 34, 44, 1, '#9c6634');
    // Crisp 10-pin pyramid formation (4 back, 3 mid, 2 front, 1 headpin — white with red neck stripes!)
    function drawPin(px, py) {
      pb.rect(px - 1, py - 8, 3, 2, '#ffffff'); // pin head
      pb.rect(px, py - 6, 1, 2, '#e63244');     // iconic red neck band!
      pb.rect(px - 1, py - 4, 3, 5, '#f2f7fc'); // plump pin belly
      pb.rect(px + 1, py - 4, 1, 5, '#bfd1e0'); // shading
    }
    // Back row (4 pins)
    for (const px of [13, 23, 33, 43]) drawPin(px, 28);
    // Row 3 (3 pins)
    for (const px of [18, 28, 38]) drawPin(px, 30);
    // Row 2 (2 pins)
    for (const px of [23, 33]) drawPin(px, 32);
    // Headpin (1 pin)
    drawPin(28, 34);

    pb.outline('#29182e');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 52, colH: 16,
      glowPoints: [{ x: cx, y: 10, r: 54, color: '130, 240, 255', strength: 0.85, flicker: false }],
      label: 'Neon Pinsetter & Ten-Pin Rack'
    };
  }

  // 13.3 bowl_shoe_counter (74x40, col 70x20, glowPoint)
  function buildBowlShoeCounter() {
    const w = 74, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 37, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 34, 4.2, 0.25);
    const pb = new PixelBuf(w, h);

    // Retro 50s turquoise & chrome boomerang bowling shoe-rental & snack counter (y: 16..36)
    bevelRect(pb, 4, 17, 66, 19, '#52dbd4', '#2a9e98', '#196662');
    // Iconic horizontal chrome diner speed-stripes + atomic starburst emblem!
    pb.rect(4, 21, 66, 2, '#e8f5ff');
    pb.rect(4, 33, 66, 3, '#ff4d80');
    drawSparkle(pb, cx, 27, '#ffe875', true);
    drawSparkle(pb, 16, 27, '#ffffff', false);
    drawSparkle(pb, 58, 27, '#ffffff', false);
    // Retro cream boomerang-formica countertop (y: 12..17)
    bevelRect(pb, 3, 12, 68, 5, '#ffffff', '#f5ebd8', '#c7b89c');
    // Countertop props:
    // Left: Pair of classic red-and-white rental bowling shoes!
    bevelRect(pb, 8, 10, 6, 4, '#ff5970', '#db2b44', '#8f1526'); pb.rect(8, 13, 6, 1, '#ffffff');
    bevelRect(pb, 16, 10, 6, 4, '#ff5970', '#db2b44', '#8f1526'); pb.rect(16, 13, 6, 1, '#ffffff');
    // Center: Glowing retro neon "SHOES" sign + scorecards!
    bevelRect(pb, 29, 6, 16, 8, '#383e54', '#232838', '#141721');
    pb.rect(31, 8, 12, 4, '#ff5994'); pb.rect(32, 9, 10, 2, '#fff5cc');
    // Right: Retro soda fountain dispenser + glowing popcorn warmer!
    bevelRect(pb, 50, 7, 8, 7, '#ff6680', '#d92e4c', '#8f172c'); pb.rect(52, 9, 4, 3, '#ffffff');
    bevelRect(pb, 60, 6, 9, 8, '#ffe073', '#d9a42e', '#8f6514');
    pb.rect(61, 7, 7, 6, '#fff8c7'); pb.set(63, 11, '#ffd447'); pb.set(66, 10, '#ffd447'); // popcorn!

    pb.outline('#1c2e38');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 70, colH: 20,
      glowPoints: [{ x: 37, y: 10, r: 48, color: '255, 135, 195', strength: 0.85, flicker: false }],
      label: 'Retro Bowling Shoe & Snack Counter'
    };
  }

  // 13.4 bowl_jukebox (34x48, col 30x16, glowPoint, animated neon rainbow glow!)
  function buildBowlJukebox() {
    const w = 34, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 17, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 14, 3.6, 0.25);
    const pb = new PixelBuf(w, h);

    // Iconic Wurlitzer arched retro neon jukebox silhouette! (x: 5..28, y: 4..44)
    for (let y = 5; y <= 43; y++) {
      for (let x = 5; x <= 28; x++) {
        if (y < 16) {
          if (Math.hypot((x - cx) / 12, (y - 16) / 11) > 1.0) continue;
        }
        const isTube = (x <= 8 || x >= 25 || (y < 16 && Math.hypot((x - cx) / 12, (y - 16) / 11) > 0.72));
        if (isTube) {
          // Outer neon bubble-tube arch (static warm amber base; animated neon patch layers right on top!)
          pb.set(x, y, y < 22 ? '#ff8547' : '#ff4d8c');
        } else {
          // Polished walnut & chrome jukebox front body
          pb.set(x, y, y > 26 ? '#873d2b' : '#2c3347');
        }
      }
    }
    // Inner glowing vinyl record selector window (y: 12..24)
    pb.rect(10, 12, 14, 11, '#fff5cf');
    pb.ellipse(cx, 17, 4.5, 4.5, '#24242b'); // spinning vinyl record!
    pb.ellipse(cx, 17, 1.8, 1.8, '#ff4d6d'); // red record label
    // Chrome song-selection button strip
    bevelRect(pb, 9, 24, 16, 4, '#ffffff', '#b8cad6', '#6b7d8f');
    for (let bx = 11; bx <= 23; bx += 3) pb.set(bx, 25, '#e63946');
    // Gleaming chrome fan speaker grille at bottom! (y: 29..41)
    bevelRect(pb, 10, 29, 14, 12, '#ffe880', '#e6b83e', '#9c7118');
    for (let gy = 31; gy <= 39; gy += 2) pb.rect(11, gy, 12, 1, '#522014');
    // Chrome base plinth
    bevelRect(pb, 4, 41, 26, 3, '#e8f5ff', '#9cb0bf', '#596b7a');

    pb.outline('#2e1526');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Animated cycling rainbow neon arch tubes! (6 smooth frames)
    const neonCols = ['#ff5994', '#ffae38', '#ffe84d', '#5ce68a', '#59d6ff', '#c775ff'];
    const frames = [];
    for (let f = 0; f < 6; f++) {
      const npb = new PixelBuf(w, h);
      for (let y = 6; y <= 40; y++) {
        for (let x = 6; x <= 27; x++) {
          if (y < 16) {
            const d = Math.hypot((x - cx) / 11.5, (y - 16) / 10.5);
            if (d > 0.96 || d < 0.74) continue;
          } else {
            if (x > 8 && x < 25) continue;
          }
          const band = (Math.floor((y + x * 0.3) / 7) + f) % neonCols.length;
          npb.set(x, y, neonCols[band]);
          if ((y + f * 2) % 6 === 0 && (x === 7 || x === 26)) npb.set(x, y, '#ffffff');
        }
      }
      frames.push(npb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 30, colH: 16,
      animPatches: [{ x: 0, y: 0, frames, fps: 4, desync: true }],
      glowPoints: [{ x: cx, y: 18, r: 58, color: '255, 165, 220', strength: 1.0, flicker: true }],
      label: 'Wurlitzer Retro Neon Jukebox'
    };
  }

  // 13.5 bowl_diner_table (40x32, col 36x16)
  function buildBowlDinerTable() {
    const w = 40, h = 32;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 20, groundY = 28;
    drawShadow(ctx, cx, groundY + 1, 16, 3.8, 0.24);
    const pb = new PixelBuf(w, h);

    // Chrome diner pedestal base
    pb.ellipse(cx, 27, 8, 2.5, '#7a8a9c');
    pb.ellipse(cx, 26, 6.5, 2, '#dce8f2');
    pb.rect(cx - 2, 18, 4, 9, '#a8b8c7'); pb.rect(cx - 1, 18, 1, 9, '#ffffff');
    // Pastel-mint formica oval table with chrome rim! (y: 11..19)
    pb.ellipse(cx, 16, 17, 6.2, '#b8cad6'); // chrome edge rim
    pb.ellipse(cx, 15, 16.5, 5.6, '#8ce8de');
    pb.ellipse(cx - 1, 14.2, 14, 4.2, '#bdf7f0');
    // Retro bowling snacks: 2 tall strawberry/vanilla milkshakes with striped straws + golden hay-fries basket!
    // Left strawberry milkshake
    pb.rect(10, 9, 4, 6, '#ff9ec8'); pb.rect(10, 8, 4, 2, '#ffffff');
    pb.set(12, 7, '#e63946'); pb.line(13, 8, 15, 5, '#ff4d6d', 1);
    // Center red plastic basket brimming with golden fries!
    pb.rect(17, 12, 7, 4, '#e63946');
    for (let fx = 18; fx <= 22; fx++) pb.rect(fx, 10 - (fx % 2), 1, 3, '#ffe047');
    // Right chocolate/vanilla milkshake
    pb.rect(27, 9, 4, 6, '#e6b88a'); pb.rect(27, 8, 4, 2, '#ffffff');
    pb.set(29, 7, '#e63946'); pb.line(28, 8, 26, 5, '#59baff', 1);

    pb.outline('#29454a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 36, colH: 16, label: 'Pastel Bowling Diner Snack Table'
    };
  }

  // 13.6 bowl_score_seat (52x26, col 48x14, 2 seats)
  function buildBowlScoreSeat() {
    const w = 52, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 26, groundY = 22;
    drawShadow(ctx, cx, groundY + 1, 23, 3.4, 0.24);
    const pb = new PixelBuf(w, h);

    // Chrome tubular retro bowler's bench legs
    pb.rect(7, 16, 3, 6, '#9cb0bf'); pb.rect(7, 16, 1, 6, '#ffffff');
    pb.rect(42, 16, 3, 6, '#7d92a3');
    pb.rect(9, 18, 34, 2, '#8fa3b5');
    // Twin contoured retro fiberglass turquoise bucket bench seats! (y: 5..17)
    for (const sx of [5, 27]) {
      bevelRect(pb, sx, 5, 20, 9, '#75ede6', '#38bdb5', '#1f7a75');
      bevelRect(pb, sx - 1, 13, 22, 4, '#94f5ef', '#47ccc4', '#268a84');
      pb.rect(sx + 3, 7, 14, 2, '#fff5db'); // retro racing stripe!
    }

    pb.outline('#1c383d');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 48, colH: 14,
      seats: [
        { dx: -13, dy: -5, lift: 5 },
        { dx: 13,  dy: -5, lift: 5 }
      ],
      label: 'Retro Turquoise Bowler Bench'
    };
  }

  // ===========================================================================
  // SECTION 14: CLOCK TOWER (clk_*, 4 SPRITES)
  // ===========================================================================

  // 14.1 clk_giant_gear (56x54, col 48x20, animated spinning gear frames!)
  function buildClkGiantGear() {
    const w = 56, h = 54;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 28, groundY = 50;
    drawShadow(ctx, cx, groundY + 1, 23, 4.5, 0.25);
    const pb = new PixelBuf(w, h);

    // Carved stone & iron clocktower gear mount plinth! (y: 34..50)
    bevelRect(pb, 6, 42, 44, 8, '#c7bfb5', '#9c948a', '#665f57');
    bevelRect(pb, 10, 35, 36, 8, '#b8b0a6', '#8c847a', '#59524b');
    // Cast-iron vertical axle support A-frames rising behind gears
    bevelRect(pb, 18, 22, 5, 16, '#5c6473', '#383e4a', '#21252e');
    bevelRect(pb, 36, 16, 5, 22, '#5c6473', '#383e4a', '#21252e');
    // Static brass outline backdrop for crisp silhouette (animated spinning wheels draw smoothly over top!)
    drawGearWheel(pb, 21, 24, 14, 12, 0, '#fff099', '#e6b83e', '#9c6e18', 4);
    drawGearWheel(pb, 40, 17, 9, 8, 0.2, '#ffcf80', '#d98a38', '#8c4b14', 3);

    pb.outline('#2e2014');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 8-frame smoothly rotating interlocking brass gearwheel animation patch!
    const frames = [];
    const nF = 8;
    for (let f = 0; f < nF; f++) {
      const gpb = new PixelBuf(52, 40);
      const a1 = (f / nF) * (Math.PI * 2 / 12); // advances exactly 1 tooth per cycle!
      const a2 = -(f / nF) * (Math.PI * 2 / 8) + 0.2;
      drawGearWheel(gpb, 19, 22, 14, 12, a1, '#fff099', '#e6b83e', '#9c6e18', 4);
      drawGearWheel(gpb, 38, 15, 9, 8, a2, '#ffcf80', '#d98a38', '#8c4b14', 3);
      gpb.outline('#2e2014');
      frames.push(gpb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 48, colH: 20,
      animPatches: [{ x: 2, y: 2, frames, fps: 8, desync: false }],
      label: 'Interlocking Clocktower Giant Gears'
    };
  }

  // 14.2 clk_pendulum_case (32x56, col 26x16, animated swinging pendulum!)
  function buildClkPendulumCase() {
    const w = 32, h = 56;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 16, groundY = 52;
    drawShadow(ctx, cx, groundY + 1, 13, 3.6, 0.25);
    const pb = new PixelBuf(w, h);

    // Tall carved mahogany & brass glass-front pendulum regulator column! (y: 4..52)
    bevelRect(pb, 4, 44, 24, 8, '#b56348', '#873d2b', '#4d1d12'); // stepped pedestal base
    fillWood(pb, 6, 9, 20, 36, MAHOGANY, true);
    // Ornate carved pediment crown with brass spire finial
    bevelRect(pb, 4, 6, 24, 4, '#c77052', '#8f3f2b', '#522014');
    pb.ellipse(cx, 5, 5, 2.5, '#e6b83e'); pb.set(cx, 3, '#fff099');
    // Tall dark recessed glass pendulum showcase cavity (x: 9..22, y: 12..42)
    pb.rect(9, 12, 14, 30, '#291c18');
    pb.rect(10, 13, 12, 28, '#382721');
    // Subtle gold bezel frame around glass window + top diagonal glass glint
    pb.rect(8, 11, 16, 1, '#e6b83e'); pb.rect(8, 42, 16, 1, '#b88524');
    pb.rect(8, 11, 1, 32, '#ffd859'); pb.rect(23, 11, 1, 32, '#9c6e18');
    pb.line(10, 16, 14, 13, '#6e5c52', 1);

    pb.outline('#33140e');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 8-frame smoothly swinging golden brass pendulum inside glass window!
    const frames = [];
    const angles = [-0.26, -0.18, 0, 0.18, 0.26, 0.18, 0, -0.18];
    for (let f = 0; f < angles.length; f++) {
      const ppb = new PixelBuf(14, 30);
      const ang = angles[f];
      const bx = Math.round(7 + Math.sin(ang) * 20);
      const by = Math.round(2 + Math.cos(ang) * 20);
      ppb.line(7, 1, bx, by, '#d9ab3f', 1);
      ppb.ellipse(bx, by, 3.0, 3.0, '#c99324');
      ppb.ellipse(bx - 0.5, by - 0.5, 2.2, 2.2, '#ffd859');
      ppb.set(bx - 1, by - 1, '#ffffff');
      frames.push(ppb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 26, colH: 16,
      animPatches: [{ x: 9, y: 12, frames, fps: 8, desync: false }],
      label: 'Grand Regulator Pendulum Case'
    };
  }

  // 14.3 clk_horology_bench (62x38, col 58x18, glowPoint)
  function buildClkHorologyBench() {
    const w = 62, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 31, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 28, 4, 0.25);
    const pb = new PixelBuf(w, h);

    // Fine oak clockmaker's horology workbench with tiny parts-drawers (y: 17..34)
    fillWood(pb, 5, 17, 52, 17, OAK, false);
    // Tiny numbered apothecary-style brass-cog drawers on left & right
    for (let r = 0; r < 3; r++) {
      bevelRect(pb, 7, 19 + r * 4, 14, 3, '#cf965d', '#945d31', '#5e3517');
      pb.set(13, 20 + r * 4, '#ffd859');
      bevelRect(pb, 41, 19 + r * 4, 14, 3, '#cf965d', '#945d31', '#5e3517');
      pb.set(47, 20 + r * 4, '#ffd859');
    }
    pb.rect(22, 19, 18, 14, '#542f14'); // knee hole
    // Thick oak workbench top with raised back rim so tiny screws don't roll off!
    bevelRect(pb, 3, 12, 56, 6, '#e6b87a', '#bd844b', '#734420');
    pb.rect(4, 11, 54, 2, '#a36b3b');
    // Clockmaker's tabletop props:
    // Left: Scattered gleaming brass gears & springs
    pb.ellipse(11, 14, 2.8, 2.2, '#e6b83e'); pb.set(11, 14, '#6e401d');
    pb.ellipse(16, 15, 2.0, 1.8, '#ffd859'); pb.set(16, 15, '#6e401d');
    // Center: Open golden pocket watch on green jeweler's pad + brass magnifier loupe!
    pb.rect(23, 13, 16, 4, '#2f6e52');
    pb.ellipse(29, 14, 2.8, 2.4, '#ffd859'); pb.ellipse(29, 14, 1.6, 1.4, '#fffcf2');
    pb.ellipse(36, 14, 2.0, 1.8, '#85d6ff'); pb.set(35, 13, '#ffffff'); // jeweler's loupe
    // Right: Warm amber-shaded articulated brass watchmaker's lamp!
    drawDeskLamp(pb, 50, 15, '#fff5a6', '#f2b838', '#a66b14');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 58, colH: 18,
      glowPoints: [{ x: 50, y: 8, r: 44, color: '255, 224, 145', strength: 0.92, flicker: false }],
      label: "Clockmaker's Horology Workbench"
    };
  }

  // 14.4 clk_grand_clock (52x56, col 46x18, live clock animPatch + glowPoint!)
  function buildClkGrandClock() {
    const w = 52, h = 56;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 26, groundY = 52;
    drawShadow(ctx, cx, groundY + 1, 22, 4.2, 0.25);
    const pb = new PixelBuf(w, h);

    // Ornate carved oak & gilded-brass grand clockface console! (y: 4..52)
    bevelRect(pb, 5, 45, 42, 7, '#b56348', '#803726', '#4a1b10'); // grand base plinth
    fillWood(pb, 7, 14, 38, 32, MAHOGANY, false);
    // Flanking turned brass colonnettes
    bevelRect(pb, 8, 16, 4, 29, '#fff099', '#e6b83e', '#9c6e18');
    bevelRect(pb, 40, 16, 4, 29, '#fff099', '#e6b83e', '#9c6e18');
    // Arched gothic crown dome housing giant illuminated clock dial!
    pb.ellipse(cx, 19, 17, 15, '#873d2b');
    pb.ellipse(cx, 19, 15.5, 13.5, '#e6b83e');
    // Giant illuminated warm ivory clockface (cx=26, cy=20, r=12)
    drawSimpleClockFace(pb, cx, 20, 11.8);
    // Tiny Roman-numeral radial tick marks around clock face
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pb.set(Math.round(cx + Math.cos(a) * 9.6), Math.round(20 + Math.sin(a) * 9.6), '#4a2c14');
    }
    // Lower brass gear control levers & pressure gauges on console front (y: 35..44)
    bevelRect(pb, 14, 35, 24, 9, '#6e2c1d', '#4d1d12', '#33120b');
    pb.ellipse(19, 39, 2.5, 2.5, '#ffd859'); pb.set(19, 39, '#fffcf2');
    pb.ellipse(33, 39, 2.5, 2.5, '#ffd859'); pb.set(33, 39, '#fffcf2');
    pb.rect(25, 36, 2, 7, '#e6b83e'); pb.ellipse(26, 36, 2, 1.5, '#d93848'); // chime lever!

    pb.outline('#33140e');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const clockPatch = buildClockPatch({
      cx, cy: 20, hourLen: 6.2, minLen: 8.8, secLen: 9.2,
      handCol: '#241812', secCol: '#d92b3a', bossCol: '#e6b83e', bossHi: '#ffffff'
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 46, colH: 18,
      animPatches: [clockPatch],
      glowPoints: [{ x: cx, y: 20, r: 62, color: '255, 232, 165', strength: 0.95, flicker: false }],
      label: 'Illuminated Grand Clockface Console'
    };
  }

  // ===========================================================================
  // SECTION 15: ZECORA'S HUT (zec_*, 6 SPRITES)
  // ===========================================================================

  // 15.1 zec_cauldron (48x44, col 42x22, glowPoint, bubbling emerald & ember flame!)
  function buildZecCauldron() {
    const w = 48, h = 44;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 24, groundY = 40;
    drawShadow(ctx, cx, groundY + 1, 20, 4.8, 0.26);
    const pb = new PixelBuf(w, h);

    // Ring of hearth firestones & glowing firewood logs underneath cauldron! (y: 32..40)
    for (const [sx, sy] of [[10, 37], [16, 39], [24, 40], [32, 39], [38, 37]]) {
      pb.ellipse(sx, sy, 3.6, 2.2, '#6b635e');
      pb.set(sx - 1, sy - 1, '#9c928c');
    }
    pb.rect(14, 34, 20, 4, '#592e18');
    pb.rect(16, 35, 16, 3, '#ff6a24'); // hot glowing embers
    // Huge heavy cast-iron Everfree alchemy cauldron! (y: 11..35)
    pb.ellipse(cx, 25, 17, 11, '#262b36');
    pb.ellipse(cx - 2, 23, 13, 8.5, '#3b4352');
    pb.ellipse(cx - 5, 21, 5, 4, '#5b667a'); // specular cast-iron curve!
    // Iron side carrying ring handles
    pb.ellipse(7, 22, 2.4, 3.0, '#4f596b'); pb.set(7, 22, '#21252e');
    pb.ellipse(41, 22, 2.4, 3.0, '#38404d'); pb.set(41, 22, '#21252e');
    // Thick flared cast-iron cauldron rim + luminous emerald potion brew! (y: 11..20)
    pb.ellipse(cx, 16, 16.5, 5.6, '#4f596b');
    pb.ellipse(cx, 16.5, 14.5, 4.4, '#1eb86d'); // deep alchemy emerald
    pb.ellipse(cx, 16, 12.2, 3.4, '#4dff9c');   // radiant glowing green brew!
    pb.ellipse(cx - 2, 15.5, 7, 2.0, '#b5ffd4');
    // Carved wooden stirring ladle poking diagonally out of potion!
    pb.line(27, 15, 36, 5, '#8c562c', 2);
    pb.line(27, 14, 35, 5, '#c78c52', 1);

    pb.outline('#1a1b24');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Animated hearth fire tongues under cauldron + bubbling emerald magic wisps rising above!
    const emberFlame = buildFlamePatch({
      cx, baseY: 38, rx: 5.5, ry: 3.4, frames: 6, fps: 9,
      outerCol: '#ff5c24', midCol: '#ffd047', coreCol: '#ffffff', desync: true
    });
    const bubbleFrames = [];
    for (let f = 0; f < 8; f++) {
      const bpb = new PixelBuf(28, 18);
      // 3 staggered rising bright emerald potion bubbles!
      const b1y = 14 - ((f * 2) % 12);
      const b2y = 14 - (((f + 3) * 2) % 12);
      const b3y = 15 - (((f + 6) * 2) % 11);
      bpb.ellipse(8 + (f % 2), b1y, 1.8, 1.8, '#4dff9c'); bpb.set(7 + (f % 2), b1y - 1, '#ffffff');
      bpb.ellipse(16 - (f % 2), b2y, 2.0, 2.0, '#75ffb8'); bpb.set(15 - (f % 2), b2y - 1, '#ffffff');
      bpb.ellipse(21, b3y, 1.4, 1.4, '#a6ffd0');
      bubbleFrames.push(bpb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 42, colH: 22,
      animPatches: [emberFlame, { x: 10, y: 2, frames: bubbleFrames, fps: 6, desync: true }],
      glowPoints: [
        { x: cx, y: 15, r: 64, color: '85, 255, 165', strength: 1.05, flicker: true },
        { x: cx, y: 36, r: 44, color: '255, 140, 65', strength: 0.85, flicker: true }
      ],
      label: "Zecora's Bubbling Emerald Cauldron"
    };
  }

  // 15.2 zec_potion_shelf (52x52, col 48x16, glowPoint)
  function buildZecPotionShelf() {
    const w = 52, h = 52;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 26, groundY = 48;
    drawShadow(ctx, cx, groundY + 1, 23, 3.8, 0.25);
    const pb = new PixelBuf(w, h);

    // Gnarled Everfree dark-wood organic branching alchemy shelf! (y: 5..48)
    fillWood(pb, 6, 8, 40, 40, DARKWOOD, false);
    // Organic twisted root side-pilasters & arched branch crown!
    pb.bezierBranch(6, 48, 3, 28, 7, 7, 2.5, 2.2, (x, y, t, side) => side > 0 ? '#8c6143' : '#3d2415');
    pb.bezierBranch(46, 48, 49, 28, 45, 7, 2.5, 2.2, (x, y, t, side) => side > 0 ? '#785035' : '#2e1a0f');
    pb.bezierBranch(5, 8, 26, 2, 47, 8, 2.4, 2.4, (x, y, t, side) => side > 0 ? '#9c6e4b' : '#4a2b18');
    // Shelf 1 (y: 10..20): Luminous magenta, cyan & emerald glowing flasks!
    pb.rect(9, 10, 34, 10, '#24140d');
    drawBottle(pb, 11, 12, 8, '#ff4da6', '#ffc2e0', '#d9a468');
    drawBottle(pb, 17, 13, 7, '#4de6ff', '#d4faff', '#d9a468');
    drawBottle(pb, 24, 11, 9, '#4dff9c', '#d4ffe6', '#d9a468');
    drawBottle(pb, 31, 13, 7, '#c775ff', '#f0d4ff', '#d9a468');
    drawBottle(pb, 37, 12, 8, '#ffd447', '#fff7ba', '#d9a468');
    bevelRect(pb, 7, 20, 38, 3, '#8c6143', '#634029', '#3d2415');
    // Shelf 2 (y: 23..33): Hanging dried Everfree herbs, blue poison-joke petals & amber jars!
    pb.rect(9, 23, 34, 10, '#24140d');
    for (const [hx, col] of [[12, '#62b34d'], [18, '#59a6ff'], [24, '#e68c38']]) {
      pb.rect(hx, 23, 3, 7, col); pb.set(hx + 1, 24, '#fff5cc');
    }
    pb.ellipse(34, 29, 3.6, 3.2, '#4de6ff'); pb.set(33, 28, '#ffffff'); // round magic orb flask
    pb.ellipse(40, 29, 3.0, 3.0, '#ff5994'); pb.set(39, 28, '#ffffff');
    bevelRect(pb, 7, 33, 38, 3, '#8c6143', '#634029', '#3d2415');
    // Shelf 3 (y: 36..46): Ancient herbal tomes & tribal ceramic spice jugs!
    pb.rect(9, 36, 34, 10, '#24140d');
    drawBookRow(pb, 10, 45, 18, 9, 43, false);
    pb.ellipse(34, 42, 3.5, 4.0, '#c96838'); pb.rect(31, 41, 6, 1, '#ffe073');
    pb.ellipse(40, 43, 3.0, 3.0, '#e6a847'); pb.rect(38, 42, 4, 1, '#3d2415');

    pb.outline('#24130c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 48, colH: 16,
      glowPoints: [{ x: cx, y: 16, r: 54, color: '145, 255, 215', strength: 0.85, flicker: true }],
      label: "Zecora's Glowing Potion & Herb Shelf"
    };
  }

  // 15.3 zec_mask_totem (26x50, col 20x14)
  function buildZecMaskTotem() {
    const w = 26, h = 50;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 13, groundY = 46;
    drawShadow(ctx, cx, groundY + 1, 9, 3, 0.25);
    const pb = new PixelBuf(w, h);

    // Carved wooden totem stand & zebra-striped pedestal post!
    bevelRect(pb, 6, 42, 14, 4, '#8c6143', '#5c3a24', '#331d10');
    pb.rect(11, 28, 4, 15, '#593620'); pb.rect(11, 28, 1, 15, '#8c6143');
    // Colorful tribal feather headdress fanning out behind carved mask! (y: 3..16)
    pb.line(cx, 12, 4, 5, '#e63e4d', 2); pb.line(cx, 12, 8, 3, '#ffd447', 2);
    pb.line(cx, 12, 13, 2, '#4de6c4', 2);
    pb.line(cx, 12, 18, 3, '#ffd447', 2); pb.line(cx, 12, 22, 5, '#e63e4d', 2);
    // Bold sculpted oval zebra-striped tribal wooden mask! (cx=13, cy=21, rx=7.5, ry=11)
    for (let y = 10; y <= 32; y++) {
      for (let x = 5; x <= 21; x++) {
        const dx = (x - cx) / 7.5, dy = (y - 21) / 11;
        if (dx * dx + dy * dy > 1.0) continue;
        // Carved ochre/ebony/ivory zebra chevron stripes!
        const stripe = ((Math.abs(x - cx) + y) % 5 < 2);
        let col = stripe ? '#f5ebd8' : '#38251a';
        if (Math.abs(dx) < 0.22) col = '#d98c38'; // carved golden nose bridge!
        pb.set(x, y, col);
      }
    }
    // Glowing amber almond eyes & painted tribal red cheek markings
    pb.rect(8, 18, 3, 2, '#ffd859'); pb.set(9, 18, '#ffffff');
    pb.rect(15, 18, 3, 2, '#ffd859'); pb.set(16, 18, '#ffffff');
    pb.rect(7, 23, 3, 1, '#d93848'); pb.rect(16, 23, 3, 1, '#d93848');
    pb.rect(10, 27, 6, 2, '#24140d'); pb.rect(11, 27, 4, 1, '#f5ebd8'); // carved teeth motif
    // Golden tribal neck rings below mask
    pb.rect(10, 33, 6, 2, '#e6b83e'); pb.rect(10, 36, 6, 2, '#ffd859');

    pb.outline('#24130c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 20, colH: 14, label: 'Carved Tribal Mask Totem'
    };
  }

  // 15.4 zec_tribal_rug (92x56, col 0x0, decal)
  function buildZecTribalRug() {
    const w = 92, h = 56;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 46, cy = 28;
    const pb = new PixelBuf(w, h);

    // Circular/oval woven ochre, deep indigo & crimson tribal ritual rug!
    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const dx = (x - cx) / 42;
        const dy = (y - cy) / 24;
        const d = Math.hypot(dx, dy);
        if (d > 1.0) continue;
        const ang = Math.atan2(dy, dx);
        const zig = Math.sin(ang * 16) * 0.045;
        const dr = d + zig;
        let col;
        if (d > 0.92) col = '#c94038';       // rich crimson outer border
        else if (dr > 0.80) col = '#2a3663'; // deep indigo geometric zigzag band!
        else if (dr > 0.72) col = '#f2c14e'; // golden ochre piping
        else if (d > 0.42) {
          // Warm saffron-ochre woven field with ivory tribal chevron dashes
          const pat = ((Math.round(ang * 10) + Math.floor(d * 14)) % 3 === 0);
          col = pat ? '#eb9e38' : '#d97e26';
          if (Math.abs(d - 0.58) < 0.035 && (Math.round(ang * 12) % 2 === 0)) col = '#fff2d6';
        } else if (d > 0.34) {
          col = '#2a3663';
        } else {
          // Inner crimson & gold sun-spiral medallion!
          const ray = (Math.cos(ang * 8) > 0.25);
          col = d < 0.14 ? '#ffd859' : (ray ? '#e64d3d' : '#f2c14e');
        }
        pb.set(x, y, col);
      }
    }
    // Woven cream fringe tassels around perimeter
    for (let a = 0; a < Math.PI * 2; a += 0.24) {
      const fx = Math.round(cx + Math.cos(a) * 43.2);
      const fy = Math.round(cy + Math.sin(a) * 24.8);
      pb.set(fx, fy, '#f2d9b1');
    }

    pb.outline('#381d14');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: cy,
      colW: 0, colH: 0, decal: true, label: 'Woven Tribal Ritual Rug'
    };
  }

  // 15.5 zec_herb_cushion (24x18, col 20x12, 1 seat)
  function buildZecHerbCushion() {
    const w = 24, h = 18;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 12, groundY = 15;
    drawShadow(ctx, cx, groundY + 1, 9.5, 3, 0.23);
    const pb = new PixelBuf(w, h);

    // Plump woven saffron-and-indigo herbal floor meditation cushion with corner tassels!
    pb.ellipse(cx, 11, 9.2, 5.2, '#242e59'); // indigo lower gusset
    pb.ellipse(cx, 9.5, 9.0, 4.8, '#e69b32'); // warm saffron woven top
    pb.ellipse(cx - 1, 8.5, 6.8, 3.2, '#ffbe4d');
    // Geometric indigo & crimson diamond embroidery in center
    pb.fillPoly([[cx, 6], [cx + 5, 9], [cx, 12], [cx - 5, 9]], '#2e3d75');
    pb.fillPoly([[cx, 7], [cx + 3, 9], [cx, 11], [cx - 3, 9]], '#d93e48');
    pb.set(cx, 9, '#fff099');
    // 4 cute crimson corner tassels
    pb.set(3, 12, '#e63e4d'); pb.set(20, 12, '#e63e4d');
    pb.set(5, 6, '#e63e4d'); pb.set(18, 6, '#e63e4d');

    pb.outline('#2e1c14');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 20, colH: 12,
      seats: [{ dx: 0, dy: -5, lift: 4 }],
      label: 'Woven Saffron-Indigo Floor Cushion'
    };
  }

  // 15.6 zec_mortar_table (44x32, col 38x16)
  function buildZecMortarTable() {
    const w = 44, h = 32;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 28;
    drawShadow(ctx, cx, groundY + 1, 18, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Gnarled carved Everfree rootwood table legs! (y: 16..28)
    pb.bezierBranch(12, 16, 8, 22, 6, 28, 2.2, 1.4, (x, y, t, side) => side > 0 ? '#8c6143' : '#3d2415');
    pb.bezierBranch(32, 16, 36, 22, 38, 28, 2.2, 1.4, (x, y, t, side) => side > 0 ? '#7a5236' : '#2e1a0f');
    pb.rect(12, 22, 20, 3, '#4f2f1c');
    // Thick irregular carved dark-wood slab tabletop (y: 11..18)
    pb.ellipse(cx, 15, 18.5, 5.5, '#472917');
    pb.ellipse(cx, 14, 18.0, 5.0, '#784e32');
    pb.ellipse(cx - 1, 13.5, 15.5, 3.8, '#916242');
    // Heavy stone mortar & pestle grinding luminous emerald/cyan herbs! (cx=17, cy=11)
    pb.ellipse(17, 13, 5.2, 3.6, '#6e737d');
    pb.ellipse(16, 12, 4.2, 2.8, '#9da4b0');
    pb.ellipse(17, 10, 4.6, 1.8, '#4dff9c'); // glowing crushed magic herbs!
    pb.line(18, 10, 23, 4, '#c7ced9', 2); // stone pestle sticking out!
    // Bundled glowing Everfree herbs & tiny potion vial on right
    pb.ellipse(30, 13, 4.5, 2.2, '#4da659');
    pb.set(28, 12, '#75f0ff'); pb.set(31, 12, '#ff85d4'); pb.set(33, 13, '#75ffb8');
    drawBottle(pb, 35, 8, 6, '#b875ff', '#f0d4ff', '#d9a468');

    pb.outline('#24130c');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 38, colH: 16, label: 'Rootwood Mortar & Herb Table'
    };
  }

  // ===========================================================================
  // SECTION 16: VILLAGER COTTAGE HOBBY & VARIETY FURNITURE (cot_*, 23 SPRITES)
  // ===========================================================================

  // 16.1 cot_harp (28x44, col 22x14) — Lyra Heartstrings' Gleaming Golden Concert Lyre-Harp!
  function buildCotHarp() {
    const w = 28, h = 44;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 14, groundY = 40;
    drawShadow(ctx, cx, groundY + 1, 10, 3.2, 0.24);
    const pb = new PixelBuf(w, h);

    // Carved gilded pedestal foot with brass pedals
    bevelRect(pb, 6, 36, 16, 4, '#fff099', '#e6b83e', '#9c6e18');
    pb.rect(9, 39, 3, 2, '#b88524'); pb.rect(16, 39, 3, 2, '#b88524');
    // Slender fluted golden front pillar (left) + sweeping S-curve crown & angled soundboard (right)!
    bevelRect(pb, 6, 7, 4, 30, '#fff5b8', '#e6b83e', '#9c6e18');
    pb.ellipse(8, 6, 3.0, 2.5, '#ffd859'); pb.set(7, 5, '#ffffff'); // carved golden crown cap
    // Sweeping swan-neck harmonic arch across top!
    pb.bezierBranch(8, 6, 15, 2, 23, 12, 2.0, 1.8, (x, y, t, side) => side > 0 ? '#fff5b8' : '#c99324');
    // Angled honey-gold resonator soundboard sloping down to pedestal
    pb.bezierBranch(23, 12, 19, 25, 16, 36, 2.5, 3.2, (x, y, t, side) => side > 0 ? '#ffe073' : '#b8821d');
    // Shimmering vertical concert harp strings! (mint/silver/gold accent strings!)
    for (let sx = 11; sx <= 20; sx += 2) {
      const topY = sx < 15 ? 7 : (sx < 18 ? 9 : 12);
      const botY = Math.min(35, 36 - (sx - 11) * 1.4);
      const sCol = sx === 15 ? '#e64758' : (sx === 19 ? '#4d82c9' : '#fffcf0');
      pb.rect(sx, topY, 1, Math.max(4, Math.round(botY - topY)), sCol);
    }

    pb.outline('#4a3210');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 22, colH: 14, label: "Lyra's Golden Concert Lyre-Harp"
    };
  }

  // 16.2 cot_dj_booth (58x38, col 54x18, glowPoint) — Vinyl Scratch's Neon-Blue Twin-Turntable DJ Console!
  function buildCotDjBooth() {
    const w = 58, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 29, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 26, 4.2, 0.25);
    const pb = new PixelBuf(w, h);

    // Sleek matte-charcoal & electric-cyan illuminated DJ booth cabinet (y: 16..34)
    bevelRect(pb, 4, 17, 50, 17, '#4f576b', '#2b303d', '#181b24');
    // Glowing electric-cyan neon trim frame & animated-style EQ spectrum bars across front!
    pb.rect(5, 18, 48, 1, '#4de6ff');
    pb.rect(5, 32, 48, 1, '#4de6ff');
    const eqH = [5, 9, 11, 7, 10, 12, 8, 6, 11, 9, 5];
    for (let i = 0; i < eqH.length; i++) {
      const ex = 8 + i * 4;
      const eh = eqH[i];
      pb.rect(ex, 31 - eh, 3, eh, '#38b5ff');
      pb.rect(ex, 31 - eh, 3, Math.min(3, eh), '#75f7ff');
      if (eh >= 10) pb.rect(ex, 31 - eh, 3, 2, '#ff59b8'); // peak neon magenta!
    }
    // Angled DJ control deck with Twin Vinyl Turntables + Crossfader Mixer! (y: 8..18)
    bevelRect(pb, 3, 9, 52, 8, '#667085', '#3c4354', '#212530');
    // Left & right spinning vinyl turntables with magenta/cyan record labels & tonearms!
    for (const [tx, lbl] of [[14, '#4de6ff'], [44, '#ff59b8']]) {
      pb.ellipse(tx, 13, 6.2, 3.6, '#1a1c24');
      pb.ellipse(tx, 13, 2.2, 1.3, lbl);
      pb.set(tx, 13, '#ffffff');
      pb.line(tx + 5, 10, tx + 2, 13, '#d8e4f2', 1); // tonearm
    }
    // Central mixer sliders + glowing neon headphones resting on deck!
    pb.rect(24, 10, 10, 6, '#232836');
    pb.rect(26, 11, 1, 4, '#75f7ff'); pb.rect(29, 12, 1, 3, '#ff59b8'); pb.rect(32, 11, 1, 4, '#75f7ff');
    pb.rect(26, 15, 6, 1, '#ffffff'); // crossfader
    // Vinyl Scratch's signature purple-tinted shades perched on top-right corner!
    pb.rect(47, 7, 3, 2, '#9e47db'); pb.rect(51, 7, 3, 2, '#9e47db'); pb.set(50, 7, '#212530');

    pb.outline('#161924');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 54, colH: 18,
      glowPoints: [{ x: cx, y: 24, r: 60, color: '85, 220, 255', strength: 0.95, flicker: true }],
      label: "Vinyl Scratch's Neon DJ Console"
    };
  }

  // 16.3 cot_cello_stand (32x46, col 24x14) — Octavia's Mahogany Concert Cello & Music Stand!
  function buildCotCelloStand() {
    const w = 32, h = 46;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 16, groundY = 42;
    drawShadow(ctx, cx, groundY + 1, 12, 3.4, 0.24);
    const pb = new PixelBuf(w, h);

    // Left: Glossy mahogany concert cello upright on endpin + horsehair bow! (cx=11, y: 4..41)
    pb.rect(10, 36, 2, 5, '#9cb0bf'); // steel endpin
    // Sculpted hourglass cello body (upper bout + waist + lower bout)
    pb.ellipse(11, 21, 5.2, 5.0, '#a84724');
    pb.ellipse(11, 30, 6.4, 6.0, '#943a1c');
    pb.ellipse(10, 21, 3.8, 3.6, '#cf6234');
    pb.ellipse(10, 29, 4.8, 4.4, '#bd5328');
    // Ebony fingerboard, tailpiece, maple bridge & f-holes!
    pb.rect(10, 7, 2, 16, '#2b2429'); // neck & fingerboard
    pb.ellipse(11, 5, 1.8, 2.0, '#a84724'); // carved scroll
    pb.rect(9, 26, 4, 1, '#f2d9b1'); // maple bridge
    pb.rect(10, 31, 2, 5, '#2b2429'); // tailpiece
    pb.rect(10, 14, 1, 18, '#fff7e0'); // taut gleaming strings
    pb.set(7, 27, '#47180c'); pb.set(14, 27, '#47180c'); // f-holes
    // Lean cello bow resting diagonally alongside
    pb.line(17, 39, 15, 11, '#8c4221', 1); pb.line(18, 39, 16, 11, '#fff5e0', 1);
    // Right: Slender brass-and-walnut sheet music stand with classical score! (x: 19..29, y: 14..41)
    pb.rect(24, 25, 2, 15, '#3d3430'); pb.rect(20, 39, 10, 2, '#2e2624');
    bevelRect(pb, 19, 15, 11, 10, '#c78c52', '#8c5326', '#542f14');
    pb.rect(20, 16, 4, 8, '#fffaf0'); pb.rect(25, 16, 4, 8, '#f2e6c9');
    pb.rect(21, 18, 2, 1, '#3d3430'); pb.rect(21, 20, 3, 1, '#3d3430');
    pb.rect(26, 18, 2, 1, '#3d3430'); pb.rect(26, 20, 3, 1, '#3d3430');

    pb.outline('#331510');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 24, colH: 14, label: "Octavia's Concert Cello & Music Stand"
    };
  }

  // 16.4 cot_painter_easel (32x46, col 26x16)
  function buildCotPainterEasel() {
    const w = 32, h = 46;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 16, groundY = 42;
    drawShadow(ctx, cx, groundY + 1, 12, 3.4, 0.24);
    const pb = new PixelBuf(w, h);

    // Tall wooden A-frame artist's studio easel tripod
    pb.line(16, 4, 7, 42, '#a86e3c', 2);
    pb.line(16, 4, 25, 42, '#8c562c', 2);
    pb.rect(15, 5, 2, 36, '#734420');
    // Stretched linen canvas painting of sunlit Ponyville rolling hills & rainbow sky! (x: 6..25, y: 8..29)
    bevelRect(pb, 6, 8, 20, 21, '#ffffff', '#f2e6d0', '#b8a88c');
    // Painted Ponyville landscape inside canvas!
    pb.rect(8, 10, 16, 8, '#85d6ff'); // sky
    pb.ellipse(11, 12, 2.0, 2.0, '#ffe859'); // sun
    pb.rect(16, 11, 6, 2, '#ffffff'); // puffy cloud
    pb.rect(8, 18, 16, 9, '#75cf54'); // emerald meadow
    pb.ellipse(21, 18, 5, 3, '#58b349'); // rolling hill
    pb.rect(11, 16, 5, 4, '#fff2d6'); pb.fillPoly([[10, 16], [13, 13], [17, 16]], '#e65978'); // tiny Ponyville cottage!
    // Paint tray shelf with rainbow paint palette & brushes!
    bevelRect(pb, 5, 28, 22, 3, '#e0ac70', '#b57b45', '#6e401d');
    // Wooden artist palette resting on right of tray with colorful dabs!
    pb.ellipse(22, 27, 4.2, 3.0, '#d9a468');
    pb.set(20, 26, '#e63946'); pb.set(22, 25, '#ffd447'); pb.set(24, 26, '#4d82c9'); pb.set(21, 28, '#59c76b');
    pb.rect(8, 25, 3, 3, '#d9f0ff'); pb.line(9, 25, 11, 21, '#9c6335', 1); // brush jar

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 26, colH: 16, label: "Artist's Landscape Studio Easel"
    };
  }

  // 16.5 cot_potter_wheel (38x34, col 34x16)
  function buildCotPotterWheel() {
    const w = 38, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 19, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 16, 3.8, 0.24);
    const pb = new PixelBuf(w, h);

    // Wooden potter's treadle bench & heavy stone flywheel below (left: x=4..25, y=12..30)
    pb.rect(6, 18, 3, 12, '#8c562c'); pb.rect(20, 18, 3, 12, '#734420');
    pb.ellipse(14, 27, 7.5, 2.5, '#8c857d'); // stone kick-wheel!
    pb.ellipse(14, 26, 6.5, 2.0, '#b5ada4');
    pb.rect(13, 15, 2, 12, '#697280'); // steel spindle shaft
    // Round wooden potter's splash tray + spinning wet terracotta clay vase!
    pb.ellipse(14, 16, 9.5, 4.2, '#b57b45');
    pb.ellipse(14, 15, 8.5, 3.4, '#d9a468');
    pb.ellipse(14, 15, 6.5, 2.4, '#a6aeb8'); // spinning metal wheelhead
    // Freshly thrown wet clay amphora pot rising on wheelhead!
    pb.ellipse(14, 12, 3.6, 3.2, '#c96f44');
    pb.ellipse(13, 11, 2.2, 2.2, '#eb9468');
    pb.rect(12, 7, 4, 3, '#c96f44');
    pb.ellipse(14, 7, 2.4, 1.0, '#6e341c');
    // Finished glazed & terracotta pottery clustered neatly on right! (x: 25..35)
    pb.ellipse(29, 25, 4.5, 5.0, '#d47442'); pb.ellipse(28, 24, 2.6, 3.2, '#f29e6d');
    pb.rect(27, 19, 4, 2, '#c46435');
    pb.ellipse(33, 27, 3.2, 3.0, '#4da6b8'); pb.set(32, 26, '#a6f0ff'); // turquoise glazed bowl!

    pb.outline('#3d2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 34, colH: 16, label: 'Clay Pottery Wheel & Terracotta Pots'
    };
  }

  // 16.6 cot_muffin_table (44x34, col 38x18) — Derpy's Blueberry & Chocolate Muffins + Mailbag!
  function buildCotMuffinTable() {
    const w = 44, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 22, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 18, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Cozy pine cottage table legs + apron
    bevelRect(pb, 7, 18, 4, 12, '#e6b87a', '#ba8349', '#7d4f24');
    bevelRect(pb, 33, 18, 4, 12, '#d9a468', '#a8723b', '#70451d');
    pb.rect(10, 18, 24, 4, '#a36b3b');
    // Pine tabletop (y: 12..19)
    bevelRect(pb, 4, 12, 36, 7, '#f2cc8c', '#cf9a58', '#8c5c28');
    // Plump tan Ponyville Postal Mailbag leaning against right table leg with sealed letters!
    bevelRect(pb, 29, 17, 11, 12, '#d49a58', '#a66e34', '#69401a');
    bevelRect(pb, 30, 18, 9, 5, '#e6b06e', '#ba7e3e', '#784c20'); // satchel flap
    pb.rect(33, 22, 3, 2, '#ffd859'); // brass mail buckle
    pb.rect(31, 15, 6, 3, '#fff9eb'); pb.set(34, 16, '#e63946'); // envelope peeking out!
    // Huge mountain of fresh golden blueberry & chocolate-chip muffins on white bakery plate! (x: 8..28)
    pb.ellipse(18, 15.5, 10.4, 3.4, '#b8a898');
    pb.ellipse(18, 15, 9.8, 2.8, '#fffcf5');
    const muffins = [[12, 13, 0], [18, 13, 1], [24, 13, 0], [15, 10, 1], [21, 10, 0], [18, 7, 0]];
    for (const [mx, my, choc] of muffins) {
      pb.rect(mx - 2, my, 5, 2, '#c99655'); // crisp fluted paper liner
      pb.rect(mx - 1, my, 3, 2, '#f0cc8c');
      pb.ellipse(mx, my - 1, 2.9, 2.1, choc ? '#824322' : '#d98f36'); // rich baked muffin dome!
      pb.set(mx - 1, my - 2, choc ? '#b5673b' : '#ffc966');
      // Vibrant blueberries or dark chocolate chips!
      pb.set(mx - 1, my - 1, choc ? '#33150a' : '#2e4fc7');
      pb.set(mx + 1, my - 1, choc ? '#33150a' : '#426ae6');
    }

    pb.outline('#3d2415');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 38, colH: 18, label: "Derpy's Muffin & Mailbag Table"
    };
  }

  // 16.7 cot_rock_cabinet (48x48, col 44x16) — Maud Pie's Geology Cabinet with Boulder & Crystals!
  function buildCotRockCabinet() {
    const w = 48, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 24, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 21, 3.6, 0.25);
    const pb = new PixelBuf(w, h);

    // Sturdy slate-oak geology specimen display cabinet (y: 5..44)
    fillWood(pb, 4, 7, 40, 37, DARKWOOD, false);
    bevelRect(pb, 3, 4, 42, 4, '#a67b5b', '#734f36', '#452b1a');
    // Shelf 1 (y: 9..19): BOULDER resting proudly on a royal velvet cushion + sedimentary samples!
    pb.rect(7, 9, 34, 10, '#332421');
    // Tiny velvet pillow + iconic smooth grey Boulder right in center!
    pb.ellipse(15, 18, 5, 2, '#9e3868');
    pb.ellipse(15, 15, 4.2, 3.4, '#8d949e');
    pb.ellipse(14, 14, 2.5, 2.0, '#b5bcc7');
    pb.set(13, 13, '#dce2eb'); // Boulder!
    // Layered banded agate & fossil ammonite on right of shelf 1
    pb.ellipse(27, 16, 3.2, 2.8, '#c99363'); pb.rect(25, 16, 4, 1, '#fff0d6');
    pb.ellipse(35, 16, 3.5, 3.0, '#c7b89c'); pb.set(35, 16, '#6e5c47');
    bevelRect(pb, 6, 19, 36, 3, '#9c6e4b', '#6e4930', '#452b1a');
    // Shelf 2 (y: 22..32): Glowing violet Amethyst geode, rose quartz & aquamarine crystal clusters!
    pb.rect(7, 22, 34, 10, '#2e2233');
    // Violet amethyst crystal spikes (left)
    pb.fillPoly([[9, 31], [12, 23], [15, 31]], '#b86bff');
    pb.fillPoly([[13, 31], [16, 25], [18, 31]], '#9442e6'); pb.set(12, 24, '#ffffff');
    // Clear/aqua quartz crystal prism cluster (center)
    pb.fillPoly([[21, 31], [24, 23], [27, 31]], '#75e8ff'); pb.set(24, 24, '#ffffff');
    // Rose quartz cluster (right)
    pb.fillPoly([[30, 31], [33, 24], [36, 31]], '#ff8cc8');
    pb.fillPoly([[35, 31], [37, 26], [39, 31]], '#e6599c'); pb.set(33, 25, '#ffffff');
    bevelRect(pb, 6, 32, 36, 3, '#9c6e4b', '#6e4930', '#452b1a');
    // Lower labeled specimen drawers (y: 35..43)
    bevelRect(pb, 7, 35, 16, 7, '#8c6143', '#634029', '#3d2415'); pb.rect(12, 37, 6, 2, '#fff5db');
    bevelRect(pb, 25, 35, 16, 7, '#8c6143', '#634029', '#3d2415'); pb.rect(30, 37, 6, 2, '#fff5db');

    pb.outline('#261712');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 44, colH: 16, label: "Maud Pie's Geology & Boulder Cabinet"
    };
  }

  // 16.8 cot_magic_trunk (48x36, col 44x18, glowPoint) — Trixie's Star-Spangled Magician Trunk & Cape Stand!
  function buildCotMagicTrunk() {
    const w = 48, h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 24, groundY = 32;
    drawShadow(ctx, cx, groundY + 1, 21, 4, 0.25);
    const pb = new PixelBuf(w, h);

    // Tall starry wizard hat & billowing purple cape stand on right! (x: 32..45, y: 3..32)
    pb.rect(37, 11, 3, 20, '#8c562c'); pb.ellipse(38, 31, 5, 2, '#693d1c');
    pb.fillPoly([[34, 13], [43, 13], [45, 29], [32, 28]], '#6b33a8');
    pb.fillPoly([[35, 13], [40, 13], [41, 26], [34, 26]], '#8f4fd9');
    pb.set(37, 19, '#ffe875'); pb.set(41, 23, '#ffe875'); // stars on cape!
    // Trixie's iconic pointed star-spangled wizard hat perched atop stand!
    pb.ellipse(38, 11, 6.5, 2.0, '#783bb8');
    pb.fillPoly([[34, 11], [39, 3], [43, 11]], '#8c47d4');
    pb.set(38, 7, '#ffe875'); pb.set(40, 9, '#fff5ba');
    // Main Great & Powerful Steamer Magic Trunk on left! (x: 4..34, y: 12..32)
    bevelRect(pb, 4, 16, 30, 16, '#9852db', '#692ea6', '#3d1569');
    bevelRect(pb, 4, 12, 30, 5, '#b575f0', '#7c3bbf', '#4a1b7a'); // domed lid
    // Gold brass corner straps & clasps!
    pb.rect(4, 12, 3, 20, '#e6b83e'); pb.rect(31, 12, 3, 20, '#c99324');
    pb.rect(17, 15, 4, 5, '#ffd859'); pb.set(18, 18, '#3d1569');
    // Sparkling golden crescent moon & stars painted on trunk front!
    drawSparkle(pb, 11, 23, '#ffe875', true);
    drawSparkle(pb, 26, 24, '#99e6ff', false);
    // Glowing magic wand & floating lavender smoke puffs rising off trunk lid!
    pb.line(9, 12, 18, 8, '#2b2438', 2); pb.rect(17, 7, 3, 2, '#ffffff');
    drawSparkle(pb, 20, 6, '#e0a6ff', true);

    pb.outline('#2a1242');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 44, colH: 18,
      glowPoints: [{ x: 20, y: 8, r: 44, color: '215, 145, 255', strength: 0.85, flicker: true }],
      label: "Trixie's Star-Spangled Magic Trunk"
    };
  }

  // 16.9 cot_flower_bar (54x38, col 50x18) — Florist's Tiered Pastel Flower-Arranging Bench!
  function buildCotFlowerBar() {
    const w = 54, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 27, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 24, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Painted cream-sage wooden florist potting & arranging bench (y: 16..34)
    bevelRect(pb, 5, 17, 44, 17, '#f2faed', '#c7e0ba', '#85a876');
    pb.rect(8, 22, 38, 10, '#69855c'); // lower cubby for terracotta pots!
    for (const px of [12, 20, 28, 36]) {
      pb.rect(px, 26, 5, 6, '#d47442'); pb.rect(px - 1, 25, 7, 2, '#eb9468');
    }
    // Tiered whitewashed wood flower-display steps (y: 11..19)
    bevelRect(pb, 4, 13, 46, 5, '#ffffff', '#e6f2de', '#a6bd99');
    bevelRect(pb, 7, 9, 40, 4, '#ffffff', '#e6f2de', '#a6bd99');
    // Lush pastel flower buckets brimming with roses, lavender, tulips & sunflowers!
    const bouquets = [
      [12, 9, '#ff6699', '#ffc2d9'],  // pink roses
      [21, 9, '#b875ff', '#ebd4ff'],  // lavender sprigs
      [31, 9, '#ffe047', '#fff7ba'],  // golden daffodils
      [41, 9, '#69c7ff', '#d4f2ff']   // sky hydrangeas
    ];
    for (const [bx, by, fCol, fHi] of bouquets) {
      pb.rect(bx - 3, by + 1, 6, 5, '#9cb5c4'); // galvanized flower bucket
      pb.ellipse(bx, by - 1, 4.2, 3.0, '#59b347'); // green foliage
      pb.ellipse(bx - 1, by - 2, 2.2, 2.0, fCol); pb.set(bx - 1, by - 3, fHi);
      pb.ellipse(bx + 2, by - 1, 2.0, 2.0, fCol); pb.set(bx + 2, by - 2, fHi);
    }
    // Cute green watering can resting on front-right corner!
    pb.rect(42, 13, 5, 4, '#59b347'); pb.line(41, 15, 38, 13, '#75cf54', 1);

    pb.outline('#31452b');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 50, colH: 18, label: 'Florist Tiered Flower-Arranging Bench'
    };
  }

  // 16.10 cot_hourglass_desk (56x38, col 52x18, glowPoint) — Doctor Whooves' Hourglasses, Blueprints & Gears Desk!
  function buildCotHourglassDesk() {
    const w = 56, h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 28, groundY = 34;
    drawShadow(ctx, cx, groundY + 1, 25, 4, 0.25);
    const pb = new PixelBuf(w, h);

    // Rich dark-walnut study desk with brass-knobbed blueprint drawers (y: 17..34)
    fillWood(pb, 5, 17, 46, 17, OAK, false);
    bevelRect(pb, 7, 19, 13, 6, '#c78c52', '#945d31', '#5e3517'); pb.rect(12, 21, 3, 1, '#ffd859');
    bevelRect(pb, 7, 26, 13, 6, '#c78c52', '#945d31', '#5e3517'); pb.rect(12, 28, 3, 1, '#ffd859');
    pb.rect(21, 19, 15, 14, '#4f2d16'); // knee well
    bevelRect(pb, 37, 19, 12, 13, '#c78c52', '#945d31', '#5e3517'); pb.rect(42, 24, 2, 3, '#ffd859');
    // Walnut desktop (y: 12..18)
    bevelRect(pb, 3, 12, 50, 6, '#d9a468', '#a86e3c', '#693d1c');
    // Left: Glowing Golden Brass Sand Hourglass! (cx=11, y: 4..15)
    pb.rect(8, 13, 6, 2, '#e6b83e'); pb.rect(8, 5, 6, 2, '#ffd859');
    pb.rect(8, 6, 1, 8, '#c99324'); pb.rect(13, 6, 1, 8, '#c99324');
    pb.fillPoly([[9, 7], [13, 7], [11, 10]], '#d9f5ff'); // upper glass bulb
    pb.fillPoly([[11, 10], [13, 13], [9, 13]], '#ffe066'); // golden flowing sand!
    pb.set(11, 9, '#fff5a6');
    // Center: Unrolled Cobalt-Blue Time-Machine Blueprint with crisp white schematics!
    pb.rect(18, 11, 20, 6, '#2e5eb8');
    pb.rect(19, 12, 18, 4, '#3d74d9');
    pb.rect(21, 13, 6, 1, '#dceeff'); pb.rect(21, 15, 9, 1, '#dceeff');
    pb.ellipse(32, 14, 2.2, 1.5, '#ffffff'); // blueprint gear sketch!
    // Right: Brass interlocking cogs + glowing cyan temporal crystal lamp!
    pb.ellipse(42, 14, 2.5, 2.0, '#ffd859'); pb.set(42, 14, '#734420');
    pb.rect(46, 12, 5, 3, '#c99324');
    pb.ellipse(48, 9, 3.0, 3.6, '#4de6ff');
    pb.ellipse(48, 8.5, 1.8, 2.2, '#d4faff'); pb.set(47, 7, '#ffffff');

    pb.outline('#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 52, colH: 18,
      glowPoints: [{ x: 48, y: 9, r: 44, color: '115, 235, 255', strength: 0.88, flicker: true }],
      label: "Doctor Whooves' Hourglass & Blueprint Desk"
    };
  }

  // 16.11–16.14 Shared Cottage Bed Template (40x48, col 36x26, 1 seat)
  function buildCotBed(opts) {
    const w = 40, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 20, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 17, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Carved wooden headboard & corner bedposts (y: 5..43)
    bevelRect(pb, 4, 5, 4, 38, opts.woodHi, opts.woodMid, opts.woodSh);
    bevelRect(pb, 32, 5, 4, 38, opts.woodHi, opts.woodMid, opts.woodSh);
    bevelRect(pb, 8, 8, 24, 11, opts.woodHi, opts.woodMid, opts.woodSh);
    pb.ellipse(6, 4, 2.0, 2.0, opts.finial); pb.ellipse(34, 4, 2.0, 2.0, opts.finial);
    // Decorative headboard arch motif
    pb.ellipse(cx, 11, 4.5, 2.5, opts.woodHi);
    pb.set(cx, 11, opts.accent);
    // Crisp cream mattress + plump cottage pillow!
    bevelRect(pb, 7, 17, 26, 22, '#ffffff', '#f5efe6', '#c9bca8');
    drawPillow(pb, 10, 12, 20, 8, opts.pilHi, opts.pilMid, opts.pilSh, opts.pilEdge || null);
    // Richly patterned cottage quilt (y: 21..39)
    bevelRect(pb, 7, 22, 26, 17, opts.qHi, opts.qMid, opts.qSh);
    pb.rect(7, 20, 26, 3, '#fffcf7'); // crisp folded top sheet cuff!
    pb.rect(7, 22, 26, 1, opts.cuffSh || '#ded4c5');
    // Distinct quilt artistry per variant!
    if (opts.pattern === 'patchwork') {
      const cols = ['#66b3f2', '#ffffff', '#3d82cc', '#a6d9ff'];
      for (let py = 0; py < 2; py++) {
        for (let px = 0; px < 4; px++) {
          pb.rect(8 + px * 6, 24 + py * 7, 6, 6, cols[(px + py) % cols.length]);
        }
      }
      pb.rect(8, 30, 24, 1, '#2b5e99');
    } else if (opts.pattern === 'botanical') {
      for (const [lx, ly] of [[13, 27], [20, 26], [27, 27], [16, 33], [24, 33]]) {
        pb.ellipse(lx, ly, 2.5, 1.8, '#a6e08c');
        pb.set(lx, ly - 1, '#fff5ba');
      }
    } else if (opts.pattern === 'lace') {
      // Victorian rose-pink scallop lace ruffles & rosebuds!
      for (let x = 8; x < 32; x += 4) {
        pb.rect(x, 23, 3, 1, '#ffffff');
        pb.rect(x, 36, 3, 2, '#fff5fa');
      }
      for (const [rx, ry] of [[14, 29], [20, 28], [26, 29]]) {
        pb.ellipse(rx, ry, 2.0, 2.0, '#e63e7d'); pb.set(rx, ry, '#ffc2dc');
      }
    } else if (opts.pattern === 'diamond') {
      // Warm sunflower-amber diamond stitching!
      for (let y = 24; y <= 37; y++) {
        for (let x = 8; x <= 31; x++) {
          if (((x + y) % 6 === 0) || ((x - y + 40) % 6 === 0)) pb.set(x, y, '#fff29e');
        }
      }
      pb.ellipse(cx, 30, 3.2, 2.6, '#d96b26'); pb.set(cx, 30, '#fff29e');
    }
    // Sturdy carved wooden footboard
    bevelRect(pb, 4, 37, 32, 5, opts.woodHi, opts.woodMid, opts.woodSh);

    pb.outline(opts.outline || '#382012');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 36, colH: 26,
      seats: [{ dx: 0, dy: -10, lift: 6 }],
      label: opts.label
    };
  }

  function buildCotBedBlue() {
    return buildCotBed({
      woodHi: '#ebbd82', woodMid: '#c48b50', woodSh: '#7d4f24', finial: '#ffe073', accent: '#66b3f2',
      pilHi: '#ffffff', pilMid: '#d9f0ff', pilSh: '#94c2e6',
      qHi: '#8ccaff', qMid: '#4f99e6', qSh: '#2a62a8', pattern: 'patchwork',
      label: 'Sky-Blue Patchwork Cottage Bed'
    });
  }
  function buildCotBedSage() {
    return buildCotBed({
      woodHi: '#d49d63', woodMid: '#9c6335', woodSh: '#613718', finial: '#82cf6b', accent: '#68b85a',
      pilHi: '#fffcf2', pilMid: '#e8f5df', pilSh: '#acc99e',
      qHi: '#96d982', qMid: '#5da654', qSh: '#366e34', pattern: 'botanical',
      label: 'Sage-Green Botanical Cottage Bed'
    });
  }
  function buildCotBedRose() {
    return buildCotBed({
      woodHi: '#ffffff', woodMid: '#f0dfe8', woodSh: '#ba9eae', finial: '#ffd859', accent: '#ff70a6',
      pilHi: '#fff5fa', pilMid: '#ffd4e8', pilSh: '#d48cb0', pilEdge: '#b86c94',
      qHi: '#ffb5d9', qMid: '#eb6ca8', qSh: '#b33874', pattern: 'lace', outline: '#4a223b',
      label: 'Victorian Rose-Pink Lace Bed'
    });
  }
  function buildCotBedAmber() {
    return buildCotBed({
      woodHi: '#d9a468', woodMid: '#a36b3b', woodSh: '#693d1c', finial: '#ffd859', accent: '#f5b838',
      pilHi: '#fffcf0', pilMid: '#fff0c4', pilSh: '#d4b575',
      qHi: '#ffe066', qMid: '#eb9e2e', qSh: '#ad5e14', pattern: 'diamond',
      label: 'Sunflower-Amber Country Quilt Bed'
    });
  }

  // 16.15 cot_fireplace_stone (54x48, col 48x18, glowPoint, animated flamePatch!)
  function buildCotFireplaceStone() {
    const w = 54, h = 48;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 27, groundY = 44;
    drawShadow(ctx, cx, groundY + 1, 24, 4, 0.25);
    const pb = new PixelBuf(w, h);

    // Cozy rounded cobblestone cottage chimney & hearth surround! (x: 6..47, y: 4..43)
    for (let y = 5; y <= 41; y++) {
      const xMin = y < 14 ? 13 : 6;
      const xMax = y < 14 ? 40 : 47;
      for (let x = xMin; x <= xMax; x++) {
        const row = Math.floor((y - 5) / 5);
        const mortar = ((y - 5) % 5 === 0) || ((x + (row & 1) * 4) % 9 === 0);
        const h1 = hash2(x >> 3, row, 73);
        let col = mortar ? '#69625c' : (h1 > 0.65 ? '#c4bab0' : (h1 > 0.32 ? '#a89f96' : '#8f867d'));
        if (x < xMin + 3 && !mortar) col = '#d4cbc2';
        if (x > xMax - 3 && !mortar) col = '#756d66';
        pb.set(x, y, col);
      }
    }
    // Thick rustic hewn oak mantelpiece (y: 14..19) + cozy candlesticks & framed silhouette!
    bevelRect(pb, 4, 14, 46, 5, '#d9a468', '#a36b3b', '#633818');
    pb.rect(10, 10, 3, 4, '#fff5db'); pb.set(11, 8, '#ffcf47'); // candle left
    bevelRect(pb, 22, 8, 10, 6, '#e6b83e', '#b88524', '#785210'); pb.rect(24, 10, 6, 3, '#85d6ff'); // mini painting
    pb.rect(40, 10, 4, 4, '#59b347'); pb.set(41, 10, '#ff85b3'); // tiny flower pot
    // Flagstone hearth base slab
    bevelRect(pb, 3, 39, 48, 5, '#d4cbc2', '#a89f96', '#6e665f');
    // Arched soot-darkened firebox opening (x: 16..37, y: 24..39)
    for (let y = 24; y <= 39; y++) {
      for (let x = 16; x <= 37; x++) {
        if (y < 29 && Math.hypot((x - cx) / 11, (y - 29) / 5) > 1.0) continue;
        const isRim = (x === 16 || x === 37 || (y < 30 && Math.hypot((x - cx) / 11, (y - 29) / 5) > 0.80));
        pb.set(x, y, isRim ? '#8f4830' : (y > 34 ? '#59231a' : '#2b1514'));
      }
    }
    // Stacked glowing fireplace logs & embers
    pb.rect(19, 36, 16, 3, '#6e3d20');
    pb.rect(21, 37, 12, 2, '#ff6a24');

    pb.outline('#38241d');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const flameCenter = buildFlamePatch({
      cx, baseY: 37, rx: 4.0, ry: 5.2, frames: 6, fps: 9,
      outerCol: '#ff5c24', midCol: '#ffc438', coreCol: '#fff8c4', desync: true
    });
    const flameSide = buildFlamePatch({
      cx: cx - 5, baseY: 37, rx: 2.2, ry: 3.4, frames: 6, fps: 8, phase: 0.4,
      outerCol: '#ff6d24', midCol: '#ffd84d', coreCol: '#ffffff', desync: true
    });

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 48, colH: 18,
      animPatches: [flameSide, flameCenter],
      glowPoints: [{ x: cx, y: 34, r: 78, color: '255, 178, 92', strength: 1.1, flicker: true }],
      label: 'Cozy Cobblestone Cottage Fireplace'
    };
  }

  // 16.16–16.19 Shared Cottage Oval Rug Template (74x42, col 0x0, decal)
  function buildCotOvalRug(opts) {
    const w = 74, h = 42;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 37, cy = 21;
    const pb = new PixelBuf(w, h);

    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const dx = (x - cx) / 34;
        const dy = (y - cy) / 18;
        const d = Math.hypot(dx, dy);
        if (d > 1.0) continue;
        let col;
        if (opts.style === 'braided') {
          // Concentric country braided oval rings!
          const ring = Math.floor(d * 7);
          const braid = ((x + y * 2) % 3 === 0);
          const pal = opts.rings[ring % opts.rings.length];
          col = braid ? pal[0] : pal[1];
        } else if (opts.style === 'floral') {
          if (d > 0.88) col = opts.border;
          else if (d > 0.80) col = opts.trim;
          else col = ((x + y) % 4 === 0) ? opts.fieldHi : opts.fieldMid;
        } else if (opts.style === 'diamond') {
          if (d > 0.88) col = opts.border;
          else if (d > 0.81) col = opts.trim;
          else {
            const dm = Math.abs(((x - cx) % 10 + 10) % 10 - 5) + Math.abs(((y - cy) % 8 + 8) % 8 - 4);
            col = dm < 3 ? opts.accent : (((x + y) % 3 === 0) ? opts.fieldHi : opts.fieldMid);
          }
        } else {
          // Botanical oval rug with woven rim
          if (d > 0.88) col = opts.border;
          else if (d > 0.80) col = opts.trim;
          else col = ((x + y) % 4 === 0) ? opts.fieldHi : opts.fieldMid;
        }
        pb.set(x, y, col);
      }
    }
    if (opts.style === 'floral') {
      // Woven rosebuds & cream scroll garland!
      for (const [fx, fy] of [[cx, cy], [cx - 14, cy], [cx + 14, cy], [cx, cy - 7], [cx, cy + 7]]) {
        pb.ellipse(fx, fy, 3.0, 2.2, '#e64780');
        pb.set(fx, fy, '#ffc2dc');
        pb.set(fx - 3, fy, '#68b85a'); pb.set(fx + 3, fy, '#68b85a');
      }
    } else if (opts.style === 'botanical') {
      // Woven leafy woodland sprays!
      for (const [lx, ly] of [[cx - 12, cy - 4], [cx + 12, cy - 4], [cx - 12, cy + 4], [cx + 12, cy + 4], [cx, cy]]) {
        pb.ellipse(lx, ly, 3.5, 2.0, '#a6e38c');
        pb.set(lx, ly, '#fff5ba');
      }
    }

    pb.outline(opts.outline);
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: cy,
      colW: 0, colH: 0, decal: true, label: opts.label
    };
  }

  function buildCotRugOvalBlue() {
    return buildCotOvalRug({
      style: 'braided',
      rings: [['#69b5f2', '#4d94d9'], ['#fffcf2', '#e8dec8'], ['#99d4ff', '#70b3eb'], ['#3d73b8', '#2c5694']],
      outline: '#243a59', label: 'Braided Sky-Blue Oval Country Rug'
    });
  }
  function buildCotRugOvalRose() {
    return buildCotOvalRug({
      style: 'floral',
      border: '#d9578c', trim: '#fff7fa', fieldHi: '#ffdfec', fieldMid: '#f7c2d9',
      outline: '#4d2138', label: 'Rose & Cream Floral Parlor Rug'
    });
  }
  function buildCotRugOvalGold() {
    return buildCotOvalRug({
      style: 'diamond',
      border: '#c97824', trim: '#fff2a6', fieldHi: '#f5cb54', fieldMid: '#e6b238', accent: '#fff7cf',
      outline: '#4a2d12', label: 'Sunflower-Gold Diamond Cottage Rug'
    });
  }
  function buildCotRugOvalSage() {
    return buildCotOvalRug({
      style: 'botanical',
      border: '#447a42', trim: '#e6f5d4', fieldHi: '#7bbd6c', fieldMid: '#62a357',
      outline: '#253d24', label: 'Forest-Sage Botanical Oval Rug'
    });
  }

  // 16.20 cot_dining_table (40x34, col 34x18)
  function buildCotDiningTable() {
    const w = 40, h = 34;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 20, groundY = 30;
    drawShadow(ctx, cx, groundY + 1, 16, 4, 0.24);
    const pb = new PixelBuf(w, h);

    // Turned maple central pedestal & 4 curved country legs (y: 19..30)
    pb.rect(cx - 2, 19, 4, 10, '#bd834a'); pb.rect(cx - 1, 19, 1, 10, '#ebbf84');
    pb.line(cx, 26, 11, 30, '#9c6335', 2); pb.line(cx, 26, 29, 30, '#875229', 2);
    // Warm round maple tabletop with white lace doily center! (y: 11..20)
    pb.ellipse(cx, 17, 16.5, 6.2, '#8c562c');
    pb.ellipse(cx, 15.5, 16.5, 6.0, '#d9a468');
    pb.ellipse(cx - 1, 14.8, 14.5, 4.8, '#ebbf84');
    pb.ellipse(cx, 15, 9.5, 3.2, '#fffaf0'); // lace doily!
    // Cozy tabletop props: Sky-blue ceramic teapot & freshly baked golden lattice apple pie!
    // Teapot (left)
    pb.ellipse(13, 13, 3.2, 2.8, '#66b5f2'); pb.set(12, 12, '#d4f0ff');
    pb.set(13, 10, '#ffffff'); pb.set(16, 12, '#66b5f2'); pb.set(9, 12, '#4d94d9');
    // Golden lattice pie in ceramic pie pan (right)
    pb.ellipse(25, 15, 5.2, 2.8, '#ffffff');
    pb.ellipse(25, 14, 4.5, 2.2, '#e69b38');
    pb.rect(22, 13, 6, 1, '#ffd478'); pb.rect(24, 12, 2, 3, '#ffd478'); // lattice crust!

    pb.outline('#3d2214');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 34, colH: 18, label: 'Round Maple Cottage Tea Table'
    };
  }

  // 16.21 cot_cottage_chair (20x26, col 16x12, 1 seat)
  function buildCotCottageChair() {
    const w = 20, h = 26;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 10, groundY = 22;
    drawShadow(ctx, cx, groundY + 1, 7, 2.5, 0.23);
    const pb = new PixelBuf(w, h);

    // Charming cream-and-sky painted wooden cottage spindle chair!
    pb.rect(5, 15, 2, 7, '#cfdce6'); pb.rect(5, 15, 1, 7, '#ffffff');
    pb.rect(13, 15, 2, 7, '#a8bcc9');
    pb.rect(6, 19, 8, 1, '#98aebd');
    // Painted spindle backrest with tiny carved heart cutout! (y: 4..14)
    pb.rect(5, 5, 2, 10, '#e8f2f7'); pb.rect(13, 5, 2, 10, '#c2d4e0');
    bevelRect(pb, 5, 4, 10, 5, '#ffffff', '#e3eff5', '#aac0cf');
    pb.set(10, 6, '#ff78a6'); // painted pink heart accent!
    pb.rect(8, 9, 1, 5, '#d4e4ed'); pb.rect(11, 9, 1, 5, '#d4e4ed');
    // Warm honey-pine seat cushion pad
    bevelRect(pb, 4, 13, 12, 4, '#f2cc8c', '#cf9a58', '#8c5c28');

    pb.outline('#364552');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 16, colH: 12,
      seats: [{ dx: 0, dy: -5, lift: 5 }],
      label: 'Painted Wooden Cottage Chair'
    };
  }

  // 16.22 cot_wardrobe (38x52, col 34x16)
  function buildCotWardrobe() {
    const w = 38, h = 52;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 19, groundY = 48;
    drawShadow(ctx, cx, groundY + 1, 16, 3.6, 0.24);
    const pb = new PixelBuf(w, h);

    // Tall carved country pine armoire wardrobe closet (y: 4..48)
    fillWood(pb, 4, 7, 30, 39, PINE, false);
    // Scalloped country crown pediment & bun feet
    bevelRect(pb, 3, 4, 32, 4, '#f7d99e', '#d9a662', '#8f5e28');
    pb.ellipse(cx, 4, 6, 2.2, '#f2cc8c');
    bevelRect(pb, 5, 45, 5, 3, '#c48d4d', '#8c5c28', '#5c3914');
    bevelRect(pb, 28, 45, 5, 3, '#c48d4d', '#8c5c28', '#5c3914');
    // Double carved tall closet doors with wooden knobs & folk-art tulip carvings!
    bevelRect(pb, 6, 10, 12, 27, '#f2cc8c', '#c99655', '#875726');
    bevelRect(pb, 20, 10, 12, 27, '#f2cc8c', '#c99655', '#875726');
    // Recessed inset panels inside doors
    pb.rect(8, 13, 8, 21, '#ba8648'); pb.rect(9, 14, 6, 19, '#d9a662');
    pb.rect(22, 13, 8, 21, '#ba8648'); pb.rect(23, 14, 6, 19, '#d9a662');
    pb.rect(16, 22, 2, 2, '#ffd859'); pb.rect(20, 22, 2, 2, '#ffd859'); // brass knobs
    // Lower full-width blanket drawer
    bevelRect(pb, 6, 38, 26, 6, '#ebb975', '#bd8848', '#7d5020');
    pb.rect(12, 40, 2, 2, '#ffd859'); pb.rect(24, 40, 2, 2, '#ffd859');

    pb.outline('#3d2415');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 34, colH: 16, label: 'Carved Pine Cottage Wardrobe'
    };
  }

  // 16.23 cot_kitchen_sink (48x40, col 44x16)
  function buildCotKitchenSink() {
    const w = 48, h = 40;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 24, groundY = 36;
    drawShadow(ctx, cx, groundY + 1, 21, 3.8, 0.24);
    const pb = new PixelBuf(w, h);

    // Country painted cottage sink & dish cabinet base (y: 16..36)
    bevelRect(pb, 4, 17, 40, 19, '#fff9eb', '#e8d9be', '#b5a07d');
    // Left & right country cupboard doors + gingham sink curtain in center!
    bevelRect(pb, 6, 20, 11, 14, '#fffcf5', '#dfd0b4', '#a89472'); pb.set(15, 26, '#e6b83e');
    bevelRect(pb, 31, 20, 11, 14, '#fffcf5', '#dfd0b4', '#a89472'); pb.set(33, 26, '#e6b83e');
    // Charming blue-gingham pleated curtain under farmhouse apron sink!
    for (let y = 22; y <= 34; y++) {
      for (let x = 18; x <= 29; x++) {
        const check = ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0);
        pb.set(x, y, check ? '#75b8eb' : '#ffffff');
      }
    }
    // Butcher-block countertop + gleaming white ceramic farmhouse apron sink! (y: 12..22)
    bevelRect(pb, 3, 12, 42, 5, '#ebbf84', '#c48b50', '#7d4f24');
    // Deep ceramic apron-front sink basin in center (x: 16..31)
    bevelRect(pb, 16, 12, 16, 10, '#ffffff', '#e6f2f5', '#acc2c9');
    pb.rect(18, 13, 12, 4, '#75d6f5'); // clean soapy dishwater!
    pb.set(20, 14, '#ffffff'); pb.set(26, 15, '#ffffff'); // soap bubbles!
    // Vintage arched brass faucet & soap bottle behind basin
    pb.bezierBranch(24, 12, 24, 6, 20, 9, 1.0, 0.9, (x, y, t, side) => side > 0 ? '#fff099' : '#b88524');
    pb.rect(28, 9, 3, 4, '#6be088'); pb.set(29, 8, '#ffffff'); // dish soap pump
    // Stacked drying plates on wooden rack (left) + copper teapot (right)!
    for (const dx of [6, 9, 12]) pb.ellipse(dx, 10, 1.5, 3.2, '#ffffff');
    pb.rect(5, 12, 9, 2, '#9c6335');
    pb.ellipse(39, 11, 3.2, 2.6, '#d9763b'); pb.set(38, 10, '#ffc28c');

    pb.outline('#3d291a');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      colW: 44, colH: 16, label: 'Country Ceramic Farmhouse Sink'
    };
  }

  // ===========================================================================
  // EXTENSION SPRITE REGISTRY MAP (ALL 120 SPRITES ACROSS 16 CATEGORIES)
  // ===========================================================================

  const EXT_BUILDERS = {
    // 1. Town Hall (6)
    th_podium:             buildThPodium,
    th_council_bench:      buildThCouncilBench,
    th_pillar_marble:      buildThPillarMarble,
    th_banner_stand:       buildThBannerStand,
    th_archive_desk:       buildThArchiveDesk,
    th_velvet_rope:        buildThVelvetRope,

    // 2. Sweet Apple Acres Barn & Silo (8)
    barn_hay_bale:         buildBarnHayBale,
    barn_hay_stack:        buildBarnHayStack,
    barn_apple_wagon:      buildBarnAppleWagon,
    barn_cider_vat:        buildBarnCiderVat,
    barn_tool_rack:        buildBarnToolRack,
    barn_grain_sacks:      buildBarnGrainSacks,
    barn_grain_chute:      buildBarnGrainChute,
    barn_workbench:        buildBarnWorkbench,

    // 3. CMC Clubhouse (8)
    cmc_chalkboard:        buildCmcChalkboard,
    cmc_scooter:           buildCmcScooter,
    cmc_stage_mic:         buildCmcStageMic,
    cmc_craft_bench:       buildCmcCraftBench,
    cmc_beanbag_red:       buildCmcBeanbagRed,
    cmc_beanbag_purple:    buildCmcBeanbagPurple,
    cmc_banner_decal:      buildCmcBannerDecal,
    cmc_toy_chest:         buildCmcToyChest,

    // 4. Fluttershy's Chicken Coop (5)
    coop_nest_row:         buildCoopNestRow,
    coop_elizabeak:        buildCoopElizabeak,
    coop_roost_ladder:     buildCoopRoostLadder,
    coop_feed_trough:      buildCoopFeedTrough,
    coop_egg_basket:       buildCoopEggBasket,

    // 5. Ponyville Train Station (6)
    trn_ticket_booth:      buildTrnTicketBooth,
    trn_departure_board:   buildTrnDepartureBoard,
    trn_waiting_bench:     buildTrnWaitingBench,
    trn_luggage_cart:      buildTrnLuggageCart,
    trn_station_lamp:      buildTrnStationLamp,
    trn_clock_stand:       buildTrnClockStand,

    // 6. Ponyville Schoolhouse (7)
    sch_chalkboard:        buildSchChalkboard,
    sch_teacher_desk:      buildSchTeacherDesk,
    sch_student_desk:      buildSchStudentDesk,
    sch_student_chair:     buildSchStudentChair,
    sch_globe_stand:       buildSchGlobeStand,
    sch_coat_rack:         buildSchCoatRack,
    sch_bookshelf:         buildSchBookshelf,

    // 7. Ponyville Hospital (8)
    hosp_bed:              buildHospBedStd,
    hosp_bed_rd:           buildHospBedRd,
    hosp_iv_stand:         buildHospIvStand,
    hosp_reception:        buildHospReception,
    hosp_medicine_cab:     buildHospMedicineCab,
    hosp_exam_table:       buildHospExamTable,
    hosp_waiting_chair:    buildHospWaitingChair,
    hosp_privacy_screen:   buildHospPrivacyScreen,

    // 8. Ponyville Day Spa (13)
    spa_reception:         buildSpaReception,
    spa_lotus_fountain:    buildSpaLotusFountain,
    spa_mud_tub:           buildSpaMudTub,
    spa_rose_tub:          buildSpaRoseTub,
    spa_massage_bed:       buildSpaMassageBed,
    spa_heated_lounger:    buildSpaHeatedLounger,
    spa_salon_chair:       buildSpaSalonChair,
    spa_towel_shelf:       buildSpaTowelShelf,
    spa_sauna_stove:       buildSpaSaunaStove,
    spa_sauna_bench:       buildSpaSaunaBench,
    spa_privacy_screen:    buildSpaPrivacyScreen,
    spa_tea_cart:          buildSpaTeaCart,
    spa_bamboo_pot:        buildSpaBambooPot,

    // 9. Joke Shop (5)
    joke_counter:          buildJokeCounter,
    joke_jack_box:         buildJokeJackBox,
    joke_novelty_shelf:    buildJokeNoveltyShelf,
    joke_whoopee_stool:    buildJokeWhoopeeStool,
    joke_magic_mirror:     buildJokeMagicMirror,

    // 10. Cafe Hay (5)
    cafe_espresso_bar:     buildCafeEspressoBar,
    cafe_bistro_table:     buildCafeBistroTable,
    cafe_booth_bench:      buildCafeBoothBench,
    cafe_bar_stool:        buildCafeBarStool,
    cafe_menu_board:       buildCafeMenuBoard,

    // 11. Quills & Sofas (6)
    qs_sofa_royal:         buildQsSofaRoyal,
    qs_sofa_teal:          buildQsSofaTeal,
    qs_sofa_gold:          buildQsSofaGold,
    qs_armchair_plush:     buildQsArmchairPlush,
    qs_quill_barrels:      buildQsQuillBarrels,
    qs_ink_counter:        buildQsInkCounter,

    // 12. Barnyard Bargains (4)
    by_produce_bin:        buildByProduceBin,
    by_dry_goods_shelf:    buildByDryGoodsShelf,
    by_checkout_counter:   buildByCheckoutCounter,
    by_pickle_barrels:     buildByPickleBarrels,

    // 13. Bowling Alley (6)
    bowl_ball_return:      buildBowlBallReturn,
    bowl_pin_rack:         buildBowlPinRack,
    bowl_shoe_counter:     buildBowlShoeCounter,
    bowl_jukebox:          buildBowlJukebox,
    bowl_diner_table:      buildBowlDinerTable,
    bowl_score_seat:       buildBowlScoreSeat,

    // 14. Clock Tower (4)
    clk_giant_gear:        buildClkGiantGear,
    clk_pendulum_case:     buildClkPendulumCase,
    clk_horology_bench:    buildClkHorologyBench,
    clk_grand_clock:       buildClkGrandClock,

    // 15. Zecora's Hut (6)
    zec_cauldron:          buildZecCauldron,
    zec_potion_shelf:      buildZecPotionShelf,
    zec_mask_totem:        buildZecMaskTotem,
    zec_tribal_rug:        buildZecTribalRug,
    zec_herb_cushion:      buildZecHerbCushion,
    zec_mortar_table:      buildZecMortarTable,

    // 16. Villager Cottage Hobby & Variety Furniture (23)
    cot_harp:              buildCotHarp,
    cot_dj_booth:          buildCotDjBooth,
    cot_cello_stand:       buildCotCelloStand,
    cot_painter_easel:     buildCotPainterEasel,
    cot_potter_wheel:      buildCotPotterWheel,
    cot_muffin_table:      buildCotMuffinTable,
    cot_rock_cabinet:      buildCotRockCabinet,
    cot_magic_trunk:       buildCotMagicTrunk,
    cot_flower_bar:        buildCotFlowerBar,
    cot_hourglass_desk:    buildCotHourglassDesk,
    cot_bed_blue:          buildCotBedBlue,
    cot_bed_sage:          buildCotBedSage,
    cot_bed_rose:          buildCotBedRose,
    cot_bed_amber:         buildCotBedAmber,
    cot_fireplace_stone:   buildCotFireplaceStone,
    cot_rug_oval_blue:     buildCotRugOvalBlue,
    cot_rug_oval_rose:     buildCotRugOvalRose,
    cot_rug_oval_gold:     buildCotRugOvalGold,
    cot_rug_oval_sage:     buildCotRugOvalSage,
    cot_dining_table:      buildCotDiningTable,
    cot_cottage_chair:     buildCotCottageChair,
    cot_wardrobe:          buildCotWardrobe,
    cot_kitchen_sink:      buildCotKitchenSink
  };

  IS.registerSprites(EXT_BUILDERS);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = EXT_BUILDERS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
