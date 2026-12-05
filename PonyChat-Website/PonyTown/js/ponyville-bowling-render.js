(function (global) {
  'use strict';

  const { LANE_WIDTH, BALL_START_X, BALL_START_Y, PIN_HEAD_Y } = global.PonyvilleBowlingGame;
  const LANE_WIDTH_WORLD = 140;
  const FOUL_LINE_Y = 286;
  const HEAD_PIN_Y = 149;
  const DEPTH_SCALE = (FOUL_LINE_Y - HEAD_PIN_Y) / (BALL_START_Y - PIN_HEAD_Y);
  const LAUNCH_AREA = Object.freeze({ halfWidth: 39, top: 297, bottom: 342 });
  const BALL_HOLES = [[0, 0], [2, -1], [2, 1]];
  const emptyRacks = new WeakMap();
  const pinDirections = new WeakMap();

  function worldPoint(lane, modelX, modelY) {
    return {
      x: lane.x + (modelX - BALL_START_X) * LANE_WIDTH_WORLD / LANE_WIDTH,
      y: HEAD_PIN_Y + (modelY - PIN_HEAD_Y) * DEPTH_SCALE
    };
  }

  function spriteForProp(prop, session) {
    const original = prop.sprite;
    if (prop.key !== 'bowl_pin_rack' || !session.lanes.some(lane => lane.x === prop.x)) return original;
    let empty = emptyRacks.get(original);
    if (!empty) {
      const canvas = document.createElement('canvas');
      canvas.width = original.canvas.width;
      canvas.height = original.canvas.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(original.canvas, 0, 0);

      // Restore the pit wall and the deck under the baked-in pins, retaining the neon hood.
      ctx.fillStyle = '#212636';
      ctx.fillRect(11, 19, 35, 11);
      ctx.fillStyle = '#d9a468';
      ctx.fillRect(11, 30, 35, 4);
      ctx.fillStyle = '#9c6634';
      ctx.fillRect(11, 34, 35, 1);
      empty = { ...original, canvas };
      emptyRacks.set(original, empty);
    }
    return empty;
  }

  function drawBallSprite(ctx, x, y, rotation = 0) {
    x = Math.round(x);
    y = Math.round(y);
    ctx.fillStyle = '#291b43';
    ctx.fillRect(x - 2, y - 4, 5, 9);
    ctx.fillRect(x - 4, y - 2, 9, 5);
    ctx.fillRect(x - 3, y - 3, 7, 7);
    ctx.fillStyle = '#6742a4';
    ctx.fillRect(x - 3, y - 2, 7, 5);
    ctx.fillRect(x - 2, y - 3, 5, 7);
    ctx.fillStyle = '#9767d2';
    ctx.fillRect(x - 2, y - 2, 4, 3);
    ctx.fillStyle = '#d5a5ef';
    ctx.fillRect(x - 2, y - 2, 2, 1);
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    ctx.fillStyle = '#362154';
    for (const [hx, hy] of BALL_HOLES) {
      ctx.fillRect(x + Math.round(hx * cos - hy * sin), y + Math.round(hx * sin + hy * cos), 1, 1);
    }
  }

  function easeOutCubic(t) {
    const u = 1 - Math.max(0, Math.min(1, t));
    return 1 - u * u * u;
  }

  function easeInOutQuad(t) {
    const c = Math.max(0, Math.min(1, t));
    return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
  }

  function range01(value, start, end) {
    if (end <= start) return value >= end ? 1 : 0;
    return Math.max(0, Math.min(1, (value - start) / (end - start)));
  }

  function drawStandingPin(ctx, x, y, lift = 0) {
    const shadowAlpha = Math.max(0.10, 0.32 - lift * 0.01);
    const shadowShrink = lift > 8 ? 1 : 0;
    ctx.fillStyle = `rgba(56, 36, 51, ${shadowAlpha.toFixed(2)})`;
    ctx.fillRect(x - 2 + shadowShrink, y, Math.max(3, 6 - shadowShrink * 2), 2);
    const py = Math.round(y - lift);
    ctx.fillStyle = '#392832';
    ctx.fillRect(x - 1, py - 9, 3, 5);
    ctx.fillRect(x - 2, py - 5, 5, 6);
    ctx.fillStyle = '#fff8ed';
    ctx.fillRect(x, py - 8, 1, 2);
    ctx.fillRect(x - 1, py - 4, 3, 4);
    ctx.fillStyle = '#ed5368';
    ctx.fillRect(x - 1, py - 5, 3, 1);
    ctx.fillStyle = '#c6c6d5';
    ctx.fillRect(x + 1, py - 3, 1, 3);
  }

  function drawFallenPin(ctx, x, y, pin, index) {
    if (Math.abs(pin.vx) + Math.abs(pin.vy) > 3) {
      pinDirections.set(pin, Math.atan2(pin.vy * DEPTH_SCALE, pin.vx));
    }
    const direction = pinDirections.get(pin) ?? index * 2.4;
    const dx = Math.cos(direction);
    const dy = Math.sin(direction);
    ctx.fillStyle = 'rgba(56, 36, 51, .36)';
    ctx.fillRect(x - 2, y + 1, 5, 2);
    ctx.fillStyle = '#44333b';
    for (let pixel = -3; pixel <= 4; pixel++) {
      const px = x + Math.round(pixel * dx);
      const py = y + Math.round(pixel * dy);
      ctx.fillRect(px - 1, py - 1, 3, 3);
    }
    for (let pixel = -3; pixel <= 4; pixel++) {
      const px = x + Math.round(pixel * dx);
      const py = y + Math.round(pixel * dy);
      ctx.fillStyle = pixel === 1 ? '#dc5266' : '#e9dde2';
      ctx.fillRect(px, py, 1, 1);
      if (pixel < 1) ctx.fillRect(px + Math.round(dy), py - Math.round(dx), 1, 1);
    }
  }

  function computePinsetterPose(ps) {
    const t = ps.elapsed;
    const pose = {
      showSweep: false,
      sweepY: 154,
      sweepLift: 16,
      pushSweep: false,
      showSweptPins: false,
      showCarriage: false,
      carriageLift: 24,
      gripOpen: true,
      releaseFlash: false,
      carriedPins: null,
      pinLift: 0,
      groundedPins: null
    };

    if (ps.mode === 'full_reset') {
      if (t < 0.54) {
        pose.showSweep = true;
        if (t < 0.14) {
          pose.sweepY = 154;
          pose.sweepLift = Math.round(16 * (1 - easeOutCubic(range01(t, 0, 0.14))));
          pose.showSweptPins = true;
        } else if (t < 0.44) {
          const p = easeInOutQuad(range01(t, 0.14, 0.44));
          pose.sweepY = 154 - p * 30;
          pose.sweepLift = 0;
          pose.pushSweep = true;
          pose.showSweptPins = true;
        } else {
          pose.sweepY = 124;
          pose.sweepLift = Math.round(16 * easeInOutQuad(range01(t, 0.44, 0.54)));
        }
      }
      if (t >= 0.48) {
        pose.showCarriage = true;
        if (t < 0.90) {
          const p = easeOutCubic(range01(t, 0.48, 0.90));
          pose.carriageLift = 22 * (1 - p);
          pose.gripOpen = false;
          pose.carriedPins = ps.settingPins;
          pose.pinLift = pose.carriageLift;
        } else if (t < 1.06) {
          pose.carriageLift = 0;
          pose.gripOpen = true;
          pose.releaseFlash = t < 1.0;
          pose.groundedPins = ps.settingPins;
        } else {
          const p = easeInOutQuad(range01(t, 1.06, ps.duration));
          pose.carriageLift = 24 * p;
          pose.gripOpen = true;
          pose.groundedPins = ps.settingPins;
          if (p >= 0.99) pose.showCarriage = false;
        }
      }
      return pose;
    }

    if (ps.mode === 'spare_reset') {
      pose.showCarriage = true;
      if (t < 0.28) {
        const p = easeOutCubic(range01(t, 0, 0.28));
        pose.carriageLift = 22 * (1 - p);
        pose.gripOpen = t < 0.23;
        pose.groundedPins = ps.liftedPins;
        pose.showSweptPins = true;
      } else if (t < 0.50) {
        const p = easeInOutQuad(range01(t, 0.28, 0.50));
        pose.carriageLift = 15 * p;
        pose.gripOpen = false;
        pose.carriedPins = ps.liftedPins;
        pose.pinLift = pose.carriageLift;
        pose.showSweptPins = true;
      } else if (t < 0.88) {
        pose.carriageLift = 15;
        pose.gripOpen = false;
        pose.carriedPins = ps.liftedPins;
        pose.pinLift = 15;
        pose.showSweptPins = t < 0.85;
      } else if (t < 1.12) {
        const p = easeOutCubic(range01(t, 0.88, 1.12));
        pose.carriageLift = 15 * (1 - p);
        pose.gripOpen = false;
        pose.carriedPins = ps.liftedPins;
        pose.pinLift = pose.carriageLift;
      } else if (t < 1.24) {
        pose.carriageLift = 0;
        pose.gripOpen = true;
        pose.releaseFlash = t < 1.19;
        pose.groundedPins = ps.liftedPins;
      } else {
        const p = easeInOutQuad(range01(t, 1.24, ps.duration));
        pose.carriageLift = 24 * p;
        pose.gripOpen = true;
        pose.groundedPins = ps.liftedPins;
        if (p >= 0.99) pose.showCarriage = false;
      }

      if (t >= 0.44 && t < 0.94) {
        pose.showSweep = true;
        if (t < 0.54) {
          pose.sweepY = 154;
          pose.sweepLift = Math.round(14 * (1 - easeOutCubic(range01(t, 0.44, 0.54))));
        } else if (t < 0.84) {
          const p = easeInOutQuad(range01(t, 0.54, 0.84));
          pose.sweepY = 154 - p * 30;
          pose.sweepLift = 0;
          pose.pushSweep = true;
        } else {
          pose.sweepY = 124;
          pose.sweepLift = Math.round(16 * easeInOutQuad(range01(t, 0.84, 0.94)));
        }
      }
      return pose;
    }

    // sweep_only (gutter salute on ball 1, or clean sweep on 10th frame completion)
    pose.showSweep = true;
    pose.groundedPins = ps.settingPins.filter(p => !p.fallen);
    if (ps.sweptPins.length > 0) {
      if (t < 0.16) {
        pose.sweepY = 154;
        pose.sweepLift = Math.round(16 * (1 - easeOutCubic(range01(t, 0, 0.16))));
        pose.showSweptPins = true;
      } else if (t < 0.60) {
        const p = easeInOutQuad(range01(t, 0.16, 0.60));
        pose.sweepY = 154 - p * 30;
        pose.sweepLift = 0;
        pose.pushSweep = true;
        pose.showSweptPins = true;
      } else {
        pose.sweepY = 124;
        pose.sweepLift = Math.round(16 * easeInOutQuad(range01(t, 0.60, ps.duration)));
      }
    } else {
      pose.sweepY = 156;
      const half = ps.duration * 0.5;
      pose.sweepLift = t < half
        ? Math.round(16 * (1 - easeOutCubic(range01(t, 0, half))))
        : Math.round(16 * easeInOutQuad(range01(t, half, ps.duration)));
    }
    return pose;
  }

  const PIXEL_FONT_3X5 = {
    S: ['111', '100', '111', '001', '111'],
    T: ['111', '010', '010', '010', '010'],
    R: ['110', '101', '110', '101', '101'],
    I: ['111', '010', '010', '010', '111'],
    K: ['101', '101', '110', '101', '101'],
    E: ['111', '100', '110', '100', '111'],
    P: ['110', '101', '110', '100', '100'],
    A: ['010', '101', '111', '101', '101'],
    '!': ['010', '010', '010', '000', '010']
  };

  function drawPixelText(ctx, text, centerX, topY, color) {
    const totalW = text.length * 4 - 1;
    let x = Math.round(centerX - totalW / 2);
    const y0 = Math.round(topY);
    ctx.fillStyle = color;
    for (let i = 0; i < text.length; i++) {
      const glyph = PIXEL_FONT_3X5[text[i]];
      if (glyph) {
        for (let r = 0; r < 5; r++) {
          const row = glyph[r];
          for (let c = 0; c < 3; c++) {
            if (row[c] === '1') ctx.fillRect(x + c, y0 + r, 1, 1);
          }
        }
      }
      x += 4;
    }
  }

  function drawSweepBar(ctx, cx, groundY, lift, hoodBottomY) {
    const barW = 58;
    const x0 = Math.round(cx - barW / 2);
    const barY = Math.round(groundY - 5 - lift);
    const topStrutY = Math.round(hoodBottomY);

    ctx.save();
    if (ctx.beginPath && ctx.rect && ctx.clip) {
      ctx.beginPath();
      ctx.rect(x0 - 4, topStrutY, barW + 8, 120);
      ctx.clip();
    }

    // Shadow cast onto the maple pin deck directly beneath the sweep guard
    const shAlpha = Math.max(0.08, 0.30 - lift * 0.012);
    ctx.fillStyle = `rgba(26, 18, 38, ${shAlpha.toFixed(2)})`;
    ctx.fillRect(x0 + 1, Math.round(groundY) - 1, barW - 2, 3);

    // Twin hydraulic side strut rods extending down from inside the neon masking hood
    if (barY > topStrutY) {
      for (const sx of [x0 + 4, x0 + barW - 6]) {
        ctx.fillStyle = '#1b1f33';
        ctx.fillRect(sx - 1, topStrutY, 4, barY - topStrutY + 1);
        ctx.fillStyle = '#6c7ca3';
        ctx.fillRect(sx, topStrutY, 1, barY - topStrutY);
        ctx.fillStyle = '#b4c6eb';
        ctx.fillRect(sx + 1, topStrutY, 1, barY - topStrutY);
      }
    }

    // Main beveled steel sweep guard body with retro gold caution stripes
    ctx.fillStyle = '#141726';
    ctx.fillRect(x0 - 1, barY - 1, barW + 2, 7);
    ctx.fillStyle = '#394366';
    ctx.fillRect(x0, barY, barW, 5);
    ctx.fillStyle = '#6c7ea8';
    ctx.fillRect(x0, barY, barW, 1);

    // Diagonal retro amber/gold warning chevrons across the sweep bar
    ctx.fillStyle = '#f5be4f';
    for (let sx = x0 + 4; sx < x0 + barW - 6; sx += 8) {
      ctx.fillRect(sx, barY + 1, 3, 1);
      ctx.fillRect(sx + 1, barY + 2, 3, 1);
      ctx.fillRect(sx + 2, barY + 3, 3, 1);
    }

    // Brushed chrome lower rubber wiper blade
    ctx.fillStyle = '#b6cce8';
    ctx.fillRect(x0 + 1, barY + 4, barW - 2, 1);
    ctx.restore();
  }

  function drawPinsetterCarriage(ctx, lane, pose, camLeft, camTop) {
    const lift = pose.carriageLift;
    const cx = Math.round(lane.x - camLeft);
    const hoodBottomY = Math.round(114 - camTop);
    const backY = Math.round(132 - lift - camTop);
    const topFrameY = backY - 12;

    // Soft overhead carriage shadow cast onto the maple pin deck
    const shAlpha = Math.max(0.05, 0.20 - lift * 0.006);
    ctx.fillStyle = `rgba(24, 18, 42, ${shAlpha.toFixed(2)})`;
    ctx.fillRect(cx - 23, Math.round(133 - camTop), 46, 15);

    ctx.save();
    if (ctx.beginPath && ctx.rect && ctx.clip) {
      ctx.beginPath();
      ctx.rect(cx - 32, hoodBottomY, 64, 120);
      ctx.clip();
    }

    // Twin vertical chrome hydraulic pistons extending smoothly out from inside the neon hood
    if (topFrameY + 6 > hoodBottomY) {
      const h = topFrameY - hoodBottomY + 6;
      for (const px of [cx - 16, cx + 14]) {
        ctx.fillStyle = '#181c2e';
        ctx.fillRect(px - 1, hoodBottomY, 4, h);
        ctx.fillStyle = '#7385ad';
        ctx.fillRect(px, hoodBottomY, 1, h);
        ctx.fillStyle = '#d3e3fc';
        ctx.fillRect(px + 1, hoodBottomY, 1, h);
      }
    }

    // Sleek steel mechanical pinsetter back-plate / V-gantry spanning above the pin heads
    const tiers = [
      { y: topFrameY,      halfW: 25, h: 4 },
      { y: topFrameY + 4,  halfW: 21, h: 3 },
      { y: topFrameY + 7,  halfW: 16, h: 3 },
      { y: topFrameY + 10, halfW: 10, h: 3 },
      { y: topFrameY + 13, halfW: 5,  h: 2 }
    ];
    ctx.fillStyle = '#151829';
    for (const tier of tiers) {
      ctx.fillRect(cx - tier.halfW - 1, tier.y - 1, tier.halfW * 2 + 2, tier.h + 2);
    }
    ctx.fillStyle = '#384263';
    for (const tier of tiers) {
      ctx.fillRect(cx - tier.halfW, tier.y, tier.halfW * 2, tier.h);
    }
    // Top brushed metallic bevel & glowing cyan/gold mechanical core status strip
    ctx.fillStyle = '#8fa4cf';
    ctx.fillRect(cx - 24, topFrameY, 48, 1);
    ctx.fillStyle = '#252c45';
    ctx.fillRect(cx - 10, topFrameY + 2, 20, 4);
    ctx.fillStyle = pose.releaseFlash ? '#fff394' : (pose.gripOpen ? '#6ef9c8' : '#52ecff');
    ctx.fillRect(cx - 6, topFrameY + 3, 12, 2);
    ctx.fillStyle = '#ff68a8';
    ctx.fillRect(cx - 4, topFrameY + 13, 8, 1);
    ctx.restore();
  }

  function drawPinsetterGrippers(ctx, lane, pose, camLeft, camTop) {
    const lift = pose.carriageLift;
    const hoodBottomY = Math.round(114 - camTop);
    const gripPins = pose.carriedPins || pose.groundedPins || [];
    const spread = pose.gripOpen ? 1 : 0;
    ctx.save();
    if (ctx.beginPath && ctx.rect && ctx.clip) {
      ctx.beginPath();
      ctx.rect(Math.round(lane.x - 32 - camLeft), hoodBottomY, 64, 120);
      ctx.clip();
    }
    for (const pin of gripPins) {
      const pt = worldPoint(lane, pin.x, pin.y);
      const gx = Math.round(pt.x - camLeft);
      const gy = Math.round(pt.y - 9 - lift - camTop);
      ctx.fillStyle = '#5c3c12';
      ctx.fillRect(gx - 2 - spread, gy, 1, 3);
      ctx.fillRect(gx + 2 + spread, gy, 1, 3);
      ctx.fillStyle = pose.releaseFlash ? '#fff6a8' : '#e6b855';
      ctx.fillRect(gx - 1 - spread, gy, 1, 2);
      ctx.fillRect(gx + 1 + spread, gy, 1, 2);
      ctx.fillStyle = '#b8832c';
      ctx.fillRect(gx - 1, gy - 1, 3, 1);
    }
    ctx.restore();
  }

  function drawHoodOverlay(ctx, lane, camLeft, camTop, time) {
    const cx = Math.round(lane.x - camLeft);
    // Hood sprite sits at (lane.x - 28, 134 - 36 = 98); pink masking hood is y=102..114
    const hoodY = Math.round(102 - camTop);
    const activePs = !!lane.pinsetter;
    const cel = lane.celebration;

    // Dual hood status beacons (pulsing amber while pinsetter cycles, calm mint when ready)
    const blink = Math.floor(time * 8) % 2 === 0;
    const lampColor = cel
      ? (blink ? '#fff08a' : '#6ef9ff')
      : (activePs ? (blink ? '#ffbf3f' : '#ff6b35') : '#6ef9c8');
    for (const lx of [cx - 21, cx + 19]) {
      ctx.fillStyle = '#2b1230';
      ctx.fillRect(lx - 1, hoodY + 5, 4, 4);
      ctx.fillStyle = lampColor;
      ctx.fillRect(lx, hoodY + 6, 2, 2);
    }

    // Animated neon marquee strobe & floating crisp 1:1 pixel banner on STRIKE / SPARE
    if (cel) {
      const progress = Math.min(1, cel.elapsed / cel.duration);
      const fade = progress > 0.78 ? Math.max(0, 1 - (progress - 0.78) / 0.22) : 1;
      const colors = cel.kind === 'strike'
        ? ['#6ef9ff', '#ffe066', '#ff69b4']
        : cel.kind === 'spare'
          ? ['#6ef9c8', '#ffe066', '#75d6ff']
          : ['#ff9f43', '#ff5e57', '#ff9f43'];
      const phase = Math.floor(time * 14);
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = colors[(i + phase) % colors.length];
        ctx.fillRect(cx - 14 + i * 4, hoodY + 6, 3, 2);
      }

      if (cel.kind === 'strike' || cel.kind === 'spare') {
        const label = cel.kind === 'strike' ? 'STRIKE!' : 'SPARE!';
        const bob = Math.round(Math.sin(cel.elapsed * 9) * 1.2 - Math.min(4, cel.elapsed * 6));
        const by = hoodY - 12 + bob;
        ctx.save();
        ctx.globalAlpha = fade;
        const bw = label.length * 4 + 7;
        const bx = Math.round(cx - bw / 2);
        ctx.fillStyle = '#181330';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 11);
        ctx.fillStyle = cel.kind === 'strike' ? '#ff4f9a' : '#2eb8c9';
        ctx.fillRect(bx, by, bw, 9);
        ctx.fillStyle = '#241a42';
        ctx.fillRect(bx + 1, by + 1, bw - 2, 7);
        drawPixelText(ctx, label, cx, by + 2, blink ? '#fff59d' : '#7ef9ff');
        ctx.restore();
      }
    }
  }

  function drawMarker(ctx, x, y, width, height, active, time) {
    const edge = active ? '#9ef9ff' : 'rgba(255, 229, 168, .78)';
    if (active) {
      ctx.fillStyle = 'rgba(76, 235, 231, .14)';
      ctx.fillRect(x, y, width, height);
    }
    ctx.fillStyle = 'rgba(62, 45, 55, .65)';
    ctx.fillRect(x - 1, y - 1, width + 2, 3);
    ctx.fillStyle = edge;
    for (const sx of [x, x + width - 9]) {
      ctx.fillRect(sx, y, 9, 1);
      ctx.fillRect(sx, y + height, 9, 1);
    }
    for (const sx of [x, x + width - 1]) {
      ctx.fillRect(sx, y, 1, 6);
      ctx.fillRect(sx, y + height - 5, 1, 6);
    }
    if (active) {
      const cx = x + Math.floor(width / 2);
      const cy = y + 6 + (Math.floor(time * 3) % 2);
      ctx.fillRect(cx, cy, 1, 5);
      ctx.fillRect(cx - 2, cy + 2, 1, 1);
      ctx.fillRect(cx + 2, cy + 2, 1, 1);
    }
  }

  function drawAim(ctx, lane, aimX, camLeft, camTop) {
    const start = worldPoint(lane, BALL_START_X, BALL_START_Y);
    const target = worldPoint(lane, aimX, PIN_HEAD_Y);
    for (let step = 1; step <= 12; step++) {
      const fraction = step / 16;
      const px = Math.round(start.x + (target.x - start.x) * fraction - camLeft);
      const py = Math.round(start.y + (target.y - start.y) * fraction - camTop);
      ctx.fillStyle = '#523755';
      ctx.fillRect(px - 1, py - 1, 4, 4);
      ctx.fillStyle = '#b7fbff';
      ctx.fillRect(px, py, 2, 2);
    }
  }

  function drawFloor(ctx, session, camLeft, camTop, time) {
    const { halfWidth, top, bottom } = LAUNCH_AREA;
    const activeLane = session.carrying ? session.launchLane : null;
    for (const lane of session.lanes) {
      const x = Math.round(lane.x - halfWidth - camLeft);
      const y = top - camTop;
      drawMarker(ctx, x, y, halfWidth * 2, bottom - top, lane === activeLane && !lane.pinsetter, time);

      // Subtle waxed-maple rolling trail showing the ball's smooth curve / lane drift
      if (lane.ballTrail && lane.ballTrail.length) {
        for (const pt of lane.ballTrail) {
          const alpha = Math.max(0, 0.42 * (1 - pt.age / 0.38));
          if (alpha <= 0.02) continue;
          ctx.fillStyle = `rgba(218, 194, 255, ${alpha.toFixed(2)})`;
          ctx.fillRect(Math.round(pt.x - camLeft) - 1, Math.round(pt.y - camTop) - 1, 3, 2);
        }
      }

      // Illuminated recessed ball-return rail shimmer when a ball travels back down the track
      if (lane.ballReturn) {
        const rx = Math.round(lane.ballReturn.x - camLeft);
        const ry0 = Math.round(146 - camTop);
        ctx.fillStyle = 'rgba(110, 249, 255, 0.16)';
        ctx.fillRect(rx - 2, ry0, 5, 158);
      }

      // Lane-border celebration glow pulse on STRIKE / SPARE
      if (lane.celebration && (lane.celebration.kind === 'strike' || lane.celebration.kind === 'spare')) {
        const pulse = 0.16 + 0.14 * Math.sin(time * 18);
        const lx = Math.round(lane.x - 56 - camLeft);
        const ly = Math.round(146 - camTop);
        ctx.fillStyle = lane.celebration.kind === 'strike'
          ? `rgba(110, 249, 255, ${pulse.toFixed(2)})`
          : `rgba(255, 224, 102, ${pulse.toFixed(2)})`;
        ctx.fillRect(lx, ly, 2, 140);
        ctx.fillRect(lx + 110, ly, 2, 140);
      }
    }
    if (session.aim) drawAim(ctx, session.aim.lane, session.aim.aimX, camLeft, camTop);
  }

  function collectSorted(renderList, session) {
    const nowTime = performance.now() * 0.001;
    for (const lane of session.lanes) {
      // Hood status beacons & celebration marquee
      renderList.push({ kind: 4, sortY: 158, special: 'hood', lane, time: nowTime });

      if (lane.pinsetter) {
        const ps = lane.pinsetter;
        const pose = computePinsetterPose(ps);

        // Swept fallen/old pins pushed backward into the dark pit ahead of the sweep bar
        if (pose.showSweptPins && ps.sweptPins.length) {
          ps.sweptPins.forEach((pin, index) => {
            const point = worldPoint(lane, pin.x, pin.y);
            let py = point.y;
            if (pose.pushSweep) py = Math.min(py, pose.sweepY - 2);
            if (py <= 124) return; // vanished cleanly into the pit!
            renderList.push({
              kind: 4,
              sortY: Math.max(134.2, py),
              point: { x: point.x, y: py },
              pin,
              index
            });
          });
        }

        // Overhead steel pinsetter back-gantry sits behind the pins so ALL 10 white pins stay clearly visible
        if (pose.showCarriage) {
          const carriageSort = pose.pinLift > 4 ? 156.2 : 134.26;
          renderList.push({
            kind: 4,
            sortY: carriageSort,
            special: 'carriage',
            lane,
            pose
          });
        }

        // Grounded surviving or freshly-placed pins
        if (pose.groundedPins) {
          pose.groundedPins.forEach((pin, index) => {
            const point = worldPoint(lane, pin.x, pin.y);
            renderList.push({
              kind: 4,
              sortY: Math.max(134.35, point.y),
              point,
              pin: { ...pin, fallen: false },
              index
            });
          });
        }

        // Carried pins hanging beneath the descending/lifting mechanical pinsetter carriage
        if (pose.carriedPins) {
          const liftedAboveSweep = pose.pinLift > 4;
          pose.carriedPins.forEach((pin, index) => {
            const point = worldPoint(lane, pin.x, pin.y);
            renderList.push({
              kind: 4,
              sortY: liftedAboveSweep ? 156.5 + (point.y - 130) * 0.02 : Math.max(134.4, point.y + 0.2),
              point: { x: point.x, y: point.y, lift: pose.pinLift },
              pin: { ...pin, fallen: false },
              index
            });
          });
        }

        // Brass mechanical gripper prongs clasping the red necks in front of the pins
        if (pose.showCarriage) {
          renderList.push({
            kind: 4,
            sortY: 157.5,
            special: 'grippers',
            lane,
            pose
          });
        }

        // Mechanical sweep guard bar (passes underneath lifted spare pins!)
        if (pose.showSweep) {
          renderList.push({
            kind: 4,
            sortY: Math.max(134.45, pose.sweepY + 2),
            special: 'sweep',
            lane,
            sweepY: pose.sweepY,
            sweepLift: pose.sweepLift
          });
        }
      } else {
        lane.match.pins.forEach((pin, index) => {
          const point = worldPoint(lane, pin.x, pin.y);
          renderList.push({ kind: 4, sortY: point.y, point, pin, index });
        });
      }

      if (lane.match.ball) {
        const point = worldPoint(lane, lane.match.ball.x, lane.match.ball.y);
        renderList.push({ kind: 4, sortY: point.y, point, rotation: -lane.match.ball.y * 0.15 });
      }

      // Returning bowling ball rolling smoothly south along the side track into the return rack
      if (lane.ballReturn) {
        const br = lane.ballReturn;
        const p = easeInOutQuad(br.elapsed / br.duration);
        const y = 148 + p * (304 - 148);
        renderList.push({
          kind: 4,
          sortY: y,
          point: { x: br.x, y, lift: 0 },
          rotation: p * Math.PI * 6
        });
      }
    }

    const shot = session.shot;
    if (!shot || shot.dropElapsed >= shot.dropDuration) return;
    const start = worldPoint(shot.lane, BALL_START_X, BALL_START_Y);
    const progress = shot.dropElapsed / shot.dropDuration;
    const traveled = progress * (2 - progress);
    const x = shot.fromX + (start.x - shot.fromX) * traveled;
    const y = (shot.fromGroundY ?? shot.fromY + 26) * (1 - traveled) + start.y * traveled;
    const ballY = shot.fromY + (start.y - 3 - shot.fromY) * progress ** 2 - Math.sin(Math.PI * progress) * 4;
    const lift = Math.max(0, y - ballY - 3);
    const rotation = shot.dropElapsed * 6;
    renderList.push({ kind: 4, sortY: y + 2, point: { x, y, lift }, rotation });
  }

  function drawSorted(ctx, item, camLeft, camTop) {
    if (item.special === 'sweep') {
      drawSweepBar(ctx, item.lane.x - camLeft, item.sweepY - camTop, item.sweepLift, 114 - camTop);
      return;
    }
    if (item.special === 'carriage') {
      drawPinsetterCarriage(ctx, item.lane, item.pose, camLeft, camTop);
      return;
    }
    if (item.special === 'grippers') {
      drawPinsetterGrippers(ctx, item.lane, item.pose, camLeft, camTop);
      return;
    }
    if (item.special === 'hood') {
      drawHoodOverlay(ctx, item.lane, camLeft, camTop, item.time);
      return;
    }
    const px = Math.round(item.point.x - camLeft);
    const py = Math.round(item.point.y - camTop);
    if (item.pin) {
      if (item.pin.fallen) drawFallenPin(ctx, px, py, item.pin, item.index);
      else drawStandingPin(ctx, px, py, item.point.lift || 0);
      return;
    }
    const lift = item.point.lift || 0;
    ctx.fillStyle = 'rgba(56, 35, 51, .34)';
    ctx.fillRect(px - 3, py + 1, 7, 2);
    drawBallSprite(ctx, px, py - lift - 3, item.rotation);
  }

  global.PonyvilleBowlingRender = {
    LAUNCH_AREA, worldPoint, drawBallSprite, spriteForProp, drawFloor, collectSorted, drawSorted, computePinsetterPose
  };
})(window);
