const PonyvilleSpriteTools = (function () {
  'use strict';

  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  function normalizeSeason(s) {
    if (s === true || s === 'winter') return 'winter';
    if (s === 'spring') return 'spring';
    if (s === 'autumn' || s === 'fall') return 'autumn';
    return 'summer';
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

  function hash2(x, y, seed) {
    let n = (x * 374761393 + y * 668265263 + (seed || 0) * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  const _rgbCache = Object.create(null);
  function parseHex(hex) {
    let v = _rgbCache[hex];
    if (v) return v;
    let s = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    const n = parseInt(s, 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    _rgbCache[hex] = v;
    return v;
  }

  class PixelBuf {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.grid = new Array(w * h).fill(null);
    }
    set(x, y, col) {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      this.grid[y * this.w + x] = col;
    }
    get(x, y) {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
      return this.grid[y * this.w + x];
    }
    rect(x, y, w, h, col) {
      const x0 = Math.round(x), y0 = Math.round(y);
      const x1 = x0 + Math.round(w), y1 = y0 + Math.round(h);
      for (let py = y0; py < y1; py++) {
        for (let px = x0; px < x1; px++) this.set(px, py, col);
      }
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
      const t = thick || 1;
      const off = (t - 1) >> 1;
      for (let i = 0; i <= steps; i++) {
        const px = Math.round(x0 + (x1 - x0) * (i / steps)) - off;
        const py = Math.round(y0 + (y1 - y0) * (i / steps)) - off;
        this.rect(px, py, t, t, col);
      }
    }
    outline(col) {
      const pts = [];
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          if (this.grid[y * this.w + x] !== null) continue;
          if (
            (x > 0 && this.grid[y * this.w + (x - 1)] !== null) ||
            (x + 1 < this.w && this.grid[y * this.w + (x + 1)] !== null) ||
            (y > 0 && this.grid[(y - 1) * this.w + x] !== null) ||
            (y + 1 < this.h && this.grid[(y + 1) * this.w + x] !== null)
          ) {
            pts.push([x, y]);
          }
        }
      }
      for (let i = 0; i < pts.length; i++) {
        this.set(pts[i][0], pts[i][1], col);
      }
    }
    // Optional winter snow cap dusting on top-facing silhouettes
    dustSnow(minY, maxY, depth) {
      const d = depth || 3;
      const yLo = Math.max(1, minY | 0);
      const yHi = Math.min(this.h - 1, maxY | 0);
      for (let x = 1; x < this.w - 1; x++) {
        for (let y = yLo; y < yHi; y++) {
          if (this.get(x, y) !== null && this.get(x, y - 1) === null) {
            const wave = ((x * 5 + (x >> 2)) % 5 === 0) ? 1 : 0;
            const dd = d + wave;
            for (let k = 0; k < dd; k++) {
              if (y + k < yHi && this.get(x, y + k) !== null) {
                this.set(x, y + k, k < dd - 2 ? '#ffffff' : (k < dd - 1 ? '#e8f5ff' : '#c6e0f5'));
              }
            }
            break;
          }
        }
      }
    }
    // Delicate Spring cherry-blossom petals softly resting on roof slopes & eaves
    dustPetals(minY, maxY, seed, stride) {
      const st = stride || 11;
      const sd = seed || 31;
      const yLo = Math.max(2, minY | 0);
      const yHi = Math.min(this.h - 2, maxY | 0);
      const cols = ['#ffb8dc', '#ff94c8', '#ffe4f2', '#ffa6d4'];
      for (let x = 3; x < this.w - 3; x += st) {
        const jx = x + Math.floor((hash2(x, 3, sd) - 0.5) * (st * 0.65));
        if (jx < 2 || jx >= this.w - 2) continue;
        // Find top silhouette hit at jx, then drop a little onto the roof face
        let topY = -1;
        for (let y = yLo; y < yHi; y++) {
          if (this.get(jx, y) !== null && this.get(jx, y - 1) === null) {
            topY = y;
            break;
          }
        }
        if (topY < 0) continue;
        const h1 = hash2(jx, topY, sd + 7);
        if (h1 < 0.36) continue;
        const dy = 1 + Math.floor(hash2(jx, topY, sd + 19) * Math.min(18, Math.max(3, (yHi - topY) * 0.65)));
        const py = topY + dy;
        if (py >= yHi || this.get(jx, py) === null) continue;
        const c1 = cols[Math.floor(h1 * cols.length) % cols.length];
        this.set(jx, py, c1);
        if (this.get(jx + 1, py) !== null) this.set(jx + 1, py, h1 > 0.70 ? '#fff2f8' : c1);
        if (h1 > 0.78 && this.get(jx, py + 1) !== null) this.set(jx, py + 1, '#ff94c8');
      }
    }
    // Crisp Autumn fallen maple leaves scattered gently across roof slopes & eaves
    dustAutumnLeaves(minY, maxY, seed, stride) {
      const st = stride || 10;
      const sd = seed || 53;
      const yLo = Math.max(2, minY | 0);
      const yHi = Math.min(this.h - 2, maxY | 0);
      const cols = ['#d64b2e', '#e67e28', '#f0be42', '#c73a24', '#f29b30'];
      for (let x = 3; x < this.w - 3; x += st) {
        const jx = x + Math.floor((hash2(x, 5, sd) - 0.5) * (st * 0.65));
        if (jx < 2 || jx >= this.w - 2) continue;
        let topY = -1;
        for (let y = yLo; y < yHi; y++) {
          if (this.get(jx, y) !== null && this.get(jx, y - 1) === null) {
            topY = y;
            break;
          }
        }
        if (topY < 0) continue;
        const h1 = hash2(jx, topY, sd + 11);
        if (h1 < 0.28) continue;
        const dy = 1 + Math.floor(hash2(jx, topY, sd + 23) * Math.min(22, Math.max(3, (yHi - topY) * 0.72)));
        const py = topY + dy;
        if (py >= yHi || this.get(jx, py) === null) continue;
        const c1 = cols[Math.floor(h1 * cols.length) % cols.length];
        const c2 = h1 > 0.62 ? '#f7cf52' : '#b8341d';
        this.set(jx, py, c1);
        if (this.get(jx + 1, py) !== null) this.set(jx + 1, py, c1);
        if (this.get(jx + 1, py + 1) !== null) this.set(jx + 1, py + 1, c2);
      }
    }
    toCanvas() {
      const { c, ctx } = makeCanvas(this.w, this.h);
      const img = ctx.createImageData(this.w, this.h);
      const data = img.data;
      const grid = this.grid;
      const len = grid.length;
      for (let i = 0; i < len; i++) {
        const col = grid[i];
        if (!col) continue;
        const rgb = parseHex(col);
        const o = i * 4;
        data[o] = rgb[0];
        data[o + 1] = rgb[1];
        data[o + 2] = rgb[2];
        data[o + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      return c;
    }
  }

  const DEFER_MULTIPLY_SHADOWS = true;

  function drawShadow(ctx, cx, cy, rx, ry, alpha) {
    const a = alpha || 0.24;
    if (DEFER_MULTIPLY_SHADOWS && ctx && ctx.canvas) {
      if (!ctx.canvas._shadowOps) ctx.canvas._shadowOps = [];
      ctx.canvas._shadowOps.push({ cx, cy, rx, ry, alpha: a });
      return;
    }
    ctx.fillStyle = `rgba(78, 28, 12, ${a})`;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1.0) ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  function parseShadowTint(tint) {
    if (tint && typeof tint === 'object' && tint.r !== undefined) return tint;
    if (typeof tint === 'string') {
      const m = tint.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
      if (m) return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), scale: m[4] ? Number(m[4]) / 0.30 : 1.0 };
    }
    return { r: 78, g: 28, b: 12, scale: 1.0 };
  }

  function getDeferredShadowCanvas(spCanvas, tintKey) {
    if (!spCanvas || !spCanvas._shadowOps || !spCanvas._shadowOps.length) return null;
    const key = typeof tintKey === 'string' ? tintKey : 'default';
    if (!spCanvas._shadowByTint) spCanvas._shadowByTint = Object.create(null);
    if (spCanvas._shadowByTint[key]) return spCanvas._shadowByTint[key];

    const w = spCanvas.width, h = spCanvas.height;
    const { c, ctx } = makeCanvas(w, h);
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const rgb = parseShadowTint(tintKey);
    const alphaScale = Math.max(0.65, Math.min(1.45, rgb.scale || 1.0));
    const ops = spCanvas._shadowOps;
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      const aByte = Math.min(255, Math.round(Math.min(0.62, op.alpha * alphaScale * 1.15) * 255));
      const x0 = Math.max(0, Math.floor(op.cx - op.rx));
      const x1 = Math.min(w - 1, Math.ceil(op.cx + op.rx));
      const y0 = Math.max(0, Math.floor(op.cy - op.ry));
      const y1 = Math.min(h - 1, Math.ceil(op.cy + op.ry));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dx = (x - op.cx) / op.rx;
          const dy = (y - op.cy) / op.ry;
          if (dx * dx + dy * dy <= 1.0) {
            const o = (y * w + x) * 4;
            if (aByte > data[o + 3]) {
              data[o] = rgb.r;
              data[o + 1] = rgb.g;
              data[o + 2] = rgb.b;
              data[o + 3] = aByte;
            }
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    spCanvas._shadowByTint[key] = c;
    return c;
  }

  function drawDeferredShadows(pctx, spCanvas, dx, dy, tintKey, alpha) {
    const sh = getDeferredShadowCanvas(spCanvas, tintKey);
    if (!sh) return;
    const prevOp = pctx.globalCompositeOperation;
    const prevAlpha = pctx.globalAlpha;
    pctx.globalCompositeOperation = 'multiply';
    if (alpha !== undefined && alpha < 0.995) pctx.globalAlpha = prevAlpha * alpha;
    pctx.drawImage(sh, dx, dy);
    pctx.globalAlpha = prevAlpha;
    pctx.globalCompositeOperation = prevOp;
  }

  // Paint an arched glowing pixel window with optional sill & curtain tint
  function drawArchedWindow(pb, cx, topY, halfW, h, frameCol, glassHi, glassMid, opts) {
    const o = opts || {};
    const glassLo = o.glassLo || (glassMid || '#f2b84b');
    const archY = topY + halfW;
    for (let y = topY; y < topY + h; y++) {
      for (let x = cx - halfW; x <= cx + halfW; x++) {
        if (y < archY) {
          const dx = (x - cx) / halfW, dy = (y - archY) / halfW;
          if (dx * dx + dy * dy > 1.0) continue;
        }
        const isEdge = x === cx - halfW || x === cx + halfW || y === topY + h - 1 ||
          (y < archY && Math.hypot((x - cx) / halfW, (y - archY) / halfW) > 0.78);
        if (isEdge) {
          pb.set(x, y, frameCol);
        } else {
          const relY = (y - topY) / Math.max(1, h);
          let gCol = relY < 0.42 ? (glassHi || '#fff2b0') : (relY < 0.76 ? (glassMid || '#ffd166') : glassLo);
          // Optional subtle diagonal pane glint
          if (o.glint && ((x - cx) + (y - topY)) === -2 && relY < 0.55) gCol = '#ffffff';
          pb.set(x, y, gCol);
        }
      }
    }
    // Cross muntins
    pb.rect(cx, topY + 2, 1, h - 3, frameCol);
    pb.rect(cx - halfW + 1, topY + Math.floor(h * 0.54), halfW * 2 - 1, 1, frameCol);
    if (o.sill) {
      pb.rect(cx - halfW - 2, topY + h, halfW * 2 + 5, 3, o.sill);
      pb.rect(cx - halfW - 2, topY + h, halfW * 2 + 5, 1, o.sillHi || '#d9b88c');
      const winSeason = o.season !== undefined ? normalizeSeason(o.season) : (o.winter ? 'winter' : 'summer');
      if (winSeason === 'winter') pb.rect(cx - halfW - 1, topY + h - 1, halfW * 2 + 3, 2, '#f5fbff');
      else if (winSeason === 'spring') {
        pb.set(cx - halfW + 1, topY + h - 1, '#ff99cc');
        pb.set(cx + halfW - 2, topY + h - 1, '#ffe4f2');
      } else if (winSeason === 'autumn') {
        pb.rect(cx - halfW + 1, topY + h - 1, 2, 1, '#e67e28');
        pb.set(cx + halfW - 2, topY + h - 1, '#f0be42');
      }
    }
  }

  // 3D-lit Pony Town foliage puff shader (gives spherical depth + scalloped leaf dither!)
  function fillCanopyPuffs(pb, puffs, pal, seed, seasonArg, bounds) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const x0 = bounds ? bounds.x0 : 4;
    const x1 = bounds ? bounds.x1 : pb.w - 4;
    const y0 = bounds ? bounds.y0 : 4;
    const y1 = bounds ? bounds.y1 : pb.h - 4;
    const spanY = Math.max(1, y1 - y0);

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let bestP = null;
        let bestD2 = 2.0;
        let hitCount = 0;
        for (let i = 0; i < puffs.length; i++) {
          const p = puffs[i];
          const dx = (x - p.x) / p.rx;
          const dy = (y - p.y) / p.ry;
          const d2 = dx * dx + dy * dy;
          if (d2 <= 1.0) {
            hitCount++;
            // Prefer closer-to-front puffs (higher y / later in list) with smaller d2
            const score = d2 - (p.z || 0) * 0.12;
            if (score < bestD2) {
              bestD2 = score;
              bestP = p;
            }
          }
        }
        if (!bestP) continue;

        // Organic scalloped leafy outer rim
        const nx = (x - bestP.x) / bestP.rx;
        const ny = (y - bestP.y) / bestP.ry;
        const rawD2 = nx * nx + ny * ny;
        const cl = hash2(x >> 1, y >> 1, seed);
        if (hitCount === 1 && rawD2 > 0.88 && cl < 0.28) continue;

        const r = hash2(x, y, seed + 17);
        const relY = (y - y0) / spanY;
        // Upper-left 3D directional lighting on each individual puff!
        const localLight = (-nx * 0.34 - ny * 0.72) * 0.62 + (0.5 - relY) * 0.55 + (cl - 0.5) * 0.24;

        let col;
        if (winter) {
          if (localLight > 0.28) col = r > 0.28 ? '#ffffff' : '#ebf7ff';
          else if (localLight > 0.04) col = r > 0.45 ? '#d9eefb' : '#c0ddf2';
          else if (localLight > -0.18) col = pal.wMid || (r > 0.45 ? '#96bedb' : '#4a8268');
          else if (localLight > -0.40) col = pal.wSh || '#356b54';
          else col = pal.wDeep || '#214a3c';
        } else {
          if (localLight > 0.34) col = r > 0.32 ? pal.hi : pal.hi2;
          else if (localLight > 0.08) col = r > 0.45 ? pal.mid : pal.hi2;
          else if (localLight > -0.22) col = r > 0.45 ? pal.sh : pal.mid;
          else col = r > 0.35 ? pal.deep : pal.sh;
        }
        pb.set(x, y, col);
      }
    }
  }

  // =========================================================================
  // CRISP 1:1 PIXEL-ART HELPERS FOR HERO MANE 6 RESIDENCES (ZERO MIXELS!)
  // =========================================================================

  // Integer scanline polygon filler (supports solid color or (x, y) => color shader)
  PixelBuf.prototype.fillPoly = function (pts, colOrFn) {
    if (!pts || pts.length < 3) return;
    let minY = this.h, maxY = -1;
    for (let i = 0; i < pts.length; i++) {
      const py = pts[i][1];
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(this.h - 1, Math.ceil(maxY));
    const isFn = typeof colOrFn === 'function';
    const xs = [];
    for (let y = y0; y <= y1; y++) {
      xs.length = 0;
      const sy = y + 0.5;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i][0], yi = pts[i][1];
        const xj = pts[j][0], yj = pts[j][1];
        if ((yi > sy) !== (yj > sy)) {
          xs.push(xi + ((sy - yi) * (xj - xi)) / (yj - yi));
        }
      }
      if (xs.length < 2) continue;
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xStart = Math.max(0, Math.ceil(xs[k] - 0.5));
        const xEnd = Math.min(this.w - 1, Math.floor(xs[k + 1] - 0.5));
        for (let x = xStart; x <= xEnd; x++) {
          const c = isFn ? colOrFn(x, y) : colOrFn;
          if (c) this.set(x, y, c);
        }
      }
    }
  };

  // Organic tapered quadratic Bezier branch/root/ribbon with cylindrical 3D shading!
  PixelBuf.prototype.bezierBranch = function (x0, y0, cx, cy, x1, y1, r0, r1, shadeFn) {
    const len = Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy);
    const steps = Math.max(12, Math.ceil(len * 1.8));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const px = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
      const py = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
      // Tangent & unit perpendicular normal
      const tx = 2 * mt * (cx - x0) + 2 * t * (x1 - cx);
      const ty = 2 * mt * (cy - y0) + 2 * t * (y1 - cy);
      const tLen = Math.hypot(tx, ty) || 1;
      // Light-aligned perpendicular
      let nx = -ty / tLen, ny = tx / tLen;
      if (nx * -0.55 + ny * -0.83 < 0) { nx = -nx; ny = -ny; }
      const r = r0 + (r1 - r0) * t;
      const ri = Math.ceil(r);
      const bx0 = Math.floor(px) - ri, bx1 = Math.ceil(px) + ri;
      const by0 = Math.floor(py) - ri, by1 = Math.ceil(py) + ri;
      for (let y = by0; y <= by1; y++) {
        for (let x = bx0; x <= bx1; x++) {
          const dx = x - px, dy = y - py;
          const d2 = dx * dx + dy * dy;
          if (d2 <= r * r) {
            const side = r > 0.2 ? (dx * nx + dy * ny) / r : 0; // +1 = sunlit top/left rim, -1 = shadow underside
            const col = shadeFn(x, y, t, side, Math.sqrt(d2) / Math.max(0.5, r));
            if (col) this.set(x, y, col);
          }
        }
      }
    }
  };

  // Standard warm oak bark shader for gnarled branches & roots
  function oakBarkShade(x, y, t, side) {
    const ridge = Math.sin(x * 0.42 + y * 0.28 + Math.sin(y * 0.12) * 1.2);
    if (side > 0.48) return ridge > -0.1 ? '#b07b4d' : '#96643a';
    if (side > 0.08) return ridge > 0.35 ? '#9c6a3f' : '#82522d';
    if (side > -0.35) return ridge < -0.35 ? '#593418' : '#6e4222';
    return ridge < 0.15 ? '#452611' : '#573217';
  }

  // Painterly Stardew / Pony Town Layered Leaf-Cluster Canopy (ZERO noisy TV-static!)
  function fillPainterlyCanopy(pb, clusters, pal, seed, seasonArg, bounds) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const x0 = bounds ? Math.max(2, bounds.x0) : 2;
    const x1 = bounds ? Math.min(pb.w - 3, bounds.x1) : pb.w - 3;
    const y0 = bounds ? Math.max(2, bounds.y0) : 2;
    const y1 = bounds ? Math.min(pb.h - 3, bounds.y1) : pb.h - 3;
    const spanY = Math.max(1, y1 - y0);

    // Precompute cluster bounding boxes for fast evaluation
    const n = clusters.length;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let best = null;
        let bestZ = -999;
        let bestD2 = 2.0;
        let underShadow = false;

        // First find topmost overlapping scalloped leaf cluster
        for (let i = 0; i < n; i++) {
          const p = clusters[i];
          const dx = x - p.x;
          const dy = y - p.y;
          if (Math.abs(dx) > p.rx + 4 || Math.abs(dy) > p.ry + 4) continue;
          // Crisp low-frequency organic leaf-lobe scallop around silhouette rim!
          const ang = Math.atan2(dy / p.ry, dx / p.rx);
          const lobes = p.lobes || 7;
          const phase = (i * 1.73 + seed * 0.31);
          const scallop = 1.0 + 0.095 * Math.sin(ang * lobes + phase) + 0.05 * Math.cos(ang * (lobes * 2 - 1) - phase);
          const nx = dx / (p.rx * scallop);
          const ny = dy / (p.ry * scallop);
          const d2 = nx * nx + ny * ny;
          if (d2 <= 1.0) {
            const pz = p.z || 0;
            if (pz > bestZ || (pz === bestZ && d2 < bestD2)) {
              bestZ = pz;
              bestD2 = d2;
              best = p;
            }
          }
        }
        if (!best) continue;

        // Check if a higher-z cluster overhangs right above/upper-left to cast a crisp 3px leaf crevice!
        for (let i = 0; i < n; i++) {
          const p = clusters[i];
          if ((p.z || 0) <= bestZ) continue;
          const dx = (x - p.x) / (p.rx * 1.08);
          const dy = (y - (p.y + 3.5)) / (p.ry * 1.08);
          if (dx * dx + dy * dy <= 1.0) {
            underShadow = true;
            break;
          }
        }

        const nx = (x - best.x) / best.rx;
        const ny = (y - best.y) / best.ry;
        const relY = (y - y0) / spanY;
        // Coherent 3px painterly leaf-tuft waves (Stardew/Pony Town cluster tufts, no 1px static!)
        const tuft =
          Math.sin(x * 0.44 + Math.cos(y * 0.34 + seed) * 1.1) * 0.14 +
          Math.cos(y * 0.52 - Math.sin(x * 0.28) * 1.2) * 0.11;
        // Upper-left sunlight + cluster dome curvature + vertical canopy gradient
        let L = (-nx * 0.38 - ny * 0.78) * 0.68 + (0.46 - relY) * 0.44 + tuft;
        if (underShadow) L -= 0.38;
        // Crisp sunlit leaf rim highlight on upper-left edge of each cluster
        const dist = Math.sqrt(bestD2);
        if (!underShadow && ny < -0.25 && dist > 0.66 && dist < 0.94 && tuft > -0.02) {
          L += 0.22;
        }
        // Dark leafy underside edge on bottom of each cluster
        if (ny > 0.56 && dist > 0.68) L -= 0.28;

        let col;
        if (winter) {
          // Plush sculpted snow blankets capping sunlit upper-facing foliage!
          const snowLine = 0.08 + tuft * 0.35 - (best.snowBias || 0);
          if (L > snowLine + 0.24) col = '#ffffff';
          else if (L > snowLine + 0.04) col = '#e8f5ff';
          else if (L > snowLine - 0.10) col = '#c2def2';
          else if (L > -0.22) col = pal.wMid || '#4f8c6c';
          else if (L > -0.46) col = pal.wSh || '#356b54';
          else col = pal.wDeep || '#20473a';
        } else {
          if (L > 0.44) col = pal.hi;
          else if (L > 0.22) col = pal.hi2;
          else if (L > -0.04) col = pal.mid;
          else if (L > -0.32) col = pal.sh;
          else col = pal.deep;
        }
        pb.set(x, y, col);
      }
    }
  }

  // Crisp pixel sparkle / star highlight (3px or 5px cross)
  function drawSparkle(pb, x, y, col, big) {
    pb.set(x, y, '#ffffff');
    pb.set(x - 1, y, col); pb.set(x + 1, y, col);
    pb.set(x, y - 1, col); pb.set(x, y + 1, col);
    if (big) {
      pb.set(x - 2, y, col); pb.set(x + 2, y, col);
      pb.set(x, y - 2, col); pb.set(x, y + 2, col);
    }
  }

  // Cute crisp 1:1 pixel harvest pumpkin for Autumn Ponyville!
  function drawPumpkin(pb, cx, cy, r) {
    const rad = r || 5;
    const ry = Math.max(3, Math.round(rad * 0.78));
    // Sculpted ribbed pumpkin lobes
    pb.ellipse(cx, cy, rad, ry, '#cf5919');
    pb.ellipse(cx - Math.max(1, Math.round(rad * 0.36)), cy, Math.max(2, Math.round(rad * 0.56)), ry, '#e67522');
    pb.ellipse(cx + Math.max(1, Math.round(rad * 0.36)), cy, Math.max(2, Math.round(rad * 0.54)), ry, '#d45f1c');
    pb.ellipse(cx, cy, Math.max(2, Math.round(rad * 0.46)), ry, '#f28b2c');
    // Sunlit upper-left rib highlight
    pb.ellipse(cx - 1, cy - Math.max(1, Math.round(ry * 0.32)), Math.max(1, Math.round(rad * 0.30)), Math.max(1, Math.round(ry * 0.36)), '#ffb44c');
    pb.set(cx - Math.max(1, Math.round(rad * 0.42)), cy - Math.max(1, Math.round(ry * 0.25)), '#ffd478');
    // Subtle dark rib grooves
    pb.rect(cx - Math.max(1, Math.round(rad * 0.45)), cy - ry + 2, 1, Math.max(2, ry * 2 - 3), '#a63e11');
    pb.rect(cx + Math.max(1, Math.round(rad * 0.45)), cy - ry + 2, 1, Math.max(2, ry * 2 - 3), '#8f340e');
    // Curled woodland stem on top!
    pb.rect(cx - 1, cy - ry - 2, 2, 3, '#577d32');
    pb.set(cx + 1, cy - ry - 2, '#7da847');
    pb.set(cx, cy - ry, '#3f5c24');
  }

  // Cute pixel wooden birdhouse (Fluttershy's signature sanctuary accents!)
  function drawBirdhouse(pb, hx, hy, wallCol, wallSh, roofCol, roofHi, stringLen, seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    if (stringLen > 0) {
      pb.rect(hx + 5, hy - stringLen, 1, stringLen, '#593920');
    }
    // House box
    pb.rect(hx, hy, 11, 11, wallCol);
    pb.rect(hx + 8, hy, 3, 11, wallSh);
    pb.rect(hx, hy + 10, 11, 2, wallSh);
    // Pitched triangular wooden roof
    for (let dy = 0; dy < 5; dy++) {
      const hw = 2 + dy * 1.3;
      const xL = Math.round(hx + 5 - hw);
      const xR = Math.round(hx + 5 + hw);
      for (let x = xL; x <= xR; x++) {
        let rc = dy < 2 ? roofHi : roofCol;
        if (winter && dy < 3) rc = dy === 0 ? '#ffffff' : '#e6f5ff';
        pb.set(x, hy - 5 + dy, rc);
      }
    }
    if (season === 'spring') {
      pb.set(hx + 3, hy - 3, '#ffb8dc'); pb.set(hx + 7, hy - 2, '#ffe4f2');
    } else if (season === 'autumn') {
      pb.rect(hx + 3, hy - 3, 2, 1, '#f0be42'); pb.set(hx + 7, hy - 2, '#d64b2e');
    }
    // Cute round entry hole + perch peg
    pb.ellipse(hx + 5, hy + 4, 2, 2, '#362115');
    pb.rect(hx + 4, hy + 7, 3, 1, '#5e3c22');
    pb.set(hx + 5, hy + 8, '#3d2415');
  }

  // =========================================================================
  // REUSABLE 1:1 ANIMATED PIXEL PATCH BUILDERS (Flags, Sparkles, Flames, Clocks)
  // Zero mixels, compact local canvases so huge buildings animate at 60fps!
  // =========================================================================

  // Fluttering cloth pennant / swallowtail flag anchored on the left flagpole edge!
  function buildWavingFlagPatch(opts) {
    const o = opts || {};
    const len = o.len || 28;
    const height = o.height || 9;
    const frameCount = o.frames || 8;
    const fps = o.fps || 8;
    const amp = o.amp !== undefined ? o.amp : 2.3;
    const freq = o.freq !== undefined ? o.freq : 0.28;
    const padX = 2;
    const padY = Math.ceil(amp) + 3;
    const pw = len + padX * 2 + 2;
    const ph = height + padY * 2 + 2;
    const baseCol = o.col || '#d63e94';
    const hiCol = o.hiCol || '#ff80cc';
    const shCol = o.shCol || '#9e266d';
    const borderCol = o.borderCol || null;
    const outlineCol = o.outlineCol || '#3b1a54';
    const shape = o.shape || 'swallowtail'; // 'swallowtail' | 'taper' | 'pennant'
    const frames = [];

    for (let f = 0; f < frameCount; f++) {
      const phase = (f / frameCount) * Math.PI * 2;
      const pb = new PixelBuf(pw, ph);
      for (let fx = 0; fx < len; fx++) {
        const u = fx / Math.max(1, len - 1);
        // Pin flagpole edge (u=0 -> 0.15x amp) and whip gently toward tip (u=1 -> 1.0x amp)
        const env = 0.15 + 0.85 * Math.pow(u, 0.82);
        const waveVal = Math.sin(fx * freq - phase);
        const slope = Math.cos(fx * freq - phase);
        const waveY = Math.round(waveVal * amp * env);
        // Slight horizontal foreshortening at extreme wave crests gives snappy cloth feel!
        const tipTrim = (waveVal > 0.65 && fx >= len - 1) ? 1 : 0;
        if (tipTrim) continue;

        let fh = height;
        let yOff = 0;
        if (shape === 'swallowtail') {
          fh = fx < Math.floor(len * 0.72) ? height : Math.max(4, height - 2);
          yOff = Math.floor((height - fh) * 0.5);
        } else if (shape === 'taper' || shape === 'pennant') {
          fh = Math.max(1, Math.round(height * (1 - u * 0.78)));
          yOff = Math.floor((height - fh) * 0.5);
        }
        const notchStart = Math.floor(len * 0.76);
        const midFy = (fh - 1) * 0.5;
        for (let fy = 0; fy < fh; fy++) {
          if (shape === 'swallowtail' && fx >= notchStart) {
            const notchW = ((fx - notchStart + 1) / Math.max(1, len - notchStart)) * (fh * 0.42);
            if (Math.abs(fy - midFy) < notchW) continue;
          }
          const isBorder = borderCol && (fy === 0 || fy === fh - 1);
          let c;
          if (isBorder) {
            c = slope > 0.35 ? '#fff3a6' : borderCol;
          } else if (fy < Math.max(2, Math.floor(fh * 0.36))) {
            c = slope < -0.35 ? baseCol : hiCol;
          } else if (slope < -0.35) {
            c = shCol;
          } else if (slope > 0.52) {
            c = hiCol;
          } else {
            c = baseCol;
          }
          pb.set(padX + fx, padY + yOff + fy + waveY, c);
        }
      }
      if (outlineCol) pb.outline(outlineCol);
      frames.push(pb.toCanvas());
    }

    return {
      x: Math.round((o.anchorX || 0) - padX),
      y: Math.round((o.anchorY || 0) - padY),
      frames,
      fps,
      phase: o.phase || 0
    };
  }

  // Multi-frame staggered 1:1 twinkling pixel sparkles / gem glints!
  function buildSparklePatch(opts) {
    const o = opts || {};
    const pts = o.points || []; // [{ x, y, col, big, offset }]
    if (!pts.length) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      const r = p.big ? 3 : 2;
      if (p.x - r < minX) minX = p.x - r;
      if (p.y - r < minY) minY = p.y - r;
      if (p.x + r > maxX) maxX = p.x + r;
      if (p.y + r > maxY) maxY = p.y + r;
    }
    const pw = Math.max(1, maxX - minX + 1);
    const ph = Math.max(1, maxY - minY + 1);
    const frameCount = o.frames || 12;
    const fps = o.fps || 5;
    const frames = [];

    for (let f = 0; f < frameCount; f++) {
      const pb = new PixelBuf(pw, ph);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const stage = (f + (p.offset !== undefined ? p.offset : i * 3)) % frameCount;
        const lx = p.x - minX;
        const ly = p.y - minY;
        const col = p.col || '#fff5ba';
        if (stage === 0 || stage === 2) {
          pb.set(lx, ly, '#ffffff');
        } else if (stage === 1) {
          drawSparkle(pb, lx, ly, col, !!p.big);
        }
      }
      frames.push(pb.toCanvas());
    }

    return { x: minX, y: minY, frames, fps, phase: o.phase || 0, desync: !!o.desync };
  }

  // Crisp 6-frame flickering pixel candle / torch flame patch!
  function buildFlamePatch(opts) {
    const o = opts || {};
    const rx = o.rx || 3.2;
    const ry = o.ry || 4.8;
    const pw = Math.ceil(rx * 2) + 6;
    const ph = Math.ceil(ry * 2) + 8;
    const cx = pw >> 1;
    const baseY = ph - 3;
    const frameCount = o.frames || 6;
    const fps = o.fps || 8;
    const outerCol = o.outerCol || '#ff9f2e';
    const midCol = o.midCol || '#ffe859';
    const coreCol = o.coreCol || '#ffffff';
    const outlineCol = o.outlineCol || null;
    const frames = [];

    for (let f = 0; f < frameCount; f++) {
      const pb = new PixelBuf(pw, ph);
      const sway = (f === 1 || f === 2) ? 1 : (f === 4 ? -1 : 0);
      const tall = (f % 3 === 1) ? 1 : 0;
      const curRy = ry + tall * 0.6;
      const cy = baseY - Math.round(curRy * 0.75);
      pb.ellipse(cx, cy, rx, curRy, outerCol);
      // Tapered dancing flame tip
      pb.rect(cx + sway - 1, cy - Math.round(curRy) - 1, 2, 2, outerCol);
      pb.set(cx + sway, cy - Math.round(curRy) - 2, midCol);
      pb.ellipse(cx + (sway > 0 ? 0.5 : 0), cy + 0.5, Math.max(1.2, rx * 0.62), Math.max(1.8, curRy * 0.66), midCol);
      pb.rect(cx, cy, 1, Math.max(2, Math.round(curRy * 0.45)), coreCol);
      if (outlineCol) pb.outline(outlineCol);
      frames.push(pb.toCanvas());
    }

    return {
      x: Math.round((o.cx || 0) - cx),
      y: Math.round((o.baseY || 0) - baseY),
      frames,
      fps,
      phase: o.phase || 0,
      desync: !!o.desync
    };
  }

  // Live real-time clock hand patch descriptor (drawn crisp 1:1 in ponyville-view.js!)
  function buildClockPatch(opts) {
    const o = opts || {};
    return {
      kind: 'clock',
      cx: o.cx || 0,
      cy: o.cy || 0,
      hourLen: o.hourLen || 6,
      minLen: o.minLen || 9,
      secLen: o.secLen || 0,
      handCol: o.handCol || '#2b1c15',
      secCol: o.secCol || '#c73e3a',
      bossCol: o.bossCol || '#f2c744',
      bossHi: o.bossHi || '#fff8c7'
    };
  }

  const api = {
    SEASONS,
    normalizeSeason,
    makeCanvas,
    hash2,
    parseHex,
    PixelBuf,
    DEFER_MULTIPLY_SHADOWS,
    drawShadow,
    getDeferredShadowCanvas,
    drawDeferredShadows,
    drawArchedWindow,
    oakBarkShade,
    fillPainterlyCanopy,
    drawSparkle,
    drawPumpkin,
    drawBirdhouse,
    buildWavingFlagPatch,
    buildSparklePatch,
    buildFlamePatch,
    buildClockPatch
  };
  if (typeof window !== 'undefined') window.PonyvilleSpriteTools = api;
  return api;
})();
