(function (global) {
  'use strict';

  // =========================================================================
  // 1:1 PONY TOWN EXACT PIXEL SPRITE ENGINE (64x64 unified canvas)
  // Pixel-for-pixel verified (0-diff!) against official Pony Town base model,
  // Classic Cyan Pony, Twilight Sparkle, and Pinkie Pie!
  // Unified coordinate anchors on 64x64:
  //   - Base model origin (39x46): ox = 16, oy = 15  (near hoof bottom y = 58!)
  //   - Left-eye top-left 'B':     (21, 21)
  //   - Shadow center:             x = 35, y = 58
  // =========================================================================

  const W = 64;
  const H = 64;
  const CENTER_X = 35; // visual horizontal center of base body (x: 16..54)
  const GROUND_Y = 58; // bottom row of near hooves

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function hexToRgb(hex) {
    const clean = (hex || '#1fbdee').replace('#', '');
    const n = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  }

  function mulHex(hex, factor) {
    const { r, g, b } = hexToRgb(hex);
    return rgbToHex(r * factor, g * factor, b * factor);
  }

  function mixHex(a, b, t) {
    const ca = hexToRgb(a), cb = hexToRgb(b);
    return rgbToHex(ca.r + (cb.r - ca.r) * t, ca.g + (cb.g - ca.g) * t, ca.b + (cb.b - ca.b) * t);
  }

  function makePTOutline(hex, darkFactor) {
    const { r, g, b } = hexToRgb(hex);
    const avg = (r + g + b) / 3;
    const sr = clamp(avg + (r - avg) * 1.28, 0, 255);
    const sg = clamp(avg + (g - avg) * 1.25, 0, 255);
    const sb = clamp(avg + (b - avg) * 1.32, 0, 255);
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const f = luma > 0.82 ? darkFactor * 0.82 : darkFactor;
    return rgbToHex(sr * f, sg * f, sb * f);
  }

  function buildPTPalette(cfg) {
    const coat = cfg.coat || '#1fbdee';
    const coatS = cfg.coatShade || mulHex(coat, 0.80);
    const coatO = cfg.coatOutline || makePTOutline(coat, 0.42);
    const coatD = cfg.coatFarOutline || mulHex(coatO, 0.80);

    const mane = cfg.mane || '#6ee1e4';
    const maneS = cfg.maneShade || mulHex(mane, 0.80);
    const maneO = cfg.maneOutline || makePTOutline(mane, 0.40);

    const mane2 = cfg.mane2 || mane;
    const mane2S = cfg.mane2Shade || mulHex(mane2, 0.80);
    const mane2O = cfg.mane2Outline || makePTOutline(mane2, 0.48);

    const mane3 = cfg.mane3 || mane2;
    const mane3S = cfg.mane3Shade || mulHex(mane3, 0.80);
    const mane3O = cfg.mane3Outline || makePTOutline(mane3, 0.45);

    const mane4 = cfg.mane4 || mane;
    const mane4S = cfg.mane4Shade || mulHex(mane4, 0.80);
    const mane4O = cfg.mane4Outline || makePTOutline(mane4, 0.45);

    const mane5 = cfg.mane5 || mane2;
    const mane5S = cfg.mane5Shade || mulHex(mane5, 0.80);
    const mane5O = cfg.mane5Outline || makePTOutline(mane5, 0.45);

    const mane6 = cfg.mane6 || mane3;
    const mane6S = cfg.mane6Shade || mulHex(mane6, 0.80);
    const mane6O = cfg.mane6Outline || makePTOutline(mane6, 0.45);

    const eye = cfg.eye || '#215571';

    const horn = cfg.horn || coat;
    const hornS = mulHex(horn, 0.82);
    const hornO = makePTOutline(horn, 0.42);

    const scarf = cfg.scarfColor || '#e0485c';
    const scarfS = mulHex(scarf, 0.78);
    const scarfO = makePTOutline(scarf, 0.40);
    const scarfY = cfg.scarfStripe || '#ffe384';
    const scarfYS = mulHex(scarfY, 0.82);

    const hatCol = cfg.hatColor || cfg.hat || cfg.bow || cfg.tiara || cfg.regalia || cfg.headband || '#ca9a56';
    const hatS = cfg.hatShade || cfg.bowShade || cfg.tiaraShade || cfg.regaliaShade || mulHex(hatCol, 0.80);
    const hatO = cfg.hatOutline || cfg.bowOutline || cfg.tiaraOutline || cfg.regaliaOutline || cfg.headbandOutline || makePTOutline(hatCol, 0.44);

    const outCol = cfg.outfitColor || cfg.cloak || cfg.dress || cfg.yoke || cfg.regalia || cfg.jewelry || '#9c82da';
    const outS = cfg.outfitShade || cfg.cloakShade || cfg.dressShade || cfg.yokeShade || cfg.regaliaShade || cfg.jewelryShade || mulHex(outCol, 0.78);
    const outO = cfg.outfitOutline || cfg.cloakOutline || cfg.dressOutline || cfg.yokeOutline || cfg.regaliaOutline || cfg.jewelryOutline || makePTOutline(outCol, 0.44);

    const fetCol = cfg.fetlocks || '#fff8ac';
    const fetS = cfg.fetlocksShade || mulHex(fetCol, 0.85);
    const fetO = cfg.fetlocksOutline || makePTOutline(fetCol, 0.50);

    return {
      // Coat tokens
      'c': coat,
      's': coatS,
      'z': mulHex(coat, 0.64),
      'o': coatO,
      'd': coatD,
      'b': mixHex(coat, '#ff6ea8', 0.42),

      // Eyes (Exact Pony Town bold black rim + white sclera + iris)
      'B': '#000000',
      'W': cfg.eyeSclera || '#ffffff',
      'I': eye,
      'N': cfg.eyeshadow || cfg.glassesLens || '#b8e1f0',

      // Mane & Tail tokens (up to 6 independent rainbow/aurora bands!)
      'M': mane,
      'S': maneS,
      'O': maneO,
      '2': mane2,
      '4': mane2S,
      '9': mane2O,
      '6': mane3,
      '7': mane3S,
      '8': mane3O,
      '!': mane4,
      '@': mane4S,
      '~': mane4O,
      '#': mane5,
      '$': mane5S,
      '_': mane5O,
      '%': mane6,
      '^': mane6S,
      '&': mane6O,

      // Twilight / Unicorn magic glow & sparkles
      'P': cfg.magicColor || '#ff30bd',
      'p': cfg.magicLight || '#ff69df',

      // Generic horn (non-glowing fallback)
      'u': horn,
      'U': mixHex(horn, '#ffffff', 0.35),
      'v': hornO,
      'w': hornS,

      // Open happy mouth accents (Pinkie Pie style!)
      'm': '#be1e78',
      'n': '#f07337',
      // Exact Official Pony Town Laughing Mouth (Ref 5: deep burgundy interior + warm coral-pink tongue)
      'a': '#721a46',
      'A': '#f49e4b',

      // Winter Scarf
      'r': scarf,
      'q': scarfS,
      'Q': scarfO,
      'y': scarfY,
      'Y': scarfYS,

      // Hats / Headwear / Crowns / Bows / Tiaras / Headbands
      'H': hatCol,
      'h': hatS,
      'D': hatO,

      // Outfits / Cloaks / Dresses / Yoke / Royal Regalia / Gold Jewelry
      'F': outCol,
      'f': outS,
      'Z': outO,

      // Accent gems, hair ties, stars, glasses, freckles, stripes, hooves, fetlocks
      'J': cfg.accentColor || cfg.claspGem || cfg.regaliaGem || cfg.bandButton || cfg.hairTie || cfg.ribbon || cfg.starYellow || '#ec3f41',
      'L': cfg.accentColor2 || cfg.starCyan || cfg.yokePost || cfg.necklace || cfg.jewelryHi || cfg.regaliaAccent || '#ffffff',
      'T': cfg.glassesFrame || cfg.freckles || cfg.stripes || '#ffffff',
      'X': cfg.belt || cfg.hooves || cfg.stripesDark || cfg.glassesOutline || '#3b4144',
      'E': fetCol,
      'e': fetS,
      'V': fetO,

      // Cutie marks (up to 4 colors!)
      'k': cfg.markColor1 || '#7dcdf0',
      'K': cfg.markColor2 || '#beb978',
      'j': cfg.markColor3 || '#faf5aa',
      'l': cfg.markColor4 || '#f6b8d2',

      // Flat Pony Town ground shadow
      'g': 'rgba(130, 146, 168, 0.45)'
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

  function drawGrid(ctx, grid, ox, oy, pal) {
    if (!grid || !grid.length) return;
    for (let y = 0; y < grid.length; y++) {
      const row = grid[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = pal[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  // =========================================================================
  // 0-DIFF VERIFIED PONY TOWN BASE BODY (39x46 anchored at ox=16, oy=15 on 64x64)
  // =========================================================================

  // --- FLAT OVAL GROUND SHADOW (ox = 16, oy = 54) ---
  const SHADOW_STAND = [
    '.................ggggggggggggggg.......',
    '...ggggggggggggggggggggggggggggggggg...',
    '.ggggggggggggggggggggggggggggggggggggg.',
    'ggggggggggggggggggggggggggggggggggggggg',
    '.ggggggggggggggggggggggggggggggggggggg.',
    '...ggggggggggggggggggggggggggggggggg...',
    '.......ggggggggggggggggggggggggg.......'
  ];

  // --- INTERMEDIATE LYING GROUND SHADOW (ox = 15, oy = 55 -> w=41, h=6) ---
  const SHADOW_LIE_MID = [
    '...ggggggggggggggggggggggggggggggggggg...',
    '.ggggggggggggggggggggggggggggggggggggggg.',
    'ggggggggggggggggggggggggggggggggggggggggg',
    '.ggggggggggggggggggggggggggggggggggggggg.',
    '...ggggggggggggggggggggggggggggggggggg...',
    '.......ggggggggggggggggggggggggggg.......'
  ];

  // --- EXACT 1:1 OFFICIAL LYING GROUND SHADOW (ox = 15, oy = 55 -> w=42, h=6) ---
  const SHADOW_LIE = [
    '...gggggggggggggggggggggggggggggggggggg...',
    '.gggggggggggggggggggggggggggggggggggggggg.',
    'gggggggggggggggggggggggggggggggggggggggggg',
    '.gggggggggggggggggggggggggggggggggggggggg.',
    '...gggggggggggggggggggggggggggggggggggg...',
    '.......gggggggggggggggggggggggggggg.......'
  ];

  // --- STANDING TORSO + NECK (ox = 24, oy = 32 -> exact base gy=17..31!) ---
  const BODY_STAND = [
    '..ooossso...............', // y=32 jaw-neck overlap
    '..ossscso...............', // y=33 base gy=18
    '..occccso...ooooo.......', // y=34 base gy=19
    '.occcccsooooccccco......', // y=35 base gy=20
    '.occcccsoscccccccco.....', // y=36 base gy=21
    '.occcccsscccccccccco....', // y=37 base gy=22
    'occccccsccccccccccco....', // y=38 base gy=23
    'occcccccccccccccccco....', // y=39 base gy=24
    'occcccccccccccccccco....', // y=40 base gy=25
    '.occccccccccccccccco....', // y=41 base gy=26
    '.ossccccccsocccccco.....', // y=42 base gy=27
    '.dosscccossocccccso.....', // y=43 base gy=28
    '.dsooccsosssoccccsoo....', // y=44 base gy=29
    '.dssoccsoooooocccccco...', // y=45 base gy=30
    '.dssoccso...dsoocccco...'  // y=46 base gy=31
  ];

  // Clean torso for Walk/Trot/Hop (exact Pony Town body with smooth rounded rump & chest!)
  const BODY_MOVE = [
    '..ooossso...............', // y=32
    '..ossscso...............', // y=33
    '..occccso...ooooo.......', // y=34
    '.occcccsooooccccco......', // y=35
    '.occcccsoscccccccco.....', // y=36
    '.occcccsscccccccccco....', // y=37
    'occccccsccccccccccco....', // y=38  left=24, right=43
    'occcccccccccccccccco....', // y=39  left=24, right=43
    'occcccccccccccccccco....', // y=40  left=24, right=43
    '.occccccccccccccccco....', // y=41  left=25, right=43
    '.osccccccccccccccco.....', // y=42  left=25, right=42 (smooth 1px curve!)
    '..osssccccccsccccso.....', // y=43  left=26, right=42 (joins smoothly into every hind leg!)
    '...ooossssssooccco......'  // y=44  left=27, right=41
  ];

  // --- EXACT 0-DIFF STANDING LEGS (Far legs end at y=57, Near legs end at y=58!) ---
  const LEG_FF_IDLE = {
    ox: 22, oy: 43, g: [
      '...do.',
      '...dso',
      '...dss',
      '...dss',
      '...dss',
      '..dsss',
      '..dss.',
      '..dss.',
      '..dss.',
      '.dsss.',
      '.dss..',
      '.dss..',
      'dsss..',
      'dss...',
      'ddd...'
    ]
  };

  const LEG_HF_IDLE = {
    ox: 36, oy: 46, g: [
      'dso..',
      '.dso.',
      '.dss.',
      '.dss.',
      '.dss.',
      '.dss.',
      '.dss.',
      '.dss.',
      '.dss.',
      'dsss.',
      'dss..',
      'ddd..'
    ]
  };

  const LEG_FN_IDLE = {
    ox: 25, oy: 45, g: [
      '...occso',
      '...occso',
      '...occso',
      '...occso',
      '..occcso',
      '..occcso',
      '..occcso',
      '..occcso',
      '.occccso',
      '.occccso',
      '.occccso',
      'occccsso',
      'occcsso.',
      'ooooooo.'
    ]
  };

  const LEG_HN_IDLE = {
    ox: 38, oy: 45, g: [
      'cccccco..',
      '.occcco..',
      '.occcco..',
      '..occcco.',
      '..occcco.',
      '..occcco.',
      '..occccso',
      '..occccso',
      '..occccso',
      '..occccso',
      '..occcsso',
      '.occccsso',
      '.occcssso',
      '.ooooooo.'
    ]
  };

  // =========================================================================
  // 6-FRAME HAND-PIXELED PONY TOWN TEMPLATE WALK / TROT LEGS
  // Smooth organic <=1px/row curvature from chest (x=25..31) & rump (x=37..42)!
  // Zero acute spikes, zero detached hip corners, full Pony Town leg thickness!
  // =========================================================================
  const LEG_FN_TROT = [
    // Frame 0: Smooth forward reach (hoof lifted 1px above ground at y=57)
    {
      ox: 20, oy: 43, g: [
        '......ccccso..', // y=43 (26..31) flush inside chest!
        '......occcso..', // y=44 (26..31)
        '.....occccso..', // y=45 (25..31)
        '.....occcso...', // y=46 (25..30)
        '....occccso...', // y=47 (24..30)
        '....occcso....', // y=48 (24..29)
        '...occccso....', // y=49 (23..29)
        '...occcso.....', // y=50 (23..28)
        '..occccso.....', // y=51 (22..28)
        '..occcso......', // y=52 (22..27)
        '.occccso......', // y=53 (21..27)
        'occccsso......', // y=54 (20..27)
        'occcsso.......', // y=55 (20..26)
        'ooooooo.......'  // y=56-57
      ]
    },
    // Frame 1: Forward contact (plants cleanly on y=58)
    {
      ox: 23, oy: 43, g: [
        '...ccccso..', // y=43 (26..31)
        '...occcso..', // y=44
        '...occcso..', // y=45
        '..occccso..', // y=46
        '..occcso...', // y=47
        '..occcso...', // y=48
        '.occccso...', // y=49
        '.occccso...', // y=50
        '.occcso....', // y=51
        '.occccso...', // y=52
        'occcccso...', // y=53
        'occccsso...', // y=54
        'occccsso...', // y=55
        'occcsso....', // y=56
        'ooooooo....'  // y=57-58
      ]
    },
    // Frame 2: Mid-stance support (matches exact base LEG_FN_IDLE!)
    {
      ox: 25, oy: 43, g: [
        '..ccccso.', // y=43 (27..32)
        '..occcso.', // y=44
        '...occso.', // y=45
        '...occso.', // y=46
        '...occso.', // y=47
        '..occcso.', // y=48
        '..occcso.', // y=49
        '..occcso.', // y=50
        '..occcso.', // y=51
        '.occccso.', // y=52
        '.occccso.', // y=53
        '.occccso.', // y=54
        'occccsso.', // y=55
        'occcsso..', // y=56
        'ooooooo..'  // y=57-58
      ]
    },
    // Frame 3: Smooth push-off backward under belly
    {
      ox: 26, oy: 43, g: [
        '.ccccso....', // y=43 (27..32)
        '.occcso....', // y=44
        '..occso....', // y=45
        '..occcso...', // y=46
        '..occcso...', // y=47
        '...occso...', // y=48
        '...occcso..', // y=49
        '...occcso..', // y=50
        '....occso..', // y=51
        '....occcso.', // y=52
        '....occcso.', // y=53
        '....occsso.', // y=54
        '....occsso.', // y=55
        '....oooooo.'  // y=56-57
      ]
    },
    // Frame 4: Gentle curved knee lift under chest (smooth <=1px/row!)
    {
      ox: 25, oy: 43, g: [
        '.ccccso...', // y=43 (26..31)
        '.occcso...', // y=44
        '.occcso...', // y=45
        '.occcso...', // y=46
        '..occcso..', // y=47
        '..occcso..', // y=48
        '...occcso.', // y=49
        '...occcso.', // y=50
        '...occcsso', // y=51
        '....occsso', // y=52
        '....oooooo'  // y=53-54
      ]
    },
    // Frame 5: Graceful forward swing (smooth <=1px/row, no bulging knee!)
    {
      ox: 23, oy: 43, g: [
        '...ccccso.', // y=43 (26..31)
        '..occccso.', // y=44 (25..31)
        '..occcso..', // y=45 (25..30)
        '.occccso..', // y=46 (24..30)
        '.occcso...', // y=47 (24..29)
        '.occcso...', // y=48 (24..29)
        '.occccso..', // y=49 (24..30)
        '..occcso..', // y=50 (25..30)
        '..occcsso.', // y=51 (25..31)
        '...occsso.', // y=52 (26..31)
        '...oooooo.'  // y=53-54
      ]
    }
  ];

  const LEG_HN_TROT = [
    // Frame 0: Smooth rear push-off (right edge flows 42 -> 43 -> 43 -> 44 -> 45 -> 46!)
    {
      ox: 37, oy: 43, g: [
        'ccccso.....', // y=43 right=42 (EXACT match to rump x=42!)
        '.ccccso....', // y=44 right=43
        '.occcso....', // y=45 right=43
        '..occcso...', // y=46 right=44
        '..occcso...', // y=47 right=44
        '...occcso..', // y=48 right=45
        '...occcso..', // y=49 right=45
        '....occcso.', // y=50 right=46
        '....occcso.', // y=51 right=46
        '....occcsso', // y=52 right=47
        '....occcsso', // y=53 right=47
        '....occssso', // y=54 right=47
        '.....oooooo'  // y=55 right=47
      ]
    },
    // Frame 1: Smooth rear hock lift (right edge flows 42 -> 43 -> 43 -> 44 -> 45!)
    {
      ox: 37, oy: 43, g: [
        'ccccso....', // y=43 right=42
        '.ccccso...', // y=44 right=43
        '.occcso...', // y=45 right=43
        '..occcso..', // y=46 right=44
        '..occcso..', // y=47 right=44
        '...occcso.', // y=48 right=45
        '...occcso.', // y=49 right=45
        '...occcsso', // y=50 right=46
        '...occcsso', // y=51 right=46
        '....oooooo'  // y=52 right=46
      ]
    },
    // Frame 2: Smooth forward swing under belly (right edge flows 42 -> 42 -> 41 -> 40 -> 39, ZERO spike!)
    {
      ox: 34, oy: 43, g: [
        '...ccccso', // y=43 right=42 (EXACT match to rump x=42!)
        '...occcso', // y=44 right=42
        '..occccso', // y=45 right=42
        '..occcso.', // y=46 right=41
        '.occccso.', // y=47 right=41
        '.occcso..', // y=48 right=40
        'occccso..', // y=49 right=40
        'occcso...', // y=50 right=39
        'occsso...', // y=51 right=39
        'occsso...', // y=52 right=39
        'oooooo...'  // y=53 right=39
      ]
    },
    // Frame 3: Smooth forward reach (right edge flows 42 -> 42 -> 41 -> 40 -> 39 -> 38, ZERO spike!)
    {
      ox: 32, oy: 43, g: [
        '.....ccccso', // y=43 right=42 (EXACT match to rump x=42!)
        '.....occcso', // y=44 right=42
        '....occcso.', // y=45 right=41
        '....occcso.', // y=46 right=41
        '...occcso..', // y=47 right=40
        '...occcso..', // y=48 right=40
        '..occcso...', // y=49 right=39
        '..occcso...', // y=50 right=39
        '.occcso....', // y=51 right=38
        '.occcso....', // y=52 right=38
        'occcsso....', // y=53 right=38
        'occcsso....', // y=54 right=38
        'occsso.....', // y=55 right=37
        'oooooo.....'  // y=56-57 right=37
      ]
    },
    // Frame 4: Solid Mid-Stance Support (EXACT smooth Pony Town base hind leg: 42 -> 43 -> 44 -> 45 -> 46!)
    {
      ox: 37, oy: 43, g: [
        'ccccso...', // y=43 right=42
        'cccccso..', // y=44 right=43
        '.cccccco.', // y=45 right=44
        '..occcco.', // y=46 right=44
        '..occcco.', // y=47 right=44
        '...occcco', // y=48 right=45
        '...occcco', // y=49 right=45
        '...occcco.', // y=50 right=45
        '...occccso', // y=51 right=46
        '...occccso',
        '...occccso',
        '...occccso',
        '...occcsso',
        '..occccsso',
        '..occcssso',
        '..ooooooo.'  // y=58
      ]
    },
    // Frame 5: Smooth drive backward (right edge flows 42 -> 43 -> 43 -> 44 -> 45 -> 46!)
    {
      ox: 37, oy: 43, g: [
        'ccccso....', // y=43 right=42
        '.ccccso...', // y=44 right=43
        '.occcso...', // y=45 right=43
        '..occcso..', // y=46 right=44
        '..occcso..', // y=47 right=44
        '..occccso.', // y=48 right=45
        '...occcso.', // y=49 right=45
        '...occccso', // y=50 right=46
        '...occccso', // y=51 right=46
        '...occccso', // y=52 right=46
        '...occcsso', // y=53 right=46
        '...occcsso', // y=54 right=46
        '...occssso', // y=55 right=46
        '....oooooo'  // y=56-57 right=46
      ]
    }
  ];

  // Clean far-side moving legs: exact Pony Town 80%-shaded silhouette ('s' fill, 'd' outline),
  // anchored 2px forward-left & 1px higher with crisp left 'd' outline on every row!
  function toFarLeg(frame) {
    return {
      ox: frame.ox - 2,
      oy: frame.oy - 1,
      g: frame.g.map(r => {
        const shaded = r.replace(/o/g, 'd').replace(/c/g, 's');
        return shaded.replace(/^(\.*)s/, '$1d');
      })
    };
  }
  const LEG_FF_TROT = LEG_FN_TROT.map(toFarLeg);
  const LEG_HF_TROT = LEG_HN_TROT.map(toFarLeg);

  // --- 5-KEYFRAME FRAME-BY-FRAME PONY JUMP ANIMATION (EXACT CONSTANT 15px LEG LENGTH: thigh 7px + shin 8px!) ---
  const HOP5_BODY_DY = [2, -3, -6, -3, 1];
  const HOP5_HEAD_DY = [2, -4, -7, -3, 1];
  const HOP5_TAIL_DY = [0, 0, 0, 0, 0];
  const HOP5_MANE_DY = [0, 0, 0, 0, 0];

  const HOP5_FN = [
    // f0: Coiled crouch (ox=23, oy=45..58, EXACT standing bell-flared hoof: occccso -> occccsso -> occcsso -> ooooooo!)
    {
      ox: 23, oy: 45, g: [
        '....occso..',
        '...occcso..',
        '...occcso..',
        '..occcso...',
        '.occccso...',
        'occccso....',
        'occccso....',
        'occcccso...',
        '.occccso...',
        '.occccso...',
        '.occccso...',
        '.occccsso..',
        '.occcsso...',
        '.ooooooo...'
      ]
    },
    // f1: Upward launch — TRUE FOLDED FORELEG tucked neatly under chest with full standing bell-flared hoof!
    {
      ox: 20, oy: 43, g: [
        '......occso..',
        '....oocccso..',
        '...occcccso..',
        '..occcccooo..',
        '.occccso.....',
        'occcccso.....',
        '.occcccso....',
        '..occccso....',
        '...occccso...',
        '...occccso...',
        '...occccsso..',
        '...occcsso...',
        '...ooooooo...'
      ]
    },
    // f2: Midair apex — TRUE EQUINE AIRBORNE STRETCH with EXACT standing bell-flared hoof (occccsso -> occcsso -> ooooooo)!
    {
      ox: 19, oy: 43, g: [
        '.......occso.',
        '.......occso.',
        '......occcso.',
        '......occcso.',
        '.....occcso..',
        '.....occccso.',
        '....occccso..',
        '....occccso..',
        '...occccso...',
        '...occccso...',
        '..occccso....',
        '.occcccso....',
        'occccsso.....',
        'occcsso......',
        'ooooooo......'
      ]
    },
    // f3: Descent — FULL 15px STRAIGHT REACHING FORELEG with EXACT standing bell-flared hoof!
    {
      ox: 22, oy: 43, g: [
        '....occso.',
        '....occso.',
        '...occcso.',
        '...occcso.',
        '...occcso.',
        '..occccso.',
        '..occccso.',
        '..occccso.',
        '.occccso..',
        '.occccso..',
        '.occccso..',
        '.occccso..',
        'occccsso..',
        'occcsso...',
        'ooooooo...'
      ]
    },
    // f4: Soft landing cushion (ox=23, oy=44..58, EXACT standing bell-flared hoof on y=58!)
    {
      ox: 23, oy: 44, g: [
        '....occso..',
        '...occcso..',
        '...occcso..',
        '..occcso...',
        '..occcso...',
        '.occccso...',
        'occccso....',
        'occcccso...',
        '.occccso...',
        '.occccso...',
        '.occccso...',
        '.occccso...',
        '.occccsso..',
        '.occcsso...',
        '.ooooooo...'
      ]
    }
  ];

  const HOP5_HN = [
    // f0: Coiled hind crouch (ox=37, oy=45..58, EXACT standing hind hoof: occccso -> occccsso -> occcssso -> ooooooo!)
    {
      ox: 37, oy: 45, g: [
        'ccccco.....',
        '.occcco....',
        '..occcso...',
        '..occcso...',
        '...occcso..',
        '...occccso.',
        '....occccso',
        '...occcccso',
        '...occccso.',
        '..occccso..',
        '..occccso..',
        '.occccsso..',
        '.occcssso..',
        '..ooooooo..'
      ]
    },
    // f1: Powerful hind push-off — FULL 15px DIAGONAL EXTENSION with EXACT standing bell-flared hind hoof!
    {
      ox: 37, oy: 43, g: [
        'ccccco.......',
        '.occcco......',
        '.occcso......',
        '..occcso.....',
        '..occccso....',
        '...occccso...',
        '...occccso...',
        '....occccso..',
        '....occccso..',
        '....occccso..',
        '.....occccso.',
        '.....occccso.',
        '....occccsso.',
        '....occcssso.',
        '.....ooooooo.'
      ]
    },
    // f2: Midair apex — TRUE EQUINE AIRBORNE STRETCH with EXACT standing bell-flared hind hoof!
    {
      ox: 37, oy: 43, g: [
        'ccccco........',
        '.occcco.......',
        '..occcso......',
        '..occcso......',
        '...occcso.....',
        '...occccso....',
        '....occccso...',
        '....occccso...',
        '.....occccso..',
        '.....occccso..',
        '.....occccso..',
        '.....occcccso.',
        '.....occccsso.',
        '.....occcssso.',
        '......ooooooo.'
      ]
    },
    // f3: Descent — Relaxed swinging hindleg with EXACT standing bell-flared hind hoof!
    {
      ox: 37, oy: 43, g: [
        'ccccco.....',
        '.occcco....',
        '.occcso....',
        '..occcso...',
        '..occccso..',
        '..occccso..',
        '...occccso.',
        '...occccso.',
        '...occccso.',
        '..occccso..',
        '..occccso..',
        '..occccso..',
        '.occccsso..',
        '.occcssso..',
        '..ooooooo..'
      ]
    },
    // f4: Soft landing cushion (ox=37, oy=44..58, EXACT standing hind hoof on y=58!)
    {
      ox: 37, oy: 44, g: [
        'ccccco.....',
        '.occcco....',
        '..occcso...',
        '..occcso...',
        '..occcso...',
        '...occccso.',
        '...occccso.',
        '...occccso.',
        '..occccso..',
        '..occccso..',
        '..occccso..',
        '..occccso..',
        '.occccsso..',
        '.occcssso..',
        '..ooooooo..'
      ]
    }
  ];

  const HOP5_FF = HOP5_FN.map(toFarLeg);
  const HOP5_HF = HOP5_HN.map(toFarLeg);

  // Backward-compat aliases
  const LEG_FN_HOP = HOP5_FN[2];
  const LEG_HN_HOP = HOP5_HN[2];

  // --- HAND-PIXELED 1:1 INTERMEDIATE SIT TRANSITION POSE (ox = 23, oy = 35 -> y: 35..58) ---
  const BODY_SIT_MID = [
    '...ooooossso............', // y=35
    '.....ossscso............', // y=36
    '.....occccso............', // y=37
    '....occcccso...oooo.....', // y=38
    '....occcccsoooccccco....', // y=39
    '....osccccsosccccccco...', // y=40
    '...occccccssccccccccco..', // y=41
    '...ocsccccsccccccccccco.', // y=42
    '...oossccccccccccccccco.', // y=43
    '...dossccccccccccccccco.', // y=44
    '...dsoocccocccccccccccco', // y=45
    '...dssoccsocccccccccccco', // y=46
    '..dsssoccsocccccccccccco', // y=47
    '..dssocccsosccccccccccco', // y=48
    '..dssocccsossoccccccccco', // y=49
    '.dsssocccsooooccccccccco', // y=50
    '.dssoccccso.dsocccccccso', // y=51
    '.dssoccccso.dsoccccccso.', // y=52
    'dsssoccccso.dsocccccso..', // y=53
    'dssoccccso.dssoccccso...', // y=54
    'dssoccccso.dssoccccso...', // y=55
    'dssocccsso.dsoccccsso...', // y=56
    'dddoccssso.ddocccssso...', // y=57
    '...ooooooo....ooooooo...'  // y=58
  ];

  // --- EXACT 1:1 OFFICIAL PONY TOWN SITTING POSE (Ref 3: ox = 24, oy = 38 -> y: 38..59) ---
  const BODY_SIT = [
    '...ooooossso..........', // y=38
    '.....ossscso..........', // y=39
    '.....occccso..........', // y=40
    '....occcccso..........', // y=41
    '....occcccsso.........', // y=42
    '....osccccssco........', // y=43
    '...occccccccccoo......', // y=44
    '...ocsccccccccccooo...', // y=45
    '...ooscoccccccccccco..', // y=46
    '...dosoocccccccccccco.', // y=47
    '...dsoocccocccccccccco', // y=48
    '...dssoccsocccccccccco', // y=49
    '..dsssoccsoccoccccccco', // y=50
    '..dssocccsoscoccccccco', // y=51
    '..dssocccsossoccccccco', // y=52
    '.dsssocccsooooocccccco', // y=53
    '.dssocccssoccccoccccso', // y=54
    'dsssocccsocccccccccso.', // y=55
    'dssocccsocccccccccccso', // y=56
    'dddoccssoccccccsssssso', // y=57
    '...ooooooccccssoooooo.', // y=58
    '.........oooooo.......'  // y=59
  ];

  // --- HAND-PIXELED 1:1 INTERMEDIATE LIE TRANSITION POSE (ox = 21, oy = 41 -> y: 41..59) ---
  const BODY_LIE_MID = [
    '......ooooossso...........', // y=41
    '........ossscso...........', // y=42
    '.......occcccso....oooo...', // y=43
    '.......occcccsooooccccco..', // y=44
    '.......osccccsoscccccccco.', // y=45
    '......occccccsscccccccccc' + 'o', // y=46
    '......ocsccccsccccccccccco', // y=47
    '......ooscocccccccccccccco', // y=48
    '.....ddosoocccccocccccccco', // y=49
    '....dsssoocccccoocccccccco', // y=50
    '...ddddosocccccoocccccccco', // y=51
    '..dsssooooccccsoooocccccco', // y=52
    '.dsssoccccoocooccccoccccso', // y=53
    'dsssocccccccccocccccccccso', // y=54
    'dssoccccccccccocccccccccso', // y=55
    'dssocccccccccsocccccccccso', // y=56
    'dddoccccsssssoocccccssssso', // y=57
    '...occcsssoooooccccssoooo.', // y=58
    '...ooooooo....oooooo......'  // y=59
  ];

  // --- EXACT 1:1 OFFICIAL PONY TOWN LYING POSE (Ref 4: ox = 19, oy = 43 -> y: 43..59) ---
  const BODY_LIE = [
    '........ooooossso............', // y=43
    '..........ossscso............', // y=44
    '.........occcccso....ooooo...', // y=45
    '.........occcccsoooooccccco..', // y=46
    '.........osccccsosccccccccco.', // y=47
    '........occccccssccccccccccco', // y=48
    '........ocsccccscccccccccccco', // y=49
    '........osccccccccccoccccccco', // y=50
    '........oocsccccccccoccccccco', // y=51
    '...ddddddosoccccccccoccccccco', // y=52
    '..dsssoooooocccossoooocccccco', // y=53
    '.dsssoccccccooccooccccoccccso', // y=54
    'dsssocccccccccccocccccccccso.', // y=55
    'dssocccccccccccocccccccccccso', // y=56
    'dssocccccccssssoccccccsssssso', // y=57
    'dddocccsssooooooccccssoooooo.', // y=58
    '...ooooooo......oooooo.......'  // y=59
  ];

  // --- HAND-PIXELED 1:1 INTERMEDIATE BOOP HOOF-RAISE POSE (ox = 21, oy = 32 -> y: 32..58) ---
  const BODY_BOOP_MID = [
    '.oooossso.................', // y=32
    '..ossscso.................', // y=33
    '..occccso...ooooo.........', // y=34
    '.occcccsooooccccco........', // y=35
    '.occcccsoscccccccco.......', // y=36
    '.osccccssccccccccccco.....', // y=37
    '.occcccscccccccccccco.....', // y=38
    '.ocscccccccccccccccco.....', // y=39
    '.oossccccccccccccccco.....', // y=40
    '..osoccccccccccccccco.....', // y=41
    '..osscccccsoccccccco......', // y=42
    '..dosscccossocccccso......', // y=43
    '..dsooccsosssoccccsoo.....', // y=44
    '..dssocccsoooocccccco.....', // y=45
    '..dssocccso..dsoocccco....', // y=46
    '..dssocccso...dssocccco...', // y=47
    '.dssoccccso...dssocccco...', // y=48
    '.dssoccccso....dssocccco..', // y=49
    '.dsssocccso....dssocccco..', // y=50
    '.dsss.occcso...dssoccccso.', // y=51
    '.dsss.occcso...dssoccccso.', // y=52
    '.dsss.occsso...dssoccccso.', // y=53
    '.dsss.occsso...dssoccccso.', // y=54
    '.dssss.ooooo...dssocccsso.', // y=55
    '.dssss.........dsoccccsso.', // y=56
    '.ddddd.........ddocccssso.', // y=57
    '..................ooooooo.'  // y=58
  ];

  // --- EXACT 1:1 OFFICIAL PONY TOWN BOOP / RAISED-HOOF POSE (Ref 7: ox = 18, oy = 32 -> y: 32..58) ---
  const BODY_BOOP = [
    'ooooosssso...................', // y=32
    '...osssccso..................', // y=33
    '...occcccso...ooooo..........', // y=34
    '..occcccccsoooccccco.........', // y=35
    '..occcccccsosccccccco........', // y=36
    '..osccccccssccccccccco.......', // y=37
    '..occcccccscccccccccco.......', // y=38
    '..ocscccccccccccccccco.......', // y=39
    '..oossccccccccccccccco.......', // y=40
    '...osococcccccocccccco.......', // y=41
    '....ossocccocsocccccco.......', // y=42
    '....dossoccsossoccccco.......', // y=43
    '....dsoooocsosssoccccoo......', // y=44
    '.....dsocccsoooosoccccco.....', // y=45
    '.....dsoccco....dsoccccco....', // y=46
    '.....dsocccso....dsoccccco...', // y=47
    '.....dsoccccso...dssocccco...', // y=48
    '.....dsocccccso...dsoccccco..', // y=49
    '.....dssoccccso...dssocccco..', // y=50
    '.....dssoccccso...dssoccccco.', // y=51
    '.....dsssocccso...dssoccccco.', // y=52
    '.....dssssocsso...dssocccccso', // y=53
    '.....dsssszooo....dssocccccso', // y=54
    '....dsssszzd......dssoccccsso', // y=55
    '....dssszzd.......dssocccsso.', // y=56
    '....ddddddd.......dddoccsoo..', // y=57
    '.....................oooo....'  // y=58
  ];

  // --- EXACT 0-DIFF PONY TOWN 3/4 DUAL-EYE HEAD (ox = 20, oy = 15) ---
  const HEAD_BASE = [
    'dddd.........oooo..',
    'dsssd........occco.',
    'dsdszd.......ococso',
    'dsdszooooooo.ococso',
    'dsdoocccccccoococso',
    'dsoccccccccccococso',
    '.dcccccccccccccccso',
    '.cccccccccccccccsso',
    '.ccccccccccccccsso.',
    '.cccccccccccccsoo..',
    '.ccccccccccccco....',
    'occccccccccccco....',
    'occccccccccccco....',
    'occcccccccccsso....',
    'occccccccccsso.....',
    '.occcccccsssso.....',
    '..oosssssosso......',
    '....ooooossso......'
  ];

  const FACE_SMILE = [
    '...ooooc.',
    '...o.....',
    '...o...o.',
    '....ooo..'
  ];

  // Pinkie Pie cute open happy mouth! (relative to headOx, headOy + 11)
  const FACE_OPEN_SMILE = [
    '...ooooc.',
    '...o.....',
    '...o...o.',
    '....ooom.',
    '.....mmn.'
  ];

  // Exact Official Pony Town Laughing Mouth (Ref 5: dark burgundy interior + coral tongue)
  const FACE_LAUGH = [
    '...ooooc.',
    '...o.....',
    '...o...o.',
    '....oooa.',
    '.....aaA.'
  ];

  // Exact Official Pony Town Boop Scrunched Snout Mouth (Ref 7)
  const FACE_BOOP = [
    '...ooooc.',
    '...o.....',
    '...o.....',
    '....o....'
  ];

  // Exact Official Pony Town Angry Firm Mouth (Ref 9)
  const FACE_ANGRY = [
    '...ooooc.',
    '...o.....',
    '...o.....',
    '....ooo..'
  ];

  // Exact Official Pony Town Sad Downward Frown Mouth (Ref 10)
  const FACE_SAD = [
    '...ooooc.',
    '...o.....',
    '...o.....',
    '....ooo..',
    '.......o.'
  ];

  // Exact Official Pony Town Surprised Stunned Straight Mouth (Ref 11)
  const FACE_SURPRISED = [
    '...ooooc.',
    '...o.....',
    '...o.....',
    '....oooo.'
  ];

  const FACE_HAPPY_MOUTH = FACE_SMILE;

  // 100% 1:1 Official Pony Town Empty-Mouth Chewing ("咀嚼") extracted pixel-for-pixel from 空口咀嚼-游戏实录.gif!
  // Drawn at (headOx + 0, headOy + 10) via mouthDy: -1 — preserves all eyes, eyelashes, blinking & eye-look!
  const FACE_CHEW_0 = [
    '.........',
    '...ooooc.',
    '...o.....',
    '...o..o..',
    '....ooo..',
    '......o..'
  ];
  const FACE_CHEW_1 = [
    '.........',
    '...ooooc.',
    '...o.....',
    '...o...o.',
    '....oooo.',
    '.......o.'
  ];
  const FACE_CHEW_2 = [
    '...ooooc.',
    '...occcc.',
    '...o...o.',
    '....oooo.',
    '.......o.',
    '.........'
  ];
  const FACE_CHEW_3 = [
    '...ooooc.',
    '...occcc.',
    '...o..o..',
    '....ooo..',
    '......o..',
    '.........'
  ];

  // --- EXACT 0-DIFF DUAL EYES + ALL OFFICIAL EXPRESSIONS (headOx + 0, headOy + 6 -> x=20..33, y=21..26) ---
  const DUAL_EYES_CLASSIC = {
    open: [
      '..BBB...BBBB..',
      '.BWWB...BWWWB.',
      '.BWIB...BIIWB.',
      '.BWIB...BIIWB.',
      '.BWIB...BIIWB.',
      '..B.....BBBB..'
    ],
    half: [
      '..o...........',
      '..BBB...BBBB..',
      '.BBBB...BBBBB.',
      '.BWIB...BIIWB.',
      '.BWIB...BIIWB.',
      '..B.....BBBB..'
    ],
    blink: [
      '..o...........',
      '.o............',
      '.o............',
      '.o............',
      '.B..B...B...B.',
      '..B.....BBBB..'
    ],
    // Ref 6 (Sleep) & Ref 7 (Boop): exact downward curved peaceful closed eyes (u u)
    sleep: [
      '..o...........',
      '.o............',
      '.o............',
      '.o............',
      '.B..B...B...B.',
      '..B.....BBBB..'
    ],
    boop: [
      '..o...........',
      '.o............',
      '.o............',
      '.o............',
      '.B..B...B...B.',
      '..B.....BBBB..'
    ],
    // Ref 5 (Laugh) & Ref 8 (Happy): exact 4px-tall upturned joyful black eye arches (^ ^)
    happy: [
      '..o...........',
      '.oBB.....BBB..',
      '.B..B...B...B.',
      '.B..B...B...B.',
      '.B..B...B...B.',
      '..............'
    ],
    laugh: [
      '..o...........',
      '.oBB.....BBB..',
      '.B..B...B...B.',
      '.B..B...B...B.',
      '.B..B...B...B.',
      '..............'
    ],
    // Ref 9 (Angry): exact inward-slanted furrowed angry eyes (\ /)
    angry: [
      '..o...........',
      '.BB.......BBB.',
      '.BWBB...BBIWB.',
      '.BWIB...BIIWB.',
      '.BWIB...BIIWB.',
      '..B.....BBBB..'
    ],
    // Ref 10 (Sad): exact outward-slanted worried sad eyes (/ \)
    sad: [
      '..oBB...BBB...',
      '.oBWB...BWWB..',
      '.BWIB...BIIWB.',
      '.BWIB...BIIWB.',
      '.BWIB...BIIWB.',
      '..B.....BBBB..'
    ],
    // Ref 11 (Surprised / 惊讶): exact wide-eyed narrow-pupil shocked eyes
    surprised: [
      '..BBB...BBBB..',
      '.BWWB...BWWWB.',
      '.BWIB...BIWWB.',
      '.BWIB...BIWWB.',
      '.BWWB...BWWWB.',
      '..B.....BBBB..'
    ],
    sleepy: [
      '..o...........',
      '.BBBB...BBBBB.',
      '.BWIB...BIIWB.',
      '.BWIB...BIIWB.',
      '..B.....BBBB..',
      '..............'
    ]
  };

  // EXACT 2-LASH PONY TOWN MARE EYES + ALL OFFICIAL EXPRESSIONS!
  const DUAL_EYES_MARE = {
    open: [
      '..BBB...BBBB..',
      '.BWWB...BWWWB.',
      'BBWIB...BIIWBB', // Upper outer eyelash on BOTH eyes!
      '.BWIB...BIIWB.',
      'BBWIB...BIIWBB', // Lower outer eyelash on BOTH eyes!
      '..B.....BBBB..'
    ],
    half: [
      '..o...........',
      '..BBB...BBBB..',
      'BBBBB...BBBBBB',
      '.BWIB...BIIWB.',
      'BBWIB...BIIWBB',
      '..B.....BBBB..'
    ],
    blink: [
      '..o...........',
      '.o............',
      '.o............',
      '.o............',
      'BB..B...B...BB',
      '.BB.....BBBBB.'
    ],
    sleep: [
      '..o...........',
      '.o............',
      '.o............',
      '.o............',
      'BB..B...B...BB',
      '.BB.....BBBBB.'
    ],
    boop: [
      '..o...........',
      '.o............',
      '.o............',
      '.o............',
      'BB..B...B...BB',
      '.BB.....BBBBB.'
    ],
    happy: [
      '..o...........',
      '.oBB.....BBB..',
      'BB..B...B...BB',
      '.B..B...B...B.',
      'BB..B...B...BB',
      '..............'
    ],
    laugh: [
      '..o...........',
      '.oBB.....BBB..',
      'BB..B...B...BB',
      '.B..B...B...B.',
      'BB..B...B...BB',
      '..............'
    ],
    angry: [
      '..o...........',
      '.BB.......BBB.',
      'BBWBB...BBIWBB',
      '.BWIB...BIIWB.',
      'BBWIB...BIIWBB',
      '..B.....BBBB..'
    ],
    sad: [
      '..oBB...BBB...',
      '.oBWB...BWWB..',
      'BBWIB...BIIWBB',
      '.BWIB...BIIWB.',
      'BBWIB...BIIWBB',
      '..B.....BBBB..'
    ],
    surprised: [
      '..BBB...BBBB..',
      '.BWWB...BWWWB.',
      'BBWIB...BIWWBB',
      '.BWIB...BIWWB.',
      'BBWWB...BWWWBB',
      '..B.....BBBB..'
    ],
    sleepy: [
      '..o...........',
      'BBBBB...BBBBBB',
      '.BWIB...BIIWB.',
      'BBWIB...BIIWBB',
      '..B.....BBBB..',
      '..............'
    ]
  };

  // --- CUTIE MARKS (Downsampled 1:1 from official MLP vector source art!) ---
  const CUTIE_MARKS = {
    none: [],
    star: [
      '.K...K.',
      '...k...',
      '..jkj..',
      'K.kkk..',
      '..jkj.K',
      '...k...',
      '..K....'
    ],
    balloon: [
      '..jj..',
      '..jj..',
      'kk.jkk',
      'kkK.kk',
      '.K.K.K',
      '..K.K.'
    ],
    cloud: [
      '..WWW.',
      '.WWWWW',
      'WWkkkW',
      '.WWWW.'
    ],
    bolt: [
      '..WWW.',
      '.WWWWW',
      '.kKjWW',
      'kKj...',
      '.kKj..',
      '.kK...',
      'k.....'
    ],
    butterfly: [
      '..k.j..',
      '..kKk..',
      '...k...',
      'k.j.k.j',
      'kKk.kKk',
      '.k...k.'
    ],
    diamond: [
      '..W....',
      '.kKj...',
      '..K.W..',
      '.W.kKj.',
      'kKj.K..',
      '.K.....'
    ],
    apple: [
      '...K...',
      '..kkj..',
      '..kkj..',
      '.K...K.',
      'kkj.kkj',
      'kkj.kkj'
    ]
  };

  // =========================================================================
  // EXACT 1:1 OFFICIAL PONY TOWN 16-FRAME TROT & 10-FRAME FLY ANIMATIONS
  // (Pixel-extracted 0-diff from official 4x Pony Town GIF references!)
  // =========================================================================
  const TROT16_HEAD_Y = [16, 15, 14, 13, 13, 13, 14, 15, 16, 15, 14, 13, 13, 13, 14, 15];
  const TROT16_BODY_Y = [33, 32, 31, 30, 30, 30, 31, 32, 33, 32, 31, 30, 30, 30, 31, 32];
  const TROT16_FRAMES = [
    { ox: 24, oy: 33, g: [
      '..ossssso...................',
      '..ossscso...................',
      '..occccso...ooooo...........',
      '.occcccsooooccccco..........',
      '.occcccsoscccccccco.........',
      '.occcccsscccccccccco........',
      'occccccsccccccccccco........',
      'occcccccccccccccccco........',
      'occccccccccoccccccco........',
      '.occocccccccoccccccoo.......',
      '.ossoccsocsssoccccccso......',
      'dsosoccsosssssoccccccco.....',
      'dssooccsossssssoocccccco....',
      'dsssoccsoooooooszoccccccoo..',
      'dsssoccso...dssszdoccccccso.',
      'dssocccso...dssszdocccccccso',
      '.dsocccso..dsssszd.occccccso',
      '.dsocccso..dsssszd..occccsso',
      '..docccso..dsssszd...occssso',
      '..occccso.dssssszd....ooooo.',
      '..occccso.dsssszzd..........',
      '..occccsodssssszzd..........',
      '..occcssodssssszd...........',
      '.occccssodsssszzd...........',
      '.occcsso.ddddddd............',
      '.ooooooo....................'
    ] },
    { ox: 23, oy: 33, g: [
      '...ossscso................',
      '...occccso...ooooo........',
      '..occcccsooooccccco.......',
      '..occcccsoscccccccco......',
      '..occcccsscccccccccco.....',
      '.occccccsccccccccccco.....',
      '.occcccccccccccccccco.....',
      '.occcccccccccccccccco.....',
      '..occcccccccoccccccco.....',
      '.dossocccccsoccccccco.....',
      'dssosocccosssoccccsoo.....',
      'dsssoocccossssocccccso....',
      'dssssocccoooooooccccco....',
      'dssssoccco...dssoccccco...',
      'dssssoccco...dsssoccccco..',
      '.dsssocccso..dsssocccccco.',
      '.dsssocccso..dssssocccccso',
      '..dssocccso..dssssocccccso',
      '...dsocccso..dsssszoccccso',
      '....docccco.dssssszoccccso',
      '.....occccsodsssszzdoccsso',
      '.....occccsodsssszzd.osso.',
      '.....occcssossssszd...oo..',
      '....occccssosssszzd.......',
      '....occcsssodddddd........',
      '....ooooooo...............'
    ] },
    { ox: 21, oy: 32, g: [
      '.....ossscso..............',
      '.....occccso...ooooo......',
      '....occcccsooooccccco.....',
      '....occcccsoscccccccco....',
      '....occcccsscccccccccco...',
      '...occccccsccccccccccco...',
      '...occcccccccccccccccco...',
      '...occcccccccccccccccco...',
      '..ddocccccccccoccccccco...',
      '.dssossocccccsoccccccco...',
      '.dsssosocccosssoccccso....',
      'dsssssoocccossssoccccso...',
      'dsssssdocccooooooooccco...',
      'dsssszdocccso..dssocccco..',
      'dsssszdocccco...dsocccco..',
      'dsssszd.occco...dsoccccco.',
      '.dsszzd.occcso..dsoccccco.',
      '.dszzd..occcco..dsoccccco.',
      '..ddd...occccso.dsocccccso',
      '........occccso.dsocccccso',
      '.........occcco.dsocccccso',
      '.........occccsodssocccsso',
      '.........occccsosssoccsoo.',
      '.........occcssossssooo...',
      '.........occcssossszdd....',
      '.........occssoddddd......',
      '.........ooooo............'
    ] },
    { ox: 20, oy: 31, g: [
      '......ossscso.............',
      '......occccso...ooooo.....',
      '.....occcccsooooccccco....',
      '.....occcccsoscccccccco...',
      '.....occcccsscccccccccco..',
      '....occccccsccccccccccco..',
      '....occcccccccccccccccco..',
      '....occcccccccccccccccco..',
      '...ddocccccccccoccccccco..',
      '..dssossocccccsoccccccco..',
      '.dssssosocccosssoccccso...',
      '.dsssssoocccossssoccccso..',
      'dsssssd.occcoooooooocccso.',
      'dsssssd.occco.....docccso.',
      'dsssszd.occco.....docccso.',
      'dsssszd.occcso....docccso.',
      'dsssszd..occso....occccso.',
      'dssszzd..occco....occccso.',
      '.dszzd...occcso...occccso.',
      '..ddd....occccso..occccsod',
      '.........occcccso.occcssod',
      '..........occccso.occcssod',
      '..........occccso..ocsssod',
      '...........occsso..dooood.',
      '............oooo...dszzd..',
      '....................ddd...'
    ] },
    { ox: 19, oy: 31, g: [
      '.......ossscso.............',
      '.......occccso...ooooo.....',
      '......occcccsooooccccco....',
      '......occcccsoscccccccco...',
      '......occcccsscccccccccco..',
      '.....occccccsccccccccccco..',
      '.....occcccccccccccccccco..',
      '.....occcccccccccccccccco..',
      '......occcccccccoccccccco..',
      '....ddossocccccsoccccccco..',
      '...dsssosocccosssoccccsod..',
      '..dsssssoocccossssoccccso..',
      '.dssssszdocccoooooooocccso.',
      '.dsssssd.occco......occcso.',
      'dssssszd.occcso.....occcso.',
      'dsssssd...occso....occccso.',
      'dsssszd...occco....occccso.',
      'dsssszd...occcso...occccso.',
      'dssszzd...occccso..occccsod',
      '.dszzd.....occccso.occcssod',
      '..ddd......occccso.occcssod',
      '...........occccso.occsssod',
      '............occsso..osssozd',
      '.............oooo....ooozzd',
      '.......................ddd.'
    ] },
    { ox: 17, oy: 31, g: [
      '.........ossscso..............',
      '.........occccso...ooooo......',
      '........occcccsooooccccco.....',
      '........occcccsoscccccccco....',
      '........occcccsscccccccccco...',
      '.......occccccsccccccccccco...',
      '.......occcccccccccccccccco...',
      '.......occcccccccccccccccco...',
      '.......docccccccccoccccccco...',
      '.......dossocccccsocccccco....',
      '......dssosocccosssoccccsod...',
      '......dsssosoccsosssoccccso...',
      '.....dssszdooccsooooooocccso..',
      '....dssssd..oocso.....occcso..',
      '....dssszd.occcso.....occcso..',
      '...dssssd..occcoo.....occcso..',
      '..dsssszd..occccso...occccsod.',
      '..dsssszd..occcccso..occccsod.',
      '.dsssssd....occcccso.occccsod.',
      '.dsssszd....occcccsooccccssozd',
      'dssssszd.....occccsooccccssozd',
      'dsssssd.......occsso.occsssozd',
      'dsssszd........oooo...oossozzd',
      'dsszzzd.................ooddd.',
      '.ddddd........................'
    ] },
    { ox: 18, oy: 32, g: [
      '........ossscso................',
      '........occccso...ooooo........',
      '.......occcccsooooccccco.......',
      '.......occcccsoscccccccco......',
      '.......occcccsscccccccccco.....',
      '......occccccsccccccccccco.....',
      '......occcccccccccccccccco.....',
      '......occcccccccccccccccco.....',
      '.......occcccccccoccccccco.....',
      '......dossocccccsoccccccosd....',
      '......dsosocccosssoccccsosd....',
      '.....dsssosoccsosssoccccsosd...',
      '.....dsssdooocsooooooccccsod...',
      '....dssszdocccso.....occcsosdd.',
      '....dssszdoccco......occcsosszd',
      '...dssssd.occcso.....occcsosszd',
      '...dssszd.occccso...occccsosszd',
      '..dsssszd.occcccso..occccsoszzd',
      '..dssssd...occccso..occccsozzd.',
      '.dsssszd...occccso.occcccsodd..',
      '.dsssszd....occcso.occccsso....',
      'dssssszd.....ocssoocccccso.....',
      'dsssszd.......ooo.occccsso.....',
      'dssszzd............oosssso.....',
      'dddddd...............oooo......'
    ] },
    { ox: 20, oy: 33, g: [
      '......ossscso................',
      '......occccso...ooooo........',
      '.....occcccsooooccccco.......',
      '.....occcccsoscccccccco......',
      '.....occcccsscccccccccco.....',
      '....occccccsccccccccccco.....',
      '....occcccccccccccccccco.....',
      '....occcccccccccccccccco.....',
      '.....occcccccccoccccccso.....',
      '.....ossocccccsoccccccod.....',
      '....dsosocccosssoccccsosd....',
      '....dssoocccsosssocccsoosd...',
      '....dsssooccsooooooccccsosd..',
      '...dsssocccco.....occccsossdd',
      '...dsssoccccoo....occccsosszd',
      '...dsssocccccso...occccsosszd',
      '..dsssszocccccso..occccsoszzd',
      '..dssssdocccccso..occccsozzzd',
      '..dssszd.occccso..occccsoddd.',
      '.dsssszd..occcso.occcccso....',
      '.dsssszd...ocsso.occcccso....',
      '.dssszzd....ooo..occccsso....',
      'dsssszzd........occcccsso....',
      'dssszzd.........occcccso.....',
      'ddddddd.........occccsso.....',
      '................ooooooo......'
    ] },
    { ox: 22, oy: 33, g: [
      '....ossssso................',
      '....ossscso................',
      '....occccso...ooooo........',
      '...occcccsooooccccco.......',
      '...occcccsoscccccccco......',
      '...occcccsscccccccccco.....',
      '..occccccsccccccccccco.....',
      '..occcccccccccccccccco.....',
      '..occccccccccoccccccso.....',
      '...occoccccccoccccccoo.....',
      '...ossocccocssocccccod.....',
      '...dosooccsossoccccsood....',
      '...dsoccccsosssocccccsodd..',
      '...dsoccccsooooooccccsoszd.',
      '..dssocccco......occcsosszd',
      '..dssoccccco.....occcsosszd',
      '..dssocccccso....occcsoszzd',
      '..dsssoccccso...occccsozzzd',
      '.dssssoccccso...occccsoddd.',
      '.dsssszocccso...occccso....',
      '.dsssszdocso...occcccso....',
      '.dssszzd.oo....occccsso....',
      'dsssszzd......occcccsso....',
      'dssszzd.......occcccso.....',
      'ddddddd.......occccsso.....',
      '..............ooooooo......'
    ] },
    { ox: 24, oy: 33, g: [
      '..ossscso.............',
      '..occccso...ooooo.....',
      '.occcccsooooccccco....',
      '.occcccsoscccccccco...',
      '.occcccsscccccccccco..',
      'occccccsccccccccccco..',
      'occcccccccccccccccco..',
      'occcccccccccccccccco..',
      '.occcccccccoccccccso..',
      '.ossocccccsocccccco...',
      '.dooocccosssoccccso...',
      '.doccccsosssoccccsoo..',
      '.doccccsoooooocccccso.',
      '.docccco.....doccccco.',
      '.doccccco....dsocccco.',
      '.docccccso....doccccod',
      '.dsoccccso....doccccso',
      '.dsoccccso.....occccso',
      '.dssocccso.....occccso',
      '.dsssocsso.....occccso',
      '.dssssooo.....occcccso',
      '.dssszzd......occccsso',
      'dsssszzd......occccsso',
      'dssszzzd.....occcccso.',
      'ddddddd......occccsso.',
      '.............ooooooo..'
    ] },
    { ox: 24, oy: 32, g: [
      '..ossscso..............',
      '..occccso...ooooo......',
      '.occcccsooooccccco.....',
      '.occcccsoscccccccco....',
      '.occcccsscccccccccco...',
      'occccccsccccccccccco...',
      'occcccccccccccccccco...',
      'occcccccccccccccccco...',
      '.occcccccccoccccccso...',
      '.oooocccccsocccccco....',
      '.occcccsosssoccccsoo...',
      '.occcccsosssoccccccso..',
      'occcccoooooooocccccco..',
      'occccco.....dsoccccco..',
      'occccso.....dssoccccco.',
      'occccsod....dsssocccco.',
      'occccsod....dsssocccco.',
      '.occssozd...dsssocccco.',
      '.ocssoszd...dsssoccccso',
      '..ooosssd...dsssoccccso',
      '...dsssszd...dssoccccso',
      '...dsssszd...dssoccccso',
      '...dssszzd....ddoccccso',
      '...dssszzd.....occccsso',
      '...dsszzd......occccsso',
      '...ddddd.......occcsoo.',
      '...............ooooo...'
    ] },
    { ox: 23, oy: 31, g: [
      '...ossscso................',
      '...occccso...ooooo........',
      '..occcccsooooccccco.......',
      '..occcccsoscccccccco......',
      '..occcccsscccccccccco.....',
      '.occccccsccccccccccco.....',
      '.occcccccccccccccccco.....',
      '.occcccccccccccccccco.....',
      '..occcccccccoccccccco.....',
      '..oooocccccssocccccco.....',
      '..occccccossssoccccso.....',
      '.occccccsosssssocccsoo....',
      '.occcccooooooooooccccso...',
      'occccco......dsssoccccco..',
      'occcccod.....dssszocccco..',
      'occccsod....dsssszocccco..',
      'occccsod....dsssszoccccso.',
      'occccsozd...dsssszoccccso.',
      'occcssoszd..dsssszoccccso.',
      '.ocssossszd.dssszzoccccso.',
      '..ooosssszd.dssszzoccccsso',
      '....dsssszd..dszzzoccccsso',
      '.....dsszzd...ddddoccccsso',
      '......dddd.........occssso',
      '...................occsso.',
      '...................ocsso..',
      '....................ooo...'
    ] },
    { ox: 22, oy: 31, g: [
      '....ossscso................',
      '....occccso...ooooo........',
      '...occcccsooooccccco.......',
      '...occcccsoscccccccco......',
      '...occcccsscccccccccco.....',
      '..occccccsccccccccccco.....',
      '..occcccccccccccccccco.....',
      '..occccccccccccccccccco....',
      '...occcccccccocccccccco....',
      '...ossocccccssoccccccco....',
      '...dooccccossssoccccccoo...',
      '...occcccsosssssoccccccso..',
      '..occcccsooooooooooccccco..',
      '.occcccso.....dssszocccco..',
      '.occcccod....dsssszdoccco..',
      'occcccsod....dsssszdocccso.',
      'occcccoszd...dsssszdocccco.',
      'occccsosszd..dsssszdocccco.',
      'occccsossszd.dssszzdocccco.',
      'occcssossszd.dssszzdoccccso',
      '.ocssosssszd.dsszzzdoccccso',
      '..ooo.dsszzd..dzzzd.occccso',
      '.......dddd....ddd...occsso',
      '.....................occsso',
      '......................ossso',
      '.......................ooo.'
    ] },
    { ox: 20, oy: 31, g: [
      '......ossscso.................',
      '......occccso...ooooo.........',
      '.....occcccsooooccccco........',
      '.....occcccsoscccccccco.......',
      '.....occcccsscccccccccco......',
      '....occccccsccccccccccco......',
      '....occcccccccccccccccco......',
      '....occccccccccccccccccco.....',
      '.....occcccccccocccccccco.....',
      '.....osoccccccssoccccccco.....',
      '......oocccosssssoccccccoo....',
      '......occcsossssssoccccccso...',
      '......occcoooooooooooccccco...',
      '.....occcso.....dssszocccco...',
      '....occccod.....dssszdocccso..',
      '....occcsozd...dsssszdocccco..',
      '...occccosszd..dsssszdocccco..',
      '..occccsossszd.dsssszdoccccso.',
      '..occccsossszddsssszzdoccccco.',
      '.occcccosssszddsssszzdoccccco.',
      '.occccsodsszzd.dsszzzdocccccso',
      'occcccso.dddd...ddzzd..occccso',
      'occccco...........dd...occccso',
      'occccso.................occsso',
      'occssso..................oooo.',
      '.ooooo........................'
    ] },
    { ox: 21, oy: 32, g: [
      '.....ossscso...................',
      '.....occccso...ooooo...........',
      '....occcccsooooccccco..........',
      '....occcccsoscccccccco.........',
      '....occcccsscccccccccco........',
      '...occccccsccccccccccco........',
      '...occccccccccccccccccco.......',
      '...occccccccccccccccccco.......',
      '....occcccccccoccccccccoo......',
      '....ossocccccssoccccccccso.....',
      '.....oocccosssssoocccccccco....',
      '.....docccosssssssoocccccco....',
      '....docccsooooooooszooccccco...',
      '....doccco.....dssszd.occcco...',
      '....occcso.....dssszd.occcccoo.',
      '....occcsod...dsssszd..occcccso',
      '...occccoszd..dsssszd..occcccso',
      '...occcsoszd..dsssszd...occccso',
      '..occccsoszd.dssssszd...occcsso',
      '..occccosszd.dsssszzd....ocsso.',
      '.occccsoszzddssssszd......ooo..',
      '.occccsoddd.dsssszzd...........',
      'occcccso.....ddzzzzd...........',
      'occccso........dddd............',
      'occcsso........................',
      'oooooo.........................'
    ] },
    { ox: 23, oy: 33, g: [
      '...ossscso...................',
      '...occccso...ooooo...........',
      '..occcccsooooccccco..........',
      '..occcccsoscccccccco.........',
      '..occcccsscccccccccco........',
      '.occccccsccccccccccco........',
      '.occcccccccccccccccco........',
      '.occcccccccccccccccco........',
      '..occcccccccocccccccoo.......',
      '..ossocccccssocccccccco......',
      '..dosoccsossssocccccccco.....',
      '..ddocccsosssssooccccccco....',
      '.dssocccoooooooosoocccccco...',
      '.dssoccco...dsssszdocccccco..',
      '.dsocccso...dsssszdocccccccoo',
      '..docccsod..dsssszd.occccccso',
      '..docccsod..dsssszd..occcccso',
      '..occccsod..dsssszd...occcsso',
      '..occccozd.dssssszd....ocssso',
      '..occcsozd.dssssszd.....oooo.',
      '.occccsod..dsssszzd..........',
      '.occccso..dssssszzd..........',
      '.occcsso..dssssszd...........',
      'occccsso..dsssszzd...........',
      'occcsso...ddddddd............',
      'ooooooo......................'
    ] }
  ];

  const FLY10_HEAD_Y = [11, 12, 13, 13, 12, 10, 9, 9, 9, 10];
  const FLY10_BODY_Y = [28, 29, 30, 30, 29, 27, 26, 26, 26, 27];
  const FLY_BODY_LEGS = { dx: 0, dy: 0, g: [
    '..ooossso............',
    '..ossscso............',
    '..occccso...ooooo....',
    '.occcccsooooccccco...',
    '.occcccsoscccccccco..',
    '.occcccsscccccccccco.',
    'occccccsccccccccccco.',
    'occcccccccccccccccco.',
    'occcccccccccccccccco.',
    '.occcccccccoccccccco.',
    '.ossocccccsoccccccco.',
    'dsosocccosssoccccso..',
    'dssosoccsosssoccccso.',
    'dsssooocsooooooocccso',
    'dsssocccso..dssocccso',
    'dsssoccco...dssocccso',
    '.dssocccso.dssoccccso',
    '.dssoccccsodssoccccso',
    '..dsocccccsossoccccso',
    '...dsoccccsossoccccso',
    '....doccccsossocccsso',
    '......occcsossocccsso',
    '.......ocssodsoccssso',
    '........ooo..ddossso.',
    '................ooo..'
  ] };
  const FLY10_WINGS = [
    { dx: 6, dy: -18, g: [
      '..d...o........',
      '.ds....o.......',
      '.ds........o...',
      'dss.......oco..',
      '..s......occo..',
      '.........occo..',
      '.........ccco..',
      '.........ccco..',
      '.........ccco..',
      '........occcooo',
      '.......cocccoco',
      '.....ccocccocco',
      '.....ccoococcco',
      '.....coccooccco',
      '.....occcoccco.',
      '....socccoccco.',
      '....socccosso..',
      '...sdoccooooso.',
      '...dsococcosso.',
      '...ssocccsosso.',
      '...zzossss.oo..',
      '.....ssssosso..',
      '....ossoosss...',
      '....oooooooo...'
    ] },
    { dx: 7, dy: -18, g: [
      '.d...o.........',
      'ds....o........',
      'ds.....o..o....',
      'ds.......oco...',
      '.s......occo...',
      '........occco..',
      '........occco..',
      '........occco..',
      '........occco..',
      '.......cocccooo',
      '......ccocccoco',
      '....occocccocco',
      '....occoococcco',
      '....ococcocccco',
      '....socccoccco.',
      '...ssocccoccco.',
      '...ssocccosso..',
      '..ssdoccooooso.',
      '..sdoccoccosso.',
      '..ssoccccsosso.',
      '..zzosssssooo..',
      '....sssssosso..',
      '...osssooss....',
      '...oooooooo....'
    ] },
    { dx: 8, dy: -17, g: [
      '.....o.........',
      'd.....o........',
      'd......o..o....',
      'd......cooco...',
      '.......cocco...',
      '.......coccco..',
      '.......coccco..',
      '.......coccco..',
      '......ccoccco..',
      '.....occocccooo',
      '...sdoccoccocco',
      '...sdoccoccocco',
      '...ddocoococcco',
      '...ssooccoccco.',
      '..sssocccoccco.',
      '..sssocccosso..',
      '.dssdoccooooso.',
      '.ssdoccossosso.',
      '.sszoccsssosso.',
      '.zzossssssooo..',
      '...ssssss.sso..',
      '..ossssoossso..',
      '..ooooooooo....'
    ] },
    { dx: 9, dy: -12, g: [
      '......o.......',
      '......co......',
      '......cco.....',
      '.....ccco.ooo.',
      '....occcoocco.',
      '..ssocccoccco.',
      '..ssocccoccco.',
      '..sdoccoccco..',
      '..sdoccoccsooo',
      '.sddocoossocco',
      '.dssooccooccco',
      'dsssocccoccco.',
      'dsszoccsosso..',
      'zzzosssoooooo.',
      'zzd.ss.ssosso.',
      '...ssssssooo..',
      '.osssssoosso..',
      '.ooooooooo....'
    ] },
    { dx: 10, dy: 4, g: [
      'oooooo.....',
      'o.....o....',
      'o.oosoooo..',
      '.o..oo.ooco',
      '.o..so..oco',
      '.....o..oso',
      '.....os.oso',
      '.oc.sos..o.',
      '.o.ssosso..',
      '..sss.oo...',
      'd.ooo......'
    ] },
    { dx: 9, dy: 4, g: [
      '.oooooo....',
      '.o.....o...',
      '.o....ooo..',
      '..o......o.',
      '..o....ooo.',
      '........o..',
      '........so.',
      '..oc.......',
      '.occc.oss..',
      '..cccccosso',
      '.occoccoooo',
      'docco.sso..',
      '.occosssso.',
      '..cc..ssso.',
      '.os...sssso',
      '.os..sossso',
      '.....soos.o',
      '.....so.ooo',
      '...s.so....',
      '..doss.....',
      'dzd.oso....',
      '.d...o.....'
    ] },
    { dx: 5, dy: 4, g: [
      '.....oooooo....',
      '.....o.....o...',
      '.....o....ooo..',
      '......o......o.',
      '......o......o.',
      '...........ooo.',
      '............o..',
      '.....occ.......',
      '.....occcossso.',
      '......cccc.ssso',
      '.....cccccsosso',
      '....occoccsoooo',
      '.....cco.sso...',
      '....occo.ssso..',
      '....o.s.ossso..',
      '....o.s.osssso.',
      '....o.s.o.ssso.',
      'd...o.s.o.osso.',
      'dz..o.sso..ooo.',
      '.dz...sso......',
      '.dzzdosso......',
      '..dzd.oso......',
      '...d...o.......'
    ] },
    { dx: 9, dy: 2, g: [
      'ddd........',
      '...........',
      '.o.....o...',
      '.ooo....oo.',
      '...o.....o.',
      '...o..o..o.',
      '...o...oss.',
      '...o...oss.',
      '........os.',
      '..oc....oso',
      '..occo.sso.',
      '...cc.csso.',
      '.occ.ossso.',
      'zocs.ossso.',
      '.os...osso.',
      '..s...osso.',
      '.os....oso.',
      '.os.....o..',
      '...........',
      '....o......',
      '...o.......'
    ] },
    { dx: 9, dy: -2, g: [
      '.ddooooo...',
      'ssoocccco..',
      'dsosocccco.',
      'dossocccco.',
      'doss.cc.cco',
      '..sso..occo',
      '.osso.so.so',
      '.oooosso.s.',
      '....ossoss.',
      '....ossoss.',
      '....osooss.',
      '....oo.oso.',
      '.......ooo.'
    ] },
    { dx: 9, dy: -14, g: [
      '......oooo....',
      '......ccco....',
      '......ccco....',
      '......ccodoooo',
      '......ccooccco',
      '.....ccoccccco',
      '....ccoccccco.',
      '..occcocccco..',
      '..occosccoooo.',
      '..ocoooooccco.',
      '..ooccoccccco.',
      '.socccocccco..',
      '.doccosccoo...',
      'sdoccooooso...',
      'dsococcosso...',
      'ssocccsosso...',
      'zzossss.oo....',
      '..ssssosso....',
      '.ossoosss.....',
      '.oooooooo.....'
    ] }
  ];
  const SHADOW_FLY_LOW = [
    '.....ggggggggggggggggggg.....',
    '..ggggggggggggggggggggggggg..',
    '.ggggggggggggggggggggggggggg.',
    '..ggggggggggggggggggggggggg..',
    '.....ggggggggggggggggggg.....'
  ];
  const SHADOW_FLY_HIGH = [
    '.......ggggggggggggggg.......',
    '....ggggggggggggggggggggg....',
    '...ggggggggggggggggggggggg...',
    '....ggggggggggggggggggggg....',
    '.......ggggggggggggggg.......'
  ];

  // --- OFFICIAL PONY TOWN 1:1 FEATHERED PEGASUS WING (drawn at bodyOx+7, bodyOy+2 -> exact x=32..40, y=35..42!) ---
  const PT_WING_FEATHERED = [
    '..........',
    '......ooo.',
    '...oooccso',
    '..occccooo',
    '.occooosso',
    '.occccsooo',
    '.occcooso.',
    '..osssoo..',
    '...ooo....'
  ];

  // --- TWILIGHT EXACT UNICORN HORN BASE (headOx - 5, headOy - 13 => x=15, y=2!) ---
  const PT_HORN_TWILIGHT_BASE = [
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.......PP....',
    '.......PoP...',
    '.......PooP..',
    '.......PocoP.',
    '........Poco.',
    '........Pocs.',
    '........Pos..',
    '.........Po..',
    '.........Po..'
  ];

  // Crisp 1-pixel star sprite helper for animated Twilight magic!
  function drawPixelStar(ctx, cx, cy, stage, pal) {
    // stage 0: 1px glint, 1: 3x3 cross, 2: 3x3 bright diamond, 3: full 5x5 star, 4: 3x3 fade, 5: 1px fade
    const px = (x, y, k) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      ctx.fillStyle = pal[k];
      ctx.fillRect(x, y, 1, 1);
    };
    if (stage === 0 || stage === 5) {
      px(cx, cy, stage === 0 ? 'p' : 'P');
    } else if (stage === 1 || stage === 4) {
      px(cx, cy, 'W');
      px(cx - 1, cy, 'p'); px(cx + 1, cy, 'p');
      px(cx, cy - 1, 'p'); px(cx, cy + 1, 'p');
    } else if (stage === 2) {
      px(cx, cy, 'W');
      px(cx - 1, cy, 'P'); px(cx + 1, cy, 'P');
      px(cx, cy - 1, 'P'); px(cx, cy + 1, 'P');
    } else if (stage === 3) {
      // Exact iconic 5x5 Twilight magic star from reference!
      px(cx, cy, 'W');
      px(cx - 1, cy, 'p'); px(cx + 1, cy, 'p');
      px(cx, cy - 1, 'p'); px(cx, cy + 1, 'p');
      px(cx - 2, cy, 'P'); px(cx + 2, cy, 'P');
      px(cx, cy - 2, 'P'); px(cx, cy + 2, 'P');
    }
  }

  // 8-frame silky-smooth looping unicorn magic aura + drifting pixel stars!
  // Anchor: ox = headOx - 5, oy = headOy - 13 (horn tip at ox+8, oy+10)
  function drawAnimatedTwilightMagic(ctx, ox, oy, magicFrame, pal) {
    const f = ((magicFrame || 0) % 8 + 8) % 8;

    // 1. Horn base with shimmering magic aura pulse climbing up the horn!
    const pulseRow = 18 - (f % 8); // travels upward from horn base (18) to tip (10)
    for (let y = 0; y < PT_HORN_TWILIGHT_BASE.length; y++) {
      const row = PT_HORN_TWILIGHT_BASE[y];
      for (let x = 0; x < row.length; x++) {
        let ch = row[x];
        if (ch === '.') continue;
        if (ch === 'P') {
          if (y === pulseRow || y === pulseRow - 1) ch = 'p';
          if (y === 10 && (f === 0 || f === 4)) ch = 'W'; // bright tip sparkle!
        }
        const col = pal[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }

    // Extra subtle 1px aura glints flickering right around the horn tip
    const tipGlints = [
      [6, 10], [10, 11], [7, 9], [11, 13], [6, 11], [9, 9], [10, 12], [7, 10]
    ];
    const tg = tipGlints[f];
    ctx.fillStyle = (f % 2 === 0) ? pal['p'] : pal['P'];
    ctx.fillRect(ox + tg[0], oy + tg[1], 1, 1);

    // 2. Three staggered pixel stars blooming & drifting gracefully upward!
    // Each path has 8 integer steps (frame 0 matches the exact iconic reference pose!)
    const starPaths = [
      // Star 1 (left-upper hero 5x5 star): blooms at exact ref (2,2) on f=0!
      [
        [2, 2, 3], [2, 1, 2], [1, 1, 4], [1, 0, 5],
        [6, 9, 0], [5, 7, 1], [4, 5, 2], [3, 3, 3]
      ],
      // Star 2 (right-upper diamond star): blooms at exact ref (7,5) on f=0!
      [
        [7, 5, 1], [7, 4, 3], [8, 2, 2], [8, 1, 4],
        [9, 0, 5], [9, 9, 0], [8, 7, 1], [7, 6, 2]
      ],
      // Star 3 (lower-left forehead sparkle): blooms at exact ref (4,9) on f=0!
      [
        [4, 9, 2], [4, 8, 3], [3, 7, 1], [2, 5, 4],
        [2, 4, 5], [10, 10, 0], [6, 10, 1], [5, 9, 2]
      ]
    ];

    for (let i = 0; i < starPaths.length; i++) {
      const [sx, sy, stage] = starPaths[i][f];
      drawPixelStar(ctx, ox + sx, oy + sy, stage, pal);
    }
  }

  // Generic crisp Unicorn Horn (for Rarity / custom unicorns, anchored at headOx + 1, headOy - 7)
  const PT_HORN_PLAIN = [
    '..vv....',
    '..vUv...',
    '...vuv..',
    '...vUuv.',
    '....vuwv',
    '....vuv.'
  ];

  // --- WINTER SCARF (anchored at bodyOx - 1, bodyOy + 1) ---
  const PT_SCARF = [
    '..QQQQQQ......',
    '.QryrryrQ.....',
    '.QqqyyqqQQQ...',
    '..QQQQQQryqQ..',
    '........QrqQ..',
    '.........QyQ..',
    '.........QQ...'
  ];

  // =========================================================================
  // EXACT OFFICIAL-VERIFIED MANE & TAIL LIBRARIES
  // =========================================================================

  // Behind-body / behind-wing flowing mane layer (drawn after tail, before far legs & torso — ideal for tall royal princesses!)
  const UNDER_BODY_MANES = {};

  // Back manes (optional behind-head layer for styles that use one; anchor headOx - 5, headOy + 1)
  const BACK_MANES = {
    none: [],
    breezy: [],
    bangs: [],
    poofy: [],
    spiky: [
      '.....................OOO..',
      '....................OM2O..',
      '...................OM26OO.',
      '...................OMM66MO',
      '...................OOM26O.',
      '..................OMM22SSO',
      '..................OOMM6SO.',
      '...................OM6SO..',
      '....................OOSO..'
    ],
    long: [
      '.....................OO...',
      '....................OMSO..',
      '...................OMMSO..',
      '...................OMMSO..',
      '..................OMMMSO..',
      '..................OMMMSO..',
      '..................OMMMSO..',
      '.................OMMMMSO..',
      '.................OMMMMSO..',
      '.................OMMMSSO..',
      '.................OMMMSSO..',
      '.................OMMMSSO..',
      '.................OMMMSSO..',
      '..................OMMSSO..',
      '..................OMMSSO..',
      '..................OMMSSO..',
      '..................OMMSSO..',
      '...................OMSSO..',
      '...................OMSSO..',
      '...................OSSO...',
      '....................OSO...',
      '.....................O....'
    ],
    curled: [
      '.....................OO...',
      '....................OMSO..',
      '...................OMMSO..',
      '...................OMMSSO.',
      '..................OMMMSSO.',
      '..................OMMMSSSO',
      '..................OOMMSSSO',
      '...................OMMSSO.',
      '..................OOMMSSO.',
      '..................OMMMSSO.',
      '...................OOMSSO.',
      '....................OSSO..'
    ]
  };

  // Front Manes (with per-style exact anchor offsets relative to headOx, headOy!)
  const FRONT_MANES = {
    none: { dx: 0, dy: 0, g: [] },

    // 1. EXACT 0-DIFF CLASSIC CYAN PONY (anchor: headOx - 5, headOy - 8 => x=15, y=7)
    breezy: {
      dx: -5, dy: -8, g: [
        '............OOOO...........',
        '..........OOMSO............',
        '.........OMMSO.............',
        '........OMMMSOOOOOOO.......',
        '........OMMMSOMMMMMMOO.....',
        '.....OOOOMMMSSSMMMMMMMOO...',
        '...OOMMMSOMMMSSSMMMMMMMMO..',
        '..OMMMMMSSSSSSSSSSSSSSSOOO.',
        '.OMMMMMSSSSSSSSSSS....OO...',
        '.OMMMSSSSSSSSSSSSS.....SO..',
        'OMMMSSSSSSSSSSSSSS......SO.',
        'OMMSSOOOOSSSSOOOOS......SO.',
        'OSSSO....OOSO....O......SO.',
        'OSSO.......O............SSO',
        'OSO.....................SSO',
        '.O......................OSO',
        '.O.......................OO',
        '......................O...O',
        '...................OMMSO...',
        '...................OMMSO...',
        '.................OOMMSSO...',
        '..................OSSSO....',
        '...................OSSO....',
        '...................SSSO....',
        '..................SSSO.....',
        '..................SSSO.....',
        '..................SSO......',
        '..................OO.......'
      ]
    },

    // 2. EXACT OFFICIAL-REFERENCE TWILIGHT SPARKLE MANE! (anchor: headOx - 6, headOy - 5 => x=14, y=10)
    // Solid continuous bangs behind horn + full blunt-cut striped neck mane!
    bangs: {
      dx: -6, dy: -5, g: [
        '......OOOOOOOOOO.........',
        '.....OMMMMMMMMMMOO.......',
        '....OMMMMMMMMMMM66O......',
        '...OMMMMMMMM6666666O.....',
        '...OMMMMMMM666622222O....',
        '..OMMMMMS666669222M......',
        '..OMMSS6666669222MS......',
        '.OSSSS66666669444SS......',
        '.OSSSO6666669444SSO......',
        '.OSSOO6666669444SSO......',
        '.OOOO.7777779999OOO......',
        '.........................',
        '.........................',
        '.........................',
        '.......................O.',
        '.....................OSO.',
        '....................OMSO.',
        '...................OMMSO.',
        '.................OOMMMSO.',
        '................OMMMMM67O',
        '................OMMMM667O',
        '................OMMM6624O',
        '................OSMM6624O',
        '................OSSM6224O',
        '.................OSS6249O',
        '.................OOS6249O',
        '..................OO749OO',
        '....................OOOO.'
      ]
    },

    // 3. EXACT OFFICIAL-REFERENCE PINKIE PIE CURLY MANE! (anchor: headOx - 10, headOy - 5 => x=10, y=10)
    poofy: {
      dx: -10, dy: -5, g: [
        '......OOO..........OOOOO...........',
        '....OOMMMOO.......OMMMM4OO.........',
        '...OMMMMMMMOO.OO.OM22MMM4SO........',
        '..OMMMMMMMMMMOSSOMMMM2MM4SSO.......',
        '..OMMMMMMMMMOSOMMMMMM2M2SSSO.......',
        '.OMMMMMMMMMMMOSMMMMM2MM....OOO.....',
        '.OMMMMMMMMMMSSSMMMM2MMS.....SSO....',
        '..OMMMSSSOOSSSSSMMMM4SS......SSO...',
        '..OMSSSOO..OOSSSSSSSS4S......S4O...',
        'O..OSSO......OSSSSOOOS4......S4SO..',
        'OO.OSSO......OSSOO...OO......4SSO..',
        'OSOSSO.......................SSSO..',
        '.OSSSO.......................SSO...',
        '..OOO.......................SSOO...',
        '.........................OOMMS4SO..',
        '........................OMMMMM4SO..',
        '........................MMMMMM4SSO.',
        '.......................OMMMMM2SSSO.',
        '.......................OOMM22MSSSO.',
        '.....................OOOSOMM2SSSO..',
        '....................OMMMOSSS4SSSO..',
        '...................OMMMMMMS4SSSO...',
        '...................OMMMM222SSOO....',
        '...................OSMMM2MMSSO.....',
        '...................OSSMM2MSSSO.....',
        '....................OO44SSSSO......',
        '....................OSSSSOOO.......',
        '....................OSSSSO.........',
        '.....................OSSSSOO.......',
        '......................OOOOO........'
      ]
    },

    // 4. Rainbow Dash Spiky Mane (seated cleanly on skull top & flush to near ear hx=13!)
    spiky: {
      dx: -5, dy: -6, g: [
        '........OOO..OOO..........',
        '.......OMMOOOMMOO.........',
        '......OMMMMMM22MOO........',
        '...OOOMMMM222266MMO.......',
        '..OMMMMMM222666MMMMO......',
        '.OMMMMM222666MMMMMMOO.....',
        '..OOMM22666MMMMMMM........',
        '.OMM666SSSSSSSSSSS........',
        'OMM66SSSSSSSSSSSSS........',
        '.OOMSSSSSSSSSSSSSS........',
        '..OOSOOOSSSOOOSSOO........',
        '...O.....O.....O..........'
      ]
    },

    // 5. Fluttershy / Applejack Long Soft Bangs (seated cleanly on skull top & flush to near ear hx=13!)
    long: {
      dx: -5, dy: -6, g: [
        '........OOOOOOOOO.........',
        '......OOMMMMMMMMMOO.......',
        '....OOMMMMMMMMMMMMMO......',
        '...OMMMMMMMMMMMMMMMMO.....',
        '..OMMMMMMMMMMMMMMMMMO.....',
        '.OMMMMMMMSSSSSSSSSSOO.....',
        '.OMMMMMSSSSSSSSSSS........',
        'OMMMMSSSSSSSSSSSSS........',
        'OMMMSSSSSSSSSSSSSS........',
        'OMMMSSSSSSSSSSSSSS........',
        'OMMMSSSOOOSSSSSSOO........',
        'OMMSSOO...OOOOOO..........',
        'OMSO......................',
        '.OO.......................'
      ]
    },

    // 6. Rarity / Curled Pompadour Mane (seated cleanly on skull top & flush to near ear hx=13!)
    curled: {
      dx: -5, dy: -6, g: [
        '......OOOOOOO.............',
        '....OOMMMMMMMOO...........',
        '...OMMMMMMMMMMMO..........',
        '..OMMMMMMMMMMMMMOO........',
        '.OMMMMMMMSMMMMMMMMO.......',
        'OMMMMMMMSSMMMMMMMMO.......',
        'OMMMMMMSSSSSSSSSSS........',
        'OMMMMMSSSSSSSSSSSS........',
        '.OOMMMSSSSSSSSSSSS........',
        '..OOMMSSSSSSSSSSSS........',
        '...OOOOOSSSOOOOOOO........',
        '........OOO...............'
      ]
    }
  };

  // --- EXACT OFFICIAL-VERIFIED TAILS (anchored relative to bodyOx, bodyOy) ---
  const TAILS = {
    none: { dx: 0, dy: 0, g: [] },

    // 1. EXACT 0-DIFF CLASSIC CYAN PONY LUSH S-CURVE TAIL (bodyOx + 15, bodyOy - 3 => x=39, y=29)
    breezy: {
      dx: 15, dy: -3,
      // Exact 1:1 seated/lying curled resting tail from Refs 3 & 4 (with 2px hidden root anchor behind rump so ZERO white pocket ever opens during boop_lie/kiss_lie/boop_sit!)
      sitDx: 19, sitDy: 5,
      lieDx: 26, lieDy: 0,
      sit: [
        '.....OOOOO....',
        '...OOMMMMMOO..',
        '..OMMMMMSSSSO.',
        'OOMMMSSSSOOOOO',
        'MMMMMMMMMMO...',
        'MMMMMMMMMMSO..',
        'MMMMMMMMMMSO..',
        'MMMMMMMMMMSSO.',
        'MMMMMMMMMMSSO.',
        'MMMMMMMMMSSSO.',
        'MSMMMMMSSSSO..',
        'SSSSSSSSSSO...',
        'SSSSSSSSSSO...',
        'SSSSSSSSOO....',
        '...OOOOOO.....'
      ],
      g: [
        '.......OOOOO.....',
        '.....OOMMMMMOO...',
        '....OMMMMMSSSSO..',
        '...OMMMSSSSOOOOO.',
        '..OMMMMMMMMMO....',
        'MMOMMMMMMMMMMO...',
        '.MMMMMMMMMMMMSO..',
        '..MMMMMMMMMMMSO..',
        '...MMMMMMMMMMSO..',
        '...MMMMMMMMMSSO..',
        '...MMMMMMMMMSO...',
        '...MMMMMMMMSSO...',
        '....MMMMMMMSSO...',
        '....SMMMMMSSO....',
        '....SSMMMSSSO....',
        '.....SSSSSSO.....',
        '......SSSSSO.....',
        '......SSSSSO....O',
        '......SSSSSSO..OO',
        '.......SSSSSSOOSO',
        '.......SSSSSSSSSO',
        '.......OSSSSSSSO.',
        '........OSSSSSO..',
        '.........OOOOO...'
      ]
    },

    // 2. EXACT OFFICIAL-REFERENCE TWILIGHT SPARKLE STRIPED TAIL! (full blunt-cut striped arch to ankles!)
    sleek: {
      dx: 15, dy: -2,
      sitDx: 18, sitDy: 5,
      lieMidDx: 22, lieMidDy: 2,
      lieDx: 24, lieDy: 0,
      sit: [
        '...OMMMMMMMOO.....',
        '..OMMMMMMMMMMO....',
        '.OMMMMMMMMMMMMO...',
        'OMMMM66666MMMMMO..',
        'MMM666226666MMMMO.',
        'MM66222222266MMMMO',
        'M6622MMMMM2266MMMO',
        '622MMMMMMMM266MMMO',
        '22MMMMOMMMM2266MMM',
        'MMMMOO.OOMMM266MMM',
        '.MOO....OMMM266SSS',
        '.........OSS477SSS',
        '.........OSS477SSO',
        '........OSS447SSSO',
        '........OSS47SSSO.',
        '.........OS47SSO..'
      ],
      g: [
        '..OOMMMMMMMMOO.....',
        '.OMMMMMMMMMMMMO....',
        'OMMMMM66MMMMMMMO...',
        'MMMM6666666MMMMMO..',
        'MMM6622222666MMMMO.',
        'MM622MMM22266MMMMO.',
        '6622MMMMMM2266MMMMO',
        '62MMMMMMMMM226MMMMO',
        '2MMMOOOOMMM2266MMMO',
        'MMMO...OMMMM266MMMO',
        'OOO.....OMMM266MMMM',
        '........OMMM226MMMM',
        '........OMMM2266MMM',
        '........OMMM2266MMM',
        '........OMMM2266MMM',
        '........OMMM226MMMM',
        '........OSSS226SSMM',
        '........OSSS226SSSO',
        '........OSSS447SSSO',
        '........OSSS477SSSO',
        '........OSSS477SOO.',
        '........OSS447OO...',
        '........OSS4OO.....',
        '.......OSSOO.......',
        '.......OOO.........',
        '...................'
      ]
    },

    // 3. EXACT OFFICIAL-REFERENCE PINKIE PIE MASSIVE COILED CLOUD TAIL! (bodyOx + 17, bodyOy - 7 => x=41, y=25)
    poofy: {
      dx: 14, dy: -7,
      useSitInMid: true,
      sitMidDx: 19, sitMidDy: 3,
      sitDx: 19, sitDy: 4,
      lieDx: 26, lieDy: -1,
      sit: [
        '.....OOOOOO.......',
        '...OOMMMMMMOO.....',
        '..OMM22222MMMO....',
        '.OOM2MMMMM2MMMO...',
        'MMMM2MMMMMM2MSO...',
        'MMMM4SSSMMM2MSSO..',
        'MMMMSSSSOOM22MMMO.',
        'MMMMM22MMMMMMM2MMO',
        'MMMM2MMMMMMMMM2MMO',
        'MMMM2MMOOMMMMM2MMO',
        'MMMMM2OOOMMMM2MMSO',
        'MMMMMM22MMMM2MMSSO',
        'MSSMMMM2222MMSSSO.',
        'SSSSSSSSMMMMSSSSO.',
        'SSSSSSSOOSSSSSOO..',
        '...OOOO..OOOOO....'
      ],
      g: [
        '.........OOOOOO.......',
        '.......OOSMMMMSOO.....',
        '.....OOSM22222MMSO....',
        '....OSM22MMMMM2MMSO...',
        '...OSM2MMMMMMMM2MMO...',
        '..OSS2MMMMMMMMM2MMO...',
        '.OSS4SMMMMMMMMM2MSO...',
        '.OS4SSSOOSMMMM2MSO....',
        'OS4SSOO..OSSM2SOO.....',
        '.S4SOSSOOSSS4SSSSOO...',
        '..SOSSOOSS24SSSSMMSO..',
        '...SSOOSM2MMMMMMMMMO..',
        '....SSOSMMM222222MMMO.',
        '......OSMMMMMMMMM2MMMO',
        '......OSMMMMMMMMMM2MMO',
        '......OSMMOOMMMMMM2MMO',
        '.......OSOSSOMMMMM2MO.',
        '.......OSOOOMMMMM2MMO.',
        '........OSMMMMM22MSO..',
        '.......OSSSSM22MSSO...',
        '.......OSSS44SSSSSSO..',
        '......OSSSMMS4SSSMMSO.',
        '......OSSMMMMM2MOOMMO.',
        '......OSSMMMMM2OSSOMO.',
        '.......OSMMMMM2MOOOO..',
        '.......OSSMMM2MMMMO...',
        '........OSSS2MMMMMO...',
        '.........OO4SSMMOO....',
        '...........OSSSSSSOO..',
        '...........OSSSSSOO...',
        '............OOOOO.....'
      ]
    },

    // 4. Rainbow Dash Spiky Tail (Classic fuller spiky silhouette + sit variant)
    spiky: {
      dx: 15, dy: -2, g: [
        '..OOMMMMMMOO......',
        '.OMMMMMMMMMMO.....',
        'OMMMMMMMMMMMMO....',
        'MMMM222222MMMMO...',
        'MM222666222MMMMO..',
        'M2266MM66622MMMO..',
        '266MMMMMM6622MMO..',
        '66MMMOOMM2222MSSO.',
        'MMMOO..OM66226677O',
        'OOO....OMM622MMMO.',
        '.......OMM622MMMO.',
        '........OM622MMO..',
        '.......OMM622MMO..',
        '.......OMM62222SO.',
        '.......OSS62MMSSO.',
        '.......OS74SSMOO..',
        '.......OSS74SO....',
        '........OS77SO....',
        '.........OOOOO....'
      ],
      sit: [
        '...OOMMMMOOO.....',
        '..OMMMMMMMMMO....',
        '.OMMMMMMMMMMMO...',
        'OMMMM2222MMMMMO..',
        'MMM22266222MMMMO.',
        'MM2266666622MMMO.',
        'M226MMMMM6622MMMO',
        '266MMMMMMM662MMMO',
        '6MMMOOOOOMM622MMO',
        '.MOO....OMM662MMO',
        '.........OM662MMO',
        '.........OM622MMO',
        '.........OS62SS4O',
        '.........OS7777SO',
        '..........OOOOOO.'
      ]
    },

    // 5. Long Flowing Tail (Lush ankle-grazing classic long tail + sit variant)
    long: {
      dx: 15, dy: -2, g: [
        '..OOMMMMMOOO.....',
        '.OMMMMMMMMMMO....',
        'OMMMMMMMMMMMMO...',
        'MMMMMMMMMMMMMMO..',
        'MMMMMMMMMMMMMMO..',
        'MMMMMSSSMMMMMMMO.',
        'MMMSSSSSSMMMMMMO.',
        'MSSSSOSSSSMMMMMO.',
        'SSSOO.OSSSMMMMMO.',
        'OOO....OSSMMMMMMO',
        '.......OSSMMMMMMO',
        '.......OSSMMMMMMO',
        '.......OSSMMMMMMO',
        '.......OSSMMMMMO.',
        '.......OSSMMMMMO.',
        '.......OSSMMMMMO.',
        '.......OSSMMMMMO.',
        '.......OSSMMMMMO.',
        '......OSSSMMMMMO.',
        '.......OSSMMMMO..',
        '.......OSSMMMMO..',
        '.......OSSMMMMOO.',
        '.......OSSSMSSSSO',
        '........OSSSSSSSO',
        '.........OSSSSSO.',
        '..........OOOOOO.'
      ],
      sit: [
        '...OOMMMMOOO.......',
        '..OMMMMMMMMMO......',
        '.OMMMMMMMMMMMO.....',
        'OMMMMMMMMMMMMMO....',
        'MMMMMMMMMMMMMMMO...',
        'MMMMMMSMMMMMMMMMO..',
        'MMMMSSSSSSMMMMMMO..',
        'MMMSSSSSSSSMMMMMO..',
        'MSSSSOOOSSSMMMMMMO.',
        'SSSOO...OSSSMMMMMO.',
        '..O.....OSSSMMMMMO.',
        '.........OSSMMMMMO.',
        '.........OSSMMMMSO.',
        '.........OSSMMSSSSO',
        '.........OSSSSSSSSO',
        '.........OOOOOOOOO.'
      ]
    },

    // 6. Curled Tail (Graceful vintage coiled tail + sit variant)
    curled: {
      dx: 15, dy: -2, g: [
        '..OOMMMMMMOO......',
        '.OMMMMMMMMMMO.....',
        'OMMMMMMMMMMMMO....',
        'MMMMMMMMMMMMMMO...',
        'MMMMMMMMMMMMMMO...',
        'MMMMSSSSMMMMMMMO..',
        'MMMSSSSSSSMMMMMO..',
        'MSSSSOOSSSMMMMMO..',
        'SSSOO..OSSMMMMMO..',
        'OOO....OSSSMMMMMO.',
        '.......OSSSMMMMMO.',
        '.......OSSSMMMMO..',
        '.......OSSMMMMMO..',
        '......OSSSMMMMMO..',
        '......OSSMMMMSSOO.',
        '......OSSMMMSSSSSO',
        '......OSSMMMOSSSSO',
        '......OSSSMMMSSSSO',
        '.......OSSMMMMSSO.',
        '.......OSSSSMMSSO.',
        '........OOOOOOOO..'
      ],
      sit: [
        '...OOMMMMOOO......',
        '..OMMMMMMMMMO.....',
        '.OMMMMMMMMMMMO....',
        'OMMMMMMMMMMMMMO...',
        'MMMMMMMMMMMMMMMO..',
        'MMMMMSSSMMMMMMMO..',
        'MMMMSSSSSSMMMMMMO.',
        'MMSSSSSSSSSMMMMMO.',
        'MSSSOOOOSSSMMMMMO.',
        '.SOO....OSSMMMMMO.',
        '........OSSMMMMSO.',
        '........OSSMMMSSSO',
        '........OSSMMSSSSO',
        '........OSSMMSSSSO',
        '........OSSSSSSSO.',
        '.........OOOOOOO..'
      ]
    }
  };

  // =========================================================================
  // MODULAR EXTENSION REGISTRIES (Populated by ponytown-parts.js!)
  // =========================================================================
  const EYE_STYLES = {
    classic: DUAL_EYES_CLASSIC,
    mare: DUAL_EYES_MARE
  };
  const MOUTHS = {
    smile: FACE_SMILE,
    open: FACE_OPEN_SMILE,
    happy: FACE_HAPPY_MOUTH,
    laugh: FACE_LAUGH,
    boop: FACE_BOOP,
    angry: FACE_ANGRY,
    sad: FACE_SAD,
    surprised: FACE_SURPRISED,
    chew0: FACE_CHEW_0,
    chew1: FACE_CHEW_1,
    chew2: FACE_CHEW_2,
    chew3: FACE_CHEW_3
  };
  const HATS = {};
  const GLASSES = {};
  const NECK_ACCS = {};
  const OUTFITS = {};
  const WINGS = { feathered: PT_WING_FEATHERED };
  const HORNS = { plain: PT_HORN_PLAIN };
  const ARCHETYPES = {};
  const ARCHETYPE_MUZZLES = {};
  const HOOKS = {};

  const EXPR_SET = { happy: 1, laugh: 1, sleep: 1, boop: 1, angry: 1, sad: 1, surprised: 1 };

  function normalizeExprOpts(exprOrOpts) {
    if (!exprOrOpts) return { expr: '', headTurn: false, headTurnTrans: 0, magicOn: undefined, eyeLookX: 0, eyeLookY: 0 };
    if (typeof exprOrOpts === 'string') {
      const e = exprOrOpts === 'neutral' ? 'surprised' : exprOrOpts;
      return { expr: e === 'normal' ? '' : e, headTurn: false, headTurnTrans: 0, magicOn: undefined, eyeLookX: 0, eyeLookY: 0 };
    }
    let e = exprOrOpts.expr || '';
    if (e === 'neutral') e = 'surprised';
    if (e === 'normal') e = '';
    const htt = exprOrOpts.headTurnTrans ? (Number(exprOrOpts.headTurnTrans) || 1) : 0;
    const magicOn = exprOrOpts.magicOn !== undefined ? !!exprOrOpts.magicOn : undefined;
    const rawLx = Number(exprOrOpts.eyeLookX) || 0;
    const rawLy = Number(exprOrOpts.eyeLookY) || 0;
    const eyeLookX = rawLx < 0 ? -1 : (rawLx > 0 ? 1 : 0);
    const eyeLookY = rawLy < 0 ? -1 : (rawLy > 0 ? 1 : 0);
    const earState = (exprOrOpts.earState === 'down' || exprOrOpts.earState === 'half' || exprOrOpts.earState === 'up') ? exprOrOpts.earState : '';
    return {
      expr: e,
      headTurn: !!exprOrOpts.headTurn,
      headTurnTrans: htt,
      magicOn,
      blush: !!exprOrOpts.blush,
      tears: !!exprOrOpts.tears,
      cry: !!exprOrOpts.cry,
      hearts: !!exprOrOpts.hearts,
      sleepZzz: exprOrOpts.sleepZzz !== undefined ? !!exprOrOpts.sleepZzz : (e === 'sleep'),
      ovFrame: Number(exprOrOpts.ovFrame) || 0,
      exprFrame: Number(exprOrOpts.exprFrame) || 0,
      eyeLookX,
      eyeLookY,
      earState,
      wingFlare: !!exprOrOpts.wingFlare
    };
  }

  // Shifts iris ('I' / 'i') pixels cleanly inside the white sclera ('W') of both 3/4 eye sockets
  // without altering lids, lashes, brows, or eyeshadow. lx, ly in {-1, 0, 1} in unflipped head space.
  function shiftEyeGrid(eyeGrid, lx, ly) {
    if (!eyeGrid || (!lx && !ly)) return eyeGrid;
    const rows = eyeGrid.map(r => r.split(''));
    const h = rows.length;
    const sockets = [
      { x0: 1, x1: 7 },   // left eye socket (facing-left far eye; supports 14px pony & 16px dragon grids)
      { x0: 7, x1: 16 }   // right eye socket (facing-left near eye)
    ];
    for (let si = 0; si < sockets.length; si++) {
      const sock = sockets[si];
      let minX = 99, maxX = -1, minY = 99, maxY = -1;
      let iMinX = 99, iMaxX = -1, iMinY = 99, iMaxY = -1;
      let hasIris = false;
      const origPupils = [];
      for (let y = 0; y < h; y++) {
        const row = rows[y];
        for (let x = sock.x0; x < Math.min(sock.x1, row.length); x++) {
          const ch = row[x];
          if (ch === 'W' || ch === 'I' || ch === 'i') {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            if (ch === 'I' || ch === 'i') {
              hasIris = true;
              if (x < iMinX) iMinX = x;
              if (x > iMaxX) iMaxX = x;
              if (y < iMinY) iMinY = y;
              if (y > iMaxY) iMaxY = y;
              if (ch === 'i') origPupils.push([x, y]);
            }
          }
        }
      }
      if (!hasIris) continue;

      const sockH = maxY - minY + 1;
      const irisW = iMaxX - iMinX + 1;
      const irisH = iMaxY - iMinY + 1;

      // Compute shifted iris bounds within the socket
      let tx0 = iMinX, tx1 = iMaxX;
      if (lx < 0) {
        tx0 = minX;
        tx1 = Math.min(maxX, minX + Math.max(0, irisW - 1));
      } else if (lx > 0) {
        tx1 = maxX;
        tx0 = Math.max(minX, maxX - Math.max(0, irisW - 1));
      }

      let ty0 = iMinY, ty1 = iMaxY;
      if (ly < 0 && sockH >= 3) {
        // Look UP: move iris up to top sclera row and expose bottom white sclera row!
        ty0 = minY;
        ty1 = Math.max(minY, Math.min(maxY - 1, minY + Math.max(1, irisH - 1)));
      } else if (ly > 0 && sockH >= 3) {
        // Look DOWN: expose extra top white sclera row and anchor iris at bottom!
        ty1 = maxY;
        ty0 = Math.min(maxY, Math.max(minY + 1, maxY - Math.max(1, Math.min(2, irisH - 1))));
      }

      // Repaint socket cells strictly inside existing {W, I, i} mask
      for (let y = minY; y <= maxY; y++) {
        const row = rows[y];
        for (let x = minX; x <= maxX; x++) {
          if (row[x] === 'W' || row[x] === 'I' || row[x] === 'i') {
            row[x] = (x >= tx0 && x <= tx1 && y >= ty0 && y <= ty1) ? 'I' : 'W';
          }
        }
      }
      // Re-apply shifted vertical slit pupil ('i') for dragon eyes if present
      if (origPupils.length) {
        const dx = tx0 - iMinX;
        const dy = ty0 - iMinY;
        for (let pi = 0; pi < origPupils.length; pi++) {
          const px = Math.max(tx0, Math.min(tx1, origPupils[pi][0] + dx));
          const py = Math.max(ty0, Math.min(ty1, origPupils[pi][1] + dy));
          if (rows[py] && rows[py][px] === 'I') rows[py][px] = 'i';
        }
      }
    }
    return rows.map(r => r.join(''));
  }
  const ANIM_EXPR_SET = { sneeze: 1, yawn: 1, wink: 1, silly_wink: 1, chew: 1 };

  function buildWingPalette(pal, cfg, effectiveWing) {
    const baseCol = (cfg && cfg.wingColor) || (cfg && cfg.coat) || pal['c'] || '#1fbdee';
    const wOut = makePTOutline(baseCol, 0.42);
    const batMem = (cfg && cfg.wingMembrane) || mixHex(baseCol, '#1d3268', 0.42);
    const batOut = makePTOutline(batMem, 0.42);
    if (effectiveWing === 'changeling') {
      const bugCol = (cfg && cfg.wingColor && cfg.wingColor !== cfg.coat) ? cfg.wingColor : '#88e8dc';
      const bugRgb = hexToRgb(bugCol);
      return Object.assign({}, pal, {
        'c': `rgba(${bugRgb.r},${bugRgb.g},${bugRgb.b},0.74)`,
        's': `rgba(${Math.round(bugRgb.r*0.78)},${Math.round(bugRgb.g*0.78)},${Math.round(bugRgb.b*0.78)},0.78)`,
        'z': `rgba(${Math.round(bugRgb.r*0.62)},${Math.round(bugRgb.g*0.62)},${Math.round(bugRgb.b*0.62)},0.82)`,
        'o': makePTOutline(bugCol, 0.46),
        'd': mulHex(makePTOutline(bugCol, 0.46), 0.80),
        'b': `rgba(${bugRgb.r},${bugRgb.g},${bugRgb.b},0.58)`,
        'v': `rgba(${Math.round(bugRgb.r*0.75)},${Math.round(bugRgb.g*0.75)},${Math.round(bugRgb.b*0.75)},0.66)`,
        'u': makePTOutline(bugCol, 0.46)
      });
    }
    return Object.assign({}, pal, {
      'c': baseCol,
      's': mulHex(baseCol, 0.80),
      'z': mulHex(baseCol, 0.64),
      'o': (cfg && cfg.wingColor && cfg.wingColor !== cfg.coat) ? wOut : pal['o'],
      'd': (cfg && cfg.wingColor && cfg.wingColor !== cfg.coat) ? mulHex(wOut, 0.80) : pal['d'],
      'b': batMem,
      'v': mulHex(batMem, 0.80),
      'u': batOut
    });
  }

  // Draws a 1px glowing magic rim around any custom horn grid + 3 animated orbiting pixel stars!
  function drawCustomHornMagic(ctx, hGrid, hx, hy, headOx, headOy, magicFrame, pal) {
    const auraCol = pal['P'] || '#ff30bd';
    const hiCol = pal['Q'] || '#ff69df';
    const h = hGrid.length;
    ctx.fillStyle = auraCol;
    for (let y = 0; y < h; y++) {
      const row = hGrid[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        // 4-neighbor 1px glowing halo around the horn!
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (let d = 0; d < 4; d++) {
          const nx = x + dirs[d][0], ny = y + dirs[d][1];
          const nch = (ny >= 0 && ny < h && nx >= 0 && nx < hGrid[ny].length) ? hGrid[ny][nx] : '.';
          if (nch === '.' || nch === ' ') {
            ctx.fillRect(hx + nx, hy + ny, 1, 1);
          }
        }
      }
    }
    drawGrid(ctx, hGrid, hx, hy, pal);
    // Subtle shimmering magic highlight at top tip of horn
    const f = ((magicFrame || 0) % 8 + 8) % 8;
    if (f % 2 === 0) {
      for (let y = 0; y < Math.min(2, h); y++) {
        const row = hGrid[y];
        for (let x = 0; x < row.length; x++) {
          if (row[x] !== '.' && row[x] !== ' ') {
            ctx.fillStyle = hiCol;
            ctx.fillRect(hx + x, hy + y, 1, 1);
            break;
          }
        }
      }
    }
    const starPaths = [
      [[2, 2, 3], [2, 1, 2], [1, 1, 4], [1, 0, 5], [6, 9, 0], [5, 7, 1], [4, 5, 2], [3, 3, 3]],
      [[7, 5, 1], [7, 4, 3], [8, 2, 2], [8, 1, 4], [9, 0, 5], [9, 9, 0], [8, 7, 1], [7, 6, 2]],
      [[4, 9, 2], [4, 8, 3], [3, 7, 1], [2, 5, 4], [2, 4, 5], [10, 10, 0], [6, 10, 1], [5, 9, 2]]
    ];
    for (let i = 0; i < starPaths.length; i++) {
      const [sx, sy, stg] = starPaths[i][f];
      drawPixelStar(ctx, headOx - 5 + sx, headOy - 13 + sy, stg, pal);
    }
  }

  // Resolves { eyeKey, mouthKey } for ANY pose + eyeState + explicit expression!
  // mouthKey === null means "use character's default cfg.mouthStyle / openSmile / smile".
  function resolveFaceExpr(pose, eyeState, expr, headTurnTrans) {
    let e = expr || '';
    if (e === 'neutral') e = 'surprised';
    if (e === 'normal') e = '';
    if (e === 'sneeze') e = 'angry';
    else if (e === 'yawn') e = 'sleepy';
    else if (e === 'wink') e = 'happy';
    else if (e === 'silly_wink') e = 'laugh';

    // Allow callers that pass an expression directly via eyeState!
    const eyeNorm = eyeState === 'neutral' ? 'surprised' : (eyeState || 'open');
    if (!e && EXPR_SET[eyeNorm]) {
      e = eyeNorm;
    }

    let res;
    if (e === 'calm') {
      res = { eyeKey: eyeNorm, mouthKey: 'neutral' };
    } else if (e && EXPR_SET[e]) {
      res = {
        eyeKey: e,
        mouthKey: (e === 'happy' || e === 'sleep') ? 'smile' : e
      };
    } else if (pose === 'boop') {
      res = { eyeKey: 'boop', mouthKey: 'boop' };
    } else if (pose === 'boop_mid') {
      res = { eyeKey: 'half', mouthKey: null };
    } else if (pose === 'happy') {
      res = { eyeKey: 'happy', mouthKey: 'smile' };
    } else {
      res = { eyeKey: eyeNorm, mouthKey: null };
    }

    // Crisp mid-swivel half-blink during headTurn transition (unless already closed/smiling)!
    if (headTurnTrans && res.eyeKey !== 'blink' && res.eyeKey !== 'sleep' && res.eyeKey !== 'boop' && res.eyeKey !== 'happy' && res.eyeKey !== 'laugh') {
      res = { eyeKey: 'half', mouthKey: res.mouthKey };
    }
    return res;
  }

  const GRID_BOUNDS_CACHE = new WeakMap();
  function measureGridBounds(grid) {
    if (!grid || !grid.length) return null;
    const cached = GRID_BOUNDS_CACHE.get(grid);
    if (cached) return cached;
    let minX = 999, maxX = -1, minY = 999, maxY = -1;
    for (let y = 0; y < grid.length; y++) {
      const r = grid[y];
      if (!r) continue;
      for (let x = 0; x < r.length; x++) {
        const ch = r[x];
        if (ch !== '.' && ch !== ' ') {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const res = maxX >= minX ? { minX, maxX, minY, maxY, w: maxX - minX + 1, h: maxY - minY + 1 } : null;
    if (res) GRID_BOUNDS_CACHE.set(grid, res);
    return res;
  }

  function resolveManeLayer(layer, pose, defaultDx, defaultDy) {
    if (!layer) return null;
    if (Array.isArray(layer)) {
      return layer.length ? { dx: defaultDx || 0, dy: defaultDy || 0, g: layer } : null;
    }
    const baseDx = layer.dx !== undefined ? layer.dx : (defaultDx || 0);
    const baseDy = layer.dy !== undefined ? layer.dy : (defaultDy || 0);
    if (pose === 'lie' && layer.lie && layer.lie.length) {
      return {
        dx: layer.lieDx !== undefined ? layer.lieDx : baseDx,
        dy: layer.lieDy !== undefined ? layer.lieDy : baseDy,
        g: layer.lie
      };
    }
    if (pose === 'lie_mid' && ((layer.lieMid && layer.lieMid.length) || (layer.lie && layer.lie.length))) {
      const g = (layer.lieMid && layer.lieMid.length) ? layer.lieMid : layer.lie;
      return {
        dx: layer.lieMidDx !== undefined ? layer.lieMidDx : (layer.lieDx !== undefined ? layer.lieDx : baseDx),
        dy: layer.lieMidDy !== undefined ? layer.lieMidDy : (layer.lieDy !== undefined ? layer.lieDy : baseDy),
        g
      };
    }
    if (pose === 'sit' && layer.sit && layer.sit.length) {
      return {
        dx: layer.sitDx !== undefined ? layer.sitDx : baseDx,
        dy: layer.sitDy !== undefined ? layer.sitDy : baseDy,
        g: layer.sit
      };
    }
    if (pose === 'sit_mid' && ((layer.sitMid && layer.sitMid.length) || (layer.useSitInMid && layer.sit && layer.sit.length))) {
      const g = (layer.sitMid && layer.sitMid.length) ? layer.sitMid : layer.sit;
      return {
        dx: layer.sitMidDx !== undefined ? layer.sitMidDx : (layer.sitDx !== undefined ? layer.sitDx : baseDx),
        dy: layer.sitMidDy !== undefined ? layer.sitMidDy : (layer.sitDy !== undefined ? layer.sitDy : baseDy),
        g
      };
    }
    return (layer.g && layer.g.length) ? { dx: baseDx, dy: baseDy, g: layer.g } : null;
  }

  function hairOutlineForChar(ch) {
    if (ch === '2' || ch === '4' || ch === '9') return '9';
    if (ch === '6' || ch === '7' || ch === '8') return '8';
    if (ch === '!' || ch === '@' || ch === '~') return '~';
    if (ch === '#' || ch === '$' || ch === '_') return '_';
    if (ch === '%' || ch === '^' || ch === '&') return '&';
    return 'O';
  }

  // Draws a mane or tail grid while cleanly re-sealing any pixels that would sink below maxBottomY on grounded poses!
  function drawManeGridSafe(ctx, grid, ox, oy, pal, maxBottomY) {
    if (!grid || !grid.length) return;
    if (maxBottomY === undefined || maxBottomY === null) {
      drawGrid(ctx, grid, ox, oy, pal);
      return;
    }
    const bb = measureGridBounds(grid);
    if (!bb || oy + bb.maxY <= maxBottomY) {
      drawGrid(ctx, grid, ox, oy, pal);
      return;
    }
    const maxRow = maxBottomY - oy;
    if (maxRow < 0) return;
    const clipped = grid.slice(0, Math.min(grid.length, maxRow + 1));
    const lastIdx = clipped.length - 1;
    if (lastIdx >= 0 && lastIdx < grid.length - 1) {
      const row = clipped[lastIdx];
      const below = grid[lastIdx + 1] || '';
      let sealed = '';
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') { sealed += ch; continue; }
        const bch = below[x] || '.';
        if (bch !== '.' && bch !== ' ') {
          sealed += hairOutlineForChar(ch);
        } else {
          sealed += ch;
        }
      }
      clipped[lastIdx] = sealed;
    }
    drawGrid(ctx, clipped, ox, oy, pal);
  }

  function drawUnderBodyMane(ctx, pal, cfg, underObj, headOx, headOy, maneDy, pose, actFrame, actAnchor, opts, magicFrame, maxBottomY) {
    if (!underObj) return;
    const effPose = actAnchor ? (actAnchor === 'stand' ? 'idle' : actAnchor) : pose;
    const resolved = resolveManeLayer(underObj, effPose, 0, 0);
    if (!resolved || !resolved.g || !resolved.g.length) return;
    const drawHeadOx = headOx + (opts && opts.headTurnTrans ? 1 : 0);
    const mx = drawHeadOx + resolved.dx;
    const my = headOy + resolved.dy + (maneDy || 0);
    const clampY = maxBottomY !== undefined ? maxBottomY : ((effPose === 'fly' || effPose === 'hop') ? 63 : 58);

    const paint = (tctx) => {
      drawManeGridSafe(tctx, resolved.g, mx, my, pal, clampY);
      if (HOOKS.afterUnderMane) HOOKS.afterUnderMane(tctx, pal, cfg, mx, my, magicFrame, resolved.g, clampY);
    };

    if (opts && opts.headTurn) {
      const { c: hc, ctx: hctx } = makeCanvas(W, H);
      paint(hctx);
      const flipAxis = (!actFrame && pose === 'boop') ? (2 * headOx + 21) : ((!actFrame && pose === 'boop_mid') ? (2 * headOx + 20) : (2 * headOx + 19));
      ctx.save();
      ctx.translate(flipAxis, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(hc, 0, 0);
      ctx.restore();
    } else {
      paint(ctx);
    }
  }

  // Helper: Draw tail anchored cleanly to rump for stand/walk/trot/sit_mid/sit/lie_mid/lie/boop_mid/boop!
  function drawPonyTail(ctx, pal, cfg, tailObj, pose, bodyOx, bodyOy, tailDx, tailDy, magicFrame) {
    if (!tailObj) return;
    let tx, ty, g;
    const isAirPose = (pose === 'fly' || pose === 'hop');
    const useSitGrid = tailObj.sit && tailObj.sit.length && (
      pose === 'sit' || pose === 'lie_mid' || pose === 'lie' || (pose === 'sit_mid' && tailObj.useSitInMid)
    );
    if (useSitGrid) {
      g = tailObj.sit;
      const bb = measureGridBounds(g);
      const sDx = tailObj.sitDx !== undefined ? tailObj.sitDx : 19;
      const sDy = tailObj.sitDy !== undefined ? tailObj.sitDy : 5;
      const smDx = tailObj.sitMidDx !== undefined ? tailObj.sitMidDx : sDx;
      const smDy = tailObj.sitMidDy !== undefined ? tailObj.sitMidDy : (sDy - 1);
      const lmDx = tailObj.lieMidDx !== undefined ? tailObj.lieMidDx : (sDx + 4);
      const lmDy = tailObj.lieMidDy !== undefined ? tailObj.lieMidDy : (sDy - 3);
      const lDx = tailObj.lieDx !== undefined ? tailObj.lieDx : 26;
      const lDy = tailObj.lieDy !== undefined ? tailObj.lieDy : 0;
      if (pose === 'sit_mid') {
        tx = bodyOx + smDx + tailDx;
        ty = bodyOy + smDy + tailDy;
      } else if (pose === 'sit') {
        tx = bodyOx + sDx + tailDx;
        ty = bodyOy + sDy + tailDy;
      } else if (pose === 'lie_mid') {
        tx = bodyOx + lmDx + tailDx;
        ty = bodyOy + lmDy + tailDy;
      } else {
        tx = bodyOx + lDx + tailDx;
        ty = bodyOy + lDy + tailDy;
      }
      if (bb) {
        if (tx + bb.maxX > W - 1) tx = (W - 1) - bb.maxX;
        if (ty + bb.maxY > 58) ty = 58 - bb.maxY;
        if (ty + bb.minY < 0) ty = -bb.minY;
      }
    } else if (tailObj.g && tailObj.g.length) {
      g = tailObj.g;
      const bb = measureGridBounds(g);
      const th = g.length;
      const tw = g[0] ? g[0].length : 0;
      const maxX = bb ? bb.maxX : (tw - 1);
      const maxY = bb ? bb.maxY : (th - 1);
      if (pose === 'sit_mid') {
        const dx = tailObj.sitMidDx !== undefined ? tailObj.sitMidDx : (tailObj.dx + 1);
        const dy = tailObj.sitMidDy !== undefined ? tailObj.sitMidDy : (tailObj.dy + 1);
        tx = Math.min(bodyOx + dx + tailDx, (W - 1) - maxX);
        ty = Math.min(bodyOy + dy + tailDy, 58 - maxY);
      } else if (pose === 'sit') {
        const dx = tailObj.sitDx !== undefined ? tailObj.sitDx : (tailObj.dx + 3);
        const dy = tailObj.sitDy !== undefined ? tailObj.sitDy : (tailObj.dy + 6);
        tx = Math.min(bodyOx + dx + tailDx, (W - 1) - maxX);
        ty = Math.min(bodyOy + dy + tailDy, 58 - maxY);
      } else if (pose === 'lie_mid') {
        const dx = tailObj.lieMidDx !== undefined ? tailObj.lieMidDx : (tailObj.dx + 6);
        const dy = tailObj.lieMidDy !== undefined ? tailObj.lieMidDy : (tailObj.dy + 4);
        tx = Math.min(bodyOx + dx + tailDx, (W - 1) - maxX);
        ty = Math.min(bodyOy + dy + tailDy, 58 - maxY);
      } else if (pose === 'lie') {
        const dx = tailObj.lieDx !== undefined ? tailObj.lieDx : (tailObj.dx + 10);
        const dy = tailObj.lieDy !== undefined ? tailObj.lieDy : (tailObj.dy + 3);
        tx = Math.min(bodyOx + dx + tailDx, (W - 1) - maxX);
        ty = Math.min(bodyOy + dy + tailDy, 58 - maxY);
      } else if (pose === 'boop_mid') {
        tx = bodyOx + tailObj.dx + tailDx;
        ty = bodyOy + tailObj.dy + tailDy;
      } else if (pose === 'boop') {
        tx = bodyOx + tailObj.dx + 2 + tailDx;
        ty = bodyOy + tailObj.dy + 1 + tailDy;
      } else {
        tx = bodyOx + tailObj.dx + tailDx;
        ty = bodyOy + tailObj.dy + tailDy;
      }
      if (tx + maxX > W - 1) tx = (W - 1) - maxX;
      if (!isAirPose && ty + maxY > 58) {
        // Gently lift long royal/floor tails by up to 4px when equipped on lower-torso mare/trot frames so tips kiss y=58 cleanly!
        const lift = Math.min(4, (ty + maxY) - 58);
        ty -= lift;
      }
      if (isAirPose && ty + maxY > H - 1) ty = (H - 1) - maxY;
      if (bb && ty + bb.minY < 0) ty = -bb.minY;
    } else {
      return;
    }
    const clampY = isAirPose ? (H - 1) : 58;
    drawManeGridSafe(ctx, g, tx, ty, pal, clampY);
    if (HOOKS.afterTail) HOOKS.afterTail(ctx, pal, cfg, tx, ty, magicFrame, g, clampY);
  }

  // Draws a cutie mark strictly clipped to the underlying body coat ('c'/'s') so NO pixel can EVER spill onto outlines, creases, or outside the body!
  function drawClippedMark(ctx, markGrid, mx, my, pal, bodyGrid, bx, by) {
    if (!markGrid || !markGrid.length) return;
    let mw = 0;
    for (let r = 0; r < markGrid.length; r++) {
      if (markGrid[r].length > mw) mw = markGrid[r].length;
    }
    const adjX = mw >= 6 ? mx - 1 : mx;
    const adjY = markGrid.length >= 7 ? my - 1 : my;
    if (!bodyGrid || !bodyGrid.length) { drawGrid(ctx, markGrid, adjX, adjY, pal); return; }
    for (let r = 0; r < markGrid.length; r++) {
      const row = markGrid[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === '.' || ch === ' ') continue;
        const col = pal[ch];
        if (!col) continue;
        const wx = adjX + c, wy = adjY + r;
        const br = wy - by, bc = wx - bx;
        const bch = (br >= 0 && br < bodyGrid.length && bc >= 0 && bc < bodyGrid[br].length) ? bodyGrid[br][bc] : '.';
        if (bch === 'c' || bch === 's') {
          ctx.fillStyle = col;
          ctx.fillRect(wx, wy, 1, 1);
        }
      }
    }
  }

  // Preserves mare outer eyelashes & glam eyeshadow across ALL official multi-frame action face patches!
  function applyMareLashesToActFace(tctx, face, drawHeadOx, headOy, pal, cfg, useMareEyes) {
    if (!useMareEyes || !face || !face.g) return;
    const fg = face.g, fdx = face.dx || 0, fdy = face.dy || 0;
    const cell = (hx, hy) => {
      const r = hy - fdy, c = hx - fdx;
      if (r < 0 || r >= fg.length || c < 0 || c >= fg[r].length) return '.';
      return fg[r][c];
    };
    const isGlam = cfg && cfg.eyeStyle === 'glam';
    tctx.fillStyle = pal['B'] || '#000000';

    // Check left eye (hx=1..4, hy=6..11) and right eye (hx=8..12, hy=6..11) independently!
    const eyes = [
      { x0: 1, x1: 4, lx: 0, cornerX: 1, shadowX0: 2, shadowX1: 4 },
      { x0: 8, x1: 12, lx: 13, cornerX: 12, shadowX0: 8, shadowX1: 11 }
    ];
    for (const eye of eyes) {
      let hasOpenW = false, hasTopW = false;
      const lidRows = [];
      for (let hy = 7; hy <= 10; hy++) {
        for (let hx = eye.x0; hx <= eye.x1; hx++) {
          const ch = cell(hx, hy);
          if (ch === 'W' || ch === 'I') {
            hasOpenW = true;
            if (hy === 7) hasTopW = true;
          }
        }
        if (cell(eye.cornerX, hy) === 'B' || (eye.cornerX === 12 && cell(11, hy) === 'B') || (eye.cornerX === 1 && cell(2, hy) === 'B')) lidRows.push(hy);
      }
      if (hasOpenW) {
        // Open or half-open eye -> exact DUAL_EYES_MARE outer lashes at hy+8 and hy+10!
        tctx.fillStyle = pal['B'] || '#000000';
        tctx.fillRect(drawHeadOx + eye.lx, headOy + 8, 1, 1);
        tctx.fillRect(drawHeadOx + eye.lx, headOy + 10, 1, 1);
        if (isGlam && hasTopW && pal['N']) {
          tctx.fillStyle = pal['N'];
          for (let sx = eye.shadowX0; sx <= eye.shadowX1; sx++) {
            tctx.fillRect(drawHeadOx + sx, headOy + 6, 1, 1);
          }
        }
      } else if (lidRows.length) {
        // Closed / happy / winking / kissing eye -> keep outer lash tick beside closed lid corner!
        tctx.fillStyle = pal['B'] || '#000000';
        const topLid = lidRows[0];
        const botLid = lidRows[lidRows.length - 1];
        tctx.fillRect(drawHeadOx + eye.lx, headOy + topLid, 1, 1);
        if (botLid !== topLid) tctx.fillRect(drawHeadOx + eye.lx, headOy + botLid, 1, 1);
      }
    }
  }

  // =========================================================================
  // EAR STATES ('up' 完全立起 / 'half' 耷拉一半 / 'down' 完全贴头) & 5-FRAME EAR-FLICK (抖耳朵)
  // + AUTOMATIC ALL-50-MANES EAR-CUTOUT SEALING & CONTOUR ADAPTATION
  // =========================================================================
  const EAR_FLICK_META = { frames: 5, dur: 105 };
  const STRIPPED_HEAD_CACHE = new WeakMap();
  const ADAPTED_MANE_CACHE = new Map();

  function stripHeadEars(headGrid) {
    if (!headGrid || headGrid.length < 7) return headGrid;
    const cached = STRIPPED_HEAD_CACHE.get(headGrid);
    if (cached) return cached;
    const out = headGrid.slice();
    out[0] = '...................';
    out[1] = '...................';
    out[2] = '...................';
    out[3] = '.....ooooooooo.....';
    out[4] = '...oocccccccccoo...';
    out[5] = '..occccccccccccco..';
    // Smooth the right temple edge on row 6 (removes upright ear outer rim 'so' while sealing skull cleanly)
    out[6] = out[6].slice(0, 16) + 'oo.';
    STRIPPED_HEAD_CACHE.set(headGrid, out);
    return out;
  }

  // Far-side ear overlays (drawn BEFORE eyes & frontMane — ZERO eye occlusion!)
  const EAR_FAR_GRIDS = {
    perk: {
      dx: 0, dy: -1,
      g: [
        'dddd..',
        'dsssd.',
        'dsdszd',
        'dsdsz.',
        'dsdoo.',
        'dso...'
      ]
    },
    tilt: {
      dx: -2, dy: 1,
      g: [
        '..dddd.',
        '.dssssd',
        'dsszzsd',
        '.dddssd',
        '....dd.'
      ]
    },
    half: {
      dx: -2, dy: 3,
      g: [
        '..dddd.',
        '.dssssd',
        'dsszzsd',
        'dddssd.',
        '.dddd..'
      ]
    },
    down: {
      dx: -1, dy: 4,
      g: [
        '..ddd.',
        '.dsssd',
        'dsszsd',
        'dszzd.',
        'dsszd.',
        '.dssd.',
        '..ddd.'
      ]
    },
    down_low: {
      dx: -1, dy: 5,
      g: [
        '..ddd.',
        '.dsssd',
        'dsszsd',
        'dszzd.',
        'dsszd.',
        '.dssd.',
        '..ddd.'
      ]
    }
  };

  // Near-side ear overlays (drawn AFTER frontMane & BEFORE hats/horn so ALL 3 angles & flick frames read crisply!)
  //   perk:     high upright bounce (+1px up)
  //   tilt:     ~35 deg flick-back transition
  //   half:     ~75 deg half-drooped outward (耷拉一半)
  //   down:     fully drooped pressed snugly down against the side of the head (完全耷拉贴着脑袋侧面!)
  //   down_low: 1px lower flutter during drooped-ear shake
  const EAR_NEAR_GRIDS = {
    perk: {
      dx: 13, dy: -1,
      g: [
        '.oooo.',
        'occcco',
        'occcco',
        'ococso',
        'ococso',
        'ococso',
        'ccccso',
        '.ccss.'
      ]
    },
    tilt: {
      dx: 13, dy: 1,
      g: [
        '....oooo.',
        '..oocccco',
        '.occcccso',
        'occooccso',
        'occsocsso',
        'ccccsooo.',
        '.ccsoo...'
      ]
    },
    half: {
      dx: 13, dy: 3,
      g: [
        '.oooo.....',
        'occccoooo.',
        'occcccccco',
        'occoocccso',
        'ccsssocsso',
        '.ccssssso.',
        '...ooooo..'
      ]
    },
    down: {
      dx: 13, dy: 5,
      g: [
        '.oooo..',
        'occcco.',
        'occccso',
        'ocoscso',
        'ocoscco',
        '.osssso',
        '..osso.',
        '...ooo.'
      ]
    },
    down_low: {
      dx: 13, dy: 6,
      g: [
        '.oooo..',
        'occcco.',
        'occccso',
        'ocoscso',
        'ocoscco',
        '.osssso',
        '..osso.',
        '...ooo.'
      ]
    }
  };

  // Resolve ear visual pose from resting earState ('up' | 'half' | 'down') + earFlick frame (0=rest, 1..5=flick, true->1)
  function resolveEarVisual(cfg, opts, earFlick) {
    const rawState = (opts && opts.earState) || (cfg && cfg.earState) || 'up';
    const baseState = (rawState === 'down' || rawState === 'half') ? rawState : 'up';
    const f = earFlick === true ? 1 : (Number(earFlick) || 0);
    if (f <= 0) {
      if (baseState === 'half') return { mode: 'half', custom: true, fillHair: true };
      if (baseState === 'down') return { mode: 'down', custom: true, fillHair: true };
      return { mode: 'up', custom: false, fillHair: false };
    }
    const idx = ((f - 1) % 5 + 5) % 5; // 0..4
    if (baseState === 'down') {
      // Adorable shy floppy-ear flutter against the side of the head!
      const seq = ['half', 'down_low', 'half', 'down_low', 'down'];
      return { mode: seq[idx], custom: true, fillHair: true };
    }
    if (baseState === 'half') {
      // Expressive half-drooped ear flap up & down before settling back to half!
      const seq = ['tilt', 'down', 'tilt', 'down', 'half'];
      return { mode: seq[idx], custom: true, fillHair: true };
    }
    // Lively upright double-twitch: 35 deg flick -> half droop -> high perk bounce -> 35 deg twitch -> perk settle!
    const seq = ['tilt', 'half', 'perk', 'tilt', 'perk'];
    const mode = seq[idx];
    return { mode, custom: true, fillHair: mode !== 'perk' };
  }

  // Seamlessly adapts ANY of the 50 front manes when ears leave the upright slot (half / down / flick):
  //   Pass 1: Fills enclosed upright-ear cutout windows (breezy, poofy, maud, royal_*, all 22 hair-pack manes)
  //           strictly outside the stripped skull contour & dissolves buried inner cutout outline rings.
  //   Pass 2: Bridges open-right gaps between frontMane & backMane (long, spiky, curled, rainbow_spiky, cheerilee, etc.).
  //   Pass 3: Rounds & seals raw un-outlined hair cliffs exposed on open-back manes (bangs, fluttershy, applejack, bigmac, filly_*).
  function adaptFrontManeForEars(maneId, frontMane, backMane) {
    if (!frontMane || !frontMane.g || !frontMane.g.length || maneId === 'none' || maneId === 'mohawk') {
      return frontMane;
    }
    const cacheKey = (maneId || '__anon') + '|' + (frontMane.dx || 0) + ',' + (frontMane.dy || 0) + ',' + frontMane.g.length;
    const cached = ADAPTED_MANE_CACHE.get(cacheKey);
    if (cached && cached.srcG === frontMane.g) return cached.out;

    const src = frontMane.g;
    const origH = src.length;
    const origW = src.reduce((m, r) => Math.max(m, r.length), 0);
    const padL = 1, padR = 4, padT = 1, padB = 1;
    const minHx = frontMane.dx - padL;
    const minHy = frontMane.dy - padT;
    const gw = origW + padL + padR;
    const gh = origH + padT + padB;

    const grid = [];
    for (let y = 0; y < gh; y++) grid.push(new Array(gw).fill('.'));
    for (let y = 0; y < origH; y++) {
      const row = src[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch !== '.' && ch !== ' ') grid[y + padT][x + padL] = ch;
      }
    }

    const get = (hx, hy) => {
      const gx = hx - minHx, gy = hy - minHy;
      if (gy < 0 || gy >= gh || gx < 0 || gx >= gw) return '.';
      return grid[gy][gx];
    };
    const set = (hx, hy, ch) => {
      const gx = hx - minHx, gy = hy - minHy;
      if (gy < 0 || gy >= gh || gx < 0 || gx >= gw) return;
      grid[gy][gx] = ch;
    };
    const isFilled = (hx, hy) => get(hx, hy) !== '.';
    const OUTLINE_CH = { 'O': 1, '9': 1, '8': 1, '~': 1, '_': 1, '&': 1 };
    const isOutline = (ch) => !!OUTLINE_CH[ch];
    const isInteriorHair = (ch) => ch !== '.' && !OUTLINE_CH[ch] && ch !== 'J' && ch !== 'L';
    const outlineFor = (ch) => {
      if (ch === '2' || ch === '4' || ch === '#') return '9';
      if (ch === '6' || ch === '7' || ch === '%' || ch === '^') return '8';
      return 'O';
    };
    const isSkull = (hx, hy) => {
      if (hy < 3) return false;
      if (hy === 3) return hx >= 5 && hx <= 13;
      if (hy === 4) return hx >= 3 && hx <= 15;
      if (hy === 5) return hx >= 2 && hx <= 16;
      return hx >= 1 && hx <= 17;
    };
    const hasBack = (hx, hy) => {
      if (!backMane || !backMane.length) return false;
      const by = hy - 1, bx = hx + 5;
      if (by < 0 || by >= backMane.length || bx < 0 || bx >= backMane[by].length) return false;
      const ch = backMane[by][bx];
      return ch !== '.' && ch !== ' ';
    };
    const sampleFill = (hx, hy) => {
      for (let k = 1; k <= 5; k++) { const c = get(hx - k, hy); if (isInteriorHair(c)) return c; }
      for (let k = 1; k <= 4; k++) { const c = get(hx, hy - k); if (isInteriorHair(c)) return c; }
      for (let k = 1; k <= 5; k++) { const c = get(hx + k, hy); if (isInteriorHair(c)) return c; }
      return 'S';
    };

    const filledSet = new Set();
    const markFilled = (hx, hy, ch) => {
      set(hx, hy, ch);
      filledSet.add(hx + ',' + hy);
    };

    // Pass 1: Fill ALL enclosed upright-ear cutout cavities (both near-ear hx=12..21 AND far-ear hx=0..5!) on hy = 0..6
    for (let hy = 0; hy <= 6; hy++) {
      let hx = 0;
      while (hx <= 21) {
        if (isFilled(hx, hy)) { hx++; continue; }
        // Find contiguous empty run [runStart..runEnd] bounded by filled frontMane on BOTH left and right
        // (or on the far-ear left side hx<=5, hy=1..4, bounded by frontMane on left & skull crown on right!)
        const runStart = hx;
        while (hx <= 21 && !isFilled(hx, hy) && !(hx <= 6 && isSkull(hx, hy)) && !(hx >= 13 && isSkull(hx, hy))) hx++;
        const runEnd = hx - 1;
        const leftWall = runStart - 1;
        const rightWall = hx;
        const runLen = runEnd - runStart + 1;
        const leftOk = isFilled(leftWall, hy) || (runStart >= 13 && hy >= 3 && hy <= 6 && isSkull(leftWall, hy));
        const rightOk = isFilled(rightWall, hy) || (runEnd <= 5 && hy >= 1 && hy <= 4 && isSkull(rightWall, hy));
        if (runLen <= 0 || runLen > 7 || !leftOk || !rightOk) { if (hx === runStart) hx++; continue; }
        // Skip lower cheek gap on left side (below far ear) where bangs intentionally frame face
        if (runEnd <= 6 && hy >= 5) continue;
        // Confirm roof hair exists directly above the cavity so we never bridge open sky
        let hasRoof = false;
        for (let rx = runStart; rx <= runEnd && !hasRoof; rx++) {
          for (let ry = Math.max(minHy, hy - 3); ry < hy; ry++) {
            if (isFilled(rx, ry)) { hasRoof = true; break; }
          }
        }
        if (!hasRoof) continue;
        for (let fx = runStart; fx <= runEnd; fx++) {
          if (isSkull(fx, hy) || isFilled(fx, hy)) continue;
          markFilled(fx, hy, sampleFill(fx, hy));
        }
      }
    }

    // Dissolve buried internal ear-window outline borders (O / 9 / 8) now surrounded inside solid hair
    if (filledSet.size > 0) {
      const toDissolve = [];
      for (let hy = 0; hy <= 5; hy++) {
        for (let hx = 10; hx <= 19; hx++) {
          const ch = get(hx, hy);
          if (!isOutline(ch)) continue;
          const touchesNew = filledSet.has((hx - 1) + ',' + hy) || filledSet.has((hx + 1) + ',' + hy) ||
                             filledSet.has(hx + ',' + (hy - 1)) || filledSet.has(hx + ',' + (hy + 1));
          if (!touchesNew) continue;
          if (isFilled(hx - 1, hy) && isFilled(hx + 1, hy) && isFilled(hx, hy - 1) && isFilled(hx, hy + 1)) {
            toDissolve.push([hx, hy]);
          }
        }
      }
      for (const [hx, hy] of toDissolve) {
        set(hx, hy, sampleFill(hx, hy));
      }
      // Ensure any top-exposed newly filled pixel gets a crisp 1px roof outline
      for (const key of filledSet) {
        const [hx, hy] = key.split(',').map(Number);
        if (!isFilled(hx, hy - 1)) {
          const ch = get(hx, hy);
          set(hx, hy - 1, outlineFor(ch));
        }
      }
    }

    // Pass 2: Bridge frontMane <-> backMane upright-ear gap on manes with back hair behind the ear slot
    if (filledSet.size < 4 && backMane && backMane.length) {
      let backHits = 0;
      for (let hy = 1; hy <= 4; hy++) {
        for (let hx = 14; hx <= 20; hx++) {
          if (hasBack(hx, hy)) backHits++;
        }
      }
      if (backHits >= 3) {
        const bridged = new Set();
        let maxBridgeX = -99;
        for (let hy = 1; hy <= 4; hy++) {
          let leftX = -99, rightB = -99;
          for (let hx = 16; hx >= 8; hx--) {
            if (isFilled(hx, hy)) { leftX = hx; break; }
          }
          if (leftX < 8) continue;
          for (let hx = leftX + 1; hx <= 20; hx++) {
            if (hasBack(hx, hy)) { rightB = hx; break; }
          }
          if (rightB <= leftX) continue;
          for (let hx = leftX + 1; hx <= rightB; hx++) {
            if (isSkull(hx, hy) || isFilled(hx, hy)) continue;
            const ch = sampleFill(hx, hy);
            set(hx, hy, ch);
            bridged.add(hx + ',' + hy);
            if (hx > maxBridgeX) maxBridgeX = hx;
          }
        }
        // Round row hy=0 smoothly down to meet the bridged crown/backMane
        if (bridged.size > 0) {
          let rx0 = -99, rxTop = -99;
          for (let hx = 18; hx >= 8; hx--) { if (isFilled(hx, 0)) { rx0 = hx; break; } }
          for (let hx = 18; hx >= 8; hx--) { if (isFilled(hx, -1)) { rxTop = hx; break; } }
          if (rx0 >= 8) {
            const target0 = Math.min(Math.max(rx0, maxBridgeX - 1), Math.max(rx0 + 2, rxTop));
            for (let hx = rx0 + 1; hx <= target0; hx++) {
              if (!isFilled(hx, 0) && !isSkull(hx, 0)) {
                set(hx, 0, sampleFill(hx, 0));
                bridged.add(hx + ',0');
              }
            }
          }
          // Outline top/right open edges of bridged pixels so silhouette is razor-sharp!
          const toOutline = [];
          for (const key of bridged) {
            const [hx, hy] = key.split(',').map(Number);
            const ch = get(hx, hy);
            if (!isFilled(hx, hy - 1) && !hasBack(hx, hy - 1)) toOutline.push([hx, hy - 1, outlineFor(ch)]);
            if (!isFilled(hx + 1, hy) && !hasBack(hx + 1, hy) && !isSkull(hx + 1, hy)) toOutline.push([hx + 1, hy, outlineFor(ch)]);
          }
          for (const [ox, oy, och] of toOutline) {
            if (!isFilled(ox, oy) && !isSkull(ox, oy)) set(ox, oy, och);
          }
        }
      }
    }

    // Pass 3: Seal & smoothly round exposed raw un-outlined right hair cliffs on open-back manes (bangs, fluttershy, applejack, bigmac, filly_*)
    let rxTop = -99;
    for (let hx = 18; hx >= 8; hx--) { if (isFilled(hx, -1)) { rxTop = hx; break; } }
    for (let hy = 0; hy <= 4; hy++) {
      let rx = -99;
      for (let hx = 17; hx >= 10; hx--) {
        if (isFilled(hx, hy)) { rx = hx; break; }
      }
      if (rx < 10) continue;
      const ch = get(rx, hy);
      if (isInteriorHair(ch) && !isFilled(rx + 1, hy) && !isSkull(rx + 1, hy) && !hasBack(rx + 1, hy)) {
        const outCh = outlineFor(ch);
        if (hy <= 2 && rxTop > rx && !isSkull(rx + 2, hy)) {
          set(rx + 1, hy, ch);
          if (!isFilled(rx + 2, hy)) set(rx + 2, hy, outCh);
          if (!isFilled(rx + 1, hy - 1)) set(rx + 1, hy - 1, outCh);
        } else {
          set(rx + 1, hy, outCh);
        }
      }
    }

    const out = {
      dx: minHx,
      dy: minHy,
      g: grid.map(r => r.join(''))
    };
    ADAPTED_MANE_CACHE.set(cacheKey, { srcG: frontMane.g, out });
    return out;
  }

  function drawFarEar(tctx, drawHeadOx, headOy, pal, mode) {
    const spec = EAR_FAR_GRIDS[mode];
    if (spec) drawGrid(tctx, spec.g, drawHeadOx + spec.dx, headOy + spec.dy, pal);
  }

  function drawNearEar(tctx, drawHeadOx, headOy, pal, mode) {
    const spec = EAR_NEAR_GRIDS[mode];
    if (spec) drawGrid(tctx, spec.g, drawHeadOx + spec.dx, headOy + spec.dy, pal);
  }

  function drawEarFlick(tctx, drawHeadOx, headOy, pal) {
    drawNearEar(tctx, drawHeadOx, headOy, pal, 'perk');
  }

  // =========================================================================
  // COMPOSITE RENDERER + FRAME CACHE
  // =========================================================================
  function renderPTFrame(pal, cfg, pose, frameIdx, eyeState, earFlick, facingRight, includeShadow, magicFrame, exprOrOpts) {
    const opts = normalizeExprOpts(exprOrOpts);
    // Canon lore (Scootaloo only): despite being a winged Pegasus, Scootaloo cannot fly — keep her grounded!
    if (cfg && (cfg.cannotFly || cfg.id === 'scootaloo')) {
      if (pose === 'fly') pose = 'idle';
      else if (pose === 'boop_fly') pose = 'boop';
      else if (pose === 'kiss_fly') pose = 'kiss';
      else if (pose === 'dance_fly') pose = 'dance';
    }
    // Allow specialized archetypes (baby_dragon Spike, draconequus Discord, filly, tall_alicorn, etc.)
    const archKey = cfg.bodyArchetype || 'mare';
    if (archKey !== 'mare' && ARCHETYPES[archKey]) {
      const customCanvas = ARCHETYPES[archKey](pal, cfg, pose, frameIdx, eyeState, earFlick, includeShadow, magicFrame, opts);
      if (customCanvas) {
        if (!facingRight) return customCanvas;
        const { c: flipped, ctx: fctx } = makeCanvas(W, H);
        fctx.translate(W, 0);
        fctx.scale(-1, 1);
        fctx.drawImage(customCanvas, 0, 0);
        return flipped;
      }
    }

    const { c, ctx } = makeCanvas(W, H);

    const isUnicorn = cfg.species === 'unicorn' || cfg.species === 'alicorn';
    const isPegasus = cfg.species === 'pegasus' || cfg.species === 'alicorn';
    const hasScarf = !!cfg.scarf || cfg.neckStyle === 'scarf';
    const useMareEyes = cfg.eyelash !== undefined ? !!cfg.eyelash : (cfg.id !== 'cyan');
    const isHornMagicOn = opts.magicOn !== undefined ? opts.magicOn : !!cfg.hornGlow;
    const hasZebraStripes = !!cfg.zebraStripes || cfg.coatPattern === 'zebra';
    const useOpenSmile = !!cfg.openSmile || cfg.mouthStyle === 'open';

    const frontMane = FRONT_MANES[cfg.maneStyle] || FRONT_MANES.breezy;
    const backMane = BACK_MANES[cfg.maneStyle] || BACK_MANES.breezy;
    const underMane = UNDER_BODY_MANES[cfg.maneStyle] || null;
    const tailObj = TAILS[cfg.tailStyle] || TAILS.breezy;
    const markGrid = CUTIE_MARKS[cfg.cutieMark] || CUTIE_MARKS.none;

    const EX = global.PonyTownExact && global.PonyTownExact._internals;
    // Support Official 1:1 Multi-Frame Pony Town Actions (dance, kiss, applause, sneeze, yawn, laugh_anim, nod, head_shake, wink, silly_wink, boop_sit/lie/fly, animated boop!)
    const officialAct = (EX && EX.OFFICIAL_ACTIONS && EX.OFFICIAL_ACTIONS[pose])
      ? EX.OFFICIAL_ACTIONS[pose] : null;
    const actFrame = officialAct
      ? officialAct.frames[officialAct.seq[((frameIdx || 0) % officialAct.seq.length + officialAct.seq.length) % officialAct.seq.length]]
      : null;
    const actAnchor = officialAct ? officialAct.anchor : null;

    // Exact 64x64 unified base anchors (canonical facing LEFT!)
    let bodyOx = 24, bodyOy = 32;
    let headOx = 20, headOy = 15;
    let neckOx = 24, neckOy = 32;
    let tailDx = 0, tailDy = 0;
    let maneDy = 0;

    if (actFrame) {
      headOx = actFrame.hx;
      headOy = actFrame.hy;
      bodyOx = actFrame.rx !== undefined ? actFrame.rx : (actAnchor === 'lie' ? 19 : 24);
      bodyOy = actFrame.ry !== undefined ? actFrame.ry : (actAnchor === 'sit' ? 38 : (actAnchor === 'lie' ? 43 : (actAnchor === 'fly' ? headOy + 17 : 32)));
      neckOx = headOx + 4;
      neckOy = headOy + 17;
      maneDy = 0;
    } else if (pose === 'idle' || pose === 'happy') {
      // Resting state: keep head/neck & tail rock-steady (ZERO vertical bobbing!)
    } else if (pose === 'trot' || pose === 'walk') {
      const f = ((frameIdx || 0) % 16 + 16) % 16;
      bodyOy = TROT16_BODY_Y[f];
      headOy = TROT16_HEAD_Y[f];
      neckOy = bodyOy;
      // Track exact TROT16 rump horizontal/vertical trajectory (ZERO white tail gap on ALL 16 frames!)
      tailDx = (f >= 12 && f <= 14) ? 0 : -1;
      tailDy = (f >= 12 && f <= 14) ? 1 : 0;
      maneDy = 0;
    } else if (pose === 'fly') {
      const f = ((frameIdx || 0) % 10 + 10) % 10;
      bodyOy = FLY10_BODY_Y[f];
      headOy = FLY10_HEAD_Y[f];
      neckOy = bodyOy;
      tailDy = (f >= 5 && f <= 8) ? 1 : 0;
    } else if (pose === 'sit_mid') {
      // Halfway crouch between Stand (headOy=15) & Sit (headOy=21): front legs planted, rump halfway down!
      bodyOx = 23; bodyOy = 35;
      headOx = 22; headOy = 18;
      neckOx = 26; neckOy = 35;
    } else if (pose === 'sit') {
      // Exact Ref 3 (03_sit): shadow fixed at (16, 54), hooves land on y=57..59!
      bodyOx = 24; bodyOy = 38;
      headOx = 23; headOy = 21;
      neckOx = 27; neckOy = 38;
    } else if (pose === 'lie_mid') {
      // Halfway fold between Sit (headOy=21) & Lie (headOy=26): front knees folding forward!
      bodyOx = 21; bodyOy = 41;
      headOx = 23; headOy = 24;
      neckOx = 27; neckOy = 41;
    } else if (pose === 'lie') {
      // Exact Ref 4 (04_lie): wider shadow at (15, 55), front & hind hooves land on y=58..59!
      bodyOx = 19; bodyOy = 43;
      headOx = 23; headOy = 26;
      neckOx = 27; neckOy = 43;
    } else if (pose === 'boop_mid') {
      // Halfway hoof-raise between Stand & Boop: gentle forward lean + near front hoof halfway up!
      bodyOx = 21; bodyOy = 32;
      headOx = 17; headOy = 15;
      neckOx = 21; neckOy = 32;
    } else if (pose === 'boop') {
      // Exact Ref 7 (07_boop): shadow fixed at (16, 54), leans forward with raised bent front hoof!
      bodyOx = 18; bodyOy = 32;
      headOx = 14; headOy = 15;
      neckOx = 19; neckOy = 32;
    } else if (pose === 'hop') {
      const hf = ((frameIdx || 0) % 5 + 5) % 5;
      bodyOy += HOP5_BODY_DY[hf];
      headOy += HOP5_HEAD_DY[hf];
      neckOy = bodyOy;
      tailDy += HOP5_TAIL_DY[hf];
      maneDy += HOP5_MANE_DY[hf];
    }

    // Support pose-independent animated facial expressions (sneeze, yawn, wink, silly_wink — work while sitting/lying/moving!)
    const exprAct = (!actFrame && ANIM_EXPR_SET[opts.expr] && EX && EX.OFFICIAL_ACTIONS && EX.OFFICIAL_ACTIONS[opts.expr])
      ? EX.OFFICIAL_ACTIONS[opts.expr] : null;
    const exprActFrame = exprAct
      ? exprAct.frames[exprAct.seq[((opts.exprFrame || 0) % exprAct.seq.length + exprAct.seq.length) % exprAct.seq.length]]
      : null;
    if (exprActFrame) {
      headOx += (exprActFrame.hx - 20);
      headOy += (exprActFrame.hy - 15);
    }

    // 0. Flat Pony Town Ground Shadow
    if (includeShadow) {
      if (pose === 'lie' || actAnchor === 'lie') drawGrid(ctx, SHADOW_LIE, 15, 55, pal);
      else if (pose === 'lie_mid') drawGrid(ctx, SHADOW_LIE_MID, 15, 55, pal);
      else if (pose === 'fly' || actAnchor === 'fly') {
        const f = ((frameIdx || 0) % 10 + 10) % 10;
        drawGrid(ctx, (f >= 5 && f <= 8) ? SHADOW_FLY_HIGH : SHADOW_FLY_LOW, 17, 54, pal);
      } else if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        if (hf === 2) drawGrid(ctx, SHADOW_FLY_HIGH, 17, 54, pal);
        else if (hf === 1 || hf === 3) drawGrid(ctx, SHADOW_FLY_LOW, 17, 54, pal);
        else drawGrid(ctx, SHADOW_STAND, 16, 54, pal);
      } else drawGrid(ctx, SHADOW_STAND, 16, 54, pal);
    }

    // 0b. Lowest sprite layer: behind-body / behind-tail / behind-wing flowing mane (royal princesses & extra-long manes!)
    if (underMane) {
      drawUnderBodyMane(ctx, pal, cfg, underMane, headOx, headOy, maneDy, pose, actFrame, actAnchor, opts, magicFrame);
    }

    // 1. Tail (rooted deeply behind rump — above under-body mane, behind body & legs!)
    const tailPose = actAnchor ? (actAnchor === 'stand' ? 'idle' : actAnchor) : pose;
    drawPonyTail(ctx, pal, cfg, tailObj, tailPose, bodyOx, bodyOy, tailDx, tailDy, magicFrame);

    const drawLeg = (legObj, oyShift, isFar, isFront) => {
      const ly = legObj.oy + (oyShift || 0);
      drawGrid(ctx, legObj.g, legObj.ox, ly, pal);
      if (HOOKS.paintLegHoof) HOOKS.paintLegHoof(ctx, legObj.g, legObj.ox, ly, pal, cfg, 'mare', isFar, isFront);
    };

    // 2. Far Legs (ends at y=57, 1px higher than near legs!)
    if (!actFrame) {
      if (pose === 'idle' || pose === 'happy') {
        drawLeg(LEG_FF_IDLE, 0, true, true);
        drawLeg(LEG_HF_IDLE, 0, true, false);
      } else if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        const legDy = (hf === 0 || hf === 4) ? 0 : HOP5_BODY_DY[hf];
        drawLeg(HOP5_FF[hf], legDy, true, true);
        drawLeg(HOP5_HF[hf], legDy, true, false);
      }
    }

    // 3. Body / Torso + Cutie Mark (strictly clipped to coat interior so ZERO pixels ever spill onto outlines/creases!)
    let activeBodyG = null, activeBodyBx = bodyOx, activeBodyBy = bodyOy;
    if (actFrame) {
      activeBodyG = actFrame.g; activeBodyBx = actFrame.bx; activeBodyBy = actFrame.by;
      drawGrid(ctx, actFrame.g, actFrame.bx, actFrame.by, pal);
      if (HOOKS.paintPoseHooves) HOOKS.paintPoseHooves(ctx, 'trot16', actFrame.bx, actFrame.by, pal, cfg, 'mare', actFrame.g);
      if (markGrid.length && cfg.outfitStyle !== 'maud_dress') {
        const mx = actFrame.cm ? actFrame.cm[0] : (actAnchor === 'sit' ? bodyOx + 16 : actAnchor === 'lie' ? bodyOx + 22 : bodyOx + 13);
        const my = actFrame.cm ? actFrame.cm[1] : (actAnchor === 'sit' ? bodyOy + 11 : actAnchor === 'lie' ? bodyOy + 6 : bodyOy + 4);
        drawClippedMark(ctx, markGrid, mx, my, pal, activeBodyG, activeBodyBx, activeBodyBy);
      }
    } else if (pose === 'trot' || pose === 'walk') {
      const f = ((frameIdx || 0) % 16 + 16) % 16;
      const tf = TROT16_FRAMES[f];
      activeBodyG = tf.g; activeBodyBx = tf.ox; activeBodyBy = tf.oy;
      drawGrid(ctx, tf.g, tf.ox, tf.oy, pal);
      if (HOOKS.paintPoseHooves) HOOKS.paintPoseHooves(ctx, 'trot16', tf.ox, tf.oy, pal, cfg, 'mare', tf.g);
      if (markGrid.length && cfg.outfitStyle !== 'maud_dress') {
        const mx = (cfg.cutieMark === 'balloon' ? bodyOx + 11 : (cfg.cutieMark === 'star' ? bodyOx + 14 : bodyOx + 13)) + tailDx;
        const my = (cfg.cutieMark === 'balloon' ? bodyOy + 4 : (cfg.cutieMark === 'star' ? bodyOy + 5 : bodyOy + 4)) + tailDy;
        drawClippedMark(ctx, markGrid, mx, my, pal, activeBodyG, activeBodyBx, activeBodyBy);
      }
    } else if (pose === 'fly') {
      const fbx = bodyOx + FLY_BODY_LEGS.dx;
      const fby = bodyOy + FLY_BODY_LEGS.dy;
      activeBodyG = FLY_BODY_LEGS.g; activeBodyBx = fbx; activeBodyBy = fby;
      drawGrid(ctx, FLY_BODY_LEGS.g, fbx, fby, pal);
      if (HOOKS.paintPoseHooves) HOOKS.paintPoseHooves(ctx, 'fly', fbx, fby, pal, cfg, 'mare', FLY_BODY_LEGS.g);
      if (markGrid.length && cfg.outfitStyle !== 'maud_dress') {
        const mx = cfg.cutieMark === 'balloon' ? bodyOx + 11 : (cfg.cutieMark === 'star' ? bodyOx + 14 : bodyOx + 13);
        const my = cfg.cutieMark === 'balloon' ? bodyOy + 4 : (cfg.cutieMark === 'star' ? bodyOy + 5 : bodyOy + 4);
        drawClippedMark(ctx, markGrid, mx, my, pal, activeBodyG, activeBodyBx, activeBodyBy);
      }
    } else if (pose === 'sit_mid') {
      activeBodyG = BODY_SIT_MID;
      drawGrid(ctx, BODY_SIT_MID, bodyOx, bodyOy, pal);
      if (HOOKS.paintPoseHooves) HOOKS.paintPoseHooves(ctx, 'sit_mid', bodyOx, bodyOy, pal, cfg, 'mare');
      if (markGrid.length && cfg.outfitStyle !== 'maud_dress') drawClippedMark(ctx, markGrid, bodyOx + 16, bodyOy + 8, pal, activeBodyG, activeBodyBx, activeBodyBy);
    } else if (pose === 'sit') {
      activeBodyG = BODY_SIT;
      drawGrid(ctx, BODY_SIT, bodyOx, bodyOy, pal);
      if (HOOKS.paintPoseHooves) HOOKS.paintPoseHooves(ctx, 'sit', bodyOx, bodyOy, pal, cfg, 'mare');
      if (markGrid.length && cfg.outfitStyle !== 'maud_dress') drawClippedMark(ctx, markGrid, bodyOx + 16, bodyOy + 11, pal, activeBodyG, activeBodyBx, activeBodyBy);
    } else if (pose === 'lie_mid') {
      activeBodyG = BODY_LIE_MID;
      drawGrid(ctx, BODY_LIE_MID, bodyOx, bodyOy, pal);
      if (HOOKS.paintPoseHooves) HOOKS.paintPoseHooves(ctx, 'lie_mid', bodyOx, bodyOy, pal, cfg, 'mare');
      if (markGrid.length && cfg.outfitStyle !== 'maud_dress') drawClippedMark(ctx, markGrid, bodyOx + 19, bodyOy + 7, pal, activeBodyG, activeBodyBx, activeBodyBy);
    } else if (pose === 'lie') {
      activeBodyG = BODY_LIE;
      drawGrid(ctx, BODY_LIE, bodyOx, bodyOy, pal);
      if (HOOKS.paintPoseHooves) HOOKS.paintPoseHooves(ctx, 'lie', bodyOx, bodyOy, pal, cfg, 'mare');
      if (markGrid.length && cfg.outfitStyle !== 'maud_dress') drawClippedMark(ctx, markGrid, bodyOx + 22, bodyOy + 6, pal, activeBodyG, activeBodyBx, activeBodyBy);
    } else if (pose === 'boop_mid') {
      activeBodyG = BODY_BOOP_MID;
      drawGrid(ctx, BODY_BOOP_MID, bodyOx, bodyOy, pal);
      if (HOOKS.paintPoseHooves) HOOKS.paintPoseHooves(ctx, 'boop_mid', bodyOx, bodyOy, pal, cfg, 'mare');
      if (markGrid.length && cfg.outfitStyle !== 'maud_dress') drawClippedMark(ctx, markGrid, bodyOx + 13, bodyOy + 4, pal, activeBodyG, activeBodyBx, activeBodyBy);
    } else if (pose === 'boop') {
      activeBodyG = BODY_BOOP;
      drawGrid(ctx, BODY_BOOP, bodyOx, bodyOy, pal);
      if (HOOKS.paintPoseHooves) HOOKS.paintPoseHooves(ctx, 'boop', bodyOx, bodyOy, pal, cfg, 'mare');
      if (markGrid.length && cfg.outfitStyle !== 'maud_dress') drawClippedMark(ctx, markGrid, bodyOx + 14, bodyOy + 4, pal, activeBodyG, activeBodyBx, activeBodyBy);
    } else {
      const movingBody = (pose === 'trot' || pose === 'walk' || pose === 'hop');
      activeBodyG = movingBody ? BODY_MOVE : BODY_STAND;
      drawGrid(ctx, activeBodyG, bodyOx, bodyOy, pal);
      if (markGrid.length && cfg.outfitStyle !== 'maud_dress') {
        const mx = (cfg.cutieMark === 'balloon' ? bodyOx + 11 : (cfg.cutieMark === 'star' ? bodyOx + 14 : bodyOx + 13)) + tailDx;
        const my = (cfg.cutieMark === 'balloon' ? bodyOy + 4 : (cfg.cutieMark === 'star' ? bodyOy + 5 : bodyOy + 4)) + tailDy;
        drawClippedMark(ctx, markGrid, mx, my, pal, activeBodyG, activeBodyBx, activeBodyBy);
      }
    }

    // 4. Near Legs (ends at y=58!)
    if (!actFrame) {
      if (pose === 'idle' || pose === 'happy') {
        drawLeg(LEG_FN_IDLE, 0, false, true);
        drawLeg(LEG_HN_IDLE, 0, false, false);
      } else if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        const legDy = (hf === 0 || hf === 4) ? 0 : HOP5_BODY_DY[hf];
        drawLeg(HOP5_FN[hf], legDy, false, true);
        drawLeg(HOP5_HN[hf], legDy, false, false);
      }
    }

    // 4a. Optional Zebra Coat Pattern Stripes (pure coat pattern — works on standard mare too!)
    const effPose = actAnchor ? (actAnchor === 'stand' ? 'idle' : actAnchor) : pose;
    if (hasZebraStripes) {
      ctx.fillStyle = pal['T'];
      const zStripes = effPose === 'sit_mid'
        ? [[bodyOx + 8, bodyOy + 5, 3, 2], [bodyOx + 9, bodyOy + 9, 3, 2], [bodyOx + 14, bodyOy + 11, 3, 2], [bodyOx + 15, bodyOy + 15, 3, 1]]
        : effPose === 'sit'
        ? [[bodyOx + 7, bodyOy + 6, 3, 2], [bodyOx + 8, bodyOy + 10, 3, 2], [bodyOx + 13, bodyOy + 14, 3, 1], [bodyOx + 13, bodyOy + 17, 3, 1]]
        : effPose === 'lie_mid'
        ? [[bodyOx + 11, bodyOy + 5, 2, 4], [bodyOx + 15, bodyOy + 5, 2, 4], [bodyOx + 19, bodyOy + 6, 2, 4]]
        : effPose === 'lie'
        ? [[bodyOx + 13, bodyOy + 5, 2, 4], [bodyOx + 17, bodyOy + 5, 2, 4], [bodyOx + 21, bodyOy + 6, 2, 4]]
        : (effPose === 'boop' || effPose === 'boop_mid')
        ? [[bodyOx + 9, bodyOy + 4, 2, 4], [bodyOx + 13, bodyOy + 4, 2, 5], [bodyOx + 5, bodyOy + 6, 3, 2], [bodyOx + 5, bodyOy + 9, 3, 2]]
        : [[bodyOx + 9, bodyOy + 4, 2, 4], [bodyOx + 13, bodyOy + 4, 2, 5], [bodyOx + 4, bodyOy + 6, 3, 2], [bodyOx + 4, bodyOy + 9, 3, 2]];
      for (const [sx, sy, sw, sh] of zStripes) ctx.fillRect(sx, sy, sw, sh);
      if (pose === 'idle' || pose === 'happy') {
        ctx.fillRect(28, 49, 3, 1); ctx.fillRect(27, 52, 4, 1);
        ctx.fillRect(41, 49, 3, 1); ctx.fillRect(41, 52, 4, 1);
      }
      // Re-draw cutie mark crisply on top of stripes if present!
      if (markGrid.length && cfg.outfitStyle !== 'maud_dress') {
        const mx = (actFrame && actFrame.cm) ? actFrame.cm[0] : (effPose === 'sit' ? bodyOx + 16 : effPose === 'sit_mid' ? bodyOx + 16 : effPose === 'lie_mid' ? bodyOx + 19 : effPose === 'lie' ? bodyOx + 22 : effPose === 'boop' ? bodyOx + 14 : effPose === 'boop_mid' ? bodyOx + 13 : (cfg.cutieMark === 'balloon' ? bodyOx + 11 : (cfg.cutieMark === 'star' ? bodyOx + 14 : bodyOx + 13)));
        const my = (actFrame && actFrame.cm) ? actFrame.cm[1] : (effPose === 'sit' ? bodyOy + 11 : effPose === 'sit_mid' ? bodyOy + 8 : effPose === 'lie_mid' ? bodyOy + 7 : effPose === 'lie' ? bodyOy + 6 : (cfg.cutieMark === 'star' ? bodyOy + 5 : bodyOy + 4));
        drawClippedMark(ctx, markGrid, mx, my, pal, activeBodyG, activeBodyBx, activeBodyBy);
      }
    }

    // 4b. Body Outfits (Maud dress, Trixie starry cloak — ground-draping sit/lie + live torso-locked dynamic actions!)
    if (cfg.outfitStyle && OUTFITS[cfg.outfitStyle]) {
      if (HOOKS.drawOutfit) {
        HOOKS.drawOutfit(ctx, pal, cfg.outfitStyle, pose, actAnchor, bodyOx, bodyOy, neckOx, neckOy, frameIdx);
      } else {
        const outObj = OUTFITS[cfg.outfitStyle];
        const oKey = actAnchor ? (actAnchor === 'stand' ? 'g' : actAnchor) : pose;
        const g = outObj[oKey] || outObj.g;
        const oxOff = (outObj[oKey + 'Dx'] !== undefined) ? outObj[oKey + 'Dx'] : (outObj.dx || 0);
        const oyOff = (outObj[oKey + 'Dy'] !== undefined) ? outObj[oKey + 'Dy'] : (outObj.dy || 0);
        if (g) drawGrid(ctx, g, bodyOx + oxOff, bodyOy + oyOff, pal);
      }
    }

    // 5. Wings (supports resting + ALL 4 OFFICIAL FLYING WING STYLES: feathered, bat, royal, tiny/changeling!)
    const effectiveWing = cfg.wingStyle !== undefined ? cfg.wingStyle : (isPegasus ? 'feathered' : 'none');
    if (effectiveWing && effectiveWing !== 'none') {
      const wingPal = buildWingPalette(pal, cfg, effectiveWing);
      const flyBank = (EX && EX.FLY_WINGS_BY_STYLE && EX.FLY_WINGS_BY_STYLE[effectiveWing]) || FLY10_WINGS;
      if (pose === 'fly' || actAnchor === 'fly') {
        const f = ((frameIdx || 0) % flyBank.length + flyBank.length) % flyBank.length;
        const fw = flyBank[f];
        drawGrid(ctx, fw.g, bodyOx + fw.dx, bodyOy + fw.dy, wingPal);
      } else if (pose === 'hop' && (((frameIdx || 0) % 5 + 5) % 5 === 1 || ((frameIdx || 0) % 5 + 5) % 5 === 2 || opts.wingFlare)) {
        // Celebratory wing-flare during peak of jump / takeoff & braking flare during landing descent!
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        const idx = flyBank.length >= 20
          ? (hf === 2 ? 0 : (hf === 1 || hf === 3 ? 1 : 2))
          : (hf === 2 ? 9 : (hf === 1 || hf === 3 ? 3 : 8));
        const fw = flyBank[idx % flyBank.length];
        drawGrid(ctx, fw.g, bodyOx + fw.dx, bodyOy + fw.dy, wingPal);
      } else {
        const wy = effPose === 'sit' ? bodyOy + 6
          : (effPose === 'sit_mid' || effPose === 'lie_mid') ? bodyOy + 4
          : (actFrame && actAnchor === 'stand') ? Math.round((neckOy + 2 + bodyOy + 2) * 0.5)
          : bodyOy + 2;
        const wx = effPose === 'sit' ? bodyOx + 8
          : effPose === 'sit_mid' ? bodyOx + 9
          : effPose === 'lie_mid' ? bodyOx + 11
          : effPose === 'lie' ? bodyOx + 14
          : effPose === 'boop' ? bodyOx + 9
          : effPose === 'boop_mid' ? bodyOx + 8
          : (actFrame && actAnchor === 'stand') ? Math.round((neckOx + 6 + bodyOx + 8) * 0.5)
          : bodyOx + 7;
        const wingGrid = WINGS[effectiveWing] || PT_WING_FEATHERED;
        drawGrid(ctx, wingGrid, wx, wy, wingPal);
      }
    }

    // 6. Neck Accessories & Winter Scarf
    if (hasScarf) {
      drawGrid(ctx, PT_SCARF, neckOx - 1, neckOy + 1, pal);
    }
    if (cfg.neckStyle && cfg.neckStyle !== 'scarf' && NECK_ACCS[cfg.neckStyle]) {
      const na = NECK_ACCS[cfg.neckStyle];
      drawGrid(ctx, na.g, neckOx + (na.dx || 0), neckOy + (na.dy || 0), pal);
    }

    // 7–11. Head Assembly (drawn directly, OR onto offscreen canvas & flipped cleanly around neck center for headTurn!)
    const drawHeadOx = headOx + (opts.headTurnTrans ? 1 : 0);
    const maneClampY = (effPose === 'fly' || effPose === 'hop') ? (H - 1) : 58;
    const resolvedBackMane = resolveManeLayer(backMane, effPose, -5, 1);
    const resolvedFrontMane = resolveManeLayer(frontMane, effPose, 0, 0);
    const drawHeadAssembly = (tctx) => {
      // 7. Back-of-Neck Mane
      if (resolvedBackMane && resolvedBackMane.g && resolvedBackMane.g.length) {
        drawManeGridSafe(tctx, resolvedBackMane.g, drawHeadOx + resolvedBackMane.dx, headOy + resolvedBackMane.dy + maneDy, pal, maneClampY);
      }

      // 8. 3/4 Front-Angled Pony Town Head + Ear State ('up'/'down') + Ear-Flick + Dual Eyes + Expressive Mouth!
      const earVis = resolveEarVisual(cfg, opts, earFlick);
      drawGrid(tctx, earVis.custom ? stripHeadEars(HEAD_BASE) : HEAD_BASE, drawHeadOx, headOy, pal);
      if (earVis.custom) drawFarEar(tctx, drawHeadOx, headOy, pal, earVis.mode);
      if (hasZebraStripes) {
        tctx.fillStyle = pal['T'];
        tctx.fillRect(drawHeadOx + 11, headOy + 13, 3, 1);
        tctx.fillRect(drawHeadOx + 10, headOy + 15, 3, 1);
        tctx.fillRect(drawHeadOx + 5, headOy + 6, 2, 1);
      }
      const activeFacePatch = (actFrame && actFrame.face) ? actFrame.face : (exprActFrame && exprActFrame.face ? exprActFrame.face : null);
      const activeSfx = (actFrame && actFrame.sfx) ? actFrame.sfx : (exprActFrame && exprActFrame.sfx ? exprActFrame.sfx : null);
      if (activeFacePatch) {
        drawGrid(tctx, activeFacePatch.g, drawHeadOx + activeFacePatch.dx, headOy + activeFacePatch.dy, pal);
        applyMareLashesToActFace(tctx, activeFacePatch, drawHeadOx, headOy, pal, cfg, useMareEyes);
        if (cfg.freckles) {
          tctx.fillStyle = pal['T'];
          tctx.fillRect(drawHeadOx + 10, headOy + 12, 1, 1);
          tctx.fillRect(drawHeadOx + 12, headOy + 12, 1, 1);
          tctx.fillRect(drawHeadOx + 11, headOy + 13, 1, 1);
        }
      } else {
        const eyeKey = cfg.eyeStyle || (useMareEyes ? 'mare' : 'classic');
        const eyeSet = EYE_STYLES[eyeKey] || (useMareEyes ? DUAL_EYES_MARE : DUAL_EYES_CLASSIC);
        const face = resolveFaceExpr(pose, eyeState, exprActFrame ? '' : opts.expr, opts.headTurnTrans);
        const fallbackEyeSet = useMareEyes ? DUAL_EYES_MARE : DUAL_EYES_CLASSIC;
        const eyeGrid = eyeSet[face.eyeKey] || fallbackEyeSet[face.eyeKey] || eyeSet.open;
        const shiftedEyes = (opts.eyeLookX || opts.eyeLookY) ? shiftEyeGrid(eyeGrid, opts.eyeLookX, opts.eyeLookY) : eyeGrid;
        drawGrid(tctx, shiftedEyes, drawHeadOx, headOy + 6, pal);

        // Optional Cheek Freckles (Applejack / Big Mac / Babs Seed)
        if (cfg.freckles) {
          tctx.fillStyle = pal['T'];
          tctx.fillRect(drawHeadOx + 10, headOy + 12, 1, 1);
          tctx.fillRect(drawHeadOx + 12, headOy + 12, 1, 1);
          tctx.fillRect(drawHeadOx + 11, headOy + 13, 1, 1);
        }

        let mouthGrid;
        let mouthDy = 0;
        if (exprActFrame && exprActFrame.mouthKey && MOUTHS[exprActFrame.mouthKey]) {
          mouthGrid = MOUTHS[exprActFrame.mouthKey];
          mouthDy = exprActFrame.mouthDy || 0;
        } else if (face.mouthKey && MOUTHS[face.mouthKey]) {
          mouthGrid = MOUTHS[face.mouthKey];
        } else if (cfg.mouthStyle && MOUTHS[cfg.mouthStyle]) {
          mouthGrid = MOUTHS[cfg.mouthStyle];
        } else {
          mouthGrid = useOpenSmile ? FACE_OPEN_SMILE : FACE_SMILE;
        }
        drawGrid(tctx, mouthGrid, drawHeadOx, headOy + 11 + mouthDy, pal);
      }

      // 8a. Official Stackable Face Overlays (Blush, Tears, Animated Cry) + Sneeze Cyan Mist!
      if (EX && EX.drawFaceOverlays) EX.drawFaceOverlays(tctx, drawHeadOx, headOy, opts, opts.ovFrame || magicFrame || 0, cfg && cfg.coat);
      if (activeSfx) {
        tctx.fillStyle = '#c1eef0';
        for (const p of activeSfx) {
          const sx = drawHeadOx + p[0], sy = headOy + p[1];
          if (sx >= 0 && sy >= 0 && sx < W && sy < H) tctx.fillRect(sx, sy, 1, 1);
        }
      }

      // 8b. Glasses (Silver Spoon round cyan glasses!)
      if (cfg.glassesStyle && GLASSES[cfg.glassesStyle]) {
        const gl = GLASSES[cfg.glassesStyle];
        drawGrid(tctx, gl.g, drawHeadOx + (gl.dx || 0), headOy + (gl.dy || 0), pal);
      }

      // 9. Front Mane (Top Crest + Bangs + Flowing Neck Curls — auto-adapted to seal upright-ear cutouts when ears droop/flick!)
      const activeFrontMane = (earVis.fillHair && resolvedFrontMane) ? adaptFrontManeForEars(cfg.maneStyle || 'breezy', resolvedFrontMane, resolvedBackMane ? resolvedBackMane.g : []) : resolvedFrontMane;
      if (activeFrontMane && activeFrontMane.g && activeFrontMane.g.length) {
        drawManeGridSafe(tctx, activeFrontMane.g, drawHeadOx + activeFrontMane.dx, headOy + activeFrontMane.dy + maneDy, pal, maneClampY);
        if (HOOKS.afterMane) HOOKS.afterMane(tctx, pal, cfg, drawHeadOx + activeFrontMane.dx, headOy + activeFrontMane.dy + maneDy, magicFrame, activeFrontMane.g, maneClampY);
      }

      // 9b. Near Ear Overlay (for drooped 'down' state & live 5-frame ear-flick so ears stay crisp across all 50 manes!)
      if (earVis.custom) drawNearEar(tctx, drawHeadOx, headOy, pal, earVis.mode);

      // 10. Hats / Headbands / Bows / Crowns (drawn atop mane, cleanly BEHIND horn so unicorn horns poke crisply forward!)
      if (cfg.hatStyle && HATS[cfg.hatStyle]) {
        const ht = HATS[cfg.hatStyle];
        drawGrid(tctx, ht.g, drawHeadOx + (ht.dx || 0), headOy + (ht.dy || 0) + maneDy, pal);
      }

      // 11. Front Horn (ALL 5 official Pony Town horn shapes + official 9-frame luminous magic glow!)
      const effectiveHorn = cfg.hornStyle !== undefined ? cfg.hornStyle : (isUnicorn ? 'plain' : 'none');
      if (effectiveHorn && effectiveHorn !== 'none') {
        if (isHornMagicOn && cfg.id === 'twilight' && effectiveHorn === 'plain') {
          drawAnimatedTwilightMagic(tctx, drawHeadOx - 5, headOy - 13, magicFrame || 0, pal);
        } else if (isHornMagicOn && EX && EX.drawOfficialHornMagic) {
          EX.drawOfficialHornMagic(tctx, effectiveHorn, drawHeadOx, headOy, magicFrame || 0, pal, cfg);
        } else {
          const hornObj = HORNS[effectiveHorn] || PT_HORN_PLAIN;
          const hGrid = Array.isArray(hornObj) ? hornObj : hornObj.g;
          const hDx = Array.isArray(hornObj) ? 1 : (hornObj.dx !== undefined ? hornObj.dx : 1);
          const hDy = Array.isArray(hornObj) ? -7 : (hornObj.dy !== undefined ? hornObj.dy : -7);
          if (isHornMagicOn) {
            drawCustomHornMagic(tctx, hGrid, drawHeadOx + hDx, headOy + hDy, drawHeadOx, headOy, magicFrame || 0, pal);
          } else {
            drawGrid(tctx, hGrid, drawHeadOx + hDx, headOy + hDy, pal);
          }
        }
      }
    };

    if (opts.headTurn) {
      const { c: hc, ctx: hctx } = makeCanvas(W, H);
      drawHeadAssembly(hctx);
      // 0-diff verified against Ref 2: pixel x maps to (2*headOx + 18) - x (for headOx=20 => 58 - x!)
      // Only legacy static BODY_BOOP/BODY_BOOP_MID use +21/+20; OFFICIAL_ACTIONS frames use standard neckOx = headOx + 4 (+19)!
      const flipAxis = (!actFrame && pose === 'boop') ? (2 * headOx + 21) : ((!actFrame && pose === 'boop_mid') ? (2 * headOx + 20) : (2 * headOx + 19));
      ctx.save();
      ctx.translate(flipAxis, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(hc, 0, 0);
      ctx.restore();
    } else {
      drawHeadAssembly(ctx);
    }

    // 12. Overhead Floating Expression Overlays (18f Official Hearts + 13f Official Sleep Zzz!)
    if (EX && EX.drawOverheadOverlays) EX.drawOverheadOverlays(ctx, headOx, headOy, opts, opts.ovFrame || magicFrame || 0);

    if (!facingRight) return c;

    // Flip horizontally around body visual center so left & right facing align cleanly!
    const { c: flipped, ctx: fctx } = makeCanvas(W, H);
    fctx.translate(W, 0);
    fctx.scale(-1, 1);
    fctx.drawImage(c, 0, 0);
    return flipped;
  }

  // Exact 1:1 64x64 sprite canvas pixel position of the character's mouth opening (locked to EVERY pose, frame, archetype, headTurn & facing!)
  function getMuzzleCanvasPos(cfg, pose, frameIdx, facingRight, exprOrOpts) {
    const opts = normalizeExprOpts(exprOrOpts);
    let p = pose || 'idle';
    if (cfg && (cfg.cannotFly || cfg.id === 'scootaloo')) {
      if (p === 'fly') p = 'idle';
      else if (p === 'boop_fly') p = 'boop';
      else if (p === 'kiss_fly') p = 'kiss';
      else if (p === 'dance_fly') p = 'dance';
    }
    const archKey = (cfg && cfg.bodyArchetype) || 'mare';
    let sx, sy;
    if (archKey !== 'mare' && ARCHETYPE_MUZZLES[archKey]) {
      const m = ARCHETYPE_MUZZLES[archKey](cfg, p, frameIdx, opts);
      sx = m.x;
      sy = m.y;
    } else {
      const EX = global.PonyTownExact && global.PonyTownExact._internals;
      const officialAct = (EX && EX.OFFICIAL_ACTIONS && EX.OFFICIAL_ACTIONS[p]) ? EX.OFFICIAL_ACTIONS[p] : null;
      const actFrame = officialAct
        ? officialAct.frames[officialAct.seq[((frameIdx || 0) % officialAct.seq.length + officialAct.seq.length) % officialAct.seq.length]]
        : null;
      let headOx = 20, headOy = 15;
      if (actFrame) {
        headOx = actFrame.hx;
        headOy = actFrame.hy;
      } else if (p === 'trot' || p === 'walk') {
        headOy = TROT16_HEAD_Y[((frameIdx || 0) % 16 + 16) % 16];
      } else if (p === 'fly') {
        headOy = FLY10_HEAD_Y[((frameIdx || 0) % 10 + 10) % 10];
      } else if (p === 'sit_mid') {
        headOx = 22; headOy = 18;
      } else if (p === 'sit') {
        headOx = 23; headOy = 21;
      } else if (p === 'lie_mid') {
        headOx = 23; headOy = 24;
      } else if (p === 'lie') {
        headOx = 23; headOy = 26;
      } else if (p === 'boop_mid') {
        headOx = 17; headOy = 15;
      } else if (p === 'boop') {
        headOx = 14; headOy = 15;
      } else if (p === 'hop') {
        headOy += HOP5_HEAD_DY[((frameIdx || 0) % 5 + 5) % 5];
      }
      const exprAct = (!actFrame && ANIM_EXPR_SET[opts.expr] && EX && EX.OFFICIAL_ACTIONS && EX.OFFICIAL_ACTIONS[opts.expr])
        ? EX.OFFICIAL_ACTIONS[opts.expr] : null;
      const exprActFrame = exprAct
        ? exprAct.frames[exprAct.seq[((opts.exprFrame || 0) % exprAct.seq.length + exprAct.seq.length) % exprAct.seq.length]]
        : null;
      if (exprActFrame) {
        headOx += (exprActFrame.hx - 20);
        headOy += (exprActFrame.hy - 15);
      }
      const drawHeadOx = headOx + (opts.headTurnTrans ? 1 : 0);
      // Exact smile opening pixel in HEAD_BASE + FACE_SMILE (col 4, row 14)
      sx = drawHeadOx + 4;
      sy = headOy + 14;
      if (opts.headTurn) {
        const flipAxis = (!actFrame && p === 'boop') ? (2 * headOx + 21) : ((!actFrame && p === 'boop_mid') ? (2 * headOx + 20) : (2 * headOx + 19));
        sx = (flipAxis - 1) - sx;
      }
    }
    if (facingRight) sx = (W - 1) - sx;
    return {
      x: Math.round(sx),
      y: Math.round(sy),
      lookRight: opts.headTurn ? !facingRight : !!facingRight
    };
  }

  function getShadowSpec(cfg, pose, frameIdx) {
    const EX = global.PonyTownExact && global.PonyTownExact._internals;
    const officialAct = (EX && EX.OFFICIAL_ACTIONS && EX.OFFICIAL_ACTIONS[pose]) ? EX.OFFICIAL_ACTIONS[pose] : null;
    const actAnchor = officialAct ? officialAct.anchor : null;
    const archKey = cfg && cfg.bodyArchetype;
    if (archKey && HOOKS.getArchetypeShadow) {
      const custom = HOOKS.getArchetypeShadow(archKey, pose, frameIdx, actAnchor);
      if (custom) return custom;
    }
    if (pose === 'lie' || actAnchor === 'lie') return { grid: SHADOW_LIE, ox: 15, oy: 55 };
    if (pose === 'lie_mid') return { grid: SHADOW_LIE_MID, ox: 15, oy: 55 };
    if (pose === 'fly' || actAnchor === 'fly') {
      const f = ((frameIdx || 0) % 10 + 10) % 10;
      return { grid: (f >= 5 && f <= 8) ? SHADOW_FLY_HIGH : SHADOW_FLY_LOW, ox: 17, oy: 54 };
    }
    if (pose === 'hop') {
      const hf = ((frameIdx || 0) % 5 + 5) % 5;
      if (hf === 2) return { grid: SHADOW_FLY_HIGH, ox: 17, oy: 54 };
      if (hf === 1 || hf === 3) return { grid: SHADOW_FLY_LOW, ox: 17, oy: 54 };
      return { grid: SHADOW_STAND, ox: 16, oy: 54 };
    }
    return { grid: SHADOW_STAND, ox: 16, oy: 54 };
  }

  function renderPTShadow(cfg, pose, frameIdx, facingRight, tintColor) {
    const spec = getShadowSpec(cfg, pose, frameIdx);
    const { c, ctx } = makeCanvas(64, 64);
    drawGrid(ctx, spec.grid, spec.ox, spec.oy, { 'g': tintColor || 'rgba(78, 26, 10, 0.34)' });
    if (facingRight) {
      const { c: fc, ctx: fctx } = makeCanvas(64, 64);
      fctx.save();
      fctx.translate(64, 0);
      fctx.scale(-1, 1);
      fctx.drawImage(c, 0, 0);
      fctx.restore();
      return fc;
    }
    return c;
  }

  class PonyTownExactBank {
    constructor(cfg) {
      this.setConfig(cfg);
    }
    setConfig(cfg) {
      this.config = Object.assign({}, cfg);
      this.pal = buildPTPalette(this.config);
      this.cache = new Map();
      this.shadowCache = new Map();
    }
    getShadowCanvas(pose, frameIdx, facingRight, tintColor) {
      const tint = tintColor || 'rgba(78, 26, 10, 0.34)';
      const spec = getShadowSpec(this.config, pose, frameIdx);
      const key = `${this.config.bodyArchetype || 'mare'}|${spec.ox},${spec.oy}|${spec.grid.length},${spec.grid[0].length}|${facingRight ? 1 : 0}|${tint}`;
      let img = this.shadowCache.get(key);
      if (!img) {
        img = renderPTShadow(this.config, pose, frameIdx, facingRight, tint);
        this.shadowCache.set(key, img);
      }
      return img;
    }
    getFrame(pose, frameIdx, eyeState, earFlick, facingRight, includeShadow, magicFrame, exprOrOpts) {
      const opts = normalizeExprOpts(exprOrOpts);
      const glowOn = opts.magicOn !== undefined ? opts.magicOn : !!this.config.hornGlow;
      const isAnim = glowOn || !!this.config.etherealMane;
      const modM = (glowOn && this.config.id !== 'twilight') ? 9 : 8;
      const mf = isAnim ? (((magicFrame || 0) % modM + modM) % modM) : 0;
      const hasAnimOv = opts.cry || opts.hearts || opts.sleepZzz;
      const ovf = hasAnimOv ? (((opts.ovFrame || magicFrame || 0) % 18 + 18) % 18) : 0;
      const exAct = ANIM_EXPR_SET[opts.expr] && global.PonyTownExact && global.PonyTownExact._internals && global.PonyTownExact._internals.OFFICIAL_ACTIONS && global.PonyTownExact._internals.OFFICIAL_ACTIONS[opts.expr];
      const exf = exAct ? (((opts.exprFrame || 0) % exAct.seq.length + exAct.seq.length) % exAct.seq.length) : 0;
      const efKey = earFlick === true ? 1 : (Number(earFlick) || 0);
      const earStKey = opts.earState || (this.config && this.config.earState) || 'up';
      const ovTag = `${opts.blush ? 1 : 0}${opts.tears ? 1 : 0}${opts.cry ? 1 : 0}${opts.hearts ? 1 : 0}${opts.sleepZzz ? 1 : 0}${ovf}${exAct ? ('e' + exf) : ''}|g${opts.eyeLookX || 0},${opts.eyeLookY || 0}|e${earStKey[0]}|w${opts.wingFlare ? 1 : 0}`;
      const key = `${pose}|${frameIdx}|${eyeState}|${efKey}|${facingRight ? 1 : 0}|${includeShadow ? 1 : 0}|${mf}|${opts.expr}|${opts.headTurn ? 1 : 0}|${opts.headTurnTrans}|${glowOn ? 1 : 0}|${ovTag}`;
      let img = this.cache.get(key);
      if (!img) {
        img = renderPTFrame(this.pal, this.config, pose, frameIdx, eyeState, earFlick, facingRight, includeShadow, mf, opts);
        this.cache.set(key, img);
      }
      return img;
    }
  }

  // Exact Official-Reference Presets!
  const EXACT_PRESETS = [
    {
      id: 'cyan',
      name: '青云小马 (原版复刻)',
      species: 'earth',
      coat: '#1fbdee',
      coatShade: '#1997be',
      coatOutline: '#004f68',
      coatFarOutline: '#003f53',
      mane: '#6ee1e4',
      maneShade: '#58b4b6',
      maneOutline: '#206163',
      eye: '#215571',
      eyelash: false,
      maneStyle: 'breezy',
      tailStyle: 'breezy',
      cutieMark: 'none',
      scarf: false,
      scarfColor: '#e0485c',
      scarfStripe: '#ffe384'
    },
    {
      id: 'twilight',
      name: '紫悦 Twilight',
      species: 'alicorn',
      coat: '#dd94ff',
      coatShade: '#b07bc7',
      coatOutline: '#572f66',
      coatFarOutline: '#410059',
      mane: '#242b6b',
      maneShade: '#15005b',
      maneOutline: '#05003d',
      mane2: '#dd2998',
      mane2Shade: '#b90077',
      mane2Outline: '#74003d',
      mane3: '#580b80',
      mane3Shade: '#410059',
      eye: '#580b80',
      eyelash: true,
      hornGlow: true,
      magicColor: '#ff30bd',
      magicLight: '#ff69df',
      maneStyle: 'bangs',
      tailStyle: 'sleek',
      cutieMark: 'star',
      markColor1: '#dd2998',
      markColor2: '#ffffff',
      markColor3: '#ff69df',
      scarf: false,
      scarfColor: '#d9456b',
      scarfStripe: '#ffe384'
    },
    {
      id: 'pinkie',
      name: '碧琪 Pinkie Pie',
      species: 'earth',
      coat: '#f5b9d2',
      coatShade: '#c494a8',
      coatOutline: '#6a4857',
      coatFarOutline: '#553a46',
      mane: '#eb468c',
      maneShade: '#bc3870',
      maneOutline: '#660830',
      mane2: '#cd0064',
      mane2Shade: '#a40050',
      eye: '#37aad7',
      eyelash: true,
      openSmile: true,
      maneStyle: 'poofy',
      tailStyle: 'poofy',
      cutieMark: 'balloon',
      markColor1: '#7dcdf0',
      markColor2: '#beb978',
      markColor3: '#faf5aa',
      scarf: false,
      scarfColor: '#3d9ae8',
      scarfStripe: '#fff2a6'
    }
  ];

  global.PonyTownExact = {
    W,
    H,
    CENTER_X,
    GROUND_Y,
    buildPTPalette,
    getShadowSpec,
    renderPTShadow,
    getMuzzleCanvasPos,
    PonyTownExactBank,
    EXACT_PRESETS,
    EAR_FLICK_META,
    // Internal modular registries & primitives for ponytown-parts.js!
    _internals: {
      makeCanvas,
      drawGrid,
      drawAnimatedTwilightMagic,
      drawCustomHornMagic,
      drawPixelStar,
      toFarLeg,
      hexToRgb,
      mulHex,
      mixHex,
      makePTOutline,
      SHADOW_STAND,
      SHADOW_LIE_MID,
      SHADOW_LIE,
      SHADOW_FLY_LOW,
      SHADOW_FLY_HIGH,
      TROT16_HEAD_Y,
      TROT16_BODY_Y,
      TROT16_FRAMES,
      FLY10_HEAD_Y,
      FLY10_BODY_Y,
      FLY_BODY_LEGS,
      FLY10_WINGS,
      BODY_STAND,
      BODY_MOVE,
      BODY_SIT_MID,
      BODY_SIT,
      BODY_LIE_MID,
      BODY_LIE,
      BODY_BOOP_MID,
      BODY_BOOP,
      HEAD_BASE,
      normalizeExprOpts,
      shiftEyeGrid,
      buildWingPalette,
      resolveFaceExpr,
      drawClippedMark,
      applyMareLashesToActFace,
      stripHeadEars,
      resolveEarVisual,
      adaptFrontManeForEars,
      drawFarEar,
      drawNearEar,
      drawEarFlick,
      measureGridBounds,
      resolveManeLayer,
      drawManeGridSafe,
      drawUnderBodyMane,
      drawPonyTail,
      LEG_FF_IDLE,
      LEG_HF_IDLE,
      LEG_FN_IDLE,
      LEG_HN_IDLE,
      LEG_FN_TROT,
      LEG_HN_TROT,
      LEG_FF_TROT,
      LEG_HF_TROT,
      LEG_FN_HOP,
      LEG_HN_HOP,
      HOP5_BODY_DY,
      HOP5_HEAD_DY,
      HOP5_TAIL_DY,
      HOP5_MANE_DY,
      HOP5_FN,
      HOP5_HN,
      HOP5_FF,
      HOP5_HF,
      PT_WING_FEATHERED,
      PT_HORN_PLAIN,
      PT_SCARF,
      FRONT_MANES,
      BACK_MANES,
      UNDER_BODY_MANES,
      TAILS,
      CUTIE_MARKS,
      EYE_STYLES,
      MOUTHS,
      HATS,
      GLASSES,
      NECK_ACCS,
      OUTFITS,
      WINGS,
      HORNS,
      ARCHETYPES,
      ARCHETYPE_MUZZLES,
      HOOKS
    }
  };
})(window);
