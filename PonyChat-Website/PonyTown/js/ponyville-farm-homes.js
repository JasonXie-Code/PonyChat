const PonyvilleFarmHomes = (function () {
  'use strict';

  const {
    normalizeSeason, makeCanvas, PixelBuf, drawShadow, drawArchedWindow,
    oakBarkShade, fillPainterlyCanopy, drawSparkle, drawPumpkin, drawBirdhouse,
    buildSparklePatch
  } = PonyvilleSpriteTools;

  // =========================================================================
  // M6 HOME #4A: SWEET APPLE ACRES — GREAT RED BARN (~296×256)
  // Monumental broad-shouldered crimson board-and-batten barn, authentic steep
  // two-angle gambrel slate roof with crisp white bargeboards, prominent
  // projecting wooden hay-hood overhang + rope pulley, upper hayloft shuttered
  // door, massive white X-braced double sliding barn doors slightly parted to
  // show warm golden hay inside, and rooftop white cupola + gold weathervane!
  // =========================================================================
  function buildRedBarn(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 296, h = 256;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 148, groundY = 238;
    drawShadow(ctx, cx, groundY + 2, 124, 20, 0.25);

    const pb = new PixelBuf(w, h);

    // 1. Broad-Shouldered Crimson Board-and-Batten Barn Walls (x: 34..262, y: 118..238)
    for (let y = 118; y <= groundY; y++) {
      for (let x = 34; x <= 262; x++) {
        let col = (x % 8 === 0) ? '#941f1c' : (x % 8 === 1 ? '#de453e' : '#c4342d');
        if (x > 246) col = (x % 8 === 0) ? '#731715' : '#96221e';
        else if (x < 48) col = (x % 8 === 0) ? '#a62824' : '#d6413a';
        if (y < 124) col = '#8c1e1b'; // under-eave shadow
        if (y > groundY - 10) {
          // Weathered fieldstone barn foundation
          const st = ((x >> 3) + (y >> 2)) % 2 === 0;
          col = st ? '#9ea3ad' : '#838894';
          if (y === groundY - 10) col = '#5c606b';
        }
        pb.set(x, y, col);
      }
    }
    // Crisp Wide White Corner Boards & Base/Eave Trim
    pb.rect(34, 118, 7, 111, '#f7f5f0'); pb.rect(39, 118, 2, 111, '#d6d0c5');
    pb.rect(255, 118, 7, 111, '#f7f5f0'); pb.rect(260, 118, 2, 111, '#d6d0c5');

    // 2. Authentic Two-Angle Steep Gambrel Roof with Staggered Slate Shingle Courses! (y: 40..126)
    for (let y = 40; y <= 126; y++) {
      const f = (y - 40) / 86;
      const half = f < 0.36
        ? Math.round(12 + (f / 0.36) * 76)
        : Math.round(88 + ((f - 0.36) / 0.64) * 38);
      const row = Math.floor((y - 40) / 5);
      const seamY = (y - 40) % 5 === 0;
      for (let x = cx - half; x <= cx + half; x++) {
        const isTrim = Math.abs(x - cx) >= half - 4;
        const seamX = (x + (row % 2) * 5) % 10 === 0;
        const sh = ((x + (row % 2) * 5) / 10 | 0) % 2 === 0;
        let col = isTrim ? '#f7f5f0' : (seamY || seamX ? '#322e38' : (sh ? '#544e5c' : '#45404d'));
        if (!isTrim && !seamY && x > cx + half * 0.45) col = '#38343f';
        if (winter && !isTrim && y < 114) {
          col = y < 74 ? '#ffffff' : (y < 98 ? '#e0f2fc' : '#c4dff2');
        }
        pb.set(x, y, col);
      }
    }
    // Front Crimson Board-and-Batten Gambrel Gable Face matching exact two-angle break!
    for (let y = 50; y <= 120; y++) {
      const f = (y - 50) / 70;
      const half = f < 0.34
        ? Math.round(8 + (f / 0.34) * 68)
        : Math.round(76 + ((f - 0.34) / 0.66) * 34);
      for (let x = cx - half; x <= cx + half; x++) {
        const isBarge = Math.abs(x - cx) >= half - 4;
        let col = isBarge ? '#f7f5f0' : ((x % 8 === 0) ? '#99221e' : (x % 8 === 1 ? '#de453e' : '#c9362f'));
        if (!isBarge && y < 64) col = '#8c1d1a'; // shadow cast by projecting hay-hood!
        pb.set(x, y, col);
      }
    }
    pb.rect(30, 118, 236, 5, '#f7f5f0');
    pb.rect(30, 122, 236, 1, '#cfc8bc');

    // 3. PROMINENT PROJECTING WOODEN HAYLOFT ROOF HOOD (HAY-HOOD OVERHANG) + ROPE PULLEY!
    // Peaked triangular projecting wooden roof hood at gable apex (y: 38..62)
    for (let y = 38; y <= 58; y++) {
      const f = (y - 38) / 20;
      const half = Math.round(3 + f * 24);
      for (let x = cx - half; x <= cx + half; x++) {
        const isEdge = Math.abs(x - cx) >= half - 3;
        let col = isEdge ? '#f7f5f0' : (winter && y < 52 ? '#ffffff' : '#4a4552');
        pb.set(x, y, col);
      }
    }
    // Deep shadow underside of hay-hood + projecting oak hoist beam + pulley & hanging hemp rope!
    pb.fillPoly([[cx - 21, 56], [cx + 21, 56], [cx, 44]], '#361a14');
    pb.rect(cx - 4, 49, 8, 12, '#8c5832');
    pb.rect(cx - 3, 49, 3, 10, '#bd8352');
    pb.ellipse(cx, 63, 4, 4, '#474552');  // wrought-iron pulley wheel
    pb.ellipse(cx, 63, 1.5, 1.5, '#9ea3b0'); // hanging hay-hoist rope & iron hook animated in animPatches!

    // Upper Hayloft Shuttered Double Door (slightly open showing golden hay!)
    pb.rect(cx - 22, 72, 44, 38, '#f7f5f0');
    pb.rect(cx - 18, 76, 36, 30, '#452316'); // dark hayloft interior
    // Warm golden hay piled inside loft!
    pb.ellipse(cx, 102, 16, 8, '#ebb944');
    pb.ellipse(cx - 4, 100, 10, 5, '#ffe073');
    // Slightly swung-open crimson loft shutters with white X-trim flanking opening
    pb.rect(cx - 32, 76, 13, 30, '#b52b26');
    pb.rect(cx - 32, 76, 13, 2, '#f7f5f0'); pb.rect(cx - 32, 104, 13, 2, '#f7f5f0');
    pb.line(cx - 31, 77, cx - 20, 104, '#f7f5f0', 2);
    pb.rect(cx + 19, 76, 13, 30, '#b52b26');
    pb.rect(cx + 19, 76, 13, 2, '#f7f5f0'); pb.rect(cx + 19, 104, 13, 2, '#f7f5f0');
    pb.line(cx + 20, 77, cx + 31, 104, '#f7f5f0', 2);

    // 4. MASSIVE WHITE X-BRACED DOUBLE SLIDING BARN DOORS (Slightly Parted Showing Golden Hay!)
    // Wrought-iron overhead sliding rail track + 4 bolted iron trolley rollers
    pb.rect(cx - 66, 132, 132, 4, '#36343d');
    pb.rect(cx - 66, 132, 132, 1, '#5e5b6b');
    for (const rx of [cx - 50, cx - 18, cx + 14, cx + 46]) {
      pb.rect(rx, 130, 5, 8, '#545161');
      pb.set(rx + 2, 132, '#9ea3b0');
    }
    // Warm shadowed barn interior visible through slightly parted double doors!
    pb.rect(cx - 12, 138, 24, 98, '#381b12');
    // Glowing stacked golden hay bales peeking inside barn doorway!
    pb.rect(cx - 10, 214, 20, 18, '#dba53b');
    pb.rect(cx - 8, 214, 16, 4, '#fce078');
    pb.rect(cx - 7, 202, 14, 12, '#e8b948');
    pb.rect(cx - 5, 202, 10, 3, '#fff09c');

    // Left & Right Sliding Crimson Barn Doors with Crisp White X-Braces!
    const drawBarnDoor = (x0) => {
      pb.rect(x0, 138, 46, 99, '#f7f5f0');
      pb.rect(x0 + 4, 142, 38, 91, '#bd2e28');
      for (let bx = x0 + 10; bx < x0 + 42; bx += 7) pb.rect(bx, 142, 1, 91, '#941f1c');
      pb.line(x0 + 5, 143, x0 + 40, 231, '#f7f5f0', 4);
      pb.line(x0 + 40, 143, x0 + 5, 231, '#f7f5f0', 4);
      pb.rect(x0 + 4, 185, 38, 4, '#f7f5f0');
      pb.rect(x0 + 4, 142, 38, 3, '#f7f5f0');
      pb.rect(x0 + 4, 230, 38, 3, '#f7f5f0');
    };
    drawBarnDoor(cx - 54);
    drawBarnDoor(cx + 8);

    // Side Barn Windows (classic white paned square-top / slightly arched farm windows)
    for (const wx of [64, 232]) {
      pb.rect(wx - 14, 158, 28, 30, '#f7f5f0');
      pb.rect(wx - 11, 161, 22, 24, '#ffd461');
      pb.rect(wx - 11, 161, 22, 11, '#fff5bd');
      pb.rect(wx - 1, 161, 2, 24, '#f7f5f0');
      pb.rect(wx - 11, 172, 22, 2, '#f7f5f0');
      pb.rect(wx - 16, 188, 32, 4, '#d9d3c7');
      if (winter) pb.rect(wx - 15, 186, 30, 2, '#ffffff');
    }

    // 5. ROOFTOP LOUVERED WHITE WOODEN CUPOLA + GLEAMING GOLDEN WEATHERVANE!
    pb.rect(cx - 19, 20, 38, 22, '#f7f5f0');
    pb.rect(cx + 15, 20, 4, 22, '#d4cec2');
    pb.rect(cx - 14, 24, 28, 13, '#3d3945');
    for (let ly = 26; ly <= 34; ly += 3) pb.rect(cx - 12, ly, 24, 1, '#7a7585');
    for (let y = 9; y <= 21; y++) {
      const f = (y - 9) / 12;
      const half = Math.round(3 + Math.pow(f, 1.25) * 21);
      pb.rect(cx - half, y, half * 2, 1, winter && y < 17 ? '#f2f9ff' : (y % 3 === 0 ? '#36323d' : '#4a4554'));
    }
    // Golden Weathervane Pole Base (rotating rooster & cardinal arms animated in animPatches!)
    pb.rect(cx - 1, 6, 2, 5, '#f2c94c');

    if (spring) {
      pb.dustPetals(40, 124, 271, 11);
    } else if (autumn) {
      pb.dustAutumnLeaves(40, 124, 277, 10);
      // Plump Sweet Apple Acres harvest pumpkins flanking the sliding red barn doors!
      drawPumpkin(pb, cx - 74, groundY - 5, 8);
      drawPumpkin(pb, cx - 60, groundY - 3, 6);
      drawPumpkin(pb, cx + 68, groundY - 5, 7);
      drawPumpkin(pb, cx + 80, groundY - 3, 5);
    }

    pb.outline('#381515');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 1. Compact 8-frame rotating golden rooster weathervane atop cupola
    const vaneFrames = [];
    for (let f = 0; f < 8; f++) {
      const vpb = new PixelBuf(25, 11);
      const lx = 12;
      const u = Math.sin((f / 8) * Math.PI * 2);
      const foreshort = Math.cos(u * 0.72);
      const arm = Math.max(5, Math.round(9 * foreshort));
      const shift = Math.round(u * 1.2);
      // Mast shaft
      vpb.rect(lx - 1, 2, 2, 8, '#f2c94c');
      vpb.rect(lx - 1, 2, 1, 7, '#fff5b8');
      // Gently rotating cardinal crossbar & arrowhead
      vpb.rect(lx - arm, 5, arm * 2 + 1, 2, '#f2c94c');
      vpb.rect(lx - arm, 6, arm * 2 + 1, 1, '#c9931c');
      vpb.set(lx + arm, 5, '#fff5b8');
      vpb.set(lx - arm, 4, '#d99c1e');
      vpb.set(lx - arm, 6, '#b87e14');
      // Sculpted golden rooster finial pivoting gently at top
      vpb.rect(lx - 3 + shift, 2, 5, 3, '#f2c94c');
      vpb.rect(lx - 4 + shift, 1, 2, 2, '#d99c1e');
      vpb.rect(lx + 1 + shift, 1, 2, 2, '#ffe46b');
      vpb.set(lx + shift, 2, '#fff9d6');
      vpb.outline('#381515');
      // Gleaming sunlit gold highlight on breeze crests
      if (f === 1 || f === 5) {
        vpb.set(lx + 2 + shift, 1, '#ffffff');
        vpb.set(lx + arm, 5, '#ffffff');
      }
      vaneFrames.push(vpb.toCanvas());
    }

    // 2. Subtle 6-frame gently swaying hay-hoist rope & iron hook (cx-5..cx+5, y: 67..86)
    const ropeFrames = [];
    const ropeSway = [0, 1, 1, 0, -1, -1];
    for (let f = 0; f < 6; f++) {
      const rpb = new PixelBuf(13, 22);
      const lx = 6;
      const sw = ropeSway[f];
      for (let dy = 0; dy <= 15; dy++) {
        const ox = Math.round((dy / 15) * sw);
        rpb.set(lx - 1 + ox, 1 + dy, (dy % 3 === 0) ? '#f0d492' : '#e0bf78');
        rpb.set(lx + ox, 1 + dy, (dy % 3 === 1) ? '#b5914a' : '#cfa961');
      }
      const hx = lx + sw;
      rpb.rect(hx - 1, 16, 2, 2, '#5c5a69');
      rpb.set(hx, 18, '#474552');
      rpb.set(hx + 1, 18, '#7d7a8c');
      rpb.rect(hx - 2, 19, 4, 2, '#474552');
      rpb.set(hx - 2, 18, '#7d7a8c');
      rpb.set(hx - 1, 19, '#9ea3b0');
      rpb.outline('#381515');
      // Keep top row clear so rope emerges seamlessly from pulley wheel
      rpb.rect(0, 0, 13, 1, null);
      ropeFrames.push(rpb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches: [
        { x: cx - 12, y: 0, frames: vaneFrames, fps: 5 },
        { x: cx - 6, y: 66, frames: ropeFrames, fps: 4 }
      ],
      glowPoints: [{ x: 64, y: 173, r: 34 }, { x: 232, y: 173, r: 34 }]
    };
  }

  // =========================================================================
  // M6 HOME #4B: APPLE FAMILY FARMHOUSE (~256×232)
  // 2-story warm barn-red clapboard farmhouse, crisp white corner trim,
  // forest-green wooden shutters on glowing paned windows, sloped charcoal
  // slate roof with central gabled dormer & red-brick chimney, generous white
  // wrap-around wooden front porch with turned posts, balustrades, front steps,
  // red-apple wreath on door, and Granny Smith's cozy porch rocking chair!
  // =========================================================================
  function buildFarmhouse(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 256, h = 232;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 128, groundY = 216;
    drawShadow(ctx, cx, groundY + 2, 108, 18, 0.24);

    const pb = new PixelBuf(w, h);

    // 1. Sturdy Textured Red-Brick Chimney on Right Roof Slope
    for (let y = 20; y <= 80; y++) {
      for (let x = 168; x <= 188; x++) {
        const row = Math.floor(y / 4);
        const seam = (y % 4 === 0) || ((x + (row % 2) * 4) % 8 === 0);
        let col = seam ? '#7a3029' : (x < 174 ? '#c4584e' : (x > 183 ? '#8c352e' : '#ad463e'));
        pb.set(x, y, col);
      }
    }
    pb.rect(165, 17, 26, 5, '#8a342d');
    pb.rect(166, 17, 24, 2, '#d47066');
    if (winter) pb.rect(166, 15, 24, 3, '#ffffff');

    // 2. Two-Story Warm Barn-Red Clapboard Farmhouse Walls (x: 34..222, y: 92..216)
    for (let y = 92; y <= groundY; y++) {
      for (let x = 34; x <= 222; x++) {
        let col = (y % 5 === 0) ? '#a32823' : (y % 5 === 1 ? '#e04f48' : '#cb3e36');
        if (x > 208) col = (y % 5 === 0) ? '#821d1a' : '#a32a24';
        else if (x < 48) col = (y % 5 === 0) ? '#b0302a' : '#d94840';
        pb.set(x, y, col);
      }
    }
    // Crisp White Corner Boards
    pb.rect(34, 92, 6, 120, '#f7f5f0'); pb.rect(38, 92, 2, 120, '#d9d3c7');
    pb.rect(216, 92, 6, 120, '#f7f5f0'); pb.rect(220, 92, 2, 120, '#d9d3c7');

    // 3. Sloped Charcoal-Slate Shingled Main Roof (authentic staggered shingle courses!) (y: 34..98)
    for (let y = 34; y <= 98; y++) {
      const f = (y - 34) / 64;
      const half = Math.round(36 + f * 72);
      const row = Math.floor((y - 34) / 5);
      const seamY = (y - 34) % 5 === 0;
      for (let x = cx - half; x <= cx + half; x++) {
        const isTrim = Math.abs(x - cx) >= half - 4 || y >= 95;
        const seamX = (x + (row % 2) * 5) % 10 === 0;
        const sh = ((x + (row % 2) * 5) / 10 | 0) % 2 === 0;
        let col = isTrim ? '#f7f5f0' : (seamY || seamX ? '#322e38' : (sh ? '#56505e' : '#46414f'));
        if (!isTrim && !seamY && x > cx + half * 0.32) col = '#383440';
        if (!isTrim && !seamY && x < cx - half * 0.25) col = sh ? '#605a69' : '#504b59';
        if (winter && !isTrim && y < 88) col = y < 60 ? '#ffffff' : '#dceef9';
        pb.set(x, y, col);
      }
    }

    // Prominent Central Front Gabled Dormer! (y: 44..94)
    for (let y = 44; y <= 92; y++) {
      const f = (y - 44) / 48;
      const half = Math.round(3 + f * 32);
      for (let x = cx - half; x <= cx + half; x++) {
        const isBarge = Math.abs(x - cx) >= half - 3;
        pb.set(x, y, isBarge ? '#f7f5f0' : ((y % 5 === 0) ? '#a32823' : '#cf3f38'));
      }
    }
    // Dormer roof overhang lip
    for (let y = 40; y <= 76; y++) {
      const half = Math.round(3 + ((y - 40) / 36) * 30);
      pb.rect(cx - half - 3, y, 4, 2, winter ? '#ffffff' : '#433e4a');
      pb.rect(cx + half, y, 4, 2, winter ? '#e0f2fc' : '#35313b');
    }

    // Helper for crisp paned country farmhouse window with forest-green louvered shutters!
    const drawFarmWindow = (wx, wy, hw, wh) => {
      // Forest-green louvered wooden shutters left & right!
      for (const sx of [wx - hw - 8, wx + hw + 2]) {
        pb.rect(sx, wy + 1, 7, wh - 2, '#357a44');
        pb.rect(sx + 1, wy + 2, 5, wh - 4, '#479958');
        for (let ly = wy + 4; ly < wy + wh - 3; ly += 3) pb.rect(sx + 1, ly, 5, 1, '#285e34');
      }
      // Crisp white sash frame & warm glowing 4-pane interior
      pb.rect(wx - hw - 1, wy, hw * 2 + 3, wh, '#f7f5f0');
      pb.rect(wx - hw + 1, wy + 2, hw * 2 - 1, wh - 4, '#ffd461');
      pb.rect(wx - hw + 1, wy + 2, hw * 2 - 1, Math.floor((wh - 4) * 0.48), '#fff6c2');
      pb.rect(wx, wy + 1, 1, wh - 2, '#f7f5f0');
      pb.rect(wx - hw + 1, wy + Math.floor(wh / 2), hw * 2 - 1, 1, '#f7f5f0');
      pb.rect(wx - hw - 3, wy + wh, hw * 2 + 7, 3, '#ded9ce');
      pb.rect(wx - hw - 3, wy + wh, hw * 2 + 7, 1, '#ffffff');
      if (winter) pb.rect(wx - hw - 2, wy + wh - 1, hw * 2 + 5, 2, '#ffffff');
    };

    drawFarmWindow(cx, 62, 8, 20);
    drawFarmWindow(68, 102, 10, 24);
    drawFarmWindow(188, 102, 10, 24);

    // 4. GENEROUS WHITE WRAP-AROUND WOODEN FRONT PORCH! (x: 18..238, y: 136..216)
    // Sloped charcoal-slate porch roof spanning wide across front & wrapping sides!
    for (let y = 134; y <= 148; y++) {
      const f = (y - 134) / 14;
      const half = Math.round(98 + f * 14);
      for (let x = cx - half; x <= cx + half; x++) {
        let col = winter && y < 144 ? (y < 140 ? '#ffffff' : '#dceef9') : (((x >> 2) + (y >> 1)) % 2 === 0 ? '#544e5c' : '#403c47');
        pb.set(x, y, col);
      }
    }
    pb.rect(15, 148, 226, 5, '#f7f5f0');
    pb.rect(15, 152, 226, 2, '#cfc8bc');

    // Warm shaded porch backdrop walls + parlor windows + welcoming front door!
    pb.rect(34, 154, 188, 48, '#a62c26'); // softly shaded red clapboard under porch roof
    for (let y = 156; y < 202; y += 5) pb.rect(34, y, 188, 1, '#8c221d');
    drawFarmWindow(66, 160, 10, 24);
    drawFarmWindow(190, 160, 10, 24);

    // Warm Oak Front Door with Sunlit Glass Pane & Red Apple Wreath!
    pb.rect(cx - 14, 158, 28, 44, '#f7f5f0');
    pb.rect(cx - 12, 160, 24, 42, '#8c552e');
    pb.rect(cx - 10, 162, 20, 39, '#a6683b');
    pb.rect(cx - 7, 165, 14, 13, '#fff4b8');
    pb.rect(cx, 165, 1, 13, '#8c552e');
    pb.rect(cx - 7, 171, 14, 1, '#8c552e');
    // Festive seasonal door wreath (blossoms in spring, red apples in summer, harvest gold/crimson in autumn!)
    pb.ellipse(cx, 186, 5, 5, autumn ? '#a65d24' : (spring ? '#4bb84e' : '#3b8c47'));
    pb.ellipse(cx, 186, 2.5, 2.5, '#a6683b');
    if (spring) {
      pb.set(cx - 3, 184, '#ff94c8'); pb.set(cx + 3, 185, '#ffe859'); pb.set(cx, 189, '#ffffff');
    } else if (autumn) {
      pb.set(cx - 3, 184, '#f0be42'); pb.set(cx + 3, 185, '#d64b2e'); pb.set(cx, 189, '#e67e28');
    } else {
      pb.set(cx - 3, 184, '#e63946'); pb.set(cx + 3, 185, '#e63946'); pb.set(cx, 189, '#e63946');
    }
    pb.set(cx + 8, 184, '#ffe066'); // brass doorknob

    // Granny Smith's Cozy Wooden Porch Rocking Chair (sitting on left porch!)
    const rcx = 43, rcy = 186;
    pb.rect(rcx, rcy - 10, 2, 15, '#c78c52');        // chair back upright
    pb.rect(rcx + 3, rcy - 9, 2, 13, '#a66e3d');
    pb.rect(rcx, rcy - 10, 6, 2, '#deb078');         // top crest rail
    pb.rect(rcx, rcy + 2, 12, 3, '#c78c52');         // seat
    pb.rect(rcx + 9, rcy - 3, 2, 11, '#a66e3d');     // front leg
    pb.rect(rcx + 1, rcy + 4, 2, 5, '#8c5a30');      // back leg
    pb.bezierBranch(rcx - 3, rcy + 10, rcx + 6, rcy + 13, rcx + 15, rcy + 9, 1.3, 1.3, () => '#784824'); // curved rocker!

    // Weathered Oak Porch Deck & Wide Welcoming Wooden Front Stairs
    pb.rect(18, 200, 220, 15, '#c29c72');
    pb.rect(18, 200, 220, 3, '#e3c39b');
    for (let sx = 22; sx < 234; sx += 8) pb.rect(sx, 203, 1, 11, '#99754f');
    // Under-porch lattice shadow
    pb.rect(20, 208, 216, 7, '#5c412a');
    for (let lx = 24; lx < 232; lx += 6) pb.rect(lx, 208, 2, 7, '#8c6947');
    // Wide center front wooden steps
    pb.rect(cx - 22, 202, 44, 14, '#d9b589');
    pb.rect(cx - 22, 206, 44, 1, '#8c6642');
    pb.rect(cx - 22, 210, 44, 1, '#8c6642');
    pb.rect(cx - 22, 214, 44, 2, '#785434');

    // Six Turned White Wooden Porch Columns + White Balustrade Railings!
    for (const px of [21, 56, 102, 149, 195, 230]) {
      pb.rect(px, 153, 5, 49, '#f7f5f0');
      pb.rect(px + 4, 153, 1, 49, '#ccc6ba');
      pb.rect(px - 1, 153, 7, 3, '#ffffff'); // capital
      pb.rect(px - 1, 198, 7, 4, '#e8e3da'); // base
    }
    // White porch railings across left & right porch wings
    pb.rect(22, 183, 82, 3, '#ffffff');
    pb.rect(22, 196, 82, 2, '#e6e0d5');
    for (let rx = 28; rx <= 98; rx += 5) pb.rect(rx, 186, 2, 10, '#f2eee6');
    pb.rect(151, 183, 82, 3, '#ffffff');
    pb.rect(151, 196, 82, 2, '#e6e0d5');
    for (let rx = 157; rx <= 227; rx += 5) pb.rect(rx, 186, 2, 10, '#f2eee6');

    if (spring) {
      pb.dustPetals(34, 146, 293, 11);
    } else if (autumn) {
      pb.dustAutumnLeaves(34, 146, 307, 10);
      drawPumpkin(pb, cx - 32, groundY - 5, 6);
      drawPumpkin(pb, cx + 30, groundY - 5, 7);
      drawPumpkin(pb, cx + 41, groundY - 3, 5);
    }

    pb.outline('#381616');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      glowPoints: [
        { x: 66, y: 172, r: 30 }, { x: 190, y: 172, r: 30 },
        { x: 68, y: 114, r: 26 }, { x: 188, y: 114, r: 26 },
        { x: cx, y: 72, r: 24 }
      ],
      smokePoints: [
        { x: 178, y: 16, color: '#f4f8fc' }
      ]
    };
  }

  // =========================================================================
  // M6 HOME #4C: SWEET APPLE ACRES GRAIN SILO (~96×188)
  // =========================================================================
  function buildSilo(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 96, h = 188;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 48, groundY = 176;
    drawShadow(ctx, cx, groundY + 2, 36, 9, 0.24);
    const pb = new PixelBuf(w, h);

    // Tall cylindrical weathered silver-grey stone/galvanized grain silo
    for (let y = 50; y <= groundY; y++) {
      for (let x = 18; x <= 78; x++) {
        const u = (x - cx) / 30;
        const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 3);
        const py = y + sag;
        if (py > groundY) continue;
        let col;
        if (u < -0.52) col = '#e6ecf5';
        else if (u < -0.18) col = '#ccd3de';
        else if (u < 0.25) col = '#a9b1bf';
        else if (u < 0.62) col = '#868e9e';
        else col = '#697180';
        // Weathered vertical sheet seams & riveted horizontal iron tension bands!
        if ((y - 50) % 16 === 0) col = '#575e6b';
        else if ((y - 50) % 16 === 1) col = '#dfe6f0';
        else if (Math.abs(x - cx) % 11 === 0) col = '#7a8291';
        if (py > groundY - 8) {
          const st = ((x >> 3) + (py >> 2)) % 2 === 0;
          col = st ? '#8f949e' : '#767b85';
        }
        pb.set(x, py, col);
      }
    }
    // Rivet dots on tension bands
    for (let by = 50; by < groundY - 12; by += 16) {
      for (let rx = 24; rx <= 72; rx += 12) pb.set(rx, by, '#3e434d');
    }

    // Vertical Wooden Grain Chute & Steel Maintenance Ladder on right flank!
    pb.rect(62, 54, 11, 116, '#875a38');
    pb.rect(63, 54, 3, 116, '#b58054');
    pb.rect(71, 54, 2, 116, '#5c391f');
    for (let ly = 58; ly <= 166; ly += 8) {
      pb.rect(64, ly, 7, 2, '#474c57');
      pb.set(65, ly, '#8f97a6');
    }
    // Lower arched iron grain hatch
    for (let y = 148; y <= 170; y++) {
      for (let x = cx - 8; x <= cx + 8; x++) {
        if (y < 154 && Math.hypot((x - cx) / 8, (y - 154) / 6) > 1.0) continue;
        pb.set(x, y, (Math.abs(x - cx) >= 6 || y === 170) ? '#4f5561' : '#767e8c');
      }
    }
    pb.rect(cx + 3, 159, 2, 3, '#383d47');

    // Ribbed Hemispherical Domed Steel Cap + Cupola Vent Finial! (zero scanline gaps!)
    for (let y = 16; y <= 52; y++) {
      const f = (y - 16) / 36;
      const half = Math.round(Math.sin(f * Math.PI * 0.5) * 33);
      for (let x = cx - half; x <= cx + half; x++) {
        const u = (x - cx) / Math.max(1, half);
        const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 3 * f);
        const rib = Math.abs(Math.round(u * 4) - u * 4) < 0.09;
        let col = u < -0.32 ? '#dae2ed' : (u > 0.38 ? '#6d7585' : '#9ea7b5');
        if (rib) col = '#5a616e';
        if (winter && y < 39 + Math.sin(x * 0.25) * 2) col = y < 28 ? '#ffffff' : '#dceef9';
        pb.set(x, y + sag, col);
        pb.set(x, y + sag + 1, col);
      }
    }
    // Curved dome rim lip + cupola vent
    for (let x = cx - 33; x <= cx + 33; x++) {
      const u = (x - cx) / 33;
      const sag = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 3);
      pb.rect(x, 51 + sag, 1, 3, '#5e6573');
    }
    pb.rect(cx - 5, 9, 10, 8, '#7a8291');
    pb.rect(cx - 7, 7, 14, 3, winter ? '#ffffff' : '#c4ccd9');
    pb.rect(cx - 2, 4, 4, 3, '#8f97a6');
    if (spring) pb.dustPetals(16, 52, 313, 12);
    else if (autumn) pb.dustAutumnLeaves(16, 52, 317, 11);

    pb.outline('#323740');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  function buildSAAGate(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 132, h = 128;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 66, groundY = 118;
    drawShadow(ctx, cx, groundY + 1, 56, 8, 0.22);
    const pb = new PixelBuf(w, h);

    // Thick rustic notched orchard timber side posts + diagonal knee braces
    pb.line(24, 58, 42, 34, '#6e4222', 5);
    pb.line(108, 58, 90, 34, '#6e4222', 5);
    for (const px of [14, 106]) {
      pb.rect(px, 34, 12, 84, '#7d4d2a');
      pb.rect(px + 2, 34, 3, 84, '#a36c42');
      pb.rect(px + 9, 34, 3, 84, '#5e371b');
      // Iron strap bands near base & top
      pb.rect(px, 46, 12, 3, '#474652');
      pb.rect(px, 104, 12, 3, '#474652');
    }

    // Arched overhead timber beam
    for (let x = 10; x <= 122; x++) {
      const arch = Math.round(Math.sin(((x - 10) / 112) * Math.PI) * 22);
      pb.rect(x, 32 - arch, 1, 11, '#8c5832');
      pb.rect(x, 32 - arch, 1, 3, '#b57b4e');
      pb.rect(x, 41 - arch, 1, 2, '#5e371b');
      if (winter) pb.rect(x, 29 - arch, 1, 4, x % 5 === 0 ? '#dceef9' : '#ffffff');
    }

    // Hanging iron chains + carved orchard sign with glossy red apple emblem!
    pb.rect(cx - 22, 22, 2, 12, '#3d3c47');
    pb.rect(cx + 20, 22, 2, 12, '#3d3c47');
    pb.rect(cx - 32, 32, 64, 28, '#6e4222');
    pb.rect(cx - 30, 34, 60, 24, '#f5e2ba');
    pb.rect(cx - 29, 34, 58, 2, '#fff5dc');
    // Glossy crimson Sweet Apple Acres apple emblem + leaf!
    pb.ellipse(cx, 47, 8, 7, '#d92b3a');
    pb.ellipse(cx - 2, 45, 4, 3.5, '#ff616f');
    pb.set(cx - 3, 44, '#ffffff');
    pb.rect(cx, 38, 2, 4, '#5c361a');
    pb.ellipse(cx + 4, 39, 3, 2, '#52b768');
    // Subtle wood-burned banner flourishes flanking apple
    pb.rect(cx - 24, 44, 12, 2, '#8c5832');
    pb.rect(cx - 22, 49, 10, 2, '#8c5832');
    pb.rect(cx + 12, 44, 12, 2, '#8c5832');
    pb.rect(cx + 12, 49, 10, 2, '#8c5832');

    if (spring) {
      // Delicate apple-blossom garlands along the timber orchard arch!
      for (const [bx, by] of [[24, 24], [38, 17], [54, 12], [78, 12], [94, 17], [108, 24]]) {
        pb.rect(bx, by, 3, 2, '#5cc248');
        pb.rect(bx, by - 1, 2, 2, '#ffb8dc');
        pb.set(bx + 1, by - 1, '#fff5fa');
      }
    } else if (autumn) {
      // Autumn maple leaves resting on the gate arch + cozy harvest pumpkin by right post!
      for (const [lx, ly, col] of [[26, 23, '#d64b2e'], [42, 16, '#f0be42'], [88, 16, '#e67e28'], [104, 23, '#d64b2e']]) {
        pb.rect(lx, ly, 3, 2, col);
        pb.set(lx, ly, '#ffe073');
      }
      drawPumpkin(pb, 99, groundY - 4, 5);
    }

    pb.outline('#3b2010');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    return { canvas: c, anchorX: cx, anchorY: groundY };
  }

  // =========================================================================
  // M6 HOME #5: FLUTTERSHY'S COTTAGE (~288×268)
  // Faithfully hand-crafted MLP:FiM fairytale Hobbit-tree woodland cottage:
  // - Creamy-butter curved plaster walls laced with crooked organic dark-oak
  //   half-timber beams & thick gnarled twisting tree roots gripping left wall
  //   (with tiny woodland bunny burrow arch tucked under the left root!)
  // - Living undulating green meadow-grass & wildflower roof curving smoothly
  //   over the cottage AND sloping organically ALL THE WAY down the left side
  //   into the grassy hillside!
  // - Cozy round wooden dormer window nestled inside the living grassy dome!
  // - Massive gnarled woodland oak boughs & painterly sunlit leaf clusters
  //   emerging straight through the grassy roof + crooked cobblestone chimney!
  // - 6 adorable colorful miniature wooden birdhouses (including butter-yellow
  //   with perched bluebird!) + blooming wildflower garden beds along walls!
  // =========================================================================
  function buildFluttershyCottage(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 288, h = 268;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 144, groundY = 250;
    drawShadow(ctx, cx, groundY + 2, 122, 20, 0.24);

    const woodPal = spring
      ? { hi: '#c2f774', hi2: '#92e359', mid: '#5fc246', sh: '#3d9436', deep: '#256128', wMid: '#518c6d', wSh: '#356954', wDeep: '#1f4539' }
      : (autumn
        ? { hi: '#ffcf54', hi2: '#f0902e', mid: '#d64b2e', sh: '#a32f1e', deep: '#6b1c15', wMid: '#518c6d', wSh: '#356954', wDeep: '#1f4539' }
        : { hi: '#a3eb63', hi2: '#7ad44e', mid: '#50ab3e', sh: '#358030', deep: '#215426', wMid: '#518c6d', wSh: '#356954', wDeep: '#1f4539' });
    const woodBackPal = spring
      ? { hi: '#78cf52', hi2: '#5cb543', mid: '#3f9137', sh: '#2b6e2d', deep: '#1c4d23', wMid: '#3f735b', wSh: '#2b5747', wDeep: '#1b3b32' }
      : (autumn
        ? { hi: '#db7a2a', hi2: '#bf5124', mid: '#96311c', sh: '#702016', deep: '#4a1410', wMid: '#3f735b', wSh: '#2b5747', wDeep: '#1b3b32' }
        : { hi: '#64b848', hi2: '#4ea13c', mid: '#388234', sh: '#28632b', deep: '#1b4722', wMid: '#3f735b', wSh: '#2b5747', wDeep: '#1b3b32' });
    const canopyOutline = winter ? '#2b4a5e' : (autumn ? '#4a1b14' : '#183d20');

    // LAYER 1: Back Woodland Tree Foliage behind emerging oak boughs!
    const backTree = new PixelBuf(w, h);
    fillPainterlyCanopy(backTree, [
      { x: 64,  y: 86, rx: 42, ry: 30, z: 0, lobes: 7 },
      { x: 196, y: 84, rx: 44, ry: 30, z: 0, lobes: 7 },
      { x: 128, y: 68, rx: 54, ry: 34, z: 1, lobes: 8 },
      { x: 40,  y: 112, rx: 30, ry: 22, z: 0, lobes: 6 },
      { x: 236, y: 110, rx: 32, ry: 22, z: 0, lobes: 6 }
    ], woodBackPal, 151, season, { x0: 6, x1: w - 6, y0: 14, y1: 152 });
    backTree.outline(canopyOutline);

    // LAYER 2: Cottage Curved Plaster Walls, Gnarled Oak Roots & Beams, Grass Hill Slope!
    const pb = new PixelBuf(w, h);

    // Warm Creamy-Butter Slightly Tapered Fairytale Plaster Walls (x: 68..230, y: 152..250)
    for (let y = 152; y <= groundY; y++) {
      const f = (y - 152) / (groundY - 152);
      // Organic slight fairytale flare wider toward ground footing (NOT rigid straight box!)
      const xL = Math.round(74 - f * 8 + Math.sin(f * Math.PI) * 3);
      const xR = Math.round(224 + f * 7 - Math.sin(f * Math.PI) * 2);
      for (let x = xL; x <= xR; x++) {
        const u = (x - 148) / 80;
        let col = '#f8efd6';
        if (y > groundY - 11) {
          // Mossy river-cobble cottage footing
          const blk = ((x >> 3) + (y >> 2)) % 2 === 0;
          col = blk ? '#a6ada2' : '#8d9689';
          if (y === groundY - 11) col = '#6f786c';
        } else if (y < 168) {
          col = '#dfd2b4'; // soft shadow cast under overhanging living grass eaves
        } else if (u > 0.62) {
          col = '#d9cab0';
        } else if (u > 0.34) {
          col = '#ebe0c3';
        } else if (u < -0.52) {
          col = '#fff8e6';
        }
        pb.set(x, y, col);
      }
    }

    // Crooked Organic Dark-Oak Half-Timber Framing & Curved Corner Braces!
    pb.bezierBranch(224, 154, 229, 200, 228, 246, 3.5, 4.2, oakBarkShade);
    pb.bezierBranch(124, 158, 121, 202, 123, 246, 2.5, 2.8, oakBarkShade);
    pb.bezierBranch(174, 158, 177, 202, 175, 246, 2.5, 2.8, oakBarkShade);
    pb.bezierBranch(74, 160, 148, 156, 225, 160, 3.2, 3.2, oakBarkShade);
    // Cute curved fairytale timber knee braces
    pb.bezierBranch(176, 178, 186, 165, 198, 160, 2.2, 2.0, oakBarkShade);
    pb.bezierBranch(122, 178, 112, 165, 100, 160, 2.2, 2.0, oakBarkShade);

    // Living Grassy Meadow Hillock curving organically DOWN the ENTIRE LEFT SIDE into the ground!
    for (let y = 148; y <= groundY; y++) {
      const f = (y - 148) / (groundY - 148);
      // Sweeps gracefully down-left from roof shoulder (x=54) out to meadow toe (x=14)!
      const xL = Math.round(54 - Math.pow(f, 0.78) * 40 + Math.sin(y * 0.14) * 2);
      const xR = Math.round(86 - f * 10 + Math.sin(y * 0.1) * 3);
      for (let x = xL; x <= xR; x++) {
        const relX = (x - xL) / Math.max(1, xR - xL);
        const tuft = Math.sin(x * 0.4 + Math.cos(y * 0.35)) * 0.16;
        const L = -relX * 0.45 + (0.5 - f) * 0.45 + tuft;
        let gc;
        if (winter) {
          gc = L > 0.12 ? '#ffffff' : (L > -0.15 ? '#e0f2fc' : '#a8cfe6');
        } else if (spring) {
          gc = L > 0.25 ? '#a8f070' : (L > -0.05 ? '#75cf55' : (L > -0.32 ? '#4da640' : '#32782e'));
        } else if (autumn) {
          gc = L > 0.25 ? '#e0b956' : (L > -0.05 ? '#c59b49' : (L > -0.32 ? '#9e7430' : '#734f1e'));
        } else {
          gc = L > 0.25 ? '#8ee05c' : (L > -0.05 ? '#61ba45' : (L > -0.32 ? '#439438' : '#2f702b'));
        }
        pb.set(x, y, gc);
      }
    }

    // Thick Gnarled Woodland Tree Trunk & Sprawling Roots FUSED into Left Wall & Wrapping Around Hillock!
    pb.bezierBranch(78, 142, 74, 196, 62, 248, 14, 18, oakBarkShade);
    pb.bezierBranch(66, 212, 46, 224, 24, 248, 10, 5, oakBarkShade);
    pb.bezierBranch(78, 224, 92, 236, 104, 249, 8, 4, oakBarkShade);

    // Cute Tiny Woodland Bunny / Animal Burrow Arch tucked right under the Left Gnarled Root!
    for (let y = 228; y <= 248; y++) {
      for (let x = 44; x <= 62; x++) {
        const dA = Math.hypot((x - 53) / 9, (y - 237) / 9);
        if (y < 237 && dA > 1.0) continue;
        const rim = Math.abs(x - 53) >= 7 || (y < 237 && dA > 0.78);
        pb.set(x, y, rim ? '#7a4d2b' : (y < 239 ? '#472a16' : '#361f10'));
      }
    }
    pb.ellipse(53, 248, 10, 3, '#b0b8ad'); // tiny mossy threshold pebble

    // Charming Rounded Arched Cottage Wooden Door + Tiny Round Window + Mossy Stone Stoop!
    const doorCx = 149;
    pb.ellipse(doorCx, groundY, 22, 5, '#b2bab0');
    pb.ellipse(doorCx - 2, groundY - 1, 16, 3, '#cfd6cc');
    for (let y = 192; y <= groundY - 2; y++) {
      for (let x = doorCx - 17; x <= doorCx + 17; x++) {
        const dx = x - doorCx, dy = y - 209;
        const dA = Math.hypot(dx / 17, dy / 17);
        if (y < 209 && dA > 1.0) continue;
        const frame = Math.abs(dx) >= 14 || (y < 209 && dA > 0.80);
        let col;
        if (frame) col = dx < 0 ? '#855530' : '#5e391e';
        else col = ((dx + 18) % 5 === 0) ? '#734625' : (dx < -4 ? '#ad7449' : '#96613b');
        pb.set(x, y, col);
      }
    }
    // Cute round cottage door peephole window + iron strap hinges + brass latch
    pb.ellipse(doorCx, 212, 6, 6, '#59361d');
    pb.ellipse(doorCx, 212, 4.5, 4.5, '#fff5bd');
    pb.rect(doorCx, 208, 1, 9, '#59361d');
    pb.rect(doorCx - 4, 212, 9, 1, '#59361d');
    pb.rect(doorCx - 13, 224, 8, 2, '#3d3942');
    pb.rect(doorCx - 13, 238, 7, 2, '#3d3942');
    pb.rect(doorCx + 9, 229, 3, 3, '#f5ca42');

    // Cozy Leaded Cottage Windows with Pastel Sage Shutters & Blooming Flower Windowboxes!
    for (const wx of [102, 198]) {
      // Pastel sage-mint cottage shutters
      for (const sx of [wx - 17, wx + 12]) {
        pb.rect(sx, 184, 6, 26, '#5da372');
        pb.rect(sx + 1, 185, 4, 24, '#7dc491');
        pb.rect(sx + 2, 190, 2, 3, '#447d54'); // cute tiny cutout
        pb.rect(sx + 2, 198, 2, 6, '#447d54');
      }
      drawArchedWindow(pb, wx, 181, 11, 29, '#6e4729', '#fff6c4', '#ffd361', {
        glassLo: '#f0ac3e', glint: true, winter
      });
      // Wooden flower windowbox overflowing with seasonal blossoms!
      pb.rect(wx - 13, 210, 27, 6, '#87542e');
      pb.rect(wx - 14, 209, 29, 2, '#b0764a');
      for (let fx = wx - 11; fx <= wx + 11; fx += 4) {
        const leafC = winter ? '#53826b' : (autumn ? '#9e7330' : (spring ? '#59c24c' : '#4aa844'));
        pb.ellipse(fx, 207, 3, 2.5, leafC);
        if (winter) {
          pb.rect(fx - 1, 205, 3, 2, '#ffffff');
        } else if (autumn) {
          const fc = ['#e66c24', '#f2be38', '#c9382b', '#ffe082'][Math.abs(fx) % 4];
          pb.rect(fx - 1, 205, 2, 2, fc);
        } else if (spring) {
          const fc = ['#ff78b8', '#ffe84d', '#cf94ff', '#ffffff'][Math.abs(fx) % 4];
          pb.rect(fx - 1, 204, 2, 3, fc);
        } else {
          const fc = ['#ff85c2', '#ffe459', '#7ad8ff', '#d499ff'][Math.abs(fx) % 4];
          pb.rect(fx - 1, 205, 2, 2, fc);
        }
      }
    }

    // Lush Blooming Wildflower / Autumn Mum Garden Beds hugging Cottage Base!
    const flCols = spring
      ? ['#ff75b5', '#ffe84d', '#d194ff', '#ffffff', '#ff9cd2']
      : (autumn
        ? ['#d64b2e', '#e67e28', '#f0be42', '#ffdf78', '#c43b24']
        : ['#ff7eb8', '#ffe459', '#7ad8ff', '#d499ff', '#ffffff']);
    for (let fx = 28; fx <= 228; fx += 12) {
      if (fx > 122 && fx < 172) continue;
      if (fx > 38 && fx < 66) continue;
      const bedDark = winter ? '#4a7d5c' : (autumn ? '#8f6628' : (spring ? '#49a840' : '#3a8c36'));
      const bedLit  = winter ? '#e8f6ff' : (autumn ? '#c4943a' : (spring ? '#85e05e' : '#6ecc4e'));
      pb.ellipse(fx + 3, groundY - 2, 7, 4.5, bedDark);
      pb.ellipse(fx + 2, groundY - 5, 5, 3, bedLit);
      if (!winter) {
        pb.rect(fx, groundY - 6, 2, 2, flCols[(fx / 12 | 0) % flCols.length]);
        pb.rect(fx + 5, groundY - 5, 2, 2, flCols[((fx / 12 | 0) + 2) % flCols.length]);
      } else {
        pb.rect(fx + 1, groundY - 6, 3, 2, '#ffffff');
      }
    }
    if (autumn) {
      drawPumpkin(pb, 126, groundY - 4, 5);
      drawPumpkin(pb, 174, groundY - 3, 4);
    }

    // LAYER 3: LIVING UNDULATING GRASS & WILDFLOWER ROOF + EMERGING WOODLAND OAK BOUGHS & CANOPY!
    const roofCanopy = new PixelBuf(w, h);

    // First sculpt the thick rolling Hobbit Living-Grass Roof Dome spanning left hillock -> right eaves!
    const grassRoofClusters = [
      { x: 56,  y: 146, rx: 38, ry: 22, z: 1, lobes: 6 },
      { x: 96,  y: 136, rx: 46, ry: 28, z: 2, lobes: 7 },
      { x: 150, y: 128, rx: 58, ry: 36, z: 2, lobes: 8 },
      { x: 204, y: 140, rx: 46, ry: 26, z: 2, lobes: 7 },
      { x: 234, y: 154, rx: 28, ry: 18, z: 1, lobes: 6 },
      { x: 118, y: 152, rx: 42, ry: 20, z: 3, lobes: 7 },
      { x: 182, y: 154, rx: 40, ry: 19, z: 3, lobes: 7 }
    ];
    const grassRoofPal = spring
      ? { hi: '#c2fa78', hi2: '#94e35d', mid: '#63c248', sh: '#419638', deep: '#29662a', wMid: '#92c4de', wSh: '#477d5c', wDeep: '#28523d' }
      : (autumn
        ? { hi: '#ebca65', hi2: '#d4aa4c', mid: '#b58636', sh: '#8c5f24', deep: '#613e18', wMid: '#92c4de', wSh: '#477d5c', wDeep: '#28523d' }
        : { hi: '#a6ed68', hi2: '#80d651', mid: '#56b340', sh: '#3a8a32', deep: '#245e27', wMid: '#92c4de', wSh: '#477d5c', wDeep: '#28523d' });
    fillPainterlyCanopy(roofCanopy, grassRoofClusters, grassRoofPal, 163, season, { x0: 14, x1: 268, y0: 88, y1: 176 });

    // Little wildflowers (spring/summer) or crisp fallen maple leaves (autumn) tucked into the living grass roof!
    if (!winter) {
      for (const [fx, fy, ci] of [
        [44, 148, 0], [74, 134, 1], [108, 126, 2], [190, 132, 0],
        [222, 148, 1], [86, 152, 4], [212, 154, 3], [174, 118, 1],
        ...(spring || autumn ? [[62, 142, 2], [122, 148, 0], [198, 144, 1], [236, 154, 0]] : [])
      ]) {
        roofCanopy.rect(fx, fy, 2, 2, flCols[ci % flCols.length]);
        if (!autumn) roofCanopy.set(fx, fy, '#ffffff');
      }
    }

    // Cozy Round Wooden Dormer Window nestled RIGHT INSIDE the Rolling Grassy Roof Dome!
    const dx = 148, dy = 136;
    // Lush arched grass brow curving right over top of the round dormer!
    roofCanopy.ellipse(dx, dy - 7, 19, 13, winter ? '#e8f6ff' : (autumn ? '#b58636' : (spring ? '#7be054' : '#6bc748')));
    roofCanopy.ellipse(dx - 2, dy - 9, 15, 9, winter ? '#ffffff' : (autumn ? '#e3bf5c' : (spring ? '#b5f570' : '#96e35f')));
    // Round carved oak dormer frame & glowing warm 4-pane glass!
    roofCanopy.ellipse(dx, dy, 14, 14, '#5e391e');
    roofCanopy.ellipse(dx, dy, 12, 12, '#9c663b');
    roofCanopy.ellipse(dx, dy, 9.5, 9.5, '#ffd461');
    roofCanopy.ellipse(dx - 1, dy - 2, 7.5, 6, '#fff7c4');
    roofCanopy.rect(dx, dy - 9, 1, 19, '#6e4324');
    roofCanopy.rect(dx - 9, dy, 19, 1, '#6e4324');
    roofCanopy.rect(dx - 12, dy + 12, 25, 4, '#8c5832');
    roofCanopy.rect(dx - 12, dy + 12, 25, 1, '#c48d5e');

    // LAYER 4: MASSIVE GNARLED WOODLAND OAK BOUGHS + UNOBSTRUCTED CROOKED COBBLESTONE CHIMNEY + CANOPY!
    const fgTree = new PixelBuf(w, h);

    // Massive Gnarled Oak Limbs curving organically UPWARD & OUTWARD out of the Living Grass Roof!
    fgTree.bezierBranch(120, 122, 84, 94,  32, 118, 12, 4.5, oakBarkShade);   // graceful arched left birdhouse bough!
    fgTree.bezierBranch(138, 116, 178, 86, 256, 118, 11, 4.5, oakBarkShade);  // graceful arched right birdhouse bough!
    fgTree.bezierBranch(124, 114, 108, 78, 82, 50,  11, 4.5, oakBarkShade);   // upper-left crown limb
    fgTree.bezierBranch(138, 112, 152, 78, 174, 52, 10, 4.5, oakBarkShade);   // upper-right crown limb

    // Sculpted Painterly Woodland Oak Foliage Crown floating over the emerging boughs!
    // Drapes lush foreground scalloped foliage clusters naturally OVER parts of the curved
    // oak boughs (upper edge, mid-arch, central fork & outer tips) so the branches weave
    // organically through the leaves while keeping the round dormer & chimney unobstructed!
    const topCanopy = new PixelBuf(w, h);
    fillPainterlyCanopy(topCanopy, [
      { x: 42,  y: 96, rx: 32, ry: 22, z: 1, lobes: 6 },
      { x: 250, y: 102, rx: 28, ry: 20, z: 1, lobes: 6 },
      // Foreground weaving foliage draped across parts of the thick arched boughs!
      { x: 74,  y: 96, rx: 24, ry: 15, z: 4, lobes: 6 },
      { x: 106, y: 109, rx: 19, ry: 13, z: 5, lobes: 5 },
      { x: 132, y: 98, rx: 24, ry: 15, z: 4, lobes: 6 },
      { x: 152, y: 101, rx: 18, ry: 12, z: 5, lobes: 5 },
      { x: 182, y: 104, rx: 20, ry: 14, z: 5, lobes: 6 },
      { x: 46,  y: 114, rx: 16, ry: 11, z: 4, lobes: 5 },
      { x: 248, y: 112, rx: 16, ry: 11, z: 4, lobes: 5 },
      // Upper crown clusters
      { x: 86,  y: 70, rx: 40, ry: 28, z: 2, lobes: 7 },
      { x: 172, y: 70, rx: 38, ry: 26, z: 2, lobes: 7 },
      { x: 130, y: 74, rx: 44, ry: 28, z: 3, lobes: 7 },
      { x: 100, y: 44, rx: 38, ry: 25, z: 4, lobes: 7 },
      { x: 162, y: 46, rx: 35, ry: 24, z: 4, lobes: 7 },
      { x: 130, y: 34, rx: 40, ry: 25, z: 5, lobes: 8 }
    ], woodPal, 177, season, { x0: 10, x1: w - 10, y0: 6, y1: 128 });
    if (spring) {
      for (const [bx, by] of [[44, 94], [84, 68], [102, 42], [130, 32], [164, 44], [176, 70], [248, 100], [128, 74]]) {
        topCanopy.rect(bx, by, 3, 2, '#ffb8dc');
        topCanopy.set(bx + 1, by - 1, '#fff5fa');
      }
    } else if (autumn) {
      for (const [lx, ly] of [[46, 94], [88, 66], [104, 42], [134, 30], [164, 46], [178, 72], [246, 100]]) {
        topCanopy.ellipse(lx, ly, 4, 2.5, '#ffe059');
        topCanopy.set(lx - 1, ly - 1, '#fff4a6');
      }
    }

    // Crooked Rustic Cobblestone Chimney rising PROUDLY & UNOBSTRUCTED out of right grass roof slope!
    const chimneyLayer = new PixelBuf(w, h);
    chimneyLayer.fillPoly([[202, 134], [226, 134], [231, 52], [208, 52]], (x, y) => {
      const row = Math.floor(y / 6);
      const seam = (y % 6 === 0) || ((x + (row % 2) * 5) % 10 === 0);
      const mid = 216 + (134 - y) * 0.04;
      if (seam) return '#635b52';
      if (x < mid - 5) return '#dbd3c7';
      if (x > mid + 5) return '#857b70';
      return ((row + (x >> 3)) % 2 === 0) ? '#c2b9ab' : '#ada395';
    });
    chimneyLayer.rect(204, 48, 30, 6, '#8a8075');
    chimneyLayer.rect(205, 48, 28, 2, '#e0d9ce');
    if (winter) chimneyLayer.rect(205, 45, 28, 4, '#ffffff');
    // Cozy mossy base collar where cobblestone chimney meets living grass roof!
    chimneyLayer.ellipse(214, 134, 15, 4, winter ? '#e8f6ff' : (autumn ? '#9e7028' : '#4fa83d'));
    chimneyLayer.ellipse(212, 133, 10, 2.5, winter ? '#ffffff' : (autumn ? '#d4a646' : '#7ad44e'));

    // SIX Adorable Colorful Miniature Wooden Birdhouses hanging from branches & eaves!
    const birdLayer = new PixelBuf(w, h);
    // 1. Butter-yellow birdhouse on far-left bough (hopping/singing bluebird animated in animPatches when !winter!)
    drawBirdhouse(birdLayer, 24, 138, '#ffe366', '#d6b031', '#8c5832', '#b87d4b', 18, season);
    // 2. Sky-blue birdhouse on upper-left bough
    drawBirdhouse(birdLayer, 54, 116, '#7ad8fa', '#4bb0d9', '#9c5a44', '#c77c61', 11, season);
    // 3. Soft-pink birdhouse hanging near left grass eave
    drawBirdhouse(birdLayer, 78, 150, '#ff99c8', '#d96a9e', '#7a4d2c', '#a87047', 12, season);
    // 4. Mint-green birdhouse hanging on right bough
    drawBirdhouse(birdLayer, 232, 134, '#88e3a8', '#54b878', '#8c5832', '#b57b4e', 14, season);
    // 5. Lavender birdhouse hanging on far-right bough
    drawBirdhouse(birdLayer, 256, 146, '#d4a6ff', '#a270d9', '#7a4d2c', '#a87047', 22, season);
    // 6. Warm peach birdhouse perched high in sunlit oak crown!
    drawBirdhouse(birdLayer, 170, 82, '#ffbe85', '#d98f54', '#5c9c56', '#82c778', 8, season);

    pb.outline('#382316');
    roofCanopy.outline(winter ? '#2e4e63' : (autumn ? '#4f3214' : '#1f4520'));
    fgTree.outline('#3b281c');
    topCanopy.outline(canopyOutline);
    chimneyLayer.outline('#473f38');
    birdLayer.outline('#3b2416');

    ctx.drawImage(backTree.toCanvas(), 0, 0);
    ctx.drawImage(pb.toCanvas(), 0, 0);
    ctx.drawImage(roofCanopy.toCanvas(), 0, 0);
    ctx.drawImage(fgTree.toCanvas(), 0, 0);
    ctx.drawImage(chimneyLayer.toCanvas(), 0, 0);
    ctx.drawImage(topCanopy.toCanvas(), 0, 0);
    ctx.drawImage(birdLayer.toCanvas(), 0, 0);

    const animPatches = [];
    // Charming 12-frame pixel bluebird hopping, fluttering & singing a floating 3×4 ♪ note (non-winter!)
    if (!winter) {
      const birdFrames = [];
      const hopSeq =  [0, 0, -2, -1, 0, 0, 0, 0, 0, 0, 0, 0];
      const headSeq = [0, 0,  0,  0, -1, -1, -1, 0, 0, 0, 1, 0];
      const wingUp =  [0, 0,  1,  1, 0, 1, 0, 1, 0, 0, 0, 0];
      const notePts = [[1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [0, 3], [1, 3]]; // crisp 3×4 ♪!
      for (let f = 0; f < 12; f++) {
        const bpb = new PixelBuf(26, 22);
        const hopY = hopSeq[f];
        const headDy = headSeq[f];
        const wUp = wingUp[f];
        const singing = (f === 5 || f === 6);
        const tailUp = (f === 2 || f === 5 || f === 10);

        // Cute pixel bluebird perched on butter-yellow birdhouse roof (world 24..37, 126..133)
        bpb.ellipse(10, 16 + hopY, 3.5, 2.5, '#47b8f5');
        bpb.rect(5, 16 + hopY + (tailUp ? -1 : 0), 3, 1, '#3196d4');
        if (wUp) {
          bpb.rect(7, 13 + hopY, 4, 2, '#7ce0ff');
          bpb.set(8, 12 + hopY, '#b8f0ff');
        } else {
          bpb.rect(8, 15 + hopY, 3, 2, '#2d93d1');
        }
        bpb.ellipse(13, 14 + hopY + headDy, 2.5, 2, '#6ed0ff');
        bpb.set(16, 14 + hopY + headDy, '#ffae38');
        if (singing) bpb.set(16, 13 + hopY + headDy, '#ffd066');
        bpb.set(13, 14 + hopY + headDy, '#1e2430');
        if (hopY === 0) {
          bpb.set(10, 18, '#d98a2b');
          bpb.set(12, 18, '#d98a2b');
        }
        bpb.outline('#3b2416');

        // Briefly float a crisp 3×4 pixel musical note (♪) upward as the bluebird chirps!
        if (f >= 5 && f <= 8) {
          const step = f - 5;
          const nx = 18 + Math.floor(step * 0.7);
          const ny = 9 - step * 2;
          const noteCol = (step === 3) ? '#fff6cc' : '#ffe459';
          // Subtle 1px dark contrast shadow underneath note so ♪ pops cleanly over foliage
          for (const [dxN, dyN] of notePts) {
            bpb.set(nx + dxN + 1, ny + dyN + 1, '#3b2416');
          }
          for (const [dxN, dyN] of notePts) {
            bpb.set(nx + dxN, ny + dyN, (dyN === 0 && dxN === 1) ? '#ffffff' : noteCol);
          }
        }
        birdFrames.push(bpb.toCanvas());
      }
      animPatches.push({ x: 20, y: 114, frames: birdFrames, fps: 6 });
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches,
      glowPoints: [
        { x: 102, y: 196, r: 30 },
        { x: 198, y: 196, r: 30 },
        { x: dx, y: dy, r: 28 },
        { x: doorCx, y: 212, r: 18 }
      ],
      smokePoints: [
        { x: 219, y: 47, color: '#f4f8fc' }
      ]
    };
  }

  // =========================================================================
  // M6 HOME #6: RAINBOW DASH'S CLOUDOMINIUM (~328×278)
  // Palatial Greco-Roman Classical Cloud Temple Mansion sculpted from luminous
  // curled white & sky-blue clouds:
  // - Sweeping giant 6-color rainbow arch behind palace + inner wing rainbow arcs
  // - Multi-tiered sculpted cloud island terraces with dramatic cloud curls
  // - Grand central Ionic-columned Greek Temple Portico + classical triangular
  //   pediment embossed with vibrant golden/red lightning-bolt crest + cloud domes
  // - Left & Right open-air colonnade cloud wings + twin classical cloud turrets!
  // - Twin wide shimmering liquid-rainbow waterfalls pouring from sculpted
  //   cloud balcony basins down into billowing misty cloud-spray pools!
  // =========================================================================
  function buildCloudHouse(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 328, h = 278;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 164, groundY = 264;

    const pb = new PixelBuf(w, h);
    const rbCols = ['#ff4757', '#ff9b3d', '#ffe44d', '#5fd45f', '#4aa8ff', '#9b5de5'];

    // 1. SWEEPING GIANT 6-COLOR RAINBOW ARCH BEHIND THE PALACE + TWIN INNER WING ARCS!
    // Main grand outer rainbow arch (zero pixel gaps!)
    for (let y = 10; y <= 154; y++) {
      for (let x = 14; x <= 314; x++) {
        const dx = x - cx;
        const dy = 148 - y;
        if (dy < 0) continue;
        const dist = Math.hypot(dx / 1.14, dy);
        const outerR = 128;
        const bandW = 4.6;
        if (dist <= outerR && dist > outerR - bandW * 6) {
          const band = Math.min(5, Math.floor((outerR - dist) / bandW));
          pb.set(x, y, rbCols[band]);
        }
      }
    }
    // Delicate secondary inner rainbow arcs linking central palace to left & right wing turrets!
    for (const [acx, dir] of [[cx - 72, -1], [cx + 72, 1]]) {
      for (let y = 66; y <= 122; y++) {
        for (let x = acx - 42; x <= acx + 42; x++) {
          const dx = x - acx;
          const dy = 122 - y;
          if (dy < 0) continue;
          const dist = Math.hypot(dx, dy);
          if (dist <= 38 && dist > 23) {
            const band = Math.min(5, Math.floor((38 - dist) / 2.5));
            pb.set(x, y, rbCols[band]);
          }
        }
      }
    }

    // Helper for sculpted 3D cumulus cloud mass with crisp bright white tops & sky-blue shadow rolls!
    const fillCloudMass = (puffs, bounds) => {
      for (let y = bounds.y0; y <= bounds.y1; y++) {
        for (let x = bounds.x0; x <= bounds.x1; x++) {
          let best = null, bestZ = -99, bestD = 2.0;
          for (let i = 0; i < puffs.length; i++) {
            const p = puffs[i];
            const nx = (x - p.x) / p.rx, ny = (y - p.y) / p.ry;
            const d2 = nx * nx + ny * ny;
            if (d2 <= 1.0) {
              const pz = p.z || 0;
              if (pz > bestZ || (pz === bestZ && d2 < bestD)) { bestZ = pz; bestD = d2; best = p; }
            }
          }
          if (!best) continue;
          const nx = (x - best.x) / best.rx;
          const ny = (y - best.y) / best.ry;
          const L = -nx * 0.28 - ny * 0.82;
          let col = autumn ? '#fffaf0' : '#ffffff';
          if (L < -0.46) col = winter ? '#7bb4e3' : (autumn ? '#b59db8' : (spring ? '#8ec6f2' : '#84bae8'));
          else if (L < -0.14) col = winter ? '#a6d2f5' : (autumn ? '#d9c4d6' : (spring ? '#bce2fc' : '#b2daf8'));
          else if (L < 0.18) col = autumn ? '#f5e8dd' : '#e2f3ff';
          pb.set(x, y, col);
        }
      }
    };

    // 2. MULTI-TIERED SCULPTED CLOUD ISLAND FOUNDATION WITH DRAMATIC ROLLING CLOUD CURLS!
    fillCloudMass([
      // Deep lower terrace belly clouds
      { x: cx - 102, y: 184, rx: 46, ry: 22, z: 0 },
      { x: cx + 102, y: 184, rx: 46, ry: 22, z: 0 },
      { x: cx - 54,  y: 194, rx: 56, ry: 24, z: 0 },
      { x: cx + 54,  y: 194, rx: 56, ry: 24, z: 0 },
      { x: cx,       y: 198, rx: 64, ry: 26, z: 1 },
      // Middle dramatic rolling cumulus puffs
      { x: cx - 122, y: 168, rx: 38, ry: 20, z: 2 },
      { x: cx + 122, y: 168, rx: 38, ry: 20, z: 2 },
      { x: cx - 78,  y: 174, rx: 44, ry: 22, z: 2 },
      { x: cx + 78,  y: 174, rx: 44, ry: 22, z: 2 },
      { x: cx - 32,  y: 178, rx: 46, ry: 22, z: 3 },
      { x: cx + 32,  y: 178, rx: 46, ry: 22, z: 3 },
      { x: cx,       y: 174, rx: 58, ry: 22, z: 3 },
      // Sculpted cloud balcony fountain basins framing the rainbow waterfall spills!
      { x: 56,       y: 172, rx: 24, ry: 11, z: 4 },
      { x: 272,      y: 172, rx: 24, ry: 11, z: 4 }
    ], { x0: 4, x1: w - 4, y0: 146, y1: 226 });

    // Sculpted cloud scroll-curl highlight arcs on terrace front!
    pb.bezierBranch(cx - 86, 186, cx - 64, 198, cx - 44, 188, 2.2, 1.5, () => '#84bae8');
    pb.bezierBranch(cx + 86, 186, cx + 64, 198, cx + 44, 188, 2.2, 1.5, () => '#84bae8');
    pb.bezierBranch(cx - 26, 194, cx, 206, cx + 26, 194, 2.4, 1.8, () => '#84bae8');

    // 3. TWIN CONTINUOUS WIDE SHIMMERING LIQUID-RAINBOW WATERFALLS POURING OVER FRONT LEDGES!
    // Drawn continuously in front of the cloud terrace lip from the sculpted cloud fountain basins
    // all the way down into billowing misty cloud-spray pools! (ZERO gap!)
    for (const wx of [44, 260]) {
      // Sculpted curved white cloud basin spout behind/flanking top of waterfall
      pb.ellipse(wx + 12, 169, 17, 5, '#b2daf8');
      pb.ellipse(wx + 12, 167, 16, 4.5, '#ffffff');
      // Continuous shimmering 6-band liquid rainbow cascade!
      for (let y = 168; y <= 258; y++) {
        const f = (y - 168) / 90;
        // Slight organic waterfall widening + crest curve at lip
        const crestCurve = y < 176 ? Math.round((176 - y) * 0.2) : 0;
        const flare = Math.round(f * 3);
        for (let b = 0; b < 6; b++) {
          const bx0 = wx - flare + crestCurve + b * 4;
          const bw = 4 + (b === 5 ? flare : 0);
          const shimmer = Math.sin(y * 0.34 + b * 1.35) + Math.cos(y * 0.14 - b) * 0.4;
          const col = (shimmer > 0.90 || y > 249 || y === 168) ? '#ffffff' : (shimmer > 0.50 ? '#e8faff' : rbCols[b]);
          pb.rect(bx0, y, bw, 1, col);
        }
        // Crisp 1px misty white foam edge framing waterfall cascade against lower clouds
        if (y >= 172 && y <= 212) {
          pb.set(wx - flare - 1, y, '#ffffff');
          pb.set(wx + 24 + flare, y, '#ffffff');
        }
      }
      // Dramatic billowing misty cloud-spray pools at base of each rainbow waterfall!
      pb.ellipse(wx + 12, 258, 28, 10, '#a3d3f5');
      pb.ellipse(wx - 6, 256, 15, 8, '#c7e8fc');
      pb.ellipse(wx + 30, 256, 15, 8, '#c7e8fc');
      pb.ellipse(wx + 12, 254, 24, 8, '#e3f5ff');
      pb.ellipse(wx + 4, 251, 14, 5.5, '#ffffff');
      pb.ellipse(wx + 20, 252, 12, 5, '#ffffff');
    }

    // 4. LEFT & RIGHT OPEN-AIR CLASSICAL COLONNADE CLOUD WINGS + TWIN CLOUD TURRETS!
    const drawCloudWing = (x0, wingW, turretCx) => {
      // Elevated cloud gallery platform
      pb.rect(x0 - 2, 158, wingW + 4, 6, '#e2f3ff');
      pb.rect(x0, 155, wingW, 4, '#ffffff');
      // Recessed open-air sky gallery backdrop
      pb.rect(x0 + 4, 112, wingW - 8, 44, '#cfeaff');
      pb.rect(x0 + 8, 118, wingW - 16, 37, '#99d6fa');
      // Arched colonnade gallery openings
      const midX = x0 + Math.floor(wingW / 2);
      for (const ax of [midX - 14, midX + 14]) {
        for (let y = 122; y <= 154; y++) {
          for (let x = ax - 7; x <= ax + 7; x++) {
            if (y < 129 && Math.hypot((x - ax) / 7, (y - 129) / 7) > 1.0) continue;
            pb.set(x, y, y < 136 ? '#73c8f7' : '#57b5ed');
          }
        }
      }
      // Three slender fluted Ionic cloud wing columns!
      for (const colX of [x0 + 3, midX - 4, x0 + wingW - 11]) {
        pb.rect(colX, 112, 8, 44, '#ffffff');
        pb.rect(colX + 2, 114, 1, 40, '#d6eefc');
        pb.rect(colX + 6, 112, 2, 44, '#aed8f7');
        pb.rect(colX - 2, 110, 12, 4, '#ffffff');
        pb.ellipse(colX - 1, 113, 2.5, 2.5, '#d6eefc');
        pb.ellipse(colX + 9, 113, 2.5, 2.5, '#aed8f7');
      }
      // Classical sculpted wing cornice
      pb.rect(x0 - 3, 104, wingW + 6, 7, '#ffffff');
      pb.rect(x0 - 3, 108, wingW + 6, 3, '#c7e6fc');

      // Classical Cloud Turret Dome crowning outer corner of each wing!
      fillCloudMass([
        { x: turretCx - 12, y: 98, rx: 14, ry: 10, z: 1 },
        { x: turretCx + 12, y: 98, rx: 14, ry: 10, z: 1 },
        { x: turretCx,      y: 88, rx: 19, ry: 15, z: 2 },
        { x: turretCx,      y: 76, rx: 10, ry: 9,  z: 3 }
      ], { x0: turretCx - 28, x1: turretCx + 28, y0: 66, y1: 108 });
      // Tiny golden spire finial on each cloud turret!
      pb.rect(turretCx - 1, 64, 2, 8, '#ffe066');
      pb.set(turretCx, 63, '#ffffff');
    };

    drawCloudWing(46, 62, 66);
    drawCloudWing(220, 62, 262);

    // 5. GRAND CENTRAL GRECO-ROMAN CLOUD TEMPLE PORTICO + BILLOWING CLOUD DOMES!
    // Layered cumulus domes billowing behind & above the central temple pediment!
    fillCloudMass([
      { x: cx - 54, y: 74, rx: 28, ry: 18, z: 1 },
      { x: cx + 54, y: 74, rx: 28, ry: 18, z: 1 },
      { x: cx - 28, y: 54, rx: 32, ry: 20, z: 2 },
      { x: cx + 28, y: 54, rx: 32, ry: 20, z: 2 },
      { x: cx,      y: 44, rx: 38, ry: 22, z: 3 }
    ], { x0: cx - 88, x1: cx + 88, y0: 20, y1: 96 });

    // Stepped grand cloud-temple portico stylobate & entrance steps
    pb.rect(cx - 66, 166, 132, 6, '#c7e6fc');
    pb.rect(cx - 62, 161, 124, 5, '#e6f5ff');
    pb.rect(cx - 58, 156, 116, 5, '#ffffff');

    // Main luminous marble-cloud palace facade wall
    pb.rect(cx - 58, 92, 116, 66, '#f0f9ff');
    pb.rect(cx - 52, 98, 104, 58, '#d4ecfc');

    // Flanking tall arched palace sky-windows
    drawArchedWindow(pb, cx - 37, 112, 8, 28, '#8ec6eb', '#bff0ff', '#72caf5', { glint: true });
    drawArchedWindow(pb, cx + 37, 112, 8, 28, '#8ec6eb', '#bff0ff', '#72caf5', { glint: true });

    // Grand Central Arched Cloud Palace Entryway!
    for (let y = 108; y <= 156; y++) {
      for (let x = cx - 18; x <= cx + 18; x++) {
        const dA = Math.hypot((x - cx) / 18, (y - 126) / 18);
        if (y < 126 && dA > 1.0) continue;
        const rim = Math.abs(x - cx) >= 15 || (y < 126 && dA > 0.82);
        let col = rim ? '#ffffff' : (y < 130 ? '#85d6ff' : '#57b5ed');
        if (!rim && (x - cx) + (y - 108) === -4) col = '#e6f9ff';
        pb.set(x, y, col);
      }
    }

    // Four Monumental Fluted White Ionic Cloud Columns with Swirling Volute Capitals!
    for (const colX of [cx - 59, cx - 28, cx + 18, cx + 49]) {
      pb.rect(colX, 94, 11, 64, '#ffffff');
      pb.rect(colX + 3, 96, 1, 60, '#d6eefc');
      pb.rect(colX + 6, 96, 1, 60, '#bfe2fa');
      pb.rect(colX + 8, 94, 3, 64, '#a6d2f5');
      // Swirling Ionic Volute Capital scrolls!
      pb.rect(colX - 3, 91, 17, 5, '#ffffff');
      pb.ellipse(colX - 2, 96, 3.5, 3.5, '#e2f3ff');
      pb.set(colX - 2, 96, '#84bae8'); // spiral scroll center!
      pb.ellipse(colX + 12, 96, 3.5, 3.5, '#bfe2fa');
      pb.set(colX + 12, 96, '#6ca4d6');
      // Molded Attic column base
      pb.rect(colX - 2, 154, 15, 4, '#d6eefc');
      pb.rect(colX - 1, 154, 13, 1, '#ffffff');
    }

    // Grand Classical Triangular Greek Pediment + Entablature Molding! (y: 54..93)
    pb.rect(cx - 67, 87, 134, 6, '#ffffff');
    pb.rect(cx - 65, 91, 130, 2, '#b2daf8');
    // Outer white pediment cornice triangle + recessed sky-blue tympanum
    pb.fillPoly([[cx, 54], [cx - 72, 88], [cx + 72, 88]], (x, y) => {
      const f = (y - 54) / 34;
      const half = f * 72;
      const isMold = Math.abs(x - cx) >= half - 5 || y >= 84 || y <= 59;
      if (isMold) return (y < 70 || x < cx) ? '#ffffff' : '#dceffa';
      return y < 74 ? '#c7e8fc' : '#aed8f7';
    });

    // RAINBOW DASH'S SIGNATURE GOLDEN & RED LIGHTNING-BOLT CREST EMBOSSED ON PEDIMENT!
    pb.ellipse(cx, 73, 13, 11, '#ffffff');
    pb.ellipse(cx, 73, 11, 9, '#4ba8e8');
    pb.ellipse(cx - 1, 71, 8, 5, '#73c6f7');
    // Crisp tri-color jagged lightning bolt (crimson/gold/sky-white; sparkles animated in animPatches!)
    pb.fillPoly([[cx + 5, 62], [cx - 5, 73], [cx + 1, 73], [cx + 7, 62]], '#ffdf40');
    pb.fillPoly([[cx - 5, 72], [cx + 6, 72], [cx + 4, 75], [cx - 3, 75]], '#fff5a6');
    pb.fillPoly([[cx + 1, 74], [cx + 6, 74], [cx - 4, 84], [cx - 1, 74]], '#ff4757');
    pb.set(cx + 3, 64, '#ffffff');

    // Sculpted cloud acrotérion crest curls atop pediment apex & corners!
    pb.ellipse(cx, 52, 7, 5, '#ffffff');
    pb.ellipse(cx - 70, 86, 6, 4, '#ffffff');
    pb.ellipse(cx + 70, 86, 6, 4, '#ffffff');

    pb.outline('#5a8db8');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Build cascading 6-frame liquid-rainbow waterfall & churning mist spray base patch!
    const buildRainbowFallPatch = (wx, px0, phase) => {
      const py0 = 165, pw = 84, ph = 108;
      const lwx = wx - px0;
      const frames = [];
      for (let f = 0; f < 6; f++) {
        const wpb = new PixelBuf(pw, ph);
        const tPhase = (f / 6) * Math.PI * 2;
        // Subtle foam crest ripple at cloud spout lip
        const lipShift = (f % 3 === 1) ? 1 : (f % 3 === 2 ? -1 : 0);
        wpb.rect(lwx + 2 + lipShift, 2, 18, 2, '#ffffff');

        // Continuously downward-scrolling shimmering 6-band liquid rainbow cascade (y: 168..258)
        for (let y = 168; y <= 258; y++) {
          const fy = (y - 168) / 90;
          const crestCurve = y < 176 ? Math.round((176 - y) * 0.2) : 0;
          const flare = Math.round(fy * 3);
          const ly = y - py0;
          for (let b = 0; b < 6; b++) {
            const bx0 = lwx - flare + crestCurve + b * 4;
            const bw = 4 + (b === 5 ? flare : 0);
            const w1 = Math.sin(y * 0.349 - tPhase + b * 1.15);
            const w2 = Math.cos(y * 0.1745 - tPhase + b * 0.85) * 0.45;
            const shimmer = w1 + w2;
            const col = (shimmer > 0.90 || y > 249 || y === 168)
              ? '#ffffff'
              : (shimmer > 0.52 ? '#e8faff' : rbCols[b]);
            wpb.rect(bx0, ly, bw, 1, col);
          }
          // Pulsing crisp 1px misty white foam edge framing upper waterfall cascade
          if (y >= 172 && y <= 212) {
            const edgeCol = ((y - f * 3) % 6 === 0) ? '#e3f5ff' : '#ffffff';
            wpb.set(lwx - flare - 1, ly, edgeCol);
            wpb.set(lwx + 24 + flare, ly, edgeCol);
          }
        }

        // Churning bubbly cloud-spray puffs at the base (y: 246..268, staying cleanly within static outline!)
        const pA = Math.round(Math.sin(tPhase) * 1.6);
        const pB = Math.round(Math.cos(tPhase) * 1.6);
        wpb.ellipse(lwx + 12, 257 - py0, 26, 8.5, '#b2dcf7');
        wpb.ellipse(lwx - 5 + pA, 255 - py0 + Math.round(pB * 0.5), 13.5, 6.5, '#d6effd');
        wpb.ellipse(lwx + 29 - pA, 255 - py0 - Math.round(pB * 0.5), 13.5, 6.5, '#d6effd');
        wpb.ellipse(lwx + 12, 253 - py0 + Math.round(pA * 0.5), 22, 7, '#e8f7ff');
        wpb.ellipse(lwx + 3 + pB, 250 - py0, 12, 4.8, '#ffffff');
        wpb.ellipse(lwx + 21 - pB, 251 - py0, 11, 4.5, '#ffffff');

        // Popping misty foam spray droplets lifting off the churning splash rim
        for (let d = 0; d < 3; d++) {
          const dp = ((f + d * 2) % 6) / 6;
          const jump = Math.round(Math.sin(dp * Math.PI) * 5);
          const dxD = (d === 0 ? -9 : (d === 1 ? 12 : 31)) + Math.round((dp - 0.5) * 4);
          wpb.set(lwx + dxD, 246 - py0 - jump, d === 1 ? '#ffffff' : '#dff7ff');
        }

        frames.push(wpb.toCanvas());
      }
      return { x: px0, y: py0, frames, fps: 8, phase };
    };

    const animPatches = [
      buildRainbowFallPatch(44, 14, 0),
      buildRainbowFallPatch(260, 230, 0.4),
      buildSparklePatch({
        points: [
          { x: cx - 10, y: 66, col: '#ffffff', big: false, offset: 0 },
          { x: cx + 11, y: 77, col: '#ffe44d', big: false, offset: 4 },
          { x: cx + 4, y: 63, col: '#fff5a6', big: true, offset: 8 },
          { x: cx - 4, y: 81, col: '#ff8a96', big: false, offset: 10 }
        ],
        frames: 12, fps: 5
      })
    ];

    return { canvas: c, anchorX: cx, anchorY: groundY, animPatches };
  }

  return {
    buildRedBarn,
    buildFarmhouse,
    buildSilo,
    buildSAAGate,
    buildFluttershyCottage,
    buildCloudHouse
  };
})();
