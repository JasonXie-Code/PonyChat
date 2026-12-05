// =============================================================================
// PONYVILLE 16 BESPOKE M6-GRADE CIVIC & SPECIALTY LANDMARK INTERIORS
// Strict 1:1 Logical Pixel Art — ZERO Shared Box Templates!
// Registers all 16 canonical Ponyville civic halls, barns, clubhouses,
// shops, station, school, hospital, luxury Day Spa, bowling alley, clock tower
// and Zecora's Everfree Hut via PonyvilleInteriors.registerInterior &
// PonyvilleInteriors.registerExteriorPortal.
// =============================================================================
(function (global) {
  'use strict';

  const PI = global.PonyvilleInteriors;
  if (!PI || !PI.registerInterior || !PI.registerExteriorPortal || !PI._helpers) {
    throw new Error('ponyville-interiors-civic.js requires PonyvilleInteriors');
  }

  const {
    hash2,
    bevelBox,
    inEllipse,
    fillWoodPlanks,
    fillBakeryTile,
    fillStoneStrip,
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
    paintMultiplyRect,
    paintMultiplyEllipseWallArc,
    drawWroughtIronScrollRail
  } = PI._helpers;

  // ===========================================================================
  // SHARED BESPOKE ARCHITECTURAL PIXEL-ART HELPERS
  // ===========================================================================

  function drawTwinStairBalustrade(pb, spanL, spanR, yTop, yBot, stairXs, pal) {
    const gaps = (stairXs || [])
      .map(sx => [sx - 24, sx + 24])
      .sort((a, b) => a[0] - b[0]);
    const wallY0 = yTop + 17;

    const drawSeg = (x0, x1) => {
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
        if (pal.wallStyle === 'striped') {
          fillStripedWall(pb, x0, wallY0, x1, yBot, 14, pal.wallA, pal.wallB);
        } else {
          pb.rect(x0, wallY0, x1 - x0, wH, pal.wallA);
        }
        if (pal.wainscot && wH >= 16) {
          drawWainscot(pb, x0, yBot - 16, x1, yBot, pal.wainscot);
        }
      }
    };

    let cur = spanL;
    for (let i = 0; i < gaps.length; i++) {
      const [gL, gR] = gaps[i];
      if (gL > cur) drawSeg(cur, Math.min(spanR, gL));
      pb.rect(gL, yTop, gR - gL, yBot - yTop, pal.stairWellBg || pal.beamSh);
      for (const px of [gL - 5, gR]) {
        bevelBox(pb, px, yTop - 2, 6, 16, pal.postHi, pal.postMid, pal.postSh);
        pb.rect(px + 1, yTop - 4, 4, 2, pal.finial || '#ffd859');
        pb.set(px + 2, yTop - 4, '#ffffff');
      }
      cur = Math.max(cur, gR);
    }
    if (cur < spanR) drawSeg(cur, spanR);
  }

  function fillRedBarnWall(pb, x0, y0, x1, y1, seed) {
    const sd = seed || 37;
    for (let y = y0; y < y1; y++) {
      const plankRow = Math.floor((y - y0) / 8);
      const ly = (y - y0) % 8;
      for (let x = x0; x < x1; x++) {
        const h = hash2(Math.floor((x - x0) / 48), plankRow, sd);
        let col = h > 0.65 ? '#b3382e' : (h > 0.32 ? '#a12f27' : '#912921');
        if (ly === 0) col = '#611814';
        else if (ly === 1) col = '#cc4c41';
        else if (ly === 7) col = '#781f1a';
        pb.set(x, y, col);
      }
    }
  }

  function drawBarnXBrace(pb, x0, y0, w, h) {
    // Crisp white country barn X-braced timber frame
    const hi = '#fff7e8', mid = '#ebd9be', sh = '#ad9678', out = '#5e2318';
    pb.rect(x0, y0, w, 4, mid); pb.rect(x0, y0, w, 1, hi); pb.rect(x0, y0 + 3, w, 1, sh);
    pb.rect(x0, y0 + h - 4, w, 4, mid); pb.rect(x0, y0 + h - 4, w, 1, hi); pb.rect(x0, y0 + h - 1, w, 1, out);
    pb.rect(x0, y0, 4, h, mid); pb.rect(x0, y0, 1, h, hi); pb.rect(x0 + 3, y0, 1, h, sh);
    pb.rect(x0 + w - 4, y0, 4, h, mid); pb.rect(x0 + w - 4, y0, 1, h, hi); pb.rect(x0 + w - 1, y0, 1, h, sh);
    pb.line(x0 + 3, y0 + 3, x0 + w - 4, y0 + h - 4, mid, 3);
    pb.line(x0 + 3, y0 + 2, x0 + w - 4, y0 + h - 5, hi, 1);
    pb.line(x0 + w - 4, y0 + 3, x0 + 3, y0 + h - 4, mid, 3);
    pb.line(x0 + w - 4, y0 + 2, x0 + 3, y0 + h - 5, hi, 1);
  }

  function fillSiloStoneWall(pb, x0, y0, x1, y1, maskFn, seed) {
    const sd = seed || 109;
    const bh = 9, bw = 18;
    for (let y = y0; y < y1; y++) {
      const row = Math.floor((y - y0) / bh);
      const ly = (y - y0) % bh;
      const off = (row & 1) ? 9 : 0;
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const cIdx = Math.floor((x - x0 + off) / bw);
        const lx = (x - x0 + off) % bw;
        if (ly === 0 || lx === 0) pb.set(x, y, '#4a3d33');
        else if (ly === 1 || lx === 1) pb.set(x, y, '#b8a898');
        else if (ly === bh - 1) pb.set(x, y, '#6e5e50');
        else {
          const h = hash2(cIdx, row, sd);
          pb.set(x, y, h > 0.65 ? '#9c8d7d' : (h > 0.32 ? '#8c7d6e' : '#7d6e60'));
        }
      }
    }
  }

  function fillStoneAshlarWall(pb, x0, y0, x1, y1, pal, maskFn, seed) {
    const sd = seed || 211;
    const bh = 11, bw = 22;
    for (let y = y0; y < y1; y++) {
      const row = Math.floor((y - y0) / bh);
      const ly = (y - y0) % bh;
      const off = (row & 1) ? 11 : 0;
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const cIdx = Math.floor((x - x0 + off) / bw);
        const lx = (x - x0 + off) % bw;
        if (ly === 0 || lx === 0) pb.set(x, y, pal.grout);
        else if (ly === 1 || lx === 1) pb.set(x, y, pal.hi);
        else if (ly === bh - 1 || lx === bw - 1) pb.set(x, y, pal.sh);
        else {
          const h = hash2(cIdx, row, sd);
          pb.set(x, y, h > 0.66 ? pal.s1 : (h > 0.33 ? pal.s2 : pal.s3));
        }
      }
    }
  }

  function drawChickenWireWindow(pb, cx, topY, halfW, totalH, framePal, windowRects, beamFloorY) {
    const x0 = cx - halfW, x1 = cx + halfW, botY = topY + totalH;
    bevelBox(pb, x0 - 2, topY - 2, halfW * 2 + 5, totalH + 5, framePal.hi, framePal.mid, framePal.sh);
    for (let y = topY + 2; y < botY - 1; y++) {
      for (let x = x0 + 2; x <= x1 - 2; x++) {
        const t = (y - topY) / totalH;
        const wire = (((x + y) % 6) === 0) || (((x - y + 400) % 6) === 0);
        let col = t < 0.5 ? '#b3ebff' : '#e0f8ff';
        if (wire) col = '#6e685e';
        pb.set(x, y, col);
      }
    }
    pb.rect(cx, topY + 2, 2, totalH - 3, framePal.mid);
    pb.rect(x0 - 3, botY + 1, halfW * 2 + 7, 3, framePal.hi);
    pb.rect(x0 - 3, botY + 3, halfW * 2 + 7, 1, framePal.out);
    if (windowRects) {
      windowRects.push({
        cx, topY: topY + 2,
        x: x0 + 2, y: topY + 2,
        w: halfW * 2 - 3, h: totalH - 3,
        style: 'clear',
        beamFloorY: beamFloorY !== undefined ? beamFloorY : botY + 8
      });
    }
  }

  function drawSpiralSpaColumn(pb, x0, y0, y1, w) {
    const cw = w || 10;
    for (let y = y0; y < y1; y++) {
      for (let dx = 0; dx < cw; dx++) {
        const px = x0 + dx;
        if (dx === 0 || dx === cw - 1) {
          pb.set(px, y, '#471e63');
          continue;
        }
        const stripe = ((Math.floor((y + dx * 1.45) / 6)) & 1) === 0;
        let col = stripe ? '#9c52cc' : '#faf2ff';
        if (dx === 1 || dx === 2) col = stripe ? '#c27ef0' : '#ffffff';
        else if (dx === cw - 2) col = stripe ? '#6e3299' : '#d6c2e8';
        pb.set(px, y, col);
      }
    }
    bevelBox(pb, x0 - 2, y0 - 3, cw + 4, 5, '#fff3ad', '#e6b83e', '#946c19');
    bevelBox(pb, x0 - 2, y1 - 4, cw + 4, 5, '#f2d9ff', '#b87ce0', '#612c87');
  }

  function fillLavenderFiligreeMarble(pb, x0, y0, x1, y1, maskFn) {
    const ts = 20;
    for (let y = y0; y < y1; y++) {
      const ty = Math.floor((y - y0) / ts);
      const ly = (y - y0) % ts;
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const tx = Math.floor((x - x0) / ts);
        const lx = (x - x0) % ts;
        const even = ((tx + ty) & 1) === 0;
        let col = even ? '#f2e6fc' : '#e5d1f7';
        if (lx === 0 || ly === 0) col = '#c7a4e6';
        else if (lx === 1 || ly === 1) col = '#fcf7ff';
        else {
          // Subtle lilac scroll filigree diamond in tile center
          const md = Math.abs(lx - 10) + Math.abs(ly - 10);
          if (md === 5) col = even ? '#d9bef0' : '#cfaee8';
          else if (md <= 1) col = even ? '#f7d894' : '#e8c4f5';
        }
        pb.set(x, y, col);
      }
    }
  }

  function drawSpaHotSpringPool(pb, x0, y0, x1, y1) {
    // 3-step curved lavender-and-gold marble hot-spring soaking pool basin
    const cx = Math.round((x0 + x1) * 0.5);
    const cy = Math.round((y0 + y1) * 0.5);
    const rx = Math.round((x1 - x0) * 0.5);
    const ry = Math.round((y1 - y0) * 0.5);

    const inRoundRect = (x, y, pad) => {
      const px0 = x0 + pad, px1 = x1 - pad, py0 = y0 + pad, py1 = y1 - pad;
      const cr = Math.max(4, 24 - pad);
      if (x < px0 || x > px1 || y < py0 || y > py1) return false;
      const ix = x < px0 + cr ? px0 + cr - x : (x > px1 - cr ? x - (px1 - cr) : 0);
      const iy = y < py0 + cr ? py0 + cr - y : (y > py1 - cr ? y - (py1 - cr) : 0);
      return ix * ix + iy * iy <= cr * cr;
    };

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (!inRoundRect(x, y, 0)) continue;
        if (!inRoundRect(x, y, 3)) {
          pb.set(x, y, y < cy ? '#fff5ff' : '#8d57b3');
        } else if (!inRoundRect(x, y, 6)) {
          pb.set(x, y, '#f5d06e'); // gilded pool coping inlay
        } else if (!inRoundRect(x, y, 10)) {
          pb.set(x, y, y < y0 + 16 ? '#cfa4eb' : '#e6ccf7'); // 1st lavender step
        } else if (!inRoundRect(x, y, 15)) {
          pb.set(x, y, '#9be8f2'); // shallow aqua step water
        } else {
          // Deep shimmering turquoise mineral hot-spring water with mosaic tiles underneath!
          const tileEdge = ((x % 14 === 0) || (y % 14 === 0));
          const wave = Math.sin(x * 0.14 + y * 0.22);
          let col = '#4dc9db';
          if (y < y0 + 22) col = '#329eb3'; // shaded north basin ledge under water
          else if (tileEdge) col = '#3eb3c7';
          else if (wave > 0.65) col = '#8cf0fa';
          else if (wave < -0.55) col = '#42bcd0';
          pb.set(x, y, col);
        }
      }
    }
    // Floating pink lotus blossoms & lily pads on the mineral pool surface!
    const lotuses = [[x0 + 38, y0 + 36], [x1 - 44, y0 + 44], [cx - 12, y1 - 32], [x1 - 56, y1 - 36]];
    for (let i = 0; i < lotuses.length; i++) {
      const [lx, ly] = lotuses[i];
      pb.ellipse(lx + 3, ly + 2, 5, 3, '#4da662');
      pb.ellipse(lx, ly, 4, 2.5, '#ff8cc8');
      pb.ellipse(lx, ly - 1, 2.5, 1.8, '#ffd4e8');
      pb.set(lx, ly, '#ffe866');
    }
    // Soft highlight glint bar along upper water rim
    pb.rect(x0 + 30, y0 + 18, Math.max(20, (x1 - x0) - 60), 1, '#c9fbff');
  }

  function drawCedarPlankWall(pb, x0, y0, x1, y1) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const colIdx = Math.floor((x - x0) / 8);
        const lx = (x - x0) % 8;
        const h = hash2(colIdx, 7, 331);
        let col = h > 0.65 ? '#d99862' : (h > 0.32 ? '#cc8852' : '#bf7c47');
        if (lx === 0) col = '#7a4522';
        else if (lx === 1) col = '#edb37e';
        else if (lx === 7) col = '#9c5f32';
        pb.set(x, y, col);
      }
    }
  }

  function drawCurtainedArchway(pb, x0, x1, y0, y1) {
    // Ivory-and-gold draped VIP suite curtains framing a spa archway
    const w = x1 - x0;
    // Upper gilded arch pelmet header
    bevelBox(pb, x0 - 4, y0 - 8, w + 8, 8, '#fff2ad', '#e6b83e', '#8f6716');
    pb.rect(x0, y0 - 2, w, 2, '#9c4cc9');
    // Left & right draped ivory-rose curtains
    for (const side of [-1, 1]) {
      for (let y = y0; y < y1; y++) {
        const t = (y - y0) / Math.max(1, y1 - y0);
        const cw = Math.max(4, Math.round(12 - Math.sin(t * Math.PI) * 5));
        const sx = side < 0 ? x0 : (x1 - cw);
        for (let dx = 0; dx < cw; dx++) {
          const fold = (dx % 3 === 0);
          const col = fold ? '#d4b8c9' : ((dx % 3 === 1) ? '#fffcf7' : '#f5e4ee');
          pb.set(sx + dx, y, col);
        }
      }
      const tieY = y0 + Math.round((y1 - y0) * 0.52);
      const tx = side < 0 ? x0 : (x1 - 9);
      pb.rect(tx, tieY, 9, 2, '#ffd859');
      pb.rect(tx, tieY + 2, 9, 1, '#9c6e18');
    }
  }

  function drawBuntingGarland(pb, x0, x1, y0, drop, colors) {
    const cols = colors || ['#ff5c93', '#ffd84d', '#5ce1ff', '#a864ff', '#6ee07a'];
    const span = x1 - x0;
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / Math.max(1, span);
      const sy = Math.round(y0 + Math.sin(t * Math.PI) * drop);
      pb.set(x, sy, '#4d1f5e');
    }
    let idx = 0;
    for (let px = x0 + 6; px < x1 - 6; px += 12) {
      const t = (px - x0) / Math.max(1, span);
      const sy = Math.round(y0 + Math.sin(t * Math.PI) * drop);
      const c = cols[idx % cols.length];
      for (let row = 1; row <= 6; row++) {
        const half = Math.max(0, 4 - Math.floor(row * 0.65));
        pb.rect(px - half, sy + row, half * 2 + 1, 1, c);
      }
      idx++;
    }
  }

  function drawBistroAwning(pb, x0, x1, y0, h, cA, cB, trim) {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x1; x++) {
        const stripe = (Math.floor((x - x0) / 10) & 1) === 0;
        let col = stripe ? cA : cB;
        if (y === y0) col = '#fff5eb';
        else if (y === y0 + h - 1) col = trim || '#5e1a1f';
        pb.set(x, y, col);
      }
    }
    for (let x = x0 + 5; x < x1 - 4; x += 10) {
      const stripe = (Math.floor((x - x0) / 10) & 1) === 0;
      pb.ellipse(x, y0 + h, 5, 3, stripe ? cA : cB);
    }
  }

  function fillBowlingLaneFloor(pb, laneX, y0, laneW, y1, foulY) {
    // Dark recessed side gutters (10px each side) + golden-maple lane boards!
    const gW = 10;
    pb.rect(laneX, y0, gW, y1 - y0, '#22243b');
    pb.rect(laneX + 1, y0, 2, y1 - y0, '#161729');
    pb.rect(laneX + gW - 1, y0, 1, y1 - y0, '#4a5280');
    pb.rect(laneX + laneW - gW, y0, gW, y1 - y0, '#22243b');
    pb.rect(laneX + laneW - gW, y0, 1, y1 - y0, '#4a5280');
    pb.rect(laneX + laneW - 3, y0, 2, y1 - y0, '#161729');

    const bx0 = laneX + gW;
    const bx1 = laneX + laneW - gW;
    const midX = Math.round((bx0 + bx1) * 0.5);
    for (let y = y0; y < y1; y++) {
      for (let x = bx0; x < bx1; x++) {
        const strip = Math.floor((x - bx0) / 4);
        const h = hash2(strip, Math.floor((y - y0) / 36), 401);
        let col = h > 0.65 ? '#f2c983' : (h > 0.32 ? '#e6ba70' : '#dbb065');
        if ((x - bx0) % 4 === 0) col = '#cfa057';
        else if (y > foulY && (y % 2 === 0)) col = h > 0.5 ? '#ebbf78' : '#deb268';
        // Glossy overhead lane sheen streak
        if (Math.abs(x - midX) < 12 && ((y + x) % 19 === 0)) col = '#fff0c4';
        pb.set(x, y, col);
      }
    }
    // Pin deck subtle dark wood inlay near north end
    pb.rect(bx0, y0, bx1 - bx0, 22, '#d4a159');
    // Crisp retro foul line
    pb.rect(laneX, foulY, laneW, 3, '#261e38');
    pb.rect(bx0, foulY + 1, bx1 - bx0, 1, '#ff4d88');
    // Directional targeting arrows (chevrons) pointing north along lane
    const arrowY = foulY - 48;
    for (let ai = -2; ai <= 2; ai++) {
      const ax = midX + ai * 18;
      const ay = arrowY + Math.abs(ai) * 6;
      pb.set(ax, ay - 2, '#5c341a');
      pb.rect(ax - 1, ay - 1, 3, 1, '#5c341a');
      pb.set(ax - 2, ay, '#5c341a');
      pb.set(ax + 2, ay, '#5c341a');
    }
    // Approach stance guide dots south of foul line
    for (let di = -2; di <= 2; di++) {
      pb.rect(midX + di * 18 - 1, foulY + 18, 2, 2, '#693c1e');
    }
    // Neon outer lane trim strips
    pb.rect(laneX - 2, y0, 2, y1 - y0, '#38d9ff');
    pb.rect(laneX + laneW, y0, 2, y1 - y0, '#ff5cb8');
  }

  function fillEverfreeRingFloor(pb, cx, cy, rx, ry, x0, y0, x1, y1, maskFn) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (maskFn && !maskFn(x, y)) continue;
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        const ang = Math.atan2(dy, dx);
        const wob = Math.sin(ang * 6) * 0.02 + Math.cos(ang * 11) * 0.012;
        const rn = Math.hypot(dx, dy) + wob;
        const ring = (rn * 15.0) % 1.0;
        const rIdx = Math.floor(rn * 15.0);
        let col = (rIdx & 1) ? '#6e4e35' : '#61432c';
        if (ring < 0.14) col = '#3b2618';
        else if (ring < 0.26) col = '#876447';
        else if (ring > 0.88) col = '#4f3522';
        pb.set(x, y, col);
      }
    }
  }

  // ===========================================================================
  // 1. TOWN HALL — 小马谷市政厅 (680 x 540)
  //    Grand Elliptical Cream-and-Gold Marble Civic Rotunda + Red Velvet Runner
  //    + Raised 2F North Civic Balcony & Council Stage via Twin Grand Staircases!
  // ===========================================================================
  PI.registerInterior(
    'town_hall',
    {
      zhName: '小马谷市政厅',
      enName: 'Ponyville Town Hall',
      icon: '🏛️',
      color: '#e6b84c',
      shadowTint: 'rgba(72, 24, 58, 0.30)',
      ambientDim: 0.45,
      subtitle: '小马谷大理石议政圆厅、丝绒红毯与双楼梯二楼市政主席台'
    },
    {
      w: 680,
      h: 540,
      stairX: 162,
      voidBg: '#241422',
      spawn: { x: 340, y: 452 },
      exitZone: { x: 340, y: 498, r: 28 },
      walkShapes: [
        // 1F: Grand Elliptical Civic Rotunda
        { kind: 'ellipse', cx: 340, cy: 368, rx: 264, ry: 132 },
        // 1F: South Ceremonial Double-Door Vestibule
        { kind: 'rect', x0: 310, y0: 482, x1: 370, y1: 514 },
        // 1F -> 2F: West Grand Staircase Passage (overlaps cleanly into 1F rotunda!)
        { kind: 'rect', x0: 132, y0: 158, x1: 192, y1: 298 },
        // 1F -> 2F: East Grand Staircase Passage (overlaps cleanly into 1F rotunda!)
        { kind: 'rect', x0: 488, y0: 158, x1: 548, y1: 298 },
        // 2F: Raised North Civic Balcony & Council Stage
        { kind: 'rect', x0: 112, y0: 92, x1: 568, y1: 174 }
      ],
      minimapLinks: [
        { x: 140, y: 174, w: 44, h: 66 },
        { x: 496, y: 174, w: 44, h: 66 }
      ],
      resolveZone(x, y) {
        if (y <= 178) return { id: 'town_hall_balcony', icon: '🎤', name: '小马谷市政厅 · 二楼市政主席台与议事廊' };
        if (y < 248 && (x <= 200 || x >= 480)) return { id: 'town_hall_stairs', icon: '🪜', name: '小马谷市政厅 · 双翼仪仗大理石阶梯' };
        return { id: 'town_hall_rotunda', icon: '🏛️', name: '小马谷市政厅 · 一楼金色大理石圆厅' };
      },
      decals: [
        { key: 'stairs_wood_up', x: 162, y: 236 },
        { key: 'stairs_wood_up', x: 518, y: 236 },
        { key: 'door_mat_exit', x: 340, y: 498 }
      ],
      props: [
        // 2F Raised North Civic Balcony & Council Stage
        { key: 'th_banner_stand', x: 146, y: 114, label: '太阳公主仪仗锦旗' },
        { key: 'th_pillar_marble', x: 206, y: 116, label: '雕花大理石立柱' },
        { key: 'th_archive_desk', x: 268, y: 120, label: '小马谷建镇宪章档案桌' },
        { key: 'th_podium', x: 340, y: 134, label: '市长议政演讲台' },
        { key: 'th_archive_desk', x: 412, y: 120, label: '节庆公告书记桌' },
        { key: 'th_pillar_marble', x: 474, y: 116, label: '雕花大理石立柱' },
        { key: 'th_banner_stand', x: 534, y: 114, label: '小马谷徽章锦旗' },
        { key: 'lamp_floor_warm', x: 124, y: 158 },
        { key: 'lamp_floor_warm', x: 556, y: 158 },

        // 1F Grand Marble Civic Rotunda
        { key: 'th_banner_stand', x: 222, y: 274, label: '庆典立旗' },
        { key: 'th_velvet_rope', x: 274, y: 274, label: '紫红丝绒礼宾护栏' },
        { key: 'th_velvet_rope', x: 406, y: 274, label: '紫红丝绒礼宾护栏' },
        { key: 'th_banner_stand', x: 458, y: 274, label: '庆典立旗' },
        { key: 'th_pillar_marble', x: 132, y: 318, label: '西翼大圆厅石柱' },
        { key: 'th_pillar_marble', x: 548, y: 318, label: '东翼大圆厅石柱' },
        { key: 'th_pillar_marble', x: 152, y: 422, label: '西南大圆厅石柱' },
        { key: 'th_pillar_marble', x: 528, y: 422, label: '东南大圆厅石柱' },
        // 4 Stately Council Benches (8 seats!) flanking the ceremonial velvet runner
        { key: 'th_council_bench', x: 224, y: 338, label: '西排前席公民长椅' },
        { key: 'th_council_bench', x: 224, y: 404, label: '西排后席公民长椅' },
        { key: 'th_council_bench', x: 456, y: 338, label: '东排前席公民长椅' },
        { key: 'th_council_bench', x: 456, y: 404, label: '东排后席公民长椅' },
        { key: 'lamp_floor_warm', x: 102, y: 370 },
        { key: 'lamp_floor_warm', x: 578, y: 370 },
        { key: 'potted_fern', x: 266, y: 468 },
        { key: 'potted_fern', x: 414, y: 468 }
      ],
      roomLights: [
        { x: 340, y: 358, r: 130, color: '255, 232, 178', strength: 0.72, flicker: false },
        { x: 340, y: 128, r: 108, color: '255, 224, 152', strength: 0.74, flicker: false },
        { x: 162, y: 204, r: 64, color: '255, 214, 148', strength: 0.56, flicker: false },
        { x: 518, y: 204, r: 64, color: '255, 214, 148', strength: 0.56, flicker: false }
      ],
      interactables: [
        {
          id: 'th_podium', x: 340, y: 140, r: 48,
          label: '市长议政演讲台', icon: '🎤',
          bubble: '清清嗓子登上主席台：“欢迎各位小马居民参加小马谷一年一度的夏日庆典大会！”🏛️✨',
          fxKind: 'confetti', fxColor: '#ffd859'
        },
        {
          id: 'th_archive_desk', x: 268, y: 126, r: 44,
          label: '小马谷建镇宪章档案桌', icon: '📜',
          bubble: '翻开烫金封面的《小马谷建镇志》，里面记录着苹果家族奠基与冬日大扫除的光荣传统！📜📖',
          fxKind: 'sparkle', fxColor: '#ffe07d', pickupItem: 'book'
        },
        {
          id: 'th_banner_stand', x: 146, y: 120, r: 42,
          label: '太阳公主仪仗锦旗', icon: '☀️',
          bubble: '金丝绣成的太阳双骏旗在拱窗阳光下熠熠生辉！☀️🏛️',
          fxKind: 'sparkle', fxColor: '#ffcf5c'
        }
      ],
      residents: []
    },
    function bakeTownHall(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      const RCX = 340, RCY = 368, RRX = 268, RRY = 136;
      pb.rect(0, 0, W, H, '#241422');

      // Monumental gabled civic cupola crest crowning 2F Balcony
      for (let i = 0; i < 16; i++) {
        pb.rect(340 - i * 2, 12 + i, i * 4 + 1, 1, i < 3 ? '#ffd859' : '#8c335e');
      }
      pb.ellipse(340, 22, 7, 7, '#fff4cf');
      pb.ellipse(340, 22, 5, 5, '#e6b83e');
      pb.rect(339, 18, 2, 5, '#471a33');
      pb.rect(340, 21, 4, 1, '#471a33');

      // Outer Curved Civic Rotunda Drum Shell
      for (let y = 196; y <= 520; y++) {
        for (let x = 50; x <= 630; x++) {
          const dx = (x - RCX) / (RRX + 18);
          const dy = (y - (RCY - 6)) / (RRY + 20);
          const d = Math.hypot(dx, dy);
          if (d <= 1.0) {
            let col = '#8c426a';
            if (d > 0.965) col = '#2e1022';
            else if (d > 0.91) col = '#5c2646';
            else if (d > 0.87) col = '#e6b84c';
            pb.set(x, y, col);
          }
        }
      }

      // Curved Cream-and-Gold Rotunda North Shoulder Walls
      const inRotWall = (x, y) =>
        inEllipse(x, y, RCX, RCY - 16, RRX + 4, RRY + 16) && !inEllipse(x, y, RCX, RCY, RRX, RRY);
      fillStripedWall(pb, 64, 210, 616, 368, 18, '#faf2e1', '#f0e2c7', inRotWall);

      // 1F Grand Cream-and-Gold Diamond Marble Floor
      const in1F = (x, y) =>
        inEllipse(x, y, RCX, RCY, RRX, RRY) ||
        (x >= 310 && x <= 370 && y >= 480 && y <= 516) ||
        (x >= 132 && x <= 192 && y >= 200 && y <= 298) ||
        (x >= 488 && x <= 548 && y >= 200 && y <= 298);
      fillDiamondMarble(pb, 68, 220, 612, 516, 20, '#faf3e3', '#ebdcb9', '#c9b385', '#ffffff', '#f5e8cc', '#e6b83e', in1F);

      // Inlaid Golden Civic Sunburst Ring & Rim around Rotunda Floor
      for (let deg = 0; deg < 360; deg += 0.5) {
        const a = (deg * Math.PI) / 180;
        const r1x = Math.round(RCX + Math.cos(a) * (RRX - 7));
        const r1y = Math.round(RCY + Math.sin(a) * (RRY - 5));
        const r2x = Math.round(RCX + Math.cos(a) * 86);
        const r2y = Math.round(RCY + Math.sin(a) * 44);
        if (in1F(r1x, r1y)) pb.set(r1x, r1y, '#d9a432');
        if (in1F(r2x, r2y)) pb.set(r2x, r2y, '#e6b83e');
      }
      // Ceremonial Crimson Velvet Carpet Runner from Front Door to North Stage!
      fillVelvetCarpet(pb, 300, 224, 380, 498, '#9e2645', '#c23659', '#701830', '#ffd859', '#4a1020');

      // 2F Raised North Civic Balcony & Council Stage (x: 108..572, y: 34..174)
      bevelBox(pb, 100, 28, 480, 8, '#ffe899', '#d9a432', '#6e4c10');
      for (const sx of [100, 572]) {
        bevelBox(pb, sx, 34, 8, 144, '#ebd4a6', '#b88b52', '#5c3c1b');
      }
      fillStripedWall(pb, 108, 36, 572, 92, 16, '#fff8e8', '#f2e4c8');
      drawWainscot(pb, 108, 72, 572, 92, {
        railHi: '#ffe899', railSh: '#7d4d25', hi: '#d9b589', mid: '#b88b58', sh: '#78502a', baseHi: '#e6b83e'
      });
      const thWin = { hi: '#fff2a6', mid: '#d9a432', sh: '#8c6115', out: '#42280c' };
      drawArchedWindow(pb, 184, 42, 16, 38, thWin, 'stained', windowRects, 96);
      drawArchedWindow(pb, 340, 40, 18, 40, thWin, 'stained', windowRects, 96);
      drawArchedWindow(pb, 496, 42, 16, 38, thWin, 'stained', windowRects, 96);

      // 2F Polished Cream-Gold Marble Stage Floor + Velvet Council Carpet
      fillDiamondMarble(pb, 108, 92, 572, 174, 16, '#faf3e3', '#ebdcb9', '#c9b385', '#ffffff', '#f5e8cc', '#e6b83e');
      fillVelvetCarpet(pb, 228, 104, 452, 162, '#9e2645', '#c23659', '#701830', '#ffd859', '#4a1020');

      // Twin-Staircase Civic Balustrade Divider (y: 174..224, stairs at x=162 & x=518!)
      drawTwinStairBalustrade(pb, 108, 572, 174, 224, [162, 518], {
        railOut: '#3d192b', railHi: '#fff2ad', railMid: '#e0ae38', railSh: '#8f6517',
        balBg: '#4d1e38', balHi: '#fffaf0', balMid: '#e8d7bc', balSh: '#b09a7a',
        beamHi: '#fff4d4', beamMid: '#d9c096', beamSh: '#8f744c',
        wallStyle: 'striped', wallA: '#fff8e8', wallB: '#f2e4c8',
        wainscot: { railHi: '#ffe899', railSh: '#7d4d25', hi: '#d9b589', mid: '#b88b58', sh: '#78502a' },
        postHi: '#fff2ad', postMid: '#e0ae38', postSh: '#8f6517', finial: '#ffd859',
        stairWellBg: '#5c2642'
      });

      // Welcoming South Ceremonial Door Opening (x=340)
      drawDoorOpening(pb, 340, 502, 522, {
        frameOut: '#301122', frameHi: '#ffe899', frameMid: '#d4a030', frameSh: '#7d5614',
        threshHi: '#fff8e6', threshMid: '#e6c88a', stepOut: '#d9c39c', finial: '#ffd859'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 108, 92, 464, 5, 'rgba(96, 36, 68, 0.20)', 'rgba(96, 36, 68, 0.09)');
      paintMultiplyRect(ctx, 186, 224, 308, 6, 'rgba(96, 36, 68, 0.22)', 'rgba(96, 36, 68, 0.10)');
      paintMultiplyEllipseWallArc(ctx, RCX, RCY, RRX, RRY, 'rgba(96, 36, 68, 0.20)', 'rgba(96, 36, 68, 0.09)');
    }
  );

  // ===========================================================================
  // 2. SWEET APPLE ACRES BARN — 甜苹果大红谷仓 (700 x 520)
  //    Cathedral Red-Timber Barn + West & East Raised Haylofts + Catwalk Bridge
  // ===========================================================================
  PI.registerInterior(
    'saa_barn',
    {
      zhName: '甜苹果大红谷仓',
      enName: 'Sweet Apple Acres Barn',
      icon: '🏚️',
      color: '#d94836',
      shadowTint: 'rgba(84, 34, 10, 0.32)',
      ambientDim: 0.46,
      subtitle: '苹果家族的大红木梁谷仓、东西双干草阁楼与苹果酒酿造坊'
    },
    {
      w: 700,
      h: 520,
      stairX: 132,
      voidBg: '#26140c',
      spawn: { x: 350, y: 428 },
      exitZone: { x: 350, y: 474, r: 28 },
      walkShapes: [
        // 1F: Cathedral Red-Timber Main Barn Hall
        { kind: 'rect', x0: 44, y0: 224, x1: 656, y1: 464 },
        // 1F: South Wide Barn-Door Entry Alcove
        { kind: 'rect', x0: 318, y0: 452, x1: 382, y1: 490 },
        // 2F: West Raised Timber Hayloft
        { kind: 'rect', x0: 44, y0: 88, x1: 268, y1: 172 },
        // 2F: East Raised Timber Hayloft
        { kind: 'rect', x0: 432, y0: 88, x1: 656, y1: 172 },
        // 2F: Walkable Wooden Catwalk Bridge linking West & East Haylofts!
        { kind: 'rect', x0: 254, y0: 98, x1: 446, y1: 152 },
        // 1F -> 2F: West Sturdy Barn Stairs
        { kind: 'rect', x0: 102, y0: 158, x1: 162, y1: 242 },
        // 1F -> 2F: East Sturdy Barn Stairs
        { kind: 'rect', x0: 538, y0: 158, x1: 598, y1: 242 }
      ],
      minimapLinks: [
        { x: 110, y: 170, w: 44, h: 64 },
        { x: 546, y: 170, w: 44, h: 64 },
        { x: 266, y: 104, w: 168, h: 42 }
      ],
      resolveZone(x, y) {
        if (y <= 176 && x >= 266 && x <= 434) return { id: 'saa_barn_catwalk', icon: '🌉', name: '甜苹果大红谷仓 · 高空木梁天桥' };
        if (y <= 176 && x < 266) return { id: 'saa_barn_west_loft', icon: '🌾', name: '甜苹果大红谷仓 · 西侧干草阁楼' };
        if (y <= 176 && x > 434) return { id: 'saa_barn_east_loft', icon: '🌾', name: '甜苹果大红谷仓 · 东侧干草阁楼' };
        if (y < 224) return { id: 'saa_barn_stairs', icon: '🪜', name: '甜苹果大红谷仓 · 阁楼木梯' };
        return { id: 'saa_barn_hall', icon: '🍎', name: '甜苹果大红谷仓 · 一楼丰收与酿酒大厅' };
      },
      decals: [
        { key: 'stairs_wood_up', x: 132, y: 234 },
        { key: 'stairs_wood_up', x: 568, y: 234 },
        { key: 'door_mat_exit', x: 350, y: 474 }
      ],
      props: [
        // 2F West Hayloft
        { key: 'barn_hay_stack', x: 84, y: 118, label: '高堆金黄干草垛' },
        { key: 'barn_hay_bale', x: 168, y: 120, label: '暖烘烘干草捆' },
        { key: 'barn_grain_sacks', x: 228, y: 118, label: '丰收燕麦麻袋' },
        { key: 'lamp_floor_warm', x: 62, y: 158 },
        // 2F East Hayloft
        { key: 'barn_hay_bale', x: 472, y: 120, label: '干草歇脚捆' },
        { key: 'barn_hay_bale', x: 534, y: 120, label: '干草歇脚捆' },
        { key: 'barn_hay_stack', x: 616, y: 118, label: '东阁楼干草垛' },
        { key: 'lamp_floor_warm', x: 638, y: 158 },

        // 1F Main Cathedral Barn Hall
        { key: 'barn_cider_vat', x: 248, y: 266, label: '甜苹果园鲜榨苹果酒大缸' },
        { key: 'aj_cider_barrels', x: 334, y: 266, label: '橡木苹果酒桶' },
        { key: 'aj_cider_barrels', x: 414, y: 266, label: '陈酿苹果酒桶' },
        { key: 'barn_tool_rack', x: 492, y: 254, label: '果园农具挂架' },
        { key: 'barn_workbench', x: 96, y: 342, label: '谷仓木工修理台' },
        { key: 'barn_apple_wagon', x: 248, y: 368, label: '满载红苹果的丰收马车' },
        { key: 'barn_hay_stack', x: 594, y: 344, label: '干草储藏垛' },
        { key: 'barn_hay_bale', x: 512, y: 374, label: '谷仓干草坐垫' },
        { key: 'barn_hay_bale', x: 512, y: 428, label: '谷仓干草坐垫' },
        { key: 'barn_grain_sacks', x: 94, y: 438, label: '饱满谷物袋' },
        { key: 'barn_hay_bale', x: 184, y: 438, label: '门边干草捆' },
        { key: 'lamp_floor_warm', x: 636, y: 444 }
      ],
      roomLights: [
        { x: 350, y: 336, r: 136, color: '255, 212, 138', strength: 0.72, flicker: false },
        { x: 156, y: 128, r: 86, color: '255, 206, 132', strength: 0.64, flicker: false },
        { x: 544, y: 128, r: 86, color: '255, 206, 132', strength: 0.64, flicker: false }
      ],
      interactables: [
        {
          id: 'barn_cider_vat', x: 248, y: 274, r: 48,
          label: '鲜榨苹果酒大缸', icon: '🍺',
          bubble: '拧开铜龙头接满一大杯冒泡的甜苹果酒，顺手拿了一颗脆甜红苹果！🍎🍺',
          fxKind: 'sparkle', fxColor: '#ffb84d', pickupItem: 'apple'
        },
        {
          id: 'barn_apple_wagon', x: 248, y: 374, r: 52,
          label: '丰收红苹果马车', icon: '🍎',
          bubble: '车斗里堆成小山的扎普苹果与蜜脆苹果散发着清甜果香！🍎✨',
          fxKind: 'sparkle', fxColor: '#ff5c5c', pickupItem: 'apple'
        },
        {
          id: 'barn_workbench', x: 96, y: 350, r: 46,
          label: '谷仓木工修理台', icon: '🔨',
          bubble: '麦托什刚把马车轮轴刨得光洁如新，台上还摆着谷仓翻新蓝图！🔨🪵',
          fxKind: 'sparkle', fxColor: '#e6b85c'
        }
      ],
      residents: [
        { charId: 'big_mcintosh', x: 430, y: 356, facingRight: false, homeZoneName: '甜苹果大红谷仓 · 一楼丰收与酿酒大厅' }
      ]
    },
    function bakeSaaBarn(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      const barnPlanks = {
        p1: '#d9a468', p2: '#cc9458', p3: '#bf874c',
        hi: '#ebb980', sh: '#a36e38', seam: '#754820', grain: '#b0783f', peg: '#593315'
      };
      const loftPlanks = {
        p1: '#cfa065', p2: '#c29055', p3: '#b58248',
        hi: '#e3b57b', sh: '#946534', seam: '#6b421c', grain: '#a3713c', peg: '#523012'
      };
      pb.rect(0, 0, W, H, '#26140c');

      // Red Gambrel Barn Roof Peak & Hay-Pulley Hoist Beam at Top Center
      bevelBox(pb, 34, 24, 632, 10, '#fff2db', '#c93a2e', '#5e1712');
      pb.rect(334, 14, 32, 14, '#7d4b26');
      pb.rect(348, 22, 4, 20, '#d9b56c'); // hoist pulley rope

      // North Red Barn Wall across whole cathedral width (x: 42..658, y: 34..88)
      fillRedBarnWall(pb, 42, 34, 658, 88, 37);
      // White X-braced crossbeams on north gable wall!
      drawBarnXBrace(pb, 56, 38, 64, 46);
      drawBarnXBrace(pb, 580, 38, 64, 46);
      const barnWin = { hi: '#fff5e0', mid: '#e8d4b5', sh: '#9e8462', out: '#4d1912' };
      drawArchedWindow(pb, 184, 42, 15, 34, barnWin, 'clear', windowRects, 94);
      drawArchedWindow(pb, 350, 40, 18, 36, barnWin, 'clear', windowRects, 102);
      drawArchedWindow(pb, 516, 42, 15, 34, barnWin, 'clear', windowRects, 94);

      // Central open cathedral wall backdrop visible beneath the catwalk bridge (x: 268..432, y: 88..224)
      fillRedBarnWall(pb, 268, 88, 432, 224, 53);
      drawBarnXBrace(pb, 298, 158, 104, 58);

      // 2F West & East Raised Timber Hayloft Floors (y: 88..172)
      fillWoodPlanks(pb, 42, 88, 268, 172, loftPlanks, 8, 23);
      fillWoodPlanks(pb, 432, 88, 658, 172, loftPlanks, 8, 29);
      // 2F Central Walkable Wooden Catwalk Bridge (x: 264..436, y: 98..152)
      fillWoodPlanks(pb, 264, 98, 436, 152, barnPlanks, 7, 41);
      // Catwalk top & bottom guardrails
      pb.rect(268, 95, 164, 4, '#a66b38'); pb.rect(268, 95, 164, 1, '#e6b87d');
      pb.rect(268, 150, 164, 5, '#8c5429'); pb.rect(268, 150, 164, 1, '#e6b87d');
      for (let x = 278; x < 428; x += 16) {
        pb.rect(x, 154, 3, 6, '#5e3416');
      }

      // 1F Cathedral Barn Plank Floor (x: 42..658, y: 224..468) + Golden Scattered Straw Flecks!
      fillWoodPlanks(pb, 42, 224, 658, 468, barnPlanks, 10, 71);
      for (let i = 0; i < 160; i++) {
        const sx = 54 + Math.floor(hash2(i, 3, 911) * 590);
        const sy = 236 + Math.floor(hash2(i, 9, 919) * 222);
        const len = 3 + (i % 4);
        pb.rect(sx, sy, len, 1, (i & 1) ? '#f5d469' : '#e0b143');
      }

      // West & East Hayloft Balustrades (y: 172..224, stairs at x=132 & x=568!)
      const loftBalPal = {
        railOut: '#33140b', railHi: '#e6b57c', railMid: '#ab703b', railSh: '#633a18',
        balBg: '#421d14', balHi: '#dea76c', balMid: '#9c6232', balSh: '#593315',
        beamHi: '#d49d63', beamMid: '#8a5228', beamSh: '#4d2810',
        wallStyle: 'solid', wallA: '#9e2e26',
        wainscot: { railHi: '#e6c89e', railSh: '#592318', hi: '#b57b47', mid: '#8a552a', sh: '#543015' },
        postHi: '#e6b57c', postMid: '#a36836', postSh: '#5c3416', finial: '#e63e45',
        stairWellBg: '#4a2514'
      };
      drawBalustradeSpan(pb, 42, 268, 172, 224, 132, loftBalPal);
      drawBalustradeSpan(pb, 432, 658, 172, 224, 568, loftBalPal);

      // Heavy vertical support posts under the two haylofts
      for (const px of [262, 430]) {
        bevelBox(pb, px, 172, 8, 52, '#d49d63', '#8c552a', '#4a2811');
      }

      // Outer Red-and-White Trimmed Barn Frame + Wide South Barn Door Opening (x=350)
      bevelBox(pb, 34, 34, 8, 448, '#e35549', '#a62c24', '#521410');
      bevelBox(pb, 658, 34, 8, 448, '#e35549', '#a62c24', '#521410');
      for (const [x0, x1] of [[34, 322], [378, 666]]) {
        pb.rect(x0, 466, x1 - x0, 18, '#a62c24');
        pb.rect(x0, 466, x1 - x0, 2, '#fff5e0');
        pb.rect(x0, 468, x1 - x0, 1, '#47120e');
        pb.rect(x0, 482, x1 - x0, 2, '#521410');
      }
      drawDoorOpening(pb, 350, 466, 488, {
        frameOut: '#3b100c', frameHi: '#fff5e0', frameMid: '#d9c2a3', frameSh: '#8c6d4a',
        threshHi: '#f0d4a8', threshMid: '#c48f56', stepOut: '#d4be98', finial: '#e63e45'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 42, 88, 226, 5, 'rgba(92, 34, 12, 0.24)', 'rgba(92, 34, 12, 0.11)');
      paintMultiplyRect(ctx, 432, 88, 226, 5, 'rgba(92, 34, 12, 0.24)', 'rgba(92, 34, 12, 0.11)');
      paintMultiplyRect(ctx, 42, 224, 616, 7, 'rgba(92, 34, 12, 0.24)', 'rgba(92, 34, 12, 0.11)');
    }
  );

  // ===========================================================================
  // 3. SWEET APPLE GRAIN SILO — 谷物筒仓 (500 x 540)
  //    Tall Circular Stone-and-Timber Cylindrical 1F Chamber + Upper Circular
  //    2F Grain-Chute Loft via Curved Side Oak Staircase!
  // ===========================================================================
  PI.registerInterior(
    'saa_silo',
    {
      zhName: '谷物筒仓',
      enName: 'Sweet Apple Grain Silo',
      icon: '🌾',
      color: '#d99a42',
      shadowTint: 'rgba(74, 42, 18, 0.32)',
      ambientDim: 0.48,
      subtitle: '圆柱形石砌储粮筒仓、橡木侧梯与二楼高架出粮漏斗平台'
    },
    {
      w: 500,
      h: 540,
      stairX: 144,
      voidBg: '#1f1610',
      spawn: { x: 250, y: 444 },
      exitZone: { x: 250, y: 490, r: 28 },
      walkShapes: [
        // 1F: Circular Cylindrical Stone Silo Chamber
        { kind: 'ellipse', cx: 250, cy: 368, rx: 168, ry: 114 },
        // 1F: South Silo Entry Alcove
        { kind: 'rect', x0: 220, y0: 468, x1: 280, y1: 506 },
        // 1F -> 2F: Curved Side Oak Staircase Passage
        { kind: 'rect', x0: 114, y0: 174, x1: 174, y1: 296 },
        // 2F: Upper Circular Grain-Chute Loft
        { kind: 'ellipse', cx: 250, cy: 138, rx: 146, ry: 72 }
      ],
      minimapLinks: [
        { x: 122, y: 204, w: 44, h: 68 }
      ],
      resolveZone(x, y) {
        if (y <= 212) return { id: 'saa_silo_loft', icon: '⚙️', name: '谷物筒仓 · 二楼圆形出粮漏斗平台' };
        if (y < 266 && x <= 184) return { id: 'saa_silo_stairs', icon: '🪜', name: '谷物筒仓 · 贴壁橡木盘梯' };
        return { id: 'saa_silo_chamber', icon: '🌾', name: '谷物筒仓 · 一楼圆形石砌储粮室' };
      },
      decals: [
        { key: 'stairs_wood_up', x: 144, y: 274 },
        { key: 'door_mat_exit', x: 250, y: 490 }
      ],
      props: [
        // 2F Upper Circular Grain-Chute Loft
        { key: 'barn_grain_chute', x: 254, y: 126, label: '高架出粮大漏斗' },
        { key: 'barn_grain_sacks', x: 326, y: 146, label: '顶层麦粒储袋' },
        { key: 'barn_hay_bale', x: 194, y: 152, label: '二楼休息草捆' },
        { key: 'lamp_floor_warm', x: 356, y: 136 },

        // 1F Main Circular Silo Chamber
        { key: 'barn_grain_chute', x: 250, y: 312, label: '底层谷物装袋闸口' },
        { key: 'barn_tool_rack', x: 326, y: 306, label: '谷铲与检修工具架' },
        { key: 'barn_grain_sacks', x: 184, y: 358, label: '金黄小麦麻袋' },
        { key: 'barn_grain_sacks', x: 320, y: 358, label: '甜燕麦麻袋' },
        { key: 'barn_grain_sacks', x: 356, y: 406, label: '玉米谷袋' },
        { key: 'barn_hay_bale', x: 154, y: 412, label: '筒仓歇脚干草捆' },
        { key: 'barn_hay_bale', x: 308, y: 434, label: '储粮室干草捆' },
        { key: 'lamp_floor_warm', x: 112, y: 368 },
        { key: 'lamp_floor_warm', x: 388, y: 368 }
      ],
      roomLights: [
        { x: 250, y: 364, r: 118, color: '255, 218, 146', strength: 0.70, flicker: false },
        { x: 250, y: 138, r: 96, color: '255, 224, 158', strength: 0.68, flicker: false }
      ],
      interactables: [
        {
          id: 'silo_chute_1f', x: 250, y: 320, r: 46,
          label: '底层出粮漏斗摇柄', icon: '🌾',
          bubble: '咔嗒转动铁摇柄，金灿灿的小马谷优质燕麦哗啦啦灌满麻袋！🌾⚙️',
          fxKind: 'sparkle', fxColor: '#ffd866'
        },
        {
          id: 'silo_chute_2f', x: 254, y: 134, r: 44,
          label: '顶层进料观察斗', icon: '⚙️',
          bubble: '从二楼圆形平台俯瞰整个石砌筒仓，空气里满是温暖烘焙般的麦香！🌾✨',
          fxKind: 'sparkle', fxColor: '#ffcf66'
        },
        {
          id: 'silo_sacks', x: 320, y: 364, r: 42,
          label: '甜燕麦麻袋堆', icon: '🛍️',
          bubble: '鼓囊囊的优质燕麦袋，都是明天送去干草咖啡馆和方糖角落的新鲜食材！🌾',
          fxKind: 'sparkle', fxColor: '#f5c762'
        }
      ],
      residents: []
    },
    function bakeSaaSilo(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      const oakPal = {
        p1: '#cca06a', p2: '#bf915c', p3: '#b0824f',
        hi: '#e0b580', sh: '#916638', seam: '#664320', grain: '#9e7242', peg: '#4d3015'
      };
      pb.rect(0, 0, W, H, '#1f1610');

      // Domed galvanized-steel silo cap silhouette above 2F Loft
      for (let y = 12; y <= 52; y++) {
        for (let x = 90; x <= 410; x++) {
          const dx = (x - 250) / 160, dy = (y - 52) / 40;
          if (dx * dx + dy * dy <= 1.0) {
            const seam = ((Math.abs(x - 250) % 34) === 0);
            pb.set(x, y, seam ? '#59504a' : (dy < -0.55 ? '#b8b0a6' : '#8c837a'));
          }
        }
      }
      bevelBox(pb, 238, 6, 24, 10, '#d4cbc0', '#968d83', '#524b45');

      // Outer Stone Cylinder Shell wrapping 2F Loft + Stair Shaft + 1F Chamber
      for (let y = 52; y <= 506; y++) {
        for (let x = 62; x <= 438; x++) {
          const in2F = inEllipse(x, y, 250, 134, 166, 90);
          const in1F = inEllipse(x, y, 250, 364, 188, 134);
          const inMid = (x >= 96 && x <= 404 && y >= 150 && y <= 340);
          if (!in2F && !in1F && !inMid) continue;
          const isOuter =
            (in2F && !inEllipse(x, y, 250, 134, 158, 84)) ||
            (in1F && !inEllipse(x, y, 250, 364, 180, 127));
          pb.set(x, y, isOuter ? '#3b3028' : '#736558');
        }
      }

      // Riveted iron hoop bands around the cylindrical middle masonry
      for (const hy of [224, 244]) {
        pb.rect(98, hy, 304, 4, '#474240');
        pb.rect(98, hy, 304, 1, '#857d78');
        for (let rx = 112; rx < 394; rx += 22) pb.set(rx, hy + 2, '#b8b0a8');
      }

      // 2F Curved Stone Masonry Wall (above 2F circular floor)
      fillSiloStoneWall(pb, 96, 50, 404, 146, (x, y) =>
        inEllipse(x, y, 250, 122, 154, 76) && !inEllipse(x, y, 250, 138, 148, 72), 109);
      const siloWin = { hi: '#d9c4a6', mid: '#9e8260', sh: '#5e4932', out: '#2e2217' };
      drawArchedWindow(pb, 194, 58, 10, 22, siloWin, 'clear', windowRects, 118);
      drawArchedWindow(pb, 306, 58, 10, 22, siloWin, 'clear', windowRects, 118);

      // 2F Circular Plank Loft Floor
      fillWoodPlanks(pb, 100, 64, 400, 214, oakPal, 8, 43, (x, y) =>
        inEllipse(x, y, 250, 138, 148, 72) || (x >= 114 && x <= 174 && y >= 174 && y <= 216));

      // 1F Curved Stone Masonry Wall (y: 214..368 around northern arc of 1F cylinder)
      fillSiloStoneWall(pb, 76, 214, 424, 368, (x, y) =>
        inEllipse(x, y, 250, 352, 176, 126) && !inEllipse(x, y, 250, 368, 170, 116), 137);
      // Loft Rim Balustrade across 2F south arc (x: 112..388, y: 204..228, open at stairX=144!)
      drawBalustradeSpan(pb, 112, 388, 204, 242, 144, {
        railOut: '#2b1b10', railHi: '#e0b57e', railMid: '#a36e3b', railSh: '#5c3818',
        balBg: '#36271d', balHi: '#d4a36a', balMid: '#8f5d2e', balSh: '#4f3014',
        beamHi: '#c7955e', beamMid: '#805228', beamSh: '#472b12',
        wallStyle: 'solid', wallA: '#8c7d6e',
        postHi: '#e0b57e', postMid: '#a36e3b', postSh: '#5c3818', finial: '#e6b83e',
        stairWellBg: '#422c1b'
      });
      // Paint authentic curved stone-block masonry courses across the wall band below the 2F balcony beam!
      fillSiloStoneWall(pb, 168, 221, 388, 244, null, 163);

      // 1F Circular Plank Floor + Scattered Golden Grain Flecks!
      const in1F = (x, y) =>
        inEllipse(x, y, 250, 368, 170, 116) ||
        (x >= 114 && x <= 174 && y >= 232 && y <= 300) ||
        (x >= 220 && x <= 280 && y >= 464 && y <= 506);
      fillWoodPlanks(pb, 76, 232, 424, 506, oakPal, 9, 89, in1F);
      for (let i = 0; i < 120; i++) {
        const gx = 100 + Math.floor(hash2(i, 5, 733) * 300);
        const gy = 274 + Math.floor(hash2(i, 11, 739) * 192);
        if (in1F(gx, gy)) pb.rect(gx, gy, 2, 1, (i & 1) ? '#ffe066' : '#e6b23e');
      }

      // South Silo Door Opening (x=250)
      drawDoorOpening(pb, 250, 492, 514, {
        frameOut: '#2b1c12', frameHi: '#d4a36a', frameMid: '#8f5d2e', frameSh: '#4f3014',
        threshHi: '#ebd09e', threshMid: '#ba8c56', stepOut: '#c9b597', finial: '#e6b83e'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyEllipseWallArc(ctx, 250, 138, 148, 72, 'rgba(78, 44, 18, 0.24)', 'rgba(78, 44, 18, 0.10)');
      paintMultiplyEllipseWallArc(ctx, 250, 368, 170, 116, 'rgba(78, 44, 18, 0.24)', 'rgba(78, 44, 18, 0.11)');
    }
  );

  // ===========================================================================
  // 4. CMC CLUBHOUSE — 童子军树屋 (600 x 480)
  //    Elevated Honey-Pine Apple-Tree Clubhouse + Live Sky & Apple Canopy +
  //    Protruding South-East Open-Air Lookout Deck!
  // ===========================================================================
  PI.registerInterior(
    'cmc_clubhouse',
    {
      zhName: '童子军树屋',
      enName: 'Cutie Mark Crusaders Clubhouse',
      icon: '🛡️',
      color: '#e85d75',
      shadowTint: 'rgba(66, 36, 12, 0.30)',
      ambientDim: 0.56,
      subtitle: '甜苹果树冠上的可爱军团秘密树屋基地与东南露天观景木露台'
    },
    {
      w: 600,
      h: 480,
      stairX: 244,
      voidBg: '#1c2614',
      skyRects: [{ x: 0, y: 0, w: 600, h: 480 }],
      spawn: { x: 244, y: 350 },
      exitZone: { x: 244, y: 396, r: 28 },
      walkShapes: [
        // Main Elevated Honey-Pine Treehouse Hall
        { kind: 'rect', x0: 90, y0: 120, x1: 424, y1: 374 },
        // Rounded West Treehouse Alcove Bulge
        { kind: 'ellipse', cx: 136, cy: 248, rx: 68, ry: 116 },
        // South Rope-Porch Entry Alcove
        { kind: 'rect', x0: 214, y0: 364, x1: 274, y1: 414 },
        // Hall -> SE Lookout Deck Archway
        { kind: 'rect', x0: 408, y0: 262, x1: 458, y1: 336 },
        // Protruding South-East Open-Air Lookout Deck!
        { kind: 'rect', x0: 438, y0: 236, x1: 548, y1: 368 }
      ],
      minimapLinks: [
        { x: 422, y: 266, w: 22, h: 66 }
      ],
      resolveZone(x, y) {
        if (x >= 434) return { id: 'cmc_lookout_deck', icon: '🌿', name: '童子军树屋 · 东南露天树冠观景露台' };
        return { id: 'cmc_main_hall', icon: '🛡️', name: '童子军树屋 · 可爱军团秘密基地大厅' };
      },
      decals: [
        { key: 'cmc_banner_decal', x: 254, y: 88 },
        { key: 'rug_patchwork_apple', x: 250, y: 266 },
        { key: 'door_mat_exit', x: 244, y: 396 }
      ],
      props: [
        // Main Clubhouse Hall
        { key: 'cmc_chalkboard', x: 158, y: 146, label: '可爱标志作战计划黑板' },
        { key: 'cmc_stage_mic', x: 254, y: 154, label: '甜心宝宝练歌舞台麦克风' },
        { key: 'cmc_craft_bench', x: 356, y: 152, label: '苹果丽丽斗篷手工台' },
        { key: 'cmc_toy_chest', x: 108, y: 224, label: '军团道具百宝箱' },
        { key: 'cmc_beanbag_red', x: 204, y: 252, label: '红色可爱军团懒人豆袋' },
        { key: 'cmc_beanbag_purple', x: 296, y: 252, label: '紫色可爱军团懒人豆袋' },
        { key: 'cmc_scooter', x: 126, y: 334, label: '醒目露露的特技滑板车' },
        { key: 'lamp_floor_warm', x: 398, y: 212 },
        { key: 'potted_fern', x: 396, y: 356 },

        // SE Open-Air Lookout Deck
        { key: 'cmc_beanbag_red', x: 504, y: 266, label: '露台看风景豆袋' },
        { key: 'lamp_floor_warm', x: 462, y: 350 },
        { key: 'potted_fern', x: 526, y: 350 }
      ],
      roomLights: [
        { x: 254, y: 246, r: 124, color: '255, 224, 152', strength: 0.72, flicker: false },
        { x: 494, y: 302, r: 78, color: '214, 238, 198', strength: 0.54, flicker: false }
      ],
      interactables: [
        {
          id: 'cmc_chalkboard', x: 158, y: 152, r: 46,
          label: '可爱标志作战黑板', icon: '📋',
          bubble: '黑板上画满了高空跳伞、火箭滑板与合唱团计划：“今天一定能拿到可爱标志！”🛡️✨',
          fxKind: 'sparkle', fxColor: '#ff7096'
        },
        {
          id: 'cmc_scooter', x: 126, y: 340, r: 44,
          label: '醒目露露的滑板车', icon: '🛴',
          bubble: '嗡嗡——！露露给滑板车装上了迷你尾翼，准备从甜苹果坡道腾空起飞！🛴💨',
          fxKind: 'sparkle', fxColor: '#ffaa44'
        },
        {
          id: 'cmc_stage_mic', x: 254, y: 160, r: 44,
          label: '甜心宝宝的舞台麦克风', icon: '🎤',
          bubble: '“We are the Cutie Mark Crusaders~♪”甜心宝宝清脆的高音回荡在树梢！🎵💖',
          fxKind: 'heart', fxColor: '#ff8cc8'
        },
        {
          id: 'cmc_craft_bench', x: 356, y: 158, r: 46,
          label: '苹果丽丽的手工台', icon: '🎨',
          bubble: '桌面堆着金边小红斗篷、木工锤和刚摘来当点心的苹果！🍎🛠️',
          fxKind: 'sparkle', fxColor: '#ffe066', pickupItem: 'apple'
        }
      ],
      residents: [
        { charId: 'apple_bloom', x: 346, y: 204, facingRight: false, homeZoneName: '童子军树屋 · 可爱军团秘密基地大厅' },
        { charId: 'sweetie_belle', x: 254, y: 204, facingRight: true, homeZoneName: '童子军树屋 · 可爱军团秘密基地大厅' },
        { charId: 'scootaloo', x: 184, y: 320, facingRight: true, homeZoneName: '童子军树屋 · 可爱军团秘密基地大厅' }
      ]
    },
    function bakeCmcClubhouse(pb, ctx, layout, windowRects) {
      // Leave surrounding pixels TRANSPARENT so live Day/Dusk/Night Ponyville sky & clouds shine through!
      const pineFloor = {
        p1: '#e6b87a', p2: '#d9a868', p3: '#cc995a',
        hi: '#f5ce96', sh: '#ad7a3e', seam: '#805324', grain: '#bd8a4c', peg: '#633d18'
      };
      const deckFloor = {
        p1: '#d49d63', p2: '#c78f54', p3: '#ba8248',
        hi: '#e6b57c', sh: '#9c6632', seam: '#6e421b', grain: '#ab743d', peg: '#522f12'
      };
      const bark = { hi: '#8c5a34', mid: '#633c1f', sh: '#422512', out: '#241208' };

      // Lush Apple-Tree Canopy Boughs cradling the elevated treehouse!
      const canopy = [
        [72, 92, 54, 34, 11], [164, 52, 68, 30, 17], [284, 48, 72, 30, 23],
        [404, 62, 62, 34, 29], [468, 128, 52, 36, 31], [540, 206, 46, 32, 37],
        [564, 316, 34, 42, 41], [496, 398, 54, 28, 43], [62, 236, 44, 52, 47],
        [82, 368, 52, 34, 53], [362, 404, 56, 26, 59],
        [182, 456, 62, 26, 67], [312, 456, 62, 26, 71]
      ];
      for (let i = 0; i < canopy.length; i++) {
        const [cx, cy, rx, ry, sd] = canopy[i];
        drawOakFoliageCluster(pb, cx, cy, rx, ry, sd);
      }
      // Bright Sweet Apple Acres red apples nestled in the surrounding canopy!
      const apples = [[48, 86], [96, 74], [142, 44], [336, 42], [434, 68], [526, 198], [568, 292], [58, 268], [68, 362], [386, 404]];
      for (let i = 0; i < apples.length; i++) {
        const [ax, ay] = apples[i];
        pb.ellipse(ax, ay, 3, 2.5, '#db2a3a');
        pb.set(ax - 1, ay - 1, '#ff99a4');
        pb.set(ax, ay - 2, '#6ed459');
      }

      // Supporting gnarled apple-tree trunk & boughs beneath the deck
      for (const [bx0, by0, bx1, by1] of [[146, 386, 212, 466], [358, 384, 292, 466], [420, 366, 514, 388]]) {
        for (let s = 0; s <= 20; s++) {
          const t = s / 20;
          const bx = Math.round(bx0 + (bx1 - bx0) * t);
          const by = Math.round(by0 + (by1 - by0) * t);
          pb.ellipse(bx, by, 12, 8, bark.out);
          pb.ellipse(bx, by - 1, 10, 6, bark.mid);
          pb.ellipse(bx - 1, by - 2, 6, 3, bark.hi);
        }
      }

      // Main Treehouse Outer Plank Shell & Rounded West Bay
      for (let y = 114; y <= 386; y++) {
        for (let x = 56; x <= 436; x++) {
          const inMain = (x >= 80 && x <= 434 && y >= 114 && y <= 386);
          const inWest = inEllipse(x, y, 136, 248, 78, 126);
          if (!inMain && !inWest) continue;
          const edge = (inWest && !inEllipse(x, y, 136, 248, 70, 118)) || x <= 84 || x >= 428 || y >= 380;
          pb.set(x, y, edge ? '#4a2811' : '#965c32');
        }
      }

      // Pitched Timber Treehouse Roof Eaves & North Honey-Pine Wall (y: 58..120)
      bevelBox(pb, 78, 52, 356, 10, '#f0be7a', '#b8763c', '#573014');
      fillWoodPlanks(pb, 86, 62, 426, 120, {
        p1: '#deb076', p2: '#d1a064', p3: '#c49154',
        hi: '#f0c892', sh: '#9e6c36', seam: '#73491e', grain: '#b07e43', peg: '#573412'
      }, 9, 17);
      drawWainscot(pb, 86, 100, 426, 120, {
        railHi: '#f5d49c', railSh: '#6b3e1b', hi: '#c98e52', mid: '#a36b36', sh: '#693f1c'
      });
      const cmcWin = { hi: '#ffebb8', mid: '#c48646', sh: '#73471e', out: '#3d210b' };
      drawArchedWindow(pb, 118, 68, 12, 28, cmcWin, 'oak', windowRects, 126);
      drawArchedWindow(pb, 392, 68, 12, 28, cmcWin, 'oak', windowRects, 126);

      // SE Protruding Open-Air Lookout Deck (x: 432..556, y: 230..376)
      fillWoodPlanks(pb, 432, 234, 554, 372, deckFloor, 8, 61);
      // Rustic wooden lookout deck railings on North, East & South edges!
      pb.rect(434, 224, 122, 1, '#3b2112');
      pb.rect(434, 225, 122, 3, '#e3b074');
      pb.rect(434, 228, 122, 2, '#9c6434');
      for (let x = 442; x < 550; x += 12) bevelBox(pb, x, 230, 4, 7, '#d49d63', '#8c572c', '#4d2b12');
      pb.rect(550, 224, 6, 152, '#a36836');
      pb.rect(550, 224, 1, 152, '#3b2112');
      pb.rect(551, 225, 2, 150, '#e3b074');
      pb.rect(555, 224, 1, 152, '#3b2112');
      pb.rect(434, 368, 122, 1, '#3b2112');
      pb.rect(434, 369, 122, 3, '#e3b074');
      pb.rect(434, 372, 122, 4, '#804c24');
      for (const [px, py] of [[548, 220], [548, 364], [434, 220], [434, 364]]) {
        bevelBox(pb, px, py, 8, 14, '#f0c486', '#a86d38', '#522f12');
        pb.rect(px + 2, py - 2, 4, 2, '#ff6685');
      }

      // Main Treehouse Warm Honey-Pine Floor
      const inHall = (x, y) =>
        (x >= 88 && x <= 426 && y >= 120 && y <= 376) ||
        inEllipse(x, y, 136, 248, 70, 118) ||
        (x >= 214 && x <= 274 && y >= 364 && y <= 414) ||
        (x >= 412 && x <= 446 && y >= 262 && y <= 336);
      fillWoodPlanks(pb, 64, 120, 446, 414, pineFloor, 9, 47, inHall);

      // Carved Timber Archway Posts leading onto the SE Lookout Deck!
      bevelBox(pb, 424, 244, 10, 18, '#e6b57c', '#9c6232', '#4f2c12');
      bevelBox(pb, 424, 336, 10, 18, '#e6b57c', '#9c6232', '#4f2c12');

      // South Treehouse Entrance Doorway Opening (x=244)
      drawDoorOpening(pb, 244, 398, 418, {
        frameOut: '#361c0b', frameHi: '#e6b57c', frameMid: '#a36836', frameSh: '#5c3416',
        threshHi: '#f5d9a8', threshMid: '#c79054', stepOut: '#d4b88e', finial: '#e85d75'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 88, 120, 338, 6, 'rgba(84, 44, 14, 0.22)', 'rgba(84, 44, 14, 0.10)');
      paintMultiplyRect(ctx, 436, 236, 114, 4, 'rgba(84, 44, 14, 0.16)');
    }
  );

  // ===========================================================================
  // 5. FLUTTERSHY'S COOP — 柔柔的鸡舍 (480 x 380)
  //    Snug Golden-Straw Floored Timber Coop + Mesh Windows + Elizabeak!
  // ===========================================================================
  PI.registerInterior(
    'fluttershy_coop',
    {
      zhName: '柔柔的鸡舍',
      enName: "Fluttershy's Chicken Coop",
      icon: '🐔',
      color: '#f2c14e',
      shadowTint: 'rgba(78, 46, 16, 0.30)',
      ambientDim: 0.45,
      subtitle: '铺满柔软金黄干草的林边木制鸡舍与伊丽莎白的暖暖小窝'
    },
    {
      w: 480,
      h: 380,
      stairX: 240,
      voidBg: '#1f1a10',
      spawn: { x: 240, y: 278 },
      exitZone: { x: 240, y: 324, r: 28 },
      walkShapes: [
        // Main Snug Rustic Timber Coop
        { kind: 'rect', x0: 56, y0: 108, x1: 422, y1: 312 },
        // Rounded East Nesting Bay Curve
        { kind: 'ellipse', cx: 388, cy: 210, rx: 48, ry: 90 },
        // South Cozy Coop Hatch Doorway
        { kind: 'rect', x0: 210, y0: 300, x1: 270, y1: 338 }
      ],
      minimapLinks: [],
      resolveZone() {
        return { id: 'fluttershy_coop_main', icon: '🐔', name: '柔柔的鸡舍 · 暖阳干草鸡窝' };
      },
      decals: [
        { key: 'door_mat_exit', x: 240, y: 324 }
      ],
      props: [
        { key: 'potted_fern', x: 74, y: 130 },
        { key: 'coop_nest_row', x: 140, y: 132, label: '暖烘烘木制产蛋窝' },
        { key: 'coop_nest_row', x: 248, y: 132, label: '松软干草母鸡窝' },
        { key: 'coop_roost_ladder', x: 356, y: 136, label: '木横杆栖息梯架' },
        { key: 'coop_feed_trough', x: 136, y: 214, label: '谷粒食槽' },
        { key: 'coop_elizabeak', x: 244, y: 198, label: '母鸡伊丽莎白' },
        { key: 'coop_egg_basket', x: 356, y: 212, label: '柳编新鲜鸡蛋篮' },
        { key: 'barn_hay_bale', x: 104, y: 278, label: '干草小坐垫' },
        { key: 'barn_hay_bale', x: 374, y: 274, label: '干草小坐垫' },
        { key: 'potted_fern', x: 406, y: 162 }
      ],
      roomLights: [
        { x: 240, y: 204, r: 122, color: '255, 228, 152', strength: 0.72, flicker: false }
      ],
      interactables: [
        {
          id: 'coop_elizabeak', x: 244, y: 202, r: 42,
          label: '母鸡伊丽莎白', icon: '🐔',
          bubble: '咯咯哒！伊丽莎白歪着红冠眨眨眼，抖了抖蓬松的白羽毛，看起来开心极了！🐔💖',
          fxKind: 'heart', fxColor: '#ffe078'
        },
        {
          id: 'coop_nest_row', x: 140, y: 138, r: 44,
          label: '暖烘烘产蛋窝', icon: '🥚',
          bubble: '干草铺得软绵绵的，母鸡们正在温暖的阳光里安心打盹！🥚✨',
          fxKind: 'sparkle', fxColor: '#ffe885'
        },
        {
          id: 'coop_feed_trough', x: 136, y: 220, r: 42,
          label: '谷粒食槽', icon: '🌾',
          bubble: '柔柔今早刚添满的金黄玉米碎与向日葵籽！🌾🌻',
          fxKind: 'sparkle', fxColor: '#f5c756'
        }
      ],
      residents: []
    },
    function bakeFluttershyCoop(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      const coopFloor = {
        p1: '#e0b872', p2: '#d4aa63', p3: '#c79c56',
        hi: '#f0ca86', sh: '#ab8041', seam: '#7d5928', grain: '#ba8e4b', peg: '#5e411b'
      };
      pb.rect(0, 0, W, H, '#1f1a10');

      // Mossy Woodland Bushes & Thatch Roof Eaves framing the snug coop
      drawOakFoliageCluster(pb, 68, 56, 36, 18, 301);
      drawOakFoliageCluster(pb, 412, 58, 36, 18, 307);
      drawOakFoliageCluster(pb, 434, 294, 28, 22, 313);
      for (let x = 44; x < 436; x += 12) {
        pb.rect(x, 38, 12, 12, (Math.floor(x / 12) & 1) ? '#d9b566' : '#c7a052');
        pb.rect(x, 48, 12, 2, '#7d5f2b');
      }

      // Outer Cozy Rustic Timber Wall Shell + Rounded East Nesting Bay
      for (let y = 50; y <= 326; y++) {
        for (let x = 46; x <= 446; x++) {
          const inRect = (x >= 46 && x <= 428 && y >= 50 && y <= 326);
          const inBay = inEllipse(x, y, 388, 210, 58, 102);
          if (!inRect && !inBay) continue;
          const edge = x <= 52 || y >= 318 || (inBay && !inEllipse(x, y, 388, 210, 50, 94));
          pb.set(x, y, edge ? '#472d18' : '#8f6239');
        }
      }

      // Slanted Rustic Honey-Plank North Coop Wall (y: 52..108)
      fillWoodPlanks(pb, 54, 52, 424, 108, {
        p1: '#e8cfa0', p2: '#dec290', p3: '#d4b580',
        hi: '#f7e3ba', sh: '#b0915f', seam: '#85693e', grain: '#c4a470', peg: '#664e2b'
      }, 9, 63);
      drawWainscot(pb, 54, 90, 424, 108, {
        railHi: '#d4b078', railSh: '#5e4222', hi: '#a87d4b', mid: '#876034', sh: '#593c1d'
      });
      const coopWin = { hi: '#e8c488', mid: '#a87a46', sh: '#634321', out: '#382411' };
      drawChickenWireWindow(pb, 124, 58, 18, 28, coopWin, windowRects, 114);
      drawChickenWireWindow(pb, 244, 58, 20, 28, coopWin, windowRects, 114);
      drawChickenWireWindow(pb, 360, 58, 18, 28, coopWin, windowRects, 114);
      drawWallVine(pb, 74, 52, 34, 1.8, 7);
      drawWallVine(pb, 186, 52, 30, 1.9, 13);
      drawWallVine(pb, 304, 52, 32, 1.8, 19);
      drawWallVine(pb, 404, 52, 30, 1.7, 29);

      // Warm Golden-Straw Floored Timber Coop Floor!
      const inCoop = (x, y) =>
        (x >= 54 && x <= 424 && y >= 108 && y <= 314) ||
        inEllipse(x, y, 388, 210, 50, 92) ||
        (x >= 210 && x <= 270 && y >= 300 && y <= 340);
      fillWoodPlanks(pb, 54, 108, 440, 340, coopFloor, 9, 77, inCoop);
      // Generous scattered cozy golden straw bedding tufts across the floor!
      for (let i = 0; i < 190; i++) {
        const sx = 64 + Math.floor(hash2(i, 7, 811) * 362);
        const sy = 114 + Math.floor(hash2(i, 13, 821) * 194);
        if (inCoop(sx, sy)) {
          pb.rect(sx, sy, 3 + (i % 4), 1, (i % 3 === 0) ? '#fff099' : ((i & 1) ? '#f2cf66' : '#dba83d'));
        }
      }

      // South Coop Door Opening (x=240)
      drawDoorOpening(pb, 240, 316, 338, {
        frameOut: '#362210', frameHi: '#d4b078', frameMid: '#8f6336', frameSh: '#54371b',
        threshHi: '#f0d4a0', threshMid: '#c49658', stepOut: '#d4c09a', finial: '#ffe066'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 54, 108, 370, 6, 'rgba(84, 52, 18, 0.22)', 'rgba(84, 52, 18, 0.10)');
    }
  );

  // ===========================================================================
  // 6. PONYVILLE TRAIN STATION — 小马谷火车站 (740 x 480)
  //    West Grand Vaulted Marble Ticket Concourse + Wide Arched Passage +
  //    East Open-Air Covered Boarding Platform with Live Sky & Railway Tracks!
  // ===========================================================================
  PI.registerInterior(
    'train_station',
    {
      zhName: '小马谷火车站',
      enName: 'Ponyville Train Station',
      icon: '🚂',
      color: '#b85c8a',
      shadowTint: 'rgba(62, 34, 48, 0.30)',
      ambientDim: 0.50,
      subtitle: '大理石拱顶售票候车大厅与露天友谊特快站台'
    },
    {
      w: 740,
      h: 480,
      stairX: 242,
      voidBg: '#21151d',
      skyRects: [{ x: 470, y: 0, w: 270, h: 480 }],
      spawn: { x: 242, y: 380 },
      exitZone: { x: 242, y: 426, r: 28 },
      walkShapes: [
        // West: Grand Vaulted Marble Ticket Concourse
        { kind: 'rect', x0: 42, y0: 112, x1: 458, y1: 412 },
        // South: Grand Station Entrance Alcove
        { kind: 'rect', x0: 212, y0: 398, x1: 272, y1: 444 },
        // Concourse <-> Boarding Platform Wide Arched Passage
        { kind: 'rect', x0: 446, y0: 204, x1: 502, y1: 318 },
        // East: Open-Air Covered Stone Boarding Platform
        { kind: 'rect', x0: 486, y0: 112, x1: 660, y1: 412 }
      ],
      minimapLinks: [
        { x: 462, y: 208, w: 26, h: 106 }
      ],
      resolveZone(x) {
        if (x >= 474) return { id: 'train_station_platform', icon: '🛤️', name: '小马谷火车站 · 东侧友谊特快露天月台' };
        return { id: 'train_station_concourse', icon: '🎫', name: '小马谷火车站 · 西翼大理石售票候车大厅' };
      },
      decals: [
        { key: 'door_mat_exit', x: 242, y: 426 }
      ],
      props: [
        // West Grand Marble Ticket Concourse
        { key: 'trn_ticket_booth', x: 124, y: 146, label: '友谊特快售票亭' },
        { key: 'trn_departure_board', x: 256, y: 134, label: '全小马利亚列车时刻表' },
        { key: 'trn_clock_stand', x: 356, y: 142, label: '车站实时落地大摆钟' },
        { key: 'potted_fern', x: 426, y: 138 },
        { key: 'trn_station_lamp', x: 64, y: 208 },
        { key: 'trn_station_lamp', x: 428, y: 192 },
        { key: 'trn_waiting_bench', x: 132, y: 268, label: '西排候车橡木长椅' },
        { key: 'trn_waiting_bench', x: 334, y: 268, label: '东排候车橡木长椅' },
        { key: 'trn_luggage_cart', x: 132, y: 356, label: '黄铜旅箱行李推车' },
        { key: 'potted_fern', x: 66, y: 394 },
        { key: 'potted_fern', x: 428, y: 394 },

        // East Open-Air Boarding Platform
        { key: 'trn_station_lamp', x: 514, y: 138 },
        { key: 'trn_station_lamp', x: 634, y: 138 },
        { key: 'trn_waiting_bench', x: 572, y: 204, label: '月台露天候车长椅' },
        { key: 'trn_luggage_cart', x: 568, y: 336, label: '月台待装行李推车' },
        { key: 'potted_fern', x: 514, y: 394 },
        { key: 'trn_station_lamp', x: 634, y: 394 }
      ],
      roomLights: [
        { x: 246, y: 256, r: 134, color: '255, 224, 168', strength: 0.72, flicker: false },
        { x: 574, y: 260, r: 106, color: '216, 232, 255', strength: 0.56, flicker: false }
      ],
      interactables: [
        {
          id: 'trn_ticket_booth', x: 124, y: 152, r: 52,
          label: '友谊特快售票亭', icon: '🎫',
          bubble: '前往坎特洛特与水晶帝国的友谊特快车票！售票窗后放着一叠烫金车票！🎫🚂',
          fxKind: 'sparkle', fxColor: '#ffd966'
        },
        {
          id: 'trn_departure_board', x: 256, y: 142, r: 48,
          label: '列车时刻牌', icon: '📋',
          bubble: '下一班次：09:15 坎特洛特特快（准点）· 11:30 苹果鲁萨专线 · 14:00 水晶帝国快车！🚂✨',
          fxKind: 'sparkle', fxColor: '#8ce8ff'
        },
        {
          id: 'trn_luggage_cart', x: 568, y: 342, r: 46,
          label: '月台行李推车', icon: '🧳',
          bubble: '珍奇的六只镶钻大旅行箱整整齐齐码在黄铜推车上，随时准备出发去大奔腾晚会！🧳💎',
          fxKind: 'sparkle', fxColor: '#ff96d4'
        }
      ],
      residents: []
    },
    function bakeTrainStation(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      // Paint dark wine cutaway void ONLY on West indoor half (x < 470); leave East x >= 470 TRANSPARENT for live sky!
      pb.rect(0, 0, 470, H, '#21151d');

      // Decorative East Platform Steel Railway Tracks & Gravel Ballast (x: 666..732, over open sky!)
      for (let y = 96; y < 424; y++) {
        for (let x = 668; x < 732; x++) {
          const h = hash2(x >> 1, y >> 1, 509);
          pb.set(x, y, h > 0.65 ? '#7d736d' : (h > 0.32 ? '#6b625c' : '#59514c'));
        }
      }
      // Wooden railway sleepers (ties) & glinting steel rails!
      for (let y = 104; y < 420; y += 14) {
        bevelBox(pb, 672, y, 54, 6, '#8f633e', '#634127', '#3b2414');
      }
      for (const rx of [684, 712]) {
        pb.rect(rx, 96, 4, 328, '#9eb0bf');
        pb.rect(rx, 96, 1, 328, '#ffffff');
        pb.rect(rx + 3, 96, 1, 328, '#4a5666');
      }

      // East Covered Platform Ornate Iron Roof Canopy Valance at North & South
      bevelBox(pb, 480, 92, 188, 18, '#d978a6', '#943c66', '#4a1b33');
      for (let x = 486; x < 664; x += 14) {
        pb.ellipse(x + 6, 110, 7, 4, '#ffd866');
      }
      // East Open-Air Cobblestone Boarding Platform Floor (x: 484..666, y: 110..414)
      fillStoneStrip(pb, 484, 110, 666, 414, 173);
      // Golden-and-navy safety platform edge strip along east boarding rim (x: 652..666)
      for (let y = 110; y < 414; y += 12) {
        pb.rect(652, y, 10, 8, '#f5c742');
        pb.rect(652, y + 8, 10, 4, '#383047');
        pb.rect(662, y, 4, 12, '#87796e');
      }
      // Cast-iron awning columns along east edge
      for (const cy of [118, 256, 396]) {
        bevelBox(pb, 644, cy, 8, 14, '#7d8fa3', '#465261', '#232a33');
      }
      // Wrought-iron low safety fence at north & south platform ends
      drawWroughtIronScrollRail(pb, 486, 650, 104);
      drawWroughtIronScrollRail(pb, 486, 650, 408);

      // West Grand Vaulted Station Roof Pediment & Outer Frame (x: 34..468, y: 40..426)
      bevelBox(pb, 34, 40, 444, 10, '#f29bc7', '#9e3e6c', '#4a1932');
      bevelBox(pb, 34, 48, 8, 384, '#d988b0', '#8f3b64', '#42172c');
      // North Vaulted Ticket Concourse Wall (x: 42..464, y: 50..112)
      fillStripedWall(pb, 42, 50, 464, 112, 16, '#fff2eb', '#f5dfd5');
      drawWainscot(pb, 42, 92, 464, 112, {
        railHi: '#d4a373', railSh: '#4a2618', hi: '#8c5339', mid: '#6b3b26', sh: '#422215', baseHi: '#ffd866'
      });
      const stWin = { hi: '#ffe8a6', mid: '#c98842', sh: '#784a1e', out: '#3b1f0d' };
      drawArchedWindow(pb, 188, 56, 15, 34, stWin, 'velvet', windowRects, 118);
      drawArchedWindow(pb, 324, 56, 15, 34, stWin, 'velvet', windowRects, 118);
      drawArchedWindow(pb, 424, 56, 13, 32, stWin, 'clear', windowRects, 118);

      // West Concourse Grand Diamond Marble Floor (x: 42..464, y: 112..414)
      fillDiamondMarble(pb, 42, 112, 464, 414, 20, '#faf3eb', '#e8d7ce', '#bfa69c', '#ffffff', '#f5ebe4', '#d9a432');
      // Subtle burgundy-and-gold concourse walkway border
      pb.rect(46, 116, 414, 3, '#b84878');
      pb.rect(46, 407, 414, 3, '#b84878');

      // Partition Wall & Grand Double Archway between Concourse & Platform (x: 462..484, arch y: 202..320!)
      for (const [py0, py1] of [[48, 202], [320, 432]]) {
        pb.rect(462, py0, 22, py1 - py0, '#783454');
        pb.rect(462, py0, 1, py1 - py0, '#361325');
        pb.rect(483, py0, 1, py1 - py0, '#361325');
        pb.rect(463, py0, 4, py1 - py0, '#b85c8a');
        pb.rect(479, py0, 4, py1 - py0, '#4a1b33');
      }
      // Archway threshold stone & golden keystone piers
      fillStoneStrip(pb, 460, 202, 486, 320, 191);
      for (const ay of [192, 320]) {
        bevelBox(pb, 459, ay, 28, 10, '#ffe899', '#c9932c', '#694610');
      }

      // South Concourse Wall + Welcoming Station Entrance Door (x=242)
      for (const [x0, x1] of [[34, 214], [270, 484]]) {
        pb.rect(x0, 414, x1 - x0, 18, '#8f3b64');
        pb.rect(x0, 414, x1 - x0, 2, '#f29bc7');
        pb.rect(x0, 416, x1 - x0, 1, '#361325');
        pb.rect(x0, 430, x1 - x0, 2, '#4a1932');
      }
      drawDoorOpening(pb, 242, 414, 436, {
        frameOut: '#361325', frameHi: '#ffe899', frameMid: '#d49d35', frameSh: '#785012',
        threshHi: '#fff5e6', threshMid: '#d9c0a3', stepOut: '#d4c3b2', finial: '#ffd859'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 42, 112, 420, 6, 'rgba(84, 34, 58, 0.22)', 'rgba(84, 34, 58, 0.10)');
      paintMultiplyRect(ctx, 484, 112, 176, 5, 'rgba(54, 42, 68, 0.16)');
      paintMultiplyRect(ctx, 484, 112, 6, 90, 'rgba(54, 42, 68, 0.18)');
      paintMultiplyRect(ctx, 484, 320, 6, 94, 'rgba(54, 42, 68, 0.18)');
    }
  );

  // ===========================================================================
  // 7. PONYVILLE SCHOOLHOUSE — 小马谷学校 (640 x 520)
  //    Authentic S1-S3 Country One-Room Schoolhouse + Raised North Teacher
  //    Platform + South Coat Vestibule Entry Alcove!
  // ===========================================================================
  PI.registerInterior(
    'schoolhouse',
    {
      zhName: '小马谷学校',
      enName: 'Ponyville Schoolhouse',
      icon: '🏫',
      color: '#d94c3d',
      shadowTint: 'rgba(78, 30, 18, 0.30)',
      ambientDim: 0.45,
      subtitle: '车厘子老师的小马谷乡村教室、黑板讲台与南侧衣帽门厅'
    },
    {
      w: 640,
      h: 520,
      stairX: 320,
      voidBg: '#261311',
      spawn: { x: 320, y: 432 },
      exitZone: { x: 320, y: 478, r: 28 },
      walkShapes: [
        // Main Country One-Room Classroom (including walkable raised Teacher's Platform!)
        { kind: 'rect', x0: 54, y0: 108, x1: 586, y1: 400 },
        // South Coat Vestibule Entry Alcove
        { kind: 'rect', x0: 214, y0: 386, x1: 426, y1: 472 },
        // South Front Schoolhouse Door Alcove
        { kind: 'rect', x0: 290, y0: 458, x1: 350, y1: 494 }
      ],
      minimapLinks: [
        { x: 274, y: 388, w: 92, h: 16 }
      ],
      resolveZone(x, y) {
        if (y >= 402) return { id: 'schoolhouse_vestibule', icon: '🧥', name: '小马谷学校 · 南侧衣帽间门厅' };
        if (y <= 188) return { id: 'schoolhouse_stage', icon: '👩‍🏫', name: '小马谷学校 · 车厘子老师黑板讲台' };
        return { id: 'schoolhouse_classroom', icon: '📚', name: '小马谷学校 · 乡村课桌教室' };
      },
      decals: [
        { key: 'door_mat_exit', x: 320, y: 478 }
      ],
      props: [
        // North Teacher's Platform
        { key: 'lamp_floor_warm', x: 74, y: 140 },
        { key: 'sch_bookshelf', x: 122, y: 134, label: '小马利亚童话与科普书架' },
        { key: 'sch_chalkboard', x: 320, y: 126, label: '绿色宽幅课堂黑板' },
        { key: 'sch_bookshelf', x: 518, y: 134, label: '班级手工与地图书架' },
        { key: 'lamp_floor_warm', x: 566, y: 140 },
        { key: 'sch_teacher_desk', x: 320, y: 180, label: '车厘子老师的红苹果讲桌' },
        { key: 'sch_globe_stand', x: 408, y: 174, label: '小马利亚旋转地球仪' },

        // 6 Neatly Spaced Student Desks + 6 Sittable Chairs (2 rows x 3 cols, wide aisles!)
        { key: 'sch_student_desk', x: 160, y: 248, label: '前排西侧课桌' },
        { key: 'sch_student_chair', x: 160, y: 278, label: '前排西侧课椅' },
        { key: 'sch_student_desk', x: 320, y: 248, label: '前排中央课桌' },
        { key: 'sch_student_chair', x: 320, y: 278, label: '前排中央课椅' },
        { key: 'sch_student_desk', x: 480, y: 248, label: '前排东侧课桌' },
        { key: 'sch_student_chair', x: 480, y: 278, label: '前排东侧课椅' },

        { key: 'sch_student_desk', x: 160, y: 334, label: '后排西侧课桌' },
        { key: 'sch_student_chair', x: 160, y: 364, label: '后排西侧课椅' },
        { key: 'sch_student_desk', x: 320, y: 334, label: '后排中央课桌' },
        { key: 'sch_student_chair', x: 320, y: 364, label: '后排中央课椅' },
        { key: 'sch_student_desk', x: 480, y: 334, label: '后排东侧课桌' },
        { key: 'sch_student_chair', x: 480, y: 364, label: '后排东侧课椅' },

        // South Coat Vestibule Entry Alcove
        { key: 'sch_coat_rack', x: 264, y: 422, label: '门厅小马书包衣帽架' },
        { key: 'potted_fern', x: 400, y: 422 },
        { key: 'lamp_floor_warm', x: 226, y: 458 }
      ],
      roomLights: [
        { x: 320, y: 248, r: 146, color: '255, 232, 174', strength: 0.72, flicker: false },
        { x: 320, y: 438, r: 78, color: '255, 224, 162', strength: 0.62, flicker: false }
      ],
      interactables: [
        {
          id: 'sch_chalkboard', x: 320, y: 136, r: 58,
          label: '宽幅课堂黑板', icon: '📝',
          bubble: '黑板上工整写着今天的课题：“可爱标志的真正意义与友谊魔法基础”！📝🍎',
          fxKind: 'sparkle', fxColor: '#8ce8a8'
        },
        {
          id: 'sch_teacher_desk', x: 320, y: 186, r: 46,
          label: '车厘子老师的讲桌', icon: '🍎',
          bubble: '讲桌上摆着同学们送给车厘子老师的红苹果，顺手拿了一颗当课间加餐！🍎✨',
          fxKind: 'sparkle', fxColor: '#ff6670', pickupItem: 'apple'
        },
        {
          id: 'sch_globe_stand', x: 408, y: 180, r: 42,
          label: '课堂地球仪', icon: '🌍',
          bubble: '呼啦转起地球仪——从云中城到蹄哈顿，整片小马利亚大地尽收眼底！🌍✨',
          fxKind: 'sparkle', fxColor: '#78d8ff'
        },
        {
          id: 'sch_bookshelf', x: 122, y: 142, r: 46,
          label: '班级童话书架', icon: '📖',
          bubble: '挑出一本精装《小马谷历史与友谊故事集》放进书包！📖✨',
          fxKind: 'sparkle', fxColor: '#d096ff', pickupItem: 'book'
        }
      ],
      residents: [
        { charId: 'cheerilee', x: 254, y: 182, facingRight: true, homeZoneName: '小马谷学校 · 车厘子老师黑板讲台' },
        { charId: 'diamond_tiara', x: 108, y: 304, facingRight: true, homeZoneName: '小马谷学校 · 乡村课桌教室' },
        { charId: 'silver_spoon', x: 532, y: 304, facingRight: false, homeZoneName: '小马谷学校 · 乡村课桌教室' }
      ]
    },
    function bakeSchoolhouse(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      const honeyOak = {
        p1: '#e0b272', p2: '#d4a362', p3: '#c79554',
        hi: '#f0c78b', sh: '#ad7c3e', seam: '#825724', grain: '#bd8c4c', peg: '#634018'
      };
      const stageOak = {
        p1: '#ebb978', p2: '#dea968', p3: '#d19b58',
        hi: '#fae0a8', sh: '#b88242', seam: '#8a5d29', grain: '#c99352', peg: '#6b441b'
      };
      pb.rect(0, 0, W, H, '#261311');

      // Iconic Red Schoolhouse Rooftop Bell-Tower Cupola Crest at Top Center!
      bevelBox(pb, 292, 10, 56, 28, '#f06a5b', '#ba3228', '#5c1410');
      pb.rect(304, 16, 32, 16, '#3b1512');
      pb.ellipse(320, 24, 7, 7, '#ffd859'); // gleaming brass school bell!
      pb.ellipse(320, 22, 4, 4, '#fff4b3');
      pb.rect(318, 30, 4, 3, '#b8881e');

      // Red-and-Cream Outer Country Schoolhouse Frame
      bevelBox(pb, 46, 38, 548, 10, '#f26d5e', '#ba3228', '#5c1410');
      bevelBox(pb, 46, 46, 8, 366, '#e86254', '#b32f25', '#54120e');
      bevelBox(pb, 586, 46, 8, 366, '#e86254', '#b32f25', '#54120e');

      // Cream Plaster North Classroom Wall with Red Trim & Honey-Wood Wainscoting (y: 48..108)
      pb.rect(54, 48, 532, 60, '#fff7e6');
      pb.rect(54, 48, 532, 4, '#c73a2e'); // red schoolhouse frieze trim!
      drawWainscot(pb, 54, 88, 586, 108, {
        railHi: '#f0c486', railSh: '#6b421c', hi: '#c98e52', mid: '#a36b36', sh: '#693f1c', baseHi: '#c73a2e'
      });
      const schWin = { hi: '#ffffff', mid: '#e85e50', sh: '#962820', out: '#4a120e' };
      drawArchedWindow(pb, 198, 54, 16, 34, schWin, 'gingham', windowRects, 114);
      drawArchedWindow(pb, 442, 54, 16, 34, schWin, 'gingham', windowRects, 114);

      // Warm Honey-Oak Classroom Floorboards (x: 54..586, y: 108..402)
      fillWoodPlanks(pb, 54, 108, 586, 402, honeyOak, 9, 53);

      // Raised North Teacher's Oak Platform (x: 92..548, y: 108..188, subtle low timber step!)
      fillWoodPlanks(pb, 92, 108, 548, 186, stageOak, 8, 67);
      pb.rect(92, 186, 456, 3, '#8c5726');
      pb.rect(92, 185, 456, 1, '#fae0a8');
      pb.rect(92, 108, 2, 79, '#9c6632');
      pb.rect(546, 108, 2, 79, '#9c6632');

      // South Classroom Cutaway Wall framing the Coat Vestibule Entrance (x: 214..426)
      for (const [x0, x1] of [[46, 208], [432, 594]]) {
        pb.rect(x0, 400, x1 - x0, 14, '#b32f25');
        pb.rect(x0, 400, x1 - x0, 2, '#f28275');
        pb.rect(x0, 412, x1 - x0, 2, '#54120e');
      }

      // South Coat Vestibule Entry Alcove (x: 212..428, y: 398..476)
      bevelBox(pb, 206, 400, 8, 86, '#e86254', '#b32f25', '#54120e');
      bevelBox(pb, 426, 400, 8, 86, '#e86254', '#b32f25', '#54120e');
      fillBakeryTile(pb, 214, 398, 426, 474, 14, '#f5e6cf', '#e3cba8', '#bfa37e', '#fff7eb', '#f0dec2');
      // Subtle classroom-to-vestibule wood threshold strip
      pb.rect(214, 398, 212, 4, '#a66b38');
      pb.rect(214, 398, 212, 1, '#f0c486');

      // South Vestibule Cutaway Wall + Welcoming Schoolhouse Front Door (x=320)
      for (const [x0, x1] of [[206, 292], [348, 434]]) {
        pb.rect(x0, 474, x1 - x0, 14, '#b32f25');
        pb.rect(x0, 474, x1 - x0, 2, '#f28275');
        pb.rect(x0, 486, x1 - x0, 2, '#54120e');
      }
      drawDoorOpening(pb, 320, 474, 496, {
        frameOut: '#47120e', frameHi: '#fff5e6', frameMid: '#d9c2a8', frameSh: '#8c6f52',
        threshHi: '#f5d9a8', threshMid: '#c48f56', stepOut: '#d4c3a7', finial: '#ffd859'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 54, 108, 532, 6, 'rgba(92, 34, 18, 0.22)', 'rgba(92, 34, 18, 0.10)');
      paintMultiplyRect(ctx, 92, 189, 456, 4, 'rgba(92, 34, 18, 0.14)');
    }
  );

  // ===========================================================================
  // 8. PONYVILLE GENERAL HOSPITAL — 小马谷医院 (700 x 540)
  //    Crisp T-Shaped 3-Wing Partitioned Clinic: South Reception & Waiting Lobby
  //    + West Exam & Apothecary Wing + NE Sunlit Recovery Ward (RD's Daring Do Bed!)
  // ===========================================================================
  PI.registerInterior(
    'hospital',
    {
      zhName: '小马谷医院',
      enName: 'Ponyville General Hospital',
      icon: '🏥',
      color: '#5ec9c4',
      shadowTint: 'rgba(32, 74, 96, 0.26)',
      ambientDim: 0.42,
      subtitle: '洁净明亮的接待大厅、西侧诊疗药房与云宝曾住过的阳光病房'
    },
    {
      w: 700,
      h: 540,
      stairX: 350,
      voidBg: '#122029',
      spawn: { x: 350, y: 450 },
      exitZone: { x: 350, y: 496, r: 28 },
      walkShapes: [
        // Wing 1: South Reception & Waiting Lobby
        { kind: 'rect', x0: 152, y0: 326, x1: 548, y1: 484 },
        // South Clinic Automatic Door Alcove
        { kind: 'rect', x0: 320, y0: 472, x1: 380, y1: 512 },
        // Central T-Corridor Hub connecting all 3 clinic wings
        { kind: 'rect', x0: 294, y0: 196, x1: 406, y1: 344 },
        // Wing 2: West Examination & Apothecary Wing
        { kind: 'rect', x0: 46, y0: 108, x1: 314, y1: 296 },
        // Wing 3: North-East Sunlit Recovery Ward
        { kind: 'rect', x0: 386, y0: 108, x1: 654, y1: 296 }
      ],
      minimapLinks: [
        { x: 300, y: 204, w: 18, h: 78 },
        { x: 382, y: 204, w: 18, h: 78 },
        { x: 304, y: 318, w: 92, h: 18 }
      ],
      resolveZone(x, y) {
        if (y >= 322) return { id: 'hospital_lobby', icon: '🩺', name: '小马谷医院 · 南翼接待与候诊大厅' };
        if (x <= 310) return { id: 'hospital_exam', icon: '💊', name: '小马谷医院 · 西翼诊疗室与药房' };
        if (x >= 390) return { id: 'hospital_ward', icon: '🛏️', name: '小马谷医院 · 东北阳光康复病房' };
        return { id: 'hospital_corridor', icon: '🏥', name: '小马谷医院 · 中央诊室走廊' };
      },
      decals: [
        { key: 'door_mat_exit', x: 350, y: 496 }
      ],
      props: [
        // South Reception & Waiting Lobby
        { key: 'lamp_floor_warm', x: 174, y: 356 },
        { key: 'hosp_reception', x: 244, y: 376, label: '红心护士接待分诊台' },
        { key: 'hosp_waiting_chair', x: 428, y: 386, label: '候诊区软垫椅' },
        { key: 'hosp_waiting_chair', x: 472, y: 386, label: '候诊区软垫椅' },
        { key: 'hosp_waiting_chair', x: 516, y: 386, label: '候诊区软垫椅' },
        { key: 'lamp_floor_warm', x: 526, y: 352 },
        { key: 'potted_fern', x: 174, y: 464 },
        { key: 'potted_fern', x: 526, y: 464 },

        // West Examination & Apothecary Wing
        { key: 'hosp_medicine_cab', x: 96, y: 134, label: '玻璃草药与急救药柜' },
        { key: 'hosp_medicine_cab', x: 168, y: 134, label: '调剂药瓶展示柜' },
        { key: 'hosp_privacy_screen', x: 256, y: 152, label: '三折薄荷医用屏风' },
        { key: 'hosp_exam_table', x: 132, y: 232, label: '羽翼与马蹄诊疗床' },
        { key: 'hosp_iv_stand', x: 204, y: 226, label: '生命体征监护输液架' },
        { key: 'potted_fern', x: 70, y: 276 },

        // North-East Sunlit Recovery Ward
        { key: 'hosp_bed', x: 446, y: 168, label: '阳光康复病床' },
        { key: 'hosp_iv_stand', x: 490, y: 162, label: '床旁监护仪' },
        { key: 'hosp_privacy_screen', x: 530, y: 172, label: '病房隔断屏风' },
        { key: 'hosp_bed_rd', x: 588, y: 168, label: '云宝的《无畏天马》康复病床' },
        { key: 'hosp_iv_stand', x: 632, y: 162, label: '床旁输液架' },
        { key: 'hosp_waiting_chair', x: 446, y: 262, label: '探病陪护椅' },
        { key: 'hosp_waiting_chair', x: 588, y: 262, label: '探病陪护椅' },
        { key: 'potted_fern', x: 632, y: 278 }
      ],
      roomLights: [
        { x: 350, y: 406, r: 136, color: '220, 250, 248', strength: 0.72, flicker: false },
        { x: 174, y: 202, r: 112, color: '214, 248, 246', strength: 0.72, flicker: false },
        { x: 526, y: 202, r: 118, color: '234, 252, 248', strength: 0.74, flicker: false }
      ],
      interactables: [
        {
          id: 'hosp_bed_rd', x: 588, y: 176, r: 48,
          label: '云宝的阳光病床', icon: '📖',
          bubble: '这是云宝在 S2E16《爱书之翼》养伤时住过的病床！枕边还放着一本《无畏天马与蓝宝石雕像》！📖🌈',
          fxKind: 'sparkle', fxColor: '#ffd959', pickupItem: 'book'
        },
        {
          id: 'hosp_medicine_cab', x: 132, y: 142, r: 50,
          label: '玻璃药房柜', icon: '💊',
          bubble: '整整齐齐摆满羽毛润护膏、草本退热糖浆与无菌绷带卷！💊✨',
          fxKind: 'sparkle', fxColor: '#75f0d8'
        },
        {
          id: 'hosp_reception', x: 244, y: 382, r: 52,
          label: '红心护士分诊台', icon: '🔔',
          bubble: '叮咚！欢迎来到小马谷医院，请问需要预约羽翼检查还是探望病房朋友呢？🩺💖',
          fxKind: 'heart', fxColor: '#ff7888'
        },
        {
          id: 'hosp_exam_table', x: 132, y: 240, r: 46,
          label: '诊疗检查床', icon: '🩺',
          bubble: '铺着崭新的洁白诊疗纸，旁边放着一枚冰冰凉凉的听诊器！🩺✨',
          fxKind: 'sparkle', fxColor: '#8ce8f0'
        }
      ],
      residents: []
    },
    function bakeHospital(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      pb.rect(0, 0, W, H, '#122029');

      // Iconic Red Cross Hospital Pediment Emblem & Skylight Atrium connecting North Wings!
      bevelBox(pb, 312, 48, 76, 98, '#ffffff', '#d8f2ef', '#6aa39e');
      pb.rect(318, 58, 64, 82, '#e8faf8');
      drawArchedWindow(pb, 350, 68, 20, 56, { hi: '#ffffff', mid: '#8fd9d2', sh: '#4a8f8a', out: '#264f4e' }, 'clear', windowRects, 152);
      bevelBox(pb, 306, 26, 88, 30, '#ffffff', '#dff5f2', '#8db8b5');
      pb.ellipse(350, 41, 11, 11, '#ffffff');
      pb.rect(347, 33, 6, 16, '#e63946');
      pb.rect(342, 38, 16, 6, '#e63946');

      // Crisp White-and-Aqua Outer Clinic Shell
      bevelBox(pb, 38, 48, 286, 8, '#ffffff', '#b8ebe6', '#568f8c');
      bevelBox(pb, 376, 48, 286, 8, '#ffffff', '#b8ebe6', '#568f8c');
      bevelBox(pb, 38, 54, 8, 254, '#e6faf8', '#9bd4cf', '#467875');
      bevelBox(pb, 654, 54, 8, 254, '#e6faf8', '#9bd4cf', '#467875');
      bevelBox(pb, 38, 296, 262, 12, '#e6faf8', '#9bd4cf', '#467875');
      bevelBox(pb, 400, 296, 262, 12, '#e6faf8', '#9bd4cf', '#467875');

      // North Walls for West Exam Wing (x: 46..316, y: 56..108) & NE Recovery Ward (x: 384..654, y: 56..108)
      const hospWin = { hi: '#ffffff', mid: '#8fd9d2', sh: '#4a8f8a', out: '#264f4e' };
      for (const [wx0, wx1] of [[46, 316], [384, 654]]) {
        pb.rect(wx0, 56, wx1 - wx0, 52, '#f4fcfb');
        pb.rect(wx0, 56, wx1 - wx0, 3, '#69c9be');
        drawWainscot(pb, wx0, 88, wx1, 108, {
          railHi: '#ffffff', railSh: '#5ea8a2', hi: '#c2f0eb', mid: '#94ded6', sh: '#5ea8a2'
        });
      }
      drawArchedWindow(pb, 224, 60, 15, 34, hospWin, 'clear', windowRects, 114);
      drawArchedWindow(pb, 464, 60, 16, 36, hospWin, 'clear', windowRects, 114);
      drawArchedWindow(pb, 588, 60, 16, 36, hospWin, 'clear', windowRects, 114);

      // Central Corridor North Cap Wall (x: 316..384, y: 146..198)
      bevelBox(pb, 314, 140, 72, 8, '#ffffff', '#b8ebe6', '#568f8c');
      pb.rect(316, 148, 68, 50, '#eefaf8');
      drawWainscot(pb, 316, 178, 384, 198, {
        railHi: '#ffffff', railSh: '#5ea8a2', hi: '#c2f0eb', mid: '#94ded6', sh: '#5ea8a2'
      });
      // Small red cross plaque on central corridor north wall
      pb.rect(348, 156, 4, 14, '#e63946');
      pb.rect(343, 161, 14, 4, '#e63946');

      // Clean Pale-Mint & Porcelain Clinic Floor Tiles across all 3 wings + hub!
      fillBakeryTile(pb, 46, 108, 316, 296, 16, '#f2fcfb', '#dcf2f0', '#b5dbd7', '#ffffff', '#ebf8f7');
      fillBakeryTile(pb, 384, 108, 654, 296, 16, '#f5fcfc', '#e0f5f2', '#b8ded9', '#ffffff', '#edf9f8');
      fillBakeryTile(pb, 294, 196, 406, 340, 16, '#ebf7f7', '#d4ebe9', '#a8d1cd', '#ffffff', '#e3f5f3');

      // Real Interior Partition Walls with Archways linking Central Hub to West & NE Wings
      for (const px of [302, 384]) {
        bevelBox(pb, px, 108, 14, 88, '#ffffff', '#a6dcd6', '#4c8580');
        bevelBox(pb, px, 282, 14, 24, '#ffffff', '#a6dcd6', '#4c8580');
        pb.rect(px + 2, 194, 10, 4, '#5ec9c4');
        pb.rect(px + 2, 280, 10, 4, '#5ec9c4');
      }

      // Wing 1: South Reception & Waiting Lobby (x: 150..550, y: 326..486)
      bevelBox(pb, 144, 316, 154, 10, '#ffffff', '#b8ebe6', '#568f8c');
      bevelBox(pb, 402, 316, 154, 10, '#ffffff', '#b8ebe6', '#568f8c');
      bevelBox(pb, 144, 324, 8, 174, '#e6faf8', '#9bd4cf', '#467875');
      bevelBox(pb, 548, 324, 8, 174, '#e6faf8', '#9bd4cf', '#467875');
      fillDiamondMarble(pb, 152, 326, 548, 486, 18, '#f5fcfc', '#dff2f0', '#b5d9d6', '#ffffff', '#ebf7f7', '#5ec9c4');
      // Welcoming turquoise inlaid floor emblem in center of lobby
      pb.ellipse(350, 412, 24, 14, '#c7ede9');
      pb.rect(348, 404, 4, 16, '#ff6b78');
      pb.rect(342, 410, 16, 4, '#ff6b78');

      // South Lobby Cutaway Wall + Automatic Clinic Door Opening (x=350)
      for (const [x0, x1] of [[144, 322], [378, 556]]) {
        pb.rect(x0, 486, x1 - x0, 16, '#9bd4cf');
        pb.rect(x0, 486, x1 - x0, 2, '#ffffff');
        pb.rect(x0, 500, x1 - x0, 2, '#467875');
      }
      drawDoorOpening(pb, 350, 486, 508, {
        frameOut: '#264a4d', frameHi: '#ffffff', frameMid: '#85d6ce', frameSh: '#468580',
        threshHi: '#ffffff', threshMid: '#c9ebe8', stepOut: '#d4e6e8', finial: '#e63946'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 46, 108, 256, 5, 'rgba(32, 74, 96, 0.16)', 'rgba(32, 74, 96, 0.07)');
      paintMultiplyRect(ctx, 398, 108, 256, 5, 'rgba(32, 74, 96, 0.16)', 'rgba(32, 74, 96, 0.07)');
      paintMultiplyRect(ctx, 152, 326, 396, 5, 'rgba(32, 74, 96, 0.15)', 'rgba(32, 74, 96, 0.07)');
    }
  );

  // ===========================================================================
  // 9. PONYVILLE DAY SPA — 小马谷水疗馆 (820 x 620 — CROWN JEWEL SANCTUARY!)
  //    Show-Accurate MLP:FiM Lilac/Lavender Filigree Marble + Spiral Columns +
  //    5 Distinct Luxurious Zones:
  //      1) South Grand Lotus Reception & Waiting Lounge
  //      2) West Grand Public Mineral Hot-Spring Bathhouse + SW Cedar Dry Sauna
  //      3) East Public Sunken Mud-Bath & Beauty Salon Wing
  //      4) North-West Enclosed Private VIP Lotus Couple/Friends Suite
  //      5) North-East Enclosed Royal Crystal Aromatherapy Private VIP Suite
  // ===========================================================================
  PI.registerInterior(
    'day_spa',
    {
      zhName: '小马谷水疗馆',
      enName: 'Ponyville Day Spa',
      icon: '🪷',
      color: '#d97be8',
      shadowTint: 'rgba(92, 26, 98, 0.28)',
      ambientDim: 0.44,
      subtitle: '芦荟与芙蓉姐妹的奢华薰衣草水疗宫殿 · 公共温泉泥浴、雪松桑拿与双私密VIP汤屋'
    },
    {
      w: 820,
      h: 620,
      stairX: 410,
      voidBg: '#241129',
      spawn: { x: 410, y: 546 },
      exitZone: { x: 410, y: 592, r: 28 },
      walkShapes: [
        // Zone 1: South Grand Lotus Reception & Waiting Lounge
        { kind: 'rect', x0: 250, y0: 446, x1: 570, y1: 586 },
        // South Grand Entrance Alcove
        { kind: 'rect', x0: 380, y0: 574, x1: 440, y1: 606 },
        // Central Lotus Promenade Gallery Spine (links all 5 luxury wings!)
        { kind: 'rect', x0: 344, y0: 210, x1: 476, y1: 458 },
        // Zone 2A: West Grand Public Mineral Hot-Spring Bathhouse
        { kind: 'rect', x0: 44, y0: 210, x1: 356, y1: 448 },
        // Zone 2B: SW Cedar Sauna Doorway + Enclosed Cedar Dry Steam Sauna Alcove
        { kind: 'rect', x0: 94, y0: 438, x1: 158, y1: 482 },
        { kind: 'rect', x0: 44, y0: 468, x1: 216, y1: 582 },
        // Zone 3: East Public Sunken Mud-Bath & Beauty Salon Wing
        { kind: 'rect', x0: 464, y0: 210, x1: 776, y1: 448 },
        // Zone 4: North-West Curtained Archway + Enclosed Private VIP Lotus Suite
        { kind: 'rect', x0: 280, y0: 170, x1: 356, y1: 224 },
        { kind: 'rect', x0: 52, y0: 58, x1: 376, y1: 184 },
        // Zone 5: North-East Curtained Archway + Enclosed Royal Crystal VIP Suite
        { kind: 'rect', x0: 464, y0: 170, x1: 540, y1: 224 },
        { kind: 'rect', x0: 444, y0: 58, x1: 768, y1: 184 }
      ],
      // Walkable soaking water zones (inner neck-deep turquoise hot spring + shallow aqua entry step + tubs/fountain!)
      waterZones: [
        { kind: 'roundRect', x0: 108, y0: 262, x1: 280, y1: 358, r: 12, style: 'aqua', level: 'neck' },
        { kind: 'roundRect', x0: 102, y0: 256, x1: 286, y1: 364, r: 17, style: 'aqua', level: 'shallow' }
      ],
      minimapLinks: [
        { x: 284, y: 176, w: 68, h: 42 },
        { x: 468, y: 176, w: 68, h: 42 },
        { x: 98, y: 444, w: 56, h: 32 }
      ],
      resolveZone(x, y) {
        if (y <= 186 && x < 410) return { id: 'day_spa_vip_lotus', icon: '🌹', name: '小马谷水疗馆 · 西北私密莲花汤屋 VIP 包间' };
        if (y <= 186 && x >= 410) return { id: 'day_spa_vip_crystal', icon: '💎', name: '小马谷水疗馆 · 东北皇家水晶芳疗 VIP 包间' };
        if (x <= 222 && y >= 456) return { id: 'day_spa_sauna', icon: '♨️', name: '小马谷水疗馆 · 西南雪松干蒸桑拿房' };
        if (y >= 446 && x >= 244 && x <= 576) return { id: 'day_spa_reception', icon: '🪷', name: '小马谷水疗馆 · 南厅莲花前台与休憩雅座' };
        if (x <= 346) return { id: 'day_spa_hotspring', icon: '🫧', name: '小马谷水疗馆 · 西翼公共矿泉温泉浴池' };
        if (x >= 474) return { id: 'day_spa_mud_salon', icon: '💅', name: '小马谷水疗馆 · 东翼泥浆泡浴与美蹄沙龙' };
        return { id: 'day_spa_gallery', icon: '⛲', name: '小马谷水疗馆 · 中央紫晶莲花喷泉长廊' };
      },
      decals: [
        { key: 'rug_pastel_check', x: 410, y: 544 },
        { key: 'door_mat_exit', x: 410, y: 592 }
      ],
      props: [
        // Zone 1: South Grand Lotus Reception & Waiting Lounge
        { key: 'spa_reception', x: 410, y: 488, label: '玫瑰石英莲花迎宾台' },
        { key: 'spa_tea_cart', x: 298, y: 484, label: '迎宾花草茶点推车' },
        { key: 'spa_bamboo_pot', x: 546, y: 482 },
        { key: 'spa_heated_lounger', x: 304, y: 550, label: '温玉热石候客躺椅' },
        { key: 'spa_heated_lounger', x: 516, y: 550, label: '温玉热石候客躺椅' },
        { key: 'spa_bamboo_pot', x: 268, y: 574 },
        { key: 'spa_bamboo_pot', x: 552, y: 574 },

        // Central Lotus Gallery Centerpiece
        { key: 'spa_lotus_fountain', x: 410, y: 330, label: '粉莲花大理石香薰喷泉' },

        // Zone 2A: West Grand Public Mineral Hot-Spring Bathhouse
        { key: 'spa_towel_shelf', x: 76, y: 234, label: '雪松浴巾与精油架' },
        { key: 'spa_bamboo_pot', x: 256, y: 234 },
        { key: 'spa_bamboo_pot', x: 64, y: 426 },
        { key: 'spa_heated_lounger', x: 196, y: 424, label: '池畔温热大理石躺椅' },
        { key: 'spa_heated_lounger', x: 268, y: 424, label: '池畔温热大理石躺椅' },
        { key: 'spa_bamboo_pot', x: 328, y: 430 },

        // Zone 2B: Enclosed SW Cedar Dry Steam Sauna Alcove
        { key: 'spa_sauna_stove', x: 74, y: 536, label: '滚烫玄武岩桑拿石炉' },
        { key: 'spa_sauna_bench', x: 174, y: 514, label: '香杉双马桑拿木椅' },
        { key: 'spa_sauna_bench', x: 154, y: 568, label: '香杉热蒸长凳' },

        // Zone 3: East Public Sunken Mud-Bath & Beauty Salon Wing
        { key: 'spa_mud_tub', x: 536, y: 266, label: '翡翠矿泥冒泡泡澡桶' },
        { key: 'spa_mud_tub', x: 626, y: 266, label: '翡翠矿泥黄瓜泡澡桶' },
        { key: 'spa_towel_shelf', x: 726, y: 240, label: '东翼香氛浴袍柜' },
        { key: 'spa_salon_chair', x: 536, y: 396, label: '复古烘发美蹄沙龙椅' },
        { key: 'spa_salon_chair', x: 610, y: 396, label: '复古烘发美蹄沙龙椅' },
        { key: 'spa_massage_bed', x: 712, y: 366, label: '粉莲花精油按摩床' },
        { key: 'spa_tea_cart', x: 726, y: 426, label: '沙龙洋甘菊茶车' },
        { key: 'spa_bamboo_pot', x: 490, y: 428 },

        // Zone 4: North-West Enclosed Private VIP Lotus Suite
        { key: 'spa_rose_tub', x: 104, y: 102, label: '私密玫瑰花瓣牛奶浴缸' },
        { key: 'spa_massage_bed', x: 196, y: 100, label: '私密双马莲花按摩床' },
        { key: 'spa_massage_bed', x: 288, y: 100, label: '私密双马莲花按摩床' },
        { key: 'spa_bamboo_pot', x: 356, y: 92 },
        { key: 'spa_bamboo_pot', x: 70, y: 166 },
        { key: 'spa_privacy_screen', x: 124, y: 168, label: '雕花薰衣草私密屏风' },
        { key: 'spa_tea_cart', x: 214, y: 166, label: 'VIP 玫瑰花茶点车' },

        // Zone 5: North-East Enclosed Royal Crystal Aromatherapy VIP Suite
        { key: 'spa_bamboo_pot', x: 464, y: 92 },
        { key: 'spa_heated_lounger', x: 540, y: 98, label: '皇家水晶热石躺椅' },
        { key: 'spa_mud_tub', x: 628, y: 100, label: 'VIP 专享热泥浴缸' },
        { key: 'spa_rose_tub', x: 718, y: 102, label: '皇家金足玫瑰牛奶浴缸' },
        { key: 'spa_tea_cart', x: 576, y: 166, label: '水晶芳疗薰衣草茶车' },
        { key: 'spa_salon_chair', x: 632, y: 168, label: 'VIP 专属美鬃沙龙椅' },
        { key: 'spa_privacy_screen', x: 688, y: 168, label: '皇家紫丝绒屏风' },
        { key: 'spa_towel_shelf', x: 744, y: 166, label: '皇家浴袍精油架' }
      ],
      roomLights: [
        { x: 410, y: 520, r: 132, color: '255, 214, 240', strength: 0.72, flicker: false },
        { x: 194, y: 314, r: 140, color: '176, 244, 255', strength: 0.68, flicker: false },
        { x: 126, y: 530, r: 92, color: '255, 190, 132', strength: 0.78, flicker: true },
        { x: 622, y: 326, r: 140, color: '245, 206, 255', strength: 0.70, flicker: false },
        { x: 214, y: 122, r: 126, color: '255, 204, 232', strength: 0.74, flicker: false },
        { x: 606, y: 122, r: 126, color: '226, 204, 255', strength: 0.74, flicker: false }
      ],
      interactables: [
        {
          id: 'spa_reception', x: 410, y: 496, r: 54,
          label: '莲花水疗迎宾铃', icon: '🪷',
          bubble: '叮咚～芦荟和芙蓉姐妹微笑着递上热毛巾：“欢迎光临小马谷水疗馆，公池与双VIP汤屋都已备好热汤！”🪷💖',
          fxKind: 'heart', fxColor: '#ff96d4'
        },
        {
          id: 'spa_lotus_fountain', x: 410, y: 336, r: 52,
          label: '粉莲花香薰喷泉', icon: '⛲',
          bubble: '温润的玫瑰薰衣草香雾随泉水四散，深吸一口烦恼全都烟消云散！⛲✨',
          fxKind: 'sparkle', fxColor: '#a8f2ff'
        },
        {
          id: 'spa_sauna_stove', x: 78, y: 540, r: 46,
          label: '雪松热石桑拿炉', icon: '♨️',
          bubble: '哇，滚烫的桑拿蒸汽让全身毛孔都舒展开了！舀一勺泉水浇上玄武岩，香气瞬间升腾！♨️✨',
          fxKind: 'sparkle', fxColor: '#ffad66'
        },
        {
          id: 'spa_mud_tub', x: 582, y: 274, r: 56,
          label: '翡翠矿泥泡澡浴池', icon: '🥒',
          bubble: '像珍奇和柔柔一样敷上冰凉黄瓜片泡进热腾腾的矿泥浴缸，毛发立刻柔顺闪亮！🥒💚',
          fxKind: 'sparkle', fxColor: '#78e8b5'
        },
        {
          id: 'spa_vip_rose_tub', x: 104, y: 110, r: 50,
          label: '私密莲花玫瑰牛奶浴', icon: '🌹',
          bubble: '拉上象牙金幕布独享私密VIP汤屋，漂满玫瑰花瓣的温润牛奶浴舒缓极了！🌹🫧',
          fxKind: 'heart', fxColor: '#ff78b0'
        },
        {
          id: 'spa_vip_crystal_tea', x: 576, y: 170, r: 48,
          label: '皇家水晶VIP芳疗茶车', icon: '🍵',
          bubble: '品尝一口皇家水晶包间特调的薰衣草洋甘菊花茶，还附赠了一束鲜花香囊！🌸🍵',
          fxKind: 'sparkle', fxColor: '#d99eff', pickupItem: 'flower'
        }
      ],
      residents: [
        { charId: 'aloe', x: 356, y: 492, facingRight: true, homeZoneName: '小马谷水疗馆 · 南厅莲花前台与休憩雅座' },
        { charId: 'lotus_blossom', x: 464, y: 492, facingRight: false, homeZoneName: '小马谷水疗馆 · 南厅莲花前台与休憩雅座' }
      ]
    },
    function bakeDaySpa(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      pb.rect(0, 0, W, H, '#241129');

      // Outer Lavender-Gold Palace Roof Molding & Lotus Finial Crest
      bevelBox(pb, 44, 12, 340, 8, '#f5d4ff', '#a85ec9', '#4a1b61');
      bevelBox(pb, 436, 12, 340, 8, '#f5d4ff', '#a85ec9', '#4a1b61');
      // Central twin lotus spire crowns above the VIP wings
      for (const cx of [214, 606]) {
        pb.ellipse(cx, 12, 16, 7, '#ff96cc');
        pb.ellipse(cx, 10, 10, 5, '#ffd4e8');
        pb.ellipse(cx, 9, 4, 3, '#ffe866');
      }

      // === ZONES 4 & 5: NORTH-WEST & NORTH-EAST PRIVATE VIP SUITES (y: 18..186) ===
      const spaWin = { hi: '#fff2a6', mid: '#d9a432', sh: '#8c6115', out: '#4a1c5c' };
      const spaWainscot = {
        railHi: '#f7d878', railSh: '#3d1552', hi: '#8d4cb3', mid: '#6b338c', sh: '#451c5e', baseHi: '#ffd866'
      };
      for (const [sx0, sx1, win1, win2] of [[50, 378, 138, 290], [442, 770, 530, 682]]) {
        bevelBox(pb, sx0 - 6, 18, 6, 174, '#e6b8ff', '#9c52cc', '#451a5e');
        bevelBox(pb, sx1, 18, 6, 174, '#e6b8ff', '#9c52cc', '#451a5e');
        // Soft lilac VIP walls with purple scroll paneling & dark-violet wainscoting
        fillStripedWall(pb, sx0, 20, sx1, 58, 18, '#e3c7fa', '#d6b3f5');
        drawWainscot(pb, sx0, 44, sx1, 58, spaWainscot);
        drawArchedWindow(pb, win1, 22, 14, 28, spaWin, 'stained', windowRects, 64);
        drawArchedWindow(pb, win2, 22, 14, 28, spaWin, 'stained', windowRects, 64);
        // Luxury lilac filigree marble floor inside VIP suite
        fillLavenderFiligreeMarble(pb, sx0, 58, sx1, 186);
        // Rose-gold inlaid suite perimeter frame
        pb.rect(sx0 + 4, 62, (sx1 - sx0) - 8, 2, '#f2ca52');
        pb.rect(sx0 + 4, 180, (sx1 - sx0) - 8, 2, '#f2ca52');
      }
      // Distinct Rose-Silk Carpet Runner in NW Private Lotus Suite & Crystal-Plum Carpet in NE Suite!
      fillVelvetCarpet(pb, 152, 112, 306, 144, '#d96ca3', '#f29bc7', '#a64576', '#ffe07d', '#6b234a');
      fillVelvetCarpet(pb, 514, 112, 668, 144, '#8d52c9', '#b57ef0', '#5e2e94', '#ffe07d', '#3b1963');

      // === MAIN PUBLIC FLOOR: WEST HOT-SPRING + CENTRAL GALLERY + EAST MUD-BATH SALON (y: 186..450) ===
      // Partition wall separating North Private VIP Suites from Public Hall (y: 184..210)
      for (const [wx0, wx1] of [[42, 280], [356, 464], [540, 778]]) {
        pb.rect(wx0, 184, wx1 - wx0, 26, '#c89ce8');
        pb.rect(wx0, 184, wx1 - wx0, 2, '#ffe899');
        drawWainscot(pb, wx0, 194, wx1, 210, spaWainscot);
      }
      // Show-accurate arched purple-framed spa mirrors along the north public gallery walls!
      for (const mx of [122, 214, 410, 610, 704]) {
        pb.ellipse(mx, 192, 13, 8, '#ffd859');
        pb.ellipse(mx, 192, 10, 6, '#b8f0ff');
        pb.line(mx - 5, 195, mx + 2, 188, '#ffffff', 1);
      }
      // Side outer lavender palace walls
      bevelBox(pb, 36, 184, 8, 272, '#e6b8ff', '#9c52cc', '#451a5e');
      bevelBox(pb, 776, 184, 8, 272, '#e6b8ff', '#9c52cc', '#451a5e');

      // Fill ENTIRE grand public bathhouse & salon floor with lilac filigree marble!
      fillLavenderFiligreeMarble(pb, 44, 210, 776, 450);
      // Fill archway floor thresholds into VIP Suites so floor flows seamlessly!
      fillLavenderFiligreeMarble(pb, 280, 180, 356, 214);
      fillLavenderFiligreeMarble(pb, 464, 180, 540, 214);

      // Draped Ivory-and-Gold Curtained Archways framing BOTH North Private VIP Suites!
      drawCurtainedArchway(pb, 280, 356, 184, 210);
      drawCurtainedArchway(pb, 464, 540, 184, 210);

      // Show-Accurate MLP:FiM PURPLE-AND-WHITE SPIRAL COLUMNS flanking the Central Lotus Gallery!
      drawSpiralSpaColumn(pb, 344, 210, 258, 10);
      drawSpiralSpaColumn(pb, 466, 210, 258, 10);
      drawSpiralSpaColumn(pb, 344, 392, 444, 10);
      drawSpiralSpaColumn(pb, 466, 392, 444, 10);
      // Central Golden-Lotus Circular Floor Medallion beneath the Lotus Fountain (410, 330)!
      for (let deg = 0; deg < 360; deg += 0.7) {
        const a = (deg * Math.PI) / 180;
        pb.set(Math.round(410 + Math.cos(a) * 52), Math.round(330 + Math.sin(a) * 38), '#f2ca52');
        pb.set(Math.round(410 + Math.cos(a) * 49), Math.round(330 + Math.sin(a) * 35), '#ff96cc');
      }

      // === ZONE 2A: WEST BUILT-IN STEAMING TURQUOISE MINERAL HOT-SPRING POOL (x: 94..294, y: 248..372)! ===
      drawSpaHotSpringPool(pb, 94, 248, 294, 372);

      // === ZONE 3: EAST BUILT-IN PLUM & LAVENDER-PINK SUNKEN MUD-BATH PLATFORM (x: 492..674, y: 224..304)! ===
      bevelBox(pb, 492, 224, 182, 80, '#ffd4e8', '#b86bb5', '#6e3278');
      fillBakeryTile(pb, 498, 230, 668, 298, 12, '#e6b8e8', '#cf92d9', '#9959ad', '#f7e0fa', '#e8c4f0');
      pb.rect(496, 228, 174, 2, '#ffe07d');
      pb.rect(496, 298, 174, 2, '#ffe07d');

      // === ZONE 2B: ENCLOSED SOUTH-WEST CEDAR DRY STEAM SAUNA ALCOVE (x: 44..216, y: 468..582)! ===
      // Partition wall between West Bathhouse & SW Sauna (y: 448..470, sauna doorway x: 96..158!)
      for (const [wx0, wx1] of [[42, 96], [158, 224]]) {
        bevelBox(pb, wx0, 448, wx1 - wx0, 22, '#e3a168', '#a86432', '#5c3114');
      }
      bevelBox(pb, 36, 448, 8, 144, '#e3a168', '#a86432', '#5c3114');
      bevelBox(pb, 216, 448, 8, 144, '#e3a168', '#a86432', '#5c3114');
      bevelBox(pb, 36, 582, 188, 10, '#e3a168', '#a86432', '#5c3114');
      // Warm aromatic vertical cedar wood-paneled sauna wall + slatted cedar sauna floor!
      drawCedarPlankWall(pb, 44, 466, 216, 484);
      fillWoodPlanks(pb, 44, 480, 216, 582, {
        p1: '#dba068', p2: '#cf9057', p3: '#c2824a',
        hi: '#edb680', sh: '#9e6231', seam: '#70411c', grain: '#b0723e', peg: '#593215'
      }, 8, 149);
      // Warm sauna timber doorway threshold (x: 96..158, y: 448..480)
      fillWoodPlanks(pb, 96, 448, 158, 482, {
        p1: '#e0a66e', p2: '#d4965c', p3: '#c4864e',
        hi: '#f2bd88', sh: '#9c6232', seam: '#73421d', grain: '#b0723e', peg: '#593215'
      }, 7, 151);

      // === ZONE 1: SOUTH GRAND LOTUS RECEPTION & WAITING LOUNGE (x: 248..572, y: 446..588)! ===
      // Cutaway bottom wall under East Salon (x: 572..784) & West Bathhouse gap (x: 224..248)
      bevelBox(pb, 216, 448, 34, 12, '#e6b8ff', '#9c52cc', '#451a5e');
      bevelBox(pb, 570, 448, 214, 12, '#e6b8ff', '#9c52cc', '#451a5e');
      bevelBox(pb, 242, 448, 8, 148, '#e6b8ff', '#9c52cc', '#451a5e');
      bevelBox(pb, 570, 448, 8, 148, '#e6b8ff', '#9c52cc', '#451a5e');
      fillLavenderFiligreeMarble(pb, 250, 446, 570, 588);
      // Decorative floral lotus welcome runner stripe leading from reception to gallery
      pb.rect(254, 450, 312, 3, '#f2ca52');
      pb.rect(254, 581, 312, 3, '#f2ca52');

      // South Reception Wall + Grand Arched Lotus Spa Entrance (x=410)
      for (const [x0, x1] of [[242, 382], [438, 578]]) {
        pb.rect(x0, 586, x1 - x0, 16, '#9c52cc');
        pb.rect(x0, 586, x1 - x0, 2, '#f5d4ff');
        pb.rect(x0, 600, x1 - x0, 2, '#451a5e');
      }
      drawDoorOpening(pb, 410, 586, 608, {
        frameOut: '#3b154f', frameHi: '#fff0ad', frameMid: '#e6b83e', frameSh: '#8f6716',
        threshHi: '#fff5fa', threshMid: '#f2c2e0', stepOut: '#e8d4f0', finial: '#ff85c0'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 50, 58, 328, 5, 'rgba(92, 26, 98, 0.20)', 'rgba(92, 26, 98, 0.09)');
      paintMultiplyRect(ctx, 442, 58, 328, 5, 'rgba(92, 26, 98, 0.20)', 'rgba(92, 26, 98, 0.09)');
      paintMultiplyRect(ctx, 44, 210, 732, 6, 'rgba(92, 26, 98, 0.20)', 'rgba(92, 26, 98, 0.09)');
      paintMultiplyRect(ctx, 44, 480, 172, 5, 'rgba(110, 46, 16, 0.24)', 'rgba(110, 46, 16, 0.10)');
    },
    function extraDrawDaySpa(pctx, ox, oy, nowT) {
      // 1. Shimmering animated turquoise water ripple sparkles across the West Public Hot-Spring Pool!
      pctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (let i = 0; i < 12; i++) {
        const rx = 114 + ((i * 27 + Math.floor(nowT * 6)) % 156);
        const ry = 266 + ((i * 19) % 86);
        const w = 3 + ((i + Math.floor(nowT * 3)) % 4);
        pctx.fillRect(ox + rx, oy + ry, w, 1);
      }
      // 2. Softly rising translucent white steam wisps over the West Hot Spring & SW Cedar Sauna!
      const steamSources = [
        [136, 290], [196, 276], [250, 310], [170, 344], [234, 348],
        [76, 514], [122, 524], [158, 540]
      ];
      for (let i = 0; i < steamSources.length; i++) {
        const [bx, by] = steamSources[i];
        const cycle = (nowT * 0.55 + i * 0.37) % 1.0;
        const wy = by - Math.round(cycle * 22);
        const wx = bx + Math.round(Math.sin(nowT * 2.1 + i * 1.7) * 3);
        const alpha = (cycle < 0.25 ? cycle * 2.0 : (1.0 - cycle) * 0.65) * 0.55;
        pctx.fillStyle = `rgba(255, 250, 255, ${alpha.toFixed(2)})`;
        pctx.fillRect(ox + wx, oy + wy, 3, 2);
        pctx.fillRect(ox + wx + 1, oy + wy - 2, 2, 2);
      }
    }
  );

  // ===========================================================================
  // 10. PONYVILLE JOKE SHOP — 整蛊笑话店 (560 x 460)
  //     Whimsical Zigzag Carnival Trick-Shop + Harlequin Checkered Floor +
  //     NW Novelty Bay + NE Funhouse Mirror Alcove!
  // ===========================================================================
  PI.registerInterior(
    'joke_shop',
    {
      zhName: '整蛊笑话店',
      enName: 'Ponyville Joke Shop',
      icon: '🤡',
      color: '#b854f0',
      shadowTint: 'rgba(84, 24, 98, 0.30)',
      ambientDim: 0.44,
      subtitle: '满屋奇趣整蛊道具、弹簧小丑盒与哈哈镜的狂欢小店'
    },
    {
      w: 560,
      h: 460,
      stairX: 280,
      voidBg: '#221029',
      spawn: { x: 280, y: 366 },
      exitZone: { x: 280, y: 412, r: 28 },
      walkShapes: [
        // Main Zigzag Carnival Hall
        { kind: 'rect', x0: 64, y0: 144, x1: 496, y1: 396 },
        // NW Pop-Out Novelty Trick Bay
        { kind: 'rect', x0: 44, y0: 100, x1: 274, y1: 164 },
        // NE Pop-Out Funhouse Mirror Alcove
        { kind: 'rect', x0: 320, y0: 100, x1: 516, y1: 164 },
        // South Carnival Door Alcove
        { kind: 'rect', x0: 250, y0: 384, x1: 310, y1: 428 }
      ],
      minimapLinks: [],
      resolveZone(x, y) {
        if (y <= 156 && x >= 320) return { id: 'joke_shop_funhouse', icon: '🪞', name: '整蛊笑话店 · 东北哈哈镜奇趣角' };
        if (y <= 156 && x <= 274) return { id: 'joke_shop_shelves', icon: '🎭', name: '整蛊笑话店 · 西北恶作剧道具架' };
        return { id: 'joke_shop_hall', icon: '🤡', name: '整蛊笑话店 · 狂欢整蛊主厅' };
      },
      decals: [
        { key: 'door_mat_exit', x: 280, y: 412 }
      ],
      props: [
        { key: 'joke_novelty_shelf', x: 104, y: 126, label: '尖叫鸡与假胡子货架' },
        { key: 'joke_novelty_shelf', x: 198, y: 126, label: '彩带喷雾与假蜘蛛架' },
        { key: 'sc_balloon_cluster', x: 364, y: 128, label: '狂欢彩球束' },
        { key: 'joke_magic_mirror', x: 462, y: 128, label: '波浪哈哈魔镜' },
        { key: 'lamp_floor_warm', x: 84, y: 206 },
        { key: 'lamp_floor_warm', x: 476, y: 206 },
        { key: 'joke_counter', x: 280, y: 224, label: '小丑尖叫鸡整蛊柜台' },
        { key: 'joke_jack_box', x: 130, y: 266, label: '巨型发条弹簧小丑盒' },
        { key: 'joke_whoopee_stool', x: 424, y: 266, label: '恶作剧放屁垫高脚凳' },
        { key: 'joke_whoopee_stool', x: 374, y: 314, label: '整蛊放屁垫圆凳' },
        { key: 'sc_balloon_cluster', x: 86, y: 376, label: '店门口派对气球' },
        { key: 'sc_balloon_cluster', x: 474, y: 376, label: '店门口派对气球' }
      ],
      roomLights: [
        { x: 280, y: 256, r: 138, color: '255, 212, 250', strength: 0.74, flicker: false },
        { x: 420, y: 132, r: 84, color: '255, 224, 152', strength: 0.66, flicker: false }
      ],
      interactables: [
        {
          id: 'joke_jack_box', x: 130, y: 272, r: 46,
          label: '弹簧小丑惊喜盒', icon: '🤡',
          bubble: '摇动铜发条——叮咚咚——砰！！弹簧小丑弹出来洒下漫天彩带！🎉🤡',
          fxKind: 'confetti', fxColor: '#ff5cb8'
        },
        {
          id: 'joke_whoopee_stool', x: 424, y: 270, r: 42,
          label: '恶作剧放屁垫圆凳', icon: '🤣',
          bubble: '噗嗤——！坐下瞬间发出响亮的放屁垫声音！🤣💨',
          fxKind: 'confetti', fxColor: '#ffd859'
        },
        {
          id: 'joke_magic_mirror', x: 462, y: 136, r: 46,
          label: '波浪哈哈魔镜', icon: '🪞',
          bubble: '镜子里的耳朵拉得比长颈鹿还长，尾巴圆得像一颗大棉花糖！🪞✨',
          fxKind: 'sparkle', fxColor: '#8ce8ff'
        },
        {
          id: 'joke_counter', x: 280, y: 230, r: 50,
          label: '整蛊道具柜台', icon: '🐔',
          bubble: '按了一下柜台上的橡胶尖叫鸡——“嘎嗷嗷嗷！！”整条街都听见啦！🐔🎉',
          fxKind: 'confetti', fxColor: '#a864ff'
        }
      ],
      residents: []
    },
    function bakeJokeShop(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      pb.rect(0, 0, W, H, '#221029');

      // Festive Scalloped Carnival Roof Valance & Central Jester-Star Pediment!
      bevelBox(pb, 36, 40, 246, 8, '#ff94cc', '#9c32b8', '#421254');
      bevelBox(pb, 312, 40, 212, 8, '#ffe066', '#9c32b8', '#421254');
      bevelBox(pb, 274, 46, 46, 50, '#ffe066', '#872da8', '#3b104d');
      pb.ellipse(297, 70, 14, 14, '#ff5cb8');
      pb.ellipse(297, 70, 9, 9, '#ffe066');
      pb.ellipse(297, 70, 4, 4, '#ffffff');
      bevelBox(pb, 274, 88, 46, 10, '#ff94cc', '#9c32b8', '#421254');
      bevelBox(pb, 36, 46, 8, 126, '#e682ff', '#872da8', '#3b104d');
      bevelBox(pb, 516, 46, 8, 126, '#e682ff', '#872da8', '#3b104d');
      bevelBox(pb, 56, 144, 8, 264, '#e682ff', '#872da8', '#3b104d');
      bevelBox(pb, 496, 144, 8, 264, '#e682ff', '#872da8', '#3b104d');

      // Magenta-and-Cream Striped Carnival Back Walls (NW & NE bays + center notch!)
      const jokeWin = { hi: '#ffe066', mid: '#ff66aa', sh: '#8c2259', out: '#3b0e2e' };
      for (const [wx0, wx1] of [[44, 274], [320, 516]]) {
        fillStripedWall(pb, wx0, 48, wx1, 100, 12, '#ffebf7', '#ffd1eb');
        drawWainscot(pb, wx0, 84, wx1, 100, {
          railHi: '#ffe066', railSh: '#471559', hi: '#a345cc', mid: '#7d2ea3', sh: '#4a1863'
        });
      }
      fillStripedWall(pb, 274, 96, 320, 144, 12, '#ffebf7', '#ffd1eb');
      drawWainscot(pb, 274, 128, 320, 144, {
        railHi: '#ffe066', railSh: '#471559', hi: '#a345cc', mid: '#7d2ea3', sh: '#4a1863'
      });
      drawArchedWindow(pb, 154, 52, 14, 30, jokeWin, 'stained', windowRects, 106);
      drawArchedWindow(pb, 410, 52, 14, 30, jokeWin, 'stained', windowRects, 106);

      // Festive Carnival Bunting Garlands Draped Across the Walls!
      drawBuntingGarland(pb, 48, 270, 54, 10);
      drawBuntingGarland(pb, 324, 512, 54, 10);

      // Lively Purple-and-Gold Harlequin Diamond Checkered Floor!
      const inJoke = (x, y) =>
        (x >= 64 && x <= 496 && y >= 144 && y <= 398) ||
        (x >= 44 && x <= 274 && y >= 100 && y <= 164) ||
        (x >= 320 && x <= 516 && y >= 100 && y <= 164) ||
        (x >= 250 && x <= 310 && y >= 384 && y <= 428);
      fillDiamondMarble(pb, 44, 100, 516, 428, 20, '#f5d469', '#8a48bd', '#522278', '#fff2a6', '#b36ee6', '#ff66b0', inJoke);
      // Center polka-dot carnival rug decal baked right in front of counter
      pb.ellipse(280, 306, 56, 32, '#e64288');
      pb.ellipse(280, 306, 48, 26, '#ff78b5');
      for (const [dx, dy, c] of [[-26, -6, '#ffe066'], [0, -12, '#5ce1ff'], [26, -6, '#ffe066'], [-18, 10, '#6ee07a'], [18, 10, '#fff5a6']]) {
        pb.ellipse(280 + dx, 306 + dy, 4, 3, c);
      }

      // South Cutaway Wall + Whimsical Trick-Shop Door (x=280)
      for (const [x0, x1] of [[56, 252], [308, 504]]) {
        pb.rect(x0, 398, x1 - x0, 16, '#872da8');
        pb.rect(x0, 398, x1 - x0, 2, '#ffe066');
        pb.rect(x0, 412, x1 - x0, 2, '#3b104d');
      }
      drawDoorOpening(pb, 280, 404, 426, {
        frameOut: '#3b104d', frameHi: '#ffe066', frameMid: '#ff66aa', frameSh: '#8c2259',
        threshHi: '#fff5b8', threshMid: '#e6b83e', stepOut: '#d9c3e6', finial: '#5ce1ff'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 44, 100, 230, 5, 'rgba(84, 24, 98, 0.22)', 'rgba(84, 24, 98, 0.10)');
      paintMultiplyRect(ctx, 320, 100, 196, 5, 'rgba(84, 24, 98, 0.22)', 'rgba(84, 24, 98, 0.10)');
      paintMultiplyRect(ctx, 274, 144, 46, 5, 'rgba(84, 24, 98, 0.22)');
    }
  );

  // ===========================================================================
  // 11. CAFE HAY — 干草咖啡馆 (640 x 480)
  //     Cozy L-Shaped Parisian-Ponyville Corner Bistro + Open Espresso &
  //     Hayburger Bar + East Sunlit Window Dining Nook!
  // ===========================================================================
  PI.registerInterior(
    'cafe_hay',
    {
      zhName: '干草咖啡馆',
      enName: 'Hayburger & Espresso Café',
      icon: '☕',
      color: '#c95e3a',
      shadowTint: 'rgba(84, 28, 16, 0.32)',
      ambientDim: 0.45,
      subtitle: '巴黎风情小马谷街角咖啡馆、现磨燕麦拿铁与招牌干草汉堡吧'
    },
    {
      w: 640,
      h: 480,
      stairX: 234,
      voidBg: '#26130f',
      spawn: { x: 234, y: 386 },
      exitZone: { x: 234, y: 432, r: 28 },
      walkShapes: [
        // Main West-South Bistro Dining Hall + Espresso Bar
        { kind: 'rect', x0: 46, y0: 120, x1: 422, y1: 418 },
        // L-Wing: East Sunlit Window Dining Nook
        { kind: 'rect', x0: 406, y0: 212, x1: 596, y1: 418 },
        // South Corner Bistro Entrance Alcove
        { kind: 'rect', x0: 204, y0: 404, x1: 264, y1: 448 }
      ],
      minimapLinks: [],
      resolveZone(x, y) {
        if (x >= 420) return { id: 'cafe_hay_nook', icon: '🥐', name: '干草咖啡馆 · 东侧阳光临窗雅座' };
        if (y <= 216 && x <= 254) return { id: 'cafe_hay_bar', icon: '☕', name: '干草咖啡馆 · 现磨浓缩与干草汉堡吧台' };
        return { id: 'cafe_hay_bistro', icon: '🍔', name: '干草咖啡馆 · 烛光酒红小酒馆主厅' };
      },
      decals: [
        { key: 'door_mat_exit', x: 234, y: 432 }
      ],
      props: [
        // North Espresso & Hayburger Bar
        { key: 'cafe_menu_board', x: 92, y: 146, label: '今日手写特调黑板' },
        { key: 'cafe_espresso_bar', x: 186, y: 166, label: '意式浓缩咖啡与干草汉堡吧台' },
        { key: 'cafe_bar_stool', x: 152, y: 204, label: '吧台皮垫高脚凳' },
        { key: 'cafe_bar_stool', x: 186, y: 204, label: '吧台皮垫高脚凳' },
        { key: 'cafe_bar_stool', x: 220, y: 204, label: '吧台皮垫高脚凳' },
        { key: 'lamp_floor_warm', x: 398, y: 146 },

      // Cozy Candlelit Bistro Booths & Tables (6 booth seats + 2 chairs + 3 stools = 11 seats!)
        { key: 'cafe_booth_bench', x: 332, y: 166, label: '北侧酒红卡座沙发' },
        { key: 'cafe_bistro_table', x: 332, y: 202, label: '烛光双马咖啡桌' },
        { key: 'cafe_booth_bench', x: 116, y: 294, label: '西侧卡座皮沙发' },
        { key: 'cafe_bistro_table', x: 116, y: 330, label: '招牌干草汉堡餐桌' },
        { key: 'cafe_booth_bench', x: 516, y: 256, label: '临窗软垫双马卡座' },
        { key: 'cafe_bistro_table', x: 516, y: 292, label: '阳光下午茶圆桌' },
        { key: 'sc_cafe_chair', x: 516, y: 334, label: '巴黎风情藤椅' },
        { key: 'sc_cafe_chair', x: 454, y: 372, label: '街角咖啡藤椅' },
        { key: 'lamp_floor_warm', x: 576, y: 236 },
        { key: 'potted_fern', x: 68, y: 398 },
        { key: 'potted_fern', x: 574, y: 398 }
      ],
      roomLights: [
        { x: 228, y: 256, r: 132, color: '255, 208, 152', strength: 0.74, flicker: false },
        { x: 506, y: 314, r: 108, color: '255, 218, 162', strength: 0.70, flicker: false }
      ],
      interactables: [
        {
          id: 'cafe_espresso_bar', x: 186, y: 174, r: 52,
          label: '浓缩咖啡与干草汉堡吧', icon: '☕',
          bubble: '来一份热腾腾的招牌双层干草汉堡配燕麦拿铁！还附赠一块焦糖肉桂小蛋糕！🍔☕',
          fxKind: 'sparkle', fxColor: '#ffb866', pickupItem: 'cupcake'
        },
        {
          id: 'cafe_menu_board', x: 92, y: 152, r: 44,
          label: '今日菜单黑板', icon: '📋',
          bubble: '今日推荐：蒲公英燕麦拿铁 3 比特 · 双层酥脆干草汉堡 5 比特 · 苹果焦糖可颂 4 比特！🥐☕',
          fxKind: 'sparkle', fxColor: '#ffe07d'
        },
        {
          id: 'cafe_booth_candle', x: 516, y: 304, r: 44,
          label: '临窗烛光雅座', icon: '🕯️',
          bubble: '摇曳的小蜡烛配上窗外小马谷微风，坐在这里聊天写信惬意极了！🕯️💖',
          fxKind: 'heart', fxColor: '#ff9478'
        }
      ],
      residents: []
    },
    function bakeCafeHay(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      const walnutFloor = {
        p1: '#9c6642', p2: '#8f5a38', p3: '#825030',
        hi: '#b57b52', sh: '#6b3e22', seam: '#4a2814', grain: '#754628', peg: '#381c0d'
      };
      pb.rect(0, 0, W, H, '#26130f');

      // Outer Burgundy-and-Cream Parisian Bistro Frame (L-Shaped Silhouette!)
      bevelBox(pb, 38, 46, 392, 8, '#f0a694', '#9e2e3b', '#471219');
      bevelBox(pb, 38, 52, 8, 378, '#e38f7d', '#8f2834', '#421017');
      bevelBox(pb, 422, 52, 8, 108, '#e38f7d', '#8f2834', '#421017');
      bevelBox(pb, 422, 146, 182, 8, '#f0a694', '#9e2e3b', '#471219');
      bevelBox(pb, 596, 152, 8, 278, '#e38f7d', '#8f2834', '#421017');

      // North Main Bistro Wall (x: 46..422, y: 54..120) & East Nook Wall (x: 422..596, y: 154..212)
      const bistroWin = { hi: '#ffe8b8', mid: '#b83c48', sh: '#6b1c26', out: '#380c12' };
      const bistroWain = {
        railHi: '#f0cc96', railSh: '#3d1017', hi: '#a33340', mid: '#7d222e', sh: '#4d131b', baseHi: '#e6b85c'
      };
      pb.rect(46, 54, 376, 66, '#fff3e0');
      drawWainscot(pb, 46, 98, 422, 120, bistroWain);
      drawBistroAwning(pb, 52, 418, 54, 10, '#ba2e3c', '#fff7eb', '#5c141c');
      drawArchedWindow(pb, 290, 62, 15, 32, bistroWin, 'velvet', windowRects, 126);
      drawArchedWindow(pb, 374, 62, 15, 32, bistroWin, 'velvet', windowRects, 126);

      pb.rect(422, 154, 174, 58, '#fff3e0');
      drawWainscot(pb, 422, 192, 596, 212, bistroWain);
      drawBistroAwning(pb, 426, 592, 154, 9, '#ba2e3c', '#fff7eb', '#5c141c');
      drawArchedWindow(pb, 512, 160, 17, 30, bistroWin, 'velvet', windowRects, 218);

      // Rich Warm Walnut Bistro Floorboards!
      const inCafe = (x, y) =>
        (x >= 46 && x <= 424 && y >= 120 && y <= 420) ||
        (x >= 406 && x <= 596 && y >= 212 && y <= 420) ||
        (x >= 204 && x <= 264 && y >= 404 && y <= 448);
      fillWoodPlanks(pb, 46, 120, 596, 448, walnutFloor, 9, 103, inCafe);
      // Warm cream-and-burgundy bistro tile apron right behind the espresso bar (x: 112..256, y: 120..186)
      fillBakeryTile(pb, 112, 120, 256, 186, 12, '#f5e6d3', '#ba4852', '#78262e', '#fff7eb', '#d96670');
      // Cozy inlaid burgundy-and-gold café carpet runner in the main dining salon!
      fillVelvetCarpet(pb, 224, 266, 376, 366, '#8c2832', '#ab3844', '#631a21', '#f0c478', '#421015');

      // South Cutaway Wall + Welcoming Corner Bistro Door (x=234)
      for (const [x0, x1] of [[38, 206], [262, 604]]) {
        pb.rect(x0, 420, x1 - x0, 16, '#8f2834');
        pb.rect(x0, 420, x1 - x0, 2, '#f0cc96');
        pb.rect(x0, 434, x1 - x0, 2, '#421017');
      }
      drawDoorOpening(pb, 234, 420, 444, {
        frameOut: '#380e14', frameHi: '#f0cc96', frameMid: '#b57b47', frameSh: '#5c361a',
        threshHi: '#fae6c2', threshMid: '#cfa065', stepOut: '#d4be9c', finial: '#ffd859'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 46, 120, 376, 6, 'rgba(84, 28, 16, 0.24)', 'rgba(84, 28, 16, 0.11)');
      paintMultiplyRect(ctx, 422, 212, 174, 6, 'rgba(84, 28, 16, 0.24)', 'rgba(84, 28, 16, 0.11)');
    }
  );

  // ===========================================================================
  // 12. QUILLS & SOFAS — 羽毛笔与沙发店 (680 x 480)
  //     Canon Split Twin-Showroom Divided by a Grand Carved Mahogany Archway:
  //     West Plush Sofa Gallery (8 seats!) + East Quill & Ink Emporium!
  // ===========================================================================
  PI.registerInterior(
    'quills_sofas',
    {
      zhName: '羽毛笔与沙发店',
      enName: 'Quills and Sofas',
      icon: '🛋️',
      color: '#b8427a',
      shadowTint: 'rgba(72, 26, 48, 0.30)',
      ambientDim: 0.46,
      subtitle: '西翼皇室丝绒沙发画廊与东翼羽毛笔墨水专柜（今日羽毛笔刚好卖完！）'
    },
    {
      w: 680,
      h: 480,
      stairX: 496,
      voidBg: '#24141d',
      spawn: { x: 496, y: 386 },
      exitZone: { x: 496, y: 432, r: 28 },
      walkShapes: [
        // West Wing: Plush Sofa Showroom Gallery
        { kind: 'rect', x0: 44, y0: 112, x1: 326, y1: 416 },
        // Grand Carved Mahogany Central Archway
        { kind: 'rect', x0: 316, y0: 214, x1: 368, y1: 326 },
        // East Wing: Quill & Ink Emporium
        { kind: 'rect', x0: 356, y0: 112, x1: 636, y1: 416 },
        // South Emporium Entrance Alcove
        { kind: 'rect', x0: 466, y0: 404, x1: 526, y1: 448 }
      ],
      minimapLinks: [
        { x: 330, y: 218, w: 22, h: 104 }
      ],
      resolveZone(x) {
        if (x <= 340) return { id: 'quills_sofas_gallery', icon: '🛋️', name: '羽毛笔与沙发店 · 西翼皇室绒面沙发画廊' };
        return { id: 'quills_sofas_emporium', icon: '🪶', name: '羽毛笔与沙发店 · 东翼羽毛笔与墨水专柜' };
      },
      decals: [
        { key: 'door_mat_exit', x: 496, y: 432 }
      ],
      props: [
        // West Plush Sofa Gallery (8 Sumptuous Seats!)
        { key: 'lamp_floor_warm', x: 64, y: 144 },
        { key: 'qs_sofa_royal', x: 184, y: 162, label: '皇室深红纽扣切斯特菲尔德沙发' },
        { key: 'qs_armchair_plush', x: 276, y: 176, label: '高背丝绒贵妃扶手椅' },
        { key: 'qs_sofa_teal', x: 116, y: 268, label: '孔雀青天鹅绒双马沙发' },
        { key: 'qs_sofa_gold', x: 184, y: 376, label: '鎏金锦缎皇室长沙发' },
        { key: 'qs_armchair_plush', x: 276, y: 368, label: '丝绒阅读单马扶手椅' },
        { key: 'lamp_floor_warm', x: 64, y: 392 },

        // East Quill & Ink Emporium
        { key: 'lib_bookshelf_short', x: 406, y: 134, label: '羊皮纸与封蜡火漆架' },
        { key: 'lib_bookshelf_short', x: 586, y: 134, label: '彩墨瓶与信纸陈列架' },
        { key: 'qs_ink_counter', x: 496, y: 174, label: '达文波特的羽毛笔墨水柜台' },
        { key: 'qs_quill_barrels', x: 416, y: 266, label: '空空如也的鹅毛笔桶' },
        { key: 'qs_quill_barrels', x: 578, y: 266, label: '孔雀羽毛笔展示桶' },
        { key: 'qs_quill_barrels', x: 582, y: 344, label: '特制书写羽毛桶' },
        { key: 'lamp_floor_warm', x: 614, y: 148 },
        { key: 'lamp_floor_warm', x: 378, y: 392 },
        { key: 'potted_fern', x: 614, y: 396 }
      ],
      roomLights: [
        { x: 184, y: 264, r: 132, color: '255, 214, 224', strength: 0.72, flicker: false },
        { x: 496, y: 256, r: 128, color: '255, 224, 168', strength: 0.72, flicker: false }
      ],
      interactables: [
        {
          id: 'qs_ink_counter', x: 496, y: 180, r: 52,
          label: '羽毛笔墨水柜台', icon: '🪶',
          bubble: '抱歉！今天羽毛笔刚刚卖完，不过我们这儿有全小马谷最舒服的沙发！🛋️🪶',
          fxKind: 'sparkle', fxColor: '#ff96c8'
        },
        {
          id: 'qs_sofa_royal', x: 184, y: 160, r: 52,
          label: '皇室切斯特菲尔德沙发', icon: '🛋️',
          bubble: '陷进软绵绵的酒红丝绒里——连紫悦和穗龙都差点忘了自己原本只是来买羽毛笔的！🛋️✨',
          fxKind: 'heart', fxColor: '#ff70a6'
        },
        {
          id: 'qs_quill_barrels', x: 416, y: 272, r: 44,
          label: '羽毛笔展示木桶', icon: '🪶',
          bubble: '探头往木桶里一看……真的只剩半根皱巴巴的小羽毛，不过旁边倒是有全套闪亮彩墨！🖋️',
          fxKind: 'sparkle', fxColor: '#ffd966'
        }
      ],
      residents: []
    },
    function bakeQuillsSofas(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      const mahoganyPal = {
        p1: '#9e5c42', p2: '#8f4f38', p3: '#804530',
        hi: '#b87256', sh: '#693422', seam: '#472114', grain: '#753d29', peg: '#36180d'
      };
      const oakPal = {
        p1: '#d9a468', p2: '#cc9458', p3: '#bf874c',
        hi: '#ebb980', sh: '#a36e38', seam: '#754820', grain: '#b0783f', peg: '#593315'
      };
      pb.rect(0, 0, W, H, '#24141d');

      // Outer Carved Mahogany Twin-Showroom Frame
      bevelBox(pb, 36, 46, 608, 8, '#e396b8', '#872c58', '#3d1026');
      bevelBox(pb, 36, 52, 8, 378, '#c9789e', '#78244d', '#380e22');
      bevelBox(pb, 636, 52, 8, 378, '#c9789e', '#78244d', '#380e22');

      // West Sofa Gallery North Wall (burgundy striped silk wallpaper) & East Emporium North Wall (cream parchment)!
      const qsWin = { hi: '#ffe8a6', mid: '#c48e3b', sh: '#734d18', out: '#38210a' };
      fillStripedWall(pb, 44, 54, 330, 112, 14, '#f5d9e6', '#e8bfd3');
      drawWainscot(pb, 44, 92, 330, 112, {
        railHi: '#e6b85c', railSh: '#47182b', hi: '#8f4059', mid: '#6e2c42', sh: '#451827'
      });
      drawArchedWindow(pb, 118, 60, 15, 32, qsWin, 'velvet', windowRects, 118);
      drawArchedWindow(pb, 256, 60, 15, 32, qsWin, 'velvet', windowRects, 118);

      fillStripedWall(pb, 352, 54, 636, 112, 16, '#fff5e6', '#f2e2cb');
      drawWainscot(pb, 352, 92, 636, 112, {
        railHi: '#e6b87d', railSh: '#4d2b14', hi: '#a66d42', mid: '#82502c', sh: '#543018'
      });
      drawArchedWindow(pb, 496, 60, 16, 32, qsWin, 'clear', windowRects, 118);

      // West Wing Mahogany Floor + Grand Velvet Crimson Showroom Display Carpet!
      fillWoodPlanks(pb, 44, 112, 332, 418, mahoganyPal, 9, 59);
      fillVelvetCarpet(pb, 74, 130, 304, 398, '#8c1f40', '#b32d56', '#61122b', '#ffd859', '#3d0a1a');

      // East Wing Warm Golden-Oak Floorboards!
      fillWoodPlanks(pb, 350, 112, 636, 418, oakPal, 9, 83);
      fillWoodPlanks(pb, 466, 404, 526, 448, oakPal, 8, 89);

      // Grand Carved Mahogany Central Partition Wall & Archway (x: 330..352, open y: 214..326!)
      for (const [py0, py1] of [[54, 214], [326, 430]]) {
        pb.rect(330, py0, 22, py1 - py0, '#693422');
        pb.rect(330, py0, 1, py1 - py0, '#2e140c');
        pb.rect(351, py0, 1, py1 - py0, '#2e140c');
        pb.rect(331, py0, 4, py1 - py0, '#a35e43');
        pb.rect(347, py0, 4, py1 - py0, '#421e12');
      }
      fillWoodPlanks(pb, 328, 214, 354, 326, oakPal, 8, 97);
      for (const ay of [204, 326]) {
        bevelBox(pb, 327, ay, 28, 10, '#ffe899', '#c9932c', '#694610');
      }

      // South Cutaway Wall + East Emporium Shopfront Door Opening (x=496)
      for (const [x0, x1] of [[36, 468], [524, 644]]) {
        pb.rect(x0, 418, x1 - x0, 16, '#78244d');
        pb.rect(x0, 418, x1 - x0, 2, '#f0b8d4');
        pb.rect(x0, 432, x1 - x0, 2, '#380e22');
      }
      drawDoorOpening(pb, 496, 418, 442, {
        frameOut: '#380e22', frameHi: '#ffe899', frameMid: '#c9932c', frameSh: '#6e4912',
        threshHi: '#fae6c2', threshMid: '#cfa065', stepOut: '#d4be9c', finial: '#ffd859'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 44, 112, 286, 6, 'rgba(72, 26, 48, 0.22)', 'rgba(72, 26, 48, 0.10)');
      paintMultiplyRect(ctx, 352, 112, 284, 6, 'rgba(72, 26, 48, 0.20)', 'rgba(72, 26, 48, 0.09)');
      paintMultiplyRect(ctx, 352, 112, 6, 102, 'rgba(72, 26, 48, 0.18)');
      paintMultiplyRect(ctx, 352, 326, 6, 92, 'rgba(72, 26, 48, 0.18)');
    }
  );

  // ===========================================================================
  // 13. BARNYARD BARGAINS — 谷仓百货 (660 x 500)
  //     Bustling Country General Store Main Hall + Arched Rear Stockroom!
  // ===========================================================================
  PI.registerInterior(
    'barnyard',
    {
      zhName: '谷仓百货',
      enName: 'Barnyard Bargains',
      icon: '🧺',
      color: '#d98a36',
      shadowTint: 'rgba(80, 36, 14, 0.32)',
      ambientDim: 0.46,
      subtitle: '小马谷农贸百货总店、新鲜蔬果木箱与拱门后仓杂货库'
    },
    {
      w: 660,
      h: 500,
      stairX: 330,
      voidBg: '#24160e',
      spawn: { x: 330, y: 408 },
      exitZone: { x: 330, y: 454, r: 28 },
      walkShapes: [
        // North Arched Rear Stockroom
        { kind: 'rect', x0: 116, y0: 84, x1: 544, y1: 168 },
        // Wide Timber Archway linking Main Hall <-> Rear Stockroom
        { kind: 'rect', x0: 292, y0: 158, x1: 368, y1: 218 },
        // Main General Store Hall
        { kind: 'rect', x0: 46, y0: 204, x1: 614, y1: 440 },
        // South Porch Doorway Alcove
        { kind: 'rect', x0: 300, y0: 428, x1: 360, y1: 470 }
      ],
      minimapLinks: [
        { x: 296, y: 164, w: 68, h: 46 }
      ],
      resolveZone(x, y) {
        if (y <= 174) return { id: 'barnyard_stockroom', icon: '📦', name: '谷仓百货 · 北侧拱门后仓杂货库' };
        return { id: 'barnyard_store', icon: '🧺', name: '谷仓百货 · 乡村农贸百货主厅' };
      },
      decals: [
        { key: 'door_mat_exit', x: 330, y: 454 }
      ],
      props: [
        // North Rear Stockroom
        { key: 'by_dry_goods_shelf', x: 168, y: 114, label: '后仓干货储备货架' },
        { key: 'barn_grain_sacks', x: 244, y: 118, label: '新进谷物麻袋' },
        { key: 'barn_grain_sacks', x: 416, y: 118, label: '精选燕麦批发袋' },
        { key: 'by_dry_goods_shelf', x: 492, y: 114, label: '调味罐与果酱高架' },
        { key: 'by_pickle_barrels', x: 164, y: 156, label: '后仓腌黄瓜桶' },
        { key: 'barn_hay_bale', x: 496, y: 156, label: '后仓理货休息草捆' },

        // Main Country General Store Hall
        { key: 'lamp_floor_warm', x: 70, y: 236 },
        { key: 'by_checkout_counter', x: 160, y: 254, label: '复古黄铜天平结账台' },
        { key: 'by_pickle_barrels', x: 452, y: 242, label: '酸脆莳萝腌菜木桶' },
        { key: 'by_dry_goods_shelf', x: 546, y: 234, label: '小马谷杂货精品陈列架' },
        { key: 'lamp_floor_warm', x: 592, y: 236 },
        { key: 'by_produce_bin', x: 158, y: 344, label: '甜苹果与胡萝卜蔬果箱' },
        { key: 'by_produce_bin', x: 330, y: 314, label: '时令南瓜与绿叶菜木箱' },
        { key: 'by_produce_bin', x: 502, y: 344, label: '浆果与玉米丰收货箱' },
        { key: 'barn_hay_bale', x: 92, y: 414, label: '顾客歇脚干草捆' },
        { key: 'barn_hay_bale', x: 568, y: 414, label: '顾客歇脚干草捆' }
      ],
      roomLights: [
        { x: 330, y: 318, r: 148, color: '255, 224, 158', strength: 0.72, flicker: false },
        { x: 330, y: 126, r: 108, color: '255, 212, 146', strength: 0.66, flicker: false }
      ],
      interactables: [
        {
          id: 'by_produce_bin', x: 330, y: 320, r: 52,
          label: '新鲜蔬果货箱', icon: '🍎',
          bubble: '水灵灵的甜苹果、脆胡萝卜与金黄玉米，挑了一颗最红的苹果！🍎🥕',
          fxKind: 'sparkle', fxColor: '#ff7066', pickupItem: 'apple'
        },
        {
          id: 'by_checkout_counter', x: 160, y: 262, r: 50,
          label: '复古黄铜天平结账台', icon: '⚖️',
          bubble: '叮当——！老式黄铜收银机弹开抽屉，今天全场苹果制品九折优惠！⚖️✨',
          fxKind: 'sparkle', fxColor: '#ffd859'
        },
        {
          id: 'by_pickle_barrels', x: 452, y: 248, r: 44,
          label: '莳萝腌菜木桶', icon: '🥒',
          bubble: '掀开木盖一阵酸爽清香扑面而来——这是小马谷野餐三明治的灵魂配料！🥒✨',
          fxKind: 'sparkle', fxColor: '#7be888'
        }
      ],
      residents: []
    },
    function bakeBarnyard(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      const pinePal = {
        p1: '#e0b072', p2: '#d4a162', p3: '#c79354',
        hi: '#f0c48a', sh: '#a8753b', seam: '#7d5224', grain: '#bd8a4c', peg: '#5e3b18'
      };
      const stockPal = {
        p1: '#c4965e', p2: '#b88852', p3: '#ab7b46',
        hi: '#d6aa72', sh: '#8c6030', seam: '#63401c', grain: '#9c6e3b', peg: '#4a2e12'
      };
      pb.rect(0, 0, W, H, '#24160e');

      // Outer Country General Store Frame (Rear Stockroom + Wide Main Hall)
      bevelBox(pb, 108, 30, 444, 8, '#f0be7a', '#a8642c', '#4d2710');
      bevelBox(pb, 108, 36, 8, 138, '#e3ad68', '#9c5a26', '#4a250e');
      bevelBox(pb, 544, 36, 8, 138, '#e3ad68', '#9c5a26', '#4a250e');

      // North Stockroom Wall (y: 38..84) + Clerestory Windows + Floor (y: 84..168)
      fillWoodPlanks(pb, 116, 38, 544, 84, stockPal, 8, 13);
      const stockWin = { hi: '#f0c88a', mid: '#a3642c', sh: '#593314', out: '#331b0a' };
      drawArchedWindow(pb, 286, 44, 13, 28, stockWin, 'clear', windowRects, 90);
      drawArchedWindow(pb, 374, 44, 13, 28, stockWin, 'clear', windowRects, 90);
      fillWoodPlanks(pb, 116, 84, 544, 168, stockPal, 9, 29);

      // Partition Wall & Wide Timber Archway between Stockroom & Main Store (y: 168..204, open x: 292..368!)
      bevelBox(pb, 38, 166, 256, 38, '#e6b270', '#a3622c', '#4d2810');
      bevelBox(pb, 366, 166, 256, 38, '#e6b270', '#a3622c', '#4d2810');
      // Red-and-cream checkered gingham wall frieze along main store north wall!
      for (const [gx0, gx1] of [[46, 290], [370, 614]]) {
        for (let y = 172; y < 186; y++) {
          for (let x = gx0; x < gx1; x++) {
            const chk = ((Math.floor(x / 5) + Math.floor(y / 5)) & 1) === 0;
            pb.set(x, y, chk ? '#d9453b' : '#fff5e6');
          }
        }
        drawWainscot(pb, gx0, 186, gx1, 204, {
          railHi: '#f0c486', railSh: '#593315', hi: '#bd8248', mid: '#966130', sh: '#633c1a'
        });
      }
      const byWin = { hi: '#fff2d1', mid: '#d9453b', sh: '#87241d', out: '#42100d' };
      drawArchedWindow(pb, 116, 170, 13, 26, byWin, 'gingham', windowRects, 210);
      drawArchedWindow(pb, 544, 170, 13, 26, byWin, 'gingham', windowRects, 210);
      // Archway timber header & threshold planks
      bevelBox(pb, 288, 166, 84, 8, '#f0c486', '#9c5a26', '#4a250e');
      fillWoodPlanks(pb, 292, 168, 368, 208, pinePal, 8, 41);

      // Main General Store Hall Outer Side Walls & Wide Honey-Pine Floor!
      bevelBox(pb, 38, 166, 8, 288, '#e3ad68', '#9c5a26', '#4a250e');
      bevelBox(pb, 614, 166, 8, 288, '#e3ad68', '#9c5a26', '#4a250e');
      fillWoodPlanks(pb, 46, 204, 614, 442, pinePal, 10, 67);
      fillWoodPlanks(pb, 300, 428, 360, 470, pinePal, 8, 71);

      // South Cutaway Wall + Country General Store Door Opening (x=330)
      for (const [x0, x1] of [[38, 302], [358, 622]]) {
        pb.rect(x0, 442, x1 - x0, 16, '#9c5a26');
        pb.rect(x0, 442, x1 - x0, 2, '#f0c486');
        pb.rect(x0, 456, x1 - x0, 2, '#4a250e');
      }
      drawDoorOpening(pb, 330, 442, 464, {
        frameOut: '#3b1e0a', frameHi: '#f0c486', frameMid: '#b5743c', frameSh: '#5e3818',
        threshHi: '#fae6c2', threshMid: '#cfa065', stepOut: '#d4be9c', finial: '#d9453b'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 116, 84, 428, 5, 'rgba(80, 36, 14, 0.24)', 'rgba(80, 36, 14, 0.10)');
      paintMultiplyRect(ctx, 46, 204, 246, 6, 'rgba(80, 36, 14, 0.22)', 'rgba(80, 36, 14, 0.10)');
      paintMultiplyRect(ctx, 368, 204, 246, 6, 'rgba(80, 36, 14, 0.22)', 'rgba(80, 36, 14, 0.10)');
    }
  );

  // ===========================================================================
  // 14. PONYVILLE BOWLING ALLEY — 小马谷保龄球馆 (740 x 560)
  //     Iconic Retro 3-Lane Maple Bowling Hall + Live Animated Neon Chevrons +
  //     Wider South Retro Diner & Shoe-Rental Lounge!
  // ===========================================================================
  PI.registerInterior(
    'bowling_alley',
    {
      zhName: '小马谷保龄球馆',
      enName: 'Ponyville Bowling Alley',
      icon: '🎳',
      color: '#4ea8ff',
      shadowTint: 'rgba(34, 42, 112, 0.30)',
      ambientDim: 0.44,
      subtitle: '复古三道枫木保龄球赛场、霓虹球道灯效与点唱机休息吧'
    },
    {
      w: 740,
      h: 560,
      stairX: 370,
      voidBg: '#141529',
      spawn: { x: 370, y: 470 },
      exitZone: { x: 370, y: 516, r: 28 },
      walkShapes: [
        // North/Mid 3-Lane Maple Bowling Arena
        { kind: 'rect', x0: 84, y0: 108, x1: 656, y1: 386 },
        // Wider South Retro Diner & Shoe-Rental Lounge (stepped retro architectural silhouette!)
        { kind: 'rect', x0: 54, y0: 372, x1: 686, y1: 504 },
        // South Neon Bowling Entrance Alcove
        { kind: 'rect', x0: 340, y0: 492, x1: 400, y1: 532 }
      ],
      minimapLinks: [
        { x: 112, y: 372, w: 516, h: 12 }
      ],
      resolveZone(x, y) {
        if (y >= 376) return { id: 'bowling_lounge', icon: '🎵', name: '小马谷保龄球馆 · 复古霓虹鞋吧与小吃区' };
        return { id: 'bowling_lanes', icon: '🎳', name: '小马谷保龄球馆 · 三道枫木保龄球赛场' };
      },
      decals: [
        { key: 'door_mat_exit', x: 370, y: 516 }
      ],
      props: [
        // 3 Glowing Pin Racks capping the 3 Maple Lanes!
        { key: 'bowl_pin_rack', x: 182, y: 134, label: '一号球道十瓶霓虹架' },
        { key: 'bowl_pin_rack', x: 370, y: 134, label: '二号球道十瓶霓虹架' },
        { key: 'bowl_pin_rack', x: 558, y: 134, label: '三号球道十瓶霓虹架' },
        // 2 Ball Return Racks neatly dividing the 3 lanes at the foul line!
        { key: 'bowl_ball_return', x: 276, y: 316, label: '一二道自动回球架' },
        { key: 'bowl_ball_return', x: 464, y: 316, label: '二三道自动回球架' },
        // 3 Bowler Score Seating Benches (6 seats!)
        { key: 'bowl_score_seat', x: 182, y: 364, label: '一号道记分双马长椅' },
        { key: 'bowl_score_seat', x: 370, y: 364, label: '二号道记分双马长椅' },
        { key: 'bowl_score_seat', x: 558, y: 364, label: '三号道记分双马长椅' },

        // South Retro Diner & Shoe-Rental Lounge
        { key: 'bowl_shoe_counter', x: 138, y: 444, label: '复古球鞋租借与小吃吧台' },
        { key: 'cafe_bar_stool', x: 216, y: 444, label: '霓虹餐座高脚凳' },
        { key: 'bowl_diner_table', x: 256, y: 442, label: '复古奶昔小吃圆桌' },
        { key: 'cafe_bar_stool', x: 296, y: 444, label: '霓虹餐座高脚凳' },
        { key: 'cafe_bar_stool', x: 456, y: 444, label: '霓虹餐座高脚凳' },
        { key: 'bowl_diner_table', x: 496, y: 442, label: '复古球馆小吃桌' },
        { key: 'cafe_bar_stool', x: 536, y: 444, label: '霓虹餐座高脚凳' },
        { key: 'bowl_jukebox', x: 628, y: 438, label: '复古霓虹黑胶点唱机' },
        { key: 'lamp_floor_warm', x: 74, y: 488 },
        { key: 'lamp_floor_warm', x: 666, y: 488 }
      ],
      roomLights: [
        { x: 182, y: 224, r: 108, color: '115, 224, 255', strength: 0.68, flicker: false },
        { x: 370, y: 224, r: 112, color: '255, 146, 224', strength: 0.68, flicker: false },
        { x: 558, y: 224, r: 108, color: '115, 224, 255', strength: 0.68, flicker: false },
        { x: 370, y: 448, r: 146, color: '255, 212, 186', strength: 0.72, flicker: false }
      ],
      interactables: [
        {
          id: 'bowl_strike_lane', x: 370, y: 296, r: 58,
          label: '中央二号保龄球道', icon: '🎳',
          bubble: '全中 STRIKE——！！十个球瓶应声倒地，全场欢呼！🎳✨',
          fxKind: 'confetti', fxColor: '#4ee6ff'
        },
        {
          id: 'bowl_jukebox', x: 628, y: 444, r: 48,
          label: '复古霓虹点唱机', icon: '🎵',
          bubble: '投进一枚亮晶晶的比特币，黑胶唱片旋转奏起活力满满的摇滚迪斯科舞曲！🎵✨',
          fxKind: 'sparkle', fxColor: '#ff70cc'
        },
        {
          id: 'bowl_shoe_counter', x: 138, y: 450, r: 52,
          label: '保龄球鞋租借台', icon: '👟',
          bubble: '选了一双红白拼色复古防滑球鞋，还顺手拿了一杯草莓奶昔！👟🥤',
          fxKind: 'sparkle', fxColor: '#ffd966'
        }
      ],
      residents: []
    },
    function bakeBowlingAlley(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      pb.rect(0, 0, W, H, '#141529');

      // Outer Retro Neon Bowling Alley Shell (Stepped North Lanes + Wider South Lounge!)
      bevelBox(pb, 76, 44, 588, 10, '#6be8ff', '#2b3978', '#111430');
      bevelBox(pb, 76, 52, 8, 324, '#ff78c8', '#343c7a', '#141633');
      bevelBox(pb, 656, 52, 8, 324, '#ff78c8', '#343c7a', '#141633');
      bevelBox(pb, 46, 366, 38, 10, '#6be8ff', '#2b3978', '#111430');
      bevelBox(pb, 656, 366, 38, 10, '#6be8ff', '#2b3978', '#111430');
      bevelBox(pb, 46, 374, 8, 144, '#6be8ff', '#2b3978', '#111430');
      bevelBox(pb, 686, 374, 8, 144, '#6be8ff', '#2b3978', '#111430');

      // North Retro Neon Pin-Masking Wall (y: 54..108) with glowing lane numbers 1, 2, 3!
      pb.rect(84, 54, 572, 54, '#242954');
      pb.rect(84, 58, 572, 3, '#ff5cb8'); // hot pink neon tube!
      pb.rect(84, 63, 572, 2, '#38d9ff'); // electric cyan neon tube!
      for (const [lx, col] of [[182, '#38d9ff'], [370, '#ff5cb8'], [558, '#ffe066']]) {
        bevelBox(pb, lx - 36, 70, 72, 28, '#3d4785', '#1b1f42', '#0d0f24');
        pb.rect(lx - 32, 74, 64, 2, col);
        pb.ellipse(lx, 84, 7, 7, col);
        pb.ellipse(lx, 84, 4, 4, '#ffffff');
      }

      // Bowling Arena Base Carpet Surround (y: 108..384)
      fillBakeryTile(pb, 84, 108, 656, 384, 18, '#282c59', '#31376b', '#1c1f42', '#3d4582', '#444d8f');

      // THREE Polished Golden-Maple Bowling Lanes!
      fillBowlingLaneFloor(pb, 112, 108, 140, 344, 286);
      fillBowlingLaneFloor(pb, 300, 108, 140, 344, 286);
      fillBowlingLaneFloor(pb, 488, 108, 140, 344, 286);

      // Neon Step Divider Trim between Arena & South Retro Diner Lounge (y: 374..382)
      pb.rect(84, 374, 572, 3, '#38d9ff');
      pb.rect(84, 377, 572, 3, '#ff5cb8');
      pb.rect(84, 380, 572, 2, '#1b1f42');

      // South Retro Teal-and-Bubblegum-Pink Diner & Shoe-Rental Lounge Floor!
      fillBakeryTile(pb, 54, 382, 686, 506, 16, '#8ce8de', '#ffb8dc', '#5c4b75', '#c9fff9', '#ffe0f0');
      fillBakeryTile(pb, 340, 492, 400, 532, 14, '#8ce8de', '#ffb8dc', '#5c4b75', '#c9fff9', '#ffe0f0');

      // South Cutaway Wall + Neon Bowling Entrance Door (x=370)
      for (const [x0, x1] of [[46, 342], [398, 694]]) {
        pb.rect(x0, 504, x1 - x0, 16, '#2b3978');
        pb.rect(x0, 504, x1 - x0, 2, '#38d9ff');
        pb.rect(x0, 506, x1 - x0, 2, '#ff5cb8');
        pb.rect(x0, 518, x1 - x0, 2, '#111430');
      }
      drawDoorOpening(pb, 370, 504, 528, {
        frameOut: '#111430', frameHi: '#38d9ff', frameMid: '#ff5cb8', frameSh: '#3d2266',
        threshHi: '#c9f8ff', threshMid: '#8ce8de', stepOut: '#b8c4e0', finial: '#ffe066'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 84, 108, 572, 6, 'rgba(24, 28, 78, 0.28)', 'rgba(24, 28, 78, 0.12)');
      paintMultiplyRect(ctx, 54, 382, 632, 5, 'rgba(34, 42, 112, 0.16)');
    },
    function extraDrawBowlingAlley(pctx, ox, oy, nowT) {
      // Animated neon chevron chase lights pulsing smoothly northward along all 3 bowling lanes!
      const step = Math.floor(nowT * 4) % 5;
      const laneCenters = [182, 370, 558];
      for (let li = 0; li < laneCenters.length; li++) {
        const cx = laneCenters[li];
        const col = li === 1 ? 'rgba(255, 110, 200, 0.85)' : 'rgba(80, 232, 255, 0.85)';
        for (let k = 0; k < 5; k++) {
          const cy = 264 - k * 28;
          const active = (k === step);
          pctx.fillStyle = active ? col : 'rgba(255, 255, 255, 0.22)';
          pctx.fillRect(ox + cx - 1, oy + cy - 2, 2, 2);
          pctx.fillRect(ox + cx - 4, oy + cy, 3, 2);
          pctx.fillRect(ox + cx + 1, oy + cy, 3, 2);
        }
      }
    }
  );

  // ===========================================================================
  // 15. EAST BANK CLOCK TOWER — 东岸钟楼 (540 x 580)
  //     Tall 2-Story Stone Clockwork Chamber: 1F Circular Stone Gearworks Vault
  //     + Side Oak Spiral Stairs -> 2F Illuminated Grand Clockface Belfry Gallery!
  // ===========================================================================
  PI.registerInterior(
    'clock_tower',
    {
      zhName: '东岸钟楼',
      enName: 'East Bank Clock Tower',
      icon: '🕰️',
      color: '#e0b254',
      shadowTint: 'rgba(54, 38, 22, 0.32)',
      ambientDim: 0.48,
      subtitle: '运转不息的一楼黄铜齿轮机械室与二楼全景钟面观景阁'
    },
    {
      w: 540,
      h: 580,
      stairX: 144,
      voidBg: '#1c1712',
      skyRects: [{ x: 180, y: 12, w: 180, h: 90 }],
      spawn: { x: 270, y: 484 },
      exitZone: { x: 270, y: 530, r: 28 },
      walkShapes: [
        // 1F: Circular/Octagonal Stone Gearworks Vault
        { kind: 'ellipse', cx: 270, cy: 398, rx: 196, ry: 122 },
        // 1F: South Stone Tower Entrance Alcove
        { kind: 'rect', x0: 240, y0: 506, x1: 300, y1: 546 },
        // 1F -> 2F: Side Oak Staircase Passage
        { kind: 'rect', x0: 114, y0: 200, x1: 174, y1: 318 },
        // 2F: Illuminated Grand Clockface Belfry Gallery
        { kind: 'rect', x0: 102, y0: 112, x1: 438, y1: 214 }
      ],
      minimapLinks: [
        { x: 122, y: 218, w: 44, h: 68 }
      ],
      resolveZone(x, y) {
        if (y <= 216) return { id: 'clock_tower_belfry', icon: '🔔', name: '东岸钟楼 · 二楼全景钟面观景阁' };
        if (y < 292 && x <= 184) return { id: 'clock_tower_stairs', icon: '🪜', name: '东岸钟楼 · 钟楼盘旋木梯' };
        return { id: 'clock_tower_gearworks', icon: '⚙️', name: '东岸钟楼 · 一楼黄铜齿轮机械室' };
      },
      decals: [
        { key: 'stairs_wood_up', x: 144, y: 286 },
        { key: 'door_mat_exit', x: 270, y: 530 }
      ],
      props: [
        // 2F Illuminated Grand Clockface Gallery
        { key: 'clk_grand_clock', x: 270, y: 148, label: '实时报时大钟面控制台' },
        { key: 'lib_telescope', x: 388, y: 152, label: '东岸眺望黄铜望远镜' },
        { key: 'lib_star_cushion', x: 204, y: 186, label: '钟阁观景软坐垫' },
        { key: 'lib_star_cushion', x: 336, y: 186, label: '钟阁听钟软坐垫' },
        { key: 'lamp_floor_warm', x: 418, y: 198 },

        // 1F Stone Gearworks Vault
        { key: 'clk_giant_gear', x: 206, y: 358, label: '西侧运转黄铜主齿轮' },
        { key: 'clk_pendulum_case', x: 278, y: 334, label: '恒摆黄铜钟摆柜' },
        { key: 'clk_giant_gear', x: 346, y: 358, label: '东侧联动黄铜大齿轮' },
        { key: 'lib_bookshelf_short', x: 146, y: 434, label: '钟表匠设计蓝图柜' },
        { key: 'clk_horology_bench', x: 376, y: 436, label: '精密钟表匠校时工作台' },
        { key: 'lamp_floor_warm', x: 104, y: 396 },
        { key: 'lamp_floor_warm', x: 436, y: 396 }
      ],
      roomLights: [
        { x: 270, y: 392, r: 128, color: '255, 218, 146', strength: 0.72, flicker: false },
        { x: 270, y: 162, r: 112, color: '255, 232, 168', strength: 0.72, flicker: false }
      ],
      interactables: [
        {
          id: 'clk_grand_clock', x: 270, y: 156, r: 52,
          label: '东岸大钟面控制台', icon: '🕰️',
          bubble: '整点报时！东岸钟楼的钟声悠扬传遍整个小马谷 🕰️🔔',
          fxKind: 'sparkle', fxColor: '#ffe066'
        },
        {
          id: 'clk_giant_gear', x: 206, y: 364, r: 48,
          label: '运转黄铜大齿轮', icon: '⚙️',
          bubble: '咔哒、咔哒——精巧咬合的黄铜齿轮分秒不差地守护着小马谷的每一刻！⚙️✨',
          fxKind: 'sparkle', fxColor: '#f5c756'
        },
        {
          id: 'clk_horology_bench', x: 376, y: 442, r: 48,
          label: '钟表匠精密工作台', icon: '🏮',
          bubble: '放大镜下摆着微小的黄铜发条，顺手提走一盏钟楼值夜暖光提灯！🏮🔧',
          fxKind: 'sparkle', fxColor: '#ffd466', pickupItem: 'lantern'
        }
      ],
      residents: []
    },
    function bakeClockTower(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      const stonePal = {
        s1: '#a6998a', s2: '#948778', s3: '#827668',
        hi: '#c4b8a8', sh: '#665b50', grout: '#423a32'
      };
      const gearOak = {
        p1: '#b88552', p2: '#a87646', p3: '#99683b',
        hi: '#cf9c67', sh: '#7d522b', seam: '#543519', grain: '#8c5e33', peg: '#3d2510'
      };

      // Paint dark umber cutaway void everywhere EXCEPT the arched panoramic belfry sky opening (x: 180..360, y: 12..102)!
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const inSkyArch = (x >= 184 && x <= 356 && y >= 16 && y <= 102 &&
            (y >= 62 || inEllipse(x, y, 270, 62, 86, 46)));
          if (!inSkyArch) pb.set(x, y, '#1c1712');
        }
      }

      // 2F Belfry Stone Arch Masonry Framing the Live Panoramic Sky Opening!
      fillStoneAshlarWall(pb, 94, 16, 446, 114, stonePal, (x, y) => {
        const inSkyArch = (x >= 186 && x <= 354 && y >= 22 && y <= 102 &&
          (y >= 62 || inEllipse(x, y, 270, 62, 84, 42)));
        return !inSkyArch;
      }, 211);
      // Gilded arch keystone trim around panoramic belfry sky arch + wrought-iron parapet rail!
      for (let deg = 180; deg <= 360; deg += 1) {
        const a = (deg * Math.PI) / 180;
        const ax = Math.round(270 + Math.cos(a) * 86);
        const ay = Math.round(62 + Math.sin(a) * 44);
        pb.rect(ax - 1, ay - 1, 3, 3, '#e6b83e');
      }
      drawWroughtIronScrollRail(pb, 184, 356, 94);
      // Brass side belfry lancet windows
      const clkWin = { hi: '#ffe899', mid: '#c9972e', sh: '#735012', out: '#362308' };
      drawArchedWindow(pb, 140, 44, 12, 34, clkWin, 'clear', windowRects, 116);
      drawArchedWindow(pb, 400, 44, 12, 34, clkWin, 'clear', windowRects, 116);

      // 2F Grand Clockface Gallery Floor (x: 100..440, y: 112..214)
      bevelBox(pb, 92, 16, 8, 206, '#c4b8a8', '#85786a', '#3d352d');
      bevelBox(pb, 440, 16, 8, 206, '#c4b8a8', '#85786a', '#3d352d');
      fillWoodPlanks(pb, 100, 112, 440, 214, gearOak, 8, 37);
      // Subtle brass compass ring inlaid under the Grand Clockface console!
      for (let deg = 0; deg < 360; deg += 1) {
        const a = (deg * Math.PI) / 180;
        pb.set(Math.round(270 + Math.cos(a) * 44), Math.round(166 + Math.sin(a) * 26), '#e6b83e');
      }

      // Outer Circular Stone Tower Drum Shell enveloping 1F Gearworks Vault (cx: 270, cy: 398)
      for (let y = 248; y <= 546; y++) {
        for (let x = 52; x <= 488; x++) {
          const dx = (x - 270) / 216, dy = (y - 392) / 142;
          const d = Math.hypot(dx, dy);
          if (d <= 1.0) {
            pb.set(x, y, d > 0.96 ? '#2e2720' : (d > 0.90 ? '#5c5247' : '#8c8072'));
          }
        }
      }
      // 1F Curved Ashlar Stone Wall Arc above the Gearworks Vault
      fillStoneAshlarWall(pb, 68, 250, 472, 398, stonePal, (x, y) =>
        inEllipse(x, y, 270, 382, 204, 134) && !inEllipse(x, y, 270, 398, 198, 124), 229);

      // 2F<->1F Brass-and-Oak Clocktower Balcony Balustrade (x: 100..440, y: 214..264, stairs at x=144!)
      drawBalustradeSpan(pb, 100, 440, 214, 264, 144, {
        railOut: '#2b2015', railHi: '#ffe899', railMid: '#c99732', railSh: '#735114',
        balBg: '#302922', balHi: '#e6c88a', balMid: '#a37e42', balSh: '#59421d',
        beamHi: '#c4b8a8', beamMid: '#8a7e70', beamSh: '#4a4239',
        wallStyle: 'solid', wallA: '#8c8072',
        postHi: '#ffe899', postMid: '#c99732', postSh: '#735114', finial: '#ffd859',
        stairWellBg: '#3d3126'
      });
      // Ashlar stone masonry courses on the 2F balcony supporting wall below the balustrade beam!
      fillStoneAshlarWall(pb, 168, 231, 440, 264, stonePal, null, 251);

      // 1F Circular Stone-Rim Oak Gearworks Floor + Brass Conduit Lines!
      const in1F = (x, y) =>
        inEllipse(x, y, 270, 398, 198, 124) ||
        (x >= 114 && x <= 174 && y >= 254 && y <= 324) ||
        (x >= 240 && x <= 300 && y >= 502 && y <= 546);
      fillWoodPlanks(pb, 68, 254, 472, 546, gearOak, 9, 73, in1F);
      // Decorative gleaming brass floor conduit ring encircling the giant gears
      for (let deg = 0; deg < 360; deg += 0.6) {
        const a = (deg * Math.PI) / 180;
        const bx = Math.round(270 + Math.cos(a) * 184);
        const by = Math.round(398 + Math.sin(a) * 112);
        if (in1F(bx, by)) pb.set(bx, by, '#e6b83e');
      }

      // South Stone Tower Door Opening (x=270)
      drawDoorOpening(pb, 270, 530, 552, {
        frameOut: '#2b2218', frameHi: '#c4b8a8', frameMid: '#85786a', frameSh: '#473e36',
        threshHi: '#e8d4b0', threshMid: '#b59262', stepOut: '#c4b8a8', finial: '#ffd859'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, 100, 112, 340, 5, 'rgba(54, 38, 22, 0.22)', 'rgba(54, 38, 22, 0.10)');
      paintMultiplyEllipseWallArc(ctx, 270, 398, 198, 124, 'rgba(54, 38, 22, 0.24)', 'rgba(54, 38, 22, 0.11)');
    }
  );

  // ===========================================================================
  // 16. ZECORA'S HUT — 泽可拉的草药小屋 (580 x 500)
  //     Mysterious Circular Hollow Everfree Tree-Trunk Apothecary + Glowing
  //     Emerald Alchemy Cauldron + Live Drifting Emerald Magic Motes!
  // ===========================================================================
  PI.registerInterior(
    'zecora_hut',
    {
      zhName: '泽可拉的草药小屋',
      enName: "Zecora's Everfree Hut",
      icon: '🧪',
      color: '#4de0a4',
      shadowTint: 'rgba(18, 72, 52, 0.34)',
      ambientDim: 0.54,
      subtitle: '永恒自由森林深处的中空古树草药坊、翡翠冒泡魔药釜与部族图腾面具'
    },
    {
      w: 580,
      h: 500,
      stairX: 290,
      voidBg: '#0f1a16',
      spawn: { x: 290, y: 392 },
      exitZone: { x: 290, y: 438, r: 28 },
      walkShapes: [
        // Circular Hollow Everfree Tree-Trunk Apothecary Chamber
        { kind: 'ellipse', cx: 290, cy: 274, rx: 206, ry: 152 },
        // South Twisted-Root Doorway Alcove
        { kind: 'rect', x0: 260, y0: 412, x1: 320, y1: 454 }
      ],
      minimapLinks: [],
      resolveZone() {
        return { id: 'zecora_hut_apothecary', icon: '🧪', name: '泽可拉的草药小屋 · 翡翠魔药古树厅' };
      },
      decals: [
        { key: 'zec_tribal_rug', x: 290, y: 278 },
        { key: 'door_mat_exit', x: 290, y: 438 }
      ],
      props: [
        { key: 'zec_potion_shelf', x: 196, y: 182, label: '翡翠微光魔药瓶架' },
        { key: 'zec_potion_shelf', x: 384, y: 182, label: '永恒森林珍稀草药架' },
        { key: 'zec_mask_totem', x: 124, y: 254, label: '远古部族雕木面具图腾' },
        { key: 'zec_mask_totem', x: 456, y: 254, label: '林间守护图腾柱' },
        { key: 'zec_cauldron', x: 290, y: 276, label: '冒泡翡翠魔药大铁釜' },
        { key: 'zec_herb_cushion', x: 290, y: 208, label: '编织草药冥想坐垫' },
        { key: 'zec_herb_cushion', x: 216, y: 314, label: '草药香氛软坐垫' },
        { key: 'zec_herb_cushion', x: 364, y: 314, label: '草药香氛软坐垫' },
        { key: 'zec_mortar_table', x: 416, y: 326, label: '草药研钵调配木桌' },
        { key: 'potted_fern', x: 154, y: 344 },
        { key: 'potted_fern', x: 426, y: 368 }
      ],
      roomLights: [
        { x: 290, y: 268, r: 128, color: '96, 255, 196', strength: 0.82, flicker: true },
        { x: 196, y: 182, r: 78, color: '110, 232, 255', strength: 0.60, flicker: false },
        { x: 384, y: 182, r: 78, color: '170, 255, 140', strength: 0.60, flicker: false },
        { x: 290, y: 396, r: 74, color: '255, 206, 138', strength: 0.56, flicker: false }
      ],
      interactables: [
        {
          id: 'zec_cauldron', x: 290, y: 282, r: 52,
          label: '冒泡翡翠魔药大釜', icon: '🧪',
          bubble: '“绿雾氤氲草药香，古老韵律入锅汤；凡怀善意踏此门，自有灵药保安康！”🧪✨',
          fxKind: 'sparkle', fxColor: '#52ffb8'
        },
        {
          id: 'zec_mask_totem', x: 124, y: 260, r: 44,
          label: '部族雕木面具图腾', icon: '🎭',
          bubble: '面具上彩绘着来自远方草原的古老纹样，散发着淡淡檀木与鼠尾草清香！🎭🌿',
          fxKind: 'sparkle', fxColor: '#ffd866'
        },
        {
          id: 'zec_mortar_table', x: 416, y: 332, r: 46,
          label: '草药研钵工作桌', icon: '🌿',
          bubble: '石臼里刚研好清心薄荷与月光草花瓣，泽可拉赠你一束清香草药花！🌸🌿',
          fxKind: 'sparkle', fxColor: '#8cffb8', pickupItem: 'flower'
        },
        {
          id: 'zec_potion_shelf', x: 384, y: 188, r: 48,
          label: '微光魔药架', icon: '🏮',
          bubble: '瓶瓶罐罐里流转着萤火虫般的治愈微光，顺手借了一盏森林萤光提灯！🏮✨',
          fxKind: 'sparkle', fxColor: '#75f2ff', pickupItem: 'lantern'
        }
      ],
      residents: [
        { charId: 'zecora', x: 222, y: 254, facingRight: true, homeZoneName: '泽可拉的草药小屋 · 翡翠魔药古树厅' }
      ]
    },
    function bakeZecoraHut(pb, ctx, layout, windowRects) {
      const W = layout.w, H = layout.h;
      const RCX = 290, RCY = 274, RRX = 208, RRY = 154;
      const darkBark = { hi: '#3a5452', mid: '#253b3a', sh: '#142424', grain: '#2e4745' };
      const outerRoot = { hi: '#4a3d33', mid: '#302620', sh: '#1c1512', out: '#0b120f' };
      pb.rect(0, 0, W, H, '#0f1a16');

      // Spreading Twisted Everfree Forest Roots Radiating Around the Ancient Hollow Tree!
      const roots = [
        [154, 404, 48, 466, 16], [220, 424, 152, 480, 14], [360, 424, 434, 478, 15],
        [434, 400, 534, 456, 16], [84, 272, 22, 304, 14], [496, 272, 558, 304, 14],
        [124, 142, 48, 86, 14], [456, 142, 532, 86, 14]
      ];
      for (let i = 0; i < roots.length; i++) {
        const [x0, y0, x1, y1, r0] = roots[i];
        for (let s = 0; s <= 20; s++) {
          const t = s / 20;
          const rx = Math.round(x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * (i % 2 ? 7 : -7));
          const ry = Math.round(y0 + (y1 - y0) * t);
          const rad = Math.max(4, Math.round(r0 * (1 - t * 0.55)));
          pb.ellipse(rx, ry, rad, Math.max(3, Math.round(rad * 0.65)), outerRoot.out);
          pb.ellipse(rx, ry - 1, Math.max(2, rad - 2), Math.max(2, Math.round(rad * 0.5)), outerRoot.mid);
          pb.ellipse(rx - 1, ry - 2, Math.max(1, rad - 5), Math.max(1, Math.round(rad * 0.3)), outerRoot.hi);
        }
      }

      // Mysterious Everfree Canopy Tufts & Hanging Emerald Bottle Lanterns outside the Rim!
      drawOakFoliageCluster(pb, 92, 92, 46, 28, 601);
      drawOakFoliageCluster(pb, 488, 92, 46, 28, 607);
      drawOakFoliageCluster(pb, 290, 44, 62, 26, 613);

      // Thick Gnarled Everfree Ancient Tree-Trunk Outer Shell
      for (let y = 78; y <= 462; y++) {
        for (let x = 56; x <= 524; x++) {
          const dx = (x - RCX) / (RRX + 24);
          const dy = (y - (RCY - 8)) / (RRY + 26);
          const ang = Math.atan2(dy, dx);
          const gnarl = Math.sin(ang * 13) * 0.025 + Math.cos(ang * 7) * 0.02;
          const d = Math.hypot(dx, dy) + gnarl;
          if (d <= 1.0) {
            let col = '#2a3d3a';
            if (d > 0.96) col = '#0c1412';
            else if (d > 0.90) col = '#1b2b29';
            else if (((Math.round(ang * 18) + (y >> 3)) & 3) === 0) col = '#3d5753';
            pb.set(x, y, col);
          }
        }
      }

      // Curved Dark Indigo-Teal Hollow Inner Bark Walls (North Arc)
      fillOakBarkWall(pb, 74, 86, 506, 276, darkBark, (x, y) =>
        inEllipse(x, y, RCX, RCY - 18, RRX + 6, RRY + 18) && !inEllipse(x, y, RCX, RCY, RRX, RRY));

      // Glowing Emerald Alchemy Bottle Lanterns hanging along the Curved Bark Wall!
      const bottleLanterns = [[156, 134, '#52ffb8'], [244, 108, '#75e8ff'], [336, 108, '#a6ff75'], [424, 134, '#52ffb8']];
      for (let i = 0; i < bottleLanterns.length; i++) {
        const [bx, by, col] = bottleLanterns[i];
        pb.rect(bx, by - 8, 1, 8, '#8c7354');
        pb.ellipse(bx, by + 2, 4, 5, '#19332d');
        pb.ellipse(bx, by + 2, 2.5, 3.5, col);
        pb.set(bx - 1, by + 1, '#ffffff');
      }
      // Small arched forest window & hanging Everfree herb vines tucked into north hollow trunk
      const zecWin = { hi: '#66877f', mid: '#3a5752', sh: '#1e302d', out: '#0e1a18' };
      drawArchedWindow(pb, 290, 96, 13, 24, zecWin, 'oak', windowRects, 136);
      drawWallVine(pb, 184, 122, 24, 1.8, 41);
      drawWallVine(pb, 396, 122, 24, 1.8, 47);
      drawWallVine(pb, 266, 102, 22, 1.6, 53);
      drawWallVine(pb, 314, 102, 22, 1.6, 59);

      // Deep Carved Ancient Rootwood Concentric-Ring Apothecary Floor!
      const inHut = (x, y) =>
        inEllipse(x, y, RCX, RCY, RRX, RRY) ||
        (x >= 260 && x <= 320 && y >= 410 && y <= 454);
      fillEverfreeRingFloor(pb, RCX, RCY, RRX, RRY, 76, 114, 504, 456, inHut);
      // Subtle glowing emerald alchemy runes etched around the cauldron perimeter
      for (let deg = 0; deg < 360; deg += 30) {
        const a = (deg * Math.PI) / 180;
        const rx = Math.round(RCX + Math.cos(a) * 62);
        const ry = Math.round(RCY + Math.sin(a) * 40);
        pb.rect(rx - 1, ry - 1, 2, 2, '#4de0a4');
      }

      // South Twisted-Root Tree-Trunk Door Opening (x=290)
      drawDoorOpening(pb, 290, 438, 460, {
        frameOut: '#0c1412', frameHi: '#6b533e', frameMid: '#453426', frameSh: '#241a13',
        threshHi: '#967656', threshMid: '#6b5038', stepOut: '#42594a', finial: '#52ffb8'
      });

      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyEllipseWallArc(ctx, RCX, RCY, RRX, RRY, 'rgba(12, 48, 36, 0.30)', 'rgba(12, 48, 36, 0.14)');
    },
    function extraDrawZecoraHut(pctx, ox, oy, nowT) {
      // Softly rising glowing emerald alchemy motes drifting upward & orbiting Zecora's cauldron!
      for (let i = 0; i < 12; i++) {
        const cyc = (nowT * 0.48 + i * 0.29) % 1.0;
        const ang = nowT * 1.1 + i * 1.4;
        const mx = 290 + Math.round(Math.cos(ang) * (12 + (i % 4) * 9));
        const my = 270 - Math.round(cyc * 44) + Math.round(Math.sin(ang) * 6);
        const a = (cyc < 0.25 ? cyc * 3.2 : (1.0 - cyc) * 1.1) * 0.85;
        pctx.fillStyle = (i % 3 === 0)
          ? `rgba(175, 255, 215, ${a.toFixed(2)})`
          : `rgba(72, 245, 168, ${a.toFixed(2)})`;
        pctx.fillRect(ox + mx, oy + my, 2, 2);
      }
    }
  );

  // ===========================================================================
  // 17. REGISTER ALL 16 EXTERIOR DOORWAY PORTALS (dist = 24px anti-bounce!)
  // ===========================================================================
  const CIVIC_EXTERIOR_PORTALS = [
    { id: 'portal_town_hall',      targetId: 'town_hall',      label: '小马谷市政厅正门',     prompt: '按 E 或点击进入 小马谷市政厅 🏛️',      doorX: 2484, doorY: 1718 },
    { id: 'portal_saa_barn',       targetId: 'saa_barn',       label: '甜苹果大红谷仓大门',   prompt: '按 E 或点击进入 甜苹果大红谷仓 🏚️',    doorX: 810,  doorY: 2174 },
    { id: 'portal_saa_silo',       targetId: 'saa_silo',       label: '谷物筒仓入口',         prompt: '按 E 或点击进入 谷物筒仓 🌾',          doorX: 648,  doorY: 2060 },
    { id: 'portal_cmc_clubhouse',  targetId: 'cmc_clubhouse',  label: '童子军树屋入口',       prompt: '按 E 或点击进入 童子军树屋 🛡️',        doorX: 815,  doorY: 3048 },
    { id: 'portal_fluttershy_coop',targetId: 'fluttershy_coop',label: '柔柔的鸡舍小门',       prompt: '按 E 或点击进入 柔柔的鸡舍 🐔',        doorX: 4413, doorY: 2554 },
    { id: 'portal_train_station',  targetId: 'train_station',  label: '小马谷火车站正门',     prompt: '按 E 或点击进入 小马谷火车站 🚂',      doorX: 2819, doorY: 668  },
    { id: 'portal_schoolhouse',    targetId: 'schoolhouse',    label: '小马谷学校正门',       prompt: '按 E 或点击进入 小马谷学校 🏫',        doorX: 1998, doorY: 2706 },
    { id: 'portal_hospital',       targetId: 'hospital',       label: '小马谷医院正门',       prompt: '按 E 或点击进入 小马谷医院 🏥',        doorX: 1944, doorY: 1186 },
    { id: 'portal_day_spa',        targetId: 'day_spa',        label: '小马谷水疗馆正门',     prompt: '按 E 或点击进入 小马谷水疗馆 🪷',      doorX: 2052, doorY: 1680 },
    { id: 'portal_joke_shop',      targetId: 'joke_shop',      label: '整蛊笑话店正门',       prompt: '按 E 或点击进入 整蛊笑话店 🤡',        doorX: 2074, doorY: 1938 },
    { id: 'portal_cafe_hay',       targetId: 'cafe_hay',       label: '干草咖啡馆正门',       prompt: '按 E 或点击进入 干草咖啡馆 ☕',        doorX: 2235, doorY: 2136 },
    { id: 'portal_quills_sofas',   targetId: 'quills_sofas',   label: '羽毛笔与沙发店正门',   prompt: '按 E 或点击进入 羽毛笔与沙发店 🛋️',    doorX: 2376, doorY: 1262 },
    { id: 'portal_barnyard',       targetId: 'barnyard',       label: '谷仓百货正门',         prompt: '按 E 或点击进入 谷仓百货 🧺',          doorX: 1771, doorY: 2098 },
    { id: 'portal_bowling_alley',  targetId: 'bowling_alley',  label: '小马谷保龄球馆正门',   prompt: '按 E 或点击进入 小马谷保龄球馆 🎳',    doorX: 2981, doorY: 2196 },
    { id: 'portal_clock_tower',    targetId: 'clock_tower',    label: '东岸钟楼入口',         prompt: '按 E 或点击进入 东岸钟楼 🕰️',          doorX: 3672, doorY: 2174 },
    { id: 'portal_zecora_hut',     targetId: 'zecora_hut',     label: '泽可拉的草药小屋门',   prompt: '按 E 或点击进入 泽可拉的草药小屋 🧪',  doorX: 4914, doorY: 2896 }
  ];

  for (let i = 0; i < CIVIC_EXTERIOR_PORTALS.length; i++) {
    const p = CIVIC_EXTERIOR_PORTALS[i];
    PI.registerExteriorPortal({
      id: p.id,
      targetId: p.targetId,
      label: p.label,
      prompt: p.prompt,
      x: p.doorX,
      y: p.doorY + 2,
      r: 36,
      returnX: p.doorX,
      returnY: p.doorY + 26
    });
  }

})(typeof window !== 'undefined' ? window : globalThis);
