// =============================================================================
// PONYVILLE LEISURE BUILDINGS: 4 MAIN LOBBIES + 11 MULTIPLAYER SUB-ROOMS
//   1. Market Cider Tavern (tavern -> tavern_lounge, tavern_vip)
//   2. Royal Flush Poker Club (poker_club -> poker_blackjack, poker_texas, poker_casual)
//   3. Ponyville Chess Club (chess_club -> chess_western, chess_eastern)
//   4. Ponyville Grand Stadium (stadium -> stadium_basketball, stadium_soccer,
//                               stadium_racket, stadium_pingpong)
// Strict 1:1 Logical Pixel Art — Bespoke Baked Floors, Courts, Walls & Props!
// =============================================================================
(function (global) {
  'use strict';

  const PI = global.PonyvilleInteriors;
  const IS = global.PonyvilleInteriorSprites;
  const ST = global.PonyvilleSpriteTools;
  if (!PI || !PI.registerInterior || !PI.registerExteriorPortal || !PI._helpers) {
    throw new Error('ponyville-interiors-leisure.js requires PonyvilleInteriors');
  }

  const {
    pctX,
    pctY,
    hash2,
    makeCanvas,
    bevelBox,
    inEllipse,
    fillWoodPlanks,
    fillBakeryTile,
    fillDiamondMarble,
    fillVelvetCarpet,
    fillStripedWall,
    drawWainscot,
    drawArchedWindow,
    drawDoorOpening,
    paintMultiplyRect
  } = PI._helpers;

  // ===========================================================================
  // 1. CUSTOM LEISURE PIXEL-ART SPRITES (Registered into PonyvilleInteriorSprites)
  // ===========================================================================
  if (IS && IS.registerSprites && ST && ST.PixelBuf) {
    const PixelBuf = ST.PixelBuf;
    const drawShadow = ST.drawShadow || function (ctx, cx, cy, rx, ry, a) {
      ctx.save();
      ctx.fillStyle = `rgba(22, 16, 28, ${a || 0.24})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    function sBevel(pb, x, y, w, h, hi, mid, sh) {
      if (w <= 0 || h <= 0) return;
      pb.rect(x, y, w, h, mid);
      if (w >= 2 && h >= 2) {
        pb.rect(x, y, w, 1, hi);
        pb.rect(x, y, 1, h, hi);
        pb.rect(x + w - 1, y + 1, 1, h - 1, sh);
        pb.rect(x + 1, y + h - 1, w - 1, 1, sh);
      }
    }

    // 1.1 leis_bar_counter: Warm oak cider tavern bar counter with brass taps & frothy mugs
    function buildLeisBarCounter() {
      const w = 104, h = 44;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 52, groundY = 40;
      drawShadow(ctx, cx, groundY + 1, 49, 4.5, 0.26);
      const pb = new PixelBuf(w, h);

      // Front paneled oak bar body
      sBevel(pb, 4, 18, 96, 22, '#b8763e', '#8c5326', '#593215');
      for (let x = 10; x <= 84; x += 22) {
        sBevel(pb, x, 22, 18, 13, '#a66835', '#78441e', '#4d2910');
      }
      // Brass foot rail along bottom
      pb.rect(7, 37, 90, 2, '#e6b83e');
      pb.rect(7, 37, 90, 1, '#fff099');

      // Thick polished mahogany bar top
      sBevel(pb, 2, 12, 100, 7, '#e8ae6b', '#ba773d', '#6e3f19');

      // Brass twin cider tap tower in center
      sBevel(pb, 46, 3, 12, 11, '#fff099', '#e6b83e', '#996e18');
      pb.rect(44, 6, 3, 3, '#ffd859');
      pb.rect(57, 6, 3, 3, '#ffd859');
      pb.rect(48, 2, 2, 3, '#d94545');
      pb.rect(54, 2, 2, 3, '#5ca847');

      // Frothy cider mugs & amber bottles along counter
      const mugs = [14, 24, 72, 82];
      for (const mx of mugs) {
        pb.rect(mx, 8, 5, 6, '#e68c2e');
        pb.rect(mx, 8, 5, 2, '#fff7e0');
        pb.rect(mx + 1, 10, 1, 3, '#ffd478');
        pb.rect(mx + 5, 10, 1, 3, '#ba773d');
      }
      // Small brass lantern on left end
      pb.rect(34, 6, 5, 7, '#ffe066');
      pb.rect(35, 7, 3, 5, '#fffbe0');
      pb.rect(33, 5, 7, 1, '#b88524');

      pb.outline('#381d0e');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        colW: 96, colH: 20,
        glowPoints: [{ x: 36, y: 9, r: 44, color: '255, 206, 118', strength: 0.9, flicker: true }],
        label: '橡木苹果酒吧台'
      };
    }

    // 1.2 leis_poker_table / leis_poker_table_red: Oval baize card table with chips & cards
    function buildPokerTable(isRed) {
      const w = isRed ? 82 : 74, h = isRed ? 48 : 44;
      const { c, ctx } = makeCanvas(w, h);
      const cx = Math.floor(w / 2), groundY = h - 4;
      drawShadow(ctx, cx, groundY + 1, Math.floor(w * 0.44), 6, 0.28);
      const pb = new PixelBuf(w, h);

      // Pedestal mahogany legs
      sBevel(pb, cx - 18, h - 18, 8, 14, '#9c5a30', '#6e3b1c', '#3d1e0d');
      sBevel(pb, cx + 10, h - 18, 8, 14, '#9c5a30', '#6e3b1c', '#3d1e0d');
      pb.rect(cx - 12, h - 10, 24, 3, '#542c14');

      const rx = Math.floor(w * 0.45), ry = Math.floor(h * 0.34);
      const ty = Math.floor(h * 0.42);
      // Thick padded mahogany/leather rim
      pb.ellipse(cx, ty + 3, rx, ry, '#4a2112');
      pb.ellipse(cx, ty, rx, ry, isRed ? '#7a2520' : '#6e3b1c');
      pb.ellipse(cx, ty - 1, rx - 3, ry - 2, isRed ? '#a83c32' : '#96562e');
      // Gold inlay line
      pb.ellipse(cx, ty - 1, rx - 6, ry - 4, '#e6b83e');
      // Rich green or royal crimson felt baize
      pb.ellipse(cx, ty - 1, rx - 7, ry - 5, isRed ? '#9e1f32' : '#1e7a48');
      pb.ellipse(cx, ty - 2, rx - 10, ry - 7, isRed ? '#b8283e' : '#269458');

      // White playing cards fanned in center
      for (let i = -2; i <= 2; i++) {
        const px = cx + i * 5 - 1;
        pb.rect(px, ty - 4, 4, 5, '#ffffff');
        pb.set(px + 1, ty - 2, (i & 1) ? '#d92638' : '#222630');
      }
      // Colorful poker chip stacks around table
      const chips = [
        [cx - 18, ty - 1, '#e63946'], [cx - 14, ty + 2, '#3a86ff'],
        [cx + 15, ty - 2, '#ffd166'], [cx + 19, ty + 1, '#f4f8ff']
      ];
      for (const [qx, qy, col] of chips) {
        pb.rect(qx, qy - 2, 4, 4, col);
        pb.rect(qx, qy - 2, 4, 1, '#ffffff');
      }

      pb.outline('#26110a');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        colW: w - 8, colH: isRed ? 30 : 26,
        label: isRed ? '德州扑克红绒牌桌' : '经典绿绒扑克牌桌'
      };
    }

    // 1.3 leis_chess_table: Inlaid walnut-and-ivory Western chess table
    function buildChessTable() {
      const w = 44, h = 38;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 22, groundY = 34;
      drawShadow(ctx, cx, groundY + 1, 18, 4, 0.24);
      const pb = new PixelBuf(w, h);

      // Carved walnut legs
      sBevel(pb, 8, 22, 4, 12, '#a66b38', '#784620', '#4a2910');
      sBevel(pb, 32, 22, 4, 12, '#a66b38', '#784620', '#4a2910');
      pb.rect(11, 27, 22, 2, '#5e3416');

      // Table frame
      sBevel(pb, 4, 9, 36, 16, '#cc8e52', '#8c5527', '#522e12');
      // 8x6 crisp checkerboard inlay
      for (let r = 0; r < 6; r++) {
        for (let col = 0; col < 8; col++) {
          const even = ((r + col) & 1) === 0;
          pb.rect(10 + col * 3, 11 + r * 2, 3, 2, even ? '#fff4d9' : '#422c20');
        }
      }
      // Tiny ivory & ebony chess pieces standing on board
      pb.rect(12, 11, 2, 3, '#ffffff');
      pb.rect(20, 12, 2, 4, '#fff2cc');
      pb.rect(28, 15, 2, 3, '#221c24');
      pb.rect(16, 16, 2, 4, '#221c24');
      // Brass chess clock on side
      pb.rect(6, 14, 3, 4, '#e6b83e');

      pb.outline('#2e190c');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        colW: 36, colH: 18,
        label: '国际象棋胡桃木棋桌'
      };
    }

    // 1.4 leis_go_table: Low Japanese/Eastern cedar Go & Gomoku floor table (goban)
    function buildGoTable() {
      const w = 44, h = 32;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 22, groundY = 28;
      drawShadow(ctx, cx, groundY + 1, 18, 4, 0.22);
      const pb = new PixelBuf(w, h);

      // Short traditional carved cedar legs
      pb.rect(8, 22, 4, 6, '#9c622e');
      pb.rect(32, 22, 4, 6, '#7d4b1e');
      // Thick golden kaya-wood goban block
      sBevel(pb, 6, 8, 32, 15, '#f7d58b', '#e0b05c', '#a3712a');
      // Crisp 1px grid lines
      for (let gx = 10; gx <= 34; gx += 4) pb.rect(gx, 10, 1, 11, '#6e4a1f');
      for (let gy = 10; gy <= 20; gy += 2) pb.rect(10, gy, 25, 1, '#6e4a1f');
      // Black & white Go / Gomoku stones placed on intersections
      const stones = [
        [14, 12, '#1f232b'], [18, 12, '#ffffff'], [18, 14, '#1f232b'],
        [22, 14, '#ffffff'], [22, 16, '#1f232b'], [26, 14, '#1f232b'],
        [26, 16, '#ffffff'], [30, 18, '#ffffff'], [14, 16, '#ffffff']
      ];
      for (const [sx, sy, col] of stones) pb.rect(sx - 1, sy - 1, 2, 2, col);
      // Flanking stone bowls (goke)
      pb.ellipse(3, 18, 3, 2.2, '#693c1c'); pb.set(3, 17, '#1f232b');
      pb.ellipse(40, 18, 3, 2.2, '#693c1c'); pb.set(40, 17, '#ffffff');

      pb.outline('#3b2210');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        colW: 36, colH: 16,
        label: '榧木围棋 / 五子棋盘'
      };
    }

    // 1.5 leis_tatami_cushion: Walk-on brocade zabuton floor seat
    function buildTatamiCushion() {
      const w = 22, h = 16;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 11, groundY = 13;
      drawShadow(ctx, cx, groundY, 9, 3, 0.18);
      const pb = new PixelBuf(w, h);
      sBevel(pb, 2, 3, 18, 10, '#e86878', '#bf3b4e', '#7d1e2e');
      pb.rect(4, 5, 14, 6, '#d4485c');
      pb.rect(10, 7, 2, 2, '#ffd859'); // center silk tassel knot
      pb.outline('#4a1420');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        colW: 0, colH: 0,
        sortOffset: -8,
        seats: [{ dx: 0, dy: -3, lift: 2 }],
        label: '和室织锦坐垫'
      };
    }

    // 1.6 leis_pingpong_table: Tournament blue ping-pong table with white lines & net
    function buildPingPongTable() {
      const w = 72, h = 44;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 36, groundY = 40;
      drawShadow(ctx, cx, groundY + 1, 33, 5, 0.25);
      const pb = new PixelBuf(w, h);

      // Steel folding legs
      pb.rect(10, 28, 3, 11, '#4a5568');
      pb.rect(59, 28, 3, 11, '#4a5568');
      pb.rect(24, 28, 3, 10, '#364050');
      pb.rect(45, 28, 3, 10, '#364050');
      pb.rect(12, 33, 48, 2, '#2d3748');

      // Table apron & top
      sBevel(pb, 4, 10, 64, 20, '#3b82f6', '#1d5bbf', '#133a7a');
      // Crisp white court perimeter & center service line
      pb.rect(5, 11, 62, 1, '#ffffff');
      pb.rect(5, 28, 62, 1, '#ffffff');
      pb.rect(5, 11, 1, 18, '#ffffff');
      pb.rect(66, 11, 1, 18, '#ffffff');
      pb.rect(6, 19, 60, 1, '#dbeafe');

      // Center vertical mesh net + posts
      pb.rect(35, 6, 2, 25, '#1e293b');
      for (let ny = 7; ny < 29; ny += 2) {
        pb.rect(35, ny, 2, 1, '#e2e8f0');
      }
      pb.rect(35, 6, 2, 2, '#ffffff');
      // Red & black ping-pong paddles + orange ball resting on table
      pb.ellipse(15, 16, 2.5, 2, '#e63946'); pb.rect(12, 16, 2, 1, '#d4a373');
      pb.ellipse(57, 23, 2.5, 2, '#1f2937'); pb.rect(59, 23, 2, 1, '#d4a373');
      pb.rect(28, 15, 2, 2, '#ffbe0b');

      pb.outline('#111827');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        colW: 64, colH: 22,
        label: '标准蓝面乒乓球桌'
      };
    }

    // 1.7 leis_bleacher: 3-tier wooden stadium spectator bleacher bench (3 seats!)
    function buildBleacher() {
      const w = 92, h = 38;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 46, groundY = 34;
      drawShadow(ctx, cx, groundY + 1, 44, 4, 0.24);
      const pb = new PixelBuf(w, h);

      // Steel support frame
      for (const sx of [10, 44, 78]) {
        pb.rect(sx, 8, 4, 26, '#5c6678');
        pb.rect(sx + 1, 8, 1, 26, '#8c98ad');
      }
      // 3 tiered wooden spectator planks
      sBevel(pb, 4, 6, 84, 7, '#f2c185', '#cf904c', '#8c5823');
      sBevel(pb, 4, 15, 84, 7, '#ebba7d', '#c78846', '#82501e');
      sBevel(pb, 4, 24, 84, 7, '#e3b074', '#bd7f3e', '#784819');

      pb.outline('#332012');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        colW: 84, colH: 20,
        seats: [
          { dx: -26, dy: -6, lift: 5 },
          { dx: 0,   dy: -6, lift: 5 },
          { dx: 26,  dy: -6, lift: 5 }
        ],
        label: '体育馆木质观众看台'
      };
    }

    // 1.8 leis_trophy_case: Glowing Ponyville Stadium championship trophy case
    function buildTrophyCase() {
      const w = 44, h = 52;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 22, groundY = 48;
      drawShadow(ctx, cx, groundY + 1, 19, 4, 0.25);
      const pb = new PixelBuf(w, h);

      // Mahogany cabinet base & top cornice
      sBevel(pb, 4, 34, 36, 14, '#a66b38', '#784620', '#4a2910');
      sBevel(pb, 3, 4, 38, 5, '#cc8e52', '#8c5527', '#522e12');
      // Illuminated glass showcase interior
      pb.rect(6, 9, 32, 25, '#2b3a55');
      pb.rect(7, 10, 30, 23, '#3b5278');
      pb.rect(7, 21, 30, 2, '#d4a373'); // middle glass shelf
      // Golden trophies!
      // Top shelf: grand championship cup
      pb.rect(18, 12, 8, 5, '#ffd859');
      pb.rect(19, 13, 2, 3, '#fff9cc');
      pb.rect(20, 17, 4, 2, '#e6b83e');
      pb.rect(18, 19, 8, 2, '#b88524');
      // Bottom shelf: 2 silver/gold medals & cups
      pb.rect(10, 25, 6, 5, '#e2e8f0'); pb.rect(11, 30, 4, 2, '#94a3b8');
      pb.rect(28, 24, 6, 6, '#ffd859'); pb.rect(29, 30, 4, 2, '#b88524');
      // Diagonal glass glare streak
      pb.line(9, 12, 17, 20, '#93c5fd', 1);
      pb.line(25, 24, 33, 32, '#93c5fd', 1);

      pb.outline('#241812');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        colW: 36, colH: 16,
        glowPoints: [{ x: cx, y: 18, r: 42, color: '255, 224, 130', strength: 0.75, flicker: false }],
        label: '小马谷冠军奖杯陈列柜'
      };
    }

    // 1.9 leis_bball_hoop_left / leis_bball_hoop_right: Basketball hoops!
    function buildBballHoop(facingRight) {
      const w = 34, h = 58;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 17, groundY = 54;
      drawShadow(ctx, cx, groundY + 1, 10, 3.5, 0.24);
      const pb = new PixelBuf(w, h);

      const postX = facingRight ? 7 : 22;
      const boardX = facingRight ? 13 : 17;
      const rimX = facingRight ? 17 : 9;
      // Weighted padded base & steel stanchion
      sBevel(pb, postX - 3, 44, 11, 10, '#3b82f6', '#1d4ed8', '#1e3a8a');
      pb.rect(postX, 12, 5, 33, '#64748b');
      pb.rect(postX + 1, 12, 2, 33, '#cbd5e1');
      // Acrylic backboard
      sBevel(pb, boardX, 5, 4, 20, '#ffffff', '#dbeafe', '#93c5fd');
      // Orange iron rim & white net
      pb.rect(rimX, 18, 9, 2, '#f97316');
      for (let ny = 20; ny < 28; ny += 2) {
        pb.rect(rimX + 1, ny, 7, 1, '#f8fafc');
      }
      pb.rect(rimX + 2, 21, 1, 6, '#e2e8f0');
      pb.rect(rimX + 6, 21, 1, 6, '#e2e8f0');

      pb.outline('#1e293b');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        colW: 16, colH: 12,
        label: '标准亚克力篮球架'
      };
    }

    // 1.10 leis_umpire_chair: Elevated wooden tennis/badminton umpire chair
    function buildUmpireChair() {
      const w = 24, h = 44;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 12, groundY = 40;
      drawShadow(ctx, cx, groundY + 1, 9, 3, 0.22);
      const pb = new PixelBuf(w, h);

      // Tall ladder legs
      pb.rect(5, 16, 2, 24, '#8c5527');
      pb.rect(17, 16, 2, 24, '#6e3f19');
      for (let ry = 22; ry <= 34; ry += 6) pb.rect(7, ry, 10, 2, '#b57840');
      // Elevated seat & backrest
      sBevel(pb, 4, 5, 16, 9, '#f0f9ff', '#38bdf8', '#0284c7');
      sBevel(pb, 4, 14, 16, 4, '#e0f2fe', '#0ea5e9', '#0369a1');

      pb.outline('#1e293b');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        colW: 16, colH: 12,
        seats: [{ dx: 0, dy: -12, lift: 10 }],
        label: '网羽裁判高脚椅'
      };
    }

    // 1.11 leis_stage_mic: Vintage brass standing microphone for Tavern Acoustic Lounge
    function buildStageMic() {
      const w = 16, h = 34;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 8, groundY = 31;
      drawShadow(ctx, cx, groundY, 5, 2, 0.22);
      const pb = new PixelBuf(w, h);
      pb.ellipse(cx, 30, 5, 2, '#475569');
      pb.rect(cx - 1, 10, 2, 20, '#cbd5e1');
      pb.rect(cx - 2, 5, 4, 6, '#e2e8f0');
      pb.rect(cx - 1, 6, 2, 4, '#ffd859');
      pb.outline('#1e293b');
      ctx.drawImage(pb.toCanvas(), 0, 0);
      return {
        canvas: c, anchorX: cx, anchorY: groundY,
        colW: 10, colH: 8,
        glowPoints: [{ x: cx, y: 8, r: 36, color: '255, 222, 138', strength: 0.7, flicker: false }],
        label: '复古驻唱麦克风'
      };
    }

    IS.registerSprites({
      leis_bar_counter:      buildLeisBarCounter,
      leis_poker_table:      () => buildPokerTable(false),
      leis_poker_table_red:  () => buildPokerTable(true),
      leis_chess_table:      buildChessTable,
      leis_go_table:         buildGoTable,
      leis_tatami_cushion:   buildTatamiCushion,
      leis_pingpong_table:   buildPingPongTable,
      leis_bleacher:         buildBleacher,
      leis_trophy_case:      buildTrophyCase,
      leis_bball_hoop_left:  () => buildBballHoop(true),
      leis_bball_hoop_right: () => buildBballHoop(false),
      leis_umpire_chair:     buildUmpireChair,
      leis_stage_mic:        buildStageMic
    });
  }

  // ===========================================================================
  // 2. SHARED LEISURE ARCHITECTURAL BAKING HELPERS
  // ===========================================================================
  function drawRoomShell(pb, W, H, opts) {
    const pad = opts.pad || 32;
    const wallH = opts.wallH || 84;
    const fx0 = pad, fx1 = W - pad;
    const fy0 = pad + wallH, fy1 = H - pad;
    const outCol = opts.voidBg || '#1c1522';

    pb.rect(0, 0, W, H, outCol);
    // Outer architectural border shell
    bevelBox(pb, fx0 - 8, pad - 8, (fx1 - fx0) + 16, (fy1 - pad) + 16,
      opts.trimHi || '#8a6240', opts.trimMid || '#5c3c24', opts.trimSh || '#2b1a10');

    // Back wall
    if (opts.wallStyle === 'striped') {
      fillStripedWall(pb, fx0, pad, fx1, fy0, opts.stripeW || 14, opts.wallA, opts.wallB);
    } else {
      pb.rect(fx0, pad, fx1 - fx0, wallH, opts.wallA || '#59372a');
    }
    if (opts.wainscot) {
      drawWainscot(pb, fx0, fy0 - (opts.wainscotH || 26), fx1, fy0, opts.wainscot);
    }
    // Crown molding
    pb.rect(fx0, pad, fx1 - fx0, 3, opts.trimHi || '#c9975b');
    pb.rect(fx0, pad + 3, fx1 - fx0, 2, opts.trimSh || '#3d2414');
    return { fx0, fx1, fy0, fy1, pad, wallH };
  }

  function drawArchPortalDoor(pb, cx, fy0, pal) {
    const hw = 22, topY = fy0 - 54;
    const x0 = cx - hw, x1 = cx + hw;
    const archCy = topY + hw;
    for (let y = topY; y < fy0; y++) {
      for (let x = x0; x <= x1; x++) {
        let inOut = true, inIn = true;
        if (y < archCy) {
          const dx = (x - cx) / hw, dy = (y - archCy) / hw;
          const d2 = dx * dx + dy * dy;
          if (d2 > 1.04) inOut = false;
          if (d2 > 0.72) inIn = false;
        } else {
          if (x < x0 + 4 || x > x1 - 4) inIn = false;
        }
        if (!inOut) continue;
        if (!inIn) {
          pb.set(x, y, x < cx ? (pal.hi || '#e6b83e') : (pal.mid || '#b88524'));
        } else {
          const innerGlow = (y > fy0 - 16) ? (pal.glow || '#594238') : (pal.dark || '#1a121f');
          pb.set(x, y, innerGlow);
        }
      }
    }
    // Threshold sill
    pb.rect(x0 - 2, fy0 - 2, hw * 2 + 5, 4, pal.hi || '#ffe082');
    pb.rect(x0 - 2, fy0 + 2, hw * 2 + 5, 2, pal.sh || '#6e471a');
  }

  function fillTatamiFloor(pb, x0, y0, x1, y1) {
    const mw = 64, mh = 36;
    for (let y = y0; y < y1; y++) {
      const ty = Math.floor((y - y0) / mh);
      const ly = (y - y0) % mh;
      for (let x = x0; x < x1; x++) {
        const tx = Math.floor((x - x0) / mw);
        const lx = (x - x0) % mw;
        const border = (lx <= 2 || lx >= mw - 3 || ly <= 2 || ly >= mh - 3);
        if (border) {
          pb.set(x, y, ((lx === 1 || ly === 1) ? '#2f4f3e' : '#1b3026'));
        } else {
          const alt = ((tx + ty) & 1) === 0;
          const weave = alt ? ((y & 1) ? '#d6c88d' : '#cbbd80') : ((x & 1) ? '#d1c386' : '#c5b77a');
          pb.set(x, y, weave);
        }
      }
    }
  }

  function fillCasinoCarpet(pb, x0, y0, x1, y1, base, hi, sh, accent) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const u = (x - x0) % 24;
        const v = (y - y0) % 24;
        const md = Math.abs(u - 12) + Math.abs(v - 12);
        let col = base;
        if (md === 6) col = accent;
        else if (md <= 2) col = hi;
        else if (((x + y) & 3) === 0) col = sh;
        pb.set(x, y, col);
      }
    }
  }

  function fillHardwoodCourt(pb, x0, y0, x1, y1) {
    const ph = 6;
    for (let y = y0; y < y1; y++) {
      const row = Math.floor((y - y0) / ph);
      const ly = (y - y0) % ph;
      const stag = (row * 19) % 36;
      for (let x = x0; x < x1; x++) {
        const bi = Math.floor((x - x0 + stag) / 36);
        const seam = ((x - x0 + stag) % 36) === 0 || ly === 0;
        const h = hash2(bi, row, 91);
        let col = h > 0.65 ? '#e6b873' : (h > 0.32 ? '#dba860' : '#cf9b53');
        if (seam) col = '#b37e3c';
        else if (ly === 1) col = '#f2ca88';
        pb.set(x, y, col);
      }
    }
  }

  function fillTurfStripes(pb, x0, y0, x1, y1, stripeW) {
    const sw = stripeW || 34;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const even = (Math.floor((x - x0) / sw) & 1) === 0;
        const n = hash2(x >> 1, y >> 1, 177);
        let col = even ? (n > 0.5 ? '#4ca848' : '#459e41') : (n > 0.5 ? '#5cb856' : '#53ad4d');
        pb.set(x, y, col);
      }
    }
  }

  function strokeEllipsePx(pb, cx, cy, rx, ry, col, thick) {
    const t = thick || 2;
    const steps = Math.max(96, Math.round((rx + ry) * 4));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const px = Math.round(cx + Math.cos(a) * rx);
      const py = Math.round(cy + Math.sin(a) * ry);
      pb.rect(px, py, t, t, col);
    }
  }

  function strokeArcPx(pb, cx, cy, rx, ry, a0, a1, col, thick) {
    const t = thick || 2;
    const steps = Math.max(64, Math.round((rx + ry) * 3));
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (a1 - a0) * (i / steps);
      const px = Math.round(cx + Math.cos(a) * rx);
      const py = Math.round(cy + Math.sin(a) * ry);
      pb.rect(px, py, t, t, col);
    }
  }

  // ===========================================================================
  // 3. BUILDING 1: MARKET CIDER TAVERN (3 ROOMS)
  // ===========================================================================
  const TAVERN_WOOD = { p1: '#b87a46', p2: '#a86c3b', p3: '#995f32', hi: '#cc8f58', sh: '#784620', seam: '#522e14', peg: '#3d210d' };
  const TAVERN_WAIN = { railHi: '#d49a60', railSh: '#6e3e1c', hi: '#a86c3b', mid: '#875128', sh: '#593215' };
  const TAVERN_DOOR = { frameOut: '#2b160a', frameHi: '#d49a60', frameMid: '#9c6030', frameSh: '#593215', threshHi: '#f2c885', threshMid: '#ba7a3e', stepOut: '#c9b393', finial: '#ffd859' };

  // 3A. Tavern Main Lobby (`tavern`)
  PI.registerInterior(
    'tavern',
    {
      zhName: '集市苹果酒馆大厅',
      enName: 'Market Cider Tavern Lobby',
      icon: '🍺',
      color: '#f5a623',
      ambientDim: 0.48,
      subtitle: '暖木苹果酒吧台、橡木桶酿与驻唱/私密聚会包厢入口'
    },
    {
      w: 620, h: 460, voidBg: '#21130b',
      spawn: { x: 310, y: 392 },
      exitZone: { x: 310, y: 416, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 126, x1: 576, y1: 422 }],
      interiorPortals: [
        {
          id: 'portal_tavern_lounge',
          targetId: 'tavern_lounge',
          label: '驻唱音乐包厢',
          prompt: '进入「驻唱音乐包厢」🎸',
          icon: '🎸',
          color: '#ffb74d',
          x: 176, y: 136, r: 30,
          returnX: 176, returnY: 168
        },
        {
          id: 'portal_tavern_vip',
          targetId: 'tavern_vip',
          label: '好友私密聚会包厢',
          prompt: '进入「好友私密聚会包厢」🥂',
          icon: '🥂',
          color: '#ff8a65',
          x: 444, y: 136, r: 30,
          returnX: 444, returnY: 168
        }
      ],
      decals: [
        { key: 'door_mat_exit', x: 310, y: 416 },
        { key: 'rug_patchwork_apple', x: 310, y: 298 },
        { key: 'cot_rug_oval_gold', x: 130, y: 290 },
        { key: 'cot_rug_oval_gold', x: 490, y: 290 }
      ],
      props: [
        { key: 'leis_bar_counter', x: 310, y: 204 },
        { key: 'cafe_bar_stool', x: 274, y: 224 },
        { key: 'cafe_bar_stool', x: 298, y: 224 },
        { key: 'cafe_bar_stool', x: 322, y: 224 },
        { key: 'cafe_bar_stool', x: 346, y: 224 },
        { key: 'aj_cider_barrels', x: 84, y: 164 },
        { key: 'aj_cider_barrels', x: 536, y: 164 },
        { key: 'cafe_menu_board', x: 310, y: 130, noCollide: true },
        { key: 'fireplace_hearth', x: 82, y: 248 },
        { key: 'bowl_jukebox', x: 538, y: 246 },
        { key: 'cafe_bistro_table', x: 134, y: 312 },
        { key: 'aj_wood_chair', x: 102, y: 314 },
        { key: 'aj_wood_chair', x: 166, y: 314 },
        { key: 'cafe_bistro_table', x: 486, y: 312 },
        { key: 'aj_wood_chair', x: 454, y: 314 },
        { key: 'aj_wood_chair', x: 518, y: 314 },
        { key: 'cafe_booth_bench', x: 134, y: 374 },
        { key: 'cafe_booth_bench', x: 486, y: 374 },
        { key: 'lamp_floor_warm', x: 234, y: 146 },
        { key: 'lamp_floor_warm', x: 386, y: 146 },
        { key: 'potted_fern', x: 248, y: 404 },
        { key: 'potted_fern', x: 372, y: 404 }
      ],
      roomLights: [
        { x: 310, y: 200, r: 96, color: '255, 204, 120', strength: 0.9, flicker: false },
        { x: 176, y: 142, r: 62, color: '255, 188, 102', strength: 0.75, flicker: false },
        { x: 444, y: 142, r: 62, color: '255, 174, 108', strength: 0.75, flicker: false }
      ],
      interactables: [
        {
          id: 'tavern_bar_cider', x: 310, y: 212, r: 54,
          label: '点一杯冰镇甜苹果酒', icon: '🍺',
          bubble: '咕嘟咕嘟——刚从甜苹果园橡木桶打出的绵密苹果酒，顺手拿了颗脆甜苹果！🍺🍎',
          fxKind: 'sparkle', fxColor: '#ffb74d', pickupItem: 'apple'
        },
        {
          id: 'tavern_jukebox', x: 538, y: 256, r: 44,
          label: '点播酒馆民谣点唱机', icon: '🎵',
          bubble: '咔哒——老式点唱机响起轻快的木吉他旋律，整座酒馆都热闹起来啦！🎶✨',
          fxKind: 'confetti', fxColor: '#ffd859'
        }
      ],
      residents: [
        { charId: 'berry_punch', x: 310, y: 176, facingRight: false }
      ]
    },
    function bakeTavern(pb, ctx, layout, windowRects) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#21130b', wallStyle: 'striped', wallA: '#6e3f28', wallB: '#633722',
        wainscot: TAVERN_WAIN, trimHi: '#d49a60', trimMid: '#8c5326', trimSh: '#3d210d'
      });
      fillWoodPlanks(pb, fx0, fy0, fx1, fy1, TAVERN_WOOD, 9, 41);
      drawArchPortalDoor(pb, 176, fy0, { hi: '#ffd166', mid: '#c9822b', sh: '#593215', dark: '#1f1018', glow: '#6e3b30' });
      drawArchPortalDoor(pb, 444, fy0, { hi: '#ff9f68', mid: '#c96b38', sh: '#593215', dark: '#1f1018', glow: '#6e3b30' });
      const winPal = { hi: '#d49a60', mid: '#8c5326', sh: '#4a2910', out: '#2b160a' };
      drawArchedWindow(pb, 96, 44, 15, 36, winPal, 'clear', windowRects, fy0 + 8);
      drawArchedWindow(pb, 524, 44, 15, 36, winPal, 'clear', windowRects, fy0 + 8);
      drawDoorOpening(pb, 310, fy1 - 2, layout.h - 14, TAVERN_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, fx0, fy0, fx1 - fx0, 12, 'rgba(62, 26, 8, 0.28)', 'rgba(62, 26, 8, 0.12)');
    }
  );

  // 3B. Tavern Sub-room 1: Acoustic Music Lounge (`tavern_lounge`)
  PI.registerInterior(
    'tavern_lounge',
    {
      zhName: '驻唱音乐包厢',
      enName: 'Tavern Acoustic Music Lounge',
      icon: '🎸',
      color: '#ffb74d',
      ambientDim: 0.56,
      subtitle: '集市苹果酒馆 · 暖光木质驻唱小舞台与雅座卡座'
    },
    {
      w: 540, h: 400, voidBg: '#1c0f16',
      spawn: { x: 270, y: 336 },
      exitZone: { x: 270, y: 358, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 124, x1: 496, y1: 364 }],
      decals: [
        { key: 'door_mat_exit', x: 270, y: 358 },
        { key: 'rug_velvet_royal', x: 270, y: 266 }
      ],
      props: [
        { key: 'leis_stage_mic', x: 270, y: 158 },
        { key: 'cot_harp', x: 186, y: 156 },
        { key: 'cot_cello_stand', x: 352, y: 156 },
        { key: 'cot_dj_booth', x: 432, y: 162 },
        { key: 'lamp_floor_warm', x: 108, y: 148 },
        { key: 'cafe_bistro_table', x: 136, y: 256 },
        { key: 'qs_armchair_plush', x: 94, y: 258 },
        { key: 'qs_armchair_plush', x: 178, y: 258 },
        { key: 'cafe_bistro_table', x: 404, y: 256 },
        { key: 'qs_armchair_plush', x: 362, y: 258 },
        { key: 'qs_armchair_plush', x: 446, y: 258 },
        { key: 'qs_sofa_royal', x: 152, y: 326 },
        { key: 'qs_sofa_royal', x: 388, y: 326 },
        { key: 'potted_fern', x: 68, y: 344 },
        { key: 'potted_fern', x: 472, y: 344 }
      ],
      roomLights: [
        { x: 270, y: 156, r: 92, color: '255, 214, 134', strength: 1.0, flicker: false },
        { x: 186, y: 156, r: 64, color: '255, 168, 210', strength: 0.75, flicker: false },
        { x: 352, y: 156, r: 64, color: '168, 214, 255', strength: 0.75, flicker: false }
      ],
      interactables: [
        {
          id: 'lounge_stage_mic', x: 270, y: 166, r: 44,
          label: '登台试音高歌一曲', icon: '🎤',
          bubble: '啦啦啦——站在暖光小舞台上唱起小马谷民谣，台下响起一阵热烈的蹄声掌声！🎤✨',
          fxKind: 'confetti', fxColor: '#ffb74d'
        }
      ],
      residents: [
        { charId: 'octavia', x: 332, y: 168, facingRight: false },
        { charId: 'lyra', x: 204, y: 168, facingRight: true }
      ]
    },
    function bakeTavernLounge(pb, ctx, layout) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#1c0f16', wallStyle: 'striped', wallA: '#4d1f30', wallB: '#3f1726',
        wainscot: TAVERN_WAIN, trimHi: '#e6b83e', trimMid: '#8c5326', trimSh: '#2b160a'
      });
      fillWoodPlanks(pb, fx0, fy0, fx1, fy1, TAVERN_WOOD, 8, 73);
      // Raised wooden acoustic stage platform along North wall
      bevelBox(pb, 118, fy0 + 2, 304, 68, '#d99e62', '#a86b38', '#5c3416');
      pb.rect(118, fy0 + 68, 304, 5, '#47250e');
      // Velvet burgundy stage curtain swags on back wall
      for (let x = 122; x < 418; x += 12) {
        pb.rect(x, 36, 10, 46, '#7a1c36');
        pb.rect(x + 2, 36, 3, 44, '#a6294b');
      }
      pb.rect(120, 36, 300, 4, '#ffd859');
      drawDoorOpening(pb, 270, fy1 - 2, layout.h - 14, TAVERN_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, fx0, fy0, fx1 - fx0, 10, 'rgba(42, 12, 24, 0.30)', 'rgba(42, 12, 24, 0.14)');
    },
    function extraDrawTavernLounge(pctx, ox, oy, nowT) {
      // Soft swaying warm stage spotlight beams
      const sway = Math.sin(nowT * 1.4) * 14;
      pctx.save();
      pctx.globalCompositeOperation = 'lighter';
      pctx.fillStyle = 'rgba(255, 220, 140, 0.09)';
      pctx.beginPath();
      pctx.moveTo(ox + 210, oy + 40);
      pctx.lineTo(ox + 240 + sway, oy + 185);
      pctx.lineTo(ox + 300 + sway, oy + 185);
      pctx.closePath();
      pctx.fill();
      pctx.restore();
    }
  );

  // 3C. Tavern Sub-room 2: Private Friends VIP Suite (`tavern_vip`)
  PI.registerInterior(
    'tavern_vip',
    {
      zhName: '好友私密聚会包厢',
      enName: 'Tavern Private Party Suite',
      icon: '🥂',
      color: '#ff8a65',
      ambientDim: 0.46,
      subtitle: '集市苹果酒馆 · 暖炉长桌、陈酿橡木桶与私密沙发聚会厅'
    },
    {
      w: 500, h: 380, voidBg: '#24140e',
      spawn: { x: 250, y: 316 },
      exitZone: { x: 250, y: 338, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 124, x1: 456, y1: 344 }],
      decals: [
        { key: 'door_mat_exit', x: 250, y: 338 },
        { key: 'cot_rug_oval_rose', x: 250, y: 232 }
      ],
      props: [
        { key: 'cot_fireplace_stone', x: 250, y: 132 },
        { key: 'aj_cider_barrels', x: 88, y: 152 },
        { key: 'aj_cider_barrels', x: 412, y: 152 },
        { key: 'aj_dining_table', x: 250, y: 234 },
        { key: 'aj_wood_chair', x: 210, y: 202 },
        { key: 'aj_wood_chair', x: 250, y: 202 },
        { key: 'aj_wood_chair', x: 290, y: 202 },
        { key: 'aj_wood_chair', x: 210, y: 266 },
        { key: 'aj_wood_chair', x: 250, y: 266 },
        { key: 'aj_wood_chair', x: 290, y: 266 },
        { key: 'qs_sofa_gold', x: 94, y: 254 },
        { key: 'qs_sofa_teal', x: 406, y: 254 },
        { key: 'lamp_floor_warm', x: 152, y: 140 },
        { key: 'lamp_floor_warm', x: 348, y: 140 },
        { key: 'potted_fern', x: 74, y: 324 },
        { key: 'potted_fern', x: 426, y: 324 }
      ],
      roomLights: [
        { x: 250, y: 142, r: 88, color: '255, 184, 108', strength: 0.95, flicker: true },
        { x: 250, y: 234, r: 84, color: '255, 224, 152', strength: 0.78, flicker: false }
      ],
      interactables: [
        {
          id: 'tavern_vip_toast', x: 250, y: 234, r: 58,
          label: '与好友举杯欢庆干杯', icon: '🥂',
          bubble: '叮当！为小马谷最棒的友谊干杯！暖呼呼的苹果派与苹果酒管够~ 🥂🍎✨',
          fxKind: 'hearts', fxColor: '#ff8a65'
        }
      ],
      residents: []
    },
    function bakeTavernVip(pb, ctx, layout, windowRects) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#24140e', wallStyle: 'striped', wallA: '#7a452c', wallB: '#6b3b24',
        wainscot: TAVERN_WAIN, trimHi: '#e6b83e', trimMid: '#8c5326', trimSh: '#3d210d'
      });
      fillWoodPlanks(pb, fx0, fy0, fx1, fy1, TAVERN_WOOD, 8, 89);
      const winPal = { hi: '#d49a60', mid: '#8c5326', sh: '#4a2910', out: '#2b160a' };
      drawArchedWindow(pb, 118, 44, 14, 34, winPal, 'velvet', windowRects, fy0 + 8);
      drawArchedWindow(pb, 382, 44, 14, 34, winPal, 'velvet', windowRects, fy0 + 8);
      drawDoorOpening(pb, 250, fy1 - 2, layout.h - 14, TAVERN_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, fx0, fy0, fx1 - fx0, 10, 'rgba(62, 26, 8, 0.26)', 'rgba(62, 26, 8, 0.12)');
    }
  );

  // ===========================================================================
  // 4. BUILDING 2: ROYAL FLUSH POKER CLUB (4 ROOMS)
  // ===========================================================================
  const POKER_WAIN = { railHi: '#f0c869', railSh: '#591624', hi: '#8c2438', mid: '#631727', sh: '#3b0c16' };
  const POKER_DOOR = { frameOut: '#240b12', frameHi: '#f2c744', frameMid: '#b88524', frameSh: '#593b0e', threshHi: '#fff099', threshMid: '#d4a02c', stepOut: '#d9c6a3', finial: '#ffd859' };

  // 4A. Poker Club Main Lobby (`poker_club`)
  PI.registerInterior(
    'poker_club',
    {
      zhName: '红心皇冠扑克社大厅',
      enName: 'Royal Flush Poker Club Lobby',
      icon: '🃏',
      color: '#ff5277',
      ambientDim: 0.48,
      subtitle: '鎏金大理石迎宾大厅 · 通往21点、德州扑克与欢乐牌室'
    },
    {
      w: 640, h: 460, voidBg: '#210c14',
      spawn: { x: 320, y: 392 },
      exitZone: { x: 320, y: 416, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 126, x1: 596, y1: 422 }],
      interiorPortals: [
        {
          id: 'portal_poker_blackjack',
          targetId: 'poker_blackjack',
          label: '21点牌室',
          prompt: '进入「21点牌室」🃏',
          icon: '🃏',
          color: '#4ade80',
          x: 150, y: 136, r: 30,
          returnX: 150, returnY: 168
        },
        {
          id: 'portal_poker_texas',
          targetId: 'poker_texas',
          label: '德州扑克包厢',
          prompt: '进入「德州扑克包厢」👑',
          icon: '👑',
          color: '#ff5277',
          x: 320, y: 136, r: 30,
          returnX: 320, returnY: 168
        },
        {
          id: 'portal_poker_casual',
          targetId: 'poker_casual',
          label: '欢乐牌室',
          prompt: '进入「欢乐牌室」🎲',
          icon: '🎲',
          color: '#60a5fa',
          x: 490, y: 136, r: 30,
          returnX: 490, returnY: 168
        }
      ],
      decals: [
        { key: 'door_mat_exit', x: 320, y: 416 },
        { key: 'rug_velvet_royal', x: 320, y: 294 }
      ],
      props: [
        { key: 'spa_reception', x: 320, y: 242 },
        { key: 'leis_trophy_case', x: 84, y: 168 },
        { key: 'leis_trophy_case', x: 556, y: 168 },
        { key: 'qs_sofa_royal', x: 112, y: 282 },
        { key: 'qs_sofa_royal', x: 528, y: 282 },
        { key: 'qs_armchair_plush', x: 112, y: 354 },
        { key: 'qs_armchair_plush', x: 528, y: 354 },
        { key: 'lamp_floor_warm', x: 234, y: 146 },
        { key: 'lamp_floor_warm', x: 406, y: 146 },
        { key: 'potted_fern', x: 256, y: 404 },
        { key: 'potted_fern', x: 384, y: 404 }
      ],
      roomLights: [
        { x: 150, y: 140, r: 64, color: '110, 238, 160', strength: 0.72, flicker: false },
        { x: 320, y: 140, r: 72, color: '255, 118, 152', strength: 0.85, flicker: false },
        { x: 490, y: 140, r: 64, color: '122, 186, 255', strength: 0.72, flicker: false },
        { x: 320, y: 280, r: 96, color: '255, 224, 148', strength: 0.75, flicker: false }
      ],
      interactables: [
        {
          id: 'poker_club_reception', x: 320, y: 252, r: 52,
          label: '领取红心皇冠纪念筹码', icon: '🪙',
          bubble: '欢迎光临红心皇冠扑克社！已领取一盒闪亮亮的友谊纪念筹码，去各牌室找朋友切磋吧 ♠️♥️♦️♣️',
          fxKind: 'sparkle', fxColor: '#ffd859'
        }
      ],
      residents: []
    },
    function bakePokerLobby(pb, ctx, layout) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#210c14', wallStyle: 'striped', wallA: '#591628', wallB: '#4a1020',
        wainscot: POKER_WAIN, trimHi: '#ffd859', trimMid: '#b88524', trimSh: '#3b0c16'
      });
      fillDiamondMarble(pb, fx0, fy0, fx1, fy1, 20, '#f5ebd8', '#e6d6bd', '#b89f7d', '#ffffff', '#f2e6d0', '#ffd859');
      // Red velvet runner carpet down the center
      fillVelvetCarpet(pb, 272, fy0 + 26, 368, fy1 - 14, '#a61c3c', '#c92a4e', '#751028', '#ffd859', '#4a0818');
      drawArchPortalDoor(pb, 150, fy0, { hi: '#86efac', mid: '#22c55e', sh: '#14532d', dark: '#0d261a', glow: '#1e5e3a' });
      drawArchPortalDoor(pb, 320, fy0, { hi: '#ffd859', mid: '#e11d48', sh: '#6b0f26', dark: '#240912', glow: '#6e162e' });
      drawArchPortalDoor(pb, 490, fy0, { hi: '#93c5fd', mid: '#3b82f6', sh: '#1e3a8a', dark: '#0f1b38', glow: '#25427d' });
      drawDoorOpening(pb, 320, fy1 - 2, layout.h - 14, POKER_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, fx0, fy0, fx1 - fx0, 12, 'rgba(48, 8, 22, 0.30)', 'rgba(48, 8, 22, 0.14)');
    }
  );

  // 4B. Poker Sub-room 1: Blackjack Room (`poker_blackjack`)
  PI.registerInterior(
    'poker_blackjack',
    {
      zhName: '21点牌室',
      enName: 'Blackjack Parlor',
      icon: '🃏',
      color: '#4ade80',
      ambientDim: 0.48,
      subtitle: '红心皇冠扑克社 · 翡翠绿绒21点牌桌与好友对局区'
    },
    {
      w: 560, h: 400, voidBg: '#0c2117',
      spawn: { x: 280, y: 336 },
      exitZone: { x: 280, y: 358, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 124, x1: 516, y1: 364 }],
      decals: [{ key: 'door_mat_exit', x: 280, y: 358 }],
      props: [
        { key: 'leis_poker_table', x: 160, y: 214 },
        { key: 'cafe_bar_stool', x: 120, y: 224 },
        { key: 'cafe_bar_stool', x: 160, y: 244 },
        { key: 'cafe_bar_stool', x: 200, y: 224 },
        { key: 'leis_poker_table', x: 400, y: 214 },
        { key: 'cafe_bar_stool', x: 360, y: 224 },
        { key: 'cafe_bar_stool', x: 400, y: 244 },
        { key: 'cafe_bar_stool', x: 440, y: 224 },
        { key: 'leis_poker_table', x: 280, y: 284 },
        { key: 'cafe_bar_stool', x: 240, y: 294 },
        { key: 'cafe_bar_stool', x: 320, y: 294 },
        { key: 'lamp_floor_warm', x: 78, y: 148 },
        { key: 'lamp_floor_warm', x: 482, y: 148 },
        { key: 'potted_fern', x: 76, y: 344 },
        { key: 'potted_fern', x: 484, y: 344 }
      ],
      roomLights: [
        { x: 160, y: 210, r: 78, color: '255, 232, 160', strength: 0.85, flicker: false },
        { x: 400, y: 210, r: 78, color: '255, 232, 160', strength: 0.85, flicker: false },
        { x: 280, y: 280, r: 78, color: '255, 232, 160', strength: 0.85, flicker: false }
      ],
      interactables: [
        {
          id: 'bj_deal', x: 280, y: 284, r: 52,
          label: '翻开一张21点幸运牌', icon: '🃏',
          bubble: '唰——翻出黑桃 A + 红心 K，正好 21 点 Blackjack！手气爆棚啦 ✨🃏',
          fxKind: 'confetti', fxColor: '#4ade80'
        }
      ],
      residents: []
    },
    function bakePokerBlackjack(pb, ctx, layout, windowRects) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#0c2117', wallStyle: 'striped', wallA: '#174230', wallB: '#123626',
        wainscot: TAVERN_WAIN, trimHi: '#ffd859', trimMid: '#8c5326', trimSh: '#1a2e22'
      });
      fillCasinoCarpet(pb, fx0, fy0, fx1, fy1, '#1a5c3d', '#24754e', '#144a30', '#e6b83e');
      const winPal = { hi: '#e6b83e', mid: '#8c5326', sh: '#3d210d', out: '#14261c' };
      drawArchedWindow(pb, 160, 44, 15, 34, winPal, 'clear', windowRects, fy0 + 8);
      drawArchedWindow(pb, 400, 44, 15, 34, winPal, 'clear', windowRects, fy0 + 8);
      drawDoorOpening(pb, 280, fy1 - 2, layout.h - 14, POKER_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, fx0, fy0, fx1 - fx0, 10, 'rgba(10, 36, 22, 0.30)', 'rgba(10, 36, 22, 0.14)');
    }
  );

  // 4C. Poker Sub-room 2: Texas Hold'em VIP Suite (`poker_texas`)
  PI.registerInterior(
    'poker_texas',
    {
      zhName: '德州扑克包厢',
      enName: "Texas Hold'em VIP Suite",
      icon: '👑',
      color: '#ff5277',
      ambientDim: 0.50,
      subtitle: '红心皇冠扑克社 · 皇家红绒德州长桌与暖炉贵宾区'
    },
    {
      w: 560, h: 400, voidBg: '#210b12',
      spawn: { x: 280, y: 336 },
      exitZone: { x: 280, y: 358, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 124, x1: 516, y1: 364 }],
      decals: [{ key: 'door_mat_exit', x: 280, y: 358 }],
      props: [
        { key: 'fireplace_hearth', x: 280, y: 132 },
        { key: 'leis_poker_table_red', x: 164, y: 242 },
        { key: 'qs_armchair_plush', x: 112, y: 244 },
        { key: 'qs_armchair_plush', x: 216, y: 244 },
        { key: 'cafe_bar_stool', x: 164, y: 274 },
        { key: 'leis_poker_table_red', x: 396, y: 242 },
        { key: 'qs_armchair_plush', x: 344, y: 244 },
        { key: 'qs_armchair_plush', x: 448, y: 244 },
        { key: 'cafe_bar_stool', x: 396, y: 274 },
        { key: 'qs_sofa_gold', x: 136, y: 332 },
        { key: 'qs_sofa_gold', x: 424, y: 332 },
        { key: 'lamp_floor_warm', x: 84, y: 146 },
        { key: 'lamp_floor_warm', x: 476, y: 146 }
      ],
      roomLights: [
        { x: 280, y: 140, r: 88, color: '255, 178, 108', strength: 0.95, flicker: true },
        { x: 164, y: 238, r: 86, color: '255, 224, 152', strength: 0.85, flicker: false },
        { x: 396, y: 238, r: 86, color: '255, 224, 152', strength: 0.85, flicker: false }
      ],
      interactables: [
        {
          id: 'texas_all_in', x: 164, y: 242, r: 54,
          label: '推上皇家同花顺筹码', icon: '👑',
          bubble: '河牌亮出——红心 10 J Q K A 皇家同花顺！全场欢呼啦 👑♥️✨',
          fxKind: 'confetti', fxColor: '#ffd859'
        }
      ],
      residents: []
    },
    function bakePokerTexas(pb, ctx, layout) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#210b12', wallStyle: 'striped', wallA: '#4f1224', wallB: '#3d0c1b',
        wainscot: POKER_WAIN, trimHi: '#ffd859', trimMid: '#b88524', trimSh: '#2e0814'
      });
      fillCasinoCarpet(pb, fx0, fy0, fx1, fy1, '#63152a', '#7d1e38', '#4f0f20', '#ffd859');
      drawDoorOpening(pb, 280, fy1 - 2, layout.h - 14, POKER_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, fx0, fy0, fx1 - fx0, 12, 'rgba(42, 6, 18, 0.32)', 'rgba(42, 6, 18, 0.16)');
    }
  );

  // 4D. Poker Sub-room 3: Casual Party Card Room (`poker_casual`)
  PI.registerInterior(
    'poker_casual',
    {
      zhName: '欢乐牌室',
      enName: 'Casual Card & Game Room',
      icon: '🎲',
      color: '#60a5fa',
      ambientDim: 0.44,
      subtitle: '红心皇冠扑克社 · 轻松明快的棋牌桌游与饮品点唱角'
    },
    {
      w: 560, h: 400, voidBg: '#151c2e',
      spawn: { x: 280, y: 336 },
      exitZone: { x: 280, y: 358, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 124, x1: 516, y1: 364 }],
      decals: [
        { key: 'door_mat_exit', x: 280, y: 358 },
        { key: 'rug_pastel_check', x: 280, y: 248 }
      ],
      props: [
        { key: 'bowl_jukebox', x: 96, y: 152 },
        { key: 'cafe_espresso_bar', x: 280, y: 152 },
        { key: 'sc_balloon_cluster', x: 468, y: 156 },
        { key: 'bowl_diner_table', x: 152, y: 232 },
        { key: 'aj_wood_chair', x: 112, y: 234 },
        { key: 'aj_wood_chair', x: 192, y: 234 },
        { key: 'bowl_diner_table', x: 408, y: 232 },
        { key: 'aj_wood_chair', x: 368, y: 234 },
        { key: 'aj_wood_chair', x: 448, y: 234 },
        { key: 'cafe_bistro_table', x: 152, y: 312 },
        { key: 'cafe_bistro_table', x: 408, y: 312 },
        { key: 'potted_fern', x: 74, y: 344 },
        { key: 'potted_fern', x: 486, y: 344 }
      ],
      roomLights: [
        { x: 280, y: 168, r: 90, color: '255, 232, 178', strength: 0.8, flicker: false },
        { x: 152, y: 240, r: 74, color: '176, 224, 255', strength: 0.7, flicker: false },
        { x: 408, y: 240, r: 74, color: '255, 198, 228', strength: 0.7, flicker: false }
      ],
      interactables: [
        {
          id: 'casual_dice', x: 280, y: 162, r: 48,
          label: '抽取趣味聚会卡牌', icon: '🎲',
          bubble: '抽到一张「全员击蹄庆祝卡」！快和身边的朋友击个蹄吧~ 🎲💖',
          fxKind: 'confetti', fxColor: '#60a5fa'
        }
      ],
      residents: []
    },
    function bakePokerCasual(pb, ctx, layout, windowRects) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#151c2e', wallStyle: 'striped', wallA: '#35507d', wallB: '#2b436b',
        wainscot: { railHi: '#dbeafe', railSh: '#1e3a5f', hi: '#93c5fd', mid: '#60a5fa', sh: '#2563eb' },
        trimHi: '#93c5fd', trimMid: '#3b82f6', trimSh: '#1e3a8a'
      });
      fillWoodPlanks(pb, fx0, fy0, fx1, fy1, { p1: '#deb887', p2: '#d4ab78', p3: '#c79d69', hi: '#ebd0a4', sh: '#a67d4e', seam: '#825d36' }, 8, 103);
      const winPal = { hi: '#ffffff', mid: '#93c5fd', sh: '#3b82f6', out: '#1e3a8a' };
      drawArchedWindow(pb, 174, 44, 15, 34, winPal, 'clear', windowRects, fy0 + 8);
      drawArchedWindow(pb, 386, 44, 15, 34, winPal, 'clear', windowRects, fy0 + 8);
      drawDoorOpening(pb, 280, fy1 - 2, layout.h - 14, TAVERN_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, fx0, fy0, fx1 - fx0, 10, 'rgba(20, 32, 62, 0.24)', 'rgba(20, 32, 62, 0.10)');
    }
  );

  // ===========================================================================
  // 5. BUILDING 3: PONYVILLE CHESS CLUB (3 ROOMS)
  // ===========================================================================
  const CHESS_WAIN = { railHi: '#e6d5b8', railSh: '#3b2c20', hi: '#785a40', mid: '#59412d', sh: '#38271a' };

  // 5A. Chess Club Main Lobby (`chess_club`)
  PI.registerInterior(
    'chess_club',
    {
      zhName: '小马谷皇家棋社大厅',
      enName: 'Ponyville Chess Club Lobby',
      icon: '♟️',
      color: '#e2c07d',
      ambientDim: 0.45,
      subtitle: '黑白棋盘大理石中庭 · 通往国际象棋室与五子棋围棋和室'
    },
    {
      w: 600, h: 440, voidBg: '#19151e',
      spawn: { x: 300, y: 372 },
      exitZone: { x: 300, y: 396, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 126, x1: 556, y1: 402 }],
      interiorPortals: [
        {
          id: 'portal_chess_western',
          targetId: 'chess_western',
          label: '国际象棋室',
          prompt: '进入「国际象棋室」♛',
          icon: '♛',
          color: '#e2c07d',
          x: 176, y: 136, r: 30,
          returnX: 176, returnY: 168
        },
        {
          id: 'portal_chess_eastern',
          targetId: 'chess_eastern',
          label: '五子棋与围棋和室',
          prompt: '进入「五子棋与围棋和室」🎋',
          icon: '🎋',
          color: '#86efac',
          x: 424, y: 136, r: 30,
          returnX: 424, returnY: 168
        }
      ],
      decals: [{ key: 'door_mat_exit', x: 300, y: 396 }],
      props: [
        { key: 'lib_bookshelf_tall', x: 84, y: 152 },
        { key: 'lib_bookshelf_tall', x: 516, y: 152 },
        { key: 'leis_trophy_case', x: 300, y: 148 },
        { key: 'leis_chess_table', x: 176, y: 266 },
        { key: 'aj_wood_chair', x: 138, y: 268 },
        { key: 'aj_wood_chair', x: 214, y: 268 },
        { key: 'leis_chess_table', x: 424, y: 266 },
        { key: 'aj_wood_chair', x: 386, y: 268 },
        { key: 'aj_wood_chair', x: 462, y: 268 },
        { key: 'spa_tea_cart', x: 300, y: 262 },
        { key: 'qs_armchair_plush', x: 108, y: 344 },
        { key: 'qs_armchair_plush', x: 492, y: 344 },
        { key: 'lamp_floor_warm', x: 244, y: 146 },
        { key: 'lamp_floor_warm', x: 356, y: 146 }
      ],
      roomLights: [
        { x: 176, y: 142, r: 64, color: '255, 224, 152', strength: 0.78, flicker: false },
        { x: 424, y: 142, r: 64, color: '176, 245, 192', strength: 0.78, flicker: false },
        { x: 300, y: 260, r: 96, color: '255, 236, 186', strength: 0.72, flicker: false }
      ],
      interactables: [
        {
          id: 'chess_lobby_trophy', x: 300, y: 158, r: 46,
          label: '瞻仰小马谷棋王奖杯', icon: '🏆',
          bubble: '奖杯铭牌上刻着历届小马谷棋艺大会冠军的名字，要不要去对弈室来一局？♟️✨',
          fxKind: 'sparkle', fxColor: '#ffd859'
        }
      ],
      residents: []
    },
    function bakeChessLobby(pb, ctx, layout) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#19151e', wallStyle: 'striped', wallA: '#3d344a', wallB: '#332b3e',
        wainscot: CHESS_WAIN, trimHi: '#e6c88a', trimMid: '#785a40', trimSh: '#291e16'
      });
      // Classic giant black-and-ivory marble checkerboard atrium!
      fillBakeryTile(pb, fx0, fy0, fx1, fy1, 24, '#f5efe0', '#383440', '#8c8070', '#ffffff', '#4a4554');
      drawArchPortalDoor(pb, 176, fy0, { hi: '#f2d388', mid: '#b88b3b', sh: '#4a3514', dark: '#1a1412', glow: '#4f3a24' });
      drawArchPortalDoor(pb, 424, fy0, { hi: '#a7f3d0', mid: '#34d399', sh: '#14532d', dark: '#0e241b', glow: '#265c42' });
      drawDoorOpening(pb, 300, fy1 - 2, layout.h - 14, TAVERN_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, fx0, fy0, fx1 - fx0, 10, 'rgba(26, 20, 38, 0.28)', 'rgba(26, 20, 38, 0.12)');
    }
  );

  // 5B. Chess Sub-room 1: Western Chess Hall (`chess_western`)
  PI.registerInterior(
    'chess_western',
    {
      zhName: '国际象棋室',
      enName: 'Western Chess Salon',
      icon: '♛',
      color: '#e2c07d',
      ambientDim: 0.46,
      subtitle: '小马谷皇家棋社 · 胡桃木棋桌、书柜与古典西洋棋赛场'
    },
    {
      w: 560, h: 400, voidBg: '#1d1410',
      spawn: { x: 280, y: 336 },
      exitZone: { x: 280, y: 358, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 124, x1: 516, y1: 364 }],
      decals: [{ key: 'door_mat_exit', x: 280, y: 358 }],
      props: [
        { key: 'fireplace_hearth', x: 280, y: 132 },
        { key: 'lib_bookshelf_short', x: 108, y: 146 },
        { key: 'lib_bookshelf_short', x: 452, y: 146 },
        { key: 'leis_chess_table', x: 148, y: 214 },
        { key: 'aj_wood_chair', x: 110, y: 216 },
        { key: 'aj_wood_chair', x: 186, y: 216 },
        { key: 'leis_chess_table', x: 280, y: 214 },
        { key: 'aj_wood_chair', x: 242, y: 216 },
        { key: 'aj_wood_chair', x: 318, y: 216 },
        { key: 'leis_chess_table', x: 412, y: 214 },
        { key: 'aj_wood_chair', x: 374, y: 216 },
        { key: 'aj_wood_chair', x: 450, y: 216 },
        { key: 'leis_chess_table', x: 148, y: 294 },
        { key: 'aj_wood_chair', x: 110, y: 296 },
        { key: 'aj_wood_chair', x: 186, y: 296 },
        { key: 'leis_chess_table', x: 412, y: 294 },
        { key: 'aj_wood_chair', x: 374, y: 296 },
        { key: 'aj_wood_chair', x: 450, y: 296 },
        { key: 'lamp_floor_warm', x: 68, y: 152 },
        { key: 'lamp_floor_warm', x: 492, y: 152 }
      ],
      roomLights: [
        { x: 280, y: 140, r: 86, color: '255, 198, 128', strength: 0.9, flicker: true },
        { x: 148, y: 252, r: 78, color: '255, 232, 174', strength: 0.72, flicker: false },
        { x: 412, y: 252, r: 78, color: '255, 232, 174', strength: 0.72, flicker: false }
      ],
      interactables: [
        {
          id: 'chess_western_checkmate', x: 280, y: 214, r: 46,
          label: '走一步优雅的皇后绝杀', icon: '♛',
          bubble: '啪嗒！轻按棋钟——「将军，绝杀！」清脆的木棋落子声回荡在棋室里 ♛✨',
          fxKind: 'sparkle', fxColor: '#ffd859'
        }
      ],
      residents: []
    },
    function bakeChessWestern(pb, ctx, layout, windowRects) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#1d1410', wallStyle: 'striped', wallA: '#4a3528', wallB: '#3f2d22',
        wainscot: CHESS_WAIN, trimHi: '#e6c88a', trimMid: '#785a40', trimSh: '#291e16'
      });
      fillWoodPlanks(pb, fx0, fy0, fx1, fy1, TAVERN_WOOD, 8, 127);
      fillVelvetCarpet(pb, 236, fy0 + 20, 324, fy1 - 14, '#2d4a3e', '#3c6152', '#1e332a', '#e6c88a', '#14241d');
      const winPal = { hi: '#d49a60', mid: '#8c5326', sh: '#4a2910', out: '#291e16' };
      drawArchedWindow(pb, 184, 44, 14, 34, winPal, 'clear', windowRects, fy0 + 8);
      drawArchedWindow(pb, 376, 44, 14, 34, winPal, 'clear', windowRects, fy0 + 8);
      drawDoorOpening(pb, 280, fy1 - 2, layout.h - 14, TAVERN_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, fx0, fy0, fx1 - fx0, 10, 'rgba(42, 22, 10, 0.28)', 'rgba(42, 22, 10, 0.12)');
    }
  );

  // 5C. Chess Sub-room 2: Eastern Go & Gomoku Tatami Room (`chess_eastern`)
  PI.registerInterior(
    'chess_eastern',
    {
      zhName: '五子棋与围棋和室',
      enName: 'Eastern Go & Gomoku Tatami Room',
      icon: '🎋',
      color: '#86efac',
      ambientDim: 0.42,
      subtitle: '小马谷皇家棋社 · 榻榻米、榧木棋盘与清雅竹韵茶香和室'
    },
    {
      w: 560, h: 400, voidBg: '#141f18',
      spawn: { x: 280, y: 336 },
      exitZone: { x: 280, y: 358, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 124, x1: 516, y1: 364 }],
      decals: [{ key: 'door_mat_exit', x: 280, y: 358 }],
      props: [
        { key: 'spa_privacy_screen', x: 280, y: 136 },
        { key: 'spa_bamboo_pot', x: 74, y: 146 },
        { key: 'spa_bamboo_pot', x: 486, y: 146 },
        { key: 'spa_tea_cart', x: 280, y: 294 },
        { key: 'leis_go_table', x: 148, y: 206 },
        { key: 'leis_tatami_cushion', x: 112, y: 208 },
        { key: 'leis_tatami_cushion', x: 184, y: 208 },
        { key: 'leis_go_table', x: 412, y: 206 },
        { key: 'leis_tatami_cushion', x: 376, y: 208 },
        { key: 'leis_tatami_cushion', x: 448, y: 208 },
        { key: 'leis_go_table', x: 148, y: 286 },
        { key: 'leis_tatami_cushion', x: 112, y: 288 },
        { key: 'leis_tatami_cushion', x: 184, y: 288 },
        { key: 'leis_go_table', x: 412, y: 286 },
        { key: 'leis_tatami_cushion', x: 376, y: 288 },
        { key: 'leis_tatami_cushion', x: 448, y: 288 },
        { key: 'spa_bamboo_pot', x: 74, y: 346 },
        { key: 'spa_bamboo_pot', x: 486, y: 346 }
      ],
      roomLights: [
        { x: 148, y: 244, r: 84, color: '255, 242, 198', strength: 0.72, flicker: false },
        { x: 412, y: 244, r: 84, color: '255, 242, 198', strength: 0.72, flicker: false }
      ],
      interactables: [
        {
          id: 'go_stone_drop', x: 148, y: 206, r: 48,
          label: '落下清脆一子（围棋 / 五子棋）', icon: '⚫',
          bubble: '嗒——黑子稳稳落在天元星位，竹影摇曳间茶香四溢！⚫⚪🎋',
          fxKind: 'sparkle', fxColor: '#86efac'
        }
      ],
      residents: []
    },
    function bakeChessEastern(pb, ctx, layout) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#141f18', wallStyle: 'solid', wallA: '#efe6cf',
        trimHi: '#c99b60', trimMid: '#8c6030', trimSh: '#4a3118'
      });
      // Shoji lattice sliding screen pattern on North wall
      for (let x = fx0 + 16; x < fx1 - 12; x += 28) pb.rect(x, 34, 2, 82, '#8c6030');
      for (let y = 44; y < fy0; y += 18) pb.rect(fx0, y, fx1 - fx0, 2, '#8c6030');
      fillTatamiFloor(pb, fx0, fy0, fx1, fy1);
      drawDoorOpening(pb, 280, fy1 - 2, layout.h - 14, TAVERN_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, fx0, fy0, fx1 - fx0, 10, 'rgba(26, 48, 32, 0.22)', 'rgba(26, 48, 32, 0.10)');
    }
  );

  // ===========================================================================
  // 6. BUILDING 4: PONYVILLE GRAND STADIUM (5 ROOMS)
  // ===========================================================================
  const STADIUM_DOOR = { frameOut: '#162033', frameHi: '#93c5fd', frameMid: '#3b82f6', frameSh: '#1e3a8a', threshHi: '#e0f2fe', threshMid: '#60a5fa', stepOut: '#cbd5e1', finial: '#ffd859' };

  // 6A. Grand Stadium Main Concourse (`stadium`)
  PI.registerInterior(
    'stadium',
    {
      zhName: '小马谷综合体育场总大厅',
      enName: 'Ponyville Grand Stadium Concourse',
      icon: '🏟️',
      color: '#38bdf8',
      ambientDim: 0.40,
      subtitle: '荣誉奖杯廊道 · 通往篮球馆、绿茵足球场、网羽馆与乒乓球馆'
    },
    {
      w: 680, h: 460, voidBg: '#131d2e',
      spawn: { x: 340, y: 392 },
      exitZone: { x: 340, y: 416, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 126, x1: 636, y1: 422 }],
      interiorPortals: [
        {
          id: 'portal_stadium_basketball',
          targetId: 'stadium_basketball',
          label: '篮球馆',
          prompt: '进入「篮球馆」🏀',
          icon: '🏀',
          color: '#fb923c',
          x: 124, y: 136, r: 30,
          returnX: 124, returnY: 168
        },
        {
          id: 'portal_stadium_soccer',
          targetId: 'stadium_soccer',
          label: '绿茵足球场',
          prompt: '进入「绿茵足球场」⚽',
          icon: '⚽',
          color: '#4ade80',
          x: 268, y: 136, r: 30,
          returnX: 268, returnY: 168
        },
        {
          id: 'portal_stadium_racket',
          targetId: 'stadium_racket',
          label: '网羽馆',
          prompt: '进入「网羽馆」🎾',
          icon: '🎾',
          color: '#38bdf8',
          x: 412, y: 136, r: 30,
          returnX: 412, returnY: 168
        },
        {
          id: 'portal_stadium_pingpong',
          targetId: 'stadium_pingpong',
          label: '乒乓球馆',
          prompt: '进入「乒乓球馆」🏓',
          icon: '🏓',
          color: '#f472b6',
          x: 556, y: 136, r: 30,
          returnX: 556, returnY: 168
        }
      ],
      decals: [{ key: 'door_mat_exit', x: 340, y: 416 }],
      props: [
        { key: 'leis_trophy_case', x: 196, y: 244 },
        { key: 'leis_trophy_case', x: 484, y: 244 },
        { key: 'trn_ticket_booth', x: 340, y: 244 },
        { key: 'trn_waiting_bench', x: 124, y: 334 },
        { key: 'trn_waiting_bench', x: 556, y: 334 },
        { key: 'rd_trophy_shelf', x: 72, y: 244 },
        { key: 'rd_trophy_shelf', x: 608, y: 244 },
        { key: 'potted_fern', x: 274, y: 404 },
        { key: 'potted_fern', x: 406, y: 404 }
      ],
      roomLights: [
        { x: 124, y: 142, r: 64, color: '255, 174, 102', strength: 0.78, flicker: false },
        { x: 268, y: 142, r: 64, color: '110, 238, 160', strength: 0.78, flicker: false },
        { x: 412, y: 142, r: 64, color: '118, 212, 255', strength: 0.78, flicker: false },
        { x: 556, y: 142, r: 64, color: '255, 152, 206', strength: 0.78, flicker: false }
      ],
      interactables: [
        {
          id: 'stadium_info_desk', x: 340, y: 256, r: 50,
          label: '查看今日场馆赛事公告', icon: '🏟️',
          bubble: '📣 篮球馆、绿茵足球场、网羽馆与乒乓球馆全部开放中！快约上小伙伴一起热身开赛吧！🏆⚡',
          fxKind: 'confetti', fxColor: '#38bdf8'
        }
      ],
      residents: [
        { charId: 'bulk_biceps', x: 212, y: 316, facingRight: true }
      ]
    },
    function bakeStadiumLobby(pb, ctx, layout) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#131d2e', wallStyle: 'striped', wallA: '#243b61', wallB: '#1d3254',
        wainscot: { railHi: '#bae6fd', railSh: '#1e3a8a', hi: '#60a5fa', mid: '#3b82f6', sh: '#1d4ed8' },
        trimHi: '#93c5fd', trimMid: '#3b82f6', trimSh: '#172554'
      });
      // Bright polished athletic concourse tiles + sporty track stripe
      fillBakeryTile(pb, fx0, fy0, fx1, fy1, 22, '#eef4fa', '#dce7f2', '#b8c9dc', '#ffffff', '#e8f0f8');
      pb.rect(fx0 + 10, fy0 + 62, fx1 - fx0 - 20, 6, '#3b82f6');
      pb.rect(fx0 + 10, fy0 + 68, fx1 - fx0 - 20, 3, '#ffd859');
      drawArchPortalDoor(pb, 124, fy0, { hi: '#fdba74', mid: '#f97316', sh: '#7c2d12', dark: '#24140d', glow: '#6e3418' });
      drawArchPortalDoor(pb, 268, fy0, { hi: '#86efac', mid: '#22c55e', sh: '#14532d', dark: '#0d2416', glow: '#1f5c34' });
      drawArchPortalDoor(pb, 412, fy0, { hi: '#7dd3fc', mid: '#0ea5e9', sh: '#0c4a6e', dark: '#0c1e2e', glow: '#184b6e' });
      drawArchPortalDoor(pb, 556, fy0, { hi: '#f9a8d4', mid: '#ec4899', sh: '#831843', dark: '#260d1b', glow: '#6e1d46' });
      drawDoorOpening(pb, 340, fy1 - 2, layout.h - 14, STADIUM_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
      paintMultiplyRect(ctx, fx0, fy0, fx1 - fx0, 10, 'rgba(18, 32, 62, 0.24)', 'rgba(18, 32, 62, 0.10)');
    }
  );

  // 6B. Stadium Sub-room 1: Basketball Arena (`stadium_basketball`)
  PI.registerInterior(
    'stadium_basketball',
    {
      zhName: '篮球馆',
      enName: 'Ponyville Basketball Arena',
      icon: '🏀',
      color: '#fb923c',
      ambientDim: 0.38,
      subtitle: '小马谷综合体育场 · 标准枫木地板、三分弧线与木质观众看台'
    },
    {
      w: 680, h: 460, voidBg: '#1c1824',
      spawn: { x: 340, y: 394 },
      exitZone: { x: 340, y: 416, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 124, x1: 636, y1: 422 }],
      decals: [{ key: 'door_mat_exit', x: 340, y: 416 }],
      props: [
        { key: 'leis_bleacher', x: 174, y: 146 },
        { key: 'leis_bleacher', x: 340, y: 146 },
        { key: 'leis_bleacher', x: 506, y: 146 },
        { key: 'leis_bball_hoop_left', x: 80, y: 274 },
        { key: 'leis_bball_hoop_right', x: 600, y: 274 },
        { key: 'trn_waiting_bench', x: 158, y: 398 },
        { key: 'trn_waiting_bench', x: 522, y: 398 }
      ],
      roomLights: [
        { x: 180, y: 270, r: 120, color: '255, 244, 214', strength: 0.85, flicker: false },
        { x: 340, y: 270, r: 130, color: '255, 248, 224', strength: 0.90, flicker: false },
        { x: 500, y: 270, r: 120, color: '255, 244, 214', strength: 0.85, flicker: false }
      ],
      interactables: [
        {
          id: 'bball_shoot_left', x: 112, y: 274, r: 52,
          label: '三分线外跳投得分！', icon: '🏀',
          bubble: '唰——空心三分球稳稳入网！全场观众席爆发阵阵欢呼！🏀🔥✨',
          fxKind: 'confetti', fxColor: '#fb923c'
        },
        {
          id: 'bball_shoot_right', x: 568, y: 274, r: 52,
          label: '飞身灌篮扣进篮筐！', icon: '🏀',
          bubble: '砰！一记势大力沉的凌空暴扣，篮板都在跟着震动啦！🏀⚡',
          fxKind: 'confetti', fxColor: '#ffd859'
        }
      ],
      residents: []
    },
    function bakeStadiumBasketball(pb, ctx, layout) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#1c1824', wallStyle: 'striped', wallA: '#283655', wallB: '#202c47',
        trimHi: '#fb923c', trimMid: '#c2410c', trimSh: '#1e293b'
      });
      // Arena surround apron
      pb.rect(fx0, fy0, fx1 - fx0, fy1 - fy0, '#2a4570');
      // Full gleaming maple hardwood basketball court!
      const cx0 = 86, cx1 = 594, cy0 = 170, cy1 = 376;
      const midX = 340, midY = 273;
      fillHardwoodCourt(pb, cx0, cy0, cx1, cy1);
      // Painted free-throw keys (orange-blue Ponyville team colors)
      pb.rect(cx0, midY - 34, 84, 68, '#d95b26');
      pb.rect(cx1 - 84, midY - 34, 84, 68, '#d95b26');
      // Center jump circle emblem
      pb.ellipse(midX, midY, 34, 30, '#2563eb');
      pb.ellipse(midX, midY, 26, 23, '#3b82f6');
      // Crisp white court boundary, halfway line, keys & 3-point arcs!
      pb.rect(cx0, cy0, cx1 - cx0, 2, '#ffffff');
      pb.rect(cx0, cy1 - 2, cx1 - cx0, 2, '#ffffff');
      pb.rect(cx0, cy0, 2, cy1 - cy0, '#ffffff');
      pb.rect(cx1 - 2, cy0, 2, cy1 - cy0, '#ffffff');
      pb.rect(midX - 1, cy0, 2, cy1 - cy0, '#ffffff');
      strokeEllipsePx(pb, midX, midY, 34, 30, '#ffffff', 2);
      // Key outlines & free-throw circles
      pb.rect(cx0, midY - 34, 84, 2, '#ffffff');
      pb.rect(cx0, midY + 32, 84, 2, '#ffffff');
      pb.rect(cx0 + 82, midY - 34, 2, 68, '#ffffff');
      strokeEllipsePx(pb, cx0 + 84, midY, 24, 22, '#ffffff', 2);
      pb.rect(cx1 - 84, midY - 34, 84, 2, '#ffffff');
      pb.rect(cx1 - 84, midY + 32, 84, 2, '#ffffff');
      pb.rect(cx1 - 84, midY - 34, 2, 68, '#ffffff');
      strokeEllipsePx(pb, cx1 - 84, midY, 24, 22, '#ffffff', 2);
      // 3-point arcs!
      strokeArcPx(pb, cx0 + 18, midY, 118, 86, -Math.PI * 0.44, Math.PI * 0.44, '#ffffff', 2);
      strokeArcPx(pb, cx1 - 18, midY, 118, 86, Math.PI * 0.56, Math.PI * 1.44, '#ffffff', 2);

      // Scoreboard banner on North wall
      bevelBox(pb, 266, 42, 148, 36, '#475569', '#1e293b', '#0f172a');
      pb.rect(282, 52, 26, 16, '#0f172a'); pb.rect(286, 55, 18, 10, '#fb923c');
      pb.rect(372, 52, 26, 16, '#0f172a'); pb.rect(376, 55, 18, 10, '#38bdf8');
      pb.rect(330, 56, 20, 8, '#ffd859');

      drawDoorOpening(pb, 340, fy1 - 2, layout.h - 14, STADIUM_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
    }
  );

  // 6C. Stadium Sub-room 2: Emerald Soccer Pitch (`stadium_soccer`)
  PI.registerInterior(
    'stadium_soccer',
    {
      zhName: '绿茵足球场',
      enName: 'Ponyville Emerald Soccer Pitch',
      icon: '⚽',
      color: '#4ade80',
      allowFly: true,
      ambientDim: 0.42,
      subtitle: '小马谷综合体育场 · 条纹天然草坪、双侧球门与露天看台'
    },
    {
      w: 720, h: 480, voidBg: '#15291c',
      skyRects: [{ x: 0, y: 0, w: 720, h: 86 }],
      spawn: { x: 360, y: 414 },
      exitZone: { x: 360, y: 436, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 126, x1: 676, y1: 442 }],
      decals: [{ key: 'door_mat_exit', x: 360, y: 436 }],
      props: [
        { key: 'leis_bleacher', x: 184, y: 148 },
        { key: 'leis_bleacher', x: 360, y: 148 },
        { key: 'leis_bleacher', x: 536, y: 148 },
        { key: 'trn_waiting_bench', x: 170, y: 418 },
        { key: 'trn_waiting_bench', x: 550, y: 418 }
      ],
      roomLights: [
        { x: 160, y: 180, r: 140, color: '240, 250, 255', strength: 0.9, flicker: false },
        { x: 560, y: 180, r: 140, color: '240, 250, 255', strength: 0.9, flicker: false },
        { x: 360, y: 300, r: 140, color: '240, 255, 240', strength: 0.85, flicker: false }
      ],
      interactables: [
        {
          id: 'soccer_kickoff', x: 360, y: 286, r: 52,
          label: '中圈开球 · 踢出一记世界波！', icon: '⚽',
          bubble: '嘟——哨声响起！一脚香蕉弧线球直挂球门死角，GOOOAL！！⚽🎉✨',
          fxKind: 'confetti', fxColor: '#4ade80'
        }
      ],
      residents: []
    },
    function bakeStadiumSoccer(pb, ctx, layout) {
      const W = layout.w, H = layout.h;
      const fx0 = 32, fx1 = W - 32, fy0 = 116, fy1 = H - 32;
      // Stadium lower rim wall beneath open-air sky
      pb.rect(0, 82, W, H - 82, '#15291c');
      bevelBox(pb, fx0 - 8, 82, (fx1 - fx0) + 16, (fy1 - 82) + 16, '#94a3b8', '#475569', '#1e293b');
      pb.rect(fx0, 86, fx1 - fx0, 30, '#334155');
      // Colorful stadium sponsor banners along rail
      const banners = ['#ef4444', '#3b82f6', '#eab308', '#22c55e', '#a855f7', '#f97316'];
      for (let i = 0; i < 12; i++) {
        pb.rect(fx0 + 8 + i * 54, 94, 48, 16, banners[i % banners.length]);
      }

      // Striped emerald turf field!
      fillTurfStripes(pb, fx0, fy0, fx1, fy1, 36);
      const px0 = 86, px1 = 634, py0 = 172, py1 = 400;
      const midX = 360, midY = 286;

      // White pitch touchlines, halfway line, center circle & spot
      pb.rect(px0, py0, px1 - px0, 2, '#ffffff');
      pb.rect(px0, py1 - 2, px1 - px0, 2, '#ffffff');
      pb.rect(px0, py0, 2, py1 - py0, '#ffffff');
      pb.rect(px1 - 2, py0, 2, py1 - py0, '#ffffff');
      pb.rect(midX - 1, py0, 2, py1 - py0, '#ffffff');
      strokeEllipsePx(pb, midX, midY, 44, 38, '#ffffff', 2);
      pb.ellipse(midX, midY, 4, 3, '#ffffff');

      // Penalty boxes & goal boxes
      pb.rect(px0, midY - 62, 74, 2, '#ffffff');
      pb.rect(px0, midY + 60, 74, 2, '#ffffff');
      pb.rect(px0 + 72, midY - 62, 2, 124, '#ffffff');
      pb.rect(px0, midY - 30, 28, 2, '#ffffff');
      pb.rect(px0, midY + 28, 28, 2, '#ffffff');
      pb.rect(px0 + 26, midY - 30, 2, 60, '#ffffff');

      pb.rect(px1 - 74, midY - 62, 74, 2, '#ffffff');
      pb.rect(px1 - 74, midY + 60, 74, 2, '#ffffff');
      pb.rect(px1 - 74, midY - 62, 2, 124, '#ffffff');
      pb.rect(px1 - 28, midY - 30, 28, 2, '#ffffff');
      pb.rect(px1 - 28, midY + 28, 28, 2, '#ffffff');
      pb.rect(px1 - 28, midY - 30, 2, 60, '#ffffff');

      // Left & Right white-net soccer goals!
      const drawGoal = (gx0, gx1) => {
        for (let y = midY - 32; y <= midY + 32; y += 4) pb.rect(gx0, y, gx1 - gx0, 1, 'rgba(255,255,255,0.75)');
        for (let x = gx0; x <= gx1; x += 4) pb.rect(x, midY - 32, 1, 64, 'rgba(255,255,255,0.75)');
        pb.rect(gx0, midY - 33, gx1 - gx0, 3, '#f8fafc');
        pb.rect(gx0, midY + 31, gx1 - gx0, 3, '#f8fafc');
        pb.rect(gx0, midY - 33, 3, 67, '#e2e8f0');
        pb.rect(gx1 - 2, midY - 33, 3, 67, '#e2e8f0');
      };
      drawGoal(px0 - 24, px0 + 2);
      drawGoal(px1 - 2, px1 + 24);

      drawDoorOpening(pb, 360, fy1 - 2, layout.h - 14, STADIUM_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
    }
  );

  // 6D. Stadium Sub-room 3: Tennis & Badminton Hall (`stadium_racket`)
  PI.registerInterior(
    'stadium_racket',
    {
      zhName: '网羽馆',
      enName: 'Tennis & Badminton Hall',
      icon: '🎾',
      color: '#38bdf8',
      ambientDim: 0.38,
      subtitle: '小马谷综合体育场 · 蓝地硬地网球场与翠绿羽毛球双打场'
    },
    {
      w: 660, h: 440, voidBg: '#121d2b',
      spawn: { x: 330, y: 374 },
      exitZone: { x: 330, y: 396, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 124, x1: 616, y1: 402 }],
      decals: [{ key: 'door_mat_exit', x: 330, y: 396 }],
      props: [
        { key: 'leis_bleacher', x: 184, y: 146 },
        { key: 'leis_bleacher', x: 476, y: 146 },
        { key: 'leis_umpire_chair', x: 330, y: 266 },
        { key: 'trn_waiting_bench', x: 162, y: 380 },
        { key: 'trn_waiting_bench', x: 498, y: 380 }
      ],
      roomLights: [
        { x: 186, y: 264, r: 120, color: '240, 250, 255', strength: 0.88, flicker: false },
        { x: 474, y: 264, r: 120, color: '240, 255, 245', strength: 0.88, flicker: false }
      ],
      interactables: [
        {
          id: 'racket_tennis_serve', x: 186, y: 264, r: 58,
          label: '网球场：发出一记高速 ACE 球！', icon: '🎾',
          bubble: '砰！一记贴网疾飞的外角 ACE 发球，对手根本来不及接住！🎾⚡',
          fxKind: 'sparkle', fxColor: '#fde047'
        },
        {
          id: 'racket_badminton_smash', x: 474, y: 264, r: 58,
          label: '羽毛球场：跃起大力扣杀！', icon: '🏸',
          bubble: '啪——凌空一记雷霆扣杀，羽毛球精准落在底线边角！🏸✨',
          fxKind: 'confetti', fxColor: '#4ade80'
        }
      ],
      residents: []
    },
    function bakeStadiumRacket(pb, ctx, layout) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#121d2b', wallStyle: 'striped', wallA: '#243c5a', wallB: '#1d324d',
        trimHi: '#7dd3fc', trimMid: '#0284c7', trimSh: '#0c4a6e'
      });
      pb.rect(fx0, fy0, fx1 - fx0, fy1 - fy0, '#334e68');

      // West Court: Classic Blue Hardcourt Tennis Court
      const tx0 = 70, tx1 = 302, ty0 = 172, ty1 = 356, tmy = 264;
      pb.rect(tx0, ty0, tx1 - tx0, ty1 - ty0, '#2563eb');
      pb.rect(tx0 + 18, ty0 + 14, (tx1 - tx0) - 36, (ty1 - ty0) - 28, '#1d4ed8');
      pb.rect(tx0, ty0, tx1 - tx0, 2, '#ffffff');
      pb.rect(tx0, ty1 - 2, tx1 - tx0, 2, '#ffffff');
      pb.rect(tx0, ty0, 2, ty1 - ty0, '#ffffff');
      pb.rect(tx1 - 2, ty0, 2, ty1 - ty0, '#ffffff');
      // Singles sidelines & service boxes
      pb.rect(tx0 + 18, ty0, 2, ty1 - ty0, '#ffffff');
      pb.rect(tx1 - 20, ty0, 2, ty1 - ty0, '#ffffff');
      pb.rect(tx0 + 18, tmy - 46, (tx1 - tx0) - 36, 2, '#ffffff');
      pb.rect(tx0 + 18, tmy + 44, (tx1 - tx0) - 36, 2, '#ffffff');
      pb.rect(Math.floor((tx0 + tx1) / 2) - 1, tmy - 46, 2, 92, '#ffffff');
      // Tennis center net
      pb.rect(tx0 - 4, tmy - 2, (tx1 - tx0) + 8, 4, '#f8fafc');
      for (let x = tx0; x < tx1; x += 6) pb.rect(x, tmy, 2, 2, '#94a3b8');

      // East Court: Emerald Pro Badminton Court
      const bx0 = 358, bx1 = 590, by0 = 172, by1 = 356, bmy = 264;
      pb.rect(bx0, by0, bx1 - bx0, by1 - by0, '#15803d');
      pb.rect(bx0, by0, bx1 - bx0, 2, '#ffffff');
      pb.rect(bx0, by1 - 2, bx1 - bx0, 2, '#ffffff');
      pb.rect(bx0, by0, 2, by1 - by0, '#ffffff');
      pb.rect(bx1 - 2, by0, 2, by1 - by0, '#ffffff');
      pb.rect(bx0 + 14, by0, 2, by1 - by0, '#ffffff');
      pb.rect(bx1 - 16, by0, 2, by1 - by0, '#ffffff');
      pb.rect(bx0, bmy - 26, bx1 - bx0, 2, '#ffffff');
      pb.rect(bx0, bmy + 24, bx1 - bx0, 2, '#ffffff');
      pb.rect(Math.floor((bx0 + bx1) / 2) - 1, by0, 2, (by1 - by0), '#ffffff');
      // Badminton center net
      pb.rect(bx0 - 4, bmy - 2, (bx1 - bx0) + 8, 4, '#f8fafc');
      for (let x = bx0; x < bx1; x += 6) pb.rect(x, bmy, 2, 2, '#cbd5e1');

      drawDoorOpening(pb, 330, fy1 - 2, layout.h - 14, STADIUM_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
    }
  );

  // 6E. Stadium Sub-room 4: Ping-Pong Arena (`stadium_pingpong`)
  PI.registerInterior(
    'stadium_pingpong',
    {
      zhName: '乒乓球馆',
      enName: 'Table Tennis Hall',
      icon: '🏓',
      color: '#f472b6',
      ambientDim: 0.38,
      subtitle: '小马谷综合体育场 · 红地胶专业球馆与四张标准竞赛球台'
    },
    {
      w: 640, h: 440, voidBg: '#24141c',
      spawn: { x: 320, y: 374 },
      exitZone: { x: 320, y: 396, r: 28 },
      walkShapes: [{ kind: 'rect', x0: 44, y0: 124, x1: 596, y1: 402 }],
      decals: [{ key: 'door_mat_exit', x: 320, y: 396 }],
      props: [
        { key: 'leis_bleacher', x: 184, y: 146 },
        { key: 'leis_bleacher', x: 456, y: 146 },
        { key: 'leis_pingpong_table', x: 184, y: 224 },
        { key: 'leis_pingpong_table', x: 456, y: 224 },
        { key: 'leis_pingpong_table', x: 184, y: 324 },
        { key: 'leis_pingpong_table', x: 456, y: 324 },
        { key: 'potted_fern', x: 74, y: 382 },
        { key: 'potted_fern', x: 566, y: 382 }
      ],
      roomLights: [
        { x: 184, y: 224, r: 92, color: '255, 248, 232', strength: 0.85, flicker: false },
        { x: 456, y: 224, r: 92, color: '255, 248, 232', strength: 0.85, flicker: false },
        { x: 184, y: 324, r: 92, color: '255, 248, 232', strength: 0.85, flicker: false },
        { x: 456, y: 324, r: 92, color: '255, 248, 232', strength: 0.85, flicker: false }
      ],
      interactables: [
        {
          id: 'pingpong_rally', x: 184, y: 224, r: 52,
          label: '来一场畅快的乒乓球对拉！', icon: '🏓',
          bubble: '乒乒乓乓——连续二十板超高速弧圈对拉，太过瘾啦！🏓⚡✨',
          fxKind: 'sparkle', fxColor: '#ffbe0b'
        }
      ],
      residents: []
    },
    function bakeStadiumPingPong(pb, ctx, layout) {
      const { fx0, fx1, fy0, fy1 } = drawRoomShell(pb, layout.w, layout.h, {
        voidBg: '#24141c', wallStyle: 'striped', wallA: '#3b2438', wallB: '#301d2e',
        trimHi: '#f9a8d4', trimMid: '#be185d', trimSh: '#500724'
      });
      // Pro tournament terracotta-red sports rubber mat flooring
      pb.rect(fx0, fy0, fx1 - fx0, fy1 - fy0, '#b53f48');
      for (let y = fy0; y < fy1; y += 16) pb.rect(fx0, y, fx1 - fx0, 1, '#a3353e');
      // Crisp white court-box divider lines separating the 4 tables
      const boxes = [
        [72, 168, 224, 96], [344, 168, 224, 96],
        [72, 272, 224, 96], [344, 272, 224, 96]
      ];
      for (const [bx, by, bw, bh] of boxes) {
        pb.rect(bx, by, bw, 2, 'rgba(255,255,255,0.65)');
        pb.rect(bx, by + bh - 2, bw, 2, 'rgba(255,255,255,0.65)');
        pb.rect(bx, by, 2, bh, 'rgba(255,255,255,0.65)');
        pb.rect(bx + bw - 2, by, 2, bh, 'rgba(255,255,255,0.65)');
      }
      drawDoorOpening(pb, 320, fy1 - 2, layout.h - 14, STADIUM_DOOR);
      ctx.drawImage(pb.toCanvas(), 0, 0);
    }
  );

  // ===========================================================================
  // 7. REGISTER THE 4 EXTERIOR DOORWAY PORTALS AT EXACT COORDINATES
  // ===========================================================================
  const LEISURE_EXTERIOR_PORTALS = [
    {
      id: 'portal_tavern',
      targetId: 'tavern',
      label: '集市苹果酒馆正门',
      prompt: '进入「集市苹果酒馆」🍺',
      x: pctX(56.5),
      y: pctY(52.3) + 10,
      r: 36,
      returnX: pctX(56.5),
      returnY: pctY(52.3) + 34
    },
    {
      id: 'portal_poker_club',
      targetId: 'poker_club',
      label: '红心皇冠扑克社正门',
      prompt: '进入「红心皇冠扑克社」🃏',
      x: pctX(50.8),
      y: pctY(57.6) + 10,
      r: 36,
      returnX: pctX(50.8),
      returnY: pctY(57.6) + 34
    },
    {
      id: 'portal_chess_club',
      targetId: 'chess_club',
      label: '小马谷皇家棋社正门',
      prompt: '进入「小马谷皇家棋社」♟️',
      x: pctX(58.4),
      y: pctY(36.8) + 10,
      r: 36,
      returnX: pctX(58.4),
      returnY: pctY(36.8) + 34
    },
    {
      id: 'portal_stadium',
      targetId: 'stadium',
      label: '小马谷综合体育场正门',
      prompt: '进入「小马谷综合体育场」🏟️',
      x: pctX(52.8),
      y: pctY(63.2) + 10,
      r: 40,
      returnX: pctX(52.8),
      returnY: pctY(63.2) + 36
    }
  ];

  for (let i = 0; i < LEISURE_EXTERIOR_PORTALS.length; i++) {
    PI.registerExteriorPortal(LEISURE_EXTERIOR_PORTALS[i]);
  }
})(typeof window !== 'undefined' ? window : globalThis);
