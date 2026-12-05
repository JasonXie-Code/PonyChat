(function (global) {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean.length === 3
      ? clean.split('').map(c => c + c).join('')
      : clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    const toHex = x => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0');
    return '#' + toHex(r) + toHex(g) + toHex(b);
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return { h: h * 360, s: s * 100, l: l * 100 };
  }

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    s = clamp(s, 0, 100) / 100;
    l = clamp(l, 0, 100) / 100;
    if (s === 0) {
      const v = Math.round(l * 255);
      return { r: v, g: v, b: v };
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue2rgb = (t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return {
      r: Math.round(hue2rgb(h + 1 / 3) * 255),
      g: Math.round(hue2rgb(h) * 255),
      b: Math.round(hue2rgb(h - 1 / 3) * 255)
    };
  }

  function mixHex(hexA, hexB, t) {
    const a = hexToRgb(hexA), b = hexToRgb(hexB);
    return rgbToHex(
      a.r + (b.r - a.r) * t,
      a.g + (b.g - a.g) * t,
      a.b + (b.b - a.b) * t
    );
  }

  // Hue-shifted pixel-art shading (Pony Town style: cool rich shadows, soft warm highlights)
  function shiftShade(hex, dl, ds, dh) {
    const rgb = hexToRgb(hex);
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    let hueShift = dh || 0;
    if (!dh) {
      // Naturally pull shadows slightly toward cool blue-violet (~235deg) and highlights toward warm yellow (~55deg)
      if (dl < 0) {
        const diff = ((235 - hsl.h + 540) % 360) - 180;
        hueShift = clamp(diff * 0.14, -14, 14);
      } else if (dl > 0) {
        const diff = ((55 - hsl.h + 540) % 360) - 180;
        hueShift = clamp(diff * 0.10, -10, 10);
      }
    }
    const newL = clamp(hsl.l + dl, 8, 97);
    const newS = hsl.s < 8
      ? clamp(hsl.s + (dl < 0 ? 12 : 0), 0, 28)
      : clamp(hsl.s + (ds || 0), 5, 98);
    const out = hslToRgb(hsl.h + hueShift, newS, newL);
    return rgbToHex(out.r, out.g, out.b);
  }

  function makeRamp(baseHex, isCoat) {
    const rgb = hexToRgb(baseHex);
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const veryLight = hsl.l > 84;
    const veryDark = hsl.l < 26;

    const hi = veryLight ? '#ffffff' : shiftShade(baseHex, 12, -4);
    const mid = baseHex;
    const sh = veryLight
      ? shiftShade(baseHex, -13, 14)
      : shiftShade(baseHex, -13, 6);
    const far = veryLight
      ? shiftShade(baseHex, -22, 16)
      : shiftShade(baseHex, -21, 8);
    const out = veryDark
      ? shiftShade(baseHex, -14, 4)
      : veryLight
        ? shiftShade(baseHex, -42, 18)
        : shiftShade(baseHex, -34, 10);
    const innerEar = mixHex(baseHex, '#f5a3b8', veryLight ? 0.35 : 0.42);
    const blush = mixHex(baseHex, '#ff7ca8', isCoat ? 0.45 : 0.35);

    return { hi, mid, sh, far, out, innerEar, blush };
  }

  function buildPonyPalette(config) {
    const coat = makeRamp(config.coat, true);
    const mane = makeRamp(config.mane, false);
    const mane2 = makeRamp(config.mane2 || shiftShade(config.mane, 12, -6), false);
    const mane3 = makeRamp(config.mane3 || config.mane2 || config.mane, false);

    const eyeBase = config.eye || '#2374b8';
    const eyeDark = shiftShade(eyeBase, -18, 12);
    const eyeLight = shiftShade(eyeBase, 22, 6);
    const eyeOut = '#2a2238';

    const scarfBase = config.scarfColor || '#d94b5a';
    const scarfStripe = config.scarfStripe || '#f9e39b';
    const scarf = makeRamp(scarfBase, false);
    const scarfS = makeRamp(scarfStripe, false);

    const hornBase = config.hornColor || shiftShade(config.coat, 6, -4);
    const horn = makeRamp(hornBase, true);

    return {
      // Coat tokens
      'o': coat.out,       // Coat colored outline
      'c': coat.mid,       // Coat base
      'h': coat.hi,        // Coat highlight
      's': coat.sh,        // Coat shadow
      'f': coat.far,       // Far-side leg coat
      'd': shiftShade(coat.far, -12, 8), // Far-side leg dark outline/joint
      'e': coat.innerEar,  // Inner ear soft warm shade
      'b': coat.blush,     // Cute rosy cheek blush
      'm': shiftShade(coat.out, 6, 4),   // Soft smile / nostril line

      // Eye tokens (G4 expressive eyes!)
      'L': eyeOut,         // Lash & upper lid line
      'W': '#ffffff',      // Pure white sclera & specular catchlights
      'P': '#1a1526',      // Pupil dark core
      'I': eyeBase,        // Iris main color
      'D': eyeDark,        // Upper iris deep shade
      'G': eyeLight,       // Lower iris luminous highlight

      // Mane primary tokens
      'M': mane.mid,       // Mane base
      'H': mane.hi,        // Mane highlight
      'S': mane.sh,        // Mane shadow
      'O': mane.out,       // Mane colored outline

      // Mane secondary / stripe tokens
      '2': mane2.mid,
      '3': mane2.hi,
      '4': mane2.sh,
      '5': mane2.out,

      // Mane tertiary accent (e.g. rainbow tip)
      '6': mane3.mid,
      '7': mane3.sh,

      // Horn tokens
      'u': horn.mid,
      'U': horn.hi,
      'v': horn.out,

      // Winter scarf tokens
      'r': scarf.mid,
      'R': scarf.hi,
      'q': scarf.sh,
      'Q': scarf.out,
      'y': scarfS.mid,
      'Y': scarfS.sh,

      // Cutie mark accents (overridden per mark)
      'k': config.markColor1 || '#ffe66d',
      'K': config.markColor2 || '#ffffff',
      'j': config.markColor3 || '#ff6b9d'
    };
  }

  const PONY_PRESETS = [
    {
      id: 'cyan',
      name: '青云小马',
      enName: 'Sky Breeze',
      species: 'earth',
      coat: '#1fbdee',
      coatShade: '#1997be',
      coatOutline: '#004f68',
      coatFarOutline: '#003f53',
      mane: '#6ee1e4',
      maneShade: '#58b4b6',
      maneOutline: '#206163',
      mane2: '#6ee1e4',
      mane3: '#a6f7f0',
      eye: '#215571',
      eyelash: false,
      maneStyle: 'breezy',
      tailStyle: 'breezy',
      cutieMark: 'none',
      markColor1: '#eef9ff',
      markColor2: '#a8e6ff',
      markColor3: '#ffffff',
      scarf: false,
      scarfColor: '#e25365',
      scarfStripe: '#fff0b3'
    },
    {
      id: 'twilight',
      name: '暮光星辰',
      enName: 'Twilight',
      species: 'alicorn',
      coat: '#dd94ff',
      coatShade: '#b07bc7',
      coatOutline: '#572f66',
      coatFarOutline: '#410059',
      mane: '#242b6b',
      maneShade: '#15005b',
      maneOutline: '#05003d',
      mane2: '#dd2998',
      mane2Shade: '#b90077',
      mane2Outline: '#74003d',
      mane3: '#580b80',
      mane3Shade: '#410059',
      eye: '#580b80',
      eyelash: true,
      hornGlow: true,
      maneStyle: 'bangs',
      tailStyle: 'sleek',
      cutieMark: 'star',
      markColor1: '#dd2998',
      markColor2: '#ffffff',
      markColor3: '#ff69df',
      scarf: true,
      scarfColor: '#d9456b',
      scarfStripe: '#fce29a'
    },
    {
      id: 'rainbow',
      name: '云宝疾风',
      enName: 'Rainbow',
      species: 'pegasus',
      coat: '#8fd9f9',
      mane: '#eb4958',
      mane2: '#ffcf48',
      mane3: '#3cc78a',
      eye: '#d63376',
      maneStyle: 'spiky',
      tailStyle: 'spiky',
      cutieMark: 'bolt',
      markColor1: '#ffffff',
      markColor2: '#ffdf4d',
      markColor3: '#ff5266',
      scarf: false,
      scarfColor: '#3d79e0',
      scarfStripe: '#ffdf5c'
    },
    {
      id: 'fluttershy',
      name: '柔柔暖冬',
      enName: 'Fluttershy',
      species: 'pegasus',
      coat: '#fcf0a4',
      mane: '#f7a8ca',
      mane2: '#fbd0e3',
      mane3: '#e784b0',
      eye: '#2d9e95',
      maneStyle: 'long',
      tailStyle: 'long',
      cutieMark: 'butterfly',
      markColor1: '#f584b5',
      markColor2: '#7bd8d8',
      markColor3: '#ffe5f0',
      scarf: true,
      scarfColor: '#5db8a6',
      scarfStripe: '#fff5c8'
    },
    {
      id: 'pinkie',
      name: '萍琪雪糖',
      enName: 'Pinkie',
      species: 'earth',
      coat: '#f5b9d2',
      coatShade: '#c494a8',
      coatOutline: '#6a4857',
      coatFarOutline: '#553a46',
      mane: '#eb468c',
      maneShade: '#bc3870',
      maneOutline: '#660830',
      mane2: '#cd0064',
      mane2Shade: '#a40050',
      mane3: '#bc3870',
      eye: '#37aad7',
      eyelash: true,
      openSmile: true,
      maneStyle: 'poofy',
      tailStyle: 'poofy',
      cutieMark: 'balloon',
      markColor1: '#7dcdf0',
      markColor2: '#beb978',
      markColor3: '#faf5aa',
      scarf: true,
      scarfColor: '#e8505b',
      scarfStripe: '#ffffff'
    },
    {
      id: 'rarity',
      name: '珍奇冰晶',
      enName: 'Rarity',
      species: 'unicorn',
      coat: '#f0f2f8',
      mane: '#6944a6',
      mane2: '#8d64cc',
      mane3: '#502f87',
      eye: '#296cc9',
      maneStyle: 'curled',
      tailStyle: 'curled',
      cutieMark: 'diamond',
      markColor1: '#5cc5f2',
      markColor2: '#c5f1ff',
      markColor3: '#2a91cc',
      scarf: true,
      scarfColor: '#b8326a',
      scarfStripe: '#f7d9e6'
    },
    {
      id: 'applejack',
      name: '苹果嘉儿',
      enName: 'Applejack',
      species: 'earth',
      coat: '#f4aa52',
      mane: '#fce086',
      mane2: '#fff2be',
      mane3: '#e8be54',
      eye: '#3ea85b',
      maneStyle: 'long',
      tailStyle: 'sleek',
      cutieMark: 'apple',
      markColor1: '#e63e45',
      markColor2: '#6ec454',
      markColor3: '#ff8a8a',
      scarf: true,
      scarfColor: '#3f8a57',
      scarfStripe: '#f2d479'
    }
  ];

  const COAT_SWATCHES = [
    '#3ac6f2', '#cca3f2', '#8fd9f9', '#fcf0a4',
    '#fab5d2', '#f0f2f8', '#f4aa52', '#a8e6cf',
    '#ffd3b6', '#ffaaa5', '#b5b8f2', '#e8d5b7'
  ];

  const MANE_SWATCHES = [
    '#95ece6', '#2b3975', '#eb4958', '#f7a8ca',
    '#e94d90', '#6944a6', '#fce086', '#4ecdc4',
    '#ff9a52', '#52b788', '#f8f9fa', '#4a4e69'
  ];

  const EYE_SWATCHES = [
    '#1c77ba', '#6d399c', '#d63376', '#2d9e95',
    '#34a8e8', '#296cc9', '#3ea85b', '#e67e22',
    '#c0392b', '#8e44ad'
  ];

  const SCARF_SWATCHES = [
    { c: '#e25365', s: '#fff0b3', name: '暖炉红' },
    { c: '#5db8a6', s: '#fff5c8', name: '薄荷绿' },
    { c: '#3d79e0', s: '#ffdf5c', name: '雪夜蓝' },
    { c: '#b8326a', s: '#f7d9e6', name: '浆果紫' },
    { c: '#3f8a57', s: '#f2d479', name: '松林绿' },
    { c: '#f2994a', s: '#fff4d1', name: '姜饼橙' }
  ];

  global.PonyPalette = {
    clamp,
    hexToRgb,
    rgbToHex,
    mixHex,
    shiftShade,
    buildPonyPalette,
    PONY_PRESETS,
    COAT_SWATCHES,
    MANE_SWATCHES,
    EYE_SWATCHES,
    SCARF_SWATCHES
  };
})(window);
