(function (global) {
  'use strict';

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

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

  function flipCanvas(src) {
    const { c, ctx } = makeCanvas(src.width, src.height);
    ctx.translate(src.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(src, 0, 0);
    return c;
  }

  function drawShadow(ctx, cx, cy, rx, ry, alpha) {
    ctx.fillStyle = `rgba(38, 60, 92, ${alpha || 0.24})`;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1) ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // =========================================================================
  // AUTHENTIC MLP G4 PALETTES FOR TWILIGHT SPARKLE & PINKIE PIE
  // =========================================================================
  function getCharacterPal(charId, outlineMode) {
    const isDarkInk = outlineMode === 'retro';
    const isSoftPlum = outlineMode === 'chibi';
    const isHiBit = outlineMode === 'hibit';

    if (charId === 'twilight') {
      const outCoat = isDarkInk ? '#2b1e38' : (isSoftPlum ? '#633d82' : '#573782');
      const outMane = isDarkInk ? '#1d1833' : (isSoftPlum ? '#202652' : '#181e45');
      return {
        // Coat: iconic G4 lavender
        'o': outCoat,
        'p': isHiBit ? '#8d64b8' : outCoat, // sel-out lighter top outline
        'h': '#e3c8ff',
        'c': '#cfa3f5',
        's': '#b27fe0',
        'f': '#9c69cc',
        'd': isDarkInk ? '#2b1e38' : '#4a2d73',
        'e': '#e8a8d8', // soft inner ear
        'b': '#f28cc6', // cute cheek blush
        'm': '#6b3e96', // smile / nostril
        // Horn
        'u': '#d9b5fc',
        'U': '#f2e0ff',
        'v': outCoat,
        // Eyes: rich G4 violet
        'L': '#211533',
        'W': '#ffffff',
        'P': '#170e26',
        'D': '#4c1f7a',
        'I': '#7338ad',
        'G': '#b478e8',
        'g': '#d8b0ff',
        // Mane: midnight indigo + iconic magenta & orchid stripes!
        'O': outMane,
        'q': isHiBit ? '#3c4c96' : outMane, // sel-out hair top
        'H': '#4c5da8',
        'M': '#2b3975',
        'S': '#1e2859',
        '2': '#e6459b', // vibrant magenta stripe
        '3': '#ff7ec4', // magenta highlight
        '4': '#bd2a7a', // magenta shadow
        '6': '#7c4cc4', // orchid purple secondary stripe
        '7': '#5b329c',
        // Cutie mark (6-point star)
        'k': '#f24ba3',
        'K': '#ffffff',
        'j': '#ffd6f0',
        // Cozy winter scarf (crimson & gold)
        'r': '#d9456b',
        'R': '#f57393',
        'x': '#a62a4b',
        'X': isDarkInk ? '#2b1e38' : '#661a31',
        'y': '#ffe184',
        'Y': '#e0b84c'
      };
    } else {
      // PINKIE PIE: iconic G4 bubblegum cotton-candy pink!
      const outCoat = isDarkInk ? '#361c30' : (isSoftPlum ? '#994772' : '#964270');
      const outMane = isDarkInk ? '#301428' : (isSoftPlum ? '#871c52' : '#7d194d');
      return {
        'o': outCoat,
        'p': isHiBit ? '#d678a7' : outCoat,
        'h': '#ffd9eb',
        'c': '#fab7d5',
        's': '#e88eb8',
        'f': '#d676a4',
        'd': isDarkInk ? '#361c30' : '#7d335c',
        'e': '#f598be',
        'b': '#ff78a8',
        'm': '#9c3e6c',
        'u': '#fab7d5', 'U': '#ffd9eb', 'v': outCoat,
        // Eyes: bright G4 sky blue!
        'L': '#291529',
        'W': '#ffffff',
        'P': '#121c2e',
        'D': '#196db5',
        'I': '#35a6eb',
        'G': '#82d7ff',
        'g': '#c4eeff',
        // Mane: bouncy berry-rose cotton candy curls!
        'O': outMane,
        'q': isHiBit ? '#c73278' : outMane,
        'H': '#ff87be',
        'M': '#eb4991',
        'S': '#c4296f',
        '2': '#ff6bae', // inner curl highlight
        '3': '#ffb3d6', // glossy curl sheen
        '4': '#a81d5c', // deep curl crease
        '6': '#f55da0',
        '7': '#b82567',
        // Cutie mark (3 party balloons: blue & yellow!)
        'k': '#47c2f5',
        'K': '#ffe252',
        'j': '#ffffff',
        // Cozy winter scarf (sky blue & cream!)
        'r': '#3d9ae8',
        'R': '#75c2ff',
        'x': '#256fb3',
        'X': isDarkInk ? '#2b1e38' : '#1b4778',
        'y': '#fff2a6',
        'Y': '#e8cf68'
      };
    }
  }

  // =========================================================================
  // STYLE A: CLASSIC PONY TOWN STYLE (48x48, uses our enhanced PonySprites engine!)
  // =========================================================================
  function renderStyleA(charId, opts) {
    const presetBase = global.PonyPalette.PONY_PRESETS.find(p => p.id === charId);
    const cfg = Object.assign({}, presetBase, {
      species: charId === 'twilight' ? (opts.alicorn ? 'alicorn' : 'unicorn') : 'earth',
      scarf: !!opts.scarf
    });
    const bank = new global.PonySprites.PonySpriteBank(cfg);
    let pose = opts.pose || 'idle';
    let eye = opts.eye || 'open';
    let flap = 0;
    let happyMouth = false;
    if (pose === 'happy') {
      pose = 'boop';
      eye = 'happy';
      happyMouth = true;
    } else if (pose === 'blink') {
      pose = 'idle';
      eye = 'blink';
    }
    const raw = bank.getFrame(pose, opts.frame || 0, eye, false, flap, happyMouth, !!opts.facingRight);
    const { c, ctx } = makeCanvas(48, 48);
    drawShadow(ctx, 24, 43, pose === 'sit' ? 10 : 11, 3.2, 0.24);
    ctx.drawImage(raw, 0, 0);
    return c;
  }

  // =========================================================================
  // STYLE B: CHIBI / KAWAII SUPER-DEFORMED PLUSHIE PIXEL (40x40, 2-head-tall!)
  // Giant squishy round head, huge glittering 6x7 jewel eyes, rosy cheeks,
  // plump mini body, stubby bouncy hooves, extra-fluffy oversized mane & tail!
  // =========================================================================
  const CHIBI = {
    // Big round squishy head (anchor ox=7, oy=7 -> x:7..26, y:7..24)
    head: [
      '............ooo....', // y=7  oversized cute perky ear!
      '...........ohcco...', // y=8
      '....ooooooohceco...', // y=9  big round crown
      '..oohhhhhhhcceco...', // y=10
      '.ohhhcccccccceco...', // y=11
      '.ohcccccccccccco...', // y=12
      'ohccccccccccccco...', // y=13
      'ohccccccccccccco...', // y=14
      'ohccccccccccccco...', // y=15
      'ohccccccccccccco...', // y=16
      'oohcccccccccccco...', // y=17 tiny cute button snout!
      'ohccccccccccccco...', // y=18
      'occcccccccccccso...', // y=19
      '.omccbbccccccsso...', // y=20 rosy oval blush + cute tiny smile!
      '..oocbbccccccso....', // y=21
      '...oocccccccso.....', // y=22 squishy round chin
      '.....ooooooo.......'  // y=23
    ],
    // Giant sparkling 6x7 chibi jewel eye! (headOx + 2, headOy + 6 => 9, 13)
    eyes: {
      open: [
        '.LLLL.',
        'LDDWWL',
        'LWWPDL',
        'LWPPIL',
        'LIIPWL',
        'LGGGWL',
        '.sLLs.'
      ],
      blink: [
        '......',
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
        'bb..bb',
        '......',
        '......'
      ]
    },
    horn: [
      '.v...',
      'vUv..',
      '.vuv.',
      '.vUuv',
      '..vv.'
    ],
    wing: [
      '.oooo..',
      'ohhhco.',
      'occcoco',
      '.ossso.',
      '..ooo..'
    ],
    // Plump mini jellybean torso (anchor ox=13, oy=22 -> x:13..29, y:22..33)
    body: [
      '..oooo.........',
      '.ohccco...oooo.',
      'ohccccoooohhcco',
      'ohcccccccccccso',
      'occccccccccccso',
      'occccccccccccso',
      'oscccccccccccso',
      '.ossssccccssso.',
      '..ooooooooooo..'
    ],
    bodySit: [
      '..oooo........',
      '.ohccco.......',
      'ohccccco......',
      'ohccccccoo....',
      'occcccccchho..',
      'occccccccccso.',
      '.ohcoccoccpso.',
      '.occsooccccso.',
      '.occsocccccso.',
      '.occoccssssso.',
      '.oscoosssssso.',
      '..ooo.oooooo..'
    ],
    scarf: [
      '.XXXXX.......',
      'XRryrRX......',
      'XrryrrXX.....',
      '.XxyyxxrX....',
      '..XXXXXrX....',
      '......XyX....',
      '.......XX....'
    ],
    // Stubby adorable bouncy hooves (4 trot phases!)
    legsIdle: {
      ff: { ox: 13, oy: 29, g: ['dff', 'dff', 'dff', 'dff', 'dff', '.dd'] },
      hf: { ox: 22, oy: 29, g: ['dff', 'dff', 'dff', 'dff', 'dff', '.dd'] },
      fn: { ox: 15, oy: 29, g: ['hcco', 'ccso', 'ocso', 'occo', 'occo', 'osco', '.ooo'] },
      hn: { ox: 24, oy: 28, g: ['.cco', 'ccco', '.cco', 'ocso', 'occo', 'occo', 'osco', '.ooo'] }
    },
    legsTrot: [
      {
        fn: { ox: 13, oy: 29, g: ['..hcco', '.occso', 'occo..', 'osco..', '.ooo..'] },
        hn: { ox: 25, oy: 28, g: ['cco..', '.ccco', '..oco', '..osco', '...ooo'] },
        ff: { ox: 15, oy: 28, g: ['dff.', '.dff', '..dff', '..dd'] },
        hf: { ox: 20, oy: 28, g: ['.dff', 'dff.', 'dff.', '.dd.'] }
      },
      {
        fn: { ox: 15, oy: 29, g: ['hcco', 'ccso', 'occo', 'occo', 'osco', '.ooo'] },
        hn: { ox: 24, oy: 28, g: ['.cco', 'ccco', 'ocso', 'occo', 'osco', '.ooo'] },
        ff: { ox: 13, oy: 29, g: ['dff', 'dff', 'dff', 'dff', '.dd'] },
        hf: { ox: 22, oy: 29, g: ['dff', 'dff', 'dff', 'dff', '.dd'] }
      },
      {
        fn: { ox: 16, oy: 29, g: ['hcco.', '.ocso', '.occo', '..osco', '...ooo'] },
        hn: { ox: 22, oy: 28, g: ['..cco', '.ccco', 'ocso.', 'occo.', 'osco.', '.ooo.'] },
        ff: { ox: 11, oy: 28, g: ['..dff', '.dff.', 'dff..', '.dd..'] },
        hf: { ox: 23, oy: 28, g: ['dff..', '.dff.', '..dff', '...dd'] }
      },
      {
        fn: { ox: 14, oy: 29, g: ['.hcco', 'occso', 'occo.', 'osco.', '.ooo.'] },
        hn: { ox: 24, oy: 28, g: ['.cco', 'ccco', 'ocso', 'occo', 'osco', '.ooo'] },
        ff: { ox: 13, oy: 29, g: ['dff', 'dff', 'dff', 'dff', '.dd'] },
        hf: { ox: 22, oy: 29, g: ['dff', 'dff', 'dff', 'dff', '.dd'] }
      }
    ],
    // Oversized fluffy Twilight Chibi mane (headOx - 3, headOy - 4 => 4, 3)
    // Ear sits cleanly at mx = 14..18, my = 4..8; neck cascade flows behind ear down to back!
    maneTwilight: [
      '......OOOOOOOO.........',
      '....OOHHMMMMMMO........',
      '...OHHHMMMMMMMO........',
      '..OHMMMMM226MMMO.......',
      '.OHMMMMM2236MMO........',
      '.OMMMMM2236MMO.........',
      '.OMMMM2236MMOO.........',
      '.OMMM2236MMO...........',
      '.OOMM226MOO.......OO...',
      '..OOOOOOO........OM2O..',
      '.................OM26O.',
      '.................OM26MO',
      '................OMM26MO',
      '................OMM26SO',
      '...............OMMM26SO',
      '...............OMMM26SO',
      '...............OMMMM2SO',
      '...............OMMMMSSO',
      '................OMMSSO.',
      '.................OOOO..'
    ],
    tailTwilight: [
      '.OOOOOO....',
      'OHMMMMOO...',
      'OMMM26MMO..',
      '.OMM236MMO.',
      '..OMM26MMO.',
      '..OMM26SSO.',
      '..OMM26SO..',
      '...OMMSSO..',
      '....OOMO...',
      '.....OO....'
    ],
    // Giant plushie cloud-puff Pinkie Chibi mane flowing down full neck!
    manePinkie: [
      '....OOOOO..OOOOO.......',
      '..OOHHHHHOOHHHHHO......',
      '.OHHMMMMMHHMMMMMO......',
      'OHHMM232MMMM232MO......',
      'OHMMM22MMMMMM22MO......',
      'OHMMMMMM22MMMMMO.......',
      'OHMMMMM232MMOOO........',
      '.OHMMMM22MOO...........',
      '.OOMMMMMOO.......OOOO..',
      '..OOOOOO........OHHHMO.',
      '................OM232MO',
      '................OM22MMO',
      '...............OMMM22MO',
      '...............OMM232MO',
      '..............OOMM22MMO',
      '..............OMMM232MO',
      '..............OMMMM22SO',
      '...............OOMMMSSO',
      '................OOMSSO.',
      '..................OOO..'
    ],
    tailPinkie: [
      '..OOOO.OOOO..',
      '.OHHHHOHHHMO.',
      'OHMMM22MMMMMO',
      'OMMM232MM232O',
      'OMMM22MMM22MO',
      '.OMM22MMMMMOO',
      '.OMM232MMMSSO',
      '..OOMMMMMSSO.',
      '...OOMMMSSO..',
      '.....OOOOO...'
    ],
    markTwilight: ['..k..', 'KkkkK', '.kkk.', 'k.K.k'],
    markPinkie: ['.k.K.', 'kkjKK', '.k.K.']
  };

  function renderStyleB(charId, opts) {
    const pal = getCharacterPal(charId, 'chibi');
    const { c, ctx } = makeCanvas(40, 40);
    const pose = opts.pose || 'idle';
    const f = (opts.frame || 0) % 4;
    const isTwi = charId === 'twilight';

    let bodyOx = 13, bodyOy = 22;
    let headOx = 7, headOy = 7;
    let tailDx = 0, tailDy = 0;

    if (pose === 'idle' || pose === 'blink') {
      if (f % 2 === 1) { headOy += 1; tailDy += 1; }
    } else if (pose === 'trot') {
      const bob = [-1, 0, -1, 1][f];
      bodyOy += bob;
      headOy += [0, -1, 0, 1][f];
      tailDy += [1, 0, 1, -1][f];
    } else if (pose === 'sit') {
      bodyOy = 23;
      headOy = 8 + (f % 2);
      tailDx = -4;
      tailDy = 4;
    } else if (pose === 'happy') {
      headOx -= 1;
      headOy -= 1;
      bodyOy -= 1;
    }

    drawShadow(ctx, 20, 35, 9, 2.8, 0.23);

    // 1. Big Fluffy Tail
    drawGrid(ctx, isTwi ? CHIBI.tailTwilight : CHIBI.tailPinkie, bodyOx + 13 + tailDx, bodyOy + 1 + tailDy, pal);

    // 2. Far Legs
    if (pose === 'trot') {
      const lt = CHIBI.legsTrot[f];
      drawGrid(ctx, lt.ff.g, lt.ff.ox, lt.ff.oy, pal);
      drawGrid(ctx, lt.hf.g, lt.hf.ox, lt.hf.oy, pal);
    } else if (pose !== 'sit') {
      drawGrid(ctx, CHIBI.legsIdle.ff.g, CHIBI.legsIdle.ff.ox, CHIBI.legsIdle.ff.oy, pal);
      drawGrid(ctx, CHIBI.legsIdle.hf.g, CHIBI.legsIdle.hf.ox, CHIBI.legsIdle.hf.oy, pal);
    }

    // 3. Plump Mini Body
    if (pose === 'sit') {
      drawGrid(ctx, CHIBI.bodySit, bodyOx, bodyOy, pal);
      drawGrid(ctx, isTwi ? CHIBI.markTwilight : CHIBI.markPinkie, bodyOx + 7, bodyOy + 5, pal);
    } else {
      drawGrid(ctx, CHIBI.body, bodyOx, bodyOy, pal);
      drawGrid(ctx, isTwi ? CHIBI.markTwilight : CHIBI.markPinkie, bodyOx + 8, bodyOy + 3, pal);
    }

    // 4. Near Legs
    if (pose === 'trot') {
      const lt = CHIBI.legsTrot[f];
      drawGrid(ctx, lt.fn.g, lt.fn.ox, lt.fn.oy, pal);
      drawGrid(ctx, lt.hn.g, lt.hn.ox, lt.hn.oy, pal);
    } else if (pose !== 'sit') {
      drawGrid(ctx, CHIBI.legsIdle.fn.g, CHIBI.legsIdle.fn.ox, CHIBI.legsIdle.fn.oy, pal);
      drawGrid(ctx, CHIBI.legsIdle.hn.g, CHIBI.legsIdle.hn.ox, CHIBI.legsIdle.hn.oy, pal);
    }

    // 5. Alicorn Wing (if toggled for Twilight)
    if (isTwi && opts.alicorn) {
      drawGrid(ctx, CHIBI.wing, bodyOx + 5, bodyOy + 2, pal);
    }

    // 6. Optional Scarf
    if (opts.scarf) {
      drawGrid(ctx, CHIBI.scarf, bodyOx, bodyOy + 1, pal);
    }

    // 7. Big Squishy Chibi Head + Huge Jewel Eyes
    drawGrid(ctx, CHIBI.head, headOx, headOy, pal);
    const eyeKey = pose === 'blink' ? 'blink' : (pose === 'happy' ? 'happy' : 'open');
    drawGrid(ctx, CHIBI.eyes[eyeKey], headOx + 2, headOy + 6, pal);

    // 8. Oversized Fluffy Chibi Mane!
    drawGrid(ctx, isTwi ? CHIBI.maneTwilight : CHIBI.manePinkie, headOx - 3, headOy - 4, pal);

    // 9. Horn (Twilight - emerges cleanly out of forehead bangs!)
    if (isTwi) {
      drawGrid(ctx, CHIBI.horn, headOx - 1, headOy - 3, pal);
    }

    return opts.facingRight ? flipCanvas(c) : c;
  }

  // =========================================================================
  // STYLE C: HI-BIT SHOW-ACCURATE G4 LUXURY PIXEL (64x64, ~52px tall!)
  // True MLP:FiM G4 proportions, 8x9 detailed triple-lash show eyes, sel-out
  // highlights, 4-tone painterly shading, sculpted curls & feathered wing!
  // =========================================================================
  const HIBIT = {
    // Graceful G4 mare head with upturned cute nose & tall perky ear (ox=11, oy=10 -> x:11..34, y:10..31)
    head: [
      '................ppp.....', // y=10 delicate G4 ear tip (sel-out!)
      '...............phhco....', // y=11
      '..............phhceco...', // y=12
      '.....ppppppp.phccceco...', // y=13 smooth rounded crown + inner ear
      '...pphhhhhhhhpcccceco...', // y=14
      '..phhhcccccccccccceco...', // y=15
      '.phhcccccccccccccccco...', // y=16
      '.phccccccccccccccccco...', // y=17
      'phccccccccccccccccccco..', // y=18
      'phccccccccccccccccccco..', // y=19
      '.phccccccccccccccccccso.', // y=20 graceful nose slope!
      '.phccccccccccccccccccso.', // y=21
      'pphccccccccccccccccccso.', // y=22 cute upturned G4 mare button muzzle!
      'ohccccccccccccccccccsso.', // y=23
      'ocmccccccccccccccccssso.', // y=24 tiny dainty nostril dot 'm'
      'occcccccccbccccccccssso.', // y=25
      '.ocmmccccbbbccccccssso..', // y=26 sweet G4 smile + soft blush!
      '..oocccccbbccccccssso...', // y=27
      '...oooccccccccccssso....', // y=28 rounded jaw
      '......oosssssssssoo.....', // y=29
      '........ooooooooo.......'  // y=30
    ],
    // GORGEOUS 8x9 MLP:FiM Show-Accurate G4 Eye! (headOx + 4, headOy + 7 => 15, 17)
    // Features: curved double/triple eyelashes on outer right, 3-tone gradient iris, 2 crisp catchlights!
    eyes: {
      open: [
        '..LLLLL..', // curved upper lid + lashes
        '.LDDDDWLL', // outer upper lash wing!
        'LWWPDDWWL', // big glossy oval top-left white catchlight!
        'LWWPPDWWL', // deep pupil + upper iris + white sclera + middle lash!
        'LIDPPIWW.', // rich mid iris
        'LIIGGIWW.', // luminous lower iris gradient
        'LGGgGWW..', // glowing lower crescent + subtle second sparkle!
        '.LGggW...', // tiny bottom highlight
        '..sLLs...'  // soft lower lash rim
      ],
      blink: [
        '.........',
        '.........',
        '.........',
        '.........',
        '.........',
        'L......LL',
        '.L....LL.',
        '..LLLL...',
        '.........'
      ],
      happy: [
        '.........',
        '.........',
        '..LLLL...',
        '.L....LL.',
        'L......L.',
        '.bb..bb..',
        '.........',
        '.........',
        '.........'
      ]
    },
    horn: [
      '..p.....',
      '.pUp....',
      '.pUup...',
      '..puup..',
      '..pUuup.',
      '...puup.',
      '...pUuup',
      '....vuv.'
    ],
    // Graceful slender G4 neck & sculpted barrel torso (ox=19, oy=28 -> x:19..45, y:28..45)
    body: [
      '...oooo...................', // y=28 slender neck
      '..phccco..................', // y=29
      '..phccco..................', // y=30
      '..phccco..................', // y=31
      '.phccccoo.......pppppp....', // y=32 graceful back dip & rounded flank!
      '.phcccccoooppppphhhhhhpo..', // y=33
      'phccccccccchhhhhhccccccho.', // y=34
      'phccccccccccccccccccccccso', // y=35
      'occcccccccccccccccccccccso', // y=36
      'occcccccccccccccccccccccso', // y=37
      'occcccccccccccccccccccccso', // y=38
      'occcccccccccccccccccccccso', // y=39
      '.osccccccccccccccccccccsso', // y=40 chest curve & rounded hip
      '.ossscccccccccccccccccssso', // y=41
      '..ooossssssccccccssssssoo.', // y=42 belly shadow
      '......oooooooooooooooo....'  // y=43
    ],
    bodySit: [
      '...oooo.............',
      '..phccco............',
      '..phccco............',
      '.phccccco...........',
      '.phccccccoo.........',
      'phccccccccco........',
      'phccccccccccoo......',
      'occccccccccccco.....',
      'occcccccccccchhpo...',
      '.occccccccccccccho..',
      '.osccccccccccccccso.',
      '..ohccoocccccccccso.',
      '..occcsooscccccccso.',
      '..occcso.occcccccso.',
      '..occcso.occcccccso.',
      '..occcso.osccccccso.',
      '..occcsooooscccccso.',
      '..occccooccooscccso.',
      '..occccoocccsooscco.',
      '..occccooccccsossso.',
      '..oscccooscccssssso.',
      '...ooooo.oooooooooo.'
    ],
    // Multi-layered feathered G4 Alicorn wing! (bodyOx + 8, bodyOy + 4)
    wing: [
      '...pppppp....',
      '..phhhhhhpo..',
      '.phhhcccccho.',
      'phhcccccoocco',
      'occccccooccco',
      '.osccccoocco.',
      '..ossssoooo..',
      '....oooooo...'
    ],
    scarf: [
      '..XXXXX...........',
      '.XRryrRX..........',
      'XRrryrrXXX........',
      '.XxxyyxxrrX.......',
      '..XXXXXXrryX......',
      '.......XrrrxX.....',
      '........XxyxX.....',
      '.........XrrX.....',
      '..........XX......'
    ],
    // Graceful slender G4 mare legs with authentic curved hind hock!
    legsIdle: {
      ff: {
        ox: 19, oy: 41, g: [
          '.dfff.', '.dfff.', '.dfff.', '.dfff.', '.dfff.', '.dfff.',
          'dffff.', 'dffff.', 'dffff.', 'dffff.', 'dffff.', 'dffff.',
          'dffff.', 'dffff.', 'dffff.', '.dddd.'
        ]
      },
      hf: {
        ox: 34, oy: 40, g: [
          '.dffff..', '.dffff..', '..dffff.', '..dffff.', '...dfff.', '...dfff.',
          '..dffff.', '..dffff.', '..dffff.', '..dffff.', '..dffff.', '..dffff.',
          '..dffff.', '..dffff.', '..dffff.', '...dddd.'
        ]
      },
      fn: {
        ox: 23, oy: 41, g: [
          '.hccco', '.cccso', 'occcso', 'occcso', 'occcso', 'occcso',
          'occcso', 'occcso', 'occcso', 'occcco', 'occcco', 'occcco',
          'occcco', 'occcco', 'osccco', 'osccco', '.ooooo'
        ]
      },
      hn: {
        ox: 37, oy: 39, g: [
          '.cccco...', 'ccccco...', '.ccccco..', '..ccccoo.', '..scccco.',
          '...cccco.', '...scccco', '..occcso.', '..occcso.', '..occcso.',
          '..occcso.', '..occcco.', '..occcco.', '..occcco.', '..occcco.',
          '..osccco.', '..osccco.', '...ooooo.'
        ]
      }
    },
    // 4-frame fluid Hi-Bit trot legs!
    legsTrot: [
      {
        fn: {
          ox: 18, oy: 41, g: [
            '......hccco', '.....occcso', '....occcso.', '....occcso.',
            '...occcso..', '..occcso...', '..occcso...', '.occcco....',
            '.occcco....', 'occcco.....', 'occcco.....', 'osccco.....',
            '.ooooo.....'
          ]
        },
        hn: {
          ox: 37, oy: 39, g: [
            '.cccco......', 'ccccco......', '.ccccco.....', '..ccccco....',
            '...scccco...', '....cccco...', '....occcso..', '.....occcso.',
            '.....occcco.', '......occcco', '......occcco', '......osccco',
            '.......ooooo'
          ]
        },
        ff: {
          ox: 22, oy: 40, g: [
            'dfff....', '.dfff...', '..dfff..', '..dfff..', '...dfff.',
            '...dfff.', '....dfff', '....dfff', '....dfff', '.....ddd'
          ]
        },
        hf: {
          ox: 31, oy: 39, g: [
            '....dfff', '...dffff', '..dffff.', '..dfff..', '.dfff...',
            '.dfff...', 'dffff...', 'dffff...', 'dffff...', '.dddd...'
          ]
        }
      },
      {
        fn: {
          ox: 22, oy: 41, g: [
            '.hccco', '.cccso', 'occcso', 'occcso', 'occcso', 'occcso',
            'occcso', 'occcco', 'occcco', 'occcco', 'occcco', 'osccco',
            '.ooooo'
          ]
        },
        hn: {
          ox: 36, oy: 39, g: [
            '.cccco..', 'ccccco..', '.ccccco.', '..ccccoo', '...cccco',
            '..occcso', '..occcso', '..occcco', '..occcco', '..occcco',
            '..osccco', '...ooooo'
          ]
        },
        ff: {
          ox: 19, oy: 40, g: [
            '.dfff', '.dfff', '.dfff', 'dffff', 'dffff', 'dffff',
            'dffff', 'dffff', 'dffff', '.dddd'
          ]
        },
        hf: {
          ox: 34, oy: 39, g: [
            '.dffff.', '..dffff', '...dfff', '..dffff', '..dffff',
            '..dffff', '..dffff', '..dffff', '..dffff', '...dddd'
          ]
        }
      },
      {
        fn: {
          ox: 24, oy: 41, g: [
            'hccco....', 'cccso....', '.occcso..', '..occcso.', '..occcso.',
            '...occcso', '...occcco', '....occcco', '....occcco', '....osccco',
            '.....ooooo'
          ]
        },
        hn: {
          ox: 33, oy: 39, g: [
            '....cccco', '...ccccco', '...ccccco', '..ccccoo.', '.occcso..',
            '.occcso..', 'occcso...', 'occcco...', 'occcco...', 'occcco...',
            'osccco...', '.ooooo...'
          ]
        },
        ff: {
          ox: 16, oy: 40, g: [
            '....dfff', '...dfff.', '..dfff..', '..dfff..', '.dffff..',
            'dffff...', 'dffff...', 'dffff...', '.dddd...'
          ]
        },
        hf: {
          ox: 35, oy: 39, g: [
            'dffff....', '.dffff...', '..dffff..', '...dfff..', '...dffff.',
            '....dffff', '....dffff', '.....dfff', '......ddd'
          ]
        }
      },
      {
        fn: {
          ox: 21, oy: 41, g: [
            '..hccco', '.occcso', '.occcso', 'occcso.', 'occcco.',
            '.occcco', '..occcco', '..osccco', '...ooooo'
          ]
        },
        hn: {
          ox: 37, oy: 39, g: [
            '.cccco...', 'ccccco...', '.ccccco..', '..ccccoo.', '..scccco.',
            '...cccco.', '..occcso.', '..occcso.', '..occcco.', '..occcco.',
            '..occcco.', '..osccco.', '...ooooo.'
          ]
        },
        ff: {
          ox: 19, oy: 40, g: [
            '.dfff', '.dfff', '.dfff', 'dffff', 'dffff', 'dffff',
            'dffff', 'dffff', 'dffff', '.dddd'
          ]
        },
        hf: {
          ox: 34, oy: 39, g: [
            '.dffff.', '..dffff', '...dfff', '..dffff', '..dffff',
            '..dffff', '..dffff', '..dffff', '..dffff', '...dddd'
          ]
        }
      }
    ],
    // Show-accurate Hi-Bit Twilight Mane (headOx - 4, headOy - 5 => 7, 5)
    // Ear sits cleanly at mx = 18..24, my = 5..10; sleek neck cascade flows all the way down to withers (my=30)!
    maneTwilight: [
      '........qqqqqqqqq.............',
      '......qqHHMMMMMMMqq...........',
      '.....qHHHMMMMMMMMMO...........',
      '....qHHMMMMMM2226MO...........',
      '...qHHMMMMMM22336MO...........',
      '..qHMMMMMMM223366MO...........',
      '..qMMMMMMM223366MO............',
      '.qOMMMMMM223266MO.............',
      '.OMMMMMM222266MO..............',
      '.OMMMMM222266MMOO.............',
      '.OMMMM222266MMO.........OO....',
      '.OOMMM22266MOO.........OMMO...',
      '..OOMM2266MOO..........OM2MO..',
      '...OOOOOOOOO..........OMM26MO.',
      '......................OMM26MMO',
      '.....................OMMM26MMO',
      '.....................OMMM26MMO',
      '.....................OMMM26SMO',
      '....................OMMMM26SMO',
      '....................OMMMM26SMO',
      '....................OMMMM26SMO',
      '...................OMMMMM26SO.',
      '...................OMMMMM26SO.',
      '...................OMMMMM26SO.',
      '..................OMMMMMM2SSO.',
      '..................OMMMMMMSSO..',
      '..................OMMMMMSSO...',
      '...................OMMMSSO....',
      '...................OOMSSO.....',
      '.....................OOO......'
    ],
    tailTwilight: [
      '..qqqqqqq........',
      '.qHHMMMMMqq......',
      'qHHMMM226MMO.....',
      'OMMMM2236MMMO....',
      '.OMMM2236MMMMO...',
      '..OMMM226MMMMO...',
      '..OMMM226MMMMO...',
      '..OMMM226MMMMO...',
      '..OMMM226MMSSO...',
      '..OMMM226MMSSO...',
      '..OMMM226MSSO....',
      '..OMMM226SSO.....',
      '...OMMM26SO......',
      '...OMMMM2SO......',
      '....OMMMSSO......',
      '.....OOMSO.......',
      '.......OO........'
    ],
    // Show-accurate Hi-Bit Pinkie Pie Sculpted Cotton-Candy Curls tumbling down full neck to back!
    manePinkie: [
      '......qqqqq...qqqqqq..........',
      '....qqHHHHHqqqHHHHHHq.........',
      '...qHHMMMMMHHHMMMMMMO.........',
      '..qHHMM2332MMM2332MMO.........',
      '.qHHMM2322MMMM2232MMO.........',
      'qHHMMM22MMMMMM22MMMO..........',
      'qHMMMMM44MMMMM44MMO...........',
      'qHMMMM2332MMMMM22MO...........',
      'qOMMMM222MMMMMMOOO............',
      '.OMMMMMMM44MMOO.........OOOO..',
      '.OOMMMMMMMOOO.........qqHHHHq.',
      '..OOMMMMMOO...........qH2332MO',
      '...OOOOOOO...........qHM222MMO',
      '.....................qHM44MMMO',
      '....................qHMM2332MO',
      '....................qOMM222MMO',
      '...................qOMMM44MMMO',
      '...................qHMM2332MMO',
      '..................qHMM222MMMMO',
      '..................qOMMMM44MMMO',
      '..................OMMM2332MMMO',
      '..................OMMMM22MMSSO',
      '..................OOMMMMMMSSO.',
      '...................OOMMMMSSO..',
      '....................OOMMSSO...',
      '......................OOOO....'
    ],
    tailPinkie: [
      '...qqqqq..qqqqq....',
      '..qHHHHHqqHHHHMO...',
      '.qHHMMM22MMMMMMMO..',
      'qHHMMM2332MM2332MO.',
      'qMMMMM222MMM222MMMO',
      'OMMMM44MMMMM44MMMMO',
      '.OMM2332MMMM2332MMO',
      '.OMMM222MMMMM22MMOO',
      '.OOMMMMM44MMMMMMMO.',
      '..OMMM2332MMMMMSSO.',
      '..OMMMM22MMMMMSSO..',
      '...OOMMMMMMMMSSO...',
      '....OOMMMMMMSSO....',
      '......OOMMMSSO.....',
      '........OOOOO......'
    ],
    markTwilight: [
      '...k....',
      '.K.k.K..',
      '..kkk...',
      'KkkkkkK.',
      '..kkk...',
      '.k.K.k..',
      '...k....'
    ],
    markPinkie: [
      '.kk..KK.',
      'kjkK.KJK',
      'kkk..KKK',
      '.k.kk.K.',
      '..kjk...',
      '..kkk...',
      '...k....'
    ]
  };

  function renderStyleC(charId, opts) {
    const pal = getCharacterPal(charId, 'hibit');
    // Slight adjustment for J highlight in balloon mark
    pal['J'] = '#ffffff';
    const { c, ctx } = makeCanvas(64, 64);
    const pose = opts.pose || 'idle';
    const f = (opts.frame || 0) % 4;
    const isTwi = charId === 'twilight';

    let bodyOx = 19, bodyOy = 28;
    let headOx = 11, headOy = 10;
    let tailDx = 0, tailDy = 0;

    if (pose === 'idle' || pose === 'blink') {
      if (f % 2 === 1) { headOy += 1; tailDy += 1; }
    } else if (pose === 'trot') {
      const bob = [-2, 0, -1, 1][f];
      bodyOy += bob;
      headOy += [0, -1, -1, 1][f];
      tailDy += [1, 0, 1, -1][f];
      tailDx += (f === 0 || f === 2) ? 1 : 0;
    } else if (pose === 'sit') {
      bodyOy = 30;
      headOy = 12 + (f % 2);
      tailDx = -7;
      tailDy = 9;
    } else if (pose === 'happy') {
      headOx -= 2;
      headOy += 1;
    }

    drawShadow(ctx, 32, 57, pose === 'sit' ? 13 : 15, 4.2, 0.23);

    // 1. Lush Tail
    drawGrid(ctx, isTwi ? HIBIT.tailTwilight : HIBIT.tailPinkie, bodyOx + 21 + tailDx, bodyOy + 2 + tailDy, pal);

    // 2. Far Legs
    if (pose === 'trot') {
      const lt = HIBIT.legsTrot[f];
      drawGrid(ctx, lt.ff.g, lt.ff.ox, lt.ff.oy, pal);
      drawGrid(ctx, lt.hf.g, lt.hf.ox, lt.hf.oy, pal);
    } else if (pose !== 'sit') {
      drawGrid(ctx, HIBIT.legsIdle.ff.g, HIBIT.legsIdle.ff.ox, HIBIT.legsIdle.ff.oy, pal);
      drawGrid(ctx, HIBIT.legsIdle.hf.g, HIBIT.legsIdle.hf.ox, HIBIT.legsIdle.hf.oy, pal);
    }

    // 3. Graceful Body + Cutie Mark
    if (pose === 'sit') {
      drawGrid(ctx, HIBIT.bodySit, bodyOx, bodyOy, pal);
      drawGrid(ctx, isTwi ? HIBIT.markTwilight : HIBIT.markPinkie, bodyOx + 11, bodyOy + 10, pal);
    } else {
      drawGrid(ctx, HIBIT.body, bodyOx, bodyOy, pal);
      drawGrid(ctx, isTwi ? HIBIT.markTwilight : HIBIT.markPinkie, bodyOx + 14, bodyOy + 6, pal);
    }

    // 4. Near Legs
    if (pose === 'trot') {
      const lt = HIBIT.legsTrot[f];
      drawGrid(ctx, lt.fn.g, lt.fn.ox, lt.fn.oy, pal);
      drawGrid(ctx, lt.hn.g, lt.hn.ox, lt.hn.oy, pal);
    } else if (pose !== 'sit') {
      drawGrid(ctx, HIBIT.legsIdle.fn.g, HIBIT.legsIdle.fn.ox, HIBIT.legsIdle.fn.oy, pal);
      drawGrid(ctx, HIBIT.legsIdle.hn.g, HIBIT.legsIdle.hn.ox, HIBIT.legsIdle.hn.oy, pal);
    }

    // 5. Feathered Alicorn Wing
    if (isTwi && opts.alicorn) {
      drawGrid(ctx, HIBIT.wing, bodyOx + 8, bodyOy + 4, pal);
    }

    // 6. Winter Scarf
    if (opts.scarf) {
      drawGrid(ctx, HIBIT.scarf, bodyOx, bodyOy + 2, pal);
    }

    // 7. Show-Accurate G4 Head + 8x9 Triple-Lash Eye
    drawGrid(ctx, HIBIT.head, headOx, headOy, pal);
    const eyeKey = pose === 'blink' ? 'blink' : (pose === 'happy' ? 'happy' : 'open');
    drawGrid(ctx, HIBIT.eyes[eyeKey], headOx + 4, headOy + 7, pal);

    // 8. Sculpted Hi-Bit Mane
    drawGrid(ctx, isTwi ? HIBIT.maneTwilight : HIBIT.manePinkie, headOx - 4, headOy - 5, pal);

    // 9. Unicorn Horn (emerges cleanly out of bangs!)
    if (isTwi) {
      drawGrid(ctx, HIBIT.horn, headOx - 1, headOy - 5, pal);
    }

    return opts.facingRight ? flipCanvas(c) : c;
  }

  // =========================================================================
  // STYLE D: RETRO 16-BIT GBA / STARDEW STORYBOOK PIXEL (32x32, ~25px tall!)
  // Crisp compact silhouette, cohesive dark plum-ink outline, punchy 2-tone
  // cel shading, adorable glossy 4x5 eyes, snappy 4-frame indie RPG bounce!
  // =========================================================================
  const RETRO = {
    // Crisp compact G4 head (ox=5, oy=5 -> x:5..17, y:5..16)
    head: [
      '........oo..', // y=5 perky ear
      '.......ohco.', // y=6
      '...ooooheco.', // y=7
      '.oohhhhccco.', // y=8
      'ohcccccccco.', // y=9
      'ohcccccccco.', // y=10
      'oohccccccco.', // y=11 cute crisp snout!
      'ohcccccccco.', // y=12
      '.occbccccso.', // y=13 blush + chin
      '..ooocccso..', // y=14
      '....ooooo...'  // y=15
    ],
    eyes: {
      open: [
        '.LLL',
        'LWPL',
        'LIW.',
        'LGW.',
        '.sL.'
      ],
      blink: [
        '....',
        '....',
        '....',
        'L..L',
        '.LL.'
      ],
      happy: [
        '....',
        '.LL.',
        'L..L',
        'b..b',
        '....'
      ]
    },
    horn: [
      'v..',
      'vUv',
      '.vv'
    ],
    wing: [
      '.ooo.',
      'ohhco',
      'occco',
      '.ooo.'
    ],
    body: [
      '..ooo........',
      '.ohcco..oooo.',
      'ohcccooochhco',
      'ohccccccccccso',
      'occcccccccccso',
      'osccccccccccso',
      '.osssccccssso.',
      '..oooooooooo..'
    ],
    bodySit: [
      '..ooo......',
      '.ohcco.....',
      'ohcccco....',
      'ohcccccoo..',
      'occcccchho.',
      '.ohcoccccso',
      '.ocsoccccso',
      '.ocsoccssso',
      '.oscoosssso',
      '..oo.ooooo.'
    ],
    scarf: [
      '.XXXX.....',
      'XRyrRX....',
      '.XyyrrX...',
      '..XXXrX...',
      '.....XX...'
    ],
    legsIdle: {
      ff: { ox: 10, oy: 21, g: ['df', 'df', 'df', 'df', 'df', 'dd'] },
      hf: { ox: 17, oy: 21, g: ['df', 'df', 'df', 'df', 'df', 'dd'] },
      fn: { ox: 12, oy: 21, g: ['hco', 'cso', 'oso', 'oco', 'oco', 'oso', '.oo'] },
      hn: { ox: 19, oy: 20, g: ['cco', '.co', 'oso', 'oco', 'oco', 'oco', 'oso', '.oo'] }
    },
    legsTrot: [
      {
        fn: { ox: 10, oy: 21, g: ['..hco', '.oso.', 'oco..', 'oso..', '.oo..'] },
        hn: { ox: 20, oy: 20, g: ['cco..', '.cco.', '..oso', '..oco', '...oo'] },
        ff: { ox: 12, oy: 20, g: ['df.', '.df', '.df', '..d'] },
        hf: { ox: 16, oy: 20, g: ['.df', 'df.', 'df.', '.d.'] }
      },
      {
        fn: { ox: 12, oy: 21, g: ['hco', 'cso', 'oco', 'oco', 'oso', '.oo'] },
        hn: { ox: 19, oy: 20, g: ['cco', 'oso', 'oco', 'oco', 'oso', '.oo'] },
        ff: { ox: 10, oy: 21, g: ['df', 'df', 'df', 'df', 'dd'] },
        hf: { ox: 17, oy: 21, g: ['df', 'df', 'df', 'df', 'dd'] }
      },
      {
        fn: { ox: 13, oy: 21, g: ['hco.', '.oso', '.oco', '..oo'] },
        hn: { ox: 17, oy: 20, g: ['..cco', '.oso.', 'oco..', 'oso..', '.oo..'] },
        ff: { ox: 9,  oy: 20, g: ['..df', '.df.', 'df..', '.d..'] },
        hf: { ox: 18, oy: 20, g: ['df..', '.df.', '..df', '...d'] }
      },
      {
        fn: { ox: 11, oy: 21, g: ['.hco', 'oso.', 'oco.', 'oso.', '.oo.'] },
        hn: { ox: 19, oy: 20, g: ['cco', 'oso', 'oco', 'oco', 'oso', '.oo'] },
        ff: { ox: 10, oy: 21, g: ['df', 'df', 'df', 'df', 'dd'] },
        hf: { ox: 17, oy: 21, g: ['df', 'df', 'df', 'df', 'dd'] }
      }
    ],
    maneTwilight: [
      '....OOOOOO.....',
      '..OOHMMMMO.....',
      '.OHMMM26MO.....',
      '.OMMM236MO.....',
      '.OMM226MO......',
      '.OOM26MOO...OO.',
      '..OOOOOO...OM2O',
      '...........OM26O',
      '..........OMM26O',
      '..........OMM26O',
      '.........OMMM26O',
      '.........OMMM2SO',
      '..........OMMSO.',
      '...........OOO..'
    ],
    tailTwilight: [
      '.OOOOO...',
      'OHMM2MO..',
      '.OM26MMO.',
      '..OM26SO.',
      '..OMM2SO.',
      '...OOSO..',
      '....OO...'
    ],
    manePinkie: [
      '...OOO.OOOO....',
      '.OOHHHOHHMO....',
      'OHMM22MMM2O....',
      'OMM232MM2MO....',
      'OMMMMMMMOO.....',
      '.OOMMMOO...OOO.',
      '..OOOO....OHMMO',
      '..........OM23O',
      '.........OMM22MO',
      '.........OMM232O',
      '.........OMMMSSO',
      '..........OOMSO.',
      '............OO..'
    ],
    tailPinkie: [
      '.OOO.OOO.',
      'OHHHOHHMO',
      'OM232M2MO',
      '.OM22MMMO',
      '.OOMMMSSO',
      '...OOOOO.'
    ],
    markTwilight: ['.k.', 'KkK', '.k.'],
    markPinkie: ['kK', 'kk']
  };

  function renderStyleD(charId, opts) {
    const pal = getCharacterPal(charId, 'retro');
    const { c, ctx } = makeCanvas(32, 32);
    const pose = opts.pose || 'idle';
    const f = (opts.frame || 0) % 4;
    const isTwi = charId === 'twilight';

    let bodyOx = 10, bodyOy = 15;
    let headOx = 5, headOy = 5;
    let tailDx = 0, tailDy = 0;

    if (pose === 'idle' || pose === 'blink') {
      if (f % 2 === 1) { headOy += 1; }
    } else if (pose === 'trot') {
      const bob = [-1, 0, -1, 0][f];
      bodyOy += bob;
      headOy += bob;
      tailDy += (f % 2 === 0 ? 1 : 0);
    } else if (pose === 'sit') {
      bodyOy = 16;
      headOy = 6 + (f % 2);
      tailDx = -3;
      tailDy = 3;
    } else if (pose === 'happy') {
      headOx -= 1;
      headOy -= 1;
    }

    drawShadow(ctx, 16, 28, 7, 2.2, 0.24);

    drawGrid(ctx, isTwi ? RETRO.tailTwilight : RETRO.tailPinkie, bodyOx + 12 + tailDx, bodyOy + 1 + tailDy, pal);

    if (pose === 'trot') {
      const lt = RETRO.legsTrot[f];
      drawGrid(ctx, lt.ff.g, lt.ff.ox, lt.ff.oy, pal);
      drawGrid(ctx, lt.hf.g, lt.hf.ox, lt.hf.oy, pal);
    } else if (pose !== 'sit') {
      drawGrid(ctx, RETRO.legsIdle.ff.g, RETRO.legsIdle.ff.ox, RETRO.legsIdle.ff.oy, pal);
      drawGrid(ctx, RETRO.legsIdle.hf.g, RETRO.legsIdle.hf.ox, RETRO.legsIdle.hf.oy, pal);
    }

    if (pose === 'sit') {
      drawGrid(ctx, RETRO.bodySit, bodyOx, bodyOy, pal);
      drawGrid(ctx, isTwi ? RETRO.markTwilight : RETRO.markPinkie, bodyOx + 6, bodyOy + 5, pal);
    } else {
      drawGrid(ctx, RETRO.body, bodyOx, bodyOy, pal);
      drawGrid(ctx, isTwi ? RETRO.markTwilight : RETRO.markPinkie, bodyOx + 8, bodyOy + 3, pal);
    }

    if (pose === 'trot') {
      const lt = RETRO.legsTrot[f];
      drawGrid(ctx, lt.fn.g, lt.fn.ox, lt.fn.oy, pal);
      drawGrid(ctx, lt.hn.g, lt.hn.ox, lt.hn.oy, pal);
    } else if (pose !== 'sit') {
      drawGrid(ctx, RETRO.legsIdle.fn.g, RETRO.legsIdle.fn.ox, RETRO.legsIdle.fn.oy, pal);
      drawGrid(ctx, RETRO.legsIdle.hn.g, RETRO.legsIdle.hn.ox, RETRO.legsIdle.hn.oy, pal);
    }

    if (isTwi && opts.alicorn) {
      drawGrid(ctx, RETRO.wing, bodyOx + 4, bodyOy + 2, pal);
    }

    if (opts.scarf) {
      drawGrid(ctx, RETRO.scarf, bodyOx, bodyOy + 1, pal);
    }

    drawGrid(ctx, RETRO.head, headOx, headOy, pal);
    const eyeKey = pose === 'blink' ? 'blink' : (pose === 'happy' ? 'happy' : 'open');
    drawGrid(ctx, RETRO.eyes[eyeKey], headOx + 2, headOy + 3, pal);

    drawGrid(ctx, isTwi ? RETRO.maneTwilight : RETRO.manePinkie, headOx - 2, headOy - 2, pal);

    if (isTwi) {
      drawGrid(ctx, RETRO.horn, headOx - 1, headOy - 2, pal);
    }

    return opts.facingRight ? flipCanvas(c) : c;
  }

  // =========================================================================
  // STYLE E: 1:1 AUTHENTIC PONY TOWN REPLICA (48x56, 3/4 Dual-Eye Official Look!)
  // =========================================================================
  function renderStyleExactPT(charId, opts) {
    const base = global.PonyTownExact.EXACT_PRESETS.find(p => p.id === charId);
    const cfg = Object.assign({}, base, {
      species: charId === 'twilight' ? (opts.alicorn ? 'alicorn' : 'unicorn') : 'earth',
      scarf: !!opts.scarf
    });
    const bank = new global.PonyTownExact.PonyTownExactBank(cfg);
    let pose = opts.pose || 'idle';
    let eye = 'open';
    if (pose === 'blink') { pose = 'idle'; eye = 'blink'; }
    else if (pose === 'happy') { pose = 'happy'; eye = 'happy'; }
    return bank.getFrame(pose, opts.frame || 0, eye, false, !!opts.facingRight, true, opts.magicFrame || 0);
  }

  // =========================================================================
  // STYLE METADATA & UNIFIED RENDER API
  // =========================================================================
  const STYLES = [
    {
      id: 'pt_exact',
      code: 'PT',
      name: '1:1 复刻 Pony Town 官方原版风',
      badge: '64×64 · 逐像素 0 误差复刻',
      summary: '严格按 Pony Town 官方底膜与紫悦/碧琪原图逐像素 1:1 复刻：3/4 双大眼+双睫毛纯黑眼框、15px 修长渐变马腿、发光魔法角与超大蓬松卷尾！',
      tags: ['逐像素 0 误差底膜', '3/4 双眼双睫毛', '原版紫悦与碧琪'],
      size: 64,
      height: 64,
      groundY: 58,
      visualScale: 2.5,
      render: renderStyleExactPT
    },
    {
      id: 'ponytown',
      code: 'A',
      name: '经典侧颜像素风',
      badge: '48×48 · 彩色描边',
      summary: '纯 3/4 侧面单眼动画轮廓，采用色相偏移柔和彩色外轮廓，细节清爽、表情灵动。',
      tags: ['彩色轮廓线', '侧面 G4 轮廓', '6帧流畅小跑'],
      size: 48,
      height: 48,
      groundY: 43,
      visualScale: 3.0,
      render: renderStyleA
    },
    {
      id: 'chibi',
      code: 'B',
      name: '软萌 Q 版大头团子',
      badge: '40×40 · 二头身软萌',
      summary: '二头身大头团子比例 + 超大水灵宝石眼与粉嫩腮红，短萌小蹄子配蓬松大团鬃毛，治愈系可爱暴击！',
      tags: ['超大宝石眼', '软糯二头身', '毛绒蓬松感'],
      size: 40,
      height: 40,
      groundY: 35,
      visualScale: 3.6,
      render: renderStyleB
    },
    {
      id: 'hibit',
      code: 'C',
      name: '精致高清 G4 绘本像素',
      badge: '64×64 · Hi-Bit 动画还原',
      summary: '高精细像素画风，高度还原 G4 动画修长脖颈、三根弯睫毛大眼、卷发螺旋高光与渐进柔边（Sel-out），宛如动画截图像素化。',
      tags: ['三睫毛 G4 大眼', '螺旋卷发层次', '柔边立体光影'],
      size: 64,
      height: 64,
      groundY: 57,
      visualScale: 2.35,
      render: renderStyleC
    },
    {
      id: 'retro',
      code: 'D',
      name: '复古 16-bit 童话像素',
      badge: '32×32 · 星露谷/GBA 质感',
      summary: '精炼硬朗的复古 RPG 小像素，统一暖紫黑描边与干净二阶赛璐璐光影，剪影辨识度极高、动效利落有弹性。',
      tags: ['统一暖墨轮廓', '复古 RPG 味', '极简高辨识'],
      size: 32,
      height: 32,
      groundY: 28,
      visualScale: 4.4,
      render: renderStyleD
    }
  ];

  // Frame cache so 60fps gallery + interactive sandbox is blazing fast
  const cache = new Map();
  function getStyledPonySprite(styleId, charId, opts) {
    const mf = styleId === 'pt_exact' && charId === 'twilight' ? ((opts.magicFrame || 0) % 8) : 0;
    const key = `${styleId}|${charId}|${opts.pose}|${opts.frame}|${opts.alicorn ? 1 : 0}|${opts.scarf ? 1 : 0}|${opts.facingRight ? 1 : 0}|${mf}`;
    let img = cache.get(key);
    if (!img) {
      const style = STYLES.find(s => s.id === styleId) || STYLES[0];
      img = style.render(charId, opts);
      cache.set(key, img);
    }
    return img;
  }

  global.FourPonyStyles = {
    STYLES,
    getStyledPonySprite
  };
})(window);
