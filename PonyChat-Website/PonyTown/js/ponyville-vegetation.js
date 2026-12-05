const PonyvilleVegetation = (function () {
  'use strict';

  const { WORLD_W, WORLD_H, T_MEADOW, T_WHITETAIL, T_EVERFREE, pctX, pctY, hash2, smoothNoise,
    getBiomeCode, isGrassCode } = PonyvilleTerrain;

  function placeGroves({ getTerrainCode, isSpotClear, placeProp, placeStump, placeTreeSafe }) {
    // ---------------------------------------------------------------------
    // 7. LUSH THREE-TIER ORGANIC TREE GROVES & FALLEN LEAF PILES!
    //    Mature mother trees (_lg) nestled beside medium trees & tight companion
    //    saplings (_sm) + berry bushes + wildflowers + leaf_pile decals!
    // ---------------------------------------------------------------------
    const pickCompanionSapling = (primaryKind, r) => {
      if (primaryKind === 'whitetail_mix') {
        return r < 0.56 ? 'tree_whitetail_sm' : (r < 0.80 ? 'tree_pine_sm' : 'tree_green_sm');
      }
      if (primaryKind === 'everfree_mix') {
        return r < 0.72 ? 'tree_everfree_sm' : 'tree_pine_sm';
      }
      return r < 0.30 ? 'tree_green_sm' : (r < 0.58 ? 'tree_blossom_sm' : (r < 0.80 ? 'tree_blossom_white_sm' : 'tree_pine_sm'));
    };

    const placeGroveCluster = (cxPct, cyPct, radiusPx, count, primaryKind, seed) => {
      const cx = pctX(cxPct), cy = pctY(cyPct);
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + hash2(k, seed, 901) * 1.1;
        const dist = (k === 0 ? 0.14 : (0.36 + hash2(k, seed, 907) * 0.70)) * radiusPx;
        const tx = Math.round(cx + Math.cos(ang) * dist);
        const ty = Math.round(cy + Math.sin(ang) * dist * 0.74);
        const r = hash2(k, seed, 919);
        let key = primaryKind;
        if (k === 0) {
          // Mature mother tree anchoring the center of the clustered grove!
          if (primaryKind === 'mixed') {
            key = r < 0.45 ? 'tree_green_lg' : (r < 0.82 ? 'tree_blossom_lg' : 'tree_pine');
          } else if (primaryKind === 'whitetail_mix') {
            key = r < 0.74 ? 'tree_whitetail_lg' : 'tree_pine';
          } else if (primaryKind === 'everfree_mix') {
            key = r < 0.78 ? 'tree_everfree' : 'tree_pine';
          }
          if (placeTreeSafe(key, tx, ty, 24)) {
            // Nestle 1–2 tight companion saplings right beside the mature mother tree!
            const compCount = count >= 5 ? 2 : 1;
            for (let ci = 0; ci < compCount; ci++) {
              const cAng = ang + (ci === 0 ? 1.85 : -1.95) + (hash2(ci, seed, 923) - 0.5) * 0.5;
              const cDist = 36 + Math.round(hash2(ci, seed, 929) * 12);
              const sx = Math.round(tx + Math.cos(cAng) * cDist);
              const sy = Math.round(ty + Math.sin(cAng) * cDist * 0.72);
              placeTreeSafe(pickCompanionSapling(primaryKind, hash2(ci, seed, 931)), sx, sy, 15);
            }
          }
          continue;
        }
        if (primaryKind === 'mixed') {
          if (r < 0.14) key = 'tree_pine';
          else if (r < 0.26) key = 'tree_pine_sm';
          else if (r < 0.36) key = 'tree_green_lg';
          else if (r < 0.50) key = 'tree_green';
          else if (r < 0.62) key = 'tree_green_sm';
          else if (r < 0.74) key = 'tree_blossom';
          else if (r < 0.84) key = 'tree_blossom_sm';
          else if (r < 0.93) key = 'tree_blossom_white';
          else key = 'tree_blossom_white_sm';
        } else if (primaryKind === 'whitetail_mix') {
          if (r < 0.18) key = 'tree_whitetail_lg';
          else if (r < 0.44) key = 'tree_whitetail';
          else if (r < 0.62) key = 'tree_whitetail_sm';
          else if (r < 0.76) key = 'tree_pine';
          else if (r < 0.86) key = 'tree_pine_sm';
          else if (r < 0.94) key = 'tree_blossom_sm';
          else key = 'tree_green';
        } else if (primaryKind === 'everfree_mix') {
          key = r < 0.50 ? 'tree_everfree' : (r < 0.78 ? 'tree_everfree_sm' : 'tree_pine');
        }
        placeTreeSafe(key, tx, ty, key.endsWith('_sm') ? 16 : 20);
      }
      // Tuck cozy woodland ground dressing + fallen leaf piles along every grove edge!
      for (let d = 0; d < 4; d++) {
        const ang = hash2(d, seed, 937) * Math.PI * 2;
        const dist = (0.45 + hash2(d, seed, 941) * 0.68) * radiusPx;
        const dx = Math.round(cx + Math.cos(ang) * dist);
        const dy = Math.round(cy + Math.sin(ang) * dist * 0.76);
        if (d === 0) {
          if (isSpotClear(dx, dy, 16, 12, false)) placeProp('flower_patch', dx, dy, { decal: true, noCollide: true });
        } else if (d === 1) {
          if (isSpotClear(dx, dy, 18, 12, false)) placeProp(seed % 2 === 0 ? 'bush_berry' : 'rock_cluster', dx, dy, { colW: 20, colH: 10, safeGuard: true, tightBox: true });
        } else if (d === 2) {
          if (isSpotClear(dx, dy, 14, 10, false)) placeProp('mushroom_cluster', dx, dy, { decal: true, noCollide: true });
        } else {
          if (isSpotClear(dx, dy, 16, 10, false)) placeProp('leaf_pile', dx, dy, { decal: true, noCollide: true });
        }
      }
    };

    // A. Framing Signature Groves Hugging ALL 6 Mane 6 Homes & Major Landmarks!
    const signatureGroves = [
      // Golden Oak Library back & flank oak + pine grove (like Screenshot 2!)
      [50.2, 28.0, 95, 4, 'mixed'], [56.2, 28.6, 95, 5, 'mixed'],
      // Sugarcube Corner lush east & south-east shade trees (well clear of tall 296×320 cupcake roof!)
      [59.4, 55.2, 90, 4, 'mixed'], [59.8, 63.4, 95, 4, 'mixed'],
      // Carousel Boutique stately rear grove
      [46.2, 68.4, 85, 3, 'mixed'], [51.6, 68.2, 85, 3, 'mixed'],
      // Fluttershy's Cottage woodland backdrop & brookside grove
      [76.0, 59.2, 95, 4, 'mixed'], [84.6, 62.6, 110, 5, 'mixed'],
      // Rainbow Dash's Cloud Meadow panoramic pine & meadow ring!
      [19.2, 21.8, 120, 5, 'mixed'], [27.8, 21.6, 110, 4, 'mixed'],
      [23.8, 16.4, 115, 5, 'mixed'], [21.8, 28.0, 105, 4, 'mixed'],
      // CMC Clubhouse secret apple + pine orchard grove!
      [13.4, 78.6, 100, 4, 'mixed'], [19.4, 78.8, 100, 4, 'mixed'],
      [16.2, 86.8, 110, 5, 'mixed']
    ];
    for (let i = 0; i < signatureGroves.length; i++) {
      const g = signatureGroves[i];
      placeGroveCluster(g[0], g[1], g[2], g[3], g[4], 100 + i * 7);
    }

    // B. Curated Scenic Groves Eliminating EVERY Empty Meadow Void Across All Quadrants!
    const scenicGroves = [
      // Far North-West Foothills & Pasture (x: 3%..26%, y: 3%..28%)
      [6.0, 4.4, 130, 6, 'mixed'], [12.5, 4.6, 130, 6, 'mixed'], [19.5, 4.6, 130, 6, 'mixed'],
      [6.2, 14.2, 135, 6, 'mixed'], [15.5, 13.8, 130, 5, 'mixed'], [6.4, 24.4, 140, 6, 'mixed'],
      [14.2, 26.8, 130, 5, 'mixed'], [27.2, 13.2, 125, 5, 'mixed'],
      // North-Central Foothills & Dam Gorge Rim (x: 32%..69%, y: 3%..19%)
      [34.5, 4.8, 130, 6, 'mixed'], [42.5, 4.8, 135, 6, 'mixed'], [49.8, 5.2, 125, 5, 'mixed'],
      [34.5, 14.6, 120, 5, 'mixed'], [44.2, 14.8, 115, 5, 'mixed'], [56.8, 10.6, 115, 5, 'mixed'],
      [65.5, 11.2, 125, 5, 'whitetail_mix'], [68.8, 4.8, 125, 5, 'whitetail_mix'],
      // Mid-West & Riverside Park Pockets
      [29.8, 37.8, 95, 4, 'mixed'], [36.8, 39.2, 95, 4, 'mixed'], [46.2, 37.6, 95, 4, 'mixed'],
      [58.4, 41.8, 95, 4, 'mixed'], [58.4, 52.8, 90, 4, 'mixed'], [63.8, 36.8, 95, 4, 'mixed'],
      // East Bank Rolling Meadow & Brookside Groves (x: 74%..96%, y: 36%..60%)
      [81.5, 39.5, 135, 6, 'mixed'], [88.5, 39.2, 145, 7, 'whitetail_mix'], [94.8, 41.0, 140, 6, 'mixed'],
      [85.2, 47.6, 145, 7, 'mixed'], [93.2, 49.5, 145, 7, 'mixed'], [89.5, 56.8, 135, 6, 'mixed'],
      [95.4, 58.2, 130, 6, 'mixed'], [75.8, 55.6, 105, 4, 'mixed'],
      // South-West, South-Central & South-East Lush Southern Woodland Rim (y: 74%..96%)
      [29.8, 86.2, 125, 5, 'mixed'], [38.2, 89.2, 135, 6, 'mixed'], [46.8, 93.2, 135, 6, 'mixed'],
      [54.2, 91.5, 135, 6, 'mixed'], [62.2, 86.2, 135, 6, 'mixed'], [64.4, 93.5, 140, 6, 'mixed'],
      [72.6, 86.8, 140, 6, 'mixed'], [71.8, 93.8, 140, 6, 'mixed'], [78.4, 83.2, 130, 6, 'everfree_mix'],
      [63.2, 75.8, 115, 5, 'mixed'], [58.6, 79.8, 110, 4, 'mixed'], [43.2, 74.2, 90, 3, 'mixed']
    ];
    for (let i = 0; i < scenicGroves.length; i++) {
      const g = scenicGroves[i];
      placeGroveCluster(g[0], g[1], g[2], g[3], g[4], 300 + i * 11);
    }

    // C. Sweet Apple Acres Lush Dense Organic Apple Orchard (varied tree sizes & 3–12 apples per tree!)
    for (let row = 0; row < 26; row++) {
      for (let col = 0; col < 14; col++) {
        const skipH = hash2(col, row, 503);
        const jx = Math.round((hash2(col, row, 501) - 0.5) * 44);
        const jy = Math.round((hash2(col, row, 509) - 0.5) * 42 + Math.sin(col * 0.85 + row * 0.4) * 16);
        const tx = pctX(4.1) + col * 88 + (row % 2) * 28 + jx;
        const ty = pctY(32.0) + row * 86 + jy;
        if (tx > pctX(27.0)) continue;
        // Keep open working farmyard right in front of farmhouse & barn doors, while filling meadows around them!
        if (Math.hypot(tx - pctX(18.0), ty - pctY(53.2)) < 210) continue;
        // ~7% small sunny harvest pockets tucked with hay/barrels/stumps/flowers
        const isWindbreak = col === 0 || row >= 24;
        if (!isWindbreak && skipH < 0.07) {
          if (isSpotClear(tx, ty, 20, 14, false)) {
            if (skipH < 0.018) placeProp('hay_bale', tx, ty, { colW: 24, colH: 12, safeGuard: true, tightBox: true });
            else if (skipH < 0.032) placeProp('cider_barrel', tx, ty, { colW: 16, colH: 12, safeGuard: true, tightBox: true });
            else if (skipH < 0.048) placeStump(tx, ty);
            else if (skipH < 0.058) placeProp('bush_berry', tx, ty, { colW: 20, colH: 10, safeGuard: true, tightBox: true });
            else placeProp('flower_patch', tx, ty, { decal: true, noCollide: true });
          }
          continue;
        }
        // Varied apple tree sizes & 3..12 fruit counts per tree!
        const mixH = hash2(col, row, 517);
        const subH = hash2(col, row, 541);
        let kind;
        if (isWindbreak) {
          kind = mixH < 0.42 ? 'tree_pine' : (mixH < 0.68 ? 'tree_pine_sm' : (subH < 0.5 ? 'tree_apple_sm' : 'tree_apple_sm_b'));
        } else if (mixH < 0.24) {
          kind = subH < 0.5 ? 'tree_apple_sm' : 'tree_apple_sm_b';       // 3 or 5 apples
        } else if (mixH < 0.72) {
          kind = subH < 0.5 ? 'tree_apple' : 'tree_apple_b';             // 6 or 8 apples
        } else if (mixH < 0.94) {
          kind = subH < 0.5 ? 'tree_apple_lg' : 'tree_apple_lg_b';       // 10 or 12 apples!
        } else {
          kind = col >= 11 ? 'tree_green_sm' : 'tree_apple_b';
        }
        const treeSp = kind.includes('_sm') ? 14 : (kind.includes('_lg') ? 20 : 16);
        if (placeTreeSafe(kind, tx, ty, treeSp)) {
          if (mixH > 0.88) placeProp('flower_patch', tx + (jx > 0 ? -22 : 22), ty + 10, { decal: true, noCollide: true });
          else if (mixH > 0.80) placeProp('leaf_pile', tx + 20, ty + 9, { decal: true, noCollide: true });
          else if (mixH > 0.75) placeProp('mushroom_cluster', tx + 20, ty + 8, { decal: true, noCollide: true });
        }
      }
    }
    // Extra far-west organic evergreen windbreak clusters (x: 1.6%..3.8%, y: 12%..95%)
    for (let wi = 0; wi < 36; wi++) {
      const wy = pctY(11) + wi * 88 + Math.round((hash2(wi, 5, 523) - 0.5) * 48);
      const wx = pctX(2.2) + Math.round((hash2(wi, 3, 521) - 0.5) * 74);
      placeTreeSafe(hash2(wi, 7, 527) < 0.42 ? 'tree_pine_sm' : 'tree_pine', wx, wy, 20);
    }

    // D. Whitetail Wood Rich Three-Tier Autumn Forest + Crisp Dark Conifer Pines + Leaf Piles!
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 15; col++) {
        const h = hash2(col, row, 601);
        if (h > 0.78) continue;
        const tx = pctX(66.2) + col * 110 + Math.round((hash2(col, row, 607) - 0.5) * 68);
        const ty = pctY(4.2) + row * 102 + Math.round((hash2(col, row, 613) - 0.5) * 64);
        let kind = 'tree_whitetail';
        if (h < 0.16) kind = 'tree_pine';
        else if (h < 0.28) kind = 'tree_pine_sm';
        else if (h < 0.36) kind = 'tree_green_sm';
        else if (h < 0.49) kind = 'tree_whitetail_lg';
        else if (h < 0.64) kind = 'tree_whitetail_sm';
        if (placeTreeSafe(kind, tx, ty, kind.endsWith('_sm') ? 17 : 22)) {
          if (h > 0.68 && isSpotClear(tx + 24, ty + 10, 14, 10, false)) {
            placeProp('leaf_pile', tx + 24, ty + 10, { decal: true, noCollide: true });
          }
        }
      }
    }

    // E. Dense Everfree Forest Tree Wall + Companion Saplings, Shadow Pines & Leaf Piles!
    for (let row = 0; row < 16; row++) {
      for (let col = 0; col < 14; col++) {
        const tx = pctX(79.4) + col * 80 + Math.round((hash2(col, row, 701) - 0.5) * 52);
        const ty = pctY(63.2) + row * 82 + Math.round((hash2(col, row, 709) - 0.5) * 48);
        if (getBiomeCode(tx, ty) !== T_EVERFREE) continue;
        // Keep atmospheric clearing around Zecora's Hut!
        if (Math.hypot(tx - pctX(90.5), ty - pctY(78.2)) < 175) continue;
        const h = hash2(col, row, 719);
        const kind = h < 0.18 ? 'tree_pine' : (h < 0.44 ? 'tree_everfree_sm' : 'tree_everfree');
        if (placeTreeSafe(kind, tx, ty, kind.endsWith('_sm') ? 16 : 20)) {
          if (h > 0.84 && isSpotClear(tx - 20, ty + 10, 14, 10, false)) {
            placeProp('leaf_pile', tx - 20, ty + 10, { decal: true, noCollide: true });
          }
        }
      }
    }

    // F. Organic Noise-Clustered Three-Tier Meadow Fill (guarantees ZERO giant empty green lawns!)
    for (let i = 0; i < 360; i++) {
      const rx = hash2(i, 1, 811);
      const ry = hash2(i, 2, 823);
      const tx = Math.round(90 + rx * (WORLD_W - 180));
      const ty = Math.round(95 + ry * (WORLD_H - 170));
      const biome = getBiomeCode(tx, ty);
      if (biome !== T_MEADOW) continue;
      // Cluster naturally via smooth noise so open sun-dappled clearings alternate with cozy tree clumps!
      const clump = smoothNoise(tx, ty, 220, 853);
      if (clump < 0.34 && hash2(i, 3, 829) > 0.30) continue;
      const distCenter = Math.hypot((tx - pctX(48)) / 1350, (ty - pctY(51)) / 1050);
      if (distCenter < 0.62 && hash2(i, 4, 839) > 0.28) continue;
      const rKind = hash2(i, 5, 857);
      let kind;
      if (rKind < 0.16) kind = 'tree_pine';
      else if (rKind < 0.26) kind = 'tree_pine_sm';
      else if (rKind < 0.34) kind = 'tree_green_lg';
      else if (rKind < 0.48) kind = 'tree_green';
      else if (rKind < 0.58) kind = 'tree_green_sm';
      else if (rKind < 0.66) kind = 'tree_blossom_lg';
      else if (rKind < 0.78) kind = 'tree_blossom';
      else if (rKind < 0.86) kind = 'tree_blossom_sm';
      else if (rKind < 0.94) kind = 'tree_blossom_white';
      else kind = 'tree_blossom_white_sm';
      if (placeTreeSafe(kind, tx, ty, kind.endsWith('_sm') ? 18 : 24)) {
        // Occasional bush, fallen leaf pile or flower patch nestled right beside meadow grove trees!
        if (rKind > 0.74 && isSpotClear(tx + 28, ty + 10, 14, 10, false)) {
          placeProp('flower_patch', tx + 28, ty + 10, { decal: true, noCollide: true });
        } else if (rKind > 0.56 && rKind <= 0.66 && isSpotClear(tx + 24, ty + 11, 14, 10, false)) {
          placeProp('leaf_pile', tx + 24, ty + 11, { decal: true, noCollide: true });
        } else if (rKind < 0.14 && isSpotClear(tx - 26, ty + 12, 16, 10, false)) {
          placeProp('bush_berry', tx - 26, ty + 12, { colW: 18, colH: 10, safeGuard: true, tightBox: true });
        }
      }
    }

    // G. Scattered Scenic Wildflower Clusters, Rocks & Mushrooms along Roadsides & Meadows!
    for (let i = 0; i < 160; i++) {
      const tx = Math.round(110 + hash2(i, 7, 971) * (WORLD_W - 220));
      const ty = Math.round(110 + hash2(i, 8, 977) * (WORLD_H - 200));
      const t = getTerrainCode(tx, ty);
      if (t > T_EVERFREE) continue; // grass/biome ground only
      const r = hash2(i, 9, 983);
      if (t === T_EVERFREE || t === T_WHITETAIL) {
        if (r < 0.60) placeProp('mushroom_cluster', tx, ty, { decal: true, noCollide: true });
        else if (isSpotClear(tx, ty, 18, 12, false)) placeProp('rock_cluster', tx, ty, { colW: 20, colH: 10, safeGuard: true, tightBox: true });
      } else {
        if (r < 0.64) placeProp('flower_patch', tx, ty, { decal: true, noCollide: true });
        else if (r < 0.80) placeProp('mushroom_cluster', tx, ty, { decal: true, noCollide: true });
        else if (isSpotClear(tx, ty, 18, 12, false)) placeProp('rock_cluster', tx, ty, { colW: 20, colH: 10, safeGuard: true, tightBox: true });
      }
    }
  }

  function placeUnderstory(hut, { decals, isSpotClear, placeProp }) {
    const clumps = [
      [-145, -42], [125, -42], [-118, 59], [137, 56],
      [-190, 134], [163, 148], [-105, 208], [45, 186],
      [136, 225], [-152, 254]
    ];

    const placeClump = (x, y, biome, seed, count) => {
      const angle = hash2(x, y, 1009) * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const direction = angle + i * Math.PI * 2 / (count - 1);
        const radius = i === 0 ? 0 : 31 + hash2(seed, i, 1013) * 18;
        const bx = Math.round(x + Math.cos(direction) * radius);
        const by = Math.round(y + Math.sin(direction) * radius);
        if (getBiomeCode(bx, by) !== biome || !isSpotClear(bx, by, 22, 19, false)) continue;
        if (decals.some(decal => Math.abs(decal.x - bx) < 28 && Math.abs(decal.y - by + 8) < 18)) continue;
        const key = hash2(bx, by, 1019) < 0.30 ? 'bush_berry' : 'bush_woodland';
        placeProp(key, bx, by, { colW: 20, colH: 10, safeGuard: true, tightBox: true });
      }
    };

    // Frame the hut from both sides while keeping its clearing and path open.
    if (hut) {
      for (const [index, [dx, dy]] of clumps.entries()) {
        placeClump(hut.x + dx, hut.y + dy, T_EVERFREE, index, 4);
      }
    }

    // Leave more open ground in meadows than in the two forests.
    for (let row = 0, y = 90; y < WORLD_H - 80; row++, y += 152) {
      for (let col = 0, x = 90; x < WORLD_W - 80; col++, x += 152) {
        const bx = x + Math.round((hash2(col, row, 1021) - 0.5) * 104);
        const by = y + Math.round((hash2(col, row, 1031) - 0.5) * 104);
        if (hut && Math.hypot(bx - hut.x, by - hut.y) < 290) continue;
        const biome = getBiomeCode(bx, by);
        const density = biome === T_EVERFREE ? 0.76 : biome === T_WHITETAIL ? 0.48 : biome === T_MEADOW ? 0.19 : 0;
        if (hash2(col, row, 1033) >= density) continue;
        placeClump(bx, by, biome, row * 37 + col, 3);
      }
    }
  }

  const FOREST_SHRUBS = {
    bush_thicket: 30, bush_bramble: 22, bush_woodland: 15, bush_fern: 14
  };

  function placeForestUnderstory(hut, { props, decals, getTerrainCode, boxHitsProtected, placeProp }) {
    const isForest = code => code === T_EVERFREE || code === T_WHITETAIL;
    const trees = props.filter(prop => prop.key.startsWith('tree_') && isForest(getBiomeCode(prop.x, prop.y)));
    const shrubs = props.filter(prop => prop.key.startsWith('bush_'));
    const camps = props.filter(prop => prop.key.startsWith('campfire_'));
    const poisonJokes = decals.filter(decal => decal.key === 'poison_joke');

    const plant = (key, x, y) => {
      x = Math.round(x);
      y = Math.round(y);
      if (!isForest(getBiomeCode(x, y))) return;
      if (hut && Math.hypot((x - hut.x + 10) / 130, (y - hut.y - 54) / 108) < 1) return;
      if (camps.some(camp => Math.hypot(camp.x - x, camp.y - y) < 65)) return;
      if (poisonJokes.some(flower => Math.abs(flower.x - x) < 29 && Math.abs(flower.y - y) < 19)) return;
      if (shrubs.some(shrub => Math.abs(shrub.x - x) < 14 && Math.abs(shrub.y - y) < 10)) return;

      const halfWidth = FOREST_SHRUBS[key];
      if (x < halfWidth || x > WORLD_W - halfWidth || y < 32 || y > WORLD_H - 12) return;
      if (boxHitsProtected(x - halfWidth, y - 11, halfWidth * 2, 17, 30)) return;
      for (const dx of [-halfWidth, 0, halfWidth]) {
        for (const dy of [-11, 0, 6]) {
          if (!isGrassCode(getTerrainCode(x + dx, y + dy))) return;
        }
      }
      // Dense foliage is visual cover. Keep the established tree, rock and yard colliders.
      const shrub = placeProp(key, x, y, { noCollide: true });
      if (shrub) shrubs.push(shrub);
    };

    // Uneven patches follow two scales of canopy noise, with short, offset offshoots.
    const step = 84;
    for (let row = 0, y = 45; y < WORLD_H; row++, y += step) {
      for (let col = 0, x = 45; x < WORLD_W; col++, x += step) {
        const bx = x + Math.round((hash2(col, row, 1073) - 0.5) * 74);
        const by = y + Math.round((hash2(col, row, 1087) - 0.5) * 74);
        const biome = getBiomeCode(bx, by);
        if (!isForest(biome)) continue;
        const everfree = biome === T_EVERFREE;
        const cover = smoothNoise(bx, by, 185, 1091) * 0.72 + smoothNoise(bx, by, 64, 1093) * 0.28;
        const chance = (everfree ? 0.38 : 0.19) + Math.max(0, cover - 0.3) * 1.05;
        if (hash2(col, row, 1097) > chance) continue;
        plant(cover > 0.46 ? 'bush_thicket' : 'bush_bramble', bx, by);
        const shoots = (everfree ? 3 : 2) + Math.floor(cover * 4);
        const drift = (hash2(col, row, 1103) - 0.5) * 36;
        for (let i = 0; i < shoots; i++) {
          const angle = hash2(bx + i, by, 1109) * Math.PI * 2;
          const distance = 12 + hash2(bx, by + i, 1117) * (cover > 0.53 ? 48 : 32);
          const type = hash2(bx + i, by, 1123);
          const key = type < 0.28 ? 'bush_fern' : type < 0.66 ? 'bush_woodland' : 'bush_bramble';
          plant(key, bx + Math.cos(angle) * distance + drift * 0.45, by + Math.sin(angle) * distance * 0.76);
        }
      }
    }

    // Add irregular pockets at roots where a freestanding patch would look misplaced.
    for (const tree of trees) {
      const choice = hash2(tree.x, tree.y, 1129);
      if (choice > 0.57) continue;
      const side = choice < 0.285 ? -1 : 1;
      plant('bush_woodland', tree.x + side * (15 + choice * 29), tree.y + 8);
      if (choice < 0.29) plant('bush_fern', tree.x - side * 18, tree.y + 15);
    }
  }

  return { placeGroves, placeUnderstory, placeForestUnderstory };
})();
