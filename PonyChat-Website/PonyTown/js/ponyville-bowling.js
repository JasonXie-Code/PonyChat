(function (global) {
  'use strict';

  const { BowlingMatch, LANE_WIDTH, BALL_START_X, BALL_START_Y, PIN_HEAD_Y } = global.PonyvilleBowlingGame;
  const { BowlingAudio } = global.PonyvilleBowlingAudio;
  const { LAUNCH_AREA, worldPoint } = global.PonyvilleBowlingRender;
  const AIM_PERIOD_MS = Math.round(1850 / 1.5); // 1.5x faster aim oscillation (1233 ms)
  const AIM_DEPTH = BALL_START_Y - PIN_HEAD_Y;
  const MAX_ANGLE = Math.atan((LANE_WIDTH / 2) / AIM_DEPTH);
  const DROP_SECONDS = 0.3;
  const THROW_POWER = 0.75;
  const LANE_DRIFT_MIN = 3;
  const LANE_DRIFT_MAX = 14;

  function rollLaneDrift() {
    const sign = Math.random() < 0.5 ? -1 : 1;
    return sign * (LANE_DRIFT_MIN + Math.random() * (LANE_DRIFT_MAX - LANE_DRIFT_MIN));
  }

  class BowlingSession {
    constructor(app, room) {
      this.app = app;
      const returnRacks = Array.isArray(room.props)
        ? room.props.filter(prop => prop.key === 'bowl_ball_return')
        : [];
      this.lanes = room.bowlingLanes.map(lane => {
        let returnTrackX = lane.x < 460 ? 276 : 464;
        if (returnRacks.length) {
          let best = returnRacks[0];
          let bestDist = Math.abs(best.x - lane.x);
          for (let i = 1; i < returnRacks.length; i++) {
            const d = Math.abs(returnRacks[i].x - lane.x);
            if (d < bestDist) { best = returnRacks[i]; bestDist = d; }
          }
          returnTrackX = best.x;
        }
        return {
          ...lane,
          match: new BowlingMatch(),
          pinsetter: null,
          ballReturn: null,
          ballTrail: [],
          celebration: null,
          returnTrackX
        };
      });
      this.audio = app.bowlingAudio ??= new BowlingAudio();
      this.aim = null;
      this.shot = null;
      this.selectedLane = null;
      this._createHud();
    }

    get carrying() {
      return this.app.player.heldItem === 'bowling_ball';
    }

    get launchLane() {
      const { x, y } = this.app.player;
      if (y < LAUNCH_AREA.top || y > LAUNCH_AREA.bottom) return null;
      return this.lanes.find(lane => Math.abs(lane.x - x) <= LAUNCH_AREA.halfWidth) || null;
    }

    pickUp(rack) {
      const { player } = this.app;
      if (this.carrying || this.shot || this.app.sceneFade) return;
      if (Math.hypot(player.x - rack.x, player.y - rack.y) > rack.r + 8) {
        player.say('走近回球架再衔球 🎳', 2);
        return;
      }
      this.audio.unlock();
      this.app.setHeldItem('bowling_ball');
      this._syncLaunch();
    }

    canThrow(lane = this.launchLane) {
      const { app } = this;
      return !!lane && this.carrying && !this.shot && !lane.pinsetter && !app.sceneFade && !app.photoMode && app.player.z < 1;
    }

    cameraLift(cameraY) {
      const active = this.aim || this.shot;
      if (active) {
        const pinsY = worldPoint(active.lane, BALL_START_X, PIN_HEAD_Y).y - 18;
        const playerY = this.shot?.fromGroundY ?? this.app.player.y;
        return Math.max(0, cameraY - (pinsY + playerY) / 2);
      }
      const lane = this.selectedLane;
      if (lane && lane.pinsetter) {
        const ps = lane.pinsetter;
        const progress = ps.duration > 0 ? Math.min(1, ps.elapsed / ps.duration) : 1;
        const fade = progress < 0.76 ? 1 : Math.max(0, 1 - (progress - 0.76) / 0.24);
        const pinsY = worldPoint(lane, BALL_START_X, PIN_HEAD_Y).y - 18;
        const playerY = this.app.player.y;
        return Math.max(0, cameraY - (pinsY + playerY) / 2) * fade;
      }
      return 0;
    }

    beginAim(source) {
      if (this.aim) return this.aim.source === source;
      const lane = this.launchLane;
      if (!this.canThrow(lane)) return false;
      this.audio.unlock();
      // Start at a random non-center phase (left or right, inward or outward) so rapid-tapping cannot cheese center strikes!
      const margin = 0.36;
      const arcSpan = Math.PI - margin * 2;
      const half = Math.random() < 0.5 ? 0 : Math.PI;
      const startPhase = half + margin + Math.random() * arcSpan;
      const now = performance.now();
      this.aim = { lane, source, startedAt: now, startPhase, angle: 0, aimX: BALL_START_X };
      this._updateAngle(this.aim, now);
      this.selectedLane = lane;
      this._syncScore();
      this._syncLaunch();
      return true;
    }

    releaseAim(source) {
      const aim = this.aim;
      if (!aim || aim.source !== source) return false;
      this._updateAngle(aim, performance.now());
      this.aim = null;
      if (this.canThrow(aim.lane) && this.launchLane === aim.lane) {
        const { lane } = aim;
        if (lane.match.phase === 'complete') lane.match = new BowlingMatch();
        const muzzle = this.app.player.getMuzzleWorldPos();
        lane.ballTrail = [];
        this.shot = {
          lane,
          angle: aim.angle,
          aimX: aim.aimX,
          drift: rollLaneDrift(),
          dropElapsed: 0,
          dropDuration: DROP_SECONDS,
          fromX: muzzle.x + (muzzle.lookRight ? 4 : -4),
          fromY: muzzle.y + 4,
          fromGroundY: this.app.player.y,
          elapsed: 0,
          fallen: 0
        };
        this.app.player.heldItem = null;
        this.app._syncHeldItemPill();
        this._syncScore();
      }
      this._syncLaunch();
      return true;
    }

    cancelAim(source) {
      if (!this.aim || (source !== undefined && this.aim.source !== source)) return;
      this.aim = null;
      this._syncLaunch();
    }

    onVisibilityChange() {
      if (document.hidden) {
        this.cancelAim();
        this.audio.stopRoll();
      } else if (this.shot?.lane.match.ball) {
        this.audio.startRoll();
      }
    }

    update(dt) {
      if (this.aim) {
        if (!this.canThrow(this.aim.lane) || this.launchLane !== this.aim.lane) this.cancelAim();
        else this._updateAngle(this.aim, performance.now());
      }
      if (this.shot) this._updateShot(this.shot, dt);
      let scoreDirty = false;
      for (const lane of this.lanes) {
        if (lane.pinsetter) {
          const ps = lane.pinsetter;
          ps.elapsed += dt;
          if (!ps.dropSoundPlayed && ps.dropSoundAt >= 0 && ps.elapsed >= ps.dropSoundAt) {
            ps.dropSoundPlayed = true;
            this.audio.pinsetterDrop?.();
          }
          if (ps.elapsed >= ps.duration) {
            lane.pinsetter = null;
            if (lane === this.selectedLane) scoreDirty = true;
          }
        }
        if (lane.ballReturn) {
          lane.ballReturn.elapsed += dt;
          if (lane.ballReturn.elapsed >= lane.ballReturn.duration) {
            lane.ballReturn = null;
          }
        }
        if (lane.celebration) {
          lane.celebration.elapsed += dt;
          if (lane.celebration.elapsed >= lane.celebration.duration) {
            lane.celebration = null;
          }
        }
        if (lane.ballTrail && lane.ballTrail.length) {
          for (let i = lane.ballTrail.length - 1; i >= 0; i--) {
            lane.ballTrail[i].age += dt;
            if (lane.ballTrail[i].age > 0.38) lane.ballTrail.splice(i, 1);
          }
        }
      }
      if (scoreDirty) this._syncScore();
      this._syncLaunch();
    }

    dispose() {
      this.audio.stop();
      if (this.carrying) {
        this.app.player.heldItem = null;
        this.app._syncHeldItemPill();
      }
      this.scorePanel.remove();
      this.launch.remove();
    }

    _updateAngle(aim, now) {
      const phase = (aim.startPhase || 0) + (now - aim.startedAt) * Math.PI * 2 / AIM_PERIOD_MS;
      const radians = Math.sin(phase) * MAX_ANGLE;
      aim.aimX = BALL_START_X + Math.tan(radians) * AIM_DEPTH;
      const origin = worldPoint(aim.lane, BALL_START_X, BALL_START_Y);
      const target = worldPoint(aim.lane, aim.aimX, PIN_HEAD_Y);
      aim.angle = Math.atan2(target.x - origin.x, origin.y - target.y) * 180 / Math.PI;
    }

    _updateShot(shot, dt) {
      const lane = shot.lane;
      const match = lane.match;
      if (shot.dropElapsed < shot.dropDuration) {
        shot.dropElapsed = Math.min(shot.dropDuration, shot.dropElapsed + dt);
        if (shot.dropElapsed < shot.dropDuration) return;
        match.roll(shot.aimX, THROW_POWER, shot.drift);
        this.audio.land();
        this.audio.startRoll();
        return;
      }
      const wasRolling = !!match.ball;
      const prevPins = match.pins.map(p => ({
        x: p.x, y: p.y, vx: p.vx, vy: p.vy, fallen: p.fallen
      }));
      shot.elapsed += dt;
      match.update(dt);
      if (match.ball) {
        const pt = worldPoint(lane, match.ball.x, match.ball.y);
        const trail = lane.ballTrail;
        const lastPt = trail[trail.length - 1];
        if (!lastPt || Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y) >= 4) {
          trail.push({ x: pt.x, y: pt.y, age: 0 });
          if (trail.length > 14) trail.shift();
        }
      }
      const fallen = match.pins.reduce((count, pin) => count + Number(pin.fallen), 0);
      if (fallen > shot.fallen) {
        const delta = fallen - shot.fallen;
        this.audio.pins(delta);
        this.app.fx?.addSparkles?.(lane.x, 144, '#fff2b2', Math.min(8, 2 + delta));
        shot.fallen = fallen;
      }
      if (wasRolling && !match.ball) {
        this.audio.stopRoll();
        lane.ballReturn = {
          elapsed: 0,
          duration: 1.05,
          x: lane.returnTrackX
        };
      }
      if (match.phase !== 'rolling') {
        this.shot = null;
        this._startPinsetter(lane, prevPins);
        this._startCelebration(lane);
        this._syncScore();
      }
    }

    _startPinsetter(lane, prevPins) {
      const match = lane.match;
      const last = match.lastRoll;
      if (!last) return;
      const isComplete = match.phase === 'complete';
      const isFreshRack = !isComplete && match.pins.length === 10 &&
        (last.strike || last.spare || match.ballNumber === 1);
      const fallenPrev = prevPins.filter(p => p.fallen);
      const standingPrev = prevPins.filter(p => !p.fallen);

      if (isFreshRack) {
        lane.pinsetter = {
          mode: 'full_reset',
          elapsed: 0,
          duration: 1.56,
          dropSoundAt: 0.90,
          dropSoundPlayed: false,
          sweptPins: prevPins,
          liftedPins: [],
          settingPins: match.pins.map(p => ({ x: p.x, y: p.y }))
        };
      } else if (!isComplete && fallenPrev.length > 0 && standingPrev.length > 0) {
        lane.pinsetter = {
          mode: 'spare_reset',
          elapsed: 0,
          duration: 1.50,
          dropSoundAt: 1.12,
          dropSoundPlayed: false,
          sweptPins: fallenPrev,
          liftedPins: match.pins.map(p => ({ x: p.x, y: p.y })),
          settingPins: match.pins.map(p => ({ x: p.x, y: p.y }))
        };
      } else {
        lane.pinsetter = {
          mode: 'sweep_only',
          elapsed: 0,
          duration: isComplete ? 0.86 : 0.64,
          dropSoundAt: -1,
          dropSoundPlayed: true,
          sweptPins: isComplete ? fallenPrev : [],
          liftedPins: [],
          settingPins: match.pins.map(p => ({ x: p.x, y: p.y, fallen: p.fallen }))
        };
      }
      this.audio.pinsetterSweep?.();
    }

    _startCelebration(lane) {
      const roll = lane.match.lastRoll;
      if (!roll) return;
      if (roll.strike) {
        lane.celebration = { kind: 'strike', elapsed: 0, duration: 2.2 };
        this.audio.celebrate?.('strike');
        this.app.fx?.addSparkles?.(lane.x, 122, '#6ef9ff', 14);
        this.app.fx?.addSparkles?.(lane.x, 118, '#ffe066', 12);
      } else if (roll.spare) {
        lane.celebration = { kind: 'spare', elapsed: 0, duration: 1.8 };
        this.audio.celebrate?.('spare');
        this.app.fx?.addSparkles?.(lane.x, 122, '#ffe066', 10);
      } else if (roll.gutter) {
        lane.celebration = { kind: 'gutter', elapsed: 0, duration: 1.2 };
      }
    }

    _createHud() {
      this.scorePanel = document.createElement('aside');
      this.scorePanel.className = 'ponyville-bowling-score';
      this.scorePanel.hidden = true;
      this.scorePanel.setAttribute('aria-label', '保龄球计分');
      this.scorePanel.innerHTML = `
        <details>
          <summary><span class="bowling-score-label"></span>
            <output id="ponyville-bowling-total" aria-label="总分"></output>
          </summary>
          <ol id="ponyville-bowling-scorecard" aria-label="十格计分卡"></ol>
        </details>
        <p id="ponyville-bowling-status" role="status"></p>`;
      this.scoreLabel = this.scorePanel.querySelector('.bowling-score-label');
      this.score = this.scorePanel.querySelector('output');
      this.scorecard = this.scorePanel.querySelector('ol');
      this.status = this.scorePanel.querySelector('p');

      this.launch = document.createElement('div');
      this.launch.className = 'ponyville-bowling-launch';
      this.launch.hidden = true;
      this.launch.innerHTML = `
        <output id="ponyville-bowling-angle" aria-label="当前角度" aria-live="off" hidden></output>
        <button type="button" id="ponyville-bowling-throw">按住瞄准 · 松手投球</button>`;
      this.angleOutput = this.launch.querySelector('output');
      this.throwButton = this.launch.querySelector('button');
      if (!this.app.isTouchDevice) this.throwButton.setAttribute('aria-keyshortcuts', 'R Space');
      this._bindThrowButton();
      document.body.append(this.scorePanel, this.launch);
    }

    _bindThrowButton() {
      const button = this.throwButton;
      button.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0 || !this.beginAim(event.pointerId)) return;
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
      });
      button.addEventListener('pointerup', (event) => {
        if (this.releaseAim(event.pointerId)) event.preventDefault();
      });
      for (const type of ['pointercancel', 'lostpointercapture']) {
        button.addEventListener(type, (event) => this.cancelAim(event.pointerId));
      }
      button.addEventListener('contextmenu', (event) => event.preventDefault());
      button.addEventListener('keydown', (event) => {
        if (event.code !== 'Space' && event.key !== 'Enter') return;
        event.preventDefault();
        event.stopPropagation();
        this.beginAim(event.code);
      });
      button.addEventListener('keyup', (event) => {
        if (event.code !== 'Space' && event.key !== 'Enter') return;
        event.preventDefault();
        event.stopPropagation();
        this.releaseAim(event.code);
      });
      button.addEventListener('click', (event) => {
        // Assistive technology can activate a button without sending a pointer or keyboard hold.
        if (event.detail === 0 && this.beginAim('activation')) this.releaseAim('activation');
      });
      button.addEventListener('blur', () => {
        this.cancelAim('Space');
        this.cancelAim('Enter');
        this.cancelAim('KeyR');
      });
    }

    _syncLaunch() {
      const lane = this.launchLane;
      this.launch.hidden = !this.canThrow(lane);
      this.angleOutput.hidden = !this.aim;
      if (this.aim) {
        const angle = Math.round(this.aim.angle);
        const label = (angle > 0 ? '+' : '') + angle + '°';
        if (this.angleOutput.value !== label) this.angleOutput.value = label;
      }
      if (this.launch.hidden) return;
      const shortcut = this.app.isTouchDevice ? '' : ' (R / 空格)';
      const text = this.aim ? '松手投球' : lane.match.phase === 'complete'
        ? '按住瞄准 · 开新局' + shortcut : '按住瞄准 · 松手投球' + shortcut;
      if (this.throwButton.textContent !== text) this.throwButton.textContent = text;
    }

    _syncScore() {
      const lane = this.selectedLane;
      this.scorePanel.hidden = !lane;
      if (!lane) return;
      const { match, number } = lane;
      this.scoreLabel.textContent = number + ' 号球道 · 计分';
      this.score.value = match.total + ' 分';
      this.scorecard.replaceChildren();
      match.frames.forEach((frame, index) => {
        const cell = document.createElement('li');
        const label = document.createElement('span');
        const marks = document.createElement('span');
        const score = document.createElement('strong');
        label.textContent = index + 1;
        marks.textContent = frame.marks.join(' ');
        score.textContent = frame.score ?? '';
        if (match.phase !== 'complete' && index === match.frameIndex) cell.setAttribute('aria-current', 'step');
        cell.append(label, marks, score);
        this.scorecard.append(cell);
      });

      if (this.shot) this.status.textContent = '投球中';
      else if (lane.pinsetter) {
        const roll = match.lastRoll;
        const result = roll && (roll.strike ? '全中！' : roll.spare ? '补中！' :
          roll.gutter ? '落入球沟' : '击倒 ' + roll.count + ' 瓶');
        this.status.textContent = result ? result + ' · 机器摆球中...' : '机器摆球中...';
      } else if (match.phase === 'complete') this.status.textContent = '本局结束 · ' + match.total + ' 分';
      else {
        const turn = '第 ' + (match.frameIndex + 1) + ' 格 · 第 ' + match.ballNumber + ' 球';
        const roll = match.lastRoll;
        const result = roll && (roll.strike ? '全中' : roll.spare ? '补中' :
          roll.gutter ? '落入球沟' : '击倒 ' + roll.count + ' 瓶');
        this.status.textContent = result ? result + ' · ' + turn : turn;
      }
    }
  }

  global.PonyvilleBowling = { BowlingSession, AIM_PERIOD_MS, LANE_DRIFT_MIN, LANE_DRIFT_MAX };
})(window);
