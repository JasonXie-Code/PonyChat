const PonyvilleFallbackSprites = (function () {
  'use strict';

  const { normalizeSeason, hash2, hexToRgb, makeCanvas } = PonyvilleTerrain;

  function makeFallbackSprites(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const fb = {};
    const out = '#3b2518';
    const snow = '#f2f9ff';

    // Horizontal Wooden Bridge (184x68)
    {
      const { c, ctx } = makeCanvas(184, 68);
      // Shadow
      ctx.fillStyle = 'rgba(20, 42, 64, 0.25)';
      ctx.fillRect(6, 56, 172, 10);
      // Bridge planks
      for (let x = 8; x < 176; x += 6) {
        ctx.fillStyle = (x % 12 === 0) ? '#b8824e' : '#a67140';
        ctx.fillRect(x, 14, 5, 42);
        ctx.fillStyle = '#6e4524';
        ctx.fillRect(x + 5, 14, 1, 42);
      }
      // Top & bottom timber railings + posts
      ctx.fillStyle = '#5c371c';
      ctx.fillRect(6, 8, 172, 7);
      ctx.fillRect(6, 52, 172, 7);
      ctx.fillStyle = winter ? snow : '#d9a46c';
      ctx.fillRect(7, 9, 170, 3);
      ctx.fillRect(7, 53, 170, 3);
      for (let px = 8; px <= 172; px += 28) {
        ctx.fillStyle = out; ctx.fillRect(px - 1, 4, 7, 13); ctx.fillRect(px - 1, 48, 7, 14);
        ctx.fillStyle = '#9e6739'; ctx.fillRect(px, 5, 5, 11); ctx.fillRect(px, 49, 5, 12);
        if (winter) { ctx.fillStyle = snow; ctx.fillRect(px, 5, 5, 2); ctx.fillRect(px, 49, 5, 2); }
      }
      fb.wood_bridge_h = { canvas: c, anchorX: 92, anchorY: 36 };
      fb.wood_bridge_sm_h = fb.wood_bridge_h;
    }

    // Horizontal Stone Arch Bridge (196x76)
    {
      const { c, ctx } = makeCanvas(196, 76);
      ctx.fillStyle = 'rgba(20, 42, 64, 0.26)';
      ctx.fillRect(6, 64, 184, 10);
      // Cobble deck
      ctx.fillStyle = '#cfc8be';
      ctx.fillRect(8, 14, 180, 50);
      for (let y = 16; y < 62; y += 8) {
        for (let x = 10 + ((y / 8) % 2) * 5; x < 184; x += 12) {
          ctx.fillStyle = '#e3ddd4'; ctx.fillRect(x, y, 9, 5);
          ctx.fillStyle = '#aba398'; ctx.fillRect(x, y + 5, 10, 1);
        }
      }
      // Stone parapets
      ctx.fillStyle = '#59554f';
      ctx.fillRect(6, 8, 184, 8);
      ctx.fillRect(6, 60, 184, 8);
      ctx.fillStyle = winter ? snow : '#e8e3db';
      ctx.fillRect(7, 9, 182, 4);
      ctx.fillRect(7, 61, 182, 4);
      for (let px = 10; px <= 182; px += 43) {
        ctx.fillStyle = '#59554f'; ctx.fillRect(px - 1, 4, 9, 13); ctx.fillRect(px - 1, 56, 9, 14);
        ctx.fillStyle = '#ded8cf'; ctx.fillRect(px, 5, 7, 11); ctx.fillRect(px, 57, 7, 12);
        if (winter) { ctx.fillStyle = snow; ctx.fillRect(px, 5, 7, 3); ctx.fillRect(px, 57, 7, 3); }
      }
      fb.stone_bridge_h = { canvas: c, anchorX: 98, anchorY: 38 };
    }

    // Classic Pony Town Wooden Park Bench (48x30)
    {
      const { c, ctx } = makeCanvas(48, 30);
      ctx.fillStyle = 'rgba(24, 38, 56, 0.25)';
      ctx.fillRect(4, 23, 40, 5);
      // Legs
      ctx.fillStyle = '#3b424d';
      ctx.fillRect(7, 16, 4, 10); ctx.fillRect(37, 16, 4, 10);
      // Seat & Backrest slats
      ctx.fillStyle = out;
      ctx.fillRect(4, 5, 40, 11);
      ctx.fillRect(3, 15, 42, 7);
      ctx.fillStyle = '#c4864f';
      ctx.fillRect(5, 6, 38, 4); ctx.fillRect(5, 11, 38, 4);
      ctx.fillStyle = '#d99e66';
      ctx.fillRect(4, 16, 40, 5);
      if (winter) { ctx.fillStyle = snow; ctx.fillRect(5, 6, 38, 2); }
      fb.bench_classic = { canvas: c, anchorX: 24, anchorY: 25, sortOffset: -14 };
    }

    // Ornate Ponyville Street Lamp (24x64)
    {
      const { c, ctx } = makeCanvas(24, 64);
      ctx.fillStyle = 'rgba(24, 38, 56, 0.25)';
      ctx.fillRect(6, 57, 12, 5);
      ctx.fillStyle = '#2b323d';
      ctx.fillRect(9, 54, 6, 5);
      ctx.fillRect(10, 18, 4, 38);
      ctx.fillStyle = '#475263';
      ctx.fillRect(11, 18, 1, 36);
      // Lantern head
      ctx.fillStyle = '#2b323d';
      ctx.fillRect(6, 5, 12, 13);
      ctx.fillRect(8, 2, 8, 4);
      ctx.fillStyle = '#fff0a6';
      ctx.fillRect(8, 7, 8, 9);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(10, 8, 4, 5);
      fb.street_lamp = { canvas: c, anchorX: 12, anchorY: 59, glowPoints: [{ x: 12, y: 12, r: 52 }] };
    }

    // Cozy Ground Lantern (18x28)
    {
      const { c, ctx } = makeCanvas(18, 28);
      ctx.fillStyle = 'rgba(24, 38, 56, 0.24)';
      ctx.fillRect(4, 23, 10, 4);
      ctx.fillStyle = '#382a24';
      ctx.fillRect(5, 20, 8, 4);
      ctx.fillRect(6, 8, 6, 12);
      ctx.fillRect(4, 5, 10, 4);
      ctx.fillStyle = '#ffe580';
      ctx.fillRect(7, 10, 4, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(8, 11, 2, 4);
      fb.ground_lantern = { canvas: c, anchorX: 9, anchorY: 24, glowPoints: [{ x: 9, y: 13, r: 42 }] };
    }

    // Cafe Umbrella Table for Sugarcube Corner (44x52)
    {
      const { c, ctx } = makeCanvas(44, 52);
      ctx.fillStyle = 'rgba(24, 38, 56, 0.22)';
      ctx.fillRect(7, 42, 30, 8);
      // Table + pole
      ctx.fillStyle = '#5c3a24'; ctx.fillRect(20, 18, 4, 28);
      ctx.fillStyle = '#f7efe6'; ctx.fillRect(10, 32, 24, 8);
      ctx.fillStyle = '#d9b5c8'; ctx.fillRect(10, 38, 24, 3);
      // Pink & white striped umbrella canopy
      for (let x = 4; x < 40; x++) {
        const dy = Math.round(((x - 22) * (x - 22)) / 60);
        const st = Math.floor((x - 4) / 6) % 2 === 0;
        ctx.fillStyle = st ? '#ff7ab8' : '#fff8fc';
        ctx.fillRect(x, 6 + dy, 1, 14 - dy);
      }
      ctx.fillStyle = '#7a2c54'; ctx.fillRect(4, 20, 36, 1);
      fb.cafe_umbrella_table = { canvas: c, anchorX: 22, anchorY: 46 };
    }

    // Trimmed Hedge Bush (34x26)
    {
      const { c, ctx } = makeCanvas(34, 26);
      ctx.fillStyle = 'rgba(20, 36, 26, 0.22)';
      ctx.fillRect(4, 20, 26, 5);
      ctx.fillStyle = winter ? '#34574e' : '#245228';
      ctx.fillRect(3, 5, 28, 17);
      ctx.fillStyle = winter ? '#4b7d6f' : '#4da342';
      ctx.fillRect(4, 6, 26, 14);
      ctx.fillStyle = winter ? '#eef7ff' : '#74cc58';
      ctx.fillRect(5, 6, 24, 6);
      // Little pink/yellow blossoms
      if (!winter) {
        ctx.fillStyle = '#ff99cc'; ctx.fillRect(9, 11, 2, 2); ctx.fillRect(22, 13, 2, 2);
        ctx.fillStyle = '#ffe566'; ctx.fillRect(16, 9, 2, 2);
      }
      fb.bush_hedge = { canvas: c, anchorX: 17, anchorY: 22 };
    }

    // Flower Patch (34x20, decal)
    {
      const { c, ctx } = makeCanvas(34, 20);
      const pts = [[6, 8, '#ff78b8'], [14, 5, '#ffe45e'], [24, 9, '#82d8ff'], [10, 14, '#ffffff'], [20, 14, '#ff85a2'], [28, 13, '#ffe45e']];
      for (const [fx, fy, col] of pts) {
        ctx.fillStyle = winter ? '#b4d6e8' : '#4a9e3d';
        ctx.fillRect(fx - 1, fy + 1, 4, 2);
        ctx.fillStyle = col;
        ctx.fillRect(fx, fy - 1, 2, 2);
      }
      fb.flower_patch = { canvas: c, anchorX: 17, anchorY: 12 };
    }

    // Sweet Apple Acres Apple Cart (46x34)
    {
      const { c, ctx } = makeCanvas(46, 34);
      ctx.fillStyle = 'rgba(24, 38, 56, 0.24)'; ctx.fillRect(6, 27, 34, 6);
      ctx.fillStyle = '#633c1e'; ctx.fillRect(8, 12, 28, 14);
      ctx.fillStyle = '#9c6638'; ctx.fillRect(9, 13, 26, 11);
      // Mound of bright red apples!
      for (let ax = 11; ax <= 31; ax += 4) {
        ctx.fillStyle = '#e63946'; ctx.fillRect(ax, 8 + (ax % 3), 4, 4);
        ctx.fillStyle = '#ff9aa2'; ctx.fillRect(ax, 8 + (ax % 3), 1, 1);
      }
      // Handles & wheels
      ctx.fillStyle = '#784824'; ctx.fillRect(36, 17, 8, 2);
      ctx.fillStyle = '#472a14'; ctx.fillRect(11, 23, 8, 8); ctx.fillRect(26, 23, 8, 8);
      ctx.fillStyle = '#b57b45'; ctx.fillRect(13, 25, 4, 4); ctx.fillRect(28, 25, 4, 4);
      fb.apple_cart = { canvas: c, anchorX: 23, anchorY: 30 };
    }

    // Golden Hay Bale (32x26)
    {
      const { c, ctx } = makeCanvas(32, 26);
      ctx.fillStyle = 'rgba(24, 38, 56, 0.22)'; ctx.fillRect(4, 20, 24, 5);
      ctx.fillStyle = '#855c1c'; ctx.fillRect(4, 7, 24, 15);
      ctx.fillStyle = '#f2cc59'; ctx.fillRect(5, 8, 22, 13);
      ctx.fillStyle = '#d9ae3b'; ctx.fillRect(5, 14, 22, 7);
      ctx.fillStyle = '#9c4e24'; ctx.fillRect(10, 8, 2, 13); ctx.fillRect(20, 8, 2, 13);
      if (winter) { ctx.fillStyle = snow; ctx.fillRect(5, 8, 22, 3); }
      fb.hay_bale = { canvas: c, anchorX: 16, anchorY: 22 };
    }

    // Sweet Apple Cider Barrel (22x28)
    {
      const { c, ctx } = makeCanvas(22, 28);
      ctx.fillStyle = 'rgba(24, 38, 56, 0.24)'; ctx.fillRect(4, 22, 14, 5);
      ctx.fillStyle = '#4a2c16'; ctx.fillRect(4, 5, 14, 20);
      ctx.fillStyle = '#a66b3c'; ctx.fillRect(5, 6, 12, 18);
      ctx.fillStyle = '#c48652'; ctx.fillRect(7, 6, 4, 18);
      ctx.fillStyle = '#5c6670'; ctx.fillRect(4, 9, 14, 2); ctx.fillRect(4, 19, 14, 2);
      fb.cider_barrel = { canvas: c, anchorX: 11, anchorY: 24 };
    }

    // White Picket Fence Vertical Segment (14x48)
    {
      const { c, ctx } = makeCanvas(14, 48);
      ctx.fillStyle = 'rgba(24, 38, 56, 0.18)'; ctx.fillRect(5, 6, 6, 40);
      ctx.fillStyle = '#8fa0b3';
      ctx.fillRect(3, 2, 8, 44);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(4, 3, 6, 42);
      ctx.fillStyle = '#dce6f0';
      ctx.fillRect(8, 3, 2, 42);
      for (let py = 6; py < 44; py += 12) {
        ctx.fillStyle = '#b8c6d6'; ctx.fillRect(4, py, 6, 2);
      }
      fb.picket_fence_v = { canvas: c, anchorX: 7, anchorY: 44 };
    }

    // Fluttershy's Cozy Chicken Coop (68x64)
    {
      const { c, ctx } = makeCanvas(68, 64);
      ctx.fillStyle = 'rgba(24, 38, 56, 0.22)'; ctx.fillRect(8, 52, 52, 10);
      // Stilts
      ctx.fillStyle = '#6e4524'; ctx.fillRect(14, 42, 4, 14); ctx.fillRect(50, 42, 4, 14);
      // Coop walls
      ctx.fillStyle = '#57331a'; ctx.fillRect(12, 22, 44, 24);
      ctx.fillStyle = '#f5e4bc'; ctx.fillRect(14, 24, 40, 20);
      ctx.fillStyle = '#7a4d2c'; ctx.fillRect(28, 30, 12, 14); // coop door
      // Sloped roof
      ctx.fillStyle = winter ? snow : '#d96c4a';
      ctx.fillRect(8, 12, 52, 12);
      ctx.fillStyle = '#57331a'; ctx.fillRect(8, 24, 52, 2);
      // Tiny white chicken!
      ctx.fillStyle = '#ffffff'; ctx.fillRect(42, 50, 7, 5); ctx.fillRect(47, 47, 4, 4);
      ctx.fillStyle = '#e63946'; ctx.fillRect(49, 46, 2, 2);
      ctx.fillStyle = '#ff9f1c'; ctx.fillRect(51, 49, 2, 1);
      fb.fluttershy_coop = { canvas: c, anchorX: 34, anchorY: 56 };
    }

    // Cloud Meadow Picnic Blanket under Cloudominium (64x42, ground decal)
    {
      const { c, ctx } = makeCanvas(64, 42);
      ctx.fillStyle = '#73384a'; ctx.fillRect(5, 5, 54, 32);
      for (let y = 6; y < 36; y += 6) {
        for (let x = 6; x < 58; x += 6) {
          const chk = ((x / 6 | 0) + (y / 6 | 0)) % 2 === 0;
          ctx.fillStyle = chk ? '#ff789c' : '#fff5f8';
          ctx.fillRect(x, y, 6, 6);
        }
      }
      // Picnic basket
      ctx.fillStyle = '#6e4220'; ctx.fillRect(26, 12, 14, 11);
      ctx.fillStyle = '#c4884d'; ctx.fillRect(27, 13, 12, 9);
      ctx.fillStyle = '#e63946'; ctx.fillRect(30, 15, 3, 3);
      fb.cloud_meadow_picnic = { canvas: c, anchorX: 32, anchorY: 22 };
    }

    // Café Hay Mushroom Table (34x32)
    {
      const { c, ctx } = makeCanvas(34, 32);
      ctx.fillStyle = 'rgba(24, 38, 56, 0.22)'; ctx.fillRect(6, 24, 22, 6);
      ctx.fillStyle = '#5c4b3c'; ctx.fillRect(13, 14, 8, 13);
      ctx.fillStyle = '#f2e8d5'; ctx.fillRect(14, 15, 6, 11);
      ctx.fillStyle = '#7a2232'; ctx.fillRect(4, 5, 26, 12);
      ctx.fillStyle = '#e6495c'; ctx.fillRect(5, 6, 24, 10);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(9, 8, 3, 3); ctx.fillRect(18, 7, 4, 3); ctx.fillRect(23, 11, 3, 3);
      fb.mushroom_table = { canvas: c, anchorX: 17, anchorY: 27 };
    }

    // Ponyville River Dam (172x76)
    {
      const { c, ctx } = makeCanvas(172, 76);
      ctx.fillStyle = '#596370'; ctx.fillRect(6, 10, 160, 44);
      ctx.fillStyle = '#9aa4b0'; ctx.fillRect(8, 12, 156, 12);
      ctx.fillStyle = '#7f8996'; ctx.fillRect(8, 24, 156, 28);
      // 3 Spillway waterfalls!
      for (const sx of [36, 78, 120]) {
        ctx.fillStyle = '#58c3ec'; ctx.fillRect(sx, 20, 20, 48);
        ctx.fillStyle = '#d4f6ff'; ctx.fillRect(sx + 4, 22, 4, 44); ctx.fillRect(sx + 12, 26, 3, 40);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 4, 62, 28, 8);
      }
      if (winter) { ctx.fillStyle = snow; ctx.fillRect(8, 12, 156, 4); }
      fb.ponyville_dam = { canvas: c, anchorX: 86, anchorY: 54 };
    }

    // Wooden Directional Signpost (26x36)
    {
      const { c, ctx } = makeCanvas(26, 36);
      ctx.fillStyle = 'rgba(24, 38, 56, 0.22)'; ctx.fillRect(8, 30, 10, 4);
      ctx.fillStyle = out; ctx.fillRect(11, 6, 4, 26);
      ctx.fillStyle = '#9c6638'; ctx.fillRect(12, 7, 2, 24);
      ctx.fillStyle = out; ctx.fillRect(3, 8, 18, 7); ctx.fillRect(6, 16, 17, 7);
      ctx.fillStyle = '#e3be84'; ctx.fillRect(4, 9, 16, 5); ctx.fillRect(7, 17, 15, 5);
      fb.signpost = { canvas: c, anchorX: 13, anchorY: 32 };
    }

    // Stone Wishing Well (42x50)
    {
      const { c, ctx } = makeCanvas(42, 50);
      ctx.fillStyle = 'rgba(24, 38, 56, 0.24)'; ctx.fillRect(6, 41, 30, 7);
      ctx.fillStyle = '#5a6069'; ctx.fillRect(8, 26, 26, 18);
      ctx.fillStyle = '#b4bcc7'; ctx.fillRect(9, 27, 24, 15);
      ctx.fillStyle = '#58c3ec'; ctx.fillRect(12, 28, 18, 5);
      ctx.fillStyle = '#6e4524'; ctx.fillRect(10, 10, 3, 18); ctx.fillRect(29, 10, 3, 18);
      ctx.fillStyle = winter ? snow : '#c75a48'; ctx.fillRect(5, 4, 32, 9);
      fb.well_stone = { canvas: c, anchorX: 21, anchorY: 44 };
    }

    // =========================================================================
    // AUTHENTIC 1:1 PONY TOWN LANDSCAPE, COURTYARD & GROVE FALLBACK SPRITES
    // (Used seamlessly whenever ponyville-buildings.js doesn't override a key!)
    // =========================================================================
    class MiniBuf {
      constructor(w, h) {
        this.w = w; this.h = h;
        this.grid = new Array(w * h).fill(null);
      }
      set(x, y, col) {
        x = Math.round(x); y = Math.round(y);
        if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.grid[y * this.w + x] = col;
      }
      get(x, y) {
        x = Math.round(x); y = Math.round(y);
        return (x >= 0 && y >= 0 && x < this.w && y < this.h) ? this.grid[y * this.w + x] : null;
      }
      rect(x, y, w, h, col) {
        const x0 = Math.round(x), y0 = Math.round(y), x1 = x0 + Math.round(w), y1 = y0 + Math.round(h);
        for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) this.set(px, py, col);
      }
      ellipse(cx, cy, rx, ry, col) {
        const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx);
        const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
        for (let py = y0; py <= y1; py++) {
          for (let px = x0; px <= x1; px++) {
            const dx = (px - cx) / rx, dy = (py - cy) / ry;
            if (dx * dx + dy * dy <= 1.0) this.set(px, py, col);
          }
        }
      }
      line(x0, y0, x1, y1, col, thick) {
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        const t = thick || 1, off = (t - 1) >> 1;
        for (let i = 0; i <= steps; i++) {
          const px = Math.round(x0 + (x1 - x0) * (i / steps)) - off;
          const py = Math.round(y0 + (y1 - y0) * (i / steps)) - off;
          this.rect(px, py, t, t, col);
        }
      }
      outline(col) {
        const pts = [];
        const w = this.w, h = this.h, g = this.grid;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (g[y * w + x] !== null) continue;
            if ((x > 0 && g[y * w + x - 1] !== null) ||
                (x + 1 < w && g[y * w + x + 1] !== null) ||
                (y > 0 && g[(y - 1) * w + x] !== null) ||
                (y + 1 < h && g[(y + 1) * w + x] !== null)) {
              pts.push(y * w + x);
            }
          }
        }
        for (let i = 0; i < pts.length; i++) g[pts[i]] = col;
      }
      drawTo(ctx) {
        const img = ctx.createImageData(this.w, this.h);
        const data = img.data, g = this.grid;
        const rgbMap = Object.create(null);
        for (let i = 0; i < g.length; i++) {
          const hex = g[i];
          if (!hex) continue;
          let rgb = rgbMap[hex];
          if (!rgb) { rgb = hexToRgb(hex); rgbMap[hex] = rgb; }
          const o = i * 4;
          data[o] = rgb[0]; data[o + 1] = rgb[1]; data[o + 2] = rgb[2]; data[o + 3] = 255;
        }
        const { c: tmp, ctx: tctx } = makeCanvas(this.w, this.h);
        tctx.putImageData(img, 0, 0);
        ctx.drawImage(tmp, 0, 0);
      }
    }

    const drawEllShadow = (ctx, cx, cy, rx, ry, alpha) => {
      if (typeof PonyvilleSpriteTools !== 'undefined' && PonyvilleSpriteTools.drawShadow) {
        PonyvilleSpriteTools.drawShadow(ctx, cx, cy, rx, ry, alpha || 0.24);
        return;
      }
      ctx.fillStyle = `rgba(78, 28, 12, ${alpha || 0.24})`;
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x - cx) / rx, dy = (y - cy) / ry;
          if (dx * dx + dy * dy <= 1.0) ctx.fillRect(x, y, 1, 1);
        }
      }
    };

    // 1. OFFICIAL PONY TOWN EVERGREEN PINE CONIFER (tree_pine: 74×104 & tree_pine_sm: 56×78)
    const buildPine = (w, h, tiers, seed) => {
      const { c, ctx } = makeCanvas(w, h);
      const cx = w >> 1, groundY = h - 8;
      drawEllShadow(ctx, cx, groundY + 1, Math.round(w * 0.34), 7, 0.26);

      const trunk = new MiniBuf(w, h);
      for (let y = groundY - 22; y <= groundY; y++) {
        const hw = 4 + (y > groundY - 4 ? 2 : 0);
        for (let x = cx - hw; x <= cx + hw; x++) {
          trunk.set(x, y, x < cx - 1 ? '#875736' : (x > cx + 1 ? '#4d2e19' : '#694024'));
        }
      }
      trunk.outline('#301b0e');

      const foli = new MiniBuf(w, h);
      // Draw tiers bottom-up so upper overlapping boughs cast rich crisp depth!
      for (let ti = tiers.length - 1; ti >= 0; ti--) {
        const t = tiers[ti];
        for (let y = t.top; y <= t.bot; y++) {
          const f = (y - t.top) / Math.max(1, t.bot - t.top);
          const half = Math.round(t.wTop + f * (t.wBot - t.wTop));
          for (let x = cx - half; x <= cx + half; x++) {
            const relX = (x - cx) / Math.max(1, half);
            // Scalloped hanging spruce bough fringe along bottom of each tier!
            const scallop = Math.round(Math.sin(Math.abs(x - cx) * 0.65 + ti * 1.3) * 2.1);
            if (y > t.bot - 2 + scallop) continue;
            const n = hash2(x >> 1, y >> 1, seed + ti * 19);
            const isFringe = y >= t.bot - 4 + scallop;
            let col;
            if (winter && f < 0.48 + (n - 0.5) * 0.16 && !isFringe) {
              col = (f < 0.24 || relX < -0.25) ? '#ffffff' : (n > 0.45 ? '#e4f3fc' : '#c0ddf2');
            } else if (winter) {
              col = isFringe ? '#193b36' : (relX < -0.2 ? '#3d7362' : (relX > 0.35 ? '#1f4a41' : '#2c5e52'));
            } else if (spring) {
              const light = -relX * 0.42 - f * 0.58 + (n - 0.5) * 0.24;
              if (isFringe) col = '#1d4c32';
              else if (light > 0.08) col = n > 0.42 ? '#74c46c' : '#5cb35c';
              else if (light > -0.22) col = n > 0.4 ? '#449152' : '#357d4b';
              else if (light > -0.52) col = '#296640';
              else col = '#1d4c34';
            } else if (autumn) {
              const light = -relX * 0.42 - f * 0.58 + (n - 0.5) * 0.24;
              if (isFringe) col = '#1c3b2c';
              else if (light > 0.14) col = n > 0.55 ? '#5c8c54' : '#467848';
              else if (light > -0.22) col = n > 0.4 ? '#356642' : '#2b573b';
              else if (light > -0.52) col = '#224734';
              else col = '#19382b';
            } else {
              const light = -relX * 0.42 - f * 0.58 + (n - 0.5) * 0.24;
              if (isFringe) col = '#1a422d';
              else if (light > 0.10) col = n > 0.45 ? '#5ead67' : '#4a9657';
              else if (light > -0.22) col = n > 0.4 ? '#397d4d' : '#2f6e45';
              else if (light > -0.52) col = '#25593c';
              else col = '#1b4530';
            }
            foli.set(x, y, col);
          }
        }
      }
      if (autumn) {
        // Subtle crisp golden/crimson fallen leaves caught on pine boughs!
        const leafPts = [[cx - 9, tiers[1].bot - 6, '#f0be42'], [cx + 8, tiers[2].bot - 7, '#d64b2e'], [cx - 4, tiers[tiers.length - 1].bot - 6, '#e67e28']];
        for (const [lx, ly, lc] of leafPts) {
          if (foli.get(lx, ly)) { foli.set(lx, ly, lc); if (foli.get(lx + 1, ly)) foli.set(lx + 1, ly, lc); }
        }
      } else if (spring) {
        // Occasional drifting pink petal caught on pine needles
        if (foli.get(cx - 7, tiers[1].bot - 6)) foli.set(cx - 7, tiers[1].bot - 6, '#ffb8dc');
        if (foli.get(cx + 9, tiers[2].bot - 7)) foli.set(cx + 9, tiers[2].bot - 7, '#ffe4f2');
      }
      foli.outline(winter ? '#23424d' : '#132e20');
      trunk.drawTo(ctx);
      foli.drawTo(ctx);
      return { canvas: c, anchorX: cx, anchorY: groundY };
    };

    fb.tree_pine = buildPine(74, 104, [
      { top: 6,  bot: 32, wTop: 1, wBot: 14 },
      { top: 22, bot: 48, wTop: 5, wBot: 21 },
      { top: 38, bot: 66, wTop: 9, wBot: 27 },
      { top: 54, bot: 84, wTop: 12, wBot: 32 }
    ], 401);

    fb.tree_pine_sm = buildPine(56, 78, [
      { top: 6,  bot: 26, wTop: 1, wBot: 11 },
      { top: 19, bot: 42, wTop: 4, wBot: 17 },
      { top: 34, bot: 60, wTop: 8, wBot: 23 }
    ], 419);

    // 2. GOLDEN OAK READING CUSHIONS & BOOK STACKS (book_cushion_pile: 68×44, flat!)
    {
      const w = 68, h = 44;
      const { c, ctx } = makeCanvas(w, h);
      const pb = new MiniBuf(w, h);
      // Three plump colorful Pony Town reading cushions (crimson, golden-amber, sky-blue!)
      const drawCushion = (cx, cy, main, hi, sh) => {
        pb.ellipse(cx, cy + 2, 11, 6, sh);
        pb.ellipse(cx, cy, 10, 5.5, main);
        pb.ellipse(cx - 2, cy - 1, 6, 3, hi);
        pb.set(cx, cy, sh); // center button tuft
        // Tiny corner tassels
        pb.set(cx - 10, cy + 1, '#ffe478');
        pb.set(cx + 10, cy + 1, '#ffe478');
      };
      drawCushion(17, 29, '#d94862', '#ff788f', '#8f263b');
      drawCushion(48, 15, '#e8b339', '#ffe178', '#a67419');
      drawCushion(52, 32, '#4ea6d9', '#8ce0ff', '#2a6b96');

      // Stacked hardcover spellbooks & an open parchment tome in center!
      const drawBook = (bx, by, bw, bh, cover, hi) => {
        pb.rect(bx, by, bw, bh, cover);
        pb.rect(bx + 1, by, bw - 2, 2, hi);
        pb.rect(bx + 1, by + bh - 2, bw - 2, 2, '#fff5db'); // crisp cream pages!
        pb.rect(bx, by, 2, bh, cover);
      };
      drawBook(27, 24, 15, 7, '#6f42b8', '#a678f0');
      drawBook(29, 18, 13, 6, '#398f5c', '#6cd18b');
      drawBook(25, 13, 12, 6, '#c94976', '#ff80ad');
      // Open storybook lying flat on the grass!
      pb.rect(34, 29, 13, 8, '#7a4526');
      pb.rect(35, 30, 5, 6, '#fff8e3');
      pb.rect(41, 30, 5, 6, '#f0e2be');
      pb.rect(36, 32, 3, 1, '#9c8364');
      pb.rect(42, 32, 3, 1, '#9c8364');
      if (winter) { pb.rect(26, 12, 10, 2, '#ffffff'); }
      pb.outline('#382329');
      pb.drawTo(ctx);
      fb.book_cushion_pile = { canvas: c, anchorX: 34, anchorY: 26, flat: true };
    }

    // 3. MARKETPLACE FESTIVE PENNANT BUNTING ARCHWAY (bunting_arch: 112×64, 6-Frame Animated Wave + Lanterns & Fairy Bulbs!)
    {
      const w = 112, h = 64;
      const flags = spring
        ? ['#ff85c2', '#ffe866', '#82e6a8', '#8ad8ff', '#d499ff', '#ffb88c']
        : (autumn
          ? ['#d64b2e', '#f0be42', '#e67e28', '#9c2b24', '#fae09e', '#c95c24']
          : ['#ff5978', '#ffd84d', '#58c9f0', '#73d96c', '#c77dff', '#ff8c42']);
      const fairyBulbs = [
        [25, '#ffe866'], [36, '#85f0ff'], [47, '#ff94d4'],
        [58, '#94ff9e'], [69, '#ffe866'], [80, '#85f0ff'], [89, '#ff94d4']
      ];
      const frames = [];
      for (let f = 0; f < 6; f++) {
        const { c, ctx } = makeCanvas(w, h);
        const phase = (f / 6) * Math.PI * 2;
        drawEllShadow(ctx, 13, 57, 7, 3, 0.25);
        drawEllShadow(ctx, 99, 57, 7, 3, 0.25);
        const pb = new MiniBuf(w, h);

        // Left & right rustic timber lantern posts (wide 82px walkable span between!)
        for (const px of [10, 96]) {
          pb.rect(px, 12, 6, 45, '#7a4a28');
          pb.rect(px + 1, 12, 2, 44, '#ab7244');
          pb.rect(px - 2, 10, 10, 3, '#965d34');
          if (winter) pb.rect(px - 2, 8, 10, 2, '#ffffff');
        }
        // Small angled wooden lantern brackets
        pb.rect(16, 15, 8, 2, '#6e4020');
        pb.rect(88, 15, 8, 2, '#6e4020');

        // Gently swaying rope garland + traveling breeze wave across every pennant flag!
        const ropeYAt = (x) => {
          const nx = (x - 56) / 40;
          const sag = (1 - nx * nx);
          const ropeSway = Math.sin(phase) * 1.15 * sag;
          return Math.round(14 + sag * 11 + ropeSway);
        };
        for (let x = 16; x <= 95; x++) {
          const ry = ropeYAt(x);
          pb.set(x, ry, '#5c3a21');
          const fIdx = Math.floor((x - 21) / 11);
          const fOff = (x - 21) % 11;
          if (x >= 21 && x <= 90 && fOff >= 0 && fOff <= 7) {
            const distC = Math.abs(fOff - 3.5);
            const wave = Math.sin(x * 0.22 - phase);
            const flutter = Math.round(wave * 1.15);
            const fLen = Math.max(1, Math.round(8 - distC * 2 + (wave > 0.35 ? 1 : (wave < -0.55 ? -1 : 0))));
            const col = flags[Math.abs(fIdx) % flags.length];
            for (let dy = 1; dy <= fLen; dy++) {
              const tipShift = (dy >= fLen - 1) ? flutter : (dy >= Math.ceil(fLen * 0.5) ? Math.round(flutter * 0.5) : 0);
              pb.set(x + tipShift, ry + dy, (dy === 1 && wave > 0.45) ? '#fff8d6' : col);
            }
          }
        }

        // Twinkling 1px colored mini fairy bulbs spaced along the swaying rope!
        for (let bi = 0; bi < fairyBulbs.length; bi++) {
          const [bx, bCol] = fairyBulbs[bi];
          const by = ropeYAt(bx);
          const stage = (f + bi * 2) % 6;
          if (stage === 0 || stage === 1) {
            pb.set(bx, by, '#ffffff');
            pb.set(bx, by + 1, bCol);
          } else if (stage === 2 || stage === 3) {
            pb.set(bx, by, bCol);
          }
        }

        // Twin glowing hanging festive paper lanterns gently swinging ±1px on their strings!
        const swL = (f === 1 || f === 2) ? 1 : ((f === 4 || f === 5) ? -1 : 0);
        const swR = (f === 2 || f === 3) ? -1 : ((f === 5 || f === 0) ? 1 : 0);
        const lanterns = [
          [21, swL, '#68d8f5', '#c8f6ff'],
          [91, swR, '#78e07c', '#d4ffd6']
        ];
        for (const [lx0, sw, col, hi] of lanterns) {
          const lx = lx0 + sw;
          pb.line(lx0, 17, lx, 20, '#3d2c24', 1);
          pb.ellipse(lx, 25, 4.5, 5, col);
          pb.ellipse(lx - 1, 24, 2.5, 3, hi);
          pb.set(lx, 24 - (f % 2 === 0 ? 0 : 1), '#ffffff');
          pb.rect(lx - 2, 20, 5, 1, '#3d2c24');
          pb.rect(lx - 2, 30, 5, 1, '#3d2c24');
          pb.set(lx, 31, '#f2c744');
        }

        pb.outline('#382012');
        pb.drawTo(ctx);
        frames.push(c);
      }
      fb.bunting_arch = {
        canvas: frames[0],
        frames,
        fps: 6,
        desync: true,
        anchorX: 56,
        anchorY: 56,
        glowPoints: [
          { x: 21, y: 25, r: 48, color: '102, 224, 255' },
          { x: 91, y: 25, r: 48, color: '116, 240, 150' }
        ]
      };
    }

    // 3B. VERTICAL FESTIVE PENNANT BUNTING ARCHWAY (bunting_arch_v: 36x116 — spans East-West roads North-to-South!)
    {
      const w = 36, h = 116;
      const flags = ['#ff6e9c', '#ffcf48', '#66d9ef', '#a882ff', '#7ae582', '#ff9a52'];
      const vFrames = [];
      for (let f = 0; f < 6; f++) {
        const { c, ctx } = makeCanvas(w, h);
        const phase = (f / 6) * Math.PI * 2;
        // Grounded shadows under North post (y=50) and South post (y=108) — wide 58px walkable road between!
        drawEllShadow(ctx, 18, 51, 7, 3, 0.25);
        drawEllShadow(ctx, 18, 109, 7, 3, 0.25);
        const pb = new MiniBuf(w, h);

        // North timber lantern post (top at y=8, base at y=50)
        pb.rect(15, 10, 6, 40, '#7a4a28');
        pb.rect(16, 10, 2, 39, '#ab7244');
        pb.rect(13, 8, 10, 3, '#965d34');
        if (winter) pb.rect(13, 6, 10, 2, '#ffffff');
        // Angled lantern bracket facing south toward the road
        pb.rect(17, 14, 2, 5, '#6e4020');

        // South timber lantern post (top at y=66, base at y=108)
        pb.rect(15, 68, 6, 40, '#7a4a28');
        pb.rect(16, 68, 2, 39, '#ab7244');
        pb.rect(13, 66, 10, 3, '#965d34');
        if (winter) pb.rect(13, 64, 10, 2, '#ffffff');
        // Angled lantern bracket facing north toward the road
        pb.rect(17, 63, 2, 5, '#6e4020');

        // Overhead curved festive bunting rope spanning from North post top (18, 11) to South post top (18, 67)!
        // Gently bows slightly eastward in 2.5D perspective with breezy pennant flutter!
        const ropeXAt = (y) => {
          const ny = (y - 39) / 28;
          const arch = 1 - ny * ny;
          const sway = Math.sin(phase) * 1.15 * arch;
          return Math.round(18 + arch * 4.5 + sway);
        };
        for (let y = 12; y <= 66; y++) {
          const rx = ropeXAt(y);
          pb.set(rx, y, '#5c3a21');
          const fIdx = Math.floor((y - 16) / 8);
          const fOff = (y - 16) % 8;
          if (y >= 16 && y <= 62 && fOff >= 0 && fOff <= 5) {
            const distC = Math.abs(fOff - 2.5);
            const wave = Math.sin(y * 0.24 - phase);
            const fLen = Math.max(1, Math.round(6.5 - distC * 2.1 + (wave > 0.35 ? 1 : 0)));
            const col = flags[Math.abs(fIdx) % flags.length];
            const dir = (fIdx & 1) ? -1 : 1; // alternate subtle flutter left/right in 2.5D
            for (let dx = 1; dx <= fLen; dx++) {
              const tipY = (dx >= fLen - 1) ? Math.round(wave) : 0;
              pb.set(rx + dir * dx, y + tipY, (dx === 1 && wave > 0.45) ? '#fff8d6' : col);
            }
          }
        }
        // Twinkling mini fairy bulbs along the vertical overhead rope!
        const vBulbs = [
          [19, '#ffe866'], [27, '#85f0ff'], [35, '#ff94d4'],
          [43, '#94ff9e'], [51, '#ffe866'], [59, '#85f0ff']
        ];
        for (let bi = 0; bi < vBulbs.length; bi++) {
          const [by, bCol] = vBulbs[bi];
          const bx = ropeXAt(by);
          const stage = (f + bi * 2) % 6;
          if (stage === 0 || stage === 1) {
            pb.set(bx, by, '#ffffff');
            pb.set(bx + 1, by, bCol);
          } else if (stage === 2 || stage === 3) {
            pb.set(bx, by, bCol);
          }
        }

        // Twin glowing hanging paper lanterns flanking North & South posts!
        const swN = (f === 1 || f === 2) ? 1 : ((f === 4 || f === 5) ? -1 : 0);
        const swS = (f === 2 || f === 3) ? -1 : ((f === 5 || f === 0) ? 1 : 0);
        const vLanterns = [
          [18, 22, swN, '#68d8f5', '#c8f6ff'],
          [18, 56, swS, '#78e07c', '#d4ffd6']
        ];
        for (const [lx0, ly0, sw, col, hi] of vLanterns) {
          const lx = lx0 + sw + 2;
          pb.ellipse(lx, ly0, 4.2, 4.8, col);
          pb.ellipse(lx - 1, ly0 - 1, 2.2, 2.8, hi);
          pb.set(lx, ly0 - 1, '#ffffff');
          pb.rect(lx - 2, ly0 - 5, 5, 1, '#3d2c24');
          pb.rect(lx - 2, ly0 + 5, 5, 1, '#3d2c24');
          pb.set(lx, ly0 + 6, '#f2c744');
        }

        pb.outline('#382012');
        pb.drawTo(ctx);
        vFrames.push(c);
      }
      fb.bunting_arch_v = {
        canvas: vFrames[0],
        frames: vFrames,
        fps: 6,
        desync: true,
        anchorX: 18,
        anchorY: 108,
        glowPoints: [
          { x: 20, y: 22, r: 44, color: '102, 224, 255' },
          { x: 20, y: 56, r: 44, color: '116, 240, 150' }
        ]
      };
    }

    // 4. LOW CARVED WARM SANDSTONE PATIO WALL (stone_wall_h: 64×28 — harmonizes with stone_planter & pastel cottages!)
    {
      const w = 64, h = 28;
      const { c, ctx } = makeCanvas(w, h);
      drawEllShadow(ctx, 32, 24, 29, 3.5, 0.22);
      const pb = new MiniBuf(w, h);
      // Warm Ponyville cream-sandstone coursed masonry (x: 4..59, y: 9..24)
      for (let y = 9; y <= 23; y++) {
        const row = Math.floor((y - 9) / 5);
        for (let x = 4; x <= 59; x++) {
          const seamY = (y - 9) % 5 === 0;
          const seamX = (x + (row % 2) * 5) % 10 === 0;
          let col = ((x >> 3) + row) % 2 === 0 ? '#d2c2ac' : '#c2b098';
          if (y === 10 || y === 15) col = '#dfd1bc';
          if (y > 20) col = '#9c8974';
          if (seamX || seamY) col = '#85725f';
          pb.set(x, y, col);
        }
      }
      // Smooth beveled warm limestone coping cap + end pillars
      pb.rect(3, 7, 58, 3, '#e8dcc9');
      pb.rect(3, 7, 58, 1, winter ? '#ffffff' : '#f7f0e2');
      pb.rect(4, 10, 56, 1, '#a6937d');
      for (const px of [3, 55]) {
        pb.rect(px, 5, 6, 19, '#d1c0a9');
        pb.rect(px, 5, 2, 19, '#efe5d5');
        pb.rect(px + 5, 5, 1, 19, '#a18e78');
        pb.rect(px - 1, 4, 8, 2, winter ? '#ffffff' : '#f5ede0');
      }
      // Cute tiny clinging vine & seasonal blossom/leaves on stone wall
      if (winter) {
        pb.rect(8, 5, 48, 2, '#ffffff');
      } else if (autumn) {
        pb.rect(24, 10, 5, 4, '#c94c24'); pb.rect(27, 13, 4, 4, '#9e321a');
        pb.set(26, 11, '#f0be42'); pb.set(29, 14, '#e67e28');
        pb.rect(12, 7, 2, 1, '#d64b2e'); pb.rect(45, 7, 2, 1, '#f0be42');
      } else if (spring) {
        pb.rect(24, 10, 5, 4, '#5cc248'); pb.rect(27, 13, 4, 4, '#46a33c');
        pb.rect(25, 10, 2, 2, '#ff85c2'); pb.rect(28, 14, 2, 2, '#ffe859');
        pb.set(14, 7, '#ffb8dc'); pb.set(44, 7, '#ffe4f2');
      } else {
        pb.rect(24, 10, 5, 4, '#4fa344'); pb.rect(27, 13, 4, 4, '#3c8536');
        pb.set(26, 11, '#ff8cc6'); pb.set(29, 14, '#ffe45e');
      }
      pb.outline('#5a4940');
      pb.drawTo(ctx);
      fb.stone_wall_h = { canvas: c, anchorX: 32, anchorY: 23 };
    }

    // Stone returns and posts share the horizontal wall's warm sandstone masonry and coping.
    for (const [key, length] of [['stone_wall_v', 30], ['stone_wall_corner', 0]]) {
      const w = 22, anchorX = 11, anchorY = 22 + length;
      const { c, ctx } = makeCanvas(w, anchorY + 6);
      const pb = new MiniBuf(w, anchorY + 6);
      drawEllShadow(ctx, anchorX + 1, anchorY, 9, 4, 0.23);
      if (length) {
        pb.rect(5, 8, 11, length + 12, '#c2b098');
        pb.rect(5, 8, 3, length + 12, '#e6dac6');
        pb.rect(14, 8, 2, length + 12, '#998670');
        for (let y = 11; y < length + 12; y += 7) {
          pb.rect(6, y, 8, 1, '#8c7965');
          pb.rect(8, y + 1, 4, 1, '#d6c7b2');
        }
        pb.rect(6, 6, 9, length + 1, winter ? '#ffffff' : '#e8dcc9');
        pb.rect(7, 7, 2, length - 1, winter ? '#f3f9ff' : '#f7f0e2');
      }
      pb.rect(4, anchorY - 17, 14, 17, '#baa78f');
      pb.rect(5, anchorY - 17, 3, 16, '#e6dac6');
      pb.rect(15, anchorY - 17, 2, 16, '#998670');
      pb.rect(4, anchorY - 5, 14, 1, '#8c7965');
      pb.rect(3, anchorY - 19, 16, 3, '#e8dcc9');
      pb.rect(4, anchorY - 20, 14, 2, winter ? '#ffffff' : '#f7f0e2');
      pb.outline('#5a4940');
      pb.drawTo(ctx);
      fb[key] = { canvas: c, anchorX, anchorY };
    }

    // Raised stone planter with a continuous rim and soil underneath the flowers.
    {
      const w = 32, h = 24, anchorX = 16, anchorY = 20;
      const { c, ctx } = makeCanvas(w, h);
      const pb = new MiniBuf(w, h);
      drawEllShadow(ctx, anchorX + 1, anchorY, 14, 3, 0.24);
      pb.rect(4, 11, 24, 8, '#948476');
      pb.rect(6, 13, 20, 4, '#af9a86');
      pb.rect(5, 17, 22, 1, '#806e63');
      for (const x of [10, 18, 24]) pb.rect(x, 14, 1, 3, '#8d796a');
      pb.rect(3, 8, 26, 6, '#c7b8a4');
      pb.rect(5, 9, 22, 3, '#635044');
      pb.rect(4, 12, 24, 2, winter ? '#f3f7f9' : '#ded0ba');
      const blooms = winter ? ['#d8e9fa', '#f0aac4', '#fff8f0'] :
        autumn ? ['#e59450', '#df7356', '#f5bd62'] : ['#e788ab', '#f4c974', '#fff1da'];
      for (const [i, x, y] of [[0, 8, 6], [1, 12, 3], [2, 16, 6], [0, 21, 4], [1, 24, 7]]) {
        pb.rect(x, y + 1, 1, 10 - y, '#56724c');
        pb.rect(x - 2, 9, 2, 1, '#87a474');
        pb.rect(x - 1, y, 3, 2, blooms[i]);
        pb.set(x, y, '#fff0ac');
      }
      pb.outline('#5a4940');
      pb.drawTo(ctx);
      fb.stone_planter = { canvas: c, anchorX, anchorY };
    }

    // 5. WALKABLE VINE-DRAPED STONE PATIO ARCHWAY (stone_arch: 94×68, wide walkable center!)
    {
      const w = 94, h = 68;
      const { c, ctx } = makeCanvas(w, h);
      const cx = 47;
      drawEllShadow(ctx, 14, 61, 10, 4, 0.25);
      drawEllShadow(ctx, 80, 61, 10, 4, 0.25);
      const pb = new MiniBuf(w, h);
      // Left & Right carved warm sandstone arch pillars (open 52px center x: 21..72!)
      for (const px of [8, 74]) {
        for (let y = 34; y <= 61; y++) {
          const seam = (y - 34) % 6 === 0;
          for (let dx = 0; dx < 12; dx++) {
            let col = dx < 4 ? '#e8dcc9' : (dx > 9 ? '#a18e78' : '#ccbba4');
            if (seam) col = '#85725f';
            pb.set(px + dx, y, col);
          }
        }
        pb.rect(px - 2, 58, 16, 4, '#b3a089'); // warm plinth base
        pb.rect(px - 2, 58, 16, 1, '#ded0bc');
        pb.rect(px - 1, 32, 14, 3, '#f2e9da'); // sunlit pillar capital
        pb.rect(px - 1, 34, 14, 1, '#bfa98e');
      }
      // Curved warm sandstone voussoir arch ring spanning overhead (y: 6..38)
      for (let y = 6; y <= 38; y++) {
        for (let x = 8; x <= 86; x++) {
          const dx = x - cx, dy = y - 38;
          const r = Math.hypot(dx, dy * 1.15);
          if (r >= 27 && r <= 39) {
            const ang = Math.atan2(dy, dx);
            const block = Math.floor((ang + Math.PI) * 5.5);
            const seam = Math.abs(((ang + Math.PI) * 5.5) % 1) < 0.12;
            let col = (block % 2 === 0) ? '#dfd2be' : '#ccbba4';
            if (r > 36) col = '#f5ede0';
            if (r < 30) col = '#a6937d';
            if (seam) col = '#84725f';
            pb.set(x, y, col);
          }
        }
      }
      // Lush climbing blossoms / fiery autumn ivy / winter snow draping over stone arch!
      if (winter) {
        for (let x = 22; x <= 72; x++) {
          const nx = (x - cx) / 28;
          const sy = Math.round(7 + nx * nx * 12);
          pb.rect(x, sy, 1, 4, '#ffffff');
          pb.set(x, sy + 4, '#d4eaf7');
        }
      } else {
        const vines = [[15, 38], [21, 24], [30, 14], [43, 9], [58, 11], [69, 19], [77, 32], [79, 44]];
        for (let i = 0; i < vines.length; i++) {
          const [vx, vy] = vines[i];
          if (autumn) {
            pb.ellipse(vx, vy, 5, 4, '#b83c20');
            pb.ellipse(vx - 1, vy - 1, 3, 2.5, '#e67e28');
            pb.set(vx, vy, i % 2 === 0 ? '#f0be42' : '#d64b2e');
            pb.set(vx + 2, vy + 1, i % 3 === 0 ? '#ffe066' : '#c93824');
          } else if (spring) {
            pb.ellipse(vx, vy, 5, 4, '#4eb342');
            pb.ellipse(vx - 1, vy - 1, 3, 2.5, '#88e35c');
            pb.rect(vx - 1, vy - 1, 2, 2, i % 3 === 0 ? '#ff7eb8' : (i % 3 === 1 ? '#ffe859' : '#d194ff'));
            pb.set(vx + 2, vy + 1, '#fff0f7');
          } else {
            pb.ellipse(vx, vy, 5, 4, '#3d8f3b');
            pb.ellipse(vx - 1, vy - 1, 3, 2.5, '#6ec752');
            pb.set(vx, vy, i % 2 === 0 ? '#ff7eb8' : '#ffe45e');
            pb.set(vx + 2, vy + 1, i % 3 === 0 ? '#ffffff' : '#ff99cc');
          }
        }
      }
      pb.outline('#5a4940');
      pb.drawTo(ctx);
      fb.stone_arch = { canvas: c, anchorX: cx, anchorY: 60 };
    }

    // 6. SEAMLESS CONTINUOUS TERRACED PONY TOWN STONE CLIFF WALLS
    //    cliff_ledge_h (96x56), cliff_ledge_diag_l (88x68), cliff_ledge_diag_r (88x68)
    //    Shared baseline anchorY=48, exact pixel-locked joining ends (topY=14, botY=44)
    //    with open joining seams (ZERO dark vertical gaps between consecutive segments!)
    const buildCliff = (w, h, slope, openLeft, openRight) => {
      const { c, ctx } = makeCanvas(w, h);
      const pb = new MiniBuf(w, h);
      const gTop = winter ? '#f0f8ff' : (spring ? '#96de7a' : (autumn ? '#d4aa57' : '#89d464'));
      const gMid = winter ? '#d5e8f7' : (spring ? '#7bc966' : (autumn ? '#c59b49' : '#73bf50'));
      const gRim = winter ? '#9ab7cf' : (spring ? '#4d993e' : (autumn ? '#7a5722' : '#4f8f35'));
      const gFoot = winter ? '#cce0ef' : (spring ? '#62b350' : (autumn ? '#a67b32' : '#5ca340'));
      const xStart = openLeft ? 0 : 4;
      const xEnd = openRight ? (w - 1) : (w - 5);
      const span = Math.max(1, xEnd - xStart);
      for (let x = xStart; x <= xEnd; x++) {
        const f = (x - xStart) / span;
        // Natural organic end taper:
        // - Joining open edge keeps exact baseline (topY=14, botY=44, 30px rock height)
        // - Closed outer cliff ends smoothly taper in height down to a low mossy grassy slope
        //   blending organically into the meadow (ZERO abrupt vertical concrete-slab cutoff!)
        const endFade = (openLeft && f < 0.14) ? (f / 0.14) : ((openRight && f > 0.86) ? ((1 - f) / 0.14) : 1);
        let topDrop = 0, botDrop = 0;
        if (slope < 0) {
          // Left outer cap (f=0 outer grass taper -> f=1 joins cliff_ledge_h cleanly!)
          const t = 1 - f;
          topDrop = Math.round(Math.pow(t, 1.45) * 32);
          botDrop = Math.round(Math.pow(t, 1.2) * 8);
        } else if (slope > 0) {
          // Right outer cap (f=0 joins cliff_ledge_h cleanly -> f=1 outer grass taper!)
          topDrop = Math.round(Math.pow(f, 1.45) * 32);
          botDrop = Math.round(Math.pow(f, 1.2) * 8);
        }
        const topY = 14 + topDrop + Math.round(Math.sin(x * 0.14) * 1.5 * endFade);
        const botY = Math.max(topY + 3, 44 + botDrop + Math.round(Math.sin(x * 0.19 + 2) * 1.3 * endFade));
        // Overhanging grassy turf lip at top of terrace (blends softly into green slope at outer ends!)
        const lipWave = Math.round(Math.sin(x * 0.35) * 1.3 * endFade);
        const rockFaceH = botY - topY;
        const turfDepth = rockFaceH < 10 ? Math.max(2, Math.floor(rockFaceH * 0.45)) : 4;
        for (let y = topY - turfDepth; y <= topY + 4; y++) {
          if (y < topY + 2 + lipWave && y <= botY) {
            pb.set(x, y, y < topY ? gTop : (y < topY + 1 + lipWave ? gMid : gRim));
          }
        }
        // Striated vertical Pony Town rock cliff face below turf lip!
        const colIdx = Math.floor(x / 11);
        const isCrevice = ((x % 11 === 0) && (!openLeft || x > 2) && (!openRight || x < w - 3)) || (x % 23 === 4);
        const facet = hash2(colIdx, 7, 733);
        for (let y = topY + 3; y <= botY; y++) {
          const relY = (y - topY) / Math.max(1, botY - topY);
          const strata = ((y - botDrop + colIdx * 3) % 9 === 0);
          let col;
          if (y < topY + 6) col = '#535761';
          else if (isCrevice || strata) col = '#585c66';
          else if (relY > 0.84) col = '#636773';
          else if (facet > 0.62) col = '#999da8';
          else if (facet < 0.30) col = '#757985';
          else col = '#868a96';
          pb.set(x, y, col);
        }
        // Soft grass & pebble skirt right along foot of cliff
        if (x % 6 < 3) pb.set(x, botY + 1, gFoot);
        if (spring && x % 17 === 4 && rockFaceH > 12) { pb.set(x, topY - 2, '#ffb8dc'); pb.set(x + 1, topY - 2, '#ffe4f2'); }
        else if (autumn && x % 15 === 3 && rockFaceH > 12) { pb.rect(x, topY - 2, 2, 1, (x % 30 < 15) ? '#d64b2e' : '#f0be42'); }
      }
      // Crisp outline ONLY along top, bottom, and closed outer cliff caps (NEVER on open joining seams!)
      const outlineCoords = [];
      const g = pb.grid;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (g[y * w + x]) continue;
          // Skip left/right boundary columns on open joining seams so consecutive cliff segments fuse invisibly!
          if (openLeft && x === 0) continue;
          if (openRight && x === w - 1) continue;
          const hasUp = y > 0 && g[(y - 1) * w + x];
          const hasDn = y < h - 1 && g[(y + 1) * w + x];
          const hasLt = x > 0 && g[y * w + x - 1];
          const hasRt = x < w - 1 && g[y * w + x + 1];
          if (hasUp || hasDn || hasLt || hasRt) outlineCoords.push([x, y]);
        }
      }
      for (let i = 0; i < outlineCoords.length; i++) {
        pb.set(outlineCoords[i][0], outlineCoords[i][1], '#3b3e47');
      }
      pb.drawTo(ctx);
      return { canvas: c, anchorX: w >> 1, anchorY: 48 };
    };
    fb.cliff_ledge_h = buildCliff(96, 56, 0, true, true);
    fb.cliff_ledge_diag_l = buildCliff(88, 68, -1, false, true);
    fb.cliff_ledge_diag_r = buildCliff(88, 68, 1, true, false);

    // 7. WARM CEDAR SPLIT-RAIL WOODEN FENCES (wood_fence_h: 60×26, wood_fence_v: 16×48)
    {
      const { c, ctx } = makeCanvas(60, 26);
      drawEllShadow(ctx, 30, 22, 27, 2.5, 0.20);
      const pb = new MiniBuf(60, 26);
      // Twin rustic horizontal cedar rails
      pb.rect(5, 9, 50, 3, '#b57b47'); pb.rect(5, 9, 50, 1, '#d9a46c');
      pb.rect(5, 16, 50, 3, '#9c6638'); pb.rect(5, 16, 50, 1, '#bf8550');
      // 3 sturdy fence posts
      for (const px of [4, 28, 52]) {
        pb.rect(px, 6, 5, 16, '#8f5a30');
        pb.rect(px + 1, 6, 2, 16, '#bd834d');
        if (winter) pb.rect(px, 4, 5, 2, '#ffffff');
      }
      if (winter) pb.rect(9, 8, 42, 1, '#f2f9ff');
      else if (spring) { pb.rect(16, 9, 2, 1, '#ffb8dc'); pb.set(42, 9, '#ffe4f2'); }
      else if (autumn) { pb.rect(16, 9, 2, 2, '#d64b2e'); pb.rect(41, 9, 2, 1, '#f0be42'); }
      pb.outline('#3d2212');
      pb.drawTo(ctx);
      fb.wood_fence_h = { canvas: c, anchorX: 30, anchorY: 22 };
    }
    {
      const { c, ctx } = makeCanvas(16, 48);
      drawEllShadow(ctx, 8, 43, 5, 3, 0.20);
      const pb = new MiniBuf(16, 48);
      pb.rect(6, 5, 5, 14, '#8f5a30'); pb.rect(7, 5, 2, 14, '#bd834d');
      pb.rect(7, 14, 3, 22, '#ab703e'); pb.rect(8, 14, 1, 22, '#d49a62');
      pb.rect(5, 30, 6, 14, '#8f5a30'); pb.rect(6, 30, 2, 14, '#bd834d');
      if (winter) { pb.rect(6, 3, 5, 2, '#ffffff'); pb.rect(5, 28, 6, 2, '#ffffff'); }
      pb.outline('#3d2212');
      pb.drawTo(ctx);
      fb.wood_fence_v = { canvas: c, anchorX: 8, anchorY: 43 };
    }

    // Fallback Horizontal White Picket Fence (64×28) in case ponyville-buildings.js isn't loaded
    {
      const { c, ctx } = makeCanvas(64, 28);
      drawEllShadow(ctx, 32, 24, 28, 3, 0.18);
      const pb = new MiniBuf(64, 28);
      pb.rect(4, 10, 56, 3, '#dce6f0'); pb.rect(4, 18, 56, 3, '#cad7e6');
      for (let px = 5; px <= 55; px += 8) {
        pb.rect(px, 6, 4, 17, '#ffffff'); pb.rect(px + 3, 7, 1, 16, '#c6d3e3');
      }
      pb.outline('#5a687a');
      pb.drawTo(ctx);
      fb.picket_fence_h = { canvas: c, anchorX: 32, anchorY: 24 };
    }

    // 8. WOODEN PRODUCE / SUPPLY CRATE (wood_crate: 32×30)
    {
      const { c, ctx } = makeCanvas(32, 30);
      drawEllShadow(ctx, 16, 26, 13, 4, 0.24);
      const pb = new MiniBuf(32, 30);
      pb.rect(5, 7, 22, 19, '#b57b45');
      pb.rect(5, 7, 22, 4, '#d9a46c'); // sunlit top lid
      pb.rect(6, 11, 20, 14, '#9c6434');
      // Diagonal cross-brace & rim framing
      pb.line(7, 12, 24, 23, '#c78c54', 2);
      pb.rect(5, 11, 22, 2, '#c78c54'); pb.rect(5, 24, 22, 2, '#7d4d24');
      pb.rect(5, 11, 2, 15, '#c78c54'); pb.rect(25, 11, 2, 15, '#8a552a');
      // Colorful seasonal harvest produce peeking on top!
      if (autumn) {
        // Plump mini harvest pumpkin + red apple + golden pear!
        pb.ellipse(13, 8, 3.5, 2.5, '#e87420'); pb.set(13, 5, '#597d32'); pb.set(12, 7, '#ffb84d');
        pb.ellipse(20, 8, 2.5, 2, '#d6323d'); pb.ellipse(23, 9, 2, 1.5, '#f0be42');
      } else {
        pb.ellipse(12, 8, 2.5, 2, '#e63946'); pb.ellipse(18, 8, 2.5, 2, '#73c74c'); pb.ellipse(22, 9, 2, 1.5, '#ff9f1c');
      }
      if (winter) pb.rect(6, 6, 20, 2, '#ffffff');
      else if (spring) pb.set(15, 7, '#ffb8dc');
      pb.outline('#3d2212');
      pb.drawTo(ctx);
      fb.wood_crate = { canvas: c, anchorX: 16, anchorY: 26 };
    }

    // 9. COZY WOODEN PICNIC TABLE WITH ATTACHED BENCHES (picnic_table: 60×38)
    {
      const { c, ctx } = makeCanvas(60, 38);
      drawEllShadow(ctx, 30, 33, 26, 5, 0.24);
      const pb = new MiniBuf(60, 38);
      // Far bench plank
      pb.rect(8, 10, 44, 4, '#a66b3c'); pb.rect(8, 10, 44, 1, '#cc915c');
      // A-frame wooden legs
      pb.line(15, 15, 10, 33, '#6e4020', 3); pb.line(45, 15, 50, 33, '#6e4020', 3);
      pb.line(20, 15, 24, 33, '#6e4020', 2); pb.line(40, 15, 36, 33, '#6e4020', 2);
      // Wide slatted tabletop
      pb.rect(6, 15, 48, 9, '#bd814c');
      pb.rect(6, 15, 48, 1, '#e0ab75');
      pb.rect(6, 19, 48, 1, '#855129');
      pb.rect(6, 23, 48, 2, '#7a4722');
      // Near bench plank
      pb.rect(8, 27, 44, 5, '#b07542'); pb.rect(8, 27, 44, 1, '#d69d67'); pb.rect(8, 31, 44, 1, '#6e4020');
      // Little ceramic teapot + red berry basket on table!
      pb.rect(25, 12, 6, 5, '#fff5f8'); pb.rect(26, 11, 4, 2, '#ff7eb8');
      if (winter) { pb.rect(7, 14, 18, 2, '#ffffff'); pb.rect(35, 14, 18, 2, '#ffffff'); }
      else if (spring) { pb.rect(14, 16, 2, 1, '#ffb8dc'); pb.set(44, 17, '#ffe4f2'); }
      else if (autumn) { pb.rect(13, 16, 2, 2, '#d64b2e'); pb.rect(42, 16, 2, 2, '#f0be42'); }
      pb.outline('#3b2112');
      pb.drawTo(ctx);
      fb.picnic_table = { canvas: c, anchorX: 30, anchorY: 33, sortOffset: -20 };
    }

    // 9B. OFFICIAL PONY TOWN HORIZONTAL RED-CHECKERED CLOTH PICNIC TABLE (picnic_table_cloth: 66×54)
    {
      const w = 66, h = 54;
      const { c, ctx } = makeCanvas(w, h);
      drawEllShadow(ctx, 33, 12, 23, 4, 0.20);
      drawEllShadow(ctx, 33, 36, 27, 6, 0.24);
      drawEllShadow(ctx, 33, 48, 23, 4, 0.22);
      const pb = new MiniBuf(w, h);

      // Far (North) horizontal redwood bench
      pb.rect(13, 12, 3, 2, '#693a24'); pb.rect(50, 12, 3, 2, '#693a24');
      pb.rect(10, 5, 46, 7, '#b5714c');
      pb.rect(10, 5, 46, 1, '#de9e76');
      pb.rect(10, 8, 46, 1, '#854b30');
      pb.rect(10, 11, 46, 1, '#754129');

      // Sturdy wooden table legs + horizontal slatted tabletop beneath cloth
      pb.rect(11, 34, 4, 5, '#693a24'); pb.rect(51, 34, 4, 5, '#693a24');
      pb.rect(6, 15, 54, 20, '#ba744e');
      pb.rect(6, 15, 54, 1, '#e0a077');
      pb.rect(6, 33, 54, 2, '#7d462e');

      // Diagonal red-and-white gingham tablecloth + overhanging front diamond point!
      for (let y = 15; y <= 39; y++) {
        for (let x = 7; x <= 58; x++) {
          if (y > 34) {
            const halfPoint = (39 - y) * 3 + 2;
            if (Math.abs(x - 33) > halfPoint) continue;
          }
          const u = Math.floor((x + y) / 6);
          const v = Math.floor((x - y + 120) / 6);
          const uE = (u & 1) === 0, vE = (v & 1) === 0;
          const shaded = y >= 33;
          let col;
          if (uE && vE) col = shaded ? '#b02738' : '#d9384a';
          else if (uE !== vE) col = shaded ? '#cf6977' : '#f58c99';
          else col = shaded ? '#e3d5d5' : '#fff8f6';
          pb.set(x, y, col);
        }
      }

      // Cozy wooden cider mug (left), golden tart (right) & tiny glowing iron lantern (center)!
      pb.rect(16, 25, 6, 6, '#965c34'); pb.rect(17, 25, 4, 2, '#ffe885'); pb.rect(16, 28, 6, 1, '#63391e');
      pb.ellipse(39, 25, 3, 2.5, '#e87a38'); pb.ellipse(39, 24, 2, 1.5, '#ffd166');
      // Tiny wrought-iron tabletop lantern
      pb.rect(28, 17, 5, 2, '#362f3b');
      pb.rect(29, 19, 3, 4, '#ffcf5c');
      pb.set(30, 20, '#ffffff');
      pb.rect(28, 23, 5, 2, '#362f3b');

      // Near (South) horizontal redwood bench
      pb.rect(13, 48, 3, 2, '#693a24'); pb.rect(50, 48, 3, 2, '#693a24');
      pb.rect(10, 41, 46, 7, '#bd7852');
      pb.rect(10, 41, 46, 1, '#e3a57d');
      pb.rect(10, 44, 46, 1, '#8a5033');
      pb.rect(10, 47, 46, 1, '#754129');

      if (winter) {
        pb.rect(11, 4, 14, 2, '#ffffff'); pb.rect(41, 4, 14, 2, '#ffffff');
        pb.rect(11, 40, 11, 2, '#ffffff'); pb.rect(44, 40, 11, 2, '#ffffff');
      } else if (spring) {
        pb.rect(16, 6, 2, 1, '#ffb8dc'); pb.set(46, 42, '#ffe4f2');
      } else if (autumn) {
        pb.rect(16, 6, 2, 2, '#f0be42'); pb.rect(46, 42, 2, 2, '#d64b2e');
        pb.ellipse(47, 24, 3.5, 2.5, '#e87420'); pb.set(47, 21, '#577d32');
      }
      pb.outline('#3d2118');
      pb.drawTo(ctx);
      fb.picnic_table_cloth = {
        canvas: c, anchorX: 33, anchorY: 48, sortOffset: -36,
        glowPoints: [{ x: 30, y: 21, r: 46 }]
      };
    }

    // 9C. OFFICIAL PONY TOWN VERTICAL PICNIC TABLES (picnic_table_v & picnic_table_v_cloth: 64×64)
    const buildPicnicTableV = (withCloth) => {
      const w = 64, h = 64;
      const { c, ctx } = makeCanvas(w, h);
      drawEllShadow(ctx, 10, 52, 6, 4, 0.22);
      drawEllShadow(ctx, 54, 52, 6, 4, 0.22);
      drawEllShadow(ctx, 32, 55, 14, 5, 0.25);
      const pb = new MiniBuf(w, h);

      // Left & Right vertical redwood benches flanking the vertical table!
      for (const bx of [5, 49]) {
        pb.rect(bx + 2, 51, 6, 3, '#663822'); // front leg
        pb.rect(bx, 14, 10, 38, '#bd7750');
        pb.rect(bx, 14, 10, 2, '#e3a57d');   // sunlit top lip
        pb.rect(bx + 5, 15, 1, 35, '#854b30'); // vertical plank seam
        pb.rect(bx + 1, 15, 3, 33, '#c7815a');
        pb.rect(bx, 49, 10, 3, '#7d462e');   // shaded front thickness
        if (winter) { pb.rect(bx + 1, 13, 8, 2, '#ffffff'); }
      }

      // Center vertical wooden plank picnic table (4 crisp vertical cedar planks!)
      pb.rect(21, 50, 4, 6, '#663822');
      pb.rect(39, 50, 4, 6, '#663822');
      pb.rect(25, 51, 14, 3, '#542e1b'); // recessed table shadow apron
      pb.rect(19, 8, 26, 42, '#ba744e');
      pb.rect(19, 8, 26, 2, '#e3a57d');
      for (const sx of [25, 31, 38]) pb.rect(sx, 9, 1, 38, '#854b30');
      for (const nx of [22, 28, 34, 41]) {
        pb.set(nx, 11, '#5c321e');
        pb.set(nx, 44, '#5c321e');
      }
      pb.rect(19, 47, 26, 3, '#7d462e'); // front wooden lip

      let glowPoints = null;
      if (withCloth) {
        // Embroidered cream-ivory vertical tablecloth with coral stitched border + plates & golden cider mugs!
        for (let y = 10; y <= 49; y++) {
          for (let x = 18; x <= 45; x++) {
            if (y > 44) {
              const halfPt = (49 - y) * 3 + 1;
              if (Math.abs(x - 32) > halfPt) continue;
            }
            const isFront = y >= 43;
            const isEdge = x === 18 || x === 45 || y === 44;
            let col = isFront ? '#ded2c8' : (x > 42 ? '#ebe0d6' : '#f7efe6');
            // Embroidered coral-rose diamond border stitches!
            if ((y === 42 || y === 12) && ((x & 3) === 0)) col = '#e06a5c';
            if ((x === 20 || x === 43) && y > 12 && y < 43 && ((y & 3) === 0)) col = '#e06a5c';
            if (isEdge && !isFront) col = '#e6d8cc';
            pb.set(x, y, col);
          }
        }
        // Three crisp porcelain plates + two frothy golden cider mugs
        for (const [px, py] of [[24, 24], [32, 29], [39, 24]]) {
          pb.ellipse(px, py, 3.5, 2.5, '#cbd4e0');
          pb.ellipse(px, py - 0.5, 2.5, 1.5, '#ffffff');
        }
        for (const [mx, my] of [[29, 15], [38, 17]]) {
          pb.rect(mx, my, 5, 5, '#e8a82e');
          pb.rect(mx + 1, my, 3, 2, '#fff5b8');
          pb.set(mx + 5, my + 2, '#b87a1c');
        }
      } else {
        // Wooden tabletop: folded cream picnic napkin + golden tart + glowing iron lantern + bench lantern!
        for (let dy = -4; dy <= 4; dy++) {
          const hw = 5 - Math.abs(dy);
          pb.rect(28 - hw, 18 + dy, hw * 2 + 1, 1, '#f5e6d3');
        }
        pb.ellipse(28, 17, 3, 2, '#e8963c');
        pb.ellipse(28, 16, 2, 1, '#ffd970');
        // Warm glowing lantern on table
        pb.rect(32, 23, 5, 2, '#362f3b');
        pb.rect(33, 25, 3, 4, '#ffcf5c');
        pb.set(34, 26, '#ffffff');
        pb.rect(32, 29, 5, 2, '#362f3b');
        // Second tiny iron lantern perched on the right bench!
        pb.rect(51, 25, 5, 2, '#362f3b');
        pb.rect(52, 27, 3, 4, '#ffcf5c');
        pb.set(53, 28, '#ffffff');
        pb.rect(51, 31, 5, 2, '#362f3b');
        glowPoints = [{ x: 34, y: 27, r: 44 }, { x: 53, y: 29, r: 28 }];
      }

      if (winter && !withCloth) {
        pb.rect(20, 7, 24, 2, '#ffffff');
      }
      pb.outline('#3d2118');
      pb.drawTo(ctx);
      return glowPoints
        ? { canvas: c, anchorX: 32, anchorY: 58, sortOffset: -44, glowPoints }
        : { canvas: c, anchorX: 32, anchorY: 58, sortOffset: -44 };
    };
    fb.picnic_table_v = buildPicnicTableV(false);
    fb.picnic_table_v_cloth = buildPicnicTableV(true);

    // 9D. OFFICIAL PONY TOWN VERTICAL REDWOOD BENCHES (bench_v_left facing East, bench_v_right facing West: 26×58)
    const buildBenchV = (facingRight) => {
      const w = 26, h = 58;
      const { c, ctx } = makeCanvas(w, h);
      drawEllShadow(ctx, 13, 32, 9, 22, 0.23);
      const pb = new MiniBuf(w, h);

      // Sturdy dark bottom wooden legs
      pb.rect(6, 48, 3, 5, '#6b3d2b');
      pb.rect(17, 48, 3, 5, '#6b3d2b');

      if (facingRight) {
        // Backrest along WEST (left), seat extending EAST (right)
        pb.rect(4, 6, 6, 42, '#ab694d');
        pb.rect(4, 6, 2, 42, '#cc8768');
        pb.rect(7, 7, 1, 40, '#7a4430');
        pb.rect(8, 7, 2, 40, '#9e5e44');
        // Flat vertical seat plank facing East
        pb.rect(10, 10, 11, 38, '#b57154');
        pb.rect(10, 10, 11, 2, '#d69272');
        pb.rect(15, 11, 1, 36, '#7d4732');
        pb.rect(19, 10, 2, 38, '#8c5138');
        pb.rect(10, 46, 11, 2, '#7d4732');
        // North & South sculpted armrests & corner posts
        pb.rect(4, 5, 7, 4, '#6b3d2b'); pb.rect(5, 6, 4, 2, '#8c543d');
        pb.rect(5, 9, 16, 2, '#8c543d');
        pb.rect(4, 44, 7, 4, '#6b3d2b'); pb.rect(5, 45, 4, 2, '#8c543d');
        pb.rect(5, 44, 16, 3, '#7a4531');
        // Wood grain & cast-iron rivets
        pb.rect(12, 20, 1, 6, '#96593f'); pb.rect(17, 30, 1, 6, '#96593f');
        pb.set(6, 12, '#38292e'); pb.set(6, 42, '#38292e');
        if (winter) { pb.rect(4, 4, 7, 2, '#ffffff'); pb.rect(10, 8, 10, 2, '#e8f5ff'); }
      } else {
        // Backrest along EAST (right), seat extending WEST (left)
        pb.rect(16, 6, 6, 42, '#ab694d');
        pb.rect(16, 6, 2, 42, '#cc8768');
        pb.rect(19, 7, 1, 40, '#7a4430');
        pb.rect(20, 7, 2, 40, '#8c5138');
        // Flat vertical seat plank facing West
        pb.rect(5, 10, 11, 38, '#b57154');
        pb.rect(5, 10, 11, 2, '#d69272');
        pb.rect(10, 11, 1, 36, '#7d4732');
        pb.rect(5, 10, 2, 38, '#c7815e');
        pb.rect(5, 46, 11, 2, '#7d4732');
        // North & South sculpted armrests & corner posts
        pb.rect(15, 5, 7, 4, '#6b3d2b'); pb.rect(16, 6, 4, 2, '#8c543d');
        pb.rect(5, 9, 16, 2, '#8c543d');
        pb.rect(15, 44, 7, 4, '#6b3d2b'); pb.rect(16, 45, 4, 2, '#8c543d');
        pb.rect(5, 44, 16, 3, '#7a4531');
        // Wood grain & cast-iron rivets
        pb.rect(8, 22, 1, 6, '#96593f'); pb.rect(13, 31, 1, 6, '#96593f');
        pb.set(19, 12, '#38292e'); pb.set(19, 42, '#38292e');
        if (winter) { pb.rect(15, 4, 7, 2, '#ffffff'); pb.rect(6, 8, 10, 2, '#e8f5ff'); }
      }

      pb.outline('#3d2219');
      pb.drawTo(ctx);
      return { canvas: c, anchorX: 13, anchorY: 52, sortOffset: -44 };
    };
    fb.bench_v_left = buildBenchV(true);
    fb.bench_v_right = buildBenchV(false);

    // 10. SUNNY MEADOW CHECKERED PICNIC BLANKET (picnic_blanket_park: 58×38, flat!)
    {
      const { c, ctx } = makeCanvas(58, 38);
      const pb = new MiniBuf(58, 38);
      for (let y = 5; y < 33; y++) {
        for (let x = 5; x < 53; x++) {
          const chk = (((x - 5) >> 2) + ((y - 5) >> 2)) % 2 === 0;
          pb.set(x, y, chk ? '#66c2f0' : '#fffdf5');
        }
      }
      // Fringe along left & right edges
      for (let y = 6; y < 32; y += 3) { pb.rect(3, y, 2, 1, '#fff5d6'); pb.rect(53, y, 2, 1, '#fff5d6'); }
      // Cute woven picnic basket & apple tart!
      pb.rect(22, 10, 14, 10, '#c4864b'); pb.rect(23, 11, 12, 8, '#deb078');
      pb.rect(25, 8, 8, 2, '#7a4922'); // handle
      pb.ellipse(39, 23, 4.5, 3, '#fff7e0'); pb.ellipse(39, 22, 3, 2, '#e6495c');
      pb.outline('#3b5570');
      pb.drawTo(ctx);
      fb.picnic_blanket_park = { canvas: c, anchorX: 29, anchorY: 20, flat: true };
    }

    // 11. RAISED TIMBER GARDEN BED (garden_bed: 54×32)
    {
      const { c, ctx } = makeCanvas(54, 32);
      drawEllShadow(ctx, 27, 28, 24, 4, 0.22);
      const pb = new MiniBuf(54, 32);
      // Timber raised bed box
      pb.rect(4, 12, 46, 16, '#8c562c');
      pb.rect(5, 13, 44, 11, '#6e472b'); // rich garden soil
      pb.rect(4, 24, 46, 4, '#754421');
      pb.rect(4, 12, 46, 2, '#bd834d');
      // Lush leafy veggies, golden pumpkins & seasonal flowers!
      const spots = [[12, 17], [22, 16], [32, 17], [42, 16], [17, 21], [28, 21], [38, 21]];
      for (let i = 0; i < spots.length; i++) {
        const [gx, gy] = spots[i];
        const lDark = winter ? '#729c94' : (autumn ? '#7d6328' : (spring ? '#4bb846' : '#3d993d'));
        const lHi   = winter ? '#e6f5ff' : (autumn ? '#b58d38' : (spring ? '#8ee862' : '#73d455'));
        pb.ellipse(gx, gy, 4.5, 3, lDark);
        pb.ellipse(gx - 1, gy - 1, 2.5, 2, lHi);
        if (autumn) {
          // Plump orange harvest pumpkins & golden squash!
          pb.ellipse(gx, gy - 1, 3, 2.5, i % 2 === 0 ? '#e87420' : '#f0a630');
          pb.set(gx - 1, gy - 2, '#ffd478');
          pb.set(gx, gy - 4, '#597d32');
        } else if (spring) {
          pb.rect(gx - 1, gy - 3, 2, 3, i % 3 === 0 ? '#ff78b8' : (i % 3 === 1 ? '#ffe84d' : '#c78cff'));
        } else if (!winter) {
          pb.rect(gx - 1, gy - 2, 2, 2, i % 3 === 0 ? '#ff9f1c' : (i % 3 === 1 ? '#ff7eb8' : '#ffe459'));
        }
      }
      pb.outline('#382012');
      pb.drawTo(ctx);
      fb.garden_bed = { canvas: c, anchorX: 27, anchorY: 27 };
    }

    // 12. MOSSY MEADOW ROCK CLUSTER (rock_cluster: 36×26)
    {
      const { c, ctx } = makeCanvas(36, 26);
      drawEllShadow(ctx, 18, 22, 14, 4, 0.22);
      const pb = new MiniBuf(36, 26);
      // Main rounded boulder
      pb.ellipse(15, 16, 10, 7, '#878b96');
      pb.ellipse(13, 13, 7, 4.5, '#adb1bd');
      pb.ellipse(11, 11, 4, 2.5, winter ? '#ffffff' : '#ced2de');
      // Companion stone
      pb.ellipse(25, 19, 6, 4.5, '#737782');
      pb.ellipse(24, 17, 4, 2.5, '#9ea2ad');
      // Seasonal moss, petals, fallen leaves or snow cap
      const mossC = winter ? '#e8f5ff' : (autumn ? '#a67b32' : (spring ? '#5cc248' : '#4ca344'));
      pb.rect(8, 19, 5, 2, mossC);
      pb.rect(20, 21, 5, 2, mossC);
      if (winter) { pb.ellipse(14, 11, 7, 3, '#ffffff'); pb.ellipse(24, 16, 4, 2, '#eef7ff'); }
      else if (spring) { pb.rect(12, 11, 2, 1, '#ffb8dc'); pb.set(24, 17, '#ffe4f2'); }
      else if (autumn) { pb.rect(12, 11, 2, 2, '#d64b2e'); pb.rect(23, 17, 2, 1, '#f0be42'); }
      pb.outline('#3d404a');
      pb.drawTo(ctx);
      fb.rock_cluster = { canvas: c, anchorX: 18, anchorY: 22 };
    }

    // 13. WOODLAND RED & GOLDEN MUSHROOMS (mushroom_cluster: 28×20, flat!)
    {
      const { c, ctx } = makeCanvas(28, 20);
      const pb = new MiniBuf(28, 20);
      const drawShroom = (mx, my, r, cap, spot) => {
        pb.rect(mx - 1, my, 3, 5, '#f2e8d5');
        pb.ellipse(mx, my - 1, r, Math.max(2, r - 1), cap);
        pb.set(mx - 1, my - 2, spot);
        if (r >= 4) pb.set(mx + 2, my - 1, spot);
      };
      drawShroom(9, 13, 4.5, '#e0485a', '#ffffff');
      drawShroom(18, 14, 3.5, '#f0a63a', '#fff5cc');
      drawShroom(14, 9, 3, '#d6456b', '#ffffff');
      pb.outline('#3b2224');
      pb.drawTo(ctx);
      fb.mushroom_cluster = { canvas: c, anchorX: 14, anchorY: 16, flat: true };
    }

    // 14. FLOATING POND LILY PADS WITH WATER-LILY BLOSSOM (lily_pad: 26×18, 4-Frame Gentle Bob & Water Shimmer!)
    {
      const padA = winter ? '#538a7c' : (autumn ? '#787d36' : (spring ? '#4bb84e' : '#3ea34c'));
      const padB = winter ? '#7bb5a5' : (autumn ? '#a69e42' : (spring ? '#82e362' : '#65c95b'));
      const padC = winter ? '#4c8073' : (autumn ? '#666b2d' : (spring ? '#3fa644' : '#359143'));
      const padD = winter ? '#6fa899' : (autumn ? '#948d3a' : (spring ? '#70d455' : '#5bbd55'));
      const padOut = autumn ? '#42471f' : '#1c5942';
      const frames = [];

      for (let f = 0; f < 4; f++) {
        const { c, ctx } = makeCanvas(26, 18);
        const dy1 = (f === 1) ? 1 : 0;
        const dy2 = (f === 2) ? 1 : 0;

        // Delicate cyan/white water ripple shimmer hugging the floating pad rim!
        ctx.fillStyle = 'rgba(138, 234, 255, 0.72)';
        if (f === 0 || f === 1) {
          ctx.fillRect(3, 14 + dy1, 5, 1);
          ctx.fillRect(17, 15 + dy2, 5, 1);
          ctx.fillStyle = 'rgba(240, 252, 255, 0.88)';
          ctx.fillRect(5, 15 + dy1, 3, 1);
        } else {
          ctx.fillRect(2, 13 + dy1, 4, 1);
          ctx.fillRect(10, 15 + dy1, 5, 1);
          ctx.fillRect(20, 14 + dy2, 4, 1);
          ctx.fillStyle = 'rgba(240, 252, 255, 0.88)';
          ctx.fillRect(11, 15 + dy1, 2, 1);
          ctx.fillRect(21, 13 + dy2, 2, 1);
        }

        const pb = new MiniBuf(26, 18);
        pb.ellipse(10, 9 + dy1, 6.5, 4, padA);
        pb.ellipse(9, 8 + dy1, 4.5, 2.5, padB);
        pb.set(15, 9 + dy1, null); pb.set(16, 9 + dy1, null); // classic lily pad V-notch!
        pb.ellipse(19, 11 + dy2, 4.5, 3, padC);
        pb.ellipse(18, 10 + dy2, 3, 1.8, padD);
        // Delicate lotus blossom (or fallen autumn leaf on lily pad!)
        if (autumn) {
          pb.rect(8, 7 + dy1, 3, 2, '#f0be42'); pb.set(10, 8 + dy1, '#d64b2e');
        } else {
          pb.rect(8, 6 + dy1, 4, 2, spring ? '#ff70b4' : '#ff85c0');
          pb.rect(9, 5 + dy1, 2, 3, spring ? '#ffd4eb' : '#ffb8dc');
          pb.set(9, 6 + dy1, '#ffe866');
        }
        pb.outline(padOut);
        pb.drawTo(ctx);
        frames.push(c);
      }

      fb.lily_pad = { canvas: frames[0], frames, fps: 3, desync: true, anchorX: 13, anchorY: 10, flat: true };
    }

    // 15. MOSSY RINGED OAK TREE STUMP (stump_seat: 28×24)
    {
      const { c, ctx } = makeCanvas(28, 24);
      drawEllShadow(ctx, 14, 20, 11, 3.5, 0.24);
      const pb = new MiniBuf(28, 24);
      for (let y = 9; y <= 20; y++) {
        const hw = 7 + (y > 16 ? y - 16 : 0);
        for (let x = 14 - hw; x <= 14 + hw; x++) {
          pb.set(x, y, x < 12 ? '#96633b' : (x > 16 ? '#5c371c' : '#7a4d2b'));
        }
      }
      pb.ellipse(14, 9, 7.5, 3.5, '#e8c996');
      pb.ellipse(14, 9, 4.5, 2, '#cfa56b');
      pb.ellipse(14, 9, 2, 1, '#a67a44');
      pb.rect(6, 18, 4, 2, winter ? '#e6f5ff' : (autumn ? '#a67b32' : (spring ? '#62cc50' : '#4fa344')));
      if (winter) pb.ellipse(14, 8, 6, 2.5, '#ffffff');
      else if (spring) pb.rect(11, 8, 2, 1, '#ffb8dc');
      else if (autumn) { pb.rect(10, 8, 2, 2, '#d64b2e'); pb.set(16, 9, '#f0be42'); }
      pb.outline('#361f10');
      pb.drawTo(ctx);
      fb.stump_seat = { canvas: c, anchorX: 14, anchorY: 20, sortOffset: -10 };
    }

    // 16. ORGANIC WILD WOODLAND BERRY / BLOSSOM / AUTUMN BUSH (bush_berry: 36×28)
    {
      const { c, ctx } = makeCanvas(36, 28);
      drawEllShadow(ctx, 18, 23, 14, 4, 0.24);
      const pb = new MiniBuf(36, 28);
      const puffs = [[11, 16, 8, 7], [25, 16, 8, 7], [18, 12, 10, 8], [18, 18, 11, 6]];
      for (let y = 3; y <= 24; y++) {
        for (let x = 3; x <= 33; x++) {
          let hit = false;
          for (const [px, py, rx, ry] of puffs) {
            if (((x - px) / rx) ** 2 + ((y - py) / ry) ** 2 <= 1.0) { hit = true; break; }
          }
          if (!hit) continue;
          const n = hash2(x >> 1, y >> 1, 577);
          const relY = (y - 4) / 20;
          let col;
          if (winter && relY < 0.42 + (n - 0.5) * 0.14) col = relY < 0.22 ? '#ffffff' : '#d6eaf8';
          else if (winter) col = relY > 0.72 ? '#234a40' : '#3a705e';
          else if (spring) {
            if (relY < 0.30) col = n > 0.4 ? '#a6f26b' : '#82db54';
            else if (relY < 0.62) col = n > 0.45 ? '#58bf46' : '#44a33b';
            else col = '#2d752d';
          } else if (autumn) {
            if (relY < 0.30) col = n > 0.4 ? '#f2ba42' : '#e68c2e';
            else if (relY < 0.62) col = n > 0.45 ? '#cf5b24' : '#b3421e';
            else col = '#752516';
          } else if (relY < 0.30) col = n > 0.4 ? '#7fd656' : '#63bf47';
          else if (relY < 0.62) col = n > 0.45 ? '#469e3d' : '#378234';
          else col = '#26612b';
          pb.set(x, y, col);
        }
      }
      // Bright woodland berries / spring cherry-blossoms / autumn crimson hips!
      const dots = spring
        ? [[11, 14, '#ff78b8'], [19, 10, '#fff0f7'], [24, 15, '#ffe84d'], [15, 18, '#ff99cc'], [22, 19, '#d499ff'], [14, 11, '#ffb8dc']]
        : (autumn
          ? [[11, 14, '#e63946'], [19, 10, '#ffe059'], [24, 15, '#d62828'], [15, 18, '#f0be42'], [22, 19, '#e63946']]
          : [[11, 14, '#ff6685'], [19, 10, '#ffe45e'], [24, 15, '#ff7eb8'], [15, 18, '#ff6685'], [22, 19, '#9ae0ff']]);
      for (const [bx, by, col] of dots) {
        pb.rect(bx, by, 2, 2, winter ? '#e63946' : col);
      }
      pb.outline(winter ? '#24474a' : (autumn ? '#42160e' : '#183d1d'));
      pb.drawTo(ctx);
      fb.bush_berry = { canvas: c, anchorX: 18, anchorY: 23 };
    }

    return fb;
  }

  return {
    makeFallbackSprites
  };
})();
