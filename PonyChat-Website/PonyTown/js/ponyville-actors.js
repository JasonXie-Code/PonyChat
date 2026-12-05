const PonyvilleActors = (function (global) {
  'use strict';

  // =========================================================================
  // PLAYABLE S1–S3 PONYVILLE MAP APPLICATION
  // - Exact 1:1 uniform logical-pixel rendering buffer (ZERO mixels!)
  // - All 27 Certified PonyChat Characters as living, interactive NPCs
  // - Walk 45 px/s (~2.0 min across 5400px), Shift toggles Trot 90 px/s (~1.0 min)
  // - Interactive 216×152 minimap, Season & Time-of-Day controls, Fast-Travel,
  //   Character Switcher (27 Certified + Custom OCs from Pony Creator!)
  // =========================================================================

  const WALK_SPEED = 45;
  const TROT_SPEED = 90;
  const NPC_WALK_SPEED = 32;

  const EXPR_META = {
    normal:     { icon: '😊', label: '表情' },
    happy:      { icon: '😄', label: '开心' },
    laugh:      { icon: '😆', label: '大笑' },
    sleep:      { icon: '😴', label: '睡觉' },
    angry:      { icon: '😠', label: '生气' },
    sad:        { icon: '🥺', label: '委屈' },
    surprised:  { icon: '😲', label: '惊讶' },
    sneeze:     { icon: '🤧', label: '喷嚏', anim: true },
    yawn:       { icon: '🥱', label: '哈欠', anim: true },
    wink:       { icon: '😉', label: '眨眼', anim: true },
    silly_wink: { icon: '😜', label: '吐舌', anim: true },
    chew:       { icon: '😋', label: '咀嚼', anim: true }
  };

  // Hand-crafted 1:1 pixel sprites for mouth-holdable micro-items (col 0 = mouth side)
  const HELD_ITEM_SPRITES = {
    apple: {
      ox: -1, oy: -3,
      pal: {
        o: '#47151f',
        g: '#4ec449',
        s: '#5c3318',
        R: '#e62e3d',
        W: '#ffffff',
        h: '#ff858e',
        d: '#b01a28'
      },
      rows: [
        '..gg...',
        '.osgo..',
        'oRhRRRo',
        'oWRRRdo',
        'oRRRRdo',
        '.oRRdo.',
        '..ooo..'
      ]
    },
    cupcake: {
      ox: -1, oy: -3,
      pal: {
        o: '#471f36',
        C: '#eb2f45',
        L: '#ffe0f2',
        P: '#ff8cc8',
        S: '#db589b',
        G: '#e6a645',
        Y: '#ffe082',
        B: '#b07022'
      },
      rows: [
        '...o...',
        '..oCo..',
        '.oLPPo.',
        'oLPPPSo',
        'oGYGYGo',
        '.oGBGo.',
        '..ooo..'
      ]
    },
    flower: {
      ox: 0, oy: -4,
      pal: {
        o: '#332038',
        P: '#ff8ec7',
        Q: '#ffc4e6',
        R: '#d2a8ff',
        Y: '#ffe45e',
        G: '#4eb84b'
      },
      rows: [
        '....oPo..',
        '...oRYQo.',
        '..oGoPo..',
        '.oGo.o...',
        'oGo......',
        '.o.......'
      ]
    },
    book: {
      ox: -1, oy: -2,
      pal: {
        o: '#2d1c45',
        L: '#a678eb',
        V: '#7d4ec7',
        G: '#ffd859',
        C: '#fff4d2'
      },
      rows: [
        '.ooooo.',
        'oLLVLVo',
        'oLVGVVo',
        'oVVVVVo',
        'oCCCCGo',
        '.ooooo.'
      ]
    },
    quill: {
      ox: 0, oy: -5,
      pal: {
        o: '#243154',
        W: '#ffffff',
        S: '#d6e9ff',
        G: '#f5c742',
        B: '#3b74e6'
      },
      rows: [
        '.....ooo.',
        '....oWWWo',
        '...oWWSSo',
        '..oWGWSo.',
        '.oGSooo..',
        'oBo......',
        '.o.......'
      ]
    }
  };

  function drawHeldItem(pctx, itemId, mx, my, dir, nowT, moving) {
    if (itemId === 'bowling_ball') {
      global.PonyvilleBowlingRender.drawBallSprite(pctx, mx + dir * 4, my + 4);
      return;
    }
    if (itemId === 'lantern') {
      const sway = Math.round(Math.sin(nowT * (moving ? 7.5 : 2.8)) * 1);
      const flick = Math.sin(nowT * 13.5 + mx * 0.17) > 0;
      const cx = mx + dir * 4 + sway;

      // Miniature wrought-iron handle gripped seamlessly in muzzle (continuous on all sway frames!)
      pctx.fillStyle = '#2d313d';
      pctx.fillRect(mx, my, 1, 1);
      pctx.fillRect(mx + dir, my, 1, 1);
      pctx.fillRect(mx + dir * 2, my - 1, 1, 1);
      pctx.fillRect(mx + dir * 3, my - 1, 1, 1);
      pctx.fillRect(mx + dir * 4, my, 1, 1);

      // Soft warm outer glow halo pixels around glass body
      pctx.fillStyle = flick ? 'rgba(255, 220, 122, 0.42)' : 'rgba(255, 198, 92, 0.32)';
      pctx.fillRect(cx - 3, my + 3, 1, 4);
      pctx.fillRect(cx + 3, my + 3, 1, 4);
      pctx.fillRect(cx - 1, my + 8, 3, 1);

      // Wrought-iron top cap & brim
      pctx.fillStyle = '#2d313d';
      pctx.fillRect(cx - 1, my + 1, 3, 1);
      pctx.fillRect(cx - 2, my + 2, 5, 1);
      pctx.fillStyle = '#5e687d';
      pctx.fillRect(cx - 1, my + 2, 2, 1);

      // Iron cage sides & base
      pctx.fillStyle = '#2d313d';
      pctx.fillRect(cx - 2, my + 3, 1, 4);
      pctx.fillRect(cx + 2, my + 3, 1, 4);
      pctx.fillRect(cx - 2, my + 7, 5, 1);

      // Glowing amber glass & warm flickering white-gold core
      pctx.fillStyle = flick ? '#ffca54' : '#f5a938';
      pctx.fillRect(cx - 1, my + 3, 3, 4);
      pctx.fillStyle = '#fff3b0';
      pctx.fillRect(cx, my + 3, 1, 3);
      pctx.fillStyle = '#ffffff';
      pctx.fillRect(cx, flick ? my + 4 : my + 5, 1, 2);
      return;
    }

    const sp = HELD_ITEM_SPRITES[itemId];
    if (!sp) return;
    const rows = sp.rows;
    const pal = sp.pal;
    const ox = sp.ox;
    const oy = sp.oy;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const py = my + oy + r;
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === '.') continue;
        const col = pal[ch];
        if (!col) continue;
        pctx.fillStyle = col;
        pctx.fillRect(mx + (ox + c) * dir, py, 1, 1);
      }
    }
  }

  // =========================================================================
  // PONY ACTOR (Player & 27 Living Certified NPCs)
  // =========================================================================
  class PonyActor {
    constructor(opts) {
      this.id = opts.id;
      this.charId = opts.charId || opts.id;
      this.isPlayer = !!opts.isPlayer;
      this.isRemotePlayer = !!opts.isRemotePlayer;
      this.remoteSessionId = opts.remoteSessionId || null;
      this.accountType = opts.accountType || null;
      this.displayName = opts.displayName || opts.name || '小马';
      this.ponyName = opts.ponyName || '';
      this.isResident = !!opts.isResident;
      this.isStallKeeper = !!opts.isStallKeeper;
      this.assignedStall = opts.assignedStall || null;
      this.stallBounds = opts.stallBounds || null;
      this.homeId = opts.homeId || '';
      this.restHomeId = opts.restHomeId || opts.homeId || '';
      this.homeDoor = opts.homeDoor || null;
      this.daySpot = opts.daySpot || { x: opts.x, y: opts.y };
      this.homeLabel = opts.homeLabel || '';
      this.role = opts.role || '';
      this.wanderRadius = opts.wanderRadius || (opts.isResident ? 54 : 66);
      this.lifeState = opts.lifeState || 'outdoors'; // 'outdoors' | 'going_home' | 'indoors' | 'leaving_home'
      this.commuteRoute = null;
      this.commuteIndex = 0;
      this.commuteSpeed = 40;
      this.commuteStuck = 0;
      this.commuteOnArrive = null;
      this.doorFade = 1.0;
      this._doorFadeDir = 0;
      this._doorFadeDone = null;
      this.name = opts.name || '小马';
      this.enName = opts.enName || '';
      this.greetings = opts.greetings || ['你好呀，欢迎来到小马谷！✨'];
      this._greetingBag = [];
      this._lastGreeting = null;

      this.x = opts.x;
      this.y = opts.y;
      this.homeX = opts.x;
      this.homeY = opts.y;
      this.vx = 0;
      this.vy = 0;
      this.z = 0;
      this.vz = 0;

      this.facingRight = !!opts.facingRight;
      this.headTurn = false;
      this.visualHeadTurn = false;
      this.flying = false;
      this.flyTimer = Math.random() * 10;
      this.magicActive = false;
      this.magicTimer = 0;
      this.magicSparkleAcc = 0;
      this.expr = 'normal'; // 'normal' | 'happy' | 'laugh' | 'sleep' | 'angry' | 'sad' | 'surprised'
      this.overlays = { blush: false, tears: false, cry: false, hearts: false, sleepZzz: false };
      this.ovTimer = 0;
      this.exprAnimTimer = 0;
      this.tempBlushTimer = 0;
      this.activeAction = null; // { pose, timer, dur, total, loop }
      this.posture = 'stand'; // 'stand' | 'sit' | 'lie'
      this.seatLift = 0;
      this.seatLiftStart = 0;
      this.seatLiftTarget = 0;
      this.seatLiftTimer = 0;
      this.seatLiftDuration = 0.14;
      this.seat = null;
      this.seatExit = null;
      this.trotMode = !!this.isPlayer;

      // Silky 1:1 pose transition state machine
      this.poseQueue = [];
      this.poseTransTimer = 0;
      this.headTurnAnimTimer = 0;
      this.hopPreTimer = 0;
      this.landCushionTimer = 0;

      this.animTimer = Math.random() * 6;
      this.blinkTimer = 1.5 + Math.random() * 3.5;
      this.blinkStage = 'open';
      this.earState = (opts.config && (opts.config.earState === 'down' || opts.config.earState === 'half')) ? opts.config.earState : 'up';
      this.earFlickFrame = 0;
      this.earFlickTimer = 0;
      this.earTimer = 3.0 + Math.random() * 5.0;
      this.earFlick = false;
      this.boopTimer = 0;
      this.sleepZTimer = 0.55 + Math.random() * 0.55;
      this.speech = null;
      this.clickTarget = null;
      this.hoofTimer = 0;
      this.heldItem = null;
      this.inShallow = false;
      this.wadeRippleTimer = 0;
      this.rustleTimer = 0;
      this.eyeLookTarget = null; // { x, y } world point the pony is gazing at

      // NPC gentle autonomous behavior
      this.aiState = 'idle';
      this.aiTimer = 1.5 + Math.random() * 4.5;
      this.aiTarget = null;
      this.greetCooldown = 2 + Math.random() * 6;
      this.chatCooldown = 0;
      this.chatHold = 0;

      this.setConfig(opts.config);
    }

    setConfig(cfg) {
      this.config = Object.assign({}, cfg || {});
      this.earState = (this.config.earState === 'down' || this.config.earState === 'half') ? this.config.earState : 'up';
      if (!this.canFly()) this.flying = false;
      // Lazy-create PonyTownExactBank on first draw for off-screen town residents (instant load & low RAM!)
      this.bank = this.isPlayer ? new global.PonyTownExact.PonyTownExactBank(this.config) : null;
    }

    getBank() {
      if (!this.bank) {
        this.bank = new global.PonyTownExact.PonyTownExactBank(this.config);
      }
      return this.bank;
    }

    say(text, duration) {
      if (!text) return;
      this.speech = { text: String(text), timer: duration || 5.0 };
    }

    pickGreeting() {
      const list = Array.isArray(this.greetings) && this.greetings.length
        ? this.greetings
        : ['你好呀，欢迎来到小马谷！✨'];
      if (list.length === 1) {
        this._lastGreeting = list[0];
        return list[0];
      }
      if (!Array.isArray(this._greetingBag) || !this._greetingBag.length) {
        const bag = list.slice();
        for (let i = bag.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = bag[i];
          bag[i] = bag[j];
          bag[j] = tmp;
        }
        if (this._lastGreeting !== null && bag[bag.length - 1] === this._lastGreeting) {
          const swapIdx = Math.floor(Math.random() * (bag.length - 1));
          const tmp = bag[bag.length - 1];
          bag[bag.length - 1] = bag[swapIdx];
          bag[swapIdx] = tmp;
        }
        this._greetingBag = bag;
      }
      const line = this._greetingBag.pop();
      this._lastGreeting = line;
      return line;
    }

    lookAtWorld(wx, wy) {
      if (wx === null || wx === undefined || wy === null || wy === undefined) {
        this.eyeLookTarget = null;
        return;
      }
      this.eyeLookTarget = { x: wx, y: wy };
    }

    setSeatLiftSmooth(targetLift, duration) {
      const next = Number(targetLift) || 0;
      if (Math.abs(next - this.seatLiftTarget) < 0.01 && Math.abs(next - this.seatLift) < 0.01) {
        this.seatLift = next;
        this.seatLiftTarget = next;
        this.seatLiftTimer = 0;
        return;
      }
      this.seatLiftStart = this.seatLift;
      this.seatLiftTarget = next;
      this.seatLiftDuration = duration || 0.14;
      this.seatLiftTimer = this.seatLiftDuration;
    }

    queuePoseSteps(steps) {
      this.poseQueue = (steps || []).map(s => Object.assign({}, s));
      this.poseTransTimer = this.poseQueue.length ? this.poseQueue[0].duration : 0;
    }

    clearPoseQueue() {
      this.poseQueue = [];
      this.poseTransTimer = 0;
    }

    setPostureAnimated(nextPosture, seatLift, fast) {
      const prev = this.posture;
      if ((prev === 'sit' || prev === 'lie') && nextPosture === 'stand') this.releaseSeat();
      if (seatLift !== undefined) {
        this.setSeatLiftSmooth(seatLift, 0.14);
      }
      if (prev === nextPosture) return;
      this.posture = nextPosture;
      this.landCushionTimer = 0;

      let steps = [];
      if (prev === 'stand' && nextPosture === 'sit') {
        steps = [{ pose: 'sit_mid', duration: 0.085 }];
      } else if (prev === 'sit' && nextPosture === 'stand') {
        steps = [{ pose: 'sit_mid', duration: fast ? 0.045 : 0.075 }];
      } else if (prev === 'sit' && nextPosture === 'lie') {
        steps = [{ pose: 'lie_mid', duration: 0.090 }];
      } else if (prev === 'lie' && nextPosture === 'sit') {
        steps = [{ pose: 'lie_mid', duration: 0.085 }];
      } else if (prev === 'stand' && nextPosture === 'lie') {
        steps = [
          { pose: 'sit_mid', duration: 0.070 },
          { pose: 'sit',     duration: 0.070 },
          { pose: 'lie_mid', duration: 0.070 }
        ];
      } else if (prev === 'lie' && nextPosture === 'stand') {
        const d = fast ? 0.045 : 0.060;
        steps = [
          { pose: 'lie_mid', duration: d },
          { pose: 'sit',     duration: d },
          { pose: 'sit_mid', duration: d }
        ];
      }
      if (steps.length) this.queuePoseSteps(steps);
      else this.clearPoseQueue();
    }

    triggerBoopAnim() {
      this.landCushionTimer = 0;
      const meta = global.PonyTownExact && global.PonyTownExact.OFFICIAL_ACTION_META;
      if (meta) {
        const pose = (this.flying && this.canFly()) ? 'boop_fly'
          : (this.posture === 'sit' ? 'boop_sit'
          : (this.posture === 'lie' ? 'boop_lie' : 'boop'));
        const m = meta[pose] || meta.boop;
        const tot = m.activeLen || m.total || 18;
        this.activeAction = { pose, timer: 0, dur: (m.dur || 40) / 1000, total: tot, loop: false };
        this.boopTimer = tot * this.activeAction.dur;
        return;
      }
      this.boopTimer = 0.65;
    }

    playOfficialAction(baseId, fx) {
      const meta = global.PonyTownExact && global.PonyTownExact.OFFICIAL_ACTION_META;
      if (!meta) return null;
      let pose = baseId;
      if (baseId === 'kiss') {
        pose = (this.flying && this.canFly()) ? 'kiss_fly'
          : (this.posture === 'sit' ? 'kiss_sit' : (this.posture === 'lie' ? 'kiss_lie' : 'kiss'));
        this.tempBlushTimer = 1.6;
        if (fx) {
          const m = this.getMuzzleWorldPos();
          fx.addHeart(m.x, m.y - 8, '#f15f9d');
          fx.addHeart(m.x + (m.lookRight ? 6 : -6), m.y - 16, '#ff89ae');
        }
      } else if (baseId === 'dance') {
        pose = (this.flying && this.canFly()) ? 'dance_fly'
          : (this.posture === 'sit' ? 'dance_sit' : (this.posture === 'lie' ? 'dance_lie' : 'dance'));
      } else if (baseId === 'dance_party' || baseId === 'applause') {
        if (this.posture !== 'stand') this.setPostureAnimated('stand', 0, true);
        this.flying = false;
      }
      const m = meta[pose];
      if (!m) return null;
      if (m.loop && this.activeAction && this.activeAction.pose === pose) {
        this.activeAction = null;
        return null;
      }
      this.landCushionTimer = 0;
      this.activeAction = { pose, timer: 0, dur: (m.dur || 40) / 1000, total: m.total || 24, loop: !!m.loop };
      return pose;
    }

    getWingFlyFps() {
      const w = this.config && this.config.wingStyle;
      return (w === 'tiny' || w === 'changeling') ? 25.0 : 16.67;
    }

    hasWings() {
      const cfg = this.config || {};
      const arch = cfg.bodyArchetype;
      if (arch === 'draconequus') return true;
      if (arch === 'baby_dragon') return false;
      if (cfg.wingStyle !== undefined) return cfg.wingStyle !== 'none' && cfg.wingStyle !== '';
      return cfg.species === 'pegasus' || cfg.species === 'alicorn';
    }

    canFly() {
      const cfg = this.config || {};
      // Canon lore (Scootaloo only): winged Pegasus who cannot fly
      if (cfg.cannotFly || cfg.id === 'scootaloo' || this.charId === 'scootaloo') return false;
      return this.hasWings();
    }

    buildTakeoffSteps(fromPosture) {
      const steps = [];
      if (fromPosture === 'lie') {
        steps.push({ pose: 'lie_mid', duration: 0.055, isTakeoff: true });
        steps.push({ pose: 'sit_mid', duration: 0.055, isTakeoff: true });
      } else if (fromPosture === 'sit') {
        steps.push({ pose: 'sit_mid', duration: 0.055, isTakeoff: true });
      }
      steps.push({ pose: 'hop', frameIdx: 0, duration: 0.070, isTakeoff: true });
      steps.push({ pose: 'hop', frameIdx: 1, duration: 0.080, isTakeoff: true, wingFlare: true });
      steps.push({ pose: 'hop', frameIdx: 2, duration: 0.085, isTakeoff: true, wingFlare: true });
      steps.push({ pose: 'fly', frameIdx: 0, duration: 0.070, isTakeoff: true });
      return steps;
    }

    buildLandingSteps(targetPosture) {
      const steps = [
        { pose: 'fly', frameIdx: 9, duration: 0.065, isLanding: true },
        { pose: 'fly', frameIdx: 3, duration: 0.075, isLanding: true },
        { pose: 'hop', frameIdx: 3, duration: 0.085, isLanding: true, wingFlare: true },
        { pose: 'hop', frameIdx: 4, duration: 0.090, isLanding: true }
      ];
      if (targetPosture === 'sit') {
        steps.push({ pose: 'sit_mid', duration: 0.080 });
      } else if (targetPosture === 'lie') {
        steps.push({ pose: 'sit_mid', duration: 0.065 });
        steps.push({ pose: 'sit', duration: 0.065 });
        steps.push({ pose: 'lie_mid', duration: 0.065 });
      }
      return steps;
    }

    setFlyingAnimated(wantFly, fx, nextPosture) {
      const targetFly = !!(wantFly && this.canFly());
      if (targetFly === this.flying) return this.flying;
      this.activeAction = null;
      this.landCushionTimer = 0;
      if (targetFly) {
        const prevPosture = this.posture;
        this.flying = true;
        this.releaseSeat();
        this.posture = 'stand';
        this.setSeatLiftSmooth(0, 0.10);
        this.boopTimer = 0;
        this.flyTimer = 1;
        this.queuePoseSteps(this.buildTakeoffSteps(prevPosture));
        if (fx) {
          fx.addTakeoffPuff(this.x, this.y);
          fx.addSparkles(this.x, this.y - 22, '#ffffff', 5);
        }
      } else {
        this.flying = false;
        const tp = nextPosture || 'stand';
        this.posture = tp;
        this.queuePoseSteps(this.buildLandingSteps(tp));
        if (fx && fx.addTakeoffPuff) {
          fx.addTakeoffPuff(this.x, this.y);
        }
      }
      return this.flying;
    }

    toggleFly(fx) {
      if (!this.canFly()) return false;
      return this.setFlyingAnimated(!this.flying, fx, 'stand');
    }

    setEarState(nextState) {
      this.earState = (nextState === 'down' || nextState === 'half') ? nextState : 'up';
      return this.earState;
    }

    triggerEarFlick() {
      const meta = (global.PonyTownExact && global.PonyTownExact.EAR_FLICK_META) || { frames: 5, dur: 105 };
      this.earFlickFrame = 1;
      this.earFlickTimer = (meta.dur || 105) / 1000;
      this.earFlick = true;
      this.earTimer = 4.2 + Math.random() * 5.0;
    }

    hasHorn() {
      const cfg = this.config || {};
      const arch = cfg.bodyArchetype;
      if (arch === 'baby_dragon' || arch === 'draconequus') return false;
      if (cfg.hornStyle !== undefined) return cfg.hornStyle !== 'none' && cfg.hornStyle !== '';
      return cfg.species === 'unicorn' || cfg.species === 'alicorn';
    }

    toggleMagic(fx) {
      if (!this.hasHorn()) return false;
      this.magicActive = !this.magicActive;
      if (this.magicActive && fx) {
        const m = this.getMuzzleWorldPos();
        fx.addSparkles(m.x, m.y - 10, this.config.magicColor || '#ff69df', 9);
      }
      return this.magicActive;
    }

    triggerHeadTurn() {
      this.headTurn = !this.headTurn;
      this.headTurnAnimTimer = 0.11;
    }

    triggerHop(fx) {
      if (this.z > 0.5 || this.hopPreTimer > 0) return;
      this.releaseSeat();
      this.flying = false;
      this.posture = 'stand';
      this.setSeatLiftSmooth(0, 0.10);
      this.clearPoseQueue();
      this.landCushionTimer = 0;
      this.boopTimer = 0;
      // Crisp 0.055s frame-0 anticipation crouch before exploding upward!
      this.hopPreTimer = 0.055;
      this._pendingHopFx = fx || null;
    }

    releaseSeat() {
      if (this.seat && this.seat.occupiedBy === this) delete this.seat.occupiedBy;
      if (this.seatExit) {
        this.x = this.seatExit.x;
        this.y = this.seatExit.y;
      }
      this.seat = null;
      this.seatExit = null;
    }

    sitOnSeat(world, seat, approach, posture) {
      this.seat = seat;
      seat.occupiedBy = this;
      this.seatExit = world.isBlocked(seat.x, seat.y, this.isPlayer ? 10 : 9) ? approach : null;
      this.x = seat.x;
      this.y = seat.y;
      this.vx = 0;
      this.vy = 0;
      this.inShallow = !this.flying && this.z <= 0.5 && !!(world.isShallowWater && world.isShallowWater(this.x, this.y));
      this.waterStyle = (this.inShallow && world.getWaterStyle) ? world.getWaterStyle(this.x, this.y) : null;
      this.setPostureAnimated(posture === 'lie' ? 'lie' : 'sit', seat.lift ?? 5, false);
    }

    _findFreeSeatNearby(world) {
      if (!world || typeof world.findNearestSeat !== 'function') return null;
      const approaches = new Map();
      const seat = world.findNearestSeat(this.x, this.y, 46, candidate => {
        if (candidate.occupiedBy) return false;
        const approach = global.PonyvilleLife.findSeatApproach(world, this, candidate);
        if (!approach) return false;
        approaches.set(candidate, approach);
        return true;
      });
      return seat ? { seat, approach: approaches.get(seat) } : null;
    }

    triggerSit(world) {
      const wasFlying = this.flying;
      this.flying = false;
      if (this.posture === 'sit' && !wasFlying) {
        this.setPostureAnimated('stand', 0, false);
        return;
      }
      this.clickTarget = null;
      this.vx = 0;
      this.vy = 0;
      if (this.seat) {
        this.setPostureAnimated('sit', this.seat.lift ?? 5, false);
        return;
      }
      const found = this._findFreeSeatNearby(world);
      if (found) {
        this.sitOnSeat(world, found.seat, found.approach, 'sit');
        if (wasFlying) this.queuePoseSteps(this.buildLandingSteps('sit'));
        return;
      }
      if (wasFlying) {
        this.posture = 'sit';
        this.setSeatLiftSmooth(0, 0.14);
        this.queuePoseSteps(this.buildLandingSteps('sit'));
      } else {
        this.setPostureAnimated('sit', 0, false);
      }
    }

    triggerLie(world) {
      const wasFlying = this.flying;
      this.flying = false;
      if (this.posture === 'lie' && !wasFlying) {
        this.setPostureAnimated('stand', 0, false);
        return;
      }
      this.clickTarget = null;
      this.vx = 0;
      this.vy = 0;
      if (this.seat) {
        this.setPostureAnimated('lie', this.seat.lift ?? 5, false);
        return;
      }
      const found = this._findFreeSeatNearby(world);
      if (found) {
        this.sitOnSeat(world, found.seat, found.approach, 'lie');
        if (wasFlying) this.queuePoseSteps(this.buildLandingSteps('lie'));
        return;
      }
      if (wasFlying) {
        this.posture = 'lie';
        this.setSeatLiftSmooth(0, 0.14);
        this.queuePoseSteps(this.buildLandingSteps('lie'));
      } else {
        this.setPostureAnimated('lie', 0, false);
      }
    }

    updateTimers(dt, fx) {
      // Blink animation cycle
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        if (this.blinkStage === 'open') {
          this.blinkStage = 'half';
          this.blinkTimer = 0.055;
        } else if (this.blinkStage === 'half') {
          this.blinkStage = 'blink';
          this.blinkTimer = 0.095;
        } else {
          this.blinkStage = 'open';
          this.blinkTimer = 2.4 + Math.random() * 3.8;
        }
      }

      // Multi-frame 5-step ear-flick animation + gentle ambient ear twitch!
      const earMeta = (global.PonyTownExact && global.PonyTownExact.EAR_FLICK_META) || { frames: 5, dur: 105 };
      const earStepDur = (earMeta.dur || 105) / 1000;
      if (this.earFlickFrame > 0) {
        this.earFlickTimer -= dt;
        while (this.earFlickFrame > 0 && this.earFlickTimer <= 0) {
          this.earFlickFrame++;
          if (this.earFlickFrame > (earMeta.frames || 5)) {
            this.earFlickFrame = 0;
            this.earFlick = false;
            this.earFlickTimer = 0;
          } else {
            this.earFlickTimer += earStepDur;
          }
        }
      } else {
        this.earTimer -= dt;
        if (this.earTimer <= 0) {
          this.earFlickFrame = 1;
          this.earFlickTimer = earStepDur;
          this.earFlick = true;
          this.earTimer = 4.2 + Math.random() * 6.5;
        }
      }

      // Advance pose transition queue
      if (this.poseQueue.length > 0) {
        this.poseTransTimer -= dt;
        while (this.poseQueue.length > 0 && this.poseTransTimer <= 0) {
          const leftover = -this.poseTransTimer;
          this.poseQueue.shift();
          if (this.poseQueue.length > 0) {
            this.poseTransTimer = this.poseQueue[0].duration - leftover;
          } else {
            this.poseTransTimer = 0;
          }
        }
      }

      // Smooth headTurn mid-blink swivel
      if (this.headTurnAnimTimer > 0) {
        this.headTurnAnimTimer = Math.max(0, this.headTurnAnimTimer - dt);
        if (this.headTurnAnimTimer <= 0.055) {
          this.visualHeadTurn = this.headTurn;
        }
      } else {
        this.visualHeadTurn = this.headTurn;
      }

      // Hop anticipation crouch -> launch trigger (5-keyframe jump physics!)
      if (this.hopPreTimer > 0) {
        this.hopPreTimer = Math.max(0, this.hopPreTimer - dt);
        if (this.hopPreTimer <= 0) {
          this.vz = 128;
          this.z = 0.6;
          const hfx = this._pendingHopFx || fx;
          this._pendingHopFx = null;
          if (hfx) {
            if (this.hasHorn()) hfx.addSparkles(this.x, this.y - 30, this.config.magicColor || '#ff69df', 6);
            else if (this.hasWings()) hfx.addSparkles(this.x, this.y - 18, '#ffffff', 5);
          }
        }
      }

      // Soft landing cushion timer
      if (this.landCushionTimer > 0) {
        this.landCushionTimer = Math.max(0, this.landCushionTimer - dt);
      }

      // Smooth seatLift ease-out interpolation (0.14s when hopping onto/off benches!)
      if (this.seatLiftTimer > 0) {
        this.seatLiftTimer = Math.max(0, this.seatLiftTimer - dt);
        const p = 1 - (this.seatLiftTimer / (this.seatLiftDuration || 0.14));
        const ease = 1 - (1 - p) * (1 - p);
        this.seatLift = this.seatLiftStart + (this.seatLiftTarget - this.seatLiftStart) * ease;
      } else {
        this.seatLift = this.seatLiftTarget;
      }

      if (this.boopTimer > 0) this.boopTimer = Math.max(0, this.boopTimer - dt);
      if (this.tempBlushTimer > 0) this.tempBlushTimer = Math.max(0, this.tempBlushTimer - dt);
      this.ovTimer += dt * 12.5;
      if (EXPR_META[this.expr] && EXPR_META[this.expr].anim) {
        this.exprAnimTimer += dt;
      } else {
        this.exprAnimTimer = 0;
      }
      if (this.activeAction) {
        this.activeAction.timer += dt;
        if (!this.activeAction.loop && this.activeAction.timer >= this.activeAction.total * this.activeAction.dur) {
          this.activeAction = null;
        }
      }
      if (this.magicTimer > 0) this.magicTimer = Math.max(0, this.magicTimer - dt);
      if (this.hasHorn() && (this.magicActive || this.magicTimer > 0) && fx) {
        this.magicSparkleAcc += dt;
        if (this.magicSparkleAcc >= 0.42) {
          this.magicSparkleAcc = 0;
          const m = this.getMuzzleWorldPos();
          fx.addSparkles(m.x, m.y - 10, this.config.magicColor || '#ff69df', 2);
        }
      }
      if (this.greetCooldown > 0) this.greetCooldown = Math.max(0, this.greetCooldown - dt);
      if (this.speech) {
        this.speech.timer -= dt;
        if (this.speech.timer <= 0) this.speech = null;
      }

      // Vertical hop physics + frame-4 soft landing cushion!
      if (this.z > 0 || this.vz !== 0) {
        this.z += this.vz * dt;
        this.vz -= 460 * dt;
        if (this.z <= 0) {
          this.z = 0;
          this.vz = 0;
          if (this.posture === 'stand' && this.poseQueue.length === 0) {
            this.landCushionTimer = 0.085;
          }
        }
      }
    }

    updateRemote(dt, world, fx) {
      this.updateTimers(dt, fx);
      const tx = typeof this._netX === 'number' ? this._netX : this.x;
      const ty = typeof this._netY === 'number' ? this._netY : this.y;
      const dx = tx - this.x;
      const dy = ty - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 220) {
        this.x = tx;
        this.y = ty;
        this.vx = 0;
        this.vy = 0;
      } else if (dist > 0.6) {
        const blend = 1 - Math.exp(-14 * dt);
        const stepX = dx * blend;
        const stepY = dy * blend;
        this.x += stepX;
        this.y += stepY;
        const invDt = dt > 0.001 ? (1 / dt) : 60;
        this.vx = stepX * invDt;
        this.vy = stepY * invDt;
      } else {
        this.x = tx;
        this.y = ty;
        this.vx = (Math.abs(this._netVx || 0) > 4) ? this._netVx * 0.5 : 0;
        this.vy = (Math.abs(this._netVy || 0) > 4) ? this._netVy * 0.5 : 0;
      }

      if (typeof this._netZ === 'number' && this.vz === 0) {
        this.z += (this._netZ - this.z) * (1 - Math.exp(-14 * dt));
        if (Math.abs(this.z) < 0.15) this.z = 0;
      }

      const speed = Math.hypot(this.vx, this.vy);
      if (this.flying && this.canFly()) {
        this.flyTimer += dt;
      }
      if (speed > 4) {
        this.animTimer += dt * (this.trotMode ? 1.0 : 0.72);
      }
      if (world && typeof world.isShallowWater === 'function') {
        this.inShallow = !this.flying && this.z <= 0.5 && world.isShallowWater(this.x, this.y);
        this.waterStyle = (this.inShallow && world.getWaterStyle) ? world.getWaterStyle(this.x, this.y) : null;
      }
      if (this.expr === 'sleep' && this.boopTimer <= 0 && fx) {
        this.sleepZTimer -= dt;
        if (this.sleepZTimer <= 0) {
          this.sleepZTimer = 0.8 + Math.random() * 0.35;
          const m = this.getMuzzleWorldPos();
          fx.addSleepZ(m.x, m.y, m.lookRight);
        }
      }
    }

    updatePlayer(dt, world, fx, kbVec) {
      this.updateTimers(dt, fx);

      let mx = kbVec.x, my = kbVec.y;
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        this.clickTarget = null;
        this.eyeLookTarget = null;
        this.landCushionTimer = 0;
        if (this.activeAction) this.activeAction = null;
        if (this.posture !== 'stand') {
          this.setPostureAnimated('stand', 0, true);
        } else if (this.poseQueue.length > 0 && this.poseQueue[0].isBoop) {
          this.clearPoseQueue();
          this.boopTimer = 0;
        }
      } else if (this.clickTarget) {
        const target = this.clickTarget;
        let waypoint = target.route ? target.route[target.index] : target;
        while (target.route && waypoint && Math.hypot(waypoint.x - this.x, waypoint.y - this.y) < 2) {
          this.x = waypoint.x;
          this.y = waypoint.y;
          this.vx = 0;
          this.vy = 0;
          waypoint = target.route[++target.index];
        }
        const dx = waypoint ? waypoint.x - this.x : 0;
        const dy = waypoint ? waypoint.y - this.y : 0;
        const d = Math.hypot(dx, dy);
        if (!waypoint || (!target.route && d < 5)) {
          this.clickTarget = null;
          if (target.onArrive) target.onArrive();
        } else if (target.route) {
          const norm = Math.hypot(dx, dy / 0.86);
          mx = dx / norm;
          my = dy / (norm * 0.86);
        } else {
          mx = dx / d;
          my = dy / d;
        }
        if (this.clickTarget) {
          this.landCushionTimer = 0;
          if (this.posture !== 'stand') {
            this.setPostureAnimated('stand', 0, true);
          } else if (this.poseQueue.length > 0 && this.poseQueue[0].isBoop) {
            this.clearPoseQueue();
            this.boopTimer = 0;
          }
        }
      }

      const wasShallow = this.inShallow;
      const curShallow = !this.flying && this.z <= 0.5 && !!(world.isShallowWater && world.isShallowWater(this.x, this.y));

      const maxSpd = (this.flying ? 98 : (this.trotMode ? TROT_SPEED : WALK_SPEED)) * (curShallow ? 0.78 : 1);
      const targetVx = mx * maxSpd;
      const targetVy = my * maxSpd * 0.86; // authentic 3/4 vertical perspective pacing
      const accel = Math.min(1, 14 * dt);
      this.vx += (targetVx - this.vx) * accel;
      this.vy += (targetVy - this.vy) * accel;
      if (Math.abs(this.vx) < 0.4) this.vx = 0;
      if (Math.abs(this.vy) < 0.4) this.vy = 0;

      if (Math.abs(mx) > 0.08) this.facingRight = mx > 0;
      if (this.flying) this.flyTimer += dt * this.getWingFlyFps();

      const spd = Math.hypot(this.vx, this.vy);
      if (spd > 1.5) {
        const target = this.clickTarget;
        const waypoint = target && target.route && target.route[target.index];
        const step = waypoint ? Math.min(dt, Math.hypot(waypoint.x - this.x, waypoint.y - this.y) / spd) : dt;
        const res = world.resolveMove(this.x, this.y, this.x + this.vx * step, this.y + this.vy * step, 9, true);
        this.x = res.x;
        this.y = res.y;
        if (res.blocked && this.clickTarget && Math.hypot(this.vx, this.vy) > 10) {
          // Gently cancel click target if completely wedged
          this._stuckTime = (this._stuckTime || 0) + dt;
          if (this._stuckTime > 0.75) { this.clickTarget = null; this._stuckTime = 0; }
        } else {
          this._stuckTime = 0;
        }

        // Advance official 16-frame walk/trot leg cycle at authentic Pony Town cadence (25fps trot / 14fps walk)!
        if (!this.flying) {
          this.animTimer += dt * (this.trotMode ? 25.0 : 14.0);
        }
      } else {
        this.animTimer += dt * 1.4;
      }

      this.inShallow = !this.flying && this.z <= 0.5 && !!(world.isShallowWater && world.isShallowWater(this.x, this.y));
      this.waterStyle = (this.inShallow && world.getWaterStyle) ? world.getWaterStyle(this.x, this.y) : null;

      // Shallow-water wading ripples (emit immediately on splash-in and rhythmically while wading!)
      if (this.inShallow) {
        if (!wasShallow) {
          if (fx && fx.addWaterRipple) fx.addWaterRipple(this.x, this.y - 1);
          this.wadeRippleTimer = this.trotMode ? 0.15 : 0.24;
        } else if (spd > 1.5) {
          this.wadeRippleTimer -= dt;
          if (this.wadeRippleTimer <= 0) {
            this.wadeRippleTimer = this.trotMode ? 0.15 : 0.24;
            if (fx && fx.addWaterRipple) fx.addWaterRipple(this.x, this.y - 1);
          }
        }
      } else {
        this.wadeRippleTimer = 0;
      }

      // Leave subtle 1:1 hoofprints on winter snow or dirt roads (suppressed while wading in shallow water!)
      if (spd > 1.5 && !this.flying && this.z <= 0.5 && !this.inShallow) {
        this.hoofTimer -= dt;
        if (this.hoofTimer <= 0) {
          this.hoofTimer = this.trotMode ? 0.14 : 0.24;
          const code = world.getTerrainCode(this.x, this.y);
          if (world.winter || code === global.PonyvilleWorld.T_ROAD) {
            fx.addHoofprint(this.x + (Math.random() - 0.5) * 4, this.y - 1, world.winter);
          }
        }
      }

      // Rustle nearby bushes & flower patches when brushing past on foot!
      if (spd > 14 && !this.flying && this.z <= 0.5 && !this.inShallow) {
        this.rustleTimer -= dt;
        if (this.rustleTimer <= 0) {
          this.rustleTimer = 0.26;
          if (fx && fx.addLeafRustle) {
            let nearFoliage = false;
            const px = this.x, py = this.y;
            if (world.props) {
              for (let i = 0; i < world.props.length; i++) {
                const pr = world.props[i];
                const k = pr.key;
                if (!k.startsWith('bush_')) continue;
                const dx = px - pr.x;
                const dy = py - pr.y;
                if (k === 'bush_hedge') {
                  if (Math.abs(dx) <= 24 && Math.abs(dy) <= 16) { nearFoliage = true; break; }
                } else {
                  const reach = Math.max(18, pr.sprite?.anchorX || 0);
                  if ((dx / reach) ** 2 + (dy / 18) ** 2 <= 1) { nearFoliage = true; break; }
                }
              }
            }
            if (!nearFoliage && world.decals) {
              for (let i = 0; i < world.decals.length; i++) {
                const dc = world.decals[i];
                if (dc.key !== 'flower_patch') continue;
                const dx = px - dc.x;
                const dy = py - dc.y;
                if (dx * dx + dy * dy <= 16 * 16) { nearFoliage = true; break; }
              }
            }
            if (nearFoliage) {
              fx.addLeafRustle(px, py - 6, world.season);
            }
          }
        }
      } else if (this.rustleTimer > 0) {
        this.rustleTimer = Math.max(0, this.rustleTimer - dt);
      }
    }

    startCommute(targetPt, opts) {
      if (!targetPt) return;
      const o = opts || {};
      this.releaseSeat();
      if (this.flying) this.setFlyingAnimated(false, null, 'stand');
      else this.setPostureAnimated('stand', 0, true);
      this.aiState = 'commute';
      this.aiTarget = null;
      this.chatHold = 0;
      this.commuteRoute = (o.route && o.route.length) ? o.route.slice() : [{ x: targetPt.x, y: targetPt.y }];
      this.commuteIndex = 0;
      this.commuteSpeed = o.speed || 42;
      this.commuteStuck = 0;
      this.commuteOnArrive = o.onArrive || null;
    }

    clearCommute() {
      this.commuteRoute = null;
      this.commuteIndex = 0;
      this.commuteStuck = 0;
      this.commuteOnArrive = null;
      if (this.aiState === 'commute') this.aiState = 'idle';
    }

    startDoorFade(dir, onDone) {
      this._doorFadeDir = dir;
      this.doorFade = dir > 0 ? 0.05 : 1.0;
      this._doorFadeDone = onDone || null;
    }

    updateCommute(dt, world, isNearCam) {
      if (this._doorFadeDir !== 0) {
        this.doorFade = Math.max(0, Math.min(1, this.doorFade + this._doorFadeDir * dt * 2.8));
        if ((this._doorFadeDir > 0 && this.doorFade >= 1) || (this._doorFadeDir < 0 && this.doorFade <= 0)) {
          const cb = this._doorFadeDone;
          this._doorFadeDir = 0;
          this._doorFadeDone = null;
          if (cb) cb();
        }
        if (this._doorFadeDir < 0) {
          this.vx = 0;
          this.vy = 0;
          return;
        }
      }

      if (!this.commuteRoute || !this.commuteRoute.length) return;
      if (isNearCam) {
        this.updateTimers(dt);
      } else if (this.speech) {
        this.speech.timer -= dt;
        if (this.speech.timer <= 0) this.speech = null;
      }

      let wp = this.commuteRoute[this.commuteIndex];
      while (wp && Math.hypot(wp.x - this.x, wp.y - this.y) < 10) {
        this.commuteIndex++;
        wp = this.commuteRoute[this.commuteIndex];
      }
      if (!wp) {
        const last = this.commuteRoute[this.commuteRoute.length - 1];
        if (last) {
          this.x = last.x;
          this.y = last.y;
        }
        this.vx = 0;
        this.vy = 0;
        const cb = this.commuteOnArrive;
        this.clearCommute();
        if (cb) cb();
        return;
      }

      const dx = wp.x - this.x;
      const dy = wp.y - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      const spd = this.commuteSpeed || 42;
      const step = Math.min(dist, spd * dt);
      const nx = dx / dist, ny = dy / dist;
      this.vx = nx * spd;
      this.vy = ny * spd;
      if (Math.abs(nx) > 0.08) this.facingRight = nx > 0;

      if (!isNearCam || !world || !world.resolveMove) {
        // Off-screen fast progression along validated route/destination so residents arrive on schedule!
        this.x += nx * step;
        this.y += ny * step;
      } else {
        const prevX = this.x, prevY = this.y;
        const res = world.resolveMove(this.x, this.y, this.x + nx * step, this.y + ny * step, 8, true);
        this.x = res.x;
        this.y = res.y;
        const moved = Math.hypot(this.x - prevX, this.y - prevY);
        if (res.blocked && moved < step * 0.25) {
          // Gentle sidestep around a bush/counter corner, or slip smoothly across own counter bar if stuck
          this.commuteStuck += dt;
          const sidestep = world.resolveMove(this.x, this.y, this.x - ny * step * 0.9, this.y + nx * step * 0.9, 8, true);
          if (!sidestep.blocked) {
            this.x = sidestep.x;
            this.y = sidestep.y;
          } else if (this.commuteStuck > 1.0) {
            this.x += nx * step;
            this.y += ny * step;
          }
        } else {
          this.commuteStuck = Math.max(0, this.commuteStuck - dt * 2);
        }
        if (!this.flying) this.animTimer += dt * (spd > 48 ? 20.0 : 14.0);
        this.inShallow = !this.flying && this.z <= 0.5 && !!(world.isShallowWater && world.isShallowWater(this.x, this.y));
        this.waterStyle = (this.inShallow && world.getWaterStyle) ? world.getWaterStyle(this.x, this.y) : null;
      }
    }

    updateNPC(dt, world, player, isNearCam) {
      if (this.commuteRoute || this._doorFadeDir !== 0) {
        this.updateCommute(dt, world, isNearCam);
        return;
      }
      // Cheap zero-CPU sleep when far from camera (critical for 160+ living Ponyville residents at 60fps!)
      if (!isNearCam) {
        if (this.speech) {
          this.speech.timer -= dt;
          if (this.speech.timer <= 0) this.speech = null;
        }
        if (this.aiState === 'seatWalk') {
          this.releaseSeat();
          this.aiState = 'idle';
          this.aiTarget = null;
        }
        this.vx = 0;
        this.vy = 0;
        return;
      }

      this.updateTimers(dt);
      this.chatCooldown = Math.max(0, this.chatCooldown - dt);
      this.chatHold = Math.max(0, this.chatHold - dt);

      // Pause politely if recently booped!
      if (this.boopTimer > 0) {
        this.vx *= Math.max(0, 1 - 12 * dt);
        this.vy *= Math.max(0, 1 - 12 * dt);
        this.animTimer += dt * 1.6;
        return;
      }

      if (this.chatHold > 0) {
        this.vx = 0;
        this.vy = 0;
        this.animTimer += dt * 1.4;
        return;
      }

      this.aiTimer -= dt;
      if (this.aiTimer <= 0) {
        if (this.isStallKeeper) {
          // Dedicated market stall vendor: stays snugly behind the stall counter with face clearly framed!
          const roll = Math.random();
          if (roll < 0.42) {
            const tx = this.stallBounds
              ? (this.stallBounds.minX + Math.random() * (this.stallBounds.maxX - this.stallBounds.minX))
              : (this.homeX + (Math.random() - 0.5) * 20);
            const ty = this.stallBounds ? this.stallBounds.y : this.homeY;
            if (this.stallBounds || !world.isBlocked(tx, ty, 9)) {
              this.aiState = 'walk';
              this.aiTarget = { x: tx, y: ty };
              this.setPostureAnimated('stand', 0, true);
              this.aiTimer = 1.6 + Math.random() * 2.0;
            } else {
              this.aiState = 'idle';
              this.aiTarget = null;
              this.facingRight = Math.random() < 0.5;
              this.aiTimer = 2.4 + Math.random() * 2.8;
            }
          } else {
            this.aiState = 'idle';
            this.aiTarget = null;
            this.setPostureAnimated('stand', 0, false);
            if (Math.random() < 0.5) this.facingRight = !this.facingRight;
            this.aiTimer = 2.6 + Math.random() * 3.6;
          }
        } else {
        this.releaseSeat();
        const roll = Math.random();
        if (roll < 0.46) {
          // Gentle stroll (or brief winged hover flight for pegasi/alicorns!) near home landmark/cottage
          const ang = Math.random() * Math.PI * 2;
          const maxR = this.wanderRadius || 58;
          const dist = 16 + Math.random() * maxR;
          const tx = this.homeX + Math.cos(ang) * dist;
          const ty = this.homeY + Math.sin(ang) * dist * 0.72;
          if (!world.isBlocked(tx, ty, 10)) {
            this.aiState = 'walk';
            this.aiTarget = { x: tx, y: ty };
            const wantFly = this.canFly() && Math.random() < 0.35;
            if (wantFly !== this.flying) this.setFlyingAnimated(wantFly, null, 'stand');
            else this.setPostureAnimated('stand', 0, true);
            this.aiTimer = 2.4 + Math.random() * 3.0;
          } else {
            this.aiState = 'idle';
            if (this.flying) this.setFlyingAnimated(false, null, 'stand');
            this.aiTimer = 2.0 + Math.random() * 2.5;
          }
        } else if (roll < 0.80) {
          this.aiState = 'idle';
          this.aiTarget = null;
          const wantFly = this.canFly() && Math.random() < 0.22;
          if (wantFly !== this.flying) this.setFlyingAnimated(wantFly, null, 'stand');
          else this.setPostureAnimated('stand', 0, false);
          this.aiTimer = 2.2 + Math.random() * 3.6;
        } else if (roll < 0.93) {
          if (this.flying) this.setFlyingAnimated(false, null, 'sit');
          if (!this.startSeatWalk(world)) {
            this.aiState = 'sit';
            this.aiTarget = null;
            if (this.poseQueue.length === 0) this.setPostureAnimated('sit', 0, false);
            this.aiTimer = 4.0 + Math.random() * 4.5;
          }
        } else {
          this.aiState = 'lie';
          this.aiTarget = null;
          if (this.flying) this.setFlyingAnimated(false, null, 'lie');
          else this.setPostureAnimated('lie', 0, false);
          this.aiTimer = 4.0 + Math.random() * 4.5;
        }
        }
      }
      if (this.flying) this.flyTimer += dt * 16.67;

      if ((this.aiState === 'walk' || this.aiState === 'seatWalk') && this.aiTarget) {
        if (this.poseQueue.length > 0) {
          // Wait briefly while rising smoothly from sit/lie before stepping off!
          this.vx *= Math.max(0, 1 - 12 * dt);
          this.vy *= Math.max(0, 1 - 12 * dt);
          this.animTimer += dt * 1.4;
        } else {
          const dx = this.aiTarget.x - this.x;
          const dy = this.aiTarget.y - this.y;
          const d = Math.hypot(dx, dy);
          if (d < 5) {
            if (this.aiState === 'seatWalk' && this.seat) {
              const prefLie = Math.random() < 0.34;
              this.sitOnSeat(world, this.seat, this.aiTarget, prefLie ? 'lie' : 'sit');
              this.aiState = prefLie ? 'lie' : 'sit';
              this.aiTimer = 8 + Math.random() * 8;
            } else {
              this.aiState = 'idle';
            }
            this.aiTarget = null;
            this.vx = 0;
            this.vy = 0;
          } else {
            const nx = dx / d, ny = dy / d;
            this.vx = nx * NPC_WALK_SPEED;
            this.vy = ny * NPC_WALK_SPEED * 0.84;
            if (Math.abs(nx) > 0.1) this.facingRight = nx > 0;
            if (this.isStallKeeper && this.stallBounds) {
              // Step smoothly horizontally behind own counter without self-colliding with counter bar
              const sb = this.stallBounds;
              this.x = Math.max(sb.minX, Math.min(sb.maxX, this.x + this.vx * dt));
              this.y = sb.y;
            } else {
              const res = world.resolveMove(this.x, this.y, this.x + this.vx * dt, this.y + this.vy * dt, 9);
              this.x = res.x;
              this.y = res.y;
              if (res.blocked) {
                this.releaseSeat();
                this.aiState = 'idle';
                this.aiTarget = null;
                this.aiTimer = Math.min(this.aiTimer, 2);
              }
            }
            if (!this.flying) this.animTimer += dt * 13.5;
          }
        }
      } else {
        this.vx *= Math.max(0, 1 - 10 * dt);
        this.vy *= Math.max(0, 1 - 10 * dt);
        this.animTimer += dt * 1.3;
      }

      // Update NPC shallow water soaking state (for Day Spa pools/tubs & shallow streams!)
      this.inShallow = !this.flying && this.z <= 0.5 && !!(world.isShallowWater && world.isShallowWater(this.x, this.y));
      this.waterStyle = (this.inShallow && world.getWaterStyle) ? world.getWaterStyle(this.x, this.y) : null;
      this.waterStyle = (this.inShallow && world.getWaterStyle) ? world.getWaterStyle(this.x, this.y) : null;

      // Warm ambient greeting when the player walks right up close!
      const dPlayer = Math.hypot(player.x - this.x, player.y - this.y);
      if (this.isStallKeeper && dPlayer < 72) {
        this.eyeLookTarget = { x: player.x, y: player.y - 26 };
      } else if (this.isStallKeeper) {
        this.eyeLookTarget = null;
      }
      if (dPlayer < 58 && this.greetCooldown <= 0 && !this.speech) {
        this.facingRight = player.x > this.x;
        const line = this.pickGreeting();
        this.say(line, 4.8);
        this.greetCooldown = 18 + Math.random() * 14;
      }
    }

    startSeatWalk(world) {
      const approaches = new Map();
      const seat = world.findNearestSeat(this.x, this.y, 118, candidate => {
        if (candidate.occupiedBy || Math.hypot(candidate.x - this.homeX, candidate.y - this.homeY) > 145) return false;
        const approach = global.PonyvilleLife.findSeatApproach(world, this, candidate);
        if (!approach) return false;
        approaches.set(candidate, approach);
        return true;
      });
      if (!seat) return false;
      this.setPostureAnimated('stand', 0, true);
      this.seat = seat;
      seat.occupiedBy = this;
      this.aiState = 'seatWalk';
      this.aiTarget = approaches.get(seat);
      this.aiTimer = 2 + Math.hypot(this.aiTarget.x - this.x, this.aiTarget.y - this.y) / (NPC_WALK_SPEED * 0.84);
      return true;
    }

    getEffectivePose() {
      if (this.z > 1) return 'hop';
      if (this.poseQueue.length > 0) return this.poseQueue[0].pose;
      const spd = Math.hypot(this.vx, this.vy);
      if (this.landCushionTimer > 0 && spd <= 4) return 'sit_mid';
      if (this.boopTimer > 0 && !this.isPlayer) return 'happy';
      if (spd > 4) return (this.isPlayer && this.trotMode) ? 'trot' : 'walk';
      if (this.posture === 'sit') return 'sit';
      if (this.posture === 'lie') return 'lie';
      return 'idle';
    }

    getRenderState() {
      const spd = Math.hypot(this.vx, this.vy);
      let pose = 'idle';
      let frIdx = 0;
      const eye = this.blinkStage;
      let activeExpr = this.expr || 'normal';

      let curWingFlare = false;
      const curQueue = this.poseQueue.length > 0 ? this.poseQueue[0] : null;
      if (this.activeAction) {
        pose = this.activeAction.pose;
        const rawIdx = Math.floor(this.activeAction.timer / this.activeAction.dur);
        frIdx = this.activeAction.loop
          ? (rawIdx % this.activeAction.total)
          : Math.min(this.activeAction.total - 1, rawIdx);
        if (pose === 'boop' && frIdx === 0) frIdx = 1;
      } else if (curQueue && (curQueue.isTakeoff || curQueue.isLanding)) {
        pose = curQueue.pose;
        frIdx = curQueue.frameIdx !== undefined ? curQueue.frameIdx : 0;
        curWingFlare = !!curQueue.wingFlare;
        if (curQueue.expr) activeExpr = curQueue.expr;
      } else if (this.flying && this.canFly()) {
        pose = 'fly';
        const w = this.config && this.config.wingStyle;
        const modW = (w === 'tiny' || w === 'changeling') ? 20 : 10;
        frIdx = Math.floor(this.flyTimer) % modW;
        if (this.boopTimer > 0) activeExpr = this.isPlayer ? 'boop' : 'happy';
      } else if (this.hopPreTimer > 0) {
        pose = 'hop';
        frIdx = 0;
      } else if (this.z > 0.5) {
        pose = 'hop';
        if (this.vz > 42) frIdx = 1;
        else if (this.vz < -42) frIdx = 3;
        else frIdx = 2;
      } else if (curQueue) {
        pose = curQueue.pose;
        frIdx = curQueue.frameIdx !== undefined ? curQueue.frameIdx : 0;
        curWingFlare = !!curQueue.wingFlare;
        if (curQueue.expr) activeExpr = curQueue.expr;
      } else if (this.landCushionTimer > 0) {
        pose = 'hop';
        frIdx = 4;
      } else if (this.boopTimer > 0) {
        if (this.isPlayer) {
          pose = 'boop';
          activeExpr = 'boop';
        } else {
          pose = 'happy';
          activeExpr = 'happy';
        }
      } else if (spd > 4) {
        pose = (this.isPlayer && this.trotMode) ? 'trot' : 'walk';
        frIdx = Math.floor(this.animTimer) % 16;
      } else if (this.posture === 'sit') {
        pose = 'sit';
      } else if (this.posture === 'lie') {
        pose = 'lie';
      }

      const headTurnTrans = this.headTurnAnimTimer > 0
        ? (this.headTurnAnimTimer > 0.055 ? 1 : 2)
        : 0;
      const headTurnVis = !!this.visualHeadTurn;

      let eyeLookX = 0;
      let eyeLookY = 0;
      if (this.eyeLookTarget) {
        const lift = Math.round(this.z * 0.78) + Math.round(this.seatLift || 0);
        const dx = this.eyeLookTarget.x - this.x;
        const dy = this.eyeLookTarget.y - (this.y - lift - 34);
        const lookRight = headTurnVis ? !this.facingRight : this.facingRight;
        const localDx = lookRight ? -dx : dx;
        eyeLookX = localDx < -14 ? -1 : (localDx > 14 ? 1 : 0);
        eyeLookY = dy < -14 ? -1 : (dy > 14 ? 1 : 0);
      }

      const magicOn = this.hasHorn() && (this.magicActive || this.magicTimer > 0);
      const ov = this.overlays || {};
      const hasOv = !!(ov.blush || this.tempBlushTimer > 0 || ov.tears || ov.cry || ov.hearts || ov.sleepZzz);
      const animExprMeta = global.PonyTownExact && global.PonyTownExact.ANIM_EXPR_META && global.PonyTownExact.ANIM_EXPR_META[activeExpr];
      const exprFr = animExprMeta ? (Math.floor(this.exprAnimTimer / ((animExprMeta.dur || 80) / 1000)) % animExprMeta.total) : 0;
      const earState = this.earState || (this.config && this.config.earState) || 'up';
      const opts = (activeExpr !== 'normal' || headTurnVis || headTurnTrans || this.hasHorn() || hasOv || eyeLookX || eyeLookY || earState !== 'up' || curWingFlare)
        ? {
            expr: activeExpr,
            headTurn: headTurnVis,
            headTurnTrans,
            magicOn,
            blush: !!(ov.blush || this.tempBlushTimer > 0),
            tears: !!ov.tears,
            cry: !!ov.cry,
            hearts: !!ov.hearts,
            sleepZzz: !!ov.sleepZzz,
            ovFrame: Math.floor(this.ovTimer),
            exprFrame: exprFr,
            eyeLookX,
            eyeLookY,
            earState,
            wingFlare: curWingFlare
          }
        : undefined;

      const wading = !!(this.inShallow && !this.flying && this.z <= 0.5);
      const onElevatedSeat = !!(this.seat && (this.seatLift || 0) >= 3);
      return { pose, frIdx, eye, activeExpr, opts, wading, onElevatedSeat, spd };
    }

    getMuzzleWorldPos(renderState) {
      const st = renderState || this.getRenderState();
      const lift = Math.round(this.z * 0.78) + Math.round(this.seatLift || 0);
      const cxOff = this.facingRight ? (64 - 35) : 35;
      const ws = this.waterStyle;
      const wLevel = (ws && ws.level) || (ws && ws.deep ? 'deep' : 'shallow');
      let wadeDrop = 0;
      if (st.wading) {
        if (wLevel === 'neck') {
          wadeDrop = this.posture === 'lie' ? 9 : (this.posture === 'sit' ? 11 : 14);
        } else if (wLevel === 'deep') {
          wadeDrop = this.posture !== 'stand' ? 5 : 4;
        } else {
          wadeDrop = this.posture !== 'stand' ? 4 : 3;
        }
      }
      const PT = global.PonyTownExact;
      if (PT && typeof PT.getMuzzleCanvasPos === 'function') {
        const m = PT.getMuzzleCanvasPos(this.config, st.pose, st.frIdx, this.facingRight, st.opts);
        return {
          x: Math.round(this.x) - cxOff + m.x,
          y: Math.round(this.y) - 58 - lift + m.y + wadeDrop,
          lookRight: m.lookRight,
          canvasX: m.x,
          canvasY: m.y
        };
      }
      const lookRight = this.visualHeadTurn ? !this.facingRight : this.facingRight;
      return {
        x: Math.round(this.x) + (lookRight ? 10 : -11),
        y: Math.round(this.y) - lift - 29 + wadeDrop,
        lookRight,
        canvasX: lookRight ? 39 : 24,
        canvasY: 29
      };
    }

    draw(pctx, camLeft, camTop, magicFrame, t, shadowTint) {
      const fadeAlpha = this.doorFade !== undefined ? this.doorFade : 1.0;
      if (fadeAlpha <= 0.01) return;
      const useDoorFade = fadeAlpha < 0.995;
      if (useDoorFade) {
        pctx.save();
        pctx.globalAlpha *= fadeAlpha;
      }
      const nowT = t || 0;
      const st = this.getRenderState();
      const showShadow = !st.wading && !st.onElevatedSeat;
      const bank = this.getBank();
      const img = bank.getFrame(st.pose, st.frIdx, st.eye, this.earFlickFrame || 0, this.facingRight, false, magicFrame, st.opts);
      const cxOff = this.facingRight ? (64 - 35) : 35;
      const px = Math.round(this.x) - cxOff - camLeft;
      const pyGround = Math.round(this.y) - 58 - Math.round(this.seatLift) - camTop;
      const py = pyGround - Math.round(this.z * 0.78);

      // Ground shadow: other real multiplayer players get a luminous golden shadow to distinguish from AI NPCs;
      // local user (this.isPlayer) and AI NPCs keep the original Multiply (正片叠底) 1:1 pixel shadow unchanged!
      if (showShadow && bank && typeof bank.getShadowCanvas === 'function') {
        if (!this.isPlayer && this.isRemotePlayer) {
          const glowImg = bank.getShadowCanvas(st.pose, st.frIdx, this.facingRight, 'rgba(255, 184, 24, 0.34)');
          const coreImg = bank.getShadowCanvas(st.pose, st.frIdx, this.facingRight, 'rgba(255, 214, 56, 0.78)');
          const prevOp = pctx.globalCompositeOperation;
          pctx.globalCompositeOperation = 'source-over';
          if (glowImg) {
            pctx.drawImage(glowImg, px, pyGround + 1);
            pctx.drawImage(glowImg, px - 1, pyGround);
            pctx.drawImage(glowImg, px + 1, pyGround);
          }
          if (coreImg) {
            pctx.drawImage(coreImg, px, pyGround);
          }
          pctx.globalCompositeOperation = prevOp;
        } else {
          const shImg = bank.getShadowCanvas(st.pose, st.frIdx, this.facingRight, shadowTint);
          if (shImg) {
            const prevOp = pctx.globalCompositeOperation;
            pctx.globalCompositeOperation = 'multiply';
            pctx.drawImage(shImg, px, pyGround);
            pctx.globalCompositeOperation = prevOp;
          }
        }
      }

      if (st.wading) {
        const ws = this.waterStyle || { style: 'aqua', deep: false, level: 'shallow' };
        const wLevel = ws.level || (ws.deep ? 'deep' : 'shallow');
        const isSitting = (this.posture === 'sit');
        const isLying = (this.posture === 'lie');
        const isSittingOrLying = isSitting || isLying;
        const pal = ws.style === 'mud'
          ? { back: 'rgba(166, 242, 208, 0.78)', band: 'rgba(74, 163, 126, 0.62)', hi: '#e6fff2', mid: '#85dbb5' }
          : (ws.style === 'milk'
            ? { back: 'rgba(255, 240, 247, 0.84)', band: 'rgba(255, 212, 230, 0.66)', hi: '#ffffff', mid: '#ffc4de' }
            : { back: 'rgba(212, 248, 255, 0.76)', band: 'rgba(92, 208, 235, 0.56)', hi: '#ffffff', mid: '#c9f8ff' });
        let clipPx, dropPx;
        if (wLevel === 'neck') {
          // Submerge right up to just below the neck (脖子下面) across stand/walk/trot, sit & lie!
          clipPx = isLying ? 17 : (isSitting ? 21 : 26);
          dropPx = isLying ? 9  : (isSitting ? 11 : 14);
        } else if (wLevel === 'deep') {
          clipPx = isSittingOrLying ? 14 : 13;
          dropPx = isSittingOrLying ? 5  : 4;
        } else {
          clipPx = isSittingOrLying ? 11 : 9;
          dropPx = isSittingOrLying ? 4  : 3;
        }
        const clipH = Math.max(1, img.height - clipPx);
        const wx = Math.round(this.x - camLeft);
        const wy = Math.round(py + dropPx + clipH);
        const ph = Math.floor(nowT * 6);
        const halfR = wLevel === 'neck' ? 11 : 9;

        // Back half of animated 1:1 bathwater/waterline ring behind neck/legs
        pctx.fillStyle = pal.back;
        pctx.fillRect(wx - (halfR + 1), wy - 1, 2, 1);
        pctx.fillRect(wx + halfR, wy - 1, 2, 1);
        pctx.fillRect(wx - (halfR - 1) + (ph % 2), wy - 2, 4, 1);
        pctx.fillRect(wx + (halfR - 5) - (ph % 2), wy - 2, 4, 1);
        pctx.fillStyle = pal.hi;
        pctx.fillRect(wx - 1 + ((ph % 3) - 1), wy - 2, 2, 1);

        // Softly tapering underwater torso refraction glimpse inside clear neck-deep hot-spring water!
        if (wLevel === 'neck' && clipH < img.height) {
          const remH = img.height - clipH;
          const b1 = Math.min(6, remH);
          const b2 = Math.min(6, Math.max(0, remH - b1));
          pctx.save();
          if (b1 > 0) {
            pctx.globalAlpha = 0.24;
            pctx.drawImage(img, 0, clipH, img.width, b1, px, py + dropPx + clipH, img.width, b1);
          }
          if (b2 > 0) {
            pctx.globalAlpha = 0.11;
            pctx.drawImage(img, 0, clipH + b1, img.width, b2, px, py + dropPx + clipH + b1, img.width, b2);
          }
          pctx.restore();
        }

        // Clip lower body cleanly beneath waterline and settle cozily into the bathwater!
        pctx.drawImage(img, 0, 0, img.width, clipH, px, py + dropPx, img.width, clipH);

        // Subtle tinted water-surface band & crisp front dashed shimmer waterline ring
        pctx.fillStyle = pal.band;
        pctx.fillRect(wx - halfR, wy, halfR * 2 + 1, 1);
        if (wLevel === 'neck') {
          pctx.fillRect(wx - (halfR - 2), wy + 1, (halfR - 2) * 2 + 1, 1);
        }

        const dashes = [
          [-11, 0, 2], [9, 0, 2],
          [-9 + (ph % 2), 1, 3], [-4, 1, 3], [1 + ((ph + 1) % 2), 1, 3], [6, 1, 3],
          [-6 + ((ph + 1) % 2), 2, 3], [-1, 2, 3], [4 - (ph % 2), 2, 3]
        ];
        for (let di = 0; di < dashes.length; di++) {
          const d = dashes[di];
          pctx.fillStyle = ((di + ph) % 3 === 0) ? pal.hi : pal.mid;
          pctx.fillRect(wx + d[0], wy + d[1], d[2], 1);
        }
      } else {
        pctx.drawImage(img, px, py);
      }

      // Mouth-holdable 1:1 micro-items locked to exact per-frame mouth pixel (ZERO floating!)
      if (this.heldItem) {
        const m = this.getMuzzleWorldPos(st);
        const mx = Math.round(m.x - camLeft);
        const my = Math.round(m.y - camTop);
        const dir = m.lookRight ? 1 : -1;
        drawHeldItem(pctx, this.heldItem, mx, my, dir, nowT, st.spd > 10);
      }
      if (useDoorFade) pctx.restore();
    }
  }

  const api = {
    EXPR_META,
    PonyActor
  };
  if (global) global.PonyvilleActors = api;
  return api;
})(window);
