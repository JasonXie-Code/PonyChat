const PonyvilleTransportSprites = (function () {
  'use strict';

  const {
    normalizeSeason, makeCanvas, hash2, PixelBuf, drawShadow, drawArchedWindow,
    drawPumpkin,
    buildWavingFlagPatch, buildClockPatch
  } = PonyvilleSpriteTools;
  const {
    paintScallopedShingles, paintPlasterWall, paintFieldstone, paintFlagstoneStoop,
    paintBeamV, paintBeamH, paintArchedDoor, paintCottageWindow, paintChimney,
    paintHangingLantern
  } = PonyvilleFacades;

  function buildTrainStation(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 248, h = 182;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 124, groundY = 168;
    drawShadow(ctx, cx, groundY + 2, 114, 15, 0.25);

    const pb = new PixelBuf(w, h);
    const wallL = 46, wallR = 202, wallTop = 74;
    const beam = { hi: '#ad7547', mid: '#80502e', sh: '#543118' };
    const railRoofPal = {
      hi: '#c44d56', mid: '#a13740', mid2: '#8f2c35', sh: '#6e1e26',
      rim: '#420f15', ridgeHi: '#d9666e', ridgeSh: '#59161d'
    };

    // 1. Cozy Brick Station Stove Chimney peeking above Rear-Right Roof!
    const smoke = paintChimney(pb, 174, 12, 42, 11, 'brick', season);

    // 2. Heavy Multi-Plank Timber Boarding Platform + Gray Stone Footing Piers & Steps! (y: 146..168)
    // Upper perspective cedar plank deck (y: 146..153)
    for (let y = 146; y <= 153; y++) {
      for (let x = 12; x <= 236; x++) {
        const isSeamY = (y === 149 || y === 152);
        const isSeamX = ((x + (y > 149 ? 11 : 0)) % 18 === 0);
        let col = y < 149 ? '#dbb080' : '#c99a69';
        if (x < 34) col = y < 149 ? '#e6be90' : '#d4a674';
        else if (x > 214) col = '#b38456';
        if (isSeamY || isSeamX) col = '#8c5f38';
        pb.set(x, y, col);
      }
    }
    // Beveled platform bullnose lip & dark apron shadow beam
    pb.rect(11, 153, 226, 2, '#9e6d42');
    pb.rect(11, 155, 226, 2, '#5c361c');
    // Slatted vertical platform fascia skirt (y: 157..167) + 4 carved gray stone footing piers!
    for (let y = 157; y <= 167; y++) {
      for (let x = 14; x <= 234; x++) {
        const slat = (x % 6 === 0);
        let col = slat ? '#663d20' : (y < 159 ? '#7a4b29' : '#9c683d');
        if (y === 167) col = '#543018';
        pb.set(x, y, col);
      }
    }
    for (const px of [18, 68, 172, 222]) {
      paintFieldstone(pb, px, px + 9, 156, 168, 273 + px, false);
    }
    // Carved gray stone boarding stairs centered below station doors!
    paintFlagstoneStoop(pb, cx, groundY + 1, 24, 4, season);
    pb.rect(cx - 18, 160, 37, 4, '#cfd6e0'); pb.rect(cx - 18, 160, 37, 1, '#eef3f8');
    pb.rect(cx - 21, 164, 43, 4, '#b5bfcc'); pb.rect(cx - 21, 164, 43, 1, '#dfe6ef');

    // 3. Cream Stucco Station House Walls + Gray Stone Wainscot Foundation + Timber Framing!
    paintPlasterWall(pb, wallL, wallR, wallTop, 136, {
      hi: '#fff9ea', mid: '#f5e8cc', sh: '#d9c39a', eave: '#e6d2ad', eaveDeep: '#c7b087'
    }, 7, 277);
    paintFieldstone(pb, wallL, wallR, 135, 146, 279, false);
    pb.rect(wallL - 1, 134, wallR - wallL + 3, 2, '#dce3ec');
    pb.rect(wallL - 1, 134, wallR - wallL + 3, 1, '#ffffff');
    // Timber corner posts & upper fascia rail
    paintBeamV(pb, wallL, wallTop, 135, 5, beam);
    paintBeamV(pb, wallR - 4, wallTop, 135, 5, beam);
    paintBeamV(pb, cx - 22, wallTop, 135, 4, beam);
    paintBeamV(pb, cx + 19, wallTop, 135, 4, beam);
    paintBeamH(pb, wallL, wallR, wallTop + 2, 3, beam);

    // 4. Four Turned Wooden Veranda Support Pillars with Carved Stone Bases & Diagonal Spandrel Brackets!
    for (const vx of [21, 46, 198, 222]) {
      paintBeamV(pb, vx, 82, 145, 5, beam);
      // Carved stone plinth foot & decorative eave capital
      pb.rect(vx - 1, 141, 7, 6, '#bcc5d1');
      pb.rect(vx - 1, 141, 7, 2, '#e3eaf2');
      pb.rect(vx - 1, 83, 7, 3, '#a66e40');
      // Curved wooden diagonal corner brackets bracing veranda roof
      if (vx === 21 || vx === 198) pb.line(vx + 4, 94, vx + 13, 84, beam.mid, 2);
      if (vx === 46 || vx === 222) pb.line(vx, 94, vx - 9, 84, beam.mid, 2);
    }

    // 5. Gray-Stone-Framed Recessed Double Station Doors + "PONYVILLE" Wooden Station Signboard!
    paintArchedDoor(pb, cx, 105, 146, 13, {
      stoneArch: true, trimW: 3,
      doorHi: '#a66d40', doorMid: '#8a552e', doorSh: '#633a1d', doorGap: '#422410',
      doubleDoor: true, peepWindow: false
    }, season);
    // Glowing upper ticket-hall glass door panes + brass pulls
    for (const gx of [cx - 9, cx + 2]) {
      pb.rect(gx, 117, 7, 13, '#4f2c14');
      pb.rect(gx + 1, 118, 5, 11, '#ffd461');
      pb.rect(gx + 1, 118, 5, 5, '#fff6c2');
      pb.set(gx + 2, 119, '#ffffff');
      pb.rect(gx + 1, 124, 5, 1, '#4f2c14');
    }
    pb.rect(cx - 3, 132, 2, 4, '#f5c73d'); pb.set(cx - 3, 132, '#fff8c2');
    pb.rect(cx + 2, 132, 2, 4, '#f5c73d'); pb.set(cx + 2, 132, '#fff8c2');

    // Carved Burgundy-and-Gold "PONYVILLE" Railway Station Nameboard crowning the doorway!
    pb.rect(cx - 27, 88, 55, 11, '#542126');
    pb.rect(cx - 26, 89, 53, 9, '#f2c744');
    pb.rect(cx - 25, 90, 51, 7, '#87242c');
    // Crisp miniature cream gilded railway lettering ticks ("PONYVILLE")
    for (let lx = cx - 21; lx <= cx + 19; lx += 5) {
      pb.rect(lx, 92, 3, 3, '#fff6d1');
      pb.set(lx + 1, 93, '#87242c');
    }

    // 6. Purpose-Driven Railway Props: Left Veranda Luggage Trunk & Bench | Right A-Frame Timetable Board!
    // Vintage strapped leather suitcase & brass clasps resting on left platform (x: 29..43)
    pb.rect(29, 136, 14, 10, '#8c4b2b');
    pb.rect(30, 137, 12, 8, '#ad6239');
    pb.rect(30, 137, 12, 2, '#c97b4d');
    pb.rect(32, 136, 2, 10, '#e6b84c'); // brass straps
    pb.rect(38, 136, 2, 10, '#e6b84c');
    pb.rect(34, 134, 4, 2, '#5e311a');  // leather carry handle
    // Cute Wooden A-Frame Railway Timetable Chalkboard on right veranda (x: 204..219)
    pb.line(206, 147, 210, 128, '#6e4222', 2);
    pb.line(217, 147, 213, 128, '#6e4222', 2);
    pb.rect(206, 130, 11, 13, '#7d4d2a');
    pb.rect(207, 131, 9, 11, '#2b383d');
    pb.rect(208, 133, 7, 1, '#ffd461');
    pb.rect(208, 136, 6, 1, '#e8f0f2');
    pb.rect(208, 139, 5, 1, '#c4d4d9');

    // 7. Twin Arched Leaded Station Windows with Burgundy Shutters & Flowerboxes + Glowing Porch Lanterns!
    const stWinOpts = {
      shape: 'arch', frameCol: '#5c361a', frameHi: '#a67042',
      shutterCol: '#99333c', shutterHi: '#c44d56', shutterDk: '#5c1a21', shutterW: 5,
      flowerbox: true, bloomCols: ['#ffe459', '#ff7aa8', '#ffffff', '#7ad8ff']
    };
    paintCottageWindow(pb, 75, 103, 10, 23, stWinOpts, season);
    paintCottageWindow(pb, 173, 103, 10, 23, stWinOpts, season);
    const lStLantern = paintHangingLantern(pb, 26, 92, 1);
    const rStLantern = paintHangingLantern(pb, 221, 92, -1);

    // 8. Wide Overhanging Scalloped Burgundy Shingled Roof + Cream Scalloped Eave Valance! (y: 22..84)
    const roofTop = 22, roofBot = 83;
    paintScallopedShingles(pb, roofTop, roofBot, (y) => {
      const f = (y - roofTop) / (roofBot - roofTop);
      const half = Math.round(48 + Math.pow(f, 0.90) * 66);
      return { xL: cx - half, xR: cx + half };
    }, railRoofPal, { seed: 283, tileW: 8, pitchY: 5, cx, season, snowFrac: 0.56 });
    // Decorative scalloped cream timber station valance along overhanging veranda eaves!
    for (let x = cx - 114; x <= cx + 114; x++) {
      const drop = (Math.abs(x - cx) % 8 < 4) ? 2 : 0;
      pb.rect(x, roofBot + 1, 1, 2 + drop, '#f5ebd4');
      pb.set(x, roofBot + 2 + drop, '#a69274');
    }

    // 9. Grand Central Timber-Trussed Triangular Clock Gable + Brass-Rimmed Station Clock! (y: 26..80)
    for (let y = 26; y <= 78; y++) {
      const f = (y - 26) / 52;
      const half = Math.round(3 + f * 33);
      for (let x = cx - half; x <= cx + half; x++) {
        const distEdge = half - Math.abs(x - cx);
        let col;
        if (distEdge <= 3 || y <= 29) {
          // Carved burgundy-and-walnut gable bargeboards
          col = distEdge <= 1 ? '#543018' : (x < cx ? '#ad7547' : '#784927');
          if (winter && y < 56 && distEdge <= 2) col = '#eef8ff';
        } else {
          col = x < cx - 6 ? '#fff8e8' : (x > cx + 10 ? '#e3d0ab' : '#f5e8cc');
          if (y === 78) col = '#784927';
        }
        pb.set(x, y, col);
      }
    }
    // Short gilded gable finial flagpole crowning the central clock gable (pennant animated in animPatches!)
    pb.rect(cx - 1, 14, 2, 13, '#d9a026');
    pb.rect(cx - 1, 14, 1, 12, '#ffe478');
    pb.ellipse(cx, 13, 2.2, 2.2, '#f2c744');
    pb.set(cx - 1, 12, '#fff9cc');

    // Decorative walnut gable base tie-beam & king-post truss
    paintBeamH(pb, cx - 35, cx + 35, 76, 3, beam);
    pb.rect(cx - 1, 31, 3, 14, '#7a4b29');
    // Crisp Gilded Brass Railway Station Clockface (cy = 58, r = 13)
    const clkY = 58;
    pb.ellipse(cx, clkY, 14, 14, '#593319');
    pb.ellipse(cx, clkY, 13, 13, '#c78c28');
    pb.ellipse(cx - 1, clkY - 1, 12, 12, '#f5cc4c');
    pb.ellipse(cx, clkY, 10.5, 10.5, '#fffdf5');
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2 - Math.PI / 2;
      const isCard = (a % 3 === 0);
      pb.set(Math.round(cx + Math.cos(ang) * 8.5), Math.round(clkY + Math.sin(ang) * 8.5), isCard ? '#3b2418' : '#8c6e54');
    }
    pb.ellipse(cx, clkY, 1.8, 1.8, '#f2c744');

    // 10. Seasonal Veranda Accents (Winter snow corners | Spring petals | Autumn harvest pumpkins)!
    if (winter) {
      pb.rect(14, 145, 12, 2, '#f5fbff');
      pb.rect(222, 145, 12, 2, '#f5fbff');
    } else if (spring) {
      pb.rect(18, 148, 2, 1, '#ffb8dc'); pb.rect(228, 148, 2, 1, '#ffe4f2');
    } else if (autumn) {
      drawPumpkin(pb, 36, 146, 5);
      drawPumpkin(pb, 206, 146, 4);
    }

    pb.outline('#38181c');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    const animPatches = [
      buildClockPatch({
        cx, cy: clkY, hourLen: 5, minLen: 8, secLen: 9,
        handCol: '#2b1c15', secCol: '#c73e3a', bossCol: '#f2c744'
      }),
      buildWavingFlagPatch({
        anchorX: cx + 1, anchorY: 16, len: 16, height: 6,
        frames: 8, fps: 8, amp: 1.8, freq: 0.36,
        col: '#b83240', hiCol: '#e85d6b', shCol: '#781d27',
        borderCol: '#f2c744', outlineCol: '#38181c',
        shape: 'taper', phase: 0.25
      })
    ];

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches,
      glowPoints: [
        { x: 75, y: 115, r: 28 },
        { x: 173, y: 115, r: 28 },
        { x: cx, y: clkY, r: 26 },
        lStLantern, rStLantern
      ],
      smokePoints: [smoke]
    };
  }

  function buildFriendshipExpress(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 230, h = 84;
    const { c, ctx } = makeCanvas(w, h);
    drawShadow(ctx, 115, 76, 102, 5, 0.24);
    const pb = new PixelBuf(w, h);

    // Helper: 3D-shaded spoked brass & crimson train wheel!
    const drawTrainWheel = (wx, wy, r) => {
      pb.ellipse(wx, wy, r, r, '#7d4c14');
      pb.ellipse(wx, wy, r - 1, r - 1, '#f2c138');
      pb.ellipse(wx - 1, wy - 1, r - 2, r - 2, '#ffe478');
      pb.ellipse(wx, wy, r - 2.6, r - 2.6, '#7a224d');
      // 4 crisp golden wheel spokes
      pb.rect(wx, wy - (r - 3), 1, (r - 3) * 2 + 1, '#f2c138');
      pb.rect(wx - (r - 3), wy, (r - 3) * 2 + 1, 1, '#f2c138');
      pb.ellipse(wx, wy, 2.5, 2.5, '#f5c73d');
      pb.set(wx - 1, wy - 1, '#fff9cc');
    };

    // --- 1. ROYAL PASSENGER COACH (Right: x: 124..222) ---
    // Dark plum iron chassis undercarriage & iron coupling bar linking locomotive to coach!
    pb.rect(114, 58, 14, 4, '#473645');
    pb.rect(116, 59, 10, 2, '#7d687a');
    pb.rect(126, 58, 94, 8, '#4a2138');
    pb.rect(126, 63, 94, 3, '#331426');
    // Rear wrought-iron coach boarding steps & golden handrail
    pb.rect(220, 44, 2, 18, '#e6b83c');
    pb.rect(218, 60, 5, 4, '#543245');

    // 3D-Shaded Pastel-Rose & Cream Paneled Royal Coach Body (x: 126..220, y: 26..58)
    for (let y = 26; y <= 58; y++) {
      for (let x = 126; x <= 219; x++) {
        const panelSeam = ((x - 126) % 24 === 0);
        let col;
        if (y < 30) col = '#c76999'; // under-eave cast shadow from turquoise roof
        else if (y < 46) col = y < 35 ? '#ffb5d8' : '#f28ec0';
        else if (y < 54) col = '#df70a8';
        else col = '#c4548d';
        if (panelSeam && y >= 30 && y < 54) col = '#b84980';
        pb.set(x, y, col);
      }
    }
    // Ornate Gilded Gold Coach Waist Belt & Lower Scroll Trim Molding!
    pb.rect(125, 53, 96, 6, '#d9a026');
    pb.rect(125, 53, 96, 2, '#ffe478');
    pb.rect(125, 58, 96, 1, '#8c5d12');
    for (let gx = 131; gx <= 214; gx += 12) pb.rect(gx, 55, 5, 2, '#fff5ba');

    // Three Ornate Arched Coach Windows with Glowing Warm Interiors & Velvet Curtains!
    for (const wx of [142, 168, 194]) {
      drawArchedWindow(pb, wx, 32, 8, 17, '#872957', '#fff6c4', '#ffd35c', { glassLo: '#eda43b', glint: true });
      // Pulled-back pastel-rose coach curtains tucked in upper corners
      pb.rect(wx - 6, 36, 2, 9, '#f26ea8');
      pb.rect(wx + 5, 36, 2, 9, '#f26ea8');
      pb.rect(wx - 9, 49, 19, 2, '#f5c73d'); // gilded window sill
    }

    // Curved Turquoise-Teal Clerestory Coach Roof with Raised Vent Ridge & Scalloped Gold Eave Trim!
    for (let y = 18; y <= 26; y++) {
      const inset = y < 21 ? (21 - y) * 2 : 0;
      for (let x = 122 + inset; x <= 223 - inset; x++) {
        let col = y < 20 ? '#8ef0f7' : (y < 23 ? '#55c5d1' : (y < 25 ? '#3aa3b3' : '#267887'));
        pb.set(x, y, col);
      }
    }
    // Raised clerestory roof skylight ridge
    pb.rect(136, 14, 74, 5, '#42b2bf');
    pb.rect(136, 14, 74, 2, '#9cf5fc');
    for (let vx = 142; vx <= 202; vx += 10) pb.rect(vx, 16, 5, 2, '#fff4bd');
    // Golden eave bead stripe
    for (let x = 123; x <= 222; x += 2) pb.set(x, 26, (x % 4 === 0) ? '#ffe478' : '#d9a026');

    // --- 2. ROYAL STEAM LOCOMOTIVE (Left: x: 8..118) ---
    // Heavy Dark Iron Locomotive Chassis & Frame
    pb.rect(20, 56, 96, 9, '#4a2138');
    pb.rect(20, 62, 96, 3, '#331426');

    // Angled Slatted Golden Cowcatcher / Pilot (x: 6..25, y: 48..65)
    pb.fillPoly([[6, 65], [24, 49], [25, 65]], (x, y) => {
      if (y >= 63) return '#9c6614';
      const bar = ((x + y) % 4 === 0);
      return bar ? '#8a5612' : (y < 55 ? '#ffe478' : '#f2be38');
    });
    pb.rect(22, 47, 4, 18, '#872452'); // front buffer beam

    // Cylindrical 3D-Shaded Raspberry-Pink Steam Boiler (x: 24..76, y: 28..56)
    for (let y = 28; y <= 56; y++) {
      const f = (y - 28) / 28;
      let col;
      if (f < 0.14) col = '#ff99cc';
      else if (f < 0.32) col = '#f26eb0';
      else if (f < 0.65) col = '#db4892';
      else if (f < 0.85) col = '#b83276';
      else col = '#8c1e57';
      pb.rect(24, y, 52, 1, col);
    }
    // Rounded dark-plum smokebox front cap & gleaming golden headlamp!
    for (let y = 29; y <= 55; y++) {
      const f = (y - 29) / 26;
      pb.rect(23, y, 6, 1, f < 0.25 ? '#9c4070' : (f < 0.7 ? '#752750' : '#4f1735'));
    }
    pb.rect(19, 32, 6, 8, '#c78c20');
    pb.rect(19, 33, 5, 6, '#ffe478');
    pb.rect(18, 34, 3, 4, '#ffffff'); // bright locomotive headlight beam!

    // Three Gleaming 3D-Shaded Golden Brass Boiler Bands + Rounded Brass Steam Dome!
    for (const bx of [33, 51, 66]) {
      for (let y = 28; y <= 56; y++) {
        const f = (y - 28) / 28;
        pb.rect(bx, y, 3, 1, f < 0.22 ? '#fff6ba' : (f < 0.62 ? '#f2c138' : '#a87018'));
      }
    }
    // Rounded brass steam dome atop boiler (x = 58, y = 20..29)
    pb.ellipse(58, 25, 6, 5, '#d9a026');
    pb.ellipse(57, 24, 4, 3.5, '#ffe478');
    pb.set(56, 22, '#ffffff');
    pb.rect(52, 27, 13, 2, '#9c6614');

    // Iconic Flared Golden-and-Turquoise Funnel Smokestack (matching smokePoints x=41, y=5!)
    for (let y = 10; y <= 29; y++) {
      const hw = Math.round(4 + Math.max(0, (16 - y) * 0.45));
      for (let x = 41 - hw; x <= 41 + hw; x++) {
        pb.set(x, y, x < 40 ? '#ffe478' : (x > 43 ? '#a87018' : '#f2be38'));
      }
    }
    // Flared turquoise smokestack crown rim
    pb.rect(31, 6, 20, 6, '#3eaab8');
    pb.rect(31, 6, 20, 2, '#8ef0f7');
    pb.rect(32, 11, 18, 2, '#247380');
    pb.rect(34, 5, 14, 1, '#33242e'); // flue mouth

    // Royal Engineer's Cab (x: 74..116, y: 16..59) with Gold Trim & Glowing Arched Cab Window!
    for (let y = 17; y <= 59; y++) {
      for (let x = 74; x <= 116; x++) {
        let col = y < 22 ? '#b83276' : (x < 84 ? '#f26eb0' : (x > 108 ? '#c23a7e' : '#e0539a'));
        if (y >= 53) col = y === 53 ? '#ffe478' : '#d9a026';
        pb.set(x, y, col);
      }
    }
    drawArchedWindow(pb, 95, 25, 10, 19, '#7a224d', '#fff6c4', '#ffd35c', { glassLo: '#eda43b', glint: true });
    pb.rect(84, 44, 23, 2, '#f5c73d');
    // Curved Turquoise Overhanging Engineer Cab Roof with Gold Scallop Trim!
    for (let y = 10; y <= 18; y++) {
      const inset = y < 13 ? (13 - y) * 2 : 0;
      for (let x = 68 + inset; x <= 121 - inset; x++) {
        pb.set(x, y, y < 12 ? '#8ef0f7' : (y < 15 ? '#55c5d1' : (y < 17 ? '#3aa3b3' : '#267887')));
      }
    }
    for (let x = 69; x <= 120; x += 2) pb.set(x, 18, (x % 4 === 0) ? '#ffe478' : '#d9a026');

    // Spoked Brass Drive Wheels, Coach Bogie Wheels & Steel Locomotive Connecting Drive-Rod!
    drawTrainWheel(34, 67, 8);
    drawTrainWheel(56, 67, 8);
    drawTrainWheel(83, 66, 9);
    drawTrainWheel(105, 66, 9);
    drawTrainWheel(146, 67, 8);
    drawTrainWheel(200, 67, 8);
    // Horizontal gleaming steel locomotive connecting rod across drive wheels!
    pb.rect(32, 66, 74, 3, '#c8d6e3');
    pb.rect(32, 66, 74, 1, '#ffffff');
    pb.rect(32, 68, 74, 1, '#6f8194');

    // --- 3. FOUR-SEASON TRAIN DRESSINGS ---
    if (winter) {
      for (let x = 124; x <= 221; x++) {
        const d = (x % 9 < 4) ? 1 : 0;
        pb.rect(x, 17, 1, 3 + d, '#ffffff');
        pb.set(x, 20 + d, '#c8e4f8');
        if (x % 11 === 0) pb.rect(x, 27, 1, 2, '#bce8ff');
      }
      for (let x = 70; x <= 119; x++) {
        pb.rect(x, 9, 1, 3 + (x % 7 < 3 ? 1 : 0), '#ffffff');
      }
      pb.rect(25, 27, 48, 2, '#eef8ff');
    } else if (spring) {
      for (const [px, py] of [[134, 19], [162, 16], [188, 20], [210, 19], [80, 12], [104, 13], [48, 30]]) {
        pb.rect(px, py, 2, 1, '#ffb8dc');
        pb.set(px + 1, py, '#fff2f8');
      }
    } else if (autumn) {
      for (const [lx, ly, lc] of [
        [136, 19, '#d64b2e'], [166, 16, '#f0be42'], [192, 20, '#e67e28'],
        [82, 12, '#f0be42'], [106, 13, '#d64b2e'], [46, 30, '#e67e28']
      ]) {
        pb.rect(lx, ly, 2, 2, lc);
        pb.set(lx + 1, ly, '#ffe066');
      }
    }

    pb.outline('#3d152d');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // Warm 6-frame golden headlamp beam shimmer at locomotive nose (x: 15, y: 31)
    const lampFrames = [];
    for (let f = 0; f < 6; f++) {
      const lpb = new PixelBuf(8, 10);
      const bright = (f === 1 || f === 2);
      const soft = (f === 4 || f === 5);
      // Shimmering headlamp lens core (world 18..20, 34..37 -> local 3..5, 3..6)
      lpb.rect(3, 3, 3, 4, bright ? '#ffffff' : (soft ? '#fff6c7' : '#fffce0'));
      lpb.rect(3, 4, 2, 2, '#ffffff');
      if (bright) {
        // Expanded warm cream-white beam flare & glint rays
        lpb.rect(2, 2, 1, 6, '#fff8c7');
        lpb.rect(1, 3, 1, 4, '#ffec99');
        lpb.set(0, 4, '#fff5ba');
        lpb.set(0, 5, '#ffe478');
        lpb.set(3, 1, '#fff6c7');
        lpb.set(3, 8, '#fff6c7');
      } else if (soft) {
        // Gentle breathe-in headlight glow
        lpb.rect(2, 3, 1, 4, '#ffe880');
        lpb.set(1, 3, '#fff8cc');
        lpb.set(1, 6, '#fff8cc');
      } else {
        // Medium crisp beam shimmer
        lpb.rect(2, 3, 1, 4, '#fff8c7');
        lpb.set(1, 4, '#ffe880');
        lpb.set(1, 5, '#ffe880');
        lpb.set(3, 2, '#fff5ba');
      }
      lampFrames.push(lpb.toCanvas());
    }

    return {
      canvas: c, anchorX: 115, anchorY: 74,
      animPatches: [{ x: 15, y: 31, frames: lampFrames, fps: 6 }],
      glowPoints: [
        { x: 18, y: 36, r: 24, color: '255, 246, 200' },
        { x: 95, y: 35, r: 20, color: '255, 224, 148' },
        { x: 142, y: 40, r: 18, color: '255, 224, 148' },
        { x: 168, y: 40, r: 18, color: '255, 224, 148' },
        { x: 194, y: 40, r: 18, color: '255, 224, 148' }
      ],
      smokePoints: [{ x: 41, y: 5, color: '#f5fbff' }]
    };
  }

  // =========================================================================
  // NEW S1–S3 LANDMARKS & 1:1 PIXEL YARD/STREET PROPS!
  // =========================================================================

  // 1. PONYVILLE HYDROELECTRIC DAM (Northern Gorge — S2E08 Mare Do Well!)
  function buildPonyvilleDam(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 280, h = 156;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 140, groundY = 142;

    const pb = new PixelBuf(w, h);

    // 1. Curved battered grey-stone dam body spanning gorge (x: 10..270, y: 24..136)
    for (let x = 10; x <= 270; x++) {
      const nx = (x - cx) / 130;
      const archCurve = Math.round(nx * nx * 12); // gentle concave dam curvature
      const topY = 24 + archCurve;
      const botY = 132 + Math.round(archCurve * 0.45);
      for (let y = topY; y <= botY; y++) {
        const course = Math.floor((y - topY) / 7);
        const seamY = (y - topY) % 7 === 0;
        const seamX = (x + (course % 2) * 9) % 18 === 0;
        const n = hash2(x >> 2, y >> 2, 211);
        let col = n > 0.65 ? '#aeb6c4' : (n < 0.25 ? '#8892a3' : '#9ca5b5');
        if (nx > 0.48) col = '#7c8696';
        else if (nx < -0.52) col = '#bbc3d1';
        if (y > botY - 12) col = '#6f7b8c'; // damp stone base
        if (seamX || seamY) col = '#687282';
        if (y < topY + 6) col = y < topY + 3 ? '#ced6e3' : '#98a2b3'; // stone crest lip
        pb.set(x, y, col);
      }
    }

    // 2. Three Frothy Cyan-White Cascading Waterfall Spillways!
    const bays = [cx - 66, cx, cx + 66];
    for (let bi = 0; bi < bays.length; bi++) {
      const bx = bays[bi];
      const nx = (bx - cx) / 130;
      const archCurve = Math.round(nx * nx * 12);
      const chuteTop = 36 + archCurve;
      const chuteBot = 136;
      // Arched dark spillway sluice recess
      for (let y = chuteTop; y <= chuteTop + 14; y++) {
        for (let x = bx - 22; x <= bx + 22; x++) {
          if (y < chuteTop + 10 && Math.hypot((x - bx) / 22, (y - (chuteTop + 10)) / 10) > 1.0) continue;
          pb.set(x, y, '#4a5568');
        }
      }
      // Cascading water chute expanding slightly toward plunge pool
      for (let y = chuteTop + 4; y <= chuteBot; y++) {
        const f = (y - chuteTop) / Math.max(1, chuteBot - chuteTop);
        const half = Math.round(18 + f * 5);
        for (let x = bx - half; x <= bx + half; x++) {
          const r = hash2(x, y >> 1, 305 + bi * 13);
          const streak = Math.sin((x - bx) * 0.72 + bi) + Math.sin(y * 0.22 + x * 0.15) * 0.5;
          let col;
          if (y < chuteTop + 11 || f > 0.84) col = r > 0.35 ? '#ffffff' : (autumn ? '#c4e6f0' : '#d6f7ff');
          else if (streak > 0.65 || r > 0.80) col = autumn ? '#dcf4fa' : '#f0fcff';
          else if (streak > 0.05) col = spring ? '#a3efff' : (autumn ? '#6cc0d6' : '#8ce4ff');
          else if (streak > -0.55) col = spring ? '#5cd4fa' : (autumn ? '#3f9ab5' : '#4fc2eb');
          else col = spring ? '#3ab5e0' : (autumn ? '#297a94' : '#329ec9');
          pb.set(x, y, col);
        }
      }
      // Icicles hanging under spillway arch in winter!
      if (winter) {
        for (let ix = bx - 16; ix <= bx + 16; ix += 5) {
          const ilen = 3 + (Math.abs(ix) % 4);
          for (let k = 0; k < ilen; k++) pb.set(ix, chuteTop + 4 + k, k < 2 ? '#ffffff' : '#b8e8ff');
        }
      }
    }

    // 3. Heavy Tapered Stone Buttress Piers dividing the spillways!
    const piers = [24, cx - 98, cx - 33, cx + 33, cx + 98, 256];
    for (const px of piers) {
      const nx = (px - cx) / 130;
      const topY = 20 + Math.round(nx * nx * 12);
      for (let y = topY; y <= 134; y++) {
        const f = (y - topY) / Math.max(1, 134 - topY);
        const half = Math.round(6 + f * 4);
        for (let x = px - half; x <= px + half; x++) {
          const rel = (x - px) / Math.max(1, half);
          let col = rel < -0.35 ? '#cad2de' : (rel > 0.4 ? '#798394' : '#a1aab8');
          if ((y - topY) % 8 === 0) col = '#687282';
          pb.set(x, y, col);
        }
      }
      // Carved stone cap block on pier top
      pb.rect(px - 8, topY - 4, 16, 5, '#d5dde8');
      pb.rect(px - 8, topY - 4, 16, 1, '#ffffff');
    }

    // 4. Catwalk Railing & Small Hydro Control House atop Dam Crest!
    for (let x = 22; x <= 258; x++) {
      const nx = (x - cx) / 130;
      const topY = 23 + Math.round(nx * nx * 12);
      pb.set(x, topY - 6, '#586273');
      if (x % 10 === 0) pb.rect(x, topY - 6, 2, 7, '#586273');
    }
    // Small stone turbine control booth on left crest
    pb.rect(34, 8, 28, 18, '#b8c0ce');
    pb.rect(32, 6, 32, 4, '#5a6373');
    pb.rect(42, 13, 12, 7, '#ffe894');
    pb.rect(48, 13, 1, 7, '#5a6373');

    // 5. Turbulent Frothy White & Cyan Plunge-Pool Spray Clouds along base!
    for (const bx of bays) {
      pb.ellipse(bx, 139, 34, 10, '#62cceb');
      pb.ellipse(bx - 12, 138, 18, 9, '#cbf5ff');
      pb.ellipse(bx + 14, 138, 18, 9, '#cbf5ff');
      pb.ellipse(bx, 135, 22, 8, '#ffffff');
      pb.ellipse(bx - 16, 134, 10, 5, '#ffffff');
      pb.ellipse(bx + 16, 134, 10, 5, '#ffffff');
    }

    if (winter) pb.dustSnow(4, 38, 3);
    else if (spring) pb.dustPetals(16, 40, 443, 14);
    else if (autumn) pb.dustAutumnLeaves(16, 40, 449, 13);
    pb.outline('#3b4659');
    ctx.drawImage(pb.toCanvas(), 0, 0);

    // 6-frame cascading hydroelectric waterfall chutes, turbulent plunge-pool spray & popping mist droplets!
    const damPx0 = 36, damPy0 = 38, damPw = 208, damPh = 117;
    const damFrames = [];
    const foamAlt = autumn ? '#c4e6f0' : '#d6f7ff';
    const streakHi = autumn ? '#dcf4fa' : '#f0fcff';
    const waterLt = spring ? '#a3efff' : (autumn ? '#6cc0d6' : '#8ce4ff');
    const waterMd = spring ? '#5cd4fa' : (autumn ? '#3f9ab5' : '#4fc2eb');
    const waterDp = spring ? '#3ab5e0' : (autumn ? '#297a94' : '#329ec9');
    const poolMid = autumn ? '#4ba4bf' : '#62cceb';
    const poolLt = autumn ? '#b8e3f0' : '#cbf5ff';

    for (let f = 0; f < 6; f++) {
      const wpb = new PixelBuf(damPw, damPh);
      const tPhase = (f / 6) * Math.PI * 2;

      for (let bi = 0; bi < bays.length; bi++) {
        const bx = bays[bi];
        const nx = (bx - cx) / 130;
        const archCurve = Math.round(nx * nx * 12);
        const chuteTop = 36 + archCurve;
        const chuteBot = 135;
        // Adjacent tapered stone buttress piers bounding this bay cleanly
        const leftPierX = piers[bi + 1];
        const rightPierX = piers[bi + 2];
        const lPierTop = 20 + Math.round(((leftPierX - cx) / 130) ** 2 * 12);
        const rPierTop = 20 + Math.round(((rightPierX - cx) / 130) ** 2 * 12);

        // 1. Continuously downward-scrolling water streaks strictly inside the stone bay
        for (let y = chuteTop + 4; y <= chuteBot; y++) {
          const fy = (y - chuteTop) / Math.max(1, chuteBot - chuteTop);
          const half = Math.round(18 + fy * 5);
          const lPierHalf = Math.round(6 + Math.max(0, y - lPierTop) / Math.max(1, 134 - lPierTop) * 4);
          const rPierHalf = Math.round(6 + Math.max(0, y - rPierTop) / Math.max(1, 134 - rPierTop) * 4);
          const xMin = Math.max(bx - half, leftPierX + lPierHalf + 1);
          const xMax = Math.min(bx + half, rightPierX - rPierHalf - 1);
          const yWrap = ((y - f * 3) % 18 + 18) % 18;
          const waveY = (yWrap / 18) * Math.PI * 2;
          const ly = y - damPy0;

          for (let x = xMin; x <= xMax; x++) {
            const r = hash2(x, Math.floor(yWrap / 2), 305 + bi * 13);
            const streak = Math.sin((x - bx) * 0.72 + bi) + Math.sin(waveY + (x - bx) * 0.24 + bi * 1.4) * 0.68;
            const foamCrest = Math.sin(waveY * 2 + (x - bx) * 0.35 + bi * 2.0);
            let col;
            if (y < chuteTop + 10 || fy > 0.85) {
              col = (r > 0.32 || foamCrest > 0.45) ? '#ffffff' : foamAlt;
            } else if (streak > 0.72 || foamCrest > 0.82 || r > 0.84) {
              col = (foamCrest > 0.65) ? '#ffffff' : streakHi;
            } else if (streak > 0.08) {
              col = waterLt;
            } else if (streak > -0.52) {
              col = waterMd;
            } else {
              col = waterDp;
            }
            wpb.set(x - damPx0, ly, col);
          }
        }

        // Preserve crisp winter spillway icicles in front of animated water!
        if (winter) {
          for (let ix = bx - 16; ix <= bx + 16; ix += 5) {
            const ilen = 3 + (Math.abs(ix) % 4);
            for (let k = 0; k < ilen; k++) {
              wpb.set(ix - damPx0, chuteTop + 4 + k - damPy0, k < 2 ? '#ffffff' : '#b8e8ff');
            }
          }
        }

        // 2. Turbulent pulsing plunge-pool spray clouds (staying neatly inside static outer outline!)
        const p1 = Math.round(Math.sin(tPhase + bi * 2.09) * 1.6);
        const p2 = Math.round(Math.cos(tPhase + bi * 2.09) * 1.6);
        const lbx = bx - damPx0;
        wpb.ellipse(lbx, 138 - damPy0, 29 + (p1 > 0 ? 1 : 0), 7.5, poolMid);
        wpb.ellipse(lbx - 12 + p1, 137 - damPy0 + (p2 > 0 ? 1 : 0), 15, 6.5, poolLt);
        wpb.ellipse(lbx + 13 - p1, 137 - damPy0 - (p2 > 0 ? 1 : 0), 15, 6.5, poolLt);
        wpb.ellipse(lbx + p2, 134 - damPy0, 19, 6, '#ffffff');
        wpb.ellipse(lbx - 15 - p2, 133 - damPy0, 8 + ((f + bi) & 1), 4, '#ffffff');
        wpb.ellipse(lbx + 15 + p2, 133 - damPy0, 8 + ((f + bi + 1) & 1), 4, '#ffffff');

        // 3. Popping 1px water mist droplets leaping up from each chute's splash zone!
        for (let d = 0; d < 4; d++) {
          const dp = ((f + d * 2 + bi) % 6) / 6;
          const jump = Math.round(Math.sin(dp * Math.PI) * (6 + (d % 3) * 2));
          const baseDx = (d === 0 ? -16 : (d === 1 ? -6 : (d === 2 ? 7 : 16)));
          const drift = Math.round((dp - 0.5) * 4) * (d < 2 ? -1 : 1);
          wpb.set(lbx + baseDx + drift, 129 - damPy0 - jump, (d & 1) === 0 ? '#ffffff' : foamAlt);
        }
      }

      damFrames.push(wpb.toCanvas());
    }

    return {
      canvas: c, anchorX: cx, anchorY: groundY,
      animPatches: [{ x: damPx0, y: damPy0, frames: damFrames, fps: 9 }]
    };
  }

  // 9. RUSTIC ARCHED TIMBER PLANK FOOTBRIDGE (Horizontal, 154×68 main river or 116×68 brook, foreground south rail!)
  function buildWoodBridgeH(seasonArg, spanW) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = spanW || 154, h = 68;
    const { c, ctx } = makeCanvas(w, h);
    const cx = Math.floor(w / 2), anchorY = 36;
    const deckL = 6, deckR = w - 6;
    const halfDeck = (deckR - deckL) / 2;
    const railL = 8, railR = w - 8;

    // Soft water shadow under the bridge arch
    drawShadow(ctx, cx, 61, Math.round(halfDeck - 4), 6, 0.22);

    const pb = new PixelBuf(w, h);
    const { c: railC, ctx: railCtx } = makeCanvas(w, h);
    const railPb = new PixelBuf(w, h);
    const railColliders = [];
    const addRailColumn = (x, y, colH) => {
      const last = railColliders[railColliders.length - 1];
      if (last && last.x + last.w === x && last.y === y && last.h === colH) {
        last.w++;
      } else {
        railColliders.push({ x, y, w: 1, h: colH });
      }
    };

    // 1. Submerged timber pilings & bank abutments under near deck edge
    const pilingXs = w >= 140
      ? [14, 40, 65, 89, 114, 140]
      : [16, 42, 74, 100];
    for (const px of pilingXs) {
      pb.rect(px - 2, 50, 5, 14, '#5e381e');
      pb.rect(px - 1, 50, 2, 13, '#7d4c2a');
    }

    // 2. Arched walkable timber plank deck (~36px tall walkway cleanly reaching BOTH banks!)
    for (let x = deckL; x <= deckR; x++) {
      const nx = (x - cx) / halfDeck;
      const arch = Math.round((1 - nx * nx) * 6);
      const yTop = 18 - arch;
      const yBot = 54 - arch;
      const isGap = (x - deckL) % 7 === 0;
      const plankIdx = Math.floor((x - deckL) / 7);
      const tone = hash2(plankIdx, 3, 77);
      for (let y = yTop; y <= yBot; y++) {
        let col;
        if (isGap) col = '#5c361c';
        else if (y > yBot - 5) col = '#754726'; // thick wooden deck edge trim
        else if (y < yTop + 3) col = '#c7935e';
        else col = tone > 0.65 ? '#bd8852' : (tone < 0.3 ? '#9c6a3b' : '#ad7947');
        pb.set(x, y, col);
      }
      // Little iron plank nail dots near top & bottom of each plank
      if ((x - deckL) % 7 === 3) {
        pb.set(x, yTop + 4, '#472a15');
        pb.set(x, yBot - 7, '#472a15');
      }
    }

    const postXs = w >= 140
      ? [8, 31, 54, 77, 100, 123, 146]
      : [8, 33, 58, 83, 108];

    // 3. Far (North) Rustic Log Handrail & Posts
    for (let x = railL; x <= railR; x++) {
      const nx = (x - cx) / halfDeck;
      const arch = Math.round((1 - nx * nx) * 6);
      const ry = 9 - arch;
      addRailColumn(x, ry + 2, 8);
      pb.rect(x, ry, 1, 3, '#9c6538');
      pb.set(x, ry, '#c99361');
      pb.rect(x, ry + 5, 1, 2, '#7d4d2a');
      if (winter && Math.abs(x - cx) > 6) pb.rect(x, ry - 1, 1, 2, '#f5fbff');
    }
    for (const px of postXs) {
      const nx = (px - cx) / halfDeck;
      const arch = Math.round((1 - nx * nx) * 6);
      pb.rect(px - 2, 7 - arch, 5, 13, '#7d4d2a');
      pb.rect(px - 1, 7 - arch, 2, 12, '#a66e42');
      if (winter) pb.rect(px - 2, 6 - arch, 5, 2, '#ffffff');
    }

    // 4. Near (South) Rustic Log Handrail & Posts (foreground depth-sorted layer so hooves tuck behind rail!)
    for (let x = railL; x <= railR; x++) {
      const nx = (x - cx) / halfDeck;
      const arch = Math.round((1 - nx * nx) * 6);
      const ry = 46 - arch;
      addRailColumn(x, ry + 8, 10);
      railPb.rect(x, ry, 1, 3, '#a66d3e');
      railPb.set(x, ry, '#d49d68');
      if (winter && Math.abs(x - cx) > 10) railPb.rect(x, ry - 1, 1, 2, '#f5fbff');
    }
    for (const px of postXs) {
      const nx = (px - cx) / halfDeck;
      const arch = Math.round((1 - nx * nx) * 6);
      railPb.rect(px - 2, 44 - arch, 5, 15, '#784826');
      railPb.rect(px - 1, 44 - arch, 2, 14, '#a66e42');
      if (winter) railPb.rect(px - 2, 43 - arch, 5, 2, '#ffffff');
    }
    // Corner post colliders to seal diagonal bridge corners cleanly
    for (const px of [railL, railR]) {
      railColliders.push({ x: px - 4, y: 10, w: 9, h: 8 });
      railColliders.push({ x: px - 4, y: 53, w: 9, h: 11 });
    }
    if (spring) {
      pb.rect(railL + 14, 10, 2, 1, '#ffb8dc'); pb.rect(railR - 22, 8, 2, 1, '#ffe4f2'); railPb.rect(cx - 12, 44, 2, 1, '#ff94c8');
    } else if (autumn) {
      pb.rect(railL + 14, 10, 2, 2, '#d64b2e'); pb.rect(railR - 24, 8, 2, 2, '#f0be42'); railPb.rect(cx - 12, 44, 2, 2, '#e67e28');
      pb.rect(railL + 24, 28, 2, 1, '#f0be42'); pb.rect(railR - 32, 32, 2, 1, '#d64b2e');
    }

    pb.outline('#381e0e');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    railPb.outline('#381e0e');
    railCtx.drawImage(railPb.toCanvas(), 0, 0);

    const southRail = {
      canvas: railC,
      anchorX: cx,
      anchorY,
      sortOffset: 18,
      noOcclusionFade: true
    };
    return { canvas: c, anchorX: cx, anchorY, flat: true, railColliders, southRail };
  }

  // 10. CLASSIC PONYVILLE PASTEL-LAVENDER STONE ARCH BRIDGE (Horizontal, 164×78 — piers anchored firmly on BOTH banks!)
  function buildStoneBridgeH(seasonArg) {
    const season = normalizeSeason(seasonArg);
    const winter = season === 'winter';
    const spring = season === 'spring';
    const autumn = season === 'autumn';
    const w = 164, h = 78;
    const { c, ctx } = makeCanvas(w, h);
    const cx = 82, anchorY = 40;
    const deckL = 6, deckR = w - 6;
    const pierL = 10, pierR = w - 10;
    const wallL = 8, wallR = w - 8;
    const halfDeck = (deckR - deckL) / 2;
    const halfPier = (pierR - pierL) / 2;
    const halfWall = (wallR - wallL) / 2;

    drawShadow(ctx, cx, 71, 68, 6, 0.22);

    const pb = new PixelBuf(w, h);
    const railColliders = [];
    // Merge neighboring columns at the same height into footprint rectangles.
    const addRailColumn = (x, y, colH) => {
      const last = railColliders[railColliders.length - 1];
      if (last && last.x + last.w === x && last.y === y && last.h === colH) {
        last.w++;
      } else {
        railColliders.push({ x, y, w: 1, h: colH });
      }
    };

    // 1. Pastel-lavender stone bridge arch & bank abutments beneath near parapet
    for (let x = pierL; x <= pierR; x++) {
      const nx = (x - cx) / halfPier;
      const topArch = 56 - Math.round((1 - nx * nx) * 7);
      // Carve curved semicircular stone arch opening under bridge center (~104px open water arch, 20px piers on banks!)
      const underCut = Math.abs(nx) < 0.72 ? Math.round(Math.sqrt(Math.max(0, 1 - (nx / 0.72) ** 2)) * 12) : 0;
      const yBot = 72 - underCut;
      for (let y = topArch; y <= yBot; y++) {
        const isArchRim = underCut > 0 && y >= yBot - 3;
        const isInnerRim = underCut > 0 && y === yBot;
        const blk = ((x >> 3) + (y >> 2)) % 2 === 0;
        let col = isInnerRim ? '#7d6799' : (isArchRim ? '#e9e0f5' : (blk ? '#c4b0db' : '#a690c2'));
        if (!isArchRim && y === topArch) col = '#8c76a8'; // crisp shadow right beneath parapet lip
        pb.set(x, y, col);
      }
    }

    // 2. Wide Arched Walkable Pastel-Lavender Stone Deck (x: 6..158, 152px span reaching BOTH banks!)
    for (let x = deckL; x <= deckR; x++) {
      const nx = (x - cx) / halfDeck;
      const arch = Math.round((1 - nx * nx) * 7);
      const yTop = 19 - arch;
      const yBot = 59 - arch;
      for (let y = yTop; y <= yBot; y++) {
        const row = Math.floor((y - yTop) / 5);
        const seamY = (y - yTop) % 5 === 0;
        const seamX = (x + (row % 2) * 4) % 8 === 0;
        const n = hash2(x >> 2, y >> 2, 509);
        const nearCrest = Math.abs(nx) < 0.35;
        let col = n > 0.65 ? (nearCrest ? '#e6daf5' : '#dfd2f0') : (n < 0.25 ? '#c4b0db' : '#d8c8e8');
        if (y < yTop + 3) col = '#b8a2d1'; // soft shade along north parapet base
        else if (y > yBot - 3) col = '#e6dcf2';
        if (seamX || seamY) col = '#a690c2';
        pb.set(x, y, col);
      }
    }

    // 3. Far (North) Crisp Cream-White Curved Stone Parapet Wall
    for (let x = wallL; x <= wallR; x++) {
      const nx = (x - cx) / halfWall;
      const arch = Math.round((1 - nx * nx) * 7);
      const y0 = 10 - arch;
      addRailColumn(x, y0 + 3, 8);
      for (let dy = 0; dy < 11; dy++) {
        const seam = dy === 5 || ((x + (dy > 5 ? 5 : 0)) % 10 === 0);
        let col = dy < 3 ? '#ffffff' : (dy < 5 ? '#f5f1fa' : (seam ? '#a690c2' : '#e6ddf2'));
        if (dy >= 9) col = '#c4b0db';
        pb.set(x, y0 + dy, col);
      }
      if (winter) {
        pb.rect(x, y0 - 2, 1, 3, '#ffffff');
        pb.set(x, y0 + 1, (x % 5 < 2) ? '#d6eefc' : '#9cc2de');
      }
    }

    // 4. Near (South) Crisp Cream-White Curved Stone Parapet Wall (rendered as depth-sorted foreground layer
    //    so hooves tuck cleanly behind the parapet while railColliders strictly prevent stepping off the bridge!)
    const { c: railC, ctx: railCtx } = makeCanvas(w, h);
    const railPb = new PixelBuf(w, h);
    for (let x = wallL; x <= wallR; x++) {
      const nx = (x - cx) / halfWall;
      const arch = Math.round((1 - nx * nx) * 7);
      const y0 = 51 - arch;
      addRailColumn(x, y0 + 10, 11);
      for (let dy = 0; dy < 11; dy++) {
        const seam = dy === 5 || ((x + (dy > 5 ? 5 : 0)) % 10 === 0);
        let col = dy < 3 ? '#ffffff' : (dy < 5 ? '#f5f1fa' : (dy > 8 ? '#b39dcc' : (seam ? '#9d87ba' : '#e0d5ed')));
        railPb.set(x, y0 + dy, col);
      }
      if (winter) {
        railPb.rect(x, y0 - 2, 1, 3, '#ffffff');
        railPb.set(x, y0 + 1, (x % 5 < 2) ? '#d6eefc' : '#9cc2de');
      }
    }

    // Four Corner Cream-White Carved Stone Pillars with Rounded Ball Finials!
    // North pillars sit on the base decal; South pillars sit on the foreground southRail layer.
    for (const [px, py] of [[pierL, 12], [pierR, 12], [pierL, 52], [pierR, 52]]) {
      const isNorth = py < anchorY;
      railColliders.push({ x: px - 6, y: isNorth ? py : 59, w: 13, h: isNorth ? 8 : 13 });
      const targetPb = isNorth ? pb : railPb;
      targetPb.rect(px - 4, py - 4, 9, 13, '#e5dcf0');
      targetPb.rect(px - 4, py - 4, 3, 13, '#f5f1fa');
      targetPb.rect(px + 2, py - 4, 3, 13, '#c4b0db');
      targetPb.rect(px - 5, py - 5, 11, 2, '#ffffff');
      targetPb.ellipse(px, py - 7, 3, 3, winter ? '#ffffff' : '#f5f1fa');
      targetPb.set(px - 1, py - 8, '#ffffff');
    }
    if (winter) {
      // Soft snow drifts nestled along bridge entrance deck corners!
      for (const [sx, sy] of [[15, 22], [w - 15, 22], [15, 48], [w - 15, 48]]) {
        pb.ellipse(sx, sy, 6, 2.5, '#e8f6ff');
        pb.ellipse(sx - 1, sy - 1, 4, 1.5, '#ffffff');
      }
    } else if (spring) {
      pb.rect(34, 10, 2, 1, '#ffb8dc'); pb.rect(w - 40, 9, 2, 1, '#ffe4f2'); railPb.rect(cx - 16, 48, 2, 1, '#ff94c8');
    } else if (autumn) {
      pb.rect(34, 10, 2, 2, '#d64b2e'); pb.rect(w - 40, 9, 2, 2, '#f0be42'); railPb.rect(cx - 16, 48, 2, 2, '#e67e28');
      pb.rect(42, 30, 2, 1, '#f0be42'); pb.rect(w - 48, 34, 2, 1, '#d64b2e');
    }

    pb.outline('#524366');
    ctx.drawImage(pb.toCanvas(), 0, 0);
    railPb.outline('#524366');
    railCtx.drawImage(railPb.toCanvas(), 0, 0);

    const southRail = {
      canvas: railC,
      anchorX: cx,
      anchorY,
      sortOffset: 21,
      noOcclusionFade: true
    };
    return { canvas: c, anchorX: cx, anchorY, flat: true, railColliders, southRail };
  }

  return {
    buildTrainStation,
    buildFriendshipExpress,
    buildPonyvilleDam,
    buildWoodBridgeH,
    buildStoneBridgeH
  };
})();
