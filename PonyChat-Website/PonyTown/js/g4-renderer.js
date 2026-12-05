(function () {
  'use strict';

  const svgNS = 'http://www.w3.org/2000/svg';
  const xlinkNS = 'http://www.w3.org/1999/xlink';
  const colors = window.PonyChatG4ColorEngine;
  const localReference = /^url\(\s*(['"]?)#([a-z0-9_.:-]+)\1\s*\)$/i;
  const fragment = /^#([a-z0-9_.:-]+)$/i;
  const idPattern = /^[a-z0-9_.:-]+$/i;
  const pngData = /^data:image\/png;base64,iVBORw0KGgo[a-z0-9+/]*={0,2}$/i;
  const markSize = 42;
  const maxMarkBytes = 2 * 1024 * 1024;
  const closedEyeIds = new Set(['s7-eye-pear-happy', 's7t-eye-pbt-happy', 's7t-eye-bmt-happy']);

  const rigSlotDefs = [
    { slot: 'rig-shadow', key: 'shadow', bone: 'shadow', plane: 5, isShadow: true },
    { slot: 'rig-hindleg-far-upper', key: 'hindleg-far-upper', bone: 'hindLegFarUpper', plane: 34, isShadow: false },
    { slot: 'rig-hindleg-far-lower', key: 'hindleg-far-lower', bone: 'hindLegFarLower', plane: 35, isShadow: false },
    { slot: 'rig-frontleg-far-upper', key: 'frontleg-far-upper', bone: 'frontLegFarUpper', plane: 36, isShadow: false },
    { slot: 'rig-frontleg-far-lower', key: 'frontleg-far-lower', bone: 'frontLegFarLower', plane: 37, isShadow: false },
    { slot: 'rig-torso', key: 'torso', bone: 'torso', plane: 40, isShadow: false },
    { slot: 'rig-neck', key: 'neck', bone: 'neck', plane: 42, isShadow: false },
    { slot: 'rig-hindleg-near-upper', key: 'hindleg-near-upper', bone: 'hindLegNearUpper', plane: 43, isShadow: false },
    { slot: 'rig-hindleg-near-lower', key: 'hindleg-near-lower', bone: 'hindLegNearLower', plane: 44, isShadow: false },
    { slot: 'rig-frontleg-near-upper', key: 'frontleg-near-upper', bone: 'frontLegNearUpper', plane: 46, isShadow: false },
    { slot: 'rig-frontleg-near-lower', key: 'frontleg-near-lower', bone: 'frontLegNearLower', plane: 47, isShadow: false }
  ];
  const rigSlotMap = new Map(rigSlotDefs.map(def => [def.slot, def]));

  const poseLimbDefs = [
    { key: 'hindleg-far-sit', bone: 'hindLegFarSit', plane: 34.5, mode: 'sit' },
    { key: 'hindleg-far-lie', bone: 'hindLegFarLie', plane: 34.5, mode: 'lie' },
    { key: 'frontleg-far-lie', bone: 'frontLegFarLie', plane: 36.5, mode: 'lie' },
    { key: 'hindleg-near-sit', bone: 'hindLegNearSit', plane: 43.0, mode: 'sit' },
    { key: 'hindleg-near-lie', bone: 'hindLegNearLie', plane: 43.0, mode: 'lie' },
    { key: 'frontleg-near-lie', bone: 'frontLegNearLie', plane: 46.0, mode: 'lie' }
  ];
  const officialEarStates = ['perked', 'relaxed', 'droop', 'pinned'];

  const featheredFlapWingIds = new Set([
    'pegasus-wing-dynamic-top',
    'pegasus-wing-soft-top',
    'filly-pegasus-wing-top',
    'derpy-pegasus-wing',
    'young-luna-feather-wing',
    'celestia-royal-wing-near',
    'pegasus-wing-left',
    'alicorn-wing-royal',
    'fluttershy-wing'
  ]);

  // 100% Official DHX 90° mouths across ALL 9 bases (zero procedural ovals, zero disappearing muzzles!)
  const sideTalkMouths = {
    mare: {
      open: 's7-mouth-surprised',
      happy: 's7-mouth-laugh',
      grin: 's7-mouth-grin',
      pout: 's7-mouth-pout',
      blep: 's7-mouth-blep',
      'sad-open': 's7-mouth-pout'
    },
    stallion: {
      open: 's7-mouth-stallion-open',
      happy: 's7-mouth-stallion-laugh',
      grin: 's7-mouth-stallion-grin',
      pout: 's7-mouth-stallion-pout',
      blep: 's7-mouth-stallion-blep',
      'sad-open': 's7-mouth-stallion-sad-open'
    },
    draft: {
      open: 's7-mouth-draft-open',
      happy: 's7-mouth-draft-laugh',
      grin: 's7-mouth-draft-grin',
      pout: 's7-mouth-draft-pout',
      blep: 's7-mouth-draft-blep',
      'sad-open': 's7-mouth-draft-sad-open'
    },
    filly: {
      open: 's7-mouth-filly-open',
      happy: 's7-mouth-filly-laugh',
      grin: 's7-mouth-filly-grin',
      pout: 's7-mouth-filly-pout',
      blep: 's7-mouth-filly-blep',
      'sad-open': 's7-mouth-filly-sad-open'
    },
    'child-colt': {
      open: 's7-mouth-colt-open',
      happy: 's7-mouth-colt-laugh',
      grin: 's7-mouth-colt-grin',
      pout: 's7-mouth-colt-pout',
      blep: 's7-mouth-colt-blep',
      'sad-open': 's7-mouth-colt-pout'
    },
    'teen-mare': {
      open: 's7t-mouth-pbt-4',
      happy: 's7t-mouth-pbt-18',
      grin: 's7t-mouth-pbt-18',
      pout: 's7t-mouth-pbt-25',
      blep: 's7t-mouth-pbt-33',
      'sad-open': 's7t-mouth-pbt-25'
    },
    'teen-stallion': {
      open: 's7t-mouth-bmt-41',
      happy: 's7t-mouth-bmt-58',
      grin: 's7t-mouth-bmt-14',
      pout: 's7t-mouth-bmt-0',
      blep: 's7t-mouth-bmt-20',
      'sad-open': 's7t-mouth-bmt-41'
    },
    'baby-pear': {
      open: 's7b-mouth-pear-5',
      happy: 's7b-mouth-pear-19',
      grin: 's7b-mouth-pear-19',
      pout: 's7b-mouth-pear-12',
      blep: 's7b-mouth-pear-23',
      'sad-open': 's7b-mouth-pear-12'
    },
    'baby-mac': {
      open: 's7b-mouth-pear-5',
      happy: 's7b-mouth-pear-19',
      grin: 's7b-mouth-pear-19',
      pout: 's7b-mouth-pear-12',
      blep: 's7b-mouth-pear-23',
      'sad-open': 's7b-mouth-pear-12'
    }
  };

  const VALID_OVERLAYS = new Set(['blush', 'tears', 'cry', 'hearts', 'sleepZzz']);
  const ANIMATED_OVERLAYS = new Set(['tears', 'cry', 'hearts', 'sleepZzz']);
  const ANIMATED_EXPRESSIONS = new Set(['laugh', 'sleep', 'sneeze', 'yawn', 'chew']);

  const earPoseTable = {
    perked: { angle: -10, dx: 0, dy: -1 },
    normal: { angle: 0, dx: 0, dy: 0 },
    relaxed: { angle: 18, dx: 0.4, dy: 1.2 },
    droop: { angle: 46, dx: 0.8, dy: 3.0 },
    pinned: { angle: 66, dx: 1.0, dy: 4.4 }
  };
  const earFlickFrames = [
    { delay: 0, angle: 22 },
    { delay: 65, angle: -10 },
    { delay: 130, angle: 14 },
    { delay: 195, angle: -5 },
    { delay: 255, angle: 0 }
  ];
  const hexColor = value => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value.toLowerCase() : null;
  const referenceAttributes = new Set(['fill', 'stroke', 'clip-path', 'mask', 'marker-start',
    'marker-mid', 'marker-end', 'filter']);
  const safeElements = new Set(('svg g defs symbol use title desc path rect circle ellipse line polygon ' +
    'polyline text tspan clipPath mask pattern marker linearGradient radialGradient stop').split(' '));
  const presentation = new Set(('fill fill-opacity fill-rule stroke stroke-opacity stroke-width stroke-linecap ' +
    'stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset clip-path clip-rule mask opacity ' +
    'visibility display color stop-color stop-opacity font-family font-size font-style font-weight ' +
    'text-anchor dominant-baseline vector-effect paint-order marker-start marker-mid marker-end').split(' '));
  const geometry = new Set(('x y x1 y1 x2 y2 cx cy r rx ry fx fy fr dx dy rotate width height ' +
    'd points transform gradientTransform gradientUnits spreadMethod offset viewBox preserveAspectRatio ' +
    'clipPathUnits maskUnits maskContentUnits patternUnits patternContentUnits patternTransform ' +
    'markerUnits markerHeight markerWidth refX refY orient').split(' '));
  let nextMount = 0;

  function element(name, attributes = {}) {
    const svg = document.createElementNS(svgNS, name);
    for (const [attribute, value] of Object.entries(attributes)) svg.setAttribute(attribute, value);
    return svg;
  }

  function parseSvg(source) {
    const documentSvg = new DOMParser().parseFromString(source, 'image/svg+xml');
    const root = documentSvg.documentElement;
    if (documentSvg.doctype || root.localName !== 'svg' || root.namespaceURI !== svgNS ||
        root.querySelector('parsererror')) {
      throw new Error('Invalid SVG');
    }
    return root;
  }

  function viewBoxOf(node) {
    const value = node.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
    if (value?.length === 4 && value.every(Number.isFinite) && value[2] > 0 && value[3] > 0) return value;
    function dimension(name) {
      const match = /^(\d+(?:\.\d+)?|\.\d+)(?:px)?$/i.exec(node.getAttribute(name) || '');
      return match && Number(match[1]);
    }
    const width = dimension('width');
    const height = dimension('height');
    if (width > 0 && height > 0) return [0, 0, width, height];
    throw new Error('SVG cutie mark needs a positive viewBox or dimensions');
  }

  function styleDeclarations(node) {
    return (node.getAttribute('style') || '').split(';').map(declaration => {
      const separator = declaration.indexOf(':');
      return [declaration.slice(0, separator).trim(), declaration.slice(separator + 1).trim()];
    });
  }

  function allowedMarkValue(value) {
    return value && !/[\\<>@]/.test(value) && (!/\burl\b/i.test(value) || localReference.test(value));
  }

  function safeMarkNode(source, depth) {
    if (depth > 80) throw new Error('SVG cutie mark has too many nested layers');
    if (source.namespaceURI !== svgNS || !safeElements.has(source.localName)) return null;
    const node = element(source.localName);
    for (const attribute of source.attributes) {
      const name = attribute.localName;
      const value = attribute.value.trim();
      if (name === 'href' && fragment.test(value)) node.setAttribute('href', value);
      if (attribute.namespaceURI) continue;
      if ((name === 'id' && idPattern.test(value)) ||
          ((presentation.has(name) || geometry.has(name)) && allowedMarkValue(value))) {
        node.setAttribute(name, value);
      }
    }
    for (const [name, value] of styleDeclarations(source)) {
      if (presentation.has(name) && allowedMarkValue(value)) node.setAttribute(name, value);
    }
    for (const child of source.childNodes) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const safe = safeMarkNode(child, depth + 1);
        if (safe) node.append(safe);
      }
      if (child.nodeType === Node.TEXT_NODE && ['text', 'tspan', 'title', 'desc'].includes(source.localName)) {
        node.append(document.createTextNode(child.nodeValue));
      }
    }
    return node;
  }

  function sanitizeMark(source) {
    if (typeof source !== 'string' || !source.length || source.length > maxMarkBytes ||
        /<!doctype|<!entity/i.test(source)) {
      throw new Error('Invalid SVG cutie mark');
    }
    const svg = parseSvg(source);
    if (svg.querySelectorAll('*').length > 5000) throw new Error('SVG cutie mark has too many elements');
    const clean = safeMarkNode(svg, 0);
    const ids = [...clean.querySelectorAll('[id]')].map(node => node.id);
    if (clean.id) ids.push(clean.id);
    if (new Set(ids).size !== ids.length) throw new Error('SVG cutie mark has duplicate ids');
    assertAcyclicReferences(clean);
    if (!clean.querySelector('path, rect, circle, ellipse, line, polygon, polyline, text, use')) {
      throw new Error('SVG cutie mark has no supported shapes');
    }
    clean.setAttribute('viewBox', viewBoxOf(svg).join(' '));
    clean.removeAttribute('width');
    clean.removeAttribute('height');
    return new XMLSerializer().serializeToString(clean);
  }

  function assertAcyclicReferences(root) {
    const nodes = new Map([...root.querySelectorAll('[id]')].map(node => [node.id, node]));
    if (root.id) nodes.set(root.id, root);
    const visiting = new Set();
    const expandedSize = new Map();

    function size(node) {
      if (expandedSize.has(node)) return expandedSize.get(node);
      if (visiting.has(node)) throw new Error('SVG cutie mark has circular references');
      visiting.add(node);
      let total = 1;
      for (const child of node.children) total += size(child);
      for (const attribute of ['href', ...referenceAttributes]) {
        const value = node.getAttribute(attribute);
        const id = attribute === 'href' ? fragment.exec(value)?.[1] : localReference.exec(value)?.[2];
        if (nodes.has(id)) total += size(nodes.get(id));
      }
      if (total > 20000) throw new Error('SVG cutie mark expands to too many elements');
      visiting.delete(node);
      expandedSize.set(node, total);
      return total;
    }

    size(root);
  }

  function builtSvg(source) {
    const root = parseSvg(source);
    for (const node of [root, ...root.querySelectorAll('*')]) {
      if (node.namespaceURI !== svgNS || !safeElements.has(node.localName)) throw new Error('Unsafe bundle element');
      for (const attribute of [...node.attributes]) {
        const name = attribute.localName;
        const value = attribute.value;
        if (/^on/i.test(name) || (name === 'href' && !fragment.test(value)) ||
            (/\burl\b/i.test(value) && name !== 'style' && !localReference.test(value))) {
          throw new Error('Unsafe bundle attribute');
        }
      }
      for (const [name, value] of styleDeclarations(node)) {
        if (presentation.has(name) && allowedMarkValue(value)) node.setAttribute(name, value);
      }
      node.removeAttribute('style');
    }
    return root;
  }

  function imported(root) {
    const clone = document.importNode(root, true);
    const nodes = [clone, ...clone.querySelectorAll('*')];
    const prefix = 'g4-mount-' + ++nextMount + '-';
    const ids = new Map();
    for (const node of nodes) {
      const id = node.getAttribute('id');
      if (!id) continue;
      ids.set(id, prefix + ids.size);
      node.setAttribute(id ? 'id' : 'id', ids.get(id));
    }
    for (const node of nodes) {
      for (const attribute of referenceAttributes) {
        const link = localReference.exec(node.getAttribute(attribute));
        if (!link) continue;
        const id = ids.get(link[2]);
        if (id) node.setAttribute(attribute, 'url(#' + id + ')');
        else node.removeAttribute(attribute);
      }
      const href = node.getAttribute('href') || node.getAttributeNS(xlinkNS, 'href');
      if (href !== null) {
        const id = ids.get(fragment.exec(href)?.[1]);
        node.removeAttributeNS(xlinkNS, 'href');
        if (id) node.setAttribute('href', '#' + id);
        else node.removeAttribute('href');
      }
    }
    return clone;
  }

  function putArtwork(svg, group, defs) {
    const art = element('g');
    for (const attribute of [...svg.attributes]) {
      if (presentation.has(attribute.name) || attribute.name === 'transform' || attribute.name === 'id') {
        art.setAttribute(attribute.name, attribute.value);
      }
    }
    const roots = [art];
    for (const child of [...svg.children]) {
      if (child.localName === 'defs' && !child.hasAttribute('id')) {
        roots.push(...child.children);
        defs.append(...child.children);
      } else {
        art.append(child);
      }
    }
    group.append(art);
    return roots;
  }

  function bounded(value, fallback, min, max) {
    return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  }

  function resolveMouthMood(mouthId) {
    if (!mouthId || typeof mouthId !== 'string') return 'default';
    if (/(?:pout|calm|-pear-12|-pbt-25)$/i.test(mouthId)) return 'pout';
    if (/(?:laugh|grin|smirk|-pear-19|-pbt-18|-bmt-14|-bmt-24|-bmt-54|-bmt-58)$/i.test(mouthId)) return 'happy';
    if (/(?:open|blep|surprised|-pear-5|-pear-23|-pbt-4|-pbt-33|-bmt-20|-bmt-41|-bmt-45)$/i.test(mouthId)) return 'open';
    return 'default';
  }

  function isFrecklesMark(partId) {
    return typeof partId === 'string' && /(?:freckles)/i.test(partId);
  }

  function resolvePieceVariant(piece, is3q) {
    if (!piece) return null;
    if (!is3q || !piece.variant3q) {
      return { ...piece, bundleKey: piece.id, isVariant3q: false, nativeSpace: false };
    }
    const v3 = piece.variant3q;
    const lo = Object.hasOwn(v3, 'layerOverride')
      ? (v3.layerOverride === 'default' || v3.layerOverride === null ? undefined : v3.layerOverride)
      : piece.layerOverride;
    return {
      ...piece,
      bundleKey: v3.bundleKey || (piece.id + '-v3q'),
      viewBox: v3.viewBox || piece.viewBox,
      anchor: v3.anchor || piece.anchor,
      targetWidth: v3.targetWidth ?? piece.targetWidth,
      baseOffsets: v3.baseOffsets || piece.baseOffsets,
      colorSlots: v3.colorSlots || piece.colorSlots,
      layerOverride: lo,
      hornAboveHat: Object.hasOwn(v3, 'hornAboveHat') ? v3.hornAboveHat : piece.hornAboveHat,
      nativeSpace: Boolean(v3.nativeSpace),
      isVariant3q: true
    };
  }

  function partPlacement(base, baseName, piece, offsets, is3q = false) {
    const [targetX, targetY] = base.anchors[piece.slot] || base.anchors['mane-back'];
    let dx = 0;
    let dy = 0;
    let extraScale = 1;
    let rotateDeg = 0;
    if (piece.baseOffsets && Object.hasOwn(piece.baseOffsets, baseName)) {
      [dx, dy, extraScale, rotateDeg = 0] = piece.baseOffsets[baseName];
    } else if (piece.baseTypes?.includes(baseName)) {
      // Native part on its own body: exact 1:1 placement from the original rig.
    } else if (Number.isFinite(base.partScale) && base.partScale !== 1) {
      extraScale = piece.slot === 'cutie-mark' ? (base.cutieScale ?? Math.min(1, base.partScale)) : base.partScale;
    }
    if (is3q && !piece.isVariant3q && base.head3q?.sideFallbackNudge) {
      const nudgeTable = base.head3q.sideFallbackNudge;
      const key = piece.slot.startsWith('mane-') ? 'mane' : piece.slot;
      const nudge = nudgeTable[key];
      if (Array.isArray(nudge)) {
        dx += nudge[0] || 0;
        dy += nudge[1] || 0;
        if (Number.isFinite(nudge[2]) && nudge[2] > 0) extraScale *= nudge[2];
      }
    }
    const x = targetX + dx + bounded(offsets?.x, 0, -100, 100);
    const y = targetY + dy + bounded(offsets?.y, 0, -100, 100);
    const scale = piece.targetWidth / piece.viewBox[2] * extraScale * bounded(offsets?.scale, 1, 0.1, 4);
    const rot = Number.isFinite(rotateDeg) ? rotateDeg : 0;
    return [x, y, scale, rot];
  }

  function partTransform(base, baseName, piece, offsets, is3q = false) {
    if (is3q && piece.nativeSpace) {
      const ox = base.origin[0] + bounded(offsets?.x, 0, -100, 100);
      const oy = base.origin[1] + bounded(offsets?.y, 0, -100, 100);
      const sc = base.scale * bounded(offsets?.scale, 1, 0.1, 4);
      return `translate(${ox} ${oy}) scale(${sc})`;
    }
    const [anchorX, anchorY] = piece.anchor;
    const [x, y, scale, rot] = partPlacement(base, baseName, piece, offsets, is3q);
    const rotate = Math.abs(rot) > 0.001 ? ` rotate(${rot})` : '';
    return `translate(${x} ${y})${rotate} scale(${scale}) translate(${-anchorX} ${-anchorY})`;
  }

  function squareViewBox(base, stageBox, facing, headwearTop) {
    const [eyeX, eyeY] = base.anchors.eye;
    const [hornX, hornY] = base.anchors.horn;
    const size = Math.max(114, (eyeY - hornY) * 2.9);
    const [x, y, width, height] = base.avatarViewBox || [
      Math.min(eyeX - size * 0.48, hornX - size * 0.23),
      eyeY - size * 0.58,
      size,
      size
    ];
    const axis = 2 * stageBox[0] + stageBox[2];
    const extension = Math.max(0, y + 12 - headwearTop);
    const left = x - extension / 2;
    const fittedWidth = width + extension;
    return [facing === 'right' ? axis - left - fittedWidth : left, y - extension, fittedWidth, height + extension];
  }

  function heartPath(cx, cy, s) {
    const f = n => Number(n.toFixed(2));
    return `M${f(cx)} ${f(cy + 0.78 * s)}` +
      `C${f(cx - 0.18 * s)} ${f(cy + 0.58 * s)} ${f(cx - 0.98 * s)} ${f(cy + 0.12 * s)} ${f(cx - 0.95 * s)} ${f(cy - 0.36 * s)}` +
      `C${f(cx - 0.92 * s)} ${f(cy - 0.82 * s)} ${f(cx - 0.34 * s)} ${f(cy - 0.94 * s)} ${f(cx)} ${f(cy - 0.46 * s)}` +
      `C${f(cx + 0.34 * s)} ${f(cy - 0.94 * s)} ${f(cx + 0.92 * s)} ${f(cy - 0.82 * s)} ${f(cx + 0.95 * s)} ${f(cy - 0.36 * s)}` +
      `C${f(cx + 0.98 * s)} ${f(cy + 0.12 * s)} ${f(cx + 0.18 * s)} ${f(cy + 0.58 * s)} ${f(cx)} ${f(cy + 0.78 * s)}Z`;
  }

  function star5Path(cx, cy, outerR, innerR) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`);
    }
    return 'M' + pts[0] + 'L' + pts.slice(1).join('L') + 'Z';
  }

  function sparkle4Path(cx, cy, r) {
    const k = r * 0.2;
    const f = n => Number(n.toFixed(2));
    return `M${f(cx)} ${f(cy - r)}Q${f(cx + k)} ${f(cy - k)} ${f(cx + r)} ${f(cy)}` +
      `Q${f(cx + k)} ${f(cy + k)} ${f(cx)} ${f(cy + r)}` +
      `Q${f(cx - k)} ${f(cy + k)} ${f(cx - r)} ${f(cy)}` +
      `Q${f(cx - k)} ${f(cy - k)} ${f(cx)} ${f(cy - r)}Z`;
  }

  function zGlyphPath(cx, cy, s) {
    const f = n => Number(n.toFixed(2));
    const hw = s * 0.52;
    const hh = s * 0.62;
    return `M${f(cx - hw)} ${f(cy - hh)}L${f(cx + hw)} ${f(cy - hh)}L${f(cx - hw)} ${f(cy + hh)}L${f(cx + hw)} ${f(cy + hh)}`;
  }

  function buildCustomPupil(shape, pw, ph, isBabyEye, fill) {
    const rx = pw * (isBabyEye ? 0.38 : 0.46);
    const ry = ph * (isBabyEye ? 0.38 : 0.46);
    if (shape === 'round') {
      const r = Math.min(pw * 0.48, ph * 0.46, (pw + ph) * (isBabyEye ? 0.21 : 0.235));
      return [element('ellipse', { cx: 0, cy: 0, rx: (r * 0.96).toFixed(2), ry: (r * 1.02).toFixed(2), fill })];
    }
    if (shape === 'slit') {
      const w = Math.max(2.2, rx * 0.56);
      const h = ry * 1.04;
      const d = `M0 ${(-h).toFixed(2)}Q${w.toFixed(2)} 0 0 ${h.toFixed(2)}Q${(-w).toFixed(2)} 0 0 ${(-h).toFixed(2)}Z`;
      return [element('path', { d, fill })];
    }
    if (shape === 'heart') {
      const s = Math.min(pw, ph) * (isBabyEye ? 0.44 : 0.56);
      return [element('path', { d: heartPath(0, 0, s), fill })];
    }
    if (shape === 'star') {
      const outer = Math.min(pw, ph) * (isBabyEye ? 0.46 : 0.57);
      return [element('path', { d: star5Path(0, 0, outer, outer * 0.45), fill })];
    }
    if (shape === 'ring') {
      const sw = Math.max(2.1, Math.min(rx, ry) * 0.34);
      const rrx = Math.max(2.5, rx * 0.78);
      const rry = Math.max(2.5, ry * 0.78);
      return [element('ellipse', {
        cx: 0, cy: 0,
        rx: rrx.toFixed(2), ry: rry.toFixed(2),
        fill: 'none', stroke: fill, 'stroke-width': sw.toFixed(2)
      })];
    }
    return [];
  }

  function buildCustomHighlight(style, hw, hh, isBabyEye, color) {
    const unit = isBabyEye ? Math.max(hw, hh) * 0.54 : Math.min(hw, hh) * 0.36;
    const mx = isBabyEye ? 0 : hw * 0.14;
    const my = isBabyEye ? 0 : -hh * 0.20;
    const sx = isBabyEye ? -unit * 1.4 : -hw * 0.24;
    const sy = isBabyEye ? unit * 1.95 : hh * 0.34;
    if (style === 'classic') {
      const main = element('ellipse', {
        cx: mx.toFixed(2), cy: my.toFixed(2),
        rx: (unit * (isBabyEye ? 0.92 : 0.74)).toFixed(2),
        ry: (unit * (isBabyEye ? 0.92 : 1.12)).toFixed(2),
        transform: isBabyEye ? '' : `rotate(-12 ${mx.toFixed(2)} ${my.toFixed(2)})`,
        fill: color
      });
      if (isBabyEye) main.removeAttribute('transform');
      const sub = element('circle', { cx: sx.toFixed(2), cy: sy.toFixed(2), r: (unit * 0.35).toFixed(2), fill: color });
      return [main, sub];
    }
    if (style === 'sparkle') {
      return [
        element('path', { d: sparkle4Path(mx, my, unit * 1.38), fill: color }),
        element('path', { d: sparkle4Path(sx, sy, unit * 0.64), fill: color })
      ];
    }
    if (style === 'heart') {
      return [
        element('path', {
          d: heartPath(mx, my, unit * 0.95),
          transform: `rotate(-10 ${mx.toFixed(2)} ${my.toFixed(2)})`,
          fill: color
        }),
        element('circle', { cx: sx.toFixed(2), cy: sy.toFixed(2), r: (unit * 0.32).toFixed(2), fill: color })
      ];
    }
    if (style === 'triple') {
      const midX = isBabyEye ? -unit * 1.2 : -hw * 0.15;
      const midY = isBabyEye ? unit * 1.05 : hh * 0.08;
      const lowX = isBabyEye ? -unit * 0.32 : -hw * 0.28;
      const lowY = isBabyEye ? unit * 2.15 : hh * 0.38;
      return [
        element('circle', { cx: mx.toFixed(2), cy: my.toFixed(2), r: (unit * 0.82).toFixed(2), fill: color }),
        element('circle', { cx: midX.toFixed(2), cy: midY.toFixed(2), r: (unit * 0.44).toFixed(2), fill: color }),
        element('circle', { cx: lowX.toFixed(2), cy: lowY.toFixed(2), r: (unit * 0.28).toFixed(2), fill: color })
      ];
    }
    return [];
  }

  function buildEarStyleNodes(style, earViewBox, coat) {
    if (!earViewBox || (style !== 'fluffy' && style !== 'bat')) return [];
    const [ex, ey, ew, eh] = earViewBox;
    const x = f => Number((ex + ew * f).toFixed(2));
    const y = f => Number((ey + eh * f).toFixed(2));
    const sw = Number((ew * 0.068).toFixed(2));
    if (style === 'fluffy') {
      const innerFill = `M${x(0.24)} ${y(0.64)}Q${x(0.36)} ${y(0.50)} ${x(0.53)} ${y(0.49)}` +
        `Q${x(0.43)} ${y(0.56)} ${x(0.45)} ${y(0.59)}Q${x(0.55)} ${y(0.57)} ${x(0.58)} ${y(0.62)}` +
        `Q${x(0.47)} ${y(0.67)} ${x(0.52)} ${y(0.73)}Q${x(0.40)} ${y(0.79)} ${x(0.26)} ${y(0.75)}Z`;
      const innerEdge = `M${x(0.28)} ${y(0.59)}Q${x(0.39)} ${y(0.50)} ${x(0.53)} ${y(0.49)}` +
        `Q${x(0.43)} ${y(0.56)} ${x(0.45)} ${y(0.59)}Q${x(0.55)} ${y(0.57)} ${x(0.58)} ${y(0.62)}` +
        `Q${x(0.47)} ${y(0.67)} ${x(0.52)} ${y(0.73)}`;
      const outerFill = `M${x(0.74)} ${y(0.36)}Q${x(0.84)} ${y(0.38)} ${x(0.86)} ${y(0.40)}` +
        `Q${x(1.01)} ${y(0.45)} ${x(0.88)} ${y(0.52)}Q${x(0.99)} ${y(0.59)} ${x(0.82)} ${y(0.66)}` +
        `Q${x(0.76)} ${y(0.68)} ${x(0.72)} ${y(0.60)}Q${x(0.71)} ${y(0.48)} ${x(0.74)} ${y(0.36)}Z`;
      const outerEdge = `M${x(0.85)} ${y(0.40)}Q${x(1.01)} ${y(0.45)} ${x(0.88)} ${y(0.52)}` +
        `Q${x(0.99)} ${y(0.59)} ${x(0.81)} ${y(0.67)}`;
      return [
        element('path', { d: outerFill, fill: coat.coat }),
        element('path', {
          d: outerEdge, fill: 'none', stroke: coat.coatOutline,
          'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
        }),
        element('path', { d: innerFill, fill: coat.coat }),
        element('path', {
          d: innerEdge, fill: 'none', stroke: coat.coatOutline,
          'stroke-width': Number((ew * 0.056).toFixed(2)), 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
        })
      ];
    }
    if (style === 'bat') {
      const batFill = `M${x(0.32)} ${y(0.28)}Q${x(0.46)} ${y(0.06)} ${x(0.64)} ${y(-0.04)}` +
        `Q${x(0.76)} ${y(0.10)} ${x(0.81)} ${y(0.22)}Q${x(0.98)} ${y(0.26)} ${x(0.87)} ${y(0.38)}` +
        `Q${x(1.00)} ${y(0.48)} ${x(0.84)} ${y(0.57)}Q${x(0.82)} ${y(0.68)} ${x(0.71)} ${y(0.78)}` +
        `Q${x(0.55)} ${y(0.77)} ${x(0.42)} ${y(0.66)}Q${x(0.33)} ${y(0.48)} ${x(0.32)} ${y(0.28)}Z`;
      const batStroke = `M${x(0.33)} ${y(0.27)}Q${x(0.47)} ${y(0.06)} ${x(0.64)} ${y(-0.04)}` +
        `Q${x(0.76)} ${y(0.10)} ${x(0.81)} ${y(0.22)}Q${x(0.98)} ${y(0.26)} ${x(0.87)} ${y(0.38)}` +
        `Q${x(1.00)} ${y(0.48)} ${x(0.84)} ${y(0.57)}Q${x(0.81)} ${y(0.68)} ${x(0.71)} ${y(0.77)}`;
      const fold = `M${x(0.63)} ${y(0.22)}Q${x(0.64)} ${y(0.46)} ${x(0.50)} ${y(0.68)}`;
      const ridge1 = `M${x(0.43)} ${y(0.35)}Q${x(0.53)} ${y(0.32)} ${x(0.62)} ${y(0.36)}`;
      const ridge2 = `M${x(0.39)} ${y(0.48)}Q${x(0.50)} ${y(0.45)} ${x(0.60)} ${y(0.49)}`;
      const ridge3 = `M${x(0.38)} ${y(0.60)}Q${x(0.47)} ${y(0.58)} ${x(0.55)} ${y(0.61)}`;
      const ridgeSw = Number((ew * 0.052).toFixed(2));
      return [
        element('path', { d: batFill, fill: coat.coat }),
        element('path', {
          d: batStroke, fill: 'none', stroke: coat.coatOutline,
          'stroke-width': Number((ew * 0.072).toFixed(2)), 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
        }),
        element('path', {
          d: fold + ridge1 + ridge2 + ridge3, fill: 'none', stroke: coat.coatOutline,
          'stroke-width': ridgeSw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
        })
      ];
    }
    return [];
  }

  function create(stage, library, bundle, sharedCache) {
    if (library?.version !== 2 || library.facing !== 'left' || !Array.isArray(library.parts) ||
        !library.bases?.[library.defaultBase] || !bundle || !colors) {
      throw new Error('Unsupported G4 library format');
    }
    const partById = new Map(library.parts.map(piece => [piece.id, piece]));
    const svgCache = sharedCache || new Map();
    const stageBox = library.viewBox;
    const axis = 2 * stageBox[0] + stageBox[2];
    let structure = '';
    let previousMarkData;
    let previousMarkKind;
    let layers = [];
    let subject;
    let guideGroup;
    let eyeSlots = [];
    let eyeClosedIsFallback = false;
    let canBlinkEye = true;
    let forceEyesClosed = false;
    let blink = false;
    let eyeRigs = [];
    let earRigs = [];
    let currentIs3q = false;
    let currentDefs = null;
    let earFlickAngle = 0;
    let poseEarAngleOffset = 0;
    let poseExprEarPose = null;
    let earFlickTimers = [];
    let lastState = null;
    let lastBase = null;
    let lastBaseName = null;
    let lastCoat = null;
    let boneGroups = new Map();
    let poseLimbWraps = new Map();
    let cutieMarkWrap = null;
    let mouthRig = null;
    let wingFlapRig = null;
    let vfxNodes = null;
    let hornMountMeta = null;

    let animClip = 'static';
    let animTalk = false;
    let animTime = 0;
    let animRafId = null;
    let animLastTs = null;
    let animPaused = false;
    let currentMouthKey = 'default';
    let currentWingFlapFrame = null;

    // Optional imperative overrides (clear automatically when render() receives updated state fields)
    let overrideExpression;
    let overrideOverlays;
    let overrideMagicGlow;
    let overrideMagicColor;
    let overrideEthereal;
    let prevStateExpr;
    let prevStateOverlaysKey;
    let prevStateMagicGlow;
    let prevStateMagicColor;
    let prevStateEthereal;

    // One-shot triggerBoop() state
    let boopReturnClip = null;
    let boopElapsed = 0;

    function getRigRuntime() {
      return window.PonyChatG4RigRuntime || null;
    }

    function effectiveExpression() {
      if (overrideExpression !== undefined) return overrideExpression;
      return lastState?.expression || 'normal';
    }

    function effectiveOverlays() {
      if (overrideOverlays !== undefined) return overrideOverlays;
      return Array.isArray(lastState?.overlays) ? lastState.overlays : [];
    }

    function effectiveMagicGlow() {
      if (overrideMagicGlow !== undefined) return overrideMagicGlow;
      return Boolean(lastState?.magicGlow);
    }

    function effectiveMagicColor() {
      if (overrideMagicColor !== undefined) return overrideMagicColor;
      return hexColor(lastState?.colors?.magic) || '#7dd1f5';
    }

    function effectiveEthereal() {
      if (overrideEthereal !== undefined) return overrideEthereal;
      return lastState?.ethereal || '';
    }

    function needsAnimationLoop() {
      if (animClip !== 'static' || animTalk || boopReturnClip !== null) return true;
      const expr = effectiveExpression();
      if (ANIMATED_EXPRESSIONS.has(expr)) return true;
      const ovs = effectiveOverlays();
      if (ovs.some(ov => ANIMATED_OVERLAYS.has(ov))) return true;
      if (effectiveMagicGlow() && hornMountMeta) return true;
      const eth = effectiveEthereal();
      if (eth === 'luna' || eth === 'celestia') return true;
      return false;
    }

    stage.setAttribute('viewBox', stageBox.join(' '));

    function openSvg(id) {
      if (!svgCache.has(id)) {
        if (typeof bundle[id] !== 'string') throw new Error('Missing G4 artwork: ' + id);
        svgCache.set(id, builtSvg(bundle[id]));
      }
      return imported(svgCache.get(id));
    }

    function getBase(state) {
      return Object.hasOwn(library.bases, state.base) ? state.base : library.defaultBase;
    }

    function selectedParts(state, base, is3q = false) {
      const picked = {
        ...base.defaultParts,
        ...library.speciesDefaults?.[state.species],
        ...state.parts
      };
      if (state.species === 'earth' || state.species === 'pegasus') picked.horn = null;
      if (state.species === 'earth' || state.species === 'unicorn') picked.wing = null;
      for (const slot of base.disabledSlots || []) picked[slot] = null;
      const wing = partById.get(picked.wing);
      if (!wing) picked['wing-back'] = null;
      else if (!Object.hasOwn(picked, 'wing-back')) picked['wing-back'] = wing.linkedBack;
      if (!(base.disabledSlots || []).includes('mane-far')) {
        const frontPart = partById.get(picked['mane-front']);
        const backPart = partById.get(picked['mane-back']);
        const frontFar = (is3q && frontPart?.variant3q?.linkedFar) || frontPart?.linkedFar || null;
        const backFar = (is3q && backPart?.variant3q?.linkedFar) || backPart?.linkedFar || null;
        if (!picked['mane-far']) picked['mane-far'] = backFar || frontFar;
        picked['mane-front-far'] = frontFar && frontFar !== picked['mane-far'] ? frontFar : null;
      } else {
        picked['mane-far'] = null;
        picked['mane-front-far'] = null;
      }
      return picked;
    }

    function mountMark(mark) {
      if (mark.kind === 'png') {
        if (typeof mark.data !== 'string' || mark.data.length > maxMarkBytes || !pngData.test(mark.data)) {
          throw new Error('Invalid PNG cutie mark');
        }
        const svg = element('svg', { viewBox: '0 0 100 100' });
        svg.append(element('image', { href: mark.data, width: 100, height: 100, preserveAspectRatio: 'xMidYMid meet' }));
        return svg;
      }
      if (mark.kind === 'svg') return imported(parseSvg(sanitizeMark(mark.data)));
      throw new Error('Invalid cutie mark');
    }

    function mountBlinkLayer(baseName, base, defs, coat, blinkBundleId = null, layerName = 'base-blink', parentGroup = null) {
      const targetParent = parentGroup || subject;
      const blinkId = blinkBundleId || ('base-' + baseName + '-blink');
      if (typeof bundle[blinkId] === 'string') {
        const piece = { id: blinkId, slot: 'base-blink', colorSlots: base.colorMap };
        const svg = openSvg(blinkId);
        const baseTransform = `translate(${base.origin.join(' ')}) scale(${base.scale})`;
        const group = element('g', {
          'data-g4-layer': layerName,
          'data-g4-part': blinkId,
          'data-g4-blink': '',
          display: 'none'
        });
        const artwork = putArtwork(svg, group, defs);
        const entries = colors.capture(artwork, piece.colorSlots);
        targetParent.append(group);
        layers.push({ piece, group, entries, baseTransform });
        return group;
      }
      const [x, y] = base.anchors.eye;
      const fallback = element('path', {
        d: `M${x - 13} ${y + 1} q12 14 25 -2 M${x - 13} ${y + 1} l-3 -2`,
        'data-g4-blink': '',
        fill: 'none',
        stroke: coat.coatOutline,
        'stroke-width': 2,
        'stroke-linecap': 'round',
        display: 'none'
      });
      eyeClosedIsFallback = true;
      targetParent.append(fallback);
      return fallback;
    }

    function mountTalkAlternates(baseName, base, defs, coat, is3q, parentGroup, mainMouthGroup) {
      const rig = { main: mainMouthGroup, alts: {}, proceduralStrokes: [] };
      const baseTransform = `translate(${base.origin.join(' ')}) scale(${base.scale})`;
      const mountedById = new Map();

      if (is3q && base.head3q?.mouths3q) {
        const moods3q = ['open', 'happy', 'pout'];
        for (const mood of moods3q) {
          if (!Object.hasOwn(base.head3q.mouths3q, mood)) continue;
          const id = `base-${baseName}-mouth-3q-${mood}`;
          if (typeof bundle[id] !== 'string') continue;
          const altPiece = {
            id,
            slot: 'mouth',
            inheritCoat: true,
            colorSlots: base.head3q.mouthColorMap || base.colorMap
          };
          const altGroup = element('g', {
            'data-g4-talk-mouth': mood,
            'data-g4-part': id,
            display: 'none'
          });
          const artwork = putArtwork(openSvg(id), altGroup, defs);
          const entries = colors.capture(artwork, altPiece.colorSlots);
          parentGroup.append(altGroup);
          layers.push({ piece: altPiece, group: altGroup, entries, baseTransform });
          rig.alts[mood] = altGroup;
        }
        // Alias extended expression moods cleanly onto official 3q DHX mouths
        if (rig.alts.happy) rig.alts.grin = rig.alts.happy;
        if (rig.alts.open) rig.alts.blep = rig.alts.open;
        else if (rig.alts.happy) rig.alts.blep = rig.alts.happy;
        if (rig.alts.pout) rig.alts['sad-open'] = rig.alts.pout;
        else if (rig.alts.open) rig.alts['sad-open'] = rig.alts.open;
        return rig;
      }

      // 90° official DHX mouths across ALL 9 bases (zero procedural ovals!)
      const table = sideTalkMouths[baseName] || {};
      const moods = ['open', 'happy', 'grin', 'pout', 'blep', 'sad-open'];
      for (const mood of moods) {
        const sideId = table[mood];
        const sideRaw = sideId ? partById.get(sideId) : null;
        if (!sideRaw || typeof bundle[sideRaw.id] !== 'string') continue;
        if (mountedById.has(sideRaw.id)) {
          rig.alts[mood] = mountedById.get(sideRaw.id);
          continue;
        }
        const altPiece = resolvePieceVariant(sideRaw, false);
        const altGroup = element('g', {
          'data-g4-talk-mouth': mood,
          'data-g4-part': altPiece.id,
          display: 'none'
        });
        const artwork = putArtwork(openSvg(altPiece.bundleKey), altGroup, defs);
        const entries = colors.capture(artwork, altPiece.colorSlots);
        parentGroup.append(altGroup);
        layers.push({ piece: altPiece, group: altGroup, entries, baseTransform: null });
        mountedById.set(sideRaw.id, altGroup);
        rig.alts[mood] = altGroup;
      }
      return rig;
    }

    function clearEarFlick() {
      for (const timer of earFlickTimers) clearTimeout(timer);
      earFlickTimers = [];
      earFlickAngle = 0;
    }

    function setupEyeRig(group, piece, entries, isFar = false) {
      const eyeMeta = piece.eyeMeta;
      if (!eyeMeta) return null;
      const clipGroup = group.querySelector('[clip-path]');
      if (!clipGroup) return null;
      const irisEl = clipGroup.querySelector('[data-eye-layer="iris"]');
      const pupilEl = clipGroup.querySelector('[data-eye-layer="pupil"]');
      const hlEl = clipGroup.querySelector('[data-eye-layer="highlight"]');
      if (!pupilEl || !hlEl) return null;

      const entryMap = new Map();
      for (const entry of entries) {
        entryMap.set(entry.node, entryMap.get(entry.node) || {});
        entryMap.get(entry.node)[entry.attribute] = entry;
      }

      let babySclera = null;
      if (eyeMeta.isBabyEye) {
        babySclera = element('g', { 'data-g4-baby-sclera': '', display: 'none' });
        const clone = pupilEl.cloneNode(true);
        clone.removeAttribute('data-eye-layer');
        for (const node of [clone, ...clone.querySelectorAll('*')]) {
          for (const attr of [...node.attributes]) {
            if (attr.name.startsWith('data-')) node.removeAttribute(attr.name);
          }
          if (node.getAttribute('fill') && node.getAttribute('fill') !== 'none') {
            node.setAttribute('fill', '#ffffff');
          }
          if (node.getAttribute('stroke') && node.getAttribute('stroke') !== 'none') {
            node.setAttribute('stroke', '#ffffff');
          }
        }
        babySclera.append(clone);
        clipGroup.insertBefore(babySclera, pupilEl);
      }

      const gazeGroup = element('g', { 'data-g4-eye-gaze': '' });
      const pupilOrigWrap = element('g', { 'data-g4-eye-pupil-orig': '' });
      const pupilCustom = element('g', { 'data-g4-eye-pupil-custom': '', display: 'none' });
      const hlOrigWrap = element('g', { 'data-g4-eye-hl-orig': '' });
      const hlCustom = element('g', { 'data-g4-eye-hl-custom': '', display: 'none' });
      const tearClipGroup = element('g', { 'data-g4-eye-tears': '', display: 'none' });
      const exprClipGroup = element('g', { 'data-g4-eye-expr-lid': '', display: 'none' });
      const exprOuterGroup = element('g', { 'data-g4-eye-expr-brow': '', display: 'none' });
      const cryOuterGroup = element('g', { 'data-g4-eye-cry': '', display: 'none' });

      const anchor = irisEl || pupilEl;
      clipGroup.insertBefore(gazeGroup, anchor);
      if (irisEl) gazeGroup.append(irisEl);
      pupilOrigWrap.append(pupilEl);
      gazeGroup.append(pupilOrigWrap, pupilCustom);

      clipGroup.insertBefore(hlOrigWrap, hlEl);
      hlOrigWrap.append(hlEl);
      clipGroup.insertBefore(hlCustom, hlOrigWrap.nextSibling);
      clipGroup.append(tearClipGroup, exprClipGroup);
      group.append(exprOuterGroup, cryOuterGroup);

      const pupilPaints = [];
      for (const node of [pupilEl, ...pupilEl.querySelectorAll('*')]) {
        for (const attr of ['fill', 'stroke']) {
          const val = node.getAttribute(attr);
          if (val && val !== 'none') {
            pupilPaints.push({
              node, attr, original: val,
              entry: entryMap.get(node)?.[attr] || null
            });
          }
        }
      }

      const hlPaints = [];
      for (const node of [hlEl, ...hlEl.querySelectorAll('*')]) {
        for (const attr of ['fill', 'stroke']) {
          const val = node.getAttribute(attr);
          if (val && val !== 'none') hlPaints.push({ node, attr, original: val });
        }
      }

      return {
        meta: eyeMeta,
        isFar,
        viewBox: piece.viewBox || null,
        babySclera,
        gazeGroup,
        pupilOrigWrap,
        pupilCustom,
        hlOrigWrap,
        hlCustom,
        tearClipGroup,
        exprClipGroup,
        exprOuterGroup,
        cryOuterGroup,
        pupilPaints,
        hlPaints,
        lastPupilKey: '',
        lastHlKey: '',
        lastExprKey: '',
        lastTearKey: ''
      };
    }

    function applyEyeDetail(state, extraPupilScale = 1) {
      if (!eyeRigs.length) return;
      const detail = state.eyeDetail || {};
      const gazeX = bounded(detail.gazeX, 0, -6, 6);
      const gazeY = bounded(detail.gazeY, 0, -6, 6);
      const pupilShape = detail.pupilShape || 'original';
      const pupilScale = bounded(detail.pupilScale, 1, 0.45, 1.55) * extraPupilScale;
      const pupilColor = hexColor(detail.pupilColor);
      const hlStyle = detail.highlightStyle || 'original';
      const hlX = bounded(detail.highlightX, 0, -6, 6);
      const hlY = bounded(detail.highlightY, 0, -6, 6);
      const hlScale = bounded(detail.highlightScale, 1, 0.4, 1.6);
      const hlOpacity = bounded(detail.highlightOpacity, 1, 0, 1);
      const hlColor = hexColor(detail.highlightColor) || '#ffffff';

      for (const eyeRig of eyeRigs) {
        const meta = eyeRig.meta;
        const sb = meta.clipScleraBox || meta.clipPupilBox || meta.pupilBox;
        const pb = meta.clipPupilBox || meta.pupilBox;
        const hb = meta.clipHighlightBox || meta.highlightBox;

        const gdx = gazeX * sb[2] * 0.036;
        const gdy = gazeY * sb[3] * 0.032;
        if (Math.abs(gdx) > 0.001 || Math.abs(gdy) > 0.001) {
          eyeRig.gazeGroup.setAttribute('transform', `translate(${gdx.toFixed(2)} ${gdy.toFixed(2)})`);
        } else {
          eyeRig.gazeGroup.removeAttribute('transform');
        }

        if (eyeRig.babySclera) {
          const needSclera = Math.abs(gazeX) > 0.001 || Math.abs(gazeY) > 0.001 ||
            pupilShape !== 'original' || pupilScale < 0.99;
          if (needSclera) eyeRig.babySclera.removeAttribute('display');
          else eyeRig.babySclera.setAttribute('display', 'none');
        }

        const pcx = pb[0] + pb[2] / 2;
        const pcy = pb[1] + pb[3] / 2;
        if (pupilShape === 'original') {
          eyeRig.pupilOrigWrap.removeAttribute('display');
          eyeRig.pupilCustom.setAttribute('display', 'none');
          if (Math.abs(pupilScale - 1) > 0.001) {
            eyeRig.pupilOrigWrap.setAttribute(
              'transform',
              `translate(${pcx.toFixed(2)} ${pcy.toFixed(2)}) scale(${pupilScale.toFixed(3)}) translate(${(-pcx).toFixed(2)} ${(-pcy).toFixed(2)})`
            );
          } else {
            eyeRig.pupilOrigWrap.removeAttribute('transform');
          }
          for (const item of eyeRig.pupilPaints) {
            const nextColor = pupilColor || (item.entry ? item.entry.current : item.original);
            if (item.node.getAttribute(item.attr) !== nextColor) item.node.setAttribute(item.attr, nextColor);
          }
        } else if (pupilShape === 'none') {
          eyeRig.pupilOrigWrap.setAttribute('display', 'none');
          eyeRig.pupilCustom.setAttribute('display', 'none');
        } else {
          eyeRig.pupilOrigWrap.setAttribute('display', 'none');
          eyeRig.pupilCustom.removeAttribute('display');
          const fill = pupilColor || (meta.isBabyEye ? (eyeRig.pupilPaints[0]?.entry?.current || '#18141c') : '#0b090d');
          const pKey = `${pupilShape}|${fill}|${pb[2]}|${pb[3]}|${meta.isBabyEye}`;
          if (pKey !== eyeRig.lastPupilKey) {
            eyeRig.pupilCustom.replaceChildren(...buildCustomPupil(pupilShape, pb[2], pb[3], meta.isBabyEye, fill));
            eyeRig.lastPupilKey = pKey;
          }
          eyeRig.pupilCustom.setAttribute(
            'transform',
            `translate(${pcx.toFixed(2)} ${pcy.toFixed(2)}) scale(${pupilScale.toFixed(3)})`
          );
        }

        const hcx = hb[0] + hb[2] / 2;
        const hcy = hb[1] + hb[3] / 2;
        const hdx = hlX * sb[2] * 0.032;
        const hdy = hlY * sb[3] * 0.030;
        if (hlStyle === 'none' || hlOpacity <= 0.001) {
          eyeRig.hlOrigWrap.setAttribute('display', 'none');
          eyeRig.hlCustom.setAttribute('display', 'none');
        } else if (hlStyle === 'original') {
          eyeRig.hlOrigWrap.removeAttribute('display');
          eyeRig.hlCustom.setAttribute('display', 'none');
          if (Math.abs(hdx) > 0.001 || Math.abs(hdy) > 0.001 || Math.abs(hlScale - 1) > 0.001) {
            eyeRig.hlOrigWrap.setAttribute(
              'transform',
              `translate(${(hcx + hdx).toFixed(2)} ${(hcy + hdy).toFixed(2)}) scale(${hlScale.toFixed(3)}) translate(${(-hcx).toFixed(2)} ${(-hcy).toFixed(2)})`
            );
          } else {
            eyeRig.hlOrigWrap.removeAttribute('transform');
          }
          if (hlOpacity < 0.999) eyeRig.hlOrigWrap.setAttribute('opacity', hlOpacity.toFixed(3));
          else eyeRig.hlOrigWrap.removeAttribute('opacity');
          for (const item of eyeRig.hlPaints) {
            if (item.node.getAttribute(item.attr) !== hlColor) item.node.setAttribute(item.attr, hlColor);
          }
        } else {
          eyeRig.hlOrigWrap.setAttribute('display', 'none');
          eyeRig.hlCustom.removeAttribute('display');
          const hKey = `${hlStyle}|${hlColor}|${hb[2]}|${hb[3]}|${meta.isBabyEye}`;
          if (hKey !== eyeRig.lastHlKey) {
            eyeRig.hlCustom.replaceChildren(...buildCustomHighlight(hlStyle, hb[2], hb[3], meta.isBabyEye, hlColor));
            eyeRig.lastHlKey = hKey;
          }
          eyeRig.hlCustom.setAttribute(
            'transform',
            `translate(${(hcx + hdx).toFixed(2)} ${(hcy + hdy).toFixed(2)}) scale(${hlScale.toFixed(3)})`
          );
          if (hlOpacity < 0.999) eyeRig.hlCustom.setAttribute('opacity', hlOpacity.toFixed(3));
          else eyeRig.hlCustom.removeAttribute('opacity');
        }
      }
    }

    function updateEyeExpressionArtwork(eyeMode, exprId, coat, hasTears, hasCry, timeSec) {
      if (!eyeSlots.length) return;
      const coatFill = coat?.coat || '#ffe7c1';
      const outlineStroke = coat?.coatOutline || '#a67a50';
      const lashStroke = '#17141d';

      for (const slot of eyeSlots) {
        const isBlinkClosed = forceEyesClosed || (blink && canBlinkEye && eyeMode !== 'wink-near' && eyeMode !== 'squint');
        const showClosedBlink = isBlinkClosed || eyeMode === 'closed';
        const showWinkArc = !showClosedBlink && eyeMode === 'wink-near' && !slot.isFar;
        const showSquintArc = !showClosedBlink && eyeMode === 'squint';

        if (showClosedBlink) {
          slot.openGroup.setAttribute('display', 'none');
          slot.openGroup.toggleAttribute('data-g4-eye-closed', true);
          slot.blinkGroup.removeAttribute('display');
          slot.squintGroup.setAttribute('display', 'none');
        } else if (showWinkArc || showSquintArc) {
          slot.openGroup.setAttribute('display', 'none');
          slot.openGroup.toggleAttribute('data-g4-eye-closed', true);
          slot.blinkGroup.setAttribute('display', 'none');
          const squintKind = showWinkArc ? 'wink' : (exprId === 'sneeze' ? 'sneeze' : 'laugh');
          const sKey = `${squintKind}|${slot.isFar}|${outlineStroke}`;
          if (slot.lastSquintKey !== sKey && (slot.eyeRig?.meta?.pupilBox || slot.viewBox)) {
            const pb = slot.eyeRig?.meta?.pupilBox;
            const vb = slot.viewBox || pb;
            const cx = pb ? (pb[0] + pb[2] * 0.54) : (vb[0] + vb[2] * 0.5);
            const cy = pb ? (pb[1] + pb[3] * 0.56) : (vb[1] + vb[3] * 0.58);
            const ew = pb ? Math.min(vb[2] * 0.88, pb[2] * 1.48) : vb[2] * 0.72;
            const eh = pb ? Math.min(vb[3] * 0.82, pb[3] * 1.18) : vb[3] * 0.72;
            const sw = Math.max(2.3, Math.min(ew, eh) * 0.11);
            const f = n => Number(n.toFixed(2));
            const nodes = [];
            if (squintKind === 'sneeze') {
              const dir = slot.isFar ? -1 : 1;
              const xIn = cx - dir * ew * 0.34;
              const xOut = cx + dir * ew * 0.36;
              const yTop = cy - eh * 0.24;
              const yBot = cy + eh * 0.22;
              nodes.push(element('path', {
                d: `M${f(xOut)} ${f(yTop)} Q${f(xIn)} ${f(cy - eh * 0.03)} ${f(xIn)} ${f(cy)} Q${f(xIn)} ${f(cy + eh * 0.03)} ${f(xOut)} ${f(yBot)}`,
                fill: 'none', stroke: lashStroke, 'stroke-width': f(sw),
                'stroke-linecap': 'round', 'stroke-linejoin': 'round'
              }));
              nodes.push(element('path', {
                d: `M${f(xOut + dir * ew * 0.04)} ${f(yTop - eh * 0.02)} L${f(xOut + dir * ew * 0.18)} ${f(yTop - eh * 0.12)}`,
                fill: 'none', stroke: lashStroke, 'stroke-width': f(sw * 0.72), 'stroke-linecap': 'round'
              }));
            } else {
              const xL = cx - ew * 0.46;
              const xR = cx + ew * 0.48;
              const archLift = squintKind === 'laugh' ? eh * 0.42 : eh * 0.34;
              const yBase = cy + eh * 0.08;
              const yPeak = cy - archLift;
              nodes.push(element('path', {
                d: `M${f(xL)} ${f(yBase)} Q${f(cx)} ${f(yPeak)} ${f(xR)} ${f(yBase)}`,
                fill: 'none', stroke: lashStroke, 'stroke-width': f(sw * 1.15),
                'stroke-linecap': 'round'
              }));
              nodes.push(element('path', {
                d: `M${f(cx - ew * 0.30)} ${f(yBase + eh * 0.14)} Q${f(cx)} ${f(yBase + eh * 0.03)} ${f(cx + ew * 0.30)} ${f(yBase + eh * 0.14)}`,
                fill: 'none', stroke: outlineStroke, 'stroke-width': f(sw * 0.56),
                'stroke-linecap': 'round', opacity: '0.78'
              }));
              const lashSide = slot.isFar ? xL : xR;
              const dir = slot.isFar ? -1 : 1;
              nodes.push(element('path', {
                d: `M${f(lashSide - dir * ew * 0.04)} ${f(yBase - eh * 0.06)} L${f(lashSide + dir * ew * 0.14)} ${f(yBase - eh * 0.18)} ` +
                   `M${f(lashSide)} ${f(yBase)} L${f(lashSide + dir * ew * 0.16)} ${f(yBase - eh * 0.04)}`,
                fill: 'none', stroke: lashStroke, 'stroke-width': f(sw * 0.75), 'stroke-linecap': 'round'
              }));
            }
            slot.squintGroup.replaceChildren(...nodes);
            slot.lastSquintKey = sKey;
          }
          slot.squintGroup.removeAttribute('display');
        } else {
          slot.openGroup.removeAttribute('display');
          slot.openGroup.toggleAttribute('data-g4-eye-closed', false);
          slot.blinkGroup.setAttribute('display', 'none');
          slot.squintGroup.setAttribute('display', 'none');
        }

        const rig = slot.eyeRig;
        if (!rig) continue;

        // 1. Clipped upper eyelid + expressive brow (calm / angry / sad / wide)
        const showLid = !showClosedBlink && !showWinkArc && !showSquintArc &&
          (eyeMode === 'calm' || eyeMode === 'angry' || eyeMode === 'sad' || eyeMode === 'wide');
        if (!showLid) {
          rig.exprClipGroup.setAttribute('display', 'none');
          rig.exprOuterGroup.setAttribute('display', 'none');
        } else {
          const eKey = `${eyeMode}|${rig.isFar}|${coatFill}|${outlineStroke}`;
          if (rig.lastExprKey !== eKey) {
            const sb = rig.meta.clipScleraBox || rig.meta.clipPupilBox || rig.meta.pupilBox;
            const [sx, sy, sw, sh] = sb;
            const pad = Math.max(sw, sh) * 0.35;
            const f = n => Number(n.toFixed(2));
            const lidSw = Math.max(2.2, Math.min(sw, sh) * 0.075);
            const clipNodes = [];
            const outerNodes = [];

            if (eyeMode === 'calm') {
              const lidY = sy + sh * 0.34;
              clipNodes.push(element('rect', {
                x: f(sx - pad), y: f(sy - pad), width: f(sw + pad * 2), height: f(lidY - (sy - pad)),
                fill: coatFill
              }));
              clipNodes.push(element('path', {
                d: `M${f(sx - pad * 0.4)} ${f(lidY)} Q${f(sx + sw * 0.5)} ${f(lidY + sh * 0.05)} ${f(sx + sw + pad * 0.4)} ${f(lidY)}`,
                fill: 'none', stroke: lashStroke, 'stroke-width': f(lidSw * 1.15), 'stroke-linecap': 'round'
              }));
              clipNodes.push(element('path', {
                d: `M${f(sx - pad * 0.4)} ${f(lidY - lidSw * 1.1)} Q${f(sx + sw * 0.5)} ${f(lidY + sh * 0.05 - lidSw * 1.1)} ${f(sx + sw + pad * 0.4)} ${f(lidY - lidSw * 1.1)}`,
                fill: 'none', stroke: outlineStroke, 'stroke-width': f(lidSw * 0.65), 'stroke-linecap': 'round'
              }));
            } else if (eyeMode === 'angry') {
              // Left-facing pony: nose bridge is on LEFT of near/90° eye, RIGHT of far 3q eye
              const yLeft = rig.isFar ? sy + sh * 0.10 : sy + sh * 0.46;
              const yRight = rig.isFar ? sy + sh * 0.46 : sy + sh * 0.10;
              const topY = sy - pad;
              clipNodes.push(element('path', {
                d: `M${f(sx - pad)} ${f(topY)} L${f(sx + sw + pad)} ${f(topY)} L${f(sx + sw + pad)} ${f(yRight)} L${f(sx - pad)} ${f(yLeft)} Z`,
                fill: coatFill
              }));
              clipNodes.push(element('path', {
                d: `M${f(sx - pad * 0.35)} ${f(yLeft)} L${f(sx + sw + pad * 0.35)} ${f(yRight)}`,
                fill: 'none', stroke: lashStroke, 'stroke-width': f(lidSw * 1.35), 'stroke-linecap': 'round'
              }));
              // Crisp DHX furrowed angry brow above eye
              if (slot.viewBox) {
                const [vx, vy, vw, vh] = slot.viewBox;
                const bxL = vx + vw * 0.08;
                const bxR = vx + vw * 0.92;
                const byL = rig.isFar ? vy + vh * 0.04 : vy + vh * 0.34;
                const byR = rig.isFar ? vy + vh * 0.34 : vy + vh * 0.04;
                outerNodes.push(element('path', {
                  d: `M${f(bxL)} ${f(byL)} L${f(bxR)} ${f(byR)}`,
                  fill: 'none', stroke: outlineStroke, 'stroke-width': f(Math.max(2.4, vw * 0.075)), 'stroke-linecap': 'round'
                }));
              }
            } else if (eyeMode === 'sad') {
              // Worried upturned inner brow: high toward nose bridge, drooping toward outer corner
              const yLeft = rig.isFar ? sy + sh * 0.38 : sy + sh * 0.08;
              const yRight = rig.isFar ? sy + sh * 0.08 : sy + sh * 0.38;
              const topY = sy - pad;
              clipNodes.push(element('path', {
                d: `M${f(sx - pad)} ${f(topY)} L${f(sx + sw + pad)} ${f(topY)} L${f(sx + sw + pad)} ${f(yRight)} Q${f(sx + sw * 0.5)} ${f((yLeft + yRight) * 0.5 + sh * 0.04)} ${f(sx - pad)} ${f(yLeft)} Z`,
                fill: coatFill
              }));
              clipNodes.push(element('path', {
                d: `M${f(sx - pad * 0.35)} ${f(yLeft)} Q${f(sx + sw * 0.5)} ${f((yLeft + yRight) * 0.5 + sh * 0.04)} ${f(sx + sw + pad * 0.35)} ${f(yRight)}`,
                fill: 'none', stroke: lashStroke, 'stroke-width': f(lidSw * 1.15), 'stroke-linecap': 'round'
              }));
              if (slot.viewBox) {
                const [vx, vy, vw, vh] = slot.viewBox;
                const bxL = vx + vw * 0.12;
                const bxR = vx + vw * 0.88;
                const byL = rig.isFar ? vy + vh * 0.20 : vy - vh * 0.02;
                const byR = rig.isFar ? vy - vh * 0.02 : vy + vh * 0.20;
                outerNodes.push(element('path', {
                  d: `M${f(bxL)} ${f(byL)} Q${f(vx + vw * 0.5)} ${f(vy + vh * 0.04)} ${f(bxR)} ${f(byR)}`,
                  fill: 'none', stroke: outlineStroke, 'stroke-width': f(Math.max(2.2, vw * 0.068)), 'stroke-linecap': 'round'
                }));
              }
            } else if (eyeMode === 'wide') {
              // Surprised raised brow arch above eye
              if (slot.viewBox) {
                const [vx, vy, vw, vh] = slot.viewBox;
                outerNodes.push(element('path', {
                  d: `M${f(vx + vw * 0.14)} ${f(vy + vh * 0.02)} Q${f(vx + vw * 0.5)} ${f(vy - vh * 0.14)} ${f(vx + vw * 0.86)} ${f(vy + vh * 0.02)}`,
                  fill: 'none', stroke: outlineStroke, 'stroke-width': f(Math.max(2.0, vw * 0.062)), 'stroke-linecap': 'round'
                }));
              }
            }

            rig.exprClipGroup.replaceChildren(...clipNodes);
            rig.exprOuterGroup.replaceChildren(...outerNodes);
            rig.lastExprKey = eKey;
          }
          if (rig.exprClipGroup.children.length) rig.exprClipGroup.removeAttribute('display');
          else rig.exprClipGroup.setAttribute('display', 'none');
          if (rig.exprOuterGroup.children.length) rig.exprOuterGroup.removeAttribute('display');
          else rig.exprOuterGroup.setAttribute('display', 'none');
        }

        // 2. Shimmering Tears Pool inside eyeball clip (shown on tears OR cry)
        const showPool = (hasTears || hasCry) && !showClosedBlink && !showWinkArc && !showSquintArc;
        if (!showPool) {
          rig.tearClipGroup.setAttribute('display', 'none');
        } else {
          if (rig.lastTearKey !== 'built') {
            const sb = rig.meta.clipScleraBox || rig.meta.clipPupilBox || rig.meta.pupilBox;
            const [sx, sy, sw, sh] = sb;
            const f = n => Number(n.toFixed(2));
            const poolTop = sy + sh * 0.72;
            const poolBot = sy + sh + sh * 0.18;
            const poolPath = `M${f(sx - sw * 0.15)} ${f(poolTop)} ` +
              `Q${f(sx + sw * 0.28)} ${f(poolTop - sh * 0.09)} ${f(sx + sw * 0.52)} ${f(poolTop + sh * 0.02)} ` +
              `Q${f(sx + sw * 0.78)} ${f(poolTop - sh * 0.07)} ${f(sx + sw * 1.15)} ${f(poolTop)} ` +
              `L${f(sx + sw * 1.15)} ${f(poolBot)} L${f(sx - sw * 0.15)} ${f(poolBot)} Z`;
            const glintPath = `M${f(sx + sw * 0.16)} ${f(poolTop + sh * 0.08)} Q${f(sx + sw * 0.44)} ${f(poolTop + sh * 0.16)} ${f(sx + sw * 0.72)} ${f(poolTop + sh * 0.08)}`;
            rig.tearClipGroup.replaceChildren(
              element('path', { d: poolPath, fill: '#9ce6ff', opacity: '0.78' }),
              element('path', {
                d: glintPath, fill: 'none', stroke: '#ffffff',
                'stroke-width': f(Math.max(1.8, sh * 0.065)), 'stroke-linecap': 'round', opacity: '0.92'
              }),
              element('circle', {
                cx: f(sx + sw * 0.24), cy: f(poolTop + sh * 0.04),
                r: f(Math.max(1.4, sh * 0.055)), fill: '#ffffff', opacity: '0.95'
              })
            );
            rig.lastTearKey = 'built';
          }
          const shimmer = 0.86 + 0.14 * Math.sin(timeSec * 5.2 + (rig.isFar ? 1.1 : 0));
          rig.tearClipGroup.setAttribute('opacity', shimmer.toFixed(3));
          rig.tearClipGroup.removeAttribute('display');
        }

        // 3. Animated Falling Teardrop Streams (cry)
        if (!hasCry || !slot.viewBox) {
          rig.cryOuterGroup.setAttribute('display', 'none');
        } else {
          const [vx, vy, vw, vh] = slot.viewBox;
          const f = n => Number(n.toFixed(2));
          const drops = [];
          const streamX = [vx + vw * 0.34, vx + vw * 0.62];
          const baseY = vy + vh * 0.86;
          const dropLen = vh * 0.72;
          // Soft translucent tear trail
          for (let i = 0; i < 2; i++) {
            const x0 = streamX[i];
            drops.push(element('path', {
              d: `M${f(x0)} ${f(baseY - vh * 0.04)} Q${f(x0 + (i === 0 ? -vw * 0.04 : vw * 0.04))} ${f(baseY + dropLen * 0.45)} ${f(x0)} ${f(baseY + dropLen * 0.85)}`,
              fill: 'none', stroke: '#9ee8ff', 'stroke-width': f(Math.max(2.2, vw * 0.09)),
              'stroke-linecap': 'round', opacity: '0.52'
            }));
          }
          // 3 animated glossy falling teardrops
          for (let k = 0; k < 3; k++) {
            const u = (((timeSec * 1.15 + k * 0.33 + (rig.isFar ? 0.17 : 0)) % 1) + 1) % 1;
            const dx = streamX[k % 2] + Math.sin(u * Math.PI * 2 + k) * vw * 0.04;
            const dy = baseY + u * dropLen;
            const r = Math.max(2.8, vw * 0.115) * (0.75 + 0.35 * Math.sin(u * Math.PI));
            const op = Math.sin(u * Math.PI) * 0.95;
            if (op < 0.05) continue;
            drops.push(element('path', {
              d: `M${f(dx)} ${f(dy - r * 1.35)} C${f(dx + r * 0.9)} ${f(dy - r * 0.2)} ${f(dx + r)} ${f(dy + r * 0.8)} ${f(dx)} ${f(dy + r * 1.15)} C${f(dx - r)} ${f(dy + r * 0.8)} ${f(dx - r * 0.9)} ${f(dy - r * 0.2)} ${f(dx)} ${f(dy - r * 1.35)} Z`,
              fill: '#6dd5ff', stroke: '#3a9fd4', 'stroke-width': f(Math.max(0.8, r * 0.22)),
              opacity: op.toFixed(3)
            }));
            drops.push(element('circle', {
              cx: f(dx - r * 0.26), cy: f(dy + r * 0.15), r: f(r * 0.28),
              fill: '#ffffff', opacity: (op * 0.92).toFixed(3)
            }));
          }
          rig.cryOuterGroup.replaceChildren(...drops);
          rig.cryOuterGroup.removeAttribute('display');
        }
      }
    }

    function setupEarRig(group, baseName, base, earPivot, earViewBox, is3q = false, isFar = false, defs = null) {
      const evb = earViewBox || base.earViewBox;
      const pivot = earPivot || base.earPivot || (evb ? [evb[0] + evb[2] * 0.56, evb[1] + evb[3] * 0.84] : [0, 0]);
      const origWrap = element('g', { 'data-g4-ear-orig': '' });
      origWrap.append(...group.children);
      const stateWraps = {};
      const stateEntries = [];
      const keyPrefix = is3q ? (isFar ? 'ear-far-3q' : 'ear-near-3q') : 'ear';
      const targetDefs = defs || currentDefs || stage.firstChild;
      for (const poseKey of officialEarStates) {
        const bundleId = `base-${baseName}-${keyPrefix}-${poseKey}`;
        if (typeof bundle[bundleId] !== 'string') continue;
        const sw = element('g', { 'data-g4-ear-state': poseKey, 'data-g4-part': bundleId, display: 'none' });
        const artwork = putArtwork(openSvg(bundleId), sw, targetDefs);
        stateEntries.push(...colors.capture(artwork, base.colorMap));
        stateWraps[poseKey] = sw;
      }
      const cap = element('ellipse', {
        'data-g4-ear-cap': '',
        cx: (pivot[0] - (evb ? evb[2] * (isFar ? -0.04 : 0.04) : 1.5)).toFixed(2),
        cy: (pivot[1] - (evb ? evb[3] * 0.02 : 1)).toFixed(2),
        rx: (evb ? evb[2] * 0.22 : 8).toFixed(2),
        ry: (evb ? evb[2] * 0.17 : 6).toFixed(2),
        fill: '#ffe7c1',
        display: 'none'
      });
      const styleGroup = element('g', { 'data-g4-ear-style': '', display: 'none' });
      group.append(cap, origWrap, ...Object.values(stateWraps), styleGroup);
      return {
        group, base, pivot, earViewBox: evb, is3q, isFar,
        origWrap, stateWraps, stateEntries, cap, styleGroup,
        changelingEntries: null,
        lastStyleKey: ''
      };
    }

    function applyEarTransform(state, base, coat) {
      if (!earRigs.length) return;
      const ear = state.ear || {};
      const manualPose = ear.pose || 'normal';
      const effectivePose = manualPose !== 'normal' ? manualPose : (poseExprEarPose || 'normal');
      const fallbackPose = earPoseTable[effectivePose] || earPoseTable.normal;
      const userAngle = bounded(ear.angle, 0, -35, 45);
      const earScale = bounded(ear.scale, 1, 0.75, 1.25);
      const earX = bounded(ear.x, 0, -8, 8);
      const earY = bounded(ear.y, 0, -8, 8);
      const [ox, oy] = base.origin;
      const style = ear.style || 'default';

      for (const earRig of earRigs) {
        const useOfficialSwap = style === 'default' && (
          effectivePose === 'normal' || Boolean(earRig.stateWraps?.[effectivePose])
        );
        const poseAngle = useOfficialSwap ? 0 : fallbackPose.angle;
        const poseDx = useOfficialSwap ? 0 : fallbackPose.dx;
        const poseDy = useOfficialSwap ? 0 : fallbackPose.dy;
        const rawAngle = useOfficialSwap
          ? Math.max(-40, Math.min(50, userAngle + earFlickAngle + poseEarAngleOffset))
          : Math.max(-28, Math.min(72, poseAngle + userAngle + earFlickAngle + poseEarAngleOffset));
        const rawDx = poseDx + earX;
        const rawDy = poseDy + earY;

        const totalAngle = earRig.isFar ? -rawAngle * 0.85 : rawAngle;
        const dx = earRig.isFar ? -rawDx * 0.65 : rawDx;
        const dy = rawDy;
        const [px, py] = earRig.pivot;

        const isDefault = Math.abs(totalAngle) < 0.01 && Math.abs(earScale - 1) < 0.001 &&
          Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01;
        const transform = isDefault
          ? `translate(${ox} ${oy}) scale(${base.scale})`
          : `translate(${(ox + dx).toFixed(2)} ${(oy + dy).toFixed(2)}) scale(${base.scale}) ` +
            `translate(${px} ${py}) rotate(${totalAngle.toFixed(2)}) scale(${earScale.toFixed(3)}) translate(${-px} ${-py})`;
        if (earRig.group.getAttribute('transform') !== transform) {
          earRig.group.setAttribute('transform', transform);
        }

        if (useOfficialSwap) {
          if (effectivePose === 'normal') {
            earRig.origWrap.removeAttribute('display');
            for (const sw of Object.values(earRig.stateWraps)) sw.setAttribute('display', 'none');
          } else {
            earRig.origWrap.setAttribute('display', 'none');
            for (const [pKey, sw] of Object.entries(earRig.stateWraps)) {
              if (pKey === effectivePose) sw.removeAttribute('display');
              else sw.setAttribute('display', 'none');
            }
          }
          earRig.styleGroup.setAttribute('display', 'none');
          const manualMoved = Math.abs(userAngle) > 4 || Math.abs(earX) > 0.5 || Math.abs(earY) > 0.5;
          if (manualMoved && coat) {
            earRig.cap.setAttribute('fill', coat.coat);
            earRig.cap.removeAttribute('display');
          } else {
            earRig.cap.setAttribute('display', 'none');
          }
          continue;
        }

        // Hide official state swaps when using non-default ear styles (changeling / fluffy / bat)
        for (const sw of Object.values(earRig.stateWraps || {})) sw.setAttribute('display', 'none');

        if (!coat) continue;

        if (style === 'changeling' && library.changelingEars) {
          const ceKey = earRig.is3q ? '3q' : 'side';
          const ce = library.changelingEars[ceKey];
          const bundleId = 'base-changeling-ear-' + ceKey;
          if (ce && typeof bundle[bundleId] === 'string') {
            earRig.origWrap.setAttribute('display', 'none');
            earRig.cap.setAttribute('display', 'none');
            const sKey = `changeling|${ceKey}|${earRig.isFar}`;
            if (sKey !== earRig.lastStyleKey) {
              earRig.styleGroup.replaceChildren();
              const evb = earRig.earViewBox;
              const earH = evb ? evb[3] : (ce.refEarHeight || 67.2);
              const ratio = earH / (ce.refEarHeight || 67.2);
              const [offX, offY] = ce.offsetFromPivot || [0, 0];
              const [ax, ay] = ce.anchor;
              const sx = earRig.isFar ? -(ratio * 0.84) : ratio;
              const sy = ratio;
              const tx = px + (earRig.isFar ? -offX * ratio * 0.72 : offX * ratio);
              const ty = py + offY * ratio;
              const wrap = element('g', {
                transform: `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(${(-ax).toFixed(2)} ${(-ay).toFixed(2)})`
              });
              const svg = openSvg(bundleId);
              const artwork = putArtwork(svg, wrap, currentDefs || stage.firstChild);
              earRig.changelingEntries = colors.capture(artwork, ce.colorSlots);
              earRig.styleGroup.append(wrap);
              earRig.lastStyleKey = sKey;
            }
            if (earRig.changelingEntries) {
              const earCoat = earRig.isFar ? { ...coat, coat: coat.coatFar } : coat;
              colors.recolor(earRig.changelingEntries, { slot: 'base-ear', colorSlots: ce.colorSlots }, state, earCoat);
            }
            earRig.styleGroup.removeAttribute('display');
            continue;
          }
        }

        if (style === 'bat') {
          earRig.origWrap.setAttribute('display', 'none');
        } else {
          earRig.origWrap.removeAttribute('display');
        }
        const needCap = Math.abs(totalAngle) > 4 || Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5;
        if (needCap) {
          earRig.cap.setAttribute('fill', coat.coat);
          earRig.cap.removeAttribute('display');
        } else {
          earRig.cap.setAttribute('display', 'none');
        }
        if (style === 'fluffy' || style === 'bat') {
          const sKey = `${style}|${earRig.isFar}|${coat.coat}|${coat.coatOutline}|${coat.coatFar}`;
          if (sKey !== earRig.lastStyleKey) {
            const nodes = buildEarStyleNodes(style, earRig.earViewBox, coat);
            if (earRig.isFar && earRig.earViewBox) {
              const cx = earRig.earViewBox[0] + earRig.earViewBox[2] / 2;
              const mirror = element('g', {
                transform: `translate(${(2 * cx).toFixed(2)} 0) scale(-1 1)`
              });
              mirror.append(...nodes);
              earRig.styleGroup.replaceChildren(mirror);
            } else {
              earRig.styleGroup.replaceChildren(...nodes);
            }
            earRig.changelingEntries = null;
            earRig.lastStyleKey = sKey;
          }
          earRig.styleGroup.removeAttribute('display');
        } else {
          earRig.styleGroup.setAttribute('display', 'none');
        }
      }
    }

    function triggerEarFlick() {
      if (!earRigs.length || !lastState || !lastBase) return;
      clearEarFlick();
      for (const frame of earFlickFrames) {
        const timer = setTimeout(() => {
          earFlickAngle = frame.angle;
          applyEarTransform(lastState, lastBase, lastCoat);
        }, frame.delay);
        earFlickTimers.push(timer);
      }
    }

    function addBoneWrap(boneName, plane, group) {
      const wrap = element('g', { 'data-g4-bone': boneName, 'data-g4-plane': String(plane) });
      if (group) wrap.append(group);
      subject.append(wrap);
      if (!boneGroups.has(boneName)) boneGroups.set(boneName, []);
      boneGroups.get(boneName).push(wrap);
      return wrap;
    }

    function mountVfxPlaceholders(baseName, base, defs, is3q, hornInfo) {
      const ps = base.partScale || 1;
      const prefix = 'g4-vfx-' + ++nextMount + '-';

      // Soft warm pink radial blush gradient
      const blushGradId = prefix + 'blush';
      const blushGrad = element('radialGradient', { id: blushGradId, cx: '50%', cy: '50%', r: '50%' });
      blushGrad.append(
        element('stop', { offset: '0%', 'stop-color': '#ff6699', 'stop-opacity': '0.72' }),
        element('stop', { offset: '56%', 'stop-color': '#ff86b0', 'stop-opacity': '0.40' }),
        element('stop', { offset: '100%', 'stop-color': '#ff9ec0', 'stop-opacity': '0' })
      );
      defs.append(blushGrad);

      // Magic horn radial glow gradient (stop colors updated dynamically!)
      const magicGradId = prefix + 'magic';
      const magicGrad = element('radialGradient', { id: magicGradId, cx: '50%', cy: '50%', r: '50%' });
      const magicStop0 = element('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.88' });
      const magicStop1 = element('stop', { offset: '38%', 'stop-color': '#7dd1f5', 'stop-opacity': '0.62' });
      const magicStop2 = element('stop', { offset: '100%', 'stop-color': '#7dd1f5', 'stop-opacity': '0' });
      magicGrad.append(magicStop0, magicStop1, magicStop2);
      defs.append(magicGrad);

      // Blush group (mounted on head at plane 115, built once per structure!)
      const blushGroup = element('g', { 'data-g4-vfx': 'blush', display: 'none' });
      const f = n => Number(n.toFixed(2));
      function addBlushPatch(cx, cy, rx, ry) {
        blushGroup.append(element('ellipse', {
          cx: f(cx), cy: f(cy), rx: f(rx), ry: f(ry), fill: `url(#${blushGradId})`
        }));
        const hatchY0 = cy - ry * 0.28;
        const hatchY1 = cy + ry * 0.30;
        for (const off of [-0.36, 0, 0.36]) {
          const hx = cx + rx * off;
          blushGroup.append(element('line', {
            x1: f(hx + rx * 0.08), y1: f(hatchY0),
            x2: f(hx - rx * 0.12), y2: f(hatchY1),
            stroke: '#e85a8a', 'stroke-width': f(Math.max(0.85, 1.05 * ps)),
            'stroke-linecap': 'round', opacity: '0.45'
          }));
        }
      }
      if (is3q && base.head3q?.eyeNear3qViewBox && base.head3q?.eyeFar3qViewBox) {
        const [ox, oy] = base.origin;
        const sc = base.scale;
        const nvb = base.head3q.eyeNear3qViewBox;
        const fvb = base.head3q.eyeFar3qViewBox;
        const ncx = ox + (nvb[0] + nvb[2] * 0.56) * sc;
        const ncy = oy + (nvb[1] + nvb[3] * 1.06) * sc;
        const fcx = ox + (fvb[0] + fvb[2] * 0.42) * sc;
        const fcy = oy + (fvb[1] + fvb[3] * 1.04) * sc;
        addBlushPatch(ncx, ncy, 11.8 * ps, 6.0 * ps);
        addBlushPatch(fcx, fcy, 8.6 * ps, 4.9 * ps);
      } else {
        const [ex, ey] = base.anchors.eye;
        const [mx, my] = base.anchors.mouth;
        const bx = ex + 6.0 * ps;
        const by = (ey + my) * 0.5 + 4.5 * ps;
        addBlushPatch(bx, by, 11.8 * ps, 6.0 * ps);
      }

      const heartsGroup = element('g', { 'data-g4-vfx': 'hearts', display: 'none' });
      const zzzGroup = element('g', { 'data-g4-vfx': 'sleepZzz', display: 'none' });
      const magicBackGroup = element('g', { 'data-g4-vfx': 'magic-back', display: 'none' });
      const magicFrontGroup = element('g', { 'data-g4-vfx': 'magic-front', display: 'none' });
      const etherealManeGroup = element('g', { 'data-g4-vfx': 'ethereal-mane', display: 'none' });
      const etherealTailGroup = element('g', { 'data-g4-vfx': 'ethereal-tail', display: 'none' });

      // Pre-build horn magic aura silhouette from actual equipped horn SVG!
      let hornAuraPaths = [];
      let hornAuraInnerPaths = [];
      let hornAuraWrap = null;
      if (hornInfo) {
        const auraSvg = openSvg(hornInfo.piece.bundleKey);
        hornAuraWrap = element('g', { 'data-g4-magic-aura-wrap': '' });
        const innerWrap = element('g', { 'data-g4-magic-inner-wrap': '' });
        const rawCopy = element('g');
        putArtwork(auraSvg, rawCopy, defs);
        const cloneOutline = rawCopy.cloneNode(true);
        const cloneInner = rawCopy.cloneNode(true);
        for (const node of [cloneOutline, ...cloneOutline.querySelectorAll('*')]) {
          if (node.localName === 'path' || node.localName === 'polygon' || node.localName === 'ellipse' || node.localName === 'circle') {
            node.setAttribute('fill', '#7dd1f5');
            node.setAttribute('fill-opacity', '0.35');
            node.setAttribute('stroke', '#7dd1f5');
            node.setAttribute('stroke-width', '9.5');
            node.setAttribute('stroke-linejoin', 'round');
            node.setAttribute('stroke-linecap', 'round');
            hornAuraPaths.push(node);
          }
        }
        for (const node of [cloneInner, ...cloneInner.querySelectorAll('*')]) {
          if (node.localName === 'path' || node.localName === 'polygon' || node.localName === 'ellipse' || node.localName === 'circle') {
            node.setAttribute('fill', 'none');
            node.setAttribute('stroke', '#ffffff');
            node.setAttribute('stroke-width', '3.5');
            node.setAttribute('stroke-linejoin', 'round');
            node.setAttribute('stroke-linecap', 'round');
            node.setAttribute('opacity', '0.68');
            hornAuraInnerPaths.push(node);
          }
        }
        hornAuraWrap.append(cloneOutline);
        innerWrap.append(cloneInner);
        magicBackGroup.append(hornAuraWrap, innerWrap);
        hornAuraWrap._innerWrap = innerWrap;
      }

      return {
        blushGroup,
        heartsGroup,
        zzzGroup,
        magicBackGroup,
        magicFrontGroup,
        magicGradId,
        magicStop0,
        magicStop1,
        magicStop2,
        hornAuraWrap,
        hornAuraPaths,
        etherealManeGroup,
        etherealTailGroup,
        lastMagicColor: '',
        ps
      };
    }

    function updateVfx(baseName, base, state, pose, timeSec) {
      if (!vfxNodes || !base) return;
      const f = n => Number(n.toFixed(2));
      const ps = vfxNodes.ps;
      const ovSet = new Set(effectiveOverlays());
      if (pose?.expressionEffect?.autoZzz) ovSet.add('sleepZzz');

      // 1. Blush
      if (ovSet.has('blush')) vfxNodes.blushGroup.removeAttribute('display');
      else vfxNodes.blushGroup.setAttribute('display', 'none');

      // 2. Hearts (animated floating pink hearts near forehead/cheek)
      if (!ovSet.has('hearts')) {
        vfxNodes.heartsGroup.setAttribute('display', 'none');
      } else {
        const [ex, ey] = base.anchors.eye;
        const baseX = ex - 25 * ps;
        const baseY = ey - 9 * ps;
        const palette = ['#ff4f8b', '#ff79aa', '#ff9ec2'];
        const nodes = [];
        for (let i = 0; i < 3; i++) {
          const u = (((timeSec * 0.58 + i * 0.333) % 1) + 1) % 1;
          const x = baseX + (i - 1) * 12.5 * ps + Math.sin(u * Math.PI * 2 + i * 1.4) * 4.8 * ps;
          const y = baseY - u * 26 * ps - i * 3.5 * ps;
          const s = (6.4 + (i === 1 ? 1.8 : 0)) * ps * (0.78 + 0.28 * Math.sin(u * Math.PI));
          const op = Math.min(1, Math.sin(u * Math.PI) * 1.45);
          if (op < 0.04) continue;
          nodes.push(element('path', {
            d: heartPath(x, y, s),
            fill: palette[i],
            stroke: '#c92a63',
            'stroke-width': f(0.95 * ps),
            opacity: op.toFixed(3)
          }));
          nodes.push(element('circle', {
            cx: f(x - s * 0.34), cy: f(y - s * 0.28), r: f(s * 0.18),
            fill: '#ffffff', opacity: (op * 0.78).toFixed(3)
          }));
        }
        vfxNodes.heartsGroup.replaceChildren(...nodes);
        vfxNodes.heartsGroup.removeAttribute('display');
      }

      // 3. Sleep Zzz (animated drifting pastel Z z z above head)
      if (!ovSet.has('sleepZzz')) {
        vfxNodes.zzzGroup.setAttribute('display', 'none');
      } else {
        const [hx, hy] = base.anchors.hat;
        const baseX = hx - 10 * ps;
        const baseY = hy - 6 * ps;
        const nodes = [];
        for (let i = 0; i < 3; i++) {
          const u = (((timeSec * 0.42 + i * 0.333) % 1) + 1) % 1;
          const x = baseX - u * 16 * ps + Math.sin(u * Math.PI * 2 + i) * 3.2 * ps;
          const y = baseY - u * 24 * ps;
          const sz = (5.6 + u * 5.2) * ps;
          const op = Math.min(1, Math.sin(u * Math.PI) * 1.55);
          if (op < 0.04) continue;
          const d = zGlyphPath(x, y, sz);
          nodes.push(element('path', {
            d, fill: 'none', stroke: '#ffffff', 'stroke-width': f(sz * 0.44),
            'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: (op * 0.85).toFixed(3)
          }));
          nodes.push(element('path', {
            d, fill: 'none', stroke: '#6c7ae0', 'stroke-width': f(sz * 0.24),
            'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op.toFixed(3)
          }));
        }
        vfxNodes.zzzGroup.replaceChildren(...nodes);
        vfxNodes.zzzGroup.removeAttribute('display');
      }

      // 4. Horn Magic Glow (glowing aura around actual horn + radial halo + orbiting sparkles)
      const magicOn = effectiveMagicGlow() && Boolean(hornMountMeta);
      if (!magicOn) {
        vfxNodes.magicBackGroup.setAttribute('display', 'none');
        vfxNodes.magicFrontGroup.setAttribute('display', 'none');
      } else {
        const mCol = effectiveMagicColor();
        const pulse = 0.84 + 0.16 * Math.sin(timeSec * 5.2);
        if (vfxNodes.lastMagicColor !== mCol) {
          vfxNodes.magicStop1.setAttribute('stop-color', mCol);
          vfxNodes.magicStop2.setAttribute('stop-color', mCol);
          for (const p of vfxNodes.hornAuraPaths) {
            p.setAttribute('fill', mCol);
            p.setAttribute('stroke', mCol);
          }
          vfxNodes.lastMagicColor = mCol;
        }
        const hPiece = hornMountMeta.piece;
        const hTrans = partTransform(base, baseName, hPiece, state?.offsets?.horn, currentIs3q);
        if (vfxNodes.hornAuraWrap) {
          vfxNodes.hornAuraWrap.setAttribute('transform', hTrans);
          vfxNodes.hornAuraWrap._innerWrap.setAttribute('transform', hTrans);
        }
        const [hx, hy, hsc] = partPlacement(base, baseName, hPiece, state?.offsets?.horn, currentIs3q);
        const [hvx, hvy, hvw, hvh] = hPiece.viewBox;
        const [hax, hay] = hPiece.anchor;
        const cx = hx + (hvx + hvw * 0.44 - hax) * hsc;
        const cy = hy + (hvy + hvh * 0.44 - hay) * hsc;
        const tipX = hx + (hvx + hvw * 0.18 - hax) * hsc;
        const tipY = hy + (hvy + hvh * 0.14 - hay) * hsc;
        const haloR = Math.max(20, Math.max(hvw, hvh) * hsc * 0.92) * (0.94 + 0.10 * Math.sin(timeSec * 5.2));

        // Keep halo behind horn & sparkles in front
        if (!vfxNodes.haloCircle) {
          vfxNodes.haloCircle = element('circle', { fill: `url(#${vfxNodes.magicGradId})` });
          vfxNodes.magicBackGroup.insertBefore(vfxNodes.haloCircle, vfxNodes.magicBackGroup.firstChild);
        }
        vfxNodes.haloCircle.setAttribute('cx', f(cx));
        vfxNodes.haloCircle.setAttribute('cy', f(cy));
        vfxNodes.haloCircle.setAttribute('r', f(haloR));
        vfxNodes.magicBackGroup.setAttribute('opacity', pulse.toFixed(3));
        vfxNodes.magicBackGroup.removeAttribute('display');

        // 5 orbiting animated 4-point magic sparkles around horn
        const spNodes = [];
        for (let i = 0; i < 5; i++) {
          const ang = timeSec * 2.1 + i * (Math.PI * 2 / 5);
          const orbitRx = (11 + (i % 2) * 5) * ps;
          const orbitRy = (15 + (i % 3) * 3) * ps;
          const sx = (i < 2 ? tipX : cx) + Math.cos(ang) * orbitRx;
          const sy = (i < 2 ? tipY : cy) + Math.sin(ang) * orbitRy * 0.72 - Math.abs(Math.sin(ang * 0.5)) * 4 * ps;
          const tw = 0.5 + 0.5 * Math.sin(timeSec * 6.5 + i * 1.7);
          const r = (2.6 + 3.2 * tw) * ps;
          spNodes.push(element('path', {
            d: sparkle4Path(sx, sy, r),
            fill: i % 2 === 0 ? '#ffffff' : mCol,
            stroke: mCol,
            'stroke-width': f(0.55 * ps),
            opacity: (0.45 + 0.55 * tw).toFixed(3)
          }));
        }
        vfxNodes.magicFrontGroup.replaceChildren(...spNodes);
        vfxNodes.magicFrontGroup.removeAttribute('display');
      }

      // 5. Ethereal Mane & Tail Sparkles (Luna / Celestia)
      const eth = effectiveEthereal();
      if (eth !== 'luna' && eth !== 'celestia') {
        vfxNodes.etherealManeGroup.setAttribute('display', 'none');
        vfxNodes.etherealTailGroup.setAttribute('display', 'none');
      } else {
        const pal = eth === 'luna'
          ? ['#ffffff', '#a8ecff', '#d5ccff', '#8be0ff']
          : ['#fff4a8', '#ffb8e8', '#a8ffea', '#ffffff'];
        const strokeCol = eth === 'luna' ? '#6cbef5' : '#f2c14e';

        // Mane sparkles (head bone)
        const [mfx, mfy] = base.anchors['mane-front'];
        const [mbx, mby] = base.anchors['mane-back'];
        const manePts = [
          [mfx - 12 * ps, mfy - 6 * ps, 1.05],
          [mfx + 4 * ps,  mfy - 12 * ps, 0.85],
          [mfx + 18 * ps, mfy - 2 * ps, 1.15],
          [mbx + 4 * ps,  mby - 12 * ps, 0.95],
          [mbx + 14 * ps, mby + 10 * ps, 1.10],
          [mbx + 6 * ps,  mby + 28 * ps, 0.90],
          [mfx - 20 * ps, mfy + 14 * ps, 0.80],
          [mbx - 6 * ps,  mby + 4 * ps, 0.78]
        ];
        const mNodes = [];
        manePts.forEach(([px, py, sc], idx) => {
          const tw = 0.5 + 0.5 * Math.sin(timeSec * 3.8 + idx * 1.15);
          const dx = Math.sin(timeSec * 1.4 + idx) * 2.2 * ps;
          const dy = Math.cos(timeSec * 1.6 + idx * 0.9) * 2.4 * ps;
          const r = (2.6 + 3.4 * tw) * ps * sc;
          const fill = pal[idx % pal.length];
          mNodes.push(element('path', {
            d: sparkle4Path(px + dx, py + dy, r),
            fill, stroke: strokeCol, 'stroke-width': f(0.45 * ps),
            opacity: (0.48 + 0.52 * tw).toFixed(3)
          }));
          if (idx % 2 === 0) {
            mNodes.push(element('circle', {
              cx: f(px - dx * 1.4 + 4 * ps), cy: f(py + dy + 5 * ps),
              r: f((1.1 + 0.8 * (1 - tw)) * ps), fill: '#ffffff',
              opacity: (0.40 + 0.50 * (1 - tw)).toFixed(3)
            }));
          }
        });
        vfxNodes.etherealManeGroup.replaceChildren(...mNodes);
        vfxNodes.etherealManeGroup.removeAttribute('display');

        // Tail sparkles (tail bone — moves WITH the tail!)
        const [tx, ty] = base.anchors.tail;
        const tailPts = [
          [tx + 6 * ps,  ty - 2 * ps, 0.95],
          [tx + 18 * ps, ty + 14 * ps, 1.15],
          [tx + 24 * ps, ty + 34 * ps, 1.00],
          [tx + 14 * ps, ty + 52 * ps, 0.90],
          [tx + 28 * ps, ty + 62 * ps, 1.05],
          [tx + 8 * ps,  ty + 26 * ps, 0.82]
        ];
        const tNodes = [];
        tailPts.forEach(([px, py, sc], idx) => {
          const tw = 0.5 + 0.5 * Math.sin(timeSec * 3.6 + idx * 1.3 + 0.7);
          const dx = Math.sin(timeSec * 1.5 + idx) * 2.4 * ps;
          const dy = Math.cos(timeSec * 1.3 + idx * 1.1) * 2.2 * ps;
          const r = (2.5 + 3.3 * tw) * ps * sc;
          const fill = pal[(idx + 1) % pal.length];
          tNodes.push(element('path', {
            d: sparkle4Path(px + dx, py + dy, r),
            fill, stroke: strokeCol, 'stroke-width': f(0.45 * ps),
            opacity: (0.48 + 0.52 * tw).toFixed(3)
          }));
          if (idx % 2 === 1) {
            tNodes.push(element('circle', {
              cx: f(px + 5 * ps - dx), cy: f(py - 4 * ps + dy),
              r: f((1.1 + 0.7 * (1 - tw)) * ps), fill: '#ffffff',
              opacity: (0.40 + 0.50 * (1 - tw)).toFixed(3)
            }));
          }
        });
        vfxNodes.etherealTailGroup.replaceChildren(...tNodes);
        vfxNodes.etherealTailGroup.removeAttribute('display');
      }
    }

    function rebuild(baseName, base, picked, markSvg, coat, is3q) {
      clearEarFlick();
      const defs = element('defs');
      currentDefs = defs;
      currentIs3q = is3q;
      subject = element('g', { 'data-g4-subject': '' });
      guideGroup = element('g', { 'data-g4-guide': '', 'pointer-events': 'none', display: 'none' });
      layers = [];
      eyeSlots = [];
      eyeClosedIsFallback = false;
      eyeRigs = [];
      earRigs = [];
      boneGroups = new Map();
      poseLimbWraps = new Map();
      cutieMarkWrap = null;
      poseExprEarPose = null;
      poseEarAngleOffset = 0;
      mouthRig = null;
      wingFlapRig = null;
      vfxNodes = null;
      hornMountMeta = null;
      currentMouthKey = 'default';
      currentWingFlapFrame = null;
      canBlinkEye = !closedEyeIds.has(picked.eye);
      forceEyesClosed = is3q && closedEyeIds.has(picked.eye);

      const effPart = slot => resolvePieceVariant(partById.get(picked[slot]), is3q);
      const baseTransform = `translate(${base.origin.join(' ')}) scale(${base.scale})`;
      const hasRig = Boolean(base.rig) &&
        rigSlotDefs.every(def => typeof bundle[`base-${baseName}-rig-${def.key}`] === 'string');
      const hasSplit90 = !is3q && (
        (hasRig && typeof bundle[`base-${baseName}-head90`] === 'string') ||
        (typeof bundle[`base-${baseName}-body90`] === 'string' && typeof bundle[`base-${baseName}-head90`] === 'string')
      );

      const rawNeck = partById.get(picked.neck);
      const useMultiLimbGarment = Boolean(
        hasRig &&
        rawNeck &&
        Array.isArray(rawNeck.rigParts) &&
        rawNeck.rigParts.length > 0 &&
        (!rawNeck.rigPartsBases || rawNeck.rigPartsBases.includes(baseName))
      );

      const neckPiece = effPart('neck');
      const hatPiece = effPart('hat');
      const frontPiece = effPart('mane-front');
      const hatOverride = hatPiece?.layerOverride;
      const frontOverride = frontPiece?.layerOverride;

      const canSplitHead = is3q || hasSplit90;

      function manePlane(slot, piece) {
        const lo = piece?.layerOverride;
        if (lo === 'behind-body') return slot === 'mane-far' ? 10 : slot === 'mane-front-far' ? 11 : slot === 'mane-front' ? 12 : 13;
        if (lo === 'between-body-head') {
          if (!canSplitHead) return slot === 'mane-far' ? 10 : slot === 'mane-front-far' ? 11 : slot === 'mane-front' ? 12 : 13;
          return slot === 'mane-far' ? 80 : slot === 'mane-front-far' ? 81 : slot === 'mane-front' ? 82 : 83;
        }
        if (lo === 'under-eye') return slot === 'mane-back' ? 130 : 131;
        if (lo === 'above-face') {
          if (slot === 'mane-far' || slot === 'mane-front-far') return 150;
          return slot === 'mane-back' ? 160 : 161;
        }
        if (lo === 'under-ear') return slot === 'mane-back' ? 160 : 161;
        if (lo === 'above-horn-under-ear') return 185;
        if (lo === 'above-ear' || lo === 'above-horn') return slot === 'mane-back' ? 200 : 201;
        if (slot === 'mane-far') return 10;
        if (slot === 'mane-front-far') return 11;
        if (slot === 'mane-back') return canSplitHead ? 83 : 13;
        return 161;
      }

      const bodySlots = hasRig ? rigSlotDefs.map(def => def.slot) : ['base-body90'];
      const rawSlots = is3q
        ? [
          'mane-far', 'wing-back', 'tail', 'mane-back',
          ...bodySlots, 'cutie-mark', 'neck', 'wing',
          'base-ear-far', 'base-head3q', 'face-mark',
          'eye-far', 'eye-near', 'mouth',
          'mane-front', 'horn', 'glasses', 'hat', 'base-ear'
        ]
        : hasSplit90
          ? [
            'mane-far', 'wing-back', 'tail', 'mane-back',
            ...bodySlots, 'cutie-mark', 'neck', 'wing',
            'base-head90', 'face-mark',
            'mouth', 'eye',
            'mane-front', 'horn', 'glasses', 'hat', 'base-ear'
          ]
          : [...library.layers];

      if (picked['mane-front-far']) {
        rawSlots.splice(rawSlots.indexOf('mane-far') + 1, 0, 'mane-front-far');
      }

      function slotPlane(slot) {
        const rigDef = rigSlotMap.get(slot);
        if (rigDef) return rigDef.plane;
        if (slot === 'mane-far' || slot === 'mane-front-far' || slot === 'mane-back' || slot === 'mane-front') {
          return manePlane(slot, effPart(slot));
        }
        if (slot === 'tail') return 20;
        if (slot === 'wing-back') return 30;
        if (slot === 'base-body90' || slot === 'base') return 40;
        if (slot === 'cutie-mark') return hasRig ? 43.2 : 50;
        if (slot === 'neck') return neckPiece?.layerOverride === 'above-mane' ? 220 : 60;
        if (slot === 'wing') return 70;
        if (slot === 'base-ear-far') return 90;
        if (slot === 'base-head90' || slot === 'base-head3q') return 100;
        if (slot === 'face-mark') return 110;
        if (slot === 'mouth') return 120;
        if (slot === 'eye' || slot === 'eye-far') return 140;
        if (slot === 'eye-near') return 141;
        if (slot === 'base-ear') return 190;
        if (slot === 'glasses') return 230;
        if (slot === 'hat') {
          if (hatOverride === 'behind-head') return 95;
          if (hatOverride === 'above-ear' || hatOverride === 'above-ear-under-horn' || hatPiece?.hornAboveHat) {
            return 240;
          }
          return 170;
        }
        if (slot === 'horn') {
          if (hatOverride === 'above-ear-under-horn' || hatPiece?.hornAboveHat) return 250;
          if (frontOverride === 'above-horn-under-ear') return 180;
          if (frontOverride === 'above-horn') return 195;
          return 210;
        }
        return 100;
      }

      function boneForSlot(slot, piece) {
        const rigDef = rigSlotMap.get(slot);
        if (rigDef) return rigDef.bone;
        if (slot === 'cutie-mark') return base.rig?.cutieParent || 'hindLegNearUpper';
        if (slot === 'tail') return 'tail';
        if (slot === 'wing-back') return 'wingBack';
        if (slot === 'wing') return 'wing';
        if (slot === 'neck') return piece?.rigBone || 'neck';
        if (slot === 'base-body90' || slot === 'base') return 'torso';
        return 'head';
      }

      // Build unified render queue (normal slots + multi-limb garment rigParts + VFX slots!)
      const renderItems = [];
      let itemIdx = 0;
      for (const slot of rawSlots) {
        if (slot === 'neck' && useMultiLimbGarment) {
          for (const rp of rawNeck.rigParts) {
            renderItems.push({ kind: 'garment-rig', slot: 'neck', rp, parent: rawNeck, plane: rp.plane, idx: itemIdx++ });
          }
          continue;
        }
        renderItems.push({ kind: 'slot', slot, plane: slotPlane(slot), idx: itemIdx++ });
      }

      // Prepare Horn metadata for Magic Glow
      const rawHorn = picked.horn ? partById.get(picked.horn) : null;
      if (rawHorn && rawHorn.slot === 'horn') {
        hornMountMeta = {
          piece: resolvePieceVariant(rawHorn, is3q),
          plane: slotPlane('horn')
        };
      }
      vfxNodes = mountVfxPlaceholders(baseName, base, defs, is3q, hornMountMeta);

      // Inject VFX mounts at their exact anatomical planes
      renderItems.push({ kind: 'vfx', bone: 'tail', plane: 22, node: vfxNodes.etherealTailGroup, idx: itemIdx++ });
      renderItems.push({ kind: 'vfx', bone: 'head', plane: 115, node: vfxNodes.blushGroup, idx: itemIdx++ });
      if (hornMountMeta) {
        renderItems.push({ kind: 'vfx', bone: 'head', plane: hornMountMeta.plane - 0.5, node: vfxNodes.magicBackGroup, idx: itemIdx++ });
        renderItems.push({ kind: 'vfx', bone: 'head', plane: hornMountMeta.plane + 0.5, node: vfxNodes.magicFrontGroup, idx: itemIdx++ });
      }
      renderItems.push({ kind: 'vfx', bone: 'head', plane: 254, node: vfxNodes.etherealManeGroup, idx: itemIdx++ });
      renderItems.push({ kind: 'vfx', bone: 'head', plane: 255, node: vfxNodes.heartsGroup, idx: itemIdx++ });
      renderItems.push({ kind: 'vfx', bone: 'head', plane: 256, node: vfxNodes.zzzGroup, idx: itemIdx++ });

      // Inject 8-frame official DHX Wing Flap overlays for feathered pegasus/alicorn wings (bound to torso so zero double-rotation!)
      const hasWingFlap = Boolean(
        picked.wing &&
        featheredFlapWingIds.has(picked.wing) &&
        library.wingFlap?.frames?.length &&
        library.wingFlap.frames.every(fm => typeof bundle[fm.near.bundleKey] === 'string' && typeof bundle[fm.back.bundleKey] === 'string')
      );
      if (hasWingFlap) {
        wingFlapRig = { staticNear: null, staticBack: null, nearFrames: [], backFrames: [] };
        renderItems.push({ kind: 'wing-flap', side: 'back', bone: 'torso', plane: 30.2, idx: itemIdx++ });
        renderItems.push({ kind: 'wing-flap', side: 'near', bone: 'torso', plane: 70.2, idx: itemIdx++ });
      }

      // Pre-mount official DHX folded Sit/Lie limbs at exact z-planes (hidden in standing poses!)
      const hasPoseLimbs = Boolean(
        hasRig &&
        base.rig.poseFiles &&
        poseLimbDefs.every(def => typeof bundle[`base-${baseName}-rig-${def.key}`] === 'string')
      );
      if (hasPoseLimbs) {
        for (const def of poseLimbDefs) {
          renderItems.push({ kind: 'pose-limb', def, plane: def.plane, idx: itemIdx++ });
        }
      }

      renderItems.sort((a, b) => a.plane - b.plane || a.idx - b.idx);

      const fallbackIris = is3q && picked.eye && picked.eye !== base.defaultParts?.eye
        ? (partById.get(picked.eye)?.colorSlots?.iris?.[0] || null)
        : null;

      for (const item of renderItems) {
        if (item.kind === 'vfx') {
          addBoneWrap(item.bone, item.plane, item.node);
          continue;
        }
        if (item.kind === 'pose-limb') {
          const def = item.def;
          const id = `base-${baseName}-rig-${def.key}`;
          const piece = { id, slot: 'base', colorSlots: base.colorMap };
          const wrap = element('g', {
            'data-g4-bone': def.bone,
            'data-g4-plane': String(def.plane),
            'data-g4-pose-limb': def.key,
            display: 'none'
          });
          const group = element('g', { 'data-g4-part': id });
          const artwork = putArtwork(openSvg(id), group, defs);
          const entries = colors.capture(artwork, piece.colorSlots);
          wrap.append(group);
          subject.append(wrap);
          poseLimbWraps.set(def.bone, { wrap, def });
          layers.push({ piece, group, boneWrap: wrap, boneName: def.bone, plane: def.plane, entries, baseTransform, isEarLayer: false });
          continue;
        }
        if (item.kind === 'wing-flap') {
          const isBack = item.side === 'back';
          const wrap = addBoneWrap(item.bone, item.plane, null);
          wrap.setAttribute('data-g4-wing-flap', item.side);
          for (let fi = 0; fi < library.wingFlap.frames.length; fi++) {
            const fm = library.wingFlap.frames[fi];
            const side = isBack ? fm.back : fm.near;
            const piece = {
              id: side.bundleKey,
              slot: isBack ? 'wing-back' : 'wing',
              viewBox: side.viewBox,
              anchor: side.anchor,
              targetWidth: side.targetWidth,
              inheritCoat: true,
              colorSlots: side.colorSlots,
              baseOffsets: side.baseOffsets
            };
            const group = element('g', {
              'data-g4-wing-flap-frame': String(fi),
              'data-g4-part': piece.id,
              display: 'none'
            });
            const artwork = putArtwork(openSvg(side.bundleKey), group, defs);
            const entries = colors.capture(artwork, piece.colorSlots);
            wrap.append(group);
            layers.push({ piece, group, boneWrap: wrap, boneName: item.bone, plane: item.plane, entries, baseTransform: null, isEarLayer: false });
            if (isBack) wingFlapRig.backFrames.push(group);
            else wingFlapRig.nearFrames.push(group);
          }
          continue;
        }
        if (item.kind === 'garment-rig') {
          const rp = item.rp;
          const parent = item.parent;
          const piece = {
            id: rp.key,
            slot: 'neck',
            viewBox: rp.viewBox,
            anchor: rp.anchor,
            targetWidth: rp.targetWidth,
            baseOffsets: rp.baseOffsets || parent.baseOffsets,
            baseTypes: parent.baseTypes,
            colorSlots: rp.colorSlots,
            inheritCoat: parent.inheritCoat
          };
          const svg = openSvg(rp.key);
          const group = element('g', {
            'data-g4-layer': 'neck',
            'data-g4-part': rp.key,
            'data-g4-garment-parent': parent.id
          });
          const artwork = putArtwork(svg, group, defs);
          const entries = colors.capture(artwork, piece.colorSlots);
          const boneWrap = addBoneWrap(rp.bone, item.plane, group);
          layers.push({ piece, group, boneWrap, boneName: rp.bone, plane: item.plane, entries, baseTransform: null, isEarLayer: false });
          continue;
        }

        const { slot, plane } = item;
        let piece = null;
        let svg = null;
        let fixedTransform = null;

        const rigDef = rigSlotMap.get(slot);
        if (rigDef) {
          const id = `base-${baseName}-rig-${rigDef.key}`;
          piece = { id, slot: rigDef.isShadow ? 'rig-shadow' : 'base', colorSlots: rigDef.isShadow ? {} : base.colorMap };
          svg = openSvg(id);
          fixedTransform = baseTransform;
        } else if (slot === 'base-body90' || slot === 'base-head90' || slot === 'base-head3q') {
          const suffix = slot === 'base-body90' ? 'body90' : slot === 'base-head90' ? 'head90' : 'head3q';
          const id = `base-${baseName}-${suffix}`;
          piece = { id, slot: 'base', colorSlots: base.colorMap };
          svg = openSvg(id);
          fixedTransform = baseTransform;
        } else if (is3q && (slot === 'base-ear-far' || slot === 'base-ear')) {
          const isFar = slot === 'base-ear-far';
          const id = `base-${baseName}-${isFar ? 'ear-far-3q' : 'ear-near-3q'}`;
          piece = { id, slot: 'base-ear', colorSlots: base.colorMap };
          svg = openSvg(id);
          fixedTransform = baseTransform;
        } else if (is3q && (slot === 'eye-far' || slot === 'eye-near')) {
          const isFar = slot === 'eye-far';
          const sideKey = isFar ? 'far' : 'near';
          const id = `base-${baseName}-${isFar ? 'eye-far-3q' : 'eye-near-3q'}`;
          piece = {
            id,
            slot: 'eye',
            viewBox: isFar ? base.head3q.eyeFar3qViewBox : base.head3q.eyeNear3qViewBox,
            colorSlots: base.head3q.eyeColorSlots3q?.[sideKey] || {},
            eyeMeta: base.head3q.eyeMeta3q?.[sideKey] || null,
            sharedEyeColor: true,
            fallbackEyeColor: fallbackIris
          };
          svg = openSvg(id);
          fixedTransform = baseTransform;
        } else if (is3q && slot === 'mouth') {
          if (!picked.mouth) continue;
          const mood = resolveMouthMood(picked.mouth);
          const availMouths = base.head3q.mouths3q || {};
          const chosenMood = Object.hasOwn(availMouths, mood) ? mood : 'default';
          const id = `base-${baseName}-mouth-3q-${chosenMood}`;
          piece = {
            id,
            slot: 'mouth',
            inheritCoat: true,
            colorSlots: base.head3q.mouthColorMap || base.colorMap
          };
          svg = openSvg(id);
          fixedTransform = baseTransform;
        } else if (is3q && slot === 'face-mark' && isFrecklesMark(picked['face-mark']) && base.head3q.freckles3qFile) {
          const id = `base-${baseName}-freckles-3q`;
          piece = { id, slot: 'face-mark', colorSlots: {} };
          svg = openSvg(id);
          fixedTransform = baseTransform;
        } else if (!is3q && (slot === 'base' || slot === 'base-ear')) {
          if (slot === 'base-ear' && !base.earFile) continue;
          const id = 'base-' + baseName + (slot === 'base-ear' ? '-ear' : '');
          piece = { id, slot, colorSlots: base.colorMap };
          svg = openSvg(id);
          fixedTransform = baseTransform;
        } else if (slot === 'cutie-mark' && markSvg) {
          svg = markSvg;
          const viewBox = viewBoxOf(svg);
          const [x, y, width, height] = viewBox;
          piece = {
            id: 'custom-mark', slot, viewBox, anchor: [x + width / 2, y + height / 2],
            targetWidth: markSize * width / Math.max(width, height)
          };
        } else {
          const expectedSlot = slot === 'mane-front-far' ? 'mane-far' : slot;
          const raw = partById.get(picked[slot]);
          if (!raw || raw.slot !== expectedSlot) continue;
          piece = resolvePieceVariant(raw, is3q);
          svg = openSvg(piece.bundleKey);
        }

        const boneName = boneForSlot(slot, piece);
        const group = element('g', { 'data-g4-layer': slot, 'data-g4-part': piece.id });
        const artwork = putArtwork(svg, group, defs);
        const entries = colors.capture(artwork, piece.colorSlots);
        const boneWrap = addBoneWrap(boneName, plane, group);
        if (slot === 'cutie-mark') cutieMarkWrap = boneWrap;
        layers.push({ piece, group, boneWrap, boneName, plane, entries, baseTransform: fixedTransform, isEarLayer: slot === 'base-ear' || slot === 'base-ear-far' });

        if (wingFlapRig && slot === 'wing') wingFlapRig.staticNear = group;
        if (wingFlapRig && slot === 'wing-back') wingFlapRig.staticBack = group;

        if (slot === 'eye' || slot === 'eye-far' || slot === 'eye-near') {
          const isFar = slot === 'eye-far';
          const rig = setupEyeRig(group, piece, entries, isFar);
          if (rig) eyeRigs.push(rig);
          const blinkGroup = slot === 'eye'
            ? mountBlinkLayer(baseName, base, defs, coat, null, 'base-blink', boneWrap)
            : mountBlinkLayer(
                baseName, base, defs, coat,
                `base-${baseName}-${isFar ? 'blink-far-3q' : 'blink-near-3q'}`,
                isFar ? 'base-blink-far' : 'base-blink-near',
                boneWrap
              );
          const squintGroup = element('g', { 'data-g4-eye-squint': isFar ? 'far' : 'near', display: 'none' });
          boneWrap.append(squintGroup);
          layers.push({ piece: { ...piece, colorSlots: {} }, group: squintGroup, boneWrap, boneName, plane, entries: [], baseTransform: fixedTransform, isEarLayer: false });
          eyeSlots.push({
            isFar,
            openGroup: group,
            blinkGroup,
            squintGroup,
            eyeRig: rig,
            viewBox: piece.viewBox || null,
            lastSquintKey: ''
          });
        } else if (slot === 'mouth') {
          mouthRig = mountTalkAlternates(baseName, base, defs, coat, is3q, boneWrap, group);
        } else if (slot === 'base-ear' || slot === 'base-ear-far') {
          const isFar = slot === 'base-ear-far';
          const pivot = is3q
            ? (isFar ? base.head3q.earPivots3q.far : base.head3q.earPivots3q.near)
            : base.earPivot;
          const evb = is3q
            ? (isFar ? base.head3q.earFar3qViewBox : base.head3q.earNear3qViewBox)
            : base.earViewBox;
          const earRig = setupEarRig(group, baseName, base, pivot, evb, is3q, isFar, defs);
          if (earRig.stateEntries.length) entries.push(...earRig.stateEntries);
          earRigs.push(earRig);
        }
      }
      stage.replaceChildren(defs, subject, guideGroup);
    }

    function applyMouthKey(key) {
      if (!mouthRig) return;
      const effective = (key && key !== 'default' && mouthRig.alts[key]) ? key : 'default';
      if (effective === currentMouthKey) return;
      currentMouthKey = effective;
      const visibleAlt = effective === 'default' ? null : mouthRig.alts[effective];
      if (!visibleAlt) {
        mouthRig.main.removeAttribute('display');
        for (const alt of new Set(Object.values(mouthRig.alts))) alt.setAttribute('display', 'none');
      } else {
        mouthRig.main.setAttribute('display', 'none');
        for (const alt of new Set(Object.values(mouthRig.alts))) {
          if (alt === visibleAlt) alt.removeAttribute('display');
          else alt.setAttribute('display', 'none');
        }
      }
    }

    function applyWingFlapFrame(frameIdx) {
      if (!wingFlapRig) return;
      const eff = Number.isInteger(frameIdx) && frameIdx >= 0 && frameIdx < wingFlapRig.nearFrames.length
        ? frameIdx
        : null;
      if (eff === currentWingFlapFrame) return;
      currentWingFlapFrame = eff;
      if (eff === null) {
        if (wingFlapRig.staticNear) wingFlapRig.staticNear.removeAttribute('display');
        if (wingFlapRig.staticBack) wingFlapRig.staticBack.removeAttribute('display');
        for (const g of wingFlapRig.nearFrames) g.setAttribute('display', 'none');
        for (const g of wingFlapRig.backFrames) g.setAttribute('display', 'none');
      } else {
        if (wingFlapRig.staticNear) wingFlapRig.staticNear.setAttribute('display', 'none');
        if (wingFlapRig.staticBack) wingFlapRig.staticBack.setAttribute('display', 'none');
        wingFlapRig.nearFrames.forEach((g, idx) => {
          if (idx === eff) g.removeAttribute('display');
          else g.setAttribute('display', 'none');
        });
        wingFlapRig.backFrames.forEach((g, idx) => {
          if (idx === eff) g.removeAttribute('display');
          else g.setAttribute('display', 'none');
        });
      }
    }

    function applyCurrentPose() {
      const runtime = getRigRuntime();
      const expr = effectiveExpression();
      const ovs = effectiveOverlays();
      const hasTears = ovs.includes('tears');
      const hasCry = ovs.includes('cry');

      let pose = null;
      if (runtime && lastBase?.rig) {
        pose = runtime.evaluatePose(lastBase, animClip, animTime, { talk: animTalk, expression: expr });
      }

      const hiddenBones = new Set(pose?.hiddenBones || []);
      const poseLimbMode = pose?.poseLimbMode || 'stand';
      const poseLimbMats = pose?.poseLimbMatrices || null;

      if (!pose || (animClip === 'static' && Math.abs(pose.expressionEffect?.headTiltOffset || 0) < 1e-5)) {
        for (const nodes of boneGroups.values()) {
          for (const node of nodes) {
            if (node.hasAttribute('transform')) node.removeAttribute('transform');
            if (node.hasAttribute('opacity')) node.removeAttribute('opacity');
            if (node.getAttribute('display') === 'none') node.removeAttribute('display');
          }
        }
        for (const { wrap } of poseLimbWraps.values()) {
          if (wrap.getAttribute('display') !== 'none') wrap.setAttribute('display', 'none');
          if (wrap.hasAttribute('transform')) wrap.removeAttribute('transform');
        }
      } else {
        for (const [boneName, nodes] of boneGroups.entries()) {
          const hideThisBone = hiddenBones.has(boneName);
          const defaultM = pose.stageMatrices[boneName];
          const defaultAttr = runtime.toSvgMatrix(defaultM);
          for (const node of nodes) {
            const isCutie = node === cutieMarkWrap;
            if (hideThisBone && !isCutie) {
              if (node.getAttribute('display') !== 'none') node.setAttribute('display', 'none');
              continue;
            }
            if (node.getAttribute('display') === 'none') node.removeAttribute('display');
            const attr = isCutie && pose.stageMatrices.cutieMark
              ? runtime.toSvgMatrix(pose.stageMatrices.cutieMark)
              : defaultAttr;
            if (attr) {
              if (node.getAttribute('transform') !== attr) node.setAttribute('transform', attr);
            } else if (node.hasAttribute('transform')) {
              node.removeAttribute('transform');
            }
            if (boneName === 'shadow') {
              if (pose.shadowOpacity < 0.999) {
                const op = pose.shadowOpacity.toFixed(3);
                if (node.getAttribute('opacity') !== op) node.setAttribute('opacity', op);
              } else if (node.hasAttribute('opacity')) {
                node.removeAttribute('opacity');
              }
            }
          }
        }
        for (const [boneName, { wrap, def }] of poseLimbWraps.entries()) {
          const active = poseLimbMode === def.mode && poseLimbMats && Boolean(poseLimbMats[boneName]);
          if (!active) {
            if (wrap.getAttribute('display') !== 'none') wrap.setAttribute('display', 'none');
            if (wrap.hasAttribute('transform')) wrap.removeAttribute('transform');
            continue;
          }
          if (wrap.getAttribute('display') === 'none') wrap.removeAttribute('display');
          const attr = runtime.toSvgMatrix(poseLimbMats[boneName]);
          if (attr) {
            if (wrap.getAttribute('transform') !== attr) wrap.setAttribute('transform', attr);
          } else if (wrap.hasAttribute('transform')) {
            wrap.removeAttribute('transform');
          }
        }
      }

      // Wing flap frame swap
      applyWingFlapFrame(pose ? pose.wingFlapFrame : null);

      // Mouth selection priority: Talk > Expression > PoseHint > Default
      const talkKey = animTalk && pose && pose.talkPhase !== 'default' ? pose.talkPhase : null;
      const exprMouth = pose?.expressionEffect?.mouthMood || null;
      const poseMouth = pose?.poseMouthHint || null;
      applyMouthKey(talkKey || exprMouth || poseMouth || 'default');

      // Eyes + tears + cry
      const eyeMode = pose?.expressionEffect?.eyeMode || 'open';
      if (lastState) {
        applyEyeDetail(lastState, eyeMode === 'wide' ? 0.84 : 1);
      }
      updateEyeExpressionArtwork(eyeMode, expr, lastCoat, hasTears, hasCry, animTime);

      // Ears react via official DHX frame-swap (earPose) + subtle secondary micro-bounce
      const nextEarOffset = pose ? (pose.earAngleOffset || 0) : 0;
      const nextExprEarPose = pose?.expressionEffect?.earPose || null;
      if (
        (Math.abs(nextEarOffset - poseEarAngleOffset) > 0.05 || nextExprEarPose !== poseExprEarPose) &&
        lastState && lastBase
      ) {
        poseEarAngleOffset = nextEarOffset;
        poseExprEarPose = nextExprEarPose;
        applyEarTransform(lastState, lastBase, lastCoat);
      }

      // Blush, Hearts, SleepZzz, Horn Magic Glow, Ethereal Sparkles
      updateVfx(lastBaseName, lastBase, lastState, pose, animTime);
    }

    function stopAnimLoop() {
      if (animRafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(animRafId);
      }
      animRafId = null;
      animLastTs = null;
    }

    function startAnimLoop() {
      if (animPaused) return;
      if (!needsAnimationLoop()) {
        stopAnimLoop();
        return;
      }
      if (animRafId !== null || typeof requestAnimationFrame !== 'function') return;
      const tick = ts => {
        animRafId = null;
        if (animPaused || !needsAnimationLoop()) return;
        if (animLastTs !== null) {
          const dt = Math.min(0.1, Math.max(0, (ts - animLastTs) / 1000));
          animTime += dt;
          if (boopReturnClip !== null) {
            boopElapsed += dt;
            const boopDur = getRigRuntime()?.CLIPS?.boop?.duration || 1.05;
            if (boopElapsed >= boopDur) {
              const prev = boopReturnClip;
              boopReturnClip = null;
              boopElapsed = 0;
              animClip = prev;
              if (prev === 'static') animTime = 0;
            }
          }
        }
        animLastTs = ts;
        applyCurrentPose();
        if (needsAnimationLoop()) animRafId = requestAnimationFrame(tick);
      };
      animRafId = requestAnimationFrame(tick);
    }

    function setAnimation(clipName, options = {}) {
      const runtime = getRigRuntime();
      const valid = runtime && typeof clipName === 'string' && Object.hasOwn(runtime.CLIPS, clipName)
        ? clipName
        : 'static';
      boopReturnClip = null;
      boopElapsed = 0;
      animClip = valid;
      if (options.resetTime) animTime = 0;
      if (valid === 'static' && !needsAnimationLoop()) {
        stopAnimLoop();
        animTime = 0;
        applyCurrentPose();
        return;
      }
      animPaused = options.autoPlay === false;
      animLastTs = null;
      applyCurrentPose();
      if (!animPaused && needsAnimationLoop()) startAnimLoop();
      else stopAnimLoop();
    }

    function triggerBoop() {
      if (boopReturnClip === null) {
        boopReturnClip = animClip === 'boop' ? 'idle' : animClip;
      }
      boopElapsed = 0;
      animClip = 'boop';
      animTime = 0;
      animPaused = false;
      animLastTs = null;
      applyCurrentPose();
      startAnimLoop();
    }

    function setTalk(enabled) {
      animTalk = Boolean(enabled);
      applyCurrentPose();
      if (!needsAnimationLoop()) stopAnimLoop();
      else if (!animPaused) startAnimLoop();
    }

    function setExpression(name) {
      const runtime = getRigRuntime();
      overrideExpression = runtime && typeof name === 'string' && Object.hasOwn(runtime.EXPRESSIONS, name)
        ? name
        : 'normal';
      applyCurrentPose();
      if (!needsAnimationLoop()) stopAnimLoop();
      else if (!animPaused) startAnimLoop();
    }

    function setOverlays(list) {
      overrideOverlays = Array.isArray(list)
        ? [...new Set(list.filter(item => VALID_OVERLAYS.has(item)))]
        : [];
      applyCurrentPose();
      if (!needsAnimationLoop()) stopAnimLoop();
      else if (!animPaused) startAnimLoop();
    }

    function setMagicGlow(on, color) {
      overrideMagicGlow = Boolean(on);
      if (color !== undefined) {
        const parsed = hexColor(color);
        if (parsed) overrideMagicColor = parsed;
      }
      applyCurrentPose();
      if (!needsAnimationLoop()) stopAnimLoop();
      else if (!animPaused) startAnimLoop();
    }

    function setEthereal(mode) {
      overrideEthereal = mode === 'luna' || mode === 'celestia' ? mode : '';
      applyCurrentPose();
      if (!needsAnimationLoop()) stopAnimLoop();
      else if (!animPaused) startAnimLoop();
    }

    function setAnimTime(seconds) {
      stopAnimLoop();
      animPaused = true;
      animTime = Number.isFinite(seconds) ? seconds : 0;
      applyCurrentPose();
    }

    function pauseAnimation() {
      animPaused = true;
      stopAnimLoop();
    }

    function resumeAnimation() {
      animPaused = false;
      animLastTs = null;
      if (needsAnimationLoop()) {
        applyCurrentPose();
        startAnimLoop();
      }
    }

    function getAnimationState() {
      return {
        clip: animClip,
        talk: animTalk,
        expression: effectiveExpression(),
        overlays: [...effectiveOverlays()],
        magicGlow: effectiveMagicGlow(),
        ethereal: effectiveEthereal(),
        time: animTime,
        playing: animRafId !== null
      };
    }

    function destroy() {
      stopAnimLoop();
      clearEarFlick();
    }

    function setBlink(closed) {
      blink = Boolean(closed);
      if (!eyeSlots.length) return;
      applyCurrentPose();
    }

    function updateGuide(state) {
      if (!guideGroup) return;
      if (!state.avatarGuide) {
        guideGroup.setAttribute('display', 'none');
        return;
      }
      const [gx, gy, gw, gh] = avatarViewBox(state);
      const cx = gx + gw / 2;
      const cy = gy + gh / 2;
      const r = Math.min(gw, gh) / 2;
      guideGroup.replaceChildren(
        element('circle', {
          cx, cy, r,
          fill: 'none',
          stroke: '#f5c26b',
          'stroke-width': 1.8,
          'stroke-dasharray': '5 4',
          opacity: 0.92
        }),
        element('circle', {
          cx, cy, r: r + 2.2,
          fill: 'none',
          stroke: '#1c1528',
          'stroke-width': 1,
          'stroke-dasharray': '5 4',
          opacity: 0.55
        })
      );
      guideGroup.removeAttribute('display');
    }

    function render(state) {
      // Clear imperative overrides if declarative state changed those fields
      const stExpr = state.expression || 'normal';
      const stOvKey = JSON.stringify(Array.isArray(state.overlays) ? state.overlays : []);
      const stMagic = Boolean(state.magicGlow);
      const stMagicCol = hexColor(state.colors?.magic) || '#7dd1f5';
      const stEth = state.ethereal || '';
      if (stExpr !== prevStateExpr) { overrideExpression = undefined; prevStateExpr = stExpr; }
      if (stOvKey !== prevStateOverlaysKey) { overrideOverlays = undefined; prevStateOverlaysKey = stOvKey; }
      if (stMagic !== prevStateMagicGlow) { overrideMagicGlow = undefined; prevStateMagicGlow = stMagic; }
      if (stMagicCol !== prevStateMagicColor) { overrideMagicColor = undefined; prevStateMagicColor = stMagicCol; }
      if (stEth !== prevStateEthereal) { overrideEthereal = undefined; prevStateEthereal = stEth; }

      const baseName = getBase(state);
      const base = library.bases[baseName];
      const is3q = state.headView === '3q' && Boolean(base.head3q);
      const picked = selectedParts(state, base, is3q);
      const coat = colors.coatPalette(base, state.colors || {});
      const key = JSON.stringify([baseName, is3q ? '3q' : 'side', library.layers.map(slot => picked[slot]), picked['mane-front-far'] || null]);
      const mark = state.customMark;
      if (key !== structure || mark?.data !== previousMarkData || mark?.kind !== previousMarkKind) {
        rebuild(baseName, base, picked, mark && mountMark(mark), coat, is3q);
        structure = key;
        previousMarkData = mark?.data;
        previousMarkKind = mark?.kind;
      }
      if (state.facing === 'right') subject.setAttribute('transform', 'translate(' + axis + ' 0) scale(-1 1)');
      else subject.removeAttribute('transform');
      for (const layer of layers) {
        const { piece, group, entries, baseTransform, isEarLayer } = layer;
        if (!isEarLayer) {
          const transform = baseTransform || partTransform(base, baseName, piece, state.offsets?.[piece.slot], is3q);
          if (group.getAttribute('transform') !== transform) group.setAttribute('transform', transform);
        }
        colors.recolor(entries, piece, state, coat);
      }
      lastState = state;
      lastBase = base;
      lastBaseName = baseName;
      lastCoat = coat;
      applyEarTransform(state, base, coat);
      if (eyeClosedIsFallback) {
        for (const slot of eyeSlots) {
          if (slot.blinkGroup.getAttribute('stroke') !== coat.coatOutline) {
            slot.blinkGroup.setAttribute('stroke', coat.coatOutline);
          }
        }
      }
      applyCurrentPose();
      if (!animPaused && needsAnimationLoop()) startAnimLoop();
      updateGuide(state);
    }

    function thumbnail(id, state) {
      if (!partById.has(id)) return element('svg', { 'aria-hidden': 'true', viewBox: '0 0 40 40' });
      const piece = partById.get(id);
      const svg = openSvg(id);
      svg.setAttribute('aria-hidden', 'true');
      svg.removeAttribute('width');
      svg.removeAttribute('height');
      if (state) {
        const base = library.bases[getBase(state)];
        const entries = colors.capture([svg], piece.colorSlots);
        colors.recolor(entries, piece, state, colors.coatPalette(base, state.colors || {}));
      }
      return svg;
    }

    function snapshot(state) {
      const mini = element('svg', { viewBox: stageBox.join(' '), 'aria-hidden': 'true' });
      const sub = create(mini, library, bundle, svgCache);
      sub.render({ ...state, avatarGuide: false, blink: false });
      mini.querySelectorAll('[data-g4-guide], [data-g4-blink], [data-g4-talk-mouth], [data-g4-wing-flap], [data-g4-eye-squint], [data-g4-ear-state], [data-g4-ear-orig], [data-g4-pose-limb], [data-g4-vfx]').forEach(node => {
        if (node.getAttribute('display') === 'none' || node.hasAttribute('data-g4-guide')) node.remove();
      });
      return mini;
    }

    function avatarViewBox(state) {
      const baseName = getBase(state);
      const base = library.bases[baseName];
      const is3q = state.headView === '3q' && Boolean(base.head3q);
      const picked = selectedParts(state, base, is3q);
      let headwearTop = Infinity;
      for (const slot of ['horn', 'hat']) {
        const raw = partById.get(picked[slot]);
        if (raw?.slot !== slot) continue;
        const piece = resolvePieceVariant(raw, is3q);
        const [, y, scale] = partPlacement(base, baseName, piece, state.offsets?.[slot], is3q);
        headwearTop = Math.min(headwearTop, y + (piece.viewBox[1] - piece.anchor[1]) * scale);
      }
      return squareViewBox(base, stageBox, state.facing, headwearTop);
    }

    return {
      render, thumbnail, snapshot, setBlink, avatarViewBox, triggerEarFlick,
      setAnimation, setTalk, setAnimTime, getAnimationState, pauseAnimation, resumeAnimation,
      setExpression, setOverlays, setMagicGlow, setEthereal, triggerBoop,
      destroy
    };
  }

  window.PonyChatG4Renderer = { create, sanitizeMark };
})();
