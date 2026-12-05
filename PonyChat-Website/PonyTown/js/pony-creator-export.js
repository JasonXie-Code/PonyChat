(function () {
  'use strict';

  function makeCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function makeBackground(stage, preview) {
    const canvas = makeCanvas(preview.width, preview.height);
    const context = canvas.getContext('2d');
    const style = getComputedStyle(stage);
    const stops = style.getPropertyValue('--preview-bg-stops').trim();
    if (stops) {
      const stageRect = stage.getBoundingClientRect();
      const previewRect = preview.getBoundingClientRect();
      const scale = canvas.height / previewRect.height;
      const top = (stageRect.top - previewRect.top) * scale;
      const gradient = context.createLinearGradient(0, top, 0, top + stageRect.height * scale);
      for (const stop of stops.split(',')) {
        const [color, percent] = stop.trim().split(/\s+/);
        gradient.addColorStop(parseFloat(percent) / 100, color);
      }
      context.fillStyle = gradient;
    } else {
      context.fillStyle = style.backgroundColor;
    }
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function encodePng(canvas) {
    return new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('PNG encoding failed'));
    }, 'image/png'));
  }

  async function encodeGif(background, animation) {
    const { width, height } = background;
    const sprite = makeCanvas(width, height);
    const spriteContext = sprite.getContext('2d');
    const output = makeCanvas(width, height).getContext('2d', { willReadFrequently: true });
    const frames = [];
    const duration = Math.round(animation.duration / 10) * 10;
    const sampleCount = Math.max(1, Math.round(duration / 40));
    let previous;
    let time = 0;

    for (let index = 0; index < sampleCount; index++) {
      const next = Math.round((index + 1) * duration / sampleCount / 10) * 10;
      animation.draw(spriteContext, time);
      output.drawImage(background, 0, 0);
      output.drawImage(sprite, 0, 0);
      const pixels = output.getImageData(0, 0, width, height).data;
      const words = new Uint32Array(pixels.buffer);
      if (previous && words.every((word, i) => word === previous[i])) {
        frames[frames.length - 1].delay += next - time;
      } else {
        frames.push({ pixels, delay: next - time });
        previous = words;
      }
      time = next;
      // Yield between batches so the live editor and status can continue to render.
      if ((index + 1) % 10 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    }

    return window.PonyCreatorGif.encode(frames, width, height);
  }

  async function save(blob, filename, bridge) {
    if (bridge) {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
      bridge.saveBase64Image(filename, dataUrl);
      return;
    }

    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30_000);
  }

  window.bindPonyCreatorExport = function (state, captureAnimation) {
    const stage = document.getElementById('preview-stage');
    const preview = document.getElementById('preview-canvas');
    const nickname = document.getElementById('stage-name-pixel');
    const toggleNickname = document.getElementById('toggle-preview-name');
    const status = document.getElementById('export-status');
    const png = document.getElementById('export-png');
    const gif = document.getElementById('export-gif');
    let statusTimer;

    async function exportPreview(format) {
      const native = window.PonyChatAndroid;
      const bridge = typeof native?.saveBase64Image === 'function' ? native : null;
      const isGif = format === 'gif';
      clearTimeout(statusTimer);
      if (native && (!bridge || (isGif && bridge.supportsGifExport !== true))) {
        status.textContent = `请更新 PonyChat，或在浏览器中保存 ${format.toUpperCase()}`;
        return;
      }
      png.disabled = gif.disabled = true;
      const label = format.toUpperCase();
      status.textContent = `正在生成 ${label}…`;
      try {
        const name = bridge
          ? String(state.enName || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-|-$/g, '')
          : String(state.zhName || state.enName || '').replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 80);
        const filename = `${name || 'pony'}-${state.zoom}x.${format}`;
        const output = makeBackground(stage, preview);
        let blob;
        if (isGif) {
          blob = await encodeGif(output, captureAnimation());
        } else {
          output.getContext('2d').drawImage(preview, 0, 0);
          blob = await encodePng(output);
        }
        await save(blob, filename, bridge);
        status.textContent = bridge ? '请选择保存位置' : `已开始下载 ${label}`;
      } catch (error) {
        console.error(`Pony preview ${label} export failed`, error);
        status.textContent = `${label} 保存失败，请重试`;
      } finally {
        png.disabled = gif.disabled = false;
        statusTimer = setTimeout(() => { status.textContent = ''; }, 4500);
      }
    }

    toggleNickname?.addEventListener('click', () => {
      nickname.hidden = !nickname.hidden;
      toggleNickname.textContent = nickname.hidden ? '显示昵称' : '隐藏昵称';
      toggleNickname.setAttribute('aria-expanded', String(!nickname.hidden));
    });
    png.addEventListener('click', () => exportPreview('png'));
    gif.addEventListener('click', () => exportPreview('gif'));
  };
})();
