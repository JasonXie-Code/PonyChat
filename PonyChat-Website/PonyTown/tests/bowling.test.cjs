const assert = require('node:assert/strict');
const test = require('node:test');
const { BowlingMatch, BALL_START_Y, LANE_WIDTH } = require('../js/ponyville-bowling-game.js');

function bowl(match, aim, power) {
  assert.equal(match.roll(aim, power), true);
  match.update(5);
  assert.notEqual(match.phase, 'rolling');
  return match.lastRoll;
}

function reachTenthFrame(match) {
  for (let ball = 0; ball < 18; ball++) {
    const result = bowl(match, ball % 2 ? LANE_WIDTH : 0, 0.75);
    assert.deepEqual(result, { count: 0, strike: false, spare: false, gutter: true });
  }
  assert.equal(match.frameIndex, 9);
  assert.equal(match.phase, 'ready');
}

test('animates the launch and impacts before preserving the surviving pin for the spare', () => {
  const match = new BowlingMatch();
  const rack = match.pins.slice();
  assert.equal(match.roll(60, 0.75), true);
  assert.equal(match.roll(58, 0.75), false);
  match.update(0.15);
  assert.ok(match.ball.y < BALL_START_Y);
  assert.equal(match.phase, 'rolling');

  let showedFallenPins = false;
  for (let tick = 0; tick < 200 && match.phase === 'rolling'; tick++) {
    match.update(0.025);
    showedFallenPins ||= match.phase === 'rolling' && match.pins.some(pin => pin.fallen);
  }
  assert.equal(match.phase, 'ready');
  assert.equal(showedFallenPins, true);
  assert.equal(match.lastRoll.count, 9);
  assert.equal(match.frameIndex, 0);
  assert.equal(match.ballNumber, 2);
  assert.equal(match.pins.length, 1);
  assert.ok(rack.includes(match.pins[0]));
  assert.equal(match.frames[0].score, null);

  const spare = bowl(match, 76, 0.9);
  assert.equal(spare.count, 1);
  assert.equal(spare.spare, true);
  assert.deepEqual(match.frames[0].marks, ['9', '/']);
  assert.equal(match.frames[0].score, null);
  assert.equal(match.pins.length, 10);
  bowl(match, 58, 0.75);
  assert.equal(match.frames[0].score, 20);
  assert.equal(match.frames[1].score, null);
});

test('uses the same fixed-step roll results at different update rates', () => {
  const expected = new BowlingMatch();
  bowl(expected, 58, 0.75);
  for (const refreshRate of [30, 60, 144]) {
    const match = new BowlingMatch();
    assert.equal(match.roll(58, 0.75), true);
    for (let tick = 0; tick < refreshRate * 5 && match.phase === 'rolling'; tick++) {
      match.update(1 / refreshRate);
    }
    assert.equal(match.phase, 'ready');
    assert.deepEqual(match.frames, expected.frames);
    assert.deepEqual(match.lastRoll, expected.lastRoll);
  }
  assert.ok(bowl(new BowlingMatch(), 60, 0).count < bowl(new BowlingMatch(), 60, 0.8).count);
});

test('awards a perfect 300 for twelve strikes, including both tenth-frame bonus balls', () => {
  const match = new BowlingMatch();
  for (let i = 0; i < 12; i++) {
    assert.equal(bowl(match, 58, 0.75).strike, true);
    assert.equal(match.phase, i === 11 ? 'complete' : 'ready');
  }
  assert.deepEqual(match.frames.map(frame => frame.score), [30, 60, 90, 120, 150, 180, 210, 240, 270, 300]);
  assert.deepEqual(match.frames[9].marks, ['X', 'X', 'X']);
  assert.equal(match.total, 300);
  assert.equal(match.roll(58, 0.75), false);
});

test('uses the correct fresh or remaining rack for tenth-frame bonus balls', async t => {
  await t.test('an open frame ends after two rolls', () => {
    const match = new BowlingMatch();
    reachTenthFrame(match);
    bowl(match, 60, 0.75);
    bowl(match, 0, 0.75);
    assert.equal(match.phase, 'complete');
    assert.deepEqual(match.frames[9].rolls, [9, 0]);
    assert.equal(match.total, 9);
  });

  await t.test('a spare earns one bonus roll on a fresh rack', () => {
    const match = new BowlingMatch();
    reachTenthFrame(match);
    bowl(match, 60, 0.75);
    bowl(match, 76, 0.9);
    assert.equal(match.phase, 'ready');
    assert.equal(match.pins.length, 10);
    assert.equal(match.ballNumber, 3);
    bowl(match, 58, 0.75);
    assert.equal(match.phase, 'complete');
    assert.deepEqual(match.frames[9].marks, ['9', '/', 'X']);
    assert.equal(match.total, 20);
  });

  await t.test('a strike followed by a partial rack preserves standing pins for the last ball', () => {
    const match = new BowlingMatch();
    reachTenthFrame(match);
    bowl(match, 58, 0.75);
    assert.equal(match.pins.length, 10);
    bowl(match, 60, 0.75);
    assert.equal(match.pins.length, 1);
    bowl(match, 76, 0.9);
    assert.deepEqual(match.frames[9].marks, ['X', '9', '/']);
    assert.equal(match.total, 20);
  });

  await t.test('clearing the rack after a zero-pin bonus ball counts as a spare', () => {
    const match = new BowlingMatch();
    reachTenthFrame(match);
    bowl(match, 58, 0.75);
    bowl(match, 0, 0.75);
    const outcome = bowl(match, 58, 0.75);
    assert.equal(outcome.spare, true);
    assert.equal(outcome.strike, false);
    assert.deepEqual(match.frames[9].rolls, [10, 0, 10]);
    assert.equal(match.total, 20);
  });
});

test('bowling aim starts at randomized non-center angles, sweeps at 1.5x speed, adds random drift, and runs mechanical pinsetter', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const makeEl = () => ({
    className: '', id: '', innerHTML: '', textContent: '', value: '', hidden: false,
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute() {}, appendChild() {}, append() {}, replaceChildren() {}, remove() {}, addEventListener() {},
    querySelector: () => makeEl(),
  });
  let fakeNow = 1000;
  const audioLog = [];
  const ctx = vm.createContext({
    window: {},
    document: { createElement: makeEl, body: { appendChild() {}, append() {} }, hidden: false },
    performance: { now: () => fakeNow },
    Math,
    WeakMap,
    PonyvilleBowlingGame: require('../js/ponyville-bowling-game.js'),
    PonyvilleBowlingAudio: {
      BowlingAudio: class {
        unlock() {}
        stop() {}
        stopRoll() { audioLog.push('stopRoll'); }
        startRoll() { audioLog.push('startRoll'); }
        land() { audioLog.push('land'); }
        pins() { audioLog.push('pins'); }
        pinsetterSweep() { audioLog.push('pinsetterSweep'); }
        pinsetterDrop() { audioLog.push('pinsetterDrop'); }
        celebrate(k) { audioLog.push('celebrate:' + k); }
      }
    },
  });
  ctx.window = ctx;
  vm.runInContext(fs.readFileSync(require.resolve('../js/ponyville-bowling-render.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(require.resolve('../js/ponyville-bowling.js'), 'utf8'), ctx);
  const { BowlingSession, AIM_PERIOD_MS, LANE_DRIFT_MIN, LANE_DRIFT_MAX } = ctx.window.PonyvilleBowling;
  const { computePinsetterPose, collectSorted } = ctx.window.PonyvilleBowlingRender;

  // 1. 1.5x faster aim oscillation (1850 / 1.5 = 1233 ms)
  assert.equal(AIM_PERIOD_MS, Math.round(1850 / 1.5));

  const app = {
    sceneFade: null,
    photoMode: false,
    fx: { addSparkles() {} },
    player: {
      x: 182, y: 315, z: 0, heldItem: 'bowling_ball',
      getMuzzleWorldPos: () => ({ x: 182, y: 295, lookRight: true }),
    },
    _syncHeldItemPill() {},
  };
  const session = new BowlingSession(app, {
    bowlingLanes: [{ number: 1, x: 182 }],
    props: [{ key: 'bowl_ball_return', x: 276, y: 316 }]
  });

  // 2. Randomized non-center starting angles across 40 trials
  const startAngles = [];
  for (let i = 0; i < 40; i++) {
    fakeNow += 500;
    app.player.heldItem = 'bowling_ball';
    assert.equal(session.beginAim('test'), true);
    assert.ok(Math.abs(session.aim.angle) > 2.5, `starting aim angle ${session.aim.angle} too close to center (rapid-tap cheese)`);
    startAngles.push(session.aim.angle);
    session.cancelAim('test');
  }
  assert.ok(startAngles.some(a => a > 0), 'random starting angles should include right side');
  assert.ok(startAngles.some(a => a < 0), 'random starting angles should include left side');
  assert.ok(new Set(startAngles.map(a => a.toFixed(1))).size >= 15, 'starting aim angles should vary randomly across attempts');

  // 3. Random lane drift deflects the ball smoothly on the maple lane
  const straight = new BowlingMatch();
  const rightDrift = new BowlingMatch();
  const leftDrift = new BowlingMatch();
  straight.roll(60, 0.75, 0);
  rightDrift.roll(60, 0.75, 12);
  leftDrift.roll(60, 0.75, -12);
  straight.update(0.6);
  rightDrift.update(0.6);
  leftDrift.update(0.6);
  assert.ok(rightDrift.ball.x > straight.ball.x + 1.5, 'positive lane drift should curve right');
  assert.ok(leftDrift.ball.x < straight.ball.x - 1.5, 'negative lane drift should curve left');

  // 4. Live shot assigns bounded random drift, launches ball return & mechanical pinsetter animation
  app.player.heldItem = 'bowling_ball';
  assert.equal(session.beginAim('live'), true);
  assert.equal(session.releaseAim('live'), true);
  assert.ok(session.shot, 'shot should start after releaseAim');
  assert.ok(Math.abs(session.shot.drift) >= LANE_DRIFT_MIN && Math.abs(session.shot.drift) <= LANE_DRIFT_MAX,
    `shot drift ${session.shot.drift} should stay within [${LANE_DRIFT_MIN}, ${LANE_DRIFT_MAX}]`);

  // Force a controlled strike aim to verify full_reset pinsetter sequence cleanly
  session.shot.aimX = 58;
  session.shot.drift = 0;
  for (let i = 0; i < 120 && session.shot; i++) {
    session.update(0.05);
  }
  assert.equal(session.shot, null);
  const lane = session.lanes[0];
  assert.ok(lane.pinsetter, 'mechanical pinsetter should activate right after shot finishes');
  assert.equal(lane.pinsetter.mode, 'full_reset');
  assert.ok(lane.ballReturn, 'ball return track animation should run after ball exits lane');
  assert.equal(lane.celebration?.kind, 'strike');
  assert.ok(audioLog.includes('pinsetterSweep'));

  // Cannot throw while mechanical pinsetter is active
  app.player.heldItem = 'bowling_ball';
  assert.equal(session.canThrow(lane), false, 'throwing must be blocked while mechanical pinsetter is cycling');

  // Verify sweep phase & carriage phase render items via computePinsetterPose + collectSorted
  session.update(0.25); // sweep phase
  const sweepPose = computePinsetterPose(lane.pinsetter);
  assert.equal(sweepPose.showSweep, true);
  assert.equal(sweepPose.pushSweep, true);

  session.update(0.45); // carriage lowering 10 fresh pins phase (~0.70s)
  const carryPose = computePinsetterPose(lane.pinsetter);
  assert.equal(carryPose.showCarriage, true);
  assert.equal(carryPose.carriedPins?.length, 10);
  const renderList = [];
  collectSorted(renderList, session);
  assert.ok(renderList.some(it => it.special === 'carriage'), 'render list should include overhead mechanical carriage');

  // Finish pinsetter cycle -> drop sound fires, pinsetter clears, player can throw again
  for (let i = 0; i < 40 && lane.pinsetter; i++) {
    session.update(0.05);
  }
  assert.equal(lane.pinsetter, null);
  assert.ok(audioLog.includes('pinsetterDrop'), 'pinsetter drop clack sound should play on touchdown');
  assert.equal(session.canThrow(lane), true, 'player can throw again once pinsetter finishes');

  // 5. Verify spare_reset mechanical sequence (lifts surviving standing pin while sweeping fallen pins)
  app.player.heldItem = 'bowling_ball';
  assert.equal(session.beginAim('spare-test'), true);
  assert.equal(session.releaseAim('spare-test'), true);
  session.shot.aimX = 60; // hits 9 pins leaving 1 standing pin
  session.shot.drift = 0;
  for (let i = 0; i < 120 && session.shot; i++) {
    session.update(0.05);
  }
  assert.ok(lane.pinsetter);
  assert.equal(lane.pinsetter.mode, 'spare_reset');
  assert.equal(lane.pinsetter.liftedPins.length, 1);
  assert.equal(lane.pinsetter.sweptPins.length, 9);
  lane.pinsetter.elapsed = 0.68; // mid-sweep under hovering surviving pin
  const sparePose = computePinsetterPose(lane.pinsetter);
  assert.equal(sparePose.showCarriage, true);
  assert.equal(sparePose.showSweep, true);
  assert.equal(sparePose.carriedPins?.length, 1);
  assert.ok(sparePose.pinLift > 10, 'surviving pin should be lifted high above deck while fallen pins are swept');
});
