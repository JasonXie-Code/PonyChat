(function () {
  'use strict';

  window.createPonyCreatorPreview = function (PT, state, getBank, resolveEffectiveHorn) {
    // Draw crisp Ref 6 animated 1:1 pixel Z / z sleep particles on a scaled preview canvas!
    function drawPreviewSleepZs(ctx, scale, t, pose, facingRight, headTurn) {
      const lookRight = headTurn ? !facingRight : facingRight;
      const dir = lookRight ? 1 : -1;
      const baseX = lookRight ? 46 : 16;
      let baseY = 29;
      if (pose === 'sit_mid') baseY = 32;
      else if (pose === 'sit') baseY = 35;
      else if (pose === 'lie_mid') baseY = 38;
      else if (pose === 'lie') baseY = 40;
      const px = (lx, ly, w, h) => ctx.fillRect(Math.round(lx) * scale, Math.round(ly) * scale, w * scale, h * scale);
      for (let k = 0; k < 2; k++) {
        const p = (t * 0.55 + k * 0.5) % 1;
        const alpha = p > 0.78 ? (1 - (p - 0.78) / 0.22) : 1;
        const zx = baseX + dir * (p * 5 + Math.sin(p * 6.28) * 0.9);
        const zy = baseY - p * 16;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#000000';
        if (p < 0.24) {
          px(zx, zy, 1, 1);
        } else if (p < 0.54) {
          px(zx - 1, zy - 1, 3, 1);
          px(zx, zy, 1, 1);
          px(zx - 1, zy + 1, 3, 1);
        } else {
          px(zx - 2, zy - 2, 4, 1);
          px(zx, zy - 1, 1, 1);
          px(zx - 1, zy, 1, 1);
          px(zx - 2, zy + 1, 4, 1);
        }
        ctx.restore();
      }
    }

    // Live Animation Loop for Studio Preview
    const previewCanvas = document.getElementById('preview-canvas');
    const pctx = previewCanvas.getContext('2d');
    const floatDock = document.getElementById('floating-preview-dock');
    const floatCanvas = document.getElementById('float-preview-canvas');
    const fctx = floatCanvas ? floatCanvas.getContext('2d') : null;
    let lastTs = performance.now();

    function advance(state, dt) {
      if (state.boopTimer > 0) {
        state.boopTimer = Math.max(0, state.boopTimer - dt);
      }
      if (state.earFlickFrame > 0) {
        const earMeta = (PT && PT.EAR_FLICK_META) || { frames: 5, dur: 105 };
        const stepDur = (earMeta.dur || 105) / 1000;
        state.earFlickTimer -= dt;
        while (state.earFlickFrame > 0 && state.earFlickTimer <= 0) {
          state.earFlickFrame++;
          if (state.earFlickFrame > (earMeta.frames || 5)) {
            state.earFlickFrame = 0;
            state.earFlickTimer = 0;
          } else {
            state.earFlickTimer += stepDur;
          }
        }
      }
      if (state.poseQueue.length > 0) {
        state.poseTransTimer -= dt;
        while (state.poseQueue.length > 0 && state.poseTransTimer <= 0) {
          const leftover = -state.poseTransTimer;
          state.poseQueue.shift();
          state.poseTransTimer = state.poseQueue.length ? (state.poseQueue[0].duration - leftover) : 0;
        }
      }
      if (state.headTurnAnimTimer > 0) {
        state.headTurnAnimTimer = Math.max(0, state.headTurnAnimTimer - dt);
        if (state.headTurnAnimTimer <= 0.055) state.visualHeadTurn = state.headTurn;
      } else {
        state.visualHeadTurn = state.headTurn;
      }
    }

    const hopSeq = [0, 1, 2, 2, 3, 4, 4];

    function poseTiming(pose, config) {
      const action = PT.OFFICIAL_ACTION_META && PT.OFFICIAL_ACTION_META[pose];
      if (action) return { action, fps: 1000 / (action.dur || 40), count: action.total };
      if (pose === 'hop') return { fps: 9.5, count: hopSeq.length };
      if (pose === 'trot') return { fps: 25, count: 16 };
      if (pose === 'walk') return { fps: 14, count: 16 };
      if (pose === 'fly') {
        const fastWing = config.wingStyle === 'tiny' || config.wingStyle === 'changeling';
        return fastWing ? { fps: 25, count: 20 } : { fps: 16.67, count: 10 };
      }
      return { fps: 1.5, count: 6 };
    }

    function render(pctx, state, bank, t) {
      if (bank) {
        let pose = state.pose;
        let eye = 'open';
        let activeExpr = state.expr || 'normal';
        let forcedFrIdx = -1;
        let curWingFlare = false;
        if (state.clickAction) {
          const ca = state.clickAction;
          const elapsed = Math.max(0, t - ca.startT);
          const idx = Math.floor(elapsed / ca.stepDur) + 1;
          if (idx >= ca.total) {
            state.clickAction = null;
          } else {
            pose = ca.pose;
            forcedFrIdx = idx;
            if (activeExpr === 'normal') activeExpr = 'boop';
          }
        }
        if (forcedFrIdx < 0) {
          if (state.poseQueue.length > 0) {
            const cur = state.poseQueue[0];
            pose = cur.pose;
            if (cur.frameIdx !== undefined) forcedFrIdx = cur.frameIdx;
            curWingFlare = !!cur.wingFlare;
            if (cur.expr) activeExpr = cur.expr;
          } else if (state.boopTimer > 0) {
            pose = 'boop';
            activeExpr = 'boop';
          } else if (pose === 'boop') {
            if (activeExpr === 'normal') activeExpr = 'boop';
          } else if ((activeExpr === 'normal' || activeExpr === 'calm' || activeExpr === 'chew') && pose === 'idle') {
            const cyc = t % 3.9;
            if (cyc > 3.74) eye = 'blink';
            else if (cyc > 3.66) eye = 'half';
          }
        }

        const { action, fps, count } = poseTiming(pose, state.config);
        let frIdx = 0;
        if (forcedFrIdx >= 0) {
          frIdx = forcedFrIdx;
        } else if (action) {
          const raw = Math.floor(Math.max(0, t - state.actionStartT) * fps) % count;
          frIdx = (pose === 'boop' && raw === 0) ? 1 : raw;
        } else if (pose === 'hop') {
          frIdx = hopSeq[Math.floor(t * fps) % count];
        } else {
          frIdx = Math.floor(t * fps) % count;
        }
        const magicFr = Math.floor(t * 10.5) % 9;
        const ovFr = Math.floor(t * 12.5);
        const animExprMeta = PT.ANIM_EXPR_META && PT.ANIM_EXPR_META[activeExpr];
        const exprFr = animExprMeta ? (Math.floor(Math.max(0, t - (state.exprStartT || 0)) * (1000 / (animExprMeta.dur || 80))) % animExprMeta.total) : 0;
        const headTurnTrans = state.headTurnAnimTimer > 0 ? (state.headTurnAnimTimer > 0.055 ? 1 : 2) : 0;
        const headTurnVis = !!state.visualHeadTurn;
        const isSpecial = state.config.bodyArchetype === 'baby_dragon' || state.config.bodyArchetype === 'draconequus';
        const magicOn = !!(state.magicPreview && !isSpecial && resolveEffectiveHorn(state.config) !== 'none');
        const earState = (state.config.earState === 'down' || state.config.earState === 'half') ? state.config.earState : 'up';
        const opts = {
          expr: activeExpr, headTurn: headTurnVis, headTurnTrans, magicOn,
          blush: !!state.overlays.blush, tears: !!state.overlays.tears,
          cry: !!state.overlays.cry, hearts: !!state.overlays.hearts,
          sleepZzz: !!state.overlays.sleepZzz, ovFrame: ovFr, exprFrame: exprFr,
          earState, wingFlare: curWingFlare
        };

        const img = bank.getFrame(pose, frIdx, eye, state.earFlickFrame || 0, state.facingRight, false, magicFr, opts);
        const shTint = state.bg === 'grass' ? 'rgba(32, 74, 34, 0.36)'
          : (state.bg === 'snow' ? 'rgba(42, 92, 168, 0.28)' : 'rgba(98, 92, 134, 0.28)');
        const shImg = bank.getShadowCanvas ? bank.getShadowCanvas(pose, frIdx, state.facingRight, shTint) : null;
        const { width, height } = pctx.canvas;
        pctx.imageSmoothingEnabled = false;
        pctx.clearRect(0, 0, width, height);
        if (shImg) pctx.drawImage(shImg, 0, 0, 64, 64, 0, 0, width, height);
        pctx.drawImage(img, 0, 0, 64, 64, 0, 0, width, height);
        if (activeExpr === 'sleep') {
          drawPreviewSleepZs(pctx, state.zoom, t, pose, state.facingRight, headTurnVis);
        }
        return { img, shImg, activeExpr, pose, headTurnVis };
      }
      return null;
    }

    function animate(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      advance(state, dt);
      const t = now / 1000;
      const frame = render(pctx, state, getBank(), t);
      if (frame && fctx && floatDock && floatDock.classList.contains('visible')) {
        const fw = floatCanvas.width;
        const fh = floatCanvas.height;
        fctx.imageSmoothingEnabled = false;
        fctx.clearRect(0, 0, fw, fh);
        if (frame.shImg) fctx.drawImage(frame.shImg, 0, 0, 64, 64, 0, 0, fw, fh);
        fctx.drawImage(frame.img, 0, 0, 64, 64, 0, 0, fw, fh);
        if (frame.activeExpr === 'sleep') {
          drawPreviewSleepZs(fctx, fw / 64, t, frame.pose, state.facingRight, frame.headTurnVis);
        }
      }
      requestAnimationFrame(animate);
    }

    function captureAnimation() {
      // Advance a copy so exporting does not consume live transitions or change the editor.
      const snapshot = {
        ...state,
        config: { ...state.config },
        overlays: { ...state.overlays },
        poseQueue: [...state.poseQueue]
      };
      const bank = getBank();
      const start = lastTs / 1000;
      const { action, fps, count } = poseTiming(snapshot.pose, snapshot.config);
      const expression = PT.ANIM_EXPR_META && PT.ANIM_EXPR_META[snapshot.expr];
      const transition = snapshot.poseQueue.slice(1).reduce((sum, step) => sum + step.duration, snapshot.poseTransTimer);
      const click = snapshot.clickAction;
      const clickRemaining = click ? Math.max(0, click.startT + (click.total - 1) * click.stepDur - start) : 0;
      const ear = PT.EAR_FLICK_META || { frames: 5, dur: 105 };
      const earRemaining = snapshot.earFlickFrame ? snapshot.earFlickTimer + (ear.frames - snapshot.earFlickFrame) * ear.dur / 1000 : 0;
      const remaining = Math.max(transition, clickRemaining, earRemaining, snapshot.boopTimer, snapshot.headTurnAnimTimer);
      const hasPoseCycle = action || ['walk', 'trot', 'fly', 'hop'].includes(snapshot.pose);
      const poseCycle = hasPoseCycle ? count / fps : 0;
      const effectCycle = Math.max(expression ? expression.total * expression.dur / 1000 : 0,
        snapshot.expr === 'sleep' ? 1 / 0.55 : 0,
        snapshot.overlays.cry || snapshot.overlays.hearts || snapshot.overlays.sleepZzz ? 1.44 : 0,
        snapshot.magicPreview || snapshot.config.etherealMane ? 9 / 10.5 : 0);
      const loop = poseCycle ? Math.max(1, Math.ceil(effectCycle / poseCycle)) * poseCycle
        : effectCycle || (remaining ? 0.2 : 4);
      let elapsed = 0;
      return {
        duration: (loop + remaining) * 1000,
        draw(context, offset) {
          advance(snapshot, (offset - elapsed) / 1000);
          elapsed = offset;
          render(context, snapshot, bank, start + offset / 1000);
        }
      };
    }

    return { animate, captureAnimation };
  };
})();
