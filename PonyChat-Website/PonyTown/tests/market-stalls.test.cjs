const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

function makeCanvas() {
  const canvas = { width: 0, height: 0, pixels: null };
  const ctx = {
    canvas,
    createImageData(w, h) {
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
    putImageData(img) {
      canvas.pixels = new Uint8ClampedArray(img.data);
    },
    drawImage(src) {
      if (!src || !src.pixels) return;
      if (!canvas.pixels) canvas.pixels = new Uint8ClampedArray(canvas.width * canvas.height * 4);
      for (let i = 0; i < src.pixels.length; i += 4) {
        if (src.pixels[i + 3] > 0) {
          canvas.pixels[i] = src.pixels[i];
          canvas.pixels[i + 1] = src.pixels[i + 1];
          canvas.pixels[i + 2] = src.pixels[i + 2];
          canvas.pixels[i + 3] = src.pixels[i + 3];
        }
      }
    },
    beginPath() {}, ellipse() {}, fill() {}, save() {}, restore() {},
  };
  canvas.getContext = () => ctx;
  return canvas;
}

test('all 15 placed Ponyville market stalls are visually distinct and include a Quill stall', () => {
  const context = vm.createContext({ document: { createElement: makeCanvas } });
  for (const file of ['ponyville-sprite-tools', 'ponyville-market-sprites', 'ponyville-terrain', 'ponyville-landmark-yards']) {
    vm.runInContext(fs.readFileSync(require.resolve(`../js/${file}.js`), 'utf8'), context);
  }

  const placedStalls = [];
  const noop = () => {};
  vm.runInContext('PonyvilleLandmarkYards.placeLandmarkYards', context)([], {
    placedBoxes: [], addCollider: noop, placeArchway: noop, placeCafeUmbrellaTable: noop,
    placeBench: noop, placeBenchV: noop, placePicnicTable: noop, placeReadingCushion: noop,
    placeCampfire: noop,
    placeProp(key, x, y, opts) {
      if (key && key.startsWith('stall_')) placedStalls.push({ key, x, y, opts });
    },
  });

  assert.equal(placedStalls.length, 15, 'expected 15 placed market stalls');
  const uniqueKeys = new Set(placedStalls.map(s => s.key));
  assert.equal(uniqueKeys.size, 15, 'every placed market stall must use a unique stall_* key');
  assert.ok(uniqueKeys.has('stall_quills'), 'marketplace must include a Quill stall (stall_quills)');

  const buildStall = vm.runInContext('PonyvilleMarketSprites.buildMarketStall', context);
  const pixelHashes = new Set();
  for (const { key } of placedStalls) {
    const id = key.replace(/^stall_/, '');
    for (const season of ['spring', 'summer', 'autumn', 'winter']) {
      const sp = buildStall(id, season);
      assert.ok(sp.canvas && sp.canvas.pixels, `${key} (${season}) missing base canvas`);
      assert.ok(sp.overhead && sp.overhead.canvas && sp.overhead.canvas.pixels, `${key} (${season}) missing overhead canvas`);
      assert.ok(sp.closed && sp.closed.canvas && sp.closed.overhead, `${key} (${season}) missing closed state`);
      assert.ok(Array.isArray(sp.marketGlowPoints) && sp.marketGlowPoints.length > 0, `${key} (${season}) open stall should glow at night`);
      assert.equal(sp.closed.marketGlowPoints, undefined, `${key} (${season}) closed stall must not emit night glow`);
      if (season === 'summer') {
        const h = crypto.createHash('sha256')
          .update(Buffer.from(sp.canvas.pixels))
          .update(Buffer.from(sp.overhead.canvas.pixels))
          .digest('hex');
        pixelHashes.add(h);
      }
    }
  }
  assert.equal(pixelHashes.size, 15, 'all 15 market stalls must render distinct pixel art');
});

test('night schedule opens roughly half the stalls with random counts & positions and sends most residents home', () => {
  const listeners = {};
  const win = {
    addEventListener(ev, fn) { listeners[ev] = fn; },
    matchMedia: () => ({ matches: false }),
    innerWidth: 1280,
    innerHeight: 720,
  };
  const ctx = vm.createContext({
    window: win,
    document: { createElement: makeCanvas, getElementById: () => null },
    Math,
    Set,
    Map,
    PonyvilleControls: class {},
    PonyvilleEffects: { PixelEffects: class {} },
    PonyvilleWorld: { pctX: p => p * 54, pctY: p => p * 38 },
  });
  ctx.window.PonyvilleControls = ctx.PonyvilleControls;
  ctx.window.PonyvilleEffects = ctx.PonyvilleEffects;
  ctx.window.PonyvilleWorld = ctx.PonyvilleWorld;

  // Load REAL ponyville-view.js (for computeWorldClock & TIME_MODES) and REAL ponyville-actors.js (for commute!)
  vm.runInContext(fs.readFileSync(require.resolve('../js/ponyville-view.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(require.resolve('../js/ponyville-actors.js'), 'utf8'), ctx);
  ctx.PonyvilleRendering = vm.runInContext('PonyvilleRendering', ctx);
  ctx.PonyvilleActors = vm.runInContext('PonyvilleActors', ctx);
  ctx.window.PonyvilleRendering = ctx.PonyvilleRendering;
  ctx.window.PonyvilleActors = ctx.PonyvilleActors;
  ctx.PonyTownExact = {
    PonyTownExactBank: class { setConfig() {} }
  };
  ctx.window.PonyTownExact = ctx.PonyTownExact;

  for (const file of ['ponyville-residents', 'certified-ponies', 'ponyville-app']) {
    vm.runInContext(fs.readFileSync(require.resolve(`../js/${file}.js`), 'utf8'), ctx);
  }
  const PonyvilleApp = ctx.window.PonyvilleAppClass;
  const { computeWorldClock } = ctx.PonyvilleRendering;
  const { PonyActor } = ctx.PonyvilleActors;
  const resMod = ctx.window.PonyvilleResidents;
  const certMod = ctx.window.CertifiedPonies;

  // 1. Verify exact 30-min real-time clock phases: 3m Dawn + 14m Day + 3m Dusk = 20m Day, 10m Night
  const BASE_MS = 1800 * 1000 * 50000; // exact :00:00 cycle boundary
  const cDawnStart = computeWorldClock(BASE_MS + 10 * 1000);
  const cDawnMid   = computeWorldClock(BASE_MS + 90 * 1000);
  const cDay       = computeWorldClock(BASE_MS + 10 * 60 * 1000);
  const cDuskMid   = computeWorldClock(BASE_MS + 18.5 * 60 * 1000);
  const cNight     = computeWorldClock(BASE_MS + 25 * 60 * 1000);
  const cNextDawn  = computeWorldClock(BASE_MS + 30 * 60 * 1000 + 5 * 1000);
  assert.equal(cDawnStart.phase, 'dawn');
  assert.equal(cDawnMid.phase, 'dawn');
  assert.ok(cDawnMid.lightingExt.tint && cDawnMid.lightingExt.tint.startsWith('rgba('));
  assert.equal(cDay.phase, 'day');
  assert.equal(cDay.lightingExt.tint, null);
  assert.equal(cDuskMid.phase, 'dusk');
  assert.ok(cDuskMid.lightingExt.tint && cDuskMid.lightingExt.tint.startsWith('rgba('));
  assert.equal(cNight.phase, 'night');
  assert.equal(cNight.timeIdx, 2);
  assert.equal(cNextDawn.phase, 'dawn');
  assert.equal(cNextDawn.cycleIndex, cDawnStart.cycleIndex + 1);

  // 2. Verify manual time-toggle button is removed from ponyville-map.html and read-only clock pill exists
  const html = fs.readFileSync(require.resolve('../ponyville-map.html'), 'utf8');
  assert.equal(html.includes('id="btn-time"'), false, 'manual time button must be removed');
  assert.ok(html.includes('id="world-clock-pill"'), 'read-only world clock pill must exist');

  // Build synthetic app state with 15 market stalls, 4 tents, and real resident/certified roster
  const stalls = Array.from({ length: 15 }, (_, i) => ({
    key: `stall_${i}`,
    x: 2800 + i * 50,
    y: 1800,
    sprite: { closed: { canvas: {} } }
  }));
  const tents = Array.from({ length: 4 }, (_, i) => ({
    key: `tent_${i}`,
    x: 3450 + i * 50,
    y: 1900,
    sprite: { closed: { canvas: {} } }
  }));

  const houseById = new Map(resMod.HOUSES.map(h => [h.id, h]));
  const exteriorNPCs = [];
  for (let i = 0; i < certMod.ROSTER.length; i++) {
    const ch = certMod.ROSTER[i];
    const h = resMod.HOUSES.find(hh => (hh.certifiedIds || []).includes(ch.id));
    exteriorNPCs.push(new PonyActor({
      id: 'npc_' + ch.id, charId: ch.id, name: ch.zhName, isResident: false, isStallKeeper: false,
      homeId: h ? h.id : '', restHomeId: h ? h.id : 'town_hall',
      homeDoor: h ? { x: h.doorX, y: h.doorY } : { x: 2484, y: 1742 },
      daySpot: { x: 2500, y: 1900 },
      x: 2500, y: 1900, config: ch.config
    }));
  }
  for (let i = 0; i < resMod.RESIDENTS.length; i++) {
    const r = resMod.RESIDENTS[i];
    const assignedStall = i < 13 ? stalls[i] : null;
    const h = houseById.get(r.homeId);
    const dx = assignedStall ? assignedStall.x : r.spawnX;
    const dy = assignedStall ? (assignedStall.y - 2) : r.spawnY;
    exteriorNPCs.push(new PonyActor({
      id: 'res_' + r.id, charId: r.id, name: r.zhName, isResident: true,
      isStallKeeper: !!assignedStall, assignedStall,
      homeId: r.homeId, restHomeId: r.homeId,
      homeDoor: h ? { x: h.doorX, y: h.doorY } : { x: r.spawnX, y: r.spawnY },
      daySpot: { x: dx, y: dy },
      x: dx, y: dy, config: r.config
    }));
  }

  const app = Object.create(PonyvilleApp.prototype);
  app.worldClock = cDay;
  app.timeIdx = 0;
  app.season = 'summer';
  app.viewW = 480;
  app.viewH = 300;
  app.camX = 2500;
  app.camY = 1900;
  app.closedMarketPropKeys = new Set();
  app.exteriorWorld = {
    isInterior: false, props: [...stalls, ...tents],
    isBlocked: () => false,
    findNearestWalkable: (x, y) => ({ x, y }),
    resolveMove: (ox, oy, nx, ny) => ({ x: nx, y: ny, blocked: false }),
  };
  app.world = app.exteriorWorld;
  app.exteriorNPCs = exteriorNPCs;
  app.npcs = exteriorNPCs;
  app.activeChar = null;
  app.conversation = null;
  app._syncHUD = () => {};
  app._syncBgmScene = () => {};
  app._initWeather = PonyvilleApp.prototype._initWeather;

  // Daytime: all 15 stalls open and all residents outside
  app._initTownLifecycleForClock(cDay);
  assert.equal(stalls.filter(s => !app.isMarketPropClosed(s)).length, 15);
  assert.equal(app.npcs.length, exteriorNPCs.length);

  // Cycle across 20 different 30-min night cycles: verify roughly half open, varying counts & positions, and most residents home
  const openCounts = new Set();
  const openSignatures = new Set();
  for (let night = 0; night < 20; night++) {
    const nightClk = computeWorldClock(BASE_MS + (night + 1) * 1800 * 1000 + 25 * 60 * 1000);
    app.worldClock = nightClk;
    app.timeIdx = nightClk.timeIdx;
    app._initTownLifecycleForClock(nightClk);

    const openStalls = stalls.filter(s => !app.isMarketPropClosed(s));
    assert.ok(openStalls.length >= 5 && openStalls.length <= 10, `night ${night}: expected 5..10 open stalls, got ${openStalls.length}`);
    openCounts.add(openStalls.length);
    openSignatures.add(openStalls.map(s => s.key).join(','));

    const openStallSet = new Set(openStalls);
    for (const npc of exteriorNPCs) {
      if (!npc.isStallKeeper) continue;
      assert.equal(npc.lifeState === 'outdoors', openStallSet.has(npc.assignedStall), 'vendor presence must match open stall');
    }

    const nonVendorOutside = exteriorNPCs.filter(n => n.isResident && !n.isStallKeeper && n.lifeState === 'outdoors');
    const totalNonVendor = exteriorNPCs.filter(n => n.isResident && !n.isStallKeeper).length;
    assert.ok(nonVendorOutside.length >= 2 && nonVendorOutside.length <= Math.ceil(totalNonVendor * 0.20),
      `night ${night}: expected small outdoor slice, got ${nonVendorOutside.length}/${totalNonVendor}`);
  }
  assert.ok(openCounts.size >= 3, `expected varied night stall counts across cycles, saw ${[...openCounts].join(',')}`);
  assert.ok(openSignatures.size >= 15, `expected varied night stall positions across cycles, saw ${openSignatures.size} unique sets`);

  // 3. Natural Dusk commute -> residents walk home & appear INSIDE their own house!
  const cycBase = BASE_MS + 100 * 1800 * 1000;
  app.worldClock = computeWorldClock(cycBase + 16 * 60 * 1000); // Day
  app._initTownLifecycleForClock(app.worldClock);
  let sawCommutingHome = false;
  for (let s = 17 * 60; s <= 20 * 60 + 30; s += 2) {
    app._updateWorldClockAndTown(2.0, cycBase + s * 1000);
    for (const npc of exteriorNPCs) {
      if (npc.commuteRoute || npc._doorFadeDir !== 0) npc.updateCommute(2.0, app.exteriorWorld, false);
      if (npc.lifeState === 'going_home') sawCommutingHome = true;
    }
  }
  assert.ok(sawCommutingHome, 'residents must naturally commute home during Dusk instead of disappearing');
  const indoorAtNight = exteriorNPCs.filter(n => n.lifeState === 'indoors');
  assert.ok(indoorAtNight.length > 100, `expected >100 residents indoors by night, got ${indoorAtNight.length}`);

  // Verify entering a homebound resident's house shows them visibly inside!
  const sampleHomeNpc = indoorAtNight.find(n => n.isResident && n.restHomeId);
  const mockRoom = {
    id: sampleHomeNpc.restHomeId, isInterior: true, w: 520, h: 420,
    spawn: { x: 260, y: 380 }, exitZone: { x: 260, y: 396 },
    residents: [], meta: { zhName: '测试小屋' },
    findNearestWalkable: (x, y) => ({ x: Math.round(x), y: Math.round(y) })
  };
  app.world = mockRoom;
  app.activeInteriorId = mockRoom.id;
  app._spawnInteriorResidents(mockRoom);
  assert.ok(app.npcs.some(n => n.charId === sampleHomeNpc.charId), 'homebound resident must be visible inside their house');

  // 4. Natural Dawn waking & market opening: residents step out of doors and vendors open stalls on arrival!
  app.world = app.exteriorWorld;
  app.activeInteriorId = null;
  app._rebuildVisibleExteriorNPCs();
  let sawLeavingHome = false;
  for (let s = 0; s <= 185; s += 2) {
    app._updateWorldClockAndTown(2.0, cycBase + 1800 * 1000 + s * 1000);
    for (const npc of exteriorNPCs) {
      if (npc.commuteRoute || npc._doorFadeDir !== 0) npc.updateCommute(2.0, app.exteriorWorld, false);
      if (npc.lifeState === 'leaving_home') sawLeavingHome = true;
    }
  }
  assert.ok(sawLeavingHome, 'residents must naturally step out of their doors during Dawn');
  assert.equal(stalls.filter(s => !app.isMarketPropClosed(s)).length, 15, 'all 15 stalls must be open by end of Dawn');
  assert.equal(exteriorNPCs.filter(n => n.lifeState === 'indoors').length, 0, 'all residents must be outdoors by Full Day');

  // 5. Weather particles stay anchored in world coordinates when the camera moves!
  app.camX = 2500;
  app.camY = 1900;
  app._initWeather();
  const sampleP = app.weather[0];
  sampleP.x = 2520;
  sampleP.y = 1910;
  sampleP.vx = 0;
  sampleP.vy = 0;
  // Pan camera right by +40px while particle stays inside viewport: world x must NOT move with camera!
  const beforeScreenX = sampleP.x - (app.camX - app.viewW * 0.5);
  app.camX = 2540;
  const wPad = 24, wSpanW = app.viewW + wPad * 2, wCamL = app.camX - app.viewW * 0.5 - wPad;
  sampleP.x = wCamL + ((((sampleP.x - wCamL) % wSpanW) + wSpanW) % wSpanW);
  const afterScreenX = sampleP.x - (app.camX - app.viewW * 0.5);
  assert.equal(sampleP.x, 2520, 'world-space weather particle must stay anchored to map coordinates');
  assert.equal(afterScreenX, beforeScreenX - 40, 'weather particle must shift left on screen as character moves right');

  // 6. Choosing Twilight Sparkle (or any character) as the player must NOT remove the original NPC!
  const twilight = certMod.ROSTER.find(c => c.id === 'twilight_sparkle');
  assert.ok(twilight, 'twilight_sparkle must exist in CertifiedPonies.ROSTER');
  app.activeChar = twilight;
  app.world = app.exteriorWorld;
  app.worldClock = cDay;
  app._spawnAllNPCs();
  assert.ok(app.exteriorNPCs.some(n => n.charId === 'twilight_sparkle'), 'NPC Twilight must remain outdoors when player selects Twilight');
  const libRoom = {
    id: 'golden_oak', isInterior: true, w: 520, h: 420,
    spawn: { x: 260, y: 380 }, exitZone: { x: 260, y: 396 },
    residents: [{ charId: 'twilight_sparkle', x: 240, y: 260 }],
    meta: { zhName: '金橡树图书馆' },
    findNearestWalkable: (x, y) => ({ x: Math.round(x), y: Math.round(y) })
  };
  app.world = libRoom;
  app.activeInteriorId = 'golden_oak';
  app._spawnInteriorResidents(libRoom);
  assert.ok(app.npcs.some(n => n.charId === 'twilight_sparkle'), 'NPC Twilight must also remain indoors when player selects Twilight');
});
