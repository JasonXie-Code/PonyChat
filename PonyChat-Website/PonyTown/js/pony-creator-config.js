(function () {
  'use strict';

  const COAT_SWATCHES = [
    '#1fbdee', '#dd94ff', '#f5b9d2', '#a6e8ff', '#faf5ab', '#eaeef0', '#faba62', '#c2c5d5',
    '#363e7a', '#fef7fb', '#ffcbe4', '#b8b7be', '#ffb2d6', '#6cb2ea', '#e64a57', '#c05b92'
  ];
  const MANE_SWATCHES = [
    '#242b6b', '#eb468c', '#ff4a3b', '#f3b5cf', '#5e50a0', '#faf5ab', '#1c4cc2', '#55c6d4',
    '#732da2', '#7cd6ff', '#fbba62', '#f5415f', '#4a55b8', '#2ec4b6', '#ffffff', '#2d313d'
  ];
  const EYE_SWATCHES = [
    '#580b80', '#37aad7', '#b20059', '#029c94', '#3977b8', '#46a635',
    '#e3c53b', '#00a89a', '#c45ec2', '#7a4d96', '#f28538', '#215571'
  ];
  const MAGIC_SWATCHES = [
    '#ff30bd', '#7dd1f5', '#79d97c', '#ffe169', '#a56eff', '#ff6e6e', '#5ef2d6', '#ffffff'
  ];
  const ACCESSORY_SWATCHES = [
    '#ca9a56', '#9c82da', '#f35f91', '#ffe398', '#bfc9e2', '#ffffff', '#53829f', '#161626', '#e0485c', '#4ea64e'
  ];

  // Helpers
  function normalizeHex(val, fallback) {
    if (!val || typeof val !== 'string') return fallback || '#ffffff';
    let s = val.trim();
    if (!s.startsWith('#')) s = '#' + s;
    if (/^#[0-9a-fA-F]{3}$/.test(s)) {
      s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    }
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : (fallback || '#ffffff');
  }

  function mixWithWhite(hex, t) {
    const h = normalizeHex(hex, '#ff69df').slice(1);
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const toHex = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + toHex(r + (255 - r) * t) + toHex(g + (255 - g) * t) + toHex(b + (255 - b) * t);
  }

  function cloneObj(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function resolveEffectiveHorn(cfg) {
    if (cfg.hornStyle !== undefined) return cfg.hornStyle;
    const isUni = cfg.species === 'unicorn' || cfg.species === 'alicorn';
    if (!isUni) return 'none';
    if (cfg.bodyArchetype === 'tall_alicorn') return 'royal';
    if (cfg.bodyArchetype === 'filly') return 'tiny';
    return 'plain';
  }

  function resolveEffectiveWing(cfg) {
    if (cfg.wingStyle !== undefined) return cfg.wingStyle;
    const isPeg = cfg.species === 'pegasus' || cfg.species === 'alicorn';
    if (!isPeg) return 'none';
    if (cfg.bodyArchetype === 'tall_alicorn') return 'royal';
    if (cfg.bodyArchetype === 'filly') return 'tiny';
    return 'feathered';
  }

  function resolveHatColor(cfg) {
    return normalizeHex(cfg.hatColor || cfg.hat || cfg.bow || cfg.tiara || cfg.regalia || cfg.headband, '#ca9a56');
  }

  function resolveOutfitColor(cfg) {
    return normalizeHex(cfg.outfitColor || cfg.cloak || cfg.dress || cfg.yoke || cfg.regalia || cfg.jewelry, '#9c82da');
  }

  function resolveAccentColor(cfg) {
    return normalizeHex(cfg.accentColor || cfg.claspGem || cfg.regaliaGem || cfg.bandButton || cfg.hairTie || cfg.ribbon || cfg.starYellow, '#ec3f41');
  }

  function syncSpeciesFromParts(cfg) {
    const hasHorn = resolveEffectiveHorn(cfg) !== 'none';
    const hasWing = resolveEffectiveWing(cfg) !== 'none';
    if (hasHorn && hasWing) cfg.species = 'alicorn';
    else if (hasHorn) cfg.species = 'unicorn';
    else if (hasWing) cfg.species = 'pegasus';
    else cfg.species = 'earth';
  }

  function prepareEditableConfig(rawCfg, newId) {
    const c = cloneObj(rawCfg || {});
    c.id = newId;
    delete c.cannotFly; // Canon cannotFly lore applies strictly to Scootaloo only, never custom OCs!
    c.bodyArchetype = c.bodyArchetype || 'mare';
    if (c.bodyArchetype === 'zebra') {
      c.bodyArchetype = 'mare';
      c.zebraStripes = true;
    }
    c.zebraStripes = !!(c.zebraStripes || c.coatPattern === 'zebra');
    if (c.zebraStripes && !c.stripes) c.stripes = '#6b6978';
    c.coat = normalizeHex(c.coat, '#8fd3ff');
    c.mane = normalizeHex(c.mane, '#4a55b8');
    c.mane2 = normalizeHex(c.mane2, c.mane);
    c.mane3 = normalizeHex(c.mane3, c.mane2);
    c.eye = normalizeHex(c.eye, '#4b2d8f');
    c.eyeshadow = normalizeHex(c.eyeshadow, '#b8e1f0');
    c.maneStyle = c.maneStyle !== undefined ? c.maneStyle : 'breezy';
    c.tailStyle = c.tailStyle !== undefined ? c.tailStyle : 'breezy';
    c.cutieMark = c.cutieMark !== undefined ? c.cutieMark : 'none';
    c.eyeStyle = c.eyeStyle || (c.eyelash === false ? 'classic' : 'mare');
    c.eyelash = c.eyelash !== undefined ? !!c.eyelash : (c.eyeStyle !== 'classic' && c.eyeStyle !== 'stallion_calm');
    c.mouthStyle = c.mouthStyle || (c.openSmile ? 'open' : 'smile');
    c.earState = (c.earState === 'down' || c.earState === 'half') ? c.earState : 'up';
    c.hatStyle = c.hatStyle || '';
    c.glassesStyle = c.glassesStyle || '';
    c.neckStyle = c.neckStyle || (c.scarf ? 'scarf' : '');
    c.scarf = c.neckStyle === 'scarf';
    c.outfitStyle = c.outfitStyle || '';
    c.etherealMane = c.etherealMane || '';
    c.hornStyle = resolveEffectiveHorn(c);
    c.wingStyle = resolveEffectiveWing(c);
    c.hornGlow = false;
    c.magicColor = normalizeHex(c.magicColor, '#7dd1f5');
    c.magicLight = normalizeHex(c.magicLight, mixWithWhite(c.magicColor, 0.48));
    c.scarfColor = normalizeHex(c.scarfColor, '#e0485c');
    c.scarfStripe = normalizeHex(c.scarfStripe, '#ffe384');
    c.markColor1 = normalizeHex(c.markColor1, '#ff6eb4');
    c.markColor2 = normalizeHex(c.markColor2, '#ffffff');
    c.markColor3 = normalizeHex(c.markColor3, '#ffe585');
    if (!c.glassesStyle) {
      delete c.glassesFrame;
    }
    return c;
  }

  function buildPoseTransitionSteps(fromPose, toPose) {
    const norm = (p) => {
      if (p === 'walk' || p === 'trot' || p === 'boop' || p === 'kiss' || p === 'dance' || p === 'dance_party' || p === 'applause' || p === 'hop') return 'idle';
      return p;
    };
    const a = norm(fromPose);
    const b = norm(toPose);
    if (a === b) return [];
    // Smooth 4-stage takeoff animation into flight (crouch -> wing-flare push-off -> ascent -> hover entry!)
    if (b === 'fly') {
      const steps = [];
      if (a === 'lie') {
        steps.push({ pose: 'lie_mid', duration: 0.055 });
        steps.push({ pose: 'sit_mid', duration: 0.055 });
      } else if (a === 'sit') {
        steps.push({ pose: 'sit_mid', duration: 0.055 });
      }
      steps.push({ pose: 'hop', frameIdx: 0, duration: 0.070 });
      steps.push({ pose: 'hop', frameIdx: 1, duration: 0.080, wingFlare: true });
      steps.push({ pose: 'hop', frameIdx: 2, duration: 0.085, wingFlare: true });
      steps.push({ pose: 'fly', frameIdx: 0, duration: 0.070 });
      return steps;
    }
    // Smooth 4-stage landing animation out of flight (high-wing brake -> wide glide -> reaching hooves -> touchdown cushion -> target posture!)
    if (a === 'fly') {
      const steps = [
        { pose: 'fly', frameIdx: 9, duration: 0.065 },
        { pose: 'fly', frameIdx: 3, duration: 0.075 },
        { pose: 'hop', frameIdx: 3, duration: 0.085, wingFlare: true },
        { pose: 'hop', frameIdx: 4, duration: 0.090 }
      ];
      if (b === 'sit') {
        steps.push({ pose: 'sit_mid', duration: 0.080 });
      } else if (b === 'lie') {
        steps.push({ pose: 'sit_mid', duration: 0.065 });
        steps.push({ pose: 'sit',     duration: 0.065 });
        steps.push({ pose: 'lie_mid', duration: 0.065 });
      }
      return steps;
    }
    if (a === 'idle' && b === 'sit') return [{ pose: 'sit_mid', duration: 0.085 }];
    if (a === 'sit' && b === 'idle') return [{ pose: 'sit_mid', duration: 0.075 }];
    if (a === 'sit' && b === 'lie') return [{ pose: 'lie_mid', duration: 0.090 }];
    if (a === 'lie' && b === 'sit') return [{ pose: 'lie_mid', duration: 0.085 }];
    if (a === 'idle' && b === 'lie') return [
      { pose: 'sit_mid', duration: 0.070 },
      { pose: 'sit',     duration: 0.070 },
      { pose: 'lie_mid', duration: 0.070 }
    ];
    if (a === 'lie' && b === 'idle') return [
      { pose: 'lie_mid', duration: 0.060 },
      { pose: 'sit',     duration: 0.060 },
      { pose: 'sit_mid', duration: 0.060 }
    ];
    return [];
  }

  window.PonyCreatorConfig = {
    COAT_SWATCHES, MANE_SWATCHES, EYE_SWATCHES, MAGIC_SWATCHES, ACCESSORY_SWATCHES,
    normalizeHex, mixWithWhite, cloneObj, resolveEffectiveHorn, resolveEffectiveWing,
    resolveHatColor, resolveOutfitColor, resolveAccentColor, syncSpeciesFromParts,
    prepareEditableConfig, buildPoseTransitionSteps
  };
})();
