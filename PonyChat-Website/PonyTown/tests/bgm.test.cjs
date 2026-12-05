const assert = require('node:assert/strict');
const { existsSync, readFileSync, statSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = readFileSync(join(__dirname, '../js/ponyville-bgm.js'), 'utf8');

function setup(opts = {}) {
  const document = new EventTarget();
  document.readyState = 'loading';
  document.hidden = false;
  const frames = new Map();
  let frameId = 0;
  let now = 0;
  const timers = new Map();
  let timerId = 0;
  const storageMap = new Map(Object.entries(opts.storage || {}));
  const localStorage = {
    getItem: k => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => { storageMap.set(k, String(v)); },
    removeItem: k => { storageMap.delete(k); },
  };
  const playHook = typeof opts.onPlay === 'function' ? opts.onPlay : null;

  class Audio {
    dataset = {};
    src = '';
    paused = true;
    currentTime = 0;
    error = null;
    loadCount = 0;

    play() {
      if (playHook) return playHook(this);
      this.paused = false;
      return Promise.resolve();
    }

    pause() {
      this.paused = true;
    }

    removeAttribute(name) {
      assert.equal(name, 'src');
      this.src = '';
    }

    load() {
      this.loadCount += 1;
    }
  }

  const sandbox = {
    Audio,
    document,
    localStorage,
    performance: { now: () => now },
    setTimeout: (fn, ms) => {
      const id = ++timerId;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout: id => timers.delete(id),
    requestAnimationFrame: callback => {
      frames.set(++frameId, callback);
      return frameId;
    },
    cancelAnimationFrame: id => frames.delete(id),
  };
  vm.runInNewContext(source, sandbox);
  const bgm = new sandbox.PonyvilleBGM.PonyvilleBGMController();

  return {
    PonyvilleBGM: sandbox.PonyvilleBGM,
    bgm,
    frames,
    timers,
    storageMap,
    flushTimers() {
      const pending = [...timers.entries()];
      timers.clear();
      for (const [, t] of pending) t.fn();
    },
    setHidden(hidden) {
      document.hidden = hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    },
    tick(ms) {
      now += ms;
      const ready = [...frames.values()];
      frames.clear();
      for (const callback of ready) callback(now);
    },
  };
}

function activeDeck(bgm) {
  return bgm._decks[bgm._activeDeckIdx];
}

test('switching tabs preserves playback and respects a pause outside the page', async () => {
  const { bgm, setHidden, tick } = setup();
  bgm.playManualTrack('a-walk-in-the-park');
  await Promise.resolve();
  tick(650);
  const active = activeDeck(bgm);
  active.currentTime = 30;

  setHidden(true);
  assert.equal(active.paused, false);
  assert.equal(active.currentTime, 30);
  assert.equal(active.volume, bgm.volume);
  assert.equal(active.loop, true);

  active.pause();
  setHidden(false);
  assert.equal(active.paused, true);
});

test('hiding mid-fade keeps the selected track audible and releases the previous deck', async () => {
  const { bgm, frames, setHidden, tick } = setup();
  bgm.playManualTrack('a-walk-in-the-park');
  await Promise.resolve();
  tick(650);
  const previous = activeDeck(bgm);

  bgm.playManualTrack('chilling-out');
  await Promise.resolve();
  const active = activeDeck(bgm);
  tick(325);
  assert.ok(active.volume > 0 && active.volume < bgm.volume);
  assert.equal(previous.paused, false);
  bgm.setVolume(0.35);
  setHidden(true);

  assert.equal(active.paused, false);
  assert.equal(active.volume, 0.35);
  assert.equal(previous.paused, true);
  assert.equal(previous.src, '');
  assert.equal(frames.size, 0);
});

test('a track that starts after hiding reaches full volume without a frame', async () => {
  const { bgm, frames, setHidden } = setup();
  bgm.playManualTrack('a-walk-in-the-park');
  setHidden(true);
  await Promise.resolve();

  const active = activeDeck(bgm);
  assert.equal(active.paused, false);
  assert.equal(active.volume, bgm.volume);
  assert.equal(frames.size, 0);

  bgm.setEnabled(false);
  setHidden(false);
  assert.equal(active.paused, true);
});

test('a replacement track keeps its source when it reuses a fading deck just before hiding', async () => {
  const { bgm, frames, setHidden, tick } = setup();
  bgm.playManualTrack('a-walk-in-the-park');
  await Promise.resolve();
  tick(650);
  bgm.playManualTrack('chilling-out');
  await Promise.resolve();

  bgm.playManualTrack('bittersweet');
  setHidden(true);
  await Promise.resolve();

  const active = activeDeck(bgm);
  assert.match(active.src, /bittersweet\.opus(\?v=[^&]+)?$/);
  assert.equal(active.paused, false);
  assert.equal(active.volume, bgm.volume);
  assert.equal(frames.size, 0);
});

test('an ending one-shot restores the scene track in the background and rotates playlist tracks automatically', async () => {
  const { bgm, frames, setHidden, tick } = setup();
  bgm.updateScene({ zoneId: 'ponyville' }, true);
  await Promise.resolve();
  tick(650);
  bgm.triggerSpecialTrack('sleepytime', 'Lullaby', { oneShot: true });
  await Promise.resolve();
  setHidden(true);

  const oneShot = activeDeck(bgm);
  assert.equal(oneShot.loop, false);
  oneShot.onended();
  await Promise.resolve();

  const restored = activeDeck(bgm);
  assert.match(restored.src, /pt-warm\.opus(\?v=[^&]+)?$/);
  assert.equal(restored.paused, false);
  assert.equal(restored.volume, bgm.volume);
  assert.equal(restored.loop, false);
  assert.equal(frames.size, 0);

  // When the restored scene track finishes naturally in the background, it advances to another track in the pool!
  restored.onended();
  await Promise.resolve();
  const rotated = activeDeck(bgm);
  assert.notEqual(rotated.dataset.trackId, 'pt-warm');
  assert.ok(bgm.getState().playlist.some(t => t.id === rotated.dataset.trackId));
  assert.equal(rotated.paused, false);
  assert.equal(rotated.volume, bgm.volume);
  assert.equal(frames.size, 0);
});

test('hybrid mode blends Pony Town seasonal/classical canvas with SIM lively landmarks and shops', () => {
  const { PonyvilleBGM } = setup();
  const { resolveSceneTrack } = PonyvilleBGM;

  // Four-season open street canvas -> Pony Town classical/orchestral
  assert.equal(resolveSceneTrack({ zoneId: 'ponyville', season: 'spring', timeIdx: 0 }, 'hybrid').trackId, 'pt-blossom');
  assert.equal(resolveSceneTrack({ zoneId: 'ponyville', season: 'summer', timeIdx: 0 }, 'hybrid').trackId, 'pt-warm');
  assert.equal(resolveSceneTrack({ zoneId: 'ponyville', season: 'autumn', timeIdx: 0 }, 'hybrid').trackId, 'pt-jacket');
  assert.equal(resolveSceneTrack({ zoneId: 'ponyville', season: 'winter', timeIdx: 0 }, 'hybrid').trackId, 'pt-reverie');

  // Marketplace shifts from lively SIM daytime -> PT dusk/night/winter
  assert.equal(resolveSceneTrack({ zoneId: 'ponyville', x: 3000, y: 1800, timeIdx: 0, season: 'summer' }, 'hybrid').trackId, 'shopping-frenzy');
  assert.equal(resolveSceneTrack({ zoneId: 'ponyville', x: 3000, y: 1800, timeIdx: 1, season: 'summer' }, 'hybrid').trackId, 'pt-bazar');
  assert.equal(resolveSceneTrack({ zoneId: 'ponyville', x: 3000, y: 1800, timeIdx: 2, season: 'summer' }, 'hybrid').trackId, 'pt-bazar-night');
  assert.equal(resolveSceneTrack({ zoneId: 'ponyville', x: 3000, y: 1800, timeIdx: 0, season: 'winter' }, 'hybrid').trackId, 'pt-holidays');

  // Crossing the central river stone bridge (x=3200..3400, y=1824) stays continuously in the marketplace pool with ZERO music switch
  for (const style of ['hybrid', 'ponytown', 'sim']) {
    for (const timeIdx of [0, 1, 2]) {
      const west = resolveSceneTrack({ zoneId: 'town_hall', x: 2965, y: 1771, timeIdx, season: 'summer' }, style);
      const midBridge = resolveSceneTrack({ zoneId: 'ponyville', x: 3294, y: 1824, timeIdx, season: 'summer' }, style);
      const riverBesideBridge = resolveSceneTrack({ zoneId: 'ponyville', x: 3340, y: 1920, timeIdx, season: 'summer' }, style);
      const eastMarket = resolveSceneTrack({ zoneId: 'east_town', x: 3560, y: 1860, timeIdx, season: 'summer' }, style);
      const eastSouthTents = resolveSceneTrack({ zoneId: 'east_town', x: 3500, y: 2130, timeIdx, season: 'summer' }, style);
      assert.deepEqual(Array.from(midBridge.tracks), Array.from(west.tracks), `${style} t=${timeIdx}: bridge mid must match west market`);
      assert.deepEqual(Array.from(riverBesideBridge.tracks), Array.from(west.tracks), `${style} t=${timeIdx}: river crossing must match west market`);
      assert.deepEqual(Array.from(eastMarket.tracks), Array.from(west.tracks), `${style} t=${timeIdx}: east market must match west market`);
      assert.deepEqual(Array.from(eastSouthTents.tracks), Array.from(west.tracks), `${style} t=${timeIdx}: east south tents must match west market`);
    }
  }
  // Adjacent landmarks (Town Hall, Sugarcube, Library, Clock Tower) must remain outside marketplace
  assert.notEqual(resolveSceneTrack({ zoneId: 'town_hall', x: 2527, y: 1881, timeIdx: 0, season: 'summer' }, 'hybrid').trackId, 'shopping-frenzy');
  assert.notEqual(resolveSceneTrack({ zoneId: 'sugarcube', x: 2992, y: 2272, timeIdx: 0, season: 'summer' }, 'hybrid').trackId, 'shopping-frenzy');
  assert.notEqual(resolveSceneTrack({ zoneId: 'golden_oak', x: 2862, y: 1197, timeIdx: 0, season: 'summer' }, 'hybrid').trackId, 'shopping-frenzy');
  assert.notEqual(resolveSceneTrack({ zoneId: 'clock_tower', x: 3672, y: 2090, timeIdx: 0, season: 'summer' }, 'hybrid').trackId, 'shopping-frenzy');

  // Calm track 'busywork' must not appear in lively marketplace or shopping playlists
  for (const style of ['hybrid', 'sim', 'ponytown']) {
    const mkt = resolveSceneTrack({ zoneId: 'ponyville', x: 3000, y: 1800, timeIdx: 0, season: 'summer' }, style);
    assert.ok(!Array.from(mkt.tracks).includes('busywork'), `${style} marketplace playlist must not include calm busywork`);
  }
  assert.ok(!Array.from(resolveSceneTrack({ isInterior: true, interiorId: 'barnyard', timeIdx: 0 }, 'hybrid').tracks).includes('busywork'));
  assert.ok(!Array.from(resolveSceneTrack({ isInterior: true, interiorId: 'quills_sofas', timeIdx: 0 }, 'sim').tracks).includes('busywork'));

  // Signature interiors: quiet classical PT vs lively SIM
  assert.equal(resolveSceneTrack({ isInterior: true, interiorId: 'golden_oak', timeIdx: 0 }, 'hybrid').trackId, 'pt-the-smell-of-books');
  assert.equal(resolveSceneTrack({ isInterior: true, interiorId: 'carousel', timeIdx: 0 }, 'hybrid').trackId, 'pt-waltz');
  assert.equal(resolveSceneTrack({ isInterior: true, interiorId: 'hospital', timeIdx: 0 }, 'hybrid').trackId, 'pt-largo');
  assert.equal(resolveSceneTrack({ isInterior: true, interiorId: 'schoolhouse', timeIdx: 0 }, 'hybrid').trackId, 'pt-back-to-school');
  assert.equal(resolveSceneTrack({ isInterior: true, interiorId: 'sugarcube', season: 'summer' }, 'hybrid').trackId, 'edible-housing');
  assert.equal(resolveSceneTrack({ isInterior: true, interiorId: 'sugarcube', season: 'winter' }, 'hybrid').trackId, 'pt-holidays');
  assert.equal(resolveSceneTrack({ isInterior: true, interiorId: 'bowling_alley', timeIdx: 0 }, 'hybrid').trackId, 'workout');
  assert.equal(resolveSceneTrack({ isInterior: true, interiorId: 'zecora_hut', timeIdx: 0 }, 'hybrid').trackId, 'zebra-out-of-water');

  // Day Spa zone-by-zone blend
  assert.equal(resolveSceneTrack({ isInterior: true, interiorId: 'day_spa', zoneId: 'day_spa_lobby' }, 'hybrid').trackId, 'a-luscious-massage');
  assert.equal(resolveSceneTrack({ isInterior: true, interiorId: 'day_spa', zoneId: 'day_spa_hotspring' }, 'hybrid').trackId, 'pt-ambient-b-flat');
  assert.equal(resolveSceneTrack({ isInterior: true, interiorId: 'day_spa', zoneId: 'day_spa_vip_lotus' }, 'hybrid').trackId, 'pt-orchid');
  assert.equal(resolveSceneTrack({ isInterior: true, interiorId: 'day_spa', zoneId: 'day_spa_vip_crystal' }, 'hybrid').trackId, 'lavender-bliss');
});

test('ponytown and sim style modes strictly stay within their source catalogs and persist via setStyle', async () => {
  const { PonyvilleBGM, bgm, storageMap, tick } = setup();
  const { TRACK_MAP, COTTAGE_TRACKS_HYBRID, COTTAGE_TRACKS_PT, COTTAGE_TRACKS_SIM, resolveSceneTrack } = PonyvilleBGM;

  const sampleContexts = [
    { page: 'creator' },
    { page: 'gallery' },
    { zoneId: 'ponyville', season: 'spring', timeIdx: 0 },
    { zoneId: 'ponyville', season: 'summer', timeIdx: 0 },
    { zoneId: 'ponyville', season: 'autumn', timeIdx: 1 },
    { zoneId: 'ponyville', season: 'winter', timeIdx: 2 },
    { zoneId: 'ponyville', x: 3000, y: 1800, timeIdx: 0 },
    { zoneId: 'everfree', timeIdx: 2 },
    { zoneId: 'cloudominium', flying: true, timeIdx: 0 },
    { isInterior: true, interiorId: 'golden_oak', timeIdx: 0 },
    { isInterior: true, interiorId: 'sugarcube', timeIdx: 0 },
    { isInterior: true, interiorId: 'day_spa', zoneId: 'day_spa_hotspring' },
    { isInterior: true, interiorId: 'bowling_alley', timeIdx: 1 },
    { isInterior: true, interiorId: 'joke_shop', timeIdx: 0 },
  ];

  for (const ctx of sampleContexts) {
    const hyb = resolveSceneTrack(ctx, 'hybrid');
    assert.ok(hyb.tracks.length >= 3, `expected >=3 hybrid tracks for ${JSON.stringify(ctx)}`);

    const pt = resolveSceneTrack(ctx, 'ponytown');
    assert.ok(pt.tracks.length >= 3, `expected >=3 ponytown tracks for ${JSON.stringify(ctx)}`);
    for (const tid of pt.tracks) {
      assert.equal(TRACK_MAP.get(tid)?.source, 'ponytown', `expected ponytown track ${tid} for ${JSON.stringify(ctx)}`);
    }

    const sim = resolveSceneTrack(ctx, 'sim');
    assert.ok(sim.tracks.length >= 3, `expected >=3 sim tracks for ${JSON.stringify(ctx)}`);
    for (const tid of sim.tracks) {
      assert.equal(TRACK_MAP.get(tid)?.source, 'sim', `expected sim track ${tid} for ${JSON.stringify(ctx)}`);
    }
  }

  assert.equal(Object.keys(COTTAGE_TRACKS_HYBRID).length, 42);
  assert.equal(Object.keys(COTTAGE_TRACKS_PT).length, 42);
  assert.equal(Object.keys(COTTAGE_TRACKS_SIM).length, 42);
  for (const cid of Object.keys(COTTAGE_TRACKS_HYBRID)) {
    const hPool = resolveSceneTrack({ isInterior: true, interiorId: cid }, 'hybrid');
    const pPool = resolveSceneTrack({ isInterior: true, interiorId: cid }, 'ponytown');
    const sPool = resolveSceneTrack({ isInterior: true, interiorId: cid }, 'sim');
    assert.ok(hPool.tracks.length >= 3, `expected >=3 hybrid tracks for ${cid}`);
    assert.ok(pPool.tracks.length >= 3, `expected >=3 PT tracks for ${cid}`);
    assert.ok(sPool.tracks.length >= 3, `expected >=3 SIM tracks for ${cid}`);
    for (const tid of pPool.tracks) assert.equal(TRACK_MAP.get(tid)?.source, 'ponytown', `expected PT track ${tid} for ${cid}`);
    for (const tid of sPool.tracks) assert.equal(TRACK_MAP.get(tid)?.source, 'sim', `expected SIM track ${tid} for ${cid}`);
  }

  // Switching style exits manual lock, persists preference, and crossfades to the matching style track
  bgm.updateScene({ zoneId: 'ponyville', season: 'summer', timeIdx: 0 }, true);
  await Promise.resolve();
  tick(650);
  assert.equal(bgm.currentTrackId, 'pt-warm');

  bgm.playManualTrack('edible-housing');
  await Promise.resolve();
  assert.equal(bgm.mode, 'manual');

  bgm.setStyle('sim');
  await Promise.resolve();
  assert.equal(bgm.style, 'sim');
  assert.equal(bgm.mode, 'auto');
  assert.equal(bgm.currentTrackId, 'a-walk-in-the-park');
  assert.equal(storageMap.get('ponychat_bgm_style_v1'), 'sim');

  // Restoring style preference on a fresh controller
  const restored = setup({ storage: { ponychat_bgm_style_v1: 'ponytown' } });
  assert.equal(restored.bgm.style, 'ponytown');
});

test('all 78 catalog tracks have non-empty Opus files and match manifest.json', () => {
  const { PonyvilleBGM } = setup();
  const bgmDir = join(__dirname, '../audio/bgm');
  const manifest = JSON.parse(readFileSync(join(bgmDir, 'manifest.json'), 'utf8'));
  const manifestIds = new Set(manifest.tracks.map(t => t.id));

  assert.equal(PonyvilleBGM.TRACKS.length, 78);
  assert.equal(PonyvilleBGM.TRACKS.filter(t => t.source === 'ponytown').length, 42);
  assert.equal(PonyvilleBGM.TRACKS.filter(t => t.source === 'sim').length, 36);
  assert.equal(manifest.tracks.length, 78);
  assert.equal(manifest.loudnorm, undefined, 'BGM must not use dynamic loudnorm');
  assert.equal(manifest.targetPeakDb, -0.1, 'BGM manifest must target -0.1 dBFS linear peak');

  for (const tr of PonyvilleBGM.TRACKS) {
    assert.ok(manifestIds.has(tr.id), `manifest.json missing ${tr.id}`);
    const filePath = join(bgmDir, `${tr.id}.opus`);
    assert.ok(existsSync(filePath), `missing audio file ${tr.id}.opus`);
    assert.ok(statSync(filePath).size > 10000, `suspiciously small opus file ${tr.id}.opus`);
  }
  for (const entry of manifest.tracks) {
    assert.ok(typeof entry.peakDb === 'number' && entry.peakDb >= -0.60 && entry.peakDb <= -0.03,
      `unexpected peakDb ${entry.peakDb} for ${entry.id}`);
  }
  const { bgm } = setup();
  const retryUrl = bgm._retryUrl('pt-warm', 'manual');
  assert.equal((retryUrl.match(/\?/g) || []).length, 1, 'retry URL must not contain duplicate ?');
  assert.match(retryUrl, /pt-warm\.opus\?v=[^&]+&retry=manual&t=\d+$/);
});

test('per-scene shuffle-bag rotates all tracks without immediate repeats and freshens on zone revisit', async () => {
  const { bgm, tick } = setup();
  const streetCtx = { zoneId: 'ponyville', season: 'summer', timeIdx: 0 };
  bgm.updateScene(streetCtx, true);
  await Promise.resolve();
  tick(650);

  const poolIds = Array.from(bgm.getState().playlist, t => t.id);
  assert.equal(poolIds.length, 5);
  assert.equal(bgm.currentTrackId, poolIds[0]);

  // Cycle through all 5 tracks + 3 into the next cycle: full coverage before repeat & never consecutive duplicates
  const seenFirstCycle = new Set([bgm.currentTrackId]);
  let prev = bgm.currentTrackId;
  for (let i = 0; i < poolIds.length + 3; i++) {
    const deck = activeDeck(bgm);
    assert.equal(deck.loop, false);
    deck.onended();
    await Promise.resolve();
    tick(2200);
    const cur = bgm.currentTrackId;
    assert.ok(poolIds.includes(cur), `rotated track ${cur} not in pool`);
    assert.notEqual(cur, prev, 'shuffle-bag must never repeat the same track back-to-back');
    if (i < poolIds.length - 1) seenFirstCycle.add(cur);

    // Repeated updateScene ticks in the same spot must NOT interrupt the rotated track
    bgm.updateScene(streetCtx, false);
    assert.equal(bgm.currentTrackId, cur);
    prev = cur;
  }
  assert.equal(seenFirstCycle.size, poolIds.length, 'should play every song in the scene pool before repeating');

  // Leaving into Sugarcube Corner and coming back outside picks a fresh street track instead of restarting pt-warm
  const beforeLeaving = bgm.currentTrackId;
  bgm.updateScene({ isInterior: true, interiorId: 'sugarcube', season: 'summer', timeIdx: 0 }, true);
  await Promise.resolve();
  tick(650);
  assert.equal(bgm.currentTrackId, 'edible-housing');

  bgm.updateScene(streetCtx, true);
  await Promise.resolve();
  tick(650);
  assert.ok(poolIds.includes(bgm.currentTrackId));
  assert.notEqual(bgm.currentTrackId, beforeLeaving);
});

test('sequence order, stepTrack, and playSceneTrack stay in auto mode and persist playOrder', async () => {
  const { bgm, storageMap, tick } = setup();
  bgm.setPlayOrder('sequence');
  assert.equal(storageMap.get('ponychat_bgm_order_v1'), 'sequence');

  const spaCtx = { isInterior: true, interiorId: 'day_spa', zoneId: 'day_spa_hotspring' };
  bgm.updateScene(spaCtx, true);
  await Promise.resolve();
  tick(650);

  const poolIds = Array.from(bgm.getState().playlist, t => t.id);
  assert.deepEqual(poolIds, ['pt-ambient-b-flat', 'lavender-bliss', 'pt-orchid', 'pt-largo']);
  assert.equal(bgm.currentTrackId, 'pt-ambient-b-flat');

  // Next in auto mode stays auto and advances sequentially
  bgm.stepTrack(1);
  await Promise.resolve();
  tick(650);
  assert.equal(bgm.mode, 'auto');
  assert.equal(bgm.currentTrackId, 'lavender-bliss');

  // Natural onended advances to index 2
  activeDeck(bgm).onended();
  await Promise.resolve();
  tick(2200);
  assert.equal(bgm.currentTrackId, 'pt-orchid');

  // Prev steps back to index 1
  bgm.stepTrack(-1);
  await Promise.resolve();
  tick(650);
  assert.equal(bgm.currentTrackId, 'lavender-bliss');

  // Direct scene chip click plays immediately while staying in auto rotation
  bgm.playSceneTrack('pt-largo');
  await Promise.resolve();
  tick(650);
  assert.equal(bgm.mode, 'auto');
  assert.equal(bgm.currentTrackId, 'pt-largo');
  assert.equal(activeDeck(bgm).loop, false);

  // Fresh controller restores persisted sequence playOrder
  const restored = setup({ storage: { ponychat_bgm_order_v1: 'sequence' } });
  assert.equal(restored.bgm.playOrder, 'sequence');
});

test('reusing a fading deck does not trigger empty-src load and transient AbortError / network errors auto-retry', async () => {
  let failAttempts = 0;
  const { bgm, timers, flushTimers, setHidden, tick } = setup({
    onPlay(deck) {
      if (deck.dataset.trackId === 'pt-memories-of-green' && failAttempts < 2) {
        failAttempts += 1;
        const err = new Error('The play() request was interrupted by a new load request');
        err.name = failAttempts === 1 ? 'AbortError' : 'NetworkError';
        return Promise.reject(err);
      }
      deck.paused = false;
      return Promise.resolve();
    },
  });

  // Start track 1, then track 2 (mid-fade), then rapidly reuse deck 0 for track 3
  bgm.playManualTrack('a-walk-in-the-park');
  await Promise.resolve();
  tick(650);
  const deck0 = activeDeck(bgm);
  const loadsBefore = deck0.loadCount;

  bgm.playManualTrack('chilling-out');
  await Promise.resolve();
  // Mid-fade rapid switch reuses deck0 without triggering removeAttribute('src') + load() on deck0!
  bgm.playManualTrack('pt-memories-of-green');
  assert.equal(deck0.loadCount, loadsBefore, 'reused deck must not run empty-src load() right before new src');

  const drain = async () => { await Promise.resolve(); await Promise.resolve(); };

  // Attempt 1 (AbortError) -> silently retries instead of showing error
  await drain();
  assert.equal(bgm.status, 'loading');
  assert.equal(timers.size, 1);

  // Attempt 2 (NetworkError) -> silently retries a second time
  flushTimers();
  await drain();
  assert.equal(bgm.status, 'loading');
  assert.equal(timers.size, 1);

  // Attempt 3 -> succeeds cleanly with zero user-visible error!
  flushTimers();
  await drain();
  assert.equal(bgm.status, 'playing');
  assert.equal(bgm.currentTrackId, 'pt-memories-of-green');
  assert.equal(bgm.lastError, '');

  // If a track stays offline until error, returning tab to visible auto-recovers without refreshing the page
  failAttempts = 0;
  let hardFail = true;
  const offline = setup({
    onPlay(deck) {
      if (hardFail) return Promise.reject(new Error('offline'));
      deck.paused = false;
      return Promise.resolve();
    },
  });
  offline.bgm.playManualTrack('pt-warm');
  await drain();
  offline.flushTimers();
  await drain();
  offline.flushTimers();
  await drain();
  assert.equal(offline.bgm.status, 'error');

  // Network returns + user switches back to the tab -> auto-recovers!
  hardFail = false;
  offline.setHidden(true);
  offline.setHidden(false);
  await drain();
  assert.equal(offline.bgm.status, 'playing');
  assert.equal(offline.bgm.currentTrackId, 'pt-warm');
});
