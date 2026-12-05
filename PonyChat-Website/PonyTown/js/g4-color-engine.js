(function () {
  'use strict';

  const paints = ['fill', 'stroke', 'stop-color'];
  const colorPattern = /^#(?:[a-f\d]{3}|[a-f\d]{6})$/i;
  const clamp = value => Math.min(1, Math.max(0, value));
  const wrap = hue => (hue + 1) % 1;

  function hex(value) {
    if (typeof value !== 'string' || !colorPattern.test(value)) return null;
    const color = value.toLowerCase();
    return color.length === 7 ? color : '#' + [...color.slice(1)].map(digit => digit + digit).join('');
  }

  function rgb(color) {
    return [1, 3, 5].map(index => Number.parseInt(color.slice(index, index + 2), 16) / 255);
  }

  function components(color) {
    const [red, green, blue] = rgb(color);
    const maximum = Math.max(red, green, blue);
    const minimum = Math.min(red, green, blue);
    const range = maximum - minimum;
    let hue = 0;
    if (range) {
      if (maximum === red) hue = (green - blue) / range;
      else if (maximum === green) hue = 2 + (blue - red) / range;
      else hue = 4 + (red - green) / range;
    }
    return [wrap(hue / 6), maximum, minimum, range];
  }

  function hsl(color) {
    const [hue, maximum, minimum, range] = components(color);
    const lightness = (maximum + minimum) / 2;
    return [hue, range ? range / (1 - Math.abs(2 * lightness - 1)) : 0, lightness];
  }

  function hsv(color) {
    const [hue, maximum, , range] = components(color);
    return [hue, maximum ? range / maximum : 0, maximum];
  }

  function colorFromChroma(hue, chroma, offset) {
    const sector = wrap(hue) * 6;
    const intermediate = chroma * (1 - Math.abs(sector % 2 - 1));
    const channels = [
      [chroma, intermediate, 0], [intermediate, chroma, 0], [0, chroma, intermediate],
      [0, intermediate, chroma], [intermediate, 0, chroma], [chroma, 0, intermediate]
    ][Math.floor(sector)];
    return '#' + channels.map(value => Math.round(clamp(value + offset) * 255)
      .toString(16).padStart(2, '0')).join('');
  }

  function fromHsl(hue, saturation, lightness) {
    const chroma = (1 - Math.abs(2 * lightness - 1)) * clamp(saturation);
    return colorFromChroma(hue, chroma, lightness - chroma / 2);
  }

  function fromHsv(hue, saturation, value) {
    const chroma = value * clamp(saturation);
    return colorFromChroma(hue, chroma, value - chroma);
  }

  function shade(color, factor, hueShift = 0, saturationFactor = 1) {
    const [hue, saturation, lightness] = hsl(color);
    return fromHsl(wrap(hue + hueShift), saturation * saturationFactor, lightness * factor);
  }

  function coatPalette(base, colors) {
    const source = base.colorMap || {};
    const chosen = hex(colors.coat);
    const original = hex(source.coat?.[0]);
    const coat = chosen || original || '#ffe7c1';
    const isOriginal = coat === original;
    const sourceColor = role => isOriginal ? hex(source[role]?.[0]) : null;
    const coatOutline = hex(colors.coatOutline) || sourceColor('coatOutline') || shade(coat, 0.74, -0.012, 1.15);
    const coatFar = sourceColor('coatFar') || shade(coat, 0.90);
    const coatFarOutline = sourceColor('coatFarOutline') || shade(coatOutline, 0.88, -0.006, 1.05);

    const customFetlock = hex(colors.fetlock);
    const fetlock = customFetlock || sourceColor('fetlock') || shade(coat, 0.86, -0.01, 0.72);
    const fetlockOutline = customFetlock
      ? shade(customFetlock, 0.74, -0.012, 1.12)
      : sourceColor('fetlockOutline') || shade(coatOutline, 0.84, -0.01, 0.86);
    const fetlockFar = customFetlock
      ? shade(customFetlock, 0.92)
      : sourceColor('fetlockFar') || shade(coat, 0.81, -0.01, 0.72);
    const fetlockFarOutline = customFetlock
      ? shade(customFetlock, 0.70, -0.012, 1.12)
      : sourceColor('fetlockFarOutline') || shade(coatOutline, 0.80, -0.01, 0.86);

    return {
      coat,
      coatOutline,
      coatFar,
      coatFarOutline,
      fetlock,
      fetlockOutline,
      fetlockFar,
      fetlockFarOutline,
      hornGroove: shade(coatOutline, 0.76, -0.008, 1.08)
    };
  }

  function insideMaskOrClip(node) {
    let cur = node;
    while (cur) {
      const name = cur.localName;
      if (name === 'mask' || name === 'clipPath') return true;
      cur = cur.parentNode;
    }
    return false;
  }

  function capture(roots, colorSlots = {}) {
    const slots = new Map();
    for (const [role, originals] of Object.entries(colorSlots)) {
      if (!Array.isArray(originals)) continue;
      for (const original of originals) {
        const color = hex(original);
        if (color && !slots.has(color)) slots.set(color, role);
      }
    }
    const entries = [];
    for (const root of roots) {
      if (insideMaskOrClip(root)) continue;
      for (const node of [root, ...root.querySelectorAll('[fill], [stroke], [stop-color]')]) {
        if (insideMaskOrClip(node)) continue;
        for (const attribute of paints) {
          const original = node.getAttribute(attribute);
          const color = hex(original);
          if (!color) continue;
          node.setAttribute('data-orig-' + attribute, original);
          entries.push({node, attribute, original, color, role: slots.get(color), current: original});
        }
      }
    }
    return entries;
  }

  function mapPaints(entries, getColor) {
    const cache = new Map();
    for (const entry of entries) {
      const key = entry.role + ':' + entry.attribute + ':' + entry.color;
      if (!cache.has(key)) cache.set(key, getColor(entry));
      const next = cache.get(key) || entry.original;
      if (next !== entry.current) {
        entry.node.setAttribute(entry.attribute, next);
        entry.current = next;
      }
    }
  }

  function inherited(role, coat, slot) {
    if (role === 'groove') return coat.hornGroove;
    if (coat[role]) return coat[role];
    if (role === 'primary') return slot === 'wing-back' ? coat.coatFar : coat.coat;
    if (role === 'primaryOutline' || role === 'outline') {
      return slot === 'wing-back' ? coat.coatFarOutline : coat.coatOutline;
    }
    if (role === 'secondary') return slot === 'wing-back' ? coat.coatFarOutline : coat.coatFar;
    if (role === 'accent') return coat.hornGroove;
    return null;
  }

  function custom(role, group) {
    const key = role === 'coat' ? 'primary' : role;
    const primary = hex(group.primary);
    if (key === 'primaryOutline' || key === 'outline' || key === 'coatOutline') {
      return hex(group.outline) || (primary && shade(primary, 0.68, -0.012, 1.15));
    }
    if (key === 'secondaryOutline' || key === 'accentOutline') {
      const fill = hex(group[key.replace('Outline', '')]) || primary;
      return fill && shade(fill, 0.68, -0.012, 1.15);
    }
    if (key === 'coatFar') return primary && shade(primary, 0.88);
    if (key === 'coatFarOutline') return primary && shade(primary, 0.70, -0.012, 1.15);
    if (key === 'groove' || key === 'hornGroove') {
      return hex(group.accent) || (primary && shade(primary, 0.62, -0.012, 1.15));
    }
    return hex(group[key]);
  }

  function iris(entry, target) {
    if (!target) return null;
    const [, saturation, value] = hsv(entry.color);
    if (saturation < 0.14 || value < 0.08) return null;
    const [targetHue, targetSaturation, targetValue] = hsv(target);
    return fromHsv(targetHue, targetSaturation * (0.42 + saturation * 0.58),
      clamp(value * (0.54 + 0.66 * targetValue)));
  }

  function eyeColors(entries, colors, facing, coat, sharedEye = false, fallbackIris = null) {
    const near = hex(colors.eye) || hex(fallbackIris);
    const far = sharedEye ? null : hex(colors.eyeFar);
    const shadow = hex(colors.eyeShadow);
    const hasIris = entries.some(entry => entry.role === 'iris' || entry.role === 'irisFar');
    const visible = !sharedEye && facing === 'right' ? far || near : near;
    const other = !sharedEye && facing === 'right' ? near : far || near;
    mapPaints(entries, entry => {
      if (entry.role === 'coat') return coat.coat;
      if (entry.role === 'coatOutline') return coat.coatOutline;
      if (entry.role === 'eyeShadow') return shadow;
      if (entry.role === 'irisFar') return iris(entry, other);
      if (entry.role === 'iris' || (!hasIris && !entry.role)) return iris(entry, visible);
      return null;
    });
  }

  function recolor(entries, piece, state, coat) {
    const colors = state.colors || {};
    const slot = piece.slot;
    if (slot === 'eye') {
      eyeColors(entries, colors, state.facing, coat, Boolean(piece.sharedEyeColor), piece.fallbackEyeColor || null);
      return;
    }
    if (slot === 'base' || slot === 'base-ear' || slot === 'base-blink' || slot === 'mouth') {
      mapPaints(entries, entry => inherited(entry.role, coat, slot));
      return;
    }
    if (slot === 'face-mark') {
      mapPaints(entries, entry => coat[entry.role] || null);
      return;
    }
    let groupName = slot;
    if (slot.startsWith('mane-') || (slot === 'tail' && state.tailFollowsMane)) groupName = 'mane';
    if (slot === 'wing-back') groupName = 'wing';
    const group = colors[groupName] || {};
    const mode = group.mode && group.mode !== 'auto' ? group.mode : piece.inheritCoat ? 'coat' : 'original';
    mapPaints(entries, entry => {
      if (mode === 'coat') return inherited(entry.role, coat, slot);
      if (mode === 'custom') return custom(entry.role, group);
      return null;
    });
  }

  window.PonyChatG4ColorEngine = {capture, coatPalette, recolor, shade};
})();
