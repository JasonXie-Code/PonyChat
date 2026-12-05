(function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const XLINK_NS = 'http://www.w3.org/1999/xlink';
  const ATLAS_FORMAT = 'ponychat-g4-atlas';
  const ATLAS_VERSION = 1;
  const CLOSED_EYE_IDS = new Set(['s7-eye-pear-happy', 's7t-eye-pbt-happy', 's7t-eye-bmt-happy']);
  const REF_ATTRS = ['fill', 'stroke', 'clip-path', 'mask', 'filter', 'marker-start', 'marker-mid', 'marker-end'];
  const URL_REF_RE = /url\(\s*['"]?#([a-z0-9_.:-]+)['"]?\s*\)/gi;
  const FRAG_REF_RE = /^#([a-z0-9_.:-]+)$/i;

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    return btoa(binary);
  }

  function containsRect(outer, inner) {
    return (
      inner.x >= outer.x &&
      inner.y >= outer.y &&
      inner.x + inner.w <= outer.x + outer.w &&
      inner.y + inner.h <= outer.y + outer.h
    );
  }

  function tryPackAtScale(sortedItems, atlasSize, padding, texScale) {
    const freeRects = [{
      x: padding,
      y: padding,
      w: atlasSize - padding,
      h: atlasSize - padding
    }];
    const placements = [];
    let usedPixels = 0;

    for (const item of sortedItems) {
      const pw = Math.max(1, Math.ceil(item.w * texScale));
      const ph = Math.max(1, Math.ceil(item.h * texScale));
      const needW = pw + padding;
      const needH = ph + padding;

      let bestIdx = -1;
      let bestShort = Infinity;
      let bestLong = Infinity;
      let bestY = Infinity;
      let bestX = Infinity;

      for (let i = 0; i < freeRects.length; i++) {
        const fr = freeRects[i];
        if (fr.w < needW || fr.h < needH) continue;
        const leftX = fr.w - needW;
        const leftY = fr.h - needH;
        const shortSide = Math.min(leftX, leftY);
        const longSide = Math.max(leftX, leftY);
        if (
          shortSide < bestShort ||
          (shortSide === bestShort && longSide < bestLong) ||
          (shortSide === bestShort && longSide === bestLong && fr.y < bestY) ||
          (shortSide === bestShort && longSide === bestLong && fr.y === bestY && fr.x < bestX)
        ) {
          bestIdx = i;
          bestShort = shortSide;
          bestLong = longSide;
          bestY = fr.y;
          bestX = fr.x;
        }
      }

      if (bestIdx < 0) return null;

      const placed = {
        x: freeRects[bestIdx].x,
        y: freeRects[bestIdx].y,
        w: needW,
        h: needH
      };

      const nextFree = [];
      for (let i = 0; i < freeRects.length; i++) {
        const fr = freeRects[i];
        const overlaps = !(
          placed.x >= fr.x + fr.w ||
          placed.x + placed.w <= fr.x ||
          placed.y >= fr.y + fr.h ||
          placed.y + placed.h <= fr.y
        );
        if (!overlaps) {
          nextFree.push(fr);
          continue;
        }
        if (placed.x > fr.x && placed.x < fr.x + fr.w) {
          nextFree.push({ x: fr.x, y: fr.y, w: placed.x - fr.x, h: fr.h });
        }
        if (placed.x + placed.w < fr.x + fr.w) {
          nextFree.push({
            x: placed.x + placed.w,
            y: fr.y,
            w: (fr.x + fr.w) - (placed.x + placed.w),
            h: fr.h
          });
        }
        if (placed.y > fr.y && placed.y < fr.y + fr.h) {
          nextFree.push({ x: fr.x, y: fr.y, w: fr.w, h: placed.y - fr.y });
        }
        if (placed.y + placed.h < fr.y + fr.h) {
          nextFree.push({
            x: fr.x,
            y: placed.y + placed.h,
            w: fr.w,
            h: (fr.y + fr.h) - (placed.y + placed.h)
          });
        }
      }

      // Prune redundant free rectangles contained within larger ones
      freeRects.length = 0;
      for (let i = 0; i < nextFree.length; i++) {
        const candidate = nextFree[i];
        if (candidate.w <= 0 || candidate.h <= 0) continue;
        let redundant = false;
        for (let j = 0; j < nextFree.length; j++) {
          if (i !== j && containsRect(nextFree[j], candidate)) {
            if (j < i || !containsRect(candidate, nextFree[j])) {
              redundant = true;
              break;
            }
          }
        }
        if (!redundant) freeRects.push(candidate);
      }

      usedPixels += pw * ph;
      placements.push({
        ...item,
        x: placed.x,
        y: placed.y,
        w: pw,
        h: ph,
        stageW: pw / texScale,
        stageH: ph / texScale
      });
    }

    return {
      ok: true,
      atlasSize,
      padding,
      texScale,
      placements,
      utilization: Number((usedPixels / (atlasSize * atlasSize)).toFixed(4))
    };
  }

  function packRects(rects, atlasSize = 512, padding = 2, opts = {}) {
    const size = Math.max(32, Math.floor(atlasSize || 512));
    const pad = Math.max(0, Math.floor(padding ?? 2));
    const items = (rects || []).filter(r => r && Number.isFinite(r.w) && Number.isFinite(r.h) && r.w > 0 && r.h > 0);
    if (!items.length) {
      return { ok: true, atlasSize: size, padding: pad, texScale: 1, placements: [], utilization: 0 };
    }

    const sorted = [...items].sort((a, b) => {
      const mDiff = Math.max(b.w, b.h) - Math.max(a.w, a.h);
      if (Math.abs(mDiff) > 1e-6) return mDiff;
      const areaDiff = (b.w * b.h) - (a.w * a.h);
      if (Math.abs(areaDiff) > 1e-6) return areaDiff;
      return String(a.id || '').localeCompare(String(b.id || ''));
    });

    if (Number.isFinite(opts.fixedScale) && opts.fixedScale > 0) {
      const attempt = tryPackAtScale(sorted, size, pad, opts.fixedScale);
      if (!attempt) {
        return { ok: false, atlasSize: size, padding: pad, texScale: opts.fixedScale, placements: [], utilization: 0 };
      }
      return attempt;
    }

    const maxScale = Number.isFinite(opts.maxTexScale) && opts.maxTexScale > 0 ? opts.maxTexScale : 2.0;
    const minScale = Number.isFinite(opts.minTexScale) && opts.minTexScale > 0 ? opts.minTexScale : 0.05;

    const direct = tryPackAtScale(sorted, size, pad, maxScale);
    if (direct) return direct;

    let lo = minScale;
    let hi = maxScale;
    let best = tryPackAtScale(sorted, size, pad, lo);
    if (!best) {
      return { ok: false, atlasSize: size, padding: pad, texScale: lo, placements: [], utilization: 0 };
    }

    for (let iter = 0; iter < 18; iter++) {
      const mid = (lo + hi) * 0.5;
      const attempt = tryPackAtScale(sorted, size, pad, mid);
      if (attempt) {
        best = attempt;
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return best;
  }

  function buildManifest(library, state, packedLayers, opts = {}) {
    const baseName = (state && library?.bases && Object.hasOwn(library.bases, state.base))
      ? state.base
      : library?.defaultBase || 'mare';
    const base = library?.bases?.[baseName] || {};
    const atlasSize = Math.floor(opts.atlasSize || 512);
    const padding = Math.floor(opts.padding ?? 2);
    const texScale = Number((opts.texScale || 1).toFixed(4));
    const headView = state?.headView === '3q' && base.head3q ? '3q' : 'side';
    const stageViewBox = Array.isArray(library?.viewBox) ? [...library.viewBox] : [0, 0, 320, 320];

    const rig = base.rig ? {
      version: base.rig.version || 2,
      boneCount: base.rig.boneCount || 16,
      origin: [...base.origin],
      scale: base.scale,
      groundY: base.rig.groundY,
      stageGroundY: base.rig.stageGroundY,
      cutieParent: base.rig.cutieParent || 'hindLegNearUpper',
      bboxes: base.rig.bboxes ? JSON.parse(JSON.stringify(base.rig.bboxes)) : undefined,
      bones: JSON.parse(JSON.stringify(base.rig.bones))
    } : null;

    const layers = packedLayers.map(layer => ({
      id: layer.id,
      bone: layer.bone,
      plane: layer.plane,
      slots: Array.isArray(layer.slots) ? [...layer.slots] : [layer.id],
      atlasRect: [layer.x, layer.y, layer.w, layer.h],
      stageRect: [
        Number(layer.sx.toFixed(3)),
        Number(layer.sy.toFixed(3)),
        Number(layer.stageW.toFixed(3)),
        Number(layer.stageH.toFixed(3))
      ]
    }));

    return {
      format: ATLAS_FORMAT,
      version: ATLAS_VERSION,
      atlasSize: [atlasSize, atlasSize],
      padding,
      texScale,
      base: baseName,
      headView,
      stageViewBox,
      origin: Array.isArray(base.origin) ? [...base.origin] : [160, 160],
      scale: Number.isFinite(base.scale) ? base.scale : 1,
      rig,
      layers
    };
  }

  function collectReferencedIds(nodes) {
    const ids = new Set();
    const scanNode = node => {
      if (!node || node.nodeType !== 1) return;
      for (const attr of REF_ATTRS) {
        const val = node.getAttribute(attr);
        if (!val) continue;
        URL_REF_RE.lastIndex = 0;
        let match;
        while ((match = URL_REF_RE.exec(val)) !== null) {
          ids.add(match[1]);
        }
      }
      const href = node.getAttribute('href') || node.getAttributeNS(XLINK_NS, 'href');
      if (href) {
        const frag = FRAG_REF_RE.exec(href.trim());
        if (frag) ids.add(frag[1]);
      }
      for (const child of node.children) scanNode(child);
    };
    for (const root of nodes) scanNode(root);
    return ids;
  }

  function collectDefsSubtree(nodes, defsById) {
    const needed = new Set();
    const queue = [...collectReferencedIds(nodes)];
    while (queue.length) {
      const id = queue.pop();
      if (needed.has(id)) continue;
      const defNode = defsById.get(id);
      if (!defNode) continue;
      needed.add(id);
      for (const nestedId of collectReferencedIds([defNode])) {
        if (!needed.has(nestedId)) queue.push(nestedId);
      }
    }
    return [...needed].map(id => defsById.get(id).cloneNode(true));
  }

  function loadImageFromSvg(svgXml) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('无法光栅化骨骼贴图图层。'));
      img.src = 'data:image/svg+xml;base64,' + utf8ToBase64(svgXml);
    });
  }

  async function bakeAtlas(svgElement, library, state, opts = {}) {
    if (!svgElement) throw new Error('缺少用于烘焙的 SVG 舞台。');
    const atlasSize = Math.max(64, Math.floor(opts.size || 512));
    const padding = Math.max(0, Math.floor(opts.padding ?? 2));
    const strokeMargin = Number.isFinite(opts.margin) ? opts.margin : 3.0;
    const stageBox = Array.isArray(library?.viewBox) ? library.viewBox : [0, 0, 320, 320];

    const clone = svgElement.cloneNode(true);
    clone.querySelectorAll(
      '[data-g4-background], [data-g4-guide], [data-g4-talk-mouth], [data-g4-wing-flap], [data-g4-eye-squint], [data-g4-ear-orig][display="none"], [data-g4-ear-state][display="none"], [data-g4-pose-limb][display="none"], [data-g4-vfx][display="none"], [data-g4-eye-tears][display="none"], [data-g4-eye-expr-lid][display="none"], [data-g4-eye-expr-brow][display="none"], [data-g4-eye-cry][display="none"]'
    ).forEach(n => n.remove());

    const isForcedClosed3q = state?.headView === '3q' && CLOSED_EYE_IDS.has(state?.parts?.eye);
    if (!isForcedClosed3q) {
      clone.querySelectorAll('[data-g4-blink]').forEach(n => n.remove());
      clone.querySelectorAll('[data-g4-eye-closed]').forEach(n => {
        n.removeAttribute('data-g4-eye-closed');
        n.removeAttribute('display');
      });
    } else {
      clone.querySelectorAll('[data-g4-eye-closed][display="none"]').forEach(n => n.remove());
    }
    clone.querySelectorAll('[data-g4-layer="mouth"], [data-g4-layer="wing"], [data-g4-layer="wing-back"]').forEach(n => n.removeAttribute('display'));

    const subject = clone.querySelector('[data-g4-subject]');
    if (!subject) throw new Error('未找到可烘焙的角色图层。');
    subject.removeAttribute('transform');

    const defsById = new Map();
    for (const defEl of clone.querySelectorAll('defs > [id]')) {
      defsById.set(defEl.getAttribute('id'), defEl);
    }

    // Group contiguous same-bone layers to preserve exact 16-bone DHX z-order & multi-limb garments with minimal draw calls
    const spriteGroups = [];
    for (const child of [...subject.children]) {
      if (!child.children || !child.children.length) continue;
      child.removeAttribute('transform');
      child.removeAttribute('opacity');
      const bone = child.getAttribute('data-g4-bone') || 'torso';
      const plane = Number(child.getAttribute('data-g4-plane') || 0);
      const layerNode = child.querySelector('[data-g4-layer]');
      const vfxNode = child.querySelector('[data-g4-vfx]');
      const slot = layerNode
        ? layerNode.getAttribute('data-g4-layer')
        : (vfxNode ? `vfx-${vfxNode.getAttribute('data-g4-vfx')}` : bone);
      const prev = spriteGroups[spriteGroups.length - 1];
      if (prev && prev.bone === bone) {
        prev.nodes.push(child);
        prev.slots.push(slot);
        prev.maxPlane = Math.max(prev.maxPlane, plane);
      } else {
        spriteGroups.push({
          id: `${bone}-${spriteGroups.length}`,
          orderIndex: spriteGroups.length,
          bone,
          plane,
          maxPlane: plane,
          slots: [slot],
          nodes: [child]
        });
      }
    }

    // Measure tight stage-space bounding boxes via an offscreen attached measurement SVG
    const measureSvg = document.createElementNS(SVG_NS, 'svg');
    measureSvg.setAttribute('viewBox', stageBox.join(' '));
    measureSvg.setAttribute('width', String(stageBox[2]));
    measureSvg.setAttribute('height', String(stageBox[3]));
    measureSvg.style.cssText = 'position:fixed;left:-99999px;top:-99999px;visibility:hidden;pointer-events:none;overflow:visible;';

    const measureDefs = document.createElementNS(SVG_NS, 'defs');
    for (const defEl of defsById.values()) measureDefs.append(defEl.cloneNode(true));
    measureSvg.append(measureDefs);

    const measureHolders = [];
    for (const sg of spriteGroups) {
      const holder = document.createElementNS(SVG_NS, 'g');
      for (const node of sg.nodes) holder.append(node.cloneNode(true));
      measureSvg.append(holder);
      measureHolders.push({ sg, holder });
    }

    const measured = [];
    document.body.append(measureSvg);
    try {
      for (const { sg, holder } of measureHolders) {
        let bb;
        try {
          bb = holder.getBBox();
        } catch {
          bb = null;
        }
        if (!bb || !Number.isFinite(bb.width) || !Number.isFinite(bb.height) || bb.width <= 0.05 || bb.height <= 0.05) {
          continue;
        }
        const sx = bb.x - strokeMargin;
        const sy = bb.y - strokeMargin;
        const w = bb.width + strokeMargin * 2;
        const h = bb.height + strokeMargin * 2;
        measured.push({
          id: sg.id,
          orderIndex: sg.orderIndex,
          bone: sg.bone,
          plane: sg.plane,
          slots: sg.slots,
          nodes: sg.nodes,
          sx,
          sy,
          w,
          h
        });
      }
    } finally {
      measureSvg.remove();
    }

    const packed = packRects(measured, atlasSize, padding, opts);
    if (!packed.ok) {
      throw new Error('骨骼贴图集打包超出 512×512 容量。');
    }

    // Restore original back-to-front draw order for manifest & playback
    const orderedPlacements = [...packed.placements].sort((a, b) => a.orderIndex - b.orderIndex);
    const serializer = new XMLSerializer();

    const canvas = document.createElement('canvas');
    canvas.width = atlasSize;
    canvas.height = atlasSize;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, atlasSize, atlasSize);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const rasterJobs = orderedPlacements.map(item => {
      const spriteSvg = document.createElementNS(SVG_NS, 'svg');
      spriteSvg.setAttribute('xmlns', SVG_NS);
      spriteSvg.setAttribute(
        'viewBox',
        `${item.sx.toFixed(3)} ${item.sy.toFixed(3)} ${item.stageW.toFixed(3)} ${item.stageH.toFixed(3)}`
      );
      spriteSvg.setAttribute('width', String(item.w));
      spriteSvg.setAttribute('height', String(item.h));

      const neededDefs = collectDefsSubtree(item.nodes, defsById);
      if (neededDefs.length) {
        const dEl = document.createElementNS(SVG_NS, 'defs');
        for (const d of neededDefs) dEl.append(d);
        spriteSvg.append(dEl);
      }
      for (const n of item.nodes) spriteSvg.append(n.cloneNode(true));
      const xml = serializer.serializeToString(spriteSvg);
      return loadImageFromSvg(xml).then(img => ({ item, img }));
    });

    const decoded = await Promise.all(rasterJobs);
    for (const { item, img } of decoded) {
      ctx.drawImage(img, item.x, item.y, item.w, item.h);
    }

    const manifest = buildManifest(library, state, orderedPlacements, {
      atlasSize,
      padding,
      texScale: packed.texScale
    });

    const toPngBlob = () => new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('贴图集 PNG 编码失败。'));
      }, 'image/png');
    });

    const toJsonText = () => JSON.stringify(manifest, null, 2) + '\n';

    return {
      canvas,
      width: atlasSize,
      height: atlasSize,
      texScale: packed.texScale,
      utilization: packed.utilization,
      regions: manifest.layers,
      manifest,
      toPngBlob,
      toJsonText
    };
  }

  function drawPose(ctx, atlasSource, manifest, clipName = 'static', timeSec = 0, opts = {}) {
    if (!ctx || !atlasSource || !manifest || !Array.isArray(manifest.layers)) return null;
    const runtime = window.PonyChatG4RigRuntime;
    const pose = runtime && manifest.rig
      ? runtime.evaluatePose(manifest.rig, clipName, timeSec, {
        talk: Boolean(opts.talk),
        expression: opts.expression
      })
      : null;

    const x = Number.isFinite(opts.x) ? opts.x : 0;
    const y = Number.isFinite(opts.y) ? opts.y : 0;
    const scale = Number.isFinite(opts.scale) ? opts.scale : 1;
    const flipX = Boolean(opts.flipX);
    const viewBox = Array.isArray(manifest.stageViewBox) ? manifest.stageViewBox : [0, 0, 320, 320];
    const axis = 2 * viewBox[0] + viewBox[2];
    const identity = [1, 0, 0, 1, 0, 0];

    ctx.save();
    if (x !== 0 || y !== 0) ctx.translate(x, y);
    if (scale !== 1) ctx.scale(scale, scale);
    if (flipX) {
      ctx.translate(axis, 0);
      ctx.scale(-1, 1);
    }

    for (const layer of manifest.layers) {
      const m = pose?.stageMatrices?.[layer.bone] || identity;
      const [ax, ay, aw, ah] = layer.atlasRect;
      const [sx, sy, sw, sh] = layer.stageRect;
      ctx.save();
      if (layer.bone === 'shadow' && pose && pose.shadowOpacity < 0.999) {
        ctx.globalAlpha = (typeof ctx.globalAlpha === 'number' ? ctx.globalAlpha : 1) * pose.shadowOpacity;
      }
      ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
      ctx.drawImage(atlasSource, ax, ay, aw, ah, sx, sy, sw, sh);
      ctx.restore();
    }

    ctx.restore();
    return pose;
  }

  function triggerDownload(blob, filename) {
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30_000);
  }

  async function exportAtlasFiles(svgElement, library, state, opts = {}) {
    const baked = await bakeAtlas(svgElement, library, state, opts);
    const pngBlob = await baked.toPngBlob();
    const jsonBlob = new Blob([baked.toJsonText()], { type: 'application/json;charset=utf-8' });
    const pngName = 'g4-pony-atlas-512.png';
    const jsonName = 'g4-pony-rig.json';

    const bridge = window.PonyChatAndroid;
    if (typeof bridge?.saveBase64Image === 'function') {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(pngBlob);
      });
      bridge.saveBase64Image(pngName, dataUrl);
    } else {
      triggerDownload(pngBlob, pngName);
      setTimeout(() => triggerDownload(jsonBlob, jsonName), 120);
    }

    return {
      ...baked,
      layerCount: baked.manifest.layers.length,
      pngName,
      jsonName
    };
  }

  window.PonyChatG4AtlasBaker = {
    ATLAS_FORMAT,
    ATLAS_VERSION,
    packRects,
    buildManifest,
    bakeAtlas,
    drawPose,
    exportAtlasFiles
  };
})();
