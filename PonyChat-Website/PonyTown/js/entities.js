(function (global) {
  'use strict';

  class EffectsManager {
    constructor() {
      this.hoofprints = [];
      this.particles = [];
      this.clickMarker = null;
    }

    addHoofprint(x, y, isIce) {
      this.hoofprints.push({
        x: Math.round(x),
        y: Math.round(y),
        isIce: !!isIce,
        life: isIce ? 2.6 : 4.2,
        maxLife: isIce ? 2.6 : 4.2
      });
      if (this.hoofprints.length > 180) this.hoofprints.shift();
    }

    addSnowKick(x, y, vx, vy, isIce) {
      for (let i = 0; i < 2; i++) {
        this.particles.push({
          kind: 'pixel',
          x: x + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 2,
          vx: -vx * 0.18 + (Math.random() - 0.5) * 18,
          vy: -14 - Math.random() * 14,
          gravity: 55,
          size: isIce ? 1 : (Math.random() > 0.5 ? 2 : 1),
          color: isIce ? '#e4f8ff' : '#ffffff',
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6
        });
      }
    }

    addBreathPuff(x, y, facingRight) {
      const dir = facingRight ? 1 : -1;
      this.particles.push({
        kind: 'puff',
        x,
        y,
        vx: dir * (7 + Math.random() * 4),
        vy: -7 - Math.random() * 4,
        gravity: -4,
        size: 2,
        color: '#f2f9ff',
        life: 0.85,
        maxLife: 0.85
      });
    }

    addChimneySmoke(x, y) {
      this.particles.push({
        kind: 'smoke',
        x: x + (Math.random() - 0.5) * 4,
        y,
        vx: 5 + Math.random() * 4,
        vy: -12 - Math.random() * 5,
        gravity: -2,
        size: 3 + Math.floor(Math.random() * 3),
        color: '#e6eff7',
        life: 2.2,
        maxLife: 2.2
      });
    }

    addEmber(x, y) {
      this.particles.push({
        kind: 'pixel',
        x: x + (Math.random() - 0.5) * 10,
        y: y - 4,
        vx: (Math.random() - 0.5) * 8,
        vy: -16 - Math.random() * 12,
        gravity: -4,
        size: 1,
        color: Math.random() > 0.4 ? '#ffe066' : '#ff7b3b',
        life: 0.9 + Math.random() * 0.6,
        maxLife: 1.5
      });
    }

    addSparkles(x, y, color, count) {
      const n = count || 6;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 14 + Math.random() * 18;
        this.particles.push({
          kind: 'star',
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 10,
          gravity: 16,
          size: 2,
          color: color || '#ffe66d',
          life: 0.65 + Math.random() * 0.35,
          maxLife: 1.0
        });
      }
    }

    addFloatingHeart(x, y, color) {
      this.particles.push({
        kind: 'heart',
        x,
        y,
        vx: (Math.random() - 0.5) * 6,
        vy: -18,
        gravity: -2,
        size: 1,
        color: color || '#ff5c8a',
        life: 1.15,
        maxLife: 1.15
      });
    }

    setClickMarker(x, y) {
      this.clickMarker = { x: Math.round(x), y: Math.round(y), life: 0.55, maxLife: 0.55 };
    }

    update(dt) {
      for (let i = this.hoofprints.length - 1; i >= 0; i--) {
        this.hoofprints[i].life -= dt;
        if (this.hoofprints[i].life <= 0) this.hoofprints.splice(i, 1);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += (p.gravity || 0) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      if (this.clickMarker) {
        this.clickMarker.life -= dt;
        if (this.clickMarker.life <= 0) this.clickMarker = null;
      }
    }

    drawGroundEffects(ctx, camX, camY) {
      // Recessed snow hoofprints & shiny ice skate scratches
      for (let i = 0; i < this.hoofprints.length; i++) {
        const hp = this.hoofprints[i];
        const a = Math.min(1, hp.life / hp.maxLife) * (hp.isIce ? 0.65 : 0.45);
        const sx = Math.round(hp.x - camX);
        const sy = Math.round(hp.y - camY);
        if (hp.isIce) {
          ctx.fillStyle = `rgba(242, 252, 255, ${a.toFixed(2)})`;
          ctx.fillRect(sx - 1, sy, 3, 1);
        } else {
          ctx.fillStyle = `rgba(128, 162, 196, ${a.toFixed(2)})`;
          ctx.fillRect(sx - 1, sy, 2, 1);
          ctx.fillRect(sx, sy + 1, 2, 1);
        }
      }

      // Click-to-move pixel ripple ring
      if (this.clickMarker) {
        const cm = this.clickMarker;
        const prog = 1 - cm.life / cm.maxLife;
        const rad = Math.round(3 + prog * 8);
        const a = (1 - prog) * 0.85;
        const sx = Math.round(cm.x - camX);
        const sy = Math.round(cm.y - camY);
        ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(2)})`;
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2;
          const px = Math.round(sx + Math.cos(ang) * rad);
          const py = Math.round(sy + Math.sin(ang) * rad * 0.55);
          ctx.fillRect(px, py, 1, 1);
        }
      }
    }

    drawParticles(ctx, camX, camY) {
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const a = Math.max(0, Math.min(1, p.life / p.maxLife));
        const sx = Math.round(p.x - camX);
        const sy = Math.round(p.y - camY);

        ctx.save();
        if (p.kind === 'smoke') {
          ctx.globalAlpha = a * 0.48;
          ctx.fillStyle = p.color;
          const s = p.size + Math.floor((1 - a) * 3);
          ctx.fillRect(sx - (s >> 1), sy - (s >> 1), s, s);
        } else if (p.kind === 'puff') {
          ctx.globalAlpha = a * 0.52;
          ctx.fillStyle = p.color;
          ctx.fillRect(sx, sy, 2, 2);
          ctx.fillRect(sx - 1, sy, 1, 1);
        } else if (p.kind === 'heart') {
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          // Crisp 5x5 pixel heart!
          ctx.fillRect(sx - 2, sy - 2, 2, 2);
          ctx.fillRect(sx + 1, sy - 2, 2, 2);
          ctx.fillRect(sx - 2, sy - 1, 5, 2);
          ctx.fillRect(sx - 1, sy + 1, 3, 1);
          ctx.fillRect(sx, sy + 2, 1, 1);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx - 1, sy - 1, 1, 1);
        } else if (p.kind === 'star') {
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.fillRect(sx, sy - 1, 1, 3);
          ctx.fillRect(sx - 1, sy, 3, 1);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx, sy, 1, 1);
        } else {
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.fillRect(sx, sy, p.size, p.size);
        }
        ctx.restore();
      }
    }
  }

  // =========================================================================
  // PONY ENTITY (Player & Winter Ponyville NPCs)
  // =========================================================================
  class PonyEntity {
    constructor(opts) {
      this.id = opts.id || ('pony_' + Math.random().toString(36).slice(2, 7));
      this.isPlayer = !!opts.isPlayer;
      this.x = opts.x || 610;
      this.y = opts.y || 480;
      this.vx = 0;
      this.vy = 0;
      this.z = 0;
      this.vz = 0;

      this.facingRight = !!opts.facingRight;
      this.config = Object.assign({}, opts.config);
      this.name = opts.name || this.config.name || '小马';
      this.bank = new global.PonySprites.PonySpriteBank(this.config);
      this.exactBank = global.PonyTownExact ? new global.PonyTownExact.PonyTownExactBank(this.config) : null;

      // Movement & posture state
      this.posture = opts.posture || 'stand'; // 'stand' | 'sit' | 'lie'
      this.seatLift = opts.seatLift || 0;
      this.walkMode = false; // false = Trot (default Pony Town), true = Walk
      this.target = null; // { x, y } click-to-move

      // Animation timers
      this.animTimer = Math.random() * 4;
      this.stepDist = 0;
      this.blinkTimer = 1.8 + Math.random() * 3.0;
      this.blinkPhase = 0; // 0 = open, 1 = half, 2 = closed
      this.earTimer = 3.5 + Math.random() * 5.0;
      this.earFlicking = false;
      this.breathTimer = 2.0 + Math.random() * 4.0;

      // Active expressive overrides
      this.expression = 'normal'; // 'normal' | 'happy' | 'sleepy' | 'wink'
      this.boopTimer = 0;
      this.flapTimer = 0;
      this.happyTimer = 0;
      this.speech = null; // { text, timer, maxTimer }

      // NPC AI fields
      this.ai = opts.ai || null;
    }

    setConfig(newConfig) {
      this.config = Object.assign({}, newConfig);
      this.name = this.config.name || this.name;
      this.bank.setConfig(this.config);
      if (this.exactBank) this.exactBank.setConfig(this.config);
    }

    say(text, duration) {
      const clean = String(text || '').trim().slice(0, 80);
      if (!clean) return;
      this.speech = {
        text: clean,
        timer: duration || 5.0,
        maxTimer: duration || 5.0
      };
      this.happyTimer = Math.max(this.happyTimer, 1.2);
    }

    triggerSit(map) {
      if (this.posture === 'sit') {
        this.posture = 'stand';
        this.seatLift = 0;
        return false;
      }
      this.target = null;
      this.vx = 0; this.vy = 0;
      this.seatLift = 0;
      // Gently snap to nearby bench seat if close!
      if (map) {
        const seat = map.findNearbySeat(this.x, this.y, 34);
        if (seat) {
          this.x = seat.x;
          this.y = seat.y;
          this.seatLift = 4;
        }
      }
      this.posture = 'sit';
      return true;
    }

    triggerLie() {
      if (this.posture === 'lie') {
        this.posture = 'stand';
        this.seatLift = 0;
        return false;
      }
      this.target = null;
      this.vx = 0; this.vy = 0;
      this.seatLift = 0;
      this.posture = 'lie';
      return true;
    }

    triggerHop(fx) {
      if (this.z > 0.5) return;
      if (this.posture !== 'stand') {
        this.posture = 'stand';
        this.seatLift = 0;
      }
      this.vz = 115;
      this.z = 0.5;
      if (this.config.species === 'pegasus' || this.config.species === 'alicorn') {
        this.flapTimer = 0.55;
      }
      if (fx) {
        if (this.config.species === 'unicorn' || this.config.species === 'alicorn') {
          fx.addSparkles(this.x + (this.facingRight ? 10 : -10), this.y - 28, '#ffe66d', 7);
        } else {
          fx.addSnowKick(this.x, this.y, this.vx, this.vy, false);
        }
      }
    }

    triggerBoop(fx, others) {
      if (this.posture === 'lie') this.posture = 'stand';
      this.boopTimer = 0.48;
      this.happyTimer = 1.4;
      const mx = this.x + (this.facingRight ? 15 : -15);
      const my = this.y - 20;
      if (fx) {
        fx.addFloatingHeart(mx, my - 4, '#ff6495');
        fx.addSparkles(mx, my, '#fff099', 5);
      }

      // Check if an NPC pony is right in front of our muzzle!
      if (others && others.length) {
        let best = null, bestD = 54;
        for (const other of others) {
          if (other === this) continue;
          const d = Math.hypot(other.x - this.x, other.y - this.y);
          if (d < bestD) {
            bestD = d;
            best = other;
          }
        }
        if (best && best.onBooped) {
          best.onBooped(this, fx);
          return best;
        }
      }
      return null;
    }

    onBooped(byPony, fx) {
      this.facingRight = byPony.x > this.x;
      this.happyTimer = 2.6;
      this.boopTimer = 0.3;
      if (fx) {
        fx.addFloatingHeart(this.x, this.y - 34, '#ff73a1');
      }
      if (this.ai && this.ai.boopLines && this.ai.boopLines.length) {
        const line = this.ai.boopLines[Math.floor(Math.random() * this.ai.boopLines.length)];
        this.say(line, 4.5);
      }
    }

    update(dt, map, fx, inputVec, allPonies) {
      this.animTimer += dt;

      // Active timers
      if (this.boopTimer > 0) this.boopTimer = Math.max(0, this.boopTimer - dt);
      if (this.flapTimer > 0) this.flapTimer = Math.max(0, this.flapTimer - dt);
      if (this.happyTimer > 0) this.happyTimer = Math.max(0, this.happyTimer - dt);
      if (this.speech) {
        this.speech.timer -= dt;
        if (this.speech.timer <= 0) this.speech = null;
      }

      // Natural blinking
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        if (this.blinkPhase === 0) {
          this.blinkPhase = 1;
          this.blinkTimer = 0.055;
        } else if (this.blinkPhase === 1) {
          this.blinkPhase = 2;
          this.blinkTimer = 0.11;
        } else {
          this.blinkPhase = 0;
          this.blinkTimer = 2.4 + Math.random() * 3.4;
        }
      }

      // Occasional cute ear flick
      this.earTimer -= dt;
      if (this.earTimer <= 0) {
        if (!this.earFlicking) {
          this.earFlicking = true;
          this.earTimer = 0.18;
        } else {
          this.earFlicking = false;
          this.earTimer = 4.2 + Math.random() * 6.5;
        }
      }

      // Vertical hop physics
      if (this.z > 0 || this.vz !== 0) {
        this.z += this.vz * dt;
        this.vz -= 420 * dt;
        if (this.z <= 0) {
          this.z = 0;
          this.vz = 0;
          if (fx) fx.addSnowKick(this.x, this.y, 0, 0, map.isIce(this.x, this.y));
        }
      }

      // Determine desired movement direction
      let dx = 0, dy = 0;
      if (this.isPlayer) {
        if (inputVec && (inputVec.x !== 0 || inputVec.y !== 0)) {
          dx = inputVec.x;
          dy = inputVec.y;
          this.target = null; // manual keyboard overrides click-to-move
        } else if (this.target) {
          const tx = this.target.x - this.x;
          const ty = this.target.y - this.y;
          const dist = Math.hypot(tx, ty);
          if (dist < 4) {
            this.target = null;
          } else {
            dx = tx / dist;
            dy = ty / dist;
          }
        }
      } else if (this.ai) {
        this._updateNPC(dt, map, fx, allPonies);
        if (this.target) {
          const tx = this.target.x - this.x;
          const ty = this.target.y - this.y;
          const dist = Math.hypot(tx, ty);
          if (dist < 5) {
            this.target = null;
          } else {
            dx = tx / dist;
            dy = ty / dist;
          }
        }
      }

      const movingInput = Math.hypot(dx, dy) > 0.05;
      if (movingInput && this.posture !== 'stand') {
        this.posture = 'stand';
        if (this.seatLift > 0) {
          this.y += 4; // step neatly off the bench!
          this.seatLift = 0;
        }
      }

      if (Math.abs(dx) > 0.08) {
        this.facingRight = dx > 0;
      }

      const onIce = map.isIce(this.x, this.y);
      const baseSpeed = this.walkMode ? 48 : (onIce ? 108 : 90);
      const targetVx = dx * baseSpeed;
      const targetVy = dy * baseSpeed * 0.85; // slightly softer vertical speed for authentic 3/4 feel

      // Smooth acceleration + fun slippery glide on Frozen Mirror Pond!
      const accel = onIce ? 2.6 : 14.5;
      const friction = onIce ? 1.55 : 16.0;
      const rate = movingInput ? accel : friction;
      const blend = Math.min(1, rate * dt);
      this.vx += (targetVx - this.vx) * blend;
      this.vy += (targetVy - this.vy) * blend;

      if (!movingInput && Math.hypot(this.vx, this.vy) < 2.2) {
        this.vx = 0;
        this.vy = 0;
      }

      // Apply movement with smooth sliding collisions!
      const oldX = this.x, oldY = this.y;
      const nx = this.x + this.vx * dt;
      const ny = this.y + this.vy * dt;

      if (!map.isBlocked(nx, this.y, 7)) {
        this.x = nx;
      } else {
        this.vx *= 0.2;
        if (this.target && Math.abs(this.target.x - this.x) < 28) this.target = null;
      }

      if (!map.isBlocked(this.x, ny, 7)) {
        this.y = ny;
      } else {
        this.vy *= 0.2;
        if (this.target && Math.abs(this.target.y - this.y) < 28) this.target = null;
      }

      const moved = Math.hypot(this.x - oldX, this.y - oldY);
      this.stepDist += moved;

      // Spawn cozy hoofprints & snow/ice kick particles while moving!
      if (moved > 0.15 && this.z <= 0.5 && this.stepDist >= (onIce ? 6 : 11)) {
        this.stepDist = 0;
        if (fx && (map.isSnow(this.x, this.y) || onIce)) {
          fx.addHoofprint(this.x + (Math.random() - 0.5) * 6, this.y - 1, onIce);
          if (!this.walkMode) {
            fx.addSnowKick(this.x, this.y, this.vx, this.vy, onIce);
          }
        }
      }

      // Occasional cute warm breath puff in the crisp winter air!
      this.breathTimer -= dt;
      if (this.breathTimer <= 0) {
        this.breathTimer = 3.6 + Math.random() * 4.5;
        if (fx && Math.hypot(this.vx, this.vy) < 25) {
          const bx = this.x + (this.facingRight ? 13 : -13);
          const by = this.y - (this.posture === 'lie' ? 16 : 23);
          fx.addBreathPuff(bx, by, this.facingRight);
        }
      }
    }

    _updateNPC(dt, map, fx) {
      const ai = this.ai;
      ai.timer -= dt;
      if (ai.chatTimer !== undefined) {
        ai.chatTimer -= dt;
        if (ai.chatTimer <= 0 && !this.speech && ai.ambientLines && ai.ambientLines.length) {
          ai.chatTimer = 11 + Math.random() * 14;
          if (Math.random() < 0.55) {
            const line = ai.ambientLines[Math.floor(Math.random() * ai.ambientLines.length)];
            this.say(line, 4.6);
          }
        }
      }

      if (ai.timer > 0) return;

      if (ai.mode === 'sitter') {
        // Mostly stays cozily seated, occasionally looks left/right or flaps/smiles
        this.posture = 'sit';
        if (Math.random() < 0.35) this.facingRight = !this.facingRight;
        ai.timer = 4 + Math.random() * 5;
      } else if (ai.mode === 'bouncer') {
        // Pinkie Pie: playful hops & short wanders near snowman/tree!
        if (Math.random() < 0.5) {
          this.triggerHop(fx);
          ai.timer = 1.6 + Math.random() * 2.2;
        } else {
          const ang = Math.random() * Math.PI * 2;
          const r = 18 + Math.random() * 34;
          const tx = ai.homeX + Math.cos(ang) * r;
          const ty = ai.homeY + Math.sin(ang) * r * 0.7;
          if (!map.isBlocked(tx, ty, 9)) this.target = { x: tx, y: ty };
          ai.timer = 2.8 + Math.random() * 2.5;
        }
      } else if (ai.mode === 'skater') {
        // Rainbow Dash: zooms around the Frozen Mirror Pond!
        this.walkMode = false;
        const pts = ai.waypoints;
        ai.wpIdx = ((ai.wpIdx || 0) + 1) % pts.length;
        const p = pts[ai.wpIdx];
        this.target = { x: p[0], y: p[1] };
        if (Math.random() < 0.45) this.flapTimer = 0.6;
        ai.timer = 2.6 + Math.random() * 2.0;
      } else if (ai.mode === 'stroller') {
        // Gentle wandering between waypoints with occasional brief sit!
        this.walkMode = true;
        if (Math.random() < 0.3 && !this.target) {
          this.posture = 'sit';
          ai.timer = 4.5 + Math.random() * 4.0;
        } else {
          this.posture = 'stand';
          const pts = ai.waypoints;
          ai.wpIdx = ((ai.wpIdx || 0) + 1) % pts.length;
          const p = pts[ai.wpIdx];
          this.target = { x: p[0], y: p[1] };
          ai.timer = 5.0 + Math.random() * 4.5;
        }
      }
    }

    getRenderState() {
      const speed = Math.hypot(this.vx, this.vy);
      let pose = 'idle';
      let frameIdx = 0;

      if (this.z > 1.5) {
        pose = 'hop';
        frameIdx = Math.floor(this.animTimer * 12) % 2;
      } else if (this.boopTimer > 0) {
        pose = 'boop';
      } else if (speed > 8) {
        pose = (this.walkMode || speed < 56) ? 'walk' : 'trot';
        const fps = pose === 'trot' ? 11.5 : 7.5;
        frameIdx = Math.floor(this.animTimer * fps) % 6;
      } else if (this.posture === 'sit') {
        pose = 'sit';
        frameIdx = Math.floor(this.animTimer * 0.9) % 2;
      } else if (this.posture === 'lie') {
        pose = 'lie';
        frameIdx = Math.floor(this.animTimer * 0.7) % 2;
      } else {
        pose = 'idle';
        frameIdx = Math.floor(this.animTimer * 1.1) % 2;
      }

      // Eye state
      let eyeState = 'open';
      if (this.boopTimer > 0 || this.happyTimer > 0 || this.expression === 'happy') {
        eyeState = 'happy';
      } else if (this.expression === 'wink') {
        eyeState = 'wink';
      } else if (this.expression === 'sleepy' || this.posture === 'lie') {
        eyeState = this.blinkPhase === 2 ? 'blink' : 'sleepy';
      } else {
        eyeState = this.blinkPhase === 2 ? 'blink' : (this.blinkPhase === 1 ? 'half' : 'open');
      }

      const flapState = this.flapTimer > 0 ? ((Math.floor(this.animTimer * 14) % 2) + 1) : 0;
      const happyMouth = this.boopTimer > 0 || this.happyTimer > 0 || (this.speech && (Math.floor(this.animTimer * 6) % 2 === 0));

      return { pose, frameIdx, eyeState, flapState, happyMouth };
    }

    draw(ctx, camX, camY) {
      const st = this.getRenderState();
      const sx = Math.round(this.x - camX);
      const sy = Math.round(this.y - camY);

      // Use 1:1 Authentic Pony Town Dual-Eye Renderer when enabled (default ON!)
      if (this.exactBank && global.USE_EXACT_PONYTOWN !== false) {
        if (!this.seatLift) {
          const shadowScale = Math.max(0.55, 1 - this.z / 45);
          const rx = Math.round((this.posture === 'lie' ? 14 : 13) * shadowScale);
          const ry = Math.round(3.5 * shadowScale);
          global.WorldSprites.drawShadowEllipse(ctx, sx, sy, rx, ry, 0.24);
        }
        const magicFrame = Math.floor(this.animTimer * 7.5) % 8;
        const sprite = this.exactBank.getFrame(
          st.pose, st.frameIdx, st.eyeState,
          this.earFlicking, this.facingRight, false, magicFrame
        );
        const cxOffset = this.facingRight ? (64 - 35) : 35;
        const drawX = sx - cxOffset;
        const drawY = Math.round(sy - 58 - this.z - (this.seatLift || 0));
        ctx.drawImage(sprite, drawX, drawY);
      } else {
        // Soft pixel ground shadow (shrinks gently when hopping; hidden when sitting on bench!)
        if (!this.seatLift) {
          const shadowScale = Math.max(0.55, 1 - this.z / 45);
          const rx = Math.round((this.posture === 'lie' ? 12 : 10) * shadowScale);
          const ry = Math.round(3.5 * shadowScale);
          global.WorldSprites.drawShadowEllipse(ctx, sx, sy, rx, ry, 0.26);
        }

        // Crisp 48x48 hand-pixeled G4 pony sprite!
        // Hoof baseline in sprite is y = 43, horizontal center is x = 24
        const sprite = this.bank.getFrame(
          st.pose, st.frameIdx, st.eyeState,
          this.earFlicking, st.flapState, st.happyMouth,
          this.facingRight
        );
        const drawX = sx - 24;
        const drawY = Math.round(sy - 43 - this.z - (this.seatLift || 0));
        ctx.drawImage(sprite, drawX, drawY);
      }

      // Subtle unicorn horn magic aura sparkle when hopping or booping!
      if ((this.config.species === 'unicorn' || this.config.species === 'alicorn') &&
          (this.z > 1 || this.boopTimer > 0)) {
        const hx = sx + (this.facingRight ? 11 : -12);
        const hy = drawY + 6;
        ctx.fillStyle = 'rgba(255, 240, 140, 0.85)';
        ctx.fillRect(hx, hy - 1, 1, 3);
        ctx.fillRect(hx - 1, hy, 3, 1);
      }
    }
  }

  // =========================================================================
  // CREATE LIVING WINTER PONYVILLE NPCs
  // =========================================================================
  function createWinterNPCs() {
    const presets = global.PonyPalette.PONY_PRESETS;
    const byId = id => presets.find(p => p.id === id);

    return [
      new PonyEntity({
        id: 'npc_twilight',
        name: '暮光星辰',
        x: 622,
        y: 262,
        facingRight: false,
        config: byId('twilight'),
        ai: {
          mode: 'stroller',
          timer: 2.5,
          chatTimer: 7,
          waypoints: [[622, 262], [650, 325], [860, 422], [665, 345]],
          ambientLines: [
            '今天的冬日小马谷真安静，适合配热可可读一本魔法书！',
            '暖炉夜的星星挂得刚刚好呢 ✨',
            '公告板上写着今晚广场有热苹果酒派对！'
          ],
          boopLines: [
            '呀！蹭鼻鼻好痒呀，暖炉夜快乐！ ✨',
            '你好呀小马！记得多穿条围巾别着凉哦～'
          ]
        }
      }),
      new PonyEntity({
        id: 'npc_pinkie',
        name: '萍琪雪糖',
        x: 472,
        y: 446,
        facingRight: true,
        config: byId('pinkie'),
        ai: {
          mode: 'bouncer',
          homeX: 472,
          homeY: 446,
          timer: 1.5,
          chatTimer: 5,
          ambientLines: [
            '下雪啦下雪啦！大家快来一起堆小马雪人呀！❄️',
            '我烤了姜饼小马曲奇，香喷喷的！🍪',
            '蹦蹦跳跳就不会冷啦～耶！'
          ],
          boopLines: [
            'Boop!! 嘿嘿，你也想打雪仗吗？！❄️',
            '贴贴！送你一颗冬日棉花糖！💖'
          ]
        }
      }),
      new PonyEntity({
        id: 'npc_fluttershy',
        name: '柔柔暖冬',
        x: 742,
        y: 589,
        facingRight: false,
        posture: 'sit',
        seatLift: 4,
        config: byId('fluttershy'),
        ai: {
          mode: 'sitter',
          timer: 4.0,
          chatTimer: 10,
          ambientLines: [
            '雪花落下来的时候，森林里的小动物们都睡着了呢…',
            '如果…如果不介意的话，可以坐到我旁边一起看雪哦 ❄️',
            '暖光提灯照在雪地上，好温柔呀…'
          ],
          boopLines: [
            '唔…谢谢你的贴贴，好温暖呀 💛',
            '呀，轻轻的…冬日快乐哦小马～'
          ]
        }
      }),
      new PonyEntity({
        id: 'npc_rainbow',
        name: '云宝疾风',
        x: 1030,
        y: 560,
        facingRight: true,
        config: byId('rainbow'),
        ai: {
          mode: 'skater',
          timer: 1.2,
          chatTimer: 8,
          waypoints: [
            [1095, 520], [1115, 605], [1020, 645], [965, 575], [1035, 495]
          ],
          ambientLines: [
            '看我的冰面漂移！比普通滑冰酷 20%！⚡',
            '快来冰封镜湖一起滑冰呀！',
            '呼——冬天的风飞起来真爽！'
          ],
          boopLines: [
            '哈哈！反应不错嘛，敢不敢在冰面上比一场？⚡',
            '酷！冰面可滑着呢，小心别摔个小马屁墩～'
          ]
        }
      }),
      new PonyEntity({
        id: 'npc_rarity',
        name: '珍奇冰晶',
        x: 768,
        y: 379,
        facingRight: false,
        posture: 'sit',
        seatLift: 4,
        config: byId('rarity'),
        ai: {
          mode: 'sitter',
          timer: 5.0,
          chatTimer: 13,
          ambientLines: [
            '这片冬日雪景配上针织围巾，简直优雅极了 💎',
            '晶莹剔透的雪花是最精致的自然宝石呢～'
          ],
          boopLines: [
            '哎呀，多么可爱的礼节！你的鬃毛配色很精致呢 💎',
            '亲爱的，冬天也要保持时尚与温暖哦～'
          ]
        }
      }),
      new PonyEntity({
        id: 'npc_applejack',
        name: '苹果嘉儿',
        x: 240,
        y: 477,
        facingRight: true,
        posture: 'sit',
        seatLift: 4,
        config: byId('applejack'),
        ai: {
          mode: 'sitter',
          timer: 6.0,
          chatTimer: 11,
          ambientLines: [
            '篝火正旺着呢，过来烤烤蹄子、喝杯热苹果酒！🍎',
            '雪落满苹果树的时候，果园也别有一番味道～'
          ],
          boopLines: [
            '哈哈，好样的伙计！来篝火边暖和暖和吧！🔥',
            '冬天在果园里跑累了吧，快坐下歇会儿！'
          ]
        }
      })
    ];
  }

  global.EffectsManager = EffectsManager;
  global.PonyEntity = PonyEntity;
  global.createWinterNPCs = createWinterNPCs;
})(window);
