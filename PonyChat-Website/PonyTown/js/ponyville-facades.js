const PonyvilleFacades = (function () {
  'use strict';

  const { normalizeSeason, hash2, drawArchedWindow } = PonyvilleSpriteTools;

  // =========================================================================
  // PONY TOWN-AUTHENTIC 1:1 PIXEL-ART COTTAGE ENGINE & 14 DISTINCT COTTAGES
  // + 5 UPGRADED SPECIALTY SHOPS (ZERO MIXELS, NO BAKED GRASS SLABS!)
  // =========================================================================

  const SHINGLE_PALS = {
    brown:   { hi: '#7c5a43', mid: '#644633', mid2: '#573c2b', sh: '#473021', rim: '#301e14', ridgeHi: '#8f6a50', ridgeSh: '#442c1e' },
    slate:   { hi: '#5287ad', mid: '#3c6e94', mid2: '#336085', sh: '#274d6e', rim: '#1a3550', ridgeHi: '#689ec4', ridgeSh: '#224361' },
    terra:   { hi: '#e38452', mid: '#c9693b', mid2: '#ba5c31', sh: '#9c4623', rim: '#692a14', ridgeHi: '#f29968', ridgeSh: '#8a3c1d' },
    plum:    { hi: '#a36cb0', mid: '#875196', mid2: '#784587', sh: '#603470', rim: '#3d1e4c', ridgeHi: '#ba83c7', ridgeSh: '#542c63' },
    rose:    { hi: '#e36f99', mid: '#c9527e', mid2: '#ba4571', sh: '#99335c', rim: '#611b39', ridgeHi: '#f287ae', ridgeSh: '#852a4f' },
    teal:    { hi: '#56adb8', mid: '#3d919e', mid2: '#34818e', sh: '#266775', rim: '#174452', ridgeHi: '#70c4cf', ridgeSh: '#1f5a66' },
    ochre:   { hi: '#edb95a', mid: '#d49d3b', mid2: '#c48d2f', sh: '#a37020', rim: '#694310', ridgeHi: '#fae078', ridgeSh: '#8f601a' },
    berry:   { hi: '#914e8a', mid: '#763a70', mid2: '#683063', sh: '#50224e', rim: '#331333', ridgeHi: '#a863a0', ridgeSh: '#451c43' },
    moss:    { hi: '#72ad5f', mid: '#589148', mid2: '#4d823e', sh: '#3b6730', rim: '#23441f', ridgeHi: '#8ac474', ridgeSh: '#325a29' },
    crimson: { hi: '#de5b52', mid: '#c2413a', mid2: '#b23730', sh: '#912824', rim: '#591616', ridgeHi: '#f0746b', ridgeSh: '#7d201d' },
    russet:  { hi: '#ad6746', mid: '#915033', mid2: '#82452b', sh: '#68351f', rim: '#421e11', ridgeHi: '#c27c59', ridgeSh: '#592c19' },
    royal:   { hi: '#9265cc', mid: '#774ab0', mid2: '#6a3fa1', sh: '#522f82', rim: '#331a57', ridgeHi: '#a97de0', ridgeSh: '#472673' },
    emerald: { hi: '#62c768', mid: '#48a651', mid2: '#3d9646', sh: '#2d7837', rim: '#1b4d23', ridgeHi: '#7bdb81', ridgeSh: '#25662f' },
    jesterR: { hi: '#eb5965', mid: '#d13d49', mid2: '#bf323e', sh: '#9c232e', rim: '#61131b', ridgeHi: '#f7747f', ridgeSh: '#851b25' },
    jesterY: { hi: '#f7d154', mid: '#e0b336', mid2: '#cfa029', sh: '#ab7f1c', rim: '#6e4e0d', ridgeHi: '#ffe278', ridgeSh: '#946c15' },
    jesterB: { hi: '#5ea6f0', mid: '#4189d6', mid2: '#357ac4', sh: '#2660a3', rim: '#173e6e', ridgeHi: '#7cbbf7', ridgeSh: '#1f528c' }
  };

  // Authentic Pony Town overlapping U-scalloped roof shingles + rolled ridge + winter snow blanket!
  function paintScallopedShingles(pb, yTop, yBot, getBounds, pal, opts) {
    const o = opts || {};
    const seed = o.seed || 17;
    const tileW = o.tileW || 8;
    const hw = Math.floor(tileW / 2);
    const pitchY = o.pitchY || 5;
    const tileH = pitchY + 2;
    const spanY = Math.max(1, yBot - yTop);
    const cx = o.cx !== undefined ? o.cx : Math.floor(pb.w / 2);
    const jesterPals = o.jester ? [SHINGLE_PALS.jesterR, SHINGLE_PALS.jesterY, SHINGLE_PALS.jesterB] : null;

    // 1. Solid dark backing inside roof silhouette so zero pinholes show between scales
    let minX = pb.w, maxX = 0;
    for (let y = yTop; y <= yBot; y++) {
      const b = getBounds(y);
      if (!b) continue;
      if (b.xL < minX) minX = b.xL;
      if (b.xR > maxX) maxX = b.xR;
      const p0 = jesterPals ? jesterPals[0] : pal;
      for (let x = b.xL; x <= b.xR; x++) {
        const useP = jesterPals ? jesterPals[((Math.floor((x - 16) / 16) % 3) + 3) % 3] : p0;
        pb.set(x, y, useP.sh);
      }
    }
    const maxHalf = Math.max(1, (maxX - minX) / 2);

    // 2. Overlapping top-to-bottom U-scallop shingle courses
    const startY = yTop + (o.ridge === false ? 0 : 2);
    const maxRow = Math.ceil((yBot - startY) / pitchY);
    for (let row = 0; row <= maxRow; row++) {
      const ry = startY + row * pitchY;
      const stagger = (row & 1) ? hw : 0;
      const relY = (ry - yTop) / spanY;
      const xStart = Math.floor((minX - tileW) / tileW) * tileW + stagger;
      for (let tx = xStart; tx <= maxX + tileW; tx += tileW) {
        const relX = (tx - cx) / maxHalf;
        const p = jesterPals
          ? jesterPals[((Math.floor((tx - 16) / 16) % 3) + 3) % 3]
          : pal;
        const hv = hash2(tx, row, seed);
        let body = p.mid;
        if (relY < 0.28 && relX < 0.25) body = hv > 0.30 ? p.hi : p.mid;
        else if (relY > 0.72 || relX > 0.48) body = hv > 0.35 ? p.sh : p.mid2;
        else body = hv > 0.72 ? p.hi : (hv < 0.28 ? p.mid2 : p.mid);

        for (let dy = 0; dy <= tileH; dy++) {
          const py = ry + dy;
          if (py < yTop) continue;
          const allowScallopDrop = o.scallopEave !== false && py > yBot && py <= yBot + 2;
          const b = getBounds(allowScallopDrop ? yBot : py);
          if (!b) continue;
          for (let dx = -hw; dx <= hw; dx++) {
            const px = tx + dx;
            if (px < b.xL || px > b.xR) continue;
            let isRim = false;
            if (dy >= 2) {
              const u = dx / (hw + 0.35);
              const v = (dy - 1.7) / (tileH - 1.5);
              const d2 = u * u + v * v;
              if (d2 > 1.0) continue;
              if (d2 > 0.66) isRim = true;
            }
            let col = body;
            if (isRim) col = p.rim;
            else if (dy === 0) col = p.sh;
            else if (dy === 1 && Math.abs(dx) <= hw - 2 && relY < 0.78 && relX < 0.38) col = p.hi;
            pb.set(px, py, col);
          }
        }
      }
    }

    // 3. Optional crisp side bargeboard trim along gable slopes
    if (o.bargeCol) {
      for (let y = yTop; y <= yBot; y++) {
        const b = getBounds(y);
        if (!b) continue;
        const t = o.bargeW || 3;
        for (let k = 0; k < t; k++) {
          if (b.xL + k <= b.xR) pb.set(b.xL + k, y, k === 0 ? (o.bargeHi || o.bargeCol) : o.bargeCol);
          if (b.xR - k >= b.xL) pb.set(b.xR - k, y, k === 0 ? (o.bargeSh || o.bargeCol) : o.bargeCol);
        }
      }
    }

    // 4. Rolled roof ridge beam cap along top crest
    if (o.ridge !== false) {
      const bTop = getBounds(yTop);
      if (bTop && bTop.xR - bTop.xL >= 8) {
        for (let x = bTop.xL - 1; x <= bTop.xR + 1; x++) {
          const p = jesterPals ? jesterPals[((Math.floor((x - 16) / 16) % 3) + 3) % 3] : pal;
          const seam = (x % 7 === 0);
          pb.set(x, yTop - 1, seam ? p.ridgeSh : p.ridgeHi);
          pb.set(x, yTop,     seam ? p.rim     : p.hi);
          pb.set(x, yTop + 1, seam ? p.rim     : p.mid);
          pb.set(x, yTop + 2, p.rim);
        }
      }
    }

    // 5. Seasonal Roof Dressings: Winter snow blanket + icicles | Spring blossom petals | Autumn fallen maple leaves!
    const season = normalizeSeason(o.season !== undefined ? o.season : o.winter);
    if (season === 'winter') {
      const snowFrac = o.snowFrac !== undefined ? o.snowFrac : 0.62;
      for (let y = yTop - 1; y <= yBot; y++) {
        const b = getBounds(Math.max(yTop, y));
        if (!b) continue;
        for (let x = b.xL; x <= b.xR; x++) {
          const drift = Math.sin(x * 0.16 + seed) * 2.6 + Math.cos(x * 0.33 - seed * 0.5) * 1.4;
          const snowY = yTop + spanY * snowFrac + drift;
          if (y <= snowY) {
            const dist = snowY - y;
            const roll = Math.sin(x * 0.19 + y * 0.22 + seed) * 1.5;
            let sc;
            if (dist < 1.1) sc = '#8db4d4';
            else if (dist < 2.8) sc = '#c0def2';
            else if (dist < 7.0 || (y - yTop + roll) > spanY * 0.36) sc = '#e6f4ff';
            else if ((x - cx) > maxHalf * 0.38 && dist < 13) sc = '#eff8ff';
            else sc = '#ffffff';
            if (y <= yTop + 1) sc = '#ffffff';
            pb.set(x, y, sc);
          }
        }
      }
      // Delicate hanging crystalline icicles tucked under eaves
      const bBot = getBounds(yBot);
      if (bBot && o.icicles !== false) {
        for (let ix = bBot.xL + 6; ix <= bBot.xR - 6; ix += 9) {
          const ilen = 2 + (Math.abs(ix + seed) % 3);
          for (let k = 0; k < ilen; k++) {
            pb.set(ix, yBot + 2 + k, k === 0 ? '#ffffff' : '#bce8ff');
          }
        }
      }
    } else if (season === 'spring') {
      // Subtle cherry-blossom petals drifting onto roof shingles & eaves!
      const pCols = ['#ffb8dc', '#ff94c8', '#ffe8f4', '#ffa8d4'];
      for (let py = yTop + 2; py <= yBot - 1; py += 7) {
        const b = getBounds(py);
        if (!b) continue;
        for (let px = b.xL + 4; px <= b.xR - 4; px += 13) {
          const h = hash2(px, py, seed + 17);
          if (h < 0.72) continue;
          const jx = px + Math.floor((hash2(px, py, seed + 29) - 0.5) * 6);
          const jy = py + Math.floor((hash2(px, py, seed + 41) - 0.5) * 4);
          const bb = getBounds(Math.min(yBot, Math.max(yTop, jy)));
          if (!bb || jx < bb.xL + 2 || jx > bb.xR - 3) continue;
          const pc = pCols[Math.floor(h * 11) % pCols.length];
          pb.set(jx, jy, pc);
          pb.set(jx + 1, jy, h > 0.86 ? '#fff5fa' : pc);
        }
      }
    } else if (season === 'autumn') {
      // Crisp fallen maple leaves (crimson, burnt orange, harvest gold) resting on shingles & eaves!
      const lCols = ['#d64b2e', '#e67e28', '#f0be42', '#c73a24'];
      for (let py = yTop + 2; py <= yBot - 1; py += 7) {
        const b = getBounds(py);
        if (!b) continue;
        for (let px = b.xL + 4; px <= b.xR - 4; px += 12) {
          const h = hash2(px, py, seed + 37);
          if (h < 0.64) continue;
          const jx = px + Math.floor((hash2(px, py, seed + 43) - 0.5) * 6);
          const jy = py + Math.floor((hash2(px, py, seed + 59) - 0.5) * 4);
          const bb = getBounds(Math.min(yBot, Math.max(yTop, jy)));
          if (!bb || jx < bb.xL + 2 || jx > bb.xR - 3) continue;
          const lc = lCols[Math.floor(h * 13) % lCols.length];
          pb.set(jx, jy, lc);
          pb.set(jx + 1, jy, lc);
          if (jy + 1 <= yBot) pb.set(jx + 1, jy + 1, h > 0.82 ? '#ffe066' : '#a8321b');
        }
      }
    }
  }

  // Three Canon S1–S3 Ponyville Warm Golden-Straw Thatch Palettes (4-season ready!)
  const THATCH_PALS = {
    honey: { hi: '#fae489', mid: '#f2d672', mid2: '#dcb248', sh: '#ba8a28', deep: '#8c6117', rim: '#5c3b0d' },
    wheat: { hi: '#f5dc7a', mid: '#e8c65c', mid2: '#cea03a', sh: '#a87a22', deep: '#7d5515', rim: '#52340b' },
    amber: { hi: '#ebc465', mid: '#d9ae4c', mid2: '#bd8b2e', sh: '#94661a', deep: '#6b450f', rim: '#472a08' }
  };

  // Four Warm Ponyville Wooden-Plank Siding Palettes (cedar, honey pine, oak, cream-washed)
  const WOOD_PLANK_PALS = {
    cedar: { hi: '#e0a976', mid: '#c98c57', mid2: '#b57845', sh: '#965d30', eave: '#784620', seam: '#593115', nail: '#3d200e' },
    pine:  { hi: '#f2cb8e', mid: '#e0b06b', mid2: '#cc9a54', sh: '#ab7838', eave: '#8a5d27', seam: '#664017', nail: '#452a0e' },
    oak:   { hi: '#c79667', mid: '#ad7b4d', mid2: '#96663c', sh: '#784e2a', eave: '#5e3b1e', seam: '#452912', nail: '#2e1a0b' },
    cream: { hi: '#fff9e6', mid: '#f5ead0', mid2: '#e8d8b5', sh: '#cfc09b', eave: '#bfb08c', seam: '#968464', nail: '#6e5e44' }
  };

  const THATCH_SPRING_TINTS = {
    honey: { hi: '#fff0a3', mid: '#f7df80', mid2: '#e3bc56', sh: '#c29232', deep: '#94681e', rim: '#613f11' },
    wheat: { hi: '#fce78d', mid: '#f0d06b', mid2: '#d6ab45', sh: '#b08229', deep: '#855c1a', rim: '#57380e' },
    amber: { hi: '#f2d074', mid: '#e0b858', mid2: '#c49438', sh: '#9c6e20', deep: '#734b13', rim: '#4d2f0a' }
  };

  const THATCH_AUTUMN_TINTS = {
    honey: { hi: '#f2cf70', mid: '#e3b852', mid2: '#c99632', sh: '#a3711c', deep: '#784e10', rim: '#4f3108' },
    wheat: { hi: '#ebc263', mid: '#d6a542', mid2: '#ba8428', sh: '#946317', deep: '#6b440d', rim: '#472b07' },
    amber: { hi: '#deae54', mid: '#c79036', mid2: '#a8701e', sh: '#825212', deep: '#5c360a', rim: '#3d2205' }
  };

  // Thick Pillowy Bundled Golden-Straw Ponyville Thatch Roof with Softly Upturned Curved Eaves & Layered Straw Tufts!
  function paintThatchRoof(pb, yTop, yBot, getBounds, opts) {
    const o = opts || {};
    const season = normalizeSeason(o.season !== undefined ? o.season : o.winter);
    const seed = o.seed || 31;
    const spanY = Math.max(1, yBot - yTop);
    const toneKey = typeof o.pal === 'string' ? o.pal : (o.tone || 'wheat');
    const isNamed = typeof o.pal !== 'object' || o.pal === null;
    const basePal = (typeof o.pal === 'object' && o.pal) ? o.pal : (THATCH_PALS[toneKey] || THATCH_PALS.wheat);
    const pal = season === 'spring'
      ? (isNamed && THATCH_SPRING_TINTS[toneKey] ? THATCH_SPRING_TINTS[toneKey]
        : { hi: '#fff2a3', mid: '#f5dc78', mid2: '#e0ba55', sh: '#bf8e32', deep: '#916320', rim: '#613f13' })
      : (season === 'autumn'
        ? (isNamed && THATCH_AUTUMN_TINTS[toneKey] ? THATCH_AUTUMN_TINTS[toneKey]
          : { hi: '#f2c868', mid: '#d9a845', mid2: '#bf882e', sh: '#99641d', deep: '#6e4312', rim: '#4a2a0b' })
        : basePal);
    const tiers = o.tiers || 4;
    const tierH = spanY / tiers;
    const useUpturn = o.upturn !== false;
    const upturnPx = o.upturnPx !== undefined ? o.upturnPx : 3;

    // Helper: compute softly upturned curved eave bounds (flares slightly & curls gently upward at outer gable tips!)
    const getCurvedBounds = (y) => {
      const b = getBounds(Math.min(yBot, Math.max(yTop, y)));
      if (!b) return null;
      if (!useUpturn) return b;
      const relY = Math.max(0, Math.min(1, (y - yTop) / spanY));
      const flare = relY > 0.58 ? Math.round(Math.pow((relY - 0.58) / 0.42, 1.35) * 2.4) : 0;
      return { xL: b.xL - flare, xR: b.xR + flare };
    };

    // 1. Thick Pillowy Layered Straw Body with Softly Upturned Eave Curl & Bundled Straw Tufts!
    for (let y = yTop; y <= yBot + 3; y++) {
      const b = getCurvedBounds(y);
      if (!b) continue;
      const midX = (b.xL + b.xR) / 2;
      const halfW = Math.max(1, (b.xR - b.xL) / 2);
      for (let x = b.xL; x <= b.xR; x++) {
        const relX = (x - midX) / halfW;
        const absX = Math.abs(relX);
        const relY = (y - yTop) / spanY;
        // Softly upturned outer gable eave curve (just like canon Ponyville storybook roofs!)
        let liftY = 0;
        if (useUpturn && absX > 0.68 && relY > 0.25) {
          const edgeU = (absX - 0.68) / 0.32;
          const vWeight = Math.min(1, (relY - 0.25) / 0.55);
          liftY = Math.round(edgeU * edgeU * vWeight * upturnPx);
        }
        // Organic ragged bundled-straw eave tufts hanging below main eave lip
        const tuftNoise = hash2(x, yBot, seed + 13);
        const tuftWave = Math.abs(Math.sin(x * 0.48 + seed) * 1.9 + Math.cos(x * 0.95 - seed) * 0.8);
        const maxDrop = Math.min(3, Math.round(tuftWave + (tuftNoise > 0.72 ? 1 : 0)));
        if (y > yBot + maxDrop) continue;

        const py = y - liftY;
        const wave = Math.sin(x * 0.36 + seed) * 1.4 + (hash2(x >> 1, 1, seed) - 0.5) * 1.9;
        const adjY = y - yTop + wave;
        const tierIdx = Math.floor(adjY / tierH);
        const inTier = (adjY - tierIdx * tierH) / tierH;
        const reed = Math.sin(x * 0.94 + Math.sin(y * 0.14) * 1.4 + hash2(x >> 2, tierIdx, seed) * 3.1);
        const bundleRib = ((Math.abs(x - Math.round(midX)) + tierIdx * 3 + seed) % 7 === 0);

        let col = pal.mid;
        if (y >= yBot + 2) {
          col = (tuftNoise < 0.55 || y === yBot + 3) ? pal.rim : pal.deep;
        } else if (y >= yBot) {
          // Thick shadowed bundled straw eave underside + golden straw wisps
          col = (y === yBot && reed > 0.42 && absX < 0.85) ? pal.sh : (reed < -0.15 ? pal.rim : pal.deep);
        } else if (y === yBot - 1 || y === yBot - 2) {
          // Plush rounded bottom eave cushion highlight catching sunlight right above thick shadow lip
          col = (relX > 0.52) ? pal.sh : (reed > 0.15 ? pal.mid : pal.mid2);
        } else if (inTier > 0.84) {
          // Layered bundled straw course overlap with stray golden tuft highlights!
          col = (bundleRib && reed > 0.25) ? pal.mid2 : (reed < 0.12 ? pal.deep : pal.sh);
        } else if (inTier < 0.14 && tierIdx > 0) {
          col = reed > 0.5 ? pal.deep : pal.rim; // crisp under-bundle crevice line
        } else {
          if (relY < 0.32 && relX < 0.28) col = reed > -0.18 ? pal.hi : pal.mid;
          else if (relX > 0.54 || relY > 0.78) col = reed > 0.28 ? pal.mid2 : pal.sh;
          else col = (reed > 0.34 || (bundleRib && relX < 0.3)) ? pal.hi : (reed < -0.45 ? pal.mid2 : pal.mid);
        }
        // Extra crisp rim shadow right along outer gable straw verge
        if (absX > 0.94 && y < yBot) col = relX < 0 ? pal.mid2 : pal.deep;
        pb.set(x, py, col);
      }
    }

    // 2. Thick Braided Golden-Straw Ridge Roll along Crest (with gentle gable-tip lift!)
    if (o.ridge !== false) {
      const bTop = getBounds(yTop);
      if (bTop && bTop.xR - bTop.xL >= 8) {
        const midTop = (bTop.xL + bTop.xR) / 2;
        const halfTop = Math.max(1, (bTop.xR - bTop.xL) / 2);
        for (let x = bTop.xL - 1; x <= bTop.xR + 1; x++) {
          const edgeU = Math.min(1, Math.abs(x - midTop) / halfTop);
          const ridgeLift = (useUpturn && edgeU > 0.72) ? Math.round(((edgeU - 0.72) / 0.28) * 1.5) : 0;
          const ry = yTop - ridgeLift;
          const bind = ((x + seed) % 6 === 0);
          pb.set(x, ry - 2, bind ? pal.mid2 : pal.hi);
          pb.set(x, ry - 1, bind ? pal.sh : pal.hi);
          pb.set(x, ry,     bind ? pal.deep : pal.mid);
          pb.set(x, ry + 1, bind ? pal.rim : pal.mid2);
          pb.set(x, ry + 2, pal.sh);
        }
      }
    }

    // 3. Plush Sculpted Snow Blanket & Icicles in Winter | Cherry Petals in Spring | Fallen Maple Leaves in Autumn!
    if (season === 'winter') {
      const snowFrac = o.snowFrac !== undefined ? o.snowFrac : 0.58;
      for (let y = yTop - 3; y <= yBot; y++) {
        const b = getCurvedBounds(Math.max(yTop, y));
        if (!b) continue;
        const midX = (b.xL + b.xR) / 2;
        const halfW = Math.max(1, (b.xR - b.xL) / 2);
        for (let x = b.xL; x <= b.xR; x++) {
          const absX = Math.abs((x - midX) / halfW);
          const relY = Math.max(0, (y - yTop) / spanY);
          const liftY = (useUpturn && absX > 0.68 && relY > 0.25)
            ? Math.round(((absX - 0.68) / 0.32) ** 2 * Math.min(1, (relY - 0.25) / 0.55) * upturnPx)
            : 0;
          const drift = Math.sin(x * 0.15 + seed) * 2.8 + Math.cos(x * 0.28) * 1.4;
          const snowY = yTop + spanY * snowFrac + drift;
          if (y <= snowY && pb.get(x, y - liftY) !== null) {
            const dist = snowY - y;
            let sc = '#ffffff';
            if (dist < 1.1) sc = '#8fb6d6';
            else if (dist < 2.8) sc = '#c2e0f5';
            else if (dist < 6.5 || (y - yTop) > spanY * 0.34) sc = '#e8f5ff';
            pb.set(x, y - liftY, sc);
          }
        }
      }
      // Delicate hanging crystalline icicles tucked under thatch eaves!
      const bBot = getCurvedBounds(yBot);
      if (bBot && o.icicles !== false) {
        for (let ix = bBot.xL + 7; ix <= bBot.xR - 7; ix += 10) {
          const ilen = 2 + (Math.abs(ix + seed) % 3);
          for (let k = 0; k < ilen; k++) {
            pb.set(ix, yBot + 2 + k, k === 0 ? '#ffffff' : '#bce8ff');
          }
        }
      }
    } else if (season === 'spring') {
      // Delicate pink cherry-blossom petals nestled on fresh golden spring thatch & eaves!
      const pCols = ['#ffb8dc', '#ff94c8', '#ffe8f4', '#ffa8d4'];
      for (let py = yTop + 3; py <= yBot; py += 7) {
        const b = getCurvedBounds(py);
        if (!b) continue;
        for (let px = b.xL + 4; px <= b.xR - 4; px += 12) {
          const h = hash2(px, py, seed + 23);
          if (h < 0.68) continue;
          const jx = px + Math.floor((hash2(px, py, seed + 31) - 0.5) * 6);
          const jy = py + Math.floor((hash2(px, py, seed + 47) - 0.5) * 4);
          const bb = getCurvedBounds(Math.min(yBot, Math.max(yTop, jy)));
          if (!bb || jx < bb.xL + 2 || jx > bb.xR - 3) continue;
          const pc = pCols[Math.floor(h * 11) % pCols.length];
          pb.set(jx, jy, pc);
          pb.set(jx + 1, jy, h > 0.84 ? '#fff5fa' : pc);
        }
      }
    } else if (season === 'autumn') {
      // Crisp crimson & burnt-orange autumn leaves nestled into the golden harvest straw!
      const lCols = ['#d64b2e', '#e67e28', '#c43822', '#f0be42'];
      for (let py = yTop + 3; py <= yBot; py += 7) {
        const b = getCurvedBounds(py);
        if (!b) continue;
        for (let px = b.xL + 4; px <= b.xR - 4; px += 11) {
          const h = hash2(px, py, seed + 61);
          if (h < 0.62) continue;
          const jx = px + Math.floor((hash2(px, py, seed + 67) - 0.5) * 6);
          const jy = py + Math.floor((hash2(px, py, seed + 71) - 0.5) * 4);
          const bb = getCurvedBounds(Math.min(yBot, Math.max(yTop, jy)));
          if (!bb || jx < bb.xL + 2 || jx > bb.xR - 3) continue;
          const lc = lCols[Math.floor(h * 13) % lCols.length];
          pb.set(jx, jy, lc);
          pb.set(jx + 1, jy, lc);
          if (jy + 1 <= yBot) pb.set(jx + 1, jy + 1, '#9c2d19');
        }
      }
    }
  }

  // Authentic Warm Ponyville Wooden-Plank Siding (horizontal or vertical boards, crisp 1px seam grooves, nail dots & eave shadow!)
  function paintWoodPlankWall(pb, xL, xR, yTop, yBot, pal, opts) {
    const o = opts || {};
    const p = (typeof pal === 'string' ? WOOD_PLANK_PALS[pal] : pal) || WOOD_PLANK_PALS.pine;
    const orient = o.orient || 'horizontal'; // 'horizontal' | 'vertical'
    const plankSz = o.plankSize || 6;
    const shH = o.eaveShH !== undefined ? o.eaveShH : 5;
    const seed = o.seed || 19;
    const showNails = o.nails !== false;
    const showJoints = o.joints !== false;

    if (orient === 'vertical') {
      for (let x = xL; x <= xR; x++) {
        const colIdx = Math.floor((x - xL) / plankSz);
        const inX = (x - xL) % plankSz;
        const boardH = hash2(colIdx, 7, seed);
        const jointY = showJoints ? (yTop + 14 + Math.floor(hash2(colIdx, 13, seed) * Math.max(8, (yBot - yTop) - 24))) : -999;
        for (let y = yTop; y <= yBot; y++) {
          let col = boardH > 0.70 ? p.hi : (boardH < 0.28 ? p.mid2 : p.mid);
          if (x > xR - 7) col = p.sh;
          else if (x < xL + 6 && inX > 0 && inX < plankSz - 1) col = p.hi;
          if (inX === 0 && x > xL) col = p.hi;
          else if (inX === plankSz - 1) col = p.seam;
          if (showJoints && y === jointY && (yBot - yTop) > 22) col = p.seam;
          if (y < yTop + shH) {
            col = (y < yTop + 2 || inX === plankSz - 1) ? p.seam : (p.eave || p.sh);
          } else {
            const grain = hash2(colIdx, y >> 2, seed + 5);
            if (inX > 0 && inX < plankSz - 1 && grain < 0.14) col = p.mid2;
          }
          pb.set(x, y, col);
        }
        // Tiny crisp 1px iron nail dots near top & bottom of each vertical board!
        if (showNails && inX === Math.floor(plankSz / 2)) {
          if (yTop + shH + 2 < yBot - 3) pb.set(x, yTop + shH + 2, p.nail || p.seam);
          if (yBot - 2 > yTop + shH + 3) pb.set(x, yBot - 2, p.nail || p.seam);
        }
      }
      return;
    }

    // Horizontal lap-board wooden plank siding
    for (let y = yTop; y <= yBot; y++) {
      const rowIdx = Math.floor((y - yTop) / plankSz);
      const inY = (y - yTop) % plankSz;
      const boardH = hash2(rowIdx, 3, seed);
      const jointStep = 28 + (rowIdx % 3) * 6;
      const jointOff = Math.floor(hash2(rowIdx, 11, seed) * jointStep);
      for (let x = xL; x <= xR; x++) {
        const isJoint = showJoints && x > xL + 4 && x < xR - 4 && (((x - xL + jointOff) % jointStep) === 0);
        let col = boardH > 0.68 ? p.hi : (boardH < 0.28 ? p.mid2 : p.mid);
        if (x > xR - 8) col = p.sh;
        else if (x < xL + 6) col = p.hi;
        if (inY === 0 && y > yTop) col = p.hi;
        else if (inY === plankSz - 1) col = p.seam;
        else {
          const grain = hash2(x >> 2, rowIdx, seed + 9);
          if (grain < 0.14) col = p.mid2;
          else if (grain > 0.88 && x < xR - 8) col = p.hi;
        }
        if (isJoint) col = p.seam;
        if (y < yTop + shH) {
          col = (y < yTop + 2 || inY === plankSz - 1) ? p.seam : (p.eave || p.sh);
        }
        pb.set(x, y, col);
        // Tiny crisp 1px dark iron nail dots flanking butt-joints & wall ends!
        if (showNails && inY === Math.floor(plankSz / 2) && y >= yTop + shH) {
          if (x === xL + 3 || x === xR - 3) pb.set(x, y, p.nail || p.seam);
          else if (isJoint) {
            if (x - 2 > xL + 1) pb.set(x - 2, y, p.nail || p.seam);
            if (x + 2 < xR - 1) pb.set(x + 2, y, p.nail || p.seam);
          }
        }
      }
    }
  }

  // Softly shaded Ponyville plaster/stucco wall with crisp under-eave cast shadow
  function paintPlasterWall(pb, xL, xR, yTop, yBot, pal, eaveShH, seed) {
    const shH = eaveShH !== undefined ? eaveShH : 5;
    for (let y = yTop; y <= yBot; y++) {
      for (let x = xL; x <= xR; x++) {
        const r = hash2(x >> 1, y >> 1, seed || 5);
        let col = pal.mid;
        if (y < yTop + shH) {
          col = (y < yTop + 2) ? (pal.eaveDeep || pal.eave || pal.sh) : (pal.eave || pal.sh);
        } else if (x > xR - 8) {
          col = pal.sh;
        } else if (x < xL + 7) {
          col = pal.hi || pal.mid;
        } else if (r > 0.84 && pal.hi) {
          col = pal.hi;
        } else if (r < 0.12) {
          col = pal.eave || pal.sh;
        }
        pb.set(x, y, col);
      }
    }
  }

  // Hand-fitted river-fieldstone / cobblestone wall or foundation footing (Pony Town authentic!)
  function paintFieldstone(pb, xL, xR, yTop, yBot, seed, warm) {
    const rowH = 5;
    const cols = warm
      ? ['#d4c8b4', '#c2b59f', '#b0a38e', '#9c9282', '#c9b799']
      : ['#ced4de', '#bac2cf', '#a6afbd', '#929cab', '#bfc4cc'];
    const mortar = warm ? '#6e6457' : '#636c7a';
    const hiCol  = warm ? '#e6dcc9' : '#e1e7f0';

    for (let y = yTop; y <= yBot; y++) {
      const row = Math.floor((y - yTop) / rowH);
      const inY = (y - yTop) % rowH;
      const offX = (row & 1) * 5 + Math.floor(hash2(row, 3, seed) * 3);
      for (let x = xL; x <= xR; x++) {
        const stoneIdx = Math.floor((x + offX) / 9);
        const stoneW = 7 + (Math.abs(stoneIdx * 7 + row * 3 + seed) % 4);
        const inX = ((x + offX) % stoneW + stoneW) % stoneW;
        const isMortar = inY === 0 || inX === 0 || (inY === rowH - 1 && (inX === 1 || inX === stoneW - 1));
        if (isMortar) {
          pb.set(x, y, mortar);
        } else {
          const ci = Math.floor(hash2(stoneIdx, row, seed) * cols.length) % cols.length;
          let col = cols[ci];
          if (inY === 1 && inX >= 1 && inX <= stoneW - 2) col = hiCol;
          else if (x > xR - 7) col = cols[3];
          else if (inY === rowH - 1) col = cols[3];
          pb.set(x, y, col);
        }
      }
    }
    // Crisp dark top mortar ledge separating stone footing from plaster wall above
    pb.rect(xL, yTop, xR - xL + 1, 1, mortar);
  }

  // Semicircular Pony Town Flagstone Doorstep Pad (NO flat grass slabs!)
  function paintFlagstoneStoop(pb, cx, groundY, rx, ry, seasonArg) {
    const season = normalizeSeason(seasonArg);
    const rX = rx || 17, rY = ry || 5;
    for (let y = groundY - 2; y <= groundY + rY; y++) {
      for (let x = cx - rX; x <= cx + rX; x++) {
        const nx = (x - cx) / rX;
        const ny = (y - (groundY - 1)) / (rY + 1);
        if (ny < 0) continue;
        const d2 = nx * nx + ny * ny;
        if (d2 > 1.0) continue;
        const isRim = d2 > 0.78 || y === groundY + rY;
        const seamA = Math.abs(x - cx) === 6 && y > groundY - 1;
        const seamB = y === groundY + 2 && Math.abs(x - cx) < rX - 2;
        const seamC = Math.abs(x - (cx - 11)) <= 0 && y > groundY + 1;
        const seamD = Math.abs(x - (cx + 11)) <= 0 && y > groundY + 1;
        let col = '#c8cfd9';
        if (isRim) col = '#717a87';
        else if (seamA || seamB || seamC || seamD) col = '#848e9c';
        else if (y === groundY - 1 || y === groundY) col = '#dfe5ed';
        else if (x < cx - 5) col = '#d4dbe4';
        else if (x > cx + 6) col = '#b2bac7';
        pb.set(x, y, col);
      }
    }
    if (season === 'winter') {
      pb.rect(cx - rX + 2, groundY, 5, 2, '#eef7ff');
      pb.rect(cx + rX - 7, groundY, 5, 2, '#eef7ff');
    } else if (season === 'spring') {
      pb.rect(cx - rX + 3, groundY + 1, 2, 1, '#ffb8dc');
      pb.set(cx + rX - 5, groundY + 1, '#ffe4f2');
    } else if (season === 'autumn') {
      pb.rect(cx - rX + 3, groundY + 1, 2, 1, '#d64b2e');
      pb.rect(cx + rX - 6, groundY + 1, 2, 1, '#f0be42');
    }
  }

  // Crisp 3D-beveled Oak Half-Timber Beams (vertical posts, horizontal rails, X-braces, chevrons!)
  function paintBeamV(pb, x, y0, y1, wBeam, pal) {
    const bW = wBeam || 4;
    for (let y = y0; y <= y1; y++) {
      for (let dx = 0; dx < bW; dx++) {
        let c = pal.mid;
        if (dx === 0) c = pal.hi;
        else if (dx === bW - 1) c = pal.sh;
        pb.set(x + dx, y, c);
      }
    }
  }
  function paintBeamH(pb, x0, x1, y, hBeam, pal) {
    const bH = hBeam || 3;
    for (let dy = 0; dy < bH; dy++) {
      const c = dy === 0 ? pal.hi : (dy === bH - 1 ? pal.sh : pal.mid);
      for (let x = x0; x <= x1; x++) pb.set(x, y + dy, c);
    }
  }
  function paintBeamDiag(pb, x0, y0, x1, y1, thick, pal) {
    pb.line(x0, y0, x1, y1, pal.sh, thick || 3);
    pb.line(x0, y0 - 1, x1, y1 - 1, pal.mid, Math.max(1, (thick || 3) - 1));
  }

  // Sculpted Rounded Arched Pony Town Cottage Door with plank grain, hinges, brass hardware & optional transom/arch stone!
  function paintArchedDoor(pb, cx, topY, botY, hw, opts, winter) {
    const o = opts || {};
    const trimW = o.trimW || 3;
    const archY = topY + hw;
    const frameOuter = hw + trimW;
    const tCol = o.trimCol || '#e8dcc0';
    const tHi  = o.trimHi  || '#fff8e6';
    const tSh  = o.trimSh  || '#b8a684';
    const dHi  = o.doorHi  || '#ad7347';
    const dMid = o.doorMid || '#915c36';
    const dSh  = o.doorSh  || '#6e4223';
    const dGap = o.doorGap || '#522f17';

    // Outer sculpted arch casing (or stone voussoirs!)
    for (let y = topY - trimW; y <= botY; y++) {
      for (let x = cx - frameOuter; x <= cx + frameOuter; x++) {
        const dx = x - cx, dy = y - archY;
        if (y < archY) {
          const d = Math.hypot(dx / frameOuter, dy / frameOuter);
          if (d > 1.0) continue;
        }
        const isEdge = Math.abs(dx) === frameOuter ||
          (y < archY && Math.hypot(dx / frameOuter, dy / frameOuter) > 0.90);
        let col = dx < -2 ? tHi : (dx > frameOuter - 3 ? tSh : tCol);
        if (o.stoneArch) {
          const ang = y < archY ? Math.atan2(dy, dx) : (y * 0.25);
          const blk = Math.floor((ang + 4) * 3.5) % 2 === 0;
          col = blk ? '#cfc9be' : '#b2aba0';
          if (dx < -2 && y < archY) col = '#e3ddd3';
        }
        if (isEdge) col = o.edgeCol || '#4f311c';
        pb.set(x, y, col);
      }
    }

    // Inner recessed arch shadow + planked wood door!
    for (let y = topY; y <= botY; y++) {
      for (let x = cx - hw; x <= cx + hw; x++) {
        const dx = x - cx, dy = y - archY;
        if (y < archY && Math.hypot(dx / hw, dy / hw) > 1.0) continue;
        const recess = Math.abs(dx) === hw || (y < archY && Math.hypot(dx / hw, dy / hw) > 0.85) || y === topY;
        let col;
        if (recess) {
          col = '#382012';
        } else if (o.doubleDoor && Math.abs(dx) === 0) {
          col = dGap;
        } else {
          const plank = ((dx + hw + 1) % 4 === 0);
          col = plank ? dGap : (dx < -hw * 0.35 ? dHi : (dx > hw * 0.45 ? dSh : dMid));
          if (y > botY - 2) col = dSh;
        }
        pb.set(x, y, col);
      }
    }

    // Optional glowing round or arched peephole window in upper door
    if (o.peepWindow !== false) {
      const wy = topY + Math.max(7, Math.floor((botY - topY) * 0.30));
      pb.ellipse(cx, wy, 4, 4, dGap);
      pb.ellipse(cx, wy, 3, 3, '#fff5bd');
      pb.rect(cx, wy - 3, 1, 7, dGap);
      pb.rect(cx - 3, wy, 7, 1, dGap);
    }

    // Wrought-iron strap hinges + gleaming brass handle or knocker!
    if (!o.doubleDoor) {
      pb.rect(cx - hw + 1, topY + 12, 6, 2, '#3d3942');
      pb.rect(cx - hw + 1, botY - 9,  5, 2, '#3d3942');
      if (o.knocker) {
        pb.ellipse(cx, topY + 16, 2.2, 2.2, '#f5c73d');
        pb.set(cx, topY + 16, dMid);
        pb.set(cx, topY + 14, '#fff7c2');
      }
      pb.rect(cx + hw - 5, botY - 14, 2, 3, '#f5c73d');
      pb.set(cx + hw - 5, botY - 14, '#fff7c2');
    } else {
      pb.rect(cx - 3, botY - 14, 2, 3, '#f5c73d');
      pb.rect(cx + 2, botY - 14, 2, 3, '#f5c73d');
    }

    if (normalizeSeason(winter) === 'winter' && o.topSnow) {
      pb.rect(cx - hw, topY - trimW - 1, hw * 2 + 1, 2, '#ffffff');
    }
  }

  // Cozy Pony Town Leaded Cottage Window with optional shutters, diamond/cross muntins & blooming flowerbox!
  function paintCottageWindow(pb, cx, topY, hw, h, opts, seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const o = opts || {};
    const shape = o.shape || 'arch'; // 'arch' | 'rect' | 'round'
    const frame = o.frameCol || '#6e4526';
    const frameHi = o.frameHi || '#a36e42';
    const bloomCols = spring
      ? ['#ff75b5', '#ffe84d', '#d194ff', '#ffffff', '#ff99cc']
      : (autumn
        ? ['#e66c24', '#f2be38', '#c9382b', '#ffdf78']
        : (o.bloomCols || ['#ff7eb8', '#ffe459', '#7ad8ff', '#fff5d6']));

    // Optional louvered wooden shutters flanking window
    if (o.shutterCol) {
      const shW = o.shutterW || 5;
      const shHi = o.shutterHi || o.shutterCol;
      const shDk = o.shutterDk || '#364a47';
      const sy0 = shape === 'arch' ? topY + 2 : topY;
      const syH = shape === 'arch' ? h - 2 : h;
      for (const sx of [cx - hw - shW - 2, cx + hw + 3]) {
        pb.rect(sx, sy0, shW, syH, shDk);
        pb.rect(sx + 1, sy0 + 1, shW - 2, syH - 2, o.shutterCol);
        pb.rect(sx + 1, sy0 + 1, 1, syH - 2, shHi);
        for (let ly = sy0 + 3; ly < sy0 + syH - 2; ly += 3) {
          pb.rect(sx + 1, ly, shW - 2, 1, shDk);
        }
      }
    }

    if (shape === 'round') {
      const r = hw;
      const cy = topY + r;
      pb.ellipse(cx, cy, r + 2, r + 2, frame);
      pb.ellipse(cx, cy, r + 1, r + 1, frameHi);
      pb.ellipse(cx, cy, r - 1, r - 1, '#ffd461');
      pb.ellipse(cx - 1, cy - 1, r - 2.5, r - 3, '#fff6c2');
      pb.set(cx - 2, cy - 2, '#ffffff');
      pb.rect(cx, cy - r + 1, 1, r * 2 - 1, frame);
      pb.rect(cx - r + 1, cy, r * 2 - 1, 1, frame);
    } else if (shape === 'rect') {
      pb.rect(cx - hw - 1, topY - 1, hw * 2 + 3, h + 2, frame);
      pb.rect(cx - hw, topY, hw * 2 + 1, h, frameHi);
      for (let y = topY + 1; y < topY + h - 1; y++) {
        for (let x = cx - hw + 1; x <= cx + hw - 1; x++) {
          const relY = (y - topY) / Math.max(1, h);
          let gc = relY < 0.44 ? '#fff6c4' : (relY < 0.78 ? '#ffd361' : '#eda43b');
          if ((x - cx) + (y - topY) === -2 && relY < 0.5) gc = '#ffffff';
          pb.set(x, y, gc);
        }
      }
      pb.rect(cx, topY + 1, 1, h - 2, frame);
      pb.rect(cx - hw + 1, topY + Math.floor(h * 0.52), hw * 2 - 1, 1, frame);
      if (o.leaded) {
        pb.rect(cx - Math.floor(hw / 2), topY + 1, 1, h - 2, '#9c6e3b');
        pb.rect(cx + Math.floor(hw / 2), topY + 1, 1, h - 2, '#9c6e3b');
      }
    } else {
      // Arched window with subtle outer highlight bevel
      const archY = topY + hw;
      for (let y = topY - 1; y <= topY + h; y++) {
        for (let x = cx - hw - 1; x <= cx + hw + 1; x++) {
          if (y < archY && Math.hypot((x - cx) / (hw + 1), (y - archY) / (hw + 1)) > 1.0) continue;
          pb.set(x, y, x < cx ? frameHi : frame);
        }
      }
      drawArchedWindow(pb, cx, topY, hw, h, frame, '#fff7c4', '#ffd361', {
        glassLo: '#eda43b', glint: true
      });
    }

    // Carved Sill & optional Blooming Wooden Flowerbox!
    const sillY = shape === 'round' ? topY + hw * 2 + 1 : topY + h;
    if (o.flowerbox) {
      const boxW = hw * 2 + 7;
      const bx0 = cx - hw - 3;
      pb.rect(bx0, sillY + 1, boxW, 5, '#7a4b29');
      pb.rect(bx0 - 1, sillY, boxW + 2, 2, '#b37a4c');
      pb.rect(bx0, sillY + 5, boxW, 1, '#4f2f18');
      // Lush leafy foliage & bright seasonal blossom clusters!
      for (let fx = bx0 + 2; fx <= bx0 + boxW - 3; fx += 3) {
        const lift = (Math.abs(fx - cx) % 4 === 0) ? 1 : 0;
        const leafBase = winter ? '#4a7a63' : (autumn ? '#946828' : (spring ? '#4bb846' : '#3d8f3b'));
        const leafHi   = winter ? '#7eb09a' : (autumn ? '#c79236' : (spring ? '#8ae85c' : '#6ec74c'));
        pb.ellipse(fx, sillY - 1 - lift, 2.5, 2, leafBase);
        pb.set(fx, sillY - 2 - lift, leafHi);
        if (!winter) {
          const fc = bloomCols[Math.abs(fx * 3 + topY) % bloomCols.length];
          pb.rect(fx - 1, sillY - 3 - lift, 2, spring ? 3 : 2, fc);
          if (spring && (Math.abs(fx - cx) % 6 === 0)) pb.set(fx, sillY - 3 - lift, '#ffffff');
        } else {
          pb.rect(fx - 1, sillY - 3 - lift, 2, 2, ((fx % 6 === 0) ? '#e63946' : '#ffffff'));
        }
      }
    } else if (o.sill !== false) {
      pb.rect(cx - hw - 2, sillY, hw * 2 + 5, 3, frame);
      pb.rect(cx - hw - 2, sillY, hw * 2 + 5, 1, frameHi);
      if (winter) pb.rect(cx - hw - 1, sillY - 1, hw * 2 + 3, 2, '#f5fbff');
      else if (spring) pb.rect(cx - hw + 1, sillY - 1, 2, 1, '#ffb8dc');
      else if (autumn) pb.rect(cx - hw + 1, sillY - 1, 2, 1, '#e67e28');
    }
  }

  // Rustic Stone / Brick / Crooked Cottage Chimney -> returns exact smokePoint!
  function paintChimney(pb, x0, yTop, yBot, wChim, style, seasonArg) {
    const winter = normalizeSeason(seasonArg) === 'winter';
    const midX = x0 + Math.floor(wChim / 2);
    if (style === 'cobble' || style === 'crooked') {
      const lean = style === 'crooked' ? 3 : 0;
      for (let y = yTop; y <= yBot; y++) {
        const f = (y - yTop) / Math.max(1, yBot - yTop);
        const shift = Math.round((1 - f) * lean);
        const row = Math.floor((y - yTop) / 4);
        const inY = (y - yTop) % 4;
        for (let dx = 0; dx < wChim; dx++) {
          const px = x0 + dx + shift;
          const seam = inY === 0 || ((dx + (row & 1) * 4) % 7 === 0);
          let col = seam ? '#6b645c' : (dx < 4 ? '#dcd5c9' : (dx > wChim - 4 ? '#8f877d' : '#bbb3a6'));
          pb.set(px, y, col);
        }
      }
      // Molded stone crown lip (like Pony Town bakery chimney!)
      const capX = x0 + lean - 2;
      pb.rect(capX, yTop - 3, wChim + 4, 4, '#8f877d');
      pb.rect(capX + 1, yTop - 3, wChim + 2, 2, '#e3ddd1');
      pb.rect(capX + 2, yTop - 4, wChim, 1, '#524b44'); // flue opening
      if (winter) pb.rect(capX + 1, yTop - 5, wChim + 2, 3, '#ffffff');
      return { x: midX + lean, y: yTop - 4, color: '#f4f8fc' };
    } else {
      // Warm textured terracotta-brick chimney
      for (let y = yTop; y <= yBot; y++) {
        const row = Math.floor((y - yTop) / 4);
        const inY = (y - yTop) % 4;
        for (let dx = 0; dx < wChim; dx++) {
          const seam = inY === 0 || ((dx + (row & 1) * 3) % 6 === 0);
          let col = seam ? '#70342b' : (dx < 3 ? '#cf695b' : (dx > wChim - 4 ? '#8c3d32' : '#b35043'));
          pb.set(x0 + dx, y, col);
        }
      }
      pb.rect(x0 - 2, yTop - 3, wChim + 4, 4, '#8a392f');
      pb.rect(x0 - 1, yTop - 3, wChim + 2, 2, '#d9786a');
      pb.rect(x0 + 1, yTop - 4, wChim - 2, 1, '#4a211b');
      if (winter) pb.rect(x0 - 1, yTop - 5, wChim + 2, 3, '#ffffff');
      return { x: midX, y: yTop - 4, color: '#f4f8fc' };
    }
  }

  // Cute Canon Ponyville Thatched Roof Dormer (peaked gable or curved eyebrow hood emerging from golden thatch!)
  function paintThatchDormer(pb, cx, yTop, yBot, halfW, wallCol, beam, opts, winter) {
    const o = opts || {};
    const seasonArg = o.season !== undefined ? o.season : (o.winter !== undefined ? o.winter : winter);
    const beamPal = beam || { hi: '#9e6a40', mid: '#784c2b', sh: '#543219' };
    const tone = o.tone || o.pal || 'wheat';
    const seed = o.seed || (73 + cx);
    const totalH = Math.max(12, yBot - yTop);
    const style = o.style || 'gable'; // 'gable' | 'eyebrow'
    const pal = (typeof o.pal === 'object' && o.pal) ? o.pal : (THATCH_PALS[tone] || THATCH_PALS.wheat);

    // 1. Subtle recessed shadow rim right behind dormer hood so it pops cleanly off the main golden roof
    for (let y = yTop + 1; y <= yBot; y++) {
      const f = (y - yTop) / totalH;
      const shW = style === 'eyebrow'
        ? Math.round(Math.sin(Math.min(1, f) * Math.PI * 0.54) * (halfW + 6))
        : Math.round(3 + Math.min(1, f * 1.45) * (halfW + 4));
      pb.set(cx - shW - 1, y, pal.rim);
      pb.set(cx + shW + 1, y, pal.rim);
    }

    if (style === 'eyebrow') {
      // Curved arched golden-thatch eyebrow hood
      paintThatchRoof(pb, yTop, yBot - 2, (y) => {
        const f = (y - yTop) / totalH;
        const hw = Math.round(Math.sin(Math.min(1, f) * Math.PI * 0.54) * (halfW + 5));
        return hw > 1 ? { xL: cx - hw, xR: cx + hw } : null;
      }, { tone, pal: o.pal, seed, tiers: 2, ridge: false, icicles: false, upturn: true, upturnPx: 2, season: seasonArg, snowFrac: 0.56 });

      const faceTop = yTop + Math.floor(totalH * 0.34);
      const faceH = Math.max(8, yBot - faceTop);
      for (let y = faceTop; y <= yBot; y++) {
        const ny = (y - yBot) / faceH;
        const hw = Math.round(Math.sqrt(Math.max(0, 1 - ny * ny * 0.90)) * (halfW - 1));
        for (let x = cx - hw; x <= cx + hw; x++) {
          const dist = Math.hypot((x - cx) / Math.max(1, halfW - 1), (y - yBot) / faceH);
          let col = wallCol || '#fbf1cf';
          if (dist > 0.88) col = beamPal.sh;
          else if (dist > 0.74) col = o.trimCol || beamPal.mid;
          else if (y < faceTop + 3) col = o.eaveCol || '#e3d4ad';
          pb.set(x, y, col);
        }
      }
      if (o.window !== false) {
        const winHW = o.winHW || Math.max(5, Math.floor(halfW * 0.44));
        const winH = o.winH || Math.max(9, Math.floor(faceH * 0.66));
        paintCottageWindow(pb, cx, yBot - winH - 1, winHW, winH, {
          shape: o.windowShape || 'arch', frameCol: beamPal.sh, frameHi: beamPal.hi,
          flowerbox: o.flowerbox !== false, bloomCols: o.bloomCols
        }, seasonArg);
      }
      return;
    }

    // Peaked Storybook Ponyville Gable Thatch Dormer (matching foreground cottage in canon reference!)
    const hoodBot = yTop + Math.floor(totalH * 0.54);
    const faceTop = yTop + Math.floor(totalH * 0.32);

    // Inner timbered dormer cheek & front wall first, then thick overhanging golden thatch hood over it!
    const faceW = Math.max(6, halfW - 2);
    if (o.woodPal) {
      paintWoodPlankWall(pb, cx - faceW, cx + faceW, faceTop + 3, yBot, o.woodPal, { orient: 'horizontal', plankSize: 5, eaveShH: 4, seed: seed + 3, nails: false });
    } else {
      for (let y = faceTop; y <= yBot; y++) {
        const f = Math.min(1, (y - faceTop) / Math.max(1, hoodBot - faceTop));
        const hw = y < hoodBot ? Math.max(2, Math.round(2 + f * (faceW - 2))) : faceW;
        for (let x = cx - hw; x <= cx + hw; x++) {
          let col = wallCol || '#fbf1cf';
          if (y < faceTop + 5 || y === hoodBot) col = o.eaveCol || '#e3d4ad';
          else if (x > cx + faceW - 3) col = o.wallSh || '#dfd1a4';
          pb.set(x, y, col);
        }
      }
    }
    // Crisp half-timber corner posts, sill beam & diagonal gable trim
    paintBeamV(pb, cx - faceW, hoodBot - 2, yBot, 3, beamPal);
    paintBeamV(pb, cx + faceW - 2, hoodBot - 2, yBot, 3, beamPal);
    paintBeamH(pb, cx - faceW - 1, cx + faceW + 1, yBot - 1, 2, beamPal);
    paintBeamDiag(pb, cx, faceTop, cx - faceW, hoodBot, 2, beamPal);
    paintBeamDiag(pb, cx, faceTop, cx + faceW, hoodBot, 2, beamPal);

    // Thick pillowy golden-straw gable hood arching over the dormer!
    paintThatchRoof(pb, yTop, hoodBot + 1, (y) => {
      const f = (y - yTop) / Math.max(1, hoodBot + 1 - yTop);
      const hw = Math.round(3 + Math.pow(f, 0.88) * (halfW + 3));
      return { xL: cx - hw, xR: cx + hw };
    }, { tone, pal: o.pal, seed, tiers: 2, ridge: false, icicles: false, upturn: true, upturnPx: 2, season: seasonArg, snowFrac: 0.56 });

    // Cut cleanly back into central triangular gable face below thatch verge thickness (~5px straw shell)
    for (let y = faceTop + 2; y <= hoodBot + 1; y++) {
      const f = (y - (faceTop + 2)) / Math.max(1, (hoodBot + 1) - (faceTop + 2));
      const hw = Math.round(1 + f * (faceW - 3));
      if (hw < 2) continue;
      for (let x = cx - hw; x <= cx + hw; x++) {
        const edge = Math.abs(x - cx) >= hw - 1;
        pb.set(x, y, edge ? beamPal.mid : (y < faceTop + 6 ? (o.eaveCol || '#e3d4ad') : (wallCol || '#fbf1cf')));
      }
    }

    // Glowing Dormer Window + optional Flowerbox!
    if (o.window !== false) {
      const winShape = o.windowShape || 'arch';
      const winHW = o.winHW || Math.max(4, Math.min(7, Math.floor(faceW * 0.48)));
      const winH = o.winH || Math.max(9, Math.min(16, Math.floor((yBot - faceTop) * 0.62)));
      const winTop = winShape === 'round'
        ? Math.max(faceTop + 4, yBot - winHW * 2 - 4)
        : Math.max(faceTop + 4, yBot - winH - 3);
      paintCottageWindow(pb, cx, winTop, winHW, winH, {
        shape: winShape, frameCol: beamPal.sh, frameHi: beamPal.hi,
        flowerbox: o.flowerbox !== false && winShape !== 'round',
        sill: o.flowerbox === false || winShape === 'round',
        bloomCols: o.bloomCols
      }, seasonArg);
    }
  }

  // Signature Pony Town Curved Eyebrow Roof Dormer (homage to media_1796236869234_ea29cec6.jpg!)
  function paintEyebrowDormer(pb, dcx, dTopY, dBotY, rx, roofPal, wallCol, trimCol, seed, winter, opts) {
    const o = opts || {};
    const domeH = dBotY - dTopY;
    // Curved scalloped shingle hood arching smoothly over the dormer
    paintScallopedShingles(pb, dTopY, dBotY - 2, (y) => {
      const f = (y - dTopY) / Math.max(1, domeH);
      const half = Math.round(Math.sin(Math.min(1, f) * Math.PI * 0.52) * (rx + 5));
      return half > 1 ? { xL: dcx - half, xR: dcx + half } : null;
    }, roofPal, { seed, tileW: 7, pitchY: 4, cx: dcx, ridge: false, scallopEave: false, icicles: false, winter, snowFrac: 0.56 });

    // Front arched dormer wall face with thick curved cream fascia trim!
    const faceTop = dTopY + Math.floor(domeH * 0.34);
    const faceH = dBotY - faceTop;
    for (let y = faceTop; y <= dBotY; y++) {
      const ny = (y - dBotY) / Math.max(1, faceH);
      const half = Math.round(Math.sqrt(Math.max(0, 1 - ny * ny * 0.92)) * rx);
      for (let x = dcx - half; x <= dcx + half; x++) {
        const dist = Math.hypot((x - dcx) / Math.max(1, rx), (y - dBotY) / Math.max(1, faceH));
        const isTrim = dist > 0.78 || y === dBotY;
        const isEdge = dist > 0.92;
        pb.set(x, y, isEdge ? '#543521' : (isTrim ? trimCol : wallCol));
      }
    }
    // Glowing semicircular/arched attic dormer window + flowerbox!
    if (o.window !== false) {
      const winHW = Math.max(5, Math.floor(rx * 0.56));
      const winH = Math.max(8, Math.floor(faceH * 0.62));
      paintCottageWindow(pb, dcx, dBotY - winH - 1, winHW, winH, {
        shape: 'arch', frameCol: o.frameCol || '#6e4526', frameHi: '#a36e42',
        flowerbox: o.flowerbox !== false, bloomCols: o.bloomCols
      }, winter);
    }
  }

  // Soft Angled Striped Scalloped Canvas Awning (matching Pony Town bakery awning!)
  function paintAwning(pb, x0, x1, yTop, h, colA, colB, seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const sw = 5;
    // Soft cast shadow onto wall below awning
    for (let x = x0 + 1; x <= x1 - 1; x++) {
      for (let dy = h; dy <= h + 4; dy++) {
        const cur = pb.get(x, yTop + dy);
        if (cur) pb.set(x, yTop + dy, '#bfa894');
      }
    }
    for (let x = x0; x <= x1; x++) {
      const st = Math.floor((x - x0) / sw) % 2 === 0;
      const inS = (x - x0) % sw;
      const drop = (inS >= 1 && inS <= sw - 2) ? 2 : 0;
      const totalH = h + drop;
      for (let dy = 0; dy < totalH; dy++) {
        let col = st ? colA : colB;
        if (dy === 0) col = '#ffffff';
        else if (dy >= totalH - 2) col = st ? '#7a4c4c' : '#c9bcc4';
        pb.set(x, yTop + dy, col);
      }
      if (winter) {
        pb.rect(x, yTop - 1, 1, 2 + (x % 4 === 0 ? 1 : 0), '#f5fbff');
      }
    }
    if (season === 'spring') {
      for (let x = x0 + 5; x < x1 - 4; x += 14) pb.rect(x, yTop + 1, 2, 1, '#ffb8dc');
    } else if (season === 'autumn') {
      for (let x = x0 + 4; x < x1 - 4; x += 12) pb.rect(x, yTop + 1, 2, 2, (x % 24 < 12) ? '#d64b2e' : '#f0be42');
    }
  }

  // Lush Trailing Pony Town Vines & Blooming Climbers!
  function paintVines(pb, strokes, seed, seasonArg, bloomCols) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const bCols = spring
      ? ['#ff75b5', '#ffb8dc', '#ffe84d', '#ffffff', '#d499ff']
      : (autumn
        ? ['#d64b2e', '#f0be42', '#e67e28', '#ffdf78']
        : (bloomCols || ['#ff7eb8', '#ffe459', '#fff2c9']));
    const stemC = winter ? '#2d5748' : (autumn ? '#6e2a18' : (spring ? '#2e6e2e' : '#245929'));
    const leafC = winter ? '#3e735c' : (autumn ? '#bf4624' : (spring ? '#49ad42' : '#358534'));
    const litC  = winter ? '#a6d4c4' : (autumn ? '#f09c32' : (spring ? '#96f062' : '#7ad654'));
    for (let s = 0; s < strokes.length; s++) {
      const [x0, y0, cx, cy, x1, y1] = strokes[s];
      const steps = Math.max(8, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 0.7));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const vx = Math.round(mt * mt * x0 + 2 * mt * t * cx + t * t * x1);
        const vy = Math.round(mt * mt * y0 + 2 * mt * t * cy + t * t * y1);
        pb.set(vx, vy, stemC);
        const h = hash2(vx, vy, seed + s * 11);
        if (i % 2 === 0) {
          const lx = vx + (h > 0.5 ? 2 : -2);
          const ly = vy + ((i % 4 === 0) ? 1 : -1);
          pb.ellipse(lx, ly, 2.4, 2.0, leafC);
          pb.set(lx - 1, ly - 1, litC);
          if (h > (spring ? 0.52 : (autumn ? 0.56 : 0.68))) {
            const bc = winter ? (h > 0.84 ? '#e63946' : '#ffffff') : bCols[(i + s) % bCols.length];
            pb.rect(lx, ly - 1, 2, 2, bc);
          }
        }
      }
    }
  }

  // Cozy Hanging Wrought-Iron Wall Lantern -> returns glowPoint!
  function paintHangingLantern(pb, bx, by, dir) {
    const d = dir || 1;
    pb.rect(d > 0 ? bx : bx - 7, by, 8, 2, '#3a3742');
    const lx = bx + d * 6;
    pb.rect(lx, by + 2, 1, 2, '#3a3742');
    pb.rect(lx - 2, by + 4, 5, 2, '#4a4654');
    pb.rect(lx - 2, by + 6, 5, 6, '#ffcf54');
    pb.rect(lx - 1, by + 7, 3, 4, '#fff7bd');
    pb.set(lx, by + 8, '#ffffff');
    pb.rect(lx - 2, by + 12, 5, 1, '#3a3742');
    return { x: lx, y: by + 9, r: 22 };
  }

  // Manicured Potted Topiary Tree (flanks ornate cottage doors!)
  function paintTopiary(pb, tx, groundY, seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    // Terracotta pot
    pb.rect(tx - 4, groundY - 8, 9, 8, '#c76944');
    pb.rect(tx - 5, groundY - 9, 11, 2, '#e0845c');
    pb.rect(tx + 2, groundY - 8, 3, 8, '#96492c');
    // Slender trunk + double clipped spheres
    pb.rect(tx, groundY - 19, 1, 10, '#6e4526');
    const darkC = winter ? '#3c6e59' : (autumn ? '#a6421d' : (spring ? '#49ad42' : '#358534'));
    const midC  = winter ? '#e6f5ff' : (autumn ? '#e68428' : (spring ? '#82e058' : '#6cc74c'));
    const hiC   = winter ? '#ffffff' : (autumn ? '#f5c242' : (spring ? '#adf576' : '#85db5c'));
    pb.ellipse(tx, groundY - 15, 5, 4.5, darkC);
    pb.ellipse(tx - 1, groundY - 16, 3.5, 3, midC);
    pb.ellipse(tx, groundY - 22, 4, 3.5, darkC);
    pb.ellipse(tx - 1, groundY - 23, 2.5, 2, hiC);
    if (spring) {
      pb.set(tx + 2, groundY - 15, '#ff8cc6');
      pb.set(tx - 2, groundY - 22, '#ffe859');
      pb.set(tx + 1, groundY - 21, '#fff0f7');
    } else if (autumn) {
      pb.set(tx + 2, groundY - 15, '#d64b2e');
      pb.set(tx - 2, groundY - 22, '#ffe066');
    } else if (!winter) {
      pb.set(tx + 2, groundY - 15, '#ff8cc6');
      pb.set(tx - 2, groundY - 22, '#ffe459');
    }
  }

  return {
    SHINGLE_PALS,
    THATCH_PALS,
    WOOD_PLANK_PALS,
    paintScallopedShingles,
    paintThatchRoof,
    paintWoodPlankWall,
    paintThatchDormer,
    paintPlasterWall,
    paintFieldstone,
    paintFlagstoneStoop,
    paintBeamV,
    paintBeamH,
    paintBeamDiag,
    paintArchedDoor,
    paintCottageWindow,
    paintChimney,
    paintEyebrowDormer,
    paintAwning,
    paintVines,
    paintHangingLantern,
    paintTopiary
  };
})();
