(function () {
  'use strict';

  const DEG_TO_RAD = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;
  const TAU = Math.PI * 2;

  const BONE_NAMES = Object.freeze([
    'shadow',
    'torso',
    'neck',
    'head',
    'frontLegNearUpper',
    'frontLegNearLower',
    'frontLegFarUpper',
    'frontLegFarLower',
    'hindLegNearUpper',
    'hindLegNearLower',
    'hindLegFarUpper',
    'hindLegFarLower',
    'tail',
    'wing',
    'wingBack',
    'cutieMark'
  ]);

  const HIDDEN_BONES_STAND = Object.freeze([]);
  const HIDDEN_BONES_SIT = Object.freeze([
    'hindLegNearUpper',
    'hindLegNearLower',
    'hindLegFarUpper',
    'hindLegFarLower'
  ]);
  const HIDDEN_BONES_LIE = Object.freeze([
    'frontLegNearUpper',
    'frontLegNearLower',
    'frontLegFarUpper',
    'frontLegFarLower',
    'hindLegNearUpper',
    'hindLegNearLower',
    'hindLegFarUpper',
    'hindLegFarLower'
  ]);

  const CLIPS = Object.freeze({
    static: Object.freeze({ id: 'static', label: '静态', duration: 0, loop: false }),
    idle: Object.freeze({ id: 'idle', label: '站立 Idle', duration: 2.8, loop: true }),
    walk: Object.freeze({ id: 'walk', label: '漫步 Walk', duration: 1.0, loop: true }),
    trot: Object.freeze({ id: 'trot', label: '小跑 Trot', duration: 0.6667, loop: true }),
    gallop: Object.freeze({ id: 'gallop', label: '疾驰 Gallop', duration: 0.46, loop: true }),
    fly: Object.freeze({ id: 'fly', label: '飞翔 Fly', duration: 0.36, loop: true }),
    hop: Object.freeze({ id: 'hop', label: '跳跃 Hop', duration: 0.8333, loop: true }),
    sit: Object.freeze({ id: 'sit', label: '坐下 Sit', duration: 2.8, loop: true }),
    lie: Object.freeze({ id: 'lie', label: '趴下 Lie', duration: 3.2, loop: true }),
    boop: Object.freeze({ id: 'boop', label: '击蹄 Boop', duration: 1.10, loop: true }),
    kiss: Object.freeze({ id: 'kiss', label: '亲亲 Kiss', duration: 1.45, loop: true }),
    dance: Object.freeze({ id: 'dance', label: '跳舞 Dance', duration: 1.15, loop: true }),
    dance_party: Object.freeze({ id: 'dance_party', label: '狂欢 Party', duration: 0.92, loop: true }),
    applause: Object.freeze({ id: 'applause', label: '鼓掌 Applause', duration: 0.80, loop: true })
  });

  const CLIP_NAMES = Object.freeze(Object.keys(CLIPS));

  const EXPRESSIONS = Object.freeze({
    normal: Object.freeze({ id: 'normal', label: '微笑' }),
    calm: Object.freeze({ id: 'calm', label: '平静' }),
    happy: Object.freeze({ id: 'happy', label: '开心' }),
    laugh: Object.freeze({ id: 'laugh', label: '大笑' }),
    sleep: Object.freeze({ id: 'sleep', label: '睡觉 Zzz' }),
    angry: Object.freeze({ id: 'angry', label: '生气' }),
    sad: Object.freeze({ id: 'sad', label: '委屈' }),
    surprised: Object.freeze({ id: 'surprised', label: '惊讶' }),
    sneeze: Object.freeze({ id: 'sneeze', label: '喷嚏' }),
    yawn: Object.freeze({ id: 'yawn', label: '哈欠' }),
    wink: Object.freeze({ id: 'wink', label: '眨眼' }),
    silly_wink: Object.freeze({ id: 'silly_wink', label: '吐舌' }),
    chew: Object.freeze({ id: 'chew', label: '咀嚼' })
  });

  const EXPRESSION_NAMES = Object.freeze(Object.keys(EXPRESSIONS));

  const TALK_PATTERN = Object.freeze([
    'open', 'default', 'happy', 'open', 'default', 'open', 'happy', 'default',
    'open', 'open', 'default', 'happy'
  ]);

  // Full 8-frame official DHX Wing Flap sequence mapped 1:1 to RDWB_Wing_side (f30..f37)
  // 0=PeakUp, 1=UpBack, 2=MidSpread, 3=SmearDown, 4=LowExt, 5=Scoop, 6=TuckUp, 7=SnapUp
  const WING_FLAP_8F_SEQ = Object.freeze([0, 1, 2, 3, 4, 5, 6, 7]);

  // =========================================================================
  // TRUE 1:1 BROADCAST DHX FRAME-ACCURATE KEYFRAME CURVES
  // Fitted directly from raw official DHX FLAs via 2-segment capsule-to-silhouette
  // optimization (zero hallucinated knee bends on straight stance columns!).
  //
  // Standard 13-channel format per frame:
  //   [0:torsoRot, 1:torsoDy, 2:neckW, 3:headW,
  //    4:flnU, 5:flnK, 6:flfU, 7:flfK,
  //    8:hlnU, 9:hlnH, 10:hlfU, 11:hlfH, 12:tailR]
  //
  // Coordinate convention (left-facing, +Y down):
  //   torsoRot: +deg pitches chest UP & rump DOWN; -deg pitches chest DOWN
  //   upperRot: 0 deg = standing vertical; +deg swings FORWARD (-X); -deg BACKWARD (+X)
  //   kneeLocalRot: <= 0 deg bends horse carpus BACKWARD (hoof tucks under chest)
  //   hockLocalRot: +deg swings hind lower shin FORWARD; -deg extends BACKWARD
  //   tailRot: local relative to torso; -deg lifts UP; +deg drops DOWN
  // =========================================================================

  // 1) OFFICIAL 24-FRAME DHX PWALK (MLP713_303 :: walker2~RD_Pwalk_Character_side @ 24fps)
  // Smooth constant-ground-velocity front stance (+20.6 -> -24.6 deg, zero plant freeze!),
  // gradual toe-off knee break, crisp -72 deg swing fold, and exact 12-frame L/R stride symmetry.
  const WALK_FRAMES = Object.freeze([
    [-3.60, -0.81, -0.26, -0.01,  14.2,   0.0, -22.2,   0.0,  -4.5,   5.1,  -6.0,  16.8,  0.00], // f=0  Contact (FLN flat stance)
    [-1.75, -0.51, -0.56,  0.00,  11.0,   0.0, -24.6,   0.0,  -7.6,   6.2,  -0.5,  12.1, -0.79], // f=1
    [-0.20, -0.41, -0.54, -0.01,   7.8,   0.0, -23.2,  -8.0, -10.4,   7.3,   6.2,   6.3, -1.79], // f=2  FLF heel peel
    [ 1.29, -0.26, -0.56,  0.00,   4.6,   0.0, -16.5, -22.0, -13.1,   8.3,  13.4,   0.8, -1.79], // f=3  Down (FLF toe-off)
    [ 2.73, -0.16, -0.30, -0.01,   1.4,   0.0,  -5.5, -38.0, -15.8,   9.2,  21.1,  -4.9, -2.01], // f=4  FLF lift-off
    [ 4.08, -0.11, -0.09,  0.00,  -1.8,   0.0,  10.0, -52.0, -15.0,   7.5,  17.8,  -3.8, -1.00], // f=5  FLF early swing
    [ 5.57, -0.11,  0.25, -0.01,  -5.0,   0.0,  25.0, -64.0, -14.0,   4.9,  14.7,  -2.7,  0.00], // f=6  Passing (FLF fold)
    [ 3.26,  0.29,  0.43,  0.00,  -8.2,   0.0,  37.0, -69.0, -12.8,   1.9,  11.2,  -1.3,  1.28], // f=7  FLF peak fold
    [ 0.69,  0.84,  0.86, -0.01, -11.4,   0.0,  42.0, -56.0, -11.6,  -1.9,   7.8,   0.2,  2.78], // f=8  FLF smooth unfold
    [-2.24,  0.79,  0.45,  0.00, -14.6,   0.0,  32.0, -28.0, -10.6,   2.1,   4.5,   1.6,  2.04], // f=9  High/Reach
    [-5.38,  0.69,  0.37, -0.01, -17.6,   0.0,  20.6,   0.0,  -9.8,   6.5,   1.6,   2.8,  1.53], // f=10 FLF touch-down
    [-4.46, -0.01, -0.07,  0.00, -20.0,   0.0,  17.4,   0.0,  -7.9,  11.2,  -1.6,   4.0,  0.75], // f=11 FLF smooth sweep
    [-3.60, -0.81, -0.26, -0.01, -22.2,   0.0,  14.2,   0.0,  -6.0,  16.8,  -4.5,   5.1,  0.00], // f=12 Contact opp (FLF flat)
    [-1.75, -0.51, -0.56,  0.00, -24.6,   0.0,  11.0,   0.0,  -0.5,  12.1,  -7.6,   6.2, -0.79], // f=13
    [-0.20, -0.41, -0.54, -0.01, -23.2,  -8.0,   7.8,   0.0,   6.2,   6.3, -10.4,   7.3, -1.79], // f=14 FLN heel peel
    [ 1.29, -0.26, -0.56,  0.00, -16.5, -22.0,   4.6,   0.0,  13.4,   0.8, -13.1,   8.3, -1.79], // f=15 Down opp (FLN toe-off)
    [ 2.73, -0.16, -0.30, -0.01,  -5.5, -38.0,   1.4,   0.0,  21.1,  -4.9, -15.8,   9.2, -2.01], // f=16 FLN lift-off
    [ 4.08, -0.11, -0.09,  0.00,  10.0, -52.0,  -1.8,   0.0,  17.8,  -3.8, -15.0,   7.5, -1.00], // f=17 FLN early swing
    [ 5.57, -0.11,  0.25, -0.01,  25.0, -64.0,  -5.0,   0.0,  14.7,  -2.7, -14.0,   4.9,  0.00], // f=18 Passing opp (FLN fold)
    [ 3.26,  0.29,  0.43,  0.00,  37.0, -69.0,  -8.2,   0.0,  11.2,  -1.3, -12.8,   1.9,  1.28], // f=19 FLN peak fold
    [ 0.69,  0.84,  0.86, -0.01,  42.0, -56.0, -11.4,   0.0,   7.8,   0.2, -11.6,  -1.9,  2.78], // f=20 FLN smooth unfold
    [-2.24,  0.79,  0.45,  0.00,  32.0, -28.0, -14.6,   0.0,   4.5,   1.6, -10.6,   2.1,  2.04], // f=21 Reach opp
    [-5.38,  0.69,  0.37, -0.01,  20.6,   0.0, -17.6,   0.0,   1.6,   2.8,  -9.8,   6.5,  1.53], // f=22 FLN touch-down
    [-4.46, -0.01, -0.07,  0.00,  17.4,   0.0, -20.0,   0.0,  -1.6,   4.0,  -7.9,  11.2,  0.75]  // f=23 FLN smooth sweep
  ]);

  // 2) OFFICIAL 16-FRAME DHX STARLIGHT PTROT (S07E10 mlp710_001 :: ~STL2_Ptrot_Character_side_trot @ 24fps)
  // Straight crisp diagonal strikes (f=1..5, f=9..13) + iconic -99 deg high-knee prance & 17.8px airborne bounce!
  const TROT_FRAMES = Object.freeze([
    [-0.88, -7.37, -0.05,  0.49,  59.5, -74.0,  -8.4, -42.0, -22.1,   6.8,  -8.8,  20.5,  -6.19], // f=0  High-Knee extend
    [-3.59, -2.67,  0.05,  1.81,  26.5,   0.0,   2.6, -60.0, -22.4,   3.9,  -6.9,  21.2,  -8.21], // f=1  FLN Strike!
    [-0.88,  5.98, -0.05,  0.49,  16.0,   0.0,  16.0, -78.0, -25.0,   3.0,  -4.1,  25.6, -11.50], // f=2  Load
    [ 0.01,  8.78,  0.05, -0.20,   4.6,   0.0,  27.1, -83.0, -25.0,   3.8,  19.4,   3.5, -12.76], // f=3  Midstance low
    [ 0.88,  7.08, -0.05, -0.01,  -7.4,   0.0,  45.7, -91.0, -22.3,   5.7,   6.3,   5.7, -11.50], // f=4  Push
    [ 3.96,  1.83,  0.05, -1.21, -22.1,   0.0,  59.4, -92.0, -17.3,   9.1,  -5.1,   6.1,  -8.21], // f=5  Toe-off
    [ 0.88, -5.87, -0.05, -0.45, -25.2,   0.0,  68.5, -99.0, -10.0,  13.6, -15.4,   8.5,  -5.95], // f=6  Suspend FLF peak!
    [ 0.01, -8.92,  0.05, -0.20, -13.4, -29.0,  66.6, -93.0,  -7.8,  17.8, -23.8,  11.6,  -5.16], // f=7  Airborne apex
    [-0.80, -7.07, -0.05,  0.28,  -8.0, -42.0,  59.2, -74.0,  -6.6,  18.8, -25.8,   7.5,  -5.95], // f=8  High-Knee opp
    [-3.76, -1.32,  0.05,  1.52,   3.1, -61.0,  26.0,   0.0,  -5.1,  19.6, -26.3,   4.6,  -8.21], // f=9  FLF Strike!
    [-0.75,  6.73, -0.05,  0.28,  16.5, -78.0,  15.5,   0.0,  -2.6,  23.7, -28.8,   3.7, -11.02], // f=10 Load opp
    [-0.50,  8.93,  0.05, -0.20,  27.7, -84.0,   4.0,   0.0,  18.1,   4.2, -28.7,   4.7, -12.20], // f=11 Midstance opp
    [ 0.08,  7.18, -0.05, -0.47,  46.2, -90.0,  -8.1,   0.0,   6.5,   6.0, -25.8,   6.5, -11.02], // f=12 Push opp
    [ 3.54,  1.98,  0.05, -1.45,  58.5, -91.0, -22.2,   0.0,  -3.4,   6.0, -20.0,   9.8,  -8.21], // f=13 Toe-off opp
    [ 0.91, -6.32, -0.05, -0.47,  68.8, -98.0, -25.4,   0.0, -12.7,   8.0, -12.4,  14.7,  -6.19], // f=14 Suspend FLN peak!
    [ 0.84, -8.92,  0.05, -0.20,  66.9, -93.0, -13.7, -29.0, -20.4,  10.8, -10.1,  19.4,  -5.43]  // f=15 Airborne apex opp
  ]);

  // 3) OFFICIAL 8-FRAME DHX ROTARY GALLOP (MLP713_217 :: ~YAP_siderun_Character)
  // Full -126 deg belly gather -> straight +51 deg forward reach -> explosive hind drive & mid-air suspension!
  const GALLOP_FRAMES = Object.freeze([
    [ 3.29,  1.83,  5.63, -2.24,  66.0, -122.0,  74.0,  -76.0,  14.9,  28.4, -32.6,   7.7, -16.0], // f=0 Gather tuck
    [ 5.27,  1.18,  3.57,  0.60,  90.0, -112.0,  51.3,    0.0, -11.1,  17.7, -47.3,   7.9, -19.0], // f=1 FLF reach, HL kick
    [ 2.31,  2.63, -1.99,  4.07,  94.0,  -66.0,  25.2,    0.0, -30.4,   6.9, -47.0,   7.9, -22.0], // f=2 FLN unfold, FLF plant
    [ 0.33,  1.68, -7.22,  7.78,  50.6,    0.0, -17.0,    0.0, -45.9,   6.9, -30.6,  19.7, -24.0], // f=3 Full extended stretch!
    [-3.90,  0.18, -3.73,  2.30,  23.1,    0.0, -35.2,  -54.0, -45.9,   6.6,   8.6,  23.3, -21.0], // f=4 FLN plant, FLF snap
    [-4.60, -1.77, -1.51, -0.92, -16.8,    0.0,  14.8, -118.0, -28.7,  18.6,  46.2,   8.4, -18.0], // f=5 FLN push, HLF drive
    [-5.82, -2.52, -0.39, -4.29, -24.0,  -78.0,  66.0, -122.0,   8.6,  22.6,  -3.1,   7.4, -16.0], // f=6 Deep belly gather!
    [ 3.12, -3.22,  5.63, -7.29,  15.0, -118.0,  90.0, -112.0,  43.8,   9.5, -12.6,  18.8, -15.0]  // f=7 Airborne spring up!
  ]);

  // 4) OFFICIAL 8-FRAME FiM FLIGHT (v2.4 FlyCycle_RD + 607_C04 RDWB_Wing_side f=30..37)
  // Body lift bob lags the power downstroke (f=2..3) by ~1.5 frames (peaks UP at f=4..5);
  // tucked hover-cruise legs & streaming tail trail with smooth inertial lag!
  // Columns: [torsoRot, bobDyPx, neckW, headW, flnU, flnK, flfU, flfK, hlnU, hlnH, hlfU, hlfH, tailR, earOff]
  const FLY_FRAMES = Object.freeze([
    [-8.8,  2.6, -2.0,  2.8,  43.0, -86.0,  53.0, -76.0, -38.0, -16.0, -46.0, -12.0, -17.0,  2.0], // f=0 PeakUp (f0)
    [-9.8,  4.2, -2.8,  3.6,  40.0, -83.0,  50.0, -73.0, -35.0, -14.0, -43.0, -10.0, -14.5,  3.5], // f=1 UpBack (f1) - lowest bob
    [-8.2,  1.2, -2.2,  3.2,  42.0, -86.0,  52.0, -76.0, -39.0, -17.0, -47.0, -13.0, -17.5,  1.0], // f=2 MidSpread (f2) - driving down
    [-6.0, -2.6, -1.0,  2.0,  46.5, -91.0,  56.5, -81.0, -43.5, -20.0, -51.5, -15.5, -22.0, -2.5], // f=3 SmearDown (f3) - surging up
    [-5.4, -4.8, -0.6,  1.6,  49.0, -93.0,  58.5, -83.0, -46.0, -21.5, -54.0, -16.5, -25.5, -4.0], // f=4 LowExt (f4) - buoyant peak!
    [-6.4, -4.0, -1.0,  2.0,  47.5, -91.0,  57.0, -81.0, -44.5, -20.0, -52.5, -15.5, -24.5, -3.0], // f=5 Scoop (f5)
    [-7.8, -1.2, -1.6,  2.5,  45.0, -88.0,  54.5, -78.0, -41.5, -18.0, -49.5, -13.5, -21.0, -0.5], // f=6 TuckUp (f6) - recovery
    [-8.6,  1.2, -1.9,  2.7,  43.5, -86.5,  53.5, -76.5, -39.5, -17.0, -47.5, -12.5, -18.5,  1.2]  // f=7 SnapUp (f7)
  ]);

  // 5) OFFICIAL 20-FRAME FiM HOP / LEAP (v2.4 PinkieJump2 f=22..41 @ 24fps)
  // Columns: [torsoRot, liftNorm, crouchNorm, neckW, headW, flnU, flnK, flfU, flfK, hlnU, hlnH, hlfU, hlfH, tailR, earOff]
  const HOP_FRAMES = Object.freeze([
    [-6.0, 0.00, 0.72,  3.0,  4.2,  26.0, -52.0,  20.0, -44.0,  20.0, -30.0,  14.0, -24.0,   5.0,   4.0], // f=0  (PJ2 f=22 Crouch)
    [-8.5, 0.00, 1.00,  4.5,  5.8,  34.0, -68.0,  28.0, -60.0,  26.0, -38.0,  20.0, -32.0,   8.0,   7.0], // f=1  (PJ2 f=23 Deep coil)
    [-6.5, 0.00, 0.85,  3.2,  4.0,  32.0, -62.0,  26.0, -54.0,  22.0, -34.0,  16.0, -28.0,   6.0,   4.0], // f=2  (PJ2 f=24 Spring load)
    [14.0, 0.04, 0.00, -1.0, -2.5,  48.0, -86.0,  42.0, -78.0, -18.0,  -4.0, -12.0,  -2.0, -14.0,  -8.0], // f=3  (PJ2 f=25 Launch!)
    [24.0, 0.30, 0.00, -3.5, -5.5,  58.0, -98.0,  50.0, -90.0, -36.0, -10.0, -28.0,  -8.0, -22.0, -12.0], // f=4  (PJ2 f=26 Chest-up drive)
    [22.5, 0.56, 0.00, -3.2, -5.0,  62.0,-104.0,  54.0, -96.0, -42.0, -16.0, -34.0, -14.0, -25.0, -11.0], // f=5  (PJ2 f=27 Rise)
    [17.5, 0.78, 0.00, -2.5, -4.0,  60.0,-102.0,  52.0, -94.0, -42.0, -18.0, -34.0, -15.0, -26.0,  -9.0], // f=6  (PJ2 f=28)
    [12.0, 0.90, 0.00, -1.8, -3.2,  56.0, -96.0,  48.0, -88.0, -39.0, -17.0, -31.0, -14.0, -25.0,  -7.0], // f=7  (PJ2 f=29 Up-Arc)
    [ 6.5, 0.97, 0.00, -1.0, -2.4,  52.0, -90.0,  44.0, -82.0, -36.0, -15.0, -28.0, -12.0, -24.0,  -5.0], // f=8  (PJ2 f=30)
    [ 2.0, 1.00, 0.00, -0.4, -1.8,  48.0, -82.0,  40.0, -74.0, -34.0, -14.0, -26.0, -11.0, -23.0,  -4.0], // f=9  (PJ2 f=31 Apex!)
    [-2.5, 0.99, 0.00,  0.2, -1.0,  44.0, -68.0,  36.0, -60.0, -35.0, -14.0, -27.0, -11.0, -24.0,  -2.0], // f=10 (PJ2 f=32 Hang)
    [-7.5, 0.94, 0.00,  0.8, -0.2,  40.0, -48.0,  32.0, -42.0, -38.0, -16.0, -30.0, -13.0, -26.0,   1.0], // f=11 (PJ2 f=33 Turn down)
    [-13.0,0.82, 0.00,  1.5,  1.0,  36.0, -24.0,  29.0, -20.0, -46.0, -17.0, -38.0, -14.0, -28.0,   3.5], // f=12 (PJ2 f=34 Drop)
    [-14.5,0.62, 0.00,  2.0,  1.8,  30.0,  -6.0,  24.0,  -4.0, -46.0, -14.0, -36.0, -12.0, -26.0,   5.0], // f=13 (PJ2 f=35)
    [-11.5,0.38, 0.00,  2.2,  2.2,  25.0,   0.0,  20.0,   0.0, -30.0,  -6.0, -24.0,  -4.0, -20.0,   5.5], // f=14 (PJ2 f=36 Reach)
    [ -7.5,0.14, 0.00,  2.0,  2.5,  22.0,  -4.0,  18.0,  -4.0, -14.0,   4.0, -10.0,   4.0, -12.0,   4.5], // f=15 (PJ2 f=37 Touchdown)
    [ -4.5,0.00, 0.45,  2.4,  4.0,  26.0, -38.0,  22.0, -32.0,   8.0, -14.0,   4.0, -10.0,  -2.0,   6.0], // f=16 (PJ2 f=38 Absorb)
    [ -5.5,0.00, 0.82,  3.5,  5.5,  32.0, -58.0,  26.0, -50.0,  22.0, -32.0,  16.0, -26.0,   6.0,   7.5], // f=17 (PJ2 f=39 Deep absorb)
    [ -4.0,0.00, 0.55,  2.6,  3.8,  26.0, -44.0,  20.0, -38.0,  16.0, -22.0,  12.0, -18.0,   4.0,   4.5], // f=18 (PJ2 f=40 Rebound)
    [ -3.8,0.00, 0.48,  2.2,  3.0,  22.0, -40.0,  16.0, -34.0,  14.0, -20.0,  10.0, -16.0,   2.5,   3.0]  // f=19 (PJ2 f=41 Settle)
  ]);

  // =========================================================================
  // EXPRESSIVE MLP:FiM 12-PRINCIPLES ACTING CURVES (Dense 16-20f Catmull-Rom)
  // Format: [0:torsoRot, 1:torsoTxRatio, 2:torsoTyRatio, 3:torsoSy,
  //          4:neckW, 5:headW, 6:flnU, 7:flnK, 8:flfU, 9:flfK,
  //          10:hlnU, 11:hlnH, 12:hlfU, 13:hlfH, 14:tailR, 15:wingR, 16:earOff]
  // =========================================================================

  // 6) BOOP — Iconic FiM Brohoof! (20 frames, 1.10s)
  // Anticipation crouch -> high bent-knee chamber (-82 deg) -> smooth snappy extended brohoof -> playful double-tap -> curved retract -> settle!
  const BOOP_FRAMES = Object.freeze([
    [ 0.0, 0.000,  0.000, 1.000,  0.0,  0.0,   0.0,   0.0,  0.0,  0.0,   0.0,   0.0,   0.0,   0.0,  -2.0,   0.0,   0.0], // f=0  Neutral
    [-2.4, 0.012,  0.022, 0.968,  1.2,  2.0,  14.0, -28.0,  6.0,-12.0,   8.0, -13.0,   6.0, -10.0,   2.5,   3.0,   3.0], // f=1  Anticipation crouch
    [-1.0, 0.024,  0.014, 0.980,  1.6,  0.8,  28.0, -56.0,  4.0, -4.0,   6.0,  -9.0,   5.0,  -8.0,   0.0,   1.0,  -3.0], // f=2  Weight shifts back
    [ 3.2, 0.036,  0.002, 1.005,  1.8, -1.8,  48.0, -82.0,  3.0,  0.0,   0.0,   0.0,  -1.0,   1.0,  -7.5,  -7.0,  -8.5], // f=3  Peak bent-knee chamber!
    [ 5.2, 0.044, -0.004, 1.012,  2.0, -3.4,  58.0, -66.0,  4.5,  0.0,  -2.0,   1.5,  -3.5,   2.5, -13.5, -13.0, -11.5], // f=4  Smooth chamber unfold
    [ 6.0, 0.046, -0.006, 1.014,  1.8, -4.0,  68.0, -42.0,  5.5,  0.0,  -2.5,   2.0,  -4.0,   3.0, -17.0, -15.5, -12.0], // f=5  Extending forward
    [ 6.2, 0.042, -0.005, 1.012,  1.4, -4.4,  76.0, -18.0,  5.5,  0.0,  -2.5,   2.0,  -4.0,   3.0, -19.5, -15.0, -11.0], // f=6  BROHOOF SNAP #1!
    [ 5.8, 0.040, -0.004, 1.008,  1.5, -3.2,  78.0, -15.0,  5.0,  0.0,  -2.0,   1.8,  -3.5,   2.5, -18.0, -12.0,  -9.5], // f=7  Playful hold
    [ 4.8, 0.044, -0.002, 1.004,  1.8, -1.8,  70.0, -32.0,  4.5,  0.0,  -2.0,   1.5,  -3.5,   2.5, -14.0, -10.0,  -7.5], // f=8  Mini draw-back
    [ 6.2, 0.040, -0.005, 1.012,  1.2, -4.6,  79.0, -13.0,  5.5,  0.0,  -2.5,   2.0,  -4.0,   3.0, -18.5, -14.5, -11.5], // f=9  BROHOOF TAP #2!
    [ 6.0, 0.040, -0.004, 1.010,  1.4, -3.8,  78.0, -15.0,  5.0,  0.0,  -2.5,   2.0,  -4.0,   3.0, -17.5, -13.5, -10.5], // f=10 Warm hold
    [ 5.4, 0.042, -0.003, 1.006,  1.6, -2.8,  72.0, -30.0,  4.5,  0.0,  -2.0,   1.8,  -3.5,   2.5, -15.5, -11.5,  -9.0], // f=11 Ease off
    [ 4.4, 0.038, -0.001, 1.002,  1.6, -1.8,  62.0, -52.0,  4.0,  0.0,  -1.5,   1.2,  -3.0,   2.0, -12.5,  -9.0,  -7.0], // f=12 Curved retract begin
    [ 3.0, 0.028,  0.001, 0.996,  1.2, -0.6,  50.0, -70.0,  3.5,  0.0,  -1.0,   0.8,  -2.0,   1.5,  -9.0,  -6.0,  -4.5], // f=13 Graceful bent retract
    [ 1.6, 0.016,  0.004, 0.992,  0.6,  0.4,  36.0, -66.0,  2.5,  0.0,   0.0,   0.0,  -1.0,   0.8,  -5.5,  -3.0,  -2.0], // f=14 Tucking down
    [ 0.6, 0.006,  0.008, 0.986,  0.2,  1.0,  21.0, -42.0,  1.5,  0.0,   1.5,  -2.5,   0.8,  -1.5,  -3.0,  -0.5,   0.5], // f=15 Lowering hoof
    [-0.5, 0.002,  0.010, 0.982,  0.3,  1.4,   9.0, -16.0,  2.0, -4.0,   3.5,  -5.5,   2.5,  -4.5,  -1.0,   1.0,   2.0], // f=16 Soft touchdown
    [-0.2, 0.000,  0.004, 0.994,  0.1,  0.6,   2.0,  -2.0,  0.5,  0.0,   1.2,  -1.8,   0.8,  -1.2,  -1.5,   0.5,   1.0], // f=17 Cushioned settle
    [ 0.0, 0.000,  0.000, 1.000,  0.0,  0.2,   0.0,   0.0,  0.0,  0.0,   0.0,   0.0,   0.0,   0.0,  -2.2,   0.0,   0.2], // f=18 Rest
    [ 0.0, 0.000,  0.000, 1.000,  0.0,  0.0,   0.0,   0.0,  0.0,  0.0,   0.0,   0.0,   0.0,   0.0,  -2.0,   0.0,   0.0]  // f=19 Loop seam
  ]);

  // 7) KISS — Sweet Shy FiM Lean with Iconic Cute Lifted Bent Front Hoof! (20 frames, 1.45s)
  const KISS_FRAMES = Object.freeze([
    [ 0.0,  0.000, 0.000, 1.000,   0.0,   0.0,   0.0,    0.0,  0.0,  0.0,  0.0,  0.0,  0.0,  0.0,  -3.0,  0.0,  0.0], // f=0  Neutral
    [ 1.5,  0.008, 0.012, 0.982,   0.8,   1.2,   8.0,  -14.0,  2.0, -4.0,  4.0, -6.0,  3.0, -5.0,  -2.0,  1.5,  2.0], // f=1  Shy gather dip
    [-1.2, -0.015, 0.006, 0.992,  -3.2,  -1.8,  20.0,  -44.0, -2.0,  0.0,  0.0,  0.0, -2.0,  1.5,  -5.5, -2.0,  5.0], // f=2  Weight onto far hoof
    [-4.2, -0.042, 0.000, 1.002,  -8.2,  -5.5,  36.0,  -78.0, -4.5,  0.0, -3.5,  3.0, -6.0,  4.5, -11.0, -6.0,  8.5], // f=3  Near hoof curls up shyly!
    [-6.2, -0.064,-0.004, 1.008, -12.0,  -8.2,  46.0,  -96.0, -6.0,  0.0, -6.0,  5.0, -8.5,  6.0, -17.0, -9.5, 11.5], // f=4  Sweet arch forward
    [-7.2, -0.076,-0.006, 1.010, -14.0, -10.2,  50.0, -102.0, -6.5,  0.0, -7.0,  5.5, -9.5,  6.5, -24.0,-11.5, 13.0], // f=5  Mwah peak!
    [-7.4, -0.080,-0.006, 1.010, -14.6, -11.2,  52.0, -104.0, -6.5,  0.0, -7.2,  5.8, -9.8,  6.8, -26.0,-10.5, 13.5], // f=6  Cozy hold + tail swish 1
    [-7.0, -0.078,-0.005, 1.008, -14.2, -10.4,  49.0, -100.0, -6.2,  0.0, -7.0,  5.5, -9.5,  6.5,  -6.0, -8.5, 12.5], // f=7  Tender hover
    [-7.3, -0.080,-0.006, 1.010, -14.5, -11.0,  51.0, -103.0, -6.5,  0.0, -7.2,  5.8, -9.8,  6.8,  -3.5,-11.0, 13.5], // f=8  Happy tail swish 2
    [-7.4, -0.079,-0.006, 1.010, -14.4, -10.6,  50.0, -101.0, -6.4,  0.0, -7.0,  5.5, -9.5,  6.5, -25.0,-11.5, 13.0], // f=9  Warm blush hold
    [-7.0, -0.075,-0.005, 1.008, -13.8,  -9.6,  47.0,  -96.0, -6.0,  0.0, -6.6,  5.2, -9.0,  6.2, -14.0, -9.5, 12.0], // f=10 Tail swish 3
    [-6.2, -0.066,-0.003, 1.005, -12.4,  -8.2,  44.0,  -90.0, -5.5,  0.0, -5.8,  4.5, -8.0,  5.5,  -9.0, -7.5, 10.5], // f=11 Begin shy pull-back
    [-4.2, -0.048, 0.000, 1.000,  -9.2,  -5.4,  38.0,  -78.0, -4.0,  0.0, -4.2,  3.5, -6.0,  4.0, -14.0, -5.0,  8.0], // f=12 Pulling back softly
    [-1.4, -0.024, 0.004, 0.994,  -4.8,  -1.8,  28.0,  -56.0, -2.0,  0.0, -2.0,  1.5, -3.5,  2.0, -11.0, -2.5,  4.5], // f=13 Uncurling hoof
    [ 1.2, -0.004, 0.006, 0.988,  -0.5,   1.6,  14.0,  -26.0,  0.0,  0.0,  0.5, -0.5, -0.5,  0.5,  -6.5,  0.0,  1.5], // f=14 Shy blush overshoot
    [ 1.6,  0.004, 0.008, 0.986,   0.8,   2.2,   5.0,   -8.0,  1.5, -3.0,  2.5, -4.0,  1.5, -2.5,  -4.0,  1.0,  0.5], // f=15 Gentle touchdown
    [ 0.8,  0.002, 0.004, 0.994,   0.4,   1.2,   1.0,    0.0,  0.5,  0.0,  1.2, -1.8,  0.8, -1.2,  -3.2,  0.5,  0.0], // f=16 Settle
    [ 0.2,  0.000, 0.001, 0.999,   0.1,   0.4,   0.0,    0.0,  0.0,  0.0,  0.3, -0.4,  0.2, -0.3,  -3.0,  0.0,  0.0], // f=17
    [ 0.0,  0.000, 0.000, 1.000,   0.0,   0.0,   0.0,    0.0,  0.0,  0.0,  0.0,  0.0,  0.0,  0.0,  -3.0,  0.0,  0.0], // f=18
    [ 0.0,  0.000, 0.000, 1.000,   0.0,   0.0,   0.0,    0.0,  0.0,  0.0,  0.0,  0.0,  0.0,  0.0,  -3.0,  0.0,  0.0]  // f=19
  ]);

  // 8) DANCE — Ponyville / Pinkie Pie Double-Bounce Beat Groove! (16 frames = 2 full beats, 1.15s)
  // Crisp squash on downbeat -> upbeat knee-tuck prance (-84 deg) -> head/ear/tail 1-frame follow-through lag!
  const DANCE_FRAMES = Object.freeze([
    [-3.2, -0.010,  0.028, 0.945,  2.0,  4.8,  18.0, -34.0,  15.0, -28.0,  14.0, -24.0,  12.0, -20.0,   2.0,   4.0,   6.0], // f=0  DOWNBEAT 1 SQUASH!
    [ 3.8,  0.010, -0.032, 1.015, -1.5, -0.5,  46.0, -76.0,  -2.0,   0.0,  -2.0,   2.0,  -5.0,   4.0, -10.0,  -8.0,  -6.5], // f=1  Pop up!
    [ 7.8,  0.022, -0.068, 1.030, -3.5, -7.2,  58.0, -86.0,  -7.0,   0.0,  -8.0,   6.0, -10.0,   8.0, -22.0, -14.0, -11.0], // f=2  UPBEAT 1: FLN Prance!
    [ 5.2,  0.012, -0.042, 1.012, -2.0, -6.2,  48.0, -72.0,  -4.0,   0.0,  -4.0,   3.0,  -6.0,   5.0, -19.0, -10.0,  -8.0], // f=3  Hang groove (head lag!)
    [-1.8, -0.006,  0.018, 0.960,  1.2,  3.2,  24.0, -44.0,  12.0, -22.0,  11.0, -18.0,   9.0, -15.0,  -2.0,   2.0,   4.0], // f=4  Half-beat catch squash!
    [ 4.6,  0.012, -0.040, 1.018, -2.0, -4.8,  44.0, -68.0,  -4.0,   0.0,  -5.0,   4.0,  -7.0,   6.0,  -8.0,  -9.0,  -7.5], // f=5  Up-groove tap!
    [ 3.4,  0.008, -0.026, 1.008, -1.0, -5.2,  32.0, -50.0,  -1.0,   0.0,  -2.0,   1.0,  -4.0,   3.0, -16.0,  -6.0,  -5.0], // f=6  Bounce accent
    [-1.0, -0.004,  0.012, 0.972,  0.8,  1.8,  14.0, -24.0,  10.0, -18.0,   8.0, -14.0,   7.0, -12.0,  -6.0,   1.0,   2.0], // f=7  Pre-beat 2 dip
    [-3.2,  0.010,  0.028, 0.945,  2.0,  4.8,  15.0, -28.0,  18.0, -34.0,  12.0, -20.0,  14.0, -24.0,   2.0,   4.0,   6.0], // f=8  DOWNBEAT 2 SQUASH!
    [ 3.8, -0.010, -0.032, 1.015, -1.5, -0.5,  -2.0,   0.0,  46.0, -76.0,  -5.0,   4.0,  -2.0,   2.0, -10.0,  -8.0,  -6.5], // f=9  Pop up opp!
    [ 7.8, -0.022, -0.068, 1.030, -3.5, -7.2,  -7.0,   0.0,  58.0, -86.0, -10.0,   8.0,  -8.0,   6.0, -22.0, -14.0, -11.0], // f=10 UPBEAT 2: FLF Prance!
    [ 5.2, -0.012, -0.042, 1.012, -2.0, -6.2,  -4.0,   0.0,  48.0, -72.0,  -6.0,   5.0,  -4.0,   3.0, -19.0, -10.0,  -8.0], // f=11 Hang groove opp
    [-1.8,  0.006,  0.018, 0.960,  1.2,  3.2,  12.0, -22.0,  24.0, -44.0,   9.0, -15.0,  11.0, -18.0,  -2.0,   2.0,   4.0], // f=12 Half-beat catch opp!
    [ 4.6, -0.012, -0.040, 1.018, -2.0, -4.8,  -4.0,   0.0,  44.0, -68.0,  -7.0,   6.0,  -5.0,   4.0,  -8.0,  -9.0,  -7.5], // f=13 Up-groove tap opp!
    [ 3.4, -0.008, -0.026, 1.008, -1.0, -5.2,  -1.0,   0.0,  32.0, -50.0,  -4.0,   3.0,  -2.0,   1.0, -16.0,  -6.0,  -5.0], // f=14 Bounce accent opp
    [-1.0,  0.004,  0.012, 0.972,  0.8,  1.8,  10.0, -18.0,  14.0, -24.0,   7.0, -12.0,   8.0, -14.0,  -6.0,   1.0,   2.0]  // f=15 Pre-beat 1 dip
  ]);

  // 9) DANCE_PARTY — "Smile Song" / Party Cannon Celebration Prance! (16 frames, 0.92s)
  // High-energy alternating cheerful mini-rears, -104 deg high-knee prance hops, playful hind kicks, & wing flutter!
  const PARTY_FRAMES = Object.freeze([
    [-5.8, -0.015,  0.036, 0.925,  3.2,  6.2,  26.0, -52.0,  22.0, -44.0,  20.0, -32.0,  16.0, -26.0,   6.0,   6.0,   8.0], // f=0  Deep spring coil 1
    [ 6.5,  0.015, -0.055, 1.020, -2.5, -2.5,  62.0, -96.0,  32.0, -56.0,  -8.0,  -4.0, -18.0, -10.0, -14.0, -16.0,  -9.0], // f=1  Explosive launch!
    [17.5,  0.028, -0.160, 1.040, -5.2, -9.5,  80.0,-102.0,  50.0, -82.0, -14.0,  -8.0, -36.0, -18.0, -28.0, -28.0, -14.5], // f=2  MINI-REAR + PRANCE HOP 1!
    [13.0,  0.020, -0.165, 1.030, -4.2, -8.5,  72.0, -96.0,  42.0, -72.0, -10.0,  -4.0, -32.0, -16.0, -28.0, -22.0, -12.5], // f=3  Joyful apex!
    [ 4.2,  0.005, -0.075, 1.005, -1.5, -3.2,  46.0, -64.0,  24.0, -34.0,   4.0,   2.0, -16.0,  -6.0, -18.0, -10.0,  -5.0], // f=4  Descending
    [-3.5, -0.010,  0.024, 0.945,  2.2,  5.2,  20.0, -36.0,  18.0, -32.0,  16.0, -24.0,  12.0, -18.0,   2.0,   4.0,   6.5], // f=5  Bouncy catch!
    [ 4.0,  0.010, -0.048, 1.015, -1.8, -5.0,  42.0, -70.0, -10.0,  -8.0, -12.0,  -6.0,  10.0, -14.0, -16.0, -14.0,  -8.5], // f=6  Upbeat rebound groove!
    [-1.5, -0.004,  0.014, 0.968,  1.0,  2.2,  16.0, -30.0,  18.0, -34.0,  12.0, -18.0,  14.0, -22.0,  -4.0,   2.0,   3.0], // f=7  Pre-coil 2
    [-5.8,  0.015,  0.036, 0.925,  3.2,  6.2,  22.0, -44.0,  26.0, -52.0,  16.0, -26.0,  20.0, -32.0,   6.0,   6.0,   8.0], // f=8  Deep spring coil 2
    [ 6.5, -0.015, -0.055, 1.020, -2.5, -2.5,  32.0, -56.0,  62.0, -96.0, -18.0, -10.0,  -8.0,  -4.0, -14.0, -16.0,  -9.0], // f=9  Explosive launch 2!
    [17.5, -0.028, -0.160, 1.040, -5.2, -9.5,  50.0, -82.0,  80.0,-102.0, -36.0, -18.0, -14.0,  -8.0, -28.0, -28.0, -14.5], // f=10 MINI-REAR + PRANCE HOP 2!
    [13.0, -0.020, -0.165, 1.030, -4.2, -8.5,  42.0, -72.0,  72.0, -96.0, -32.0, -16.0, -10.0,  -4.0, -28.0, -22.0, -12.5], // f=11 Joyful apex 2!
    [ 4.2, -0.005, -0.075, 1.005, -1.5, -3.2,  24.0, -34.0,  46.0, -64.0, -16.0,  -6.0,   4.0,   2.0, -18.0, -10.0,  -5.0], // f=12 Descending 2
    [-3.5,  0.010,  0.024, 0.945,  2.2,  5.2,  18.0, -32.0,  20.0, -36.0,  12.0, -18.0,  16.0, -24.0,   2.0,   4.0,   6.5], // f=13 Bouncy catch 2!
    [ 4.0, -0.010, -0.048, 1.015, -1.8, -5.0, -10.0,  -8.0,  42.0, -70.0,  10.0, -14.0, -12.0,  -6.0, -16.0, -14.0,  -8.5], // f=14 Upbeat rebound 2!
    [-1.5,  0.004,  0.014, 0.968,  1.0,  2.2,  18.0, -34.0,  16.0, -30.0,  14.0, -22.0,  12.0, -18.0,  -4.0,   2.0,   3.0]  // f=15 Pre-coil 1
  ]);

  // 10) APPLAUSE — FiM Seated Hoof-Clap! (16 frames = 2 brisk claps, 0.80s)
  // Built directly on top of each base's exact official DHX Dog-Sit base (clapping arms anchored cleanly at seated chest shoulder!)
  // Columns: [dTorsoRot, torsoSy, dNeckW, headW, flnU, flnK, flfU, flfK, dTailR, dWingR, earOff]
  const APPLAUSE_FRAMES = Object.freeze([
    [-2.5, 0.992,  0.5,  1.8,  38.0, -88.0,  46.0, -80.0,  -4.5,   2.5,  -2.0], // f=0  Open apart 1
    [-1.2, 0.997,  0.0, -1.2,  54.0, -68.0,  58.0, -64.0,   0.0,  -2.5,  -5.5], // f=1  Closing in
    [ 2.6, 1.018, -2.0, -5.8,  68.0, -46.0,  65.0, -50.0,   8.0, -11.0, -11.5], // f=2  CLAP #1 IMPACT!
    [ 1.8, 1.010, -1.5, -3.5,  65.0, -52.0,  62.0, -56.0,   9.5,  -8.5,  -9.5], // f=3  Crisp beat hold (head/tail lag)
    [-1.4, 0.998,  0.0,  1.2,  48.0, -76.0,  54.0, -70.0,   4.0,  -1.0,  -3.5], // f=4  Spring apart
    [-3.0, 0.990,  0.9,  2.8,  36.0, -90.0,  44.0, -82.0,  -3.0,   3.5,  -1.5], // f=5  Wide wind-up
    [-2.2, 0.994,  0.4,  0.5,  42.0, -82.0,  48.0, -76.0,  -6.0,   1.0,  -3.0], // f=6  Anticipate
    [-0.4, 1.003, -0.6, -2.4,  58.0, -64.0,  60.0, -60.0,  -3.0,  -4.5,  -7.5], // f=7  Closing fast
    [ 2.8, 1.020, -2.2, -6.2,  70.0, -44.0,  67.0, -48.0,   5.5, -12.0, -12.0], // f=8  CLAP #2 IMPACT!
    [ 2.0, 1.012, -1.6, -3.8,  66.0, -50.0,  63.0, -54.0,  10.0,  -9.0, -10.0], // f=9  Crisp beat hold
    [-1.2, 0.998,  0.0,  1.0,  48.0, -76.0,  54.0, -70.0,   6.0,  -1.5,  -4.0], // f=10 Spring apart
    [-2.8, 0.991,  0.8,  2.5,  37.0, -88.0,  45.0, -80.0,   0.0,   3.0,  -1.5], // f=11 Wide open
    [-2.0, 0.995,  0.4,  1.2,  44.0, -80.0,  50.0, -74.0,  -6.5,   1.5,  -2.5], // f=12 Gentle sway
    [-1.8, 0.996,  0.3,  0.8,  42.0, -82.0,  48.0, -76.0,  -9.0,   1.5,  -2.5], // f=13 Sway hold
    [-2.2, 0.993,  0.5,  1.5,  39.0, -86.0,  46.0, -78.0,  -7.5,   2.0,  -2.0], // f=14 Prepare
    [-2.4, 0.992,  0.5,  1.8,  38.5, -87.0,  46.0, -79.5,  -6.0,   2.0,  -2.0]  // f=15 Loop seam
  ]);

  // =========================================================================
  // GROUND-PARALLEL STANCE HOOF FLATNESS SCHEDULES (0.0 = rigid swing/air,
  // ~0.35 = crisp touch-down/lift-off angle, 1.0 = 100% dead-flat parallel sole!)
  // =========================================================================
  // Walk (24f): FLN planted f=0..13, heel-peel/toe-off f=14..15, swing f=16..21, touch-down f=22..23
  const WALK_FLAT_FLN = Object.freeze([
    1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00,
    1.00, 0.92, 0.50, 0.15, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.45, 0.90
  ]);
  // Walk (24f): HLN planted f=0..4 & f=16..23 (matches DHX hoofRot===0.0), lift f=5..6, swing f=7..14, land f=15
  const WALK_FLAT_HLN = Object.freeze([
    1.00, 1.00, 1.00, 1.00, 1.00, 0.50, 0.15, 0.00, 0.00, 0.00, 0.00, 0.00,
    0.00, 0.00, 0.00, 0.35, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00
  ]);
  // Trot (16f): FLN strike f=1, flat stance f=2..4, toe-off f=5 (FLF = +8f mirror)
  const TROT_FLAT_FLN = Object.freeze([
    0.00, 0.35, 1.00, 1.00, 1.00, 0.35, 0.00, 0.00,
    0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00
  ]);
  // Trot (16f): HLF strike f=3, flat stance f=4..5, toe-off f=6 (HLN = +8f mirror)
  const TROT_FLAT_HLF = Object.freeze([
    0.00, 0.00, 0.00, 0.40, 1.00, 1.00, 0.30, 0.00,
    0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00
  ]);
  // Gallop (8f): Brief grounded sole plant on weight-bearing contact frames only
  const GALLOP_FLAT_FLN = Object.freeze([0.00, 0.00, 0.00, 0.25, 1.00, 0.30, 0.00, 0.00]);
  const GALLOP_FLAT_FLF = Object.freeze([0.00, 0.25, 1.00, 0.30, 0.00, 0.00, 0.00, 0.00]);
  const GALLOP_FLAT_HLN = Object.freeze([0.85, 0.35, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00]);
  const GALLOP_FLAT_HLF = Object.freeze([0.00, 0.00, 0.00, 0.00, 0.00, 0.30, 1.00, 0.00]);
  // Hop (20f): Grounded crouch f=0..2 -> takeoff f=3 -> air f=4..14 -> front touchdown f=15 -> absorb f=16..19
  const HOP_FLAT_FL = Object.freeze([
    1.00, 1.00, 1.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00,
    0.00, 0.00, 0.00, 0.00, 0.00, 0.35, 1.00, 1.00, 1.00, 1.00
  ]);
  const HOP_FLAT_HL = Object.freeze([
    1.00, 1.00, 1.00, 0.35, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00,
    0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.40, 1.00, 1.00, 1.00
  ]);
  // Boop (20f): FLN lifts at f=2..16; FLF/HLN/HLF stay 1.00 planted throughout
  const BOOP_FLAT_FLN = Object.freeze([
    1.00, 1.00, 0.35, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00,
    0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.35, 1.00, 1.00, 1.00
  ]);
  // Kiss (20f): FLN curls shyly at f=2..15; FLF/HLN/HLF stay 1.00 planted throughout
  const KISS_FLAT_FLN = Object.freeze([
    1.00, 1.00, 0.35, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00,
    0.00, 0.00, 0.00, 0.00, 0.00, 0.40, 1.00, 1.00, 1.00, 1.00
  ]);
  // Dance (16f): FLN prances on Beat 1 (f=1..6), planted on Beat 2 (f=7..15); FLF = +8f mirror
  const DANCE_FLAT_FLN = Object.freeze([
    1.00, 0.30, 0.00, 0.00, 0.45, 0.00, 0.35, 1.00,
    1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00
  ]);
  const DANCE_FLAT_HL = Object.freeze([
    1.00, 0.85, 0.45, 0.75, 1.00, 0.85, 0.90, 1.00,
    1.00, 0.85, 0.45, 0.75, 1.00, 0.85, 0.90, 1.00
  ]);
  // Dance Party (16f): Grounded coil/catch f=0, 5, 7, 8, 13, 15; airborne mini-rear hops f=2..3, 10..11
  const PARTY_FLAT_FLN = Object.freeze([
    1.00, 0.00, 0.00, 0.00, 0.25, 1.00, 0.00, 1.00,
    1.00, 0.30, 0.00, 0.00, 0.25, 1.00, 0.85, 1.00
  ]);
  const PARTY_FLAT_HLN = Object.freeze([
    1.00, 0.35, 0.00, 0.00, 0.30, 1.00, 0.35, 1.00,
    1.00, 0.30, 0.00, 0.00, 0.30, 1.00, 0.85, 1.00
  ]);

  function identity() {
    return [1, 0, 0, 1, 0, 0];
  }

  function multiply(m1, m2) {
    return [
      m1[0] * m2[0] + m1[2] * m2[1],
      m1[1] * m2[0] + m1[3] * m2[1],
      m1[0] * m2[2] + m1[2] * m2[3],
      m1[1] * m2[2] + m1[3] * m2[3],
      m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
      m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
    ];
  }

  function translate(tx, ty) {
    return [1, 0, 0, 1, tx || 0, ty || 0];
  }

  function rotate(deg) {
    const rad = deg * DEG_TO_RAD;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return [c, s, -s, c, 0, 0];
  }

  function scale(sx, sy = sx) {
    return [sx, 0, 0, sy, 0, 0];
  }

  function rotateAround(deg, cx, cy) {
    if (Math.abs(deg) < 1e-6) return identity();
    const rad = deg * DEG_TO_RAD;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return [
      c,
      s,
      -s,
      c,
      cx - c * cx + s * cy,
      cy - s * cx - c * cy
    ];
  }

  function scaleAround(sx, sy, cx, cy) {
    if (Math.abs(sx - 1) < 1e-6 && Math.abs(sy - 1) < 1e-6) return identity();
    return [
      sx,
      0,
      0,
      sy,
      cx * (1 - sx),
      cy * (1 - sy)
    ];
  }

  function applyPoint(m, x, y) {
    return [
      m[0] * x + m[2] * y + m[4],
      m[1] * x + m[3] * y + m[5]
    ];
  }

  function isIdentity(m, eps = 1e-5) {
    return (
      Math.abs(m[0] - 1) <= eps &&
      Math.abs(m[1]) <= eps &&
      Math.abs(m[2]) <= eps &&
      Math.abs(m[3] - 1) <= eps &&
      Math.abs(m[4]) <= eps &&
      Math.abs(m[5]) <= eps
    );
  }

  function fmtNum(n) {
    if (Math.abs(n) < 1e-5) return '0';
    return Number(n.toFixed(4)).toString();
  }

  function toSvgMatrix(m) {
    if (!m || isIdentity(m)) return '';
    return `matrix(${fmtNum(m[0])} ${fmtNum(m[1])} ${fmtNum(m[2])} ${fmtNum(m[3])} ${fmtNum(m[4])} ${fmtNum(m[5])})`;
  }

  function nativeToStageMatrix(m, origin, baseScale) {
    if (!m || isIdentity(m)) return identity();
    const ox = origin[0];
    const oy = origin[1];
    const s = baseScale;
    const a = m[0];
    const b = m[1];
    const c = m[2];
    const d = m[3];
    const e = m[4];
    const f = m[5];
    return [
      a,
      b,
      c,
      d,
      ox * (1 - a) - oy * c + s * e,
      -ox * b + oy * (1 - d) + s * f
    ];
  }

  function resolveRigInput(rigOrBase, opts) {
    const isBase = rigOrBase && rigOrBase.rig && typeof rigOrBase.rig === 'object';
    const rig = isBase ? rigOrBase.rig : rigOrBase;
    const origin = (opts && Array.isArray(opts.origin))
      ? opts.origin
      : (isBase ? rigOrBase.origin : (rig && rig.origin)) || [160, 160];
    const baseScale = (opts && Number.isFinite(opts.scale))
      ? opts.scale
      : (isBase ? rigOrBase.scale : (rig && rig.scale)) || 1;
    return { rig, origin, baseScale };
  }

  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (
      (2 * p1) +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3
    );
  }

  function samplePeriodicCycle(frames, u) {
    const n = frames.length;
    const wrapped = ((u % 1) + 1) % 1;
    const pos = wrapped * n;
    const i1 = Math.floor(pos) % n;
    const f = pos - Math.floor(pos);
    const p0 = frames[(i1 - 1 + n) % n];
    const p1 = frames[i1];
    const p2 = frames[(i1 + 1) % n];
    const p3 = frames[(i1 + 2) % n];
    const out = new Array(p1.length);
    for (let k = 0; k < p1.length; k++) {
      out[k] = catmullRom(p0[k], p1[k], p2[k], p3[k], f);
    }
    return out;
  }

  function samplePeriodicLinear(values, u) {
    const n = values.length;
    const wrapped = ((u % 1) + 1) % 1;
    const pos = wrapped * n;
    const i0 = Math.floor(pos) % n;
    const i1 = (i0 + 1) % n;
    const f = pos - Math.floor(pos);
    return values[i0] + (values[i1] - values[i0]) * f;
  }

  // Ground-parallel stance hoof solver:
  // Keeps column 2 (c, d) untouched (preserving exact shaft lean & knee-to-hoof endpoint)
  // and pins knee/hock pivot [px, py] in world space while leveling column 1 (a, b) so the
  // hoof sole sits 100% parallel to groundY when flatness===1.0, angled right at touch-down
  // and lift-off (flatness~0.35), and 100% pure rigid rotation in air/swing (flatness===0.0).
  function applyGroundParallelSole(mRigid, pivot, flatness) {
    if (!mRigid || !pivot || !(flatness > 1e-4)) return mRigid;
    const a = mRigid[0];
    const b = mRigid[1];
    const c = mRigid[2];
    const d = mRigid[3];
    const soleAngle = Math.atan2(b, a);
    const absAngle = Math.abs(soleAngle);
    if (absAngle < 1e-5) return mRigid;
    let eff = flatness > 1 ? 1 : flatness;
    // Safety guard: smoothly fade to pure rigid rotation beyond 40 deg so extreme folds never shear/invert!
    const guardStart = 40 * DEG_TO_RAD;
    const guardEnd = 48 * DEG_TO_RAD;
    if (absAngle >= guardEnd) return mRigid;
    if (absAngle > guardStart) {
      eff *= 1 - smoothstep(guardStart, guardEnd, absAngle);
      if (eff <= 1e-4) return mRigid;
    }
    const sx = Math.hypot(a, b);
    const alpha = soleAngle * (1 - eff);
    const a2 = sx * Math.cos(alpha);
    const b2 = sx * Math.sin(alpha);
    const px = pivot[0];
    const py = pivot[1];
    const kx = a * px + c * py + mRigid[4];
    const ky = b * px + d * py + mRigid[5];
    return [
      a2,
      b2,
      c,
      d,
      kx - (a2 * px + c * py),
      ky - (b2 * px + d * py)
    ];
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function makeLocalTransform(tx, ty, deg, sx, sy, pivot) {
    const px = pivot[0];
    const py = pivot[1];
    let m = identity();
    if (Math.abs(tx) > 1e-6 || Math.abs(ty) > 1e-6) {
      m = multiply(m, translate(tx, ty));
    }
    if (Math.abs(deg) > 1e-6) {
      m = multiply(m, rotateAround(deg, px, py));
    }
    if (Math.abs(sx - 1) > 1e-6 || Math.abs(sy - 1) > 1e-6) {
      m = multiply(m, scaleAround(sx, sy, px, py));
    }
    return m;
  }

  function bboxLowestY(m, bb) {
    if (!m || !bb) return -Infinity;
    const [x0, y0, x1, y1] = bb;
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5;
    const pts = [
      [x0, y1], [mx, y1], [x1, y1],
      [x0, my], [x1, my],
      [x0, y0], [mx, y0], [x1, y0]
    ];
    let maxY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const wy = m[1] * pts[i][0] + m[3] * pts[i][1] + m[5];
      if (wy > maxY) maxY = wy;
    }
    return maxY;
  }

  // =========================================================================
  // PER-BASE ANALYTICAL CALIBRATION SOLVER (Cached in WeakMap, runs once/base!)
  // Computes exact standing limb geometry, perspective far-leg ground offsets,
  // 1:1 Official DHX Dog-Sit solution, and 1:1 Grounded FiM Curled-Loaf Lie
  // solution across ALL 9 BASES (mare, stallion, draft, filly, child-colt,
  // teen-mare, teen-stallion, baby-pear, baby-mac)!
  // =========================================================================
  const BASE_CALIB_CACHE = new WeakMap();

  function computeBaseCalibration(rig) {
    if (BASE_CALIB_CACHE.has(rig)) return BASE_CALIB_CACHE.get(rig);

    const bones = rig.bones;
    const bbs = rig.bboxes || {};
    const groundY = Number.isFinite(rig.groundY) ? rig.groundY : 150;

    const pT = bones.torso.pivot;
    const pFLNU = (bones.frontLegNearUpper || bones.frontLegNear).pivot;
    const pFLNL = (bones.frontLegNearLower || bones.frontLegNear).pivot;
    const pFLFU = (bones.frontLegFarUpper || bones.frontLegFar).pivot;
    const pFLFL = (bones.frontLegFarLower || bones.frontLegFar).pivot;
    const pHLNU = (bones.hindLegNearUpper || bones.hindLegNear).pivot;
    const pHLNL = (bones.hindLegNearLower || bones.hindLegNear).pivot;
    const pHLFU = (bones.hindLegFarUpper || bones.hindLegFar).pivot;
    const pHLFL = (bones.hindLegFarLower || bones.hindLegFar).pivot;

    const bbT = bbs.torso || [-70, -10, 40, 64];
    const bbFLNU = bbs['frontleg-near-upper'];
    const bbFLNL = bbs['frontleg-near-lower'];
    const bbFLFU = bbs['frontleg-far-upper'];
    const bbFLFL = bbs['frontleg-far-lower'];
    const bbHLNU = bbs['hindleg-near-upper'];
    const bbHLNL = bbs['hindleg-near-lower'];
    const bbHLFU = bbs['hindleg-far-upper'];
    const bbHLFL = bbs['hindleg-far-lower'];

    const legUnit = Math.max(24, groundY - pFLNU[1]);
    const mareLegRatio = legUnit / 101.96;
    const torsoSpan = Math.max(18, pHLNU[0] - pFLNU[0]);
    const mareTorsoRatio = torsoSpan / 56.5;

    // 2.5D perspective ground plane offsets for far legs (far hooves naturally stand ~6-12px higher!)
    const flNearRestY = bbFLNL ? bbFLNL[3] : groundY;
    const flFarRestY = bbFLFL ? bbFLFL[3] : groundY;
    const hlNearRestY = bbHLNL ? bbHLNL[3] : groundY;
    const hlFarRestY = bbHLFL ? bbHLFL[3] : groundY;
    const flFarGroundOffset = clamp(groundY - flFarRestY, 0, legUnit * 0.20);
    const hlFarGroundOffset = clamp(groundY - hlFarRestY, 0, legUnit * 0.20);

    // Exact standing rest angle of each hind lower shin (0 = straight down, + = forward, - = backward)
    const hlNearHoofX = bbHLNL ? (bbHLNL[0] + bbHLNL[2]) * 0.5 : pHLNL[0] + 10;
    const hlNearRestL = Math.atan2(-(hlNearHoofX - pHLNL[0]), hlNearRestY - pHLNL[1]) * RAD_TO_DEG;
    const hlFarHoofX = bbHLFL ? (bbHLFL[0] + bbHLFL[2]) * 0.5 : pHLFL[0] + 10;
    const hlFarRestL = Math.atan2(-(hlFarHoofX - pHLFL[0]), hlFarRestY - pHLFL[1]) * RAD_TO_DEG;

    const hlNearRestU = Math.atan2(-(pHLNL[0] - pHLNU[0]), pHLNL[1] - pHLNU[1]) * RAD_TO_DEG;
    const hlFarRestU = Math.atan2(-(pHLFL[0] - pHLFU[0]), pHLFL[1] - pHLFU[1]) * RAD_TO_DEG;

    // -----------------------------------------------------------------------
    // 1) ANALYTICAL 1:1 OFFICIAL DHX DOG-SIT SOLUTION (713_C29 YAP@136 / PP@290)
    //    - Matches YAP@136 exact anatomy: hind hock sits RIGHT UNDER THE RUMP
    //      (thigh +14..+24 deg, hock folds forward +72..+82 deg so lower shin
    //      lies flat forward along groundY & stops cleanly RIGHT BESIDE/BEHIND
    //      the straight vertical front hooves — ZERO ski-toe poking ahead!)
    //    - Adapts torsoRot gently for short-legged babies (baby-pear/baby-mac)
    //      so ALL 9 bases hit FL=0.0px, HL=0.0px, rump grounded with minimal
    //      shoulder shift (keeping Bomber Jacket & Full Suit 100% locked!)
    //    - Tail lifts cleanly above groundY (world -15 deg) so long curly/rainbow
    //      tails sweep gracefully along groundY without sinking underground!
    // -----------------------------------------------------------------------
    const sitHlnTargetWorld = 91.0;
    const sitHlfTargetWorld = 90.0;
    const sitHlnTotal = sitHlnTargetWorld - hlNearRestL;
    const sitHlfTotal = sitHlfTargetWorld - hlFarRestL;

    // Place hock cleanly under the seated rump (like YAP@136 where thigh sits at rear & hock bends ~+75 deg!)
    // Compensate slightly for each base's standing hind thigh angle so every base puts hock directly under rump!
    const sitHlnU = clamp(16.0 - (hlNearRestU + 14.0) * 0.45, 10.0, 26.0);
    const sitHlnH = sitHlnTotal - sitHlnU;
    const sitHlfU = clamp(sitHlnU - 4.0, 6.0, 22.0);
    const sitHlfH = sitHlfTotal - sitHlfU;

    // Pick optimal sitTorsoRot in [40..56] so straight front hooves naturally match seated hind-shin Y!
    // (Tall adult/teen bases naturally settle around 50..54 deg; stubby babies settle around 40..44 deg!)
    let sitTorsoRot = 52.0;
    let bestSitRotErr = Infinity;
    for (let deg = 40; deg <= 56; deg += 1) {
      const mT = rotateAround(deg, pT[0], pT[1]);
      const mFL0 = multiply(mT, rotateAround(-deg, pFLNU[0], pFLNU[1]));
      const yFL = bboxLowestY(mFL0, bbFLNL);
      const mHLU = multiply(mT, rotateAround(sitHlnU - deg, pHLNU[0], pHLNU[1]));
      const mHLL = multiply(mHLU, rotateAround(sitHlnH, pHLNL[0], pHLNL[1]));
      const ySeat = Math.max(bboxLowestY(mHLL, bbHLNL), bboxLowestY(mHLU, bbHLNU));
      // Target a small natural shoulder-in-chest tuck (~ -0.06 * legUnit) matching official DHX!
      const neededTy = ySeat - yFL;
      const err = Math.abs(neededTy + legUnit * 0.06) * 2.0 + Math.abs(deg - 51.0) * 0.45;
      if (err < bestSitRotErr) {
        bestSitRotErr = err;
        sitTorsoRot = deg;
      }
    }

    const mSitTorso = rotateAround(sitTorsoRot, pT[0], pT[1]);
    const mSitHLNU = multiply(mSitTorso, rotateAround(sitHlnU - sitTorsoRot, pHLNU[0], pHLNU[1]));
    const mSitHLNL = multiply(mSitHLNU, rotateAround(sitHlnH, pHLNL[0], pHLNL[1]));
    const sitSeatY = Math.max(bboxLowestY(mSitHLNL, bbHLNL), bboxLowestY(mSitHLNU, bbHLNU));

    const mSitFLNU0 = multiply(mSitTorso, rotateAround(-sitTorsoRot, pFLNU[0], pFLNU[1]));
    const sitFLNearY0 = bboxLowestY(mSitFLNU0, bbFLNL);
    const rawSitFlnTy = sitSeatY - sitFLNearY0;
    // Allow generous downward/upward fine trim so even stubby baby foals hit 0.0px FL gap!
    const sitFlnTy = clamp(rawSitFlnTy, -legUnit * 0.22, legUnit * 0.26);
    const sitFlnTx = torsoSpan * 0.06;

    const mSitFLFU0 = multiply(mSitTorso, rotateAround(-1.2 - sitTorsoRot, pFLFU[0], pFLFU[1]));
    const sitFLFarY0 = bboxLowestY(mSitFLFU0, bbFLFL);
    const sitFlfTargetY = sitSeatY - flFarGroundOffset * 0.30;
    const sitFlfTy = clamp(sitFlfTargetY - sitFLFarY0, -legUnit * 0.22, legUnit * 0.26);
    const sitFlfTx = torsoSpan * 0.05;

    // Close any remaining 1-2px difference between front hooves & hind shin symmetrically
    const sitResidual = (sitFLNearY0 + sitFlnTy) - sitSeatY;
    const sitHlnTy = clamp(sitResidual, -legUnit * 0.14, legUnit * 0.12);
    const sitHlfTy = sitHlnTy;

    const sitSolution = {
      torsoRot: sitTorsoRot,
      flnTx: sitFlnTx,
      flnTy: sitFlnTy,
      flfTx: sitFlfTx,
      flfTy: sitFlfTy,
      hlnTx: torsoSpan * 0.04,
      hlnTy: sitHlnTy,
      hlfTx: torsoSpan * 0.04,
      hlfTy: sitHlfTy,
      hlnU: sitHlnU,
      hlnH: sitHlnH,
      hlfU: sitHlfU,
      hlfH: sitHlfH,
      neckTy: -legUnit * 0.04,
      tailRot: -(sitTorsoRot + 24.0)
    };

    // -----------------------------------------------------------------------
    // 2) ANALYTICAL 1:1 GROUNDED FiM CURLED-LOAF LIE SOLUTION (v2.4 AJ_sitting)
    //    - Torso belly & rump sit 100% FLUSH on groundY (0-2px across ALL 9 bases,
    //      including big-fetlocked draft Bright Mac!)
    //    - BOTH front legs curled softly into a cozy loaf cushion under chest
    //      (near +100/-156 tucked snug, far +84/-134 peeking softly curled ahead —
    //      ZERO stiff wooden plank sticking out AND ZERO crab-claw hover!)
    //    - Hind thighs angle moderately forward (+34..+46 deg) with hock folded
    //      cleanly forward (+50..+62 deg -> +93 deg horizontal along groundY) so
    //      the hind hoof tucks snugly under the belly without colliding with front knees!
    //    - Tail sweeps cleanly at/above groundY (-34 deg) without sinking under floor!
    // -----------------------------------------------------------------------
    const lieTorsoRot = 2.0;
    const mLieTorso = rotateAround(lieTorsoRot, pT[0], pT[1]);
    const lieBellyY = bboxLowestY(mLieTorso, bbT);

    // Near front leg: tight cozy loaf curl flat under chest (lowerWorld = -64 deg!)
    const lieFlnU = 98.0;
    const lieFlnK = -162.0;
    const mLieFLNU0 = multiply(mLieTorso, rotateAround(lieFlnU - lieTorsoRot, pFLNU[0], pFLNU[1]));
    const mLieFLNL0 = multiply(mLieFLNU0, rotateAround(lieFlnK, pFLNL[0], pFLNL[1]));
    const lieFLNearLow0 = Math.max(bboxLowestY(mLieFLNU0, bbFLNU), bboxLowestY(mLieFLNL0, bbFLNL));
    // Allow sufficient scapula ribcage-sink (up to -0.44*legUnit for draft fetlocks!) so belly is ALWAYS 0-2px flush!
    const lieFlnTy = clamp((lieBellyY + legUnit * 0.01) - lieFLNearLow0, -legUnit * 0.44, legUnit * 0.06);
    const lieFlnTx = torsoSpan * 0.08;

    // Far front leg: softly curled loaf cushion peeking neatly ahead of near knee (matching v2.4 AJ_sitting!)
    const lieFlfU = 94.0;
    const lieFlfK = -158.0;
    const mLieFLFU0 = multiply(mLieTorso, rotateAround(lieFlfU - lieTorsoRot, pFLFU[0], pFLFU[1]));
    const mLieFLFL0 = multiply(mLieFLFU0, rotateAround(lieFlfK, pFLFL[0], pFLFL[1]));
    const lieFLFarLow0 = Math.max(bboxLowestY(mLieFLFU0, bbFLFU), bboxLowestY(mLieFLFL0, bbFLFL));
    const lieFlfTy = clamp((lieBellyY + legUnit * 0.005) - lieFLFarLow0, -legUnit * 0.44, legUnit * 0.12);
    const lieFlfTx = torsoSpan * 0.02;

    // Hind near & far legs: cozy flank tuck, shin flat horizontally forward underneath belly (never poking past front knees!)
    const lieHlnTargetWorld = 93.0;
    const lieHlfTargetWorld = 92.0;
    const lieHlnU = clamp(42.0 - (hlNearRestU + 14.0) * 0.40, 32.0, 50.0);
    const lieHlnH = (lieHlnTargetWorld - hlNearRestL) - lieHlnU;
    const lieHlfU = clamp(lieHlnU - 4.0, 28.0, 46.0);
    const lieHlfH = (lieHlfTargetWorld - hlFarRestL) - lieHlfU;

    const mLieHLNU0 = multiply(mLieTorso, rotateAround(lieHlnU - lieTorsoRot, pHLNU[0], pHLNU[1]));
    const mLieHLNL0 = multiply(mLieHLNU0, rotateAround(lieHlnH, pHLNL[0], pHLNL[1]));
    const lieHLNearLow0 = Math.max(bboxLowestY(mLieHLNU0, bbHLNU), bboxLowestY(mLieHLNL0, bbHLNL));
    const lieHlnTy = clamp((lieBellyY + legUnit * 0.01) - lieHLNearLow0, -legUnit * 0.38, legUnit * 0.05);
    const lieHlnTx = torsoSpan * 0.03;

    const mLieHLFU0 = multiply(mLieTorso, rotateAround(lieHlfU - lieTorsoRot, pHLFU[0], pHLFU[1]));
    const mLieHLFL0 = multiply(mLieHLFU0, rotateAround(lieHlfH, pHLFL[0], pHLFL[1]));
    const lieHLFarLow0 = Math.max(bboxLowestY(mLieHLFU0, bbHLFU), bboxLowestY(mLieHLFL0, bbHLFL));
    const lieHlfTy = clamp((lieBellyY + legUnit * 0.005) - lieHLFarLow0, -legUnit * 0.38, legUnit * 0.06);
    const lieHlfTx = torsoSpan * 0.02;

    const lieSolution = {
      torsoRot: lieTorsoRot,
      flnTx: lieFlnTx,
      flnTy: lieFlnTy,
      flnU: lieFlnU,
      flnK: lieFlnK,
      flfTx: lieFlfTx,
      flfTy: lieFlfTy,
      flfU: lieFlfU,
      flfK: lieFlfK,
      hlnTx: lieHlnTx,
      hlnTy: lieHlnTy,
      hlnU: lieHlnU,
      hlnH: lieHlnH,
      hlfTx: lieHlfTx,
      hlfTy: lieHlfTy,
      hlfU: lieHlfU,
      hlfH: lieHlfH,
      neckTy: legUnit * 0.035,
      tailRot: -38.0
    };

    const calib = {
      groundY,
      legUnit,
      mareLegRatio,
      torsoSpan,
      mareTorsoRatio,
      flFarGroundOffset,
      hlFarGroundOffset,
      sit: sitSolution,
      lie: lieSolution
    };
    BASE_CALIB_CACHE.set(rig, calib);
    return calib;
  }

  function evaluateTalkPhase(timeSec, enabled) {
    if (!enabled) return 'default';
    const t = Number.isFinite(timeSec) && timeSec >= 0 ? timeSec : 0;
    const step = Math.floor(t * 5.6 + 0.18 * Math.sin(t * 3.1));
    const idx = ((step % TALK_PATTERN.length) + TALK_PATTERN.length) % TALK_PATTERN.length;
    return TALK_PATTERN[idx];
  }

  function evaluateExpression(exprName, timeSec = 0) {
    const id = (typeof exprName === 'string' && Object.hasOwn(EXPRESSIONS, exprName)) ? exprName : 'normal';
    const t = Number.isFinite(timeSec) ? timeSec : 0;
    const base = {
      id,
      eyeMode: 'open',
      mouthMood: null,
      headTiltOffset: 0,
      earPose: null,
      earAngleOffset: 0,
      autoZzz: false,
      animated: false
    };
    if (id === 'normal') return base;
    if (id === 'calm') {
      return { ...base, eyeMode: 'calm', mouthMood: null, earPose: 'relaxed', earAngleOffset: 0 };
    }
    if (id === 'happy') {
      return { ...base, eyeMode: 'open', mouthMood: 'happy', earPose: null, earAngleOffset: -2.5 };
    }
    if (id === 'laugh') {
      return {
        ...base,
        eyeMode: 'squint',
        mouthMood: 'happy',
        headTiltOffset: -2.0 + 2.8 * Math.sin(t * 14.0),
        earPose: null,
        earAngleOffset: -2.8 + 1.0 * Math.sin(t * 14.0),
        animated: true
      };
    }
    if (id === 'sleep') {
      return {
        ...base,
        eyeMode: 'closed',
        mouthMood: 'default',
        headTiltOffset: 6.0 + 1.6 * Math.sin(t * 1.8),
        earPose: 'droop',
        earAngleOffset: 0,
        autoZzz: true,
        animated: true
      };
    }
    if (id === 'angry') {
      return {
        ...base,
        eyeMode: 'angry',
        mouthMood: 'pout',
        headTiltOffset: -2.5,
        earPose: 'pinned',
        earAngleOffset: 0
      };
    }
    if (id === 'sad') {
      return {
        ...base,
        eyeMode: 'sad',
        mouthMood: 'sad-open',
        headTiltOffset: 5.0,
        earPose: 'droop',
        earAngleOffset: 0
      };
    }
    if (id === 'surprised') {
      return {
        ...base,
        eyeMode: 'wide',
        mouthMood: 'open',
        headTiltOffset: -3.0,
        earPose: 'perked',
        earAngleOffset: 0
      };
    }
    if (id === 'wink') {
      return {
        ...base,
        eyeMode: 'wink-near',
        mouthMood: 'happy',
        headTiltOffset: -2.5,
        earPose: null,
        earAngleOffset: -2.5
      };
    }
    if (id === 'silly_wink') {
      return {
        ...base,
        eyeMode: 'wink-near',
        mouthMood: 'blep',
        headTiltOffset: -4.5,
        earPose: null,
        earAngleOffset: -3.5
      };
    }
    if (id === 'sneeze') {
      const dur = 2.2;
      const u = ((t % dur) + dur) % dur / dur;
      if (u < 0.46) {
        const k = smoothstep(0.0, 0.44, u);
        return {
          ...base,
          eyeMode: k > 0.35 ? 'squint' : 'open',
          mouthMood: k > 0.25 ? 'open' : 'default',
          headTiltOffset: -10.5 * k,
          earPose: 'pinned',
          earAngleOffset: 0,
          animated: true
        };
      }
      if (u < 0.64) {
        const k = Math.sin(((u - 0.46) / 0.18) * Math.PI);
        return {
          ...base,
          eyeMode: 'squint',
          mouthMood: 'open',
          headTiltOffset: 14.0 * k - 3.0 * (1 - k),
          earPose: 'pinned',
          earAngleOffset: 0,
          animated: true
        };
      }
      const k = 1 - smoothstep(0.64, 0.96, u);
      return {
        ...base,
        eyeMode: k > 0.45 ? 'squint' : 'open',
        mouthMood: k > 0.3 ? 'pout' : 'default',
        headTiltOffset: 2.5 * k,
        earPose: 'pinned',
        earAngleOffset: 0,
        animated: true
      };
    }
    if (id === 'yawn') {
      const dur = 2.6;
      const u = ((t % dur) + dur) % dur / dur;
      if (u < 0.22) {
        const k = smoothstep(0.0, 0.22, u);
        return {
          ...base,
          eyeMode: k > 0.5 ? 'squint' : 'calm',
          mouthMood: k > 0.35 ? 'open' : 'default',
          headTiltOffset: -4.5 * k,
          earPose: 'relaxed',
          earAngleOffset: 0,
          animated: true
        };
      }
      if (u < 0.72) {
        const mid = Math.sin(((u - 0.22) / 0.50) * Math.PI);
        return {
          ...base,
          eyeMode: 'closed',
          mouthMood: 'open',
          headTiltOffset: -4.5 - 4.5 * mid,
          earPose: 'relaxed',
          earAngleOffset: 0,
          animated: true
        };
      }
      const k = 1 - smoothstep(0.72, 0.98, u);
      return {
        ...base,
        eyeMode: k > 0.35 ? 'calm' : 'open',
        mouthMood: k > 0.5 ? 'open' : 'default',
        headTiltOffset: -3.5 * k,
        earPose: 'relaxed',
        earAngleOffset: 0,
        animated: true
      };
    }
    if (id === 'chew') {
      const step = Math.floor((((t * 4.4) % 4) + 4) % 4);
      const mood = step === 1 ? 'pout' : step === 2 ? 'open' : step === 3 ? 'pout' : 'default';
      return {
        ...base,
        eyeMode: 'open',
        mouthMood: mood,
        headTiltOffset: 1.5 * Math.sin(t * 13.8),
        earPose: null,
        earAngleOffset: -1.5 + 2.0 * Math.sin(t * 6.9),
        animated: true
      };
    }
    return base;
  }

  // Perspective-aware ground contact sampler:
  // When perspectiveFar is true (locomotion & standing poses), far legs are evaluated
  // relative to their own 2.5D far ground plane so alternate steps never dip the body 10px!
  function sampleLowestY(matrices, rig, includeBodyAndUppers, calib, perspectiveFar) {
    const bboxes = rig.bboxes || {};
    let maxY = -Infinity;
    const flFarOff = perspectiveFar && calib ? calib.flFarGroundOffset : 0;
    const hlFarOff = perspectiveFar && calib ? calib.hlFarGroundOffset : 0;

    const checks = [
      ['frontLegNearLower', 'frontleg-near-lower', 0],
      ['frontLegFarLower', 'frontleg-far-lower', flFarOff],
      ['hindLegNearLower', 'hindleg-near-lower', 0],
      ['hindLegFarLower', 'hindleg-far-lower', hlFarOff]
    ];
    if (includeBodyAndUppers) {
      checks.push(
        ['torso', 'torso', 0],
        ['frontLegNearUpper', 'frontleg-near-upper', 0],
        ['frontLegFarUpper', 'frontleg-far-upper', flFarOff * 0.35],
        ['hindLegNearUpper', 'hindleg-near-upper', 0],
        ['hindLegFarUpper', 'hindleg-far-upper', hlFarOff * 0.35]
      );
    }
    for (let i = 0; i < checks.length; i++) {
      const [boneKey, bboxKey, farOff] = checks[i];
      const m = matrices[boneKey];
      const bb = bboxes[bboxKey];
      if (!m || !bb) continue;
      const y = bboxLowestY(m, bb) + farOff;
      if (y > maxY) maxY = y;
    }
    return maxY;
  }

  function evaluatePose(rigOrBase, clipName, timeSec = 0, opts = {}) {
    const { rig, origin, baseScale } = resolveRigInput(rigOrBase, opts);
    const clipId = (typeof clipName === 'string' && Object.hasOwn(CLIPS, clipName)) ? clipName : 'static';
    const talk = Boolean(opts && opts.talk);
    const talkPhase = evaluateTalkPhase(timeSec, talk);
    const t = Number.isFinite(timeSec) ? timeSec : 0;
    const baseExpr = evaluateExpression(opts && opts.expression, t);

    if (!rig || !rig.bones || (clipId === 'static' && Math.abs(baseExpr.headTiltOffset) < 1e-5)) {
      const nativeMatrices = {};
      const stageMatrices = {};
      for (const name of BONE_NAMES) {
        nativeMatrices[name] = identity();
        stageMatrices[name] = identity();
      }
      return {
        clip: clipId,
        time: t,
        isStatic: clipId === 'static',
        shadowOpacity: 1,
        talkPhase,
        talkOpen: talkPhase !== 'default',
        wingFlapFrame: null,
        wingFlapActive: false,
        poseMouthHint: null,
        earMotionOffset: 0,
        earAngleOffset: baseExpr.earAngleOffset,
        expressionEffect: baseExpr,
        poseLimbMode: 'stand',
        hiddenBones: HIDDEN_BONES_STAND,
        poseLimbNativeMatrices: {},
        poseLimbMatrices: {},
        nativeMatrices,
        stageMatrices
      };
    }

    const calib = computeBaseCalibration(rig);
    const bones = rig.bones;
    const groundY = calib.groundY;
    const legUnit = calib.legUnit;
    const mareLegRatio = calib.mareLegRatio;
    const stageToNative = 1 / Math.max(0.25, baseScale);
    const shadowBox = rig.bboxes && rig.bboxes.shadow;
    const shadowCx = shadowBox ? (shadowBox[0] + shadowBox[2]) * 0.5 : bones.torso.pivot[0];
    const shadowCy = shadowBox ? (shadowBox[1] + shadowBox[3]) * 0.5 : groundY;

    const clip = CLIPS[clipId];
    const u = clip.duration > 0 ? (((t % clip.duration) + clip.duration) % clip.duration) / clip.duration : 0;
    const phase = u * TAU;

    function shiftWorld(m, wx, wy) {
      if (Math.abs(wx) < 1e-6 && Math.abs(wy) < 1e-6) return m;
      return [m[0], m[1], m[2], m[3], m[4] + wx, m[5] + wy];
    }

    // OFFICIAL DHX FOLDED-LIMB POSE-SWAP PATH (sit, applause, lie)
    const poseCalib = rig.poseCalibration;
    if (
      poseCalib && (
        ((clipId === 'sit' || clipId === 'applause') && poseCalib.sit) ||
        (clipId === 'lie' && poseCalib.lie)
      )
    ) {
      const isLie = clipId === 'lie';
      const isApplause = clipId === 'applause';
      const P = isLie ? poseCalib.lie : poseCalib.sit;
      const poseLimbMode = isLie ? 'lie' : 'sit';
      const hiddenBones = isLie ? HIDDEN_BONES_LIE : HIDDEN_BONES_SIT;

      const pT = bones.torso.pivot;
      const pN = bones.neck.pivot;
      const pH = bones.head.pivot;
      const pFLNU = (bones.frontLegNearUpper || bones.frontLegNear).pivot;
      const pFLNL = (bones.frontLegNearLower || bones.frontLegNear).pivot;
      const pFLFU = (bones.frontLegFarUpper || bones.frontLegFar).pivot;
      const pFLFL = (bones.frontLegFarLower || bones.frontLegFar).pivot;
      const pTail = bones.tail.pivot;
      const pWing = bones.wing.pivot;
      const pWingBack = (bones.wingBack || bones.wing).pivot;
      const pCM = bones.cutieMark.pivot;
      const pSh = bones.shadow.pivot;

      let breathSy = 1;
      let torsoRotEff = P.torso.rot;
      let neckWorldEff = P.neck.worldRot;
      let headWorldEff = P.head.worldRot;
      let tailWorldDelta = 0;
      let wingLocalDelta = 0;
      let wingBackLocalDelta = 0;
      let shadowBreathSx = 1;
      let poseEarOffsetSwap = 0;
      let clapFrame = null;

      if (isApplause) {
        clapFrame = samplePeriodicCycle(APPLAUSE_FRAMES, u);
        breathSy = clapFrame[1];
        torsoRotEff = P.torso.rot + clapFrame[0] * 0.65;
        neckWorldEff = P.neck.worldRot + clapFrame[2];
        headWorldEff = P.head.worldRot + clapFrame[3];
        tailWorldDelta = clapFrame[8] * 0.7;
        wingLocalDelta = clapFrame[9];
        wingBackLocalDelta = clapFrame[9] * 0.8;
        poseEarOffsetSwap = clamp(clapFrame[10] * 0.28, -4, 4);
      } else {
        const s = Math.sin(phase);
        const s2 = Math.sin(phase - (isLie ? 0.55 : 0.6));
        const s3 = Math.sin(phase - (isLie ? 0.95 : 1.0));
        breathSy = 1 + 0.008 * s;
        neckWorldEff = P.neck.worldRot + 0.65 * s2;
        headWorldEff = P.head.worldRot + (isLie ? 1.1 : 1.2) * s3;
        tailWorldDelta = -(isLie ? 2.2 : 2.6) * s3;
        wingLocalDelta = (isLie ? 1.6 : 1.8) * s2;
        wingBackLocalDelta = (isLie ? 1.3 : 1.4) * s3;
        shadowBreathSx = 1 - (isLie ? 0.008 : 0.01) * s;
        poseEarOffsetSwap = clamp((isLie ? 1.5 : 1.8) * s2, -4, 4);
      }

      headWorldEff += baseExpr.headTiltOffset;

      const mBreath = scaleAround(1, breathSy, pT[0], groundY);
      const mTorsoRest = shiftWorld(rotateAround(torsoRotEff, pT[0], pT[1]), P.torso.tx, P.torso.ty);
      const mTorso = multiply(mBreath, mTorsoRest);
      const mNeck = shiftWorld(
        multiply(mTorso, rotateAround(neckWorldEff - torsoRotEff, pN[0], pN[1])),
        P.neck.tx, P.neck.ty
      );
      const mHead = multiply(mNeck, rotateAround(headWorldEff - neckWorldEff, pH[0], pH[1]));

      const mTail = shiftWorld(
        multiply(
          mTorso,
          multiply(
            rotateAround(P.tail.worldRot - torsoRotEff + tailWorldDelta, pTail[0], pTail[1]),
            scaleAround(P.tail.sx, P.tail.sy, pTail[0], pTail[1])
          )
        ),
        P.tail.tx, P.tail.ty
      );
      const mWing = multiply(mTorso, rotateAround(P.wing.localRot + wingLocalDelta, pWing[0], pWing[1]));
      const mWingBack = multiply(mTorso, rotateAround(P.wing.localRot * 0.85 + wingBackLocalDelta, pWingBack[0], pWingBack[1]));
      const mCutieRest = multiply(
        translate(P.cutieMark.pos[0] - pCM[0], P.cutieMark.pos[1] - pCM[1]),
        multiply(
          rotateAround(P.cutieMark.rot, pCM[0], pCM[1]),
          scaleAround(P.cutieMark.sx, P.cutieMark.sy, pCM[0], pCM[1])
        )
      );
      const mCutie = multiply(mBreath, mCutieRest);
      const mShadow = multiply(
        translate(P.shadow.tx, 0),
        scaleAround(P.shadow.sx * shadowBreathSx, 1, pSh[0], pSh[1])
      );

      let mFLNU = identity();
      let mFLNL = identity();
      let mFLFU = identity();
      let mFLFL = identity();
      if (!isLie) {
        if (isApplause) {
          const flnLegLen = (rig.bboxes?.['frontleg-near-lower']?.[3] ?? groundY) - pFLNU[1];
          const flfLegLen = (rig.bboxes?.['frontleg-far-lower']?.[3] ?? groundY) - pFLFU[1];
          const appFlnTx = P.frontLegNear.tx * 0.35;
          const appFlnTy = (P.frontLegNear.ty - Math.max(0, 1.0 - P.frontLegNear.sy) * flnLegLen) * 0.72;
          const appFlfTx = P.frontLegFar.tx * 0.35;
          const appFlfTy = (P.frontLegFar.ty - Math.max(0, 1.0 - P.frontLegFar.sy) * flfLegLen) * 0.72;
          mFLNU = shiftWorld(
            multiply(mTorso, rotateAround(clapFrame[4] - torsoRotEff, pFLNU[0], pFLNU[1])),
            appFlnTx, appFlnTy
          );
          mFLNL = multiply(mFLNU, rotateAround(Math.min(0, clapFrame[5]), pFLNL[0], pFLNL[1]));
          mFLFU = shiftWorld(
            multiply(mTorso, rotateAround(clapFrame[6] - torsoRotEff, pFLFU[0], pFLFU[1])),
            appFlfTx, appFlfTy
          );
          mFLFL = multiply(mFLFU, rotateAround(Math.min(0, clapFrame[7]), pFLFL[0], pFLFL[1]));
        } else {
          const mFLNRest = shiftWorld(
            multiply(
              mTorsoRest,
              multiply(
                rotateAround(P.frontLegNear.worldRot - P.torso.rot, pFLNU[0], pFLNU[1]),
                scaleAround(1, P.frontLegNear.sy, pFLNU[0], pFLNU[1])
              )
            ),
            P.frontLegNear.tx, P.frontLegNear.ty
          );
          const mFLFRest = shiftWorld(
            multiply(
              mTorsoRest,
              multiply(
                rotateAround(P.frontLegFar.worldRot - P.torso.rot, pFLFU[0], pFLFU[1]),
                scaleAround(1, P.frontLegFar.sy, pFLFU[0], pFLFU[1])
              )
            ),
            P.frontLegFar.tx, P.frontLegFar.ty
          );
          mFLNU = multiply(mBreath, mFLNRest);
          mFLNL = applyGroundParallelSole(mFLNU, pFLNL, 1.0);
          mFLFU = multiply(mBreath, mFLFRest);
          mFLFL = applyGroundParallelSole(mFLFU, pFLFL, 1.0);
        }
      }

      const nativeMatrices = {
        shadow: mShadow,
        torso: mTorso,
        neck: mNeck,
        head: mHead,
        frontLegNearUpper: mFLNU,
        frontLegNearLower: mFLNL,
        frontLegFarUpper: mFLFU,
        frontLegFarLower: mFLFL,
        hindLegNearUpper: identity(),
        hindLegNearLower: identity(),
        hindLegFarUpper: identity(),
        hindLegFarLower: identity(),
        tail: mTail,
        wing: mWing,
        wingBack: mWingBack,
        cutieMark: mCutie
      };

      const stageMatrices = {};
      for (const name of BONE_NAMES) {
        stageMatrices[name] = nativeToStageMatrix(nativeMatrices[name], origin, baseScale);
      }

      const poseLimbNativeMatrices = {};
      const poseLimbMatrices = {};
      const limbKeys = isLie
        ? ['frontLegNearLie', 'frontLegFarLie', 'hindLegNearLie', 'hindLegFarLie']
        : ['hindLegNearSit', 'hindLegFarSit'];
      for (const lk of limbKeys) {
        const pv = P[lk]?.pivot || [pT[0], groundY];
        const mLimb = scaleAround(1, breathSy, pv[0], pv[1]);
        poseLimbNativeMatrices[lk] = mLimb;
        poseLimbMatrices[lk] = nativeToStageMatrix(mLimb, origin, baseScale);
      }

      const totalEarAngleOffset = baseExpr.earAngleOffset + poseEarOffsetSwap;
      const expressionEffect = poseEarOffsetSwap !== 0
        ? { ...baseExpr, earAngleOffset: totalEarAngleOffset }
        : baseExpr;

      return {
        clip: clipId,
        time: t,
        isStatic: false,
        shadowOpacity: 1,
        talkPhase,
        talkOpen: talkPhase !== 'default',
        wingFlapFrame: null,
        wingFlapActive: false,
        poseMouthHint: null,
        earMotionOffset: poseEarOffsetSwap,
        earAngleOffset: totalEarAngleOffset,
        expressionEffect,
        poseLimbMode,
        hiddenBones,
        poseLimbNativeMatrices,
        poseLimbMatrices,
        nativeMatrices,
        stageMatrices
      };
    }

    let torsoTx = 0;
    let torsoTy = 0;
    let torsoRot = 0;
    let torsoSx = 1;
    let torsoSy = 1;

    let neckTx = 0;
    let neckTy = 0;
    let neckWorldRot = 0;
    let headWorldRot = 0;

    let flnTx = 0;
    let flnTy = 0;
    let flnUpper = 0;
    let flnKnee = 0;

    let flfTx = 0;
    let flfTy = 0;
    let flfUpper = 0;
    let flfKnee = 0;

    let hlnTx = 0;
    let hlnTy = 0;
    let hlnUpper = 0;
    let hlnHock = 0;

    let hlfTx = 0;
    let hlfTy = 0;
    let hlfUpper = 0;
    let hlfHock = 0;

    let flnFlat = 0;
    let flfFlat = 0;
    let hlnFlat = 0;
    let hlfFlat = 0;

    let tailRot = 0;
    let wingRot = 0;
    let wingSy = 1;
    let wingBackRot = 0;
    let wingBackSy = 1;
    let wingFlapFrame = null;

    let shadowTx = 0;
    let shadowSx = 1;
    let shadowSy = 1;
    let shadowOpacity = 1;

    let groundMode = 'clamp'; // 'clamp' | 'snap' | 'free'
    let includeBodyInGround = false;
    let perspectiveFarGround = true;
    let poseEarOffset = 0;
    let poseMouthHint = null;

    if (clipId === 'static') {
      groundMode = 'free';
    } else if (clipId === 'idle') {
      // Alive, organic FiM idle: soft chest breath, subtle head/neck drift, ear micro-perk, gentle tail sway
      const s = Math.sin(phase);
      const s2 = Math.sin(phase - 0.65);
      const s3 = Math.sin(phase - 1.05);
      torsoTy = -0.014 * legUnit * (0.5 + 0.5 * s);
      torsoSy = 1 + 0.008 * s;
      torsoRot = -0.75 * s;
      neckWorldRot = 0.45 * s2;
      headWorldRot = 1.6 * s3;
      tailRot = -2.5 - 4.4 * Math.sin(phase - 0.85);
      wingRot = 2.2 * s2;
      wingBackRot = 1.6 * s3;
      const twitchEnv = Math.pow(Math.max(0, Math.sin(phase * 0.5 - 0.8)), 16);
      poseEarOffset = 3.6 * twitchEnv * Math.sin(phase * 12);
      flnFlat = 1;
      flfFlat = 1;
      hlnFlat = 1;
      hlfFlat = 1;
      shadowSx = 1 - 0.014 * (0.5 + 0.5 * s);
      groundMode = 'clamp';
    } else if (clipId === 'walk') {
      // TRUE 1:1 24-frame Official DHX Pwalk (MLP713_303 walker2~RD_Pwalk_Character_side @ 24fps)
      const f = samplePeriodicCycle(WALK_FRAMES, u);
      torsoRot = f[0];
      torsoTy = f[1] * mareLegRatio;
      neckWorldRot = f[2];
      // Broadcast head stabilization: stays nearly level with delicate 2-beat walking bob
      headWorldRot = f[3] + 1.1 * Math.sin(2 * phase - 0.75);
      flnUpper = f[4];
      flnKnee = Math.min(0, f[5]);
      flfUpper = f[6];
      flfKnee = Math.min(0, f[7]);
      hlnUpper = f[8];
      hlnHock = f[9];
      hlfUpper = f[10];
      hlfHock = f[11];
      flnFlat = samplePeriodicLinear(WALK_FLAT_FLN, u);
      flfFlat = samplePeriodicLinear(WALK_FLAT_FLN, u + 0.5);
      hlnFlat = samplePeriodicLinear(WALK_FLAT_HLN, u);
      hlfFlat = samplePeriodicLinear(WALK_FLAT_HLN, u + 0.5);
      tailRot = -4.0 + f[12] * 2.0 - 2.8 * Math.sin(phase - 0.85);
      wingRot = -2.0 + 3.0 * Math.sin(2 * phase - 0.45);
      wingBackRot = -1.5 + 2.4 * Math.sin(2 * phase - 0.7);
      poseEarOffset = 2.2 * Math.sin(2 * phase - 0.9);
      const bounce = 0.5 - 0.5 * Math.cos(2 * phase);
      shadowSx = 1 - 0.025 * bounce;
      groundMode = 'snap';
      perspectiveFarGround = true;
    } else if (clipId === 'trot') {
      // TRUE 1:1 16-frame Official DHX Starlight Ptrot (mlp710_001 ~STL2_Ptrot_Character_side_trot @ 24fps)
      const f = samplePeriodicCycle(TROT_FRAMES, u);
      torsoRot = f[0];
      // Offset dy by -5.0 so strike frames (dy=+8.8) plant solidly on groundY while suspension frames (dy=-8.9) float crisply!
      torsoTy = (f[1] - 5.0) * mareLegRatio;
      neckWorldRot = f[2] * 1.6 - 1.4 * Math.sin(2 * phase - 0.5);
      headWorldRot = f[3] * 1.5 + 1.8 * Math.sin(2 * phase - 0.95);
      flnUpper = f[4];
      flnKnee = Math.min(0, f[5]);
      flfUpper = f[6];
      flfKnee = Math.min(0, f[7]);
      hlnUpper = f[8];
      hlnHock = f[9];
      hlfUpper = f[10];
      hlfHock = f[11];
      flnFlat = samplePeriodicLinear(TROT_FLAT_FLN, u);
      flfFlat = samplePeriodicLinear(TROT_FLAT_FLN, u + 0.5);
      hlfFlat = samplePeriodicLinear(TROT_FLAT_HLF, u);
      hlnFlat = samplePeriodicLinear(TROT_FLAT_HLF, u + 0.5);
      tailRot = f[12] * 1.1;
      wingRot = -5.5 + 8.5 * Math.sin(2 * phase - 0.45);
      wingBackRot = -3.8 + 6.8 * Math.sin(2 * phase - 0.7);
      poseEarOffset = -0.8 + 2.8 * Math.sin(2 * phase - 1.05);
      const susp = clamp((-f[1] + 2.0) / 11.0, 0, 1);
      shadowSx = 1 - 0.13 * susp;
      shadowOpacity = 1 - 0.12 * susp;
      groundMode = 'clamp';
      perspectiveFarGround = true;
    } else if (clipId === 'gallop') {
      // TRUE 1:1 8-frame Official DHX Rotary Gallop (MLP713_217 ~YAP_siderun_Character)
      const f = samplePeriodicCycle(GALLOP_FRAMES, u);
      const susp = 0.5 + 0.5 * Math.sin(phase - 0.25);
      torsoRot = f[0] * 1.25;
      torsoTx = -0.025 * legUnit * Math.cos(phase);
      // True mid-air suspension during gathered spring (f=6..7) & extended reach (f=2..3)
      torsoTy = (f[1] - 11.5 * susp) * mareLegRatio;
      neckWorldRot = f[2] * 0.95 - 5.5;
      headWorldRot = f[3] * 0.85 + 0.5;
      flnUpper = f[4];
      flnKnee = clamp(f[5], -122, 0);
      flfUpper = f[6];
      flfKnee = clamp(f[7], -122, 0);
      hlnUpper = f[8];
      hlnHock = f[9];
      hlfUpper = f[10];
      hlfHock = f[11];
      flnFlat = samplePeriodicLinear(GALLOP_FLAT_FLN, u);
      flfFlat = samplePeriodicLinear(GALLOP_FLAT_FLF, u);
      hlnFlat = samplePeriodicLinear(GALLOP_FLAT_HLN, u);
      hlfFlat = samplePeriodicLinear(GALLOP_FLAT_HLF, u);
      tailRot = f[12] - 4.0 * Math.sin(phase - 0.95);
      wingRot = -11.0 + 13.0 * Math.sin(phase - 0.35);
      wingBackRot = -8.5 + 10.5 * Math.sin(phase - 0.6);
      poseEarOffset = 1.2 + 2.6 * Math.sin(phase - 0.85);
      shadowTx = torsoTx * 0.6;
      shadowSx = 1 - 0.20 * susp;
      shadowOpacity = 1 - 0.18 * susp;
      groundMode = 'clamp';
      perspectiveFarGround = true;
    } else if (clipId === 'fly') {
      // TRUE 1:1 8-frame FiM Flight (v2.4 FlyCycle_RD + 607_C04 RDWB_Wing_side 8-sprite flap sync)
      const f = samplePeriodicCycle(FLY_FRAMES, u);
      const hoverStagePx = clamp(legUnit * baseScale * 0.36, 14, 21);
      torsoRot = f[0];
      torsoTy = -hoverStagePx * stageToNative + f[1] * mareLegRatio * 1.35;
      neckWorldRot = f[2];
      headWorldRot = f[3];
      flnUpper = f[4];
      flnKnee = Math.min(0, f[5]);
      flfUpper = f[6];
      flfKnee = Math.min(0, f[7]);
      hlnUpper = f[8];
      hlnHock = f[9];
      hlfUpper = f[10];
      hlfHock = f[11];
      tailRot = f[12];
      poseEarOffset = f[13];

      // Exact 8-frame wing flap sync (body lift peak at f=4..5 lags downstroke f=2..3 by 1.5 frames!)
      const idx8 = Math.floor(u * 8) % 8;
      wingFlapFrame = WING_FLAP_8F_SEQ[idx8];

      // Smooth root wing oscillation fallback for insect/bat/mechanical wings
      wingRot = -8 + 34 * Math.sin(phase - 0.4);
      wingSy = 0.84 + 0.16 * Math.cos(phase - 0.4);
      wingBackRot = -12 + 30 * Math.sin(phase - 0.7);
      wingBackSy = 0.86 + 0.14 * Math.cos(phase - 0.7);

      const liftRatio = clamp((-f[1]) / 5.0, -1, 1);
      shadowSx = 0.60 - 0.045 * liftRatio;
      shadowSy = 0.80;
      shadowOpacity = 0.64 - 0.06 * liftRatio;
      groundMode = 'free';
    } else if (clipId === 'hop') {
      // TRUE 1:1 20-frame Official PinkieJump2 Hop (crouch -> +24 deg launch -> apex -> reach -> absorb)
      const f = samplePeriodicCycle(HOP_FRAMES, u);
      const liftNorm = clamp(f[1], 0, 1.05);
      const crouchNorm = clamp(f[2], 0, 1.05);
      const peakStagePx = clamp(legUnit * baseScale * 0.48, 16, 26);

      torsoRot = f[0];
      torsoTy = (-peakStagePx * liftNorm) * stageToNative + 0.065 * legUnit * crouchNorm;
      torsoSy = 1 - 0.06 * crouchNorm + 0.035 * Math.min(1, liftNorm * 1.5);
      torsoSx = 1 + 0.04 * crouchNorm - 0.022 * Math.min(1, liftNorm * 1.5);
      neckWorldRot = f[3];
      headWorldRot = f[4];
      flnUpper = f[5];
      flnKnee = Math.min(0, f[6]);
      flfUpper = f[7];
      flfKnee = Math.min(0, f[8]);
      hlnUpper = f[9];
      hlnHock = f[10];
      hlfUpper = f[11];
      hlfHock = f[12];
      tailRot = f[13];
      poseEarOffset = f[14] * 0.28;
      flnFlat = samplePeriodicLinear(HOP_FLAT_FL, u);
      flfFlat = flnFlat;
      hlnFlat = samplePeriodicLinear(HOP_FLAT_HL, u);
      hlfFlat = hlnFlat;

      if (liftNorm > 0.18) {
        const airU = clamp((u - 0.18) / 0.56, 0, 0.9999);
        wingFlapFrame = WING_FLAP_8F_SEQ[Math.floor(airU * 8)];
      }
      wingRot = -26.0 * liftNorm + 5.0 * crouchNorm;
      wingBackRot = -20.0 * liftNorm + 4.0 * crouchNorm;

      shadowSx = (1 - 0.38 * liftNorm) + 0.055 * crouchNorm;
      shadowSy = 1 - 0.15 * liftNorm;
      shadowOpacity = 1 - 0.34 * liftNorm;
      groundMode = liftNorm > 0.03 ? 'free' : 'snap';
      perspectiveFarGround = true;
    } else if (clipId === 'sit') {
      // TRUE 1:1 Official DHX Dog-Sit (713_C29 YAP@136 & ksuh19 PP@290), analytically solved per base!
      const S = calib.sit;
      const s = Math.sin(phase);
      const s2 = Math.sin(phase - 0.6);
      const s3 = Math.sin(phase - 1.0);

      torsoRot = S.torsoRot + 0.75 * s;
      torsoSy = 1 + 0.006 * s;
      neckTy = S.neckTy;
      neckWorldRot = 8.5 + 0.6 * s2;
      headWorldRot = 1.2 + 1.2 * s3;

      flnTx = S.flnTx;
      flnTy = S.flnTy;
      flnUpper = 0.0;
      flnKnee = 0.0;

      flfTx = S.flfTx;
      flfTy = S.flfTy;
      flfUpper = -1.2;
      flfKnee = 0.0;
      flnFlat = 1;
      flfFlat = 1;

      hlnTx = S.hlnTx;
      hlnTy = S.hlnTy;
      hlnUpper = S.hlnU;
      hlnHock = S.hlnH;

      hlfTx = S.hlfTx;
      hlfTy = S.hlfTy;
      hlfUpper = S.hlfU;
      hlfHock = S.hlfH;

      tailRot = S.tailRot - 3.0 * s3;
      wingRot = -28.0 + 2.0 * s2;
      wingBackRot = -24.0 + 1.6 * s3;
      poseEarOffset = 1.8 * s2;
      shadowSx = 0.88;
      groundMode = 'snap';
      includeBodyInGround = true;
      perspectiveFarGround = false;
    } else if (clipId === 'lie') {
      // TRUE 1:1 Grounded FiM Curled-Loaf Lie (v2.4 AJ_sitting), analytically solved per base — ZERO air gap!
      const L = calib.lie;
      const s = Math.sin(phase);
      const s2 = Math.sin(phase - 0.55);
      const s3 = Math.sin(phase - 0.95);

      torsoRot = L.torsoRot + 0.55 * s;
      torsoSy = 1 + 0.009 * s;
      neckTy = L.neckTy;
      neckWorldRot = -2.5 + 0.7 * s2;
      headWorldRot = 2.0 + 1.1 * s3;

      flnTx = L.flnTx;
      flnTy = L.flnTy;
      flnUpper = L.flnU;
      flnKnee = L.flnK;

      flfTx = L.flfTx;
      flfTy = L.flfTy;
      flfUpper = L.flfU;
      flfKnee = L.flfK;

      hlnTx = L.hlnTx;
      hlnTy = L.hlnTy;
      hlnUpper = L.hlnU;
      hlnHock = L.hlnH;

      hlfTx = L.hlfTx;
      hlfTy = L.hlfTy;
      hlfUpper = L.hlfU;
      hlfHock = L.hlfH;

      tailRot = L.tailRot - 2.4 * s3;
      wingRot = -3.0 + 1.8 * s2;
      wingBackRot = -2.0 + 1.4 * s3;
      poseEarOffset = 4.0 + 1.5 * s2;
      shadowSx = 1.06;
      groundMode = 'snap';
      includeBodyInGround = true;
      perspectiveFarGround = false;
    } else if (clipId === 'boop') {
      // Expressive FiM Brohoof! (20-frame anticipation -> high bent knee -> crisp double-tap -> curved retract)
      const f = samplePeriodicCycle(BOOP_FRAMES, u);
      torsoRot = f[0];
      torsoTx = f[1] * legUnit;
      torsoTy = f[2] * legUnit;
      torsoSy = f[3];
      torsoSx = 2 - f[3] * 0.5 - 0.5; // gentle volume preservation
      neckWorldRot = f[4];
      headWorldRot = f[5];
      flnUpper = f[6];
      flnKnee = Math.min(0, f[7]);
      flfUpper = f[8];
      flfKnee = Math.min(0, f[9]);
      hlnUpper = f[10];
      hlnHock = f[11];
      hlfUpper = f[12];
      hlfHock = f[13];
      tailRot = f[14];
      wingRot = f[15];
      wingBackRot = f[15] * 0.78;
      poseEarOffset = f[16] * 0.28;
      flnFlat = samplePeriodicLinear(BOOP_FLAT_FLN, u);
      flfFlat = 1;
      hlnFlat = 1;
      hlfFlat = 1;
      shadowTx = torsoTx * 0.55;
      shadowSx = 0.97;
      groundMode = 'snap';
      perspectiveFarGround = true;
    } else if (clipId === 'kiss') {
      // Sweet Shy FiM Lean with Iconic Lifted Bent Front Hoof & Joyful Tail Swish! (20-frame)
      const f = samplePeriodicCycle(KISS_FRAMES, u);
      torsoRot = f[0];
      torsoTx = f[1] * legUnit;
      torsoTy = f[2] * legUnit;
      torsoSy = f[3];
      neckWorldRot = f[4];
      headWorldRot = f[5];
      flnUpper = f[6];
      flnKnee = Math.min(0, f[7]);
      flfUpper = f[8];
      flfKnee = Math.min(0, f[9]);
      hlnUpper = f[10];
      hlnHock = f[11];
      hlfUpper = f[12];
      hlfHock = f[13];
      tailRot = f[14];
      wingRot = f[15];
      wingBackRot = f[15] * 0.78;
      poseEarOffset = f[16] * 0.28;
      flnFlat = samplePeriodicLinear(KISS_FLAT_FLN, u);
      flfFlat = 1;
      hlnFlat = 1;
      hlfFlat = 1;
      if (u >= 0.22 && u <= 0.62) poseMouthHint = 'pout';
      shadowTx = torsoTx * 0.5;
      shadowSx = 0.99;
      groundMode = 'snap';
      perspectiveFarGround = true;
    } else if (clipId === 'dance') {
      // Ponyville / Pinkie Pie Double-Bounce Beat Groove! (16-frame 2-beat loop)
      const f = samplePeriodicCycle(DANCE_FRAMES, u);
      torsoRot = f[0];
      torsoTx = f[1] * legUnit;
      torsoTy = f[2] * legUnit;
      torsoSy = f[3];
      torsoSx = 1 + (1 - f[3]) * 0.55;
      neckWorldRot = f[4];
      headWorldRot = f[5];
      flnUpper = f[6];
      flnKnee = Math.min(0, f[7]);
      flfUpper = f[8];
      flfKnee = Math.min(0, f[9]);
      hlnUpper = f[10];
      hlnHock = f[11];
      hlfUpper = f[12];
      hlfHock = f[13];
      tailRot = f[14];
      wingRot = f[15];
      wingBackRot = f[15] * 0.8;
      poseEarOffset = f[16] * 0.28;
      flnFlat = samplePeriodicLinear(DANCE_FLAT_FLN, u);
      flfFlat = samplePeriodicLinear(DANCE_FLAT_FLN, u + 0.5);
      hlnFlat = samplePeriodicLinear(DANCE_FLAT_HL, u);
      hlfFlat = hlnFlat;
      const up = clamp(-f[2] / 0.07, 0, 1);
      shadowTx = torsoTx * 0.5;
      shadowSx = 1 - 0.07 * up + 0.03 * clamp(f[2] / 0.03, 0, 1);
      groundMode = 'clamp';
      perspectiveFarGround = true;
    } else if (clipId === 'dance_party') {
      // "Smile Song" / Party Cannon Celebration Prance! (16-frame high-energy loop + wing flutter!)
      const f = samplePeriodicCycle(PARTY_FRAMES, u);
      torsoRot = f[0];
      torsoTx = f[1] * legUnit;
      torsoTy = f[2] * legUnit;
      torsoSy = f[3];
      torsoSx = 1 + (1 - f[3]) * 0.55;
      neckWorldRot = f[4];
      headWorldRot = f[5];
      flnUpper = f[6];
      flnKnee = Math.min(0, f[7]);
      flfUpper = f[8];
      flfKnee = Math.min(0, f[9]);
      hlnUpper = f[10];
      hlnHock = f[11];
      hlfUpper = f[12];
      hlfHock = f[13];
      tailRot = f[14];
      wingRot = f[15];
      wingBackRot = f[15] * 0.8;
      poseEarOffset = f[16] * 0.28;
      flnFlat = samplePeriodicLinear(PARTY_FLAT_FLN, u);
      flfFlat = samplePeriodicLinear(PARTY_FLAT_FLN, u + 0.5);
      hlnFlat = samplePeriodicLinear(PARTY_FLAT_HLN, u);
      hlfFlat = samplePeriodicLinear(PARTY_FLAT_HLN, u + 0.5);

      const hop = clamp(-f[2] / 0.16, 0, 1);
      if (hop > 0.28) {
        const wIdx = Math.floor(u * 32) % WING_FLAP_8F_SEQ.length;
        wingFlapFrame = WING_FLAP_8F_SEQ[wIdx];
      }
      shadowTx = torsoTx * 0.5;
      shadowSx = 1 - 0.20 * hop + 0.04 * clamp(f[2] / 0.04, 0, 1);
      shadowOpacity = 1 - 0.18 * hop;
      groundMode = 'clamp';
      perspectiveFarGround = true;
    } else if (clipId === 'applause') {
      // FiM Seated Hoof-Clap built directly on our 1:1 analytical Dog-Sit base across ALL 9 bases!
      const S = calib.sit;
      const f = samplePeriodicCycle(APPLAUSE_FRAMES, u);

      torsoRot = (S.torsoRot - 1.5) + f[0];
      torsoSy = f[1];
      neckTy = S.neckTy;
      neckWorldRot = 8.0 + f[2];
      headWorldRot = f[3];

      flnTx = S.flnTx * 0.85;
      flnTy = S.flnTy * 0.75;
      flnUpper = f[4];
      flnKnee = Math.min(0, f[5]);

      flfTx = S.flfTx * 0.85;
      flfTy = S.flfTy * 0.75;
      flfUpper = f[6];
      flfKnee = Math.min(0, f[7]);

      hlnTx = S.hlnTx;
      hlnTy = S.hlnTy;
      hlnUpper = S.hlnU;
      hlnHock = S.hlnH;

      hlfTx = S.hlfTx;
      hlfTy = S.hlfTy;
      hlfUpper = S.hlfU;
      hlfHock = S.hlfH;

      tailRot = S.tailRot + f[8];
      wingRot = -26.0 + f[9];
      wingBackRot = -22.0 + f[9] * 0.8;
      poseEarOffset = f[10] * 0.28;
      shadowSx = 0.88;
      groundMode = 'snap';
      includeBodyInGround = true;
      perspectiveFarGround = false;
    }

    // Stack live expression head tilt cleanly on top of ANY pose
    headWorldRot += baseExpr.headTiltOffset;

    // Cap secondary animation ear bounce to a subtle natural +-4 deg so clips never wrench ears off skull
    poseEarOffset = clamp(poseEarOffset, -4, 4);

    // Combine expression & secondary motion ear bounce cleanly (no double-adding!)
    const totalEarAngleOffset = baseExpr.earAngleOffset + poseEarOffset;
    const expressionEffect = poseEarOffset !== 0
      ? { ...baseExpr, earAngleOffset: totalEarAngleOffset }
      : baseExpr;

    const pTorso = bones.torso.pivot;
    const pNeck = bones.neck.pivot;
    const pHead = bones.head.pivot;
    const pFLNU = (bones.frontLegNearUpper || bones.frontLegNear).pivot;
    const pFLNL = (bones.frontLegNearLower || bones.frontLegNear).pivot;
    const pFLFU = (bones.frontLegFarUpper || bones.frontLegFar).pivot;
    const pFLFL = (bones.frontLegFarLower || bones.frontLegFar).pivot;
    const pHLNU = (bones.hindLegNearUpper || bones.hindLegNear).pivot;
    const pHLNL = (bones.hindLegNearLower || bones.hindLegNear).pivot;
    const pHLFU = (bones.hindLegFarUpper || bones.hindLegFar).pivot;
    const pHLFL = (bones.hindLegFarLower || bones.hindLegFar).pivot;
    const pTail = bones.tail.pivot;
    const pWing = bones.wing.pivot;
    const pWingBack = (bones.wingBack || bones.wing).pivot;

    function assemble(extraTorsoTy) {
      const mTorso = makeLocalTransform(torsoTx, torsoTy + extraTorsoTy, torsoRot, torsoSx, torsoSy, pTorso);
      const mNeck = shiftWorld(multiply(mTorso, rotateAround(neckWorldRot - torsoRot, pNeck[0], pNeck[1])), neckTx, neckTy);
      const mHead = multiply(mNeck, rotateAround(headWorldRot - neckWorldRot, pHead[0], pHead[1]));

      const mFLNU = shiftWorld(multiply(mTorso, rotateAround(flnUpper - torsoRot, pFLNU[0], pFLNU[1])), flnTx, flnTy);
      const mFLNL = applyGroundParallelSole(multiply(mFLNU, rotateAround(flnKnee, pFLNL[0], pFLNL[1])), pFLNL, flnFlat);
      const mFLFU = shiftWorld(multiply(mTorso, rotateAround(flfUpper - torsoRot, pFLFU[0], pFLFU[1])), flfTx, flfTy);
      const mFLFL = applyGroundParallelSole(multiply(mFLFU, rotateAround(flfKnee, pFLFL[0], pFLFL[1])), pFLFL, flfFlat);

      const mHLNU = shiftWorld(multiply(mTorso, rotateAround(hlnUpper - torsoRot, pHLNU[0], pHLNU[1])), hlnTx, hlnTy);
      const mHLNL = applyGroundParallelSole(multiply(mHLNU, rotateAround(hlnHock, pHLNL[0], pHLNL[1])), pHLNL, hlnFlat);
      const mHLFU = shiftWorld(multiply(mTorso, rotateAround(hlfUpper - torsoRot, pHLFU[0], pHLFU[1])), hlfTx, hlfTy);
      const mHLFL = applyGroundParallelSole(multiply(mHLFU, rotateAround(hlfHock, pHLFL[0], pHLFL[1])), pHLFL, hlfFlat);

      const mTail = multiply(mTorso, rotateAround(tailRot, pTail[0], pTail[1]));
      const mWing = multiply(mTorso, makeLocalTransform(0, 0, wingRot, 1, wingSy, pWing));
      const mWingBack = multiply(mTorso, makeLocalTransform(0, 0, wingBackRot, 1, wingBackSy, pWingBack));
      const mShadow = multiply(translate(shadowTx, 0), scaleAround(shadowSx, shadowSy, shadowCx, shadowCy));
      const mCutie = rig.cutieParent === 'torso' ? mTorso : mHLNU;

      return {
        shadow: mShadow,
        torso: mTorso,
        neck: mNeck,
        head: mHead,
        frontLegNearUpper: mFLNU,
        frontLegNearLower: mFLNL,
        frontLegFarUpper: mFLFU,
        frontLegFarLower: mFLFL,
        hindLegNearUpper: mHLNU,
        hindLegNearLower: mHLNL,
        hindLegFarUpper: mHLFU,
        hindLegFarLower: mHLFL,
        tail: mTail,
        wing: mWing,
        wingBack: mWingBack,
        cutieMark: mCutie
      };
    }

    let nativeMatrices = assemble(0);
    if (groundMode === 'snap') {
      const lowY = sampleLowestY(nativeMatrices, rig, includeBodyInGround, calib, perspectiveFarGround);
      if (Number.isFinite(lowY)) {
        nativeMatrices = assemble(groundY - lowY);
      }
    } else if (groundMode === 'clamp') {
      const lowY = sampleLowestY(nativeMatrices, rig, false, calib, perspectiveFarGround);
      if (Number.isFinite(lowY) && lowY > groundY + 0.5) {
        nativeMatrices = assemble(groundY - lowY);
      }
    }

    const stageMatrices = {};
    for (const name of BONE_NAMES) {
      stageMatrices[name] = nativeToStageMatrix(nativeMatrices[name], origin, baseScale);
    }

    return {
      clip: clipId,
      time: t,
      isStatic: clipId === 'static',
      shadowOpacity: clamp(shadowOpacity, 0.25, 1),
      talkPhase,
      talkOpen: talkPhase !== 'default',
      wingFlapFrame,
      wingFlapActive: wingFlapFrame !== null,
      poseMouthHint,
      earMotionOffset: poseEarOffset,
      earAngleOffset: totalEarAngleOffset,
      expressionEffect,
      poseLimbMode: 'stand',
      hiddenBones: HIDDEN_BONES_STAND,
      poseLimbNativeMatrices: {},
      poseLimbMatrices: {},
      nativeMatrices,
      stageMatrices
    };
  }

  window.PonyChatG4RigRuntime = {
    BONE_NAMES,
    CLIPS,
    CLIP_NAMES,
    EXPRESSIONS,
    EXPRESSION_NAMES,
    identity,
    multiply,
    translate,
    rotate,
    scale,
    rotateAround,
    scaleAround,
    applyPoint,
    isIdentity,
    toSvgMatrix,
    nativeToStageMatrix,
    evaluateTalkPhase,
    evaluateExpression,
    evaluatePose
  };
})();
