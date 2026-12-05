(function () {
  'use strict';

  const species = ['earth', 'unicorn', 'pegasus', 'alicorn'];
  const backgrounds = ['cream', 'transparent', 'meadow', 'snow', 'night', 'green'];
  const headViews = ['side', '3q'];
  const eyePupilShapes = ['original', 'round', 'slit', 'heart', 'star', 'ring', 'none'];
  const eyeHighlightStyles = ['original', 'classic', 'sparkle', 'heart', 'triple', 'none'];
  const earPoses = ['perked', 'normal', 'relaxed', 'droop', 'pinned'];
  const earStyles = ['default', 'fluffy', 'bat', 'changeling'];
  const expressions = [
    'normal', 'calm', 'happy', 'laugh', 'sleep', 'angry', 'sad',
    'surprised', 'sneeze', 'yawn', 'wink', 'silly_wink', 'chew'
  ];
  const overlayOptions = ['blush', 'tears', 'cry', 'hearts', 'sleepZzz'];
  const etherealModes = ['', 'luna', 'celestia'];
  const defaultEyeDetail = Object.freeze({
    gazeX: 0,
    gazeY: 0,
    pupilShape: 'original',
    pupilScale: 1,
    pupilColor: null,
    highlightStyle: 'original',
    highlightX: 0,
    highlightY: 0,
    highlightScale: 1,
    highlightOpacity: 1,
    highlightColor: '#ffffff'
  });
  const defaultEar = Object.freeze({
    pose: 'normal',
    style: 'default',
    angle: 0,
    scale: 1,
    x: 0,
    y: 0
  });
  const colorGroups = ['mane', 'tail', 'wing', 'horn', 'hat', 'glasses', 'neck'];
  const positionedSlots = ['cutie-mark', 'hat', 'glasses', 'neck'];

  // Curated G4 Studio Palettes [coat, manePrimary, maneSecondary, maneAccent, eye]
  const swatches = [
    ['#ffe7c1', '#fb9e3a', '#f7b65b', '#fbe48e', '#3cdbcb'],
    ['#d19fe4', '#263876', '#662d91', '#ed428c', '#693d96'],
    ['#b8f0d8', '#1e5b78', '#3e9999', '#f9d478', '#2c8a7a'],
    ['#ffd7e8', '#df3887', '#f06ba6', '#ffd278', '#42a4db'],
    ['#9fd8f8', '#e53935', '#f5a623', '#42a5f5', '#c2367c'],
    ['#fff5a8', '#f2a4c2', '#f7c5da', '#ffe6f0', '#38a092'],
    ['#f1eef5', '#5f3785', '#7d4ea8', '#b894dc', '#3d79c2'],
    ['#f8b864', '#f8eb8e', '#fff6b8', '#f5d152', '#4da851'],
    ['#d7dff6', '#333b7a', '#646cc2', '#a8b8ff', '#4b8cd6'],
    ['#e8d5c2', '#704a3d', '#a67458', '#f0c56e', '#588c68']
  ];

  const coatSwatches = [
    { hex: '#ffe7c1', label: '金梨奶油' },
    { hex: '#f4f49b', label: '明亮麦黄' },
    { hex: '#f7d673', label: '暖金梨色' },
    { hex: '#d19fe4', label: '薰衣草紫' },
    { hex: '#f7b7d2', label: '樱花蜜粉' },
    { hex: '#9edbf9', label: '晴空天蓝' },
    { hex: '#fff59e', label: '柔和鹅黄' },
    { hex: '#f2f1f6', label: '珍珠月白' },
    { hex: '#f9b265', label: '暖阳果橘' },
    { hex: '#b6ecd8', label: '薄荷星霜' },
    { hex: '#c8d2f8', label: '星夜浅蓝' },
    { hex: '#545864', label: '暗影玄灰' }
  ];

  const maneSwatches = [
    { hex: '#fb9e3a', label: '金梨橙金' },
    { hex: '#d83834', label: '苹果绯红' },
    { hex: '#7f502d', label: '焦糖栗棕' },
    { hex: '#263876', label: '暮光深蓝' },
    { hex: '#e84393', label: '莓果粉红' },
    { hex: '#63398c', label: '宝石绛紫' },
    { hex: '#f5e67d', label: '麦浪金黄' },
    { hex: '#257087', label: '深海孔雀' },
    { hex: '#f29bc1', label: '樱瓣浅粉' },
    { hex: '#2f3245', label: '午夜墨蓝' },
    { hex: '#88c999', label: '青柠薄荷' },
    { hex: '#f0ece6', label: '霜雪银白' }
  ];

  const eyeSwatches = [
    { hex: '#3cdbcb', label: '青碧翡翠' },
    { hex: '#4caf50', label: '苹果翠绿' },
    { hex: '#7c4ba8', label: '紫晶星瞳' },
    { hex: '#3b9be0', label: '晴空琉璃' },
    { hex: '#e0538b', label: '玫瑰莓红' },
    { hex: '#f09c38', label: '暖阳琥珀' },
    { hex: '#48b8a6', label: '松石碧绿' },
    { hex: '#b83245', label: '暗红晶瞳' }
  ];

  const magicSwatches = [
    { hex: '#7dd1f5', label: '冰蓝星芒' },
    { hex: '#e57bff', label: '暮光紫辉' },
    { hex: '#ffe066', label: '炽日金光' },
    { hex: '#6ef0a8', label: '翠玉灵辉' },
    { hex: '#ff7a9e', label: '樱桃粉光' },
    { hex: '#a5b4fc', label: '月华靛蓝' },
    { hex: '#ff9f43', label: '暖阳橙焰' }
  ];

  const fallbackColors = {
    mane: ['#58448e', '#ab5cb2', '#ffb8d9'],
    tail: ['#58448e', '#ab5cb2', '#ffb8d9'],
    wing: ['#a9b1e4', '#e2bded', '#f9d7f2'],
    horn: ['#d7b1e6', '#efd3f2', '#bb7ec9'],
    hat: ['#926745', '#f0c683', '#ffdba7'],
    glasses: ['#583d70', '#dfacda', '#edd3ef'],
    neck: ['#585299', '#ffafae', '#fff09d']
  };

  const hex = value => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value.toLowerCase() : null;
  const clamp = (value, fallback, min, max) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  const selection = (items, value, fallback) => items.includes(value) ? value : fallback;
  const clone = value => JSON.parse(JSON.stringify(value));

  function create(library, sanitizeMark) {
    const partIndex = new Map(library.parts.map(part => [part.id, part]));
    const baseIds = Object.keys(library.bases);
    const slotIds = Object.keys(library.slots).filter(slot => !library.slots[slot].linkedTo);

    const nativeSlots = ['mane-front', 'mane-back', 'mane-far', 'tail', 'eye', 'mouth'];
    const legacyPartAliases = {
      'starlight-glimmer-trot-mane-front': 'starlight-s6-mane-front-side',
      'starlight-glimmer-trot-mane-back': 'starlight-s6-mane-back-side',
      'starlight-glimmer-trot-tail': 'starlight-s6-tail-side'
    };

    function resolveAlias(id) {
      return typeof id === 'string' && Object.hasOwn(legacyPartAliases, id) ? legacyPartAliases[id] : id;
    }

    function fits(id, base) {
      const piece = partIndex.get(id);
      return Boolean(piece) && (!piece.baseTypes || piece.baseTypes.includes(base));
    }

    function disabled(base, slot) {
      const list = library.bases[base]?.disabledSlots || [];
      return list.includes(slot) || (slot === 'wing-back' && list.includes('wing'));
    }

    function partFor(slot, id, base) {
      if (partIndex.get(id)?.slot !== slot) return null;
      if (base && (disabled(base, slot) || !fits(id, base))) return null;
      return id;
    }

    function coatFor(base) {
      return hex(library.bases[base]?.colorMap?.coat?.[0]) || '#ffe7c1';
    }

    function defaultParts(base, kind) {
      return {
        ...Object.fromEntries(slotIds.map(slot => [slot, library.slots[slot].default || null])),
        ...library.bases[base].defaultParts,
        ...library.speciesDefaults?.[kind]
      };
    }

    function validateMark(mark) {
      if (mark?.kind === 'svg' && typeof mark.data === 'string' && mark.data.length <= 500_000) {
        return { kind: 'svg', data: sanitizeMark(mark.data) };
      }
      if (mark?.kind === 'png' && typeof mark.data === 'string' && mark.data.length <= 1_450_000 &&
          /^data:image\/png;base64,iVBORw0KGgo[\w+/]*={0,2}$/.test(mark.data)) {
        const bytes = atob(mark.data.slice(22, 54));
        const header = Uint8Array.from(bytes, value => value.charCodeAt(0));
        const view = new DataView(header.buffer);
        const width = view.getUint32(16);
        const height = view.getUint32(20);
        if (width > 0 && width <= 2048 && height > 0 && height <= 2048) return { kind: 'png', data: mark.data };
      }
      throw new Error('请选择不超过 2048×2048、1 MB 的 PNG，或 500 KB 以内的 SVG。');
    }

    function normalize(input = {}) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('配置格式不正确。');
      const base = selection(baseIds, input.base, library.defaultBase);
      const lock = library.bases[base].speciesLock;
      const kind = lock || selection(species, input.species, 'earth');
      const defaults = defaultParts(base, kind);
      const colors = {
        coat: hex(input.colors?.coat) || coatFor(base),
        coatOutline: hex(input.colors?.coatOutline),
        fetlock: hex(input.colors?.fetlock),
        eye: hex(input.colors?.eye),
        eyeFar: hex(input.colors?.eyeFar),
        eyeShadow: hex(input.colors?.eyeShadow),
        magic: hex(input.colors?.magic) || '#7dd1f5'
      };
      for (const group of colorGroups) {
        const value = input.colors?.[group];
        const [primary, secondary, accent] = fallbackColors[group];
        colors[group] = {
          mode: selection(group === 'horn' || group === 'wing'
            ? ['original', 'custom', 'coat', 'auto'] : ['original', 'custom'], value?.mode,
          group === 'horn' || group === 'wing' ? 'auto' : 'original'),
          primary: hex(value?.primary) || primary,
          secondary: hex(value?.secondary) || secondary,
          accent: hex(value?.accent) || accent,
          outline: hex(value?.outline)
        };
      }
      const eyeInput = input.eyeDetail && typeof input.eyeDetail === 'object' ? input.eyeDetail : {};
      const eyeDetail = {
        gazeX: clamp(eyeInput.gazeX, defaultEyeDetail.gazeX, -6, 6),
        gazeY: clamp(eyeInput.gazeY, defaultEyeDetail.gazeY, -6, 6),
        pupilShape: selection(eyePupilShapes, eyeInput.pupilShape, defaultEyeDetail.pupilShape),
        pupilScale: clamp(eyeInput.pupilScale, defaultEyeDetail.pupilScale, 0.45, 1.55),
        pupilColor: hex(eyeInput.pupilColor),
        highlightStyle: selection(eyeHighlightStyles, eyeInput.highlightStyle, defaultEyeDetail.highlightStyle),
        highlightX: clamp(eyeInput.highlightX, defaultEyeDetail.highlightX, -6, 6),
        highlightY: clamp(eyeInput.highlightY, defaultEyeDetail.highlightY, -6, 6),
        highlightScale: clamp(eyeInput.highlightScale, defaultEyeDetail.highlightScale, 0.4, 1.6),
        highlightOpacity: clamp(eyeInput.highlightOpacity, defaultEyeDetail.highlightOpacity, 0, 1),
        highlightColor: hex(eyeInput.highlightColor) || defaultEyeDetail.highlightColor
      };
      const earInput = input.ear && typeof input.ear === 'object' ? input.ear : {};
      const ear = {
        pose: selection(earPoses, earInput.pose, defaultEar.pose),
        style: selection(earStyles, earInput.style, defaultEar.style),
        angle: clamp(earInput.angle, defaultEar.angle, -35, 45),
        scale: clamp(earInput.scale, defaultEar.scale, 0.75, 1.25),
        x: clamp(earInput.x, defaultEar.x, -8, 8),
        y: clamp(earInput.y, defaultEar.y, -8, 8)
      };
      const rawOverlays = Array.isArray(input.overlays) ? input.overlays : [];
      const overlays = [...new Set(rawOverlays.filter(item => overlayOptions.includes(item)))];
      const name = typeof input.name === 'string' ? input.name.trim().slice(0, 32) : '';
      const subtitle = typeof input.subtitle === 'string' ? input.subtitle.trim().slice(0, 48) : '';
      return {
        rigVersion: Number.isInteger(input.rigVersion) && input.rigVersion >= 1 ? input.rigVersion : 1,
        name,
        subtitle,
        headView: selection(headViews, input.headView, 'side'),
        base,
        species: kind,
        facing: selection(['left', 'right'], input.facing, 'left'),
        background: selection(backgrounds, input.background, 'cream'),
        portraitBackground: selection(['transparent', 'solid', 'gradient'], input.portraitBackground, 'gradient'),
        blink: input.blink !== false,
        breathing: input.breathing !== false,
        avatarGuide: input.avatarGuide === true,
        zoom: clamp(input.zoom, 1, 0.85, 1.6),
        magicGlow: input.magicGlow === true,
        ethereal: selection(etherealModes, input.ethereal, ''),
        expression: selection(expressions, input.expression, 'normal'),
        overlays,
        parts: Object.fromEntries(slotIds.map(slot => {
          const id = resolveAlias(input.parts?.[slot]);
          if (disabled(base, slot)) return [slot, null];
          if (id === null || id === '') return [slot, null];
          return [slot, partFor(slot, id, base) || partFor(slot, defaults[slot], base)];
        })),
        colors,
        eyeDetail,
        ear,
        tailFollowsMane: input.tailFollowsMane === true,
        offsets: Object.fromEntries(positionedSlots.map(slot => {
          const value = input.offsets?.[slot];
          return [slot, {
            x: clamp(value?.x, 0, -35, 35),
            y: clamp(value?.y, 0, -35, 35),
            scale: clamp(value?.scale, 1, 0.4, 2)
          }];
        })),
        customMark: input.customMark ? validateMark(input.customMark) : null
      };
    }

    function changeBase(state, nextBase) {
      const oldBase = state.base;
      if (state.colors.coat === coatFor(oldBase)) state.colors.coat = coatFor(nextBase);
      if (!/^(draft|teen-stallion)$/.test(nextBase)) state.colors.fetlock = null;
      const lock = library.bases[nextBase].speciesLock;
      if (lock) state.species = lock;
      const defaults = defaultParts(nextBase, state.species);
      // Parts are never shared across life stages / genders: swap every incompatible part for the new body's own default.
      for (const slot of slotIds) {
        const id = state.parts[slot];
        if (disabled(nextBase, slot)) state.parts[slot] = null;
        else if (id && !fits(id, nextBase)) state.parts[slot] = defaults[slot] && fits(defaults[slot], nextBase) ? defaults[slot] : null;
      }
      if (state.parts['mane-far'] && !fits(state.parts['mane-far'], nextBase)) state.parts['mane-far'] = null;
      state.base = nextBase;
    }

    function changeSpecies(state, nextSpecies) {
      state.species = nextSpecies;
      for (const [slot, visible] of [
        ['horn', nextSpecies === 'unicorn' || nextSpecies === 'alicorn'],
        ['wing', nextSpecies === 'pegasus' || nextSpecies === 'alicorn']
      ]) {
        if (visible && !state.parts[slot]) state.parts[slot] = defaultParts(state.base, nextSpecies)[slot] || null;
      }
    }

    function randomize(previous) {
      const pick = values => values[Math.floor(Math.random() * values.length)];
      const base = pick(baseIds);
      const kind = library.bases[base].speciesLock || pick(species);
      const [coat, primary, secondary, accent, eye] = pick(swatches);
      const state = normalize({
        base,
        species: kind,
        headView: previous.headView,
        facing: previous.facing,
        background: previous.background,
        portraitBackground: previous.portraitBackground,
        blink: previous.blink,
        breathing: previous.breathing,
        avatarGuide: previous.avatarGuide,
        zoom: previous.zoom,
        colors: { coat, eye, mane: { mode: 'custom', primary, secondary, accent } },
        tailFollowsMane: true
      });
      for (const slot of ['mane-front', 'tail', 'eye', 'mouth', 'cutie-mark', 'face-mark', 'hat', 'glasses', 'neck']) {
        if (disabled(base, slot)) continue;
        const options = library.parts.filter(part => part.slot === slot && !part.hidden &&
          (!part.baseTypes || part.baseTypes.includes(base)));
        const chance = slot === 'face-mark' ? 0.35 : ['hat', 'glasses', 'neck'].includes(slot) ? 0.25 : 1;
        if (options.length && Math.random() < chance) {
          const part = pick(options);
          state.parts[slot] = part.id;
          Object.assign(state.parts, part.companionParts || {});
        }
      }
      return state;
    }

    function slotDisabled(base, slot) {
      return disabled(base, slot);
    }

    return { normalize, changeBase, changeSpecies, randomize, validateMark, slotDisabled };
  }

  function history(initial) {
    const entries = [clone(initial)];
    let index = 0;
    return {
      commit(value) {
        if (JSON.stringify(entries[index]) === JSON.stringify(value)) return;
        entries.splice(index + 1, entries.length, clone(value));
        if (entries.length > 31) entries.shift();
        index = entries.length - 1;
      },
      canUndo: () => index > 0,
      canRedo: () => index < entries.length - 1,
      undo: () => index > 0 ? clone(entries[--index]) : null,
      redo: () => index < entries.length - 1 ? clone(entries[++index]) : null
    };
  }

  function payload(state) {
    const clean = state && typeof state === 'object' ? state : {};
    return {
      format: 'ponychat-g4-character',
      version: 3,
      rigVersion: Number.isInteger(clean.rigVersion) && clean.rigVersion >= 1 ? clean.rigVersion : 1,
      ...clean
    };
  }

  function exportJsonText(state) {
    return JSON.stringify(payload(state), null, 2) + '\n';
  }

  function encode(state) {
    const bytes = new TextEncoder().encode(JSON.stringify(payload(state)));
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return 'g4-v3.' + btoa(binary);
  }

  function decode(value) {
    const text = String(value || '').trim();
    if (!text) throw new Error('请输入配置码或 JSON。');
    if (text.length > 2_500_000) throw new Error('配置码太长。');
    let json = text;
    const prefix = /^g4-v(\d+)\./.exec(text);
    if (prefix) {
      if (Number(prefix[1]) < 2) throw new Error('需要版本 2 或 3 的 G4 工坊配置码或 JSON。');
      json = new TextDecoder('utf-8', { fatal: true })
        .decode(Uint8Array.from(atob(text.slice(prefix[0].length)), char => char.charCodeAt(0)));
    }
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('配置格式不正确。');
    }
    if (parsed.format !== undefined && parsed.format !== 'ponychat-g4-character') {
      throw new Error('不支持的角色配置格式。');
    }
    const ver = parsed.version;
    if (!Number.isInteger(ver) || ver < 2 || typeof parsed.base !== 'string' ||
        !parsed.parts || typeof parsed.parts !== 'object' || !parsed.colors || typeof parsed.colors !== 'object') {
      throw new Error('需要版本 2 或 3 的 G4 工坊配置码或 JSON。');
    }
    return parsed;
  }

  const stageOrder = ['baby', 'child', 'teen', 'adult'];
  const stageLabels = { baby: '婴儿', child: '幼儿', teen: '青少年', adult: '成年' };

  window.PonyChatG4CreatorState = {
    create, history, clone, encode, decode, exportJsonText,
    species, backgrounds, headViews,
    eyePupilShapes, eyeHighlightStyles, earPoses, earStyles,
    expressions, overlayOptions, etherealModes,
    defaultEyeDetail, defaultEar,
    coatSwatches, maneSwatches, eyeSwatches, magicSwatches, stageOrder, stageLabels
  };
})();
