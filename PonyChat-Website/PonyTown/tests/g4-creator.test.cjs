const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const web = path.resolve(__dirname, '..');
const root = path.resolve(web, '..', '..');
const android = path.join(root, 'Android-App/app/src/main/assets/pixel_pony');
const artwork = path.join(web, 'assets/g4-parts');
const read = filename => fs.readFileSync(filename, 'utf8');
const library = JSON.parse(read(path.join(artwork, 'library.json')));
const bundle = JSON.parse(read(path.join(artwork, 'svg-bundle.json')));
const parts = new Map(library.parts.map(part => [part.id, part]));
const kotlin = read(path.join(root, 'Android-App/app/src/main/java/top/ponychat/webview/ui/games/PixelPonyActivity.kt'));
const filesKt = read(path.join(root, 'Android-App/app/src/main/java/top/ponychat/webview/ui/games/PixelPonyFiles.kt'));
const safeMatch = kotlin.match(/SAFE_PATH_SEGMENT_REGEX\s*=\s*Regex\("([^"]+)"\)/);
const safe = new RegExp(safeMatch ? safeMatch[1] : '^[A-Za-z0-9._-]+$');
const exportSafe = new RegExp(filesKt.match(/SAFE_FILE_NAME\s*=\s*Regex\("([^"]+)"\)/)[1].replace(/\\\\/g, '\\'));

function checkFile(rootDir, filename) {
  assert.ok(filename.split('/').every(segment => safe.test(segment) && !['.', '..'].includes(segment)), filename);
  assert.ok(fs.statSync(path.join(rootDir, filename)).isFile(), filename);
}

test('v2 S07E13 artwork sources are Android-safe and all bundled fragments are self-contained', () => {
  assert.equal(library.version, 2);
  assert.equal(library.facing, 'left');
  assert.deepEqual(library.viewBox, [0, 0, 320, 320]);
  assert.equal(parts.size, library.parts.length);
  assert.ok(parts.size >= 260, `expected >= 260 curated studio parts, got ${parts.size}`);
  assert.ok(library.parts.filter(part => part.slot === 'cutie-mark').length >= 40);
  assert.deepEqual(Object.keys(library.bases).sort(),
    ['baby-mac', 'baby-pear', 'child-colt', 'draft', 'filly', 'mare', 'stallion', 'teen-mare', 'teen-stallion']);
  assert.deepEqual([...new Set(Object.values(library.bases).map(base => base.stage))].sort(),
    ['adult', 'baby', 'child', 'teen']);

  const identifiers = new Set();
  const keys = new Set(parts.keys());
  for (const [id, base] of Object.entries(library.bases)) {
    checkFile(artwork, base.file);
    keys.add(`base-${id}`);
    assert.ok(Array.isArray(base.earPivot) && base.earPivot.length === 2 &&
      base.earPivot.every(Number.isFinite), `${id}: valid earPivot`);
    if (base.earFile) {
      checkFile(artwork, base.earFile);
      keys.add(`base-${id}-ear`);
    }
    if (base.blinkFile) {
      checkFile(artwork, base.blinkFile);
      keys.add(`base-${id}-blink`);
    }
    assert.ok(base.earStates && base.earStateViewBoxes, `${id}: missing official DHX earStates`);
    for (const [viewKey, keyPrefix] of [['side', 'ear'], ['near3q', 'ear-near-3q'], ['far3q', 'ear-far-3q']]) {
      for (const poseKey of ['perked', 'relaxed', 'droop', 'pinned']) {
        checkFile(artwork, base.earStates[viewKey][poseKey]);
        assert.equal(base.earStateViewBoxes[viewKey][poseKey]?.length, 4, `${id}: earStateViewBoxes.${viewKey}.${poseKey}`);
        keys.add(`base-${id}-${keyPrefix}-${poseKey}`);
      }
    }
    assert.ok(base.head3q, `${id}: missing head3q metadata`);
    const h3 = base.head3q;
    for (const [field, suffix] of [
      ['body90File', 'body90'],
      ['head90File', 'head90'],
      ['head3qFile', 'head3q'],
      ['earNear3qFile', 'ear-near-3q'],
      ['earFar3qFile', 'ear-far-3q'],
      ['eyeNear3qFile', 'eye-near-3q'],
      ['eyeFar3qFile', 'eye-far-3q'],
      ['blinkNear3qFile', 'blink-near-3q'],
      ['blinkFar3qFile', 'blink-far-3q']
    ]) {
      checkFile(artwork, h3[field]);
      keys.add(`base-${id}-${suffix}`);
    }
    assert.ok(h3.earPivots3q?.near?.length === 2 && h3.earPivots3q?.far?.length === 2, `${id}: earPivots3q`);
    for (const [mood, mfile] of Object.entries(h3.mouths3q || {})) {
      checkFile(artwork, mfile);
      keys.add(`base-${id}-mouth-3q-${mood}`);
    }
    if (h3.freckles3qFile) {
      checkFile(artwork, h3.freckles3qFile);
      keys.add(`base-${id}-freckles-3q`);
    }
    assert.ok(base.rig, `${id}: missing rig metadata`);
    const rig = base.rig;
    assert.ok(Number.isFinite(rig.groundY) && Number.isFinite(rig.stageGroundY), `${id}: rig groundY`);
    assert.equal(rig.boneCount, 16, `${id}: rig boneCount=16`);
    assert.equal(rig.cutieParent, 'hindLegNearUpper', `${id}: rig cutieParent`);
    const expectedRigOrder = [
      'shadow',
      'hindleg-far-upper', 'hindleg-far-lower',
      'frontleg-far-upper', 'frontleg-far-lower',
      'torso', 'neck',
      'hindleg-near-upper', 'hindleg-near-lower',
      'frontleg-near-upper', 'frontleg-near-lower'
    ];
    assert.deepEqual(rig.renderOrder, expectedRigOrder, `${id}: rig renderOrder`);
    for (const boneName of [
      'shadow', 'torso', 'neck', 'head', 'tail', 'wing', 'wingBack',
      'frontLegNearUpper', 'frontLegNearLower', 'frontLegFarUpper', 'frontLegFarLower',
      'hindLegNearUpper', 'hindLegNearLower', 'hindLegFarUpper', 'hindLegFarLower',
      'cutieMark'
    ]) {
      assert.ok(Array.isArray(rig.bones?.[boneName]?.pivot) && rig.bones[boneName].pivot.length === 2 &&
        rig.bones[boneName].pivot.every(Number.isFinite), `${id}: rig.bones.${boneName}.pivot`);
    }
    for (const partKey of expectedRigOrder) {
      checkFile(artwork, rig.files[partKey]);
      keys.add(`base-${id}-rig-${partKey}`);
    }
    const expectedPoseKeys = [
      'hindleg-near-sit', 'hindleg-far-sit',
      'frontleg-near-lie', 'frontleg-far-lie',
      'hindleg-near-lie', 'hindleg-far-lie'
    ];
    assert.ok(rig.poseFiles && rig.poseViewBoxes && rig.poseCalibration?.sit && rig.poseCalibration?.lie,
      `${id}: missing official DHX Sit/Lie poseFiles / poseCalibration`);
    for (const poseKey of expectedPoseKeys) {
      checkFile(artwork, rig.poseFiles[poseKey]);
      assert.equal(rig.poseViewBoxes[poseKey]?.length, 4, `${id}: rig.poseViewBoxes.${poseKey}`);
      keys.add(`base-${id}-rig-${poseKey}`);
    }
  }
  assert.ok(library.wingFlap?.frames?.length === 8, '8-frame official DHX wingFlap required');
  for (const frame of library.wingFlap.frames) {
    checkFile(artwork, frame.near.file);
    checkFile(artwork, frame.back.file);
    keys.add(frame.near.bundleKey);
    keys.add(frame.back.bundleKey);
  }
  assert.ok(library.changelingEars?.side && library.changelingEars?.['3q'], 'changelingEars required');
  for (const viewKey of ['side', '3q']) {
    checkFile(artwork, library.changelingEars[viewKey].file);
    keys.add(`base-changeling-ear-${viewKey}`);
  }
  for (const part of library.parts) {
    checkFile(artwork, part.file);
    assert.ok(library.slots[part.slot], part.id);
    assert.ok(part.colorSlots && part.viewBox.length === 4, part.id);
    if (part.variant3q) {
      checkFile(artwork, part.variant3q.file);
      keys.add(part.variant3q.bundleKey);
      if (part.variant3q.linkedFarFile) {
        checkFile(artwork, part.variant3q.linkedFarFile);
        keys.add(part.variant3q.linkedFarBundleKey);
      }
    }
    if (part.rigParts) {
      for (const rp of part.rigParts) {
        checkFile(artwork, rp.file);
        keys.add(rp.key);
      }
    }
  }
  assert.deepEqual(new Set(Object.keys(bundle)), keys);
  for (const [key, svg] of Object.entries(bundle)) {
    assert.doesNotMatch(svg, /<(?:image|script|foreignObject)\b|\son[a-z]+=|<!doctype/i, key);
    assert.match(svg, /^<svg\b/);
    const localIds = new Set();
    for (const [, id] of svg.matchAll(/\sid="([^"]+)"/g)) {
      assert.ok(id.startsWith(`g4-${key}-`), id);
      assert.ok(!identifiers.has(id), `duplicate ID: ${id}`);
      identifiers.add(id);
      localIds.add(id);
    }
    for (const [, url, href] of svg.matchAll(/\burl\(([^)]+)\)|\bhref="([^"]+)"/g)) {
      const ref = url || href;
      assert.ok(ref.startsWith('#') && localIds.has(ref.slice(1)), ref);
    }
  }
});

test('hair, tail, eyes and mouths are never shared across life stages or genders', () => {
  for (const part of library.parts) {
    if (['mane-front', 'mane-back', 'mane-far', 'tail', 'eye', 'mouth'].includes(part.slot)) {
      assert.ok(part.baseTypes?.length >= 1, `${part.id} must declare the bodies it fits`);
    }
  }
  for (const [id, base] of Object.entries(library.bases)) {
    for (const slot of ['eye', 'mouth', 'mane-front', 'mane-back', 'tail']) {
      const own = parts.get(base.defaultParts[slot]);
      assert.ok(own?.baseTypes.includes(id), `${id} default ${slot} must be native`);
    }
  }
  const mareOnly = library.parts.filter(part => part.baseTypes?.length === 1 && part.baseTypes[0] === 'mare');
  assert.ok(mareOnly.length > 30);
  assert.ok(!parts.get('s7-ygp-mane-front').baseTypes.includes('mare'));
  assert.ok(!parts.get('s7-ab-tail').baseTypes.includes('mare'));
  assert.ok(!parts.get('s7t-pbt-tail').baseTypes.includes('mare'));
});

test('all presets reference known bases and matching slots, covering S07E13 + Mane 6 + Phase 2 showcase', () => {
  const required = [
    'pear-butter', 'bright-mac', 'apple-bloom', 'young-grand-pear',
    'twilight-sparkle', 'pinkie-pie', 'rainbow-dash', 'fluttershy', 'rarity', 'applejack',
    'trixie-lulamoon', 'rainbow-wonderbolt', 'scootaloo-helmet',
    'conductor-pony', 'ocellus-changeling', 'child-colt-student'
  ];
  const presets = JSON.parse(read(path.join(artwork, 'presets.json')));
  assert.deepEqual(library.presets, presets);
  assert.equal(presets.length, 29);
  for (const id of required) {
    const preset = presets.find(item => item.id === id);
    assert.ok(preset, id);
    for (const slot of ['mane-front', 'tail', 'eye', 'mouth']) {
      assert.ok(preset.parts[slot], `${id}: ${slot}`);
    }
    assert.ok(preset.parts['mane-back'] || preset.parts['mane-far'], `${id}: mane-back or mane-far`);
  }
  for (const preset of presets) {
    assert.ok(library.bases[preset.base], preset.id);
    for (const [slot, id] of Object.entries(preset.parts)) assert.equal(parts.get(id)?.slot, slot, preset.id);
  }
  const pear = presets.find(item => item.id === 'pear-butter');
  assert.equal(pear?.label, '金梨果酱 (S07E13)');
  assert.equal(pear.base, 'mare');
  assert.equal(pear.species, 'earth');
  assert.equal(pear.parts['mane-front'], 's7-pb-mane-front');
  assert.equal(pear.parts['mane-back'], 's7-pb-mane-back');
  assert.equal(pear.parts.tail, 's7-pb-tail');
  assert.equal(pear.parts.eye, 's7-eye-pear-butter');
  assert.equal(pear.parts['face-mark'], 's7-freckles-pear');
  assert.equal(pear.parts['cutie-mark'], 's7-cm-pear-butter');
});

test('the offline file script exposes the same two resources as HTTP', () => {
  const window = {};
  vm.runInNewContext(read(path.join(artwork, 'library.local.js')), { window, JSON });
  assert.deepEqual(JSON.parse(JSON.stringify(window.PonyChatG4PartsData)), library);
  assert.deepEqual(JSON.parse(JSON.stringify(window.PonyChatG4SvgBundle)), bundle);
});

test('open eyes (side + all 9 bases 3q dual eyes) have build-time data-eye-layer tags and exact eyeMeta boxes', () => {
  const closedIds = new Set(['s7-eye-pear-happy', 's7t-eye-pbt-happy', 's7t-eye-bmt-happy']);
  const eyes = library.parts.filter(part => part.slot === 'eye');
  assert.equal(eyes.length, 26);
  let openCount = 0;
  let babyCount = 0;
  for (const eye of eyes) {
    const svg = bundle[eye.id];
    if (closedIds.has(eye.id)) {
      assert.equal(eye.eyeMeta, undefined, `${eye.id} should not have eyeMeta`);
      assert.doesNotMatch(svg, /data-eye-layer=/, eye.id);
      continue;
    }
    openCount += 1;
    assert.ok(eye.eyeMeta, `${eye.id} missing eyeMeta`);
    for (const key of ['pupilBox', 'highlightBox', 'clipPupilBox', 'clipHighlightBox', 'clipScleraBox']) {
      const box = eye.eyeMeta[key];
      assert.ok(Array.isArray(box) && box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0,
        `${eye.id}.${key}`);
    }
    assert.match(svg, /data-eye-layer="pupil"/, eye.id);
    assert.match(svg, /data-eye-layer="highlight"/, eye.id);
    if (eye.eyeMeta.isBabyEye) {
      babyCount += 1;
    } else {
      assert.match(svg, /data-eye-layer="sclera"/, eye.id);
      assert.match(svg, /data-eye-layer="iris"/, eye.id);
    }
  }
  assert.equal(openCount, 23);
  assert.equal(babyCount, 2);

  for (const [id, base] of Object.entries(library.bases)) {
    for (const side of ['near', 'far']) {
      const meta = base.head3q.eyeMeta3q[side];
      const svg = bundle[`base-${id}-eye-${side}-3q`];
      assert.ok(meta, `${id}.head3q.eyeMeta3q.${side}`);
      assert.match(svg, /data-eye-layer="pupil"/, `${id}-${side}`);
      assert.match(svg, /data-eye-layer="highlight"/, `${id}-${side}`);
      if (!meta.isBabyEye) {
        assert.match(svg, /data-eye-layer="sclera"/, `${id}-${side}`);
        assert.match(svg, /data-eye-layer="iris"/, `${id}-${side}`);
      }
    }
  }
});

test('g4-creator-state v3 encode/decode, v2 backward compat, forward compat, and eyeDetail/ear normalization', () => {
  const sandbox = {
    window: {},
    TextEncoder,
    TextDecoder,
    btoa: str => Buffer.from(str, 'binary').toString('base64'),
    atob: b64 => Buffer.from(b64, 'base64').toString('binary'),
    JSON,
    Math,
    Number,
    Object,
    Array,
    Map,
    Set,
    Error,
    Uint8Array,
    DataView
  };
  vm.runInNewContext(read(path.join(web, 'js/g4-creator-state.js')), sandbox);
  const State = sandbox.window.PonyChatG4CreatorState;
  assert.ok(State);
  for (const key of ['eyePupilShapes', 'eyeHighlightStyles', 'earPoses', 'earStyles',
    'expressions', 'overlayOptions', 'etherealModes', 'magicSwatches',
    'defaultEyeDetail', 'defaultEar', 'exportJsonText']) {
    assert.ok(State[key], `missing export ${key}`);
  }
  assert.equal(State.expressions.length, 13);
  assert.deepEqual([...State.overlayOptions], ['blush', 'tears', 'cry', 'hearts', 'sleepZzz']);
  assert.deepEqual([...State.etherealModes], ['', 'luna', 'celestia']);
  assert.ok(State.backgrounds.includes('snow'), 'backgrounds must include snow');
  assert.deepEqual([...State.backgrounds], ['cream', 'transparent', 'meadow', 'snow', 'night', 'green']);
  assert.ok(Array.isArray(State.magicSwatches) && State.magicSwatches.length >= 7, 'magicSwatches populated');
  const model = State.create(library, svg => svg);

  // Normalize defaults & clamping
  const normalized = model.normalize({
    base: 'baby-mac',
    headView: '3q',
    eyeDetail: {
      gazeX: 99,
      gazeY: -99,
      pupilShape: 'heart',
      pupilScale: 5,
      pupilColor: '#221133',
      highlightStyle: 'sparkle',
      highlightX: -12,
      highlightY: 12,
      highlightScale: 0.1,
      highlightOpacity: 2,
      highlightColor: '#FFD8EC'
    },
    ear: {
      pose: 'droop',
      style: 'bat',
      angle: 120,
      scale: 0.2,
      x: -50,
      y: 50
    },
    name: '星夜小马',
    subtitle: 'Night OC',
    background: 'snow',
    magicGlow: true,
    ethereal: 'luna',
    expression: 'silly_wink',
    overlays: ['blush', 'hearts', 'blush', 'invalid'],
    colors: { magic: '#FF55CC' }
  });
  const plain = value => JSON.parse(JSON.stringify(value));
  assert.equal(normalized.rigVersion, 1);
  assert.equal(normalized.name, '星夜小马');
  assert.equal(normalized.subtitle, 'Night OC');
  assert.equal(normalized.background, 'snow');
  assert.equal(normalized.magicGlow, true);
  assert.equal(normalized.colors.magic, '#ff55cc');
  assert.equal(normalized.ethereal, 'luna');
  assert.equal(normalized.expression, 'silly_wink');
  assert.deepEqual(plain(normalized.overlays), ['blush', 'hearts']);
  assert.equal(normalized.headView, '3q');
  assert.equal(normalized.base, 'baby-mac');
  assert.deepEqual(plain(normalized.eyeDetail), {
    gazeX: 6,
    gazeY: -6,
    pupilShape: 'heart',
    pupilScale: 1.55,
    pupilColor: '#221133',
    highlightStyle: 'sparkle',
    highlightX: -6,
    highlightY: 6,
    highlightScale: 0.4,
    highlightOpacity: 1,
    highlightColor: '#ffd8ec'
  });
  assert.deepEqual(plain(normalized.ear), {
    pose: 'droop',
    style: 'bat',
    angle: 45,
    scale: 0.75,
    x: -8,
    y: 8
  });

  // v3 encode/decode round-trip
  const codeV3 = State.encode(normalized);
  assert.ok(codeV3.startsWith('g4-v3.'));
  const decodedV3 = State.decode(codeV3);
  assert.equal(decodedV3.format, 'ponychat-g4-character');
  assert.equal(decodedV3.version, 3);
  assert.equal(decodedV3.rigVersion, 1);
  assert.deepEqual(plain(model.normalize(decodedV3)), plain(normalized));

  // JSON export/decode round-trip
  const jsonText = State.exportJsonText(normalized);
  const parsedJson = JSON.parse(jsonText);
  assert.equal(parsedJson.format, 'ponychat-g4-character');
  assert.equal(parsedJson.version, 3);
  assert.deepEqual(plain(model.normalize(State.decode(jsonText))), plain(normalized));

  // Legacy v2 code & v2 raw JSON backward compatibility
  const legacyPayload = {
    version: 2,
    base: 'mare',
    species: 'unicorn',
    parts: { eye: 's7-eye-pear-butter', mouth: 's7-mouth-smile' },
    colors: { coat: '#d19fe4', eye: '#693d96' }
  };
  const codeV2 = 'g4-v2.' + Buffer.from(JSON.stringify(legacyPayload), 'utf8').toString('base64');
  for (const input of [codeV2, JSON.stringify(legacyPayload)]) {
    const recovered = model.normalize(State.decode(input));
    assert.equal(recovered.base, 'mare');
    assert.equal(recovered.species, 'unicorn');
    assert.equal(recovered.rigVersion, 1);
    assert.equal(recovered.headView, 'side');
    assert.equal(recovered.expression, 'normal');
    assert.deepEqual(plain(recovered.overlays), []);
    assert.equal(recovered.magicGlow, false);
    assert.equal(recovered.ethereal, '');
    assert.equal(recovered.colors.magic, '#7dd1f5');
    assert.deepEqual(plain(recovered.eyeDetail), plain(State.defaultEyeDetail));
    assert.deepEqual(plain(recovered.ear), plain(State.defaultEar));
  }

  // Forward compatibility: unknown future keys and future version
  const futurePayload = {
    format: 'ponychat-g4-character',
    version: 4,
    rigVersion: 2,
    base: 'stallion',
    species: 'pegasus',
    parts: { eye: 's7-eye-stallion' },
    colors: { coat: '#f7d673' },
    eyeDetail: { pupilShape: 'star', futureIrisShader: 'prism' },
    ear: { pose: 'pinned', futurePiercing: 'gold-ring' },
    futurePhase3PoseRig: { trotPhase: 0.42 }
  };
  const futureCode = 'g4-v4.' + Buffer.from(JSON.stringify(futurePayload), 'utf8').toString('base64');
  const normalizedFuture = model.normalize(State.decode(futureCode));
  assert.equal(normalizedFuture.base, 'stallion');
  assert.equal(normalizedFuture.rigVersion, 2);
  assert.equal(normalizedFuture.eyeDetail.pupilShape, 'star');
  assert.equal(normalizedFuture.ear.pose, 'pinned');
  assert.equal('futurePhase3PoseRig' in normalizedFuture, false);
});

test('Web runtime files exist, are URL-safe, and export filenames match Android WebView bridge', () => {
  const filenames = [
    'pony-creator.html', 'css/g4-part-library.css', 'css/pony-creator.css',
    'assets/g4-parts/library.json', 'assets/g4-parts/svg-bundle.json', 'assets/g4-parts/library.local.js',
    ...fs.readdirSync(path.join(web, 'js')).filter(name => /^(?:g4-|pony-creator).*\.js$/.test(name))
      .map(name => 'js/' + name)
  ];
  for (const name of filenames) {
    checkFile(web, name);
  }
  assert.ok(!fs.existsSync(path.join(android, 'assets/g4-parts')), 'G4 assets should stay on Web, not bundled in Android');
  for (const name of ['g4-pony.png', 'g4-pony-portrait.png', 'g4-pony.svg', 'g4-pony.gif', 'g4-pony-atlas-512.png']) {
    assert.match(name, exportSafe, name);
  }
  for (const name of ['g4-pony.json', 'g4-pony-rig.json']) {
    assert.match(name, safe, name);
    assert.match(name, /^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/, name);
  }

  // Verify GIF exporter contract & cache-buster consistency (20261205-dhx5)
  const expSandbox = { window: {} };
  vm.runInNewContext(read(path.join(web, 'js/g4-creator-export.js')), expSandbox);
  const G4Export = expSandbox.window.PonyChatG4CreatorExport;
  assert.ok(G4Export && typeof G4Export.exportGif === 'function', 'g4-creator-export must expose exportGif');
  assert.ok(typeof G4Export.renderThumbnailDataUrl === 'function', 'g4-creator-export must expose renderThumbnailDataUrl');
  assert.equal(G4Export.GIF_FILENAME, 'g4-pony.gif');
  assert.match(G4Export.GIF_FILENAME, exportSafe, 'GIF_FILENAME matches Android SAFE_FILE_NAME');

  const creatorHtml = read(path.join(web, 'pony-creator.html'));
  assert.doesNotMatch(creatorHtml, /20261205-dhx[3456789](?!\d)/, 'pony-creator.html must have zero stale dhx3..dhx9 query strings');
  const g4AssetRefs = [...creatorHtml.matchAll(/(?:css\/g4-part-library\.css|js\/g4-[a-z-]+\.js)\?v=([0-9a-z-]+)/g)];
  assert.equal(g4AssetRefs.length, 8, 'expected 1 G4 CSS + 7 G4 JS versioned refs in pony-creator.html');
  for (const [, ver] of g4AssetRefs) {
    assert.equal(ver, '20261205-dhx10');
  }
  const partLibSrc = read(path.join(web, 'js/g4-part-library.js'));
  assert.match(partLibSrc, /assetVersion\s*=\s*'20261205-dhx10'/, 'g4-part-library.js assetVersion must be 20261205-dhx10');
});

test('hat/neck/mane layerOverride rules, baseOffsets rotateDeg, linkedFar, and cutie-mark sizing stay calibrated', () => {
  const validOverrides = new Set([
    undefined,
    'behind-body',
    'between-body-head',
    'behind-head',
    'under-eye',
    'above-face',
    'under-ear',
    'above-horn-under-ear',
    'above-ear',
    'above-horn',
    'above-ear-under-horn',
    'above-mane'
  ]);
  for (const part of library.parts) {
    assert.ok(validOverrides.has(part.layerOverride), `${part.id}: invalid layerOverride ${part.layerOverride}`);
    if (part.baseOffsets) {
      for (const [baseName, tuple] of Object.entries(part.baseOffsets)) {
        assert.ok(
          Array.isArray(tuple) && (tuple.length === 3 || tuple.length === 4) && tuple.every(Number.isFinite),
          `${part.id}.baseOffsets.${baseName}: expected 3 or 4 finite numbers`
        );
      }
    }
    if (part.linkedFar) {
      assert.equal(parts.get(part.linkedFar)?.slot, 'mane-far', `${part.id}.linkedFar must reference a mane-far part`);
    }
  }
  const aboveEarHats = [
    'regal-crown', 'holiday-santa-cap',
    's7-pear-ear-flower', 's7-pear-buttercups', 's7-pear-buttercups-full', 's7-chef-hat',
    'flower-ribbon', 'pale-rose-clip'
  ];
  for (const id of aboveEarHats) {
    assert.equal(parts.get(id)?.layerOverride, 'above-ear', `${id} must render above-ear`);
  }
  assert.equal(parts.get('sombra-helmet-left')?.layerOverride, 'above-ear-under-horn');
  for (const id of ['applejack-stetson', 's7-brm-hat', 's7t-bmt-hat', 's7-ab-bow', 's7-pearmare-bow']) {
    assert.equal(parts.get(id)?.layerOverride, undefined, `${id} should keep ear in front in 90°`);
  }
  for (const id of ['applejack-stetson', 's7-brm-hat', 's7t-bmt-hat']) {
    assert.equal(parts.get(id)?.variant3q?.layerOverride, 'behind-head', `${id} 45° cowboy hat uses DHX plane 95 behind-head`);
  }
  // All 18 Bonus A 90° mouths present for stallion, draft, filly
  for (const baseKey of ['stallion', 'draft', 'filly']) {
    for (const suffix of ['open', 'laugh', 'grin', 'pout', 'blep', 'sad-open']) {
      const mid = `s7-mouth-${baseKey}-${suffix}`;
      assert.equal(parts.get(mid)?.slot, 'mouth', `missing official mouth ${mid}`);
      assert.equal(parts.get(mid)?.inheritCoat, true, `${mid} inherits coat`);
    }
  }
  // Multi-limb garments carry 6-bone Bomber Jacket & 10-bone Wonderbolt Suit rigParts and NO mismatched 3/4-body variant3q
  assert.equal(parts.get('wb-bomber-jacket')?.rigParts?.length, 6);
  assert.equal(parts.get('wb-uniform-full')?.rigParts?.length, 10);
  for (const tid of [
    'wb-bomber-jacket', 'wb-uniform-torso', 'wb-uniform-full',
    'trixie-starry-cape-full', 'trixie-journey-gear', 'conductor-jacket',
    'scootaloo-saddlebag', 's7-ab-saddlebag', 'ocellus-shell'
  ]) {
    assert.equal(parts.get(tid)?.variant3q, undefined, `${tid} must stay 90°-body aligned in 45° head mode`);
  }
  // 100% 45° mane coverage for all 12 newly completed characters
  for (const mid of [
    'fluttershy-mane-front', 'fluttershy-mane-back', 'fluttershy-mane-far',
    'pinkie-mane-front', 'pinkie-mane-back', 'applejack-mane-front', 'applejack-mane-back',
    'young-luna-mane-front', 'young-luna-mane-back', 'young-luna-mane-far',
    's7-granny-mane-front', 's7-granny-mane-back', 's7-pearmare-mane-front', 's7-pearmare-mane-back',
    's7-pearstal-mane-front', 's7-pearstal-mane-back', 's7t-chiffon-mane-front', 's7t-chiffon-mane-back', 's7t-chiffon-mane-far',
    's7t-btk-mane-front', 's7t-btk-mane-back', 's7-burntoak-mane-front', 's7-burntoak-mane-back',
    'sweetie-belle-bangs', 'sweetie-belle-crown', 'sweetie-belle-mane',
    'sombra-mane-front-left', 'sombra-mane-back-left'
  ]) {
    assert.ok(parts.get(mid)?.variant3q?.file, `${mid} must have 45° variant3q`);
  }
  assert.equal(parts.get('fluttershy-mane-back')?.variant3q?.linkedFar, 'fluttershy-mane-far');
  for (const id of ['s7-pear-winter-scarf', 'lightningbolt-striped-scarf', 's7-burntoak-bandana']) {
    assert.equal(parts.get(id)?.layerOverride, 'above-mane', `${id} should wrap above-mane`);
  }
  const sevenBases = ['mare', 'stallion', 'draft', 'filly', 'child-colt', 'teen-mare', 'teen-stallion'];
  for (const part of library.parts) {
    if (!['neck', 'glasses', 'hat'].includes(part.slot)) continue;
    const expectedBases = part.baseTypes || sevenBases;
    for (const baseName of expectedBases) {
      assert.ok(part.baseOffsets?.[baseName], `${part.id} missing baseOffsets.${baseName}`);
    }
  }
  const rendererSrc = read(path.join(web, 'js/g4-renderer.js'));
  assert.match(rendererSrc, /(?:layer|hat)Override === 'above-ear'/, 'g4-renderer must support above-ear hats');
  assert.match(rendererSrc, /above-ear-under-horn/, 'g4-renderer must support above-ear-under-horn');
  for (const mark of library.parts.filter(part => part.slot === 'cutie-mark')) {
    const targetHeight = mark.targetWidth * mark.viewBox[3] / mark.viewBox[2];
    assert.ok(
      Math.max(mark.targetWidth, targetHeight) <= 32,
      `${mark.id} exceeds flank bounds (${mark.targetWidth.toFixed(1)}x${targetHeight.toFixed(1)})`
    );
  }
});

test('g4-renderer executes rotateDeg baseOffsets, above-horn with horns, linkedFar, neck z-order, and legacy aliases', () => {
  class StubNode {
    constructor(localName) {
      this.localName = localName;
      this.tagName = localName;
      this.namespaceURI = 'http://www.w3.org/2000/svg';
      this.attrs = new Map();
      this.children = [];
      this.parentNode = null;
    }
    get attributes() {
      return [...this.attrs.entries()].map(([name, value]) => ({ name, value }));
    }
    get firstChild() { return this.children[0] || null; }
    get nextSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.children.indexOf(this);
      return idx >= 0 ? this.parentNode.children[idx + 1] || null : null;
    }
    setAttribute(name, value) { this.attrs.set(name, String(value)); }
    getAttribute(name) { return this.attrs.has(name) ? this.attrs.get(name) : null; }
    hasAttribute(name) { return this.attrs.has(name); }
    removeAttribute(name) { this.attrs.delete(name); }
    getAttributeNS() { return null; }
    removeAttributeNS() {}
    toggleAttribute(name, force) {
      if (force) this.attrs.set(name, '');
      else this.attrs.delete(name);
    }
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        if (n.parentNode) n.parentNode.removeChild(n);
        n.parentNode = this;
        this.children.push(n);
      }
    }
    insertBefore(node, ref) {
      if (node.parentNode) node.parentNode.removeChild(node);
      node.parentNode = this;
      const idx = ref ? this.children.indexOf(ref) : -1;
      if (idx >= 0) this.children.splice(idx, 0, node);
      else this.children.push(node);
    }
    removeChild(node) {
      const idx = this.children.indexOf(node);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        node.parentNode = null;
      }
    }
    replaceChildren(...nodes) {
      for (const child of this.children) child.parentNode = null;
      this.children = [];
      this.append(...nodes);
    }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    cloneNode(deep) {
      const copy = new StubNode(this.localName);
      for (const [k, v] of this.attrs) copy.attrs.set(k, v);
      if (deep) copy.append(...this.children.map(c => c.cloneNode(true)));
      return copy;
    }
    querySelectorAll(selector) {
      const wantAttrs = [...selector.matchAll(/\[([a-z0-9-]+)(?:="([^"]*)")?\]/gi)];
      const wantAny = selector.trim() === '*';
      const out = [];
      const walk = node => {
        for (const ch of node.children) {
          const match = wantAny || wantAttrs.some(([, k, v]) => (
            v === undefined ? ch.hasAttribute(k) : ch.getAttribute(k) === v
          ));
          if (match) out.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return out;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  }

  function parseStubSvg(xml) {
    const svg = new StubNode('svg');
    const vb = /\bviewBox="([^"]+)"/.exec(xml);
    if (vb) svg.setAttribute('viewBox', vb[1]);
    return { documentElement: svg, querySelector: () => null };
  }

  const sandbox = {
    window: {},
    document: {
      createElementNS: (_ns, name) => new StubNode(name),
      importNode: (node, deep) => node.cloneNode(deep)
    },
    DOMParser: class { parseFromString(xml) { return parseStubSvg(xml); } },
    TextEncoder, TextDecoder,
    btoa: str => Buffer.from(str, 'binary').toString('base64'),
    atob: b64 => Buffer.from(b64, 'base64').toString('binary'),
    setTimeout, clearTimeout,
    JSON, Math, Number, Object, Array, Map, Set, Error, Uint8Array, DataView
  };
  vm.runInNewContext(read(path.join(web, 'js/g4-color-engine.js')), sandbox);
  vm.runInNewContext(read(path.join(web, 'js/g4-rig-runtime.js')), sandbox);
  vm.runInNewContext(read(path.join(web, 'js/g4-creator-state.js')), sandbox);
  vm.runInNewContext(read(path.join(web, 'js/g4-renderer.js')), sandbox);

  const State = sandbox.window.PonyChatG4CreatorState;
  const Renderer = sandbox.window.PonyChatG4Renderer;
  const model = State.create(library, s => s);
  const presetMap = new Map(library.presets.map(p => [p.id, p]));

  function renderLayers(stateInput) {
    const stage = new StubNode('svg');
    const r = Renderer.create(stage, library, bundle);
    r.render(model.normalize({ ...stateInput, blink: false, breathing: false }));
    const subject = stage.children.find(c => c.hasAttribute('data-g4-subject'));
    const out = [];
    for (const boneWrap of subject.children) {
      const bone = boneWrap.getAttribute('data-g4-bone') || '';
      const inner = boneWrap.children.find(ch => ch.hasAttribute('data-g4-layer')) || boneWrap;
      out.push({
        bone,
        plane: Number(boneWrap.getAttribute('data-g4-plane') || 0),
        slot: inner.getAttribute('data-g4-layer'),
        part: inner.getAttribute('data-g4-part'),
        transform: inner.getAttribute('transform') || '',
        boneTransform: boneWrap.getAttribute('transform') || ''
      });
    }
    return out;
  }

  // 1. Working above-horn-under-ear WITH horn present + linkedFar (twilight-sparkle & sweetie-belle)
  const twiLayers = renderLayers(presetMap.get('twilight-sparkle'));
  const twiSlots = twiLayers.map(l => l.slot);
  assert.ok(twiLayers.some(l => l.part === 'twilight-mane-crown'), 'twilight-mane-front auto-mounts linkedFar crown');
  assert.ok(twiSlots.indexOf('mane-front') > twiSlots.indexOf('horn'), 'twilight bangs render ABOVE horn');
  assert.ok(twiSlots.indexOf('mane-front') < twiSlots.indexOf('base-ear'), 'twilight ear sits ABOVE bangs');
  assert.ok(twiSlots.indexOf('mane-front-far') < twiSlots.indexOf('horn'), 'twilight crown sits BEHIND horn');
  assert.ok(twiSlots.indexOf('mane-back') > twiSlots.indexOf('rig-torso') &&
    twiSlots.indexOf('mane-back') < twiSlots.indexOf('base-head90'), 'twilight mane-back sits between rig-torso and head90');

  const sbLayers = renderLayers(presetMap.get('sweetie-belle'));
  const sbSlots = sbLayers.map(l => l.slot);
  assert.ok(sbLayers.some(l => l.part === 'sweetie-belle-crown'), 'sweetie-belle-bangs auto-mounts linkedFar crown');
  assert.ok(sbSlots.indexOf('mane-front') > sbSlots.indexOf('horn'), 'sweetie-belle front curl renders ABOVE horn');
  assert.ok(sbSlots.indexOf('mane-front') < sbSlots.indexOf('base-ear'), 'sweetie-belle ear sits ABOVE bangs');
  assert.ok(sbSlots.indexOf('mane-far') < sbSlots.indexOf('horn'), 'sweetie-belle crown sits BEHIND horn');

  // 2. Official DHX 22-plane layer ordering for Starlight, Pinkie, Rainbow, Fluttershy, Rarity, Trixie, and Teen Chiffon
  const stlLayers = renderLayers(presetMap.get('starlight-glimmer'));
  const stlSlots = stlLayers.map(l => l.slot);
  assert.ok(stlLayers.some(l => l.part === 'starlight-s6-mane-far-side'), 'starlight-s6 auto-mounts linkedFar');
  assert.ok(stlSlots.indexOf('mane-far') < stlSlots.indexOf('rig-torso'), 'starlight far bouffant behind rig-torso');
  assert.ok(stlSlots.indexOf('mane-back') > stlSlots.indexOf('base-head90') &&
    stlSlots.indexOf('mane-back') < stlSlots.indexOf('base-ear'), 'starlight shoulder drape above head90, under ear (606_C03)');
  assert.ok(stlSlots.indexOf('mane-front') > stlSlots.indexOf('base-ear'), 'starlight bangs sweep ABOVE ear (606_C03)');
  assert.ok(stlSlots.indexOf('mane-front') > stlSlots.indexOf('horn'), 'starlight bangs mask horn base cleanly (above-horn)');

  const pinkieSlots = renderLayers(presetMap.get('pinkie-pie')).map(l => l.slot);
  assert.ok(pinkieSlots.indexOf('mane-front') < pinkieSlots.indexOf('base-head90'), 'pinkie forehead puff behind head90');
  assert.ok(pinkieSlots.indexOf('mane-back') > pinkieSlots.indexOf('base-ear'), 'pinkie side curls ABOVE ear');

  const rdSlots = renderLayers(presetMap.get('rainbow-dash')).map(l => l.slot);
  assert.ok(rdSlots.indexOf('mane-back') > rdSlots.indexOf('rig-torso') &&
    rdSlots.indexOf('mane-back') < rdSlots.indexOf('base-head90'), 'rainbow neck mane between rig-torso and head90');
  assert.ok(rdSlots.indexOf('mane-front') > rdSlots.indexOf('eye') &&
    rdSlots.indexOf('mane-front') < rdSlots.indexOf('base-ear'), 'rainbow S06 bangs above eye, under ear');

  const flutSlots = renderLayers(presetMap.get('fluttershy')).map(l => l.slot);
  assert.ok(flutSlots.indexOf('mane-front') < flutSlots.indexOf('rig-torso'), 'fluttershy unbroken bangs behind rig-torso');
  assert.ok(flutSlots.indexOf('mane-back') > flutSlots.indexOf('eye') &&
    flutSlots.indexOf('mane-back') < flutSlots.indexOf('base-ear'), 'fluttershy cheek drape above eye, under ear');

  const rarityLayers = renderLayers(presetMap.get('rarity'));
  const raritySlots = rarityLayers.map(l => l.slot);
  assert.ok(rarityLayers.some(l => l.part === 'rarity-mane-far'), 'rarity-mane-back auto-mounts linkedFar neck hair');
  assert.ok(raritySlots.indexOf('mane-far') < raritySlots.indexOf('rig-torso'), 'rarity far neck hair behind rig-torso');
  assert.ok(raritySlots.indexOf('mane-front') < raritySlots.indexOf('base-head90'), 'rarity swirl behind head90/eye/horn');
  assert.ok(raritySlots.indexOf('mane-back') > raritySlots.indexOf('base-head90') &&
    raritySlots.indexOf('mane-back') < raritySlots.indexOf('base-ear'), 'rarity neck curl drapes above cheek, under ear (014_C08)');
  assert.ok(raritySlots.indexOf('horn') > raritySlots.indexOf('base-ear'), 'rarity horn above ear and head');

  const txNoHatSlots = renderLayers({
    ...presetMap.get('trixie-lulamoon'),
    parts: { ...presetMap.get('trixie-lulamoon').parts, hat: null }
  }).map(l => l.slot);
  assert.ok(txNoHatSlots.indexOf('mane-front') < txNoHatSlots.indexOf('base-head90'), 'trixie bangs behind head90 (625_C05)');
  assert.ok(txNoHatSlots.indexOf('mane-back') > txNoHatSlots.indexOf('base-head90') &&
    txNoHatSlots.indexOf('mane-back') < txNoHatSlots.indexOf('base-ear'), 'trixie neck mane above cheek, under ear (625_C05)');

  const chiffonLayers = renderLayers(presetMap.get('teen-chiffon'));
  const chiffonSlots = chiffonLayers.map(l => l.slot);
  assert.ok(chiffonLayers.some(l => l.part === 's7t-chiffon-mane-far'), 'teen-chiffon auto-mounts linkedFar');
  assert.ok(chiffonSlots.indexOf('mane-back') > chiffonSlots.indexOf('base-head90') &&
    chiffonSlots.indexOf('mane-back') < chiffonSlots.indexOf('base-ear'), 'teen-chiffon cheek curls above cheek, under ear');

  // 3. above-ear-under-horn on King Sombra + default neck below mane-front + rigBone binding
  const sombraLayers = renderLayers(presetMap.get('king-sombra'));
  const sombraSlots = sombraLayers.map(l => l.slot);
  assert.ok(sombraSlots.indexOf('hat') > sombraSlots.indexOf('base-ear'), 'sombra helmet renders ABOVE ear');
  assert.ok(sombraSlots.indexOf('horn') > sombraSlots.indexOf('hat'), 'sombra horn renders ABOVE helmet');
  assert.ok(sombraSlots.indexOf('neck') < sombraSlots.indexOf('mane-front'), 'default neck armor sits BELOW mane-front');
  assert.equal(sombraLayers.find(l => l.slot === 'neck').bone, 'neck', 'neck armor binds to neck bone');

  const torsoGarments = [
    's7-ab-saddlebag', 'scootaloo-saddlebag', 'sweetie-belle-saddlebag', 'sombra-royal-cape-left',
    'wb-bomber-jacket', 'wb-uniform-torso', 'wb-uniform-full', 'trixie-starry-cape-full',
    'trixie-journey-gear', 'conductor-jacket', 'ocellus-shell'
  ];
  for (const id of torsoGarments) {
    assert.equal(parts.get(id)?.rigBone, 'torso', `${id} must declare rigBone: 'torso'`);
  }
  const wbLayers = renderLayers(presetMap.get('rainbow-wonderbolt'));
  const wbNeckBones = wbLayers.filter(l => l.slot === 'neck').map(l => l.bone).sort();
  assert.deepEqual(wbNeckBones, [
    'frontLegFarLower', 'frontLegFarUpper', 'frontLegNearLower', 'frontLegNearUpper', 'neck', 'torso'
  ], 'bomber jacket mounts across all 6 bones');
  assert.equal(wbLayers.find(l => l.slot === 'cutie-mark').bone, 'hindLegNearUpper', 'cutie-mark binds to hindLegNearUpper bone');
  assert.equal(wbLayers.find(l => l.slot === 'wing').bone, 'wing', 'wing binds to wing bone');
  assert.equal(wbLayers.find(l => l.slot === 'wing-back').bone, 'wingBack', 'wing-back binds to wingBack bone');
  assert.equal(wbLayers.find(l => l.slot === 'tail').bone, 'tail', 'tail binds to tail bone');

  const suitLayers = renderLayers({
    ...presetMap.get('rainbow-wonderbolt'),
    headView: '3q',
    parts: { ...presetMap.get('rainbow-wonderbolt').parts, neck: 'wb-uniform-full' }
  });
  const suitBones = suitLayers.filter(l => l.slot === 'neck').map(l => l.bone).sort();
  assert.deepEqual(suitBones, [
    'frontLegFarLower', 'frontLegFarUpper', 'frontLegNearLower', 'frontLegNearUpper',
    'hindLegFarLower', 'hindLegFarUpper', 'hindLegNearLower', 'hindLegNearUpper',
    'neck', 'torso'
  ], 'Wonderbolt full suit mounts across all 10 articulated bones in 45° mode too');

  // 3b. Applejack 45° Stetson mounts at official DHX plane 95 (above ear-far 90, below head3q 100) + Fluttershy 45° linkedFar
  const aj3qLayers = renderLayers({ ...presetMap.get('applejack'), headView: '3q' });
  const aj3qHat = aj3qLayers.find(l => l.slot === 'hat');
  assert.equal(aj3qHat.plane, 95, 'Applejack 45° Stetson mounts at official DHX plane 95 (behind-head)');
  const fs3qLayers = renderLayers({ ...presetMap.get('fluttershy'), headView: '3q' });
  assert.ok(fs3qLayers.some(l => l.slot === 'mane-far' && l.part === 'fluttershy-mane-far'), 'Fluttershy 45° auto-mounts variant3q.linkedFar');

  // 4. above-mane scarf on pear-butter-winter renders ABOVE mane-front and binds to neck bone
  const pbwLayers = renderLayers(presetMap.get('pear-butter-winter'));
  const pbwSlots = pbwLayers.map(l => l.slot);
  assert.ok(pbwSlots.indexOf('neck') > pbwSlots.indexOf('mane-front'), 'above-mane scarf renders ABOVE mane-front');
  assert.equal(pbwLayers.find(l => l.slot === 'neck').bone, 'neck', 'scarf binds to neck bone');

  // 5. 4th rotateDeg element in baseOffsets emits rotate(...)
  const ajLayers = renderLayers(presetMap.get('applejack'));
  const ajHat = ajLayers.find(l => l.slot === 'hat');
  assert.match(ajHat.transform, /rotate\(-5\)/, 'applejack-stetson applies 4th rotateDeg element');
  const sombraNeckLayers = renderLayers({
    ...presetMap.get('twilight-sparkle'),
    parts: { ...presetMap.get('twilight-sparkle').parts, neck: 'sombra-neck-armor-left' }
  });
  assert.match(sombraNeckLayers.find(l => l.slot === 'neck').transform, /rotate\(-8\)/);

  // 6. Legacy Starlight trot part IDs transparently alias to S06 parts
  const migrated = model.normalize({
    base: 'mare',
    species: 'unicorn',
    parts: {
      'mane-front': 'starlight-glimmer-trot-mane-front',
      'mane-back': 'starlight-glimmer-trot-mane-back',
      tail: 'starlight-glimmer-trot-tail'
    }
  });
  assert.equal(migrated.parts['mane-front'], 'starlight-s6-mane-front-side');
  assert.equal(migrated.parts['mane-back'], 'starlight-s6-mane-back-side');
  assert.equal(migrated.parts.tail, 'starlight-s6-tail-side');

  // 7. Articulated 11-piece / 16-bone body + head-90 in 90° mode AND native 45° (headView: '3q') across all 9 bases
  const rigOrder = [
    'rig-shadow',
    'rig-hindleg-far-upper', 'rig-hindleg-far-lower',
    'rig-frontleg-far-upper', 'rig-frontleg-far-lower',
    'rig-torso', 'rig-neck',
    'rig-hindleg-near-upper', 'rig-hindleg-near-lower',
    'rig-frontleg-near-upper', 'rig-frontleg-near-lower'
  ];
  for (const baseName of Object.keys(library.bases)) {
    const layers90 = renderLayers({ base: baseName, headView: 'side' });
    const slots90 = layers90.map(l => l.slot);
    for (const rSlot of rigOrder) {
      assert.ok(slots90.includes(rSlot), `${baseName}: 90° renders ${rSlot}`);
    }
    for (let i = 1; i < rigOrder.length; i++) {
      assert.ok(slots90.indexOf(rigOrder[i - 1]) < slots90.indexOf(rigOrder[i]),
        `${baseName}: ${rigOrder[i - 1]} before ${rigOrder[i]}`);
    }
    assert.ok(slots90.includes('base-head90'), `${baseName}: 90° uses separated base-head90`);
    assert.ok(slots90.indexOf('rig-frontleg-near-lower') < slots90.indexOf('base-head90'), `${baseName}: rig body behind head90`);
    assert.ok(slots90.indexOf('mane-back') > slots90.indexOf('rig-frontleg-near-lower') &&
      slots90.indexOf('mane-back') < slots90.indexOf('base-head90'), `${baseName}: default mane-back between rig body and head90`);

    const layers3q = renderLayers({ base: baseName, headView: '3q' });
    const slots3q = layers3q.map(l => l.slot);
    for (const rSlot of rigOrder) {
      assert.ok(slots3q.includes(rSlot), `${baseName}: 3q renders ${rSlot}`);
    }
    assert.ok(slots3q.includes('base-head3q'), `${baseName}: 3q has base-head3q`);
    assert.ok(slots3q.includes('base-ear-far'), `${baseName}: 3q has base-ear-far`);
    assert.ok(slots3q.includes('base-ear'), `${baseName}: 3q has base-ear`);
    assert.ok(slots3q.includes('eye-far'), `${baseName}: 3q has eye-far`);
    assert.ok(slots3q.includes('eye-near'), `${baseName}: 3q has eye-near`);
    assert.ok(slots3q.indexOf('base-ear-far') < slots3q.indexOf('base-head3q'), `${baseName}: ear-far behind head3q`);
    assert.ok(slots3q.indexOf('base-ear') > slots3q.indexOf('base-head3q'), `${baseName}: ear-near above head3q`);
  }

  // 7b. Renderer animation & Wave 2A VFX API: setAnimation, setTalk, setExpression, setOverlays, setMagicGlow, setEthereal, triggerBoop
  const animStage = new StubNode('svg');
  const animR = Renderer.create(animStage, library, bundle);
  animR.render(model.normalize({ ...presetMap.get('twilight-sparkle'), headView: '3q', blink: false }));
  animR.setTalk(true);
  animR.setExpression('angry');
  animR.setOverlays(['blush', 'hearts']);
  animR.setMagicGlow(true, '#e85cff');
  animR.setEthereal('luna');
  animR.setAnimation('walk', { autoPlay: false });
  animR.setAnimTime(0.56);
  const animSt = animR.getAnimationState();
  assert.equal(animSt.clip, 'walk');
  assert.equal(animSt.talk, true);
  assert.equal(animSt.expression, 'angry');
  assert.deepEqual([...animSt.overlays], ['blush', 'hearts']);
  assert.equal(animSt.magicGlow, true);
  assert.equal(animSt.ethereal, 'luna');
  assert.equal(animSt.time, 0.56);
  const animSubject = animStage.children.find(c => c.hasAttribute('data-g4-subject'));
  const headBoneWrap = animSubject.children.find(c => c.getAttribute('data-g4-bone') === 'head');
  assert.match(headBoneWrap.getAttribute('transform') || '', /^matrix\(/, 'walk sets stage matrix on head bone wrapper');
  const openTalkNode = animSubject.querySelectorAll('[data-g4-talk-mouth="open"]')[0];
  assert.ok(openTalkNode && openTalkNode.getAttribute('display') !== 'none', 'talk=true displays open mouth at t=0.56s');
  const blushNode = animSubject.querySelector('[data-g4-vfx="blush"]');
  assert.ok(blushNode && blushNode.getAttribute('display') !== 'none', 'blush overlay is visible');
  const magicNode = animSubject.querySelector('[data-g4-vfx="magic-front"]');
  assert.ok(magicNode && magicNode.getAttribute('display') !== 'none', 'magic glow is visible on unicorn');
  const ethNode = animSubject.querySelector('[data-g4-vfx="ethereal-mane"]');
  assert.ok(ethNode && ethNode.getAttribute('display') !== 'none', 'ethereal sparkles are visible');
  animR.triggerBoop();
  assert.equal(animR.getAnimationState().clip, 'boop', 'triggerBoop activates boop gesture');
  animR.setTalk(false);
  animR.setExpression('normal');
  animR.setAnimation('static');
  assert.equal(headBoneWrap.hasAttribute('transform'), false, 'static+normal clears bone transforms');

  // 7c. Official DHX ear frame-swapping + Sit/Lie/Applause limb swapping in renderer (including multi-limb garments)
  const swapStage = new StubNode('svg');
  const swapR = Renderer.create(swapStage, library, bundle);
  swapR.render(model.normalize({
    ...presetMap.get('rainbow-wonderbolt'),
    parts: { ...presetMap.get('rainbow-wonderbolt').parts, neck: 'wb-uniform-full' },
    ear: { pose: 'pinned', style: 'default' },
    blink: false
  }));
  const swapSubj = swapStage.children.find(c => c.hasAttribute('data-g4-subject'));
  const earGroup = swapSubj.querySelector('[data-g4-layer="base-ear"]');
  assert.doesNotMatch(earGroup.getAttribute('transform') || '', /rotate\(/, 'official pinned ear uses zero rotation');
  assert.equal(earGroup.querySelector('[data-g4-ear-orig]').getAttribute('display'), 'none', 'orig ear hidden when pinned');
  assert.notEqual(earGroup.querySelector('[data-g4-ear-state="pinned"]').getAttribute('display'), 'none', 'pinned ear SVG visible');
  assert.equal(earGroup.querySelector('[data-g4-ear-cap]').getAttribute('display'), 'none', 'cap ellipse stays hidden');

  // Auto expression earPose swap when user ear.pose is normal
  swapR.render(model.normalize({
    ...presetMap.get('rainbow-wonderbolt'),
    parts: { ...presetMap.get('rainbow-wonderbolt').parts, neck: 'wb-uniform-full' },
    ear: { pose: 'normal', style: 'default' },
    expression: 'angry',
    blink: false
  }));
  const earGroup2 = swapStage.children.find(c => c.hasAttribute('data-g4-subject')).querySelector('[data-g4-layer="base-ear"]');
  assert.notEqual(earGroup2.querySelector('[data-g4-ear-state="pinned"]').getAttribute('display'), 'none', 'angry auto-swaps to pinned ear');
  swapR.setExpression('sad');
  assert.notEqual(earGroup2.querySelector('[data-g4-ear-state="droop"]').getAttribute('display'), 'none', 'sad auto-swaps to droop ear');
  swapR.setExpression('surprised');
  assert.notEqual(earGroup2.querySelector('[data-g4-ear-state="perked"]').getAttribute('display'), 'none', 'surprised auto-swaps to perked ear');

  // Sit & Applause hide standing hind legs & suit hind pants, show folded sit hind limbs + keep cutie-mark visible
  const subj2 = swapStage.children.find(c => c.hasAttribute('data-g4-subject'));
  swapR.setAnimation('sit', { autoPlay: false });
  swapR.setAnimTime(0);
  const hindNearWraps = subj2.children.filter(c => c.getAttribute('data-g4-bone') === 'hindLegNearUpper');
  const cutieWrap = hindNearWraps.find(c => c.querySelector('[data-g4-layer="cutie-mark"]'));
  const legAndPantWraps = hindNearWraps.filter(c => c !== cutieWrap);
  assert.ok(cutieWrap && cutieWrap.getAttribute('display') !== 'none', 'cutie-mark stays visible in sit');
  assert.ok(legAndPantWraps.length >= 2 && legAndPantWraps.every(w => w.getAttribute('display') === 'none'), 'standing hind leg + suit pants hidden in sit');
  assert.notEqual(subj2.querySelector('[data-g4-pose-limb="hindleg-near-sit"]').getAttribute('display'), 'none', 'hindleg-near-sit visible in sit');
  assert.equal(subj2.querySelector('[data-g4-pose-limb="frontleg-near-lie"]').getAttribute('display'), 'none', 'lie limbs stay hidden in sit');

  // Lie hides all 8 standing leg bone wraps (including suit sleeves/pants), shows all 4 folded lie limbs + keeps cutie-mark visible
  swapR.setAnimation('lie', { autoPlay: false });
  swapR.setAnimTime(0);
  const frontNearWraps = subj2.children.filter(c => c.getAttribute('data-g4-bone') === 'frontLegNearUpper');
  assert.ok(frontNearWraps.length >= 2 && frontNearWraps.every(w => w.getAttribute('display') === 'none'), 'standing front leg + suit sleeve hidden in lie');
  assert.notEqual(subj2.querySelector('[data-g4-pose-limb="frontleg-near-lie"]').getAttribute('display'), 'none', 'frontleg-near-lie visible in lie');
  assert.notEqual(subj2.querySelector('[data-g4-pose-limb="hindleg-near-lie"]').getAttribute('display'), 'none', 'hindleg-near-lie visible in lie');
  assert.equal(subj2.querySelector('[data-g4-pose-limb="hindleg-near-sit"]').getAttribute('display'), 'none', 'sit limbs hidden in lie');
  assert.notEqual(cutieWrap.getAttribute('display'), 'none', 'cutie-mark stays visible in lie');

  // Returning to static restores all standing legs and hides all 6 pose limbs
  swapR.setExpression('normal');
  swapR.setAnimation('static');
  assert.ok(frontNearWraps.every(w => w.getAttribute('display') !== 'none'), 'standing front legs restored on static');
  assert.ok(legAndPantWraps.every(w => w.getAttribute('display') !== 'none'), 'standing hind legs restored on static');
  assert.ok(subj2.querySelectorAll('[data-g4-pose-limb]').every(w => w.getAttribute('display') === 'none'), 'all 6 pose limbs hidden on static');

  // bat ear style hides both origWrap AND all official stateWraps (zero double-ear ghosting!)
  swapR.render(model.normalize({
    ...presetMap.get('twilight-sparkle'),
    ear: { pose: 'normal', style: 'bat' },
    blink: false
  }));
  const batEarGroup = swapStage.children.find(c => c.hasAttribute('data-g4-subject')).querySelector('[data-g4-layer="base-ear"]');
  assert.equal(batEarGroup.querySelector('[data-g4-ear-orig]').getAttribute('display'), 'none', 'bat ear hides origWrap');
  assert.ok(batEarGroup.querySelectorAll('[data-g4-ear-state]').every(n => n.getAttribute('display') === 'none'), 'bat ear hides all stateWraps');
  assert.notEqual(batEarGroup.querySelector('[data-g4-ear-style]').getAttribute('display'), 'none', 'bat ear displays styleGroup');

  // 8-frame wing-flap mounts on torso (zero wing-bone double-rotation!), swaps all 8 frames cleanly, and skips exotic wings
  swapR.render(model.normalize({ ...presetMap.get('rainbow-dash'), blink: false }));
  const rdSubj = swapStage.children.find(c => c.hasAttribute('data-g4-subject'));
  const flapWraps = rdSubj.children.filter(c => c.hasAttribute('data-g4-wing-flap'));
  assert.equal(flapWraps.length, 2, 'Rainbow Dash mounts near & back wing-flap wraps');
  assert.ok(flapWraps.every(w => w.getAttribute('data-g4-bone') === 'torso'), 'wing-flap wraps bind to torso bone (zero double-rotation)');
  const nearFlapWrap = flapWraps.find(w => w.getAttribute('data-g4-wing-flap') === 'near');
  assert.equal(nearFlapWrap.children.length, 8, 'near wing-flap mounts all 8 official DHX frames');
  swapR.setAnimation('fly', { autoPlay: false });
  const flyDur = sandbox.window.PonyChatG4RigRuntime.CLIPS.fly.duration;
  const shownFlapIdx = [];
  for (let fi = 0; fi < 8; fi++) {
    swapR.setAnimTime(((fi + 0.5) / 8) * flyDur);
    const vis = nearFlapWrap.children.filter(ch => ch.getAttribute('display') !== 'none');
    assert.equal(vis.length, 1, `fly frame ${fi} shows exactly 1 near wing-flap sprite`);
    shownFlapIdx.push(Number(vis[0].getAttribute('data-g4-wing-flap-frame')));
  }
  assert.deepEqual(shownFlapIdx, [0, 1, 2, 3, 4, 5, 6, 7], 'renderer cycles all 8 wing-flap sprites 0..7 in fly');
  assert.equal(rdSubj.querySelector('[data-g4-layer="wing"]').getAttribute('display'), 'none', 'static near wing hidden during fly');
  swapR.render(model.normalize({ ...presetMap.get('ocellus-changeling'), blink: false }));
  const ocSubj = swapStage.children.find(c => c.hasAttribute('data-g4-subject'));
  assert.equal(ocSubj.children.filter(c => c.hasAttribute('data-g4-wing-flap')).length, 0, 'exotic changeling wing uses static wing bone fallback');
  assert.notEqual(ocSubj.querySelector('[data-g4-layer="wing"]').getAttribute('display'), 'none', 'exotic changeling wing remains visible during fly');
  swapR.destroy();
  animR.destroy();

  // 8. child-colt supports filly-pegasus-wing-top + unicorn-horn-standard + universal gear and isolates hair/eye/mouth
  const coltNorm = model.normalize({
    base: 'child-colt',
    species: 'alicorn',
    headView: '3q',
    ear: { style: 'changeling', pose: 'perked' },
    parts: {
      wing: 'filly-pegasus-wing-top',
      horn: 'unicorn-horn-standard',
      hat: 'trixie-wizard-hat',
      glasses: 'conductor-glasses',
      neck: 'celestia-sun-collar',
      'mane-front': 's7-pb-mane-front'
    }
  });
  assert.equal(coltNorm.parts.wing, 'filly-pegasus-wing-top');
  assert.equal(coltNorm.parts.horn, 'unicorn-horn-standard');
  assert.equal(coltNorm.parts.hat, 'trixie-wizard-hat');
  assert.equal(coltNorm.parts['mane-front'], 's7-colt-mane-front', 'mare hair rejected on child-colt');
  assert.equal(coltNorm.ear.style, 'changeling');
  assert.equal(coltNorm.headView, '3q');
  const coltRoundTrip = model.normalize(State.decode(State.encode(coltNorm)));
  assert.equal(coltRoundTrip.base, 'child-colt');
  assert.equal(coltRoundTrip.headView, '3q');
  assert.equal(coltRoundTrip.ear.style, 'changeling');

  // 9. Color engine capture() skips <mask> and <clipPath> subtrees (100% recolor-safe W3C masks!)
  const ColorEngine = sandbox.window.PonyChatG4ColorEngine;
  const maskRoot = new StubNode('g');
  const maskEl = new StubNode('mask');
  const maskRect = new StubNode('rect');
  maskRect.setAttribute('fill', '#ffffff');
  const maskPath = new StubNode('path');
  maskPath.setAttribute('fill', '#000000');
  maskEl.append(maskRect, maskPath);
  const clipEl = new StubNode('clipPath');
  const clipPath = new StubNode('path');
  clipPath.setAttribute('fill', '#4dff4d');
  clipEl.append(clipPath);
  const artPath = new StubNode('path');
  artPath.setAttribute('fill', '#b8e0fa');
  maskRoot.append(maskEl, clipEl, artPath);
  const captured = ColorEngine.capture([maskRoot, maskEl, clipEl], { primary: ['#b8e0fa', '#ffffff', '#000000', '#4dff4d'] });
  assert.equal(captured.length, 1, 'only visible art path captured; mask & clipPath skipped');
  assert.equal(captured[0].node, artPath);
  ColorEngine.recolor(captured, { slot: 'mane-front' }, { colors: { mane: { mode: 'custom', primary: '#ff00aa' } } }, {});
  assert.equal(maskRect.getAttribute('fill'), '#ffffff', 'mask rect untouched');
  assert.equal(maskPath.getAttribute('fill'), '#000000', 'mask cutout untouched');
  assert.equal(clipPath.getAttribute('fill'), '#4dff4d', 'clipPath untouched');
  assert.equal(artPath.getAttribute('fill'), '#ff00aa', 'visible art recolored');

  // Verify bundled <mask> SVGs kept mask + maskUnits intact
  for (const key of ['trixie-mane-front', 'wb-uniform-torso', 'wb-uniform-full', 'ocellus-mane-front']) {
    assert.match(bundle[key], /<mask\b[^>]*maskUnits="userSpaceOnUse"/, `${key} preserves W3C <mask>`);
    assert.match(bundle[key], /mask="url\(#g4-/, `${key} preserves canonicalized mask reference`);
  }
});

test('g4-rig-runtime 16-bone matrix math, all 13 poses + static + 13 expressions + talk across all 9 bases, and ground contact', () => {
  const sandbox = { window: {}, Math, Number, Object, Array, JSON };
  vm.runInNewContext(read(path.join(web, 'js/g4-rig-runtime.js')), sandbox);
  const Rig = sandbox.window.PonyChatG4RigRuntime;
  assert.ok(Rig);
  assert.equal(Rig.BONE_NAMES.length, 16);
  assert.deepEqual([...Rig.CLIP_NAMES], [
    'static', 'idle', 'walk', 'trot', 'gallop', 'fly', 'hop',
    'sit', 'lie', 'boop', 'kiss', 'dance', 'dance_party', 'applause'
  ]);
  assert.deepEqual([...Rig.EXPRESSION_NAMES], [
    'normal', 'calm', 'happy', 'laugh', 'sleep', 'angry', 'sad',
    'surprised', 'sneeze', 'yawn', 'wink', 'silly_wink', 'chew'
  ]);

  // Affine matrix checks
  const id = Rig.identity();
  assert.deepEqual([...id], [1, 0, 0, 1, 0, 0]);
  assert.equal(Rig.toSvgMatrix(id), '');
  const rot90 = Rig.rotateAround(90, 10, 20);
  const [rx, ry] = Rig.applyPoint(rot90, 20, 20);
  assert.ok(Math.abs(rx - 10) < 1e-6 && Math.abs(ry - 30) < 1e-6, 'rotateAround 90° clockwise');
  const mStage = Rig.nativeToStageMatrix(Rig.translate(10, -5), [160, 150], 0.5);
  assert.ok(Math.abs(mStage[4] - 5) < 1e-6 && Math.abs(mStage[5] - (-2.5)) < 1e-6, 'nativeToStageMatrix scales translation');

  // Evaluate every clip across all 9 bases
  const activeClips = Rig.CLIP_NAMES.filter(c => c !== 'static');
  for (const [baseName, base] of Object.entries(library.bases)) {
    const staticPose = Rig.evaluatePose(base, 'static', 0.5, { talk: false });
    assert.equal(staticPose.isStatic, true);
    assert.equal(staticPose.talkPhase, 'default');
    assert.equal(staticPose.wingFlapFrame, null);
    for (const bone of Rig.BONE_NAMES) {
      assert.ok(Rig.isIdentity(staticPose.nativeMatrices[bone]), `${baseName} static ${bone} identity`);
      assert.ok(Rig.isIdentity(staticPose.stageMatrices[bone]), `${baseName} static stage ${bone} identity`);
    }

    for (const clip of activeClips) {
      for (const sampleT of [0, 0.14, 0.38, 0.62]) {
        const pose = Rig.evaluatePose(base, clip, sampleT, { talk: true, expression: 'happy' });
        assert.equal(pose.clip, clip);
        assert.equal(pose.isStatic, false);
        assert.ok(['default', 'open', 'happy'].includes(pose.talkPhase));
        assert.ok(pose.shadowOpacity >= 0.25 && pose.shadowOpacity <= 1);
        assert.ok(Math.abs(pose.earMotionOffset) <= 4.001, `${baseName}.${clip} earMotionOffset ${pose.earMotionOffset} exceeds +-4 deg`);
        const expectedMode = (clip === 'sit' || clip === 'applause') ? 'sit' : (clip === 'lie' ? 'lie' : 'stand');
        assert.equal(pose.poseLimbMode, expectedMode, `${baseName}.${clip} poseLimbMode`);
        if (expectedMode === 'sit') {
          assert.deepEqual([...pose.hiddenBones].sort(), ['hindLegFarLower', 'hindLegFarUpper', 'hindLegNearLower', 'hindLegNearUpper']);
          assert.deepEqual(Object.keys(pose.poseLimbMatrices).sort(), ['hindLegFarSit', 'hindLegNearSit']);
        } else if (expectedMode === 'lie') {
          assert.equal(pose.hiddenBones.length, 8);
          assert.deepEqual(Object.keys(pose.poseLimbMatrices).sort(), ['frontLegFarLie', 'frontLegNearLie', 'hindLegFarLie', 'hindLegNearLie']);
        } else {
          assert.equal(pose.hiddenBones.length, 0);
          assert.equal(Object.keys(pose.poseLimbMatrices).length, 0);
        }
        for (const bone of Rig.BONE_NAMES) {
          assert.ok(pose.nativeMatrices[bone].every(Number.isFinite), `${baseName}.${clip}.${bone} native finite`);
          assert.ok(pose.stageMatrices[bone].every(Number.isFinite), `${baseName}.${clip}.${bone} stage finite`);
        }
        // Ground contact audit on sit & lie & applause: lower legs never plunge > 1.5 native units below groundY
        if (clip === 'sit' || clip === 'lie' || clip === 'applause') {
          for (const [bk, bbk] of [
            ['frontLegNearLower', 'frontleg-near-lower'],
            ['frontLegFarLower', 'frontleg-far-lower'],
            ['hindLegNearLower', 'hindleg-near-lower'],
            ['hindLegFarLower', 'hindleg-far-lower']
          ]) {
            const bb = base.rig.bboxes[bbk];
            const [, wy] = Rig.applyPoint(pose.nativeMatrices[bk], (bb[0] + bb[2]) * 0.5, bb[3]);
            assert.ok(wy <= base.rig.groundY + 1.5, `${baseName}.${clip}.${bk} hoof y=${wy.toFixed(2)} > groundY=${base.rig.groundY}`);
          }
        }
      }
    }

    // Ground-parallel stance hoof invariant: Walk full stance stays dead-flat (0.0°), touch-down & toe-off stay angled
    const soleDeg = mat => Math.atan2(mat[1], mat[0]) * 180 / Math.PI;
    for (const fIdx of [0, 3, 6, 9, 12]) {
      const wp = Rig.evaluatePose(base, 'walk', fIdx / 24);
      const deg = Math.abs(soleDeg(wp.nativeMatrices.frontLegNearLower));
      assert.ok(deg < 0.05, `${baseName}: walk f=${fIdx} FLN stance sole must be flat, got ${deg.toFixed(2)}°`);
    }
    const tdDeg = soleDeg(Rig.evaluatePose(base, 'walk', 22 / 24).nativeMatrices.frontLegNearLower);
    const toDeg = soleDeg(Rig.evaluatePose(base, 'walk', 15 / 24).nativeMatrices.frontLegNearLower);
    assert.ok(tdDeg > 4 && toDeg < -6, `${baseName}: walk touch-down (${tdDeg.toFixed(1)}°) & toe-off (${toDeg.toFixed(1)}°) must stay angled`);

    // Velocity smoothness invariants: zero boop >40° snap (<=32°) and smooth walk unfold (<=22°)
    const angDiff = (a, b) => {
      let d = b - a;
      while (d > 180) d -= 360;
      while (d < -180) d += 360;
      return Math.abs(d);
    };
    const boopDur = Rig.CLIPS.boop.duration;
    let maxBoopStep = 0;
    for (let i = 0; i < 24; i++) {
      const a0 = soleDeg(Rig.evaluatePose(base, 'boop', (i / 24) * boopDur).nativeMatrices.frontLegNearLower);
      const a1 = soleDeg(Rig.evaluatePose(base, 'boop', (((i + 1) % 24) / 24) * boopDur).nativeMatrices.frontLegNearLower);
      maxBoopStep = Math.max(maxBoopStep, angDiff(a0, a1));
    }
    assert.ok(maxBoopStep <= 32, `${baseName}: boop FLN lower maxStep/24=${maxBoopStep.toFixed(2)}° must be <= 32°`);
    let maxWalkStep = 0;
    for (let i = 0; i < 24; i++) {
      const a0 = soleDeg(Rig.evaluatePose(base, 'walk', i / 24).nativeMatrices.frontLegNearLower);
      const a1 = soleDeg(Rig.evaluatePose(base, 'walk', ((i + 1) % 24) / 24).nativeMatrices.frontLegNearLower);
      maxWalkStep = Math.max(maxWalkStep, angDiff(a0, a1));
    }
    assert.ok(maxWalkStep <= 22, `${baseName}: walk FLN lower maxStep/24=${maxWalkStep.toFixed(2)}° must be <= 22°`);

    // Sit planted front hooves stay flat (0.0°) and Lie belly rests flush on groundY across all 9 bases
    const sitPose = Rig.evaluatePose(base, 'sit', 0);
    assert.ok(Math.abs(soleDeg(sitPose.nativeMatrices.frontLegNearLower)) < 0.05, `${baseName}: sit FLN sole must be flat`);
    const liePose = Rig.evaluatePose(base, 'lie', 0);
    const tbb = base.rig.bboxes.torso;
    const bellyMaxY = Math.max(
      Rig.applyPoint(liePose.nativeMatrices.torso, tbb[0], tbb[3])[1],
      Rig.applyPoint(liePose.nativeMatrices.torso, tbb[2], tbb[3])[1]
    );
    const bellyGap = (base.rig.groundY - bellyMaxY) * base.scale;
    assert.ok(bellyGap <= 3.2, `${baseName}: lie belly gap ${bellyGap.toFixed(2)}px must stay flush on ground`);

    // Fly shrinks shadow, lifts torso cleanly above ground, and cycles all 8 official DHX wingFlapFrame indices 0..7
    const flyFrames = [];
    const flyDur = Rig.CLIPS.fly.duration;
    for (let i = 0; i < 8; i++) {
      const fp = Rig.evaluatePose(base, 'fly', ((i + 0.5) / 8) * flyDur);
      assert.equal(fp.wingFlapActive, true, `${baseName}: fly frame ${i} sets wingFlapActive`);
      flyFrames.push(fp.wingFlapFrame);
    }
    assert.deepEqual(flyFrames, [0, 1, 2, 3, 4, 5, 6, 7], `${baseName}: fly cycles all 8 unique DHX wing flap frames 0..7`);
    const flyPose = Rig.evaluatePose(base, 'fly', 0.11);
    const [tpX, tpY] = base.rig.bones.torso.pivot;
    const [, liftedY] = Rig.applyPoint(flyPose.nativeMatrices.torso, tpX, tpY);
    assert.ok((liftedY - tpY) * base.scale < -10, `${baseName}: fly lifts torso pivot (${((liftedY - tpY) * base.scale).toFixed(2)}px)`);
    assert.ok(flyPose.nativeMatrices.shadow[0] > 0.5 && flyPose.nativeMatrices.shadow[0] < 0.72, `${baseName}: fly shrinks shadowX`);
    assert.ok(flyPose.shadowOpacity < 0.8, `${baseName}: fly fades shadow slightly`);
  }

  // All 13 expressions evaluate cleanly with official DHX earPose mappings
  for (const expr of Rig.EXPRESSION_NAMES) {
    const eff = Rig.evaluateExpression(expr, 0.55);
    assert.equal(eff.id, expr);
    assert.ok(typeof eff.eyeMode === 'string' && Number.isFinite(eff.headTiltOffset));
    assert.ok(Math.abs(eff.earAngleOffset) <= 4.001, `${expr} earAngleOffset ${eff.earAngleOffset} exceeds +-4 deg`);
  }
  assert.equal(Rig.evaluateExpression('angry', 0.5).earPose, 'pinned');
  assert.equal(Rig.evaluateExpression('angry', 0.5).earAngleOffset, 0);
  assert.equal(Rig.evaluateExpression('sad', 0.5).earPose, 'droop');
  assert.equal(Rig.evaluateExpression('sad', 0.5).earAngleOffset, 0);
  assert.equal(Rig.evaluateExpression('sleep', 0.5).earPose, 'droop');
  assert.equal(Rig.evaluateExpression('sleep', 0.5).earAngleOffset, 0);
  assert.equal(Rig.evaluateExpression('sneeze', 0.5).earPose, 'pinned');
  assert.equal(Rig.evaluateExpression('sneeze', 0.5).earAngleOffset, 0);
  assert.equal(Rig.evaluateExpression('surprised', 0.5).earPose, 'perked');
  assert.equal(Rig.evaluateExpression('surprised', 0.5).earAngleOffset, 0);
  assert.equal(Rig.evaluateExpression('calm', 0.5).earPose, 'relaxed');
  assert.equal(Rig.evaluateExpression('calm', 0.5).earAngleOffset, 0);
  assert.equal(Rig.evaluateExpression('yawn', 0.5).earPose, 'relaxed');
  assert.equal(Rig.evaluateExpression('yawn', 0.5).earAngleOffset, 0);
  assert.equal(Rig.evaluateExpression('sleep', 0.5).autoZzz, true);
  assert.equal(Rig.evaluateExpression('silly_wink', 0.5).mouthMood, 'blep');

  // Deterministic talk cycling hits default, open, and happy
  const phases = new Set();
  for (let i = 0; i < 30; i++) phases.add(Rig.evaluateTalkPhase(i * 0.08, true));
  assert.deepEqual([...phases].sort(), ['default', 'happy', 'open']);
});

test('g4-atlas-baker packRects bin-packer, manifest format, and Canvas2D drawPose execution', () => {
  const sandbox = {
    window: {},
    TextEncoder,
    btoa: str => Buffer.from(str, 'binary').toString('base64'),
    Math, Number, Object, Array, Map, Set, JSON, Error, String
  };
  vm.runInNewContext(read(path.join(web, 'js/g4-rig-runtime.js')), sandbox);
  vm.runInNewContext(read(path.join(web, 'js/g4-atlas-baker.js')), sandbox);
  const Baker = sandbox.window.PonyChatG4AtlasBaker;
  assert.ok(Baker);
  assert.equal(Baker.ATLAS_FORMAT, 'ponychat-g4-atlas');
  assert.equal(Baker.ATLAS_VERSION, 1);

  // 1. Pack realistic 16-bone sprite sizes into 512x512 with 2px padding
  const sampleRects = [
    { id: 'head-0', bone: 'head', plane: 100, slots: ['base-head90', 'mane-front'], sx: 50, sy: 40, w: 120, h: 135 },
    { id: 'tail-1', bone: 'tail', plane: 20, slots: ['tail'], sx: 180, sy: 130, w: 92, h: 112 },
    { id: 'torso-2', bone: 'torso', plane: 40, slots: ['rig-torso'], sx: 110, sy: 140, w: 80, h: 55 },
    { id: 'neck-3', bone: 'neck', plane: 42, slots: ['rig-neck'], sx: 95, sy: 95, w: 50, h: 95 },
    { id: 'hlnu-4', bone: 'hindLegNearUpper', plane: 43, slots: ['rig-hindleg-near-upper', 'cutie-mark'], sx: 155, sy: 145, w: 46, h: 68 },
    { id: 'hlnl-5', bone: 'hindLegNearLower', plane: 44, slots: ['rig-hindleg-near-lower'], sx: 162, sy: 195, w: 38, h: 64 },
    { id: 'flnu-6', bone: 'frontLegNearUpper', plane: 46, slots: ['rig-frontleg-near-upper'], sx: 112, sy: 165, w: 32, h: 56 },
    { id: 'flnl-7', bone: 'frontLegNearLower', plane: 47, slots: ['rig-frontleg-near-lower'], sx: 108, sy: 205, w: 36, h: 50 },
    { id: 'hlfu-8', bone: 'hindLegFarUpper', plane: 34, slots: ['rig-hindleg-far-upper'], sx: 145, sy: 142, w: 44, h: 64 },
    { id: 'hlfl-9', bone: 'hindLegFarLower', plane: 35, slots: ['rig-hindleg-far-lower'], sx: 152, sy: 192, w: 36, h: 60 },
    { id: 'flfu-10', bone: 'frontLegFarUpper', plane: 36, slots: ['rig-frontleg-far-upper'], sx: 105, sy: 160, w: 30, h: 54 },
    { id: 'flfl-11', bone: 'frontLegFarLower', plane: 37, slots: ['rig-frontleg-far-lower'], sx: 102, sy: 198, w: 34, h: 48 },
    { id: 'shadow-12', bone: 'shadow', plane: 5, slots: ['rig-shadow'], sx: 88, sy: 240, w: 142, h: 24 }
  ];
  const packed = Baker.packRects(sampleRects, 512, 2);
  assert.equal(packed.ok, true);
  assert.equal(packed.placements.length, sampleRects.length);
  assert.ok(packed.texScale > 1.0 && packed.texScale <= 2.0, `expected crisp supersampled texScale, got ${packed.texScale}`);

  // Verify bounds and pairwise non-overlap with >= 2px padding
  for (let i = 0; i < packed.placements.length; i++) {
    const a = packed.placements[i];
    assert.ok(a.x >= 2 && a.y >= 2 && a.x + a.w + 2 <= 512 && a.y + a.h + 2 <= 512, `${a.id} fits inside 512x512`);
    for (let j = i + 1; j < packed.placements.length; j++) {
      const b = packed.placements[j];
      const separated = (
        a.x + a.w + 2 <= b.x ||
        b.x + b.w + 2 <= a.x ||
        a.y + a.h + 2 <= b.y ||
        b.y + b.h + 2 <= a.y
      );
      assert.ok(separated, `packed rects ${a.id} and ${b.id} must not overlap or violate padding`);
    }
  }

  // 2. Auto-scales down cleanly when input area exceeds 512x512
  const hugeRects = Array.from({ length: 16 }, (_, idx) => ({ id: `big-${idx}`, w: 220, h: 220 }));
  const hugePacked = Baker.packRects(hugeRects, 512, 2);
  assert.equal(hugePacked.ok, true);
  assert.ok(hugePacked.texScale < 1.0, 'oversized sprite set auto-scales below 1.0 to fit 512x512');

  // 3. Manifest & Canvas2D drawPose execution
  const manifest = Baker.buildManifest(library, { base: 'mare', headView: 'side' }, packed.placements, {
    atlasSize: 512,
    padding: 2,
    texScale: packed.texScale
  });
  assert.equal(manifest.format, 'ponychat-g4-atlas');
  assert.equal(manifest.version, 1);
  assert.deepEqual([...manifest.atlasSize], [512, 512]);
  assert.deepEqual([...manifest.stageViewBox], [0, 0, 320, 320]);
  assert.ok(manifest.rig && manifest.rig.bones && manifest.rig.origin.length === 2, 'self-contained rig in manifest');
  assert.equal(manifest.layers.length, sampleRects.length);

  const ops = [];
  const mockCtx = {
    globalAlpha: 1,
    save() { ops.push(['save']); },
    restore() { ops.push(['restore']); },
    translate(x, y) { ops.push(['translate', x, y]); },
    scale(sx, sy) { ops.push(['scale', sx, sy]); },
    transform(a, b, c, d, e, f) { ops.push(['transform', a, b, c, d, e, f]); },
    drawImage(src, ax, ay, aw, ah, sx, sy, sw, sh) { ops.push(['drawImage', ax, ay, aw, ah, sx, sy, sw, sh]); }
  };
  const mockAtlas = { width: 512, height: 512 };
  const pose = Baker.drawPose(mockCtx, mockAtlas, manifest, 'fly', 0.11, { x: 40, y: 20, scale: 0.5, flipX: true });
  assert.ok(pose && pose.clip === 'fly');
  assert.equal(ops.filter(op => op[0] === 'drawImage').length, manifest.layers.length);
  assert.equal(ops.filter(op => op[0] === 'save').length, ops.filter(op => op[0] === 'restore').length);
  assert.ok(ops.some(op => op[0] === 'scale' && op[1] === -1 && op[2] === 1), 'flipX mirrors Canvas2D output');
});

test('zero UTF-8 BOM across PonyTown web text assets (.js, .cjs, .json, .svg, .html, .css)', () => {
  const exts = new Set(['.js', '.cjs', '.json', '.svg', '.html', '.css']);
  const bomFiles = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
        walk(full);
      } else if (exts.has(path.extname(entry.name).toLowerCase())) {
        const fd = fs.openSync(full, 'r');
        const buf = Buffer.alloc(3);
        const bytes = fs.readSync(fd, buf, 0, 3, 0);
        fs.closeSync(fd);
        if (bytes === 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
          bomFiles.push(path.relative(web, full));
        }
      }
    }
  }
  walk(web);
  assert.deepEqual(bomFiles, [], `Found UTF-8 BOM in: ${bomFiles.join(', ')}`);
});
