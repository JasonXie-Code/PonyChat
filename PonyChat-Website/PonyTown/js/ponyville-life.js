(function (global) {
  'use strict';

  // Original 16×16 dock glyphs. Coordinates are logical pixels.
  const ICONS = {
    gait: [[6, 2, 3, 5], [5, 7, 5, 4], [4, 10, 7, 4], [5, 14, 5, 1]],
    trot: [[8, 1, 4, 2], [6, 3, 4, 2], [4, 5, 4, 2], [4, 7, 8, 2], [8, 9, 4, 2], [6, 11, 4, 2], [4, 13, 4, 2]],
    sit: [[3, 2, 2, 8], [3, 8, 10, 3], [4, 11, 2, 4], [10, 11, 2, 4]],
    lie: [[2, 9, 5, 2], [5, 11, 8, 2], [2, 13, 12, 1], [9, 2, 5, 1], [12, 3, 1, 1], [11, 4, 1, 1], [10, 5, 1, 1], [9, 6, 5, 1]],
    hop: [[7, 1, 2, 11], [5, 3, 2, 2], [9, 3, 2, 2], [3, 5, 2, 2], [11, 5, 2, 2], [3, 13, 10, 2]],
    fly: [[12, 2, 2, 4], [10, 4, 3, 4], [7, 6, 4, 2], [4, 8, 8, 2], [2, 10, 8, 2], [3, 12, 4, 2]],
    boop: [[2, 6, 2, 5], [4, 5, 3, 7], [9, 5, 3, 7], [12, 6, 2, 5], [7, 1, 2, 3], [7, 13, 2, 2]],
    emote: [[7, 3, 2, 9], [9, 3, 4, 2], [11, 5, 2, 2], [4, 10, 3, 4], [3, 11, 1, 2], [3, 2, 2, 5], [2, 3, 4, 2]],
    headturn: [[5, 3, 7, 2], [3, 5, 2, 5], [5, 8, 2, 2], [6, 10, 2, 2], [3, 12, 3, 2], [10, 1, 2, 2], [12, 2, 2, 4], [10, 6, 2, 2]],
    magic: [[3, 12, 2, 2], [5, 10, 2, 2], [7, 8, 2, 2], [9, 6, 2, 2], [11, 2, 2, 6], [9, 4, 6, 2], [3, 3, 2, 4], [2, 4, 4, 2]],
    expr: [[4, 2, 8, 1], [2, 4, 1, 8], [13, 4, 1, 8], [4, 13, 8, 1], [3, 3, 1, 1], [12, 3, 1, 1], [3, 12, 1, 1], [12, 12, 1, 1]]
  };
  const FACES = {
    normal: [[5, 5, 1, 2], [10, 5, 1, 2], [5, 9, 1, 1], [10, 9, 1, 1], [6, 10, 4, 1]],
    happy: [[4, 6, 1, 1], [5, 5, 2, 1], [7, 6, 1, 1], [9, 6, 1, 1], [10, 5, 2, 1], [12, 6, 1, 1], [6, 10, 4, 1]],
    laugh: [[5, 5, 1, 1], [10, 5, 1, 1], [5, 8, 6, 2], [6, 10, 4, 2]],
    sleep: [[4, 6, 3, 1], [9, 6, 3, 1], [7, 9, 2, 2]],
    angry: [[4, 4, 2, 1], [6, 5, 1, 2], [10, 5, 1, 2], [11, 4, 1, 1], [6, 9, 4, 1], [5, 10, 1, 1], [10, 10, 1, 1]],
    sad: [[5, 5, 1, 2], [10, 5, 1, 2], [6, 9, 4, 1], [5, 10, 1, 1], [10, 10, 1, 1]],
    surprised: [[5, 5, 1, 2], [10, 5, 1, 2], [7, 8, 2, 1], [6, 9, 1, 2], [9, 9, 1, 2], [7, 11, 2, 1]]
  };

  const iconCanvases = new Map();
  function setActionIcon(button, name, face) {
    const holder = button && button.querySelector('.act-ico');
    if (!holder) return;
    const key = face ? name + '-' + face : name;
    let canvas = iconCanvases.get(key);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = canvas.height = 16;
      canvas.setAttribute('aria-hidden', 'true');
      const ctx = canvas.getContext('2d');
      const pixels = face ? ICONS[name].concat(FACES[face] || FACES.normal) : ICONS[name];
      ctx.fillStyle = '#17213a';
      for (const [x, y, w, h] of pixels) ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle = '#fff5dd';
      for (const [x, y, w, h] of pixels) ctx.fillRect(x, y, w, h);
      iconCanvases.set(key, canvas);
    }
    if (holder.firstChild !== canvas) holder.replaceChildren(canvas);
  }

  function installActionIcons() {
    for (const name of ['gait', 'sit', 'lie', 'hop', 'fly', 'boop', 'emote', 'headturn', 'magic']) {
      setActionIcon(document.getElementById('act-' + name), name);
    }
    setActionIcon(document.getElementById('act-expr'), 'expr', 'normal');
  }

  const DIRECTIONS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
  function getSignDirections(world, sign) {
    return sign.destinations.map(([id, viaX, viaY]) => {
      const destination = world.landmarks.find(l => l.id === id) || world.bridges.find(b => b.id === id);
      if (!destination) return null;
      const x = viaX === undefined ? destination.x : global.PonyvilleWorld.pctX(viaX);
      const y = viaY === undefined ? destination.y : global.PonyvilleWorld.pctY(viaY);
      const heading = Math.round(Math.atan2(y - sign.y, x - sign.x) / (Math.PI / 4));
      const name = destination.name.split(' · ')[0].replace(' (S1-S3)', '');
      return DIRECTIONS[(heading + 8) % 8] + ' ' + name;
    }).filter(Boolean);
  }

  function hitSign(world, x, y) {
    return world.signposts.find(sign => {
      const left = sign.x - sign.sprite.anchorX;
      const top = sign.y - sign.sprite.anchorY;
      return x >= left - 2 && x <= left + sign.sprite.canvas.width + 2 &&
        y >= top - 2 && y <= sign.y + 3;
    });
  }

  function nearbySign(world, x, y) {
    let nearest = null;
    let min = 43;
    for (const sign of world.signposts) {
      const distance = Math.hypot(sign.x - x, sign.y - y);
      if (distance < min) {
        nearest = sign;
        min = distance;
      }
    }
    return nearest;
  }

  function createSignHint() {
    const node = document.createElement('div');
    node.id = 'ponyville-sign-hint';
    node.setAttribute('role', 'status');
    node.hidden = true;
    document.body.append(node);
    return node;
  }

  function updateSignHint(node, world, sign, x, y, viewW, viewH) {
    if (!sign) {
      node.hidden = true;
      node.sign = null;
      return;
    }
    if (sign !== node.sign) {
      node.replaceChildren(...getSignDirections(world, sign).map(text => {
        const line = document.createElement('div');
        line.textContent = text;
        return line;
      }));
      node.hidden = false;
      node.sign = sign;
      node.panelWidth = node.offsetWidth;
      node.panelHeight = node.offsetHeight;
    }
    const left = Math.min(viewW - node.panelWidth - 8, Math.max(8, x - node.panelWidth / 2));
    const above = y - node.panelHeight - 5;
    const top = above >= 8 ? above : Math.min(viewH - node.panelHeight - 8, y + 28);
    node.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(Math.max(8, top)) + 'px)';
  }

  function hasClearApproach(world, x, y, tx, ty, radius) {
    const steps = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y) / 6));
    for (let i = 1; i <= steps; i++) {
      if (world.isBlocked(x + (tx - x) * i / steps, y + (ty - y) * i / steps, radius)) return false;
    }
    return true;
  }

  function findSeatApproach(world, actor, seat) {
    if (world.isWater(seat.x, seat.y)) return null;
    let best = null;
    let distance = Infinity;
    for (const [dx, dy] of [[0, 14], [0, 20], [0, 24], [-18, 6], [18, 6], [-24, 0], [24, 0], [-26, 0], [26, 0], [0, -16], [0, -22], [-18, -10], [18, -10], [0, 4]]) {
      const x = seat.x + dx, y = seat.y + dy;
      const d = Math.hypot(x - actor.x, y - actor.y);
      if (d < distance && hasClearApproach(world, actor.x, actor.y, x, y, 9)) {
        best = { x, y };
        distance = d;
      }
    }
    return best;
  }

  const CHATS = [
    // Pie Sisters (S1–S3 Canon)
    ['pinkie_pie', 'marble_pie', '玉琪，要留一块纸杯蛋糕吗？', '嗯哼……留到喝茶的时候。'],
    ['maud_pie', 'limestone_pie', '这块铺路石里有一条石英纹。', '好眼力。我们回头再仔细看看。'],
    ['pinkie_pie', 'maud_pie', '石灰姐姐！我刚烤好加了脆糖块的石头糖！', '很脆。我很喜欢。我现在非常兴奋。'],
    ['pinkie_pie', 'limestone_pie', '石青姐，尝尝新出的草莓派嘛，笑一个！', '哼，我只是顺路检查一下甜度罢了！'],
    ['maud_pie', 'marble_pie', '我在河边捡到一块很圆润的卵石，给你。', '嗯哼……谢谢姐姐，很好看。'],

    // Twilight & Spike + All Mane 6 Cross-Chats (S1–S3 Canon!)
    ['twilight_sparkle', 'spike', '穗龙，今天的借阅清单放哪儿了？', '我夹在门口那本书里了。'],
    ['twilight_sparkle', 'rainbow_dash', '云宝，《无畏天马》的新一册到馆了，要借吗？', '咳，我才不是书呆子……不过先帮我留着！'],
    ['pinkie_pie', 'applejack', '嘉儿，苹果派上挤满彩糖霜怎么样？', '别太甜啦碧琪，新鲜苹果原味才最带劲！'],
    ['rarity', 'fluttershy', '柔柔，本周的水疗馆蒸汽浴可别忘了哟。', '嗯……等我喂完天使兔就准时过去。'],
    ['rainbow_dash', 'applejack', '嘿苹果嘉儿，秋叶长跑我这次肯定赢你！', '少吹牛啦云宝，先把翅膀收起来再比！'],
    ['twilight_sparkle', 'rarity', '珍奇，这卷古籍里的缎带花纹你见过吗？', '噢天哪，这配色简直是绝佳的礼服灵感！'],
    ['pinkie_pie', 'fluttershy', '柔柔，我给小动物们准备了超安静的茶话会！', '哇……没有派对大炮的话，小鸟们一定会喜欢的！'],
    ['twilight_sparkle', 'pinkie_pie', '碧琪，你的尾巴又在抖了，说明什么？', '说明等会儿会掉下来一块超级美味的蛋糕！'],
    ['twilight_sparkle', 'applejack', '我给苹果园列了一份超详细的采收日程表！', '谢啦紫悦，不过踢树可比看清单快多喽！'],
    ['twilight_sparkle', 'fluttershy', '柔柔，猫头鹰奥罗修斯晚上总精神十足呢。', '它只是想陪你看书呀，多夸夸它就好啦。'],
    ['rainbow_dash', 'fluttershy', '天气晴得正好，要不要一起去云边晒太阳？', '如果风不太大的话……我很乐意呀。'],
    ['rainbow_dash', 'pinkie_pie', '碧琪，咱们俩的恶作剧点子又刷新纪录了！', '说好喽，绝对不能拿来吓柔柔哦！'],
    ['rainbow_dash', 'rarity', '珍奇，那件礼服能不能再酷个百分之二十？', '放心吧亲爱的，绝对让你全场最耀眼！'],
    ['applejack', 'rarity', '珍奇，去果园摘苹果可别穿丝绸披肩呀！', '哎呀，泥点子沾上裙摆我会晕过去的！'],
    ['applejack', 'fluttershy', '刚摘的脆甜红苹果，带几个给小动物尝尝？', '太谢谢你了嘉儿，小兔子们肯定开心坏了！'],
    ['pinkie_pie', 'rarity', '珍奇，广场庆典的彩带选粉色还是金色呀？', '双色交错挂在旗杆上最优雅啦，亲爱的！'],
    ['spike', 'rarity', '珍奇！这箱重宝石让我来帮你搬回精品屋吧！', '穗龙你真是全小马谷最贴心的小绅士！'],

    // Cutie Mark Crusaders & Babs Seed (S1–S3 Canon!)
    ['apple_bloom', 'sweetie_belle', '下一站去树屋，怎么样？', '好啊，我有个新点子！'],
    ['scootaloo', 'apple_bloom', '丽丽，树屋旁新搭的跳台你一定要看！', '太酷啦！可别摔进苹果堆里去哟！'],
    ['scootaloo', 'sweetie_belle', '等我冲过跳台，你就在旁边唱童子军主题歌！', '好呀，我刚把副歌调子改得更响亮啦！'],
    ['apple_bloom', 'babs_seed', '巴布表姐，小马谷的树屋比马哈顿热闹吧？', '那当然！改天我给大伙儿设计新发型！'],
    ['apple_bloom', 'applejack', '姐，今天童子军开会能不能多玩半小时？', '行，太阳落山前记得回农舍吃晚饭！'],
    ['sweetie_belle', 'rarity', '姐姐，我保证这次绝不乱碰你的缝纫机！', '只要你别把窗帘剪成披风就行，甜心。'],
    ['scootaloo', 'rainbow_dash', '云宝！你看到我刚才滑板过弯有多快了吗？', '超帅的小家伙，再练练绝对能破纪录！'],

    // Sweet Apple Acres Family
    ['big_mcintosh', 'applejack', '大哥，东坡那两排苹果树都收进谷仓了吗？', 'Eeyup! 一颗也没落下。'],
    ['big_mcintosh', 'apple_bloom', '麦托什哥哥，能帮我们把木板扛到树屋吗？', 'Eeyup，跟着哥哥走吧。'],

    // Schoolhouse Trio
    ['cheerilee', 'diamond_tiara', '提亚拉，今天课堂上的发言很有礼貌哦。', '哼哼，那当然，我也会做好榜样的！'],
    ['diamond_tiara', 'silver_spoon', '希尔瓦，放学后去方糖角落吃圣代吧！', '碰蹄！顺路再去广场看看新挂的旗帜！'],
    ['cheerilee', 'silver_spoon', '希尔瓦，谢谢你把教室的公告板整理得这么齐。', '不客气，采妮老师，这都是应该的！'],

    // Town Square, Day Spa, Everfree & Royal Sisters (S1–S3 Canon!)
    ['aloe', 'lotus_blossom', '门口的新花闻起来怎么样？', '很清香，放一盆到窗边吧。'],
    ['trixie', 'twilight_sparkle', '看好吧紫悦，伟大而全能的特丽克西又创了新戏法！', '烟花很漂亮，特丽克西，记得别吓着镇民哦。'],
    ['zecora', 'apple_bloom', '蓝花毒玩笑莫轻碰，见之绕行记心中。', '我记住啦泽可拉！我一定告诉童子军大家！'],
    ['muffins', 'pinkie_pie', '碧琪！你的加急派对信件到啦，有玛芬味儿！', '哇呀！刚出炉的蓝莓玛芬分你两个，小呆！'],
    ['discord', 'fluttershy', '柔柔，今天喝茶我保证不让茶壶长脚乱跑。', '谢谢你无序，那我多烤两盘司康饼吧。'],
    ['princess_celestia', 'princess_luna', '要在广场这儿稍坐一会儿吗？', '也好，晚一点再去看月亮。'],
    ['princess_celestia', 'princess_cadance', '音韵，水晶帝国最近一切安好吗？', '大家都很好，特地乘火车来晒晒小马谷的太阳。'],
    ['princess_luna', 'princess_cadance', '今夜星光澄明，音韵可愿同赏月色？', '求之不得，月亮姑母，广场的灯火也真美呢。'],
    ['princess_celestia', 'twilight_sparkle', '紫悦，今天又学到了什么关于友谊的新感悟？', '只要用心倾听彼此，小镇的每一天都闪闪发光！'],
    ['princess_luna', 'muffins', '多谢汝深夜仍将皇家急件送达本宫手中。', '嘿嘿不客气公主，只要有玛芬我随时待命！'],
    ['trixie', 'muffins', '看！特丽克西的礼帽能变出漫天星光泡泡！', '哇！！泡泡！能再变出一块热玛芬吗？']
  ];
  const CASUAL_CHATS = [
    ['今天的风真舒服。', '是啊，适合出来走走。'],
    ['刚刚从广场那边过来吗？', '嗯，我在那里逛了一圈。'],
    ['要在这儿歇一会儿吗？', '好呀，等会儿再继续散步。'],
    ['广场新挂的旗杆和集市帐篷真热闹！', '是呀，小马谷每天都像过节一样开心。'],
    ['紫石拱桥那边的河水今天亮晶晶的。', '一会儿顺路过去吹吹河风吧！'],
    ['刚路过甜苹果园，闻到好香的苹果汁味儿。', '走，咱们也去买一杯解解渴！']
  ];

  function chooseConversation(world, npcs, player, camX, camY, viewW, viewH) {
    const available = npcs.filter(npc => !npc.speech && !npc.boopTimer && !npc.flying &&
      npc.chatCooldown <= 0 && npc.aiState !== 'seatWalk' &&
      Math.abs(npc.x - camX) < viewW * 0.44 &&
      Math.abs(npc.y - 42 - camY) < viewH * 0.4 &&
      Math.hypot(npc.x - player.x, npc.y - player.y) > 72);
    const pairs = [];
    const localChats = [];
    for (let a = 0; a < available.length; a++) {
      for (let b = a + 1; b < available.length; b++) {
        const first = available[a], second = available[b];
        if (Math.hypot(first.x - second.x, first.y - second.y) > 118 ||
            world.getZoneAt(first.x, first.y).id !== world.getZoneAt(second.x, second.y).id ||
            !hasClearApproach(world, first.x, first.y, second.x, second.y, 2)) continue;
        const script = CHATS.find(([speaker, listener]) =>
          (first.charId === speaker && second.charId === listener) ||
          (second.charId === speaker && first.charId === listener));
        if (script) {
          const [speaker, , ask, answer] = script;
          const actors = first.charId === speaker ? [first, second] : [second, first];
          localChats.push({ first: actors[0], second: actors[1], ask, answer });
        } else {
          pairs.push({ first, second });
        }
      }
    }
    if (localChats.length) return localChats[Math.floor(Math.random() * localChats.length)];
    if (!pairs.length) return null;
    const pair = pairs[Math.floor(Math.random() * pairs.length)];
    const [ask, answer] = CASUAL_CHATS[Math.floor(Math.random() * CASUAL_CHATS.length)];
    return { first: pair.first, second: pair.second, ask, answer };
  }

  const TALL_LANDMARKS = new Set(['sugarcube', 'town_hall', 'golden_oak', 'carousel', 'clock_tower']);
  function landmarkViews(world) {
    return world.props.filter(prop => TALL_LANDMARKS.has(prop.key));
  }

  function getCameraLift(landmarks, x, y, centerY, viewH) {
    let lift = 0;
    for (const landmark of landmarks) {
      const dx = Math.abs(x - landmark.x);
      const dy = y - landmark.y;
      const roof = landmark.y - landmark.sprite.anchorY;
      const width = Math.min(180, Math.max(100, landmark.sprite.canvas.width * 0.6));
      if (dx >= width || dy <= 27 || dy >= 215) continue;
      const weight = Math.min(1, (width - dx) / 42, (dy - 27) / 25, (215 - dy) / 54);
      const roofCrop = Math.max(0, centerY - viewH / 2 - roof + 12);
      lift = Math.max(lift, Math.min(45, viewH * 0.17, roofCrop) * weight);
    }
    return lift;
  }

  global.PonyvilleLife = {
    setActionIcon, installActionIcons, hitSign, nearbySign, createSignHint, updateSignHint,
    findSeatApproach, chooseConversation, landmarkViews, getCameraLift
  };
})(window);
