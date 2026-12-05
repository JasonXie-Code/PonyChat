(function (global) {
  'use strict';

  const { PonyActor } = PonyvilleActors;
  const { PixelEffects } = PonyvilleEffects;
  const { TIME_MODES, computeWorldClock } = PonyvilleRendering;
  const ZOOM_LEVELS = [1, 1.5, 2, 3, 4, 5];

  function hashStr32(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function makeSeededRng(seed) {
    let s = (seed ^ 0x9e3779b9) >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const VISITOR_REST_HOMES = {
    maud_pie: 'sugarcube',
    marble_pie: 'sugarcube',
    limestone_pie: 'sugarcube',
    muffins: 'town_hall',
    princess_celestia: 'town_hall',
    trixie: 'golden_oak',
    discord: 'golden_oak'
  };

  // =========================================================================
  // MAIN APPLICATION CONTROLLER
  // =========================================================================
  class PonyvilleApp extends PonyvilleControls {
    constructor() {
      super();
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.minimapCanvas = document.getElementById('minimap-canvas');
      this.mctx = this.minimapCanvas ? this.minimapCanvas.getContext('2d') : null;

      // Single 1:1 logical pixel world buffer (ZERO mixels!)
      this.pixelBuf = document.createElement('canvas');
      this.pctx = this.pixelBuf.getContext('2d');
      this.pctx.imageSmoothingEnabled = false;

      // 1:1 lighting buffer for Dusk & Night lantern glow pools
      this.lightBuf = document.createElement('canvas');
      this.lctx = this.lightBuf.getContext('2d');

      this.zoom = 3;
      this.season = 'summer'; // 'spring' | 'summer' | 'autumn' | 'winter'
      this.winter = false;
      this.worldClock = computeWorldClock ? computeWorldClock(Date.now()) : {
        cycleIndex: 0, cycleSec: 360, phase: 'day', phaseProgress: 0.2, phaseRemainingSec: 660,
        nextPhaseLabel: '黄昏', label: '晴昼', iconName: 'sun', timeIdx: 0, bgmTimeIdx: 0, gameTimeText: '09:00',
        lightingExt: { tint: null, lightAlpha: 0.14, cloudAlpha: 1, fireflyAlpha: 0 },
        lightingInt: { tint: null, lightAlpha: 0.14 }
      };
      this.timeIdx = this.worldClock.timeIdx; // Driven automatically by real-time 30-min cycle
      this._lastClockPhase = this.worldClock.phase;
      this._lastClockHudText = '';
      this._scheduleCycleIndex = null;
      this.closedMarketPropKeys = new Set();
      this.globalTime = 0;
      this.lastZoneId = '';

      this.exteriorWorld = new global.PonyvilleWorld.PonyvilleWorld(this.season);
      this.world = this.exteriorWorld;
      this._pruneGhostExteriorPortals();
      this.interiorCache = new Map();
      this.activeInteriorId = null;
      this.interiorStack = [];
      this.returnSpot = null;
      this.sceneFade = null;
      this.sceneFadeAlpha = 0;
      this.activePrompt = null;
      this._doorAutoLock = { timer: 0.6, armed: false };
      this._noticeIdx = 0;
      this._poisonJokeCd = 0;
      this.exteriorNavigator = new global.PonyvilleNavigator(this.exteriorWorld);
      this.navigator = this.exteriorNavigator;
      this.fx = new PixelEffects();
      this.bowling = null;
      this.bowlingAudio = null;
      this.photoMode = false;
      this.ambient = (global.PonyvilleAmbient && global.PonyvilleAmbient.AmbientEcosystem)
        ? new global.PonyvilleAmbient.AmbientEcosystem(this.world)
        : null;
      this._emberEmitTimer = 0;

      // Resolve initial player character (from ?char=, localStorage active, or Twilight Sparkle)
      const initialChar = (global.CertifiedPonies && global.CertifiedPonies.resolveInitialCharacter)
        ? global.CertifiedPonies.resolveInitialCharacter()
        : global.CertifiedPonies.ROSTER[0];

      const spawn = this.world.findNearestWalkable(
        global.PonyvilleWorld.pctX(47),
        global.PonyvilleWorld.pctY(53)
      );

      this.activeChar = initialChar;
      this.player = new PonyActor({
        id: 'player',
        charId: initialChar.id,
        isPlayer: true,
        name: initialChar.zhName || initialChar.config.name || '小马',
        enName: initialChar.enName || '',
        x: spawn.x,
        y: spawn.y,
        facingRight: false,
        config: initialChar.config
      });

      this.npcs = [];
      this._spawnAllNPCs();

      this.camX = Math.round(this.player.x);
      this.camY = Math.round(this.player.y) - 14;
      this.cameraBaseY = this.camY;
      this.cameraLift = 0;
      this.landmarkViews = global.PonyvilleLife.landmarkViews(this.world);

      this.keys = new Set();
      this.joyVec = { x: 0, y: 0 };
      this._pinching = false;
      this.weather = [];
      this.charFilter = 'all';
      this.bgmCat = 'all';
      this._bgmSyncAcc = 0;
      this.bgm = (global.PonyvilleBGM && global.PonyvilleBGM.PonyvilleBGMController)
        ? new global.PonyvilleBGM.PonyvilleBGMController()
        : null;
      this.hoveredActorId = null;
      this.selectedActorId = null;
      this.selectedNameTimer = 0;
      this.pointerScreen = null;
      this.signHint = global.PonyvilleLife.createSignHint();
      this.pinnedSign = null;
      this.conversation = null;
      this.nextConversation = 8 + Math.random() * 4;

      // Android App WebView & compact mobile ergonomics
      this.isAndroidApp = !!(global.PonyChatAndroid);
      this.isTouchDevice = this.isAndroidApp || (window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
      if (this.isAndroidApp) {
        document.body.classList.add('android-app');
      }
      if (this.isTouchDevice || window.innerHeight < 560 || window.innerWidth < 920) {
        this.zoom = Math.min(this.zoom, 2);
      }

      this._resize();
      this._initWeather();
      this._bindEvents();
      this._buildLandmarksDrawer();
      this._buildCharsDrawer();
      this._initBgmUI();
      this._syncBgmScene(true);
      global.PonyvilleLife.installActionIcons();
      this._syncHUD();

      // Entry Auth Gate & Multiplayer Client
      this.multiplayer = (global.PonyvilleMultiplayer && global.PonyvilleMultiplayer.PonyvilleMultiplayerClient)
        ? new global.PonyvilleMultiplayer.PonyvilleMultiplayerClient(this, {
            onStatusChange: () => this._syncMultiplayerUI(),
            onEntryBlocked: (reason) => this._onMultiplayerEntryBlocked(reason)
          })
        : null;
      this.auth = (global.PonyvilleAuth && global.PonyvilleAuth.PonyvilleAuthController)
        ? new global.PonyvilleAuth.PonyvilleAuthController(this, {
            onAuthenticated: (session) => this._onAuthenticated(session)
          })
        : null;

      if (this.auth) {
        this._syncMultiplayerUI();
        this.auth.startEntry();
      } else {
        // Fallback welcome greeting when auth module is absent
        setTimeout(() => {
          const msg = this.isTouchDevice
            ? '欢迎来到 S1–S3 经典小马谷！全屏滑动唤出摇杆行走，轻点屏幕控制视线 ✨'
            : '欢迎来到 S1–S3 经典小马谷！WASD / 方向键小跑，单击屏幕控制视线，Shift 切换漫步 ✨';
          this.player.say(msg, 5.5);
        }, 650);
      }

      this.lastTime = performance.now();
      requestAnimationFrame(this._loop.bind(this));
    }

    _onMultiplayerEntryBlocked(reason) {
      this.keys.clear();
      this.joyVec.x = 0;
      this.joyVec.y = 0;
      if (this.multiplayer) {
        this.multiplayer.disconnect(true);
      }
      if (this.auth && typeof this.auth.blockEntry === 'function') {
        this.auth.blockEntry(reason);
      }
      this._syncMultiplayerUI();
    }

    _onAuthenticated(session) {
      if (!session) return;
      this.keys.clear();
      this.joyVec.x = 0;
      this.joyVec.y = 0;

      if (session.mode === 'account' && session.profile) {
        const prof = session.profile;
        if (prof.season && ['spring', 'summer', 'autumn', 'winter'].includes(prof.season) && prof.season !== this.season) {
          this.setSeason(prof.season, true);
        }
        // Time of day is always synced to the real-time 30-minute Ponyville clock (never overridden by saved profile)
        if (prof.active_char_id && global.CertifiedPonies) {
          const restored = this._findCharacterById(prof.active_char_id);
          if (restored && (!this.activeChar || restored.id !== this.activeChar.id)) {
            this.switchCharacter(restored, true);
          }
        }
        if (typeof prof.last_x === 'number' && typeof prof.last_y === 'number' && (!prof.last_scene || prof.last_scene === 'ponyville')) {
          const safe = this.exteriorWorld.findNearestWalkable(prof.last_x, prof.last_y);
          this.player.x = safe.x;
          this.player.y = safe.y;
          this.camX = Math.round(safe.x);
          this.camY = Math.round(safe.y) - 14;
          this.cameraBaseY = this.camY;
        }
      }

      this._buildCharsDrawer();
      this._syncHUD();

      if (this.multiplayer) {
        this.multiplayer.connect(session, this.auth ? this.auth.wsUrl : undefined);
      }
      this._syncMultiplayerUI();

      const greet = session.mode === 'account'
        ? `欢迎回来，${session.displayName}！已同步 PonyChat 账号资料并加入联机 ✨`
        : `以访客「${session.displayName}」加入小马谷联机（访客模式不保存资料）🌿`;
      this.player.say(greet, 5.2);
    }

    _findCharacterById(charId) {
      if (!charId) return null;
      const cp = global.CertifiedPonies;
      if (cp && cp.CustomStore) {
        const oc = cp.CustomStore.get(charId);
        if (oc) return oc;
      }
      if (cp && Array.isArray(cp.ROSTER)) {
        const found = cp.ROSTER.find(c => c.id === charId);
        if (found) return found;
      }
      const resMod = global.PonyvilleResidents;
      if (resMod && typeof resMod.getById === 'function') {
        const res = resMod.getById(charId);
        if (res) return res;
      }
      return null;
    }

    _syncMultiplayerUI() {
      const pill = document.getElementById('mp-status-pill');
      const countEl = document.getElementById('mp-online-count');
      const labelEl = document.getElementById('mp-identity-label');
      const sess = this.auth ? this.auth.session : null;
      const connected = !!(this.multiplayer && this.multiplayer.connected);
      const onlineCount = this.multiplayer ? (this.multiplayer.onlineCount || 0) : 0;

      if (pill) {
        pill.classList.toggle('online', connected);
        pill.classList.toggle('guest', !!(sess && sess.mode === 'guest'));
      }
      if (countEl) {
        countEl.textContent = connected ? `${onlineCount}人在线` : (this.multiplayer ? this.multiplayer._statusText : '离线');
      }
      if (labelEl) {
        if (sess && sess.mode === 'account') {
          labelEl.textContent = sess.displayName || sess.username || '已登录';
        } else if (sess && sess.mode === 'guest') {
          labelEl.textContent = `${sess.displayName || '访客'} (访客)`;
        } else {
          labelEl.textContent = '未登录';
        }
      }
      this._renderMultiplayerDrawer();
    }

    _renderMultiplayerDrawer() {
      const nameEl = document.getElementById('mp-drawer-name');
      const metaEl = document.getElementById('mp-drawer-meta');
      const saveBtn = document.getElementById('btn-mp-save-now');
      const listEl = document.getElementById('mp-player-list');
      const roomCountEl = document.getElementById('mp-room-count');
      const sess = this.auth ? this.auth.session : null;

      if (nameEl) {
        if (sess && sess.mode === 'account') {
          nameEl.textContent = `🌟 ${sess.displayName} (@${sess.username})`;
        } else if (sess && sess.mode === 'guest') {
          nameEl.textContent = `🌿 ${sess.displayName}（访客）`;
        } else {
          nameEl.textContent = '尚未登录';
        }
      }
      if (metaEl) {
        if (sess && sess.mode === 'account') {
          metaEl.textContent = (sess.sessionCount && sess.sessionCount > 1)
            ? `PonyChat 账号多开中（${sess.sessionCount}/4） · 角色与原创 OC 自动云端保存`
            : 'PonyChat 账号模式 · 角色与原创 OC 自动云端保存';
        } else if (sess && sess.mode === 'guest') {
          metaEl.textContent = '访客模式 · 参与实时联机，但不保存角色与进度资料';
        } else {
          metaEl.textContent = '请登录 PonyChat 账号或选择访客身份进入';
        }
      }
      if (saveBtn) {
        saveBtn.hidden = !(sess && sess.mode === 'account');
      }

      const remotes = (this.multiplayer && this.multiplayer.getRemoteActors)
        ? this.multiplayer.getRemoteActors()
        : [];
      if (roomCountEl) {
        roomCountEl.textContent = String(remotes.length + (this.multiplayer && this.multiplayer.connected ? 1 : 0));
      }
      if (!listEl) return;
      listEl.innerHTML = '';
      if (!remotes.length) {
        const empty = document.createElement('div');
        empty.className = 'mp-empty';
        empty.textContent = this.multiplayer && this.multiplayer.connected
          ? '当前场景里暂时只有你一位小马，邀请朋友一起来逛小马谷吧 ✨'
          : '正在连接联机服务器...';
        listEl.appendChild(empty);
        return;
      }
      for (let i = 0; i < remotes.length; i++) {
        const rp = remotes[i];
        const row = document.createElement('div');
        row.className = 'mp-player-row';

        const info = document.createElement('div');
        info.className = 'mp-player-info';
        const title = document.createElement('div');
        title.className = 'mp-player-title';
        title.textContent = (rp.accountType === 'guest' ? '🌿 ' : '🌐 ') + (rp.displayName || rp.name);
        const sub = document.createElement('div');
        sub.className = 'mp-player-sub';
        sub.textContent = `${rp.accountType === 'guest' ? '访客' : 'PonyChat 账号'} · ${rp.ponyName || rp.charId}`;
        info.appendChild(title);
        info.appendChild(sub);

        const gotoBtn = document.createElement('button');
        gotoBtn.type = 'button';
        gotoBtn.className = 'mp-goto-btn';
        gotoBtn.textContent = '传送过去';
        gotoBtn.addEventListener('click', () => {
          this.teleportTo(rp.x + 18, rp.y + 6, rp.displayName || rp.name, false);
          this._closeDrawers();
        });

        row.appendChild(info);
        row.appendChild(gotoBtn);
        listEl.appendChild(row);
      }
    }

    get isNight() {
      return this.worldClock ? (this.worldClock.phase === 'night') : (TIME_MODES[this.timeIdx].id === 'night');
    }

    get marketClosed() {
      return this.isNight;
    }

    _marketPropId(prop) {
      return prop ? `${prop.key}@${prop.x},${prop.y}` : '';
    }

    isMarketPropClosed(prop) {
      if (!prop || !prop.sprite || !prop.sprite.closed) return false;
      if (this.closedMarketPropKeys) {
        return this.closedMarketPropKeys.has(this._marketPropId(prop));
      }
      if (!this.isNight) return false;
      if (this.nightOpenMarketKeys && this.nightOpenMarketKeys.has(this._marketPropId(prop))) return false;
      return true;
    }

    _staggerFrac(id, cycleIndex) {
      return (hashStr32(`${id}:${cycleIndex || 0}`) % 10000) / 10000;
    }

    _rollNightSchedule(rngOrCycle) {
      const rand = typeof rngOrCycle === 'function'
        ? rngOrCycle
        : (typeof rngOrCycle === 'number' ? makeSeededRng(rngOrCycle) : Math.random);
      const shuffle = (arr) => {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
        }
        return copy;
      };

      const props = (this.exteriorWorld && this.exteriorWorld.props) || [];
      const stalls = props.filter(p => p.key && p.key.startsWith('stall_') && p.sprite && p.sprite.closed);
      const tents = props.filter(p => p.key && p.key.startsWith('tent_') && p.sprite && p.sprite.closed);
      const openKeys = new Set();

      // Open roughly half of the market stalls at night, randomizing BOTH count (5..10 of 15) and positions each cycle!
      if (stalls.length > 0) {
        const minOpen = Math.max(1, Math.floor(stalls.length * 0.35));
        const maxOpen = Math.min(stalls.length - 1, Math.ceil(stalls.length * 0.65));
        const openCount = minOpen + Math.floor(rand() * (maxOpen - minOpen + 1));
        const picked = shuffle(stalls).slice(0, openCount);
        for (let i = 0; i < picked.length; i++) openKeys.add(this._marketPropId(picked[i]));
      }
      // Also randomly keep 1..3 conical market tents open for night market atmosphere
      if (tents.length > 0) {
        const minT = 1;
        const maxT = Math.max(1, Math.min(tents.length - 1, Math.ceil(tents.length * 0.75)));
        const openTents = minT + Math.floor(rand() * (maxT - minT + 1));
        const pickedTents = shuffle(tents).slice(0, openTents);
        for (let i = 0; i < pickedTents.length; i++) openKeys.add(this._marketPropId(pickedTents[i]));
      }
      this.nightOpenMarketKeys = openKeys;

      // Most Ponyville residents return inside their own homes at night; only a small random portion stays outside!
      const outdoorIds = new Set();
      const allExt = this.exteriorNPCs || [];
      const nonVendorResidents = allExt.filter(n => n.isResident && !n.isStallKeeper);
      const certifiedNpcs = allExt.filter(n => !n.isResident);

      if (nonVendorResidents.length > 0) {
        const frac = 0.10 + rand() * 0.06;
        const stayOutCount = Math.max(2, Math.round(nonVendorResidents.length * frac));
        const pickedRes = shuffle(nonVendorResidents).slice(0, stayOutCount);
        for (let i = 0; i < pickedRes.length; i++) outdoorIds.add(pickedRes[i].charId);
      }

      if (certifiedNpcs.length > 0) {
        const others = [];
        for (let i = 0; i < certifiedNpcs.length; i++) {
          const n = certifiedNpcs[i];
          if (n.charId === 'princess_luna') outdoorIds.add(n.charId);
          else others.push(n);
        }
        const fracC = 0.15 + rand() * 0.10;
        const stayOutCert = Math.max(1, Math.round(others.length * fracC));
        const pickedCert = shuffle(others).slice(0, stayOutCert);
        for (let i = 0; i < pickedCert.length; i++) outdoorIds.add(pickedCert[i].charId);
      }

      this.nightOutdoorNpcIds = outdoorIds;
      if (typeof rngOrCycle === 'number') this._scheduleCycleIndex = rngOrCycle;
    }

    _isNpcOutdoorsAtNight(npc) {
      if (!npc) return false;
      if (npc.isStallKeeper) {
        const sid = this._marketPropId(npc.assignedStall);
        return !!(sid && this.nightOpenMarketKeys && this.nightOpenMarketKeys.has(sid));
      }
      return !!(this.nightOutdoorNpcIds && this.nightOutdoorNpcIds.has(npc.charId));
    }

    _getNightCycleIndexForClock(clock) {
      // During Dawn (0:00-3:00), residents are waking up from the night that JUST ended (cycleIndex - 1)!
      // During Day/Dusk/Night (3:00-30:00), we use the current cycleIndex's night schedule.
      if (!clock) return 0;
      return clock.phase === 'dawn' ? (clock.cycleIndex - 1) : clock.cycleIndex;
    }

    _ensureNightScheduleForClock(clock) {
      const targetCycle = this._getNightCycleIndexForClock(clock);
      if (this._scheduleCycleIndex !== targetCycle || !this.nightOpenMarketKeys || !this.nightOutdoorNpcIds) {
        this._rollNightSchedule(targetCycle);
      }
    }

    _findCommuteRoute(fromPt, toPt, useFullNav) {
      if (useFullNav && this.exteriorNavigator && this.exteriorWorld) {
        const start = this.exteriorWorld.isBlocked(fromPt.x, fromPt.y, 9, true)
          ? this.exteriorWorld.findNearestWalkable(fromPt.x, fromPt.y, true)
          : { x: fromPt.x, y: fromPt.y };
        const end = this.exteriorWorld.isBlocked(toPt.x, toPt.y, 9, true)
          ? this.exteriorWorld.findNearestWalkable(toPt.x, toPt.y, true)
          : { x: toPt.x, y: toPt.y };
        const route = this.exteriorNavigator.findRoute(start, end);
        if (route && route.length) {
          route[route.length - 1] = { x: toPt.x, y: toPt.y };
          return route;
        }
      }
      return [{ x: toPt.x, y: toPt.y }];
    }

    _rebuildVisibleExteriorNPCs() {
      if (this.world && this.world.isInterior) return;
      const list = [];
      const activeIds = new Set();
      const all = this.exteriorNPCs || [];
      for (let i = 0; i < all.length; i++) {
        const npc = all[i];
        if (npc.lifeState !== 'indoors' || npc._doorFadeDir < 0) {
          list.push(npc);
          activeIds.add(npc.id);
        }
      }
      this.npcs = list;
      if (this.conversation && (!activeIds.has(this.conversation.first.id) || !activeIds.has(this.conversation.second.id))) {
        const { first, second } = this.conversation;
        first.chatHold = second.chatHold = 0;
        this.conversation = null;
      }
      if (this.selectedActorId && !activeIds.has(this.selectedActorId)) this.selectedActorId = null;
      if (this.hoveredActorId && !activeIds.has(this.hoveredActorId)) this.hoveredActorId = null;
    }

    _beginNpcGoingHome(npc, clock) {
      if (!npc || npc.lifeState === 'going_home' || npc.lifeState === 'indoors') return;
      const door = npc.homeDoor || { x: npc.homeX, y: npc.homeY };
      npc.lifeState = 'going_home';
      npc.doorFade = 1.0;
      npc._doorFadeDir = 0;
      if (npc.isStallKeeper && npc.assignedStall) {
        const sid = this._marketPropId(npc.assignedStall);
        if (sid && this.closedMarketPropKeys) this.closedMarketPropKeys.add(sid);
        // Step just south/clear of the wooden counter bar before walking home
        if (Math.abs(npc.y - (npc.assignedStall.y - 2)) < 6) {
          npc.y = npc.assignedStall.y + 10;
        }
      }
      const dist = Math.hypot(door.x - npc.x, door.y - npc.y);
      const speed = npc.isStallKeeper ? Math.max(52, Math.min(84, dist / 28)) : 38;
      const route = this._findCommuteRoute({ x: npc.x, y: npc.y }, door, npc.isStallKeeper || dist > 160);
      if (this.player && !this.world.isInterior && Math.hypot(this.player.x - npc.x, this.player.y - npc.y) < 170 && !npc.speech) {
        const lines = npc.isStallKeeper
          ? ['收摊啦，回家歇歇去咯~ 🌇', '天色不早了，明天早市见！🏮']
          : ['天快黑啦，回家休息去咯~ 🌇', '傍晚有点凉了，该回家啦 🏠'];
        npc.say(lines[hashStr32(npc.id) % lines.length], 4.2);
      }
      npc.startCommute(door, {
        route,
        speed,
        onArrive: () => {
          const finishEnter = () => {
            npc.lifeState = 'indoors';
            npc.doorFade = 1.0;
            npc._doorFadeDir = 0;
            npc.speech = null;
            npc.vx = npc.vy = 0;
            npc.aiState = 'idle';
            npc.aiTarget = null;
            npc.x = door.x;
            npc.y = door.y;
            this._rebuildVisibleExteriorNPCs();
            this._onNpcEnteredHome(npc);
          };
          if (!this.world.isInterior && this.player && Math.hypot(this.player.x - door.x, this.player.y - door.y) < 320) {
            npc.startDoorFade(-1, finishEnter);
          } else {
            finishEnter();
          }
        }
      });
    }

    _beginNpcLeavingHome(npc) {
      if (!npc || npc.lifeState !== 'indoors') return;
      const door = npc.homeDoor || { x: npc.homeX, y: npc.homeY };
      const target = npc.daySpot || { x: npc.homeX, y: npc.homeY };
      npc.lifeState = 'leaving_home';
      npc.x = door.x;
      npc.y = door.y;
      npc.vx = npc.vy = 0;
      npc.speech = null;
      npc.startDoorFade(1);
      this._rebuildVisibleExteriorNPCs();
      this._onNpcLeftHome(npc);

      const dist = Math.hypot(target.x - door.x, target.y - door.y);
      const speed = npc.isStallKeeper ? Math.max(54, Math.min(86, dist / 28)) : 38;
      const route = this._findCommuteRoute(door, target, npc.isStallKeeper || dist > 160);
      npc.startCommute(target, {
        route,
        speed,
        onArrive: () => {
          npc.lifeState = 'outdoors';
          npc.doorFade = 1.0;
          npc._doorFadeDir = 0;
          npc.x = target.x;
          npc.y = target.y;
          npc.vx = npc.vy = 0;
          npc.aiState = 'idle';
          npc.aiTimer = 1.5 + Math.random() * 2.5;
          if (npc.isStallKeeper && npc.assignedStall) {
            const sid = this._marketPropId(npc.assignedStall);
            if (sid && this.closedMarketPropKeys) this.closedMarketPropKeys.delete(sid);
            if (!this.world.isInterior && this.fx && this.player && Math.hypot(this.player.x - target.x, this.player.y - target.y) < 260) {
              this.fx.addSparkles(npc.assignedStall.x, npc.assignedStall.y - 16, '#ffe985', 8);
              if (!npc.speech) npc.say('早安小马谷！新一天开市啦~ 🌅✨', 4.5);
            }
          }
        }
      });
    }

    _onNpcEnteredHome(extNpc) {
      if (!extNpc || !this.world || !this.world.isInterior || !this.activeInteriorId) return;
      if (extNpc.restHomeId !== this.activeInteriorId) return;
      if (this.npcs.some(n => n.charId === extNpc.charId)) return;
      const room = this.world;
      const spx = room.spawn ? room.spawn.x : (room.w || 520) * 0.5;
      const spy = room.spawn ? room.spawn.y : (room.h || 420) * 0.82;
      const dest = this._pickIndoorSpot(room, this.npcs.map(n => ({ x: n.x, y: n.y })), this.npcs.length);
      const actor = new PonyActor({
        id: (extNpc.isResident ? 'res_' : 'npc_') + extNpc.charId,
        charId: extNpc.charId,
        isPlayer: false,
        isResident: extNpc.isResident,
        homeId: room.id,
        restHomeId: room.id,
        homeLabel: extNpc.homeLabel || (room.meta && room.meta.zhName) || '',
        wanderRadius: 24,
        name: extNpc.name,
        enName: extNpc.enName,
        greetings: ['回来啦~ 外面天黑了，在家里暖和多了 🌙✨', ...(extNpc.greetings || [])],
        x: spx,
        y: spy,
        facingRight: dest.x >= spx,
        config: extNpc.config
      });
      actor.startDoorFade(1);
      actor.say('回来啦~ 外面天黑了呢 🌙', 4.0);
      actor.startCommute(dest, {
        speed: 36,
        onArrive: () => {
          actor.homeX = dest.x;
          actor.homeY = dest.y;
          actor.posture = (this.npcs.length % 2 === 0) ? 'sit' : 'stand';
        }
      });
      this.npcs.push(actor);
    }

    _onNpcLeftHome(extNpc) {
      if (!extNpc || !this.world || !this.world.isInterior || !this.activeInteriorId) return;
      if (extNpc.restHomeId !== this.activeInteriorId) return;
      const indoor = this.npcs.find(n => n.charId === extNpc.charId);
      if (!indoor || indoor._leavingInterior) return;
      indoor._leavingInterior = true;
      const room = this.world;
      const exitPt = room.exitZone ? { x: room.exitZone.x, y: room.exitZone.y } : (room.spawn || { x: indoor.x, y: indoor.y });
      indoor.say(extNpc.isStallKeeper ? '天亮啦，去集市开摊咯~ 🌅' : '早安！天亮出门逛逛去~ 🌅', 3.6);
      indoor.startCommute(exitPt, {
        speed: 38,
        onArrive: () => {
          indoor.startDoorFade(-1, () => {
            const idx = this.npcs.indexOf(indoor);
            if (idx >= 0) this.npcs.splice(idx, 1);
          });
        }
      });
    }

    _initTownLifecycleForClock(clock) {
      if (!clock) return;
      this._ensureNightScheduleForClock(clock);
      this.closedMarketPropKeys = new Set();
      const props = (this.exteriorWorld && this.exteriorWorld.props) || [];
      const marketProps = props.filter(p => p.key && (p.key.startsWith('stall_') || p.key.startsWith('tent_')) && p.sprite && p.sprite.closed);
      const all = this.exteriorNPCs || [];
      const cyc = this._scheduleCycleIndex || 0;
      const sec = clock.cycleSec;

      if (clock.phase === 'day') {
        for (let i = 0; i < all.length; i++) {
          const npc = all[i];
          npc.clearCommute();
          npc.lifeState = 'outdoors';
          npc.doorFade = 1.0;
          npc._doorFadeDir = 0;
          if (npc.daySpot) { npc.x = npc.daySpot.x; npc.y = npc.daySpot.y; }
        }
      } else if (clock.phase === 'night') {
        const nightProg = clock.phaseProgress || 0;
        for (let i = 0; i < marketProps.length; i++) {
          const sid = this._marketPropId(marketProps[i]);
          const lateCloseProg = 0.44 + this._staggerFrac(sid, cyc) * 0.12; // ~23:40 - 00:50
          if (!this.nightOpenMarketKeys.has(sid) || nightProg >= lateCloseProg) {
            this.closedMarketPropKeys.add(sid);
          }
        }
        for (let i = 0; i < all.length; i++) {
          const npc = all[i];
          npc.clearCommute();
          npc.doorFade = 1.0;
          npc._doorFadeDir = 0;
          const stallClosed = npc.isStallKeeper && npc.assignedStall &&
            this.closedMarketPropKeys.has(this._marketPropId(npc.assignedStall));
          if (this._isNpcOutdoorsAtNight(npc) && !stallClosed) {
            npc.lifeState = 'outdoors';
            if (npc.daySpot) { npc.x = npc.daySpot.x; npc.y = npc.daySpot.y; }
          } else {
            npc.lifeState = 'indoors';
            const door = npc.homeDoor || npc.daySpot;
            if (door) { npc.x = door.x; npc.y = door.y; }
          }
        }
      } else if (clock.phase === 'dusk') {
        for (let i = 0; i < marketProps.length; i++) {
          const mp = marketProps[i];
          const sid = this._marketPropId(mp);
          if (this.nightOpenMarketKeys.has(sid)) continue;
          const closeSec = 1028 + this._staggerFrac(sid, cyc) * 117; // 17:08 - 19:05
          if (sec >= closeSec) this.closedMarketPropKeys.add(sid);
        }
        for (let i = 0; i < all.length; i++) {
          const npc = all[i];
          npc.clearCommute();
          npc.doorFade = 1.0;
          npc._doorFadeDir = 0;
          if (this._isNpcOutdoorsAtNight(npc)) {
            npc.lifeState = 'outdoors';
            continue;
          }
          const departSec = npc.isStallKeeper && npc.assignedStall
            ? (1028 + this._staggerFrac(this._marketPropId(npc.assignedStall), cyc) * 117)
            : (1026 + this._staggerFrac(npc.charId, cyc) * 139);
          if (sec >= departSec + 32) {
            npc.lifeState = 'indoors';
            const door = npc.homeDoor || npc.daySpot;
            if (door) { npc.x = door.x; npc.y = door.y; }
          } else if (sec >= departSec) {
            npc.lifeState = 'outdoors';
            this._beginNpcGoingHome(npc, clock);
          } else {
            npc.lifeState = 'outdoors';
          }
        }
      } else if (clock.phase === 'dawn') {
        const vendorByStall = new Map();
        for (let i = 0; i < all.length; i++) {
          if (all[i].isStallKeeper && all[i].assignedStall) {
            vendorByStall.set(this._marketPropId(all[i].assignedStall), all[i]);
          }
        }
        for (let i = 0; i < all.length; i++) {
          const npc = all[i];
          npc.clearCommute();
          npc.doorFade = 1.0;
          npc._doorFadeDir = 0;
          if (this._isNpcOutdoorsAtNight(npc) && !npc.isStallKeeper) {
            npc.lifeState = 'outdoors';
            if (npc.daySpot) { npc.x = npc.daySpot.x; npc.y = npc.daySpot.y; }
            continue;
          }
          const wakeSec = npc.isStallKeeper
            ? (6 + this._staggerFrac(npc.charId, cyc) * 89)    // 0:06 - 1:35
            : (8 + this._staggerFrac(npc.charId, cyc) * 147);  // 0:08 - 2:35
          if (sec >= wakeSec + 35) {
            npc.lifeState = 'outdoors';
            if (npc.daySpot) { npc.x = npc.daySpot.x; npc.y = npc.daySpot.y; }
          } else if (sec >= wakeSec) {
            npc.lifeState = 'indoors';
            this._beginNpcLeavingHome(npc);
          } else {
            npc.lifeState = 'indoors';
            const door = npc.homeDoor || npc.daySpot;
            if (door) { npc.x = door.x; npc.y = door.y; }
          }
        }
        for (let i = 0; i < marketProps.length; i++) {
          const mp = marketProps[i];
          const sid = this._marketPropId(mp);
          // All market stalls (including night-market stalls) packed up in late night and reopen after dawn!
          const v = vendorByStall.get(sid);
          if (v) {
            if (v.lifeState !== 'outdoors') this.closedMarketPropKeys.add(sid);
          } else {
            const openSec = 40 + this._staggerFrac(sid, cyc) * 110;
            if (sec < openSec) this.closedMarketPropKeys.add(sid);
          }
        }
      }

      if (this.world && this.world.isInterior) {
        this._spawnInteriorResidents(this.world);
      } else {
        this._rebuildVisibleExteriorNPCs();
      }
    }

    _updateWorldClockAndTown(dt, nowMsOverride) {
      const clock = computeWorldClock ? computeWorldClock(nowMsOverride) : this.worldClock;
      if (!clock) return;
      const prevPhase = this.worldClock ? this.worldClock.phase : clock.phase;
      const prevTimeIdx = this.timeIdx;
      const prevBgmTimeIdx = this.worldClock ? this.worldClock.bgmTimeIdx : clock.bgmTimeIdx;
      this.worldClock = clock;
      this.timeIdx = clock.timeIdx;

      this._ensureNightScheduleForClock(clock);
      const cyc = this._scheduleCycleIndex || 0;
      const sec = clock.cycleSec;
      const all = this.exteriorNPCs || [];
      const props = (this.exteriorWorld && this.exteriorWorld.props) || [];

      if (clock.phase === 'dusk') {
        // Stagger closing non-night stalls/tents and send homebound residents walking to their doors!
        for (let i = 0; i < props.length; i++) {
          const p = props[i];
          if (!p.key || (!p.key.startsWith('stall_') && !p.key.startsWith('tent_')) || !p.sprite || !p.sprite.closed) continue;
          const sid = this._marketPropId(p);
          if (this.nightOpenMarketKeys.has(sid) || this.closedMarketPropKeys.has(sid)) continue;
          const closeSec = 1028 + this._staggerFrac(sid, cyc) * 117;
          if (sec >= closeSec) this.closedMarketPropKeys.add(sid);
        }
        for (let i = 0; i < all.length; i++) {
          const npc = all[i];
          if (this._isNpcOutdoorsAtNight(npc)) continue;
          if (npc.lifeState === 'outdoors') {
            const departSec = npc.isStallKeeper && npc.assignedStall
              ? (1028 + this._staggerFrac(this._marketPropId(npc.assignedStall), cyc) * 117)
              : (1026 + this._staggerFrac(npc.charId, cyc) * 139);
            if (sec >= departSec) this._beginNpcGoingHome(npc, clock);
          }
        }
      } else if (clock.phase === 'night') {
        // Early night: non-night stalls closed; late night (~23:40-00:50): ALL remaining market stalls & tents pack up!
        const nightProg = clock.phaseProgress || 0;
        for (let i = 0; i < props.length; i++) {
          const p = props[i];
          if (!p.key || (!p.key.startsWith('stall_') && !p.key.startsWith('tent_')) || !p.sprite || !p.sprite.closed) continue;
          const sid = this._marketPropId(p);
          const lateCloseProg = 0.44 + this._staggerFrac(sid, cyc) * 0.12;
          if (!this.nightOpenMarketKeys.has(sid) || nightProg >= lateCloseProg) {
            this.closedMarketPropKeys.add(sid);
          }
        }
        for (let i = 0; i < all.length; i++) {
          const npc = all[i];
          const stallClosed = npc.isStallKeeper && npc.assignedStall &&
            this.closedMarketPropKeys.has(this._marketPropId(npc.assignedStall));
          if (this._isNpcOutdoorsAtNight(npc) && !stallClosed) continue;
          if (npc.lifeState === 'outdoors') {
            this._beginNpcGoingHome(npc, clock);
          } else if (npc.lifeState === 'going_home' && (sec >= 1225 && !this._isNpcOutdoorsAtNight(npc) || nightProg >= 0.62)) {
            // Gentle arrival guarantee if a far commuter was still wrapping up
            npc.clearCommute();
            npc.lifeState = 'indoors';
            npc.doorFade = 1.0;
            npc._doorFadeDir = 0;
            if (npc.homeDoor) { npc.x = npc.homeDoor.x; npc.y = npc.homeDoor.y; }
            this._rebuildVisibleExteriorNPCs();
            this._onNpcEnteredHome(npc);
          }
        }
      } else if (clock.phase === 'dawn') {
        // Stagger residents stepping out of their doors & stall keepers walking to open the market!
        for (let i = 0; i < all.length; i++) {
          const npc = all[i];
          if (npc.lifeState === 'indoors') {
            const wakeSec = npc.isStallKeeper
              ? (6 + this._staggerFrac(npc.charId, cyc) * 89)
              : (8 + this._staggerFrac(npc.charId, cyc) * 147);
            if (sec >= wakeSec) this._beginNpcLeavingHome(npc);
          } else if (npc.lifeState === 'leaving_home' && sec >= 170) {
            npc.clearCommute();
            npc.lifeState = 'outdoors';
            npc.doorFade = 1.0;
            npc._doorFadeDir = 0;
            if (npc.daySpot) { npc.x = npc.daySpot.x; npc.y = npc.daySpot.y; }
            if (npc.isStallKeeper && npc.assignedStall) {
              this.closedMarketPropKeys.delete(this._marketPropId(npc.assignedStall));
            }
          }
        }
        // Open untended stalls & closed tents smoothly across Dawn
        for (let i = 0; i < props.length; i++) {
          const p = props[i];
          if (!p.key || (!p.key.startsWith('stall_') && !p.key.startsWith('tent_')) || !p.sprite || !p.sprite.closed) continue;
          const sid = this._marketPropId(p);
          if (!this.closedMarketPropKeys.has(sid)) continue;
          const hasVendor = all.some(n => n.isStallKeeper && n.assignedStall === p);
          if (!hasVendor) {
            const openSec = 40 + this._staggerFrac(sid, cyc) * 110;
            if (sec >= openSec) this.closedMarketPropKeys.delete(sid);
          } else if (sec >= 172) {
            this.closedMarketPropKeys.delete(sid);
          }
        }
      } else {
        // Full Day (3:00-17:00): market 100% open and all residents outdoors
        if (this.closedMarketPropKeys.size > 0) this.closedMarketPropKeys.clear();
        for (let i = 0; i < all.length; i++) {
          const npc = all[i];
          if (npc.lifeState === 'indoors') {
            this._beginNpcLeavingHome(npc);
          } else if (npc.lifeState === 'leaving_home' && sec >= 210) {
            npc.clearCommute();
            npc.lifeState = 'outdoors';
            npc.doorFade = 1.0;
            npc._doorFadeDir = 0;
            if (npc.daySpot) { npc.x = npc.daySpot.x; npc.y = npc.daySpot.y; }
          }
        }
      }

      // While the player is inside an interior, still advance exterior commuters smoothly in background!
      if (this.world && this.world.isInterior && dt > 0) {
        for (let i = 0; i < all.length; i++) {
          const npc = all[i];
          if (npc.commuteRoute || npc._doorFadeDir !== 0) {
            npc.updateCommute(dt, this.exteriorWorld, false);
          }
        }
      }

      if (clock.phase !== prevPhase || clock.timeIdx !== prevTimeIdx) {
        this._lastClockPhase = clock.phase;
        if ((prevTimeIdx === 2) !== (clock.timeIdx === 2)) {
          this._initWeather();
        }
        this._syncHUD();
      }
      if (clock.bgmTimeIdx !== prevBgmTimeIdx) {
        this._syncBgmScene(false);
      }
      // Refresh read-only clock readout smoothly whenever in-game HH:MM ticks
      const clockKey = `${clock.phase}|${clock.gameTimeText}`;
      if (clockKey !== this._lastClockHudText) {
        this._lastClockHudText = clockKey;
        if (this._syncClockPill) this._syncClockPill();
      }
    }

    _spawnAllNPCs() {
      for (const npc of this.npcs) npc.releaseSeat();
      this.conversation = null;
      this.npcs = [];

      // Map houseId -> House (exact front door coordinates) & certified character ID -> home ID/label
      const houseById = new Map();
      const certHomeId = new Map();
      const certHomeLabel = new Map();
      const resMod = global.PonyvilleResidents;
      if (resMod && resMod.HOUSES) {
        for (let i = 0; i < resMod.HOUSES.length; i++) {
          const h = resMod.HOUSES[i];
          houseById.set(h.id, h);
          if (h.certifiedIds) {
            for (const cid of h.certifiedIds) {
              certHomeId.set(cid, h.id);
              certHomeLabel.set(cid, h.label);
            }
          }
        }
      }
      const resolveDoor = (hId, fallbackPt) => {
        const h = hId ? houseById.get(hId) : null;
        if (h && typeof h.doorX === 'number' && typeof h.doorY === 'number') {
          return this.exteriorWorld.findNearestWalkable(h.doorX, h.doorY, false);
        }
        return fallbackPt ? { x: fallbackPt.x, y: fallbackPt.y } : null;
      };

      const roster = (global.CertifiedPonies && global.CertifiedPonies.ROSTER) || [];
      for (let i = 0; i < roster.length; i++) {
        const ch = roster[i];
        // Keep ALL 27 certified NPCs in the world even when the player chooses the same character!
        const sx = ch.spawn ? global.PonyvilleWorld.pctX(ch.spawn.xPct) : global.PonyvilleWorld.pctX(47);
        const sy = ch.spawn ? global.PonyvilleWorld.pctY(ch.spawn.yPct) : global.PonyvilleWorld.pctY(53);
        const safe = this.exteriorWorld.findNearestWalkable(sx, sy);
        const hId = certHomeId.get(ch.id) || '';
        const restHomeId = hId || VISITOR_REST_HOMES[ch.id] || '';
        const homeDoor = resolveDoor(restHomeId, safe);
        this.npcs.push(new PonyActor({
          id: 'npc_' + ch.id,
          charId: ch.id,
          isPlayer: false,
          isResident: false,
          homeId: hId,
          restHomeId,
          homeDoor,
          daySpot: { x: safe.x, y: safe.y },
          homeLabel: certHomeLabel.get(ch.id) || (restHomeId && houseById.get(restHomeId) ? houseById.get(restHomeId).label : ''),
          name: ch.zhName,
          enName: ch.enName,
          greetings: ch.greetings,
          x: safe.x,
          y: safe.y,
          facingRight: i % 2 === 0,
          config: ch.config
        }));
      }

      // Spawn all 138 fixed Ponyville residents + assign local villagers to tend market stalls (1-2 stalls left untended!)
      if (resMod && resMod.RESIDENTS) {
        const marketStalls = (this.world.props || []).filter(p => p.key && p.key.startsWith('stall_'));
        // Leave 2 stalls untended for natural lived-in market rhythm (e.g., vendor stepped out for cider!)
        const emptyStallIndices = new Set([5, 13]);
        const tendedStalls = marketStalls.filter((_, idx) => !emptyStallIndices.has(idx));
        const stallGreetingsByKey = {
          stall_apples: [
            '新鲜脆甜的小马谷红苹果和金苹果，刚从甜苹果园拉来哒！🍎',
            '还有现榨的甜苹果汁，来尝一口吧！🍏✨'
          ],
          stall_quills: [
            '欢迎光临羽毛笔专摊！天鹅绒羽笔、鎏金笔尖和星光蓝墨水应有尽有 🪶✨',
            '给公主写友谊报告还是记日记？挑一支最顺手的羽毛笔带走吧！📜🖋️'
          ],
          stall_flowers: [
            '清晨刚沾露水的鲜花与盆栽，带一束点亮小屋吧！🌸🌿',
            '小马谷花摊欢迎光临，今天的鲜花开得特别灿烂！🌼'
          ],
          stall_lanterns: [
            '欢迎光临星月灯笼奇珍亭！提灯、星光瓶和丝带卷轴都在这儿 ✨🏮',
            '挑一盏暖融融的小提灯照亮今晚的散步吧！💜'
          ],
          stall_bakery: [
            '刚出炉的蓝莓纸杯蛋糕、金色扭结面包和脆皮法棍，趁热尝尝！🧁🥨',
            '集市限定的蜂蜜燕麦饼干，配热茶最棒啦！🍪'
          ],
          stall_carrots: [
            '刚拔出土的脆甜大胡萝卜、紫甘蓝和嫩生菜，新鲜水灵！🥕🥬',
            '买一捆甜胡萝卜回去煲汤吧，超香的！🥕✨'
          ],
          stall_honey: [
            '小马谷百花纯蜂蜜和自制浆果果酱，甜到心里哒！🍯🐝',
            '涂在热吐司上最绝的琥珀蜂巢蜜，来一罐吧！✨'
          ],
          stall_ribbons: [
            '柔滑彩绸布匹、蕾丝丝带和定制蝴蝶结，缝衣配饰全都有！🎀🧵',
            '来看看新到的马卡龙色缎带吧，珍奇小姐都常来挑货呢 ✨'
          ],
          stall_books: [
            '二手奇幻小说、星象羊皮卷和古老魔法札记，慢慢翻看哦 📖🔭',
            '也许能在这堆旧书里淘到紫悦都没读过的绝版孤本！✨'
          ],
          stall_tea: [
            '现泡洋甘菊花茶、薄荷青茶和青花瓷茶具，歇歇脚喝一杯吧 🍵🌿',
            '带一罐小马谷芳草茶回家，下午茶时光更惬意！☕'
          ],
          stall_pottery: [
            '手工拉坯的青花大陶瓶、赤陶花盆和彩釉杯碟，件件独一无二 🏺✨',
            '刚出窑的彩釉水壶，摆在窗台插花最漂亮啦！'
          ],
          stall_cheese: [
            '农庄熟成黄金大孔奶酪、白干酪和橡木桶酿苹果酒！🧀🍺',
            '切一块香浓奶酪配脆面包，简直是绝配！✨'
          ],
          stall_crystals: [
            '晶莹剔透的紫水晶、青蓝宝石和手工银饰，在阳光下会闪光哦 💎✨',
            '挑一颗合眼缘的幸运矿石带在身边吧！'
          ],
          stall_music: [
            '金色竖琴、手工小鲁特琴、手鼓和经典交响乐谱都在这里 🎵🎻',
            '想学一首小马谷圆舞曲吗？来挑本新乐谱吧！🎼'
          ],
          stall_toys: [
            '彩色风车、软乎乎的小马毛绒玩偶和欢乐糖果陀螺，大小朋友都爱！🪁🧸',
            '转一转七彩小风车，把好心情带回家吧！🌈✨'
          ],
          stall_red: ['新鲜脆甜的小马谷红苹果，刚从果园拉来哒！🍎'],
          stall_blue: ['刚出炉的纸杯蛋糕和面包，趁热尝尝！🧁'],
          stall_green: ['清晨刚沾露水的鲜花，带一束回家吧！🌸'],
          stall_purple: ['欢迎光临奇珍杂货摊！✨🏮']
        };
        // Deterministically match preferred vendor/craft residents (then nearby townsfolk) to tended stalls!
        const preferredVendorIds = [
          'golden_harvest', 'carrot_top', 'apple_fritter', 'berry_punch', 'cherry_berry',
          'roseluck', 'daisy', 'lily_valley', 'bon_bon', 'saffron_masala',
          'caramel', 'junebug', 'minuette', 'lyra', 'sea_swirl', 'twinkleshine', 'lemon_hearts'
        ];
        const stallAssignment = new Map(); // resident.id -> stall prop
        const usedResidents = new Set();
        const resById = new Map();
        for (let i = 0; i < resMod.RESIDENTS.length; i++) resById.set(resMod.RESIDENTS[i].id, resMod.RESIDENTS[i]);

        for (let si = 0; si < tendedStalls.length; si++) {
          const st = tendedStalls[si];
          let chosen = null;
          for (let pi = 0; pi < preferredVendorIds.length; pi++) {
            const cand = resById.get(preferredVendorIds[pi]);
            if (cand && !usedResidents.has(cand.id)) {
              chosen = cand; break;
            }
          }
          if (!chosen) {
            // Pick closest unassigned local resident to the marketplace
            let bestD = Infinity;
            for (let ri = 0; ri < resMod.RESIDENTS.length; ri++) {
              const cand = resMod.RESIDENTS[ri];
              if (usedResidents.has(cand.id)) continue;
              const d = Math.hypot((cand.spawnX || 0) - st.x, (cand.spawnY || 0) - st.y);
              if (d < bestD) { bestD = d; chosen = cand; }
            }
          }
          if (chosen) {
            usedResidents.add(chosen.id);
            stallAssignment.set(chosen.id, st);
          }
        }

        for (let i = 0; i < resMod.RESIDENTS.length; i++) {
          const r = resMod.RESIDENTS[i];
          const assignedStall = stallAssignment.get(r.id) || null;
          let spawnPt;
          let stallBounds = null;
          if (assignedStall) {
            // Stand snugly right behind the wooden counter (y = stall.y - 2) so the vendor's full
            // smiling face, eyes & mane are clearly framed between the countertop produce & raised awning!
            spawnPt = { x: assignedStall.x, y: assignedStall.y - 2 };
            stallBounds = { minX: assignedStall.x - 11, maxX: assignedStall.x + 11, y: assignedStall.y - 2 };
          } else {
            spawnPt = this.world.isBlocked(r.spawnX, r.spawnY, 9)
              ? this.world.findNearestWalkable(r.spawnX, r.spawnY)
              : { x: r.spawnX, y: r.spawnY };
          }
          const greetList = assignedStall
            ? [...(stallGreetingsByKey[assignedStall.key] || []), ...(r.greetings || [])]
            : r.greetings;
          const homeDoor = resolveDoor(r.homeId, spawnPt);
          this.npcs.push(new PonyActor({
            id: 'res_' + r.id,
            charId: r.id,
            isPlayer: false,
            isResident: true,
            isStallKeeper: !!assignedStall,
            assignedStall,
            stallBounds,
            homeId: r.homeId,
            restHomeId: r.homeId,
            homeDoor,
            daySpot: { x: spawnPt.x, y: spawnPt.y },
            homeLabel: assignedStall ? '小马谷中心集市摊位' : r.homeLabel,
            role: assignedStall ? '集市摊主' : r.role,
            wanderRadius: assignedStall ? 10 : 52,
            name: r.zhName,
            enName: r.enName,
            greetings: greetList,
            x: spawnPt.x,
            y: spawnPt.y,
            facingRight: assignedStall ? (i % 2 === 0) : !!r.facingRight,
            config: r.config
          }));
        }
      }

      this.exteriorNPCs = this.npcs;
      this._initTownLifecycleForClock(this.worldClock);
    }

    _syncMarketVendors(forceReroll) {
      if (forceReroll) {
        this._rollNightSchedule();
      }
      if (this.worldClock) {
        this._initTownLifecycleForClock(this.worldClock);
      } else {
        this._rebuildVisibleExteriorNPCs();
      }
    }

    _getInterior(id) {
      if (!global.PonyvilleInteriors || !global.PonyvilleInteriors.createInteriorWorld) return null;
      let room = this.interiorCache.get(id);
      if (!room) {
        room = global.PonyvilleInteriors.createInteriorWorld(id);
        if (room) {
          room.setSeason(this.season);
          if (room.id === 'bowling_alley') this._configureBowlingRoom(room);
          this.interiorCache.set(id, room);
        }
      }
      return room;
    }

    _configureBowlingRoom(room) {
      const racks = room.props.filter(prop => prop.key === 'bowl_pin_rack')
        .sort((left, right) => left.x - right.x);
      room.bowlingLanes = racks.map((rack, index) => ({ number: index + 1, x: rack.x }));
      room.interactables = room.interactables.filter(item => item.id !== 'bowl_strike_lane');
      const ballReturns = room.props.filter(prop => prop.key === 'bowl_ball_return');
      for (const [index, rack] of ballReturns.entries()) {
        room.interactables.push({
          id: 'bowl_ball_pickup_' + (index + 1),
          bowlingPickup: true,
          x: rack.x,
          y: rack.y,
          r: 42,
          label: '衔起保龄球',
          icon: '🎳'
        });
      }
      room._bakeMinimap();
    }

    _setBowlingRoom(room) {
      this.bowling?.dispose();
      this.bowling = room.bowlingLanes
        ? new global.PonyvilleBowling.BowlingSession(this, room)
        : null;
      if (this.bowling && document.activeElement?.closest('.drawer:not(.open)')) {
        document.activeElement.blur();
      }
    }

    _pickIndoorSpot(room, placedPts, idx) {
      const rw = room.w || 520;
      const rh = room.h || 420;
      const spx = room.spawn ? room.spawn.x : rw * 0.5;
      const spy = room.spawn ? room.spawn.y : rh * 0.85;
      const ex = room.exitZone ? room.exitZone.x : spx;
      const ey = room.exitZone ? room.exitZone.y : spy;
      const candidates = [
        [rw * 0.36, rh * 0.58], [rw * 0.64, rh * 0.58],
        [rw * 0.48, rh * 0.52], [rw * 0.30, rh * 0.70],
        [rw * 0.70, rh * 0.70], [rw * 0.50, rh * 0.68],
        [rw * 0.42, rh * 0.30], [rw * 0.58, rh * 0.30],
        [rw * 0.28, rh * 0.48], [rw * 0.72, rh * 0.48]
      ];
      for (let attempt = 0; attempt < candidates.length; attempt++) {
        const [cx, cy] = candidates[(idx + attempt) % candidates.length];
        const pt = room.findNearestWalkable(cx, cy);
        if (Math.hypot(pt.x - spx, pt.y - spy) < 34 || Math.hypot(pt.x - ex, pt.y - ey) < 34) continue;
        if (placedPts.some(p => Math.hypot(p.x - pt.x, p.y - pt.y) < 26)) continue;
        return pt;
      }
      return room.findNearestWalkable(rw * 0.42 + (idx % 3) * 32, rh * 0.58);
    }

    _spawnInteriorResidents(room) {
      for (const npc of this.npcs) npc.releaseSeat();
      this.conversation = null;
      this.npcs = [];
      const roster = (global.CertifiedPonies && global.CertifiedPonies.ROSTER) || [];
      const resMod = global.PonyvilleResidents;
      const baseList = (room && room.residents) ? room.residents.slice() : [];
      const extras = (resMod && resMod.INTERIOR_EXTRAS && room && resMod.INTERIOR_EXTRAS[room.id]) || [];
      const list = baseList.concat(extras);
      const spawnedIds = new Set();
      const placedPts = [];
      const phase = this.worldClock ? this.worldClock.phase : (this.isNight ? 'night' : 'day');
      const extByCharId = new Map();
      for (let i = 0; i < (this.exteriorNPCs || []).length; i++) {
        extByCharId.set(this.exteriorNPCs[i].charId, this.exteriorNPCs[i]);
      }
      const isCharCurrentlyOutside = (charId) => {
        if (phase === 'day') return false;
        const ext = extByCharId.get(charId);
        if (ext) return ext.lifeState !== 'indoors';
        return !!(this.nightOutdoorNpcIds && this.nightOutdoorNpcIds.has(charId));
      };

      for (let i = 0; i < list.length; i++) {
        const r = list[i];
        if (spawnedIds.has(r.charId)) continue;
        if (isCharCurrentlyOutside(r.charId)) continue;
        const ch = roster.find(c => c.id === r.charId) || (resMod && resMod.getById(r.charId));
        if (!ch) continue;
        const safe = room.findNearestWalkable(r.x, r.y);
        const actor = new PonyActor({
          id: 'npc_' + ch.id,
          charId: ch.id,
          isPlayer: false,
          isResident: !!ch.homeId,
          homeId: ch.homeId || room.id,
          restHomeId: room.id,
          homeLabel: ch.homeLabel || (room.meta && room.meta.zhName) || '',
          name: ch.zhName,
          enName: ch.enName,
          greetings: ch.greetings,
          x: safe.x,
          y: safe.y,
          facingRight: !!r.facingRight,
          config: ch.config
        });
        if (r.posture === 'sit' || r.posture === 'lie') actor.posture = r.posture;
        this.npcs.push(actor);
        spawnedIds.add(r.charId);
        placedPts.push({ x: safe.x, y: safe.y });
      }

      // Any resident or visitor who has walked home into this house (lifeState === 'indoors') MUST be visibly inside!
      if (room) {
        const homeActors = [];
        for (let i = 0; i < (this.exteriorNPCs || []).length; i++) {
          const ext = this.exteriorNPCs[i];
          if (ext.restHomeId === room.id && ext.lifeState === 'indoors') {
            homeActors.push(ext);
          }
        }
        const nightHomeLines = [
          '夜深啦，回家歇歇蹄准备休息咯~ 🌙✨',
          '外面有点凉了，还是呆在暖呼呼的家里最舒服！🕯️',
          '晚上好呀！进来坐会儿喝杯热茶吧~ ☕🌙'
        ];
        let homeIdx = 0;
        for (let i = 0; i < homeActors.length; i++) {
          const ext = homeActors[i];
          if (spawnedIds.has(ext.charId)) continue;
          const spot = this._pickIndoorSpot(room, placedPts, homeIdx++);
          const actor = new PonyActor({
            id: (ext.isResident ? 'res_' : 'npc_') + ext.charId,
            charId: ext.charId,
            isPlayer: false,
            isResident: ext.isResident,
            homeId: room.id,
            restHomeId: room.id,
            homeLabel: ext.homeLabel || (room.meta && room.meta.zhName) || '',
            wanderRadius: 24,
            name: ext.name,
            enName: ext.enName,
            greetings: [nightHomeLines[homeIdx % nightHomeLines.length], ...(ext.greetings || [])],
            x: spot.x,
            y: spot.y,
            facingRight: (homeIdx % 2) === 0,
            config: ext.config
          });
          if (homeIdx % 3 === 1) actor.posture = 'sit';
          else if (homeIdx % 3 === 2) actor.posture = 'lie';
          this.npcs.push(actor);
          spawnedIds.add(ext.charId);
          placedPts.push({ x: spot.x, y: spot.y });
        }
      }
    }

    _triggerSceneFade(onMid) {
      if (this.sceneFade) return;
      this.sceneFade = { phase: 'out', t: 0, durOut: 0.14, durIn: 0.16, onMid };
    }

    _pruneGhostExteriorPortals() {
      const portals = global.PonyvilleInteriors && global.PonyvilleInteriors.EXTERIOR_PORTALS;
      const doorSpecs = global.PonyvilleTerrain && global.PonyvilleTerrain.BUILDING_DOOR_SPECS;
      if (!Array.isArray(portals) || !this.exteriorWorld || !Array.isArray(this.exteriorWorld.props)) return;
      const buildings = this.exteriorWorld.props.filter(pr =>
        pr && pr.key && (
          pr.key.startsWith('tudor_') ||
          pr.key.startsWith('cottage_') ||
          (doorSpecs && Object.prototype.hasOwnProperty.call(doorSpecs, pr.key))
        )
      );
      for (let i = portals.length - 1; i >= 0; i--) {
        const p = portals[i];
        if (!p || p.cloudWalk || p.targetId === 'cloudominium') continue;
        let hasBuilding = false;
        for (let bi = 0; bi < buildings.length; bi++) {
          const b = buildings[bi];
          if (Math.hypot(p.x - b.x, p.y - b.y) <= 115) {
            hasBuilding = true;
            break;
          }
        }
        if (!hasBuilding) portals.splice(i, 1);
      }
    }

    _syncExitInteriorBtn() {
      const exitBtn = document.getElementById('btn-exit-interior');
      if (!exitBtn) return;
      const inInterior = !!(this.world && this.world.isInterior);
      exitBtn.hidden = !inInterior;
      if (!inInterior) return;
      const hasParent = this.interiorStack && this.interiorStack.length > 0;
      let label = '返回小马谷';
      if (hasParent) {
        const parentId = this.interiorStack[this.interiorStack.length - 1].id;
        const pMeta = global.PonyvilleInteriors && global.PonyvilleInteriors.getInteriorMeta
          ? global.PonyvilleInteriors.getInteriorMeta(parentId)
          : null;
        label = pMeta && pMeta.zhName ? `返回${pMeta.zhName}` : '返回大厅';
      }
      const iconSvg = global.PonyChatIcons ? global.PonyChatIcons.svg('door') : '';
      exitBtn.innerHTML = `${iconSvg}${label}`;
      exitBtn.title = hasParent ? `离开当前房间，${label}` : '离开当前室内，返回小马谷大地图';
    }

    enterInterior(interiorId, portal) {
      if (!global.PonyvilleInteriors || this.sceneFade) return;
      const room = this._getInterior(interiorId);
      if (!room) return;
      const fromInterior = !!(this.world && this.world.isInterior && this.activeInteriorId);
      if (fromInterior) {
        if (!this.interiorStack) this.interiorStack = [];
        this.interiorStack.push({
          id: this.activeInteriorId,
          returnX: (portal && typeof portal.returnX === 'number') ? portal.returnX : this.player.x,
          returnY: (portal && typeof portal.returnY === 'number') ? portal.returnY : this.player.y
        });
      } else {
        this.interiorStack = [];
        const fallbackPortal = (global.PonyvilleInteriors.EXTERIOR_PORTALS || []).find(p => p.targetId === interiorId);
        const retX = portal ? portal.returnX : (fallbackPortal ? fallbackPortal.returnX : this.player.x);
        const retY = portal ? portal.returnY : (fallbackPortal ? fallbackPortal.returnY : this.player.y);
        this.returnSpot = { x: retX, y: retY };
      }
      this._closeDrawers();
      this._toggleExprPopover(false);
      this._toggleActionPopover(false);
      this.pinnedSign = null;
      if (this.signHint) this.signHint.hidden = true;

      this._triggerSceneFade(() => {
        this.world = room;
        this._setBowlingRoom(room);
        this.activeInteriorId = interiorId;
        this.navigator = new global.PonyvilleNavigator(this.world);
        this.landmarkViews = [];
        this.lastZoneId = '';
        this.player.releaseSeat();
        this.player.flying = false;
        this.player.vx = 0;
        this.player.vy = 0;
        this.player.posture = 'stand';
        this.player.clearPoseQueue();
        this.player.clickTarget = null;
        this.player.inShallow = false;
        this.player.eyeLookTarget = null;
        this.player.x = room.spawn.x;
        this.player.y = room.spawn.y;
        this._doorAutoLock = { timer: 0.65, armed: false, originX: room.spawn.x, originY: room.spawn.y };
        this._spawnInteriorResidents(room);
        this.camX = room.w <= this.viewW ? Math.round(room.w * 0.5) : Math.round(room.spawn.x);
        this.camY = room.h <= this.viewH ? Math.round(room.h * 0.5) : Math.round(room.spawn.y) - 14;
        this.cameraBaseY = this.camY;
        this.cameraLift = 0;
        this._syncExitInteriorBtn();
        this._syncHUD();
        this._syncBgmScene(true);
        if (this.multiplayer) this.multiplayer.sendRoomChange(`interior:${interiorId}`, room.spawn.x, room.spawn.y);
        if (this.auth) this.auth.scheduleProfileSave();
        const meta = room.meta || {};
        if (room.cloudWalkSpell && !this.player.canFly()) {
          this.fx.addSparkles(this.player.x, this.player.y - 16, '#d69bff', 16);
          this.player.say('✨ 紫悦的云行咒生效！现在可以稳稳走在云朵地板上逛云中豪宅啦~ 🌈', 4.6);
        } else {
          this.fx.addSparkles(this.player.x, this.player.y - 18, meta.color || '#ffe985', 12);
          const hasSub = room.interiorPortals && room.interiorPortals.length > 0;
          const welcome = room.bowlingLanes
            ? '走近回球架衔球，再走进球道上的发球区 🎳'
            : (hasSub
              ? `欢迎来到${meta.zhName || '大厅'}！走向发光门廊即可进入各主题联机包厢/场馆 ✨`
              : `欢迎来到${meta.zhName || '室内'}！可以自由探索、坐下休息或点击家具互动 ✨`);
          this.player.say(welcome, 4.4);
        }
      });
    }

    exitInterior() {
      if (!this.world || !this.world.isInterior || this.sceneFade) return;
      this._closeDrawers();
      this._toggleExprPopover(false);
      this._toggleActionPopover(false);

      if (this.interiorStack && this.interiorStack.length > 0) {
        const parent = this.interiorStack.pop();
        const parentRoom = this._getInterior(parent.id);
        if (parentRoom) {
          this._triggerSceneFade(() => {
            this.world = parentRoom;
            this._setBowlingRoom(parentRoom);
            this.activeInteriorId = parent.id;
            this.navigator = new global.PonyvilleNavigator(this.world);
            this.landmarkViews = [];
            this.lastZoneId = '';
            this.player.releaseSeat();
            this.player.flying = false;
            this.player.vx = 0;
            this.player.vy = 0;
            this.player.posture = 'stand';
            this.player.clearPoseQueue();
            this.player.clickTarget = null;
            this.player.inShallow = false;
            this.player.eyeLookTarget = null;
            const safe = parentRoom.findNearestWalkable(parent.returnX, parent.returnY);
            this.player.x = safe.x;
            this.player.y = safe.y;
            this._doorAutoLock = { timer: 0.70, armed: false, originX: safe.x, originY: safe.y };
            this._spawnInteriorResidents(parentRoom);
            this.camX = parentRoom.w <= this.viewW ? Math.round(parentRoom.w * 0.5) : Math.round(safe.x);
            this.camY = parentRoom.h <= this.viewH ? Math.round(parentRoom.h * 0.5) : Math.round(safe.y) - 14;
            this.cameraBaseY = this.camY;
            this.cameraLift = 0;
            this._syncExitInteriorBtn();
            this._syncHUD();
            this._syncBgmScene(true);
            if (this.multiplayer) this.multiplayer.sendRoomChange(`interior:${parent.id}`, safe.x, safe.y);
            if (this.auth) this.auth.scheduleProfileSave();
            const meta = parentRoom.meta || {};
            this.fx.addSparkles(safe.x, safe.y - 18, meta.color || '#ffe985', 10);
            this.player.say(`回到${meta.zhName || '大厅'}啦！✨`, 2.8);
          });
          return;
        }
      }

      this.interiorStack = [];
      this._triggerSceneFade(() => {
        this.world = this.exteriorWorld;
        this._setBowlingRoom(this.world);
        this.activeInteriorId = null;
        this.navigator = this.exteriorNavigator || new global.PonyvilleNavigator(this.world);
        this.landmarkViews = global.PonyvilleLife.landmarkViews(this.world);
        this.lastZoneId = '';
        this.player.releaseSeat();
        this.player.flying = false;
        this.player.vx = 0;
        this.player.vy = 0;
        this.player.posture = 'stand';
        this.player.clearPoseQueue();
        this.player.clickTarget = null;
        this.player.inShallow = false;
        const ret = this.returnSpot || { x: global.PonyvilleWorld.pctX(47), y: global.PonyvilleWorld.pctY(53) };
        const safe = this.exteriorWorld.findNearestWalkable(ret.x, ret.y);
        this.player.x = safe.x;
        this.player.y = safe.y;
        this._doorAutoLock = { timer: 0.70, armed: false, originX: safe.x, originY: safe.y };
        this._rebuildVisibleExteriorNPCs();
        this.camX = Math.round(safe.x);
        this.camY = Math.round(safe.y) - 14;
        this.cameraBaseY = this.camY;
        this.cameraLift = 0;
        this._syncExitInteriorBtn();
        this._syncHUD();
        this._syncBgmScene(true);
        if (this.multiplayer) this.multiplayer.sendRoomChange('ponyville', safe.x, safe.y);
        if (this.auth) this.auth.scheduleProfileSave();
        this.fx.addSparkles(safe.x, safe.y - 18, '#ffe985', 10);
        this.player.say('走出大门，回到小马谷啦！✨', 2.8);
      });
    }

    switchCharacter(entry, silent) {
      if (!entry || !entry.config) return;
      this.activeChar = entry;
      this.player.charId = entry.id;
      this.player.name = entry.zhName || entry.config.name || '小马';
      this.player.enName = entry.enName || '';
      this.player.setConfig(entry.config);
      this.player.flying = false;
      this.player.magicActive = false;
      this.player.magicTimer = 0;
      if (global.CertifiedPonies && global.CertifiedPonies.CustomStore) {
        global.CertifiedPonies.CustomStore.setActive(entry.id);
      }
      this.fx.addSparkles(this.player.x, this.player.y - 24, entry.config.coat || '#ffd659', 12);
      if (!silent) {
        const greet = (entry.greetings && entry.greetings[0]) || `变身为 ${this.player.name} 出发探索小马谷！✨`;
        this.player.say(greet, 4.5);
      }
      this._buildCharsDrawer();
      this._syncHUD();
      if (this.multiplayer) this.multiplayer.sendAvatar();
      if (!silent && this.auth) this.auth.scheduleProfileSave();
    }

    teleportTo(x, y, label, forceExterior) {
      if (this.world.isInterior && forceExterior) {
        this.world = this.exteriorWorld;
        this._setBowlingRoom(this.world);
        this.activeInteriorId = null;
        this.interiorStack = [];
        this.navigator = new global.PonyvilleNavigator(this.world);
        this.landmarkViews = global.PonyvilleLife.landmarkViews(this.world);
        this.lastZoneId = '';
        this._spawnAllNPCs();
        this._syncExitInteriorBtn();
      }
      const safe = this.world.findNearestWalkable(x, y);
      this.player.releaseSeat();
      this.player.x = safe.x;
      this.player.y = safe.y;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.posture = 'stand';
      this.player.clearPoseQueue();
      this.player.landCushionTimer = 0;
      this.player.seatLift = 0;
      this.player.seatLiftStart = 0;
      this.player.seatLiftTarget = 0;
      this.player.seatLiftTimer = 0;
      this.player.clickTarget = null;
      this.player.inShallow = false;
      this.player.eyeLookTarget = null;
      this.camX = Math.round(safe.x);
      this.camY = Math.round(safe.y) - 14;
      this.cameraBaseY = this.camY;
      this.cameraLift = 0;
      this.pinnedSign = null;
      this.fx.addSparkles(safe.x, safe.y - 22, this.player.config.magicColor || '#8ce8ff', 14);
      if (label) this.player.say(`抵达 ${label}！✨`, 3.2);
      this._syncBgmScene(true);
      if (this.multiplayer) {
        if (forceExterior) this.multiplayer.sendRoomChange('ponyville', safe.x, safe.y);
        else this.multiplayer.sendStateNow();
      }
      if (this.auth) this.auth.scheduleProfileSave();
    }

    _resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.cssW = window.innerWidth;
      this.cssH = window.innerHeight;
      this.dpr = dpr;

      this.canvas.width = Math.round(this.cssW * dpr);
      this.canvas.height = Math.round(this.cssH * dpr);
      this.canvas.style.width = this.cssW + 'px';
      this.canvas.style.height = this.cssH + 'px';

      this.viewW = Math.ceil(this.cssW / this.zoom) + 2;
      this.viewH = Math.ceil(this.cssH / this.zoom) + 2;
      this.pixelBuf.width = this.viewW;
      this.pixelBuf.height = this.viewH;
      this.pctx.imageSmoothingEnabled = false;

      this.lightBuf.width = this.viewW;
      this.lightBuf.height = this.viewH;

      this._initWeather();
    }

    setZoom(z) {
      if (!Number.isFinite(z)) return;
      const next = ZOOM_LEVELS.reduce((nearest, level) =>
        Math.abs(z - level) <= Math.abs(z - nearest) ? level : nearest);
      if (next === this.zoom) return;
      this.zoom = next;
      this._resize();
      this._syncHUD();
    }

    stepZoom(steps, fromZoom = this.zoom) {
      const index = ZOOM_LEVELS.indexOf(fromZoom) + steps;
      this.setZoom(ZOOM_LEVELS[Math.max(0, Math.min(ZOOM_LEVELS.length - 1, index))]);
    }

    setSeason(nextSeason, silent) {
      const order = ['spring', 'summer', 'autumn', 'winter'];
      const s = order.includes(nextSeason) ? nextSeason : 'summer';
      this.season = s;
      this.winter = (s === 'winter');
      this.exteriorWorld.setSeason(s);
      if (this.world.isInterior && this.world.setSeason) this.world.setSeason(s);
      if (this.ambient && this.ambient.setSeason) this.ambient.setSeason(s);
      this._initWeather();
      this._syncHUD();
      this._syncBgmScene(true);
      if (!silent && this.auth) this.auth.scheduleProfileSave();
    }

    _initWeather() {
      const vw = this.viewW || 480;
      const vh = this.viewH || 300;
      const pad = 24;
      const camL = (typeof this.camX === 'number' ? this.camX : 2538) - vw * 0.5 - pad;
      const camT = (typeof this.camY === 'number' ? this.camY : 2000) - vh * 0.5 - pad;
      const spanW = vw + pad * 2;
      const spanH = vh + pad * 2;
      const s = this.season || 'summer';
      const isNight = this.timeIdx === 2;
      const count = s === 'winter' ? 92 : (s === 'spring' ? 46 : (s === 'autumn' ? 54 : (isNight ? 32 : 24)));
      const springCols = ['#ffb7d5', '#ffd6eb', '#fff2f7', '#ffa6cc'];
      const autumnCols = ['#d94b2b', '#eb8428', '#f2c144', '#bf3d22', '#e09a38'];
      this.weather = [];
      for (let i = 0; i < count; i++) {
        const layer = Math.random();
        let vx, vy, size, w2, col;
        if (s === 'winter') {
          vx = -6 - layer * 9;
          vy = 14 + layer * 18;
          size = layer > 0.78 ? 2 : 1;
          w2 = size;
          col = layer > 0.6 ? '#ffffff' : '#e4f2ff';
        } else if (s === 'spring') {
          vx = 6 + layer * 10;
          vy = 7 + layer * 10;
          size = layer > 0.55 ? 2 : 1;
          w2 = 1;
          col = isNight ? '#ffe975' : springCols[i % springCols.length];
        } else if (s === 'autumn') {
          vx = -9 - layer * 12;
          vy = 10 + layer * 14;
          size = 2;
          w2 = layer > 0.5 ? 2 : 1;
          col = isNight ? '#ffd26e' : autumnCols[i % autumnCols.length];
        } else {
          vx = -4 + Math.random() * 8;
          vy = isNight ? (-2 + Math.random() * 4) : (4 + layer * 6);
          size = 1;
          w2 = 1;
          col = isNight ? '#ffe975' : (i % 3 === 0 ? '#ffd6eb' : '#fffbe0');
        }
        this.weather.push({
          x: camL + Math.random() * spanW,
          y: camT + Math.random() * spanH,
          vx, vy,
          phase: Math.random() * Math.PI * 2,
          size,
          h: w2,
          col
        });
      }
    }

    // -----------------------------------------------------------------------
    // UI EVENTS & DRAWERS
    // -----------------------------------------------------------------------
    // -----------------------------------------------------------------------
    // MAIN UPDATE & 1:1 UNIFORM PIXEL RENDER LOOP (60fps!)
    // -----------------------------------------------------------------------
    _updateAmbientConversation(dt) {
      if (this.conversation) {
        this.conversation.delay -= dt;
        if (this.conversation.delay > 0) return;
        const { first, second, answer } = this.conversation;
        if (!first.boopTimer && !second.boopTimer && !second.speech) second.say(answer, 2.8);
        this.conversation = null;
      }
      this.nextConversation -= dt;
      if (this.nextConversation > 0) return;
      // Only consider near-camera NPCs so ambient conversations stay O(1) fast with 160+ residents!
      const nearNpcs = [];
      const limX = this.viewW * 0.65 + 140, limY = this.viewH * 0.65 + 140;
      for (let i = 0; i < this.npcs.length; i++) {
        const n = this.npcs[i];
        if (Math.abs(n.x - this.camX) <= limX && Math.abs(n.y - this.camY) <= limY) nearNpcs.push(n);
      }
      const pair = global.PonyvilleLife.chooseConversation(
        this.world, nearNpcs, this.player, this.camX, this.camY, this.viewW, this.viewH
      );
      this.nextConversation = pair ? 19 + Math.random() * 12 : 4 + Math.random() * 4;
      if (!pair) return;
      const { first, second, ask } = pair;
      first.chatHold = second.chatHold = 5.7;
      first.chatCooldown = second.chatCooldown = 38 + Math.random() * 12;
      first.facingRight = first.x < second.x;
      second.facingRight = !first.facingRight;
      first.say(ask, 2.7);
      this.conversation = Object.assign(pair, { delay: 2.8 });
    }

    _updateSignHint() {
      const life = global.PonyvilleLife;
      const camLeft = Math.round(this.camX - this.viewW * 0.5);
      const camTop = Math.round(this.camY - this.viewH * 0.5);
      let hoveredSign = null;
      if (this.pointerScreen) {
        const wx = camLeft + this.pointerScreen.x / this.zoom;
        const wy = camTop + this.pointerScreen.y / this.zoom;
        const actor = this._hitTestActor(wx, wy);
        this.hoveredActorId = actor ? actor.id : null;
        hoveredSign = actor ? null : life.hitSign(this.world, wx, wy);
        const hoveredInteract = (!actor && !hoveredSign)
          ? (this._hitTestCampfire(wx, wy) || this._hitTestPickup(wx, wy))
          : null;
        this.canvas.style.cursor = (actor || hoveredSign || hoveredInteract) ? 'pointer' : '';
      }
      if (this.photoMode) {
        if (this.signHint) this.signHint.hidden = true;
        return;
      }
      if (this.pinnedSign && this.pinnedSign.expires <= this.globalTime) this.pinnedSign = null;
      const pinned = this.pinnedSign && this.pinnedSign.sign;
      const sign = hoveredSign || pinned || life.nearbySign(this.world, this.player.x, this.player.y);
      const x = sign ? (sign.x - camLeft) * this.zoom : 0;
      const y = sign ? (sign.y - sign.sprite.anchorY - camTop) * this.zoom : 0;
      const onScreen = x >= 0 && x <= this.cssW && y < this.cssH && y + 64 * this.zoom >= 0;
      life.updateSignHint(this.signHint, this.world, onScreen ? sign : null, x, y, this.cssW, this.cssH);
    }

    _update(dt) {
      this.globalTime += dt;
      this._updateWorldClockAndTown(dt);

      let kx = 0, ky = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;
      if (this.joyVec.x || this.joyVec.y) {
        kx += this.joyVec.x;
        ky += this.joyVec.y;
      }

      const prevPosture = this.player.posture;
      this.player.updatePlayer(dt, this.world, this.fx, { x: kx, y: ky });
      if (this.multiplayer) this.multiplayer.tick(dt);
      this.bowling?.update(dt);
      if (this.player.posture !== prevPosture) this._syncHUD();

      // Emit crisp 1:1 pixel Z / z sleep particles whenever the player is sleeping!
      if (this.player.expr === 'sleep' && this.player.boopTimer <= 0) {
        this.player.sleepZTimer -= dt;
        if (this.player.sleepZTimer <= 0) {
          this.player.sleepZTimer = 0.72 + Math.random() * 0.25;
          const m = this.player.getMuzzleWorldPos();
          this.fx.addSleepZ(m.x, m.y, m.lookRight);
        }
      }

      // Update all 26/27 living Certified NPCs!
      for (let i = 0; i < this.npcs.length; i++) {
        const npc = this.npcs[i];
        const near = Math.abs(npc.x - this.camX) < this.viewW + 260 &&
                     Math.abs(npc.y - this.camY) < this.viewH + 260;
        npc.updateNPC(dt, this.world, this.player, near);
        if (near && npc.expr === 'sleep') {
          npc.sleepZTimer -= dt;
          if (npc.sleepZTimer <= 0) {
            npc.sleepZTimer = 0.85 + Math.random() * 0.4;
            const m = npc.getMuzzleWorldPos();
            this.fx.addSleepZ(m.x, m.y, m.lookRight);
          }
        }
      }
      this._updateAmbientConversation(dt);

      // Authentic Pony Town integer-locked camera deadzone (leeway box):
      // Free movement inside central +-22% X / +-20% Y while world stays rock-still;
      // camera smoothly pushes only once the pony nears the screen margin (~28-30% from edge)!
      const targetX = Math.round(this.player.x);
      const targetY = Math.round(this.player.y) - 14;
      const deadX = Math.max(24, Math.round(this.viewW * 0.22));
      const deadY = Math.max(18, Math.round(this.viewH * 0.20));
      let nextCamX = this.camX;
      let nextCamY = this.cameraBaseY;
      if (targetX < nextCamX - deadX) nextCamX = targetX + deadX;
      else if (targetX > nextCamX + deadX) nextCamX = targetX - deadX;
      if (targetY < nextCamY - deadY) nextCamY = targetY + deadY;
      else if (targetY > nextCamY + deadY) nextCamY = targetY - deadY;

      const hw = this.viewW * 0.5, hh = this.viewH * 0.5;
      if (this.world.w <= this.viewW) {
        this.camX = Math.round(this.world.w * 0.5);
      } else {
        this.camX = Math.round(Math.max(hw, Math.min(this.world.w - hw, nextCamX)));
      }
      if (this.world.h <= this.viewH) {
        this.cameraBaseY = Math.round(this.world.h * 0.5);
        this.cameraLift = 0;
        this.camY = this.cameraBaseY;
      } else {
        this.cameraBaseY = Math.max(hh, Math.min(this.world.h - hh, nextCamY));
        const lift = this.world.isInterior ? this.bowling?.cameraLift(this.cameraBaseY) ?? 0 : global.PonyvilleLife.getCameraLift(
          this.landmarkViews, this.player.x, this.player.y, this.cameraBaseY, this.viewH
        );
        this.cameraLift += (lift - this.cameraLift) * (1 - Math.exp(-6 * dt));
        this.camY = Math.round(Math.max(hh, this.cameraBaseY - this.cameraLift));
      }

      // Exact per-pixel opaque-alpha occlusion test!
      // Only fades a building/tree when the player's body actually enters OPAQUE sprite pixels (never transparent canvas corners!).
      const getAlphaGrid = (sp) => {
        if (sp._alphaGrid) return sp._alphaGrid;
        try {
          const baseCv = sp.canvas || (sp.frames && sp.frames[0]);
          if (!baseCv) return null;
          const w = baseCv.width, h = baseCv.height;
          const data = baseCv.getContext('2d').getImageData(0, 0, w, h).data;
          const mask = new Uint8Array(w * h);
          for (let k = 0; k < w * h; k++) mask[k] = data[k * 4 + 3] > 180 ? 1 : 0;
          sp._alphaGrid = mask;
          sp._alphaW = w;
          sp._alphaH = h;
          return mask;
        } catch (e) {
          return null;
        }
      };
      const px0 = Math.round(this.player.x);
      const py0 = Math.round(this.player.y - this.player.z * 0.78 - this.player.seatLift);
      // 7 body/head sample points inside the pony silhouette
      const samplePts = [
        [px0, py0 - 10], [px0, py0 - 20], [px0, py0 - 30], [px0, py0 - 38],
        [px0 - 7, py0 - 22], [px0 + 7, py0 - 22], [px0, py0 - 44]
      ];
      const pL = px0 - 10, pR = px0 + 10, pT = py0 - 45, pB = py0 - 6;
      const fadeStep = Math.min(1, 14 * dt);

      const checkPixelOcclude = (ox, oy, sp) => {
        const baseCv = sp.canvas || (sp.frames && sp.frames[0]);
        if (!baseCv) return false;
        const sx0 = ox - sp.anchorX;
        const sy0 = oy - sp.anchorY;
        const w = baseCv.width, h = baseCv.height;
        if (pR <= sx0 || pL >= sx0 + w || pB <= sy0 || pT >= sy0 + h) return false;
        const mask = getAlphaGrid(sp);
        if (!mask) return true;
        let hits = 0;
        for (let s = 0; s < samplePts.length; s++) {
          const lx = samplePts[s][0] - sx0;
          const ly = samplePts[s][1] - sy0;
          if (lx >= 0 && ly >= 0 && lx < w && ly < h && mask[ly * w + lx]) {
            hits++;
            if (hits >= 2) return true; // Only fade once part of the pony actually goes behind solid pixels!
          }
        }
        return false;
      };

      const seatedProp = (this.player.seat && this.player.seat.prop) ? this.player.seat.prop : null;
      for (let i = 0; i < this.world.props.length; i++) {
        const pr = this.world.props[i];
        if (!pr.sprite) continue;
        const sp = (this.isMarketPropClosed(pr) && pr.sprite.closed) || pr.sprite;
        const occluding = !sp.noOcclusionFade && (pr !== seatedProp) && (pr.y > this.player.y) && checkPixelOcclude(pr.x, pr.y, sp);
        const target = occluding ? 0.38 : 1.0;
        const cur = pr._alpha !== undefined ? pr._alpha : 1.0;
        if (Math.abs(target - cur) > 0.005) {
          pr._alpha = cur + (target - cur) * fadeStep;
        } else {
          pr._alpha = target;
        }
        if (sp.overhead) {
          if (sp.overheadNoFade) {
            pr._ovAlpha = 1.0;
          } else {
            const ovSortY = pr.y + (sp.overheadSortOffset !== undefined ? sp.overheadSortOffset : 22);
            const ovOccluding = (ovSortY > this.player.y) && checkPixelOcclude(pr.x, pr.y, sp.overhead);
            const ovTarget = ovOccluding ? 0.42 : 1.0;
            const ovCur = pr._ovAlpha !== undefined ? pr._ovAlpha : 1.0;
            if (Math.abs(ovTarget - ovCur) > 0.005) {
              pr._ovAlpha = ovCur + (ovTarget - ovCur) * fadeStep;
            } else {
              pr._ovAlpha = ovTarget;
            }
          }
        }
      }
      for (let i = 0; i < this.world.skyProps.length; i++) {
        const sk = this.world.skyProps[i];
        const sp = sk.sprite;
        if (!sp) continue;
        const occluding = checkPixelOcclude(sk.x, sk.y, sp);
        const target = occluding ? 0.42 : 1.0;
        const cur = sk._alpha !== undefined ? sk._alpha : 1.0;
        sk._alpha = Math.abs(target - cur) > 0.005 ? (cur + (target - cur) * fadeStep) : target;
      }

      // Smooth scene fade transition (Exterior <-> Mane 6 Interior!)
      if (this.sceneFade) {
        const sf = this.sceneFade;
        sf.t += dt;
        if (sf.phase === 'out') {
          this.sceneFadeAlpha = Math.min(1, sf.t / sf.durOut);
          if (sf.t >= sf.durOut) {
            if (sf.onMid) sf.onMid();
            sf.phase = 'in';
            sf.t = 0;
          }
        } else {
          this.sceneFadeAlpha = Math.max(0, 1 - sf.t / sf.durIn);
          if (sf.t >= sf.durIn) {
            this.sceneFadeAlpha = 0;
            this.sceneFade = null;
          }
        }
      }

      if (!this.world.isInterior && this.ambient && this.ambient.update) {
        this.ambient.update(dt, this.camX, this.camY, this.viewW, this.viewH, this.player, this.timeIdx);
      }

      // Subtle S1E09 Poison Joke step-on sneeze Easter egg outdoors!
      if (this._poisonJokeCd > 0) this._poisonJokeCd = Math.max(0, this._poisonJokeCd - dt);
      if (!this.world.isInterior && this._poisonJokeCd <= 0) {
        for (let i = 0; i < this.world.decals.length; i++) {
          const d = this.world.decals[i];
          if (d.key === 'poison_joke' && Math.hypot(this.player.x - d.x, this.player.y - d.y) < 18) {
            this._poisonJokeCd = 12;
            this._triggerExteriorSpecial({ key: 'poison_joke', x: d.x, y: d.y, label: '剧毒玩笑花' });
            break;
          }
        }
      }

      this.fx.update(dt);
      this._updateAutoDoorway(dt, kx, ky);
      this._updateInteractPrompt();

      // Emit rising glowing embers from visible lit campfires!
      if (this.world.campfires && this.world.campfires.length && this.fx && this.fx.addEmber) {
        this._emberEmitTimer = (this._emberEmitTimer || 0) - dt;
        if (this._emberEmitTimer <= 0) {
          this._emberEmitTimer = 0.22;
          const cL = this.camX - this.viewW * 0.5 - 80;
          const cR = this.camX + this.viewW * 0.5 + 80;
          const cT = this.camY - this.viewH * 0.5 - 80;
          const cB = this.camY + this.viewH * 0.5 + 80;
          for (let i = 0; i < this.world.campfires.length; i++) {
            const cf = this.world.campfires[i];
            if (!cf.lit) continue;
            if (cf.x < cL || cf.x > cR || cf.y < cT || cf.y > cB) continue;
            this.fx.addEmber(cf.x + (Math.random() - 0.5) * 10, cf.y - 8);
          }
        }
      }

      // Emit animated rising & dissipating chimney/locomotive smoke from visible buildings!
      this._smokeEmitTimer = (this._smokeEmitTimer || 0) - dt;
      if (this._smokeEmitTimer <= 0) {
        this._smokeEmitTimer = 0.36;
        const cL = this.camX - this.viewW * 0.5 - 120;
        const cR = this.camX + this.viewW * 0.5 + 120;
        const cT = this.camY - this.viewH * 0.5 - 120;
        const cB = this.camY + this.viewH * 0.5 + 120;
        for (let i = 0; i < this.world.props.length; i++) {
          const pr = this.world.props[i];
          const sp = pr.sprite;
          if (!sp || !sp.smokePoints || !sp.smokePoints.length) continue;
          if (pr.x < cL || pr.x > cR || pr.y < cT || pr.y > cB) continue;
          for (let k = 0; k < sp.smokePoints.length; k++) {
            if (Math.random() < 0.85) {
              const pt = sp.smokePoints[k];
              this.fx.addSmoke(pr.x - sp.anchorX + pt.x, pr.y - sp.anchorY + pt.y, pt.color);
            }
          }
        }
      }

      // Update click-selected nameplate timer & live hover hit-test
      if (this.selectedNameTimer > 0) {
        this.selectedNameTimer = Math.max(0, this.selectedNameTimer - dt);
        if (this.selectedNameTimer === 0) this.selectedActorId = null;
      }
      if (!this.world.isInterior) {
        this._updateSignHint();
      } else if (this.signHint) {
        this.signHint.hidden = true;
      }

      // Update world-locked 1:1 weather particles (anchored to map coordinates, seamlessly wrapped around camera!)
      const vw = this.viewW, vh = this.viewH;
      const wPad = 24;
      const wSpanW = vw + wPad * 2;
      const wSpanH = vh + wPad * 2;
      const wCamL = this.camX - vw * 0.5 - wPad;
      const wCamT = this.camY - vh * 0.5 - wPad;
      for (let i = 0; i < this.weather.length; i++) {
        const p = this.weather[i];
        p.phase += dt * 1.9;
        p.x += (p.vx + Math.sin(p.phase) * 6) * dt;
        p.y += p.vy * dt;
        p.x = wCamL + ((((p.x - wCamL) % wSpanW) + wSpanW) % wSpanW);
        p.y = wCamT + ((((p.y - wCamT) % wSpanH) + wSpanH) % wSpanH);
      }

      // Live Zone Badge & Coordinates update
      const zone = this.world.getZoneAt(this.player.x, this.player.y);
      if (zone.id !== this.lastZoneId) {
        this.lastZoneId = zone.id;
        const zi = document.getElementById('zone-icon');
        const zn = document.getElementById('zone-name');
        if (zi) {
          const icoName = this.world && this.world.isInterior ? 'home' : 'map-pin';
          zi.innerHTML = global.PonyChatIcons ? global.PonyChatIcons.svg(icoName) : '';
        }
        if (zn) zn.textContent = zone.name;
        this._syncBgmScene(false);
      }
      if (this.bgm) {
        this._bgmSyncAcc = (this._bgmSyncAcc || 0) + dt;
        if (this._bgmSyncAcc >= 0.35) {
          this._bgmSyncAcc = 0;
          this._syncBgmScene(false);
        }
      }
      const coordEl = document.getElementById('coord-pill');
      if (coordEl && coordEl.parentElement.open) {
        const xp = ((this.player.x / this.world.w) * 100).toFixed(1);
        const yp = ((this.player.y / this.world.h) * 100).toFixed(1);
        coordEl.textContent = `(${Math.round(this.player.x)}, ${Math.round(this.player.y)}) · ${xp}%, ${yp}%`;
      }
    }

    _navigateTo(wx, wy) {
      const player = this.player;
      const to = this.world.findNearestWalkable(wx, wy, true);
      const from = this.world.isBlocked(player.x, player.y, 9, true)
        ? this.world.findNearestWalkable(player.x, player.y, true)
        : { x: player.x, y: player.y };
      const route = this.navigator.findRoute(from, to);
      if (!route) {
        player.clickTarget = null;
        player.say('这里暂时没有可走的路线。', 3);
        return;
      }
      player.setPostureAnimated('stand', 0, true);
      player.x = from.x;
      player.y = from.y;
      player.vx = 0;
      player.vy = 0;
      player._stuckTime = 0;
      player.clickTarget = { x: to.x, y: to.y, route, index: 0 };
    }

    _loop(now) {
      const dt = Math.max(0, Math.min(0.05, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this._update(dt);
      this._render();
      requestAnimationFrame(this._loop.bind(this));
    }
  }

  global.PonyvilleAppClass = PonyvilleApp;
  window.addEventListener('DOMContentLoaded', () => {
    global.ponyvilleApp = new PonyvilleApp();
  });
})(window);
