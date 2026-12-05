const PonyvilleLandmarkYards = (function () {
  'use strict';

  const { pctX, pctY, hash2, BRIDGES } = PonyvilleTerrain;

  function placeLandmarkYards(signposts, {
    placedBoxes, addCollider, placeProp, placeArchway, placeCafeUmbrellaTable,
    placeBench, placeBenchV, placePicnicTable, placeReadingCushion,
    placeRoundCushion, placeCampfire
  }) {
    // ---------------------------------------------------------------------
    // 1. WALKABLE BRIDGE DECKS AND FOREGROUND RAILING / PARAPET COLLIDERS
    // ---------------------------------------------------------------------
    for (const b of BRIDGES) {
      if (!b.spriteKey) continue;
      const bridge = placeProp(b.spriteKey, b.x, b.y, { decal: true, noCollide: true });
      if (!bridge) continue;
      const sprite = bridge.sprite;
      if (sprite.southRail) {
        placeProp(b.spriteKey + '_south_rail', b.x, b.y, { noCollide: true });
      }
      if (b.kind !== 'stone' && !sprite.railColliders) continue;
      // The fallback stone sprite has straight parapets and a wider deck.
      const railColliders = sprite.railColliders || [
        { x: 6, y: 8, w: sprite.canvas.width - 12, h: 9 },
        { x: 6, y: 61, w: sprite.canvas.width - 12, h: 12 }
      ];
      const left = bridge.x - sprite.anchorX;
      const top = bridge.y - sprite.anchorY;
      const tag = b.kind === 'stone' ? 'stone_bridge_parapet' : 'wood_bridge_rail';
      for (const rail of railColliders) {
        addCollider(left + rail.x, top + rail.y, rail.w, rail.h, tag);
      }
    }

    // ---------------------------------------------------------------------
    // 2. HERO S1–S3 LANDMARKS & HANDCRAFTED SIGNATURE YARDS FOR ALL 6 MANE 6!
    // ---------------------------------------------------------------------
    // Town Hall & Fountain (Town Square — open cobbled promenade around central fountain!)
    placeProp('town_hall', pctX(46), pctY(45), { colW: 162, colH: 64, label: '小马谷市政厅' });
    placeProp('town_fountain', pctX(47), pctY(51), { colW: 76, colH: 26, label: '镇中心喷泉' });
    // Town Hall landscaped flanking hedges, blooming plaza corners, symmetric plaza banner poles & noticeboard!
    placeProp('bush_hedge', pctX(43.2), pctY(45.8), { colW: 36, colH: 12, safeGuard: true, tightBox: true });
    placeProp('bush_hedge', pctX(48.8), pctY(45.8), { colW: 36, colH: 12, safeGuard: true, tightBox: true });
    placeProp('flower_patch', pctX(43.4), pctY(46.8), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(48.6), pctY(46.8), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(43.8), pctY(51.4), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(50.2), pctY(51.4), { decal: true, noCollide: true });
    // Town Square South Promenade flanking warm sandstone bollards (framing flat inlaid threshold strip!)
    placeProp('stone_pillar_low', pctX(47.2) - 38, pctY(55.1), { colW: 12, colH: 10, safeGuard: true, tightBox: true });
    placeProp('stone_pillar_low', pctX(47.2) + 38, pctY(55.1), { colW: 12, colH: 10, safeGuard: true, tightBox: true });
    // Six symmetric Ponyville plaza banner poles framing Town Hall & Fountain (canon establishing shot!)
    const plazaBanners = [
      ['banner_pole_blue',  42.6, 47.8],
      ['banner_pole_coral', 51.2, 47.4],
      ['banner_pole_coral', 44.9, 52.2],
      ['banner_pole_gold',  49.1, 52.2],
      ['banner_pole_gold',  45.8, 54.6],
      ['banner_pole_blue',  48.2, 54.6]
    ];
    for (const [bk, bx, by] of plazaBanners) {
      placeProp(bk, pctX(bx), pctY(by), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
    }
    // Cozy Ponyville Town Noticeboard right on Town Square!
    placeProp('notice_board', pctX(44.2), pctY(50.2), { colW: 34, colH: 10, colDy: -2, safeGuard: true, tightBox: true, label: '小马谷公告栏' });

    // M6 #1: Golden Oak Library (Twilight Sparkle — S1–S3 INTACT!)
    // Warm cobblestone crescent terrace, dirt walkway meeting Twilight's curved wooden steps cleanly,
    // both horizontal & vertical reading benches, stacked books & cushions, rustic garden fence flanks!
    placeProp('golden_oak', pctX(53), pctY(30), { colW: 138, colH: 50, colDy: -4, label: '金橡树图书馆' });
    placeBench(pctX(50.8), pctY(32.6));
    placeBench(pctX(55.4), pctY(32.5));
    placeBenchV(pctX(49.8), pctY(34.6), 'right');
    placeBenchV(pctX(56.2), pctY(34.6), 'left');
    placeReadingCushion(pctX(50.9), pctY(34.0));
    placeReadingCushion(pctX(55.6), pctY(33.7));
    placeReadingCushion(pctX(56.6), pctY(30.6));
    placeProp('street_lamp', pctX(51.9), pctY(33.3), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('street_lamp', pctX(54.3), pctY(33.3), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(51.4), pctY(31.2), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(54.8), pctY(31.2), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('bush_hedge', pctX(49.6), pctY(31.4), { colW: 34, colH: 12, safeGuard: true, tightBox: true });
    placeProp('bush_berry', pctX(56.4), pctY(31.4), { colW: 22, colH: 10, safeGuard: true, tightBox: true });
    placeProp('wood_fence_h', pctX(49.2), pctY(30.4), { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    placeProp('wood_fence_h', pctX(56.6), pctY(29.8), { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    placeProp('flower_patch', pctX(51.4), pctY(31.6), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(54.9), pctY(31.6), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(52.2), pctY(35.0), { decal: true, noCollide: true });
    placeProp('mushroom_cluster', pctX(49.8), pctY(30.2), { decal: true, noCollide: true });
    placeProp('mushroom_cluster', pctX(56.2), pctY(29.0), { decal: true, noCollide: true });

    // M6 #2: Sugarcube Corner (Pinkie Pie! Shifted south to 54.0%, 72.8% for Central Leisure District!)
    // The low walls return inward at the ends of the patio's walkable entrance.
    placeProp('sugarcube', pctX(54.0), pctY(72.8), { colW: 164, colH: 54, colDy: -2, label: '方糖角落' });
    const sugarcubeGateX = pctX(52.3), sugarcubeGateY = pctY(77.6);
    placeArchway('stone_arch', sugarcubeGateX, sugarcubeGateY, { pillarSpan: 34, pillarW: 10, pillarH: 10 });
    for (const direction of [-1, 1]) {
      const endX = sugarcubeGateX + direction * 91;
      placeProp('stone_wall_v', endX, sugarcubeGateY, { colW: 10, colH: 30, safeGuard: true, tightBox: true });
      placeProp('stone_wall_h', sugarcubeGateX + direction * 62, sugarcubeGateY, { colW: 54, colH: 10, safeGuard: true, tightBox: true });
      placeProp('stone_wall_corner', endX, sugarcubeGateY, { colW: 12, colH: 10, safeGuard: true, tightBox: true });
    }
    placeProp('ground_lantern', sugarcubeGateX + 60, sugarcubeGateY - 37, {
      colW: 8, colH: 6, safeGuard: true, tightBox: true, clearOf: ['stone_arch']
    });
    placeCafeUmbrellaTable(2756, 2831);
    placeCafeUmbrellaTable(2744, 2891);
    placeCafeUmbrellaTable(3024, 2833);
    placeCafeUmbrellaTable(3015, 2897);
    placeProp('bush_hedge', pctX(49.8), pctY(74.6), { colW: 34, colH: 12, safeGuard: true, tightBox: true });
    placeProp('bush_hedge', pctX(58.0), pctY(73.4), { colW: 34, colH: 12, safeGuard: true, tightBox: true });
    placeProp('street_lamp', pctX(50.0), pctY(72.8), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('street_lamp', pctX(57.8), pctY(74.0), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('flower_patch', 2814, 2827, { decal: true, noCollide: true });
    placeProp('flower_patch', 2814, 2872, { decal: true, noCollide: true });
    placeProp('flower_patch', 3072, 2879, { decal: true, noCollide: true });

    // M6 #3: Carousel Boutique (Rarity! Shifted south-west to 46.8%, 77.2%!)
    // Elegant cobblestone crescent front court framed by low stone walls, walkable stone archway,
    // symmetric emerald boxwood hedges cleanly framing its 308×324 pavilion, flowerbeds & streetlamps!
    placeProp('carousel', pctX(46.8), pctY(77.2), { colW: 164, colH: 54, colDy: -2, label: '旋转木马精品屋' });
    placeProp('bush_hedge', pctX(43.8), pctY(78.0), { colW: 34, colH: 12, safeGuard: true, tightBox: true });
    placeProp('bush_hedge', pctX(49.4), pctY(77.8), { colW: 34, colH: 12, safeGuard: true, tightBox: true });
    placeProp('bush_hedge', pctX(43.8), pctY(79.6), { colW: 34, colH: 12, safeGuard: true, tightBox: true });
    placeProp('bush_hedge', pctX(49.4), pctY(79.4), { colW: 34, colH: 12, safeGuard: true, tightBox: true });
    // Complete framed low sandstone courtyard enclosure matching Sugarcube's craft (connected walls + inward returns!)
    const carouselGateX = pctX(46.8), carouselGateY = pctY(81.4);
    placeArchway('stone_arch', carouselGateX, carouselGateY, { pillarSpan: 36, pillarW: 10, pillarH: 10 });
    for (const direction of [-1, 1]) {
      const endX = carouselGateX + direction * 91;
      placeProp('stone_wall_v', endX, carouselGateY, { colW: 10, colH: 30, safeGuard: true, tightBox: true });
      placeProp('stone_wall_h', carouselGateX + direction * 62, carouselGateY, { colW: 54, colH: 10, safeGuard: true, tightBox: true });
      placeProp('stone_wall_corner', endX, carouselGateY, { colW: 12, colH: 10, safeGuard: true, tightBox: true });
    }
    placeProp('flower_patch', pctX(45.3), pctY(79.4), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(48.3), pctY(79.4), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(45.6), pctY(80.5), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(48.0), pctY(80.5), { decal: true, noCollide: true });
    placeProp('street_lamp', pctX(44.5), pctY(80.6), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('street_lamp', pctX(49.1), pctY(80.6), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeBench(pctX(49.7), pctY(80.4));

    // M6 #4: Sweet Apple Acres (Gate, Farmhouse, Barn, Silo, CMC Clubhouse + rich farmyard!)
    // Walkable SAA Archway Gate framing Orchard Road (28%, 52.0%) — posts sit cleanly on grassy shoulders!
    placeProp('saa_gate', pctX(28), pctY(52.0), { noCollide: true, label: '甜苹果园大门' });
    addCollider(pctX(28) - 56, pctY(52.0) - 10, 14, 10, 'saa_gate_l');
    addCollider(pctX(28) + 42, pctY(52.0) - 10, 14, 10, 'saa_gate_r');
    placedBoxes.push({ x: pctX(28) - 70, y: pctY(52.0) - 56, w: 140, h: 72 });

    placeProp('saa_farmhouse', pctX(21), pctY(46), { colW: 146, colH: 48, colDy: -2, label: '苹果农舍' });
    placeProp('saa_barn', pctX(15), pctY(57), { colW: 184, colH: 54, colDy: -4, label: '甜苹果大红谷仓' });
    placeProp('saa_silo', pctX(12), pctY(54), { colW: 50, colH: 26, colDy: -2, label: '谷物筒仓' });
    placeProp('cmc_clubhouse', pctX(16), pctY(80), { colW: 72, colH: 28, colDy: -3, label: '童子军树屋' });

    // Rich Sweet Apple Acres Working Farmyard Props (purpose-clustered neatly beside Barn, Farmhouse & grassy shoulders — ZERO road clutter!)
    placeProp('apple_cart', pctX(16.6), pctY(62.2), { colW: 34, colH: 14, safeGuard: true, tightBox: true });
    placeProp('apple_cart', pctX(23.6), pctY(53.6), { colW: 34, colH: 14, safeGuard: true, tightBox: true });
    placeProp('apple_cart', pctX(12.2), pctY(62.0), { colW: 34, colH: 14, safeGuard: true, tightBox: true });
    placeProp('apple_cart', pctX(25.4), pctY(50.2), { colW: 34, colH: 14, safeGuard: true, tightBox: true });
    placeProp('hay_bale', pctX(12.2), pctY(58.2), { colW: 24, colH: 12, safeGuard: true, tightBox: true });
    placeProp('hay_bale', pctX(12.9), pctY(59.0), { colW: 24, colH: 12, safeGuard: true, tightBox: true });
    placeProp('hay_bale', pctX(11.6), pctY(58.9), { colW: 24, colH: 12, safeGuard: true, tightBox: true });
    placeProp('hay_bale', pctX(17.8), pctY(48.8), { colW: 24, colH: 12, safeGuard: true, tightBox: true });
    placeProp('hay_bale', pctX(18.6), pctY(48.6), { colW: 24, colH: 12, safeGuard: true, tightBox: true });
    placeProp('cider_barrel', pctX(17.5), pctY(54.1), { colW: 16, colH: 12, safeGuard: true, tightBox: true });
    placeProp('cider_barrel', pctX(17.3), pctY(54.8), { colW: 16, colH: 12, safeGuard: true, tightBox: true });
    placeProp('cider_press', pctX(18.5), pctY(53.4), { colW: 42, colH: 14, safeGuard: true, tightBox: true, label: '苹果榨汁机' });
    placeProp('cider_barrel', pctX(23.5), pctY(47.4), { colW: 16, colH: 12, safeGuard: true, tightBox: true });
    placeProp('cider_barrel', pctX(24.1), pctY(47.8), { colW: 16, colH: 12, safeGuard: true, tightBox: true });
    placeProp('wood_crate', pctX(17.5), pctY(53.4), { colW: 22, colH: 12, safeGuard: true, tightBox: true });
    placeProp('wood_crate', pctX(17.7), pctY(62.4), { colW: 22, colH: 12, safeGuard: true, tightBox: true });
    placeProp('wood_crate', pctX(24.5), pctY(53.4), { colW: 22, colH: 12, safeGuard: true, tightBox: true });
    placeProp('wood_crate', pctX(25.2), pctY(53.8), { colW: 22, colH: 12, safeGuard: true, tightBox: true });
    placeProp('well_stone', pctX(24.8), pctY(48.8), { colW: 28, colH: 16, safeGuard: true, tightBox: true });
    placePicnicTable(pctX(19.0), pctY(50.2), 'cloth');
    placeProp('garden_bed', pctX(24.2), pctY(46.2), { colW: 44, colH: 16, safeGuard: true, tightBox: true });
    placeProp('flower_patch', pctX(19.6), pctY(47.4), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(22.4), pctY(47.4), { decal: true, noCollide: true });
    placeProp('ground_lantern', pctX(26.9), pctY(50.2), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(26.9), pctY(53.6), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(15.6), pctY(62.2), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(14.0), pctY(81.8), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
    placeBench(pctX(13.6), pctY(83.6));
    placeProp('cmc_scooter_ramp', pctX(18.2), pctY(81.8), { colW: 44, colH: 14, safeGuard: true, tightBox: true, label: '滑板特技跳台' });
    placeProp('flower_patch', pctX(14.8), pctY(81.6), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(18.8), pctY(80.8), { decal: true, noCollide: true });
    placeProp('mushroom_cluster', pctX(14.2), pctY(80.2), { decal: true, noCollide: true });

    // White Picket Fence Perimeter along x ≈ 28% (lived-in with bushes, wildflowers, lanterns & road gaps!)
    let pfIdx = 0;
    for (let fy = pctY(31); fy <= pctY(85.5); fy += 44, pfIdx++) {
      if (fy > pctY(49.8) && fy < pctY(53.4)) continue; // Clear gap at Orchard Road & SAA Gate!
      if (fy > pctY(78.8) && fy < pctY(82.4)) continue; // Clear gap for South School-CMC road!
      const fx = pctX(28.0) + Math.round((hash2(pfIdx, 11, 307) - 0.5) * 4);
      placeProp('picket_fence_v', fx, fy, { colW: 12, colH: 40, colDy: -4, safeGuard: true, tightBox: true });
      if (pfIdx % 5 === 1) placeProp('flower_patch', fx - 20, fy + 6, { decal: true, noCollide: true });
      if (pfIdx % 7 === 2) placeProp('bush_berry', fx + 22, fy + 4, { colW: 18, colH: 10, safeGuard: true, tightBox: true });
    }
    // North Orchard Horizontal White Picket Fence edge along y ≈ 30.6% (organic flower & bush accents!)
    let nhIdx = 0;
    for (let fx = pctX(3.8); fx <= pctX(28.0); fx += 60, nhIdx++) {
      if (fx > pctX(19.0) && fx < pctX(21.5)) continue; // Scenic trail gap up to Cloud Meadow!
      const fy = pctY(30.6) + Math.round((hash2(nhIdx, 13, 311) - 0.5) * 5);
      placeProp('picket_fence_h', fx, fy, { colW: 56, colH: 10, colDy: -2, safeGuard: true, tightBox: true });
      if (nhIdx % 4 === 1) placeProp('flower_patch', fx + 12, fy + 16, { decal: true, noCollide: true });
    }
    // Organic Handcrafted Perimeter around the Road-Aware Carrot Patch (NO rigid parallel ruler bars!):
    // Cozy staggered NE corner & SE corner rails with wide open farmer's entry on the road side + harvest clutter!
    placeProp('wood_fence_h', pctX(22.9), pctY(59.6), { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    placeProp('wood_fence_h', pctX(24.1), pctY(59.8), { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    placeProp('wood_fence_v', pctX(25.7), pctY(61.0), { colW: 12, colH: 38, safeGuard: true, tightBox: true });
    placeProp('wood_fence_h', pctX(23.6), pctY(66.5), { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    placeProp('wood_fence_h', pctX(24.8), pctY(66.3), { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    // Rustic harvest clutter tucked organically around the carrot patch corners!
    placeProp('apple_cart', pctX(21.7), pctY(60.2), { colW: 34, colH: 14, safeGuard: true, tightBox: true });
    placeProp('hay_bale', pctX(26.4), pctY(65.4), { colW: 24, colH: 12, safeGuard: true, tightBox: true });
    placeProp('cider_barrel', pctX(22.2), pctY(66.4), { colW: 16, colH: 12, safeGuard: true, tightBox: true });
    placeProp('wood_crate', pctX(22.7), pctY(66.6), { colW: 22, colH: 12, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(21.6), pctY(65.6), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
    placeProp('bush_berry', pctX(25.6), pctY(60.0), { colW: 20, colH: 10, safeGuard: true, tightBox: true });
    placeProp('rock_cluster', pctX(25.8), pctY(62.8), { colW: 22, colH: 10, safeGuard: true, tightBox: true });
    placeProp('flower_patch', pctX(21.4), pctY(61.6), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(25.4), pctY(65.8), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(23.1), pctY(67.2), { decal: true, noCollide: true });
    placeProp('mushroom_cluster', pctX(24.9), pctY(59.4), { decal: true, noCollide: true });
    // Cozy Barn pasture corner rails south of Barn (organic stagger + hay)
    placeProp('wood_fence_h', pctX(12.2), pctY(62.7), { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    placeProp('wood_fence_h', pctX(13.5), pctY(62.9), { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    placeProp('hay_bale', pctX(14.7), pctY(62.8), { colW: 24, colH: 12, safeGuard: true, tightBox: true });

    // M6 #5: Fluttershy's Cottage + Chicken Coop + Wildflower Meadow + Woodland Duck Pond!
    placeProp('fluttershy_cottage', pctX(78), pctY(63), { colW: 140, colH: 48, colDy: -3, label: '柔柔的小屋' });
    placeProp('fluttershy_coop', pctX(82), pctY(67), { colW: 48, colH: 20, colDy: -3, label: '柔柔的鸡舍' });
    placeProp('garden_bed', pctX(80.6), pctY(65.4), { colW: 44, colH: 16, safeGuard: true, tightBox: true });
    placeProp('garden_bed', pctX(75.3), pctY(62.8), { colW: 44, colH: 16, safeGuard: true, tightBox: true });
    placeProp('wood_fence_h', pctX(75.5), pctY(61.2), { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    placeProp('wood_fence_h', pctX(80.3), pctY(61.0), { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    placeProp('flower_patch', pctX(76.2), pctY(64.4), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(79.8), pctY(64.8), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(75.2), pctY(65.8), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(80.6), pctY(66.4), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(79.2), pctY(67.4), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(77.2), pctY(60.4), { decal: true, noCollide: true });
    placeProp('mushroom_cluster', pctX(79.8), pctY(61.2), { decal: true, noCollide: true });
    placeProp('mushroom_cluster', pctX(83.2), pctY(65.4), { decal: true, noCollide: true });
    placeBench(pctX(75.8), pctY(62.0));
    placeBenchV(pctX(80.5), pctY(65.6), 'left');
    placePicnicTable(pctX(74.6), pctY(68.8), 'v_cloth');
    placePicnicTable(pctX(76.4), pctY(69.8), 'cloth');
    placeProp('ground_lantern', pctX(75.2), pctY(63.4), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(79.6), pctY(66.2), { colW: 10, colH: 8, safeGuard: true, tightBox: true });

    // M6 #6: Rainbow Dash's Cloudominium (High Floating Sky Layer!) + Cloud-Walking Spell Pad + Picnic Meadow!
    placeProp('cloudominium', pctX(24), pctY(19), { sky: true, noCollide: true, bobAmp: 3, bobSpeed: 1.35, label: '云中豪宅' });
    placeProp('cloud_portal_pad', pctX(24.0), pctY(23.6), { decal: true, noCollide: true, label: '云行魔法传送阵' });
    placeProp('cloud_meadow_picnic', pctX(24.8), pctY(26.2), {
      decal: true, noCollide: true,
      reserveBox: { x: pctX(24.8) - 66, y: pctY(26.2) - 44, w: 132, h: 140 }
    });
    placeProp('cloud_meadow_mailbox', pctX(24.8) + 40, pctY(26.2) + 8, { colW: 6, colH: 4, colDy: 1, tightBox: true });
    placePicnicTable(pctX(20.4), pctY(24.6), 'cloth');
    placePicnicTable(pctX(21.6), pctY(26.4), 'v');
    placeBench(pctX(26.8), pctY(23.6));
    placeBenchV(pctX(27.2), pctY(25.0), 'left');
    placeProp('flower_patch', pctX(22.2), pctY(24.6), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(25.8), pctY(24.4), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(23.6), pctY(22.4), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(21.4), pctY(23.0), { decal: true, noCollide: true });
    placeProp('bush_berry', pctX(21.0), pctY(22.2), { colW: 22, colH: 10, safeGuard: true, tightBox: true });
    placeProp('bush_berry', pctX(27.0), pctY(22.0), { colW: 22, colH: 10, safeGuard: true, tightBox: true });
    placeProp('rock_cluster', pctX(26.2), pctY(24.2), { colW: 24, colH: 12, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(22.8), pctY(23.4), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(25.8), pctY(23.4), { colW: 10, colH: 8, safeGuard: true, tightBox: true });

    // Additional Canonical S1–S3 Landmarks with Landscaped Yards (purpose-clustered flanking doors, ZERO road clutter!)
    placeProp('train_station', pctX(52.2), pctY(18) - 24, { colW: 184, colH: 48, colDy: -2, label: '小马谷火车站' });
    placeProp('friendship_express', pctX(47.0), pctY(18) + 5, { colW: 196, colH: 26, label: '友谊特快列车' });
    placeBench(pctX(50.2), pctY(20.2));
    placeBench(pctX(54.0), pctY(20.2));
    placeBenchV(pctX(49.5), pctY(21.8), 'right');
    placeBenchV(pctX(54.7), pctY(21.8), 'left');
    placeProp('wood_crate', pctX(54.8), pctY(17.1), { colW: 22, colH: 12, safeGuard: true, tightBox: true });
    placeProp('wood_crate', pctX(56.8), pctY(19.8), { colW: 22, colH: 12, safeGuard: true, tightBox: true });
    placeProp('cider_barrel', pctX(57.2), pctY(19.2), { colW: 16, colH: 12, safeGuard: true, tightBox: true });
    placeProp('bush_hedge', pctX(49.2), pctY(19.6), { colW: 34, colH: 12, safeGuard: true, tightBox: true });
    placeProp('flower_patch', pctX(49.8), pctY(22.4), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(54.2), pctY(22.4), { decal: true, noCollide: true });
    placeProp('street_lamp', pctX(49.4), pctY(20.6), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('street_lamp', pctX(54.8), pctY(20.6), { colW: 8, colH: 6, safeGuard: true, tightBox: true });

    placeProp('schoolhouse', pctX(37), pctY(71), { colW: 132, colH: 46, colDy: -3, label: '小马谷学校' });
    placeBench(pctX(34.6), pctY(72.6));
    placePicnicTable(pctX(34.0), pctY(69.8), 'v');
    placeProp('picket_fence_h', pctX(34.5), pctY(71.2), { colW: 54, colH: 10, safeGuard: true, tightBox: true });
    placeProp('picket_fence_h', pctX(39.4), pctY(69.8), { colW: 54, colH: 10, safeGuard: true, tightBox: true });
    placeProp('flower_patch', pctX(35.4), pctY(73.2), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(38.6), pctY(73.2), { decal: true, noCollide: true });
    placeProp('street_lamp', pctX(39.8), pctY(74.4), { colW: 8, colH: 6, safeGuard: true, tightBox: true });

    placeProp('hospital', pctX(36), pctY(31), { colW: 168, colH: 50, colDy: -2, label: '小马谷医院' });
    placeProp('bush_hedge', pctX(33.8), pctY(29.8), { colW: 34, colH: 12, safeGuard: true, tightBox: true });
    placeProp('bush_hedge', pctX(38.6), pctY(31.8), { colW: 34, colH: 12, safeGuard: true, tightBox: true });
    placeBench(pctX(34.2), pctY(34.4));
    placeProp('flower_patch', pctX(34.2), pctY(33.4), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(37.8), pctY(33.4), { decal: true, noCollide: true });
    placeProp('street_lamp_cyan', pctX(34.4), pctY(31.8), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('street_lamp_cyan', pctX(38.4), pctY(33.2), { colW: 8, colH: 6, safeGuard: true, tightBox: true });

    // S1–S3 Ponyville Day Spa (Grand 3-Spire Pagoda Landmark — West edge of Town Square!)
    placeProp('day_spa', pctX(38), pctY(44), { colW: 158, colH: 48, colDy: -2, label: '小马谷水疗馆' });
    placeProp('bush_hedge', pctX(35.8), pctY(43.8), { colW: 34, colH: 12, safeGuard: true, tightBox: true });
    placeProp('flower_patch', pctX(40.1), pctY(44.2), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(37.0), pctY(46.2), { decal: true, noCollide: true });
    placeProp('ground_lantern', pctX(36.4), pctY(44.6), { colW: 8, colH: 6, safeGuard: true, tightBox: true });

    // Town Square Specialty Shops
    placeProp('joke_shop', pctX(38.4), pctY(50.8), { colW: 94, colH: 36, colDy: -2, label: '整蛊笑话店' });
    placeProp('cafe_hay', pctX(42), pctY(56), { colW: 102, colH: 38, colDy: -2, label: '干草咖啡馆' });
    placeProp('mushroom_table', pctX(40.1), pctY(57.4), { colW: 22, colH: 12, safeGuard: true, tightBox: true });
    placeProp('mushroom_table', pctX(43.5), pctY(57.6), { colW: 22, colH: 12, safeGuard: true, tightBox: true });
    placeProp('flower_patch', pctX(42.4), pctY(57.8), { decal: true, noCollide: true });
    placeProp('quills_sofas', pctX(44), pctY(33), { colW: 104, colH: 38, colDy: -2, label: '羽毛笔与沙发店' });
    placeProp('flower_patch', pctX(45.2), pctY(34.6), { decal: true, noCollide: true });
    placeBench(pctX(45.8), pctY(34.8));

    // Barnyard Bargains + Authentic Merchant Barrel & Crate Supply Yard (cleanly south of High Street!)
    placeProp('barnyard', pctX(32.8), pctY(55.0), { colW: 124, colH: 42, colDy: -3, label: '谷仓百货' });
    placeProp('wood_crate', pctX(30.6), pctY(56.2), { colW: 22, colH: 12, safeGuard: true, tightBox: true });
    placeProp('wood_crate', pctX(31.2), pctY(56.8), { colW: 22, colH: 12, safeGuard: true, tightBox: true });
    placeProp('cider_barrel', pctX(30.3), pctY(55.4), { colW: 16, colH: 12, safeGuard: true, tightBox: true });
    placeProp('cider_barrel', pctX(34.7), pctY(55.4), { colW: 16, colH: 12, safeGuard: true, tightBox: true });
    placeProp('apple_cart', pctX(35.6), pctY(54.8), { colW: 34, colH: 14, safeGuard: true, tightBox: true });
    placeProp('hay_bale', pctX(31.0), pctY(57.8), { colW: 24, colH: 12, safeGuard: true, tightBox: true });
    placeProp('wood_fence_h', pctX(31.2), pctY(58.5), { colW: 52, colH: 10, safeGuard: true, tightBox: true });

    // Central Leisure & Market Entertainment Quarter (Bowling Alley, Market Tavern, Poker Club, Stadium) + Riverside Chess Club!
    placeProp('chess_club', pctX(58.4), pctY(36.8), { colW: 124, colH: 42, colDy: -2, label: '小马谷皇家棋社' });
    placeBench(pctX(56.4), pctY(38.0));
    placeProp('street_lamp', pctX(60.2), pctY(37.6), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(61.35), pctY(37.35), { colW: 8, colH: 6, safeGuard: true, tightBox: true });

    placeProp('tavern', pctX(56.5), pctY(52.3), { colW: 124, colH: 42, colDy: -2, label: '集市苹果酒馆' });
    placeProp('cider_barrel', pctX(54.5), pctY(52.5), { colW: 16, colH: 12, safeGuard: true, tightBox: true });
    placeProp('cider_barrel', pctX(58.4), pctY(52.5), { colW: 16, colH: 12, safeGuard: true, tightBox: true });
    placeProp('street_lamp', pctX(53.9), pctY(52.3), { colW: 8, colH: 6, safeGuard: true, tightBox: true });

    placeProp('poker_club', pctX(50.8), pctY(57.6), { colW: 120, colH: 40, colDy: -2, label: '红心皇冠扑克社' });
    placeProp('street_lamp_coral', pctX(49.4), pctY(57.5), { colW: 8, colH: 6, safeGuard: true, tightBox: true });

    placeProp('bowling_alley', pctX(55.2), pctY(57.6), { colW: 124, colH: 40, colDy: -2, label: '小马谷保龄球馆' });
    placeBench(pctX(58.4), pctY(58.2));
    placeProp('street_lamp_cyan', pctX(53.1), pctY(57.6), { colW: 8, colH: 6, safeGuard: true, tightBox: true });

    placeProp('stadium', pctX(52.8), pctY(63.2), { colW: 196, colH: 56, colDy: -2, label: '小马谷综合体育场' });
    placeProp('banner_pole_blue', pctX(50.2), pctY(65.0), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
    placeProp('banner_pole_gold', pctX(55.4), pctY(65.0), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
    placeBench(pctX(57.2), pctY(61.6));
    placeBench(pctX(57.0), pctY(64.9));

    placeProp('clock_tower', pctX(68), pctY(57), { colW: 60, colH: 32, colDy: -2, label: '东岸钟楼' });
    placeProp('flower_patch', pctX(67.1), pctY(57.5), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(68.9), pctY(57.5), { decal: true, noCollide: true });
    placeProp('ponyville_dam', pctX(60), pctY(5), { colW: 150, colH: 34, label: '小马谷水坝' });
    // Northern Dam Overlook carved stone steps & low flanking pillars!
    placeProp('stone_steps_h', pctX(58.5), pctY(8.4), { decal: true, noCollide: true });
    placeProp('stone_pillar_low', pctX(58.5) - 28, pctY(8.4), { colW: 12, colH: 10, safeGuard: true, tightBox: true });
    placeProp('stone_pillar_low', pctX(58.5) + 26, pctY(8.4), { colW: 12, colH: 10, safeGuard: true, tightBox: true });
    placeProp('zecora_hut', pctX(91), pctY(76), { colW: 96, colH: 44, colDy: -3, label: '泽可拉的草药小屋' });
    placeProp('ground_lantern', pctX(89.5), pctY(76.8), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(92.4), pctY(77.4), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
    placeProp('poison_joke', pctX(88.2), pctY(77.6), { decal: true, noCollide: true, label: '蓝毒玩笑花丛' });
    placeProp('poison_joke', pctX(92.6), pctY(78.6), { decal: true, noCollide: true, label: '蓝毒玩笑花丛' });
    placeProp('mushroom_cluster', pctX(89.2), pctY(76.4), { decal: true, noCollide: true });
    placeProp('mushroom_cluster', pctX(92.8), pctY(76.8), { decal: true, noCollide: true });
    placeProp('rock_cluster', pctX(88.6), pctY(75.8), { colW: 24, colH: 12, safeGuard: true, tightBox: true });

    // 10 Vibrant Market Stalls + Festive Pennant Bunting Arches (aligned perpendicular to road flow!)
    // East-West roads use vertical bunting_arch_v; North-South roads use horizontal bunting_arch!
    placeArchway('bunting_arch_v', pctX(53.0), pctY(50.3), { pillarSpan: 14, ghostPosts: true }); // Town Square East E-W entrance (posts straddle road edges!)
    placeArchway('bunting_arch',   pctX(47.3), pctY(56.6), { pillarSpan: 42, ghostPosts: true }); // Town Square South Boulevard entrance
    placeArchway('bunting_arch_v', pctX(64.2), pctY(50.0), { pillarSpan: 14, ghostPosts: true }); // East Bank Stone Bridge E-W entrance
    placeArchway('bunting_arch_v', pctX(40.6), pctY(52.5), { pillarSpan: 14, ghostPosts: true }); // Town Square West E-W entrance (posts straddle road edges!)

    const stalls = [
      // Bustling Town Square NE Market Fair — 5 distinct showcase stalls (featuring Quill & Ink Stall upfront!)
      ['stall_apples',   53.0, 46.0],
      ['stall_quills',   54.9, 46.6],
      ['stall_flowers',  56.8, 45.9],
      ['stall_lanterns', 58.6, 46.5],
      ['stall_bakery',   56.0, 43.9],
      // Additional Upper NE Market Fair Stalls (all 15 unique stalls restored — ZERO road clutter!)
      ['stall_carrots',  50.8, 44.2],
      ['stall_honey',    51.5, 41.4],
      ['stall_books',    54.4, 41.6],
      // Town Square Plaza edge & Market Tavern corner stalls (plaza perimeter, wide open center!)
      ['stall_tea',      44.5, 54.2],
      ['stall_pottery',  49.4, 54.0],
      ['stall_ribbons',  53.6, 51.6],
      // East Bank Stone Bridge Market — cleanly WEST of Riverside Walk & flanking Stone Bridge road!
      ['stall_cheese',   64.4, 46.1],
      ['stall_crystals', 66.0, 46.1],
      ['stall_music',    64.8, 51.8],
      ['stall_toys',     66.6, 51.8]
    ];
    for (const [sk, sx, sy] of stalls) {
      // Walk-in market booths: ONLY the front counter bar blocks, leaving behind-counter space open for shopkeepers!
      placeProp(sk, pctX(sx), pctY(sy), { colW: 54, colH: 10, colDy: 4, safeGuard: true, tightBox: true });
    }

    // Lively Staggered Conical Circus-Style Market Tents around Upper & Lower Market Fair + Riverbanks!
    const marketTents = [
      // Upper NE Market Fair back-row staggered tents (dry lawn well west of river & clear of cottage path!)
      ['tent_stripe_blue',    54.6, 44.1],
      ['tent_diamond_coral',  57.7, 43.8],
      ['tent_checker_purple', 59.1, 44.8],
      // Upper Market Fair extra tent (cleanly off diagonal road!)
      ['tent_stripe_gold',    52.8, 40.6],
      // East Bank Riverside Market Tents
      ['tent_checker_purple', 64.4, 54.8],
      ['tent_diamond_coral',  64.2, 57.2],
      ['tent_stripe_blue',    65.5, 56.2],
      // Town Square South-West Fair Tent
      ['tent_stripe_gold',    44.8, 56.8]
    ];
    for (const [tk, tx, ty] of marketTents) {
      placeProp(tk, pctX(tx), pctY(ty), { colW: 42, colH: 18, safeGuard: true, tightBox: true });
    }

    // Scenic East Bank Riverside Park Octagonal Social Gazebo + Ring of 6 Sittable Plump Cushions!
    const gzX = pctX(69.8), gzY = pctY(36.2);
    const gazebo = placeProp('town_gazebo', gzX, gzY, {
      noCollide: true,
      sortY: gzY - 30,
      onlyIfOverhead: true,
      label: '河畔凉亭',
      reserveBox: { x: gzX - 74, y: gzY - 78, w: 148, h: 124 }
    });
    if (gazebo) {
      // Small corner post colliders only — wide open walkable interior & 4-way park entrances!
      for (const [px, py, tag] of [
        [-40, -34, 'gazebo_nw'], [32, -34, 'gazebo_ne'],
        [-40, -6,  'gazebo_sw'], [32, -6,  'gazebo_se']
      ]) {
        addCollider(gzX + px, gzY + py, 8, 8, tag);
      }
    }
    if (placeRoundCushion) {
      const cushionKeys = [
        'round_cushion_rose', 'round_cushion_gold', 'round_cushion_sky',
        'round_cushion_mint', 'round_cushion_rose', 'round_cushion_sky'
      ];
      const cushionAngles = [-Math.PI / 6, Math.PI / 6, Math.PI / 2, (5 * Math.PI) / 6, (7 * Math.PI) / 6, -Math.PI / 2];
      for (let ci = 0; ci < cushionKeys.length; ci++) {
        const ang = cushionAngles[ci];
        const cx = Math.round(gzX + Math.cos(ang) * 60);
        const cy = Math.round(gzY - 12 + Math.sin(ang) * 38);
        placeRoundCushion(cushionKeys[ci], cx, cy);
      }
    }
    placeProp('ground_lantern', gzX - 54, gzY + 24, { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', gzX + 54, gzY + 24, { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    // Purpose-clustered produce crates, barrels, rustic mini-yard fences, flower accents & warm market lanterns!
    placeProp('wood_crate', pctX(54.3), pctY(46.2), { colW: 20, colH: 10, safeGuard: true, tightBox: true });
    placeProp('cider_barrel', pctX(56.2), pctY(46.1), { colW: 16, colH: 10, safeGuard: true, tightBox: true });
    placeProp('wood_crate', pctX(50.2), pctY(52.6), { colW: 20, colH: 10, safeGuard: true, tightBox: true });
    placeProp('cider_barrel', pctX(65.2), pctY(45.9), { colW: 16, colH: 10, safeGuard: true, tightBox: true });
    placeProp('wood_crate', pctX(67.4), pctY(51.6), { colW: 20, colH: 10, safeGuard: true, tightBox: true });
    placeProp('wood_fence_h', pctX(65.1), pctY(44.8), { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    // Pony Town Marketplace themed mini-yard framing (flowers beside floral booth, warm ground lanterns, rustic picket border!)
    placeProp('ground_lantern', pctX(53.9), pctY(46.7), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(57.7), pctY(46.6), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(55.2), pctY(44.3), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('ground_lantern', pctX(54.5), pctY(51.6), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('street_lamp_coral', pctX(52.1), pctY(45.6), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    placeProp('picket_fence_h', pctX(56.9), pctY(44.7), { colW: 52, colH: 10, safeGuard: true, tightBox: true });
    placeProp('flower_patch', pctX(56.5), pctY(46.9), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(57.3), pctY(46.8), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(53.0), pctY(52.4), { decal: true, noCollide: true });
    placeProp('flower_patch', pctX(54.2), pctY(52.4), { decal: true, noCollide: true });
    placeProp('wood_crate', pctX(52.7), pctY(51.8), { colW: 20, colH: 10, safeGuard: true, tightBox: true });

    // Town Square & Street Benches (Placed strictly along outer cobblestone rims — ZERO interference with plaza foot-traffic lines!)
    placeBench(pctX(49.2), pctY(58.6));            // Grassy verge beside Poker Club entrance
    placeBenchV(pctX(41.4), pctY(49.4), 'right');  // Town Square NW cobblestone rim facing into Plaza
    placeBenchV(pctX(52.2), pctY(47.4), 'left');   // Town Square NE cobblestone rim facing into Plaza
    placeBenchV(pctX(46.2), pctY(63.2), 'right'); // South Boulevard grassy verge facing into street
    placeBenchV(pctX(61.4), pctY(36.4), 'right'); // West Riverbank promenade facing River
    placeBenchV(pctX(68.0), pctY(36.4), 'right'); // East Bank Riverside Park verge facing Gazebo (clears cottage!)
    placeBenchV(pctX(66.5), pctY(57.6), 'right'); // Clock Tower pocket plaza West edge (clears south road!)
    placeBenchV(pctX(69.5), pctY(57.6), 'left');  // Clock Tower pocket plaza East edge (clears south road!)
    placeBench(pctX(64.5), pctY(25.2));
    placeBench(pctX(53.0), pctY(44.5));
    placeBench(pctX(69.8), pctY(44.6));
    placeBench(pctX(45.6), pctY(60.4));

    const lamps = [
      [43.4, 47.4, 'street_lamp_cyan'],    [50.4, 47.4, 'street_lamp_coral'],
      [43.8, 53.2, 'street_lamp_emerald'], [50.4, 53.4, 'street_lamp_cyan'],
      [59.8, 46.6, 'street_lamp'],         [63.4, 46.6, 'street_lamp_emerald'],
      [59.5, 25.8, 'street_lamp'],         [63.3, 25.6, 'street_lamp_cyan'],
      [59.6, 58.6, 'street_lamp'],         [63.4, 58.8, 'street_lamp_coral'],
      [47.2, 61.6, 'street_lamp'],         [31.0, 50.4, 'street_lamp'],
      [66.6, 56.2, 'street_lamp_cyan'],    [69.4, 56.2, 'street_lamp_coral'],
      [35.4, 50.4, 'street_lamp'],         [48.2, 41.2, 'street_lamp_emerald'],
      [69.8, 28.4, 'street_lamp'],         [74.4, 42.6, 'street_lamp_emerald'],
      [71.5, 63.8, 'street_lamp'],         [41.0, 68.0, 'street_lamp'],
      [55.6, 73.2, 'street_lamp'],         [29.2, 29.4, 'street_lamp']
    ];
    for (const [lx, ly, lampKey] of lamps) {
      placeProp(lampKey || 'street_lamp', pctX(lx), pctY(ly), { colW: 8, colH: 6, safeGuard: true, tightBox: true });
    }

    const signs = [
      [29.6, 50.4, [['saa_barn', 28, 52], ['town_hall', 35, 52], ['cloudominium']]],
      [49.4, 45.2, [['golden_oak', 50.5, 39], ['town_hall'], ['main_stone_bridge', 52, 49]]],
      [58.0, 28.6, [['golden_oak', 56.8, 35.4], ['train_station', 53, 27], ['library_north_bridge', 60, 27]]],
      [64.0, 49.8, [['main_stone_bridge'], ['town_hall', 61, 48], ['fluttershy_cottage', 68.4, 49]]],
      [71.4, 61.6, [['south_town_bridge', 66.5, 60], ['fluttershy_bridge'], ['fluttershy_cottage', 73, 63]]],
      [83.6, 69.2, [['fluttershy_cottage'], ['zecora_hut', 86.5, 75]]],
      [51.4, 24.4, [['train_station'], ['ponyville_dam', 55.6, 17.3], ['golden_oak'], ['library_north_bridge', 53, 27]]],
      [44.6, 65.8, [['town_hall', 48.2, 63.4], ['schoolhouse', 42, 69.5], ['carousel']]],
      [32.2, 75.8, [['cmc_clubhouse', 23.5, 81.5], ['schoolhouse'], ['saa_barn']]],
      [73.2, 23.2, [['whitetail'], ['library_north_bridge', 68, 27], ['golden_oak', 68, 27]]],
      [26.2, 27.6, [['cloudominium'], ['hospital', 30.5, 29], ['saa_barn']]],
      [57.2, 63.6, [['sugarcube', 58.0, 72.0], ['south_town_bridge', 59.5, 60.5], ['carousel', 54.6, 77.6]]]
    ];
    for (const [sx, sy, destinations] of signs) {
      const sign = placeProp('signpost', pctX(sx), pctY(sy), { colW: 10, colH: 8, safeGuard: true, tightBox: true });
      if (sign) signposts.push(Object.assign(sign, { destinations }));
    }
    placeProp('well_stone', pctX(69.4), pctY(42.0), { colW: 28, colH: 16, safeGuard: true, tightBox: true });
    placeProp('well_stone', pctX(33.2), pctY(62.8), { colW: 28, colH: 16, safeGuard: true, tightBox: true });
    placeProp('well_stone', pctX(51.4), pctY(79.6), { colW: 28, colH: 16, safeGuard: true, tightBox: true });
  }

  return {
    placeLandmarkYards
  };
})();
