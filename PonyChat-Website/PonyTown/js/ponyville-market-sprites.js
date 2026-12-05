const PonyvilleMarketSprites = (function () {
  'use strict';

  const {
    normalizeSeason, makeCanvas, PixelBuf, drawShadow, fillPainterlyCanopy, drawPumpkin,
    buildWavingFlagPatch
  } = PonyvilleSpriteTools;

  function drawStockCover(pb, left, top, width, depth, folds) {
    // The cloth rises over the crates and hangs down over the counter lip.
    for (let x = 0; x < width; x++) {
      const edge = Math.min(x, width - 1 - x);
      const nearestFold = Math.min(...folds.map(fold => Math.abs(x - fold)));
      const ridge = Math.max(0, 3 - Math.floor(nearestFold / 2));
      const topY = top - ridge + (edge < 2 ? 2 - edge : 0);
      const hemY = top + depth - (edge < 2 ? 2 - edge : 0) + (nearestFold < 3 ? 1 : 0);
      const shade = nearestFold <= 1 ? '#9b8263' : '#b9a787';
      pb.rect(left + x, topY, 1, hemY - topY, shade);
      pb.set(left + x, topY, edge === 0 ? '#9b8263' : '#daceac');
      pb.set(left + x, topY + 1, '#cbb995');
      pb.set(left + x, hemY - 2, '#aa906f');
      pb.set(left + x, hemY - 1, '#795f46');
    }
    for (const fold of folds) {
      pb.line(left + fold - 2, top + 2, left + fold - 3, top + depth - 2, '#c8b48e');
    }
  }

  function drawClosedTentFlaps(pb, theme, center, bottom) {
    const top = 54;
    for (let y = top; y <= bottom; y++) {
      const halfWidth = 5 + Math.round(10 * (y - top) / (bottom - top));
      pb.rect(center - halfWidth, y, 2 * halfWidth + 1, 1, theme.aSh);
      pb.rect(center - halfWidth + 1, y, halfWidth - 1, 1, theme.bMid);
      pb.rect(center + 1, y, halfWidth - 1, 1, theme.bSh);
      pb.set(center - Math.round(halfWidth / 2), y, theme.bHi);
      pb.set(center + Math.round(halfWidth / 2), y, theme.bMid);
    }
    pb.rect(center - 2, 64, 5, 1, theme.trim); // Fasten the two canvas panels at the seam.
    pb.set(center, 65, theme.trim);
  }

  const LEGACY_STALL_ALIASES = {
    '#e6495c': 'apples',
    '#4da6ff': 'bakery',
    '#52b768': 'flowers',
    '#a663cc': 'lanterns'
  };

  // 15 COMPLETELY DISTINCT WALK-IN PONYVILLE MARKET STALL CONFIGS!
  const STALL_CONFIGS = {
    apples: {
      roofType: 'dome',
      post: ['#784826', '#ad7546', '#4a2914'],
      cA: ['#ff7a8a', '#e6495c', '#c43142', '#8c1d2b'],
      cB: ['#ffffff', '#fffaf0', '#e6dbc6', '#c4b9a3'],
      trim: '#ffd859',
      front: 'chalkboard',
      outline: '#3d1b1e'
    },
    quills: {
      roofType: 'peaked_stripe',
      post: ['#473c57', '#6f5f87', '#2b2238'],
      cA: ['#5c7bc9', '#38529e', '#263a75', '#1b2954'],
      cB: ['#fffdf5', '#f5ebd1', '#dfd0ae', '#baa782'],
      trim: '#f5c742',
      front: 'runner',
      runner: ['#2e4687', '#3f5da8', '#f5c742'],
      outline: '#1c2440'
    },
    flowers: {
      roofType: 'pergola_vine',
      post: ['#784826', '#ad7546', '#4a2914'],
      front: 'chalkboard',
      outline: '#1b3d20'
    },
    lanterns: {
      roofType: 'pagoda_eaves',
      post: ['#5c4266', '#80608c', '#3d2a45'],
      front: 'runner',
      runner: ['#7d40a3', '#9a58c4', '#f2c744'],
      outline: '#241736'
    },
    bakery: {
      roofType: 'peaked_stripe',
      post: ['#7a593f', '#a67d5a', '#4f3725'],
      cA: ['#87ccff', '#4da6ff', '#3687d9', '#286db3'],
      cB: ['#ffffff', '#fffaf0', '#ebe3d3', '#cfc5b0'],
      trim: '#fff2bd',
      front: 'chalkboard',
      outline: '#24344d'
    },
    carrots: {
      roofType: 'peaked_stripe',
      post: ['#7d5027', '#b37a42', '#4f3015'],
      cA: ['#ffa452', '#ed7626', '#c45814', '#8f3c0a'],
      cB: ['#fffce8', '#fff0b8', '#e6cf85', '#bfa45a'],
      trim: '#52b748',
      front: 'apron',
      runner: ['#ed7626', '#ff9b47', '#fff3c4'],
      outline: '#45220c'
    },
    honey: {
      roofType: 'dome',
      post: ['#825824', '#ba8641', '#523412'],
      cA: ['#ffdf66', '#f2b824', '#c99012', '#946509'],
      cB: ['#fff7d6', '#ffe794', '#e0c060', '#b8973b'],
      trim: '#693c14',
      front: 'runner',
      runner: ['#e8a61c', '#ffc942', '#693c14'],
      outline: '#472c0a'
    },
    ribbons: {
      roofType: 'scallop_checker',
      post: ['#8c5b6e', '#bd869c', '#593342'],
      cA: ['#ffadd2', '#f272ad', '#cc4b88', '#992e62'],
      cB: ['#ffffff', '#fff2f8', '#e8d0dc', '#c7a9b8'],
      trim: '#ffe678',
      front: 'runner',
      runner: ['#d95794', '#ff8ac0', '#fff0a6'],
      outline: '#451a30'
    },
    books: {
      roofType: 'gable_shingle',
      post: ['#633827', '#8f5842', '#3d1f14'],
      cA: ['#b84650', '#8f2934', '#6b1a24', '#4d1018'],
      cB: ['#f2dfba', '#d9bf91', '#b89c6e', '#8f754d'],
      trim: '#e8b938',
      front: 'runner',
      runner: ['#7d222c', '#9e333f', '#f0c446'],
      outline: '#381318'
    },
    tea: {
      roofType: 'dome',
      post: ['#576e5e', '#809e8a', '#35473b'],
      cA: ['#99ebd0', '#58c4a2', '#3a9c7d', '#24735a'],
      cB: ['#ffffff', '#f2fff9', '#d2ede1', '#a8ccbd'],
      trim: '#f5d266',
      front: 'apron',
      runner: ['#3e9c7f', '#6cd1b1', '#fff5cc'],
      outline: '#183d32'
    },
    pottery: {
      roofType: 'gable_shingle',
      post: ['#754731', '#a66e51', '#4a2a1a'],
      cA: ['#e88a66', '#c9623e', '#9e4526', '#732e16'],
      cB: ['#fff2e0', '#ebd2b5', '#c9ab8b', '#a38567'],
      trim: '#4fa3d9',
      front: 'chalkboard',
      outline: '#422014'
    },
    cheese: {
      roofType: 'scallop_checker',
      post: ['#734d26', '#a3733e', '#472c12'],
      cA: ['#ffe87a', '#f2c438', '#c99c1c', '#946e0e'],
      cB: ['#94663b', '#754b26', '#593618', '#3d230d'],
      trim: '#fff5cc',
      front: 'apron',
      runner: ['#c98c24', '#f2c438', '#fff5cc'],
      outline: '#42280e'
    },
    crystals: {
      roofType: 'peaked_stripe',
      post: ['#415a78', '#6a8cb5', '#26394f'],
      cA: ['#99f2ff', '#47c8e8', '#299bc2', '#197094'],
      cB: ['#f2ebff', '#d6c4ff', '#b197ed', '#886cc9'],
      trim: '#ffffff',
      front: 'runner',
      runner: ['#2e85b8', '#52b8e8', '#e3d4ff'],
      outline: '#172e47'
    },
    music: {
      roofType: 'dome',
      post: ['#5e4528', '#8f6c42', '#3b2914'],
      cA: ['#63b888', '#388c5e', '#246642', '#16452b'],
      cB: ['#fff9d6', '#f2df9b', '#d1b96f', '#a68f4b'],
      trim: '#ffd242',
      front: 'runner',
      runner: ['#2b6e49', '#3f9465', '#ffd242'],
      outline: '#163322'
    },
    toys: {
      roofType: 'rainbow_stripe',
      post: ['#8c5438', '#bf7c58', '#57311e'],
      trim: '#ffffff',
      front: 'apron',
      runner: ['#ff6ea8', '#ffe052', '#5ce1ff'],
      outline: '#3d1c36'
    }
  };

  function resolveStallId(variantOrColor) {
    if (STALL_CONFIGS[variantOrColor]) return variantOrColor;
    if (LEGACY_STALL_ALIASES[variantOrColor]) return LEGACY_STALL_ALIASES[variantOrColor];
    return 'apples';
  }

  // Tiny crisp 3×2 cream pixel price tag with dark text line
  function drawPriceTag(buf, tx, ty) {
    buf.rect(tx, ty, 3, 2, '#fff9e8');
    buf.rect(tx, ty + 1, 2, 1, '#593a24');
  }

  // Helper: Draw a small feathered quill inside countertop display!
  function drawMiniQuill(pb, x, y, featherCol, hiCol, nibCol) {
    pb.set(x, y + 4, nibCol || '#f2c744');
    pb.set(x, y + 3, '#fff9eb');
    pb.rect(x, y + 1, 2, 2, featherCol);
    pb.rect(x + 1, y, 2, 2, featherCol);
    pb.set(x + 1, y, hiCol);
    pb.set(x + 2, y - 1, hiCol);
  }

  // =========================================================================
  // 15 BESPOKE COUNTERTOP & SIDE-CRATE MERCHANDISE RENDERERS
  // =========================================================================
  function drawStallMerchandise(pb, id, bOff, season) {
    const autumn = season === 'autumn';
    const winter = season === 'winter';

    // 1. Right-side overflow crate goods (x: 70..79, y: 58..61 + bOff)
    switch (id) {
      case 'quills':
        // Ceramic jar holding twin snow-white & cyan feather quills!
        pb.rect(72, 59 + bOff, 5, 3, '#38529e');
        drawMiniQuill(pb, 72, 55 + bOff, '#ffffff', '#e6f5ff', '#ffd859');
        drawMiniQuill(pb, 75, 56 + bOff, '#6be0ff', '#d6faff', '#ffd859');
        break;
      case 'flowers':
        pb.ellipse(74, 60 + bOff, 4, 2.5, '#4eb848');
        pb.rect(72, 58 + bOff, 2, 2, '#ff80c0'); pb.rect(75, 59 + bOff, 2, 2, '#ffe859');
        break;
      case 'lanterns':
        pb.rect(72, 59 + bOff, 3, 3, '#66e0ff'); pb.set(72, 59 + bOff, '#ffffff');
        pb.rect(76, 59 + bOff, 3, 3, '#ff85c8'); pb.set(76, 59 + bOff, '#ffffff');
        break;
      case 'bakery':
        pb.ellipse(74, 60 + bOff, 4, 2.5, '#e0983b'); pb.set(73, 59 + bOff, '#ffd875');
        break;
      case 'carrots':
        pb.rect(71, 59 + bOff, 3, 3, '#f2781d'); pb.set(72, 58 + bOff, '#4eb848');
        pb.rect(75, 59 + bOff, 3, 3, '#f2781d'); pb.set(76, 58 + bOff, '#4eb848');
        break;
      case 'honey':
        pb.rect(71, 58 + bOff, 4, 4, '#f5b824'); pb.rect(71, 58 + bOff, 4, 1, '#fff5cc');
        pb.rect(76, 59 + bOff, 3, 3, '#e6495c'); pb.set(76, 59 + bOff, '#ffd6de');
        break;
      case 'ribbons':
        pb.rect(71, 59 + bOff, 3, 3, '#ff7ec0'); pb.rect(75, 59 + bOff, 3, 3, '#7ce0ff');
        pb.set(72, 58 + bOff, '#ffe885'); pb.set(76, 58 + bOff, '#ffe885');
        break;
      case 'books':
        pb.rect(71, 59 + bOff, 7, 2, '#a33240');
        pb.rect(72, 57 + bOff, 6, 2, '#3d6bb5');
        pb.set(74, 57 + bOff, '#ffe066');
        break;
      case 'tea':
        pb.rect(71, 58 + bOff, 3, 4, '#58c4a2'); pb.set(72, 58 + bOff, '#ffe885');
        pb.rect(75, 59 + bOff, 4, 3, '#ffffff'); pb.set(76, 59 + bOff, '#58c4a2');
        break;
      case 'pottery':
        pb.ellipse(74, 59 + bOff, 3.5, 3, '#c9623e');
        pb.rect(73, 56 + bOff, 3, 2, '#4fa3d9');
        break;
      case 'cheese':
        pb.rect(71, 59 + bOff, 7, 3, '#ffd23d');
        pb.set(73, 60 + bOff, '#c98e14'); pb.set(76, 59 + bOff, '#fff7bd');
        break;
      case 'crystals':
        pb.rect(72, 58 + bOff, 2, 4, '#6be8ff'); pb.set(72, 58 + bOff, '#ffffff');
        pb.rect(75, 57 + bOff, 3, 5, '#d48cff'); pb.set(76, 57 + bOff, '#ffffff');
        break;
      case 'music':
        pb.rect(71, 58 + bOff, 7, 4, '#fff7e0');
        pb.rect(72, 59 + bOff, 5, 1, '#333b4a'); pb.rect(72, 61 + bOff, 4, 1, '#333b4a');
        break;
      case 'toys':
        pb.ellipse(73, 59 + bOff, 2.5, 2.5, '#ff78b8'); pb.set(72, 58 + bOff, '#ffffff');
        pb.ellipse(76, 59 + bOff, 2.5, 2.5, '#66d9ff'); pb.set(75, 58 + bOff, '#ffffff');
        break;
      default: // apples
        pb.ellipse(72, 60 + bOff, 2.5, 2, '#e03140'); pb.set(71, 59 + bOff, '#ff9aa4');
        pb.ellipse(76, 60 + bOff, 2.5, 2, '#f5c73d'); pb.set(75, 59 + bOff, '#fff8c2');
        break;
    }

    // 2. Two Tilted Countertop Produce Crates with 3×2 Pixel Price Tags
    for (const cx0 of [18, 43]) {
      pb.rect(cx0, 51 + bOff, 21, 6, '#8c5930');
      pb.rect(cx0 + 1, 52 + bOff, 19, 4, '#bf8954');
      pb.rect(cx0, 51 + bOff, 21, 1, '#e3b886');
      drawPriceTag(pb, cx0 + 15, 53 + bOff);
    }

    // 3. Bespoke Countertop Wares for each of the 15 Stalls!
    switch (id) {
      case 'quills': {
        // Left crate: 3 ceramic cups brimming with snowy white, golden, sky-blue & rose feathered quills!
        const cups = [
          [20, '#38529e', '#ffffff', '#e6f4ff'],
          [26, '#8c3b52', '#ffe066', '#fff8c2'],
          [32, '#2d7a78', '#7ce8ff', '#e0fbff']
        ];
        for (const [qx, cupC, fC, fH] of cups) {
          pb.rect(qx, 50 + bOff, 4, 4, cupC);
          pb.rect(qx, 50 + bOff, 4, 1, '#f5c742');
          drawMiniQuill(pb, qx, 46 + bOff, fC, fH, '#ffd859');
          drawMiniQuill(pb, qx + 2, 47 + bOff, '#ff94c8', '#ffe6f3', '#ffd859');
        }
        // Right crate: Glass inkwells (cobalt blue, royal purple, obsidian) + parchment scroll with wax seal!
        const inks = [[45, '#3b74e6', '#a8ccff'], [50, '#9a4cd9', '#e3bdff'], [55, '#2b3247', '#7b89ab']];
        for (const [ix, ic, ih] of inks) {
          pb.rect(ix, 49 + bOff, 4, 4, ic);
          pb.set(ix + 1, 50 + bOff, ih);
          pb.rect(ix + 1, 48 + bOff, 2, 1, '#f2c744'); // brass inkwell cap
        }
        // Rolled parchment paper bundle with red wax seal on far counter right
        pb.rect(61, 49 + bOff, 6, 4, '#fff4d6');
        pb.rect(61, 49 + bOff, 6, 1, '#ffffff');
        pb.rect(63, 49 + bOff, 2, 4, '#d9384a'); // crimson ribbon
        break;
      }
      case 'flowers': {
        for (const kx of [20, 25, 30]) {
          pb.rect(kx, 49 + bOff, 3, 4, '#f27f22');
          pb.set(kx, 49 + bOff, '#ffb554');
          pb.rect(kx, 47 + bOff, 3, 2, '#4db848');
        }
        const fCols = autumn ? ['#f0be42', '#d64b2e', '#e67e28'] : (winter ? ['#ffffff', '#a6dfff', '#e63946'] : ['#ff78b8', '#ffe84d', '#c78cff']);
        for (let i = 0; i < 3; i++) {
          const bx = 46 + i * 6;
          pb.rect(bx - 1, 51 + bOff, 4, 4, '#8c99a8');
          pb.ellipse(bx + 1, 49 + bOff, 3, 2, '#45a840');
          pb.rect(bx, 46 + bOff, 3, 3, fCols[i]);
          pb.set(bx + 1, 46 + bOff, '#ffffff');
        }
        break;
      }
      case 'lanterns': {
        const jars = [[20, '#66e0ff', '#d6faff'], [25, '#c77dff', '#f0d4ff'], [30, '#ff6e9c', '#ffd6e6']];
        for (const [jx, jc, jh] of jars) {
          pb.rect(jx, 48 + bOff, 4, 5, jc);
          pb.set(jx + 1, 49 + bOff, jh);
          pb.rect(jx, 47 + bOff, 4, 1, '#ffe89e');
        }
        pb.rect(45, 48 + bOff, 5, 5, '#473659');
        pb.rect(46, 49 + bOff, 3, 3, '#ffcf5c');
        pb.set(47, 49 + bOff, '#ffffff');
        pb.rect(52, 50 + bOff, 7, 3, '#f5e6c4');
        pb.rect(55, 50 + bOff, 1, 3, '#d9384a');
        break;
      }
      case 'bakery': {
        for (const lx of [22, 30]) {
          pb.ellipse(lx, 50 + bOff, 4, 2.5, '#d98f36');
          pb.ellipse(lx - 1, 49 + bOff, 2.5, 1.5, '#f7c86a');
          pb.set(lx, 48 + bOff, '#fff2bd');
        }
        for (const [mx, ic] of [[46, '#ff7ec0'], [52, '#7ce0ff'], [58, '#ff9ec8']]) {
          pb.rect(mx - 2, 50 + bOff, 4, 3, '#c77a3e');
          pb.ellipse(mx, 49 + bOff, 2.5, 2, ic);
          pb.set(mx, 47 + bOff, '#e63946');
        }
        pb.rect(62, 47 + bOff, 4, 6, '#c78a4a');
        pb.rect(63, 46 + bOff, 2, 1, '#9c6330');
        pb.set(63, 48 + bOff, '#f0c48b');
        break;
      }
      case 'carrots': {
        // Plump orange carrot bunches on left + leafy cabbages & mini pumpkins on right!
        for (const kx of [19, 24, 29, 34]) {
          pb.rect(kx, 49 + bOff, 3, 4, '#f2781d');
          pb.set(kx, 49 + bOff, '#ffb866');
          pb.rect(kx, 46 + bOff, 3, 3, '#4ab848');
          pb.set(kx + 1, 46 + bOff, '#8cf078');
        }
        pb.ellipse(47, 50 + bOff, 3.5, 2.8, '#54c45a'); pb.set(46, 49 + bOff, '#a6f59d');
        pb.ellipse(54, 50 + bOff, 3.5, 2.8, '#9b5ec4'); pb.set(53, 49 + bOff, '#d9b3ff');
        drawPumpkin(pb, 63, 50 + bOff, 3.5);
        break;
      }
      case 'honey': {
        // Golden honey pots with gingham lids + berry jam jars + honeycomb slab!
        for (const [hx, col, lid] of [[20, '#f5b824', '#ff6e7a'], [26, '#ffd242', '#66c2ff'], [32, '#e69b1c', '#ff6e7a']]) {
          pb.rect(hx, 48 + bOff, 4, 5, col);
          pb.set(hx + 1, 49 + bOff, '#fff7bf');
          pb.rect(hx - 1, 47 + bOff, 6, 2, lid);
        }
        for (const [jx, col] of [[45, '#e63956'], [51, '#7a52cc'], [57, '#f29f24']]) {
          pb.rect(jx, 49 + bOff, 4, 4, col);
          pb.set(jx + 1, 49 + bOff, '#ffffff');
          pb.rect(jx, 48 + bOff, 4, 1, '#fff5db');
        }
        pb.rect(62, 49 + bOff, 5, 4, '#ffd84d');
        pb.set(63, 50 + bOff, '#d99316'); pb.set(65, 51 + bOff, '#d99316');
        break;
      }
      case 'ribbons': {
        // Standing pastel silk fabric bolts on left + golden ribbon spools on right!
        const bolts = [[20, '#ff85c0'], [24, '#7ce0ff'], [28, '#c78cff'], [32, '#ffe066']];
        for (const [bx, bc] of bolts) {
          pb.rect(bx, 46 + bOff, 3, 7, bc);
          pb.set(bx, 46 + bOff, '#ffffff');
          pb.rect(bx, 50 + bOff, 3, 1, '#ffe680');
        }
        for (const [sx, sc] of [[45, '#ff5c93'], [50, '#59bfff'], [55, '#ffcf4d']]) {
          pb.rect(sx, 48 + bOff, 4, 5, '#b88044');
          pb.rect(sx, 49 + bOff, 4, 3, sc);
          pb.set(sx + 1, 49 + bOff, '#ffffff');
        }
        // Little sewing pin cushion
        pb.ellipse(63, 51 + bOff, 3, 2, '#e63956');
        pb.set(62, 48 + bOff, '#ffffff'); pb.set(64, 48 + bOff, '#ffe44d');
        break;
      }
      case 'books': {
        // Upright hardcover books in left crate + open tome & brass magnifying glass on right!
        const spines = [[20, '#c43b49'], [23, '#3d74c7'], [26, '#489e64'], [29, '#8c52bd'], [32, '#d99b38']];
        for (const [bx, bc] of spines) {
          pb.rect(bx, 47 + bOff, 3, 6, bc);
          pb.set(bx + 1, 48 + bOff, '#ffe885');
        }
        // Open illustrated book on right crate
        pb.rect(45, 49 + bOff, 11, 4, '#6e3b24');
        pb.rect(46, 48 + bOff, 4, 4, '#fff8e6');
        pb.rect(51, 48 + bOff, 4, 4, '#fff8e6');
        pb.rect(47, 49 + bOff, 2, 1, '#5e76a6');
        pb.rect(52, 50 + bOff, 2, 1, '#5e76a6');
        // Rolled star map
        pb.rect(61, 48 + bOff, 5, 5, '#2b3e6e');
        pb.set(62, 49 + bOff, '#ffe875'); pb.set(64, 51 + bOff, '#8cf0ff');
        break;
      }
      case 'tea': {
        // Labeled tea tins on left + porcelain teapot & steaming teacups on right!
        const tins = [[20, '#58c4a2', '#ffe885'], [25, '#ff8cb8', '#fff0f5'], [30, '#f2c744', '#fff8d6']];
        for (const [tx, tc, tl] of tins) {
          pb.rect(tx, 48 + bOff, 4, 5, tc);
          pb.rect(tx, 47 + bOff, 4, 1, '#d4a644');
          pb.rect(tx + 1, 50 + bOff, 2, 2, tl);
        }
        // Porcelain teapot + twin cups
        pb.ellipse(48, 50 + bOff, 3.5, 3, '#ffffff');
        pb.rect(47, 47 + bOff, 3, 1, '#58c4a2');
        pb.set(52, 49 + bOff, '#d6ece4'); // spout
        pb.rect(54, 50 + bOff, 4, 3, '#ffffff'); pb.set(55, 50 + bOff, '#58c4a2');
        pb.rect(61, 50 + bOff, 4, 3, '#ffffff'); pb.set(62, 50 + bOff, '#ff8cb8');
        break;
      }
      case 'pottery': {
        // Painted vases & terracotta bowls!
        pb.ellipse(22, 49 + bOff, 3, 4, '#c9623e'); pb.rect(21, 45 + bOff, 3, 1, '#f2b885');
        pb.ellipse(29, 49 + bOff, 3.5, 3.5, '#f2f7ff'); pb.rect(27, 49 + bOff, 5, 1, '#3d82c7');
        pb.ellipse(35, 50 + bOff, 2.5, 3, '#58b89c');
        pb.ellipse(47, 50 + bOff, 4, 2.5, '#d97a4a'); pb.rect(44, 49 + bOff, 6, 1, '#ffe6b8');
        pb.ellipse(55, 49 + bOff, 3, 4, '#4fa3d9'); pb.set(54, 48 + bOff, '#ffffff');
        pb.rect(62, 48 + bOff, 4, 5, '#c9623e'); pb.rect(62, 49 + bOff, 4, 1, '#ffd266');
        break;
      }
      case 'cheese': {
        // Golden cheese wedges with Swiss holes + white brie + mini oak cider keg!
        pb.rect(20, 48 + bOff, 7, 5, '#ffd43d');
        pb.set(22, 50 + bOff, '#c98e14'); pb.set(25, 49 + bOff, '#c98e14'); pb.set(21, 48 + bOff, '#fff7bd');
        pb.ellipse(32, 50 + bOff, 4, 2.5, '#fff5d6'); pb.set(31, 49 + bOff, '#ffffff');
        pb.rect(45, 48 + bOff, 8, 5, '#f5b824');
        pb.set(47, 50 + bOff, '#b5760c'); pb.set(50, 49 + bOff, '#b5760c');
        // Mini horizontal oak cider keg on right counter
        pb.ellipse(62, 49 + bOff, 4.5, 3.5, '#8c542b');
        pb.rect(60, 46 + bOff, 1, 7, '#4d5766'); pb.rect(64, 46 + bOff, 1, 7, '#4d5766');
        pb.set(61, 48 + bOff, '#c4864b');
        break;
      }
      case 'crystals': {
        // Sparkling faceted gem clusters & velvet jewelry box!
        const gems = [[20, '#5ce8ff', '#ffffff'], [25, '#d978ff', '#f7d6ff'], [30, '#ff6392', '#ffd1e0'], [35, '#ffe052', '#ffffff']];
        for (const [gx, gc, gh] of gems) {
          pb.rect(gx, 48 + bOff, 3, 5, gc);
          pb.set(gx + 1, 47 + bOff, gh);
          pb.set(gx, 49 + bOff, gh);
        }
        pb.rect(45, 49 + bOff, 8, 4, '#2f3d66');
        pb.rect(46, 49 + bOff, 6, 2, '#ff78b8');
        pb.set(47, 49 + bOff, '#ffe875'); pb.set(50, 49 + bOff, '#7ceeff');
        pb.rect(56, 47 + bOff, 3, 6, '#66e8ff'); pb.set(57, 47 + bOff, '#ffffff');
        pb.rect(61, 48 + bOff, 4, 5, '#c77dff'); pb.set(62, 48 + bOff, '#ffffff');
        break;
      }
      case 'music': {
        // Golden trumpet, mini wooden lute/lyre, tambourine & sheet music!
        pb.rect(20, 47 + bOff, 5, 6, '#f5c73d');
        pb.rect(21, 48 + bOff, 3, 3, '#8c5930'); // tiny lyre cutout
        pb.rect(28, 49 + bOff, 8, 3, '#ffd859'); pb.rect(35, 48 + bOff, 2, 5, '#f2b824'); // brass horn
        pb.ellipse(48, 50 + bOff, 3.5, 3, '#d98c44'); pb.ellipse(48, 50 + bOff, 2, 2, '#fff2cf'); // tambourine
        pb.rect(54, 48 + bOff, 6, 5, '#fffaf0');
        pb.rect(55, 49 + bOff, 4, 1, '#2d3748'); pb.rect(55, 51 + bOff, 4, 1, '#2d3748');
        pb.ellipse(63, 50 + bOff, 3, 3, '#b86e3b'); pb.rect(63, 46 + bOff, 1, 4, '#6e3c1b'); // mini lute
        break;
      }
      case 'toys': {
        // Cute pastel pony plushies, spinning tops & colorful candy pinwheels!
        pb.ellipse(22, 50 + bOff, 3, 2.5, '#ff85c0'); pb.set(21, 48 + bOff, '#ff85c0'); pb.set(22, 49 + bOff, '#ffffff');
        pb.ellipse(29, 50 + bOff, 3, 2.5, '#7ce0ff'); pb.set(28, 48 + bOff, '#7ce0ff'); pb.set(29, 49 + bOff, '#ffe84d');
        pb.ellipse(35, 50 + bOff, 2.5, 2.5, '#ffe052'); pb.set(35, 48 + bOff, '#ff5c7c');
        // Mini pinwheels & striped toy drum on right counter
        pb.rect(47, 49 + bOff, 1, 4, '#8c5a32');
        pb.rect(45, 46 + bOff, 2, 2, '#ff6b8a'); pb.rect(47, 46 + bOff, 2, 2, '#66d9ff');
        pb.rect(45, 48 + bOff, 2, 2, '#ffe052'); pb.rect(47, 48 + bOff, 2, 2, '#82e673');
        pb.rect(53, 49 + bOff, 6, 4, '#ff6b8a'); pb.rect(53, 49 + bOff, 6, 1, '#fff5cc'); pb.rect(55, 50 + bOff, 2, 3, '#ffe052');
        pb.ellipse(63, 48 + bOff, 3, 3.5, '#c77dff'); pb.set(62, 47 + bOff, '#ffffff');
        break;
      }
      default: { // apples
        for (const [ax, isGold] of [[21, false], [26, false], [31, true], [36, false], [46, false], [51, true]]) {
          pb.ellipse(ax, 50 + bOff, 2.6, 2.4, isGold ? '#f5c73d' : '#e03140');
          pb.set(ax - 1, 49 + bOff, isGold ? '#fff8bd' : '#ff9ca6');
          pb.set(ax, 47 + bOff, '#4cb545');
        }
        if (autumn) drawPumpkin(pb, 56, 50 + bOff, 4);
        pb.rect(61, 47 + bOff, 5, 6, '#c78a4a');
        pb.rect(62, 45 + bOff, 3, 2, '#9c6330');
        pb.set(62, 48 + bOff, '#f0c48b');
        break;
      }
    }
  }

  // =========================================================================
  // 15 BESPOKE GIANT ROOFTOP CRESTS & SCULPTED SIGNBOARDS!
  // =========================================================================
  function drawRooftopCrest(ovPb, id, cx, season) {
    const winter = season === 'winter';

    // Helper for clean wooden signboard plaque (x: 21..63, y: 5..18)
    const drawSignPlaque = (frameDark, frameLight, bgCol) => {
      ovPb.rect(22, 5, 40, 14, frameDark || '#7a4924');
      ovPb.rect(21, 6, 42, 12, frameLight || '#9c6334');
      ovPb.rect(23, 6, 38, 12, bgCol || '#fff7e6');
      ovPb.rect(23, 6, 38, 1, '#ffffff');
      for (const [rx, ry] of [[24, 7], [59, 7], [24, 16], [59, 16]]) ovPb.set(rx, ry, '#f2c744');
      if (winter) ovPb.rect(22, 4, 40, 2, '#ffffff');
    };

    switch (id) {
      case 'quills': {
        // HERO SHOWPIECE: Wooden Gilded Signboard with Giant White-and-Gold Feather Quill dipped in Blue Inkwell!
        drawSignPlaque('#2b3866', '#465a99', '#fffaf0');
        // Cobalt-blue faceted glass inkwell on left-center (x: 29..38, y: 11..16)
        ovPb.rect(30, 11, 8, 6, '#26499e');
        ovPb.rect(31, 12, 6, 4, '#3f73e6');
        ovPb.rect(31, 12, 2, 3, '#8fc4ff');
        ovPb.set(32, 12, '#ffffff'); // glass highlight
        ovPb.rect(31, 9, 6, 2, '#d9a426'); // brass inkwell collar
        ovPb.rect(32, 9, 4, 1, '#fff29c');
        // Sweeping giant snow-white feather quill rising diagonally from inkwell up to upper-right!
        ovPb.line(34, 11, 37, 8, '#f2c744', 1); // golden nib & shaft
        ovPb.line(37, 8, 53, 2, '#fffdf5', 2);  // crisp ivory rachis
        // Fluffy curved white & sky-tinted feather plume vanes!
        const plumePts = [
          [39, 9, 3, 2], [42, 7, 4, 3], [45, 5, 5, 3], [49, 4, 5, 3], [53, 3, 4, 2]
        ];
        for (const [px, py, rx, ry] of plumePts) {
          ovPb.ellipse(px, py, rx, ry, '#cfe4fa');
          ovPb.ellipse(px - 0.5, py - 0.5, rx - 0.5, Math.max(1, ry - 0.5), '#ffffff');
        }
        // Decorative tiny feather notches + golden ink-splash scroll flourish
        ovPb.set(44, 3, '#c8dff5'); ovPb.set(50, 2, '#c8dff5');
        ovPb.line(37, 8, 54, 2, '#d4af4c', 1); // delicate golden spine
        // Mini calligraphy wavy ink line on lower right of signboard
        ovPb.rect(42, 14, 12, 1, '#2d4b94');
        ovPb.rect(44, 12, 9, 1, '#4b6ec4');
        break;
      }
      case 'bakery': {
        drawSignPlaque('#7a4924', '#9c6334', '#fff7e6');
        // Left Emblem: Giant Frosted Pink Cupcake!
        ovPb.rect(28, 13, 9, 4, '#e0a94f');
        ovPb.rect(29, 13, 1, 4, '#b8802c'); ovPb.rect(32, 13, 1, 4, '#b8802c'); ovPb.rect(35, 13, 1, 4, '#b8802c');
        ovPb.ellipse(32, 11, 5.5, 3, '#ff6eb4');
        ovPb.ellipse(32, 9, 4, 2.2, '#ffa3d2');
        ovPb.ellipse(31, 8, 2, 1.2, '#ffe6f3');
        ovPb.set(29, 11, '#7ce0ff'); ovPb.set(35, 11, '#ffe44d');
        ovPb.ellipse(32, 6, 1.5, 1.5, '#e63946'); ovPb.set(31, 5, '#ffffff');
        // Right Emblem: Golden Braided Pretzel!
        ovPb.ellipse(49, 12, 6, 4.5, '#d9892b');
        ovPb.ellipse(49, 11, 5, 3.5, '#f2b144');
        ovPb.rect(46, 10, 2, 2, '#fff7e6');
        ovPb.rect(50, 10, 2, 2, '#fff7e6');
        ovPb.rect(48, 13, 2, 2, '#fff7e6');
        ovPb.set(45, 11, '#ffffff'); ovPb.set(52, 9, '#ffffff');
        break;
      }
      case 'carrots': {
        // Sculpted 3D Giant Orange Carrot Crest perched horizontally-angled atop roof!
        ovPb.rect(35, 15, 14, 3, '#8c562c');
        ovPb.ellipse(cx - 2, 11, 10, 4.5, '#d95d16');
        ovPb.ellipse(cx - 3, 10, 9, 3.6, '#ff852b');
        ovPb.ellipse(cx - 5, 9, 5, 2, '#ffb866');
        ovPb.rect(cx - 6, 10, 1, 3, '#b8470d'); ovPb.rect(cx - 1, 10, 1, 3, '#b8470d'); ovPb.rect(cx + 3, 11, 1, 2, '#b8470d');
        // Lush leafy green carrot frond plume on right!
        ovPb.ellipse(cx + 10, 10, 5, 3.5, '#3b9938');
        ovPb.ellipse(cx + 11, 8, 4, 2.5, '#6cd957');
        ovPb.ellipse(cx + 12, 12, 3.5, 2, '#2c752b');
        if (winter) ovPb.rect(cx - 9, 6, 12, 2, '#ffffff');
        break;
      }
      case 'honey': {
        // Golden Dripping Honey Pot + Tiny Striped Honeybee!
        ovPb.rect(35, 16, 14, 3, '#7d4a1e');
        ovPb.ellipse(cx, 11, 6.5, 5.5, '#c97c14');
        ovPb.ellipse(cx - 1, 10, 5.5, 4.6, '#f2b824');
        ovPb.ellipse(cx - 2, 9, 2.5, 2, '#fff099');
        ovPb.rect(cx - 5, 5, 10, 2, '#a35d12');
        // Dripping golden honey lip!
        ovPb.rect(cx - 4, 7, 8, 2, '#ffe052');
        ovPb.rect(cx - 2, 9, 2, 3, '#ffe052');
        ovPb.rect(cx + 2, 9, 2, 2, '#ffe052');
        // Cute mini bee buzzing top-right
        ovPb.ellipse(cx + 11, 6, 3, 2, '#ffe042');
        ovPb.rect(cx + 10, 5, 1, 3, '#2b2016'); ovPb.rect(cx + 12, 5, 1, 3, '#2b2016');
        ovPb.rect(cx + 10, 3, 3, 2, '#e6f7ff');
        break;
      }
      case 'ribbons': {
        // Giant Sculpted Rosy Satin Bow & Golden Thread Spool Crest!
        ovPb.rect(35, 16, 14, 3, '#8c5b6e');
        ovPb.ellipse(cx - 7, 10, 6, 4.2, '#cc4b88');
        ovPb.ellipse(cx - 7, 9, 4.5, 3, '#ff85c0');
        ovPb.ellipse(cx + 7, 10, 6, 4.2, '#cc4b88');
        ovPb.ellipse(cx + 7, 9, 4.5, 3, '#ff85c0');
        ovPb.ellipse(cx, 10, 3.2, 3, '#ffd859');
        ovPb.set(cx - 1, 9, '#ffffff');
        // Trailing bow tails
        ovPb.line(cx - 2, 12, cx - 6, 16, '#f272ad', 2);
        ovPb.line(cx + 2, 12, cx + 6, 16, '#f272ad', 2);
        break;
      }
      case 'books': {
        // Sculpted Open Illuminated Spellbook Signboard!
        drawSignPlaque('#5c2329', '#8f323c', '#fff7e6');
        ovPb.rect(28, 8, 28, 9, '#6e232c');
        ovPb.rect(30, 7, 11, 9, '#fff9eb');
        ovPb.rect(43, 7, 11, 9, '#fff9eb');
        ovPb.rect(41, 7, 2, 9, '#d4b483');
        // Illuminated text lines + sparkling golden star on right page
        ovPb.rect(32, 9, 7, 1, '#5e4638');
        ovPb.rect(32, 11, 6, 1, '#5e4638');
        ovPb.rect(32, 13, 7, 1, '#5e4638');
        ovPb.ellipse(48, 11, 3, 3, '#ffe052');
        ovPb.set(48, 11, '#ffffff');
        break;
      }
      case 'tea': {
        // Giant Sculpted Blue-and-White Porcelain Teapot with Curled Steam!
        ovPb.rect(35, 16, 14, 3, '#4b6b5c');
        ovPb.ellipse(cx, 11, 6.5, 5, '#d4ebe4');
        ovPb.ellipse(cx - 1, 10, 5.5, 4.2, '#ffffff');
        ovPb.rect(cx - 4, 10, 8, 2, '#58c4a2'); // mint porcelain band
        ovPb.rect(cx - 3, 5, 6, 2, '#58c4a2'); // lid
        ovPb.set(cx, 4, '#ffd242'); // gold knob
        // Spout (left) & handle (right)
        ovPb.line(cx - 6, 11, cx - 10, 8, '#ffffff', 2);
        ovPb.ellipse(cx + 7, 10, 2.5, 3, '#58c4a2');
        ovPb.ellipse(cx + 7, 10, 1.2, 1.8, null);
        // Gentle white steam wisps
        ovPb.set(cx - 9, 5, '#ffffff'); ovPb.set(cx - 10, 3, '#e6f7ff');
        break;
      }
      case 'pottery': {
        // Sculpted Blue-and-Terracotta Amphora Vase Signboard!
        drawSignPlaque('#6e361f', '#9e5333', '#fff4e3');
        ovPb.ellipse(cx, 12, 5.5, 5, '#c9623e');
        ovPb.ellipse(cx - 1, 11, 4, 3.8, '#e88a66');
        ovPb.rect(cx - 4, 11, 8, 2, '#4fa3d9'); // painted blue band
        ovPb.rect(cx - 3, 6, 6, 2, '#c9623e');
        ovPb.rect(cx - 4, 6, 8, 1, '#ffd266');
        // Twin amphora handles
        ovPb.rect(cx - 8, 8, 3, 4, '#9e4526'); ovPb.rect(cx - 7, 9, 1, 2, '#fff4e3');
        ovPb.rect(cx + 5, 8, 3, 4, '#9e4526'); ovPb.rect(cx + 6, 9, 1, 2, '#fff4e3');
        break;
      }
      case 'cheese': {
        // Giant Sculpted Swiss Cheese Wedge Signboard!
        drawSignPlaque('#593818', '#8c5c2b', '#fff8e0');
        // Golden triangular wedge with Swiss holes
        for (let y = 7; y <= 16; y++) {
          const wRow = Math.round(6 + ((y - 7) / 9) * 20);
          ovPb.rect(29, y, wRow, 1, y < 10 ? '#ffe875' : '#f2c438');
        }
        ovPb.rect(29, 14, 24, 3, '#d99e1c');
        ovPb.ellipse(34, 12, 2, 1.8, '#b87a0e');
        ovPb.ellipse(42, 13, 2.2, 1.8, '#b87a0e');
        ovPb.ellipse(38, 10, 1.4, 1.2, '#c98e14');
        break;
      }
      case 'crystals': {
        // Giant Radiant Faceted Cyan + Amethyst + Rose Crystal Cluster!
        ovPb.rect(34, 16, 16, 3, '#3b4e6e');
        // Left amethyst crystal spire
        ovPb.line(cx - 7, 15, cx - 10, 7, '#a85ce6', 4);
        ovPb.line(cx - 8, 14, cx - 10, 7, '#e3b8ff', 1);
        // Center tall cyan crystal spire
        ovPb.rect(cx - 3, 5, 7, 11, '#36bfe8');
        ovPb.rect(cx - 2, 3, 5, 13, '#6be8ff');
        ovPb.rect(cx - 1, 2, 2, 12, '#ffffff');
        // Right rose crystal spire
        ovPb.line(cx + 7, 15, cx + 10, 8, '#e8589a', 4);
        ovPb.line(cx + 6, 14, cx + 9, 8, '#ffc4e0', 1);
        break;
      }
      case 'music': {
        // Sculpted Golden Lyre Harp & Floating Musical Notes!
        ovPb.rect(35, 16, 14, 3, '#5c3c1e');
        ovPb.rect(cx - 5, 13, 10, 3, '#d99e24');
        ovPb.rect(cx - 6, 6, 2, 8, '#ffd242');
        ovPb.rect(cx + 4, 6, 2, 8, '#ffd242');
        ovPb.rect(cx - 7, 4, 14, 2, '#ffe885');
        // Harp strings
        for (const sx of [cx - 3, cx - 1, cx + 1, cx + 3]) {
          ovPb.rect(sx, 6, 1, 7, '#fff9db');
        }
        // Floating eighth-note top right
        ovPb.rect(cx + 10, 5, 2, 6, '#ffd242');
        ovPb.ellipse(cx + 9, 11, 2, 1.5, '#ffd242');
        ovPb.rect(cx + 10, 5, 4, 2, '#ffe885');
        break;
      }
      case 'toys': {
        // Giant Colorful 4-Blade Pinwheel + Festive Star!
        ovPb.rect(cx - 1, 10, 3, 8, '#a66d3b');
        ovPb.ellipse(cx - 4, 6, 4, 3.2, '#ff6b98');
        ovPb.ellipse(cx + 4, 6, 4, 3.2, '#5ce1ff');
        ovPb.ellipse(cx - 4, 12, 4, 3.2, '#ffe052');
        ovPb.ellipse(cx + 4, 12, 4, 3.2, '#82e673');
        ovPb.ellipse(cx, 9, 2.5, 2.5, '#ffffff');
        ovPb.set(cx, 9, '#ff5277');
        break;
      }
      default: { // apples
        ovPb.rect(36, 16, 12, 3, '#8c562c');
        ovPb.rect(37, 16, 10, 1, '#c48d56');
        ovPb.ellipse(cx - 3, 11, 5.5, 5.8, '#bd1c2c');
        ovPb.ellipse(cx + 3, 11, 5.5, 5.8, '#a61625');
        ovPb.ellipse(cx - 2, 10, 4.8, 5, '#e63244');
        ovPb.ellipse(cx + 2, 10, 4.5, 4.8, '#d42436');
        ovPb.ellipse(cx - 3, 8, 2.5, 2.5, '#ff7888');
        ovPb.rect(cx - 4, 7, 2, 2, '#ffffff');
        ovPb.rect(cx - 1, 5, 2, 2, '#7a1420');
        ovPb.line(cx, 6, cx + 1, 2, '#5e361a', 2);
        ovPb.ellipse(cx + 6, 5, 4, 2.2, '#3d9938');
        ovPb.ellipse(cx + 5, 4, 2.5, 1.3, '#7ce058');
        ovPb.set(cx + 4, 5, '#266624');
        if (winter) ovPb.rect(cx - 5, 5, 8, 2, '#ffffff');
        break;
      }
    }
  }

  // =========================================================================
  // 15 DISTINCT WALK-IN THEMED MARKET PAVILIONS (84×90, Base Counter + Overhead Roof!)
  // =========================================================================
  function paintMarketStall(variantOrColor, seasonArg, closed) {
    const id = resolveStallId(variantOrColor);
    const cfg = STALL_CONFIGS[id];
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';

    // Raised +6px headroom (84×90, anchorY=80) so stall keepers standing behind the counter
    // have their full smiling face, eyes & forelock framed cleanly between the produce & canopy!
    const w = 84, h = 90;
    const cx = 42, groundY = 80;
    const bOff = 6;

    // =======================================================================
    // LAYER A: BASE WALK-IN COUNTER, SIDE CRATES, BURLAP SACKS & BACK POSTS
    // =======================================================================
    const { c, ctx } = makeCanvas(w, h);
    drawShadow(ctx, cx, groundY + 2, 38, 8, 0.24);
    const pb = new PixelBuf(w, h);

    const [postMid, postHi, postSh] = cfg.post;
    for (const px of [13, 68]) {
      pb.rect(px, 34, 3, 32 + bOff, postMid);
      pb.rect(px, 34, 1, 31 + bOff, postHi);
      pb.rect(px + 2, 34, 1, 31 + bOff, postSh);
    }

    // Left Corner Prop: Burlap Sack (or Wooden Barrel / Ceramic Urn for visual variety!)
    if (id === 'quills' || id === 'books' || id === 'music') {
      // Neat wooden parchment/supply barrel beside left corner
      pb.rect(5, 61 + bOff, 9, 12, '#7d4d2a');
      pb.rect(6, 62 + bOff, 7, 10, '#a36b3e');
      pb.rect(5, 63 + bOff, 9, 1, '#4a5366');
      pb.rect(5, 70 + bOff, 9, 1, '#4a5366');
      if (!closed && id === 'quills') {
        drawMiniQuill(pb, 7, 56 + bOff, '#ffffff', '#e6f5ff', '#ffd859');
        drawMiniQuill(pb, 10, 57 + bOff, '#ffe066', '#fff8c2', '#ffd859');
      } else if (!closed && id === 'books') {
        pb.rect(7, 58 + bOff, 5, 3, '#fff5db');
        pb.rect(9, 58 + bOff, 1, 3, '#c43b49');
      }
    } else if (id === 'cheese' || id === 'honey' || id === 'tea') {
      // Stout oak keg / honey barrel beside left corner
      pb.ellipse(9, 67 + bOff, 5, 6, '#8c582b');
      pb.ellipse(8, 66 + bOff, 3.5, 4.5, '#b57b45');
      pb.rect(5, 64 + bOff, 9, 1, '#4d5766');
      pb.rect(5, 70 + bOff, 9, 1, '#4d5766');
    } else {
      // Classic plump tied burlap sack
      pb.ellipse(9, 67 + bOff, 5, 6, '#b89464');
      pb.ellipse(8, 66 + bOff, 3.5, 4.5, '#d4b383');
      pb.ellipse(11, 69 + bOff, 2.5, 3, '#917148');
      pb.rect(7, 59 + bOff, 4, 3, '#c7a474');
      pb.rect(6, 61 + bOff, 6, 1, '#6e4924');
      pb.set(8, 60 + bOff, '#e3c79b');
    }
    if (winter) pb.rect(7, 58 + bOff, 4, 1, '#f2f9ff');

    // Chest-High Cedar Plank Market Display Counter
    for (let y = 55 + bOff; y <= groundY - 1; y++) {
      const ly = y - bOff;
      for (let x = 15; x <= 68; x++) {
        let col;
        if (ly === 55) col = '#f2ca94';
        else if (ly === 56 || ly === 57) col = '#dbb076';
        else if (ly === 58) col = '#a67242';
        else if (ly === 59 || ly === 60) col = '#663c1e';
        else if (y === groundY - 1) col = '#543017';
        else {
          const seam = ((x - 15) % 7 === 0);
          col = seam ? '#6b3e1f' : (x < 28 ? '#bc834e' : (x > 56 ? '#8c572e' : '#a66d3e'));
        }
        pb.set(x, y, col);
      }
    }
    pb.rect(15, 69 + bOff, 54, 2, '#7a4925');

    // Distinct Front Counter Accent (Runner, Scalloped Apron, or Chalkboard!)
    if (cfg.front === 'runner' && cfg.runner) {
      const [rDark, rMid, rTrim] = cfg.runner;
      pb.rect(34, 57 + bOff, 16, 12, rDark);
      pb.rect(35, 57 + bOff, 14, 10, rMid);
      pb.rect(34, 68 + bOff, 16, 2, rTrim);
      pb.set(41, 62 + bOff, '#ffe885'); pb.set(42, 61 + bOff, '#ffffff');
      pb.set(42, 63 + bOff, '#ffe885'); pb.set(43, 62 + bOff, '#ffe885');
    } else if (cfg.front === 'apron' && cfg.runner) {
      const [aDark, aMid, aTrim] = cfg.runner;
      pb.rect(17, 58 + bOff, 50, 7, aDark);
      for (let x = 18; x <= 65; x += 4) {
        pb.rect(x, 58 + bOff, 2, 6, aMid);
      }
      pb.rect(17, 65 + bOff, 50, 1, aTrim);
    } else {
      pb.rect(19, 62 + bOff, 11, 8, '#663a1c');
      pb.rect(20, 63 + bOff, 9, 6, '#283634');
      pb.rect(21, 64 + bOff, 6, 1, '#fff5bd');
      pb.rect(21, 66 + bOff, 5, 1, '#d9e8e3');
    }

    // Tilted Wooden Produce Crate beside Right Counter Corner
    pb.rect(69, 62 + bOff, 11, 11, '#9c6434');
    pb.rect(70, 63 + bOff, 9, 9, '#ba824d');
    pb.rect(69, 62 + bOff, 11, 2, '#deb07e');
    pb.rect(69, 67 + bOff, 11, 1, '#6e4220');
    pb.rect(69, 71 + bOff, 11, 2, '#6e4220');
    drawPriceTag(pb, 71, 68 + bOff);

    if (closed) {
      drawStockCover(pb, 15, 51 + bOff, 54, 11, [8, 20, 34, 46]);
      drawStockCover(pb, 68, 59 + bOff, 13, 8, [6]);
    } else {
      drawStallMerchandise(pb, id, bOff, season);
      if (spring && id !== 'flowers') {
        pb.set(39, 55 + bOff, '#ffb8dc'); pb.set(41, 55 + bOff, '#ffe4f2');
      } else if (winter) {
        pb.rect(16, 54 + bOff, 6, 1, '#ffffff');
      }
    }

    pb.outline(id === 'lanterns' || id === 'quills' ? '#241c38' : '#381f14');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // =======================================================================
    // LAYER B: OVERHEAD WALK-IN ROOF, FRONT POSTS & GIANT 3D ROOFTOP EMBLEM!
    // =======================================================================
    const { c: ovC, ctx: ovCtx } = makeCanvas(w, h);
    const ovPb = new PixelBuf(w, h);

    for (const px of [11, 69]) {
      ovPb.rect(px, 34, 4, 28 + bOff, postMid);
      ovPb.rect(px, 34, 1, 28 + bOff, postHi);
      ovPb.rect(px + 3, 34, 1, 28 + bOff, postSh);
    }
    ovPb.line(14, 42, 21, 35, postMid, 2);
    ovPb.line(69, 42, 62, 35, postMid, 2);

    let ovAnimPatches = null;
    let glowPoints = null;
    let ovOutline = cfg.outline || '#3b2014';

    if (cfg.roofType === 'pergola_vine') {
      // BOTANICAL FLOWER STALL: Leafy Vine-Trellis Roof + Giant White & Pink Blossoms!
      ovPb.rect(7, 32, 70, 4, '#8c582e');
      ovPb.rect(7, 32, 70, 1, '#c48d56');
      for (let rx = 12; rx <= 72; rx += 10) {
        ovPb.rect(rx, 29, 3, 7, '#754622');
        ovPb.rect(rx, 29, 1, 6, '#ad7644');
      }
      const vinePal = spring
        ? { hi: '#b5f774', hi2: '#89e359', mid: '#56bf45', sh: '#368f34', deep: '#215924', wMid: '#4f8c6c', wSh: '#336652', wDeep: '#1d4036' }
        : (autumn
          ? { hi: '#fad055', hi2: '#eb8f2d', mid: '#c95724', sh: '#94321a', deep: '#5c1a12', wMid: '#4f8c6c', wSh: '#336652', wDeep: '#1d4036' }
          : { hi: '#94eb63', hi2: '#6ec94b', mid: '#48a13c', sh: '#2e782d', deep: '#1c4d21', wMid: '#4f8c6c', wSh: '#336652', wDeep: '#1d4036' });
      fillPainterlyCanopy(ovPb, [
        { x: 16, y: 28, rx: 12, ry: 8, z: 0, lobes: 6 },
        { x: 68, y: 28, rx: 12, ry: 8, z: 0, lobes: 6 },
        { x: 30, y: 25, rx: 14, ry: 9, z: 1, lobes: 6 },
        { x: 54, y: 25, rx: 14, ry: 9, z: 1, lobes: 6 },
        { x: 42, y: 22, rx: 16, ry: 9, z: 2, lobes: 7 }
      ], vinePal, 731, season, { x0: 4, x1: 80, y0: 11, y1: 37 });

      const ivyC = winter ? '#538c76' : (autumn ? '#c95724' : '#3d9938');
      const ivyH = winter ? '#d6eefc' : (autumn ? '#f5b83b' : '#7ae058');
      for (const [vx, vy, vlen] of [[10, 35, 8], [15, 36, 5], [68, 36, 5], [73, 35, 8]]) {
        for (let k = 0; k < vlen; k++) {
          ovPb.rect(vx + ((k & 1) ? 1 : 0), vy + k, 2, 1, k % 3 === 0 ? ivyH : ivyC);
        }
      }
      const drawBigBlossom = (bx, by, pMain, pHi, pSh, core) => {
        const petals = [[0, -5], [5, -1], [3, 4], [-3, 4], [-5, -1]];
        for (const [dx, dy] of petals) {
          ovPb.ellipse(bx + dx, by + dy, 3.8, 3.2, pSh);
          ovPb.ellipse(bx + dx - 0.5, by + dy - 0.5, 3, 2.4, pMain);
          ovPb.set(bx + dx - 1, by + dy - 1, pHi);
        }
        ovPb.ellipse(bx, by, 2.8, 2.4, core);
        ovPb.set(bx - 1, by - 1, '#ffffff');
      };
      drawBigBlossom(cx - 8, 12, '#ff7ec0', '#ffd6ec', '#d94c93', '#ffe44d');
      drawBigBlossom(cx + 9, 13, '#ffffff', '#ffffff', '#d4d9e8', '#ffd242');
      for (const [fx, fy, fc] of [[20, 27, '#ff8cc8'], [34, 29, '#ffffff'], [50, 29, '#ff85c0'], [64, 27, '#ffe859']]) {
        ovPb.rect(fx - 1, fy, 3, 2, fc);
        ovPb.rect(fx, fy - 1, 1, 4, fc);
        ovPb.set(fx, fy, '#ffe44d');
      }
      ovOutline = winter ? '#24454a' : (autumn ? '#421a12' : '#1b3d20');

    } else if (cfg.roofType === 'pagoda_eaves') {
      // LANTERN & CURIO PAVILION: Upturned Dark-Slate Curved Eaves + Glowing Lanterns & Fairy Lights!
      const roofTop = 14, roofBot = 35;
      for (let y = roofTop; y <= roofBot; y++) {
        const f = (y - roofTop) / (roofBot - roofTop);
        const half = Math.round(13 + Math.pow(f, 0.82) * 28);
        for (let x = cx - half; x <= cx + half; x++) {
          const edgeDist = Math.max(0, Math.abs(x - cx) - 27);
          const lift = Math.round((edgeDist * edgeDist) / 38);
          const py = y - lift;
          if (py < 11) continue;
          const relX = (x - cx) / Math.max(1, half);
          const rib = ((Math.abs(x - cx) % 6) === 0);
          const course = ((y - roofTop) % 5 === 0);
          let col = relX < -0.3 ? '#6d5c94' : (relX > 0.35 ? '#3d305c' : '#544578');
          if (rib) col = relX < 0 ? '#7e6ca8' : '#352952';
          if (course) col = '#2d2247';
          if (y >= roofBot - 1) col = '#f2c744';
          ovPb.set(x, py, col);
        }
      }
      ovPb.rect(cx - 14, roofTop - 1, 29, 3, '#e8b938');
      ovPb.rect(cx - 13, roofTop - 1, 27, 1, '#fff29c');
      ovPb.rect(4, 29, 3, 2, '#ffd859');
      ovPb.rect(77, 29, 3, 2, '#ffd859');
      ovPb.ellipse(cx, 8, 5, 5, '#f2c744');
      ovPb.ellipse(cx + 2, 7, 4, 4, null);
      ovPb.ellipse(cx + 1, 8, 2.2, 2.2, '#7ceeff');
      ovPb.set(cx + 1, 7, '#ffffff');
      ovPb.rect(cx - 2, 12, 5, 2, '#c99424');

      if (winter) ovPb.dustSnow(11, 27, 2);
      else if (spring) { ovPb.rect(24, 21, 2, 1, '#ffb8dc'); ovPb.rect(56, 22, 2, 1, '#ffe4f2'); }
      else if (autumn) { ovPb.rect(24, 21, 2, 2, '#f0be42'); ovPb.rect(56, 22, 2, 2, '#d64b2e'); }

      for (let x = 14; x <= 70; x++) {
        const u = (x - cx) / 28;
        const wy = Math.round(35 + (1 - u * u) * 3);
        ovPb.set(x, wy, '#36274a');
      }

      const lanterns = [
        [12, 40, '#ff8c38', '#ffd085'],
        [23, 38, '#4ad4f5', '#c4f8ff'],
        [61, 38, '#f06cb8', '#ffcce8'],
        [72, 40, '#ff9f38', '#ffe08a']
      ];
      for (const [lx, ly, lCol, lHi] of lanterns) {
        ovPb.rect(lx, ly - 8, 1, 4, '#36274a');
        ovPb.ellipse(lx, ly, 3.2, 3.8, closed ? '#685767' : lCol);
        ovPb.ellipse(lx - 0.5, ly - 0.5, 1.8, 2.4, closed ? '#8d7880' : lHi);
        if (!closed) ovPb.set(lx, ly - 1, '#ffffff');
        ovPb.rect(lx - 2, ly - 4, 5, 1, '#36274a');
        ovPb.rect(lx - 2, ly + 4, 5, 1, '#36274a');
        ovPb.set(lx, ly + 5, '#f2c744');
      }
      if (!closed) {
        const flX = 8, flY = 34, flW = 68, flH = 13;
        const fairyFrames = [];
        const bulbs = [
          [16, '#ffb35c'], [21, '#7aefff'], [26, '#ff94d6'], [32, '#fff080'],
          [37, '#7aefff'], [42, '#ff94d6'], [47, '#ffb35c'], [52, '#7aefff'],
          [58, '#fff080'], [63, '#ff94d6'], [68, '#ffb35c']
        ];
        for (let f = 0; f < 6; f++) {
          const fpb = new PixelBuf(flW, flH);
          for (let i = 0; i < bulbs.length; i++) {
            const [bx, bCol] = bulbs[i];
            const u = (bx - cx) / 28;
            const by = Math.round(35 + (1 - u * u) * 3) + 1;
            const stage = (f + i * 2) % 6;
            const lx = bx - flX, ly = by - flY;
            if (stage === 0 || stage === 1) { fpb.set(lx, ly, '#ffffff'); fpb.set(lx, ly + 1, bCol); }
            else if (stage === 2 || stage === 3) { fpb.set(lx, ly, bCol); }
            else { fpb.set(lx, ly, '#8a74a8'); }
          }
          for (let i = 0; i < lanterns.length; i++) {
            const [lx, ly, , lHi] = lanterns[i];
            const bright = ((f + i) % 3 === 0);
            fpb.set(lx - flX, ly - 1 - flY, bright ? '#ffffff' : lHi);
            fpb.set(lx - flX, ly - flY, bright ? lHi : '#ffffff');
          }
          fairyFrames.push(fpb.toCanvas());
        }
        ovAnimPatches = [{ x: flX, y: flY, frames: fairyFrames, fps: 6, desync: true }];
        glowPoints = [
          { x: 12, y: 41, r: 34, color: '255, 168, 86' },
          { x: 28, y: 39, r: 32, color: '102, 224, 255' },
          { x: 56, y: 39, r: 32, color: '255, 132, 206' },
          { x: 72, y: 41, r: 34, color: '255, 168, 86' }
        ];
      }

    } else if (cfg.roofType === 'dome') {
      // ROUNDED SCALLOPED PAVILION DOME (Apples, Honey, Tea, Music)
      const domeTop = 16, creaseY = 33, domeBot = 37;
      for (let y = domeTop; y <= domeBot + 2; y++) {
        const f = Math.min(1, (y - domeTop) / (creaseY - domeTop));
        const half = Math.round(10 + Math.sin(f * Math.PI * 0.52) * 28);
        for (let x = cx - half; x <= cx + half; x++) {
          const ang = (x - cx) / Math.max(1, half);
          const gore = Math.floor((ang + 1.0) * 3.5);
          const isA = (gore % 2 === 0);
          if (y > domeBot) {
            const sc = ((x - 4) % 7 + 7) % 7;
            const drop = (sc >= 1 && sc <= 5) ? ((sc >= 2 && sc <= 4) ? 2 : 1) : 0;
            if (y > domeBot + drop) continue;
          }
          const pal = isA ? cfg.cA : cfg.cB;
          let col;
          if (y <= domeTop + 3) col = pal[0];
          else if (y < creaseY) col = ang > 0.35 ? pal[2] : pal[1];
          else if (y === creaseY) col = pal[3];
          else col = pal[2];
          if (y === domeBot + 2) col = cfg.trim;
          ovPb.set(x, y, col);
        }
      }
      if (winter) ovPb.dustSnow(16, 29, 2);
      else if (spring) { ovPb.rect(18, 25, 2, 1, '#ffb8dc'); ovPb.rect(62, 26, 2, 1, '#ffe4f2'); }
      else if (autumn) { ovPb.rect(18, 25, 2, 2, '#f0be42'); ovPb.rect(61, 26, 2, 2, '#d64b2e'); }
      drawRooftopCrest(ovPb, id, cx, season);

    } else if (cfg.roofType === 'scallop_checker') {
      // CHECKERBOARD SCALLOPED AWNING (Ribbons, Cheese)
      const roofTop = 16, creaseY = 32, roofBot = 36;
      for (let y = roofTop; y <= roofBot + 2; y++) {
        const slopeF = Math.min(1, (y - roofTop) / (creaseY - roofTop));
        const half = Math.round(13 + slopeF * 25);
        for (let x = cx - half; x <= cx + half; x++) {
          const gx = Math.floor((x - 4) / 6);
          const gy = Math.floor((y - roofTop) / 5);
          const isA = ((gx + gy) & 1) === 0;
          if (y > roofBot) {
            const inS = ((x - 4) % 6 + 6) % 6;
            const drop = (inS >= 1 && inS <= 4) ? ((inS === 2 || inS === 3) ? 2 : 1) : 0;
            if (y > roofBot + drop) continue;
          }
          const pal = isA ? cfg.cA : cfg.cB;
          let col = y <= roofTop + 3 ? pal[0] : (y < creaseY ? pal[1] : (y === creaseY ? pal[3] : pal[2]));
          if (y === roofBot + 2) col = cfg.trim;
          ovPb.set(x, y, col);
        }
      }
      ovPb.rect(cx - 14, roofTop - 1, 29, 2, postMid);
      if (winter) ovPb.dustSnow(15, 29, 2);
      else if (spring) { ovPb.rect(18, 24, 2, 1, '#ffb8dc'); ovPb.rect(64, 25, 2, 1, '#ffe4f2'); }
      else if (autumn) { ovPb.rect(18, 24, 2, 2, '#f0be42'); ovPb.rect(63, 24, 2, 2, '#d64b2e'); }
      drawRooftopCrest(ovPb, id, cx, season);

    } else if (cfg.roofType === 'gable_shingle') {
      // TIMBER-SHINGLED COTTAGE MARKET ROOF (Books, Pottery)
      const roofTop = 15, roofBot = 36;
      for (let y = roofTop; y <= roofBot; y++) {
        const f = (y - roofTop) / (roofBot - roofTop);
        const half = Math.round(14 + f * 25);
        for (let x = cx - half; x <= cx + half; x++) {
          const row = Math.floor((y - roofTop) / 4);
          const tile = ((x + (row & 1) * 3) % 6 === 0);
          const edgeCourse = ((y - roofTop) % 4 === 3);
          const pal = cfg.cA;
          let col = y < roofTop + 5 ? pal[0] : (x > cx + 10 ? pal[2] : pal[1]);
          if (tile || edgeCourse) col = pal[3];
          if (y >= roofBot - 1) col = cfg.trim;
          ovPb.set(x, y, col);
        }
      }
      // Crisp contrasting gable fascia beam
      ovPb.rect(cx - 15, roofTop - 1, 31, 2, cfg.cB[1]);
      ovPb.rect(cx - 38, roofBot - 2, 77, 1, cfg.cB[0]);
      if (winter) ovPb.dustSnow(15, 28, 2);
      else if (spring) { ovPb.rect(20, 23, 2, 1, '#ffb8dc'); ovPb.rect(62, 24, 2, 1, '#ffe4f2'); }
      else if (autumn) { ovPb.rect(20, 23, 2, 2, '#f0be42'); ovPb.rect(61, 24, 2, 2, '#d64b2e'); }
      drawRooftopCrest(ovPb, id, cx, season);

    } else if (cfg.roofType === 'rainbow_stripe') {
      // FESTIVE 4-COLOR CANDY-STRIPE TOY CANOPY (Toys)
      const roofTop = 16, creaseY = 32, roofBot = 36;
      const bands = [
        ['#ff94bd', '#ff6392', '#d6406f', '#9c244b'],
        ['#fff08a', '#ffd83d', '#d9ad1c', '#a37c0a'],
        ['#99f2ff', '#4dd6f5', '#29a8cc', '#187899'],
        ['#d9b3ff', '#b278f5', '#874fd1', '#5f2fa3']
      ];
      for (let y = roofTop; y <= roofBot + 2; y++) {
        const slopeF = Math.min(1, (y - roofTop) / (creaseY - roofTop));
        const half = Math.round(14 + slopeF * 24);
        for (let x = cx - half; x <= cx + half; x++) {
          const sIdx = Math.floor((x - 4) / 6);
          const pal = bands[((sIdx % 4) + 4) % 4];
          if (y > roofBot) {
            const inS = ((x - 4) % 6 + 6) % 6;
            const drop = (inS >= 1 && inS <= 4) ? ((inS === 2 || inS === 3) ? 2 : 1) : 0;
            if (y > roofBot + drop) continue;
          }
          let col = y <= roofTop + 3 ? pal[0] : (y < creaseY ? pal[1] : (y === creaseY ? pal[3] : pal[2]));
          if (y === roofBot + 2) col = '#ffffff';
          ovPb.set(x, y, col);
        }
      }
      ovPb.rect(cx - 15, roofTop - 1, 31, 2, '#f2c744');
      if (winter) ovPb.dustSnow(15, 29, 2);
      drawRooftopCrest(ovPb, id, cx, season);

    } else {
      // PEAKED STRIPED AWNING (Quills, Bakery, Carrots, Crystals)
      const roofTop = 16, creaseY = 32, roofBot = 36;
      for (let y = roofTop; y <= roofBot + 2; y++) {
        const slopeF = Math.min(1, (y - roofTop) / (creaseY - roofTop));
        const half = Math.round(14 + slopeF * 24);
        for (let x = cx - half; x <= cx + half; x++) {
          const sIdx = Math.floor((x - 4) / 6);
          const isA = (sIdx & 1) === 0;
          const inS = ((x - 4) % 6 + 6) % 6;
          if (y > roofBot) {
            const drop = (inS >= 1 && inS <= 4) ? ((inS === 2 || inS === 3) ? 2 : 1) : 0;
            if (y > roofBot + drop) continue;
          }
          const pal = isA ? cfg.cA : cfg.cB;
          let col = y <= roofTop + 3 ? pal[0] : (y < creaseY ? pal[1] : (y === creaseY ? pal[3] : pal[2]));
          if (y === roofBot + 2 && cfg.trim) col = cfg.trim;
          ovPb.set(x, y, col);
        }
      }
      ovPb.rect(cx - 15, roofTop - 1, 31, 2, id === 'quills' ? '#d9a426' : postMid);
      if (winter) ovPb.dustSnow(15, 29, 2);
      else if (spring) { ovPb.rect(18, 24, 2, 1, '#ffb8dc'); ovPb.rect(64, 25, 2, 1, '#ffe4f2'); }
      else if (autumn) { ovPb.rect(18, 24, 2, 2, '#f0be42'); ovPb.rect(63, 24, 2, 2, '#d64b2e'); }
      drawRooftopCrest(ovPb, id, cx, season);

      if (id === 'crystals' && !closed) {
        glowPoints = [
          { x: cx, y: 12, r: 30, color: '110, 232, 255' },
          { x: 26, y: 52 + bOff, r: 22, color: '206, 138, 255' }
        ];
      }
    }

    ovPb.outline(ovOutline);
    ovCtx.drawImage(ovPb.toCanvas(), 0, 0);

    const overhead = { canvas: ovC, anchorX: cx, anchorY: groundY };
    if (ovAnimPatches) overhead.animPatches = ovAnimPatches;

    const out = {
      canvas: c,
      anchorX: cx,
      anchorY: groundY,
      overhead,
      overheadSortOffset: 14
    };
    if (!closed && !glowPoints) {
      glowPoints = [{ x: cx, y: 50 + bOff, r: 24, color: '255, 222, 148', strength: 0.72 }];
    }
    if (glowPoints) out.marketGlowPoints = glowPoints;
    return out;
  }

  // 5. CONICAL POINTED CIRCUS-STYLE MARKET TENTS (66×84, 4 Canon Patterns + Fluttering Top Pennant!)
  function paintMarketTent(variant, seasonArg, closed) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 66, h = 84;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 33, groundY = 74;

    drawShadow(ctx, cx, groundY + 2, 27, 6.5, 0.24);
    const pb = new PixelBuf(w, h);

    const TENT_THEMES = {
      diamond_coral: {
        aHi: '#ff968a', aMid: '#e8685c', aSh: '#bd453c',
        bHi: '#ffffff', bMid: '#fff5e8', bSh: '#dfd0bd',
        skirtA: '#e8685c', skirtB: '#fff5e8', trim: '#f5c73d',
        flag: '#e85d6b', flagHi: '#ff9ca6', flagSh: '#a82d3a', outline: '#471e1e'
      },
      stripe_gold: {
        aHi: '#ffe678', aMid: '#f2c43d', aSh: '#c7931c',
        bHi: '#ffab66', bMid: '#e67c32', bSh: '#b35317',
        skirtA: '#e67c32', skirtB: '#ffe278', trim: '#fff4cc',
        flag: '#f2c43d', flagHi: '#fff099', flagSh: '#b88618', outline: '#4a2910'
      },
      checker_purple: {
        aHi: '#a98ed9', aMid: '#7d62ad', aSh: '#563e82',
        bHi: '#ffffff', bMid: '#f4eefc', bSh: '#d4c8e6',
        skirtA: '#7d62ad', skirtB: '#f4eefc', trim: '#f5c73d',
        flag: '#9b6ad6', flagHi: '#cfaeff', flagSh: '#613c94', outline: '#2d1c47'
      },
      stripe_blue: {
        aHi: '#8cc9f5', aMid: '#589ed6', aSh: '#3674ab',
        bHi: '#ffffff', bMid: '#f2f8ff', bSh: '#cde0f2',
        skirtA: '#589ed6', skirtB: '#f2f8ff', trim: '#ffe066',
        flag: '#4da6e8', flagHi: '#99d6ff', flagSh: '#286fa8', outline: '#1c324d'
      }
    };
    const T = TENT_THEMES[variant] || TENT_THEMES.diamond_coral;

    pb.line(9, 53, 4, groundY - 2, '#9c7850', 1);
    pb.line(57, 53, 62, groundY - 2, '#9c7850', 1);
    pb.rect(3, groundY - 3, 2, 4, '#6e4526');
    pb.rect(61, groundY - 3, 2, 4, '#6e4526');

    const wallL = 11, wallR = 55, skirtTop = 51, skirtBot = groundY - 1;
    for (let y = skirtTop; y <= skirtBot; y++) {
      for (let x = wallL; x <= wallR; x++) {
        const u = (x - cx) / 22;
        const stripe = ((Math.floor((x - wallL) / 6)) & 1) === 0;
        let col = stripe ? T.skirtA : T.skirtB;
        if (y < skirtTop + 4) col = stripe ? T.aSh : T.bSh;
        else if (u > 0.45) col = stripe ? T.aSh : T.bSh;
        else if (u < -0.52) col = stripe ? T.aHi : T.bHi;
        pb.set(x, y, col);
      }
    }

    if (closed) {
      drawClosedTentFlaps(pb, T, cx, skirtBot);
    } else {
      const doorTop = 55, doorHW = 10;
      for (let y = doorTop; y <= skirtBot; y++) {
        const f = (y - doorTop) / Math.max(1, skirtBot - doorTop);
        const hw = Math.round(4 + f * doorHW);
        for (let x = cx - hw; x <= cx + hw; x++) {
          const depthCol = y < doorTop + 6 ? '#2e1d29' : (Math.abs(x - cx) < hw - 2 ? '#4d313d' : '#3a2430');
          pb.set(x, y, depthCol);
        }
      }
      pb.rect(cx - 8, 67, 17, 6, '#9c6334');
      pb.rect(cx - 7, 68, 15, 4, '#bd824c');
      pb.rect(cx - 8, 67, 17, 1, '#e6b882');
      if (variant === 'diamond_coral') {
        pb.ellipse(cx - 4, 66, 2.5, 2, '#e63946'); pb.set(cx - 5, 65, '#ff9ca6');
        pb.ellipse(cx + 1, 66, 2.5, 2, '#f5c73d'); pb.set(cx, 65, '#fff6bd');
        pb.ellipse(cx + 5, 66, 2.3, 2, '#e63946');
      } else if (variant === 'stripe_gold') {
        pb.ellipse(cx - 3, 66, 3.5, 2, '#e0983b'); pb.set(cx - 4, 65, '#ffe082');
        pb.rect(cx + 2, 64, 4, 4, '#ffd44d'); pb.set(cx + 3, 65, '#ffffff');
      } else if (variant === 'checker_purple') {
        pb.rect(cx - 5, 64, 3, 4, '#66e0ff'); pb.set(cx - 4, 64, '#ffffff');
        pb.rect(cx - 1, 64, 3, 4, '#ff7ec0'); pb.set(cx, 64, '#ffffff');
        pb.rect(cx + 3, 64, 4, 4, '#c77dff'); pb.set(cx + 4, 64, '#f0d4ff');
      } else {
        pb.rect(cx - 5, 65, 4, 3, '#c77a3e'); pb.ellipse(cx - 3, 64, 2.5, 1.8, '#ff80c0');
        pb.rect(cx + 1, 65, 4, 3, '#c77a3e'); pb.ellipse(cx + 3, 64, 2.5, 1.8, '#7ce0ff');
      }

      for (let y = doorTop; y <= skirtBot; y++) {
        const f = (y - doorTop) / Math.max(1, skirtBot - doorTop);
        const off = Math.round(4 + f * doorHW);
        pb.rect(cx - off - 3, y, 4, 1, y === 64 ? T.trim : (f > 0.5 ? T.bMid : T.bHi));
        pb.rect(cx + off,     y, 4, 1, y === 64 ? T.trim : (f > 0.5 ? T.bSh  : T.bMid));
      }
      pb.rect(cx, doorTop + 1, 1, 2, '#3d2c36');
      pb.rect(cx - 1, doorTop + 3, 3, 3, '#ffd452');
      pb.set(cx, doorTop + 4, '#ffffff');
    }

    const coneTop = 14, coneBot = 52;
    for (let y = coneTop; y <= coneBot + 2; y++) {
      const f = Math.min(1, (y - coneTop) / (coneBot - coneTop));
      const half = Math.round(1.5 + Math.pow(f, 1.18) * 26.5);
      for (let x = cx - half; x <= cx + half; x++) {
        const relX = (x - cx) / Math.max(1, half);
        if (y > coneBot) {
          const sc = ((x - 4) % 6 + 6) % 6;
          const drop = (sc >= 1 && sc <= 4) ? ((sc === 2 || sc === 3) ? 2 : 1) : 0;
          if (y > coneBot + drop) continue;
        }
        let isA = true;
        if (variant === 'diamond_coral') {
          const u = (x - cx) * 0.24;
          const v = (y - coneTop) * 0.16;
          isA = ((Math.floor(u + v) + Math.floor(v - u)) & 1) === 0;
        } else if (variant === 'checker_purple') {
          const gx = Math.floor((relX + 1.0) * 3.5);
          const gy = Math.floor((y - coneTop) / 6);
          isA = ((gx + gy) & 1) === 0;
        } else if (variant === 'stripe_gold') {
          const ang = (relX + 1.0) * 3.6 + f * 1.4;
          isA = (Math.floor(ang) & 1) === 0;
        } else {
          if (y >= coneBot - 8 && y <= coneBot - 1) {
            const u = (x - cx) * 0.28;
            const v = (y - (coneBot - 8)) * 0.28;
            isA = ((Math.floor(u + v) + Math.floor(v - u)) & 1) === 0;
          } else {
            const gore = Math.floor((relX + 1.0) * 3.5);
            isA = (gore & 1) === 0;
          }
        }
        let col;
        if (y === coneBot + 2) col = T.trim;
        else if (relX < -0.34) col = isA ? T.aHi : T.bHi;
        else if (relX > 0.36) col = isA ? T.aSh : T.bSh;
        else col = isA ? T.aMid : T.bMid;
        if (y === coneBot && !winter) col = T.trim;
        pb.set(x, y, col);
      }
    }

    pb.rect(cx - 1, 6, 2, 9, '#d9a026');
    pb.set(cx - 1, 6, '#fff6ba');
    pb.ellipse(cx, 5, 2, 2, '#f5c73d');
    pb.set(cx - 1, 4, '#ffffff');

    if (winter) {
      for (let y = coneTop; y <= coneTop + 22; y++) {
        const f = Math.min(1, (y - coneTop) / (coneBot - coneTop));
        const half = Math.round(1.5 + Math.pow(f, 1.18) * 26.5);
        for (let x = cx - half; x <= cx + half; x++) {
          const drift = Math.sin(x * 0.25 + 1.1) * 2.2 + Math.cos(x * 0.45) * 1.1;
          const snowY = coneTop + 17 + drift;
          if (y <= snowY) {
            const d = snowY - y;
            let sc = '#ffffff';
            if (d < 1.2) sc = '#95b9d6';
            else if (d < 2.8) sc = '#c7e2f5';
            else if (d < 5.5) sc = '#eaf5ff';
            pb.set(x, y, sc);
          }
        }
      }
      for (let x = cx - 26; x <= cx + 26; x += 6) {
        pb.rect(x, coneBot + 2, 1, 2 + (Math.abs(x) % 2), '#bce8ff');
      }
    } else if (spring) {
      pb.dustPetals(16, 48, 311, 10);
    } else if (autumn) {
      pb.dustAutumnLeaves(16, 48, 317, 10);
      drawPumpkin(pb, 8, groundY - 2, 3);
    }

    pb.outline(T.outline);
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const animPatches = [
      buildWavingFlagPatch({
        anchorX: cx + 1, anchorY: 7, len: 14, height: 5,
        frames: 8, fps: 8, amp: 1.7, freq: 0.40,
        col: T.flag, hiCol: T.flagHi, shCol: T.flagSh,
        outlineCol: T.outline, shape: 'pennant', phase: variant.length * 0.31
      })
    ];

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches,
      marketGlowPoints: closed ? undefined : [{ x: cx, y: 61, r: 22, color: '255, 224, 148', strength: 0.72 }]
    };
  }

  function buildMarketStall(variantOrColor, season) {
    const sprite = paintMarketStall(variantOrColor, season, false);
    sprite.closed = paintMarketStall(variantOrColor, season, true);
    return sprite;
  }

  function buildMarketTent(theme, season) {
    const sprite = paintMarketTent(theme, season, false);
    sprite.closed = paintMarketTent(theme, season, true);
    return sprite;
  }

  return {
    STALL_IDS: Object.keys(STALL_CONFIGS),
    buildMarketStall,
    buildMarketTent
  };
})();
