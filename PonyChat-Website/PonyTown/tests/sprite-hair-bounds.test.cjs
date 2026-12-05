const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const JS_DIR = path.resolve(__dirname, '..', 'js');

function createRuntime() {
  let oobTracker = null;
  let maxYTracker = null;

  class MockCanvas {
    constructor(w, h) {
      this._w = w;
      this._h = h;
      this.data = new Uint8ClampedArray(w * h * 4);
      this._ctx = new MockCtx(this);
    }
    get width() { return this._w; }
    set width(v) { this._w = v; this.data = new Uint8ClampedArray(this._w * this._h * 4); }
    get height() { return this._h; }
    set height(v) { this._h = v; this.data = new Uint8ClampedArray(this._w * this._h * 4); }
    getContext() { return this._ctx; }
  }

  class MockCtx {
    constructor(canvas) {
      this.canvas = canvas;
      this.fillStyle = '#000000';
      this.globalAlpha = 1;
      this.imageSmoothingEnabled = false;
      this._stack = [];
      this._tx = 0; this._ty = 0; this._sx = 1; this._sy = 1;
    }
    save() {
      this._stack.push([this._tx, this._ty, this._sx, this._sy, this.globalAlpha, this.fillStyle]);
    }
    restore() {
      const s = this._stack.pop();
      if (s) [this._tx, this._ty, this._sx, this._sy, this.globalAlpha, this.fillStyle] = s;
    }
    translate(x, y) { this._tx += x * this._sx; this._ty += y * this._sy; }
    scale(x, y) { this._sx *= x; this._sy *= y; }
    clearRect() { this.canvas.data.fill(0); }
    fillRect(x, y, w, h) {
      if (!this.fillStyle || this.globalAlpha <= 0) return;
      const W = this.canvas.width, H = this.canvas.height;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          let px = Math.floor(this._tx + (x + dx) * this._sx);
          let py = Math.floor(this._ty + (y + dy) * this._sy);
          if (this._sx < 0) px -= 1;
          if (this._sy < 0) py -= 1;
          if (px < 0 || px >= W || py < 0 || py >= H) {
            if (oobTracker) {
              oobTracker.count++;
              oobTracker.minX = Math.min(oobTracker.minX, px);
              oobTracker.maxX = Math.max(oobTracker.maxX, px);
              oobTracker.minY = Math.min(oobTracker.minY, py);
              oobTracker.maxY = Math.max(oobTracker.maxY, py);
            }
            continue;
          }
          if (maxYTracker && py > maxYTracker.maxY) maxYTracker.maxY = py;
          this.canvas.data[(py * W + px) * 4 + 3] = 255;
        }
      }
    }
    drawImage(src, dx, dy) {
      const sw = src.width, sh = src.height;
      const W = this.canvas.width, H = this.canvas.height;
      for (let sy = 0; sy < sh; sy++) {
        for (let sx = 0; sx < sw; sx++) {
          if (src.data[(sy * sw + sx) * 4 + 3] === 0) continue;
          let px = Math.floor(this._tx + (dx + sx) * this._sx);
          let py = Math.floor(this._ty + (dy + sy) * this._sy);
          if (this._sx < 0) px -= 1;
          if (this._sy < 0) py -= 1;
          if (px < 0 || px >= W || py < 0 || py >= H) {
            if (oobTracker) {
              oobTracker.count++;
              oobTracker.minX = Math.min(oobTracker.minX, px);
              oobTracker.maxX = Math.max(oobTracker.maxX, px);
              oobTracker.minY = Math.min(oobTracker.minY, py);
              oobTracker.maxY = Math.max(oobTracker.maxY, py);
            }
            continue;
          }
          if (maxYTracker && py > maxYTracker.maxY) maxYTracker.maxY = py;
          this.canvas.data[(py * W + px) * 4 + 3] = 255;
        }
      }
    }
  }

  const sandbox = {
    console, Math, Date, Map, Set, WeakMap, Array, Object, Number, String, Boolean, RegExp, JSON,
    parseInt, parseFloat, isNaN, isFinite, Uint8ClampedArray,
    document: {
      createElement(tag) {
        if (tag === 'canvas') return new MockCanvas(64, 64);
        return {};
      }
    },
    localStorage: { getItem: () => null, setItem: () => {} }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  const ctx = vm.createContext(sandbox);
  for (const fname of [
    'ponytown-exact.js',
    'ponytown-parts.js',
    'ponytown-actions.js',
    'ponytown-hair-pack.js',
    'certified-ponies.js'
  ]) {
    vm.runInContext(fs.readFileSync(path.join(JS_DIR, fname), 'utf8'), ctx, { filename: fname });
  }

  return {
    PT: sandbox.PonyTownExact,
    I: sandbox.PonyTownExact._internals,
    CP: sandbox.CertifiedPonies,
    track(fn) {
      oobTracker = { count: 0, minX: 999, maxX: -999, minY: 999, maxY: -999 };
      maxYTracker = { maxY: -1 };
      let res;
      try {
        res = fn();
      } finally {
        const out = { res, oob: oobTracker, maxY: maxYTracker.maxY };
        oobTracker = null;
        maxYTracker = null;
        return out;
      }
    }
  };
}

function gridBBox(grid) {
  if (!grid || !grid.length) return null;
  let minX = 999, maxX = -1, minY = 999, maxY = -1, px = 0;
  for (let y = 0; y < grid.length; y++) {
    const r = grid[y];
    for (let x = 0; x < r.length; x++) {
      if (r[x] !== '.' && r[x] !== ' ') {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        px++;
      }
    }
  }
  return px ? { minX, maxX, minY, maxY, w: maxX - minX + 1, h: maxY - minY + 1, px } : null;
}

function canvasPixelCount(canvas) {
  let n = 0;
  for (let i = 3; i < canvas.data.length; i += 4) if (canvas.data[i] > 0) n++;
  return n;
}

const rt = createRuntime();

test('all 27 certified characters render with 0 OOB pixels across poses, actions, flips, and ear states', () => {
  const { PT, CP, track } = rt;
  assert.equal(CP.ROSTER.length, 27, 'expected 27 certified characters');

  for (const ch of CP.ROSTER) {
    const bank = new PT.PonyTownExactBank(ch.config);
    const cases = [
      ['idle', 0, false, false, ''],
      ['idle', 0, true, false, ''],
      ['idle', 0, false, true, ''],
      ['idle', 0, false, false, { headTurn: true }],
      ['idle', 0, false, false, { earState: 'down' }],
      ['sit_mid', 0, false, false, ''],
      ['sit', 0, false, false, ''],
      ['lie_mid', 0, false, false, ''],
      ['lie', 0, false, false, ''],
      ['boop_mid', 0, false, false, ''],
      ['boop', 0, false, false, ''],
      ['fly', 4, false, false, ''],
    ];
    for (let f = 0; f < 16; f++) cases.push(['trot', f, false, false, '']);

    for (const [pose, frame, flip, earFlick, opts] of cases) {
      const { oob } = track(() => bank.getFrame(pose, frame, 'open', earFlick, flip, true, 0, opts));
      assert.equal(
        oob.count,
        0,
        `${ch.id} ${pose}#${frame} flip=${flip} opts=${JSON.stringify(opts)} had ${oob.count} OOB px (x:${oob.minX}..${oob.maxX}, y:${oob.minY}..${oob.maxY})`
      );
    }
  }
});

test('all catalog manes and tails stay strictly inside 64x64 across mare, tall_alicorn, stallion, and filly', () => {
  const { PT, track } = rt;
  const archetypes = ['mare', 'tall_alicorn', 'stallion', 'filly'];

  for (const arch of archetypes) {
    for (const m of PT.CATALOG.manes) {
      if (m.id === 'none') continue;
      const cfg = {
        coat: '#b8e4ff', mane: '#4a55a2', mane2: '#e84a9e', mane3: '#ffd166',
        mane4: '#4bd200', mane5: '#2e92c7', mane6: '#630b91',
        eye: '#4b37ca', eyelash: true, species: 'alicorn',
        bodyArchetype: arch, maneStyle: m.id, tailStyle: 'none'
      };
      const bank = new PT.PonyTownExactBank(cfg);
      for (const pose of ['idle', 'sit', 'lie']) {
        const { oob } = track(() => bank.getFrame(pose, 0, 'open', false, false, false, 0, ''));
        assert.equal(
          oob.count,
          0,
          `mane=${m.id} arch=${arch} pose=${pose} had ${oob.count} OOB px (x:${oob.minX}..${oob.maxX}, y:${oob.minY}..${oob.maxY})`
        );
      }
    }

    for (const t of PT.CATALOG.tails) {
      if (t.id === 'none') continue;
      const cfg = {
        coat: '#b8e4ff', mane: '#4a55a2', mane2: '#e84a9e', mane3: '#ffd166',
        mane4: '#4bd200', mane5: '#2e92c7', mane6: '#630b91',
        eye: '#4b37ca', eyelash: true, species: 'alicorn',
        bodyArchetype: arch, maneStyle: 'none', tailStyle: t.id
      };
      const bank = new PT.PonyTownExactBank(cfg);
      for (const pose of ['idle', 'sit', 'lie', 'trot']) {
        const { oob } = track(() => bank.getFrame(pose, pose === 'trot' ? 4 : 0, 'open', false, false, false, 0, ''));
        assert.equal(
          oob.count,
          0,
          `tail=${t.id} arch=${arch} pose=${pose} had ${oob.count} OOB px (x:${oob.minX}..${oob.maxX}, y:${oob.minY}..${oob.maxY})`
        );
      }
    }
  }
});

test('royal princesses use unobstructed UNDER_BODY_MANES layering and canon lengths', () => {
  const { I } = rt;
  const specs = [
    { id: 'royal_celestia', minManeY: 51, maxManeY: 56, minTailY: 56, maxTailY: 58 },
    { id: 'royal_luna', minManeY: 48, maxManeY: 53, minTailY: 51, maxTailY: 55 },
    { id: 'royal_cadance', minManeY: 46, maxManeY: 52, minTailY: 55, maxTailY: 58 },
  ];

  // tall_alicorn idle anchors: headOy = 12, bodyOy = 30
  for (const s of specs) {
    const um = I.UNDER_BODY_MANES[s.id];
    const bm = I.BACK_MANES[s.id];
    const tl = I.TAILS[s.id];

    assert.ok(um && um.g && um.g.length > 0, `${s.id} must define UNDER_BODY_MANES.g`);
    assert.ok(um.sit && um.sit.length > 0, `${s.id} must define UNDER_BODY_MANES.sit`);
    assert.ok(um.lie && um.lie.length > 0, `${s.id} must define UNDER_BODY_MANES.lie`);
    assert.equal((Array.isArray(bm) ? bm.length : 0), 0, `${s.id} BACK_MANES should be empty to keep chestpiece/wings clear`);

    const umBox = gridBBox(um.g);
    const maneBottomY = 12 + (um.dy || 0) + umBox.maxY;
    assert.ok(
      maneBottomY >= s.minManeY && maneBottomY <= s.maxManeY,
      `${s.id} mane bottom y=${maneBottomY} expected within ${s.minManeY}..${s.maxManeY}`
    );

    assert.ok(tl && tl.g && tl.sit, `${s.id} must define TAILS.g and TAILS.sit`);
    const tlBox = gridBBox(tl.g);
    const tailBottomY = 30 + (tl.dy || 0) + tlBox.maxY;
    assert.ok(
      tailBottomY >= s.minTailY && tailBottomY <= s.maxTailY,
      `${s.id} tail bottom y=${tailBottomY} expected within ${s.minTailY}..${s.maxTailY}`
    );
  }

  // Verify draw z-order: UNDER_BODY_MANES must be rendered strictly BEFORE Tail (lowest sprite layer above ground shadow)
  const { PT, CP } = rt;
  const origUnder = I.HOOKS.afterUnderMane;
  const origTail = I.HOOKS.afterTail;
  try {
    for (const arch of ['tall_alicorn', 'mare']) {
      for (const cid of ['princess_celestia', 'princess_luna', 'princess_cadance']) {
        const order = [];
        I.HOOKS.afterUnderMane = (...args) => { order.push('underMane'); if (origUnder) origUnder(...args); };
        I.HOOKS.afterTail = (...args) => { order.push('tail'); if (origTail) origTail(...args); };
        const baseCfg = CP.ROSTER.find(c => c.id === cid).config;
        const cfg = { ...baseCfg, bodyArchetype: arch };
        const bank = new PT.PonyTownExactBank(cfg);
        bank.getFrame('idle', 0, 'open', false, false, true, 0, '');
        assert.deepEqual(
          order,
          ['underMane', 'tail'],
          `${cid} on ${arch}: expected underMane drawn strictly before tail, got ${JSON.stringify(order)}`
        );
      }
    }
  } finally {
    I.HOOKS.afterUnderMane = origUnder;
    I.HOOKS.afterTail = origTail;
  }
});

test('certified pony styles, new P1 tails, and Discord muzzle alignment are intact', () => {
  const { PT, I, CP } = rt;
  const tailIds = new Set(PT.CATALOG.tails.map(t => t.id));

  for (const newId of ['stallion_shaggy', 'marble_long', 'filly_wave']) {
    assert.ok(I.TAILS[newId] && I.TAILS[newId].g && I.TAILS[newId].sit, `${newId} missing in TAILS`);
    assert.ok(tailIds.has(newId), `${newId} missing in PT.CATALOG.tails`);
    assert.ok(PT.CATALOG.tailToMane[newId], `${newId} missing in PT.CATALOG.tailToMane`);
  }

  for (const ch of CP.ROSTER) {
    const { maneStyle, tailStyle, bodyArchetype } = ch.config;
    if (bodyArchetype === 'baby_dragon' || bodyArchetype === 'draconequus') continue;
    assert.ok(I.FRONT_MANES[maneStyle], `${ch.id} maneStyle=${maneStyle} missing in FRONT_MANES`);
    assert.ok(I.TAILS[tailStyle], `${ch.id} tailStyle=${tailStyle} missing in TAILS`);
  }

  // Spot-check P1 key length upgrades on mare (bodyOy = 32) and stallion (bodyOy = 31)
  const checkTailBottom = (id, bodyOy, minY, maxY) => {
    const tl = I.TAILS[id];
    const bb = gridBBox(tl.g);
    const y1 = bodyOy + (tl.dy || 0) + bb.maxY;
    assert.ok(y1 >= minY && y1 <= maxY, `tail ${id} bottom y=${y1} expected ${minY}..${maxY}`);
  };
  checkTailBottom('long_sweep', 32, 56, 58);      // Fluttershy
  checkTailBottom('tied', 32, 53, 56);            // Applejack
  checkTailBottom('sleek', 32, 53, 56);           // Twilight Sparkle
  checkTailBottom('rainbow_spiky', 32, 51, 54);   // Rainbow Dash
  checkTailBottom('marble_long', 32, 54, 57);     // Marble Pie
  checkTailBottom('stallion_shaggy', 31, 47, 51); // Big McIntosh

  // Discord lie muzzle tracks body oy += 6 (idle oy=2 -> sy=21; lie oy=8 -> sy=27)
  const discordCfg = CP.ROSTER.find(c => c.id === 'discord').config;
  const idleMuzzle = I.ARCHETYPE_MUZZLES.draconequus(discordCfg, 'idle', 0, {});
  const lieMuzzle = I.ARCHETYPE_MUZZLES.draconequus(discordCfg, 'lie', 0, {});
  assert.equal(lieMuzzle.y - idleMuzzle.y, 6, 'Discord lie muzzle vertical delta must match body oy += 6');
});

test('PT.renderPartThumb renders all catalog manes and tails cleanly with auto-fit sizing for tall royal styles', () => {
  const { PT, track } = rt;
  const cfg = {
    coat: '#fef6fc', mane: '#6dd1d0', mane2: '#9bd8f5', mane3: '#f2a4ce',
    mane4: '#a7f0bd', mane5: '#7eb7f5', mane6: '#d4a3f5',
    eye: '#a43a8c', eyelash: true, species: 'alicorn'
  };

  for (const m of PT.CATALOG.manes) {
    if (m.id === 'none') continue;
    const { res: c, oob } = track(() => PT.renderPartThumb('mane', m.id, cfg));
    assert.equal(oob.count, 0, `mane thumb ${m.id} had ${oob.count} OOB px`);
    assert.equal(c.width, c.height, `mane thumb ${m.id} must be square`);
    assert.ok(canvasPixelCount(c) > 0, `mane thumb ${m.id} must not be empty`);
    if (m.id === 'royal_celestia' || m.id === 'royal_luna' || m.id === 'royal_cadance') {
      assert.ok(c.width > 34, `royal mane thumb ${m.id} should auto-expand beyond 34px, got ${c.width}`);
    }
  }

  for (const t of PT.CATALOG.tails) {
    if (t.id === 'none') continue;
    const { res: c, oob } = track(() => PT.renderPartThumb('tail', t.id, cfg));
    assert.equal(oob.count, 0, `tail thumb ${t.id} had ${oob.count} OOB px`);
    assert.equal(c.width, c.height, `tail thumb ${t.id} must be square`);
    assert.ok(canvasPixelCount(c) > 0, `tail thumb ${t.id} must not be empty`);
    if (t.id === 'royal_celestia' || t.id === 'royal_cadance') {
      assert.ok(c.width > 34, `tall royal tail thumb ${t.id} should auto-expand beyond 34px, got ${c.width}`);
    }
  }
});
