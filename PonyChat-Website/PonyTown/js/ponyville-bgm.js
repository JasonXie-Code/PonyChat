// =========================================================================
// PONYVILLE HYBRID ONLINE STREAMING SCENE BGM ENGINE (Opus 128k, Dual-Deck Crossfade)
// - Streams lightweight 128kbps .opus tracks on-demand over HTTP(S) (zero upfront load!)
// - Combines 36 Pony Waifu SIM OST tracks (modern, lively, upbeat shop/character themes)
//   + 42 Official Pony Town OST tracks (classical, orchestral, seasonal, tranquil world themes)
// - 3 Style Modes:
//     'hybrid'   (Default): Pony Town classical/seasonal canvas + SIM lively shops & landmarks
//     'ponytown' : 100% Pony Town classical & orchestral across all scenes
//     'sim'      : 100% Pony Waifu SIM modern soundtrack across all scenes
// - Preserves background-tab playback & seamless dual-deck equal-power crossfading
// =========================================================================
(function (global) {
  'use strict';

  const STORAGE_ENABLED = 'ponychat_bgm_enabled_v1';
  const STORAGE_VOLUME  = 'ponychat_bgm_volume_v1';
  const STORAGE_MODE    = 'ponychat_bgm_mode_v1';
  const STORAGE_STYLE   = 'ponychat_bgm_style_v1';
  const STORAGE_ORDER   = 'ponychat_bgm_order_v1';
  const AUDIO_VERSION   = '20261205-peak01';

  // Complete 78-track 128k Opus catalog (42 Pony Town Classical + 36 SIM Modern)
  const TRACKS = [
    // =======================================================================
    // PONY TOWN OFFICIAL OST (42 Classical / Orchestral / Seasonal / Tranquil)
    // =======================================================================
    // --- Four Seasons World Themes (12) ---
    { id: 'pt-blossom', title: 'Blossom', zh: '春日樱华', scene: '春季小马谷镇区 / 樱花花海', cat: 'world', source: 'ponytown', dur: 153 },
    { id: 'pt-bench', title: 'Bench', zh: '春风长椅', scene: '春季市政广场 / 公园长椅', cat: 'world', source: 'ponytown', dur: 155 },
    { id: 'pt-short-sleeve', title: 'Short Sleeve', zh: '轻衫晴日', scene: '春季东岸街区 / 晴朗河岸', cat: 'world', source: 'ponytown', dur: 138 },
    { id: 'pt-warm', title: 'Warm', zh: '盛夏暖风', scene: '夏季小马谷镇区主旋律', cat: 'world', source: 'ponytown', dur: 131 },
    { id: 'pt-hot-summer', title: 'Hot Summer', zh: '蝉鸣晴夏', scene: '夏季南镇草野 / 果园小径', cat: 'world', source: 'ponytown', dur: 153 },
    { id: 'pt-jacket', title: 'Jacket', zh: '秋意微凉', scene: '秋季小马谷镇区主旋律', cat: 'world', source: 'ponytown', dur: 148 },
    { id: 'pt-first-wind', title: 'First Wind', zh: '初秋林风', scene: '白尾林秋叶小径', cat: 'world', source: 'ponytown', dur: 158 },
    { id: 'pt-falling', title: 'Falling', zh: '落叶纷飞', scene: '金秋黄昏 / 落叶林荫', cat: 'world', source: 'ponytown', dur: 309 },
    { id: 'pt-reverie', title: 'Reverie', zh: '冬日遐想', scene: '冬季雪景小马谷主旋律', cat: 'world', source: 'ponytown', dur: 136 },
    { id: 'pt-hoofprints-in-the-snow', title: 'Hoofprints in the Snow', zh: '雪地蹄印', scene: '冬季东岸雪街 / 漫步雪原', cat: 'world', source: 'ponytown', dur: 102 },
    { id: 'pt-snowy-beach', title: 'Snowy Beach', zh: '雪岸冰河', scene: '冬季河畔公园 / 北河水坝', cat: 'world', source: 'ponytown', dur: 132 },
    { id: 'pt-the-changing-of-seasons', title: 'The Changing of Seasons', zh: '四季流转', scene: '东岸钟楼街区 / 四季交响', cat: 'world', source: 'ponytown', dur: 151 },

    // --- Nature, Rivers & Town Promenade (7) ---
    { id: 'pt-waves', title: 'Waves', zh: '碧波水畔', scene: '河畔公园 / 北河水坝', cat: 'world', source: 'ponytown', dur: 141 },
    { id: 'pt-happy-beach', title: 'Happy Beach', zh: '晴日水岸', scene: '夏季东岸水景 / 河畔凉亭', cat: 'world', source: 'ponytown', dur: 123 },
    { id: 'pt-splash', title: 'Splash', zh: '浅滩踏浪', scene: '涉水过河 / 鸭塘木码头', cat: 'world', source: 'ponytown', dur: 134 },
    { id: 'pt-sunny-island', title: 'Sunny Island', zh: '阳光绿洲', scene: '云草坪草坡 / 阳光花房', cat: 'world', source: 'ponytown', dur: 203 },
    { id: 'pt-memories-of-green', title: 'Memories of Green (Eb)', zh: '翠色林间记忆', scene: '柔柔的林边小屋', cat: 'landmarks', source: 'ponytown', dur: 137 },
    { id: 'pt-orchid', title: 'Orchid', zh: '幽兰雅韵', scene: '水疗馆莲花 VIP 汤屋 / 花艺温室', cat: 'landmarks', source: 'ponytown', dur: 72 },
    { id: 'pt-promenade', title: 'Promenade', zh: '林荫散步曲', scene: '小马谷市政厅广场（古典）', cat: 'world', source: 'ponytown', dur: 112 },

    // --- Classical Interiors, Library, School, Boutique, Homes & Market (12) ---
    { id: 'pt-the-smell-of-books', title: 'The Smell of Books', zh: '书卷墨香', scene: '金橡树图书馆室内', cat: 'landmarks', source: 'ponytown', dur: 235 },
    { id: 'pt-taking-notes', title: 'Taking Notes', zh: '笔尖笔记', scene: '书香茶室 / 装帧乐谱阁楼', cat: 'landmarks', source: 'ponytown', dur: 147 },
    { id: 'pt-back-to-school', title: 'Back to School', zh: '开学钟声', scene: '小马谷学校室内', cat: 'landmarks', source: 'ponytown', dur: 91 },
    { id: 'pt-study-session', title: 'Study Session', zh: '课后自习', scene: '星光与月舞书房小屋', cat: 'landmarks', source: 'ponytown', dur: 112 },
    { id: 'pt-waltz', title: 'Waltz', zh: '典雅圆舞曲', scene: '旋转木马精品屋室内', cat: 'landmarks', source: 'ponytown', dur: 110 },
    { id: 'pt-corrente', title: 'Corrente', zh: '库朗特舞曲', scene: '东岸钟楼室内 / 古典大提琴', cat: 'landmarks', source: 'ponytown', dur: 167 },
    { id: 'pt-scherzo', title: 'Scherzo', zh: '市政厅谐谑曲', scene: '小马谷市政厅室内', cat: 'landmarks', source: 'ponytown', dur: 125 },
    { id: 'pt-largo', title: 'Largo', zh: '柔板静养', scene: '小马谷医院室内', cat: 'landmarks', source: 'ponytown', dur: 70 },
    { id: 'pt-sweet-home', title: 'Sweet Home', zh: '甜蜜小窝', scene: '小马谷居民小屋温馨室内', cat: 'landmarks', source: 'ponytown', dur: 119 },
    { id: 'pt-happy-house', title: 'Happy House', zh: '欢欣居家', scene: '晴雨云翼与手艺居民屋', cat: 'landmarks', source: 'ponytown', dur: 122 },
    { id: 'pt-slice-of-life', title: 'Slice of Life', zh: '日常小确幸', scene: '烘焙试吃屋 / 午后花茶屋', cat: 'landmarks', source: 'ponytown', dur: 141 },
    { id: 'pt-bazar', title: 'Bazar', zh: '集市弦音', scene: '黄昏集市 / 古典模式集市', cat: 'landmarks', source: 'ponytown', dur: 106 },

    // --- Night, Dusk, Winter Holidays, Spa Harmony & Cave Mystery (11) ---
    { id: 'pt-lullaby', title: 'Lullaby', zh: '星夜摇篮曲', scene: '冬日晴夜 / 古典星空夜曲', cat: 'world', source: 'ponytown', dur: 188 },
    { id: 'pt-musicbox', title: 'Musicbox', zh: '复古八音盒', scene: '深夜图书馆 / 午夜钟楼', cat: 'special', source: 'ponytown', dur: 59 },
    { id: 'pt-bazar-night', title: 'Bazar Night', zh: '夜市灯火', scene: '夜晚打烊的灯笼集市', cat: 'landmarks', source: 'ponytown', dur: 88 },
    { id: 'pt-together-piano', title: 'Together (Piano Solo)', zh: '相伴十载 · 钢琴独奏', scene: '晴夜市政广场 / 河畔凉亭', cat: 'world', source: 'ponytown', dur: 161 },
    { id: 'pt-happy-memories', title: 'Happy Memories', zh: '小马镇温馨回忆', scene: '黄昏镇区与广场 / 古典捏小马', cat: 'world', source: 'ponytown', dur: 232 },
    { id: 'pt-ambient-b-flat', title: 'Ambient (Bb)', zh: '降B大调静谧和声', scene: '小马谷水疗馆 · 西翼大温泉池', cat: 'landmarks', source: 'ponytown', dur: 124 },
    { id: 'pt-crystals', title: 'Crystals', zh: '晶洞微光', scene: '派氏姐妹石磨矿石地质屋', cat: 'landmarks', source: 'ponytown', dur: 141 },
    { id: 'pt-secrets', title: 'Secrets', zh: '秘境低语', scene: '永恒自由森林 · 深夜迷雾', cat: 'world', source: 'ponytown', dur: 117 },
    { id: 'pt-ice-dance', title: 'Ice Dance', zh: '冰上圆舞', scene: '冬季市政广场 / 冬季云中豪宅', cat: 'world', source: 'ponytown', dur: 114 },
    { id: 'pt-holidays', title: 'Holidays', zh: '暖冬佳节', scene: '冬季集市 / 冬季方糖角落', cat: 'world', source: 'ponytown', dur: 140 },
    { id: 'pt-bossa-in-three', title: 'Bossa in Three', zh: '三拍波萨诺瓦', scene: '黄昏干草咖啡馆 / 竖琴糖果屋', cat: 'landmarks', source: 'ponytown', dur: 97 },

    // =======================================================================
    // PONY WAIFU SIM OST (36 Modern / Pop / Lively Shops & Character Themes)
    // =======================================================================
    // --- Landmarks & Iconic Locations (19) ---
    { id: 'the-oakish-castle', title: 'The Oakish Castle', zh: '金橡树城堡', scene: '金橡树图书馆周边', cat: 'landmarks', source: 'sim', dur: 120 },
    { id: 'apples-for-acres', title: 'Apples for Acres', zh: '漫野甜苹果', scene: '甜苹果园 / 农舍与谷仓', cat: 'landmarks', source: 'sim', dur: 168 },
    { id: 'edible-housing', title: 'Edible Housing', zh: '甜蜜糖果屋', scene: '方糖角落 / 甜品屋', cat: 'landmarks', source: 'sim', dur: 152 },
    { id: 'classy-seamstress', title: 'Classy Seamstress', zh: '优雅裁缝师', scene: '旋转木马精品屋周边 / 织艺屋', cat: 'landmarks', source: 'sim', dur: 143 },
    { id: 'timid-gold', title: 'Timid Gold', zh: '林边温柔鹅黄', scene: '柔柔的鸡舍 / SIM 柔柔小屋', cat: 'landmarks', source: 'sim', dur: 162 },
    { id: 'dashing-through-the-sky', title: 'Dashing through the Sky', zh: '疾驰云霄', scene: '云宝的云中豪宅', cat: 'landmarks', source: 'sim', dur: 226 },
    { id: 'tumbling-through-cloudy-skies', title: 'Tumbling Through Cloudy Skies', zh: '云海翻腾', scene: '彩虹草坪 / 飞马翱翔', cat: 'landmarks', source: 'sim', dur: 265 },
    { id: 'a-luscious-massage', title: 'A Luscious Massage', zh: '奢华芳疗按摩', scene: '小马谷水疗馆 · 大厅与沙龙', cat: 'landmarks', source: 'sim', dur: 150 },
    { id: 'lavender-bliss', title: 'Lavender Bliss', zh: '薰衣草泡汤极乐', scene: '水疗馆东北水晶 VIP 汤屋', cat: 'landmarks', source: 'sim', dur: 224 },
    { id: 'new-from-hayburger', title: 'New From Hayburger', zh: '干草汉堡新品', scene: '干草咖啡馆', cat: 'landmarks', source: 'sim', dur: 144 },
    { id: 'shopping-frenzy', title: 'Shopping Frenzy', zh: '集市采买狂欢', scene: '白天中心集市 / 谷仓百货 / 沙发店', cat: 'landmarks', source: 'sim', dur: 144 },
    { id: 'the-forest-that-takes', title: 'The Forest That Takes', zh: '幽邃自由之森', scene: '永恒自由森林（昼）', cat: 'landmarks', source: 'sim', dur: 155 },
    { id: 'zebra-out-of-water', title: 'Zebra Out of Water', zh: '斑马巫师草药屋', scene: '泽可拉的草药小屋', cat: 'landmarks', source: 'sim', dur: 252 },
    { id: 'inevitability', title: 'Inevitability', zh: '钟摆与宿命', scene: 'SIM 东岸钟楼', cat: 'landmarks', source: 'sim', dur: 151 },
    { id: 'workout', title: 'Workout', zh: '活力热身', scene: '小马谷保龄球馆 / 飞马特训屋', cat: 'landmarks', source: 'sim', dur: 141 },
    { id: 'sign-ups', title: 'Sign-ups', zh: '启程报到日', scene: '友谊特快火车站 / 童子军树屋', cat: 'landmarks', source: 'sim', dur: 129 },
    { id: 'busywork', title: 'Busywork', zh: '小镇忙碌日常', scene: '小马谷学校周边 / 手艺工坊', cat: 'landmarks', source: 'sim', dur: 279 },
    { id: 'a-brief-respite', title: 'A Brief Respite', zh: '片刻静谧休憩', scene: '医院周边 / 静谧花茶屋', cat: 'landmarks', source: 'sim', dur: 226 },
    { id: 'braving-the-boxes', title: 'Braving the Boxes', zh: '拆箱大冒险', scene: '整蛊笑话店 / 邮差货运小屋', cat: 'landmarks', source: 'sim', dur: 106 },

    // --- World, Seasons & Day/Dusk/Night Atmosphere (12) ---
    { id: 'a-walk-in-the-park', title: 'A Walk in the Park', zh: '小镇林荫漫步', scene: 'SIM 小马谷镇区街道（昼）', cat: 'world', source: 'sim', dur: 174 },
    { id: 'chilling-out', title: 'Chilling Out', zh: '广场悠闲午后', scene: 'SIM 市政广场 / 悠闲居民屋', cat: 'world', source: 'sim', dur: 192 },
    { id: 'eat-the-daisies', title: 'Eat the Daisies', zh: '雏菊田园牧歌', scene: '果园暖桃屋 / SIM 白尾林', cat: 'world', source: 'sim', dur: 137 },
    { id: 'bittersweet', title: 'Bittersweet', zh: '微甜黄昏余晖', scene: '小马谷黄昏余晖', cat: 'world', source: 'sim', dur: 283 },
    { id: 'my-heart-soars', title: 'My Heart Soars', zh: '心随云端飞扬', scene: '黄昏云崖与河畔 / 暮色滑翔', cat: 'world', source: 'sim', dur: 158 },
    { id: 'lunas-gift', title: "Luna's Gift", zh: '露娜的星夜馈赠', scene: '小马谷晴夜室外主旋律', cat: 'world', source: 'sim', dur: 183 },
    { id: 'a-kiss-under-the-stars', title: 'A Kiss Under the Stars', zh: '星光下的浪漫', scene: '晴夜钟楼与柔柔林畔', cat: 'world', source: 'sim', dur: 199 },
    { id: 'beyond-the-stars', title: 'Beyond the Stars', zh: '星辰彼岸', scene: '图书馆 3F 观星台 / 特丽克西寓所 / 夜飞', cat: 'world', source: 'sim', dur: 147 },
    { id: 'at-the-basilisks-fang', title: 'At the Basilisks Fang', zh: '蛇怪之牙小酒馆', scene: '奥克塔维娅与黑胶寓所 / 街机屋 / 夜咖啡', cat: 'world', source: 'sim', dur: 132 },
    { id: 'what-happens-in-the-cave', title: 'What Happens in the Cave', zh: '晶洞秘语', scene: 'SIM 派氏地质屋 / 深夜森林', cat: 'world', source: 'sim', dur: 142 },
    { id: 'lightning-sated', title: 'Lightning Sated', zh: '雷霆余韵', scene: '飞马气象高阁 / 云中豪宅暮色', cat: 'world', source: 'sim', dur: 176 },
    { id: 'flying-colors', title: 'Flying Colors', zh: '缤纷彩翼', scene: '捏小马工坊 / 认证角色图鉴', cat: 'world', source: 'sim', dur: 224 },

    // --- Special Events & Jukebox Extras (5) ---
    { id: 'lifting-the-curse', title: 'Lifting the Curse', zh: '驱散魔法诅咒', scene: '毒玩笑彩蛋 / 泽可拉熬药 / 云行咒', cat: 'special', source: 'sim', dur: 144 },
    { id: 'sleepytime', title: 'Sleepytime', zh: '甜梦晚安摇篮曲', scene: '睡觉表情 / 卧床小憩短曲', cat: 'special', source: 'sim', dur: 8, oneShot: true },
    { id: 'rivalry', title: 'Rivalry', zh: '针锋相对', scene: '保龄球馆竞技 / 音乐盒点播', cat: 'special', source: 'sim', dur: 165 },
    { id: 'the-world-i-left-behind-broken-mirror', title: 'The World I Left Behind [Broken Mirror]', zh: '碎镜彼端的旧梦', scene: 'SIM 深夜钟楼与图书馆静思', cat: 'special', source: 'sim', dur: 154 },
    { id: 'ass-out', title: 'Ass-out', zh: '玩脱小插曲', scene: '音乐盒点播（趣味彩蛋曲）', cat: 'special', source: 'sim', dur: 133 }
  ];

  const TRACK_MAP = new Map(TRACKS.map(t => [t.id, t]));

  // Exact SIM-only mapping for all 42 villager cottages
  const COTTAGE_TRACKS_SIM = {
    house_tudor_09: 'at-the-basilisks-fang',
    house_tudor_07: 'at-the-basilisks-fang',
    house_cot_07:   'at-the-basilisks-fang',
    house_tudor_10: 'beyond-the-stars',
    house_cot_08:   'beyond-the-stars',
    house_cot_09:   'beyond-the-stars',
    house_cot_03:   'what-happens-in-the-cave',
    house_cot_24:   'lightning-sated',
    house_cot_22:   'lightning-sated',
    house_tudor_14: 'workout',
    house_cot_13:   'workout',
    house_tudor_04: 'braving-the-boxes',
    house_tudor_05: 'braving-the-boxes',
    house_cot_18:   'braving-the-boxes',
    house_tudor_02: 'eat-the-daisies',
    house_cot_02:   'eat-the-daisies',
    house_cot_05:   'eat-the-daisies',
    house_cot_12:   'eat-the-daisies',
    house_cot_23:   'eat-the-daisies',
    house_cot_06:   'lavender-bliss',
    house_cot_14:   'lavender-bliss',
    house_tudor_08: 'classy-seamstress',
    house_cot_19:   'classy-seamstress',
    house_cot_04:   'edible-housing',
    house_cot_11:   'edible-housing',
    house_tudor_11: 'edible-housing',
    house_tudor_01: 'a-brief-respite',
    house_tudor_03: 'a-brief-respite',
    house_cot_01:   'a-brief-respite',
    house_cot_10:   'a-brief-respite',
    house_cot_16:   'a-brief-respite',
    house_cot_17:   'a-brief-respite',
    house_cot_21:   'a-brief-respite',
    house_tudor_12: 'busywork',
    house_tudor_15: 'busywork',
    house_cot_25:   'busywork',
    house_cot_26:   'busywork',
    house_cot_27:   'busywork',
    house_tudor_06: 'chilling-out',
    house_tudor_13: 'chilling-out',
    house_cot_15:   'chilling-out',
    house_cot_20:   'chilling-out'
  };

  // Hybrid mapping for all 42 cottages: classical PT for cozy/study/floral/geology homes,
  // SIM lively themes for arcade/EDM/flight-training/post/magic homes!
  const COTTAGE_TRACKS_HYBRID = {
    house_tudor_09: 'at-the-basilisks-fang',   // Octavia & Vinyl EDM/Classical flat
    house_tudor_07: 'at-the-basilisks-fang',   // Twist & Button Mash Arcade Loft
    house_cot_07:   'pt-corrente',             // Starlight Music Morning House
    house_tudor_10: 'beyond-the-stars',        // Trixie's Magic Townhouse
    house_cot_08:   'pt-study-session',        // Moondancer's Violet Study
    house_cot_09:   'pt-study-session',        // Starlight & Sunburst's Magic Study
    house_cot_03:   'pt-crystals',             // Pie Sisters' Geology & Rock Mill
    house_cot_24:   'lightning-sated',         // Thunderlane & Rumble Weather Loft
    house_cot_22:   'lightning-sated',         // Pegasus North Court
    house_tudor_14: 'workout',                 // Vapor Trail & Sky Stinger Flight House
    house_cot_13:   'workout',                 // Bulk Biceps Strength & Sauna
    house_tudor_04: 'braving-the-boxes',       // Derpy & Dinky's Muffin Post
    house_tudor_05: 'braving-the-boxes',       // West Oak Freight House
    house_cot_18:   'braving-the-boxes',       // Pip's Pirate Treasure Cottage
    house_tudor_02: 'eat-the-daisies',         // Carrot Top & Caramel's Harvest House
    house_cot_02:   'pt-sunny-island',         // Morning Produce & Sun Conservatory
    house_cot_05:   'pt-orchid',               // North Street Herbal & Berry Loft
    house_cot_12:   'pt-orchid',               // Roseluck, Daisy & Lily Flower Greenhouse
    house_cot_23:   'pt-first-wind',           // Whitetail Vine Cottage
    house_cot_06:   'pt-ambient-b-flat',       // Spa Lane Aroma & Plush Mill
    house_cot_14:   'pt-orchid',               // Rose Perfume & Bamboo Tea House
    house_tudor_08: 'pt-waltz',                // East Market Loom & Stitch
    house_cot_19:   'pt-waltz',                // Wisteria Weaving & Harp Gallery
    house_cot_04:   'pt-slice-of-life',        // Caramel Wheat Tasting Bakery
    house_cot_11:   'pt-slice-of-life',        // Lilac Berry Jam Bay House
    house_tudor_11: 'edible-housing',          // Saffron & Coriander's Tasty Treat House
    house_tudor_01: 'pt-taking-notes',         // Sky-Blue Weather & Book Townhouse
    house_tudor_03: 'pt-slice-of-life',        // Cream Jam & Storybook House
    house_cot_01:   'pt-taking-notes',         // Amber Bookbinding & Score Loft
    house_cot_10:   'pt-sweet-home',           // North Town Tea & Woodcraft Cottage
    house_cot_16:   'pt-memories-of-green',    // Watercolor Landscape Artist Studio
    house_cot_17:   'pt-happy-house',          // Sunset Floral Tea & Biscuit House
    house_cot_21:   'pt-taking-notes',         // Cedar Poetry & Quill Study
    house_tudor_12: 'pt-happy-house',          // Whitetail Carriage & Post House
    house_tudor_15: 'pt-sweet-home',           // Woodland Potter & Mason's Townhouse
    house_cot_25:   'pt-happy-house',          // East Woods Pottery Workshop
    house_cot_26:   'pt-taking-notes',         // East Bank Mill & Rare Book Restoration
    house_cot_27:   'pt-corrente',             // Clock Tower Hourglass & Blueprint Studio
    house_tudor_06: 'pt-bossa-in-three',       // Lyra & Bon Bon's Harp & Candy House
    house_tudor_13: 'pt-happy-house',          // Raindrops & Blossomforth's Sky Loft
    house_cot_15:   'pt-bossa-in-three',       // South Bank Harp & Espresso House
    house_cot_20:   'pt-sweet-home'            // South Meadow Rose Sketch & Plush House
  };

  // Pure Pony Town Classical mapping for all 42 cottages
  const COTTAGE_TRACKS_PT = {};
  for (const cid of Object.keys(COTTAGE_TRACKS_HYBRID)) {
    const h = COTTAGE_TRACKS_HYBRID[cid];
    if (h.startsWith('pt-')) {
      COTTAGE_TRACKS_PT[cid] = h;
    } else if (h === 'at-the-basilisks-fang') {
      COTTAGE_TRACKS_PT[cid] = 'pt-corrente';
    } else if (h === 'beyond-the-stars') {
      COTTAGE_TRACKS_PT[cid] = 'pt-musicbox';
    } else if (h === 'workout' || h === 'lightning-sated') {
      COTTAGE_TRACKS_PT[cid] = 'pt-scherzo';
    } else if (h === 'braving-the-boxes') {
      COTTAGE_TRACKS_PT[cid] = 'pt-happy-house';
    } else if (h === 'edible-housing') {
      COTTAGE_TRACKS_PT[cid] = 'pt-slice-of-life';
    } else {
      COTTAGE_TRACKS_PT[cid] = 'pt-sweet-home';
    }
  }

  // Export default hybrid map under COTTAGE_TRACKS for compatibility
  const COTTAGE_TRACKS = COTTAGE_TRACKS_HYBRID;

  function resolveBaseUrl() {
    if (typeof global.PONYVILLE_BGM_BASE_URL === 'string' && global.PONYVILLE_BGM_BASE_URL.trim()) {
      return global.PONYVILLE_BGM_BASE_URL.replace(/\/+$/, '') + '/';
    }
    if (global.PonyChatAndroid && typeof global.PonyChatAndroid.getBgmBaseUrl === 'function') {
      try {
        const u = global.PonyChatAndroid.getBgmBaseUrl();
        if (u && typeof u === 'string' && u.trim()) return u.replace(/\/+$/, '') + '/';
      } catch (_) {}
    }
    return 'audio/bgm/';
  }

  function formatDur(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function isInMarketplace(x, y) {
    // Unified West Market Fair + Main Stone Bridge & river crossing + East Bank Market
    const inUnifiedMarket = (x >= 2650 && x <= 3665 && y >= 1580 && y <= 2075);
    // East Bank southern riverside market tents (stays west of Clock Tower at x=3672, y=2090)
    const inEastSouthTents = (x >= 3380 && x <= 3630 && y >= 2050 && y <= 2205);
    return inUnifiedMarket || inEastSouthTents;
  }

  function makePool(ids, reason) {
    const tracks = [];
    for (const id of ids) {
      if (TRACK_MAP.has(id) && !tracks.includes(id)) tracks.push(id);
    }
    if (!tracks.length) tracks.push('pt-warm');
    return { trackId: tracks[0], tracks, reason };
  }

  // Thematic companion pools so every one of the 42 villager cottages rotates across 3-4 matching songs
  const COTTAGE_COMPANIONS_HYBRID = {
    'at-the-basilisks-fang': ['workout', 'rivalry', 'pt-bossa-in-three'],
    'pt-corrente':           ['pt-waltz', 'pt-taking-notes', 'pt-the-changing-of-seasons'],
    'beyond-the-stars':      ['pt-musicbox', 'lifting-the-curse', 'lunas-gift'],
    'pt-study-session':      ['pt-taking-notes', 'pt-the-smell-of-books', 'pt-back-to-school'],
    'pt-crystals':           ['what-happens-in-the-cave', 'pt-secrets'],
    'lightning-sated':       ['dashing-through-the-sky', 'tumbling-through-cloudy-skies', 'my-heart-soars'],
    'workout':               ['dashing-through-the-sky', 'rivalry', 'sign-ups'],
    'braving-the-boxes':     ['busywork', 'sign-ups', 'pt-scherzo'],
    'eat-the-daisies':       ['apples-for-acres', 'pt-sunny-island', 'pt-sweet-home'],
    'pt-sunny-island':       ['pt-blossom', 'pt-sweet-home', 'eat-the-daisies'],
    'pt-orchid':             ['pt-memories-of-green', 'pt-ambient-b-flat', 'a-brief-respite'],
    'pt-first-wind':         ['pt-memories-of-green', 'pt-falling', 'eat-the-daisies'],
    'pt-ambient-b-flat':     ['pt-orchid', 'lavender-bliss', 'pt-largo'],
    'pt-waltz':              ['classy-seamstress', 'pt-orchid', 'pt-corrente'],
    'pt-slice-of-life':      ['pt-sweet-home', 'pt-happy-house', 'edible-housing'],
    'edible-housing':        ['pt-slice-of-life', 'pt-sweet-home', 'new-from-hayburger'],
    'pt-taking-notes':       ['pt-the-smell-of-books', 'pt-study-session', 'a-brief-respite'],
    'pt-sweet-home':         ['pt-happy-house', 'pt-slice-of-life', 'a-brief-respite'],
    'pt-memories-of-green':  ['pt-orchid', 'timid-gold', 'pt-sweet-home'],
    'pt-happy-house':        ['pt-sweet-home', 'pt-slice-of-life', 'chilling-out'],
    'pt-bossa-in-three':     ['pt-slice-of-life', 'chilling-out', 'pt-waltz']
  };

  const COTTAGE_COMPANIONS_PT = {
    'pt-corrente':          ['pt-waltz', 'pt-the-changing-of-seasons', 'pt-taking-notes'],
    'pt-musicbox':          ['pt-lullaby', 'pt-the-smell-of-books', 'pt-crystals'],
    'pt-study-session':     ['pt-taking-notes', 'pt-the-smell-of-books', 'pt-back-to-school'],
    'pt-crystals':          ['pt-secrets', 'pt-musicbox', 'pt-ambient-b-flat'],
    'pt-scherzo':           ['pt-promenade', 'pt-corrente', 'pt-happy-house'],
    'pt-happy-house':       ['pt-sweet-home', 'pt-slice-of-life', 'pt-sunny-island'],
    'pt-sweet-home':        ['pt-happy-house', 'pt-slice-of-life', 'pt-happy-memories'],
    'pt-sunny-island':      ['pt-blossom', 'pt-warm', 'pt-happy-house'],
    'pt-orchid':            ['pt-memories-of-green', 'pt-ambient-b-flat', 'pt-largo'],
    'pt-first-wind':        ['pt-falling', 'pt-memories-of-green', 'pt-jacket'],
    'pt-ambient-b-flat':    ['pt-orchid', 'pt-largo', 'pt-lullaby'],
    'pt-waltz':             ['pt-corrente', 'pt-orchid', 'pt-promenade'],
    'pt-slice-of-life':     ['pt-sweet-home', 'pt-happy-house', 'pt-bossa-in-three'],
    'pt-taking-notes':      ['pt-the-smell-of-books', 'pt-study-session', 'pt-sweet-home'],
    'pt-memories-of-green': ['pt-orchid', 'pt-sweet-home', 'pt-blossom'],
    'pt-bossa-in-three':    ['pt-slice-of-life', 'pt-waltz', 'pt-happy-memories']
  };

  const COTTAGE_COMPANIONS_SIM = {
    'at-the-basilisks-fang':    ['workout', 'rivalry', 'new-from-hayburger'],
    'beyond-the-stars':         ['lunas-gift', 'a-kiss-under-the-stars', 'lifting-the-curse'],
    'what-happens-in-the-cave': ['the-forest-that-takes', 'zebra-out-of-water', 'lifting-the-curse'],
    'lightning-sated':          ['dashing-through-the-sky', 'tumbling-through-cloudy-skies', 'my-heart-soars'],
    'workout':                  ['rivalry', 'dashing-through-the-sky', 'sign-ups'],
    'braving-the-boxes':        ['busywork', 'sign-ups', 'shopping-frenzy'],
    'eat-the-daisies':          ['apples-for-acres', 'a-walk-in-the-park', 'timid-gold'],
    'lavender-bliss':           ['a-luscious-massage', 'a-brief-respite', 'timid-gold'],
    'classy-seamstress':        ['flying-colors', 'chilling-out', 'a-luscious-massage'],
    'edible-housing':           ['new-from-hayburger', 'shopping-frenzy', 'chilling-out'],
    'a-brief-respite':          ['chilling-out', 'a-walk-in-the-park', 'timid-gold'],
    'busywork':                 ['sign-ups', 'a-walk-in-the-park', 'chilling-out'],
    'chilling-out':             ['a-walk-in-the-park', 'a-brief-respite', 'flying-colors']
  };

  function cottagePool(leadId, style, reason) {
    const map = style === 'ponytown'
      ? COTTAGE_COMPANIONS_PT
      : (style === 'sim' ? COTTAGE_COMPANIONS_SIM : COTTAGE_COMPANIONS_HYBRID);
    return makePool([leadId, ...(map[leadId] || [])], reason);
  }

  // -------------------------------------------------------------------------
  // MODE 1: PURE SIM SOUNDTRACK RESOLVER (36 Modern / Pop Tracks, Multi-Track Pools)
  // -------------------------------------------------------------------------
  function resolveSimTrack(ctx) {
    if (!ctx) return makePool(['a-walk-in-the-park', 'chilling-out', 'eat-the-daisies', 'flying-colors'], '小马谷镇区街道');
    if (ctx.page === 'creator') return makePool(['flying-colors', 'a-walk-in-the-park', 'chilling-out', 'classy-seamstress'], '小马角色工坊');
    if (ctx.page === 'gallery') return makePool(['flying-colors', 'chilling-out', 'a-walk-in-the-park', 'edible-housing'], '27 位认证角色图鉴');

    const timeIdx = ctx.timeIdx || 0;
    const season  = ctx.season || 'summer';
    const zoneName = ctx.zoneName || '';

    if (ctx.isInterior && ctx.interiorId) {
      const id = ctx.interiorId;
      const zId = ctx.zoneId || '';
      if (id === 'golden_oak') {
        if ((ctx.y !== undefined && ctx.y < 192) || zId.includes('terrace') || zId.includes('observatory')) {
          return makePool(['beyond-the-stars', 'lunas-gift', 'a-kiss-under-the-stars'], '金橡树图书馆 · 观星露台');
        }
        if (timeIdx === 2) return makePool(['the-world-i-left-behind-broken-mirror', 'lunas-gift', 'a-brief-respite'], '金橡树图书馆 · 深夜静读');
        return makePool(['the-oakish-castle', 'a-brief-respite', 'busywork'], '金橡树图书馆');
      }
      if (id === 'sugarcube') return makePool(['edible-housing', 'new-from-hayburger', 'shopping-frenzy'], '方糖角落甜品屋');
      if (id === 'carousel') return makePool(['classy-seamstress', 'flying-colors', 'a-luscious-massage'], '旋转木马精品屋');
      if (id === 'saa_farmhouse' || id === 'saa_barn' || id === 'saa_silo') {
        return makePool(['apples-for-acres', 'eat-the-daisies', 'a-walk-in-the-park'], zoneName || '甜苹果园建筑');
      }
      if (id === 'fluttershy_cottage' || id === 'fluttershy_coop') {
        return makePool(['timid-gold', 'eat-the-daisies', 'a-brief-respite'], zoneName || '柔柔的小屋');
      }
      if (id === 'cloudominium') {
        if (timeIdx === 2) return makePool(['beyond-the-stars', 'lunas-gift', 'my-heart-soars'], '云中豪宅 · 星空夜色');
        if (timeIdx === 1) return makePool(['lightning-sated', 'my-heart-soars', 'dashing-through-the-sky'], '云中豪宅 · 暮色云海');
        return makePool(['dashing-through-the-sky', 'tumbling-through-cloudy-skies', 'flying-colors'], '云宝的云中豪宅');
      }
      if (id === 'day_spa') {
        if (zId === 'day_spa_hotspring' || zId === 'day_spa_vip_lotus' || zId === 'day_spa_vip_crystal') {
          return makePool(['lavender-bliss', 'a-luscious-massage', 'a-brief-respite'], zoneName || '水疗馆温泉 / VIP 汤屋');
        }
        return makePool(['a-luscious-massage', 'lavender-bliss', 'chilling-out'], zoneName || '小马谷水疗馆');
      }
      if (id === 'cafe_hay') {
        return timeIdx === 2
          ? makePool(['at-the-basilisks-fang', 'bittersweet', 'chilling-out'], '干草咖啡馆 · 夜间雅座')
          : makePool(['new-from-hayburger', 'chilling-out', 'edible-housing'], '干草咖啡馆');
      }
      if (id === 'barnyard' || id === 'quills_sofas') return makePool(['shopping-frenzy', 'new-from-hayburger', 'braving-the-boxes'], zoneName || '小马谷商店街');
      if (id === 'zecora_hut') return makePool(['zebra-out-of-water', 'the-forest-that-takes', 'lifting-the-curse'], '泽可拉的草药小屋');
      if (id === 'clock_tower') {
        return timeIdx === 2
          ? makePool(['the-world-i-left-behind-broken-mirror', 'inevitability', 'lunas-gift'], '东岸钟楼 · 午夜钟声')
          : makePool(['inevitability', 'the-oakish-castle', 'bittersweet'], '东岸钟楼');
      }
      if (id === 'bowling_alley') {
        return timeIdx >= 1
          ? makePool(['rivalry', 'workout', 'at-the-basilisks-fang'], '小马谷保龄球馆 · 竞技局')
          : makePool(['workout', 'rivalry', 'sign-ups'], '小马谷保龄球馆');
      }
      if (id === 'train_station' || id === 'cmc_clubhouse') return makePool(['sign-ups', 'busywork', 'a-walk-in-the-park'], zoneName || '火车站 / 童子军');
      if (id === 'town_hall' || id === 'schoolhouse') return makePool(['busywork', 'sign-ups', 'chilling-out'], zoneName || '小马谷公共大厅');
      if (id === 'hospital') return makePool(['a-brief-respite', 'lavender-bliss', 'timid-gold'], '小马谷医院');
      if (id === 'joke_shop') return makePool(['braving-the-boxes', 'ass-out', 'shopping-frenzy'], '整蛊笑话店');
      if (id === 'tavern' || id === 'tavern_lounge' || id === 'tavern_vip') {
        return makePool(['at-the-basilisks-fang', 'new-from-hayburger', 'chilling-out', 'edible-housing'], zoneName || '集市苹果酒馆');
      }
      if (id === 'poker_club' || id === 'poker_blackjack' || id === 'poker_texas' || id === 'poker_casual') {
        return id === 'poker_casual'
          ? makePool(['edible-housing', 'shopping-frenzy', 'chilling-out'], zoneName || '红心皇冠扑克社 · 欢乐牌室')
          : makePool(['rivalry', 'at-the-basilisks-fang', 'classy-seamstress'], zoneName || '红心皇冠扑克社');
      }
      if (id === 'chess_club' || id === 'chess_western' || id === 'chess_eastern') {
        return makePool(['a-brief-respite', 'the-oakish-castle', 'chilling-out'], zoneName || '小马谷皇家棋社');
      }
      if (id === 'stadium' || id === 'stadium_basketball' || id === 'stadium_soccer' || id === 'stadium_racket' || id === 'stadium_pingpong') {
        return makePool(['workout', 'rivalry', 'dashing-through-the-sky', 'sign-ups'], zoneName || '小马谷综合体育场');
      }
      if (COTTAGE_TRACKS_SIM[id]) return cottagePool(COTTAGE_TRACKS_SIM[id], 'sim', zoneName || '小马谷居民小屋');
      return makePool(['chilling-out', 'a-brief-respite', 'a-walk-in-the-park'], zoneName || '小马谷室内');
    }

    if (ctx.flying) {
      if (timeIdx === 2) return makePool(['beyond-the-stars', 'lunas-gift', 'my-heart-soars'], '星夜高空翱翔');
      if (timeIdx === 1) return makePool(['my-heart-soars', 'lightning-sated', 'bittersweet'], '暮色云端滑翔');
      if (ctx.zoneId === 'cloudominium') return makePool(['dashing-through-the-sky', 'tumbling-through-cloudy-skies', 'flying-colors'], '云中豪宅高空疾驰');
      return makePool(['tumbling-through-cloudy-skies', 'dashing-through-the-sky', 'flying-colors', 'my-heart-soars'], '小马谷天空巡航');
    }

    if (ctx.x !== undefined && ctx.y !== undefined && isInMarketplace(ctx.x, ctx.y)) {
      if (timeIdx === 2) {
        return makePool(['lunas-gift', 'a-kiss-under-the-stars', 'beyond-the-stars'], '小马谷中心集市 · 夜市星空');
      }
      return makePool(['shopping-frenzy', 'new-from-hayburger', 'edible-housing', 'braving-the-boxes'], '小马谷中心集市');
    }

    const zId = ctx.zoneId || 'ponyville';
    if (zId === 'zecora_hut') return makePool(['zebra-out-of-water', 'the-forest-that-takes', 'lifting-the-curse'], '泽可拉的草药小屋');
    if (zId === 'everfree') {
      return timeIdx === 2
        ? makePool(['what-happens-in-the-cave', 'the-forest-that-takes', 'inevitability'], '永恒自由森林 · 深夜秘境')
        : makePool(['the-forest-that-takes', 'what-happens-in-the-cave', 'zebra-out-of-water'], '永恒自由森林');
    }
    if (timeIdx === 2) {
      if (zId === 'town_hall' || zId === 'clock_tower' || zId === 'fluttershy_cottage') {
        return makePool(['a-kiss-under-the-stars', 'lunas-gift', 'beyond-the-stars'], `${zoneName || '小马谷'} · 星空夜色`);
      }
      if (zId === 'golden_oak' || zId === 'cloudominium') {
        return makePool(['beyond-the-stars', 'lunas-gift', 'a-kiss-under-the-stars'], `${zoneName || '小马谷'} · 璀璨夜空`);
      }
      return makePool(['lunas-gift', 'a-kiss-under-the-stars', 'beyond-the-stars', 'a-brief-respite'], `${zoneName || '小马谷'} · 露娜晴夜`);
    }
    if (timeIdx === 1) {
      if (zId === 'cloudominium' || zId === 'ponyville_dam' || zId === 'east_town') {
        return makePool(['my-heart-soars', 'bittersweet', 'lightning-sated'], `${zoneName || '小马谷'} · 落日微风`);
      }
      if (zId === 'saa_farm' || zId === 'orchard') return makePool(['apples-for-acres', 'bittersweet', 'eat-the-daisies'], '甜苹果园 · 夕阳果林');
      if (zId === 'day_spa') return makePool(['lavender-bliss', 'a-luscious-massage', 'bittersweet'], '小马谷水疗馆 · 暮色芳疗');
      return makePool(['bittersweet', 'my-heart-soars', 'a-brief-respite', 'chilling-out'], `${zoneName || '小马谷'} · 黄昏余晖`);
    }
    switch (zId) {
      case 'golden_oak':         return makePool(['the-oakish-castle', 'a-brief-respite', 'busywork'], '金橡树图书馆');
      case 'sugarcube':          return makePool(['edible-housing', 'shopping-frenzy', 'new-from-hayburger'], '方糖角落');
      case 'carousel':           return makePool(['classy-seamstress', 'flying-colors', 'chilling-out'], '旋转木马精品屋');
      case 'fluttershy_cottage': return makePool(['timid-gold', 'eat-the-daisies', 'a-brief-respite'], '柔柔的林边小屋');
      case 'cloudominium':       return makePool(['tumbling-through-cloudy-skies', 'dashing-through-the-sky', 'flying-colors'], '云中豪宅草坪');
      case 'saa_farm':
      case 'orchard':            return makePool(['apples-for-acres', 'eat-the-daisies', 'a-walk-in-the-park'], '甜苹果园');
      case 'day_spa':            return makePool(['a-luscious-massage', 'lavender-bliss', 'a-brief-respite'], '小马谷水疗馆');
      case 'train_station':
      case 'cmc_clubhouse':      return makePool(['sign-ups', 'busywork', 'a-walk-in-the-park'], zoneName || '火车站 / 童子军树屋');
      case 'schoolhouse':        return makePool(['busywork', 'sign-ups', 'a-walk-in-the-park'], '小马谷学校');
      case 'hospital':           return makePool(['a-brief-respite', 'lavender-bliss', 'timid-gold'], '小马谷医院');
      case 'whitetail':          return makePool(['eat-the-daisies', 'timid-gold', 'a-walk-in-the-park'], '白尾林秋叶小径');
      case 'town_hall':
      case 'clock_tower':        return makePool(['chilling-out', 'a-walk-in-the-park', 'flying-colors'], zoneName || '小马谷市政广场');
      default:
        if (season === 'spring' && zId === 'east_town') return makePool(['flying-colors', 'a-walk-in-the-park', 'eat-the-daisies'], '春日东岸花海');
        return makePool(['a-walk-in-the-park', 'chilling-out', 'eat-the-daisies', 'flying-colors'], zoneName || '小马谷镇区街道');
    }
  }

  // -------------------------------------------------------------------------
  // MODE 2: PURE PONY TOWN CLASSICAL / ORCHESTRAL RESOLVER (42 Tracks, Multi-Track Pools)
  // -------------------------------------------------------------------------
  function resolvePonyTownTrack(ctx) {
    if (!ctx) return makePool(['pt-warm', 'pt-hot-summer', 'pt-sunny-island', 'pt-slice-of-life'], '小马谷镇区街道');
    if (ctx.page === 'creator') return makePool(['pt-happy-memories', 'pt-sweet-home', 'pt-blossom', 'pt-slice-of-life'], '小马角色工坊 · 古典弦乐');
    if (ctx.page === 'gallery') return makePool(['pt-waltz', 'pt-promenade', 'pt-happy-memories', 'pt-corrente'], '27 位认证角色图鉴 · 圆舞曲');

    const timeIdx = ctx.timeIdx || 0;
    const season  = ctx.season || 'summer';
    const zoneName = ctx.zoneName || '';

    if (ctx.isInterior && ctx.interiorId) {
      const id = ctx.interiorId;
      const zId = ctx.zoneId || '';
      if (id === 'golden_oak') {
        if (timeIdx === 2) return makePool(['pt-musicbox', 'pt-the-smell-of-books', 'pt-lullaby'], '金橡树图书馆 · 深夜八音盒');
        return makePool(['pt-the-smell-of-books', 'pt-taking-notes', 'pt-study-session'], '金橡树图书馆');
      }
      if (id === 'sugarcube') {
        return season === 'winter'
          ? makePool(['pt-holidays', 'pt-slice-of-life', 'pt-sweet-home'], '方糖角落 · 暖冬甜品')
          : makePool(['pt-slice-of-life', 'pt-sweet-home', 'pt-happy-house'], '方糖角落甜品屋');
      }
      if (id === 'carousel') return makePool(['pt-waltz', 'pt-corrente', 'pt-orchid'], '旋转木马精品屋');
      if (id === 'saa_farmhouse' || id === 'saa_barn' || id === 'saa_silo') {
        return makePool(['pt-sweet-home', 'pt-happy-house', 'pt-hot-summer'], zoneName || '甜苹果园农舍');
      }
      if (id === 'fluttershy_cottage' || id === 'fluttershy_coop') {
        return makePool(['pt-memories-of-green', 'pt-orchid', 'pt-sweet-home'], zoneName || '柔柔的小屋');
      }
      if (id === 'cloudominium') {
        return season === 'winter'
          ? makePool(['pt-ice-dance', 'pt-reverie', 'pt-snowy-beach'], '云中豪宅 · 冰晶云海')
          : makePool(['pt-sunny-island', 'pt-short-sleeve', 'pt-the-changing-of-seasons'], '云宝的云中豪宅');
      }
      if (id === 'day_spa') {
        if (zId === 'day_spa_vip_lotus') return makePool(['pt-orchid', 'pt-ambient-b-flat', 'pt-largo'], '水疗馆 · 私密莲花汤屋');
        if (zId === 'day_spa_hotspring' || zId === 'day_spa_vip_crystal') {
          return makePool(['pt-ambient-b-flat', 'pt-orchid', 'pt-largo'], zoneName || '水疗馆温泉汤屋');
        }
        return makePool(['pt-orchid', 'pt-ambient-b-flat', 'pt-bossa-in-three'], '小马谷水疗馆');
      }
      if (id === 'cafe_hay') return makePool(['pt-bossa-in-three', 'pt-slice-of-life', 'pt-happy-memories'], '干草咖啡馆');
      if (id === 'barnyard' || id === 'quills_sofas') return makePool(['pt-bazar', 'pt-scherzo', 'pt-promenade'], zoneName || '小马谷商店街');
      if (id === 'zecora_hut') return makePool(['pt-secrets', 'pt-crystals', 'pt-musicbox'], '泽可拉的草药小屋');
      if (id === 'clock_tower') {
        return timeIdx === 2
          ? makePool(['pt-musicbox', 'pt-together-piano', 'pt-corrente'], '东岸钟楼 · 午夜八音盒')
          : makePool(['pt-corrente', 'pt-the-changing-of-seasons', 'pt-waltz'], '东岸钟楼');
      }
      if (id === 'bowling_alley' || id === 'joke_shop') return makePool(['pt-scherzo', 'pt-happy-house', 'pt-bazar'], zoneName || '小马谷休闲场馆');
      if (id === 'train_station' || id === 'cmc_clubhouse') return makePool(['pt-promenade', 'pt-scherzo', 'pt-short-sleeve'], zoneName || '火车站 / 童子军');
      if (id === 'town_hall') return makePool(['pt-scherzo', 'pt-promenade', 'pt-corrente'], '小马谷市政厅');
      if (id === 'schoolhouse') return makePool(['pt-back-to-school', 'pt-study-session', 'pt-taking-notes'], '小马谷学校');
      if (id === 'hospital') return makePool(['pt-largo', 'pt-ambient-b-flat', 'pt-orchid'], '小马谷医院');
      if (id === 'tavern' || id === 'tavern_lounge' || id === 'tavern_vip') {
        return makePool(['pt-bossa-in-three', 'pt-bazar', 'pt-happy-memories', 'pt-slice-of-life'], zoneName || '集市苹果酒馆');
      }
      if (id === 'poker_club' || id === 'poker_blackjack' || id === 'poker_texas' || id === 'poker_casual') {
        return makePool(['pt-corrente', 'pt-scherzo', 'pt-waltz', 'pt-bossa-in-three'], zoneName || '红心皇冠扑克社');
      }
      if (id === 'chess_club' || id === 'chess_western' || id === 'chess_eastern') {
        return id === 'chess_eastern'
          ? makePool(['pt-orchid', 'pt-ambient-b-flat', 'pt-memories-of-green'], zoneName || '五子棋与围棋和室')
          : makePool(['pt-the-smell-of-books', 'pt-taking-notes', 'pt-waltz'], zoneName || '小马谷皇家棋社');
      }
      if (id === 'stadium' || id === 'stadium_basketball' || id === 'stadium_soccer' || id === 'stadium_racket' || id === 'stadium_pingpong') {
        return makePool(['pt-scherzo', 'pt-promenade', 'pt-sunny-island', 'pt-happy-house'], zoneName || '小马谷综合体育场');
      }
      if (COTTAGE_TRACKS_PT[id]) return cottagePool(COTTAGE_TRACKS_PT[id], 'ponytown', zoneName || '小马谷居民小屋');
      return makePool(['pt-sweet-home', 'pt-happy-house', 'pt-slice-of-life'], zoneName || '小马谷室内');
    }

    if (ctx.x !== undefined && ctx.y !== undefined && isInMarketplace(ctx.x, ctx.y)) {
      if (timeIdx === 2) return makePool(['pt-bazar-night', 'pt-together-piano', 'pt-lullaby'], '小马谷中心集市 · 夜市灯火');
      if (season === 'winter') return makePool(['pt-holidays', 'pt-bazar', 'pt-ice-dance'], '暖冬集市');
      return makePool(['pt-bazar', 'pt-scherzo', 'pt-promenade', 'pt-slice-of-life'], '小马谷中心集市');
    }

    const zId = ctx.zoneId || 'ponyville';
    if (zId === 'everfree' || zId === 'zecora_hut') {
      return timeIdx === 2
        ? makePool(['pt-secrets', 'pt-crystals', 'pt-musicbox'], '永恒自由森林 · 深夜秘境')
        : makePool(['pt-crystals', 'pt-secrets', 'pt-first-wind'], zoneName || '永恒自由森林');
    }

    if (timeIdx === 2) {
      if (zId === 'town_hall' || zId === 'clock_tower') return makePool(['pt-together-piano', 'pt-lullaby', 'pt-musicbox'], `${zoneName || '小马谷'} · 星空钢琴`);
      return makePool(['pt-lullaby', 'pt-together-piano', 'pt-musicbox', 'pt-ambient-b-flat'], `${zoneName || '小马谷'} · 静谧星夜`);
    }
    if (timeIdx === 1) {
      if (season === 'autumn' || zId === 'whitetail') return makePool(['pt-falling', 'pt-first-wind', 'pt-happy-memories'], `${zoneName || '小马谷'} · 秋日落晖`);
      if (season === 'winter') return makePool(['pt-reverie', 'pt-hoofprints-in-the-snow', 'pt-lullaby'], `${zoneName || '小马谷'} · 冬日暮雪`);
      return makePool(['pt-happy-memories', 'pt-falling', 'pt-together-piano', 'pt-promenade'], `${zoneName || '小马谷'} · 温柔黄昏`);
    }

    // Seasonal & biome classical themes (Day)
    if (season === 'winter') {
      if (zId === 'ponyville_dam' || zId === 'fluttershy_cottage') return makePool(['pt-snowy-beach', 'pt-reverie', 'pt-hoofprints-in-the-snow'], `${zoneName || '雪岸冰河'}`);
      if (zId === 'town_hall' || zId === 'cloudominium') return makePool(['pt-ice-dance', 'pt-holidays', 'pt-reverie'], `${zoneName || '冬日广场'}`);
      if (zId === 'east_town' || zId === 'clock_tower') return makePool(['pt-hoofprints-in-the-snow', 'pt-snowy-beach', 'pt-reverie'], '冬日东岸雪街');
      return makePool(['pt-reverie', 'pt-hoofprints-in-the-snow', 'pt-ice-dance', 'pt-snowy-beach', 'pt-holidays'], `${zoneName || '冬日小马谷'}`);
    }
    if (season === 'spring') {
      if (zId === 'town_hall') return makePool(['pt-bench', 'pt-promenade', 'pt-blossom'], '春日市政广场');
      if (zId === 'east_town' || zId === 'clock_tower') return makePool(['pt-short-sleeve', 'pt-blossom', 'pt-waves'], '春日东岸街区');
      if (zId === 'fluttershy_cottage') return makePool(['pt-memories-of-green', 'pt-orchid', 'pt-blossom'], '柔柔的林边小屋');
      return makePool(['pt-blossom', 'pt-bench', 'pt-short-sleeve', 'pt-sunny-island', 'pt-the-changing-of-seasons'], `${zoneName || '春日樱花小马谷'}`);
    }
    if (season === 'autumn') {
      if (zId === 'whitetail') return makePool(['pt-first-wind', 'pt-falling', 'pt-jacket'], '白尾林秋叶小径');
      if (zId === 'town_hall') return makePool(['pt-promenade', 'pt-the-changing-of-seasons', 'pt-happy-memories'], '金秋市政广场');
      if (zId === 'clock_tower') return makePool(['pt-the-changing-of-seasons', 'pt-corrente', 'pt-jacket'], '东岸钟楼街区');
      return makePool(['pt-jacket', 'pt-first-wind', 'pt-the-changing-of-seasons', 'pt-falling'], `${zoneName || '金秋小马谷'}`);
    }

    // Classic Summer classical canvas
    switch (zId) {
      case 'golden_oak':         return makePool(['pt-the-smell-of-books', 'pt-taking-notes', 'pt-study-session'], '金橡树图书馆');
      case 'carousel':           return makePool(['pt-waltz', 'pt-corrente', 'pt-orchid'], '旋转木马精品屋');
      case 'fluttershy_cottage': return makePool(['pt-memories-of-green', 'pt-orchid', 'pt-sunny-island'], '柔柔的林边小屋');
      case 'ponyville_dam':      return makePool(['pt-waves', 'pt-splash', 'pt-happy-beach'], '小马谷北河水坝');
      case 'east_town':          return makePool(['pt-happy-beach', 'pt-waves', 'pt-splash', 'pt-sunny-island'], '小马谷东岸街区');
      case 'clock_tower':        return makePool(['pt-the-changing-of-seasons', 'pt-corrente', 'pt-promenade'], '东岸钟楼街区');
      case 'town_hall':          return makePool(['pt-promenade', 'pt-scherzo', 'pt-the-changing-of-seasons'], '小马谷市政厅广场');
      case 'whitetail':          return makePool(['pt-first-wind', 'pt-memories-of-green', 'pt-falling'], '白尾林秋叶小径');
      case 'saa_farm':
      case 'orchard':            return makePool(['pt-hot-summer', 'pt-sunny-island', 'pt-sweet-home'], '甜苹果园');
      case 'cloudominium':       return makePool(['pt-sunny-island', 'pt-short-sleeve', 'pt-the-changing-of-seasons'], '云中豪宅草坪');
      case 'schoolhouse':        return makePool(['pt-back-to-school', 'pt-study-session', 'pt-taking-notes'], '小马谷学校');
      case 'hospital':           return makePool(['pt-largo', 'pt-ambient-b-flat', 'pt-orchid'], '小马谷医院');
      case 'day_spa':            return makePool(['pt-orchid', 'pt-ambient-b-flat', 'pt-largo'], '小马谷水疗馆');
      default:                   return makePool(['pt-warm', 'pt-hot-summer', 'pt-sunny-island', 'pt-slice-of-life', 'pt-short-sleeve'], zoneName || '小马谷镇区街道');
    }
  }

  // -------------------------------------------------------------------------
  // MODE 3: SMART HYBRID RESOLVER (DEFAULT — Curated Multi-Track Pools!)
  // - Every zone/season/time/interior rotates across 2-5 style-matched tracks
  //   so staying in one spot or revisiting streets stays fresh without breaking vibe!
  // -------------------------------------------------------------------------
  function resolveHybridTrack(ctx) {
    if (!ctx) return makePool(['pt-warm', 'pt-hot-summer', 'pt-sunny-island', 'a-walk-in-the-park', 'pt-slice-of-life'], '小马谷镇区街道');
    if (ctx.page === 'creator') return makePool(['flying-colors', 'pt-happy-memories', 'pt-waltz', 'a-walk-in-the-park'], '小马角色工坊');
    if (ctx.page === 'gallery') return makePool(['flying-colors', 'pt-waltz', 'pt-promenade', 'chilling-out'], '27 位认证角色图鉴');

    const timeIdx = ctx.timeIdx || 0;
    const season  = ctx.season || 'summer';
    const zoneName = ctx.zoneName || '';

    // 1. ALL 64 PLAYABLE INTERIORS (Curated 3-4 song playlists per building/room!)
    if (ctx.isInterior && ctx.interiorId) {
      const id = ctx.interiorId;
      const zId = ctx.zoneId || '';
      if (id === 'golden_oak') {
        if ((ctx.y !== undefined && ctx.y < 192) || zId.includes('terrace') || zId.includes('observatory')) {
          return makePool(['beyond-the-stars', 'pt-lullaby', 'lunas-gift'], '金橡树图书馆 · 观星露台');
        }
        if (timeIdx === 2) return makePool(['pt-musicbox', 'the-world-i-left-behind-broken-mirror', 'pt-the-smell-of-books', 'pt-taking-notes'], '金橡树图书馆 · 深夜静读');
        return makePool(['pt-the-smell-of-books', 'pt-taking-notes', 'the-oakish-castle', 'pt-study-session'], '金橡树图书馆 · 书香古典');
      }
      if (id === 'sugarcube') {
        return season === 'winter'
          ? makePool(['pt-holidays', 'edible-housing', 'pt-slice-of-life'], '方糖角落 · 暖冬甜品屋')
          : makePool(['edible-housing', 'pt-slice-of-life', 'pt-sweet-home'], '方糖角落甜品屋');
      }
      if (id === 'carousel') return makePool(['pt-waltz', 'classy-seamstress', 'pt-orchid', 'pt-corrente'], '旋转木马精品屋 · 典雅圆舞曲');
      if (id === 'saa_farmhouse' || id === 'saa_barn' || id === 'saa_silo') {
        return makePool(['apples-for-acres', 'pt-sweet-home', 'eat-the-daisies', 'pt-happy-house'], zoneName || '甜苹果园建筑');
      }
      if (id === 'fluttershy_cottage') return makePool(['pt-memories-of-green', 'timid-gold', 'pt-orchid', 'pt-sweet-home'], '柔柔的林边小屋');
      if (id === 'fluttershy_coop') return makePool(['timid-gold', 'pt-memories-of-green', 'eat-the-daisies'], '柔柔的鸡舍');
      if (id === 'cloudominium') {
        if (timeIdx === 2) return makePool(['beyond-the-stars', 'lunas-gift', 'pt-lullaby'], '云中豪宅 · 星空夜色');
        if (timeIdx === 1) return makePool(['lightning-sated', 'my-heart-soars', 'dashing-through-the-sky'], '云中豪宅 · 暮色云海');
        if (season === 'winter') return makePool(['pt-ice-dance', 'dashing-through-the-sky', 'pt-sunny-island'], '云中豪宅 · 冰晶冬空');
        return makePool(['dashing-through-the-sky', 'tumbling-through-cloudy-skies', 'pt-sunny-island', 'flying-colors'], '云宝的云中豪宅');
      }
      if (id === 'day_spa') {
        if (zId === 'day_spa_hotspring') return makePool(['pt-ambient-b-flat', 'lavender-bliss', 'pt-orchid', 'pt-largo'], '水疗馆 · 西翼温泉池');
        if (zId === 'day_spa_vip_lotus') return makePool(['pt-orchid', 'pt-ambient-b-flat', 'lavender-bliss', 'a-brief-respite'], '水疗馆 · 西北莲花 VIP 汤屋');
        if (zId === 'day_spa_vip_crystal') return makePool(['lavender-bliss', 'pt-ambient-b-flat', 'pt-orchid', 'a-luscious-massage'], '水疗馆 · 东北皇家水晶 VIP 汤屋');
        return makePool(['a-luscious-massage', 'lavender-bliss', 'pt-orchid', 'pt-bossa-in-three'], zoneName || '小马谷水疗馆 · 芳疗大厅');
      }
      if (id === 'cafe_hay') {
        if (timeIdx === 2) return makePool(['at-the-basilisks-fang', 'pt-bossa-in-three', 'pt-bazar-night'], '干草咖啡馆 · 夜间雅座');
        if (timeIdx === 1) return makePool(['pt-bossa-in-three', 'new-from-hayburger', 'pt-slice-of-life', 'chilling-out'], '干草咖啡馆 · 暮色波萨诺瓦');
        return makePool(['new-from-hayburger', 'pt-bossa-in-three', 'pt-slice-of-life', 'chilling-out'], '干草咖啡馆');
      }
      if (id === 'barnyard' || id === 'quills_sofas') return makePool(['shopping-frenzy', 'pt-bazar', 'braving-the-boxes'], zoneName || '小马谷商店街');
      if (id === 'zecora_hut') return makePool(['zebra-out-of-water', 'pt-secrets', 'pt-crystals', 'lifting-the-curse'], '泽可拉的草药小屋');
      if (id === 'clock_tower') {
        return timeIdx === 2
          ? makePool(['pt-musicbox', 'the-world-i-left-behind-broken-mirror', 'inevitability'], '东岸钟楼 · 午夜八音盒')
          : makePool(['pt-corrente', 'inevitability', 'pt-the-changing-of-seasons'], '东岸钟楼');
      }
      if (id === 'bowling_alley') {
        return timeIdx >= 1
          ? makePool(['rivalry', 'workout', 'at-the-basilisks-fang'], '小马谷保龄球馆 · 竞技局')
          : makePool(['workout', 'rivalry', 'sign-ups', 'pt-scherzo'], '小马谷保龄球馆');
      }
      if (id === 'train_station' || id === 'cmc_clubhouse') return makePool(['sign-ups', 'pt-promenade', 'busywork'], zoneName || '友谊特快 / 童子军');
      if (id === 'town_hall') return makePool(['pt-scherzo', 'pt-promenade', 'pt-corrente', 'busywork'], '小马谷市政厅');
      if (id === 'schoolhouse') return makePool(['pt-back-to-school', 'pt-study-session', 'pt-taking-notes', 'busywork'], '小马谷学校');
      if (id === 'hospital') return makePool(['pt-largo', 'a-brief-respite', 'pt-ambient-b-flat'], '小马谷医院');
      if (id === 'joke_shop') return makePool(['braving-the-boxes', 'pt-scherzo', 'ass-out', 'shopping-frenzy'], '整蛊笑话店');
      if (id === 'tavern' || id === 'tavern_lounge' || id === 'tavern_vip') {
        return id === 'tavern_lounge'
          ? makePool(['pt-bossa-in-three', 'at-the-basilisks-fang', 'pt-happy-memories'], '集市苹果酒馆 · 驻唱音乐包厢')
          : makePool(['at-the-basilisks-fang', 'pt-bossa-in-three', 'new-from-hayburger', 'edible-housing'], zoneName || '集市苹果酒馆');
      }
      if (id === 'poker_club' || id === 'poker_blackjack' || id === 'poker_texas' || id === 'poker_casual') {
        return id === 'poker_casual'
          ? makePool(['edible-housing', 'pt-scherzo', 'shopping-frenzy', 'chilling-out'], '红心皇冠扑克社 · 欢乐牌室')
          : makePool(['rivalry', 'at-the-basilisks-fang', 'pt-corrente', 'classy-seamstress'], zoneName || '红心皇冠扑克社');
      }
      if (id === 'chess_club' || id === 'chess_western' || id === 'chess_eastern') {
        return id === 'chess_eastern'
          ? makePool(['pt-orchid', 'pt-ambient-b-flat', 'a-brief-respite', 'pt-memories-of-green'], '小马谷皇家棋社 · 和室')
          : makePool(['pt-the-smell-of-books', 'pt-taking-notes', 'pt-waltz', 'a-brief-respite'], zoneName || '小马谷皇家棋社');
      }
      if (id === 'stadium' || id === 'stadium_basketball' || id === 'stadium_soccer' || id === 'stadium_racket' || id === 'stadium_pingpong') {
        return makePool(['workout', 'rivalry', 'dashing-through-the-sky', 'sign-ups', 'pt-scherzo'], zoneName || '小马谷综合体育场');
      }
      if (COTTAGE_TRACKS_HYBRID[id]) return cottagePool(COTTAGE_TRACKS_HYBRID[id], 'hybrid', zoneName || '小马谷居民小屋');
      return makePool(['pt-sweet-home', 'pt-happy-house', 'pt-slice-of-life'], zoneName || '小马谷室内');
    }

    // 2. EXTERIOR: FLYING OVER PONYVILLE
    if (ctx.flying) {
      if (timeIdx === 2) return makePool(['beyond-the-stars', 'lunas-gift', 'my-heart-soars'], '星夜高空翱翔');
      if (timeIdx === 1) return makePool(['my-heart-soars', 'lightning-sated', 'bittersweet'], '暮色云端滑翔');
      if (season === 'winter') return makePool(['pt-ice-dance', 'dashing-through-the-sky', 'tumbling-through-cloudy-skies'], '冬雪晴空滑翔');
      if (ctx.zoneId === 'cloudominium') return makePool(['dashing-through-the-sky', 'tumbling-through-cloudy-skies', 'my-heart-soars', 'flying-colors'], '云中豪宅高空疾驰');
      return makePool(['tumbling-through-cloudy-skies', 'dashing-through-the-sky', 'flying-colors', 'pt-sunny-island'], '小马谷天空巡航');
    }

    // 3. EXTERIOR: MARKETPLACE STALLS
    if (ctx.x !== undefined && ctx.y !== undefined && isInMarketplace(ctx.x, ctx.y)) {
      if (timeIdx === 2) return makePool(['pt-bazar-night', 'pt-together-piano', 'lunas-gift'], '中心集市 · 夜市灯火');
      if (season === 'winter') return makePool(['pt-holidays', 'shopping-frenzy', 'pt-bazar', 'pt-ice-dance'], '中心集市 · 暖冬佳节');
      if (timeIdx === 1) return makePool(['pt-bazar', 'pt-bossa-in-three', 'bittersweet', 'shopping-frenzy'], '中心集市 · 暮色弦音');
      return makePool(['shopping-frenzy', 'pt-bazar', 'new-from-hayburger', 'edible-housing', 'pt-scherzo'], '小马谷中心集市');
    }

    // 4. EXTERIOR: ICONIC SANCTUARIES
    const zId = ctx.zoneId || 'ponyville';
    if (zId === 'zecora_hut') return makePool(['zebra-out-of-water', 'pt-secrets', 'lifting-the-curse'], '泽可拉的草药小屋');
    if (zId === 'everfree') {
      return timeIdx === 2
        ? makePool(['pt-secrets', 'what-happens-in-the-cave', 'the-forest-that-takes'], '永恒自由森林 · 深夜秘境')
        : makePool(['the-forest-that-takes', 'pt-secrets', 'pt-crystals', 'what-happens-in-the-cave'], '永恒自由森林');
    }

    // 5. EXTERIOR: PEACEFUL NIGHTTIME
    if (timeIdx === 2) {
      if (season === 'winter') return makePool(['pt-lullaby', 'pt-reverie', 'pt-together-piano', 'lunas-gift'], `${zoneName || '冬夜小马谷'} · 静谧雪夜`);
      if (zId === 'town_hall' || zId === 'ponyville_dam') return makePool(['pt-together-piano', 'pt-lullaby', 'a-kiss-under-the-stars', 'lunas-gift'], `${zoneName || '小马谷'} · 星夜钢琴`);
      if (zId === 'clock_tower' || zId === 'fluttershy_cottage') return makePool(['a-kiss-under-the-stars', 'pt-together-piano', 'pt-lullaby', 'pt-musicbox'], `${zoneName || '小马谷'} · 星光浪漫`);
      if (zId === 'golden_oak' || zId === 'cloudominium') return makePool(['beyond-the-stars', 'lunas-gift', 'pt-lullaby', 'pt-together-piano'], `${zoneName || '小马谷'} · 璀璨夜空`);
      return makePool(['lunas-gift', 'pt-lullaby', 'pt-together-piano', 'a-kiss-under-the-stars'], `${zoneName || '小马谷'} · 露娜晴夜`);
    }

    // 6. EXTERIOR: GOLDEN DUSK
    if (timeIdx === 1) {
      if (season === 'autumn' || zId === 'whitetail') return makePool(['pt-falling', 'pt-first-wind', 'bittersweet', 'pt-happy-memories'], `${zoneName || '小马谷'} · 秋日落叶`);
      if (season === 'winter') return makePool(['pt-reverie', 'pt-hoofprints-in-the-snow', 'pt-lullaby', 'bittersweet'], `${zoneName || '小马谷'} · 暮雪余晖`);
      if (zId === 'cloudominium' || zId === 'ponyville_dam') return makePool(['my-heart-soars', 'pt-happy-memories', 'bittersweet', 'pt-waves'], `${zoneName || '小马谷'} · 落日微风`);
      if (zId === 'town_hall' || zId === 'east_town') return makePool(['pt-happy-memories', 'bittersweet', 'pt-promenade', 'my-heart-soars'], `${zoneName || '小马谷'} · 温馨黄昏`);
      if (zId === 'day_spa') return makePool(['lavender-bliss', 'pt-orchid', 'pt-ambient-b-flat'], '小马谷水疗馆 · 暮色芳疗');
      return makePool(['bittersweet', 'pt-happy-memories', 'my-heart-soars', 'pt-falling'], `${zoneName || '小马谷'} · 黄昏余晖`);
    }

    // 7. EXTERIOR: DAYTIME LANDMARK HIGHLIGHTS & 4-SEASON OPEN CANVAS
    switch (zId) {
      case 'sugarcube':
        return season === 'winter'
          ? makePool(['pt-holidays', 'edible-housing', 'pt-slice-of-life'], '暖冬方糖角落')
          : makePool(['edible-housing', 'pt-slice-of-life', 'shopping-frenzy'], '方糖角落');
      case 'carousel':           return makePool(['classy-seamstress', 'pt-waltz', 'pt-orchid'], '旋转木马精品屋');
      case 'saa_farm':
      case 'orchard':            return makePool(['apples-for-acres', 'eat-the-daisies', 'pt-hot-summer', 'pt-sweet-home'], '甜苹果园');
      case 'cloudominium':
        return season === 'winter'
          ? makePool(['pt-ice-dance', 'tumbling-through-cloudy-skies', 'pt-sunny-island'], '冬雪彩虹草坪')
          : makePool(['tumbling-through-cloudy-skies', 'dashing-through-the-sky', 'pt-sunny-island', 'flying-colors'], '云中豪宅草坪');
      case 'day_spa':            return makePool(['a-luscious-massage', 'lavender-bliss', 'pt-orchid', 'pt-ambient-b-flat'], '小马谷水疗馆');
      case 'train_station':
      case 'cmc_clubhouse':      return makePool(['sign-ups', 'busywork', 'pt-promenade', 'a-walk-in-the-park'], zoneName || '火车站 / 童子军树屋');
      case 'golden_oak':         return makePool(['the-oakish-castle', 'pt-the-smell-of-books', 'pt-taking-notes'], '金橡树图书馆');
      case 'fluttershy_cottage': return makePool(['pt-memories-of-green', 'timid-gold', 'pt-orchid', 'eat-the-daisies'], '柔柔的林边小屋');
      case 'whitetail':          return makePool(['pt-first-wind', 'pt-falling', 'eat-the-daisies', 'pt-memories-of-green'], '白尾林秋叶小径');
      case 'ponyville_dam':
        return season === 'winter'
          ? makePool(['pt-snowy-beach', 'pt-reverie', 'pt-waves'], '冬日北河水坝')
          : makePool(['pt-waves', 'pt-splash', 'pt-happy-beach', 'pt-sunny-island'], '小马谷北河水坝');
      case 'hospital':           return makePool(['pt-largo', 'a-brief-respite', 'pt-ambient-b-flat'], '小马谷医院');
      case 'schoolhouse':        return makePool(['pt-back-to-school', 'pt-study-session', 'busywork'], '小马谷学校');
      case 'clock_tower':
        return season === 'winter'
          ? makePool(['pt-hoofprints-in-the-snow', 'pt-the-changing-of-seasons', 'pt-corrente'], '冬日钟楼街区')
          : makePool(['pt-the-changing-of-seasons', 'pt-corrente', 'inevitability', 'pt-promenade'], '东岸钟楼街区');
      case 'town_hall':
        if (season === 'winter') return makePool(['pt-ice-dance', 'pt-holidays', 'pt-reverie', 'pt-promenade'], '暖冬市政厅广场');
        if (season === 'spring') return makePool(['pt-bench', 'pt-promenade', 'chilling-out', 'pt-blossom'], '春日市政厅广场');
        if (season === 'autumn') return makePool(['pt-promenade', 'pt-the-changing-of-seasons', 'pt-happy-memories', 'chilling-out'], '金秋市政厅广场');
        return makePool(['pt-promenade', 'chilling-out', 'pt-scherzo', 'pt-the-changing-of-seasons'], '小马谷市政厅广场');
      default:
        // Open streets & riverside canvas: 4-season Pony Town classical orchestra + light SIM accents!
        if (season === 'winter') {
          return zId === 'east_town'
            ? makePool(['pt-hoofprints-in-the-snow', 'pt-snowy-beach', 'pt-reverie'], '冬日东岸雪街')
            : makePool(['pt-reverie', 'pt-hoofprints-in-the-snow', 'pt-ice-dance', 'pt-snowy-beach', 'pt-holidays'], zoneName || '冬雪小马谷');
        }
        if (season === 'spring') {
          return zId === 'east_town'
            ? makePool(['pt-short-sleeve', 'pt-blossom', 'pt-waves', 'flying-colors'], '春日东岸街区')
            : makePool(['pt-blossom', 'pt-bench', 'pt-short-sleeve', 'pt-sunny-island', 'a-walk-in-the-park'], zoneName || '春日樱花街道');
        }
        if (season === 'autumn') {
          return zId === 'east_town'
            ? makePool(['pt-the-changing-of-seasons', 'pt-jacket', 'pt-waves', 'pt-happy-memories'], '金秋东岸街区')
            : makePool(['pt-jacket', 'pt-first-wind', 'pt-the-changing-of-seasons', 'pt-falling', 'a-walk-in-the-park'], zoneName || '金秋小马谷街道');
        }
        if (zId === 'east_town') return makePool(['pt-happy-beach', 'pt-waves', 'pt-splash', 'pt-sunny-island'], '盛夏东岸水畔');
        return makePool(['pt-warm', 'pt-hot-summer', 'pt-sunny-island', 'a-walk-in-the-park', 'pt-slice-of-life'], zoneName || '小马谷镇区街道');
    }
  }

  function resolveSceneTrack(ctx, style) {
    const st = (style === 'ponytown' || style === 'sim') ? style : 'hybrid';
    if (st === 'sim') return resolveSimTrack(ctx);
    if (st === 'ponytown') return resolvePonyTownTrack(ctx);
    return resolveHybridTrack(ctx);
  }

  function shuffleArray(arr, randFn) {
    const out = arr.slice();
    const rng = typeof randFn === 'function' ? randFn : Math.random;
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  class PonyvilleBGMController {
    constructor(opts) {
      opts = opts || {};
      this.baseUrl   = opts.baseUrl || resolveBaseUrl();
      this._rand     = typeof opts.random === 'function' ? opts.random : Math.random;
      this.enabled   = this._loadBool(STORAGE_ENABLED, true);
      this.volume    = this._loadNum(STORAGE_VOLUME, 0.55);
      this.mode      = this._loadStr(STORAGE_MODE, 'auto');     // 'auto' | 'manual'
      this.style     = this._loadStr(STORAGE_STYLE, 'hybrid');  // 'hybrid' | 'ponytown' | 'sim'
      this.playOrder = this._loadStr(STORAGE_ORDER, 'shuffle'); // 'shuffle' | 'sequence'
      if (this.mode !== 'auto' && this.mode !== 'manual') this.mode = 'auto';
      if (this.style !== 'hybrid' && this.style !== 'ponytown' && this.style !== 'sim') this.style = 'hybrid';
      if (this.playOrder !== 'shuffle' && this.playOrder !== 'sequence') this.playOrder = 'shuffle';

      this.currentTrackId = null;
      this.currentReason  = '';
      this.manualTrackId  = null;
      this.status         = this.enabled ? 'waiting' : 'muted';
      this.lastError      = '';
      this.unlocked       = false;

      // Per-scene curated playlist & anti-fatigue shuffle-bag state
      this._currentPlaylist = [];
      this._currentPoolKey  = '';
      this._wasInterior     = null;
      this._playlistState   = new Map();
      this._sceneHistory    = [];

      // Temporary special-event override (e.g. Sleepytime lullaby, Lifting the Curse)
      this._eventOverride   = null;
      this._preEventTrackId = null;
      this._restoreTrackId  = null;

      // Anti-jitter exterior zone hysteresis
      this._pendingScene  = null;
      this._lastSceneCtx  = null;

      // Dual-deck HTMLAudio crossfader + resilient retry timers
      this._decks = [this._createDeck(), this._createDeck()];
      this._activeDeckIdx = 0;
      this._fadeRaf = null;
      this._fadeState = null;
      this._switchSeq = 0;
      this._failedSeq = 0;
      this._retryTimer = null;
      this._listeners = new Set();

      this._bindGlobalHooks();
    }

    _createDeck() {
      const a = new Audio();
      a.preload = 'none';
      a.loop = true;
      a.volume = 0;
      return a;
    }

    _loadBool(key, def) {
      try {
        const v = global.localStorage && global.localStorage.getItem(key);
        if (v === '0' || v === 'false') return false;
        if (v === '1' || v === 'true') return true;
      } catch (_) {}
      return def;
    }

    _loadNum(key, def) {
      try {
        const v = global.localStorage && global.localStorage.getItem(key);
        if (v !== null && v !== '') {
          const n = parseFloat(v);
          if (Number.isFinite(n)) return Math.max(0, Math.min(1, n));
        }
      } catch (_) {}
      return def;
    }

    _loadStr(key, def) {
      try {
        const v = global.localStorage && global.localStorage.getItem(key);
        if (v) return v;
      } catch (_) {}
      return def;
    }

    _savePref(key, val) {
      try {
        if (global.localStorage) global.localStorage.setItem(key, String(val));
      } catch (_) {}
    }

    _bindGlobalHooks() {
      if (typeof document === 'undefined') return;
      const unlockOnce = () => {
        if (this.unlocked) return;
        this.unlocked = true;
        if (this.enabled) {
          this._resumeOrStart();
        }
      };
      ['pointerdown', 'keydown', 'touchstart'].forEach(ev => {
        document.addEventListener(ev, unlockOnce, { passive: true, capture: true });
      });

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this._finishCrossfade();
        } else if (this.enabled && this.status === 'error') {
          this.retryCurrent();
        }
      });

      if (typeof global.addEventListener === 'function') {
        global.addEventListener('online', () => {
          if (this.enabled && this.status === 'error') {
            this.retryCurrent();
          }
        });
      }
    }

    onChange(fn) {
      if (typeof fn === 'function') this._listeners.add(fn);
      return () => this._listeners.delete(fn);
    }

    _emit() {
      const snap = this.getState();
      for (const fn of this._listeners) {
        try { fn(snap); } catch (_) {}
      }
    }

    getState() {
      const track = this.currentTrackId ? TRACK_MAP.get(this.currentTrackId) : null;
      const playlist = this._currentPlaylist.map(id => TRACK_MAP.get(id)).filter(Boolean);
      const playlistIndex = this.currentTrackId ? this._currentPlaylist.indexOf(this.currentTrackId) : -1;
      return {
        enabled: this.enabled,
        volume: this.volume,
        mode: this.mode,
        style: this.style,
        playOrder: this.playOrder,
        playlist,
        playlistIndex,
        status: this.status,
        lastError: this.lastError,
        trackId: this.currentTrackId,
        track: track || null,
        reason: this.currentReason,
        unlocked: this.unlocked,
        eventActive: !!this._eventOverride
      };
    }

    _getPoolState(poolKey, tracks) {
      let st = this._playlistState.get(poolKey);
      if (!st) {
        st = { initialized: false, bag: [], seqIdx: 0, lastPicked: null };
        this._playlistState.set(poolKey, st);
      }
      return st;
    }

    _pickFromPlaylist(tracks, poolKey, opts) {
      opts = opts || {};
      if (!tracks || !tracks.length) return 'pt-warm';
      if (tracks.length === 1) return tracks[0];

      const st = this._getPoolState(poolKey, tracks);
      const avoidId = opts.avoidId || null;

      // First visit to this scene/mood: lead with its signature track (tracks[0]),
      // and pre-shuffle the remaining tracks into the bag for subsequent rotations!
      if (!st.initialized) {
        st.initialized = true;
        const first = (avoidId && tracks[0] === avoidId) ? tracks[1] : tracks[0];
        const rest = tracks.filter(id => id !== first);
        st.bag = shuffleArray(rest, this._rand);
        st.seqIdx = tracks.indexOf(first);
        st.lastPicked = first;
        return first;
      }

      if (this.playOrder === 'sequence') {
        const delta = opts.delta === -1 ? -1 : 1;
        const curIdx = (avoidId && tracks.includes(avoidId))
          ? tracks.indexOf(avoidId)
          : st.seqIdx;
        const nextIdx = (curIdx + delta + tracks.length) % tracks.length;
        st.seqIdx = nextIdx;
        st.lastPicked = tracks[nextIdx];
        return tracks[nextIdx];
      }

      // Shuffle-bag mode: plays every style-matched track before repeating, never twice in a row!
      const forbidden = avoidId || st.lastPicked;
      st.bag = st.bag.filter(id => tracks.includes(id));
      if (!st.bag.length) {
        st.bag = shuffleArray(tracks, this._rand);
        if (st.bag.length > 1 && forbidden && st.bag[0] === forbidden) {
          const swapIdx = st.bag.length - 1;
          const tmp = st.bag[0];
          st.bag[0] = st.bag[swapIdx];
          st.bag[swapIdx] = tmp;
        }
      } else if (forbidden && st.bag[0] === forbidden && st.bag.length > 1) {
        st.bag.push(st.bag.shift());
      }
      const nextId = st.bag.shift();
      st.seqIdx = Math.max(0, tracks.indexOf(nextId));
      st.lastPicked = nextId;
      return nextId;
    }

    _recordSceneHistory(trackId) {
      if (!trackId) return;
      if (this._sceneHistory[this._sceneHistory.length - 1] !== trackId) {
        this._sceneHistory.push(trackId);
        if (this._sceneHistory.length > 24) this._sceneHistory.shift();
      }
    }

    _attachAutoAdvanceHandler(deck, seq) {
      if (!deck) return;
      const shouldRotate = this.mode === 'auto' && !this._eventOverride && this._currentPlaylist.length > 1;
      deck.loop = !shouldRotate;
      if (shouldRotate) {
        deck.onended = () => {
          if (seq !== this._switchSeq) return;
          if (this.mode !== 'auto' || this._eventOverride || !this.enabled) return;
          this._advanceCurrentPlaylist(false);
        };
      } else {
        deck.onended = null;
      }
    }

    _advanceCurrentPlaylist(immediate) {
      const tracks = this._currentPlaylist;
      if (!tracks || tracks.length <= 1) return;
      const nextId = this._pickFromPlaylist(tracks, this._currentPoolKey, {
        avoidId: this.currentTrackId,
        delta: 1
      });
      if (!nextId) return;
      this._recordSceneHistory(nextId);
      this._switchTo(nextId, this.currentReason, {
        immediate: !!immediate,
        oneShot: false,
        autoAdvance: true
      });
    }

    setEnabled(flag) {
      const next = !!flag;
      this.enabled = next;
      this.unlocked = true;
      this._savePref(STORAGE_ENABLED, next ? '1' : '0');
      if (!next) {
        this._clearRetryTimer();
        this._stopFade();
        for (const d of this._decks) {
          try {
            d.onerror = null;
            d.onended = null;
            d.pause();
            d.volume = 0;
          } catch (_) {}
        }
        this.status = 'muted';
        this.lastError = '';
        this._emit();
        return;
      }
      this._resumeOrStart();
    }

    toggleEnabled() {
      this.setEnabled(!this.enabled);
    }

    setVolume(val) {
      const v = Math.max(0, Math.min(1, Number(val)));
      if (!Number.isFinite(v)) return;
      this.volume = v;
      this._savePref(STORAGE_VOLUME, v.toFixed(3));
      if (v > 0 && !this.enabled) {
        this.setEnabled(true);
        return;
      }
      if (this._fadeState) {
        this._fadeState.targetVol = v;
      } else {
        const active = this._decks[this._activeDeckIdx];
        if (active && !active.paused) active.volume = v;
      }
      this._emit();
    }

    setStyle(style) {
      const s = (style === 'ponytown' || style === 'sim') ? style : 'hybrid';
      this.style = s;
      this._savePref(STORAGE_STYLE, s);
      // Switching style preference naturally switches back to scene auto-matching!
      if (this.mode === 'manual') {
        this.mode = 'auto';
        this.manualTrackId = null;
        this._savePref(STORAGE_MODE, 'auto');
      }
      this._eventOverride = null;
      this._restoreTrackId = null;
      this._pendingScene = null;
      this._currentPoolKey = '';
      if (this._lastSceneCtx) {
        this.updateScene(this._lastSceneCtx, true);
      }
      this._emit();
    }

    setPlayOrder(order) {
      const next = (order === 'sequence') ? 'sequence' : 'shuffle';
      this.playOrder = next;
      this._savePref(STORAGE_ORDER, next);
      this._emit();
    }

    togglePlayOrder() {
      this.setPlayOrder(this.playOrder === 'shuffle' ? 'sequence' : 'shuffle');
    }

    setMode(mode) {
      const m = (mode === 'manual') ? 'manual' : 'auto';
      this.mode = m;
      this._savePref(STORAGE_MODE, m);
      if (m === 'auto') {
        this.manualTrackId = null;
        this._eventOverride = null;
        this._pendingScene = null;
        this._currentPoolKey = '';
        if (this._lastSceneCtx) {
          this.updateScene(this._lastSceneCtx, true);
        }
      } else {
        const active = this._decks[this._activeDeckIdx];
        if (active && this.currentTrackId) {
          this.manualTrackId = this.currentTrackId;
          active.loop = true;
          active.onended = null;
        }
      }
      this._emit();
    }

    playSceneTrack(trackId) {
      if (!TRACK_MAP.has(trackId)) return;
      this.unlocked = true;
      this.mode = 'auto';
      this.manualTrackId = null;
      this._eventOverride = null;
      this._restoreTrackId = null;
      this._savePref(STORAGE_MODE, 'auto');
      if (!this.enabled) {
        this.enabled = true;
        this._savePref(STORAGE_ENABLED, '1');
      }
      if (!this._currentPlaylist.includes(trackId)) {
        this._currentPlaylist = [trackId, ...this._currentPlaylist];
      }
      const st = this._getPoolState(this._currentPoolKey || this._currentPlaylist.join(','), this._currentPlaylist);
      st.initialized = true;
      st.bag = st.bag.filter(id => id !== trackId);
      st.seqIdx = Math.max(0, this._currentPlaylist.indexOf(trackId));
      st.lastPicked = trackId;
      this._recordSceneHistory(trackId);
      this._switchTo(trackId, this.currentReason || TRACK_MAP.get(trackId).zh, {
        immediate: true,
        oneShot: false,
        autoAdvance: this._currentPlaylist.length > 1
      });
    }

    stepSceneTrack(delta) {
      const tracks = this._currentPlaylist;
      if (!tracks || tracks.length <= 1) {
        this.stepManualTrack(delta);
        return;
      }
      this.unlocked = true;
      this._eventOverride = null;
      this._restoreTrackId = null;
      if (!this.enabled) {
        this.enabled = true;
        this._savePref(STORAGE_ENABLED, '1');
      }

      let targetId = null;
      if (delta < 0 && this.playOrder === 'shuffle') {
        // Step back through recent songs from this scene's playlist if available
        while (this._sceneHistory.length > 1) {
          this._sceneHistory.pop();
          const prev = this._sceneHistory[this._sceneHistory.length - 1];
          if (prev && prev !== this.currentTrackId && tracks.includes(prev)) {
            targetId = prev;
            break;
          }
        }
      }
      if (!targetId) {
        targetId = this._pickFromPlaylist(tracks, this._currentPoolKey, {
          avoidId: this.currentTrackId,
          delta: delta < 0 ? -1 : 1
        });
      }
      if (!targetId) return;
      this._recordSceneHistory(targetId);
      this._switchTo(targetId, this.currentReason, {
        immediate: true,
        oneShot: false,
        autoAdvance: true
      });
    }

    stepTrack(delta) {
      if (this.mode === 'auto' && this._currentPlaylist.length > 1) {
        this.stepSceneTrack(delta);
      } else {
        this.stepManualTrack(delta);
      }
    }

    playManualTrack(trackId) {
      if (!TRACK_MAP.has(trackId)) return;
      this.unlocked = true;
      this.mode = 'manual';
      this.manualTrackId = trackId;
      this._eventOverride = null;
      this._restoreTrackId = null;
      this._savePref(STORAGE_MODE, 'manual');
      if (!this.enabled) {
        this.enabled = true;
        this._savePref(STORAGE_ENABLED, '1');
      }
      const tr = TRACK_MAP.get(trackId);
      this._switchTo(trackId, `手动点播 · ${tr.zh}`, { immediate: true, oneShot: false, autoAdvance: false });
    }

    stepManualTrack(delta) {
      const idx = Math.max(0, TRACKS.findIndex(t => t.id === this.currentTrackId));
      const next = TRACKS[(idx + delta + TRACKS.length) % TRACKS.length];
      if (next) this.playManualTrack(next.id);
    }

    triggerSpecialTrack(trackId, reason, opts) {
      if (!TRACK_MAP.has(trackId)) return;
      if (this.mode === 'manual') return;
      opts = opts || {};
      const tr = TRACK_MAP.get(trackId);
      const oneShot = opts.oneShot !== undefined ? !!opts.oneShot : !!tr.oneShot;
      const durationMs = opts.durationMs || (oneShot ? ((tr.dur || 10) * 1000 + 800) : 26000);
      if (!this._eventOverride && this.currentTrackId) {
        this._preEventTrackId = this.currentTrackId;
      }
      this._eventOverride = {
        trackId,
        reason: reason || tr.scene || tr.zh,
        oneShot,
        expiresAt: performance.now() + durationMs
      };
      this._pendingScene = null;
      if (this.enabled) {
        this._switchTo(trackId, this._eventOverride.reason, { immediate: true, oneShot, autoAdvance: false });
      } else {
        this.currentTrackId = trackId;
        this.currentReason = this._eventOverride.reason;
        this._emit();
      }
    }

    clearSpecialTrack() {
      if (!this._eventOverride) return;
      this._eventOverride = null;
      this._restoreTrackId = this._preEventTrackId;
      this._preEventTrackId = null;
      if (this._lastSceneCtx) this.updateScene(this._lastSceneCtx, true);
    }

    updateScene(ctx, immediate) {
      this._lastSceneCtx = ctx;
      const now = performance.now();

      if (this._eventOverride) {
        if (now >= this._eventOverride.expiresAt) {
          this._eventOverride = null;
          this._restoreTrackId = this._preEventTrackId;
          this._preEventTrackId = null;
        } else {
          return;
        }
      }

      if (this.mode === 'manual' && this.manualTrackId) return;

      const resolved = resolveSceneTrack(ctx, this.style);
      if (!resolved || !TRACK_MAP.has(resolved.trackId)) return;

      const tracks = (Array.isArray(resolved.tracks) && resolved.tracks.length)
        ? resolved.tracks.filter(id => TRACK_MAP.has(id))
        : [resolved.trackId];
      const poolKey = `${this.style}|${tracks.join(',')}`;
      const isInterior = !!(ctx && ctx.isInterior);
      const crossedDoor = this._wasInterior !== null && this._wasInterior !== isInterior;

      // Returning from an interruptive short emote jingle (e.g. Sleepytime): restore pre-event song if valid
      const restoreId = this._restoreTrackId;
      this._restoreTrackId = null;
      if (restoreId && tracks.includes(restoreId) && restoreId !== this.currentTrackId) {
        this._currentPlaylist = tracks;
        this._currentPoolKey = poolKey;
        this._wasInterior = isInterior;
        this._pendingScene = null;
        this._switchTo(restoreId, resolved.reason, {
          immediate: true,
          oneShot: false,
          autoAdvance: tracks.length > 1
        });
        return;
      }

      // Already playing a valid track inside the same scene pool -> NEVER interrupt mid-song!
      if (poolKey === this._currentPoolKey && this.currentTrackId && tracks.includes(this.currentTrackId)) {
        this._pendingScene = null;
        this._wasInterior = isInterior;
        if (resolved.reason !== this.currentReason) {
          this.currentReason = resolved.reason;
          this._emit();
        }
        return;
      }

      // Smoothly adopt an adjacent outdoor zone's pool if our current song already belongs to it
      // (unless crossing an interior/exterior door, which always refreshes room atmosphere!)
      if (!crossedDoor && this.currentTrackId && tracks.includes(this.currentTrackId)) {
        this._currentPlaylist = tracks;
        this._currentPoolKey = poolKey;
        this._wasInterior = isInterior;
        this._pendingScene = null;
        this.currentReason = resolved.reason;
        this._attachAutoAdvanceHandler(this._decks[this._activeDeckIdx], this._switchSeq);
        this._emit();
        return;
      }

      const dwellMs = (immediate || !this.currentTrackId || isInterior || crossedDoor) ? 0 : 1150;
      if (dwellMs > 0) {
        if (!this._pendingScene || this._pendingScene.poolKey !== poolKey) {
          this._pendingScene = { poolKey, tracks, reason: resolved.reason, since: now };
          return;
        }
        if (now - this._pendingScene.since < dwellMs) return;
      }

      this._pendingScene = null;
      this._currentPlaylist = tracks;
      this._currentPoolKey = poolKey;
      this._wasInterior = isInterior;
      this._sceneHistory = [];

      const pickedId = this._pickFromPlaylist(tracks, poolKey, { avoidId: this.currentTrackId });
      this._recordSceneHistory(pickedId);
      this._switchTo(pickedId, resolved.reason, {
        immediate: !!immediate,
        oneShot: false,
        autoAdvance: tracks.length > 1
      });
    }

    _clearRetryTimer() {
      if (this._retryTimer) {
        clearTimeout(this._retryTimer);
        this._retryTimer = null;
      }
    }

    retryCurrent() {
      this._clearRetryTimer();
      this.unlocked = true;
      if (!this.enabled) {
        this.setEnabled(true);
        return;
      }
      const targetId = (this.mode === 'manual' && this.manualTrackId)
        ? this.manualTrackId
        : (this._eventOverride ? this._eventOverride.trackId : this.currentTrackId);
      if (!targetId) {
        if (this._lastSceneCtx) this.updateScene(this._lastSceneCtx, true);
        return;
      }
      const oneShot = !!(this._eventOverride && this._eventOverride.oneShot);
      this._switchTo(targetId, this.currentReason || '', {
        immediate: true,
        oneShot,
        autoAdvance: this.mode === 'auto' && !oneShot && this._currentPlaylist.length > 1,
        forceUrl: this._retryUrl(targetId, 'manual'),
        _retryCount: 0,
        _fallbackCount: 0
      });
    }

    _resumeOrStart() {
      const targetId = (this.mode === 'manual' && this.manualTrackId)
        ? this.manualTrackId
        : (this._eventOverride ? this._eventOverride.trackId : this.currentTrackId);
      if (targetId) {
        const active = this._decks[this._activeDeckIdx];
        const expectedUrl = this._trackUrl(targetId);
        const canResumeExisting = !!(
          this.status !== 'error' &&
          active &&
          !active.error &&
          active.readyState !== 0 &&
          active.dataset &&
          active.dataset.trackId === targetId &&
          active.src
        );
        if (canResumeExisting) {
          active.volume = this.volume;
          this.status = 'loading';
          this._emit();
          active.play().then(() => {
            this.status = 'playing';
            this.lastError = '';
            this._emit();
          }).catch(() => {
            this.status = 'waiting';
            this._emit();
          });
        } else {
          const oneShot = !!(this._eventOverride && this._eventOverride.oneShot);
          this._switchTo(targetId, this.currentReason || '', {
            immediate: true,
            oneShot,
            autoAdvance: this.mode === 'auto' && !oneShot && this._currentPlaylist.length > 1,
            forceUrl: this.status === 'error' ? this._retryUrl(targetId, 'resume') : expectedUrl
          });
        }
      } else if (this._lastSceneCtx) {
        this.updateScene(this._lastSceneCtx, true);
      }
    }

    _trackUrl(trackId) {
      return `${this.baseUrl}${trackId}.opus?v=${AUDIO_VERSION}`;
    }

    _retryUrl(trackId, tag) {
      const base = this._trackUrl(trackId);
      const sep = base.includes('?') ? '&' : '?';
      return `${base}${sep}retry=${tag}&t=${Date.now()}`;
    }

    _stopFade() {
      if (this._fadeRaf) {
        cancelAnimationFrame(this._fadeRaf);
        this._fadeRaf = null;
      }
      this._fadeState = null;
    }

    _finishCrossfade(skipReleaseDeck) {
      if (!this._fadeState) return;
      const { oldDeck, newDeck } = this._fadeState;
      this._stopFade();
      newDeck.volume = this.volume;
      if (oldDeck && oldDeck !== newDeck) {
        oldDeck.onerror = null;
        oldDeck.onended = null;
        oldDeck.pause();
        oldDeck.volume = 0;
        if (oldDeck !== skipReleaseDeck) {
          oldDeck.removeAttribute('src');
          oldDeck.load();
        }
      }
    }

    _handleLoadFailure(seq, trackId, reason, opts, kind) {
      if (seq !== this._switchSeq || !this.enabled) return;
      if (this._failedSeq === seq) return;
      this._failedSeq = seq;

      const retryCount = opts._retryCount || 0;
      const fallbackCount = opts._fallbackCount || 0;
      const maxRetries = 2;

      // Silent auto-retry with backoff before alarming the user (absorbs transient proxy/TLS/Edge Range hiccups)
      if (retryCount < maxRetries) {
        const delayMs = kind === 'abort' ? 320 : (retryCount === 0 ? 750 : 1800);
        this.status = 'loading';
        this.lastError = '';
        this._emit();
        this._clearRetryTimer();
        this._retryTimer = setTimeout(() => {
          this._retryTimer = null;
          if (seq !== this._switchSeq || !this.enabled) return;
          const nextAttempt = retryCount + 1;
          this._switchTo(trackId, reason, {
            ...opts,
            immediate: true,
            forceUrl: this._retryUrl(trackId, nextAttempt),
            _retryCount: nextAttempt,
            _fallbackCount: fallbackCount
          });
        }, delayMs);
        return;
      }

      // If this track still fails in auto mode and the scene has other songs, fall back smoothly to the next song
      const maxFallbacks = Math.min(2, Math.max(0, this._currentPlaylist.length - 1));
      if (this.mode === 'auto' && !opts.oneShot && fallbackCount < maxFallbacks) {
        const nextId = this._pickFromPlaylist(this._currentPlaylist, this._currentPoolKey, {
          avoidId: trackId,
          delta: 1
        });
        if (nextId && nextId !== trackId) {
          this._recordSceneHistory(nextId);
          this._switchTo(nextId, reason, {
            immediate: true,
            oneShot: false,
            autoAdvance: true,
            _retryCount: 0,
            _fallbackCount: fallbackCount + 1
          });
          return;
        }
      }

      this.status = 'error';
      this.lastError = '在线音频加载失败，点击此处重试';
      this._emit();
    }

    _switchTo(trackId, reason, opts) {
      opts = opts || {};
      const tr = TRACK_MAP.get(trackId);
      if (!tr) return;

      this._clearRetryTimer();

      const prevTrack = this.currentTrackId ? TRACK_MAP.get(this.currentTrackId) : null;
      const genreCross = !!(prevTrack && prevTrack.source !== tr.source);

      this.currentTrackId = trackId;
      this.currentReason  = reason || tr.scene || tr.zh;

      if (!this.enabled) {
        this.status = 'muted';
        this._emit();
        return;
      }

      const oldIdx = this._activeDeckIdx;
      const newIdx = 1 - oldIdx;
      const oldDeck = this._decks[oldIdx];
      const newDeck = this._decks[newIdx];

      // Finish any in-flight crossfade without firing removeAttribute('src')+load() on the deck we're about to reuse!
      this._finishCrossfade(newDeck);
      const seq = ++this._switchSeq;

      const oneShot = !!opts.oneShot;
      const autoAdvance = !oneShot && !!opts.autoAdvance && this.mode === 'auto' && this._currentPlaylist.length > 1;
      newDeck.onerror = null;
      newDeck.onended = null;
      newDeck.loop = !oneShot && !autoAdvance;
      newDeck.volume = 0;
      newDeck.dataset.trackId = trackId;

      if (oneShot) {
        newDeck.onended = () => {
          if (seq !== this._switchSeq) return;
          this._eventOverride = null;
          this._restoreTrackId = this._preEventTrackId;
          this._preEventTrackId = null;
          if (this._lastSceneCtx && this.mode === 'auto') {
            this.updateScene(this._lastSceneCtx, true);
          }
        };
      } else if (autoAdvance) {
        newDeck.onended = () => {
          if (seq !== this._switchSeq) return;
          if (this.mode !== 'auto' || this._eventOverride || !this.enabled) return;
          this._advanceCurrentPlaylist(false);
        };
      }

      const url = opts.forceUrl || this._trackUrl(trackId);
      try { newDeck.pause(); } catch (_) {}
      newDeck.src = url;
      newDeck.currentTime = 0;

      // Bind onerror AFTER assigning src so any stale event from a prior deck reset cannot falsely fire for this seq
      newDeck.onerror = () => {
        if (seq !== this._switchSeq || !this.enabled) return;
        if (!newDeck.src || newDeck.dataset.trackId !== trackId) return;
        const code = newDeck.error && newDeck.error.code;
        if (code === 1) {
          this._handleLoadFailure(seq, trackId, reason, opts, 'abort');
        } else {
          this._handleLoadFailure(seq, trackId, reason, opts, 'media_error');
        }
      };

      this.status = 'loading';
      this.lastError = '';
      this._emit();

      const playPromise = newDeck.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.then(() => {
          if (seq !== this._switchSeq || !this.enabled) {
            try { newDeck.pause(); } catch (_) {}
            return;
          }
          this._clearRetryTimer();
          this.unlocked = true;
          this._activeDeckIdx = newIdx;
          this.status = 'playing';
          this.lastError = '';
          const fadeMs = opts.immediate ? 650 : (genreCross ? 2100 : 1500);
          this._startCrossfade(oldDeck, newDeck, fadeMs);
          this._emit();
        }).catch(err => {
          if (seq !== this._switchSeq || !this.enabled) return;
          const msg = String((err && err.message) || '');
          const name = (err && err.name) || '';
          const isAutoplayBlock = name === 'NotAllowedError' || /user gesture|not allowed/i.test(msg);
          if (isAutoplayBlock) {
            this.unlocked = false;
            this.status = 'waiting';
            this.lastError = '';
            this._emit();
            return;
          }
          const isAbort = name === 'AbortError' || /interrupted by a (new load|call to pause)/i.test(msg);
          this._handleLoadFailure(seq, trackId, reason, opts, isAbort ? 'abort' : 'play_error');
        });
      }
    }

    _startCrossfade(oldDeck, newDeck, durMs) {
      this._stopFade();
      const startTime = performance.now();
      const startOldVol = oldDeck && !oldDeck.paused ? oldDeck.volume : 0;
      const state = {
        oldDeck,
        newDeck,
        startOldVol,
        targetVol: this.volume,
        durMs: Math.max(120, durMs || 1400)
      };
      this._fadeState = state;

      if (typeof document !== 'undefined' && document.hidden) {
        this._finishCrossfade();
        return;
      }

      const step = (now) => {
        if (this._fadeState !== state) return;
        const p = Math.min(1, (now - startTime) / state.durMs);
        if (p >= 1) {
          this._finishCrossfade();
          return;
        }
        const easeIn  = Math.sin(p * Math.PI * 0.5);
        const easeOut = Math.cos(p * Math.PI * 0.5);
        try {
          newDeck.volume = Math.max(0, Math.min(1, state.targetVol * easeIn));
          if (oldDeck && startOldVol > 0.001) {
            oldDeck.volume = Math.max(0, Math.min(1, startOldVol * easeOut));
          }
        } catch (_) {}

        this._fadeRaf = requestAnimationFrame(step);
      };
      this._fadeRaf = requestAnimationFrame(step);
    }
  }

  // Lightweight mini floating BGM control widget for Pony Creator & Certified Gallery pages!
  function mountMiniWidget(pageKind) {
    if (typeof document === 'undefined') return null;
    const ctrl = new PonyvilleBGMController();
    ctrl.updateScene({ page: pageKind }, true);

    const wrap = document.createElement('div');
    wrap.id = 'mini-bgm-widget';
    wrap.style.cssText = [
      'position:fixed;right:14px;bottom:14px;z-index:80;',
      'display:flex;align-items:center;gap:7px;padding:7px 11px;',
      'border-radius:10px;background:rgba(24,28,40,0.92);',
      'border:1px solid rgba(210,228,255,0.24);color:#eef4ff;',
      'box-shadow:0 8px 22px rgba(0,0,0,0.42);backdrop-filter:blur(8px);',
      'font-size:12px;font-family:"Microsoft YaHei","PingFang SC",sans-serif;'
    ].join('');

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.style.cssText = 'border:1px solid rgba(255,216,120,0.42);background:rgba(255,210,102,0.16);color:#ffe89e;border-radius:7px;padding:4px 9px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;';

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.title = '切换下一首同风格配乐';
    nextBtn.textContent = '⏭';
    nextBtn.style.cssText = 'border:1px solid rgba(210,228,255,0.24);background:rgba(255,255,255,0.08);color:#d7e5f8;border-radius:7px;padding:4px 7px;font-size:12px;cursor:pointer;line-height:1;';

    const volRange = document.createElement('input');
    volRange.type = 'range';
    volRange.min = '0';
    volRange.max = '100';
    volRange.value = String(Math.round(ctrl.volume * 100));
    volRange.title = '调节背景音乐音量';
    volRange.style.cssText = 'width:72px;accent-color:#ffd266;cursor:pointer;';

    const volLbl = document.createElement('span');
    volLbl.style.cssText = 'min-width:30px;text-align:right;font-size:11px;color:#b8c8df;font-variant-numeric:tabular-nums;';

    wrap.appendChild(toggleBtn);
    wrap.appendChild(nextBtn);
    wrap.appendChild(volRange);
    wrap.appendChild(volLbl);
    document.body.appendChild(wrap);

    const sync = (st) => {
      const pct = Math.round(st.volume * 100);
      volRange.value = String(pct);
      volLbl.textContent = `${pct}%`;
      const ico = (name) => (global.PonyChatIcons ? global.PonyChatIcons.svg(name) : (name === 'volume-off' ? '🔇' : (name === 'info' ? '⚠️' : '🎵')));
      toggleBtn.style.display = 'inline-flex';
      toggleBtn.style.alignItems = 'center';
      toggleBtn.style.gap = '5px';
      if (!st.enabled) {
        toggleBtn.innerHTML = `${ico('volume-off')}<span>音乐关</span>`;
        toggleBtn.style.opacity = '0.72';
      } else if (st.status === 'waiting') {
        toggleBtn.innerHTML = `${ico('music')}<span>点击开启</span>`;
        toggleBtn.style.opacity = '1';
      } else if (st.status === 'error') {
        toggleBtn.innerHTML = `${ico('info')}<span>加载失败</span>`;
        toggleBtn.style.opacity = '0.9';
      } else {
        toggleBtn.innerHTML = `${ico('music')}<span>${st.track ? st.track.zh : '音乐开'}</span>`;
        toggleBtn.style.opacity = '1';
      }
    };

    toggleBtn.addEventListener('click', () => {
      if (ctrl.enabled && ctrl.status === 'error') ctrl.retryCurrent();
      else ctrl.toggleEnabled();
    });
    nextBtn.addEventListener('click', () => ctrl.stepTrack(1));
    volRange.addEventListener('input', () => ctrl.setVolume(Number(volRange.value) / 100));
    ctrl.onChange(sync);
    sync(ctrl.getState());
    return ctrl;
  }

  global.PonyvilleBGM = {
    TRACKS,
    TRACK_MAP,
    COTTAGE_TRACKS,
    COTTAGE_TRACKS_HYBRID,
    COTTAGE_TRACKS_PT,
    COTTAGE_TRACKS_SIM,
    formatDur,
    resolveSceneTrack,
    PonyvilleBGMController,
    mountMiniWidget
  };

  if (typeof document !== 'undefined') {
    const autoMount = () => {
      const page = document.body && document.body.dataset && document.body.dataset.bgmPage;
      if (page) mountMiniWidget(page);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoMount);
    else autoMount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
