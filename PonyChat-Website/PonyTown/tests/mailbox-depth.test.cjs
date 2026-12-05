const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

function makeCanvas() {
  const canvas = {};
  const ctx = {
    canvas,
    createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
    putImageData(image) { canvas.pixels = image.data; },
    drawImage(source) { canvas.pixels = source.pixels; },
  };
  canvas.getContext = () => ctx;
  return canvas;
}

test('places the Cloud Meadow mailbox at its post foot and keeps the picnic blanket a ground decal', () => {
  const context = vm.createContext({ document: { createElement: makeCanvas } });
  for (const file of ['ponyville-sprite-tools', 'ponyville-garden-sprites', 'ponyville-terrain', 'ponyville-landmark-yards']) {
    vm.runInContext(fs.readFileSync(require.resolve(`../js/${file}.js`), 'utf8'), context);
  }
  const placements = new Map();
  const noop = () => {};
  vm.runInContext('PonyvilleLandmarkYards.placeLandmarkYards', context)([], {
    placedBoxes: [], addCollider: noop, placeArchway: noop, placeCafeUmbrellaTable: noop,
    placeBench: noop, placeBenchV: noop, placePicnicTable: noop, placeReadingCushion: noop,
    placeCampfire: noop,
    placeProp(key, x, y, opts) { placements.set(key, { x, y, opts }); },
  });

  const picnic = placements.get('cloud_meadow_picnic');
  const mailbox = placements.get('cloud_meadow_mailbox');
  assert.ok(picnic.opts.decal && picnic.opts.noCollide);
  assert.ok(mailbox && !mailbox.opts.decal && !mailbox.opts.noCollide);
  assert.ok(mailbox.opts.colW <= 6 && mailbox.opts.colH <= 4);

  const buildPicnic = vm.runInContext('PonyvilleGardenSprites.buildCloudMeadowPicnic', context);
  const alpha = (canvas, x, y) => canvas.pixels[(y * canvas.width + x) * 4 + 3];
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    const ground = buildPicnic(season);
    const post = ground.mailbox;
    assert.equal(post.noOcclusionFade, true);
    assert.equal(mailbox.x - post.anchorX, picnic.x - ground.anchorX);
    assert.equal(mailbox.y - post.anchorY, picnic.y - ground.anchorY);
    assert.equal(alpha(post.canvas, post.anchorX, post.anchorY), 255);
    assert.equal(alpha(ground.canvas, 105, 30), 0);
    assert.equal(alpha(post.canvas, 105, 30), 255);
    assert.equal(alpha(ground.canvas, 40, 60), 255);
    assert.equal(alpha(post.canvas, 40, 60), 0);

    // Blanket must remain a pure rectangle (identical left/right edges at top and bottom, no trapezoid perspective)
    const rowSpan = (y) => {
      let minX = Infinity, maxX = -Infinity;
      for (let x = 0; x < 92; x++) {
        if (alpha(ground.canvas, x, y) === 255) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
      return [minX, maxX];
    };
    const [topL, topR] = rowSpan(34);
    const [midL, midR] = rowSpan(50);
    const [botL, botR] = rowSpan(66);
    assert.equal(topL, botL, 'picnic blanket left edge must be vertical (no perspective skew)');
    assert.equal(topR, botR, 'picnic blanket right edge must be vertical (no perspective skew)');
    assert.equal(topL, midL);
    assert.equal(topR, midR);
  }
});
