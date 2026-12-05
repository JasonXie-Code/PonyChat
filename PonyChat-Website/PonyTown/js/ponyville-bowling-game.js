((global) => {
  'use strict';

  const LANE_WIDTH = 120;
  const LANE_LENGTH = 360;
  const GUTTER_WIDTH = 7;
  const BALL_RADIUS = 6;
  const BALL_START_X = LANE_WIDTH / 2;
  const BALL_START_Y = LANE_LENGTH - 26;
  const PIN_RADIUS = 3.25;
  const PIN_HEAD_Y = 47;
  const PIN_SPACING = 12;
  const PIN_COUNT = 10;
  const FRAME_COUNT = 10;
  const FINAL_FRAME = FRAME_COUNT - 1;

  // Fixed steps keep collision results stable at different display refresh rates.
  const STEP_SECONDS = 1 / 120;
  const SETTLE_STEPS = Math.round(0.9 / STEP_SECONDS);
  const MAX_SHOT_STEPS = Math.round(3.2 / STEP_SECONDS);
  const PIN_DRAG = Math.exp(-2.4 * STEP_SECONDS);
  const KNOCKDOWN_SPEED = 22;
  const BALL_INVERSE_MASS = 0.23;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function makeRack() {
    const pins = [];
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column <= row; column++) {
        pins.push({
          x: BALL_START_X + (column - row / 2) * PIN_SPACING,
          y: PIN_HEAD_Y - row * PIN_SPACING * Math.sqrt(3) / 2,
          vx: 0,
          vy: 0,
          fallen: false
        });
      }
    }
    return pins;
  }

  function tenthComplete(rolls) {
    if (rolls.length < 2) return false;
    return rolls[0] + rolls[1] < PIN_COUNT || rolls.length === 3;
  }

  function framePoints(rollsByFrame, index) {
    const rolls = rollsByFrame[index];
    if (index === FINAL_FRAME) {
      return tenthComplete(rolls) ? rolls.reduce((sum, pins) => sum + pins, 0) : null;
    }
    if (rolls[0] !== PIN_COUNT && rolls.length < 2) return null;
    const firstTwo = rolls[0] + (rolls[1] || 0);
    if (firstTwo < PIN_COUNT) return firstTwo;

    const upcoming = rollsByFrame.slice(index + 1).flat();
    const bonusRolls = rolls[0] === PIN_COUNT ? 2 : 1;
    if (upcoming.length < bonusRolls) return null;
    return PIN_COUNT + upcoming.slice(0, bonusRolls).reduce((sum, pins) => sum + pins, 0);
  }

  function cumulativeScores(rollsByFrame) {
    const scores = Array(FRAME_COUNT).fill(null);
    let total = 0;
    for (let index = 0; index < FRAME_COUNT; index++) {
      const points = framePoints(rollsByFrame, index);
      if (points === null) break;
      total += points;
      scores[index] = total;
    }
    return scores;
  }

  function collide(a, b, radiusSum, inverseMassA, bounce) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distanceSq = dx * dx + dy * dy;
    if (distanceSq >= radiusSum * radiusSum) return 0;

    const distance = Math.sqrt(distanceSq);
    const nx = distance > 0 ? dx / distance : 0;
    const ny = distance > 0 ? dy / distance : -1;
    const correction = (radiusSum - distance) / (inverseMassA + 1);
    a.x -= correction * nx * inverseMassA;
    a.y -= correction * ny * inverseMassA;
    b.x += correction * nx;
    b.y += correction * ny;

    const approach = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (approach >= 0) return 0;
    const impulse = -(1 + bounce) * approach / (inverseMassA + 1);
    a.vx -= impulse * nx * inverseMassA;
    a.vy -= impulse * ny * inverseMassA;
    b.vx += impulse * nx;
    b.vy += impulse * ny;
    return impulse;
  }

  class BowlingMatch {
    constructor() {
      this.phase = 'ready';
      this.ball = null;
      this.pins = makeRack();
      this.frames = Array.from({ length: FRAME_COUNT }, () => ({ rolls: [], marks: [], score: null }));
      this.frameIndex = 0;
      this.total = 0;
      this.lastRoll = null;
      this._freshRack = true;
      this._remainder = 0;
    }

    get ballNumber() {
      return this.frames[this.frameIndex].rolls.length + Number(this.phase !== 'complete');
    }

    roll(aimX, power, drift = 0) {
      if (this.phase !== 'ready' || !Number.isFinite(aimX) || !Number.isFinite(power)) return false;
      const dx = clamp(aimX, 0, LANE_WIDTH) - BALL_START_X;
      const dy = PIN_HEAD_Y - BALL_START_Y;
      const speed = 178 + clamp(power, 0, 1) * 217;
      const directionLength = Math.hypot(dx, dy);
      this.ball = {
        x: BALL_START_X,
        y: BALL_START_Y,
        vx: (dx / directionLength) * speed,
        vy: (dy / directionLength) * speed,
        drift: Number.isFinite(drift) ? drift : 0,
        gutter: false
      };
      this.phase = 'rolling';
      this._shotSteps = 0;
      this._settleSteps = 0;
      this._shotInGutter = false;
      this._remainder = 0;
      return true;
    }

    update(dtSeconds) {
      if (this.phase !== 'rolling' || !Number.isFinite(dtSeconds) || dtSeconds <= 0) return;
      this._remainder += dtSeconds;
      while (this._remainder >= STEP_SECONDS && this.phase === 'rolling') {
        this._remainder -= STEP_SECONDS;
        this._advance();
      }
    }

    _advance() {
      this._advancePins();
      if (this.ball) {
        this._advanceBall();
      } else {
        this._settleSteps++;
        if (this._settleSteps >= SETTLE_STEPS) this._finishRoll();
      }
    }

    _advanceBall() {
      const ball = this.ball;
      this._shotSteps++;
      if (!ball.gutter && ball.drift) {
        ball.vx += ball.drift * STEP_SECONDS;
      }
      ball.x = clamp(ball.x + ball.vx * STEP_SECONDS, 0, LANE_WIDTH);
      ball.y += ball.vy * STEP_SECONDS;
      if (ball.x <= GUTTER_WIDTH || ball.x >= LANE_WIDTH - GUTTER_WIDTH) {
        ball.gutter = true;
        this._shotInGutter = true;
      }
      if (!ball.gutter) {
        for (const pin of this.pins) {
          const impulse = collide(ball, pin, BALL_RADIUS + PIN_RADIUS, BALL_INVERSE_MASS, 0.45);
          if (impulse >= KNOCKDOWN_SPEED) pin.fallen = true;
        }
      }
      if (ball.y < -BALL_RADIUS || ball.y > BALL_START_Y + BALL_RADIUS || this._shotSteps >= MAX_SHOT_STEPS) {
        this.ball = null;
      }
    }

    _advancePins() {
      for (const pin of this.pins) {
        pin.x += pin.vx * STEP_SECONDS;
        pin.y += pin.vy * STEP_SECONDS;
        pin.vx *= PIN_DRAG;
        pin.vy *= PIN_DRAG;
        if (pin.x < PIN_RADIUS || pin.x > LANE_WIDTH - PIN_RADIUS) {
          pin.x = clamp(pin.x, PIN_RADIUS, LANE_WIDTH - PIN_RADIUS);
          pin.vx *= -0.16;
        }
        if (pin.y < PIN_RADIUS) {
          pin.y = PIN_RADIUS;
          pin.vy = Math.abs(pin.vy) * 0.16;
        }
      }

      for (let i = 0; i < this.pins.length; i++) {
        for (let j = i + 1; j < this.pins.length; j++) {
          const first = this.pins[i];
          const second = this.pins[j];
          const impulse = collide(first, second, PIN_RADIUS * 2, 1, 0.35);
          if (impulse >= KNOCKDOWN_SPEED) first.fallen = second.fallen = true;
        }
      }
    }

    _finishRoll() {
      const standing = this.pins.filter(pin => !pin.fallen);
      const count = this.pins.length - standing.length;
      const strike = this._freshRack && count === PIN_COUNT;
      const spare = !this._freshRack && count === this.pins.length;
      const { rolls, marks } = this.frames[this.frameIndex];
      rolls.push(count);
      marks.push(strike ? 'X' : spare ? '/' : count === 0 ? '–' : String(count));
      this.lastRoll = { count, strike, spare, gutter: this._shotInGutter && count === 0 };
      const scores = cumulativeScores(this.frames.map(frame => frame.rolls));
      this.frames.forEach((frame, index) => {
        frame.score = scores[index];
      });
      this.total = scores.reduce((total, score) => score ?? total, 0);

      const finalFrame = this.frameIndex === FINAL_FRAME;
      if (finalFrame && tenthComplete(rolls)) {
        this.phase = 'complete';
        return;
      }

      if (!finalFrame && (strike || rolls.length === 2)) {
        this.frameIndex++;
        this._resetRack();
      } else if (finalFrame && (strike || spare)) {
        this._resetRack();
      } else {
        this.pins = standing;
        for (const pin of standing) pin.vx = pin.vy = 0;
        this._freshRack = false;
      }
      this.phase = 'ready';
    }

    _resetRack() {
      this.pins = makeRack();
      this._freshRack = true;
    }
  }

  const api = {
    BowlingMatch,
    LANE_WIDTH,
    LANE_LENGTH,
    GUTTER_WIDTH,
    BALL_START_X,
    BALL_START_Y,
    BALL_RADIUS,
    PIN_HEAD_Y,
    PIN_RADIUS
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else global.PonyvilleBowlingGame = api;
})(globalThis);
