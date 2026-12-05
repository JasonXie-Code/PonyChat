const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const window = {};
const script = fs.readFileSync(require.resolve('../js/ponyville-navigation.js'), 'utf8');
vm.runInNewContext(script, { window });
const { PonyvilleNavigator } = window;

const from = { x: 60, y: 60 };
const to = { x: 228, y: 60 };

function mapWithRiver(hasBridge) {
  const w = 288;
  const h = 240;
  return {
    w,
    h,
    isWater(x, y) {
      return x >= 126 && x <= 162 && (!hasBridge || y < 136 || y > 176);
    },
    isBlocked(x, y, radius) {
      if (x < radius || x > w - radius || y < radius || y > h - radius) return true;
      if (x + radius < 126 || x - radius > 162) return false;
      return !hasBridge || y - radius < 136 || y + radius > 176;
    }
  };
}

function assertWalkableRoute(world, start, route) {
  let previous = start;
  for (const point of route) {
    const dx = point.x - previous.x;
    const dy = point.y - previous.y;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
    for (let i = 1; i <= steps; i++) {
      assert.equal(world.isBlocked(previous.x + dx * i / steps, previous.y + dy * i / steps, 9), false);
    }
    previous = point;
  }
}

test('routes between river banks through the bridge and keeps the exact endpoint', () => {
  const world = mapWithRiver(true);
  const navigator = new PonyvilleNavigator(world);
  const route = navigator.findRoute(from, to);
  assert.ok(route.length > 1);
  assert.equal(route.at(-1), to);
  assertWalkableRoute(world, from, route);
  assertWalkableRoute(world, to, navigator.findRoute(to, from));
});

test('returns no route for a disconnected bank or a blocked destination', () => {
  const navigator = new PonyvilleNavigator(mapWithRiver(false));
  assert.equal(navigator.findRoute(from, to), null);
  assert.equal(navigator.findRoute(from, { x: 140, y: 60 }), null);
});

test('takes a direct route when the ground between both points is clear', () => {
  const navigator = new PonyvilleNavigator(mapWithRiver(true));
  const target = { x: 75, y: 186 };
  const route = navigator.findRoute(from, target);
  assert.equal(route.length, 1);
  assert.equal(route[0], target);
});

test('blocks the real stone parapets and keeps both bridge entrances usable', () => {
  const noDraw = () => {};
  const document = {
    createElement() {
      const canvas = {};
      const ctx = {
        canvas,
        createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
        putImageData: noDraw,
        drawImage: noDraw,
      };
      canvas.getContext = () => ctx;
      return canvas;
    },
  };
  const context = vm.createContext({ window: {}, document });
  for (const module of [
    'terrain', 'sprite-tools', 'facades', 'transport-sprites', 'landmark-yards',
    'vegetation', 'population', 'ground-chunks', 'fallback-sprites', 'world', 'navigation',
  ]) {
    const file = require.resolve(`../js/ponyville-${module}.js`);
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }

  const { PonyvilleWorld: { PonyvilleWorld }, PonyvilleNavigator } = context.window;
  const buildStoneBridge = vm.runInContext('PonyvilleTransportSprites.buildStoneBridgeH', context);
  class BridgeWorld extends PonyvilleWorld {
    _rebuildSprites() { this.sprites.stone_bridge_h = buildStoneBridge(this.season); }
    _bakeMinimap() {}
  }

  const world = new BridgeWorld('summer');
  const bridge = world.bridges.find(item => item.id === 'main_stone_bridge');
  const point = (dx, dy) => ({ x: bridge.x + dx, y: bridge.y + dy });
  const blocked = ({ x, y }) => world.isBlocked(x, y, 9, true);

  // Foreground south parapet prop must be depth-sorted in front of ponies on the deck (hooves occluded) without fading.
  const southRailProp = world.props.find(p => p.key === 'stone_bridge_h_south_rail');
  assert.ok(southRailProp, 'stone_bridge_h_south_rail foreground prop must be placed');
  assert.equal(southRailProp.sprite.noOcclusionFade, true);
  assert.ok(southRailProp.sortY > bridge.y + 15, 'south parapet sortY must be south of max walkable deck y');
  assert.ok(southRailProp.sortY < bridge.y + 28, 'south parapet sortY must stay north of river wading below arch');

  // Pony can step slightly closer to the south parapet so her hooves tuck behind the rail...
  for (const [dx, dy] of [[0, 4], [0, 8], [-30, 9], [30, 9]]) {
    assert.equal(blocked(point(dx, dy)), false, `expected hoof-occluded deck space at (${dx}, ${dy}) to be walkable`);
  }
  // ...but is strictly blocked from stepping over the south rail or corners down off the bridge!
  for (const [dx, dy] of [[0, -37], [0, 10], [0, 16], [0, 22], [-25, 17], [-70, -25], [70, -25], [-70, 19], [70, 19]]) {
    assert.ok(blocked(point(dx, dy)), `walkable stone parapet at offset (${dx}, ${dy})`);
  }

  // Pushing steadily south from bridge center must stop cleanly against the parapet and NEVER cross into the river!
  let curY = bridge.y;
  for (let step = 0; step < 30; step++) {
    const moved = world.resolveMove(bridge.x, curY, bridge.x, curY + 3, 9, true);
    curY = moved.y;
  }
  assert.ok(curY >= bridge.y + 6 && curY <= bridge.y + 8, `expected pony to stop cleanly behind south rail, stopped at dy=${curY - bridge.y}`);

  const rail = point(0, 14);
  const safe = world.findNearestWalkable(rail.x, rail.y, true);
  assert.equal(blocked(safe), false);
  for (const [fromY, toY] of [[-19, -23], [8, 12]]) {
    const start = point(0, fromY);
    const destination = point(0, toY);
    assert.equal(blocked(start), false);
    const move = world.resolveMove(start.x, start.y, destination.x, destination.y, 9, true);
    assert.equal(move.blocked, true);
    assert.equal(move.y, start.y);
  }

  const navigator = new PonyvilleNavigator(world);
  const west = point(-95, -12);
  const east = point(95, -12);
  const straight = navigator.findRoute(west, east);
  assert.equal(straight.length, 1);
  assert.equal(straight[0], east);
  assertWalkableRoute(world, west, straight);

  const oblique = point(-95, 20);
  const aroundRail = navigator.findRoute(oblique, east);
  assert.ok(aroundRail.length > 1);
  assert.equal(aroundRail.at(-1), east);
  assertWalkableRoute(world, oblique, aroundRail);
  assert.equal(navigator.findRoute(west, rail), null);
});

test('all four horizontal river and brook bridges sit firmly on dry banks, route cleanly, and block south fall-offs', () => {
  const noDraw = () => {};
  const document = {
    createElement() {
      const canvas = {};
      const ctx = {
        canvas,
        createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
        putImageData: noDraw,
        drawImage: noDraw,
        beginPath: noDraw,
        ellipse: noDraw,
        fill: noDraw,
      };
      canvas.getContext = () => ctx;
      return canvas;
    },
  };
  const context = vm.createContext({ window: {}, document });
  for (const module of [
    'terrain', 'sprite-tools', 'facades', 'transport-sprites', 'landmark-yards',
    'vegetation', 'population', 'ground-chunks', 'fallback-sprites', 'world', 'navigation',
  ]) {
    const file = require.resolve(`../js/ponyville-${module}.js`);
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }

  const { PonyvilleWorld: { PonyvilleWorld }, PonyvilleNavigator } = context.window;
  const { buildWoodBridgeH, buildStoneBridgeH } = vm.runInContext('PonyvilleTransportSprites', context);
  class AllBridgesWorld extends PonyvilleWorld {
    _rebuildSprites() {
      this.sprites.wood_bridge_h = buildWoodBridgeH(this.season, 154);
      this.sprites.wood_bridge_h_south_rail = this.sprites.wood_bridge_h.southRail;
      this.sprites.wood_bridge_sm_h = buildWoodBridgeH(this.season, 116);
      this.sprites.wood_bridge_sm_h_south_rail = this.sprites.wood_bridge_sm_h.southRail;
      this.sprites.stone_bridge_h = buildStoneBridgeH(this.season);
      this.sprites.stone_bridge_h_south_rail = this.sprites.stone_bridge_h.southRail;
    }
    _bakeMinimap() {}
  }

  const world = new AllBridgesWorld('summer');
  const nav = new PonyvilleNavigator(world);
  const horizontalBridges = world.bridges.filter(b => b.spriteKey);
  assert.equal(horizontalBridges.length, 4);

  for (const b of horizontalBridges) {
    const sp = world.getSprite(b.spriteKey);
    assert.ok(sp && sp.southRail, `${b.id} must have a foreground southRail layer`);
    const railProp = world.props.find(p => p.key === b.spriteKey + '_south_rail' && p.x === Math.round(b.x) && p.y === Math.round(b.y));
    assert.ok(railProp && railProp.sprite.noOcclusionFade === true, `${b.id} south rail prop must be placed without occlusion fade`);

    // Verify both west and east abutments rest on dry banks across the full bridge vertical span (dy = -24, 0, +24)
    const leftEdge = b.x - sp.anchorX + 6;
    const rightEdge = b.x + (sp.canvas.width - sp.anchorX) - 6;
    for (const dy of [-24, 0, 24]) {
      assert.ok(world.getWaterSignedDist(leftEdge, b.y + dy) > 0, `${b.id} west abutment in water at dy=${dy}`);
      assert.ok(world.getWaterSignedDist(rightEdge, b.y + dy) > 0, `${b.id} east abutment in water at dy=${dy}`);
    }

    // Verify clear straight-through west-to-east navigation
    const west = { x: b.x - sp.anchorX - 24, y: b.y };
    const east = { x: b.x + (sp.canvas.width - sp.anchorX) + 24, y: b.y };
    const route = nav.findRoute(west, east);
    assert.ok(route && route.length >= 1, `${b.id} must be routable west-to-east`);
    assertWalkableRoute(world, west, route);

    // Verify stepping steadily south stops behind the south rail and never steps off into the stream
    let curY = b.y;
    for (let step = 0; step < 30; step++) {
      curY = world.resolveMove(b.x, curY, b.x, curY + 2, 9, true).y;
    }
    assert.ok(curY - b.y >= 4 && curY - b.y <= 9, `${b.id} south rail stop offset out of range: ${curY - b.y}`);
  }
});
