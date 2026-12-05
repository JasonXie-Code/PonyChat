(function (global) {
  'use strict';

  const { SEASONS, normalizeSeason } = PonyvilleSpriteTools;
  const { buildGoldenOakLibrary, buildSugarcubeCorner, buildCarouselBoutique } = PonyvilleLandmarkHomes;
  const {
    buildRedBarn, buildFarmhouse, buildSilo, buildSAAGate, buildFluttershyCottage,
    buildCloudHouse
  } = PonyvilleFarmHomes;
  const {
    buildTownHall, buildFountain, buildSchoolhouse, buildHospital, buildDaySpa,
    buildClockTower
  } = PonyvilleCivicBuildings;
  const {
    buildTrainStation, buildFriendshipExpress, buildPonyvilleDam, buildWoodBridgeH,
    buildStoneBridgeH
  } = PonyvilleTransportSprites;
  const {
    buildCottageTudorCream, buildCottageTudorPeach, buildCottageTudorBlue,
    buildCottageTudorLavender, buildCottageTudorMint, buildCottageBakeryBrown,
    buildCottageRoseGable, buildCottageTealBell, buildCottageAmberLoft,
    buildCottageLilacBay, buildCottageSageVine, buildCottageSunStucco,
    buildCottageCobbleMill, buildCottagePeriwinkleArch
  } = PonyvilleCottages;
  const { buildWoodlandBush, buildForestShrub, buildForestFern } = PonyvilleGardenSprites;
  const {
    buildSpecialtyShop, buildCMCClubhouse, buildZecoraHut, buildMarketStall,
    buildTreeVariant, buildFluttershyCoop, buildCloudMeadowPicnic, buildLeafPile,
    buildMarketTent, buildBannerPole, buildNoticeBoard, buildCiderPress,
    buildCmcScooterRamp, buildPoisonJoke, buildCloudPortalPad
  } = PonyvilleNeighborhoodSprites;
  const {
    buildCafeUmbrellaTable, buildCafeStool, buildAppleCart, buildHayBale,
    buildCiderBarrel, buildPicketFenceH, buildPicketFenceV, buildBenchClassic,
    buildStreetLamp, buildGroundLantern, buildSignpost, buildFlowerPatch,
    buildBushHedge, buildMushroomTable, buildWellStone, buildTownGazebo,
    buildRoundCushion, buildWoodPierH, buildWoodPierV, buildWoodRowboat,
    buildStoneStepsH, buildStonePillarLow, buildCampfire
  } = PonyvilleStreetFurniture;

  // =========================================================================
  // FOUR-SEASON REGISTRY & `${key}|${season}` SPRITE CACHE
  // =========================================================================
  const BUILDERS = {
    // ALL SIX MANE 6 HERO HOMES (Strictly S1–S3: Golden Oak Library, NO Castle of Friendship!)
    golden_oak: (s) => buildGoldenOakLibrary(s),
    sugarcube: (s) => buildSugarcubeCorner(s),
    carousel: (s) => buildCarouselBoutique(s),
    saa_barn: (s) => buildRedBarn(s),
    saa_farmhouse: (s) => buildFarmhouse(s),
    saa_silo: (s) => buildSilo(s),
    saa_gate: (s) => buildSAAGate(s),
    fluttershy_cottage: (s) => buildFluttershyCottage(s),
    cloudominium: (s) => buildCloudHouse(s),

    // ALL CANONICAL S1–S3 TOWN LANDMARKS!
    town_hall: (s) => buildTownHall(s),
    town_fountain: (s) => buildFountain(s),
    train_station: (s) => buildTrainStation(s),
    friendship_express: (s) => buildFriendshipExpress(s),
    schoolhouse: (s) => buildSchoolhouse(s),
    hospital: (s) => buildHospital(s),
    day_spa: (s) => buildDaySpa(s),
    clock_tower: (s) => buildClockTower(s),
    cmc_clubhouse: (s) => buildCMCClubhouse(s),
    zecora_hut: (s) => buildZecoraHut(s),
    ponyville_dam: (s) => buildPonyvilleDam(s),
    fluttershy_coop: (s) => buildFluttershyCoop(s),
    cloud_meadow_picnic: (s) => buildCloudMeadowPicnic(s),
    cloud_meadow_mailbox: (s) => get('cloud_meadow_picnic', s).mailbox,

    // S1–S3 Specialty Shops (Upgraded Pony Town Pixel Craft!)
    joke_shop: (s) => buildSpecialtyShop('joke_shop', s),
    cafe_hay: (s) => buildSpecialtyShop('cafe_hay', s),
    quills_sofas: (s) => buildSpecialtyShop('quills_sofas', s),
    barnyard: (s) => buildSpecialtyShop('barnyard', s),
    bowling_alley: (s) => buildSpecialtyShop('bowling_alley', s),
    tavern: (s) => buildSpecialtyShop('tavern', s),
    poker_club: (s) => buildSpecialtyShop('poker_club', s),
    chess_club: (s) => buildSpecialtyShop('chess_club', s),
    stadium: (s) => buildSpecialtyShop('stadium', s),

    // 14 Distinct Pony Town-Quality Ponyville Residential Cottages!
    tudor_cream: (s) => buildCottageTudorCream(s),
    tudor_peach: (s) => buildCottageTudorPeach(s),
    tudor_blue: (s) => buildCottageTudorBlue(s),
    tudor_lavender: (s) => buildCottageTudorLavender(s),
    tudor_mint: (s) => buildCottageTudorMint(s),
    cottage_bakery_brown: (s) => buildCottageBakeryBrown(s),
    cottage_rose_gable: (s) => buildCottageRoseGable(s),
    cottage_teal_bell: (s) => buildCottageTealBell(s),
    cottage_amber_loft: (s) => buildCottageAmberLoft(s),
    cottage_lilac_bay: (s) => buildCottageLilacBay(s),
    cottage_sage_vine: (s) => buildCottageSageVine(s),
    cottage_sun_stucco: (s) => buildCottageSunStucco(s),
    cottage_cobble_mill: (s) => buildCottageCobbleMill(s),
    cottage_periwinkle_arch: (s) => buildCottagePeriwinkleArch(s),

    // 15 Unique Themed Market Stalls (every stall on the Ponyville map is distinct!)
    stall_apples:   (s) => buildMarketStall('apples', s),
    stall_quills:   (s) => buildMarketStall('quills', s),
    stall_flowers:  (s) => buildMarketStall('flowers', s),
    stall_lanterns: (s) => buildMarketStall('lanterns', s),
    stall_bakery:   (s) => buildMarketStall('bakery', s),
    stall_carrots:  (s) => buildMarketStall('carrots', s),
    stall_honey:    (s) => buildMarketStall('honey', s),
    stall_ribbons:  (s) => buildMarketStall('ribbons', s),
    stall_books:    (s) => buildMarketStall('books', s),
    stall_tea:      (s) => buildMarketStall('tea', s),
    stall_pottery:  (s) => buildMarketStall('pottery', s),
    stall_cheese:   (s) => buildMarketStall('cheese', s),
    stall_crystals: (s) => buildMarketStall('crystals', s),
    stall_music:    (s) => buildMarketStall('music', s),
    stall_toys:     (s) => buildMarketStall('toys', s),
    // Legacy aliases preserved for backward compatibility
    stall_red:    (s) => buildMarketStall('#e6495c', s),
    stall_blue:   (s) => buildMarketStall('#4da6ff', s),
    stall_green:  (s) => buildMarketStall('#52b768', s),
    stall_purple: (s) => buildMarketStall('#a663cc', s),

    // Canon Ponyville Circus-Style Market Tents, Plaza Banner Poles & Landmark Micro-Scene Props!
    tent_diamond_coral: (s) => buildMarketTent('diamond_coral', s),
    tent_stripe_gold: (s) => buildMarketTent('stripe_gold', s),
    tent_checker_purple: (s) => buildMarketTent('checker_purple', s),
    tent_stripe_blue: (s) => buildMarketTent('stripe_blue', s),
    banner_pole_coral: (s) => buildBannerPole('coral', s),
    banner_pole_blue: (s) => buildBannerPole('blue', s),
    banner_pole_gold: (s) => buildBannerPole('gold', s),
    notice_board: (s) => buildNoticeBoard(s),
    cider_press: (s) => buildCiderPress(s),
    cmc_scooter_ramp: (s) => buildCmcScooterRamp(s),
    poison_joke: (s) => buildPoisonJoke(s),
    cloud_portal_pad: (s) => buildCloudPortalPad(s),

    // 1:1 Logical Pixel Yard, Farm, Bridge & Street Props!
    cafe_umbrella_table: (s) => buildCafeUmbrellaTable(s),
    cafe_stool: buildCafeStool,
    apple_cart: (s) => buildAppleCart(s),
    hay_bale: (s) => buildHayBale(s),
    cider_barrel: (s) => buildCiderBarrel(s),
    picket_fence_h: (s) => buildPicketFenceH(s),
    picket_fence_v: (s) => buildPicketFenceV(s),
    wood_bridge_h: (s) => buildWoodBridgeH(s, 154),
    wood_bridge_h_south_rail: (s) => get('wood_bridge_h', s).southRail,
    wood_bridge_sm_h: (s) => buildWoodBridgeH(s, 116),
    wood_bridge_sm_h_south_rail: (s) => get('wood_bridge_sm_h', s).southRail,
    stone_bridge_h: (s) => buildStoneBridgeH(s),
    stone_bridge_h_south_rail: (s) => get('stone_bridge_h', s).southRail,
    bench_classic: (s) => buildBenchClassic(s),
    street_lamp: (s) => buildStreetLamp(s),
    street_lamp_cyan: (s) => buildStreetLamp(s, 'cyan'),
    street_lamp_emerald: (s) => buildStreetLamp(s, 'emerald'),
    street_lamp_coral: (s) => buildStreetLamp(s, 'coral'),
    ground_lantern: (s) => buildGroundLantern(s),
    signpost: (s) => buildSignpost(s),
    flower_patch: (s) => buildFlowerPatch(s),
    bush_hedge: (s) => buildBushHedge(s),
    bush_woodland: buildWoodlandBush,
    bush_thicket: (s) => buildForestShrub(s, true),
    bush_bramble: (s) => buildForestShrub(s, false),
    bush_fern: buildForestFern,
    mushroom_table: (s) => buildMushroomTable(s),
    well_stone: (s) => buildWellStone(s),
    town_gazebo: (s) => buildTownGazebo(s),
    round_cushion_rose: () => buildRoundCushion('#e65c8a', '#ff9ec0', '#a33258'),
    round_cushion_gold: () => buildRoundCushion('#edb43b', '#ffe380', '#ad7918'),
    round_cushion_sky: () => buildRoundCushion('#52b4e8', '#9ee6ff', '#2b77ab'),
    round_cushion_mint: () => buildRoundCushion('#54c48c', '#9ef0c4', '#2c855a'),
    wood_pier_h: (s) => buildWoodPierH(s),
    wood_pier_v: (s) => buildWoodPierV(s),
    wood_rowboat: (s) => buildWoodRowboat(s),
    stone_steps_h: (s) => buildStoneStepsH(s),
    stone_pillar_low: (s) => buildStonePillarLow(s),
    campfire_lit: (s) => buildCampfire(true, s),
    campfire_unlit: (s) => buildCampfire(false, s),
    leaf_pile: (s) => buildLeafPile(s),

    // Biome & Four-Season Trees (Three-Tier Sizes: Compact 'sm', Standard 'md', Mature 'lg'!)
    tree_green: (s) => buildTreeVariant('green', s, 11, 'md'),
    tree_blossom: (s) => buildTreeVariant('blossom', s, 17, 'md'),
    tree_blossom_white: (s) => buildTreeVariant('blossom_white', s, 29, 'md'),
    // Apple trees with size-matched varied apple counts from 3 to 12!
    tree_apple_sm: (s) => buildTreeVariant('apple', s, 123, 'sm', 3),
    tree_apple_sm_b: (s) => buildTreeVariant('apple', s, 127, 'sm', 5),
    tree_apple: (s) => buildTreeVariant('apple', s, 23, 'md', 6),
    tree_apple_b: (s) => buildTreeVariant('apple', s, 27, 'md', 8),
    tree_apple_lg: (s) => buildTreeVariant('apple', s, 223, 'lg', 10),
    tree_apple_lg_b: (s) => buildTreeVariant('apple', s, 229, 'lg', 12),
    tree_whitetail: (s) => buildTreeVariant('whitetail', s, 37, 'md'),
    tree_everfree: (s) => buildTreeVariant('everfree', s, 53, 'md'),
    tree_green_sm: (s) => buildTreeVariant('green', s, 111, 'sm'),
    tree_blossom_sm: (s) => buildTreeVariant('blossom', s, 117, 'sm'),
    tree_blossom_white_sm: (s) => buildTreeVariant('blossom_white', s, 129, 'sm'),
    tree_whitetail_sm: (s) => buildTreeVariant('whitetail', s, 137, 'sm'),
    tree_everfree_sm: (s) => buildTreeVariant('everfree', s, 153, 'sm'),
    tree_green_lg: (s) => buildTreeVariant('green', s, 211, 'lg'),
    tree_blossom_lg: (s) => buildTreeVariant('blossom', s, 217, 'lg'),
    tree_whitetail_lg: (s) => buildTreeVariant('whitetail', s, 237, 'lg')
  };

  const KEYS = Object.keys(BUILDERS);
  const _spriteCache = Object.create(null);

  function get(key, seasonArg) {
    if (!key) return null;
    const fn = BUILDERS[key];
    if (!fn) return null;
    const season = normalizeSeason(seasonArg);
    const ck = `${key}|${season}`;
    let sp = _spriteCache[ck];
    if (!sp) {
      sp = fn(season);
      _spriteCache[ck] = sp;
    }
    return sp;
  }

  function getBuilding(key, seasonArg) {
    return get(key, seasonArg);
  }

  function createPonyvilleBuildings(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const out = {};
    for (let i = 0; i < KEYS.length; i++) {
      const k = KEYS[i];
      out[k] = get(k, season);
    }
    return out;
  }

  function clearCache() {
    for (const k in _spriteCache) delete _spriteCache[k];
  }

  global.PonyvilleBuildings = {
    SEASONS,
    KEYS,
    normalizeSeason,
    get,
    getBuilding,
    createPonyvilleBuildings,
    clearCache
  };
})(window);
