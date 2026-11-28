const PonySprites = (() => {
  const width = 41;
  const height = 52;
  const gait = [[2, 0], [1, 0], [0, 0], [-1, 0], [-2, 0], [-1, 1], [0, 3], [1, 2]];
  const designs = [
    {
      id: 'willow', name: '柳芽', description: '偏分短鬃，尾尖回卷',
      palette: ['#2d4e49', '#8ec59a', '#548873', '#28494a', '#427b6b', '#71ac83', '#315762', '#faf5de', '#203a45', '#e3bb73'],
      fringe: [0,13, 1,9, 4,7, 8,6, 10,2, 14,0, 17,0, 16,3, 21,3, 26,6, 27,10, 25,13, 19,12, 16,14, 13,12, 10,15, 6,15, 3,18, 0,17],
      light: [1,13, 4,9, 9,8, 12,4, 15,2, 14,6, 20,5, 24,8, 20,9, 15,8, 12,11, 9,10, 6,13],
      tail: [27,28, 31,24, 36,24, 39,26, 41,30, 41,34, 39,38, 36,40, 36,42, 39,42, 41,40, 40,45, 37,47, 33,47, 30,44, 29,40, 27,37],
      tailLight: [29,29, 32,26, 36,26, 39,29, 39,34, 37,37, 33,40, 31,36],
      mark: 'leaf',
    },
    {
      id: 'apricot', name: '杏酥', description: '圆卷刘海，垂下的鬃毛和蓬尾',
      palette: ['#673b42', '#efb878', '#c68657', '#603342', '#9e535d', '#d17d76', '#4d643e', '#fff8e2', '#342c3e', '#f0dc9a'],
      fringe: [0,12, 1,9, 4,7, 6,7, 6,4, 10,1, 13,0, 17,0, 21,2, 24,2, 27,5, 27,10, 24,14, 21,15, 18,13, 16,15, 12,15, 9,12, 7,16, 4,17, 0,16],
      light: [2,12, 5,9, 8,9, 8,5, 13,2, 17,2, 20,4, 15,5, 12,4, 10,7, 11,10, 7,13, 4,13],
      tail: [27,29, 30,26, 34,24, 38,25, 40,28, 41,31, 41,35, 39,38, 40,41, 38,45, 35,47, 32,46, 29,48, 27,45, 29,41, 27,36],
      tailLight: [30,29, 34,26, 38,27, 39,31, 37,35, 38,40, 34,43, 31,41, 32,37, 29,34],
      mark: 'check',
    },
    {
      id: 'lark', name: '雾雀', description: '斜削鬃尖，外扬的束尾',
      palette: ['#39445e', '#a6b6d8', '#7185ad', '#333753', '#565381', '#9086b4', '#366e77', '#f4f8f7', '#222d45', '#f6ca91'],
      fringe: [0,12, 2,8, 6,6, 10,5, 13,2, 18,0, 22,0, 20,3, 25,3, 28,6, 25,7, 27,10, 24,13, 20,12, 18,14, 13,12, 9,15, 5,13, 1,17, 0,16],
      light: [1,12, 5,8, 10,7, 13,4, 19,2, 17,5, 23,5, 25,7, 19,8, 16,7, 12,10, 8,9, 4,12],
      tail: [27,29, 30,28, 33,24, 38,23, 41,24, 40,28, 37,30, 38,33, 36,36, 37,39, 34,43, 31,43, 29,41, 30,37, 27,35],
      tailLight: [31,29, 34,26, 39,25, 38,28, 35,31, 36,33, 33,36, 34,39, 32,40, 31,37, 32,34, 30,33],
      mark: 'star',
    },
    {
      id: 'plum', name: '梅绒', description: '波浪长鬃，尾梢分成两束',
      palette: ['#52405e', '#d4a2bb', '#a16d91', '#4c324e', '#7e537c', '#b377a2', '#534370', '#fff4e8', '#2e2744', '#c8a0c9'],
      fringe: [0,13, 1,9, 5,7, 7,4, 11,4, 14,1, 18,0, 22,0, 24,2, 26,3, 27,7, 25,13, 22,15, 19,14, 17,11, 14,12, 12,15, 8,16, 6,14, 3,16, 0,16],
      light: [1,13, 4,10, 8,9, 10,6, 13,6, 16,3, 21,2, 24,4, 24,6, 20,5, 16,6, 13,9, 9,11, 7,10, 4,13],
      tail: [27,29, 31,25, 36,24, 39,26, 41,29, 41,33, 39,35, 38,39, 40,41, 39,44, 40,47, 36,46, 34,43, 34,47, 30,45, 28,41, 29,37, 27,35],
      tailLight: [30,29, 33,27, 36,26, 39,29, 39,32, 36,35, 36,40, 33,41, 31,38, 33,34, 30,34],
      mark: 'diamond',
    },
  ];

  // Pixel centers give every diagonal a hard edge on the same logical grid.
  function fill(pixels, color, vertices) {
    let left = width, right = 0, top = height, bottom = 0;
    for (let i = 0; i < vertices.length; i += 2) {
      left = Math.min(left, vertices[i]);
      right = Math.max(right, vertices[i]);
      top = Math.min(top, vertices[i + 1]);
      bottom = Math.max(bottom, vertices[i + 1]);
    }
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        let inside = false;
        for (let i = 0, j = vertices.length - 2; i < vertices.length; j = i, i += 2) {
          const ax = vertices[i], ay = vertices[i + 1], bx = vertices[j], by = vertices[j + 1];
          if ((ay > y + .5) !== (by > y + .5) && x + .5 < ax + (bx - ax) * (y + .5 - ay) / (by - ay)) {
            inside = !inside;
          }
        }
        if (inside) pixels[y * width + x] = color;
      }
    }
  }

  function box(pixels, color, x, y, w, h) {
    for (let row = y; row < y + h; row++) pixels.fill(color, row * width + x, row * width + x + w);
  }

  function drawLeg(pixels, hip, phase, step, far, back) {
    const [swing, lift] = step === -1 ? [0, 0] : gait[(step + phase) % gait.length];
    const foot = hip + swing;
    const ground = (far ? 51 : 52) - lift;
    const joint = hip + Math.round(swing / 2) + (back ? -1 : 0);
    fill(pixels, 1, [
      hip - 2,34, hip + 5,33, joint + 4,43, foot + 5,ground - 3,
      foot + 5,ground - 1, foot + 4,ground, foot - 3,ground,
      foot - 4,ground - 1, foot - 3,ground - 4, joint - 1,43,
    ]);
    fill(pixels, far ? 3 : 2, [
      hip - 1,35, hip + 4,35, joint + 3,44, foot + 4,ground - 3,
      foot + 4,ground - 1, foot - 3,ground - 1, foot - 2,ground - 4, joint,43,
    ]);
    box(pixels, 3, foot - 1, ground - 2, 5, 1);
  }

  function paint(design, step, blink) {
    const pixels = new Uint8Array(width * height);
    const poly = (color, points) => fill(pixels, color, points);
    const rect = (color, x, y, w, h) => box(pixels, color, x, y, w, h);
    poly(4, design.tail);
    poly(5, design.tail.map((value, index) => index % 2 ? Math.round(36 + (value - 36) * .84) : Math.round(34 + (value - 34) * .83)));
    poly(6, design.tailLight);

    drawLeg(pixels, 11, 4, step, true, false);
    drawLeg(pixels, 24, 0, step, true, true);
    drawLeg(pixels, 14, 0, step, false, false);
    drawLeg(pixels, 27, 4, step, false, true);

    poly(1, [11,22, 19,20, 22,24, 21,28, 26,28, 30,29, 32,32, 32,36, 30,39, 26,41, 22,39, 19,37, 16,37, 14,39, 11,38, 9,35, 9,31, 10,27]);
    poly(2, [12,23, 18,22, 21,24, 20,29, 24,29, 28,29, 31,32, 31,36, 29,38, 26,40, 23,38, 19,36, 16,36, 14,38, 12,37, 10,34, 10,32, 11,28]);
    poly(3, [10,32, 12,33, 12,35, 16,36, 19,35, 22,36, 26,38, 29,37, 31,35, 30,38, 26,40, 23,38, 19,36, 16,36, 14,38, 12,37, 10,34]);
    rect(2, 11, 31, 2, 2);
    const mark = design.mark;
    if (mark === 'leaf') {
      rect(10, 25, 33, 3, 1);
      rect(10, 24, 34, 3, 1);
    } else if (mark === 'check') {
      rect(10, 26, 32, 2, 2);
      rect(10, 24, 34, 2, 2);
    } else if (mark === 'star') {
      rect(10, 24, 33, 5, 1);
      rect(10, 26, 31, 1, 5);
    } else {
      poly(10, [26,31, 29,34, 26,36, 23,34]);
      rect(8, 26, 33, 1, 1);
    }

    const longMane = design.id === 'plum' || design.id === 'apricot';
    if (longMane) {
      poly(4, [20,11, 24,12, 27,16, 27,22, 25,25, 26,29, 23,33, 19,33, 20,28, 18,24]);
      poly(5, [21,13, 24,13, 26,17, 26,22, 24,25, 25,29, 22,32, 21,32, 21,28, 19,23]);
      rect(6, 23, 24, 2, 3);
    } else {
      poly(4, [18,10, 23,10, 27,13, 27,19, 25,21, 25,25, 22,29, 18,29, 18,25, 20,22, 19,19]);
      poly(5, [22,12, 25,13, 26,16, 26,19, 24,21, 24,25, 21,28, 19,28, 21,24, 21,21, 22,18]);
      rect(6, 23, 20, 2, 3);
    }

    poly(1, [6,12, 8,8, 14,7, 20,9, 23,12, 24,17, 22,21, 19,24, 15,26, 10,26, 7,24, 5,22, 5,19, 6,17]);
    poly(2, [7,12, 9,9, 14,8, 20,10, 22,13, 23,17, 21,21, 18,24, 14,25, 10,25, 7,23, 6,22, 6,19, 7,17]);
    poly(3, [6,21, 9,23, 12,24, 16,23, 20,20, 22,17, 22,20, 19,23, 14,25, 10,25, 7,23]);
    rect(3, 6, 20, 2, 1);
    rect(1, 8, 22, 3, 1);
    rect(1, 11, 21, 1, 1);

    if (blink) {
      rect(9, 6, 18, 3, 1);
      rect(9, 13, 18, 5, 1);
      rect(9, 17, 17, 1, 1);
    } else {
      rect(9, 6, 14, 4, 6);
      rect(8, 7, 15, 2, 4);
      rect(7, 7, 16, 1, 3);
      rect(9, 12, 14, 6, 6);
      rect(8, 13, 15, 4, 4);
      rect(7, 13, 16, 2, 3);
    }

    poly(4, design.fringe);
    poly(5, design.fringe.map((value, index) => index % 2 ? Math.round(9 + (value - 9) * .83) : Math.round(13 + (value - 13) * .88)));
    poly(6, design.light);
    // Keep the near ear in front of the hair on the far side of the face.
    const earTop = design.id === 'lark' ? 6 : 8;
    poly(1, [19,16, 19,earTop, 23,earTop, 25,earTop + 3, 25,15, 23,18, 21,18]);
    poly(2, [20,16, 20,earTop + 1, 23,earTop + 1, 24,earTop + 3, 24,15, 22,17]);
    rect(3, 21, earTop + 2, 1, 4);
    if (design.id === 'apricot') rect(10, 23, 16, 2, 2);

    return pixels;
  }

  function render(canvas, design, step = -1, blink = false, flipped = false) {
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(width, height);
    const palette = design.palette.map(hex => [
      Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16), 255,
    ]);
    const pixels = paint(design, step, blink);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = pixels[y * width + x];
        if (!index) continue;
        const dx = flipped ? width - x - 1 : x;
        image.data.set(palette[index - 1], (y * width + dx) * 4);
      }
    }
    ctx.putImageData(image, 0, 0);
  }

  return { width, height, frameCount: gait.length, designs, render };
})();
