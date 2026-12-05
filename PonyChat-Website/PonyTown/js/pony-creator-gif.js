(function () {
  'use strict';

  function readColor(pixels, offset) {
    return (pixels[offset] << 16) | (pixels[offset + 1] << 8) | pixels[offset + 2];
  }

  function colorBucket(color) {
    // Use five bits per channel to bound the histogram for highly varied scenes.
    return ((color >> 9) & 0x7c00) | ((color >> 6) & 0x03e0) | ((color >> 3) & 0x001f);
  }

  function measureBox(samples) {
    const min = [255, 255, 255];
    const max = [0, 0, 0];
    let count = 0;
    for (const sample of samples) {
      count += sample.count;
      for (let channel = 0; channel < 3; channel++) {
        min[channel] = Math.min(min[channel], sample.rgb[channel]);
        max[channel] = Math.max(max[channel], sample.rgb[channel]);
      }
    }
    const ranges = max.map((value, channel) => value - min[channel]);
    const range = Math.max(...ranges);
    return { samples, count, channel: ranges.indexOf(range), score: range * Math.sqrt(count) };
  }

  function quantize(frames) {
    const histogram = new Map();
    for (const { pixels } of frames) {
      for (let offset = 0; offset < pixels.length; offset += 4) {
        const bucket = colorBucket(readColor(pixels, offset));
        let sample = histogram.get(bucket);
        if (!sample) {
          sample = { bucket, rgb: [0, 0, 0], count: 0 };
          histogram.set(bucket, sample);
        }
        sample.count++;
        sample.rgb[0] += pixels[offset];
        sample.rgb[1] += pixels[offset + 1];
        sample.rgb[2] += pixels[offset + 2];
      }
    }

    const samples = [...histogram.values()];
    for (const sample of samples) sample.rgb = sample.rgb.map(value => value / sample.count);

    const boxes = [measureBox(samples)];
    while (boxes.length < 256) {
      let splitIndex = -1;
      let bestScore = 0;
      for (let index = 0; index < boxes.length; index++) {
        if (boxes[index].score > bestScore) {
          bestScore = boxes[index].score;
          splitIndex = index;
        }
      }
      if (splitIndex < 0) break;

      const box = boxes[splitIndex];
      const sorted = box.samples.sort((a, b) => a.rgb[box.channel] - b.rgb[box.channel]);
      let split = 1;
      let count = sorted[0].count;
      while (split < sorted.length - 1 && count < box.count / 2) count += sorted[split++].count;
      boxes[splitIndex] = measureBox(sorted.slice(0, split));
      boxes.push(measureBox(sorted.slice(split)));
    }

    const indices = new Uint8Array(1 << 15);
    const colors = boxes.map((box, index) => {
      const sums = [0, 0, 0];
      for (const sample of box.samples) {
        indices[sample.bucket] = index;
        for (let channel = 0; channel < 3; channel++) sums[channel] += sample.rgb[channel] * sample.count;
      }
      const [red, green, blue] = sums.map(value => Math.round(value / box.count));
      return (red << 16) | (green << 8) | blue;
    });
    return { colors, indexColor: color => indices[colorBucket(color)] };
  }

  function makePalette(frames) {
    const exact = new Map();
    for (const { pixels } of frames) {
      for (let offset = 0; offset < pixels.length; offset += 4) {
        const color = readColor(pixels, offset);
        if (exact.has(color)) continue;
        if (exact.size === 256) return quantize(frames);
        exact.set(color, exact.size);
      }
    }
    return { colors: [...exact.keys()], indexColor: color => exact.get(color) };
  }

  function compress(pixels, indexColor, minBits) {
    const clearCode = 1 << minBits;
    const endCode = clearCode + 1;
    const table = new Map();
    let nextCode = endCode + 1;
    let codeBits = minBits + 1;
    const bytes = [0];
    let blockStart = 0;
    let packed = 0;
    let packedBits = 0;

    function writeByte(byte) {
      if (bytes.length - blockStart === 256) {
        bytes[blockStart] = 255;
        blockStart = bytes.length;
        bytes.push(0);
      }
      bytes.push(byte);
    }

    function writeCode(code) {
      packed |= code << packedBits;
      packedBits += codeBits;
      while (packedBits >= 8) {
        writeByte(packed & 255);
        packed >>>= 8;
        packedBits -= 8;
      }
    }

    function growCodeSize() {
      // The decoder adds the previous dictionary entry after reading this code.
      if (codeBits < 12 && nextCode === (1 << codeBits)) codeBits++;
    }

    writeCode(clearCode);
    let prefix = indexColor(readColor(pixels, 0));
    for (let offset = 4; offset < pixels.length; offset += 4) {
      const colorIndex = indexColor(readColor(pixels, offset));
      const key = (prefix << 8) | colorIndex;
      const code = table.get(key);
      if (code !== undefined) {
        prefix = code;
        continue;
      }

      writeCode(prefix);
      if (nextCode < 4096) {
        growCodeSize();
        table.set(key, nextCode++);
      } else {
        writeCode(clearCode);
        table.clear();
        nextCode = endCode + 1;
        codeBits = minBits + 1;
      }
      prefix = colorIndex;
    }
    writeCode(prefix);
    growCodeSize();
    writeCode(endCode);
    if (packedBits) writeByte(packed);
    bytes[blockStart] = bytes.length - blockStart - 1;
    bytes.push(0);
    return Uint8Array.from(bytes);
  }

  function word(value) {
    return [value & 255, value >> 8];
  }

  // The preview supplies opaque RGBA data with its selected background already composited.
  function encode(frames, width, height) {
    if (!Number.isInteger(width) || width < 1 || width > 65535 ||
        !Number.isInteger(height) || height < 1 || height > 65535 || !frames.length ||
        frames.some(({ pixels, delay }) => pixels.length !== width * height * 4 || !Number.isFinite(delay))) {
      throw new RangeError('Invalid GIF frame dimensions or timing');
    }

    const { colors, indexColor } = makePalette(frames);
    const paletteBits = Math.max(1, Math.ceil(Math.log2(colors.length)));
    const minBits = Math.max(2, paletteBits);
    const screen = [
      ...word(width), ...word(height), 0xf0 | (paletteBits - 1), 0, 0
    ];
    for (let index = 0; index < (1 << paletteBits); index++) {
      const color = colors[index] ?? 0;
      screen.push(color >> 16, (color >> 8) & 255, color & 255);
    }

    // The Netscape application extension requests continuous looping.
    const parts = ['GIF89a', Uint8Array.from(screen), Uint8Array.of(0x21, 0xff, 11),
      'NETSCAPE2.0', Uint8Array.of(3, 1, 0, 0, 0)];
    for (const { pixels, delay } of frames) {
      const centiseconds = Math.min(65535, Math.max(2, Math.round(delay / 10)));
      parts.push(Uint8Array.of(
        0x21, 0xf9, 4, 4, ...word(centiseconds), 0, 0, // Frame timing and disposal.
        0x2c, 0, 0, 0, 0, ...word(width), ...word(height), 0, minBits // Full canvas image.
      ));
      parts.push(compress(pixels, indexColor, minBits));
    }
    parts.push(Uint8Array.of(0x3b));
    return new Blob(parts, { type: 'image/gif' });
  }

  window.PonyCreatorGif = { encode };
})();
