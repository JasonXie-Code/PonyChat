(function (global) {
  'use strict';

  // =========================================================================
  // ALL 27 CERTIFIED PONYCHAT CHARACTERS (Canonical MLP:FiM G4 + 1:1 Pony Town)
  // Verified against PonyChat DB (System, isPublic=True) & MLP Vector Club
  // =========================================================================
  const ROSTER = [
    // ================= GROUP 1: CORE 8 =================
    {
      id: 'twilight_sparkle',
      zhName: '紫悦',
      enName: 'Twilight Sparkle',
      group: 1,
      groupLabel: '核心主角团',
      tagline: '金橡树图书馆管理员 · 友谊魔法元素',
      homeZone: 'golden_oak',
      spawn: { xPct: 53.2, yPct: 33.4 },
      greetings: [
        '欢迎来到金橡树图书馆！今天想借阅哪本魔法书呢？✨',
        '穗龙，快记下来！这又是一堂关于友谊的宝贵课程！📖',
        '小马谷的街道安静又温馨，最适合散步看书啦 💜',
        '清单、备份清单、以及检查清单的清单……完美，一个步骤都没漏！📋',
        '嘘，奥罗修斯白天在树枝上补觉呢，晚上它可是我最靠谱的助手。🦉',
        '云宝又悄悄来借走最新的《无畏天马》，明明自己超爱看还不肯承认！',
        '哎呀，如果待会儿有绿火卷轴飞过来，麻烦帮我接住，是宇宙公主的回信！',
        '吸气……呼气……别慌紫悦，只是逾期还书而已，绝对不是世界末日！',
        '偶尔放下羽毛笔，去干草咖啡馆点份干草汉堡换换脑子也很不错哦 🍔',
        '我研究了整整三周碧琪感应，结果唯一的科学结论就是：别试图用科学解释。',
        '金橡树的树叶一到傍晚就沙沙作响，合着窗边的烛光看书最安心了 🕯️',
        '戳我鼻尖干嘛呀？哈哈，好啦，要不我带你挑一本最适合你的故事书？'
      ],
      config: {
        id: 'twilight_sparkle',
        name: '紫悦 Twilight',
        bodyArchetype: 'mare',
        species: 'unicorn',
        coat: '#dd94ff', coatShade: '#b07bc7', coatOutline: '#572f66', coatFarOutline: '#410059',
        mane: '#242b6b', maneShade: '#15005b', maneOutline: '#05003d',
        mane2: '#dd2998', mane2Shade: '#b90077', mane2Outline: '#74003d',
        mane3: '#580b80', mane3Shade: '#410059',
        eye: '#580b80', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smile',
        hornGlow: false, magicColor: '#ff30bd', magicLight: '#ff69df',
        maneStyle: 'bangs', tailStyle: 'sleek',
        cutieMark: 'star', markColor1: '#dd2998', markColor2: '#ffffff', markColor3: '#ff69df'
      }
    },
    {
      id: 'pinkie_pie',
      zhName: '碧琪',
      enName: 'Pinkie Pie',
      group: 1,
      groupLabel: '核心主角团',
      tagline: '方糖角落派对策划师 · 欢笑元素',
      homeZone: 'sugarcube',
      spawn: { xPct: 54.2, yPct: 76.4 },
      greetings: [
        '哇呀！！欢迎来到方糖角落！纸杯蛋糕刚出炉，趁热吃！🧁🎉',
        'Boop!! 派对大炮随时待命，今天也要笑得超级开心！🎈',
        '叮咚！我的碧琪感应告诉我今天会有超棒的新朋友！💖',
        '小蛋白糖刚才眨了一下眼！这说明今天超级适合办一场惊喜派对！🐊',
        '我记得全镇每一匹小马的生日！等等——你的生日是哪天？快告诉我！🎂',
        '拉钩！碧琪发誓：真心诚意，展翅高飞，把纸杯蛋糕扣进眼睛里！🧁',
        '南瓜和磅蛋糕今天超级乖，只把面粉撒满了半个厨房而已，嘻嘻！',
        '走路太慢啦，像我这样一蹦一跳的，连风都会跟着哼小曲儿呢！🎵',
        '下雨天也超好玩！踩完水坑再去喝热可可，上面要挤三层奶油山！',
        '嘘——我在市政厅广场的灌木丛里藏了备用彩带，随时能救急！🎊',
        '石灰姐姐和石青姐姐最近也常来串门，方糖角落一下子热闹翻倍啦！',
        '别动别动！你耳边好像沾了一颗糖霜星星……嘿嘿，变魔术送你吃！✨'
      ],
      config: {
        id: 'pinkie_pie',
        name: '碧琪 Pinkie Pie',
        bodyArchetype: 'mare',
        species: 'earth',
        coat: '#f5b9d2', coatShade: '#c494a8', coatOutline: '#6a4857', coatFarOutline: '#553a46',
        mane: '#eb468c', maneShade: '#bc3870', maneOutline: '#660830',
        mane2: '#cd0064', mane2Shade: '#a40050',
        eye: '#37aad7', eyelash: true, eyeStyle: 'mare', openSmile: true, mouthStyle: 'open',
        maneStyle: 'poofy', tailStyle: 'poofy',
        cutieMark: 'balloon', markColor1: '#7dcdf0', markColor2: '#beb978', markColor3: '#faf5aa'
      }
    },
    {
      id: 'rainbow_dash',
      zhName: '云宝',
      enName: 'Rainbow Dash',
      group: 1,
      groupLabel: '核心主角团',
      tagline: '云中豪宅飞马 · 忠诚元素',
      homeZone: 'cloud_meadow',
      spawn: { xPct: 24.4, yPct: 25.4 },
      greetings: [
        '十秒清完小马谷的云！我帅不帅，绝对酷了 20% 吧！⚡🌈',
        '嘿！抬头看，我家的彩虹瀑布云屋是不是整个小马谷最炫的！',
        '想来场竞速赛吗？我让你先跑三条街！💨',
        '想看彩虹音爆吗？先站稳咯，风压吹乱发型我可不负责！🌈',
        '闪电飞马队的飞行特训我一天都不落，下次演习肯定稳拿头彩！',
        '我的宠物坦克虽然飞得慢，但装上螺旋桨一样能跟上我的巡逻节奏！🐢',
        '听说甜苹果园今早刚开桶新苹果酒？快让开，这次我一定要排第一个！🍎',
        '醒目露露最近滑板练得越来越溜了，不愧是我罩着的小迷妹！🛹',
        '谁说飞马不能在树梢上晒太阳打盹儿？这叫高空天气巡检！☁️',
        '我才不是宅在家里看书呢……《无畏天马》可是硬核冒险指南，懂不懂！',
        '今天午后三点准时有一场阵雨，记得收衣服，天气队长从不失约！',
        '击个蹄！跟得上我步伐的家伙，才有资格当我的头号飞行拍档！⚡'
      ],
      config: {
        id: 'rainbow_dash',
        name: '云宝 Rainbow Dash',
        bodyArchetype: 'mare',
        species: 'pegasus',
        coat: '#a6e8ff', coatShade: '#7fbfd1', coatOutline: '#00738a', coatFarOutline: '#006083',
        mane: '#ff4a3b', maneShade: '#d02e2b', maneOutline: '#8f1400',
        mane2: '#ff7700', mane2Shade: '#d16100', mane2Outline: '#8f3f00',
        mane3: '#fffb9b', mane3Shade: '#d6d273', mane3Outline: '#aaa65e',
        mane4: '#4bd200', mane4Shade: '#4aad00', mane4Outline: '#047600',
        mane5: '#2e92c7', mane5Shade: '#1d6c9e', mane5Outline: '#005e77',
        mane6: '#630b91', mane6Shade: '#430069', mane6Outline: '#2a0045',
        eye: '#b20059', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smirk',
        maneStyle: 'rainbow_spiky', tailStyle: 'rainbow_spiky',
        cutieMark: 'rainbow_bolt', markColor1: '#ff4a3b', markColor2: '#fffb9b', markColor3: '#2e92c7', markColor4: '#ffffff'
      }
    },
    {
      id: 'fluttershy',
      zhName: '柔柔',
      enName: 'Fluttershy',
      group: 1,
      groupLabel: '核心主角团',
      tagline: '林边小屋动物守护者 · 善良元素',
      homeZone: 'fluttershy_cottage',
      spawn: { xPct: 77.5, yPct: 66.2 },
      greetings: [
        '呀……你好呀，请小声一点，小兔子天使刚睡着呢 🦋',
        '欢迎来我的小屋喝下午茶，小鸟们今天唱得真好听……💛',
        '如果……如果你不介意的话，可以帮我喂一下小鸡吗？',
        '每周二的下午茶是留给无序的，只要不把茶杯变成青蛙，他其实很贴心呢 ☕',
        '小熊哈利今天肩膀有点酸，我刚帮它做完背部按摩，它开心得直打呼噜 🐻',
        '我平时不喜欢大声说话……但要是谁欺负小动物，我可是会使出瞪眼功的！',
        '待会儿要去小马谷水疗馆找珍奇，听说芦荟新调了洋甘菊精油呢 🌸',
        '虽然我家挨着永恒自由森林边缘，但只要温柔相待，林里的生灵都很友善。',
        '呀……你做得真棒！……嗯，耶～（轻轻扬起前蹄小声欢呼）',
        '秋天快到了，我得帮刺猬和小松鼠们检查好过冬的干果仓库才行 🌰',
        '黄昏时林边小桥上的风特别柔，小鸭子们总会排成一队游回窝里 🦆',
        '你轻手轻脚走过来的样子好温柔，连最怕生的小鹿都愿意靠近你了呢。'
      ],
      config: {
        id: 'fluttershy',
        name: '柔柔 Fluttershy',
        bodyArchetype: 'mare',
        species: 'pegasus',
        coat: '#ffeeb6', coatShade: '#e4dc90', coatOutline: '#9d9620', coatFarOutline: '#857d18',
        mane: '#ffa2ec', maneShade: '#ed91cf', maneOutline: '#bb749e',
        mane2: '#ffb8f0', mane2Shade: '#ed91cf',
        eye: '#00ba8f', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smile',
        maneStyle: 'fluttershy', tailStyle: 'long_sweep',
        cutieMark: 'butterfly', markColor1: '#ffa2ec', markColor2: '#00ba8f', markColor3: '#ed91cf'
      }
    },
    {
      id: 'rarity',
      zhName: '珍奇',
      enName: 'Rarity',
      group: 1,
      groupLabel: '核心主角团',
      tagline: '旋转木马精品屋主理人 · 慷慨元素',
      homeZone: 'carousel',
      spawn: { xPct: 46.8, yPct: 80.8 },
      greetings: [
        '亲爱的，欢迎光临旋转木马精品屋！你的配色真是太有品位啦 💎',
        '我正在赶制新一季坎特洛特礼服，灵感简直源源不断！✨',
        '走过路过别错过精致的丝绸与宝石点缀哟，Darling～💜',
        '天哪，这配色简直是时尚灾难——快扶我到贵妃榻上缓一缓！😩',
        '甜心宝宝今早帮我叠了丝带，虽然全打成了死结，但心意真是太暖啦 🎀',
        '小心点哦，欧泊今天心情不太妙，可别在它打盹时顺毛摸反了方向 🐱',
        '我的独角兽寻宝魔法一发动，镇外山坡上哪颗红宝石都逃不出我的眼睛！',
        '苹果嘉儿总笑我怕沾泥巴，可等我帮她修好礼帽，她还不是美滋滋的～',
        '哪怕熬到半夜赶工，只要看见客马穿上礼服时眼里的光芒，一切都值得 ✨',
        '这条淡金色真丝领巾和你的毛色绝配，拿去戴吧，算我送你的小礼物！',
        '云宝刚才居然没提前通知就下雨，我刚卷好的鬃毛差点功亏一篑！',
        '每逢周末，没有什么比和柔柔在水疗馆敷着黄瓜片聊天更惬意的事啦 🥒'
      ],
      config: {
        id: 'rarity',
        name: '珍奇 Rarity',
        bodyArchetype: 'mare',
        species: 'unicorn',
        coat: '#f5f7fa', coatShade: '#d2d4da', coatOutline: '#8f9199', coatFarOutline: '#757780',
        mane: '#6d359f', maneShade: '#550080', maneOutline: '#3b0556',
        mane2: '#7a40b0', mane2Shade: '#550080',
        eye: '#476bd1', eyelash: true, eyeStyle: 'glam', eyeshadow: '#3ea8ff', mouthStyle: 'smile',
        magicColor: '#7dd1f5', magicLight: '#c8f0ff',
        maneStyle: 'rarity', tailStyle: 'spiral_curl',
        cutieMark: 'diamond', markColor1: '#96dbff', markColor2: '#56b4eb', markColor3: '#66c2f5'
      }
    },
    {
      id: 'applejack',
      zhName: '苹果嘉儿',
      enName: 'Applejack',
      group: 1,
      groupLabel: '核心主角团',
      tagline: '甜苹果园主干 · 诚实元素',
      homeZone: 'saa_barn',
      spawn: { xPct: 18.8, yPct: 56.5 },
      greetings: [
        'Howdy 伙伴！欢迎来到甜苹果园，来杯刚榨的甜苹果汁吧！🍎',
        '这一整片果园都是我们苹果家族一蹄一蹄种出来的，可带劲啦！🤠',
        '要是走累了就进谷仓前歇歇脚，新鲜苹果管够！',
        '这顶牛仔帽陪我风里来雨里去好多年了，摘下来反倒觉得少了半条魂！',
        '麦托什一声“嗯哼”就能扛完三车果筐，有他在果园里我省心多啦！',
        '史密斯婆婆的秘制闪电苹果酱快开锅咯，整条村道都能闻到甜香 🍯',
        '苹果丽丽又和小伙伴们忙着帮镇民排忧解难，真是个热心肠的小姑娘！',
        '薇诺娜，好姑娘！把那几头溜出围栏的小猪都赶回棚里去！🐶',
        '要问我种苹果的秘诀？老老实实翻土浇水，从不偷工减料，就这么简单。',
        '云宝非要和我比摘苹果，结果飞得太急撞翻半筐，笑得我差点闪着腰！',
        '刚炸好的苹果油饼还脆生生的，别客气，干活前垫垫肚子才有力气 🥧',
        '夕阳把谷仓染成金红色的时候，数着满仓收成，再累都觉得痛快！🌅'
      ],
      config: {
        id: 'applejack',
        name: '苹果嘉儿 Applejack',
        bodyArchetype: 'mare',
        species: 'earth',
        coat: '#faba62', coatShade: '#dc9442', coatOutline: '#7c3f18', coatFarOutline: '#633213',
        mane: '#faf5ab', maneShade: '#ddd27b', maneOutline: '#7d6d22',
        eye: '#46a635', eyelash: true, eyeStyle: 'mare', freckles: '#ffffff', mouthStyle: 'smile',
        hatStyle: 'stetson', hat: '#ca9a56', hatShade: '#a67b3e', hatOutline: '#593d18',
        hairTie: '#ec3f41', accentColor: '#ec3f41',
        maneStyle: 'applejack', tailStyle: 'tied',
        cutieMark: 'apple', markColor1: '#ec3f41', markColor2: '#6bb944', markColor3: '#9c1e20'
      }
    },
    {
      id: 'muffins',
      zhName: '小呆',
      enName: 'Muffins (Derpy)',
      group: 1,
      groupLabel: '核心主角团',
      tagline: '小马谷邮差 · 玛芬蛋糕爱好者',
      homeZone: 'town_hall',
      spawn: { xPct: 49.5, yPct: 49.5 },
      greetings: [
        '玛芬！！呃，我是说——有你的小马谷加急信件！🧁✉️',
        '哎呀我刚才好像不小心把泡泡吹到市政厅钟楼上去了……🫧',
        '嘿嘿，今天也在镇中心广场认真送信中！💛',
        '我真不知道哪里出问题了……可邮包上的蝴蝶结我确实打得很认真呀！',
        '方糖角落的蓝莓玛芬和香蕉核桃玛芬我都爱，挑不过来干脆全买啦！🫐',
        '哎哟！刚才飞过东岸钟楼差点撞上风向标，还好信封一封都没掉！',
        '邮局前辈说只要把信送到收件马手里，就算兜了三圈弯路也是好邮差 📬',
        '有时候云朵看着软绵绵的，一脚踩空才发现里面藏着打雷的小雨云 ⚡',
        '别看我偶尔毛手毛脚的，镇上每家信箱的颜色我可是全都记得清清楚楚！',
        '今天风大，我把帽子系得紧紧的，再加急的包裹也绝不会吹跑哟！',
        '嘿，你看起来走累啦！我邮包里刚好藏了半块没压扁的玛芬，分你吃 🧁',
        '每次看见收信的小马展开笑脸，我就觉得浑身像冒起七彩泡泡一样开心 🫧'
      ],
      config: {
        id: 'muffins',
        name: '小呆 Muffins',
        bodyArchetype: 'mare',
        species: 'pegasus',
        coat: '#c2c5d5', coatShade: '#9ea3b8', coatOutline: '#4a5168', coatFarOutline: '#3b4154',
        mane: '#fffaad', maneShade: '#ded678', maneOutline: '#7a6f20',
        eye: '#e3c53b', eyelash: true, eyeStyle: 'derpy', mouthStyle: 'smile',
        maneStyle: 'messy', tailStyle: 'messy',
        cutieMark: 'bubbles', markColor1: '#dedeff', markColor2: '#e4ffff', markColor3: '#9da8d4'
      }
    },
    {
      id: 'princess_luna',
      zhName: '月亮公主',
      enName: 'Princess Luna',
      group: 1,
      groupLabel: '核心主角团',
      tagline: '黑夜与星月之主 · 皇家天角兽',
      homeZone: 'town_hall',
      spawn: { xPct: 44.2, yPct: 48.2 },
      greetings: [
        '吾乃月亮公主！今夜小马谷的星光格外澄澈，汝可喜欢？🌙✨',
        '咳……紫悦提醒过本宫，在镇上说话不必再用坎特洛特皇家大嗓门了。',
        '愿吾之月华守护小马谷每一场甜美的梦境 🌌',
        '噩梦之夜真是妙极了！小马们献上糖果时的欢声笑语，本宫甚是喜爱 🍬',
        '昨夜巡游梦境时，本宫替一只做噩梦的小马驹变出了一片会唱歌的星空。',
        '姐姐总在白昼操劳，本宫便替她多尝几口镇上的夜宵甜点，不算过分吧？',
        '这叫做“打招呼”还是“闲聊”？本宫仍在研习现代小马们的日常措辞。',
        '既然能与汝在此偶遇，今夜小马谷的乐趣便——咳，便加倍啦！✨',
        '白日阳光刺眼，本宫偶尔会打个哈欠，还望汝莫要见笑……呼啊～',
        '抬头望向东岸钟楼上方，猎户与天马星座今晚排列得格外清晰呢 🔭',
        '那些在深夜仍守望灯火的烘焙师与更夫，本宫一向格外敬重他们。',
        '若汝夜里被烦心事扰了清梦，不妨呼唤吾名，月亮公主自会如约而至 🌙'
      ],
      config: {
        id: 'princess_luna',
        name: '月亮公主 Luna',
        bodyArchetype: 'tall_alicorn',
        species: 'alicorn',
        coat: '#363e7a', coatShade: '#272d5c', coatOutline: '#0d112b', coatFarOutline: '#080a1c',
        mane: '#1c4cc2', maneShade: '#14318f', maneOutline: '#7c52e0',
        mane2: '#4b37ca', mane3: '#6ce4ff', etherealMane: 'luna',
        eye: '#00a89a', eyelash: true, eyeStyle: 'glam', eyeshadow: '#7796ec', mouthStyle: 'smile',
        magicColor: '#5bb8ff', magicLight: '#bce3ff',
        hatStyle: 'royal_crown', neckStyle: 'royal_peytral',
        regalia: '#161626', regaliaShade: '#0d0d1a', regaliaOutline: '#6e66c0',
        accentColor: '#ffffff', regaliaGem: '#ffffff',
        maneStyle: 'royal_luna', tailStyle: 'royal_luna',
        cutieMark: 'luna_moon', markColor1: '#0d0d1a', markColor2: '#ffffff', markColor3: '#5c54a8'
      }
    },

    // ================= GROUP 2: ROYAL + PIE SISTERS + TOWNSFOLK =================
    {
      id: 'princess_celestia',
      zhName: '宇宙公主',
      enName: 'Princess Celestia',
      group: 2,
      groupLabel: '皇家与镇民',
      tagline: '白昼与太阳统治者 · 皇家天角兽',
      homeZone: 'town_hall',
      spawn: { xPct: 46.2, yPct: 48.2 },
      greetings: [
        '早安，我亲爱的小马。今天的小马谷阳光正好 ☀️',
        '我刚乘友谊特快从坎特洛特来探望紫悦，顺便尝尝方糖角落的蛋糕呢 🍰',
        '友谊的魔法让这座小镇每天都熠熠生辉 ✨',
        '其实每次趁护卫不注意多拿一块草莓蛋糕，我都觉得格外开心，嘘——🍓',
        '每天拂晓升起朝阳时，俯瞰小马谷炊烟袅袅的模样，总让我倍感欣慰 🌅',
        '菲洛米娜今天又在花园里调皮拔毛装病，逗得新来的卫兵团团转呢 🔥',
        '看着紫悦和她的朋友们一步步成长，是我这千年来最骄傲的事。',
        '老实说，偶尔溜出漫长的皇家朝会，在小马谷喝杯无拘无束的茶真惬意 ☕',
        '能与妹妹重新并肩守护小马利亚的日夜，再没有什么比这更珍贵了。',
        '待会儿我想去旋转木马精品屋逛逛，顺便夸夸珍奇新设计的丝绸披肩。',
        '上次装作一本正经喝光茶杯捉弄蛋糕夫妇，他们吓一跳的表情真可爱呢！',
        '愿温暖的日光常伴你左右，无论走多远，这里永远欢迎你回来 ☀️'
      ],
      config: {
        id: 'princess_celestia',
        name: '宇宙公主 Celestia',
        bodyArchetype: 'tall_alicorn',
        species: 'alicorn',
        coat: '#fef7fb', coatShade: '#e3d3dc', coatOutline: '#8f6f84', coatFarOutline: '#73586a',
        mane: '#55c6d4', maneShade: '#3a98ad', maneOutline: '#3b6c8c',
        mane2: '#6ad9a8', mane3: '#e599f2', mane4: '#80a4ee', etherealMane: 'celestia',
        eye: '#c45ec2', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smile',
        magicColor: '#ffe066', magicLight: '#fff7ba',
        hatStyle: 'royal_crown', neckStyle: 'royal_peytral',
        regalia: '#ffe398', regaliaShade: '#dfb558', regaliaOutline: '#85621e',
        accentColor: '#be62c8', regaliaGem: '#be62c8',
        maneStyle: 'royal_celestia', tailStyle: 'royal_celestia',
        cutieMark: 'celestia_sun', markColor1: '#fdf5b7', markColor2: '#fdd68f', markColor3: '#fac18a'
      }
    },
    {
      id: 'princess_cadance',
      zhName: '音韵公主',
      enName: 'Princess Cadance',
      group: 2,
      groupLabel: '皇家与镇民',
      tagline: '爱之公主 · 水晶帝国统治者',
      homeZone: 'train_station',
      spawn: { xPct: 50.8, yPct: 21.8 },
      greetings: [
        '阳光闪耀，瓢虫唤醒！好久不见呀，真高兴来小马谷做客 💎💖',
        '火车站广场的花开得真漂亮，和水晶帝国一样充满爱意呢！',
        '记得常给身边的小马一个温暖的拥抱哦 🌸',
        '以前给紫悦当保姆的时候，她总拉着我一遍遍跳那支瓢虫舞呢 🐞',
        '闪耀盔甲正忙着安顿行李，一听我要来小马谷，他连护盾术都差点放歪！',
        '小风雪之心精力太旺盛了，刚下友谊特快就想追着广场上的气球飞 🎈',
        '水晶帝国常年飘雪，可只要大家心怀善意，水晶之心就会散发出暖意 ❄️',
        '刚才在街角看到两匹小马拌嘴，我悄悄挥了点爱之魔法，他们立马和好啦 ✨',
        '乘友谊特快一路看风景南下，绿油油的小马谷总能瞬间抚平旅途疲惫 🚂',
        '待会儿要带一盒水晶浆果派去金橡树图书馆，紫悦一定会高兴坏了！',
        '其实比起高高的水晶塔，能像这样在阳光下慢慢散步聊天，更让我着迷。',
        '无论你是初次来访还是老朋友，愿你在这里收获满满的温柔与心动 💖'
      ],
      config: {
        id: 'princess_cadance',
        name: '音韵公主 Cadance',
        bodyArchetype: 'tall_alicorn',
        species: 'alicorn',
        coat: '#ffcbe4', coatShade: '#dfa3c0', coatOutline: '#8a4b6c', coatFarOutline: '#6e3c56',
        mane: '#732da2', maneShade: '#541d7a', maneOutline: '#3a1257',
        mane2: '#d03092', mane2Shade: '#a11e6f',
        mane3: '#f4e9a8', mane3Shade: '#d6c87a',
        eye: '#9653bd', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smile',
        magicColor: '#78e0ff', magicLight: '#d4f6ff',
        hatStyle: 'royal_crown', neckStyle: 'royal_peytral',
        regalia: '#fae37d', regaliaShade: '#d3a82e', regaliaOutline: '#7d5d12',
        accentColor: '#b863c4', regaliaGem: '#b863c4',
        maneStyle: 'royal_cadance', tailStyle: 'royal_cadance',
        cutieMark: 'crystal_heart', markColor1: '#50c9e4', markColor2: '#8dfffd', markColor3: '#e4c137'
      }
    },
    {
      id: 'maud_pie',
      zhName: '石灰派',
      enName: 'Maud Pie',
      group: 2,
      groupLabel: '皇家与镇民',
      tagline: '岩石学博士 · 碧琪的大姐',
      homeZone: 'sugarcube',
      spawn: { xPct: 57.0, yPct: 75.3 },
      greetings: [
        '石头。它是灰色的。我很喜欢它。🪨',
        '碧琪在方糖角落烤了石头糖，我特地来探望她。',
        '这块鹅卵石的沉积纹理相当迷人。我其实非常兴奋。',
        '这是我的宠物巨石。它今天心情不错。你看它的棱角就知道了。🪨',
        '我写了首新诗。石头，灰色，坚硬，又是石头。这首比较抒情。',
        '我拿到了岩石学博士学位。不过我最喜欢的头衔还是碧琪的姐姐。',
        '紫石拱桥的建材是优质的变质岩。站在这里让我内心波澜壮阔。',
        '珍奇很喜欢宝石。巧了，宝石本质上也是矿物结晶。我们很有共同语言 💎',
        '有人说我表情太冷淡。其实我刚才已经挑起一毫米眉毛，表达了狂喜。',
        '碧琪给我串了条石头糖项链，我每天都戴在最贴近心口的地方。',
        '镇外溪边藏着几块罕见的玄武岩，待会儿我要去和它们安静待一下午。',
        '你站在这里和我聊了这么久。按我的标准，我们已经是挚友了。🪨'
      ],
      config: {
        id: 'maud_pie',
        name: '石灰派 Maud Pie',
        bodyArchetype: 'mare',
        species: 'earth',
        coat: '#b8b7be', coatShade: '#96959e', coatOutline: '#4f4e59', coatFarOutline: '#3f3e47',
        mane: '#9885b7', maneShade: '#786696', maneOutline: '#3f3059',
        eye: '#4bb39f', eyelash: true, eyeStyle: 'sleepy_lids', eyeshadow: '#9885b7', mouthStyle: 'neutral',
        outfitStyle: 'maud_dress', dress: '#53829f', dressShade: '#426a82', dressOutline: '#264050', belt: '#3b4144',
        maneStyle: 'maud', tailStyle: 'straight',
        cutieMark: 'maud_rock', markColor1: '#9ab0b7', markColor2: '#547176', markColor3: '#30474b'
      }
    },
    {
      id: 'marble_pie',
      zhName: '玉琪派',
      enName: 'Marble Pie',
      group: 2,
      groupLabel: '皇家与镇民',
      tagline: '害羞的岩石农场小妹 · 碧琪双胞胎姐妹',
      homeZone: 'sugarcube',
      spawn: { xPct: 56.2, yPct: 77.4 },
      greetings: [
        '嗯哼……（轻轻点头微笑）💜',
        '嗯哼～（悄悄躲到石灰姐姐旁边）',
        '小马谷的花……很漂亮。嗯哼。',
        '嗯哼……（把一朵小雏菊悄悄放在你蹄边）🌼',
        '碧琪姐姐烤的蛋糕……好香。嗯哼～',
        '（拨了拨挡住眼睛的长刘海，小声问好）你好……',
        '石青姐姐其实很温柔的……只是声音大了点。嗯哼。',
        '甜苹果园那边的红苹果……又大又甜呢。嗯哼……🍎',
        '（低头看手里圆滚滚的玻璃弹珠，悄悄露出微笑）✨',
        '方糖角落很热闹……虽然有点害羞，但我很喜欢。嗯哼。',
        '风吹过来软软的……比岩石农场暖和好多。嗯哼～',
        '呀……？（被轻轻打招呼吓了一跳，随即害羞点头）嗯哼 💜'
      ],
      config: {
        id: 'marble_pie',
        name: '玉琪派 Marble Pie',
        bodyArchetype: 'mare',
        species: 'earth',
        coat: '#c2cdcd', coatShade: '#9ca9a9', coatOutline: '#4b5757', coatFarOutline: '#3c4646',
        mane: '#607878', maneShade: '#4a5f5f', maneOutline: '#243030',
        mane2: '#819b93', mane2Shade: '#647c75',
        eye: '#8d5cc4', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smile',
        maneStyle: 'marble', tailStyle: 'marble_long',
        cutieMark: 'marbles', markColor1: '#9d8cb0', markColor2: '#88799c', markColor3: '#d1c5de'
      }
    },
    {
      id: 'limestone_pie',
      zhName: '石青派',
      enName: 'Limestone Pie',
      group: 2,
      groupLabel: '皇家与镇民',
      tagline: '岩石农场看守者 · 派家大姐',
      homeZone: 'sugarcube',
      spawn: { xPct: 58.0, yPct: 76.3 },
      greetings: [
        '别碰我的石头！……好吧，看在碧琪的面子上让你走过去。😤',
        '哼，小马谷的泥土软绵绵的，还是岩石农场结实！',
        '盯着我看干嘛？快去帮碧琪买块蛋糕！',
        '霍尔德巨石可是派家祖传宝贝，你在岩石农场敢靠近半步我就赶马了！',
        '我是派家老大，农场里外全靠我盯着，哪有工夫整天嘻嘻哈哈的！',
        '谁要是敢欺负玉琪，管你是飞马还是独角兽，先问问我的硬蹄子答不答应！',
        '哼，这杯碧琪硬塞给我的蓝莓奶昔……勉强算及格吧，不许笑！',
        '小马谷到处都是花花草草，连踩一脚都软塌塌的，一点气势都没有。',
        '不过甜苹果园那个戴帽子的姑娘干活挺利落，倒算个实在小马 🍎',
        '吵死了！刚才那声礼花炮差点把我耳朵震聋，碧琪真该消停会儿……',
        '要是我哪天不管着她们三个，岩石农场早被彩带和鹅卵石堆翻天了！',
        '……行吧，看你也没乱碰东西的份上，允许你在这儿多歇两分钟。😤'
      ],
      config: {
        id: 'limestone_pie',
        name: '石青派 Limestone',
        bodyArchetype: 'mare',
        species: 'earth',
        coat: '#9495b9', coatShade: '#747599', coatOutline: '#3a3854', coatFarOutline: '#2d2b42',
        mane: '#c7cecf', maneShade: '#a2abae', maneOutline: '#4d595c',
        eye: '#b5be2c', eyelash: true, eyeStyle: 'grumpy', mouthStyle: 'frown',
        maneStyle: 'limestone', tailStyle: 'jagged',
        cutieMark: 'lime_rock', markColor1: '#90ba40', markColor2: '#619623', markColor3: '#ccced2'
      }
    },
    {
      id: 'aloe',
      zhName: '芦荟',
      enName: 'Aloe',
      group: 2,
      groupLabel: '皇家与镇民',
      tagline: '小马谷水疗馆接待师 · 粉衣蓝鬃',
      homeZone: 'day_spa',
      spawn: { xPct: 39.6, yPct: 45.6 },
      greetings: [
        '欢迎光临小马谷水疗馆～要预约蒸汽浴和蹄部护理吗？🫧🌸',
        '珍奇和柔柔每周都会来我们这里放松一下呢！',
        '深呼吸，闻一闻新鲜的薰衣草与莲花清香吧～',
        '妹妹芙蓉刚调好今天的矿物泥浴，温温热热的，敷完毛色会亮一整个度哦 ✨',
        '云宝偶尔被珍奇拉来做护理，嘴上嫌麻烦，结果躺下五分钟就睡着了呢 🤭',
        '先喝杯温热的柠檬马鞭草茶吧，把一路奔波的疲惫全都慢慢呼出去 ☕',
        '听着水疗馆里轻柔的水流声，连最紧绷的翅膀和肩膀都会不知不觉松开。',
        '节庆游行一结束，镇上的小马们总会排着队来泡脚，生意可红火啦！',
        '飞马朋友风吹久了羽毛容易毛躁，我们特制的莲花护羽油口碑超好哟 🪷',
        '要是走得蹄子发酸，不妨来试试温热玫瑰花瓣泡浴，保准浑身轻盈起来 🌹',
        '泽可拉常给我们送来自采的草本浴盐，泡完解乏又带着清新的林间木香 🌿',
        '你今天的眼神有点小困呢，要不要先预约明早的第一场芬芳蒸汽浴？🫧'
      ],
      config: {
        id: 'aloe',
        name: '芦荟 Aloe',
        bodyArchetype: 'mare',
        species: 'earth',
        coat: '#ffb2d6', coatShade: '#db8cb1', coatOutline: '#7d3d5e', coatFarOutline: '#63304b',
        mane: '#7cd6ff', maneShade: '#59b3df', maneOutline: '#24648f',
        mane2: '#d9f7ff',
        eye: '#3877b8', eyelash: true, eyeStyle: 'glam', eyeshadow: '#b9e3f2', mouthStyle: 'smile',
        hatStyle: 'spa_headband', neckStyle: 'spa_collar',
        headband: '#ffffff', hatShade: '#e4eef0', headbandOutline: '#7c9b9a',
        bandButton: '#ff91c8', accentColor: '#ff91c8',
        maneStyle: 'spa_bun', tailStyle: 'spa_roll',
        cutieMark: 'lotus', markColor1: '#ffffff', markColor2: '#f692c5', markColor3: '#ffd5eb'
      }
    },
    {
      id: 'lotus_blossom',
      zhName: '芙蓉',
      enName: 'Lotus Blossom',
      group: 2,
      groupLabel: '皇家与镇民',
      tagline: '小马谷水疗馆理疗师 · 蓝衣粉鬃',
      homeZone: 'day_spa',
      spawn: { xPct: 40.9, yPct: 46.2 },
      greetings: [
        '逛小马谷走累了吧？进来敷个黄瓜泥面膜舒缓一下呀 🥒✨',
        '我和姐姐芦荟刚刚把热水池调到了最舒服的温度！',
        '放松双肩，让暖暖的蒸汽带走一切疲惫吧 💙',
        '珍奇和柔柔每周都会来约下午场，顺便聊聊镇上的新鲜事呢 🫧',
        '刚换了新一批燕麦泥浆池，泡完连毛色都会亮一个度哦！',
        '别怕，壮壮给客马按肩的时候嗓门虽大，手法其实温柔得很 💪',
        '小马蹄子走多了鹅卵石路容易干裂，要不要顺便做个蹄部抛光？',
        '刚才碧琪又悄悄偷吃敷脸用的黄瓜片，真拿那孩子没办法呀 😆',
        '这罐干薰衣草是从泽可拉那里换来的，泡澡时闻着特别安神 🌿',
        '把烦恼都留在门外吧，踏进水疗馆就只管听水声和风铃就好。',
        '下雨天最适合躲进暖烘烘的蒸汽房，连鬃毛都不会毛躁啦 ☔',
        '要是被谁轻轻戳了鼻尖吓一跳，来喝口薄荷花茶压压惊吧 🍵'
      ],
      config: {
        id: 'lotus_blossom',
        name: '芙蓉 Lotus Blossom',
        bodyArchetype: 'mare',
        species: 'earth',
        coat: '#7cd6ff', coatShade: '#5cb2db', coatOutline: '#24628c', coatFarOutline: '#1c4e70',
        mane: '#ffb2d6', maneShade: '#db8cb1', maneOutline: '#7d3d5e',
        mane2: '#ffd5eb',
        eye: '#3877b8', eyelash: true, eyeStyle: 'glam', eyeshadow: '#b9e3f2', mouthStyle: 'smile',
        hatStyle: 'spa_headband', neckStyle: 'spa_collar',
        headband: '#ffffff', hatShade: '#e4eef0', headbandOutline: '#7c9b9a',
        bandButton: '#ff91c8', accentColor: '#ff91c8',
        maneStyle: 'spa_bun', tailStyle: 'spa_roll',
        cutieMark: 'lotus', markColor1: '#ffffff', markColor2: '#f4b8d8', markColor3: '#ff91c8'
      }
    },
    {
      id: 'zecora',
      zhName: '泽可拉',
      enName: 'Zecora',
      group: 2,
      groupLabel: '皇家与镇民',
      tagline: '永恒自由森林草药萨满 · 押韵智者',
      homeZone: 'zecora_hut',
      spawn: { xPct: 89.6, yPct: 79.4 },
      greetings: [
        '踏入幽林莫惊慌，草药清香飘四方；若寻良方解疑惑，且坐灶旁话家常 🌿',
        '切记勿碰毒玩笑，林深雾重莫乱跑；朋友来访皆贵客，一碗热汤暖今朝 ✨',
        '远道而来意气豪，森林虽暗心自明，愿君此行多安好！',
        '锅中汤药正微沸，林间清露添芳菲；莫以表象论真伪，静心细看自生慧 🔮',
        '丽丽常来学熬汤，小小蹄儿添草忙；莫嫌火候太绵长，好药皆从耐心藏 🌱',
        '满屋面具刻古纹，皆藏远乡草木魂；林间虽有迷雾困，心怀善念自无尘 🌙',
        '柔柔偶来采鲜苔，林中小兽皆徘徊；万物生灵各有爱，轻步缓行莫惊骇 🦋',
        '集市人声似潮涌，昔日避我今相拥；疑云散尽乐融融，善意无界处处通 ✨',
        '若遇烦忧睡难安，取瓣紫花泡清泉；今夜星河悬林畔，好梦随香入枕边 ⭐',
        '梦魇之夜灯火耀，糖果满篮孩童笑；莫怕怪谈与诡道，勇气如灯把夜照 🎃',
        '紫悦常翻古药图，问我草木妙用处；典籍虽载千般物，亲手栽种方知足 📜',
        '细雨轻敲茅屋顶，炉火未歇茶气清；若君暂留歇蹄影，共赏青林一段静 🌧️'
      ],
      config: {
        id: 'zecora',
        name: '泽可拉 Zecora',
        bodyArchetype: 'zebra',
        zebraStripes: true,
        species: 'earth',
        coat: '#e1dce2', coatShade: '#aea8b6', coatOutline: '#45434d', coatFarOutline: '#34323b',
        stripes: '#6b6978', stripesDark: '#4b4957', hooves: '#3d3c42',
        mane: '#ffffff', maneShade: '#d8d4de', maneOutline: '#45434d',
        mane2: '#5f5d6b', mane2Shade: '#45434d',
        eye: '#19869b', eyelash: false, eyeStyle: 'classic', mouthStyle: 'smile',
        neckStyle: 'gold_rings', jewelry: '#fac42d', jewelryShade: '#d49f1d', jewelryOutline: '#735818', jewelryHi: '#ffff78',
        maneStyle: 'mohawk', tailStyle: 'zebra_tuft',
        cutieMark: 'tribal_sun', markColor1: '#6b6978', markColor2: '#45434d'
      }
    },
    {
      id: 'trixie',
      zhName: '特丽克西',
      enName: 'Trixie Lulamoon',
      group: 2,
      groupLabel: '皇家与镇民',
      tagline: '伟大而全能的魔术师！',
      homeZone: 'town_hall',
      spawn: { xPct: 43.0, yPct: 52.8 },
      greetings: [
        '睁大双眼！伟大而全能的特丽克西即将在广场献上烟花魔术！🎆🎩',
        '哼哼，你觉得特丽克西的星空披风和绿松石胸针帅呆了吧！✨',
        '买票看秀！下一秒——嘭！（冒出一团紫色烟雾）',
        '特丽克西可从不使用廉价戏法……咳，刚才那只兔子是自己跑出来的！',
        '星光熠熠答应今天帮我操控舞台聚光灯，你可千万别眨眼哦！🌟',
        '请收好你的花生酱饼干，特丽克西演出前必须保持神秘与优雅！',
        '紫悦就算会背一整座图书馆的咒语，论舞台气场也赢不了特丽克西！🎩',
        '别戳伟大而全能的特丽克西的鼻尖！至少……至少得先鼓掌喝彩才行！',
        '我的魔术篷车就停在镇子边上，里面装满了全小马利亚最闪亮的道具！',
        '咳，刚才把茶杯变成一只巨型车轮绝对是即兴艺术，特丽克西从不失手！',
        '上次在市政厅广场那场烟花压轴，连云宝都看呆了——好吧，她只是眯了下眼！',
        '凡有灯光照耀之处，皆是特丽克西的舞台！观众朋友，掌声再热烈点嘛 👏✨'
      ],
      config: {
        id: 'trixie',
        name: '特丽克西 Trixie',
        bodyArchetype: 'mare',
        species: 'unicorn',
        coat: '#6cb2ea', coatShade: '#5493c9', coatOutline: '#245d8c', coatFarOutline: '#1a4970',
        mane: '#c6eefc', maneShade: '#9cc4d6', maneOutline: '#5d8194',
        mane2: '#ddf6ff',
        eye: '#9c12b8', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smirk',
        magicColor: '#e078ff', magicLight: '#f7d4ff',
        hatStyle: 'wizard_hat', outfitStyle: 'wizard_cloak',
        hat: '#9c4dff', hatShade: '#7a34d4', hatOutline: '#562199',
        cloak: '#9c4dff', cloakShade: '#7a34d4', cloakOutline: '#562199',
        accentColor: '#fae04e', accentColor2: '#1ec6ff',
        stripes: '#1ee0c6', belt: '#148c82',
        maneStyle: 'trixie', tailStyle: 'trixie',
        cutieMark: 'trixie_wand', markColor1: '#71a2cd', markColor2: '#82def4', markColor3: '#ffffff'
      }
    },
    {
      id: 'big_mcintosh',
      zhName: '麦托什',
      enName: 'Big McIntosh',
      group: 2,
      groupLabel: '皇家与镇民',
      tagline: '甜苹果园大力士 · 苹果嘉儿的哥哥',
      homeZone: 'saa_farmhouse',
      spawn: { xPct: 22.8, yPct: 50.2 },
      greetings: [
        'Eeyup! 🍎',
        'Eeyup……今天的苹果格外甜。',
        'Nope，这些苹果车我一匹马就拉得动！',
        'Nope。',
        'Eeyup，天刚亮就把东边果林的苹果踹完啦。',
        '（低沉哼起小马合声团的低音旋律）嗯嗯……咳，Eeyup 🎵',
        '问我甜糖贝儿烤的松饼好不好吃？……Eeyup！🥧❤️',
        '聪明裤？Nope，那玩意儿早收柜子里了……绝不外借。',
        '嘉儿总想一个人扛下全园的活，我就悄悄多拉两车苹果吧。',
        '丽丽和童子军又在树屋折腾新点子？Eeyup，我盯着呢，摔不着。',
        '史密斯婆婆熬的苹果汁最解乏，你也来一杯？Eeyup 🧃',
        '拉犁、修谷仓、搬木桶——踏踏实实干活，心里最敞亮。Eeyup。'
      ],
      config: {
        id: 'big_mcintosh',
        name: '麦托什 Big Mac',
        bodyArchetype: 'stallion',
        species: 'earth',
        coat: '#e64a57', coatShade: '#bf3246', coatOutline: '#6b1529', coatFarOutline: '#541020',
        mane: '#fbba62', maneShade: '#de9640', maneOutline: '#824514',
        eye: '#46a635', eyelash: false, eyeStyle: 'stallion_calm', freckles: '#fff6ad', mouthStyle: 'smile',
        fetlocks: '#fff8ac', fetlocksShade: '#dfd27e', fetlocksOutline: '#856e2c',
        neckStyle: 'yoke', yoke: '#c8954d', yokeShade: '#a87938', yokeOutline: '#593d18', yokePost: '#a2ae9e',
        maneStyle: 'bigmac', tailStyle: 'stallion_shaggy',
        cutieMark: 'green_apple', markColor1: '#87d557', markColor2: '#b6f677', markColor3: '#5eba4a', markColor4: '#ad8341'
      }
    },
    {
      id: 'cheerilee',
      zhName: '采妮',
      enName: 'Cheerilee',
      group: 2,
      groupLabel: '皇家与镇民',
      tagline: '小马谷学校温柔班主任',
      homeZone: 'schoolhouse',
      spawn: { xPct: 37.0, yPct: 74.6 },
      greetings: [
        '同学们早安！今天我们要学习小马谷的历史与可爱标志的故事哦 🌼📚',
        '欢迎来参观小马谷学校，铃声快响啦！🔔',
        '看到每个小马驹每天都开开心心成长，就是我最大的幸福！',
        '我的三朵笑脸雏菊可爱标志，寓意着希望孩子们像花一样绽放 🌼',
        '丽丽、甜心宝宝和醒目露露，下课后再开童子军会议好吗？😄',
        '那张我小时候烫蓬蓬头的旧照片……哎呀，以后可不许随便翻出来了！',
        '校报专栏一定要写实话才行，上次风波之后大家可都长记性啦 📰',
        '每逢心蹄节我就有点提心吊胆，生怕孩子们又偷偷配什么奇奇怪怪的饮料！',
        '等春天花开满坡，我打算带全班去甜苹果园做一次自然观察写生 🎨',
        '提亚拉最近主动帮同学整理粉笔和课本，看着她慢慢变好我真欣慰。',
        '放学后的教室静悄悄的，擦完黑板还能听见窗外飞马掠过的风声。',
        '别小看任何一颗好奇心，小马利亚的未来可都藏在孩子们的提问里呢 ✨'
      ],
      config: {
        id: 'cheerilee',
        name: '采妮 Cheerilee',
        bodyArchetype: 'mare',
        species: 'earth',
        coat: '#c05b92', coatShade: '#9c4374', coatOutline: '#591b3d', coatFarOutline: '#45142f',
        mane: '#f5b5cf', maneShade: '#d48eab', maneOutline: '#7d3557',
        mane2: '#f7d6e7', mane2Shade: '#deb6cb',
        eye: '#72b865', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smile',
        maneStyle: 'cheerilee', tailStyle: 'spiral_curl',
        cutieMark: 'daisies', markColor1: '#f8d6e6', markColor2: '#fff6b0', markColor3: '#9d6769'
      }
    },

    // ================= GROUP 3: CMCs, FILLIES & SPECIAL COMPANIONS =================
    {
      id: 'apple_bloom',
      zhName: '苹果丽丽',
      enName: 'Apple Bloom',
      group: 3,
      groupLabel: '小马驹与伙伴',
      tagline: '可爱标志童子军创始人 · 苹果小妹',
      homeZone: 'cmc_clubhouse',
      spawn: { xPct: 15.2, yPct: 83.2 },
      greetings: [
        '可爱标志童子军，集合！！今天去树屋开作战会议啦！🎀🍎',
        '快看我头上的蝴蝶结，是不是超级显眼？',
        '甜心宝宝，醒目露露，咱们出发去帮别的小马找天赋吧！',
        '今天刚给树屋的木栏杆钉了新木板，木工活儿我可是越来越顺手啦 🔨',
        '泽可拉夸我熬草药的时候火候抓得准，下回我要试着调一瓶亮毛水！',
        '嘉儿姐总把我当小不点看，其实我早就敢一个人把苹果篮扛进谷仓啦！',
        '要是哪匹小马正为自己的天赋发愁，尽管来果园树屋找我们童子军！🌟',
        '刚才差点踩到满地滚落的红苹果，幸好麦托什哥一把接住了木桶 😅',
        '巴布西西从马哈顿寄来的明信片贴满了树屋墙壁，真想再去逛逛呀 ✉️',
        '别扯我头上的大蝴蝶结啦，这可是嘉儿姐亲手替我系得最端正的！',
        '听说保龄球馆新开了趣味赛，咱们童子军要不要组队去拿个奖杯？🎳',
        '每次帮别的小马解开心结，心里那种亮晶晶的感觉比吃苹果派还甜 🥧'
      ],
      config: {
        id: 'apple_bloom',
        name: '苹果丽丽 Apple Bloom',
        bodyArchetype: 'filly',
        species: 'earth',
        coat: '#f3f49b', coatShade: '#d6d474', coatOutline: '#7a6f28', coatFarOutline: '#61581f',
        mane: '#f5415f', maneShade: '#cc2948', maneOutline: '#6e1028',
        eye: '#f28538', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smile',
        hatStyle: 'big_bow', bow: '#f35f91', bowShade: '#d43374', bowOutline: '#6e1338',
        maneStyle: 'filly_bob', tailStyle: 'filly_wave',
        cutieMark: 'none'
      }
    },
    {
      id: 'sweetie_belle',
      zhName: '甜心宝宝',
      enName: 'Sweetie Belle',
      group: 3,
      groupLabel: '小马驹与伙伴',
      tagline: '可爱标志童子军歌手 · 珍奇的妹妹',
      homeZone: 'cmc_clubhouse',
      spawn: { xPct: 16.8, yPct: 83.6 },
      greetings: [
        '啦啦啦～我在给童子军写新的主题歌哦！🎵✨',
        '我保证这次不会把姐姐的礼服剪坏……大概吧！💜',
        '走吧走吧，去旋转木马精品屋或者树屋玩！',
        '我刚试着给姐姐做爱心早餐……可吐司和果汁怎么一起烤焦了呀？！🍞💨',
        '我的独角兽悬浮魔法进步超大，现在能稳稳端起三本歌谱不抖啦！✨',
        '呀——刚唱到高音又不小心破音了！你可千万别告诉醒目露露 🎤😳',
        '姐妹运动会那天一身泥巴的珍奇姐，其实比穿高定礼服时还要帅气呢！',
        '欧泊今天心情看着不太妙，路过旋转木马精品屋可得小心它的猫爪 🐾',
        '写歌词卡壳的时候，我就喜欢趴在紫石拱桥边听河水叮咚打节拍 🎶',
        '苹果丽丽负责画行动计划，我负责编励志战歌，咱们分工天衣无缝！',
        '哼，别老捏我脸颊啦，我可是能上大舞台独唱的成熟小独角兽！',
        '要是你也喜欢唱歌，改天一起去树屋排练一首小马谷合唱曲吧！💜'
      ],
      config: {
        id: 'sweetie_belle',
        name: '甜心宝宝 Sweetie Belle',
        bodyArchetype: 'filly',
        species: 'unicorn',
        coat: '#efeded', coatShade: '#d1cbd4', coatOutline: '#73697a', coatFarOutline: '#5b5361',
        mane: '#b28dc1', maneShade: '#906aa1', maneOutline: '#4a3357',
        mane2: '#f6b8d2', mane2Shade: '#d692b0',
        eye: '#79b86c', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smile',
        magicColor: '#79d97c', magicLight: '#c4f7c6',
        maneStyle: 'filly_curl', tailStyle: 'filly_curl',
        cutieMark: 'none'
      }
    },
    {
      id: 'scootaloo',
      zhName: '醒目露露',
      enName: 'Scootaloo',
      group: 3,
      groupLabel: '小马驹与伙伴',
      tagline: '可爱标志童子军特技滑板王 · 云宝铁粉',
      homeZone: 'cmc_clubhouse',
      spawn: { xPct: 18.2, yPct: 83.0 },
      greetings: [
        '哇哦！刚才云宝从我们头顶飞过去了，太酷了！！⚡🛹',
        '虽然我的小翅膀还小，但滑板加速全小马谷第一！',
        'CMC 万岁！下一个冒险任务是什么？',
        '盯紧前方！看我用翅膀涡轮加速来个三百六十度滑板飞跃——呼呼！🛹💨',
        '云宝答应周末带我练新花样，我连头盔都擦得反光啦！⚡',
        '别叫我穿蕾丝裙子，那玩意儿骑滑板车的时候肯定会卷进轮子里！',
        '其实露营讲鬼故事的时候……咳，我才没钻进云宝翅膀底下呢！😳',
        '白尾林那条下坡弯道最刺激，每次和丽丽、甜心宝宝冲下去都爽爆了！',
        '想加入云宝后援会吗？入会第一条就是得承认彩虹音爆宇宙最帅！🌈',
        '滑板车后轮刚才又磨平了，待会儿得找苹果丽丽借扳手紧一紧螺丝 🔧',
        '飞不飞得上云端有什么关系，贴着地面飙出残影一样帅气十足！',
        '喂，要不要来比一场绕镇竞速？从市政厅冲到紫石拱桥，我让你三秒！'
      ],
      config: {
        id: 'scootaloo',
        name: '醒目露露 Scootaloo',
        bodyArchetype: 'filly',
        species: 'pegasus',
        cannotFly: true, // Canon lore (Scootaloo ONLY): winged Pegasus who cannot fly!
        coat: '#f9b764', coatShade: '#dc9342', coatOutline: '#803e15', coatFarOutline: '#663110',
        mane: '#bf5d93', maneShade: '#9c3b72', maneOutline: '#5e103d',
        mane2: '#d66da8',
        eye: '#8455a6', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smirk',
        maneStyle: 'filly_spiky', tailStyle: 'stubby',
        cutieMark: 'none'
      }
    },
    {
      id: 'babs_seed',
      zhName: '巴布西西',
      enName: 'Babs Seed',
      group: 3,
      groupLabel: '小马驹与伙伴',
      tagline: '马哈顿分部小马驹 · 苹果丽丽的表姐',
      homeZone: 'saa_gate',
      spawn: { xPct: 26.8, yPct: 54.4 },
      greetings: [
        '嘿！我特地从马哈顿来甜苹果园看丽丽表妹啦！✂️🍎',
        '新发型怎么样？等我以后开了发廊一定给你打折！',
        '小马谷比马哈顿热闹又亲切多啦！',
        '马哈顿的街道整天车水马龙，还是甜苹果园的泥土香让人踏实呀！',
        '谁要是敢欺负我表妹或者童子军的小伙伴，我第一个站出来撑腰！💪',
        '别乱动，你刘海左边翘起一撮小呆毛，让我拿梳子帮你顺一顺 ✂️',
        '我那把银剪刀可爱标志刚冒出来那天，全马哈顿分部的小伙伴都欢呼疯了！',
        '当初帮丽丽做金色南瓜花车虽然闹了大乌龙，现在想起来倒挺怀念的 🎃',
        '听说旋转木马精品屋的时尚眼光一流，我想去偷师几招搭配鬃毛的秘诀 ✨',
        '别看我说话直来直去，在马哈顿讨生活可都得有这股利落劲儿！',
        '史密斯婆婆塞给我的闪电苹果派还没吃完，回程火车上正好当零嘴 🥧',
        '下回你去马哈顿玩记得找我，我带你逛遍最潮的甜品店和沙龙街！'
      ],
      config: {
        id: 'babs_seed',
        name: '巴布西西 Babs Seed',
        bodyArchetype: 'filly',
        species: 'earth',
        coat: '#dc9e41', coatShade: '#b87f2c', coatOutline: '#66400e', coatFarOutline: '#50320a',
        mane: '#f7415f', maneShade: '#cc2a48', maneOutline: '#6e1028',
        mane2: '#fa768d', mane2Shade: '#d6526c',
        eye: '#79b52c', eyelash: true, eyeStyle: 'mare', freckles: '#fbfdb3', mouthStyle: 'smirk',
        maneStyle: 'babs_sweep', tailStyle: 'stubby',
        cutieMark: 'scissors', markColor1: '#acd1d9', markColor2: '#98223b', markColor3: '#8ec0cd'
      }
    },
    {
      id: 'diamond_tiara',
      zhName: '提亚拉',
      enName: 'Diamond Tiara',
      group: 3,
      groupLabel: '小马驹与伙伴',
      tagline: '富饶家千金 · 闪耀发冠小马驹',
      homeZone: 'schoolhouse',
      spawn: { xPct: 35.2, yPct: 75.8 },
      greetings: [
        '哼，我的银钻发冠今天也一样闪闪发亮吧？👑✨',
        '好吧……其实我现在也会帮学校做点好事的！',
        '希尔瓦，咱们放学一起去方糖角落吃圣代吧！',
        '学校新修的游乐场秋千和滑梯，可都是我拍板找爸爸出资建的呢！',
        '别误会，我才不是在讨好谁——优秀的小马本来就该懂得带领大家 👑',
        '以前老听妈妈说只有高人一等才算成功，现在我才知道朋友比面子珍贵多了。',
        '希尔瓦是我最铁的闺蜜，我们的专属碰拳暗号可不轻易展示给外马看！',
        '虽说我以前和苹果丽丽她们斗过嘴，但不得不承认，童子军点子真不少。',
        '这顶发冠擦得一尘不染，阳光一照就能照亮半条校园走廊 ✨',
        '喂，策划班级义卖会这种大事，没有我来统筹预算怎么行得通？📋',
        '爸爸的杂货行刚进了批上等闪电苹果酱，连挑剔的我也觉得超赞！',
        '哼，今天心情不错，就破例允许你和我并肩逛一逛市政厅广场吧！'
      ],
      config: {
        id: 'diamond_tiara',
        name: '提亚拉 Diamond Tiara',
        bodyArchetype: 'filly',
        species: 'earth',
        coat: '#fdc3fc', coatShade: '#db9adb', coatOutline: '#824982', coatFarOutline: '#663966',
        mane: '#bb99dc', maneShade: '#9673ba', maneOutline: '#533873',
        mane2: '#ffffff', mane2Shade: '#dce0ed',
        eye: '#468fd1', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smirk',
        hatStyle: 'tiara', tiara: '#bfc9e2', tiaraShade: '#94a6d0', tiaraOutline: '#4a597d',
        accentColor2: '#ffffff',
        maneStyle: 'filly_curl', tailStyle: 'filly_curl',
        cutieMark: 'tiara_mark', markColor1: '#bfc9e2', markColor2: '#718abf', markColor3: '#ffffff'
      }
    },
    {
      id: 'silver_spoon',
      zhName: '希尔瓦',
      enName: 'Silver Spoon',
      group: 3,
      groupLabel: '小马驹与伙伴',
      tagline: '优雅圆框眼镜小马驹 · 提亚拉闺蜜',
      homeZone: 'schoolhouse',
      spawn: { xPct: 38.8, yPct: 75.8 },
      greetings: [
        '推一下眼镜～今天小马谷的校园广场也井井有条呢 👓✨',
        '我的冰蓝圆框眼镜和珍珠项链搭配得很优雅吧？',
        '提亚拉，记得放学后一起去逛精品屋哦！',
        '提亚拉脾气其实没外表那么倔，只要有朋友拉她一把，她比谁都靠谱呢 💖',
        '真正的好闺蜜可不是一味附和，关键时刻敢讲真话才算够朋友呀！',
        '刚才路过方糖角落，橱窗里的镀银勺子造型曲奇简直像为我定做的 🍪',
        '我最喜欢把课堂笔记抄得工工整整，字迹优雅看着就让人心情舒畅 📓',
        '其实偷偷告诉你，我现在也觉得可爱标志童子军帮小马的样子很酷！',
        '风大起来容易把灰吹到镜片上，我随身都会带一块淡蓝色绒布擦眼镜。',
        '下午茶配一块温热的柠檬司康，再读几页故事书，这就是最棒的放学时光 🍋',
        '采妮老师夸我最近主持班会越来越大方，嘿嘿，我也练了好久呢！',
        '要是你在精品屋挑花眼了，我可以按色系帮你挑一条最衬毛色的丝带 🎀'
      ],
      config: {
        id: 'silver_spoon',
        name: '希尔瓦 Silver Spoon',
        bodyArchetype: 'filly',
        species: 'earth',
        coat: '#abb8c1', coatShade: '#8a98a3', coatOutline: '#45545e', coatFarOutline: '#36424a',
        mane: '#d9e4ea', maneShade: '#b2c3cf', maneOutline: '#556875',
        mane2: '#ebeff1', ribbon: '#d057b7', accentColor: '#d057b7',
        eye: '#8461b5', eyelash: true, eyeStyle: 'mare', mouthStyle: 'smile',
        glassesStyle: 'round_cyan', glassesFrame: '#15b0df', glassesLens: '#bbffff', glassesOutline: '#0b617d',
        neckStyle: 'pearl_necklace', necklace: '#fbecf4', accentColor2: '#fbecf4', hatShade: '#92d7f2', hatOutline: '#4d7f94',
        maneStyle: 'silver_part', tailStyle: 'braided',
        cutieMark: 'silver_spoon', markColor1: '#d2fff9', markColor2: '#9ad7ea', markColor3: '#ea77d4'
      }
    },
    {
      id: 'spike',
      zhName: '穗龙',
      enName: 'Spike',
      group: 3,
      groupLabel: '小马驹与伙伴',
      tagline: '紫悦的一号助手 · 爱吃宝石的小幼龙',
      homeZone: 'golden_oak',
      spawn: { xPct: 54.6, yPct: 34.4 },
      greetings: [
        '一号助手穗龙报到！紫悦让我整理清单，顺便找点宝石当零食 💎🐉',
        '嗝——！（喷出一道绿色火焰）哎呀，宇宙公主来信啦！📜🔥',
        '嘿！别忘了去看看旋转木马精品屋的珍奇呀！',
        '刚才紫悦又犯整理强迫症，害我把三百本魔法典籍按首字母重排了一遍！📚',
        '嘘，我偷偷藏了颗亮晶晶的火红宝石，打算挑个好日子送给珍奇 💎❤️',
        '今晚我和麦托什还有无序约了局《食人魔与地牢》，希望无序别又把骰子变活了！🎲',
        '新一期《超能小马》漫画今天在书摊上架，我得赶紧冲过去抢限量版！',
        '虽然大家都叫我小幼龙，但我在水晶帝国可是有专属英雄雕像的哟！😎',
        '闻到烤焦味了吗？完了，我的蓝宝石小饼干还在厨房烤箱里呢！',
        '帮紫悦写完第八张待办清单之后，我只想跳进满是泡泡的热水桶里躺平 🛁',
        '要是你有急信想寄去坎特洛特，尽管交给我——深呼吸，喷火快递秒达！🔥',
        '嘿，别笑我个子小，扛起比我还高的书摞照样健步如飞！'
      ],
      config: {
        id: 'spike',
        name: '穗龙 Spike',
        bodyArchetype: 'baby_dragon',
        species: 'earth',
        coat: '#c290c6', coatShade: '#9c6ca1', coatOutline: '#59305e', coatFarOutline: '#442348',
        mane: '#50c356', maneShade: '#379c3d', maneOutline: '#1b591d',
        outfitColor: '#d5ebad', outfitShade: '#b1cc85', outfitOutline: '#557d44',
        hatColor: '#afd95e', hatOutline: '#5e7d26',
        eye: '#46a635', eyelash: false,
        maneStyle: 'none', tailStyle: 'none', cutieMark: 'none'
      }
    },
    {
      id: 'discord',
      zhName: '无序',
      enName: 'Discord',
      group: 3,
      groupLabel: '小马驹与伙伴',
      tagline: '混沌之灵 · 柔柔的下午茶常客',
      homeZone: 'fluttershy_cottage',
      spawn: { xPct: 75.4, yPct: 67.2 },
      greetings: [
        '噢呀呀～连像素世界都这么规规矩矩？不如把天空变成巧克力雨吧！🍫⚡',
        '嘘，别告诉紫悦，我只是来柔柔小屋喝杯正经的下午茶而已 ☕',
        '响指一打，混沌开花！（变出一把倒挂的雨伞）✨',
        '喝完玻璃杯再把巧克力奶扔掉，这才是品尝下午茶的正确礼仪嘛 🥛✨',
        '柔柔烤的黄瓜三明治可是全小马利亚唯一能让我老老实实坐稳的魔法 🥪',
        '慢着，你头顶这片云彩长得太对称了，让我给它添一撮粉色波点吧！☁️',
        '那只叫天使的小白兔又拿胡萝卜瞪我，真怀疑它心里藏着比我还大的混沌 🐰',
        '宇宙公主每次见我都板着脸，其实她心里一定觉得有我才不无聊，对吧？😏',
        '嘘——别看屏幕外面！对，就是你，这片像素小镇的法则归我管三分钟！',
        '为了哄柔柔开心，我今天只把茶壶变成了会唱咏叹调的鸭子，够收敛了吧？🫖',
        '紫悦的友谊日程表写得密密麻麻，真想偷偷帮她把星期三改成『棉花糖日』！',
        '谁敢欺负柔柔，我就请他去我的混沌异空间里和倒立的家具喝个够！⚡'
      ],
      config: {
        id: 'discord',
        name: '无序 Discord',
        bodyArchetype: 'draconequus',
        species: 'alicorn',
        coat: '#68413d', coatShade: '#4f2e2b', coatOutline: '#241412', coatFarOutline: '#1a0e0c',
        mane: '#252525', maneShade: '#141414', maneOutline: '#080808',
        eye: '#d53338', eyelash: false,
        maneStyle: 'none', tailStyle: 'none', cutieMark: 'none'
      }
    }
  ];

  // =========================================================================
  // CUSTOM CHARACTER STORAGE & HELPERS (Pony Creator <-> Ponyville Map!)
  // =========================================================================
  const STORAGE_KEY = 'ponychat_custom_oc_list_v1';
  const ACTIVE_KEY = 'ponychat_active_char_v1';

  let _ephemeralMode = false;
  let _ephemeralList = [];
  let _ephemeralActive = '';

  const CustomStore = {
    setEphemeralMode(enabled) {
      _ephemeralMode = !!enabled;
      if (_ephemeralMode) {
        _ephemeralList = [];
        _ephemeralActive = '';
      }
    },
    isEphemeralMode() {
      return _ephemeralMode;
    },
    replaceAll(list, activeId) {
      const cleanList = Array.isArray(list) ? list.slice(0, 30) : [];
      if (_ephemeralMode) {
        _ephemeralList = cleanList;
        if (activeId !== undefined) _ephemeralActive = activeId || '';
        return;
      }
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanList));
        if (activeId !== undefined) {
          global.localStorage.setItem(ACTIVE_KEY, activeId || '');
        }
      } catch (e) {}
    },
    list() {
      if (_ephemeralMode) return _ephemeralList.slice();
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        return [];
      }
    },
    save(entry) {
      const list = this.list();
      const id = entry.id || ('oc_' + Date.now().toString(36));
      const clean = {
        id,
        zhName: (entry.zhName || entry.name || '我的原创小马').slice(0, 24),
        enName: (entry.enName || 'Custom Pony').slice(0, 32),
        isCustom: true,
        updatedAt: Date.now(),
        config: Object.assign({}, entry.config, { id })
      };
      const idx = list.findIndex(x => x.id === id);
      if (idx >= 0) list[idx] = clean;
      else list.unshift(clean);
      const trimmed = list.slice(0, 30);
      if (_ephemeralMode) {
        _ephemeralList = trimmed;
      } else {
        try {
          global.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
        } catch (e) {}
      }
      return clean;
    },
    remove(id) {
      const list = this.list().filter(x => x.id !== id);
      if (_ephemeralMode) {
        _ephemeralList = list;
      } else {
        try {
          global.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        } catch (e) {}
      }
    },
    get(id) {
      return this.list().find(x => x.id === id) || null;
    },
    setActive(charId) {
      if (_ephemeralMode) {
        _ephemeralActive = charId || '';
        return;
      }
      try { global.localStorage.setItem(ACTIVE_KEY, charId || ''); } catch (e) {}
    },
    getActive() {
      if (_ephemeralMode) return _ephemeralActive || '';
      try { return global.localStorage.getItem(ACTIVE_KEY) || ''; } catch (e) { return ''; }
    },
    createBlankCustom() {
      return {
        id: 'oc_' + Date.now().toString(36),
        zhName: '星海小马',
        enName: 'Starlight OC',
        isCustom: true,
        config: {
          bodyArchetype: 'mare',
          species: 'unicorn',
          coat: '#8fd3ff',
          mane: '#4a55b8',
          mane2: '#ff6eb4',
          mane3: '#ffe585',
          eye: '#4b2d8f',
          eyelash: true,
          eyeStyle: 'mare',
          mouthStyle: 'smile',
          maneStyle: 'breezy',
          tailStyle: 'breezy',
          cutieMark: 'star',
          markColor1: '#ff6eb4',
          markColor2: '#ffffff',
          markColor3: '#ffe585',
          hatStyle: '',
          glassesStyle: '',
          neckStyle: '',
          outfitStyle: '',
          hatColor: '#ca9a56',
          outfitColor: '#9c82da',
          accentColor: '#ff5e92',
          hornGlow: false,
          magicColor: '#7dd1f5',
          magicLight: '#d8f4ff',
          freckles: ''
        }
      };
    },
    createRandomCustom() {
      const pick = arr => arr[Math.floor(Math.random() * arr.length)];
      const coats = ['#ffccd9', '#b8e3ff', '#fff2a6', '#d8bfff', '#b8f2d0', '#ffd29d', '#eef2f5', '#a9d6e5', '#f5b9d2', '#c8e7ff'];
      const manes = ['#eb468c', '#2b478b', '#5e50a0', '#ff7b54', '#2ec4b6', '#ffbe0b', '#8338ec', '#e63946', '#4cc9f0', '#ff99cc'];
      const eyes = ['#3977b8', '#46a635', '#8455a6', '#bc1d75', '#029c94', '#e07a24', '#37aad7'];
      const cat = global.PonyTownExact && global.PonyTownExact.CATALOG;
      const manesList = cat ? cat.manes.filter(m => m.id !== 'none').map(m => m.id) : ['breezy', 'bangs', 'poofy', 'fluttershy', 'rarity'];
      const tailsList = cat ? cat.tails.filter(t => t.id !== 'none').map(t => t.id) : ['breezy', 'sleek', 'poofy', 'long_sweep', 'spiral_curl'];
      const marksList = cat ? cat.cutieMarks.map(m => m.id) : ['star', 'balloon', 'diamond', 'apple', 'butterfly'];
      const hatsList = ['', '', '', 'stetson', 'wizard_hat', 'big_bow', 'royal_crown', 'tiara', 'spa_headband'];
      const necksList = ['', '', '', 'scarf', 'pearl_necklace', 'spa_collar', 'royal_peytral'];
      const species = pick(['earth', 'pegasus', 'unicorn', 'alicorn']);
      const arch = pick(['mare', 'mare', 'mare', 'filly', 'stallion', 'tall_alicorn']);
      const c1 = pick(manes), c2 = pick(manes), c3 = pick(manes);
      // Rich 2-to-5 character Chinese MLP-style random OC names (balanced across 2字 / 3字 / 4字 / 5字, zero char duplication!)
      const names2 = [
        ['绒云', 'Fluffy Cloud'], ['星莓', 'Star Berry'], ['桃酥', 'Peach Crisp'], ['青岚', 'Azure Mist'],
        ['雪铃', 'Snow Bell'], ['蜜露', 'Honey Dew'], ['月汐', 'Lunar Tide'], ['风眠', 'Wind Nap'],
        ['晴空', 'Clear Sky'], ['霜糖', 'Frost Sugar'], ['柠夏', 'Lemon Summer'], ['璃梦', 'Crystal Dream'],
        ['晨曦', 'Morning Glow'], ['暖橘', 'Warm Tangerine'], ['微澜', 'Gentle Ripple'], ['星羽', 'Star Feather'],
        ['甜柚', 'Sweet Pomelo'], ['铃兰', 'Lily Bell'], ['蓝莓', 'Blueberry'], ['棉花', 'Cotton Puff'],
        ['云朵', 'Cloud Puff'], ['枫露', 'Maple Dew'], ['暮光', 'Dusk Glow'], ['樱桃', 'Cherry Pop']
      ];
      const names3 = [
        ['薄荷露', 'Minty Dew'], ['小蜜桃', 'Little Peach'], ['云朵糖', 'Cloud Candy'], ['星月谣', 'Starry Ballad'],
        ['暖风铃', 'Warm Chime'], ['甜莓派', 'Berry Pie'], ['雪松羽', 'Cedar Feather'], ['橘子汽', 'Orange Fizz'],
        ['蓝莓酥', 'Berry Tart'], ['彩虹糖', 'Rainbow Drop'], ['月光曲', 'Moonlight Sonata'], ['琥珀糖', 'Amber Candy'],
        ['晨露风', 'Morning Breeze'], ['樱花茶', 'Sakura Tea'], ['奶油泡', 'Cream Puff'], ['星尘翼', 'Stardust Wing'],
        ['苹果派', 'Apple Pie'], ['蜂蜜卷', 'Honey Roll'], ['微光蹄', 'Glimmer Hoof'], ['晴雨铃', 'Sunshower Bell'],
        ['青草风', 'Meadow Breeze'], ['焦糖豆', 'Caramel Bean'], ['浅紫雾', 'Lilac Mist'], ['星海笛', 'Starlight Flute']
      ];
      const pre2 = [
        ['星光', 'Starlight'], ['薄荷', 'Mint'], ['蜜桃', 'Peach'], ['云糖', 'Cloud'],
        ['莓果', 'Berry'], ['霜雪', 'Frost'], ['琥珀', 'Amber'], ['风铃', 'Chime'],
        ['月影', 'Moon'], ['彩虹', 'Rainbow'], ['晨露', 'Dew'], ['樱花', 'Sakura'],
        ['奶油', 'Cream'], ['琉璃', 'Crystal'], ['晴空', 'Sky'], ['香草', 'Vanilla']
      ];
      const suf2 = [
        ['微风', 'Breeze'], ['星辰', 'Star'], ['泡泡', 'Bubble'], ['曲奇', 'Cookie'],
        ['花瓣', 'Petal'], ['极光', 'Aurora'], ['旋律', 'Melody'], ['小蹄', 'Hoof'],
        ['糖霜', 'Frosting'], ['茶语', 'Tea'], ['羽翼', 'Wing'], ['铃铛', 'Bell'],
        ['蜜饯', 'Honey'], ['诗篇', 'Verse']
      ];
      const names5 = [
        ['小苹果糖霜', 'Apple Frosting'], ['星光蓝莓派', 'Starry Berry Pie'], ['薄荷小气泡', 'Minty Fizz'],
        ['蜜桃奶油卷', 'Peach Cream Roll'], ['彩虹棉花糖', 'Rainbow Cotton'], ['月影水晶铃', 'Moon Crystal Bell'],
        ['微风小铃兰', 'Breezy Lily'], ['雪松香草酥', 'Cedar Vanilla'], ['琥珀焦糖派', 'Amber Caramel'],
        ['樱花云朵茶', 'Sakura Cloud Tea'], ['晴空小风铃', 'Sunny Windchime'], ['奶油草莓冻', 'Berry Cream'],
        ['晨露小雏菊', 'Morning Daisy'], ['柠檬蜂蜜糖', 'Lemon Honey Drop'], ['紫藤小星河', 'Wisteria Galaxy'],
        ['暖橘曲奇饼', 'Tangerine Cookie']
      ];
      const bucketRoll = Math.random();
      let zhName = '绒云', enName = 'Fluffy Cloud';
      if (bucketRoll < 0.25) {
        const pair = pick(names2); zhName = pair[0]; enName = pair[1];
      } else if (bucketRoll < 0.55) {
        const pair = pick(names3); zhName = pair[0]; enName = pair[1];
      } else if (bucketRoll < 0.80) {
        const p = pick(pre2);
        const validSuf = suf2.filter(s => ![...p[0]].some(ch => s[0].includes(ch)));
        const s = pick(validSuf.length ? validSuf : suf2);
        zhName = p[0] + s[0];
        enName = p[1] + ' ' + s[1];
      } else {
        const pair = pick(names5); zhName = pair[0]; enName = pair[1];
      }
      return {
        id: 'oc_' + Date.now().toString(36),
        zhName,
        enName,
        isCustom: true,
        config: {
          bodyArchetype: arch,
          species: arch === 'tall_alicorn' ? 'alicorn' : species,
          coat: pick(coats),
          mane: c1,
          mane2: c2,
          mane3: c3,
          mane4: pick(manes),
          mane5: pick(manes),
          mane6: pick(manes),
          eye: pick(eyes),
          eyelash: arch !== 'stallion',
          eyeStyle: arch === 'stallion' ? 'classic' : pick(['mare', 'mare', 'glam']),
          eyeshadow: '#c8ecfa',
          mouthStyle: pick(['smile', 'smile', 'open', 'smirk']),
          maneStyle: pick(manesList),
          tailStyle: pick(tailsList),
          cutieMark: pick(marksList),
          markColor1: c1,
          markColor2: '#ffffff',
          markColor3: c2,
          markColor4: c3,
          hatStyle: pick(hatsList),
          glassesStyle: Math.random() < 0.15 ? 'round_cyan' : '',
          neckStyle: pick(necksList),
          outfitStyle: Math.random() < 0.14 ? pick(['wizard_cloak', 'maud_dress']) : '',
          hatColor: pick(manes),
          outfitColor: pick(manes),
          accentColor: pick(manes),
          hornGlow: false,
          magicColor: c2,
          magicLight: '#ffffff',
          freckles: Math.random() < 0.2 ? '#ffffff' : ''
        }
      };
    }
  };

  function getById(id) {
    if (!id) return null;
    const found = ROSTER.find(c => c.id === id);
    if (found) return found;
    return CustomStore.get(id);
  }

  function resolveInitialCharacter() {
    let q = '';
    try {
      const params = new URLSearchParams(global.location ? global.location.search : '');
      q = params.get('char') || '';
    } catch (e) {}
    if (q === 'custom') {
      const list = CustomStore.list();
      if (list.length) return list[0];
    }
    if (q) {
      const hit = getById(q) || (global.PonyvilleResidents && global.PonyvilleResidents.getById(q));
      if (hit) return hit;
    }
    const savedActive = CustomStore.getActive();
    if (savedActive) {
      const hit = getById(savedActive) || (global.PonyvilleResidents && global.PonyvilleResidents.getById(savedActive));
      if (hit) return hit;
    }
    return ROSTER[0]; // Twilight Sparkle default
  }

  global.CertifiedPonies = {
    ROSTER,
    getById,
    CustomStore,
    resolveInitialCharacter
  };
})(window);
