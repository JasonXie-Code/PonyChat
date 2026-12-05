(function (global) {
  'use strict';

  const SIZE = 48;

  // Helper to paint an ASCII pixel grid onto a 2D context at (ox, oy) using palette map
  function drawGrid(ctx, grid, ox, oy, pal) {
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
  // HAND-CRAFTED G4 PIXEL PONY ANATOMY (Canonical Direction: Facing LEFT)
  // Grid coordinate space: 48x48, ground line (hoof bottom) at y = 43.
  // =========================================================================

  // --- TORSO + NECK (Standing) ---
  // Anchor: ox = 15, oy = 21  (spans x: 15..33, y: 21..35)
  const BODY_STAND = [
    '..oooo.............', // y=21 neck top (connects under jaw/head)
    '.ohccco............', // y=22
    '.ohccco............', // y=23
    '.ohcccoo....ooooo..', // y=24 withers dip & rump rise
    '.ohccccoooooochhho.', // y=25
    'ohccccccccchhhcccho', // y=26 back highlight
    'ohcccccccccccccccso', // y=27 flank & barrel
    'occccccccccccccccso', // y=28
    'occccccccccccccccso', // y=29
    'occccccccccccccccso', // y=30
    '.osccccccccccccccso', // y=31 chest & rump curve
    '.ossssccccccccssso.', // y=32 belly shadow
    '..oooossssssssooo..', // y=33 bottom belly outline
    '......oooooooo.....'  // y=34
  ];

  // --- CUTIE MARKS (drawn on flank at ox = 25, oy = 27) ---
  const CUTIE_MARKS = {
    cloud: [
      '..KK..',
      '.KkkK.',
      'KkkkkK',
      '.kKKk.'
    ],
    star: [
      '..k...',
      'KkkkK.',
      '.kkk..',
      'k.K.k.'
    ],
    bolt: [
      '.KKK..',
      'KKkKK.',
      '..kj..',
      '.j....'
    ],
    butterfly: [
      'k.K.k.',
      'kkKkk.',
      '.kKk..',
      'j...j.'
    ],
    balloon: [
      '.k..j.',
      'kkkKjj',
      '.k.K..',
      '..K...'
    ],
    diamond: [
      '..k...',
      '.kKk..',
      'k.k.j.',
      '..j...'
    ],
    apple: [
      '..K...',
      '.kjk..',
      'kkkk..',
      '.kk...'
    ]
  };

  // --- STANDING LEGS (Idle) ---
  // Far legs use 'f' (far coat) and 'd' (far outline), ending at y=42 (1px higher for 3/4 depth)
  // Front-far leg anchor: ox = 15, oy = 31 (y: 31..42)
  const LEG_FF_IDLE = [
    '.dff.',
    '.dff.',
    '.dff.',
    '.dff.',
    '.dff.',
    '.dff.',
    'dfff.',
    'dfff.',
    'dfff.',
    'dfff.',
    'dfff.',
    '.ddd.'
  ];

  // Hind-far leg anchor: ox = 24, oy = 31 (y: 31..42)
  const LEG_HF_IDLE = [
    '.dfff.',
    '.dfff.',
    '..dfff',
    '..dfff',
    '..dff.',
    '..dff.',
    '.dfff.',
    '.dfff.',
    '.dfff.',
    '.dfff.',
    '.dfff.',
    '..ddd.'
  ];

  // Front-near leg anchor: ox = 18, oy = 31 (y: 31..43)
  const LEG_FN_IDLE = [
    '.hcco',
    '.ccso',
    'occso',
    'occso',
    'occso',
    'occso',
    'occso',
    'occso',
    'occco',
    'occco',
    'occco',
    'oscco',
    '.oooo'
  ];

  // Hind-near leg (classic G4 curved hock!) anchor: ox = 27, oy = 30 (y: 30..43)
  const LEG_HN_IDLE = [
    '.ccco..',
    'cccco..',
    '.cccco.',
    '..cccoo',
    '..sccco',
    '...ccco',
    '..occso',
    '..occso',
    '..occso',
    '..occco',
    '..occco',
    '..occco',
    '..oscco',
    '...oooo'
  ];

  // --- TROT / WALK LEG ANIMATION FRAMES (6 fluid poses per leg!) ---
  // Each pose is anchored cleanly near the hip/shoulder joint.
  const LEG_FN_FRAMES = [
    // 0: Extended forward-left
    {
      ox: 14, oy: 31, grid: [
        '.....hcco',
        '....occso',
        '...occso.',
        '..occso..',
        '..occso..',
        '.occso...',
        '.occco...',
        'occco....',
        'occco....',
        'oscco....',
        '.oooo....'
      ]
    },
    // 1: Reaching forward & planting
    {
      ox: 16, oy: 31, grid: [
        '...hcco',
        '..occso',
        '..occso',
        '.occso.',
        '.occso.',
        '.occso.',
        'occso..',
        'occco..',
        'occco..',
        'occco..',
        'oscco..',
        '.oooo..'
      ]
    },
    // 2: Passing under body (neutral straight)
    { ox: 18, oy: 31, grid: LEG_FN_IDLE },
    // 3: Pushing back
    {
      ox: 19, oy: 31, grid: [
        'hcco...',
        'ccso...',
        'occso..',
        '.occso.',
        '.occso.',
        '..occso',
        '..occso',
        '..occco',
        '...occco',
        '...oscco',
        '....oooo'
      ]
    },
    // 4: Tucked & lifting back-under
    {
      ox: 18, oy: 31, grid: [
        '.hcco..',
        '.ccso..',
        'occso..',
        'occso..',
        '.occso.',
        '.occco.',
        '..occco',
        '..oscco',
        '...oooo'
      ]
    },
    // 5: Swinging forward-bent knee (cute high-step!)
    {
      ox: 16, oy: 31, grid: [
        '...hcco',
        '..occso',
        '.occso.',
        '.occco.',
        'occco..',
        '.occco.',
        '..occco',
        '..oscco',
        '...oooo'
      ]
    }
  ];

  const LEG_HN_FRAMES = [
    // 0: Pushed far back
    {
      ox: 27, oy: 30, grid: [
        '.ccco....',
        'cccco....',
        '.cccco...',
        '..cccco..',
        '...sccco.',
        '....ccco.',
        '....occso',
        '.....occso',
        '.....occco',
        '......occco',
        '......oscco',
        '.......oooo'
      ]
    },
    // 1: Lifting off ground back
    {
      ox: 27, oy: 30, grid: [
        '.ccco...',
        'cccco...',
        '.cccco..',
        '..cccoo.',
        '...ccco.',
        '...occso',
        '...occso',
        '....occco',
        '....occco',
        '....oscco',
        '.....oooo'
      ]
    },
    // 2: Swinging forward under belly
    {
      ox: 25, oy: 30, grid: [
        '...ccco.',
        '..cccco.',
        '..cccco.',
        '..cccoo.',
        '.occso..',
        '.occso..',
        'occso...',
        'occco...',
        'occco...',
        'oscco...',
        '.oooo...'
      ]
    },
    // 3: Reaching forward
    {
      ox: 24, oy: 30, grid: [
        '....ccco',
        '...cccco',
        '...cccco',
        '..cccoo.',
        '.occso..',
        'occso...',
        'occso...',
        'occco...',
        'occco...',
        'occco...',
        'oscco...',
        '.oooo...'
      ]
    },
    // 4: Mid-stance supporting
    { ox: 27, oy: 30, grid: LEG_HN_IDLE },
    // 5: Pushing off slightly back
    {
      ox: 27, oy: 30, grid: [
        '.ccco...',
        'cccco...',
        '.cccco..',
        '..cccoo.',
        '..sccco.',
        '...ccco.',
        '...occso',
        '...occso',
        '...occco',
        '....occco',
        '....occco',
        '....oscco',
        '.....oooo'
      ]
    }
  ];

  // Far legs reuse the exact opposite phase (phase + 3) shifted -2px left, -1px up, shaded with f/d!
  function remapToFarLeg(grid) {
    return grid.map(row =>
      row
        .replace(/o/g, 'd')
        .replace(/[chs]/g, 'f')
    );
  }
  const LEG_FF_FRAMES = LEG_FN_FRAMES.map(f => ({
    ox: f.ox - 3,
    oy: f.oy - 1,
    grid: remapToFarLeg(f.grid)
  }));
  const LEG_HF_FRAMES = LEG_HN_FRAMES.map(f => ({
    ox: f.ox - 3,
    oy: f.oy - 1,
    grid: remapToFarLeg(f.grid)
  }));

  // --- BOOP FRONT-NEAR LEG (lifted cute hoof!) ---
  // Anchor: ox = 12, oy = 31
  const LEG_FN_BOOP = [
    '.......hcco',
    '......occso',
    '.....occso.',
    '....occso..',
    '..ooccco...',
    '.oscccco...',
    '.occcoo....',
    '..ooo......'
  ];

  // --- HOP / JUMP LEGS (all 4 tucked cheerfully mid-air!) ---
  const LEG_FN_HOP = {
    ox: 14, oy: 31, grid: [
      '.....hcco',
      '....occso',
      '...occso.',
      '..occco..',
      '.occco...',
      '.oscco...',
      '..oooo...'
    ]
  };
  const LEG_HN_HOP = {
    ox: 27, oy: 30, grid: [
      '.ccco....',
      'cccco....',
      '.cccco...',
      '..cccco..',
      '...cccoo.',
      '....occso',
      '.....occco',
      '.....oscco',
      '......oooo'
    ]
  };

  // --- SEATED PONY (Sit pose - iconic Pony Town sitting!) ---
  // Anchor: ox = 15, oy = 22 (y: 22..43)
  const BODY_SIT_FAR = [
    '.................',
    '.................',
    '.................',
    '.................',
    '.................',
    '.................',
    '.................',
    '.................',
    '.................',
    '.dff.............', // front-far leg
    '.dff.............',
    '.dff.............',
    '.dff.............',
    '.dff.............',
    'dfff.............',
    'dfff.............',
    'dfff.............',
    'dfff.............',
    'dfff.............',
    '.ddd.............'
  ];

  const BODY_SIT_NEAR = [
    '..oooo...........', // y=22 neck
    '.ohccco..........', // y=23
    '.ohccco..........', // y=24
    '.ohcccco.........', // y=25
    'ohcccccco........', // y=26 sloped upright back
    'ohccccccco.......', // y=27
    'occccccccco......', // y=28
    'occcccccccco.....', // y=29
    'occcccccccccoo...', // y=30
    '.occcccccccchho..', // y=31 flank
    '.oscccccccccccho.', // y=32
    '..ohccocccccccco.', // y=33 front leg starts
    '..occsoosccccccso', // y=34
    '..occso.occccccso', // y=35
    '..occso.occccccso', // y=36 seated thigh
    '..occso.oscccccco', // y=37
    '..occsoooosccccso', // y=38 tucked hind hoof emerging forward
    '..occcoccccosscco', // y=39
    '..occcoccccsossco', // y=40
    '..osccoccccssssso', // y=41
    '...oooo.oooooooo.'  // y=42-43 hooves resting on snow!
  ];

  // --- LYING PONY (Cozy loafing/resting pose!) ---
  // Anchor: ox = 13, oy = 29 (y: 29..43)
  const BODY_LIE = [
    '....oooo.............', // y=29 neck
    '...ohccco............', // y=30
    '...ohccccoooo.ooooo..', // y=31 back
    '..ohccccccccccchhhho.', // y=32
    '..ohcccccccccccccccho', // y=33
    '..occccccccccccccccso', // y=34 flank
    '..occccccccccccccccso', // y=35
    '..occccccccccccccccso', // y=36
    '.ooccccccccccccccccso', // y=37
    'ohcccoscccccsccccccso', // y=38 front hooves tucked forward + hind leg curled
    'occccoosccccocccccsso', // y=39
    'oscccoosccccosccccso.', // y=40
    '.ooooooooooossssssoo.', // y=41
    '....ooooooooooooooo..'  // y=42
  ];

  // --- G4 HEAD (Super cute rounded head, short upturned mare muzzle, perky ear!) ---
  // Base head anchor: ox = 9, oy = 8 (spans x: 9..26, y: 8..24)
  // Note: Eye overlays at ox = 12, oy = 14 on the head coordinate space!
  const HEAD_BASE = [
    '............ooo...', // y=8  perky G4 ear tip!
    '...........ohcco..', // y=9  ear
    '....ooooooohceco..', // y=10 crown + inner ear 'e'
    '..oohhhhhhccceco..', // y=11 forehead highlight + ear
    '.ohhhcccccccceco..', // y=12
    '.ohcccccccccccco..', // y=13
    'ohccccccccccccco..', // y=14
    'ohccccccccccccco..', // y=15
    '.ohcccccccccccco..', // y=16 nose bridge slopes gently
    'oohcccccccccccco..', // y=17 cute button muzzle!
    'ohccccccccccccco..', // y=18
    'occcccccccccccso..', // y=19
    '.omcccbccccccso...', // y=20 cute smile 'm' + rosy blush 'b'
    '..ooocccccccsso...', // y=21 rounded chin & cheek
    '.....ossssssoo....', // y=22 jawline
    '......oooooo......'  // y=23
  ];

  // Ear-flick head variant (ear tilts 1px playfully!)
  const HEAD_EAR_FLICK = [
    '.............ooo..', // y=8  ear flicked slightly back!
    '............ohcco.', // y=9
    '....oooooo.ohceco.', // y=10
    '..oohhhhhhcccecco.', // y=11
    '.ohhhccccccccceco.', // y=12
    '.ohcccccccccccco..', // y=13
    'ohccccccccccccco..', // y=14
    'ohccccccccccccco..', // y=15
    '.ohcccccccccccco..', // y=16
    'oohcccccccccccco..', // y=17
    'ohccccccccccccco..', // y=18
    'occcccccccccccso..', // y=19
    '.omcccbccccccso...', // y=20
    '..ooocccccccsso...', // y=21
    '.....ossssssoo....', // y=22
    '......oooooo......'  // y=23
  ];

  // Happy open-mouth smile overlay on muzzle (ox = 9, oy = 19)
  const MOUTH_HAPPY = [
    '.m.bb', // y=19 extra blush + cute open smile
    '.mrb.', // y=20
    '..oo.'
  ];

  // --- BIG EXPRESSIVE G4 EYES ---
  // Anchor relative to head origin (headOx + 3, headOy + 6) => world (12, 14)
  // 6x6 iconic MLP G4 glossy eyes with curved upper eyelashes, 2-tone gradient iris, 2 white catchlights!
  const EYES = {
    open: [
      '.LLLL.', // y=14 upper lash curve
      'LDDWWL', // y=15 dark upper iris D, bright white sclera W, outer lash flick!
      'LWPDWL', // y=16 big top white catchlight W, pupil P, dark iris D, sclera W, lash!
      'LIPIW.', // y=17 bright iris I, pupil P, sclera W
      'LGGWW.', // y=18 luminous lower iris G + secondary micro catchlight W
      '.sLLs.'  // y=19 subtle lower lid
    ],
    half: [
      '......',
      '.oooo.',
      'LLLLLL',
      'LIPIW.',
      'LGGWW.',
      '.sLLs.'
    ],
    blink: [
      '......',
      '......',
      '......',
      'L....L',
      '.LLLL.',
      '......'
    ],
    happy: [
      '......',
      '......',
      '.LLLL.',
      'L....L',
      'b....b',
      '......'
    ],
    sleepy: [
      '......',
      '.oooo.',
      'LLLLLL',
      'LDPWW.',
      'LGGWW.',
      '.sLLs.'
    ],
    wink: [
      '......',
      '......',
      '.LLLL.',
      'L....L',
      '..bb..',
      '......'
    ]
  };

  // --- UNICORN / ALICORN HORN ---
  // Anchor relative to head: (headOx - 1, headOy - 4) => world (8, 4), drawn OVER bangs!
  const HORN_SPRITE = [
    '.v.....',
    'vUv....',
    '.vuv...',
    '.vUuv..',
    '..vuuv.',
    '..vUuv.',
    '...vuv.'
  ];

  // --- PEGASUS / ALICORN WINGS ---
  // Folded Near Wing (anchor relative to body: bodyOx + 6, bodyOy + 3 => world (21, 24))
  const WING_FOLDED = [
    '..ooooo...',
    '.ohhhhhco.',
    'ohccccccco',
    'occccoocco',
    '.oscccooco',
    '..ossssoo.',
    '...ooooo..'
  ];

  // Open Near Wing UP (for hop/flap! anchor relative to body: bodyOx + 5, bodyOy - 7 => world (20, 14))
  const WING_UP = [
    '.....oooo..',
    '....ohhhho.',
    '...ohhccco.',
    '..ohhccco..',
    '.ohhcccoo..',
    '.ohccccco..',
    'ohcccccco..',
    'occcccoo...',
    'occccoo....',
    '.occco.....',
    '..ooo......'
  ];

  // Open Far Wing UP (shaded darker, behind body, shifted +3 right, -2 up)
  const WING_UP_FAR = WING_UP.map(r => r.replace(/o/g, 'd').replace(/[chs]/g, 'f'));

  // Open Near Wing DOWN (anchor relative to body: bodyOx + 5, bodyOy - 2 => world (20, 19))
  const WING_DOWN = [
    '....ooooo..',
    '..oohhhhco.',
    '.ohccccccco',
    'ohcccccccco',
    'occccooccco',
    '.oscccoocco',
    '..ossssooo.',
    '....ooooo..'
  ];

  // --- WINTER SCARF ---
  // Anchor relative to body: (bodyOx + 0, bodyOy + 1) => world (15, 22)
  const SCARF_BODY = [
    '.QQQQQ.........',
    'QRryrRQ........',
    'QrryrrQQQ......',
    '.QqyyqqrrQ.....',
    '..QQQQQrryQ....',
    '......QrrrqQ...',
    '.......QqyqQ...',
    '........QrQ....',
    '........QQ.....'
  ];

  const SCARF_BODY_SWAY = [
    '.QQQQQ..........',
    'QRryrRQ.........',
    'QrryrrQQQQ......',
    '.QqyyqqrryQ.....',
    '..QQQQQrrrqQ....',
    '.......QqyrQ....',
    '........QrrQ....',
    '.........QQ.....'
  ];

  // =========================================================================
  // 6 HAND-CRAFTED FLUFFY G4 MANE STYLES (Anchor relative to head: headOx - 3, headOy - 4)
  // World origin when standing: (6, 4).
  // Exact head landmarks in local mane coords:
  //   - Eye:  mx = 6..11,  my = 10..15  (must stay completely unobstructed!)
  //   - Ear:  mx = 14..18, my = 4..8    (peeks cleanly out the top-back!)
  //   - Back of neck & shoulder: mx = 16..22, my = 9..22 (neck mane flows HERE!)
  // =========================================================================

  const MANES = {
    // 1. Screenshot Cyan Pony! Fluffy swept crest + breezy bangs + cascading neck tufts down to withers!
    breezy: [
      '.......OOOOO............', // my=0  (y=4)
      '.....OOHHHHHHO..........', // my=1  fluffy top crest!
      '....OHHHMMMMMMOO........', // my=2
      '...OHHMMMM222MMO........', // my=3  aqua highlight wave
      '..OOHMMM223322MO........', // my=4  (ear sits cleanly at mx=14..18!)
      '.OHHMM2233MMMMO.........', // my=5  bangs sweeping left over forehead
      'OHHMM22MMMMMMO..........', // my=6
      'OHMM22MMMOOO............', // my=7  bangs frame eye cleanly!
      '.OOMMMOO..........OO....', // my=8  cascades cleanly BEHIND ear & head!
      '..OOOO...........OMMO...', // my=9
      '.................OM2MO..', // my=10
      '.................OM2MMO.', // my=11
      '................OMM2MMMO', // my=12
      '................OMMMMMMO', // my=13
      '...............OOMMMMSSO', // my=14
      '...............OMMMM2MMO', // my=15 flows down back of neck!
      '..............OOMMM22MMO', // my=16
      '..............OMMMMMMMOO', // my=17
      '..............OMMMMMMSSO', // my=18
      '...............OMMMMSSO.', // my=19
      '...............OOMMSSO..', // my=20 rests right on withers/back!
      '.................OOOO...'  // my=21
    ],

    // 2. Twilight Sparkle: Crisp straight G4 bangs + vibrant magenta/orchid stripe + long sleek neck cascade!
    bangs: [
      '......OOOOOOO...........', // my=0
      '....OOHMMMMMMOO.........', // my=1
      '...OHHMMMMMMMMO.........', // my=2
      '..OHMMMMM226MMMO........', // my=3  magenta & orchid stripe!
      '..OMMMMM2236MMMO........', // my=4
      '.OMMMMM2236MMMO.........', // my=5
      '.OMMMM2236MMOO..........', // my=6  crisp straight bangs right above eye!
      '.OMMM2236MMO............', // my=7
      '.OOMM226MOO.......OO....', // my=8  ear completely clear; sleek cascade behind ear!
      '..OOOOOOO........OMMO...', // my=9
      '.................OM2MO..', // my=10
      '.................OM26MO.', // my=11
      '................OMM26MMO', // my=12
      '................OMM26MMO', // my=13
      '................OMM26SMO', // my=14
      '...............OMMM26SMO', // my=15 drapes cleanly down full neck to withers!
      '...............OMMM26SMO', // my=16
      '...............OMMM26SO.', // my=17
      '..............OMMMM26SO.', // my=18
      '..............OMMMM2SSO.', // my=19
      '..............OMMMMSSO..', // my=20
      '...............OMMSSO...', // my=21
      '................OOOO....'  // my=22
    ],

    // 3. Rainbow Dash: Energetic spiky tricolor mane down the neck!
    spiky: [
      '.....OOO..OOO...........', // my=0  dynamic spikes!
      '....OHHMOOHHMO..........', // my=1
      '...OHMMMMMM22OO.........', // my=2
      '.OOOHMMM222322O.........', // my=3  red + gold + emerald spikes!
      'OHHMMMM223366MO.........', // my=4
      '.OOHMM22666MMO..........', // my=5
      '..OHMM666MMOO...........', // my=6
      '.OHM66MMOO..............', // my=7
      '..OOMMOO..........OOO...', // my=8  spiky tufts bursting behind ear!
      '...OOO...........OM2MO..', // my=9
      '.................OM26MOO', // my=10
      '................OMM266MO', // my=11
      '................OMMM66OO', // my=12
      '...............OOMMM26MO', // my=13
      '...............OMM226MMO', // my=14
      '...............OMMM22MOO', // my=15 dynamic neck spikes onto shoulder!
      '..............OOMMM66MO.', // my=16
      '...............OMMM6SSO.', // my=17
      '...............OOMMSSO..', // my=18
      '.................OOSO...', // my=19
      '...................OO...'  // my=20
    ],

    // 4. Fluttershy / Applejack: Soft curved side-swept bangs + long silky flowing cascade!
    long: [
      '.......OOOOOOO..........', // my=0
      '.....OOHHHHHMMO.........', // my=1
      '....OHHHMMMMMM2O........', // my=2
      '...OHHMMMMMM223O........', // my=3
      '..OHHMMMMM223MMO........', // my=4
      '..OHMMMM223MMOO.........', // my=5
      '.OHMMM22MMOOO...........', // my=6  soft swoop framing side of face
      '.OHMM2MMO...............', // my=7
      '.OMM2MMO..........OO....', // my=8  long silky mane behind ear!
      '.OMMMMO..........OMMO...', // my=9
      '.OOMMO...........OM2MO..', // my=10
      '..OOO...........OMM2MMO.', // my=11
      '................OMM2MMMO', // my=12
      '................OMM2MMMO', // my=13
      '...............OMMM2SMMO', // my=14
      '...............OMMMM2SMO', // my=15
      '..............OMMMMM2SMO', // my=16 drapes luxuriously down full neck & shoulder!
      '..............OMMMMMSSO.', // my=17
      '..............OMMMMSSO..', // my=18
      '..............OMMMSSO...', // my=19
      '..............OMMSSO....', // my=20
      '...............OOSO.....', // my=21
      '................OO......'  // my=22
    ],

    // 5. Pinkie Pie: Super bouncy fluffy cotton-candy curls cascading down full neck!
    poofy: [
      '.....OOOO..OOOO.........', // my=0  bouncy cloud curls!
      '...OOHHHHOOOHHHO........', // my=1
      '..OHHMMMMHHMMMMO........', // my=2
      '.OHHMM22MMMM22MO........', // my=3
      'OHHMM232MMM232MO........', // my=4
      'OHMMM22MMMMMM2O.........', // my=5
      'OHMMMMMMOOOOOO..........', // my=6
      '.OHMMMMO................', // my=7
      '.OOMMMO..........OOOO...', // my=8  fluffy curls behind ear!
      '..OOOO..........OHHHMO..', // my=9
      '................OM232MO.', // my=10
      '................OM22MMMO', // my=11
      '...............OMMMM22MO', // my=12
      '...............OMM232MMO', // my=13
      '..............OOMMM22MMO', // my=14 second lush cotton-candy curl down neck!
      '..............OMMMM232MO', // my=15
      '..............OMMM22MMMO', // my=16
      '..............OMMMMMMMOO', // my=17
      '..............OOMMMMMSSO', // my=18
      '...............OOMMMSSO.', // my=19
      '................OOMSSO..', // my=20 rests right on back!
      '..................OOO...'  // my=21
    ],

    // 6. Rarity: Glamorous curled wave crest + spiral neck ringlets down to shoulder!
    curled: [
      '....OOOOOO..............', // my=0  glamorous front swoop!
      '..OOHHHHHHOO............', // my=1
      '.OHHHMM22MMOO...........', // my=2
      'OHHHMM2332MMOO..........', // my=3
      'OHHMM2322MMMMO..........', // my=4
      'OHMMM22MMMMMO...........', // my=5
      '.OOMMM22MMOO............', // my=6
      '..OOOOOOO...............', // my=7
      '..................OO....', // my=8  elegant curled ringlet behind ear!
      '.................OM2O...', // my=9
      '.................OM23O..', // my=10
      '................OMM22MO.', // my=11
      '................OMM2MMMO', // my=12
      '...............OMMMM2MMO', // my=13
      '...............OMMM232MO', // my=14 lush lower curl resting on shoulder!
      '..............OOMMM22MMO', // my=15
      '..............OMMMMM2MMO', // my=16
      '..............OMMMM2SSO.', // my=17
      '...............OMMMSSO..', // my=18
      '................OM2SO...', // my=19
      '.................OOO....'  // my=20
    ]
  };

  // =========================================================================
  // 6 HAND-CRAFTED LUSH G4 TAIL STYLES (Anchor relative to body: bodyOx + 16, bodyOy + 2)
  // World origin when standing: (31, 23), drawn BEHIND body!
  // =========================================================================

  const TAILS = {
    // 1. Breezy Fluffy Wave (Screenshot Cyan Pony!)
    breezy: [
      '..OOOOOO.....', // y=23
      '.OHHHHHMOO...', // y=24
      'OHHMMM22MMO..', // y=25
      'OMMM22332MMO.', // y=26
      '.OMM2232MMMO.', // y=27
      '..OMMMMMMMMO.', // y=28
      '..OMMMMMMSSO.', // y=29
      '.OOMMMMMSSO..', // y=30
      '.OMMM22MMO...', // y=31
      '.OMM22MMMO...', // y=32
      '..OMMMMMSSO..', // y=33
      '...OOMMMSSO..', // y=34
      '....OOMSSO...', // y=35
      '......OOO....'  // y=36
    ],

    // 2. Sleek Striped Tail (Twilight / Applejack)
    sleek: [
      '..OOOOO......',
      '.OHMMMMOO....',
      'OHMMM26MMO...',
      'OMMM236MMMO..',
      '.OMM236MMMO..',
      '..OMM26MMMO..',
      '..OMM26MMMO..',
      '..OMM26MSSO..',
      '..OMM26MSSO..',
      '..OMM26SSO...',
      '..OMMM2SO....',
      '...OMMSSO....',
      '...OOMSO.....',
      '....OOO......'
    ],

    // 3. Spiky Energetic Tail (Rainbow Dash)
    spiky: [
      '..OOOO.......',
      '.OHMMMOO.....',
      'OHMM22MMOO...',
      'OMM23366MMO..',
      '.OM22666MMOO.',
      '..OM666MMMMO.',
      '..OMM2266MOO.',
      '...OMM22MMO..',
      '..OMM66MMOO..',
      '...OMM6SSO...',
      '....OOMSO....',
      '.....OOO.....'
    ],

    // 4. Long Graceful Flowing Tail (Fluttershy)
    long: [
      '..OOOOO......',
      '.OHHHHMO.....',
      'OHHMMM2MO....',
      'OMMM223MMO...',
      '.OMM223MMO...',
      '..OMM2MMMO...',
      '..OMMMMMMO...',
      '..OMMM2MMO...',
      '..OMMM2SSO...',
      '..OMMMMSSO...',
      '..OMMMSSO....',
      '..OMMSSO.....',
      '.OMMSSO......',
      '.OOMSSO......',
      '..OOMO.......',
      '...OO........'
    ],

    // 5. Poofy Curly Cotton-Candy Tail (Pinkie Pie)
    poofy: [
      '..OOOO.OOO...',
      '.OHHHHOHHMO..',
      'OHMMM22MMMMO.',
      'OMMM232MM2MMO',
      '.OMM22MM232MO',
      '.OOMMMMM22MMO',
      '.OMM22MMMMMO.',
      '.OMM232MMMOO.',
      '..OMM22MMMO..',
      '..OOMMMMSSO..',
      '...OOMMMSSO..',
      '....OOMSSO...',
      '......OOO....'
    ],

    // 6. Curled Elegant Spiral Tail (Rarity)
    curled: [
      '..OOOOO......',
      '.OHHHHMO.....',
      'OHHMM22MO....',
      'OMMM232MMO...',
      '.OMM22MMMO...',
      '..OMMM2MMO...',
      '..OMMM2MMO...',
      '..OMM22SSO...',
      '.OOMM232SO...',
      '.OMM22MMSO...',
      '.OMMMMMSSO...',
      '..OOMMSSO....',
      '....OOOO.....'
    ]
  };

  // =========================================================================
  // SPRITE COMPOSITOR & CACHE
  // =========================================================================

  function createOffscreen(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function renderPonyFrameToCanvas(pal, config, pose, frameIdx, eyeState, earFlick, flapState, happyMouth, facingRight) {
    const c = createOffscreen(SIZE, SIZE);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const isUnicorn = config.species === 'unicorn' || config.species === 'alicorn';
    const isPegasus = config.species === 'pegasus' || config.species === 'alicorn';
    const hasScarf = !!config.scarf;

    const maneGrid = MANES[config.maneStyle] || MANES.breezy;
    const tailGrid = TAILS[config.tailStyle] || TAILS.breezy;
    const markGrid = CUTIE_MARKS[config.cutieMark] || CUTIE_MARKS.cloud;

    // Default offsets (standing idle)
    let bodyOx = 15, bodyOy = 21;
    let headOx = 9, headOy = 8;
    let tailDx = 0, tailDy = 0;
    let maneDx = 0, maneDy = 0;
    let wingFlap = flapState || 0; // 0 = folded, 1 = up, 2 = down

    if (pose === 'idle') {
      // Gentle breathing bob
      if (frameIdx === 1) {
        headOy += 1;
        tailDy += 1;
      }
    } else if (pose === 'trot') {
      const f = frameIdx % 6;
      const bodyBob = [-1, 0, 1, -1, 0, 1][f];
      const headBob = [0, -1, 0, 0, -1, 0][f]; // 1-frame overlapping follow-through!
      const tailBob = [1, 0, -1, 1, 0, -1][f];
      bodyOy += bodyBob;
      headOy += headBob;
      tailDy += tailBob;
      tailDx += (f === 0 || f === 3) ? 1 : 0;
      maneDy += (f === 2 || f === 5) ? 1 : 0;
    } else if (pose === 'walk') {
      const f = frameIdx % 6;
      const bodyBob = [0, -1, 0, 0, -1, 0][f];
      const headBob = [0, 0, -1, 0, 0, -1][f];
      bodyOy += bodyBob;
      headOy += headBob;
      tailDy += (f % 3 === 1) ? 1 : 0;
    } else if (pose === 'hop') {
      bodyOy -= 2;
      headOy -= 3;
      tailDy -= 1;
      tailDx += 1;
      if (isPegasus) wingFlap = (frameIdx % 2 === 0) ? 1 : 2;
    } else if (pose === 'boop') {
      headOx -= 2;
      headOy += 1;
      maneDx -= 1;
    } else if (pose === 'sit') {
      bodyOx = 15; bodyOy = 22;
      headOx = 9; headOy = 9 + (frameIdx === 1 ? 1 : 0);
      tailDx = -1; tailDy = 10;
    } else if (pose === 'lie') {
      bodyOx = 13; bodyOy = 29;
      headOx = 7; headOy = 16 + (frameIdx === 1 ? 1 : 0);
      tailDx = 1; tailDy = 7;
    }

    // ---- LAYER 1: TAIL (behind body) ----
    drawGrid(ctx, tailGrid, bodyOx + 16 + tailDx, bodyOy + 2 + tailDy, pal);

    // ---- LAYER 2: FAR WING (when flapping) ----
    if (isPegasus && wingFlap === 1) {
      drawGrid(ctx, WING_UP_FAR, bodyOx + 8, bodyOy - 9, pal);
    }

    // ---- LAYER 3: FAR LEGS ----
    if (pose === 'idle' || pose === 'boop') {
      drawGrid(ctx, LEG_FF_IDLE, 15, 31, pal);
      drawGrid(ctx, LEG_HF_IDLE, 24, 31, pal);
    } else if (pose === 'trot' || pose === 'walk') {
      const f = frameIdx % 6;
      const farF = LEG_FF_FRAMES[(f + 3) % 6];
      const farH = LEG_HF_FRAMES[(f + 3) % 6];
      drawGrid(ctx, farF.grid, farF.ox, farF.oy + (pose === 'trot' ? (f === 0 || f === 3 ? -1 : 0) : 0), pal);
      drawGrid(ctx, farH.grid, farH.ox, farH.oy + (pose === 'trot' ? (f === 0 || f === 3 ? -1 : 0) : 0), pal);
    } else if (pose === 'hop') {
      drawGrid(ctx, remapToFarLeg(LEG_FN_HOP.grid), LEG_FN_HOP.ox - 3, LEG_FN_HOP.oy - 3, pal);
      drawGrid(ctx, remapToFarLeg(LEG_HN_HOP.grid), LEG_HN_HOP.ox - 3, LEG_HN_HOP.oy - 3, pal);
    } else if (pose === 'sit') {
      drawGrid(ctx, BODY_SIT_FAR, bodyOx, bodyOy, pal);
    }

    // ---- LAYER 4: BODY / TORSO ----
    if (pose === 'sit') {
      drawGrid(ctx, BODY_SIT_NEAR, bodyOx, bodyOy, pal);
      drawGrid(ctx, markGrid, bodyOx + 9, bodyOy + 11, pal);
    } else if (pose === 'lie') {
      drawGrid(ctx, BODY_LIE, bodyOx, bodyOy, pal);
      drawGrid(ctx, markGrid, bodyOx + 11, bodyOy + 5, pal);
    } else {
      drawGrid(ctx, BODY_STAND, bodyOx, bodyOy, pal);
      drawGrid(ctx, markGrid, bodyOx + 10, bodyOy + 6, pal);
    }

    // ---- LAYER 5: NEAR LEGS ----
    if (pose === 'idle') {
      drawGrid(ctx, LEG_FN_IDLE, 18, 31, pal);
      drawGrid(ctx, LEG_HN_IDLE, 27, 30, pal);
    } else if (pose === 'boop') {
      drawGrid(ctx, LEG_FN_BOOP, 12, 31, pal);
      drawGrid(ctx, LEG_HN_IDLE, 27, 30, pal);
    } else if (pose === 'trot' || pose === 'walk') {
      const f = frameIdx % 6;
      const nearF = LEG_FN_FRAMES[f];
      const nearH = LEG_HN_FRAMES[f];
      const lift = (pose === 'trot' && (f === 0 || f === 3)) ? -1 : 0;
      drawGrid(ctx, nearF.grid, nearF.ox, nearF.oy + lift, pal);
      drawGrid(ctx, nearH.grid, nearH.ox, nearH.oy + lift, pal);
    } else if (pose === 'hop') {
      drawGrid(ctx, LEG_FN_HOP.grid, LEG_FN_HOP.ox, LEG_FN_HOP.oy - 2, pal);
      drawGrid(ctx, LEG_HN_HOP.grid, LEG_HN_HOP.ox, LEG_HN_HOP.oy - 2, pal);
    }

    // ---- LAYER 6: NEAR WING (Pegasus / Alicorn) ----
    if (isPegasus) {
      const wx = pose === 'lie' ? bodyOx + 8 : bodyOx + 6;
      const wy = pose === 'sit' ? bodyOy + 5 : pose === 'lie' ? bodyOy + 2 : bodyOy + 3;
      if (wingFlap === 1) {
        drawGrid(ctx, WING_UP, bodyOx + 5, bodyOy - 7, pal);
      } else if (wingFlap === 2) {
        drawGrid(ctx, WING_DOWN, bodyOx + 5, bodyOy - 2, pal);
      } else {
        drawGrid(ctx, WING_FOLDED, wx, wy, pal);
      }
    }

    // ---- LAYER 7: WINTER SCARF (Optional) ----
    if (hasScarf) {
      const sway = (pose === 'trot' || pose === 'hop') && (frameIdx % 2 === 1);
      const sx = pose === 'lie' ? bodyOx + 2 : bodyOx;
      const sy = pose === 'lie' ? bodyOy + 1 : bodyOy + 1;
      drawGrid(ctx, sway ? SCARF_BODY_SWAY : SCARF_BODY, sx, sy, pal);
    }

    // ---- LAYER 8: G4 HEAD + EXPRESSIVE EYE + BLUSH ----
    drawGrid(ctx, earFlick ? HEAD_EAR_FLICK : HEAD_BASE, headOx, headOy, pal);
    const eyeGrid = EYES[eyeState] || EYES.open;
    drawGrid(ctx, eyeGrid, headOx + 3, headOy + 6, pal);
    if (happyMouth || pose === 'boop' || eyeState === 'happy') {
      drawGrid(ctx, MOUTH_HAPPY, headOx, headOy + 11, pal);
    }

    // ---- LAYER 9: FLUFFY G4 MANE ----
    drawGrid(ctx, maneGrid, headOx - 3 + maneDx, headOy - 4 + maneDy, pal);

    // ---- LAYER 10: UNICORN HORN (emerges cleanly out of forehead bangs!) ----
    if (isUnicorn) {
      drawGrid(ctx, HORN_SPRITE, headOx - 1, headOy - 4, pal);
    }

    // ---- OPTIONAL HORIZONTAL FLIP FOR FACING RIGHT ----
    if (!facingRight) return c;

    const flipped = createOffscreen(SIZE, SIZE);
    const fctx = flipped.getContext('2d');
    fctx.imageSmoothingEnabled = false;
    fctx.translate(SIZE, 0);
    fctx.scale(-1, 1);
    fctx.drawImage(c, 0, 0);
    return flipped;
  }

  // Sprite cache manager per pony config
  class PonySpriteBank {
    constructor(config) {
      this.setConfig(config);
    }

    setConfig(config) {
      this.config = Object.assign({}, config);
      this.pal = global.PonyPalette.buildPonyPalette(this.config);
      this.cache = new Map();
    }

    getFrame(pose, frameIdx, eyeState, earFlick, flapState, happyMouth, facingRight) {
      const key = `${pose}|${frameIdx}|${eyeState}|${earFlick ? 1 : 0}|${flapState}|${happyMouth ? 1 : 0}|${facingRight ? 1 : 0}`;
      let img = this.cache.get(key);
      if (!img) {
        img = renderPonyFrameToCanvas(
          this.pal, this.config, pose, frameIdx,
          eyeState, earFlick, flapState, happyMouth, facingRight
        );
        this.cache.set(key, img);
      }
      return img;
    }
  }

  global.PonySprites = {
    SIZE,
    PonySpriteBank,
    MANE_STYLES: [
      { id: 'breezy', label: '青云微风' },
      { id: 'bangs', label: '齐刘海星辰' },
      { id: 'spiky', label: '疾风刺猬' },
      { id: 'long', label: '柔顺长鬃' },
      { id: 'poofy', label: '棉花糖卷' },
      { id: 'curled', label: '华丽大波浪' }
    ],
    TAIL_STYLES: [
      { id: 'breezy', label: '微风波浪' },
      { id: 'sleek', label: '柔顺直尾' },
      { id: 'spiky', label: '疾风短刺' },
      { id: 'long', label: '优雅长尾' },
      { id: 'poofy', label: '蓬松卷云' },
      { id: 'curled', label: '旋卷礼尾' }
    ],
    CUTIE_MARK_LIST: [
      { id: 'cloud', label: '云朵' },
      { id: 'star', label: '星辰' },
      { id: 'bolt', label: '闪电云' },
      { id: 'butterfly', label: '蝴蝶' },
      { id: 'balloon', label: '气球' },
      { id: 'diamond', label: '钻石' },
      { id: 'apple', label: '苹果' }
    ]
  };
})(window);
