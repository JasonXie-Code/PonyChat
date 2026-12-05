(function () {
  'use strict';

  const GIF_FILENAME = 'g4-pony.gif';
  const ANIMATED_EXPRESSIONS = new Set(['laugh', 'sleep', 'sneeze', 'yawn', 'chew']);
  const ANIMATED_OVERLAYS = new Set(['tears', 'cry', 'hearts', 'sleepZzz']);

  function serialize(stage, viewBox, size) {
    const svg = stage.cloneNode(true);
    for (const field of ['id', 'role', 'aria-label', 'class', 'style']) svg.removeAttribute(field);
    svg.querySelectorAll('[data-g4-background], [data-g4-guide], [display="none"]').forEach(node => node.remove());
    if (!svg.getAttribute('xmlns')) svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('viewBox', viewBox.join(' '));
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    for (const node of svg.querySelectorAll('*')) {
      for (const name of node.getAttributeNames()) {
        if (name.startsWith('data-')) node.removeAttribute(name);
      }
    }
    return new XMLSerializer().serializeToString(svg);
  }

  async function decodeSvgImage(xml) {
    const source = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const image = new Image();
      image.src = source;
      await image.decode();
      return image;
    } finally {
      URL.revokeObjectURL(source);
    }
  }

  function paintStageBackground(context, width, height, background, opaqueFallback = false) {
    const bg = background === 'transparent' && opaqueFallback ? 'cream' : (background || 'cream');
    if (bg === 'transparent') return;

    if (bg === 'cream') {
      const grad = context.createRadialGradient(
        width * 0.5, height * 0.42, height * 0.04,
        width * 0.5, height * 0.48, height * 0.72
      );
      grad.addColorStop(0, '#fffaf2');
      grad.addColorStop(1, '#f5e6d3');
      context.fillStyle = grad;
      context.fillRect(0, 0, width, height);
      return;
    }

    if (bg === 'meadow') {
      const grad = context.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#a7dcfb');
      grad.addColorStop(0.575, '#d9f1ff');
      grad.addColorStop(0.585, '#bde69f');
      grad.addColorStop(1, '#8ec872');
      context.fillStyle = grad;
      context.fillRect(0, 0, width, height);
      const sun = context.createRadialGradient(
        width * 0.78, height * 0.18, 0,
        width * 0.78, height * 0.18, width * 0.28
      );
      sun.addColorStop(0, 'rgba(255, 245, 198, 0.9)');
      sun.addColorStop(1, 'rgba(255, 245, 198, 0)');
      context.fillStyle = sun;
      context.fillRect(0, 0, width, height);
      return;
    }

    if (bg === 'snow') {
      const grad = context.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#b8daf5');
      grad.addColorStop(0.46, '#dceefb');
      grad.addColorStop(0.56, '#eef7fe');
      grad.addColorStop(0.76, '#dcecf9');
      grad.addColorStop(1, '#cde2f4');
      context.fillStyle = grad;
      context.fillRect(0, 0, width, height);

      // Soft winter snow ground mound
      context.save();
      context.fillStyle = 'rgba(255, 255, 255, 0.55)';
      context.beginPath();
      context.ellipse(width * 0.5, height * 0.95, width * 0.68, height * 0.28, 0, 0, Math.PI * 2);
      context.fill();
      // Subtle snowfall dots
      const flakes = [
        [0.14, 0.18, 0.009], [0.28, 0.30, 0.006], [0.74, 0.16, 0.01],
        [0.86, 0.34, 0.007], [0.62, 0.26, 0.005], [0.22, 0.44, 0.006],
        [0.82, 0.48, 0.005]
      ];
      context.fillStyle = 'rgba(255, 255, 255, 0.88)';
      for (const [fx, fy, fr] of flakes) {
        context.beginPath();
        context.arc(width * fx, height * fy, Math.max(1.4, width * fr), 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
      return;
    }

    if (bg === 'night') {
      const grad = context.createRadialGradient(
        width * 0.52, height * 0.83, height * 0.04,
        width * 0.52, height * 0.72, height * 0.92
      );
      grad.addColorStop(0, '#4b3d72');
      grad.addColorStop(0.6, '#221d42');
      grad.addColorStop(1, '#15142d');
      context.fillStyle = grad;
      context.fillRect(0, 0, width, height);
      const stars = [
        [0.16, 0.26, 0.006], [0.67, 0.22, 0.0085], [0.84, 0.14, 0.006],
        [0.72, 0.65, 0.005], [0.29, 0.77, 0.005], [0.42, 0.18, 0.0055]
      ];
      context.fillStyle = '#fbeeff';
      for (const [sx, sy, sr] of stars) {
        context.beginPath();
        context.arc(width * sx, height * sy, Math.max(1.2, width * sr), 0, Math.PI * 2);
        context.fill();
      }
      return;
    }

    if (bg === 'green') {
      context.fillStyle = '#27ac59';
      context.fillRect(0, 0, width, height);
    }
  }

  function drawNameplate(context, width, height, name) {
    const label = typeof name === 'string' ? name.trim() : '';
    if (!label) return;
    context.save();
    let fontSize = Math.max(15, Math.round(height * 0.056));
    const fontFamily = '"Microsoft YaHei", "PingFang SC", "Segoe UI", system-ui, sans-serif';
    context.font = `800 ${fontSize}px ${fontFamily}`;
    const maxWidth = width * 0.86;
    const measured = context.measureText(label).width;
    if (measured > maxWidth && measured > 0) {
      fontSize = Math.max(12, Math.floor(fontSize * (maxWidth / measured)));
      context.font = `800 ${fontSize}px ${fontFamily}`;
    }
    const cx = width * 0.5;
    const cy = Math.round(height * 0.088);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.miterLimit = 2;

    context.shadowColor = 'rgba(18, 12, 32, 0.35)';
    context.shadowBlur = Math.max(3, Math.round(fontSize * 0.24));
    context.shadowOffsetY = Math.max(1, Math.round(fontSize * 0.08));
    context.lineWidth = Math.max(3, Math.round(fontSize * 0.24));
    context.strokeStyle = '#271b38';
    context.strokeText(label, cx, cy, maxWidth);

    context.shadowColor = 'transparent';
    context.fillStyle = '#ffffff';
    context.fillText(label, cx, cy, maxWidth);
    context.restore();
  }

  async function rasterize(xml, size, portraitBackground, nameplateText = '') {
    const image = await decodeSvgImage(xml);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    if (portraitBackground) {
      context.beginPath();
      context.arc(size / 2, size / 2, size / 2, 0, 2 * Math.PI);
      context.clip();
      if (portraitBackground === 'solid') {
        context.fillStyle = '#fdf0df';
        context.fillRect(0, 0, size, size);
      }
      if (portraitBackground === 'gradient') {
        const fill = context.createLinearGradient(0, 0, size, size);
        fill.addColorStop(0, '#fff3de');
        fill.addColorStop(0.55, '#f9dced');
        fill.addColorStop(1, '#c3b8f6');
        context.fillStyle = fill;
        context.fillRect(0, 0, size, size);
      }
    }
    context.drawImage(image, 0, 0, size, size);
    if (!portraitBackground && nameplateText) {
      drawNameplate(context, size, size, nameplateText);
    }
    return await new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('PNG 编码失败。'));
    }, 'image/png'));
  }

  async function renderThumbnailDataUrl(stage, renderer, state, size = 128) {
    const snap = renderer.snapshot(state);
    const xml = serialize(snap, [24, 24, 272, 272], size);
    const image = await decodeSvgImage(xml);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    paintStageBackground(ctx, size, size, 'cream', true);
    ctx.drawImage(image, 0, 0, size, size);
    return canvas.toDataURL('image/png');
  }

  async function deliver(blob, filename) {
    const bridge = window.PonyChatAndroid;
    if (typeof bridge?.saveBase64Image === 'function') {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
      bridge.saveBase64Image(filename, dataUrl);
      return true;
    }
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30_000);
    return false;
  }

  async function save(stage, renderer, state, type, options = {}) {
    const portrait = type === 'portrait';
    const size = portrait ? 512 : 1024;
    const viewBox = stage.getAttribute('viewBox').split(/\s+/).map(Number);
    const name = type === 'svg' ? 'g4-pony.svg' : portrait ? 'g4-pony-portrait.png' : 'g4-pony.png';
    renderer.setBlink(false);
    const xml = serialize(stage, portrait ? renderer.avatarViewBox(state) : viewBox, size);
    const nameplateText = !portrait && options.showNameplate ? (state?.name || '') : '';
    const blob = type === 'svg' ? new Blob([xml], { type: 'image/svg+xml' })
      : await rasterize(xml, size, portrait ? state.portraitBackground : null, nameplateText);
    return deliver(blob, name);
  }

  async function exportGif(stage, renderer, state, options = {}) {
    const encoder = window.PonyCreatorGif;
    if (!encoder || typeof encoder.encode !== 'function') {
      throw new Error('GIF 编码模块未载入。');
    }
    const shouldDownload = options.download !== false;
    const native = window.PonyChatAndroid;
    if (shouldDownload && native && (typeof native.saveBase64Image !== 'function' || native.supportsGifExport !== true)) {
      throw new Error('请更新 PonyChat，或在浏览器中保存 GIF。');
    }

    const size = Number.isInteger(options.size) && options.size >= 128 && options.size <= 512 ? options.size : 360;
    const showNameplate = Boolean(options.showNameplate) && Boolean(state?.name && state.name.trim());
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;
    const viewBox = stage.getAttribute('viewBox').split(/\s+/).map(Number);
    const clips = window.PonyChatG4RigRuntime?.CLIPS || {};

    const prevAnim = renderer.getAnimationState ? renderer.getAnimationState() : { clip: 'idle', time: 0, playing: true };
    const origClip = prevAnim.clip || 'idle';
    const hasActiveVfx = Boolean(
      prevAnim.talk ||
      ANIMATED_EXPRESSIONS.has(prevAnim.expression) ||
      (Array.isArray(prevAnim.overlays) && prevAnim.overlays.some(item => ANIMATED_OVERLAYS.has(item))) ||
      (prevAnim.magicGlow && (state.species === 'unicorn' || state.species === 'alicorn')) ||
      prevAnim.ethereal === 'luna' || prevAnim.ethereal === 'celestia'
    );

    let captureClip = origClip;
    let usedStaticFallback = false;
    let cycleDur = clips[captureClip]?.duration || 1.2;

    if (origClip === 'static') {
      if (hasActiveVfx) {
        captureClip = 'static';
        cycleDur = 1.6;
      } else {
        captureClip = 'idle';
        usedStaticFallback = true;
        cycleDur = 2.0;
      }
    } else if (cycleDur > 0 && cycleDur < 0.7) {
      // Repeat rapid cycles (fly/gallop/trot) twice so motion + sparkles loop richly
      cycleDur = cycleDur * 2;
    }

    const defaultFrames = Math.max(16, Math.min(24, Math.round(cycleDur * 14)));
    const frameCount = Number.isInteger(options.frameCount) && options.frameCount >= 4 && options.frameCount <= 36
      ? options.frameCount
      : defaultFrames;
    const delayMs = Math.max(40, Math.round(((cycleDur * 1000) / frameCount) / 10) * 10);
    const shouldBlinkInGif = Boolean(state.blink) &&
      (captureClip === 'idle' || captureClip === 'sit' || captureClip === 'lie' || usedStaticFallback);
    const blinkFrame = Math.floor(frameCount * 0.78);

    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = bgCanvas.height = size;
    paintStageBackground(bgCanvas.getContext('2d'), size, size, state.background, true);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outCanvas.height = size;
    const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });

    const frames = [];
    renderer.pauseAnimation?.();
    if (usedStaticFallback) {
      renderer.setAnimation('idle', { autoPlay: false, resetTime: true });
    }

    try {
      for (let i = 0; i < frameCount; i++) {
        const t = (i / frameCount) * cycleDur;
        renderer.setBlink(shouldBlinkInGif && i === blinkFrame);
        renderer.setAnimTime(t);
        const xml = serialize(stage, viewBox, size);
        const img = await decodeSvgImage(xml);
        outCtx.clearRect(0, 0, size, size);
        outCtx.drawImage(bgCanvas, 0, 0);
        outCtx.drawImage(img, 0, 0, size, size);
        if (showNameplate) {
          drawNameplate(outCtx, size, size, state.name);
        }
        const pixels = outCtx.getImageData(0, 0, size, size).data;
        frames.push({ pixels, delay: delayMs });
        if (onProgress) onProgress(i + 1, frameCount);
        if ((i + 1) % 2 === 0) {
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }
    } finally {
      renderer.setBlink(false);
      if (usedStaticFallback) {
        renderer.setAnimation('static', { autoPlay: false, resetTime: true });
      }
      renderer.setAnimTime(prevAnim.time || 0);
      if (prevAnim.playing || (origClip !== 'static' && !usedStaticFallback)) {
        renderer.resumeAnimation?.();
      }
    }

    const blob = encoder.encode(frames, size, size);
    let isNative = false;
    if (shouldDownload) {
      isNative = await deliver(blob, GIF_FILENAME);
    }
    return {
      blob,
      filename: GIF_FILENAME,
      frameCount: frames.length,
      width: size,
      height: size,
      durationMs: frames.reduce((sum, f) => sum + f.delay, 0),
      isNative
    };
  }

  function exportJson(state) {
    const text = window.PonyChatG4CreatorState?.exportJsonText
      ? window.PonyChatG4CreatorState.exportJsonText(state)
      : JSON.stringify({ format: 'ponychat-g4-character', version: 3, rigVersion: 1, ...state }, null, 2) + '\n';
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = 'g4-pony.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30_000);
    return false;
  }

  window.PonyChatG4CreatorExport = {
    save,
    exportGif,
    exportJson,
    renderThumbnailDataUrl,
    paintStageBackground,
    drawNameplate,
    GIF_FILENAME
  };
})();
