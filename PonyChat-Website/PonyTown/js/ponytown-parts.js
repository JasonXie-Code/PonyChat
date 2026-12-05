(function (global) {
  'use strict';

  const PT = global.PonyTownExact;
  if (!PT || !PT._internals) return;
  const I = PT._internals;
  const {
    makeCanvas, drawGrid, drawAnimatedTwilightMagic, drawCustomHornMagic, toFarLeg,
    SHADOW_STAND, SHADOW_LIE_MID, SHADOW_LIE, SHADOW_FLY_LOW, SHADOW_FLY_HIGH,
    TROT16_HEAD_Y, TROT16_BODY_Y, TROT16_FRAMES, FLY10_HEAD_Y, FLY10_BODY_Y, FLY_BODY_LEGS, FLY10_WINGS,
    BODY_STAND, BODY_MOVE, BODY_SIT_MID, BODY_SIT, BODY_LIE_MID, BODY_LIE, BODY_BOOP_MID, BODY_BOOP, HEAD_BASE,
    normalizeExprOpts, shiftEyeGrid, resolveFaceExpr, measureGridBounds, resolveManeLayer, drawManeGridSafe, drawUnderBodyMane, drawPonyTail,
    LEG_FF_IDLE, LEG_HF_IDLE, LEG_FN_IDLE, LEG_HN_IDLE,
    LEG_FN_TROT, LEG_HN_TROT, LEG_FF_TROT, LEG_HF_TROT,
    LEG_FN_HOP, LEG_HN_HOP, HOP5_BODY_DY, HOP5_HEAD_DY, HOP5_TAIL_DY, HOP5_MANE_DY, HOP5_FN, HOP5_HN, HOP5_FF, HOP5_HF,
    PT_WING_FEATHERED, PT_HORN_PLAIN, PT_SCARF,
    FRONT_MANES, BACK_MANES, UNDER_BODY_MANES, TAILS, CUTIE_MARKS,
    EYE_STYLES, MOUTHS, HATS, GLASSES, NECK_ACCS, OUTFITS, WINGS, HORNS, ARCHETYPES, HOOKS
  } = I;
  const W = PT.W;
  const H = PT.H;

  // =========================================================================
  // 1. ADDITIONAL EYE STYLES & MOUTHS (Full 7 Official Expressions Support!)
  // =========================================================================

  // Glamorous eyeshadow mare eyes (Rarity, Aloe, Lotus Blossom, Luna)
  EYE_STYLES.glam = {
    open: [
      '..NNN...NNNN..',
      '.BWWB...BWWWB.',
      'BBWIB...BIIWBB',
      '.BWIB...BIIWB.',
      'BBWIB...BIIWBB',
      '..B.....BBBB..'
    ],
    half: [
      '..............',
      '..NNN...NNNN..',
      'BBBBB...BBBBBB',
      '.BWIB...BIIWB.',
      'BBWIB...BIIWBB',
      '..B.....BBBB..'
    ],
    blink: EYE_STYLES.mare.blink,
    sleep: EYE_STYLES.mare.sleep,
    boop: EYE_STYLES.mare.boop,
    happy: EYE_STYLES.mare.happy,
    laugh: EYE_STYLES.mare.laugh,
    angry: [
      '..o...........',
      '.NN.......NNN.',
      'BBWBB...BBIWBB',
      '.BWIB...BIIWB.',
      'BBWIB...BIIWBB',
      '..B.....BBBB..'
    ],
    sad: [
      '..oNN...NNN...',
      '.oBWB...BWWB..',
      'BBWIB...BIIWBB',
      '.BWIB...BIIWB.',
      'BBWIB...BIIWBB',
      '..B.....BBBB..'
    ],
    surprised: [
      '..NNN...NNNN..',
      '.BWWB...BWWWB.',
      'BBWIB...BIWWBB',
      '.BWIB...BIWWB.',
      'BBWWB...BWWWBB',
      '..B.....BBBB..'
    ],
    sleepy: EYE_STYLES.mare.sleepy
  };

  // Deadpan half-lidded stoic eyes (Maud Pie!)
  EYE_STYLES.sleepy_lids = {
    open: [
      '..NNN...NNNN..',
      '.BNNB...BNNNB.',
      'BBBBB...BBBBBB',
      '.BWIB...BIIWB.',
      'BBWIB...BIIWBB',
      '..B.....BBBB..'
    ],
    half: [
      '..............',
      '..NNN...NNNN..',
      'BBBBB...BBBBBB',
      '.BWIB...BIIWB.',
      '..B.....BBBB..',
      '..............'
    ],
    blink: EYE_STYLES.mare.blink,
    sleep: EYE_STYLES.mare.sleep,
    boop: EYE_STYLES.mare.boop,
    happy: EYE_STYLES.mare.happy,
    laugh: EYE_STYLES.mare.laugh,
    angry: EYE_STYLES.mare.angry,
    sad: EYE_STYLES.mare.sad,
    surprised: EYE_STYLES.mare.surprised,
    sleepy: EYE_STYLES.mare.sleepy
  };

  // Grumpy furrowed brows (Limestone Pie!)
  EYE_STYLES.grumpy = {
    open: [
      '.B.......BBBB.',
      '.BBBB...BBWWB.',
      'BBWIB...BIIWBB',
      '.BWIB...BIIWB.',
      'BBWIB...BIIWBB',
      '..B.....BBBB..'
    ],
    half: EYE_STYLES.mare.half,
    blink: EYE_STYLES.mare.blink,
    sleep: EYE_STYLES.mare.sleep,
    boop: EYE_STYLES.mare.boop,
    happy: EYE_STYLES.mare.happy,
    laugh: EYE_STYLES.mare.laugh,
    angry: EYE_STYLES.mare.angry,
    sad: EYE_STYLES.mare.sad,
    surprised: EYE_STYLES.mare.surprised,
    sleepy: EYE_STYLES.mare.sleepy
  };

  // Adorable wall-eyed / derpy offset irises (Muffins / Derpy Hooves!)
  EYE_STYLES.derpy = {
    open: [
      '..BBB...BBBB..',
      '.BIWB...BWWWB.',
      'BBIWB...BWWIBB',
      '.BWWB...BWWIB.',
      'BBWWB...BWWIBB',
      '..B.....BBBB..'
    ],
    half: EYE_STYLES.mare.half,
    blink: EYE_STYLES.mare.blink,
    sleep: EYE_STYLES.mare.sleep,
    boop: EYE_STYLES.mare.boop,
    happy: EYE_STYLES.mare.happy,
    laugh: EYE_STYLES.mare.laugh,
    angry: [
      '..o...........',
      '.BB.......BBB.',
      'BBIBB...BBWIBB',
      '.BWWB...BWWIB.',
      'BBWWB...BWWIBB',
      '..B.....BBBB..'
    ],
    sad: [
      '..oBB...BBB...',
      '.oBIB...BWWB..',
      'BBIWB...BWWIBB',
      '.BWWB...BWWIB.',
      'BBWWB...BWWIBB',
      '..B.....BBBB..'
    ],
    surprised: [
      '..BBB...BBBB..',
      '.BIWB...BWWWB.',
      'BBWWB...BWWIBB',
      '.BWWB...BWWWB.',
      'BBWWB...BWWWBB',
      '..B.....BBBB..'
    ],
    sleepy: EYE_STYLES.mare.sleepy
  };

  // Confident theatrical mare eyes (Trixie — crisp Pony Town white sclera + bold violet iris!)
  EYE_STYLES.trixie = {
    open: [
      '..BBB...BBBB..',
      '.BWWB...BWWWB.',
      'BBWIB...BIIWBB',
      '.BWIB...BIIWB.',
      'BBWIB...BIIWBB',
      '..B.....BBBB..'
    ],
    half: EYE_STYLES.mare.half,
    blink: EYE_STYLES.mare.blink,
    sleep: EYE_STYLES.mare.sleep,
    boop: EYE_STYLES.mare.boop,
    happy: EYE_STYLES.mare.happy,
    laugh: EYE_STYLES.mare.laugh,
    angry: EYE_STYLES.mare.angry,
    sad: EYE_STYLES.mare.sad,
    surprised: EYE_STYLES.mare.surprised,
    sleepy: EYE_STYLES.mare.sleepy
  };

  // Stallion calm eyes (no lashes — Big Mac)
  EYE_STYLES.stallion_calm = {
    open: [
      '..............',
      '.BBBB...BBBBB.',
      '.BWIB...BIIWB.',
      '.BWIB...BIIWB.',
      '.BWIB...BIIWB.',
      '..B.....BBBB..'
    ],
    half: EYE_STYLES.classic.half,
    blink: EYE_STYLES.classic.blink,
    sleep: EYE_STYLES.classic.sleep,
    boop: EYE_STYLES.classic.boop,
    happy: EYE_STYLES.classic.happy,
    laugh: EYE_STYLES.classic.laugh,
    angry: EYE_STYLES.classic.angry,
    sad: EYE_STYLES.classic.sad,
    surprised: EYE_STYLES.classic.surprised,
    sleepy: EYE_STYLES.classic.sleepy
  };

  // Additional mouths
  MOUTHS.neutral = [
    '...ooooc.',
    '...o.....',
    '.........',
    '...oooo..'
  ];
  MOUTHS.frown = [
    '...ooooc.',
    '...o.....',
    '....ooo..',
    '...o...o.'
  ];
  MOUTHS.smirk = [
    '...ooooc.',
    '...o.....',
    '.......o.',
    '....ooo..'
  ];

  // =========================================================================
  // 2. SPECIALIZED WINGS & HORNS (Matching Official Pony Town Editor!)
  // =========================================================================
  WINGS.tiny = [
    '...oooo..',
    '..osccco.',
    '.ooccsso.',
    '..occooo.',
    '...oooo..'
  ];
  // 2. Bat / Night-Pony Leathery Wing (pointed scalloped membrane!)
  WINGS.bat = [
    '.......oo....',
    '......occo...',
    '..oooooscco..',
    '.osccccsscco.',
    '.occccsscoo..',
    '..ocssscoo...',
    '...oossso....',
    '....o..o.....'
  ];
  // 3. Long / Royal Alicorn Sweeping Feathered Wing!
  WINGS.royal = [
    '......oooooo..',
    '.....osooocco.',
    '....sooccssoco',
    '...soocccccooo',
    '..soccccooosso',
    '..occccccsoooo',
    '..occcccoosoo.',
    '...occccsooo..',
    '....oossssoo..',
    '......ooooc...'
  ];
  // 4. Changeling / Fairy Tattered Translucent Wing!
  WINGS.changeling = [
    '....oo..ooo..',
    '...occooscco.',
    '..occccs.cco.',
    '.occ.cccscco.',
    '.occs.ccsso..',
    '..oossssoo...',
    '....oo..o....'
  ];

  // 5 Official Pony Town Front Horn Styles! (All rooted solidly at forehead hx=4..6, hy=+2..+3!)
  HORNS.plain = {
    dx: 0, dy: -3, g: [
      '.vv.....',
      '.vUv....',
      '..vuv...',
      '..vUuv..',
      '...vuwv.',
      '...vuv..'
    ]
  };
  HORNS.tiny = {
    dx: 0, dy: -1, g: [
      '..vv....',
      '..vUv...',
      '...vuv..',
      '...vwv..'
    ]
  };
  HORNS.curved = {
    dx: -1, dy: -4, g: [
      'vv......',
      '.vUv....',
      '..vuv...',
      '..vUuv..',
      '...vuv..',
      '...vuwv.',
      '....vuv.'
    ]
  };
  HORNS.royal = {
    dx: -1, dy: -5, g: [
      'vv......',
      'vUv.....',
      '.vuv....',
      '.vUuv...',
      '..vuv...',
      '..vUuv..',
      '...vuwv.',
      '...vuv..'
    ]
  };
  // 5. Kirin Forked / Branched Horn (exact 5th tile from Pony Town Front Horn panel!)
  HORNS.kirin = {
    dx: 0, dy: -6, g: [
      '....vv..',
      '...vUv..',
      '.vvvuv..',
      '.vUvv...',
      '..vuv...',
      '..vUuv..',
      '...vuwv.',
      '...vuv..',
      '...vv...'
    ]
  };

  // =========================================================================
  // 3. COMPLETE FRONT & BACK MANES (ALL 27 CHARACTERS + CREATOR OPTIONS!)
  // Every front mane covers skull top (hy=3) & forehead (hy=4..5), protects
  // near-right ear (hx=13..18, hy=0..8), and connects smoothly into neck hair!
  // =========================================================================

  // Rainbow Dash: Exact 1:1 6-color spiky tomboy bangs + fuller jagged green/blue/purple neck locks!
  FRONT_MANES.rainbow_spiky = {
    dx: -6, dy: -8, g: [
      '......OOOOOO....O........',
      '.......OSMMMOOO.OO.......',
      '........OSSMMMMOOMO......',
      '.....OOOSSSSSMMMMMSO.....',
      '...OOMMMMMMMMMMMMMMSO....',
      '..OMMMMMMMMMMMMMMMMSO....',
      '.OMMMMMMM222222MMMMSSO...',
      '.OMMMMM2222222222MMSSO...',
      'OMMMM22222222222222......',
      'OMMM222222226666662......',
      'OMM2222222666766666......',
      'OMM2222226677766668.8....',
      'OM2222226777766766688....',
      'OM2224477778667886678....',
      'O224999....868....88.....',
      'O299.......88...........&',
      'O9.....................%&',
      '......................#%&_',
      '....................~!_#%%&',
      '...................~!!_#%%&',
      '..................~!!!_#%%&',
      '.................~!!!!#&%^',
      '.................~!!!##&^&',
      '................~!!!!##^&.',
      '.................~~~~###&.',
      '..................~~~###..',
      '....................~##...',
      '.....................__...'
    ]
  };
  BACK_MANES.rainbow_spiky = [
    '.....................&&&..',
    '....................&%%&..',
    '..................._#%%&..',
    '..................~!#%%&..',
    '.................~!!##%%&.',
    '................~!!!##%%&.',
    '.................~~~##%^..',
    '..................~~###&..',
    '..................._###...',
    '....................___...'
  ];

  // Fluttershy: Lush long sweeping pastel-pink front curl & fuller cascading shoulder curl!
  FRONT_MANES.fluttershy = {
    dx: -7, dy: -4, g: [
      '........OOOOOOOOO...........',
      '......OOMMMMMMMSMOO.........',
      '.....OMMSMMMMMMSSSSO........',
      '....OMMMMSMMMMMSSSSSO.......',
      '...OMMMMMMSMMMSOSSSS........',
      '...OMMMMMMSMMSSOSSSS........',
      '..OMMMMMMMSOSSOSSSSS........',
      '..OMMMMMMSSOSSOOOOOS........',
      '.OMMMMMOOOOOSSO....O........',
      '.OMMMOOO....OO..............',
      '.OMMOSOS....................',
      '.OMOSOSS....................',
      '.OMOSOS.....................',
      '.OOMSOSS................O...',
      '.OOMSOSS..............OMOSO.',
      '.OOMSOSS..............OMOSO.',
      '.OOMMOSS..............OMMSO.',
      '..OMMOSS..............OMMSO.',
      '..OMMOSS.............OMMMSO.',
      '..OMMMOSS............OMMMSO.',
      '...OMMMOSS..........OMMMSO..',
      '...OMMMOSSO.........OMMMSO..',
      '....OMMMOSSO.......OMMMSO...',
      '....OMMMOSSO.......OMMMSO...',
      '.....OMMMSSO......OMMMSO....',
      '.....OMMMSSO......OMMMSO....',
      '.....OMMMSSO.....OMMMSO.....',
      '....OMMMOSSO.....OMMMSO.....',
      '....OMMMOSS......OMMMSSO....',
      '...OMMMOSS.......OMMMSSO....',
      '...OMMOSSO........OMMSSO....',
      '..OMMOSSO.........OMMSSO....',
      '.OMMMOSSO..........OSSO.....',
      '.OMMOSSO............OOO.....',
      '.OOMSSO.....................',
      '..OSSO......................',
      '...OOO......................'
    ]
  };
  BACK_MANES.fluttershy = [];

  // Rarity: Sculptural deep-violet bouffant + dramatic coiled cheek & shoulder curls!
  // Solid crown/pre-ear bridge (ZERO forehead/ear holes even without horn!) + clear far eyelash!
  FRONT_MANES.rarity = {
    dx: -9, dy: -5, g: [
      '.......OOOOOOOOOOOOO..........',
      '......OMMMMMMMMMOSSSO.........',
      '.....OMMMMMMMMMMOSSSSO........',
      '....OMMMMMMMMMMMOSSSSO........',
      '....OMMMMMMMMMMMOSSSSO........',
      '...OMMMMMMMMMMMMOSSSSO........',
      '...OMMMMMMMSOOOOOOSSSO........',
      '..OMMMMMMOOOMMMMMMOSSO........',
      '..OMMMMOOO...........O........',
      '..OMMMSOOO....................',
      '..OMMSSOSSO...................',
      '..OMMOSOO.....................',
      '..OMMOSO......................',
      '..OMOSOO................OO....',
      '..OMOSOO...............OSSOO..',
      '...OSSOS...............OSOMO..',
      '...OSSOO...............OSOMO..',
      '...OSSOO..............OOMMO...',
      '...OSSOO.............OOMMMSO..',
      '..OOMSSO............OOMMMSSO..',
      '.OMMMSSO...........OOMMMSSSO..',
      '.OMMMOSOO.........OOMMMOSSO...',
      '.OSOOOSOO........OOOMSOOOSO...',
      '.OSOOOOSOO.......OOOOSOOOSO...',
      '.OSSSSOSO........OOOOSOMMOO...',
      '..OSSOSO.........OOMMOOOOSO...',
      '...OOOO............OOMMMMSSO..',
      '....................OMMMMSSO..',
      '.....................OMMSSO...',
      '......................OOOO....'
    ]
  };
  BACK_MANES.rarity = [];

  // Applejack: Big sweeping pale-blonde bangs + fuller tied side-ponytail with bright red hairband ('J')!
  FRONT_MANES.applejack = {
    dx: -7, dy: -5, g: [
      '.......OOOOOOOOOOO..........',
      '.....OOMMMMMMMMMMMOO........',
      '....OMMMMMMMMMMMMMMMO.......',
      '...OMMMMMMMMMMMMMMMMMO......',
      '..OMMMMMMMMMMMMMMMMMMOO.....',
      '.OMMMMMMMMMMSSSSSSSSSS......',
      '.OMMMMMMMMMSSSSSSSSSSS......',
      'OMMMMMMMMSSSSSSSSSSSSS......',
      'OMMMMMMMSSSSSSSSSSSSSS......',
      'OMMMMMMSSSSSSSSSSSSSOO......',
      'OMMMMMSSSSOO...OOOOOO.......',
      '.OOMMMSSO...................',
      '..OOSO......................',
      '....OO......................',
      '......................OO....',
      '.....................OMSO...',
      '....................OMMSO...',
      '...................OMMMSO...',
      '...................OMMSSO...',
      '..................OMMMSSO...',
      '..................OMMMSSO...',
      '..................OJJJJJO...',
      '.................OOMMMSSO...',
      '.................OMMMMSSO...',
      '.................OMMMMSSO...',
      '..................OMMMSSO...',
      '..................OOMSSO....',
      '...................OOOO.....'
    ]
  };
  BACK_MANES.applejack = [];

  // Muffins / Derpy: Messy shaggy tousled blonde tufts (fuller shoulder-length neck spikes!)
  FRONT_MANES.messy = {
    dx: -6, dy: -6, g: [
      '..........OOO..OO..........',
      '........OOMMOOOMMO.........',
      '.......OMMMMMMMMMOO........',
      '....OOOMMMMMMMMMMMOO.......',
      '...OMMMMMMMMMMMMMMMMO......',
      '..OMMMMMMMSSSSSSSSSSOO.....',
      '.OMMMMMMMSSSSSSSSSSSS......',
      '.OMMMMMMSSSSSSSSSSSSS......',
      'OMMMMMSSSSSSSSSSSSSSS......',
      'OMMMMSSSSSSSSSSSSSSSS......',
      'OMMSSOOOSSSSOOOSSSOO.......',
      '.OSSO...OSSO...OSSO........',
      '..OO.......................',
      '...........................',
      '.......................OO..',
      '.....................OMMSO.',
      '....................OMMSSO.',
      '...................OOMMSSO.',
      '...................OMMMSSOO',
      '..................OMMMSSSO.',
      '..................OOMMSSOO.',
      '...................OMMSSO..',
      '..................OOMSSO...',
      '...................OSSO....',
      '....................OO.....'
    ]
  };
  BACK_MANES.messy = [];

  // Princess Luna: Ethereal billowing starry night-sky mane (crown + wide behind-body starry cloud curtain, chestpiece & wings clear!)
  FRONT_MANES.royal_luna = {
    dx: -7, dy: -6, g: [
      '........OOOOOOOOOOOOO.........',
      '......OOMMM222MMMMMMMOO.......',
      '....OOMMMM22222MMMMMMMMOO.....',
      '...OMMMMM22MMMMM2MMMMMMMMO....',
      '..OMMMMM22MMMMMMM2MMMMMMMO....',
      '.OMMMMMM2MMMMMMMM22MMMMMMO....',
      '.OMMMMMM2MMMMMMMM2MM....MMO...',
      'OMMMMMMSSSSSSSSSSMMM.....MMO..',
      'OMMMMMSSSSSSSSSSSSMM......MMO.',
      'OMMMMMSSSSSSSSSSSSSS......MMO.',
      'OMMMMSSSSSSSOOOOOOOO......MMO.',
      '.OMMMSSSOO................MMO.',
      '..OMSSOO..................MMO.',
      '...OOO....................MMO.',
      '..........................MMO.',
      '.........................M2MO.',
      '.........................M2MO.'
    ]
  };
  BACK_MANES.royal_luna = [];
  UNDER_BODY_MANES.royal_luna = {
    dx: -8, dy: 2,
    g: [
      '...............OMMMSSS222OO.........',
      '...............O2MMMSSSS222O........',
      '...............O22MMMSSSSS22OO......',
      '...............O222MMMMMMMM222O.....',
      '...............O22222MMMMMMMM22O....',
      '...............O2222222MMMMMM222O...',
      '................O22222222MMMMM22O...',
      '.................O22222222MMMMM22O..',
      '..................O222222222MMMM22O.',
      '................O..O22222222222222O.',
      '..............OOSOO.O22222222222222O',
      '.............OMMSSSO.O22M2222222222O',
      '............O22MMSS2O.O22MMMMM22222O',
      '............O22MMSS2O..O2MMMMMM2222O',
      '............O222MMS2O..O22MMMMMM2222',
      '............O2222MMM2O..O22MMMMM2222',
      '............O2M2222M2O..O22MMMMM2222',
      '............O2MM22222O..O2MMMMM22222',
      '............O2MMMM222O.O22SMMM22222O',
      '............O22MMMMM22O22SSMMM22222O',
      '.............O2MMMMMM222SSSSMM2222O.',
      '.............O2MMMMMM22SSSSSMM2222O.',
      '.............O2MMMMSS2MSSSSSM2222O..',
      '.............O22MMMMSMSSSSSSMM222O..',
      '.............O22222MMMSSSSSSM222O...',
      '.............O2222222MSSSSSMM22O....',
      '.............O222222MMSSSSSM22O.....',
      '............O22MMMM2MMMSMMM22O......',
      '.....OOO...O222MMMMMMMMMMM22O.......',
      '....OMS2OOO2222MMSSSSMMMM22O........',
      '....O2MM222222MMMSSSSSM222O.........',
      '....O222M22222MMSSSSSM22OO..........',
      '.....O22222222MMSSSS222O............',
      '.....O2222222MMSSSS22OO.............',
      '......O2MM2MMMMS222OO...............',
      '.......O222MM2222OO.................',
      '........OOOOOOOOO...................',
      '....................................'
    ],
    sitDx: -8, sitDy: 2,
    sit: [
      '................OMSSSS22OO..........',
      '...............O2MMMSSSS22OO........',
      '...............O22MMMSSSS222O.......',
      '...............O2222MMMMMMM22O......',
      '...............O222222MMMMMM22O.....',
      '................O222222MMMMMM22O....',
      '.................O2222222MMMMM22O...',
      '..................O22222222MM2M22O..',
      '...................O2222222222222O..',
      '...............OOO..O2222222222222O.',
      '..............OMSSO.O22MMMMMM22222O.',
      '.............O2MSSSO.O22MMMMMMM2222O',
      '............O22MMSS2O.O22MMMMMMM222O',
      '............O22MMSS2O..O22MMMMMM222O',
      '............O2222MM2O...O22MMMMMM22O',
      '............O22222MM2O..O22MMMMMM22O',
      '............O2MM222M2O..O22MMMMMMM2O',
      '............O22MMM222O..O2MMMMMMM22O',
      '.............O2MMMMM2O.O22MMMMMM222O',
      '.............O2MMMMMM2O22MSSMMM222O.',
      '.............O2MMSSMM222MSSSMMM222O.',
      '.............O2MMMSSS22MSSSSMM222O..',
      '.............O222MMMS2MMSSSSMM222O..',
      '........OO...O222222M2MSSSSSMM22O...',
      '.......O22OOO22222222MMSSSSSM22O....',
      '......OMMSSSMMM222222MMSSSSS22O.....',
      '......O2MMMMMMM22222MMMSSSS22O......',
      '......O222222222MMMMMMMSS222O.......',
      '.......O222222MMMMMMMMMM22OO........',
      '........O2222MMMMSSSSS222O..........',
      '.........O222MMSSSS2222OO...........',
      '..........OOO2222222OOO.............'
    ],
    lieDx: -8, lieDy: 1,
    lie: [
      '................OMMSSS222OO.........',
      '...............O22MMSSSS222O........',
      '...............O222MMMSSSS22O.......',
      '...............O2222MMMMMMM22O......',
      '................O22222MMMMMM22O.....',
      '................O2222222MMMMM22O....',
      '.................O22222222MMMM22O...',
      '...............OOOO22222222222222O..',
      '..............OMMSOO2222222222222O..',
      '.............OMMMS2OO22MMMMMM22222O.',
      '............O2MMMSS2OO22MMMMMM2222O.',
      '............O22MMSS2O.O22MMMMMM2222O',
      '............O222MMM2O..O22MMMMMM222O',
      '.............O2MM222O...O22MMMMMM22O',
      '.............O2MMMM22O...O2SSMMMM22O',
      '.............O2SSMMM2O...O2MSSMMM22O',
      '.............O2SSSSM2O.OO2MMSMMMM22O',
      '.............O2MSSSSS2O22MMMMMMM22O.',
      '..............O2MMSSS222MMMMMMM222O.',
      '.......OOOOOOOO222MMSMMMMSSSMM222O..',
      '......OSSS22222222222MMSSSSSMM22O...',
      '......OMMMMMMM222222MMSSSSSSM22O....',
      '......O22MMM2222222MMMSSSSSM22O.....',
      '.......O2222222222MMMSSSSS222O......',
      '........O22MMMMMMMMMMSSS222OO.......',
      '.........OO2222SSS222222OOO.........'
    ]
  };

  // Princess Celestia: Ethereal waving 4-band pastel aurora mane (crown + wide floor-approaching aurora curtain behind body/wings!)
  FRONT_MANES.royal_celestia = {
    dx: -7, dy: -6, g: [
      '........OOOOOOOOOOOOO.........',
      '......OOMMMMMM22222MMOO.......',
      '....OOMMMMM22222222222OO......',
      '...OMMMMM22222!!!!22222MO.....',
      '..OMMMMM222!!!!!!66666MMO.....',
      '.OMMMMM22!!!!!66666666MMO.....',
      '.OMMMMM2!!!!66666666....6MO...',
      'OMMMMMSSSS!!66666666.....6MO..',
      'OMMMMSSSSSSSS6666666......6MO.',
      'OMMMMSSSSSSSS6666666......6MO.',
      'OMMMSSSSSSSOOOOOOOO.......6MO.',
      '.OMMSSSOO.................6MMO',
      '..OSSOO...................!6MO',
      '...OOO....................!6MO',
      '..........................2!6O',
      '.........................2!!6O',
      '.........................22!6O'
    ]
  };
  BACK_MANES.royal_celestia = [];
  UNDER_BODY_MANES.royal_celestia = {
    dx: -8, dy: 2,
    g: [
      '................O222MMMMMO..........',
      '...............O!!222MMMMMOO........',
      '...............O!!!2222MMMMMO.......',
      '...............O6!!!!2222MMMMO......',
      '...............O666!!!22222MMMO.....',
      '................O666!!!!2222MMMO....',
      '.................O666!!!!2222MMMO...',
      '..................O6666!!!222MMMO...',
      '..................O66666!!!222MMMO..',
      '...................O66666!!!222MMO..',
      '...............OOO..O6666!!!222MMMO.',
      '..............O!22O..O6666!!!222MMO.',
      '.............O!!22MO..O6666!!222MMMO',
      '............O66!22MMO.O6666!!!22MMMO',
      '............O66!22MMO..O6666!!222MMO',
      '............O66!!22MO..O6666!!222MMO',
      '............O66!!22MMO..O666!!222MMO',
      '............O666!22MMO..O666!!222MMO',
      '............O666!22MMO.O6666!!222MMO',
      '............O666!22MMO.O666!!!22MMMO',
      '............O666!22MMMO666!!!222MMMO',
      '.............O66!22MMM6666!!!22MMMO.',
      '.............O6!!22MMM666!!!222MMMO.',
      '.............O6!!22MMM66!!!222MMMO..',
      '.............O66!!22M66!!!222MMMMO..',
      '.............O66!!22M6!!!222MMMMO...',
      '.............O66!!222!!!2222MMMO....',
      '.............O666!!22!!2222MMMMO....',
      '..............O66!!2!!222MMMMMO.....',
      '....O........O6666!!2222MMMMMO......',
      '...O6O......O66!!!!!222MMMMMO.......',
      '..OM!O.....O66!!!!2222MMMMMO........',
      '..OM26OO.OO66!!!!222MMMMMMO.........',
      '...O2!66O666!!!2222MMMMMMO..........',
      '...OM2!6666!!!2222MMMMMOO...........',
      '....O22!!!!!2222MMMMMMO.............',
      '....OM22222222MMMMMMMO..............',
      '.....OMM2222MMMMMMMOO...............',
      '......OMMMMMMMMMMOO.................',
      '.......OOOMMMOOOO...................',
      '..........OOO.......................'
    ],
    sitDx: -8, sitDy: 2,
    sit: [
      '................O222MMMMOO..........',
      '...............O!!222MMMMMOO........',
      '...............O!!!2222MMMMMO.......',
      '...............O6!!!!2222MMMMO......',
      '...............O666!!!22222MMMO.....',
      '................O666!!!!2222MMMO....',
      '.................O666!!!!2222MMMO...',
      '..................O6666!!!222MMMO...',
      '..................O66666!!!222MMMO..',
      '...................O66666!!!222MMO..',
      '..............OOOOO.O66666!!!22MMMO.',
      '.............O!!22MO.O6666!!!222MMO.',
      '............O66!22MMO.O6666!!!22MMMO',
      '............O66!22MMO..O666!!!222MMO',
      '............O66!!2MMO..O6666!!222MMO',
      '............O66!!22MO...O666!!!22MMO',
      '............O666!22MMO..O666!!!22MMO',
      '............O666!22MMO..O666!!222MMO',
      '.............O66!22MMO..O666!!22MMMO',
      '.............O66!22MMO.O666!!!22MMMO',
      '.............O66!22MMMOO66!!!222MMMO',
      '.............O66!22MMMO666!!222MMMO.',
      '.............O66!!2MMM666!!!22MMMMO.',
      '.............O66!!22MM6!!!!222MMMO..',
      '.....OO......O66!!22M6!!!!222MMMMO..',
      '....O!6O.....OO66!!22!!!2222MMMMO...',
      '....O2!6OOOOO6666!!22!!2222MMMMO....',
      '....OM!!66666666!6!!!22222MMMMO.....',
      '....OM2!!!666!!!!!!22222MMMMMO......',
      '.....OM22!!!!!!!!22222MMMMMMO.......',
      '......OM222222222222MMMMMMMO........',
      '.......OMM2222222MMMMMMMMOO.........',
      '........OMMMMMMMMMMMMMMOO...........',
      '.........OOMMMMMMMMMMOO.............'
    ],
    lieDx: -8, lieDy: 1,
    lie: [
      '................O222MMMMMO..........',
      '...............O!!!222MMMMOO........',
      '...............O6!!!2222MMMMO.......',
      '...............O66!!!!2222MMMO......',
      '................O666!!!2222MMMO.....',
      '................O6666!!!!222MMMO....',
      '.................O6666!!!!222MMMO...',
      '..................O6666!!!!222MMO...',
      '...............OOO.O6666!!!222MMMO..',
      '..............O!2MO.O6666!!!222MMMO.',
      '.............O6!22MO.O6666!!!222MMO.',
      '............O66!22MMO.O6666!!222MMO.',
      '............O66!!2MMO..O666!!!22MMMO',
      '............O666!22MO..O6666!!222MMO',
      '.............O66!22MMO..O666!!222MMO',
      '.............O66!22MMO..O666!!222MMO',
      '.............O66!22MMO..O666!!222MMO',
      '.............O66!22MMO..O66!!!22MMMO',
      '.............O66!!2MMMOO666!!222MMO.',
      '.....OO.......O6!!22MM6666!!222MMMO.',
      '....O!6OO.....O6!!22M666!!!222MMMO..',
      '....O2!66OOOOOO66!!22!!!!!222MMMMO..',
      '....OM2!6666666666!2!!!!2222MMMMO...',
      '.....OM2!!!!!!!!!!!2222222MMMMMO....',
      '......OM22!!!!!!!2222222MMMMMMO.....',
      '.......OM22222222222MMMMMMMMOO......',
      '........OMMMMMMMMMMMMMMMMMOO........',
      '.........OOMMMMMMMMMMMMOOO..........'
    ]
  };

  // Princess Cadance: Sleek tricolor royal mane descending to knee height with signature spiral scroll tip!
  FRONT_MANES.royal_cadance = {
    dx: -6, dy: -5, g: [
      '.......OOOOOOOOOO..........',
      '.....OOMMMMM222MMOO........',
      '....OMMMMM2222266MMO.......',
      '...OMMMM222266666MMMO......',
      '..OMMMM2226667766MMMO......',
      '.OMMMMM226677SSSSSSSS......',
      '.OMMMM226677SSSSSSSSS......',
      '.OMMMMSSSS77SSSSSSSSS......',
      'OMMMMSSSSSSSSSSSSSSSS......',
      'OMMMSSSSSSSSSSSSSSSOO......',
      'OMMSSSOO...OOOOOOOO........',
      '.OSSOO.....................',
      '..OO.......................',
      '.......................OO..',
      '......................M26O.',
      '.....................MM26O.',
      '.....................M266O.'
    ]
  };
  BACK_MANES.royal_cadance = [];
  UNDER_BODY_MANES.royal_cadance = {
    dx: -8, dy: 4,
    g: [
      '..................O22MMO........',
      '.................O622MMMO.......',
      '.................O6622MMMO......',
      '.................O66222MMMO.....',
      '.................O66622MMMO.....',
      '.................O666222MMMO....',
      '..................O666222MMMO...',
      '...................O66622MMMO...',
      '...................O666222MMO...',
      '....................O66222MMMO..',
      '....................O66622MMMO..',
      '....................O66622MMMO..',
      '....................O66622MMMO..',
      '....................O66622MMMO..',
      '....................O66622MMMO..',
      '...................O666222MMMO..',
      '...................O666222MMMO..',
      '..................O666622MMMO...',
      '.................O6666222MMMO...',
      '................O6666222MMMO....',
      '................O6662222MMMO....',
      '...............O6662222MMMO.....',
      '.....OOOOO....O6666222MMMMO.....',
      '....OSSSSSO..O6666222MMMMO......',
      '...OS44444OOO6666222MMMMO.......',
      '...OS4777OO66662222MMMMO........',
      '...OS47OOO66662222MMMMO.........',
      '...OS226O66662222MMMMO..........',
      '...OS2266662222MMMMMO...........',
      '...OSS22222222MMMMOO............',
      '....OMMM2222MMMMMO..............',
      '.....OMMMMMMMMMOO...............',
      '......OOMMMMOOO.................',
      '........OOOO....................'
    ],
    sitDx: -8, sitDy: 3,
    sit: [
      '..................O22MMO........',
      '.................O622MMMO.......',
      '.................O6622MMMO......',
      '.................O66222MMMO.....',
      '.................O66622MMMO.....',
      '.................O666222MMMO....',
      '..................O666222MMO....',
      '...................O66622MMMO...',
      '...................O666222MMO...',
      '....................O66222MMO...',
      '....................O66622MMMO..',
      '....................O66622MMMO..',
      '....................O66622MMMO..',
      '....................O66622MMMO..',
      '....................O66622MMMO..',
      '...................O666222MMMO..',
      '...................O666222MMO...',
      '..................O666222MMMO...',
      '.................O666222MMMO....',
      '...............OO6662222MMMO....',
      '..............O66662222MMMO.....',
      '.....OOOO...OO66662222MMMO......',
      '....OSSS4OOO666662222MMMO.......',
      '....OS447O666662222MMMMO........',
      '...OSS476666622222MMMMO.........',
      '....OS4266622222MMMMMO..........',
      '....OSS222222MMMMMMOO...........',
      '.....OSSMMMMMMMMMOO.............',
      '......OSMMMMMMOOO...............',
      '.......OOOOOOO..................'
    ],
    lieDx: -8, lieDy: 2,
    lie: [
      '..................O22MMO........',
      '.................O622MMMO.......',
      '.................O6622MMMO......',
      '.................O66222MMMO.....',
      '.................O666222MMMO....',
      '..................O66622MMMO....',
      '...................O66222MMMO...',
      '...................O66622MMMO...',
      '....................O66222MMO...',
      '....................O66622MMO...',
      '....................O66622MMMO..',
      '....................O66622MMMO..',
      '....................O66622MMO...',
      '....................O66622MMO...',
      '...................O66622MMMO...',
      '.................OO666222MMMO...',
      '................O6666222MMMO....',
      '.............OOO6666222MMMO.....',
      '.....OOO...OO666662222MMMO......',
      '....O447OOO6666662222MMMO.......',
      '....OS4476666622222MMMMO........',
      '....OSS4462222222MMMMMO.........',
      '.....OSS44222MMMMMMMOO..........',
      '......OSSSSMMMMMMOOO............',
      '.......OOOSMOOOOO...............'
    ]
  };

  // Maud Pie: Dead-straight blunt-cut mauve bob bangs (flush neck curtain — ZERO dance/trot/headTurn holes!)
  FRONT_MANES.maud = {
    dx: -5, dy: -4, g: [
      '.....OOOOOOOOOOOOO.........',
      '....OMMMMMMMMMMMMMOO.......',
      '...OMMMMMMMMMMMMMMMMO......',
      '..OMMMMMMMMMMMMMMMMMMO.....',
      '..OMMMMMMMMMMMMMMMM...O....',
      '..OMMMMMMMMMMMMMMMM....SO..',
      '..OMMMMMMMSSSSSSSSS....SO..',
      '..OMMMMMSSSSSSSSSSS....SO..',
      '..OSSSSSSSSSSSSSSSS....SO..',
      '..OOOOOOOOOOOOOOOOO....SO..',
      '.......................SO..',
      '.......................SO..',
      '......................OSO..',
      '....................OMMSO..',
      '...................OMMMSO..',
      '...................OMMMSO..',
      '...................OMMMSO..',
      '...................OMMMSO..',
      '..................OMMMSSO..',
      '..................OMMMSSO..',
      '..................OOOOOOO..'
    ]
  };
  BACK_MANES.maud = [];

  // Marble Pie: Long shy straight slate bangs covering far eye + long straight shoulder/chest drape!
  FRONT_MANES.marble = {
    dx: -5, dy: -4, g: [
      '.....OOOOOOOOOOOOO.........',
      '....OMMMMMMM22MMMMOO.......',
      '...OMMMMMMM22MMMMMMMO......',
      '..OMMMMMMM22MMMMMMMMMO.....',
      '..OMMMMMMM2MMMMMMMM...O....',
      '.OMMMMMMMMSSSSSSSSS....SO..',
      '.OMMMMMMMSSSSSSSSSS....SO..',
      '.OMMMMMMMSSSSSSSSSS....SO..',
      '.OMMMMMMMSSSSSSSSSS....SO..',
      '.OMMMMMMMSSSOOOOOOO....SO..',
      '.OMMMMMMMSSO...........SO..',
      '.OMMMMMMMSSO...........SO..',
      '.OMMMMMMMSSO..........OSO..',
      '..OMMMMMSSO.........OMMSO..',
      '..OMMMMMSSO........OMM2SO..',
      '...OMMMSSO.........OMM2SO..',
      '...OMMMSSO.........OMM2SO..',
      '....OMMSSO........OMMM2SO..',
      '....OOMSSO........OMMM2SO..',
      '.....OOSO.........OMMM2SO..',
      '......OO..........OMMMSSO..',
      '..................OMMMSSO..',
      '..................OMMMSSO..',
      '..................OMMMSSO..',
      '..................OMMMSSO..',
      '...................OMMSSO..',
      '...................OMMSSO..',
      '....................OOOOO..'
    ]
  };
  BACK_MANES.marble = [];

  // Limestone Pie: Wild swept-back jagged unkempt spikes extending cleanly to shoulder!
  FRONT_MANES.limestone = {
    dx: -6, dy: -6, g: [
      '.............OOOOO..........',
      '..........OOMMMMMMOOO.......',
      '........OOMMMMMMMMMMMOO.....',
      '......OOMMMMMMMMMMMMMMMO....',
      '....OOMMMMMMMMMMMMMMMMMOO...',
      '...OMMMMMMMSSSSSSSSSSSSSMO..',
      '..OMMMMMMSSSSSSSSSS....SSO..',
      '..OMMMMMSSSSSSSSSSS.....SO..',
      '..OMMMMSSSSSSSSSSSS.....SO..',
      '.OMMMMSSSSSSSSSSSSS.....SO..',
      '.OMMMSSSOOSSSSOOSSS.....SO..',
      '..OSSO....OSSO...OO.....SO..',
      '...OO......OO...........SO..',
      '........................OO..',
      '......................OMMSO.',
      '.....................OMMSSO.',
      '....................OOMMSSO.',
      '....................OMMMSSOO',
      '...................OMMMSSSO.',
      '...................OMMMSSO..',
      '..................OMMMSSOO..',
      '...................OMMSSO...',
      '..................OOMSSO....',
      '...................OSSO.....',
      '....................OO......'
    ]
  };
  BACK_MANES.limestone = [];

  // Aloe & Lotus Blossom: Neat rolled spa updo bun + soft curved side bangs (ZERO (0,7) pinhole!)
  FRONT_MANES.spa_bun = {
    dx: -5, dy: -5, g: [
      '..............OOOOOOO......',
      '......OOOOOOOOOMM22MMO.....',
      '....OOMMMMMMMMMMM22MMMO....',
      '...OMMMMMM22MMMMMMMMMMO....',
      '..OMMMMMM22MMMMMMMOOOO.....',
      '..OMMMMMSSSSSSSSSS.........',
      '..OMMMMSSSSSSSSSSS.........',
      '.OMMMMMSSSSSSSSSSS.........',
      '.OMMMMSSSSSSSSSSOO.........',
      '.OMMMSSSSOO.OOOOO..........',
      '.OMMSSO....................',
      '..OSO......................',
      '...O.......................'
    ]
  };
  BACK_MANES.spa_bun = [];

  // Trixie: Sweeping curled bangs + adorable far-cheek curl + shoulder lock!
  // Solid continuous bangs behind horn (ZERO hornless forehead hole!) + clear far eyelash & cheek!
  FRONT_MANES.trixie = {
    dx: -7, dy: -7, g: [
      '........OOOOOOOOOO.........',
      '......OOMMMMMMMMMMOO.......',
      '.....OMMMMMMMMMMMMMMO......',
      '....OMMMMMMMMMMMMMMMOO.....',
      '...OMMMMMMSMMMMMMMMMMSO....',
      '...OMMMMMMMMMMMMMMMMMSSO...',
      '..OMMMMMMMMMMMMMMMMMSSO....',
      '..OMMMMMMMMMMMMMMMMSSO.....',
      '.OMMMMMMMMMMMMMMMSSSS......',
      '.OSSMMMMSSSSSSSSSSSS.......',
      '.OSSSSSSSSOOOOOOOOOS.......',
      '.OSSSSSOOO.........O.......',
      '..OSSSO....................',
      '..OSSO.....................',
      '..OSSO.....................',
      '...OSO.....................',
      '...OSO................OOO..',
      '.O.OSO...............OSSOO.',
      'OSOSSO...............OSSOO.',
      'OSSSO................OSSOO.',
      '.OOO................OSSOO..',
      '...................OSMSO...',
      '...................OSMSOO..',
      '..................OMMMO....',
      '..................OMSSO....',
      '.................OMMSSO....',
      '.................OMSOOSOO..',
      '.................OSSSSSO...',
      '..................OSSSO....',
      '...................OOO.....'
    ]
  };
  BACK_MANES.trixie = [];

  // Big McIntosh: Heavy windswept stallion bangs shadowing brow (clear eyes/lashes + ZERO (0,7) pinhole!)
  FRONT_MANES.bigmac = {
    dx: -6, dy: -5, g: [
      '........OOOOOO..OOO........',
      '......OOMMMMMMOOMMO........',
      '....OOMMMMMMMMMMMMMO.......',
      '...OMMMMMMMMMMMMMMMMO......',
      '..OMMMMMMMMMMMMMMMMMMO.....',
      '.OMMMMMMMSSSSSSSSSSSS......',
      '.OMMMMMMSSSSSSSSSSSSS......',
      'OMMMMMSSSSSSSSSSSSSSS......',
      'OMMMMSSSSSSSSSSSSSSSS......',
      'OMMMMSSSSSSSSSSSSSSSS......',
      'OMMMSSSSSOOOOOOOOOOOO......',
      '.OMMSSOO...................',
      '..OSO......................',
      '...O..................OO...',
      '.....................OMSO..',
      '....................OMMSO..',
      '...................OMMSSO..',
      '....................OSSO...',
      '.....................OO....'
    ]
  };
  BACK_MANES.bigmac = [];

  // Cheerilee: Bouncy two-tone curled pale-pink bangs & shoulder curls (clear lower lash + sealed sit/lie HT seam!)
  FRONT_MANES.cheerilee = {
    dx: -6, dy: -5, g: [
      '.......OOOOOOOOOO..........',
      '.....OOMMMM222MMMOO........',
      '....OMMMMM22222MMMMO.......',
      '...OMMMMM22MMMM2MMMMO......',
      '..OMMMMMM22MMMMSSSSSOO.....',
      '.OMMMMMMSSSSSSSSSSSSS......',
      '.OMMMMMSSSSSSSSSSSSSS......',
      '.OMMMMSSSSSSSSSSSSSSS......',
      'OMMMMSSSSSSSSSSSSSSSS......',
      'OMMMSSSSOO.OOOOOOOOOO......',
      '.OMMSSO....................',
      '..OOOO.....................',
      '...........................',
      '......................OO...',
      '.....................OM2O..',
      '....................OMM2SO.',
      '...................OMM22SO.',
      '..................OMMMSSO..',
      '...................OMMSSO..',
      '..................OMM2SSO..',
      '...................OOMSSO..',
      '...................OOOOO...'
    ]
  };
  BACK_MANES.cheerilee = BACK_MANES.curled;

  // Zecora: Stiff upright white-and-charcoal striped zebra mohawk seated flush on skull & hugging ear/neck!
  FRONT_MANES.mohawk = {
    dx: -2, dy: -3, g: [
      '.......OO22OO22O...........',
      '......OMM22MM22MO..........',
      '......OMM22MM22MMO.........',
      '......OMM22MM22MMO.........',
      '......OMM22MM22MMO.........',
      '......OSS44SS44SSO...O.....',
      '......OOOOOOOOOOOO...O2O...',
      '.....................OMO...',
      '.....................O2O...',
      '.....................OMO...',
      '....................O2O....',
      '...................OMO.....',
      '..................O2O......',
      '.................OMO.......',
      '................O2O........',
      '................OMO........',
      '...............O2O.........',
      '...............OO..........'
    ]
  };
  BACK_MANES.mohawk = [];

  // Fillies: Apple Bloom blunt bob, Sweetie Belle / Diamond Tiara curls, Scootaloo spiky, Babs sweeping bangs, Silver Spoon side part
  // All neck tufts clear lower near eyelash (hx=13, hy=10)!
  FRONT_MANES.filly_bob = {
    dx: -5, dy: -4, g: [
      '.....OOOOOOOOOOOO..........',
      '....OMMMMMMMMMMMMOO........',
      '...OMMMMMMMMMMMMMMMO.......',
      '..OMMMMMMMMMMMMMMMMM.......',
      '..OMMMMMMMSSSSSSSSSS.......',
      '.OMMMMMMMSSSSSSSSSSS.......',
      '.OMMMMMMSSSSSSSSSSSS.......',
      '.OMMMMMSSSSSSSSSSSSS.......',
      '.OSSSSSSSSSSSSSSSSSS.......',
      '.OOOOOOOO.OOOOOOOOOO.......',
      '...........................',
      '...........................',
      '...........................',
      '....................OO.....',
      '...................OMSO....',
      '..................OMMSO....',
      '..................OMMSSO...',
      '..................OMMSSO...',
      '...................OMSSO...',
      '...................OOOOO...'
    ]
  };
  BACK_MANES.filly_bob = [];

  FRONT_MANES.filly_curl = {
    dx: -6, dy: -5, g: [
      '.......OOOOOOOOOO..........',
      '.....OOMMMM222MMMOO........',
      '....OMMMMM22222MMMMO.......',
      '...OMMMMM22MMMM2MMMMO......',
      '..OMMMMMM22MMMMSSSSSO......',
      '.OMMMMMMSSSSSSSSSSSSS......',
      '.OMMMMMSSSSSSSSSSSSSS......',
      '.OMMMMSSSSSSSSSSSSSSS......',
      'OMMMMSSSSSSSSSSSSSSOO......',
      'OMMMSSSOO.OOOOOOOOO........',
      '.OMSSO.....................',
      '..OOO......................',
      '...........................',
      '......................OO...',
      '.....................OM2O..',
      '....................OMM2SO.',
      '...................OMM22SO.',
      '...................OMMMSSO.',
      '...................OMM2SSO.',
      '....................OOMSSO.',
      '.....................OOOO..'
    ]
  };
  BACK_MANES.filly_curl = [];

  FRONT_MANES.filly_spiky = {
    dx: -6, dy: -5, g: [
      '.........OOO..OO...........',
      '.......OOMMOOOMMO..........',
      '.....OOMMMMMMMMMMO.........',
      '....OMMMMM22MMMMMMO........',
      '..OOMMMMM222MMMMMMO........',
      '.OMMMMMMMSSSSSSSSSS........',
      '.OMMMMMMSSSSSSSSSSS........',
      '.OMMMMMSSSSSSSSSSSS........',
      'OMMMMMSSSSSSSSSSSSS........',
      'OOMMMSSSSOOSSSSSSOO........',
      '..OOMSSOO..OOSSOO..........',
      '....OOO......O.............',
      '...........................',
      '......................OO...',
      '.....................OMSO..',
      '....................OMMSSO.',
      '.....................OSSO..',
      '......................OO...'
    ]
  };
  BACK_MANES.filly_spiky = [];

  FRONT_MANES.babs_sweep = {
    dx: -6, dy: -5, g: [
      '......OOOOOOOOOOO..........',
      '....OOMMMMM222MMMOO........',
      '...OMMMMMM22222MMMMO.......',
      '..OMMMMMM222222MMMMMO......',
      '.OMMMMMM222SSSSSSSSSS......',
      '.OMMMMMM22SSSSSSSSSSS......',
      '.OMMMMMM22SSSSSSSSSSS......',
      '.OMMMMMMMSSSSSSSSSSSS......',
      '.OMMMMMMMSSSSSSSSSSOO......',
      '.OMMMMMMMSSSOOOOOOO........',
      '.OMMMMMMMSSO...............',
      '..OMMMMMSSO................',
      '...OOMMSSO.................',
      '....OOOO..............OO...',
      '.....................OMSO..',
      '....................OMMSO..',
      '.....................OSSO..',
      '......................OO...'
    ]
  };
  BACK_MANES.babs_sweep = [];

  FRONT_MANES.silver_part = {
    dx: -5, dy: -4, g: [
      '......OOOOOOOOOOO..........',
      '....OOMMMMM22MMMMOO........',
      '...OMMMMMM22MMMMMMMO.......',
      '..OMMMMMMMSSSSSSSSSS.......',
      '.OMMMMMMMSSSSSSSSSSS.......',
      '.OMMMMMMSSSSSSSSSSSS.......',
      '.OMMMMMSSSSSSSSSSSSS.......',
      '.OMMMMSSSSSSSSSSSSSS.......',
      '.OMMMSSSSSSOOOOOOOOO.......',
      '.OMMMSSOO..................',
      '..OOOO.....................',
      '...........................',
      '...........................',
      '....................OO.....',
      '...................OMSO....',
      '..................OM2SO....',
      '..................OJJJO....',
      '..................OM2SSO...',
      '..................OMMSSO...',
      '...................OMSSO...',
      '...................OOOO....'
    ]
  };
  BACK_MANES.silver_part = [];

  // =========================================================================
  // 4. COMPLETE TAILS LIBRARY
  // =========================================================================

  // Rainbow Dash: Bold jagged 6-stripe arching rainbow tail (red->orange->yellow->green->blue->purple)!
  TAILS.rainbow_spiky = {
    dx: 15, dy: -2,
    sitDx: 18, sitDy: 4,
    lieMidDx: 22, lieMidDy: 2,
    lieDx: 24, lieDy: 0,
    sit: [
      '...OMMMMMMMOO.....',
      '.OOMM2222MMMMO....',
      'OMM222222222MMO...',
      'MM22666666622MMO..',
      'M2266!!!!!6622MMO.',
      '266!!####!!!622MMO',
      '66!!##%####!6622MO',
      '!!##%%%%%%#!666677',
      '##%%%&&&%%##!!62$M',
      '#%%&&...&%%##!62MM',
      '..&......&%##!622M',
      '.........&%#!!62MM',
      '.........&%#!62478',
      '.........&%$@7@@$_',
      '.........&^$$$$^&.',
      '..........&^^^^&..'
    ],
    g: [
      '..OMMMMMMMMMOO.....',
      '.OMM222222MMMMO....',
      'OMM226662222MMMO...',
      'M2266666666222MMO..',
      'M266!!!!!!66622MMO.',
      '266!!###!!!6662MMO.',
      '6!!##%%###!!6622MMO',
      '!##%%%%%%##6!662M47',
      '##%%&&&&%%!!!66627$',
      '__&&....&%%#!!6!!#%',
      '........&%%#!!62#%&',
      '.........&%##!622MO',
      '.........&%##!622MO',
      '.........&%#!!622MO',
      '........&%%#!662247',
      '........&%##!6!!6!$',
      '........&%#!!62###_',
      '........&%#!622M%&.',
      '........&^$@74MMO..',
      '........&^$@74SO...',
      '.........&^$@7SO...',
      '.........&^^$@49...',
      '..........&&^$78...'
    ]
  };

  // Fluttershy: True floor-sweeping lush wavy pastel-pink tail!
  TAILS.long_sweep = {
    dx: 15, dy: -2,
    useSitInMid: true,
    sitMidDx: 18, sitMidDy: 3,
    sitDx: 18, sitDy: 4,
    lieMidDx: 22, lieMidDy: 0,
    lieDx: 24, lieDy: -1,
    sit: [
      '...OOMMMMMOOO........',
      '..OMMMMMMMMMMO.......',
      '.OMMMMMMMMMMMMOO.....',
      'OMMMMMMMMMMMMMMMO....',
      'MMMMMMMMMMMMMMMMO....',
      'MMMMMMMMMMMMMMMMMO...',
      'MMMMMMSSSMMMMMMMMMO..',
      'MMMMSSSSSSSMMMMMMMO..',
      'MMMSSSOOSSSSMMMMMMMO.',
      'MSSSOO..OSSSMMMMMMMO.',
      'SSSO.....OSSSMMMMMMO.',
      '..O.......OSSMMMMMMSO',
      '..........OSSSMMMMSSS',
      '..........OSSMMMMSSSS',
      '..........OSSMMMMSSSS',
      '..........OSSSMMMSSSO',
      '..........OSSSSSSSSSO',
      '...........OSSSSSSOO.'
    ],
    g: [
      '..OOMMMMMMMOO..........',
      '.OMMMMMMMMMMMO.........',
      'OMMMMMMMMMMMMMO........',
      'MMMMMMMMMMMMMMMO.......',
      'MMMMMMMMMMMMMMMO.......',
      'MMMMMMSMMMMMMMMMO......',
      'MMMMSSSSSMMMMMMMO......',
      'MMSSSSSSSSMMMMMMO......',
      'MSSSOOOOSSMMMMMMO......',
      'OSOO...OSSSMMMMMO......',
      '.O.....OSSSMMMMMO......',
      '.......OSSSMMMMMO......',
      '........OSSMMMMMO......',
      '.......OSSSMMMMMO......',
      '.......OSSMMMMMMO......',
      '.......OSSMMMMMMO......',
      '.......OSSMMMMMMO......',
      '.......OSSMMMMMMO......',
      '.......OSSMMMMMMO......',
      '.......OSSMMMMMMMOOOO..',
      '.......OSSMMMMMMMOSSSO.',
      '.......OSSSMMMMMMMSSSSO',
      '.......OSMSSMMMMMMOSSSS',
      '.......OMMMMSMMMMMSSSSS',
      '.......OSMMMMMMMMMSSSSS',
      '........OSSMMMSMMMMSSSO',
      '.........OSSSSSSMMMSSSO',
      '..........OSSSSSSSSSSO.',
      '...........OOSSSSSSSO..'
    ]
  };

  // Rarity: Exact 1:1 sculptural tiered violet corkscrew spiral tail!
  // Extracted 1:1 from official Rarity reference
  TAILS.spiral_curl = {
    dx: 13, dy: -3,
    useSitInMid: true,
    sitMidDx: 19, sitMidDy: 3,
    sitDx: 19, sitDy: 4,
    lieDx: 26, lieDy: -1,
    sit: [
      '.....OOMMMMOO.....',
      '...OOMMMMMMMSO....',
      '..OMMMMMMMMSSSO...',
      '.OOMMMMMMMSSSSOO..',
      'MMMMOOOOOSSSSOSO..',
      'MMMMSSSOOOSSSOSSO.',
      'MMMMMSSSSOOMMSSSO.',
      'MMMMMMMMMMMMMSSO..',
      'MMMMMMMMMMMMMSSO..',
      'MMMMMMOOOOOOMMSSO.',
      'MMMMMMSSSSOOMMMSSO',
      'MMMMMSSSSSSOMMMSSO',
      'MSSMMSSSSSOOMMSSO.',
      'SSSSSSSSSSOOSSSO..',
      'SSSSSSSSOOOSSOO...',
      '...OOOOO..OOOO....'
    ],
    g: [
      '.....OOMMMMOO........',
      '....OMMMMMMMSO.......',
      '...OMMMMMMMMSSO......',
      '..OMMMMMMMMSSSO......',
      '..OMMMMMMMSSSSOO.....',
      '...OOOOOSSSSSOSO.....',
      '....OSSSSSSSOSSO.....',
      '.....OSSSOSOMSSO.....',
      '......OSSOOMMSSO.....',
      '......OSOMMMMSO......',
      '......OMMMMMMSO......',
      '......OMMMMMMO.......',
      '......OMMMMMO........',
      '......OMMMMO.........',
      '......OMMMOOOOOO.....',
      '.......OMOSSSSSOO....',
      '........OSSSSSSOO....',
      '.........OSSSSOSO....',
      '..........OOSOSSO....',
      '...........OSSSS.....',
      '...........OOMSO.....',
      '..........OMMMSO.....',
      '..........OMMMO......',
      '...........OSSO......',
      '............OSO......',
      '.............OO......'
    ]
  };

  // Applejack: Lush thick hock-length pale-blonde ponytail gathered with crimson hairband ('J') & full flared tuft!
  TAILS.tied = {
    dx: 15, dy: -2,
    sitDx: 18, sitDy: 4,
    lieMidDx: 22, lieMidDy: 1,
    lieDx: 24, lieDy: -1,
    sit: [
      '...OOMMMMMOO.......',
      '..OMMMMMMMMMO......',
      '.OMMMMMMMMMMMO.....',
      'OMMMMMMMMMMMMMO....',
      'MMMMMMMMMMMMMMMO...',
      'MMMMMMSSMMMMMMMO...',
      'MMMMMSSSSSMMMMMO...',
      'MMMSSSSSSSMMMMMO...',
      'MMSSSSOOSSSMMMO....',
      'SSSSOO.OJJJJJJJO...',
      '.SOO...OJJJJJJJJJO.',
      '.........OSSMMMMMMO',
      '.........OSSMMMMMMO',
      '..........OSSMMMMMO',
      '..........OSSSSSSMO',
      '..........OSSSSSSSO',
      '..........OSSSSSSSO'
    ],
    g: [
      '..OOMMMMMMOO......',
      '.OMMMMMMMMMMOO....',
      'OMMMMMMMMMMMMMO...',
      'MMMMMMMMMMMMMMO...',
      'MMMMMMMMMMMMMMMO..',
      'MMMMMSSSMMMMMMMMO.',
      'MMMSSSSSSSMMMMMMO.',
      'MMSSSSSSSSMMMMMMO.',
      'SSSSOOOOSSSMMMMMO.',
      'OSOO...OSSSMMMMMMO',
      '.O......OSSMMMMMMO',
      '........OSSMMMMMO.',
      '........OSSMMMMMO.',
      '........OSSMMMMMO.',
      '........OSMMMMMO..',
      '........OJJJJJO...',
      '........OJJJJO....',
      '........OSMMMMO...',
      '........OSSMMMMO..',
      '........OSSMMMMMO.',
      '.......OSSSMMMSSO.',
      '.......OSSSSSSSSO.',
      '.......OSSSSSSSSO.',
      '.......OSSSSSSSSO.',
      '........OSSSSSSO..'
    ]
  };

  // Trixie: Exact 1:1 lush cascading icy-blue tail!
  TAILS.trixie = {
    dx: 15, dy: -2,
    sitDx: 19, sitDy: 5,
    lieDx: 26, lieDy: 0,
    sit: [
      '.....OOOOO......',
      '...OOMMSSSO.....',
      '..OMMMMMMMMOO...',
      'OOMMMMMMMMMMMO..',
      'MMMMMMMMMMMMMMO.',
      'MMMMMMMMMMMMMMO.',
      'MMMMMMMMMMMSMSO.',
      'MMMMMMMMMMMSSSO.',
      'MMMMMMMMMMMSOSO.',
      'MMMMMMMMMMSSOOO.',
      'MMMMMMMMMMSSO...',
      'MMMMMMMSSSSSO...',
      'SMMMMMSSSSSSOO..',
      'SSSSSSSOSSSSSSO.',
      '...OOOO.OOOOOO..'
    ],
    g: [
      '......OOOOO......',
      '....OOMMSSSO.....',
      '...OMMMMMMMMOO...',
      '..OMMMMMMMMMMMO..',
      'OOMMMMMMMMMMMMMO.',
      '.OMMMMMMMMMMMMMO.',
      '..OMMMMMMMMMMMSO.',
      '...OMMMMMMMMSSSO.',
      '...OMMMMMMMMSSSO.',
      '...OMMMMMMMMSOSO.',
      '...OMMMMMMMSSOOO.',
      '....OMMMMMMSSO...',
      '.....OMMMSSSO....',
      '......OSSSSSO....',
      '......OSSSSSO....',
      '......OSSSSSSO...',
      '......OSSSSSSO...',
      '.......OSSSSSSO..',
      '........OSSSSSS..',
      '.........OOSSSSO.',
      '...........OOOOO.'
    ]
  };

  // Derpy / Muffins: Full hock-length shaggy jagged blonde tail + dedicated resting sit tail!
  TAILS.messy = {
    dx: 15, dy: -3,
    sitDx: 18, sitDy: 5,
    lieMidDx: 22, lieMidDy: 2,
    lieDx: 24, lieDy: 0,
    sit: [
      '...OMMMMMMMOO.....',
      '..OMMMMMMMMMMO....',
      'OOMMMMMMMMMMMMO...',
      'MMMMMMMMMMMMMMMO..',
      'MMMMMMMMMMMMMMMMO.',
      'MMMMMMSSMMMMMMMMO.',
      'MMMMSSSSSSMMMMMMSO',
      'MMMSSSSSSSSMMMMMSS',
      'MSSSSOOOSSSSMMMMMO',
      'SSSSO...OSSSMMMMMM',
      '..OO.....OSSSMMMMM',
      '.........OSSMMMMMM',
      '.........OSSMMMMMO',
      '.........OSSMMSSSO',
      '.........OSSSSSSSO',
      '..........OSSSSSO.'
    ],
    g: [
      '..OOMMMMMMMOO.....',
      '.OMMMMMMMMMMMO....',
      'OMMMMMMMMMMMMMO...',
      'MMMMMMMMMMMMMMMO..',
      'MMMMMMMMMMMMMMMMO.',
      'MMMMMSSSSMMMMMMMO.',
      'MMMSSSSSSSMMMMMMO.',
      'MMSSSSSSSSMMMMMSSO',
      'MSSSOOOOSSMMMMMSSO',
      'SSSO....OSSMMMMMMO',
      'OOO.....OSSMMMMMMO',
      '........OSSMMMMMMO',
      '........OSSMMMMMMO',
      '.......OSSSMMMMMSO',
      '.......OSSSMMMMMSO',
      '.......OSSMMMMSSSO',
      '......OSSMMMMMMOO.',
      '......OSMMSSSMMO..',
      '......OSMSSSSSO...',
      '.....OSSMSSSSSO...',
      '......OSOSSSSSO...',
      '.......O.OOSSO....'
    ]
  };

  // Princess Luna: Long billowing starry ethereal night-sky tail (mid-shin height, clearly above silver shoes!)
  TAILS.royal_luna = {
    dx: 14, dy: -5,
    useSitInMid: true,
    sitMidDx: 17, sitMidDy: 0,
    sitDx: 17, sitDy: 1,
    lieMidDx: 21, lieMidDy: -2,
    lieDx: 23, lieDy: -4,
    sit: [
      '...OO222222222OO.....',
      '..O222MMM2222222O....',
      '.O22M222222222222O...',
      'O2222222MMMMMM2222O..',
      '22M22222MMMMMMMM222O.',
      '2MM22222MMSSSSSMMM2O.',
      'SMM2222MMSSSSSSSMM22O',
      'SMM2222MSSSSSSSSSMM2O',
      'SMM22222222SSSSSSSM22',
      'MM2222OOOO22MSSSSSS22',
      'MM222O....O22MMSSSSS2',
      'M22OO......O22MMSSS22',
      '..O........O222MSSS2O',
      '..........O2222MMSS2O',
      '..........O2222M2MMMO',
      '..........O22222MMSSO',
      '...........O2222MSS2O',
      '............O22M22OO.',
      '.............OOOOO...'
    ],
    g: [
      '...OO2222222222OO.......',
      '..O222MMMMM222222O......',
      '.O22MMMMMM22222222O.....',
      'O22M222222222222222O....',
      'O2MM222222MM22222222O...',
      '2MM222222MMMMMM222222O..',
      '2MM22222MMMMMMMM222222O.',
      'SMM22222MMMSSSSMM22222O.',
      'SMM22222222SSSSSMMM2222O',
      'SMM2222OO222SSSSSMMM222O',
      'MMM22OO..OO22SSSSSMM222O',
      'MM22O......O22SSSSSMM22O',
      '222O........O22SSSSSM22O',
      'OOO.........O22SSSSSMM2O',
      '............O2MMSSSSMM2O',
      '...........O22MMSSSSM22O',
      '...........O22MMSSSSM2O.',
      '...........O22MMSSSS22O.',
      '...........O22MMMSSS2O..',
      '..........O222MMMSS22O..',
      '..........O222MMMSS2OOO.',
      '..........O222MMMM2222MO',
      '..........O222MMMM222MSO',
      '..........O2222MM2222M2O',
      '..........O2M22222222MO.',
      '...........O22222222M2O.',
      '............O2MM222M2O..',
      '.............O22222OO...',
      '..............OOOOO.....'
    ]
  };

  // Princess Celestia: Full-length 4-band pastel aurora S-wave tail kissing ground line with upturned wave tip!
  TAILS.royal_celestia = {
    dx: 14, dy: -5,
    useSitInMid: true,
    sitMidDx: 17, sitMidDy: 0,
    sitDx: 17, sitDy: 1,
    lieMidDx: 21, lieMidDy: -2,
    lieDx: 23, lieDy: -4,
    sit: [
      '...OO666666666O.......',
      '..O666666666666OO.....',
      '.O666666666666666O....',
      'O6666!!!!!!!!!6666O...',
      '6666!!!!!!!!!!!666O...',
      '666!!!2222222!!!666O..',
      '66!!2222222222!!!666O.',
      '!!!222MMMMMM222!!!66O.',
      '!!22MMMMMMMMM222!!66O.',
      '222MMMOOOOMMMM222!!66O',
      '22MMMO....OMMMM22!!66O',
      '2MMOO......OMMM22!!66O',
      '..O........OMM222!!66O',
      '..........OMMM22!!66OO',
      '..........OMM22!!!6662',
      '..........OMM22!6666!M',
      '..........OMM22!!!!!2M',
      '...........OMM222222MO',
      '............OMMMMMMMMO',
      '.............OMMMMOOO.'
    ],
    g: [
      '....OO66666666OO.........',
      '...O666666666666OO.......',
      '..O666666666666666O......',
      '.O6666!!!!!!!666666O.....',
      'O666!!!!!!!!!!!66666O....',
      '666!!!222222!!!!!666O....',
      '66!!2222222222!!!!666O...',
      '6!!222MMMMM2222!!!6666O..',
      '!!222MMMMMMMM222!!!666O..',
      '!222MMOOOOMMMM222!!!66O..',
      '222MMO....OMMMM222!!666O.',
      '22MMO......OMMM222!!666O.',
      'MMMO........OMMM22!!!66O.',
      'OOO.........OMMM22!!!66O.',
      '............OMMM22!!!66O.',
      '...........OMMMM22!!666O.',
      '...........OMMM222!!66O..',
      '...........OMMM22!!!66O..',
      '..........OMMMM22!!666O..',
      '..........OMMM222!!66O...',
      '..........OMMM22!!!66O...',
      '..........OMMM22!!66O....',
      '.........OMMMM22!!66O....',
      '.........OMMM22!!!66O....',
      '.........OMMM22!!66O...O.',
      '.........OMMM22!!66O..O6O',
      '.........OMM222!!66OOO6!M',
      '.........OMM22!!66OO66!2O',
      '.........OMM222!!6666!!MO',
      '.........OMMM22!!!66!!2MO',
      '..........OMMM22!!!!22MO.',
      '..........OMMMM222222MO..',
      '...........OMMMMM22MMO...',
      '............OOMMMMMMO....'
    ]
  };

  // Princess Cadance: Long sleek tricolor S-curve princess tail kissing ground line + tight spiral scroll tip!
  TAILS.royal_cadance = {
    dx: 14, dy: -3,
    useSitInMid: true,
    sitMidDx: 17, sitMidDy: 1,
    sitDx: 17, sitDy: 2,
    lieMidDx: 21, lieMidDy: -1,
    lieDx: 23, lieDy: -3,
    sit: [
      '...OO6666666OO.......',
      '..O66666666666O......',
      '.O6666666666666O.....',
      'O666622222226666O....',
      '66662222222226666O...',
      '6662222MMM22226666O..',
      '66222MMMMMMM222666O..',
      '6222MMMMMMMM222666O..',
      '222MMMMOOOMMM222666O.',
      '2MMMMOO..OMMM222666O.',
      'MMMMO.....OMMM22666O.',
      '..OO......OMMM2264SSO',
      '.........OMMM2226744S',
      '.........OMMM226OO74S',
      '.........OMM22266644S',
      '.........OMM2222622SS',
      '.........OMMM22222SSS',
      '..........OMMMMMMMSSO',
      '...........OMMMMMMMO.'
    ],
    g: [
      '...OO6666666OO.........',
      '..O66666666666OO.......',
      '.O66666666666666O......',
      'O6666222222266666O.....',
      '66622222222226666O.....',
      '66222MMMMM22226666O....',
      '6222MMMMMMMM222666O....',
      '222MMMMMMMMMM222666O...',
      '22MMMOOOOOMMM222666O...',
      '2MMMO....OMMMM22666O...',
      '.MOO......OMMM222666O..',
      '.O........OMMM222666O..',
      '..........OMMM222666O..',
      '..........OMMM222666O..',
      '..........OMMM22666O...',
      '..........OMM222666O...',
      '.........OMMM222666O...',
      '.........OMMM22666O....',
      '.........OMMM22666OOO..',
      '.........OMM222666SSSO.',
      '........OMMM22266S4SSSO',
      '........OMMM222664444SS',
      '........OMMM2266S47744S',
      '........OMMM2266SOO622S',
      '........OMMM226667O622S',
      '........OMMM226666662SS',
      '.........OMM222666622MM',
      '.........OMMM2222222MMO',
      '..........OMMMM222MMMO.',
      '...........OMMMMMMMMO..',
      '............OOMMMMMO...'
    ]
  };

  // Maud Pie: Full blunt-cut straight vertical tail to hock height + resting sit tail!
  TAILS.straight = {
    dx: 15, dy: -1,
    sitDx: 18, sitDy: 5,
    lieMidDx: 22, lieMidDy: 2,
    lieDx: 24, lieDy: 0,
    sit: [
      '...OOOOOOO......',
      '..OMMMMMMMOO....',
      '.OMMMMMMMMMMO...',
      'OMMMMMMMMMMMMO..',
      'MMMMMMMMMMMMMMO.',
      'MMMMMSSSMMMMMMO.',
      'MMMSSSSSSMMMMMO.',
      'MMSSSSOSSSMMMMMO',
      'MSSSOO.OSSMMMMMO',
      '.SOO...OSSMMMMMO',
      '.......OSSSMMMSO',
      '.......OSSSSSSSO',
      '........OSSSSSSO',
      '........OSSSSSSO',
      '........OSSSSSSO'
    ],
    g: [
      '..OOMMMOO.....',
      '.OMMMMMMMOO...',
      'OMMMMMMMMMMO..',
      'MMMMMMMMMMMO..',
      'MMMMMMMMMMMMO.',
      'MMMSSSSMMMMMO.',
      'SSSSSSSSMMMMO.',
      'OSOOOOSSMMMMMO',
      '.O...OSSMMMMMO',
      '.....OSSMMMMMO',
      '.....OSSMMMMMO',
      '.....OSSMMMMMO',
      '.....OSSMMMMMO',
      '.....OSSMMMMMO',
      '.....OSSMMMMMO',
      '.....OSSMMMMMO',
      '.....OSSMMMMMO',
      '.....OSSMMMMMO',
      '.....OSSSSSSSO',
      '.....OSSSSSSSO',
      '.....OSSSSSSSO',
      '.....OSSSSSSSO',
      '.....OOOOOOOOO'
    ]
  };

  // Marble Pie: Extra-long soft two-tone straight tail sweeping past hock toward fetlock!
  TAILS.marble_long = {
    dx: 15, dy: -2,
    sitDx: 18, sitDy: 5,
    lieMidDx: 22, lieMidDy: 2,
    lieDx: 24, lieDy: 0,
    sit: [
      '...OOMMMMOOO.....',
      '..OMMMMMMMMMO....',
      '.OMMMMMMMMMMMO...',
      'OMMMM2222MMMMMO..',
      'MMM22222222MMMMO.',
      'MM222SSSS222MMMO.',
      'M22SSSSSSS22MMMO.',
      '22SSSSSSSSS22MMMO',
      'MSSSSOOOSSS22MMMO',
      'SSSOO..OSSSM2MMMO',
      '..O.....OSSS22SSO',
      '........OSSS24SSO',
      '........OSSS44SSO',
      '.........OSSS4SSO',
      '.........OSSS4SSO',
      '..........OSS4SSO'
    ],
    g: [
      '..OOMMMMMOO.....',
      '.OMMMMMMMMMO....',
      'OMMMMMMMMMMMO...',
      'MMMM22222MMMMO..',
      'MM222M2222MMMMO.',
      'M22MSSSSM22MMMO.',
      '22SSSSSSS22MMMO.',
      'SSSSSOSSSS22MMMO',
      'SSSOO.OSSS22MMMO',
      'OOO...OSSS22MMMO',
      '......OSSS22MMMO',
      '......OSSS22MMMO',
      '......OSSS22MMMO',
      '......OSSS22MMMO',
      '......OSSS22MMMO',
      '......OSSS22MMMO',
      '......OSSS22MMMO',
      '......OSSS22SSSO',
      '......OSSS22SSSO',
      '......OSSS44SSSO',
      '.......OSS44SSSO',
      '.......OSSS4SSSO',
      '.......OSSS4SSO.',
      '........OSS4SSO.',
      '........OSS44SO.',
      '.........OSS4SO.'
    ]
  };

  // Limestone Pie: Wild hock-length jagged spiky tail + resting sit tail!
  TAILS.jagged = {
    dx: 15, dy: -2,
    sitDx: 18, sitDy: 5,
    lieMidDx: 22, lieMidDy: 2,
    lieDx: 24, lieDy: 0,
    sit: [
      '...OOMMMMMOO......',
      '..OMMMMMMMMMOO....',
      '.OMMMMMMMMMMMMO...',
      'OMMMMMMMMMMMMMMO..',
      'MMMMMMMMMMMMMMMO..',
      'MMMMMMSSMMMMMMMMO.',
      'MMMMSSSSSSMMMMMMMO',
      'MMMSSSSSSSSMMMMMSO',
      'MSSSSOOOSSSSMMMMSO',
      'SSSOO...OSSSMMMMMO',
      '..O......OSSMMMMMO',
      '.........OSSMMMMMO',
      '.........OSSMMMMMO',
      '.........OSSMMSSSO',
      '.........OSSSSSSSO',
      '..........OSSSSOO.'
    ],
    g: [
      '..OOMMMMMMOO......',
      '.OMMMMMMMMMMOO....',
      'OMMMMMMMMMMMMMO...',
      'MMMMMMMMMMMMMMMO..',
      'MMMMMMMMMMMMMMMO..',
      'MMMMMSSSMMMMMMMMO.',
      'MMMSSSSSSSMMMMMMO.',
      'MMSSSSSSSSSMMMMMO.',
      'SSSSOOOOSSMMMMMSSO',
      'OOOO....OSSMMMMSSO',
      '........OSSMMMMMMO',
      '........OSSMMMMMMO',
      '........OSSMMMMMO.',
      '........OSSMMMMMO.',
      '........OSSMMMMSSO',
      '.......OSSMMMMSSSO',
      '.......OSSSMMMMOO.',
      '........OSSSSSO...',
      '........OSSSSSO...',
      '.........OSSSSO...',
      '..........OSSSO...'
    ]
  };

  // Aloe & Lotus Blossom: Graceful hock-length rolled spa S-tail + resting sit tail!
  TAILS.spa_roll = {
    dx: 15, dy: -2,
    sitDx: 18, sitDy: 5,
    lieMidDx: 22, lieMidDy: 2,
    lieDx: 24, lieDy: 0,
    sit: [
      '...OOMMMMOOO.....',
      '..OMMMMMMMMMO....',
      'OOMMMMMMMMMMMO...',
      'MMMMM2222MMMMMO..',
      'MMM22222222MMMMO.',
      'MM22MSSSM222MMMO.',
      'M22MSSSSSS22MMMMO',
      '2MSSSSSSSSS22MMMO',
      'MSSSSOOOSSS22MMMO',
      'SSSOO...OSSM2MMMO',
      '..O.....OSSM2MMSO',
      '........OSSM2MSSS',
      '........OSS2MSSSS',
      '........OSS222SSS',
      '........OSSSSSSSO',
      '.........OSSSSSO.'
    ],
    g: [
      '..OOMMMMMMOO.....',
      '.OMMMMMMMMMMO....',
      'OMMMMMMMMMMMMO...',
      'MMMM22222MMMMMO..',
      'MMM22222222MMMMO.',
      'MM22MSSSM22MMMMO.',
      '22MSSSSSSS22MMMO.',
      '2MSSSSSSSSM2MMMMO',
      'SSSSOOOOSSM22MMMO',
      'OOOO...OSSS22MMMO',
      '.......OSSS22MMMO',
      '.......OSSS22MMMO',
      '.......OSSM22MMMO',
      '.......OSSM2MMMO.',
      '......OSSS22MMMO.',
      '......OSSS22MSSSO',
      '......OSSM2MOSSSS',
      '......OSSS22MSSSS',
      '.......OSSS2222SO',
      '........OSSSSMSSO',
      '.........OSSSSSO.'
    ]
  };

  // Zecora: Thin zebra tail ending in black-white striped tuft!
  TAILS.zebra_tuft = {
    dx: 15, dy: 2,
    sitMidDx: 18,
    sitDx: 19, sitDy: 7,
    lieMidDx: 22, lieMidDy: 4,
    lieDx: 25, lieDy: 2,
    g: [
      '...ooo.......',
      '..occco......',
      '.occsso......',
      '..ooccso.....',
      '.....ocso....',
      '.....ocso....',
      '.....ocso....',
      '.....ocso....',
      '....OOM2O....',
      '...OMM22MO...',
      '...OMM22MO...',
      '...OSS44SO...',
      '....OSSSSO...',
      '.....OOOO....'
    ]
  };

  // Silver Spoon: Long tidy braided ponytail with magenta ribbon tie ('J')!
  TAILS.braided = {
    dx: 15, dy: -1,
    sitDx: 17, sitDy: 5,
    lieMidDx: 20, lieMidDy: 3,
    lieDx: 23, lieDy: 2,
    g: [
      '....OOOOO....',
      '...OMMMMMO...',
      '..OMM22MMMO..',
      'OOMM22MMMMO..',
      '.OOMMMMMSSO..',
      '..OOMMMMSSO..',
      '.....O2MSSO..',
      '.....OM2SSO..',
      '.....O2MSSO..',
      '.....OM2SSO..',
      '....OJJJJJO..',
      '.....OMMSSO..',
      '.....OMMSSO..',
      '......OSSO...',
      '.......OO....'
    ]
  };

  // Big McIntosh & Rugged Stallions: Hock-length rugged jagged stallion tail + resting sit tail!
  TAILS.stallion_shaggy = {
    dx: 15, dy: -2,
    sitDx: 18, sitDy: 5,
    lieMidDx: 22, lieMidDy: 2,
    lieDx: 24, lieDy: 0,
    sit: [
      '...OMMMMMMOO.....',
      '.OOMMMMMMMMMOO...',
      'OMMMMMMMMMMMMMO..',
      'MMMMMMMMMMMMMMO..',
      'MMMMMMMMMMMMMMMO.',
      'MMMMMSSSMMMMMMMMO',
      'MMMMSSSSSSMMMMMMO',
      'MMSSSSSSSSSMMMMMM',
      'MSSSOOOOSSSMMMMMM',
      'SSSO....OSSSMMMMM',
      '..O......OSSMMMMM',
      '.........OSSMMMMM',
      '........OSSMMMSSO',
      '........OSSSSSSSO',
      '.........OSSSSSO.'
    ],
    g: [
      '..OMMMMMMMMO.....',
      '.OMMMMMMMMMMOO...',
      'OMMMMMMMMMMMMMO..',
      'MMMMMMMMMMMMMMO..',
      'MMMMMMMMMMMMMMMO.',
      'MMMMSSSSSMMMMMMO.',
      'MMMSSSSSSSMMMMMMO',
      'MSSSSOOSSSMMMMMMO',
      'SSSOO..OSSSMMMMMO',
      'OOO....OSMMMMMMMO',
      '.......OSSSMMMSSO',
      '........OSSMMMSSO',
      '.......OSSSMMMMMO',
      '.......OSMSMMMMMO',
      '.......OMMMMMMSO.',
      '.......OSSMMMMSSO',
      '.......OSSSSSMSO.',
      '.......OSSSSSSO..',
      '........OSSSSSO..',
      '.........OSSSO...'
    ]
  };

  // Scootaloo / Babs Seed: Punchy spiky energetic short tail + sit!
  TAILS.stubby = {
    dx: 15, dy: -1,
    sitDx: 18, sitDy: 6,
    lieMidDx: 21, lieMidDy: 4,
    lieDx: 24, lieDy: 2,
    sit: [
      '...OOOOOO.....',
      '.OOMMMMMMOO...',
      'OMMMMMMMMMMO..',
      'MMMMMMMMMMMMO.',
      'MMMMMMMMMMMMMO',
      'MMMSSSSSSMMSSO',
      'SSSSSOSSSSSSSS',
      '..OOO.OOOSSSSO',
      '.........OOOO.',
      '..............'
    ],
    g: [
      '..OMMMMMOO....',
      'OOMMMMMMMMO...',
      'MMMMMMMMMMMO..',
      'MMMMMMMMMMMMO.',
      'MMMMSSSMMMMMMO',
      'MMSSSSSMSMMSSO',
      'SSSSOOSMMSSSSS',
      'OOOO.OSSMMSSSO',
      '......OSSMSOO.',
      '.......OSSSO..',
      '........OOO...'
    ]
  };

  // Apple Bloom: Soft bouncy curled filly tail + sit!
  TAILS.filly_wave = {
    dx: 15, dy: -2,
    sitDx: 18, sitDy: 5,
    lieMidDx: 21, lieMidDy: 3,
    lieDx: 24, lieDy: 1,
    sit: [
      '..OOMMMMOO....',
      '.OMMMMMMMMO...',
      'OMMMMMMMMMMO..',
      'MMMMMMMMMMMMO.',
      'MMMMMSMMMMMMMO',
      'MMMSSSSSSMMMMO',
      'MSSSSOSSSMMMMO',
      'SSSOO.OSSMMMSO',
      '..O....OSSMSSO',
      '.......OSSSSSO',
      '........OSSSO.'
    ],
    g: [
      '..OMMMMMMOO...',
      '.OMMMMMMMMMO..',
      'OMMMMMMMMMMMO.',
      'MMMMMMMMMMMMO.',
      'MMMMSSSMMMMMMO',
      'MMSSSSSSMMMMMO',
      'MSSSOOSSSMMMMO',
      'OSOO..OSSMMMMO',
      '.O....OSSMMMMO',
      '......OSSMMMMO',
      '......OSMMMSSO',
      '......OSMMSSSS',
      '......OSSSSSSO',
      '.......OSSSOO.'
    ]
  };

  // Filly curled striped tail (Sweetie Belle & Diamond Tiara!) + sit!
  TAILS.filly_curl = {
    dx: 15, dy: -2,
    sitDx: 18, sitDy: 5,
    lieMidDx: 21, lieMidDy: 3,
    lieDx: 24, lieDy: 1,
    sit: [
      '..OOMMMMOO....',
      '.OMMMMMMMMO...',
      'OMMMMMMMMMMO..',
      'MMM222222MMMO.',
      'MM22MSMM22MMMO',
      '22MSSSSSS22MMO',
      'MSSSSOSSSM2MMO',
      'SSSOO.OSSM2MMO',
      '..O....OSS24SO',
      '.......OSSSSSO',
      '........OSSSO.'
    ],
    g: [
      '..OMMMMMOO....',
      '.OMMMMMMMMO...',
      'OMMMM2MMMMMO..',
      'MMM222222MMMO.',
      'M22MSSSM22MMO.',
      '22SSSSSSM2MMMO',
      'MSSSOOSSM2MMMO',
      'OSOO..OSS2MMMO',
      '.O....OSS2MMMO',
      '......OSS2MSSO',
      '......OSM2MSSO',
      '......OS2224SO',
      '......OSSSSSSO',
      '.......OSSSSO.'
    ]
  };

  // =========================================================================
  // 5. ANIMATED ETHEREAL MANE & TAIL SPARKLES (Luna Stars + Celestia Aurora!)
  // =========================================================================
  function paintSparklesOnGrid(ctx, ox, oy, grid, clampY, points, f, mode, stride) {
    if (!grid || !grid.length) return;
    const outline = { '.': 1, ' ': 1, 'O': 1, '9': 1, '8': 1, '~': 1, '_': 1, '&': 1 };
    const isHit = (px, py) => {
      if (clampY !== undefined && clampY !== null && oy + py >= clampY) return false;
      const r = grid[py];
      if (!r || px < 0 || px >= r.length) return false;
      return !outline[r[px]];
    };
    if (mode === 'luna') {
      for (let i = 0; i < points.length; i++) {
        const [px, py] = points[i];
        if (!isHit(px, py)) continue;
        const phase = (f + i * stride) % 8;
        if (phase === 0 || phase === 1) {
          ctx.fillStyle = phase === 0 ? '#ffffff' : '#6ce4ff';
          ctx.fillRect(ox + px, oy + py, 1, 1);
        }
      }
    } else if (mode === 'celestia') {
      for (let i = 0; i < points.length; i++) {
        const [px, py] = points[i];
        if (!isHit(px, py)) continue;
        if ((f + i * stride) % 4 === 0) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(ox + px, oy + py, 1, 1);
        }
      }
    }
  }

  HOOKS.afterMane = function (ctx, pal, cfg, ox, oy, magicFrame, grid, clampY) {
    const f = ((magicFrame || 0) % 8 + 8) % 8;
    if (cfg.etherealMane === 'luna') {
      const stars = [
        [10, 3], [16, 2], [12, 6], [7, 8], [26, 11], [28, 17], [25, 22], [29, 25]
      ];
      paintSparklesOnGrid(ctx, ox, oy, grid, clampY, stars, f, 'luna', 2);
    } else if (cfg.etherealMane === 'celestia') {
      const glints = [[10, 3], [16, 4], [7, 8], [27, 13], [26, 19], [28, 25]];
      paintSparklesOnGrid(ctx, ox, oy, grid, clampY, glints, f, 'celestia', 2);
    }
  };
  HOOKS.afterUnderMane = function (ctx, pal, cfg, ox, oy, magicFrame, grid, clampY) {
    const f = ((magicFrame || 0) % 8 + 8) % 8;
    if (cfg.etherealMane === 'luna') {
      const stars = [
        [6, 10], [11, 14], [7, 19], [14, 21], [9, 26], [16, 28], [12, 32], [22, 16], [26, 23]
      ];
      paintSparklesOnGrid(ctx, ox, oy, grid, clampY, stars, f, 'luna', 3);
    } else if (cfg.etherealMane === 'celestia') {
      const glints = [
        [7, 11], [13, 16], [8, 22], [15, 26], [10, 31], [17, 35], [24, 18], [27, 25]
      ];
      paintSparklesOnGrid(ctx, ox, oy, grid, clampY, glints, f, 'celestia', 3);
    }
  };
  HOOKS.afterTail = function (ctx, pal, cfg, ox, oy, magicFrame, grid, clampY) {
    const f = ((magicFrame || 0) % 8 + 8) % 8;
    if (cfg.etherealMane === 'luna') {
      const stars = [
        [8, 4], [14, 6], [11, 10], [16, 13], [12, 17], [17, 20], [13, 24], [10, 12], [14, 9]
      ];
      paintSparklesOnGrid(ctx, ox, oy, grid, clampY, stars, f, 'luna', 3);
    } else if (cfg.etherealMane === 'celestia') {
      const glints = [
        [9, 4], [15, 7], [12, 12], [17, 17], [13, 22], [18, 27], [15, 30], [11, 10]
      ];
      paintSparklesOnGrid(ctx, ox, oy, grid, clampY, glints, f, 'celestia', 2);
    }
  };

  // =========================================================================
  // 6. HATS, GLASSES, NECK ACCESSORIES & OUTFITS
  // =========================================================================

  // Applejack Iconic Tilted Cowboy Stetson Hat (full solid brim & double-creased crown — fits ALL manes & bare heads!)
  HATS.stetson = {
    dx: -3, dy: -8, g: [
      '......DDDD...DDDD........',
      '.....DHHHHDDDHHHHD.......',
      '....DHHHHHHHHHHHHHD......',
      '....DHHHHHHhHHHHHHHD.....',
      '....DHHHHHhHHHHHHHhD.....',
      '...DDhhhhhDhhhhhhhhDD....',
      '.DDHHHHHHHHHHHHHHHHHHDD..',
      'DHHhHHHHHHHHHHHHHHHHHhHD.',
      '.DDDhhhhHHHHHHHHHHhhhhDD.',
      '....DDDDDDDDDDDDDDDDDD...'
    ]
  };

  // Trixie Dramatic Sweeping Starry Wizard Hat (solid closed brim seated snugly on ALL manes & bare heads!)
  HATS.wizard_hat = {
    dx: -3, dy: -9, g: [
      '.....DDDDDD.............DDD......',
      '....DHHHHHHDD........DDHLHDD.....',
      '...DHHHHHHHHHDDW...DHHLLHLHHD....',
      '...DHHHHHHHHHHHDDD.DHHHHHHHHHDW..',
      '..DHHHHJHHHHHHHHHHDhHHHHHHHLHHD..',
      '.DHHHHHHHHHHLHHHHHHhhHHHLHHHHHHD.',
      'DHHhHHHHHHHHHHHHHHHHHLLHHHHHHHHh.',
      'DhhhhhHHHHHhhhHHHHHLLLHWHHHWHhD..',
      '.DDDDDhhhhhDDDhhhhhHHHLHHHJHHh...',
      '......DDDDD...DDDDDHHhHHHJJJHh...',
      '...................HHhHhhJJJHh...',
      '....................HHhhhhhJHHh..',
      '.....................HHhhhDhhHhh.',
      '......................HHDD.DhhDh.',
      '.......................HDh.hDhDh.',
      '.......................hDhhhDD.Dh',
      '.......................HHDhDW...D',
      '.......................HHDhD.....',
      '.......................HHDD......',
      '......................hhHHD......',
      '......................hhHD.......',
      '.......................hhD.......',
      '......................hhD........',
      '.....................hhhD........'
    ]
  };

  // Apple Bloom ICONIC Oversized Bright Pink Ribbon Bow! (seated snugly on crown hy=-5..+2!)
  HATS.big_bow = {
    dx: 1, dy: -5, g: [
      '..DDD.....DDD....',
      '.DHHHD...DHHHD...',
      'DHHhHHD.DHHhHHD..',
      'DHHHHhDDDhHHHHD..',
      'DHHhHHhHhHHhHHD..',
      '.DHHHHhHhHHHHD...',
      '..DDDHDhDHDDD....',
      '.....DDDDD.......'
    ]
  };

  // Royal Crown / Tiara (seated snugly behind royal horn at hx=6..14, hy=-4..+2!)
  HATS.royal_crown = {
    dx: 3, dy: -4, g: [
      '......D..........',
      '.....DHD.........',
      '...DDHHHDD.......',
      '..DHHHJHHHD......',
      '..DHHhJhHHD......',
      '...DHHHHHD.......',
      '....DDDDD........'
    ]
  };

  // Diamond Tiara Silver-Blue Diamond Tiara! (seated snugly on top of bangs at hy=-2..+2!)
  HATS.tiara = {
    dx: 2, dy: -2, g: [
      '.....D.D.D.......',
      '....DHDLDHD......',
      '...DHHhLhHHD.....',
      '...DHHHHHHHD.....',
      '....DDDDDDD......'
    ]
  };

  // Aloe & Lotus Blossom WHITE Spa Headband! (hugs hairline cleanly between bangs & bun!)
  HATS.spa_headband = {
    dx: 0, dy: -1, g: [
      '....DDDDDDD......',
      '...DHHHHHHHD.....',
      '..DHHhHHHhHHD....',
      '..DDDDDDDDDDD....'
    ]
  };

  // Silver Spoon Bright Cyan-Blue Round Glasses! (frames BOTH eyes cleanly hy=5..11!)
  GLASSES.round_cyan = {
    dx: 0, dy: 5, g: [
      '.TTTT...TTTTT...',
      'T....T.T.....T..',
      'T....TTT.....TTT',
      'T....T.T.....T..',
      'T....T.T.....T..',
      'T....T.T.....T..',
      '.TTTT...TTTTT...'
    ]
  };

  // Neck Accessories
  NECK_ACCS.spa_collar = {
    dx: 1, dy: 0, g: [
      '.DDDDDD...',
      'DHHJJHHD..',
      '.DDDDDD...'
    ]
  };
  NECK_ACCS.pearl_necklace = {
    dx: 1, dy: 1, g: [
      '.DLDLD....',
      'DLhLhLD...',
      '.DDDDD....'
    ]
  };
  NECK_ACCS.gold_rings = {
    dx: 1, dy: 0, g: [
      '.ZZZZZZ...',
      'ZFLFFLFZ..',
      'ZFFFFFFZ..',
      'ZFLFFLFZ..',
      '.ZZZZZZ...'
    ]
  };
  NECK_ACCS.yoke = {
    dx: 0, dy: 0, g: [
      '...L...L....',
      '..ZFLZLFZ...',
      '.ZFFfFfFFZ..',
      '.ZFFfFfFFZ..',
      '..ZFFfFFZ...',
      '...ZZZZZ....'
    ]
  };
  NECK_ACCS.royal_peytral = {
    dx: 0, dy: 1, g: [
      '..ZZZZZZ....',
      '.ZFFJJFFZ...',
      '.ZFfJJfFZ...',
      '..ZFFFFZ....',
      '...ZZZZ.....'
    ]
  };

  // Body Outfits (Maud Tunic Dress & Trixie Starry Cloak — tailored for stand, move, sit, lie, boop!)
  OUTFITS.maud_dress = {
    dx: 0, dy: 1,
    g: [
      '..ZZZZZZZ...............',
      '..ZFFFFFZ...ZZZZZ.......',
      '.ZFFFFFFFZZZZFFFFZ......',
      '.ZFFFFFFFFXXFFFFFFZ.....',
      '.ZFFFFFFFFXXFFFFFFFZ....',
      'ZFFFFFFFFFXXFFFFFFFZ....',
      'ZFFFFFFFFFXXFFFFFFfZ....',
      'ZFFFFFFFFFXXFFFFFFfZ....',
      '.ZFFFFFFFFXXFFFFFFfZ....',
      '.ZffffffffXXffffffZ.....',
      '..ZZZZZZZZZZZZZZZZ......'
    ],
    sit_midDx: 0, sit_midDy: 1,
    sit_mid: [
      '.....ZZZZZZZ............', // y=36
      '.....ZFFFFFZ............', // y=37
      '....ZFFFFFFZ...ZZZZ.....', // y=38
      '....ZFFFFFFFZZZFFFFZ....', // y=39
      '....ZFFFFFFFFXXFFFFFZ...', // y=40
      '...ZFFFFFFFFFXXFFFFFFZ..', // y=41
      '...ZFFFFFFFFFXXFFFFFFfZ.', // y=42
      '...ZFFFFFFFFFXXFFFFFFfZ.', // y=43
      '....ZFFFFFFFFXXFFFFFFfZ.', // y=44
      '....ZffffffffXXfffffffZ.', // y=45
      '.....ZZZZZZZZZZZZZZZZZ..'  // y=46
    ],
    sitDx: 0, sitDy: 1,
    sit: [
      '.....ZZZZZZZ...........', // y=39
      '.....ZFFFFFZ...........', // y=40
      '....ZFFFFFFZ...........', // y=41
      '....ZFFFFFFFZ..........', // y=42
      '....ZFFFFFFFFZ.........', // y=43
      '...ZFFFFFFFFFFZZ.......', // y=44
      '...ZFFFFFFFFFFFfZZZ....', // y=45
      '...ZXXXXXXXXXXXXXXXZ...', // y=46
      '....ZFFFFFFFFFFFFFFfZ..', // y=47
      '....ZFFFFFFFFFFFFFFFfZ.', // y=48
      '.....ZFFFFFFFFFFFFFFfZ.', // y=49
      '......ZFFFFFFFFFFFFFFfZ', // y=50
      '.......ZFFFFFFFFFFFFFfZ', // y=51
      '........ZFFFFFFFFFFFFfZ', // y=52
      '.........ZFFFFFFFFFFFfZ', // y=53
      '..........ZFFFFFFFFFFfZ', // y=54
      '..........ZFFFFFFFFFFfZ', // y=55
      '..........ZffffffffffZZ', // y=56
      '...........ZfffffffffZ.', // y=57
      '............ZZZZZZZZZ..'  // y=58 (drapes cleanly onto ground over sitting rump!)
    ],
    lie_midDx: 0, lie_midDy: 1,
    lie_mid: [
      '........ZZZZZZZ...........', // y=42
      '.......ZFFFFFFZ....ZZZZ...', // y=43
      '.......ZFFFFFFZZZZFFFFFZ..', // y=44
      '.......ZFFFFFFFFXXFFFFFFZ.', // y=45
      '......ZFFFFFFFFFXXFFFFFFfZ', // y=46
      '......ZFFFFFFFFFXXFFFFFFfZ', // y=47
      '.......ZFFFFFFFFXXFFFFFFfZ', // y=48
      '........ZFFFFFFFXXFFFFFFfZ', // y=49
      '.........ZFFFFFFXXFFFFFFfZ', // y=50
      '..........ZfffffXXffffffZ.', // y=51
      '...........ZZZZZZZZZZZZZ..'  // y=52
    ],
    lieDx: 0, lieDy: 1,
    lie: [
      '..........ZZZZZZZ............', // y=44
      '.........ZFFFFFFZ....ZZZZZ...', // y=45
      '.........ZFFFFFFZZZZZFFFFFZ..', // y=46
      '.........ZFFFFFFFFXXFFFFFFFZ.', // y=47
      '........ZFFFFFFFFFXXFFFFFFFfZ', // y=48
      '........ZFFFFFFFFFXXFFFFFFFfZ', // y=49
      '.........ZFFFFFFFFXXFFFFFFFfZ', // y=50
      '..........ZFFFFFFFXXFFFFFFFfZ', // y=51
      '...........ZFFFFFFXXFFFFFFFfZ', // y=52
      '............ZFFFFFXXFFFFFFFfZ', // y=53
      '.............ZFFFFXXFFFFFFFfZ', // y=54
      '..............ZFFFXXFFFFFFFfZ', // y=55
      '..............ZfffXXfffffffZZ', // y=56
      '...............ZfffffffffffZ.', // y=57
      '................ZZZZZZZZZZZ..'  // y=58 (drapes naturally to ground covering rump!)
    ],
    boop_midDx: 0, boop_midDy: 1,
    boop_mid: [
      '..ZZZZZZZ.................', // y=33
      '..ZFFFFFZ...ZZZZZ.........', // y=34
      '.ZFFFFFFFZZZFFFFFZ........', // y=35
      '.ZFFFFFFFFXXFFFFFFZ.......', // y=36
      '.ZFFFFFFFFXXFFFFFFFZ......', // y=37
      '.ZFFFFFFFFXXFFFFFFfZ......', // y=38
      '.ZFFFFFFFFXXFFFFFFfZ......', // y=39
      '..ZfffffffXXffffffZ.......', // y=40
      '...ZZZZZZZZZZZZZZZ........'  // y=41
    ],
    boopDx: 0, boopDy: 1,
    boop: [
      '...ZZZZZZZZ..................', // y=33
      '...ZFFFFFFZ...ZZZZZ..........', // y=34
      '..ZFFFFFFFFZZZFFFFFZ.........', // y=35
      '..ZFFFFFFFFFXXFFFFFFZ........', // y=36
      '..ZFFFFFFFFFXXFFFFFFFZ.......', // y=37
      '..ZFFFFFFFFFXXFFFFFFfZ.......', // y=38
      '..ZFFFFFFFFFXXFFFFFFfZ.......', // y=39
      '...ZffffffffXXffffffZ........', // y=40
      '....ZZZZZZZZZZZZZZZZ.........'  // y=41
    ]
  };

  // Trixie Floor-Length Starry Purple Wizard Cloak with Turquoise Diamond Clasp!
  // Solid continuous collar (works on ALL manes & bare heads!) + full ground-draping sit & lie coverage!
  OUTFITS.wizard_cloak = {
    dx: -2, dy: 1,
    g: [
      '..ZZZZZZ.......................', // y=33
      '.ZFFFFFFZZ.......ZZ............', // y=34
      '.ZFFFFFFFFZZZ...FJJZZ..........', // y=35
      'ZFFfFFFFFFFFFZZZZFJFFZ.........', // y=36
      'ZZFZ.X.ZFFFFFFFFFLFFWJZ........', // y=37
      'Z.ZZXTXZZffFFFFFFLLFFfJZ.......', // y=38
      '..ZZXTXZZFFFFFFFLFFFFFFZ.......', // y=39
      '....ZXZ.ZZFFFFFFLFFfJZ.........', // y=40
      '...........ZfFLLLLFFJJJJZ......', // y=41
      '.............fFLLLLLFJJJZ......', // y=42
      '..............FLLFFfFfJZ.......', // y=43
      '..............FFFLFFLLFFZ......', // y=44
      '..............ZFFLLLFFLFZ......', // y=45
      '...........ZffZFLLLFLLLFZ......', // y=46
      '...........ZffZFFFFLLLLLZ......', // y=47
      '.............ZZFFJFFFLLLFZ.....', // y=48
      '.............ZffJJJWFLLLFZ.....', // y=49
      '.............ZfZfJFFLLFLLZ.....', // y=50
      '.............ZfZFFFFFFWFFZ.....', // y=51
      '.............ZfZFFFFFFFWFZ.....', // y=52
      '..............fZffFFFFFFWZ.....', // y=53
      '..............fZZfFFFFFFFZ.....', // y=54
      '..............Z.ZfFFFFFFFFZ....', // y=55
      '.................fFFFFFFFFfZ...', // y=56
      '.................fFFFFFFFFFFZ..', // y=57
      '.................fFFFFFFFFFFFZ.', // y=58
      '.................ZZZZZZZZZZZZZ.'  // y=59
    ],
    sit_midDx: 0, sit_midDy: 1,
    sit_mid: [
      '.....ZZZZZZ.............', // y=36
      '....ZFFFFFFZZ...........', // y=37
      '....ZZXTXZZZZZZZZ.......', // y=38
      '....ZZXTXZFFFFJFFZZ.....', // y=39
      '......X.ZZFFLLFFJJFZ....', // y=40
      '.........ZFFLFFFJJfZ....', // y=41
      '..........ZFFLLFFfFFZ...', // y=42
      '..........ZfFLLWFFFFfZ..', // y=43
      '...........ZfFFJFFFFFfZ.', // y=44
      '............ZFFFLFFFFfZ.', // y=45
      '.............ZFFLLFFFfZ.', // y=46
      '..............ZFFFFFFfZ.', // y=47
      '..............ZfffffffZZ', // y=48
      '...............ZZZZZZZZ.'  // y=49
    ],
    sitDx: 0, sitDy: 1,
    sit: [
      '.....ZZZZZZ...............', // y=39
      '....ZFFFFFFZ..............', // y=40
      '....ZZXTXZZZ..............', // y=41
      '....ZZXTXZFFZZ............', // y=42
      '......X.ZZFFLFZZ..........', // y=43
      '........ZZFFLLJFFZZ.......', // y=44
      '.........ZFFFLJJFFFZ......', // y=45
      '..........ZfFLLWFFFFZ.....', // y=46
      '..........ZfFFFFFFFFfZ....', // y=47
      '...........ZFFJFFFFFFfZ...', // y=48
      '...........ZFFJJJLLFFfZ...', // y=49
      '............ZFFJFFLLFFfZ..', // y=50
      '............ZFFFFFFLLFFfZ.', // y=51
      '.............ZFFWFFFFFFfZ.', // y=52
      '.............ZFFLLFFFFFfZ.', // y=53
      '..............ZFFFFFWFFfZ.', // y=54
      '..............ZFFJFFFFFFfZ', // y=55
      '..............ZffffffffffZ', // y=56
      '...............ZfffffffffZ', // y=57
      '................ZZZZZZZZZZ'  // y=58 (pools naturally onto ground covering entire sitting rump!)
    ],
    lie_midDx: 0, lie_midDy: 1,
    lie_mid: [
      '........ZZZZZZ............', // y=42
      '.......ZFFFFFFZ...ZZZZ....', // y=43
      '.......ZZXTXZZZZZZFJFFZ...', // y=44
      '.......ZZXTXZFFLLFFJJFZ...', // y=45
      '.........X.ZZFFFLFWFFFfZ..', // y=46
      '............ZFFLLFFFFFFfZ.', // y=47
      '.............ZFFJFFFFFFfZ.', // y=48
      '..............ZFFFLLFFFfZ.', // y=49
      '...............ZfffffffZZ.', // y=50
      '................ZZZZZZZZ..'  // y=51
    ],
    lieDx: 0, lieDy: 1,
    lie: [
      '..........ZZZZZZ...............', // y=44
      '.........ZFFFFFFZ....ZZZZ......', // y=45
      '.........ZZXTXZZZZZZZFJFFZ.....', // y=46
      '.........ZZXTXZFFFLLFFJJFZ.....', // y=47
      '...........X.ZZFFFFLFWFFFFZ....', // y=48
      '.............ZZFFLLFFFFFFFfZ...', // y=49
      '..............ZFFJFFFFFFFFfZ...', // y=50
      '...............ZFFJJJLLFFFfZ...', // y=51
      '...............ZFFJFFLLFFFfZ...', // y=52
      '................ZFFFFFLLFFfZ...', // y=53
      '................ZFFWFFFFFFfZ...', // y=54
      '.................ZFFLLFFFFfZZ..', // y=55
      '.................ZfffffffffZZ..', // y=56
      '..................ZfffffffffZ..', // y=57
      '...................ZZZZZZZZZZ..'  // y=58 (covers entire lying rump & pools naturally onto ground!)
    ],
    boop_midDx: -2, boop_midDy: 1,
    boop_mid: [],
    boopDx: -2, boopDy: 1,
    boop: []
  };

  // Dynamic Torso-Locked Outfit Renderer (prevents ANY outfit detachment or belly-clipping during ALL 21 actions, walk, trot, hop, fly!)
  function drawDynamicFittedOutfit(ctx, pal, outfitStyle, pose, actAnchor, bodyOx, bodyOy, neckOx, neckOy, frameIdx) {
    const outObj = OUTFITS[outfitStyle];
    if (!outObj) return;
    // 1. Seated poses -> full ground-draping seated outfit!
    if (pose === 'sit' || actAnchor === 'sit') {
      drawGrid(ctx, outObj.sit || outObj.g, bodyOx + (outObj.sitDx || 0), bodyOy + (outObj.sitDy || 0), pal);
      return;
    }
    if (pose === 'sit_mid') {
      drawGrid(ctx, outObj.sit_mid || outObj.sit || outObj.g, bodyOx + (outObj.sit_midDx || 0), bodyOy + (outObj.sit_midDy || 0), pal);
      return;
    }
    // 2. Lying poses -> full ground-draping lying outfit!
    if (pose === 'lie' || actAnchor === 'lie') {
      drawGrid(ctx, outObj.lie || outObj.g, bodyOx + (outObj.lieDx || 0), bodyOy + (outObj.lieDy || 0), pal);
      return;
    }
    if (pose === 'lie_mid') {
      drawGrid(ctx, outObj.lie_mid || outObj.lie || outObj.g, bodyOx + (outObj.lie_midDx || 0), bodyOy + (outObj.lie_midDy || 0), pal);
      return;
    }
    // 3. Calm standing poses (torso stationary at canonical stand) -> crisp hand-crafted standing outfit!
    const calmStand = (
      pose === 'idle' || pose === 'happy' ||
      pose === 'nod' || pose === 'head_shake' || pose === 'wink' || pose === 'silly_wink' ||
      pose === 'yawn' || pose === 'laugh_anim'
    );
    if (calmStand) {
      drawGrid(ctx, outObj.g, bodyOx + (outObj.dx || 0), bodyOy + (outObj.dy || 0), pal);
      return;
    }

    // 4. Dynamic / Moving / Action poses (boop, kiss, dance, dance_party, applause, sneeze, walk, trot, hop, fly):
    //    Build a crisp pixel-exact 1px-outlined cloth polygon interpolated strictly between LIVE chest & LIVE rump!
    const isAir = (pose === 'fly' || actAnchor === 'fly' || pose === 'hop');
    const flutter = Math.round(Math.sin((frameIdx || 0) * 0.9) * (isAir ? 2 : 1));
    const grid = Array.from({ length: H }, () => new Array(W).fill(null));
    const setP = (x, y, ch) => {
      const ix = Math.round(x), iy = Math.round(y);
      if (ix >= 1 && ix < W - 1 && iy >= 1 && iy < H - 1) grid[iy][ix] = ch;
    };

    const cx = neckOx + 3; // live chest/collar anchor
    const cy = neckOy + 3;
    const rx = bodyOx + 17; // live upper rump anchor
    const ry = bodyOy + 4;

    if (outfitStyle === 'wizard_cloak') {
      // A. Shoulder-to-rump starry cape body (tracks live chest -> live rump continuously!)
      const spanSteps = Math.max(10, Math.abs(rx - cx) + 4);
      for (let i = 0; i <= spanSteps; i++) {
        const t = i / spanSteps;
        const px = Math.round(cx + (rx - cx) * t);
        const topY = Math.round(cy - 1 + (ry - cy) * t);
        // Taper from collar height (4px at chest) to flowing flank coverage (8px at rump)
        const thickness = Math.round(4 + 4.5 * t);
        for (let dy = 0; dy <= thickness; dy++) {
          setP(px, topY + dy, dy >= thickness - 1 ? 'f' : 'F');
        }
      }
      // B. Flowing rear cape tail draping naturally over rump (billows back in flight, drapes cleanly behind leg on ground!)
      const tailLen = isAir ? 9 : 7;
      const tailDrop = isAir ? 3 + flutter : Math.min(13, Math.max(6, 56 - ry));
      for (let i = 0; i <= tailLen; i++) {
        const u = i / tailLen;
        const px = Math.round(rx + i * (isAir ? 1.0 : 0.75));
        const topY = Math.round(ry + u * (isAir ? 2 + flutter * 0.5 : 4));
        const botY = Math.min(57, Math.round(ry + 8 + u * (tailDrop - 6) + (isAir ? flutter * u : 0)));
        for (let py = topY; py <= botY; py++) {
          setP(px, py, (py >= botY - 1 || i === 0 && py > ry + 6) ? 'f' : 'F');
        }
      }
      // C. Auto-outline with dark cloak border 'Z' (4-connected)
      const outGrid = grid.map(r => r.slice());
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          if (grid[y][x]) continue;
          if (grid[y - 1][x] || grid[y + 1][x] || grid[y][x - 1] || grid[y][x + 1]) {
            outGrid[y][x] = 'Z';
          }
        }
      }
      // D. Crisp starry accents (gold 'J', cyan 'L', white 'W') inside the flowing cape!
      const starSeeds = [
        [0.45, 2, 'L'], [0.65, 4, 'J'], [0.70, 5, 'J'], [0.85, 3, 'L'],
        [0.95, 5, 'W'], [1.10, 6, 'L'], [1.18, 8, 'J'], [1.05, 9, 'L']
      ];
      for (const [st, sdy, tok] of starSeeds) {
        const sx = Math.round(cx + (rx - cx) * st);
        const sy = Math.round(cy + (ry - cy) * Math.min(1, st) + sdy);
        if (sx >= 1 && sx < W - 1 && sy >= 1 && sy < H - 1 && grid[sy][sx] === 'F') {
          outGrid[sy][sx] = tok;
        }
      }
      // E. Iconic Turquoise Diamond Chest Clasp ('XTX') locked strictly to live collar (cx-1, cy+2)!
      const claspX = Math.round(cx - 1), claspY = Math.round(cy + 2);
      const claspPts = [
        [0, -1, 'X'], [-1, 0, 'X'], [0, 0, 'T'], [1, 0, 'X'],
        [-1, 1, 'X'], [0, 1, 'T'], [1, 1, 'X'], [0, 2, 'X']
      ];
      for (const [dx, dy, tok] of claspPts) {
        const px = claspX + dx, py = claspY + dy;
        if (px >= 0 && px < W && py >= 0 && py < H) outGrid[py][px] = tok;
      }
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const ch = outGrid[y][x];
          if (ch && pal[ch]) { ctx.fillStyle = pal[ch]; ctx.fillRect(x, y, 1, 1); }
        }
      }
    } else if (outfitStyle === 'maud_dress') {
      // Snug torso-hugging belted dress spanning live chest -> live rump!
      const spanSteps = Math.max(10, Math.abs(rx - cx) + 2);
      for (let i = 0; i <= spanSteps; i++) {
        const t = i / spanSteps;
        const px = Math.round(cx + (rx + 1 - cx) * t);
        const topY = Math.round(cy - 1 + (ry - cy) * t);
        const thickness = Math.round(6 + 2.5 * t);
        const isBelt = (t >= 0.44 && t <= 0.56);
        for (let dy = 0; dy <= thickness; dy++) {
          setP(px, topY + dy, isBelt ? 'X' : (dy === thickness ? 'f' : 'F'));
        }
      }
      const outGrid = grid.map(r => r.slice());
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          if (grid[y][x]) continue;
          if (grid[y - 1][x] || grid[y + 1][x] || grid[y][x - 1] || grid[y][x + 1]) {
            outGrid[y][x] = 'Z';
          }
        }
      }
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const ch = outGrid[y][x];
          if (ch && pal[ch]) { ctx.fillStyle = pal[ch]; ctx.fillRect(x, y, 1, 1); }
        }
      }
    } else {
      drawGrid(ctx, outObj.g, bodyOx + (outObj.dx || 0), bodyOy + (outObj.dy || 0), pal);
    }
  }
  HOOKS.drawOutfit = drawDynamicFittedOutfit;

  // =========================================================================
  // 7. ALL 24+ CUTIE MARKS (Downsampled 1:1 from official MLP vector source art!)
  // =========================================================================
  Object.assign(CUTIE_MARKS, {
    rainbow_bolt: [
      '..WWW.',
      '.WWWWW',
      '.kKjWW',
      'kKj...',
      '.kKj..',
      '.kK...',
      'k.....'
    ],
    bubbles: [
      '.Kj....',
      'Kkj..K.',
      '.jj.kj.',
      '..Kj...',
      '..kj.K.',
      '....kj.'
    ],
    luna_moon: [
      '..kkk..',
      '.jKkkj.',
      'jKKkkkj',
      '.kKKkk.',
      '.jkkk..',
      'k..j...'
    ],
    celestia_sun: [
      'j..j..j',
      '.jKKKj.',
      '.KkkkK.',
      'jKkkkKj',
      '.KkkkK.',
      '.jKKKj.',
      'j..j..j'
    ],
    crystal_heart: [
      '.kK.Kk.',
      '.KkkkK.',
      'j.kkk.j',
      'jj.k.jj',
      '.j...j.'
    ],
    maud_rock: [
      '.kkkk.',
      'kkkkkK',
      'KKKKKj',
      'KKKKKj',
      '.KKKjj',
      '..KKj.'
    ],
    marbles: [
      'jk....',
      'kK....',
      '....jk',
      '....kK',
      'jk....',
      'kK....'
    ],
    lime_rock: [
      '.kk...',
      'kkKk..',
      'kKkk..',
      '.kkK..',
      'jj..jj',
      'jj..jj'
    ],
    lotus: [
      '...K...',
      '.K.k.K.',
      'KkkjkkK',
      '.kkjkk.',
      '..KKK..'
    ],
    tribal_sun: [
      '...k...',
      '.k.K.k.',
      '..K.K..',
      'kK.K.Kk',
      '..K..K.',
      '.k.KKk.',
      '...k...'
    ],
    trixie_wand: [
      '.k..j..',
      'k..KjK.',
      'k...K..',
      'kk.k...',
      '.kkkK..',
      '....k..'
    ],
    green_apple: [
      '..lj..',
      '.kkkk.',
      'kkKKkk',
      'kkKlkk',
      'kkKKkk',
      '.kjjk.'
    ],
    daisies: [
      '.k....',
      'kKk.k.',
      '.k.kKk',
      '.k..k.',
      'kKk...',
      '.k....'
    ],
    cmc_apple: [
      'kkkkkkk',
      'kKKkKKk',
      'kKjjjKk',
      'kKjjjKk',
      '.kKjjk.',
      '..kKk..',
      '...k...'
    ],
    cmc_music: [
      'kkkkkkk',
      'kKKjjKk',
      'kKKjKKk',
      'kKjjKKk',
      '.kjjKk.',
      '..kKk..',
      '...k...'
    ],
    cmc_wing: [
      'kkkkkkk',
      'kKjjjKk',
      'kKKjjKk',
      'kKjjKKk',
      '.kKKjK.',
      '..kKk..',
      '...k...'
    ],
    scissors: [
      'k...k',
      'k...k',
      '.k.k.',
      '..j..',
      '.K.K.',
      'KK.KK',
      '.K.K.'
    ],
    tiara_mark: [
      '...j...',
      'j..k..j',
      'k.jkj.k',
      'kKkkkKk',
      '.KKKKK.'
    ],
    silver_spoon: [
      '.kjk.',
      'kjjjk',
      '.kjk.',
      '..k..',
      '.kKk.',
      '.kKk.',
      '..K..'
    ]
  });

  // =========================================================================
  // 8. PERSISTENT HOOF DECOR (ROYAL SHOES / ZEBRA HOOVES & BANGLES / FETLOCKS)
  // Dynamically paints onto EVERY leg frame (idle, walk, trot 0..5, hop) AND
  // integrated poses (sit, lie, boop) so shoes NEVER vanish while walking!
  // =========================================================================
  function paintLegWithHoofDecor(ctx, grid, ox, oy, pal, cfg, mode, isFar, isFront) {
    if (!grid || !grid.length || !cfg) return;
    const hasRoyalShoes = cfg.neckStyle === 'royal_peytral';
    const isZebra = mode === 'zebra' || cfg.bodyArchetype === 'zebra';
    const hasFetlocks = !!cfg.fetlocks;
    if (!hasRoyalShoes && !isZebra && !hasFetlocks) return;

    // Locate the lowest non-empty row of this leg frame (works for any trot/walk/hop angle!)
    let lastY = -1;
    for (let y = grid.length - 1; y >= 0; y--) {
      if (/[^. ]/.test(grid[y])) { lastY = y; break; }
    }
    if (lastY < 0) return;

    const rowsUp = hasFetlocks ? 3 : 2;
    const startY = Math.max(0, lastY - rowsUp);

    for (let y = startY; y <= lastY; y++) {
      const row = grid[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        let col = null;
        if (hasRoyalShoes) {
          if (y === lastY || ch === 'o' || ch === 'd') col = pal['Z'];
          else col = (isFar || ch === 's' || ch === 'z') ? pal['f'] : pal['F'];
        } else if (hasFetlocks) {
          if (y === lastY || ch === 'o' || ch === 'd') col = pal['V'];
          else col = (isFar || ch === 's' || ch === 'z') ? pal['e'] : pal['E'];
        } else if (isZebra) {
          if (y >= lastY - 2 && y < lastY && (ch === 'c' || ch === 's' || ch === 'z')) {
            col = pal['X'];
          }
        }
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
    }

    // Zecora golden foreleg bangles follow the near front leg dynamically through every step!
    if (isZebra && isFront && !isFar && lastY >= 4) {
      for (let y = lastY - 4; y <= lastY - 3; y++) {
        const row = grid[y];
        let firstInterior = true;
        for (let x = 0; x < row.length; x++) {
          const ch = row[x];
          if (ch === 'c' || ch === 's') {
            ctx.fillStyle = (y === lastY - 4 && firstInterior) ? pal['L'] : pal['F'];
            ctx.fillRect(ox + x, oy + y, 1, 1);
            firstInterior = false;
          }
        }
      }
    }
  }

  function paintHoofRegion(ctx, grid, ox, oy, x0, x1, y0, y1, pal, cfg, mode, isFar, filterFn) {
    const hasRoyalShoes = cfg.neckStyle === 'royal_peytral';
    const isZebra = mode === 'zebra' || cfg.bodyArchetype === 'zebra';
    const hasFetlocks = !!cfg.fetlocks;
    for (let y = Math.max(0, y0); y <= Math.min(grid.length - 1, y1); y++) {
      const row = grid[y];
      for (let x = Math.max(0, x0); x <= Math.min(row.length - 1, x1); x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        if (filterFn && !filterFn(ch, x, y)) continue;
        let col = null;
        if (hasRoyalShoes) {
          if (y === y1 || ch === 'o' || ch === 'd') col = pal['Z'];
          else col = (isFar || ch === 's' || ch === 'z') ? pal['f'] : pal['F'];
        } else if (hasFetlocks) {
          if (y === y1 || ch === 'o' || ch === 'd') col = pal['V'];
          else col = (isFar || ch === 's' || ch === 'z') ? pal['e'] : pal['E'];
        } else if (isZebra) {
          if (ch === 'c' || ch === 's' || ch === 'z') col = pal['X'];
        }
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
    }
  }

  function paintPoseHooves(ctx, pose, bodyOx, bodyOy, pal, cfg, mode, customGrid) {
    if (!cfg) return;
    const hasRoyalShoes = cfg.neckStyle === 'royal_peytral';
    const isZebra = mode === 'zebra' || cfg.bodyArchetype === 'zebra';
    const hasFetlocks = !!cfg.fetlocks;
    if (!hasRoyalShoes && !isZebra && !hasFetlocks) return;

    if (pose === 'sit_mid') {
      const g = customGrid || BODY_SIT_MID;
      const bLast = g.length - 1;
      const off = bLast - 23;
      const xPad = (mode === 'stallion') ? 2 : 0;
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 0, 2 + (xPad ? 1 : 0), 20 + off, 22 + off, pal, cfg, mode, true);
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 3, 9 + xPad, 21 + off, 23 + off, pal, cfg, mode, false);
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 11, 13 + xPad, 20 + off, 22 + off, pal, cfg, mode, true, (ch) => ch === 'd' || ch === 's');
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 13, 20 + xPad, 21 + off, 23 + off, pal, cfg, mode, false, (ch, x) => !(x <= 13 + (xPad ? 1 : 0) && (ch === 'd' || ch === 's')));
      if (isZebra) {
        ctx.fillStyle = pal['F'];
        ctx.fillRect(bodyOx + 4, bodyOy + 19 + off, 5, 2);
        ctx.fillStyle = pal['L'];
        ctx.fillRect(bodyOx + 5, bodyOy + 19 + off, 2, 1);
      }
    } else if (pose === 'sit') {
      const g = customGrid || BODY_SIT;
      const bLast = g.length - 1;
      const off = bLast - 21;
      const xPad = (mode === 'stallion') ? 2 : 0;
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 0, 2 + (xPad ? 1 : 0), 17 + off, 19 + off, pal, cfg, mode, true);
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 3, 8 + (xPad ? 1 : 0), 18 + off, 20 + off, pal, cfg, mode, false);
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 8, 15 + xPad, 19 + off, 21 + off, pal, cfg, mode, false, (ch, x, y) => !(y === 19 + off && x === 15 + xPad));
      if (isZebra) {
        ctx.fillStyle = pal['F'];
        ctx.fillRect(bodyOx + 4, bodyOy + 16 + off, 4, 2);
        ctx.fillStyle = pal['L'];
        ctx.fillRect(bodyOx + 5, bodyOy + 16 + off, 2, 1);
      }
    } else if (pose === 'lie_mid') {
      const g = customGrid || BODY_LIE_MID;
      const off = g.length - BODY_LIE_MID.length;
      const xPad = (mode === 'stallion') ? 2 : 0;
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 0, 2 + (xPad ? 1 : 0), 14 + off, 16 + off, pal, cfg, mode, true);
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 3, 9 + (xPad ? 1 : 0), 16 + off, 18 + off, pal, cfg, mode, false);
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 14, 20 + xPad, 16 + off, 18 + off, pal, cfg, mode, false, (ch, x, y) => !(y === 16 + off && x === 20 + xPad));
      if (isZebra) {
        ctx.fillStyle = pal['F'];
        ctx.fillRect(bodyOx + 6, bodyOy + 15 + off, 2, 3);
        ctx.fillStyle = pal['L'];
        ctx.fillRect(bodyOx + 6, bodyOy + 15 + off, 1, 2);
      }
    } else if (pose === 'lie') {
      const g = customGrid || BODY_LIE;
      const off = g.length - BODY_LIE.length;
      const xPad = (mode === 'stallion') ? 2 : 0;
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 0, 2 + (xPad ? 1 : 0), 12 + off, 15 + off, pal, cfg, mode, true);
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 3, 7 + (xPad ? 1 : 0), 13 + off, 16 + off, pal, cfg, mode, false);
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 8, 9 + (xPad ? 1 : 0), 15 + off, 16 + off, pal, cfg, mode, false);
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 15, 22 + xPad, 14 + off, 16 + off, pal, cfg, mode, false, (ch, x, y) => !(y === 14 + off && x === 22 + xPad));
      if (isZebra) {
        ctx.fillStyle = pal['F'];
        ctx.fillRect(bodyOx + 7, bodyOy + 13 + off, 2, 3);
        ctx.fillStyle = pal['L'];
        ctx.fillRect(bodyOx + 7, bodyOy + 13 + off, 1, 2);
      }
    } else if (pose === 'boop_mid') {
      const g = customGrid || BODY_BOOP_MID;
      const bLast = g.length - 1;
      const off = bLast - 26;
      const xPad = (mode === 'stallion') ? 2 : 0;
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 1, 5 + (xPad ? 1 : 0), 23 + off, 25 + off, pal, cfg, mode, true, (ch) => ch === 'd' || ch === 's');
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 6, 11 + (xPad ? 1 : 0), 21 + (mode === 'stallion' ? 1 : 0), 23 + (mode === 'stallion' ? 1 : 0), pal, cfg, mode, false, (ch, x, y) => (y === 23 + (mode === 'stallion' ? 1 : 0) ? x >= 7 : x >= 6));
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 15, 17 + xPad, 23 + off, 25 + off, pal, cfg, mode, true, (ch) => ch === 'd' || ch === 's');
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 17, 24 + xPad, 24 + off, 26 + off, pal, cfg, mode, false, (ch, x) => !(x <= 17 + (xPad ? 1 : 0) && (ch === 'd' || ch === 's')));
      if (isZebra) {
        ctx.fillStyle = pal['F'];
        ctx.fillRect(bodyOx + 7, bodyOy + 19, 4, 2);
        ctx.fillStyle = pal['L'];
        ctx.fillRect(bodyOx + 8, bodyOy + 19, 2, 1);
      }
    } else if (pose === 'boop') {
      const g = customGrid || BODY_BOOP;
      const bLast = g.length - 1;
      const off = bLast - 26;
      const xPad = (mode === 'stallion') ? 2 : 0;
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 4, 10 + (xPad ? 1 : 0), 23 + off, 25 + off, pal, cfg, mode, true);
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 10, 14 + (xPad ? 1 : 0), 20 + (mode === 'stallion' ? 1 : 0), 22 + (mode === 'stallion' ? 1 : 0), pal, cfg, mode, false, (ch, x, y) => (y === 22 + (mode === 'stallion' ? 1 : 0) ? x >= 11 : ch !== 'd' && ch !== 'z'));
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 18, 20 + xPad, 23 + off, 25 + off, pal, cfg, mode, true);
      paintHoofRegion(ctx, g, bodyOx, bodyOy, 21, 26 + xPad, 24 + off, 26 + off, pal, cfg, mode, false);
      if (isZebra) {
        ctx.fillStyle = pal['F'];
        ctx.fillRect(bodyOx + 10, bodyOy + 18, 4, 2);
        ctx.fillStyle = pal['L'];
        ctx.fillRect(bodyOx + 11, bodyOy + 18, 2, 1);
      }
    } else if ((pose === 'trot16' || pose === 'fly') && customGrid) {
      // Dynamic per-column bottom-hoof tinting using exact palette keys (Royal shoes F/f/Z, Fetlocks E/e/V, Zebra X)!
      const g = customGrid;
      const h = g.length;
      const w = g[0] ? g[0].length : 0;
      const minLegY = pose === 'fly' ? 14 : Math.max(0, h - 14);
      for (let x = 0; x < w; x++) {
        let lastY = -1;
        for (let y = h - 1; y >= minLegY; y--) {
          const ch = g[y][x];
          if (ch && ch !== '.' && ch !== ' ') { lastY = y; break; }
        }
        if (lastY < minLegY) continue;
        const hoofH = hasFetlocks ? 4 : 3;
        for (let y = Math.max(minLegY, lastY - hoofH + 1); y <= lastY; y++) {
          const ch = g[y][x];
          if (!ch || ch === '.' || ch === ' ') continue;
          const isFarPx = (ch === 'd' || ch === 'z');
          let col = null;
          if (hasRoyalShoes) {
            if (y === lastY || ch === 'o' || ch === 'd') col = pal['Z'];
            else col = (isFarPx || ch === 's') ? pal['f'] : pal['F'];
          } else if (hasFetlocks) {
            if (y === lastY || ch === 'o' || ch === 'd') col = pal['V'];
            else col = (isFarPx || ch === 's') ? pal['e'] : pal['E'];
          } else if (isZebra) {
            if (y < lastY && (ch === 'c' || ch === 's' || ch === 'z')) col = pal['X'];
          }
          if (col) {
            ctx.fillStyle = col;
            ctx.fillRect(bodyOx + x, bodyOy + y, 1, 1);
          }
        }
      }
    }
  }

  HOOKS.paintLegHoof = paintLegWithHoofDecor;
  HOOKS.paintPoseHooves = paintPoseHooves;

  // =========================================================================
  // 8b. SPECIALIZED BODY ARCHETYPES
  // =========================================================================

  // --- A. STALLION & ZEBRA SQUARE MUZZLE HEAD ---
  const HEAD_STALLION = [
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
    'occccccccccccco....',
    'occccccccccccco....',
    'occccccccccccco....',
    'occcccccccccsso....',
    'occcccccccccso.....',
    'occcccccccssso.....',
    '.ooosssssosso......',
    '....ooooossso......'
  ];

  // Tall Alicorn proportional trot legs (connects solidly into bodyOy=30 & lands cleanly on y=57..58!)
  function stretchTallLeg(frame) {
    const g = frame.g.slice();
    const mid = Math.max(2, Math.floor(g.length / 2));
    g.splice(mid, 0, g[mid], g[mid]);
    return { ox: frame.ox, oy: frame.oy - 2, g };
  }
  const TALL_FN_TROT = LEG_FN_TROT.map(stretchTallLeg);
  const TALL_HN_TROT = LEG_HN_TROT.map(stretchTallLeg);
  const TALL_FF_TROT = TALL_FN_TROT.map(toFarLeg);
  const TALL_HF_TROT = TALL_HN_TROT.map(toFarLeg);

  // Seamless +2px extended seated, boop & transition grids for tall_alicorn (Celestia, Luna, Cadance!)
  const TALL_BODY_SIT_MID = BODY_SIT_MID.slice(0, 21).concat([
    BODY_SIT_MID[20],
    BODY_SIT_MID[20],
    BODY_SIT_MID[21],
    BODY_SIT_MID[22],
    BODY_SIT_MID[23]
  ]);
  const TALL_BODY_SIT = BODY_SIT.slice(0, 19).concat([
    BODY_SIT[18],
    BODY_SIT[18],
    BODY_SIT[19],
    BODY_SIT[20],
    BODY_SIT[21]
  ]);
  const TALL_BODY_BOOP_MID = BODY_BOOP_MID.slice(0, 25).concat([
    '.dssss.........dsoccccsso.',
    '.dssss.........dsoccccsso.',
    BODY_BOOP_MID[25],
    BODY_BOOP_MID[26]
  ]);
  const TALL_BODY_BOOP = BODY_BOOP.slice(0, 24).concat([
    '....dsssszzd......dssoccccsso',
    '....dsssszzd......dssoccccsso',
    BODY_BOOP[24],
    BODY_BOOP[25],
    BODY_BOOP[26]
  ]);
  const TALL_LEG_FF_IDLE = {
    ox: LEG_FF_IDLE.ox, oy: LEG_FF_IDLE.oy - 2,
    g: LEG_FF_IDLE.g.slice(0, -1).concat(['dss...', 'dss...', 'ddd...'])
  };
  const TALL_LEG_HF_IDLE = {
    ox: LEG_HF_IDLE.ox, oy: LEG_HF_IDLE.oy - 2,
    g: LEG_HF_IDLE.g.slice(0, -1).concat(['dss..', 'dss..', 'ddd..'])
  };
  const TALL_LEG_FN_IDLE = {
    ox: LEG_FN_IDLE.ox, oy: LEG_FN_IDLE.oy - 2,
    g: LEG_FN_IDLE.g.slice(0, -1).concat(['occcsso.', 'occcsso.', 'ooooooo.'])
  };
  const TALL_LEG_HN_IDLE = {
    ox: LEG_HN_IDLE.ox, oy: LEG_HN_IDLE.oy - 2,
    g: LEG_HN_IDLE.g.slice(0, -1).concat(['.occcssso', '.occcssso', '.ooooooo.'])
  };

  // --- A2. NATURAL ATHLETIC STURDY STALLION PROPORTIONS (Mare unchanged!) ---
  // Balanced stallion build: +2px broader chest/rump, +1px thicker neck, +1px deeper barrel, +1px taller, +1px thicker legs!
  const STALLION_BODY_STAND = [
    '..ooosssso................', // y=31 (+1px taller & +1px thicker neck!)
    '..osscccso................', // y=32
    '..occcccso...oooooo.......', // y=33 sturdy withers & croup
    '.occccccsoooocccccco......', // y=34
    '.occccccsosccccccccco.....', // y=35
    '.occccccssccccccccccco....', // y=36 broader stallion chest
    'occcccccscccccccccccco....', // y=37
    'occcccccccccccccccccco....', // y=38
    'occcccccccccccccccccco....', // y=39 (+1px deeper barrel!)
    'occcccccccccccccccccco....', // y=40
    '.osccccccccccccccccccco...', // y=41
    '.osscccccccsocccccccso....', // y=42
    '.dossccccossoccccccso.....', // y=43
    '.dsoocccsosssocccccsoo....', // y=44
    '.dssocccsoooooocccccccco..', // y=45
    '.dssocccso...dsoocccccco..'  // y=46 (joins cleanly into +1px thicker stallion legs!)
  ];

  const STALLION_BODY_MOVE = [
    '..ooosssso................',
    '..osscccso................',
    '..occcccso...oooooo.......',
    '.occccccsoooocccccco......',
    '.occccccsosccccccccco.....',
    '.occccccssccccccccccco....',
    'occcccccscccccccccccco....',
    'occcccccccccccccccccco....',
    'occcccccccccccccccccco....',
    'occcccccccccccccccccco....',
    '.osccccccccccccccccccco...',
    '..ossscccccccsccccccso....',
    '...ooossssssssooccco......'
  ];

  function expandStallionSegment(seg, extra, isFar) {
    if (extra <= 0 || !seg.length) return seg.slice();
    const arr = seg.split('');
    if (!isFar) {
      const lastC = arr.lastIndexOf('c');
      if (lastC >= 0) {
        arr.splice(lastC, 0, ...new Array(extra).fill('c'));
        return arr.join('');
      }
    }
    const lastS = arr.lastIndexOf('s');
    if (lastS >= 0) {
      arr.splice(lastS, 0, ...new Array(extra).fill('s'));
      return arr.join('');
    }
    const mid = Math.floor(arr.length / 2);
    arr.splice(mid, 0, ...new Array(extra).fill(arr[mid] || arr[0]));
    return arr.join('');
  }

  function thickenStallionLeg(frame, isFar, isFront, extraH, customOxDelta) {
    const g = frame.g;
    const h = g.length;
    const w = g[0].length;
    const addW = 1; // Clean +1px thicker stallion legs (athletic & sturdy, never exaggerated!)
    const nw = w + addW;
    const out = [];
    for (let y = 0; y < h; y++) {
      const row = g[y];
      const arr = new Array(nw).fill('.');
      let x = 0;
      while (x < w) {
        if (row[x] === '.' || row[x] === ' ') { x++; continue; }
        const x0 = x;
        while (x < w && row[x] !== '.' && row[x] !== ' ') x++;
        const exp = expandStallionSegment(row.slice(x0, x), addW, isFar);
        for (let k = 0; k < exp.length && x0 + k < nw; k++) arr[x0 + k] = exp[k];
      }
      out.push(arr.join(''));
    }
    const tallH = extraH !== undefined ? extraH : 0;
    let finalRows = out;
    if (tallH > 0) {
      const midY = Math.min(h - 4, Math.max(2, Math.floor(h * 0.45)));
      finalRows = out.slice(0, midY).concat(new Array(tallH).fill(out[midY]), out.slice(midY));
    }
    const oxDelta = customOxDelta !== undefined ? customOxDelta : (isFront ? -1 : 1);
    return {
      ox: frame.ox + oxDelta,
      oy: frame.oy - tallH,
      g: finalRows
    };
  }

  const STALLION_LEG_FF_IDLE = thickenStallionLeg(LEG_FF_IDLE, true, true, 0, -1);
  const STALLION_LEG_HF_IDLE = thickenStallionLeg(LEG_HF_IDLE, true, false, 0, 1);
  const STALLION_LEG_FN_IDLE = thickenStallionLeg(LEG_FN_IDLE, false, true, 0, -1);
  const STALLION_LEG_HN_IDLE = thickenStallionLeg(LEG_HN_IDLE, false, false, 0, 1);
  const STALLION_HOP5_FF = HOP5_FF.map((fr) => thickenStallionLeg(fr, true, true, 0, -1));
  const STALLION_HOP5_HF = HOP5_HF.map((fr) => thickenStallionLeg(fr, true, false, 0, 1));
  const STALLION_HOP5_FN = HOP5_FN.map((fr) => thickenStallionLeg(fr, false, true, 0, -1));
  const STALLION_HOP5_HN = HOP5_HN.map((fr) => thickenStallionLeg(fr, false, false, 0, 1));

  const STALLION_GRID_CACHE = new WeakMap();
  function bulkenStallionGrid(grid, opts) {
    if (!grid || !grid.length) return grid;
    opts = opts || {};
    const cacheKey = `${opts.expandH ?? 2}|${opts.deepen ?? 1}|${opts.tallLeg ?? 0}|${opts.bellyRow ?? -1}|${opts.legRow ?? -1}`;
    let mapForGrid = STALLION_GRID_CACHE.get(grid);
    if (mapForGrid && mapForGrid.has(cacheKey)) return mapForGrid.get(cacheKey);

    const h = grid.length;
    const w = grid[0].length;
    const expandH = opts.expandH !== undefined ? opts.expandH : 2;
    const deepen = opts.deepen !== undefined ? opts.deepen : 1;
    const tallLeg = opts.tallLeg !== undefined ? opts.tallLeg : 0;

    const layer = Array.from({ length: h }, () => new Uint8Array(w));
    const q = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = grid[y][x];
        if (ch === 'c' || ch === 'o') layer[y][x] = 2;
        else if (ch === 'd' || ch === 'z') { layer[y][x] = 1; q.push([x, y]); }
      }
    }
    while (q.length) {
      const [cx, cy] = q.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h && grid[ny][nx] === 's' && layer[ny][nx] === 0) {
          const leftIsC = (nx > 0 && grid[ny][nx - 1] === 'c');
          const rightIsO = (nx + 1 < w && grid[ny][nx + 1] === 'o');
          if (leftIsC && rightIsO) layer[ny][nx] = 2;
          else { layer[ny][nx] = 1; q.push([nx, ny]); }
        }
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (grid[y][x] !== '.' && grid[y][x] !== ' ' && layer[y][x] === 0) layer[y][x] = 2;
      }
    }

    let minX = w, maxX = 0;
    for (let y = 0; y < Math.min(h, 12); y++) {
      for (let x = 0; x < w; x++) {
        if (layer[y][x] === 2) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
      }
    }
    const midTorsoX = Math.floor((minX + maxX) / 2) + 1;
    const nw = w + expandH;

    function widenLayerRow(y, targetLayer) {
      const out = new Array(nw).fill('.');
      const isFar = (targetLayer === 1);
      let x = 0;
      while (x < w) {
        if (layer[y][x] !== targetLayer) { x++; continue; }
        const x0 = x;
        while (x < w && layer[y][x] === targetLayer) x++;
        const seg = grid[y].slice(x0, x);
        const runLen = seg.length;
        // Wide torso gets +2px; individual near/far legs get crisp +1px thicker!
        const extra = (runLen >= 11) ? expandH : Math.min(1, expandH);
        const rearShift = (runLen < 11 && x0 >= midTorsoX) ? (expandH - extra) : 0;
        const dstX = Math.max(0, x0 + rearShift);
        let exp;
        if (!isFar && runLen >= 13 && seg.indexOf('o', 2) > 0 && seg.indexOf('o', 2) < runLen - 2 && extra >= 2) {
          const splitAt = seg.indexOf('o', 3);
          const partA = seg.slice(0, splitAt);
          const partB = seg.slice(splitAt);
          exp = expandStallionSegment(partA, 1, false) + expandStallionSegment(partB, extra - 1, false);
        } else {
          exp = expandStallionSegment(seg, extra, isFar);
        }
        for (let k = 0; k < exp.length && dstX + k < nw; k++) out[dstX + k] = exp[k];
      }
      return out;
    }

    const rows = [];
    for (let y = 0; y < h; y++) {
      const farR = widenLayerRow(y, 1);
      const nearR = widenLayerRow(y, 2);
      const merged = new Array(nw);
      for (let x = 0; x < nw; x++) merged[x] = nearR[x] !== '.' ? nearR[x] : farR[x];
      rows.push(merged.join(''));
    }

    const outRows = rows.slice();
    const bRow = opts.bellyRow !== undefined ? opts.bellyRow : Math.min(outRows.length - 4, Math.max(4, Math.floor(h * 0.30)));
    if (deepen > 0 && bRow >= 0 && bRow < outRows.length) {
      outRows.splice(bRow, 0, ...new Array(deepen).fill(outRows[bRow]));
    }
    const lRow = opts.legRow !== undefined ? opts.legRow : Math.max(bRow + 2, outRows.length - 7);
    if (tallLeg > 0 && lRow >= 0 && lRow < outRows.length) {
      outRows.splice(lRow, 0, ...new Array(tallLeg).fill(outRows[lRow]));
    }

    if (!mapForGrid) { mapForGrid = new Map(); STALLION_GRID_CACHE.set(grid, mapForGrid); }
    mapForGrid.set(cacheKey, outRows);
    return outRows;
  }

  const STALLION_BODY_SIT_MID = bulkenStallionGrid(BODY_SIT_MID, { expandH: 2, deepen: 1, tallLeg: 0, bellyRow: 8 });
  const STALLION_BODY_SIT = bulkenStallionGrid(BODY_SIT, { expandH: 2, deepen: 1, tallLeg: 0, bellyRow: 7 });
  const STALLION_BODY_LIE_MID = bulkenStallionGrid(BODY_LIE_MID, { expandH: 2, deepen: 1, tallLeg: 0, bellyRow: 7 });
  const STALLION_BODY_LIE = bulkenStallionGrid(BODY_LIE, { expandH: 2, deepen: 1, tallLeg: 0, bellyRow: 6 });
  const STALLION_BODY_BOOP_MID = bulkenStallionGrid(BODY_BOOP_MID, { expandH: 2, deepen: 1, tallLeg: 0, bellyRow: 8 });
  const STALLION_BODY_BOOP = bulkenStallionGrid(BODY_BOOP, { expandH: 2, deepen: 1, tallLeg: 0, bellyRow: 8 });
  const STALLION_FLY_BODY = bulkenStallionGrid(FLY_BODY_LEGS.g, { expandH: 2, deepen: 1, tallLeg: 0, bellyRow: 7 });

  // Helper: Draw a standard-proportioned pony with custom tweaks (tall_alicorn, stallion, zebra)!
  function renderModifiedPony(pal, cfg, pose, frameIdx, eyeState, earFlick, includeShadow, magicFrame, mode, opts) {
    const { c, ctx } = makeCanvas(W, H);
    opts = opts || { expr: '', headTurn: false };
    const isUnicorn = cfg.species === 'unicorn' || cfg.species === 'alicorn';
    const isPegasus = cfg.species === 'pegasus' || cfg.species === 'alicorn';
    const isTall = mode === 'tall_alicorn';
    const isStallion = mode === 'stallion';
    const isZebra = mode === 'zebra';
    const hasZebraStripes = isZebra || !!cfg.zebraStripes || cfg.coatPattern === 'zebra';
    const hasScarf = !!cfg.scarf || cfg.neckStyle === 'scarf';
    const useMareEyes = cfg.eyelash !== undefined ? !!cfg.eyelash : (!isStallion && !isZebra);
    const isGlow = opts.magicOn !== undefined ? opts.magicOn : !!cfg.hornGlow;

    const frontMane = FRONT_MANES[cfg.maneStyle] || FRONT_MANES.breezy;
    const backMane = BACK_MANES[cfg.maneStyle] || [];
    const underMane = UNDER_BODY_MANES[cfg.maneStyle] || null;
    const tailObj = TAILS[cfg.tailStyle] || TAILS.breezy;
    const markGrid = CUTIE_MARKS[cfg.cutieMark] || CUTIE_MARKS.none;

    const officialAct = (I.OFFICIAL_ACTIONS && I.OFFICIAL_ACTIONS[pose])
      ? I.OFFICIAL_ACTIONS[pose] : null;
    const actFrame = officialAct
      ? officialAct.frames[officialAct.seq[((frameIdx || 0) % officialAct.seq.length + officialAct.seq.length) % officialAct.seq.length]]
      : null;
    const actAnchor = officialAct ? officialAct.anchor : null;

    let bodyOx = isStallion ? 23 : 24, bodyOy = isTall ? 30 : (isStallion ? 31 : 32);
    let headOx = isStallion ? 19 : 20, headOy = isTall ? 12 : (isStallion ? 14 : 15);
    let neckOx = isStallion ? 23 : 24, neckOy = bodyOy;
    let tailDx = 0, tailDy = 0, maneDy = 0;

    if (actFrame) {
      const tallLift = (isTall && actAnchor !== 'sit' && actAnchor !== 'lie') ? 2 : 0;
      const stalLift = isStallion ? 1 : 0;
      headOx = actFrame.hx + (isStallion ? -1 : 0);
      headOy = actFrame.hy - (isTall && actAnchor !== 'sit' && actAnchor !== 'lie' ? (actAnchor === 'fly' ? 1 : 2) : 0) - stalLift;
      bodyOx = (actFrame.rx !== undefined ? actFrame.rx : (actAnchor === 'lie' ? 19 : 24)) + (isStallion ? -1 : 0);
      bodyOy = (actFrame.ry !== undefined ? actFrame.ry : (actAnchor === 'sit' ? 38 : (actAnchor === 'lie' ? 43 : 32))) - tallLift - stalLift;
      neckOx = headOx + 4;
      neckOy = headOy + 17;
      maneDy = 0;
    } else if (pose === 'idle' || pose === 'happy') {
      // Resting state: keep head/neck & tail completely steady (ZERO vertical bobbing!)
    } else if (pose === 'trot' || pose === 'walk') {
      const f = ((frameIdx || 0) % 16 + 16) % 16;
      bodyOy = TROT16_BODY_Y[f] - (isTall ? 2 : (isStallion ? 1 : 0));
      headOy = TROT16_HEAD_Y[f] - (isTall ? 3 : (isStallion ? 1 : 0));
      neckOy = bodyOy;
      tailDx = (f >= 12 && f <= 14) ? 0 : -1;
      tailDy = (f >= 12 && f <= 14) ? 1 : 0;
      maneDy = 0;
    } else if (pose === 'fly') {
      const f = ((frameIdx || 0) % 10 + 10) % 10;
      const tallShift = isTall ? 1 : 0;
      bodyOy = FLY10_BODY_Y[f] - (isTall || isStallion ? 1 : 0) + tallShift;
      headOy = FLY10_HEAD_Y[f] - (isTall ? 2 : (isStallion ? 1 : 0)) + tallShift;
      neckOy = bodyOy;
      tailDy = (f >= 5 && f <= 8) ? 1 : 0;
    } else if (pose === 'sit_mid') {
      bodyOx = isStallion ? 22 : 23; bodyOy = isTall ? 33 : (isStallion ? 34 : 35);
      headOx = isStallion ? 21 : 22; headOy = isTall ? 15 : (isStallion ? 17 : 18);
      neckOx = isStallion ? 25 : 26; neckOy = bodyOy;
    } else if (pose === 'sit') {
      bodyOx = isStallion ? 23 : 24; bodyOy = isTall ? 36 : (isStallion ? 37 : 38);
      headOx = isStallion ? 22 : 23; headOy = isTall ? 18 : (isStallion ? 20 : 21);
      neckOx = isStallion ? 26 : 27; neckOy = bodyOy;
    } else if (pose === 'lie_mid') {
      bodyOx = isStallion ? 20 : 21; bodyOy = isStallion ? 40 : 41;
      headOx = isStallion ? 22 : 23; headOy = isTall ? 22 : (isStallion ? 23 : 24);
      neckOx = isStallion ? 26 : 27; neckOy = isTall ? 39 : (isStallion ? 40 : 41);
    } else if (pose === 'lie') {
      bodyOx = isStallion ? 18 : 19; bodyOy = isStallion ? 42 : 43;
      headOx = isStallion ? 22 : 23; headOy = isTall ? 25 : (isStallion ? 25 : 26);
      neckOx = isStallion ? 26 : 27; neckOy = bodyOy;
    } else if (pose === 'boop_mid') {
      bodyOx = isStallion ? 20 : 21; bodyOy = isTall ? 30 : (isStallion ? 31 : 32);
      headOx = isStallion ? 16 : 17; headOy = isTall ? 12 : (isStallion ? 14 : 15);
      neckOx = isStallion ? 20 : 21; neckOy = bodyOy;
    } else if (pose === 'boop') {
      bodyOx = isStallion ? 17 : 18; bodyOy = isTall ? 30 : (isStallion ? 31 : 32);
      headOx = isStallion ? 13 : 14; headOy = isTall ? 12 : (isStallion ? 14 : 15);
      neckOx = isStallion ? 18 : 19; neckOy = bodyOy;
    } else if (pose === 'hop') {
      const hf = ((frameIdx || 0) % 5 + 5) % 5;
      const tallHopDy = [2, -2, -4, -2, 1];
      const stalHopDy = [2, -3, -6, -3, 1];
      bodyOy += isTall ? tallHopDy[hf] : (isStallion ? stalHopDy[hf] : HOP5_BODY_DY[hf]);
      headOy += isTall ? tallHopDy[hf] : (isStallion ? stalHopDy[hf] : HOP5_HEAD_DY[hf]);
      neckOy = bodyOy;
      tailDy += HOP5_TAIL_DY[hf];
      maneDy += HOP5_MANE_DY[hf];
    }

    // Pose-independent animated facial expressions (sneeze, yawn, wink, silly_wink, chew — work while sitting/lying/moving!)
    const animExprMap = { sneeze: 1, yawn: 1, wink: 1, silly_wink: 1, chew: 1 };
    const exprAct = (!actFrame && animExprMap[opts.expr] && I.OFFICIAL_ACTIONS && I.OFFICIAL_ACTIONS[opts.expr])
      ? I.OFFICIAL_ACTIONS[opts.expr] : null;
    const exprActFrame = exprAct
      ? exprAct.frames[exprAct.seq[((opts.exprFrame || 0) % exprAct.seq.length + exprAct.seq.length) % exprAct.seq.length]]
      : null;
    if (exprActFrame) {
      headOx += (exprActFrame.hx - 20);
      headOy += (exprActFrame.hy - 15);
    }

    if (includeShadow) {
      if (pose === 'lie' || actAnchor === 'lie') {
        drawGrid(ctx, SHADOW_LIE, isStallion ? 14 : 15, 55, pal);
        if (isStallion) drawGrid(ctx, SHADOW_LIE, 16, 55, pal);
      } else if (pose === 'lie_mid') {
        drawGrid(ctx, SHADOW_LIE_MID, isStallion ? 14 : 15, 55, pal);
        if (isStallion) drawGrid(ctx, SHADOW_LIE_MID, 16, 55, pal);
      } else if (pose === 'fly' || actAnchor === 'fly') {
        const f = ((frameIdx || 0) % 10 + 10) % 10;
        drawGrid(ctx, (f >= 5 && f <= 8) ? SHADOW_FLY_HIGH : SHADOW_FLY_LOW, 17, 54, pal);
      } else if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        if (hf === 2) drawGrid(ctx, SHADOW_FLY_HIGH, 17, 54, pal);
        else if (hf === 1 || hf === 3) drawGrid(ctx, SHADOW_FLY_LOW, 17, 54, pal);
        else {
          drawGrid(ctx, SHADOW_STAND, isStallion ? 15 : 16, 54, pal);
          if (isStallion) drawGrid(ctx, SHADOW_STAND, 17, 54, pal);
        }
      } else {
        drawGrid(ctx, SHADOW_STAND, isStallion ? 15 : 16, 54, pal);
        if (isStallion) drawGrid(ctx, SHADOW_STAND, 17, 54, pal);
      }
    }

    // 0b. Lowest sprite layer: behind-body / behind-tail / behind-wing flowing mane (royal princesses & extra-long manes!)
    if (underMane) {
      drawUnderBodyMane(ctx, pal, cfg, underMane, headOx, headOy, maneDy, pose, actFrame, actAnchor, opts, magicFrame);
    }

    // 1. Tail (above under-body mane, behind far legs / body / wings)
    const tailPose = actAnchor ? (actAnchor === 'stand' ? 'idle' : actAnchor) : pose;
    const tailBaseOx = isStallion ? (bodyOx + 2) : bodyOx;
    drawPonyTail(ctx, pal, cfg, tailObj, tailPose, tailBaseOx, bodyOy, tailDx, tailDy, magicFrame);

    const legShiftY = isTall ? -2 : (isStallion ? -1 : 0);
    const baseBodyRef = isTall ? 30 : (isStallion ? 31 : 32);
    const drawLeg = (legObj, oyShift, isFar, isFront) => {
      const ly = legObj.oy + (oyShift || 0);
      drawGrid(ctx, legObj.g, legObj.ox, ly, pal);
      paintLegWithHoofDecor(ctx, legObj.g, legObj.ox, ly, pal, cfg, mode, isFar, isFront);
    };

    // 2. Far Legs (with persistent royal shoes / dark zebra hooves / fetlocks on EVERY pose & frame!)
    if (!actFrame) {
      if (pose === 'idle' || pose === 'happy') {
        drawLeg(isTall ? TALL_LEG_FF_IDLE : (isStallion ? STALLION_LEG_FF_IDLE : LEG_FF_IDLE), 0, true, true);
        drawLeg(isTall ? TALL_LEG_HF_IDLE : (isStallion ? STALLION_LEG_HF_IDLE : LEG_HF_IDLE), 0, true, false);
      } else if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        const tallHopDy = [2, -2, -4, -2, 1];
        const stalHopDy = [2, -3, -6, -3, 1];
        const legDy = (hf === 0 || hf === 4) ? 0 : (isTall ? tallHopDy[hf] : (isStallion ? stalHopDy[hf] : HOP5_BODY_DY[hf]));
        const tallExtend = (legObj) => {
          if (!isTall) return legObj;
          const grounded = (hf === 0 || hf === 4);
          const mid = Math.min(legObj.g.length - 4, Math.max(2, Math.floor(legObj.g.length * 0.65)));
          return {
            ox: legObj.ox,
            oy: grounded ? legObj.oy - 2 : legObj.oy,
            g: legObj.g.slice(0, mid).concat([legObj.g[mid], legObj.g[mid]], legObj.g.slice(mid))
          };
        };
        const ffSrc = isStallion ? STALLION_HOP5_FF[hf] : tallExtend(HOP5_FF[hf]);
        const hfSrc = isStallion ? STALLION_HOP5_HF[hf] : tallExtend(HOP5_HF[hf]);
        const hopAirShift = (hf === 0 || hf === 4) ? 0 : legShiftY;
        drawLeg(ffSrc, legDy + hopAirShift, true, true);
        drawLeg(hfSrc, legDy + hopAirShift, true, false);
      }
    }

    // 3. Torso
    let mBodyG = null, mBodyBx = bodyOx, mBodyBy = bodyOy;
    if (actFrame) {
      if (isTall && actAnchor !== 'lie' && actAnchor !== 'sit') {
        const splitRow = Math.max(0, actFrame.g.length - 8);
        const tallG = actFrame.g.slice(0, splitRow).concat([actFrame.g[splitRow], actFrame.g[splitRow]], actFrame.g.slice(splitRow));
        mBodyG = tallG; mBodyBx = actFrame.bx; mBodyBy = actFrame.by - 2;
        drawGrid(ctx, tallG, actFrame.bx, actFrame.by - 2, pal);
        drawGrid(ctx, ['..occccso.', '..occccso.'], bodyOx, bodyOy - 1, pal);
        paintPoseHooves(ctx, 'trot16', actFrame.bx, actFrame.by - 2, pal, cfg, mode, tallG);
      } else if (isStallion) {
        const stalActG = bulkenStallionGrid(actFrame.g, { expandH: 2, deepen: 1, tallLeg: 0 });
        const dH = stalActG.length - actFrame.g.length;
        mBodyG = stalActG; mBodyBx = actFrame.bx - 1; mBodyBy = actFrame.by - dH;
        drawGrid(ctx, stalActG, mBodyBx, mBodyBy, pal);
        paintPoseHooves(ctx, 'trot16', mBodyBx, mBodyBy, pal, cfg, mode, stalActG);
      } else {
        mBodyG = actFrame.g; mBodyBx = actFrame.bx; mBodyBy = actFrame.by;
        drawGrid(ctx, actFrame.g, actFrame.bx, actFrame.by, pal);
        paintPoseHooves(ctx, 'trot16', actFrame.bx, actFrame.by, pal, cfg, mode, actFrame.g);
      }
    } else if (pose === 'trot' || pose === 'walk') {
      const f = ((frameIdx || 0) % 16 + 16) % 16;
      const tf = TROT16_FRAMES[f];
      if (isTall) {
        // Tall Alicorn 16-frame stride: cleanly elongate lower legs by 2px so hooves stay grounded while staying majestically tall!
        const splitRow = Math.max(0, tf.g.length - 8);
        const tallG = tf.g.slice(0, splitRow).concat([tf.g[splitRow], tf.g[splitRow]], tf.g.slice(splitRow));
        mBodyG = tallG; mBodyBx = tf.ox; mBodyBy = tf.oy - 2;
        drawGrid(ctx, tallG, tf.ox, tf.oy - 2, pal);
        drawGrid(ctx, ['..occccso.', '..occccso.'], bodyOx, bodyOy - 1, pal);
        paintPoseHooves(ctx, 'trot16', tf.ox, tf.oy - 2, pal, cfg, mode, tallG);
      } else if (isStallion) {
        const stalTrotG = bulkenStallionGrid(tf.g, { expandH: 2, deepen: 1, tallLeg: 0 });
        mBodyG = stalTrotG; mBodyBx = tf.ox - 1; mBodyBy = tf.oy - 1;
        drawGrid(ctx, stalTrotG, mBodyBx, mBodyBy, pal);
        paintPoseHooves(ctx, 'trot16', mBodyBx, mBodyBy, pal, cfg, mode, stalTrotG);
      } else {
        mBodyG = tf.g; mBodyBx = tf.ox; mBodyBy = tf.oy;
        drawGrid(ctx, tf.g, tf.ox, tf.oy, pal);
        paintPoseHooves(ctx, 'trot16', tf.ox, tf.oy, pal, cfg, mode, tf.g);
      }
    } else if (pose === 'fly') {
      const fbx = bodyOx + FLY_BODY_LEGS.dx;
      const fby = bodyOy + FLY_BODY_LEGS.dy;
      const flyG = isStallion ? STALLION_FLY_BODY : FLY_BODY_LEGS.g;
      mBodyG = flyG; mBodyBx = fbx; mBodyBy = fby;
      drawGrid(ctx, flyG, fbx, fby, pal);
      if (isTall) {
        drawGrid(ctx, ['..occccso.', '..occccso.'], bodyOx, bodyOy - 1, pal);
      }
      paintPoseHooves(ctx, 'fly', fbx, fby, pal, cfg, mode, flyG);
    } else if (pose === 'sit_mid') {
      const sitMidG = isTall ? TALL_BODY_SIT_MID : (isStallion ? STALLION_BODY_SIT_MID : BODY_SIT_MID);
      mBodyG = sitMidG;
      drawGrid(ctx, sitMidG, bodyOx, bodyOy, pal);
      if (isTall) {
        drawGrid(ctx, ['.....occccso............', '.....occccso............'], bodyOx, bodyOy - 1, pal);
      }
      paintPoseHooves(ctx, 'sit_mid', bodyOx, bodyOy, pal, cfg, mode, sitMidG);
    } else if (pose === 'sit') {
      const sitG = isTall ? TALL_BODY_SIT : (isStallion ? STALLION_BODY_SIT : BODY_SIT);
      mBodyG = sitG;
      drawGrid(ctx, sitG, bodyOx, bodyOy, pal);
      if (isTall) {
        drawGrid(ctx, ['.....occccso..........', '.....occccso..........'], bodyOx, bodyOy - 1, pal);
      }
      paintPoseHooves(ctx, 'sit', bodyOx, bodyOy, pal, cfg, mode, sitG);
    } else if (pose === 'lie_mid') {
      const lieMidG = isStallion ? STALLION_BODY_LIE_MID : BODY_LIE_MID;
      mBodyG = lieMidG;
      drawGrid(ctx, lieMidG, bodyOx, bodyOy, pal);
      if (isTall) {
        drawGrid(ctx, ['........occccso...........', '........occccso...........'], bodyOx, bodyOy - 2, pal);
      }
      paintPoseHooves(ctx, 'lie_mid', bodyOx, bodyOy, pal, cfg, mode, lieMidG);
    } else if (pose === 'lie') {
      const lieG = isStallion ? STALLION_BODY_LIE : BODY_LIE;
      mBodyG = lieG;
      drawGrid(ctx, lieG, bodyOx, bodyOy, pal);
      if (isTall) {
        drawGrid(ctx, ['.........occcccso............'], bodyOx, bodyOy - 1, pal);
      }
      paintPoseHooves(ctx, 'lie', bodyOx, bodyOy, pal, cfg, mode, lieG);
    } else if (pose === 'boop_mid') {
      const boopMidG = isTall ? TALL_BODY_BOOP_MID : (isStallion ? STALLION_BODY_BOOP_MID : BODY_BOOP_MID);
      mBodyG = boopMidG;
      drawGrid(ctx, boopMidG, bodyOx, bodyOy, pal);
      if (isTall) {
        drawGrid(ctx, ['..occccso.................', '..occccso.................'], bodyOx, bodyOy - 1, pal);
      }
      paintPoseHooves(ctx, 'boop_mid', bodyOx, bodyOy, pal, cfg, mode, boopMidG);
    } else if (pose === 'boop') {
      const boopG = isTall ? TALL_BODY_BOOP : (isStallion ? STALLION_BODY_BOOP : BODY_BOOP);
      drawGrid(ctx, boopG, bodyOx, bodyOy, pal);
      if (isTall) {
        drawGrid(ctx, ['...occcccso..................', '...occcccso..................'], bodyOx, bodyOy - 1, pal);
      }
      paintPoseHooves(ctx, 'boop', bodyOx, bodyOy, pal, cfg, mode, boopG);
    } else {
      const movingBody = (pose === 'trot' || pose === 'walk' || pose === 'hop');
      const standG = isStallion ? (movingBody ? STALLION_BODY_MOVE : STALLION_BODY_STAND) : (movingBody ? BODY_MOVE : BODY_STAND);
      mBodyG = standG;
      drawGrid(ctx, standG, bodyOx, bodyOy, pal);
      if (isTall) {
        drawGrid(ctx, ['..occccso.', '..occccso.'], bodyOx, bodyOy - 1, pal);
      }
    }

    // 4. Near Legs (with persistent royal shoes / dark zebra hooves / bangles / fetlocks on EVERY pose & frame!)
    if (!actFrame) {
      if (pose === 'idle' || pose === 'happy') {
        drawLeg(isTall ? TALL_LEG_FN_IDLE : (isStallion ? STALLION_LEG_FN_IDLE : LEG_FN_IDLE), 0, false, true);
        drawLeg(isTall ? TALL_LEG_HN_IDLE : (isStallion ? STALLION_LEG_HN_IDLE : LEG_HN_IDLE), 0, false, false);
      } else if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        const tallHopDy = [2, -2, -4, -2, 1];
        const stalHopDy = [2, -3, -6, -3, 1];
        const legDy = (hf === 0 || hf === 4) ? 0 : (isTall ? tallHopDy[hf] : (isStallion ? stalHopDy[hf] : HOP5_BODY_DY[hf]));
        const tallExtend = (legObj) => {
          if (!isTall) return legObj;
          const grounded = (hf === 0 || hf === 4);
          const mid = Math.min(legObj.g.length - 4, Math.max(2, Math.floor(legObj.g.length * 0.65)));
          return {
            ox: legObj.ox,
            oy: grounded ? legObj.oy - 2 : legObj.oy,
            g: legObj.g.slice(0, mid).concat([legObj.g[mid], legObj.g[mid]], legObj.g.slice(mid))
          };
        };
        const fnSrc = isStallion ? STALLION_HOP5_FN[hf] : tallExtend(HOP5_FN[hf]);
        const hnSrc = isStallion ? STALLION_HOP5_HN[hf] : tallExtend(HOP5_HN[hf]);
        const hopAirShift = (hf === 0 || hf === 4) ? 0 : legShiftY;
        drawLeg(fnSrc, legDy + hopAirShift, false, true);
        drawLeg(hnSrc, legDy + hopAirShift, false, false);
      }
    }

    // 4a. Crisp Zebra Coat Pattern Stripes across Torso & Legs!
    if (hasZebraStripes) {
      ctx.fillStyle = pal['T'];
      const zStripes = pose === 'sit_mid'
        ? [
            [bodyOx + 8, bodyOy + 5, 3, 2],
            [bodyOx + 9, bodyOy + 9, 3, 2],
            [bodyOx + 14, bodyOy + 11, 3, 2],
            [bodyOx + 15, bodyOy + 15, 3, 1]
          ]
        : pose === 'sit'
        ? [
            [bodyOx + 7, bodyOy + 6, 3, 2],
            [bodyOx + 8, bodyOy + 10, 3, 2],
            [bodyOx + 13, bodyOy + 14, 3, 1],
            [bodyOx + 13, bodyOy + 17, 3, 1]
          ]
        : pose === 'lie_mid'
        ? [
            [bodyOx + 11, bodyOy + 5, 2, 4],
            [bodyOx + 15, bodyOy + 5, 2, 4],
            [bodyOx + 19, bodyOy + 6, 2, 4]
          ]
        : pose === 'lie'
          ? [
              [bodyOx + 13, bodyOy + 5, 2, 4],
              [bodyOx + 17, bodyOy + 5, 2, 4],
              [bodyOx + 21, bodyOy + 6, 2, 4]
            ]
          : (pose === 'boop' || pose === 'boop_mid')
            ? [
                [bodyOx + 9, bodyOy + 4, 2, 4],
                [bodyOx + 13, bodyOy + 4, 2, 5],
                [bodyOx + 5, bodyOy + 6, 3, 2],
                [bodyOx + 5, bodyOy + 9, 3, 2]
              ]
            : [
                [bodyOx + 9, bodyOy + 4, 2, 4],
                [bodyOx + 13, bodyOy + 4, 2, 5],
                [bodyOx + 4, bodyOy + 6, 3, 2],
                [bodyOx + 4, bodyOy + 9, 3, 2]
              ];
      for (const [sx, sy, sw, sh] of zStripes) ctx.fillRect(sx, sy, sw, sh);
      if (pose === 'idle' || pose === 'happy') {
        ctx.fillRect(28, 49, 3, 1); ctx.fillRect(27, 52, 4, 1);
        ctx.fillRect(41, 49, 3, 1); ctx.fillRect(41, 52, 4, 1);
      }
    }

    // Cutie mark (drawn above zebra coat — locked to exact per-frame rump anchor during official actions!)
    if (markGrid.length && cfg.outfitStyle !== 'maud_dress') {
      const tallLift = (actFrame && isTall && actAnchor !== 'sit' && actAnchor !== 'lie') ? 2 : 0;
      const stalMarkDx = isStallion ? 1 : 0;
      const stalMarkDy = isStallion ? 1 : 0;
      const mx = (actFrame && actFrame.cm) ? actFrame.cm[0]
        : ((pose === 'sit' ? bodyOx + 16
        : pose === 'sit_mid' ? bodyOx + 16
        : pose === 'lie_mid' ? bodyOx + 19
        : pose === 'lie' ? bodyOx + 22
        : pose === 'boop' ? bodyOx + 14
        : pose === 'boop_mid' ? bodyOx + 13
        : bodyOx + 13) + stalMarkDx);
      const my = (actFrame && actFrame.cm) ? (actFrame.cm[1] - tallLift)
        : ((pose === 'sit' ? bodyOy + 11
        : pose === 'sit_mid' ? bodyOy + 8
        : pose === 'lie_mid' ? bodyOy + 7
        : pose === 'lie' ? bodyOy + 6
        : bodyOy + 4) + stalMarkDy);
      if (I.drawClippedMark) I.drawClippedMark(ctx, markGrid, mx, my, pal, mBodyG, mBodyBx, mBodyBy);
      else drawGrid(ctx, markGrid, mx, my, pal);
    }

    // 4b. Outfits (ground-draping sit/lie + live skeleton-tracked dynamic actions!)
    if (cfg.outfitStyle && OUTFITS[cfg.outfitStyle]) {
      drawDynamicFittedOutfit(ctx, pal, cfg.outfitStyle, pose, actAnchor, bodyOx + (isStallion ? 1 : 0), bodyOy, neckOx, neckOy, frameIdx);
    }

    // 5. Wings (supports resting + ALL 4 OFFICIAL FLYING WING STYLES: feathered, bat, royal, tiny/changeling!)
    const effectiveWing = cfg.wingStyle !== undefined ? cfg.wingStyle : (isPegasus ? (isTall ? 'royal' : 'feathered') : 'none');
    if (effectiveWing && effectiveWing !== 'none') {
      const wingPal = I.buildWingPalette ? I.buildWingPalette(pal, cfg, effectiveWing) : pal;
      const flyBank = (I.FLY_WINGS_BY_STYLE && I.FLY_WINGS_BY_STYLE[effectiveWing]) || FLY10_WINGS;
      if (pose === 'fly' || actAnchor === 'fly') {
        const f = ((frameIdx || 0) % flyBank.length + flyBank.length) % flyBank.length;
        const fw = flyBank[f];
        drawGrid(ctx, fw.g, bodyOx + fw.dx + (isStallion ? 1 : 0), bodyOy + fw.dy, wingPal);
      } else if (pose === 'hop' && (((frameIdx || 0) % 5 + 5) % 5 === 1 || ((frameIdx || 0) % 5 + 5) % 5 === 2 || opts.wingFlare)) {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        const idx = flyBank.length >= 20
          ? (hf === 2 ? 0 : (hf === 1 || hf === 3 ? 1 : 2))
          : (hf === 2 ? 9 : (hf === 1 || hf === 3 ? 3 : 8));
        const fw = flyBank[idx % flyBank.length];
        drawGrid(ctx, fw.g, bodyOx + fw.dx + (isStallion ? 1 : 0), bodyOy + fw.dy, wingPal);
      } else {
        const effP = actAnchor ? (actAnchor === 'stand' ? 'idle' : actAnchor) : pose;
        const wy = effP === 'sit' ? bodyOy + 6
          : (effP === 'sit_mid' || effP === 'lie_mid') ? bodyOy + 4
          : (actFrame && actAnchor === 'stand') ? Math.round((neckOy + 2 + bodyOy + 2) * 0.5)
          : bodyOy + 2;
        const wx = (effP === 'sit' ? bodyOx + 8
          : effP === 'sit_mid' ? bodyOx + 9
          : effP === 'lie_mid' ? bodyOx + 11
          : effP === 'lie' ? bodyOx + 14
          : effP === 'boop' ? bodyOx + 9
          : effP === 'boop_mid' ? bodyOx + 8
          : (actFrame && actAnchor === 'stand') ? Math.round((neckOx + 6 + bodyOx + 8) * 0.5)
          : bodyOx + 7) + (isStallion ? 1 : 0);
        drawGrid(ctx, WINGS[effectiveWing] || PT_WING_FEATHERED, wx, wy, wingPal);
      }
    }

    // 6. Neck Accessories (Royal peytral, Big Mac yoke, Zecora gold rings, scarf)
    if (hasScarf) {
      drawGrid(ctx, PT_SCARF, neckOx - 1, neckOy + 1, pal);
    }
    if (cfg.neckStyle && cfg.neckStyle !== 'scarf' && NECK_ACCS[cfg.neckStyle]) {
      const na = NECK_ACCS[cfg.neckStyle];
      drawGrid(ctx, na.g, neckOx + (na.dx || 0), neckOy + (na.dy || 0), pal);
    }

    // 7–11. Head Assembly (supports headTurn neck-axis flip + smooth swivel + all 7 official expressions!)
    const drawHeadOx = headOx + (opts.headTurnTrans ? 1 : 0);
    const modEffPose = actAnchor ? (actAnchor === 'stand' ? 'idle' : actAnchor) : pose;
    const modManeClampY = (modEffPose === 'fly' || modEffPose === 'hop') ? (H - 1) : 58;
    const modBackMane = resolveManeLayer(backMane, modEffPose, -5, 1);
    const modFrontMane = resolveManeLayer(frontMane, modEffPose, 0, 0);
    const drawHeadAssembly = (tctx) => {
      if (modBackMane && modBackMane.g && modBackMane.g.length) {
        drawManeGridSafe(tctx, modBackMane.g, drawHeadOx + modBackMane.dx, headOy + modBackMane.dy + maneDy, pal, modManeClampY);
      }

      const baseHead = (isStallion || isZebra) ? HEAD_STALLION : HEAD_BASE;
      const earVis = I.resolveEarVisual ? I.resolveEarVisual(cfg, opts, earFlick) : { mode: 'up', custom: false };
      drawGrid(tctx, (earVis.custom && I.stripHeadEars) ? I.stripHeadEars(baseHead) : baseHead, drawHeadOx, headOy, pal);
      if (earVis.custom && I.drawFarEar) I.drawFarEar(tctx, drawHeadOx, headOy, pal, earVis.mode);
      if (hasZebraStripes) {
        tctx.fillStyle = pal['T'];
        tctx.fillRect(drawHeadOx + 11, headOy + 13, 3, 1);
        tctx.fillRect(drawHeadOx + 10, headOy + 15, 3, 1);
        tctx.fillRect(drawHeadOx + 5, headOy + 6, 2, 1);
      }
      if (isZebra && !earVis.custom) {
        tctx.fillStyle = pal['F'];
        tctx.fillRect(drawHeadOx + 16, headOy + 7, 2, 2);
        tctx.fillStyle = pal['L'];
        tctx.fillRect(drawHeadOx + 16, headOy + 7, 1, 1);
      }

      const activeFacePatch = (actFrame && actFrame.face) ? actFrame.face : (exprActFrame && exprActFrame.face ? exprActFrame.face : null);
      const activeSfx = (actFrame && actFrame.sfx) ? actFrame.sfx : (exprActFrame && exprActFrame.sfx ? exprActFrame.sfx : null);
      if (activeFacePatch) {
        drawGrid(tctx, activeFacePatch.g, drawHeadOx + activeFacePatch.dx, headOy + activeFacePatch.dy, pal);
        if (I.applyMareLashesToActFace) I.applyMareLashesToActFace(tctx, activeFacePatch, drawHeadOx, headOy, pal, cfg, useMareEyes);
        if (cfg.freckles) {
          tctx.fillStyle = pal['T'];
          tctx.fillRect(drawHeadOx + 10, headOy + 12, 1, 1);
          tctx.fillRect(drawHeadOx + 12, headOy + 12, 1, 1);
          tctx.fillRect(drawHeadOx + 11, headOy + 13, 1, 1);
        }
      } else {
        const eyeKey = cfg.eyeStyle || (useMareEyes ? 'mare' : 'classic');
        const eyeSet = EYE_STYLES[eyeKey] || (useMareEyes ? EYE_STYLES.mare : EYE_STYLES.classic);
        const fallbackEyeSet = useMareEyes ? EYE_STYLES.mare : EYE_STYLES.classic;
        const face = resolveFaceExpr(pose, eyeState, exprActFrame ? '' : opts.expr, opts.headTurnTrans);
        const modEyeGrid = eyeSet[face.eyeKey] || fallbackEyeSet[face.eyeKey] || eyeSet.open;
        const shiftedModEyes = (shiftEyeGrid && (opts.eyeLookX || opts.eyeLookY)) ? shiftEyeGrid(modEyeGrid, opts.eyeLookX, opts.eyeLookY) : modEyeGrid;
        drawGrid(tctx, shiftedModEyes, drawHeadOx, headOy + 6, pal);

        if (cfg.freckles) {
          tctx.fillStyle = pal['T'];
          tctx.fillRect(drawHeadOx + 10, headOy + 12, 1, 1);
          tctx.fillRect(drawHeadOx + 12, headOy + 12, 1, 1);
          tctx.fillRect(drawHeadOx + 11, headOy + 13, 1, 1);
        }

        const mouthDy = (exprActFrame && exprActFrame.mouthKey && exprActFrame.mouthDy) ? exprActFrame.mouthDy : 0;
        const mouthGrid = (exprActFrame && exprActFrame.mouthKey && MOUTHS[exprActFrame.mouthKey])
          ? MOUTHS[exprActFrame.mouthKey]
          : ((face.mouthKey && MOUTHS[face.mouthKey])
            ? MOUTHS[face.mouthKey]
            : ((cfg.mouthStyle && MOUTHS[cfg.mouthStyle]) || MOUTHS.smile));
        drawGrid(tctx, mouthGrid, drawHeadOx, headOy + 11 + mouthDy, pal);
      }

      if (I.drawFaceOverlays) I.drawFaceOverlays(tctx, drawHeadOx, headOy, opts, opts.ovFrame || magicFrame || 0, cfg && cfg.coat);
      if (activeSfx) {
        tctx.fillStyle = '#c1eef0';
        for (const p of activeSfx) {
          const sx = drawHeadOx + p[0], sy = headOy + p[1];
          if (sx >= 0 && sy >= 0 && sx < W && sy < H) tctx.fillRect(sx, sy, 1, 1);
        }
      }

      if (cfg.glassesStyle && GLASSES[cfg.glassesStyle]) {
        const gl = GLASSES[cfg.glassesStyle];
        drawGrid(tctx, gl.g, drawHeadOx + (gl.dx || 0), headOy + (gl.dy || 0), pal);
      }

      const activeFrontMane = (earVis.fillHair && modFrontMane && I.adaptFrontManeForEars)
        ? I.adaptFrontManeForEars(cfg.maneStyle || 'breezy', modFrontMane, modBackMane ? modBackMane.g : []) : modFrontMane;
      if (activeFrontMane && activeFrontMane.g && activeFrontMane.g.length) {
        drawManeGridSafe(tctx, activeFrontMane.g, drawHeadOx + activeFrontMane.dx, headOy + activeFrontMane.dy + maneDy, pal, modManeClampY);
        if (HOOKS.afterMane) HOOKS.afterMane(tctx, pal, cfg, drawHeadOx + activeFrontMane.dx, headOy + activeFrontMane.dy + maneDy, magicFrame, activeFrontMane.g, modManeClampY);
      }

      if (earVis.custom && I.drawNearEar) {
        I.drawNearEar(tctx, drawHeadOx, headOy, pal, earVis.mode);
        if (isZebra) {
          const eOffY = (earVis.mode === 'down_low') ? 13 : (earVis.mode === 'down' ? 12 : (earVis.mode === 'half' ? 9 : 7));
          const eOffX = (earVis.mode === 'half') ? 17 : 16;
          tctx.fillStyle = pal['F'];
          tctx.fillRect(drawHeadOx + eOffX, headOy + eOffY, 2, 2);
          tctx.fillStyle = pal['L'];
          tctx.fillRect(drawHeadOx + eOffX, headOy + eOffY, 1, 1);
        }
      }

      if (cfg.hatStyle && HATS[cfg.hatStyle]) {
        const ht = HATS[cfg.hatStyle];
        drawGrid(tctx, ht.g, drawHeadOx + (ht.dx || 0), headOy + (ht.dy || 0) + maneDy, pal);
      }

      const effectiveHorn = cfg.hornStyle !== undefined ? cfg.hornStyle : (isUnicorn ? (isTall ? 'royal' : 'plain') : 'none');
      if (effectiveHorn && effectiveHorn !== 'none') {
        if (isGlow && I.drawOfficialHornMagic) {
          I.drawOfficialHornMagic(tctx, effectiveHorn, drawHeadOx, headOy, magicFrame || 0, pal, cfg);
        } else {
          const hornObj = HORNS[effectiveHorn] || HORNS.plain;
          const hGrid = Array.isArray(hornObj) ? hornObj : hornObj.g;
          const hDx = Array.isArray(hornObj) ? 1 : hornObj.dx;
          const hDy = Array.isArray(hornObj) ? -7 : hornObj.dy;
          if (isGlow) {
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
      const flipAxis = (!actFrame && pose === 'boop') ? (2 * headOx + 21) : ((!actFrame && pose === 'boop_mid') ? (2 * headOx + 20) : (2 * headOx + 19));
      ctx.save();
      ctx.translate(flipAxis, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(hc, 0, 0);
      ctx.restore();
    } else {
      drawHeadAssembly(ctx);
    }

    if (I.drawOverheadOverlays) I.drawOverheadOverlays(ctx, headOx, headOy, opts, opts.ovFrame || magicFrame || 0);
    return c;
  }

  ARCHETYPES.tall_alicorn = (pal, cfg, pose, fr, eye, ear, sh, mf, opts) => renderModifiedPony(pal, cfg, pose, fr, eye, ear, sh, mf, 'tall_alicorn', opts);
  ARCHETYPES.stallion = (pal, cfg, pose, fr, eye, ear, sh, mf, opts) => renderModifiedPony(pal, cfg, pose, fr, eye, ear, sh, mf, 'stallion', opts);
  ARCHETYPES.zebra = (pal, cfg, pose, fr, eye, ear, sh, mf, opts) => renderModifiedPony(pal, cfg, pose, fr, eye, ear, sh, mf, 'zebra', opts);

  // --- B. COMPACT FILLY ARCHETYPE (CMCs, Babs Seed, Diamond Tiara, Silver Spoon & Custom Filly OCs!) ---
  // Rounder, softer baby-filly head (19x18, aligned to HEAD_BASE origin & near-ear crown hy=0..2 so ALL adult & filly manes fit seamlessly with ZERO ear-top holes!)
  const FILLY_HEAD_BASE = [
    '.ddd.........oooo..',
    'dsssd........occco.',
    'dsdzd.oooooo.ococso',
    'dsdzdoccccccococcso',
    'dsdooccccccccooccso',
    'dsoccccccccccococso',
    '.dcccccccccccccccso',
    '.cccccccccccccccsso',
    '.cccccccccccccccsso',
    '.cccccccccccccccsso',
    '.ccccccccccccccsso.',
    '.occcccccccccccsso.',
    'occccccccccccccsso.',
    'occcccccccccccsso..',
    '.occcccccccccsso...',
    '..occcccccccsso....',
    '...oosssssosso.....',
    '.....ooooosso......'
  ];

  const FILLY_SHADOW = [
    '......ggggggggggggggggggg......',
    '..ggggggggggggggggggggggggggg..',
    'ggggggggggggggggggggggggggggggg',
    '..ggggggggggggggggggggggggggg..',
    '......ggggggggggggggggggg......'
  ];
  const FILLY_BODY = [
    '..ooossso............',
    '..occccso...oooo.....',
    '.occcccsoooocccco....',
    'occccccsccccccccco...',
    'occcccccccccccccco...',
    'occcccccccccccccco...',
    '.occcccccccccccco....',
    '.osssccccsccccsso....',
    '..ooosssssooccco.....'
  ];
  const FILLY_SIT = [
    '...ooossso........',
    '..occcccso........',
    '.occcccccso.......',
    'occcccccccso......',
    'occccccccccso.....',
    '.dssocccccccso....',
    '.dssoccoccccso....',
    '.dssoccoccccso....',
    '.dssoccocccsso....',
    '.dddocsossssso....',
    '....oooo.ooooo....'
  ];
  // Balanced 9px filly legs (~1.3x of 7px, grounded cleanly at y = 49..57 right onto the shadow!)
  const FILLY_FN_IDLE = {
    ox: 26, oy: 49, g: [
      '..occso',
      '..occso',
      '.occcso',
      '.occcso',
      '.occcso',
      '.occcso',
      'occcsso',
      'occsso.',
      'oooooo.'
    ]
  };
  const FILLY_HN_IDLE = {
    ox: 37, oy: 49, g: [
      'ccccco.',
      '.occco.',
      '.occcso',
      '.occcso',
      '.occcso',
      '.occcso',
      'occcsso',
      'occssso',
      '.oooooo'
    ]
  };
  const FILLY_FF_IDLE = toFarLeg(FILLY_FN_IDLE);
  const FILLY_HF_IDLE = toFarLeg(FILLY_HN_IDLE);

  const FILLY_FN_TROT = [
    { ox: 22, oy: 48, g: ['....occso', '...occcso', '..occcso.', '..occcso.', '.occcso..', 'occcsso..', 'occsso...', 'oooooo...'] },
    { ox: 24, oy: 49, g: ['..occso', '.occcso', '.occcso', '.occcso', '.occcso', 'occcsso', 'occsso.', 'oooooo.'] },
    FILLY_FN_IDLE,
    { ox: 27, oy: 49, g: ['.occso..', '..occso.', '..occso.', '...occso', '...occso', '...ocsso', '...ooooo'] },
    { ox: 26, oy: 48, g: ['.occso..', '.occso..', '..occso.', '..occsso', '...ooooo'] },
    { ox: 24, oy: 48, g: ['..occso.', '.occcso.', '.occso..', '..occsso', '...ooooo'] }
  ];
  const FILLY_HN_TROT = [
    { ox: 37, oy: 48, g: ['cccso...', '.occso..', '..occso.', '..occcso', '...ocsso', '...ocsso', '....oooo'] },
    { ox: 37, oy: 48, g: ['cccso..', '.occso.', '..occso', '..ocsso', '...oooo'] },
    { ox: 34, oy: 48, g: ['..cccso', '.occcso', 'occcso.', 'occsso.', 'ooooo..'] },
    { ox: 33, oy: 48, g: ['...cccso', '..occso.', '.occso..', 'occsso..', 'ocsso...', 'ooooo...'] },
    FILLY_HN_IDLE,
    { ox: 37, oy: 48, g: ['cccso..', '.occso.', '.occcso', '..occso', '..ocsso', '..ocsso', '...oooo'] }
  ];
  const FILLY_FF_TROT = FILLY_FN_TROT.map(toFarLeg);
  const FILLY_HF_TROT = FILLY_HN_TROT.map(toFarLeg);

  // Dedicated 5-Keyframe Filly Jump Legs — EXACT CONSTANT 9px LEG LENGTH (thigh 4px + shin 5px)!
  const FILLY_HOP_BODY_DY = [1, -2, -5, -2, 1];
  const FILLY_HOP_HEAD_DY = [1, -3, -6, -2, 1];
  const FILLY_HOP5_FN = [
    // f0: Coiled filly crouch (oy=50..57, exact standing bell-flared filly hoof: occcsso -> occsso -> oooooo!)
    { ox: 25, oy: 50, g: ['..occso..', '.occcso..', 'occcso...', 'occccso..', '.occcso..', '.occcsso.', '.occsso..', '.oooooo..'] },
    // f1: Launch — folded foreleg with exact standing bell-flared filly hoof!
    { ox: 23, oy: 49, g: ['...occso..', '..occcso..', '.occcoo...', 'occcso....', '.occcso...', '.occcsso..', '..occsso..', '..oooooo..'] },
    // f2: Apex — TRUE EQUINE AIRBORNE STRETCH with exact standing bell-flared filly hoof!
    { ox: 22, oy: 49, g: ['....occso.', '....occso.', '...occcso.', '...occcso.', '..occcso..', '..occcso..', '.occcsso..', 'occsso....', 'oooooo....'] },
    // f3: Descent — FULL 9px STRAIGHT FORELEG with exact standing bell-flared filly hoof!
    { ox: 24, oy: 49, g: ['..occso.', '..occso.', '.occcso.', '.occcso.', '.occcso.', '.occcso.', 'occcsso.', 'occsso..', 'oooooo..'] },
    // f4: Soft landing cushion (exact standing bell-flared filly hoof on y=57!)
    { ox: 25, oy: 50, g: ['..occso..', '..occso..', '.occcso..', '.occcso..', '.occcso..', '.occcsso.', '.occsso..', '.oooooo..'] }
  ];
  const FILLY_HOP5_HN = [
    // f0: Coiled hind crouch (exact standing filly hind hoof: occcsso -> occssso -> oooooo!)
    { ox: 37, oy: 50, g: ['ccccco..', '.occcso.', '..occcso', '..occcso', '.occcso.', 'occcsso.', 'occssso.', '.oooooo.'] },
    // f1: Powerful hind push-off — FULL 9px EXTENSION with exact standing filly hind hoof!
    { ox: 37, oy: 49, g: ['ccccco....', '.occco....', '..occso...', '..occcso..', '...occcso.', '...occcso.', '...occcsso', '...occssso', '....oooooo'] },
    // f2: Apex — TRUE EQUINE AIRBORNE STRETCH with exact standing filly hind hoof!
    { ox: 37, oy: 49, g: ['ccccco....', '.occco....', '..occso...', '..occcso..', '...occcso.', '...occcso.', '...occcsso', '...occssso', '....oooooo'] },
    // f3: Descent — Relaxed swinging hindleg with exact standing filly hind hoof!
    { ox: 37, oy: 49, g: ['ccccco..', '.occco..', '.occcso.', '..occcso', '..occcso', '..occcso', '.occcsso', '.occssso', '..oooooo'] },
    // f4: Soft landing cushion (exact standing filly hind hoof on y=57!)
    { ox: 37, oy: 50, g: ['ccccco..', '.occcso.', '.occcso.', '..occcso', '..occcso', 'occcsso.', 'occssso.', '.oooooo.'] }
  ];
  const FILLY_HOP5_FF = FILLY_HOP5_FN.map(toFarLeg);
  const FILLY_HOP5_HF = FILLY_HOP5_HN.map(toFarLeg);

  const FILLY_SIT_MID = [
    '..ooossso...........',
    '..occccso...ooo.....',
    '.occcccsooocccco....',
    'occccccscccccccco...',
    'occcccccccccccccco..',
    '.dssoccccccccccccco.',
    '.dssoccocccccccccco.',
    '.dssoccsooccccccccso',
    'dsssoccso.dsocccccso',
    'dssocccso.dsoccccso.',
    'dssocccso.dssocccso.',
    'dssoccsso.dssoccsso.',
    'dddoccsso.dddoccsso.',
    '...oooooo....oooooo.'
  ];
  const FILLY_LIE_MID = [
    '....ooossso...........',
    '...occcccso..oooo.....',
    '..occcccccsoocccco....',
    '..occccccccccccccco...',
    '.ddddosccccccccccco...',
    '.dsssoooocccsoocccco..',
    'dsssocccccccoccccccso.',
    'dssoccccccccoccccccso.',
    'dddocccsssooocccssso..',
    '...oooooo....oooooo...'
  ];
  const FILLY_LIE = [
    '......ooossso............',
    '.....occcccso..oooo......',
    '....occcccccsoocccco.....',
    '....occccccccccccccco....',
    '..ddddoscccccccccccco....',
    '.dsssoooocccsooccccco....',
    'dssocccccccccoccccccso...',
    'dddocccsssoooocccssso....',
    '...oooooo.....oooooo.....'
  ];
  const FILLY_BOOP_MID_FN = {
    ox: 25, oy: 49, g: [
      '..occso.',
      '.occcso.',
      '.occcso.',
      '.occcso.',
      '..occsso',
      '..occsso',
      '...ooooo'
    ]
  };
  const FILLY_BOOP_FN = {
    ox: 25, oy: 48, g: [
      '..occso',
      '.occcso',
      '.occcso',
      '..occsso',
      '...occsso',
      '....oooo.'
    ]
  };

  // Compact tall adult tails proportionally into crisp baby-sized pixel tails with sealed outlines
  // so NO filly tail EVER drags onto or below the ground!
  const _fillyTailCache = new Map();
  function getFillyCompactTail(grid, maxH) {
    if (!grid || !grid.length) return grid;
    const cacheKey = `${maxH}|${grid.join('\n')}`;
    if (_fillyTailCache.has(cacheKey)) return _fillyTailCache.get(cacheKey);

    let minY = 999, maxY = -1, minX = 999, maxX = -1;
    for (let y = 0; y < grid.length; y++) {
      const r = grid[y];
      for (let x = 0; x < r.length; x++) {
        if (r[x] !== '.' && r[x] !== ' ') {
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
        }
      }
    }
    if (maxY < minY) return grid;
    const bh = maxY - minY + 1;
    const bw = maxX - minX + 1;
    if (bh <= maxH) {
      const cropped = [];
      for (let y = minY; y <= maxY; y++) {
        cropped.push((grid[y] || '').slice(minX, maxX + 1));
      }
      _fillyTailCache.set(cacheKey, cropped);
      return cropped;
    }

    const scale = maxH / bh;
    const nh = maxH;
    const nw = Math.max(8, Math.round(bw * Math.max(scale, 0.62)));
    const mat = Array.from({ length: nh }, () => Array(nw).fill('.'));
    for (let ny = 0; ny < nh; ny++) {
      const sy = minY + Math.min(bh - 1, Math.floor((ny + 0.5) * bh / nh));
      const row = grid[sy] || '';
      for (let nx = 0; nx < nw; nx++) {
        const sx = minX + Math.min(bw - 1, Math.floor((nx + 0.5) * bw / nw));
        let ch = row[sx];
        if (!ch || ch === '.' || ch === ' ') {
          // Preserve continuity of thin diagonal tips without thickening silhouettes:
          // fill only if both vertical or both horizontal neighbors in source are non-empty.
          const up = sy > minY ? (grid[sy - 1] || '')[sx] : '.';
          const dn = sy < maxY ? (grid[sy + 1] || '')[sx] : '.';
          const lf = sx > minX ? row[sx - 1] : '.';
          const rt = sx < maxX ? row[sx + 1] : '.';
          if (up && up !== '.' && up !== ' ' && dn && dn !== '.' && dn !== ' ') ch = up;
          else if (lf && lf !== '.' && lf !== ' ' && rt && rt !== '.' && rt !== ' ') ch = lf;
        }
        if (ch && ch !== '.' && ch !== ' ') mat[ny][nx] = ch;
      }
    }
    // Keep only the largest 8-connected component so thin downsampled tips never fragment!
    const visited = Array.from({ length: nh }, () => Array(nw).fill(false));
    let bestComp = [];
    const allComps = [];
    for (let y = 0; y < nh; y++) {
      for (let x = 0; x < nw; x++) {
        if (mat[y][x] === '.' || visited[y][x]) continue;
        const comp = [];
        const q = [[x, y]];
        visited[y][x] = true;
        while (q.length) {
          const [cx, cy] = q.pop();
          comp.push([cx, cy]);
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (!dx && !dy) continue;
              const nx2 = cx + dx, ny2 = cy + dy;
              if (nx2 >= 0 && nx2 < nw && ny2 >= 0 && ny2 < nh && !visited[ny2][nx2] && mat[ny2][nx2] !== '.') {
                visited[ny2][nx2] = true;
                q.push([nx2, ny2]);
              }
            }
          }
        }
        allComps.push(comp);
        if (comp.length > bestComp.length) bestComp = comp;
      }
    }
    if (allComps.length > 1) {
      for (const comp of allComps) {
        if (comp === bestComp) continue;
        for (const [cx, cy] of comp) mat[cy][cx] = '.';
      }
    }
    // Re-seal crisp 1px per-band dark outline around perimeter interior pixels (NEVER scarf 'Q'!)
    const outlineChars = new Set(['O', '9', '8', '~', '_', '&', '^', 'o', 'd', 'K', 'Z', 'U', 'J']);
    const bandOutline = (ch) => {
      if (ch === '2' || ch === '4') return '9';
      if (ch === '6' || ch === '7') return '8';
      if (ch === '!' || ch === '@') return '~';
      if (ch === '#' || ch === '$') return '_';
      if (ch === '%' || ch === '^') return '&';
      if (ch === 'c' || ch === 's') return 'o';
      return 'O';
    };
    const out = mat.map(r => r.slice());
    for (let y = 0; y < nh; y++) {
      for (let x = 0; x < nw; x++) {
        const ch = mat[y][x];
        if (ch === '.' || outlineChars.has(ch)) continue;
        const nTop = y > 0 ? mat[y - 1][x] : '.';
        const nBot = y < nh - 1 ? mat[y + 1][x] : '.';
        const nL = x > 0 ? mat[y][x - 1] : '.';
        const nR = x < nw - 1 ? mat[y][x + 1] : '.';
        if (nTop === '.' || nBot === '.' || nR === '.' || (x === 0 && nL === '.' && y >= nh - 3)) {
          out[y][x] = bandOutline(ch);
        }
      }
    }
    const res = out.map(r => r.join(''));
    _fillyTailCache.set(cacheKey, res);
    return res;
  }

  // Maps official multi-frame action poses cleanly onto Filly / Baby Dragon / Draconequus!
  function mapActionFallback(pose, frameIdx, opts) {
    if (!I.OFFICIAL_ACTIONS || !I.OFFICIAL_ACTIONS[pose] || pose === 'boop') {
      return { pose, frameIdx, opts, headDx: 0, headDy: 0 };
    }
    const f = frameIdx || 0;
    const o = Object.assign({}, opts);
    if (pose === 'boop_sit') return { pose: 'sit', frameIdx: f, opts: Object.assign(o, { expr: o.expr || 'boop' }), headDx: -1, headDy: 0 };
    if (pose === 'boop_lie') return { pose: 'lie', frameIdx: f, opts: Object.assign(o, { expr: o.expr || 'boop' }), headDx: -1, headDy: 0 };
    if (pose === 'boop_fly') return { pose: 'fly', frameIdx: f, opts: Object.assign(o, { expr: o.expr || 'boop' }), headDx: -1, headDy: 0 };
    if (pose === 'kiss') return { pose: 'boop', frameIdx: f, opts: Object.assign(o, { expr: 'boop', blush: true }), headDx: -1, headDy: 0 };
    if (pose === 'kiss_sit') return { pose: 'sit', frameIdx: f, opts: Object.assign(o, { expr: 'boop', blush: true }), headDx: -1, headDy: 0 };
    if (pose === 'kiss_lie') return { pose: 'lie', frameIdx: f, opts: Object.assign(o, { expr: 'boop', blush: true }), headDx: -1, headDy: 0 };
    if (pose === 'kiss_fly') return { pose: 'fly', frameIdx: f, opts: Object.assign(o, { expr: 'boop', blush: true }), headDx: -1, headDy: 0 };
    if (pose === 'dance') return { pose: 'trot', frameIdx: f % 16, opts: Object.assign(o, { expr: o.expr || 'happy' }), headDx: 0, headDy: (f % 4 < 2) ? -1 : 0 };
    if (pose === 'dance_party') return { pose: (f % 8 < 4) ? 'boop' : 'idle', frameIdx: f, opts: Object.assign(o, { expr: o.expr || 'laugh' }), headDx: 0, headDy: (f % 4 < 2) ? -1 : 0 };
    if (pose === 'dance_sit') return { pose: 'sit', frameIdx: f, opts: Object.assign(o, { expr: o.expr || 'happy' }), headDx: (f % 6 < 3) ? -1 : 0, headDy: (f % 4 < 2) ? -1 : 0 };
    if (pose === 'dance_lie') return { pose: 'lie', frameIdx: f, opts: Object.assign(o, { expr: o.expr || 'happy' }), headDx: (f % 6 < 3) ? -1 : 0, headDy: 0 };
    if (pose === 'dance_fly') return { pose: 'fly', frameIdx: f, opts: Object.assign(o, { expr: o.expr || 'happy' }), headDx: 0, headDy: (f % 4 < 2) ? -1 : 0 };
    if (pose === 'applause') return { pose: (f % 6 < 3) ? 'boop_mid' : 'boop', frameIdx: f, opts: Object.assign(o, { expr: o.expr || 'happy' }), headDx: 0, headDy: 0 };
    if (pose === 'sneeze') return { pose: 'idle', frameIdx: f, opts: Object.assign(o, { expr: (f >= 4 && f <= 16) ? 'boop' : 'surprised' }), headDx: (f >= 5 && f <= 12) ? -2 : 1, headDy: (f >= 5 && f <= 12) ? 1 : -1 };
    if (pose === 'yawn') return { pose: 'idle', frameIdx: f, opts: Object.assign(o, { expr: (f >= 2 && f <= 26) ? 'sleep' : '' }), headDx: 0, headDy: (f >= 2 && f <= 22) ? -1 : 0 };
    if (pose === 'laugh_anim') return { pose: 'idle', frameIdx: f, opts: Object.assign(o, { expr: 'laugh' }), headDx: 0, headDy: (f % 2 === 0) ? -1 : 0 };
    if (pose === 'nod') return { pose: 'idle', frameIdx: f, opts: o, headDx: 0, headDy: (f % 8 >= 2 && f % 8 <= 5) ? 1 : 0 };
    if (pose === 'head_shake') return { pose: 'idle', frameIdx: f, opts: o, headDx: [0, -1, -1, 0, 1, 1, 0][f % 7], headDy: 0 };
    if (pose === 'wink' || pose === 'silly_wink') return { pose: 'idle', frameIdx: f, opts: Object.assign(o, { expr: 'happy' }), headDx: 0, headDy: 0 };
    return { pose: 'idle', frameIdx: f, opts: o, headDx: 0, headDy: 0 };
  }

  ARCHETYPES.filly = function (pal, cfg, pose, frameIdx, eyeState, earFlick, includeShadow, magicFrame, opts) {
    const { c, ctx } = makeCanvas(W, H);
    opts = opts || { expr: '', headTurn: false, headTurnTrans: 0 };
    if (cfg && (cfg.cannotFly || cfg.id === 'scootaloo')) {
      if (pose === 'fly') pose = 'idle';
      else if (pose === 'boop_fly') pose = 'boop';
      else if (pose === 'kiss_fly') pose = 'kiss';
      else if (pose === 'dance_fly') pose = 'dance';
    }
    const fb = mapActionFallback(pose, frameIdx, opts);
    pose = fb.pose; frameIdx = fb.frameIdx; opts = fb.opts;
    const isUnicorn = cfg.species === 'unicorn' || cfg.species === 'alicorn';
    const isPegasus = cfg.species === 'pegasus' || cfg.species === 'alicorn';
    const frontMane = FRONT_MANES[cfg.maneStyle] || FRONT_MANES.filly_bob;
    const backMane = BACK_MANES[cfg.maneStyle] || [];
    const underMane = UNDER_BODY_MANES[cfg.maneStyle] || null;
    const tailObj = TAILS[cfg.tailStyle] || TAILS.filly_curl;
    const markGrid = CUTIE_MARKS[cfg.cutieMark] || CUTIE_MARKS.none;

    // Balanced 1.3x filly proportions: bodyOy=41, headOy=24, legs 9px (y=49..57) grounded cleanly on shadow!
    let bodyOx = 25, bodyOy = 41;
    let headOx = 21 + fb.headDx, headOy = 24 + fb.headDy;
    let neckOx = 25, neckOy = 41;
    let tailDx = -2, tailDy = 0, maneDy = 0;

    if (pose === 'idle' || pose === 'happy') {
      // Steady resting stance (ZERO vertical bobbing!)
    } else if (pose === 'trot' || pose === 'walk') {
      const f16 = ((frameIdx || 0) % 16 + 16) % 16;
      const bDy = TROT16_BODY_Y[f16] - 32;
      const hDy = TROT16_HEAD_Y[f16] - 15;
      bodyOy += bDy;
      headOy += hDy;
      neckOy = bodyOy;
      tailDy += (bDy >= 1 ? 1 : (bDy <= -2 ? -1 : 0));
      maneDy = 0;
    } else if (pose === 'fly') {
      const f10 = ((frameIdx || 0) % 10 + 10) % 10;
      const hoverDy = [ -4, -3, -2, -2, -3, -5, -6, -6, -6, -5 ][f10];
      bodyOy += hoverDy;
      headOy += hoverDy;
      neckOy = bodyOy;
      tailDy = (f10 >= 5 && f10 <= 8) ? 1 : 0;
    } else if (pose === 'sit_mid') {
      bodyOx = 25; bodyOy = 44;
      headOx = 22; headOy = 27;
      neckOx = 26; neckOy = 44;
      tailDx = -2; tailDy = 1;
    } else if (pose === 'sit') {
      bodyOx = 25; bodyOy = 47;
      headOx = 22; headOy = 30;
      neckOx = 26; neckOy = 47;
      tailDx = -3; tailDy = 1;
    } else if (pose === 'lie_mid') {
      bodyOx = 23; bodyOy = 48;
      headOx = 22; headOy = 31;
      neckOx = 26; neckOy = 48;
      tailDx = 0; tailDy = 1;
    } else if (pose === 'lie') {
      bodyOx = 21; bodyOy = 49;
      headOx = 22; headOy = 32;
      neckOx = 26; neckOy = 49;
      tailDx = 2; tailDy = 1;
    } else if (pose === 'boop_mid') {
      bodyOx = 24; bodyOy = 41;
      headOx = 20; headOy = 24;
      neckOx = 24; neckOy = 41;
      tailDx = -2; tailDy = 0;
    } else if (pose === 'boop') {
      bodyOx = 23; bodyOy = 41;
      headOx = 18; headOy = 24;
      neckOx = 23; neckOy = 41;
      tailDx = -2; tailDy = 1;
    } else if (pose === 'hop') {
      const hf = ((frameIdx || 0) % 5 + 5) % 5;
      bodyOy += FILLY_HOP_BODY_DY[hf];
      headOy += FILLY_HOP_HEAD_DY[hf];
      neckOy = bodyOy;
      tailDy += (hf === 0 || hf === 4) ? 1 : (hf === 3 ? -1 : 0);
      maneDy = 0;
    }

    if (includeShadow) {
      if (pose === 'fly') {
        const f10 = ((frameIdx || 0) % 10 + 10) % 10;
        drawGrid(ctx, (f10 >= 5 && f10 <= 8) ? SHADOW_FLY_HIGH : SHADOW_FLY_LOW, 18, 55, pal);
      } else if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        if (hf === 2) drawGrid(ctx, SHADOW_FLY_HIGH, 18, 55, pal);
        else if (hf === 1 || hf === 3) drawGrid(ctx, SHADOW_FLY_LOW, 18, 55, pal);
        else drawGrid(ctx, FILLY_SHADOW, 20, 55, pal);
      } else {
        drawGrid(ctx, FILLY_SHADOW, 20, 55, pal);
      }
    }

    // 0b. Lowest sprite layer on filly: behind-body / behind-tail flowing mane (clamped cleanly above filly hooves y=56!)
    if (underMane) {
      drawUnderBodyMane(ctx, pal, cfg, underMane, headOx, headOy, maneDy, pose, null, null, opts, magicFrame, 56);
    }

    // 1. Filly Tail — proportionally compacted & anchored directly to the live filly rump across all poses!
    if (tailObj && ((tailObj.g && tailObj.g.length) || (tailObj.sit && tailObj.sit.length))) {
      const useSitSrc = (pose === 'sit' || pose === 'lie' || pose === 'lie_mid') && tailObj.sit && tailObj.sit.length;
      const srcGrid = useSitSrc ? tailObj.sit : tailObj.g;
      if (srcGrid && srcGrid.length) {
        const isRestPose = (pose === 'sit' || pose === 'lie' || pose === 'lie_mid');
        const maxTailH = isRestPose ? 11 : (pose === 'sit_mid' ? 12 : 15);
        const tailGrid = getFillyCompactTail(srcGrid, maxTailH);
        const th = tailGrid.length;
        const tw = tailGrid[0] ? tailGrid[0].length : 0;
        let tx, ty;
        if (pose === 'sit') {
          tx = Math.min(bodyOx + 11, W - tw);
          ty = Math.min(bodyOy + 3, 57 - th + 1);
        } else if (pose === 'lie') {
          tx = Math.min(bodyOx + 17, W - tw);
          ty = Math.min(bodyOy + 1, 57 - th + 1);
        } else if (pose === 'lie_mid') {
          tx = Math.min(bodyOx + 16, W - tw);
          ty = Math.min(bodyOy + 1, 57 - th + 1);
        } else if (pose === 'sit_mid') {
          tx = Math.min(bodyOx + 14, W - tw);
          ty = Math.min(bodyOy + 1, 56 - th + 1);
        } else {
          tx = Math.min(bodyOx + 13, W - tw);
          const dyAdj = (tailObj.dy || 0) > 0 ? Math.min(2, tailObj.dy) : 0;
          const baseTy = bodyOy - 1 + dyAdj + tailDy;
          const maxBottomY = (pose === 'fly' || pose === 'hop') ? 56 : 55;
          ty = Math.min(baseTy, maxBottomY - th + 1);
        }
        drawGrid(ctx, tailGrid, tx, ty, pal);
      }
    }

    const drawFillyLeg = (legObj, dxShift, dyShift, isFar, isFront) => {
      const lx = legObj.ox + (dxShift || 0);
      const ly = legObj.oy + (dyShift || 0);
      drawGrid(ctx, legObj.g, lx, ly, pal);
      paintLegWithHoofDecor(ctx, legObj.g, lx, ly, pal, cfg, 'filly', isFar, isFront);
    };

    // 2. Far Legs
    if (pose === 'idle' || pose === 'happy') {
      drawFillyLeg(FILLY_FF_IDLE, 0, 0, true, true);
      drawFillyLeg(FILLY_HF_IDLE, 0, 0, true, false);
    } else if (pose === 'fly') {
      const fDy = bodyOy - 41;
      drawFillyLeg(FILLY_FF_TROT[2], 0, fDy - 1, true, true);
      drawFillyLeg(FILLY_HF_TROT[4], 1, fDy - 1, true, false);
    } else if (pose === 'hop') {
      const hf = ((frameIdx || 0) % 5 + 5) % 5;
      const legDy = (hf === 0 || hf === 4) ? 0 : FILLY_HOP_BODY_DY[hf];
      drawFillyLeg(FILLY_HOP5_FF[hf], 0, legDy, true, true);
      drawFillyLeg(FILLY_HOP5_HF[hf], 0, legDy, true, false);
    } else if (pose === 'boop_mid') {
      drawFillyLeg(FILLY_FF_IDLE, -1, 0, true, true);
      drawFillyLeg(FILLY_HF_IDLE, -1, 0, true, false);
    } else if (pose === 'boop') {
      drawFillyLeg(FILLY_FF_IDLE, -2, 0, true, true);
      drawFillyLeg(FILLY_HF_IDLE, -2, 0, true, false);
    } else if (pose === 'trot' || pose === 'walk') {
      const f = Math.floor((((frameIdx || 0) % 16 + 16) % 16) * 6 / 16) % 6;
      const bodyDy = bodyOy - 41;
      drawFillyLeg(FILLY_FF_TROT[(f + 3) % 6], 0, bodyDy, true, true);
      drawFillyLeg(FILLY_HF_TROT[(f + 3) % 6], 0, bodyDy, true, false);
    }

    // 3. Compact Filly Torso
    const drawFillyMark = (bg, mx, my) => {
      if (!markGrid.length) return;
      if (I.drawClippedMark) I.drawClippedMark(ctx, markGrid, mx, my, pal, bg, bodyOx, bodyOy);
      else drawGrid(ctx, markGrid, mx, my, pal);
    };
    if (pose === 'sit_mid') {
      drawGrid(ctx, FILLY_SIT_MID, bodyOx, bodyOy, pal);
      drawFillyMark(FILLY_SIT_MID, bodyOx + 11, bodyOy + 4);
    } else if (pose === 'sit') {
      drawGrid(ctx, FILLY_SIT, bodyOx, bodyOy, pal);
      drawFillyMark(FILLY_SIT, bodyOx + 11, bodyOy + 6);
    } else if (pose === 'lie_mid') {
      drawGrid(ctx, FILLY_LIE_MID, bodyOx, bodyOy, pal);
      drawFillyMark(FILLY_LIE_MID, bodyOx + 12, bodyOy + 4);
    } else if (pose === 'lie') {
      drawGrid(ctx, FILLY_LIE, bodyOx, bodyOy, pal);
      drawFillyMark(FILLY_LIE, bodyOx + 15, bodyOy + 4);
    } else {
      drawGrid(ctx, FILLY_BODY, bodyOx, bodyOy, pal);
      drawFillyMark(FILLY_BODY, bodyOx + 10, bodyOy + 3);
    }

    // 4. Near Legs
    if (pose === 'idle' || pose === 'happy') {
      drawFillyLeg(FILLY_FN_IDLE, 0, 0, false, true);
      drawFillyLeg(FILLY_HN_IDLE, 0, 0, false, false);
    } else if (pose === 'fly') {
      const fDy = bodyOy - 41;
      drawFillyLeg(FILLY_FN_TROT[2], 0, fDy - 1, false, true);
      drawFillyLeg(FILLY_HN_TROT[4], 1, fDy - 1, false, false);
    } else if (pose === 'hop') {
      const hf = ((frameIdx || 0) % 5 + 5) % 5;
      const legDy = (hf === 0 || hf === 4) ? 0 : FILLY_HOP_BODY_DY[hf];
      drawFillyLeg(FILLY_HOP5_FN[hf], 0, legDy, false, true);
      drawFillyLeg(FILLY_HOP5_HN[hf], 0, legDy, false, false);
    } else if (pose === 'boop_mid') {
      drawFillyLeg(FILLY_BOOP_MID_FN, -1, 0, false, true);
      drawFillyLeg(FILLY_HN_IDLE, -1, 0, false, false);
    } else if (pose === 'boop') {
      drawFillyLeg(FILLY_BOOP_FN, -2, 0, false, true);
      drawFillyLeg(FILLY_HN_IDLE, -2, 0, false, false);
    } else if (pose === 'trot' || pose === 'walk') {
      const f = Math.floor((((frameIdx || 0) % 16 + 16) % 16) * 6 / 16) % 6;
      const bodyDy = bodyOy - 41;
      drawFillyLeg(FILLY_FN_TROT[f], 0, bodyDy, false, true);
      drawFillyLeg(FILLY_HN_TROT[f], 0, bodyDy, false, false);
    }

    // 4a. Optional Zebra Coat Pattern Stripes on Filly!
    const fillyZebra = !!cfg.zebraStripes || cfg.coatPattern === 'zebra';
    const fillyGlow = opts.magicOn !== undefined ? opts.magicOn : !!cfg.hornGlow;
    if (fillyZebra) {
      ctx.fillStyle = pal['T'];
      const fz = pose === 'sit'
        ? [[bodyOx + 6, bodyOy + 5, 2, 2], [bodyOx + 9, bodyOy + 8, 2, 2]]
        : pose === 'lie'
        ? [[bodyOx + 10, bodyOy + 4, 2, 3], [bodyOx + 14, bodyOy + 4, 2, 3]]
        : [[bodyOx + 6, bodyOy + 3, 2, 3], [bodyOx + 10, bodyOy + 3, 2, 3], [bodyOx + 4, bodyOy + 5, 2, 2]];
      for (const [sx, sy, sw, sh] of fz) ctx.fillRect(sx, sy, sw, sh);
      if (pose === 'idle' || pose === 'happy') {
        ctx.fillRect(30, 52, 2, 1);
        ctx.fillRect(39, 52, 2, 1);
      }
    }

    // 5. Petite Filly-Proportioned Wings (harmoniously sized & centered inside filly flank — ZERO rump overhang or leg overlap!)
    const fWing = cfg.wingStyle !== undefined ? cfg.wingStyle : (isPegasus ? 'tiny' : 'none');
    if (fWing && fWing !== 'none') {
      let wPal = pal;
      if (cfg.wingColor && cfg.wingColor !== cfg.coat) {
        const wOut = I.makePTOutline(cfg.wingColor, 0.42);
        wPal = Object.assign({}, pal, {
          'c': cfg.wingColor, 's': I.mulHex(cfg.wingColor, 0.80), 'z': I.mulHex(cfg.wingColor, 0.64),
          'o': wOut, 'd': I.mulHex(wOut, 0.80)
        });
      }
      if (pose === 'fly' || (pose === 'hop' && (((frameIdx || 0) % 5 + 5) % 5 === 1 || ((frameIdx || 0) % 5 + 5) % 5 === 2 || opts.wingFlare))) {
        // Petite 10-frame fluttering filly wing flap (also flares joyfully at peak of jump / takeoff & landing!)
        const hf5 = ((frameIdx || 0) % 5 + 5) % 5;
        const f10 = pose === 'fly' ? (((frameIdx || 0) % 10 + 10) % 10) : (hf5 === 2 ? 1 : (hf5 === 3 ? 2 : (hf5 === 1 ? 3 : 4)));
        const FILLY_FLY_UP = [
          '.....oo..',
          '....occo.',
          '...occcso',
          '..occcoo.',
          '.occcso..',
          'occsso...',
          '.oooo....'
        ];
        const FILLY_FLY_HIGH = [
          '....oo...',
          '...occo..',
          '..occcso.',
          '.occcoo..',
          'occcso...',
          'ocssso...',
          '.oooo....'
        ];
        const FILLY_FLY_MID = [
          '...oooo..',
          '.oocccso.',
          'occcooso.',
          '.osssoo..',
          '..oooo...'
        ];
        const FILLY_FLY_DOWN = [
          '..oooo...',
          '.occcso..',
          '.occcsoo.',
          '..occsso.',
          '..osssso.',
          '...osso..',
          '....oo...'
        ];
        if (f10 <= 2 || f10 === 9) {
          drawGrid(ctx, f10 === 1 ? FILLY_FLY_HIGH : FILLY_FLY_UP, bodyOx + 8, bodyOy - 4, wPal);
        } else if (f10 === 3 || f10 === 4 || f10 === 8) {
          drawGrid(ctx, FILLY_FLY_MID, bodyOx + 7, bodyOy + 1, wPal);
        } else {
          drawGrid(ctx, FILLY_FLY_DOWN, bodyOx + 7, bodyOy + 2, wPal);
        }
      } else {
        const FILLY_WINGS = {
          feathered: [
            '...ooo.',
            '.ooccso',
            'occoooo',
            'occsso.',
            '.osso..',
            '..oo...'
          ],
          tiny: [
            '..ooo.',
            '.occso',
            'occsso',
            '.osso.',
            '..oo..'
          ],
          bat: [
            '.....oo.',
            '.ooosco.',
            'occcsco.',
            '.ocssso.',
            '..osso..',
            '...o.o..'
          ],
          royal: [
            '....ooo.',
            '.oooccso',
            'occoooso',
            'occcsoo.',
            '.ossso..',
            '..ooo...'
          ],
          changeling: [
            '..oo.oo.',
            '.ocosco.',
            'occ.cco.',
            '.osssso.',
            '..oo.o..'
          ]
        };
        const fwGrid = FILLY_WINGS[fWing] || FILLY_WINGS.feathered;
        const fwx = bodyOx + (pose === 'lie' ? 9 : (pose === 'lie_mid' ? 7 : (pose === 'sit' ? 6 : 6)));
        const fwy = bodyOy + (pose === 'sit' ? 3 : 1);
        drawGrid(ctx, fwGrid, fwx, fwy, wPal);
      }
    }

    // 6. Neck Accessories (Silver Spoon pearl necklace / scarf)
    if (cfg.scarf || cfg.neckStyle === 'scarf') drawGrid(ctx, PT_SCARF, neckOx - 1, neckOy, pal);
    if (cfg.neckStyle && cfg.neckStyle !== 'scarf' && NECK_ACCS[cfg.neckStyle]) {
      const na = NECK_ACCS[cfg.neckStyle];
      drawGrid(ctx, na.g, neckOx + (na.dx || 0), neckOy + (na.dy || 0), pal);
    }

    // 7–10. Cute Round Baby-Filly Head Assembly (supports headTurn + smooth swivel + animated expressions!)
    const fAnimMap = { sneeze: 1, yawn: 1, wink: 1, silly_wink: 1, chew: 1 };
    const fExprAct = (fAnimMap[opts.expr] && I.OFFICIAL_ACTIONS && I.OFFICIAL_ACTIONS[opts.expr])
      ? I.OFFICIAL_ACTIONS[opts.expr] : null;
    const fExprFrame = fExprAct
      ? fExprAct.frames[fExprAct.seq[((opts.exprFrame || 0) % fExprAct.seq.length + fExprAct.seq.length) % fExprAct.seq.length]]
      : null;
    if (fExprFrame) {
      headOx += (fExprFrame.hx - 20);
      headOy += (fExprFrame.hy - 15);
    }
    const drawHeadOx = headOx + (opts.headTurnTrans ? 1 : 0);
    const fBackMane = resolveManeLayer(backMane, pose, -5, 1);
    const fBaseFrontMane = resolveManeLayer(frontMane, pose, 0, 0);
    const drawFillyHead = (tctx) => {
      if (fBackMane && fBackMane.g && fBackMane.g.length) {
        drawManeGridSafe(tctx, fBackMane.g, drawHeadOx + fBackMane.dx, headOy + fBackMane.dy + maneDy, pal, 56);
      }
      const fEarVis = I.resolveEarVisual ? I.resolveEarVisual(cfg, opts, earFlick) : { mode: 'up', custom: false };
      drawGrid(tctx, (fEarVis.custom && I.stripHeadEars) ? I.stripHeadEars(FILLY_HEAD_BASE) : FILLY_HEAD_BASE, drawHeadOx, headOy, pal);
      if (fEarVis.custom && I.drawFarEar) I.drawFarEar(tctx, drawHeadOx, headOy, pal, fEarVis.mode);
      if (fillyZebra) {
        tctx.fillStyle = pal['T'];
        tctx.fillRect(drawHeadOx + 11, headOy + 13, 3, 1);
        tctx.fillRect(drawHeadOx + 5, headOy + 6, 2, 1);
      }
      if (fExprFrame && fExprFrame.face) {
        drawGrid(tctx, fExprFrame.face.g, drawHeadOx + fExprFrame.face.dx, headOy + fExprFrame.face.dy, pal);
        if (I.applyMareLashesToActFace) I.applyMareLashesToActFace(tctx, fExprFrame.face, drawHeadOx, headOy, pal, cfg, cfg.eyelash !== false);
        if (cfg.freckles) {
          tctx.fillStyle = pal['T'];
          tctx.fillRect(drawHeadOx + 10, headOy + 12, 1, 1);
          tctx.fillRect(drawHeadOx + 12, headOy + 12, 1, 1);
          tctx.fillRect(drawHeadOx + 11, headOy + 13, 1, 1);
        }
      } else {
        const eyeSet = EYE_STYLES[cfg.eyeStyle] || EYE_STYLES.mare;
        const face = resolveFaceExpr(pose, eyeState, fExprFrame ? '' : opts.expr, opts.headTurnTrans);
        const fillyEyeGrid = eyeSet[face.eyeKey] || EYE_STYLES.mare[face.eyeKey] || eyeSet.open;
        const shiftedFillyEyes = (shiftEyeGrid && (opts.eyeLookX || opts.eyeLookY)) ? shiftEyeGrid(fillyEyeGrid, opts.eyeLookX, opts.eyeLookY) : fillyEyeGrid;
        drawGrid(tctx, shiftedFillyEyes, drawHeadOx, headOy + 6, pal);

        if (cfg.freckles) {
          tctx.fillStyle = pal['T'];
          tctx.fillRect(drawHeadOx + 10, headOy + 12, 1, 1);
          tctx.fillRect(drawHeadOx + 12, headOy + 12, 1, 1);
          tctx.fillRect(drawHeadOx + 11, headOy + 13, 1, 1);
        }

        const fMouthDy = (fExprFrame && fExprFrame.mouthKey && fExprFrame.mouthDy) ? fExprFrame.mouthDy : 0;
        const mouthGrid = (fExprFrame && fExprFrame.mouthKey && MOUTHS[fExprFrame.mouthKey])
          ? MOUTHS[fExprFrame.mouthKey]
          : ((face.mouthKey && MOUTHS[face.mouthKey])
            ? MOUTHS[face.mouthKey]
            : (MOUTHS[cfg.mouthStyle] || MOUTHS.smile));
        drawGrid(tctx, mouthGrid, drawHeadOx, headOy + 11 + fMouthDy, pal);
      }

      if (I.drawFaceOverlays) I.drawFaceOverlays(tctx, drawHeadOx, headOy, opts, opts.ovFrame || magicFrame || 0, cfg && cfg.coat);
      if (fExprFrame && fExprFrame.sfx) {
        tctx.fillStyle = '#c1eef0';
        for (const p of fExprFrame.sfx) {
          const sx = drawHeadOx + p[0], sy = headOy + p[1];
          if (sx >= 0 && sy >= 0 && sx < W && sy < H) tctx.fillRect(sx, sy, 1, 1);
        }
      }

      if (cfg.glassesStyle && GLASSES[cfg.glassesStyle]) {
        const gl = GLASSES[cfg.glassesStyle];
        drawGrid(tctx, gl.g, drawHeadOx + (gl.dx || 0), headOy + (gl.dy || 0), pal);
      }

      const fFrontMane = (fEarVis.fillHair && fBaseFrontMane && I.adaptFrontManeForEars)
        ? I.adaptFrontManeForEars(cfg.maneStyle || 'breezy', fBaseFrontMane, fBackMane ? fBackMane.g : []) : fBaseFrontMane;
      if (fFrontMane && fFrontMane.g && fFrontMane.g.length) {
        const fmOx = drawHeadOx + fFrontMane.dx;
        const fmOy = headOy + fFrontMane.dy + maneDy;
        drawManeGridSafe(tctx, fFrontMane.g, fmOx, fmOy, pal, 56);
        if (HOOKS.afterMane) HOOKS.afterMane(tctx, pal, cfg, fmOx, fmOy, magicFrame, fFrontMane.g, 56);
      }

      if (fEarVis.custom && I.drawNearEar) I.drawNearEar(tctx, drawHeadOx, headOy, pal, fEarVis.mode);

      if (cfg.hatStyle && HATS[cfg.hatStyle]) {
        const ht = HATS[cfg.hatStyle];
        drawGrid(tctx, ht.g, drawHeadOx + (ht.dx || 0), headOy + (ht.dy || 0) + maneDy, pal);
      }

      const fHorn = cfg.hornStyle !== undefined ? cfg.hornStyle : (isUnicorn ? 'tiny' : 'none');
      if (fHorn && fHorn !== 'none') {
        if (fillyGlow && I.drawOfficialHornMagic) {
          I.drawOfficialHornMagic(tctx, fHorn, drawHeadOx, headOy, magicFrame || 0, pal, cfg);
        } else {
          const hObj = HORNS[fHorn] || HORNS.tiny;
          const hGrid = Array.isArray(hObj) ? hObj : hObj.g;
          const hDx = Array.isArray(hObj) ? 1 : hObj.dx;
          const hDy = Array.isArray(hObj) ? -5 : hObj.dy;
          if (fillyGlow) {
            drawCustomHornMagic(tctx, hGrid, drawHeadOx + hDx, headOy + hDy, drawHeadOx, headOy, magicFrame || 0, pal);
          } else {
            drawGrid(tctx, hGrid, drawHeadOx + hDx, headOy + hDy, pal);
          }
        }
      }
    };

    if (opts.headTurn) {
      const { c: hc, ctx: hctx } = makeCanvas(W, H);
      drawFillyHead(hctx);
      ctx.save();
      ctx.translate(2 * headOx + 19, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(hc, 0, 0);
      ctx.restore();
    } else {
      drawFillyHead(ctx);
    }

    if (I.drawOverheadOverlays) I.drawOverheadOverlays(ctx, headOx, headOy, opts, opts.ovFrame || magicFrame || 0);
    return c;
  };

  // --- C. SPIKE — SHOW-ACCURATE 1:1 PONY TOWN BABY DRAGON (64x64!) ---
  // Proportioned directly from downsampled official MLP:FiM 3/4 turnaround (25x39, y=19..57):
  // tall 3-blade emerald head crest, big round baby skull, tall vertical-slit emerald eyes,
  // petite snout, 3-pronged chartreuse cheek ear-fin, plump curved segmented tummy flowing into
  // an S-curved spade tail with dorsal green spikes & pale underside, and stout trapezoidal feet!
  const SPIKE_SHADOW = [
    '....ggggggggggggggg....',
    '.ggggggggggggggggggggg.',
    'ggggggggggggggggggggggg',
    '.ggggggggggggggggggggg.',
    '....ggggggggggggggg....'
  ];

  // Tall soaring 3-blade emerald crest + big round baby-dragon head + petite snout + crisp 2-point chartreuse ear-fin (25x23 at ox, oy-1 -> y=18..40)
  const SPIKE_HEAD = [
    '.....OO..................',
    '....OLMO.................',
    '....OLMMO................',
    '....OLMMMO..OO...........',
    '....OLMMMMOOMMO..........',
    '....OMMMMMMOMMMO.........',
    '....OMMMMMMMSSMO.O.......',
    '....oOMMMMMMMSSOMMO......',
    '...ohcoOMMMoOOMSSMO......',
    '..ohcccooOoooocOMSO......',
    '..ohccccccccccsoMO.......',
    '..occccccccccccsoO...DD..',
    '..occccccccccccsoO.DDED..',
    '..occccccccccccsoODHHED..',
    '..occccccccccccsoDHHHDD..',
    '.ohccccccccccccsoDHHED...',
    'ohcccccccccccccsoDHHHDD..',
    'occccccccccccccsoDDHHED..',
    '.occcccccccccccso..DDD...',
    '..oocccccccccsso.........',
    '....oocccccccso..........',
    '......ooooooo............'
  ];

  // Big expressive show-accurate 3/4 baby-dragon eyes with vertical emerald slit pupils (16x6 at ox, oy + 11 -> y=30..35)
  const SPIKE_EYES = {
    open: [
      '...BB....BBBB...',
      '..BWWB..BWWWWB..',
      '..BWiW..BIiWWB..',
      '..BWiI..BIiIWB..',
      '..BWII..BIIIWB..',
      '...WW....WWWW...'
    ],
    half: [
      '................',
      '..BBBB..BBBBBB..',
      '..BWiW..BIiWWB..',
      '..BWiI..BIiIWB..',
      '..BWII..BIIIWB..',
      '...WW....WWWW...'
    ],
    happy: [
      '................',
      '...BB....BBBB...',
      '..B..B..B....B..',
      '..B..B..B....B..',
      '................',
      '................'
    ],
    laugh: [
      '................',
      '...BB....BBBB...',
      '..B..B..B....B..',
      '..B..B..B....B..',
      '................',
      '................'
    ],
    blink: [
      '................',
      '................',
      '................',
      '..B..B..B....B..',
      '...BB....BBBB...',
      '................'
    ],
    sleep: [
      '................',
      '................',
      '................',
      '..B..B..B....B..',
      '...BB....BBBB...',
      '................'
    ],
    boop: [
      '................',
      '................',
      '................',
      '..B..B..B....B..',
      '...BB....BBBB...',
      '................'
    ],
    angry: [
      '................',
      '..BBB....BBBB...',
      '..BWBB..BBIWWB..',
      '..BWiB..BIiIWB..',
      '..BWII..BIIIWB..',
      '...WW....WWWW...'
    ],
    sad: [
      '....BB..BBB.....',
      '...BWB..BWWWB...',
      '..BWiW..BIiWWB..',
      '..BWiI..BIiIWB..',
      '..BWII..BIIIWB..',
      '...WW....WWWW...'
    ],
    surprised: [
      '...BB....BBBB...',
      '..BWWB..BWWWWB..',
      '..BWiB..BWiWWB..',
      '..BWiB..BWiWWB..',
      '..BWWB..BWWWWB..',
      '...WW....WWWW...'
    ],
    sleepy: [
      '................',
      '..BBBB..BBBBBB..',
      '..BWiI..BIiWWB..',
      '..BWII..BIIIWB..',
      '...WW....WWWW...',
      '................'
    ]
  };

  // Compact pear-shaped toddler torso + curved segmented belly + dorsal green spikes + graceful S-curved spade tail with crisp pale underside (28x14 at ox, oy + 20 -> y=39..52)
  const SPIKE_BODY = [
    '......oZFFFZcco.............',
    '.....oZfffffZcco............',
    '....dZFFFFFFZccso.OO.OO.....',
    '....dZffffffZcccsoOMOMMO..oo',
    '...oZFFFFFFFZccccsoOOMOO.ohco',
    '...oZfffffffZcccccsoooooohcco',
    '...oZFFFFFFFZcccccccccchcccco',
    '...oZfffffffZcccccccccscccsso',
    '....oZFFFFFFZccccccssZFFFsoo.',
    '....oZffffffZccccsZFFFFZoo...',
    '.....oZFFFFFZcccsZfffZZ......',
    '......oZffffZcccsZZZo........',
    '.......ooZZZccccsso..........',
    '.........oossssooo...........'
  ];

  // Slender purple baby-dragon near arm with tiny 3-claw hand (7x8 at ox + 9, oy + 22 -> y=41..48)
  // Cute arms resting naturally by tummy — OPEN at shoulder, CLOSED cleanly at clawed paw!
  const SPIKE_ARM = [
    '..cc...',
    '.ohcc..',
    '.occco.',
    '.occso.',
    '.occco.',
    'ooccco.',
    '.occco.',
    '..ooo..'
  ];

  // Playful extended boop arm reaching forward-left (closed paw on left, open shoulder on right!)
  const SPIKE_ARM_BOOP = [
    '.oo......',
    'ohcoo....',
    'occccoo..',
    '.ooccccc.',
    '...ooocc.',
    '.....oo..'
  ];

  // Stout trapezoidal baby-dragon legs & flat feet grounded directly under tummy (6 frames, 15x7 at ox + 5, oy + 32 -> y=51..57!)
  const SPIKE_FEET_FRAMES = [
    // Frame 0: Idle / show-accurate balanced stance (far foot y=56, near foot y=57!)
    [
      '..dssd..occo...',
      '..dssd.occco...',
      '..dssd.occcso..',
      '.dssssdocccso..',
      '.dssssdohccsso.',
      '..dddd.occcsso.',
      '........oooooo.'
    ],
    // Frame 1: Step forward-left
    [
      '.dssd....occo..',
      '.dssd...occco..',
      '.dssd...occcso.',
      'dssssd..occcso.',
      'dssssd..ohccsso',
      '.dddd...occcsso',
      '.........oooooo'
    ],
    // Frame 2: Mid waddle
    [
      '..dssd.occo....',
      '..dssd.occco...',
      '..dssd.occcso..',
      '.dssssdocccso..',
      '.dssssdohccsso.',
      '..dddd.occcsso.',
      '........oooooo.'
    ],
    // Frame 3: Step forward-right
    [
      '...dssd.occo...',
      '...dssd.occco..',
      '..dssssdocccso.',
      '..dssssdohccsso',
      '...dddd.occcsso',
      '........oooooo.',
      '...............'
    ],
    // Frame 4: Rear push
    [
      '.dssd...occo...',
      '.dssd..occco...',
      '.dssd..occcso..',
      'dssssd.occcso..',
      'dssssd.ohccsso.',
      '.dddd..occcsso.',
      '........oooooo.'
    ],
    // Frame 5: Recovery
    [
      '..dssd..occo...',
      '..dssd.occco...',
      '..dssd.occcso..',
      '.dssssdocccso..',
      '.dssssdohccsso.',
      '..dddd.occcsso.',
      '........oooooo.'
    ]
  ];

  const SPIKE_FEET_SIT_MID = [
    '..dssd..occo...',
    '.dssssdoccco...',
    '.dssssdohccsso.',
    '..dddd.occcsso.',
    '........oooooo.'
  ];

  // Cute seated baby dragon: round bottom on ground + both legs kicked forward-left showing paws!
  const SPIKE_FEET_SIT = [
    '.dddd..oooo....',
    'dssssdohccco...',
    'dssssdoccccco..',
    '.dddd.ohccccco.',
    '.......ooooooo.'
  ];

  // Cozy curled/reclining baby-dragon lying body (29x11 at ox + 2, oy + 23 -> grounded on y=57!)
  const SPIKE_BODY_LIE = [
    '..........OO.OO.OO...........',
    '........oOMOMMOMMOO......oo..',
    '......oohccccccccsoooo..ohco.',
    '....oohccccccccccccccsoohccco',
    '...oZFFFFZccccccccccccccccccso',
    '..oZfffffZcccccccccccsssccsso',
    '..oZFFFFFZccccccccccsZFFFFoo.',
    '..ooZZZZZcccccccccsZfffZZo...',
    '..dsssssohcccoooosssZZoo.....',
    '...dddd.occccooooooooo.......',
    '.........ooooo...............'
  ];

  // Dedicated 5-Keyframe Spike Baby-Dragon Jump Feet — EXACT CONSTANT 7px LEG LENGTH (NEVER shrunk!)
  const SPIKE_HOP_OY = [1, -2, -5, -2, 1];
  const SPIKE_FEET_HOP5 = [
    // f0: Knee-bent squat on y=57 (6 rows tall + outward knee flex = exact 7px leg length!)
    [
      '..dssd..occo...',
      '.dssssdoccco...',
      'dsssssdohccso..',
      '.dssssdohccsso.',
      '..dddd.occcsso.',
      '........oooooo.'
    ],
    // f1: Energetic upward takeoff (far leg bent forward 4+3=7px, near leg pushing full 7px straight down!)
    [
      '..dssd...occo..',
      '.dssssd..occco.',
      'dsssssd..occcso',
      '.ddddd...occcso',
      '........ohccsso',
      '........occcsso',
      '.........oooooo'
    ],
    // f2: Joyful midair apex — FULL 7px STRAIGHT EXTENDED BABY-DRAGON FEET stretching downward in midair!
    [
      '..dssd..occo...',
      '.dssssdoccco...',
      '.dssssdohccso..',
      '.dssssdohccso..',
      '..dssd.ohccsso.',
      '..dddd..occsso.',
      '........oooooo.'
    ],
    // f3: Reaching full 7px straight down preparing to land!
    [
      '..dssd..occo...',
      '..dssd.occco...',
      '..dssd.occcso..',
      '.dssssdocccso..',
      '.dssssdohccsso.',
      '..dddd.occcsso.',
      '........oooooo.'
    ],
    // f4: Soft knee-flex landing cushion on y=57 (exact 7px leg length!)
    [
      '..dssd..occo...',
      '.dssssdoccco...',
      'dsssssdohccso..',
      '.dssssdohccsso.',
      '..dddd.occcsso.',
      '........oooooo.'
    ]
  ];
  const SPIKE_ARM_HOP_UP = [
    'oo.......',
    'ohco.....',
    '.occoo...',
    '..occco..',
    '...ooccc.',
    '.....ooc.'
  ];

  ARCHETYPES.baby_dragon = function (pal, cfg, pose, frameIdx, eyeState, earFlick, includeShadow, magicFrame, opts) {
    const { c, ctx } = makeCanvas(W, H);
    opts = opts || { expr: '', headTurn: false, headTurnTrans: 0 };
    const fb = mapActionFallback(pose, frameIdx, opts);
    pose = fb.pose; frameIdx = fb.frameIdx; opts = fb.opts;
    const coat = cfg.coat || '#c290c6';
    const mane = cfg.mane || '#50c356';
    const fin = cfg.hatColor || '#b8e65c';
    const eye = cfg.eye || '#3cb844';
    const spikePal = Object.assign({}, pal, {
      'h': I.mixHex(coat, '#ffffff', 0.24),
      'L': I.mixHex(mane, '#ffffff', 0.34),
      'H': fin,
      'E': I.mixHex(fin, '#ffffff', 0.40),
      'D': cfg.hatOutline || I.makePTOutline(fin, 0.46),
      'I': eye,
      'i': I.mulHex(eye, 0.38),
      'f': I.mulHex(cfg.outfitColor || '#d5ebad', 0.78),
      'Z': cfg.outfitOutline || I.makePTOutline(cfg.outfitColor || '#d5ebad', 0.48)
    });

    let ox = 20, oy = 19;
    let headDx = 0, headDy = 0, footFrame = 0, armDy = 0;

    if (pose === 'idle' || pose === 'happy') {
      // Steady resting stance (ZERO vertical bobbing!)
    } else if (pose === 'trot' || pose === 'walk') {
      const f = frameIdx % 6;
      footFrame = f;
      oy += (f % 2 === 0 ? -1 : 0);
      headDy = (f === 2 || f === 5) ? 1 : 0;
      armDy = (f % 2 === 1) ? 1 : 0;
    } else if (pose === 'sit_mid') {
      oy += 2;
    } else if (pose === 'sit') {
      oy += 4;
    } else if (pose === 'lie_mid') {
      oy += 6;
      headDx = -1;
    } else if (pose === 'lie') {
      oy += 8;
      headDx = -2;
    } else if (pose === 'hop') {
      const hf = ((frameIdx || 0) % 5 + 5) % 5;
      oy += SPIKE_HOP_OY[hf];
      headDy = (hf === 0 || hf === 4) ? 1 : (hf === 2 ? -1 : 0);
      armDy = (hf === 1 || hf === 2) ? -3 : (hf === 0 || hf === 4 ? 1 : -1);
    } else if (pose === 'boop_mid') {
      headDx = -1;
      armDy = -1;
    } else if (pose === 'boop') {
      headDx = -1;
      armDy = -2;
    }

    if (includeShadow) {
      if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        if (hf === 2) drawGrid(ctx, SHADOW_FLY_HIGH, 18, 54, spikePal);
        else if (hf === 1 || hf === 3) drawGrid(ctx, SHADOW_FLY_LOW, 18, 54, spikePal);
        else drawGrid(ctx, SPIKE_SHADOW, 20, 54, spikePal);
      } else {
        drawGrid(ctx, SPIKE_SHADOW, pose === 'lie' ? 22 : 20, 54, spikePal);
      }
    }

    if (pose === 'lie') {
      // Cozy curled reclining baby-dragon body grounded smoothly at y=57!
      drawGrid(ctx, SPIKE_BODY_LIE, ox + 1, oy + 19, spikePal);
    } else {
      // 1. Stout Trapezoidal Baby-Dragon Feet / Legs (all anchored flush to y=57!)
      if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        drawGrid(ctx, SPIKE_FEET_HOP5[hf], ox + 5, oy + 32, spikePal);
      } else if (pose === 'sit_mid') {
        drawGrid(ctx, SPIKE_FEET_SIT_MID, ox + 5, oy + 32, spikePal);
      } else if (pose === 'sit') {
        drawGrid(ctx, SPIKE_FEET_SIT, ox + 2, oy + 30, spikePal);
      } else if (pose === 'lie_mid') {
        drawGrid(ctx, SPIKE_FEET_SIT, ox + 2, oy + 28, spikePal);
      } else {
        drawGrid(ctx, SPIKE_FEET_FRAMES[footFrame], ox + 5, oy + 32, spikePal);
      }

      // 2. Plump Pear-Shaped Torso + Segmented Belly + Dorsal Spikes + S-Curved Spade Tail
      drawGrid(ctx, SPIKE_BODY, ox, oy + 20, spikePal);

      // 3. Slender Clawed Purple Arm (cheers upward on hop launch/apex, reaches forward on boop!)
      if (pose === 'hop' && (((frameIdx || 0) % 5 + 5) % 5 === 1 || ((frameIdx || 0) % 5 + 5) % 5 === 2)) {
        drawGrid(ctx, SPIKE_ARM_HOP_UP, ox + 4, oy + 20, spikePal);
      } else if (pose === 'boop') {
        drawGrid(ctx, SPIKE_ARM_BOOP, ox + 3, oy + 22 + armDy, spikePal);
      } else if (pose === 'boop_mid') {
        drawGrid(ctx, SPIKE_ARM_BOOP, ox + 5, oy + 22 + armDy, spikePal);
      } else {
        drawGrid(ctx, SPIKE_ARM, ox + 9, oy + 22 + armDy, spikePal);
      }
    }

    // 4–6. Show-Accurate Baby Dragon Head + Vertical-Slit Eyes + Expressive Mouth (supports headTurn & all 7 expressions!)
    const face = resolveFaceExpr(pose, eyeState, opts.expr, opts.headTurnTrans);
    const htx = opts.headTurnTrans ? 1 : 0;
    const drawSpikeHead = (tctx) => {
      const hdx = headDx + htx;
      drawGrid(tctx, SPIKE_HEAD, ox + hdx, oy - 1 + headDy, spikePal);
      const eKey = SPIKE_EYES[face.eyeKey] ? face.eyeKey : 'open';
      const spikeEyeGrid = SPIKE_EYES[eKey];
      const shiftedSpikeEyes = (shiftEyeGrid && (opts.eyeLookX || opts.eyeLookY)) ? shiftEyeGrid(spikeEyeGrid, opts.eyeLookX, opts.eyeLookY) : spikeEyeGrid;
      drawGrid(tctx, shiftedSpikeEyes, ox + hdx, oy + 11 + headDy, spikePal);

      // Cute tiny dragon nostril + show-accurate mouth!
      tctx.fillStyle = spikePal['o'];
      tctx.fillRect(ox + 2 + hdx, oy + 17 + headDy, 1, 1);
      if (opts.expr === 'chew') {
        const cPhase = ((opts.exprFrame || 0) % 4 + 4) % 4;
        if (cPhase === 1) {
          tctx.fillStyle = spikePal['o'];
          tctx.fillRect(ox + 3 + hdx, oy + 18 + headDy, 4, 1);
          tctx.fillStyle = spikePal['a'] || '#7a2048';
          tctx.fillRect(ox + 4 + hdx, oy + 19 + headDy, 2, 2);
          tctx.fillStyle = spikePal['A'] || '#f07898';
          tctx.fillRect(ox + 5 + hdx, oy + 20 + headDy, 1, 1);
        } else if (cPhase === 3) {
          tctx.fillStyle = spikePal['o'];
          tctx.fillRect(ox + 4 + hdx, oy + 18 + headDy, 2, 1);
          tctx.fillStyle = spikePal['a'] || '#7a2048';
          tctx.fillRect(ox + 4 + hdx, oy + 19 + headDy, 2, 1);
        } else {
          tctx.fillRect(ox + 3 + hdx, oy + 18 + headDy, 1, 1);
          tctx.fillRect(ox + 4 + hdx, oy + 19 + headDy, 2, 1);
          tctx.fillRect(ox + 6 + hdx, oy + 18 + headDy, 1, 1);
        }
      } else if (face.mouthKey === 'laugh') {
        tctx.fillStyle = spikePal['o'];
        tctx.fillRect(ox + 3 + hdx, oy + 18 + headDy, 4, 1);
        tctx.fillStyle = spikePal['a'] || '#7a2048';
        tctx.fillRect(ox + 4 + hdx, oy + 19 + headDy, 3, 2);
        tctx.fillStyle = '#ffffff'; // Cute tiny white baby-dragon fang!
        tctx.fillRect(ox + 4 + hdx, oy + 19 + headDy, 1, 1);
        tctx.fillStyle = spikePal['A'] || '#f07898';
        tctx.fillRect(ox + 5 + hdx, oy + 20 + headDy, 2, 1);
      } else if (face.mouthKey === 'boop') {
        tctx.fillRect(ox + 4 + hdx, oy + 18 + headDy, 2, 1);
      } else if (face.mouthKey === 'angry' || face.mouthKey === 'neutral') {
        tctx.fillRect(ox + 3 + hdx, oy + 18 + headDy, 4, 1);
      } else if (face.mouthKey === 'sad') {
        tctx.fillRect(ox + 3 + hdx, oy + 19 + headDy, 3, 1);
        tctx.fillRect(ox + 6 + hdx, oy + 20 + headDy, 1, 1);
      } else if (face.mouthKey === 'surprised') {
        tctx.fillRect(ox + 4 + hdx, oy + 18 + headDy, 2, 1);
        tctx.fillRect(ox + 4 + hdx, oy + 19 + headDy, 2, 1);
      } else {
        // Sweet curved baby-dragon smile right under the snout!
        tctx.fillRect(ox + 3 + hdx, oy + 18 + headDy, 1, 1);
        tctx.fillRect(ox + 4 + hdx, oy + 19 + headDy, 2, 1);
        tctx.fillRect(ox + 6 + hdx, oy + 18 + headDy, 1, 1);
      }
      // Subtle rosy blush on happy/laugh/boop OR official expression overlays (blush/tears/cry)!
      if (face.mouthKey === 'laugh' || opts.expr === 'happy' || pose === 'boop' || opts.blush) {
        tctx.fillStyle = opts.blush ? '#ff89ae' : spikePal['b'];
        tctx.fillRect(ox + 12 + hdx, oy + 18 + headDy, 2, 1);
        tctx.fillRect(ox + 2 + hdx, oy + 18 + headDy, 1, 1);
      }
      if (I.drawFaceOverlays && (opts.tears || opts.cry)) {
        I.drawFaceOverlays(tctx, ox + hdx + 1, oy + 5 + headDy, { tears: opts.tears, cry: opts.cry }, opts.ovFrame || magicFrame || 0, cfg && cfg.coat);
      }
    };

    if (opts.headTurn) {
      const { c: hc, ctx: hctx } = makeCanvas(W, H);
      drawSpikeHead(hctx);
      ctx.save();
      ctx.translate(2 * (ox + 9 + headDx) + 2, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(hc, 0, 0);
      ctx.restore();
    } else {
      drawSpikeHead(ctx);
    }
    if (I.drawOverheadOverlays) I.drawOverheadOverlays(ctx, ox + headDx + 1, oy + 5 + headDy, opts, opts.ovFrame || magicFrame || 0);

    // Animated Pony Town sleep Zzz floating above crest when sleeping!
    if (opts.expr === 'sleep') {
      const zf = Math.floor((magicFrame || 0) / 3) % 4;
      const zx = ox + 3 - zf, zy = Math.max(1, oy - 4 - zf);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(zx, zy, 3, 1);
      ctx.fillRect(zx + 1, zy + 1, 1, 1);
      ctx.fillRect(zx, zy + 2, 3, 1);
    }

    return c;
  };

  // --- D. DISCORD — TALL CANONICAL CHIMERA DRACONEQUUS (MLP:FiM 1:1 Pony Town 64x64!) ---
  // Canonically taller than adult ponies & Princess Celestia (56px tall: y = 2..57 on 64x64)!
  // Dedicated canonical hex palette for every iconic mismatched draconequus part.
  const DISCORD_PAL = {
    'I': '#d4cfb9', 'h': '#b8b29d', 's': '#8f8974', 'o': '#474437', // Taupe horse-dragon head + highlight
    'C': '#875952', 'c': '#6d4540', 'd': '#4e2d29', 'k': '#241412', // Sinuous brown serpentine body
    'm': '#2d2d32', 'M': '#0d0d10',                                 // Black jagged mane
    'W': '#ffffff', 'w': '#cdc7b6',                                 // White bushy brows, goatee & fluffy tail tuft
    'f': '#fffbd6',                                                 // Ivory snaggletooth fang
    'Y': '#f5eb42', 'R': '#d92b30', 'B': '#000000',                 // Yellow sclera + mismatched red pupils!
    'a': '#f5f0ce', 'A': '#877d4f',                                 // Multi-tined deer antler
    'u': '#c7f4f2', 'U': '#3f738f',                                 // Curved pale-blue goat horn
    'P': '#f0d87d', 'p': '#7d6812',                                 // Golden lion paw
    'E': '#f2e641', 'e': '#7a610c',                                 // Yellow eagle talon claw
    'b': '#22b2e6', 'D': '#0c5c7a',                                 // Sky-blue feathered pegasus wing
    'v': '#6b6899', 'V': '#2b2847',                                 // Purple scalloped bat wing
    'G': '#c9a155', 'H': '#594026',                                 // Shaggy goat leg & dark cloven hoof
    'L': '#6cc962', 'l': '#bdf09e', 'q': '#266620',                 // Emerald scaly dragon leg & toes
    'T': '#b84848', 't': '#541b1b', 'n': '#f0b3d6',                 // Crimson snake tail + pastel pink belly
    'g': 'rgba(130, 146, 168, 0.45)'
  };

  // Tall 48x56 canonical MLP:FiM Discord sprite (drawn at ox=9, oy=2 => spans y=2..57 right onto ground shadow!)
  const DISCORD_SPRITE = [
    '..........AA...AA..........UUUU.................',
    '.........AaA..AaA........UUuuuUU................',
    '.......AAaA...AaA..AA...UuuUUuuU................',
    '......AaAaA...AaA.AaA..UuuuU..UU................',
    '.......AAaAaAAaAaAaA..UuuUU.....................',
    '..........AAaAaAaAA..UuuuU......................',
    '............AAaAA...UuuUU.......................',
    '............oAAooUUUuuuUMM......................',
    '..........ooWWWWooWWWWooMmM.....................',
    '.........oWWWWWooWWWWWoMMmmM....................',
    '........oBYYYBo.oBYYYBoMmmMM....................',
    '.......oBBRRYBo.oBYYRBoMmmM.....................',
    '.......oBBRRYBo.oBYYRBoMMmmM....................',
    '.....ooohBYYYBo.oBYYYBoMmmM.....................',
    '...ooIIIIhhhhhhhIIhhhsoMMmM.....................',
    '..oIIhhhhhhhhhhhhhhhhsoMmM......................',
    '.oIhhoohhhhhhhhhhhhhhsoMMmM.....................',
    '.ohhhhhhhhhhhhhhsshhhsoMmM......................',
    '..ohhhhhhhooohhhsshssoMMmM......................',
    '...ooohhhfhhhoohsssoooMmM.......................',
    '......oooffoWWWWWWookkMmM.......................',
    '.........ooWWWWWWookCckMMmM.....................',
    '..........oWWWWWookCcckMmM....VVVVV.............',
    '...........oWWWoo.kCcckMMmM..VvvvvvV............',
    '............ooo..okCcckMmM..VvvvvvvvV...........',
    '................okCccckMMmMVvvvvvvvvV...........',
    '...........pppppokCccckMmMVvvVVvvVvvV...........',
    '.........ppPPPPPpkCccckMMmVV..VV..VV............',
    '........pPPPPPPPpkCccckMmM..DDDDDDD.............',
    '........pPPpPPPppkCccckMMmMDbbbbbbbD............',
    '.........ppp..ppokCccckMmMDbbbbbbbbbD...........',
    '.................okCcckMMmDbbbbbbbbD............',
    '.................okCccckMmMDbbbbbbbD............',
    '...........eeeeeokCcccckMMm.DDbbbDD.............',
    '.........eeEEEEEekCcccckMm...DDDDD..............',
    '........eEEeeEEEekCcccckM.......................',
    '.........ee..ee..okCcccdk.......................',
    '..................okCcccdk......................',
    '...................okCcccdk................WWW..',
    '...................okCcccdk...............WWWWW.',
    '....................okCcccdk.............WWWWWWW',
    '....................okCccccktt..........wWWWWWWW',
    '....................okCcccckTTtt.......twwWWWWW.',
    '...................ooGGkqqqccTTTtt....tTTtwwww..',
    '..................oGGGkoqLLqckTTTTtt.tTTnTt.....',
    '.................oGGGk.oqLLLqktTTTTttTTnnTt.....',
    '.................oGGk..oqLllLqttTTTTTTnnTTt.....',
    '................oGGk...oqLLlLqq.tTTnnnnnTTt.....',
    '................oGGk...oqLLLLq...tTTnnnTTt......',
    '................oGGk....oqLLLq....ttTTTTt.......',
    '...............oGGGk....oqLLq.......tttt........',
    '...............oHHHk....oqLLq...................',
    '...............oHHHk...oqLLLq...................',
    '...............oHHHk..oqLLlLLq..................',
    '...............oHHHk..oqLLLLLq..................',
    '................ooo....qqqqqq...................'
  ];

  const DISCORD_CALM_MOUTH = [
    'ooooooo',
    'hhhhhhhh',
    '..oo....'
  ];

  // Wider ground shadow for tall serpentine Discord
  const DISCORD_SHADOW = [
    '......gggggggggggggggggggggggggggg......',
    '...gggggggggggggggggggggggggggggggggg...',
    '.gggggggggggggggggggggggggggggggggggggg.',
    '...gggggggggggggggggggggggggggggggggg...',
    '......gggggggggggggggggggggggggggg......'
  ];

  ARCHETYPES.draconequus = function (pal, cfg, pose, frameIdx, eyeState, earFlick, includeShadow, magicFrame, opts) {
    const { c, ctx } = makeCanvas(W, H);
    opts = opts || { expr: '', headTurn: false, headTurnTrans: 0 };
    const fb = mapActionFallback(pose, frameIdx, opts);
    pose = fb.pose; frameIdx = fb.frameIdx; opts = fb.opts;
    let ox = 9 + fb.headDx, oy = 2 + fb.headDy;
    if (pose === 'idle' || pose === 'happy') {
      // Steady tall majestic stance (ZERO vertical bobbing!)
    } else if (pose === 'trot' || pose === 'walk') {
      const f = frameIdx % 6;
      oy += [0, -1, -2, -1, 0, -1][f];
      ox += [0, 0, 1, 0, -1, 0][f];
    } else if (pose === 'sit_mid') {
      oy += 2;
    } else if (pose === 'sit') {
      oy += 4;
    } else if (pose === 'lie_mid') {
      oy += 5;
    } else if (pose === 'lie') {
      oy += 6;
    } else if (pose === 'hop') {
      const hf = ((frameIdx || 0) % 5 + 5) % 5;
      // 5-keyframe chaotic Discord spring-leap: 0:Squat -> 1:Launch -> 2:Levitating Apex -> 3:Glide -> 4:Land!
      oy += [2, -1, -2, -1, 1][hf];
      ox += [0, -1, 0, 1, 0][hf];
    } else if (pose === 'fly') {
      const f10 = ((frameIdx || 0) % 10 + 10) % 10;
      oy -= [1, 1, 0, 0, 1, 2, 2, 2, 2, 1][f10];
    } else if (pose === 'boop_mid') {
      ox -= 1;
    } else if (pose === 'boop') {
      ox -= 2;
    }

    if (includeShadow) {
      if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        if (hf === 2) drawGrid(ctx, SHADOW_FLY_HIGH, 17, 55, DISCORD_PAL);
        else if (hf === 1 || hf === 3) drawGrid(ctx, SHADOW_FLY_LOW, 17, 55, DISCORD_PAL);
        else drawGrid(ctx, DISCORD_SHADOW, 12, 55, DISCORD_PAL);
      } else {
        drawGrid(ctx, DISCORD_SHADOW, 12, 55, DISCORD_PAL);
      }
    }

    const htx = opts.headTurnTrans ? 1 : 0;
    const paintDiscordFace = (tctx, headOx) => {
      const face = resolveFaceExpr(pose, eyeState, opts.expr, opts.headTurnTrans);
      const ek = face.eyeKey;
      if (ek === 'half') {
        tctx.fillStyle = DISCORD_PAL['h'];
        tctx.fillRect(headOx + 8, oy + 10, 7, 1);
        tctx.fillRect(headOx + 16, oy + 10, 7, 1);
        tctx.fillStyle = '#000000';
        tctx.fillRect(headOx + 8, oy + 11, 7, 1);
        tctx.fillRect(headOx + 16, oy + 11, 7, 1);
      } else if (ek === 'happy' || ek === 'laugh') {
        tctx.fillStyle = DISCORD_PAL['h'];
        tctx.fillRect(headOx + 8, oy + 10, 7, 4);
        tctx.fillRect(headOx + 16, oy + 10, 7, 4);
        tctx.fillStyle = '#000000';
        tctx.fillRect(headOx + 10, oy + 11, 3, 1); tctx.fillRect(headOx + 9, oy + 12, 1, 2); tctx.fillRect(headOx + 13, oy + 12, 1, 2);
        tctx.fillRect(headOx + 18, oy + 11, 3, 1); tctx.fillRect(headOx + 17, oy + 12, 1, 2); tctx.fillRect(headOx + 21, oy + 12, 1, 2);
        if (ek === 'laugh') {
          tctx.fillStyle = '#721a46';
          tctx.fillRect(headOx + 7, oy + 19, 4, 2);
          tctx.fillStyle = '#f49e4b';
          tctx.fillRect(headOx + 9, oy + 20, 2, 1);
        }
      } else if (ek === 'sleep' || ek === 'boop' || ek === 'blink') {
        tctx.fillStyle = DISCORD_PAL['h'];
        tctx.fillRect(headOx + 8, oy + 10, 7, 4);
        tctx.fillRect(headOx + 16, oy + 10, 7, 4);
        tctx.fillStyle = '#000000';
        tctx.fillRect(headOx + 9, oy + 12, 1, 1); tctx.fillRect(headOx + 10, oy + 13, 3, 1); tctx.fillRect(headOx + 13, oy + 12, 1, 1);
        tctx.fillRect(headOx + 17, oy + 12, 1, 1); tctx.fillRect(headOx + 18, oy + 13, 3, 1); tctx.fillRect(headOx + 21, oy + 12, 1, 1);
      } else if (ek === 'angry') {
        tctx.fillStyle = DISCORD_PAL['o'];
        tctx.fillRect(headOx + 12, oy + 10, 3, 1);
        tctx.fillRect(headOx + 16, oy + 10, 3, 1);
        tctx.fillStyle = '#000000';
        tctx.fillRect(headOx + 13, oy + 11, 2, 1);
        tctx.fillRect(headOx + 16, oy + 11, 2, 1);
      } else if (ek === 'sad') {
        tctx.fillStyle = DISCORD_PAL['h'];
        tctx.fillRect(headOx + 8, oy + 10, 2, 1);
        tctx.fillRect(headOx + 21, oy + 10, 2, 1);
        tctx.fillStyle = '#000000';
        tctx.fillRect(headOx + 8, oy + 11, 2, 1);
        tctx.fillRect(headOx + 21, oy + 11, 2, 1);
      } else if (ek === 'surprised') {
        // Tiny shocked pinpoint red pupils inside bright yellow sclera!
        tctx.fillStyle = DISCORD_PAL['Y'];
        tctx.fillRect(headOx + 9, oy + 11, 5, 2);
        tctx.fillRect(headOx + 17, oy + 11, 5, 2);
        tctx.fillStyle = DISCORD_PAL['R'];
        tctx.fillRect(headOx + 11, oy + 11, 1, 2);
        tctx.fillRect(headOx + 19, oy + 11, 1, 2);
      } else if (ek === 'open' && (opts.eyeLookX || opts.eyeLookY)) {
        const lx = opts.eyeLookX || 0;
        const ly = opts.eyeLookY || 0;
        tctx.fillStyle = DISCORD_PAL['Y'];
        tctx.fillRect(headOx + 10, oy + 10, 3, 4);
        tctx.fillRect(headOx + 18, oy + 10, 3, 4);
        tctx.fillStyle = DISCORD_PAL['R'];
        tctx.fillRect(headOx + (lx > 0 ? 11 : 10), oy + 11 + ly, 2, 2);
        tctx.fillRect(headOx + 19 + lx, oy + 11 + ly, 1, 2);
      }
      if (face.mouthKey === 'neutral') {
        drawGrid(tctx, DISCORD_CALM_MOUTH, headOx + 7, oy + 18, DISCORD_PAL);
      } else if (opts.expr === 'chew') {
        const dPhase = ((opts.exprFrame || 0) % 4 + 4) % 4;
        if (dPhase === 1 || dPhase === 3) {
          tctx.fillStyle = '#5c1428';
          tctx.fillRect(headOx + 9, oy + 17, dPhase === 1 ? 5 : 3, 2);
          tctx.fillStyle = '#f282a2';
          tctx.fillRect(headOx + 10, oy + 18, 2, 1);
        }
      }
    };

    if (opts.headTurn) {
      // Draw body rows (>= 21) unflipped, and head+antler+horn rows (0..20) flipped around neck center!
      drawGrid(ctx, DISCORD_SPRITE.slice(21), ox, oy + 21, DISCORD_PAL);
      const { c: hc, ctx: hctx } = makeCanvas(W, H);
      drawGrid(hctx, DISCORD_SPRITE.slice(0, 21), ox + htx, oy, DISCORD_PAL);
      paintDiscordFace(hctx, ox + htx);
      ctx.save();
      ctx.translate(2 * (ox + 20) + 1, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(hc, 0, 0);
      ctx.restore();
    } else if (htx) {
      drawGrid(ctx, DISCORD_SPRITE.slice(21), ox, oy + 21, DISCORD_PAL);
      drawGrid(ctx, DISCORD_SPRITE.slice(0, 21), ox + htx, oy, DISCORD_PAL);
      paintDiscordFace(ctx, ox + htx);
    } else {
      drawGrid(ctx, DISCORD_SPRITE, ox, oy, DISCORD_PAL);
      paintDiscordFace(ctx, ox);
    }

    if (I.drawFaceOverlays && (opts.blush || opts.tears || opts.cry)) {
      I.drawFaceOverlays(ctx, ox + 9, oy + 4, opts, opts.ovFrame || magicFrame || 0, cfg && cfg.coat);
    }
    if (I.drawOverheadOverlays) I.drawOverheadOverlays(ctx, ox + 9, oy + 2, opts, opts.ovFrame || magicFrame || 0);

    return c;
  };

  // Register exact ground shadow specs for custom archetypes (used by Multiply shadow pass!)
  if (HOOKS) {
    HOOKS.getArchetypeShadow = function (archKey, pose, frameIdx, actAnchor) {
      if (archKey === 'filly') {
        if (pose === 'fly' || actAnchor === 'fly') {
          const f10 = ((frameIdx || 0) % 10 + 10) % 10;
          return { grid: (f10 >= 5 && f10 <= 8) ? SHADOW_FLY_HIGH : SHADOW_FLY_LOW, ox: 18, oy: 55 };
        }
        if (pose === 'hop') {
          const hf = ((frameIdx || 0) % 5 + 5) % 5;
          if (hf === 2) return { grid: SHADOW_FLY_HIGH, ox: 18, oy: 55 };
          if (hf === 1 || hf === 3) return { grid: SHADOW_FLY_LOW, ox: 18, oy: 55 };
        }
        return { grid: FILLY_SHADOW, ox: 20, oy: 55 };
      }
      if (archKey === 'baby_dragon') {
        if (pose === 'hop') {
          const hf = ((frameIdx || 0) % 5 + 5) % 5;
          if (hf === 2) return { grid: SHADOW_FLY_HIGH, ox: 18, oy: 54 };
          if (hf === 1 || hf === 3) return { grid: SHADOW_FLY_LOW, ox: 18, oy: 54 };
        }
        return { grid: SPIKE_SHADOW, ox: pose === 'lie' ? 22 : 20, oy: 54 };
      }
      if (archKey === 'draconequus') {
        if (pose === 'hop') {
          const hf = ((frameIdx || 0) % 5 + 5) % 5;
          if (hf === 2) return { grid: SHADOW_FLY_HIGH, ox: 17, oy: 55 };
          if (hf === 1 || hf === 3) return { grid: SHADOW_FLY_LOW, ox: 17, oy: 55 };
        }
        return { grid: DISCORD_SHADOW, ox: 12, oy: 55 };
      }
      return null;
    };
  }

  // Register 1:1 exact mouth anchor calculators for ALL custom body archetypes (0-diff with renderers above!)
  if (I.ARCHETYPE_MUZZLES) {
    const getModifiedMuzzle = (cfg, pose, frameIdx, opts, mode) => {
      const isTall = mode === 'tall_alicorn';
      const isStallion = mode === 'stallion';
      const officialAct = (I.OFFICIAL_ACTIONS && I.OFFICIAL_ACTIONS[pose]) ? I.OFFICIAL_ACTIONS[pose] : null;
      const actFrame = officialAct
        ? officialAct.frames[officialAct.seq[((frameIdx || 0) % officialAct.seq.length + officialAct.seq.length) % officialAct.seq.length]]
        : null;
      const actAnchor = officialAct ? officialAct.anchor : null;
      let headOx = isStallion ? 19 : 20, headOy = isTall ? 12 : (isStallion ? 14 : 15);
      if (actFrame) {
        const stalLift = isStallion ? 1 : 0;
        headOx = actFrame.hx + (isStallion ? -1 : 0);
        headOy = actFrame.hy - (isTall && actAnchor !== 'sit' && actAnchor !== 'lie' ? (actAnchor === 'fly' ? 1 : 2) : 0) - stalLift;
      } else if (pose === 'trot' || pose === 'walk') {
        headOy = TROT16_HEAD_Y[((frameIdx || 0) % 16 + 16) % 16] - (isTall ? 3 : (isStallion ? 1 : 0));
      } else if (pose === 'fly') {
        const tallShift = isTall ? 1 : 0;
        headOy = FLY10_HEAD_Y[((frameIdx || 0) % 10 + 10) % 10] - (isTall ? 2 : (isStallion ? 1 : 0)) + tallShift;
      } else if (pose === 'sit_mid') {
        headOx = isStallion ? 21 : 22; headOy = isTall ? 15 : (isStallion ? 17 : 18);
      } else if (pose === 'sit') {
        headOx = isStallion ? 22 : 23; headOy = isTall ? 18 : (isStallion ? 20 : 21);
      } else if (pose === 'lie_mid') {
        headOx = isStallion ? 22 : 23; headOy = isTall ? 22 : (isStallion ? 23 : 24);
      } else if (pose === 'lie') {
        headOx = isStallion ? 22 : 23; headOy = isTall ? 25 : (isStallion ? 25 : 26);
      } else if (pose === 'boop_mid') {
        headOx = isStallion ? 16 : 17; headOy = isTall ? 12 : (isStallion ? 14 : 15);
      } else if (pose === 'boop') {
        headOx = isStallion ? 13 : 14; headOy = isTall ? 12 : (isStallion ? 14 : 15);
      } else if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        const tallHopDy = [2, -2, -4, -2, 1];
        const stalHopDy = [2, -3, -6, -3, 1];
        headOy += isTall ? tallHopDy[hf] : (isStallion ? stalHopDy[hf] : HOP5_HEAD_DY[hf]);
      }
      const animExprMap = { sneeze: 1, yawn: 1, wink: 1, silly_wink: 1 };
      const exprAct = (!actFrame && animExprMap[opts.expr] && I.OFFICIAL_ACTIONS && I.OFFICIAL_ACTIONS[opts.expr])
        ? I.OFFICIAL_ACTIONS[opts.expr] : null;
      const exprActFrame = exprAct
        ? exprAct.frames[exprAct.seq[((opts.exprFrame || 0) % exprAct.seq.length + exprAct.seq.length) % exprAct.seq.length]]
        : null;
      if (exprActFrame) {
        headOx += (exprActFrame.hx - 20);
        headOy += (exprActFrame.hy - 15);
      }
      const drawHeadOx = headOx + (opts.headTurnTrans ? 1 : 0);
      let sx = drawHeadOx + 4, sy = headOy + 14;
      if (opts.headTurn) {
        const flipAxis = (!actFrame && pose === 'boop') ? (2 * headOx + 21) : ((!actFrame && pose === 'boop_mid') ? (2 * headOx + 20) : (2 * headOx + 19));
        sx = (flipAxis - 1) - sx;
      }
      return { x: sx, y: sy };
    };
    I.ARCHETYPE_MUZZLES.tall_alicorn = (cfg, pose, fr, opts) => getModifiedMuzzle(cfg, pose, fr, opts, 'tall_alicorn');
    I.ARCHETYPE_MUZZLES.stallion = (cfg, pose, fr, opts) => getModifiedMuzzle(cfg, pose, fr, opts, 'stallion');
    I.ARCHETYPE_MUZZLES.zebra = (cfg, pose, fr, opts) => getModifiedMuzzle(cfg, pose, fr, opts, 'zebra');

    I.ARCHETYPE_MUZZLES.filly = (cfg, pose, frameIdx, opts) => {
      const fb = mapActionFallback(pose, frameIdx, opts || {});
      pose = fb.pose; frameIdx = fb.frameIdx; opts = fb.opts;
      let headOx = 21 + fb.headDx, headOy = 24 + fb.headDy;
      if (pose === 'trot' || pose === 'walk') {
        headOy += TROT16_HEAD_Y[((frameIdx || 0) % 16 + 16) % 16] - 15;
      } else if (pose === 'fly') {
        const hoverDy = [-4, -3, -2, -2, -3, -5, -6, -6, -6, -5];
        headOy += hoverDy[((frameIdx || 0) % 10 + 10) % 10];
      } else if (pose === 'sit_mid') {
        headOx = 22; headOy = 27;
      } else if (pose === 'sit') {
        headOx = 22; headOy = 30;
      } else if (pose === 'lie_mid') {
        headOx = 22; headOy = 31;
      } else if (pose === 'lie') {
        headOx = 22; headOy = 32;
      } else if (pose === 'boop_mid') {
        headOx = 20; headOy = 24;
      } else if (pose === 'boop') {
        headOx = 18; headOy = 24;
      } else if (pose === 'hop') {
        headOy += FILLY_HOP_HEAD_DY[((frameIdx || 0) % 5 + 5) % 5];
      }
      const fAnimMap = { sneeze: 1, yawn: 1, wink: 1, silly_wink: 1 };
      const fExprAct = (fAnimMap[opts.expr] && I.OFFICIAL_ACTIONS && I.OFFICIAL_ACTIONS[opts.expr])
        ? I.OFFICIAL_ACTIONS[opts.expr] : null;
      const fExprFrame = fExprAct
        ? fExprAct.frames[fExprAct.seq[((opts.exprFrame || 0) % fExprAct.seq.length + fExprAct.seq.length) % fExprAct.seq.length]]
        : null;
      if (fExprFrame) {
        headOx += (fExprFrame.hx - 20);
        headOy += (fExprFrame.hy - 15);
      }
      const drawHeadOx = headOx + (opts.headTurnTrans ? 1 : 0);
      let sx = drawHeadOx + 4, sy = headOy + 14;
      if (opts.headTurn) sx = (2 * headOx + 19 - 1) - sx;
      return { x: sx, y: sy };
    };

    I.ARCHETYPE_MUZZLES.baby_dragon = (cfg, pose, frameIdx, opts) => {
      const fb = mapActionFallback(pose, frameIdx, opts || {});
      pose = fb.pose; frameIdx = fb.frameIdx; opts = fb.opts;
      let ox = 20, oy = 19, headDx = 0, headDy = 0;
      if (pose === 'trot' || pose === 'walk') {
        const f = ((frameIdx || 0) % 6 + 6) % 6;
        oy += (f % 2 === 0 ? -1 : 0);
        headDy = (f === 2 || f === 5) ? 1 : 0;
      } else if (pose === 'sit_mid') {
        oy += 2;
      } else if (pose === 'sit') {
        oy += 4;
      } else if (pose === 'lie_mid') {
        oy += 6; headDx = -1;
      } else if (pose === 'lie') {
        oy += 8; headDx = -2;
      } else if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        oy += SPIKE_HOP_OY[hf];
        headDy = (hf === 0 || hf === 4) ? 1 : (hf === 2 ? -1 : 0);
      } else if (pose === 'boop_mid' || pose === 'boop') {
        headDx = -1;
      }
      const htx = opts.headTurnTrans ? 1 : 0;
      let sx = ox + 4 + headDx + htx;
      const sy = oy + 18 + headDy;
      if (opts.headTurn) sx = (2 * (ox + 9 + headDx) + 2 - 1) - sx;
      return { x: sx, y: sy };
    };

    I.ARCHETYPE_MUZZLES.draconequus = (cfg, pose, frameIdx, opts) => {
      const fb = mapActionFallback(pose, frameIdx, opts || {});
      pose = fb.pose; frameIdx = fb.frameIdx; opts = fb.opts;
      let ox = 9 + fb.headDx, oy = 2 + fb.headDy;
      if (pose === 'trot' || pose === 'walk') {
        const f = ((frameIdx || 0) % 6 + 6) % 6;
        oy += [0, -1, -2, -1, 0, -1][f];
        ox += [0, 0, 1, 0, -1, 0][f];
      } else if (pose === 'sit_mid') {
        oy += 2;
      } else if (pose === 'sit') {
        oy += 4;
      } else if (pose === 'lie_mid') {
        oy += 5;
      } else if (pose === 'lie') {
        oy += 6;
      } else if (pose === 'hop') {
        const hf = ((frameIdx || 0) % 5 + 5) % 5;
        oy += [2, -1, -2, -1, 1][hf];
        ox += [0, -1, 0, 1, 0][hf];
      } else if (pose === 'fly') {
        const f10 = ((frameIdx || 0) % 10 + 10) % 10;
        oy -= [1, 1, 0, 0, 1, 2, 2, 2, 2, 1][f10];
      } else if (pose === 'boop_mid') {
        ox -= 1;
      } else if (pose === 'boop') {
        ox -= 2;
      }
      const htx = opts.headTurnTrans ? 1 : 0;
      let sx = ox + 6 + htx;
      const sy = oy + 19;
      if (opts.headTurn) sx = (2 * (ox + 20) + 1 - 1) - sx;
      return { x: sx, y: sy };
    };
  }

  // =========================================================================
  // 9. CREATOR OPTION CATALOGS & PIXEL THUMBNAIL RENDERER
  // =========================================================================
  PT.renderPartThumb = function (kind, id, cfg) {
    if (!id || id === 'none') return makeCanvas(34, 34).c;
    const pal = PT.buildPTPalette(cfg || { coat: '#1fbdee', mane: '#6ee1e4' });
    const layers = [];
    if (kind === 'mane') {
      const um = UNDER_BODY_MANES[id];
      const bm = BACK_MANES[id];
      const fm = FRONT_MANES[id];
      const rUm = resolveManeLayer(um, 'idle', 0, 0);
      const rBm = resolveManeLayer(bm, 'idle', -5, 1);
      const rFm = resolveManeLayer(fm, 'idle', 0, 0);
      if (rUm && rUm.g && rUm.g.length) layers.push(rUm);
      if (rBm && rBm.g && rBm.g.length) layers.push(rBm);
      if (rFm && rFm.g && rFm.g.length) layers.push(rFm);
    } else if (kind === 'tail') {
      const t = TAILS[id];
      if (t && t.g && t.g.length) layers.push({ dx: 0, dy: 0, g: t.g });
    } else if (kind === 'horn') {
      const h = HORNS[id];
      const g = Array.isArray(h) ? h : (h && h.g);
      if (g && g.length) layers.push({ dx: 0, dy: 0, g });
    } else if (kind === 'wing') {
      const g = WINGS[id];
      if (cfg && cfg.wingColor) {
        pal['c'] = cfg.wingColor;
        pal['s'] = I.mulHex(cfg.wingColor, 0.80);
        pal['o'] = I.makePTOutline(cfg.wingColor, 0.42);
      }
      if (g && g.length) layers.push({ dx: 0, dy: 0, g });
    } else if (kind === 'hat') {
      const g = HATS[id] && HATS[id].g;
      if (g && g.length) layers.push({ dx: 0, dy: 0, g });
    } else if (kind === 'mark') {
      const g = CUTIE_MARKS[id];
      if (g && g.length) layers.push({ dx: 0, dy: 0, g });
    }
    if (!layers.length) return makeCanvas(34, 34).c;
    // Measure combined tight non-empty bounding box across all layers and auto-size canvas so tall manes/tails NEVER crop!
    let minX = 999, minY = 999, maxX = -999, maxY = -999;
    for (const lay of layers) {
      const bb = measureGridBounds(lay.g);
      if (!bb) continue;
      if (lay.dx + bb.minX < minX) minX = lay.dx + bb.minX;
      if (lay.dx + bb.maxX > maxX) maxX = lay.dx + bb.maxX;
      if (lay.dy + bb.minY < minY) minY = lay.dy + bb.minY;
      if (lay.dy + bb.maxY > maxY) maxY = lay.dy + bb.maxY;
    }
    if (maxX < minX) return makeCanvas(34, 34).c;
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    let size = Math.max(34, bw + 4, bh + 4);
    if (size % 2 === 1) size += 1;
    const { c, ctx } = makeCanvas(size, size);
    const shiftX = Math.floor((size - bw) / 2) - minX;
    const shiftY = Math.floor((size - bh) / 2) - minY;
    for (const lay of layers) {
      drawGrid(ctx, lay.g, shiftX + lay.dx, shiftY + lay.dy, pal);
    }
    return c;
  };

  PT.CATALOG = {
    archetypes: [
      { id: 'mare', label: '标准小马 (母马)', desc: '经典 Pony Town 39×46 黄金比例' },
      { id: 'stallion', label: '公马 (壮硕宽吻)', desc: '更粗壮宽阔的公马体格、粗实四肢与方正吻部，可选毛绒蹄毛' },
      { id: 'filly', label: '小马驹 (幼马)', desc: '可爱娇小小马驹比例' },
      { id: 'tall_alicorn', label: '皇家公主 (高挑)', desc: '更修长的皇家天角兽身姿与华丽羽翼' },
      { id: 'baby_dragon', label: '小龙 (穗龙风)', desc: '双足 Q 版幼龙形象' },
      { id: 'draconequus', label: '无序 (混沌龙马)', desc: '标志性不对称奇美拉形象' }
    ],
    species: [
      { id: 'earth', label: '陆马 Earth' },
      { id: 'pegasus', label: '飞马 Pegasus' },
      { id: 'unicorn', label: '独角兽 Unicorn' },
      { id: 'alicorn', label: '天角兽 Alicorn' }
    ],
    horns: [
      { id: 'none', label: '无角' },
      { id: 'plain', label: '标准独角兽角' },
      { id: 'tiny', label: '短萌小角' },
      { id: 'curved', label: '微弯修长角' },
      { id: 'royal', label: '皇家天角兽长角' },
      { id: 'kirin', label: '麒麟分叉角' }
    ],
    wings: [
      { id: 'none', label: '无翅膀' },
      { id: 'feathered', label: '飞马羽翼' },
      { id: 'bat', label: '夜骐蝙蝠翼' },
      { id: 'royal', label: '皇家大羽翼' },
      { id: 'changeling', label: '幻形灵虫翼' },
      { id: 'tiny', label: '小马驹短翼' }
    ],
    // Curated 15 distinct Mane styles (matching user request: ~十几款精选发型!)
    manes: [
      { id: 'none', label: '无鬃毛' },
      { id: 'breezy', label: '原版蓬松' },
      { id: 'bangs', label: '齐刘海挑染' },
      { id: 'poofy', label: '棉花糖大卷' },
      { id: 'rainbow_spiky', label: '彩虹刺猬头' },
      { id: 'fluttershy', label: '垂顺长刘海' },
      { id: 'rarity', label: '华丽大波浪' },
      { id: 'applejack', label: '长发红束带' },
      { id: 'messy', label: '蓬松凌乱碎发' },
      { id: 'royal_luna', label: '星夜长鬃' },
      { id: 'royal_celestia', label: '极光多色长鬃' },
      { id: 'maud', label: '齐耳直短发' },
      { id: 'marble', label: '遮眼长刘海' },
      { id: 'limestone', label: '狂野后梳刺发' },
      { id: 'spa_bun', label: '优雅盘发丸子' },
      { id: 'mohawk', label: '斑马莫西干' }
    ],
    // Curated 15 distinct Tail styles (matching user request: ~十几款精选尾巴!)
    tails: [
      { id: 'none', label: '无尾巴' },
      { id: 'breezy', label: '原版大尾' },
      { id: 'sleek', label: '顺滑条纹尾' },
      { id: 'poofy', label: '云朵大卷尾' },
      { id: 'rainbow_spiky', label: '彩虹刺尾' },
      { id: 'long_sweep', label: '拖地长尾' },
      { id: 'spiral_curl', label: '螺旋华丽卷尾' },
      { id: 'tied', label: '束带马尾' },
      { id: 'messy', label: '蓬松毛躁尾' },
      { id: 'royal_luna', label: '星夜飘逸尾' },
      { id: 'royal_celestia', label: '极光飘逸尾' },
      { id: 'straight', label: '笔直垂尾' },
      { id: 'jagged', label: '狂野锯齿尾' },
      { id: 'zebra_tuft', label: '斑马毛簇尾' },
      { id: 'braided', label: '精致麻花辫' },
      { id: 'stubby', label: '短俏刺尾' }
    ],
    eyes: [
      { id: 'mare', label: '母马双睫毛' },
      { id: 'classic', label: '经典无睫毛' },
      { id: 'glam', label: '魅力眼影睫毛' },
      { id: 'sleepy_lids', label: '半眯高冷眼' },
      { id: 'grumpy', label: '傲娇凶眉眼' },
      { id: 'derpy', label: '小呆斜眼' },
      { id: 'trixie', label: '自信魔术师眼' },
      { id: 'stallion_calm', label: '沉稳公马眼' }
    ],
    mouths: [
      { id: 'smile', label: '可爱微笑' },
      { id: 'open', label: '元气张嘴笑' },
      { id: 'neutral', label: '淡定抿嘴' },
      { id: 'smirk', label: '得意歪嘴笑' },
      { id: 'frown', label: '微撇嘴' }
    ],
    hats: [
      { id: '', label: '无头饰' },
      { id: 'stetson', label: '牛仔帽 (嘉儿)' },
      { id: 'wizard_hat', label: '星光巫师帽 (特丽克西)' },
      { id: 'big_bow', label: '超大蝴蝶结 (丽丽)' },
      { id: 'royal_crown', label: '皇家王冠' },
      { id: 'tiara', label: '银钻发冠 (提亚拉)' },
      { id: 'spa_headband', label: '水疗发带' }
    ],
    glasses: [
      { id: '', label: '无眼镜' },
      { id: 'round_cyan', label: '复古圆框眼镜' }
    ],
    necks: [
      { id: '', label: '无颈饰' },
      { id: 'scarf', label: '冬日条纹围巾' },
      { id: 'royal_peytral', label: '皇家胸甲 + 马蹄铁' },
      { id: 'yoke', label: '农夫木质马轭' },
      { id: 'spa_collar', label: '水疗丝带领结' },
      { id: 'pearl_necklace', label: '冰蓝珍珠项链' },
      { id: 'gold_rings', label: '金色颈环 + 耳环' }
    ],
    outfits: [
      { id: '', label: '无服装' },
      { id: 'wizard_cloak', label: '星光魔术披风' },
      { id: 'maud_dress', label: '简约束腰连衣裙' }
    ],
    cutieMarks: [
      { id: 'none', label: '无可爱标志' },
      { id: 'star', label: '六芒魔法星 (紫悦)' },
      { id: 'balloon', label: '三色气球 (碧琪)' },
      { id: 'rainbow_bolt', label: '云朵彩虹闪电 (云宝)' },
      { id: 'butterfly', label: '三只粉蓝蝴蝶 (柔柔)' },
      { id: 'diamond', label: '三颗蓝钻石 (珍奇)' },
      { id: 'apple', label: '三颗红苹果 (嘉儿)' },
      { id: 'bubbles', label: '七彩泡泡 (小呆)' },
      { id: 'luna_moon', label: '夜空新月 (月亮公主)' },
      { id: 'celestia_sun', label: '金色烈日 (宇宙公主)' },
      { id: 'crystal_heart', label: '水晶爱心 (音韵公主)' },
      { id: 'maud_rock', label: '棱面岩石 (石灰派)' },
      { id: 'marbles', label: '三颗弹珠 (玉琪派)' },
      { id: 'lime_rock', label: '青柠与石 (石青派)' },
      { id: 'lotus', label: '盛放莲花 (水疗双姝)' },
      { id: 'tribal_sun', label: '部落太阳纹 (泽可拉)' },
      { id: 'trixie_wand', label: '魔法杖星月 (特丽克西)' },
      { id: 'green_apple', label: '切半青苹果 (麦托什)' },
      { id: 'daisies', label: '微笑雏菊 (采妮)' },
      { id: 'cmc_apple', label: 'CMC 苹果盾 (丽丽)' },
      { id: 'cmc_music', label: 'CMC 音符盾 (甜心)' },
      { id: 'cmc_wing', label: 'CMC 飞翼盾 (露露)' },
      { id: 'scissors', label: '苹果柄剪刀 (巴布)' },
      { id: 'tiara_mark', label: '钻石发冠 (提亚拉)' },
      { id: 'silver_spoon', label: '爱心银勺 (希尔瓦)' }
    ]
  };
})(window);
